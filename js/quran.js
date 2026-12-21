(() => {
  'use strict';

  let quranData = null;
  let pagesMap = null;
  let juzIndex = null;
  let hizbIndex = null;
  let muyassarData = null;
  let loadMuyassarPromise = null;
  let mutaIndexCache = null;
  const externalTafsirCache = new Map();

  function parseVerseRef(ref) {
    const m = String(ref || '').trim().match(/^(\d+):(\d+)(?:-(\d+))?$/);
    if (!m) return null;
    const s = Number(m[1]);
    const from = Number(m[2]);
    const to = m[3] ? Number(m[3]) : from;
    return { surah: s, from: from, to: to, ref: String(ref).trim() };
  }

  function buildMutaIndex(mutaData) {
    if (mutaIndexCache && mutaIndexCache.raw === mutaData) return mutaIndexCache;
    const byAyah = {};
    const entries = [];
    const keys = Object.keys(mutaData || {});
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const parsed = parseVerseRef(k);
      if (!parsed) continue;
      const refs = Array.isArray(mutaData[k]) ? mutaData[k] : [];
      if (!refs.length) continue;
      entries.push({
        key: k,
        surah: parsed.surah,
        from: parsed.from,
        to: parsed.to,
        refs: refs
      });
      for (let a = parsed.from; a <= parsed.to; a++) {
        const ak = parsed.surah + ':' + a;
        if (!byAyah[ak]) byAyah[ak] = [];
        for (let r = 0; r < refs.length; r++) {
          if (byAyah[ak].indexOf(refs[r]) === -1) byAyah[ak].push(refs[r]);
        }
      }
    }
    entries.sort(function (a, b) {
      return a.surah !== b.surah ? a.surah - b.surah : a.from - b.from;
    });
    mutaIndexCache = { raw: mutaData, byAyah: byAyah, entries: entries };
    return mutaIndexCache;
  }

  function getRefVerseInfo(ref, qData, maxChars) {
    const p = parseVerseRef(ref);
    if (!p || !qData || !qData.surahs) return null;
    const sObj = qData.surahs[p.surah - 1];
    if (!sObj) return null;
    const parts = [];
    for (let a = p.from; a <= p.to; a++) {
      const aObj = sObj.ayahs[a - 1];
      if (!aObj) continue;
      const disp = getDisplayAyahText(p.surah, aObj.numberInSurah, aObj.text);
      parts.push(disp + ' ﴿' + arDig(aObj.numberInSurah) + '﴾');
    }
    const fullText = parts.join(' ');
    const lim = maxChars || 190;
    const snippet = fullText.length > lim ? fullText.slice(0, lim).trim() + '…' : fullText;
    const ayahLabel = p.to > p.from
      ? 'الآيات ' + window.NoorApp.N(p.from) + '–' + window.NoorApp.N(p.to)
      : 'الآية ' + window.NoorApp.N(p.from);
    return {
      ref: p.ref,
      surah: p.surah,
      from: p.from,
      to: p.to,
      surahName: sObj.name,
      ayahLabel: ayahLabel,
      fullText: fullText,
      snippet: snippet
    };
  }

  const TAFSIR_DB = 'noor-tafsir-db';
  const TAFSIR_STORE = 'tafsir_surahs';
  // Must match the SW dynamic cache: a v1 cache here was orphaned and
  // deleted on SW activation, and clear-tafsir scans by URL anyway.
  const TAFSIR_DYNAMIC_CACHE = 'noor-dynamic-v2';

  const TAFSIR_EDITIONS = {
    'ar-tafsir-muyassar': { label: 'التفسير الميسّر (أوفلاين)', offline: true, attr: 'التفسير الميسّر – مجمع الملك فهد' },
    'ar-tafsir-ibn-kathir': { label: 'تفسير ابن كثير', offline: false, attr: 'تفسير القرآن العظيم – الحافظ ابن كثير' },
    'ar-tafseer-al-saddi': { label: 'تفسير السعدي', offline: false, attr: 'تيسير الكريم الرحمن – الشيخ عبد الرحمن السعدي' },
    'ar-tafsir-al-tabari': { label: 'تفسير الطبري', offline: false, attr: 'جامع البيان في تأويل القرآن – الإمام الطبري' },
    'ar-tafseer-al-qurtubi': { label: 'تفسير القرطبي', offline: false, attr: 'الجامع لأحكام القرآن – الإمام القرطبي' },
    'ar-tafsir-al-wasit': { label: 'التفسير الوسيط', offline: false, attr: 'التفسير الوسيط للقرآن الكريم – د. محمد سيد طنطاوي' },
    'ar-tafsir-al-jalalayn': { label: 'تفسير الجلالين', offline: false, attr: 'تفسير الجلالين – المحلي والسيوطي' }
  };

  function normalizeTafsirEdition(ed) {
    if (ed === 'ar-tafsir-as-saadi') return 'ar-tafseer-al-saddi';
    return TAFSIR_EDITIONS[ed] ? ed : 'ar-tafsir-muyassar';
  }

  function openTafsirDb() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('No IndexedDB'));
      const req = indexedDB.open(TAFSIR_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(TAFSIR_STORE)) db.createObjectStore(TAFSIR_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function tafsirIdbGet(key) {
    try {
      const db = await openTafsirDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(TAFSIR_STORE, 'readonly');
        const req = tx.objectStore(TAFSIR_STORE).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      return null;
    }
  }

  // Errors propagate: callers must not claim "saved offline" on quota
  // failure.
  async function tafsirIdbSet(key, val) {
    const db = await openTafsirDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(TAFSIR_STORE, 'readwrite');
      tx.objectStore(TAFSIR_STORE).put(val, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('tafsir idb write failed'));
      tx.onabort = () => reject(tx.error || new Error('tafsir idb write aborted'));
    });
  }

  const BASMALA_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
  const BASMALA_PREFIX_RX = /^ب\u0651?\u0650سْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*/;
  const WAQF_ONLY_RX = /^[\u06D6-\u06ED\u06DE\u06E9]+$/;

  function fmtDisp(text) {
    return (window.NoorApp && window.NoorApp.formatQuranDisplay)
      ? window.NoorApp.formatQuranDisplay(text)
      : String(text || '');
  }

  function arDig(v) {
    return (window.NoorApp && window.NoorApp.toArDigits)
      ? window.NoorApp.toArDigits(v)
      : String(v);
  }

  // Display-only basmala separation (S.basmalaSep, default ON — the
  // long-standing behaviour). In data/quran.json ayah 1 of 112 surahs
  // (all but Al-Fatiha, where it IS ayah 1, and At-Tawba, which has
  // none) carries the basmala merged as a prefix. When ON we render
  // it as its own line and strip the prefix from ayah 1; when OFF
  // ayah 1 shows exactly as stored and no separate line is drawn.
  // Indexing, search, copy/share and audio are untouched either way.
  // Word-highlight offset: alignment segments index the words AFTER
  // the basmala (verified in data/align: e.g. 112:1 has 4 segments
  // for its 4 post-basmala words), so ON needs no offset and OFF
  // shifts by the 4 basmala words — handled in audio.js.
  // وضع نطق الكلمة: عند تفعيله تنطق الضغطة على أي كلمة مقطعها
  // من التلاوة بدل تشغيل الآية. حالة جلسة فقط، لا تُحفظ.
  let wordTapMode = false;
  function toggleWordTap(surahNum) {
    wordTapMode = !wordTapMode;
    if (!wordTapMode && window.NoorWordAudio) window.NoorWordAudio.stop();
    window.NoorApp.toast(wordTapMode
      ? 'وضع نطق الكلمة مفعّل — اضغط أي كلمة لسماع نطقها'
      : 'أُوقف وضع نطق الكلمة');
    renderSurah(surahNum);
  }
  document.addEventListener('click', function (e) {
    if (!wordTapMode) return;
    const w = e.target && e.target.closest ? e.target.closest('.w[data-w]') : null;
    if (!w) return;
    const ayahEl = w.closest('[data-surah][data-ayah]');
    if (!ayahEl) return;
    e.preventDefault();
    e.stopPropagation();
    if (window.NoorWordAudio) {
      window.NoorWordAudio.playWord(
        Number(ayahEl.getAttribute('data-surah')),
        Number(ayahEl.getAttribute('data-ayah')),
        Number(w.getAttribute('data-w')), w);
    }
  }, true);

  function basmalaSeparated() {
    return !(window.NoorApp && window.NoorApp.S && window.NoorApp.S.basmalaSep === false);
  }

  function getDisplayAyahText(surahNum, ayahNum, rawText) {
    let txt = String(rawText || '');
    if (basmalaSeparated() && Number(ayahNum) === 1 && Number(surahNum) !== 1 && Number(surahNum) !== 9) {
      txt = txt.replace(BASMALA_PREFIX_RX, '');
    }
    return fmtDisp(txt);
  }

  function renderWordsHtml(displayText) {
    const tokens = String(displayText || '').trim().split(/\s+/);
    const out = [];
    let wordIdx = 0;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (!tok) continue;
      if (WAQF_ONLY_RX.test(tok)) {
        out.push('<span class="waqf">' + tok + '</span>');
      } else {
        out.push('<span class="w" data-w="' + wordIdx + '">' + tok + '</span>');
        wordIdx++;
      }
    }
    return out.join(' ');
  }

  function clearTafsirMemory() {
    externalTafsirCache.clear();
  }

  let loadQuranPromise = null;
  async function loadQuran() {
    if (quranData) return quranData;
    if (loadQuranPromise) return loadQuranPromise;
    loadQuranPromise = loadQuranOnce().catch(function (e) {
      loadQuranPromise = null;
      quranData = null;
      throw e;
    });
    return loadQuranPromise;
  }
  async function loadQuranOnce() {
    const res = await fetch('./data/quran.json');
    if (!res.ok) throw new Error('تعذّر تحميل نص القرآن الكريم المحلي.');
    const parsedQuran = await res.json();
    if (!parsedQuran || !Array.isArray(parsedQuran.surahs) || parsedQuran.surahs.length !== 114) {
      throw new Error('تعذّر تحميل نص القرآن الكريم المحلي.');
    }
    quranData = parsedQuran;
    pagesMap = new Array(605);
    for (let p = 1; p <= 604; p++) pagesMap[p] = [];
    const seenJuz = {};
    const seenHizb = {};
    const juzByNum = {};
    const hizbByNum = {};
    juzIndex = [];
    hizbIndex = [];
    for (let i = 0; i < quranData.surahs.length; i++) {
      const s = quranData.surahs[i];
      for (let j = 0; j < s.ayahs.length; j++) {
        const a = s.ayahs[j];
        pagesMap[a.page].push(Object.assign({}, a, {
          surahNumber: s.number,
          surahName: s.name
        }));
        if (!seenJuz[a.juz]) {
          seenJuz[a.juz] = true;
          juzByNum[a.juz] = {
            juz: a.juz,
            surah: s.number,
            surahName: s.name,
            ayah: a.numberInSurah,
            page: a.page
          };
          juzIndex.push(juzByNum[a.juz]);
        }
        // نهاية الجزء/الحزب تتحدّث مع كل آية، فالقائمة تعرض
        // «من … إلى …» صراحة (الحزب 16: الأعراف 1 إلى 87) ولا
        // يتلخبط الحزب مع الربع (الربع 16: البقرة 243–252).
        Object.assign(juzByNum[a.juz], {
          endSurah: s.number, endSurahName: s.name, endAyah: a.numberInSurah
        });
        const hizb = Math.ceil((a.hizbQuarter || 1) / 4);
        if (!seenHizb[hizb]) {
          seenHizb[hizb] = true;
          hizbByNum[hizb] = {
            hizb: hizb,
            juz: a.juz,
            surah: s.number,
            surahName: s.name,
            ayah: a.numberInSurah,
            page: a.page
          };
          hizbIndex.push(hizbByNum[hizb]);
        }
        Object.assign(hizbByNum[hizb], {
          endSurah: s.number, endSurahName: s.name, endAyah: a.numberInSurah
        });
      }
    }
    return quranData;
  }

  async function loadPage(pageNum) {
    await loadQuran();
    return pagesMap[pageNum] || [];
  }

  async function loadTafsirForSurah(edition, surahNum) {
    const ed = normalizeTafsirEdition(edition);
    if (ed === 'ar-tafsir-muyassar') {
      if (!muyassarData) {
        if (!loadMuyassarPromise) {
          loadMuyassarPromise = (async function () {
            const res = await fetch('./data/tafsir-muyassar.json');
            if (!res.ok) throw new Error('تعذّر تحميل التفسير الميسر المحلي.');
            const parsed = await res.json();
            if (!parsed || typeof parsed.surahs !== 'object') {
              throw new Error('تعذّر تحميل التفسير الميسر المحلي.');
            }
            muyassarData = parsed;
          })().catch(function (e) { loadMuyassarPromise = null; throw e; });
        }
        await loadMuyassarPromise;
      }
      return { map: muyassarData.surahs[String(surahNum)] || {}, sourceLabel: 'مدمج أوفلاين ✓' };
    }

    const key = `${ed}:${surahNum}`;
    if (externalTafsirCache.has(key)) {
      return { map: externalTafsirCache.get(key), sourceLabel: 'محفوظ أوفلاين ✓' };
    }

    const fromIdb = await tafsirIdbGet(key);
    if (fromIdb && typeof fromIdb === 'object' && Object.keys(fromIdb).length) {
      externalTafsirCache.set(key, fromIdb);
      return { map: fromIdb, sourceLabel: 'محفوظ أوفلاين ✓' };
    }

    const url = `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@v1.2.3/tafsir/${ed}/${surahNum}.json`;
    let arr = null;
    if ('caches' in window) {
      try {
        const cachedResp = await caches.match(url);
        if (cachedResp && cachedResp.ok) arr = await cachedResp.json();
      } catch (e) {}
    }

    let fromNet = false;
    if (!arr) {
      const res = await fetch(url);
      if (!res.ok) throw new Error('تعذّر جلب هذا التفسير الآن — تأكد من الاتصال بالإنترنت أو اختر التفسير الميسّر المتاح دون إنترنت.');
      if ('caches' in window) {
        try {
          const cache = await caches.open(TAFSIR_DYNAMIC_CACHE);
          await cache.put(url, res.clone());
        } catch (e) {}
      }
      arr = await res.json();
      fromNet = true;
    }

    if (!Array.isArray(arr) || !arr.length) {
      throw new Error('وصل هذا التفسير فارغًا أو غير صالح من المصدر، ولم يُحفظ شيء. جرّب التفسير الميسّر أو أعد المحاولة لاحقًا.');
    }
    const map = {};
    for (const item of arr) {
      if (item && typeof item.text === 'string' && item.text.trim()) map[String(item.ayah)] = item.text;
    }
    if (!Object.keys(map).length) {
      throw new Error('وصل هذا التفسير فارغًا أو غير صالح من المصدر، ولم يُحفظ شيء. جرّب التفسير الميسّر أو أعد المحاولة لاحقًا.');
    }
    externalTafsirCache.set(key, map);
    try {
      await tafsirIdbSet(key, map);
    } catch (e) {
      return { map, sourceLabel: 'عُرض الآن لكن تعذّر حفظه على الجهاز (المساحة ممتلئة غالبًا) — قد لا يتاح دون إنترنت' };
    }
    return { map, sourceLabel: fromNet ? 'تم الحفظ للقراءة دون إنترنت ✓' : 'محفوظ أوفلاين ✓' };
  }

  const SHORT_AYAT = [
    [1, 1], [1, 2], [1, 5], [2, 45], [2, 152], [2, 153], [2, 186],
    [3, 139], [3, 173], [3, 200], [4, 103], [7, 56], [8, 46], [9, 51],
    [13, 28], [16, 128], [21, 87], [29, 69], [33, 41], [39, 53],
    [40, 60], [55, 13], [57, 4], [62, 10], [64, 11], [65, 3], [66, 8],
    [73, 8], [93, 5], [94, 5], [94, 6], [103, 1], [103, 2], [103, 3],
    [108, 1], [110, 1], [112, 1], [112, 2], [112, 3], [112, 4]
  ];
  const BASMALA_STRIP = /^ب\u0651?\u0650سْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*/;

  function getAyahOfDay(dayIdx) {
    if (!quranData) return null;
    const n = SHORT_AYAT.length;
    for (let k = 0; k < n; k++) {
      const ref = SHORT_AYAT[(dayIdx + k) % n];
      const s = quranData.surahs[ref[0] - 1];
      const a = s && s.ayahs[ref[1] - 1];
      if (!a) continue;
      let text = String(a.text || '');
      if (a.numberInSurah === 1 && ref[0] !== 1 && ref[0] !== 9) text = text.replace(BASMALA_STRIP, '');
      return { surah: s.number, surahName: s.name, ayah: a.numberInSurah, text: text };
    }
    const f = quranData.surahs[0];
    return { surah: 1, surahName: f.name, ayah: 1, text: f.ayahs[0].text };
  }

  /* ---- Surah Index & Quran Search ---- */
  async function renderQuran(arg) {
    const wantListen = arg === 'listen';
    if (arg && !wantListen) {
      const m = String(arg).match(/^(\d+)(?:\?ayah=(\d+)|[-:](\d+))?/);
      if (m) {
        return renderSurah(Number(m[1]), (m[2] || m[3]) ? Number(m[2] || m[3]) : null);
      }
    }
    const app = document.getElementById('app');
    const { S, N } = window.NoorApp;
    const gen = window.NoorApp && window.NoorApp.getRouteGen ? window.NoorApp.getRouteGen() : 0;
    app.innerHTML = '<h1 class="page-title">القرآن الكريم</h1><div class="card mut">جاري التحميل…</div>';
    try {
      const data = await loadQuran();
      if (window.NoorApp && window.NoorApp.getRouteGen && window.NoorApp.getRouteGen() !== gen) return;
      const lastBanner = S.last
        ? (() => {
            const [ls, la] = String(S.last).split('-');
            const sObj = data.surahs[Number(ls) - 1];
            return sObj
              ? `<div class="card row">
                   <div><b>متابعة القراءة</b><div class="mut">${sObj.name} · الآية ${N(la || 1)}</div></div>
                   <button class="btn" type="button" onclick="NoorApp.go('quran','${S.last}')">متابعة ←</button>
                 </div>`
              : '';
          })()
        : '';

      app.innerHTML = `
        <h1 class="page-title">القرآن الكريم</h1>
        ${lastBanner}
        <div class="card">
          <div class="row">
            <input id="quran-q" type="search" placeholder="ابحث باسم السورة أو رقمها أو بكلمة في الآيات…" style="flex:1;min-width:190px" oninput="NoorQuran.filterSurahs()" onkeydown="if(event.key==='Enter')NoorQuran.searchAyahs()">
            <button class="btn" type="button" onclick="NoorQuran.searchAyahs()">بحث في الآيات</button>
          </div>
          <div class="tab-strip" style="margin-top:10px">
            <button class="btn btn-outline active" id="qtab-surahs" type="button" onclick="NoorQuran.setIndexTab('surahs')">السور (114)</button>
            <button class="btn btn-outline" id="qtab-juz" type="button" onclick="NoorQuran.setIndexTab('juz')">الأجزاء (30)</button>
            <button class="btn btn-outline" id="qtab-hizb" type="button" onclick="NoorQuran.setIndexTab('hizb')">الأحزاب (60)</button>
            <button class="btn btn-outline" id="qtab-dl" type="button" onclick="NoorQuran.setIndexTab('dl')">السور المنزّلة</button>
            <button class="btn btn-outline" id="qtab-playlists" type="button" onclick="NoorQuran.setIndexTab('playlists')">قوائم الاستماع</button>
            <button class="btn btn-outline" id="qtab-fav" type="button" onclick="NoorQuran.setIndexTab('fav')">المفضلة ★ (${N(S.fav.q.length + (S.favSurahs ? S.favSurahs.length : 0))})</button>
          </div>
        </div>
        <div id="quran-out"></div>
      `;
      if (wantListen) setIndexTab('playlists'); else filterSurahs();
    } catch (e) {
      app.innerHTML = `<div class="card">⚠️ ${window.NoorSearch.escapeHtml(e.message)}</div>`;
    }
  }

  function setIndexTab(tab) {
    ['surahs', 'juz', 'hizb', 'dl', 'fav', 'playlists'].forEach(function (t) {
      const btn = document.getElementById('qtab-' + t);
      if (btn) btn.classList.toggle('active', t === tab);
    });
    if (tab === 'juz') return renderJuzList();
    if (tab === 'hizb') return renderHizbList();
    if (tab === 'dl') return renderDownloadedSurahs();
    if (tab === 'fav') return renderBookmarks();
    if (tab === 'playlists') return renderPlaylists();
    return filterSurahs();
  }

  function renderJuzList() {
    const out = document.getElementById('quran-out');
    if (!out || !juzIndex) return;
    const N = window.NoorApp.N;
    out.innerHTML = juzIndex.map(function (j) {
      return `
        <div class="card row">
          <div>
            <b>الجزء ${N(j.juz)}</b>
            <div class="mut">من ${j.surahName} · الآية ${N(j.ayah)} إلى ${j.endSurahName} · الآية ${N(j.endAyah)} · صفحة ${N(j.page)}</div>
          </div>
          <div class="actions-row" style="margin-top:0">
            <button class="btn" type="button" onclick="NoorApp.go('quran','${j.surah}-${j.ayah}')">قراءة</button>
            <button class="btn btn-outline" type="button" onclick="NoorApp.go('mushaf','${j.page}')">المصحف</button>
          </div>
        </div>`;
    }).join('');
  }

  function renderHizbList() {
    const out = document.getElementById('quran-out');
    if (!out || !hizbIndex) return;
    const N = window.NoorApp.N;
    out.innerHTML = hizbIndex.map(function (h) {
      return `
        <div class="card row">
          <div>
            <b>الحزب ${N(h.hizb)}</b> <span class="badge">الجزء ${N(h.juz)}</span>
            <div class="mut">من ${h.surahName} · الآية ${N(h.ayah)} إلى ${h.endSurahName} · الآية ${N(h.endAyah)} · صفحة ${N(h.page)}</div>
          </div>
          <div class="actions-row" style="margin-top:0">
            <button class="btn" type="button" onclick="NoorApp.go('quran','${h.surah}-${h.ayah}')">قراءة</button>
            <button class="btn btn-outline" type="button" onclick="NoorApp.go('mushaf','${h.page}')">المصحف</button>
          </div>
        </div>`;
    }).join('');
  }

  function filterSurahs() {
    const out = document.getElementById('quran-out');
    const qInput = document.getElementById('quran-q');
    if (!out || !quranData) return;
    const rawQ = (qInput && qInput.value ? qInput.value : '').trim();
    const normQ = window.NoorSearch.normalizeArabic(rawQ);
    const { N } = window.NoorApp;

    const filtered = quranData.surahs.filter(s => {
      if (!rawQ) return true;
      if (String(s.number) === rawQ) return true;
      return window.NoorSearch.normalizeArabic(s.name).includes(normQ);
    });

    out.innerHTML = filtered.length
      ? filtered.map(s => `
          <div class="card surah-row" onclick="NoorApp.go('quran','${s.number}')" role="button" tabindex="0" onkeydown="if(event.key==='Enter')NoorApp.go('quran','${s.number}')">
            <div class="row" style="justify-content:flex-start">
              <span class="surah-num">${N(s.number)}</span>
              <div>
                <div class="quran-text" translate="no" style="font-size:1.15rem;line-height:1.5">${s.name}</div>
                <div class="mut">${s.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} · ${N(s.ayahCount)} آية · صفحة ${N(s.ayahs[0].page)}</div>
              </div>
            </div>
            <span class="actions-row" style="margin-top:0">
              <button class="btn btn-outline hm-sm-btn" type="button" aria-label="${(window.NoorApp.S.favSurahs || []).includes(s.number) ? 'إزالة من السور المفضلة' : 'إضافة للسور المفضلة'}" aria-pressed="${(window.NoorApp.S.favSurahs || []).includes(s.number)}" onclick="event.stopPropagation();NoorQuran.toggleFavSurah(${s.number})">${(window.NoorApp.S.favSurahs || []).includes(s.number) ? '★' : '☆'}</button>
              <button class="btn btn-outline hm-sm-btn" type="button" onclick="event.stopPropagation();NoorAudio.play(${s.number},1)">استماع</button>
              <span class="badge">اقرأ</span>
            </span>
          </div>`).join('')
      : '<div class="card mut">لا توجد سورة بهذا الاسم أو الرقم — اضغط «بحث في الآيات» للبحث في نص القرآن.</div>';
  }

  async function searchAyahs() {
    const qInput = document.getElementById('quran-q');
    const out = document.getElementById('quran-out');
    if (!qInput || !out) return;
    const q = qInput.value.trim();
    if (!q) return filterSurahs();
    out.innerHTML = '<div class="card mut">جاري البحث في 6,236 آية…</div>';
    const hits = await window.NoorSearch.searchQuran(q, 60);
    const { N } = window.NoorApp;
    out.innerHTML = hits.length
      ? `<div class="mut" style="margin:6px 0">النتائج المطابقة (${N(hits.length)}${hits.length === 60 ? '+' : ''}):</div>` +
        hits.map(m => `
          <div class="card" style="cursor:pointer" onclick="NoorApp.go('quran','${m.surah}-${m.ayah}')">
            <div class="quran-text" translate="no">${fmtDisp(m.highlighted)} <span class="ayah-num">﴿${arDig(m.ayah)}﴾</span></div>
            <div class="mut">${m.surahName} · الآية ${N(m.ayah)}</div>
          </div>`).join('')
      : '<div class="card mut">لم يتم العثور على آيات مطابقة.</div>';
  }

  async function renderDownloadedSurahs() {
    const out = document.getElementById('quran-out');
    if (!out) return;
    out.innerHTML = '<div class="card mut">جاري فحص السور المنزّلة…</div>';
    const [data, stats] = await Promise.all([
      loadQuran(),
      window.NoorAudio && window.NoorAudio.getAudioCacheStats
        ? window.NoorAudio.getAudioCacheStats()
        : Promise.resolve({ surahs: [], estBytes: 0, fileCount: 0 })
    ]);
    const { N, icon } = window.NoorApp;
    const surahs = stats.surahs || [];
    if (!surahs.length) {
      out.innerHTML = '<div class="card mut">التلاوة تعمل بالإنترنت، ونزّل السورة لسماعها دون إنترنت. لا توجد سور منزّلة بعد — افتح أي سورة واضغط <b>«نزّل السورة»</b> (سيظهر حجمها التقديري ومصدرها قبل التنزيل)، أو افتح <button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.go(\'downloads\')">مدير التنزيلات</button></div>';
      return;
    }
    const mb = (stats.estBytes / (1024 * 1024)).toFixed(1);
    const reciters = (window.NoorAudio && window.NoorAudio.RECITERS) || {};
    const completeSurahs = surahs.filter(function (it) { return it.complete; }).map(function (it) { return it.surah; });
    out.innerHTML =
      (completeSurahs.length ? '<div class="card row"><div><b>المنزّلة كاملة (' + N(completeSurahs.length) + ')</b><div class="mut">تشغيلها بالتتابع دون إنترنت</div></div><button class="btn" type="button" onclick="NoorAudio.playQueue([' + completeSurahs.join(',') + '],0,\'المنزّلة\')">' + icon('play', 16) + ' شغّل الكل</button></div>' : '') +
      '<div class="card mut">إجمالي التلاوات المحفوظة: <b>' + N(stats.fileCount) + '</b> مقطعًا (~<bdi dir="ltr">' + N(mb) + ' MB</bdi> تقديرًا بالعينة' + (stats.sampleCount ? ' من ' + N(stats.sampleCount) + ' ملفًا' : '') + '). المصدر: everyayah.com. «مكتملة» تعني وجود كل آيات السورة في الذاكرة؛ غير المكتملة تُستكمل من هنا أو من <button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.go(\'downloads\')">مدير التنزيلات</button></div>' +
      surahs.map(function (item) {
        const sObj = data.surahs[item.surah - 1];
        if (!sObj) return '';
        const recName = (reciters[item.reciter] && reciters[item.reciter].name) ? reciters[item.reciter].name : item.reciter;
        const itemMb = (item.estBytes / (1024 * 1024)).toFixed(1);
        const safeRec = window.NoorSearch ? window.NoorSearch.escapeHtml(item.reciter) : item.reciter;
        return `
          <div class="card row">
            <div>
              <b class="quran-text" translate="no">${sObj.name}</b>
              <div class="mut">${window.NoorSearch ? window.NoorSearch.escapeHtml(recName) : recName} · ${N(item.files)} / ${N(sObj.ayahCount)} آية (${N(Math.min(100, Math.floor((item.files / sObj.ayahCount) * 100)))}%) · ${item.files >= sObj.ayahCount ? 'مكتملة أوفلاين ✓' : 'غير مكتملة — استكملها'} · ~${N(itemMb)} MB تقديريًا · المصدر: everyayah.com</div>
            </div>
            <div class="actions-row" style="margin-top:0">
              ${item.files >= sObj.ayahCount ? '' : `<button class="btn" type="button" onclick="NoorAudio.downloadSurah(${item.surah},null,'${safeRec}').then(function(){NoorQuran.renderDownloadedSurahs();})">استكمال</button>`}
              <button class="btn btn-outline" type="button" onclick="NoorAudio.setReciter('${safeRec}');NoorAudio.play(${item.surah},1)">${icon('play', 16)} استماع</button>
              <button class="btn btn-outline" type="button" onclick="NoorApp.go('quran','${item.surah}')">قراءة</button>
              <button class="btn btn-outline" type="button" onclick="NoorAudio.deleteSurahDownload('${safeRec}',${item.surah}).then(function(deleted){NoorQuran.renderDownloadedSurahs();if(deleted>0)NoorApp.toast('تم حذف تلاوة السورة');})">حذف</button>
            </div>
          </div>`;
      }).join('');
  }


  /* ألوان/وسوم/ملاحظات الآيات (S.bmMeta، انظر app.js sanitizeBmMeta).
     الحفظ من ورقة الآية يضيف الآية للمفضلة تلقائيًا إن لم تكن فيها،
     وإزالتها من المفضلة تحذف بياناتها الوصفية معها. */
  let bmFilterColor = '';
  let bmFilterTag = '';
  let bmQuery = '';
  let bmSheetColor = '';

  function bmMetaOf(key) {
    const S = window.NoorApp.S;
    const m = S.bmMeta && S.bmMeta[key];
    return m && typeof m === 'object' ? m : { color: '', tags: [], note: '', ts: 0 };
  }

  function setBmColor(surahNum, ayahNum, color, btnEl) {
    bmSheetColor = bmSheetColor === color ? '' : color;
    const wrap = document.getElementById('bm-colors');
    if (wrap) {
      wrap.querySelectorAll('.bm-color-btn').forEach(function (b) {
        const on = b.getAttribute('data-color') === bmSheetColor;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });
    }
  }

  function saveBmNote(surahNum, ayahNum) {
    const { S, sv, toast } = window.NoorApp;
    const key = surahNum + '-' + ayahNum;
    const noteEl = document.getElementById('bm-note');
    const tagsEl = document.getElementById('bm-tags');
    const note = noteEl ? noteEl.value.slice(0, 1000) : '';
    const tags = (tagsEl ? tagsEl.value : '')
      .split(/[,،]/).map(function (t) { return t.trim().slice(0, 30); })
      .filter(function (t, i, a) { return t && a.indexOf(t) === i; }).slice(0, 8);
    if (!S.bmMeta || typeof S.bmMeta !== 'object') S.bmMeta = {};
    if (!bmSheetColor && !tags.length && !note.trim()) {
      delete S.bmMeta[key];
      sv();
      toast('حُذفت ملاحظة الآية ولونها ووسومها');
      return;
    }
    S.bmMeta[key] = { color: bmSheetColor, tags: tags, note: note, ts: Date.now() };
    if (S.fav.q.indexOf(key) === -1) {
      S.fav.q.push(key);
      updateMoreBtnFavState(surahNum, ayahNum, true);
    }
    sv();
    toast('حُفظت ملاحظة الآية في المفضلة ★');
  }

  function setBmFilter(kind, value) {
    if (kind === 'color') bmFilterColor = bmFilterColor === value ? '' : value;
    else if (kind === 'tag') bmFilterTag = bmFilterTag === value ? '' : value;
    else if (kind === 'q') bmQuery = String(value || '');
    renderBmList();
    // تحديث حالة أزرار الفلتر دون إعادة رسم حقل البحث (حفاظًا على التركيز)
    document.querySelectorAll('[data-bm-filter]').forEach(function (b) {
      const k = b.getAttribute('data-bm-filter');
      const v = b.getAttribute('data-bm-value');
      const on = (k === 'color' && bmFilterColor === v) || (k === 'tag' && bmFilterTag === v);
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  async function renderBmList() {
    const listEl = document.getElementById('bm-list');
    if (!listEl) return;
    const data = await loadQuran();
    const { S, N } = window.NoorApp;
    const esc = window.NoorSearch.escapeHtml;
    const norm = window.NoorSearch.normalizeArabic;
    const q = norm(bmQuery.trim());
    const keys = S.fav.q.filter(function (key) {
      const meta = bmMetaOf(key);
      if (bmFilterColor && meta.color !== bmFilterColor) return false;
      if (bmFilterTag && (meta.tags || []).indexOf(bmFilterTag) === -1) return false;
      if (q) {
        const sn = Number(key.split('-')[0]);
        const sName = data.surahs[sn - 1] ? data.surahs[sn - 1].name : '';
        const hay = norm((meta.note || '') + ' ' + (meta.tags || []).join(' ') + ' ' + sName + ' ' + key);
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    if (!keys.length) {
      listEl.innerHTML = '<div class="card mut">' +
        (S.fav.q.length ? 'لا آيات مطابقة للفلتر/البحث الحالي.' : 'لا توجد آيات محفوظة بعد.') + '</div>';
      return;
    }
    listEl.innerHTML = keys.map(function (key) {
      const parts = key.split('-').map(Number);
      const sn = parts[0], an = parts[1];
      const surah = data.surahs[sn - 1];
      const a = surah && surah.ayahs ? surah.ayahs[an - 1] : null;
      if (!surah || !a) return '';
      const meta = bmMetaOf(key);
      const colorCls = meta.color ? ' bm-card-' + meta.color : '';
      const dot = meta.color ? '<span class="bm-dot bm-dot-' + meta.color + '" aria-label="لون ' + esc(window.NoorApp.BM_COLOR_LABELS[meta.color] || '') + '"></span>' : '';
      const tagsHtml = (meta.tags || []).map(function (t) {
        return '<button class="bm-tag" type="button" onclick="NoorQuran.setBmFilter(\'tag\',this.getAttribute(\'data-tag\'))" data-tag="' + esc(t) + '">' + esc(t) + '</button>';
      }).join('');
      const noteHtml = meta.note && meta.note.trim()
        ? '<div class="bm-note" style="white-space:pre-line">' + esc(meta.note) + '</div>' : '';
      return '<div class="card' + colorCls + '" id="bm-' + key + '">' +
        '<div class="quran-text" translate="no">' + getDisplayAyahText(sn, an, a.text) +
        ' <span class="ayah-num">﴿' + arDig(an) + '﴾</span></div>' + noteHtml +
        (tagsHtml ? '<div class="actions-row" style="margin-top:6px">' + tagsHtml + '</div>' : '') +
        '<div class="row" style="margin-top:8px"><span class="mut">' + dot + surah.name + ' · الآية ' + N(an) + '</span>' +
        '<div class="actions-row" style="margin-top:0">' +
        '<button class="btn" type="button" onclick="NoorAudio.play(' + sn + ',' + an + ')">استماع</button>' +
        '<button class="btn btn-outline" type="button" onclick="NoorApp.go(\'quran\',\'' + key + '\')">فتح</button>' +
        '<button class="btn btn-outline" type="button" onclick="NoorQuran.openAyahSheet(' + sn + ',' + an + ',this)">ملاحظة/لون</button>' +
        '<button class="btn btn-outline" type="button" onclick="NoorQuran.toggleFav(\'' + key + '\',this);var el=document.getElementById(\'bm-' + key + '\');if(el)el.remove()">إزالة</button>' +
        '</div></div></div>';
    }).join('');
  }

  async function renderBookmarks() {
    const out = document.getElementById('quran-out');
    if (!out) return;
    const data = await loadQuran();
    const { S, N, icon } = window.NoorApp;
    const favSurahs = (S.favSurahs || []).filter(n => data.surahs[n - 1]);
    const favSurahHtml = favSurahs.length
      ? '<div class="card row"><div><b>سوري المفضلة (' + N(favSurahs.length) + ')</b><div class="mut">تشغيلها بالتتابع كقائمة</div></div>' +
        '<button class="btn" type="button" onclick="NoorAudio.playQueue([' + favSurahs.join(',') + '],0,\'المفضلة\')">' + icon('play', 16) + ' شغّل الكل</button></div>' +
        favSurahs.map(n => {
          const sObj = data.surahs[n - 1];
          return '<div class="card row"><div><b class="quran-text" translate="no">' + sObj.name + '</b>' +
            '<div class="mut">' + N(sObj.ayahCount) + ' آية</div></div>' +
            '<div class="actions-row" style="margin-top:0">' +
            '<button class="btn" type="button" onclick="NoorAudio.play(' + n + ',1)">' + icon('play', 16) + ' استماع</button>' +
            '<button class="btn btn-outline" type="button" onclick="NoorApp.go(\'quran\',\'' + n + '\')">قراءة</button>' +
            '<button class="btn btn-outline" type="button" onclick="NoorQuran.toggleFavSurah(' + n + ')">إزالة ★</button>' +
            '</div></div>';
        }).join('')
      : '';
    if (!S.fav.q.length && !favSurahs.length) {
      out.innerHTML = '<div class="card mut">لا توجد مفضلة بعد. اضغط ☆ عند أي سورة أو آية لحفظها هنا، ومن «المزيد ⋯» عند الآية أضف لونًا وملاحظة ووسومًا.</div>';
      return;
    }
    const esc = window.NoorSearch.escapeHtml;
    const allTags = [];
    S.fav.q.forEach(function (key) {
      (bmMetaOf(key).tags || []).forEach(function (t) {
        if (allTags.indexOf(t) === -1) allTags.push(t);
      });
    });
    const colorChips = window.NoorApp.BM_COLORS.map(function (c) {
      return '<button class="btn btn-outline hm-sm-btn' + (bmFilterColor === c ? ' active' : '') + '" type="button" data-bm-filter="color" data-bm-value="' + c + '" aria-pressed="' + (bmFilterColor === c) + '" onclick="NoorQuran.setBmFilter(\'color\',\'' + c + '\')"><span class="bm-dot bm-dot-' + c + '"></span>' + window.NoorApp.BM_COLOR_LABELS[c] + '</button>';
    }).join('');
    const tagChips = allTags.map(function (t) {
      return '<button class="btn btn-outline hm-sm-btn' + (bmFilterTag === t ? ' active' : '') + '" type="button" data-bm-filter="tag" data-bm-value="' + esc(t) + '" aria-pressed="' + (bmFilterTag === t) + '" onclick="NoorQuran.setBmFilter(\'tag\',this.getAttribute(\'data-bm-value\'))">' + esc(t) + '</button>';
    }).join('');
    out.innerHTML = favSurahHtml +
      (S.fav.q.length
        ? '<div class="sec-head">آياتي المفضلة (' + N(S.fav.q.length) + ')</div>' +
          '<div class="card">' +
            '<input type="search" placeholder="ابحث في ملاحظاتك ووسومك واسم السورة…" aria-label="بحث في المفضلة والملاحظات" style="width:100%" value="' + esc(bmQuery) + '" oninput="NoorQuran.setBmFilter(\'q\',this.value)">' +
            '<div class="actions-row" style="margin-top:8px">' + colorChips + tagChips + '</div>' +
          '</div><div id="bm-list"></div>'
        : '');
    if (S.fav.q.length) renderBmList();
  }

  /* ---- قوائم الاستماع (محلية، تدخل النسخة الاحتياطية) ---- */
  function playlists() {
    const S = window.NoorApp.S;
    if (!Array.isArray(S.playlists)) S.playlists = [];
    return S.playlists;
  }
  function savePlaylists() {
    const S = window.NoorApp.S;
    S.playlists = window.NoorApp.sanitizePlaylists(S.playlists);
    window.NoorApp.sv();
  }
  function findPlaylist(id) {
    return playlists().filter(function (p) { return p.id === id; })[0] || null;
  }
  function toggleFavSurah(n) {
    const S = window.NoorApp.S;
    if (!Array.isArray(S.favSurahs)) S.favSurahs = [];
    const i = S.favSurahs.indexOf(n);
    if (i === -1) { S.favSurahs.push(n); window.NoorApp.toast('أُضيفت السورة للمفضلة ★'); }
    else { S.favSurahs.splice(i, 1); window.NoorApp.toast('أُزيلت السورة من المفضلة'); }
    window.NoorApp.sv();
    const favBtn = document.getElementById('qtab-fav');
    if (favBtn && favBtn.classList.contains('active')) renderBookmarks();
    else if (document.getElementById('quran-out')) filterSurahs();
  }
  function createPlaylist() {
    const input = document.getElementById('pl-new-name');
    const name = input ? input.value.trim().slice(0, 60) : '';
    if (playlists().length >= 30) { window.NoorApp.toast('الحد الأقصى 30 قائمة'); return; }
    playlists().push({
      id: 'pl-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36),
      name: name || ('قائمة ' + (playlists().length + 1)),
      items: []
    });
    savePlaylists();
    renderPlaylists();
  }
  function deletePlaylist(id) {
    const pl = findPlaylist(id);
    if (!pl) return;
    if (typeof window.confirm !== 'function' || !window.confirm('حذف قائمة «' + pl.name + '» (' + pl.items.length + ' سورة)؟')) return;
    window.NoorApp.S.playlists = playlists().filter(function (p) { return p.id !== id; });
    savePlaylists();
    renderPlaylists();
  }
  function renamePlaylist(id) {
    const pl = findPlaylist(id);
    if (!pl || typeof window.prompt !== 'function') return;
    const name = window.prompt('اسم القائمة', pl.name);
    if (name === null) return;
    pl.name = name.trim().slice(0, 60) || pl.name;
    savePlaylists();
    renderPlaylists();
  }
  function addToPlaylist(id) {
    const pl = findPlaylist(id);
    const sel = document.getElementById('pl-add-' + id);
    if (!pl || !sel) return;
    const n = Number(sel.value);
    if (!(n >= 1 && n <= 114)) return;
    if (pl.items.indexOf(n) !== -1) { window.NoorApp.toast('السورة موجودة في القائمة أصلًا'); return; }
    pl.items.push(n);
    savePlaylists();
    renderPlaylists();
  }
  function removeFromPlaylist(id, idx) {
    const pl = findPlaylist(id);
    if (!pl || idx < 0 || idx >= pl.items.length) return;
    pl.items.splice(idx, 1);
    savePlaylists();
    renderPlaylists();
  }
  function moveInPlaylist(id, idx, dir) {
    const pl = findPlaylist(id);
    if (!pl) return;
    const j = idx + dir;
    if (idx < 0 || j < 0 || j >= pl.items.length) return;
    const t = pl.items[idx]; pl.items[idx] = pl.items[j]; pl.items[j] = t;
    savePlaylists();
    renderPlaylists();
  }
  function playPlaylist(id, startIdx) {
    const pl = findPlaylist(id);
    if (!pl || !pl.items.length) { window.NoorApp.toast('القائمة فارغة — أضف سورًا أولًا'); return; }
    window.NoorAudio.playQueue(pl.items, startIdx || 0, pl.name);
  }
  async function renderPlaylists() {
    const out = document.getElementById('quran-out');
    if (!out) return;
    const data = await loadQuran();
    const { N, icon, escHtml } = window.NoorApp;
    const lists = playlists();
    const surahOpts = data.surahs.map(function (s) {
      return '<option value="' + s.number + '">' + N(s.number) + '. ' + s.name + '</option>';
    }).join('');
    out.innerHTML =
      '<div class="card"><b>قوائم الاستماع</b>' +
      '<p class="mut">أنشئ قائمة سور وشغّلها بالتتابع آيةً آية. القوائم محلية على جهازك وتدخل نسختك الاحتياطية؛ تشغيل سورة غير منزّلة يحتاج إنترنت عند أول سماع.</p>' +
      '<div class="row"><input id="pl-new-name" type="text" maxlength="60" placeholder="اسم القائمة (مثال: ورد الليل)" aria-label="اسم القائمة الجديدة" style="flex:1;min-width:180px">' +
      '<button class="btn" type="button" onclick="NoorQuran.createPlaylist()">إنشاء قائمة</button></div></div>' +
      (lists.length ? lists.map(function (pl) {
        const itemsHtml = pl.items.length ? pl.items.map(function (n, idx) {
          const sObj = data.surahs[n - 1];
          if (!sObj) return '';
          const dl = window.NoorAudio && window.NoorAudio.getDownloadStatus ? window.NoorAudio.getDownloadStatus(n) : null;
          const dlNote = dl && dl.files ? (' · منزّلة ' + N(dl.files) + '/' + N(dl.expected || sObj.ayahCount)) : '';
          return '<div class="row pl-item"><span><b>' + N(idx + 1) + '.</b> <span class="quran-text" translate="no">' + sObj.name + '</span> <span class="mut">' + N(sObj.ayahCount) + ' آية' + dlNote + '</span></span>' +
            '<span class="actions-row" style="margin-top:0">' +
            '<button class="btn btn-outline hm-sm-btn" type="button" aria-label="تشغيل من هنا" onclick="NoorQuran.playPlaylist(\'' + pl.id + '\',' + idx + ')">' + icon('play', 15) + '</button>' +
            '<button class="btn btn-outline hm-sm-btn" type="button" aria-label="لأعلى" ' + (idx === 0 ? 'disabled ' : '') + 'onclick="NoorQuran.moveInPlaylist(\'' + pl.id + '\',' + idx + ',-1)">↑</button>' +
            '<button class="btn btn-outline hm-sm-btn" type="button" aria-label="لأسفل" ' + (idx === pl.items.length - 1 ? 'disabled ' : '') + 'onclick="NoorQuran.moveInPlaylist(\'' + pl.id + '\',' + idx + ',1)">↓</button>' +
            '<button class="btn btn-outline hm-sm-btn" type="button" aria-label="إزالة من القائمة" onclick="NoorQuran.removeFromPlaylist(\'' + pl.id + '\',' + idx + ')">×</button>' +
            '</span></div>';
        }).join('') : '<div class="mut">قائمة فارغة — أضف أول سورة من الأسفل.</div>';
        return '<div class="card"><div class="row"><b>' + escHtml(pl.name) + ' <span class="badge">' + N(pl.items.length) + ' سورة</span></b>' +
          '<span class="actions-row" style="margin-top:0">' +
          '<button class="btn" type="button" ' + (pl.items.length ? '' : 'disabled ') + 'onclick="NoorQuran.playPlaylist(\'' + pl.id + '\',0)">' + icon('play', 16) + ' شغّل الكل</button>' +
          '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorQuran.renamePlaylist(\'' + pl.id + '\')">إعادة تسمية</button>' +
          '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorQuran.deletePlaylist(\'' + pl.id + '\')">حذف</button>' +
          '</span></div>' + itemsHtml +
          '<div class="row" style="margin-top:8px"><select id="pl-add-' + pl.id + '" aria-label="سورة للإضافة" style="flex:1;min-width:170px">' + surahOpts + '</select>' +
          '<button class="btn btn-outline" type="button" onclick="NoorQuran.addToPlaylist(\'' + pl.id + '\')">أضف سورة</button></div></div>';
      }).join('')
      : '<div class="card mut">لا قوائم بعد — أنشئ أول قائمة من الأعلى.</div>');
  }

  /* ---- Surah Reader ---- */
  let currentSurahNum = 1;

  // «عن السورة»: حقائق موثقة من بيانات المصحف المدمجة فقط
  // (Tanzil 1.1 عبر AlQuran Cloud) — لا مقدمة موضوعية مخترعة.
  // شرح المعنى مكانه التفسير الميسر تحت كل آية.
  function surahIntroHtml(s, sn) {
    const N = window.NoorApp.N;
    const first = s.ayahs[0];
    const last = s.ayahs[s.ayahs.length - 1];
    const sajdaCount = s.ayahs.filter(a => a.sajda).length;
    const juzRange = first.juz === last.juz
      ? 'الجزء ' + N(first.juz)
      : 'من الجزء ' + N(first.juz) + ' إلى الجزء ' + N(last.juz);
    const pageRange = first.page === last.page
      ? 'صفحة ' + N(first.page)
      : 'من صفحة ' + N(first.page) + ' إلى صفحة ' + N(last.page);
    return '<details class="card calm-disclosure"><summary>عن السورة</summary>' +
      '<div class="surah-intro-rows">' +
      '<div class="row"><span>ترتيبها في المصحف</span><b>' + N(sn) + ' من ' + N(114) + '</b></div>' +
      '<div class="row"><span>نزولها</span><b>' + (s.revelationType === 'Meccan' ? 'مكية' : 'مدنية') + '</b></div>' +
      '<div class="row"><span>عدد آياتها</span><b>' + N(s.ayahCount) + ' آية</b></div>' +
      '<div class="row"><span>موضعها</span><b>' + pageRange + ' · ' + juzRange + '</b></div>' +
      (sajdaCount ? '<div class="row"><span>سجدات التلاوة فيها</span><b>' + N(sajdaCount) + '</b></div>' : '') +
      (s.englishName ? '<div class="row"><span>اسمها بالإنجليزية</span><b dir="ltr">' + window.NoorSearch.escapeHtml(s.englishName) + '</b></div>' : '') +
      '</div>' +
      '<p class="mut calm-hint">هذه بيانات المصحف المدمجة (النص العثماني Tanzil 1.1). لمعنى الآيات ومقاصدها افتح «تفسير» تحت الآية — التفسير الميسر، مجمع الملك فهد.</p>' +
      '</details>';
  }

  async function renderSurah(surahNum, targetAyah) {
    const app = document.getElementById('app');
    const { S, sv, N } = window.NoorApp;
    const gen = window.NoorApp && window.NoorApp.getRouteGen ? window.NoorApp.getRouteGen() : 0;
    const sn = Math.max(1, Math.min(114, Number(surahNum) || 1));
    currentSurahNum = sn;
    app.innerHTML = '<div class="card mut">جاري فتح السورة…</div>';

    try {
      const [data, mutaRaw] = await Promise.all([
        loadQuran(),
        window.NoorApp.loadMutashabihat ? window.NoorApp.loadMutashabihat().catch(function () { return {}; }) : Promise.resolve({})
      ]);
      if (window.NoorApp && window.NoorApp.getRouteGen && window.NoorApp.getRouteGen() !== gen) return;
      const mutaIdx = buildMutaIndex(mutaRaw);
      const s = data.surahs[sn - 1];
      const safeTarget = targetAyah ? Math.max(1, Math.min(s.ayahCount, Number(targetAyah) || 1)) : 1;
      S.tafsir = normalizeTafsirEdition(S.tafsir);
      S.last = `${sn}-${safeTarget}`;
      sv();
      if (window.NoorApp.recordResume) window.NoorApp.recordResume('read', sn, safeTarget);

      const recOptions = Object.entries(window.NoorAudio.RECITERS)
        .map(([k, v]) => `<option value="${k}" ${k === S.rec ? 'selected' : ''}>${v.name}</option>`)
        .join('');
      const surahOptions = data.surahs
        .map(x => `<option value="${x.number}" ${x.number === sn ? 'selected' : ''}>${N(x.number)}. ${x.name}</option>`)
        .join('');
      const tafsirOptions = Object.entries(TAFSIR_EDITIONS)
        .map(([k, v]) => `<option value="${k}" ${k === S.tafsir ? 'selected' : ''}>${v.label}</option>`)
        .join('');

      const isDl = window.NoorAudio && window.NoorAudio.isSurahDownloaded && window.NoorAudio.isSurahDownloaded(sn);
      const headerHtml = `
        <div class="card hero">
          <h1 class="quran-text" translate="no" style="color:#f4d97a;font-size:1.65rem;margin:0">${s.name}</h1>
          <div class="mut">${s.revelationType === 'Meccan' ? 'سورة مكية' : 'سورة مدنية'} · ${N(s.ayahCount)} آية · صفحة ${N(s.ayahs[0].page)}</div>
          <div><span class="badge source-badge" title="النص العثماني: Tanzil الإصدار 1.1 عبر AlQuran Cloud، منقول حرفيًا دون تعديل — التفاصيل في صفحة المصادر">النص العثماني · Tanzil 1.1</span></div>
          ${S.tafsir === 'ar-tafsir-muyassar' ? '<div class="mut" style="font-size:0.82rem;margin-top:4px">التفسير الميسّر يشرح بعض الآيات في مجموعات بنص واحد يتكرر تحت كل آية من المجموعة — نعلّمه بعبارة «تفسير مجموعة آيات».</div>' : ''}
          <div class="actions-row" style="justify-content:center;margin-top:12px">
            <button class="btn btn-gold" type="button" onclick="NoorAudio.play(${sn},1)">${window.NoorApp.icon('play', 18)} استماع للسورة</button>
            <button id="dl-surah-btn" data-surah="${sn}" class="btn btn-outline ${isDl ? 'active' : ''}" type="button" onclick="NoorAudio.downloadSurah(${sn},this)">${window.NoorApp.icon(isDl ? 'check' : 'download', 18)} ${isDl ? 'متاحة أوفلاين ✓' : 'نزّل السورة'}</button>
            ${sn > 1 ? `<button class="btn btn-outline" type="button" onclick="NoorApp.go('quran','${sn - 1}')">السورة السابقة</button>` : ''}
            ${sn < 114 ? `<button class="btn btn-outline" type="button" onclick="NoorApp.go('quran','${sn + 1}')">السورة التالية</button>` : ''}
          </div>
          <div class="mut" style="font-size:0.82rem;margin-top:8px">${isDl ? 'تلاوة هذه السورة منزّلة وتعمل دون إنترنت.' : 'التلاوة تعمل بالإنترنت، ونزّل السورة لسماعها دون إنترنت.'}</div>
        </div>
        <div class="card">
          <div class="row">
            <select aria-label="اختر السورة" onchange="NoorApp.go('quran',this.value)">${surahOptions}</select>
            <select aria-label="اختر القارئ" onchange="NoorAudio.setReciter(this.value)">${recOptions}</select>
            <select id="surah-tafsir-select" aria-label="مصدر التفسير" onchange="NoorQuran.onTafsirEditionChange(this.value)">${tafsirOptions}</select>
          </div>
          <div class="row" style="margin-top:8px">
            <div class="actions-row" style="margin-top:0">
              <button class="btn btn-outline ${S.mode === 'ayah' ? 'active' : ''}" type="button" onclick="NoorApp.S.mode='ayah';NoorApp.sv();NoorQuran.renderSurah(${sn})">آية بآية</button>
              <button class="btn btn-outline ${S.mode === 'page' ? 'active' : ''}" type="button" onclick="NoorApp.S.mode='page';NoorApp.sv();NoorQuran.renderSurah(${sn})">نص متصل</button>
            </div>
            <div class="actions-row" style="margin-top:0">
              <button class="btn btn-outline" type="button" aria-label="تصغير الخط" onclick="NoorApp.setFontSize((NoorApp.S.fs||24)-2)">${window.NoorApp.icon('zoomOut', 18)} تصغير</button>
              <button class="btn btn-outline" type="button" aria-label="تكبير الخط" onclick="NoorApp.setFontSize((NoorApp.S.fs||24)+2)">${window.NoorApp.icon('zoomIn', 18)} تكبير</button>
              <button class="btn btn-outline" type="button" onclick="NoorApp.toggleTheme()">تبديل المظهر</button>
              <button class="btn btn-outline ${wordTapMode ? 'active' : ''}" type="button" aria-pressed="${wordTapMode}" onclick="NoorQuran.toggleWordTap(${sn})">${window.NoorApp.icon('play', 18)} نطق كلمة: ${wordTapMode ? 'مفعّل' : 'مغلق'}</button>
            </div>
          </div>
        </div>`;

      const headerExtraHtml =
        (wordTapMode ? '<div class="card mut" style="padding:10px 14px">وضع نطق الكلمة مفعّل: اضغط أي كلمة لسماع نطقها من تلاوة الآية. التلاوة تعمل بالإنترنت، ونزّل السورة لسماعها دون إنترنت.</div>' : '') +
        surahIntroHtml(s, sn);
      const basmalaHtml = (basmalaSeparated() && sn !== 1 && sn !== 9)
        ? '<div class="basmala" translate="no">' + BASMALA_TEXT + '</div>'
        : '';

      let bodyHtml = '';
      if (S.mode === 'page') {
        bodyHtml = `<div class="card quran-text" translate="no" style="text-align:justify">${basmalaHtml}${
          s.ayahs.map(a => `<span class="mushaf-ayah" id="ayah-${sn}-${a.numberInSurah}" data-surah="${sn}" data-ayah="${a.numberInSurah}" onclick="NoorAudio.play(${sn},${a.numberInSurah})">${renderWordsHtml(getDisplayAyahText(sn, a.numberInSurah, a.text))} <span class="ayah-num">﴿${arDig(a.numberInSurah)}﴾</span>${a.sajda ? ' <span class="sajda-mark" title="آية سجدة تلاوة">۩ سجدة</span>' : ''} </span>`).join('')
        }</div>`;
      } else {
        bodyHtml = (basmalaHtml ? '<div class="card quran-text" style="padding:10px 14px">' + basmalaHtml.replace('margin: 0 0 0.6em', '') + '</div>' : '') + s.ayahs.map(a => {
          const key = `${sn}-${a.numberInSurah}`;
          const isFav = S.fav.q.includes(key);
          const sajdaTag = a.sajda ? ' <span class="sajda-mark" title="آية سجدة تلاوة">۩ سجدة</span>' : '';
          const dispText = getDisplayAyahText(sn, a.numberInSurah, a.text);
          const simRefs = mutaIdx.byAyah[sn + ':' + a.numberInSurah] || [];
          const moreIcon = isFav
            ? window.NoorApp.icon('starFilled', 16) + ' '
            : (simRefs.length ? window.NoorApp.icon('sparkles', 16) + ' ' : '');
          return `
            <div class="card ayah-card" id="ayah-${sn}-${a.numberInSurah}" data-surah="${sn}" data-ayah="${a.numberInSurah}">
              <div class="quran-text" translate="no">${renderWordsHtml(dispText)} <span class="ayah-num">﴿${arDig(a.numberInSurah)}﴾</span>${sajdaTag}</div>
              <div class="actions-row ayah-actions-compact" role="group" aria-label="إجراءات الآية ${a.numberInSurah}">
                <button class="btn ayah-act" type="button" aria-label="استماع للآية ${a.numberInSurah}" onclick="NoorAudio.play(${sn},${a.numberInSurah})">${window.NoorApp.icon('play', 16)} استماع</button>
                <button class="btn btn-outline ayah-act" type="button" onclick="NoorQuran.toggleTafsir(${sn},${a.numberInSurah})">${window.NoorApp.icon('bookOpen', 16)} تفسير</button>
                <button class="btn btn-outline ayah-act ${isFav ? 'active' : ''}" type="button" aria-pressed="${isFav}" onclick="NoorQuran.toggleFav('${key}',this)">${window.NoorApp.icon(isFav ? 'starFilled' : 'star', 16)} ${isFav ? 'محفوظة' : 'مفضلة'}</button>
                <button class="btn btn-outline ayah-act" type="button" aria-label="نسخ نص الآية ${a.numberInSurah}" onclick="NoorQuran.copyAyah(${sn},${a.numberInSurah})">${window.NoorApp.icon('copy', 16)} نسخ</button>
                <button class="btn btn-outline ayah-act" type="button" aria-label="مشاركة الآية ${a.numberInSurah}" onclick="NoorQuran.shareAyah(${sn},${a.numberInSurah})">${window.NoorApp.icon('share', 16)} مشاركة</button>
                <button class="btn btn-outline ayah-act ayah-more-btn ${isFav ? 'active' : ''}" id="more-btn-${sn}-${a.numberInSurah}" data-muta="${simRefs.length ? 1 : 0}" type="button" aria-label="خيارات إضافية للآية ${a.numberInSurah}: تكرار وملاحظة ومتشابهات وصورة" onclick="NoorQuran.openAyahSheet(${sn},${a.numberInSurah},this)">${moreIcon}المزيد ⋯</button>
              </div>
              <div id="tafsir-${sn}-${a.numberInSurah}" class="tafsir-box" hidden></div>
              <div id="muta-${sn}-${a.numberInSurah}" class="muta-box" hidden></div>
            </div>`;
        }).join('');
      }

      app.innerHTML = headerHtml + headerExtraHtml + bodyHtml;
      window.NoorAudio.highlightCurrent();

      if (targetAyah) {
        const el = document.getElementById(`ayah-${sn}-${targetAyah}`);
        if (el) {
          el.classList.add('ayah-jump-hl');
          if (el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setTimeout(function () { el.classList.remove('ayah-jump-hl'); }, 4000);
        }
      }
    } catch (e) {
      app.innerHTML = `<div class="card">⚠️ ${window.NoorSearch.escapeHtml(e.message)}</div>`;
    }
  }

  async function renderTafsirBox(surahNum, ayahNum) {
    const box = document.getElementById(`tafsir-${surahNum}-${ayahNum}`);
    if (!box) return;
    const ed = normalizeTafsirEdition(window.NoorApp.S.tafsir);
    box.hidden = false;
    box.innerHTML = '<span class="mut">جاري تحميل التفسير…</span>';
    try {
      const { map, sourceLabel } = await loadTafsirForSurah(ed, surahNum);
      const txt = map[String(ayahNum)] || 'لم يتوفر نص التفسير لهذه الآية.';
      // Al-Muyassar (and some other editions) explain a group of ayat
      // in one text, repeated verbatim under each ayah in the data.
      // Detect the adjacent identical run and label it, so the
      // repetition reads as grouping, not a copy error. Display only.
      let groupLabel = '';
      if (map[String(ayahNum)]) {
        let gFrom = ayahNum;
        let gTo = ayahNum;
        while (gFrom > 1 && map[String(gFrom - 1)] === txt) gFrom--;
        while (map[String(gTo + 1)] === txt) gTo++;
        if (gTo > gFrom) {
          groupLabel = '<div class="mut" style="margin-bottom:6px">' +
            window.NoorApp.icon('bookOpen', 15) +
            ' تفسير مجموعة آيات (' + window.NoorApp.N(gFrom) + '–' + window.NoorApp.N(gTo) +
            '): نص واحد يشرح هذه الآيات معًا، ويتكرر تحت كل آية منها كما هو في المصدر.</div>';
        }
      }
      const attr = (TAFSIR_EDITIONS[ed] && TAFSIR_EDITIONS[ed].attr) || '';
      const opts = Object.entries(TAFSIR_EDITIONS)
        .map(([k, v]) => `<option value="${k}" ${k === ed ? 'selected' : ''}>${v.label}</option>`)
        .join('');
      box.innerHTML = `
        <div class="row" style="margin-bottom:8px">
          <div>
            <b>${attr}</b>
            <span class="badge" style="margin-inline-end:6px">${sourceLabel}</span>
          </div>
          <div class="actions-row" style="margin-top:0">
            <select aria-label="تبديل كتاب التفسير" style="min-height:44px;padding:4px 10px" onchange="NoorQuran.onTafsirEditionChange(this.value)">${opts}</select>
            <button class="btn btn-outline" type="button" style="min-height:44px;padding:4px 10px" onclick="document.getElementById('tafsir-${surahNum}-${ayahNum}').hidden=true">إغلاق ✕</button>
          </div>
        </div>
        ${groupLabel}
        <div style="white-space:pre-line">${window.NoorSearch.displayHtml(txt)}</div>
      `;
    } catch (e) {
      box.innerHTML = `<span class="mut">⚠️ ${window.NoorSearch.escapeHtml(e.message)}</span>`;
    }
  }

  async function toggleTafsir(surahNum, ayahNum) {
    const box = document.getElementById(`tafsir-${surahNum}-${ayahNum}`);
    if (!box) return;
    if (!box.hidden) {
      box.hidden = true;
      return;
    }
    if (window.NoorApp.recordResume) window.NoorApp.recordResume('tafsir', surahNum, ayahNum);
    await renderTafsirBox(surahNum, ayahNum);
  }

  async function onTafsirEditionChange(edition) {
    const ed = normalizeTafsirEdition(edition);
    window.NoorApp.S.tafsir = ed;
    window.NoorApp.sv();
    const topSel = document.getElementById('surah-tafsir-select');
    if (topSel) topSel.value = ed;
    const openBoxes = document.querySelectorAll('.tafsir-box:not([hidden])');
    for (const box of openBoxes) {
      const m = box.id.match(/^tafsir-(\d+)-(\d+)$/);
      if (m) await renderTafsirBox(Number(m[1]), Number(m[2]));
    }
  }

  // Updates bookmark button IN PLACE without reloading route() or stopping audio!
  function updateMoreBtnFavState(surahNum, ayahNum, isFav) {
    const moreBtn = document.getElementById('more-btn-' + surahNum + '-' + ayahNum);
    if (!moreBtn) return;
    moreBtn.classList.toggle('active', isFav);
    const hasMuta = moreBtn.getAttribute('data-muta') === '1';
    const ic = isFav
      ? window.NoorApp.icon('starFilled', 16) + ' '
      : (hasMuta ? window.NoorApp.icon('sparkles', 16) + ' ' : '');
    moreBtn.innerHTML = ic + 'المزيد ⋯';
  }

  function toggleFav(key, btnEl) {
    const { S, sv, toast } = window.NoorApp;
    const arr = S.fav.q;
    const idx = arr.indexOf(key);
    const added = idx < 0;
    if (added) arr.push(key);
    else {
      arr.splice(idx, 1);
      if (S.bmMeta) delete S.bmMeta[key];
    }
    sv();
    if (btnEl) {
      btnEl.classList.toggle('active', added);
      btnEl.setAttribute('aria-pressed', String(added));
      if (btnEl.classList.contains('sheet-item')) {
        btnEl.innerHTML = (added ? window.NoorApp.icon('starFilled', 18) + ' إزالة من المفضلة' : window.NoorApp.icon('star', 18) + ' حفظ في المفضلة');
      } else {
        btnEl.innerHTML = added ? window.NoorApp.icon('starFilled', 16) + ' محفوظة' : window.NoorApp.icon('star', 16) + ' مفضلة';
      }
    }
    const parts = String(key).split('-');
    if (parts.length === 2) updateMoreBtnFavState(Number(parts[0]), Number(parts[1]), added);
    toast(added ? 'أُضيفت الآية إلى المفضلة ★' : 'أُزيلت الآية من المفضلة');
  }

  function getAyahRecord(surahNum, ayahNum) {
    const s = quranData && quranData.surahs ? quranData.surahs[surahNum - 1] : null;
    const a = s && s.ayahs ? s.ayahs[ayahNum - 1] : null;
    return s && a ? { s, a } : null;
  }

  // Copy/share use the ORIGINAL Uthmani rasm text exactly as stored
  // (rec.a.text), never formatQuranDisplay's presentation transform
  // and never the basmala-stripped display form. Decision documented
  // in app.js formatQuranDisplay and on the sources page. The
  // share-card image keeps the display form (it is a picture).
  function copyAyah(surahNum, ayahNum) {
    const rec = getAyahRecord(surahNum, ayahNum);
    if (!rec) return;
    const txt = `${rec.a.text} ﴿${window.NoorApp.N(ayahNum)}﴾ — ${rec.s.name}`;
    window.NoorApp.copyText(txt);
  }

  function shareAyah(surahNum, ayahNum) {
    const rec = getAyahRecord(surahNum, ayahNum);
    if (!rec) return;
    const txt = `${rec.a.text} ﴿${window.NoorApp.N(ayahNum)}﴾ — ${rec.s.name}`;
    window.NoorApp.shareText(txt, rec.s.name);
  }

  /* ---- Verse-to-Image Share Card ---- */
  function wrapTextLines(ctx, text, maxWidth) {
    const words = text.split(/\s+/);
    const lines = [];
    let current = '';
    for (const w of words) {
      const test = current ? current + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function drawCornerStar(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }

  async function drawShareCard(surahNum, ayahNum, theme = 'emerald') {
    const canvas = document.getElementById('share-canvas');
    const rec = getAyahRecord(surahNum, ayahNum);
    if (!canvas || !rec) return;
    await document.fonts.ready;

    document.querySelectorAll('[data-card-theme]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.cardTheme === theme);
      btn.setAttribute('aria-pressed', String(btn.dataset.cardTheme === theme));
    });

    const ctx = canvas.getContext('2d');
    const W = 1080, H = 1080;
    const palettes = {
      emerald: { bg1: '#166950', bg2: '#072a1f', fg: '#ffffff', gold: '#e5c158', muted: '#d8e7df' },
      parchment: { bg1: '#f8f0da', bg2: '#ead9b3', fg: '#1f1810', gold: '#946b14', muted: '#5c4832' },
      night: { bg1: '#162620', bg2: '#080f0c', fg: '#f2ebd9', gold: '#d4af37', muted: '#b6c5bd' }
    };
    const p = palettes[theme] || palettes.emerald;

    const grad = ctx.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H / 2, W * 0.72);
    grad.addColorStop(0, p.bg1);
    grad.addColorStop(1, p.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle geometric inner frame & corner medallions
    ctx.strokeStyle = p.gold;
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.lineWidth = 2;
    ctx.strokeRect(54, 54, W - 108, H - 108);

    drawCornerStar(ctx, 84, 84, 16, p.gold);
    drawCornerStar(ctx, W - 84, 84, 16, p.gold);
    drawCornerStar(ctx, 84, H - 84, 16, p.gold);
    drawCornerStar(ctx, W - 84, H - 84, 16, p.gold);

    // Top ornamental divider
    ctx.fillStyle = p.gold;
    ctx.font = 'bold 28px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('۞  بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  ۞', W / 2, 118);

    ctx.strokeStyle = p.gold;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(220, 158);
    ctx.lineTo(W - 220, 158);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Centered Uthmanic Quranic verse
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const verseStr = `${getDisplayAyahText(surahNum, ayahNum, rec.a.text)} ﴿${arDig(ayahNum)}﴾`;
    const len = verseStr.length;
    const ratio = len > 800 ? 1.42 : len > 400 ? 1.58 : 1.85;
    const maxW = W - 150;
    let fontSize = len > 900 ? 24 : len > 500 ? 30 : len > 260 ? 34 : len > 140 ? 42 : 52;
    ctx.font = `${fontSize}px 'QuranMarks', UthmanicHafs, Scheherazade, AmiriQuran, serif`;
    let lines = wrapTextLines(ctx, verseStr, maxW);
    while (lines.length * (fontSize * ratio) > 620 && fontSize > 14) {
      fontSize -= 2;
      ctx.font = `${fontSize}px 'QuranMarks', UthmanicHafs, Scheherazade, AmiriQuran, serif`;
      lines = wrapTextLines(ctx, verseStr, maxW);
    }

    const lineH = fontSize * ratio;
    const blockH = lines.length * lineH;
    const centerY = 505;
    const startY = centerY - blockH / 2 + lineH / 2;
    ctx.fillStyle = p.fg;
    lines.forEach((line, idx) => {
      ctx.fillText(line, W / 2, startY + idx * lineH);
    });

    // Bottom separator & Surah citation
    ctx.strokeStyle = p.gold;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(260, H - 205);
    ctx.lineTo(W - 260, H - 205);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = p.gold;
    ctx.font = 'bold 34px Cairo, sans-serif';
    ctx.fillText(`${rec.s.name} · الآية ${window.NoorApp.N(ayahNum)}`, W / 2, H - 150);
    ctx.fillStyle = p.muted;
    ctx.font = '24px Cairo, sans-serif';
    ctx.fillText('نور الإسلام – Noor Al Islam', W / 2, H - 96);
  }

  function onModalBackdropClick(e) {
    if (e.target && e.target.id === 'modal-root') closeModal();
  }

  let lastModalTrigger = null;

  function getModalFocusables(root) {
    if (!root) return [];
    return Array.prototype.slice.call(
      root.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter(function (el) {
      return el.offsetParent !== null || el === document.activeElement;
    });
  }

  /* #8: focus the dialog container itself on open (tabindex=-1),
     not the first button (usually «إغلاق», which then showed a heavy
     focus ring as if pre-selected). Keyboard users still Tab into
     the controls and the trap below keeps focus inside; the
     :focus-visible outline is intentionally kept. */
  function focusModalFirst(root) {
    if (!root) return;
    const box = root.querySelector('.sheet-box, .modal-box');
    if (box) {
      if (!box.hasAttribute('tabindex')) box.setAttribute('tabindex', '-1');
      try { box.focus(); return; } catch (e) {}
    }
    const els = getModalFocusables(root);
    if (els.length) {
      try { els[0].focus(); } catch (e) {}
    }
  }

  function onModalKeydown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key !== 'Tab') return;
    const root = document.getElementById('modal-root');
    const els = getModalFocusables(root);
    if (!els.length) return;
    const first = els[0];
    const last = els[els.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first || !root.contains(document.activeElement) ||
          document.activeElement.classList.contains('sheet-box') ||
          document.activeElement.classList.contains('modal-box')) {
        e.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last || !root.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  }

  let sheetGen = 0;

  async function openAyahSheet(surahNum, ayahNum, triggerEl) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    // Generation guard: if the user navigates away (route change) or
    // opens another sheet while data loads, this sheet must not pop
    // up over the new page.
    const myGen = ++sheetGen;
    const routeGen = window.NoorApp && window.NoorApp.getRouteGen ? window.NoorApp.getRouteGen() : 0;
    if (root.classList.contains('hidden')) {
      lastModalTrigger = triggerEl || document.activeElement;
    }
    let sName = 'سورة ' + window.NoorApp.N(surahNum);
    let simRefs = [];
    let mutaLoadFailed = false;
    try {
      const pair = await Promise.all([
        loadQuran(),
        window.NoorApp.loadMutashabihat ? window.NoorApp.loadMutashabihat().catch(function () { return null; }) : Promise.resolve(null)
      ]);
      const qData = pair[0];
      const mutaRaw = pair[1];
      if (qData && qData.surahs && qData.surahs[surahNum - 1]) {
        sName = qData.surahs[surahNum - 1].name;
      }
      if (mutaRaw) {
        const mutaIdx = buildMutaIndex(mutaRaw);
        simRefs = mutaIdx.byAyah[surahNum + ':' + ayahNum] || [];
      } else {
        // Unknown, not "none": keep the button so the user can retry
        // from toggleMutashabihat instead of losing the feature.
        mutaLoadFailed = true;
      }
    } catch (e) { mutaLoadFailed = true; }
    if (myGen !== sheetGen) return;
    if (window.NoorApp && window.NoorApp.getRouteGen && window.NoorApp.getRouteGen() !== routeGen) return;
    const hasAudio = !!(window.NoorAudio && window.NoorAudio.playWithRepeat);

    const { S, N, icon } = window.NoorApp;
    const key = surahNum + '-' + ayahNum;
    const isFav = S.fav && Array.isArray(S.fav.q) && S.fav.q.indexOf(key) >= 0;
    const bmMeta = bmMetaOf(key);
    bmSheetColor = bmMeta.color || '';
    const bmEsc = window.NoorSearch.escapeHtml;
    const bmEditorHtml =
      '<div style="margin:6px 0 12px;border-top:1px solid var(--border);padding-top:10px">' +
        '<div class="mut" style="margin-bottom:6px;font-weight:700">' + icon('bookmark', 16) + ' إشارة ملوّنة وملاحظة ووسوم</div>' +
        '<div class="actions-row" id="bm-colors" style="margin-top:0" role="group" aria-label="لون الإشارة">' +
          window.NoorApp.BM_COLORS.map(function (c) {
            return '<button class="bm-color-btn' + (bmSheetColor === c ? ' active' : '') + '" type="button" data-color="' + c + '" aria-pressed="' + (bmSheetColor === c) + '" aria-label="لون ' + window.NoorApp.BM_COLOR_LABELS[c] + '" onclick="NoorQuran.setBmColor(' + surahNum + ',' + ayahNum + ',\'' + c + '\',this)"><span class="bm-dot bm-dot-' + c + '"></span>' + window.NoorApp.BM_COLOR_LABELS[c] + '</button>';
          }).join('') +
        '</div>' +
        '<textarea id="bm-note" rows="3" maxlength="1000" placeholder="ملاحظتك على الآية (تُحفظ محليًا وتدخل نسختك الاحتياطية)…" aria-label="ملاحظة على الآية" style="width:100%;margin-top:8px">' + bmEsc(bmMeta.note || '') + '</textarea>' +
        '<input id="bm-tags" type="text" placeholder="وسوم مفصولة بفواصل: حفظ، تدبر، دعاء" aria-label="وسوم الآية" style="width:100%;margin-top:8px" value="' + bmEsc((bmMeta.tags || []).join('، ')) + '">' +
        '<div class="actions-row"><button class="btn" type="button" onclick="NoorQuran.saveBmNote(' + surahNum + ',' + ayahNum + ')">حفظ الإشارة والملاحظة</button></div>' +
        '<div class="mut" style="font-size:0.82rem">الحفظ يضيف الآية للمفضلة إن لم تكن فيها. إفراغ الكل وحفظه يحذف اللون والملاحظة والوسوم.</div>' +
      '</div>';
    const activeRep = window.NoorAudio && window.NoorAudio.getRepeatMode ? window.NoorAudio.getRepeatMode() : 1;

    root.classList.remove('hidden');
    root.onclick = onModalBackdropClick;
    window.removeEventListener('keydown', onModalKeydown);
    window.addEventListener('keydown', onModalKeydown);

    root.innerHTML = `
      <div class="sheet-box" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="ayah-sheet-title">
        <div class="row" style="margin-bottom:10px">
          <strong id="ayah-sheet-title" class="quran-text" translate="no" style="font-size:1.15rem">${sName} · الآية ${N(ayahNum)}</strong>
          <button class="btn btn-outline" type="button" aria-label="إغلاق" onclick="NoorQuran.closeModal()">${icon('close', 18)} إغلاق</button>
        </div>
        <div style="margin:6px 0 12px">
          <div class="mut" style="margin-bottom:6px;font-weight:700">${icon('repeat', 16)} تكرار الآية للحفظ</div>
          <div class="repeat-pills" role="group" aria-label="عدد مرات تكرار الآية">
            <button class="repeat-pill ${activeRep === 1 ? 'active' : ''}" type="button" aria-pressed="${activeRep === 1}" ${hasAudio ? '' : 'disabled '}onclick="window.NoorAudio && NoorAudio.playWithRepeat(${surahNum},${ayahNum},1);NoorQuran.closeModal()">مرة</button>
            <button class="repeat-pill ${activeRep === 3 ? 'active' : ''}" type="button" aria-pressed="${activeRep === 3}" ${hasAudio ? '' : 'disabled '}onclick="window.NoorAudio && NoorAudio.playWithRepeat(${surahNum},${ayahNum},3);NoorQuran.closeModal()">٣ مرات</button>
            <button class="repeat-pill ${activeRep === 5 ? 'active' : ''}" type="button" aria-pressed="${activeRep === 5}" ${hasAudio ? '' : 'disabled '}onclick="window.NoorAudio && NoorAudio.playWithRepeat(${surahNum},${ayahNum},5);NoorQuran.closeModal()">٥ مرات</button>
            <button class="repeat-pill ${activeRep === 'inf' ? 'active' : ''}" type="button" aria-pressed="${activeRep === 'inf'}" ${hasAudio ? '' : 'disabled '}onclick="window.NoorAudio && NoorAudio.playWithRepeat(${surahNum},${ayahNum},'inf');NoorQuran.closeModal()">مستمر</button>
          </div>
          ${hasAudio ? '' : '<div class="mut" style="margin:-6px 0 10px">مشغل التلاوة غير متاح في هذه النسخة.</div>'}
        </div>
        ${bmEditorHtml}
        <div class="sheet-list">
          <button class="sheet-item ${isFav ? 'active' : ''}" type="button" aria-pressed="${isFav}" onclick="NoorQuran.toggleFav('${key}',this)">${isFav ? icon('starFilled', 18) + ' إزالة من المفضلة' : icon('star', 18) + ' حفظ في المفضلة'}</button>
          ${(simRefs.length || mutaLoadFailed) ? `<button class="sheet-item" type="button" onclick="NoorQuran.closeModal();NoorQuran.toggleMutashabihat(${surahNum},${ayahNum})">${icon('sparkles', 18)} متشابهاتها${simRefs.length ? ' (' + N(simRefs.length) + ')' : ''}</button>` : ''}
          <button class="sheet-item" type="button" onclick="NoorQuran.openShareCard(${surahNum},${ayahNum})">${icon('image', 18)} مشاركة كصورة</button>
          <button class="sheet-item" type="button" onclick="NoorQuran.copyAyah(${surahNum},${ayahNum});NoorQuran.closeModal()">${icon('copy', 18)} نسخ نص الآية</button>
          <button class="sheet-item" type="button" onclick="NoorQuran.shareAyah(${surahNum},${ayahNum});NoorQuran.closeModal()">${icon('share', 18)} مشاركة نص</button>
        </div>
      </div>`;
    focusModalFirst(root);
  }

  function openShareCard(surahNum, ayahNum, triggerEl) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    if (root.classList.contains('hidden')) {
      lastModalTrigger = triggerEl || document.activeElement;
    }
    root.classList.remove('hidden');
    root.onclick = onModalBackdropClick;
    window.removeEventListener('keydown', onModalKeydown);
    window.addEventListener('keydown', onModalKeydown);
    root.innerHTML = `
      <div class="modal-box" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="share-card-title">
        <div class="row">
          <b id="share-card-title">بطاقة مشاركة الآية</b>
          <button class="btn btn-outline" type="button" onclick="NoorQuran.closeModal()">إغلاق ✕</button>
        </div>
        <div class="actions-row">
          <button class="btn btn-outline active" data-card-theme="emerald" type="button" aria-pressed="true" onclick="NoorQuran.drawShareCard(${surahNum},${ayahNum},'emerald')">أخضر وذهبي</button>
          <button class="btn btn-outline" data-card-theme="parchment" type="button" aria-pressed="false" onclick="NoorQuran.drawShareCard(${surahNum},${ayahNum},'parchment')">ورقي كريمي</button>
          <button class="btn btn-outline" data-card-theme="night" type="button" aria-pressed="false" onclick="NoorQuran.drawShareCard(${surahNum},${ayahNum},'night')">ليلي داكن</button>
        </div>
        <canvas id="share-canvas" width="1080" height="1080"></canvas>
        <div class="row">
          <button class="btn" type="button" onclick="NoorQuran.downloadShareCard(${surahNum},${ayahNum})">تحميل الصورة (PNG)</button>
          <button class="btn btn-outline" type="button" onclick="NoorQuran.shareCardImage(${surahNum},${ayahNum})">مشاركة</button>
        </div>
      </div>`;
    drawShareCard(surahNum, ayahNum, 'emerald');
    focusModalFirst(root);
  }

  function closeModal() {
    sheetGen++;
    const root = document.getElementById('modal-root');
    window.removeEventListener('keydown', onModalKeydown);
    if (root) {
      root.onclick = null;
      root.classList.add('hidden');
      root.innerHTML = '';
    }
    if (lastModalTrigger && document.contains(lastModalTrigger)) {
      try { lastModalTrigger.focus(); } catch (e) {}
    }
    lastModalTrigger = null;
  }

  function downloadShareCard(surahNum, ayahNum) {
    const canvas = document.getElementById('share-canvas');
    if (!canvas) return;
    // داخل APK تحميل Blob لا ينتج ملفًا: حفظ/مشاركة أصليان.
    if (window.NoorShareCard && window.Capacitor &&
        window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
      window.NoorShareCard.saveCanvasNative(canvas, `noor-ayah-${surahNum}-${ayahNum}.png`, 'آية من القرآن الكريم');
      return;
    }
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `noor-ayah-${surahNum}-${ayahNum}.png`;
    a.click();
    window.NoorApp.toast('تم حفظ بطاقة الآية');
  }

  async function shareCardImage(surahNum, ayahNum) {
    const canvas = document.getElementById('share-canvas');
    if (!canvas) return;
    if (window.NoorShareCard && window.Capacitor &&
        window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
      window.NoorShareCard.saveCanvasNative(canvas, `noor-ayah-${surahNum}-${ayahNum}.png`, 'آية من القرآن الكريم');
      return;
    }
    canvas.toBlob(async blob => {
      if (!blob) return;
      const file = new File([blob], `noor-ayah-${surahNum}-${ayahNum}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: 'آية من القرآن الكريم' });
          return;
        } catch (e) {}
      }
      downloadShareCard(surahNum, ayahNum);
    });
  }

  /* ---- 2-Page Mushaf RTL Spread ---- */
  function pageStep() {
    return window.innerWidth < 760 ? 1 : 2;
  }

  function getSpreadPages(n) {
    const page = Math.max(1, Math.min(604, Number(n) || 1));
    if (window.innerWidth < 760) return [page];
    if (page === 1) return [1];
    const even = page - (page % 2);
    return even < 604 ? [even, even + 1] : [604];
  }

  async function renderMushaf(targetPage) {
    const app = document.getElementById('app');
    const { S, N } = window.NoorApp;
    const gen = window.NoorApp && window.NoorApp.getRouteGen ? window.NoorApp.getRouteGen() : 0;
    S.fs = Math.max(16, Math.min(42, Number(S.fs) || 24));
    S.mz = S.fs;
    if (!S.mp) S.mp = 1;
    if (targetPage) S.mp = Number(targetPage);

    app.innerHTML = '<h1 class="page-title">المصحف الشريف</h1><div class="card mut">جاري فتح المصحف…</div>';
    try {
      const data = await loadQuran();
      if (window.NoorApp && window.NoorApp.getRouteGen && window.NoorApp.getRouteGen() !== gen) return;
      const surahOpts = data.surahs
        .map(s => `<option value="${s.ayahs[0].page}">${N(s.number)}. ${s.name}</option>`)
        .join('');
      const juzOpts = (juzIndex || [])
        .map(j => `<option value="${j.page}">الجزء ${N(j.juz)} (ص ${N(j.page)})</option>`)
        .join('');

      app.innerHTML = `
        <h1 class="page-title">المصحف الشريف</h1>
        <details id="mushaf-controls" class="card mushaf-controls"${window.innerWidth >= 760 ? ' open' : ''}>
          <summary>${window.NoorApp.icon('bookOpen', 18)} إظهار / إخفاء أدوات الصفحة</summary>
          <div class="row" style="margin-top:10px">
            <select aria-label="الانتقال إلى سورة" onchange="if(this.value)NoorQuran.goMushafPage(+this.value)">
              <option value="">اختر سورة…</option>
              ${surahOpts}
            </select>
            <select aria-label="الانتقال إلى جزء" onchange="if(this.value)NoorQuran.goMushafPage(+this.value)">
              <option value="">اختر جزءًا…</option>
              ${juzOpts}
            </select>
            <div class="actions-row" style="margin-top:0">
              <input id="mushaf-num" type="number" min="1" max="604" value="${S.mp}" aria-label="رقم الصفحة" style="width:84px" onkeydown="if(event.key==='Enter')NoorQuran.goMushafPage(+this.value)">
              <button class="btn" type="button" onclick="NoorQuran.goMushafPage(+document.getElementById('mushaf-num').value)">انتقال</button>
            </div>
            <div class="actions-row" style="margin-top:0">
              <button class="btn btn-outline" type="button" aria-label="تكبير خط المصحف" onclick="NoorQuran.zoomMushaf(2)">${window.NoorApp.icon('zoomIn', 18)} تكبير</button>
              <button class="btn btn-outline" type="button" aria-label="تصغير خط المصحف" onclick="NoorQuran.zoomMushaf(-2)">${window.NoorApp.icon('zoomOut', 18)} تصغير</button>
              <button class="btn btn-outline" type="button" onclick="NoorQuran.bookmarkMushaf()">${window.NoorApp.icon('bookmark', 18)} حفظ العلامة</button>
              <button class="btn btn-outline" type="button" onclick="NoorApp.S.bm?NoorQuran.goMushafPage(NoorApp.S.bm):NoorApp.toast('لا توجد علامة محفوظة')">العودة للعلامة</button>
              <button id="mushaf-muta-btn" class="btn btn-outline ${S.mushafMuta ? 'active' : ''}" type="button" aria-pressed="${Boolean(S.mushafMuta)}" onclick="NoorQuran.toggleMushafMuta()">${window.NoorApp.icon('sparkles', 18)} تمييز المتشابهات: ${S.mushafMuta ? 'مفعّل' : 'مغلق'}</button>
            </div>
          </div>
        </details>
        <div id="mushaf-book" class="mushaf-book"></div>
        <div class="mushaf-pager">
          <button class="mp-btn mp-prev" type="button" onclick="NoorQuran.stepMushaf(-1)"><span class="mp-ar">›</span> السابقة</button>
          <span id="mushaf-info" class="mp-info"></span>
          <button class="mp-btn mp-next" type="button" onclick="NoorQuran.stepMushaf(1)">التالية <span class="mp-ar">‹</span></button>
        </div>
      `;
      await goMushafPage(S.mp);
    } catch (e) {
      app.innerHTML = `<div class="card">⚠️ ${window.NoorSearch.escapeHtml(e.message)}</div>`;
    }
  }

  function zoomMushaf(delta) {
    const { S, sv } = window.NoorApp;
    /* #9: mushaf zoom moves the ONE unified Quran font size, so it
       stays in sync with the settings slider (and vice versa). */
    S.fs = Math.max(16, Math.min(42, (Number(S.fs) || 24) + delta));
    S.mz = S.fs;
    sv();
    document.documentElement.style.setProperty('--fs', S.fs + 'px');
    document.documentElement.style.setProperty('--mz', S.fs + 'px');
  }

  function bookmarkMushaf() {
    const { S, sv, toast, N } = window.NoorApp;
    S.bm = S.mp;
    sv();
    toast(`تم حفظ العلامة عند صفحة ${N(S.bm)}`);
  }

  function toggleMushafMuta() {
    const { S, sv, toast, icon } = window.NoorApp;
    S.mushafMuta = !Boolean(S.mushafMuta);
    sv();
    const btn = document.getElementById('mushaf-muta-btn');
    if (btn) {
      btn.classList.toggle('active', S.mushafMuta);
      btn.setAttribute('aria-pressed', String(S.mushafMuta));
      btn.innerHTML = icon('sparkles', 18) + ' تمييز المتشابهات: ' + (S.mushafMuta ? 'مفعّل' : 'مغلق');
    }
    toast(S.mushafMuta ? 'تم تفعيل تمييز المتشابهات في المصحف' : 'تم إخفاء تمييز المتشابهات');
    goMushafPage(S.mp || 1);
  }

  async function openMushafMutaSheet(surahNum, ayahNum, triggerEl) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    if (root.classList.contains('hidden')) {
      lastModalTrigger = triggerEl || document.activeElement;
    }
    root.classList.remove('hidden');
    root.onclick = onModalBackdropClick;
    window.removeEventListener('keydown', onModalKeydown);
    window.addEventListener('keydown', onModalKeydown);
    root.innerHTML = '<div class="sheet-box" tabindex="-1" role="dialog" aria-modal="true"><div class="mut">جاري تحميل الآيات المتشابهة…</div></div>';

    try {
      const [qData, mutaRaw] = await Promise.all([
        loadQuran(),
        window.NoorApp.loadMutashabihat()
      ]);
      const mutaIdx = buildMutaIndex(mutaRaw);
      const refs = mutaIdx.byAyah[surahNum + ':' + ayahNum] || [];
      const sObj = qData.surahs[surahNum - 1];
      const sName = sObj ? sObj.name : ('سورة ' + window.NoorApp.N(surahNum));
      const { N, icon } = window.NoorApp;

      const itemsHtml = refs.map(function (ref) {
        const info = getRefVerseInfo(ref, qData, 165);
        if (!info) return '';
        const targetSurah = qData.surahs[info.surah - 1];
        const targetAyah = targetSurah && targetSurah.ayahs[info.from - 1];
        const targetPage = targetAyah ? targetAyah.page : 1;
        return `
          <button type="button" class="muta-item" onclick="NoorQuran.closeModal();NoorQuran.goMushafPage(${targetPage})">
            <div class="muta-ref">
              <b>${window.NoorSearch.escapeHtml(info.surahName)} · ${info.ayahLabel}</b>
              <span>صـ ${N(targetPage)} ←</span>
            </div>
            <div class="quran-text muta-snippet" translate="no">${window.NoorSearch.escapeHtml(info.snippet)}</div>
          </button>`;
      }).join('');

      root.innerHTML = `
        <div class="sheet-box" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="mushaf-muta-title">
          <div class="row" style="margin-bottom:8px">
            <strong id="mushaf-muta-title" class="quran-text" translate="no" style="font-size:1.12rem">${icon('sparkles', 18)} متشابهات ${sName} · ${N(ayahNum)}</strong>
            <button class="btn btn-outline" type="button" aria-label="إغلاق" onclick="NoorQuran.closeModal()">${icon('close', 18)} إغلاق</button>
          </div>
          <div class="mut" style="margin-bottom:8px">آيات تشبهها في الصيغة أو المعنى (اضغط للانتقال في المصحف)</div>
          <div style="display:grid;gap:8px;max-height:52vh;overflow-y:auto">
            ${itemsHtml || '<div class="mut">لا توجد متشابهات مسجلة لهذه الآية.</div>'}
          </div>
          <div class="actions-row" style="margin-top:12px">
            <button class="btn" type="button" onclick="NoorQuran.closeModal();NoorApp.go('quran','${surahNum}-${ayahNum}')">${icon('bookOpen', 16)} فتح في القارئ</button>
            <button class="btn btn-outline" type="button" onclick="NoorQuran.closeModal();NoorApp.go('mutashabihat','${surahNum}:${ayahNum}')">${icon('sparkles', 16)} صفحة المتشابهات</button>
          </div>
        </div>`;
      focusModalFirst(root);
    } catch (e) {
      root.innerHTML = `<div class="sheet-box" tabindex="-1" role="dialog" aria-modal="true"><div class="mut">${window.NoorSearch.escapeHtml(e.message)}</div><button class="btn btn-outline" style="margin-top:10px" type="button" onclick="NoorQuran.closeModal()">إغلاق</button></div>`;
      focusModalFirst(root);
    }
  }

  function stepMushaf(dir) {
    const cur = window.NoorApp.S.mp || 1;
    const step = pageStep();
    if (dir > 0 && cur === 1 && step === 2) return goMushafPage(2);
    if (dir < 0 && cur === 2 && step === 2) return goMushafPage(1);
    return goMushafPage(cur + dir * step);
  }

  async function goMushafPage(n) {
    const { S, sv, N } = window.NoorApp;
    const gen = window.NoorApp && window.NoorApp.getRouteGen ? window.NoorApp.getRouteGen() : 0;
    const L = getSpreadPages(n);
    S.mp = L[0];
    sv();

    const book = document.getElementById('mushaf-book');
    const numInput = document.getElementById('mushaf-num');
    const info = document.getElementById('mushaf-info');
    if (numInput) numInput.value = S.mp;
    if (!book) return;

    const pagesData = await Promise.all(L.map(loadPage));
    let mutaIdx = null;
    if (S.mushafMuta && window.NoorApp && window.NoorApp.loadMutashabihat) {
      try {
        const mutaRaw = await window.NoorApp.loadMutashabihat();
        mutaIdx = buildMutaIndex(mutaRaw);
      } catch (e) {}
    }
    if (window.NoorApp && window.NoorApp.getRouteGen && window.NoorApp.getRouteGen() !== gen) return;
    // Render L in direct RTL order (NO .reverse()): first item sits on RIGHT (even), second sits on LEFT (odd).
    book.innerHTML = L.map((pageNum, idx) => {
      const ayahs = pagesData[idx];
      if (!ayahs.length) return '';
      const chunks = [];
      for (const a of ayahs) {
        if (a.numberInSurah === 1) {
          chunks.push(`<div class="surah-banner" translate="no">${a.surahName}</div>`);
          if (basmalaSeparated() && a.surahNumber !== 1 && a.surahNumber !== 9) {
            chunks.push(`<div class="basmala" translate="no">${BASMALA_TEXT}</div>`);
          }
        }
        const dispText = getDisplayAyahText(a.surahNumber, a.numberInSurah, a.text);
        const simRefs = (S.mushafMuta && mutaIdx && mutaIdx.byAyah) ? (mutaIdx.byAyah[a.surahNumber + ':' + a.numberInSurah] || []) : [];
        const mutaCls = simRefs.length ? ' mushaf-ayah-muta' : '';
        const mutaBadge = simRefs.length
          ? `<button class="mushaf-muta-mark" type="button" aria-label="عرض المتشابهات للآية ${a.numberInSurah}" onclick="event.stopPropagation();NoorQuran.openMushafMutaSheet(${a.surahNumber},${a.numberInSurah},this)">◈ ${arDig(simRefs.length)}</button>`
          : '';
        chunks.push(
          `<span class="mushaf-ayah${mutaCls}" id="ayah-${a.surahNumber}-${a.numberInSurah}" data-surah="${a.surahNumber}" data-ayah="${a.numberInSurah}" translate="no" onclick="NoorAudio.play(${a.surahNumber},${a.numberInSurah})">${renderWordsHtml(dispText)} <span class="ayah-num">﴿${arDig(a.numberInSurah)}﴾</span>${a.sajda ? ' <span class="sajda-mark" title="سجدة تلاوة">۩</span>' : ''}${mutaBadge}</span> `
        );
      }
      const hizbNum = Math.ceil((ayahs[0].hizbQuarter || 1) / 4);
      return `
        <article class="mushaf-page" aria-label="صفحة ${arDig(pageNum)}">
          <div class="mushaf-head">
            <span translate="no">${ayahs[0].surahName}</span>
            <span>الجزء ${arDig(ayahs[0].juz)} · الحزب ${arDig(hizbNum)}</span>
          </div>
          <div class="mushaf-text" translate="no">${chunks.join('')}</div>
          <div class="mushaf-foot">${arDig(pageNum)}</div>
        </article>`;
    }).join('');

    if (info) {
      info.textContent = L.length === 2
        ? `صفحتا ${arDig(L[0])} – ${arDig(L[1])} من ${arDig(604)}`
        : `صفحة ${arDig(L[0])} من ${arDig(604)}`;
    }
    window.NoorAudio.highlightCurrent();
  }

  /* ---- Khatmah & Daily Wird Tracker ---- */
  // Date discipline: plans carry real start/end dates (local
  // YYYY-MM-DD, strictly validated — no 2026-02-31 rollovers), the
  // end may not be in the past, and pages/day is recomputed from
  // pages REMAINING over days REMAINING, so falling behind raises
  // the wird and reading ahead lowers it instead of drifting.
  function khatmahParseDate(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || ''));
    if (!m) return null;
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return dt;
  }

  function khatmahFmtDate(dt) {
    const pad = function (x) { return String(x).padStart(2, '0'); };
    return dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());
  }

  function khatmahToday() {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }

  function khatmahAddDays(dt, days) {
    const out = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    out.setDate(out.getDate() + days);
    return out;
  }

  function khatmahDiffDays(a, b) {
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  function getKhatmahSummary() {
    const S = window.NoorApp.S;
    const k = S.khatmah || {};
    const active = !!k.active;
    const days = Math.max(1, Math.min(365, Math.round(Number(k.days)) || 30));
    const currentPage = Math.max(1, Math.min(605, Math.round(Number(k.currentPage)) || 1));
    const completedPages = Math.min(604, currentPage - 1);
    const remainingPages = Math.max(0, 604 - completedPages);
    const pct = Math.min(100, Math.round((completedPages / 604) * 100));
    const completedDays = Math.max(0, Math.round(Number(k.completedDays)) || 0);
    const today = khatmahToday();
    const startDt = khatmahParseDate(k.startDate);
    const endDt = khatmahParseDate(k.endDate);
    let remainingDays = null;
    let overdue = false;
    if (endDt) {
      remainingDays = khatmahDiffDays(today, endDt) + 1; // today counts
      if (remainingDays < 1) { overdue = remainingPages > 0; remainingDays = 0; }
    } else {
      // Legacy plan without dates: elapsed = wirds marked so far.
      remainingDays = Math.max(1, days - completedDays);
    }
    let dailyPages = 0;
    if (remainingPages > 0) {
      dailyPages = overdue
        ? remainingPages
        : Math.min(remainingPages, Math.max(1, Math.ceil(remainingPages / Math.max(1, remainingDays))));
    }
    const fromPage = Math.min(604, currentPage);
    const toPage = Math.min(604, fromPage + Math.max(0, dailyPages - 1));
    return {
      active: active,
      days: days,
      dailyPages: dailyPages,
      currentPage: currentPage,
      fromPage: fromPage,
      toPage: toPage,
      completedPages: completedPages,
      remainingPages: remainingPages,
      remainingDays: remainingDays,
      overdue: overdue,
      startDate: startDt ? khatmahFmtDate(startDt) : '',
      endDate: endDt ? khatmahFmtDate(endDt) : '',
      pct: pct,
      completedDays: completedDays,
      isDone: currentPage > 604
    };
  }

  function startKhatmah(days) {
    const S = window.NoorApp.S;
    const raw = Math.round(Number(days));
    if (!Number.isFinite(raw) || raw < 1 || raw > 365) {
      window.NoorApp.toast('عدد الأيام يجب أن يكون بين 1 و365 يومًا');
      return;
    }
    const today = khatmahToday();
    S.khatmah = {
      active: true,
      days: raw,
      startDate: khatmahFmtDate(today),
      endDate: khatmahFmtDate(khatmahAddDays(today, raw - 1)),
      currentPage: 1,
      completedDays: 0,
      lastMarkedDate: ''
    };
    window.NoorApp.sv();
    window.NoorApp.toast('تم بدء خطة ختمة في ' + window.NoorApp.N(raw) + ' يومًا (تنتهي ' + S.khatmah.endDate + ')');
    renderKhatmah();
  }

  function startKhatmahByDate(endStr) {
    const endDt = khatmahParseDate(endStr);
    if (!endDt) {
      window.NoorApp.toast('اختر تاريخ انتهاء صحيحًا أولًا');
      return;
    }
    const today = khatmahToday();
    const span = khatmahDiffDays(today, endDt) + 1;
    if (span < 1) {
      window.NoorApp.toast('تاريخ الانتهاء في الماضي — اختر تاريخًا من اليوم فصاعدًا');
      return;
    }
    if (span > 365) {
      window.NoorApp.toast('أقصى مدة للختمة 365 يومًا — اختر تاريخًا أقرب');
      return;
    }
    startKhatmah(span);
  }

  // Extend/shorten a running plan: new end must not be in the past;
  // pages/day then recomputes from what remains.
  function setKhatmahEndDate(endStr) {
    const S = window.NoorApp.S;
    if (!S.khatmah || !S.khatmah.active) return;
    const endDt = khatmahParseDate(endStr);
    if (!endDt) {
      window.NoorApp.toast('اختر تاريخ انتهاء صحيحًا أولًا');
      return;
    }
    const today = khatmahToday();
    if (khatmahDiffDays(today, endDt) < 0) {
      window.NoorApp.toast('تاريخ الانتهاء في الماضي — اختر تاريخًا من اليوم فصاعدًا');
      return;
    }
    const startDt = khatmahParseDate(S.khatmah.startDate) || today;
    const span = khatmahDiffDays(startDt, endDt) + 1;
    if (span < 1 || span > 365) {
      window.NoorApp.toast('مدة الختمة الكلية يجب أن تكون بين 1 و365 يومًا');
      return;
    }
    if (!S.khatmah.startDate) S.khatmah.startDate = khatmahFmtDate(today);
    S.khatmah.endDate = khatmahFmtDate(endDt);
    S.khatmah.days = span;
    window.NoorApp.sv();
    const sum = getKhatmahSummary();
    window.NoorApp.toast('حُدّث تاريخ الانتهاء إلى ' + S.khatmah.endDate + ' — الورد اليومي الآن ' + window.NoorApp.N(sum.dailyPages) + ' صفحة');
    renderKhatmah();
  }

  function markKhatmahDay(fromHome) {
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    if (!S.khatmah || !S.khatmah.active) return;
    const sum = getKhatmahSummary();
    if (sum.isDone) {
      window.NoorApp.toast('تقبّل الله ختمتك! يمكنك بدء ختمة جديدة.');
      return;
    }
    const nextPage = Math.min(605, sum.currentPage + sum.dailyPages);
    S.khatmah.currentPage = nextPage;
    S.khatmah.completedDays = (Number(S.khatmah.completedDays) || 0) + 1;
    S.khatmah.lastMarkedDate = khatmahFmtDate(khatmahToday());
    window.NoorApp.sv();
    if (nextPage > 604) {
      window.NoorApp.toast('مبارك! أتممت ختم القرآن الكريم، تقبّل الله طاعتك');
    } else {
      window.NoorApp.toast('أحسنت! تم تسجيل ورد اليوم — التالي من صفحة ' + N(nextPage));
    }
    if (fromHome) window.NoorApp.go('home');
    else renderKhatmah();
  }

  function setKhatmahPage(page) {
    const S = window.NoorApp.S;
    if (!S.khatmah) S.khatmah = { active: true, days: 30, currentPage: 1, completedDays: 0 };
    S.khatmah.active = true;
    S.khatmah.currentPage = Math.max(1, Math.min(604, Math.round(Number(page)) || 1));
    window.NoorApp.sv();
    window.NoorApp.toast('تم تحديث موضع الختمة إلى صفحة ' + window.NoorApp.N(S.khatmah.currentPage));
    renderKhatmah();
  }

  function renderKhatmah() {
    const app = document.getElementById('app');
    const N = window.NoorApp.N;
    const sum = getKhatmahSummary();

    let bodyHtml = '';
    if (!sum.active) {
      bodyHtml = `
        <div class="card hero">
          <h3 style="margin-top:0;color:#f4d97a">ابدأ ختمة القرآن الكريم</h3>
          <p class="mut">اختر المدة المناسبة لك ليحسب التطبيق الورد اليومي بالصفحات ويتابع تقدمك دون إنترنت.</p>
          <div class="plan-list">
            <button class="plan-row" type="button" onclick="NoorQuran.startKhatmah(15)">
              <span class="plan-num">15</span>
              <span class="plan-txt"><b>يومًا</b><small>41 صفحة في اليوم</small></span>
              <span class="plan-go">›</span>
            </button>
            <button class="plan-row" type="button" onclick="NoorQuran.startKhatmah(30)">
              <span class="plan-num">30</span>
              <span class="plan-txt"><b>يومًا</b><small>21 صفحة في اليوم</small></span>
              <span class="plan-go">›</span>
            </button>
            <button class="plan-row" type="button" onclick="NoorQuran.startKhatmah(60)">
              <span class="plan-num">60</span>
              <span class="plan-txt"><b>يومًا</b><small>11 صفحة في اليوم</small></span>
              <span class="plan-go">›</span>
            </button>
          </div>
          <div class="row" style="justify-content:center;margin-top:12px">
            <input id="khatmah-days" type="number" min="1" max="365" value="30" aria-label="عدد الأيام" style="width:96px">
            <button class="btn btn-outline" type="button" onclick="NoorQuran.startKhatmah(document.getElementById('khatmah-days').value)">تحديد مدة مخصصة</button>
          </div>
          <div class="row" style="justify-content:center;margin-top:10px">
            <label for="khatmah-end">أو اختم قبل تاريخ:</label>
            <input id="khatmah-end" type="date" aria-label="تاريخ انتهاء الختمة">
            <button class="btn btn-outline" type="button" onclick="NoorQuran.startKhatmahByDate(document.getElementById('khatmah-end').value)">ابدأ بهذا التاريخ</button>
          </div>
        </div>`;
    } else {
      bodyHtml = `
        <div class="card hero">
          <div class="mut">خطة الختمة في ${N(sum.days)} يومًا${sum.startDate ? ' · بدأت ' + sum.startDate : ''}${sum.endDate ? ' · تنتهي ' + sum.endDate : ''}${sum.remainingDays !== null && !sum.isDone ? ' · باقي ' + N(sum.remainingDays) + ' يوم' : ''}</div>
          ${sum.overdue && !sum.isDone ? '<div class="mut" style="color:#f6dc84">انتهت مدة الخطة وبقي ' + N(sum.remainingPages) + ' صفحة — مدّد تاريخ الانتهاء بالأسفل أو أكمل اليوم.</div>' : ''}
          <div style="font-size:2rem;font-weight:700;color:#f4d97a;margin:4px 0">${N(sum.pct)}%</div>
          <div class="progress-bar" role="progressbar" aria-label="تقدم الختمة" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${sum.pct}"><div class="progress-fill" style="width:${sum.pct}%"></div></div>
          <div class="mut">${N(sum.completedPages)} / 604 صفحة · عدد الأوراد المنجزة: ${N(sum.completedDays)}</div>
        </div>

        <div class="card">
          ${sum.isDone
            ? '<h3 style="margin-top:0">' + window.NoorApp.icon('award', 20) + ' مبارك إتمام الختمة!</h3><p class="mut">نسأل الله أن يتقبل منك وأن يجعل القرآن ربيع قلبك.</p>'
            : `<h3 style="margin-top:0">ورد اليوم</h3>
               <p style="margin:6px 0">المطلوب اليوم: <b>من صفحة ${N(sum.fromPage)} إلى صفحة ${N(sum.toPage)}</b> (${N(sum.dailyPages)} صفحة)</p>
          <div class="actions-row">
            <button class="btn" type="button" onclick="NoorApp.go('mushaf','${sum.fromPage}')">${window.NoorApp.icon('bookOpen', 18)} اقرأ ورد اليوم في المصحف</button>
            <button class="btn btn-gold" type="button" onclick="NoorQuran.markKhatmahDay(false)">${window.NoorApp.icon('check', 18)} أتممت ورد اليوم</button>
          </div>`}
        </div>

        <div class="card">
          <b>تعديل الصفحة الحالية أو بدء ختمة جديدة</b>
          <div class="row" style="margin-top:8px">
            <div class="actions-row" style="margin-top:0">
              <input id="khatmah-pg" type="number" min="1" max="604" value="${Math.min(604, sum.currentPage)}" aria-label="رقم الصفحة الحالية" style="width:90px">
              <button class="btn btn-outline" type="button" onclick="NoorQuran.setKhatmahPage(document.getElementById('khatmah-pg').value)">تحديث الصفحة</button>
            </div>
            <button class="btn btn-outline" type="button" onclick="NoorQuran.startKhatmah(30)">ختمة جديدة (30 يومًا)</button>
          </div>
          <div class="row" style="margin-top:10px">
            <label for="khatmah-end-edit">تاريخ انتهاء الخطة:</label>
            <input id="khatmah-end-edit" type="date" value="${sum.endDate}" aria-label="تعديل تاريخ انتهاء الختمة">
            <button class="btn btn-outline" type="button" onclick="NoorQuran.setKhatmahEndDate(document.getElementById('khatmah-end-edit').value)">تحديث التاريخ وإعادة حساب الورد</button>
          </div>
        </div>`;
    }

    app.innerHTML = '<h1 class="page-title">متابعة الختمة والورد اليومي</h1>' + bodyHtml;
  }

  /* ---- Quranic Mutashabihat ---- */
  async function toggleMutashabihat(surahNum, ayahNum) {
    const box = document.getElementById(`muta-${surahNum}-${ayahNum}`);
    if (!box) return;
    if (!box.hidden) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    box.innerHTML = '<span class="mut">جاري تحميل الآيات المتشابهة…</span>';
    try {
      const [qData, mutaRaw] = await Promise.all([
        loadQuran(),
        window.NoorApp.loadMutashabihat()
      ]);
      const mutaIdx = buildMutaIndex(mutaRaw);
      const refs = mutaIdx.byAyah[surahNum + ':' + ayahNum] || [];
      const N = window.NoorApp.N;
      const itemsHtml = refs.map(function (ref) {
        const info = getRefVerseInfo(ref, qData, 190);
        if (!info) return '';
        return `
          <button type="button" class="muta-item" onclick="location.hash='quran/${info.surah}?ayah=${info.from}'">
            <div class="muta-ref">
              <b>${window.NoorSearch.escapeHtml(info.surahName)} · ${info.ayahLabel}</b>
              <span>انتقل ←</span>
            </div>
            <div class="quran-text muta-snippet" translate="no">${window.NoorSearch.escapeHtml(info.snippet)}</div>
          </button>`;
      }).join('');

      box.innerHTML = `
        <div class="row" style="margin-bottom:8px">
          <b>${window.NoorApp.icon('sparkles', 16)} آيات تشبهها في الصيغة أو المعنى</b>
          <div class="actions-row" style="margin-top:0">
            <button class="btn btn-outline" type="button" style="min-height:44px;padding:4px 10px" onclick="NoorApp.go('mutashabihat','${surahNum}:${ayahNum}')">عرض في المتشابهات</button>
            <button class="btn btn-outline" type="button" style="min-height:44px;padding:4px 10px" onclick="document.getElementById('muta-${surahNum}-${ayahNum}').hidden=true">إغلاق ✕</button>
          </div>
        </div>
        ${itemsHtml || '<div class="mut">لا توجد متشابهات مسجلة لهذه الآية.</div>'}`;
    } catch (e) {
      box.innerHTML = `<span class="mut">${window.NoorSearch.escapeHtml(e.message)}</span>`;
    }
  }

  let mutaState = { qData: null, mutaIdx: null, focusTarget: null, limit: 35 };

  function renderMutaCards(entries, rawQuery) {
    const N = window.NoorApp.N;
    const hl = rawQuery ? function (t) { return fmtDisp(window.NoorSearch.highlightArabic(t, rawQuery)); } : function (t) { return fmtDisp(window.NoorSearch.escapeHtml(t)); };
    return entries.map(function (entry) {
      const srcInfo = getRefVerseInfo(entry.key, mutaState.qData, 260);
      if (!srcInfo) return '';
      const simHtml = entry.refs.map(function (ref) {
        const refInfo = getRefVerseInfo(ref, mutaState.qData, 170);
        if (!refInfo) return '';
        return `
          <button type="button" class="muta-item" onclick="location.hash='quran/${refInfo.surah}?ayah=${refInfo.from}'">
            <div class="muta-ref">
              <b>${window.NoorSearch.escapeHtml(refInfo.surahName)} · ${refInfo.ayahLabel}</b>
              <span>انتقل ←</span>
            </div>
            <div class="quran-text muta-snippet" translate="no">${hl(refInfo.snippet)}</div>
          </button>`;
      }).join('');

      return `
        <div class="card">
          <div class="row" style="margin-bottom:8px">
            <b>${window.NoorSearch.escapeHtml(srcInfo.surahName)} · ${srcInfo.ayahLabel}</b>
            <button class="btn" type="button" style="min-height:44px;padding:6px 12px" onclick="location.hash='quran/${srcInfo.surah}?ayah=${srcInfo.from}'">انتقل للآية</button>
          </div>
          <div class="quran-text" translate="no" style="margin-bottom:10px">${hl(srcInfo.fullText)}</div>
          <div class="mut" style="font-size:0.86rem;margin-bottom:6px">${window.NoorApp.icon('sparkles', 14)} آيات تشبهها في الصيغة أو المعنى (${N(entry.refs.length)}):</div>
          ${simHtml}
        </div>`;
    }).join('');
  }

  function filterMutashabihat(resetLimit) {
    const out = document.getElementById('muta-out');
    const sel = document.getElementById('muta-surah');
    const inp = document.getElementById('muta-q');
    if (!out || !mutaState.qData || !mutaState.mutaIdx) return;

    if (resetLimit !== false) mutaState.limit = 35;
    const surahFilter = sel ? Number(sel.value) || 0 : 0;
    const rawQuery = inp ? inp.value.trim() : '';
    const qNorm = rawQuery ? window.NoorSearch.normalizeArabic(rawQuery) : '';
    const N = window.NoorApp.N;
    const focus = mutaState.focusTarget;

    let list = mutaState.mutaIdx.entries;
    let bannerHtml = '';
    if (focus) {
      const focused = list.filter(function (e) {
        return e.surah === focus.surah && focus.from >= e.from && focus.from <= e.to;
      });
      if (focused.length) {
        list = focused;
        const sName = (mutaState.qData.surahs[focus.surah - 1] && mutaState.qData.surahs[focus.surah - 1].name) || '';
        bannerHtml = `
          <div class="card row" style="border-inline-start:4px solid var(--gold)">
            <span>عرض متشابهات: <b>${window.NoorSearch.escapeHtml(sName)} · الآية ${N(focus.from)}</b></span>
            <button class="btn btn-outline" type="button" onclick="NoorQuran.clearMutaFocus()">عرض جميع متشابهات السورة</button>
          </div>`;
      }
    } else {
      if (surahFilter) {
        list = list.filter(function (e) { return e.surah === surahFilter; });
      }
      if (qNorm) {
        list = list.filter(function (e) {
          const srcInfo = getRefVerseInfo(e.key, mutaState.qData, 1000);
          if (srcInfo) {
            if (window.NoorSearch.normalizeArabic(srcInfo.fullText).indexOf(qNorm) !== -1) return true;
            if (window.NoorSearch.normalizeArabic(srcInfo.surahName).indexOf(qNorm) !== -1) return true;
          }
          for (let i = 0; i < e.refs.length; i++) {
            const refInfo = getRefVerseInfo(e.refs[i], mutaState.qData, 1000);
            if (refInfo && window.NoorSearch.normalizeArabic(refInfo.fullText).indexOf(qNorm) !== -1) return true;
          }
          return false;
        });
      }
    }

    const total = list.length;
    const slice = (surahFilter || focus || qNorm) ? list : list.slice(0, mutaState.limit);
    const moreBtn = (slice.length < total)
      ? `<div style="text-align:center;margin:12px 0"><button class="btn btn-outline" type="button" onclick="NoorQuran.showMoreMutashabihat()">عرض المزيد (${N(slice.length)} / ${N(total)})</button></div>`
      : '';

    out.innerHTML = bannerHtml +
      (slice.length
        ? `<div class="mut" style="margin:6px 4px">عدد المواضع المطابقة: ${N(total)} موضعًا</div>` + renderMutaCards(slice, rawQuery) + moreBtn
        : '<div class="card mut">لا توجد متشابهات مطابقة للبحث أو التصفية المحددة.</div>');
  }

  function showMoreMutashabihat() {
    mutaState.limit += 35;
    filterMutashabihat(false);
  }

  function clearMutaFocus() {
    mutaState.focusTarget = null;
    filterMutashabihat(true);
  }

  async function renderMutashabihat(arg) {
    const app = document.getElementById('app');
    const N = window.NoorApp.N;
    const gen = window.NoorApp && window.NoorApp.getRouteGen ? window.NoorApp.getRouteGen() : 0;
    app.innerHTML = '<h2>متشابهات القرآن الكريم</h2><div class="card mut">جاري تحميل المتشابهات…</div>';
    try {
      const [qData, mutaRaw] = await Promise.all([
        loadQuran(),
        window.NoorApp.loadMutashabihat()
      ]);
      if (window.NoorApp && window.NoorApp.getRouteGen && window.NoorApp.getRouteGen() !== gen) return;
      const mutaIdx = buildMutaIndex(mutaRaw);
      const countsBySurah = {};
      for (let i = 0; i < mutaIdx.entries.length; i++) {
        const sn = mutaIdx.entries[i].surah;
        countsBySurah[sn] = (countsBySurah[sn] || 0) + 1;
      }

      let focusTarget = null;
      if (arg) {
        const normalizedArg = String(arg).replace('-', ':');
        focusTarget = parseVerseRef(normalizedArg);
      }

      mutaState = {
        qData: qData,
        mutaIdx: mutaIdx,
        focusTarget: focusTarget,
        limit: 35
      };

      const selectedSurah = focusTarget ? focusTarget.surah : 0;
      const surahOpts = qData.surahs.map(function (s) {
        const cnt = countsBySurah[s.number] || 0;
        return `<option value="${s.number}" ${s.number === selectedSurah ? 'selected' : ''}>${N(s.number)}. ${s.name} (${N(cnt)})</option>`;
      }).join('');

      app.innerHTML = `
        <h1 class="page-title">${window.NoorApp.icon('sparkles', 22)} متشابهات القرآن الكريم</h1>
        <div class="card hero">
          <div style="font-weight:700;color:#f4d97a">آيات تشبهها في الصيغة أو المعنى</div>
          <div class="mut" style="margin-top:4px">${N(mutaIdx.entries.length)} موضعًا مترابطًا في الاتجاهين دون إنترنت — اضغط على أي آية للانتقال إليها في المصحف.</div>
        </div>
        <div class="card">
          <div class="row">
            <select id="muta-surah" aria-label="تصفية حسب السورة" onchange="NoorQuran.clearMutaFocus()">
              <option value="0">جميع السور (${N(mutaIdx.entries.length)})</option>
              ${surahOpts}
            </select>
            <input id="muta-q" type="search" placeholder="ابحث بكلمة أو عبارة في المتشابهات…" style="flex:1;min-width:190px" oninput="NoorQuran.onMutaQueryInput()">
          </div>
        </div>
        <div id="muta-out"></div>`;
      filterMutashabihat(true);
    } catch (e) {
      app.innerHTML = `<div class="card">⚠️ ${window.NoorSearch.escapeHtml(e.message)}</div>`;
    }
  }

  function onMutaQueryInput() {
    mutaState.focusTarget = null;
    filterMutashabihat(true);
  }

  window.NoorQuran = {
    loadQuran,
    loadPage,
    loadTafsirForSurah,
    getAyahOfDay,
    renderQuran,
    setIndexTab,
    renderJuzList,
    renderHizbList,
    filterSurahs,
    searchAyahs,
    renderDownloadedSurahs,
    renderBookmarks,
    renderPlaylists,
    createPlaylist,
    deletePlaylist,
    renamePlaylist,
    addToPlaylist,
    removeFromPlaylist,
    moveInPlaylist,
    playPlaylist,
    toggleFavSurah,
    renderSurah,
    toggleWordTap,
    toggleTafsir,
    onTafsirEditionChange,
    clearTafsirMemory,
    toggleFav,
    setBmColor,
    saveBmNote,
    setBmFilter,
    renderBmList,
    openAyahSheet,
    copyAyah,
    shareAyah,
    openShareCard,
    drawShareCard,
    closeModal,
    downloadShareCard,
    shareCardImage,
    renderMushaf,
    goMushafPage,
    stepMushaf,
    zoomMushaf,
    bookmarkMushaf,
    toggleMushafMuta,
    openMushafMutaSheet,
    getKhatmahSummary,
    startKhatmah,
    startKhatmahByDate,
    setKhatmahEndDate,
    markKhatmahDay,
    setKhatmahPage,
    renderKhatmah,
    toggleMutashabihat,
    renderMutashabihat,
    filterMutashabihat,
    showMoreMutashabihat,
    clearMutaFocus,
    onMutaQueryInput,
    getCurrentSurah: () => currentSurahNum
  };
})();

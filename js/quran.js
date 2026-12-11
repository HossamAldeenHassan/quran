(() => {
  'use strict';

  let quranData = null;
  let pagesMap = null;
  let juzIndex = null;
  let hizbIndex = null;
  let muyassarData = null;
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
  const TAFSIR_DYNAMIC_CACHE = 'noor-dynamic-v1';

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

  async function tafsirIdbSet(key, val) {
    try {
      const db = await openTafsirDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(TAFSIR_STORE, 'readwrite');
        tx.objectStore(TAFSIR_STORE).put(val, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (e) {}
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

  function getDisplayAyahText(surahNum, ayahNum, rawText) {
    let txt = String(rawText || '');
    if (Number(ayahNum) === 1 && Number(surahNum) !== 1 && Number(surahNum) !== 9) {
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

  async function loadQuran() {
    if (quranData) return quranData;
    const res = await fetch('./data/quran.json');
    if (!res.ok) throw new Error('تعذّر تحميل نص القرآن الكريم المحلي.');
    quranData = await res.json();
    pagesMap = new Array(605);
    for (let p = 1; p <= 604; p++) pagesMap[p] = [];
    const seenJuz = {};
    const seenHizb = {};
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
          juzIndex.push({
            juz: a.juz,
            surah: s.number,
            surahName: s.name,
            ayah: a.numberInSurah,
            page: a.page
          });
        }
        const hizb = Math.ceil((a.hizbQuarter || 1) / 4);
        if (!seenHizb[hizb]) {
          seenHizb[hizb] = true;
          hizbIndex.push({
            hizb: hizb,
            juz: a.juz,
            surah: s.number,
            surahName: s.name,
            ayah: a.numberInSurah,
            page: a.page
          });
        }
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
        const res = await fetch('./data/tafsir-muyassar.json');
        if (!res.ok) throw new Error('تعذّر تحميل التفسير الميسر المحلي.');
        muyassarData = await res.json();
      }
      return { map: muyassarData.surahs[String(surahNum)] || {}, sourceLabel: 'مدمج أوفلاين ✓' };
    }

    const key = `${ed}:${surahNum}`;
    if (externalTafsirCache.has(key)) {
      return { map: externalTafsirCache.get(key), sourceLabel: 'محفوظ أوفلاين ✓' };
    }

    const fromIdb = await tafsirIdbGet(key);
    if (fromIdb) {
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
          cache.put(url, res.clone());
        } catch (e) {}
      }
      arr = await res.json();
      fromNet = true;
    }

    const map = {};
    for (const item of arr) map[String(item.ayah)] = item.text;
    externalTafsirCache.set(key, map);
    await tafsirIdbSet(key, map);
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
    if (arg) {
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
            <button class="btn btn-outline" id="qtab-fav" type="button" onclick="NoorQuran.setIndexTab('fav')">المفضلة ★ (${N(S.fav.q.length)})</button>
          </div>
        </div>
        <div id="quran-out"></div>
      `;
      filterSurahs();
    } catch (e) {
      app.innerHTML = `<div class="card">⚠️ ${window.NoorSearch.escapeHtml(e.message)}</div>`;
    }
  }

  function setIndexTab(tab) {
    ['surahs', 'juz', 'hizb', 'dl', 'fav'].forEach(function (t) {
      const btn = document.getElementById('qtab-' + t);
      if (btn) btn.classList.toggle('active', t === tab);
    });
    if (tab === 'juz') return renderJuzList();
    if (tab === 'hizb') return renderHizbList();
    if (tab === 'dl') return renderDownloadedSurahs();
    if (tab === 'fav') return renderBookmarks();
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
            <div class="mut">${j.surahName} · الآية ${N(j.ayah)} · صفحة ${N(j.page)}</div>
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
            <div class="mut">${h.surahName} · الآية ${N(h.ayah)} · صفحة ${N(h.page)}</div>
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
            <span class="badge">اقرأ</span>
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
      out.innerHTML = '<div class="card mut">لا توجد سور منزّلة للاستماع دون إنترنت بعد. افتح أي سورة واضغط على <b>«نزّل السورة»</b> لحفظ تلاوتها محليًا.</div>';
      return;
    }
    const mb = (stats.estBytes / (1024 * 1024)).toFixed(1);
    const reciters = (window.NoorAudio && window.NoorAudio.RECITERS) || {};
    out.innerHTML =
      '<div class="card mut">إجمالي التلاوات المحفوظة: <b>' + N(stats.fileCount) + '</b> مقطعًا (~<bdi dir="ltr">' + N(mb) + ' MB</bdi>)</div>' +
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
              <div class="mut">${window.NoorSearch ? window.NoorSearch.escapeHtml(recName) : recName} · ${N(item.files)} / ${N(sObj.ayahCount)} آية · ~${N(itemMb)} MB</div>
            </div>
            <div class="actions-row" style="margin-top:0">
              <button class="btn" type="button" onclick="NoorAudio.setReciter('${safeRec}');NoorAudio.play(${item.surah},1)">${icon('play', 16)} استماع</button>
              <button class="btn btn-outline" type="button" onclick="NoorApp.go('quran','${item.surah}')">قراءة</button>
              <button class="btn btn-outline" type="button" onclick="NoorAudio.deleteSurahDownload('${safeRec}',${item.surah}).then(function(){NoorQuran.renderDownloadedSurahs();NoorApp.toast('تم حذف تلاوة السورة');})">حذف</button>
            </div>
          </div>`;
      }).join('');
  }

  async function renderBookmarks() {
    const out = document.getElementById('quran-out');
    if (!out) return;
    const data = await loadQuran();
    const { S, N } = window.NoorApp;
    if (!S.fav.q.length) {
      out.innerHTML = '<div class="card mut">لا توجد آيات محفوظة في المفضلة بعد. اضغط على ☆ عند أي آية لحفظها.</div>';
      return;
    }
    out.innerHTML = S.fav.q.map(key => {
      const [sn, an] = key.split('-').map(Number);
      const s = data.surahs[sn - 1];
      const a = s && s.ayahs ? s.ayahs[an - 1] : null;
      if (!s || !a) return '';
      return `
        <div class="card" id="bm-${key}">
          <div class="quran-text" translate="no">${getDisplayAyahText(sn, an, a.text)} <span class="ayah-num">﴿${arDig(an)}﴾</span></div>
          <div class="row" style="margin-top:8px">
            <span class="mut">${s.name} · الآية ${N(an)}</span>
            <div class="actions-row" style="margin-top:0">
              <button class="btn" type="button" onclick="NoorApp.go('quran','${key}')">فتح</button>
              <button class="btn btn-outline" type="button" onclick="NoorQuran.toggleFav('${key}',this);var el=document.getElementById('bm-${key}');if(el)el.remove()">إزالة</button>
            </div>
          </div>
        </div>`;
    }).join('');
  }

  /* ---- Surah Reader ---- */
  let currentSurahNum = 1;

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
          <div class="actions-row" style="justify-content:center;margin-top:12px">
            <button class="btn btn-gold" type="button" onclick="NoorAudio.play(${sn},1)">${window.NoorApp.icon('play', 18)} استماع للسورة</button>
            <button id="dl-surah-btn" class="btn btn-outline ${isDl ? 'active' : ''}" type="button" onclick="NoorAudio.downloadSurah(${sn},this)">${window.NoorApp.icon(isDl ? 'check' : 'download', 18)} ${isDl ? 'متاحة أوفلاين ✓' : 'نزّل السورة'}</button>
            ${sn > 1 ? `<button class="btn btn-outline" type="button" onclick="NoorApp.go('quran','${sn - 1}')">السورة السابقة</button>` : ''}
            ${sn < 114 ? `<button class="btn btn-outline" type="button" onclick="NoorApp.go('quran','${sn + 1}')">السورة التالية</button>` : ''}
          </div>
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
            </div>
          </div>
        </div>`;

      const basmalaHtml = (sn !== 1 && sn !== 9)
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
              <div class="actions-row ayah-actions-compact">
                <button class="btn" type="button" aria-label="استماع للآية ${a.numberInSurah}" onclick="NoorAudio.play(${sn},${a.numberInSurah})">${window.NoorApp.icon('play', 16)} استماع</button>
                <button class="btn btn-outline" type="button" onclick="NoorQuran.toggleTafsir(${sn},${a.numberInSurah})">${window.NoorApp.icon('bookOpen', 16)} تفسير</button>
                <button class="btn btn-outline ayah-more-btn ${isFav ? 'active' : ''}" id="more-btn-${sn}-${a.numberInSurah}" data-muta="${simRefs.length ? 1 : 0}" type="button" aria-label="خيارات الآية ${a.numberInSurah}" onclick="NoorQuran.openAyahSheet(${sn},${a.numberInSurah},this)">${moreIcon}المزيد ⋯</button>
              </div>
              <div id="tafsir-${sn}-${a.numberInSurah}" class="tafsir-box" hidden></div>
              <div id="muta-${sn}-${a.numberInSurah}" class="muta-box" hidden></div>
            </div>`;
        }).join('');
      }

      app.innerHTML = headerHtml + bodyHtml;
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
      const attr = (TAFSIR_EDITIONS[ed] && TAFSIR_EDITIONS[ed].attr) || '';
      const opts = Object.entries(TAFSIR_EDITIONS)
        .map(([k, v]) => `<option value="${k}" ${k === ed ? 'selected' : ''}>${v.label}</option>`)
        .join('');
      box.innerHTML = `
        <div class="row" style="margin-bottom:8px">
          <div>
            <b>${attr}</b>
            <span class="badge" style="margin-right:6px">${sourceLabel}</span>
          </div>
          <div class="actions-row" style="margin-top:0">
            <select aria-label="تبديل كتاب التفسير" style="min-height:36px;padding:4px 10px" onchange="NoorQuran.onTafsirEditionChange(this.value)">${opts}</select>
            <button class="btn btn-outline" type="button" style="min-height:36px;padding:4px 10px" onclick="document.getElementById('tafsir-${surahNum}-${ayahNum}').hidden=true">إغلاق ✕</button>
          </div>
        </div>
        <div style="white-space:pre-line">${window.NoorSearch.escapeHtml(txt)}</div>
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
    else arr.splice(idx, 1);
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

  function copyAyah(surahNum, ayahNum) {
    const rec = getAyahRecord(surahNum, ayahNum);
    if (!rec) return;
    const txt = `${getDisplayAyahText(surahNum, ayahNum, rec.a.text)} ﴿${window.NoorApp.N(ayahNum)}﴾ — ${rec.s.name}`;
    window.NoorApp.copyText(txt);
  }

  function shareAyah(surahNum, ayahNum) {
    const rec = getAyahRecord(surahNum, ayahNum);
    if (!rec) return;
    const txt = `${getDisplayAyahText(surahNum, ayahNum, rec.a.text)} ﴿${window.NoorApp.N(ayahNum)}﴾ — ${rec.s.name}`;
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
    ctx.font = `${fontSize}px DigitalKhatt, Scheherazade, AmiriQuran, serif`;
    let lines = wrapTextLines(ctx, verseStr, maxW);
    while (lines.length * (fontSize * ratio) > 620 && fontSize > 14) {
      fontSize -= 2;
      ctx.font = `${fontSize}px DigitalKhatt, Scheherazade, AmiriQuran, serif`;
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

  function focusModalFirst(root) {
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
      if (document.activeElement === first || !root.contains(document.activeElement)) {
        e.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last || !root.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  }

  async function openAyahSheet(surahNum, ayahNum, triggerEl) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    if (root.classList.contains('hidden')) {
      lastModalTrigger = triggerEl || document.activeElement;
    }
    let sName = 'سورة ' + window.NoorApp.N(surahNum);
    let simRefs = [];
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
      }
    } catch (e) {}

    const { S, N, icon } = window.NoorApp;
    const key = surahNum + '-' + ayahNum;
    const isFav = S.fav && Array.isArray(S.fav.q) && S.fav.q.indexOf(key) >= 0;
    const activeRep = window.NoorAudio && window.NoorAudio.getRepeatMode ? window.NoorAudio.getRepeatMode() : 1;

    root.classList.remove('hidden');
    root.onclick = onModalBackdropClick;
    window.removeEventListener('keydown', onModalKeydown);
    window.addEventListener('keydown', onModalKeydown);

    root.innerHTML = `
      <div class="sheet-box" role="dialog" aria-modal="true" aria-labelledby="ayah-sheet-title">
        <div class="row" style="margin-bottom:10px">
          <strong id="ayah-sheet-title" class="quran-text" translate="no" style="font-size:1.15rem">${sName} · الآية ${N(ayahNum)}</strong>
          <button class="btn btn-outline" type="button" aria-label="إغلاق" onclick="NoorQuran.closeModal()">${icon('close', 18)} إغلاق</button>
        </div>
        <div style="margin:6px 0 12px">
          <div class="mut" style="margin-bottom:6px;font-weight:700">${icon('repeat', 16)} تكرار الآية للحفظ</div>
          <div class="repeat-pills">
            <button class="repeat-pill ${activeRep === 1 ? 'active' : ''}" type="button" onclick="NoorAudio.playWithRepeat(${surahNum},${ayahNum},1);NoorQuran.closeModal()">مرة</button>
            <button class="repeat-pill ${activeRep === 3 ? 'active' : ''}" type="button" onclick="NoorAudio.playWithRepeat(${surahNum},${ayahNum},3);NoorQuran.closeModal()">٣ مرات</button>
            <button class="repeat-pill ${activeRep === 5 ? 'active' : ''}" type="button" onclick="NoorAudio.playWithRepeat(${surahNum},${ayahNum},5);NoorQuran.closeModal()">٥ مرات</button>
            <button class="repeat-pill ${activeRep === 'inf' ? 'active' : ''}" type="button" onclick="NoorAudio.playWithRepeat(${surahNum},${ayahNum},'inf');NoorQuran.closeModal()">مستمر</button>
          </div>
        </div>
        <div class="sheet-list">
          <button class="sheet-item ${isFav ? 'active' : ''}" type="button" aria-pressed="${isFav}" onclick="NoorQuran.toggleFav('${key}',this)">${isFav ? icon('starFilled', 18) + ' إزالة من المفضلة' : icon('star', 18) + ' حفظ في المفضلة'}</button>
          ${simRefs.length ? `<button class="sheet-item" type="button" onclick="NoorQuran.closeModal();NoorQuran.toggleMutashabihat(${surahNum},${ayahNum})">${icon('sparkles', 18)} متشابهاتها (${N(simRefs.length)})</button>` : ''}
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
      <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="share-card-title">
        <div class="row">
          <b id="share-card-title">بطاقة مشاركة الآية</b>
          <button class="btn btn-outline" type="button" onclick="NoorQuran.closeModal()">إغلاق ✕</button>
        </div>
        <div class="actions-row">
          <button class="btn btn-outline active" data-card-theme="emerald" type="button" onclick="NoorQuran.drawShareCard(${surahNum},${ayahNum},'emerald')">أخضر وذهبي</button>
          <button class="btn btn-outline" data-card-theme="parchment" type="button" onclick="NoorQuran.drawShareCard(${surahNum},${ayahNum},'parchment')">ورقي كريمي</button>
          <button class="btn btn-outline" data-card-theme="night" type="button" onclick="NoorQuran.drawShareCard(${surahNum},${ayahNum},'night')">ليلي داكن</button>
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
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `noor-ayah-${surahNum}-${ayahNum}.png`;
    a.click();
    window.NoorApp.toast('تم حفظ بطاقة الآية');
  }

  async function shareCardImage(surahNum, ayahNum) {
    const canvas = document.getElementById('share-canvas');
    if (!canvas) return;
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
    if (!S.mz) S.mz = 24;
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
    S.mz = Math.max(16, Math.min(42, (S.mz || 24) + delta));
    sv();
    document.documentElement.style.setProperty('--mz', S.mz + 'px');
    document.querySelectorAll('.mushaf-text').forEach(el => {
      el.style.fontSize = S.mz + 'px';
    });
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
    root.innerHTML = '<div class="sheet-box" role="dialog" aria-modal="true"><div class="mut">جاري تحميل الآيات المتشابهة…</div></div>';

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
        <div class="sheet-box" role="dialog" aria-modal="true" aria-labelledby="mushaf-muta-title">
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
      root.innerHTML = `<div class="sheet-box" role="dialog" aria-modal="true"><div class="mut">${window.NoorSearch.escapeHtml(e.message)}</div><button class="btn btn-outline" style="margin-top:10px" type="button" onclick="NoorQuran.closeModal()">إغلاق</button></div>`;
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
          if (a.surahNumber !== 1 && a.surahNumber !== 9) {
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
          <div class="mushaf-text" style="font-size:${S.mz || 24}px" translate="no">${chunks.join('')}</div>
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
  function getKhatmahSummary() {
    const S = window.NoorApp.S;
    const k = S.khatmah || {};
    const active = !!k.active;
    const days = Math.max(7, Math.min(365, Number(k.days) || 30));
    const dailyPages = Math.ceil(604 / days);
    const currentPage = Math.max(1, Math.min(605, Number(k.currentPage) || 1));
    const completedPages = Math.min(604, currentPage - 1);
    const pct = Math.min(100, Math.round((completedPages / 604) * 100));
    const fromPage = Math.min(604, currentPage);
    const toPage = Math.min(604, fromPage + dailyPages - 1);
    return {
      active: active,
      days: days,
      dailyPages: dailyPages,
      currentPage: currentPage,
      fromPage: fromPage,
      toPage: toPage,
      completedPages: completedPages,
      pct: pct,
      completedDays: Number(k.completedDays) || 0,
      isDone: currentPage > 604
    };
  }

  function startKhatmah(days) {
    const S = window.NoorApp.S;
    const d = Math.max(7, Math.min(365, Number(days) || 30));
    S.khatmah = {
      active: true,
      days: d,
      currentPage: 1,
      completedDays: 0,
      lastMarkedDate: ''
    };
    window.NoorApp.sv();
    window.NoorApp.toast('تم بدء خطة ختمة في ' + window.NoorApp.N(d) + ' يومًا');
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
    S.khatmah.currentPage = Math.max(1, Math.min(604, Number(page) || 1));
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
            <input id="khatmah-days" type="number" min="7" max="365" value="30" aria-label="عدد الأيام" style="width:96px">
            <button class="btn btn-outline" type="button" onclick="NoorQuran.startKhatmah(document.getElementById('khatmah-days').value)">تحديد مدة مخصصة</button>
          </div>
        </div>`;
    } else {
      bodyHtml = `
        <div class="card hero">
          <div class="mut">خطة الختمة في ${N(sum.days)} يومًا</div>
          <div style="font-size:2rem;font-weight:700;color:#f4d97a;margin:4px 0">${N(sum.pct)}%</div>
          <div class="progress-bar"><div class="progress-fill" style="width:${sum.pct}%"></div></div>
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
            <button class="btn btn-outline" type="button" style="min-height:36px;padding:4px 10px" onclick="NoorApp.go('mutashabihat','${surahNum}:${ayahNum}')">عرض في المتشابهات</button>
            <button class="btn btn-outline" type="button" style="min-height:36px;padding:4px 10px" onclick="document.getElementById('muta-${surahNum}-${ayahNum}').hidden=true">إغلاق ✕</button>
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
            <button class="btn" type="button" style="min-height:38px;padding:6px 12px" onclick="location.hash='quran/${srcInfo.surah}?ayah=${srcInfo.from}'">انتقل للآية</button>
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
          <div class="card row" style="border-right:4px solid var(--gold)">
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
    renderSurah,
    toggleTafsir,
    onTafsirEditionChange,
    clearTafsirMemory,
    toggleFav,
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

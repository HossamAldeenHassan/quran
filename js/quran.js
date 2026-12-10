(() => {
  'use strict';

  let quranData = null;
  let pagesMap = null;
  let muyassarData = null;
  const externalTafsirCache = new Map();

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
    } catch {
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
    } catch {}
  }

  function clearTafsirMemory() {
    externalTafsirCache.clear();
  }

  async function loadQuran() {
    if (quranData) return quranData;
    const res = await fetch('data/quran.json');
    if (!res.ok) throw new Error('تعذّر تحميل نص القرآن الكريم المحلي.');
    quranData = await res.json();
    pagesMap = new Array(605);
    for (let p = 1; p <= 604; p++) pagesMap[p] = [];
    for (const s of quranData.surahs) {
      for (const a of s.ayahs) {
        pagesMap[a.page].push({
          ...a,
          surahNumber: s.number,
          surahName: s.name
        });
      }
    }
    window.NoorSearch.buildQuranIndex(quranData);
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
        const res = await fetch('data/tafsir-muyassar.json');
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
      } catch {}
    }

    let fromNet = false;
    if (!arr) {
      const res = await fetch(url);
      if (!res.ok) throw new Error('تعذّر جلب هذا التفسير الآن — تأكد من الاتصال بالإنترنت أو اختر التفسير الميسّر المتاح دون إنترنت.');
      if ('caches' in window) {
        try {
          const cache = await caches.open(TAFSIR_DYNAMIC_CACHE);
          cache.put(url, res.clone());
        } catch {}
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

  function getAyahOfDay(dayIdx) {
    if (!quranData) return null;
    const targetNum = (dayIdx * 37) % 6236 + 1;
    for (const s of quranData.surahs) {
      for (const a of s.ayahs) {
        if (a.number === targetNum) {
          return { surah: s.number, surahName: s.name, ayah: a.numberInSurah, text: a.text };
        }
      }
    }
    const f = quranData.surahs[0];
    return { surah: 1, surahName: f.name, ayah: 1, text: f.ayahs[0].text };
  }

  /* ---- Surah Index & Quran Search ---- */
  async function renderQuran(arg) {
    if (arg) {
      const [sPart, aPart] = String(arg).split('-');
      return renderSurah(Number(sPart), aPart ? Number(aPart) : null);
    }
    const app = document.getElementById('app');
    const { S, N } = window.NoorApp;
    app.innerHTML = '<h2>القرآن الكريم</h2><div class="card mut">جاري التحميل…</div>';
    try {
      const data = await loadQuran();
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
        <h2>القرآن الكريم</h2>
        ${lastBanner}
        <div class="card">
          <div class="row">
            <input id="quran-q" type="search" placeholder="ابحث باسم السورة أو رقمها أو بكلمة في الآيات…" style="flex:1;min-width:200px" oninput="NoorQuran.filterSurahs()" onkeydown="if(event.key==='Enter')NoorQuran.searchAyahs()">
            <button class="btn" type="button" onclick="NoorQuran.searchAyahs()">بحث في الآيات</button>
            <button class="btn btn-outline" type="button" onclick="NoorQuran.renderBookmarks()">المفضلة ★ (${N(S.fav.q.length)})</button>
          </div>
        </div>
        <div id="quran-out"></div>
      `;
      filterSurahs();
    } catch (e) {
      app.innerHTML = `<div class="card">⚠️ ${window.NoorSearch.escapeHtml(e.message)}</div>`;
    }
  }

  function filterSurahs() {
    const out = document.getElementById('quran-out');
    const qInput = document.getElementById('quran-q');
    if (!out || !quranData) return;
    const rawQ = (qInput?.value || '').trim();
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
    out.innerHTML = '<div class="card mut">جاري البحث في ٦٬٢٣٦ آية…</div>';
    const hits = await window.NoorSearch.searchQuran(q, 60);
    const { N } = window.NoorApp;
    out.innerHTML = hits.length
      ? `<div class="mut" style="margin:6px 0">النتائج المطابقة (${N(hits.length)}${hits.length === 60 ? '+' : ''}):</div>` +
        hits.map(m => `
          <div class="card" style="cursor:pointer" onclick="NoorApp.go('quran','${m.surah}-${m.ayah}')">
            <div class="quran-text" translate="no">${m.highlighted} <span class="ayah-num">﴿${N(m.ayah)}﴾</span></div>
            <div class="mut">${m.surahName} · الآية ${N(m.ayah)}</div>
          </div>`).join('')
      : '<div class="card mut">لم يتم العثور على آيات مطابقة.</div>';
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
      const a = s?.ayahs[an - 1];
      if (!s || !a) return '';
      return `
        <div class="card" id="bm-${key}">
          <div class="quran-text" translate="no">${a.text} <span class="ayah-num">﴿${N(an)}﴾</span></div>
          <div class="row" style="margin-top:8px">
            <span class="mut">${s.name} · الآية ${N(an)}</span>
            <div class="actions-row" style="margin-top:0">
              <button class="btn" type="button" onclick="NoorApp.go('quran','${key}')">فتح</button>
              <button class="btn btn-outline" type="button" onclick="NoorQuran.toggleFav('${key}',this);document.getElementById('bm-${key}')?.remove()">إزالة</button>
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
    const sn = Math.max(1, Math.min(114, Number(surahNum) || 1));
    currentSurahNum = sn;
    app.innerHTML = '<div class="card mut">جاري فتح السورة…</div>';

    try {
      const data = await loadQuran();
      const s = data.surahs[sn - 1];
      S.tafsir = normalizeTafsirEdition(S.tafsir);
      S.last = `${sn}-${targetAyah || 1}`;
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

      const headerHtml = `
        <div class="card hero">
          <h2 class="quran-text" translate="no" style="color:#f4d97a;font-size:1.65rem;margin:0">${s.name}</h2>
          <div class="mut">${s.revelationType === 'Meccan' ? 'سورة مكية' : 'سورة مدنية'} · ${N(s.ayahCount)} آية · صفحة ${N(s.ayahs[0].page)}</div>
          <div class="actions-row" style="justify-content:center;margin-top:12px">
            <button class="btn btn-gold" type="button" onclick="NoorAudio.play(${sn},1)">▶ استماع للسورة</button>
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
              <button class="btn btn-outline" type="button" onclick="NoorApp.setFontSize(20)">صغير</button>
              <button class="btn btn-outline" type="button" onclick="NoorApp.setFontSize(25)">متوسط</button>
              <button class="btn btn-outline" type="button" onclick="NoorApp.setFontSize(32)">كبير</button>
            </div>
          </div>
        </div>`;

      let bodyHtml = '';
      if (S.mode === 'page') {
        bodyHtml = `<div class="card quran-text" translate="no" style="text-align:justify">${
          s.ayahs.map(a => `<span class="mushaf-ayah" id="ayah-${sn}-${a.numberInSurah}" data-surah="${sn}" data-ayah="${a.numberInSurah}" onclick="NoorAudio.play(${sn},${a.numberInSurah})">${a.text} <span class="ayah-num">﴿${N(a.numberInSurah)}﴾</span> </span>`).join('')
        }</div>`;
      } else {
        bodyHtml = s.ayahs.map(a => {
          const key = `${sn}-${a.numberInSurah}`;
          const isFav = S.fav.q.includes(key);
          return `
            <div class="card ayah-card" id="ayah-${sn}-${a.numberInSurah}" data-surah="${sn}" data-ayah="${a.numberInSurah}">
              <div class="quran-text" translate="no">${a.text} <span class="ayah-num">﴿${N(a.numberInSurah)}﴾</span></div>
              <div class="actions-row">
                <button class="btn" type="button" aria-label="استماع للآية ${a.numberInSurah}" onclick="NoorAudio.play(${sn},${a.numberInSurah})">▶ استماع</button>
                <button class="btn btn-outline" type="button" onclick="NoorQuran.toggleTafsir(${sn},${a.numberInSurah})">تفسير</button>
                <button class="btn btn-outline ${isFav ? 'active' : ''}" type="button" aria-pressed="${isFav}" onclick="NoorQuran.toggleFav('${key}',this)">${isFav ? '★ محفوظة' : '☆ مفضلة'}</button>
                <button class="btn btn-outline" type="button" onclick="NoorQuran.copyAyah(${sn},${a.numberInSurah})">نسخ</button>
                <button class="btn btn-outline" type="button" onclick="NoorQuran.shareAyah(${sn},${a.numberInSurah})">مشاركة</button>
                <button class="btn btn-outline" type="button" onclick="NoorQuran.openShareCard(${sn},${a.numberInSurah})">🖼️ صورة</button>
              </div>
              <div id="tafsir-${sn}-${a.numberInSurah}" class="tafsir-box" hidden></div>
            </div>`;
        }).join('');
      }

      app.innerHTML = headerHtml + bodyHtml;
      window.NoorAudio.highlightCurrent();

      if (targetAyah) {
        const el = document.getElementById(`ayah-${sn}-${targetAyah}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
      const attr = TAFSIR_EDITIONS[ed]?.attr || '';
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
      btnEl.textContent = added ? '★ محفوظة' : '☆ مفضلة';
    }
    toast(added ? 'أُضيفت الآية إلى المفضلة ★' : 'أُزيلت الآية من المفضلة');
  }

  function getAyahRecord(surahNum, ayahNum) {
    const s = quranData?.surahs[surahNum - 1];
    const a = s?.ayahs[ayahNum - 1];
    return s && a ? { s, a } : null;
  }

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

    const verseStr = `${rec.a.text} ﴿${window.NoorApp.N(ayahNum)}﴾`;
    let fontSize = verseStr.length > 260 ? 34 : verseStr.length > 140 ? 42 : 52;
    ctx.font = `${fontSize}px UthmanicHafs, AmiriQuran, serif`;
    let lines = wrapTextLines(ctx, verseStr, W - 180);
    while (lines.length * (fontSize * 1.85) > 580 && fontSize > 24) {
      fontSize -= 3;
      ctx.font = `${fontSize}px UthmanicHafs, AmiriQuran, serif`;
      lines = wrapTextLines(ctx, verseStr, W - 180);
    }

    const lineH = fontSize * 1.85;
    const blockH = lines.length * lineH;
    const centerY = 495;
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
    if (e.target?.id === 'modal-root') closeModal();
  }

  function onModalEscape(e) {
    if (e.key === 'Escape') closeModal();
  }

  function openShareCard(surahNum, ayahNum) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.classList.remove('hidden');
    root.onclick = onModalBackdropClick;
    window.addEventListener('keydown', onModalEscape);
    root.innerHTML = `
      <div class="modal-box">
        <div class="row">
          <b>بطاقة مشاركة الآية</b>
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
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    window.removeEventListener('keydown', onModalEscape);
    if (root) {
      root.onclick = null;
      root.classList.add('hidden');
      root.innerHTML = '';
    }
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
        } catch {}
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
    S.mz ??= 24;
    S.mp ??= 1;
    if (targetPage) S.mp = Number(targetPage);

    app.innerHTML = '<h2>المصحف الشريف</h2><div class="card mut">جاري فتح المصحف…</div>';
    try {
      const data = await loadQuran();
      const surahOpts = data.surahs
        .map(s => `<option value="${s.ayahs[0].page}">${N(s.number)}. ${s.name}</option>`)
        .join('');

      app.innerHTML = `
        <h2>المصحف الشريف</h2>
        <div class="card">
          <div class="row">
            <select aria-label="الانتقال إلى سورة" onchange="if(this.value)NoorQuran.goMushafPage(+this.value)">
              <option value="">اختر سورة…</option>
              ${surahOpts}
            </select>
            <div class="actions-row" style="margin-top:0">
              <input id="mushaf-num" type="number" min="1" max="604" value="${S.mp}" aria-label="رقم الصفحة" style="width:84px" onkeydown="if(event.key==='Enter')NoorQuran.goMushafPage(+this.value)">
              <button class="btn" type="button" onclick="NoorQuran.goMushafPage(+document.getElementById('mushaf-num').value)">انتقال</button>
            </div>
            <div class="actions-row" style="margin-top:0">
              <button class="btn btn-outline" type="button" aria-label="تكبير خط المصحف" onclick="NoorQuran.zoomMushaf(2)">A+</button>
              <button class="btn btn-outline" type="button" aria-label="تصغير خط المصحف" onclick="NoorQuran.zoomMushaf(-2)">A-</button>
              <button class="btn btn-outline" type="button" onclick="NoorQuran.bookmarkMushaf()">🔖 حفظ العلامة</button>
              <button class="btn btn-outline" type="button" onclick="NoorApp.S.bm?NoorQuran.goMushafPage(NoorApp.S.bm):NoorApp.toast('لا توجد علامة محفوظة')">العودة للعلامة</button>
            </div>
          </div>
        </div>
        <div id="mushaf-book" class="mushaf-book"></div>
        <div class="card row">
          <button class="btn" type="button" onclick="NoorQuran.stepMushaf(-1)">→ الصفحة السابقة</button>
          <span id="mushaf-info" class="mut"></span>
          <button class="btn" type="button" onclick="NoorQuran.stepMushaf(1)">الصفحة التالية ←</button>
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

  function stepMushaf(dir) {
    const cur = window.NoorApp.S.mp || 1;
    const step = pageStep();
    if (dir > 0 && cur === 1 && step === 2) return goMushafPage(2);
    if (dir < 0 && cur === 2 && step === 2) return goMushafPage(1);
    return goMushafPage(cur + dir * step);
  }

  async function goMushafPage(n) {
    const { S, sv, N } = window.NoorApp;
    const L = getSpreadPages(n);
    S.mp = L[0];
    sv();

    const book = document.getElementById('mushaf-book');
    const numInput = document.getElementById('mushaf-num');
    const info = document.getElementById('mushaf-info');
    if (numInput) numInput.value = S.mp;
    if (!book) return;

    const pagesData = await Promise.all(L.map(loadPage));
    // Render L in direct RTL order (NO .reverse()): first item sits on RIGHT (even), second sits on LEFT (odd).
    book.innerHTML = L.map((pageNum, idx) => {
      const ayahs = pagesData[idx];
      if (!ayahs.length) return '';
      const chunks = [];
      for (const a of ayahs) {
        if (a.numberInSurah === 1) {
          chunks.push(`<div class="surah-banner" translate="no">${a.surahName}</div>`);
        }
        chunks.push(
          `<span class="mushaf-ayah" id="ayah-${a.surahNumber}-${a.numberInSurah}" data-surah="${a.surahNumber}" data-ayah="${a.numberInSurah}" translate="no" onclick="NoorAudio.play(${a.surahNumber},${a.numberInSurah})">${a.text} <span class="ayah-num">﴿${N(a.numberInSurah)}﴾</span></span> `
        );
      }
      return `
        <article class="mushaf-page" aria-label="صفحة ${N(pageNum)}">
          <div class="mushaf-head">
            <span translate="no">${ayahs[0].surahName}</span>
            <span>الجزء ${N(ayahs[0].juz)}</span>
          </div>
          <div class="mushaf-text" style="font-size:${S.mz || 24}px" translate="no">${chunks.join('')}</div>
          <div class="mushaf-foot">${N(pageNum)}</div>
        </article>`;
    }).join('');

    if (info) {
      info.textContent = L.length === 2
        ? `صفحتا ${N(L[0])} – ${N(L[1])} من ٦٠٤`
        : `صفحة ${N(L[0])} من ٦٠٤`;
    }
    window.NoorAudio.highlightCurrent();
  }

  window.NoorQuran = {
    loadQuran,
    loadPage,
    loadTafsirForSurah,
    getAyahOfDay,
    renderQuran,
    filterSurahs,
    searchAyahs,
    renderBookmarks,
    renderSurah,
    toggleTafsir,
    onTafsirEditionChange,
    clearTafsirMemory,
    toggleFav,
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
    getCurrentSurah: () => currentSurahNum
  };
})();

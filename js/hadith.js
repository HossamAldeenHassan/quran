(() => {
  'use strict';

  const HD_CDN = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/';
  const DB_NAME = 'noor-al-islam-db';
  const STORE_NAME = 'hadith_sections';

  let metaData = null;
  let offlineData = null;
  let currentList = [];
  let cachedKeys = new Set();

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('No IndexedDB'));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGet(key) {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }

  async function idbSet(key, val) {
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(val, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      cachedKeys.add(key);
    } catch {}
  }

  async function idbAllEntries() {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const res = [];
        const req = store.openCursor();
        req.onsuccess = e => {
          const cursor = e.target.result;
          if (cursor) {
            cachedKeys.add(cursor.key);
            res.push({ key: cursor.key, items: cursor.value });
            cursor.continue();
          } else {
            resolve(res);
          }
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  }

  async function loadMeta() {
    if (metaData) return metaData;
    const res = await fetch('data/hadith-meta.json');
    if (!res.ok) throw new Error('تعذّر تحميل فهرس كتب الحديث.');
    metaData = await res.json();
    return metaData;
  }

  async function loadOfflineBundle() {
    if (offlineData) return offlineData;
    const res = await fetch('data/hadith-offline.json');
    if (!res.ok) throw new Error('تعذّر تحميل الأحاديث المدمجة.');
    offlineData = await res.json();
    return offlineData;
  }

  async function getDailyHadith(dayIdx) {
    const off = await loadOfflineBundle();
    const list = off.daily || [];
    if (!list.length) return null;
    return list[Math.abs(dayIdx) % list.length];
  }

  function formatGrade(h) {
    if (Array.isArray(h.grades) && h.grades.length) {
      return h.grades.map(g => `${g.name}: ${g.grade}`).join(' · ');
    }
    return 'صحيح — من الصحيحين (متفق على صحته)';
  }

  async function loadSection(ed, bookId) {
    const key = `${ed}:${bookId}`;
    const off = await loadOfflineBundle();
    if (off.sections?.[key]) {
      return off.sections[key];
    }
    const fromIdb = await idbGet(key);
    if (fromIdb) {
      return fromIdb;
    }
    const url = `${HD_CDN}${ed}/sections/${bookId}.json`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error('تعذّر تحميل هذا الكتاب — يتطلب الاتصال بالإنترنت في المرة الأولى ثم يُحفظ للقراءة دون إنترنت.');
    }
    const data = await res.json();
    const clean = (data.hadiths || []).filter(h => typeof h.text === 'string' && h.text.trim().length > 0);
    await idbSet(key, clean);
    return clean;
  }

  async function renderHadith() {
    const app = document.getElementById('app');
    app.innerHTML = '<h2>الأحاديث النبوية الصحيحة</h2><div class="card mut">جاري تحميل فهرس الكتب…</div>';
    try {
      const [meta] = await Promise.all([loadMeta(), loadOfflineBundle(), idbAllEntries()]);
      const { S, N } = window.NoorApp;
      S.hadithEd ??= 'ara-bukhari';
      S.hadithBook ??= 1;

      app.innerHTML = `
        <h2>الأحاديث النبوية الصحيحة</h2>
        <div class="card">
          <div class="row">
            <select id="hadith-ed" aria-label="اختر الكتاب الجامع" onchange="NoorHadith.onEditionChange(this.value)">
              <option value="ara-bukhari" ${S.hadithEd === 'ara-bukhari' ? 'selected' : ''}>صحيح البخاري (٩٧ كتابًا)</option>
              <option value="ara-muslim" ${S.hadithEd === 'ara-muslim' ? 'selected' : ''}>صحيح مسلم (٥٦ كتابًا)</option>
            </select>
            <select id="hadith-book" aria-label="اختر الكتاب" style="flex:1;min-width:220px" onchange="NoorHadith.onBookChange(+this.value)"></select>
          </div>
          <div class="row" style="margin-top:8px">
            <input id="hadith-q" type="search" placeholder="ابحث داخل الكتاب (بدون تشكيل)…" style="flex:1;min-width:190px" oninput="NoorHadith.filterCurrent()">
            <button class="btn btn-outline" type="button" onclick="NoorHadith.renderFavorites()">المفضلة ★ (${N(S.fav.h.length)})</button>
          </div>
        </div>
        <div id="hadith-out"></div>
      `;
      populateBookSelect(meta);
      await loadAndDisplay();
    } catch (e) {
      app.innerHTML = `<div class="card">⚠️ ${window.NoorSearch.escapeHtml(e.message)}</div>`;
    }
  }

  function populateBookSelect(meta) {
    const sel = document.getElementById('hadith-book');
    if (!sel || !meta) return;
    const { S, N } = window.NoorApp;
    const ed = S.hadithEd || 'ara-bukhari';
    const books = meta[ed]?.books || [];
    if (!books.some(b => b.id === Number(S.hadithBook))) S.hadithBook = 1;

    sel.innerHTML = books.map(b => {
      const key = `${ed}:${b.id}`;
      const isLocal = Boolean(offlineData?.sections?.[key] || cachedKeys.has(key));
      return `<option value="${b.id}" ${b.id === Number(S.hadithBook) ? 'selected' : ''}>${N(b.id)}. ${b.ar}${isLocal ? ' ✓' : ''}</option>`;
    }).join('');
  }

  async function onEditionChange(ed) {
    const { S, sv } = window.NoorApp;
    S.hadithEd = ed;
    S.hadithBook = 1;
    sv();
    populateBookSelect(metaData);
    await loadAndDisplay();
  }

  async function onBookChange(bookId) {
    const { S, sv } = window.NoorApp;
    S.hadithBook = bookId;
    sv();
    await loadAndDisplay();
  }

  async function loadAndDisplay() {
    const out = document.getElementById('hadith-out');
    if (!out) return;
    const { S } = window.NoorApp;
    const ed = S.hadithEd || 'ara-bukhari';
    const bookId = Number(S.hadithBook) || 1;
    out.innerHTML = '<div class="card mut">جاري تحميل الأحاديث…</div>';

    try {
      const items = await loadSection(ed, bookId);
      const bookMeta = metaData[ed].books.find(b => b.id === bookId);
      const sourceAr = metaData[ed].nameAr;
      currentList = items.map(h => ({
        ...h,
        ed,
        sourceAr,
        bookAr: bookMeta?.ar || ''
      }));
      populateBookSelect(metaData);
      filterCurrent();
    } catch (e) {
      out.innerHTML = `<div class="card">⚠️ ${window.NoorSearch.escapeHtml(e.message)}</div>`;
    }
  }

  function isFav(key) {
    return window.NoorApp.S.fav.h.some(x => (typeof x === 'string' ? x === key : x.k === key));
  }

  function renderHadithCard(h, query = '') {
    const { N } = window.NoorApp;
    const { escapeHtml, highlightArabic } = window.NoorSearch;
    const key = `${h.ed}:${h.hadithnumber}`;
    const fav = isFav(key);
    const bodyHtml = query ? highlightArabic(h.text, query) : escapeHtml(h.text);
    return `
      <article class="card">
        <div style="font-size:1.05rem;line-height:1.95">${bodyHtml}</div>
        <div class="mut" style="margin-top:8px">
          ${escapeHtml(h.sourceAr)} · ${escapeHtml(h.bookAr)} · حديث رقم ${N(h.hadithnumber)}<br>
          الدرجة: ${escapeHtml(formatGrade(h))}
        </div>
        <div class="actions-row">
          <button class="btn btn-outline ${fav ? 'active' : ''}" type="button" aria-pressed="${fav}" onclick="NoorHadith.toggleFav('${key}',this)">${fav ? '★ محفوظ' : '☆ مفضلة'}</button>
          <button class="btn btn-outline" type="button" onclick="NoorHadith.copyByKey('${key}')">نسخ</button>
        </div>
      </article>`;
  }

  function filterCurrent() {
    const out = document.getElementById('hadith-out');
    if (!out) return;
    const q = (document.getElementById('hadith-q')?.value || '').trim();
    const qNorm = window.NoorSearch.normalizeArabic(q);
    const filtered = currentList.filter(h => !qNorm || window.NoorSearch.normalizeArabic(h.text).includes(qNorm));
    out.innerHTML = filtered.length
      ? filtered.slice(0, 80).map(h => renderHadithCard(h, q)).join('')
      : '<div class="card mut">لا توجد أحاديث مطابقة داخل هذا الكتاب.</div>';
  }

  function toggleFav(key, btnEl) {
    const { S, sv, toast } = window.NoorApp;
    const idx = S.fav.h.findIndex(x => (typeof x === 'string' ? x === key : x.k === key));
    const added = idx < 0;
    if (added) {
      const [ed, num] = key.split(':');
      const item = currentList.find(h => `${h.ed}:${h.hadithnumber}` === key);
      S.fav.h.push({
        k: key,
        ed,
        sourceAr: item?.sourceAr || (ed === 'ara-bukhari' ? 'صحيح البخاري' : 'صحيح مسلم'),
        bookAr: item?.bookAr || '',
        num: Number(num),
        text: item?.text || ''
      });
    } else {
      S.fav.h.splice(idx, 1);
    }
    sv();
    if (btnEl) {
      btnEl.classList.toggle('active', added);
      btnEl.setAttribute('aria-pressed', String(added));
      btnEl.textContent = added ? '★ محفوظ' : '☆ مفضلة';
    }
    toast(added ? 'أُضيف الحديث إلى المفضلة ★' : 'أُزيل الحديث من المفضلة');
  }

  function copyByKey(key) {
    const item = currentList.find(h => `${h.ed}:${h.hadithnumber}` === key)
      || window.NoorApp.S.fav.h.find(x => typeof x === 'object' && x.k === key);
    if (!item) return;
    window.NoorApp.copyText(`${item.text}\n[${item.sourceAr} - حديث رقم ${item.hadithnumber ?? item.num}]`);
  }

  function renderFavorites() {
    const out = document.getElementById('hadith-out');
    if (!out) return;
    const { S, N } = window.NoorApp;
    const { escapeHtml } = window.NoorSearch;
    if (!S.fav.h.length) {
      out.innerHTML = '<div class="card mut">لا توجد أحاديث محفوظة في المفضلة.</div>';
      return;
    }
    out.innerHTML = S.fav.h.map(entry => {
      const obj = typeof entry === 'string'
        ? { k: entry, ed: entry.split(':')[0], sourceAr: entry.startsWith('ara-bukhari') ? 'صحيح البخاري' : 'صحيح مسلم', bookAr: '', num: entry.split(':')[1], text: '' }
        : entry;
      return `
        <div class="card" id="hfav-${obj.k.replace(':', '-')}">
          ${obj.text ? `<div style="line-height:1.95">${escapeHtml(obj.text)}</div>` : ''}
          <div class="mut" style="margin-top:6px">${escapeHtml(obj.sourceAr)} ${obj.bookAr ? '· ' + escapeHtml(obj.bookAr) : ''} · حديث رقم ${N(obj.num)}</div>
          <div class="actions-row">
            <button class="btn btn-outline active" type="button" onclick="NoorHadith.toggleFav('${obj.k}',this);document.getElementById('hfav-${obj.k.replace(':', '-')}')?.remove()">إزالة من المفضلة</button>
          </div>
        </div>`;
    }).join('');
  }

  async function searchCachedHadiths(qNorm, limit = 20) {
    const [meta, off, idbEntries] = await Promise.all([loadMeta(), loadOfflineBundle(), idbAllEntries()]);
    const sources = new Map();
    for (const [key, items] of Object.entries(off.sections || {})) {
      sources.set(key, items);
    }
    for (const { key, items } of idbEntries) {
      if (!sources.has(key)) sources.set(key, items);
    }
    const hits = [];
    for (const [key, items] of sources.entries()) {
      const [ed, bId] = key.split(':');
      const sourceAr = meta[ed]?.nameAr || ed;
      const bookAr = meta[ed]?.books?.find(b => b.id === Number(bId))?.ar || '';
      for (const h of items) {
        if (window.NoorSearch.normalizeArabic(h.text).includes(qNorm)) {
          hits.push({ ...h, ed, sourceAr, bookAr });
          if (hits.length >= limit) return hits;
        }
      }
    }
    return hits;
  }

  window.NoorHadith = {
    loadMeta,
    loadOfflineBundle,
    getDailyHadith,
    renderHadith,
    onEditionChange,
    onBookChange,
    filterCurrent,
    toggleFav,
    copyByKey,
    renderFavorites,
    searchCachedHadiths
  };
})();

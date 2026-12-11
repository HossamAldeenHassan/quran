(() => {
  'use strict';

  const HD_CDN = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/';
  const DB_NAME = 'noor-al-islam-db';
  const STORE_NAME = 'hadith_sections';

  let metaData = null;
  let offlineData = null;
  let currentList = [];
  const cachedKeys = new Set();
  let loadGen = 0;
  let dlAborted = false;
  let dlActive = false;

  function openDb() {
    return new Promise(function (resolve, reject) {
      if (typeof indexedDB === 'undefined') return reject(new Error('No IndexedDB'));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  async function idbGet(key) {
    try {
      const db = await openDb();
      return await new Promise(function (resolve, reject) {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      });
    } catch (e) {
      return null;
    }
  }

  async function idbSet(key, val) {
    try {
      const db = await openDb();
      await new Promise(function (resolve, reject) {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(val, key);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
      cachedKeys.add(key);
    } catch (e) {}
  }

  async function idbAllEntries() {
    try {
      const db = await openDb();
      return await new Promise(function (resolve, reject) {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const res = [];
        const req = store.openCursor();
        req.onsuccess = function (e) {
          const cursor = e.target.result;
          if (cursor) {
            cachedKeys.add(cursor.key);
            res.push({ key: cursor.key, items: cursor.value });
            cursor.continue();
          } else {
            resolve(res);
          }
        };
        req.onerror = function () { reject(req.error); };
      });
    } catch (e) {
      return [];
    }
  }

  async function loadMeta() {
    if (metaData) return metaData;
    const res = await fetch('./data/hadith-meta.json');
    if (!res.ok) throw new Error('تعذّر تحميل فهرس كتب الحديث.');
    metaData = await res.json();
    return metaData;
  }

  async function loadOfflineBundle() {
    if (offlineData) return offlineData;
    const res = await fetch('./data/hadith-offline.json');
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
      return h.grades.map(function (g) { return g.name + ': ' + g.grade; }).join(' · ');
    }
    return 'الدرجة غير مذكورة في المصدر';
  }

  async function loadSection(ed, bookId) {
    const key = ed + ':' + bookId;
    const off = await loadOfflineBundle();
    if (off.sections && off.sections[key]) {
      return off.sections[key];
    }
    const fromIdb = await idbGet(key);
    if (fromIdb) {
      return fromIdb;
    }
    const url = HD_CDN + ed + '/sections/' + bookId + '.json';
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error('تعذّر تحميل هذا الكتاب — يتطلب الاتصال بالإنترنت في المرة الأولى ثم يُحفظ للقراءة دون إنترنت.');
    }
    const data = await res.json();
    const clean = (data.hadiths || []).filter(function (h) {
      return typeof h.text === 'string' && h.text.trim().length > 0;
    });
    await idbSet(key, clean);
    return clean;
  }

  async function renderHadith() {
    const app = document.getElementById('app');
    const gen = window.NoorApp && window.NoorApp.getRouteGen ? window.NoorApp.getRouteGen() : 0;
    app.innerHTML = '<h1 class="page-title">الأحاديث النبوية</h1><div class="card mut">جاري تحميل فهرس الكتب…</div>';
    try {
      const results = await Promise.all([loadMeta(), loadOfflineBundle(), idbAllEntries()]);
      if (window.NoorApp && window.NoorApp.getRouteGen && window.NoorApp.getRouteGen() !== gen) return;
      const meta = results[0];
      const S = window.NoorApp.S;
      const N = window.NoorApp.N;
      if (!S.hadithEd) S.hadithEd = 'ara-bukhari';
      if (!S.hadithBook) S.hadithBook = 1;

      app.innerHTML =
        '<h1 class="page-title">الأحاديث النبوية</h1>' +
        '<div class="card">' +
          '<div class="row">' +
            '<select id="hadith-ed" aria-label="اختر الكتاب الجامع" onchange="NoorHadith.onEditionChange(this.value)">' +
              '<option value="ara-bukhari" ' + (S.hadithEd === 'ara-bukhari' ? 'selected' : '') + '>صحيح البخاري (97 كتابًا)</option>' +
              '<option value="ara-muslim" ' + (S.hadithEd === 'ara-muslim' ? 'selected' : '') + '>صحيح مسلم (56 كتابًا)</option>' +
            '</select>' +
            '<select id="hadith-book" aria-label="اختر الكتاب" style="flex:1;min-width:200px" onchange="NoorHadith.onBookChange(+this.value)"></select>' +
          '</div>' +
          '<div class="row" style="margin-top:8px">' +
            '<input id="hadith-q" type="search" placeholder="ابحث داخل الكتاب (بدون تشكيل)…" style="flex:1;min-width:180px" oninput="NoorHadith.filterCurrent()">' +
            '<button class="btn btn-outline" type="button" onclick="NoorHadith.renderFavorites()">' + window.NoorApp.icon('starFilled', 16) + ' المفضلة (' + N(S.fav.h.length) + ')</button>' +
          '</div>' +
        '</div>' +
        '<div id="hadith-out"></div>';
      populateBookSelect(meta);
      await loadAndDisplay();
    } catch (e) {
      app.innerHTML = '<div class="card">⚠️ ' + window.NoorSearch.escapeHtml(e.message) + '</div>';
    }
  }

  function populateBookSelect(meta) {
    const sel = document.getElementById('hadith-book');
    if (!sel || !meta) return;
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    const ed = S.hadithEd || 'ara-bukhari';
    const edMeta = meta[ed];
    const books = edMeta && edMeta.books ? edMeta.books : [];
    if (!books.some(function (b) { return b.id === Number(S.hadithBook); })) S.hadithBook = 1;

    sel.innerHTML = books.map(function (b) {
      const key = ed + ':' + b.id;
      const hasOffline = offlineData && offlineData.sections && offlineData.sections[key];
      const isLocal = Boolean(hasOffline || cachedKeys.has(key));
      return '<option value="' + b.id + '" ' + (b.id === Number(S.hadithBook) ? 'selected' : '') + '>' + N(b.id) + '. ' + b.ar + (isLocal ? ' ✓' : '') + '</option>';
    }).join('');
  }

  async function onEditionChange(ed) {
    const S = window.NoorApp.S;
    S.hadithEd = ed;
    S.hadithBook = 1;
    window.NoorApp.sv();
    populateBookSelect(metaData);
    await loadAndDisplay();
  }

  async function onBookChange(bookId) {
    const S = window.NoorApp.S;
    S.hadithBook = bookId;
    window.NoorApp.sv();
    await loadAndDisplay();
  }

  async function loadAndDisplay() {
    const out = document.getElementById('hadith-out');
    if (!out) return;
    const myGen = ++loadGen;
    const routeGen = window.NoorApp && window.NoorApp.getRouteGen ? window.NoorApp.getRouteGen() : 0;
    const S = window.NoorApp.S;
    const ed = S.hadithEd || 'ara-bukhari';
    const bookId = Number(S.hadithBook) || 1;
    out.innerHTML = '<div class="card mut">جاري تحميل الأحاديث…</div>';

    try {
      const items = await loadSection(ed, bookId);
      if (myGen !== loadGen) return;
      if (window.NoorApp && window.NoorApp.getRouteGen && window.NoorApp.getRouteGen() !== routeGen) return;
      const bookMeta = metaData[ed].books.find(function (b) { return b.id === bookId; });
      const sourceAr = metaData[ed].nameAr;
      currentList = items.map(function (h) {
        return Object.assign({}, h, {
          ed: ed,
          sourceAr: sourceAr,
          bookAr: bookMeta ? bookMeta.ar : ''
        });
      });
      populateBookSelect(metaData);
      filterCurrent();
    } catch (e) {
      out.innerHTML = '<div class="card">⚠️ ' + window.NoorSearch.escapeHtml(e.message) + '</div>';
    }
  }

  function isFav(key) {
    return window.NoorApp.S.fav.h.some(function (x) {
      return typeof x === 'string' ? x === key : x.k === key;
    });
  }

  function renderHadithCard(h, query) {
    const N = window.NoorApp.N;
    const escapeHtml = window.NoorSearch.escapeHtml;
    const highlightArabic = window.NoorSearch.highlightArabic;
    const key = h.ed + ':' + h.hadithnumber;
    const safeKey = escapeHtml(String(key).replace(/[^a-zA-Z0-9:._-]/g, ''));
    const fav = isFav(key);
    const bodyHtml = query ? highlightArabic(h.text, query) : escapeHtml(h.text);
    return (
      '<article class="card">' +
        '<div style="font-size:1.05rem;line-height:1.95">' + bodyHtml + '</div>' +
        '<div class="mut" style="margin-top:8px">' +
          escapeHtml(h.sourceAr) + ' · ' + escapeHtml(h.bookAr) + ' · حديث رقم ' + N(escapeHtml(String(h.hadithnumber))) + '<br>' +
          'الدرجة: ' + escapeHtml(formatGrade(h)) +
        '</div>' +
        '<div class="actions-row">' +
          '<button class="btn btn-outline ' + (fav ? 'active' : '') + '" type="button" aria-pressed="' + fav + '" onclick="NoorHadith.toggleFav(\'' + safeKey + '\',this)">' + (fav ? window.NoorApp.icon('starFilled', 16) + ' محفوظ' : window.NoorApp.icon('star', 16) + ' مفضلة') + '</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorHadith.copyByKey(\'' + safeKey + '\')">' + window.NoorApp.icon('copy', 16) + ' نسخ</button>' +
        '</div>' +
      '</article>'
    );
  }

  function filterCurrent() {
    const out = document.getElementById('hadith-out');
    if (!out) return;
    const qEl = document.getElementById('hadith-q');
    const q = (qEl && qEl.value ? qEl.value : '').trim();
    const qNorm = window.NoorSearch.normalizeArabic(q);
    const filtered = currentList.filter(function (h) {
      return !qNorm || window.NoorSearch.normalizeArabic(h.text).includes(qNorm);
    });
    out.innerHTML = filtered.length
      ? filtered.slice(0, 80).map(function (h) { return renderHadithCard(h, q); }).join('')
      : '<div class="card mut">لا توجد أحاديث مطابقة داخل هذا الكتاب.</div>';
  }

  function toggleFav(key, btnEl) {
    const S = window.NoorApp.S;
    const idx = S.fav.h.findIndex(function (x) {
      return typeof x === 'string' ? x === key : x.k === key;
    });
    const added = idx < 0;
    if (added) {
      const parts = key.split(':');
      const ed = parts[0];
      const num = parts[1];
      const item = currentList.find(function (h) { return h.ed + ':' + h.hadithnumber === key; });
      S.fav.h.push({
        k: key,
        ed: ed,
        sourceAr: (item && item.sourceAr) || (ed === 'ara-bukhari' ? 'صحيح البخاري' : 'صحيح مسلم'),
        bookAr: (item && item.bookAr) || '',
        num: Number(num),
        text: (item && item.text) || ''
      });
    } else {
      S.fav.h.splice(idx, 1);
    }
    window.NoorApp.sv();
    if (btnEl) {
      btnEl.classList.toggle('active', added);
      btnEl.setAttribute('aria-pressed', String(added));
      btnEl.innerHTML = added ? window.NoorApp.icon('starFilled', 16) + ' محفوظ' : window.NoorApp.icon('star', 16) + ' مفضلة';
    }
    window.NoorApp.toast(added ? 'أُضيف الحديث إلى المفضلة ★' : 'أُزيل الحديث من المفضلة');
  }

  function copyByKey(key) {
    const item = currentList.find(function (h) { return h.ed + ':' + h.hadithnumber === key; }) ||
      window.NoorApp.S.fav.h.find(function (x) { return typeof x === 'object' && x.k === key; });
    if (!item) return;
    const num = item.hadithnumber !== undefined && item.hadithnumber !== null ? item.hadithnumber : item.num;
    window.NoorApp.copyText(item.text + '\n[' + item.sourceAr + ' - حديث رقم ' + num + ']');
  }

  function renderFavorites() {
    const out = document.getElementById('hadith-out');
    if (!out) return;
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    const escapeHtml = window.NoorSearch.escapeHtml;
    if (!S.fav.h.length) {
      out.innerHTML = '<div class="card mut">لا توجد أحاديث محفوظة في المفضلة.</div>';
      return;
    }
    out.innerHTML = S.fav.h.map(function (entry) {
      const obj = typeof entry === 'string'
        ? { k: entry, ed: entry.split(':')[0], sourceAr: entry.indexOf('ara-bukhari') === 0 ? 'صحيح البخاري' : 'صحيح مسلم', bookAr: '', num: entry.split(':')[1], text: '' }
        : entry;
      const safeKey = escapeHtml(String(obj.k || '').replace(/[^a-zA-Z0-9:._-]/g, ''));
      const domId = 'hfav-' + safeKey.replace(/:/g, '-');
      return (
        '<div class="card" id="' + domId + '">' +
          (obj.text ? '<div style="line-height:1.95">' + escapeHtml(obj.text) + '</div>' : '') +
          '<div class="mut" style="margin-top:6px">' + escapeHtml(obj.sourceAr) + (obj.bookAr ? ' · ' + escapeHtml(obj.bookAr) : '') + ' · حديث رقم ' + escapeHtml(N(obj.num)) + '</div>' +
          '<div class="actions-row">' +
            '<button class="btn btn-outline active" type="button" onclick="NoorHadith.toggleFav(\'' + safeKey + '\',this);var e=document.getElementById(\'' + domId + '\');if(e)e.remove()">إزالة من المفضلة</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  async function searchCachedHadiths(qNorm, limit) {
    if (!limit) limit = 20;
    const results = await Promise.all([loadMeta(), loadOfflineBundle(), idbAllEntries()]);
    const meta = results[0];
    const off = results[1];
    const idbEntries = results[2];
    const sources = new Map();
    const offSections = off.sections || {};
    Object.keys(offSections).forEach(function (key) {
      sources.set(key, offSections[key]);
    });
    idbEntries.forEach(function (entry) {
      if (!sources.has(entry.key)) sources.set(entry.key, entry.items);
    });
    const hits = [];
    sources.forEach(function (items, key) {
      if (hits.length >= limit) return;
      const parts = key.split(':');
      const ed = parts[0];
      const bId = Number(parts[1]);
      const edMeta = meta[ed];
      const sourceAr = edMeta && edMeta.nameAr ? edMeta.nameAr : ed;
      const bookObj = edMeta && edMeta.books ? edMeta.books.find(function (b) { return b.id === bId; }) : null;
      const bookAr = bookObj ? bookObj.ar : '';
      for (let i = 0; i < items.length; i++) {
        const h = items[i];
        if (window.NoorSearch.normalizeArabic(h.text).includes(qNorm)) {
          hits.push(Object.assign({}, h, { ed: ed, sourceAr: sourceAr, bookAr: bookAr }));
          if (hits.length >= limit) break;
        }
      }
    });
    return hits;
  }

  async function getOfflineStats() {
    const results = await Promise.all([loadMeta(), loadOfflineBundle(), idbAllEntries()]);
    const meta = results[0] || {};
    const off = results[1] || {};
    const idbEntries = results[2] || [];
    const have = new Set();
    const offSections = off.sections || {};
    Object.keys(offSections).forEach(function (k) { have.add(k); });
    idbEntries.forEach(function (e) { have.add(e.key); });

    const bBooks = meta['ara-bukhari'] && meta['ara-bukhari'].books ? meta['ara-bukhari'].books : [];
    const mBooks = meta['ara-muslim'] && meta['ara-muslim'].books ? meta['ara-muslim'].books : [];
    let bDone = 0;
    let mDone = 0;
    bBooks.forEach(function (b) { if (have.has('ara-bukhari:' + b.id)) bDone++; });
    mBooks.forEach(function (b) { if (have.has('ara-muslim:' + b.id)) mDone++; });

    return {
      bukhariCached: bDone,
      bukhariTotal: bBooks.length,
      muslimCached: mDone,
      muslimTotal: mBooks.length,
      cachedCount: bDone + mDone,
      totalBooks: bBooks.length + mBooks.length,
      idbCount: idbEntries.length,
      downloading: dlActive
    };
  }

  async function downloadEditionOffline(ed, onProgress) {
    if (dlActive) return { ok: false, reason: 'busy' };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { ok: false, reason: 'offline' };
    }
    dlActive = true;
    dlAborted = false;
    try {
      const results = await Promise.all([loadMeta(), loadOfflineBundle(), idbAllEntries()]);
      const meta = results[0] || {};
      const off = results[1] || {};
      const idbEntries = results[2] || [];
      const have = new Set();
      Object.keys(off.sections || {}).forEach(function (k) { have.add(k); });
      idbEntries.forEach(function (e) { have.add(e.key); });

      const edMeta = meta[ed];
      const books = edMeta && edMeta.books ? edMeta.books : [];
      const missing = books.filter(function (b) { return !have.has(ed + ':' + b.id); });
      const total = missing.length;
      let done = 0;
      if (typeof onProgress === 'function') {
        onProgress({ ed: ed, done: done, total: total, currentBook: null });
      }

      const batchSize = 3;
      for (let i = 0; i < missing.length; i += batchSize) {
        if (dlAborted) break;
        const batch = missing.slice(i, i + batchSize);
        await Promise.all(batch.map(async function (b) {
          if (dlAborted) return;
          await loadSection(ed, b.id);
          done++;
        }));
        if (typeof onProgress === 'function') {
          onProgress({ ed: ed, done: done, total: total, currentBook: batch[batch.length - 1] });
        }
      }
      dlActive = false;
      return { ok: !dlAborted, aborted: dlAborted, done: done, total: total };
    } catch (e) {
      dlActive = false;
      throw e;
    }
  }

  function cancelDownload() {
    dlAborted = true;
  }

  async function clearHadithCache() {
    dlAborted = true;
    cachedKeys.clear();
    try {
      const db = await openDb();
      await new Promise(function (resolve) {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = tx.onerror = tx.onabort = function () { resolve(); };
      });
    } catch (e) {}
    return true;
  }

  window.NoorHadith = {
    loadMeta: loadMeta,
    loadOfflineBundle: loadOfflineBundle,
    getDailyHadith: getDailyHadith,
    renderHadith: renderHadith,
    onEditionChange: onEditionChange,
    onBookChange: onBookChange,
    filterCurrent: filterCurrent,
    toggleFav: toggleFav,
    copyByKey: copyByKey,
    renderFavorites: renderFavorites,
    searchCachedHadiths: searchCachedHadiths,
    getOfflineStats: getOfflineStats,
    downloadEditionOffline: downloadEditionOffline,
    cancelDownload: cancelDownload,
    clearHadithCache: clearHadithCache
  };
})();

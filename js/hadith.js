(() => {
  'use strict';

  // Pinned to an exact upstream commit (branch "1" head, 2026-06-03):
  // "@1" is a moving branch name, so the same URL could silently serve
  // different hadith text later. jsDelivr serves GitHub repos by commit.
  const HD_CDN = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@df57907be35291c91ad6a6691180e22ca9920784/editions/';
  const DB_NAME = 'noor-al-islam-db';
  const STORE_NAME = 'hadith_sections';

  let metaData = null;
  let offlineData = null;
  let currentList = [];
  const cachedKeys = new Set();
  let loadGen = 0;
  let dlAborted = false;
  let dlActive = false;
  let dlController = null;

  // A cached/downloaded section is only "loaded" when it is a non-empty
  // list of hadiths with real text. Empty or malformed payloads must
  // never be stored or counted as available offline.
  function cleanHadithList(raw) {
    if (!Array.isArray(raw)) return null;
    const clean = raw.filter(function (h) {
      return h && typeof h.text === 'string' && h.text.trim().length > 0;
    });
    return clean.length ? clean : null;
  }

  function isAbortError(e) {
    return !!e && (e.name === 'AbortError' || e.code === 20);
  }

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

  // Errors propagate to the caller: a quota/IDB failure must never be
  // reported to the user as "saved offline". cachedKeys is only marked
  // after the transaction actually commits.
  async function idbSet(key, val) {
    const db = await openDb();
    await new Promise(function (resolve, reject) {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(val, key);
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error || new Error('IndexedDB write failed')); };
      tx.onabort = function () { reject(tx.error || new Error('IndexedDB write aborted')); };
    });
    cachedKeys.add(key);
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
            // Skip empty/invalid leftovers: they are not offline books
            // and must not inflate the cached count or the ✓ marks.
            const items = cleanHadithList(cursor.value);
            if (items) {
              cachedKeys.add(cursor.key);
              res.push({ key: cursor.key, items: items });
            }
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

  // Decimal source numbers (402.2, 690.2, ...) are the upstream
  // numbering for repeated/extra narrations sharing one integer.
  // Display them as «402 مكرر»; the exact source value is kept in
  // keys/copies so the narration stays uniquely identifiable.
  function formatHadithNumber(num) {
    const n = Number(num);
    if (!Number.isFinite(n)) return String(num === undefined || num === null ? '' : num);
    if (Number.isInteger(n)) return String(n);
    return String(Math.floor(n)) + ' مكرر';
  }

  async function getDailyHadith(dayIdx) {
    const results = await Promise.all([loadOfflineBundle(), loadMeta().catch(function () { return null; })]);
    const off = results[0];
    const meta = results[1];
    const list = off.daily || [];
    if (!list.length) return null;
    const h = list[Math.abs(dayIdx) % list.length];
    // Attribution is derived from the bundled section that actually
    // contains this hadithnumber, not trusted from the daily entry:
    // a stale/wrong bookAr in the bundle must not misattribute it.
    let bookAr = h.bookAr || '';
    let sourceAr = h.sourceAr || '';
    const sections = off.sections || {};
    const keys = Object.keys(sections);
    for (let i = 0; i < keys.length; i++) {
      const parts = keys[i].split(':');
      if (parts[0] !== h.ed) continue;
      const items = sections[keys[i]] || [];
      const found = items.some(function (x) { return x && x.hadithnumber === h.hadithnumber; });
      if (found) {
        const edMeta = meta && meta[h.ed];
        const book = edMeta && edMeta.books
          ? edMeta.books.find(function (b) { return b.id === Number(parts[1]); })
          : null;
        if (book) bookAr = book.ar;
        if (edMeta && edMeta.nameAr) sourceAr = edMeta.nameAr;
        break;
      }
    }
    return Object.assign({}, h, { bookAr: bookAr, sourceAr: sourceAr });
  }

  // Honest range label: real hadithnumber range only where meta was
  // verified from bundled data (rangeKind 'hadithnumber'); otherwise
  // first/last are cumulative counts and are labelled as such, never
  // presented as hadith numbers.
  function bookRangeLabel(bookMeta) {
    if (!bookMeta) return '';
    const N = window.NoorApp && window.NoorApp.N ? window.NoorApp.N : String;
    if (bookMeta.rangeKind === 'hadithnumber') {
      return 'أرقام أحاديثه في المصدر: من ' + N(formatHadithNumber(bookMeta.first)) +
        ' إلى ' + N(formatHadithNumber(bookMeta.last)) +
        (bookMeta.bundledCount ? ' · ' + N(bookMeta.bundledCount) + ' حديثًا مدمجًا في التطبيق' : '') +
        ' (قد تتخلل النطاق أرقام محذوفة أو مكررة في ترقيم المصدر)';
    }
    return 'عدد أحاديثه: ' + N(bookMeta.count || (bookMeta.last - bookMeta.first + 1)) +
      ' حديثًا · ترتيبه التراكمي بين أحاديث الكتاب الجامع: ' + N(bookMeta.cumFirst || bookMeta.first) +
      '–' + N(bookMeta.cumLast || bookMeta.last) +
      ' (ترتيب تراكمي لا أرقام أحاديث؛ أرقام المصدر الفعلية غير مُتحققة محليًا لهذا الباب بعد)';
  }

  function formatGrade(h) {
    if (Array.isArray(h.grades) && h.grades.length) {
      return h.grades.map(function (g) { return g.name + ': ' + g.grade; }).join(' · ');
    }
    return 'الدرجة غير مذكورة في المصدر';
  }

  // Returns { items, saved, saveError }. `saved` is true only when the
  // book is really on the device (bundled, already in IndexedDB, or the
  // IndexedDB write just committed). A failed write is surfaced via
  // saveError instead of a fake "saved offline" claim; the fetched text
  // is still returned so the user can read it now.
  async function loadSection(ed, bookId, opts) {
    const key = ed + ':' + bookId;
    const off = await loadOfflineBundle();
    const bundled = off.sections ? cleanHadithList(off.sections[key]) : null;
    if (bundled) {
      return { items: bundled, saved: true, saveError: null };
    }
    const fromIdb = cleanHadithList(await idbGet(key));
    if (fromIdb) {
      cachedKeys.add(key);
      return { items: fromIdb, saved: true, saveError: null };
    }
    const url = HD_CDN + ed + '/sections/' + bookId + '.json';
    let res;
    try {
      res = await fetch(url, opts && opts.signal ? { signal: opts.signal } : undefined);
    } catch (e) {
      if (isAbortError(e)) throw e;
      throw new Error('تعذّر تحميل هذا الكتاب — يتطلب الاتصال بالإنترنت في المرة الأولى ثم يُحفظ للقراءة دون إنترنت.');
    }
    if (!res.ok) {
      throw new Error('تعذّر تحميل هذا الكتاب (HTTP ' + res.status + ') — يتطلب الاتصال بالإنترنت في المرة الأولى ثم يُحفظ للقراءة دون إنترنت.');
    }
    let data = null;
    try {
      data = await res.json();
    } catch (e) {
      throw new Error('وصل رد غير صالح من مصدر الحديث لهذا الكتاب، ولم يُحفظ شيء. أعد المحاولة لاحقًا.');
    }
    const clean = data ? cleanHadithList(data.hadiths) : null;
    if (!clean) {
      // Empty/invalid responses are never cached as a loaded book.
      throw new Error('وصل هذا الكتاب فارغًا أو غير صالح من المصدر، ولم يُحفظ شيء. أعد المحاولة لاحقًا.');
    }
    try {
      await idbSet(key, clean);
      return { items: clean, saved: true, saveError: null };
    } catch (e) {
      return { items: clean, saved: false, saveError: e };
    }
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
        '<div id="hadith-book-info" class="mut" style="margin-top:8px;font-size:0.86rem"></div>' +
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

    const infoEl = document.getElementById('hadith-book-info');
    if (infoEl) {
      const cur = books.find(function (b) { return b.id === Number(S.hadithBook); });
      infoEl.textContent = cur ? bookRangeLabel(cur) : '';
    }
    sel.innerHTML = books.map(function (b) {
      const key = ed + ':' + b.id;
      const hasOffline = !!(offlineData && offlineData.sections && cleanHadithList(offlineData.sections[key]));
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
      const loaded = await loadSection(ed, bookId);
      if (myGen !== loadGen) return;
      if (window.NoorApp && window.NoorApp.getRouteGen && window.NoorApp.getRouteGen() !== routeGen) return;
      const items = loaded.items;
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
      if (!loaded.saved) {
        // Readable now, but NOT stored: say so instead of implying
        // offline availability (usually a full storage quota).
        const warn = document.createElement('div');
        warn.className = 'card';
        warn.textContent = '⚠️ عُرض هذا الكتاب من الإنترنت، لكن تعذّر حفظه على الجهاز (المساحة ممتلئة غالبًا)، فقد لا يكون متاحًا دون إنترنت. حرّر مساحة ثم أعد فتحه.';
        out.insertBefore(warn, out.firstChild);
      }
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
    const tidyText = window.NoorSearch.tidyPunct(h.text);
    const bodyHtml = window.NoorSearch.wrapSalla(query ? highlightArabic(tidyText, query) : escapeHtml(tidyText));
    return (
      '<article class="card">' +
        '<div style="font-size:1.05rem;line-height:1.95">' + bodyHtml + '</div>' +
        '<div class="mut" style="margin-top:8px">' +
          escapeHtml(h.sourceAr) + ' · ' + escapeHtml(h.bookAr) + ' · حديث رقم ' + N(escapeHtml(formatHadithNumber(h.hadithnumber))) + '<br>' +
          'الدرجة: ' + escapeHtml(formatGrade(h)) +
        '</div>' +
        '<div class="actions-row">' +
          '<button class="btn btn-outline ' + (fav ? 'active' : '') + '" type="button" aria-pressed="' + fav + '" onclick="NoorHadith.toggleFav(\'' + safeKey + '\',this)">' + (fav ? window.NoorApp.icon('starFilled', 16) + ' محفوظ' : window.NoorApp.icon('star', 16) + ' مفضلة') + '</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorHadith.copyByKey(\'' + safeKey + '\')">' + window.NoorApp.icon('copy', 16) + ' نسخ</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorHadith.shareCardByKey(\'' + safeKey + '\',this)">' + window.NoorApp.icon('image', 16) + ' صورة</button>' +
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
    const numLabel = formatHadithNumber(num) +
      (Number.isFinite(Number(num)) && !Number.isInteger(Number(num)) ? ' (رقمه في المصدر ' + num + ')' : '');
    window.NoorApp.copyText(window.NoorSearch.tidyPunct(item.text) + '\n[' + item.sourceAr + ' - حديث رقم ' + numLabel + ']');
  }

  function shareCardByKey(key, btnEl) {
    const item = currentList.find(function (h) { return h.ed + ':' + h.hadithnumber === key; }) ||
      window.NoorApp.S.fav.h.find(function (x) { return typeof x === 'object' && x.k === key; });
    if (!item || !window.NoorShareCard) return;
    const num = item.hadithnumber !== undefined && item.hadithnumber !== null ? item.hadithnumber : item.num;
    window.NoorShareCard.open({
      kindLabel: 'حديث نبوي',
      text: window.NoorSearch.tidyPunct(item.text),
      attribution: item.sourceAr + (item.bookAr ? ' · ' + item.bookAr : '') +
        ' · حديث رقم ' + window.NoorApp.N(formatHadithNumber(num)),
      fileName: 'noor-hadith-' + String(key).replace(/[^a-zA-Z0-9-]/g, '-') + '.png'
    }, btnEl);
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
          (obj.text ? '<div style="line-height:1.95">' + window.NoorSearch.displayHtml(obj.text) + '</div>' : '') +
          '<div class="mut" style="margin-top:6px">' + escapeHtml(obj.sourceAr) + (obj.bookAr ? ' · ' + escapeHtml(obj.bookAr) : '') + ' · حديث رقم ' + escapeHtml(N(formatHadithNumber(obj.num))) + '</div>' +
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
      const items = cleanHadithList(offSections[key]);
      if (items) sources.set(key, items);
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
    Object.keys(offSections).forEach(function (k) { if (cleanHadithList(offSections[k])) have.add(k); });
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
    dlController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const failures = [];
    try {
      const results = await Promise.all([loadMeta(), loadOfflineBundle(), idbAllEntries()]);
      const meta = results[0] || {};
      const off = results[1] || {};
      const idbEntries = results[2] || [];
      const have = new Set();
      Object.keys(off.sections || {}).forEach(function (k) { if (cleanHadithList(off.sections[k])) have.add(k); });
      idbEntries.forEach(function (e) { have.add(e.key); });

      const edMeta = meta[ed];
      const books = edMeta && edMeta.books ? edMeta.books : [];
      const missing = books.filter(function (b) { return !have.has(ed + ':' + b.id); });
      const total = missing.length;
      let done = 0;
      const report = function (currentBook) {
        if (typeof onProgress === 'function') {
          onProgress({
            ed: ed, done: done, total: total,
            failed: failures.length, failures: failures.slice(),
            currentBook: currentBook || null
          });
        }
      };
      report(null);

      const batchSize = 3;
      for (let i = 0; i < missing.length; i += batchSize) {
        if (dlAborted) break;
        const batch = missing.slice(i, i + batchSize);
        // Per-book failure is recorded and reported; it neither sinks
        // the whole batch nor disappears silently. Only books whose
        // IndexedDB write committed count as done.
        await Promise.all(batch.map(async function (b) {
          if (dlAborted) return;
          try {
            const loaded = await loadSection(ed, b.id, {
              signal: dlController ? dlController.signal : undefined
            });
            if (loaded.saved) {
              done++;
            } else {
              failures.push({
                bookId: b.id, ar: b.ar || '',
                message: 'تعذّر الحفظ على الجهاز (المساحة ممتلئة غالبًا)'
              });
            }
          } catch (e) {
            if (isAbortError(e) || dlAborted) return;
            failures.push({
              bookId: b.id, ar: b.ar || '',
              message: e && e.message ? e.message : 'تعذّر التحميل'
            });
          }
        }));
        report(batch[batch.length - 1]);
      }
      return {
        ok: !dlAborted && failures.length === 0,
        aborted: dlAborted,
        done: done,
        total: total,
        failed: failures.length,
        failures: failures
      };
    } finally {
      dlActive = false;
      dlController = null;
    }
  }

  function cancelDownload() {
    dlAborted = true;
    // Actually cancel in-flight requests, not just future batches.
    if (dlController) {
      try { dlController.abort(); } catch (e) {}
    }
  }

  // Deletes downloaded hadith books from BOTH stores that can resurrect
  // them: IndexedDB and the service worker's dynamic cache (jsDelivr
  // responses). Tafsir entries in the same dynamic cache are untouched.
  // Errors propagate; partial failure is reported, never faked as done.
  async function clearHadithCache() {
    cancelDownload();
    // Let an aborted download settle first, so an in-flight write
    // cannot resurrect a book right after the clear.
    for (let i = 0; i < 50 && dlActive; i++) {
      await new Promise(function (r) { setTimeout(r, 100); });
    }
    const errors = [];
    let idbCleared = false;
    let swDeleted = 0;
    try {
      const db = await openDb();
      await new Promise(function (resolve, reject) {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error || new Error('IndexedDB clear failed')); };
        tx.onabort = function () { reject(tx.error || new Error('IndexedDB clear aborted')); };
      });
      idbCleared = true;
      cachedKeys.clear();
    } catch (e) {
      errors.push(e);
    }
    try {
      if (typeof caches !== 'undefined') {
        const names = await caches.keys();
        for (let i = 0; i < names.length; i++) {
          const cache = await caches.open(names[i]);
          const reqs = await cache.keys();
          for (let j = 0; j < reqs.length; j++) {
            const url = reqs[j].url || '';
            if (url.indexOf('/fawazahmed0/hadith-api@') !== -1) {
              if (await cache.delete(reqs[j])) swDeleted++;
            }
          }
        }
      }
    } catch (e) {
      errors.push(e);
    }
    if (errors.length) {
      throw new Error('تعذّر مسح كتب الحديث بالكامل' +
        (idbCleared ? ' (مُسحت من قاعدة البيانات المحلية، وبقيت نسخ ذاكرة المتصفح)' : '') +
        ' — أعد المحاولة.');
    }
    return { idbCleared: idbCleared, swDeleted: swDeleted };
  }

  window.NoorHadith = {
    loadMeta: loadMeta,
    loadOfflineBundle: loadOfflineBundle,
    getDailyHadith: getDailyHadith,
    formatHadithNumber: formatHadithNumber,
    bookRangeLabel: bookRangeLabel,
    renderHadith: renderHadith,
    onEditionChange: onEditionChange,
    onBookChange: onBookChange,
    filterCurrent: filterCurrent,
    toggleFav: toggleFav,
    copyByKey: copyByKey,
    shareCardByKey: shareCardByKey,
    renderFavorites: renderFavorites,
    searchCachedHadiths: searchCachedHadiths,
    getOfflineStats: getOfflineStats,
    downloadEditionOffline: downloadEditionOffline,
    cancelDownload: cancelDownload,
    clearHadithCache: clearHadithCache
  };
})();

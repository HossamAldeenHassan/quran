(() => {
  'use strict';

  let adhkarData = null;
  let namesData = null;

  async function loadAdhkar() {
    if (adhkarData) return adhkarData;
    const res = await fetch('./data/adhkar.json');
    if (!res.ok) throw new Error('تعذّر تحميل بيانات الأذكار المحلية.');
    adhkarData = await res.json();
    return adhkarData;
  }

  async function loadNames() {
    if (namesData) return namesData;
    const res = await fetch('./data/names.json');
    if (!res.ok) throw new Error('تعذّر تحميل أسماء الله الحسنى المحلية.');
    namesData = await res.json();
    return namesData;
  }

  function getDailyDhikr(dayIdx) {
    if (!adhkarData) return null;
    const all = [];
    for (let i = 0; i < adhkarData.length; i++) {
      const c = adhkarData[i];
      for (let j = 0; j < c.array.length; j++) {
        all.push({ category: c.category, text: c.array[j].text, id: c.id });
      }
    }
    return all.length ? all[Math.abs(dayIdx) % all.length] : null;
  }

  function todayKey() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
    } catch (e) {
      const d = new Date();
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
  }

  function getCountsMap() {
    const S = window.NoorApp.S;
    const today = todayKey();
    if (!S.dcnt || S.dcnt.d !== today) {
      S.dcnt = { d: today, v: {} };
      window.NoorApp.sv();
    }
    return S.dcnt.v;
  }

  const DUAS_RX = /دعاء|الدعاء|أدعية|الاستغفار|التوبة|الكرب|الهم|المريض|الميت|القنوت|الاستخارة|الحاجة|الرزق|الدين|السفر|الركوب|الطعام|المطر|الريح|الرعد/;
  const FOCUS_RING_CIRC = 339.29;
  const dhikrCtx = { catId: 1, mode: 'adhkar', idx: 0 };

  function getTimeAdhkarProgress() {
    const data = Array.isArray(adhkarData) ? adhkarData : [];
    const cat = data.find(function (c) { return c.id === 1; }) || data[0] || null;
    const counts = getCountsMap();
    let hour = 12;
    try { hour = new Date().getHours(); } catch (e) {}
    const label = hour < 15 ? 'أذكار الصباح' : 'أذكار المساء';
    const arr = cat && Array.isArray(cat.array) ? cat.array : [];
    let done = 0;
    for (let i = 0; i < arr.length; i++) {
      const item = arr[i];
      const req = Number(item.count) || 1;
      if ((counts[(cat ? cat.id : 1) + '_' + item.id] || 0) >= req) done++;
    }
    const total = arr.length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    return { catId: cat ? cat.id : 1, label: label, done: done, total: total, pct: pct };
  }

  async function renderAdhkar(selectedCatId) {
    return renderDhikrView('الأذكار اليومية', 'adhkar', selectedCatId);
  }

  async function renderDuas(selectedCatId) {
    return renderDhikrView('الأدعية المأثورة', 'duas', selectedCatId);
  }

  async function renderDhikrView(title, mode, selectedCatId) {
    const app = document.getElementById('app');
    const gen = window.NoorApp && window.NoorApp.getRouteGen ? window.NoorApp.getRouteGen() : 0;
    app.innerHTML = '<h1 class="page-title">' + title + '</h1><div class="card mut">جاري التحميل…</div>';
    try {
      const data = await loadAdhkar();
      if (window.NoorApp && window.NoorApp.getRouteGen && window.NoorApp.getRouteGen() !== gen) return;
      const list = mode === 'adhkar' ? data : data.filter(function (c) { return DUAS_RX.test(c.category); });
      const defaultCatId = Number(selectedCatId) || (list[0] ? list[0].id : 1);
      const view = window.NoorApp.S.dhikrView === 'list' ? 'list' : 'focus';
      dhikrCtx.mode = mode;

      app.innerHTML =
        '<h1 class="page-title">' + title + '</h1>' +
        (mode === 'adhkar' && window.NoorReminders ? window.NoorReminders.renderQuickBanner() : '') +
        '<div class="card">' +
          '<div class="row">' +
            '<select id="dhikr-cat" aria-label="اختر باب الأذكار" style="flex:1;min-width:200px" onchange="NoorAdhkar.renderCategory(+this.value)">' +
              list.map(function (c) {
                return '<option value="' + c.id + '" ' + (c.id === defaultCatId ? 'selected' : '') + '>' + window.NoorSearch.escapeHtml(c.category) + '</option>';
              }).join('') +
            '</select>' +
            '<input id="dhikr-q" type="search" placeholder="ابحث في الأذكار (بدون تشكيل)…" style="flex:1;min-width:180px" oninput="NoorAdhkar.searchInline(this.value)">' +
          '</div>' +
          '<div class="dhikr-toolbar">' +
            '<div class="seg-group" role="group" aria-label="طريقة عرض الأذكار">' +
              '<button id="dhikr-v-focus" class="seg-pill' + (view === 'focus' ? ' active' : '') + '" type="button" onclick="NoorAdhkar.setViewMode(\'focus\')">مركّز</button>' +
              '<button id="dhikr-v-list" class="seg-pill' + (view === 'list' ? ' active' : '') + '" type="button" onclick="NoorAdhkar.setViewMode(\'list\')">قائمة</button>' +
            '</div>' +
            '<div class="seg-group" role="group" aria-label="حجم خط الذكر">' +
              '<button class="seg-pill" type="button" aria-label="تصغير خط الذكر" onclick="NoorAdhkar.zoomDhikr(-2)">أ-</button>' +
              '<button class="seg-pill" type="button" aria-label="تكبير خط الذكر" onclick="NoorAdhkar.zoomDhikr(2)">أ+</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div id="dhikr-out"></div>';
      renderCategory(defaultCatId, false);
    } catch (e) {
      app.innerHTML = '<div class="card">⚠️ ' + window.NoorSearch.escapeHtml(e.message) + '</div>';
    }
  }

  const MINI_CIRC = 62.83;

  function miniRingSvg(cur, max) {
    const pct = max > 0 ? Math.min(cur, max) / max : 0;
    const off = (MINI_CIRC * (1 - pct)).toFixed(2);
    return '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(-90deg);flex:0 0 auto">' +
      '<circle cx="12" cy="12" r="10" fill="none" stroke="var(--border-strong)" stroke-width="2.5"></circle>' +
      '<circle cx="12" cy="12" r="10" fill="none" stroke="var(--gold)" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="' + MINI_CIRC + '" stroke-dashoffset="' + off + '"></circle>' +
    '</svg>';
  }

  function focusRingOffset(cur, max) {
    const pct = max > 0 ? Math.min(cur, max) / max : 0;
    return (FOCUS_RING_CIRC * (1 - pct)).toFixed(2);
  }

  function renderBeads(cur, max) {
    const shown = 9;
    const filled = max > 0 ? Math.round((Math.min(cur, max) / max) * shown) : 0;
    let out = '<span class="bead-row" aria-hidden="true">';
    for (let i = 0; i < shown; i++) out += '<i class="b' + (i < filled ? ' on' : '') + '"></i>';
    out += '</span>';
    return out;
  }

  function setViewMode(mode) {
    const S = window.NoorApp.S;
    S.dhikrView = mode === 'list' ? 'list' : 'focus';
    window.NoorApp.sv();
    const fBtn = document.getElementById('dhikr-v-focus');
    const lBtn = document.getElementById('dhikr-v-list');
    if (fBtn) fBtn.classList.toggle('active', S.dhikrView === 'focus');
    if (lBtn) lBtn.classList.toggle('active', S.dhikrView === 'list');
    renderCategory(dhikrCtx.catId, true);
  }

  function zoomDhikr(delta) {
    const cur = Number(window.NoorApp.S.dfs) || 20;
    if (window.NoorApp.setDhikrFontSize) window.NoorApp.setDhikrFontSize(cur + delta);
  }

  function stepFocus(delta) {
    if (!adhkarData) return;
    const cat = adhkarData.find(function (c) { return c.id === dhikrCtx.catId; }) || adhkarData[0];
    if (!cat || !cat.array.length) return;
    const nextIdx = dhikrCtx.idx + delta;
    if (nextIdx < 0 || nextIdx >= cat.array.length) return;
    dhikrCtx.idx = nextIdx;
    renderCategory(cat.id, true);
  }

  function goFocus(idx) {
    dhikrCtx.idx = Number(idx) || 0;
    renderCategory(dhikrCtx.catId, true);
  }

  function bindFocusSwipe() {
    const card = document.getElementById('dhikr-focus-card');
    if (!card) return;
    let sx = null;
    let sy = null;
    card.addEventListener('touchstart', function (e) {
      if (!e.changedTouches || !e.changedTouches.length) return;
      sx = e.changedTouches[0].clientX;
      sy = e.changedTouches[0].clientY;
    }, { passive: true });
    card.addEventListener('touchend', function (e) {
      if (sx === null || !e.changedTouches || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      sx = null;
      sy = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (dx < 0) stepFocus(1);
        else stepFocus(-1);
      }
    }, { passive: true });
  }

  function renderCategory(catId, keepIdx) {
    const out = document.getElementById('dhikr-out');
    if (!out || !adhkarData) return;
    const cat = adhkarData.find(function (c) { return c.id === catId; }) || adhkarData[0];
    if (!cat) return;
    dhikrCtx.catId = cat.id;
    const arr = cat.array || [];
    if (!keepIdx) dhikrCtx.idx = 0;
    if (dhikrCtx.idx < 0) dhikrCtx.idx = 0;
    if (dhikrCtx.idx >= arr.length) dhikrCtx.idx = Math.max(0, arr.length - 1);

    const counts = getCountsMap();
    const N = window.NoorApp.N;
    const ic = window.NoorApp.icon;
    const escapeHtml = window.NoorSearch.escapeHtml;
    const view = window.NoorApp.S.dhikrView === 'list' ? 'list' : 'focus';

    let doneTotal = 0;
    for (let i = 0; i < arr.length; i++) {
      const it = arr[i];
      if ((counts[cat.id + '_' + it.id] || 0) >= (Number(it.count) || 1)) doneTotal++;
    }
    const barPct = arr.length ? Math.round((doneTotal / arr.length) * 100) : 0;

    const dotsHtml = (view === 'focus' && arr.length > 1 && arr.length <= 40)
      ? '<div class="dhikr-dots" role="tablist" aria-label="التنقل بين الأذكار">' +
          arr.map(function (it, idx) {
            const isItemDone = (counts[cat.id + '_' + it.id] || 0) >= (Number(it.count) || 1);
            return '<button type="button" class="dhikr-dot' + (isItemDone ? ' done' : '') + (idx === dhikrCtx.idx ? ' cur' : '') + '" data-didx="' + idx + '" aria-label="الذكر ' + N(idx + 1) + '" onclick="NoorAdhkar.goFocus(' + idx + ')"></button>';
          }).join('') +
        '</div>'
      : '';

    const progCard = arr.length
      ? '<div class="card dhikr-prog-card">' +
          '<div class="dhikr-prog-head">' +
            '<span>' + (view === 'focus' ? 'الذكر ' + N(dhikrCtx.idx + 1) + ' من ' + N(arr.length) : N(arr.length) + ' ذكرًا في الباب') + '</span>' +
            '<span class="mut" id="dhikr-prog-done">المنجز اليوم: ' + N(doneTotal) + '/' + N(arr.length) + '</span>' +
          '</div>' +
          '<div class="dhikr-prog-bar"><i id="dhikr-prog-fill" style="width:' + barPct + '%"></i></div>' +
          dotsHtml +
        '</div>'
      : '';

    let mainHtml = '';
    if (view === 'focus' && arr.length) {
      const item = arr[dhikrCtx.idx];
      const k = cat.id + '_' + item.id;
      const cur = counts[k] || 0;
      const max = Number(item.count) || 1;
      const done = cur >= max;
      const hasPrev = dhikrCtx.idx > 0;
      const hasNext = dhikrCtx.idx < arr.length - 1;
      mainHtml =
        '<article class="card dhikr-focus-card" id="dhikr-focus-card">' +
          '<div class="dhikr-focus-txt">' + escapeHtml(item.text) + '</div>' +
          '<div class="mut">التكرار المطلوب: ' + N(max) + ' · حصن المسلم</div>' +
          '<div class="dhikr-ring-wrap">' +
            '<button class="dhikr-ring-btn' + (done ? ' done' : '') + '" id="dc-ring-' + k + '" type="button" aria-label="عدّاد الذكر ' + N(cur) + ' من ' + N(max) + '" onclick="NoorAdhkar.incDhikr(\'' + k + '\',' + max + ')">' +
              '<svg class="dhikr-ring-svg" viewBox="0 0 126 126" aria-hidden="true">' +
                '<circle class="dhikr-ring-bg" cx="63" cy="63" r="54"></circle>' +
                '<circle class="dhikr-ring-fg" id="dc-ring-fg-' + k + '" cx="63" cy="63" r="54" stroke-dasharray="' + FOCUS_RING_CIRC + '" stroke-dashoffset="' + focusRingOffset(cur, max) + '"></circle>' +
              '</svg>' +
              '<span class="dhikr-ring-lbl"><b id="dc-ring-num-' + k + '">' + N(cur) + '</b><small>/ ' + N(max) + '</small></span>' +
            '</button>' +
          '</div>' +
          '<div class="dhikr-swipe-hint">اضغط على الحلقة للعدّ · اسحب يمينًا أو يسارًا للتنقل</div>' +
          '<div class="dhikr-focus-nav">' +
            '<button class="btn btn-outline dhikr-nav-btn" type="button" ' + (hasPrev ? '' : 'disabled ') + 'onclick="NoorAdhkar.stepFocus(-1)">السابق</button>' +
            '<div class="actions-row" style="margin-top:0;justify-content:center">' +
              '<button class="btn btn-outline" type="button" aria-label="إعادة عدّاد الذكر" onclick="NoorAdhkar.resetDhikr(\'' + k + '\',' + max + ')">' + ic('refresh', 16) + '</button>' +
              '<button class="btn btn-outline" type="button" aria-label="نسخ الذكر" onclick="NoorAdhkar.copyDhikr(' + cat.id + ',' + item.id + ')">' + ic('copy', 16) + '</button>' +
              '<button class="btn btn-outline" type="button" aria-label="مشاركة الذكر" onclick="NoorAdhkar.shareDhikr(' + cat.id + ',' + item.id + ')">' + ic('share', 16) + '</button>' +
            '</div>' +
            '<button class="btn dhikr-nav-btn" type="button" ' + (hasNext ? '' : 'disabled ') + 'onclick="NoorAdhkar.stepFocus(1)">التالي</button>' +
          '</div>' +
        '</article>';
    } else {
      mainHtml = arr.map(function (item) {
        const k = cat.id + '_' + item.id;
        const cur = counts[k] || 0;
        const max = Number(item.count) || 1;
        const done = cur >= max;
        return (
          '<article class="card">' +
            '<div class="dhikr-focus-txt" style="margin:0">' + escapeHtml(item.text) + '</div>' +
            '<div class="mut" style="margin-top:6px">التكرار المطلوب: ' + N(max) + ' · المصدر: حصن المسلم (الشيخ سعيد بن علي بن وهف القحطاني)</div>' +
            '<div class="actions-row">' +
              '<button class="dhikr-btn' + (done ? ' done' : '') + '" type="button" id="dc-' + k + '" onclick="NoorAdhkar.incDhikr(\'' + k + '\',' + max + ')">' +
                renderBeads(cur, max) +
                '<span class="dhikr-cnt">' + miniRingSvg(cur, max) + (done ? ic('check', 15) + ' ' : '') + '<b>' + N(cur) + '</b> / ' + N(max) + '</span>' +
              '</button>' +
              '<button class="btn btn-outline" type="button" onclick="NoorAdhkar.resetDhikr(\'' + k + '\',' + max + ')">' + ic('refresh', 16) + ' إعادة</button>' +
              '<button class="btn btn-outline" type="button" onclick="NoorAdhkar.copyDhikr(' + cat.id + ',' + item.id + ')">' + ic('copy', 16) + ' نسخ</button>' +
              '<button class="btn btn-outline" type="button" onclick="NoorAdhkar.shareDhikr(' + cat.id + ',' + item.id + ')">' + ic('share', 16) + ' مشاركة</button>' +
            '</div>' +
          '</article>'
        );
      }).join('');
    }

    const fnHtml = Array.isArray(cat.footnotes) && cat.footnotes.length
      ? '<details class="card"><summary style="cursor:pointer;font-weight:700">تخريج أحاديث الباب من حصن المسلم (' + N(cat.footnotes.length) + ')</summary><ul style="margin:8px 0 0;padding-right:18px">' +
          cat.footnotes.map(function (f) { return '<li class="mut" style="margin:4px 0">' + escapeHtml(f) + '</li>'; }).join('') +
        '</ul></details>'
      : '';

    out.innerHTML = progCard + mainHtml + fnHtml;
    if (view === 'focus') bindFocusSwipe();
  }

  function searchInline(query) {
    const q = query.trim();
    if (!q) {
      const sel = document.getElementById('dhikr-cat');
      return renderCategory((sel && Number(sel.value)) || 1);
    }
    const out = document.getElementById('dhikr-out');
    const qNorm = window.NoorSearch.normalizeArabic(q);
    const hits = [];
    const list = adhkarData || [];
    for (let i = 0; i < list.length; i++) {
      const cat = list[i];
      for (let j = 0; j < cat.array.length; j++) {
        const item = cat.array[j];
        if (window.NoorSearch.normalizeArabic(item.text).includes(qNorm) || window.NoorSearch.normalizeArabic(cat.category).includes(qNorm)) {
          hits.push({ cat: cat, item: item });
          if (hits.length >= 30) break;
        }
      }
      if (hits.length >= 30) break;
    }
    const N = window.NoorApp.N;
    const escapeHtml = window.NoorSearch.escapeHtml;
    const highlightArabic = window.NoorSearch.highlightArabic;
    out.innerHTML = hits.length
      ? hits.map(function (h) {
          return (
            '<div class="card">' +
              '<div style="font-size:1.1rem;line-height:1.95">' + highlightArabic(h.item.text, q) + '</div>' +
              '<div class="mut" style="margin-top:6px">' + escapeHtml(h.cat.category) + ' · التكرار: ' + N(h.item.count) + '</div>' +
            '</div>'
          );
        }).join('')
      : '<div class="card mut">لا توجد أذكار مطابقة.</div>';
  }

  function syncCategoryProgressUI() {
    if (!adhkarData) return;
    const cat = adhkarData.find(function (c) { return c.id === dhikrCtx.catId; });
    if (!cat || !cat.array) return;
    const counts = getCountsMap();
    const N = window.NoorApp.N;
    let doneTotal = 0;
    const dots = document.querySelectorAll('.dhikr-dot[data-didx]');
    for (let i = 0; i < cat.array.length; i++) {
      const it = cat.array[i];
      const isDone = (counts[cat.id + '_' + it.id] || 0) >= (Number(it.count) || 1);
      if (isDone) doneTotal++;
      if (dots[i]) dots[i].classList.toggle('done', isDone);
    }
    const doneEl = document.getElementById('dhikr-prog-done');
    if (doneEl) doneEl.textContent = 'المنجز اليوم: ' + N(doneTotal) + '/' + N(cat.array.length);
    const fillEl = document.getElementById('dhikr-prog-fill');
    if (fillEl) fillEl.style.width = (cat.array.length ? Math.round((doneTotal / cat.array.length) * 100) : 0) + '%';
  }

  function updateDhikrButtonUI(key, cur, max) {
    const N = window.NoorApp.N;
    const ic = window.NoorApp.icon;
    const done = cur >= max;
    const ringBtn = document.getElementById('dc-ring-' + key);
    if (ringBtn) {
      ringBtn.classList.toggle('done', done);
      ringBtn.setAttribute('aria-label', 'عدّاد الذكر ' + N(cur) + ' من ' + N(max));
      const fg = document.getElementById('dc-ring-fg-' + key);
      if (fg) fg.style.strokeDashoffset = focusRingOffset(cur, max);
      const numEl = document.getElementById('dc-ring-num-' + key);
      if (numEl) numEl.textContent = N(cur);
    }
    const btn = document.getElementById('dc-' + key);
    if (btn) {
      btn.classList.toggle('done', done);
      btn.innerHTML = renderBeads(cur, max) + '<span class="dhikr-cnt">' + miniRingSvg(cur, max) + (done ? ic('check', 15) + ' ' : '') + '<b>' + N(cur) + '</b> / ' + N(max) + '</span>';
    }
    syncCategoryProgressUI();
  }

  function incDhikr(key, max) {
    const counts = getCountsMap();
    const cur = counts[key] || 0;
    const next = Math.min(cur + 1, max);
    counts[key] = next;
    window.NoorApp.sv();
    updateDhikrButtonUI(key, next, max);
    if (next === max && cur < max) {
      window.NoorApp.vibrate([50, 40, 70]);
      window.NoorApp.toast('تقبّل الله منك ✓');
    } else {
      window.NoorApp.vibrate(15);
    }
  }

  function resetDhikr(key, max) {
    const counts = getCountsMap();
    counts[key] = 0;
    window.NoorApp.sv();
    updateDhikrButtonUI(key, 0, max);
  }

  function findDhikr(catId, itemId) {
    if (!adhkarData) return null;
    const cat = adhkarData.find(function (c) { return c.id === catId; });
    return cat ? cat.array.find(function (x) { return x.id === itemId; }) : null;
  }

  function copyDhikr(catId, itemId) {
    const item = findDhikr(catId, itemId);
    if (item) window.NoorApp.copyText(item.text);
  }

  function shareDhikr(catId, itemId) {
    const item = findDhikr(catId, itemId);
    if (item) window.NoorApp.shareText(item.text, 'ذكر من حصن المسلم');
  }

  const TASBEEH_PHRASES = [
    'سبحان الله',
    'الحمد لله',
    'لا إله إلا الله',
    'الله أكبر',
    'أستغفر الله العظيم',
    'لا حول ولا قوة إلا بالله',
    'سبحان الله وبحمده',
    'اللهم صلّ وسلم على نبينا محمد'
  ];

  const TASBEEH_CIRC = 622.04;

  function tasbeehDashOffset(count, target) {
    const t = Number(target) || 33;
    const mod = count > 0 && count % t === 0 ? t : count % t;
    const pct = mod / t;
    return (TASBEEH_CIRC * (1 - pct)).toFixed(2);
  }

  function misbahaSvg(count, target) {
    const NB = 33, CX = 130, CY = 130, R = 112;
    const prog = target ? ((count % target) / target) : (Math.min(count, NB) / NB);
    const filled = Math.round(prog * NB);
    let out = '<circle class="tsb-ring-bg" cx="' + CX + '" cy="' + CY + '" r="99"/>' +
      '<circle id="tsb-ring-fg" class="tsb-ring-fg" cx="' + CX + '" cy="' + CY + '" r="99" stroke-dasharray="' + TASBEEH_CIRC + '" stroke-dashoffset="' + tasbeehDashOffset(count, target) + '"/>' +
      '<circle class="mb-string" cx="' + CX + '" cy="' + CY + '" r="' + R + '"/>';
    /* الحبّة الكبيرة (الإمام) في الأسفل */
    const iy = (CY + R).toFixed(1);
    out += '<circle class="mb-imam' + (filled >= NB ? ' on' : '') + '" cx="' + CX + '" cy="' + iy + '" r="12"/>';
    /* ٣٣ حبّة موزّعة من بعد الإمام وصولًا إليه */
    const GAP = 9;
    const span = 360 - GAP * 2;
    for (let i = 0; i < NB; i++) {
      const a = (90 + GAP + i * (span / (NB - 1))) * Math.PI / 180;
      const x = (CX + R * Math.cos(a)).toFixed(1);
      const y = (CY + R * Math.sin(a)).toFixed(1);
      const on = i < filled ? ' on' : '';
      out += '<circle class="mb-bead' + on + '" cx="' + x + '" cy="' + y + '" r="7"/>';
    }
    return out;
  }

  function paintBeads(svgEl, count, target) {
    if (!svgEl) return;
    const NB = 33;
    const prog = target ? ((count % target) / target) : (Math.min(count, NB) / NB);
    const filled = Math.round(prog * NB);
    svgEl.querySelectorAll('.mb-bead').forEach(function (b, i) {
      b.classList.toggle('on', i < filled);
    });
    const imam = svgEl.querySelector('.mb-imam');
    if (imam) imam.classList.toggle('on', filled >= NB);
    const fg = svgEl.querySelector('#tsb-ring-fg');
    if (fg) fg.style.strokeDashoffset = tasbeehDashOffset(count, target);
  }

  function renderTasbeeh() {
    const app = document.getElementById('app');
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    if (!S.cur) S.cur = TASBEEH_PHRASES[0];
    if (!S.tsb) S.tsb = {};
    if (S.tsbTarget === undefined || S.tsbTarget === null) S.tsbTarget = 33;
    const count = S.tsb[S.cur] || 0;
    const total = Object.values(S.tsb).reduce(function (a, b) { return a + b; }, 0);

    app.innerHTML =
      '<h1 class="page-title">المسبحة الإلكترونية</h1>' +
      '<div class="card" style="text-align:center">' +
        '<div class="row" style="justify-content:center">' +
          '<select aria-label="اختر الذكر" onchange="NoorApp.S.cur=this.value;NoorApp.sv();NoorAdhkar.renderTasbeeh()">' +
            TASBEEH_PHRASES.map(function (p) { return '<option ' + (p === S.cur ? 'selected' : '') + '>' + p + '</option>'; }).join('') +
          '</select>' +
          '<select aria-label="الهدف" onchange="NoorApp.S.tsbTarget=+this.value;NoorApp.sv();NoorAdhkar.renderTasbeeh()">' +
            [33, 99, 100, 0].map(function (t) {
              return '<option value="' + t + '" ' + (t === S.tsbTarget ? 'selected' : '') + '>' + (t ? 'الهدف: ' + N(t) : 'عدد مفتوح') + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<div class="tsb-dhikr">' + S.cur + '</div>' +
        '<div class="tasbeeh-wrap">' +
          '<svg id="misbaha-svg" class="misbaha" viewBox="0 0 260 260" aria-hidden="true">' + misbahaSvg(count, S.tsbTarget) + '</svg>' +
          '<button class="tasbeeh-btn" id="tasbeeh-tap" type="button" onclick="NoorAdhkar.tapTasbeeh()">' +
            '<span class="tasbeeh-num" dir="ltr"><span id="tasbeeh-val">' + N(count) + '</span>' +
            (S.tsbTarget ? '<small>/ ' + N(S.tsbTarget) + '</small>' : '') + '</span>' +
          '</button>' +
        '</div>' +
        '<div class="actions-row" style="justify-content:center">' +
          '<button class="btn btn-outline" type="button" onclick="NoorApp.S.tsb[NoorApp.S.cur]=0;NoorApp.sv();NoorAdhkar.renderTasbeeh()">' + window.NoorApp.icon('refresh', 18) + ' تصفير الذكر</button>' +
        '</div>' +
        '<p class="mut" id="tasbeeh-total">إجمالي التسبيحات: ' + N(total) + '</p>' +
      '</div>';
  }

  function tapTasbeeh() {
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    S.tsb[S.cur] = (S.tsb[S.cur] || 0) + 1;
    window.NoorApp.sv();
    const valEl = document.getElementById('tasbeeh-val');
    const totEl = document.getElementById('tasbeeh-total');
    const svgEl = document.getElementById('misbaha-svg');
    if (valEl) valEl.textContent = N(S.tsb[S.cur]);
    if (totEl) totEl.textContent = 'إجمالي التسبيحات: ' + N(Object.values(S.tsb).reduce(function (a, b) { return a + b; }, 0));
    paintBeads(svgEl, S.tsb[S.cur], S.tsbTarget || 33);
    if (S.tsbTarget && S.tsb[S.cur] % S.tsbTarget === 0) {
      window.NoorApp.vibrate([60, 40, 80]);
      window.NoorApp.toast('أتممت ' + N(S.tsb[S.cur]) + ' من «' + S.cur + '»');
    } else {
      window.NoorApp.vibrate(20);
    }
  }

  async function renderNames() {
    const app = document.getElementById('app');
    const gen = window.NoorApp && window.NoorApp.getRouteGen ? window.NoorApp.getRouteGen() : 0;
    app.innerHTML = '<h1 class="page-title">أسماء الله الحسنى</h1><div class="card mut">جاري التحميل…</div>';
    try {
      await loadNames();
      if (window.NoorApp && window.NoorApp.getRouteGen && window.NoorApp.getRouteGen() !== gen) return;
      app.innerHTML =
        '<h1 class="page-title">أسماء الله الحسنى</h1>' +
        '<div class="card row">' +
          '<input id="names-q" type="search" placeholder="ابحث عن اسم أو معنى…" style="flex:1" oninput="NoorAdhkar.filterNames(this.value)">' +
        '</div>' +
        '<div id="name-detail" class="card name-sheet" hidden></div>' +
        '<div id="names-out"></div>' +
        '<div class="mut" style="margin-top:8px">المصدر: شرح أسماء الله الحسنى للشيخ سعيد بن علي بن وهف القحطاني (بيانات محلية دون إنترنت).</div>';
      filterNames('');
    } catch (e) {
      app.innerHTML = '<div class="card">⚠️ ' + window.NoorSearch.escapeHtml(e.message) + '</div>';
    }
  }

  function filterNames(query) {
    const out = document.getElementById('names-out');
    if (!out || !namesData) return;
    const qNorm = window.NoorSearch.normalizeArabic(query);
    const escapeHtml = window.NoorSearch.escapeHtml;

    const filtered = namesData.filter(function (n) {
      return !qNorm ||
        window.NoorSearch.normalizeArabic(n.name).includes(qNorm) ||
        window.NoorSearch.normalizeArabic(n.meaning).includes(qNorm);
    });

    if (!filtered.length) {
      out.innerHTML = '<div class="card mut">لا يوجد اسم مطابق.</div>';
      return;
    }

    out.innerHTML =
      '<div class="names-grid">' +
        filtered.map(function (n) {
          return '<button class="name-tile" type="button" data-id="' + n.id + '" onclick="NoorAdhkar.openName(' + n.id + ')">' +
            '<span class="nt-name">' + escapeHtml(n.name_arabic || n.name) + '</span>' +
          '</button>';
        }).join('') +
      '</div>';
  }

  function openName(id) {
    if (!namesData) return;
    const n = namesData.find(function (x) { return Number(x.id) === Number(id); });
    if (!n) return;
    const escapeHtml = window.NoorSearch.escapeHtml;
    const holder = document.getElementById('name-detail');
    if (!holder) return;
    holder.hidden = false;
    holder.innerHTML =
      '<div class="name-sheet-head">' +
        '<span class="name-sheet-name">' + escapeHtml(n.name_arabic || n.name) + '</span>' +
        '<button class="name-sheet-x" type="button" aria-label="إغلاق" onclick="NoorAdhkar.closeName()">×</button>' +
      '</div>' +
      '<div class="name-sheet-mean">' + escapeHtml(n.meaning) + '</div>' +
      (n.explanation ? '<div class="name-sheet-expl">' + escapeHtml(n.explanation) + '</div>' : '');
    holder.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function closeName() {
    const holder = document.getElementById('name-detail');
    if (holder) { holder.hidden = true; holder.innerHTML = ''; }
  }

  async function renderSeerah() {
    const app = document.getElementById('app');
    let iqra = 'اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ';
    let khuluq = 'وَإِنَّكَ لَعَلَىٰ خُلُقٍ عَظِيمٍ';
    try {
      const q = await window.NoorQuran.loadQuran();
      if (q.surahs[95] && q.surahs[95].ayahs[0]) iqra = q.surahs[95].ayahs[0].text;
      if (q.surahs[67] && q.surahs[67].ayahs[3]) khuluq = q.surahs[67].ayahs[3].text;
    } catch (e) {}

    const events = [
      ['حوالي ٥٧٠م (عام الفيل)', 'مولد النبي محمد ﷺ في مكة المكرمة، وقد تُوفي أبوه عبد الله قبل ولادته.'],
      ['النشأة المباركة', 'كفله جدّه عبد المطلب ثم عمّه أبو طالب، وعُرف بين قومه بالصادق الأمين.'],
      ['حوالي ٥٩٥م', 'زواجه ﷺ من أم المؤمنين خديجة بنت خويلد رضي الله عنها.'],
      ['حوالي ٦١٠م', 'بداية الوحي في غار حراء بنزول أول سورة العلق: <span class="quran-text" translate="no" style="font-size:1.1rem">﴿' + iqra + '﴾</span>.'],
      ['الدعوة والهجرة إلى الحبشة', 'بدأت الدعوة سرًّا ثم جهرًا، وصبر المسلمون على الأذى، وهاجر بعضهم إلى الحبشة.'],
      ['العام العاشر للبعثة', 'عام الحزن بوفاة خديجة رضي الله عنها وعمه أبي طالب، ثم رحلة الطائف، ثم معجزة الإسراء والمعراج.'],
      ['١ هـ / ٦٢٢م', 'الهجرة النبوية إلى المدينة المنورة، وبناء المسجد النبوي، والمؤاخاة بين المهاجرين والأنصار، وكتابة وثيقة المدينة.'],
      ['٢ هـ', 'غزوة بدر الكبرى وتحويل القبلة إلى الكعبة المشرفة وفرض صيام رمضان.'],
      ['٣ هـ – ٥ هـ', 'غزوة أحد (٣ هـ) ثم غزوة الأحزاب/الخندق (٥ هـ).'],
      ['٦ هـ – ٨ هـ', 'صلح الحديبية (٦ هـ) ثم فتح مكة الأعظم (٨ هـ) ودخول الناس في دين الله أفواجًا.'],
      ['٩ هـ – ١٠ هـ', 'غزوة تبوك وعام الوفود (٩ هـ)، ثم حجة الوداع (١٠ هـ) وخطبة الوداع الخالدة.'],
      ['١١ هـ', 'وفاته ﷺ في المدينة المنورة في شهر ربيع الأول عن عمر ٦٣ عامًا.'],
      ['أخلاقه ﷺ', 'سُئلت أم المؤمنين عائشة رضي الله عنها عن خُلُق النبي ﷺ فقالت: «كان خُلُقه القرآن» (رواه مسلم ٧٤٦). وقال تعالى: <span class="quran-text" translate="no" style="font-size:1.1rem">﴿' + khuluq + '﴾</span>.']
    ];

    app.innerHTML =
      '<h1 class="page-title">السيرة النبوية العطرة</h1>' +
      events.map(function (ev) {
        return '<div class="card"><b style="color:var(--accent)">' + ev[0] + '</b><div style="margin-top:4px">' + ev[1] + '</div></div>';
      }).join('') +
      '<div class="mut">ملخص موجز وموثق؛ للتوسع راجع «الرحيق المختوم» و«السيرة النبوية» لابن هشام.</div>';
  }

  const QUIZ_BANK = [
    ['سهل', 'القرآن', 'كم عدد سور القرآن الكريم؟', '١١٤', '١١٠', '١١٢', '١٢٠', 'المصدر: المصحف الشريف، عدد سوره ١١٤ سورة.'],
    ['سهل', 'القرآن', 'ما أطول سورة في القرآن الكريم؟', 'البقرة', 'آل عمران', 'النساء', 'المائدة', 'سورة البقرة (٢٨٦ آية). المصدر: المصحف الشريف.'],
    ['سهل', 'العبادات', 'كم عدد الصلوات المفروضة في اليوم والليلة؟', 'خمس', 'ثلاث', 'أربع', 'ست', 'المصدر: حديث طلحة بن عبيد الله في الأعرابي «خمس صلوات في اليوم والليلة» — البخاري ٤٦، مسلم ١١.'],
    ['سهل', 'العبادات', 'كم عدد أركان الإسلام؟', 'خمسة', 'أربعة', 'ستة', 'سبعة', 'المصدر: حديث ابن عمر «بُني الإسلام على خمس» — البخاري ٨، مسلم ١٦.'],
    ['سهل', 'السيرة', 'في أي مدينة وُلد النبي ﷺ؟', 'مكة المكرمة', 'المدينة المنورة', 'الطائف', 'القدس', 'المصدر: السيرة النبوية لابن هشام.'],
    ['متوسط', 'الأنبياء', 'أي نبي التَقَمَه الحوت؟', 'يونس عليه السلام', 'موسى عليه السلام', 'إبراهيم عليه السلام', 'أيوب عليه السلام', 'المصدر: سورة الصافات، الآيات ١٣٩–١٤٢.'],
    ['متوسط', 'الصحابة', 'من الصحابي الملقّب بالصدّيق؟', 'أبو بكر رضي الله عنه', 'عمر بن الخطاب', 'عثمان بن عفان', 'علي بن أبي طالب', 'المصدر: السيرة النبوية لابن هشام وكتب الطبقات.'],
    ['متوسط', 'القرآن', 'ما السورة التي لا تبدأ بالبسملة؟', 'التوبة', 'الأنفال', 'يونس', 'هود', 'سورة التوبة (رقم ٩) بلا بسملة في أولها في المصحف العثماني.'],
    ['متوسط', 'العبادات', 'كم عدد ركعات صلاة الفجر المفروضة؟', 'ركعتان', 'ثلاث', 'أربع', 'واحدة', 'المصدر: حديث عائشة رضي الله عنها «فُرضت الصلاة ركعتين ركعتين...» — البخاري ٣٥٠، مسلم ٦٨٥.'],
    ['صعب', 'السيرة', 'في أي سنة هجرية كانت حجة الوداع؟', 'العاشرة', 'الثامنة', 'التاسعة', 'الحادية عشرة', 'المصدر: السيرة النبوية لابن هشام وصحيح مسلم.'],
    ['صعب', 'القرآن', 'ما أول ما نزل من القرآن الكريم؟', 'أول سورة العلق', 'أول سورة المدثر', 'سورة الفاتحة', 'أول سورة المزمل', 'المصدر: حديث عائشة في بدء الوحي — البخاري ٣، مسلم ١٦٠.'],
    ['صعب', 'الأنبياء', 'كم نبيًّا ذُكر بالاسم في القرآن الكريم؟', '٢٥', '٢٠', '٣٠', '١٢٤', 'ذكر القرآن الكريم ٢٥ نبيًّا ورسولًا بأسمائهم عند جمهور العلماء.'],
    ['صعب', 'الأحاديث', 'بأي كتاب يبدأ صحيح البخاري؟', 'كتاب بدء الوحي', 'كتاب الإيمان', 'كتاب العلم', 'كتاب الطهارة', 'المصدر: صحيح البخاري، أوله «كتاب بدء الوحي».']
  ];

  let quizState = null;
  function shuffle(arr) {
    return arr.map(function (x) { return [Math.random(), x]; })
      .sort(function (a, b) { return a[0] - b[0]; })
      .map(function (x) { return x[1]; });
  }

  function renderQuiz() {
    const app = document.getElementById('app');
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    app.innerHTML =
      '<h1 class="page-title">اختبر معلوماتك الإسلامية</h1>' +
      '<div class="card">' +
        '<p style="margin-top:0">أعلى نتيجة محفوظة: <b>' + N(S.best || 0) + '</b></p>' +
        '<div class="row">' +
          '<select id="quiz-level" aria-label="مستوى الأسئلة">' +
            '<option value="">كل المستويات</option>' +
            '<option value="سهل">سهل</option>' +
            '<option value="متوسط">متوسط</option>' +
            '<option value="صعب">صعب</option>' +
          '</select>' +
          '<button class="btn" type="button" onclick="NoorAdhkar.startQuiz()">ابدأ الاختبار</button>' +
        '</div>' +
      '</div>' +
      '<div id="quiz-out"></div>';
  }

  function startQuiz() {
    const lvEl = document.getElementById('quiz-level');
    const lv = lvEl ? lvEl.value : '';
    quizState = {
      q: shuffle(QUIZ_BANK.filter(function (x) { return !lv || x[0] === lv; })),
      i: 0,
      p: 0
    };
    nextQuestion();
  }

  function nextQuestion() {
    const out = document.getElementById('quiz-out');
    if (!out || !quizState) return;
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    if (quizState.i >= quizState.q.length) {
      S.best = Math.max(S.best || 0, quizState.p);
      window.NoorApp.sv();
      out.innerHTML =
        '<div class="card hero">' +
          '<h3 style="margin-top:0;color:#f4d97a">انتهى الاختبار! نتيجتك: ' + N(quizState.p) + ' نقطة</h3>' +
          '<div>أعلى نتيجة: ' + N(S.best) + '</div>' +
          '<button class="btn btn-gold" type="button" style="margin-top:12px" onclick="NoorAdhkar.startQuiz()">إعادة الاختبار</button>' +
        '</div>';
      return;
    }
    const x = quizState.q[quizState.i];
    const opts = shuffle(x.slice(3, 7));
    out.innerHTML =
      '<div class="card">' +
        '<div class="mut">' + x[1] + ' · ' + x[0] + ' · سؤال ' + N(quizState.i + 1) + '/' + N(quizState.q.length) + ' · النقاط: ' + N(quizState.p) + '</div>' +
        '<div style="font-size:1.2rem;font-weight:700;margin:10px 0">' + x[2] + '</div>' +
        '<div style="display:grid;gap:8px">' +
          opts.map(function (opt) {
            return '<button class="btn btn-outline" style="width:100%;justify-content:flex-start" data-correct="' + (opt === x[3] ? 1 : 0) + '" onclick="NoorAdhkar.answerQuiz(this)">' + opt + '</button>';
          }).join('') +
        '</div>' +
        '<div id="quiz-ex" style="margin-top:10px"></div>' +
      '</div>';
  }

  function answerQuiz(btn) {
    const x = quizState.q[quizState.i];
    document.querySelectorAll('#quiz-out [data-correct]').forEach(function (el) {
      el.disabled = true;
      if (el.dataset.correct === '1') {
        el.style.background = '#1d6b47';
        el.style.color = '#ffffff';
      } else if (el === btn) {
        el.style.background = '#a22929';
        el.style.color = '#ffffff';
      }
    });
    const ok = btn.dataset.correct === '1';
    const pts = { 'سهل': 1, 'متوسط': 2, 'صعب': 3 };
    if (ok) quizState.p += pts[x[0]] || 1;
    const ic = window.NoorApp.icon;
    document.getElementById('quiz-ex').innerHTML =
      '<p style="font-weight:700">' + (ok ? ic('check', 18) + ' إجابة صحيحة' : ic('x', 18) + ' الإجابة الصحيحة: ' + x[3]) + '</p>' +
      '<p class="mut">' + x[7] + '</p>' +
      '<button class="btn" type="button" onclick="NoorAdhkar.advanceQuiz()">السؤال التالي ←</button>';
  }

  function advanceQuiz() {
    quizState.i++;
    nextQuestion();
  }

  window.NoorAdhkar = {
    loadAdhkar: loadAdhkar,
    loadNames: loadNames,
    getDailyDhikr: getDailyDhikr,
    getTimeAdhkarProgress: getTimeAdhkarProgress,
    renderAdhkar: renderAdhkar,
    renderDuas: renderDuas,
    renderCategory: renderCategory,
    setViewMode: setViewMode,
    zoomDhikr: zoomDhikr,
    stepFocus: stepFocus,
    goFocus: goFocus,
    searchInline: searchInline,
    incDhikr: incDhikr,
    resetDhikr: resetDhikr, openName: openName, closeName: closeName,
    copyDhikr: copyDhikr,
    shareDhikr: shareDhikr,
    renderTasbeeh: renderTasbeeh,
    tapTasbeeh: tapTasbeeh,
    renderNames: renderNames,
    filterNames: filterNames,
    renderSeerah: renderSeerah,
    renderQuiz: renderQuiz,
    startQuiz: startQuiz,
    answerQuiz: answerQuiz,
    advanceQuiz: advanceQuiz
  };
})();

(() => {
  'use strict';
  // إغلاق أخطاء الحفظ + تدريبات الربط (1.9.23) — محلي بالكامل.
  // الغلطة لا تُغلق بإجابة صح فورية في نفس اليوم؛ تحتاج إثباتين
  // صحيحين مؤجلين في يومين مختلفين بعد موعد الاستحقاق.
  const KEY = 'noor-error-closure-v1';
  const LINK_KEY = 'noor-link-drills-v1';
  const LINK_DAILY_CAP = 5;

  function dayKey(d) {
    const x = d ? new Date(d) : new Date();
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(x);
    } catch (e) {
      return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') +
        '-' + String(x.getDate()).padStart(2, '0');
    }
  }
  function shiftDay(key, delta) {
    const p = String(key).split('-').map(Number);
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + delta));
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') +
      '-' + String(d.getUTCDate()).padStart(2, '0');
  }
  function read(key, fallback) {
    try {
      const raw = window.localStorage && window.localStorage.getItem(key);
      const v = raw ? JSON.parse(raw) : null;
      return v && typeof v === 'object' ? v : fallback;
    } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { if (window.localStorage) window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function store() {
    const s = read(KEY, { items: {} });
    if (!s.items || typeof s.items !== 'object') s.items = {};
    return s;
  }
  function itemKey(surah, ayah) { return Number(surah) + ':' + Number(ayah); }

  // تسجيل غلطة (أو إعادة فتحها): الإثباتات تصفر، والاستحقاق غدًا
  // حتى لا تُحسب إعادة المحاولة الفورية إغلاقًا.
  function noteMistakes(items, today) {
    const day = today || dayKey();
    const s = store();
    (items || []).forEach(it => {
      if (!it || !it.surah || !it.ayah) return;
      const k = itemKey(it.surah, it.ayah);
      const prev = s.items[k] || {};
      s.items[k] = {
        surah: Number(it.surah), ayah: Number(it.ayah),
        surahName: String(it.surahName || prev.surahName || ''),
        wordText: String(it.wordText || prev.wordText || ''),
        proofs: 0, closed: false,
        createdDay: prev.createdDay || day,
        lastEventDay: day, dueDay: shiftDay(day, 1),
        times: (prev.times || 0) + 1
      };
    });
    write(KEY, s);
    return s;
  }
  function seedFromRecurring(recurring, today) {
    const day = today || dayKey();
    const s = store();
    let added = 0;
    Object.keys(recurring || {}).forEach(k => {
      const r = recurring[k];
      if (!r || !r.surah || !r.ayah || s.items[itemKey(r.surah, r.ayah)]) return;
      const eff = Math.max(0, (r.count || 0) - (r.disputedCount || 0));
      if (eff <= 0) return;
      s.items[itemKey(r.surah, r.ayah)] = {
        surah: Number(r.surah), ayah: Number(r.ayah),
        surahName: String(r.surahName || ''), wordText: String(r.wordText || ''),
        proofs: 0, closed: false, createdDay: day,
        lastEventDay: shiftDay(day, -1), dueDay: day, times: eff
      };
      added++;
    });
    if (added) write(KEY, s);
    return added;
  }
  function dueItems(today, cap) {
    const day = today || dayKey();
    return Object.keys(store().items).map(k => store().items[k])
      .filter(it => it && !it.closed && it.dueDay <= day)
      .sort((a, b) => (a.dueDay < b.dueDay ? -1 : a.dueDay > b.dueDay ? 1 :
        (b.times || 0) - (a.times || 0)))
      .slice(0, cap || 10);
  }
  function openItems() {
    return Object.keys(store().items).map(k => store().items[k])
      .filter(it => it && !it.closed)
      .sort((a, b) => (a.dueDay < b.dueDay ? -1 : 1));
  }
  // تصحيح مؤجل: صح في نفس يوم الغلطة/الإثبات السابق لا يُحسب.
  // الإثبات الأول يجدول الثاني بعد ٣ أيام؛ الثاني يُغلق الغلطة.
  function grade(surah, ayah, correct, today) {
    const day = today || dayKey();
    const s = store();
    const it = s.items[itemKey(surah, ayah)];
    if (!it || it.closed) return { counted: false, closed: Boolean(it && it.closed), reason: 'none' };
    if (!correct) {
      it.proofs = 0; it.lastEventDay = day; it.dueDay = shiftDay(day, 1);
      it.times = (it.times || 0) + 1;
      write(KEY, s);
      return { counted: true, closed: false, proofs: 0, dueDay: it.dueDay, reason: 'wrong' };
    }
    if (day <= it.lastEventDay || day < it.dueDay) {
      return { counted: false, closed: false, proofs: it.proofs || 0,
        dueDay: it.dueDay, reason: 'immediate' };
    }
    it.proofs = (it.proofs || 0) + 1;
    it.lastEventDay = day;
    if (it.proofs >= 2) {
      it.closed = true; it.closedDay = day;
      write(KEY, s);
      return { counted: true, closed: true, proofs: it.proofs, reason: 'closed' };
    }
    it.dueDay = shiftDay(day, 3);
    write(KEY, s);
    return { counted: true, closed: false, proofs: it.proofs, dueDay: it.dueDay, reason: 'proof1' };
  }

  // تدريبات ربط: آخر آية في صفحة/سورة ← أول التالية، بأولوية
  // للفواصل المجاورة لأماكن تعثر المستخدم، بسقف يومي معلن.
  function buildLinkDrills(ayahs, stumbleKeys, cap) {
    const stumbles = {};
    (stumbleKeys || []).forEach(k => { stumbles[k] = true; });
    const seams = [];
    for (let i = 0; i + 1 < (ayahs || []).length; i++) {
      const a = ayahs[i], b = ayahs[i + 1];
      const pageSeam = a.page && b.page && b.page !== a.page;
      const surahSeam = b.surah !== a.surah;
      if (!pageSeam && !surahSeam) continue;
      const near = stumbles[a.surah + ':' + a.ayah] || stumbles[b.surah + ':' + b.ayah];
      seams.push({ from: a, to: b, kind: surahSeam ? 'surah' : 'page', nearStumble: Boolean(near) });
    }
    seams.sort((x, y) => (y.nearStumble ? 1 : 0) - (x.nearStumble ? 1 : 0));
    return seams.slice(0, cap || LINK_DAILY_CAP);
  }
  function linkDoneToday(today) {
    const day = today || dayKey();
    const s = read(LINK_KEY, {});
    return s.day === day ? Math.max(0, Number(s.done) || 0) : 0;
  }
  function noteLinkDone(today) {
    const day = today || dayKey();
    const done = linkDoneToday(day) + 1;
    write(LINK_KEY, { day: day, done: done });
    return done;
  }

  window.NoorErrorClosure = {
    noteMistakes: noteMistakes, seedFromRecurring: seedFromRecurring,
    dueItems: dueItems, openItems: openItems, grade: grade,
    buildLinkDrills: buildLinkDrills, linkDoneToday: linkDoneToday,
    noteLinkDone: noteLinkDone, LINK_DAILY_CAP: LINK_DAILY_CAP,
    _dayKey: dayKey, _shiftDay: shiftDay
  };
})();

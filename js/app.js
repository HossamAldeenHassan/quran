(function () {
  'use strict';

  const ICONS = {
    home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z"/>',
    bookOpen: '<path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H12v18H4.5A2.5 2.5 0 0 1 2 18.5v-13zM22 5.5A2.5 2.5 0 0 0 19.5 3H12v18h7.5a2.5 2.5 0 0 0 2.5-2.5v-13z"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    sunrise: '<path d="M12 2v4M4.93 10.93l1.41 1.41M2 18h2M20 18h2M19.07 10.93l-1.41 1.41M22 22H2M8 18a4 4 0 0 1 8 0"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    scroll: '<path d="M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v3h4"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/>',
    beads: '<circle cx="12" cy="5" r="2.2"/><circle cx="17" cy="8" r="2.2"/><circle cx="18.5" cy="13.5" r="2.2"/><circle cx="15" cy="18.5" r="2.2"/><circle cx="9" cy="18.5" r="2.2"/><circle cx="5.5" cy="13.5" r="2.2"/><circle cx="7" cy="8" r="2.2"/>',
    compass: '<circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5"/>',
    sparkles: '<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3z"/><path d="M5 17l.8 2.2L8 20l-2.2.8L5 23l-.8-2.2L2 20l2.2-.8L5 17z"/><path d="M19 14l.8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>',
    moon: '<path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z"/>',
    award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4"/>',
    pause: '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
    skipPrev: '<polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/>',
    skipNext: '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/>',
    repeat: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    timer: '<line x1="10" y1="2" x2="14" y2="2"/><line x1="12" y1="14" x2="15" y2="11"/><circle cx="12" cy="14" r="8"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    starFilled: '<polygon fill="currentColor" points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    zoomIn: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>',
    zoomOut: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    mapPin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>'
  };

  function icon(name, size) {
    const s = size || 20;
    const body = ICONS[name] || ICONS.sparkles;
    return '<span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg></span>';
  }

  let S = {};
  function safeGetStorage() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage.noor) {
        return JSON.parse(localStorage.noor);
      }
    } catch (e) {}
    return {};
  }

  function sv() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.noor = JSON.stringify(S);
      }
    } catch (e) {}
  }

  S = safeGetStorage();
  if (!S || typeof S !== 'object') S = {};

  let prefersDark = false;
  try {
    prefersDark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  } catch (e) {}

  const THEMES = ['light', 'sepia', 'dark'];
  const THEME_LABELS = {
    light: 'الوضع النهاري',
    sepia: 'الوضع الورقي',
    dark: 'الوضع الليلي'
  };
  const THEME_SHORT = {
    light: 'نهاري',
    sepia: 'ورقي',
    dark: 'ليلي'
  };
  const THEME_ICON_NAME = {
    light: 'sun',
    sepia: 'fileText',
    dark: 'moon'
  };

  const ACCENTS = ['gold', 'teal', 'indigo', 'rose'];
  const ACCENT_LABELS = { gold: 'ذهبي', teal: 'فيروزي', indigo: 'نيلي', rose: 'وردي' };
  // بطاقات الرئيسية القابلة للإظهار/الإخفاء والترتيب (بطاقة الصلاة
  // ثابتة أولًا). الافتراضي: الأساسيات أولًا — «مطلوب النهارده»
  // الموحد ثم متابعة القراءة والورد والأذكار ويومي وخطة الحفظ —
  // و«محاسبة النفس» ليست بطاقة رئيسية أصلًا: آخر خدمة في الصفحة.
  const HOME_CARDS = ['today', 'continue', 'khatmah', 'adhkar', 'worship', 'plan', 'ayah', 'athar', 'tasmie', 'daily'];
  const HOME_CARD_LABELS = {
    today: 'مطلوب النهارده (موحد)',
    plan: 'ماذا أفعل اليوم؟ (خطة الحفظ)',
    worship: 'يومي (الصلوات والأهداف)', adhkar: 'أذكار الصباح/المساء',
    athar: 'وقفة مع آية', khatmah: 'ورد اليوم والختمة',
    continue: 'متابعة القراءة', ayah: 'آية اليوم',
    tasmie: 'التسميع الذكي', daily: 'حديث اليوم وذكر اليوم'
  };

  function sanitizeHomeCards(raw) {
    if (!Array.isArray(raw)) return HOME_CARDS.slice();
    const seen = {};
    const out = [];
    raw.forEach(function (id) {
      if (HOME_CARDS.indexOf(id) !== -1 && !seen[id]) { seen[id] = true; out.push(id); }
    });
    return out;
  }

  function sanitizePlaylists(raw) {
    const out = [];
    if (!Array.isArray(raw)) return out;
    const seenIds = {};
    for (let i = 0; i < raw.length && out.length < 30; i++) {
      const pl = raw[i];
      if (!pl || typeof pl !== 'object' || Array.isArray(pl)) continue;
      let id = String(pl.id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
      if (!id || seenIds[id]) id = 'pl-' + i + '-' + out.length;
      seenIds[id] = true;
      const seenItems = {};
      const items = [];
      if (Array.isArray(pl.items)) {
        for (let j = 0; j < pl.items.length && items.length < 114; j++) {
          const n = Math.round(Number(pl.items[j]));
          if (n >= 1 && n <= 114 && !seenItems[n]) { seenItems[n] = true; items.push(n); }
        }
      }
      out.push({ id: id, name: cleanStr(pl.name, 60) || 'قائمة استماع', items: items });
    }
    return out;
  }

  /* إشارات الآيات الملوّنة والملاحظات والوسوم: S.fav.q يبقى مفاتيح
     نصية "سورة-آية" كما كان (توافق خلفي كامل)، والبيانات الوصفية
     في S.bmMeta بنفس المفتاح {color,tags,note,ts}. سجل فارغ تمامًا
     يُسقط، والمفتاح غير الصالح يُسقط. */
  const BM_COLORS = ['gold', 'teal', 'rose', 'indigo', 'green'];
  const BM_COLOR_LABELS = { gold: 'ذهبي', teal: 'فيروزي', rose: 'وردي', indigo: 'نيلي', green: 'أخضر' };

  function sanitizeBmMeta(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.keys(raw).slice(0, 500).forEach(function (k) {
      const m = String(k).trim().match(/^(\d{1,3})-(\d{1,3})$/);
      if (!m || Number(m[1]) < 1 || Number(m[1]) > 114 || Number(m[2]) < 1 || Number(m[2]) > 286) return;
      const v = raw[k];
      if (!v || typeof v !== 'object' || Array.isArray(v)) return;
      const color = BM_COLORS.indexOf(v.color) !== -1 ? v.color : '';
      const tags = [];
      if (Array.isArray(v.tags)) {
        v.tags.slice(0, 20).forEach(function (t) {
          const ct = cleanStr(t, 30);
          if (ct && tags.indexOf(ct) === -1 && tags.length < 8) tags.push(ct);
        });
      }
      // ملاحظة حرة بأسطرها: نزع علامات HTML/التحكم فقط، سقف 1000 حرف.
      const note = String(v.note === undefined || v.note === null ? '' : v.note)
        .replace(/[<>'"`\\]/g, '')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
        .slice(0, 1000);
      if (!color && !tags.length && !note.trim()) return;
      const ts = Number(v.ts);
      out[Number(m[1]) + '-' + Number(m[2])] = {
        color: color, tags: tags, note: note,
        ts: Number.isFinite(ts) && ts > 0 ? Math.round(ts) : 0
      };
    });
    return out;
  }

  /* استئناف الجلسة: آخر 10 مواضع قراءة/استماع/تفسير، الأحدث أولًا،
     بلا تكرار لنفس (النوع+الموضع). محلي ويدخل النسخة الاحتياطية. */
  const RESUME_KINDS = ['read', 'listen', 'tafsir'];
  function sanitizeResume(raw) {
    const out = [];
    if (!Array.isArray(raw)) return out;
    const seen = {};
    for (let i = 0; i < raw.length && out.length < 10; i++) {
      const x = raw[i];
      if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
      if (RESUME_KINDS.indexOf(x.kind) === -1) continue;
      const surah = Math.round(Number(x.surah));
      const ayah = Math.round(Number(x.ayah));
      if (!(surah >= 1 && surah <= 114 && ayah >= 1 && ayah <= 286)) continue;
      const key = x.kind + ':' + surah + '-' + ayah;
      if (seen[key]) continue;
      seen[key] = true;
      const ts = Number(x.ts);
      out.push({ kind: x.kind, surah: surah, ayah: ayah, ts: Number.isFinite(ts) && ts > 0 ? Math.round(ts) : 0 });
    }
    return out;
  }

  function recordResume(kind, surah, ayah) {
    const sn = Math.round(Number(surah));
    const an = Math.round(Number(ayah));
    if (RESUME_KINDS.indexOf(kind) === -1) return;
    if (!(sn >= 1 && sn <= 114 && an >= 1 && an <= 286)) return;
    const list = sanitizeResume(S.resume).filter(function (x) {
      return !(x.kind === kind && x.surah === sn && x.ayah === an);
    });
    list.unshift({ kind: kind, surah: sn, ayah: an, ts: Date.now() });
    S.resume = list.slice(0, 10);
    sv();
  }

  function resumeOpen(kind, surah, ayah) {
    const sn = Math.max(1, Math.min(114, Math.round(Number(surah)) || 1));
    const an = Math.max(1, Math.min(286, Math.round(Number(ayah)) || 1));
    go('quran', sn + '-' + an);
    if (kind === 'listen' && window.NoorAudio && window.NoorAudio.play) {
      setTimeout(function () { window.NoorAudio.play(sn, an); }, 350);
    } else if (kind === 'tafsir' && window.NoorQuran && window.NoorQuran.toggleTafsir) {
      // صندوق التفسير يظهر بعد رسم السورة؛ ننتظره بفحص محدود.
      let tries = 0;
      const iv = setInterval(function () {
        tries++;
        const box = document.getElementById('tafsir-' + sn + '-' + an);
        if (box) {
          clearInterval(iv);
          if (box.hidden) window.NoorQuran.toggleTafsir(sn, an);
        } else if (tries >= 20) clearInterval(iv);
      }, 300);
    }
  }

  function ensureDefaults() {
    if (!S.fav || typeof S.fav !== 'object') S.fav = { q: [], h: [], d: [] };
    if (!Array.isArray(S.fav.q)) S.fav.q = [];
    if (!Array.isArray(S.fav.h)) S.fav.h = [];
    if (!Array.isArray(S.fav.d)) S.fav.d = [];
    /* #9: ONE Quran font size (S.fs, default 24, range 16-42) for
       reading, mushaf, home ayah, tasmie' and test pages. S.mz is
       kept only as a mirror for older saved state / --mz. */
    S.fs = Math.max(16, Math.min(42, Number(S.fs) || 24));
    S.mz = S.fs;
    S.uiFs = Math.max(14, Math.min(20, Number(S.uiFs) || 16));
    if (!S.dfs) S.dfs = 20;
    if (S.dhikrView !== 'list' && S.dhikrView !== 'focus') S.dhikrView = 'focus';
    if (typeof S.haptics !== 'boolean') S.haptics = true;
    if (typeof S.mushafMuta !== 'boolean') S.mushafMuta = false;
    // Basmala display separation defaults ON (long-standing look);
    // display-only, see quran.js basmalaSeparated().
    if (typeof S.basmalaSep !== 'boolean') S.basmalaSep = true;
    // Reverse-geocoding consent defaults OFF: GPS coordinates are only
    // sent to Nominatim after the user explicitly agrees (see prayer.js).
    if (typeof S.geoNameConsent !== 'boolean') S.geoNameConsent = false;
    if (!S.mp) S.mp = 1;
    if (!S.rec) S.rec = 'Alafasy_128kbps';
    if (!S.mode) S.mode = 'ayah';
    if (S.vol === undefined || S.vol === null) S.vol = 1;
    if (!S.tsb || typeof S.tsb !== 'object') S.tsb = {};
    if (!S.athar || typeof S.athar !== 'object' || Array.isArray(S.athar)) S.athar = { reflections: {} };
    if (!S.athar.reflections || typeof S.athar.reflections !== 'object' || Array.isArray(S.athar.reflections)) S.athar.reflections = {};
    if (S.last === undefined) S.last = null;
    // «يومي» (صلوات/أهداف): يُنقّح دائمًا بمنقّح وحدته حتى لا
    // يبقى شكل قديم/تالف في الحالة الحية.
    S.worship = window.NoorWorship ? window.NoorWorship.sanitize(S.worship)
      : { goals: [], days: {} };
    // المواسم والزكاة: تُنقّح دائمًا بمنقّح وحدتها، وتدخل النسخة
    // الاحتياطية ضمن S وتُمسح مع إعادة الضبط.
    if (window.NoorSeasonsZakat) {
      S.seasons = window.NoorSeasonsZakat.sanitizeSeasons(S.seasons);
      S.zakat = window.NoorSeasonsZakat.sanitizeZakat(S.zakat);
    }
    // وضعا كبار السن/الأطفال: يُنقّحان دائمًا بمنقّح وحدتهما.
    if (window.NoorModes) {
      const modeState = window.NoorModes.sanitize(S);
      S.uiMode = modeState.uiMode;
      S.modePrevFs = modeState.modePrevFs;
      S.modePrevDfs = modeState.modePrevDfs;
    } else if (S.uiMode !== 'elderly' && S.uiMode !== 'kids') {
      S.uiMode = 'normal';
    }

    if (ACCENTS.indexOf(S.accent) === -1) S.accent = 'gold';
    S.homeCards = sanitizeHomeCards(S.homeCards);
    // بطاقة خطة الحفظ جديدة: تظهر مرة واحدة في مقدمة الرئيسية
    // للمستخدمين الحاليين، ثم يحترم إخفاؤها/ترتيبها كغيرها.
    if (S.planCardSeen !== true) {
      if (S.homeCards.indexOf('plan') === -1) S.homeCards.unshift('plan');
      S.planCardSeen = true;
    }
    // بطاقة «مطلوب النهارده» الموحدة جديدة: تظهر مرة واحدة في
    // المقدمة للمستخدمين الحاليين، ثم يُحترم إخفاؤها/ترتيبها.
    if (S.todayCardSeen !== true) {
      if (S.homeCards.indexOf('today') === -1) S.homeCards.unshift('today');
      S.todayCardSeen = true;
    }
    S.playlists = sanitizePlaylists(S.playlists);
    S.bmMeta = sanitizeBmMeta(S.bmMeta);
    S.resume = sanitizeResume(S.resume);
    if (!Array.isArray(S.favSurahs)) S.favSurahs = [];
    S.favSurahs = S.favSurahs.filter(function (n, i, a) {
      return Number.isInteger(n) && n >= 1 && n <= 114 && a.indexOf(n) === i;
    }).slice(0, 114);
    if (typeof S.recTasmie !== 'boolean') S.recTasmie = false;
    if (THEMES.indexOf(S.theme) === -1) {
      S.theme = typeof S.dark === 'boolean' ? (S.dark ? 'dark' : 'light') : (prefersDark ? 'dark' : 'light');
    }
    S.dark = S.theme === 'dark';
  }
  ensureDefaults();

  const N = function (n) {
    return String(n);
  };

  let toastTimer = null;
  function toast(text, durationMs) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = text;
    el.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.style.display = 'none'; }, durationMs || 2200);
  }

  function applyRootCSS() {
    document.documentElement.style.setProperty('--fs', S.fs + 'px');
    document.documentElement.style.setProperty('--mz', S.fs + 'px');
    document.documentElement.style.setProperty('--dfs', (S.dfs || 20) + 'px');
    document.documentElement.style.setProperty('--ui-fs', (S.uiFs || 16) + 'px');
    document.body.classList.toggle('dark', S.theme === 'dark');
    document.body.classList.toggle('sepia', S.theme === 'sepia');
    // وضعا كبار السن/الأطفال: فئات الجسم ومقياس الخط وشريط الخروج.
    if (window.NoorModes) window.NoorModes.applyChrome();
    document.body.dataset.accent = ACCENTS.indexOf(S.accent) !== -1 ? S.accent : 'gold';
    const btn = document.getElementById('theme-btn');
    if (btn) {
      const label = THEME_LABELS[S.theme] || THEME_LABELS.light;
      const shortLbl = THEME_SHORT[S.theme] || THEME_SHORT.light;
      const icName = THEME_ICON_NAME[S.theme] || 'sun';
      btn.setAttribute('aria-label', 'المظهر الحالي: ' + label + ' — اضغط للتبديل');
      btn.setAttribute('title', label);
      btn.innerHTML = icon(icName, 18) + '<span>' + shortLbl + '</span>';
    }
  }

  function setTheme(mode) {
    if (THEMES.indexOf(mode) === -1) return;
    S.theme = mode;
    S.dark = mode === 'dark';
    sv();
    applyRootCSS();
    toast('تم التبديل إلى ' + THEME_LABELS[mode]);
  }

  function toggleTheme() {
    const idx = THEMES.indexOf(S.theme);
    const next = THEMES[(idx + 1) % THEMES.length];
    setTheme(next);
    if (location.hash === '#settings') renderSettings();
  }

  function setAccent(accent) {
    if (ACCENTS.indexOf(accent) === -1) return;
    S.accent = accent;
    sv();
    applyRootCSS();
    toast('لون التمييز: ' + ACCENT_LABELS[accent]);
    if (location.hash === '#settings') renderSettings();
  }

  function moveHomeCard(id, dir) {
    const list = sanitizeHomeCards(S.homeCards);
    const i = list.indexOf(id);
    const j = i + (dir < 0 ? -1 : 1);
    if (i === -1 || j < 0 || j >= list.length) return;
    const t = list[i]; list[i] = list[j]; list[j] = t;
    S.homeCards = list;
    sv();
    renderSettings();
  }

  function toggleHomeCard(id) {
    if (HOME_CARDS.indexOf(id) === -1) return;
    const list = sanitizeHomeCards(S.homeCards);
    const i = list.indexOf(id);
    if (i === -1) list.push(id); else list.splice(i, 1);
    S.homeCards = list;
    sv();
    renderSettings();
  }

  function resetHomeCards() {
    S.homeCards = HOME_CARDS.slice();
    sv();
    renderSettings();
    toast('أُعيد ترتيب بطاقات الرئيسية للافتراضي');
  }

  function setFontSize(px) {
    S.fs = Math.max(16, Math.min(42, Number(px) || 24));
    S.mz = S.fs;
    sv();
    applyRootCSS();
    /* Live feedback in settings (#9): update the number label; the
       preview line uses .quran-text/var(--fs) so it rescales itself
       with no re-render (re-rendering would break the drag). */
    const lbl = document.getElementById('fs-val');
    if (lbl) lbl.textContent = N(S.fs) + 'px';
  }

  function setUiFontSize(px) {
    S.uiFs = Math.max(14, Math.min(20, Number(px) || 16));
    sv();
    applyRootCSS();
    const lbl = document.getElementById('ui-fs-val');
    if (lbl) lbl.textContent = N(S.uiFs) + 'px';
  }

  function setDhikrFontSize(px) {
    S.dfs = Math.max(16, Math.min(34, Number(px) || 20));
    sv();
    applyRootCSS();
  }

  function vibrate(pattern) {
    try {
      if (S.haptics !== false && typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(pattern);
      }
    } catch (e) {}
  }

  function toggleHaptics() {
    S.haptics = S.haptics === false;
    sv();
    if (S.haptics) vibrate(20);
    toast(S.haptics ? 'تم تفعيل الاهتزاز اللمسي' : 'تم إيقاف الاهتزاز اللمسي');
    if (location.hash === '#settings') renderSettings();
  }

  // Explicit opt-in for sending GPS coordinates to OpenStreetMap
  // Nominatim just to name the city. Default off; revoking stops all
  // future sends (a name already fetched stays stored locally only).
  function toggleBasmalaSep() {
    S.basmalaSep = S.basmalaSep === false;
    sv();
    toast(S.basmalaSep
      ? 'البسملة تُعرض في سطر مستقل قبل الآية الأولى'
      : 'البسملة تظهر مدمجة في نص الآية الأولى كما في البيانات');
    if (location.hash === '#settings') renderSettings();
  }

  function toggleGeoNameConsent() {
    if (S.geoNameConsent !== true) {
      if (typeof window.confirm !== 'function' || !window.confirm(
        'السماح بإرسال إحداثيات موقعك (GPS) إلى خدمة OpenStreetMap Nominatim (nominatim.openstreetmap.org)؟\n' +
        'يحدث هذا فقط عند تحديد موقعك تلقائيًا وأنت بعيد عن المدن المعروفة، والغرض الوحيد جلب اسم مدينتك بالعربية. ' +
        'بدون الموافقة تعمل المواقيت بالإحداثيات نفسها محليًا ويظهر اسم عام للموقع.'
      )) return;
      S.geoNameConsent = true;
      sv();
      toast('تم السماح بجلب اسم المدينة من Nominatim');
    } else {
      S.geoNameConsent = false;
      sv();
      toast('أُوقف إرسال الإحداثيات إلى Nominatim');
    }
    if (location.hash === '#settings') renderSettings();
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast('تم النسخ إلى الحافظة');
      }).catch(function () {
        toast('تعذّر النسخ في هذا المتصفح');
      });
    } else {
      toast('النسخ غير مدعوم في هذا المتصفح');
    }
  }

  function shareText(text, title) {
    if (!title) title = 'نور الإسلام';
    if (navigator.share) {
      navigator.share({ title: title, text: text }).catch(function () { copyText(text); });
    } else {
      copyText(text);
    }
  }

  function formatDateSafe(date, cal, tz) {
    try {
      const opts = {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      };
      if (tz) opts.timeZone = tz;
      const fmt = new Intl.DateTimeFormat('ar-EG-u-ca-' + cal + '-nu-latn', opts);
      // Never label a fallback calendar as Umm al-Qura: some devices
      // silently substitute islamic/gregory when umalqura is missing.
      if (cal.indexOf('islamic') === 0 && fmt.resolvedOptions().calendar !== cal) return '';
      return fmt.format(date);
    } catch (e) {
      if (cal.indexOf('islamic') === 0) return '';
      try {
        return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        }).format(date);
      } catch (e2) {
        return date.toLocaleDateString();
      }
    }
  }

  function escFallback(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderFatalError(err) {
    const app = document.getElementById('app');
    if (!app) return;
    const msgText = err && err.message ? err.message : String(err || 'خطأ غير متوقع أثناء التشغيل');
    app.innerHTML =
      '<div class="card">' +
        '<h2 style="margin-top:0">' + icon('alert', 22) + ' تعذّر عرض الصفحة</h2>' +
        '<p class="mut">' + escFallback(msgText) + '</p>' +
        '<div class="actions-row">' +
          '<button class="btn" type="button" onclick="location.reload()">' + icon('refresh', 18) + ' إعادة المحاولة</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorApp.resetApp()">إعادة ضبط التطبيق</button>' +
        '</div>' +
      '</div>';
  }

  async function resetApp() {
    // أكبر حذف جماعي في التطبيق: تأكيد صريح أولًا، مع حجم تقريبي إن توفر.
    let sizeNote = '';
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        if (est && typeof est.usage === 'number' && est.usage > 0) {
          sizeNote = '\nالحجم التقديري لبيانات التطبيق على الجهاز: ~' + (est.usage / (1024 * 1024)).toFixed(1) + ' MB (تقدير من المتصفح/النظام)';
        }
      }
    } catch (e) {}
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      const okReset = window.confirm(
        'إعادة ضبط التطبيق بالكامل؟\n' +
        'سيُحذف كل شيء محليًا: العلامات والمفضلة وملاحظات الآيات وألوانها ووسومها ومواضع استئناف الجلسة وسجل موثوقية الأذان وموضع الختمة وعدادات التسبيح وتأملات «وقفة مع آية» وسجل «يومي» (الصلوات والأهداف ودفتر قضاء الصلوات وأيام العذر) ووضع الواجهة (كبار السن/الأطفال) ودفتر «محاسبة النفس» المشفر وسجل وضع رمضان (تراويح/قيام) وحسابات الزكاة والحول وسجل الصدقة وخطة الحفظ وإحصائيات التسميع وقائمة المراجعة وتسجيلات جلسات التسميع الصوتية وقوائم الاستماع وكل التنزيلات (تلاوات وتفاسير وكتب حديث).' +
        sizeNote + '\nلا يمكن التراجع عن هذا الإجراء.'
      );
      if (!okReset) return;
    } else {
      return;
    }
    // إعادة الضبط تمسح بيانات التسميع أيضًا (إحصائيات + قائمة مراجعة)،
    // لا حالة التطبيق الرئيسية فقط. clearAll أولًا حتى لا تعود نسخة
    // بالذاكرة من كتابة فاشلة سابقة، ثم حذف المفاتيح نفسها.
    try {
      if (window.NoorTasmieStore) window.NoorTasmieStore.clearAll();
    } catch (e) {}
    try {
      if (window.NoorKhalwa) window.NoorKhalwa.clearAll();
    } catch (e) {}
    try {
      if (window.NoorPlan) window.NoorPlan.clearAll();
    } catch (e) {}
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('noor');
        localStorage.removeItem('noor_tasmie_stats_v1');
        localStorage.removeItem('noor_tasmie_review');
        localStorage.removeItem('noor_khalwa_v1');
        localStorage.removeItem('noor_hifz_plan_v1');
        localStorage.removeItem('noor_adhan_log_v1');
        Object.keys(localStorage).forEach(function (k) {
          if (k.indexOf('noor_adhan_shown:') === 0) localStorage.removeItem(k);
        });
      }
    } catch (e) {}
    try {
      if (typeof indexedDB !== 'undefined') indexedDB.deleteDatabase('noor-tasmie-recordings');
    } catch (e) {}
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(function (k) { return caches.delete(k); }));
      }
    } catch (e) {}
    location.hash = '#home';
    location.reload();
  }

  // قائمة مراجعة التسميع (noor_tasmie_review) بيانات محلية كالإحصائيات:
  // تدخل النسخة الاحتياطية وتُستبدل عند الاستيراد ولا تبقى قديمة.
  function sanitizeTasmieReviewList(raw) {
    const out = [];
    if (!Array.isArray(raw)) return out;
    const seen = {};
    for (let i = 0; i < raw.length && out.length < 50; i++) {
      const x = raw[i];
      if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
      const surah = Math.round(Number(x.surah));
      const ayah = Math.round(Number(x.ayah));
      const word = Math.round(Number(x.word)) || 0;
      if (!(surah >= 1 && surah <= 114 && ayah >= 1 && ayah <= 286 && word >= 0 && word <= 500)) continue;
      const key = surah + ':' + ayah + ':' + word;
      if (seen[key]) continue;
      seen[key] = true;
      out.push({
        key: key,
        surah: surah,
        surahName: String(x.surahName || ('سورة ' + surah)).replace(/[<>'"`\\]/g, '').slice(0, 60),
        ayah: ayah,
        word: word,
        wordText: String(x.wordText || '').replace(/[<>'"`\\]/g, '').slice(0, 80),
        label: String(x.label || 'مراجعة من التسميع').replace(/[<>'"`\\]/g, '').slice(0, 80)
      });
    }
    return out;
  }

  function readTasmieReviewList() {
    try {
      if (typeof localStorage !== 'undefined') {
        return sanitizeTasmieReviewList(JSON.parse(localStorage.getItem('noor_tasmie_review') || '[]'));
      }
    } catch (e) {}
    return [];
  }

  function writeTasmieReviewList(list) {
    try {
      if (typeof localStorage === 'undefined') return false;
      localStorage.setItem('noor_tasmie_review', JSON.stringify(sanitizeTasmieReviewList(list)));
      return true;
    } catch (e) {
      return false;
    }
  }

  function exportUserData() {
    if (typeof window.confirm === 'function' && !window.confirm(
      'ملف النسخة الاحتياطية مقروء لمن يملكه (عدا دفتر «محاسبة النفس» المشفر): فيه ملاحظاتك وحساباتك وموقعك التقريبي. احفظه في مكان آمن. متابعة التصدير؟')) return;
    try {
      const payload = {
        app: 'NoorAlIslam',
        version: 1,
        exportedAt: new Date().toISOString(),
        data: (function () {
          const copy = JSON.parse(JSON.stringify(S));
          if (copy.gps) {
            copy.gps.lat = Math.round(copy.gps.lat * 1000) / 1000;
            copy.gps.lng = Math.round(copy.gps.lng * 1000) / 1000;
          }
          delete copy.geoNameConsent;
          return copy;
        })(),
        tasmie: window.NoorTasmieStore ? window.NoorTasmieStore.read() : { sessions: [], recurring: {}, totalSessionsLifetime: 0 },
        tasmieReview: readTasmieReviewList(),
        // «محاسبة النفس» تدخل مشفرة فقط كما هي على الجهاز؛
        // كلمة المرور ليست في النسخة أبدًا.
        khalwa: window.NoorKhalwa ? window.NoorKhalwa.exportBlob() : null,
        // خطة الحفظ (سبق/سبقي/منزل) كاملة بعد تنقيح وحدتها.
        hifzPlan: window.NoorPlan ? window.NoorPlan.exportBlob() : null
      };
      const jsonStr = JSON.stringify(payload, null, 2);
      if (window.NoorBackup && window.NoorBackup.isNative()) {
        window.NoorBackup.save(jsonStr).then(function (r) {
          if (r && r.ok && r.shared) toast('الملف جاهز — احفظه خارج التطبيق');
          else if (r && r.ok) toast('أُنشئ الملف داخل التطبيق فقط — صدّر من جديد واحفظه خارجه قبل حذف التطبيق');
          else toast('تعذّر إنشاء ملف النسخة الاحتياطية على الجهاز');
        }).catch(function () { toast('تعذّر إنشاء ملف النسخة الاحتياطية على الجهاز'); });
        return;
      }
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const d = new Date();
      const dateStamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const a = document.createElement('a');
      a.href = url;
      a.download = 'noor-al-islam-backup-' + dateStamp + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      toast('تم تصدير نسخة احتياطية من بياناتك');
    } catch (e) {
      toast('تعذّر تصدير البيانات في هذا المتصفح');
    }
  }

  function escHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cleanStr(val, maxLen) {
    return String(val === undefined || val === null ? '' : val)
      .replace(/[<>'"`\\]/g, '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, maxLen || 120);
  }

  function clampInt(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    const r = Math.round(n);
    return r < min ? min : (r > max ? max : r);
  }

  function clampNum(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return n < min ? min : (n > max ? max : n);
  }

  const ALLOWED_RECITERS = [
    'Alafasy_128kbps',
    'Husary_128kbps',
    'Minshawy_Murattal_128kbps',
    'Abdul_Basit_Murattal_192kbps',
    'Abdurrahmaan_As-Sudais_192kbps',
    'MaherAlMuaiqly128kbps',
    'ar.alafasy',
    'ar.husary',
    'ar.minshawi',
    'ar.abdulbasitmurattal',
    'ar.abdurrahmaansudais',
    'ar.mahermuaiqly'
  ];

  const ALLOWED_TAFSIRS = [
    'ar-tafsir-muyassar',
    'ar-tafsir-ibn-kathir',
    'ar-tafseer-al-saddi',
    'ar-tafsir-al-tabari',
    'ar-tafseer-al-qurtubi',
    'ar-tafsir-al-wasit',
    'ar-tafsir-al-jalalayn'
  ];

  function sanitizeImportedState(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('تنسيق غير صالح');
    }
    const out = {};

    if (typeof raw.theme === 'string' && THEMES.indexOf(raw.theme) !== -1) {
      out.theme = raw.theme;
    } else if (typeof raw.dark === 'boolean') {
      out.theme = raw.dark ? 'dark' : 'light';
    }
    if (typeof raw.dark === 'boolean') out.dark = raw.dark;

    if (raw.fs !== undefined) out.fs = clampInt(raw.fs, 16, 42, 24);
    if (raw.mz !== undefined) out.mz = clampInt(raw.mz, 16, 42, 24);
    if (raw.dfs !== undefined) out.dfs = clampInt(raw.dfs, 16, 34, 20);
    if (raw.uiFs !== undefined) out.uiFs = clampInt(raw.uiFs, 14, 20, 16);
    if (raw.dhikrView === 'focus' || raw.dhikrView === 'list') out.dhikrView = raw.dhikrView;
    if (typeof raw.haptics === 'boolean') out.haptics = raw.haptics;
    if ([0.75, 1, 1.25, 1.5].indexOf(Number(raw.audioSpeed)) !== -1) out.audioSpeed = Number(raw.audioSpeed);
    if (typeof raw.accent === 'string' && ACCENTS.indexOf(raw.accent) !== -1) out.accent = raw.accent;
    if (Array.isArray(raw.homeCards)) out.homeCards = sanitizeHomeCards(raw.homeCards);
    if (typeof raw.planCardSeen === 'boolean') out.planCardSeen = raw.planCardSeen;
    if (typeof raw.todayCardSeen === 'boolean') out.todayCardSeen = raw.todayCardSeen;
    if (Array.isArray(raw.playlists)) out.playlists = sanitizePlaylists(raw.playlists);
    if (Array.isArray(raw.favSurahs)) {
      const seenFs = {};
      out.favSurahs = [];
      raw.favSurahs.slice(0, 114).forEach(function (x) {
        const n = Math.round(Number(x));
        if (n >= 1 && n <= 114 && !seenFs[n]) { seenFs[n] = true; out.favSurahs.push(n); }
      });
    }
    if (typeof raw.recTasmie === 'boolean') out.recTasmie = raw.recTasmie;
    // وضع الواجهة (عادي/كبار سن/أطفال) وحجما الخط السابقان له:
    // استبدال كامل، نسخة قديمة بلا الحقل تعني الوضع العادي.
    if (window.NoorModes) {
      const modeState = window.NoorModes.sanitize(raw);
      out.uiMode = modeState.uiMode;
      out.modePrevFs = modeState.modePrevFs;
      out.modePrevDfs = modeState.modePrevDfs;
    }
    if (typeof raw.mushafMuta === 'boolean') out.mushafMuta = raw.mushafMuta;
    if (typeof raw.basmalaSep === 'boolean') out.basmalaSep = raw.basmalaSep;
    if (raw.mp !== undefined) out.mp = clampInt(raw.mp, 1, 604, 1);
    if (raw.bm !== undefined && raw.bm !== null) out.bm = clampInt(raw.bm, 1, 604, 1);
    if (raw.m !== undefined) out.m = clampInt(raw.m, 1, 9, 5);
    if (typeof raw.mManual === 'boolean') out.mManual = raw.mManual;
    if (raw.mAutoV === 2) out.mAutoV = 2;
    if (raw.madhab === 'hanafi' || raw.madhab === 'shafi') out.madhab = raw.madhab;
    if (typeof raw.madhabManual === 'boolean') out.madhabManual = raw.madhabManual;
    if (typeof raw.city === 'string' && cleanStr(raw.city, 60)) out.city = cleanStr(raw.city, 60);
    if (typeof raw.useGps === 'boolean') out.useGps = raw.useGps;
    if (typeof raw.geoNameConsent === 'boolean') out.geoNameConsent = raw.geoNameConsent;

    if (raw.gps && typeof raw.gps === 'object' && !Array.isArray(raw.gps)) {
      const lat = Number(raw.gps.lat);
      const lng = Number(raw.gps.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        out.gps = {
          lat: lat,
          lng: lng,
          name: cleanStr(raw.gps.name, 60),
          country: cleanStr(raw.gps.country, 60),
          countryCode: String(raw.gps.countryCode || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2),
          tz: cleanStr(raw.gps.tz, 60) || 'Africa/Cairo'
        };
        if (typeof raw.gps.matchedId === 'string') out.gps.matchedId = cleanStr(raw.gps.matchedId, 60);
      }
    }

    if (typeof raw.rec === 'string' && ALLOWED_RECITERS.indexOf(raw.rec) !== -1) out.rec = raw.rec;
    if (typeof raw.tafsir === 'string' && ALLOWED_TAFSIRS.indexOf(raw.tafsir) !== -1) out.tafsir = raw.tafsir;
    if (raw.mode === 'ayah' || raw.mode === 'page') out.mode = raw.mode;
    if (raw.vol !== undefined) out.vol = clampNum(raw.vol, 0, 1, 1);

    if (typeof raw.last === 'string') {
      const lm = raw.last.trim().match(/^(\d{1,3})-(\d{1,3})$/);
      if (lm) {
        const ls = Number(lm[1]);
        const la = Number(lm[2]);
        if (ls >= 1 && ls <= 114 && la >= 1 && la <= 286) out.last = ls + '-' + la;
      }
    }

    if (raw.hadithEd === 'ara-bukhari' || raw.hadithEd === 'ara-muslim') out.hadithEd = raw.hadithEd;
    if (raw.hadithBook !== undefined) out.hadithBook = clampInt(raw.hadithBook, 1, 97, 1);

    if (raw.fav && typeof raw.fav === 'object' && !Array.isArray(raw.fav)) {
      const favOut = { q: [], h: [], d: [] };
      if (Array.isArray(raw.fav.q)) {
        raw.fav.q.slice(0, 500).forEach(function (x) {
          if (typeof x === 'string') {
            const qm = x.trim().match(/^(\d{1,3})-(\d{1,3})$/);
            if (qm && Number(qm[1]) >= 1 && Number(qm[1]) <= 114 && Number(qm[2]) >= 1 && Number(qm[2]) <= 286) {
              favOut.q.push(Number(qm[1]) + '-' + Number(qm[2]));
            }
          }
        });
      }
      if (Array.isArray(raw.fav.h)) {
        raw.fav.h.slice(0, 500).forEach(function (x) {
          if (typeof x === 'string') {
            const ks = String(x).replace(/[^a-zA-Z0-9:._-]/g, '').slice(0, 40);
            if (ks) favOut.h.push(ks);
          } else if (x && typeof x === 'object' && !Array.isArray(x) && typeof x.k === 'string') {
            const ks = String(x.k).replace(/[^a-zA-Z0-9:._-]/g, '').slice(0, 40);
            if (ks) {
              favOut.h.push({
                k: ks,
                ed: x.ed === 'ara-muslim' ? 'ara-muslim' : 'ara-bukhari',
                sourceAr: cleanStr(x.sourceAr, 60),
                bookAr: cleanStr(x.bookAr, 100),
                num: cleanStr(x.num, 20),
                text: cleanStr(x.text, 4000)
              });
            }
          }
        });
      }
      if (Array.isArray(raw.fav.d)) {
        raw.fav.d.slice(0, 500).forEach(function (x) {
          if (typeof x === 'number' && Number.isFinite(x)) favOut.d.push(Math.round(x));
          else if (typeof x === 'string') {
            const ds = cleanStr(x, 80);
            if (ds) favOut.d.push(ds);
          }
        });
      }
      out.fav = favOut;
    }

    // ألوان/وسوم/ملاحظات الآيات ومواضع الاستئناف: استبدال كامل،
    // نسخة قديمة بلا الحقلين تعني مسح الحالي لا بقاءه فوقها.
    out.bmMeta = sanitizeBmMeta(raw.bmMeta);
    out.resume = sanitizeResume(raw.resume);

    if (raw.tsb && typeof raw.tsb === 'object' && !Array.isArray(raw.tsb)) {
      const tsbOut = {};
      Object.keys(raw.tsb).slice(0, 100).forEach(function (k) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
        const sk = cleanStr(k, 80);
        if (sk) tsbOut[sk] = clampInt(raw.tsb[k], 0, 100000000, 0);
      });
      out.tsb = tsbOut;
    }
    if (typeof raw.cur === 'string' && cleanStr(raw.cur, 80)) out.cur = cleanStr(raw.cur, 80);
    // 0 is a real value (open-ended count), not "unset": keep it.
    if (raw.tsbTarget !== undefined && raw.tsbTarget !== null) out.tsbTarget = clampInt(raw.tsbTarget, 0, 10000, 33);
    if (raw.best !== undefined) out.best = clampInt(raw.best, 0, 10000, 0);

    if (raw.dcnt && typeof raw.dcnt === 'object' && !Array.isArray(raw.dcnt)) {
      // Real shape (adhkar.js getCountsMap): { d: 'YYYY-MM-DD', v: { '1m_3': 2 } }
      // where 1m/1e are the separate morning/evening counters of cat 1.
      // A legacy flat shape { day, '1_3': 2 } is converted, not dropped.
      const srcV = (raw.dcnt.v && typeof raw.dcnt.v === 'object' && !Array.isArray(raw.dcnt.v))
        ? raw.dcnt.v : raw.dcnt;
      const dayRaw = String(raw.dcnt.d || raw.dcnt.day || '');
      const vOut = {};
      Object.keys(srcV).slice(0, 1000).forEach(function (k) {
        if (!/^\d{1,3}[me]?_\d{1,4}$/.test(k)) return;
        vOut[k] = clampInt(srcV[k], 0, 10000, 0);
      });
      out.dcnt = {
        d: /^\d{4}-\d{2}-\d{2}$/.test(dayRaw) ? dayRaw : '',
        v: vOut
      };
    }

    if (raw.dlAudio && typeof raw.dlAudio === 'object' && !Array.isArray(raw.dlAudio)) {
      const dlOut = {};
      Object.keys(raw.dlAudio).slice(0, 800).forEach(function (k) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
        if (/^[a-zA-Z0-9._-]+:\d{1,3}$/.test(k) && raw.dlAudio[k] === true) dlOut[k] = true;
      });
      out.dlAudio = dlOut;
    }

    if (raw.khatmah && typeof raw.khatmah === 'object' && !Array.isArray(raw.khatmah)) {
      const validDate = function (v) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
        if (!m) return '';
        const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
        const ok = dt.getFullYear() === Number(m[1]) &&
          dt.getMonth() === Number(m[2]) - 1 && dt.getDate() === Number(m[3]);
        return ok ? String(v) : '';
      };
      let kStart = validDate(raw.khatmah.startDate);
      let kEnd = validDate(raw.khatmah.endDate);
      if (kStart && kEnd) {
        const span = Math.round((new Date(kEnd + 'T12:00:00') - new Date(kStart + 'T12:00:00')) / 86400000) + 1;
        if (span < 1 || span > 365) { kStart = ''; kEnd = ''; }
      }
      out.khatmah = {
        active: Boolean(raw.khatmah.active),
        days: clampInt(raw.khatmah.days, 1, 365, 30),
        startDate: kStart,
        endDate: kEnd,
        currentPage: clampInt(raw.khatmah.currentPage, 1, 605, 1),
        completedDays: clampInt(raw.khatmah.completedDays, 0, 2000, 0),
        lastMarkedDate: validDate(raw.khatmah.lastMarkedDate || raw.khatmah.lastDate)
      };
    }

    if (raw.n && typeof raw.n === 'object' && !Array.isArray(raw.n)) {
      out.n = {
        on: Boolean(raw.n.on),
        adhan: raw.n.adhan !== false,
        pre: clampInt(raw.n.pre, 0, 60, 0),
        nightThird: Boolean(raw.n.nightThird),
        vol: clampNum(raw.n.vol, 0, 1, 1),
        sound: raw.n.sound === 'adhan2' ? 'adhan2' : 'adhan1',
        modes: (function () {
          const mo = {};
          if (raw.n.modes && typeof raw.n.modes === 'object' && !Array.isArray(raw.n.modes)) {
            ['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء'].forEach(function (pn) {
              const v = raw.n.modes[pn];
              if (v === 'adhan' || v === 'notify' || v === 'silent') mo[pn] = v;
            });
          }
          return mo;
        })()
      };
    }

    if (raw.nf && typeof raw.nf === 'object' && !Array.isArray(raw.nf)) {
      out.nf = {
        d: cleanStr(raw.nf.d, 20),
        k: Array.isArray(raw.nf.k)
          ? raw.nf.k.slice(0, 20).filter(function (x) { return typeof x === 'string'; }).map(function (x) { return cleanStr(x, 30); })
          : []
      };
    }

    // تأملات «وقفة مع آية»: مفتاحها تاريخ اليوم، ونصها حر للمستخدم
    // فيُحفظ بأسطره (لا cleanStr الذي يطوي المسافات) مع نزع علامات
    // HTML والتحكم، وسقف للطول والعدد. سجل بلا نص وبلا إنجاز يُسقط.
    if (raw.athar && typeof raw.athar === 'object' && !Array.isArray(raw.athar) &&
        raw.athar.reflections && typeof raw.athar.reflections === 'object' && !Array.isArray(raw.athar.reflections)) {
      const reflOut = {};
      Object.keys(raw.athar.reflections).sort().reverse().slice(0, 400).forEach(function (k) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
        const parts = k.split('-').map(Number);
        const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
        if (dt.getUTCFullYear() !== parts[0] || dt.getUTCMonth() !== parts[1] - 1 || dt.getUTCDate() !== parts[2]) return;
        const r = raw.athar.reflections[k];
        if (!r || typeof r !== 'object' || Array.isArray(r)) return;
        const surah = clampInt(r.surah, 1, 114, 0);
        const ayah = clampInt(r.ayah, 1, 286, 0);
        if (!surah || !ayah) return;
        const text = String(r.text === undefined || r.text === null ? '' : r.text)
          .replace(/[<>'"`\\]/g, '')
          .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
          .slice(0, 2000);
        const done = r.done === true;
        if (!text.trim() && !done) return;
        reflOut[k] = {
          surah: surah,
          ayah: ayah,
          text: text,
          done: done,
          updatedAt: /^\d{4}-\d{2}-\d{2}T/.test(String(r.updatedAt || '')) ? String(r.updatedAt).slice(0, 30) : ''
        };
      });
      out.athar = { reflections: reflOut };
    }

    // «يومي»: صلوات وأهداف بمنقّح وحدته الصارم؛ غيابه في نسخة
    // قديمة يعني أهدافًا افتراضية وسجلًا فارغًا (استبدال كامل).
    out.worship = window.NoorWorship ? window.NoorWorship.sanitize(raw.worship)
      : { goals: [], days: {} };

    // المواسم (وضع رمضان وسجل التراويح/القيام) والزكاة والحول
    // والصدقة: استبدال كامل، نسخة قديمة بلا الحقلين تمسح الحالي.
    if (window.NoorSeasonsZakat) {
      out.seasons = window.NoorSeasonsZakat.sanitizeSeasons(raw.seasons);
      out.zakat = window.NoorSeasonsZakat.sanitizeZakat(raw.zakat);
    }

    return out;
  }

  const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

  function importUserData(input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    // Cap BEFORE reading/parsing: a backup is small JSON; a huge file
    // must not be loaded into memory or JSON.parse at all.
    if (typeof file.size === 'number' && file.size > MAX_IMPORT_BYTES) {
      toast('ملف النسخة الاحتياطية كبير جدًا (الحد 5 ميجابايت) — لم يُستورد شيء', 6500);
      input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = function () {
      try {
        if (String(reader.result || '').length > MAX_IMPORT_BYTES) throw new Error('too-large');
        const parsed = JSON.parse(String(reader.result || '{}'));
        const restored = parsed && parsed.app === 'NoorAlIslam' && parsed.data ? parsed.data : parsed;
        const clean = sanitizeImportedState(restored);
        // موافقة إرسال الموقع قرار على هذا الجهاز، لا تُستورد
        // من ملف قد يرسله غيرك.
        clean.geoNameConsent = false;
        if (clean.gps) {
          clean.gps.lat = Math.round(clean.gps.lat * 1000) / 1000;
          clean.gps.lng = Math.round(clean.gps.lng * 1000) / 1000;
        }
        const missing = [];
        if (!parsed || !Object.prototype.hasOwnProperty.call(parsed, 'khalwa')) missing.push('دفتر «محاسبة النفس»');
        if (!parsed || !Object.prototype.hasOwnProperty.call(parsed, 'hifzPlan')) missing.push('خطة الحفظ');
        if (!parsed || !Object.prototype.hasOwnProperty.call(parsed, 'tasmie')) missing.push('إحصائيات التسميع');
        const warn = 'الاستيراد استبدال كامل لبياناتك الحالية، لا دمج.' +
          (missing.length ? '\nالنسخة بلا: ' + missing.join('، ') + ' — وسيُمسح مقابلها الحالي.' : '') +
          '\nمتابعة؟';
        if (typeof window.confirm === 'function' && !window.confirm(warn)) {
          toast('أُلغي الاستيراد — لم يتغيّر شيء');
          input.value = '';
          return;
        }
        Object.keys(S).forEach(function (k) { delete S[k]; });
        Object.keys(clean).forEach(function (k) { S[k] = clean[k]; });
        ensureDefaults();
        sv();
        // An old backup may carry a stale auto method for its city:
        // run the same one-time recompute as on app update.
        if (window.NoorPrayer && window.NoorPrayer.migrateAutoMethod) {
          try { window.NoorPrayer.migrateAutoMethod(); } catch (e) {}
        }
        /* استبدال كامل لا دمج: نسخة قديمة بلا بيانات تسميع تعني مسح
           الإحصائيات وقائمة المراجعة الحاليتين صراحة، لا بقاءهما قديمتين
           فوق بيانات مستعادة أقدم منهما. */
        const hasTasmie = Boolean(parsed && Object.prototype.hasOwnProperty.call(parsed, 'tasmie')) ||
          Boolean(restored && Object.prototype.hasOwnProperty.call(restored, 'tasmie'));
        const tasmieRaw = parsed && parsed.tasmie ? parsed.tasmie : (restored && restored.tasmie ? restored.tasmie : null);
        const hasReview = Boolean(parsed && Object.prototype.hasOwnProperty.call(parsed, 'tasmieReview')) ||
          Boolean(restored && Object.prototype.hasOwnProperty.call(restored, 'tasmieReview'));
        const reviewRaw = parsed && parsed.tasmieReview ? parsed.tasmieReview
          : (restored && restored.tasmieReview ? restored.tasmieReview : null);
        let tasmieSaved = true;
        if (window.NoorTasmieStore) {
          const written = window.NoorTasmieStore.write(
            hasTasmie && tasmieRaw
              ? window.NoorTasmieStore.sanitize(tasmieRaw)
              : { sessions: [], recurring: {}, totalSessionsLifetime: 0 }
          );
          tasmieSaved = !(written && written._writeOk === false);
        }
        const reviewSaved = writeTasmieReviewList(hasReview && reviewRaw ? reviewRaw : []);
        const hasAthar = Boolean(restored && Object.prototype.hasOwnProperty.call(restored, 'athar'));
        const atharNote = hasAthar ? '' : ' — نسخة بلا تأملات «وقفة مع آية»، فمُسحت التأملات الحالية';
        const hasWorship = Boolean(restored && Object.prototype.hasOwnProperty.call(restored, 'worship'));
        const worshipNote = hasWorship ? '' : ' — نسخة بلا سجل «يومي»، فمُسح سجل الصلوات والأهداف الحالي';
        const hasSeasonsZakat = Boolean(restored && (Object.prototype.hasOwnProperty.call(restored, 'seasons') ||
          Object.prototype.hasOwnProperty.call(restored, 'zakat')));
        const seasonsZakatNote = hasSeasonsZakat ? '' : ' — نسخة بلا بيانات مواسم/زكاة، فمُسح سجل رمضان وحسابات الزكاة والصدقة الحالي';
        /* «محاسبة النفس»: الكتلة المشفرة تُستبدل كاملة وتعود
           مقفلة؛ نسخة قديمة بلا كتلة تمسح الدفتر الحالي صراحة،
           وكتلة تالفة الشكل تُرفض وتُمسح بدل قبولها. */
        const hasKhalwa = Boolean(parsed && Object.prototype.hasOwnProperty.call(parsed, 'khalwa'));
        const khalwaRaw = hasKhalwa ? parsed.khalwa : null;
        const khalwaValid = Boolean(window.NoorKhalwa && window.NoorKhalwa.sanitizeBlob(khalwaRaw));
        const hadKhalwa = Boolean(window.NoorKhalwa && window.NoorKhalwa.exportBlob());
        let khalwaSaved = true;
        if (window.NoorKhalwa) khalwaSaved = window.NoorKhalwa.importBlob(khalwaValid ? khalwaRaw : null);
        const khalwaNote = !khalwaSaved
          ? ' — تعذّر حفظ دفتر «محاسبة النفس» على الجهاز (مساحة ممتلئة غالبًا)'
          : khalwaValid
            ? ' — دفتر «محاسبة النفس» استُعيد مشفرًا ومقفلًا، افتحه بكلمة مروره'
            : hasKhalwa && khalwaRaw
              ? ' — كتلة «محاسبة النفس» في النسخة تالفة الشكل فرُفضت' + (hadKhalwa ? ' ومُسح الدفتر الحالي' : '')
              : hadKhalwa
                ? ' — نسخة بلا دفتر «محاسبة النفس»، فمُسح الدفتر الحالي'
                : '';
        /* خطة الحفظ: استبدال كامل كالتسميع؛ نسخة قديمة بلا كتلة
           تمسح الخطة الحالية صراحة بدل بقائها فوق بيانات أقدم. */
        const hasPlan = Boolean(parsed && Object.prototype.hasOwnProperty.call(parsed, 'hifzPlan'));
        const planRaw = hasPlan ? parsed.hifzPlan : null;
        let planSaved = true;
        if (window.NoorPlan) planSaved = window.NoorPlan.importBlob(planRaw);
        const planNote = !planSaved
          ? ' — تعذّر حفظ خطة الحفظ على الجهاز (مساحة ممتلئة غالبًا)'
          : (!hasPlan || !planRaw)
            ? ' — نسخة بلا خطة حفظ، فمُسحت الخطة الحالية'
            : '';
        applyRootCSS();
        if (window.NoorPrayer) {
          if (window.NoorPrayer.calculateToday) window.NoorPrayer.calculateToday();
          if (window.NoorPrayer.scheduleNativeNotifications) window.NoorPrayer.scheduleNativeNotifications();
        }
        const extraNotes = atharNote + worshipNote + seasonsZakatNote + khalwaNote + planNote;
        if (!tasmieSaved || !reviewSaved) {
          toast('استُعيدت بياناتك لكن تعذّر حفظ بيانات التسميع على الجهاز (مساحة ممتلئة غالبًا)' + extraNotes, 9000);
        } else if (!hasTasmie && !hasReview) {
          toast('تمت الاستعادة — نسخة قديمة بلا بيانات تسميع، فمُسحت إحصائيات التسميع وقائمة المراجعة الحالية' + extraNotes, 9000);
        } else if (!hasReview) {
          toast('تمت الاستعادة — النسخة بلا قائمة مراجعة، فمُسحت قائمة المراجعة الحالية' + extraNotes, 9000);
        } else if (!hasTasmie) {
          toast('تمت الاستعادة — النسخة بلا إحصائيات تسميع، فمُسحت الإحصائيات الحالية' + extraNotes, 9000);
        } else {
          toast('تم استعادة بياناتك بنجاح' + extraNotes, 9000);
        }
        renderSettings();
      } catch (e) {
        toast('ملف النسخة الاحتياطية غير صالح');
      }
      input.value = '';
    };
    reader.onerror = reader.onabort = function () {
      toast('تعذّرت قراءة ملف النسخة الاحتياطية');
      input.value = '';
    };
    reader.readAsText(file, 'utf-8');
  }

  const TILES = [
    ['mushaf', 'bookOpen', 'المصحف الشريف'],
    ['quran', 'book', 'القرآن الكريم'],
    ['khatmah', 'target', 'متابعة الختمة'],
    ['mutashabihat', 'sparkles', 'المتشابهات'],
    ['prayer', 'clock', 'مواقيت الصلاة'],
    ['adhkar', 'sunrise', 'الأذكار'],
    ['duas', 'heart', 'الأدعية'],
    ['hadith', 'scroll', 'الأحاديث'],
    ['tasbeeh', 'beads', 'المسبحة'],
    ['qibla', 'compass', 'القبلة'],
    ['names', 'sparkles', 'أسماء الله الحسنى'],
    ['search', 'search', 'بحث شامل'],
    ['seerah', 'moon', 'السيرة النبوية'],
    ['quiz', 'award', 'اختبر معلوماتك'],
    ['settings', 'settings', 'الإعدادات']
  ];


  const IC_MUSHAF = '<svg viewBox="0 0 48 48" class="isl-ic" aria-hidden="true">'
    + '<path d="M4.5 11.5c6.4-3.4 13-3.4 19.5 0 6.5-3.4 13.1-3.4 19.5 0v26.5c-6.4-3.4-13-3.4-19.5 0-6.5-3.4-13.1-3.4-19.5 0z" fill="none" stroke="var(--gold)" stroke-width="2.3" stroke-linejoin="round"/>'
    + '<path d="M24 11.5v26.5" stroke="currentColor" stroke-width="1.9"/>'
    + '<path d="M10.5 18.5h8.5M10.5 23.5h8.5M10.5 28.5h6M29 18.5h8.5M29 23.5h8.5M32 28.5h5.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".5"/>'
    + '<circle cx="24" cy="9" r="1.9" fill="var(--gold)"/></svg>';

  const IC_TASBEEH = '<svg viewBox="0 0 48 48" class="isl-ic" aria-hidden="true">'
    + '<circle cx="24" cy="19" r="13" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="0.1 5.4"/>'
    + '<path d="M24 32v2.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
    + '<ellipse cx="24" cy="39" rx="3.4" ry="4.4" fill="var(--gold)"/>'
    + '<path d="M24 43.4v2.4M21.6 44.6l1 1.6M26.4 44.6l-1 1.6" stroke="var(--gold)" stroke-width="1.5" stroke-linecap="round"/></svg>';

  const IC_ADHKAR = '<svg viewBox="0 0 48 48" class="isl-ic" aria-hidden="true">'
    + '<path d="M9 42V22.5a15 15 0 0 1 30 0V42z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/>'
    + '<path d="M16.5 42V24a7.5 7.5 0 0 1 15 0v18" fill="none" stroke="currentColor" stroke-width="1.9" opacity=".42"/>'
    + '<circle cx="24" cy="16.5" r="2.7" fill="var(--gold)"/>'
    + '<path d="M19 34h10M21 38.5h6" stroke="var(--gold)" stroke-width="2.1" stroke-linecap="round"/></svg>';

  const IC_QIBLA = '<svg viewBox="0 0 48 48" class="isl-ic" aria-hidden="true">'
    + '<circle cx="24" cy="24" r="17.5" fill="none" stroke="currentColor" stroke-width="2.3"/>'
    + '<path d="M24 2.5v5.5M24 40v5.5M2.5 24H8M40 24h5.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".45"/>'
    + '<path d="M24 8.5l4.6 11.2h-9.2z" fill="var(--gold)"/>'
    + '<rect x="17.6" y="27" width="12.8" height="10.4" rx="1.6" fill="currentColor"/>'
    + '<path d="M17.6 30.6h12.8" stroke="var(--gold)" stroke-width="2.1"/></svg>';

  const BEAD_SVG = '<svg viewBox="0 0 24 24" style="width:25px;height:25px;fill:none">' + '<circle cx="12" cy="9.4" r="6.2" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="0.1 4.32"/>' + '<circle cx="12" cy="18" r="2.2" fill="currentColor"/>' + '<path d="M12 20.4v2.1M10 21.3l.9 1.5M14 21.3l-.9 1.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';


  // «ماذا أفعل اليوم؟» — بطاقة خطة الحفظ (سبق/سبقي/منزل) من
  // js/hifz-plan.js. أي خطأ فيها لا يكسر الرئيسية أبدًا.
  function planTaskRow(task) {
    if (!task) return '';
    const dueNote = task.remainingDue > 0
      ? ' · ويبقى ' + N(task.remainingDue) + ' وحدة مستحقة بعدها'
      : (task.overdueCount > 0 ? ' · فيها متأخر' : '');
    return '<div class="plan-task">' +
      '<div class="row" style="gap:8px">' +
        '<b>' + escHtml(task.title) + '</b>' +
        '<span class="mut" style="font-size:0.84rem">' + escHtml(task.rangeLabel) +
          ' · ~' + N(task.estMinutes) + ' دقيقة' + dueNote + '</span>' +
      '</div>' +
      '<div class="actions-row plan-actions">' +
        '<a class="btn hm-sm-btn" href="' + escHtml(task.href) + '">' + icon('play', 14) + ' ابدأ</a>' +
        '<span class="mut" style="font-size:0.82rem">أتممتها:</span>' +
        '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.planDone(\'' + task.kind + '\',\'again\')">نسيت</button>' +
        '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.planDone(\'' + task.kind + '\',\'hard\')">صعب</button>' +
        '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.planDone(\'' + task.kind + '\',\'good\')">جيد</button>' +
        '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.planDone(\'' + task.kind + '\',\'easy\')">سهل</button>' +
        '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.planPostpone(\'' + task.kind + '\')">تأجيل</button>' +
      '</div>' +
    '</div>';
  }

  function planCardHtml() {
    try {
      if (!window.NoorPlan) return '';
      const today = window.NoorPlan.getToday();
      if (!today.hasPlan) {
        const surahOpts = window.NoorPlan.SURAH_NAMES.map(function (name, i) {
          return '<option value="' + (i + 1) + '">' + escHtml(name) + '</option>';
        }).join('');
        return '<div class="card hm-plan-card">' +
          '<b style="font-size:0.95rem">' + icon('target', 17) + ' ماذا أفعل اليوم؟</b>' +
          '<p class="mut" style="margin:4px 0 8px;font-size:0.85rem">خطة حفظ يومية هادئة، ومراجعة بعد الحفظ في 7 محطات: نفس اليوم ثم +1 و+3 و+7 و+14 و+30 و+60 يومًا. اختر البداية والمقدار:</p>' +
          '<div class="plan-setup">' +
            '<label>سورة البداية<select id="plan-start-surah" aria-label="سورة البداية">' + surahOpts + '</select></label>' +
            '<label>من آية<input id="plan-start-ayah" type="number" min="1" max="286" value="1" aria-label="آية البداية"></label>' +
            '<label>جديد كل يوم (آيات)<input id="plan-daily-ayahs" type="number" min="1" max="50" value="5" aria-label="آيات جديدة كل يوم"></label>' +
            '<label>أيام بالأسبوع<select id="plan-days-week" aria-label="أيام الحفظ بالأسبوع">' +
              '<option value="3">3</option><option value="4">4</option><option value="5">5</option>' +
              '<option value="6" selected>6</option><option value="7">7</option></select></label>' +
            '<button class="btn hm-sm-btn" type="button" onclick="NoorApp.planSetup()">ابدأ الخطة</button>' +
          '</div>' +
        '</div>';
      }
      const PLAN_MIN_KEY = 'noor_plan_minutes_v1';
      let maxMins = 0;
      try { maxMins = Number(localStorage.getItem(PLAN_MIN_KEY)) || 0; } catch (e) {}
      if ([5, 10, 20].indexOf(maxMins) === -1) maxMins = 0;
      const allTasks = [today.sabqi, today.manzil, today.sabaq].filter(Boolean);
      let shownTasks = allTasks;
      let hiddenByTime = 0;
      let exceedsPick = false;
      if (maxMins > 0 && allTasks.length) {
        shownTasks = [];
        let acc = 0;
        for (let i = 0; i < allTasks.length; i++) {
          const t = allTasks[i];
          if (shownTasks.length === 0 || acc + t.estMinutes <= maxMins) {
            shownTasks.push(t);
            acc += t.estMinutes;
          }
        }
        hiddenByTime = allTasks.length - shownTasks.length;
        exceedsPick = shownTasks[0].estMinutes > maxMins;
      }
      const rows = shownTasks.map(planTaskRow).join('');
      const minsBar = allTasks.length
        ? '<div class="actions-row plan-actions" style="margin-top:6px" role="group" aria-label="عندك كام دقيقة؟">' +
            '<span class="mut" style="font-size:0.82rem">عندك كام دقيقة؟</span>' +
            [0, 5, 10, 20].map(function (m) {
              const label = m === 0 ? 'الكل' : N(m) + ' د';
              const active = maxMins === m;
              return '<button class="btn ' + (active ? '' : 'btn-outline ') + 'hm-sm-btn" type="button" aria-pressed="' + active + '" onclick="NoorApp.planSetMinutes(' + m + ')">' + label + '</button>';
            }).join('') +
          '</div>' +
          (hiddenByTime > 0 ? '<p class="mut" style="margin:4px 0 0;font-size:0.8rem">عرضنا الأنسب لوقتك الآن وأخفينا ' + N(hiddenByTime) + ' مؤقتًا — خطتك كما هي.</p>' : '') +
          (exceedsPick ? '<p class="mut" style="margin:4px 0 0;font-size:0.8rem">أول مهمة تزيد قليلًا عن ' + N(maxMins) + ' د؛ خذ منها ما تيسّر.</p>' : '')
        : '';
      const customRows = (today.custom || []).map(function (t) {
        return '<div class="plan-task"><div class="row" style="gap:8px">' +
          '<b' + (t.done ? ' style="text-decoration:line-through;opacity:.65"' : '') + '>' + escHtml(t.title) + '</b>' +
          '<span class="mut" style="font-size:0.84rem">مهمة خاصة اليوم</span></div>' +
          '<div class="actions-row plan-actions">' +
          (t.surah ? '<button class="btn hm-sm-btn" type="button" onclick="NoorApp.go(\'quran\',\'' + t.surah + '-1\')">' + icon('play', 14) + ' ابدأ</button>' : '') +
          '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.planToggleCustom(\'' + escHtml(t.id) + '\')">' + (t.done ? 'لم تُنجز بعد' : 'أنجزتها') + '</button>' +
          '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.planRemoveCustom(\'' + escHtml(t.id) + '\')">حذف</button>' +
          '</div></div>';
      }).join('');
      const surahOptsAll = '<option value="0">بدون سورة</option>' + window.NoorPlan.SURAH_NAMES.map(function (name, i) {
        return '<option value="' + (i + 1) + '"' + (i + 1 === 48 ? ' selected' : '') + '>' + escHtml(name) + '</option>';
      }).join('');
      const planEditor =
        '<details class="calm-disclosure" style="margin-top:8px"><summary>تعديل خطة اليوم</summary>' +
          '<div class="plan-setup" style="margin-top:8px">' +
            '<label>مهمة خاصة<input id="plan-custom-title" type="text" maxlength="120" placeholder="مثال: قراءة سورة الفتح" aria-label="عنوان المهمة الخاصة"></label>' +
            '<label>سورة (اختياري)<select id="plan-custom-surah" aria-label="سورة المهمة الخاصة">' + surahOptsAll + '</select></label>' +
            '<button class="btn hm-sm-btn" type="button" onclick="NoorApp.planAddCustom()">أضف لليوم</button>' +
            '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.planResetToday()">إعادة ضبط اليوم</button>' +
          '</div>' +
          '<p class="mut" style="margin:6px 0 0;font-size:0.82rem">إعادة الضبط تلغي اليوم الخفيف والتأجيلات، وتبقى مهامك الخاصة. اليوم الخفيف لا يقفل الخطة: بدّله بـ«يوم كامل» في أي وقت.</p>' +
        '</details>';
      const emptyNote = rows ? '' :
        '<p class="mut" style="margin:6px 0 0;font-size:0.85rem">' +
        (today.planComplete ? 'مبارك! أتممت مقدار خطتك، والمراجعة مستمرة بمواعيدها.'
          : today.restDay ? 'يوم راحة من الجديد ولا مراجعة مستحقة اليوم.'
          : 'لا شيء مستحق اليوم — أحسنت، عد غدًا.') + '</p>';
      return '<div class="card hm-plan-card">' +
        '<div class="row" style="gap:8px">' +
          '<b style="font-size:0.95rem">' + icon('target', 17) + ' ماذا أفعل اليوم؟</b>' +
          '<span class="mut" style="font-size:0.84rem">~' + N(today.totalEstMinutes) + ' دقيقة</span>' +
          (today.shrunk
            ? '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.planShrink(false)">يوم كامل</button>'
            : '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.planShrink(true)">يوم خفيف</button>') +
        '</div>' +
        (today.note ? '<p class="mut" style="margin:4px 0 0;font-size:0.82rem">' + escHtml(today.note) + '</p>' : '') +
        '<p class="mut" style="margin:4px 0 0;font-size:0.8rem">محطات المراجعة السبع: نفس اليوم ← +1 ← +3 ← +7 ← +14 ← +30 ← +60 يومًا. المتأخر يُعاد توزيعه بهدوء، لا كومة في يوم واحد.</p>' +
        minsBar + rows + customRows + (rows || customRows ? '' : emptyNote) + planEditor +
      '</div>';
    } catch (e) {
      return '';
    }
  }

  function planSetup() {
    if (!window.NoorPlan) return;
    const val = function (id) {
      const el = document.getElementById(id);
      return el ? Number(el.value) : 0;
    };
    window.NoorPlan.setSettings({
      startSurah: val('plan-start-surah') || 1,
      startAyah: val('plan-start-ayah') || 1,
      dailyNewAyahs: val('plan-daily-ayahs') || 5,
      daysPerWeek: val('plan-days-week') || 6,
      resetCursor: true
    });
    toast(window.NoorPlan.lastWriteOk()
      ? 'بدأت خطة الحفظ — هذا ورد اليوم'
      : 'بدأت الخطة لكن تعذّر حفظها على الجهاز (مساحة ممتلئة غالبًا)', 5000);
    renderHome();
  }
  function planDone(kind, grade) {
    if (!window.NoorPlan) return;
    const res = window.NoorPlan.completeTask(kind, grade);
    if (!res.ok) { toast('لا مهمة مستحقة بهذا الاسم اليوم'); return; }
    const msg = grade === 'again'
      ? 'أُعيدت محطة المراجعة لتثبيتها اليوم بهدوء'
      : 'أحسنت، جُدولت مراجعتها القادمة';
    toast(window.NoorPlan.lastWriteOk()
      ? msg
      : 'أُنجزت لكن تعذّر الحفظ على الجهاز (مساحة ممتلئة غالبًا)', 5000);
    renderHome();
  }
  function planSetMinutes(mins) {
    const v = [5, 10, 20].indexOf(Number(mins)) !== -1 ? Number(mins) : 0;
    try { localStorage.setItem('noor_plan_minutes_v1', String(v)); } catch (e) {}
    renderHome();
  }
  function planPostpone(kind) {
    if (!window.NoorPlan) return;
    window.NoorPlan.postpone(kind);
    toast('أُجّلت لليوم التالي دون تراكم');
    renderHome();
  }
  function planShrink(on) {
    if (!window.NoorPlan) return;
    window.NoorPlan.shrinkToday(on);
    toast(on ? 'يوم خفيف: المراجعة أولًا ولا جديد اليوم' : 'عدنا لليوم الكامل');
    renderHome();
  }
  function planAddCustom() {
    if (!window.NoorPlan) return;
    const titleEl = document.getElementById('plan-custom-title');
    const surahEl = document.getElementById('plan-custom-surah');
    const title = titleEl ? titleEl.value.trim() : '';
    const surah = surahEl ? Number(surahEl.value) || 0 : 0;
    const res = window.NoorPlan.addCustomTask(
      title || (surah ? 'قراءة سورة ' + window.NoorPlan.surahName(surah) : ''), surah);
    if (!res.ok) { toast('اكتب عنوان المهمة أولًا'); return; }
    toast('أُضيفت مهمة خاصة لليوم');
    renderHome();
  }
  function planToggleCustom(id) {
    if (!window.NoorPlan) return;
    const res = window.NoorPlan.toggleCustomTask(id);
    if (res.ok) toast(res.done ? 'أحسنت، أُنجزت مهمة اليوم الخاصة' : 'أُعيدت المهمة لليوم');
    renderHome();
  }
  function planRemoveCustom(id) {
    if (!window.NoorPlan) return;
    window.NoorPlan.removeCustomTask(id);
    toast('حُذفت المهمة الخاصة');
    renderHome();
  }
  function planResetToday() {
    if (!window.NoorPlan) return;
    window.NoorPlan.resetToday();
    toast('أُعيد ضبط اليوم: لا تخفيف ولا تأجيلات');
    renderHome();
  }


  // «مطلوب النهارده» الموحد: لمحة واحدة هادئة من يومي + الورد +
  // خطة الحفظ + الأذكار + الوقفة. لا عدّاد صفر ولا سلسلة موتّرة،
  // وكل سطر زر يفتح مكانه. أي وحدة غائبة تُحذف سطرها بصمت.
  function todayCardHtml() {
    try {
      const rows = [];
      let pending = 0;
      function row(label, sub, route, btn) {
        rows.push('<div class="today-row"><div style="flex:1;min-width:160px"><b>' + label + '</b>' +
          '<div class="mut" style="font-size:0.83rem">' + sub + '</div></div>' +
          '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.go(\'' + route + '\')">' + btn + '</button></div>');
      }
      if (window.NoorWorship && window.NoorWorship.todaySummary) {
        const w = window.NoorWorship.todaySummary();
        if (w.excused) {
          row('الصلوات والأهداف', 'اليوم عذر — موقوفة دون ضغط', 'worship', 'يومي');
        } else {
          const leftP = Math.max(0, w.prayersTotal - w.prayed);
          const leftG = Math.max(0, w.goalsTotal - w.goalsDone);
          if (leftP || leftG) pending++;
          row('الصلوات والأهداف',
            'صلوات <bdi dir="ltr">' + N(w.prayed) + ' / ' + N(w.prayersTotal) + '</bdi>' +
            (w.goalsTotal ? ' · أهداف <bdi dir="ltr">' + N(w.goalsDone) + ' / ' + N(w.goalsTotal) + '</bdi>' : '') +
            (w.qadaTotal > 0 ? ' · قضاء متبقٍّ ' + N(w.qadaTotal) : ''),
            'worship', 'افتح يومي');
        }
      }
      if (window.NoorQuran && window.NoorQuran.getKhatmahSummary) {
        const ks = window.NoorQuran.getKhatmahSummary();
        if (ks.active && !ks.isDone) {
          pending++;
          row('ورد الختمة', 'اليوم: صـ <bdi dir="ltr">' + N(ks.fromPage) + ' – ' + N(ks.toPage) +
            '</bdi> · أتممت <bdi dir="ltr">' + N(ks.pct) + '%</bdi>', 'khatmah', 'الورد');
        } else if (ks.active && ks.isDone) {
          row('ورد الختمة', 'مبارك إتمام الختمة ✓', 'khatmah', 'الختمة');
        }
      }
      if (window.NoorPlan) {
        const t = window.NoorPlan.getToday();
        if (t.hasPlan) {
          const parts = [];
          if (t.sabqi) parts.push('سبقي: ' + escHtml(t.sabqi.rangeLabel));
          if (t.manzil) parts.push('منزل: ' + escHtml(t.manzil.rangeLabel));
          if (t.sabaq) parts.push('سبق جديد: ' + escHtml(t.sabaq.rangeLabel));
          const customLeft = (t.custom || []).filter(function (c) { return !c.done; }).length;
          if (customLeft) parts.push(N(customLeft) + ' مهمة خاصة');
          if (parts.length) pending++;
          const firstTask = t.sabqi || t.manzil || t.sabaq;
          rows.push('<div class="today-row"><div style="flex:1;min-width:160px"><b>حفظ ومراجعة اليوم</b>' +
            '<div class="mut" style="font-size:0.83rem">' +
            (parts.length ? parts.join(' · ') + ' (~' + N(t.totalEstMinutes) + ' دقيقة)'
              : (t.restDay ? 'يوم راحة من الجديد، ولا مراجعة مستحقة' : 'لا شيء مستحق اليوم — أحسنت')) +
            '</div></div>' +
            (firstTask
              ? '<a class="btn btn-outline hm-sm-btn" href="' + escHtml(firstTask.href) + '">ابدأ</a>'
              : '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.go(\'mushaf\')">المصحف</button>') +
            '</div>');
        }
      }
      if (window.NoorAdhkar && window.NoorAdhkar.getTimeAdhkarProgress) {
        const a = window.NoorAdhkar.getTimeAdhkarProgress();
        if (a.total > 0) {
          if (a.done < a.total) pending++;
          row(a.label, a.done >= a.total ? 'أتممتها ✓ تقبّل الله'
            : 'أتممت <bdi dir="ltr">' + N(a.done) + ' / ' + N(a.total) + '</bdi> (' + N(a.pct) + '%)',
            'adhkar', 'الأذكار');
        } else {
          rows.push('<div class="today-row"><div style="flex:1;min-width:160px"><b>أذكار الوقت</b>' +
            '<div class="mut" id="today-adhkar-sub" style="font-size:0.83rem">أذكار الصباح والمساء بعدّاد هادئ</div></div>' +
            '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.go(\'adhkar\')">الأذكار</button></div>');
        }
      }
      if (window.NoorSeasonsZakat && window.NoorSeasonsZakat.todayRowData) {
        const ramadanRow = window.NoorSeasonsZakat.todayRowData();
        if (ramadanRow) { pending++; row(ramadanRow.label, ramadanRow.sub, ramadanRow.route, ramadanRow.btn); }
      }
      row('وقفة مع آية', 'تدبر قصير: قراءة ← فهم ← عمل ← تأمل', 'athar', 'الوقفة');
      return '<div class="card hm-today-card">' +
        '<div class="row" style="gap:8px"><b style="font-size:0.98rem">' + icon('target', 17) +
        ' مطلوب النهارده</b><span class="mut" style="font-size:0.83rem">' +
        (pending ? 'خطوات هادئة، واحدة واحدة' : 'يومك مكتمل في الأساسيات ✓') + '</span></div>' +
        rows.join('') + '</div>';
    } catch (e) {
      return '';
    }
  }

  function serviceTile(route, label, sub, ic, keywords) {
    return '<button class="service-tile" type="button" data-service-name="' + escHtml(label + ' ' + sub + (keywords ? ' ' + keywords : '')) +
      '" onclick="NoorApp.go(\'' + route + '\')"><span class="qic">' + ic +
      '</span><span><b>' + label + '</b><small>' + sub + '</small></span></button>';
  }
  function filterServices(query) {
    const q = String(query || '').trim();
    let visible = 0;
    document.querySelectorAll('[data-service-name]').forEach(function (el) {
      const show = !q || el.getAttribute('data-service-name').indexOf(q) !== -1;
      el.hidden = !show;
      if (show) visible++;
    });
    document.querySelectorAll('[data-service-group]').forEach(function (group) {
      const hasMatch = !!group.querySelector('[data-service-name]:not([hidden])');
      group.hidden = !hasMatch;
      // المجموعات المطوية تُفتح أثناء البحث حتى تصل النتيجة بضغطة،
      // وتعود مطوية عند مسح البحث حفاظًا على هدوء الرئيسية.
      if (group.tagName === 'DETAILS') group.open = !!q && hasMatch;
    });
    const empty = document.querySelector('.service-empty');
    if (empty) empty.hidden = visible !== 0;
  }

  async function renderHome() {
    const app = document.getElementById('app');
    const myRouteGen = routeGen;
    const now = new Date();
    const dayIdx = Math.floor(now.getTime() / 86400000);
    let nextPrayer = null;
    try {
      if (window.NoorPrayer && window.NoorPrayer.getNextPrayerInfo) {
        nextPrayer = window.NoorPrayer.getNextPrayerInfo();
      }
    } catch (e) {}

    // وضع الأطفال: رئيسية مقفلة بسيطة بدل الرئيسية الكاملة.
    if (window.NoorModes && window.NoorModes.isKids()) {
      app.innerHTML = window.NoorModes.kidsHomeHtml(nextPrayer);
      return;
    }

    // 1. Compact Date Strip & Next Prayer Card
    const homeTz = (window.NoorPrayer && window.NoorPrayer.timeZone) ? window.NoorPrayer.timeZone() : undefined;
    const hijriStr = formatDateSafe(now, 'islamic-umalqura', homeTz);
    const gregStr = formatDateSafe(now, 'gregory');
    let skyName = 'isha';
    let skyNight = '1';
    let homeCity = '';
    let homeQibla = null;
    let homeSunrise = '';
    try {
      if (window.NoorPrayer) {
        if (window.NoorPrayer.skyState) skyName = window.NoorPrayer.skyState();
        if (window.NoorPrayer.skyIsNight) skyNight = window.NoorPrayer.skyIsNight() ? '1' : '0';
        if (window.NoorPrayer.cityName) homeCity = window.NoorPrayer.cityName();
        if (window.NoorPrayer.qiblaDeg) homeQibla = window.NoorPrayer.qiblaDeg();
        if (window.NoorPrayer.sunriseTime) homeSunrise = window.NoorPrayer.sunriseTime();
      }
    } catch (e) {}
    const kaabaSvg = (window.NoorPrayer && window.NoorPrayer.kaabaSvg) ? window.NoorPrayer.kaabaSvg() : '';
    const heroStars = (window.NoorPrayer && window.NoorPrayer.skyStars) ? window.NoorPrayer.skyStars() : '';
    const heroCard =
      '<button class="ph ph-home" type="button" data-sky="' + skyName + '" data-night="' + skyNight + '" onclick="NoorApp.go(\'prayer\')">' +
        '<div class="ph-sky"></div>' +
        '<div class="ph-stars">' + heroStars + '</div>' +
        '<div class="ph-moon"></div>' +
        '<div class="ph-in">' +
          '<div class="ph-top">' +
            '<div><div class="ph-city">' + (homeCity ? escHtml(homeCity) : 'مواقيت الصلاة') + '</div>' +
              '<div class="ph-hij"><bdi>' + toArDigits(hijriStr) + '</bdi></div></div>' +
            '<div class="ph-qib"><div class="ph-deg">القبلة ' + (homeQibla === null ? '—' : '<bdi dir="ltr">' + toArDigits(String(homeQibla)) + '°</bdi>') + '</div></div>' +
          '</div>' +
          '<div class="ph-mid">' +
            '<div><div class="ph-lbl">الصلاة القادمة</div>' +
              '<div class="ph-nm" id="home-np-name">' + (nextPrayer ? (nextPrayer.displayName || nextPrayer.name) : 'مواقيت الصلاة') + '</div>' +
              '<div class="ph-pills">' +
                '<div class="ph-pill" id="home-np-cd">' + (nextPrayer ? (nextPrayer.elapsed ? '<bdi>' + toArDigits(nextPrayer.elapsed.text) + '</bdi>' : 'باقي <bdi>' + nextPrayer.countdownShort + '</bdi>') : 'عرض المواقيت') + '</div>' +
                (homeSunrise ? '<div class="ph-pill">الشروق <bdi dir="ltr">' + toArDigits(homeSunrise) + '</bdi></div>' : '') +
              '</div></div>' +
            '<div class="ph-time" id="home-np-time">' + (nextPrayer ? '<bdi dir="ltr">' + toArDigits(nextPrayer.time) + '</bdi>' : '') + '</div>' +
          '</div>' +
        '</div>' +
        kaabaSvg +
      '</button>';

    // 2. Compact Verse of the Day Card
    const ayahCard =
      '<div class="card hm-ayah-card">' +
        '<div class="hm-kicker">آية اليوم</div>' +
        '<div id="home-ayah" class="quran-text hm-ayah-text" translate="no">…</div>' +
        '<small id="home-ayah-ref" class="mut"></small>' +
      '</div>';

    // 3. Compact Continue Reading Card
    const lastMatch = typeof S.last === 'string' ? S.last.match(/^(\d{1,3})-(\d{1,3})$/) : null;
    const continueTarget = lastMatch ? (Math.max(1, Math.min(114, Number(lastMatch[1]))) + '-' + Math.max(1, Number(lastMatch[2]))) : '1-1';
    const continueParts = continueTarget.split('-');
    const estPct = Math.max(0, Math.min(100, Math.round(((Number(S.mp) || 1) / 604) * 100)));
    const continueSub = lastMatch
      ? 'سورة <bdi dir="ltr">' + N(continueParts[0]) + '</bdi> · الآية <bdi dir="ltr">' + N(continueParts[1] || 1) + '</bdi> · <bdi dir="ltr">' + N(estPct) + '%</bdi> من المصحف'
      : 'سُورَةُ ٱلْفَاتِحَةِ · الآية 1 · 0% من المصحف';
    const resumeKindLabels = { read: 'قراءة', listen: 'استماع', tafsir: 'تفسير' };
    const resumeRows = sanitizeResume(S.resume).map(function (x) {
      const when = x.ts ? new Date(x.ts).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short' }) : '';
      return '<button class="resume-row" type="button" onclick="NoorApp.resumeOpen(\'' + x.kind + '\',' + x.surah + ',' + x.ayah + ')">' +
        '<span class="badge">' + resumeKindLabels[x.kind] + '</span>' +
        '<span style="flex:1;text-align:start">سورة <bdi dir="ltr">' + N(x.surah) + '</bdi> · الآية <bdi dir="ltr">' + N(x.ayah) + '</bdi></span>' +
        (when ? '<span class="mut" style="font-size:0.78rem">' + escHtml(when) + '</span>' : '') +
        '</button>';
    }).join('');
    const continueCard =
      '<div class="card hm-continue">' +
        '<div class="row" style="margin-bottom:8px">' +
          '<b>' + icon('bookOpen', 17) + ' متابعة القراءة</b>' +
          '<span class="mut" id="home-last-label" style="font-size:0.84rem">' + continueSub + '</span>' +
        '</div>' +
        '<button class="btn hm-cta-full" type="button" onclick="NoorApp.go(\'quran\',\'' + escHtml(continueTarget) + '\')">' + icon('play', 16) + ' اقرأ الآن</button>' +
        (resumeRows
          ? '<div class="mut" style="margin:10px 0 4px;font-size:0.84rem;font-weight:700">استئناف الجلسة — آخر مواضعك</div>' + resumeRows
          : '') +
      '</div>';

    // 4. Compact Smart Memorization Card
    let tasmieStreakLine = '';
    let tasmieFocusLink = '';
    try {
      if (window.NoorTasmieStore) {
        const tsSum = window.NoorTasmieStore.getSummary();
        if (tsSum.totalSessions > 0) {
          tasmieStreakLine = '<span class="badge">' +
            (tsSum.currentStreak > 0 ? 'سلسلة ' + N(tsSum.currentStreak) + ' يوم · ' : '') +
            N(tsSum.totalSessions) + ' جلسة</span>';
        }
        if (tsSum.topRecurring && tsSum.topRecurring.length) {
          const topErr = tsSum.topRecurring[0];
          tasmieFocusLink = '<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:0.82rem">' +
            '<span class="mut">أكثر موضع للمراجعة: <b>' + escHtml(topErr.surahName) + ' · آية ' + N(topErr.ayah) + '</b> (' + N(topErr.count) + '×)</span>' +
            '<a class="btn btn-outline hm-sm-btn" href="./tarteel-test.html?surah=' + topErr.surah + '&from=' + topErr.ayah + '&to=' + topErr.ayah + '">سمّع الموضع</a>' +
          '</div>';
        }
      }
    } catch (e) {}

    const tasmieCard =
      '<div class="card hm-tasmie">' +
        '<div class="row" style="gap:8px">' +
          '<div style="flex:1;min-width:170px">' +
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
              '<b style="font-size:0.95rem">' + icon('beads', 17) + ' التسميع الذكي من الحفظ</b>' +
              tasmieStreakLine +
            '</div>' +
            '<div class="mut" style="font-size:0.8rem;margin-top:2px">يتابعك كلمة بكلمة</div>' +
          '</div>' +
          '<div class="actions-row" style="margin-top:0">' +
            '<a class="btn btn-outline hm-sm-btn" href="./tarteel-test.html">ابدأ التسميع</a>' +
            '<a class="btn btn-outline hm-sm-btn" href="./hifz-test.html">' + icon('award', 14) + ' اختبر حفظك</a>' +
            '<a class="btn btn-outline hm-sm-btn" href="./tarteel-test.html?mode=finder">' + icon('search', 14) + ' بالصوت</a>' +
          '</div>' +
        '</div>' +
        tasmieFocusLink +
      '</div>';

    // 5. Compact Daily Wird Card
    let khatmahCard = '';
    try {
      if (window.NoorQuran && window.NoorQuran.getKhatmahSummary) {
        const ks = window.NoorQuran.getKhatmahSummary();
        if (ks.active) {
          khatmahCard =
            '<div class="card hm-wird">' +
              '<div class="row" style="margin-bottom:6px">' +
                '<b style="font-size:0.94rem">' + icon('target', 17) + ' ورد اليوم (<bdi dir="ltr">' + N(ks.pct) + '%</bdi>)</b>' +
                '<span class="mut" style="font-size:0.8rem"><bdi dir="ltr">' + N(ks.completedPages) + ' / 604</bdi> صفحة</span>' +
              '</div>' +
              '<div class="progress-bar" role="progressbar" aria-label="تقدم الختمة" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + ks.pct + '" style="height:8px;margin:4px 0 8px"><div class="progress-fill" style="width:' + ks.pct + '%"></div></div>' +
              '<div class="row">' +
                '<span class="mut" style="font-size:0.8rem">' + (ks.isDone ? 'مبارك إتمام الختمة!' : 'اليوم: صـ <bdi dir="ltr">' + N(ks.fromPage) + ' – ' + N(ks.toPage) + '</bdi>') + '</span>' +
                '<div class="actions-row" style="margin-top:0">' +
                  (ks.isDone ? '' : '<button class="btn hm-sm-btn" type="button" onclick="NoorApp.go(\'mushaf\',\'' + ks.fromPage + '\')">اقرأ الورد</button>') +
                  '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.go(\'khatmah\')">التفاصيل</button>' +
                '</div>' +
              '</div>' +
            '</div>';
        } else {
          khatmahCard =
            '<div class="card hm-wird row">' +
              '<div><b style="font-size:0.94rem">' + icon('target', 17) + ' ورد اليوم والختمة</b><div class="mut" style="font-size:0.8rem">ورد يومي بلا إنترنت</div></div>' +
              '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.go(\'khatmah\')">ابدأ ختمة</button>' +
            '</div>';
        }
      }
    } catch (e) {}

    const timeAdhkarLabel = (now.getHours() >= 4 && now.getHours() < 15) ? 'أذكار الصباح' : 'أذكار المساء';
    const timeAdhkarCard =
      '<div class="card hm-adhkar-card">' +
        '<div class="row" style="margin-bottom:4px">' +
          '<b style="font-size:0.94rem">' + icon('sunrise', 17) + ' <span id="home-adhkar-lbl">' + timeAdhkarLabel + '</span></b>' +
          '<span class="mut" id="home-adhkar-pct" style="font-size:0.84rem">أذكار اليوم</span>' +
        '</div>' +
        '<div class="hm-adhkar-bar" role="progressbar" aria-label="تقدم أذكار الوقت" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="home-adhkar-bar"><i id="home-adhkar-fill" style="width:0%"></i></div>' +
        '<div class="row">' +
          '<span class="mut" id="home-adhkar-sub" style="font-size:0.82rem">عدّاد تفاعلي</span>' +
          '<button class="btn hm-sm-btn" type="button" onclick="NoorApp.go(\'adhkar\',\'1\')">تابع الأذكار</button>' +
        '</div>' +
      '</div>';

    const atharCard =
      '<div class="card hm-athar-card">' +
        '<div class="row" style="margin-bottom:4px">' +
          '<b style="font-size:0.94rem">' + icon('sparkles', 17) + ' وقفة مع آية</b>' +
          '<span class="mut" id="home-athar-ref" style="font-size:0.84rem">آية اليوم</span>' +
        '</div>' +
        '<div class="row">' +
          '<span class="mut" id="home-athar-sub" style="font-size:0.82rem">دقائق من التدبر</span>' +
          '<button class="btn hm-sm-btn" type="button" onclick="NoorApp.go(\'athar\')">ابدأ الوقفة</button>' +
        '</div>' +
      '</div>';

    const homeCardHtml = {
      today: todayCardHtml(),
      plan: sanitizeHomeCards(S.homeCards).indexOf('plan') !== -1 ? planCardHtml() : '',
      worship: window.NoorWorship ? window.NoorWorship.todayBoardHtml() : '',
      adhkar: timeAdhkarCard,
      athar: atharCard,
      khatmah: khatmahCard,
      continue: continueCard,
      ayah: '<div class="home-ayah-card">' +
        '<div id="home-ayah" class="home-ayah-text">…</div>' +
        '<small id="home-ayah-ref" class="mut"></small>' +
      '</div>',
      tasmie: tasmieCard,
      daily:
        '<div class="card hm-daily">' +
          '<b style="font-size:0.92rem">' + icon('scroll', 16) + ' حديث اليوم (صحيح)</b>' +
          '<div id="home-hadith" style="margin-top:4px;font-size:0.9rem;line-height:1.8">…</div>' +
          '<small id="home-hadith-ref" class="mut"></small>' +
        '</div>' +
        '<div class="card hm-daily">' +
          '<b style="font-size:0.92rem">' + icon('sparkles', 16) + ' ذكر اليوم</b>' +
          '<div id="home-dhikr" style="margin-top:4px;font-size:0.9rem;line-height:1.8">…</div>' +
          '<small id="home-dhikr-ref" class="mut"></small>' +
        '</div>'
    };
    const orderedIds = sanitizeHomeCards(S.homeCards)
      .filter(function (id) { return !!homeCardHtml[id]; });
    const primaryHomeCards = orderedIds.slice(0, 3)
      .map(function (id) { return homeCardHtml[id]; }).join('');
    const extraHomeCards = orderedIds.slice(3)
      .map(function (id) { return homeCardHtml[id]; }).join('');

    app.innerHTML =
      '<h1 class="sr-only">نور الإسلام – الرئيسية</h1>' +
      heroCard +
      (now.getDay() === 5
        ? '<div class="card hm-friday"><div class="row"><b>' + icon('bookOpen', 17) + ' سورة الكهف — نور الجمعة</b>' +
          '<button class="btn hm-sm-btn" type="button" onclick="NoorApp.go(\'quran\',\'18-1\')">اقرأها</button></div>' +
          '<p class="mut" style="margin:6px 0 0">من قرأ سورة الكهف يوم الجمعة أضاء له من النور ما بين الجمعتين. <small>(رواه الحاكم والبيهقي)</small></p></div>'
        : '') +
      (window.NoorSeasonsZakat ? window.NoorSeasonsZakat.homeCardHtml() : '') +
      (window.NoorSeasonsZakat ? window.NoorSeasonsZakat.hawlHomeHtml() : '') +
      '<div class="home-primary">' + primaryHomeCards + '</div>' +
      (extraHomeCards
        ? '<details class="home-more calm-disclosure"><summary>المزيد من بطاقاتك</summary>' +
          '<div class="home-more-body">' + extraHomeCards + '</div></details>'
        : '') +
      '<section class="services" aria-label="خدمات التطبيق">' +
      '<div class="sec-head">كل الخدمات</div>' +
      '<label class="service-search"><span class="sr-only">ابحث في الخدمات</span>' +
        '<input type="search" placeholder="ابحث عن خدمة…" oninput="NoorApp.filterServices(this.value)"></label>' +
      '<div class="service-group" data-service-group><h2>قرآن وحفظ</h2><div class="service-grid">' +
        serviceTile('mushaf','المصحف','604 صفحة',IC_MUSHAF) +
        serviceTile('quran','القرآن','قراءة وتفسير',icon('bookOpen',22)) +
        serviceTile('khatmah','الختمة','ورد يومي وخطة قراءة',icon('target',22),'ختم ختمة ورد اليوم خطة قراءة جزء صفحات متابعة') +
        serviceTile('mutashabihat','المتشابهات','مواضع متشابهة',icon('target',22)) +
        serviceTile('athar','وقفة مع آية','تدبر قصير',icon('sparkles',22)) +
        '<a class="service-tile" data-service-name="التسميع الذكي حفظ اختبار" href="./tarteel-test.html"><span class="qic">' + icon('beads',22) + '</span><span><b>التسميع الذكي</b><small>حفظ ومتابعة</small></span></a>' +
        '<a class="service-tile" data-service-name="اختبر حفظك اختبار" href="./hifz-test.html"><span class="qic">' + icon('award',22) + '</span><span><b>اختبر حفظك</b><small>استرجاع وتدريب</small></span></a>' +
      '</div></div>' +
      '<div class="service-group" data-service-group><h2>عبادة يومية</h2><div class="service-grid">' +
        serviceTile('prayer','مواقيت الصلاة','أذان وتنبيه',icon('moon',22)) +
        serviceTile('worship','يومي','صلوات وأهداف',icon('target',22)) +
        serviceTile('zakat','الزكاة','صدقة وحول',icon('heart',22)) +
        serviceTile('adhkar','الأذكار','صباح ومساء',IC_ADHKAR) +
        serviceTile('tasbeeh','المسبحة','عدّاد التسبيح',IC_TASBEEH) +
        serviceTile('qibla','القبلة','اتجاه الكعبة',IC_QIBLA) +
        serviceTile('duas','الأدعية','أدعية مأثورة',icon('heart',22)) +
        serviceTile('mood','حاسس بإيه؟','آية ودعاء لحالتك',icon('sparkles',22)) +
        (window.NoorSeasonsZakat && window.NoorSeasonsZakat.currentPhase()
          ? serviceTile('season','وضع رمضان','ورد وقيام',icon('moon',22)) : '') +
      '</div></div>' +
      '<details class="service-group service-disclosure calm-disclosure" data-service-group><summary>أدوات أخرى</summary><div class="service-grid">' +
        serviceTile('hadith','الحديث','البخاري ومسلم',icon('scroll',22)) +
        serviceTile('seerah','السيرة','سيرة نبوية',icon('moon',22)) +
        serviceTile('names','الأسماء','الأسماء الحسنى',icon('sparkles',22)) +
        serviceTile('quiz','الاختبار','اختبر معلوماتك',icon('award',22)) +
        '<button class="service-tile" type="button" data-service-name="الاستماع قوائمي تلاوة" onclick="NoorApp.go(\'quran\',\'listen\')"><span class="qic">' + icon('play',22) + '</span><span><b>الاستماع</b><small>تلاوة وقوائم</small></span></button>' +
        serviceTile('search','بحث','قرآن وحديث',icon('search',22)) +
      '</div></details>' +
      '<details class="service-group service-disclosure calm-disclosure" data-service-group><summary>الإعدادات</summary><div class="service-grid">' +
        serviceTile('settings','الإعدادات','مظهر وبيانات',icon('settings',22)) +
        serviceTile('downloads','التنزيلات','تلاوات وحديث أوفلاين',icon('download',22),'تنزيل تحميل أوفلاين مساحة حذف استكمال') +
        serviceTile('sources','المصادر والتراخيص','من أين جاء المحتوى',icon('bookOpen',22),'مصدر ترخيص خصوصية Tanzil') +
      '</div></details>' +
      // «محاسبة النفس» آخر خدمة في الصفحة بطلب المالك: موجودة
      // وقابلة للوصول والبحث، لكن لا تتصدر الواجهة ولا توتّر.
      '<details class="service-group service-disclosure calm-disclosure" data-service-group><summary>خاص</summary><div class="service-grid">' +
        serviceTile('khalwa','محاسبة النفس','دفتر مشفر',icon('lock',22)) +
      '</div></details>' +
      '<p class="mut service-empty" hidden>لا خدمة مطابقة.</p></section>';

    // Defer heavy JSON fetches slightly after first paint for <500ms mobile boot
    setTimeout(function () {
      if (myRouteGen !== routeGen) return;
      if (location.hash && location.hash !== '#home') return;
      if (window.NoorQuran) {
        window.NoorQuran.loadQuran().then(function (qData) {
          if (myRouteGen !== routeGen) return;
          const ay = window.NoorQuran.getAyahOfDay(dayIdx);
          const el = document.getElementById('home-ayah');
          const ref = document.getElementById('home-ayah-ref');
          if (el && ay) {
            el.textContent = formatQuranDisplay(ay.text);
            el.style.cursor = 'pointer';
            el.onclick = function () { go('quran', ay.surah + '-' + ay.ayah); };
            if (ref) ref.textContent = ay.surahName + ' – الآية ' + N(ay.ayah);
          }
          if (lastMatch) {
            const sn = Number(continueParts[0]) || 1;
            const an = Number(continueParts[1]) || 1;
            const sObj = qData.surahs[sn - 1];
            const safeAn = sObj ? Math.max(1, Math.min(sObj.ayahCount, an)) : an;
            const aObj = sObj && sObj.ayahs[safeAn - 1];
            const pg = aObj ? aObj.page : (Number(S.mp) || 1);
            const pct = Math.max(0, Math.min(100, Math.round((pg / 604) * 100)));
            const lbl = document.getElementById('home-last-label');
            if (sObj && lbl) lbl.textContent = sObj.name + ' · الآية ' + N(safeAn) + ' · ' + N(pct) + '% من المصحف';
          }
        }).catch(function () {});
      }

      if (window.NoorHadith) {
        window.NoorHadith.getDailyHadith(dayIdx).then(function (h) {
          if (myRouteGen !== routeGen) return;
          const el = document.getElementById('home-hadith');
          const ref = document.getElementById('home-hadith-ref');
          if (el && h) {
            el.innerHTML = window.NoorSearch ? window.NoorSearch.displayHtml(h.text) : h.text;
            if (ref) ref.textContent = h.sourceAr + ' · ' + h.bookAr + ' · حديث رقم ' + N(window.NoorHadith && window.NoorHadith.formatHadithNumber ? window.NoorHadith.formatHadithNumber(h.hadithnumber) : h.hadithnumber);
          }
        }).catch(function () {});
      }

      if (window.NoorAdhkar) {
        window.NoorAdhkar.loadAdhkar().then(function () {
          if (myRouteGen !== routeGen) return;
          if (window.NoorAdhkar.getTimeAdhkarProgress) {
            const p = window.NoorAdhkar.getTimeAdhkarProgress();
            const lEl = document.getElementById('home-adhkar-lbl');
            const pEl = document.getElementById('home-adhkar-pct');
            const fEl = document.getElementById('home-adhkar-fill');
            const sEl = document.getElementById('home-adhkar-sub');
            if (lEl) lEl.textContent = p.label;
            if (pEl) pEl.innerHTML = '<bdi dir="ltr">' + N(p.done) + ' / ' + N(p.total) + '</bdi> (' + N(p.pct) + '%)';
            if (fEl) fEl.style.width = p.pct + '%';
          const barEl = document.getElementById('home-adhkar-bar');
          if (barEl) barEl.setAttribute('aria-valuenow', String(p.pct));
            if (sEl) sEl.textContent = p.done >= p.total ? 'مبارك! أتممت ورد هذا الوقت اليوم' : 'متبقي ' + N(p.total - p.done) + ' من أذكار الحصن';
            const tEl = document.getElementById('today-adhkar-sub');
            if (tEl) tEl.textContent = p.done >= p.total ? 'أتممتها ✓ تقبّل الله'
              : 'أتممت ' + N(p.done) + ' / ' + N(p.total) + ' (' + N(p.pct) + '%)';
          }
          const d = window.NoorAdhkar.getDailyDhikr(dayIdx);
          const el = document.getElementById('home-dhikr');
          const ref = document.getElementById('home-dhikr-ref');
          if (el && d) {
            el.innerHTML = window.NoorSearch ? window.NoorSearch.displayHtml(d.text) : d.text;
            if (ref) ref.textContent = d.category;
          }
        }).catch(function () {});
      }

      if (window.NoorAthar) {
        window.NoorAthar.todayInfo().then(function (info) {
          if (myRouteGen !== routeGen || !info) return;
          const refEl = document.getElementById('home-athar-ref');
          const subEl = document.getElementById('home-athar-sub');
          if (refEl) refEl.textContent = info.entry.theme + ' · ' + info.ref;
          if (subEl) subEl.textContent = info.done && info.hasReflection
            ? 'أتممت وقفة اليوم وكتبت تأملك ✓'
            : info.done ? 'أتممت خطوة اليوم — بقي أن تكتب تأملك'
            : info.hasReflection ? 'كتبت تأملك — بقيت خطوة العمل'
            : 'قراءة ← فهم ← عمل ← تأمل، في دقائق ودون إنترنت';
        }).catch(function () {});
      }
    }, 120);
  }

  function renderSettings() {
    const app = document.getElementById('app');
    const normRec = window.NoorAudio ? window.NoorAudio.normalizeReciter(S.rec) : S.rec;
    const recOpts = window.NoorAudio
      ? Object.entries(window.NoorAudio.RECITERS).map(function (kv) {
          return '<option value="' + kv[0] + '" ' + (kv[0] === normRec ? 'selected' : '') + '>' + kv[1].name + '</option>';
        }).join('')
      : '';
    const methodOpts = window.NoorPrayer
      ? '<option value="auto" ' + (!S.mManual ? 'selected' : '') + '>تلقائي حسب الدولة' +
        (window.NoorPrayer.getMethodLabel ? ' (' + escHtml(window.NoorPrayer.getMethodLabel(S.m || 5)) + ')' : '') + '</option>' +
        window.NoorPrayer.METHODS.map(function (m) {
          return '<option value="' + m[0] + '" ' + (S.mManual && Number(S.m || 5) === m[0] ? 'selected' : '') + '>' + m[1] + '</option>';
        }).join('')
      : '';

    app.innerHTML =
      '<h1 class="page-title">' + icon('settings', 22) + ' الإعدادات</h1>' +
      '<div class="card" style="padding:12px 16px">' +
        '<div class="row"><b>نور الإسلام</b><span class="badge">الإصدار <bdi dir="ltr">' + (window.NoorUpdate ? window.NoorUpdate.APP_VERSION : '—') + '</bdi></span></div>' +
        '<p class="mut" style="margin:6px 0 0">بياناتك على جهازك: لا حسابات ولا إعلانات ولا تتبع. تفاصيل المصادر والخصوصية في «حول التطبيق» أسفل هذه الصفحة.</p>' +
      '</div>' +
      '<div class="card">' +
        '<div style="margin-bottom:12px">' +
          '<div style="margin-bottom:8px">المظهر العام</div>' +
          '<div class="theme-grid" role="group" aria-label="المظهر العام">' +
            '<button class="btn btn-outline ' + (S.theme === 'light' ? 'active' : '') + '" type="button" aria-pressed="' + (S.theme === 'light') + '" onclick="NoorApp.setTheme(\'light\');NoorApp.renderSettings()">' + icon('sun', 18) + ' النهاري</button>' +
            '<button class="btn btn-outline ' + (S.theme === 'sepia' ? 'active' : '') + '" type="button" aria-pressed="' + (S.theme === 'sepia') + '" onclick="NoorApp.setTheme(\'sepia\');NoorApp.renderSettings()">' + icon('fileText', 18) + ' الورقي</button>' +
            '<button class="btn btn-outline ' + (S.theme === 'dark' ? 'active' : '') + '" type="button" aria-pressed="' + (S.theme === 'dark') + '" onclick="NoorApp.setTheme(\'dark\');NoorApp.renderSettings()">' + icon('moon', 18) + ' الليلي</button>' +
          '</div>' +
        '</div>' +
        '<div style="margin-bottom:12px">' +
          '<div style="margin-bottom:8px">لون التمييز</div>' +
          '<div class="accent-grid" role="group" aria-label="لون التمييز">' +
            ACCENTS.map(function (a) {
              return '<button class="btn btn-outline accent-pick accent-' + a + (S.accent === a ? ' active' : '') + '" type="button" aria-pressed="' + (S.accent === a) + '" onclick="NoorApp.setAccent(\'' + a + '\')"><i aria-hidden="true"></i>' + ACCENT_LABELS[a] + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div style="margin-bottom:18px">' +
          '<div class="row"><span>حجم خط التطبيق</span><span class="badge" id="ui-fs-val">' + N(S.uiFs || 16) + 'px</span></div>' +
          '<input type="range" min="14" max="20" step="1" value="' + (S.uiFs || 16) + '" aria-label="حجم خط التطبيق" oninput="NoorApp.setUiFontSize(this.value)">' +
          '<div class="ui-fs-preview">معاينة: هكذا تبدو نصوص التطبيق وقوائمه.</div>' +
          '<p class="mut calm-hint">للواجهة فقط، مستقل عن خط القرآن، ويُحفظ تلقائيًا.</p>' +
        '</div>' +
        '<div style="margin-bottom:12px">' +
          '<div class="row"><span>حجم خط القرآن</span><span class="badge" id="fs-val">' + N(S.fs) + 'px</span></div>' +
          '<input type="range" min="16" max="42" step="1" value="' + S.fs + '" aria-label="حجم خط القرآن" oninput="NoorApp.setFontSize(this.value)">' +
          '<div id="fs-preview" class="quran-text fs-preview" translate="no">﴿بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ﴾</div>' +
          '<p class="mut" style="margin:4px 0 0">للقرآن والمصحف والتسميع، ويُحفظ تلقائيًا.</p>' +
        '</div>' +
        '<div class="row" style="margin-bottom:12px">' +
          '<span>طريقة عرض السورة</span>' +
          '<select aria-label="طريقة عرض السورة" onchange="NoorApp.S.mode=this.value;NoorApp.sv()">' +
            '<option value="ayah" ' + (S.mode === 'ayah' ? 'selected' : '') + '>آية بآية</option>' +
            '<option value="page" ' + (S.mode === 'page' ? 'selected' : '') + '>نص متصل</option>' +
          '</select>' +
        '</div>' +
      '</div>' +
      '<details class="card calm-disclosure settings-disclosure"><summary>خيارات متقدمة</summary><div class="disclosure-body">' +
      '<div class="card" style="border-color:var(--gold)">' +
        '<b>' + icon('beads', 18) + ' التسميع الذكي والبحث بالصوت</b>' +
        '<p class="mut">تتبع محلي للكلمات والتشكيل، دون إنترنت.</p>' +
        '<div class="actions-row">' +
          '<a class="btn" href="./tarteel-test.html">' + icon('play', 18) + ' التسميع الذكي والبحث بالصوت</a>' +
          '<a class="btn btn-outline" href="./hifz-test.html">' + icon('award', 18) + ' اختبر حفظك</a>' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="row" style="margin-bottom:12px">' +
          '<span>البسملة في سطر مستقل</span>' +
          '<button class="btn ' + (S.basmalaSep !== false ? 'btn-gold' : 'btn-outline') + '" type="button" aria-pressed="' + (S.basmalaSep !== false) + '" onclick="NoorApp.toggleBasmalaSep()">' + (S.basmalaSep !== false ? 'مفعّل' : 'موقوف') + '</button>' +
        '</div>' +
        '<div class="row" style="margin-bottom:12px">' +
          '<span>القارئ الافتراضي</span>' +
          '<select aria-label="القارئ الافتراضي" ' + (window.NoorAudio ? '' : 'disabled ') + 'onchange="window.NoorAudio && NoorAudio.setReciter(this.value)">' + recOpts + '</select>' +
        '</div>' +
        '<div class="row" style="margin-bottom:12px">' +
          '<span>مستوى صوت التلاوة</span>' +
          '<input type="range" min="0" max="1" step="0.1" value="' + S.vol + '" aria-label="مستوى الصوت" oninput="NoorApp.S.vol=+this.value;NoorApp.sv()">' +
        '</div>' +
        '<div class="row" style="margin-bottom:12px">' +
          '<span>طريقة حساب مواقيت الصلاة</span>' +
          '<select aria-label="طريقة حساب مواقيت الصلاة" onchange="NoorPrayer.setManualMethod(this.value)">' + methodOpts + '</select>' +
        '</div>' +
        '<div class="row">' +
          '<span>الاهتزاز اللمسي</span>' +
          '<button class="btn ' + (S.haptics !== false ? 'btn-gold' : 'btn-outline') + '" type="button" aria-pressed="' + (S.haptics !== false) + '" onclick="NoorApp.toggleHaptics()">' + (S.haptics !== false ? 'مفعّل' : 'موقوف') + '</button>' +
        '</div>' +
        '<div class="row" style="margin-top:12px">' +
          '<span>اسم المدينة من الإنترنت</span>' +
          '<button class="btn ' + (S.geoNameConsent === true ? 'btn-gold' : 'btn-outline') + '" type="button" aria-pressed="' + (S.geoNameConsent === true) + '" onclick="NoorApp.toggleGeoNameConsent()">' + (S.geoNameConsent === true ? 'مسموح' : 'غير مسموح') + '</button>' +
        '</div>' +
        '<p class="mut" style="margin-bottom:0">موقوف افتراضيًا. <details class="inline-more"><summary>اعرف المزيد</summary>عند السماح تُرسل الإحداثيات إلى nominatim.openstreetmap.org فقط بعيدًا عن المدن المعروفة، لجلب اسم المدينة. بدونه تعمل المواقيت محليًا.</details></p>' +
      '</div>' +
      '</div></details>' +
      '<details class="card calm-disclosure settings-disclosure"><summary>تخصيص وتنبيهات</summary><div class="disclosure-body">' +
      (window.NoorModes ? window.NoorModes.settingsCardHtml() : '') +
      (window.NoorPrayer && window.NoorPrayer.transparencyHtml ? window.NoorPrayer.transparencyHtml() : '') +
      '<div class="card">' +
        '<b>' + icon('home', 18) + ' تخصيص بطاقات الرئيسية</b>' +
        '<p class="mut">أول 3 بطاقات تظهر مباشرة، والباقي داخل «المزيد». الافتراضي يبدأ بالأساسيات («مطلوب النهارده» أولًا)، و«محاسبة النفس» آخر خدمة دائمًا ولا تصعد للرئيسية.</p>' +
        HOME_CARDS.slice().sort(function (a, b) {
          const list = sanitizeHomeCards(S.homeCards);
          const ia = list.indexOf(a), ib = list.indexOf(b);
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        }).map(function (id) {
          const list = sanitizeHomeCards(S.homeCards);
          const idx = list.indexOf(id);
          const shown = idx !== -1;
          return '<div class="row home-card-row">' +
            '<label style="display:inline-flex;align-items:center;gap:8px;min-height:44px;cursor:pointer">' +
              '<input type="checkbox" ' + (shown ? 'checked ' : '') + 'style="width:20px;height:20px" onchange="NoorApp.toggleHomeCard(\'' + id + '\')">' +
              '<span>' + HOME_CARD_LABELS[id] + '</span></label>' +
            '<span class="actions-row" style="margin-top:0">' +
              '<button class="btn btn-outline hm-sm-btn" type="button" aria-label="نقل ' + HOME_CARD_LABELS[id] + ' لأعلى" ' + (!shown || idx === 0 ? 'disabled ' : '') + 'onclick="NoorApp.moveHomeCard(\'' + id + '\',-1)">↑</button>' +
              '<button class="btn btn-outline hm-sm-btn" type="button" aria-label="نقل ' + HOME_CARD_LABELS[id] + ' لأسفل" ' + (!shown || idx === list.length - 1 ? 'disabled ' : '') + 'onclick="NoorApp.moveHomeCard(\'' + id + '\',1)">↓</button>' +
            '</span></div>';
        }).join('') +
        '<div class="actions-row"><button class="btn btn-outline" type="button" onclick="NoorApp.resetHomeCards()">إعادة الافتراضي</button>' +
        '<button class="btn btn-outline" type="button" onclick="window.NoorPrayer && NoorPrayer.previewAdhan()">' + icon('bell', 18) + ' معاينة شاشة الأذان</button></div>' +
      '</div>' +
      '<div class="card">' +
        '<b>' + icon('clock', 18) + ' أداة الشاشة الرئيسية (Widget)</b>' +
        '<p class="mut" style="margin-bottom:0">أضفها من قائمة Widgets في أندرويد.</p>' +
      '</div>' +
      (window.NoorPrayer && window.NoorPrayer.reliabilityCardHtml ? window.NoorPrayer.reliabilityCardHtml() : '') +
      (window.NoorReminders ? window.NoorReminders.renderSettingsCard() : '') +
      (window.NoorSeasonsZakat ? window.NoorSeasonsZakat.settingsCardHtml() : '') +
      '</div></details>' +
      '<details class="card calm-disclosure settings-disclosure"><summary>بياناتي وخصوصيتي</summary><div class="disclosure-body">' +
      (window.NoorKhalwa ? window.NoorKhalwa.settingsCardHtml() : '') +
      '<div class="card">' +
        '<b>' + icon('download', 18) + ' تصدير واستيراد بياناتي</b>' +
        '<p class="backup-warn">صدّر تقدّمك قبل حذف التطبيق أو تغيير الهاتف — الحذف يمسح بياناتك من الجهاز.</p>' +
        '<p class="mut">نسخة من بياناتك على جهازك. <details class="inline-more"><summary>اعرف المزيد</summary>' +
        'احتفظ بنسخة احتياطية من العلامات والمفضلة وألوان الآيات ووسومها وملاحظاتها ومواضع استئناف الجلسة وقوائم الاستماع وترتيب بطاقات الرئيسية ولون التمييز وموضع الختمة وعدادات التسبيح وتأملات «وقفة مع آية» وسجل «يومي» (بما فيه دفتر قضاء الصلوات وأيام العذر) ووضع الواجهة (كبار السن/الأطفال) وسجل وضع رمضان (تراويح/قيام) وحسابات الزكاة والحول وسجل الصدقة وخطة الحفظ (سبق/سبقي/منزل) وإحصائيات التسميع، أو استعدها على جهاز آخر. تسجيلات جلسات التسميع الصوتية لا تدخل النسخة (حجمها كبير) — شارك أي تسجيل من صفحة التسميع إن أردت الاحتفاظ به خارج الجهاز. دفتر «محاسبة النفس» يدخل النسخة مشفرًا فقط كما هو على الجهاز — كلمة مروره ليست فيها، ونسيانها يعني فقدان قيوده نهائيًا حتى مع وجود النسخة. الاستيراد استبدال كامل: نسخة قديمة بلا بعض البيانات تمسح مقابلها الحالي.</p></details></p>' +
        '<div class="actions-row">' +
          '<button class="btn" type="button" onclick="NoorApp.exportUserData()">' + icon('download', 18) + ' تصدير بياناتي (JSON)</button>' +
          '<button class="btn btn-outline" type="button" onclick="document.getElementById(\'import-file\').click()">' + icon('upload', 18) + ' استيراد بياناتي (JSON)</button>' +
          '<input id="import-file" type="file" accept=".json,application/json" style="display:none" onchange="NoorApp.importUserData(this)">' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<b>' + icon('download', 18) + ' إدارة التنزيلات والمساحة</b>' +
        '<p class="mut" style="margin-bottom:8px">المحتوى الأساسي محلي، والإضافي يُنزَّل عند أول استخدام.</p>' +
        '<div id="storage-panel-body" class="mut">جاري فحص المساحة والبيانات المحفوظة…</div>' +
        '<div class="actions-row" style="margin-top:10px">' +
          '<button class="btn" type="button" onclick="NoorApp.go(\'downloads\')">' + icon('download', 18) + ' فتح مدير التنزيلات</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorApp.clearAudioCache()">مسح ذاكرة الصوت</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorApp.clearTafsirCache()">مسح التفاسير المحفوظة</button>' +
        '</div>' +
      '</div>' +
      (window.NoorUpdate ? window.NoorUpdate.settingsCardHtml() : '') +
      '</div></details>' +
      '<details class="card calm-disclosure settings-disclosure"><summary>حول التطبيق</summary><div class="disclosure-body">' +
      '<div class="card">' +
        '<b>' + icon('bookOpen', 18) + ' المصادر والتراخيص</b>' +
        '<p class="mut">توثيق مصادر النص القرآني والتفاسير والأحاديث والأذكار، وما يعمل أوفلاين وما يحتاج إنترنت، وإفصاح الخصوصية.</p>' +
        '<button class="btn btn-outline" type="button" onclick="NoorApp.go(\'sources\')">عرض صفحة المصادر والتراخيص</button>' +
      '</div></div></details>';
    refreshStoragePanel();
    if (window.NoorPrayer && window.NoorPrayer.refreshReliabilityUi) window.NoorPrayer.refreshReliabilityUi();
  }

  async function refreshStoragePanel() {
    const holder = document.getElementById('storage-panel-body');
    if (!holder) return;
    const myGen = routeGen;
    let audioStats = { fileCount: 0, estBytes: 0, surahs: [], maxBytes: 250 * 1024 * 1024 };
    let hadithStats = { bukhariCached: 0, bukhariTotal: 97, muslimCached: 0, muslimTotal: 56, cachedCount: 0, totalBooks: 153, idbCount: 0, downloading: false };
    let estText = '';
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        if (est && typeof est.usage === 'number') {
          const usedMb = (est.usage / (1024 * 1024)).toFixed(1);
          const quotaMb = est.quota ? Math.round(est.quota / (1024 * 1024)) : 0;
          estText = 'المساحة المستخدمة للمتصفح/التطبيق: <b><bdi dir="ltr">' + N(usedMb) + ' MB</bdi></b>' + (quotaMb ? ' من أصل ~<bdi dir="ltr">' + N(quotaMb) + ' MB</bdi>' : '');
        }
      }
    } catch (e) {}

    try {
      if (window.NoorAudio && window.NoorAudio.getAudioCacheStats) {
        audioStats = await window.NoorAudio.getAudioCacheStats();
      }
    } catch (e) {}
    try {
      if (window.NoorHadith && window.NoorHadith.getOfflineStats) {
        hadithStats = await window.NoorHadith.getOfflineStats();
      }
    } catch (e) {}
    if (myGen !== routeGen) return;

    const audioMb = (audioStats.estBytes / (1024 * 1024)).toFixed(1);
    const maxMb = Math.round((audioStats.maxBytes || (250 * 1024 * 1024)) / (1024 * 1024));
    const audioPct = Math.min(100, Math.round((audioStats.estBytes / (audioStats.maxBytes || (250 * 1024 * 1024))) * 100));

    let surahRows = '';
    if (audioStats.surahs && audioStats.surahs.length) {
      const recitersMap = (window.NoorAudio && window.NoorAudio.RECITERS) || {};
      surahRows = '<div style="margin-top:8px">' + audioStats.surahs.slice(0, 8).map(function (it) {
        const mb = (it.estBytes / (1024 * 1024)).toFixed(1);
        const recName = (recitersMap[it.reciter] && recitersMap[it.reciter].name) ? recitersMap[it.reciter].name : it.reciter;
        const countLabel = it.expected ? (N(it.files) + '/' + N(it.expected) + ' آية') : (N(it.files) + ' آية');
        const completeness = !it.expected ? '' : (it.complete ? ' · مكتملة أوفلاين ✓' : ' · غير مكتملة');
        return '<div class="storage-row">' +
          '<span style="color:var(--text)">سورة ' + N(it.surah) + ' · ' + escHtml(recName) + ' · ' + countLabel + completeness + ' (~' + N(mb) + ' MB تقديريًا)</span>' +
          '<button class="btn btn-outline" style="min-height:44px;padding:4px 10px" type="button" onclick="NoorApp.deleteSurahFromSettings(\'' + escHtml(it.reciter) + '\',' + it.surah + ')">حذف</button>' +
        '</div>';
      }).join('') + (audioStats.surahs.length > 8 ? '<div class="mut" style="margin-top:6px">وغيرها ' + N(audioStats.surahs.length - 8) + ' سورة/قارئ (راجع تبويب «السور المنزّلة» في القرآن).</div>' : '') + '</div>';
    }

    const hPct = hadithStats.totalBooks ? Math.round((hadithStats.cachedCount / hadithStats.totalBooks) * 100) : 0;
    holder.innerHTML =
      (estText ? '<div style="margin-bottom:8px;color:var(--text)">' + estText + '</div>' : '') +
      '<div class="storage-row" style="display:block">' +
        '<div class="row"><b>التلاوات الصوتية المحمّلة</b><span><bdi dir="ltr">' + N(audioStats.fileCount) + '</bdi> آية · ~<bdi dir="ltr">' + N(audioMb) + ' / ' + N(maxMb) + ' MB</bdi></span></div>' +
        '<div class="mut" style="margin-top:4px;font-size:0.82rem">الحجم تقدير بالعينة' + (audioStats.sampleCount ? ' (عينة من ' + N(audioStats.sampleCount) + ' ملفًا موزعة على الذاكرة)' : '') + ' وليس قياسًا دقيقًا لكل ملف؛ ويُفرض حد ' + N(maxMb) + ' MB أثناء التنزيل نفسه.</div>' +
        '<div class="storage-bar"><i style="width:' + audioPct + '%"></i></div>' +
        surahRows +
      '</div>' +
      '<div class="storage-row" style="display:block;margin-top:8px">' +
        '<div class="row"><b>مكتبة الحديث أوفلاين (عند الطلب)</b><span>' + N(hadithStats.cachedCount) + ' / ' + N(hadithStats.totalBooks) + ' كتابًا (' + N(hPct) + '%)</span></div>' +
        '<div class="mut" style="margin-top:4px;font-size:0.82rem">البخاري: ' + N(hadithStats.bukhariCached) + '/' + N(hadithStats.bukhariTotal) + ' · مسلم: ' + N(hadithStats.muslimCached) + '/' + N(hadithStats.muslimTotal) + '</div>' +
        '<div class="mut hadith-dl-status" style="margin-top:4px;font-size:0.82rem" role="status" aria-live="polite"></div>' +
        '<div class="actions-row" style="margin-top:8px">' +
          '<button class="btn btn-outline" type="button" onclick="NoorApp.startHadithOfflineDl(\'ara-bukhari\')">تحميل صحيح البخاري</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorApp.startHadithOfflineDl(\'ara-muslim\')">تحميل صحيح مسلم</button>' +
          (hadithStats.idbCount > 0 ? '<button class="btn btn-outline" type="button" onclick="NoorApp.clearHadithOfflineCache()">مسح الكتب المحمّلة</button>' : '') +
        '</div>' +
      '</div>';
  }

  async function deleteSurahFromSettings(reciter, surahNum) {
    if (window.NoorAudio && window.NoorAudio.deleteSurahDownload) {
      // deleteSurahDownload confirms first (with estimated size) and
      // returns -1 on cancel, 0 when nothing was cached.
      const deleted = await window.NoorAudio.deleteSurahDownload(reciter, surahNum);
      if (deleted > 0) toast('تم حذف التلاوة من الذاكرة');
      else if (deleted === 0) toast('لا توجد ملفات محفوظة لهذه السورة بهذا القارئ');
      refreshStoragePanel();
    }
  }

  async function startHadithOfflineDl(ed) {
    if (!window.NoorHadith || !window.NoorHadith.downloadEditionOffline) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      toast('تحميل كتب الحديث يتطلب اتصالًا بالإنترنت في المرة الأولى.');
      return;
    }
    const title = ed === 'ara-muslim' ? 'صحيح مسلم' : 'صحيح البخاري';
    try {
      const setHadithStatus = function (html) {
        document.querySelectorAll('.hadith-dl-status').forEach(function (el) { el.innerHTML = html; });
      };
      setHadithStatus('جاري تحميل ' + title + ': 0%…');
      const res = await window.NoorHadith.downloadEditionOffline(ed, function (prog) {
        const pct = prog.total ? Math.floor((prog.done / prog.total) * 100) : 100;
        setHadithStatus('جاري تحميل ' + title + ': ' + N(pct) + '% — حُفظ ' + N(prog.done) + ' / ' + N(prog.total) + ' كتابًا' +
          (prog.failed ? ' · فشل ' + N(prog.failed) : '') + '… ' +
          '<span class="progress-bar" role="progressbar" aria-label="تقدم تحميل ' + title + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" style="display:block;height:8px;margin:6px 0"><span class="progress-fill" style="display:block;height:100%;width:' + pct + '%"></span></span>' +
          '<button class="btn btn-outline" style="min-height:44px;padding:2px 8px" type="button" onclick="NoorApp.cancelHadithOfflineDl()">إيقاف</button>');
      });
      if (res && res.reason === 'busy') {
        toast('يوجد تحميل قيد التنفيذ بالفعل');
        return;
      }
      if (res && res.reason === 'offline') {
        toast('تحميل كتب الحديث يتطلب اتصالًا بالإنترنت في المرة الأولى.');
        return;
      }
      // refreshStoragePanel rebuilds the panel; write the final,
      // truthful summary after it so failures stay visible by name.
      await refreshStoragePanel();
      if (location.hash === '#downloads') await renderDownloads();
      const el = document.querySelector('.hadith-dl-status');
      const failNote = res && res.failures && res.failures.length
        ? ' فشل: ' + res.failures.map(function (f) {
            return (f.ar || ('كتاب ' + N(f.bookId))) + ' (' + f.message + ')';
          }).join('؛ ') + '. أعد التحميل لإكمال الناقص فقط.'
        : '';
      if (res && res.aborted) {
        if (el) el.textContent = 'أُوقف التحميل. حُفظ ' + N(res.done) + ' / ' + N(res.total) + ' كتابًا من ' + title + ' على الجهاز.' + failNote;
        toast('تم إيقاف تحميل كتب الحديث — حُفظ ' + N(res.done) + ' كتابًا');
      } else if (res && res.failed) {
        if (el) el.textContent = 'حُفظ ' + N(res.done) + ' / ' + N(res.total) + ' كتابًا من ' + title + ' للقراءة دون إنترنت، ولم يكتمل الباقي.' + failNote;
        toast('حُفظ ' + N(res.done) + ' كتابًا وفشل ' + N(res.failed) + ' — لم يكتمل ' + title, 6500);
      } else if (res && res.total === 0) {
        if (el) el.textContent = title + ' محفوظ بالكامل على الجهاز بالفعل ✓';
        toast(title + ' محفوظ بالكامل بالفعل ✓');
      } else {
        if (el) el.textContent = 'تم حفظ ' + title + ' بالكامل (' + N(res ? res.done : 0) + ' كتابًا) للقراءة دون إنترنت ✓';
        toast('تم حفظ ' + title + ' للقراءة دون إنترنت ✓');
      }
    } catch (e) {
      const el = document.querySelector('.hadith-dl-status');
      if (el) el.textContent = 'تعذّر إكمال التحميل — تحقق من اتصال الإنترنت والمساحة المتاحة.';
      toast('تعذّر إكمال تحميل كتب الحديث');
      refreshStoragePanel();
    }
  }

  function cancelHadithOfflineDl() {
    if (window.NoorHadith && window.NoorHadith.cancelDownload) {
      window.NoorHadith.cancelDownload();
    }
  }

  async function clearHadithOfflineCache() {
    if (window.NoorHadith && window.NoorHadith.clearHadithCache) {
      let countNote = '';
      try {
        if (window.NoorHadith.getOfflineStats) {
          const hs = await window.NoorHadith.getOfflineStats();
          if (hs && hs.idbCount) countNote = '\nالكتب المحمّلة إضافيًا: ' + N(hs.idbCount) + ' كتابًا';
        }
      } catch (e) {}
      if (typeof window.confirm !== 'function' || !window.confirm(
        'مسح كتب الحديث المحمّلة إضافيًا من الجهاز؟' + countNote +
        '\nيُمسح من قاعدة البيانات المحلية ومن ذاكرة المتصفح معًا، وتبقى الأبواب المدمجة في التطبيق والتفاسير المحفوظة كما هي. يمكن إعادة التحميل عند وجود إنترنت.'
      )) return;
      try {
        await window.NoorHadith.clearHadithCache();
        toast('تم مسح كتب الحديث المحمّلة إضافيًا');
      } catch (e) {
        toast(e && e.message ? e.message : 'تعذّر مسح كتب الحديث بالكامل', 6500);
      }
      refreshStoragePanel();
    }
  }


  // مدير تنزيلات صريح: كل تنزيل اختياري ظاهر بمصدره وحجمه
  // ونسبته، ويُستكمل من حيث وقف ويُحذف سورةً سورة. لا تنزيل
  // صامت: الحجم التقديري والمصدر يظهران في تأكيد قبل البدء.
  async function renderDownloads() {
    const app = document.getElementById('app');
    const myGen = routeGen;
    app.innerHTML = '<h1 class="page-title">' + icon('download', 22) + ' مدير التنزيلات</h1>' +
      '<div class="card mut">جاري فحص ما على جهازك…</div>';
    let audioStats = { fileCount: 0, estBytes: 0, surahs: [], maxBytes: 250 * 1024 * 1024 };
    let hadithStats = { bukhariCached: 0, bukhariTotal: 97, muslimCached: 0, muslimTotal: 56, cachedCount: 0, totalBooks: 153, idbCount: 0 };
    try {
      if (window.NoorAudio && window.NoorAudio.getAudioCacheStats) audioStats = await window.NoorAudio.getAudioCacheStats();
    } catch (e) {}
    try {
      if (window.NoorHadith && window.NoorHadith.getOfflineStats) hadithStats = await window.NoorHadith.getOfflineStats();
    } catch (e) {}
    if (myGen !== routeGen) return;
    const reciters = (window.NoorAudio && window.NoorAudio.RECITERS) || {};
    const surahNames = (window.NoorPlan && window.NoorPlan.SURAH_NAMES) || [];
    const normRec = window.NoorAudio ? window.NoorAudio.normalizeReciter(S.rec) : S.rec;
    const audioMb = (audioStats.estBytes / (1024 * 1024)).toFixed(1);
    const maxMb = Math.round((audioStats.maxBytes || (250 * 1024 * 1024)) / (1024 * 1024));
    const audioPct = Math.min(100, Math.round((audioStats.estBytes / (audioStats.maxBytes || (250 * 1024 * 1024))) * 100));
    const recOpts = Object.entries(reciters).map(function (kv) {
      return '<option value="' + escHtml(kv[0]) + '"' + (kv[0] === normRec ? ' selected' : '') + '>' + escHtml(kv[1].name) + '</option>';
    }).join('');
    const surahOpts = surahNames.map(function (name, i) {
      return '<option value="' + (i + 1) + '">' + N(i + 1) + ' · ' + escHtml(name) + '</option>';
    }).join('');
    const rows = (audioStats.surahs || []).map(function (it) {
      const pct = it.expected ? Math.min(100, Math.floor((it.files / it.expected) * 100)) : 0;
      const mb = ((it.exactBytes || it.estBytes || 0) / (1024 * 1024)).toFixed(1);
      const recName = (reciters[it.reciter] && reciters[it.reciter].name) ? reciters[it.reciter].name : it.reciter;
      return '<div class="dl-row">' +
        '<div class="row" style="gap:8px"><b>سورة ' + escHtml(surahNames[it.surah - 1] || String(it.surah)) + '</b>' +
        '<span class="badge">' + (it.complete ? 'مكتملة أوفلاين ✓' : N(pct) + '%') + '</span></div>' +
        '<div class="mut" style="font-size:0.83rem">' + escHtml(recName) + ' · <bdi dir="ltr">' + N(it.files) + '/' + N(it.expected || it.files) +
        '</bdi> آية · ~<bdi dir="ltr">' + N(mb) + ' MB</bdi>' + (it.exactBytes ? '' : ' تقديريًا') +
        ' · المصدر: everyayah.com</div>' +
        '<div class="progress-bar" role="progressbar" aria-label="اكتمال سورة ' + escHtml(surahNames[it.surah - 1] || String(it.surah)) +
        '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" style="height:8px;margin:6px 0"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
        '<div class="actions-row" style="margin-top:2px">' +
        (it.complete ? '' : '<button class="btn hm-sm-btn" type="button" onclick="NoorApp.resumeSurahDownload(\'' + escHtml(it.reciter) + '\',' + it.surah + ')">استكمال التنزيل</button>') +
        '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorAudio.setReciter(\'' + escHtml(it.reciter) + '\');NoorAudio.play(' + it.surah + ',1)">استماع</button>' +
        '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.deleteSurahFromDownloads(\'' + escHtml(it.reciter) + '\',' + it.surah + ')">حذف</button>' +
        '</div></div>';
    }).join('');
    const hPct = hadithStats.totalBooks ? Math.round((hadithStats.cachedCount / hadithStats.totalBooks) * 100) : 0;
    app.innerHTML =
      '<h1 class="page-title">' + icon('download', 22) + ' مدير التنزيلات</h1>' +
      '<p class="page-lead">التلاوة تعمل بالإنترنت، والتنزيل اختيارك لسماعها دون إنترنت. كل تنزيل يظهر حجمه التقديري ومصدره قبل البدء، وتقدّمه من 0% إلى 100%، ويُستكمل من حيث وقف.</p>' +
      '<div id="dl-live" class="card" hidden><div id="dl-live-text" role="status" aria-live="polite">جاري التنزيل 0%…</div>' +
      '<div id="dl-live-bar" class="progress-bar" role="progressbar" aria-label="تقدم التنزيل" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" style="height:10px;margin-top:8px">' +
      '<div id="dl-live-fill" class="progress-fill" style="width:0%"></div></div></div>' +
      '<div class="card"><b>تنزيل سورة جديدة</b>' +
      '<div class="plan-setup" style="margin-top:8px">' +
      '<label>القارئ<select id="dl-reciter" aria-label="قارئ التنزيل">' + recOpts + '</select></label>' +
      '<label>السورة<select id="dl-surah" aria-label="سورة التنزيل">' + surahOpts + '</select></label>' +
      '<button id="dl-manager-start" class="btn hm-sm-btn" type="button" onclick="NoorApp.startSurahDownload()">نزّل السورة</button></div>' +
      '<p class="mut" style="margin:8px 0 0;font-size:0.83rem">المصدر: everyayah.com — ترخيص التسجيلات غير موثّق، وحقوقها لأصحابها (التفاصيل في <button class="linklike" type="button" onclick="NoorApp.go(\'sources\')">المصادر والتراخيص</button>). الحجم التقديري يظهر في رسالة التأكيد قبل أي تنزيل.</p></div>' +
      '<div class="card"><div class="row"><b>التلاوات على جهازك</b><span class="mut"><bdi dir="ltr">' + N(audioStats.fileCount) +
      '</bdi> آية · ~<bdi dir="ltr">' + N(audioMb) + ' / ' + N(maxMb) + ' MB</bdi> (' + N(audioPct) + '%)</span></div>' +
      '<div class="storage-bar"><i style="width:' + audioPct + '%"></i></div>' +
      (rows || '<p class="mut" style="margin:8px 0 0">لا تلاوات منزّلة بعد. اختر قارئًا وسورة أعلاه إن أردت السماع دون إنترنت.</p>') +
      (audioStats.fileCount ? '<div class="actions-row"><button class="btn btn-outline" type="button" onclick="NoorApp.clearAudioCache().then(function(){NoorApp.renderDownloads();})">مسح كل التلاوات</button></div>' : '') +
      '</div>' +
      '<div class="card"><div class="row"><b>كتب الحديث أوفلاين</b><span class="mut"><bdi dir="ltr">' + N(hadithStats.cachedCount) +
      ' / ' + N(hadithStats.totalBooks) + '</bdi> كتابًا (' + N(hPct) + '%)</span></div>' +
      '<div class="mut" style="font-size:0.83rem;margin-top:4px">البخاري: <bdi dir="ltr">' + N(hadithStats.bukhariCached) + '/' + N(hadithStats.bukhariTotal) +
      '</bdi> · مسلم: <bdi dir="ltr">' + N(hadithStats.muslimCached) + '/' + N(hadithStats.muslimTotal) +
      '</bdi> · المصدر عند الطلب: cdn.jsdelivr.net (fawazahmed0/hadith-api). إعادة الضغط تستكمل الناقص فقط.</div>' +
      '<div class="mut hadith-dl-status" style="margin-top:4px;font-size:0.83rem" role="status" aria-live="polite"></div>' +
      '<div class="actions-row">' +
      '<button class="btn btn-outline" type="button" onclick="NoorApp.startHadithOfflineDl(\'ara-bukhari\')">تنزيل/استكمال البخاري</button>' +
      '<button class="btn btn-outline" type="button" onclick="NoorApp.startHadithOfflineDl(\'ara-muslim\')">تنزيل/استكمال مسلم</button>' +
      (hadithStats.idbCount > 0 ? '<button class="btn btn-outline" type="button" onclick="NoorApp.clearHadithOfflineCache().then(function(){NoorApp.renderDownloads();})">حذف الكتب المنزّلة</button>' : '') +
      '</div></div>' +
      '<div class="card"><b>التفاسير الإضافية</b>' +
      '<p class="mut" style="margin:6px 0 0">الميسّر مدمج محليًا. الستة الإضافية تُجلب عند أول فتح من cdn.jsdelivr.net وتُحفظ على الجهاز؛ حذفها لا يمسّ الميسّر ولا كتب الحديث.</p>' +
      '<div class="actions-row"><button class="btn btn-outline" type="button" onclick="NoorApp.clearTafsirCache()">حذف التفاسير المحفوظة</button>' +
      '<button class="btn btn-outline" type="button" onclick="NoorApp.go(\'sources\')">المصادر والتراخيص</button></div></div>';
  }

  async function startSurahDownload() {
    const recEl = document.getElementById('dl-reciter');
    const surahEl = document.getElementById('dl-surah');
    if (!window.NoorAudio || !surahEl) return;
    await window.NoorAudio.downloadSurah(Number(surahEl.value) || 1,
      document.getElementById('dl-manager-start'), recEl ? recEl.value : null);
    if (location.hash === '#downloads') renderDownloads();
  }

  async function resumeSurahDownload(reciter, surahNum) {
    if (!window.NoorAudio) return;
    await window.NoorAudio.downloadSurah(surahNum, null, reciter);
    if (location.hash === '#downloads') renderDownloads();
  }

  async function deleteSurahFromDownloads(reciter, surahNum) {
    if (!window.NoorAudio) return;
    const deleted = await window.NoorAudio.deleteSurahDownload(reciter, surahNum);
    if (deleted > 0) toast('تم حذف التلاوة من الجهاز');
    if (location.hash === '#downloads') renderDownloads();
  }

  function renderSources() {
    const app = document.getElementById('app');
    app.innerHTML =
      '<h1 class="page-title">' + icon('bookOpen', 22) + ' المصادر والتراخيص</h1><p class="page-lead">اضغط أي بند لقراءة تفاصيله.</p>' +
      '<div class="card hero">' +
        '<div style="font-weight:700;color:#f4d97a">أمانة علمية وإفصاح صريح</div>' +
        '<p class="mut" style="margin:6px 0 0">نص القرآن مكتوب بالرسم العثماني المدني كما في مصحف المدينة (مثل: الصلوة، الزكوة، القرءان، إبرٰهيم)؛ وهذا هو رسم المصحف الصحيح وليس خطأً إملائيًا. ما لم نتحقق من ترخيصه مكتوب هنا «غير موثّق» صراحة، لا ندّعي له ترخيصًا حرًا.</p>' +
      '</div>' +
      '<div class="card">' +
        '<b>باختصار — الثقة والخصوصية</b>' +
        '<p class="mut"><b>يبقى على جهازك:</b> إعداداتك ومفضلتك وتقدمك وسجلاتك وموقعك المحفوظ؛ لا حسابات ولا إعلانات ولا تتبع ولا بيع بيانات.</p>' +
        '<p class="mut"><b>يخرج من جهازك فقط عند طلبك أو بإذنك:</b> تنزيل تلاوة أو تفسير أو حديث عند أول استخدام، وفحص تحديث صغير كل ٦ ساعات أثناء فتح التطبيق (ملف version.json فقط، دون أي معرّف عنك)، واسم مدينتك من الإحداثيات إن فعّلته بنفسك (موقوف افتراضيًا). التفاصيل بأسماء المضيفين في قسم الخصوصية أسفل هذه الصفحة.</p>' +
        '<p class="mut" style="margin-bottom:0"><b>النص القرآني:</b> الرسم العثماني من Tanzil 1.1 منقول حرفيًا دون تعديل (انظر بند «القرآن الكريم» أسفل)؛ وما لم نتحقق من ترخيصه مكتوب «غير موثّق» صراحة.</p>' +
      '</div>' +
      '<div class="card">' +
        '<b>مصادر المحتوى وتراخيصه</b>' +
        '<div class="source-item"><b>القرآن الكريم</b><div class="mut">النص العثماني: Tanzil (الإصدار 1.1) عبر AlQuran Cloud، برخصة CC BY 3.0، منقول حرفيًا دون تعديل.</div></div>' +
        '<div class="source-item"><b>البسملة ومواضع السجدة والمكي والمدني</b><div class="mut">في بيانات القرآن البسملة مدمجة في نص الآية الأولى من 112 سورة (عدا الفاتحة فهي آيتها الأولى، والتوبة فلا بسملة في أولها). يعرضها التطبيق افتراضيًا في سطر مستقل ويحذفها من أول الآية للعرض فقط (يمكن إيقاف ذلك من الإعدادات)؛ النص والبحث والنسخ والصوت لا تتغير. مواضع سجدة التلاوة المعروضة 15 موضعًا كما في البيانات (منها سجدتا الحج وسجدة ص)، وعددها وحكمها مما اختلف فيه أهل العلم بين المذاهب. وصف السورة بأنها مكية أو مدنية كما في مصدر البيانات، وبعض السور مختلف في تصنيفها (مثل الرعد والرحمن والإنسان والقدر والبينة والزلزلة والإخلاص والمعوذتين) أو فيها آيات من غير تصنيفها؛ فلا يُبنى على الوصف وحده حكم.</div></div>' +
        '<div class="source-item"><b>العرض مقابل النسخ</b><div class="mut">على الشاشة تُعرض بعض العلامات العثمانية بصور طباعية (كالتنوين المفتوح) لتشبه المصحف المطبوع مع الخط المدمج؛ هذا تحويل عرض فقط. أما نسخ الآية ومشاركتها نصيًا فيستخدمان النص الأصلي بالرسم العثماني كما هو في البيانات دون أي تحويل. بطاقة الصورة تستخدم صورة العرض لأنها صورة.</div></div>' +
        '<div class="source-item"><b>خط المصحف</b><div class="mut">KFGQPC Uthmanic Hafs (مجمع الملك فهد لطباعة المصحف الشريف، الإصدار 0.09): اتفاقية المجمع تسمح بالاستخدام والنسخ والتوزيع مجانًا وتمنع البيع والتعديل — ليست رخصة OFL. خطا Scheherazade New (SIL Global) وAmiri Quran وخط الواجهة Cairo برخصة SIL OFL 1.1. أُزيل خط DigitalKhatt New Madina رغم رخصته الحرة (OFL) لأنه ينقصه رمزان موجودان في النص (U+06EA في هود 41 وU+06EB في يوسف 11)، فلا يصلح خطًا وحيدًا للمصحف.</div></div>' +
        '<div class="source-item"><b>التفاسير السبعة</b><div class="mut">الميسّر مدمج محليًا (مجمع الملك فهد)، وهو يشرح بعض الآيات في مجموعات بنص واحد يتكرر تحت كل آية من المجموعة كما في المصدر — يعلّمه التطبيق بعبارة «تفسير مجموعة آيات» ولا يعدّل نصه. الستة الإضافية (ابن كثير، السعدي، الطبري، القرطبي، الوسيط، الجلالين) عند الطلب من spa5k/tafsir_api@v1.2.3 عبر cdn.jsdelivr.net؛ مستودعها معلن برخصة MIT، أما ترخيص نصوص التفاسير الحديثة نفسها (كالسعدي والوسيط) فغير موثّق منفصلًا.</div></div>' +
        '<div class="source-item"><b>الحديث النبوي</b><div class="mut">صحيحا البخاري ومسلم عند الطلب من fawazahmed0/hadith-api عبر cdn.jsdelivr.net مثبّتًا على كوميت محدد (df57907) لا فرع متحرك؛ المستودع برخصة Unlicense. جزء من البيانات المدمجة قد يكون من AhmedBaset/hadith-json الذي لا يعلن ترخيصًا لبياناته — هذا الجزء غير موثّق الترخيص، والنصوص كلاسيكية. تظهر عبارة «الدرجة غير مذكورة في المصدر» عند غياب نص التصريح.</div></div>' +
        '<div class="source-item"><b>الأذكار والأسماء والسيرة</b><div class="mut">أذكار حصن المسلم للشيخ سعيد بن علي بن وهف القحطاني وشرح أسماء الله الحسنى المنسوب إليه من بيانات rn0x (Adhkar-json / hisn_almuslim_json / Names_Of_Allah_Json)؛ هذه المستودعات لا تعلن ترخيصًا — غير موثّق. قائمة الأسماء المعروضة ليست قائمة الترمذي المشهورة: هي قائمة اجتهادية جُمعت من الكتاب والسنة، فيها أسماء ثابتة في النصوص ليست في سرد الترمذي (كالسيد والرفيق والستير والمنان والشافي) وعبارات مركبة (كنور السموات والأرض وجامع الناس ليوم لا ريب فيه وبديع السموات والأرض ومالك الملك وذو الجلال والإكرام). أصل حديث الإحصاء في الصحيحين دون سرد، وسرد الترمذي تكلّم فيه أهل الحديث، فتعيين التسعة والتسعين اجتهادي. ملخص السيرة موجز داخل التطبيق ومرجعه «الرحيق المختوم» وسيرة ابن هشام. تغطية مصادر الأذكار كما في البيانات الحالية: 132 بابًا فيها 267 ذكرًا؛ لا يوجد في البيانات حقل مصدر لكل ذكر بعينه. 18 ذكرًا لها فضل وتخريج مربوطان بها يدويًا من حواشي الحصن (إضافة إلى فضل باب الصباح والمساء)، وتُعرض بمصدرها تحت الذكر. 102 بابًا (فيها 198 ذكرًا) لها حواشي تخريج على مستوى الباب — 228 حاشية — تُعرض في قسم «تخريج أحاديث الباب» دون ربط كل حاشية بذكرها لأن البيانات لا تربطها. و30 بابًا (فيها 69 ذكرًا) بلا حواشي في البيانات، فيُكتب تحت ذكرها صراحة: «المصدر التفصيلي غير مذكور في البيانات». لا نضيف عزوًا أو درجة حديث من عندنا.</div></div>' +
        '<div class="source-item"><b>فضل الذكر و«وقفة مع آية»</b><div class="mut">فضل الذكر المعروض منقول من حواشي أبواب حصن المسلم الموجودة في بيانات الأذكار نفسها، مربوطًا يدويًا بالذكر الذي تخصه الحاشية مع عزوها كما هو؛ وحيث لا حاشية موثقة لا يُعرض فضل. «وقفة مع آية» مراجع آيات منتقاة: نص الآية من بيانات القرآن المحلية والتفسير من التفسير الميسّر (مجمع الملك فهد) وقت العرض، و«خطوة العمل» اقتراح عملي عام من التطبيق لا حكم شرعي ولا تفسير. قوائم الاستماع والسور المفضلة وترتيب بطاقات الرئيسية ولون التمييز محلية وتدخل النسخة الاحتياطية. تسجيل جلسة التسميع اختياري (موقوف افتراضيًا): إن فعّلته يُحفظ صوت جلستك محليًا في قاعدة بيانات المتصفح/التطبيق (IndexedDB) بسقف حجم وعدد يُحذف الأقدم عند تجاوزه، ولا يغادر الجهاز إلا إن شاركته بنفسك؛ ولا يدخل النسخة الاحتياطية لحجمه. تأملاتك محلية على جهازك وتدخل نسختك الاحتياطية فقط. سجل «يومي» (الصلوات والأهداف) محلي ويدخل النسخة الاحتياطية. دفتر «محاسبة النفس» مشفر على جهازك بكلمة مرورك (PBKDF2 + AES-GCM) ويدخل النسخة الاحتياطية مشفرًا فقط؛ كلمة المرور لا تُحفظ في أي مكان، ونسيانها يعني فقدان القيود نهائيًا.</div></div>' +
        '<div class="source-item"><b>المتشابهات ومحاذاة الكلمات</b><div class="mut">بيانات المتشابهات مدمجة محليًا ومصدرها وترخيصها غير موثّقين في المستودع. توقيتات الكلمات أثناء الاستماع: cpfair/quran-align (Collin Fair) برخصة CC BY 4.0.</div></div>' +
        '<div class="source-item"><b>التلاوات والأذان</b><div class="mut">تلاوات الآيات لستة قرّاء من everyayah.com — الموقع لا ينشر رخصة عامة، وحقوق التسجيلات لأصحابها؛ هذا الاستخدام غير موثّق الترخيص وننسب الفضل للموقع والقرّاء. ملفا الأذان المدمجان (الحرم المكي ومحمد رفعت كما هو موسومان) مصدرهما الظاهر من بيانات الملف islamweb.net (2006) وترخيصهما غير موثّق. بحثنا عن أصوات مؤذنين بترخيص حر موثّق (Wikimedia Commons وFreesound): وُجدت تسجيلات ميدانية بتراخيص CC/CC0 لكنها أجواء مساجد بأصوات متداخلة لا أذانًا نظيفًا بمؤذن واحد، وادعاءات «ملكية عامة» لأصوات مشهورة لم نتحقق منها من مصدر أولي — فلم نضف صوتًا جديدًا حتى لا ندّعي ترخيصًا غير محسوم، وبقي الاختيار بين الصوتين الحاليين.</div></div>' +
        '<div class="source-item"><b>وضع رمضان والزكاة والحول والصدقة</b><div class="mut">وضع رمضان طبقة مؤقتة تُكشف بتقويم أم القرى (وقد يختلف ± يوم عن رؤية دار الإفتاء المصرية) وتختفي بعد عيد الفطر، مع معاينة/إيقاف يدوي من الإعدادات؛ وتيرة الختمة حساب صفحات متبقية ÷ أيام، وسجل التراويح/القيام محلي. حاسبة الزكاة تقدير بمعيار موضّح وليست فتوى: الافتراضي نصاب 85غ ذهب خالص (عيار 24) مع بديلين قابلين للاختيار (87.48غ خالص منقول عند بعض الهيئات الحنفية، أو 595غ فضة)، ونسبة 2.5%، وتحويل العيار صريح (الوزن × العيار ÷ 24) فلا تُعامل 85غ عيار 21 كنصاب خالص؛ يُنقل عن دار الإفتاء المصرية في بعض المصادر معيار 85غ عيار 21 بسعر يوم الإخراج، وهو معروض في الحاسبة للمقارنة فقط ولم يُعتمد تلقائيًا لحاجته للتحقق من الدار مباشرة. أسعار المعادن يدخلها المستخدم يدويًا بتاريخها ولا تُجلب من الإنترنت، وذكرى الحول تقريبية بسنة قمرية ≈ 354 يومًا. كل هذه البيانات محلية وتدخل النسخة الاحتياطية وتمسحها إعادة الضبط.</div></div>' +
        '<div class="source-item"><b>أوضاع الواجهة والقضاء والعذر وشفافية المواقيت</b><div class="mut">وضعا كبار السن والأطفال طبقة واجهة محلية قابلة للعكس (خط أكبر وأهداف لمس أوسع، وللأطفال مسارات محدودة وقصار سور من بيانات القرآن نفسها)؛ بوابة الوالدين سؤال حسابي بسيط لمنع الخروج باللمس العارض فقط وليست حماية أمنية ولا قفلًا. دفتر قضاء الصلوات وأيام «العذر» سجل محلي يدوي بالكامل: التطبيق لا يكتشف الفوات ولا يفتي في أحكام القضاء، ويوم العذر يوقف السلسلة دون كسرها ويخرج من النسب ولا يُحفظ له سبب أو تفصيل. قسم «كيف تُحسب مواقيتك؟» يعرض طريقة الحساب وزوايا الفجر والعشاء ومذهب العصر والارتفاع وخط العرض كما هي مضبوطة فعلًا، مع تنبيه خطوط العرض العالية صيفًا. كل هذه البيانات محلية وتدخل النسخة الاحتياطية وتمسحها إعادة الضبط.</div></div>' +
        '<div class="source-item"><b>جدولة المراجعة ومدير التنزيلات</b><div class="mut">مراجعة ما بعد الحفظ في 7 محطات (نفس اليوم ثم +1 و+3 و+7 و+14 و+30 و+60 يومًا) جدولة تنظيمية من التطبيق تساعد على التثبيت، ليست حكمًا شرعيًا ولا منهجًا منقولًا عن مصدر بعينه؛ تُعدَّل بتقديرك (صعب/جيد/سهل) وبأخطاء التسميع، والمتأخر يُعاد توزيعه على أيام قادمة بسقف يومي بدل تراكمه. مدير التنزيلات يعرض كل تنزيل اختياري بمصدره وحجمه التقديري قبل البدء ونسبته من 0% إلى 100% أثناءه: التلاوات من everyayah.com (ترخيص غير موثّق كما في بند «التلاوات والأذان»)، وكتب الحديث والتفاسير الإضافية من cdn.jsdelivr.net كما في بنديهما. الاستكمال يكمل الناقص فقط ولا يعيد ما اكتمل، والحذف سورةً سورة أو كتابًا كتابًا من الجهاز نفسه.</div></div>' +
        '<div class="source-item"><b>التسميع والمواقيت</b><div class="mut">التسميع الذكي والبحث الصوتي: Tilawa (yazinsai/tilawa) — الكود برخصة MIT وبيانات تدريب النموذج موثقة عند المشروع، أما ترخيص أوزان النموذج نفسه فغير مصرّح به صراحة هناك. ملاحظاته مساعدة تجريبية ولا تقيّم أحكام التجويد. حساب المواقيت والقبلة: batoulapps/adhan-js برخصة MIT. توليد QR للختمة الجماعية: qrcode-generator برخصة MIT، وقراءته من الكاميرا/الصورة: jsQR برخصة Apache-2.0؛ المكتبتان مضمّنتان داخل التطبيق وتعملان محليًا بلا تحميل وقت التشغيل، وبيانات الختمة لا تغادر الجهاز إلا بصورة QR أو نص تشاركه بنفسك. ودجت الشاشة الرئيسية يعيد حساب مواقيت كل يوم أصلًا داخل أندرويد بنفس زوايا الطريقة المختارة وتعديلاتها من مدخلات يحفظها التطبيق (إحداثيات ومنطقة زمنية وطريقة ومذهب)، فلا يتجمد دون فتح التطبيق؛ وقد يختلف عن حساب التطبيق بدقيقة في حالات نادرة. نطق الكلمة المفردة مقطع من تلاوة الآية نفسها بتوقيتات cpfair/quran-align أعلاه. بطاقات صورة الآية والحديث والذكر تُرسم محليًا على الجهاز من النصوص المعروضة مع نسبتها، و«عن السورة» بيانات مصحف مدمجة فقط لا مقدمة مخترعة. متابعة السنن الرواتب في «يومي» سجل محلي يدخل النسخة الاحتياطية.</div></div>' +
      '</div>' +
      '<div class="card">' +
        '<b>ما يعمل دون إنترنت وما يحتاج إلى إنترنت</b>' +
        '<p class="mut"><b>محلي بعد التثبيت/أول زيارة:</b> «يومي» و«محاسبة النفس» المشفرة وقراءة القرآن والمصحف والبحث والتفسير الميسّر والمتشابهات والأذكار وفضلها الموثّق و«وقفة مع آية» وتأملاتها والمسبحة والأسماء الحسنى والسيرة وحساب مواقيت الصلاة والقبلة والودجت وأصوات الأذان وأبواب الحديث المدمجة. في تطبيق أندرويد هذه مدمجة؛ على الويب تحتاج أول زيارة متصلة حتى يحفظها المتصفح، وبعضها (كالميسّر وصفحتا التسميع والاختبار وملفات محرك التسميع وأصوات الأذان) يُحفظ بعد أول فتح له تحديدًا، إذ لا تُنزَّل مسبقًا مع أول زيارة توفيرًا لحجم التحميل — فافتحها مرة وأنت متصل إن أردتها دون إنترنت بعد ذلك.</p>' +
        '<p class="mut"><b>يحتاج اتصالًا عند أول استخدام ثم يُحفظ:</b> سماع كل آية/سورة أو تنزيلها (everyayah.com)، التفاسير الستة الإضافية وبقية أبواب البخاري ومسلم (cdn.jsdelivr.net)، وملفات محاذاة الكلمات إن غابت محليًا (hossamaldeenhassan.github.io) — وهي مدمجة للقراء الأربعة في التطبيق. ما لم يُنزَّل بعد لا يعمل دون إنترنت.</p>' +
        '<p class="mut" style="margin-bottom:0"><b>التسميع الصوتي:</b> النموذج مدمج داخل تطبيق أندرويد (يُجلب من tilawa.dev وقت بناء التطبيق لا من هاتفك) ويعمل محليًا؛ على الويب يُنزَّل مرة واحدة عند أول استخدام من tilawa.dev (حوالي ٣٣ ميجا: النموذج + المرجع الصوتي، مع تحقق بصمة SHA-256) ويُحفظ في المتصفح ليعمل بعدها دون إنترنت؛ إن كانت ملفاته مستضافة مع الموقع نفسه تُستخدم المحلية بدل التنزيل. صوتك لا يغادر جهازك، وقياس الاستخدام (telemetry) موقوف في الكود.</p>' +
      '</div>' +
      '<div class="card">' +
        '<b>الخصوصية: متى تغادر بياناتك الجهاز؟</b>' +
        '<p class="mut">لا حسابات ولا إعلانات ولا تتبع. إعداداتك ومفضّلتك وإحداثيات موقعك محفوظة محليًا على جهازك. الاتصالات الخارجية الوحيدة هي ما سبق ذكره بأسماء مضيفيه: everyayah.com وcdn.jsdelivr.net وhossamaldeenhassan.github.io عند طلب محتوى، وtilawa.dev عند أول تنزيل لنموذج التسميع على الويب فقط، وموقع استضافة النسخة الويب (GitHub Pages) عند فتحها.</p>' +
        '<p class="mut"><b>التحقق من التحديثات:</b> مرة كل ٦ ساعات على الأكثر وأثناء فتح التطبيق فقط، وعند وجود إنترنت فقط، ينزّل التطبيق ملف إصدار صغيرًا (version.json) من raw.githubusercontent.com — مستودع المشروع على GitHub — ليعرف إن صدر إصدار أحدث من إصدارك (' + (window.NoorUpdate ? window.NoorUpdate.APP_VERSION : '—') + '). لا يُرسل مع هذا الطلب أي معرّف أو بيانات عنك أو عن جهازك، ولا يُستخدم للتتبع؛ وإن لم يوجد اتصال يفشل بصمت ويعمل التطبيق كالمعتاد دون إنترنت. يمكنك أيضًا التحقق يدويًا من الإعدادات.</p>' +
        '<p class="mut"><b>إحداثيات GPS لا تُرسل إلا في حالتين وبموافقتك الصريحة:</b> (1) جلب اسم مدينتك: تُرسل الإحداثيات إلى nominatim.openstreetmap.org فقط إن فعّلت ذلك في الإعدادات أو وافقت عند الطلب (موقوف افتراضيًا)، وعند تحديد الموقع بعيدًا عن المدن المعروفة فقط. (2) «أقرب مسجد»: قبل فتح الخرائط نسألك ونوضح إن كانت ستُرسل إحداثيات موقعك الحالي أو إحداثيات مدينتك المختارة إلى تطبيق الخرائط أو openstreetmap.org.</p>' +
        '<p class="mut" style="margin-bottom:0">المناسبات الهجرية محسوبة بتقويم أم القرى حسب المنطقة الزمنية لمدينتك المختارة، وقد تختلف ± يوم عن رؤية دار الإفتاء المصرية؛ للعبادات المرتبطة بالرؤية اعتمد إعلان دار الإفتاء.</p>' +
      '</div>';
    app.querySelectorAll('.source-item').forEach(function (item) {
      const title = item.querySelector(':scope > b');
      const details = document.createElement('details');
      details.className = 'source-item calm-disclosure';
      const summary = document.createElement('summary');
      summary.textContent = title ? title.textContent : 'تفاصيل';
      if (title) title.remove();
      details.appendChild(summary);
      while (item.firstChild) details.appendChild(item.firstChild);
      item.replaceWith(details);
    });
  }

  async function clearAudioCache() {
    try {
      if (window.NoorAudio && window.NoorAudio.clearAllAudioCache) {
        // Confirms first with file count + estimated size.
        const res = await window.NoorAudio.clearAllAudioCache();
        if (res && res.cleared) toast('تم مسح ذاكرة التلاوات الصوتية');
        else if (res && res.reason === 'empty') toast('لا توجد تلاوات منزّلة لمسحها');
        // cancelled: say nothing, delete nothing
      } else if ('caches' in window) {
        if (typeof window.confirm !== 'function' || !window.confirm('مسح كل التلاوات المنزّلة من الجهاز؟ يمكن إعادة تنزيلها لاحقًا عند وجود إنترنت.')) return;
        await caches.delete('noor-audio-v1');
        S.dlAudio = {};
        sv();
        toast('تم مسح ذاكرة التلاوات الصوتية');
      }
      refreshStoragePanel();
    } catch (e) {}
  }

  async function clearTafsirCache() {
    if (typeof window.confirm !== 'function' || !window.confirm(
      'مسح التفاسير الإضافية المحفوظة من الجهاز؟\n' +
      'يبقى التفسير الميسّر المدمج وكتب الحديث المحمّلة كما هي (لا تُمس)، ويمكن إعادة تحميل التفاسير عند وجود إنترنت.'
    )) return;
    const errors = [];
    try {
      if ('caches' in window) {
        // Selective: the SW dynamic cache also holds downloaded hadith
        // books, so deleting the whole cache would silently wipe them.
        // Remove only tafsir_api entries, from every cache version.
        const names = await caches.keys();
        for (let i = 0; i < names.length; i++) {
          const cache = await caches.open(names[i]);
          const reqs = await cache.keys();
          for (let j = 0; j < reqs.length; j++) {
            const url = reqs[j].url || '';
            if (url.indexOf('/spa5k/tafsir_api@') !== -1) {
              await cache.delete(reqs[j]);
            }
          }
        }
      }
    } catch (e) { errors.push(e); }
    try {
      if (typeof indexedDB !== 'undefined') {
        await new Promise(function (resolve, reject) {
          const req = indexedDB.deleteDatabase('noor-tafsir-db');
          req.onsuccess = function () { resolve(); };
          req.onerror = function () { reject(req.error || new Error('tafsir db delete failed')); };
          // Blocked = an open connection still holds it; the data is
          // not gone yet, so do not claim success.
          req.onblocked = function () { reject(new Error('tafsir db blocked')); };
        });
      }
    } catch (e) { errors.push(e); }
    if (window.NoorQuran && window.NoorQuran.clearTafsirMemory) {
      window.NoorQuran.clearTafsirMemory();
    }
    if (errors.length) {
      toast('تعذّر مسح التفاسير بالكامل — أغلق التطبيق وأعد فتحه ثم حاول مجددًا', 6500);
    } else {
      toast('تم مسح التفاسير الإضافية المحفوظة (كتب الحديث لم تُمس)');
    }
  }

  function go(page, arg) {
    location.hash = page + (arg ? '/' + encodeURIComponent(arg) : '');
  }

  function back() {
    if (history.length > 1) history.back();
    else go('home');
  }

  let routeGen = 0;

  function getRouteGen() {
    return routeGen;
  }

  function route() {
    routeGen++;
    // Leaving the qibla page must stop the orientation listener.
    try {
      if (window.NoorPrayer && window.NoorPrayer.stopCompassSensor &&
          location.hash.indexOf('#qibla') !== 0) {
        window.NoorPrayer.stopCompassSensor();
      }
    } catch (e) {}
    try {
      const raw = location.hash.slice(1);
      const slash = raw.indexOf('/');
      const page = slash === -1 ? (raw || 'home') : raw.slice(0, slash);
      const arg = slash === -1 ? undefined : decodeURIComponent(raw.slice(slash + 1));

      // وضع الأطفال مقفل: مسارات القراءة/الأذكار/المسبحة فقط،
      // والإعدادات خلف بوابة الوالدين، وغيرها يعود للرئيسية.
      if (window.NoorModes && window.NoorModes.isKids() &&
          window.NoorModes.kidsRoutes.indexOf(page) === -1) {
        if (page === 'settings') window.NoorModes.openGate('settings');
        else toast('أنت في وضع الأطفال — للكبار زر الخروج أعلى الصفحة');
        if (location.hash !== '#home') location.hash = '#home';
        return;
      }

      const routes = {
        home: function () { return renderHome(); },
        quran: function (a) { return window.NoorQuran.renderQuran(a); },
        surah: function (a) { return window.NoorQuran.renderQuran(a); },
        mushaf: function (a) { return window.NoorQuran.renderMushaf(a); },
        page: function (a) { return window.NoorQuran.renderMushaf(a); },
        khatmah: function () { return window.NoorQuran.renderKhatmah(); },
        mutashabihat: function (a) { return window.NoorQuran.renderMutashabihat(a); },
        search: function (a) { return window.NoorSearch.renderGlobalSearch(a || ''); },
        hadith: function () { return window.NoorHadith.renderHadith(); },
        adhkar: function (a) { return window.NoorAdhkar.renderAdhkar(a); },
        duas: function (a) { return window.NoorAdhkar.renderDuas(a); },
        tasbeeh: function () { return window.NoorAdhkar.renderTasbeeh(); },
        prayer: function () { return window.NoorPrayer.renderPrayer(); },
        qibla: function () { return window.NoorPrayer.renderQibla(); },
        seerah: function () { return window.NoorAdhkar.renderSeerah(); },
        names: function () { return window.NoorAdhkar.renderNames(); },
        quiz: function () { return window.NoorAdhkar.renderQuiz(); },
        athar: function (a) { return window.NoorAthar.renderAthar(a); },
        mood: function (a) { return window.NoorMood.renderMood(a); },
        worship: function (a) { return window.NoorWorship.renderWorship(a); },
        khalwa: function () { return window.NoorKhalwa.renderKhalwa(); },
        season: function () { return window.NoorSeasonsZakat.renderSeason(); },
        zakat: function () { return window.NoorSeasonsZakat.renderZakat(); },
        sources: function () { return renderSources(); },
        downloads: function () { return renderDownloads(); },
        settings: function () { return renderSettings(); }
      };

      try { if (window.NoorAudio && window.NoorAudio.onRouteChange) window.NoorAudio.onRouteChange(routes[page] ? page : 'home'); } catch (e) {}
      const handler = routes[page] || routes.home;
      Promise.resolve(handler(arg)).catch(renderFatalError);

      const backBtn = document.getElementById('back-btn');
      if (backBtn) backBtn.classList.toggle('is-hidden', page === 'home' || !routes[page]);

      document.querySelectorAll('#nav button').forEach(function (btn) {
        const r = btn.dataset.route;
        const isMatch = r === page || (r === 'mushaf' && (page === 'quran' || page === 'surah' || page === 'page')) || (r === 'adhkar' && (page === 'duas' || page === 'athar' || page === 'khalwa' || page === 'mood')) || (r === 'prayer' && (page === 'worship' || page === 'season' || page === 'zakat'));
        btn.classList.toggle('active', isMatch);
        if (isMatch) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      });

      window.scrollTo(0, 0);
    } catch (err) {
      renderFatalError(err);
    }
  }

  let lastBackAt = 0;

  function isNativeCapacitor() {
    return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  }

  function bindHardwareBack() {
    try {
      const cap = window.Capacitor;
      if (cap && cap.Plugins && cap.Plugins.App && cap.Plugins.App.addListener) {
        cap.Plugins.App.addListener('backButton', function (info) {
          const modal = document.getElementById('modal-root');
          if (modal && !modal.classList.contains('hidden')) {
            if (window.NoorQuran && window.NoorQuran.closeModal) window.NoorQuran.closeModal();
            return;
          }
          const raw = location.hash.slice(1);
          if (raw && raw !== 'home') {
            if (info && info.canGoBack) history.back();
            else go('home');
            return;
          }
          const now = Date.now();
          if (now - lastBackAt < 2000) {
            cap.Plugins.App.exitApp();
          } else {
            lastBackAt = now;
            toast('اضغط رجوع مرة أخرى للخروج');
          }
        });
      }
    } catch (e) {}
  }

  function warmOfflineDataIdle() {
    if (isNativeCapacitor()) return;
    if (location.protocol.indexOf('http') !== 0) return;
    try {
      if (navigator.connection && navigator.connection.saveData) return;
    } catch (e) {}
    setTimeout(function () {
      const urls = [
        './data/quran.json',
        './data/adhkar.json',
        './data/hadith-meta.json',
        './data/hadith-offline.json',
        './data/names.json',
        './data/athar-ayah.json',
        './data/adhkar-virtues.json'
      ];
      urls.forEach(function (u) {
        fetch(u).catch(function () {});
      });
    }, 4500);
  }

  // Web update prompt: when a new service worker is waiting (or
  // finishes installing while an old one controls the page), offer
  // an Arabic banner; «إعادة تحميل» posts SKIP_WAITING and the
  // controllerchange handler reloads exactly once. Dismissing only
  // hides it for this session — the waiting worker stays pending
  // and the banner returns on the next visit, so updates are never
  // forced mid-read and never silently lost.
  let swReloading = false;
  let swPromptDismissed = false;

  function promptSwUpdate(worker) {
    if (!worker || swPromptDismissed || !window.NoorUpdate) return;
    window.NoorUpdate.showBanner({
      kind: 'sw',
      title: 'يوجد تحديث جديد',
      body: 'نزل إصدار أحدث من نور الإسلام على الويب. أعد التحميل لتفعيله — بياناتك المحفوظة على جهازك لن تتأثر.',
      primaryLabel: 'إعادة تحميل',
      onPrimary: function () {
        try { worker.postMessage({ type: 'SKIP_WAITING' }); } catch (e) {}
      },
      onLater: function () { swPromptDismissed = true; },
      onDismiss: function () { swPromptDismissed = true; }
    });
  }

  function registerServiceWorker() {
    try {
      if (isNativeCapacitor() || !('serviceWorker' in navigator) ||
          location.protocol.indexOf('http') !== 0) return;

      // Reload once when the new worker takes control. Guarded so
      // the first-install claim (no previous controller) and any
      // repeat event can never cause a reload loop.
      const hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!hadController || swReloading) return;
        swReloading = true;
        window.location.reload();
      });

      navigator.serviceWorker.register('./sw.js').then(function (reg) {
        if (reg.waiting && navigator.serviceWorker.controller) {
          promptSwUpdate(reg.waiting);
        }
        reg.addEventListener('updatefound', function () {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', function () {
            if (installing.state === 'installed' &&
                navigator.serviceWorker.controller) {
              promptSwUpdate(reg.waiting || installing);
            }
          });
        });
      }).catch(function () {});
    } catch (e) {}
  }

  function init() {
    try { applyRootCSS(); } catch (e) {}
    try {
      if (window.NoorPrayer && window.NoorPrayer.init) {
        window.NoorPrayer.init();
      }
    } catch (e) {}
    try {
      if (window.NoorReminders && window.NoorReminders.init) {
        window.NoorReminders.init();
      }
    } catch (e) {}
    registerServiceWorker();
    bindHardwareBack();
    window.addEventListener('hashchange', route);
    route();
    warmOfflineDataIdle();
  }

  window.addEventListener('error', function (ev) {
    const loading = document.getElementById('boot-loading');
    const app = document.getElementById('app');
    if (loading || (app && !app.innerHTML.trim())) {
      renderFatalError(ev.error || ev.message);
    }
  });

  window.addEventListener('unhandledrejection', function (ev) {
    const loading = document.getElementById('boot-loading');
    const app = document.getElementById('app');
    if (loading || (app && !app.innerHTML.trim())) {
      renderFatalError(ev.reason);
    }
  });

  let mutashabihatCache = null;

  async function loadMutashabihat() {
    if (mutashabihatCache) return mutashabihatCache;
    const res = await fetch('./data/mutashabihat.json');
    if (!res.ok) throw new Error('تعذّر تحميل بيانات المتشابهات.');
    mutashabihatCache = await res.json();
    return mutashabihatCache;
  }

  function toArDigits(v) {
    return String(v).replace(/\d/g, function (d) {
      return '٠١٢٣٤٥٦٧٨٩'[Number(d)];
    });
  }

  // DISPLAY-ONLY transform: maps a few Uthmani signs to presentation
  // forms the bundled fonts render like the printed mushaf (open
  // tanween U+08F0-U+08F2, tatweel in هـم/لـا). It must NEVER be used
  // for copied/shared text: copy/share use the original rasm text
  // from data/quran.json unchanged (see quran.js copyAyah/shareAyah
  // and the sources page). The share-card IMAGE is a picture, so it
  // uses the display form like the screen does.
  function formatQuranDisplay(text) {
    if (!text) return '';
    return String(text)
      .replace(/\u064B\u06ED/g, '\u08F0')
      .replace(/\u064C\u06ED/g, '\u08F1')
      .replace(/\u064D\u06ED/g, '\u08F2')
      .replace(/\u0647\u0650\u06E6\u0645/g, '\u0647\u0650\u0640\u06E7\u0645')
      .replace(/\u0644\u0652\u0621([\u064E-\u0653]*)\u0627/g, '\u0644\u0652\u0640\u0654$1\u0627');
  }

  // Stored state is untrusted input too (older app versions, manual
  // edits, restored backups): run it through the same whitelist
  // sanitizer as imports before anything reads it. In place, so all
  // closures keep the same S reference. Unknown keys are dropped.
  try {
    const cleanStored = sanitizeImportedState(S);
    Object.keys(S).forEach(function (k) { delete S[k]; });
    Object.keys(cleanStored).forEach(function (k) { S[k] = cleanStored[k]; });
  } catch (e) {
    Object.keys(S).forEach(function (k) { delete S[k]; });
  }
  ensureDefaults();

  window.NoorApp = {
    S: S,
    sv: sv,
    N: N,
    escHtml: escHtml,
    getRouteGen: getRouteGen,
    sanitizeImportedState: sanitizeImportedState,
    toArDigits: toArDigits,
    formatQuranDisplay: formatQuranDisplay,
    icon: icon,
    toast: toast,
    applyRootCSS: applyRootCSS,
    loadMutashabihat: loadMutashabihat,
    setTheme: setTheme,
    toggleTheme: toggleTheme,
    setAccent: setAccent,
    moveHomeCard: moveHomeCard,
    toggleHomeCard: toggleHomeCard,
    resetHomeCards: resetHomeCards,
    sanitizePlaylists: sanitizePlaylists,
    BM_COLORS: BM_COLORS,
    BM_COLOR_LABELS: BM_COLOR_LABELS,
    recordResume: recordResume,
    resumeOpen: resumeOpen,
    setFontSize: setFontSize,
    setUiFontSize: setUiFontSize,
    setDhikrFontSize: setDhikrFontSize,
    vibrate: vibrate,
    toggleHaptics: toggleHaptics,
    toggleBasmalaSep: toggleBasmalaSep,
    toggleGeoNameConsent: toggleGeoNameConsent,
    copyText: copyText,
    shareText: shareText,
    planSetup: planSetup,
    planDone: planDone,
    planPostpone: planPostpone,
    planSetMinutes: planSetMinutes,
    planShrink: planShrink,
    planAddCustom: planAddCustom,
    planToggleCustom: planToggleCustom,
    planRemoveCustom: planRemoveCustom,
    planResetToday: planResetToday,
    filterServices: filterServices,
    exportUserData: exportUserData,
    importUserData: importUserData,
    go: go,
    back: back,
    renderSettings: renderSettings,
    renderSources: renderSources,
    renderDownloads: renderDownloads,
    startSurahDownload: startSurahDownload,
    resumeSurahDownload: resumeSurahDownload,
    deleteSurahFromDownloads: deleteSurahFromDownloads,
    refreshStoragePanel: refreshStoragePanel,
    deleteSurahFromSettings: deleteSurahFromSettings,
    startHadithOfflineDl: startHadithOfflineDl,
    cancelHadithOfflineDl: cancelHadithOfflineDl,
    clearHadithOfflineCache: clearHadithOfflineCache,
    clearAudioCache: clearAudioCache,
    clearTafsirCache: clearTafsirCache,
    resetApp: resetApp,
    init: init
  };

  let booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    init();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

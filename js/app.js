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

  function ensureDefaults() {
    if (!S.fav || typeof S.fav !== 'object') S.fav = { q: [], h: [], d: [] };
    if (!Array.isArray(S.fav.q)) S.fav.q = [];
    if (!Array.isArray(S.fav.h)) S.fav.h = [];
    if (!Array.isArray(S.fav.d)) S.fav.d = [];
    if (!S.fs) S.fs = 24;
    if (!S.mz) S.mz = 24;
    if (!S.dfs) S.dfs = 20;
    if (S.dhikrView !== 'list' && S.dhikrView !== 'focus') S.dhikrView = 'focus';
    if (typeof S.haptics !== 'boolean') S.haptics = true;
    if (typeof S.mushafMuta !== 'boolean') S.mushafMuta = false;
    if (!S.mp) S.mp = 1;
    if (!S.rec) S.rec = 'Alafasy_128kbps';
    if (!S.mode) S.mode = 'ayah';
    if (S.vol === undefined || S.vol === null) S.vol = 1;
    if (!S.tsb || typeof S.tsb !== 'object') S.tsb = {};
    if (S.last === undefined) S.last = null;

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
  function toast(text) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = text;
    el.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.style.display = 'none'; }, 2200);
  }

  function applyRootCSS() {
    document.documentElement.style.setProperty('--fs', S.fs + 'px');
    document.documentElement.style.setProperty('--mz', S.mz + 'px');
    document.documentElement.style.setProperty('--dfs', (S.dfs || 20) + 'px');
    document.body.classList.toggle('dark', S.theme === 'dark');
    document.body.classList.toggle('sepia', S.theme === 'sepia');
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

  function setFontSize(px) {
    S.fs = Math.max(16, Math.min(42, Number(px) || 24));
    sv();
    applyRootCSS();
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

  function formatDateSafe(date, cal) {
    try {
      return new Intl.DateTimeFormat('ar-EG-u-ca-' + cal + '-nu-latn', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }).format(date);
    } catch (e) {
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
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem('noor');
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

  function exportUserData() {
    try {
      const payload = {
        app: 'NoorAlIslam',
        version: 1,
        exportedAt: new Date().toISOString(),
        data: S,
        tasmie: window.NoorTasmieStore ? window.NoorTasmieStore.read() : { sessions: [], recurring: {} }
      };
      const jsonStr = JSON.stringify(payload, null, 2);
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
    if (raw.dhikrView === 'focus' || raw.dhikrView === 'list') out.dhikrView = raw.dhikrView;
    if (typeof raw.haptics === 'boolean') out.haptics = raw.haptics;
    if (typeof raw.mushafMuta === 'boolean') out.mushafMuta = raw.mushafMuta;
    if (raw.mp !== undefined) out.mp = clampInt(raw.mp, 1, 604, 1);
    if (raw.bm !== undefined && raw.bm !== null) out.bm = clampInt(raw.bm, 1, 604, 1);
    if (raw.m !== undefined) out.m = clampInt(raw.m, 1, 9, 5);
    if (typeof raw.mManual === 'boolean') out.mManual = raw.mManual;
    if (raw.madhab === 'hanafi' || raw.madhab === 'shafi') out.madhab = raw.madhab;
    if (typeof raw.madhabManual === 'boolean') out.madhabManual = raw.madhabManual;
    if (typeof raw.city === 'string' && cleanStr(raw.city, 60)) out.city = cleanStr(raw.city, 60);
    if (typeof raw.useGps === 'boolean') out.useGps = raw.useGps;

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
    if (raw.tsbTarget !== undefined) out.tsbTarget = clampInt(raw.tsbTarget, 1, 10000, 33);
    if (raw.best !== undefined) out.best = clampInt(raw.best, 0, 10000, 0);

    if (raw.dcnt && typeof raw.dcnt === 'object' && !Array.isArray(raw.dcnt)) {
      const dcntOut = {};
      Object.keys(raw.dcnt).slice(0, 500).forEach(function (k) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
        if (k === 'day') dcntOut.day = cleanStr(raw.dcnt[k], 30);
        else {
          const sk = cleanStr(k, 40);
          if (sk) dcntOut[sk] = clampInt(raw.dcnt[k], 0, 10000, 0);
        }
      });
      out.dcnt = dcntOut;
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
      out.khatmah = {
        active: Boolean(raw.khatmah.active),
        days: clampInt(raw.khatmah.days, 7, 365, 30),
        currentPage: clampInt(raw.khatmah.currentPage, 1, 605, 1),
        completedDays: clampInt(raw.khatmah.completedDays, 0, 2000, 0),
        lastDate: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.khatmah.lastDate || '')) ? String(raw.khatmah.lastDate) : ''
      };
    }

    if (raw.n && typeof raw.n === 'object' && !Array.isArray(raw.n)) {
      out.n = {
        on: Boolean(raw.n.on),
        adhan: raw.n.adhan !== false,
        pre: clampInt(raw.n.pre, 0, 60, 0),
        vol: clampNum(raw.n.vol, 0, 1, 1),
        sound: raw.n.sound === 'adhan2' ? 'adhan2' : 'adhan1'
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

    return out;
  }

  function importUserData(input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const restored = parsed && parsed.app === 'NoorAlIslam' && parsed.data ? parsed.data : parsed;
        const clean = sanitizeImportedState(restored);
        Object.keys(S).forEach(function (k) { delete S[k]; });
        Object.keys(clean).forEach(function (k) { S[k] = clean[k]; });
        ensureDefaults();
        sv();
        const tasmieRaw = parsed && parsed.tasmie ? parsed.tasmie : (restored && restored.tasmie ? restored.tasmie : null);
        if (tasmieRaw && window.NoorTasmieStore) {
          window.NoorTasmieStore.write(window.NoorTasmieStore.sanitize(tasmieRaw));
        }
        applyRootCSS();
        if (window.NoorPrayer) {
          if (window.NoorPrayer.calculateToday) window.NoorPrayer.calculateToday();
          if (window.NoorPrayer.scheduleNativeNotifications) window.NoorPrayer.scheduleNativeNotifications();
        }
        toast('تم استعادة بياناتك بنجاح');
        renderSettings();
      } catch (e) {
        toast('ملف النسخة الاحتياطية غير صالح');
      }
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

    // 1. Compact Date Strip & Next Prayer Card
    const hijriStr = formatDateSafe(now, 'islamic-umalqura');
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
              '<div class="ph-hij"><bdi>' + hijriStr + '</bdi></div></div>' +
            '<div class="ph-qib"><div class="ph-deg">القبلة ' + (homeQibla === null ? '—' : '<bdi dir="ltr">' + N(String(homeQibla)) + '°</bdi>') + '</div></div>' +
          '</div>' +
          '<div class="ph-mid">' +
            '<div><div class="ph-lbl">الصلاة القادمة</div>' +
              '<div class="ph-nm" id="home-np-name">' + (nextPrayer ? nextPrayer.name : 'مواقيت الصلاة') + '</div>' +
              '<div class="ph-pills">' +
                '<div class="ph-pill" id="home-np-cd">' + (nextPrayer ? 'باقي <bdi dir="ltr">' + N(nextPrayer.countdown) + '</bdi>' : 'عرض المواقيت') + '</div>' +
                (homeSunrise ? '<div class="ph-pill">الشروق <bdi dir="ltr">' + N(homeSunrise) + '</bdi></div>' : '') +
              '</div></div>' +
            '<div class="ph-time" id="home-np-time">' + (nextPrayer ? '<bdi dir="ltr">' + N(nextPrayer.time) + '</bdi>' : '') + '</div>' +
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
    const continueCard =
      '<div class="card hm-continue">' +
        '<div class="row" style="margin-bottom:8px">' +
          '<b>' + icon('bookOpen', 17) + ' متابعة القراءة</b>' +
          '<span class="mut" id="home-last-label" style="font-size:0.84rem">' + continueSub + '</span>' +
        '</div>' +
        '<button class="btn hm-cta-full" type="button" onclick="NoorApp.go(\'quran\',\'' + escHtml(continueTarget) + '\')">' + icon('play', 16) + ' اقرأ الآن</button>' +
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
            '<div class="mut" style="font-size:0.8rem;margin-top:2px">سمّع والتطبيق يتابعك كلمة بكلمة ويوقفك عند الغلط</div>' +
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
              '<div class="progress-bar" style="height:8px;margin:4px 0 8px"><div class="progress-fill" style="width:' + ks.pct + '%"></div></div>' +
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
              '<div><b style="font-size:0.94rem">' + icon('target', 17) + ' ورد اليوم والختمة</b><div class="mut" style="font-size:0.8rem">ابدأ خطة ورد يومي وتابع تقدمك دون إنترنت</div></div>' +
              '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.go(\'khatmah\')">ابدأ ختمة</button>' +
            '</div>';
        }
      }
    } catch (e) {}

    const timeAdhkarLabel = now.getHours() < 15 ? 'أذكار الصباح' : 'أذكار المساء';
    const timeAdhkarCard =
      '<div class="card hm-adhkar-card">' +
        '<div class="row" style="margin-bottom:4px">' +
          '<b style="font-size:0.94rem">' + icon('sunrise', 17) + ' <span id="home-adhkar-lbl">' + timeAdhkarLabel + '</span></b>' +
          '<span class="mut" id="home-adhkar-pct" style="font-size:0.84rem">أذكار اليوم</span>' +
        '</div>' +
        '<div class="hm-adhkar-bar"><i id="home-adhkar-fill" style="width:0%"></i></div>' +
        '<div class="row">' +
          '<span class="mut" id="home-adhkar-sub" style="font-size:0.82rem">تابع ورد الأذكار بالعدّاد التفاعلي</span>' +
          '<button class="btn hm-sm-btn" type="button" onclick="NoorApp.go(\'adhkar\',\'1\')">تابع الأذكار</button>' +
        '</div>' +
      '</div>';

    app.innerHTML =
      '<h1 class="sr-only">نور الإسلام – الرئيسية</h1>' +
      heroCard +
      timeAdhkarCard +
      khatmahCard +
      continueCard +
      '<div class="home-ayah-card">' +
        '<div id="home-ayah" class="home-ayah-text">…</div>' +
        '<small id="home-ayah-ref" class="mut"></small>' +
      '</div>' +
      tasmieCard +
      '<div class="sec-head">المصحف والذكر</div>' +
      '<div class="qgrid">' +
        '<button class="qtile" type="button" onclick="NoorApp.go(\'mushaf\')"><span class="qic">' + IC_MUSHAF + '</span>' +
          '<span><b>المصحف</b><small>604 صفحة</small></span></button>' +
        '<button class="qtile" type="button" onclick="NoorApp.go(\'tasbeeh\')"><span class="qic">' + IC_TASBEEH + '</span>' +
          '<span><b>المسبحة</b><small>عدّاد التسبيح</small></span></button>' +
        '<button class="qtile bead" type="button" onclick="NoorApp.go(\'adhkar\')"><span class="qic">' + IC_ADHKAR + '</span>' +
          '<span><b>الأذكار</b><small>صباح ومساء</small></span></button>' +
        '<button class="qtile" type="button" onclick="NoorApp.go(\'qibla\')"><span class="qic">' + IC_QIBLA + '</span>' +
          '<span><b>القبلة</b><small>اتجاه الكعبة</small></span></button>' +
      '</div>' +
      '<div class="sec-head">المزيد</div>' +
      '<div class="chips">' +
        '<button class="chip" type="button" onclick="NoorApp.go(\'hadith\')">' + icon('scroll', 20) + '<b>الحديث</b></button>' +
        '<button class="chip" type="button" onclick="NoorApp.go(\'seerah\')">' + icon('moon', 20) + '<b>السيرة</b></button>' +
        '<button class="chip" type="button" onclick="NoorApp.go(\'names\')">' + icon('sparkles', 20) + '<b>الأسماء</b></button>' +
        '<button class="chip" type="button" onclick="NoorApp.go(\'quiz\')">' + icon('award', 20) + '<b>الاختبار</b></button>' +
      '</div>' +
      '<div class="chips">' +
        '<button class="chip" type="button" onclick="NoorApp.go(\'quran\')">' + icon('bookOpen', 20) + '<b>القرآن الكريم</b></button>' +
        '<button class="chip" type="button" onclick="NoorApp.go(\'mutashabihat\')">' + icon('target', 20) + '<b>المتشابهات</b></button>' +
        '<button class="chip" type="button" onclick="NoorApp.go(\'duas\')">' + icon('heart', 20) + '<b>الأدعية</b></button>' +
        '<button class="chip" type="button" onclick="NoorApp.go(\'settings\')">' + icon('settings', 20) + '<b>الإعدادات</b></button>' +
      '</div>' +
      '<div class="card hm-daily">' +
        '<b style="font-size:0.92rem">' + icon('scroll', 16) + ' حديث اليوم (صحيح)</b>' +
        '<div id="home-hadith" style="margin-top:4px;font-size:0.9rem;line-height:1.8">…</div>' +
        '<small id="home-hadith-ref" class="mut"></small>' +
      '</div>' +
      '<div class="card hm-daily">' +
        '<b style="font-size:0.92rem">' + icon('sparkles', 16) + ' ذكر اليوم</b>' +
        '<div id="home-dhikr" style="margin-top:4px;font-size:0.9rem;line-height:1.8">…</div>' +
        '<small id="home-dhikr-ref" class="mut"></small>' +
      '</div>';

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
            el.textContent = h.text;
            if (ref) ref.textContent = h.sourceAr + ' · ' + h.bookAr + ' · حديث رقم ' + N(h.hadithnumber);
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
            if (sEl) sEl.textContent = p.done >= p.total ? 'مبارك! أتممت ورد هذا الوقت اليوم' : 'متبقي ' + N(p.total - p.done) + ' من أذكار الحصن';
          }
          const d = window.NoorAdhkar.getDailyDhikr(dayIdx);
          const el = document.getElementById('home-dhikr');
          const ref = document.getElementById('home-dhikr-ref');
          if (el && d) {
            el.textContent = d.text;
            if (ref) ref.textContent = d.category;
          }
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
      ? '<option value="auto" ' + (!S.mManual ? 'selected' : '') + '>تلقائي حسب الدولة</option>' +
        window.NoorPrayer.METHODS.map(function (m) {
          return '<option value="' + m[0] + '" ' + (S.mManual && Number(S.m || 5) === m[0] ? 'selected' : '') + '>' + m[1] + '</option>';
        }).join('')
      : '';

    app.innerHTML =
      '<h1 class="page-title">' + icon('settings', 22) + ' الإعدادات</h1>' +
      '<div class="card" style="border-color:var(--gold)">' +
        '<b>' + icon('beads', 18) + ' التسميع الذكي والبحث بالصوت</b>' +
        '<p class="mut">تتبع التلاوة بالذكاء الاصطناعي محليًا دون إنترنت (يتتبع دقة الكلمات والتشكيل ولا يقيّم أحكام التجويد).</p>' +
        '<div class="actions-row">' +
          '<a class="btn" href="./tarteel-test.html">' + icon('play', 18) + ' التسميع الذكي والبحث بالصوت</a>' +
          '<a class="btn btn-outline" href="./hifz-test.html">' + icon('award', 18) + ' اختبر حفظك</a>' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="row" style="margin-bottom:12px">' +
          '<span>المظهر العام</span>' +
          '<div class="actions-row" style="margin-top:0">' +
            '<button class="btn btn-outline ' + (S.theme === 'light' ? 'active' : '') + '" type="button" onclick="NoorApp.setTheme(\'light\');NoorApp.renderSettings()">' + icon('sun', 18) + ' النهاري</button>' +
            '<button class="btn btn-outline ' + (S.theme === 'sepia' ? 'active' : '') + '" type="button" onclick="NoorApp.setTheme(\'sepia\');NoorApp.renderSettings()">' + icon('fileText', 18) + ' الورقي</button>' +
            '<button class="btn btn-outline ' + (S.theme === 'dark' ? 'active' : '') + '" type="button" onclick="NoorApp.setTheme(\'dark\');NoorApp.renderSettings()">' + icon('moon', 18) + ' الليلي</button>' +
          '</div>' +
        '</div>' +
        '<div class="row" style="margin-bottom:12px">' +
          '<span>حجم خط القرآن (' + N(S.fs) + 'px)</span>' +
          '<input type="range" min="16" max="42" value="' + S.fs + '" aria-label="حجم خط القرآن" oninput="NoorApp.setFontSize(this.value)">' +
        '</div>' +
        '<div class="row" style="margin-bottom:12px">' +
          '<span>طريقة عرض السورة</span>' +
          '<select aria-label="طريقة عرض السورة" onchange="NoorApp.S.mode=this.value;NoorApp.sv()">' +
            '<option value="ayah" ' + (S.mode === 'ayah' ? 'selected' : '') + '>آية بآية (مع أزرار التفسير والمفضلة)</option>' +
            '<option value="page" ' + (S.mode === 'page' ? 'selected' : '') + '>نص متصل</option>' +
          '</select>' +
        '</div>' +
        '<div class="row" style="margin-bottom:12px">' +
          '<span>القارئ الافتراضي</span>' +
          '<select aria-label="القارئ الافتراضي" onchange="NoorAudio.setReciter(this.value)">' + recOpts + '</select>' +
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
          '<span>الاهتزاز اللمسي في الأذكار والمسبحة</span>' +
          '<button class="btn ' + (S.haptics !== false ? 'btn-gold' : 'btn-outline') + '" type="button" aria-pressed="' + (S.haptics !== false) + '" onclick="NoorApp.toggleHaptics()">' + (S.haptics !== false ? 'مفعّل' : 'موقوف') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<b>' + icon('clock', 18) + ' أداة الشاشة الرئيسية (Widget)</b>' +
        '<p class="mut" style="margin-bottom:0">أداة الشاشة الرئيسية (Widget): يمكنك إضافة أداة مواقيت الصلاة والعدّ التنازلي لشاشة هاتفك الرئيسية من قائمة Widgets في الأندرويد.</p>' +
      '</div>' +
      (window.NoorReminders ? window.NoorReminders.renderSettingsCard() : '') +
      '<div class="card">' +
        '<b>' + icon('download', 18) + ' تصدير واستيراد بياناتي</b>' +
        '<p class="mut">احتفظ بنسخة احتياطية من العلامات المرجعية والمفضلة وموضع الختمة وعدادات التسبيح، أو استعدها على جهاز آخر.</p>' +
        '<div class="actions-row">' +
          '<button class="btn" type="button" onclick="NoorApp.exportUserData()">' + icon('download', 18) + ' تصدير بياناتي (JSON)</button>' +
          '<button class="btn btn-outline" type="button" onclick="document.getElementById(\'import-file\').click()">' + icon('upload', 18) + ' استيراد بياناتي (JSON)</button>' +
          '<input id="import-file" type="file" accept=".json,application/json" style="display:none" onchange="NoorApp.importUserData(this)">' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<b>' + icon('download', 18) + ' إدارة التنزيلات والمساحة</b>' +
        '<p class="mut" style="margin-bottom:8px">يُحفظ القرآن والتفسير الميسر والأذكار وأسماء الله الحسنى ومواقيت الصلاة محليًا بالكامل. يمكنك إدارة السور المنزّلة وتحميل مكتبة الحديث أوفلاين عند الحاجة.</p>' +
        '<div id="storage-panel-body" class="mut">جاري فحص المساحة والبيانات المحفوظة…</div>' +
        '<div class="actions-row" style="margin-top:10px">' +
          '<button class="btn btn-outline" type="button" onclick="NoorApp.clearAudioCache()">مسح ذاكرة الصوت</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorApp.clearTafsirCache()">مسح التفاسير المحفوظة</button>' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<b>' + icon('bookOpen', 18) + ' المصادر وسلامة المحتوى والتراخيص</b>' +
        '<p class="mut">توثيق مصادر النص القرآني والتفاسير والأحاديث والأذكار، وما يعمل أوفلاين وما يحتاج إنترنت، وإفصاح الخصوصية.</p>' +
        '<button class="btn btn-outline" type="button" onclick="NoorApp.go(\'sources\')">عرض صفحة المصادر والتراخيص</button>' +
      '</div>';
    refreshStoragePanel();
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
      surahRows = '<div style="margin-top:8px">' + audioStats.surahs.slice(0, 8).map(function (it) {
        const mb = (it.estBytes / (1024 * 1024)).toFixed(1);
        return '<div class="storage-row">' +
          '<span style="color:var(--text)">سورة ' + N(it.surah) + ' · ' + N(it.files) + ' آية (~' + N(mb) + ' MB)</span>' +
          '<button class="btn btn-outline" style="min-height:36px;padding:4px 10px" type="button" onclick="NoorApp.deleteSurahFromSettings(\'' + escHtml(it.reciter) + '\',' + it.surah + ')">حذف</button>' +
        '</div>';
      }).join('') + (audioStats.surahs.length > 8 ? '<div class="mut" style="margin-top:6px">وغيرها ' + N(audioStats.surahs.length - 8) + ' سورة (راجع تبويب «السور المنزّلة» في القرآن).</div>' : '') + '</div>';
    }

    const hPct = hadithStats.totalBooks ? Math.round((hadithStats.cachedCount / hadithStats.totalBooks) * 100) : 0;
    holder.innerHTML =
      (estText ? '<div style="margin-bottom:8px;color:var(--text)">' + estText + '</div>' : '') +
      '<div class="storage-row" style="display:block">' +
        '<div class="row"><b>التلاوات الصوتية المحمّلة</b><span><bdi dir="ltr">' + N(audioStats.fileCount) + '</bdi> آية · ~<bdi dir="ltr">' + N(audioMb) + ' / ' + N(maxMb) + ' MB</bdi></span></div>' +
        '<div class="storage-bar"><i style="width:' + audioPct + '%"></i></div>' +
        surahRows +
      '</div>' +
      '<div class="storage-row" style="display:block;margin-top:8px">' +
        '<div class="row"><b>مكتبة الحديث أوفلاين (عند الطلب)</b><span>' + N(hadithStats.cachedCount) + ' / ' + N(hadithStats.totalBooks) + ' كتابًا (' + N(hPct) + '%)</span></div>' +
        '<div class="mut" style="margin-top:4px;font-size:0.82rem">البخاري: ' + N(hadithStats.bukhariCached) + '/' + N(hadithStats.bukhariTotal) + ' · مسلم: ' + N(hadithStats.muslimCached) + '/' + N(hadithStats.muslimTotal) + '</div>' +
        '<div id="hadith-dl-status" class="mut" style="margin-top:4px;font-size:0.82rem"></div>' +
        '<div class="actions-row" style="margin-top:8px">' +
          '<button class="btn btn-outline" type="button" onclick="NoorApp.startHadithOfflineDl(\'ara-bukhari\')">تحميل صحيح البخاري</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorApp.startHadithOfflineDl(\'ara-muslim\')">تحميل صحيح مسلم</button>' +
          (hadithStats.idbCount > 0 ? '<button class="btn btn-outline" type="button" onclick="NoorApp.clearHadithOfflineCache()">مسح الكتب المحمّلة</button>' : '') +
        '</div>' +
      '</div>';
  }

  async function deleteSurahFromSettings(reciter, surahNum) {
    if (window.NoorAudio && window.NoorAudio.deleteSurahDownload) {
      await window.NoorAudio.deleteSurahDownload(reciter, surahNum);
      toast('تم حذف التلاوة من الذاكرة');
      refreshStoragePanel();
    }
  }

  async function startHadithOfflineDl(ed) {
    if (!window.NoorHadith || !window.NoorHadith.downloadEditionOffline) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      toast('تحميل كتب الحديث يتطلب اتصالًا بالإنترنت في المرة الأولى.');
      return;
    }
    const statusEl = document.getElementById('hadith-dl-status');
    const title = ed === 'ara-muslim' ? 'صحيح مسلم' : 'صحيح البخاري';
    try {
      const res = await window.NoorHadith.downloadEditionOffline(ed, function (prog) {
        const el = document.getElementById('hadith-dl-status');
        if (el) {
          el.innerHTML = 'جاري تحميل ' + title + ': ' + N(prog.done) + ' / ' + N(prog.total) + ' كتابًا… ' +
            '<button class="btn btn-outline" style="min-height:30px;padding:2px 8px;margin-inline-start:6px" type="button" onclick="NoorApp.cancelHadithOfflineDl()">إيقاف</button>';
        }
      });
      if (res && res.reason === 'busy') {
        toast('يوجد تحميل قيد التنفيذ بالفعل');
        return;
      }
      if (res && res.aborted) {
        toast('تم إيقاف تحميل كتب الحديث');
      } else {
        toast('تم حفظ ' + title + ' للقراءة دون إنترنت ✓');
      }
      refreshStoragePanel();
    } catch (e) {
      if (statusEl) statusEl.textContent = 'تعذّر إكمال التحميل — تحقق من اتصال الإنترنت.';
      toast('تعذّر إكمال تحميل كتب الحديث');
    }
  }

  function cancelHadithOfflineDl() {
    if (window.NoorHadith && window.NoorHadith.cancelDownload) {
      window.NoorHadith.cancelDownload();
    }
  }

  async function clearHadithOfflineCache() {
    if (window.NoorHadith && window.NoorHadith.clearHadithCache) {
      await window.NoorHadith.clearHadithCache();
      toast('تم مسح كتب الحديث المحمّلة إضافيًا');
      refreshStoragePanel();
    }
  }

  function renderSources() {
    const app = document.getElementById('app');
    app.innerHTML =
      '<h1 class="page-title">' + icon('bookOpen', 22) + ' المصادر وسلامة المحتوى والتراخيص</h1>' +
      '<div class="card hero">' +
        '<div style="font-weight:700;color:#f4d97a">أمانة علمية ومحتوى موثّق بالكامل</div>' +
        '<p class="mut" style="margin:6px 0 0">نص القرآن مكتوب بالرسم العثماني المدني كما في مصحف المدينة (مثل: الصلوة، الزكوة، القرءان، إبرٰهيم)؛ وهذا هو رسم المصحف الصحيح وليس خطأً إملائيًا.</p>' +
      '</div>' +
      '<div class="card">' +
        '<div class="source-item"><b>القرآن الكريم والخطوط والتفاسير والمتشابهات</b><div class="mut">النص العثماني: Tanzil / AlQuran Cloud (CC BY 3.0) · خط المصحف: DigitalKhatt وScheherazade New وAmiri Quran (SIL OFL) · التفاسير السبعة (الميسّر افتراضيًا أوفلاين + 6 تفاسير عند الطلب): spa5k/tafsir_api (MIT) · متشابهات القرآن الكريم: مجموعة بيانات ثنائية الاتجاه (CC0).</div></div>' +
        '<div class="source-item"><b>الحديث النبوي والأذكار والأسماء</b><div class="mut">صحيحا البخاري ومسلم: fawazahmed0/hadith-api وAhmedBaset (وتظهر عبارة «الدرجة غير مذكورة في المصدر» عند غياب نص التصريح) · أذكار حصن المسلم وشرح أسماء الله الحسنى للشيخ سعيد القحطاني: rn0x.</div></div>' +
        '<div class="source-item"><b>التلاوات ومواقيت الصلاة والتسميع</b><div class="mut">تلاوات الآيات: EveryAyah · محاذاة الكلمات أثناء الاستماع: cpfair/quran-align (CC BY 4.0) · التسميع الذكي والبحث الصوتي: Tilawa (tilawa.dev) محليًا على جهازك (ملاحظات الكلمات والتشكيل مساعدة تجريبية ولا تقيّم أحكام التجويد) · المواقيت والقبلة: batoulapps/adhan-js (MIT).</div></div>' +
      '</div>' +
      '<div class="card">' +
        '<b>ما يعمل دون إنترنت وما يحتاج إلى إنترنت</b>' +
        '<p class="mut"><b>يعمل أوفلاين بالكامل:</b> قراءة القرآن والمصحف، البحث، التفسير الميسّر، المتشابهات، الأذكار، المسبحة، الأسماء الحسنى، السيرة، مواقيت الصلاة والقبلة والودجت، وأبواب الحديث المدمجة + التسميع الصوتي (داخل الـ APK أو بعد حفظ النموذج).</p>' +
        '<p class="mut" style="margin-bottom:0"><b>يحتاج اتصالًا عند الاستخدام الأول فقط:</b> سماع السور لأول مرة أو تنزيلها، التفاسير الستة الإضافية، وبقية أبواب البخاري ومسلم قبل تنزيلها.</p>' +
      '</div>' +
      '<div class="card">' +
        '<b>الخصوصية وإفصاح الموقع (GPS)</b>' +
        '<p class="mut" style="margin-bottom:0">جميع حسابات المواقيت والتسميع الصوتي تتم محليًا على جهازك دون خوادم أو حسابات أو إعلانات أو تتبع. عند اختيار التحديد التلقائي بالموقع (GPS) وأنت متصل بالإنترنت، قد يُطلب اسم مدينتك من خدمة OpenStreetMap Nominatim لمرة واحدة لعرض الاسم العربي فقط، وتظل الإحداثيات محفوظة محليًا.</p>' +
      '</div>';
  }

  async function clearAudioCache() {
    try {
      if (window.NoorAudio && window.NoorAudio.clearAllAudioCache) {
        await window.NoorAudio.clearAllAudioCache();
      } else if ('caches' in window) {
        await caches.delete('noor-audio-v1');
        S.dlAudio = {};
        sv();
      }
      toast('تم مسح ذاكرة التلاوات الصوتية المؤقتة');
      refreshStoragePanel();
    } catch (e) {}
  }

  async function clearTafsirCache() {
    try {
      if ('caches' in window) {
        await caches.delete('noor-dynamic-v1');
        await caches.delete('noor-dynamic-v2');
      }
    } catch (e) {}
    try {
      if (typeof indexedDB !== 'undefined') {
        await new Promise(function (resolve) {
          const req = indexedDB.deleteDatabase('noor-tafsir-db');
          req.onsuccess = req.onerror = req.onblocked = function () { resolve(); };
        });
      }
    } catch (e) {}
    if (window.NoorQuran && window.NoorQuran.clearTafsirMemory) {
      window.NoorQuran.clearTafsirMemory();
    }
    toast('تم مسح ذاكرة التفاسير الإضافية المؤقتة');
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
    try {
      const raw = location.hash.slice(1);
      const slash = raw.indexOf('/');
      const page = slash === -1 ? (raw || 'home') : raw.slice(0, slash);
      const arg = slash === -1 ? undefined : decodeURIComponent(raw.slice(slash + 1));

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
        sources: function () { return renderSources(); },
        settings: function () { return renderSettings(); }
      };

      const handler = routes[page] || routes.home;
      Promise.resolve(handler(arg)).catch(renderFatalError);

      const backBtn = document.getElementById('back-btn');
      if (backBtn) backBtn.classList.toggle('is-hidden', page === 'home' || !routes[page]);

      document.querySelectorAll('#nav button').forEach(function (btn) {
        const r = btn.dataset.route;
        const isMatch = r === page || (r === 'mushaf' && (page === 'quran' || page === 'surah' || page === 'page')) || (r === 'adhkar' && page === 'duas');
        btn.classList.toggle('active', isMatch);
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
        './data/names.json'
      ];
      urls.forEach(function (u) {
        fetch(u).catch(function () {});
      });
    }, 4500);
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
    try {
      if (!isNativeCapacitor() && 'serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
        navigator.serviceWorker.register('./sw.js').catch(function () {});
      }
    } catch (e) {}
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

  function formatQuranDisplay(text) {
    if (!text) return '';
    return String(text)
      .replace(/\u064B\u06ED/g, '\u08F0')
      .replace(/\u064C\u06ED/g, '\u08F1')
      .replace(/\u064D\u06ED/g, '\u08F2')
      .replace(/\u0647\u0650\u06E6\u0645/g, '\u0647\u0650\u0640\u06E7\u0645')
      .replace(/\u0644\u0652\u0621([\u064E-\u0653]*)\u0627/g, '\u0644\u0652\u0640\u0654$1\u0627');
  }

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
    loadMutashabihat: loadMutashabihat,
    setTheme: setTheme,
    toggleTheme: toggleTheme,
    setFontSize: setFontSize,
    setDhikrFontSize: setDhikrFontSize,
    vibrate: vibrate,
    toggleHaptics: toggleHaptics,
    copyText: copyText,
    shareText: shareText,
    exportUserData: exportUserData,
    importUserData: importUserData,
    go: go,
    back: back,
    renderSettings: renderSettings,
    renderSources: renderSources,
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

(() => {
  'use strict';

  let S;
  try {
    S = JSON.parse(localStorage.noor || '{}');
  } catch {
    S = {};
  }

  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const THEMES = ['light', 'sepia', 'dark'];
  const THEME_LABELS = {
    light: 'الوضع النهاري',
    sepia: 'الوضع الورقي',
    dark: 'الوضع الليلي'
  };

  S.fav ??= { q: [], h: [], d: [] };
  S.fs ??= 24;
  S.mz ??= 24;
  S.mp ??= 1;
  S.rec ??= 'Alafasy_128kbps';
  S.mode ??= 'ayah';
  S.vol ??= 1;
  S.tsb ??= {};
  S.last ??= null;
  if (!THEMES.includes(S.theme)) {
    S.theme = typeof S.dark === 'boolean' ? (S.dark ? 'dark' : 'light') : (prefersDark ? 'dark' : 'light');
  }
  S.dark = S.theme === 'dark';

  const sv = () => {
    try { localStorage.noor = JSON.stringify(S); } catch {}
  };

  const N = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

  let toastTimer = null;
  function toast(text) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = text;
    el.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.style.display = 'none'; }, 3000);
  }

  const THEME_ICONS = {
    light: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0-5v3m0 14v3M4.93 4.93l2.12 2.12m9.9 9.9l2.12 2.12M2 12h3m14 0h3M4.93 19.07l2.12-2.12m9.9-9.9l2.12-2.12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    sepia: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M6 2h9l5 5v15a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm8 1.5V8h4.5L14 3.5zM8 12h8v2H8v-2zm0 4h8v2H8v-2z"/></svg>',
    dark: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z"/></svg>'
  };

  function applyRootCSS() {
    document.documentElement.style.setProperty('--fs', S.fs + 'px');
    document.documentElement.style.setProperty('--mz', S.mz + 'px');
    document.body.classList.toggle('dark', S.theme === 'dark');
    document.body.classList.toggle('sepia', S.theme === 'sepia');
    const btn = document.getElementById('theme-btn');
    if (btn) {
      const label = THEME_LABELS[S.theme] || THEME_LABELS.light;
      btn.setAttribute('aria-label', `المظهر الحالي: ${label} — اضغط للتبديل`);
      btn.setAttribute('title', label);
      btn.innerHTML = THEME_ICONS[S.theme] || THEME_ICONS.light;
    }
  }

  function setTheme(mode) {
    if (!THEMES.includes(mode)) return;
    S.theme = mode;
    S.dark = mode === 'dark';
    sv();
    applyRootCSS();
    toast(`تم التبديل إلى ${THEME_LABELS[mode]}`);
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

  function copyText(text) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => toast('تم النسخ إلى الحافظة'));
    } else {
      toast('النسخ غير مدعوم في هذا المتصفح');
    }
  }

  function shareText(text, title = 'نور الإسلام') {
    if (navigator.share) {
      navigator.share({ title, text }).catch(() => copyText(text));
    } else {
      copyText(text);
    }
  }

  const TILES = [
    ['mushaf', '📕', 'المصحف الشريف'],
    ['quran', '📖', 'القرآن الكريم'],
    ['prayer', '🕌', 'مواقيت الصلاة'],
    ['adhkar', '🌅', 'الأذكار'],
    ['duas', '🤲', 'الأدعية'],
    ['hadith', '📜', 'الأحاديث'],
    ['tasbeeh', '📿', 'المسبحة'],
    ['qibla', '🧭', 'القبلة'],
    ['names', '✨', 'أسماء الله الحسنى'],
    ['search', '🔎', 'بحث شامل'],
    ['seerah', '🌙', 'السيرة النبوية'],
    ['quiz', '🧠', 'اختبر معلوماتك'],
    ['settings', '⚙️', 'الإعدادات']
  ];

  async function renderHome() {
    const app = document.getElementById('app');
    const now = new Date();
    const fmtCal = cal => new Intl.DateTimeFormat('ar-EG-u-ca-' + cal, { dateStyle: 'full' }).format(now);
    const dayIdx = Math.floor(now.getTime() / 86400000);
    const nextPrayer = window.NoorPrayer.getNextPrayerInfo();

    app.innerHTML = `
      <div class="card hero">
        <div class="mut">${fmtCal('islamic-umalqura')}<br>${fmtCal('gregory')}</div>
        <button id="home-next-prayer" class="pill-next" type="button" onclick="NoorApp.go('prayer')">
          ${nextPrayer ? `الصلاة القادمة: ${nextPrayer.name} بعد ${N(nextPrayer.countdown)}` : 'مواقيت الصلاة'}
        </button>
        <div id="home-ayah" class="quran-text" translate="no" style="margin-top:12px;color:#ffffff">…</div>
        <small id="home-ayah-ref" class="accent-text"></small>
      </div>

      ${S.last ? `
        <div class="card row">
          <div><b>متابعة القراءة</b><div class="mut" id="home-last-label">آخر موضع: سورة ${N(S.last.split('-')[0])} · آية ${N(S.last.split('-')[1] || 1)}</div></div>
          <button class="btn" type="button" onclick="NoorApp.go('quran','${S.last}')">متابعة ←</button>
        </div>` : ''}

      <div class="grid">
        ${TILES.map(([routeName, icon, label]) => `
          <button class="tile" type="button" onclick="NoorApp.go('${routeName}')">
            <span class="tile-icon" aria-hidden="true">${icon}</span>
            <span>${label}</span>
          </button>`).join('')}
      </div>

      <div class="card">
        <b>📜 حديث اليوم (صحيح)</b>
        <div id="home-hadith" style="margin-top:6px;line-height:1.9">…</div>
        <small id="home-hadith-ref" class="mut"></small>
      </div>

      <div class="card">
        <b>🌿 ذكر اليوم</b>
        <div id="home-dhikr" style="margin-top:6px;line-height:1.9">…</div>
        <small id="home-dhikr-ref" class="mut"></small>
      </div>
    `;

    // Populate offline Ayah of the Day, Daily Hadith, and Daily Dhikr concurrently
    window.NoorQuran.loadQuran().then(qData => {
      const ay = window.NoorQuran.getAyahOfDay(dayIdx);
      const el = document.getElementById('home-ayah');
      const ref = document.getElementById('home-ayah-ref');
      if (el && ay) {
        el.textContent = ay.text;
        el.style.cursor = 'pointer';
        el.onclick = () => go('quran', `${ay.surah}-${ay.ayah}`);
        if (ref) ref.textContent = `${ay.surahName} – الآية ${N(ay.ayah)}`;
      }
      if (S.last) {
        const [ls, la] = String(S.last).split('-');
        const sObj = qData.surahs[Number(ls) - 1];
        const lbl = document.getElementById('home-last-label');
        if (sObj && lbl) lbl.textContent = `${sObj.name} · الآية ${N(la || 1)}`;
      }
    }).catch(() => {});

    window.NoorHadith.getDailyHadith(dayIdx).then(h => {
      const el = document.getElementById('home-hadith');
      const ref = document.getElementById('home-hadith-ref');
      if (el && h) {
        el.textContent = h.text;
        if (ref) ref.textContent = `${h.sourceAr} · ${h.bookAr} · حديث رقم ${N(h.hadithnumber)}`;
      }
    }).catch(() => {});

    window.NoorAdhkar.loadAdhkar().then(() => {
      const d = window.NoorAdhkar.getDailyDhikr(dayIdx);
      const el = document.getElementById('home-dhikr');
      const ref = document.getElementById('home-dhikr-ref');
      if (el && d) {
        el.textContent = d.text;
        if (ref) ref.textContent = d.category;
      }
    }).catch(() => {});
  }

  function renderSettings() {
    const app = document.getElementById('app');
    const recOpts = Object.entries(window.NoorAudio.RECITERS)
      .map(([k, v]) => `<option value="${k}" ${k === window.NoorAudio.normalizeReciter(S.rec) ? 'selected' : ''}>${v.name}</option>`)
      .join('');
    const methodOpts = window.NoorPrayer.METHODS
      .map(([id, label]) => `<option value="${id}" ${Number(S.m || 5) === id ? 'selected' : ''}>${label}</option>`)
      .join('');

    app.innerHTML = `
      <h2>الإعدادات</h2>
      <div class="card">
        <div class="row" style="margin-bottom:10px">
          <span>المظهر العام</span>
          <div class="actions-row" style="margin-top:0">
            <button class="btn btn-outline ${S.theme === 'light' ? 'active' : ''}" type="button" onclick="NoorApp.setTheme('light');NoorApp.renderSettings()">☀️ النهاري</button>
            <button class="btn btn-outline ${S.theme === 'sepia' ? 'active' : ''}" type="button" onclick="NoorApp.setTheme('sepia');NoorApp.renderSettings()">📜 الورقي</button>
            <button class="btn btn-outline ${S.theme === 'dark' ? 'active' : ''}" type="button" onclick="NoorApp.setTheme('dark');NoorApp.renderSettings()">🌙 الليلي</button>
          </div>
        </div>
        <div class="row" style="margin-bottom:10px">
          <span>حجم خط القرآن (${N(S.fs)}px)</span>
          <input type="range" min="16" max="42" value="${S.fs}" aria-label="حجم خط القرآن" oninput="NoorApp.setFontSize(this.value)">
        </div>
        <div class="row" style="margin-bottom:10px">
          <span>طريقة عرض السورة</span>
          <select aria-label="طريقة عرض السورة" onchange="NoorApp.S.mode=this.value;NoorApp.sv()">
            <option value="ayah" ${S.mode === 'ayah' ? 'selected' : ''}>آية بآية (مع أزرار التفسير والمفضلة)</option>
            <option value="page" ${S.mode === 'page' ? 'selected' : ''}>نص متصل</option>
          </select>
        </div>
        <div class="row" style="margin-bottom:10px">
          <span>القارئ الافتراضي</span>
          <select aria-label="القارئ الافتراضي" onchange="NoorAudio.setReciter(this.value)">${recOpts}</select>
        </div>
        <div class="row" style="margin-bottom:10px">
          <span>مستوى صوت التلاوة</span>
          <input type="range" min="0" max="1" step="0.1" value="${S.vol}" aria-label="مستوى الصوت" oninput="NoorApp.S.vol=+this.value;NoorApp.sv()">
        </div>
        <div class="row">
          <span>طريقة حساب مواقيت الصلاة</span>
          <select aria-label="طريقة حساب مواقيت الصلاة" onchange="NoorApp.S.m=+this.value;NoorApp.sv();NoorPrayer.calculateToday()">${methodOpts}</select>
        </div>
      </div>

      <div class="card">
        <b>إدارة التخزين دون إنترنت</b>
        <p class="mut">يُحفظ نص القرآن والتفسير الميسر والأذكار وأسماء الله الحسنى ومواقيت الصلاة محليًا بالكامل. التلاوات الصوتية والتفاسير الإضافية وكتب الحديث تُحفظ تدريجيًا عند استخدامها.</p>
        <div class="actions-row">
          <button class="btn btn-outline" type="button" onclick="NoorApp.clearAudioCache()">مسح ذاكرة الصوت المؤقتة</button>
          <button class="btn btn-outline" type="button" onclick="NoorApp.clearTafsirCache()">مسح التفاسير المحفوظة</button>
        </div>
      </div>
    `;
  }

  async function clearAudioCache() {
    if ('caches' in window) {
      await caches.delete('noor-audio-v1');
      toast('تم مسح ذاكرة التلاوات الصوتية المؤقتة');
    }
  }

  async function clearTafsirCache() {
    if ('caches' in window) {
      await caches.delete('noor-dynamic-v1');
    }
    if ('indexedDB' in window) {
      await new Promise(resolve => {
        const req = indexedDB.deleteDatabase('noor-tafsir-db');
        req.onsuccess = req.onerror = req.onblocked = () => resolve();
      });
    }
    window.NoorQuran?.clearTafsirMemory?.();
    toast('تم مسح ذاكرة التفاسير الإضافية المؤقتة');
  }

  function go(page, arg) {
    location.hash = page + (arg ? '/' + encodeURIComponent(arg) : '');
  }

  function back() {
    if (history.length > 1) history.back();
    else go('home');
  }

  function route() {
    const raw = location.hash.slice(1);
    const slash = raw.indexOf('/');
    const page = slash === -1 ? (raw || 'home') : raw.slice(0, slash);
    const arg = slash === -1 ? undefined : decodeURIComponent(raw.slice(slash + 1));

    const routes = {
      home: () => renderHome(),
      quran: a => window.NoorQuran.renderQuran(a),
      mushaf: a => window.NoorQuran.renderMushaf(a),
      search: a => window.NoorSearch.renderGlobalSearch(a || ''),
      hadith: () => window.NoorHadith.renderHadith(),
      adhkar: a => window.NoorAdhkar.renderAdhkar(a),
      duas: a => window.NoorAdhkar.renderDuas(a),
      tasbeeh: () => window.NoorAdhkar.renderTasbeeh(),
      prayer: () => window.NoorPrayer.renderPrayer(),
      qibla: () => window.NoorPrayer.renderQibla(),
      seerah: () => window.NoorAdhkar.renderSeerah(),
      names: () => window.NoorAdhkar.renderNames(),
      quiz: () => window.NoorAdhkar.renderQuiz(),
      settings: () => renderSettings()
    };

    const handler = routes[page] || routes.home;
    handler(arg);

    const backBtn = document.getElementById('back-btn');
    if (backBtn) backBtn.classList.toggle('is-hidden', page === 'home' || !routes[page]);

    document.querySelectorAll('#nav button').forEach(btn => {
      const r = btn.dataset.route;
      const isMatch = r === page || (r === 'mushaf' && page === 'quran') || (r === 'adhkar' && page === 'duas');
      btn.classList.toggle('active', isMatch);
    });

    window.scrollTo(0, 0);
  }

  function init() {
    applyRootCSS();
    window.NoorPrayer.init();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
    window.addEventListener('hashchange', route);
    route();
  }

  window.NoorApp = {
    S,
    sv,
    N,
    toast,
    setTheme,
    toggleTheme,
    setFontSize,
    copyText,
    shareText,
    go,
    back,
    renderSettings,
    clearAudioCache,
    clearTafsirCache,
    init
  };

  window.addEventListener('DOMContentLoaded', init);
})();

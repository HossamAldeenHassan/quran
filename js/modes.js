(() => {
  'use strict';

  /* وضعا كبار السن والأطفال — طبقة واجهة قابلة للعكس بالكامل.
     الحالة في S.uiMode ('normal' | 'elderly' | 'kids') داخل حالة
     التطبيق الرئيسية، فتدخل النسخة الاحتياطية (data: S) بعد
     التنقيح وتُمسح مع إعادة الضبط (حذف مفتاح «noor»). لا حسابات
     ولا تتبع ولا شبكة جديدة: وضع الأطفال يعيد استخدام مسارات
     القراءة/الاستماع/الأذكار/المسبحة الموجودة، والاستماع قد يحتاج
     إنترنت عند أول مرة كالمعتاد (مُفصَح في واجهته).
     بوابة الوالدين (سؤال حسابي بسيط) ليست حماية أمنية: غرضها فقط
     منع خروج الطفل باللمس العارض، ويُقال ذلك صراحة في الواجهة. */

  const MODES = ['normal', 'elderly', 'kids'];
  const MODE_LABEL = {
    normal: 'الوضع العادي',
    elderly: 'وضع كبار السن',
    kids: 'وضع الأطفال'
  };
  // مسارات مسموحة داخل وضع الأطفال؛ غيرها يُعاد للرئيسية،
  // والإعدادات خلف بوابة الوالدين (انظر حارس المسار في app.js).
  const KIDS_ROUTES = ['home', 'quran', 'surah', 'adhkar', 'tasbeeh'];
  // قصار السور كنقاط دخول فقط (أسماء وأرقام) — النص نفسه يُقرأ من
  // بيانات القرآن الموجودة، لا نسخة مكررة هنا.
  const KIDS_SURAHS = [
    [1, 'الفاتحة'], [112, 'الإخلاص'], [113, 'الفلق'], [114, 'الناس'],
    [108, 'الكوثر'], [103, 'العصر'], [110, 'النصر'], [105, 'الفيل']
  ];
  // حد أدنى لحجم خط القرآن/الذكر عند دخول الوضع؛ منزلق الإعدادات
  // يبقى صاحب الكلمة بعد ذلك، وعند الخروج يعود الحجم السابق فقط
  // إن لم يغيّره المستخدم أثناء الوضع.
  const MODE_FS_MIN = { elderly: 32, kids: 28 };
  const MODE_DFS_MIN = { elderly: 26, kids: 24 };

  function sanitize(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const clamp = function (v, min, max) {
      const n = Math.round(Number(v));
      return Number.isFinite(n) && n >= min && n <= max ? n : 0;
    };
    return {
      uiMode: MODES.indexOf(src.uiMode) !== -1 ? src.uiMode : 'normal',
      modePrevFs: clamp(src.modePrevFs, 16, 42),
      modePrevDfs: clamp(src.modePrevDfs, 16, 34)
    };
  }

  function current() {
    const S = window.NoorApp && window.NoorApp.S;
    return S && MODES.indexOf(S.uiMode) !== -1 ? S.uiMode : 'normal';
  }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // ——— شريط الوضع الثابت (خروج واضح دائمًا) ———
  function bannerEl() {
    let el = document.getElementById('mode-banner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'mode-banner';
      el.className = 'mode-banner hidden';
      el.setAttribute('role', 'region');
      const main = document.getElementById('app');
      if (main && main.parentNode) main.parentNode.insertBefore(el, main);
      else document.body.appendChild(el);
    }
    return el;
  }

  // يُستدعى من applyRootCSS في app.js عند كل تغيير مظهر/حجم/استيراد:
  // فئات الجسم، مقياس خط الواجهة (rem)، وشريط الخروج.
  function applyChrome() {
    const mode = current();
    document.body.classList.toggle('elderly', mode === 'elderly');
    document.body.classList.toggle('kids', mode === 'kids');
    const uiFs = Math.max(14, Math.min(20, Number(window.NoorApp.S.uiFs) || 16));
    document.documentElement.style.fontSize =
      (mode === 'elderly' ? Math.max(uiFs, 20) : mode === 'kids' ? Math.max(uiFs, 18) : uiFs) + 'px';
    const el = bannerEl();
    if (mode === 'normal') {
      el.className = 'mode-banner hidden';
      el.innerHTML = '';
      el.removeAttribute('aria-label');
      return;
    }
    el.className = 'mode-banner mode-banner-' + mode;
    el.setAttribute('aria-label', MODE_LABEL[mode] + ' مفعّل');
    el.innerHTML = mode === 'elderly'
      ? '<b>وضع كبار السن مفعّل</b><span>خط أكبر وأزرار أوضح وصفحة أبسط.</span>' +
        '<button class="btn mode-exit-btn" type="button" onclick="NoorModes.setMode(\'normal\')">إيقاف الوضع والعودة للعادي</button>'
      : '<b>وضع الأطفال</b><span>قراءة وأذكار ومسبحة فقط.</span>' +
        '<button class="btn btn-outline mode-exit-btn" type="button" onclick="NoorModes.openGate(\'normal\')">للكبار: الخروج من وضع الأطفال</button>';
  }

  // ——— تبديل الوضع ———
  function applyMode(next) {
    const S = window.NoorApp.S;
    const prev = current();
    if (next === prev) return;
    if (prev === 'normal' && next !== 'normal') {
      S.modePrevFs = S.fs;
      S.modePrevDfs = S.dfs || 20;
    }
    if (next !== 'normal') {
      if (S.fs < MODE_FS_MIN[next]) S.fs = MODE_FS_MIN[next];
      if ((S.dfs || 20) < MODE_DFS_MIN[next]) S.dfs = MODE_DFS_MIN[next];
      S.mz = S.fs;
    } else if (prev !== 'normal') {
      // نعيد الحجم السابق فقط إن بقي كما رفعه الوضع؛ إن حرّك
      // المستخدم المنزلق أثناء الوضع فاختياره يبقى.
      if (S.modePrevFs && S.fs === Math.max(S.modePrevFs, MODE_FS_MIN[prev])) S.fs = S.modePrevFs;
      if (S.modePrevDfs && (S.dfs || 20) === Math.max(S.modePrevDfs, MODE_DFS_MIN[prev])) S.dfs = S.modePrevDfs;
      S.mz = S.fs;
      S.modePrevFs = 0;
      S.modePrevDfs = 0;
    }
    S.uiMode = next;
    window.NoorApp.sv();
    window.NoorApp.applyRootCSS();
    window.NoorApp.toast(next === 'normal'
      ? 'عدت إلى الوضع العادي'
      : 'فُعّل ' + MODE_LABEL[next] + ' — يمكنك إيقافه في أي وقت من الشريط أعلى الصفحة أو من الإعدادات');
    window.NoorApp.go('home');
  }

  function setMode(next) {
    if (MODES.indexOf(next) === -1) return;
    // الخروج من وضع الأطفال (أو التبديل منه لأي وضع) عبر البوابة.
    if (current() === 'kids' && next !== 'kids') { openGate(next); return; }
    applyMode(next);
  }

  // ——— بوابة الوالدين: سؤال حسابي بسيط، ليست حماية أمنية ———
  let gateTarget = 'normal';
  let gateAnswer = 0;

  function closeGate() {
    const el = document.getElementById('parent-gate');
    if (el) el.remove();
  }

  function openGate(target) {
    gateTarget = MODES.indexOf(target) !== -1 || target === 'settings' ? target : 'normal';
    closeGate();
    const a = 6 + Math.floor(Math.random() * 7); // 6..12
    const b = 3 + Math.floor(Math.random() * 7); // 3..9
    gateAnswer = a + b;
    const N = window.NoorApp.N;
    const wrap = document.createElement('div');
    wrap.id = 'parent-gate';
    wrap.className = 'parent-gate';
    wrap.innerHTML =
      '<div class="parent-gate-box" role="dialog" aria-modal="true" aria-labelledby="parent-gate-title" tabindex="-1">' +
        '<h2 id="parent-gate-title">للكبار فقط</h2>' +
        '<p>للخروج من وضع الأطفال أجب عن السؤال: كم يساوي <bdi dir="ltr">' + N(a) + ' + ' + N(b) + '</bdi>؟</p>' +
        '<p class="mut">هذه بوابة بسيطة ضد اللمس العارض، وليست حماية أمنية ولا كلمة مرور.</p>' +
        '<label class="parent-gate-label">الإجابة' +
          '<input id="parent-gate-input" type="text" inputmode="numeric" autocomplete="off" aria-label="إجابة السؤال الحسابي">' +
        '</label>' +
        '<p class="parent-gate-err" id="parent-gate-err" role="alert"></p>' +
        '<div class="actions-row">' +
          '<button class="btn" type="button" onclick="NoorModes.submitGate()">تأكيد</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorModes.closeGate()">إلغاء والبقاء في وضع الأطفال</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(wrap);
    const input = document.getElementById('parent-gate-input');
    if (input) {
      input.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') submitGate();
        if (ev.key === 'Escape') closeGate();
      });
      input.focus();
    }
  }

  function submitGate() {
    const input = document.getElementById('parent-gate-input');
    const raw = input ? String(input.value || '') : '';
    const normalized = raw.replace(/[٠-٩]/g, function (c) {
      return String('٠١٢٣٤٥٦٧٨٩'.indexOf(c));
    }).replace(/[^0-9]/g, '');
    if (normalized === '' || Number(normalized) !== gateAnswer) {
      const err = document.getElementById('parent-gate-err');
      if (err) err.textContent = 'إجابة غير صحيحة — حاول مرة أخرى، أو ألغِ للبقاء في وضع الأطفال.';
      if (input) { input.value = ''; input.focus(); }
      return;
    }
    const target = gateTarget;
    closeGate();
    if (target === 'settings') {
      applyMode('normal');
      window.NoorApp.go('settings');
    } else {
      applyMode(target);
    }
  }

  // ——— بطاقة الإعدادات ———
  function settingsCardHtml() {
    const mode = current();
    const icon = window.NoorApp.icon;
    const btn = function (m, label, desc) {
      const active = mode === m;
      return '<button class="btn ' + (active ? 'btn-gold' : 'btn-outline') + ' mode-pick" type="button" ' +
        'aria-pressed="' + active + '" onclick="NoorModes.setMode(\'' + m + '\')">' +
        '<b>' + label + (active ? ' (مفعّل الآن)' : '') + '</b><small>' + desc + '</small></button>';
    };
    return '<div class="card mode-settings-card">' +
      '<b>' + icon('zoomIn', 18) + ' وضع كبار السن ووضع الأطفال</b>' +
      '<p class="mut">وضعان مبسّطان قابلان للإيقاف في أي وقت، ويُحفظ اختيارك على جهازك ويدخل نسختك الاحتياطية. ' +
      'وضع كبار السن: خط واجهة وقرآن أكبر وأزرار لا تقل عن 56px وتباين أعلى وصفحة رئيسية أهدأ بلا بطاقات ثانوية. ' +
      'وضع الأطفال: قصار سور وأذكار ومسبحة فقط بأزرار كبيرة، بلا روابط خارجية ولا مشاركة ولا إعدادات؛ ' +
      'الخروج منه بسؤال حسابي بسيط للكبار (بوابة ضد اللمس العارض، ليست حماية أمنية).</p>' +
      '<div class="mode-pick-row" role="group" aria-label="اختيار وضع الواجهة">' +
        btn('normal', 'الوضع العادي', 'كل الأقسام كما هي') +
        btn('elderly', 'وضع كبار السن', 'خط أكبر وأزرار أوضح') +
        btn('kids', 'وضع الأطفال', 'مقفل وبسيط وآمن للمس') +
      '</div>' +
      (mode !== 'normal'
        ? '<div class="actions-row"><button class="btn mode-exit-btn" type="button" onclick="NoorModes.setMode(\'normal\')">' +
          'إيقاف ' + MODE_LABEL[mode] + ' الآن</button></div>'
        : '') +
    '</div>';
  }

  // ——— رئيسية الأطفال: مداخل كبيرة قليلة، بلا روابط خارجية ———
  function kidsHomeHtml(nextPrayer) {
    const icon = window.NoorApp.icon;
    const N = window.NoorApp.N;
    const surahBtns = KIDS_SURAHS.map(function (s) {
      return '<div class="kids-surah">' +
        '<b>سورة ' + esc(s[1]) + '</b>' +
        '<span class="kids-surah-actions">' +
          '<button class="btn kids-big-btn" type="button" onclick="NoorApp.go(\'quran\',\'' + s[0] + '-1\')">' +
            icon('bookOpen', 20) + ' اقرأ</button>' +
          '<button class="btn btn-outline kids-big-btn" type="button" onclick="NoorApp.resumeOpen(\'listen\',' + s[0] + ',1)">' +
            icon('play', 20) + ' استمع</button>' +
        '</span></div>';
    }).join('');
    return '<h1 class="page-title">أهلًا بك في نور الإسلام</h1>' +
      (nextPrayer
        ? '<div class="card kids-prayer-card"><span>الصلاة القادمة</span>' +
          '<b>' + esc(nextPrayer.displayName || nextPrayer.name) + ' · <bdi dir="ltr">' + esc(N(nextPrayer.time)) + '</bdi></b></div>'
        : '') +
      '<div class="card"><b class="kids-sec-title">قصار السور — اقرأ أو استمع</b>' +
        '<div class="kids-surah-grid">' + surahBtns + '</div>' +
        '<p class="mut" style="margin-bottom:0">القراءة تعمل دون إنترنت. الاستماع قد يحتاج إنترنت عند أول مرة لكل سورة، ثم يعمل من الجهاز.</p>' +
      '</div>' +
      '<div class="kids-entry-grid">' +
        '<button class="kids-entry" type="button" onclick="NoorApp.go(\'adhkar\',\'1\')">' +
          icon('sunrise', 30) + '<b>الأذكار</b><small>أذكار الصباح والمساء</small></button>' +
        '<button class="kids-entry" type="button" onclick="NoorApp.go(\'tasbeeh\')">' +
          icon('beads', 30) + '<b>المسبحة</b><small>سبّح وعدّ بنفسك</small></button>' +
      '</div>' +
      '<p class="mut kids-note">هذا الوضع بلا روابط خارجية ولا إعلانات. للكبار: زر الخروج في الشريط أعلى الصفحة.</p>';
  }

  window.NoorModes = {
    sanitize: sanitize,
    current: current,
    isKids: function () { return current() === 'kids'; },
    isElderly: function () { return current() === 'elderly'; },
    kidsRoutes: KIDS_ROUTES.slice(),
    applyChrome: applyChrome,
    setMode: setMode,
    openGate: openGate,
    closeGate: closeGate,
    submitGate: submitGate,
    settingsCardHtml: settingsCardHtml,
    kidsHomeHtml: kidsHomeHtml
  };
})();

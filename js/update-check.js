/* Noor Al Islam — in-app update check (offline-first, disclosed).
 *
 * How it works:
 *  - APP_VERSION below is the single source of truth for the running
 *    build's version; the settings/about UI reads it from here.
 *    Bump it together with version.json (repo root) and package.json
 *    on every release — see إصدار-وتحديثات.md. CI fails the build if
 *    the three disagree.
 *  - At most once every 6 hours while the app is open, and only while online, the app fetches the
 *    public version.json from the project's GitHub repo and compares
 *    versions. The request carries no identifiers, no cookies and no
 *    referrer; it only downloads that one small file. Any failure is
 *    silent (the app is offline-first; updates are never required).
 *  - Native (APK): a newer version shows a dismissible Arabic banner.
 *    «تحديث الآن» ينزّل الـ APK داخل التطبيق نفسه بشريط تقدّم (الحدث
 *    progress من ApkUpdaterPlugin) ثم يفتح شاشة تثبيت أندرويد
 *    بضغطة واحدة. أندرويد يعرض تأكيده دائمًا ولا يمكن تجاوزه، ولا
 *    يُطلب من المستخدم فتح جيت هاب أو التعامل مع ملف بنفسه. أي فشل
 *    في التنزيل أو غياب إذن التثبيت ينتهي برسالة عربية ورابط صفحة
 *    الإصدار، فلا يبقى المستخدم عالقًا.
 *  - Web: the site updates itself, so the banner just offers a reload.
 */
(function () {
  'use strict';

  var APP_VERSION = '1.9.16';
  var VERSION_URL = 'https://raw.githubusercontent.com/HossamAldeenHassan/quran/main/version.json';
  // Fallback download page; also the only origin/prefix a remote
  // apkUrl is allowed to point at, so a tampered version.json cannot
  // send users to an arbitrary download.
  var DEFAULT_APK_URL = 'https://github.com/HossamAldeenHassan/quran/releases/latest';
  var APK_URL_PREFIX = 'https://github.com/HossamAldeenHassan/quran/';
  // CI ينشر لكل إصدار ملفًا بهذا الاسم تمامًا داخل الـ release:
  //   releases/latest/download/noor-al-islam-v<version>.apk
  // و releases/latest لا يشير أبدًا إلى prerelease، فنسخة debug لا
  // تُعرض كتحديث فوق نسخة موقّعة.
  var APK_ASSET_BASE = 'https://github.com/HossamAldeenHassan/quran/releases/latest/download/noor-al-islam-v';
  var CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // at most once every 6 hours, only while the app is open
  var SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;     // «لاحقًا» = 3 days
  var LS_LAST_CHECK = 'noorUpdate.lastCheck';
  var LS_SNOOZE_UNTIL = 'noorUpdate.snoozeUntil';
  var LS_DISMISSED = 'noorUpdate.dismissedVersion';
  var LS_PENDING_APK = 'noorUpdate.pendingApk';
  var LS_INSTALLING = 'noorUpdate.installing';
  // جلسة تثبيت بدأت فعلًا: لا بانر تحديث ثانٍ ولا جلسة ثانية فوقها.
  // علامة محفوظة لأن أندرويد قد يغلق التطبيق أثناء استبداله، وعند
  // الإقلاع بالإصدار الجديد تُمسح وتُعلن النتيجة. إن بقيت أكثر من
  // ١٠ دقائق ونحن على الإصدار القديم فالتثبيت أُلغي/تعثر، فنعود
  // لعرض «تثبيت الآن» من الملف المنزَّل دون تنزيل جديد.
  var INSTALLING_STALE_MS = 10 * 60 * 1000;
  var INSTALL_POLL_MS = 1500;

  function isNative() { return NativeUpdateAdapter.isNative(); }

  // SOLID/DIP: الواجهة تعتمد على محوّلات صغيرة (ISP) لا على
  // localStorage/Capacitor/fetch مباشرة؛ استبدال أيٍّ منها في
  // الاختبار أو مستقبلًا لا يلمس آلة حالة المحدّث (OCP).
  var StorageAdapter = {
    get: function (key) {
      try { return window.localStorage.getItem(key); } catch (e) { return null; }
    },
    set: function (key, value) {
      try { window.localStorage.setItem(key, String(value)); } catch (e) {}
    },
    remove: function (key) {
      try { window.localStorage.removeItem(key); } catch (e) {}
    }
  };
  var NativeUpdateAdapter = {
    plugin: function () {
      var cap = window.Capacitor;
      return (cap && cap.Plugins && cap.Plugins.ApkUpdater) || null;
    },
    isNative: function () {
      return !!(window.Capacitor && window.Capacitor.isNativePlatform &&
        window.Capacitor.isNativePlatform());
    }
  };
  var VersionFeedAdapter = {
    fetchJson: function (url, timeoutMs) {
      var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs || 15000) : null;
      return fetch(url, {
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (res) {
        if (timer) clearTimeout(timer);
        return res;
      }, function (err) {
        if (timer) clearTimeout(timer);
        throw err;
      });
    }
  };
  // OCP: أكواد فشل قابلة لإعادة المحاولة داخل التطبيق؛ إضافة كود
  // جديد سطر واحد هنا بدل تعديل منطق التفرّع.
  var RETRYABLE_CODES = {
    'incomplete': true, 'bad-file': true, 'network': true,
    'download-failed': true, 'no-space': true, 'write-failed': true,
    'busy': true
  };
  function isRetryableCode(code) {
    return !!RETRYABLE_CODES[code] || code.indexOf('http-') === 0;
  }
  function lsGet(key) { return StorageAdapter.get(key); }
  function lsSet(key, value) { StorageAdapter.set(key, value); }

  // "1.2.3" / "v1.2" -> [1,2,3]; anything unparseable -> null.
  function parseVersion(v) {
    if (typeof v !== 'string') return null;
    var m = v.trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
    if (!m) return null;
    return [Number(m[1]), Number(m[2]), Number(m[3] || 0)];
  }

  // >0 if a is newer than b, <0 if older, 0 if equal/unparseable.
  function compareVersions(a, b) {
    var pa = parseVersion(a);
    var pb = parseVersion(b);
    if (!pa || !pb) return 0;
    for (var i = 0; i < 3; i++) {
      if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
    }
    return 0;
  }

  function safeApkUrl(url) {
    if (typeof url === 'string' &&
        /^https:\/\/github\.com\/HossamAldeenHassan\/quran\/releases\/(latest|download\/[^/]+\/noor-al-islam-v\d+\.\d+\.\d+\.apk)$/.test(url)) return url;
    return DEFAULT_APK_URL;
  }

  // "1.9.1" -> "1.9.1"; anything else -> null (so a malformed
  // version can never be pasted into a download URL).
  function strictVersion(v) {
    if (typeof v !== 'string') return null;
    var t = v.trim().replace(/^v/i, '');
    return /^\d+\.\d+\.\d+$/.test(t) ? t : null;
  }

  // A direct asset URL is what makes one-tap updating possible. version.json
  // may name an exact asset; otherwise the name is derived from the version
  // field, which CI keeps identical to the published file name.
  function resolveApkUrl(remote) {
    var v = strictVersion(remote && remote.version);
    if (!v) return { url: DEFAULT_APK_URL, direct: false };
    // مطابقة تامة لاسم الأصل المتوقع لهذا الإصدار: رابط مُعلن
    // لإصدار آخر أو مسار ملتف (../) لا يُقبل أبدًا.
    var expected = APK_ASSET_BASE + v + '.apk';
    var declared = remote && typeof remote.apkUrl === 'string' ? remote.apkUrl : '';
    if (declared && declared !== expected) {
      return { url: expected, direct: true };
    }
    return { url: expected, direct: true };
  }

  function toast(msg) {
    try {
      if (window.NoorApp && window.NoorApp.toast) window.NoorApp.toast(msg);
    } catch (e) {}
  }

  function setStatus(msg) {
    var el = document.getElementById('update-check-status');
    if (el) el.textContent = msg;
  }

  /* ---------- banner (shared with the service-worker prompt) ---------- */

  function hideBanner() {
    var el = document.getElementById('update-banner');
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  // opts: {kind, title, body, primaryLabel, primaryHref?, onPrimary?,
  //        onLater?, onDismiss?}
  // All text goes through textContent: remote release notes can never
  // inject markup into the page.
  function showBanner(opts) {
    var existing = document.getElementById('update-banner');
    // A pending service-worker update is the more urgent prompt; a
    // version banner must not replace it.
    if (existing && existing.dataset.kind === 'sw' && opts.kind !== 'sw') return;
    hideBanner();

    var bar = document.createElement('div');
    bar.id = 'update-banner';
    bar.className = 'update-banner';
    bar.dataset.kind = opts.kind || 'version';
    bar.setAttribute('role', 'status');

    var text = document.createElement('div');
    text.className = 'update-banner-text';
    var title = document.createElement('b');
    title.textContent = opts.title;
    text.appendChild(title);
    if (opts.body) {
      var body = document.createElement('div');
      body.className = 'mut';
      body.textContent = opts.body;
      text.appendChild(body);
    }
    bar.appendChild(text);

    var actions = document.createElement('div');
    actions.className = 'update-banner-actions';

    var primary;
    if (opts.primaryHref) {
      primary = document.createElement('a');
      primary.href = opts.primaryHref;
      primary.target = '_blank';
      primary.rel = 'noopener noreferrer';
    } else {
      primary = document.createElement('button');
      primary.type = 'button';
    }
    primary.className = 'btn btn-gold';
    primary.textContent = opts.primaryLabel;
    if (opts.primaryDisabled) {
      primary.disabled = true;
      primary.setAttribute('aria-disabled', 'true');
    }
    primary.addEventListener('click', function () {
      hideBanner();
      if (opts.onPrimary) opts.onPrimary();
    });
    actions.appendChild(primary);

    if (opts.onLater) {
      var later = document.createElement('button');
      later.type = 'button';
      later.className = 'btn btn-outline';
      later.textContent = 'لاحقًا';
      later.addEventListener('click', function () {
        hideBanner();
        opts.onLater();
      });
      actions.appendChild(later);
    }

    if (opts.onDismiss) {
      var dismiss = document.createElement('button');
      dismiss.type = 'button';
      dismiss.className = 'btn btn-outline update-banner-x';
      dismiss.setAttribute('aria-label', 'إغلاق تنبيه التحديث');
      dismiss.textContent = '×';
      dismiss.addEventListener('click', function () {
        hideBanner();
        opts.onDismiss();
      });
      actions.appendChild(dismiss);
    }

    bar.appendChild(actions);
    document.body.appendChild(bar);
  }

  /* ---------- version check ---------- */

  function showVersionBanner(remote) {
    currentRemote = remote;
    if (installingApk && remote && remote.version === installingApk.version) {
      showInstallingBanner();
      pollInstallStatus();
      return;
    }
    // تنزيل جارٍ فعلًا: لا بانر جديد فوقه ولا استدعاء تنزيل ثانٍ يصطدم
    // بـ busy الأصلي فيُعامل كفشل نهائي (سبب رسالة «هناك تنزيل جارٍ
    // بالفعل» ثم التوجيه للتنزيل اليدوي). نعيد إظهار شريط التقدم فقط.
    if (updateState === 'downloading') {
      showProgressCard();
      setStatus('جاري تنزيل التحديث… انتظر حتى تظهر شاشة التثبيت.');
      return;
    }
    var alreadyDownloaded = !!(pendingApk && pendingApk.path &&
      pendingApk.version === remote.version);
    var notes = typeof remote.notes === 'string' ? remote.notes.slice(0, 500) : '';
    var native = isNative();
    var inApp = native && !!updater() && resolveApkUrl(remote).direct;
    if (alreadyDownloaded) inApp = true;
    var body = 'إصدارك الحالي ' + APP_VERSION + '، والجديد ' + remote.version + '.' +
      (notes ? ' ' + notes : '') +
      (alreadyDownloaded
        ? ' التحديث منزَّل على الجهاز بالفعل — اضغط «تثبيت الآن» وستظهر شاشة التثبيت مباشرة دون تنزيل جديد.'
        : inApp
        ? ' ينزّل التطبيق الملف بنفسه بشريط تقدّم، وبعدها تظهر شاشة التثبيت بضغطة واحدة — بياناتك تبقى كما هي.'
        : native
          ? ' نزّل ملف APK وثبّته فوق التطبيق الحالي دون حذفه، وستبقى بياناتك كما هي.'
          : ' نسخة الويب تُحدَّث تلقائيًا — أعد تحميل الصفحة للحصول على الجديد.');
    showBanner({
      kind: 'version',
      title: 'يوجد تحديث جديد لنور الإسلام',
      body: body,
      primaryLabel: native ? (alreadyDownloaded ? 'تثبيت الآن' : inApp ? 'تحديث الآن' : 'تنزيل التحديث') : 'إعادة تحميل',
      primaryHref: native && !inApp ? safeApkUrl(remote.apkUrl) : null,
      onPrimary: function () {
        if (!native) {
          window.location.reload();
          return;
        }
        // لا تأجيل عند مجرد الضغط: التأجيل كان يخفي البانر ٣ أيام حتى
        // لو فشل التنزيل، فيبدو للمستخدم أنه «لا يوجد تحديث». التأجيل
        // لزر «لاحقًا» الصريح فقط.
        if (alreadyDownloaded) { bindResume(); installApk(); return; }
        if (inApp) startUpdate(remote);
      },
      onLater: function () { lsSet(LS_SNOOZE_UNTIL, Date.now() + SNOOZE_MS); },
      onDismiss: function () { lsSet(LS_DISMISSED, remote.version); }
    });
  }

  // manual=true (settings button) bypasses the daily throttle, the
  // snooze and the per-version dismissal, and reports the outcome.
  // Automatic checks are completely silent on any failure.
  var checkInFlight = null;
  function check(manual) {
    if (checkInFlight) return checkInFlight;
    var p = checkOnce(manual);
    checkInFlight = p;
    var clear = function () { if (checkInFlight === p) checkInFlight = null; };
    p.then(clear, clear);
    return p;
  }
  function checkOnce(manual) {
    if (installingApk) {
      showInstallingBanner();
      pollInstallStatus();
      return Promise.resolve(currentRemote);
    }
    if (updateState === 'downloading') {
      if (manual) {
        setStatus('جاري تنزيل التحديث… انتظر حتى تظهر شاشة التثبيت.');
        showProgressCard();
      }
      return Promise.resolve(currentRemote);
    }
    var now = Date.now();
    if (!manual) {
      var last = Number(lsGet(LS_LAST_CHECK) || 0);
      if (last > now) last = 0; // ساعة جهاز قفزت: لا كتم أبدي
      if (last && now - last < CHECK_INTERVAL_MS) return Promise.resolve(null);
      var snooze = Number(lsGet(LS_SNOOZE_UNTIL) || 0);
      if (snooze > now + SNOOZE_MS) snooze = 0;
      if (snooze && now < snooze) return Promise.resolve(null);
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (manual && pendingApk && compareVersions(pendingApk.version, APP_VERSION) > 0) {
        showVersionBanner(currentRemote && currentRemote.version === pendingApk.version
          ? currentRemote : { version: pendingApk.version, notes: '' });
        return Promise.resolve(null);
      }
      if (manual) {
        setStatus('لا يوجد اتصال بالإنترنت حاليًا — جرّب مرة أخرى عند الاتصال.');
        toast('لا يوجد اتصال بالإنترنت');
      }
      return Promise.resolve(null);
    }
    if (manual) setStatus('جاري التحقق من وجود تحديثات…');

    return VersionFeedAdapter.fetchJson(VERSION_URL, 15000).then(function (res) {
      // A completed HTTP response counts as today's check even if it
      // is an error; a network failure (offline) does not, so the
      // next online launch can still check.
      lsSet(LS_LAST_CHECK, Date.now());
      if (!res.ok) throw new Error('version fetch ' + res.status);
      return res.json();
    }).then(function (remote) {
      if (!remote || !strictVersion(remote.version)) {
        if (manual) setStatus('تعذّر التحقق من التحديثات الآن — جرّب لاحقًا.');
        return null;
      }
      remote.version = strictVersion(remote.version);
      if (compareVersions(remote.version, APP_VERSION) > 0) {
        if (!manual && lsGet(LS_DISMISSED) === remote.version) return remote;
        if (manual) setStatus('يوجد إصدار جديد: ' + remote.version + ' (إصدارك ' + APP_VERSION + ').');
        // ملف منزَّل من محاولة سابقة (أُغلق التطبيق أو حُجبت شاشة
        // التثبيت في الخلفية): نعرض التثبيت مباشرة بدل إعادة التنزيل.
        return discoverDownloaded(remote).then(function () {
          showVersionBanner(remote);
          return remote;
        });
      } else if (manual) {
        setStatus('أنت على أحدث إصدار (' + APP_VERSION + ') ✓');
        toast('أنت على أحدث إصدار ✓');
      }
      return remote;
    }).catch(function () {
      if (manual) {
        setStatus('تعذّر التحقق من التحديثات — تحقق من الاتصال وجرّب مرة أخرى.');
        toast('تعذّر التحقق من التحديثات');
      }
      return null;
    });
  }

  /* ---------- in-app APK download + install ---------- */

  var currentRemote = null;  // آخر إصدار عُرض، لرسائل الخطأ
  var pendingRemote = null;  // إصدار توقف عند إذن التثبيت
  var pendingApk = loadPendingApk(); // {version, path}: نُزّل ولم يُثبَّت بعد
  // آلة حالة واحدة للمحدّث: idle | checking-permission |
  // awaiting-permission | downloading | installing. غيابها كان جذر
  // العطل: الرجوع من شاشة الإذن أو الفحص اليدوي أثناء التنزيل كان
  // يبدأ تنزيلًا ثانيًا يرفضه الأصلي بـ busy، فتخفي الواجهة التقدم
  // وتعرض التنزيل اليدوي بينما التنزيل الحقيقي يكمل صامتًا.
  var completedUpdateVersion = null;
  var installingApk = loadInstallingApk(); // {version, path, startedAt}
  var updateState = installingApk ? 'installing' : 'idle';
  var installPollTimer = null;
  var progressEl = null;
  var progressHandle = null;
  var resumeBound = false;
  var busyPollTimer = null;
  // حارس حلقة التثبيت: فتح المثبّت تلقائيًا مرة واحدة لكل ملف في
  // الجلسة. بدونه كان كل رجوع للتطبيق (visibility/appStateChange)
  // يعيد فتح المثبّت على نفس الملف، فإذا رفضه أندرويد بـ parsing
  // error تكررت الشاشة بلا نهاية. إعادة المحاولة بعدها يدوية من
  // البانر («تثبيت الآن») فقط.
  var autoInstallTriedPath = null;

  function loadPendingApk() {
    try {
      var raw = lsGet(LS_PENDING_APK);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.path || !strictVersion(parsed.version)) return null;
      if (compareVersions(parsed.version, APP_VERSION) <= 0) {
        try { window.localStorage.removeItem(LS_PENDING_APK); } catch (e) {}
        return null;
      }
      return parsed;
    } catch (e) { return null; }
  }
  function persistPendingApk() {
    try {
      if (pendingApk) lsSet(LS_PENDING_APK, JSON.stringify(pendingApk));
      else window.localStorage.removeItem(LS_PENDING_APK);
    } catch (e) {}
  }
  function loadInstallingApk() {
    try {
      var raw = lsGet(LS_INSTALLING);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !strictVersion(parsed.version)) {
        window.localStorage.removeItem(LS_INSTALLING);
        return null;
      }
      if (compareVersions(parsed.version, APP_VERSION) <= 0) {
        // أقلعنا بالإصدار الذي كان يُثبَّت: نجح التحديث. نمسح
        // العلامتين حتى لا يظهر بانر لنفس الإصدار أبدًا.
        completedUpdateVersion = parsed.version;
        window.localStorage.removeItem(LS_INSTALLING);
        window.localStorage.removeItem(LS_PENDING_APK);
        pendingApk = null;
        return null;
      }
      if (!parsed.startedAt || Date.now() - Number(parsed.startedAt) > INSTALLING_STALE_MS) {
        window.localStorage.removeItem(LS_INSTALLING);
        return null;
      }
      return parsed;
    } catch (e) { return null; }
  }
  function persistInstallingApk() {
    try {
      if (installingApk) lsSet(LS_INSTALLING, JSON.stringify(installingApk));
      else window.localStorage.removeItem(LS_INSTALLING);
    } catch (e) {}
  }
  function clearInstallingApk() {
    installingApk = null;
    persistInstallingApk();
    if (installPollTimer) { clearInterval(installPollTimer); installPollTimer = null; }
  }
  // حالة التثبيت ليست زرًا: بانر توضيحي بلا «تحديث الآن» ثانية،
  // لأن الضغطة الثانية كانت تفتح جلسة تثبيت فوق جلسة جارية.
  function showInstallingBanner() {
    if (!installingApk) return;
    var msg = 'جاري تثبيت الإصدار ' + installingApk.version +
      ' — اضغط «تثبيت» في شاشة أندرويد إن ظهرت، ولا تضغط تحديث مرة أخرى. ' +
      'قد يغلق التطبيق لحظة أثناء استبداله ثم يفتح بالإصدار الجديد، وبياناتك تبقى كما هي.';
    setStatus(msg);
    showBanner({
      kind: 'installing',
      title: 'جاري تثبيت التحديث…',
      body: msg,
      primaryLabel: 'جاري التثبيت…',
      primaryDisabled: true,
      onPrimary: function () {}
    });
  }
  function installFailureText(status) {
    if (status === 3) return 'أُلغي التثبيت قبل اكتماله.';
    if (status === 6) return 'المساحة على الجهاز لا تكفي لإتمام التثبيت.';
    if (status === 2) return 'حجب أندرويد التثبيت.';
    if (status === 5) return 'تعارض التثبيت مع نسخة موجودة.';
    return 'لم يكتمل التثبيت.';
  }
  // النصف الأصلي يسجل نتيجة جلسة PackageInstaller الحقيقية؛ نقرؤها
  // بدل تخمين أن العودة للمقدمة تعني إلغاءً (كانت تعيد البانر).
  function pollInstallStatus() {
    if (!installingApk || installPollTimer) return;
    var up = updater();
    if (!up || typeof up.installStatus !== 'function') return;
    var tick = function () {
      if (!installingApk) return;
      if (Date.now() - Number(installingApk.startedAt || 0) > INSTALLING_STALE_MS) {
        var staleVersion = installingApk.version;
        clearInstallingApk();
        updateState = 'idle';
        showVersionBanner(currentRemote || { version: staleVersion, notes: '' });
        return;
      }
      var asking;
      try { asking = up.installStatus(); } catch (e) { return; }
      if (!asking || typeof asking.then !== 'function') return;
      asking.then(function (res) {
        if (!installingApk || !res) return;
        var at = Number(res.at || 0);
        if (at && at < Number(installingApk.startedAt || 0) - 1000) return; // نتيجة قديمة
        if (res.version && res.version !== installingApk.version) return;
        var status = Number(res.status);
        if (status === -1 || status === 0) { showInstallingBanner(); return; }
        if (status >= 1) {
          var failedVersion = installingApk.version;
          clearInstallingApk();
          updateState = 'idle';
          showVersionBanner(currentRemote || { version: failedVersion, notes: '' });
          toast(installFailureText(status) + ' الملف منزَّل، جرّب «تثبيت الآن».');
        }
      }).catch(function () {});
    };
    tick();
    installPollTimer = setInterval(tick, INSTALL_POLL_MS);
  }
  // يسأل النصف الأصلي عن ملف منزَّل جاهز لهذا الإصدار (إن وُجدت
  // الدالة؛ النسخ الأقدم لا تعرفها فنكمل بلا اكتشاف).
  function discoverDownloaded(remote) {
    var up = updater();
    if (!isNative() || !up || typeof up.status !== 'function') {
      return Promise.resolve(null);
    }
    var asking;
    try { asking = up.status(); } catch (e) { return Promise.resolve(null); }
    if (!asking || typeof asking.then !== 'function') return Promise.resolve(null);
    return asking.then(function (st) {
      var match = st && st.path &&
        st.name === 'noor-al-islam-v' + remote.version + '.apk' &&
        (!st.versionName || st.versionName === remote.version);
      if (match) {
        pendingApk = { version: remote.version, path: st.path };
        persistPendingApk();
      } else if (pendingApk && pendingApk.version === remote.version && st && !st.downloading) {
        // حالة انتظار قديمة بلا ملف فعلي: لا ندّعي «منزَّل جاهز».
        pendingApk = null;
        persistPendingApk();
      }
      return st;
    }).catch(function () { return null; });
  }

  function updater() { return NativeUpdateAdapter.plugin(); }

  function formatMb(bytes) {
    var mb = (Number(bytes) || 0) / (1024 * 1024);
    return (mb >= 10 ? Math.round(mb) : Math.round(mb * 10) / 10) + ' م.ب';
  }

  function downloadErrorText(code) {
    if (code === 'no-space') return 'المساحة على الجهاز لا تكفي.';
    if (code === 'network') return 'تعذّر الاتصال بالإنترنت.';
    if (code === 'busy') return 'هناك تنزيل جارٍ بالفعل.';
    if (code === 'incomplete') return 'التنزيل لم يكتمل — تحقق من الاتصال وجرّب مرة أخرى.';
    if (code === 'bad-file') return 'الملف المنزَّل ليس ملف تحديث صالحًا.';
    if (code === 'write-failed') return 'تعذّر حفظ ملف التحديث على الجهاز.';
    if (code === 'http-404' || code === 'http-403') return 'ملف التحديث ليس متاحًا على السيرفر بعد.';
    if (code.indexOf('http-') === 0) return 'السيرفر رفض تنزيل الملف (' + code.slice(5) + ').';
    return 'حدث خطأ أثناء التنزيل.';
  }

  var lastProgressPercent = 0;
  var lastAnnouncedMilestone = 0;
  function showProgressCard() {
    hideBanner();
    if (progressEl && progressEl.parentNode) return progressEl; // لا تصفير للعدّاد
    hideProgressCard();
    var card = document.createElement('div');
    card.id = 'update-progress';
    card.className = 'update-progress';
    // لا role=status على البطاقة كلها: كان قارئ الشاشة ينطق كل
    // تغيير في النسبة/الحجم. الإعلان على مراحل (٢٥/٥٠/٧٥/١٠٠٪)
    // من منطقة حية مخفية، والتفاصيل في شريط التقدم نفسه.
    card.setAttribute('role', 'region');
    card.setAttribute('aria-label', 'تنزيل التحديث');
    // تنسيق حرج مضمّن: حتى لو وصلت نسخة styles.css قديمة من الكاش
    // تبقى البطاقة ثابتة فوق شريط التنقل ومرئية أثناء العدّ.
    card.style.cssText = 'position:fixed;inset-inline:12px;' +
      'bottom:calc(84px + env(safe-area-inset-bottom));z-index:80;' +
      'max-width:640px;margin-inline:auto;padding:14px 16px;' +
      'border-radius:16px;border:2px solid #d4af37;' +
      'background:var(--surface,#101e19);color:var(--text,#f2ece0);' +
      'box-shadow:0 12px 34px rgba(0,0,0,.35)';

    var title = document.createElement('b');
    title.textContent = 'جاري تنزيل التحديث…';
    card.appendChild(title);

    var sub = document.createElement('div');
    sub.className = 'mut update-progress-sub';
    sub.setAttribute('aria-hidden', 'true');
    sub.textContent = 'لا تغلق التطبيق حتى ينتهي التنزيل.';
    card.appendChild(sub);

    var track = document.createElement('div');
    track.className = 'update-progress-track';
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-label', 'تقدّم تنزيل التحديث');
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', '100');
    track.setAttribute('aria-valuenow', '0');
    track.setAttribute('aria-valuetext', '0%');
    track.style.cssText = 'margin-top:12px;height:18px;border-radius:999px;' +
      'overflow:hidden;background:rgba(127,127,127,.25)';
    var bar = document.createElement('div');
    bar.className = 'update-progress-bar';
    bar.style.cssText = 'height:100%;width:0%;border-radius:999px;' +
      'background:#d4af37;transition:width .3s ease';
    track.appendChild(bar);
    card.appendChild(track);

    var row = document.createElement('div');
    row.className = 'update-progress-row';
    var pct = document.createElement('span');
    pct.className = 'update-progress-pct';
    pct.setAttribute('aria-hidden', 'true');
    pct.textContent = '0%';
    pct.style.cssText = 'font-size:1.6rem;font-weight:800;line-height:1;' +
      'direction:ltr;unicode-bidi:isolate';
    row.appendChild(pct);
    var cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn btn-outline update-progress-cancel';
    cancel.textContent = 'إلغاء';
    cancel.addEventListener('click', function () { cancelDownload(); });
    row.appendChild(cancel);
    card.appendChild(row);

    var live = document.createElement('div');
    live.className = 'update-progress-live';
    live.setAttribute('aria-live', 'polite');
    live.style.cssText = 'position:absolute;width:1px;height:1px;' +
      'overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap';
    card.appendChild(live);

    document.body.appendChild(card);
    progressEl = card;
    return card;
  }

  function setProgress(p) {
    if (!progressEl) return;
    var bar = progressEl.querySelector('.update-progress-bar');
    var pct = progressEl.querySelector('.update-progress-pct');
    var sub = progressEl.querySelector('.update-progress-sub');
    var percent = p && typeof p.percent === 'number' ? p.percent : -1;
    var done = p && typeof p.bytes === 'number' ? p.bytes : 0;
    var total = p && typeof p.total === 'number' ? p.total : 0;
    if (percent >= 0) {
      percent = Math.max(lastProgressPercent, Math.min(100, Math.round(percent)));
      lastProgressPercent = percent;
      if (bar) {
        bar.classList.remove('is-indeterminate');
        bar.style.width = percent + '%';
      }
      if (pct) pct.textContent = percent + '%';
      var trackEl = progressEl.querySelector('.update-progress-track');
      if (trackEl) {
        trackEl.setAttribute('aria-valuenow', String(percent));
        trackEl.setAttribute('aria-valuetext', percent + '%');
      }
      var milestone = percent >= 100 ? 100 : percent >= 75 ? 75 :
        percent >= 50 ? 50 : percent >= 25 ? 25 : 0;
      if (milestone > lastAnnouncedMilestone) {
        lastAnnouncedMilestone = milestone;
        var liveEl = progressEl.querySelector('.update-progress-live');
        if (liveEl) liveEl.textContent = milestone >= 100
          ? 'اكتمل تنزيل التحديث' : 'نُزّل ' + milestone + '% من التحديث';
      }
      setStatus('جاري تنزيل التحديث… ' + percent + '%' +
        (total > 0 ? ' (' + formatMb(done) + ' من ' + formatMb(total) + ')' : ''));
    } else if (bar) {
      // السيرفر لم يرسل حجم الملف: نعرض ما نُزّل بدل نسبة كاذبة،
      // وشريط التقدم بلا قيمة حالية (غير محدد) لقارئ الشاشة.
      bar.classList.add('is-indeterminate');
      var trackIndet = progressEl.querySelector('.update-progress-track');
      if (trackIndet && typeof trackIndet.removeAttribute === 'function') {
        trackIndet.removeAttribute('aria-valuenow');
        trackIndet.removeAttribute('aria-valuetext');
      }
      if (pct) pct.textContent = formatMb(done);
    }
    if (sub) {
      sub.textContent = total > 0
        ? formatMb(done) + ' من ' + formatMb(total)
        : formatMb(done);
    }
  }

  function hideProgressCard() {
    if (progressEl && progressEl.parentNode) progressEl.parentNode.removeChild(progressEl);
    progressEl = null;
    lastProgressPercent = 0;
    lastAnnouncedMilestone = 0;
  }

  function detachProgress() {
    if (progressHandle && typeof progressHandle.remove === 'function') {
      try { progressHandle.remove(); } catch (e) {}
    }
    progressHandle = null;
  }

  function cancelDownload() {
    var cancelBtn = progressEl &&
      progressEl.querySelector('.update-progress-cancel');
    if (cancelBtn) {
      if (cancelBtn.disabled) return;
      cancelBtn.disabled = true;
      cancelBtn.textContent = 'جاري الإلغاء…';
    }
    if (busyPollTimer) { clearInterval(busyPollTimer); busyPollTimer = null; }
    var up = updater();
    try { if (up) up.cancel(); } catch (e) {}
    // لو لم يصل رفض التنزيل (اتصال معلّق) لا تبقى الواجهة محبوسة.
    setTimeout(function () {
      if (updateState === 'downloading') {
        detachProgress(); hideProgressCard(); updateState = 'idle';
        if (currentRemote) showVersionBanner(currentRemote);
      }
    }, 10000);
  }

  function openInstallSettings() {
    var up = updater();
    try { if (up) up.openInstallSettings(); } catch (e) {}
  }

  // الإذن الوحيد المطلوب من المستخدم: السماح لهذا التطبيق بتثبيت
  // حزم. البانر يشرح، وشاشة الإذن تُفتح معه مباشرة (نقرة واحدة)،
  // وعند الرجوع يكمل التنزيل أو التثبيت وحده.
  function showInstallPermission(remote) {
    if (updateState !== 'downloading') updateState = 'awaiting-permission';
    pendingRemote = remote || pendingRemote;
    showBanner({
      kind: 'version',
      title: 'خطوة واحدة قبل التحديث',
      body: 'أندرويد لا يسمح لتطبيق بتثبيت تحديث نفسه قبل موافقتك مرة واحدة: فعّل «السماح من هذا المصدر» في الشاشة المفتوحة، ثم ارجع للتطبيق وسيكمل وحده. لو كان الخيار معطّلًا (في أندرويد 13 وما بعده للتطبيقات المثبّتة يدويًا)، فمن شاشة «معلومات التطبيق» افتح القائمة ⋮ واختر «السماح بالإعدادات المقيّدة».',
      primaryLabel: 'فتح الإعدادات',
      onPrimary: function () { openInstallSettings(); },
      onLater: function () {
        pendingRemote = null;
        updateState = 'idle';
        lsSet(LS_SNOOZE_UNTIL, Date.now() + SNOOZE_MS);
      },
      onDismiss: function () {
        pendingRemote = null;
        updateState = 'idle';
        if (remote && remote.version) lsSet(LS_DISMISSED, remote.version);
      }
    });
  }

  // آخر خط دفاع: نفس السلوك القديم (رابط صفحة الإصدار) مع سبب واضح
  // بالعربية، فما يبقى المستخدم عالقًا أبدًا.
  function showReleaseFallback(remote, reason) {
    var r = remote || currentRemote || {};
    showBanner({
      kind: 'version',
      title: 'تعذّر تنزيل التحديث',
      body: (reason ? reason + ' ' : '') +
        'تقدر تنزّله من صفحة الإصدار وتثبّته فوق التطبيق الحالي — بياناتك تبقى كما هي.',
      primaryLabel: 'فتح صفحة الإصدار',
      primaryHref: safeApkUrl(r.apkUrl),
      // فتح الصفحة لا يؤجل البانر: لو رجع المستخدم يجد التحديث معروضًا.
      onPrimary: function () {},
      onLater: function () { lsSet(LS_SNOOZE_UNTIL, Date.now() + SNOOZE_MS); }
    });
  }

  // فشل تنزيل قابل للإعادة (اتصال/نقص/تلف): زر إعادة محاولة داخل
  // التطبيق بدل توجيه المستخدم لصفحة الإصدار والتنزيل اليدوي.
  function showRetryBanner(remote, reason) {
    showBanner({
      kind: 'version',
      title: 'تعذّر تنزيل التحديث',
      body: (reason ? reason + ' ' : '') +
        'اضغط «حاول مرة أخرى» وسيُعاد التنزيل من داخل التطبيق — بياناتك تبقى كما هي.',
      primaryLabel: 'حاول مرة أخرى',
      onPrimary: function () { startUpdate(remote); },
      onLater: function () { lsSet(LS_SNOOZE_UNTIL, Date.now() + SNOOZE_MS); }
    });
  }

  // العودة من شاشة الإذن أو من شاشة التثبيت: نكمل من حيث توقفنا.
  function bindResume() {
    if (resumeBound) return;
    var cap = window.Capacitor;
    var App = cap && cap.Plugins && cap.Plugins.App;
    if (!App || typeof App.addListener !== 'function') return;
    resumeBound = true;
    App.addListener('appStateChange', function (state) {
      if (!state || state.isActive !== true) return;
      resumePending();
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) resumePending();
    });
  }

  // يُستدعى عند عودة التطبيق للمقدمة. يفرّغ الانتظار قبل البدء حتى
  // لا يطلق حدثا عودة متتاليان تنزيلين متنافسين.
  function resumePending() {
    if (installingApk) {
      // عودة من شاشة تأكيد أندرويد أثناء جلسة جارية ليست إلغاءً:
      // نوضّح الحالة ونراقب النتيجة، ولا نعيد البانر ولا التثبيت.
      showInstallingBanner();
      pollInstallStatus();
      return;
    }
    if (updateState === 'downloading' || updateState === 'installing' ||
        updateState === 'checking-permission') return;
    if (pendingApk) {
      if (autoInstallTriedPath === pendingApk.path) {
        showVersionBanner(currentRemote ||
          { version: pendingApk.version, notes: '' });
        return;
      }
      autoInstallTriedPath = pendingApk.path;
      installApk();
      return;
    }
    if (pendingRemote) {
      var remote = pendingRemote;
      pendingRemote = null;
      startUpdate(remote, { fromResume: true });
    }
  }

  function installApk() {
    if (installingApk) { showInstallingBanner(); pollInstallStatus(); return; }
    if (updateState === 'installing' || updateState === 'downloading') return;
    var up = updater();
    var apk = pendingApk;
    if (!up || !apk || !apk.path) {
      showReleaseFallback(currentRemote, 'تعذّر تشغيل شاشة التثبيت.');
      return;
    }
    updateState = 'installing';
    autoInstallTriedPath = apk.path;
    installingApk = { version: apk.version, path: apk.path, startedAt: Date.now() };
    persistInstallingApk();
    showInstallingBanner();
    var installing;
    try {
      installing = up.install({ path: apk.path, expectedVersion: apk.version });
    } catch (e) {
      clearInstallingApk();
      updateState = 'idle';
      showVersionBanner(currentRemote || { version: apk.version, notes: '' });
      return;
    }
    installing.then(function () {
      // الجلسة التُزمت وشاشة التأكيد في طريقها. نبقي الحالة
      // «installing» محفوظة ونراقب نتيجة النظام: العودة للمقدمة
      // لا تعيد البانر، والإلغاء الحقيقي وحده يعيد «تثبيت الآن»
      // من الملف المنزَّل دون تنزيل جديد.
      pendingRemote = null;
      showInstallingBanner();
      pollInstallStatus();
      toast('اضغط «تثبيت» في الشاشة التالية');
    }).catch(function (err) {
      var code = err && err.code ? String(err.code) : '';
      if (code === 'install-permission') {
        clearInstallingApk();
        updateState = 'awaiting-permission';
        // الملف محفوظ: يكفي منح الإذن ثم يكمل تلقائيًا عند العودة.
        showInstallPermission(currentRemote || { version: apk.version });
        return;
      }
      clearInstallingApk();
      updateState = 'idle';
      if (code === 'bad-file') {
        // الملف المحفوظ تالف وحذفه النصف الأصلي: نمسح الانتظار
        // فيعرض البانر التنزيل من جديد بدل إعادة تثبيت التالف.
        pendingApk = null;
        persistPendingApk();
        showVersionBanner(currentRemote || { version: apk.version, notes: '' });
        toast('ملف التحديث كان تالفًا وتم حذفه — نزّله مرة أخرى');
        return;
      }
      if (code === 'file-missing') {
        pendingApk = null;
        persistPendingApk();
        showVersionBanner(currentRemote || { version: apk.version, notes: '' });
        return;
      }
      showVersionBanner(currentRemote || { version: apk.version, notes: '' });
      toast('تعذّر فتح شاشة التثبيت — جرّب «تثبيت الآن» مرة أخرى');
    });
  }

  // busy من نسخة أصلية أقدم لا يعني فشلًا: تنزيل حقيقي جارٍ في
  // الخلفية. نبقي شريط التقدم ونراقب حتى ينتهي، ثم نثبّت من الملف
  // الجاهز أو نعيد عرض البانر للمحاولة — لا توجيه لتنزيل يدوي.
  function pollBusyDownload(remote) {
    if (busyPollTimer) return;
    var up = updater();
    busyPollTimer = setInterval(function () {
      var asking;
      try { asking = up && up.canInstall(); } catch (e) { asking = null; }
      if (!asking || typeof asking.then !== 'function') {
        clearInterval(busyPollTimer); busyPollTimer = null;
        updateState = 'idle'; hideProgressCard(); showVersionBanner(remote);
        return;
      }
      asking.then(function (res) {
        if (res && res.downloading === true) return;
        clearInterval(busyPollTimer); busyPollTimer = null;
        updateState = 'idle';
        detachProgress(); hideProgressCard();
        discoverDownloaded(remote).then(function () {
          if (pendingApk && pendingApk.version === remote.version) installApk();
          else showVersionBanner(remote);
        });
      }).catch(function () {});
    }, 2000);
  }

  function beginDownload(remote, url) {
    if (updateState === 'downloading') { showProgressCard(); return; }
    var up = updater();
    var v = strictVersion(remote.version);
    pendingRemote = null;
    updateState = 'downloading';
    showProgressCard();
    setProgress({ percent: 0, bytes: 0, total: 0 });
    if (!progressHandle && typeof up.addListener === 'function') {
      // addListener في Capacitor يرجع Promise<handle> لا handle مباشرة؛
      // معاملته كـ handle كان يجعل detachProgress بلا أثر.
      var added = up.addListener('progress', function (p) { setProgress(p); });
      if (added && typeof added.then === 'function') {
        added.then(function (handle) {
          if (updateState === 'downloading') progressHandle = handle;
          else if (handle && typeof handle.remove === 'function') handle.remove();
        }).catch(function () {});
      } else {
        progressHandle = added;
      }
    }
    var downloadingPromise;
    try {
      downloadingPromise = up.download({
        url: url, fileName: 'noor-al-islam-v' + v + '.apk', expectedVersion: v
      });
    } catch (e) {
      detachProgress(); hideProgressCard(); updateState = 'idle';
      showRetryBanner(remote, downloadErrorText('download-failed'));
      return;
    }
    downloadingPromise.then(function (res) {
      detachProgress();
      hideProgressCard();
      updateState = 'idle';
      if (!res || !res.path) {
        showReleaseFallback(remote, 'تعذّر حفظ الملف على الجهاز.');
        return;
      }
      pendingApk = { version: remote.version, path: res.path };
      persistPendingApk();
      bindResume();
      // اكتمل التنزيل والتطبيق في الخلفية (المستخدم فتح صفحة الإصدار
      // مثلًا): إطلاق المثبّت من الخلفية تحجبه أندرويد/سامسونج بصمت.
      // نؤجل لعودة التطبيق للمقدمة فيُفتح المثبّت وحده.
      if (typeof document !== 'undefined' && document.hidden) {
        setStatus('اكتمل تنزيل التحديث — سيظهر التثبيت عند عودتك للتطبيق.');
        toast('اكتمل تنزيل التحديث');
        return;
      }
      installApk();
    }).catch(function (err) {
      var code = err && err.code ? String(err.code) : '';
      if (code === 'busy') {
        // لا نخفي التقدم ولا نفصل المستمع ولا نعرض بديلًا يدويًا.
        showProgressCard();
        setStatus('جاري تنزيل التحديث… انتظر حتى تظهر شاشة التثبيت.');
        pollBusyDownload(remote);
        return;
      }
      detachProgress();
      hideProgressCard();
      updateState = 'idle';
      if (code === 'cancelled') {
        showVersionBanner(remote);
        return;
      }
      if (isRetryableCode(code)) {
        showRetryBanner(remote, downloadErrorText(code));
        return;
      }
      showReleaseFallback(remote, downloadErrorText(code));
    });
  }

  // نقطة الدخول: تُطلب مرة من بانر التحديث، وتُستأنف وحدها بعد منح الإذن.
  function startUpdate(remote, opts) {
    if (!remote) return;
    if (updateState === 'downloading') { showProgressCard(); return; }
    if (installingApk) { showInstallingBanner(); pollInstallStatus(); return; }
    if (updateState === 'checking-permission' || updateState === 'installing') return;
    currentRemote = remote;
    var up = updater();
    var target = resolveApkUrl(remote);
    if (!isNative() || !up || typeof up.download !== 'function' || !target.direct) {
      updateState = 'idle';
      showReleaseFallback(remote, '');
      return;
    }
    bindResume();
    updateState = 'checking-permission';
    var asking;
    try { asking = up.canInstall(); } catch (e) { asking = null; }
    if (!asking || typeof asking.then !== 'function') {
      updateState = 'idle';
      showReleaseFallback(remote, '');
      return;
    }
    asking.then(function (res) {
      if (res && res.granted === true) {
        beginDownload(remote, target.url);
        return;
      }
      showInstallPermission(remote);
      // عند الرجوع من الإعدادات بلا منح لا نعيد فتحها في حلقة؛
      // الفتح التلقائي عند نقرة صريحة فقط.
      if (!opts || !opts.fromResume) openInstallSettings();
    }).catch(function () {
      // تعذّر السؤال: نجرّب التنزيل، وإن كان الإذن ناقصًا فعلا
      // فـ install() سيبلغ عنه ويعرض شاشة الإذن.
      beginDownload(remote, target.url);
    });
  }

  /* ---------- settings card ---------- */

  function settingsCardHtml() {
    return '<div class="card">' +
      '<b>تحديثات التطبيق</b>' +
      '<p class="mut">الإصدار الحالي: <bdi dir="ltr">' + APP_VERSION + '</bdi>. ' +
      (isNative()
        ? 'عند صدور إصدار جديد يظهر تنبيه داخل التطبيق؛ زر «تحديث الآن» ينزّل ملف APK بنفسه بشريط تقدّم ثم يفتح شاشة تثبيت أندرويد بضغطة واحدة، فوق التطبيق الحالي دون حذفه، فتبقى بياناتك كما هي. أندرويد يعرض تأكيد التثبيت دائمًا.'
        : 'نسخة الويب تُحدَّث تلقائيًا عند إعادة تحميل الصفحة؛ والتحقق هنا يخبرك إن صدر إصدار أحدث.') +
      '</p>' +
      '<div class="actions-row">' +
        '<button class="btn btn-outline" type="button" onclick="window.NoorUpdate && NoorUpdate.check(true)">التحقق من التحديثات</button>' +
      '</div>' +
      '<p class="mut" id="update-check-status" role="status" style="margin-bottom:0"></p>' +
      '<p class="mut" style="margin-bottom:0">الخصوصية: التحقق من التحديثات يحدث مرة كل ٦ ساعات على الأكثر وأثناء فتح التطبيق وعند وجود إنترنت فقط، وينزّل ملف إصدار صغيرًا (version.json) من مستودع المشروع على GitHub دون إرسال أي معرّفات أو بيانات عنك أو عن جهازك، ودون حسابات أو تتبع.</p>' +
    '</div>';
  }

  window.NoorUpdate = {
    APP_VERSION: APP_VERSION,
    check: check,
    compareVersions: compareVersions,
    isNative: isNative,
    showBanner: showBanner,
    hideBanner: hideBanner,
    resolveApkUrl: resolveApkUrl,
    startUpdate: startUpdate,
    settingsCardHtml: settingsCardHtml,
    _getState: function () { return updateState; }
  };

  // Automatic check shortly after boot so it never competes with
  // first paint or offline data warm-up.
  function scheduleAutoCheck() {
    bindResume();
    if (completedUpdateVersion) {
      setTimeout(function () {
        toast('تم التحديث إلى الإصدار ' + completedUpdateVersion + ' ✓');
        setStatus('أنت على أحدث إصدار (' + APP_VERSION + ') ✓');
      }, 1200);
    }
    if (installingApk) { showInstallingBanner(); pollInstallStatus(); }
    setTimeout(function () { check(false); }, 4000);
    setInterval(function () { check(false); }, CHECK_INTERVAL_MS);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleAutoCheck);
  } else {
    scheduleAutoCheck();
  }
})();

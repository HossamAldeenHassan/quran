/* Noor Al Islam — in-app update check (offline-first, disclosed).
 *
 * How it works:
 *  - APP_VERSION below is the single source of truth for the running
 *    build's version; the settings/about UI reads it from here.
 *    Bump it together with version.json (repo root) and package.json
 *    on every release — see إصدار-وتحديثات.md. CI fails the build if
 *    the three disagree.
 *  - At most once per day, and only while online, the app fetches the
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

  var APP_VERSION = '1.9.1';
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
  var CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000; // at most once a day
  var SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;     // «لاحقًا» = 3 days
  var LS_LAST_CHECK = 'noorUpdate.lastCheck';
  var LS_SNOOZE_UNTIL = 'noorUpdate.snoozeUntil';
  var LS_DISMISSED = 'noorUpdate.dismissedVersion';

  function isNative() {
    return !!(window.Capacitor && window.Capacitor.isNativePlatform &&
      window.Capacitor.isNativePlatform());
  }

  function lsGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function lsSet(key, value) {
    try { window.localStorage.setItem(key, String(value)); } catch (e) {}
  }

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
    if (typeof url === 'string' && url.indexOf(APK_URL_PREFIX) === 0) return url;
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
    var declared = remote && typeof remote.apkUrl === 'string' ? remote.apkUrl : '';
    if (declared.indexOf(APK_URL_PREFIX) === 0 && declared.indexOf('/releases/download/') !== -1) {
      return { url: declared, direct: true };
    }
    var v = strictVersion(remote && remote.version);
    if (!v) return { url: DEFAULT_APK_URL, direct: false };
    return { url: APK_ASSET_BASE + v + '.apk', direct: true };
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
    var notes = typeof remote.notes === 'string' ? remote.notes.slice(0, 500) : '';
    var native = isNative();
    var inApp = native && !!updater() && resolveApkUrl(remote).direct;
    var body = 'إصدارك الحالي ' + APP_VERSION + '، والجديد ' + remote.version + '.' +
      (notes ? ' ' + notes : '') +
      (inApp
        ? ' ينزّل التطبيق الملف بنفسه بشريط تقدّم، وبعدها تظهر شاشة التثبيت بضغطة واحدة — بياناتك تبقى كما هي.'
        : native
          ? ' نزّل ملف APK وثبّته فوق التطبيق الحالي دون حذفه، وستبقى بياناتك كما هي.'
          : ' نسخة الويب تُحدَّث تلقائيًا — أعد تحميل الصفحة للحصول على الجديد.');
    showBanner({
      kind: 'version',
      title: 'يوجد تحديث جديد لنور الإسلام',
      body: body,
      primaryLabel: native ? (inApp ? 'تحديث الآن' : 'تنزيل التحديث') : 'إعادة تحميل',
      primaryHref: native && !inApp ? safeApkUrl(remote.apkUrl) : null,
      onPrimary: function () {
        if (!native) {
          window.location.reload();
          return;
        }
        // Remind again in 3 days if the update was not installed.
        lsSet(LS_SNOOZE_UNTIL, Date.now() + SNOOZE_MS);
        if (inApp) startUpdate(remote);
      },
      onLater: function () { lsSet(LS_SNOOZE_UNTIL, Date.now() + SNOOZE_MS); },
      onDismiss: function () { lsSet(LS_DISMISSED, remote.version); }
    });
  }

  // manual=true (settings button) bypasses the daily throttle, the
  // snooze and the per-version dismissal, and reports the outcome.
  // Automatic checks are completely silent on any failure.
  function check(manual) {
    var now = Date.now();
    if (!manual) {
      var last = Number(lsGet(LS_LAST_CHECK) || 0);
      if (last && now - last < CHECK_INTERVAL_MS) return Promise.resolve(null);
      var snooze = Number(lsGet(LS_SNOOZE_UNTIL) || 0);
      if (snooze && now < snooze) return Promise.resolve(null);
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (manual) {
        setStatus('لا يوجد اتصال بالإنترنت حاليًا — جرّب مرة أخرى عند الاتصال.');
        toast('لا يوجد اتصال بالإنترنت');
      }
      return Promise.resolve(null);
    }
    if (manual) setStatus('جاري التحقق من وجود تحديثات…');

    return fetch(VERSION_URL, {
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer'
    }).then(function (res) {
      // A completed HTTP response counts as today's check even if it
      // is an error; a network failure (offline) does not, so the
      // next online launch can still check.
      lsSet(LS_LAST_CHECK, Date.now());
      if (!res.ok) throw new Error('version fetch ' + res.status);
      return res.json();
    }).then(function (remote) {
      if (!remote || !parseVersion(remote.version)) {
        if (manual) setStatus('تعذّر التحقق من التحديثات الآن — جرّب لاحقًا.');
        return null;
      }
      if (compareVersions(remote.version, APP_VERSION) > 0) {
        if (!manual && lsGet(LS_DISMISSED) === remote.version) return remote;
        if (manual) setStatus('يوجد إصدار جديد: ' + remote.version + ' (إصدارك ' + APP_VERSION + ').');
        showVersionBanner(remote);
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
  var pendingApk = null;     // {version, path}: نُزّل ولم يُثبَّت بعد
  var progressEl = null;
  var progressHandle = null;
  var resumeBound = false;

  function updater() {
    var cap = window.Capacitor;
    return (cap && cap.Plugins && cap.Plugins.ApkUpdater) || null;
  }

  function formatMb(bytes) {
    var mb = (Number(bytes) || 0) / (1024 * 1024);
    return (mb >= 10 ? Math.round(mb) : Math.round(mb * 10) / 10) + ' م.ب';
  }

  function downloadErrorText(code) {
    if (code === 'no-space') return 'المساحة على الجهاز لا تكفي.';
    if (code === 'network') return 'تعذّر الاتصال بالإنترنت.';
    if (code === 'busy') return 'هناك تنزيل جارٍ بالفعل.';
    if (code === 'http-404' || code === 'http-403') return 'ملف التحديث ليس متاحًا على السيرفر بعد.';
    if (code.indexOf('http-') === 0) return 'السيرفر رفض تنزيل الملف (' + code.slice(5) + ').';
    return 'حدث خطأ أثناء التنزيل.';
  }

  function showProgressCard() {
    hideProgressCard();
    var card = document.createElement('div');
    card.id = 'update-progress';
    card.className = 'update-progress';
    card.setAttribute('role', 'status');

    var title = document.createElement('b');
    title.textContent = 'جاري تنزيل التحديث…';
    card.appendChild(title);

    var sub = document.createElement('div');
    sub.className = 'mut update-progress-sub';
    sub.textContent = 'لا تغلق التطبيق حتى ينتهي التنزيل.';
    card.appendChild(sub);

    var track = document.createElement('div');
    track.className = 'update-progress-track';
    var bar = document.createElement('div');
    bar.className = 'update-progress-bar';
    bar.style.width = '0%';
    track.appendChild(bar);
    card.appendChild(track);

    var row = document.createElement('div');
    row.className = 'update-progress-row';
    var pct = document.createElement('span');
    pct.className = 'update-progress-pct';
    pct.textContent = '0٪';
    row.appendChild(pct);
    var cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn btn-outline';
    cancel.textContent = 'إلغاء';
    cancel.addEventListener('click', function () { cancelDownload(); });
    row.appendChild(cancel);
    card.appendChild(row);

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
      if (bar) {
        bar.classList.remove('is-indeterminate');
        bar.style.width = Math.max(0, Math.min(100, percent)) + '%';
      }
      if (pct) pct.textContent = percent + '٪';
    } else if (bar) {
      // السيرفر لم يرسل حجم الملف: نعرض ما نُزّل بدل نسبة كاذبة.
      bar.classList.add('is-indeterminate');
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
  }

  function detachProgress() {
    if (progressHandle && typeof progressHandle.remove === 'function') {
      try { progressHandle.remove(); } catch (e) {}
    }
    progressHandle = null;
  }

  function cancelDownload() {
    var up = updater();
    try { if (up) up.cancel(); } catch (e) {}
  }

  function openInstallSettings() {
    var up = updater();
    try { if (up) up.openInstallSettings(); } catch (e) {}
  }

  // الإذن الوحيد المطلوب من المستخدم: السماح لهذا التطبيق بتثبيت
  // حزم. البانر يشرح، وشاشة الإذن تُفتح معه مباشرة (نقرة واحدة)،
  // وعند الرجوع يكمل التنزيل أو التثبيت وحده.
  function showInstallPermission(remote) {
    pendingRemote = remote || pendingRemote;
    showBanner({
      kind: 'version',
      title: 'خطوة واحدة قبل التحديث',
      body: 'أندرويد لا يسمح لتطبيق بتثبيت تحديث نفسه قبل موافقتك مرة واحدة: فعّل «السماح من هذا المصدر» في الشاشة المفتوحة، ثم ارجع للتطبيق وسيكمل وحده. لو كان الخيار معطّلًا (في أندرويد 13 وما بعده للتطبيقات المثبّتة يدويًا)، فمن شاشة «معلومات التطبيق» افتح القائمة ⋮ واختر «السماح بالإعدادات المقيّدة».',
      primaryLabel: 'فتح الإعدادات',
      onPrimary: function () { openInstallSettings(); },
      onLater: function () {
        pendingRemote = null;
        lsSet(LS_SNOOZE_UNTIL, Date.now() + SNOOZE_MS);
      },
      onDismiss: function () {
        pendingRemote = null;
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
      onPrimary: function () { lsSet(LS_SNOOZE_UNTIL, Date.now() + SNOOZE_MS); },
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
      if (pendingApk) { installApk(); return; }
      if (pendingRemote) startUpdate(pendingRemote);
    });
  }

  function installApk() {
    var up = updater();
    var apk = pendingApk;
    if (!up || !apk || !apk.path) {
      pendingApk = null;
      showReleaseFallback(currentRemote, 'تعذّر تشغيل شاشة التثبيت.');
      return;
    }
    up.install({ path: apk.path }).then(function () {
      // الشاشة فتحت. الملف يُترك في الكاش حتى ينتهي التثبيت، وتذكير
      // بعد ٣ أيام إن لم يُثبَّت فعلًا.
      pendingApk = null;
      pendingRemote = null;
      lsSet(LS_SNOOZE_UNTIL, Date.now() + SNOOZE_MS);
      toast('اضغط «تثبيت» في الشاشة التالية');
    }).catch(function (err) {
      var code = err && err.code ? String(err.code) : '';
      if (code === 'install-permission') {
        // الملف محفوظ: يكفي منح الإذن ثم يكمل تلقائيًا عند العودة.
        showInstallPermission(currentRemote || { version: apk.version });
        openInstallSettings();
        return;
      }
      pendingApk = null;
      showReleaseFallback(currentRemote, 'تعذّر فتح شاشة التثبيت.');
    });
  }

  function beginDownload(remote, url) {
    var up = updater();
    var v = strictVersion(remote.version);
    pendingRemote = null;
    showProgressCard();
    if (!progressHandle && typeof up.addListener === 'function') {
      progressHandle = up.addListener('progress', function (p) { setProgress(p); });
    }
    up.download({ url: url, fileName: 'noor-al-islam-v' + v + '.apk' }).then(function (res) {
      detachProgress();
      hideProgressCard();
      if (!res || !res.path) {
        showReleaseFallback(remote, 'تعذّر حفظ الملف على الجهاز.');
        return;
      }
      pendingApk = { version: remote.version, path: res.path };
      installApk();
    }).catch(function (err) {
      detachProgress();
      hideProgressCard();
      var code = err && err.code ? String(err.code) : '';
      if (code === 'cancelled') {
        showVersionBanner(remote);
        return;
      }
      showReleaseFallback(remote, downloadErrorText(code));
    });
  }

  // نقطة الدخول: تُطلب مرة من بانر التحديث، وتُستأنف وحدها بعد منح الإذن.
  function startUpdate(remote) {
    if (!remote) return;
    currentRemote = remote;
    var up = updater();
    var target = resolveApkUrl(remote);
    if (!isNative() || !up || typeof up.download !== 'function' || !target.direct) {
      showReleaseFallback(remote, '');
      return;
    }
    bindResume();
    var asking;
    try { asking = up.canInstall(); } catch (e) { asking = null; }
    if (!asking || typeof asking.then !== 'function') {
      showReleaseFallback(remote, '');
      return;
    }
    asking.then(function (res) {
      if (res && res.granted === true) {
        beginDownload(remote, target.url);
        return;
      }
      showInstallPermission(remote);
      openInstallSettings();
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
      '<p class="mut" style="margin-bottom:0">الخصوصية: التحقق من التحديثات يحدث مرة واحدة يوميًا على الأكثر وعند وجود إنترنت فقط، وينزّل ملف إصدار صغيرًا (version.json) من مستودع المشروع على GitHub دون إرسال أي معرّفات أو بيانات عنك أو عن جهازك، ودون حسابات أو تتبع.</p>' +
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
    settingsCardHtml: settingsCardHtml
  };

  // Automatic check shortly after boot so it never competes with
  // first paint or offline data warm-up.
  function scheduleAutoCheck() {
    setTimeout(function () { check(false); }, 4000);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleAutoCheck);
  } else {
    scheduleAutoCheck();
  }
})();

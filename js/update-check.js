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
 *  - Native (APK): a newer version shows a dismissible Arabic banner
 *    whose button opens the download page; installing the new APK
 *    over the existing app keeps all user data.
 *  - Web: the site updates itself, so the banner just offers a reload.
 */
(function () {
  'use strict';

  var APP_VERSION = '1.8.3';
  var VERSION_URL = 'https://raw.githubusercontent.com/HossamAldeenHassan/quran/main/version.json';
  // Fallback download page; also the only origin/prefix a remote
  // apkUrl is allowed to point at, so a tampered version.json cannot
  // send users to an arbitrary download.
  var DEFAULT_APK_URL = 'https://github.com/HossamAldeenHassan/quran/releases/latest';
  var APK_URL_PREFIX = 'https://github.com/HossamAldeenHassan/quran/';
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
    var notes = typeof remote.notes === 'string' ? remote.notes.slice(0, 500) : '';
    var native = isNative();
    var body = 'إصدارك الحالي ' + APP_VERSION + '، والجديد ' + remote.version + '.' +
      (notes ? ' ' + notes : '') +
      (native
        ? ' نزّل ملف APK وثبّته فوق التطبيق الحالي دون حذفه، وستبقى بياناتك كما هي.'
        : ' نسخة الويب تُحدَّث تلقائيًا — أعد تحميل الصفحة للحصول على الجديد.');
    showBanner({
      kind: 'version',
      title: 'يوجد تحديث جديد لنور الإسلام',
      body: body,
      primaryLabel: native ? 'تنزيل التحديث' : 'إعادة تحميل',
      primaryHref: native ? safeApkUrl(remote.apkUrl) : null,
      onPrimary: function () {
        if (native) {
          // Remind again in 3 days if the update was not installed.
          lsSet(LS_SNOOZE_UNTIL, Date.now() + SNOOZE_MS);
        } else {
          window.location.reload();
        }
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

  /* ---------- settings card ---------- */

  function settingsCardHtml() {
    return '<div class="card">' +
      '<b>تحديثات التطبيق</b>' +
      '<p class="mut">الإصدار الحالي: <bdi dir="ltr">' + APP_VERSION + '</bdi>. ' +
      (isNative()
        ? 'عند صدور إصدار جديد يظهر تنبيه داخل التطبيق لتنزيل ملف APK وتثبيته فوق الحالي دون حذف، فتبقى بياناتك كما هي.'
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

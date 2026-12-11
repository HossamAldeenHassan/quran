/* Noor Al Islam — speech-model source resolution for tarteel/hifz pages.
 *
 * Root cause of the web 404 (verified 2026-12-11): the pages forced
 * assetBase to the same origin, but models/ + reference/ only exist in
 * the gitignored www/ folder that scripts/fetch-model.mjs fills at APK
 * build time. GitHub Pages serves the repo root, so
 *   /quran/models/tilawa-v3-lite-c16-l256-int8/1/model.onnx -> 404
 * and live recitation never started on the web.
 *
 * Fix: prefer bundled local files when they actually exist (Android
 * APK / self-hosted copy — fully offline, no download), otherwise fall
 * back to the Tilawa registry the bundled SDK itself defaults to
 * (https://tilawa.dev/v3/). The SDK then downloads model.onnx
 * (24,869,045 B) + reference/ref-v3.json (8,517,268 B) once, verifies
 * each against the SHA-256 pinned in its registry, and stores them in
 * Cache Storage ('tilawa-models'), so later visits work offline.
 * Voice audio is never sent anywhere; only these two static files are
 * fetched, and only on first web use. CSP connect-src already allows
 * https://tilawa.dev on both pages.
 */
(function () {
  'use strict';

  var REMOTE_BASE = 'https://tilawa.dev/v3/';
  var LOCAL_FILES = [
    'models/tilawa-v3-lite-c16-l256-int8/1/model.onnx',
    'reference/ref-v3.json'
  ];
  // Keys the SDK uses inside its 'tilawa-models' Cache Storage bucket.
  var CACHE_KEYS = [
    'https://tilawa.models/tilawa-v3-lite-c16-l256-int8@1/model.onnx',
    'https://tilawa.models/reference/ref-v3.json'
  ];
  // Pinned size + SHA-256 from the bundled SDK registry
  // (lib/tilawa/tilawa-core.bundle.mjs: lite tier + ref-v3). The SDK
  // verifies the hash on DOWNLOAD but on a cached load it checks
  // only the byte length — a same-length corrupted/tampered cache
  // entry would be used as-is. verifyCachedModel() below closes
  // that gap before the SDK is created.
  var PINNED = [
    { key: CACHE_KEYS[0], bytes: 24869045,
      sha256: '532f6195f75e4801ce4f99797de891debc5dc6bde27d9cfc4d9a8ab87409533a' },
    { key: CACHE_KEYS[1], bytes: 8517268,
      sha256: '9e9cdfa8e6cf394306b0980d9a0db33040aa187fbb1ad2c797271eaf555ed077' }
  ];

  function sha256Hex(buf) {
    if (!window.crypto || !window.crypto.subtle) return Promise.resolve(null);
    return window.crypto.subtle.digest('SHA-256', buf).then(function (digest) {
      return Array.from(new Uint8Array(digest), function (b) {
        return b.toString(16).padStart(2, '0');
      }).join('');
    });
  }

  /* Verify cached model+reference against the pinned hashes.
   * Mismatched entries are DELETED so the SDK re-downloads them
   * (and hash-verifies the fresh copy itself). Resolves
   * { checked, removed, unverified } and never rejects: if
   * verification itself is impossible (no Cache Storage / no
   * crypto.subtle on a non-secure origin) the SDK's own
   * length check remains the fallback, reported as unverified. */
  function verifyCachedModel() {
    var result = { checked: 0, removed: 0, unverified: false };
    if (!('caches' in window)) {
      result.unverified = true;
      return Promise.resolve(result);
    }
    return caches.open('tilawa-models').then(function (cache) {
      return Promise.all(PINNED.map(function (pin) {
        return cache.match(pin.key).then(function (hit) {
          if (!hit) return null;
          return hit.arrayBuffer().then(function (buf) {
            if (buf.byteLength !== pin.bytes) {
              result.removed++;
              return cache.delete(pin.key);
            }
            return sha256Hex(buf).then(function (hex) {
              if (hex === null) { result.unverified = true; return null; }
              result.checked++;
              if (hex !== pin.sha256) {
                result.removed++;
                return cache.delete(pin.key);
              }
              return null;
            });
          });
        }).catch(function () { result.unverified = true; return null; });
      }));
    }).then(function () { return result; })
      .catch(function () {
        result.unverified = true;
        return result;
      });
  }

  function isNative() {
    return !!(window.Capacitor && window.Capacitor.isNativePlatform &&
      window.Capacitor.isNativePlatform());
  }

  function localBase() {
    return new URL('./', window.location.href).href;
  }

  // HEAD bypasses the service worker (it only handles GET), so this
  // probes the real host. Both files must exist: model without the
  // reference (or vice versa) still fails inside the SDK.
  function probeLocal() {
    return Promise.all(LOCAL_FILES.map(function (f) {
      return fetch(new URL(f, localBase()).href, { method: 'HEAD', cache: 'no-store' })
        .then(function (r) { return r.ok; })
        .catch(function () { return false; });
    })).then(function (oks) { return oks.every(Boolean); });
  }

  /* Resolves to { base, source: 'local'|'remote' }.
   * Native: bundled files, no probe (works offline, no extra request).
   * Web: local if hosted alongside the app, else the registry. If the
   * probe fails because the device is offline but a previous download
   * is cached, the SDK serves from its cache before any fetch, so
   * returning the remote base is still correct offline. */
  function resolveAssetBase() {
    // Verify any cached copy first (native included: a stale web
    // cache can exist in the WebView); a removed entry simply makes
    // the SDK fetch a fresh, hash-checked copy.
    return verifyCachedModel().then(function () {
      if (isNative()) return { base: localBase(), source: 'local' };
      return probeLocal();
    }).then(function (hasLocal) {
      if (hasLocal && typeof hasLocal === 'object') return hasLocal;
      return hasLocal
        ? { base: localBase(), source: 'local' }
        : { base: REMOTE_BASE, source: 'remote' };
    });
  }

  function isModelCached() {
    if (!('caches' in window)) return Promise.resolve(false);
    return caches.open('tilawa-models').then(function (c) {
      return Promise.all(CACHE_KEYS.map(function (k) { return c.match(k); }));
    }).then(function (hits) { return hits.every(Boolean); })
      .catch(function () { return false; });
  }

  function mb(bytes) {
    return (Math.round((bytes / 1048576) * 10) / 10).toString();
  }

  /* Arabic progress line for the SDK onProgress payload
   * { stage: 'model'|'reference'|'warmup', loaded, total, fraction, fromCache }. */
  function progressText(p, source) {
    if (!p) return 'جاري تجهيز النموذج…';
    if (p.stage === 'warmup') return 'جاري تجهيز النموذج للعمل…';
    var what = p.stage === 'reference' ? 'المرجع الصوتي' : 'نموذج التسميع';
    if (p.fromCache) return 'جاري تحميل ' + what + ' من ذاكرة المتصفح…';
    var pct = Math.round((p.fraction || 0) * 100);
    var size = p.total ? ' (' + mb(p.loaded || 0) + ' من ' + mb(p.total) + ' ميجا)' : '';
    var verb = source === 'remote' ? 'جاري تنزيل ' : 'جاري تحميل ';
    return verb + what + ' ' + pct + '%' + size +
      (source === 'remote' ? ' — مرة واحدة فقط ثم يعمل دون إنترنت' : '');
  }

  /* Distinguish offline vs server vs integrity failures; never claim
   * success. Returns a clear Arabic message ending with the retry cue. */
  function describeError(e) {
    var msg = String((e && e.message) || e || '');
    var status = /(\d{3})\s+fetching/.exec(msg);
    if (status) {
      return 'تعذّر تنزيل نموذج التسميع: الخادم ردّ بخطأ ' + status[1] +
        '. دي مشكلة من جهة الخادم أو رابط الملف، جرّب تاني بعد شوية.';
    }
    if (/checksum|truncated|larger than/i.test(msg)) {
      return 'وصل ملف النموذج ناقصًا أو تالفًا فرفضناه حفاظًا على السلامة. ' +
        'اتأكد من الاتصال وجرّب التنزيل تاني.';
    }
    if (!navigator.onLine || /failed to fetch|networkerror|load failed/i.test(msg)) {
      return 'مفيش اتصال بالإنترنت، ونموذج التسميع لسه مش محفوظ على الجهاز. ' +
        'اتصل بالإنترنت مرة واحدة لتنزيله (حوالي ٣٣ ميجا) وبعدها هيشتغل دون إنترنت.';
    }
    return 'تعذّر تجهيز نموذج التسميع' + (msg ? ' (' + msg.slice(0, 90) + ')' : '') +
      '. جرّب تاني.';
  }

  window.NoorModelLoader = {
    resolveAssetBase: resolveAssetBase,
    verifyCachedModel: verifyCachedModel,
    isModelCached: isModelCached,
    progressText: progressText,
    describeError: describeError,
    isNative: isNative
  };
})();

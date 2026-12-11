const CACHE_STATIC = 'noor-static-v65';
const CACHE_DATA = 'noor-data-v6';
// Audio cache name intentionally unchanged: bumping it would delete
// every recitation the user has already downloaded.
const CACHE_AUDIO = 'noor-audio-v1';
const CACHE_DYNAMIC = 'noor-dynamic-v2';

const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './lib/adhan.umd.min.js',
  './js/search.js',
  './js/audio.js',
  './js/quran.js',
  './js/hadith.js',
  './js/adhkar.js',
  './js/prayer.js',
  './js/reminders.js',
  './js/tasmie-store.js',
  './js/tasmie-record.js',
  './js/athar.js',
  './js/mood.js',
  './js/worship.js',
  './js/khalwa.js',
  './js/model-loader.js',
  './js/worklet-fix.js',
  './lib/tilawa/tilawa-tap.worklet.js',
  './js/update-check.js',
  './js/hifz-plan.js',
  './js/seasons-zakat.js',
  './js/modes.js',
  './js/muta-drills.js',
  './js/app.js',
  './fonts/UthmanicHafs1-Ver09.woff2',
  './fonts/scheherazade-new-arabic.woff2',
  './fonts/cairo-arabic-400.woff2',
  './fonts/cairo-arabic-700.woff2',
  './fonts/amiri-quran-arabic-400.woff2',
  './assets/icon.svg',
  './assets/surah-frame.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './data/mutashabihat.json',
  './data/athar-ayah.json',
  './data/adhkar-virtues.json'
];
// Deliberately NOT precached (runtime-cached on first use instead,
// then available offline): tarteel-test.html, hifz-test.html, the
// Tilawa/ORT bundles (~14MB with the WASM), word-alignment data and
// the adhan MP3s. Precaching them duplicated the APK payload into
// Cache Storage and made every web first-visit download them even
// for users who never open tasmee'. Trade-off, disclosed on the
// sources page: on the web those pages/assets need one online open
// before they work offline. In the APK they are bundled files, so
// first use there needs no network either.

function isHeavyPath(pathname) {
  return pathname.indexOf('/data/') !== -1 ||
    pathname.indexOf('/audio/') !== -1 ||
    pathname.indexOf('/fonts/') !== -1 ||
    pathname.indexOf('/models/') !== -1 ||
    pathname.indexOf('/lib/tilawa/') !== -1;
}

// Stale-while-revalidate: serve the cached copy immediately (instant,
// works offline), then fetch a fresh copy in the background so code and
// data updates reach the user on the next visit instead of never.
function staleWhileRevalidate(event, cacheName) {
  var req = event.request;
  return caches.open(cacheName).then(function (cache) {
    return cache.match(req).then(function (hit) {
      var network = fetch(req).then(function (net) {
        if (net && net.ok) {
          return cache.put(req, net.clone()).catch(function () {})
            .then(function () { return net; });
        }
        return net;
      });
      if (hit) {
        event.waitUntil(network.catch(function () {}));
        return hit;
      }
      return network.catch(function () {
        if (req.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return Response.error();
      });
    });
  });
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_STATIC),
      caches.open(CACHE_DATA)
    ]).then(function (pair) {
      return Promise.all(
        PRECACHE_URLS.map(function (url) {
          var cache = isHeavyPath(url) ? pair[1] : pair[0];
          return cache.add(url).catch(function () {});
        })
      );
    })
  );
  // No unconditional skipWaiting(): on first install there is no
  // incumbent worker, so this activates immediately anyway; on an
  // update the new worker waits until the user accepts the in-app
  // «يوجد تحديث جديد» banner, which posts SKIP_WAITING (below).
  // That avoids swapping code under a running session mid-read.
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', function (event) {
  const allowed = new Set([CACHE_STATIC, CACHE_DATA, CACHE_AUDIO, CACHE_DYNAMIC]);
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k.indexOf('noor-') === 0 && !allowed.has(k); })
          .map(function (k) { return caches.delete(k); })
      ).then(function () {
        // Drop the removed DigitalKhatt font (808KB) from surviving
        // caches without wiping downloaded data/audio with them.
        return Promise.all(keys.filter(function (k) { return allowed.has(k); }).map(function (k) {
          return caches.open(k).then(function (cache) {
            return cache.keys().then(function (reqs) {
              return Promise.all(reqs
                .filter(function (r) { return r.url.indexOf('/fonts/digitalkhatt-madina.woff2') !== -1 ||
                     r.url.indexOf('/models/') !== -1 ||
                     r.url.indexOf('/reference/') !== -1; })
                .map(function (r) { return cache.delete(r); }));
            });
          }).catch(function () {});
        }));
      });
    })
  );
  event.waitUntil(trimAudioCache());
  self.clients.claim();
});

// Recitation cache cap, mirroring audio.js (250MB / 2500 files).
// Playback caching in this worker used to be unbounded; trim the
// oldest entries (Cache Storage keys are in insertion order in
// practice) once over either cap. Byte total uses Content-Length
// headers where present (downloadSurah stores them; everyayah
// responses carry them too) — entries without one count toward the
// file cap only. Checked every 20 puts and on activate, not on
// every ayah, to keep playback cheap.
const AUDIO_CAP_BYTES = 250 * 1024 * 1024;
const AUDIO_CAP_FILES = 2500;
let audioPutsSinceTrim = 0;

function trimAudioCache() {
  return caches.open(CACHE_AUDIO).then(function (cache) {
    return cache.keys().then(function (keys) {
      if (keys.length <= AUDIO_CAP_FILES) {
        // Still need the byte check: few-but-huge cannot happen with
        // per-ayah files, but a legacy cache might exceed bytes.
        // Fall through only when plausibly over (avg >100KB/file).
        if (keys.length * 102400 <= AUDIO_CAP_BYTES) return null;
      }
      return Promise.all(keys.map(function (req) {
        return cache.match(req).then(function (res) {
          var len = res && res.headers ? Number(res.headers.get('content-length')) : 0;
          return { req: req, bytes: isFinite(len) && len > 0 ? len : 0 };
        }).catch(function () { return { req: req, bytes: 0 }; });
      })).then(function (entries) {
        var totalBytes = entries.reduce(function (a, e) { return a + e.bytes; }, 0);
        var totalFiles = entries.length;
        var deletions = [];
        for (var i = 0; i < entries.length &&
             (totalFiles > AUDIO_CAP_FILES || totalBytes > AUDIO_CAP_BYTES); i++) {
          deletions.push(cache.delete(entries[i].req).catch(function () {}));
          totalFiles--;
          totalBytes -= entries[i].bytes;
        }
        return Promise.all(deletions);
      });
    });
  }).catch(function () {});
}

// --- Recitation audio (everyayah.com): cache-first with real Range
// support. The old handler returned the full 200 response to Range
// requests (some media stacks reject/stall on that) and passed
// uncached Range requests straight to the network without ever
// caching them, so an ayah first touched via a Range request was
// re-downloaded every time. Now: hit+range -> 206 slice of the
// cached file; miss+range -> fetch the FULL file (Range stripped),
// cache it if it is a valid 200 audio response, then serve the
// requested slice from it.
const AUDIO_MIN_BYTES = 4096;

function isCacheableAudio(net) {
  if (!net || net.status !== 200) return false;
  var ct = String(net.headers.get('content-type') || '');
  if (ct && ct.indexOf('audio/') !== 0 &&
      ct.indexOf('application/octet-stream') !== 0) return false;
  var cl = Number(net.headers.get('content-length'));
  if (isFinite(cl) && cl > 0 && cl < AUDIO_MIN_BYTES) return false;
  return true;
}

// Parse a single-range header. Returns {start,end} inclusive,
// 'unsatisfiable', or null (absent/invalid/multi-range: ignore the
// header and serve 200, which RFC 9110 permits).
function parseRangeHeader(header, total) {
  if (!header || total <= 0) return null;
  var m = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  var start, end;
  if (m[1] === '') { // suffix: last N bytes
    var n = Number(m[2]);
    if (!n) return null;
    start = Math.max(0, total - n);
    end = total - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? total - 1 : Math.min(Number(m[2]), total - 1);
  }
  if (start >= total) return 'unsatisfiable';
  if (end < start) return null;
  return { start: start, end: end };
}

function audioResponse(body, status, contentType, extra) {
  var headers = {
    'Content-Type': contentType || 'audio/mpeg',
    'Accept-Ranges': 'bytes'
  };
  if (extra) for (var k in extra) headers[k] = extra[k];
  return new Response(body, { status: status, headers: headers });
}

function serveRecitationAudio(event, cache) {
  var req = event.request;
  var range = req.headers.get('range');
  return cache.match(req.url).then(function (hit) {
    if (hit) return hit;
    // Miss: always fetch the full file (strip Range) so the result
    // is cacheable; a 206 partial can never be stored.
    var headers = new Headers(req.headers);
    headers.delete('range');
    return fetch(req.url, { headers: headers }).then(function (net) {
      if (isCacheableAudio(net)) {
        event.waitUntil(cache.put(req.url, net.clone()).catch(function () {})
          .then(function () {
            audioPutsSinceTrim++;
            if (audioPutsSinceTrim >= 20) {
              audioPutsSinceTrim = 0;
              return trimAudioCache();
            }
            return null;
          }));
        return net;
      }
      return net; // errors / non-audio: pass through, never cache
    });
  }).then(function (full) {
    if (!full || full.status !== 200) return full;
    var ct = full.headers.get('content-type') || 'audio/mpeg';
    if (!range) {
      // Re-wrap so Accept-Ranges is advertised even for entries
      // cached before this worker version.
      return audioResponse(full.body, 200, ct,
        full.headers.get('content-length')
          ? { 'Content-Length': full.headers.get('content-length') } : null);
    }
    return full.arrayBuffer().then(function (buf) {
      var total = buf.byteLength;
      var r = parseRangeHeader(range, total);
      if (r === 'unsatisfiable') {
        return audioResponse(null, 416, ct,
          { 'Content-Range': 'bytes */' + total });
      }
      if (!r) {
        return audioResponse(buf, 200, ct,
          { 'Content-Length': String(total) });
      }
      var slice = buf.slice(r.start, r.end + 1);
      return audioResponse(slice, 206, ct, {
        'Content-Range': 'bytes ' + r.start + '-' + r.end + '/' + total,
        'Content-Length': String(slice.byteLength)
      });
    });
  }).catch(function () { return Response.error(); });
}

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  if (url.hostname === 'everyayah.com') {
    // Recitation audio is large and immutable: cache-first, with
    // proper 206 Range slices (see serveRecitationAudio above).
    event.respondWith(
      caches.open(CACHE_AUDIO).then(function (cache) {
        return serveRecitationAudio(event, cache);
      })
    );
    return;
  }

  // Update check: version.json must always come fresh from the
  // network (the fetch also uses cache: 'no-store'); never cache it.
  if (url.hostname === 'raw.githubusercontent.com') return;

  if (url.hostname === 'cdn.jsdelivr.net') {
    event.respondWith(staleWhileRevalidate(event, CACHE_DYNAMIC));
    return;
  }

  if (url.origin === self.location.origin) {
    // Speech model + reference: the Tilawa SDK verifies SHA-256 and
    // caches them itself ('tilawa-models'); SWR here would duplicate
    // ~33MB and could serve a stale copy. Local copies are versioned
    // by path, so pass straight through.
    if (url.pathname.indexOf('/models/') !== -1 ||
        url.pathname.indexOf('/reference/') !== -1) return;
    var cacheName = isHeavyPath(url.pathname) ? CACHE_DATA : CACHE_STATIC;
    event.respondWith(staleWhileRevalidate(event, cacheName));
  }
});

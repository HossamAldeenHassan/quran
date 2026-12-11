const CACHE_STATIC = 'noor-static-v70';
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
  './js/playback-machine.js',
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

var MP3_BR_V1 = [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320];
var MP3_BR_V2 = [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
var MP3_SR = { 3: [44100,48000,32000], 2: [22050,24000,16000], 0: [11025,12000,8000] };
function parseMp3Frames(u8) {
  if (!u8 || u8.length < AUDIO_MIN_BYTES) return null;
  var pos = 0;
  if (u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33 && u8.length > 10) {
    var sz = ((u8[6] & 0x7f) << 21) | ((u8[7] & 0x7f) << 14) |
             ((u8[8] & 0x7f) << 7) | (u8[9] & 0x7f);
    pos = 10 + sz + ((u8[5] & 0x10) ? 10 : 0);
  }
  var audioStart = pos, end = u8.length;
  if (end - pos > 128 && u8[end-128] === 0x54 && u8[end-127] === 0x41 && u8[end-126] === 0x47) end -= 128;
  var frames = 0, duration = 0;
  while (pos + 4 <= end) {
    var b0 = u8[pos], b1 = u8[pos+1], b2 = u8[pos+2];
    if (b0 !== 0xFF || (b1 & 0xE0) !== 0xE0) break;
    var ver = (b1 >> 3) & 0x03, layer = (b1 >> 1) & 0x03;
    if (ver === 1 || layer !== 1) break;
    var brIdx = (b2 >> 4) & 0x0F, srIdx = (b2 >> 2) & 0x03;
    var padding = (b2 >> 1) & 0x01;
    if (!brIdx || brIdx === 15 || srIdx === 3) break;
    var br = (ver === 3 ? MP3_BR_V1 : MP3_BR_V2)[brIdx] * 1000;
    var sr = MP3_SR[ver][srIdx];
    var frameLen = Math.floor((ver === 3 ? 144 : 72) * br / sr) + padding;
    if (frameLen < 24 || pos + frameLen > end) break;
    duration += (ver === 3 ? 1152 : 576) / sr;
    frames++; pos += frameLen;
  }
  var audioBytes = end - audioStart, covered = pos - audioStart;
  if (frames < 8 || duration < 0.5) return null;
  if (covered < audioBytes * 0.98 && audioBytes - covered > 2048) return null;
  return { duration: duration, frames: frames, bytes: u8.length };
}
function verifiedAudioResponse(buf, info) {
  return new Response(buf, { status: 200, headers: {
    'Content-Type': 'audio/mpeg',
    'Content-Length': String(buf.byteLength),
    'X-Noor-Audio-Verified': '1',
    'X-Noor-Audio-Bytes': String(buf.byteLength),
    'X-Noor-Audio-Duration': String(Math.round(info.duration * 1000) / 1000)
  }});
}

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
    if (!hit) return null;
    // Validate the cached entry before serving: a legacy truncated
    // stub (valid header, cut body) used to be served forever.
    return hit.arrayBuffer().then(function (buf) {
      var declared = hit.headers ? Number(hit.headers.get('x-noor-audio-bytes')) : 0;
      var info = (declared > 0 && buf.byteLength !== declared)
        ? null : parseMp3Frames(new Uint8Array(buf));
      if (!info) {
        return cache.delete(req.url).catch(function () {}).then(function () { return null; });
      }
      var wasVerified = hit.headers && hit.headers.get('x-noor-audio-verified') === '1';
      if (!wasVerified) {
        event.waitUntil(cache.put(req.url, verifiedAudioResponse(buf, info)).catch(function () {}));
      }
      return verifiedAudioResponse(buf, info);
    }).catch(function () { return null; });
  }).then(function (hit) {
    if (hit) return hit;
    // Miss: always fetch the full file (strip Range) so the result
    // is cacheable; a 206 partial can never be stored. The body is
    // fully consumed and frame-validated BEFORE cache.put (atomic):
    // a truncated/interrupted download writes nothing.
    var headers = new Headers(req.headers);
    headers.delete('range');
    return fetch(req.url, { headers: headers }).then(function (net) {
      if (!isCacheableAudio(net)) return net; // pass through, never cache
      if (!range) {
        // Online-first: stream to the element immediately (first tap
        // must not wait for the whole file), verify + cache the clone
        // in the background. A truncated body is never stored.
        var forCache = net.clone();
        event.waitUntil(forCache.arrayBuffer().then(function (buf) {
          var enc = String(net.headers.get('content-encoding') || '');
          var cl = Number(net.headers.get('content-length'));
          var info = (!enc && cl > 0 && buf.byteLength !== cl)
            ? null : parseMp3Frames(new Uint8Array(buf));
          if (!info) return null;
          return cache.put(req.url, verifiedAudioResponse(buf, info)).then(function () {
            audioPutsSinceTrim++;
            if (audioPutsSinceTrim >= 20) {
              audioPutsSinceTrim = 0;
              return trimAudioCache();
            }
            return null;
          });
        }).catch(function () {}));
        return net;
      }
      return net.arrayBuffer().then(function (buf) {
        var enc = String(net.headers.get('content-encoding') || '');
        var cl = Number(net.headers.get('content-length'));
        var info = (!enc && cl > 0 && buf.byteLength !== cl)
          ? null : parseMp3Frames(new Uint8Array(buf));
        if (!info) {
          // Truncated/invalid body: serve what arrived (element may
          // still error visibly) but never store it as downloaded.
          return audioResponse(buf, 200, 'audio/mpeg', { 'Content-Length': String(buf.byteLength) });
        }
        var stored = verifiedAudioResponse(buf, info);
        event.waitUntil(cache.put(req.url, stored.clone()).catch(function () {})
          .then(function () {
            audioPutsSinceTrim++;
            if (audioPutsSinceTrim >= 20) {
              audioPutsSinceTrim = 0;
              return trimAudioCache();
            }
            return null;
          }));
        return stored;
      });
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

const CACHE_STATIC = 'noor-static-v42';
const CACHE_DATA = 'noor-data-v5';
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
  './js/app.js',
  './fonts/digitalkhatt-madina.woff2',
  './fonts/scheherazade-new-arabic.woff2',
  './fonts/cairo-arabic-400.woff2',
  './fonts/cairo-arabic-700.woff2',
  './fonts/amiri-quran-arabic-400.woff2',
  './assets/icon.svg',
  './assets/surah-frame.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './tarteel-test.html',
  './hifz-test.html',
  './lib/tilawa/tilawa-core.bundle.mjs',
  './lib/tilawa/ort/ort.wasm.bundle.min.mjs',
  './lib/tilawa/ort/ort-wasm-simd-threaded.mjs',
  './data/align/Alafasy_128kbps.json',
  './data/mutashabihat.json'
];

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
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  const allowed = new Set([CACHE_STATIC, CACHE_DATA, CACHE_AUDIO, CACHE_DYNAMIC]);
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k.indexOf('noor-') === 0 && !allowed.has(k); })
          .map(function (k) { return caches.delete(k); })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  if (url.hostname === 'everyayah.com') {
    // Recitation audio is large and immutable: cache-first.
    event.respondWith(
      caches.open(CACHE_AUDIO).then(function (cache) {
        // Match by URL so a Range request still finds the full file;
        // returning the full 200 response is valid for range requests.
        return cache.match(req.url).then(function (hit) {
          if (hit) return hit;
          if (req.headers.has('range')) {
            // A 206 partial response cannot be stored in Cache Storage,
            // so pass uncached range requests through to the network.
            return fetch(req).catch(function () { return Response.error(); });
          }
          return fetch(req).then(function (net) {
            if (net && net.status === 200) {
              event.waitUntil(cache.put(req, net.clone()).catch(function () {}));
            }
            return net;
          }).catch(function () { return Response.error(); });
        });
      })
    );
    return;
  }

  if (url.hostname === 'cdn.jsdelivr.net') {
    event.respondWith(staleWhileRevalidate(event, CACHE_DYNAMIC));
    return;
  }

  if (url.origin === self.location.origin) {
    var cacheName = isHeavyPath(url.pathname) ? CACHE_DATA : CACHE_STATIC;
    event.respondWith(staleWhileRevalidate(event, cacheName));
  }
});

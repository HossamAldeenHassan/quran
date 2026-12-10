const CACHE_STATIC = 'noor-static-v33';
const CACHE_DATA = 'noor-data-v1';
const CACHE_AUDIO = 'noor-audio-v1';
const CACHE_DYNAMIC = 'noor-dynamic-v1';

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
  './js/app.js',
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

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_STATIC).then(function (cache) {
      return Promise.all(
        PRECACHE_URLS.map(function (url) {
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
    event.respondWith(
      caches.open(CACHE_AUDIO).then(function (cache) {
        return cache.match(req).then(function (hit) {
          if (hit) return hit;
          return fetch(req).then(function (net) {
            if (net.ok) cache.put(req, net.clone());
            return net;
          });
        });
      })
    );
    return;
  }

  if (url.hostname === 'cdn.jsdelivr.net') {
    event.respondWith(
      caches.open(CACHE_DYNAMIC).then(function (cache) {
        return cache.match(req).then(function (hit) {
          if (hit) return hit;
          return fetch(req).then(function (net) {
            if (net.ok) cache.put(req, net.clone());
            return net;
          });
        });
      })
    );
    return;
  }

  if (url.origin === self.location.origin) {
    const isHeavy = url.pathname.indexOf('/data/') !== -1 ||
      url.pathname.indexOf('/audio/') !== -1 ||
      url.pathname.indexOf('/fonts/') !== -1 ||
      url.pathname.indexOf('/models/') !== -1 ||
      url.pathname.indexOf('/lib/tilawa/') !== -1;
    const targetCache = isHeavy ? CACHE_DATA : CACHE_STATIC;

    event.respondWith(
      caches.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (net) {
          if (net && net.ok) {
            var copy = net.clone();
            caches.open(targetCache).then(function (c) { c.put(req, copy); });
          }
          return net;
        }).catch(function () {
          if (req.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return Response.error();
        });
      })
    );
  }
});

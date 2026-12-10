const CACHE_STATIC = 'noor-static-v2';
const CACHE_AUDIO = 'noor-audio-v1';
const CACHE_DYNAMIC = 'noor-dynamic-v1';

const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './lib/adhan.umd.min.js',
  './js/app.js',
  './js/search.js',
  './js/audio.js',
  './js/quran.js',
  './js/hadith.js',
  './js/adhkar.js',
  './js/prayer.js',
  './data/quran.json',
  './data/tafsir-muyassar.json',
  './data/hadith-meta.json',
  './data/hadith-offline.json',
  './data/adhkar.json',
  './data/names.json',
  './fonts/UthmanicHafs1-Ver09.woff2',
  './fonts/amiri-quran-arabic-400.woff2',
  './fonts/cairo-arabic-400.woff2',
  './fonts/cairo-arabic-700.woff2',
  './fonts/cairo-latin-400.woff2',
  './fonts/cairo-latin-700.woff2',
  './assets/icon.svg',
  './assets/surah-frame.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './audio/adhan1.mp3',
  './audio/adhan2.mp3'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_STATIC).then(cache => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  const allowed = new Set([CACHE_STATIC, CACHE_AUDIO, CACHE_DYNAMIC]);
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => !allowed.has(k)).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // On-demand audio caching for EveryAyah recitations
  if (url.hostname === 'everyayah.com') {
    event.respondWith(
      caches.open(CACHE_AUDIO).then(async cache => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const net = await fetch(req);
        if (net.ok) cache.put(req, net.clone());
        return net;
      })
    );
    return;
  }

  // On-demand caching for optional Tafsir / Hadith JSONs
  if (url.hostname === 'cdn.jsdelivr.net') {
    event.respondWith(
      caches.open(CACHE_DYNAMIC).then(async cache => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const net = await fetch(req);
        if (net.ok) cache.put(req, net.clone());
        return net;
      })
    );
    return;
  }

  // Same-origin static assets & data: Cache-First
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then(hit => {
        if (hit) return hit;
        return fetch(req).then(net => {
          if (net.ok) {
            caches.open(CACHE_STATIC).then(c => c.put(req, net.clone()));
          }
          return net;
        });
      })
    );
  }
});

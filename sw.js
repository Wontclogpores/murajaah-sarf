const CACHE_NAME = 'msarf-v3';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/css/tokens.css?v=3',
  './assets/css/base.css?v=3',
  './assets/css/components.css?v=3',
  './assets/js/app.js?v=3',
  './assets/js/store.js',
  './assets/js/data.js',
  './assets/js/render-blocks.js',
  './assets/js/views/home.js',
  './assets/js/views/material.js',
  './assets/js/views/mindmap.js',
  './assets/js/views/flashcards.js',
  './assets/js/views/quiz.js',
  './assets/js/views/drills.js',
  './assets/js/views/compare.js',
  './assets/js/views/exam.js',
  './assets/js/views/review.js',
  './assets/img/home-cover.webp',
  './assets/img/review-empty.webp',
  './assets/img/apple-touch-icon.png',
  './data/index.json',
  './data/materials/nasha.json',
  './data/materials/mumti.json',
  './data/materials/thamanini.json',
  './data/materials/shafiya.json',
  './data/materials/lamiya.json',
  './data/materials/halabiyyat.json',
  './data/materials/sibawayh.json',
  './data/materials/insaf.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});

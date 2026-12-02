const CACHE_NAME = 'task-planner-v50';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './styles/00-tokens.css',
  './styles/01-base-layout.css',
  './styles/02-components.css',
  './styles/03-features.css',
  './styles/04-responsive.css',
  './js/main.js',
  './js/core/constants.js',
  './js/core/utils.js',
  './js/core/store.js',
  './js/core/storage.js',
  './js/core/dom.js',
  './js/core/sync.js',
  './js/core/auth.js',
  './js/core/backup.js',
  './js/engines/tasks.js',
  './js/engines/learnings.js',
  './js/engines/habits.js',
  './js/engines/eisenhower.js',
  './js/engines/week-blocks.js',
  './js/engines/pert.js',
  './js/engines/panchanga.js',
  './js/engines/people.js',
  './js/views/calendar.js',
  './js/views/detail-panel.js',
  './js/views/today-agenda.js'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const reqUrl = new URL(e.request.url);
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request, { cache: 'no-store' }).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
        }
        return res;
      }).catch(() => caches.match(e.request).then((c) => c || caches.match('./index.html')))
    );
    return;
  }
  if (reqUrl.origin === self.location.origin) {
    e.respondWith(
      fetch(e.request, { cache: 'no-store' }).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
        }
        return res;
      }).catch(() => caches.match(e.request))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request))
  );
});

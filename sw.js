const CACHE_NAME = 'az-rishe-ta-barg-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './mobile.html',
  './media/Vazirmatn.woff2'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => Promise.allSettled(CORE_ASSETS.map(url => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept Range requests or audio/video streaming so seeking works smoothly
  if (req.headers.has('range') || /\.(mp4|webm|mp3|wav|m4a|ogg)$/i.test(url.pathname)) {
    return;
  }

  // Network-First for HTML pages (GitHub updates show immediately, cached offline fallback)
  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then(cached => cached || caches.match('./index.html')))
    );
    return;
  }

  // Cache-First with background refresh for fonts, images, and PDF
  if (/\.(woff2|woff|ttf|jpg|jpeg|png|webp|svg|pdf)$/i.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then(cached => {
        const netFetch = fetch(req).then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy));
          }
          return res;
        }).catch(() => cached);
        return cached || netFetch;
      })
    );
  }
});

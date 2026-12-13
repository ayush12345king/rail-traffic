// App-shell service worker. API responses and map tiles are never cached here.
const CACHE = 'rail-traffic-v112';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'api.js', 'i18n.js', 'map.js', 'config.js', 'manifest.json',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/images/brand-logo.png',
  'assets/fonts/hindi-regular.woff2', 'assets/fonts/hindi-bold.woff2', 'assets/images/ui/hero-home-v2.jpg', 'assets/images/ui/hero-train-v2.jpg', 'assets/images/ui/hero-live-v2.jpg', 'assets/images/ui/hero-trip-v2.jpg', 'assets/images/ui/thumb-1-v2.jpg', 'assets/images/ui/thumb-2-v2.jpg', 'assets/images/ui/thumb-3-v2.jpg', 'assets/images/ui/thumb-4-v2.jpg', 'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('rail-traffic') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/') || u.pathname.endsWith('/health')) return;
  // Network first so new deployments show immediately; cache is the offline fallback.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request).then(m => m || caches.match('index.html'))));
});

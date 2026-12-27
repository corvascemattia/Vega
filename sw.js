// VEGA offline cache: own files network-first (updates arrive at once), fonts cache-first; cache is the offline fallback.
const CACHE = 'vega-17';
const SHELL = ['./', './index.html', './app.js', './manifest.webmanifest', './react.js', './react-dom.js', './anthropic-sdk.js', './app-ok.js',
  './firebase-app-compat.js', './firebase-auth-compat.js', './firebase-database-compat.js',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url), own = u.origin === location.origin, font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!own && !font) return;
  const save = res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return res; };
  if (font) { e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(save))); return; }
  e.respondWith(fetch(e.request).then(save).catch(() => caches.match(e.request).then(hit => hit || caches.match('./index.html'))));
});

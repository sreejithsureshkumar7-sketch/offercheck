'use strict';
// OfferCheck offline shell. Caches ONLY the app shell (pages/CSS/JS/icons).
// API responses are never cached: checking needs the server, and the UI
// says so honestly when offline.
const CACHE = 'offercheck-shell-v3';
const SHELL = ['./', 'privacy.html', 'terms.html', 'about.html', 'styles.css', 'i18n.js', 'app.js',
  'icon.svg', 'icon-192.png', 'manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // never cache API/data
  if (event.request.mode === 'navigate') {
    // Network-first so updates arrive; cached shell when offline/sleeping.
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(event.request, copy));
          return res;
        })
        .catch(() => caches.match(event.request).then((hit) => hit || caches.match('./')))
    );
    return;
  }
  // Static shell assets: cache-first, refresh in background.
  event.respondWith(
    caches.match(event.request).then((hit) => {
      const refresh = fetch(event.request).then((res) => {
        if (res.ok) caches.open(CACHE).then((c) => c.put(event.request, res.clone()));
        return res;
      }).catch(() => hit);
      return hit || refresh;
    })
  );
});

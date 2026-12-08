// Minimal service worker: caches the app shell so the UI loads offline.
// Identification itself still needs a live internet connection to reach Pl@ntNet.
const CACHE_NAME = 'plant-id-shell-v1';
const SHELL_FILES = ['./', './index.html', './app.js', './manifest.json', './species-data.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_FILES))
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return; // never intercept the Pl@ntNet API calls
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});

// Reedsy Studio launcher: service worker
// Strategy: precache the app shell, serve it offline, refresh it in the background.

const CACHE_VERSION = 'v2';
const CACHE_NAME = `reedsy-shell-${CACHE_VERSION}`;

// Relative paths, so the worker functions inside a GitHub Pages subfolder.
const SHELL_ASSETS = [
  './',
  './index.html',
  './offline.html',
  './manifest.json',
  './icon-512.png'
];

// Install: precache the shell.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

// Activate: discard outdated caches and take control immediately.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('reedsy-shell-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Fetch: stale-while-revalidate for same-origin GET requests only.
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Leave everything else (Reedsy, analytics, POSTs) entirely to the network.
  if (request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);

      const refresh = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            cache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => null);

      // Serve the cached copy instantly; fall back to the network,
      // and finally to the offline page if both fail.
      const response = cached || (await refresh);
      if (response) return response;
      if (request.mode === 'navigate') return cache.match('./offline.html');
      return Response.error();
    })
  );
});

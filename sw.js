const CACHE = 'html-opener-v11';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png', 'vendor/html2canvas-pro.min.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// The saved copy answers at once, so the app opens without waiting for the network.
// A fresh copy is fetched behind it and is what the next launch gets.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      const fresh = fetch(e.request, { cache: 'no-cache' }).then(async (res) => {
        if (!res.ok) return res;
        // When the app page itself has changed, open windows are told a new version is waiting.
        if (hit && e.request.mode === 'navigate' && (await hit.clone().text()) !== (await res.clone().text())) {
          for (const c of await self.clients.matchAll()) c.postMessage({ t: 'update' });
        }
        cache.put(e.request, res.clone());
        return res;
      });
      if (!hit) return fresh;
      e.waitUntil(fresh.catch(() => {}));
      return hit;
    })
  );
});

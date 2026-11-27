// Moon app service worker.
// Pages are network-first (always the latest version when online, saved copy when offline);
// icons/manifest are cache-first. Weather, place search and webcams are never intercepted.
const VERSION = "moon-v10";
const SHELL = ["./", "./index.html", "./home.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  const isPage = req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("/");
  if (isPage) {
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try {
        const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 4000); // slow network: fall back to the saved copy
        const fresh = await fetch(req, { cache: "no-store", signal: ctl.signal });
        clearTimeout(timer);
        if (fresh.ok) cache.put(req, fresh.clone());
        return fresh;
      } catch {
        return (await cache.match(req, { ignoreSearch: true })) || (await cache.match("./index.html")) || Response.error();
      }
    })());
    return;
  }
  e.respondWith(caches.open(VERSION).then(async cache => (await cache.match(req)) || fetch(req).then(r => { if (r.ok) cache.put(req, r.clone()); return r; })));
});

// Lets the sheet open without internet. Always tries the newest version first.
const NAME = "elora-v1";
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(["./", "style.css?v=1", "rules.js?v=1", "app.js?v=1", "emblem.svg", "icon.png", "fonts/grenze-gotisch.woff2", "fonts/alegreya-sans-400.woff2", "fonts/alegreya-sans-700.woff2"]))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("elora-") && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(NAME).then(c => c.put(e.request, copy))); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});

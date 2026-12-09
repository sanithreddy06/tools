/*
 * Workbench service worker.
 * Caches ONLY the site's own static assets (scripts, styles, fonts, wasm,
 * icons) and pages for offline use. It never sees user files: those are read
 * directly by the page and are never requested over the network.
 * Requests to other origins, non-GET requests and blob:/data: URLs are ignored.
 */
const VERSION = "v2"; // v2: renamed to Workbench (refreshes cached icons/images)
const STATIC = `static-${VERSION}`;
const PAGES = `pages-${VERSION}`;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll(["/", "/tools"])).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== STATIC && k !== PAGES).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

const isStatic = (url) => url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/vendor/") || /\.(?:woff2?|svg|png|ico|wasm|mjs|bcmap|pfb|icc)$/.test(url.pathname);

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (isStatic(url)) {
    // Hashed/immutable assets: cache first.
    e.respondWith(caches.open(STATIC).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && res.type === "basic") c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (req.mode === "navigate") {
    // Pages: network first, fall back to the cached copy when offline.
    e.respondWith(fetch(req).then((res) => {
      if (res.ok && res.type === "basic") { const copy = res.clone(); caches.open(PAGES).then((c) => c.put(req, copy)); }
      return res;
    }).catch(async () => (await caches.match(req)) || (await caches.match("/")) || Response.error()));
  }
});

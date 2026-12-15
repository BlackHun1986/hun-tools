/* Hun's Games & Tools 런처 서비스 워커: 화면 파일은 네트워크 먼저, 아이콘은 캐시 먼저.
 * 런처 파일만 다뤄요. projmap 같은 앱은 자기 서비스 워커가 맡아요. */
const CACHE = "hun-tools-v10";
const SHELL = ["./", "./index.html", "./styles.css?v=2", "./apps.json", "./manifest.json",
  "./icons/icon-192.png?v=8", "./icons/icon-512.png?v=8", "./icons/apple-touch-icon.png?v=8", "./icons/holdem-192.png?v=8", "./fonts/bricolage-700.woff2"];
const BASE = new URL("./", self.location.href).pathname;
self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.map(async (u) => {
      try {
        const url = new URL(u, self.registration.scope).href;
        const res = await fetch(url, { cache: "no-cache" });
        if (res.ok) await cache.put(url, res);
      } catch (e) {}
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith("hun-tools-") && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(BASE)) return;
  const rel = url.pathname.slice(BASE.length);
  if (rel.includes("/") && !/^(icons|fonts)\//.test(rel)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = url.origin + url.pathname + url.search;
    if (rel.startsWith("icons/") || rel.startsWith("fonts/")) {
      const hit = await cache.match(key);
      if (hit) return hit;
    }
    try {
      const res = await fetch(req, { cache: "no-cache" });
      if (res.ok) cache.put(key, res.clone());
      return res;
    } catch (e) {
      const hit = (await cache.match(key)) || (await cache.match(url.origin + BASE)) || (await cache.match(url.origin + BASE + "index.html"));
      if (hit) return hit;
      throw e;
    }
  })());
});

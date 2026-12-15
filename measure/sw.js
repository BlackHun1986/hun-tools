/* 포토메저 서비스 워커
 * - 화면 파일: 네트워크 먼저, 안 되면 캐시 (인터넷이 없어도 열려요)
 * - 아이콘: 캐시 먼저. 사진은 여기에 저장하지 않아요 (IndexedDB에만 있어요).
 */
const CACHE = "measure-v4";
const SHELL = [
  "./", "./index.html", "./styles.css?v=2", "./manifest.json",
  "./js/app.js?v=2", "./js/geom.js", "./js/camera.js", "./js/ticks.js", "./js/shapes.js",
  "./icons/icon-192.png?v=4", "./icons/icon-512.png?v=4", "./icons/icon-maskable-512.png?v=4", "./icons/apple-touch-icon.png?v=4",
];
self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.map(async (u) => {
      try {
        const url = new URL(u, self.registration.scope).href;
        const res = await fetch(url, { cache: "no-cache" });
        if (res.ok) await cache.put(url, res);
      } catch (e) { /* 다음에 다시 */ }
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE && k.startsWith("measure-")).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (url.pathname.includes("/icons/")) {
      const hit = await cache.match(req);
      if (hit) return hit;
    }
    try {
      const res = await fetch(req, { cache: "no-cache" });
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (e) {
      const hit = (await cache.match(req, { ignoreSearch: false })) || (await cache.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? await cache.match(new URL("./index.html", self.registration.scope).href) : null);
      if (hit) return hit;
      throw e;
    }
  })());
});

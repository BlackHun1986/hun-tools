/* 트립로그 서비스 워커
 * - 화면 파일: 네트워크 먼저, 안 되면 캐시 (인터넷이 없어도 열려요)
 * - 아이콘: 캐시 먼저
 * - CDN 라이브러리(exifr·Leaflet·JSZip): 받아 둔 것을 캐시에 두고, 다음엔 캐시 먼저
 * - 사진과 지도 타일은 여기에 저장하지 않아요.
 */
const CACHE = "triplog-v1";
const SHELL = [
  "./", "./index.html", "./css/style.css?v=1", "./manifest.json",
  "./js/app.js?v=1", "./js/exif.js", "./js/analyzer.js", "./js/samples.js", "./js/map.js", "./js/exporter.js",
  "./icons/icon-192.png?v=1", "./icons/icon-512.png?v=1", "./icons/icon-maskable-512.png?v=1", "./icons/apple-touch-icon.png?v=1",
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
    await Promise.all(keys.filter((k) => k !== CACHE && k.startsWith("triplog-")).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === "https://cdn.jsdelivr.net") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === "opaque") cache.put(req, res.clone());
      return res;
    })());
    return;
  }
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

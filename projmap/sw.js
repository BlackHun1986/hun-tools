/* 빔 영역 맞추기 서비스 워커
 * - 화면 파일(html/js/css/json): 네트워크 먼저, 안 되면 캐시 (인터넷이 없어도 열려요)
 * - 아이콘, 글꼴: 캐시 먼저
 * 사용자가 고른 영상·그림은 이 컴퓨터(IndexedDB)에만 있고 여기에는 저장하지 않아요.
 */
const CACHE = "projmap-v3";
const SHELL = [
  "./", "./index.html", "./styles.css", "./manifest.json",
  "./js/app.js", "./js/geom.js", "./js/anims.js", "./js/store.js",
  "./icons/icon-192.png?v=3", "./icons/icon-512.png?v=3", "./icons/icon-maskable-512.png?v=3", "./icons/apple-touch-icon.png?v=3",
  "./fonts/Jua.woff",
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
    await Promise.all(keys.filter((k) => k !== CACHE && k.startsWith("projmap-")).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
const isStatic = (p) => /\/(icons|fonts)\//.test(p);
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  const key = url.origin + url.pathname;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (isStatic(url.pathname)) {
      const hit = await cache.match(key);
      if (hit) return hit;
    }
    try {
      const res = await fetch(req, { cache: "no-cache" });
      if (res.ok) cache.put(key, res.clone());
      return res;
    } catch (e) {
      const hit = (await cache.match(key)) || (url.pathname.endsWith("/") ? await cache.match(key + "index.html") : null);
      if (hit) return hit;
      throw e;
    }
  })());
});

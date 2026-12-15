/* 잠룡전설 서비스 워커: 화면 파일은 네트워크 먼저(안 되면 캐시), 글꼴·아이콘은 캐시 먼저. 인터넷이 없어도 열려요. */
const CACHE = "brawl-v15";
const SHELL = ["./", "./index.html", "./styles.css?v=14", "./manifest.json",
  "./js/audio.js?v=14", "./js/gfx.js?v=14", "./js/moves.js?v=14", "./js/heroes.js?v=14", "./js/fxart.js?v=14", "./js/sprites.js?v=14", "./js/story.js?v=14", "./art/yard-sky.png?v=14", "./art/yard-far.png?v=14", "./art/yard-mid.png?v=14", "./art/yard-mid.json?v=14", "./art/yard-ground.png?v=14", "./assets/hero.png?v=14", "./assets/thug.png?v=14", "./assets/brute.png?v=14", "./assets/boss.png?v=14", "./assets/fx-punch.png?v=14", "./assets/fx-kick.png?v=14", "./assets/fx-heavy.png?v=14", "./assets/fx-finisher.png?v=14", "./assets/fx-ko.png?v=14", "./assets/fx-dust.png?v=14", "./assets/item-heal.png?v=14", "./art/sky.png?v=14", "./art/skyline.png?v=14", "./art/facade.png?v=14", "./art/facade.json?v=14", "./art/ground.png?v=14", "./js/input.js?v=14", "./js/game.js?v=14", "./js/ui.js?v=14", "./js/main.js?v=14",
  "./icons/icon-192.png?v=14", "./icons/icon-512.png?v=14", "./icons/icon-maskable-512.png?v=14", "./icons/apple-touch-icon.png?v=14", "./fonts/Jua.woff"];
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
    await Promise.all(keys.filter((k) => k !== CACHE && k.startsWith("brawl-")).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
const isStatic = (p) => /\/(icons|fonts)\//.test(p);
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL("./", self.registration.scope).pathname)) return;
  const key = url.origin + url.pathname + url.search;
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
      const hit = (await cache.match(key)) || (url.pathname.endsWith("/") ? await cache.match(url.origin + url.pathname + "index.html") : null);
      if (hit) return hit;
      throw e;
    }
  })());
});

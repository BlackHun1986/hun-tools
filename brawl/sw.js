/* 잠룡전설 서비스 워커: 화면 파일은 네트워크 먼저(안 되면 캐시), 글꼴·아이콘은 캐시 먼저. 인터넷이 없어도 열려요. */
const CACHE = "brawl-v16";
const SHELL = ["./", "./index.html", "./styles.css?v=15", "./manifest.json",
  "./js/audio.js?v=15", "./js/gfx.js?v=15", "./js/moves.js?v=15", "./js/heroes.js?v=15", "./js/fxart.js?v=15", "./js/sprites.js?v=15", "./js/story.js?v=15", "./art/yard-sky.png?v=15", "./art/yard-far.png?v=15", "./art/yard-mid.png?v=15", "./art/yard-mid.json?v=15", "./art/yard-ground.png?v=15", "./assets/title-dragon.png?v=15", "./assets/hero.png?v=15", "./assets/thug.png?v=15", "./assets/brute.png?v=15", "./assets/boss.png?v=15", "./assets/fx-punch.png?v=15", "./assets/fx-kick.png?v=15", "./assets/fx-heavy.png?v=15", "./assets/fx-finisher.png?v=15", "./assets/fx-ko.png?v=15", "./assets/fx-dust.png?v=15", "./assets/item-heal.png?v=15", "./art/sky.png?v=15", "./art/skyline.png?v=15", "./art/facade.png?v=15", "./art/facade.json?v=15", "./art/ground.png?v=15", "./js/input.js?v=15", "./js/game.js?v=15", "./js/ui.js?v=15", "./js/main.js?v=15",
  "./icons/icon-192.png?v=15", "./icons/icon-512.png?v=15", "./icons/icon-maskable-512.png?v=15", "./icons/apple-touch-icon.png?v=15", "./fonts/Jua.woff"];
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

/* 잠룡전설 서비스 워커: 화면 파일은 네트워크 먼저(안 되면 캐시), 글꼴·아이콘은 캐시 먼저. 인터넷이 없어도 열려요. */
const CACHE = "brawl-v17";
const SHELL = ["./", "./index.html", "./styles.css?v=16", "./manifest.json",
  "./js/audio.js?v=16", "./js/gfx.js?v=16", "./js/moves.js?v=16", "./js/heroes.js?v=16", "./js/fxart.js?v=16", "./js/sprites.js?v=16", "./js/story.js?v=16", "./art/yard-sky.png?v=16", "./art/yard-far.png?v=16", "./art/yard-mid.png?v=16", "./art/yard-mid.json?v=16", "./art/yard-ground.png?v=16", "./assets/title-dragon.png?v=16", "./assets/hero.png?v=16", "./assets/thug.png?v=16", "./assets/thug2.png?v=16", "./assets/thug3.png?v=16", "./assets/thug4.png?v=16", "./assets/thug5.png?v=16", "./assets/thug6.png?v=16", "./assets/thug7.png?v=16", "./assets/thug8.png?v=16", "./assets/thug9.png?v=16", "./assets/thug10.png?v=16", "./assets/brute.png?v=16", "./assets/boss.png?v=16", "./assets/fx-punch.png?v=16", "./assets/fx-kick.png?v=16", "./assets/fx-heavy.png?v=16", "./assets/fx-finisher.png?v=16", "./assets/fx-ko.png?v=16", "./assets/fx-dust.png?v=16", "./assets/item-heal.png?v=16", "./art/sky.png?v=16", "./art/skyline.png?v=16", "./art/facade.png?v=16", "./art/facade.json?v=16", "./art/ground.png?v=16", "./js/input.js?v=16", "./js/game.js?v=16", "./js/ui.js?v=16", "./js/main.js?v=16",
  "./icons/icon-192.png?v=16", "./icons/icon-512.png?v=16", "./icons/icon-maskable-512.png?v=16", "./icons/apple-touch-icon.png?v=16", "./fonts/Jua.woff"];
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

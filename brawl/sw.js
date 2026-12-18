/* 잠룡전설 서비스 워커: 화면 파일은 네트워크 먼저(안 되면 캐시), 글꼴·아이콘은 캐시 먼저. 인터넷이 없어도 열려요. */
const CACHE = "brawl-v24";
const SHELL = ["./", "./index.html", "./styles.css?v=24", "./manifest.json",
  "./js/audio.js?v=24", "./js/gfx.js?v=24", "./js/moves.js?v=24", "./js/heroes.js?v=24", "./js/fxart.js?v=24", "./js/sprites.js?v=24", "./js/story.js?v=24", "./art/yard-sky.png?v=24", "./art/yard-far.png?v=24", "./art/yard-mid.png?v=24", "./art/yard-mid.json?v=24", "./art/yard-ground.png?v=24", "./assets/title-dragon.png?v=24", "./assets/hero.png?v=24", "./assets/hero_portrait.png?v=24", "./assets/thug.png?v=24", "./assets/thug2.png?v=24", "./assets/thug3.png?v=24", "./assets/thug4.png?v=24", "./assets/thug5.png?v=24", "./assets/thug6.png?v=24", "./assets/thug7.png?v=24", "./assets/thug8.png?v=24", "./assets/thug9.png?v=24", "./assets/thug10.png?v=24", "./assets/brute.png?v=24", "./assets/boss.png?v=24", "./assets/bulgom.png?v=24", "./assets/thug11.png?v=24", "./assets/thug12.png?v=24", "./assets/thug13.png?v=24", "./assets/thug14.png?v=24", "./assets/fx-punch.png?v=24", "./assets/fx-kick.png?v=24", "./assets/fx-heavy.png?v=24", "./assets/fx-finisher.png?v=24", "./assets/fx-ko.png?v=24", "./assets/fx-dust.png?v=24", "./assets/item-heal.png?v=24", "./assets/btn-punch.png?v=24", "./assets/btn-kick.png?v=24", "./assets/btn-dodge.png?v=24", "./assets/btn-dpad.png?v=24", "./assets/btn-pause.png?v=24", "./art/sky.png?v=24", "./art/skyline.png?v=24", "./art/facade.png?v=24", "./art/facade.json?v=24", "./art/ground.png?v=24", "./assets/audio/sfx/clear.mp3?v=24", "./assets/audio/sfx/click.mp3?v=24", "./assets/audio/sfx/heal.mp3?v=24", "./assets/audio/sfx/heavy1.mp3?v=24", "./assets/audio/sfx/heavy2.mp3?v=24", "./assets/audio/sfx/heavy3.mp3?v=24", "./assets/audio/sfx/hurt1.mp3?v=24", "./assets/audio/sfx/hurt2.mp3?v=24", "./assets/audio/sfx/kick1.mp3?v=24", "./assets/audio/sfx/kick2.mp3?v=24", "./assets/audio/sfx/kick3.mp3?v=24", "./assets/audio/sfx/ko.mp3?v=24", "./assets/audio/sfx/over.mp3?v=24", "./assets/audio/sfx/powerup.mp3?v=24", "./assets/audio/sfx/punch1.mp3?v=24", "./assets/audio/sfx/punch2.mp3?v=24", "./assets/audio/sfx/punch3.mp3?v=24", "./assets/audio/sfx/start.mp3?v=24", "./assets/audio/sfx/whoosh1.mp3?v=24", "./assets/audio/sfx/whoosh2.mp3?v=24", "./assets/audio/sfx/whoosh3.mp3?v=24", "./js/input.js?v=24", "./js/game.js?v=24", "./js/ui.js?v=24", "./js/main.js?v=24",
  "./icons/icon-192.png?v=24", "./icons/icon-512.png?v=24", "./icons/icon-maskable-512.png?v=24", "./icons/apple-touch-icon.png?v=24", "./fonts/Jua.woff"];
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

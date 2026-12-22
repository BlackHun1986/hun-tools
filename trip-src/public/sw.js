/* 트립로그 서비스 워커 (v4 - 갤러리 공유 받기)
 * - 화면·번들 파일: 네트워크 먼저, 안 되면 캐시
 * - 아이콘 & CDN 라이브러리: 캐시 먼저
 * - 사진과 지도 타일은 저장하지 않아요.
 * - 갤러리 '공유 → 트립로그'로 받은 사진은 IndexedDB에 원본 그대로 저장한 뒤 앱으로 넘겨요.
 */
const CACHE = "triplog-v4";
const SHELL = [
  "./", "./index.html", "./manifest.json",
  "./icons/icon-192.png?v=1", "./icons/icon-512.png?v=1", "./icons/icon-maskable-512.png?v=1", "./icons/apple-touch-icon.png?v=1",
];
const SHARE_DB = "triplog-share-db";
const SHARE_STORE = "pending-shares";

function openShareDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SHARE_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SHARE_STORE)) db.createObjectStore(SHARE_STORE, { keyPath: "id", autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveSharedFiles(files) {
  const db = await openShareDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(SHARE_STORE, "readwrite");
    const store = tx.objectStore(SHARE_STORE);
    for (const f of files) {
      store.add({
        blob: f.blob,
        name: f.name || "shared.jpg",
        type: f.type || "",
        lastModified: f.lastModified || Date.now(),
        sharedAt: Date.now(),
      });
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  db.close();
}

async function handleShareTarget(request) {
  const redirect = (q) => Response.redirect(new URL("./" + q, self.registration.scope).href, 303);
  try {
    const formData = await request.formData();
    const files = [];
    const seen = new Set();
    const push = (v) => {
      if (v && typeof v === "object" && typeof v.arrayBuffer === "function" && !seen.has(v)) {
        if (v.size === 0 && !v.name) return;
        seen.add(v);
        files.push({ blob: v, name: v.name, type: v.type, lastModified: v.lastModified });
      }
    };
    for (const v of formData.getAll("photos")) push(v);
    if (!files.length) {
      for (const v of formData.values()) push(v);
    }
    if (files.length) await saveSharedFiles(files);
    return redirect(files.length ? "?shared=1" : "?shared=0");
  } catch (e) {
    return redirect("?shared=error");
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.map(async (u) => {
      try {
        const url = new URL(u, self.registration.scope).href;
        const res = await fetch(url, { cache: "no-cache" });
        if (res.ok) await cache.put(url, res);
      } catch {}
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
  if (req.method === "POST") {
    let pathname = "";
    try { pathname = new URL(req.url).pathname; } catch {}
    if (pathname.endsWith("/share-target")) {
      event.respondWith(handleShareTarget(req));
    }
    return;
  }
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

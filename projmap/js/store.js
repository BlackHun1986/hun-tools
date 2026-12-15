// 저장: 배치·설정은 localStorage, 영상/그림 파일은 IndexedDB (이 컴퓨터 안에만 저장돼요)
const LS_KEY = "projmap.layout.v1";
const DB_NAME = "projmap", STORE = "files";

export function loadLayout() {
  try {
    const t = localStorage.getItem(LS_KEY);
    if (!t) return null;
    const d = JSON.parse(t);
    return d && Array.isArray(d.regions) ? d : null;
  } catch (e) { return null; }
}
export function saveLayout(data) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(data)); return true; } catch (e) { return false; }
}
export function clearLayout() {
  try { localStorage.removeItem(LS_KEY); } catch (e) {}
}

let dbp = null;
function db() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("no idb"));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    dbp.catch(() => { dbp = null; });
  }
  return dbp;
}
function tx(mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const st = t.objectStore(STORE);
    const req = fn(st);
    t.oncomplete = () => resolve(req && req.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error("abort"));
  }));
}
export const putFile = (key, file) => tx("readwrite", (s) => s.put({ blob: file, name: file.name, type: file.type }, key));
export const getFile = (key) => tx("readonly", (s) => s.get(key)).catch(() => null);
export const delFile = (key) => tx("readwrite", (s) => s.delete(key)).catch(() => {});
export const clearFiles = () => tx("readwrite", (s) => s.clear()).catch(() => {});
export function askPersist() {
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
}

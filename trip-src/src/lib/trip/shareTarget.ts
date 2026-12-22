/** 갤러리 '공유 → 트립로그'(Web Share Target)로 받은 사진을 IndexedDB에서 꺼내요.
 *  서비스 워커(sw.js)가 POST ./share-target 요청의 원본 파일을 그대로 저장해 둡니다. */
const SHARE_DB = "triplog-share-db"
const SHARE_STORE = "pending-shares"

interface PendingShare {
  id?: number
  blob: Blob
  name: string
  type: string
  lastModified: number
  sharedAt?: number
}

function openShareDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SHARE_DB, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(SHARE_STORE)) db.createObjectStore(SHARE_STORE, { keyPath: "id", autoIncrement: true })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

/** 저장된 공유 사진을 File로 되살리고 저장소를 즉시 비워요. */
export async function takePendingShares(): Promise<File[]> {
  if (typeof indexedDB === "undefined") return []
  const db = await openShareDb()
  try {
    const rows = await new Promise<PendingShare[]>((resolve, reject) => {
      const tx = db.transaction(SHARE_STORE, "readwrite")
      const store = tx.objectStore(SHARE_STORE)
      const getReq = store.getAll()
      let items: PendingShare[] = []
      getReq.onsuccess = () => {
        items = (getReq.result || []) as PendingShare[]
        if (items.length) store.clear()
      }
      tx.oncomplete = () => resolve(items)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
    return rows
      .filter((r) => r && r.blob)
      .map(
        (r) =>
          new File([r.blob], r.name || "shared.jpg", {
            type: r.type || r.blob.type || "",
            lastModified: r.lastModified || Date.now(),
          })
      )
  } finally {
    db.close()
  }
}

export async function countPendingShares(): Promise<number> {
  if (typeof indexedDB === "undefined") return 0
  const db = await openShareDb()
  try {
    return await new Promise<number>((resolve, reject) => {
      const tx = db.transaction(SHARE_STORE, "readonly")
      const req = tx.objectStore(SHARE_STORE).count()
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  } finally {
    db.close()
  }
}

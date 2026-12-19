import type { DuplicateGroup, PhotoAnalysis, TripPhoto } from "./types"

const yieldUI = () => new Promise<void>((r) => setTimeout(r, 0))

export interface DecodedImage {
  source: CanvasImageSource
  width: number
  height: number
  release: () => void
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = "async"
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error("decode"))
    img.src = url
  })
}

export async function decodeFile(file: File): Promise<DecodedImage | null> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" })
      return {
        source: bmp,
        width: bmp.width,
        height: bmp.height,
        release: () => bmp.close && bmp.close(),
      }
    } catch {
      /* fallback */
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      release: () => URL.revokeObjectURL(url),
    }
  } catch {
    URL.revokeObjectURL(url)
    return null
  }
}

function drawScaled(source: CanvasImageSource, w: number, h: number, maxSide: number): HTMLCanvasElement {
  const s = Math.min(1, maxSide / Math.max(w, h))
  const cw = Math.max(1, Math.round(w * s))
  const ch = Math.max(1, Math.round(h * s))
  const c = document.createElement("canvas")
  c.width = cw
  c.height = ch
  const ctx = c.getContext("2d", { willReadFrequently: true })!
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(source, 0, 0, cw, ch)
  return c
}

function canvasBlob(c: HTMLCanvasElement, type: string, q: number): Promise<Blob | null> {
  return new Promise((res) => c.toBlob((b) => res(b), type, q))
}

export async function makeThumb(source: CanvasImageSource, w: number, h: number, maxSide = 420): Promise<string | null> {
  const c = drawScaled(source, w, h, maxSide)
  const blob = await canvasBlob(c, "image/jpeg", 0.8)
  c.width = c.height = 0
  return blob ? URL.createObjectURL(blob) : null
}

export async function resizeJpeg(source: CanvasImageSource, w: number, h: number, maxSide: number, q: number): Promise<Blob | null> {
  const c = drawScaled(source, w, h, maxSide)
  const blob = await canvasBlob(c, "image/jpeg", q)
  c.width = c.height = 0
  return blob
}

function lumaOf(canvas: HTMLCanvasElement) {
  const { width: w, height: h } = canvas
  const d = canvas.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h).data
  const y = new Float32Array(w * h)
  for (let i = 0, p = 0; i < y.length; i++, p += 4) {
    y[i] = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]
  }
  return { y, w, h }
}

export function laplacianVariance(y: Float32Array, w: number, h: number): number {
  let sum = 0
  let sq = 0
  let n = 0
  for (let j = 1; j < h - 1; j++) {
    for (let i = 1; i < w - 1; i++) {
      const k = j * w + i
      const l = 4 * y[k] - y[k - 1] - y[k + 1] - y[k - w] - y[k + w]
      sum += l
      sq += l * l
      n++
    }
  }
  if (!n) return 0
  const mean = sum / n
  return sq / n - mean * mean
}

export function signature(source: CanvasImageSource): Float32Array {
  const c = document.createElement("canvas")
  c.width = 16
  c.height = 16
  const ctx = c.getContext("2d", { willReadFrequently: true })!
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(source, 0, 0, 16, 16)
  const { y } = lumaOf(c)
  c.width = c.height = 0
  return y
}

export function sigDistance(a: Float32Array, b: Float32Array): number {
  let s = 0
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i])
  return s / a.length
}

export function analyzeSource(source: CanvasImageSource, w: number, h: number): PhotoAnalysis {
  const c = drawScaled(source, w, h, 512)
  const { y, w: cw, h: ch } = lumaOf(c)
  const sharp = laplacianVariance(y, cw, ch)
  let sum = 0
  let dark = 0
  let bright = 0
  for (let i = 0; i < y.length; i++) {
    sum += y[i]
    if (y[i] < 28) dark++
    if (y[i] > 240) bright++
  }
  const sig = signature(c)
  c.width = c.height = 0
  return {
    sharp,
    sig,
    mean: sum / y.length,
    darkRatio: dark / y.length,
    brightRatio: bright / y.length,
  }
}

export async function analyzeAll(
  photos: TripPhoto[],
  decodeFor: (p: TripPhoto) => Promise<DecodedImage | null>,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  let done = 0
  for (const p of photos) {
    if (!p.analysis) {
      let dec: DecodedImage | null = null
      try {
        dec = await decodeFor(p)
      } catch {
        dec = null
      }
      if (dec) {
        try {
          p.analysis = analyzeSource(dec.source, dec.width, dec.height)
          p.analysisFailed = false
        } catch {
          p.analysis = null
          p.analysisFailed = true
        }
        dec.release()
      } else {
        p.analysis = null
        p.analysisFailed = true
      }
    }
    done++
    onProgress?.(done, photos.length)
    await yieldUI()
  }
}

function median(arr: number[]): number {
  if (!arr.length) return 0
  const a = arr.slice().sort((x, y) => x - y)
  const m = Math.floor(a.length / 2)
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2
}

export function blurThreshold(photos: TripPhoto[], sens: number): number {
  const vals = photos.filter((p) => p.analysis).map((p) => p.analysis!.sharp)
  const med = median(vals)
  const factor = 0.06 + (sens / 100) * 0.26
  return Math.max(med * factor, 4 + (sens / 100) * 8)
}

export function classify(
  photos: TripPhoto[],
  blurSens: number,
  dupSens: number
): { groups: DuplicateGroup[]; blurThreshold: number } {
  const thr = blurThreshold(photos, blurSens)
  for (const p of photos) {
    const a = p.analysis
    p.sharp = a ? a.sharp : null
    p.blurry = !!a && a.sharp < thr
    p.exposure = null
    if (a) {
      if (a.mean < 55 || a.darkRatio > 0.6) p.exposure = "dark"
      else if (a.mean > 205 || a.brightRatio > 0.45) p.exposure = "bright"
    }
    p.dupGroup = null
    p.dupRecommended = false
  }
  const list = photos
    .filter((p) => p.analysis)
    .slice()
    .sort((a, b) => a.time - b.time)
  const parent = list.map((_, i) => i)
  const find = (i: number) => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  const maxDist = 5 + (dupSens / 100) * 14
  const maxGap = (3 + (dupSens / 100) * 54) * 60 * 1000
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const gap = Math.abs(list[j].time - list[i].time)
      if (gap > maxGap) break
      const dist = sigDistance(list[i].analysis!.sig, list[j].analysis!.sig)
      if (dist <= maxDist || (dist <= 3 && gap <= maxGap * 3)) {
        const ri = find(i)
        const rj = find(j)
        if (ri !== rj) parent[rj] = ri
      }
    }
  }
  const groups = new Map<number, TripPhoto[]>()
  list.forEach((p, i) => {
    const r = find(i)
    if (!groups.has(r)) groups.set(r, [])
    groups.get(r)!.push(p)
  })
  let gid = 0
  const result: DuplicateGroup[] = []
  for (const g of groups.values()) {
    if (g.length < 2) continue
    gid++
    let best = g[0]
    for (const p of g) if ((p.sharp || 0) > (best.sharp || 0)) best = p
    for (const p of g) p.dupGroup = gid
    best.dupRecommended = true
    result.push({ id: gid, photos: g, best })
  }
  return { groups: result, blurThreshold: thr }
}

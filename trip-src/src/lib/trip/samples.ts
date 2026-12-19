import type { PhotoMeta } from "./types"

function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function sky(ctx: CanvasRenderingContext2D, w: number, _h: number, horizon: number, stops: [number, string][]) {
  const g = ctx.createLinearGradient(0, 0, 0, horizon)
  stops.forEach(([o, c]) => g.addColorStop(o, c))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, horizon + 2)
}

function sun(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, glow: string) {
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 4)
  g.addColorStop(0, glow)
  g.addColorStop(1, "rgba(255,255,255,0)")
  ctx.fillStyle = g
  ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

function clouds(ctx: CanvasRenderingContext2D, w: number, rand: () => number, y0: number, y1: number, n: number, color: string) {
  ctx.fillStyle = color
  for (let i = 0; i < n; i++) {
    const x = rand() * w
    const y = y0 + rand() * (y1 - y0)
    const s = 30 + rand() * 70
    ctx.beginPath()
    ctx.ellipse(x, y, s * 1.6, s * 0.38, 0, 0, Math.PI * 2)
    ctx.ellipse(x + s * 0.4, y - s * 0.22, s * 0.8, s * 0.36, 0, 0, Math.PI * 2)
    ctx.fill()
  }
}

function sea(ctx: CanvasRenderingContext2D, w: number, h: number, top: number, stops: [number, string][], rand: () => number, sparkle: string | null) {
  const g = ctx.createLinearGradient(0, top, 0, h)
  stops.forEach(([o, c]) => g.addColorStop(o, c))
  ctx.fillStyle = g
  ctx.fillRect(0, top, w, h - top)
  ctx.strokeStyle = "rgba(255,255,255,.35)"
  ctx.lineWidth = 2
  for (let i = 0; i < 70; i++) {
    const y = top + Math.pow(rand(), 1.4) * (h - top)
    const x = rand() * w
    const len = 12 + rand() * 60 * ((y - top) / (h - top) + 0.3)
    ctx.globalAlpha = 0.15 + rand() * 0.4
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + len, y)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  if (sparkle) {
    const g2 = ctx.createLinearGradient(0, top, 0, h)
    g2.addColorStop(0, sparkle)
    g2.addColorStop(1, "rgba(255,255,255,0)")
    ctx.fillStyle = g2
    ctx.fillRect(w * 0.42, top, w * 0.16, h - top)
  }
}

function ridge(ctx: CanvasRenderingContext2D, w: number, base: number, pts: [number, number][], color: string) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, base)
  pts.forEach(([x, y]) => ctx.lineTo(x * w, y))
  ctx.lineTo(w, base)
  ctx.closePath()
  ctx.fill()
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, amt: number) {
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * amt
    d[i] += n
    d[i + 1] += n
    d[i + 2] += n
  }
  ctx.putImageData(img, 0, 0)
}

function foregroundRocks(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, color: string) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, h)
  for (let x = 0; x <= w; x += 40) {
    ctx.lineTo(x, h * 0.84 + rand() * h * 0.08)
  }
  ctx.lineTo(w, h)
  ctx.closePath()
  ctx.fill()
}

interface BeachPal {
  skyTop: string
  skyBot: string
  seaTop: string
  seaBot: string
  sand: string
}

const SCENES = {
  sunrisePeak(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, v: number) {
    sky(ctx, w, h, h * 0.62, [[0, "#2b3a67"], [0.45, "#e98a6a"], [0.8, "#ffc98a"], [1, "#ffe6b8"]])
    sun(ctx, w * (0.7 + v * 0.01), h * 0.5, 46, "#fff3c4", "rgba(255,200,120,.55)")
    clouds(ctx, w, rand, h * 0.1, h * 0.36, 5, "rgba(255,220,200,.35)")
    sea(ctx, w, h, h * 0.62, [[0, "#d98d73"], [0.3, "#4d6f96"], [1, "#1f3a5c"]], rand, "rgba(255,225,170,.45)")
    ctx.fillStyle = "#2a2d33"
    ctx.beginPath()
    ctx.moveTo(w * 0.08, h * 0.64)
    ctx.lineTo(w * 0.2, h * 0.47)
    ctx.lineTo(w * 0.27, h * 0.41)
    ctx.lineTo(w * 0.31, h * 0.44)
    ctx.lineTo(w * 0.36, h * 0.4)
    ctx.lineTo(w * 0.42, h * 0.43)
    ctx.lineTo(w * 0.47, h * 0.39)
    ctx.lineTo(w * 0.52, h * 0.44)
    ctx.lineTo(w * 0.56, h * 0.46)
    ctx.lineTo(w * 0.66, h * 0.64)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = "#3d4a35"
    ctx.beginPath()
    ctx.moveTo(w * 0.08, h * 0.64)
    ctx.lineTo(w * 0.2, h * 0.47)
    ctx.lineTo(w * 0.27, h * 0.41)
    ctx.lineTo(w * 0.25, h * 0.52)
    ctx.lineTo(w * 0.18, h * 0.64)
    ctx.closePath()
    ctx.fill()
    foregroundRocks(ctx, w, h, rand, "#1b1c20")
  },
  beach(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, v: number, pal?: BeachPal) {
    const p = pal || { skyTop: "#3c8fd6", skyBot: "#cfeeff", seaTop: "#39c3c9", seaBot: "#0f7f9e", sand: "#f1e6cf" }
    sky(ctx, w, h, h * 0.42, [[0, p.skyTop], [1, p.skyBot]])
    clouds(ctx, w, rand, h * 0.05, h * 0.3, 6, "rgba(255,255,255,.8)")
    sea(ctx, w, h, h * 0.42, [[0, p.seaTop], [1, p.seaBot]], rand, null)
    ctx.fillStyle = "rgba(140,235,225,.45)"
    ctx.fillRect(0, h * 0.62, w, h * 0.1)
    ctx.fillStyle = "rgba(255,255,255,.7)"
    ctx.beginPath()
    ctx.moveTo(0, h * 0.72)
    for (let x = 0; x <= w; x += 30) ctx.lineTo(x, h * 0.72 + Math.sin(x / 50 + v) * 5)
    ctx.lineTo(w, h * 0.78)
    ctx.lineTo(0, h * 0.78)
    ctx.closePath()
    ctx.fill()
    const g = ctx.createLinearGradient(0, h * 0.75, 0, h)
    g.addColorStop(0, "#e9dcc0")
    g.addColorStop(1, p.sand)
    ctx.fillStyle = g
    ctx.fillRect(0, h * 0.75, w, h * 0.25)
    for (let k = 0; k < 2; k++) {
      const x = w * (k ? 0.88 : 0.1)
      const base = h * 0.86
      ctx.strokeStyle = "#6b4a2b"
      ctx.lineWidth = 10
      ctx.beginPath()
      ctx.moveTo(x, base)
      ctx.quadraticCurveTo(x + (k ? -20 : 20), base - 90, x + (k ? -30 : 30), base - 170)
      ctx.stroke()
      ctx.strokeStyle = "#2f7d3a"
      ctx.lineWidth = 7
      const tx = x + (k ? -30 : 30)
      const ty = base - 170
      for (let a = 0; a < 7; a++) {
        const ang = -Math.PI + (a / 6) * Math.PI
        ctx.beginPath()
        ctx.moveTo(tx, ty)
        ctx.quadraticCurveTo(
          tx + Math.cos(ang) * 50,
          ty + Math.sin(ang) * 50 - 20,
          tx + Math.cos(ang) * 95,
          ty + Math.sin(ang) * 60 + 20
        )
        ctx.stroke()
      }
    }
  },
  cafe(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number) {
    ctx.fillStyle = "#3a2c24"
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = "#cdbfa8"
    ctx.fillRect(0, 0, w, h * 0.62)
    ctx.fillStyle = "#8fb7d6"
    ctx.fillRect(w * 0.08, h * 0.06, w * 0.5, h * 0.46)
    ctx.fillStyle = "#3f8fb0"
    ctx.fillRect(w * 0.08, h * 0.36, w * 0.5, h * 0.16)
    ctx.strokeStyle = "#5a4636"
    ctx.lineWidth = 10
    ctx.strokeRect(w * 0.08, h * 0.06, w * 0.5, h * 0.46)
    ctx.fillStyle = "#7a5a40"
    ctx.fillRect(0, h * 0.62, w, h * 0.38)
    ctx.fillStyle = "#f4efe6"
    ctx.beginPath()
    ctx.ellipse(w * 0.66, h * 0.7, 90, 26, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#fbf8f2"
    ctx.fillRect(w * 0.6, h * 0.52, 80, 90)
    ctx.fillStyle = "#5a3722"
    ctx.beginPath()
    ctx.ellipse(w * 0.6 + 40, h * 0.53, 40, 12, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#e8b46a"
    ctx.beginPath()
    ctx.ellipse(w * 0.32, h * 0.78, 80, 24, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#c9702f"
    ctx.beginPath()
    ctx.ellipse(w * 0.32, h * 0.74, 55, 22, 0, 0, Math.PI * 2)
    ctx.fill()
    grain(ctx, w, h, rand, 10)
  },
  mountain(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, v: number) {
    sky(ctx, w, h, h * 0.7, [[0, "#4a90d9"], [1, "#d6ecfb"]])
    clouds(ctx, w, rand, h * 0.08, h * 0.35, 7, "rgba(255,255,255,.85)")
    ridge(ctx, w, h, [[0, h * 0.62], [0.2, h * 0.5], [0.36, h * 0.36], [0.5, h * 0.3], [0.64, h * 0.37], [0.82, h * 0.52], [1, h * 0.6]], "#5d7f9a")
    ridge(ctx, w, h, [[0, h * 0.72], [0.25, h * 0.6 + v * 3], [0.45, h * 0.55], [0.7, h * 0.62], [1, h * 0.7]], "#3f6a45")
    ridge(ctx, w, h, [[0, h * 0.85], [0.3, h * 0.74], [0.55, h * 0.8], [0.8, h * 0.72], [1, h * 0.82]], "#2c5233")
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = rand() > 0.7 ? "rgba(230,140,170,.7)" : "rgba(200,190,130,.55)"
      ctx.fillRect(rand() * w, h * 0.84 + rand() * h * 0.15, 3, 8 + rand() * 10)
    }
  },
  craterLake(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number) {
    sky(ctx, w, h, h * 0.4, [[0, "#5a9be0"], [1, "#e2f1fc"]])
    clouds(ctx, w, rand, h * 0.05, h * 0.25, 4, "rgba(255,255,255,.8)")
    ctx.fillStyle = "#4d6b3c"
    ctx.beginPath()
    ctx.moveTo(0, h * 0.38)
    ctx.lineTo(w * 0.15, h * 0.3)
    ctx.lineTo(w * 0.3, h * 0.4)
    ctx.lineTo(w * 0.5, h * 0.33)
    ctx.lineTo(w * 0.72, h * 0.41)
    ctx.lineTo(w * 0.88, h * 0.32)
    ctx.lineTo(w, h * 0.4)
    ctx.lineTo(w, h)
    ctx.lineTo(0, h)
    ctx.closePath()
    ctx.fill()
    const g = ctx.createRadialGradient(w * 0.5, h * 0.72, 20, w * 0.5, h * 0.72, w * 0.45)
    g.addColorStop(0, "#3fa7c9")
    g.addColorStop(1, "#1c5f86")
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(w * 0.5, h * 0.74, w * 0.36, h * 0.17, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#2f4a28"
    ctx.fillRect(0, h * 0.9, w, h * 0.1)
  },
  sunset(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, v: number) {
    sky(ctx, w, h, h * 0.58, [[0, "#3a2a5e"], [0.4, "#c4506e"], [0.75, "#f28c4a"], [1, "#ffd08a"]])
    sun(ctx, w * 0.5, h * (0.55 + v * 0.005), 60, "#ffe2a0", "rgba(255,150,80,.6)")
    clouds(ctx, w, rand, h * 0.15, h * 0.45, 6, "rgba(90,40,80,.35)")
    sea(ctx, w, h, h * 0.58, [[0, "#c46a55"], [0.4, "#5a3d66"], [1, "#241f3e"]], rand, "rgba(255,200,120,.55)")
    ctx.fillStyle = "#15121c"
    ctx.beginPath()
    ctx.moveTo(0, h)
    ctx.lineTo(0, h * 0.86)
    ctx.lineTo(w * 0.2, h * 0.8)
    ctx.lineTo(w * 0.32, h * 0.9)
    ctx.lineTo(w, h * 0.93)
    ctx.lineTo(w, h)
    ctx.closePath()
    ctx.fill()
  },
  night(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number) {
    sky(ctx, w, h, h, [[0, "#050814"], [0.7, "#101a33"], [1, "#1a2440"]])
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = "rgba(255,255,255," + (0.3 + rand() * 0.7) + ")"
      const s = rand() > 0.9 ? 2.2 : 1.2
      ctx.fillRect(rand() * w, rand() * h * 0.75, s, s)
    }
    ctx.fillStyle = "#f4f1d0"
    ctx.beginPath()
    ctx.arc(w * 0.78, h * 0.2, 34, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#0a0f1e"
    ctx.beginPath()
    ctx.arc(w * 0.8, h * 0.185, 30, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#06080f"
    ctx.fillRect(0, h * 0.8, w, h * 0.2)
  },
}

interface SamplePlan {
  day: number
  t: string
  scene: keyof typeof SCENES
  place: string
  lat: number | null
  lon: number | null
  v?: number
  burst?: boolean
  blur?: boolean
  pal?: "gold"
}

const PLAN: SamplePlan[] = [
  { day: 1, t: "06:12:04", scene: "sunrisePeak", place: "성산일출봉", lat: 33.4587, lon: 126.9425, v: 0 },
  { day: 1, t: "06:12:09", scene: "sunrisePeak", place: "성산일출봉", lat: 33.4588, lon: 126.9427, v: 1, burst: true },
  { day: 1, t: "06:12:15", scene: "sunrisePeak", place: "성산일출봉", lat: 33.4586, lon: 126.9424, v: 2, burst: true },
  { day: 1, t: "10:35:20", scene: "beach", place: "월정리 해변", lat: 33.5563, lon: 126.7958, v: 0 },
  { day: 1, t: "10:41:02", scene: "beach", place: "월정리 해변", lat: 33.5561, lon: 126.7952, v: 1, blur: true },
  { day: 1, t: "13:05:44", scene: "cafe", place: "구좌 카페", lat: null, lon: null },
  { day: 2, t: "09:20:11", scene: "mountain", place: "한라산 어리목", lat: 33.3936, lon: 126.4953, v: 0 },
  { day: 2, t: "11:48:37", scene: "craterLake", place: "백록담 방향 능선", lat: 33.37, lon: 126.52 },
  { day: 2, t: "17:42:50", scene: "beach", place: "협재 해변", lat: 33.394, lon: 126.2396, v: 2, pal: "gold" },
  { day: 2, t: "18:31:10", scene: "sunset", place: "협재 해변 노을", lat: 33.3935, lon: 126.239, v: 0 },
  { day: 2, t: "18:31:14", scene: "sunset", place: "협재 해변 노을", lat: 33.3935, lon: 126.2391, v: 1, burst: true },
  { day: 3, t: "08:15:22", scene: "beach", place: "함덕 해변", lat: 33.5433, lon: 126.6693, v: 3 },
  { day: 3, t: "21:04:09", scene: "night", place: "제주 밤하늘", lat: 33.51, lon: 126.52 },
]

const GOLD: BeachPal = { skyTop: "#5aa0d0", skyBot: "#ffe3b8", seaTop: "#4fc0b8", seaBot: "#1b7f96", sand: "#f3e2bf" }

function render(item: SamplePlan, idx: number): HTMLCanvasElement {
  const w = 1200
  const h = 900
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  const ctx = c.getContext("2d", { willReadFrequently: true })!
  const drawRand = item.burst ? rng(1000 + (item.scene === "sunset" ? 909 : 101)) : rng(1000 + idx * 77)
  const v = item.v || 0
  ctx.save()
  if (item.burst) {
    ctx.translate(v * 6, v * 3)
    ctx.scale(1 + v * 0.004, 1 + v * 0.004)
  }
  SCENES[item.scene](ctx, w, h, drawRand, v, item.pal === "gold" ? GOLD : undefined)
  ctx.restore()
  if (!item.blur) grain(ctx, w, h, rng(idx + 5), 9)
  if (item.burst) {
    ctx.fillStyle = "rgba(255,255,255," + v * 0.025 + ")"
    ctx.fillRect(0, 0, w, h)
  }
  if (!item.blur) return c
  const b = document.createElement("canvas")
  b.width = w
  b.height = h
  const bx = b.getContext("2d")!
  bx.globalAlpha = 1 / 14
  for (let k = -7; k <= 6; k++) bx.drawImage(c, k * 5, k * 2.2)
  bx.globalAlpha = 1
  const b2 = document.createElement("canvas")
  b2.width = w
  b2.height = h
  const b2x = b2.getContext("2d")!
  b2x.filter = "blur(7px)"
  b2x.drawImage(b, 0, 0)
  c.width = c.height = 0
  return b2
}

function toBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.9))
}

export async function makeSampleTrip(
  onProgress?: (done: number, total: number) => void
): Promise<{ file: File; meta: PhotoMeta; place: string; sample: true }[]> {
  const out: { file: File; meta: PhotoMeta; place: string; sample: true }[] = []
  for (let i = 0; i < PLAN.length; i++) {
    const it = PLAN[i]
    const c = render(it, i)
    const blob = await toBlob(c)
    c.width = c.height = 0
    const name = "제주_" + String(i + 1).padStart(2, "0") + "_" + it.place.replace(/\s+/g, "") + ".jpg"
    const file = new File([blob], name, { type: "image/jpeg", lastModified: Date.now() })
    const [hh, mm, ss] = it.t.split(":").map(Number)
    const date = new Date(2026, 4, it.day, hh, mm, ss)
    out.push({ file, meta: { date, dateFromExif: true, lat: it.lat, lon: it.lon }, place: it.place, sample: true })
    onProgress?.(i + 1, PLAN.length)
    await new Promise((r) => setTimeout(r, 0))
  }
  return out
}

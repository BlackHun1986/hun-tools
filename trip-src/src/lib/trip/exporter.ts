import { decodeFile, resizeJpeg } from "./analyzer"
import { dayColor, fmtDateKo, fmtTime, pad2, routeSvg, stopLabel } from "./map"
import type { TripData, TripPhoto } from "./types"

export function esc(s: unknown): string {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c))
}

export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.rel = "noopener"
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export function safeName(s: string): string {
  return (
    String(s || "")
      .replace(/[\\/:*?"<>|#%&{}$!'@+`=·]/g, "")
      .replace(/\s+/g, "_")
      .slice(0, 40) || "사진"
  )
}

function loadImg(url: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const i = new Image()
    i.onload = () => res(i)
    i.onerror = rej
    i.src = url
  })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function coverDraw(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, r: number) {
  const iw = img.naturalWidth || img.width
  const ih = img.naturalHeight || img.height
  const s = Math.max(w / iw, h / ih)
  const sw = w / s
  const sh = h / s
  ctx.save()
  roundRect(ctx, x, y, w, h, r)
  ctx.clip()
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h)
  ctx.restore()
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  let t = String(text)
  if (ctx.measureText(t).width <= maxW) return t
  while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1)
  return t + "…"
}

export function periodText(trip: TripData): string {
  if (!trip.days.length) return ""
  const a = trip.days[0].date
  const b = trip.days[trip.days.length - 1].date
  const f = (d: Date) => d.getFullYear() + "." + pad2(d.getMonth() + 1) + "." + pad2(d.getDate())
  return trip.days.length > 1 ? f(a) + " – " + f(b) : f(a)
}

export async function renderCard(
  trip: TripData,
  info: { title: string; summary: string; photoCount: number },
  pickPhotos: TripPhoto[]
): Promise<Blob> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready
    } catch {}
  }
  const W = 1080
  const H = 1350
  const c = document.createElement("canvas")
  c.width = W
  c.height = H
  const ctx = c.getContext("2d")!
  const F = '"Pretendard Variable", "Pretendard", "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'
  const g = ctx.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, "#1d2738")
  g.addColorStop(0.55, "#121926")
  g.addColorStop(1, "#0b0f17")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W * 0.9, 60, 10, W * 0.9, 60, 620)
  glow.addColorStop(0, "rgba(242,169,59,.32)")
  glow.addColorStop(1, "rgba(242,169,59,0)")
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = "#f2b46a"
  ctx.font = "700 28px " + F
  ctx.fillText("TRIP LOG · 여행 기록", 72, 110)
  ctx.fillStyle = "#f6f1e8"
  ctx.font = "800 84px " + F
  ctx.fillText(fitText(ctx, info.title || "나의 여행", W - 144), 72, 210)
  ctx.fillStyle = "#c9d0dc"
  ctx.font = "400 34px " + F
  const sub = [periodText(trip), info.summary].filter(Boolean).join("  ·  ")
  ctx.fillText(fitText(ctx, sub, W - 144), 72, 266)

  const pics = pickPhotos.slice(0, 5)
  const imgs = await Promise.all(pics.map((p) => loadImg(p.thumb || p.fullUrl || "").catch(() => null)))
  const top = 310
  const gap = 14
  const left = 72
  const cw = W - 144
  const bigW = Math.round(cw * 0.62)
  const smallW = cw - bigW - gap
  const ch = 560
  if (imgs[0]) coverDraw(ctx, imgs[0], left, top, imgs.length > 1 ? bigW : cw, ch, 26)
  if (imgs.length > 1) {
    const rest = imgs.slice(1, 5).filter((x): x is HTMLImageElement => !!x)
    const rows = Math.max(1, rest.length)
    const rh = (ch - gap * (rows - 1)) / rows
    rest.forEach((im, i) => coverDraw(ctx, im, left + bigW + gap, top + i * (rh + gap), smallW, rh, 20))
  }
  if (!imgs[0]) {
    ctx.fillStyle = "rgba(255,255,255,.06)"
    roundRect(ctx, left, top, cw, ch, 26)
    ctx.fill()
  }
  if (pics[0] && pics[0].status === "best") {
    ctx.fillStyle = "#ffd45e"
    ctx.font = "800 30px " + F
    ctx.fillText("★ BEST", left + 22, top + 48)
  }

  const sy = top + ch + 30
  const sh = 128
  const stats = [
    [trip.days.length + "일", "여행 기간"],
    [info.photoCount + "장", "앨범 사진"],
    [trip.stops.filter((s) => s.lat != null).length + "곳", "방문 장소"],
    [trip.distanceKm >= 100 ? Math.round(trip.distanceKm) + "km" : trip.distanceKm.toFixed(1) + "km", "이동 거리"],
  ]
  const sw = (cw - gap * 3) / 4
  stats.forEach(([v, k], i) => {
    const x = left + i * (sw + gap)
    ctx.fillStyle = "rgba(255,255,255,.07)"
    roundRect(ctx, x, sy, sw, sh, 20)
    ctx.fill()
    ctx.fillStyle = "#f6f1e8"
    ctx.font = "800 46px " + F
    ctx.fillText(v, x + 22, sy + 62)
    ctx.fillStyle = "#aeb7c6"
    ctx.font = "400 24px " + F
    ctx.fillText(k, x + 22, sy + 100)
  })

  const ry = sy + sh + 26
  const rh2 = H - ry - 70
  const svg = routeSvg(trip, { width: cw, height: rh2, dark: true, shortLabels: true })
  try {
    const im = await loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg))
    ctx.save()
    roundRect(ctx, left, ry, cw, rh2, 22)
    ctx.clip()
    ctx.drawImage(im, left, ry, cw, rh2)
    ctx.restore()
  } catch {}

  ctx.fillStyle = "#7f899a"
  ctx.font = "400 22px " + F
  ctx.textAlign = "right"
  ctx.fillText("트립로그 · Hun's Games & Tools", W - 72, H - 30)
  ctx.textAlign = "left"
  return new Promise((res) =>
    c.toBlob((b) => {
      c.width = c.height = 0
      res(b!)
    }, "image/png")
  )
}

function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const fr = new FileReader()
    fr.onload = () => res(String(fr.result))
    fr.onerror = rej
    fr.readAsDataURL(b)
  })
}

async function photoDataUrl(p: TripPhoto, maxSide: number, q: number): Promise<string | null> {
  const dec = await decodeFile(p.file)
  if (dec) {
    const blob = await resizeJpeg(dec.source, dec.width, dec.height, maxSide, q)
    dec.release()
    if (blob) return blobToDataUrl(blob)
  }
  if (p.thumb) {
    const b = await fetch(p.thumb)
      .then((r) => r.blob())
      .catch(() => null)
    if (b) return blobToDataUrl(b)
  }
  return null
}

export async function buildHtmlAlbum(
  trip: TripData,
  info: { title: string; summary: string },
  include: (p: TripPhoto) => boolean,
  dayNotes: Record<string, string>,
  onProgress?: (done: number, total: number) => void
): Promise<Blob> {
  const list = trip.sorted.filter(include)
  const data = new Map<string, string | null>()
  let n = 0
  for (const p of list) {
    data.set(p.id, await photoDataUrl(p, 1280, 0.82))
    n++
    onProgress?.(n, list.length)
    await new Promise((r) => setTimeout(r, 0))
  }
  const stopsCount = trip.stops.filter((s) => s.lat != null).length
  let body = ""
  const hero = list.find((p) => p.status === "best") || list[0]
  body += '<header class="cover">'
  if (hero && data.get(hero.id)) body += '<img class="hero" src="' + data.get(hero.id) + '" alt="">'
  body +=
    '<div class="ct"><p class="k">TRIP LOG</p><h1>' +
    esc(info.title) +
    '</h1><p class="s">' +
    esc([periodText(trip), info.summary].filter(Boolean).join(" · ")) +
    "</p>"
  body +=
    '<div class="stats"><div><b>' +
    trip.days.length +
    "일</b><span>여행 기간</span></div><div><b>" +
    list.length +
    "장</b><span>사진</span></div><div><b>" +
    stopsCount +
    "곳</b><span>방문 장소</span></div><div><b>" +
    trip.distanceKm.toFixed(1) +
    "km</b><span>이동 거리</span></div></div></div></header>"
  body += '<section class="route"><h2>이동 경로</h2>' + routeSvg(trip, { width: 900, height: 480 }) + "</section>"
  for (const d of trip.days) {
    const dayPhotos = d.photos.filter(include)
    if (!dayPhotos.length) continue
    body +=
      '<section class="day"><div class="dh"><h2>Day ' +
      (d.index + 1) +
      "</h2><span>" +
      esc(fmtDateKo(d.date)) +
      " · 사진 " +
      dayPhotos.length +
      "장</span></div>"
    if (dayNotes[d.key]) body += '<p class="dn">' + esc(dayNotes[d.key]) + "</p>"
    for (const s of d.stops) {
      const sp = s.photos.filter(include)
      if (!sp.length) continue
      body +=
        '<div class="stop"><h3><i style="background:' +
        dayColor(d.index) +
        '">' +
        (s.num || "·") +
        "</i>" +
        esc(stopLabel(s)) +
        "<small>" +
        fmtTime(s.start) +
        (s.lat == null ? " · 위치 없음" : "") +
        "</small></h3>"
      if (s.memo) body += '<p class="memo">' + esc(s.memo) + "</p>"
      body += '<div class="g">'
      sp.forEach((p, i) => {
        const u = data.get(p.id)
        if (!u) return
        body +=
          "<figure" +
          (i === 0 && sp.length > 2 ? ' class="wide"' : "") +
          '><a href="' +
          u +
          '" target="_blank" rel="noopener"><img loading="lazy" src="' +
          u +
          '" alt=""></a>' +
          (p.status === "best" ? '<b class="st">★</b>' : "") +
          "<figcaption>" +
          fmtTime(p.date) +
          "</figcaption></figure>"
      })
      body += "</div></div>"
    }
    body += "</section>"
  }
  body += "<footer>트립로그 · 여행 사진 정리로 만들었어요 · Hun's Games &amp; Tools</footer>"
  const css =
    'body{margin:0;background:#f6f1e8;color:#23201c;font-family:"Pretendard","Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif;line-height:1.5}' +
    ".cover{position:relative;background:#121926;color:#f6f1e8;min-height:60vh;display:flex;align-items:flex-end;overflow:hidden}" +
    ".cover .hero{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.62}" +
    ".ct{position:relative;padding:40px 6vw;width:100%;background:linear-gradient(transparent,rgba(10,14,22,.85))}" +
    ".k{letter-spacing:.25em;color:#f2b46a;font-weight:700;font-size:13px;margin:0}.ct h1{font-size:clamp(34px,7vw,68px);margin:6px 0;letter-spacing:-.03em}.s{margin:0;color:#d6dce6}" +
    ".stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:22px;max-width:720px}.stats div{background:rgba(255,255,255,.1);border-radius:12px;padding:10px 14px}.stats b{display:block;font-size:22px}.stats span{font-size:12px;color:#c1c9d6}" +
    "section{max-width:1040px;margin:0 auto;padding:28px 5vw}h2{margin:0 0 12px}.route h2,.day .dh h2{color:#9a6a2c}.route svg{width:100%;height:auto;border-radius:14px}" +
    ".dh{display:flex;gap:12px;align-items:baseline;border-bottom:1px solid #ddd3c2;padding-bottom:8px;flex-wrap:wrap}.dh h2{font-size:28px;color:#23201c}.dh span{color:#7a6f60}.dn{color:#4a4238}" +
    ".stop{margin:18px 0 26px}.stop h3{display:flex;gap:8px;align-items:center;margin:0 0 6px;font-size:18px}.stop h3 i{font-style:normal;width:24px;height:24px;border-radius:50%;display:inline-grid;place-items:center;font-size:12px;color:#15181d}.stop small{color:#8a7e6e;font-weight:400;font-size:13px}.memo{font-style:italic;color:#6a5f50;margin:0 0 8px}" +
    ".g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.g figure{margin:0;position:relative}.g figure.wide{grid-column:span 2;grid-row:span 2}.g img{width:100%;height:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px;display:block}.g figure.wide img{aspect-ratio:auto}" +
    ".g figcaption{position:absolute;left:6px;bottom:6px;background:rgba(0,0,0,.5);color:#fff;font-size:11px;padding:1px 6px;border-radius:6px}.st{position:absolute;right:8px;top:4px;color:#ffd45e;text-shadow:0 1px 3px #000;font-size:18px}" +
    "footer{text-align:center;color:#8a7e6e;font-size:12px;padding:20px 10px 40px}@media(max-width:640px){.g{grid-template-columns:repeat(2,1fr)}.stats{grid-template-columns:repeat(2,1fr)}}"
  const html =
    '<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>' +
    esc(info.title) +
    "</title><style>" +
    css +
    "</style></head><body>" +
    body +
    "</body></html>"
  return new Blob([html], { type: "text/html;charset=utf-8" })
}

function extOf(p: TripPhoto): string {
  const m = (p.name || "").match(/\.([a-z0-9]{2,5})$/i)
  if (m) return m[1].toLowerCase()
  const t = (p.file.type || "").split("/")[1]
  return t ? t.replace("jpeg", "jpg") : "jpg"
}

export async function buildZip(
  trip: TripData,
  include: (p: TripPhoto) => boolean,
  onProgress?: (done: number, total: number, pct?: number) => void
): Promise<Blob> {
  if (typeof window.JSZip === "undefined") throw new Error("nozip")
  const zip = new window.JSZip()
  const list = trip.sorted.filter(include)
  const idxByDay: Record<number, number> = {}
  let n = 0
  const used = new Set<string>()
  for (const p of list) {
    const d = trip.days[p.dayIndex]
    const folder = "Day" + (d.index + 1) + "_" + d.key
    idxByDay[d.index] = (idxByDay[d.index] || 0) + 1
    const place = p.stop ? stopLabel(p.stop) : ""
    let name =
      folder +
      "/" +
      pad2(idxByDay[d.index]) +
      "_" +
      pad2(p.date.getHours()) +
      pad2(p.date.getMinutes()) +
      "_" +
      safeName(place) +
      (p.status === "best" ? "_best" : "") +
      "." +
      extOf(p)
    let k = 2
    while (used.has(name)) {
      name = name.replace(/(\.[^.]+)$/, "_" + k + "$1")
      k++
    }
    used.add(name)
    zip.file(name, p.file)
    n++
    onProgress?.(n, list.length)
  }
  return zip.generateAsync({ type: "blob", compression: "STORE" }, (m: { percent: number }) => {
    onProgress?.(list.length, list.length, m.percent)
  })
}

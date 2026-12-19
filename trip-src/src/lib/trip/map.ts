import type { StopMeta, TripData, TripDay, TripPhoto, TripStop } from "./types"

export const DAY_COLORS = ["#d98a2b", "#1f9db8", "#d4567c", "#5ea844", "#8a6be0", "#e07a38", "#2d9cdb", "#c99f22"]
export const dayColor = (i: number) => DAY_COLORS[i % DAY_COLORS.length]

export function haversineKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371
  const toRad = Math.PI / 180
  const dLat = (bLat - aLat) * toRad
  const dLon = (bLon - aLon) * toRad
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * toRad) * Math.cos(bLat * toRad) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)))
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0")
}
export function dateKey(d: Date): string {
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate())
}
export function fmtDateKo(d: Date): string {
  const w = ["일", "월", "화", "수", "목", "금", "토"][d.getDay()]
  return d.getFullYear() + "년 " + (d.getMonth() + 1) + "월 " + d.getDate() + "일 (" + w + ")"
}
export function fmtTime(d: Date): string {
  return pad2(d.getHours()) + ":" + pad2(d.getMinutes())
}

export function buildTrip(photos: TripPhoto[], stopNames: Record<string, StopMeta>): TripData {
  const sorted = photos.slice().sort((a, b) => a.time - b.time || a.order - b.order)
  const days: TripDay[] = []
  let day: TripDay | null = null
  for (const p of sorted) {
    const key = dateKey(p.date)
    if (!day || day.key !== key) {
      day = { key, index: days.length, date: p.date, photos: [], stops: [] }
      days.push(day)
    }
    p.dayIndex = day.index
    day.photos.push(p)
  }
  const stops: TripStop[] = []
  for (const d of days) {
    let cur: TripStop | null = null
    let prev: TripPhoto | null = null
    const pendingNoGps: TripPhoto[] = []
    for (const p of d.photos) {
      const hasGps = p.lat != null
      if (!hasGps) {
        if (cur && prev && p.time - prev.time <= 45 * 60000) {
          cur.photos.push(p)
          p.stop = cur
          prev = p
        } else if (cur && !prev) {
          cur.photos.push(p)
          p.stop = cur
        } else {
          pendingNoGps.push(p)
        }
        continue
      }
      let newStop = !cur || cur.lat == null
      if (cur && cur.lat != null && cur.lon != null && p.lat != null && p.lon != null) {
        const dist = haversineKm(cur.lat, cur.lon, p.lat, p.lon) * 1000
        const gap = prev ? p.time - prev.time : 0
        newStop = dist > 300 || gap > 45 * 60000
      }
      if (newStop) {
        cur = {
          id: stops.length,
          num: null,
          key: "",
          dayIndex: d.index,
          photos: [],
          lat: 0,
          lon: 0,
          n: 0,
          name: "",
          memo: "",
          autoName: "",
          start: p.date,
          end: p.date,
        }
        stops.push(cur)
        d.stops.push(cur)
        if (pendingNoGps.length) {
          const near = pendingNoGps.filter((q) => p.time - q.time <= 45 * 60000)
          const far = pendingNoGps.filter((q) => p.time - q.time > 45 * 60000)
          if (far.length) {
            const s0: TripStop = {
              id: stops.length,
              num: null,
              key: "",
              dayIndex: d.index,
              photos: far,
              lat: null,
              lon: null,
              n: 0,
              name: "",
              memo: "",
              autoName: "",
              start: far[0].date,
              end: far[far.length - 1].date,
            }
            stops.push(s0)
            d.stops.push(s0)
            far.forEach((q) => {
              q.stop = s0
            })
          }
          near.forEach((q) => {
            cur!.photos.push(q)
            q.stop = cur!
          })
          pendingNoGps.length = 0
        }
      }
      cur!.photos.push(p)
      p.stop = cur!
      cur!.n++
      cur!.lat = (cur!.lat || 0) + (p.lat! - (cur!.lat || 0)) / cur!.n
      cur!.lon = (cur!.lon || 0) + (p.lon! - (cur!.lon || 0)) / cur!.n
      prev = p
    }
    if (pendingNoGps.length) {
      if (cur && prev && pendingNoGps[0].time - prev.time <= 45 * 60000) {
        pendingNoGps.forEach((q) => {
          cur!.photos.push(q)
          q.stop = cur!
        })
      } else {
        const s0: TripStop = {
          id: stops.length,
          num: null,
          key: "",
          dayIndex: d.index,
          photos: pendingNoGps.slice(),
          lat: null,
          lon: null,
          n: 0,
          name: "",
          memo: "",
          autoName: "",
          start: pendingNoGps[0].date,
          end: pendingNoGps[pendingNoGps.length - 1].date,
        }
        stops.push(s0)
        d.stops.push(s0)
        pendingNoGps.forEach((q) => {
          q.stop = s0
        })
      }
    }
    for (const s of d.stops) s.photos.sort((a, b) => a.time - b.time)
  }
  let num = 0
  stops.forEach((s) => {
    s.num = s.lat != null ? ++num : null
    s.key =
      s.lat != null && s.lon != null
        ? s.lat.toFixed(3) + "," + s.lon.toFixed(3)
        : "nogps-" + s.dayIndex + "-" + s.id
    const saved = stopNames[s.key]
    s.name = saved?.name ?? ""
    s.memo = saved?.memo ?? ""
    s.autoName = saved?.auto ?? ""
    s.start = s.photos[0].date
    s.end = s.photos[s.photos.length - 1].date
  })
  let dist = 0
  let last: TripPhoto | null = null
  const dayDist = days.map(() => 0)
  for (const p of sorted) {
    if (p.lat == null || p.lon == null) continue
    if (last && last.lat != null && last.lon != null) {
      const k = haversineKm(last.lat, last.lon, p.lat, p.lon)
      dist += k
      dayDist[p.dayIndex] += k
    }
    last = p
  }
  return { days, stops, distanceKm: dist, dayDist, sorted }
}

export function stopLabel(s: TripStop): string {
  if (s.name) return s.name
  if (s.autoName) return s.autoName
  if (s.lat == null) return "위치 없음"
  return "장소 " + s.num
}

export function hasLeaflet(): boolean {
  return typeof window !== "undefined" && !!window.L && !!window.L.map
}

function esc(s: string): string {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c))
}

export function routeSvg(
  trip: TripData,
  opts: { width?: number; height?: number; dark?: boolean; dayFilter?: "all" | number; shortLabels?: boolean } = {}
): string {
  const W = opts.width || 800
  const H = opts.height || 460
  const pad = 48
  const dark = !!opts.dark
  const short = (s: TripStop) => {
    const l = stopLabel(s)
    return opts.shortLabels ? l.split(" · ")[0] : l
  }
  const stops = trip.stops.filter(
    (s) => s.lat != null && (opts.dayFilter == null || opts.dayFilter === "all" || s.dayIndex === opts.dayFilter)
  )
  const bg = dark ? "#1b2230" : "#efeae0"
  const text = dark ? "#e8ecf2" : "#3a332a"
  if (!stops.length) {
    return (
      '<svg class="route-svg" viewBox="0 0 ' + W + " " + H + '" xmlns="http://www.w3.org/2000/svg">' +
      '<rect width="' + W + '" height="' + H + '" fill="' + bg + '" rx="14"/>' +
      '<text x="' + W / 2 + '" y="' + H / 2 + '" text-anchor="middle" fill="' + text + '" font-size="18">위치 정보가 있는 사진이 없어요</text></svg>'
    )
  }
  const lat0 = stops.reduce((a, s) => a + s.lat!, 0) / stops.length
  const kx = Math.cos((lat0 * Math.PI) / 180)
  const xs = stops.map((s) => s.lon! * kx)
  const ys = stops.map((s) => -s.lat!)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const spanX = Math.max(maxX - minX, 1e-4)
  const spanY = Math.max(maxY - minY, 1e-4)
  const scale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY)
  const ox = (W - spanX * scale) / 2
  const oy = (H - spanY * scale) / 2
  const P = (s: TripStop): [number, number] => [ox + (s.lon! * kx - minX) * scale, oy + (-s.lat! - minY) * scale]
  let out = '<svg class="route-svg" viewBox="0 0 ' + W + " " + H + '" xmlns="http://www.w3.org/2000/svg" font-family="Pretendard, Noto Sans KR, sans-serif">'
  out += '<rect width="' + W + '" height="' + H + '" fill="' + bg + '" rx="14"/>'
  out += '<g stroke="' + (dark ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.05)") + '" stroke-width="1">'
  for (let x = 0; x < W; x += 50) out += '<path d="M' + x + " 0V" + H + '"/>'
  for (let y = 0; y < H; y += 50) out += '<path d="M0 ' + y + "H" + W + '"/>'
  out += "</g>"
  const byDay = new Map<number, TripStop[]>()
  stops.forEach((s) => {
    if (!byDay.has(s.dayIndex)) byDay.set(s.dayIndex, [])
    byDay.get(s.dayIndex)!.push(s)
  })
  for (const [di, list] of byDay) {
    if (list.length < 2) continue
    const d = list.map((s, i) => (i ? "L" : "M") + P(s).map((v) => v.toFixed(1)).join(" ")).join(" ")
    out += '<path d="' + d + '" fill="none" stroke="' + dayColor(di) + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 9" opacity=".95"/>'
  }
  for (const s of stops) {
    const [x, y] = P(s)
    out += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="15" fill="' + dayColor(s.dayIndex) + '" stroke="#fff" stroke-width="3"/>'
    out += '<text x="' + x.toFixed(1) + '" y="' + (y + 5).toFixed(1) + '" text-anchor="middle" font-size="14" font-weight="800" fill="#15181d">' + s.num + "</text>"
    out += '<text x="' + x.toFixed(1) + '" y="' + (y - 22).toFixed(1) + '" text-anchor="middle" font-size="14" font-weight="700" fill="' + text + '" paint-order="stroke" stroke="' + bg + '" stroke-width="4">' + esc(short(s)) + "</text>"
  }
  let lx = 16
  for (const di of byDay.keys()) {
    out += '<circle cx="' + (lx + 7) + '" cy="' + (H - 18) + '" r="7" fill="' + dayColor(di) + '"/><text x="' + (lx + 20) + '" y="' + (H - 13) + '" font-size="13" fill="' + text + '">Day ' + (di + 1) + "</text>"
    lx += 80
  }
  out += "</svg>"
  return out
}

let lastReq = 0
export async function reverseGeocode(lat: number, lon: number): Promise<string> {
  const wait = 1100 - (Date.now() - lastReq)
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  lastReq = Date.now()
  const url =
    "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=" +
    lat.toFixed(6) +
    "&lon=" +
    lon.toFixed(6) +
    "&zoom=16&accept-language=ko"
  const ctl = typeof AbortController !== "undefined" ? new AbortController() : null
  const timer = ctl ? setTimeout(() => ctl.abort(), 12000) : null
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: ctl ? ctl.signal : undefined,
    })
    if (!res.ok) throw new Error("HTTP " + res.status)
    const j = await res.json()
    const a = j.address || {}
    const local =
      a.suburb || a.village || a.neighbourhood || a.quarter || a.hamlet || a.town || a.city_district || a.city || a.county || ""
    const name = j.name || a.tourism || a.beach || a.natural || a.peak || a.attraction || ""
    if (name && local && name !== local) return local + " · " + name
    return name || local || (j.display_name || "").split(",")[0] || ""
  } finally {
    if (timer) clearTimeout(timer)
  }
}

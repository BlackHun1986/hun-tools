import type { PhotoMeta } from "./types"

export function isHeic(file: File): boolean {
  const n = (file.name || "").toLowerCase()
  return /image\/hei[cf]/.test(file.type || "") || /\.(heic|heif)$/.test(n)
}

function parseExifDate(s: unknown): Date | null {
  if (!s) return null
  if (s instanceof Date) return isNaN(s.getTime()) ? null : s
  const m = String(s).match(/(\d{4})[:\-](\d{2})[:\-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/)
  if (!m) return null
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])
  return isNaN(d.getTime()) || +m[1] < 1990 ? null : d
}

function validGps(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lon === "number" &&
    isFinite(lat) &&
    isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180 &&
    !(lat === 0 && lon === 0)
  )
}

interface TiffEntry {
  tag: number
  type: number
  count: number
  valOff: number
}

function parseTiff(v: DataView, t: number, size: number): Record<string, unknown> | null {
  const end = Math.min(v.byteLength, t + size)
  const le = v.getUint16(t) === 0x4949
  const u16 = (o: number) => v.getUint16(o, le)
  const u32 = (o: number) => v.getUint32(o, le)
  if (u16(t + 2) !== 42) return null
  const out: Record<string, unknown> = {}
  const readIfd = (ifdOff: number): TiffEntry[] => {
    const entries: TiffEntry[] = []
    const base = t + ifdOff
    if (base + 2 > end) return entries
    const n = u16(base)
    for (let i = 0; i < n; i++) {
      const e = base + 2 + i * 12
      if (e + 12 > end) break
      entries.push({ tag: u16(e), type: u16(e + 2), count: u32(e + 4), valOff: e + 8 })
    }
    return entries
  }
  const sizes: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 }
  const dataPos = (en: TiffEntry) => {
    const bytes = (sizes[en.type] || 1) * en.count
    return bytes <= 4 ? en.valOff : t + u32(en.valOff)
  }
  const ascii = (en: TiffEntry) => {
    const p = dataPos(en)
    let s = ""
    for (let i = 0; i < en.count && p + i < end; i++) {
      const c = v.getUint8(p + i)
      if (!c) break
      s += String.fromCharCode(c)
    }
    return s
  }
  const rationals = (en: TiffEntry) => {
    const p = dataPos(en)
    const a: number[] = []
    for (let i = 0; i < en.count && p + i * 8 + 8 <= end; i++) {
      const num = en.type === 10 ? v.getInt32(p + i * 8, le) : u32(p + i * 8)
      const den = en.type === 10 ? v.getInt32(p + i * 8 + 4, le) : u32(p + i * 8 + 4)
      a.push(den ? num / den : 0)
    }
    return a
  }
  const ifd0 = readIfd(u32(t + 4))
  let exifIfd: number | null = null
  let gpsIfd: number | null = null
  for (const en of ifd0) {
    if (en.tag === 0x8769) exifIfd = u32(en.valOff)
    else if (en.tag === 0x8825) gpsIfd = u32(en.valOff)
    else if (en.tag === 0x0132) out.ModifyDate = ascii(en)
    else if (en.tag === 0x0112) out.Orientation = u16(en.valOff)
  }
  if (exifIfd != null) {
    for (const en of readIfd(exifIfd)) {
      if (en.tag === 0x9003) out.DateTimeOriginal = ascii(en)
      else if (en.tag === 0x9004) out.CreateDate = ascii(en)
    }
  }
  if (gpsIfd != null) {
    let latRef = "N"
    let lonRef = "E"
    let lat: number[] | null = null
    let lon: number[] | null = null
    for (const en of readIfd(gpsIfd)) {
      if (en.tag === 1) latRef = ascii(en) || "N"
      else if (en.tag === 3) lonRef = ascii(en) || "E"
      else if (en.tag === 2) lat = rationals(en)
      else if (en.tag === 4) lon = rationals(en)
    }
    const dms = (a: number[] | null) => (a && a.length >= 3 ? a[0] + a[1] / 60 + a[2] / 3600 : null)
    const la = dms(lat)
    const lo = dms(lon)
    if (la != null && lo != null) {
      out.latitude = latRef.toUpperCase().startsWith("S") ? -la : la
      out.longitude = lonRef.toUpperCase().startsWith("W") ? -lo : lo
    }
  }
  return out
}

function readJpegExif(buf: ArrayBuffer): Record<string, unknown> | null {
  const v = new DataView(buf)
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null
  let off = 2
  while (off + 4 <= v.byteLength) {
    if (v.getUint8(off) !== 0xff) {
      off++
      continue
    }
    const marker = v.getUint8(off + 1)
    if (marker === 0xda || marker === 0xd9) break
    const len = v.getUint16(off + 2)
    if (marker === 0xe1 && off + 10 <= v.byteLength && v.getUint32(off + 4) === 0x45786966) {
      return parseTiff(v, off + 10, len - 8)
    }
    off += 2 + len
  }
  return null
}

async function builtinRead(file: File): Promise<Record<string, unknown> | null> {
  const head = await file.slice(0, 512 * 1024).arrayBuffer()
  try {
    return readJpegExif(head)
  } catch {
    return null
  }
}

export async function readMeta(file: File): Promise<PhotoMeta> {
  let info: Record<string, unknown> | null = null
  if (typeof window !== "undefined" && window.exifr && typeof window.exifr.parse === "function") {
    try {
      info = await window.exifr.parse(file, {
        gps: true,
        reviveValues: true,
        translateValues: false,
      })
    } catch {
      info = null
    }
  }
  if (!info) info = await builtinRead(file)
  info = info || {}
  const exifDate =
    parseExifDate(info.DateTimeOriginal) ||
    parseExifDate(info.CreateDate) ||
    parseExifDate(info.ModifyDate)
  const hasGps = validGps(info.latitude, info.longitude)
  return {
    date: exifDate || new Date(file.lastModified || Date.now()),
    dateFromExif: !!exifDate,
    lat: hasGps ? (info.latitude as number) : null,
    lon: hasGps ? (info.longitude as number) : null,
  }
}

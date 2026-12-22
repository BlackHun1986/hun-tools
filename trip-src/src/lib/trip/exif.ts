import * as exifrModule from "exifr"
import type { PhotoMeta } from "./types"

// exifr ships ESM/UMD builds; normalize whichever shape the bundler hands us.
const exifrAny = exifrModule as unknown as Record<string, unknown>
const exifr = ((exifrAny.parse ? exifrAny : exifrAny.default) || exifrAny) as {
  parse: (file: Blob | ArrayBuffer, opts?: Record<string, unknown>) => Promise<Record<string, unknown> | undefined>
  gps: (file: Blob | ArrayBuffer) => Promise<{ latitude: number; longitude: number } | undefined>
}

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

function validGps(lat: unknown, lon: unknown): lat is number {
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

/** Convert a raw GPS value to decimal degrees.
 *  Accepts: number, [deg, min, sec], [deg, min], and XMP strings such as
 *  "33,27.512N", "33,27,30.7N", "33 27 30.7 N" or "33.4586". */
function toDecimal(value: unknown): { value: number; ref: string | null } | null {
  if (value == null) return null
  if (typeof value === "number") return isFinite(value) ? { value, ref: null } : null
  if (Array.isArray(value) || ArrayBuffer.isView(value)) {
    const arr = Array.from(value as ArrayLike<unknown>).map((x) => Number(x))
    if (!arr.length || arr.some((x) => !isFinite(x))) return null
    const d = Math.abs(arr[0])
    const m = arr.length > 1 ? arr[1] : 0
    const s = arr.length > 2 ? arr[2] : 0
    const v = d + m / 60 + s / 3600
    return { value: arr[0] < 0 ? -v : v, ref: null }
  }
  if (typeof value === "string") {
    const str = value.trim()
    if (!str) return null
    const refMatch = str.match(/[NSEW]/i)
    const nums = (str.match(/-?\d+(?:\.\d+)?/g) || []).map(Number)
    if (!nums.length || nums.some((x) => !isFinite(x))) return null
    const d = Math.abs(nums[0])
    const m = nums.length > 1 ? nums[1] : 0
    const s = nums.length > 2 ? nums[2] : 0
    const v = d + m / 60 + s / 3600
    return { value: nums[0] < 0 ? -v : v, ref: refMatch ? refMatch[0].toUpperCase() : null }
  }
  return null
}

function applyRef(v: number, ref: unknown, inlineRef: string | null): number {
  const r = (typeof ref === "string" && ref.trim() ? ref.trim() : inlineRef || "").toUpperCase()
  if (r.startsWith("S") || r.startsWith("W")) return -Math.abs(v)
  return v
}

/** Pull GPS from an exifr/builtin output object, handling revived decimals and raw tags. */
function extractGps(info: Record<string, unknown> | null | undefined): { lat: number; lon: number } | null {
  if (!info) return null
  if (validGps(info.latitude, info.longitude)) {
    return { lat: info.latitude as number, lon: info.longitude as number }
  }
  const latRaw = toDecimal(info.GPSLatitude ?? info.latitude)
  const lonRaw = toDecimal(info.GPSLongitude ?? info.longitude)
  if (!latRaw || !lonRaw) return null
  const lat = applyRef(latRaw.value, info.GPSLatitudeRef, latRaw.ref)
  const lon = applyRef(lonRaw.value, info.GPSLongitudeRef, lonRaw.ref)
  return validGps(lat, lon) ? { lat, lon } : null
}

function extractDate(info: Record<string, unknown> | null | undefined): Date | null {
  if (!info) return null
  return (
    parseExifDate(info.DateTimeOriginal) ||
    parseExifDate(info.CreateDate) ||
    parseExifDate(info.DateTimeDigitized) ||
    parseExifDate(info.ModifyDate) ||
    parseExifDate(info.DateCreated)
  )
}

function hasExifInfo(info: Record<string, unknown> | null | undefined): boolean {
  if (!info) return false
  return !!(info.Make || info.Model || extractDate(info) || info.Orientation || extractGps(info))
}

interface TiffEntry {
  tag: number
  type: number
  count: number
  valOff: number
}

function parseTiff(v: DataView, t: number, size: number): Record<string, unknown> | null {
  const end = Math.min(v.byteLength, t + size)
  if (t + 8 > end) return null
  const bom = v.getUint16(t)
  if (bom !== 0x4949 && bom !== 0x4d4d) return null
  const le = bom === 0x4949
  const u16 = (o: number) => v.getUint16(o, le)
  const u32 = (o: number) => v.getUint32(o, le)
  if (u16(t + 2) !== 42) return null
  const out: Record<string, unknown> = {}
  const readIfd = (ifdOff: number): TiffEntry[] => {
    const entries: TiffEntry[] = []
    const base = t + ifdOff
    if (!ifdOff || base + 2 > end) return entries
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
    return s.trim()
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
    else if (en.tag === 0x0112) out.Orientation = en.type === 3 ? u16(en.valOff) : u32(en.valOff)
    else if (en.tag === 0x010f) out.Make = ascii(en)
    else if (en.tag === 0x0110) out.Model = ascii(en)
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
    const dms = (a: number[] | null) => (a && a.length >= 2 ? a[0] + a[1] / 60 + (a[2] || 0) / 3600 : null)
    const la = dms(lat)
    const lo = dms(lon)
    if (la != null && lo != null) {
      out.latitude = latRef.toUpperCase().startsWith("S") ? -la : la
      out.longitude = lonRef.toUpperCase().startsWith("W") ? -lo : lo
    }
  }
  return out
}

/** Scan JPEG markers for an APP1 "Exif\0\0" segment (tolerates 0xFF fill bytes). */
function readJpegExif(buf: ArrayBuffer): Record<string, unknown> | null {
  const v = new DataView(buf)
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null
  let off = 2
  let best: Record<string, unknown> | null = null
  while (off + 4 <= v.byteLength) {
    if (v.getUint8(off) !== 0xff) {
      off++
      continue
    }
    // Skip repeated 0xFF fill bytes before the marker code.
    while (off < v.byteLength && v.getUint8(off) === 0xff) off++
    if (off >= v.byteLength) break
    const marker = v.getUint8(off)
    off += 1
    if (marker === 0xda || marker === 0xd9) break // SOS / EOI: image data starts
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue // no length
    if (off + 2 > v.byteLength) break
    const len = v.getUint16(off)
    if (len < 2) break
    if (marker === 0xe1 && off + 8 <= v.byteLength) {
      if (v.getUint32(off + 2) === 0x45786966 && off + 8 <= v.byteLength && v.getUint16(off + 6) === 0x0000) {
        try {
          const parsed = parseTiff(v, off + 8, len - 8)
          if (parsed) {
            if (extractGps(parsed)) return parsed
            best = best ? { ...(parsed as Record<string, unknown>), ...(best as Record<string, unknown>) } : parsed
          }
        } catch {
          /* ignore malformed segment */
        }
      }
    }
    off += len
  }
  return best
}

/** XMP fallback: look for exif:GPSLatitude / GPSLongitude attributes or elements in the file head. */
function readXmpGps(buf: ArrayBuffer): { lat: number; lon: number } | null {
  let text = ""
  try {
    text = new TextDecoder("utf-8", { fatal: false }).decode(buf)
  } catch {
    return null
  }
  if (!text.includes("GPSLatitude")) return null
  const pick = (name: string) => {
    const attr = text.match(new RegExp("(?:exif:)?" + name + '\\s*=\\s*"([^"]+)"'))
    if (attr) return attr[1]
    const elem = text.match(new RegExp("<(?:exif:)?" + name + "[^>]*>([^<]+)<"))
    return elem ? elem[1] : null
  }
  const latStr = pick("GPSLatitude")
  const lonStr = pick("GPSLongitude")
  if (!latStr || !lonStr) return null
  const la = toDecimal(latStr)
  const lo = toDecimal(lonStr)
  if (!la || !lo) return null
  const lat = applyRef(la.value, null, la.ref)
  const lon = applyRef(lo.value, null, lo.ref)
  return validGps(lat, lon) ? { lat, lon } : null
}

async function builtinRead(file: File): Promise<Record<string, unknown> | null> {
  const size = Math.min(file.size, 2 * 1024 * 1024)
  const head = await file.slice(0, size).arrayBuffer()
  const out: Record<string, unknown> = {}
  try {
    const jpeg = readJpegExif(head)
    if (jpeg) Object.assign(out, jpeg)
  } catch {
    /* ignore */
  }
  if (!extractGps(out)) {
    const xmp = readXmpGps(head)
    if (xmp) {
      out.latitude = xmp.lat
      out.longitude = xmp.lon
    }
  }
  return Object.keys(out).length ? out : null
}

type ExifrOpts = Record<string, unknown>

async function safeParse(file: File, opts: ExifrOpts): Promise<Record<string, unknown> | null> {
  try {
    if (typeof exifr.parse !== "function") return null
    const r = await exifr.parse(file, opts)
    return r && typeof r === "object" ? (r as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Multi-pass metadata reader: robust against Samsung/iPhone layouts, large XMP
 *  headers, fill bytes, raw DMS/XMP GPS formats, and falls back to a built-in parser. */
export async function readMeta(file: File): Promise<PhotoMeta> {
  let gps: { lat: number; lon: number } | null = null
  let exifDate: Date | null = null
  let hasAnyExif = false

  const absorb = (info: Record<string, unknown> | null | undefined) => {
    if (!info) return
    if (!gps) gps = extractGps(info)
    if (!exifDate) exifDate = extractDate(info)
    if (!hasAnyExif) hasAnyExif = hasExifInfo(info)
  }

  // Pass 1: standard parse (first chunks, GPS + XMP)
  absorb(await safeParse(file, { gps: true, xmp: true, reviveValues: true, mergeOutput: true }))

  // Pass 2: dedicated GPS reader
  if (!gps) {
    try {
      if (typeof exifr.gps === "function") {
        const g = await exifr.gps(file)
        if (g && validGps(g.latitude, g.longitude)) gps = { lat: g.latitude, lon: g.longitude }
      }
    } catch {
      /* ignore */
    }
  }

  // Pass 3: whole-file read (chunked: false) — finds GPS past 64KB headers / in HEIC containers
  if (!gps || !exifDate) {
    absorb(
      await safeParse(file, { gps: true, xmp: true, tiff: true, exif: true, chunked: false, reviveValues: true, mergeOutput: true })
    )
  }

  // Pass 3b: untranslated keys (raw GPSLatitude / GPSLongitude + refs), whole file
  if (!gps) {
    absorb(
      await safeParse(file, {
        gps: true,
        xmp: true,
        chunked: false,
        reviveValues: false,
        translateKeys: false,
        translateValues: false,
        mergeOutput: true,
      })
    )
  }

  // Pass 4: built-in JPEG/XMP parser — always runs if GPS is still missing
  if (!gps || !exifDate) {
    absorb(await builtinRead(file))
  }

  const g = gps as { lat: number; lon: number } | null
  const d = exifDate as Date | null
  return {
    date: d || new Date(file.lastModified || Date.now()),
    dateFromExif: !!d,
    lat: g ? g.lat : null,
    lon: g ? g.lon : null,
    hasAnyExif,
  }
}

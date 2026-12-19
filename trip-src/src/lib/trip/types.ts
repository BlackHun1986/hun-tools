export type PhotoStatus = "keep" | "best" | "exclude"
export type TabId = "timeline" | "map" | "cull" | "album"
export type CullFilter = "all" | "best" | "keep" | "dup" | "blur" | "exclude"
export type AlbumMode = "keep" | "best"

export interface PhotoAnalysis {
  sharp: number
  sig: Float32Array
  mean: number
  darkRatio: number
  brightRatio: number
}

export interface PhotoMeta {
  date: Date
  dateFromExif: boolean
  lat: number | null
  lon: number | null
}

export interface TripStop {
  id: number
  num: number | null
  key: string
  dayIndex: number
  photos: TripPhoto[]
  lat: number | null
  lon: number | null
  n: number
  name: string
  memo: string
  autoName: string
  start: Date
  end: Date
}

export interface TripDay {
  key: string
  index: number
  date: Date
  photos: TripPhoto[]
  stops: TripStop[]
}

export interface TripPhoto {
  id: string
  order: number
  file: File
  name: string
  size: number
  lastModified: number
  date: Date
  time: number
  dateFromExif: boolean
  lat: number | null
  lon: number | null
  thumb: string | null
  fullUrl?: string | null
  fullAt?: number
  width?: number
  height?: number
  status: PhotoStatus
  analysis: PhotoAnalysis | null
  analysisFailed?: boolean
  sharp?: number | null
  blurry?: boolean
  exposure?: "dark" | "bright" | null
  dupGroup?: number | null
  dupRecommended?: boolean
  sample: boolean
  heic: boolean
  decodedFail: boolean
  dayIndex: number
  stop?: TripStop
}

export interface DuplicateGroup {
  id: number
  photos: TripPhoto[]
  best: TripPhoto
}

export interface StopMeta {
  name?: string
  memo?: string
  auto?: string
}

export interface TripData {
  days: TripDay[]
  stops: TripStop[]
  distanceKm: number
  dayDist: number[]
  sorted: TripPhoto[]
}

declare global {
  interface Window {
    exifr?: {
      parse: (file: File | Blob, opts?: Record<string, unknown>) => Promise<Record<string, unknown> | null>
    }
    L?: any
    JSZip?: any
    __triplog?: {
      state: Record<string, unknown>
      APP_VERSION: number
    }
  }
}

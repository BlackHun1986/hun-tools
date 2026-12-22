import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  BookOpenIcon,
  CalendarIcon,
  FolderOpenIcon,
  FolderOpenDotIcon,
  HomeIcon,
  ImageIcon,
  ImagePlusIcon,
  LayersIcon,
  LockIcon,
  MapIcon,
  MapPinOffIcon,
  MoonIcon,
  PlayIcon,
  RotateCcwIcon,
  SparklesIcon,
  StarIcon,
  SunIcon,
  Trash2Icon,
  UploadIcon,
  WandSparklesIcon,
  DownloadIcon,
  Share2Icon,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

import { AlbumView } from "@/components/trip/AlbumView"
import { LightboxDialog } from "@/components/trip/LightboxDialog"
import { MapPanel } from "@/components/trip/MapPanel"
import { PhotoCard } from "@/components/trip/PhotoCard"
import { QuickCullDialog } from "@/components/trip/QuickCullDialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { Toaster } from "@/components/ui/sonner"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { TooltipProvider } from "@/components/ui/tooltip"
import { analyzeAll, classify, decodeFile, makeThumb } from "@/lib/trip/analyzer"
import { isHeic, readMeta } from "@/lib/trip/exif"
import { takePendingShares } from "@/lib/trip/shareTarget"
import { buildTrip, dayColor, fmtDateKo, fmtTime, reverseGeocode } from "@/lib/trip/map"
import { makeSampleTrip } from "@/lib/trip/samples"
import type {
  AlbumMode,
  CullFilter,
  DuplicateGroup,
  PhotoMeta,
  PhotoStatus,
  StopMeta,
  TabId,
  TripPhoto,
} from "@/lib/trip/types"

const APP_VERSION = 4

function isImageFile(f: File) {
  return (f.type && f.type.startsWith("image/")) || /\.(jpe?g|png|gif|webp|heic|heif|bmp|avif|tif|tiff)$/i.test(f.name || "")
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

function isStandaloneDisplay() {
  if (typeof window === "undefined") return false
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
    window.matchMedia?.("(display-mode: minimal-ui)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

const RAW_PICK_CAPTION =
  "안드로이드 기본 사진 선택기는 위치(GPS) 정보를 빼고 전달할 수 있어요. '원본 파일로 선택'을 눌러 파일 · 내 파일에서 고르면 GPS가 그대로 들어와요."

function sensLabel(v: number) {
  return v < 30 ? "약하게" : v < 70 ? "보통" : "강하게"
}

const CULL_FILTERS: [CullFilter, string][] = [
  ["all", "전체"],
  ["best", "베스트 ★"],
  ["keep", "보관"],
  ["dup", "중복 그룹"],
  ["blur", "흔들림 의심"],
  ["exclude", "제외됨"],
]

const NAV_ITEMS: { id: TabId; label: string; Icon: typeof CalendarIcon }[] = [
  { id: "timeline", label: "타임라인", Icon: CalendarIcon },
  { id: "map", label: "지도", Icon: MapIcon },
  { id: "cull", label: "선별", Icon: StarIcon },
  { id: "album", label: "앨범·공유", Icon: BookOpenIcon },
]

export function App() {
  const [photos, setPhotos] = useState<TripPhoto[]>([])
  const [version, setVersion] = useState(0)
  const [tab, setTab] = useState<TabId>("timeline")
  const [dayFilter, setDayFilter] = useState<"all" | number>("all")
  const [cullFilter, setCullFilter] = useState<CullFilter>("all")
  const [hideExcluded, setHideExcluded] = useState(false)
  const [blurSens, setBlurSens] = useState(50)
  const [dupSens, setDupSens] = useState(50)
  const [groups, setGroups] = useState<DuplicateGroup[]>([])
  const [title, setTitle] = useState("")
  const [summary, setSummary] = useState("")
  const [titleEdited, setTitleEdited] = useState(false)
  const [stopNames, setStopNames] = useState<Record<string, StopMeta>>({})
  const [dayNotes, setDayNotes] = useState<Record<string, string>>({})
  const [albumMode, setAlbumMode] = useState<AlbumMode>("keep")
  const [analyzed, setAnalyzed] = useState(false)
  const [loadProgress, setLoadProgress] = useState<{ msg: string; pct: number } | null>(null)
  const [analyzeProgress, setAnalyzeProgress] = useState<{ msg: string; pct: number } | null>(null)
  const [geoBusy, setGeoBusy] = useState(false)
  const [geoProgress, setGeoProgress] = useState("")
  const [dragging, setDragging] = useState(false)
  const [dark, setDark] = useState(false)

  // Overlays
  const [lightbox, setLightbox] = useState<{ open: boolean; id: string | null; list: string[] }>({
    open: false,
    id: null,
    list: [],
  })
  const [quick, setQuick] = useState<{ open: boolean; ids: string[]; index: number }>({
    open: false,
    ids: [],
    index: 0,
  })

  const photosRef = useRef<TripPhoto[]>([])
  photosRef.current = photos
  const orderRef = useRef(0)
  const analyzingRef = useRef(false)
  const rerunRef = useRef(false)
  const fileInRef = useRef<HTMLInputElement | null>(null)
  const dirInRef = useRef<HTMLInputElement | null>(null)
  const rawInRef = useRef<HTMLInputElement | null>(null)
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null)
  const [standalone, setStandalone] = useState(false)
  const shareBusyRef = useRef(false)

  const trip = useMemo(() => {
    if (!photos.length) return null
    return buildTrip(photos, stopNames)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photos, stopNames, version])

  // Auto title if not user-edited
  useEffect(() => {
    if (!trip || titleEdited) return
    setTitle(trip.days.length ? (trip.days.length > 1 ? trip.days.length + "일간의 여행" : "하루 여행") : "")
  }, [trip, titleEdited])

  // Reclassify whenever sensitivity changes after analysis
  useEffect(() => {
    if (!analyzed || !photosRef.current.length) return
    const r = classify(photosRef.current, blurSens, dupSens)
    setGroups(r.groups)
    setVersion((v) => v + 1)
  }, [blurSens, dupSens, analyzed])

  // Theme sync
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark)
  }, [dark])

  // Expose read-only state for verification
  useEffect(() => {
    window.__triplog = {
      APP_VERSION,
      state: { photos, trip, groups, analyzed, tab, dayFilter, cullFilter, title },
    }
  }, [photos, trip, groups, analyzed, tab, dayFilter, cullFilter, title])

  // Full URL manager
  const trimFullUrls = useCallback(
    (keepIds: Set<string>) => {
      const withUrl = photosRef.current
        .filter((p) => p.fullUrl)
        .sort((a, b) => (b.fullAt || 0) - (a.fullAt || 0))
      let n = 0
      for (const p of withUrl) {
        if (keepIds.has(p.id)) continue
        if (++n > 2) {
          URL.revokeObjectURL(p.fullUrl!)
          p.fullUrl = null
        }
      }
    },
    []
  )

  const fullSrc = useCallback(
    (p: TripPhoto | null): string => {
      if (!p) return ""
      if (p.decodedFail && p.thumb) return p.thumb
      if (!p.fullUrl) {
        p.fullUrl = URL.createObjectURL(p.file)
      }
      p.fullAt = Date.now()
      const keep = new Set<string>([p.id])
      if (lightbox.open && lightbox.id) keep.add(lightbox.id)
      if (quick.open && quick.ids[quick.index]) keep.add(quick.ids[quick.index])
      trimFullUrls(keep)
      return p.fullUrl
    },
    [lightbox.open, lightbox.id, quick.open, quick.ids, quick.index, trimFullUrls]
  )

  const runAnalysis = useCallback(async (targetPhotos: TripPhoto[], bSens: number, dSens: number) => {
    if (analyzingRef.current) {
      rerunRef.current = true
      return
    }
    analyzingRef.current = true
    const todo = targetPhotos.filter((p) => !p.analysis && !p.analysisFailed)
    if (todo.length) {
      setAnalyzeProgress({ msg: "흔들림·중복 분석 중…", pct: 0 })
      await analyzeAll(
        todo,
        async (p) => {
          if (p.thumb) {
            const img = await new Promise<HTMLImageElement | null>((res) => {
              const i = new Image()
              i.onload = () => res(i)
              i.onerror = () => res(null)
              i.src = p.thumb!
            })
            if (img) return { source: img, width: img.naturalWidth, height: img.naturalHeight, release() {} }
          }
          return decodeFile(p.file)
        },
        (d, n) => {
          setAnalyzeProgress({
            msg: "흔들림·중복 분석 중… (" + d + "/" + n + ")",
            pct: Math.round((d / n) * 100),
          })
        }
      )
    }
    setAnalyzeProgress(null)
    analyzingRef.current = false
    const r = classify(photosRef.current, bSens, dSens)
    setGroups(r.groups)
    setAnalyzed(true)
    setVersion((v) => v + 1)
    if (rerunRef.current) {
      rerunRef.current = false
      if (photosRef.current.some((p) => !p.analysis && !p.analysisFailed)) {
        runAnalysis(photosRef.current, bSens, dSens)
      }
    }
  }, [])

  const addFiles = useCallback(
    async (fileList: FileList | File[] | null, opts: { metaList?: PhotoMeta[]; sample?: boolean } = {}) => {
      const all = Array.from(fileList || [])
      const files = all.filter(isImageFile)
      const skipped = all.length - files.length
      if (!files.length) {
        toast(skipped ? "사진 파일이 아니어서 " + skipped + "개 파일을 건너뛰었어요." : "사진 파일을 찾지 못했어요.")
        return
      }
      if (skipped) toast("사진이 아닌 파일 " + skipped + "개는 건너뛰었어요.")
      setLoadProgress({ msg: "사진을 읽는 중…", pct: 0 })
      let failed = 0
      let gpsRestored = 0
      const added: TripPhoto[] = []
      const existing = photosRef.current.slice()

      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        setLoadProgress({
          msg: "사진을 읽는 중… (" + (i + 1) + "/" + files.length + ")",
          pct: Math.round(((i + 1) / files.length) * 100),
        })
        const dup = existing.some(
          (p) => p.name === file.name && p.size === file.size && p.lastModified === file.lastModified
        )
        if (dup) {
          // Same file re-selected: if it was imported without GPS but this copy has GPS, restore it.
          const prev = existing.find(
            (p) => p.name === file.name && p.size === file.size && p.lastModified === file.lastModified
          )
          if (prev && !prev.sample && prev.lat == null && !opts.metaList) {
            const m = await readMeta(file)
            if (m.lat != null && m.lon != null) {
              prev.lat = m.lat
              prev.lon = m.lon
              gpsRestored++
            }
          }
          continue
        }
        const meta = opts.metaList ? opts.metaList[i] : await readMeta(file)
        // Re-selecting the original file (GPS intact) of a photo that was imported without GPS:
        // fill in the location on the existing photo instead of adding a duplicate.
        if (meta.lat != null && meta.lon != null && !opts.sample) {
          const same = existing.find(
            (p) =>
              !p.sample &&
              p.lat == null &&
              p.name === file.name &&
              ((meta.dateFromExif && p.dateFromExif && p.time === meta.date.getTime()) || p.size !== file.size)
          )
          if (same) {
            same.lat = meta.lat
            same.lon = meta.lon
            gpsRestored++
            if (i % 4 === 3) setPhotos(existing.slice())
            continue
          }
        }
        const p: TripPhoto = {
          id: "p" + ++orderRef.current,
          order: orderRef.current,
          file,
          name: file.name,
          size: file.size,
          lastModified: file.lastModified,
          date: meta.date,
          time: meta.date.getTime(),
          dateFromExif: meta.dateFromExif,
          lat: meta.lat,
          lon: meta.lon,
          thumb: null,
          status: "keep",
          analysis: null,
          sample: !!opts.sample,
          heic: isHeic(file),
          decodedFail: false,
          dayIndex: 0,
        }
        const dec = await decodeFile(file)
        if (dec) {
          p.width = dec.width
          p.height = dec.height
          try {
            p.thumb = await makeThumb(dec.source, dec.width, dec.height, 420)
          } catch {
            p.thumb = null
          }
          dec.release()
        } else {
          p.decodedFail = true
          failed++
        }
        added.push(p)
        existing.push(p)
        if (i % 4 === 3) {
          setPhotos(existing.slice())
        }
        await new Promise((r) => setTimeout(r, 0))
      }

      setLoadProgress(null)
      if (gpsRestored) {
        photosRef.current = existing
        setPhotos(existing.slice())
        setVersion((v) => v + 1)
        toast.success(gpsRestored + "장의 위치(GPS) 정보를 원본 파일에서 다시 가져왔어요.")
      }
      if (!added.length) return
      photosRef.current = existing
      setPhotos(existing)
      setAnalyzed(false)
      if (failed) {
        toast(failed + "장은 미리보기를 만들 수 없어요. 정보만 정리하고 원본은 그대로 내보내요.")
      }
      runAnalysis(existing, blurSens, dupSens)
    },
    [blurSens, dupSens, runAnalysis]
  )

  const clearAll = useCallback((silent = false) => {
    for (const p of photosRef.current) {
      if (p.thumb) URL.revokeObjectURL(p.thumb)
      if (p.fullUrl) URL.revokeObjectURL(p.fullUrl)
    }
    photosRef.current = []
    setPhotos([])
    setGroups([])
    setAnalyzed(false)
    setStopNames({})
    setDayNotes({})
    setDayFilter("all")
    setCullFilter("all")
    setLightbox({ open: false, id: null, list: [] })
    setQuick({ open: false, ids: [], index: 0 })
    if (!silent) {
      setTitle("")
      setSummary("")
      setTitleEdited(false)
    }
  }, [])

  // Web Share Target intake: pick up photos shared from the gallery (saved by sw.js in IndexedDB)
  const addFilesRef = useRef(addFiles)
  addFilesRef.current = addFiles
  useEffect(() => {
    const checkShared = async () => {
      if (shareBusyRef.current) return
      shareBusyRef.current = true
      try {
        const params = new URLSearchParams(window.location.search)
        const sharedFlag = params.get("shared")
        if (sharedFlag !== null) {
          params.delete("shared")
          const qs = params.toString()
          window.history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash)
        }
        let files: File[] = []
        try {
          files = await takePendingShares()
        } catch {
          files = []
        }
        if (files.length) {
          const images = files.filter(isImageFile)
          if (images.length) {
            toast.success("갤러리에서 공유된 사진 " + images.length + "장을 불러왔어요!")
            await addFilesRef.current(images)
          } else {
            toast("공유된 항목에서 사진 파일을 찾지 못했어요.")
          }
        } else if (sharedFlag === "error") {
          toast.error("공유된 사진을 받지 못했어요. 다시 공유해 주세요.")
        } else if (sharedFlag === "0") {
          toast("공유된 사진이 없어요.")
        }
      } finally {
        shareBusyRef.current = false
      }
    }
    checkShared()
    const onFocus = () => checkShared()
    const onVis = () => {
      if (document.visibilityState === "visible") checkShared()
    }
    window.addEventListener("focus", onFocus)
    document.addEventListener("visibilitychange", onVis)
    return () => {
      window.removeEventListener("focus", onFocus)
      document.removeEventListener("visibilitychange", onVis)
    }
  }, [])

  const loadSample = useCallback(async () => {
    if (photosRef.current.length && !confirm("지금 사진을 비우고 샘플 여행을 불러올까요?")) return
    clearAll(true)
    setLoadProgress({ msg: "샘플 여행 사진을 만드는 중…", pct: 0 })
    const samples = await makeSampleTrip((d, n) => {
      setLoadProgress({
        msg: "샘플 여행 사진을 만드는 중… (" + d + "/" + n + ")",
        pct: Math.round((d / n) * 50),
      })
    })
    setTitle("제주 2박 3일 여행")
    setSummary("성산일출봉 일출부터 협재 노을까지")
    setTitleEdited(true)
    await addFiles(
      samples.map((s) => s.file),
      { metaList: samples.map((s) => s.meta), sample: true }
    )
  }, [addFiles, clearAll])

  // PWA install prompt
  useEffect(() => {
    setStandalone(isStandaloneDisplay())
    const onBip = (e: Event) => {
      e.preventDefault()
      setInstallEvt(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setInstallEvt(null)
      setStandalone(true)
      toast.success("트립로그를 설치했어요. 이제 갤러리에서 '공유 → 트립로그'를 쓸 수 있어요.")
    }
    window.addEventListener("beforeinstallprompt", onBip)
    window.addEventListener("appinstalled", onInstalled)
    return () => {
      window.removeEventListener("beforeinstallprompt", onBip)
      window.removeEventListener("appinstalled", onInstalled)
    }
  }, [])

  const installApp = useCallback(async () => {
    if (!installEvt) return
    try {
      await installEvt.prompt()
      const choice = await installEvt.userChoice
      if (choice.outcome === "accepted") setInstallEvt(null)
    } catch {
      /* ignore */
    }
  }, [installEvt])

  // Global drag-and-drop
  useEffect(() => {
    let depth = 0
    const onEnter = (e: DragEvent) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) return
      depth++
      setDragging(true)
    }
    const onOver = (e: DragEvent) => e.preventDefault()
    const onLeave = () => {
      depth = Math.max(0, depth - 1)
      if (!depth) setDragging(false)
    }
    const onDrop = async (e: DragEvent) => {
      e.preventDefault()
      depth = 0
      setDragging(false)
      const dt = e.dataTransfer
      if (!dt) return
      const files: File[] = []
      const items = dt.items ? Array.from(dt.items) : []
      const entries = items
        .map((it: any) => it.webkitGetAsEntry && it.webkitGetAsEntry())
        .filter(Boolean)
      if (entries.some((en: any) => en.isDirectory)) {
        const readAll = (reader: any) =>
          new Promise<any[]>((res) => {
            const all: any[] = []
            const step = () =>
              reader.readEntries(
                (es: any[]) => {
                  if (!es.length) res(all)
                  else {
                    all.push(...es)
                    step()
                  }
                },
                () => res(all)
              )
            step()
          })
        const walk = async (en: any) => {
          if (en.isFile) {
            const f = await new Promise<File | null>((res) => en.file(res, () => res(null)))
            if (f) files.push(f)
          } else if (en.isDirectory) {
            for (const c of await readAll(en.createReader())) await walk(c)
          }
        }
        for (const en of entries) await walk(en)
      } else {
        files.push(...Array.from(dt.files || []))
      }
      if (files.length) addFiles(files)
    }
    window.addEventListener("dragenter", onEnter)
    window.addEventListener("dragover", onOver)
    window.addEventListener("dragleave", onLeave)
    window.addEventListener("drop", onDrop)
    return () => {
      window.removeEventListener("dragenter", onEnter)
      window.removeEventListener("dragover", onOver)
      window.removeEventListener("dragleave", onLeave)
      window.removeEventListener("drop", onDrop)
    }
  }, [addFiles])

  // Keyboard 1-4 tab switching
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!photos.length || lightbox.open || quick.open) return
      const tag = (document.activeElement?.tagName || "").toUpperCase()
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return
      if (["1", "2", "3", "4"].includes(e.key)) {
        setTab(NAV_ITEMS[Number(e.key) - 1].id)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [photos.length, lightbox.open, quick.open])

  // Cleanup blob URLs on pagehide
  useEffect(() => {
    const onHide = () => {
      for (const p of photosRef.current) {
        if (p.thumb) URL.revokeObjectURL(p.thumb)
        if (p.fullUrl) URL.revokeObjectURL(p.fullUrl)
      }
    }
    window.addEventListener("pagehide", onHide)
    return () => window.removeEventListener("pagehide", onHide)
  }, [])

  const setPhotoStatus = useCallback((p: TripPhoto, st: PhotoStatus) => {
    p.status = st
    setVersion((v) => v + 1)
  }, [])

  const handleStopChange = useCallback((key: string, field: "name" | "memo", value: string) => {
    setStopNames((prev) => ({
      ...prev,
      [key]: { ...prev[key], [field]: value },
    }))
  }, [])

  const handleGeocode = useCallback(async () => {
    if (!trip) return
    const stops = trip.stops.filter((s) => s.lat != null && s.lon != null)
    if (!stops.length) {
      toast("위치 정보가 있는 장소가 없어요.")
      return
    }
    setGeoBusy(true)
    let ok = 0
    let fail = 0
    const cache = new Map<string, string>()
    const updates: Record<string, string> = {}
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i]
      setGeoProgress("찾는 중… (" + (i + 1) + "/" + stops.length + ")")
      try {
        const ck = s.lat!.toFixed(3) + "," + s.lon!.toFixed(3)
        let name = cache.get(ck)
        if (name == null) {
          name = await reverseGeocode(s.lat!, s.lon!)
          cache.set(ck, name)
        }
        if (name) {
          updates[s.key] = name
          ok++
        }
      } catch {
        fail++
        if (fail >= 3) break
      }
    }
    setStopNames((prev) => {
      const next = { ...prev }
      for (const [k, auto] of Object.entries(updates)) {
        next[k] = { ...next[k], auto }
      }
      return next
    })
    setGeoBusy(false)
    setGeoProgress("")
    if (ok) toast.success(ok + "곳의 장소명을 채웠어요. 눌러서 고칠 수 있어요.")
    else toast.error("장소명을 가져오지 못했어요. 인터넷 연결을 확인하거나 직접 입력해 주세요.")
  }, [trip])

  // Cull list
  const cullList = useMemo(() => {
    if (!trip) return []
    const sorted = trip.sorted
    switch (cullFilter) {
      case "best":
        return sorted.filter((p) => p.status === "best")
      case "keep":
        return sorted.filter((p) => p.status === "keep")
      case "dup":
        return sorted
          .filter((p) => p.dupGroup)
          .slice()
          .sort((a, b) => (a.dupGroup || 0) - (b.dupGroup || 0) || a.time - b.time)
      case "blur":
        return sorted.filter((p) => p.blurry)
      case "exclude":
        return sorted.filter((p) => p.status === "exclude")
      default:
        return sorted
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip, cullFilter, version])

  const openLightbox = useCallback(
    (id: string, list?: string[]) => {
      const ids = list && list.length ? list : trip ? trip.sorted.map((p) => p.id) : []
      setLightbox({ open: true, id, list: ids })
    },
    [trip]
  )

  const openQuick = useCallback(() => {
    if (!trip) return
    const list = cullList.length ? cullList : trip.sorted
    if (!list.length) return
    setQuick({ open: true, ids: list.map((p) => p.id), index: 0 })
  }, [cullList, trip])

  const lightboxPhoto = lightbox.id ? photos.find((p) => p.id === lightbox.id) || null : null
  const quickPhoto = quick.open && quick.ids[quick.index] ? photos.find((p) => p.id === quick.ids[quick.index]) || null : null

  const bestCount = photos.filter((p) => p.status === "best").length
  const exclCount = photos.filter((p) => p.status === "exclude").length
  const keepCount = photos.filter((p) => p.status === "keep").length
  const dupCount = photos.filter((p) => p.dupGroup).length
  const blurCount = photos.filter((p) => p.blurry).length
  const noGpsCount = photos.filter((p) => p.lat == null).length
  const realPhotos = photos.filter((p) => !p.sample)
  const showGpsAlert = realPhotos.length > 0 && realPhotos.every((p) => p.lat == null)

  const cullCounts: Record<CullFilter, number> = {
    all: photos.length,
    best: bestCount,
    keep: keepCount,
    dup: dupCount,
    blur: blurCount,
    exclude: exclCount,
  }

  return (
    <TooltipProvider>
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        {/* Sticky Editorial Header */}
        <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 sm:px-6">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Hun's Games & Tools 홈"
              render={<a href="../" title="Hun's Games & Tools로" />}
              nativeButton={false}
            >
              <HomeIcon />
            </Button>

            <div className="flex min-w-0 items-baseline gap-2">
              <h1 className="truncate font-heading text-lg font-bold tracking-tight">트립로그</h1>
              <span className="hidden text-xs text-muted-foreground sm:inline">여행 사진 정리</span>
            </div>

            <div className="flex-1" />

            <Badge variant="secondary" className="hidden sm:inline-flex">
              <LockIcon data-icon="inline-start" />
              기기 안에서만 처리
            </Badge>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={dark ? "밝은 화면으로 전환" : "어두운 화면으로 전환"}
              onClick={() => setDark((d) => !d)}
            >
              {dark ? <SunIcon /> : <MoonIcon />}
            </Button>

            {photos.length > 0 && (
              <>
                <Button
                  id="btnAdd"
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => fileInRef.current?.click()}
                >
                  <ImagePlusIcon data-icon="inline-start" />
                  <span className="hidden sm:inline">사진 추가</span>
                  <span className="sm:hidden">추가</span>
                </Button>
                <Button
                  id="btnAddRaw"
                  type="button"
                  size="sm"
                  variant="ghost"
                  title="원본 파일로 추가 (GPS 유지)"
                  onClick={() => rawInRef.current?.click()}
                >
                  <FolderOpenDotIcon data-icon="inline-start" />
                  <span className="hidden sm:inline">원본 파일로 추가 (GPS 유지)</span>
                  <span className="sm:hidden">원본</span>
                </Button>
                <Button
                  id="btnReset"
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    if (confirm("모든 사진과 정리 내용을 비울까요?")) clearAll(false)
                  }}
                >
                  <Trash2Icon data-icon="inline-start" />
                  <span className="hidden sm:inline">비우기</span>
                </Button>
              </>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-3 py-5 pb-24 sm:px-6 md:pb-10">
          {loadProgress && (
            <Card size="sm">
              <CardContent>
                <Progress value={loadProgress.pct}>
                  <ProgressLabel>{loadProgress.msg}</ProgressLabel>
                  <ProgressValue />
                </Progress>
              </CardContent>
            </Card>
          )}

          {photos.length === 0 ? (
            /* Welcome View */
            <section id="welcome" className="mx-auto flex w-full max-w-4xl flex-col gap-8 py-4 sm:py-10">
              <div className="flex flex-col items-center gap-3 text-center">
                <Badge variant="outline" className="tracking-widest uppercase">
                  Travel Photo Organizer
                </Badge>
                <h2 className="font-heading text-3xl font-bold tracking-tight text-balance sm:text-5xl sm:leading-[1.15]">
                  여행 사진을 넣으면
                  <br />
                  날짜·지도별로 알아서 정리해요
                </h2>
                <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                  흔들린 사진과 비슷한 연속 사진을 골라내고, 베스트 컷으로 여행 앨범을 만들어요.
                  <br className="hidden sm:inline" /> 모든 처리는 이 기기 안에서만 하고, 사진은 서버로 올라가지 않아요.
                </p>
              </div>

              <Card
                id="drop"
                onClick={(e) => {
                  if (!(e.target as HTMLElement).closest("button")) fileInRef.current?.click()
                }}
                className={cn(
                  "cursor-pointer border-2 border-dashed transition-colors hover:border-primary/50",
                  dragging && "border-primary bg-accent/50"
                )}
              >
                <CardContent className="py-6 sm:py-10">
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <UploadIcon />
                      </EmptyMedia>
                      <EmptyTitle className="text-base">사진을 여기에 끌어다 놓으세요</EmptyTitle>
                      <EmptyDescription>
                        <span className="inline-block">JPEG · PNG · WebP · HEIC 지원 ·</span>{" "}
                        <span className="inline-block">100% 브라우저 내부 처리</span>
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent className="flex-row flex-wrap justify-center">
                      <Button
                        id="btnPick"
                        type="button"
                        size="lg"
                        onClick={(e) => {
                          e.stopPropagation()
                          fileInRef.current?.click()
                        }}
                      >
                        <ImageIcon data-icon="inline-start" />
                        사진 선택
                      </Button>
                      <Button
                        id="btnPickRaw"
                        type="button"
                        size="lg"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation()
                          rawInRef.current?.click()
                        }}
                      >
                        <FolderOpenDotIcon data-icon="inline-start" />
                        원본 파일로 선택 (GPS 유지)
                      </Button>
                      <Button
                        id="btnFolder"
                        type="button"
                        size="lg"
                        variant="outline"
                        className="hidden md:inline-flex"
                        onClick={(e) => {
                          e.stopPropagation()
                          dirInRef.current?.click()
                        }}
                      >
                        <FolderOpenIcon data-icon="inline-start" />
                        폴더 선택
                      </Button>
                      <Button
                        id="btnSample"
                        type="button"
                        size="lg"
                        variant="secondary"
                        onClick={(e) => {
                          e.stopPropagation()
                          loadSample()
                        }}
                      >
                        <SparklesIcon data-icon="inline-start" />
                        샘플 여행으로 체험하기
                      </Button>
                    </EmptyContent>
                    <p className="max-w-md text-xs text-muted-foreground">{RAW_PICK_CAPTION}</p>
                    <p className="text-xs text-muted-foreground">
                      샘플은 제주 2박 3일 여행 사진 13장을 즉석에서 그려서 만들어요.
                    </p>
                    {!standalone && (
                      <div id="installBox" className="flex w-full max-w-md flex-col items-center gap-2 rounded-xl border bg-muted/40 px-4 py-3">
                        <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                          <Share2Icon className="mt-0.5 size-3.5 shrink-0" />
                          <span>
                            홈 화면에 앱을 설치하면 삼성 갤러리에서 사진을 고른 뒤 '공유 → 트립로그'로 위치(GPS) 그대로
                            불러올 수 있어요.
                            {!installEvt && "\u00a0"}
                            <span className="inline-block">설치: 크롬 ⋮ → 앱 설치 / 홈 화면에 추가</span>
                          </span>
                        </p>
                        {installEvt && (
                          <Button id="btnInstall" type="button" size="sm" variant="outline" onClick={() => installApp()}>
                            <DownloadIcon data-icon="inline-start" />
                            앱 설치 (갤러리 공유 연동)
                          </Button>
                        )}
                      </div>
                    )}
                  </Empty>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Card size="sm">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <CalendarIcon className="size-4 text-muted-foreground" />
                      날짜·지도별 자동 정리
                    </CardTitle>
                    <CardDescription>
                      촬영 시각으로 Day별 타임라인을 만들고, GPS로 방문 장소와 이동 거리를 계산해요.
                    </CardDescription>
                  </CardHeader>
                </Card>
                <Card size="sm">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <StarIcon className="size-4 text-muted-foreground" />
                      베스트 컷 선별
                    </CardTitle>
                    <CardDescription>
                      흔들림과 연속 중복 사진을 찾아 가장 선명한 컷을 추천하고, 스와이프로 빠르게 골라요.
                    </CardDescription>
                  </CardHeader>
                </Card>
                <Card size="sm">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BookOpenIcon className="size-4 text-muted-foreground" />
                      앨범 저장·공유
                    </CardTitle>
                    <CardDescription>
                      1080×1350 요약 카드 PNG, 오프라인 단독 HTML 앨범, 정리된 ZIP까지 한 번에 만들어요.
                    </CardDescription>
                  </CardHeader>
                </Card>
              </div>
            </section>
          ) : (
            /* Workspace View */
            trip && (
              <section id="work" className="flex flex-col gap-4">
                {/* Compact Stats Strip */}
                <div id="stats" className="flex gap-2 overflow-x-auto pb-1">
                  {[
                    [photos.length + "장", "전체 사진"],
                    [trip.days.length + "일", "여행 기간"],
                    [trip.stops.filter((s) => s.lat != null).length + "곳", "방문 장소"],
                    [
                      (trip.distanceKm >= 100 ? Math.round(trip.distanceKm) : trip.distanceKm.toFixed(1)) + " km",
                      "이동 거리",
                    ],
                    [bestCount + "장", "베스트 ★"],
                    [exclCount + "장", "제외"],
                    [groups.length + "묶음", "중복 그룹"],
                    [blurCount + "장", "흔들림 의심"],
                    ...(noGpsCount ? [[noGpsCount + "장", "위치 없음"]] : []),
                  ].map(([val, lbl]) => (
                    <Card key={lbl} size="sm" className="min-w-[88px] shrink-0 py-2">
                      <CardContent className="px-3">
                        <div className="text-sm font-bold tabular-nums">{val}</div>
                        <div className="text-[11px] text-muted-foreground whitespace-nowrap">{lbl}</div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                {/* Tabs (Desktop top tabs, Mobile uses bottom bar below) */}
                <Tabs value={tab} onValueChange={(v) => setTab(String(v) as TabId)} className="gap-4">
                  <TabsList id="tabs" className="hidden w-full md:inline-flex">
                    {NAV_ITEMS.map(({ id, label, Icon }) => (
                      <TabsTrigger key={id} value={id} data-tab={id}>
                        <Icon />
                        {label}
                      </TabsTrigger>
                    ))}
                  </TabsList>

                  {/* Timeline Tab */}
                  <TabsContent value="timeline" className="flex flex-col gap-5">
                    {showGpsAlert && (
                      <Alert id="gpsAlert" className="border-dashed">
                        <MapPinOffIcon />
                        <AlertTitle>사진에 위치(GPS) 정보가 없어요</AlertTitle>
                        <AlertDescription className="flex flex-col gap-3">
                          <span>
                            안드로이드 기본 사진 선택기에서는 보안상 GPS 위치 정보가 빠져서 전달될 수 있어요. 아래{" "}
                            <strong className="font-medium text-foreground">원본 파일로 다시 선택 (GPS 유지)</strong> 버튼을
                            눌러 <strong className="font-medium text-foreground">파일</strong> 또는{" "}
                            <strong className="font-medium text-foreground">내 파일</strong>에서 사진을 고르면 GPS가 그대로
                            들어옵니다.
                          </span>
                          <Button
                            id="btnGpsRaw"
                            type="button"
                            size="sm"
                            variant="outline"
                            className="w-fit"
                            onClick={() => rawInRef.current?.click()}
                          >
                            <FolderOpenDotIcon data-icon="inline-start" />
                            원본 파일로 다시 선택 (GPS 유지)
                          </Button>
                          {!standalone && (
                            <div className="flex flex-col items-start gap-2 border-t pt-3">
                              <span className="text-xs">
                                홈 화면에 앱을 설치하면 삼성 갤러리에서 사진을 고른 뒤 '공유 → 트립로그'로 위치(GPS) 그대로
                                불러올 수 있어요.
                                {!installEvt && (
                                  <>
                                    {" "}
                                    <span className="inline-block">설치: 크롬 ⋮ → 앱 설치 / 홈 화면에 추가</span>
                                  </>
                                )}
                              </span>
                              {installEvt && (
                                <Button
                                  id="btnInstallAlert"
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => installApp()}
                                >
                                  <DownloadIcon data-icon="inline-start" />
                                  앱 설치 (갤러리 공유 연동)
                                </Button>
                              )}
                            </div>
                          )}
                        </AlertDescription>
                      </Alert>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="max-w-full overflow-x-auto pb-0.5">
                        <ToggleGroup
                          variant="outline"
                          size="sm"
                          value={[String(dayFilter)]}
                          onValueChange={(v) => {
                            if (!v[0]) return
                            setDayFilter(v[0] === "all" ? "all" : Number(v[0]))
                          }}
                        >
                          <ToggleGroupItem value="all">전체</ToggleGroupItem>
                          {trip.days.map((d) => (
                            <ToggleGroupItem key={d.key} value={String(d.index)}>
                              <span
                                className="inline-block size-2 rounded-full"
                                style={{ background: dayColor(d.index) }}
                              />
                              Day {d.index + 1}
                              <span className="text-muted-foreground tabular-nums">{d.photos.length}</span>
                            </ToggleGroupItem>
                          ))}
                        </ToggleGroup>
                      </div>

                      <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                        <Switch checked={hideExcluded} onCheckedChange={setHideExcluded} size="sm" />
                        제외한 사진 숨기기
                      </label>
                    </div>

                    <div id="timeline" className="flex flex-col gap-7">
                      {trip.days
                        .filter((d) => dayFilter === "all" || d.index === dayFilter)
                        .map((d) => {
                          const visible = d.photos.filter((p) => !(hideExcluded && p.status === "exclude"))
                          const places = d.stops.filter((s) => s.lat != null).length
                          return (
                            <section key={d.key} className="flex flex-col gap-4">
                              <div
                                className="flex flex-wrap items-baseline gap-2.5 border-l-4 pl-3"
                                style={{ borderColor: dayColor(d.index) }}
                              >
                                <h2 className="font-heading text-xl font-bold tracking-tight">Day {d.index + 1}</h2>
                                <span className="text-sm text-muted-foreground">{fmtDateKo(d.date)}</span>
                                <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                                  사진 {d.photos.length}장 · 장소 {places}곳
                                </span>
                              </div>

                              {visible.length === 0 ? (
                                <Empty>
                                  <EmptyHeader>
                                    <EmptyTitle>표시할 사진이 없어요</EmptyTitle>
                                    <EmptyDescription>제외한 사진 숨기기를 끄면 다시 볼 수 있어요.</EmptyDescription>
                                  </EmptyHeader>
                                </Empty>
                              ) : (
                                d.stops.map((s) => {
                                  const sp = s.photos.filter((p) => !(hideExcluded && p.status === "exclude"))
                                  if (!sp.length) return null
                                  const nogps = s.photos.filter((p) => p.lat == null).length
                                  return (
                                    <Card key={s.key} size="sm">
                                      <CardHeader className="gap-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span
                                            className="flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                                            style={{ background: dayColor(d.index) }}
                                          >
                                            {s.num ?? "·"}
                                          </span>
                                          <Input
                                            value={s.name}
                                            maxLength={40}
                                            aria-label="장소 이름"
                                            placeholder={
                                              s.autoName ||
                                              (s.lat == null ? "위치 없음" : "장소 " + s.num + " (이름 입력)")
                                            }
                                            onChange={(e) => handleStopChange(s.key, "name", e.target.value)}
                                            className="h-8 max-w-xs font-semibold"
                                          />
                                          <span className="text-xs text-muted-foreground tabular-nums">
                                            {fmtTime(s.start)}
                                            {s.photos.length > 1 ? " – " + fmtTime(s.end) : ""} · {s.photos.length}장
                                          </span>
                                          {s.lat == null ? (
                                            <Badge variant="outline">위치 없음</Badge>
                                          ) : (
                                            nogps > 0 && <Badge variant="outline">위치 없음 {nogps}장 포함</Badge>
                                          )}
                                        </div>
                                        <Input
                                          value={s.memo}
                                          maxLength={120}
                                          aria-label="장소 메모"
                                          placeholder="이 장소의 메모를 남겨 보세요…"
                                          onChange={(e) => handleStopChange(s.key, "memo", e.target.value)}
                                          className="h-7 text-xs text-muted-foreground"
                                        />
                                      </CardHeader>
                                      <CardContent>
                                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
                                          {sp.map((p) => (
                                            <PhotoCard
                                              key={p.id}
                                              photo={p}
                                              onOpen={(id) => openLightbox(id, trip.sorted.map((x) => x.id))}
                                              onStatus={setPhotoStatus}
                                            />
                                          ))}
                                        </div>
                                      </CardContent>
                                    </Card>
                                  )
                                })
                              )}
                            </section>
                          )
                        })}
                    </div>
                  </TabsContent>

                  {/* Map Tab */}
                  <TabsContent value="map" className="flex flex-col gap-4">
                    {showGpsAlert && (
                      <Alert id="gpsAlert" className="border-dashed">
                        <MapPinOffIcon />
                        <AlertTitle>사진에 위치(GPS) 정보가 없어요</AlertTitle>
                        <AlertDescription className="flex flex-col gap-3">
                          <span>
                            안드로이드 기본 사진 선택기에서는 보안상 GPS 위치 정보가 빠져서 전달될 수 있어요. 아래{" "}
                            <strong className="font-medium text-foreground">원본 파일로 다시 선택 (GPS 유지)</strong> 버튼을
                            눌러 <strong className="font-medium text-foreground">파일</strong> 또는{" "}
                            <strong className="font-medium text-foreground">내 파일</strong>에서 사진을 고르면 GPS가 그대로
                            들어옵니다.
                          </span>
                          <Button
                            id="btnGpsRaw"
                            type="button"
                            size="sm"
                            variant="outline"
                            className="w-fit"
                            onClick={() => rawInRef.current?.click()}
                          >
                            <FolderOpenDotIcon data-icon="inline-start" />
                            원본 파일로 다시 선택 (GPS 유지)
                          </Button>
                          {!standalone && (
                            <div className="flex flex-col items-start gap-2 border-t pt-3">
                              <span className="text-xs">
                                홈 화면에 앱을 설치하면 삼성 갤러리에서 사진을 고른 뒤 '공유 → 트립로그'로 위치(GPS) 그대로
                                불러올 수 있어요.
                                {!installEvt && (
                                  <>
                                    {" "}
                                    <span className="inline-block">설치: 크롬 ⋮ → 앱 설치 / 홈 화면에 추가</span>
                                  </>
                                )}
                              </span>
                              {installEvt && (
                                <Button
                                  id="btnInstallAlert"
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => installApp()}
                                >
                                  <DownloadIcon data-icon="inline-start" />
                                  앱 설치 (갤러리 공유 연동)
                                </Button>
                              )}
                            </div>
                          )}
                        </AlertDescription>
                      </Alert>
                    )}
                    <MapPanel
                      trip={trip}
                      dayFilter={dayFilter}
                      onDayFilter={setDayFilter}
                      onOpenPhoto={(id) => openLightbox(id, trip.sorted.map((x) => x.id))}
                      onStopChange={handleStopChange}
                      onGeocode={handleGeocode}
                      geoBusy={geoBusy}
                      geoProgress={geoProgress}
                      active={tab === "map"}
                    />
                  </TabsContent>

                  {/* Cull Tab */}
                  <TabsContent value="cull" className="flex flex-col gap-4">
                    {analyzeProgress && (
                      <Card size="sm">
                        <CardContent>
                          <Progress value={analyzeProgress.pct}>
                            <ProgressLabel>{analyzeProgress.msg}</ProgressLabel>
                            <ProgressValue />
                          </Progress>
                        </CardContent>
                      </Card>
                    )}

                    <Card>
                      <CardHeader>
                        <CardTitle>베스트 컷 선별</CardTitle>
                        <CardDescription>
                          비슷한 연속 사진과 흔들린 사진을 자동으로 찾아줘요. 빠른 선별 뷰어로 한 장씩 넘겨 보세요.
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="flex flex-col gap-4">
                        <div className="flex flex-wrap gap-2">
                          <Button id="quickStart" type="button" onClick={openQuick}>
                            <PlayIcon data-icon="inline-start" />
                            빠른 선별 시작
                          </Button>
                          <Button
                            id="actDupBest"
                            type="button"
                            variant="outline"
                            onClick={() => {
                              let n = 0
                              for (const g of groups) {
                                for (const p of g.photos) {
                                  if (p !== g.best && p.status !== "best") {
                                    if (p.status !== "exclude") n++
                                    p.status = "exclude"
                                  }
                                }
                              }
                              setVersion((v) => v + 1)
                              toast(
                                groups.length
                                  ? "중복 그룹 " + groups.length + "개에서 " + n + "장을 제외했어요."
                                  : "중복 그룹이 없어요."
                              )
                            }}
                          >
                            <LayersIcon data-icon="inline-start" />
                            중복 중 베스트만 남기기
                          </Button>
                          <Button
                            id="actBlur"
                            type="button"
                            variant="outline"
                            onClick={() => {
                              let n = 0
                              for (const p of photos) {
                                if (p.blurry && p.status !== "best" && p.status !== "exclude") {
                                  p.status = "exclude"
                                  n++
                                }
                              }
                              setVersion((v) => v + 1)
                              toast(n ? "흔들림 의심 사진 " + n + "장을 제외했어요." : "제외할 흔들림 사진이 없어요.")
                            }}
                          >
                            <WandSparklesIcon data-icon="inline-start" />
                            흔들린 사진 일괄 제외
                          </Button>
                          <Button
                            id="actReset"
                            type="button"
                            variant="ghost"
                            onClick={() => {
                              photos.forEach((p) => {
                                p.status = "keep"
                              })
                              setVersion((v) => v + 1)
                              toast("모든 사진을 보관으로 되돌렸어요.")
                            }}
                          >
                            <RotateCcwIcon data-icon="inline-start" />
                            선별 초기화
                          </Button>
                        </div>

                        <Separator />

                        <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <Field>
                            <div className="flex items-center justify-between">
                              <FieldLabel>흔들림 감지 민감도</FieldLabel>
                              <Badge variant="secondary">{sensLabel(blurSens)}</Badge>
                            </div>
                            <Slider
                              min={0}
                              max={100}
                              step={5}
                              value={[blurSens]}
                              onValueChange={(v) => setBlurSens(Array.isArray(v) ? v[0] : v)}
                            />
                          </Field>
                          <Field>
                            <div className="flex items-center justify-between">
                              <FieldLabel>중복 판단 기준</FieldLabel>
                              <Badge variant="secondary">{sensLabel(dupSens)}</Badge>
                            </div>
                            <Slider
                              min={0}
                              max={100}
                              step={5}
                              value={[dupSens]}
                              onValueChange={(v) => setDupSens(Array.isArray(v) ? v[0] : v)}
                            />
                          </Field>
                        </FieldGroup>
                      </CardContent>
                    </Card>

                    <div className="max-w-full overflow-x-auto pb-0.5">
                      <ToggleGroup
                        id="cullChips"
                        variant="outline"
                        size="sm"
                        value={[cullFilter]}
                        onValueChange={(v) => {
                          if (v[0]) setCullFilter(v[0] as CullFilter)
                        }}
                      >
                        {CULL_FILTERS.map(([k, l]) => (
                          <ToggleGroupItem key={k} value={k} data-cf={k}>
                            {l}
                            <span className="text-muted-foreground tabular-nums">{cullCounts[k]}</span>
                          </ToggleGroupItem>
                        ))}
                      </ToggleGroup>
                    </div>

                    {cullList.length === 0 ? (
                      <Card>
                        <CardContent>
                          <Empty>
                            <EmptyHeader>
                              <EmptyMedia variant="icon">
                                <StarIcon />
                              </EmptyMedia>
                              <EmptyTitle>
                                {analyzed ? "해당하는 사진이 없어요" : "분석이 끝나면 결과가 보여요"}
                              </EmptyTitle>
                              <EmptyDescription>다른 필터를 선택하거나 민감도를 조절해 보세요.</EmptyDescription>
                            </EmptyHeader>
                          </Empty>
                        </CardContent>
                      </Card>
                    ) : (
                      <div id="cullGrid" className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
                        {cullList.map((p, idx) => {
                          const prev = idx > 0 ? cullList[idx - 1] : null
                          const showGroupHead = cullFilter === "dup" && p.dupGroup !== prev?.dupGroup
                          const g = showGroupHead ? groups.find((x) => x.id === p.dupGroup) : null
                          return (
                            <div key={p.id} className={showGroupHead ? "contents" : "contents"}>
                              {showGroupHead && (
                                <div className="col-span-full mt-2 flex items-center gap-2 border-t pt-3 text-xs text-muted-foreground">
                                  <Badge variant="secondary">중복 그룹 {p.dupGroup}</Badge>
                                  <span>
                                    {g ? g.photos.length + "장 · " : ""}가장 선명한 컷을 추천으로 표시했어요
                                  </span>
                                </div>
                              )}
                              <PhotoCard
                                photo={p}
                                showSharp
                                onOpen={(id) => openLightbox(id, cullList.map((x) => x.id))}
                                onStatus={setPhotoStatus}
                              />
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </TabsContent>

                  {/* Album Tab */}
                  <TabsContent value="album">
                    <AlbumView
                      trip={trip}
                      title={title}
                      summary={summary}
                      albumMode={albumMode}
                      dayNotes={dayNotes}
                      onTitleChange={(v) => {
                        setTitle(v)
                        setTitleEdited(true)
                      }}
                      onSummaryChange={setSummary}
                      onAlbumModeChange={setAlbumMode}
                      onDayNoteChange={(k, v) => setDayNotes((prev) => ({ ...prev, [k]: v }))}
                      onOpenPhoto={(id) => openLightbox(id, trip.sorted.map((x) => x.id))}
                    />
                  </TabsContent>
                </Tabs>
              </section>
            )
          )}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        {photos.length > 0 && (
          <nav
            id="mobileNav"
            aria-label="하단 탭"
            className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur-md md:hidden"
            style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
          >
            <div className="grid grid-cols-4 gap-1 px-2 py-1.5">
              {NAV_ITEMS.map(({ id, label, Icon }) => {
                const active = tab === id
                return (
                  <button
                    key={id}
                    type="button"
                    data-mobile-tab={id}
                    aria-current={active ? "page" : undefined}
                    onClick={() => {
                      setTab(id)
                      window.scrollTo({ top: 0 })
                    }}
                    className={cn(
                      "flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-medium transition-colors",
                      active ? "bg-secondary text-foreground" : "text-muted-foreground"
                    )}
                  >
                    <Icon className="size-4" />
                    <span>{label}</span>
                  </button>
                )
              })}
            </div>
          </nav>
        )}

        {/* Hidden file inputs */}
        <input
          ref={fileInRef}
          id="fileIn"
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files)
            e.target.value = ""
          }}
        />
        <input
          ref={rawInRef}
          id="rawFileIn"
          type="file"
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files)
            e.target.value = ""
          }}
        />
        <input
          ref={dirInRef}
          id="dirIn"
          type="file"
          {...({ webkitdirectory: "" } as any)}
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files)
            e.target.value = ""
          }}
        />

        {/* Drag overlay */}
        {dragging && (
          <div className="pointer-events-none fixed inset-3 z-50 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-background/85 text-lg font-bold backdrop-blur-xs">
            여기에 놓으면 사진을 추가해요
          </div>
        )}

        {/* Quick Cull Dialog */}
        <QuickCullDialog
          open={quick.open}
          ids={quick.ids}
          index={quick.index}
          photo={quickPhoto}
          src={fullSrc(quickPhoto)}
          groups={groups}
          onClose={() => setQuick((q) => ({ ...q, open: false }))}
          onIndexChange={(nextIndex) => setQuick((q) => ({ ...q, index: nextIndex }))}
          onJumpPhoto={(id) => {
            setQuick((q) => {
              const i = q.ids.indexOf(id)
              if (i >= 0) return { ...q, index: i }
              const next = q.ids.slice()
              next.splice(q.index + 1, 0, id)
              return { ...q, ids: next, index: q.index + 1 }
            })
          }}
          onDecide={(p, st) => {
            setPhotoStatus(p, st)
            setQuick((q) => {
              if (q.index >= q.ids.length - 1) {
                toast("마지막 사진까지 선별했어요!")
                return q
              }
              return { ...q, index: q.index + 1 }
            })
          }}
        />

        {/* Lightbox Dialog */}
        <LightboxDialog
          open={lightbox.open}
          photo={lightboxPhoto}
          src={fullSrc(lightboxPhoto)}
          onClose={() => setLightbox((l) => ({ ...l, open: false }))}
          onStep={(delta) => {
            setLightbox((l) => {
              if (!l.list.length || !l.id) return l
              const i = l.list.indexOf(l.id)
              return { ...l, id: l.list[(i + delta + l.list.length) % l.list.length] }
            })
          }}
          onStatus={setPhotoStatus}
        />

        {/* Sonner Toast — top-center so it never overlaps mobile bottom nav */}
        <Toaster position="top-center" theme={dark ? "dark" : "light"} />
      </div>
    </TooltipProvider>
  )
}

export default App

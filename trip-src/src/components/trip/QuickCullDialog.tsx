import { useEffect, useRef, useState } from "react"
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, StarIcon, XIcon } from "lucide-react"
import { cn } from "cn"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { fmtTime, stopLabel } from "@/lib/trip/map"
import type { DuplicateGroup, PhotoStatus, TripPhoto } from "@/lib/trip/types"

interface QuickCullDialogProps {
  open: boolean
  ids: string[]
  index: number
  photo: TripPhoto | null
  src: string
  groups: DuplicateGroup[]
  onClose: () => void
  onIndexChange: (nextIndex: number) => void
  onJumpPhoto: (id: string) => void
  onDecide: (photo: TripPhoto, status: PhotoStatus) => void
}

function sharpText(p: TripPhoto) {
  if (p.sharp == null) return p.analysisFailed ? "분석 불가" : "분석 전"
  return "선명도 " + (p.sharp >= 100 ? Math.round(p.sharp) : p.sharp.toFixed(1))
}

function statusLabel(s: PhotoStatus) {
  return s === "best" ? "★ 베스트" : s === "exclude" ? "✕ 제외" : "✓ 보관"
}

export function QuickCullDialog({
  open,
  ids,
  index,
  photo,
  src,
  groups,
  onClose,
  onIndexChange,
  onJumpPhoto,
  onDecide,
}: QuickCullDialogProps) {
  const [drag, setDrag] = useState<{ dx: number; dy: number; active: boolean }>({ dx: 0, dy: 0, active: false })
  const [stamp, setStamp] = useState<PhotoStatus | null>(null)
  const startRef = useRef<{ x: number; y: number } | null>(null)

  const decideWithAnim = (st: PhotoStatus) => {
    if (!photo) return
    setStamp(st)
    setDrag({
      dx: st === "exclude" ? -180 : st === "keep" ? 180 : 0,
      dy: st === "best" ? -140 : 0,
      active: false,
    })
    setTimeout(() => {
      setStamp(null)
      setDrag({ dx: 0, dy: 0, active: false })
      onDecide(photo, st)
    }, 180)
  }

  useEffect(() => {
    if (!open || !photo) return
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (e.key === "ArrowLeft") {
        e.preventDefault()
        if (index > 0) onIndexChange(index - 1)
      } else if (e.key === "ArrowRight") {
        e.preventDefault()
        if (index < ids.length - 1) onIndexChange(index + 1)
      } else if (k === "x" || e.key === "Delete") {
        decideWithAnim("exclude")
      } else if (k === "k" || e.key === " ") {
        e.preventDefault()
        decideWithAnim("keep")
      } else if (k === "b" || e.key === "ArrowUp") {
        e.preventDefault()
        decideWithAnim("best")
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const dupGroup = photo?.dupGroup ? groups.find((g) => g.id === photo.dupGroup) : null

  const activeStamp: PhotoStatus | null =
    stamp ||
    (drag.active && Math.abs(drag.dx) > 40 && Math.abs(drag.dx) > Math.abs(drag.dy)
      ? drag.dx < 0
        ? "exclude"
        : "keep"
      : drag.active && drag.dy < -40 && Math.abs(drag.dy) > Math.abs(drag.dx)
        ? "best"
        : null)

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        id="quick"
        showCloseButton={false}
        className="flex h-[94dvh] max-h-[94dvh] w-full max-w-[calc(100%-1rem)] flex-col gap-3 p-3 sm:max-w-4xl sm:p-4"
      >
        <DialogTitle className="sr-only">빠른 선별</DialogTitle>

        {/* Top bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button id="qClose" type="button" variant="outline" size="icon-sm" aria-label="빠른 선별 닫기" onClick={onClose}>
              <XIcon />
            </Button>
            <span id="qCount" className="text-sm font-medium text-muted-foreground tabular-nums">
              {index + 1} / {ids.length}
            </span>
          </div>
          {photo && (
            <Badge
              id="qStatus"
              variant={
                photo.status === "exclude" ? "destructive" : photo.status === "best" ? "default" : "secondary"
              }
            >
              {statusLabel(photo.status)}
            </Badge>
          )}
        </div>

        {/* Stage */}
        {photo && (
          <div
            id="qStage"
            className="relative flex min-h-0 flex-1 touch-none items-center justify-center overflow-hidden rounded-xl border bg-muted select-none"
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest("button")) return
              startRef.current = { x: e.clientX, y: e.clientY }
              setDrag({ dx: 0, dy: 0, active: true })
              try {
                e.currentTarget.setPointerCapture(e.pointerId)
              } catch {}
            }}
            onPointerMove={(e) => {
              if (!startRef.current) return
              setDrag({
                dx: e.clientX - startRef.current.x,
                dy: e.clientY - startRef.current.y,
                active: true,
              })
            }}
            onPointerUp={(e) => {
              if (!startRef.current) return
              const dx = e.clientX - startRef.current.x
              const dy = e.clientY - startRef.current.y
              startRef.current = null
              if (dx < -70 && Math.abs(dx) > Math.abs(dy)) decideWithAnim("exclude")
              else if (dx > 70 && Math.abs(dx) > Math.abs(dy)) decideWithAnim("keep")
              else if (dy < -70 && Math.abs(dy) > Math.abs(dx)) decideWithAnim("best")
              else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) {
                setDrag({ dx: 0, dy: 0, active: false })
                onClose()
              } else {
                setDrag({ dx: 0, dy: 0, active: false })
              }
            }}
            onPointerCancel={() => {
              startRef.current = null
              setDrag({ dx: 0, dy: 0, active: false })
            }}
          >
            <img
              id="qImg"
              src={src || photo.thumb || ""}
              alt={photo.name}
              style={{
                transform: "translate(" + drag.dx + "px," + Math.min(0, drag.dy) + "px) rotate(" + drag.dx / 30 + "deg)",
                transition: drag.active ? "none" : "transform 0.18s ease, opacity 0.18s ease",
                opacity: stamp ? 0.25 : 1,
              }}
              className="pointer-events-none max-h-full max-w-full object-contain"
            />

            {activeStamp && (
              <Badge
                variant={activeStamp === "exclude" ? "destructive" : "default"}
                className="pointer-events-none absolute top-4 px-3 py-1 text-sm"
              >
                {activeStamp === "exclude" ? "제외 ✕" : activeStamp === "best" ? "베스트 ★" : "보관 ✓"}
              </Badge>
            )}

            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="이전 사진"
              disabled={index <= 0}
              onClick={() => onIndexChange(Math.max(0, index - 1))}
              className="absolute left-2 top-1/2 hidden -translate-y-1/2 sm:inline-flex"
            >
              <ChevronLeftIcon />
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="다음 사진"
              disabled={index >= ids.length - 1}
              onClick={() => onIndexChange(Math.min(ids.length - 1, index + 1))}
              className="absolute right-2 top-1/2 hidden -translate-y-1/2 sm:inline-flex"
            >
              <ChevronRightIcon />
            </Button>
          </div>
        )}

        {/* Metadata & Burst Strip */}
        {photo && (
          <div className="flex flex-col gap-2">
            <div id="qMeta" className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground tabular-nums">{fmtTime(photo.date)}</span>
              <span>Day {photo.dayIndex + 1}</span>
              {photo.stop && <span>{stopLabel(photo.stop)}</span>}
              <span>· {sharpText(photo)}</span>
              {photo.lat == null && <Badge variant="outline">위치 없음</Badge>}
              {photo.blurry && <Badge variant="destructive">흔들림 의심</Badge>}
              {photo.dupRecommended && <Badge variant="default">추천</Badge>}
              {photo.exposure && (
                <Badge variant="secondary">{photo.exposure === "dark" ? "어두움" : "너무 밝음"}</Badge>
              )}
            </div>

            {dupGroup && (
              <div id="qStrip" className="flex gap-2 overflow-x-auto pb-1">
                {dupGroup.photos.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onJumpPhoto(q.id)}
                    className={cn(
                      "relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 bg-muted transition-all",
                      q.id === photo.id ? "border-primary ring-2 ring-ring" : "border-transparent",
                      q.status === "exclude" && "opacity-45"
                    )}
                  >
                    {q.thumb && <img src={q.thumb} alt="" className="size-full object-cover" />}
                    <span className="absolute bottom-0.5 left-0.5 rounded bg-black/70 px-1 text-[10px] font-medium text-white tabular-nums">
                      {q.status === "best" ? "★ " : q.dupRecommended ? "추천 " : ""}
                      {q.sharp != null ? Math.round(q.sharp) : ""}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Thumb actions */}
        <div className="grid grid-cols-3 gap-2">
          <Button
            id="qExclude"
            type="button"
            size="lg"
            variant={photo?.status === "exclude" ? "destructive" : "outline"}
            onClick={() => decideWithAnim("exclude")}
            className="h-12"
          >
            <XIcon data-icon="inline-start" />
            제외
          </Button>
          <Button
            id="qBest"
            type="button"
            size="lg"
            variant={photo?.status === "best" ? "default" : "outline"}
            onClick={() => decideWithAnim("best")}
            className="h-12"
          >
            <StarIcon data-icon="inline-start" />
            베스트
          </Button>
          <Button
            id="qKeep"
            type="button"
            size="lg"
            variant={photo?.status === "keep" ? "default" : "outline"}
            onClick={() => decideWithAnim("keep")}
            className="h-12"
          >
            <CheckIcon data-icon="inline-start" />
            보관
          </Button>
        </div>

        <p className="text-center text-[11px] text-muted-foreground">
          밀어서: ← 제외 · → 보관 · ↑ 베스트 &nbsp;|&nbsp; 키보드: X 제외 · K/Space 보관 · B 베스트 · ←/→ 이동
        </p>
      </DialogContent>
    </Dialog>
  )
}

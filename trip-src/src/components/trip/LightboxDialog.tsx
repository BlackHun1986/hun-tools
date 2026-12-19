import { useEffect } from "react"
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, StarIcon, XIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { fmtDateKo, fmtTime, stopLabel } from "@/lib/trip/map"
import type { PhotoStatus, TripPhoto } from "@/lib/trip/types"

interface LightboxDialogProps {
  open: boolean
  photo: TripPhoto | null
  src: string
  onClose: () => void
  onStep: (delta: number) => void
  onStatus: (photo: TripPhoto, status: PhotoStatus) => void
}

export function LightboxDialog({
  open,
  photo,
  src,
  onClose,
  onStep,
  onStatus,
}: LightboxDialogProps) {
  useEffect(() => {
    if (!open || !photo) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") onStep(-1)
      else if (e.key === "ArrowRight") onStep(1)
      else if (e.key.toLowerCase() === "x") onStatus(photo, "exclude")
      else if (e.key.toLowerCase() === "b") onStatus(photo, "best")
      else if (e.key.toLowerCase() === "k") onStatus(photo, "keep")
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, photo, onStep, onStatus])

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-4xl p-3 sm:p-4">
        <DialogTitle className="sr-only">사진 크게 보기</DialogTitle>
        {photo && (
          <div className="flex flex-col gap-3">
            <div className="relative flex aspect-4/3 max-h-[68vh] w-full items-center justify-center overflow-hidden rounded-lg bg-muted">
              <img
                src={src || photo.thumb || ""}
                alt={photo.name}
                className="max-h-full max-w-full object-contain"
              />
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="이전 사진"
                onClick={() => onStep(-1)}
                className="absolute left-2 top-1/2 -translate-y-1/2"
              >
                <ChevronLeftIcon />
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="다음 사진"
                onClick={() => onStep(1)}
                className="absolute right-2 top-1/2 -translate-y-1/2"
              >
                <ChevronRightIcon />
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-medium text-foreground">
                  {fmtDateKo(photo.date)} {fmtTime(photo.date)}
                </span>
                {photo.stop && <Badge variant="secondary">{stopLabel(photo.stop)}</Badge>}
                {photo.lat == null && <Badge variant="outline">위치 없음</Badge>}
                {photo.blurry && <Badge variant="destructive">흔들림 의심</Badge>}
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={photo.status === "exclude" ? "destructive" : "outline"}
                  onClick={() => onStatus(photo, "exclude")}
                >
                  <XIcon data-icon="inline-start" />
                  제외
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={photo.status === "best" ? "default" : "outline"}
                  onClick={() => onStatus(photo, "best")}
                >
                  <StarIcon data-icon="inline-start" />
                  베스트
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={photo.status === "keep" ? "default" : "outline"}
                  onClick={() => onStatus(photo, "keep")}
                >
                  <CheckIcon data-icon="inline-start" />
                  보관
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

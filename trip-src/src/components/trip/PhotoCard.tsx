import { CheckIcon, StarIcon, XIcon } from "lucide-react"
import { cn } from "cn"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { fmtTime } from "@/lib/trip/map"
import type { PhotoStatus, TripPhoto } from "@/lib/trip/types"

interface PhotoCardProps {
  photo: TripPhoto
  showSharp?: boolean
  hideNoGps?: boolean
  onOpen: (id: string) => void
  onStatus: (photo: TripPhoto, status: PhotoStatus) => void
}

export function PhotoCard({
  photo,
  showSharp = false,
  hideNoGps = false,
  onOpen,
  onStatus,
}: PhotoCardProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      data-photo-id={photo.id}
      data-status={photo.status}
      aria-label={photo.name + " " + fmtTime(photo.date)}
      onClick={() => onOpen(photo.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onOpen(photo.id)
        }
      }}
      className={cn(
        "group relative aspect-4/3 overflow-hidden rounded-xl border bg-muted text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
        photo.status === "best" && "ring-2 ring-primary border-primary",
        photo.status === "exclude" && "opacity-55"
      )}
    >
      {photo.thumb ? (
        <img
          src={photo.thumb}
          alt=""
          loading="lazy"
          decoding="async"
          className={cn(
            "size-full object-cover transition-transform duration-300 group-hover:scale-105",
            photo.status === "exclude" && "grayscale"
          )}
        />
      ) : (
        <div className="flex size-full items-center justify-center p-2 text-center text-xs text-muted-foreground">
          {photo.heic ? "HEIC 미리보기 불가" : "미리보기 없음"}
        </div>
      )}

      {/* Badges */}
      <div className="pointer-events-none absolute inset-x-1.5 top-1.5 flex flex-wrap gap-1">
        {photo.status === "best" && (
          <Badge variant="default">★ 베스트</Badge>
        )}
        {photo.status === "exclude" && (
          <Badge variant="destructive">제외</Badge>
        )}
        {photo.dupRecommended && photo.status !== "best" && (
          <Badge variant="default">추천</Badge>
        )}
        {photo.dupGroup && (
          <Badge variant="secondary">중복 {photo.dupGroup}</Badge>
        )}
        {photo.blurry && (
          <Badge variant="destructive" className="bg-background/90 shadow-xs backdrop-blur-xs">흔들림 의심</Badge>
        )}
        {photo.exposure === "dark" && (
          <Badge variant="secondary">어두움</Badge>
        )}
        {photo.exposure === "bright" && (
          <Badge variant="secondary">너무 밝음</Badge>
        )}
        {photo.lat == null && !hideNoGps && (
          <Badge variant="outline" className="bg-background/80 backdrop-blur-xs">
            위치 없음
          </Badge>
        )}
        {photo.decodedFail && (
          <Badge variant="secondary">미리보기 불가</Badge>
        )}
      </div>

      {/* Desktop quick actions */}
      <div className="absolute right-1.5 bottom-7 hidden gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 md:flex">
        <Button
          type="button"
          size="icon-xs"
          variant={photo.status === "exclude" ? "destructive" : "secondary"}
          aria-label="제외"
          onClick={(e) => {
            e.stopPropagation()
            onStatus(photo, "exclude")
          }}
        >
          <XIcon />
        </Button>
        <Button
          type="button"
          size="icon-xs"
          variant={photo.status === "best" ? "default" : "secondary"}
          aria-label="베스트"
          onClick={(e) => {
            e.stopPropagation()
            onStatus(photo, "best")
          }}
        >
          <StarIcon />
        </Button>
        <Button
          type="button"
          size="icon-xs"
          variant={photo.status === "keep" ? "default" : "secondary"}
          aria-label="보관"
          onClick={(e) => {
            e.stopPropagation()
            onStatus(photo, "keep")
          }}
        >
          <CheckIcon />
        </Button>
      </div>

      {/* Bottom caption */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/70 via-black/30 to-transparent px-2 pt-5 pb-1.5 text-[11px] font-medium text-white tabular-nums">
        <span>{fmtTime(photo.date)}</span>
        {showSharp && photo.sharp != null && (
          <span className="opacity-85">
            {photo.sharp >= 100 ? Math.round(photo.sharp) : photo.sharp.toFixed(0)}
          </span>
        )}
      </div>
    </div>
  )
}

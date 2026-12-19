import { useState } from "react"
import { DownloadIcon, FileCode2Icon, FolderArchiveIcon, ImageIcon, Share2Icon, StarIcon } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { buildHtmlAlbum, buildZip, download, periodText, renderCard, safeName } from "@/lib/trip/exporter"
import { dayColor, fmtDateKo, fmtTime, routeSvg, stopLabel } from "@/lib/trip/map"
import type { AlbumMode, TripData, TripPhoto } from "@/lib/trip/types"

interface AlbumViewProps {
  trip: TripData
  title: string
  summary: string
  albumMode: AlbumMode
  dayNotes: Record<string, string>
  onTitleChange: (v: string) => void
  onSummaryChange: (v: string) => void
  onAlbumModeChange: (v: AlbumMode) => void
  onDayNoteChange: (dayKey: string, value: string) => void
  onOpenPhoto: (id: string) => void
}

export function AlbumView({
  trip,
  title,
  summary,
  albumMode,
  dayNotes,
  onTitleChange,
  onSummaryChange,
  onAlbumModeChange,
  onDayNoteChange,
  onOpenPhoto,
}: AlbumViewProps) {
  const [busy, setBusy] = useState<"card" | "html" | "zip" | null>(null)
  const [exportMsg, setExportMsg] = useState("")
  const [cardModalOpen, setCardModalOpen] = useState(false)
  const [cardUrl, setCardUrl] = useState<string | null>(null)
  const [cardBlob, setCardBlob] = useState<Blob | null>(null)
  const [canShareCard, setCanShareCard] = useState(false)

  const include = (p: TripPhoto) => (albumMode === "best" ? p.status === "best" : p.status !== "exclude")
  const list = trip.sorted.filter(include)
  const bests = list.filter((p) => p.status === "best")
  const heroPool = bests.length ? bests : list
  const hero = heroPool[0]
  const side = heroPool.slice(1, 3)
  const stopsCount = trip.stops.filter((s) => s.lat != null).length
  const kmText = trip.distanceKm >= 100 ? Math.round(trip.distanceKm) + "km" : trip.distanceKm.toFixed(1) + "km"

  const handleExportCard = async () => {
    setBusy("card")
    setExportMsg("요약 카드를 만드는 중…")
    try {
      const pick = bests.concat(list.filter((p) => p.status !== "best"))
      const blob = await renderCard(
        trip,
        { title: title || "나의 여행", summary, photoCount: list.length },
        pick
      )
      if (cardUrl) URL.revokeObjectURL(cardUrl)
      const url = URL.createObjectURL(blob)
      setCardBlob(blob)
      setCardUrl(url)
      const shareable = !!(
        navigator.canShare &&
        window.File &&
        navigator.canShare({ files: [new File([blob], "trip.png", { type: "image/png" })] })
      )
      setCanShareCard(shareable)
      setCardModalOpen(true)
      setExportMsg("")
    } catch {
      toast.error("요약 카드를 만들지 못했어요.")
      setExportMsg("요약 카드를 만들지 못했어요.")
    } finally {
      setBusy(null)
    }
  }

  const handleShareCard = async () => {
    if (!cardBlob) return
    const file = new File([cardBlob], safeName(title || "나의 여행") + "_요약카드.png", { type: "image/png" })
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: title || "나의 여행" })
        return
      }
    } catch (e: any) {
      if (e && e.name === "AbortError") return
    }
    download(cardBlob, file.name)
  }

  const handleExportHtml = async () => {
    if (!list.length) {
      toast("앨범에 넣을 사진이 없어요.")
      return
    }
    setBusy("html")
    setExportMsg("HTML 앨범을 만드는 중…")
    try {
      const blob = await buildHtmlAlbum(
        trip,
        { title: title || "나의 여행", summary },
        include,
        dayNotes,
        (d, n) => setExportMsg("HTML 앨범을 만드는 중… (" + d + "/" + n + ")")
      )
      download(blob, safeName(title || "나의 여행") + "_여행앨범.html")
      const msg = "HTML 앨범을 저장했어요 (" + (blob.size / 1048576).toFixed(1) + "MB). 오프라인에서도 열 수 있어요."
      setExportMsg(msg)
      toast.success("단독 HTML 여행 앨범을 저장했어요.")
    } catch {
      toast.error("HTML 앨범을 만들지 못했어요.")
      setExportMsg("HTML 앨범을 만들지 못했어요.")
    } finally {
      setBusy(null)
    }
  }

  const handleExportZip = async () => {
    if (typeof window.JSZip === "undefined") {
      toast.error("ZIP 라이브러리를 불러오지 못했어요.")
      return
    }
    if (!list.length) {
      toast("내보낼 사진이 없어요.")
      return
    }
    setBusy("zip")
    setExportMsg("ZIP을 만드는 중…")
    try {
      const blob = await buildZip(trip, include, (d, n) =>
        setExportMsg("ZIP을 만드는 중… (" + d + "/" + n + ")")
      )
      download(blob, safeName(title || "나의 여행") + "_정리된사진.zip")
      const msg = "ZIP을 저장했어요 (" + (blob.size / 1048576).toFixed(1) + "MB)."
      setExportMsg(msg)
      toast.success("정리된 사진 ZIP을 저장했어요.")
    } catch {
      toast.error("ZIP을 만들지 못했어요.")
      setExportMsg("ZIP을 만들지 못했어요.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Album settings */}
      <Card>
        <CardHeader>
          <CardTitle>여행 앨범 정보</CardTitle>
          <CardDescription>제목과 요약을 적으면 아래 미리보기와 내보내기 파일에 바로 반영돼요.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_1.4fr_auto] md:items-end">
            <Field>
              <FieldLabel htmlFor="tripTitle">여행 제목</FieldLabel>
              <Input
                id="tripTitle"
                value={title}
                maxLength={60}
                placeholder="예) 제주 봄 여행"
                onChange={(e) => onTitleChange(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="tripSummary">한 줄 요약</FieldLabel>
              <Input
                id="tripSummary"
                value={summary}
                maxLength={120}
                placeholder="예) 바다와 오름, 그리고 맛있는 것들"
                onChange={(e) => onSummaryChange(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel>포함 사진</FieldLabel>
              <ToggleGroup
                variant="outline"
                size="sm"
                value={[albumMode]}
                onValueChange={(v) => {
                  if (v[0] === "keep" || v[0] === "best") onAlbumModeChange(v[0])
                }}
              >
                <ToggleGroupItem value="keep">베스트 + 보관</ToggleGroupItem>
                <ToggleGroupItem value="best">베스트만</ToggleGroupItem>
              </ToggleGroup>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      {/* Export actions */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Card size="sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ImageIcon className="size-4 text-muted-foreground" />
              공유용 요약 카드
            </CardTitle>
            <CardDescription>1080×1350 PNG · 카톡·인스타 공유</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              id="expCard"
              type="button"
              className="w-full"
              disabled={busy !== null}
              onClick={handleExportCard}
            >
              {busy === "card" ? <Spinner data-icon="inline-start" /> : <Share2Icon data-icon="inline-start" />}
              요약 카드 만들기
            </Button>
          </CardContent>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileCode2Icon className="size-4 text-muted-foreground" />
              단독 HTML 여행 앨범
            </CardTitle>
            <CardDescription>사진·지도가 담긴 오프라인 파일 하나</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              id="expHtml"
              type="button"
              variant="outline"
              className="w-full"
              disabled={busy !== null}
              onClick={handleExportHtml}
            >
              {busy === "html" ? <Spinner data-icon="inline-start" /> : <DownloadIcon data-icon="inline-start" />}
              HTML 앨범 저장
            </Button>
          </CardContent>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderArchiveIcon className="size-4 text-muted-foreground" />
              정리된 사진 ZIP
            </CardTitle>
            <CardDescription>Day·시간·장소별 폴더와 파일 이름</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              id="expZip"
              type="button"
              variant="outline"
              className="w-full"
              disabled={busy !== null}
              onClick={handleExportZip}
            >
              {busy === "zip" ? <Spinner data-icon="inline-start" /> : <DownloadIcon data-icon="inline-start" />}
              ZIP 다운로드
            </Button>
          </CardContent>
        </Card>
      </div>

      {exportMsg && (
        <p id="exportMsg" className="text-xs text-muted-foreground" aria-live="polite">
          {exportMsg}
        </p>
      )}

      {/* Magazine Editorial Preview */}
      {list.length === 0 ? (
        <Card>
          <CardContent>
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <StarIcon />
                </EmptyMedia>
                <EmptyTitle>앨범에 넣을 사진이 없어요</EmptyTitle>
                <EmptyDescription>
                  선별 탭에서 베스트 컷을 고르거나 &apos;베스트 + 보관&apos;으로 바꿔 보세요.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      ) : (
        <Card id="albumPreview" className="overflow-hidden py-0">
          {/* Editorial Cover */}
          <div className="bg-primary px-5 py-7 text-primary-foreground sm:px-8 sm:py-10">
            <p className="text-[11px] font-semibold tracking-[0.22em] uppercase opacity-75">
              TRIP LOG · 여행 기록
            </p>
            <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight sm:text-4xl">
              {title || "나의 여행"}
            </h2>
            <p className="mt-1.5 text-sm opacity-80">
              {[periodText(trip), summary].filter(Boolean).join(" · ")}
            </p>

            {hero && (
              <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => onOpenPhoto(hero.id)}
                  className="aspect-4/3 overflow-hidden rounded-xl sm:col-span-2"
                >
                  {hero.thumb && <img src={hero.thumb} alt="" className="size-full object-cover" />}
                </button>
                {side.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-1">
                    {side.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onOpenPhoto(p.id)}
                        className="aspect-4/3 overflow-hidden rounded-xl"
                      >
                        {p.thumb && <img src={p.thumb} alt="" className="size-full object-cover" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                [trip.days.length + "일", "여행 기간"],
                [list.length + "장", "앨범 사진"],
                [stopsCount + "곳", "방문 장소"],
                [kmText, "이동 거리"],
              ].map(([val, lbl]) => (
                <div key={lbl} className="rounded-lg bg-primary-foreground/10 px-3 py-2.5">
                  <div className="text-lg font-bold tabular-nums">{val}</div>
                  <div className="text-xs opacity-75">{lbl}</div>
                </div>
              ))}
            </div>
          </div>

          <CardContent className="flex flex-col gap-6 px-5 py-6 sm:px-8">
            {/* Route SVG */}
            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold tracking-[0.16em] text-muted-foreground uppercase">
                ROUTE · 이동 경로
              </p>
              <div
                className="overflow-hidden rounded-xl border"
                dangerouslySetInnerHTML={{
                  __html: routeSvg(trip, { width: 900, height: 420, dark: false }),
                }}
              />
            </div>

            <Separator />

            {/* Days */}
            {trip.days.map((d) => {
              const dp = d.photos.filter(include)
              return (
                <section key={d.key} className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2.5">
                      <h3 className="font-heading text-xl font-bold tracking-tight">Day {d.index + 1}</h3>
                      <span className="text-sm text-muted-foreground">{fmtDateKo(d.date)}</span>
                    </div>
                    <Badge variant="secondary">사진 {dp.length}장</Badge>
                  </div>

                  <Input
                    value={dayNotes[d.key] || ""}
                    maxLength={200}
                    placeholder={"Day " + (d.index + 1) + " 기록 남기기…"}
                    aria-label={"Day " + (d.index + 1) + " 기록"}
                    onChange={(e) => onDayNoteChange(d.key, e.target.value)}
                  />

                  {dp.length === 0 ? (
                    <p className="text-xs text-muted-foreground">이 날 앨범에 넣을 사진이 없어요.</p>
                  ) : (
                    <div className="flex flex-col gap-5">
                      {d.stops.map((s) => {
                        const sp = s.photos.filter(include)
                        if (!sp.length) return null
                        return (
                          <div key={s.key} className="flex flex-col gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="flex size-5 items-center justify-center rounded-full text-[11px] font-bold text-white"
                                style={{ background: dayColor(d.index) }}
                              >
                                {s.num ?? "·"}
                              </span>
                              <span className="font-semibold">{stopLabel(s)}</span>
                              <span className="text-xs text-muted-foreground tabular-nums">
                                {fmtTime(s.start)}
                                {s.photos.length > 1 ? " – " + fmtTime(s.end) : ""}
                              </span>
                              {s.lat == null && <Badge variant="outline">위치 없음</Badge>}
                              {s.memo && <span className="text-xs italic text-muted-foreground">“{s.memo}”</span>}
                            </div>

                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                              {sp.map((p, i) => (
                                <figure
                                  key={p.id}
                                  onClick={() => onOpenPhoto(p.id)}
                                  className={
                                    i === 0 && sp.length >= 3 && p.status === "best"
                                      ? "relative col-span-2 row-span-2 cursor-pointer overflow-hidden rounded-xl border bg-muted"
                                      : "relative aspect-4/3 cursor-pointer overflow-hidden rounded-xl border bg-muted"
                                  }
                                >
                                  {p.thumb && (
                                    <img
                                      src={p.thumb}
                                      alt=""
                                      loading="lazy"
                                      className="size-full object-cover transition-transform duration-300 hover:scale-105"
                                    />
                                  )}
                                  {p.status === "best" && (
                                    <Badge variant="default" className="absolute top-1.5 right-1.5">
                                      ★
                                    </Badge>
                                  )}
                                  <figcaption className="absolute bottom-1.5 left-1.5 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white tabular-nums">
                                    {fmtTime(p.date)}
                                  </figcaption>
                                </figure>
                              ))}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </section>
              )
            })}
          </CardContent>
        </Card>
      )}

      {/* Summary Card Modal */}
      <Dialog open={cardModalOpen} onOpenChange={setCardModalOpen}>
        <DialogContent id="cardModal" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>공유용 요약 카드</DialogTitle>
          </DialogHeader>
          {cardUrl && (
            <img
              id="cardImg"
              src={cardUrl}
              alt="여행 요약 카드 미리보기"
              className="w-full rounded-lg border"
            />
          )}
          <DialogFooter>
            {canShareCard && (
              <Button id="cardShare" type="button" onClick={handleShareCard}>
                <Share2Icon data-icon="inline-start" />
                공유하기
              </Button>
            )}
            <Button
              id="cardSave"
              type="button"
              variant={canShareCard ? "outline" : "default"}
              onClick={() => cardBlob && download(cardBlob, safeName(title || "나의 여행") + "_요약카드.png")}
            >
              <DownloadIcon data-icon="inline-start" />
              PNG 저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

import { useEffect, useRef } from "react"
import { MapPinIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { dayColor, fmtTime, hasLeaflet, routeSvg, stopLabel } from "@/lib/trip/map"
import type { TripData } from "@/lib/trip/types"

interface MapPanelProps {
  trip: TripData
  dayFilter: "all" | number
  onDayFilter: (v: "all" | number) => void
  onOpenPhoto: (id: string) => void
  onStopChange: (key: string, field: "name" | "memo", value: string) => void
  onGeocode: () => void
  geoBusy: boolean
  geoProgress: string
  active: boolean
}

function esc(s: string) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c))
}

export function MapPanel({
  trip,
  dayFilter,
  onDayFilter,
  onOpenPhoto,
  onStopChange,
  onGeocode,
  geoBusy,
  geoProgress,
  active,
}: MapPanelProps) {
  const mapElRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<any>(null)
  const layerRef = useRef<any>(null)
  const onOpenRef = useRef(onOpenPhoto)
  onOpenRef.current = onOpenPhoto

  const leafletReady = hasLeaflet()
  const gpsCount = trip.sorted.filter((p) => p.lat != null).length
  const noGpsCount = trip.sorted.length - gpsCount

  useEffect(() => {
    if (!active || !leafletReady || !mapElRef.current) return
    const L = window.L
    if (!mapRef.current) {
      const m = L.map(mapElRef.current, { scrollWheelZoom: true, zoomControl: true })
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 기여자',
      }).addTo(m)
      layerRef.current = L.layerGroup().addTo(m)
      m.setView([36.4, 127.8], 7)
      mapRef.current = m
    }
    const m = mapRef.current
    const layer = layerRef.current
    layer.clearLayers()

    const pts: [number, number][] = []
    for (const d of trip.days) {
      if (dayFilter !== "all" && d.index !== dayFilter) continue
      const color = dayColor(d.index)
      const line = d.photos.filter((p) => p.lat != null && p.lon != null).map((p) => [p.lat!, p.lon!])
      if (line.length > 1) {
        L.polyline(line, { color, weight: 4, opacity: 0.85 }).addTo(layer)
      }
      for (const s of d.stops) {
        if (s.lat == null || s.lon == null) continue
        const cover = s.photos.find((p) => p.thumb && p.status !== "exclude") || s.photos.find((p) => p.thumb) || s.photos[0]
        const img = cover.thumb
          ? '<img src="' + cover.thumb + '" alt="">'
          : '<div style="width:50px;height:50px;border-radius:12px;background:#333"></div>'
        const icon = L.divIcon({
          className: "mk",
          iconSize: [54, 54],
          iconAnchor: [27, 27],
          popupAnchor: [0, -28],
          html:
            '<div class="mk-stop" style="--c:' +
            color +
            '">' +
            img +
            "<b>" +
            s.num +
            "</b>" +
            (s.photos.length > 1 ? '<span class="cnt">' + s.photos.length + "</span>" : "") +
            "</div>",
        })
        const marker = L.marker([s.lat, s.lon], { icon, title: stopLabel(s) }).addTo(layer)
        const time = fmtTime(s.start) + (s.photos.length > 1 ? " – " + fmtTime(s.end) : "")
        marker.bindPopup(
          '<div class="pop">' +
            (cover.thumb ? '<img src="' + cover.thumb + '" alt="" data-open="' + cover.id + '">' : "") +
            "<b>" +
            esc(stopLabel(s)) +
            "</b><span>Day " +
            (d.index + 1) +
            " · " +
            time +
            " · 사진 " +
            s.photos.length +
            "장</span></div>"
        )
        marker.on("popupopen", (e: any) => {
          const im = e.popup.getElement()?.querySelector("[data-open]")
          if (im) im.addEventListener("click", () => onOpenRef.current(cover.id))
        })
        pts.push([s.lat, s.lon])
      }
    }

    const timer = setTimeout(() => {
      m.invalidateSize()
      if (pts.length === 1) m.setView(pts[0], 14)
      else if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 15 })
    }, 60)

    return () => clearTimeout(timer)
  }, [active, leafletReady, trip, dayFilter])

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
        layerRef.current = null
      }
    }
  }, [])

  const filteredStops = trip.stops.filter((s) => dayFilter === "all" || s.dayIndex === dayFilter)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="max-w-full overflow-x-auto pb-0.5">
          <ToggleGroup
            variant="outline"
            size="sm"
            value={[String(dayFilter)]}
            onValueChange={(v) => {
              if (!v[0]) return
              onDayFilter(v[0] === "all" ? "all" : Number(v[0]))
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

        <Button
          id="btnGeo"
          type="button"
          variant="outline"
          size="sm"
          disabled={geoBusy || gpsCount === 0}
          onClick={onGeocode}
        >
          {geoBusy ? <Spinner data-icon="inline-start" /> : <MapPinIcon data-icon="inline-start" />}
          {geoBusy ? geoProgress || "장소명 찾는 중…" : "장소명 자동 채우기"}
        </Button>
      </div>

      <Card className="overflow-hidden py-0">
        {leafletReady ? (
          <div id="map" ref={mapElRef} className="h-[54vh] min-h-[320px] max-h-[600px] w-full bg-muted" />
        ) : (
          <div
            id="mapFallback"
            className="p-4"
            dangerouslySetInnerHTML={{
              __html: routeSvg(trip, { dayFilter, dark: false }),
            }}
          />
        )}
      </Card>

      <p className="text-xs text-muted-foreground">
        {leafletReady
          ? gpsCount > 0
            ? "지도 데이터 © OpenStreetMap 기여자 · 마커를 누르면 그 장소의 사진이 보여요."
            : "위치 정보(GPS)가 있는 사진이 없어요. 타임라인에서 날짜별로 정리해 두었어요."
          : "지도 라이브러리를 불러오지 못해 경로 그림으로 보여드려요."}
      </p>

      <div className="flex flex-col gap-2">
        {filteredStops.map((s) => {
          const cover = s.photos.find((p) => p.thumb) || s.photos[0]
          return (
            <Card key={s.key} size="sm" className="stoprow">
              <CardContent className="flex flex-wrap items-center gap-3 sm:flex-nowrap">
                <span
                  className="flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ background: dayColor(s.dayIndex) }}
                >
                  {s.num ?? "·"}
                </span>
                {cover?.thumb && (
                  <button
                    type="button"
                    onClick={() => onOpenPhoto(cover.id)}
                    className="size-12 shrink-0 overflow-hidden rounded-lg border bg-muted"
                  >
                    <img src={cover.thumb} alt="" className="size-full object-cover" />
                  </button>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Input
                    value={s.name}
                    maxLength={40}
                    aria-label="장소 이름"
                    placeholder={s.autoName || (s.lat == null ? "위치 없음" : "장소 " + s.num + " (이름 입력)")}
                    onChange={(e) => onStopChange(s.key, "name", e.target.value)}
                    className="h-8 font-medium"
                  />
                  <Input
                    value={s.memo}
                    maxLength={120}
                    aria-label="장소 메모"
                    placeholder="장소 메모 남기기…"
                    onChange={(e) => onStopChange(s.key, "memo", e.target.value)}
                    className="h-7 text-xs text-muted-foreground"
                  />
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 text-right text-xs text-muted-foreground tabular-nums">
                  <span>
                    Day {s.dayIndex + 1} · {fmtTime(s.start)}
                  </span>
                  <div className="flex items-center gap-1">
                    <Badge variant="secondary">{s.photos.length}장</Badge>
                    {s.lat == null && <Badge variant="outline">위치 없음</Badge>}
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
        {noGpsCount > 0 && (
          <p className="text-xs text-muted-foreground">
            위치 정보가 없는 사진 {noGpsCount}장은 시간상 가까운 장소에 넣거나 &apos;위치 없음&apos;으로 표시했어요.
          </p>
        )}
      </div>
    </div>
  )
}

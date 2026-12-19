// 트립로그 · 지도(Leaflet)와 날짜·장소 묶기

export const DAY_COLORS = ["#f2a93b", "#27c3de", "#e86a92", "#7ccf5a", "#a78bfa", "#fb923c", "#38bdf8", "#facc15"];
export const dayColor = (i) => DAY_COLORS[i % DAY_COLORS.length];

export function haversineKm(aLat, aLon, bLat, bLon) {
  const R = 6371, toRad = Math.PI / 180;
  const dLat = (bLat - aLat) * toRad, dLon = (bLon - aLon) * toRad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * toRad) * Math.cos(bLat * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function pad2(n) { return String(n).padStart(2, "0"); }
export function dateKey(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
export function fmtDateKo(d) {
  const w = ["일", "월", "화", "수", "목", "금", "토"][d.getDay()];
  return d.getFullYear() + "년 " + (d.getMonth() + 1) + "월 " + d.getDate() + "일 (" + w + ")";
}
export function fmtTime(d) { return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }

/**
 * 시간순 사진을 Day(달력 날짜)와 스팟(장소)으로 묶어요.
 * 새 스팟: 현재 스팟 중심에서 300m 넘게 떨어졌거나, 바로 앞 사진과 45분 넘게 차이 날 때.
 * GPS 없는 사진은 시간상 가까운 스팟에 넣고 noGps로 표시해요.
 */
export function buildTrip(photos, stopNames) {
  const sorted = photos.slice().sort((a, b) => a.time - b.time || a.order - b.order);
  const days = [];
  let day = null;
  for (const p of sorted) {
    const key = dateKey(p.date);
    if (!day || day.key !== key) { day = { key, index: days.length, date: p.date, photos: [], stops: [] }; days.push(day); }
    p.dayIndex = day.index;
    day.photos.push(p);
  }
  const stops = [];
  for (const d of days) {
    let cur = null, prev = null;
    const pendingNoGps = [];
    for (const p of d.photos) {
      const hasGps = p.lat != null;
      if (!hasGps) {
        if (cur && prev && p.time - prev.time <= 45 * 60000) { cur.photos.push(p); p.stop = cur; prev = p; }
        else if (cur && !prev) { cur.photos.push(p); p.stop = cur; }
        else pendingNoGps.push(p);
        continue;
      }
      let newStop = !cur || cur.lat == null;
      if (cur && cur.lat != null) {
        const dist = haversineKm(cur.lat, cur.lon, p.lat, p.lon) * 1000;
        const gap = prev ? p.time - prev.time : 0;
        newStop = dist > 300 || gap > 45 * 60000;
      }
      if (newStop) {
        cur = { id: stops.length, dayIndex: d.index, photos: [], lat: 0, lon: 0, n: 0 };
        stops.push(cur); d.stops.push(cur);
        if (pendingNoGps.length) {
          // 앞에 있던 위치 없는 사진: 45분 안이면 이 스팟에, 아니면 따로 '위치 없음' 스팟
          const near = pendingNoGps.filter((q) => p.time - q.time <= 45 * 60000);
          const far = pendingNoGps.filter((q) => p.time - q.time > 45 * 60000);
          if (far.length) {
            const s0 = { id: stops.length, dayIndex: d.index, photos: far, lat: null, lon: null, n: 0 };
            stops.push(s0); d.stops.push(s0); far.forEach((q) => { q.stop = s0; });
          }
          near.forEach((q) => { cur.photos.push(q); q.stop = cur; });
          pendingNoGps.length = 0;
        }
      }
      cur.photos.push(p); p.stop = cur;
      cur.n++; cur.lat += (p.lat - cur.lat) / cur.n; cur.lon += (p.lon - cur.lon) / cur.n;
      prev = p;
    }
    if (pendingNoGps.length) {
      if (cur && prev && pendingNoGps[0].time - prev.time <= 45 * 60000) {
        pendingNoGps.forEach((q) => { cur.photos.push(q); q.stop = cur; });
      } else {
        const s0 = { id: stops.length, dayIndex: d.index, photos: pendingNoGps.slice(), lat: null, lon: null, n: 0 };
        stops.push(s0); d.stops.push(s0); pendingNoGps.forEach((q) => { q.stop = s0; });
      }
    }
    for (const s of d.stops) s.photos.sort((a, b) => a.time - b.time);
  }
  // 스팟 번호(위치 있는 것만)와 이름
  let num = 0;
  stops.forEach((s) => {
    s.num = s.lat != null ? ++num : null;
    s.key = s.lat != null ? s.lat.toFixed(3) + "," + s.lon.toFixed(3) : "nogps-" + s.dayIndex + "-" + s.id;
    const saved = stopNames && stopNames[s.key];
    s.name = saved && saved.name != null ? saved.name : "";
    s.memo = saved && saved.memo != null ? saved.memo : "";
    s.autoName = saved && saved.auto ? saved.auto : "";
    s.start = s.photos[0].date; s.end = s.photos[s.photos.length - 1].date;
  });
  // 이동 거리: 시간순 GPS 사진 사이 거리 합
  let dist = 0, last = null;
  const dayDist = days.map(() => 0);
  for (const p of sorted) {
    if (p.lat == null) continue;
    if (last) { const k = haversineKm(last.lat, last.lon, p.lat, p.lon); dist += k; dayDist[p.dayIndex] += k; }
    last = p;
  }
  return { days, stops, distanceKm: dist, dayDist, sorted };
}

export function stopLabel(s) {
  if (s.name) return s.name;
  if (s.autoName) return s.autoName;
  if (s.lat == null) return "위치 없음";
  return "장소 " + s.num;
}

/* ---------------- Leaflet 지도 ---------------- */
let map = null, layer = null, tileFailed = 0, tileLoaded = 0;

export function hasLeaflet() { return typeof window.L !== "undefined" && window.L && window.L.map; }

export function ensureMap(el) {
  if (!hasLeaflet()) return null;
  if (map) { setTimeout(() => map.invalidateSize(), 50); return map; }
  map = L.map(el, { scrollWheelZoom: true, zoomControl: true, tap: true });
  const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 기여자',
  });
  tiles.on("tileerror", () => { tileFailed++; });
  tiles.on("tileload", () => { tileLoaded++; });
  tiles.addTo(map);
  layer = L.layerGroup().addTo(map);
  map.setView([36.4, 127.8], 7);
  return map;
}

function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

export function renderMap(trip, dayFilter, onOpenPhoto) {
  if (!map) return;
  layer.clearLayers();
  const pts = [];
  for (const d of trip.days) {
    if (dayFilter !== "all" && d.index !== dayFilter) continue;
    const color = dayColor(d.index);
    const line = d.photos.filter((p) => p.lat != null).map((p) => [p.lat, p.lon]);
    if (line.length > 1) {
      L.polyline(line, { color, weight: 4, opacity: 0.85, dashArray: null }).addTo(layer);
    }
    for (const s of d.stops) {
      if (s.lat == null) continue;
      const cover = s.photos.find((p) => p.thumb && p.status !== "exclude") || s.photos.find((p) => p.thumb) || s.photos[0];
      const img = cover.thumb ? '<img src="' + cover.thumb + '" alt="">' : '<div style="width:50px;height:50px;border-radius:12px;background:#333"></div>';
      const icon = L.divIcon({
        className: "mk", iconSize: [54, 54], iconAnchor: [27, 27], popupAnchor: [0, -28],
        html: '<div class="mk-stop" style="--c:' + color + '">' + img + "<b>" + s.num + "</b>" + (s.photos.length > 1 ? '<span class="cnt">' + s.photos.length + "</span>" : "") + "</div>",
      });
      const m = L.marker([s.lat, s.lon], { icon, title: stopLabel(s) }).addTo(layer);
      const time = fmtTime(s.start) + (s.photos.length > 1 ? " – " + fmtTime(s.end) : "");
      m.bindPopup('<div class="pop">' + (cover.thumb ? '<img src="' + cover.thumb + '" alt="" data-open="' + cover.id + '">' : "") +
        "<b>" + esc(stopLabel(s)) + "</b><span>Day " + (d.index + 1) + " · " + time + " · 사진 " + s.photos.length + "장</span></div>");
      m.on("popupopen", (e) => {
        const im = e.popup.getElement().querySelector("[data-open]");
        if (im) im.addEventListener("click", () => onOpenPhoto && onOpenPhoto(cover.id));
      });
      pts.push([s.lat, s.lon]);
    }
  }
  map.invalidateSize();
  if (pts.length === 1) map.setView(pts[0], 14);
  else if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 15 });
  return pts.length;
}

export function mapTilesOk() { return tileLoaded > 0 || tileFailed === 0; }

/** 지도 라이브러리가 없을 때나 앨범용: 경로를 SVG로 그려요. */
export function routeSvg(trip, opts = {}) {
  const W = opts.width || 800, H = opts.height || 460, pad = 48;
  const dark = !!opts.dark;
  const short = (s) => { const l = stopLabel(s); return opts.shortLabels ? l.split(" · ")[0] : l; };
  const stops = trip.stops.filter((s) => s.lat != null && (opts.dayFilter == null || opts.dayFilter === "all" || s.dayIndex === opts.dayFilter));
  const bg = dark ? "#1b2230" : "#ece5d8";
  const text = dark ? "#e8ecf2" : "#3a332a";
  if (!stops.length) return '<svg class="route-svg" viewBox="0 0 ' + W + " " + H + '" xmlns="http://www.w3.org/2000/svg"><rect width="' + W + '" height="' + H + '" fill="' + bg + '" rx="14"/><text x="' + W / 2 + '" y="' + H / 2 + '" text-anchor="middle" fill="' + text + '" font-size="18">위치 정보가 있는 사진이 없어요</text></svg>';
  const lat0 = stops.reduce((a, s) => a + s.lat, 0) / stops.length;
  const kx = Math.cos(lat0 * Math.PI / 180);
  const xs = stops.map((s) => s.lon * kx), ys = stops.map((s) => -s.lat);
  let minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const spanX = Math.max(maxX - minX, 1e-4), spanY = Math.max(maxY - minY, 1e-4);
  const scale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY);
  const ox = (W - spanX * scale) / 2, oy = (H - spanY * scale) / 2;
  const P = (s) => [ox + (s.lon * kx - minX) * scale, oy + (-s.lat - minY) * scale];
  let out = '<svg class="route-svg" viewBox="0 0 ' + W + " " + H + '" xmlns="http://www.w3.org/2000/svg" font-family="Pretendard, Noto Sans KR, sans-serif">';
  out += '<rect width="' + W + '" height="' + H + '" fill="' + bg + '" rx="14"/>';
  // 격자 느낌
  out += '<g stroke="' + (dark ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.05)") + '" stroke-width="1">';
  for (let x = 0; x < W; x += 50) out += '<path d="M' + x + " 0V" + H + '"/>';
  for (let y = 0; y < H; y += 50) out += '<path d="M0 ' + y + "H" + W + '"/>';
  out += "</g>";
  const byDay = new Map();
  stops.forEach((s) => { if (!byDay.has(s.dayIndex)) byDay.set(s.dayIndex, []); byDay.get(s.dayIndex).push(s); });
  for (const [di, list] of byDay) {
    if (list.length < 2) continue;
    const d = list.map((s, i) => (i ? "L" : "M") + P(s).map((v) => v.toFixed(1)).join(" ")).join(" ");
    out += '<path d="' + d + '" fill="none" stroke="' + dayColor(di) + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 9" opacity=".95"/>';
  }
  for (const s of stops) {
    const [x, y] = P(s);
    out += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="15" fill="' + dayColor(s.dayIndex) + '" stroke="#fff" stroke-width="3"/>';
    out += '<text x="' + x.toFixed(1) + '" y="' + (y + 5).toFixed(1) + '" text-anchor="middle" font-size="14" font-weight="800" fill="#15181d">' + s.num + "</text>";
    out += '<text x="' + x.toFixed(1) + '" y="' + (y - 22).toFixed(1) + '" text-anchor="middle" font-size="14" font-weight="700" fill="' + text + '" paint-order="stroke" stroke="' + bg + '" stroke-width="4">' + esc(short(s)) + "</text>";
  }
  // 범례
  let lx = 16;
  for (const di of byDay.keys()) {
    out += '<circle cx="' + (lx + 7) + '" cy="' + (H - 18) + '" r="7" fill="' + dayColor(di) + '"/><text x="' + (lx + 20) + '" y="' + (H - 13) + '" font-size="13" fill="' + text + '">Day ' + (di + 1) + "</text>";
    lx += 80;
  }
  out += "</svg>";
  return out;
}

/* ---------------- 장소명 (Nominatim) ---------------- */
let lastReq = 0;
export async function reverseGeocode(lat, lon) {
  const wait = 1100 - (Date.now() - lastReq);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastReq = Date.now();
  const url = "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=" + lat.toFixed(6) + "&lon=" + lon.toFixed(6) + "&zoom=16&accept-language=ko";
  const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), 12000) : null;
  try {
    const res = await fetch(url, { headers: { Accept: "application/json" }, signal: ctl ? ctl.signal : undefined });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const j = await res.json();
    const a = j.address || {};
    const local = a.suburb || a.village || a.neighbourhood || a.quarter || a.hamlet || a.town || a.city_district || a.city || a.county || "";
    const name = j.name || a.tourism || a.beach || a.natural || a.peak || a.attraction || "";
    if (name && local && name !== local) return local + " · " + name;
    return name || local || (j.display_name || "").split(",")[0] || "";
  } finally { if (timer) clearTimeout(timer); }
}

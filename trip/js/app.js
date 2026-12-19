// 트립로그 · 여행 사진 정리 — 메인 앱
import { readMeta, isHeic } from "./exif.js";
import { decodeFile, makeThumb, analyzeAll, classify } from "./analyzer.js";
import { makeSampleTrip } from "./samples.js";
import {
  buildTrip, dayColor, stopLabel, fmtDateKo, fmtTime, dateKey, ensureMap, renderMap, hasLeaflet, routeSvg, reverseGeocode,
} from "./map.js";
import { renderCard, buildHtmlAlbum, buildZip, download, safeName, esc, periodText } from "./exporter.js";

const $ = (id) => document.getElementById(id);
const APP_VERSION = 1;

const state = {
  photos: [],
  trip: null,
  tab: "timeline",
  dayFilter: "all",
  cullFilter: "all",
  hideExcluded: false,
  blurSens: 50,
  dupSens: 50,
  groups: [],
  title: "",
  summary: "",
  titleEdited: false,
  stopNames: {},   // key -> {name, memo, auto}
  dayNotes: {},    // day key -> note
  albumMode: "keep",
  sample: false,
  analyzing: false,
  analyzed: false,
  order: 0,
};

/* ---------------- 유틸 ---------------- */
let toastTimer = null;
function toast(msg, ms = 2600) {
  const t = $("toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
function sensLabel(v) { return v < 30 ? "약하게" : v < 70 ? "보통" : "강하게"; }
function statusLabel(s) { return s === "best" ? "★ 베스트" : s === "exclude" ? "✕ 제외" : "✓ 보관"; }
const byId = (id) => state.photos.find((p) => p.id === id);
function isImageFile(f) {
  return (f.type && f.type.startsWith("image/")) || /\.(jpe?g|png|gif|webp|heic|heif|bmp|avif)$/i.test(f.name || "");
}
function sharpText(p) {
  if (p.sharp == null) return p.analysisFailed ? "분석 불가" : "분석 전";
  return "선명도 " + (p.sharp >= 100 ? Math.round(p.sharp) : p.sharp.toFixed(1));
}

/* ---------------- 사진 추가 ---------------- */
async function addFiles(fileList, opts = {}) {
  const files = Array.from(fileList || []).filter(isImageFile);
  if (!files.length) { toast("사진 파일을 찾지 못했어요."); return; }
  showWork();
  const bar = $("loadbar"); bar.hidden = false;
  let failed = 0;
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    $("loadMsg").textContent = "사진을 읽는 중… (" + (i + 1) + "/" + files.length + ")";
    $("loadPct").textContent = Math.round(((i + 1) / files.length) * 100) + "%";
    $("loadFill").style.width = ((i + 1) / files.length) * 100 + "%";
    const dup = state.photos.some((p) => p.name === file.name && p.size === file.size && p.lastModified === file.lastModified);
    if (dup) continue;
    const meta = opts.metaList ? opts.metaList[i] : await readMeta(file);
    const p = {
      id: "p" + (++state.order), order: state.order, file, name: file.name, size: file.size, lastModified: file.lastModified,
      date: meta.date, time: meta.date.getTime(), dateFromExif: meta.dateFromExif, lat: meta.lat, lon: meta.lon,
      thumb: null, status: "keep", analysis: null, sample: !!opts.sample, heic: isHeic(file), decodedFail: false,
    };
    const dec = await decodeFile(file);
    if (dec) {
      p.width = dec.width; p.height = dec.height;
      try { p.thumb = await makeThumb(dec.source, dec.width, dec.height, 420); } catch (e) { p.thumb = null; }
      dec.release();
    } else { p.decodedFail = true; failed++; }
    state.photos.push(p);
    if (i % 4 === 3) rebuild(false);
    await new Promise((r) => setTimeout(r, 0));
  }
  bar.hidden = true;
  state.analyzed = false;
  rebuild(true);
  if (failed) toast(failed + "장은 미리보기를 만들 수 없어요(브라우저가 지원하지 않는 형식). 정보만 정리하고 원본은 그대로 내보내요.", 4500);
  runAnalysis();
}

async function loadSample() {
  if (state.photos.length && !confirm("지금 사진을 비우고 샘플 여행을 불러올까요?")) return;
  clearAll(true);
  showWork();
  const bar = $("loadbar"); bar.hidden = false;
  $("loadMsg").textContent = "샘플 여행 사진을 만드는 중…";
  const samples = await makeSampleTrip((d, n) => { $("loadFill").style.width = (d / n) * 50 + "%"; });
  state.sample = true;
  state.title = "제주 2박 3일 여행"; state.summary = "성산일출봉 일출부터 협재 노을까지"; state.titleEdited = true;
  await addFiles(samples.map((s) => s.file), { metaList: samples.map((s) => s.meta), sample: true });
}

function clearAll(silent) {
  for (const p of state.photos) {
    if (p.thumb) URL.revokeObjectURL(p.thumb);
    if (p.fullUrl) URL.revokeObjectURL(p.fullUrl);
  }
  state.photos = []; state.trip = null; state.groups = []; state.analyzed = false;
  state.stopNames = {}; state.dayNotes = {}; state.dayFilter = "all"; state.cullFilter = "all";
  if (!silent) { state.title = ""; state.summary = ""; state.titleEdited = false; state.sample = false; }
  closeQuick(); closeLightbox();
}

function showWork() {
  $("welcome").hidden = true; $("work").hidden = false;
  $("btnAdd").hidden = false; $("btnReset").hidden = false;
}
function showWelcome() {
  $("welcome").hidden = false; $("work").hidden = true;
  $("btnAdd").hidden = true; $("btnReset").hidden = true;
}

/* ---------------- 분석 ---------------- */
async function runAnalysis() {
  if (state.analyzing) { state.rerun = true; return; }
  state.analyzing = true;
  const bar = $("analyzeBar"); bar.hidden = false;
  const todo = state.photos.filter((p) => !p.analysis && !p.analysisFailed);
  await analyzeAll(todo, async (p) => {
    if (p.thumb) { // 썸네일에서 분석하면 메모리를 적게 써요
      const img = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = p.thumb; });
      if (img) return { source: img, width: img.naturalWidth, height: img.naturalHeight, release() {} };
    }
    return decodeFile(p.file);
  }, (d, n) => {
    $("analyzeMsg").textContent = "흔들림·중복 분석 중… (" + d + "/" + n + ")";
    $("analyzePct").textContent = Math.round((d / n) * 100) + "%";
    $("analyzeFill").style.width = (d / n) * 100 + "%";
  });
  bar.hidden = true;
  state.analyzing = false;
  state.analyzed = true;
  reclassify();
  if (state.rerun) { state.rerun = false; if (state.photos.some((p) => !p.analysis && !p.analysisFailed)) runAnalysis(); }
}

function reclassify() {
  const r = classify(state.photos, state.blurSens, state.dupSens);
  state.groups = r.groups;
  renderAll();
}

/* ---------------- 묶기 & 렌더 ---------------- */
function rebuild(render) {
  state.trip = buildTrip(state.photos, state.stopNames);
  if (!state.titleEdited) {
    const t = state.trip;
    state.title = t.days.length ? (t.days.length > 1 ? t.days.length + "일간의 여행" : "하루 여행") : "";
  }
  if (render !== false) renderAll();
}

function renderAll() {
  if (!state.trip) return;
  renderStats();
  renderDayChips();
  if (state.tab === "timeline") renderTimeline();
  if (state.tab === "map") renderMapView();
  if (state.tab === "cull") renderCull();
  if (state.tab === "album") renderAlbum();
}

function renderStats() {
  const t = state.trip, ps = state.photos;
  const best = ps.filter((p) => p.status === "best").length;
  const excl = ps.filter((p) => p.status === "exclude").length;
  const nogps = ps.filter((p) => p.lat == null).length;
  const blur = ps.filter((p) => p.blurry).length;
  const items = [
    [ps.length + "장", "전체 사진"],
    [t.days.length + "일", "여행 기간"],
    [t.stops.filter((s) => s.lat != null).length + "곳", "방문 장소"],
    [(t.distanceKm >= 100 ? Math.round(t.distanceKm) : t.distanceKm.toFixed(1)) + " km", "이동 거리"],
    [best + "장", "베스트 ★"],
    [excl + "장", "제외"],
    [state.groups.length + "묶음", "중복 그룹"],
    [blur + "장", "흔들림 의심"],
  ];
  if (nogps) items.push([nogps + "장", "위치 없음"]);
  $("stats").innerHTML = items.map(([b, s]) => '<div class="stat"><b>' + b + "</b><span>" + s + "</span></div>").join("");
}

function dayChipsHtml() {
  const t = state.trip;
  let h = '<button class="chip' + (state.dayFilter === "all" ? " on" : "") + '" data-day="all" type="button">전체</button>';
  for (const d of t.days) {
    h += '<button class="chip' + (state.dayFilter === d.index ? " on" : "") + '" data-day="' + d.index + '" type="button" style="--c:' + dayColor(d.index) + '"><span class="dot"></span>Day ' + (d.index + 1) + '<span class="n">' + d.photos.length + "</span></button>";
  }
  return h;
}
function renderDayChips() {
  $("dayChipsTL").innerHTML = dayChipsHtml();
  $("dayChipsMap").innerHTML = dayChipsHtml();
}

function badgesHtml(p, opts = {}) {
  let h = "";
  if (p.status === "best") h += '<span class="badge best">★ 베스트</span>';
  if (p.status === "exclude") h += '<span class="badge excl">제외</span>';
  if (p.dupRecommended && p.status !== "best") h += '<span class="badge rec">추천</span>';
  if (p.dupGroup) h += '<span class="badge dup">중복 ' + p.dupGroup + "</span>";
  if (p.blurry) h += '<span class="badge blur">흔들림 의심</span>';
  if (p.exposure === "dark") h += '<span class="badge expo">어두움</span>';
  if (p.exposure === "bright") h += '<span class="badge expo">너무 밝음</span>';
  if (p.lat == null && !opts.hideNoGps) h += '<span class="badge nogps">위치 없음</span>';
  if (p.decodedFail) h += '<span class="badge">미리보기 불가</span>';
  return h;
}

function cardHtml(p, opts = {}) {
  return '<div class="card st-' + p.status + '" data-id="' + p.id + '" tabindex="0" role="button" aria-label="' + esc(p.name) + " " + fmtTime(p.date) + '">' +
    (p.thumb ? '<img src="' + p.thumb + '" alt="" loading="lazy" decoding="async">' : '<div style="display:grid;place-items:center;height:100%;color:#889;font-size:12px;padding:6px;text-align:center">' + esc(p.heic ? "HEIC 미리보기 불가" : "미리보기 없음") + "</div>") +
    '<div class="badges">' + badgesHtml(p, opts) + "</div>" +
    '<div class="mini"><button type="button" data-st="exclude" class="' + (p.status === "exclude" ? "on" : "") + '" title="제외">✕</button><button type="button" data-st="best" class="' + (p.status === "best" ? "on" : "") + '" title="베스트">★</button><button type="button" data-st="keep" class="' + (p.status === "keep" ? "on" : "") + '" title="보관">✓</button></div>' +
    '<div class="cap"><span>' + fmtTime(p.date) + "</span>" + (p.sharp != null && opts.sharp ? "<span>" + (p.sharp >= 100 ? Math.round(p.sharp) : p.sharp.toFixed(0)) + "</span>" : "") + "</div></div>";
}

function renderTimeline() {
  const t = state.trip;
  let h = "";
  for (const d of t.days) {
    if (state.dayFilter !== "all" && d.index !== state.dayFilter) continue;
    const visible = d.photos.filter((p) => !(state.hideExcluded && p.status === "exclude"));
    const places = d.stops.filter((s) => s.lat != null).length;
    h += '<section class="day" style="--c:' + dayColor(d.index) + '"><div class="day-head"><h2>Day ' + (d.index + 1) + '</h2><span class="date">' + fmtDateKo(d.date) + '</span><span class="meta">사진 ' + d.photos.length + "장 · 장소 " + places + "곳</span></div>";
    for (const s of d.stops) {
      const sp = s.photos.filter((p) => !(state.hideExcluded && p.status === "exclude"));
      if (!sp.length) continue;
      const nogps = s.photos.filter((p) => p.lat == null).length;
      h += '<div class="stop" style="--c:' + dayColor(d.index) + '"><div class="stop-head"><span class="stop-num">' + (s.num || "·") + "</span>" +
        '<input class="stop-name" data-stop="' + esc(s.key) + '" value="' + esc(s.name) + '" placeholder="' + esc(s.autoName || (s.lat == null ? "위치 없음" : "장소 " + s.num + " (이름 입력)")) + '" aria-label="장소 이름" maxlength="40">' +
        '<span class="stop-meta">' + fmtTime(s.start) + (s.photos.length > 1 ? " – " + fmtTime(s.end) : "") + " · " + s.photos.length + "장</span>" +
        (s.lat == null ? '<span class="tag nogps">위치 없음</span>' : (nogps ? '<span class="tag nogps">위치 없음 ' + nogps + "장 포함</span>" : "")) +
        "</div>" +
        '<input class="stop-memo" data-memo="' + esc(s.key) + '" value="' + esc(s.memo) + '" placeholder="메모 남기기…" aria-label="장소 메모" maxlength="120">' +
        '<div class="grid">' + sp.map((p) => cardHtml(p)).join("") + "</div></div>";
    }
    if (!visible.length) h += '<p class="empty-msg">표시할 사진이 없어요.</p>';
    h += "</section>";
  }
  $("timeline").innerHTML = h || '<p class="empty-msg">사진이 없어요.</p>';
}

function renderMapView() {
  const t = state.trip;
  const gpsCount = state.photos.filter((p) => p.lat != null).length;
  const mapEl = $("map"), fb = $("mapFallback");
  if (hasLeaflet()) {
    mapEl.hidden = false; fb.hidden = true;
    ensureMap(mapEl);
    renderMap(t, state.dayFilter, (id) => openLightbox(id, state.trip.sorted.map((p) => p.id)));
    $("mapNote").textContent = gpsCount ? "지도 데이터 © OpenStreetMap 기여자 · 마커를 누르면 그 장소의 사진이 보여요." : "위치 정보(GPS)가 있는 사진이 없어요. 타임라인에서 날짜별로 정리해 두었어요.";
  } else {
    mapEl.hidden = true; fb.hidden = false;
    fb.innerHTML = routeSvg(t, { dayFilter: state.dayFilter, dark: true });
    $("mapNote").textContent = "지도 라이브러리를 불러오지 못해 경로 그림으로 보여드려요. (인터넷 연결을 확인해 주세요)";
  }
  const nogps = state.photos.length - gpsCount;
  let h = "";
  for (const s of t.stops) {
    if (state.dayFilter !== "all" && s.dayIndex !== state.dayFilter) continue;
    const cover = s.photos.find((p) => p.thumb) || s.photos[0];
    h += '<div class="stoprow" style="--c:' + dayColor(s.dayIndex) + '"><span class="stop-num">' + (s.num || "·") + "</span>" +
      (cover.thumb ? '<img src="' + cover.thumb + '" alt="" data-open="' + cover.id + '">' : "<span></span>") +
      '<div class="fields"><input class="nm" data-stop="' + esc(s.key) + '" value="' + esc(s.name) + '" placeholder="' + esc(s.autoName || (s.lat == null ? "위치 없음" : "장소 " + s.num + " (이름 입력)")) + '" maxlength="40" aria-label="장소 이름">' +
      '<input class="mm" data-memo="' + esc(s.key) + '" value="' + esc(s.memo) + '" placeholder="메모…" maxlength="120" aria-label="장소 메모"></div>' +
      '<div class="side">Day ' + (s.dayIndex + 1) + " · " + fmtTime(s.start) + "<br>" + s.photos.length + "장" + (s.lat == null ? " · 위치 없음" : "") + "</div></div>";
  }
  if (nogps) h += '<p class="note">위치 정보가 없는 사진 ' + nogps + "장은 시간상 가까운 장소에 넣거나 '위치 없음'으로 표시했어요.</p>";
  $("stopList").innerHTML = h;
}

const CULL_FILTERS = [
  ["all", "전체"], ["best", "베스트 ★"], ["keep", "보관"], ["dup", "중복 그룹"], ["blur", "흔들림 의심"], ["exclude", "제외됨"],
];
function cullList() {
  const sorted = state.trip.sorted;
  switch (state.cullFilter) {
    case "best": return sorted.filter((p) => p.status === "best");
    case "keep": return sorted.filter((p) => p.status === "keep");
    case "dup": return sorted.filter((p) => p.dupGroup).sort((a, b) => a.dupGroup - b.dupGroup || a.time - b.time);
    case "blur": return sorted.filter((p) => p.blurry);
    case "exclude": return sorted.filter((p) => p.status === "exclude");
    default: return sorted;
  }
}
function renderCull() {
  const ps = state.photos;
  const counts = {
    all: ps.length, best: ps.filter((p) => p.status === "best").length, keep: ps.filter((p) => p.status === "keep").length,
    dup: ps.filter((p) => p.dupGroup).length, blur: ps.filter((p) => p.blurry).length, exclude: ps.filter((p) => p.status === "exclude").length,
  };
  $("cullChips").innerHTML = CULL_FILTERS.map(([k, l]) => '<button class="chip' + (state.cullFilter === k ? " on" : "") + '" data-cf="' + k + '" type="button">' + l + '<span class="n">' + counts[k] + "</span></button>").join("");
  const list = cullList();
  let h = "", lastG = null;
  for (const p of list) {
    if (state.cullFilter === "dup" && p.dupGroup !== lastG) {
      lastG = p.dupGroup;
      const g = state.groups.find((x) => x.id === p.dupGroup);
      h += '<div class="dupgroup">중복 그룹 ' + p.dupGroup + " · " + (g ? g.photos.length : "") + "장 · 가장 선명한 컷을 <b>추천</b>으로 표시했어요</div>";
    }
    h += cardHtml(p, { sharp: true });
  }
  $("cullGrid").innerHTML = h || '<p class="empty-msg" style="grid-column:1/-1">' + (state.analyzed ? "해당하는 사진이 없어요." : "분석이 끝나면 결과가 보여요.") + "</p>";
}

/* ---------------- 앨범 ---------------- */
function albumInclude(p) {
  if (state.albumMode === "best") return p.status === "best";
  return p.status !== "exclude";
}
function albumPhotos() {
  let list = state.trip.sorted.filter(albumInclude);
  if (state.albumMode === "best" && !list.length) list = [];
  return list;
}
function renderAlbum() {
  const t = state.trip;
  if (document.activeElement !== $("tripTitle")) $("tripTitle").value = state.title;
  if (document.activeElement !== $("tripSummary")) $("tripSummary").value = state.summary;
  document.querySelectorAll(".seg button").forEach((b) => b.classList.toggle("on", b.dataset.mode === state.albumMode));
  const list = albumPhotos();
  const bests = list.filter((p) => p.status === "best");
  const heroPool = (bests.length ? bests : list);
  const hero = heroPool[0];
  const side = heroPool.slice(1, 3);
  let h = '<div class="cover"><div class="kicker">TRIP LOG · 여행 기록</div><h2>' + esc(state.title || "나의 여행") + "</h2>" +
    '<p class="sum">' + esc([periodText(t), state.summary].filter(Boolean).join(" · ")) + "</p>";
  if (hero) {
    h += '<div class="cover-hero"><img src="' + (hero.thumb || "") + '" alt="">' + (side.length ? '<div class="cover-side">' + side.map((p) => '<img src="' + (p.thumb || "") + '" alt="">').join("") + "</div>" : "") + "</div>";
  }
  const km = t.distanceKm >= 100 ? Math.round(t.distanceKm) : t.distanceKm.toFixed(1);
  h += '<div class="cstats"><div><b>' + t.days.length + "일</b><span>여행 기간</span></div><div><b>" + list.length + "장</b><span>앨범 사진</span></div><div><b>" + t.stops.filter((s) => s.lat != null).length + "곳</b><span>방문 장소</span></div><div><b>" + km + "km</b><span>이동 거리</span></div></div></div>";
  h += '<div class="route"><h3>ROUTE · 이동 경로</h3>' + routeSvg(t, { width: 900, height: 460 }) + "</div>";
  for (const d of t.days) {
    const dp = d.photos.filter(albumInclude);
    h += '<section class="aday"><div class="aday-head"><h3>Day ' + (d.index + 1) + '</h3><span class="d">' + fmtDateKo(d.date) + " · 사진 " + dp.length + "장</span></div>" +
      '<input class="note-in" data-daynote="' + d.key + '" value="' + esc(state.dayNotes[d.key] || "") + '" placeholder="Day ' + (d.index + 1) + ' 기록 남기기…" maxlength="200">';
    if (!dp.length) h += '<p style="color:#8a7e6e;font-size:13px">이 날 앨범에 넣을 사진이 없어요.</p>';
    for (const s of d.stops) {
      const sp = s.photos.filter(albumInclude);
      if (!sp.length) continue;
      h += '<div class="astop"><div class="astop-head"><b>' + (s.num ? s.num + ". " : "") + esc(stopLabel(s)) + "</b><span>" + fmtTime(s.start) + (s.photos.length > 1 ? " – " + fmtTime(s.end) : "") + "</span>" +
        (s.lat == null ? "<span>위치 없음</span>" : "") + (s.memo ? '<span class="memo">“' + esc(s.memo) + "”</span>" : "") + "</div>" +
        '<div class="agrid">' + sp.map((p, i) => '<figure' + (i === 0 && sp.length >= 3 && p.status === "best" ? ' class="wide"' : "") + ' data-id="' + p.id + '">' + (p.thumb ? '<img src="' + p.thumb + '" alt="" loading="lazy">' : "") + (p.status === "best" ? '<span class="star">★</span>' : "") + "<figcaption>" + fmtTime(p.date) + "</figcaption></figure>").join("") + "</div></div>";
    }
    h += "</section>";
  }
  h += '<div class="foot">트립로그 · Hun\'s Games &amp; Tools</div>';
  $("albumPreview").innerHTML = h;
}

/* ---------------- 탭 ---------------- */
function setTab(tab) {
  state.tab = tab;
  document.querySelectorAll("#tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
  ["timeline", "map", "cull", "album"].forEach((k) => { $("view-" + k).hidden = k !== tab; });
  renderAll();
  if (tab === "map" && hasLeaflet()) setTimeout(() => { const m = ensureMap($("map")); if (m) renderMapView(); }, 60);
  window.scrollTo({ top: 0 });
}

/* ---------------- 상태 바꾸기 ---------------- */
function setStatus(p, st) {
  if (!p) return;
  p.status = st;
  document.querySelectorAll('.card[data-id="' + p.id + '"]').forEach((c) => {
    c.className = "card st-" + st;
    c.querySelector(".badges").innerHTML = badgesHtml(p);
    c.querySelectorAll(".mini button").forEach((b) => b.classList.toggle("on", b.dataset.st === st));
  });
  renderStats();
  if (state.tab === "cull") {
    const counts = { best: "best", exclude: "exclude", keep: "keep" };
    renderCull();
  }
}

/* ---------------- 원본 보기용 URL ---------------- */
function fullSrc(p) {
  if (p.decodedFail && p.thumb) return p.thumb;
  if (!p.fullUrl) { p.fullUrl = URL.createObjectURL(p.file); p.fullAt = Date.now(); }
  p.fullAt = Date.now();
  trimFullUrls();
  return p.fullUrl;
}
function trimFullUrls() {
  const keep = new Set();
  if (!lb.hidden) keep.add(lb.id);
  if (!quick.hidden && quick.list[quick.i]) keep.add(quick.list[quick.i]);
  const withUrl = state.photos.filter((p) => p.fullUrl).sort((a, b) => (b.fullAt || 0) - (a.fullAt || 0));
  let n = 0;
  for (const p of withUrl) {
    if (keep.has(p.id)) continue;
    if (++n > 2) { URL.revokeObjectURL(p.fullUrl); p.fullUrl = null; }
  }
}

/* ---------------- 라이트박스 ---------------- */
const lb = { hidden: true, id: null, list: [] };
function openLightbox(id, list) {
  const p = byId(id); if (!p) return;
  lb.id = id; lb.list = list && list.length ? list : state.trip.sorted.map((x) => x.id);
  lb.hidden = false; $("lightbox").hidden = false;
  updateLightbox();
}
function updateLightbox() {
  const p = byId(lb.id); if (!p) return;
  const img = $("lbImg");
  img.src = fullSrc(p);
  img.onerror = () => { if (p.thumb && img.src !== p.thumb) img.src = p.thumb; };
  const s = p.stop;
  $("lbMeta").textContent = fmtDateKo(p.date) + " " + fmtTime(p.date) + " · " + (s ? stopLabel(s) : "") + (p.lat == null ? " · 위치 없음" : "") + " · " + statusLabel(p.status);
  document.querySelectorAll("#lightbox .lb-actions button").forEach((b) => b.classList.toggle("on", b.dataset.st === p.status));
}
function closeLightbox() { lb.hidden = true; $("lightbox").hidden = true; $("lbImg").removeAttribute("src"); trimFullUrls(); }
function stepLightbox(d) {
  const i = lb.list.indexOf(lb.id);
  const n = lb.list.length; if (!n) return;
  lb.id = lb.list[(i + d + n) % n];
  updateLightbox();
}

/* ---------------- 빠른 선별 ---------------- */
const quick = { hidden: true, list: [], i: 0 };
function openQuick() {
  let list = cullList();
  if (!list.length) list = state.trip.sorted;
  if (!list.length) return;
  quick.list = list.map((p) => p.id); quick.i = 0; quick.hidden = false;
  $("quick").hidden = false;
  document.body.style.overflow = "hidden";
  updateQuick();
}
function closeQuick() {
  if (quick.hidden) return;
  quick.hidden = true; $("quick").hidden = true;
  document.body.style.overflow = "";
  renderAll(); trimFullUrls();
}
function updateQuick() {
  const p = byId(quick.list[quick.i]); if (!p) { closeQuick(); return; }
  const img = $("qImg");
  img.style.transition = "none"; img.style.transform = "";
  img.src = fullSrc(p);
  img.onerror = () => { if (p.thumb && img.src !== p.thumb) img.src = p.thumb; };
  $("qStamp").hidden = true;
  $("qCount").textContent = (quick.i + 1) + " / " + quick.list.length;
  const st = $("qStatus"); st.textContent = statusLabel(p.status); st.className = "q-status st-" + p.status;
  const s = p.stop;
  const bits = ["<b>" + fmtTime(p.date) + "</b>", "Day " + (p.dayIndex + 1), esc(s ? stopLabel(s) : "")];
  if (p.lat == null) bits.push('<span class="tag nogps">위치 없음</span>');
  bits.push(esc(sharpText(p)));
  if (p.blurry) bits.push('<span class="badge blur">흔들림 의심</span>');
  if (p.dupRecommended) bits.push('<span class="badge rec">추천</span>');
  if (p.exposure) bits.push('<span class="badge expo">' + (p.exposure === "dark" ? "어두움" : "너무 밝음") + "</span>");
  $("qMeta").innerHTML = bits.map((b) => "<span>" + b + "</span>").join("");
  const strip = $("qStrip");
  if (p.dupGroup) {
    const g = state.groups.find((x) => x.id === p.dupGroup);
    strip.hidden = false;
    strip.innerHTML = (g ? g.photos : []).map((q) => '<button type="button" data-id="' + q.id + '" class="' + (q.id === p.id ? "cur " : "") + "st-" + q.status + '">' + (q.thumb ? '<img src="' + q.thumb + '" alt="">' : "") + "<span>" + (q.status === "best" ? "★ " : q.dupRecommended ? "추천 " : "") + (q.sharp != null ? Math.round(q.sharp) : "") + "</span></button>").join("");
  } else strip.hidden = true;
  $("qExclude").classList.toggle("on", p.status === "exclude");
  $("qBest").classList.toggle("on", p.status === "best");
  $("qKeep").classList.toggle("on", p.status === "keep");
  // 다음 사진 미리 디코딩
  const nx = byId(quick.list[quick.i + 1]);
  if (nx && !nx.fullUrl && !nx.decodedFail) { nx.fullUrl = URL.createObjectURL(nx.file); nx.fullAt = Date.now() - 1; }
}
function quickStep(d) {
  const n = quick.list.length;
  if (quick.i + d >= n) { toast("마지막 사진이에요. 선별을 마쳤어요!"); return; }
  if (quick.i + d < 0) return;
  quick.i += d;
  updateQuick();
}
function quickDecide(st) {
  const p = byId(quick.list[quick.i]); if (!p) return;
  p.status = st;
  const img = $("qImg");
  const stamp = $("qStamp");
  stamp.hidden = false; stamp.className = "q-stamp " + st;
  stamp.textContent = st === "exclude" ? "제외 ✕" : st === "best" ? "베스트 ★" : "보관 ✓";
  img.style.transition = "transform .22s ease, opacity .22s ease";
  img.style.transform = st === "exclude" ? "translateX(-60%) rotate(-8deg)" : st === "best" ? "translateY(-40%) scale(.9)" : "translateX(60%) rotate(8deg)";
  img.style.opacity = "0.2";
  setTimeout(() => {
    img.style.opacity = "";
    if (quick.i >= quick.list.length - 1) { updateQuick(); toast("마지막 사진까지 봤어요."); }
    else quickStep(1);
  }, 200);
}

function bindSwipe(stage) {
  let sx = 0, sy = 0, active = false, pid = null;
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".q-nav")) return;
    active = true; pid = e.pointerId; sx = e.clientX; sy = e.clientY;
    try { stage.setPointerCapture(pid); } catch (err) {}
  });
  stage.addEventListener("pointermove", (e) => {
    if (!active) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    const img = $("qImg");
    img.style.transition = "none";
    img.style.transform = "translate(" + dx + "px," + Math.min(0, dy) + "px) rotate(" + dx / 30 + "deg)";
    const st = $("qStamp");
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { st.hidden = false; st.className = "q-stamp " + (dx < 0 ? "exclude" : "keep"); st.textContent = dx < 0 ? "제외 ✕" : "보관 ✓"; }
    else if (dy < -40 && Math.abs(dy) > Math.abs(dx)) { st.hidden = false; st.className = "q-stamp best"; st.textContent = "베스트 ★"; }
    else st.hidden = true;
  });
  const end = (e) => {
    if (!active) return;
    active = false;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    const img = $("qImg");
    if (dx < -70 && Math.abs(dx) > Math.abs(dy)) quickDecide("exclude");
    else if (dx > 70 && Math.abs(dx) > Math.abs(dy)) quickDecide("keep");
    else if (dy < -70 && Math.abs(dy) > Math.abs(dx)) quickDecide("best");
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) { img.style.transform = ""; closeQuick(); }
    else {
      img.style.transition = "transform .2s ease"; img.style.transform = "";
      $("qStamp").hidden = true;
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) { /* 탭은 무시 */ }
    }
  };
  stage.addEventListener("pointerup", end);
  stage.addEventListener("pointercancel", () => { active = false; $("qImg").style.transform = ""; $("qStamp").hidden = true; });
}

/* ---------------- 장소명 자동 채우기 ---------------- */
async function fillPlaceNames() {
  const stops = state.trip.stops.filter((s) => s.lat != null);
  if (!stops.length) { toast("위치 정보가 있는 장소가 없어요."); return; }
  const btn = $("btnGeo"); btn.disabled = true;
  let ok = 0, fail = 0;
  const cache = new Map();
  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    btn.textContent = "📍 장소명 찾는 중… (" + (i + 1) + "/" + stops.length + ")";
    try {
      const ck = s.lat.toFixed(3) + "," + s.lon.toFixed(3);
      let name = cache.get(ck);
      if (name == null) { name = await reverseGeocode(s.lat, s.lon); cache.set(ck, name); }
      if (name) {
        const cur = state.stopNames[s.key] || {};
        state.stopNames[s.key] = Object.assign({}, cur, { auto: name });
        ok++;
      }
    } catch (e) { fail++; if (fail >= 3) break; }
  }
  btn.disabled = false; btn.textContent = "📍 장소명 자동 채우기";
  rebuild(true);
  if (ok) toast(ok + "곳의 장소명을 채웠어요. 눌러서 고칠 수 있어요.");
  else toast("장소명을 가져오지 못했어요. 인터넷 연결을 확인하거나 직접 입력해 주세요.");
}

/* ---------------- 내보내기 ---------------- */
function exportInclude(p) { return albumInclude(p); }
function info() { return { title: state.title || "나의 여행", summary: state.summary || "", photoCount: albumPhotos().length }; }
let cardBlob = null, cardUrl = null;

async function exportCard() {
  const msg = $("exportMsg"); msg.textContent = "요약 카드를 만드는 중…";
  try {
    const list = albumPhotos();
    const bests = list.filter((p) => p.status === "best");
    const pick = bests.concat(list.filter((p) => p.status !== "best"));
    cardBlob = await renderCard(state.trip, info(), pick);
    if (cardUrl) URL.revokeObjectURL(cardUrl);
    cardUrl = URL.createObjectURL(cardBlob);
    $("cardImg").src = cardUrl;
    $("cardModal").hidden = false;
    const canShare = !!(navigator.canShare && window.File && navigator.canShare({ files: [new File([cardBlob], "trip.png", { type: "image/png" })] }));
    $("cardShare").hidden = !canShare;
    msg.textContent = "";
  } catch (e) { console.error(e); msg.textContent = "요약 카드를 만들지 못했어요."; }
}
async function shareCard() {
  if (!cardBlob) return;
  const file = new File([cardBlob], safeName(state.title) + "_요약카드.png", { type: "image/png" });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: state.title });
      return;
    }
  } catch (e) { if (e && e.name === "AbortError") return; }
  download(cardBlob, file.name);
}
async function exportHtml() {
  const msg = $("exportMsg");
  if (!albumPhotos().length) { toast("앨범에 넣을 사진이 없어요."); return; }
  msg.textContent = "HTML 앨범을 만드는 중…";
  try {
    const blob = await buildHtmlAlbum(state.trip, info(), exportInclude, state.dayNotes, (d, n) => { msg.textContent = "HTML 앨범을 만드는 중… (" + d + "/" + n + ")"; });
    download(blob, safeName(state.title) + "_여행앨범.html");
    msg.textContent = "HTML 앨범을 저장했어요 (" + (blob.size / 1048576).toFixed(1) + "MB). 파일을 열면 오프라인에서도 볼 수 있어요.";
  } catch (e) { console.error(e); msg.textContent = "HTML 앨범을 만들지 못했어요."; }
}
async function exportZip() {
  const msg = $("exportMsg");
  if (typeof window.JSZip === "undefined") { msg.textContent = "ZIP 라이브러리를 불러오지 못했어요. 인터넷에 연결된 상태에서 다시 시도해 주세요."; return; }
  if (!albumPhotos().length) { toast("내보낼 사진이 없어요."); return; }
  msg.textContent = "ZIP을 만드는 중…";
  try {
    const blob = await buildZip(state.trip, exportInclude, (d, n) => { msg.textContent = "ZIP을 만드는 중… (" + d + "/" + n + ")"; });
    download(blob, safeName(state.title) + "_정리된사진.zip");
    msg.textContent = "ZIP을 저장했어요 (" + (blob.size / 1048576).toFixed(1) + "MB).";
  } catch (e) { console.error(e); msg.textContent = "ZIP을 만들지 못했어요."; }
}

/* ---------------- 이벤트 ---------------- */
function bindEvents() {
  $("btnPick").addEventListener("click", (e) => { e.stopPropagation(); $("fileIn").click(); });
  $("btnFolder").addEventListener("click", (e) => { e.stopPropagation(); $("dirIn").click(); });
  $("btnSample").addEventListener("click", (e) => { e.stopPropagation(); loadSample(); });
  $("drop").addEventListener("click", (e) => { if (!e.target.closest("button")) $("fileIn").click(); });
  $("drop").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("fileIn").click(); } });
  $("btnAdd").addEventListener("click", () => $("fileIn").click());
  $("btnReset").addEventListener("click", () => {
    if (!state.photos.length || confirm("모든 사진과 정리 내용을 비울까요?")) { clearAll(false); showWelcome(); }
  });
  $("fileIn").addEventListener("change", (e) => { addFiles(e.target.files); e.target.value = ""; });
  $("dirIn").addEventListener("change", (e) => { addFiles(e.target.files); e.target.value = ""; });

  // 드래그 앤 드롭 (페이지 전체)
  let dragDepth = 0;
  window.addEventListener("dragenter", (e) => { if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) return; dragDepth++; $("pageDrop").hidden = false; document.body.classList.add("dragging"); });
  window.addEventListener("dragover", (e) => { e.preventDefault(); });
  window.addEventListener("dragleave", () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) { $("pageDrop").hidden = true; document.body.classList.remove("dragging"); } });
  window.addEventListener("drop", async (e) => {
    e.preventDefault(); dragDepth = 0; $("pageDrop").hidden = true; document.body.classList.remove("dragging");
    const dt = e.dataTransfer; if (!dt) return;
    const files = [];
    const items = dt.items ? Array.from(dt.items) : [];
    const entries = items.map((it) => it.webkitGetAsEntry && it.webkitGetAsEntry()).filter(Boolean);
    if (entries.some((en) => en.isDirectory)) {
      const readAll = (reader) => new Promise((res) => { const all = []; const step = () => reader.readEntries((es) => { if (!es.length) res(all); else { all.push(...es); step(); } }, () => res(all)); step(); });
      const walk = async (en) => {
        if (en.isFile) { const f = await new Promise((res) => en.file(res, () => res(null))); if (f) files.push(f); }
        else if (en.isDirectory) { for (const c of await readAll(en.createReader())) await walk(c); }
      };
      for (const en of entries) await walk(en);
    } else files.push(...Array.from(dt.files || []));
    if (files.length) addFiles(files);
  });

  // 탭
  $("tabs").addEventListener("click", (e) => { const b = e.target.closest("button[data-tab]"); if (b) setTab(b.dataset.tab); });

  // Day 필터
  document.addEventListener("click", (e) => {
    const c = e.target.closest(".chip[data-day]");
    if (c) { state.dayFilter = c.dataset.day === "all" ? "all" : +c.dataset.day; renderDayChips(); renderTimeline(); if (state.tab === "map") renderMapView(); }
    const cf = e.target.closest(".chip[data-cf]");
    if (cf) { state.cullFilter = cf.dataset.cf; renderCull(); }
  });
  $("tlHideExcluded").addEventListener("change", (e) => { state.hideExcluded = e.target.checked; renderTimeline(); });

  // 카드 클릭 → 크게 보기 / 미니 상태 버튼
  document.addEventListener("click", (e) => {
    const mini = e.target.closest(".mini button");
    if (mini) { e.stopPropagation(); const card = mini.closest(".card"); setStatus(byId(card.dataset.id), mini.dataset.st); if (state.tab === "timeline") renderTimeline(); return; }
    const card = e.target.closest(".card[data-id]");
    if (card) {
      const list = card.closest("#cullGrid") ? cullList().map((p) => p.id) : state.trip.sorted.map((p) => p.id);
      openLightbox(card.dataset.id, list);
      return;
    }
    const so = e.target.closest("[data-open]");
    if (so) openLightbox(so.dataset.open, state.trip.sorted.map((p) => p.id));
    const fig = e.target.closest(".agrid figure[data-id]");
    if (fig) openLightbox(fig.dataset.id, albumPhotos().map((p) => p.id));
  });
  document.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("card")) { e.preventDefault(); e.target.click(); }
  });

  // 장소 이름·메모, Day 기록
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el.dataset && el.dataset.stop != null) {
      const k = el.dataset.stop; state.stopNames[k] = Object.assign({}, state.stopNames[k], { name: el.value });
      if (state.trip) state.trip.stops.forEach((s) => { if (s.key === k) s.name = el.value; });
    } else if (el.dataset && el.dataset.memo != null) {
      const k = el.dataset.memo; state.stopNames[k] = Object.assign({}, state.stopNames[k], { memo: el.value });
      if (state.trip) state.trip.stops.forEach((s) => { if (s.key === k) s.memo = el.value; });
    } else if (el.dataset && el.dataset.daynote != null) {
      state.dayNotes[el.dataset.daynote] = el.value;
    }
  });
  document.addEventListener("change", (e) => {
    if (e.target.dataset && (e.target.dataset.stop != null || e.target.dataset.memo != null)) {
      // 같은 장소 입력칸 동기화
      rebuild(false);
    }
  });

  // 선별 도구
  $("quickStart").addEventListener("click", openQuick);
  $("actDupBest").addEventListener("click", () => {
    let n = 0;
    for (const g of state.groups) for (const p of g.photos) { if (p !== g.best && p.status !== "best") { if (p.status !== "exclude") n++; p.status = "exclude"; } }
    renderAll(); toast(state.groups.length ? "중복 그룹 " + state.groups.length + "개에서 " + n + "장을 제외했어요." : "중복 그룹이 없어요.");
  });
  $("actBlur").addEventListener("click", () => {
    let n = 0;
    for (const p of state.photos) if (p.blurry && p.status !== "best" && p.status !== "exclude") { p.status = "exclude"; n++; }
    renderAll(); toast(n ? "흔들림 의심 사진 " + n + "장을 제외했어요." : "제외할 흔들림 사진이 없어요.");
  });
  $("actReset").addEventListener("click", () => { state.photos.forEach((p) => { p.status = "keep"; }); renderAll(); toast("모든 사진을 보관으로 되돌렸어요."); });
  $("blurSens").addEventListener("input", (e) => { state.blurSens = +e.target.value; $("blurSensVal").textContent = sensLabel(state.blurSens); if (state.analyzed) reclassify(); });
  $("dupSens").addEventListener("input", (e) => { state.dupSens = +e.target.value; $("dupSensVal").textContent = sensLabel(state.dupSens); if (state.analyzed) reclassify(); });

  // 지도
  $("btnGeo").addEventListener("click", fillPlaceNames);

  // 앨범
  $("tripTitle").addEventListener("input", (e) => { state.title = e.target.value; state.titleEdited = true; });
  $("tripTitle").addEventListener("change", () => renderAlbum());
  $("tripSummary").addEventListener("input", (e) => { state.summary = e.target.value; });
  $("tripSummary").addEventListener("change", () => renderAlbum());
  document.querySelector(".seg").addEventListener("click", (e) => { const b = e.target.closest("button[data-mode]"); if (b) { state.albumMode = b.dataset.mode; renderAlbum(); } });
  $("expCard").addEventListener("click", exportCard);
  $("expHtml").addEventListener("click", exportHtml);
  $("expZip").addEventListener("click", exportZip);
  $("cardShare").addEventListener("click", shareCard);
  $("cardSave").addEventListener("click", () => { if (cardBlob) download(cardBlob, safeName(state.title) + "_요약카드.png"); });
  $("cardModal").addEventListener("click", (e) => { if (e.target === $("cardModal") || e.target.closest("[data-close]")) $("cardModal").hidden = true; });

  // 빠른 선별
  $("qClose").addEventListener("click", closeQuick);
  $("qExclude").addEventListener("click", () => quickDecide("exclude"));
  $("qKeep").addEventListener("click", () => quickDecide("keep"));
  $("qBest").addEventListener("click", () => quickDecide("best"));
  $("qPrev").addEventListener("click", () => quickStep(-1));
  $("qNext").addEventListener("click", () => quickStep(1));
  $("qStrip").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-id]"); if (!b) return;
    const i = quick.list.indexOf(b.dataset.id);
    if (i >= 0) { quick.i = i; updateQuick(); }
    else { quick.list.splice(quick.i + 1, 0, b.dataset.id); quick.i++; updateQuick(); }
  });
  bindSwipe($("qStage"));

  // 라이트박스
  $("lbClose").addEventListener("click", closeLightbox);
  $("lbPrev").addEventListener("click", () => stepLightbox(-1));
  $("lbNext").addEventListener("click", () => stepLightbox(1));
  $("lightbox").addEventListener("click", (e) => { if (e.target === $("lightbox")) closeLightbox(); });
  document.querySelectorAll("#lightbox .lb-actions button").forEach((b) => b.addEventListener("click", () => {
    setStatus(byId(lb.id), b.dataset.st); updateLightbox();
    if (state.tab === "timeline") renderTimeline();
    if (state.tab === "album") renderAlbum();
  }));

  // 키보드
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName);
    if (e.key === "Escape") {
      if (!$("cardModal").hidden) { $("cardModal").hidden = true; return; }
      if (!quick.hidden) { closeQuick(); return; }
      if (!lb.hidden) { closeLightbox(); return; }
    }
    if (typing) return;
    if (!quick.hidden) {
      const k = e.key.toLowerCase();
      if (e.key === "ArrowLeft") { e.preventDefault(); quickStep(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); quickStep(1); }
      else if (k === "x" || e.key === "Delete") quickDecide("exclude");
      else if (k === "k" || e.key === " ") { e.preventDefault(); quickDecide("keep"); }
      else if (k === "b" || e.key === "ArrowUp") { e.preventDefault(); quickDecide("best"); }
      return;
    }
    if (!lb.hidden) {
      if (e.key === "ArrowLeft") stepLightbox(-1);
      else if (e.key === "ArrowRight") stepLightbox(1);
      else if (e.key.toLowerCase() === "x") { setStatus(byId(lb.id), "exclude"); updateLightbox(); }
      else if (e.key.toLowerCase() === "b") { setStatus(byId(lb.id), "best"); updateLightbox(); }
      else if (e.key.toLowerCase() === "k") { setStatus(byId(lb.id), "keep"); updateLightbox(); }
      return;
    }
    if ($("work").hidden) return;
    if (["1", "2", "3", "4"].includes(e.key)) setTab(["timeline", "map", "cull", "album"][+e.key - 1]);
  });

  window.addEventListener("pagehide", () => { for (const p of state.photos) { if (p.thumb) URL.revokeObjectURL(p.thumb); if (p.fullUrl) URL.revokeObjectURL(p.fullUrl); } });
}

function init() {
  bindEvents();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => {}); });
  }
  // 테스트·디버그용 읽기 전용 상태
  window.__triplog = { state, APP_VERSION };
}
init();

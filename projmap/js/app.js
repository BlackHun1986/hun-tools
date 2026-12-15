import { homography, isConvex, pointInPoly, dist } from "./geom.js";
import { ANIMS } from "./anims.js";
import * as store from "./store.js";

const SW = 1280, SH = 720; // 각 영역의 원본 크기 (이 크기를 네 모서리로 휘어 맞춰요)
const COLORS = ["#ff5d73", "#3ddc84", "#4da3ff", "#ffd23f"];
const ANIM_ORDER = ["aquarium", "snow", "stars", "bubbles", "grid"];
const MAX_REGIONS = 8;
const $ = (id) => document.getElementById(id);
const qs = new URLSearchParams(location.search);

const state = { regions: [], selected: null, corner: null, mode: "edit", gridReg: true, gridScr: false, panelFold: false };
const rt = new Map(); // region id -> runtime { el, content, kind, anim, url, needSound }
const params = qs;

// ---------- 저장/불러오기 ----------
let saveTimer = 0;
function serialize() {
  return { v: 1, selected: state.selected, gridReg: state.gridReg, gridScr: state.gridScr, panelFold: state.panelFold,
    regions: state.regions };
}
function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 250); }
function saveNow() { clearTimeout(saveTimer); store.saveLayout(serialize()); }
window.addEventListener("pagehide", saveNow);

function newId() { return "r" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
function rectPts(cx, cy, w, h) { return [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]]; }
function makeRegion(i, cx = 0.5, cy = 0.5, w = 0.5, h = 0.5) {
  return { id: newId(), name: "영역 " + i, pts: rectPts(cx, cy, w, h),
    src: { type: "anim", anim: ANIM_ORDER[(i - 1) % 4] },
    feather: 0, brightness: 100, opacity: 100, volume: 80, muted: false, fit: "fill" };
}
const sel = () => state.regions.find((r) => r.id === state.selected) || null;
const px = (r) => r.pts.map(([x, y]) => [x * innerWidth, y * innerHeight]);

// ---------- 화면에 영역 그리기 ----------
function ensureEl(r) {
  let o = rt.get(r.id);
  if (o) return o;
  const el = document.createElement("div");
  el.className = "reg"; el.dataset.id = r.id;
  const grid = document.createElement("div"); grid.className = "gridov";
  o = { el, grid, content: null, kind: null, anim: null, url: null, needSound: false, lastDraw: 0 };
  el.appendChild(grid);
  $("stage").appendChild(el);
  rt.set(r.id, o);
  return o;
}

function applyRegion(r) {
  const o = ensureEl(r);
  const p = px(r);
  const m = homography(SW, SH, p);
  if (m) o.el.style.transform = m;
  o.el.style.display = m ? "" : "none";
  o.el.style.opacity = String(r.opacity / 100);
  o.el.style.filter = r.brightness === 100 ? "" : "brightness(" + r.brightness / 100 + ")";
  // 가장자리 부드럽게: 화면 픽셀 → 원본 픽셀로 환산
  const mw = (dist(p[0], p[1]) + dist(p[3], p[2])) / 2 || 1, mh = (dist(p[0], p[3]) + dist(p[1], p[2])) / 2 || 1;
  if (r.feather > 0) {
    const fx = Math.min(SW / 2 - 1, (r.feather * SW) / mw), fy = Math.min(SH / 2 - 1, (r.feather * SH) / mh);
    const gx = "linear-gradient(to right, transparent 0, #000 " + fx + "px, #000 calc(100% - " + fx + "px), transparent 100%)";
    const gy = "linear-gradient(to bottom, transparent 0, #000 " + fy + "px, #000 calc(100% - " + fy + "px), transparent 100%)";
    o.el.style.webkitMaskImage = gx + "," + gy; o.el.style.maskImage = gx + "," + gy;
    o.el.style.webkitMaskComposite = "source-in"; o.el.style.maskComposite = "intersect";
  } else {
    o.el.style.webkitMaskImage = ""; o.el.style.maskImage = "";
  }
  if (o.content && o.content.style) o.content.style.objectFit = r.fit;
  o.convex = isConvex(p);
}

function applyAll() {
  state.regions.forEach((r, i) => { applyRegion(r); ensureEl(r).el.style.zIndex = String(i); });
  drawOverlay();
}

// ---------- 내용 넣기 ----------
function clearContent(o) {
  if (o.content) {
    if (o.content.tagName === "VIDEO") { try { o.content.pause(); } catch (e) {} o.content.removeAttribute("src"); o.content.load(); }
    o.content.remove();
  }
  if (o.url) { URL.revokeObjectURL(o.url); o.url = null; }
  o.content = null; o.anim = null; o.kind = null; o.needSound = false;
  const miss = o.el.querySelector(".missing"); if (miss) miss.remove();
}

function mountAnim(r, o) {
  const c = document.createElement("canvas"); c.width = SW; c.height = SH; c.className = "content";
  o.el.insertBefore(c, o.grid); o.content = c; o.kind = "anim";
  const def = ANIMS[r.src.anim] || ANIMS.aquarium;
  o.anim = def.make(SW, SH); o.lastDraw = 0;
  o.ctx = c.getContext("2d");
}

function mountMissing(r, o) {
  const d = document.createElement("div"); d.className = "missing";
  d.textContent = "📁 '" + (r.src.name || "파일") + "' 을(를) 다시 골라 주세요";
  o.el.insertBefore(d, o.grid); o.kind = "missing";
}

function videoVolume(r, v) { v.volume = Math.max(0, Math.min(1, r.volume / 100)); v.muted = !!r.muted; }
function playVideo(r, o) {
  const v = o.content; if (!v || v.tagName !== "VIDEO") return;
  videoVolume(r, v);
  const p = v.play();
  if (p && p.catch) p.catch(() => {
    // 소리 있는 자동 재생이 막히면, 소리를 끈 채로 먼저 틀고 화면을 한 번 누르면 소리를 켜요
    if (!r.muted) { o.needSound = true; v.muted = true; v.play().catch(() => {}); }
  });
}
function resumeMedia() {
  for (const r of state.regions) {
    const o = rt.get(r.id); if (!o || !o.content || o.content.tagName !== "VIDEO") continue;
    if (o.needSound) { o.needSound = false; videoVolume(r, o.content); }
    if (o.content.paused) playVideo(r, o);
  }
}
["pointerdown", "keydown"].forEach((ev) => window.addEventListener(ev, resumeMedia, { capture: true }));

function mountFile(r, o, blob) {
  const url = URL.createObjectURL(blob); o.url = url;
  if (r.src.type === "video") {
    const v = document.createElement("video");
    v.className = "content"; v.loop = true; v.playsInline = true; v.preload = "auto"; v.disablePictureInPicture = true;
    v.addEventListener("error", () => toast("이 영상은 브라우저에서 재생할 수 없어요. mp4(H.264) 파일을 써 보세요."));
    v.src = url; o.content = v; o.kind = "video";
    o.el.insertBefore(v, o.grid);
    playVideo(r, o);
  } else {
    const im = document.createElement("img"); im.className = "content"; im.draggable = false;
    im.addEventListener("error", () => toast("이 그림은 열 수 없어요."));
    im.src = url; o.content = im; o.kind = "image";
    o.el.insertBefore(im, o.grid);
  }
}

async function mountRegion(r) {
  const o = ensureEl(r);
  clearContent(o);
  if (r.src.type === "anim") mountAnim(r, o);
  else {
    const rec = await store.getFile(r.id);
    if (!rec || !rec.blob) mountMissing(r, o);
    else { r.src.name = rec.name || r.src.name; mountFile(r, o, rec.blob); }
  }
  applyRegion(r);
}

async function setFile(r, file) {
  const type = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image"
    : /\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name) ? "video" : /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(file.name) ? "image" : null;
  if (!type) { toast("영상(mp4 등)이나 그림(png, jpg 등) 파일을 골라 주세요."); return; }
  const o = ensureEl(r);
  clearContent(o);
  r.src = { type, name: file.name };
  mountFile(r, o, file);
  applyRegion(r); refreshPanel();
  try { await store.putFile(r.id, file); store.askPersist(); toast("저장했어요. 다음에 열어도 그대로예요 ✔"); }
  catch (e) { toast("파일이 너무 커서 저장하지 못했어요. 지금은 볼 수 있지만, 다음에 열면 다시 골라야 해요."); }
  scheduleSave();
}

function setAnim(r, name) {
  if (r.src.type !== "anim") store.delFile(r.id);
  r.src = { type: "anim", anim: name };
  mountRegion(r); refreshPanel(); scheduleSave();
}

// ---------- 반복 그리기 ----------
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dtAll = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  for (const r of state.regions) {
    const o = rt.get(r.id);
    if (!o || o.kind !== "anim" || !o.anim) continue;
    o.acc = (o.acc || 0) + dtAll; o.t = (o.t || 0) + dtAll;
    if (o.acc < 1 / 31) continue;
    const dt = o.acc; o.acc = 0;
    o.ctx.save(); o.anim.draw(o.ctx, o.t, dt); o.ctx.restore();
  }
}

// ---------- 편집 화면: 윤곽선, 손잡이 ----------
const NS = "http://www.w3.org/2000/svg";
function drawOverlay() {
  const svg = $("outline"); svg.innerHTML = "";
  const hs = $("handles");
  const s = sel();
  if (state.mode !== "edit") { hs.innerHTML = ""; return; }
  for (const r of state.regions) {
    const p = px(r);
    const poly = document.createElementNS(NS, "polygon");
    poly.setAttribute("points", p.map((q) => q.join(",")).join(" "));
    const o = rt.get(r.id);
    poly.setAttribute("class", (r === s ? "sel " : "") + (o && o.convex === false ? "bad" : ""));
    svg.appendChild(poly);
    const cx = p.reduce((a, q) => a + q[0], 0) / 4, cy = p.reduce((a, q) => a + q[1], 0) / 4;
    const t = document.createElementNS(NS, "text"); t.setAttribute("x", cx); t.setAttribute("y", cy); t.textContent = r.name; svg.appendChild(t);
  }
  // 손잡이 (선택한 영역만)
  const need = s ? 4 : 0;
  while (hs.children.length > need) hs.lastChild.remove();
  while (hs.children.length < need) {
    const i = hs.children.length;
    const h = document.createElement("div"); h.className = "handle"; h.dataset.i = i; h.textContent = String(i + 1); h.style.setProperty("--c", COLORS[i]);
    h.addEventListener("pointerdown", (e) => startDrag(e, "corner", i));
    hs.appendChild(h);
  }
  if (s) {
    const p = px(s);
    for (let i = 0; i < 4; i++) {
      const h = hs.children[i]; h.style.left = p[i][0] + "px"; h.style.top = p[i][1] + "px";
      h.classList.toggle("on", state.corner === i);
    }
  }
  updateInfo();
}

function updateInfo() {
  const s = sel();
  if (!s) { $("info").textContent = "영역이 없어요. ＋ 영역을 눌러 만들어요."; return; }
  const p = px(s);
  const w = innerWidth + "×" + innerHeight;
  $("info").textContent = state.corner == null
    ? s.name + " · 영역 전체 (화살표로 이동) · 화면 " + w
    : s.name + " · 모서리 " + (state.corner + 1) + " (" + Math.round(p[state.corner][0]) + ", " + Math.round(p[state.corner][1]) + ") · 화면 " + w;
}

// ---------- 끌기 ----------
let drag = null;
function startDrag(e, kind, i) {
  if (state.mode !== "edit") return;
  e.preventDefault(); e.stopPropagation();
  const s = sel(); if (!s) return;
  e.target.setPointerCapture && e.target.setPointerCapture(e.pointerId);
  drag = { kind, i, id: e.pointerId, sx: e.clientX, sy: e.clientY, orig: s.pts.map((q) => q.slice()), moved: false };
  if (kind === "corner") { state.corner = i; } else { state.corner = null; }
  drawOverlay();
}
window.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const s = sel(); if (!s) return;
  const dx = (e.clientX - drag.sx) / innerWidth, dy = (e.clientY - drag.sy) / innerHeight;
  if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 2) drag.moved = true;
  if (drag.kind === "corner") {
    s.pts[drag.i] = [clamp(drag.orig[drag.i][0] + dx), clamp(drag.orig[drag.i][1] + dy)];
  } else {
    // 영역 통째로: 화면 밖으로 나가지 않게 이동량을 제한
    let mdx = dx, mdy = dy;
    for (const [x, y] of drag.orig) { mdx = Math.max(-x, Math.min(1 - x, mdx)); mdy = Math.max(-y, Math.min(1 - y, mdy)); }
    s.pts = drag.orig.map(([x, y]) => [x + mdx, y + mdy]);
  }
  applyRegion(s); drawOverlay(); scheduleSave();
});
const endDrag = (e) => { if (drag && e.pointerId === drag.id) { drag = null; saveNow(); } };
window.addEventListener("pointerup", endDrag); window.addEventListener("pointercancel", endDrag);
const clamp = (v) => Math.max(0, Math.min(1, v));

function regionAt(x, y) {
  const s = sel();
  if (s && pointInPoly([x, y], px(s))) return s;
  for (let i = state.regions.length - 1; i >= 0; i--) if (pointInPoly([x, y], px(state.regions[i]))) return state.regions[i];
  return null;
}
$("hit").addEventListener("pointerdown", (e) => {
  if (state.mode !== "edit") return;
  const r = regionAt(e.clientX, e.clientY);
  if (!r) { state.corner = null; drawOverlay(); return; }
  if (r.id !== state.selected) { state.selected = r.id; state.corner = null; refreshPanel(); renderChips(); scheduleSave(); }
  startDrag(e, "move", null);
});

// ---------- 영역 추가/삭제/선택 ----------
function selectRegion(id) { state.selected = id; state.corner = null; refreshPanel(); renderChips(); drawOverlay(); scheduleSave(); }
async function addRegion() {
  if (state.regions.length >= MAX_REGIONS) { toast("영역은 " + MAX_REGIONS + "개까지 만들 수 있어요."); return; }
  let n = state.regions.length + 1; while (state.regions.some((r) => r.name === "영역 " + n)) n++;
  const off = ((n - 1) % 4) * 0.06;
  const r = makeRegion(n, 0.3 + off, 0.34 + off, 0.34, 0.34);
  r.src.anim = ANIM_ORDER[(n - 1) % 4];
  state.regions.push(r);
  await mountRegion(r);
  state.selected = r.id; state.corner = null;
  applyAll(); refreshPanel(); renderChips(); scheduleSave();
}
function deleteRegion(id) {
  const i = state.regions.findIndex((r) => r.id === id); if (i < 0) return;
  const r = state.regions[i], o = rt.get(r.id);
  if (o) { clearContent(o); o.el.remove(); rt.delete(r.id); }
  store.delFile(r.id);
  state.regions.splice(i, 1);
  state.selected = state.regions.length ? state.regions[Math.min(i, state.regions.length - 1)].id : null;
  state.corner = null;
  applyAll(); refreshPanel(); renderChips(); saveNow();
}

function renderChips() {
  const c = $("chips"); c.innerHTML = "";
  state.regions.forEach((r) => {
    const b = document.createElement("button"); b.textContent = r.name; b.classList.toggle("on", r.id === state.selected);
    b.addEventListener("click", () => selectRegion(r.id)); c.appendChild(b);
  });
}

// ---------- 오른쪽 패널 ----------
function refreshPanel() {
  const s = sel(), p = $("panel");
  p.classList.toggle("fold", state.panelFold);
  $("btnFold").textContent = state.panelFold ? "▶" : "◀";
  document.body.classList.toggle("showgridreg", state.gridReg);
  document.body.classList.toggle("showgridscr", state.gridScr);
  $("cGridReg").checked = state.gridReg; $("cGridScr").checked = state.gridScr;
  $("pTitle").textContent = s ? s.name : "영역 없음";
  for (const el of $("pBody").querySelectorAll("button,select,input")) if (!["cGridReg", "cGridScr"].includes(el.id)) el.disabled = !s;
  if (!s) return;
  $("fileName").textContent = s.src.type === "anim" ? "지금: " + (ANIMS[s.src.anim] || ANIMS.aquarium).label + " (내장 애니메이션)"
    : "지금: " + (s.src.type === "video" ? "🎬 " : "🖼 ") + (s.src.name || "파일");
  const ab = $("animBtns");
  if (!ab.children.length) {
    for (const k of ANIM_ORDER) {
      const b = document.createElement("button"); b.dataset.k = k; b.textContent = ANIMS[k].emoji + " " + ANIMS[k].label;
      b.addEventListener("click", () => { const r = sel(); if (r) setAnim(r, k); }); ab.appendChild(b);
    }
  }
  for (const b of ab.children) b.classList.toggle("on", s.src.type === "anim" && s.src.anim === b.dataset.k);
  $("rVol").value = s.volume; $("vVol").textContent = s.volume + "%";
  $("btnMute").textContent = s.muted ? "🔇" : "🔊";
  $("selFit").value = s.fit;
  $("rFeather").value = s.feather; $("vFeather").textContent = s.feather + "px";
  $("rBright").value = s.brightness; $("vBright").textContent = s.brightness + "%";
  $("rOpacity").value = s.opacity; $("vOpacity").textContent = s.opacity + "%";
  $("soundSec").style.opacity = s.src.type === "video" ? "1" : ".45";
}

function bindSlider(id, key, label, unit, after) {
  const el = $(id);
  el.addEventListener("input", () => {
    const r = sel(); if (!r) return;
    r[key] = Number(el.value); $(label).textContent = el.value + unit;
    if (after) after(r); else applyRegion(r);
    drawOverlay(); scheduleSave();
  });
  el.addEventListener("change", () => el.blur());
}
bindSlider("rFeather", "feather", "vFeather", "px");
bindSlider("rBright", "brightness", "vBright", "%");
bindSlider("rOpacity", "opacity", "vOpacity", "%");
bindSlider("rVol", "volume", "vVol", "%", (r) => { const o = rt.get(r.id); if (o && o.content && o.content.tagName === "VIDEO") videoVolume(r, o.content); });
$("btnMute").addEventListener("click", () => {
  const r = sel(); if (!r) return; r.muted = !r.muted;
  const o = rt.get(r.id); if (o && o.content && o.content.tagName === "VIDEO") { o.needSound = false; videoVolume(r, o.content); }
  refreshPanel(); scheduleSave();
});
$("selFit").addEventListener("change", (e) => { const r = sel(); if (!r) return; r.fit = e.target.value; applyRegion(r); scheduleSave(); e.target.blur(); });
$("cGridReg").addEventListener("change", (e) => { state.gridReg = e.target.checked; refreshPanel(); scheduleSave(); e.target.blur(); });
$("cGridScr").addEventListener("change", (e) => { state.gridScr = e.target.checked; refreshPanel(); scheduleSave(); e.target.blur(); });
$("btnFile").addEventListener("click", () => $("fileIn").click());
$("fileIn").addEventListener("change", (e) => { const f = e.target.files[0]; const r = sel(); if (f && r) setFile(r, f); e.target.value = ""; });
$("btnFold").addEventListener("click", () => { state.panelFold = !state.panelFold; refreshPanel(); scheduleSave(); });
$("btnAdd").addEventListener("click", addRegion);
$("btnDel").addEventListener("click", () => { const r = sel(); if (r) deleteRegion(r.id); });
$("btnQuadReset").addEventListener("click", () => {
  const r = sel(); if (!r) return; r.pts = rectPts(0.5, 0.5, 0.5, 0.5); state.corner = null; applyRegion(r); drawOverlay(); saveNow();
});
$("btnPlay").addEventListener("click", () => setMode("play"));
$("btnFs").addEventListener("click", toggleFs);
$("btnHelp").addEventListener("click", () => showHelp(true));
$("btnHelpClose").addEventListener("click", () => showHelp(false));
$("btnReset").addEventListener("click", async () => {
  if (await confirmBox("처음 상태로 되돌릴까요?\n영역 모양과 설정, 저장해 둔 영상·그림이 모두 지워져요.")) await resetAll();
});

// ---------- 도움말·확인창·알림 ----------
function showHelp(on) {
  $("help").hidden = !on;
  if (!on) try { localStorage.setItem("projmap.helpSeen", "1"); } catch (e) {}
}
function confirmBox(msg) {
  return new Promise((res) => {
    $("modalMsg").innerText = msg; $("modal").hidden = false;
    const done = (v) => { $("modal").hidden = true; $("modalYes").onclick = $("modalNo").onclick = null; res(v); };
    $("modalYes").onclick = () => done(true); $("modalNo").onclick = () => done(false);
  });
}
let toastT = 0;
function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.classList.add("on");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 3600);
}

// ---------- 모드 · 전체 화면 ----------
let wake = null;
async function setMode(m) {
  if (m === state.mode) return;
  state.mode = m; drag = null;
  document.body.classList.toggle("edit", m === "edit"); document.body.classList.toggle("play", m === "play");
  $("help").hidden = true;
  if (m === "play") {
    if (!document.fullscreenElement && !params.has("nofs")) { try { await document.documentElement.requestFullscreen(); } catch (e) {} }
    try { if (navigator.wakeLock) wake = await navigator.wakeLock.request("screen"); } catch (e) {}
  } else if (wake) { try { wake.release(); } catch (e) {} wake = null; }
  resumeMedia(); drawOverlay();
}
function toggleFs() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen().catch(() => toast("이 브라우저에서는 전체 화면이 안 돼요."));
}
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && state.mode === "play") setMode("edit"); // Esc로 전체 화면을 나가면 고치는 화면으로
  setTimeout(onResize, 120);
});
function onResize() { applyAll(); }
window.addEventListener("resize", onResize);

// ---------- 키보드 ----------
window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = (e.target && e.target.tagName) || "";
  if (e.key === "Tab") { e.preventDefault(); if (!e.repeat) setMode(state.mode === "edit" ? "play" : "edit"); return; }
  if (tag === "INPUT" && e.target.type === "text") return;
  const k = e.key.toLowerCase();
  if (!$("modal").hidden) { if (k === "escape") $("modalNo").click(); return; }
  if (!$("help").hidden) { if (k === "escape" || k === "enter" || k === "h") { e.preventDefault(); showHelp(false); } return; }
  if (k === "e") { setMode(state.mode === "edit" ? "play" : "edit"); return; }
  if (k === "f") { toggleFs(); return; }
  if (k === "escape" && state.mode === "play") { setMode("edit"); return; }
  if (k === "m") { // 모든 영역 소리 켜기/끄기
    const allMuted = state.regions.every((r) => r.muted);
    for (const r of state.regions) { r.muted = !allMuted; const o = rt.get(r.id); if (o && o.content && o.content.tagName === "VIDEO") { o.needSound = false; videoVolume(r, o.content); } }
    refreshPanel(); scheduleSave(); if (state.mode === "edit") toast(allMuted ? "소리 켜기" : "소리 끄기"); return;
  }
  if (state.mode !== "edit") return;
  if (tag === "SELECT" && e.key.startsWith("Arrow")) return;
  if (k === "h" || k === "?") { showHelp(true); return; }
  if (k === "n") { addRegion(); return; }
  if (k === "p") { state.panelFold = !state.panelFold; refreshPanel(); scheduleSave(); return; }
  if (k === "g") { state.gridReg = !state.gridReg; refreshPanel(); scheduleSave(); return; }
  if (k === "delete") { const r = sel(); if (r) deleteRegion(r.id); return; }
  if (k >= "1" && k <= "4" && sel()) { state.corner = Number(k) - 1; drawOverlay(); return; }
  if (e.key.startsWith("Arrow") && sel()) {
    e.preventDefault();
    if (document.activeElement && document.activeElement.blur && document.activeElement.type === "range") document.activeElement.blur();
    const step = e.shiftKey ? 10 : 1;
    const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0, dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
    nudge(dx, dy);
  }
});
function nudge(dx, dy) {
  const s = sel(); if (!s) return;
  const ddx = dx / innerWidth, ddy = dy / innerHeight;
  if (state.corner == null) {
    let mx = ddx, my = ddy;
    for (const [x, y] of s.pts) { mx = Math.max(-x, Math.min(1 - x, mx)); my = Math.max(-y, Math.min(1 - y, my)); }
    s.pts = s.pts.map(([x, y]) => [x + mx, y + my]);
  } else {
    const q = s.pts[state.corner]; s.pts[state.corner] = [clamp(q[0] + ddx), clamp(q[1] + ddy)];
  }
  applyRegion(s); drawOverlay(); scheduleSave();
}

// ---------- 파일 끌어다 놓기 ----------
window.addEventListener("dragover", (e) => { e.preventDefault(); });
window.addEventListener("drop", (e) => {
  e.preventDefault();
  const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (!f) return;
  const r = regionAt(e.clientX, e.clientY) || sel();
  if (!r) { toast("먼저 ＋ 영역을 만들어 주세요."); return; }
  if (r.id !== state.selected) selectRegion(r.id);
  setFile(r, f);
});
window.addEventListener("contextmenu", (e) => { if (state.mode === "play") e.preventDefault(); });

// ---------- 처음으로 ----------
async function resetAll() {
  for (const r of state.regions) { const o = rt.get(r.id); if (o) { clearContent(o); o.el.remove(); } }
  rt.clear();
  await store.clearFiles(); store.clearLayout();
  state.regions = [makeRegion(1)]; state.selected = state.regions[0].id; state.corner = null;
  state.gridReg = true; state.gridScr = false;
  await Promise.all(state.regions.map(mountRegion));
  applyAll(); renderChips(); refreshPanel(); saveNow(); toast("처음 상태로 되돌렸어요.");
}

// ---------- 시작 ----------
async function init() {
  const saved = store.loadLayout();
  if (saved && saved.regions.length >= 0) {
    state.regions = saved.regions.filter((r) => r && Array.isArray(r.pts) && r.pts.length === 4).map((r, i) => Object.assign(makeRegion(i + 1), r));
    state.selected = state.regions.some((r) => r.id === saved.selected) ? saved.selected : (state.regions[0] && state.regions[0].id) || null;
    state.gridReg = saved.gridReg !== false; state.gridScr = !!saved.gridScr; state.panelFold = !!saved.panelFold;
  } else {
    state.regions = [makeRegion(1)]; state.selected = state.regions[0].id;
  }
  await Promise.all(state.regions.map(mountRegion));
  applyAll(); renderChips(); refreshPanel();
  requestAnimationFrame(frame);
  if (state.regions.some((r) => r.src.type !== "anim" && rt.get(r.id) && rt.get(r.id).kind === "missing")) toast("저장된 파일을 찾지 못한 영역이 있어요. 파일을 다시 골라 주세요.");
  let seen = false; try { seen = !!localStorage.getItem("projmap.helpSeen"); } catch (e) {}
  if (!seen && !params.has("nohelp")) showHelp(true);
  if (params.get("mode") === "play") setMode("play");
  window.__projmap = { state, rt, px, nudge, setMode, addRegion, deleteRegion, selectRegion, setFile, setAnim, applyAll, saveNow, resetAll, homography };
  document.documentElement.dataset.ready = "1";
}
init();

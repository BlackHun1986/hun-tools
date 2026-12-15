/* 포토메저 — 모든 처리는 이 기기 브라우저 안에서만 해요 (사진 업로드 없음) */
import { homography, applyH, invert3, isConvexQuad, polyArea, polyLen, dist, snapTick, fmtLen, fmtArea } from './geom.js';
import { createCamera } from './camera.js';
import { detectRuler, TICK_UNITS } from './ticks.js';
import { recognizeShape } from './shapes.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d'), loupe = $('loupe'), lctx = loupe.getContext('2d');
const COLORS = ['#35d0ba', '#ffd23f', '#ff6b9d', '#8ec5ff', '#b79cff', '#7be36b'];
const REFCOL = '#ff9f1a';
const RULER_CHIPS = [[10, '1 cm'], [50, '5 cm'], [100, '10 cm'], [150, '15 cm'], [200, '20 cm'], [300, '30 cm']];
const OBJ_CHIPS = [['card_l', '카드 긴 변', 85.6], ['card_s', '카드 짧은 변', 53.98], ['a4_l', 'A4 긴 변', 297], ['a4_s', 'A4 짧은 변', 210], ['c500', '500원 지름', 26.5], ['c100', '100원 지름', 24]];
const QUAD_CHIPS = [['card_l', '카드 85.6×54.0', 85.6, 53.98], ['card_s', '카드 세로 54.0×85.6', 53.98, 85.6], ['a4_l', 'A4 297×210', 297, 210], ['a4_s', 'A4 세로 210×297', 210, 297]];
const UNIT_MM = { mm: 1, cm: 10, m: 1000 };

const S = {
  bmp: null, W: 0, H: 0,
  view: { s: 1, tx: 0, ty: 0 },
  mode: 'ruler',
  ruler: { key: '100', mm: 100, cv: 10, cu: 'cm' },
  obj: { key: 'card_l', mm: 85.6, cv: 10, cu: 'cm' },
  quad: { key: 'card_l', w: 85.6, h: 53.98, cw: 100, ch: 100, cu: 'mm' },
  ref: [], meas: [], tool: 'line', unit: 'cm', snap: true, sel: -1, tilt: null, tab: 'ref',
  shapeType: 'auto', auto: null   /* auto: 눈금 자동 인식 진행 상태 (저장 안 함) */
};
let spaceDown = false;
let toastTimer = 0, rafPending = false, drag = null, snapPrev = null, resInfo = '';
const ptrs = new Map();
let gesture = null;

/* ---------- 좌표 ---------- */
const toScr = (p, v = S.view) => [p[0] * v.s + v.tx, p[1] * v.s + v.ty];
const toImg = (x, y, v = S.view) => [(x - v.tx) / v.s, (y - v.ty) / v.s];
const clampPt = (p) => [Math.max(0, Math.min(S.W, p[0])), Math.max(0, Math.min(S.H, p[1]))];
const stageSize = () => { const r = $('stage').getBoundingClientRect(); return [r.width, r.height]; };
const DPR = () => Math.min(2, window.devicePixelRatio || 1);

function fitView() {
  if (!S.bmp) return;
  const [w, h] = stageSize();
  const s = Math.min(w / S.W, h / S.H) * 0.97;
  S.view = { s, tx: (w - S.W * s) / 2, ty: (h - S.H * s) / 2 };
}
function minScale() { const [w, h] = stageSize(); return Math.min(w / S.W, h / S.H) * 0.5; }
function zoomAt(cx, cy, f) {
  const v = S.view, ns = Math.max(minScale(), Math.min(48, v.s * f));
  f = ns / v.s;
  v.tx = cx - (cx - v.tx) * f; v.ty = cy - (cy - v.ty) * f; v.s = ns;
  requestRender();
}

/* ---------- 축척 (화면 점 -> 실제 mm 평면 좌표) ---------- */
function refTarget() { return S.mode === 'quad' ? 4 : 2; }
function refMM() { return S.mode === 'ruler' ? S.ruler.mm : S.obj.mm; }
function getScale() {
  const n = refTarget();
  if (S.ref.length < n) return null;
  if (S.mode !== 'quad') {
    const d = dist(S.ref[0], S.ref[1]), mm = refMM();
    if (d < 1e-6 || !(mm > 0)) return null;
    const k = mm / d;
    return { kind: 'line', mmPerPx: k, toWorld: (p) => [p[0] * k, p[1] * k], fromWorld: (q) => [q[0] / k, q[1] / k], upp: () => k };
  }
  const { w, h } = S.quad;
  if (!(w > 0 && h > 0) || !isConvexQuad(S.ref)) return null;
  const H = homography(S.ref, [[0, 0], [w, 0], [w, h], [0, h]]);
  if (!H) return null;
  for (let i = 0; i < 4; i++) if (applyH(H, S.ref[i])[2] <= 0) return null;
  const Hi = invert3(H);
  const toWorld = (p) => { const q = applyH(H, p); return [q[0], q[1]]; };
  const upp = (p) => { const a = toWorld(p), b = toWorld([p[0] + 1, p[1]]), c = toWorld([p[0], p[1] + 1]); return Math.sqrt(Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))); };
  return { kind: 'quad', H, toWorld, upp, fromWorld: (q) => { const r = applyH(Hi, q); return [r[0], r[1]]; } };
}
function circleOf(m, sc) {   /* 원: 손잡이 4개(동·북·서·남)의 실제 좌표에서 중심·반지름 */
  const w = m.pts.map(sc.toWorld);
  const cx = (w[0][0] + w[1][0] + w[2][0] + w[3][0]) / 4, cy = (w[0][1] + w[1][1] + w[2][1] + w[3][1]) / 4;
  return { cx, cy, r: (dist(w[0], w[2]) + dist(w[1], w[3])) / 4 };
}
function circleOutline(m, sc, n = 96) {
  const c = circleOf(m, sc), out = [];
  for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; out.push(sc.fromWorld([c.cx + c.r * Math.cos(t), c.cy + c.r * Math.sin(t)])); }
  return out;
}
function outlinePts(m, sc) { return m.kind === 'circle' && sc && m.pts.length === 4 ? circleOutline(m, sc) : m.pts; }
function measValue(m, sc) {
  const w = m.pts.map(sc.toWorld);
  if (m.kind === 'circle' && w.length === 4) { const d = circleOf(m, sc).r * 2; return { diam: d, len: Math.PI * d, area: Math.PI * d * d / 4 }; }
  if (m.kind === 'rect' && w.length === 4) {
    const a1 = (dist(w[0], w[1]) + dist(w[3], w[2])) / 2, b1 = (dist(w[1], w[2]) + dist(w[0], w[3])) / 2;
    return { w: Math.max(a1, b1), h: Math.min(a1, b1), area: polyArea(w), len: polyLen(w, true) };
  }
  if (m.kind === 'area') return { area: polyArea(w), len: polyLen(w, true) };
  return { len: polyLen(w, false) };
}
function measLabel(m, sc) {
  if (!sc || m.pts.length < 2) return '';
  const v = measValue(m, sc);
  if (m.kind === 'circle') return '⌀ ' + fmtLen(v.diam, S.unit);
  if (m.kind === 'rect') return fmtLen(v.w, S.unit) + ' × ' + fmtLen(v.h, S.unit);
  if (m.kind === 'area') return m.pts.length >= 3 ? fmtArea(v.area, S.unit) : '';
  return fmtLen(v.len, S.unit);
}
const kindName = { line: '선', path: '꺾은선', area: '면적', circle: '원', rect: '사각형' };

/* ---------- 그리기 ---------- */
function requestRender() { if (!rafPending) { rafPending = true; requestAnimationFrame(() => { rafPending = false; render(); }); } }
function render() {
  const [w, h] = stageSize(), d = DPR();
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  paint(ctx, w, h, S.view, { dpr: d, handles: true, k: 1 });
  updateUI();
}
function pathPts(c, pts, v, close) {
  c.beginPath();
  pts.forEach((p, i) => { const q = toScr(p, v); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); });
  if (close) c.closePath();
}
function label(c, text, x, y, color, k) {
  c.font = '600 ' + Math.round(14 * k) + 'px system-ui, "Noto Sans KR", "Malgun Gothic", sans-serif';
  const w = c.measureText(text).width + 12 * k, h = 22 * k;
  c.fillStyle = 'rgba(10,12,16,.82)'; c.strokeStyle = color; c.lineWidth = 1.5 * k;
  c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, 6 * k); c.fill(); c.stroke();
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + 1 * k);
}
function dot(c, p, v, color, k, r, num, big) {
  const q = toScr(p, v);
  c.beginPath(); c.arc(q[0], q[1], r * k, 0, 6.2832);
  c.fillStyle = big ? color : '#fff'; c.fill();
  c.lineWidth = 2 * k; c.strokeStyle = big ? '#fff' : color; c.stroke();
  if (big) { c.beginPath(); c.arc(q[0], q[1], 1.6 * k, 0, 6.2832); c.fillStyle = '#000'; c.fill(); }
  if (num != null) { c.fillStyle = '#111'; c.font = '700 ' + Math.round(11 * k) + 'px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(num, q[0] + (big ? 0 : 0), q[1] - r * k - 9 * k); }
}
function strokeLine(c, pts, v, color, wd, close, dash) {
  pathPts(c, pts, v, close);
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.setLineDash(dash || []);
  c.strokeStyle = 'rgba(0,0,0,.65)'; c.lineWidth = wd + 2.5; c.stroke();
  c.strokeStyle = color; c.lineWidth = wd; c.stroke();
  c.setLineDash([]);
}
function paintTicks(c, v, k) {
  const r = S.auto.res, a = toScr(r.p0, v), b = toScr(r.p1, v);
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  c.save(); c.lineCap = 'round';
  c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.5 * k; c.setLineDash([6 * k, 5 * k]); c.stroke(); c.setLineDash([]);
  const step = Math.max(1, Math.floor(r.marks.length / 400));
  r.marks.forEach((m, i) => {
    if (i % step) return;
    const q = toScr(m.p, v), long = r.unitLong && ((m.k % r.unitLong) === 0), h = (long ? 13 : 8) * k;
    c.beginPath(); c.moveTo(q[0] - nx * h, q[1] - ny * h); c.lineTo(q[0] + nx * h, q[1] + ny * h);
    c.strokeStyle = m.hit ? (long ? '#ffffff' : '#7be36b') : '#ff9f1a'; c.lineWidth = (long ? 2.4 : 1.6) * k; c.stroke();
  });
  c.restore();
}
/* o: { handles, k(글자·선 굵기 배율), dpr, loupe } */
function paint(c, w, h, v, o) {
  const k = o.k || 1;
  c.setTransform(o.dpr || 1, 0, 0, o.dpr || 1, 0, 0);
  c.fillStyle = '#08090c'; c.fillRect(0, 0, w, h);
  if (!S.bmp) return;
  c.imageSmoothingEnabled = v.s < 3; c.imageSmoothingQuality = 'high';
  c.drawImage(S.bmp, v.tx, v.ty, S.W * v.s, S.H * v.s);
  const sc = getScale();
  const lw = 2.5 * k;
  /* 기준 */
  if (S.ref.length) {
    if (S.mode === 'quad') {
      const pts = S.ref;
      if (pts.length >= 2) strokeLine(c, pts, v, REFCOL, lw, pts.length === 4, pts.length < 4 ? [8 * k, 6 * k] : null);
      if (pts.length === 4 && sc) {
        const e = [[0, 1, S.quad.w], [1, 2, S.quad.h], [2, 3, S.quad.w], [3, 0, S.quad.h]];
        e.forEach(([a, b, len], i) => { if (i > 1) return; const m = toScr([(pts[a][0] + pts[b][0]) / 2, (pts[a][1] + pts[b][1]) / 2], v); label(c, (i === 0 ? '가로 ' : '세로 ') + fmtLen(len, 'mm').replace('.0 ', ' '), m[0], m[1], REFCOL, k); });
      }
    } else if (S.ref.length === 2) {
      strokeLine(c, S.ref, v, REFCOL, lw, false);
      const m = toScr([(S.ref[0][0] + S.ref[1][0]) / 2, (S.ref[0][1] + S.ref[1][1]) / 2], v);
      label(c, '기준 ' + mmLabel(refMM()), m[0], m[1] - 18 * k, REFCOL, k);
    }
  }
  /* 측정 */
  S.meas.forEach((m, i) => {
    const col = COLORS[i % COLORS.length], sel = i === S.sel;
    const wd = lw * (sel ? 1.5 : 1);
    const closed = m.kind === 'area' || m.kind === 'circle' || m.kind === 'rect', op = outlinePts(m, sc);
    if (closed && op.length >= 3) { pathPts(c, op, v, true); c.fillStyle = col + '33'; c.fill(); }
    if (op.length >= 2) strokeLine(c, op, v, col, wd, closed && op.length >= 3);
    if (m.pts.length >= 2) {
      const txt = measLabel(m, sc);
      if (txt) {
        if (m.kind === 'area' || m.kind === 'circle' || m.kind === 'rect') { const cx = m.pts.reduce((a, p) => a + p[0], 0) / m.pts.length, cy = m.pts.reduce((a, p) => a + p[1], 0) / m.pts.length, q = toScr([cx, cy], v); label(c, txt, q[0], q[1], col, k); }
        else if (m.kind === 'line') { const a = toScr(m.pts[0], v), b = toScr(m.pts[1], v); label(c, txt, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 17 * k, col, k); }
        else { const q = toScr(m.pts[m.pts.length - 1], v); label(c, '합계 ' + txt, q[0], q[1] - 20 * k, col, k); }
      }
    }
  });
  /* 눈금 자동 인식: 결과 눈금 표시 */
  if (S.auto && S.auto.res && !S.auto.res.fail && o.handles) paintTicks(c, v, k);
  /* 지금 그리는 선 / 도형 스케치 */
  if (gesture && gesture.type === 'stroke' && gesture.pts.length > 1 && o.handles) {
    const pts = gesture.mode === 'tick' ? [gesture.pts[0], gesture.pts[gesture.pts.length - 1]] : gesture.pts;
    strokeLine(c, pts, v, gesture.mode === 'tick' ? '#ffffff' : '#ffe14d', 3 * k, false, [9 * k, 6 * k]);
  }
  /* 점 (손잡이) */
  const hr = o.handles ? 9 : 4.5;
  S.ref.forEach((p, i) => dot(c, p, v, REFCOL, k, hr, o.handles ? String(i + 1) : null, o.handles));
  S.meas.forEach((m, i) => m.pts.forEach((p, j) => dot(c, p, v, COLORS[i % COLORS.length], k, hr, null, o.handles)));
  if (S.auto && S.auto.phase === 'result' && S.auto.res && !S.auto.res.fail && o.handles) { dot(c, S.auto.res.pFirst, v, '#7be36b', k, 6, null, true); dot(c, S.auto.res.pLast, v, '#7be36b', k, 6, null, true); }
  if (o.caption) {
    const lines = o.caption; c.font = '600 ' + Math.round(13 * k) + 'px system-ui, "Noto Sans KR", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    const lh = 18 * k; let y = h - 10 * k - (lines.length - 1) * lh;
    const mw = Math.max(...lines.map((t) => c.measureText(t).width)) + 16 * k;
    c.fillStyle = 'rgba(10,12,16,.75)'; c.fillRect(8 * k, y - lh + 3 * k, mw, lines.length * lh + 6 * k);
    c.fillStyle = '#fff'; lines.forEach((t, i) => c.fillText(t, 16 * k, y + i * lh));
  }
}

/* ---------- 확대 돋보기 ---------- */
function showLoupe(p) {
  const d = DPR(), sz = 120;
  if (loupe.width !== sz * d) { loupe.width = sz * d; loupe.height = sz * d; }
  const ls = Math.min(10, Math.max(S.view.s * 3, 2.5));
  const v = { s: ls, tx: sz / 2 - p[0] * ls, ty: sz / 2 - p[1] * ls };
  paint(lctx, sz, sz, v, { dpr: d, handles: false, k: 0.8 });
  lctx.setTransform(d, 0, 0, d, 0, 0);
  if (snapPrev) { /* 눈금 맞춤 예상 위치 */
    const q = toScr(snapPrev.p, v), nx = -snapPrev.dir[1], ny = snapPrev.dir[0];
    lctx.strokeStyle = '#3ddc84'; lctx.lineWidth = 2; lctx.beginPath(); lctx.moveTo(q[0] - nx * 16, q[1] - ny * 16); lctx.lineTo(q[0] + nx * 16, q[1] + ny * 16); lctx.stroke();
  }
  lctx.strokeStyle = 'rgba(255,255,255,.95)'; lctx.lineWidth = 1;
  lctx.beginPath(); lctx.moveTo(sz / 2, sz / 2 - 18); lctx.lineTo(sz / 2, sz / 2 - 4); lctx.moveTo(sz / 2, sz / 2 + 4); lctx.lineTo(sz / 2, sz / 2 + 18);
  lctx.moveTo(sz / 2 - 18, sz / 2); lctx.lineTo(sz / 2 - 4, sz / 2); lctx.moveTo(sz / 2 + 4, sz / 2); lctx.lineTo(sz / 2 + 18, sz / 2); lctx.stroke();
  lctx.fillStyle = '#ff2d55'; lctx.beginPath(); lctx.arc(sz / 2, sz / 2, 1.6, 0, 6.2832); lctx.fill();
  const q = toScr(p), [w] = stageSize();
  let x = Math.max(4, Math.min(w - sz - 4, q[0] - sz / 2)), y = q[1] - sz - 46;
  if (y < 4) y = q[1] + 56;
  loupe.style.left = x + 'px'; loupe.style.top = y + 'px'; loupe.hidden = false;
}
const hideLoupe = () => { loupe.hidden = true; snapPrev = null; };

/* ---------- 눈금 맞추기 ---------- */
function makeLum(p, half) {
  const x0 = Math.max(0, Math.floor(p[0] - half)), y0 = Math.max(0, Math.floor(p[1] - half));
  const x1 = Math.min(S.W, Math.ceil(p[0] + half)), y1 = Math.min(S.H, Math.ceil(p[1] + half));
  const w = x1 - x0, h = y1 - y0;
  if (w < 4 || h < 4) return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(S.bmp, x0, y0, w, h, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data;
  const L = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) L[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  return (x, y) => {
    let fx = x - x0 - 0.5, fy = y - y0 - 0.5;
    fx = Math.max(0, Math.min(w - 1.001, fx)); fy = Math.max(0, Math.min(h - 1.001, fy));
    const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
    return (L[iy * w + ix] * (1 - ax) + L[iy * w + ix + 1] * ax) * (1 - ay) + (L[(iy + 1) * w + ix] * (1 - ax) + L[(iy + 1) * w + ix + 1] * ax) * ay;
  };
}
/* 자 방향(다른 끝점 방향)으로 눈금선을 찾아 p를 옮긴 위치를 돌려줘요 */
function findSnap(p, other) {
  if (!S.bmp || !S.snap || S.mode !== 'ruler') return null;
  const dx = p[0] - other[0], dy = p[1] - other[1], L = Math.hypot(dx, dy);
  if (L < 20) return null;
  const dir = [dx / L, dy / L];
  const R = Math.max(2, Math.min(40, 11 / S.view.s));
  const lum = makeLum(p, R + 22);
  if (!lum) return null;
  const r = snapTick(lum, p, dir, R, 2);
  if (!r) return null;
  return { p: [p[0] + dir[0] * r.t, p[1] + dir[1] * r.t], dir, t: r.t, strength: r.strength };
}
function autoSnapRef(i, both) {
  if (S.mode !== 'ruler' || !S.snap || S.ref.length < 2) return;
  const msgs = [];
  const a = findSnap(S.ref[i], S.ref[1 - i]);
  if (a) { S.ref[i] = clampPt(a.p); msgs.push(Math.abs(a.t * S.view.s).toFixed(1)); }
  if (both) { const b = findSnap(S.ref[1 - i], S.ref[i]); if (b) { S.ref[1 - i] = clampPt(b.p); } }
  if (a || both) toast('눈금선에 맞췄어요' + (a ? ' (' + Math.abs(a.t).toFixed(1) + 'px 이동)' : '') + ' · 어긋나면 점을 끌어 고치거나 “눈금 맞춤”을 꺼요');
}

/* ---------- 입력: 탭·끌기·핀치·휠 ---------- */
function handles() {
  const out = [];
  S.ref.forEach((p, i) => out.push({ ref: true, i, p }));
  S.meas.forEach((m, mi) => m.pts.forEach((p, pi) => out.push({ ref: false, mi, i: pi, p })));
  return out;
}
function drawMode() {
  if (!S.bmp) return null;
  if (S.auto && (S.auto.phase === 'draw')) return 'tick';
  if (S.tool === 'shape' && S.ref.length >= refTarget() && getScale()) return 'shape';
  return null;
}
function hitHandle(x, y, touch) {
  const R = touch ? 26 : 15;
  let best = null, bd = R;
  const dm = drawMode();
  if (dm === 'tick') return null;
  handles().forEach((h) => { if (dm === 'shape' && !h.ref && h.mi !== S.sel) return; const q = toScr(h.p), d = Math.hypot(q[0] - x, q[1] - y); if (d <= bd) { bd = d; best = h; } });
  return best;
}
const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function pinchState() {
  const a = [...ptrs.values()];
  return { d: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), c: [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2] };
}
cv.addEventListener('pointerdown', (e) => {
  if (!S.bmp) return;
  cv.setPointerCapture(e.pointerId);
  const p = pos(e); ptrs.set(e.pointerId, p);
  if (ptrs.size === 2) { drag = null; hideLoupe(); const ps = pinchState(); gesture = { type: 'pinch', d: ps.d, c: ps.c, v: { ...S.view } }; return; }
  if (ptrs.size > 2) return;
  const touch = e.pointerType !== 'mouse';
  const dm = drawMode(), alt = e.button === 1 || e.button === 2 || spaceDown;
  const h = dm && alt ? null : hitHandle(p[0], p[1], touch);
  if (h) {
    const q = toScr(h.p);
    drag = { h, off: [q[0] - p[0], q[1] - p[1]], moved: false, start: p };
    gesture = null;
  } else if (dm && !alt) {
    gesture = { type: 'stroke', mode: dm, pts: [clampPt(toImg(p[0], p[1]))] };
    requestRender();
  } else {
    gesture = { type: 'pan', start: p, v: { ...S.view }, moved: false };
  }
});
cv.addEventListener('pointermove', (e) => {
  if (!ptrs.has(e.pointerId)) return;
  const p = pos(e); ptrs.set(e.pointerId, p);
  if (gesture && gesture.type === 'pinch' && ptrs.size === 2) {
    const ps = pinchState(), v = gesture.v;
    const ns = Math.max(minScale(), Math.min(48, v.s * ps.d / gesture.d)), f = ns / v.s;
    S.view = { s: ns, tx: ps.c[0] - (gesture.c[0] - v.tx) * f, ty: ps.c[1] - (gesture.c[1] - v.ty) * f };
    requestRender(); return;
  }
  if (gesture && gesture.type === 'stroke') {
    const ip = clampPt(toImg(p[0], p[1])), lp = gesture.pts[gesture.pts.length - 1];
    if (Math.hypot((ip[0] - lp[0]) * S.view.s, (ip[1] - lp[1]) * S.view.s) >= 2) { gesture.pts.push(ip); requestRender(); }
    return;
  }
  if (drag) {
    if (!drag.moved && Math.hypot(p[0] - drag.start[0], p[1] - drag.start[1]) < 4) return;
    drag.moved = true;
    const np = clampPt(toImg(p[0] + drag.off[0], p[1] + drag.off[1]));
    const arr = drag.h.ref ? S.ref : S.meas[drag.h.mi].pts;
    arr[drag.h.i] = np;
    snapPrev = null;
    if (drag.h.ref && S.mode === 'ruler' && S.ref.length === 2) { const s = findSnap(np, S.ref[1 - drag.h.i]); if (s) snapPrev = s; }
    showLoupe(np); requestRender(); return;
  }
  if (gesture && gesture.type === 'pan') {
    const dx = p[0] - gesture.start[0], dy = p[1] - gesture.start[1];
    if (!gesture.moved && Math.hypot(dx, dy) > 6) gesture.moved = true;
    if (gesture.moved) { S.view.tx = gesture.v.tx + dx; S.view.ty = gesture.v.ty + dy; cv.classList.add('pan'); requestRender(); }
  }
});
function endPtr(e) {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (gesture && gesture.type === 'pinch') { if (ptrs.size < 2) gesture = ptrs.size ? { type: 'pan', start: [...ptrs.values()][0], v: { ...S.view }, moved: true } : null; return; }
  cv.classList.remove('pan');
  if (gesture && gesture.type === 'stroke') { const g = gesture; gesture = null; if (e.type === 'pointerup') finishStroke(g); requestRender(); return; }
  if (drag) {
    const d = drag; drag = null; hideLoupe();
    if (e.type === 'pointercancel') { requestRender(); return; }
    if (!d.moved) { if (!d.h.ref) { S.sel = d.h.mi; } requestRender(); return; }
    if (d.h.ref) autoSnapRef(d.h.i, false);
    changed(); return;
  }
  if (gesture && gesture.type === 'pan') {
    const g = gesture; gesture = null;
    if (!g.moved && e.type === 'pointerup' && !drawMode()) tapAt(pos(e));
  }
}
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('wheel', (e) => { if (!S.bmp) return; e.preventDefault(); const p = pos(e); zoomAt(p[0], p[1], Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018))); }, { passive: false });
cv.addEventListener('contextmenu', (e) => e.preventDefault());

/* 탭 = 점 찍기: 기준이 덜 찍혔으면 기준 점, 아니면 재기 점 */
function tapAt(p) {
  const ip = clampPt(toImg(p[0], p[1]));
  if (S.ref.length < refTarget()) {
    S.ref.push(ip);
    if (S.ref.length === refTarget()) {
      autoSnapRef(S.ref.length - 1, true);
      if (S.mode === 'quad' && !isConvexQuad(S.ref)) toast('꼭짓점이 꼬였어요. 시계 방향으로 1→2→3→4 순서로 찍어 주세요');
      else if (getScale()) { setTab('meas'); toast('기준이 정해졌어요. 이제 재고 싶은 곳을 찍어 보세요'); }
    }
    changed(); return;
  }
  if (!getScale()) { toast('기준 설정을 확인해 주세요 (길이 값 또는 꼭짓점 순서)'); return; }
  if (S.tool === 'shape') { toast('도형 자동 모드: 물체 둘레를 대충 그려 보세요 (드래그)'); return; }
  let m = S.meas[S.meas.length - 1];
  if (!m || m.done || m.kind !== S.tool) {
    if (m && !m.done) finishMeas(true);
    m = { kind: S.tool, pts: [], done: false }; S.meas.push(m);
  }
  m.pts.push(ip);
  if (m.kind === 'line' && m.pts.length === 2) m.done = true;
  S.sel = S.meas.length - 1;
  if (S.tab !== 'meas') setTab('meas');
  changed();
}
/* ---------- 그린 선 처리: 눈금 자동 인식 / 도형 자동 인식 ---------- */
function strokeLenScr(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L * S.view.s; }
function finishStroke(g) {
  if (g.mode === 'tick') {
    const p0 = g.pts[0], p1 = g.pts[g.pts.length - 1];
    if (Math.hypot((p1[0] - p0[0]) * S.view.s, (p1[1] - p0[1]) * S.view.s) < 40) { toast('선이 너무 짧아요. 눈금을 따라 길게 그어 주세요'); return; }
    runTick(p0, p1);
  } else {
    if (strokeLenScr(g.pts) < 50) { toast('조금 더 크게 그려 주세요 (물체 둘레를 한 바퀴)'); return; }
    runShape(g.pts, null);
  }
}
function runTick(p0, p1) {
  S.auto = { phase: 'busy', p0, p1 }; toast('눈금을 찾는 중…'); buildRefBody(); updateUI();
  return new Promise((done) => setTimeout(() => {
    let res; try { res = detectRuler(S.bmp, p0, p1); } catch (err) { res = { fail: 'error' }; }
    if (res && !res.fail) {
      res.p0 = p0; res.p1 = p1;
      S.auto = { phase: 'result', res, unit: res.pattern === 'inch' ? 'in16' : 'mm' };
      applyTickUnit();
    } else S.auto = { phase: 'fail', res, p0, p1 };
    $('toast').hidden = true; buildRefBody(); setTab('ref'); requestRender(); done(S.auto);
  }, 30));
}
function tickUnit() { return TICK_UNITS.find((x) => x.k === S.auto.unit) || TICK_UNITS[0]; }
function applyTickUnit() {
  const r = S.auto.res, u = tickUnit();
  r.unitLong = u.k === 'mm' ? 10 : u.k === 'half' ? 20 : u.k === 'in16' ? 16 : u.k === 'in8' ? 8 : u.k === 'in4' ? 4 : 0;
}
function acceptTick() {
  const au = S.auto; if (!au || !au.res || au.res.fail) return;
  const r = au.res, u = tickUnit(), total = (r.kLast - r.kFirst) * u.mm;
  S.mode = 'ruler'; S.ruler.key = 'custom'; S.ruler.cu = 'mm'; S.ruler.cv = +total.toFixed(4); S.ruler.mm = S.ruler.cv;
  S.ref = [r.pFirst, r.pLast]; S.sel = -1;
  const per = r.Tpx / u.mm;
  S.auto = null; buildRefBody(); setTab('meas');
  toast('기준을 자동으로 정했어요 · 1 mm = ' + per.toFixed(2) + ' 픽셀. 이제 재고 싶은 곳을 재 보세요');
  changed();
}
function startTickDraw() {
  if (!S.bmp) { toast('먼저 사진을 열어 주세요'); return; }
  S.mode = 'ruler'; S.auto = { phase: 'draw' }; buildRefBody(); setTab('ref'); updateUI(); requestRender();
}
function cancelTick() { S.auto = null; buildRefBody(); updateUI(); requestRender(); }
const tickFailMsg = { short: '선이 너무 짧아요', weak: '눈금 무늬가 안 보여요', noPeak: '눈금 간격을 못 찾았어요', fewTicks: '눈금이 너무 적게 걸렸어요', flat: '눈금 무늬가 안 보여요', error: '분석 중 문제가 생겼어요' };
function tickCardHTML() {
  const au = S.auto, r = au.res; if (!r || r.fail) return '';
  const u = tickUnit(), per = r.Tpx / u.mm, total = (r.kLast - r.kFirst) * u.mm;
  const conf = r.conf === 'high' ? '<b class="t-ok">신뢰도 높음</b>' : r.conf === 'low' ? '<b class="t-mid">신뢰도 낮음</b>' : '<b class="t-bad">신뢰도 매우 낮음</b>';
  const pat = r.pattern === 'mm' ? 'mm 눈금 모양(5·10칸마다 긴 눈금)을 확인했어요' : r.pattern === 'inch' ? '인치 눈금 모양(1/16·1/8…)을 확인했어요' : '눈금 길이 패턴은 확실치 않아요 — <b>한 칸이 얼마인지</b> 아래에서 확인해 주세요';
  return '<div class="autoRes">' +
    '<div class="big">1 mm = ' + per.toFixed(2) + ' 픽셀 · ' + conf + '</div>' +
    '<div class="dim">눈금 ' + (r.kLast - r.kFirst + 1) + '개 · 덮은 길이 ' + total.toFixed(1) + ' mm (' + u.label + ' 칸 기준)</div>' +
    '<div class="dim">' + pat + '</div>' +
    (r.conf !== 'high' ? '<div class="dim warn">선을 눈금에 더 바짝, 더 길게(눈금이 여러 개 걸리게) 다시 그어 보세요.</div>' : '') +
    '</div>';
}
function runShape(stroke, typeOverride) {
  const sc = getScale(); if (!sc) return;
  let res; try { res = recognizeShape(S.bmp, stroke, typeOverride || S.shapeType, sc); } catch (err) { res = null; }
  if (!res) { toast('도형을 인식하지 못했어요. 조금 더 크게, 한 바퀴 그려 보세요'); return; }
  const m = { kind: res.kind, pts: res.pts, done: true, how: res.how, stroke: stroke.filter((_, i) => i % Math.max(1, Math.floor(stroke.length / 60)) === 0) };
  S.meas.push(m); S.sel = S.meas.length - 1;
  const nm = res.kind === 'circle' ? '원' : '사각형';
  toast(res.how === 'edge' ? nm + '으로 인식하고 가장자리에 맞췄어요 · 점을 끌어 미세 조정하세요' : nm + '으로 인식했어요. 가장자리가 뚜렷하지 않아 그린 모양 그대로 맞췄어요 · 점을 끌어 고쳐 주세요');
  setTab('meas'); changed();
}
function finishMeas(silent) {
  const m = S.meas[S.meas.length - 1];
  if (!m || m.done) return;
  const need = m.kind === 'area' ? 3 : 2;
  if (m.pts.length < need) { S.meas.pop(); if (!silent) toast('점이 모자라서 취소했어요'); } else m.done = true;
  changed();
}

/* ---------- UI ---------- */
function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3800); }
function setTab(t) {
  S.tab = t;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  ['ref', 'meas', 'info'].forEach((n) => { $('tab-' + n).hidden = n !== t; });
  updateUI();
}
document.querySelectorAll('#tabs button').forEach((b) => { b.onclick = () => setTab(b.dataset.tab); });
const mmLabel = (mm) => (mm >= 1000 ? mm / 1000 + ' m' : mm >= 10 ? +(mm / 10).toFixed(2) + ' cm' : +mm.toFixed(2) + ' mm');
function chipRow(items, curKey, onPick) {
  const wrap = document.createElement('div'); wrap.className = 'chips';
  items.forEach(([key, text]) => { const b = document.createElement('button'); b.textContent = text; if (key === curKey) b.classList.add('on'); b.onclick = () => onPick(key); wrap.appendChild(b); });
  return wrap;
}
function customRow(cfg, fields, units) {
  const w = document.createElement('div'); w.className = 'custom';
  fields.forEach(([key, ph]) => { const i = document.createElement('input'); i.type = 'number'; i.step = 'any'; i.min = '0'; i.placeholder = ph; i.value = cfg[key]; i.dataset.k = key; i.oninput = () => { cfg[key] = parseFloat(i.value); applyCustom(); }; w.appendChild(i); });
  const s = document.createElement('select'); ['mm', 'cm', 'm'].forEach((u) => { const o = document.createElement('option'); o.value = u; o.textContent = u; if (u === cfg.cu) o.selected = true; s.appendChild(o); });
  s.onchange = () => { cfg.cu = s.value; applyCustom(); }; w.appendChild(s);
  return w;
}
function applyCustom() {
  if (S.mode === 'ruler' && S.ruler.key === 'custom') S.ruler.mm = S.ruler.cv * UNIT_MM[S.ruler.cu];
  if (S.mode === 'object' && S.obj.key === 'custom') S.obj.mm = S.obj.cv * UNIT_MM[S.obj.cu];
  if (S.mode === 'quad' && S.quad.key === 'custom') { S.quad.w = S.quad.cw * UNIT_MM[S.quad.cu]; S.quad.h = S.quad.ch * UNIT_MM[S.quad.cu]; }
  changed(true);
}
function buildRefBody() {
  const b = $('refBody'); b.innerHTML = '';
  if (S.mode === 'ruler') {
    const au = S.auto, box = document.createElement('div'); box.className = 'autoBox';
    if (!au) {
      const bt = document.createElement('button'); bt.id = 'btnAuto'; bt.className = 'primary'; bt.textContent = '🔍 눈금 자동 인식'; bt.onclick = startTickDraw; box.appendChild(bt);
      const d = document.createElement('div'); d.className = 'dim'; d.textContent = '자의 눈금 줄을 따라 선을 쓱 그으면 눈금 간격을 알아서 찾아요'; box.appendChild(d);
    } else if (au.phase === 'draw' || au.phase === 'busy') {
      const d = document.createElement('div'); d.className = 'dim'; d.innerHTML = au.phase === 'busy' ? '눈금을 찾는 중…' : '<b>눈금 줄을 따라 길게 선을 그으세요</b> (눈금이 많이 걸릴수록 정확해요). 사진 이동은 두 손가락 · PC는 오른쪽 버튼 드래그'; box.appendChild(d);
      const bt = document.createElement('button'); bt.textContent = '취소'; bt.onclick = cancelTick; box.appendChild(bt);
    } else if (au.phase === 'fail') {
      const d = document.createElement('div'); d.className = 'autoRes'; d.innerHTML = '<div class="big"><b class="t-bad">눈금을 못 찾았어요</b></div><div class="dim">' + (tickFailMsg[au.res && au.res.fail] || '다시 시도해 주세요') + '. 눈금이 또렷한 부분을 따라 더 길게 그어 보세요. 안 되면 아래에서 직접 두 눈금을 찍어도 돼요.</div>'; box.appendChild(d);
      const row = document.createElement('div'); row.className = 'row';
      const b1 = document.createElement('button'); b1.className = 'primary'; b1.textContent = '↺ 다시 그리기'; b1.onclick = startTickDraw; row.appendChild(b1);
      const b2 = document.createElement('button'); b2.textContent = '직접 입력으로'; b2.onclick = cancelTick; row.appendChild(b2); box.appendChild(row);
    } else if (au.phase === 'result') {
      const d = document.createElement('div'); d.innerHTML = tickCardHTML(); box.appendChild(d);
      const lab = document.createElement('div'); lab.className = 'dim'; lab.textContent = '눈금 한 칸의 길이:'; box.appendChild(lab);
      box.appendChild(chipRow(TICK_UNITS.map((x) => [x.k, x.label]), au.unit, (kk) => { au.unit = kk; applyTickUnit(); buildRefBody(); requestRender(); }));
      const row = document.createElement('div'); row.className = 'row';
      const b1 = document.createElement('button'); b1.id = 'btnAccept'; b1.className = 'primary'; b1.textContent = '✔ 이 값으로 기준 설정'; b1.onclick = acceptTick; if (au.res.conf === 'bad') b1.disabled = true; row.appendChild(b1);
      const b2 = document.createElement('button'); b2.textContent = '↺ 다시'; b2.onclick = startTickDraw; row.appendChild(b2);
      const b3 = document.createElement('button'); b3.textContent = '직접 입력'; b3.onclick = cancelTick; row.appendChild(b3); box.appendChild(row);
      const tp = document.createElement('div'); tp.className = 'dim'; tp.innerHTML = '⚠ 자는 재려는 물체와 <b>같은 평면</b>에 두고, 사진은 <b>정면에서</b> 찍어야 정확해요.'; box.appendChild(tp);
    }
    b.appendChild(box);
    if (au) return;   /* 자동 인식 중에는 직접 고르는 칩을 숨겨요 */
    const lab = document.createElement('div'); lab.className = 'tip'; lab.textContent = '자 위의 두 눈금 사이 거리를 고르세요:'; b.appendChild(lab);
    const items = RULER_CHIPS.map(([mm, t]) => [String(mm), t]).concat([['custom', '직접 입력']]);
    b.appendChild(chipRow(items, S.ruler.key, (k) => { S.ruler.key = k; S.ruler.mm = k === 'custom' ? S.ruler.cv * UNIT_MM[S.ruler.cu] : +k; buildRefBody(); changed(true); }));
    if (S.ruler.key === 'custom') b.appendChild(customRow(S.ruler, [['cv', '길이']]));
  } else if (S.mode === 'object') {
    const lab = document.createElement('div'); lab.className = 'tip'; lab.textContent = '기준물의 어느 길이를 잴지 고르세요 (양 끝 두 점을 찍어요):'; b.appendChild(lab);
    const items = OBJ_CHIPS.map(([k, t, mm]) => [k, t + ' ' + mm + 'mm']).concat([['custom', '직접 입력']]);
    b.appendChild(chipRow(items, S.obj.key, (k) => { S.obj.key = k; const f = OBJ_CHIPS.find((x) => x[0] === k); S.obj.mm = k === 'custom' ? S.obj.cv * UNIT_MM[S.obj.cu] : f[2]; buildRefBody(); changed(true); }));
    if (S.obj.key === 'custom') b.appendChild(customRow(S.obj, [['cv', '길이']]));
  } else {
    const lab = document.createElement('div'); lab.className = 'tip'; lab.textContent = '사각형 크기 (1→2번 점 사이가 가로, 2→3번 점 사이가 세로):'; b.appendChild(lab);
    const items = QUAD_CHIPS.map(([k, t]) => [k, t]).concat([['custom', '직접 입력']]);
    b.appendChild(chipRow(items, S.quad.key, (k) => { S.quad.key = k; const f = QUAD_CHIPS.find((x) => x[0] === k); if (f) { S.quad.w = f[2]; S.quad.h = f[3]; } else { S.quad.w = S.quad.cw * UNIT_MM[S.quad.cu]; S.quad.h = S.quad.ch * UNIT_MM[S.quad.cu]; } buildRefBody(); changed(true); }));
    if (S.quad.key === 'custom') b.appendChild(customRow(S.quad, [['cw', '가로'], ['ch', '세로']]));
  }
}
const TIPS = {
  ruler: '💡 눈금 두 곳은 <b>최대한 멀리</b> 잡으세요(예: 0과 20 cm). 자는 물체와 <b>같은 평면·같은 거리</b>에 두고, 폰은 <b>정면에서</b> 찍을수록 정확해요.',
  object: '💡 기준물은 재려는 물체와 <b>같은 평면·같은 거리</b>에 두세요. 정면에서 찍을수록 정확해요. 동전·카드는 작아서 오차가 커질 수 있어요.',
  quad: '💡 카드·A4 같은 <b>직사각형 네 모서리</b>를 시계 방향으로 찍으세요. 비스듬히 찍어도 그 <b>평면 위</b>는 정확히 재요. 물체는 같은 평면 위에 있어야 해요.'
};
function refHint() {
  if (!S.bmp) return '';
  if (S.auto && S.auto.phase === 'draw') return '<b>🔍 자의 눈금 줄을 따라 길게 선을 그으세요</b> · 이동: 두 손가락 / 마우스 오른쪽 버튼';
  if (S.auto && S.auto.phase === 'busy') return '<b>눈금을 찾는 중…</b>';
  if (S.auto && S.auto.phase === 'result') return '<b>눈금을 찾았어요</b> — 초록·흰 줄이 인식된 눈금이에요. 맞으면 [이 값으로 기준 설정]';
  const n = refTarget();
  if (S.ref.length < n) {
    if (S.mode === 'ruler') return '<b>① 자 위의 눈금 두 곳을 탭하세요</b> (' + S.ref.length + '/2) — ' + mmLabel(S.ruler.mm) + ' 떨어진 두 눈금';
    if (S.mode === 'object') return '<b>① 기준물의 양 끝 두 점을 탭하세요</b> (' + S.ref.length + '/2) — ' + mmLabel(S.obj.mm);
    return '<b>① 사각형의 모서리를 시계 방향으로 탭하세요</b> (' + S.ref.length + '/4)';
  }
  const m = S.meas[S.meas.length - 1];
  if (!getScale()) return '<b>기준이 올바르지 않아요</b> — 값이나 꼭짓점 순서를 확인해 주세요';
  if (m && !m.done) return '<b>② ' + kindName[m.kind] + '</b>: 점을 더 탭하세요 (' + m.pts.length + '개) · 끝나면 [완료]';
  const t = { line: '재고 싶은 곳의 두 점을 탭하세요', path: '꺾은선의 점들을 차례로 탭하고 [완료]를 누르세요', area: '면적의 꼭짓점들을 탭하고 [완료]를 누르세요', shape: '물체 둘레를 대충 한 바퀴 그리세요 — 원·사각형을 자동으로 잡아요' }[S.tool];
  if (S.tool === 'shape') return '<b>② ' + t + '</b> · 이동은 두 손가락 / 오른쪽 버튼 드래그';
  return '<b>② ' + t + '</b> · 점은 끌어서 미세 조정 · 두 손가락으로 확대';
}
function tiltDesc(t) {
  if (!t) return null;
  const cls = t.total <= 1.5 ? 'ok' : t.total <= 3 ? 'mid' : 'bad';
  const mode = t.mode === 'flat' ? '아래로 촬영(책상)' : '정면 촬영(벽·물체)';
  const note = cls === 'ok' ? '수평이 아주 좋아요. 기준과 물체가 가까우면 오차는 대략 1% 안팎이에요.'
    : cls === 'mid' ? '조금 기울었어요. 기준과 물체를 가까이 두면 괜찮지만, 멀리 떨어져 있으면 1~2% 오차가 날 수 있어요.'
    : '기울기가 커요(3° 초과). 기준과 물체가 멀면 몇 % 오차가 날 수 있어요. 다시 찍거나 4점 보정을 쓰세요.';
  return { cls, text: '📐 촬영 기울기 ' + t.total.toFixed(1) + '° · ' + mode, note };
}
function updateUI() {
  const has = !!S.bmp;
  $('empty').hidden = has; $('zoomBtns').hidden = !has; $('btnSave').disabled = !has;
  const hint = $('hint'); const hh = refHint(); hint.hidden = !hh; hint.innerHTML = hh;
  document.querySelectorAll('#modeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === S.mode));
  document.querySelectorAll('#toolSeg button').forEach((b) => b.classList.toggle('on', b.dataset.tool === S.tool));
  $('shapeRow').hidden = S.tool !== 'shape';
  document.querySelectorAll('#shapeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.st === S.shapeType));
  document.querySelectorAll('#unitSeg button').forEach((b) => b.classList.toggle('on', b.dataset.unit === S.unit));
  $('snapWrap').hidden = S.mode !== 'ruler'; $('snapChk').checked = S.snap;
  const st = $('refStatus'), sc = getScale();
  const n = refTarget();
  if (S.ref.length < n) { st.textContent = '기준 점 ' + S.ref.length + '/' + n + ' — 사진을 탭해서 찍어요'; st.className = 'status'; }
  else if (sc) {
    st.className = 'status ok';
    if (sc.kind === 'line') st.textContent = '✔ 기준 설정됨 · 1 mm ≈ ' + (1 / sc.mmPerPx).toFixed(2) + ' 픽셀';
    else st.textContent = '✔ 4점 보정 설정됨 (원근 보정 적용)';
  } else { st.textContent = '⚠ 기준을 확인해 주세요 (길이 값이 비었거나 꼭짓점이 꼬임)'; st.className = 'status'; }
  $('refTip').innerHTML = TIPS[S.mode];
  /* 재기 목록 */
  const ul = $('mlist'); ul.innerHTML = '';
  if (!S.meas.length) { const li = document.createElement('div'); li.className = 'empty-list'; li.textContent = '아직 잰 것이 없어요.'; ul.appendChild(li); }
  S.meas.forEach((m, i) => {
    const li = document.createElement('li'); if (i === S.sel) li.classList.add('sel');
    const col = COLORS[i % COLORS.length];
    let main = measLabel(m, sc) || '(점 ' + m.pts.length + '개)', sub = '';
    if (sc && m.pts.length >= 2) {
      const v = measValue(m, sc);
      if (m.kind === 'area' && m.pts.length >= 3) sub = '둘레 ' + fmtLen(v.len, S.unit);
      if (m.kind === 'path') sub = '구간 ' + (m.pts.length - 1) + '개';
      if (m.kind === 'circle') sub = '둘레 ' + fmtLen(v.len, S.unit) + ' · 면적 ' + fmtArea(v.area, S.unit) + (m.how === 'edge' ? ' · 가장자리 맞춤' : ' · 그린 모양');
      if (m.kind === 'rect') sub = '면적 ' + fmtArea(v.area, S.unit) + ' · 둘레 ' + fmtLen(v.len, S.unit) + (m.how === 'edge' ? ' · 가장자리 맞춤' : ' · 그린 모양');
    }
    li.innerHTML = '<span class="dot" style="background:' + col + '"></span><span class="t"><b>' + kindName[m.kind] + ' ' + (i + 1) + '</b>: ' + main + (m.done ? '' : ' <small>(진행 중)</small>') + (sub ? '<small>' + sub + '</small>' : '') + '</span>';
    const del = document.createElement('button'); del.textContent = '✕'; del.title = '삭제';
    del.onclick = (e) => { e.stopPropagation(); S.meas.splice(i, 1); S.sel = -1; changed(); };
    li.onclick = () => { S.sel = i; requestRender(); };
    li.appendChild(del); ul.appendChild(li);
  });
  const active = S.meas[S.meas.length - 1] && !S.meas[S.meas.length - 1].done;
  $('btnDone').disabled = !active; $('btnUndo').disabled = !active; $('btnClear').disabled = !S.meas.length;
  /* 기울기 */
  const td = tiltDesc(S.tilt), chip = $('tiltChip');
  if (td && has) { chip.hidden = false; chip.className = td.cls; chip.textContent = '📐 ' + S.tilt.total.toFixed(1) + '°'; } else chip.hidden = true;
  $('tiltInfo').innerHTML = td ? '<b class="t-' + td.cls + '">' + td.text + '</b><br><span class="dim">' + td.note + '</span>' + (S.tilt.mode === 'flat' ? '' : '') : '<b>촬영 기울기: 기록 없음</b><br><span class="dim">앱 안 카메라(📷 촬영)로 찍으면 수평계 값이 기록돼요. 갤러리·파일 사진은 알 수 없어요.</span>';
  $('btnRect').disabled = !(S.mode === 'quad' && sc);
}
$('modeSeg').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.mode = b.dataset.mode; S.auto = null; S.ref = []; S.sel = -1; buildRefBody(); changed(); };
$('toolSeg').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (S.tool !== b.dataset.tool) finishMeas(true); S.tool = b.dataset.tool; requestRender(); persist(); };
$('shapeSeg').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.shapeType = b.dataset.st; const m = S.meas[S.meas.length - 1];
  if (m && (m.kind === 'circle' || m.kind === 'rect') && m.stroke && getScale() && m.stroke.length > 6 && S.sel === S.meas.length - 1) { S.meas.pop(); runShape(m.stroke, S.shapeType); } else { requestRender(); persist(); } };
$('unitSeg').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.unit = b.dataset.unit; requestRender(); persist(); };
$('snapChk').onchange = (e) => { S.snap = e.target.checked; persist(); requestRender(); };
$('btnRefReset').onclick = () => { S.ref = []; setTab('ref'); changed(); };
$('btnDone').onclick = () => finishMeas(false);
$('btnUndo').onclick = () => { const m = S.meas[S.meas.length - 1]; if (m && !m.done) { m.pts.pop(); if (!m.pts.length) S.meas.pop(); changed(); } };
$('btnClear').onclick = () => { S.meas = []; S.sel = -1; changed(); };
$('zIn').onclick = () => { const [w, h] = stageSize(); zoomAt(w / 2, h / 2, 1.5); };
$('zOut').onclick = () => { const [w, h] = stageSize(); zoomAt(w / 2, h / 2, 1 / 1.5); };
$('zFit').onclick = () => { fitView(); requestRender(); };
document.addEventListener('keyup', (e) => { if (e.code === 'Space') spaceDown = false; });
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.code === 'Space' && drawMode()) { spaceDown = true; e.preventDefault(); }
  if (e.key === 'Escape' && S.auto) { cancelTick(); return; }
  if (e.key === 'Escape') { const m = S.meas[S.meas.length - 1]; if (m && !m.done) { S.meas.pop(); changed(); } }
  if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel >= 0) { S.meas.splice(S.sel, 1); S.sel = -1; changed(); }
  if (e.key === 'Enter') finishMeas(false);
});
function changed(noRender) { requestRender(); persist(); }

/* ---------- 사진 열기 ---------- */
async function setPhoto(blob, tilt, restoring) {
  let bmp;
  try { bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
  catch (e) { try { bmp = await createImageBitmap(blob); } catch (e2) { toast('이 사진을 열 수 없어요'); return false; } }
  const MAX = 5000;
  if (Math.max(bmp.width, bmp.height) > MAX) {
    const f = MAX / Math.max(bmp.width, bmp.height), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    bmp = await createImageBitmap(c);
  }
  S.bmp = bmp; S.W = bmp.width; S.H = bmp.height;
  if (!restoring) { S.ref = []; S.meas = []; S.sel = -1; S.tilt = tilt || null; S.tab = 'ref'; setTab('ref'); await kvSet('photo', blob); }
  fitView(); requestRender();
  if (!restoring) persist(true);
  return true;
}
const camera = createCamera({
  onCapture: async (blob, tilt, res) => { resInfo = res; if (await setPhoto(blob, tilt)) toast('촬영 완료 (' + res + ')' + (tilt ? ' · 기울기 ' + tilt.total.toFixed(1) + '°' : '')); },
  onOpenFile: () => $('fileIn').click(),
  onToast: toast
});
function openCam() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('이 브라우저는 앱 안 카메라를 쓸 수 없어요. 기본 카메라로 찍어요'); $('nativeIn').click(); return; }
  camera.open();
}
$('btnCam').onclick = openCam; $('eCam').onclick = openCam;
$('btnPick').onclick = () => $('fileIn').click(); $('ePick').onclick = () => $('fileIn').click();
$('eNative').onclick = (e) => { e.preventDefault(); $('nativeIn').click(); };
$('fileIn').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) setPhoto(f, null); };
$('nativeIn').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) setPhoto(f, null); };
let dragDepth = 0;
window.addEventListener('dragenter', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { dragDepth++; $('dropov').hidden = false; } });
window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $('dropov').hidden = true; });
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => { e.preventDefault(); dragDepth = 0; $('dropov').hidden = true; const f = [...(e.dataTransfer.files || [])].find((x) => x.type.startsWith('image/')); if (f) setPhoto(f, null); else toast('이미지 파일만 열 수 있어요'); });
window.addEventListener('paste', (e) => { const f = [...(e.clipboardData ? e.clipboardData.files : [])].find((x) => x.type.startsWith('image/')); if (f) setPhoto(f, null); });
new ResizeObserver(() => { if (S.bmp && !S.fitted) { fitView(); S.fitted = true; } requestRender(); }).observe($('stage'));

/* ---------- PNG 저장 ---------- */
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
const stamp = () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()); };
function captionLines() {
  const L = [];
  if (S.mode === 'ruler') L.push('기준: 자 ' + mmLabel(S.ruler.mm)); else if (S.mode === 'object') L.push('기준: 기준물 ' + mmLabel(S.obj.mm)); else L.push('기준: 4점 보정 ' + S.quad.w + '×' + S.quad.h + ' mm');
  if (S.tilt) L.push('촬영 기울기 ' + S.tilt.total.toFixed(1) + '°');
  return L;
}
async function exportPNG() {
  if (!S.bmp) return null;
  const c = document.createElement('canvas'); c.width = S.W; c.height = S.H;
  const k = Math.max(1, Math.max(S.W, S.H) / 1000);
  paint(c.getContext('2d'), S.W, S.H, { s: 1, tx: 0, ty: 0 }, { dpr: 1, handles: false, k, caption: captionLines() });
  return new Promise((res) => c.toBlob(res, 'image/png'));
}
$('btnSave').onclick = async () => { const b = await exportPNG(); if (b) { download(b, 'measure-' + stamp() + '.png'); toast('PNG로 저장했어요 (다운로드 폴더)'); } };

/* ---------- 펴서 보기 (4점 보정) ---------- */
function buildRectified() {
  const sc = getScale(); if (!sc || sc.kind !== 'quad') return null;
  const W0 = S.W, H0 = S.H;
  const cs = [[0, 0], [W0, 0], [W0, H0], [0, H0]].map((p) => applyH(sc.H, p));
  const q = S.ref.map(sc.toWorld);
  const qb = [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))];
  let b = qb.slice();
  if (cs.every((p) => p[2] > 0)) b = [Math.min(qb[0], ...cs.map((p) => p[0])), Math.min(qb[1], ...cs.map((p) => p[1])), Math.max(qb[2], ...cs.map((p) => p[0])), Math.max(qb[3], ...cs.map((p) => p[1]))];
  const qw = qb[2] - qb[0], qh = qb[3] - qb[1], cx = (qb[0] + qb[2]) / 2, cy = (qb[1] + qb[3]) / 2;
  const lim = 8;  /* 사각형의 8배보다 넓은 곳은 잘라요 */
  b = [Math.max(b[0], cx - qw * lim / 2), Math.max(b[1], cy - qh * lim / 2), Math.min(b[2], cx + qw * lim / 2), Math.min(b[3], cy + qh * lim / 2)];
  const ew = b[2] - b[0], eh = b[3] - b[1];
  const ppm = Math.min(1400 / ew, 1000 / eh);   /* 출력 1mm당 픽셀 */
  const ow = Math.max(2, Math.round(ew * ppm)), oh = Math.max(2, Math.round(eh * ppm));
  const f = Math.min(1, 2400 / Math.max(W0, H0));
  const sw = Math.round(W0 * f), sh = Math.round(H0 * f);
  const src = document.createElement('canvas'); src.width = sw; src.height = sh;
  const sg = src.getContext('2d', { willReadFrequently: true }); sg.drawImage(S.bmp, 0, 0, sw, sh);
  const sd = sg.getImageData(0, 0, sw, sh).data;
  const out = document.createElement('canvas'); out.width = ow; out.height = oh;
  const og = out.getContext('2d'), od = og.createImageData(ow, oh), o = od.data;
  const Hi = invert3(sc.H);
  for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
    const wx = b[0] + (x + 0.5) / ppm, wy = b[1] + (y + 0.5) / ppm;
    const p = applyH(Hi, [wx, wy]);
    const u = p[0] * f - 0.5, v = p[1] * f - 0.5, i = (y * ow + x) * 4;
    if (!(p[2] > 0) || u < 0 || v < 0 || u > sw - 1.001 || v > sh - 1.001) { o[i] = 14; o[i + 1] = 16; o[i + 2] = 20; o[i + 3] = 255; continue; }
    const ix = u | 0, iy = v | 0, ax = u - ix, ay = v - iy, a = (iy * sw + ix) * 4, bq = a + 4, c2 = a + sw * 4, d2 = c2 + 4;
    for (let ch = 0; ch < 3; ch++) o[i + ch] = (sd[a + ch] * (1 - ax) + sd[bq + ch] * ax) * (1 - ay) + (sd[c2 + ch] * (1 - ax) + sd[d2 + ch] * ax) * ay;
    o[i + 3] = 255;
  }
  og.putImageData(od, 0, 0);
  /* 기준 사각형과 측정을 같이 그려요 */
  const W = (p) => { const w = sc.toWorld(p); return [(w[0] - b[0]) * ppm, (w[1] - b[1]) * ppm]; };
  const lw = Math.max(2, ow / 400);
  const line = (pts, col, close) => { og.beginPath(); pts.forEach((p, i) => { const t = W(p); i ? og.lineTo(t[0], t[1]) : og.moveTo(t[0], t[1]); }); if (close) og.closePath(); og.strokeStyle = col; og.lineWidth = lw; og.stroke(); };
  line(S.ref, REFCOL, true);
  S.meas.forEach((m, i) => { const op = outlinePts(m, sc); if (op.length >= 2) line(op, COLORS[i % COLORS.length], (m.kind === 'area' || m.kind === 'circle' || m.kind === 'rect') && op.length >= 3); });
  og.font = '600 ' + Math.round(Math.max(12, ow / 70)) + 'px system-ui, "Noto Sans KR", sans-serif'; og.textAlign = 'center'; og.fillStyle = '#fff'; og.strokeStyle = '#000'; og.lineWidth = 3;
  S.meas.forEach((m) => { const t = measLabel(m, sc); if (t && m.pts.length >= 2) { const a = W(m.pts[0]), z = W(m.kind === 'circle' || m.kind === 'rect' ? m.pts[2] : m.pts[m.pts.length - 1]); og.strokeText(t, (a[0] + z[0]) / 2, (a[1] + z[1]) / 2 - 8); og.fillText(t, (a[0] + z[0]) / 2, (a[1] + z[1]) / 2 - 8); } });
  return { canvas: out, ppm, ew, eh };
}
$('btnRect').onclick = () => {
  const r = buildRectified(); if (!r) { toast('4점 보정을 먼저 설정해 주세요'); return; }
  const cvs = $('rectCv'); cvs.width = r.canvas.width; cvs.height = r.canvas.height; cvs.getContext('2d').drawImage(r.canvas, 0, 0);
  $('rectNote').textContent = '실제 크기 비율로 펴진 이미지 (약 ' + Math.round(r.ew) + '×' + Math.round(r.eh) + ' mm 범위)';
  $('rectView').hidden = false;
};
$('rectClose').onclick = () => { $('rectView').hidden = true; };
$('rectSave').onclick = () => $('rectCv').toBlob((b) => { if (b) download(b, 'measure-rectified-' + stamp() + '.png'); }, 'image/png');
$('btnNew').onclick = async () => { if (!confirm('사진과 측정을 모두 지우고 새로 시작할까요?')) return; S.bmp = null; S.ref = []; S.meas = []; S.tilt = null; S.sel = -1; await kvDel('photo'); await kvDel('state'); hideLoupe(); setTab('ref'); requestRender(); };

/* ---------- 마지막 작업 저장 (IndexedDB) ---------- */
let db = null, persistTimer = 0;
function idb() {
  if (db) return Promise.resolve(db);
  return new Promise((res) => {
    try {
      const rq = indexedDB.open('measure-v1', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
      rq.onsuccess = () => { db = rq.result; res(db); };
      rq.onerror = () => res(null);
    } catch (e) { res(null); }
  });
}
async function kvSet(k, v) { const d = await idb(); if (!d) return; return new Promise((r) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = t.onerror = t.onabort = () => r(); }); }
async function kvGet(k) { const d = await idb(); if (!d) return null; return new Promise((r) => { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => r(q.result || null); q.onerror = () => r(null); }); }
async function kvDel(k) { const d = await idb(); if (!d) return; return new Promise((r) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = t.onerror = t.onabort = () => r(); }); }
function persist(now) {
  clearTimeout(persistTimer);
  const go = () => { if (!S.bmp) return; kvSet('state', JSON.parse(JSON.stringify({ mode: S.mode, ruler: S.ruler, obj: S.obj, quad: S.quad, ref: S.ref, meas: S.meas, tool: S.tool, unit: S.unit, snap: S.snap, tilt: S.tilt, shapeType: S.shapeType }))); };
  if (now) go(); else persistTimer = setTimeout(go, 300);
}
async function restore() {
  const blob = await kvGet('photo'), st = await kvGet('state');
  if (!blob) return;
  if (st) { ['mode', 'tool', 'unit', 'snap', 'tilt', 'shapeType'].forEach((k) => { if (st[k] !== undefined) S[k] = st[k]; }); ['ruler', 'obj', 'quad'].forEach((k) => { if (st[k]) Object.assign(S[k], st[k]); }); S.ref = st.ref || []; S.meas = st.meas || []; }
  if (await setPhoto(blob, null, true)) { buildRefBody(); setTab(S.ref.length >= refTarget() ? 'meas' : 'ref'); toast('지난 작업을 불러왔어요 (아래 ③정보 → 새로 시작으로 지울 수 있어요)'); }
}

/* ---------- 시작 ---------- */
buildRefBody(); setTab('ref'); requestRender();
if (!new URLSearchParams(location.search).has('nosw') && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__measure = { runTick, acceptTick, runShape, measValue, circleOf, S, getScale, toScr, toImg, setPhoto, exportPNG, buildRectified, snapTest: findSnap, restore, fitView, render, camera, tiltDesc };
restore().finally(() => { document.documentElement.dataset.ready = '1'; });

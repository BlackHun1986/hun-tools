/* 도형 자동 잡기: 대충 그린 원·사각형 → 사진 속 물체의 가장자리에 맞춰요.
 * 1) 그린 선이 원인지 사각형인지 판별  2) 그 둘레 띠 안에서 가장자리(소벨)를 찾고  3) 원은 RANSAC+최소제곱, 사각형은 네 변 직선 맞춤.
 * 가장자리가 부실하면 그린 선 자체를 깨끗한 도형으로 맞춘 값으로 대신해요(fallback). */
import { solveLinear } from './geom.js';

const hyp = Math.hypot;
export function resample(pts, n) {
  const seg = []; let L = 0;
  for (let i = 1; i < pts.length; i++) { const d = hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
  if (L < 1e-9) return pts.slice();
  const out = [pts[0]]; let acc = 0, j = 0, step = L / (n - 1);
  for (let k = 1; k < n - 1; k++) {
    const target = k * step;
    while (j < seg.length - 1 && acc + seg[j] < target) { acc += seg[j]; j++; }
    const t = seg[j] > 0 ? (target - acc) / seg[j] : 0;
    out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * t, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * t]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/* ---------- 원 맞추기 ---------- */
export function fitCircleLS(pts) {
  const n = pts.length; if (n < 3) return null;
  let mx = 0, my = 0; for (const p of pts) { mx += p[0]; my += p[1]; } mx /= n; my /= n;
  let sxx = 0, sxy = 0, syy = 0, sx = 0, sy = 0, sz = 0, sxz = 0, syz = 0;
  for (const p of pts) { const x = p[0] - mx, y = p[1] - my, z = x * x + y * y; sxx += x * x; sxy += x * y; syy += y * y; sx += x; sy += y; sz += z; sxz += x * z; syz += y * z; }
  const sol = solveLinear([[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, n]], [-sxz, -syz, -sz]);
  if (!sol) return null;
  const cx = -sol[0] / 2, cy = -sol[1] / 2, r2 = cx * cx + cy * cy - sol[2];
  if (!(r2 > 0)) return null;
  return { cx: cx + mx, cy: cy + my, r: Math.sqrt(r2) };
}
export function refineCircle(pts, c) {
  let { cx, cy, r } = c;
  for (let it = 0; it < 8; it++) {
    let a = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
    for (const p of pts) {
      const dx = p[0] - cx, dy = p[1] - cy, d = hyp(dx, dy) || 1e-9, res = d - r, J = [-dx / d, -dy / d, -1];
      for (let i = 0; i < 3; i++) { b[i] -= J[i] * res; for (let j = 0; j < 3; j++) a[i][j] += J[i] * J[j]; }
    }
    const s = solveLinear(a, b); if (!s) break;
    cx += s[0]; cy += s[1]; r += s[2];
    if (Math.abs(s[0]) + Math.abs(s[1]) + Math.abs(s[2]) < 1e-7) break;
  }
  return { cx, cy, r };
}
export function circleRms(pts, c) { let s = 0; for (const p of pts) s += (hyp(p[0] - c.cx, p[1] - c.cy) - c.r) ** 2; return Math.sqrt(s / pts.length); }
function circle3(a, b, c) {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  if (Math.abs(d) < 1e-9) return null;
  const a2 = a[0] ** 2 + a[1] ** 2, b2 = b[0] ** 2 + b[1] ** 2, c2 = c[0] ** 2 + c[1] ** 2;
  const cx = (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d, cy = (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d;
  return { cx, cy, r: hyp(a[0] - cx, a[1] - cy) };
}
/* 점들(길이 단위 아무거나)에서 이상치를 무시하고 원을 찾아요. r0: 대략의 반지름, tol: 허용 오차 */
export function ransacCircle(pts, r0, tol, iters = 500, seed = 12345) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const n = pts.length; if (n < 8) return null;
  let best = null, bestN = 0;
  for (let it = 0; it < iters; it++) {
    const i = (rnd() * n) | 0, j = (rnd() * n) | 0, k = (rnd() * n) | 0;
    if (i === j || j === k || i === k) continue;
    const c = circle3(pts[i], pts[j], pts[k]);
    if (!c || c.r < r0 * 0.45 || c.r > r0 * 1.8) continue;
    let cnt = 0; for (const p of pts) if (Math.abs(hyp(p[0] - c.cx, p[1] - c.cy) - c.r) < tol) cnt++;
    if (cnt > bestN) { bestN = cnt; best = c; }
  }
  if (!best) return null;
  let c = best, inl = pts;
  for (let rep = 0; rep < 3; rep++) {
    inl = pts.filter((p) => Math.abs(hyp(p[0] - c.cx, p[1] - c.cy) - c.r) < tol * (rep ? 1 : 1.3));
    if (inl.length < 6) break;
    const f = fitCircleLS(inl); if (!f) break;
    c = refineCircle(inl, f);
  }
  inl = pts.filter((p) => Math.abs(hyp(p[0] - c.cx, p[1] - c.cy) - c.r) < tol);
  return { c, inliers: inl, rms: inl.length ? circleRms(inl, c) : 1e9 };
}

/* ---------- 사각형 ---------- */
export function minAreaRect(pts) {
  let best = null;
  for (let a = 0; a < 90; a += 0.5) {
    const t = a * Math.PI / 180, cs = Math.cos(t), sn = Math.sin(t);
    let u0 = 1e18, u1 = -1e18, v0 = 1e18, v1 = -1e18;
    for (const p of pts) { const u = p[0] * cs + p[1] * sn, v = -p[0] * sn + p[1] * cs; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) best = { area, cs, sn, u0, u1, v0, v1 };
  }
  const { cs, sn, u0, u1, v0, v1 } = best, back = (u, v) => [u * cs - v * sn, u * sn + v * cs];
  return [back(u0, v0), back(u1, v0), back(u1, v1), back(u0, v1)];
}
/* 볼록껍질의 점 4개로 만든 가장 넓은 사각형 (원근으로 찌그러진 사각형의 초기값) */
export function maxAreaQuad(pts) {
  const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  lo.pop(); up.pop(); let h = lo.concat(up);
  if (h.length < 4) return null;
  if (h.length > 40) { const step = h.length / 40; h = Array.from({ length: 40 }, (_, i) => h[Math.floor(i * step)]); }
  const n = h.length; let best = null, ba = 0;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) {
    const ar = Math.abs(cr(h[a], h[b], h[c]) + cr(h[a], h[c], h[d])) / 2; if (ar > ba) { ba = ar; best = [h[a], h[b], h[c], h[d]]; }
  }
  return best;
}
function distToRectBoundary(p, q) {
  /* q: 사각형 네 꼭짓점(순서대로) — 변까지의 최단거리 */
  let m = 1e18;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    let t = L2 > 0 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
    m = Math.min(m, hyp(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t));
  }
  return m;
}
function straightFrac(pts) {
  const n = pts.length; let per = 0; for (let i = 1; i < n; i++) per += hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const w = Math.max(3, Math.round(n * 0.13)); let st = 0, tot = 0;
  for (let i = w; i < n - w; i++) {
    const a = pts[i - w], b = pts[i + w], L = hyp(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
    let dev = 0; for (let j = i - w; j <= i + w; j++) dev = Math.max(dev, Math.abs((pts[j][0] - a[0]) * (b[1] - a[1]) - (pts[j][1] - a[1]) * (b[0] - a[0])) / L);
    tot++; if (dev < 0.03 * L) st++;
  }
  return tot ? st / tot : 0;
}
/* 그린 선이 원인지 사각형인지 */
let cls_ell = 1;
export function classifyStroke(raw) {
  const pts = resample(raw, 96);
  const c0 = fitCircleLS(pts); if (!c0) return null;
  const c = refineCircle(pts, c0);
  const rect = minAreaRect(pts);
  const w = hyp(rect[1][0] - rect[0][0], rect[1][1] - rect[0][1]), h = hyp(rect[3][0] - rect[0][0], rect[3][1] - rect[0][1]);
  const size = Math.sqrt(Math.max(1e-6, w * h)) / 2;
  let rs = 0; for (const p of pts) rs += distToRectBoundary(p, rect) ** 2;
  const rectErr = Math.sqrt(rs / pts.length) / size, circErr = circleRms(pts, c) / Math.max(1e-6, c.r);
  const aspect = Math.max(w, h) / Math.max(1e-6, Math.min(w, h));
  /* 원근으로 찌그러진 원(타원)도 원으로 보도록: 공분산으로 펴서(백색화) 다시 원 맞춤 */
  let ellErr = circErr;
  { const n = pts.length; let mx = 0, my = 0; for (const q of pts) { mx += q[0]; my += q[1]; } mx /= n; my /= n;
    let sxx = 0, sxy = 0, syy = 0; for (const q of pts) { const x = q[0] - mx, y = q[1] - my; sxx += x * x; sxy += x * y; syy += y * y; } sxx /= n; sxy /= n; syy /= n;
    const tr = sxx + syy, det = sxx * syy - sxy * sxy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det)), l1 = tr / 2 + disc, l2 = Math.max(1e-9, tr / 2 - disc);
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), cs = Math.cos(th), sn = Math.sin(th);
    const wp = pts.map((q) => { const x = q[0] - mx, y = q[1] - my; return [(x * cs + y * sn) / Math.sqrt(l1), (-x * sn + y * cs) / Math.sqrt(l2)]; });
    const f0 = fitCircleLS(wp); if (f0) { const f1 = refineCircle(wp, f0); ellErr = circleRms(wp, f1) / Math.max(1e-6, f1.r); }
    cls_ell = Math.sqrt(l1 / l2); }
  const straight = straightFrac(pts);
  const cE = Math.min(circErr, cls_ell < 3 ? ellErr : circErr);
  const type = straight >= 0.3 || (aspect > 1.9 && cE > 0.05) ? 'rect' : (cE < rectErr * 0.9 ? 'circle' : 'rect');
  return { type, circErr, ellErr, rectErr, circle: c, rect, aspect, straight };
}

/* ---------- 가장자리 지도 ---------- */
export function edgeMapFromBitmap(bmp, bbox, maxSide = 760) {
  const [bx0, by0, bx1, by1] = bbox;
  const x0 = Math.max(0, Math.floor(bx0)), y0 = Math.max(0, Math.floor(by0)), x1 = Math.min(bmp.width, Math.ceil(bx1)), y1 = Math.min(bmp.height, Math.ceil(by1));
  const rw = x1 - x0, rh = y1 - y0; if (rw < 8 || rh < 8) return null;
  const sc = Math.min(1, maxSide / Math.max(rw, rh));
  const w = Math.max(8, Math.round(rw * sc)), h = Math.max(8, Math.round(rh * sc));
  const cvs = document.createElement('canvas'); cvs.width = w; cvs.height = h;
  const g = cvs.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, x0, y0, rw, rh, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, gray = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) gray[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  const sig = 1.3, rad = 4, k = []; let ks = 0; for (let i = -rad; i <= rad; i++) { const v = Math.exp(-0.5 * (i / sig) ** 2); k.push(v); ks += v; }
  const tmp = new Float32Array(w * h), bl = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 0; for (let i = -rad; i <= rad; i++) a += k[i + rad] * gray[y * w + Math.min(w - 1, Math.max(0, x + i))]; tmp[y * w + x] = a / ks; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 0; for (let i = -rad; i <= rad; i++) a += k[i + rad] * tmp[Math.min(h - 1, Math.max(0, y + i)) * w + x]; bl[y * w + x] = a / ks; }
  const gx = new Float32Array(w * h), gy = new Float32Array(w * h), mag = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const a = bl[i - w - 1], b = bl[i - w], c = bl[i - w + 1], d = bl[i - 1], e = bl[i + 1], f = bl[i + w - 1], gg = bl[i + w], hh = bl[i + w + 1];
    const sx = (c + 2 * e + hh) - (a + 2 * d + f), sy = (f + 2 * gg + hh) - (a + 2 * b + c);
    gx[i] = sx / 8; gy[i] = sy / 8; mag[i] = Math.hypot(gx[i], gy[i]);
  }
  const samp = []; for (let i = 0; i < w * h; i += 7) samp.push(mag[i]); samp.sort((p, q) => p - q);
  const p90 = samp[Math.floor(samp.length * 0.9)] || 1;
  const bil = (A, x, y) => { /* 이미지 좌표 -> 값 */
    const u = (x - x0) * sc - 0.5, v = (y - y0) * sc - 0.5;
    if (u < 0 || v < 0 || u >= w - 1 || v >= h - 1) return 0;
    const iu = u | 0, iv = v | 0, fu = u - iu, fv = v - iv, i = iv * w + iu;
    return (A[i] * (1 - fu) + A[i + 1] * fu) * (1 - fv) + (A[i + w] * (1 - fu) + A[i + w + 1] * fu) * fv;
  };
  return { sc, x0, y0, w, h, p90, mag: (x, y) => bil(mag, x, y), grad: (x, y) => [bil(gx, x, y), bil(gy, x, y)] };
}
export const SCAN = { thr: 0.6, dmin: 6, dfrac: 0.2 };
/* 한 점에서 방향 (nx,ny)으로 훑어 가장 센 가장자리를 찾아요 */
function scanEdge(E, ox, oy, nx, ny, t0, t1, step, tpref, band, alignMin) {
  let bi = -1, bs = 0; const vals = [];
  for (let t = t0; t <= t1 + 1e-9; t += step) {
    const x = ox + nx * t, y = oy + ny * t, m = E.mag(x, y);
    let s = -1;
    if (m >= 0.3 * E.p90) { const g = E.grad(x, y), al = Math.abs(g[0] * nx + g[1] * ny) / (m + 1e-9); if (al >= alignMin) s = m * (1 - 0.4 * ((t - tpref) / band) ** 2); }
    vals.push([t, s, m]);
    if (s > bs) { bs = s; bi = vals.length - 1; }
  }
  if (bi < 0) return null;
  /* 안쪽 테두리·무늬보다 물체의 바깥 가장자리를 고르기: 비슷하게 센 극대점이 더 바깥에 있으면 그쪽으로 */
  const tLim = vals[bi][0] + Math.max(SCAN.dfrac * band, SCAN.dmin);
  for (let i = vals.length - 2; i > bi; i--) {
    if (vals[i][0] <= tLim && vals[i][1] >= SCAN.thr * bs && vals[i][1] >= vals[i - 1][1] && vals[i][1] >= vals[i + 1][1]) { bi = i; break; }
  }
  let t = vals[bi][0], bm = vals[bi][2];
  if (bi > 0 && bi < vals.length - 1 && vals[bi - 1][1] > 0 && vals[bi + 1][1] > 0) { const a = vals[bi - 1][1], b = vals[bi][1], c = vals[bi + 1][1], d = a - 2 * b + c; if (Math.abs(d) > 1e-9) t += step * Math.max(-0.5, Math.min(0.5, 0.5 * (a - c) / d)); }
  return { t, m: bm };
}

/* 원: 중심에서 사방으로 훑어 가장자리 점들을 모아요 */
export function circleEdgePoints(E, c0, band, nRays = 120) {
  const pts = [];
  for (let i = 0; i < nRays; i++) {
    const a = 2 * Math.PI * i / nRays, nx = Math.cos(a), ny = Math.sin(a);
    const r = scanEdge(E, c0.cx, c0.cy, nx, ny, c0.r * (1 - band), c0.r * (1 + band), Math.max(0.4, 0.5 / E.sc), c0.r, c0.r * band, 0.5);
    if (r) pts.push([c0.cx + nx * r.t, c0.cy + ny * r.t]);
  }
  return { pts, nRays };
}

/* ---------- 직선 ---------- */
function fitLineTLS(pts) {
  const n = pts.length; let mx = 0, my = 0; for (const p of pts) { mx += p[0]; my += p[1]; } mx /= n; my /= n;
  let sxx = 0, sxy = 0, syy = 0; for (const p of pts) { const x = p[0] - mx, y = p[1] - my; sxx += x * x; sxy += x * y; syy += y * y; }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy); return { p: [mx, my], d: [Math.cos(th), Math.sin(th)] };
}
const lineDist = (l, p) => Math.abs((p[0] - l.p[0]) * -l.d[1] + (p[1] - l.p[1]) * l.d[0]);
function ransacLine(pts, tol, iters = 160, seed = 777) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const n = pts.length; if (n < 5) return null;
  let best = null, bn = 0;
  for (let it = 0; it < iters; it++) {
    const i = (rnd() * n) | 0, j = (rnd() * n) | 0; if (i === j) continue;
    const dx = pts[j][0] - pts[i][0], dy = pts[j][1] - pts[i][1], L = hyp(dx, dy); if (L < 1e-6) continue;
    const l = { p: pts[i], d: [dx / L, dy / L] };
    let cnt = 0; for (const p of pts) if (lineDist(l, p) < tol) cnt++;
    if (cnt > bn) { bn = cnt; best = l; }
  }
  if (!best) return null;
  let l = best;
  for (let rep = 0; rep < 3; rep++) { const inl = pts.filter((p) => lineDist(l, p) < tol); if (inl.length < 4) break; l = fitLineTLS(inl); }
  const inliers = pts.filter((p) => lineDist(l, p) < tol);
  return { line: l, inliers };
}
function intersect(a, b) {
  const det = a.d[0] * -b.d[1] - a.d[1] * -b.d[0]; if (Math.abs(det) < 1e-9) return null;
  const rx = b.p[0] - a.p[0], ry = b.p[1] - a.p[1];
  const t = (rx * -b.d[1] - ry * -b.d[0]) / det;
  return [a.p[0] + a.d[0] * t, a.p[1] + a.d[1] * t];
}
function isConvex(q) { let sg = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4], cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); const s = cr > 0 ? 1 : -1; if (Math.abs(cr) < 1e-9 || (sg && s !== sg)) return false; sg = s; } return true; }

/* 사각형(네 점): 네 변마다 가장자리를 찾아 직선을 맞추고 교점을 꼭짓점으로 */
export function snapQuad(E, q0, dbg) {
  const side = (i) => { const a = q0[i], b = q0[(i + 1) % 4]; return hyp(b[0] - a[0], b[1] - a[1]); };
  const minDim = Math.min(side(0), side(1)), maxDim = Math.max(side(0), side(1));
  let q = q0.map((p) => p.slice());
  const cx = q.reduce((a, p) => a + p[0], 0) / 4, cy = q.reduce((a, p) => a + p[1], 0) / 4;
  const sideFrac = [0, 0, 0, 0]; let lines = [null, null, null, null];
  for (let pass = 0; pass < 3; pass++) {
    const band = [0.4, 0.15, 0.06][pass] * minDim, nS = 56;
    for (let i = 0; i < 4; i++) {
      const a = q[i], b = q[(i + 1) % 4], L = hyp(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
      let nx = dy, ny = -dx; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; }
      const pts = [];
      for (let k = 0; k < nS; k++) {
        const t = 0.12 + 0.76 * k / (nS - 1), ox = a[0] + (b[0] - a[0]) * t, oy = a[1] + (b[1] - a[1]) * t;
        const r = scanEdge(E, ox, oy, nx, ny, -band, band, Math.max(0.4, 0.5 / E.sc), 0, band, 0.6);
        if (r) pts.push([ox + nx * r.t, oy + ny * r.t]);
      }
      const tol = Math.max(1.4, 0.006 * L);
      const rr = ransacLine(pts, tol, 160, 100 + i + pass * 7);
      if (rr && rr.inliers.length >= 8) { lines[i] = rr.line; sideFrac[i] = rr.inliers.length / nS; } else { lines[i] = null; sideFrac[i] = 0; }
    }
    /* 약한 변은 처음 직선을 그대로 써요 */
    const used = lines.map((l, i) => { if (l && sideFrac[i] >= 0.4) return l; const a = q[i], b = q[(i + 1) % 4], L = hyp(b[0] - a[0], b[1] - a[1]); return { p: a, d: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] }; });
    if (dbg) dbg.push({ pass, q: q.map((p) => p.map((v) => +v.toFixed(1))), sideFrac: sideFrac.slice(), band });
    const nq = []; let okc = true;
    for (let i = 0; i < 4; i++) { const p = intersect(used[(i + 3) % 4], used[i]); if (!p || hyp(p[0] - q[i][0], p[1] - q[i][1]) > 0.45 * maxDim) { okc = false; break; } nq.push(p); }
    if (!okc || !isConvex(nq)) break;
    q = nq;
  }
  const good = sideFrac.filter((v) => v >= 0.4).length, mean = sideFrac.reduce((a, b) => a + b, 0) / 4;
  return { quad: q, sideFrac, good, mean, ok: good >= 3 && mean >= 0.55, partial: good >= 2 && good < 4 };
}


/* ---------- 한 번에: 그린 선 → 도형 ----------
 * sc: { toWorld(p), fromWorld(w), upp(p) }  (upp: 그 위치에서 이미지 1px가 실제 몇 mm인지)
 * 반환: { type, kind:'circle'|'rect', pts, how:'edge'|'stroke'|'partial', quality, cls } */
export function recognizeShape(bmp, stroke, typeChoice, sc) {
  if (!stroke || stroke.length < 6) return null;
  const cls = classifyStroke(stroke); if (!cls) return null;
  const type = typeChoice === 'circle' || typeChoice === 'rect' ? typeChoice : cls.type;
  if (type === 'circle') {
    const c0 = cls.circle, upp = sc.upp([c0.cx, c0.cy]);
    const toW = (p) => sc.toWorld(p);
    const circle4 = (cw) => [[cw.cx + cw.r, cw.cy], [cw.cx, cw.cy + cw.r], [cw.cx - cw.r, cw.cy], [cw.cx, cw.cy - cw.r]].map((w) => sc.fromWorld(w));
    const strokeW = resample(stroke, 96).map(toW);
    const sf = fitCircleLS(strokeW); const fallbackW = sf ? refineCircle(strokeW, sf) : null;
    let cImg = c0, best = null, frac = 0;
    const R = cImg.r, E = edgeMapFromBitmap(bmp, [c0.cx - R * 1.6, c0.cy - R * 1.6, c0.cx + R * 1.6, c0.cy + R * 1.6]);
    if (E) {
      let r0W = c0.r * upp;
      for (const band of [0.38, 0.12]) {
        const ep = circleEdgePoints(E, cImg, band);
        const wp = ep.pts.map(toW);
        const res = ransacCircle(wp, r0W, Math.max(1.5 * upp, 0.01 * r0W));
        if (!res) { best = null; break; }
        best = res; frac = res.inliers.length / ep.nRays;
        const ctr = sc.fromWorld([res.c.cx, res.c.cy]);
        cImg = { cx: ctr[0], cy: ctr[1], r: res.c.r / upp }; r0W = res.c.r;
        if (frac < 0.4) break;
      }
    }
    let cov = 0;
    if (best) { const bins = new Set(); for (const q of best.inliers) bins.add(Math.floor(((Math.atan2(q[1] - best.c.cy, q[0] - best.c.cx) + Math.PI) / (2 * Math.PI)) * 12) % 12); cov = bins.size; }
    const okEdge = best && cov >= 7 && frac >= 0.5 && best.rms <= Math.max(0.025 * best.c.r, 0.8 * upp) && best.c.r > 0.4 * c0.r * upp && best.c.r < 2 * c0.r * upp
      && hyp(cImg.cx - c0.cx, cImg.cy - c0.cy) < 0.6 * c0.r;
    if (okEdge) return { type, kind: 'circle', pts: circle4(best.c), how: 'edge', quality: { frac, cov, rmsRel: best.rms / best.c.r }, cls };
    if (!fallbackW) return null;
    return { type, kind: 'circle', pts: circle4(fallbackW), how: 'stroke', quality: { frac, cov, rmsRel: best ? best.rms / best.c.r : null }, cls };
  }
  /* 사각형 */
  const q0 = cls.rect, qs = (cls.aspect < 3 && maxAreaQuad(resample(stroke, 96))) || q0, xs = q0.map((p) => p[0]), ys = q0.map((p) => p[1]);
  const mw = (Math.max(...xs) - Math.min(...xs)) * 0.35, mh = (Math.max(...ys) - Math.min(...ys)) * 0.35;
  const E = edgeMapFromBitmap(bmp, [Math.min(...xs) - mw, Math.min(...ys) - mh, Math.max(...xs) + mw, Math.max(...ys) + mh]);
  if (E) {
    const sq = snapQuad(E, qs);
    if (sq.ok || (sq.partial && sq.good >= 2 && false)) return { type, kind: 'rect', pts: sq.quad, how: 'edge', quality: { sideFrac: sq.sideFrac }, cls };
  }
  return { type, kind: 'rect', pts: q0, how: 'stroke', quality: { sideFrac: null }, cls };
}

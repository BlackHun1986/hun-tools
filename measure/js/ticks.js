/* 자 눈금 자동 인식
 * 사용자가 자의 눈금줄을 따라 대충 그은 선 위에서 밝기 프로필을 뽑아(옆으로 ±6px 평균),
 * 자기상관으로 눈금 간격을 찾고, 푸리에 미세 탐색과 눈금 위치 회귀로 소수점 이하까지 다듬어요. */

export const TICK_UNITS = [
  { k: 'mm', mm: 1, label: '1 mm' },
  { k: 'half', mm: 0.5, label: '0.5 mm' },
  { k: 'mm5', mm: 5, label: '5 mm' },
  { k: 'cm', mm: 10, label: '1 cm' },
  { k: 'in16', mm: 25.4 / 16, label: '1/16 인치' },
  { k: 'in8', mm: 25.4 / 8, label: '1/8 인치' },
  { k: 'in4', mm: 25.4 / 4, label: '1/4 인치' }
];

/* 선(p0->p1)을 가로로 펴서 옆으로 ±halfPerp 만큼 잘라낸 흑백 띠를 만들어요 */
export function stripFromBitmap(bmp, p0, p1, halfPerp = 30) {
  const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const f = L * 2 <= 7000 ? 2 : 1;
  const dx = (p1[0] - p0[0]) / L, dy = (p1[1] - p0[1]) / L, nx = -dy, ny = dx;
  const W = Math.ceil(L * f), H = Math.ceil(2 * halfPerp * f);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.setTransform(f * dx, f * nx, f * dy, f * ny, -f * (dx * p0[0] + dy * p0[1]), f * halfPerp - f * (nx * p0[0] + ny * p0[1]));
  g.drawImage(bmp, 0, 0);
  const px = g.getImageData(0, 0, W, H).data;
  const gray = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) gray[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  return { gray, W, H, f, L, dir: [dx, dy], nrm: [nx, ny], halfPerp, p0 };
}

function boxMean(a, win) {
  const n = a.length, pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + a[i];
  const out = new Float64Array(n), h = Math.max(1, win >> 1);
  for (let i = 0; i < n; i++) { const lo = Math.max(0, i - h), hi = Math.min(n, i + h + 1); out[i] = (pre[hi] - pre[lo]) / (hi - lo); }
  return out;
}
function acfAt(x, lag) { /* 비편향 자기상관 (x는 표준화됨) */
  const n = x.length; if (lag >= n - 8) return 0;
  let s = 0; for (let i = 0; i + lag < n; i++) s += x[i] * x[i + lag];
  return s / (n - lag);
}
function acfInterp(x, lagS) { const l0 = Math.floor(lagS), a = acfAt(x, l0), b = acfAt(x, l0 + 1), t = lagS - l0; return a * (1 - t) + b * t; }
function acfPeakNear(x, lagS, tolS) { let best = -9; const lo = Math.max(2, Math.floor(lagS - tolS)), hi = Math.ceil(lagS + tolS); for (let l = lo; l <= hi; l++) best = Math.max(best, acfAt(x, l)); return best; }

/* 프로필 하나를 분석해요. step: 샘플 간격(px) */
export function analyzeProfile(P, step) {
  const N = P.length;
  if (N * step < 60) return null;
  const win = Math.min(Math.round(160 / step), (N >> 1) | 1);
  const bg = boxMean(P, win);
  const x = new Float64Array(N);
  let sd = 0; for (let i = 0; i < N; i++) { x[i] = P[i] - bg[i]; sd += x[i] * x[i]; }
  sd = Math.sqrt(sd / N);
  if (sd < 1.2) return null;                       /* 거의 평평 */
  for (let i = 0; i < N; i++) x[i] = Math.max(-4, Math.min(4, x[i] / sd));
  /* 표준화 다시 */
  let v = 0; for (let i = 0; i < N; i++) v += x[i] * x[i]; v = Math.sqrt(v / N); for (let i = 0; i < N; i++) x[i] /= v;
  const lmin = Math.max(2, Math.round(3 / step)), lmax = Math.min(Math.round(110 / step), (N / 3) | 0);
  if (lmax <= lmin + 3) return null;
  const r = new Float64Array(lmax + 2);
  for (let l = 1; l <= lmax + 1; l++) r[l] = acfAt(x, l);
  let rmax = 0; for (let l = lmin; l <= lmax; l++) rmax = Math.max(rmax, r[l]);
  if (rmax < 0.12) return { fail: 'weak', rmax };
  const localMax = (l) => l > 1 && l < lmax + 1 && r[l] > r[l - 1] && r[l] >= r[l + 1];
  const refineLag = (l) => { const a = r[l - 1], b = r[l], c = r[l + 1], d = a - 2 * b + c; return l + (Math.abs(d) > 1e-12 ? 0.5 * (a - c) / d : 0); };
  let l0 = -1;
  for (let l = lmin; l <= lmax; l++) if (localMax(l) && r[l] >= 0.45 * rmax) { l0 = l; break; }
  if (l0 < 0) return { fail: 'noPeak', rmax };
  let T0 = refineLag(l0);
  /* 하위 간격(1/2, 1/3, 1/5, 1/10)이 있는지 확인: 긴 눈금(5·10칸마다)만 잡힌 경우 */
  for (let pass = 0; pass < 2; pass++) {
    let changed = false;
    for (const m of [10, 5, 3, 2]) {
      const Tm = T0 / m; if (Tm < lmin - 0.5) continue;
      const lo = Math.max(lmin, Math.floor(Tm * 0.94)), hi = Math.min(lmax, Math.ceil(Tm * 1.06));
      let bl = -1, bv = -9; for (let l = lo; l <= hi; l++) if (localMax(l) && r[l] > bv) { bv = r[l]; bl = l; }
      if (bl < 0 || bv < 0.4 * r[Math.round(T0)] || bv < 0.12) continue;
      const Tc = refineLag(bl); let okk = true;
      for (let k = 2; k <= Math.min(m, 10); k++) if (acfPeakNear(x, Tc * k, Math.max(1.5, Tc * 0.04)) < 0.25 * bv) { okk = false; break; }
      if (okk) { T0 = Tc; changed = true; break; }
    }
    if (!changed) break;
  }
  /* 푸리에 미세 탐색 (고조파 3개 합) */
  const Hh = new Float64Array(N); for (let i = 0; i < N; i++) Hh[i] = 0.5 * (1 - Math.cos(2 * Math.PI * i / (N - 1)));
  const power = (Tpx) => {
    const Ts = Tpx / step; let tot = 0;
    for (let h = 1; h <= 3; h++) {
      const w = 2 * Math.PI * h / Ts; let re = 0, im = 0;
      for (let i = 0; i < N; i++) { const a = w * i, hv = x[i] * Hh[i]; re += hv * Math.cos(a); im += hv * Math.sin(a); }
      tot += (re * re + im * im);
    }
    return tot;
  };
  let Tc = T0 * step, best = -1, bT = Tc;
  for (let i = -20; i <= 20; i++) { const t = Tc * (1 + i * 0.0015); const p = power(t); if (p > best) { best = p; bT = t; } }
  let Tf = bT; best = -1;
  for (let i = -20; i <= 20; i++) { const t = bT * (1 + i * 0.00008); const p = power(t); if (p > best) { best = p; Tf = t; } }
  /* 위상: 한 주기로 접어서 가장 튀는 곳 */
  const Ts = Tf / step, B = 48, fold = new Float64Array(B), cnt = new Float64Array(B);
  for (let i = 0; i < N; i++) { const ph = ((i % Ts) + Ts) % Ts / Ts * B; const b0 = Math.floor(ph) % B, fr = ph - Math.floor(ph); fold[b0] += x[i] * (1 - fr); cnt[b0] += 1 - fr; fold[(b0 + 1) % B] += x[i] * fr; cnt[(b0 + 1) % B] += fr; }
  let pb = 0, pv = 0; for (let b = 0; b < B; b++) { fold[b] /= Math.max(1e-9, cnt[b]); if (Math.abs(fold[b]) > pv) { pv = Math.abs(fold[b]); pb = b; } }
  const sgn = fold[pb] >= 0 ? 1 : -1;
  { const a = sgn * fold[(pb + B - 1) % B], b = sgn * fold[pb], c = sgn * fold[(pb + 1) % B], d = a - 2 * b + c; pb += Math.abs(d) > 1e-12 ? 0.5 * (a - c) / d : 0; }
  let u0 = (pb + 0.5) / B * Ts;        /* 샘플 단위 위상 (빈 중심 보정) */
  u0 = ((u0 - 0.5 / B * Ts) % Ts + Ts) % Ts;
  /* 개별 눈금 찾기 + 회귀 */
  let T = Ts, ph0 = u0, inl = [], kmin = 0, kmax = 0;
  for (let pass = 0; pass < 3; pass++) {
    inl = []; kmin = Math.ceil((2 - ph0) / T); kmax = Math.floor((N - 3 - ph0) / T);
    for (let k = kmin; k <= kmax; k++) {
      const c = ph0 + k * T, lo = Math.max(1, Math.floor(c - 0.35 * T)), hi = Math.min(N - 2, Math.ceil(c + 0.35 * T));
      let bi = -1, bv = -1e9; for (let i = lo; i <= hi; i++) { const y = sgn * x[i]; if (y > bv) { bv = y; bi = i; } }
      if (bi < 1 || bi > N - 2) continue;
      const a = sgn * x[bi - 1], b = sgn * x[bi], cc = sgn * x[bi + 1], d = a - 2 * b + cc;
      const pos = bi + (Math.abs(d) > 1e-12 ? Math.max(-0.5, Math.min(0.5, 0.5 * (a - cc) / d)) : 0);
      if (bv < 0.25 * pv * 1.0 && bv < 0.4) continue;
      if (Math.abs(pos - c) > 0.22 * T) continue;
      inl.push([k, pos, bv]);
    }
    if (inl.length < 4) break;
    let sk = 0, sp = 0, skk = 0, skp = 0; const n = inl.length;
    for (const [k, p] of inl) { sk += k; sp += p; skk += k * k; skp += k * p; }
    const den = n * skk - sk * sk; if (Math.abs(den) < 1e-9) break;
    T = (n * skp - sk * sp) / den; ph0 = (sp - T * sk) / n;
  }
  if (inl.length < 4) return { fail: 'fewTicks', rmax };
  /* 이상치 제거 뒤 최종 회귀 */
  let rms = 0; for (const [k, p] of inl) rms += (p - (ph0 + k * T)) ** 2; rms = Math.sqrt(rms / inl.length);
  const expected = kmax - kmin + 1;
  const frac = inl.length / Math.max(1, expected);
  return {
    Tpx: T * step, phasePx: ph0 * step, kmin, kmax, ticks: inl.map(([k, p]) => ({ k, u: p * step })),
    nInl: inl.length, expected, frac, rmsPx: rms * step, rmsRel: rms / T, r1: acfPeakNear(x, T, Math.max(1.5, T * 0.04)), rmax, step, sgn
  };
}

/* 눈금마다 길이(옆으로 뻗은 길이)를 재서 mm 눈금(10칸마다 긴 눈금)인지 인치 눈금(16칸)인지 알아봐요 */
function tickLengths(strip, best, rowC) {
  const { gray, W, H, f } = strip, T = best.Tpx * f, ph = best.phasePx * f, sgn = best.sgn;
  const cols = (c, hw) => { const lo = Math.max(0, Math.round(c - hw)), hi = Math.min(W - 1, Math.round(c + hw)); return [lo, hi]; };
  const hw = Math.max(0.6, 0.16 * T), out = [];
  const ks = []; for (let k = best.kmin; k <= best.kmax; k++) ks.push(k);
  for (const k of ks) {
    const c = ph + k * T, [a0, a1] = cols(c, hw), [l0, l1] = cols(c - T / 2, hw), [r0, r1] = cols(c + T / 2, hw);
    if (c - T / 2 < 0 || c + T / 2 >= W) { out.push(null); continue; }
    const contr = new Float64Array(H);
    for (let y = 0; y < H; y++) {
      let t = 0, n1 = 0, rf = 0, n2 = 0;
      for (let x = a0; x <= a1; x++) { t += gray[y * W + x]; n1++; }
      for (let x = l0; x <= l1; x++) { rf += gray[y * W + x]; n2++; }
      for (let x = r0; x <= r1; x++) { rf += gray[y * W + x]; n2++; }
      contr[y] = sgn * (t / n1 - rf / n2);
    }
    out.push(contr);
  }
  /* 기준 대비 */
  const peaks = out.filter(Boolean).map((c) => { let m = 0; for (let y = 0; y < H; y++) m = Math.max(m, c[y]); return m; }).sort((a, b) => a - b);
  if (!peaks.length) return null;
  const A = peaks[Math.floor(peaks.length * 0.75)];
  if (A < 3) return null;
  const lens = out.map((c) => {
    if (!c) return null;
    let by = rowC, bv = -1e9; for (let y = Math.max(0, rowC - 12 * f); y <= Math.min(H - 1, rowC + 12 * f); y++) if (c[y] > bv) { bv = c[y]; by = y; }
    /* 가장 센 줄에서 위/아래로 이어지는 길이 */
    const thr = 0.4 * A; let up = by, dn = by;
    while (up > 0 && c[up - 1] > thr) up--;
    while (dn < H - 1 && c[dn + 1] > thr) dn++;
    return (dn - up + 1) / f;
  });
  return { ks, lens };
}
const levelMM = (k) => (k % 10 === 0 ? 3 : k % 5 === 0 ? 2 : 1);
const levelIN = (k) => (k % 16 === 0 ? 5 : k % 8 === 0 ? 4 : k % 4 === 0 ? 3 : k % 2 === 0 ? 2 : 1);
function bestCorr(ks, lens, level, m) {
  let best = -2;
  for (let s = 0; s < m; s++) {
    const xs = [], ys = [];
    for (let i = 0; i < ks.length; i++) if (lens[i] != null) { xs.push(lens[i]); ys.push(level(((ks[i] + s) % m + m) % m)); }
    if (xs.length < m * 0.9) continue;
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
    if (sxx < 1e-9 || syy < 1e-9) continue;
    best = Math.max(best, sxy / Math.sqrt(sxx * syy));
  }
  return best;
}

/* 사진 위에서 두 점(대충 그은 선)을 받아 눈금을 찾아요 */
export function detectRuler(bmp, p0, p1) {
  const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  if (L < 60) return { fail: 'short' };
  const strip = stripFromBitmap(bmp, p0, p1, 60);
  const { gray, W, H, f } = strip;
  const cy = H / 2, half = 6 * f;
  const cands = []; let failWhy = 'flat';
  for (let off = -48; off <= 48; off += 6) {
    const P = new Float64Array(W), y0 = Math.round(cy + off * f - half), y1 = Math.round(cy + off * f + half);
    if (y0 < 0 || y1 >= H) continue;
    for (let x = 0; x < W; x++) { let s = 0; for (let y = y0; y <= y1; y++) s += gray[y * W + x]; P[x] = s / (y1 - y0 + 1); }
    const res = analyzeProfile(P, 1 / f);
    if (!res || res.fail) { if (res) failWhy = res.fail; continue; }
    res.score = res.frac * Math.min(1, res.r1 + 0.2) * (1 - Math.min(0.8, res.rmsRel * 4)); res.offPx = off;
    cands.push(res);
  }
  if (!cands.length) return { fail: failWhy };
  const top = Math.max(...cands.map((c) => c.score));
  /* 점수가 비슷한 후보 중에서는 가장 촘촘한 간격(= 모든 눈금이 다 보이는 줄)을 골라요 */
  const good = cands.filter((c) => c.score >= 0.75 * top && c.frac >= 0.6 && c.r1 >= 0.2);
  const best = (good.length ? good : cands).reduce((a, b) => (b.Tpx < a.Tpx * 0.92 ? b : (a.score >= b.score ? a : (b.Tpx < a.Tpx * 1.08 ? b : a))));
  const conf = best.frac >= 0.8 && best.rmsRel <= 0.06 && best.r1 >= 0.3 ? 'high' : best.frac >= 0.5 && best.rmsRel <= 0.12 ? 'low' : 'bad';
  const d = strip.dir, n = strip.nrm;
  const at = (u) => [p0[0] + d[0] * u + n[0] * best.offPx, p0[1] + d[1] * u + n[1] * best.offPx];
  const idx = best.ticks.map((t) => t.k), kFirst = Math.min(...idx), kLast = Math.max(...idx);
  const posOf = (k) => best.phasePx + k * best.Tpx;
  const marks = []; for (let k = kFirst; k <= kLast; k++) marks.push({ k, p: at(posOf(k)), hit: idx.includes(k) });
  /* 눈금 길이 패턴으로 mm/인치 구분 */
  let pattern = null, corr = { mm: null, inch: null };
  try {
    const tl = tickLengths(strip, best, Math.round(cy + best.offPx * f));
    if (tl) {
      const cm = bestCorr(tl.ks, tl.lens, levelMM, 10), ci = bestCorr(tl.ks, tl.lens, levelIN, 16);
      corr = { mm: cm, inch: ci };
      if (cm >= 0.55 && cm > ci + 0.08) pattern = 'mm'; else if (ci >= 0.55 && ci > cm + 0.08) pattern = 'inch';
    }
  } catch (e) { /* 패턴 확인은 덤이에요 */ }
  return Object.assign(best, { conf, pattern, corr, strip: { L, dir: d, nrm: n }, kFirst, kLast, nTicks: kLast - kFirst, pFirst: at(posOf(kFirst)), pLast: at(posOf(kLast)), marks, p0, p1 });
}

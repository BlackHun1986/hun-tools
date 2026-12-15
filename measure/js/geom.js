/* 기하·수평계 계산 (화면과 상관없는 순수 함수들) */
export const D2R = Math.PI / 180, R2D = 180 / Math.PI;
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* 연립방정식 풀기 (부분 피벗 가우스 소거) */
export function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => row.concat([b[i]]));
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-12) return null;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

/* 점 4쌍 src -> dst 를 맞추는 호모그래피 (3x3, 행 우선 9개) */
export function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const h = solveLinear(A, b);
  return h ? [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1] : null;
}
export function applyH(H, p) {
  const w = H[6] * p[0] + H[7] * p[1] + H[8];
  return [(H[0] * p[0] + H[1] * p[1] + H[2]) / w, (H[3] * p[0] + H[4] * p[1] + H[5]) / w, w];
}
export function invert3(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-18) return null;
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det,
    B / det, (a * i - c * g) / det, -(a * f - c * d) / det,
    C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
}
/* 네 점이 볼록 사각형인지 (순서대로 이어서 꼬이지 않았는지) */
export function isConvexQuad(p) {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = p[i], b = p[(i + 1) % 4], c = p[(i + 2) % 4];
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(cr) < 1e-9) return false;
    const s = cr > 0 ? 1 : -1;
    if (sign && s !== sign) return false;
    sign = s;
  }
  return true;
}
export function polyArea(p) {
  let s = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; }
  return Math.abs(s) / 2;
}
export function polyLen(p, closed) {
  let s = 0;
  for (let i = 0; i + 1 < p.length; i++) s += dist(p[i], p[i + 1]);
  if (closed && p.length > 2) s += dist(p[p.length - 1], p[0]);
  return s;
}

/* ---------- 수평계 ----------
 * deviceorientation(beta, gamma)에서 "위쪽 방향"을 폰 좌표로 구해요.
 * 폰 화면이 위를 보고 평평하면 (0,0,1), 폰을 세우면 (0,1,0). 카메라는 -z 방향을 봐요. */
export function levelVector(betaDeg, gammaDeg) {
  const b = betaDeg * D2R, g = gammaDeg * D2R;
  return { ux: -Math.sin(g) * Math.cos(b), uy: Math.sin(b), uz: Math.cos(g) * Math.cos(b) };
}
/* mode: 'flat'(책상 위에서 내려다보기) | 'upright'(벽·물체를 정면으로)
 * flat: tx(좌우), ty(앞뒤), total / upright: pitch(위아래, +는 카메라가 아래로), roll(좌우 회전), total */
export function levelInfo(u, prevMode) {
  const az = Math.abs(u.uz);
  let mode;
  if (!prevMode) mode = az > 0.7 ? 'flat' : 'upright';
  else if (prevMode === 'flat') mode = az > 0.6 ? 'flat' : 'upright';
  else mode = az > 0.8 ? 'flat' : 'upright';
  if (mode === 'flat') {
    return { mode, tx: Math.asin(clamp(u.ux, -1, 1)) * R2D, ty: Math.asin(clamp(u.uy, -1, 1)) * R2D, total: Math.acos(clamp(az, 0, 1)) * R2D };
  }
  const pitch = Math.asin(clamp(u.uz, -1, 1)) * R2D;
  let roll = Math.atan2(u.ux, u.uy) * R2D;
  roll -= Math.round(roll / 90) * 90;
  return { mode, pitch, roll, total: Math.hypot(pitch, roll) };
}

/* ---------- 눈금 맞추기 ----------
 * 점 p 근처에서 방향 dir(자의 방향)으로 밝기 프로필을 만들어, 눈금선(가늘고 어두운/밝은 선)의 중심을 찾아요.
 * lum(x,y): 밝기(0~255) 함수. R: 찾을 반경(이미지 픽셀). 못 찾으면 null. */
export function snapTick(lum, p, dir, R, halfW = 2, opt = {}) {
  const s1 = opt.s1 || 1.4, s2 = opt.s2 || 4.2, step = 0.5, minStrength = opt.min || 5;
  const ext = R + 3 * s2 + 1, N = Math.ceil(ext / step);
  const nx = -dir[1], ny = dir[0];
  const P = new Float64Array(2 * N + 1);
  for (let i = -N; i <= N; i++) {
    const t = i * step; let acc = 0, c = 0;
    for (let s = -halfW; s <= halfW; s += 1) { acc += lum(p[0] + dir[0] * t + nx * s, p[1] + dir[1] * t + ny * s); c++; }
    P[i + N] = acc / c;
  }
  const blur = (sig) => {
    const rad = Math.ceil(3 * sig / step), k = [];
    let sum = 0;
    for (let j = -rad; j <= rad; j++) { const w = Math.exp(-0.5 * (j * step / sig) ** 2); k.push(w); sum += w; }
    const out = new Float64Array(P.length);
    for (let i = 0; i < P.length; i++) {
      let a = 0;
      for (let j = -rad; j <= rad; j++) a += k[j + rad] * P[clamp(i + j, 0, P.length - 1)];
      out[i] = a / sum;
    }
    return out;
  };
  const B1 = blur(s1), B2 = blur(s2);
  const Dd = new Float64Array(P.length);
  for (let i = 0; i < P.length; i++) Dd[i] = Math.abs(B1[i] - B2[i]);
  let best = -1, bestScore = 0;
  for (let i = 1; i < P.length - 1; i++) {
    const t = (i - N) * step;
    if (Math.abs(t) > R) continue;
    if (Dd[i] >= Dd[i - 1] && Dd[i] >= Dd[i + 1] && Dd[i] >= minStrength) {
      const score = Dd[i] * (1 - 0.6 * (t / R) ** 2);
      if (score > bestScore) { bestScore = score; best = i; }
    }
  }
  if (best < 0) return null;
  const a = Dd[best - 1], b = Dd[best], c = Dd[best + 1];
  const den = a - 2 * b + c;
  const off = Math.abs(den) > 1e-9 ? clamp(0.5 * (a - c) / den, -1, 1) : 0;
  return { t: (best - N + off) * step, strength: Dd[best] };
}

/* ---------- 단위 ---------- */
export function fmtLen(mm, unit) {
  if (unit === 'mm') return mm.toFixed(1) + ' mm';
  if (unit === 'm') return (mm / 1000).toFixed(3) + ' m';
  return (mm / 10).toFixed(2) + ' cm';
}
export function fmtArea(mm2, unit) {
  if (unit === 'mm') return mm2.toFixed(0) + ' mm²';
  if (unit === 'm') return (mm2 / 1e6).toFixed(4) + ' m²';
  return (mm2 / 100).toFixed(2) + ' cm²';
}

// 트립로그 · 사진 분석: 흔들림(라플라시안 분산), 중복(dHash), 노출
import { isHeic } from "./exif.js";

const yieldUI = () => new Promise((r) => setTimeout(r, 0));

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("decode"));
    img.src = url;
  });
}

/**
 * 파일을 디코딩해요. 반환: { source, width, height, release }
 * HEIC처럼 브라우저가 못 여는 형식은 heic2any 없이 null을 돌려줘요(메타데이터만 사용).
 */
export async function decodeFile(file) {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, release: () => bmp.close && bmp.close() };
    } catch (e) { /* 아래 방법으로 다시 */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    return null;
  }
}

function drawScaled(source, w, h, maxSide) {
  const s = Math.min(1, maxSide / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * s)), ch = Math.max(1, Math.round(h * s));
  const c = document.createElement("canvas");
  c.width = cw; c.height = ch;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, cw, ch);
  return c;
}

function canvasBlob(c, type, q) {
  return new Promise((res) => c.toBlob((b) => res(b), type, q));
}

/** 썸네일 Blob URL 만들기 (긴 변 maxSide) */
export async function makeThumb(source, w, h, maxSide = 420) {
  const c = drawScaled(source, w, h, maxSide);
  const blob = await canvasBlob(c, "image/jpeg", 0.8);
  c.width = c.height = 0;
  return blob ? URL.createObjectURL(blob) : null;
}

/** 긴 변 maxSide 이하 JPEG Blob */
export async function resizeJpeg(source, w, h, maxSide, q) {
  const c = drawScaled(source, w, h, maxSide);
  const blob = await canvasBlob(c, "image/jpeg", q);
  c.width = c.height = 0;
  return blob;
}

function lumaOf(canvas) {
  const { width: w, height: h } = canvas;
  const d = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const y = new Float32Array(w * h);
  for (let i = 0, p = 0; i < y.length; i++, p += 4) y[i] = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
  return { y, w, h };
}

/** 라플라시안 분산 = 선명도 점수 */
export function laplacianVariance(y, w, h) {
  let sum = 0, sq = 0, n = 0;
  for (let j = 1; j < h - 1; j++) {
    for (let i = 1; i < w - 1; i++) {
      const k = j * w + i;
      const l = 4 * y[k] - y[k - 1] - y[k + 1] - y[k - w] - y[k + w];
      sum += l; sq += l * l; n++;
    }
  }
  if (!n) return 0;
  const mean = sum / n;
  return sq / n - mean * mean;
}

/** 16×16 밝기 지문: 부드럽게 줄인 밝기값. 연속 촬영처럼 거의 같은 사진을 비교할 때 써요.
 *  (작은 dHash는 하늘·바다처럼 매끈한 부분의 잡음에 흔들려서 밝기 차이를 직접 비교해요) */
export function signature(source) {
  const c = document.createElement("canvas");
  c.width = 16; c.height = 16;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, 16, 16);
  const { y } = lumaOf(c);
  c.width = c.height = 0;
  return y;
}

/** 두 지문의 평균 밝기 차이 (0~255) */
export function sigDistance(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s / a.length;
}

/** 한 장 분석: { sharp, sig, mean, darkRatio, brightRatio } */
export function analyzeSource(source, w, h) {
  const c = drawScaled(source, w, h, 512);
  const { y, w: cw, h: ch } = lumaOf(c);
  const sharp = laplacianVariance(y, cw, ch);
  let sum = 0, dark = 0, bright = 0;
  for (let i = 0; i < y.length; i++) { sum += y[i]; if (y[i] < 28) dark++; if (y[i] > 240) bright++; }
  const sig = signature(c);
  c.width = c.height = 0;
  return { sharp, sig, mean: sum / y.length, darkRatio: dark / y.length, brightRatio: bright / y.length };
}

/**
 * 사진 목록 분석. photos: [{ id, file, decoded? }]
 * 각 사진에 analysis 결과를 채우고, 끝나면 디코딩 자원을 해제해요.
 */
export async function analyzeAll(photos, decodeFor, onProgress) {
  let done = 0;
  for (const p of photos) {
    if (!p.analysis) {
      let dec = null;
      try { dec = await decodeFor(p); } catch (e) { dec = null; }
      if (dec) {
        try { p.analysis = analyzeSource(dec.source, dec.width, dec.height); p.analysisFailed = false; }
        catch (e) { p.analysis = null; p.analysisFailed = true; }
        dec.release();
      } else { p.analysis = null; p.analysisFailed = true; }
    }
    done++;
    if (onProgress) onProgress(done, photos.length);
    await yieldUI();
  }
}

function median(arr) {
  if (!arr.length) return 0;
  const a = arr.slice().sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

/** 흔들림 기준값. sens 0~100 (기본 50) */
export function blurThreshold(photos, sens) {
  const vals = photos.filter((p) => p.analysis).map((p) => p.analysis.sharp);
  const med = median(vals);
  const factor = 0.06 + (sens / 100) * 0.26; // 0.06 ~ 0.32 (기본 50 → 0.19)
  return Math.max(med * factor, 4 + (sens / 100) * 8);
}

/**
 * 흔들림·노출 표시와 중복 그룹을 다시 계산해요.
 * blurSens, dupSens: 0~100
 */
export function classify(photos, blurSens, dupSens) {
  const thr = blurThreshold(photos, blurSens);
  for (const p of photos) {
    const a = p.analysis;
    p.sharp = a ? a.sharp : null;
    p.blurry = !!a && a.sharp < thr;
    p.exposure = null;
    if (a) {
      if (a.mean < 55 || a.darkRatio > 0.6) p.exposure = "dark";
      else if (a.mean > 205 || a.brightRatio > 0.45) p.exposure = "bright";
    }
    p.dupGroup = null;
    p.dupRecommended = false;
  }
  // 중복: 시간순으로 보면서 가까운 시간의 사진과 dHash 비교 (union-find)
  const list = photos.filter((p) => p.analysis).slice().sort((a, b) => a.time - b.time);
  const parent = list.map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const maxDist = 5 + (dupSens / 100) * 14;                  // 평균 밝기 차이 5 ~ 19 (기본 50 → 12)
  const maxGap = (3 + (dupSens / 100) * 54) * 60 * 1000;     // 3분 ~ 57분
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const gap = Math.abs(list[j].time - list[i].time);
      if (gap > maxGap) break;
      const dist = sigDistance(list[i].analysis.sig, list[j].analysis.sig);
      // 거의 똑같으면 시간 간격 조건을 조금 느슨하게
      if (dist <= maxDist || (dist <= 3 && gap <= maxGap * 3)) {
        const ri = find(i), rj = find(j);
        if (ri !== rj) parent[rj] = ri;
      }
    }
  }
  const groups = new Map();
  list.forEach((p, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(p); });
  let gid = 0;
  const result = [];
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    gid++;
    let best = g[0];
    for (const p of g) if ((p.sharp || 0) > (best.sharp || 0)) best = p;
    for (const p of g) { p.dupGroup = gid; }
    best.dupRecommended = true;
    result.push({ id: gid, photos: g, best });
  }
  return { groups: result, blurThreshold: thr };
}

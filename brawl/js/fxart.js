/* 골목 난투 - 타격 이펙트 도트 스프라이트 (코드로 미리 그려 두는 만화 같은 충격 프레임) */
(function (B) {
  "use strict";
  var STYLES = {
    P: { edge: "#ff6a1a", mid: "#ffc24a", core: "#fff6d8", ink: "#2a0d0a" },   // 손: 따뜻한 주황
    K: { edge: "#2f7bff", mid: "#6fe0ff", core: "#effcff", ink: "#08133a" },   // 발: 전기 파랑
    E: { edge: "#e02a52", mid: "#ff8a9a", core: "#fff0f2", ink: "#2a0614" }    // 적에게 맞았을 때: 붉은 빛
  };
  var SIZES = { S: 17, L: 30, X: 50 };
  var NF = 5, cache = {};
  function mk(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function poly(c, pts, fill) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); c.fillStyle = fill; c.fill(); }
  function star(cx, cy, n, ro, ri, r, jit, rot) {
    var pts = [], i, a, rr;
    for (i = 0; i < n * 2; i++) { a = rot + i * Math.PI / n; rr = (i & 1) ? ri : ro * (1 + (r() - 0.5) * jit); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.92]); }
    return pts;
  }
  function blade(cx, cy, len, wid, dir) { return [[cx - dir * 2, cy - wid], [cx + dir * len, cy], [cx - dir * 2, cy + wid]]; }
  function crisp(c, w, h) {
    var d = c.getImageData(0, 0, w, h), a = d.data;
    for (var i = 3; i < a.length; i += 4) a[i] = a[i] > 100 ? 255 : 0;
    c.putImageData(d, 0, 0);
  }
  function bake(style, R, f, seed) {
    var S = STYLES[style], w = Math.ceil(R * 3.4) | 1, h = Math.ceil(R * 2.6) | 1, cv = mk(w, h), c = cv.getContext("2d"), r = rng(seed * 977 + f * 31 + R);
    var cx = w >> 1, cy = h >> 1, rot = r() * 1.2;
    c.lineJoin = "miter";
    function layer(pts, col) { poly(c, pts, col); }
    function outlined(pts, col, wd) { c.lineWidth = wd || 2.4; c.strokeStyle = S.ink; c.lineJoin = "miter"; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); c.stroke(); poly(c, pts, col); }
    if (f === 0) {
      outlined(star(cx, cy, 4, R * 0.62, R * 0.12, r, 0.15, rot), S.core, 2.2);
    } else if (f === 1) {
      outlined(blade(cx, cy, R * 1.55, R * 0.16, 1), S.mid, 2.2);
      outlined(star(cx, cy, 8, R * 1.0, R * 0.34, r, 0.45, rot), S.edge, 2.6);
      layer(star(cx, cy, 8, R * 0.72, R * 0.26, r, 0.2, rot), S.mid);
      layer(star(cx, cy, 6, R * 0.42, R * 0.18, r, 0.2, rot + 0.3), S.core);
    } else if (f === 2) {
      outlined(blade(cx, cy, R * 1.75, R * 0.2, 1), S.mid, 2.2);
      outlined(star(cx, cy, 9, R * 1.18, R * 0.46, r, 0.5, rot), S.edge, 2.6);
      layer(star(cx, cy, 9, R * 0.9, R * 0.4, r, 0.25, rot), S.mid);
      c.globalCompositeOperation = "destination-out"; c.beginPath(); c.arc(cx, cy, R * 0.34, 0, 6.3); c.fill(); c.globalCompositeOperation = "source-over";
      c.lineWidth = 2; c.strokeStyle = S.core; c.beginPath(); c.arc(cx, cy, R * 0.36, 0, 6.3); c.stroke();
    } else if (f === 3) {
      var n = 9, i, a, d0 = R * 0.72, d1 = R * 1.35;
      for (i = 0; i < n; i++) {
        a = rot + i * Math.PI * 2 / n + (r() - 0.5) * 0.25; var ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, ln = d1 - d0, wd = R * 0.1;
        var tip = [cx + ca * (d1 + r() * R * 0.2), cy + sa * (d1 + r() * R * 0.2) * 0.92];
        var b0 = [cx + ca * d0 + nx * wd, cy + sa * d0 * 0.92 + ny * wd], b1 = [cx + ca * d0 - nx * wd, cy + sa * d0 * 0.92 - ny * wd];
        outlined([b0, tip, b1], i % 3 ? S.edge : S.mid, 2);
      }
      c.lineWidth = 2; c.strokeStyle = S.mid; c.beginPath(); c.ellipse(cx, cy, R * 0.82, R * 0.74, 0, 0, 6.3); c.stroke();
    } else {
      var m = 10;
      for (i = 0; i < m; i++) { a = rot + i * Math.PI * 2 / m + r() * 0.3; var rr = R * (1.15 + r() * 0.45); c.fillStyle = i & 1 ? S.edge : S.mid; c.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr * 0.92), 2, 2); }
    }
    crisp(c, w, h);
    return cv;
  }
  function init() {
    if (cache.ok) return;
    for (var st in STYLES) for (var sz in SIZES) for (var v = 0; v < 2; v++) for (var f = 0; f < NF; f++) cache[st + sz + v + f] = bake(st, SIZES[sz], f, v + 1);
    cache.ok = true;
  }
  function burst(style, size, v, f) { init(); return cache[style + size + v + f]; }
  B.fxart = { STYLES: STYLES, NF: NF, burst: burst, init: init };
})(window.B = window.B || {});

/* 골목 난투 - 그리기 도구: 도트 캐릭터(뼈대), 배경, 아이템 */
(function (B) {
  "use strict";
  var W = 384, H = 216, OUT = "#14101c";
  var ctx = null;
  function setCtx(c) { ctx = c; }
  function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function line(a, b, w, c) {
    ctx.fillStyle = c;
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    var h = w / 2;
    for (var i = 0; i <= n; i++) {
      var t = i / n;
      ctx.fillRect(Math.round(a[0] + dx * t - h), Math.round(a[1] + dy * t - h), w, w);
    }
  }
  function disc(cx, cy, r, c) {
    ctx.fillStyle = c;
    for (var dy = -r; dy <= r; dy++) {
      var hw = Math.round(Math.sqrt(Math.max(0, r * r + r * 0.6 - dy * dy)));
      ctx.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1);
    }
  }
  function ell(cx, cy, rx, ry, c) {
    ctx.fillStyle = c; ry = Math.max(1, ry);
    for (var dy = -Math.round(ry); dy <= Math.round(ry); dy++) { var hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry)))); ctx.fillRect(Math.round(cx) - hw, Math.round(cy) + dy, hw * 2 + 1, 1); }
  }
  var liteCache = {};
  function lite(c, p) {
    var k = c + p; if (liteCache[k]) return liteCache[k];
    var n = [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); });
    return (liteCache[k] = "#" + n.map(function (v) { return ("0" + Math.min(255, Math.round(v + (255 - v) * p)).toString(16)).slice(-2); }).join(""));
  }
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function mk(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

  /* ---------- 뼈대 ---------- */
  function ik(a, t, l1, l2, s) {
    var dx = t[0] - a[0], dy = t[1] - a[1];
    var d = Math.hypot(dx, dy) || 0.001, mx = l1 + l2 - 0.05, tx = t[0], ty = t[1];
    if (d > mx) { var k = mx / d; tx = a[0] + dx * k; ty = a[1] + dy * k; dx *= k; dy *= k; d = mx; }
    var aa = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    var h = Math.sqrt(Math.max(0, l1 * l1 - aa * aa));
    var ux = dx / d, uy = dy / d;
    return [a[0] + ux * aa - uy * h * s, a[1] + uy * aa + ux * h * s, tx, ty];
  }
  /* pose -> 화면 좌표 (월드 x, 바닥 y, 높이 z) */
  function solve(look, pose, wx, wy, wz, face) {
    var S = look.S, rad = pose.rot * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
    var hx = pose.ox, hy = pose.hy, tr = pose.tor * Math.PI / 180;
    var sh = [hx + Math.sin(tr) * 11, hy + Math.cos(tr) * 11 - 1];
    var ha = (pose.tor + pose.nk) * Math.PI / 180, hr = look.hr + 1.5;
    var head = [sh[0] + Math.sin(ha) * hr, sh[1] + 1 + Math.cos(ha) * hr];
    var hip = [hx, hy];
    var fhT = [hx + pose.fh[0], pose.fh[1]], bhT = [hx + pose.bh[0], pose.bh[1]];
    var af = ik(sh, fhT, 6, 6, -1), ab = ik(sh, bhT, 6, 6, -1);
    var lf = ik(hip, pose.ff, 7.5, 7.5, 1), lb = ik(hip, pose.bf, 7.5, 7.5, 1);
    function T(p) {
      var dx = p[0] - hx, dy = p[1] - hy;
      var x2 = hx + dx * cs + dy * sn, y2 = hy - dx * sn + dy * cs + pose.dy;
      return [Math.round(wx + face * x2 * S), Math.round(wy - wz - y2 * S)];
    }
    return {
      hip: T(hip), sh: T(sh), head: T(head),
      ef: T([af[0], af[1]]), hf: T([af[2], af[3]]), eb: T([ab[0], ab[1]]), hb: T([ab[2], ab[3]]),
      kf: T([lf[0], lf[1]]), ff: T([lf[2], lf[3]]), kb: T([lb[0], lb[1]]), fb: T([lb[2], lb[3]])
    };
  }
  /* ---------- 그림자 / 조명 (붉은 해 + 네온) ---------- */
  var LD = [-0.6, -0.8];                 // 빛 방향: 왼쪽 위(붉은 해)
  var SUN_R = "#ffb078", NEON_R = "#4fd8ff", BACKC = "#2a1840";
  function mixc(a, b, p) {
    var pa = [1, 3, 5].map(function (i) { return parseInt(a.substr(i, 2), 16); }), pb = [1, 3, 5].map(function (i) { return parseInt(b.substr(i, 2), 16); });
    return "#" + pa.map(function (v, i) { return ("0" + Math.round(v + (pb[i] - v) * p).toString(16)).slice(-2); }).join("");
  }
  function shadow(x, y, z, S) {
    var w = (9 - Math.min(z, 40) * 0.07) * S, a = Math.max(0.15, 0.4 - z * 0.004);
    ctx.globalAlpha = a * 0.6; ell(x + w * 0.18, y, w * 1.12, 3 * S * 0.62, "#07030f");
    ctx.globalAlpha = a; ell(x + w * 0.12, y, w * 0.82, 2 * S * 0.62, "#07030f");
    ctx.globalAlpha = 1;
  }
  function palOf(look) {
    if (look._P) return look._P;
    var P = {}, sd = "#14101c";
    function mk3(c, d, lp) { return [c, d || mixc(c, sd, 0.4), lite(c, lp || 0.32)]; }
    P.skin = mk3(look.skin, look.skinS, 0.3); P.shirt = mk3(look.shirt, look.shirtS, 0.3); P.pants = mk3(look.pants, look.pantsS, 0.28);
    P.shoe = mk3(look.shoe, null, 0.3); P.hair = [look.hair, mixc(look.hair, "#0a0610", 0.4), mixc(look.hair, "#6f86c8", 0.42)]; P.fist = mk3(look.fist, null, 0.3);
    P.belt = mk3(look.belt, null, 0.35); P.band = mk3(look.band || "#e0323c", null, 0.35); P.vest = look.vest ? mk3(look.vest, null, 0.25) : null;
    P.arm = look.sleeve ? P.shirt : P.skin;
    P.coat = look.coat ? mk3(look.coat.col, look.coat.colS, 0.3) : null;
    return (look._P = P);
  }
  function nrm(a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy);
    if (l < 0.5) return [-0.7, -0.7];
    var nx = -dy / l, ny = dx / l;
    if (nx * LD[0] + ny * LD[1] < 0) { nx = -nx; ny = -ny; }
    return [nx, ny];
  }
  function off(a, n, d) { return [a[0] + n[0] * d, a[1] + n[1] * d]; }
  /* 굵은 선 + 면 나누기: 외곽선 → 그림자 면 → 밝은 면 → 하이라이트 → 해의 림라이트(주황) / 네온 림(청록) */
  function limb(a, b, w, pl, fl, back) {
    var n = nrm(a, b), bd = Math.max(1, Math.round(w * 0.3)), hw = Math.max(1, Math.round(w * 0.24));
    line(a, b, w + 2, OUT);
    if (fl) { line(a, b, w, "#ffffff"); return; }
    var base = pl[0], dark = pl[1], light = pl[2], rim = SUN_R;
    if (back) { base = mixc(base, BACKC, 0.4); dark = mixc(dark, BACKC, 0.45); light = mixc(light, BACKC, 0.4); rim = mixc(SUN_R, BACKC, 0.5); }
    line(a, b, w, dark);
    line(off(a, n, bd / 2), off(b, n, bd / 2), w - bd, base);
    if (w >= 5) line(off(a, n, (w - hw) / 2 - 1), off(b, n, (w - hw) / 2 - 1), hw, light);
    line(off(a, n, w / 2 - 0.5), off(b, n, w / 2 - 0.5), 1, rim);
    if (w >= 5) line(off(a, n, -(w / 2 - 0.5)), off(b, n, -(w / 2 - 0.5)), 1, mixc(dark, NEON_R, back ? 0.28 : 0.42));
  }
  /* 너풀거리는 천(코트 자락): 마디를 따라 폭이 넓어지는 띠를 다각형으로 채워요 (도트 그대로, 번짐 없음) */
  function fillPoly(pts, c) {
    var n = pts.length, y0 = 1e9, y1 = -1e9, i, y;
    for (i = 0; i < n; i++) { if (pts[i][1] < y0) y0 = pts[i][1]; if (pts[i][1] > y1) y1 = pts[i][1]; }
    ctx.fillStyle = c;
    for (y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      var xs = [], yc = y + 0.5;
      for (i = 0; i < n; i++) {
        var a = pts[i], b = pts[(i + 1) % n];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort(function (p, q) { return p - q; });
      for (i = 0; i + 1 < xs.length; i += 2) { var xa = Math.round(xs[i]), xb = Math.round(xs[i + 1]); if (xb > xa) ctx.fillRect(xa, y, xb - xa, 1); }
    }
  }
  function cloth(nodes, ws, pl, lining, f, fl, S, flare) {
    var N = nodes.length, i, ns = [];
    for (i = 0; i < N; i++) {
      var n = nrm(nodes[Math.max(0, i - 1)], nodes[Math.min(N - 1, i + 1)]);
      if (i > 0 && n[0] * ns[i - 1][0] + n[1] * ns[i - 1][1] < 0) n = [-n[0], -n[1]];
      ns.push(n);
    }
    function band(a, b, c, pad, i0, i1) {          // a..b: -1(빛쪽 가장자리) ~ +1(그림자쪽 가장자리)
      var top = [], bot = [];
      for (var k = i0 === undefined ? 0 : i0; k <= (i1 === undefined ? N - 1 : i1); k++) {
        var w = ws[k] / 2 + (pad || 0);
        top.push([nodes[k][0] - ns[k][0] * a * w, nodes[k][1] - ns[k][1] * a * w]); bot.push([nodes[k][0] - ns[k][0] * b * w, nodes[k][1] - ns[k][1] * b * w]);
      }
      fillPoly(top.concat(bot.reverse()), c);
    }
    band(-1, 1, OUT, 1);
    if (fl) { band(-1, 1, "#ffffff", 0); return; }
    band(-1, 1, mixc(pl[1], BACKC, 0.18), 0);
    band(-1, 0.42, pl[0], 0);
    band(-0.86, -0.5, pl[2], 0);
    // 안감(붉은색): 몸 쪽 가장자리. 펄럭일수록 넓게 보여요
    var lw = 0.16 + flare * 0.34, bodySide = (ns[Math.floor(N / 2)][0] * f > 0) ? -1 : 1;
    if (bodySide > 0) band(1 - lw * 2, 1, lining, 0, 1); else band(-1, -1 + lw * 2, lining, 0, 1);
    // 접힌 주름 한 줄
    var fold = [], ff = 0.05 + (f > 0 ? 0.1 : -0.1);
    for (i = 1; i < N - 1; i++) fold.push([Math.round(nodes[i][0] - ns[i][0] * ff * ws[i]), Math.round(nodes[i][1] - ns[i][1] * ff * ws[i])]);
    for (i = 0; i + 1 < fold.length; i++) line(fold[i], fold[i + 1], 1, pl[1]);
    // 빛쪽 가장자리 림라이트(주황)
    for (i = 1; i < N; i++) line([Math.round(nodes[i - 1][0] + ns[i - 1][0] * (ws[i - 1] / 2 - 0.5)), Math.round(nodes[i - 1][1] + ns[i - 1][1] * (ws[i - 1] / 2 - 0.5))], [Math.round(nodes[i][0] + ns[i][0] * (ws[i] / 2 - 0.5)), Math.round(nodes[i][1] + ns[i][1] * (ws[i] / 2 - 0.5))], 1, SUN_R);
    // 밑단 가는 띠
    var q0 = N - 2, mid = [nodes[q0][0] + (nodes[N - 1][0] - nodes[q0][0]) * 0.72, nodes[q0][1] + (nodes[N - 1][1] - nodes[q0][1]) * 0.72], wm = ws[q0] + (ws[N - 1] - ws[q0]) * 0.72;
    var tt = [[mid[0] - ns[N - 1][0] * wm / 2, mid[1] - ns[N - 1][1] * wm / 2], [mid[0] + ns[N - 1][0] * wm / 2, mid[1] + ns[N - 1][1] * wm / 2], [nodes[N - 1][0] + ns[N - 1][0] * ws[N - 1] / 2, nodes[N - 1][1] + ns[N - 1][1] * ws[N - 1] / 2], [nodes[N - 1][0] - ns[N - 1][0] * ws[N - 1] / 2, nodes[N - 1][1] - ns[N - 1][1] * ws[N - 1] / 2]];
    var tm = [[(tt[0][0] + tt[1][0]) / 2, (tt[0][1] + tt[1][1]) / 2], [(tt[2][0] + tt[3][0]) / 2, (tt[2][1] + tt[3][1]) / 2]];
    line([Math.round(tt[0][0]), Math.round(tt[0][1])], [Math.round(tt[1][0]), Math.round(tt[1][1])], 1, mixc(lining, "#ffd0a0", 0.35));
    void tm;
  }
  function arcDots(cx, cy, r, a0, a1, c) {
    ctx.fillStyle = c;
    for (var a = a0; a <= a1; a += 4) { var rad = a * Math.PI / 180; ctx.fillRect(Math.round(cx + Math.cos(rad) * r), Math.round(cy + Math.sin(rad) * r), 1, 1); }
  }
  function spike(bx, by, lean, h, w, pl, fl) {
    var k;
    for (k = -1; k < h; k++) { var ww = Math.max(1, Math.round(w * (1 - k / h))) + 2, xx = bx - (ww >> 1) + Math.round(k * lean); ctx.fillStyle = OUT; ctx.fillRect(xx, by - k - 1, ww, 1); }
    for (k = 0; k < h; k++) {
      var w2 = Math.max(1, Math.round(w * (1 - k / h))), x2 = bx - (w2 >> 1) + Math.round(k * lean);
      ctx.fillStyle = fl ? "#ffffff" : pl[0]; ctx.fillRect(x2, by - k, w2, 1);
      if (!fl && w2 > 1) { ctx.fillStyle = pl[2]; ctx.fillRect(x2, by - k, 1, 1); ctx.fillStyle = pl[1]; ctx.fillRect(x2 + w2 - 1, by - k, 1, 1); }
    }
  }
  function drawChar(look, J, o) {
    var S = look.S, f = o.face, fl = !!o.flash, P = palOf(look), t = o.t || 0;
    var wl = Math.max(3, Math.round(look.lw * S)), wa = Math.max(3, Math.round(look.aw * S)), wt = Math.round(look.tw * S);
    var flare = o.coat ? o.coat.fl : 0;
    // 코트 자락 (몸 뒤)
    if (look.coat && o.coat && o.coat.n) {
      var cd = look.coat, ws = cd.w.map(function (v) { return v * S * (1 + flare * 0.55); });
      cloth(o.coat.n, ws, P.coat, cd.lining, f, fl, S, flare);
    }
    function shoe(ft, back) {
      var sw = Math.round(5.2 * S), sh = Math.round(2.6 * S), x = f > 0 ? ft[0] - Math.round(S * 1.2) : ft[0] - sw + Math.round(S * 1.2), y = ft[1] - sh + 1;
      var pl = P.shoe, base = pl[0], dark = pl[1], light = pl[2];
      if (back) { base = mixc(base, BACKC, 0.4); dark = mixc(dark, BACKC, 0.45); light = mixc(light, BACKC, 0.4); }
      rect(x - 1, y - 1, sw + 2, sh + 2, OUT);
      if (fl) { rect(x, y, sw, sh, "#ffffff"); return; }
      rect(x, y, sw, sh, base); rect(x, y + sh - 2, sw, 2, dark); rect(x + 1, y, sw - 2, 1, light);
      rect(f > 0 ? x + sw - 2 : x, y + 1, 2, sh - 3, light);
      rect(x, y + sh - 1, sw, 1, mixc(dark, "#000000", 0.4));
    }
    function fist(h, back) {
      var r = Math.max(2, Math.round(1.55 * S)), pl = P.fist, base = pl[0], dark = pl[1], light = pl[2];
      if (back) { base = mixc(base, BACKC, 0.4); dark = mixc(dark, BACKC, 0.45); light = mixc(light, BACKC, 0.4); }
      disc(h[0], h[1], r + 1, OUT);
      if (fl) { disc(h[0], h[1], r, "#ffffff"); return; }
      disc(h[0], h[1], r, dark); disc(h[0] - 1, h[1] - 1, r - 1, base); rect(h[0] - r + 1, h[1] - r + 1, 2, 1, light);
      if (!back) arcDots(h[0], h[1], r - 0.2, 195, 275, SUN_R);
    }
    function leg(hip, k, ft, back) { limb(hip, k, wl, P.pants, fl, back); limb(k, ft, wl - 1, P.pants, fl, back); shoe(ft, back); }
    function arm(s, e, h, back) { limb(s, e, wa, P.arm, fl, back); limb(e, h, wa - (look.sleeve ? 0 : 0), P.skin, fl, back); fist(h, back); }
    // 뒤쪽 다리·팔 (그림자 속)
    leg(J.hip, J.kb, J.fb, true);
    arm(J.sh, J.eb, J.hb, true);
    // 몸통
    limb(J.hip, J.sh, wt, P.shirt, fl, false);
    var nT = nrm(J.hip, J.sh);
    if (!fl) {
      if (look.inner) {            // 코트 앞섶 사이로 보이는 속옷
        var iw = Math.max(3, Math.round(wt * 0.34)), fo = f * Math.round(wt * 0.2);
        var ia = [J.hip[0] + fo, J.hip[1] - 1], ib = [J.sh[0] + fo * 0.6, J.sh[1] + 1];
        line(ia, ib, iw + 2, mixc(look.coat ? look.coat.lining : OUT, OUT, 0.4));
        line(ia, ib, iw, look.inner); line(off(ia, [f, 0], iw / 2 - 0.5), off(ib, [f, 0], iw / 2 - 0.5), 1, mixc(look.inner, "#6a5c7a", 0.5));
      }
      if (P.vest) { var vo = f * 1; line([J.hip[0] + vo, J.hip[1] - 2], [J.sh[0] + vo, J.sh[1] + 1], Math.round(wt * 0.4), P.vest[0]); line([J.hip[0] + vo + f * 2, J.hip[1] - 2], [J.sh[0] + vo + f * 2, J.sh[1] + 1], 1, P.vest[2]); }
    }
    // 허리띠 / 허리끈
    var bw = Math.round(wt * 0.95), bh = Math.max(3, Math.round(S * 1.8));
    rect(J.hip[0] - (bw >> 1) - 1, J.hip[1] - 1, bw + 2, bh + 2, OUT); rect(J.hip[0] - (bw >> 1), J.hip[1], bw, bh, fl ? "#ffffff" : P.belt[0]);
    if (!fl) { rect(J.hip[0] - (bw >> 1), J.hip[1], bw, 1, P.belt[2]); rect(J.hip[0] + f * (bw >> 2) - 1, J.hip[1], 3, bh, "#f2c45a"); }
    // 앞쪽 다리
    leg(J.hip, J.kf, J.ff, false);
    // 머리
    var hx = J.head[0], hy = J.head[1], r = Math.round(look.hr * S), st = look.hairStyle, hp = P.hair;
    if (look.band && o.tail) {     // 머리띠 꼬리: 코트와 함께 펄럭
      var sw = Math.sin(t * 0.25) * 1.2 * S + flare * 3 * S, bl = 6 * S + flare * 4 * S, c0 = [hx - f * (r - 1), hy - Math.round(S * 0.8)];
      var c1 = [Math.round(hx - f * (r + bl)), Math.round(hy + 1 + sw)], c2 = [Math.round(hx - f * (r + bl * 0.8)), Math.round(hy + S * 2.2 + sw * 1.4)];
      line(c0, c1, 3, OUT); line(c0, c2, 3, OUT); line(c0, c1, 2, fl ? "#fff" : P.band[0]); line(c0, c2, 2, fl ? "#fff" : P.band[1]);
    }
    if (st === "ponytail") {
      var sw2 = Math.sin(t * 0.2) * 2 * S * 0.6, p0 = [hx - f * r, hy - Math.round(S)], p1 = [Math.round(hx - f * (r + 5 * S * 0.8)), Math.round(hy + 3 * S * 0.8 + sw2)];
      line(p0, p1, Math.round(S * 2) + 2, OUT); line(p0, p1, Math.round(S * 2), fl ? "#fff" : hp[1]); line(off(p0, [0, -1], 0), off(p1, [0, -1], 0), Math.max(1, Math.round(S)), fl ? "#fff" : hp[0]);
    }
    disc(hx, hy, r + 1, OUT);
    if (fl) disc(hx, hy, r, "#ffffff");
    else {
      disc(hx, hy, r, P.skin[1]); disc(hx - 1, hy - 1, r - 1, P.skin[0]);
      rect(hx - Math.round(r * 0.55), hy - Math.round(r * 0.5), Math.max(2, Math.round(r * 0.4)), 2, P.skin[2]);
    }
    // 머리카락 / 모자
    var rows = r, yy, hw, cutFace = -Math.round(r * 0.12);
    function cap(pl, yEnd, fringe) {
      for (yy = -r; yy <= yEnd; yy++) {
        hw = Math.round(Math.sqrt(Math.max(0, r * r + r * 0.6 - yy * yy)));
        var xs = hx - hw, xe = hx + hw;
        if (fringe && yy > -Math.round(r * 0.58)) { if (f > 0) xe = Math.min(xe, hx + cutFace); else xs = Math.max(xs, hx - cutFace); }
        var c = fl ? "#ffffff" : (yy < -r + 2 ? pl[2] : yy > yEnd - 2 ? pl[1] : pl[0]);
        ctx.fillStyle = c; ctx.fillRect(xs, hy + yy, xe - xs + 1, 1);
        if (!fl && yy < -r + 3) { ctx.fillStyle = pl[2]; ctx.fillRect(xs, hy + yy, Math.max(1, (xe - xs) >> 1), 1); }
      }
    }
    if (st === "spiky") {
      cap(hp, Math.round(r * 0.1), true);
      var sx0 = [-0.62, -0.2, 0.22, 0.62], sh0 = [6.5, 8.5, 7.5, 5.5], i;
      for (i = 0; i < 4; i++) { var sxx = hx + Math.round(sx0[i] * r) + (f > 0 ? -Math.round(r * 0.1) : Math.round(r * 0.1)); spike(sxx, hy - r + 2, -f * 0.5, Math.round(sh0[i] * S * 0.5), Math.round(3.6 * S * 0.6) + 1, hp, fl); }
    } else if (st === "mohawk") {
      cap(hp, -Math.round(r * 0.25), true);
      var dx0;
      for (dx0 = -Math.round(r * 0.85); dx0 <= Math.round(r * 0.5); dx0 += 2) {
        var dxx = f > 0 ? dx0 : -dx0, edge = hy - Math.round(Math.sqrt(Math.max(0, r * r + r * 0.6 - dx0 * dx0))), hh = Math.round(S * (2.2 + 1.3 * Math.abs(Math.sin(dx0 * 0.9)))) + 1;
        ctx.fillStyle = OUT; ctx.fillRect(hx + dxx - 1, edge - hh - 1, 4, hh + 2);
      }
      for (dx0 = -Math.round(r * 0.85); dx0 <= Math.round(r * 0.5); dx0 += 2) {
        var dx1 = f > 0 ? dx0 : -dx0, edge1 = hy - Math.round(Math.sqrt(Math.max(0, r * r + r * 0.6 - dx0 * dx0))), hh1 = Math.round(S * (2.2 + 1.3 * Math.abs(Math.sin(dx0 * 0.9)))) + 1;
        ctx.fillStyle = fl ? "#fff" : hp[0]; ctx.fillRect(hx + dx1, edge1 - hh1, 2, hh1 + 1); if (!fl) { ctx.fillStyle = hp[2]; ctx.fillRect(hx + dx1, edge1 - hh1, 1, hh1); ctx.fillStyle = hp[1]; ctx.fillRect(hx + dx1 + 1, edge1 - hh1 + 2, 1, hh1 - 1); }
      }
    } else if (st === "ponytail") { cap(hp, Math.round(r * 0.25), true); }
    else if (st === "cap") {
      var cp = [look.cap || "#2f3b57", mixc(look.cap || "#2f3b57", "#0a0610", 0.45), lite(look.cap || "#2f3b57", 0.3)];
      cap(cp, -Math.round(r * 0.1), false);
      var bx = f > 0 ? hx - 1 : hx - r - Math.round(S * 3.2), bw2 = r + Math.round(S * 3.6);
      rect(bx - 1, hy - Math.round(r * 0.2) - 1, bw2 + 2, Math.round(S * 1.6) + 2, OUT); rect(bx, hy - Math.round(r * 0.2), bw2, Math.round(S * 1.6), fl ? "#fff" : cp[1]); if (!fl) rect(bx, hy - Math.round(r * 0.2), bw2, 1, cp[0]);
    } else if (st === "boss") {
      cap(hp, -Math.round(r * 0.15), false);
      if (!fl) { ctx.fillStyle = hp[1]; for (yy = Math.round(r * 0.1); yy <= r; yy++) { hw = Math.round(Math.sqrt(Math.max(0, r * r + r * 0.6 - yy * yy))); ctx.fillRect(hx - hw, hy + yy, hw * 2 + 1, 1); } ctx.fillStyle = hp[0]; ctx.fillRect(hx - Math.round(r * 0.7), hy + Math.round(r * 0.3), Math.round(r * 1.4), 1); }
    }
    if (look.band) {    // 머리띠
      var by0 = hy - Math.round(S * 1.7), bh0 = Math.max(2, Math.round(S * 1.0));
      rect(hx - r - 1, by0 - 1, r * 2 + 3, bh0 + 2, OUT); rect(hx - r, by0, r * 2 + 1, bh0, fl ? "#fff" : P.band[0]);
      if (!fl) { rect(hx - r, by0, r * 2 + 1, 1, P.band[2]); rect(hx - r, by0 + bh0 - 1, r * 2 + 1, 1, P.band[1]); }
    }
    // 얼굴
    var ex = f > 0 ? hx + Math.round(r * 0.42) : hx - Math.round(r * 0.42) - Math.max(2, Math.round(S)) + 1, ew = Math.max(2, Math.round(S)), eh = Math.max(3, Math.round(S * 1.5));
    if (look.shades) {
      var sx1 = f > 0 ? hx - 1 : hx - r - 1, sw1 = r + 2;
      rect(sx1, hy - Math.round(S * 0.8) - 1, sw1, Math.round(S * 2.2) + 2, OUT); if (!fl) { rect(sx1 + 1, hy - Math.round(S * 0.8), sw1 - 2, Math.round(S * 2.2), "#0c0912"); rect(sx1 + 2, hy - Math.round(S * 0.8), Math.max(1, (sw1 - 4) >> 1), 1, "#5a4a7a"); }
    } else if (o.hurt) {
      ctx.fillStyle = OUT; ctx.fillRect(ex - 1, hy - 1, ew + 2, 1); ctx.fillRect(ex, hy, ew, 1); ctx.fillRect(ex - 1, hy + 1, ew + 2, 1);
    } else {
      rect(ex, hy - 1, ew, eh, OUT); if (!fl) rect(f > 0 ? ex + ew - 1 : ex, hy - 1, 1, 1, "#ffffff");
      if (!look.band) rect(ex - 1, hy - 2 - (st === "boss" ? 1 : 0), ew + 2, 1, fl ? "#fff" : hp[1]);
    }
    if (!fl) {
      var mxp = f > 0 ? hx + Math.round(r * 0.35) : hx - Math.round(r * 0.35) - 2;
      if (o.hurt) { rect(mxp, hy + Math.round(r * 0.5), 3, 3, OUT); } else rect(mxp, hy + Math.round(r * 0.55), 3, 1, P.skin[1]);
      rect(f > 0 ? hx + r - 2 : hx - r + 1, hy + 1, 1, 2, P.skin[1]);   // 코
    }
    if (!fl) { arcDots(hx, hy, r - 0.3, 190, 275, SUN_R); arcDots(hx, hy, r - 0.3, 335, 40, mixc(P.skin[1], NEON_R, 0.55)); }
    // 앞쪽 팔
    arm(J.sh, J.ef, J.hf, false);
    if (look.weapon === "pipe") {
      var dx = J.hf[0] - J.sh[0], dy = J.hf[1] - J.sh[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, pw = Math.round(S * 2.2);
      var a = [Math.round(J.hf[0] - ux * 3 * S), Math.round(J.hf[1] - uy * 3 * S)], b = [Math.round(J.hf[0] + ux * 15 * S), Math.round(J.hf[1] + uy * 15 * S)];
      line(a, b, pw + 2, OUT);
      if (fl) line(a, b, pw, "#fff");
      else {
        var np = nrm(a, b);
        line(a, b, pw, "#5d6578"); line(off(a, np, 0.6), off(b, np, 0.6), pw - 1, "#9aa3b8"); line(off(a, np, pw / 2 - 1), off(b, np, pw / 2 - 1), 1, "#e6ecff"); line(off(a, np, pw / 2 - 0.5), off(b, np, pw / 2 - 0.5), 1, SUN_R);
        line(a, [Math.round(a[0] + ux * 5 * S), Math.round(a[1] + uy * 5 * S)], pw, "#6b4a2e"); line(a, [Math.round(a[0] + ux * 5 * S), Math.round(a[1] + uy * 5 * S)], 1, "#a07848");
      }
    }
  }

  /* ---------- 캐릭터 겉모습 (영웅은 js/heroes.js 의 look 이 여기로 들어와요) ---------- */
  var looks = {
    thug: { S: 2, S0: 1, hr: 4, tw: 7, aw: 3, lw: 4, sleeve: true, skin: "#e3a77c", skinS: "#b97d57", hair: "#46e08a", hairStyle: "mohawk", shirt: "#8a45c4", shirtS: "#5f2e8c", pants: "#3b3b4f", pantsS: "#2b2b3b", shoe: "#e8e8e8", fist: "#e3a77c", belt: "#222233" },
    pipe: { S: 2.24, S0: 1.12, hr: 4, tw: 8, aw: 3, lw: 4, skin: "#c98f68", skinS: "#9c6a49", hair: "#4a3326", hairStyle: "cap", cap: "#38507a", shirt: "#8d96a8", shirtS: "#5f6779", pants: "#4a3d2c", pantsS: "#352b1e", shoe: "#2a2a2a", fist: "#c98f68", belt: "#222233", weapon: "pipe" },
    kicker: { S: 1.94, S0: 0.97, hr: 4, tw: 6, aw: 3, lw: 4, sleeve: true, skin: "#f0c4a0", skinS: "#c69573", hair: "#f2d36a", hairStyle: "ponytail", shirt: "#27b5c9", shirtS: "#1b8798", pants: "#27b5c9", pantsS: "#1b8798", shoe: "#ff7a2f", fist: "#f0c4a0", belt: "#ffffff" },
    boss: { S: 2.7, S0: 1.55, hr: 4, tw: 8, aw: 3, lw: 4, skin: "#b9805c", skinS: "#8d5c3f", hair: "#1c1410", hairStyle: "boss", shirt: "#6b3a2a", shirtS: "#4a2519", vest: "#2a2018", pants: "#2f2a38", pantsS: "#211d28", shoe: "#161616", fist: "#8d5c3f", belt: "#d9b13a", shades: true }
  };

  /* ---------- 배경 ---------- */
  function lerpc(a, b, t) {
    var pa = [parseInt(a.substr(1, 2), 16), parseInt(a.substr(3, 2), 16), parseInt(a.substr(5, 2), 16)];
    var pb = [parseInt(b.substr(1, 2), 16), parseInt(b.substr(3, 2), 16), parseInt(b.substr(5, 2), 16)];
    return "rgb(" + Math.round(pa[0] + (pb[0] - pa[0]) * t) + "," + Math.round(pa[1] + (pb[1] - pa[1]) * t) + "," + Math.round(pa[2] + (pb[2] - pa[2]) * t) + ")";
  }
  var signs = [], fogC = null, rain = null, ART = {};
  var ART_FILES = { sky: "art/sky.png", skyline: "art/skyline.png", facade: "art/facade.png", ground: "art/ground.png" };
  function loadArt(done) {
    var left = 0, finished = false, k;
    function fin() { if (!finished && left <= 0) { finished = true; done(); } }
    function jget(url, cb) { try { var x = new XMLHttpRequest(); x.open("GET", url); x.onload = function () { try { cb(JSON.parse(x.responseText)); } catch (e) { cb(null); } }; x.onerror = function () { cb(null); }; x.send(); } catch (e) { cb(null); } }
    for (k in ART_FILES) (function (key) {
      left++; var im = new Image();
      im.onload = function () { ART[key] = im; left--; fin(); };
      im.onerror = function () { left--; fin(); };
      im.src = ART_FILES[key] + "?v=4";
    })(k);
    left++; jget("art/facade.json?v=4", function (d) { ART.facadeInfo = d; left--; fin(); });
  }
  var FAC_Y = 36, GND_Y = 118;
  function tileTo(dst, img, y, flipAlt) {
    var x = 0, n = 0, c = dst.getContext("2d");
    while (x < dst.width) {
      if (flipAlt && (n & 1)) { c.save(); c.translate(x + img.width, y); c.scale(-1, 1); c.drawImage(img, 0, 0); c.restore(); }
      else c.drawImage(img, x, y);
      x += img.width; n++;
    }
  }
  function makeBackground(stageW) {
    var layers = [], prev = ctx, i, cv;
    // 하늘 (큰 노을 태양) + 느린 시차
    cv = mk(512, 216); ctx = cv.getContext("2d");
    if (ART.sky) ctx.drawImage(ART.sky, 0, 0); else { ctx.fillStyle = "#2a1650"; ctx.fillRect(0, 0, 512, 216); }
    layers.push({ c: cv, k: 0.11, y: -76 });
    // 먼 도시 윤곽
    if (ART.skyline) { cv = mk(ART.skyline.width, ART.skyline.height); cv.getContext("2d").drawImage(ART.skyline, 0, 0); layers.push({ c: cv, k: 0.26, y: 20, wrap: true }); }
    // 골목 건물면 (바닥과 같은 속도)
    var fac = mk(stageW, FAC_Y + 90 > 0 ? 90 : 90);
    if (ART.facade) tileTo(fac, ART.facade, 90 - ART.facade.height, true);
    layers.push({ c: fac, k: 1, y: GND_Y - 90 });
    // 바닥
    var gr = mk(stageW, H - GND_Y + 4);
    if (ART.ground) tileTo(gr, ART.ground, 0, false); else { ctx = gr.getContext("2d"); ctx.fillStyle = "#1c1c28"; ctx.fillRect(0, 0, stageW, H); }
    layers.push({ c: gr, k: 1, y: GND_Y });
    // 네온 간판 위치 (건물면 타일 반복에 맞춰 world 좌표로)
    signs = [];
    var fi = ART.facadeInfo;
    if (fi && ART.facade) {
      var fw = ART.facade.width, rep = Math.ceil(stageW / fw);
      for (var n = 0; n < rep; n++) for (i = 0; i < fi.glow.length; i++) {
        var g = fi.glow[i], gx = (n & 1) ? fw - 1 - g[0] : g[0];
        signs.push({ x: n * fw + gx, y: GND_Y - 90 + (90 - ART.facade.height) + g[1], col: g[2] });
      }
    }
    ctx = prev;
    return layers;
  }
  function drawBackground(layers, cam) {
    for (var i = 0; i < layers.length; i++) {
      var L = layers[i], x = Math.round(-cam * L.k);
      if (L.wrap) { var w = L.c.width; x = ((x % w) - w) % w; for (; x < W; x += w) ctx.drawImage(L.c, x, L.y); }
      else ctx.drawImage(L.c, x, L.y);
    }
  }
  /* ---------- 아이템 ---------- */
  function drawChicken(x, y, t) {
    var bob = Math.round(Math.sin(t * 0.1) * 1.5);
    shadow(x, y, 0, 0.8);
    var cy = y - 12 + bob;
    rect(x - 7, cy - 1, 15, 9, OUT); rect(x - 6, cy, 13, 7, "#d9822b"); rect(x - 5, cy + 1, 8, 3, "#f0a24a"); rect(x - 6, cy + 5, 13, 2, "#a85d1a");
    rect(x + 6, cy + 1, 7, 4, OUT); rect(x + 7, cy + 2, 5, 2, "#f4f1ea"); rect(x + 11, cy, 3, 2, "#f4f1ea"); rect(x + 11, cy + 4, 3, 2, "#f4f1ea");
    ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 0.2); rect(x - 9, cy - 4, 1, 3, "#fff"); rect(x - 10, cy - 3, 3, 1, "#fff"); ctx.globalAlpha = 1;
  }
  function drawNeon(cam, t) {
    for (var i = 0; i < signs.length; i++) {
      var s = signs[i], sx = s.x - cam;
      if (sx < -14 || sx > W + 14) continue;
      var grp = (s.x / 40) | 0;
      var drop = ((Math.floor(t / (24 + (grp % 5) * 7)) + grp) % 13 === 0) && (t % 6 < 3);
      var f = drop ? 0.3 : 0.8 + 0.2 * Math.sin(t * 0.17 + grp);
      ctx.globalAlpha = 0.10 * f; rect(sx - 6, s.y - 5, 12, 10, s.col);
      ctx.globalAlpha = 0.16 * f; rect(sx - 3, s.y - 3, 6, 6, s.col);
      ctx.globalAlpha = 0.06 * f; ell(sx, GND_Y + 12 + (s.y - 60) * 0.2, 12, 3, s.col);
    }
    ctx.globalAlpha = 1;
  }
  function drawFog(cam, t) {
    if (!fogC) {
      fogC = mk(768, 44); var pc = ctx; ctx = fogC.getContext("2d"); var rr = rng(5);
      for (var i = 0; i < 46; i++) { ctx.globalAlpha = 0.07; ell(rr() * 768, 14 + rr() * 22, 30 + rr() * 50, 5 + rr() * 8, "#c9b8f0"); }
      ctx.globalAlpha = 1; ctx = pc;
    }
    var ox = -((cam * 1.15 + t * 0.18) % 768);
    ctx.globalAlpha = 0.5; ctx.drawImage(fogC, Math.round(ox), 104); ctx.drawImage(fogC, Math.round(ox + 768), 104); ctx.globalAlpha = 1;
  }
  function drawRain(t) {
    if (!rain) { var rr = rng(21); rain = []; for (var i = 0; i < 70; i++) rain.push({ x: rr() * (W + 40), y: rr() * H, v: 4 + rr() * 3 }); }
    ctx.fillStyle = "#b4c2ff";
    for (var i = 0; i < rain.length; i++) {
      var d = rain[i]; d.y += d.v; d.x -= 1.4;
      if (d.y > H + 6) { d.y = -6; d.x = Math.random() * (W + 40); }
      ctx.globalAlpha = 0.26; ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 4); ctx.fillRect(Math.round(d.x) + 1, Math.round(d.y) + 4, 1, 2);
    }
    ctx.globalAlpha = 1;
  }
  B.gfx = { loadArt: loadArt, drawNeon: drawNeon, drawFog: drawFog, drawRain: drawRain, lite: lite, ell: ell, W: W, H: H, OUT: OUT, setCtx: setCtx, rect: rect, line: line, disc: disc, solve: solve, drawChar: drawChar, shadow: shadow, looks: looks, makeBackground: makeBackground, drawBackground: drawBackground, drawChicken: drawChicken, rng: rng, mk: mk };
})(window.B = window.B || {});

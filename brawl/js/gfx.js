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
  function shadow(x, y, z, S) {
    var w = Math.round((9 - Math.min(z, 40) * 0.07) * S);
    ctx.globalAlpha = Math.max(0.15, 0.38 - z * 0.004);
    ctx.fillStyle = "#000";
    ctx.fillRect(Math.round(x) - w, Math.round(y) - 1, w * 2, 3);
    ctx.fillRect(Math.round(x) - w + 2, Math.round(y) - 2, w * 2 - 4, 5);
    ctx.globalAlpha = 1;
  }
  function drawChar(look, J, o) {
    var S = look.S, f = o.face, fl = o.flash;
    function C(c) { return fl ? "#ffffff" : c; }
    var wl = Math.max(2, Math.round(look.lw * S)), wa = Math.max(2, Math.round(look.aw * S)), wt = Math.round(look.tw * S);
    function leg(hip, k, ft) {
      line(hip, k, wl + 2, OUT); line(k, ft, wl + 2, OUT);
    }
    function legFill(hip, k, ft, shade) {
      var c = C(shade ? look.pantsS : look.pants);
      line(hip, k, wl, c); line(k, ft, wl, c);
      var sw = Math.round(5 * S), sx = f > 0 ? ft[0] - 1 : ft[0] - sw + 2;
      rect(sx - 1, ft[1] - Math.round(2 * S) - 1, sw + 2, Math.round(3 * S) + 2, OUT);
      rect(sx, ft[1] - Math.round(2 * S), sw, Math.round(2 * S) + 1, C(look.shoe));
    }
    function arm(s, e, h, shade) {
      line(s, e, wa + 2, OUT); line(e, h, wa + 2, OUT);
    }
    function armFill(s, e, h, shade) {
      var up = look.sleeve ? look.shirt : look.skin;
      line(s, e, wa, C(shade ? (look.sleeve ? look.shirtS : look.skinS) : up));
      line(e, h, wa, C(shade ? look.skinS : look.skin));
      var fs = Math.round(3 * S);
      rect(h[0] - (fs >> 1) - 1, h[1] - (fs >> 1) - 1, fs + 2, fs + 2, OUT);
      rect(h[0] - (fs >> 1), h[1] - (fs >> 1), fs, fs, C(look.fist));
    }
    // 달빛(오른쪽 위)에서 오는 밝은 선: 입체감
    function hl(a, b, col, p) { if (!fl) line([a[0] + 1, a[1] - 1], [b[0] + 1, b[1] - 1], 1, lite(col, p || 0.32)); }
    // 뒤쪽 다리, 뒤쪽 팔
    leg(J.hip, J.kb, J.fb); legFill(J.hip, J.kb, J.fb, true);
    arm(J.sh, J.eb, J.hb); armFill(J.sh, J.eb, J.hb, true);
    // 몸통
    line(J.hip, J.sh, wt + 2, OUT);
    line(J.hip, J.sh, wt, C(look.shirtS));
    var off = [f > 0 ? 1 : -1, 0], tw2 = Math.max(2, wt - 3);
    line([J.hip[0] + off[0], J.hip[1]], [J.sh[0] + off[0], J.sh[1]], tw2, C(look.shirt));
    if (look.vest) line([J.hip[0] + off[0], J.hip[1] - 2], [J.sh[0] + off[0], J.sh[1] + 1], 2, C(look.vest));
    line([J.hip[0] - 1, J.hip[1] + 1], [J.hip[0] + 1, J.hip[1] + 1], Math.round(wt * 0.9), C(look.belt));
    // 앞쪽 다리
    leg(J.hip, J.kf, J.ff); legFill(J.hip, J.kf, J.ff, false);
    hl(J.hip, J.kf, look.pants); hl(J.kf, J.ff, look.pants);
    hl([J.hip[0], J.hip[1] + 1], [J.sh[0], J.sh[1]], look.shirt, 0.3);
    // 머리
    var hx = J.head[0], hy = J.head[1], r = Math.round(look.hr * S);
    var st = look.hairStyle;
    if (o.tail) {
      var sway = Math.sin(o.t * 0.25) * 1.5;
      line([hx - f * (r - 1), hy - 1], [Math.round(hx - f * (r + 6 * S)), Math.round(hy + 1 + sway + (o.vyl || 0))], 2, OUT);
      line([hx - f * (r - 1), hy - 1], [Math.round(hx - f * (r + 5 * S)), Math.round(hy + 1 + sway + (o.vyl || 0))], 1, C(look.band));
    }
    if (st === "ponytail") {
      var sw2 = Math.sin(o.t * 0.2) * 2;
      line([hx - f * r, hy - 2], [Math.round(hx - f * (r + 5)), Math.round(hy + 3 + sw2)], 3, OUT);
      line([hx - f * r, hy - 2], [Math.round(hx - f * (r + 5)), Math.round(hy + 3 + sw2)], 2, C(look.hair));
    }
    disc(hx, hy, r + 1, OUT);
    disc(hx, hy, r, C(look.skin));
    if (st === "spiky" || st === "ponytail" || st === "mohawk") {
      // 윗머리
      ctx.fillStyle = C(look.hair);
      for (var yy = -r; yy <= -1; yy++) {
        var hw = Math.round(Math.sqrt(Math.max(0, r * r + r * 0.6 - yy * yy)));
        var xs = st === "mohawk" ? hx - f * 1 - 1 : hx - hw;
        var ww = st === "mohawk" ? 3 : hw * 2 + 1;
        if (st !== "mohawk" && f > 0) { xs = hx - hw; ww = hw * 2 - 0; }
        if (st !== "mohawk" && f < 0) { xs = hx - hw + 1; ww = hw * 2 - 0; }
        ctx.fillRect(xs, hy + yy - (yy === -r ? 0 : 0), ww, 1);
      }
      if (st === "spiky") {
        for (var i = -1; i <= 1; i++) {
          rect(hx + i * 2 - f * 1 - 0, hy - r - 2 - (i === 0 ? 1 : 0), 1, 2 + (i === 0 ? 1 : 0), OUT);
          rect(hx + i * 2 - f * 1 + (f > 0 ? 0 : 0), hy - r - 1 - (i === 0 ? 1 : 0), 1, 2, C(look.hair));
        }
      } else if (st === "mohawk") {
        line([hx - f * 3, hy - r], [hx + f * 1, hy - r - 4], 4, OUT);
        line([hx - f * 3, hy - r], [hx + f * 1, hy - r - 4], 2, C(look.hair));
      }
    } else if (st === "cap") {
      rect(hx - r, hy - r - 1, r * 2 + 1, 4, OUT);
      rect(hx - r + 1, hy - r, r * 2 - 1, 3, C(look.hair));
      rect(f > 0 ? hx : hx - r - 3, hy - 1, r + 3, 2, OUT);
      rect(f > 0 ? hx + 1 : hx - r - 2, hy - 1, r + 1, 1, C(look.hair));
    } else if (st === "boss") {
      rect(hx - r, hy - r, r * 2 + 1, 2, C(look.hair));
      rect(hx - r - 1, hy + 1, 3, 4, C(look.hair));
      rect(hx - r + 1, hy + r - 3, r * 2 - 1, 3, C(look.hair));
    }
    if (look.band && !o.tail) { rect(hx - r, hy - 2, r * 2 + 1, 2, C(look.band)); }
    if (o.tail) rect(hx - r, hy - 2, r * 2 + 1, 2, C(look.band));
    if (look.shades) {
      rect(hx + (f > 0 ? 0 : -r) , hy - 1, r + 1, 3, OUT);
    } else {
      var ex = f > 0 ? hx + Math.round(r * 0.5) : hx - Math.round(r * 0.5) - 1;
      if (o.hurt) { rect(ex - 1, hy, 3, 1, OUT); } else rect(ex, hy - 1, Math.max(1, Math.round(S * 0.8)), 2, OUT);
    }
    // 앞쪽 팔
    arm(J.sh, J.ef, J.hf); armFill(J.sh, J.ef, J.hf, false);
    hl(J.sh, J.ef, look.sleeve ? look.shirt : look.skin, 0.38); hl(J.ef, J.hf, look.skin, 0.4);
    if (look.weapon === "pipe") {
      var dx = J.hf[0] - J.sh[0], dy = J.hf[1] - J.sh[1], d = Math.hypot(dx, dy) || 1;
      var ux = dx / d, uy = dy / d;
      var a = [Math.round(J.hf[0] - ux * 3), Math.round(J.hf[1] - uy * 3)], b = [Math.round(J.hf[0] + ux * 15), Math.round(J.hf[1] + uy * 15)];
      line(a, b, 4, OUT); line(a, b, 2, C("#aab3c4"));
      line(a, [Math.round(a[0] + ux * 4), Math.round(a[1] + uy * 4)], 2, C("#6b4a2e"));
    }
  }

  /* ---------- 캐릭터 겉모습 ---------- */
  var looks = {
    hero: { S: 1, hr: 4, tw: 7, aw: 3, lw: 4, skin: "#f1b98a", skinS: "#c98a63", hair: "#1b1620", hairStyle: "spiky", shirt: "#f4f1ea", shirtS: "#bdb7ab", pants: "#2c4a8a", pantsS: "#1f3366", shoe: "#8a5530", fist: "#d63a3a", belt: "#1a1a24", band: "#e0323c" },
    thug: { S: 1, hr: 4, tw: 7, aw: 3, lw: 4, sleeve: true, skin: "#e3a77c", skinS: "#b97d57", hair: "#46e08a", hairStyle: "mohawk", shirt: "#8a45c4", shirtS: "#5f2e8c", pants: "#3b3b4f", pantsS: "#2b2b3b", shoe: "#e8e8e8", fist: "#e3a77c", belt: "#222" },
    pipe: { S: 1.12, hr: 4, tw: 8, aw: 3, lw: 4, skin: "#c98f68", skinS: "#9c6a49", hair: "#4a3326", hairStyle: "cap", shirt: "#8d96a8", shirtS: "#5f6779", pants: "#4a3d2c", pantsS: "#352b1e", shoe: "#2a2a2a", fist: "#c98f68", belt: "#222", weapon: "pipe" },
    kicker: { S: 0.97, hr: 4, tw: 6, aw: 3, lw: 4, sleeve: true, skin: "#f0c4a0", skinS: "#c69573", hair: "#f2d36a", hairStyle: "ponytail", shirt: "#27b5c9", shirtS: "#1b8798", pants: "#27b5c9", pantsS: "#1b8798", shoe: "#ff7a2f", fist: "#f0c4a0", belt: "#fff" },
    boss: { S: 1.55, hr: 4, tw: 8, aw: 3, lw: 4, skin: "#b9805c", skinS: "#8d5c3f", hair: "#1c1410", hairStyle: "boss", shirt: "#6b3a2a", shirtS: "#4a2519", vest: "#2a2018", pants: "#2f2a38", pantsS: "#211d28", shoe: "#161616", fist: "#8d5c3f", belt: "#d9b13a", shades: true }
  };

  /* ---------- 배경 ---------- */
  function lerpc(a, b, t) {
    var pa = [parseInt(a.substr(1, 2), 16), parseInt(a.substr(3, 2), 16), parseInt(a.substr(5, 2), 16)];
    var pb = [parseInt(b.substr(1, 2), 16), parseInt(b.substr(3, 2), 16), parseInt(b.substr(5, 2), 16)];
    return "rgb(" + Math.round(pa[0] + (pb[0] - pa[0]) * t) + "," + Math.round(pa[1] + (pb[1] - pa[1]) * t) + "," + Math.round(pa[2] + (pb[2] - pa[2]) * t) + ")";
  }
  var signs = [], fogC = null, rain = null;
  function makeBackground(stageW) {
    var layers = [];
    var prev = ctx;
    // 하늘
    var sky = mk(W, 130); ctx = sky.getContext("2d");
    var bands = 22;
    for (var i = 0; i < bands; i++) {
      var t = i / (bands - 1);
      var c = t < 0.6 ? lerpc("#0a0e2a", "#34285e", t / 0.6) : lerpc("#34285e", "#9a5585", (t - 0.6) / 0.4);
      rect(0, Math.floor(i * 130 / bands), W, Math.ceil(130 / bands) + 1, c);
    }
    var r = rng(7);
    for (i = 0; i < 70; i++) rect(Math.floor(r() * W), Math.floor(r() * 70), 1, 1, r() < 0.2 ? "#ffd9a8" : "#cfd6ff");
    ctx.globalAlpha = 0.12; disc(300, 38, 24, "#f4efd9"); ctx.globalAlpha = 0.18; disc(300, 38, 19, "#f4efd9"); ctx.globalAlpha = 1;
    disc(300, 38, 14, "#f6f0d8"); disc(296, 34, 3, "#ded6b6"); disc(305, 43, 2, "#ded6b6"); disc(303, 31, 2, "#e6dfc3");
    layers.push({ c: sky, k: 0, y: 0 });
    // 먼 도시
    function skyline(kk, base, minH, maxH, minW, maxW, col, edge, winCol, seed, winP) {
      var w = Math.ceil(W + (stageW - W) * kk) + 4, cv = mk(w, 130); ctx = cv.getContext("2d");
      var rr = rng(seed), x = -4;
      while (x < w) {
        var bw = Math.floor(minW + rr() * (maxW - minW)), bh = Math.floor(minH + rr() * (maxH - minH));
        rect(x, base - bh, bw, bh + 6, col);
        rect(x, base - bh, bw, 1, edge);
        if (rr() < 0.3) { rect(x + (bw >> 1), base - bh - 6, 1, 6, col); rect(x + (bw >> 1), base - bh - 6, 1, 1, "#ff4f4f"); }
        if (rr() < 0.25) rect(x + 2, base - bh - 3, 5, 3, col);
        for (var wy = base - bh + 4; wy < base - 4; wy += 5) for (var wx = x + 3; wx < x + bw - 3; wx += 4) {
          if (rr() < winP) rect(wx, wy, 2, 2, winCol);
        }
        if (rr() < 0.18 && bw > 14) { rect(x + 3, base - bh + 8 + Math.floor(rr() * 10), 2, 8, rr() < 0.5 ? "#ff4f9a" : "#38e1ff"); }
        x += bw + Math.floor(rr() * 3);
      }
      layers.push({ c: cv, k: kk, y: 0 });
    }
    skyline(0.12, 118, 24, 70, 14, 30, "#1b1a40", "#2c2a5c", "#463f78", 11, 0.12);
    skyline(0.35, 128, 40, 92, 22, 46, "#232150", "#35336e", "#f0c05a", 23, 0.2);
    // 골목 벽 + 바닥 (카메라와 같은 속도)
    var gw = stageW, g = mk(gw, H); ctx = g.getContext("2d"); r = rng(99);
    rect(0, 70, gw, 50, "#3b2c3f");
    for (var yy = 70; yy < 120; yy += 5) {
      rect(0, yy, gw, 1, "#2b202f");
      for (var xx = ((yy / 5) % 2) * 6; xx < gw; xx += 12) rect(xx, yy, 1, 5, "#2b202f");
    }
    for (i = 0; i < 260; i++) rect(Math.floor(r() * gw), 70 + Math.floor(r() * 50), 3 + Math.floor(r() * 4), 1, r() < 0.5 ? "#4a384d" : "#33263a");
    rect(0, 66, gw, 5, "#54415a"); rect(0, 66, gw, 1, "#7a6485"); rect(0, 71, gw, 2, "#241a28");
    // 벽 장식: 문, 창문, 포스터, 낙서, 파이프
    for (var bx = 30; bx < gw - 60; bx += 90 + Math.floor(r() * 70)) {
      var kind = Math.floor(r() * 4);
      if (kind === 0) { // 문
        rect(bx - 1, 82, 26, 38, "#14101c"); rect(bx, 83, 24, 37, "#4f3a2c"); rect(bx + 3, 87, 8, 14, "#3a2a20"); rect(bx + 13, 87, 8, 14, "#3a2a20"); rect(bx + 19, 104, 2, 2, "#e8c35a");
        rect(bx - 2, 78, 28, 3, "#2a2030"); rect(bx + 8, 74, 8, 4, "#ffcf5a"); ctx.globalAlpha = 0.16; rect(bx - 6, 78, 36, 40, "#ffcf5a"); ctx.globalAlpha = 1;
      } else if (kind === 1) { // 철창 창문
        rect(bx - 1, 84, 24, 22, "#14101c"); rect(bx, 85, 22, 20, "#0e1230");
        rect(bx + 3, 90, 5, 4, "#f3c75a"); rect(bx + 12, 96, 4, 3, "#f3c75a");
        for (var q = 0; q < 5; q++) rect(bx + 2 + q * 5, 85, 1, 20, "#6c6a7a");
        rect(bx - 2, 105, 26, 2, "#54415a");
      } else if (kind === 2) { // 포스터 모음
        var cols = ["#e8d27a", "#ff6a8a", "#6ad4ff", "#f0f0f0"];
        for (q = 0; q < 3; q++) { var pc = cols[Math.floor(r() * 4)]; rect(bx + q * 11, 86 + (q % 2) * 5, 9, 13, OUT); rect(bx + q * 11 + 1, 87 + (q % 2) * 5, 7, 11, pc); rect(bx + q * 11 + 2, 90 + (q % 2) * 5, 5, 2, "#14101c"); rect(bx + q * 11 + 2, 94 + (q % 2) * 5, 3, 1, "#14101c"); }
      } else { // 낙서
        var gc = ["#ff4f9a", "#38e1ff", "#9aff5a"][Math.floor(r() * 3)], gx = bx, gy = 96;
        for (q = 0; q < 26; q++) { var nx = gx + (r() < 0.5 ? 2 : 1), ny = gy + Math.floor(r() * 7) - 3; line([gx, gy], [nx, Math.max(80, Math.min(112, ny))], 2, gc); gx = nx; gy = Math.max(80, Math.min(112, ny)); }
      }
    }
    signs = []; var ncol = ["#ff3d8b", "#3fe0ff", "#ffc23a", "#5cf2bd"];
    for (bx = 118, q = 0; bx < gw - 40; bx += 176 + Math.floor(r() * 60), q++) {
      var sc = ncol[q % 4], sw = 9, sh = 30 + Math.floor(r() * 8), sy = 76;
      rect(bx - 1, sy - 1, sw + 2, sh + 2, OUT); rect(bx, sy, sw, sh, "#1a1424"); rect(bx + 3, sy - 6, 1, 6, "#4a4a62");
      var blocks = [];
      for (var bi = 0; bi < 4; bi++) { var by = sy + 3 + bi * 7; blocks.push([bx + 2, by, 5 + Math.floor(r() * 3), 4]); rect(bx + 2, by, blocks[bi][2], 4, lite(sc, 0.0)); }
      signs.push({ x: bx, y: sy, w: sw, h: sh, col: sc, blocks: blocks });
    }
    for (bx = 60; bx < gw; bx += 170 + Math.floor(r() * 80)) { rect(bx, 72, 3, 46, "#5a5a6e"); rect(bx, 72, 1, 46, "#7c7c92"); rect(bx - 1, 100, 5, 2, "#3e3e50"); }
    // 바닥
    rect(0, 120, gw, H - 120, "#2b2c3d");
    rect(0, 118, gw, 8, "#4b4a62"); rect(0, 118, gw, 1, "#6f6e8c"); rect(0, 126, gw, 1, "#1c1c28");
    for (yy = 127; yy < H; yy += 13) {
      rect(0, yy, gw, 1, yy < 150 ? "#252635" : "#232433");
      var sp = 34 + (yy - 127) * 0.8;
      for (xx = ((yy / 13 | 0) % 2) * sp / 2; xx < gw; xx += sp) rect(Math.floor(xx), yy, 1, 13, "#252635");
    }
    for (i = 0; i < 420; i++) rect(Math.floor(r() * gw), 127 + Math.floor(r() * 89), 1 + Math.floor(r() * 3), 1, r() < 0.5 ? "#34354a" : "#20212e");
    for (xx = 20; xx < gw; xx += 54) rect(xx, 176, 26, 2, "#8a7a3a");
    // 물웅덩이 + 네온 반사
    for (i = 0; i < 9; i++) {
      var px = Math.floor(r() * gw), py = 150 + Math.floor(r() * 58), pw = 20 + Math.floor(r() * 30);
      ctx.globalAlpha = 0.55; rect(px, py, pw, 4, "#3b4b86"); rect(px + 3, py + 4, pw - 6, 2, "#3b4b86");
      ctx.globalAlpha = 0.7; rect(px + 4, py + 1, 6, 1, r() < 0.5 ? "#ff6aa8" : "#58e6ff"); ctx.globalAlpha = 1;
    }
    // 가로등
    for (bx = 150; bx < gw - 50; bx += 340) {
      ctx.globalAlpha = 0.035; for (q = 0; q < 3; q++) for (yy = 62; yy < 128; yy++) { var cw = 3 + (yy - 62) * (0.34 + q * 0.13); rect(bx + 17 - cw, yy, Math.round(cw * 2), 1, "#ffd88a"); }
      ctx.globalAlpha = 0.05; for (q = 0; q < 8; q++) ell(bx + 14, 130, 46 - q * 5, 12 - q * 1.2, "#ffd88a"); ctx.globalAlpha = 1;
      rect(bx, 58, 4, 64, OUT); rect(bx + 1, 58, 2, 64, "#3b3b50"); rect(bx, 118, 8, 6, "#2a2a3a");
      rect(bx - 2, 54, 22, 5, OUT); rect(bx - 1, 55, 20, 3, "#4a4a62"); rect(bx + 12, 59, 8, 3, "#fff1b8");
      ctx.globalAlpha = 0.18; disc(bx + 16, 66, 9, "#ffd88a"); ctx.globalAlpha = 0.12; disc(bx + 16, 66, 14, "#ffd88a"); ctx.globalAlpha = 1;
    }
    // 소품: 쓰레기통, 상자, 드럼통
    for (bx = 90; bx < gw - 40; bx += 120 + Math.floor(r() * 140)) {
      var pk = Math.floor(r() * 3);
      if (pk === 0) { rect(bx - 1, 102, 34, 20, OUT); rect(bx, 104, 32, 17, "#2f6a58"); rect(bx, 104, 32, 3, "#3d8a72"); rect(bx - 1, 100, 34, 4, "#24503f"); rect(bx + 3, 111, 26, 1, "#245443"); rect(bx + 2, 118, 4, 4, "#14101c"); rect(bx + 26, 118, 4, 4, "#14101c"); }
      else if (pk === 1) { rect(bx - 1, 104, 22, 18, OUT); rect(bx, 105, 20, 16, "#8a5e34"); rect(bx, 105, 20, 2, "#a77846"); rect(bx + 9, 105, 2, 16, "#6e4a28"); rect(bx + 20, 112, 18, 10, OUT); rect(bx + 21, 113, 16, 8, "#9c6c3c"); }
      else { rect(bx - 1, 104, 16, 18, OUT); rect(bx, 105, 14, 16, "#b24a3a"); rect(bx, 108, 14, 2, "#7d2f24"); rect(bx, 116, 14, 2, "#7d2f24"); rect(bx, 105, 14, 2, "#d36a52"); rect(bx + 15, 110, 12, 12, OUT); rect(bx + 16, 111, 10, 10, "#3a3a46"); }
    }
    layers.push({ c: g, k: 1, y: 0 });
    ctx = prev;
    return layers;
  }
  function drawBackground(layers, cam) {
    for (var i = 0; i < layers.length; i++) {
      var L = layers[i];
      ctx.drawImage(L.c, Math.round(-cam * L.k), L.y);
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
      if (sx < -20 || sx > W + 20) continue;
      var drop = ((Math.floor(t / (20 + i * 9)) + i) % 11 === 0) && (t % 6 < 3);
      var f = drop ? 0.35 : 0.85 + 0.15 * Math.sin(t * 0.21 + i);
      ctx.globalAlpha = 0.11 * f; rect(sx - 8, s.y - 6, s.w + 16, s.h + 12, s.col);
      ctx.globalAlpha = 0.16 * f; rect(sx - 4, s.y - 3, s.w + 8, s.h + 6, s.col);
      ctx.globalAlpha = 0.9 * f;
      for (var k = 0; k < s.blocks.length; k++) { var b = s.blocks[k]; rect(b[0] - s.x + sx, b[1], b[2], b[3], lite(s.col, 0.35)); }
      ctx.globalAlpha = 0.07 * f; ell(sx + s.w / 2, 132, 20, 5, s.col); // 바닥에 비친 빛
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
  B.gfx = { drawNeon: drawNeon, drawFog: drawFog, drawRain: drawRain, lite: lite, ell: ell, W: W, H: H, OUT: OUT, setCtx: setCtx, rect: rect, line: line, disc: disc, solve: solve, drawChar: drawChar, shadow: shadow, looks: looks, makeBackground: makeBackground, drawBackground: drawBackground, drawChicken: drawChicken, rng: rng, mk: mk };
})(window.B = window.B || {});

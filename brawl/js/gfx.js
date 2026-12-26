/* 잠룡전설 - 그리기 도구: 도트 캐릭터(뼈대), 배경, 아이템 */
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
  var signs = [], fogC = null, rain = null, ARTS = {}, ART = {}, SET = null;
  /* 무대 배경 세트: 하늘 / 먼 풍경(가로로 이어짐) / 가운데 건물·더미(좌우 뒤집어 이음) / 바닥. 장(章)마다 하나씩 골라 써요. */
  var ART_SETS = {
    alley: { sky: "art/sky.png", skyline: "art/skyline.png", facade: "art/facade.png", ground: "art/ground.png", info: "art/facade.json", skyY: -76, skyK: 0.11, farY: 20, farK: 0.26, midH: 90, midBottom: 118, groundFlip: false, mood: "alley" },
    office: { sky: "art/office-wall.png", skyline: "art/office-wall.png", facade: "art/office-wall.png", ground: "art/office-ground.png", info: "art/office.json", wallBottom: 121, wallK: 0.62, mood: "office" },   // 3장 회사 건물: PixelLab 밤 로비 벽 + 코드로 그린 대리석 바닥
    yard: { sky: "art/yard-sky.png", skyline: "art/yard-far.png", facade: "art/yard-mid.png", ground: "art/yard-ground.png", info: "art/yard-mid.json", skyY: -50, skyK: 0.08, farY: 10, farK: 0.22, midH: 96, midBottom: 121, groundFlip: true, mood: "yard" }
  };
  function loadArt(set, done) {
    var def = ART_SETS[set] || ART_SETS.alley, left = 0, finished = false, k, A = ARTS[set] = {};
    SET = def;
    function fin() { if (!finished && left <= 0) { finished = true; ART = A; done(); } }
    function jget(url, cb) { try { var x = new XMLHttpRequest(); x.open("GET", url); x.onload = function () { try { cb(JSON.parse(x.responseText)); } catch (e) { cb(null); } }; x.onerror = function () { cb(null); }; x.send(); } catch (e) { cb(null); } }
    ["sky", "skyline", "facade", "ground"].forEach(function (key) {
      left++; var im = new Image();
      im.onload = function () { A[key] = im; left--; fin(); };
      im.onerror = function () { left--; fin(); };
      im.src = def[key] + "?v=8";
    });
    left++; jget(def.info + "?v=8", function (d) { A.facadeInfo = d; left--; fin(); });
  }
  var GND_Y = 118;
  function tileTo(dst, img, y, flipAlt) {
    var x = 0, n = 0, c = dst.getContext("2d");
    while (x < dst.width) {
      if (flipAlt && (n & 1)) { c.save(); c.translate(x + img.width, y); c.scale(-1, 1); c.drawImage(img, 0, 0); c.restore(); }
      else c.drawImage(img, x, y);
      x += img.width; n++;
    }
  }
  function makeBackground(stageW) {
    var layers = [], prev = ctx, i, cv, D = SET || ART_SETS.alley;
    if (D.mood === "office") {
      // 3장: 로비 벽(조금 느리게 흐르는 시차) + 같은 속도로 흐르는 대리석 바닥. 벽 아래끝이 바닥 시작선에 닿게 놓아요.
      if (ART.skyline) { cv = mk(ART.skyline.width, ART.skyline.height); cv.getContext("2d").drawImage(ART.skyline, 0, 0); layers.push({ c: cv, k: D.wallK, y: D.wallBottom - ART.skyline.height, wrap: true }); }
      var og = mk(stageW, 216 - GND_Y + 4);
      if (ART.ground) tileTo(og, ART.ground, 0, false); else { ctx = og.getContext("2d"); ctx.fillStyle = "#1c2630"; ctx.fillRect(0, 0, stageW, 216); }
      layers.push({ c: og, k: 1, y: GND_Y });
      signs = [];
      return layers;
    }
    // 하늘 + 느린 시차
    cv = mk(1024, 216); ctx = cv.getContext("2d");
    if (ART.sky) { ctx.drawImage(ART.sky, 0, 0); ctx.save(); ctx.translate(ART.sky.width * 2, 0); ctx.scale(-1, 1); ctx.drawImage(ART.sky, 0, 0); ctx.restore(); }
    else { ctx.fillStyle = "#2a1650"; ctx.fillRect(0, 0, 1024, 216); }
    layers.push({ c: cv, k: D.skyK, y: D.skyY, wrap: true });
    // 먼 풍경
    if (ART.skyline) { cv = mk(ART.skyline.width, ART.skyline.height); cv.getContext("2d").drawImage(ART.skyline, 0, 0); layers.push({ c: cv, k: D.farK, y: D.farY, wrap: true }); }
    // 가운데 층 (바닥과 같은 속도)
    var fac = mk(stageW, D.midH);
    if (ART.facade) tileTo(fac, ART.facade, D.midH - ART.facade.height, true);
    var midY = D.midBottom - D.midH;
    layers.push({ c: fac, k: 1, y: midY });
    // 바닥
    var gr = mk(stageW, 216 - GND_Y + 4);
    if (ART.ground) tileTo(gr, ART.ground, 0, D.groundFlip); else { ctx = gr.getContext("2d"); ctx.fillStyle = "#1c1c28"; ctx.fillRect(0, 0, stageW, 216); }
    layers.push({ c: gr, k: 1, y: GND_Y });
    // 불빛(네온·램프) 위치: 가운데 층 타일 반복에 맞춰 월드 좌표로
    signs = [];
    var fi = ART.facadeInfo;
    if (fi && ART.facade) {
      var fw = ART.facade.width, rep = Math.ceil(stageW / fw);
      for (var n = 0; n < rep; n++) for (i = 0; i < fi.glow.length; i++) {
        var g = fi.glow[i], gx = (n & 1) ? fw - 1 - g[0] : g[0];
        signs.push({ x: n * fw + gx, y: midY + (D.midH - ART.facade.height) + g[1], col: g[2] });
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
  var HEAL = new Image(); HEAL.src = "assets/item-heal.png?v=12";  // PixelLab 회복 아이템(닭다리)
  function drawChicken(x, y, t) {
    var bob = Math.round(Math.sin(t * 0.1) * 1.5);
    shadow(x, y, 0, 0.8);
    if (HEAL.complete && HEAL.naturalWidth) {
      var w = 26, h = Math.round(HEAL.naturalHeight * w / HEAL.naturalWidth), was = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false; ctx.drawImage(HEAL, Math.round(x - w / 2), Math.round(y - h - 2 + bob), w, h); ctx.imageSmoothingEnabled = was;
    }
    ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 0.2); rect(x - 15, y - 22 + bob, 1, 3, "#fff"); rect(x - 16, y - 21 + bob, 3, 1, "#fff"); ctx.globalAlpha = 1;
  }
  function isAlley() { return !!(SET && SET.mood === "alley"); }
  function isOffice() { return !!(SET && SET.mood === "office"); }
  function drawNeon(cam, t) {
    var alley = isAlley(), g0 = alley ? 2.1 : 1;
    for (var i = 0; i < signs.length; i++) {
      var s = signs[i], sx = s.x - cam;
      if (sx < -14 || sx > W + 14) continue;
      var grp = (s.x / 40) | 0;
      var drop = ((Math.floor(t / (24 + (grp % 5) * 7)) + grp) % 13 === 0) && (t % 6 < 3);
      var f = drop ? 0.3 : 0.8 + 0.2 * Math.sin(t * 0.17 + grp);
      ctx.globalAlpha = 0.10 * f * g0; rect(sx - 6, s.y - 5, 12, 10, s.col);
      ctx.globalAlpha = 0.16 * f * g0; rect(sx - 3, s.y - 3, 6, 6, s.col);
      ctx.globalAlpha = 0.06 * f * g0; ell(sx, GND_Y + 12 + (s.y - 60) * 0.2, 12, 3, s.col);
      if (alley) {   // 젖은 바닥에 길게 번지는 네온 반사
        var ry = GND_Y + 16 + (s.y - 60) * 0.55;
        for (var k = 0; k < 5; k++) {
          var wob = Math.round(Math.sin(t * 0.09 + k * 1.7 + s.x) * 1.5);
          ctx.globalAlpha = (0.16 - k * 0.026) * f;
          rect(sx - 2 + wob, ry + k * 7, 5, 4, s.col);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  var fogA = null;
  function drawFog(cam, t) {
    if (isOffice()) return;          // 3장 실내: 안개 없음
    if (isAlley()) return drawSteam(cam, t);
    if (!fogC) {
      fogC = mk(768, 44); var pc = ctx; ctx = fogC.getContext("2d"); var rr = rng(5);
      for (var i = 0; i < 46; i++) { ctx.globalAlpha = 0.07; ell(rr() * 768, 14 + rr() * 22, 30 + rr() * 50, 5 + rr() * 8, "#c9b8f0"); }
      ctx.globalAlpha = 1; ctx = pc;
    }
    var ox = -((cam * 1.15 + t * 0.18) % 768);
    ctx.globalAlpha = 0.5; ctx.drawImage(fogC, Math.round(ox), 104); ctx.drawImage(fogC, Math.round(ox + 768), 104); ctx.globalAlpha = 1;
  }
  function drawSteam(cam, t) {
    if (!fogA) {
      fogA = mk(768, 60); var pc = ctx; ctx = fogA.getContext("2d"); var rr = rng(9);
      for (var i = 0; i < 40; i++) {
        var col = i % 3 === 0 ? "#ff9ad8" : i % 3 === 1 ? "#ffc27a" : "#9ad8ff";
        ctx.globalAlpha = 0.06; ell(rr() * 768, 20 + rr() * 30, 34 + rr() * 60, 6 + rr() * 9, col);
      }
      ctx.globalAlpha = 1; ctx = pc;
    }
    var ox = -((cam * 1.1 - t * 0.22) % 768);
    ctx.globalAlpha = 0.55; ctx.drawImage(fogA, Math.round(ox), 92); ctx.drawImage(fogA, Math.round(ox + 768), 92);
    var ox2 = -((cam * 0.8 + t * 0.12) % 768);
    ctx.globalAlpha = 0.35; ctx.drawImage(fogA, Math.round(ox2), 124); ctx.drawImage(fogA, Math.round(ox2 + 768), 124);
    ctx.globalAlpha = 1;
  }
  var gradeC = null;
  function drawGrade() {   // 2장: 노을빛 자홍·청록 색감 + 가로등 불빛
    if (!isAlley()) return;
    if (!gradeC) {
      gradeC = mk(W, H); var pc = ctx; ctx = gradeC.getContext("2d");
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "rgba(255, 70, 150, 0.16)"); g.addColorStop(0.45, "rgba(150, 40, 140, 0.08)"); g.addColorStop(1, "rgba(20, 60, 140, 0.14)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx = pc;
    }
    ctx.globalAlpha = 1; ctx.drawImage(gradeC, 0, 0);
  }
  function drawRain(t) {
    if (isOffice()) return;          // 3장 실내: 비 없음
    if (!rain) { var rr = rng(21); rain = []; for (var i = 0; i < 70; i++) rain.push({ x: rr() * (W + 40), y: rr() * H, v: 4 + rr() * 3 }); }
    var alley = isAlley();
    ctx.fillStyle = alley ? "#e0c8ff" : "#b4c2ff";
    for (var i = 0; i < rain.length; i++) {
      if (alley && i % 3) continue;   // 2장은 가벼운 이슬비
      var d = rain[i]; d.y += d.v; d.x -= 1.4;
      if (d.y > H + 6) { d.y = -6; d.x = Math.random() * (W + 40); }
      ctx.globalAlpha = alley ? 0.16 : 0.26; ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, alley ? 3 : 4); if (!alley) ctx.fillRect(Math.round(d.x) + 1, Math.round(d.y) + 4, 1, 2);
    }
    ctx.globalAlpha = 1;
  }
  B.gfx = { loadArt: loadArt, drawNeon: drawNeon, drawFog: drawFog, drawGrade: drawGrade, drawRain: drawRain, lite: lite, ell: ell, W: W, H: H, OUT: OUT, setCtx: setCtx, rect: rect, line: line, disc: disc, solve: solve, drawChar: drawChar, shadow: shadow, looks: looks, makeBackground: makeBackground, drawBackground: drawBackground, drawChicken: drawChicken, rng: rng, mk: mk };
})(window.B = window.B || {});

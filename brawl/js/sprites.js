/* 잠룡전설 - PixelLab 스프라이트 렌더러
   assets/<캐릭터>.png = 가로 9칸(프레임) × 세로 동작 줄. 모두 동쪽(오른쪽)을 보는 그림이고, 왼쪽은 좌우 반전해서 그려요.
   엔진은 e.sp(그릴 때 필요한 값 한 묶음)만 만들고, 실제 그림은 B.spr.draw 가 그려요. 피격·구르기·쓰러짐은 같은 프레임을 기울이고 찌그러뜨리는 코드 트윈이에요. */
(function (B) {
  "use strict";
  var CW = 78, CH = 65, AX = 39, V = "?v=28";
  // 주인공 대기: 자세가 잡힌 3~5번 프레임만 천천히 왕복(발 들기 프레임은 걷는 것처럼 보여서 제외)
  var IDLE_LOOP = [3, 4, 5, 4];
  var ROWS = { hero: ["idle", "walk", "jab", "kick", "roll", "uppercut", "rkick"], thug: ["idle", "walk", "punch", "hit"], brute: ["idle", "walk", "punch", "hit"], boss: ["idle", "walk", "punch", "hit"] };
  ROWS.bulgom = ROWS.boss;                                              // 2장 보스 간부 불곰
  ROWS.secretary = ROWS.boss;                                           // 3장 보스 비서실장
  for (var tv = 2; tv <= 14; tv++) ROWS["thug" + tv] = ROWS.thug;      // 똘마니: thug(원본), thug2~5(PixelLab 신규), thug6~10(옷 색 바꾼 변형), thug11~14(2장 PixelLab 신규: 유도·레슬러)
  var FXF = { punch: "fx-punch", kick: "fx-kick", heavy: "fx-heavy", finisher: "fx-finisher", ko: "fx-ko", dust: "fx-dust" };
  var IMG = {}, FL = {}, TN = {}, FX = {}, ready = false;
  var WIND = [2, 3, 4, 5, 6];            // 공격 준비 프레임, 7 = 맞히는 순간, 8 = 거두기
  function mk(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function silhouette(img, col) {
    var c = mk(img.width, img.height), x = c.getContext("2d");
    x.drawImage(img, 0, 0); x.globalCompositeOperation = "source-atop"; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function recolor(img, fn) {
    try {
      var c = mk(img.width, img.height), x = c.getContext("2d"); x.drawImage(img, 0, 0);
      var d = x.getImageData(0, 0, c.width, c.height), p = d.data;
      for (var i = 0; i < p.length; i += 4) { var o = fn(p[i], p[i + 1], p[i + 2]); p[i] = o[0]; p[i + 1] = o[1]; p[i + 2] = o[2]; }
      x.putImageData(d, 0, 0); return c;
    } catch (e) { return img; }
  }
  function load(done) {
    var left = 0, finished = false;
    function fin() { if (!finished && left <= 0) { finished = true; ready = true; build(); done(); } }
    function get(store, key, file) { left++; var im = new Image(); im.onload = function () { store[key] = im; left--; fin(); }; im.onerror = function () { left--; fin(); }; im.src = "assets/" + file + ".png" + V; }
    var k; for (k in ROWS) get(IMG, k, k); for (k in FXF) get(FX, k, FXF[k]);
    left++; setTimeout(function () { left--; fin(); }, 0);
  }
  function build() {
    for (var k in IMG) FL[k] = silhouette(IMG[k], "#ffffff");
    if (FX.punch) FX.punchE = recolor(FX.punch, function (r, g, b) { return [Math.min(255, r), g * 0.38, b * 0.5 + r * 0.08]; });   // 적에게 맞는 쪽은 붉게
  }
  function tint(ch, col) { var key = ch + col; return TN[key] || (TN[key] = silhouette(IMG[ch], col)); }

  /* ---------- 자세 계산 ---------- */
  function limbAnim(h) { var l = h && h.limb || "fh"; return (l === "ff" || l === "bf") ? "kick" : "jab"; }
  function spin(mf, a, b, d) {          // 몸을 돌리는 기술: 가로 폭이 줄었다 늘었다
    if (mf < a || mf > b) return;
    d.sx = Math.max(0.22, Math.abs(Math.cos((mf - a) * 0.5)));
  }
  /* 기술 id 별 코드 트윈 (프레임은 그대로, 몸을 기울이고 띄워서 다른 기술처럼 보이게) */
  /* 어퍼컷(점프 어퍼컷 그림: 발이 땅에서 떠 있어서 코드로는 아주 조금만 띄움) / 올려차기 */
  function upT(e, d, f0, f1) { var m = e.mf; if (m >= 4 && m < f0 - 1) d.sy = 0.97; if (m >= f0 - 1 && m <= f1 + 3) { d.dy = -2; d.dx = 2; } }
  function rkT(e, d, f0, f1) { var m = e.mf; if (m >= f0 - 2 && m <= f1 + 3) d.dx = 1; }
  var TW = {
    PPPP: upT, UC: upT, KKK: rkT, PPK: rkT, RK: rkT,
    KKP: function (e, d, f0, f1) { var m = e.mf; if (m < f0) { d.rot = -22 * clamp(m / 12, 0, 1); d.dy = -6 * clamp(m / 12, 0, 1); } else if (m <= f1 + 8) { d.rot = 26; d.sy = 0.93; d.dx = 3; } },
    PKP: function (e, d, f0, f1) { spin(e.mf, 4, f1 + 4, d); },
    DP: function (e, d, f0, f1) { d.rot = 14; d.sx = 1.08; d.dx = 3; },
    JK: function (e, d, f0, f1) { d.rot = -22; d.dy = 2; },
    PPP: function (e, d, f0, f1) { var m = e.mf; if (m >= f0 - 5 && m <= f1 + 3) { d.rot = 8; d.dx = 2; } },
    KK: function (e, d, f0, f1) { if (e.mf >= f0 - 3 && e.mf <= f1 + 3) { d.rot = -6; } },
    PK: function (e, d, f0, f1) { if (e.mf >= f0 - 2 && e.mf <= f1 + 2) d.dy = -4; },
    bch: function (e, d, f0, f1) { d.rot = 12; d.sx = 1.06; d.dx = 3; },
    bs: function (e, d) { d.rot = -8; }
  };
  function compute(e) {
    var ch = e.spr || e.def.spr; if (!ch) return null;
    var rows = ROWS[ch], face = e.face, st = e.state, anim = "idle", fr = 0;
    var d = { ch: ch, face: face, x: 0, y: 0, rot: 0, sx: 1, sy: 1, dx: 0, dy: 0, py: -30, row: 0, col: 0 }, hero = e.type === "hero";
    if (st === "attack" && e.move && e.move.hits && e.move.hits.length) {
      var hs = e.move.hits, f0 = hs[0].f0, f1 = hs[hs.length - 1].f1, mf = e.mf, cur = hs[0], i;
      for (i = 0; i < hs.length; i++) if (hs[i].f0 <= mf) cur = hs[i];
      anim = hero ? limbAnim(cur) : "punch";
      if (mf < f0) fr = WIND[Math.min(WIND.length - 1, Math.floor(mf / Math.max(1, f0) * WIND.length))];
      else if (mf <= f1 + 1) fr = 7; else fr = 8;
      var sp0 = hero && e.move.spr;   // 기술이 쓰는 줄/프레임을 직접 지정: spr = { anim, frames: [[기술프레임, 그림프레임], ...] }
      if (sp0) { anim = sp0.anim; for (i = 0; i < sp0.frames.length; i++) if (mf >= sp0.frames[i][0] || i === 0) fr = sp0.frames[i][1]; }
      var tw = TW[e.mid]; if (tw) tw(e, d, f0, f1);
      if (e.move.tired && mf >= e.move.tired[0]) { anim = hero ? "idle" : "hit"; fr = hero ? 0 : 3; d.rot = 9 + Math.sin(mf * 0.5) * 2; d.sy = 0.96; d.sx = 1; d.dx = 0; }
      else if (e.jumped && !hero) { fr = Math.min(fr, 6); }
    } else if (st === "dash") { anim = "walk"; fr = [3, 7][(e.sf >> 2) & 1]; d.rot = 14; d.sx = 1.08; d.dx = 2; }
    else if (st === "roll") {
      var pr = clamp(e.sf / (B.hero.evade.len * 0.92), 0, 1), q = pr * pr * (3 - 2 * pr);
      if (hero) { anim = "roll"; fr = Math.min(8, 2 + Math.floor(q * 7)); }  // PixelLab 앞구르기 9프레임(0~1은 서 있는 자세라 2부터)
      else { anim = "walk"; fr = 2; d.rot = -360 * q; d.sy = 0.78 + 0.22 * Math.abs(Math.cos(q * Math.PI * 2)); d.sx = 0.92; d.dy = 7; d.py = -22; }
    } else if (st === "hurt") {
      if (hero) { anim = "idle"; fr = 4; d.rot = e.sf < 5 ? -13 : -7; d.dx = -2; d.sx = 0.97; }
      else { anim = "hit"; fr = e.sf < 3 ? 3 : e.sf < 8 ? 4 : e.sf < 13 ? 5 : e.sf < 18 ? 6 : 7; }
    } else if (st === "down") {
      anim = "idle"; fr = 0;
      if (!hero) { anim = "hit"; fr = 7; }
      if (e.ph === "air") { var rr = clamp(e.af * (e.launched ? 11 : 7), 0, 90); d.rot = -rr; d.dy = 16 * rr / 90; d.dx = -2; }
      else if (e.ph === "getup") { var g = clamp(e.sf / 24, 0, 1), ge = g * g * (3 - 2 * g); d.rot = -90 * (1 - ge); d.dy = 16 * (1 - ge); anim = "idle"; fr = 0; d.sy = 0.96 + 0.04 * ge; }
      else { d.rot = -90; d.dy = 16; }
    } else if (e.moving) { anim = "walk"; fr = Math.floor(e.walkPh) % 9; }
    else { anim = "idle"; fr = hero ? IDLE_LOOP[(Math.floor(e.t / 12) + e.id) % IDLE_LOOP.length] : (Math.floor(e.t / 9) + e.id * 3) % 9; }
    d.row = Math.max(0, rows.indexOf(anim)); d.col = fr;
    d.x = Math.round(e.x + d.dx * face); d.y = Math.round(e.y - e.z + d.dy);
    return d;
  }
  /* 제목 화면용: 동작 이름과 프레임을 직접 지정 */
  function make(ch, anim, fr, x, y, face, rot) {
    return { ch: ch, face: face, x: Math.round(x), y: Math.round(y), rot: rot || 0, sx: 1, sy: 1, dx: 0, dy: 0, py: -30, row: ROWS[ch].indexOf(anim), col: fr };
  }
  function draw(ctx, d, o) {
    o = o || {}; if (!d || !ready) return;
    var img = o.flash ? FL[d.ch] : o.tint ? tint(d.ch, o.tint) : IMG[d.ch]; if (!img) return;
    var s = o.scale || 1, q = o.sq;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.scale(d.face * s * (q ? q.sx : 1), s * (q ? q.sy : 1));
    // 캐릭터마다 시트 칸 크기가 달라요(보스 고해상도 시트). 칸 크기는 불러온 그림에서 계산하고, 회전 중심도 칸 높이에 맞춰 옮겨요.
    var rows = ROWS[d.ch] || ROWS.thug, cw = img.width / 9, ch = img.height / rows.length, ax = Math.round(cw / 2);
    var py = Math.round(d.py * ch / CH);
    ctx.translate(0, py);
    if (d.rot) ctx.rotate(d.rot * Math.PI / 180);
    ctx.scale(d.sx, d.sy);
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
    ctx.drawImage(img, d.col * cw, d.row * ch, cw, ch, -ax, -ch - py, cw, ch);
    ctx.restore();
  }
  B.spr = { load: load, compute: compute, make: make, draw: draw, fx: function (n) { return FX[n]; }, isReady: function () { return ready; }, CW: CW, CH: CH, AX: AX, H: 62 };
})(window.B = window.B || {});

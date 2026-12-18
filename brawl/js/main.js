/* 잠룡전설 - 그리기 루프, 화면 크기, 입력 연결 */
(function (B) {
  "use strict";
  var gfx = B.gfx, G = B.G, core = B.core, input = B.input, sfx = B.sfx, ui = B.ui, M = B.M;
  var W = 384, H = 216, STEP = 1000 / 60;
  var lastPlaying = null, lastPaused = null, lastStory = null, canvas, ctx, stage, layers, vign, u = 2, lastT = 0, acc = 0, params = {};
  location.search.replace(/[?&]([^=&]+)=([^&]*)/g, function (_, k, v) { params[k] = v; });

  function resize() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var s = Math.min(vw / W, vh / H), w = Math.floor(W * s), h = Math.floor(H * s);
    stage.style.width = w + "px"; stage.style.height = h + "px";
    stage.style.setProperty("--u", (w / W) + "px");
    u = w / W; core.setU(u);
    var portrait = vh > vw;
    document.documentElement.classList.toggle("portrait", portrait);
    if (portrait && G.mode === "play") pause();
  }
  function setMode(m) { G.mode = m; }
  function pause() {
    if (G.mode !== "play") return;
    setMode("pause"); ui.show("pause"); input.clear();
  }
  function resume() { if (G.mode === "pause") { setMode("play"); ui.hideAll(); } }
  function toTitle() { setMode("title"); ui.show("title"); }
  function start() {
    sfx.unlock(); sfx.play("start");
    core.newGame(params.wave ? +params.wave : 0, B.STAGE.id);
    var c = B.STAGE.chapter;
    if (c && c.intro && c.intro.length && params.nostory !== "1" && !(+params.wave > 0))
      core.beginStory(c.intro, function () { G.mode = "play"; input.clear(); }, { boss: true });
  }

  /* ---- 그리기 ---- */
  function drawEnt(e) {
    if (e.hidden || (!e.sp && !e.J)) return;
    gfx.shadow(e.x, e.y, e.z, e.def.spr ? 1.15 : e.look.S);
    if (e.state === "down" && e.ph === "lie" && e.dying && e.sf > e.lieT - 30 && ((e.sf >> 2) & 1)) return;
    var jit = (e.shk > 0 && G.hitstop > 0) ? ((G.tick & 1) ? 1 : -1) : 0;
    if (!jit && e.hold > 0 && e !== G.player) jit = (G.tick & 2) ? 1 : -1;   // 공격 예고: 멈춘 채 부들부들 떨어요
    if (jit) ctx.translate(jit, 0);
    var blink = e === G.player && e.invuln > 0 && e.state !== "dash" && (G.tick & 3) < 2;
    if (blink) ctx.globalAlpha = 0.45;
    var fl = e.flashUntil > G.tick, white = fl && G.tick - e.flashT0 < (e.flashW || 2);
    drawEntBody(e, { face: e.face, flash: white || (fl && !e.sp), warm: fl && !white, t: e.t, tail: e === G.player, hurt: e.state === "hurt" || e.state === "down" });
    ctx.globalAlpha = 1;
    if (e.hold > 0 && e.sp && e !== G.player && !fl) {   // 공격 예고: 붉게 깜빡
      var ta = 0.18 + 0.26 * (0.5 + 0.5 * Math.sin(G.tick * 0.9)), tq = e.sq ? { sx: 1 + (e.sq.sx - 1) * 0.5, sy: 1 + (e.sq.sy - 1) * 0.5 } : null;
      B.spr.draw(ctx, e.sp, { tint: "#ff3a2e", scale: e.def && e.def.scale, sq: tq, alpha: ta * (e.def.boss ? 1.25 : 1) });
    }
    // 공격 예고 느낌표
    var mv = e.move;
    if (mv && mv.tell && e.state === "attack" && e.mf >= mv.tell[0] && e.mf <= mv.tell[1] && e !== G.player && (e.hold > 0 ? ((G.tick >> 2) & 1) === 0 || e.hold > 6 : ((e.mf >> 1) & 1) === 0)) {
      var hx = Math.round(e.x), hy = Math.round(e.y - e.z - (e.def.boss ? 88 : 74)), bg = e.def.boss ? 3 : 2;
      gfx.rect(hx - bg - 1, hy - 1, 2 * bg + 2, 7 * bg + 2, "#14101c");
      gfx.rect(hx - bg, hy, 2 * bg, 5 * bg, "#ff3b3b"); gfx.rect(hx - bg, hy + 6 * bg, 2 * bg, 2 * bg - 0, "#ff3b3b");
    }
    if (jit) ctx.translate(-jit, 0);
  }

  var ECOL = { P: ["#ff6a1a", "#ffc24a", "#fff6d8"], K: ["#2f7bff", "#6fe0ff", "#effcff"], E: ["#e02a52", "#ff8a9a", "#fff0f2"], R: ["#ff2e54", "#ffd0d8", "#ffffff"] };
  /* 도트 숫자 (3x5) */
  var NF = { "0": "111101101101111", "1": "010110010010111", "2": "111001111100111", "3": "111001111001111", "4": "101101111001001", "5": "111100111001111", "6": "111100111101111", "7": "111001010010010", "8": "111101111101111", "9": "111101111001111", "!": "010010010000010" };
  function drawNum(f) {
    var age = f.max - f.life, s = f.sc * (age < 5 ? 1.7 - 0.14 * age : 1), px = Math.max(1, Math.round(s)), txt = f.txt, w = txt.length * 4 * px - px, x0 = Math.round(f.x - w / 2), y0 = Math.round(f.y - px * 2.5), k = f.life / f.max, i, j, g;
    ctx.globalAlpha = k < 0.3 ? k / 0.3 : 1;
    for (i = 0; i < txt.length; i++) { g = NF[txt.charAt(i)]; if (!g) continue; for (j = 0; j < 15; j++) if (g.charAt(j) === "1") ctx.fillStyle = "#14101c", ctx.fillRect(x0 + i * 4 * px + (j % 3) * px - 1, y0 + ((j / 3) | 0) * px - 1, px + 2, px + 2); }
    for (i = 0; i < txt.length; i++) { g = NF[txt.charAt(i)]; if (!g) continue; for (j = 0; j < 15; j++) if (g.charAt(j) === "1") { ctx.fillStyle = j >= 12 ? f.col[1] : f.col[0]; ctx.fillRect(x0 + i * 4 * px + (j % 3) * px, y0 + ((j / 3) | 0) * px, px, px); } }
    ctx.globalAlpha = 1;
  }
  var sqc = null;
  function drawEntBody(e, o) {
    var sq = e.sq, sx = 1, sy = 1;
    if (e.sp) {
      var so = { flash: o.flash, scale: e.def && e.def.scale };
      if (sq) { var pp = Math.min(1, sq.f / sq.len), kq = (1 - pp) * (1 - pp); so.sq = { sx: 1 + (sq.sx - 1) * kq, sy: 1 + (sq.sy - 1) * kq }; }
      B.spr.draw(ctx, e.sp, so);
      if (o.warm) B.spr.draw(ctx, e.sp, { tint: "#ff9a4a", scale: so.scale, sq: so.sq, alpha: 0.5 });   // 맞은 뒤 따뜻하게 식는 번쩍임
      if (e === G.player && G.buff > 0 && !o.flash) {   // 공격 UP 중: 금빛이 은은하게 맥박처럼 (끝나기 3초 전엔 빨라져요)
        var pa = 0.05 + 0.13 * (0.5 + 0.5 * Math.sin(G.tick * (G.buff < 180 ? 0.55 : 0.22)));
        B.spr.draw(ctx, e.sp, { tint: "#ffcf3a", scale: so.scale, sq: so.sq, alpha: pa });
      }
      return;
    }
    if (sq) { var p = Math.min(1, sq.f / sq.len), kk = (1 - p) * (1 - p); sx = 1 + (sq.sx - 1) * kk; sy = 1 + (sq.sy - 1) * kk; }
    if (!sq || (Math.abs(sx - 1) < 0.02 && Math.abs(sy - 1) < 0.02)) { gfx.drawChar(e.look, e.J, o); return; }
    if (!sqc) sqc = gfx.mk(200, 170);
    var tc = sqc.getContext("2d"); tc.setTransform(1, 0, 0, 1, 0, 0); tc.clearRect(0, 0, 200, 170); tc.setTransform(1, 0, 0, 1, 100 - Math.round(e.x), 150 - Math.round(e.y));
    gfx.setCtx(tc); gfx.drawChar(e.look, e.J, o); gfx.setCtx(ctx);
    ctx.save(); ctx.translate(Math.round(e.x), Math.round(e.y)); ctx.scale(sx, sy); ctx.drawImage(sqc, -100, -150); ctx.restore();
  }
  var tintc = null;
  function drawGhost(gh) {
    var k = gh.life / gh.max;
    if (gh.sp) { B.spr.draw(ctx, gh.sp, gh.tint ? { tint: (ECOL[gh.tint] || ECOL.P)[1], alpha: k * 0.5 } : { flash: true, alpha: k * 0.4 }); return; }
    if (!gh.tint) { ctx.globalAlpha = k * 0.4; gfx.drawChar(gh.look, gh.J, { face: gh.face, flash: true, t: 0 }); ctx.globalAlpha = 1; return; }
    if (!tintc) tintc = gfx.mk(200, 170);
    var tc = tintc.getContext("2d"), cx = gh.J.hip[0], cy = gh.J.hip[1];
    tc.setTransform(1, 0, 0, 1, 0, 0); tc.globalCompositeOperation = "source-over"; tc.clearRect(0, 0, 200, 170); tc.setTransform(1, 0, 0, 1, 100 - cx, 100 - cy);
    gfx.setCtx(tc); gfx.drawChar(gh.look, gh.J, { face: gh.face, flash: true, t: 0 }); gfx.setCtx(ctx);
    tc.setTransform(1, 0, 0, 1, 0, 0); tc.globalCompositeOperation = "source-atop"; tc.fillStyle = (ECOL[gh.tint] || ECOL.P)[1]; tc.fillRect(0, 0, 200, 170); tc.globalCompositeOperation = "source-over";
    ctx.globalAlpha = k * 0.5; ctx.drawImage(tintc, cx - 100, cy - 100); ctx.globalAlpha = 1;
  }
  var FXS = 0.5;   // PixelLab 타격·먼지 이펙트 그림은 화면 크기의 50%로 (맞은 지점 기준 그대로)
  var BACKFX = { dpuff: 1, spark: 1, ring: 1, shock: 1, lines: 1, dust: 1, wisp: 1 };
  function drawFx(f, front) {
    var k = f.life / (f.max || 1), i;
    
    if (!front !== !!BACKFX[f.k]) return;
    if (f.k === "fximg") {
      var im = B.spr.fx(f.img); if (!im) return;
      var tt = (f.max - f.life) / f.max, grow = tt < 0.3 ? 0.35 + 0.65 * (1 - Math.pow(1 - tt / 0.3, 3)) : 1 + (tt - 0.3) * 0.18, fw = f.w * grow * FXS, fh = fw * im.height / im.width;
      ctx.save(); ctx.globalAlpha = Math.max(0, tt < 0.5 ? 1 : 1 - (tt - 0.5) / 0.5); ctx.translate(Math.round(f.x), Math.round(f.y));
      if (f.dir < 0) ctx.scale(-1, 1);
      ctx.rotate(f.rot0 + f.spin * tt); ctx.drawImage(im, -fw * f.ax, -fh * f.ay, fw, fh); ctx.restore();
    } else if (f.k === "dpuff") {
      var dm = B.spr.fx("dust"); if (!dm) return;
      var dk = f.life / f.max, dw = 32 * f.sc * (1.5 - dk * 0.5) * FXS;
      ctx.save(); ctx.globalAlpha = Math.min(1, dk * 1.4) * 0.75; ctx.translate(Math.round(f.x), Math.round(f.y)); ctx.rotate(f.rot); if (f.flip) ctx.scale(-1, 1); ctx.drawImage(dm, -dw / 2, -dw / 2, dw, dw); ctx.restore();
    } else if (f.k === "burst") {
      var fr = Math.min(B.fxart.NF - 1, Math.floor((f.max - f.life) / f.per)), spr = B.fxart.burst(f.style, f.size, f.v, fr), sc = f.big || 1;
      var bw = Math.round(spr.width * sc), bh = Math.round(spr.height * sc);
      ctx.save(); ctx.translate(Math.round(f.x), Math.round(f.y)); if (f.dir < 0) ctx.scale(-1, 1); ctx.drawImage(spr, -(bw >> 1), -(bh >> 1), bw, bh); ctx.restore();
      if (f.gy !== undefined && f.gy !== null && f.gy - f.y < 60) { ctx.save(); ctx.globalAlpha = 0.2 * (1 - fr / B.fxart.NF); ctx.translate(Math.round(f.x), Math.round(2 * f.gy - f.y)); ctx.scale(f.dir < 0 ? -1 : 1, -1); ctx.drawImage(spr, -(bw >> 1), -(bh >> 1), bw, bh); ctx.restore(); }
    }
    else if (f.k === "num") { drawNum(f); }
    else if (f.k === "wisp") {
      var wl = Math.max(2, Math.round(f.len * (0.5 + k * 0.5))); ctx.globalAlpha = Math.min(1, k * 1.6);
      gfx.rect(f.x, f.y, wl, 1, f.col); gfx.rect(f.x + (f.vx > 0 ? 0 : wl >> 1), f.y, wl >> 1, 1, "#ffffff"); ctx.globalAlpha = 1;
    } else if (f.k === "spark") {
      var r = f.size * 13 * (1.35 - k * 0.55);
      var col = k > 0.66 ? "#ffffff" : k > 0.33 ? "#ffe45a" : "#ff8a2b";
      var cx0 = Math.round(f.x), cy0 = Math.round(f.y);
      for (i = 0; i < f.rays.length; i++) {
        var a = f.rays[i][0], l = r * f.rays[i][1];
        gfx.line([Math.round(cx0 + Math.cos(a) * l * 0.28), Math.round(cy0 + Math.sin(a) * l * 0.28)], [Math.round(cx0 + Math.cos(a) * l), Math.round(cy0 + Math.sin(a) * l)], k > 0.5 ? 3 : 2, col);
      }
      ctx.globalAlpha = 0.5 * k; gfx.disc(cx0, cy0, Math.round(f.size * 5 * (1.3 - k * 0.4)), "#ffb347"); ctx.globalAlpha = 1;
      if (f.heavy && k > 0.45) {
        for (i = 0; i < 8; i++) { var b = i * Math.PI / 4 + 0.4; gfx.line([Math.round(cx0 + Math.cos(b) * r * 0.5), Math.round(cy0 + Math.sin(b) * r * 0.5)], [Math.round(cx0 + Math.cos(b) * r * 1.25), Math.round(cy0 + Math.sin(b) * r * 1.25)], 2, "#ff5a7a"); }
      }
    } else if (f.k === "deb") { gfx.rect(f.x, f.y, f.sz || 2, f.sz || 2, f.col); }
    else if (f.k === "ring") {
      ctx.globalAlpha = Math.min(1, k * 1.3); var n = 36;
      for (i = 0; i < n; i++) { var aa = i / n * Math.PI * 2; gfx.rect(f.x + Math.cos(aa) * f.r, f.y + Math.sin(aa) * f.r * 0.8, 3, 3, k > 0.5 ? "#ffffff" : "#ffd35a"); }
      ctx.globalAlpha = 1;
    } else if (f.k === "shock") {
      ctx.globalAlpha = Math.min(1, k * 1.5);
      for (i = 0; i < 64; i++) { var ab = i / 64 * Math.PI * 2; gfx.rect(f.x + Math.cos(ab) * f.r, f.y + Math.sin(ab) * f.r * 0.24, 3, 2, k > 0.5 ? "#ffffff" : (f.col ? f.col[1] : "#ffd35a")); }
      ctx.globalAlpha = 1;
    } else if (f.k === "streak") {
      var L = f.len * (1.2 - k * 0.5), d = f.dir;
      ctx.globalAlpha = Math.min(1, k * 1.6);
      gfx.line([Math.round(f.x - d * L * 0.15), Math.round(f.y)], [Math.round(f.x + d * L), Math.round(f.y)], 3, "#ffffff");
      var sc2 = f.col ? f.col[1] : "#ffe45a"; gfx.line([Math.round(f.x), Math.round(f.y - 5)], [Math.round(f.x + d * L * 0.7), Math.round(f.y - 5)], 1, sc2);
      gfx.line([Math.round(f.x), Math.round(f.y + 5)], [Math.round(f.x + d * L * 0.7), Math.round(f.y + 5)], 1, sc2);
      ctx.globalAlpha = 1;
    } else if (f.k === "lines") {
      ctx.globalAlpha = 0.55 * k;
      for (i = 0; i < 18; i++) { var ac = i / 18 * Math.PI * 2 + 0.17; gfx.line([Math.round(f.x + Math.cos(ac) * (46 + (1 - k) * 30)), Math.round(f.y + Math.sin(ac) * (46 + (1 - k) * 30))], [Math.round(f.x + Math.cos(ac) * 130), Math.round(f.y + Math.sin(ac) * 130)], 1, "#ffffff"); }
      ctx.globalAlpha = 1;
    } else if (f.k === "dust") {
      ctx.globalAlpha = k * 0.7; gfx.disc(Math.round(f.x), Math.round(f.y), f.r, "#c9c4d6"); ctx.globalAlpha = 1;
    } else if (f.k === "heal") {
      ctx.globalAlpha = Math.min(1, k * 2); gfx.rect(f.x - 1, f.y - 3, 3, 7, "#5aff7a"); gfx.rect(f.x - 3, f.y - 1, 7, 3, "#5aff7a"); ctx.globalAlpha = 1;
    }
  }
  /* 장면에 맞는 배경음악: 타이틀·이야기·결과 화면 = title, 전투 = stage, 보스가 살아 있으면 boss, 승리·쓰러짐 = 잠시 끔 */
  function musicSync() {
    var md = G.mode, s = "title";
    if (md === "play" || md === "pause") {
      var p = G.player, i;
      if (G.wst === "victory" || (p && p.hp <= 0)) s = null;
      else { s = B.STAGE.bgm || "stage"; for (i = 0; i < G.ents.length; i++) if (G.ents[i].def && G.ents[i].def.boss && G.ents[i].hp > 0) { s = "boss"; break; } }
    }
    sfx.music(s); sfx.duck(md === "pause");
  }
  function render() {
    if (G.mode === "sheet") return;
    if (!ctx) return;
    var pl = G.mode === "play"; if (pl !== lastPlaying) { lastPlaying = pl; document.body.classList.toggle("playing", pl); }
    var st = G.mode === "story"; if (st !== lastStory) { lastStory = st; document.body.classList.toggle("story", st); }
    var pa = G.mode === "pause"; if (pa !== lastPaused) { lastPaused = pa; document.body.classList.toggle("paused", pa); }
    gfx.setCtx(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#07060d"; ctx.fillRect(0, 0, W, H);
    var sx = 0, sy = 0;
    if (G.shake > 0.3) { sx = Math.round(G.shakeDir * G.shake * ((G.tick & 1) ? 1 : -0.65)); sy = Math.round(G.shake * 0.16 * (((G.tick >> 1) & 1) ? 1 : -1)); }   // 맞은 방향으로 짧게 떨림
    ctx.save(); ctx.translate(sx, sy);
    if (G.zoom > 0.003) { var zp = G.zoomAt || [W / 2, H * 0.62]; ctx.translate(zp[0], zp[1]); ctx.scale(1 + G.zoom, 1 + G.zoom); ctx.translate(-zp[0], -zp[1]); }
    var bgCam = Math.round(G.mode === "title" ? 260 + 120 * (1 + Math.sin(G.tick * 0.0045)) : G.cam), cam = G.mode === "title" ? 0 : bgCam;
    gfx.drawBackground(layers, bgCam);
    gfx.drawNeon(bgCam, G.tick);
    gfx.drawFog(bgCam, G.tick);
    gfx.drawGrade();
    ctx.translate(-cam, 0);
    if (G.mode === "title") {
      var th = core.getTitle();
      for (var q0 = 0; q0 < G.fx.length; q0++) drawFx(G.fx[q0], false);
      th.forEach(function (e) { gfx.shadow(e.x, e.y, 0, 1.6); B.spr.draw(ctx, e.sp, { flash: e.flash > 0, scale: 1.3 }); });   // 타이틀 캐릭터: 2배 → 1.3배
      for (var q = 0; q < G.fx.length; q++) drawFx(G.fx[q], true);
    } else {
      var i, list = G.ents.slice(); if (G.cut && G.cut.length) list = list.concat(G.cut); list.push(G.player);
      list.sort(function (a, b) { return a.y - b.y; });
      for (i = 0; i < G.items.length; i++) gfx.drawChicken(Math.round(G.items[i].x), Math.round(G.items[i].y), G.tick);
      for (i = 0; i < G.ghosts.length; i++) drawGhost(G.ghosts[i]);
      ctx.globalAlpha = 1;
      for (i = 0; i < G.fx.length; i++) drawFx(G.fx[i], false);
      for (i = 0; i < list.length; i++) drawEnt(list[i]);
      for (i = 0; i < G.fx.length; i++) drawFx(G.fx[i], true);
    }
    ctx.translate(cam, 0);
    gfx.drawRain(G.tick);
    ctx.restore();
    if (G.inv > 0 && G.invAt) {   // 5연타 마무리 순간: 어두운 화면 + 흰 실루엣 + 집중선 (임팩트 프레임)
      var ix = G.invAt[0], iy = G.invAt[1], q2, ang;
      ctx.globalAlpha = 0.82; ctx.fillStyle = "#07040f"; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(-cam, 0);
      var sil = [G.player].concat(G.ents.filter(function (e) { return e.flashUntil > G.tick; }));
      for (q2 = 0; q2 < sil.length; q2++) { var se = sil[q2]; if (se.sp) B.spr.draw(ctx, se.sp, { flash: true }); else if (se.J) gfx.drawChar(se.look, se.J, { face: se.face, flash: true, t: se.t, hurt: true }); }
      for (q2 = 0; q2 < G.fx.length; q2++) drawFx(G.fx[q2], true);
      ctx.restore();
      for (q2 = 0; q2 < 34; q2++) { ang = q2 / 34 * 6.2832 + 0.11; var r0 = 26 + (q2 % 4) * 9; gfx.line([Math.round(ix + Math.cos(ang) * r0), Math.round(iy + Math.sin(ang) * r0)], [Math.round(ix + Math.cos(ang) * 340), Math.round(iy + Math.sin(ang) * 340)], q2 % 3 === 0 ? 2 : 1, q2 % 5 === 0 ? "#ff2e54" : "#ffffff"); }
    }
    ctx.drawImage(vign, 0, 0);
    if (G.hurtUntil > G.tick && G.mode === "play") { ctx.globalAlpha = Math.min(0.5, (G.hurtUntil - G.tick) / 22); ctx.drawImage(hurtVig || (hurtVig = makeHurtVig()), 0, 0); ctx.globalAlpha = 1; }   // 내가 맞았을 때 가장자리 붉은 빛
    if (G.flashS > 0) { ctx.globalAlpha = Math.min(0.2, G.flashS * 0.06); ctx.fillStyle = "#fff6dc"; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }
  var hurtVig = null;
  function makeHurtVig() {
    var c = gfx.mk(W, H), x = c.getContext("2d");
    var g = x.createRadialGradient(W / 2, H / 2, H * 0.38, W / 2, H / 2, W * 0.58);
    g.addColorStop(0, "rgba(255,30,60,0)"); g.addColorStop(1, "rgba(255,30,60,0.55)");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    return c;
  }
  function makeVignette() {
    var c = gfx.mk(W, H), x = c.getContext("2d");
    var g = x.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.62);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(5,3,12,0.55)");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    return c;
  }

  /* ---- 루프 ---- */
  function frame(now) {
    var dt = Math.min(100, now - lastT); lastT = now;
    try {
      if (!G.manual && (G.mode === "play" || G.mode === "title" || G.mode === "story")) {
        acc += dt * (G.slowT > 0 ? 0.4 : 1);
        while (acc >= STEP) { acc -= STEP; input.pollPad(); core.step(); }
      }
      render(); musicSync();
    } catch (err) { if (window.console) console.error(err); }
    requestAnimationFrame(frame);
  }

  function init() { core.setChapter(+params.ch || 1); B.spr.load(function () { gfx.loadArt(B.STAGE.art, init0); }); }
  function init0() {
    canvas = document.getElementById("cv"); ctx = canvas.getContext("2d", { alpha: false });
    stage = document.getElementById("stage");
    gfx.setCtx(ctx);
    layers = gfx.makeBackground(B.STAGE.W); gfx.setCtx(ctx); B.fxart.init();
    vign = makeVignette();
    ui.init(); gfx.setCtx(ctx);
    core.setup({ canvas: canvas, ctx: ctx, layers: layers, stage: stage });
    input.setClock(function () { return G.ct; });
    input.bindTouch(document.getElementById("touch"));
    var touchUI = ("ontouchstart" in window) || navigator.maxTouchPoints > 0 || params.touch === "1";
    document.documentElement.classList.toggle("touch-ui", touchUI);
    if (params.god === "1") G.god = true;
    if (params.nostory === "1") G.noStory = true;
    if (params.manual === "1") G.manual = true;

    var lastTap = { L: -99, R: -99, U: -99, D: -99 };
    input.on("tap", function (d) {
      if (G.mode !== "play") return;
      if (G.ct - lastTap[d] <= 16) { G.player.dashReq = { dir: d, t: G.ct }; lastTap[d] = -99; }
      else lastTap[d] = G.ct;
    });
    input.on("btn", function (b) {
      sfx.unlock();
      if (G.mode === "story") { ui.story.advance(); return; }
      if (G.mode === "play") { if (G.player.q) G.player.qn = { b: b, t: G.ct }; else G.player.q = { b: b, t: G.ct }; }
      else if (G.mode === "title") start();
    });
    input.on("evade", function () {
      sfx.unlock();
      if (G.mode !== "play") { if (G.mode === "title") start(); return; }
      var pl = G.player;
      if (pl.evCd > 0) { ui.evDenied(); return; }
      pl.evReq = { t: G.ct };
    });
    input.on("pause", function () { if (G.mode === "story") { ui.story.skip(); return; } if (G.mode === "play") pause(); else if (G.mode === "pause") resume(); });
    input.on("confirm", function () {
      if (G.mode === "story") { ui.story.advance(); return; }
      if (G.mode === "title" || G.mode === "over" || G.mode === "clear") start();
      else if (G.mode === "pause") resume();
    });
    input.on("any", function (kind) {
      sfx.unlock();
      if (kind === "touch" && !document.documentElement.classList.contains("touch-ui")) document.documentElement.classList.add("touch-ui");
    });
    function on(id, fn) { var e = document.getElementById(id); if (e) e.addEventListener("click", function (ev) { ev.preventDefault(); sfx.unlock(); fn(); }); }
    on("btnStart", start); on("btnMoves", function () { sfx.play("ui"); var c = document.getElementById("moveCard"); c.classList.toggle("open"); }); on("btnMovesX", function () { document.getElementById("moveCard").classList.remove("open"); }); on("btnResume", function () { sfx.play("ui"); resume(); });
    on("btnRestart", function () { start(); }); on("btnTitle", function () { sfx.play("ui"); toTitle(); });
    on("btnRetry", start); on("btnNext", function () { var n = B.story.next(B.STAGE.id); if (n) location.href = location.pathname + "?ch=" + n.id; }); on("btnTitle2", function () { toTitle(); }); on("btnRetry2", start); on("btnTitle3", function () { toTitle(); });
    on("pauseBtn", function () { if (G.mode === "play") pause(); else if (G.mode === "pause") resume(); });
    Array.prototype.forEach.call(document.querySelectorAll(".muteBtn"), function (b) { b.addEventListener("click", function () { sfx.setMuted(!sfx.isMuted()); sfx.unlock(); sfx.play("ui"); ui.syncMute(); }); });
    on("btnFs", function () { var d = document.documentElement; try { if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen(); } catch (e) {} });
    ui.syncMute();
    window.addEventListener("resize", resize); window.addEventListener("orientationchange", function () { setTimeout(resize, 200); });
    document.addEventListener("visibilitychange", function () { if (document.hidden) pause(); });
    resize();
    ui.show("title");
    if (params.autostart) start();
    if ("serviceWorker" in navigator && !params.nosw && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(function () {});
    lastT = performance.now();
    requestAnimationFrame(frame);
    document.documentElement.setAttribute("data-ready", "1");
  }
  B.main = { render: render, start: start, pause: pause, resume: resume, toTitle: toTitle, resize: resize };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  window.__brawl = B;
})(window.B = window.B || {});

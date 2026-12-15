/* 골목 난투 - 그리기 루프, 화면 크기, 입력 연결 */
(function (B) {
  "use strict";
  var gfx = B.gfx, G = B.G, core = B.core, input = B.input, sfx = B.sfx, ui = B.ui, M = B.M;
  var W = 384, H = 216, STEP = 1000 / 60;
  var lastPlaying = null, lastPaused = null, canvas, ctx, stage, layers, vign, u = 2, lastT = 0, acc = 0, params = {};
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
  function start() { sfx.unlock(); sfx.play("start"); core.newGame(params.wave ? +params.wave : 0); }

  /* ---- 그리기 ---- */
  function drawEnt(e) {
    if (!e.J) return;
    gfx.shadow(e.x, e.y, e.z, e.look.S);
    if (e.state === "down" && e.ph === "lie" && e.dying && e.sf > e.lieT - 30 && ((e.sf >> 2) & 1)) return;
    var jit = (e.shk > 0 && G.hitstop > 0) ? ((G.tick & 1) ? 1 : -1) : 0;
    if (jit) ctx.translate(jit, 0);
    var blink = e === G.player && e.invuln > 0 && e.state !== "dash" && (G.tick & 3) < 2;
    if (blink) ctx.globalAlpha = 0.45;
    gfx.drawChar(e.look, e.J, { face: e.face, flash: e.flash > 0, t: e.t, tail: e === G.player, coat: e.coat, hurt: e.state === "hurt" || e.state === "down" });
    ctx.globalAlpha = 1;
    // 궤적(스미어): 팔다리 길을 따라 뾰족한 호 (손=주황, 발=파랑)
    if (e.trail.length > 2) {
      var mvh = e.move && e.move.smear && e.move.hits[0], limb = e.move && e.move.smear ? e.move.smear.limb : "fh";
      var el = e === G.player ? (limb.charAt(1) === "f" ? "K" : "P") : "E";
      drawSlash(e.trail, el, e.move && e.move.hits.some(function (h) { return h.sp >= 3; }), 1);
    }
    // 공격 예고 느낌표
    var mv = e.move;
    if (mv && mv.tell && e.state === "attack" && e.mf >= mv.tell[0] && e.mf <= mv.tell[1] && e !== G.player && ((e.mf >> 1) & 1) === 0) {
      var hx = e.J.head[0], hy = e.J.head[1] - Math.round(10 * e.look.S) - 4, bg = e.def.boss ? 3 : 2;
      gfx.rect(hx - bg - 1, hy - 1, 2 * bg + 2, 7 * bg + 2, "#14101c");
      gfx.rect(hx - bg, hy, 2 * bg, 5 * bg, "#ff3b3b"); gfx.rect(hx - bg, hy + 6 * bg, 2 * bg, 2 * bg - 0, "#ff3b3b");
    }
    if (jit) ctx.translate(-jit, 0);
  }
  var ECOL = { P: ["#ff6a1a", "#ffc24a", "#fff6d8"], K: ["#2f7bff", "#6fe0ff", "#effcff"], E: ["#e02a52", "#ff8a9a", "#fff0f2"] };
  /* 뾰족한 초승달 호: 끝은 날카롭게, 가운데는 굵게. 바깥=테두리색 → 안쪽=밝은색 → 한가운데=흰색 */
  function drawSlash(pts, elem, heavy, alpha) {
    var n = pts.length; if (n < 3) return;
    var c = ECOL[elem] || ECOL.P, W0 = (heavy ? 8 : 5.5) * 1.35, layers = [[1, c[0], 0.85], [0.64, c[1], 1], [0.3, c[2], 1]], li, i;
    for (li = 0; li < layers.length; li++) {
      var L = layers[li], L1 = [], R1 = [];
      for (i = 0; i < n; i++) {
        var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], ln = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / ln, ny = dx / ln;
        var t = i / (n - 1), w = Math.sin(Math.pow(t, 0.75) * Math.PI) * W0 * L[0] * (0.35 + 0.65 * t);
        L1.push([pts[i][0] + nx * w, pts[i][1] + ny * w]); R1.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
      }
      ctx.globalAlpha = L[2] * alpha; ctx.fillStyle = L[1]; ctx.beginPath(); ctx.moveTo(L1[0][0], L1[0][1]);
      for (i = 1; i < n; i++) ctx.lineTo(L1[i][0], L1[i][1]);
      for (i = n - 1; i >= 0; i--) ctx.lineTo(R1[i][0], R1[i][1]);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  var BACKFX = { spark: 1, ring: 1, shock: 1, lines: 1, dust: 1, wisp: 1 };
  function drawFx(f, front) {
    var k = f.life / (f.max || 1), i;
    
    if (!front !== !!BACKFX[f.k]) return;
    if (f.k === "burst") {
      var fr = Math.min(B.fxart.NF - 1, Math.floor((f.max - f.life) / f.per)), spr = B.fxart.burst(f.style, f.size, f.v, fr), sc = f.big || 1;
      var bw = Math.round(spr.width * sc), bh = Math.round(spr.height * sc);
      ctx.save(); ctx.translate(Math.round(f.x), Math.round(f.y)); if (f.dir < 0) ctx.scale(-1, 1); ctx.drawImage(spr, -(bw >> 1), -(bh >> 1), bw, bh); ctx.restore();
    } else if (f.k === "slash") { drawSlash(f.pts, f.elem, f.heavy, Math.min(1, k * 1.4)); }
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
  function render() {
    if (G.mode === "sheet") return;
    if (!ctx) return;
    var pl = G.mode === "play"; if (pl !== lastPlaying) { lastPlaying = pl; document.body.classList.toggle("playing", pl); }
    var pa = G.mode === "pause"; if (pa !== lastPaused) { lastPaused = pa; document.body.classList.toggle("paused", pa); }
    gfx.setCtx(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#07060d"; ctx.fillRect(0, 0, W, H);
    var sx = 0, sy = 0;
    if (G.shake > 0.3) { sx = Math.round((Math.random() * 2 - 1) * G.shake + G.shakeDir * G.shake * 0.4); sy = Math.round((Math.random() * 2 - 1) * G.shake * 0.5); }
    ctx.save(); ctx.translate(sx, sy);
    if (G.zoom > 0.003) { ctx.translate(W / 2, H * 0.62); ctx.scale(1 + G.zoom, 1 + G.zoom); ctx.translate(-W / 2, -H * 0.62); }
    var bgCam = Math.round(G.mode === "title" ? 260 + 120 * (1 + Math.sin(G.tick * 0.0045)) : G.cam), cam = G.mode === "title" ? 0 : bgCam;
    gfx.drawBackground(layers, bgCam);
    gfx.drawNeon(bgCam, G.tick);
    gfx.drawFog(bgCam, G.tick);
    ctx.translate(-cam, 0);
    if (G.mode === "title") {
      var th = core.getTitle();
      for (var q0 = 0; q0 < G.fx.length; q0++) drawFx(G.fx[q0], false);
      th.forEach(function (e) { gfx.shadow(e.x, e.y, 0, e.look.S); gfx.drawChar(e.look, e.J, { face: e.face, flash: e.flash > 0, t: e.t, tail: e === th[0], coat: e.coat, hurt: e === th[1] && e.pose.tor < -10 }); });
      for (var q = 0; q < G.fx.length; q++) drawFx(G.fx[q], true);
    } else {
      var i, list = G.ents.slice(); list.push(G.player);
      list.sort(function (a, b) { return a.y - b.y; });
      for (i = 0; i < G.items.length; i++) gfx.drawChicken(Math.round(G.items[i].x), Math.round(G.items[i].y), G.tick);
      for (i = 0; i < G.ghosts.length; i++) { var gh = G.ghosts[i]; ctx.globalAlpha = gh.life / gh.max * 0.4; gfx.drawChar(gh.look, gh.J, { face: gh.face, flash: true, t: 0 }); }
      ctx.globalAlpha = 1;
      for (i = 0; i < G.fx.length; i++) drawFx(G.fx[i], false);
      for (i = 0; i < list.length; i++) drawEnt(list[i]);
      for (i = 0; i < G.fx.length; i++) drawFx(G.fx[i], true);
    }
    ctx.translate(cam, 0);
    gfx.drawRain(G.tick);
    ctx.restore();
    if (G.inv > 0 && G.invAt) {   // 5연타 마무리 순간: 색 반전 + 집중선
      ctx.globalCompositeOperation = "difference"; ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = "source-over";
      var ix = G.invAt[0], iy = G.invAt[1], q2, ang;
      for (q2 = 0; q2 < 34; q2++) { ang = q2 / 34 * 6.2832 + 0.11; var r0 = 26 + (q2 % 4) * 9; gfx.line([Math.round(ix + Math.cos(ang) * r0), Math.round(iy + Math.sin(ang) * r0)], [Math.round(ix + Math.cos(ang) * 340), Math.round(iy + Math.sin(ang) * 340)], q2 % 3 === 0 ? 2 : 1, "#ffffff"); }
    }
    ctx.drawImage(vign, 0, 0);
    if (G.flashS > 0) { ctx.globalAlpha = Math.min(0.42, G.flashS * 0.075); ctx.fillStyle = G.flashS > 4 ? "#fff" : "#fff6dc"; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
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
      if (!G.manual && (G.mode === "play" || G.mode === "title")) {
        acc += dt * (G.slowT > 0 ? 0.4 : 1);
        while (acc >= STEP) { acc -= STEP; input.pollPad(); core.step(); }
      }
      render();
    } catch (err) { if (window.console) console.error(err); }
    requestAnimationFrame(frame);
  }

  function init() { gfx.loadArt(init0); }
  function init0() {
    canvas = document.getElementById("cv"); ctx = canvas.getContext("2d", { alpha: false });
    stage = document.getElementById("stage");
    gfx.setCtx(ctx);
    layers = gfx.makeBackground(B.STAGE.W); gfx.setCtx(ctx); B.fxart.init();
    vign = makeVignette();
    ui.init(); gfx.setCtx(ctx);
    core.setup({ canvas: canvas, ctx: ctx, layers: layers, stage: stage });
    input.setClock(function () { return G.tick; });
    input.bindTouch(document.getElementById("touch"));
    var touchUI = ("ontouchstart" in window) || navigator.maxTouchPoints > 0 || params.touch === "1";
    document.documentElement.classList.toggle("touch-ui", touchUI);
    if (params.god === "1") G.god = true;
    if (params.manual === "1") G.manual = true;

    var lastTap = { L: -99, R: -99, U: -99, D: -99 };
    input.on("tap", function (d) {
      if (G.mode !== "play") return;
      if (G.tick - lastTap[d] <= 16) { G.player.dashReq = { dir: d, t: G.tick }; lastTap[d] = -99; }
      else lastTap[d] = G.tick;
    });
    input.on("btn", function (b) {
      sfx.unlock();
      if (G.mode === "play") G.player.q = { b: b, t: G.tick };
      else if (G.mode === "title") start();
    });
    input.on("evade", function () {
      sfx.unlock();
      if (G.mode !== "play") { if (G.mode === "title") start(); return; }
      var pl = G.player;
      if (pl.evCd > 0) { ui.evDenied(); return; }
      pl.evReq = { t: G.tick };
    });
    input.on("pause", function () { if (G.mode === "play") pause(); else if (G.mode === "pause") resume(); });
    input.on("confirm", function () {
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
    on("btnRetry", start); on("btnTitle2", function () { toTitle(); }); on("btnRetry2", start); on("btnTitle3", function () { toTitle(); });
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

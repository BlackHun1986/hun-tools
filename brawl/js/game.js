/* 잠룡전설 - 게임 본체: 개체, 전투, 적 AI, 웨이브, 그리기 */
(function (B) {
  "use strict";
  var gfx = B.gfx, M = B.M, MV = M.moves, sfx = B.sfx, input = B.input;
  var W = 384, H = 216, GRAV = 0.22, Y0 = 132, Y1 = 204;
  function HERO() { return B.hero; }
  var LIMB = { fh: "hf", bh: "hb", ff: "ff", bf: "fb" };
  /* 무대: 장(章) 데이터(js/story.js)에서 채워요. setChapter(n)을 부르면 웨이브·잠금 위치·배경 세트가 바뀌어요. */
  var STAGE = { id: 1, W: 1536, locks: [0, 384, 768, 1152], waves: [], title: "", art: "alley", bgm: "stage", boss: null, chapter: null };
  function setChapter(id) {
    var c = B.story.get(id);
    STAGE.id = c.id; STAGE.chapter = c; STAGE.waves = c.waves; STAGE.title = c.stageName; STAGE.art = c.art || "alley"; STAGE.bgm = c.bgm || "stage"; STAGE.boss = c.boss || null;
    G.thugBag = null;   // 장이 바뀌면 똘마니 주머니를 새로 섞어요
    STAGE.locks = c.waves.map(function (w, i) { return i * 384; }); STAGE.W = c.waves.length * 384;
    return c;
  }
  /* 적 정의: spr = 스프라이트 이름(assets/<spr>.png), atk = 기본 공격 기술 id (moves.js) */
  var DEFS = {
    thug: { look: "thug", spr: "thug", atk: "tp", name: "똘마니", hp: 40, spd: 0.85, w: 7, range: 24, ring: 82, cool: [50, 100], size: 1 },
    brute: { look: "thug", spr: "brute", atk: "hook", name: "덩치", hp: 90, spd: 0.6, w: 9, range: 30, ring: 96, cool: [80, 125], size: 1 },
    boss: { look: "boss", spr: "boss", name: "백상어", hp: 280, spd: 0.98, w: 10, range: 45, reachK: 0.87, scale: 1, ring: 90, cool: [38, 70], size: 1, boss: true },
    /* 2장 보스 간부 불곰: 백상어보다 조금 크고 단단하지만 느리고, 공격 뒤 빈틈이 길어요 */
    bulgom: { look: "boss", spr: "bulgom", name: "간부 불곰", hp: 320, spd: 0.8, w: 10, range: 41, reachK: 0.79, scale: 1, ring: 90, cool: [46, 80], size: 1, boss: true },
    /* 3장 보스 비서실장: 불곰보다 체력은 적지만 빠르고, 몸이 날렵해 맞히기 어렵고, 짧은 잽 연타와 파고들기로 몰아붙여요 */
    secretary: { look: "boss", spr: "secretary", name: "비서실장", hp: 260, spd: 1.3, w: 7, range: 38, scale: 1, ring: 90, cool: [22, 40], size: 1, boss: true, style: "quick" },
    /* 이전 판 호환(스프라이트 없음, 코드로 그리는 리그) */
    pipe: { look: "pipe", name: "쇠파이프", hp: 64, spd: 0.62, w: 8, range: 36, ring: 96, cool: [70, 115], size: 1.12, atk: "swing" },
    kicker: { look: "kicker", name: "날쌘돌이", hp: 28, spd: 1.2, w: 7, range: 30, ring: 70, cool: [55, 100], size: 1, atk: "kk" }
  };
  var G = {
    mode: "title", tick: 0, hitstop: 0, shake: 0, shakeDir: 0, flashS: 0, inv: 0, cam: 0, camMin: 0, camMax: 0,
    ents: [], fx: [], ghosts: [], items: [], player: null, wave: 0, wst: "intro", wt: 0, queue: [], spawnT: 0,
    combo: 0, comboT: 0, maxCombo: 0, gauge: 0, buff: 0, buffMax: 1200, time: 0, mseq: 0, uid: 0, engaged: [], target: null, targetT: 0, slowT: 0,
    ct: 0, lastAtkStart: -99, hurtUntil: 0, zoom: 0, zoomAt: null, fxGy: undefined, god: false, manual: false, overT: 0, bossSpawned2: false, endT: 0, textN: 0
  };
  var canvas, ctx, layers, stageEl, u = 2, R = Math.random;
  function rnd(a, b) { return a + R() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- 개체 ---------- */
  /* 적 성격: 똘마니 10종마다 정해져 있어요(보이는 옷으로 알아볼 수 있게). cool=공격 쉬는 시간 배수, spd=걸음 배수, hold=공격 예고 시간 배수, wary=공격 뒤 물러날 확률 */
  var PERS = {
    norm: { cool: 1, spd: 1, hold: 1, wary: 0.12, flank: false },
    aggro: { cool: 0.78, spd: 1.12, hold: 0.8, wary: 0.04, flank: false },
    wary: { cool: 1.3, spd: 0.95, hold: 1.3, wary: 0.5, flank: false },
    flank: { cool: 1, spd: 1.05, hold: 1, wary: 0.2, flank: true }
  };
  var LOOKPERS = { 1: "norm", 2: "aggro", 3: "wary", 4: "aggro", 5: "flank", 6: "norm", 7: "aggro", 8: "wary", 9: "flank", 10: "aggro",
    11: "wary", 12: "flank", 13: "aggro", 14: "aggro" };   // 2장 새 똘마니: 11 다부진 유도(신중), 12 큰 키 유도(돌아 들어옴), 13 덩치 레슬러·14 금발 레슬러(공격적)
  function persFor(e) {
    if (e.def.boss) return PERS.norm;
    if (e.type === "kicker") return PERS.aggro;
    if (e.type === "pipe") return PERS.wary;
    var m = /^thug(\d+)?$/.exec(e.spr || e.def.spr || "thug"), n = m && m[1] ? +m[1] : 1;
    return PERS[LOOKPERS[n] || "norm"];
  }
  /* 장의 보스: 장 데이터 boss.type (없으면 1장 백상어 "boss"). 웨이브·컷신의 "boss" 는 이 종류로 바뀌어요 */
  function bossType() { var t = STAGE.chapter && STAGE.chapter.boss && STAGE.chapter.boss.type; return t && DEFS[t] ? t : "boss"; }
  function mkEnt(type, x, y) {
    if (type === "boss") type = bossType();
    var hd = B.hero, d = type === "hero" ? { look: hd.look, spr: hd.spr, name: hd.name, hp: hd.stats.hp, w: hd.stats.w, size: hd.stats.size } : DEFS[type];
    var e = { id: ++G.uid, type: type, def: d, look: gfx.looks[d.look], x: x, y: y, z: 0, vx: 0, vy: 0, vz: 0, face: 1, hp: d.hp, maxhp: d.hp,
      state: "idle", sf: 0, t: 0, move: null, mf: 0, mid: "", hits: {}, flash: 0, flashUntil: 0, sq: null, invuln: 0, shk: 0, trail: [], moving: false, walkPh: 0,
      evCd: 0, evReq: null, rd: -1, cool: 40, oy: rnd(-8, 8), side: 1, entered: type === "hero", chain: "", lastEnd: -99, q: null, dashReq: null, dashCd: 0,
      poise: 70, ph: "", af: 0, lieT: 0, jumped: false, juggle: 0, bounced: false, pose: null, bf: null, bl: 0, bt: 0, J: null, dying: false, stun: 0,
      hold: 0, held: false, retreat: 0, lastAtk: -999, sideLock: 0, slot: 0, flashT0: 0, pers: PERS.norm };
    e.sp = null; e.pose = M.poses.idle(0); e.moves = type === "hero" ? hd.moves : MV;
    return e;
  }

  function bodyH(t) { return t.def.spr ? 64 : 44 * t.look.S; }
  function chestH(t, a, h) { if (!t.def.spr) return 20 * t.look.S; var l = h && h.limb; return l === "ff" || l === "bf" ? 26 : 38; }
  function setSq(e, sx, sy, len) { e.sq = { sx: sx, sy: sy, f: 0, len: len || 8 }; }
  /* 떠오르는 피해 숫자 (도트 숫자, 튀어나왔다가 위로 떠올라 사라져요) */
  var NUMCOL = { P: ["#ffd36a", "#e0541a"], K: ["#eefcff", "#2f7bff"], E: ["#ff9aa8", "#c01c3c"], F: ["#ffffff", "#ff2e54"] };
  function addNum(x, y, val, elem, sc, fin) {
    var col = fin ? NUMCOL.F : NUMCOL[elem] || NUMCOL.P;
    G.fx.push({ k: "num", x: x + ((G.combo & 1) ? 9 : -9) + rnd(-3, 3), y: y, vx: ((G.combo & 1) ? 0.3 : -0.3), vy: -2.3, txt: String(val) + (fin ? "!" : ""), col: col, sc: sc, life: fin ? 44 : 28, max: fin ? 44 : 28 });
  }
  function startBlend(e, len) { e.bf = e.pose; e.bl = len; e.bt = 0; }
  function dust(x, y, n, s) {
    for (var i = 0; i < n; i++) G.fx.push({ k: "dpuff", x: x + rnd(-6, 6), y: y - rnd(0, 3), vx: rnd(-0.8, 0.8) * (s || 1), vy: rnd(-0.55, -0.1), life: 18 + (R() * 10 | 0), max: 28, sc: rnd(0.3, 0.52) * (0.85 + (s || 1) * 0.15), rot: rnd(-0.6, 0.6), flip: R() < 0.5 });
  }
  var ELEM_COL = { P: ["#ff6a1a", "#ffc24a", "#fff6d8"], K: ["#2f7bff", "#6fe0ff", "#effcff"], E: ["#e02a52", "#ff8a9a", "#fff0f2"] };
  /* 맨손 타격 이펙트(PixelLab 그림을 코드로 키우고·돌리고·흐려지게). 손=주황 고리, 발=파란 충격, 큰 타격=별 폭발, 마무리=붉은 방사, KO=큰 폭발 */
  var FXI = { punch: [38, 0.5, 0.5], punchE: [38, 0.5, 0.5], kick: [48, 0.68, 0.5], heavy: [58, 0.5, 0.5], finisher: [92, 0.5, 0.5], ko: [86, 0.5, 0.5] };
  function impactFx(name, x, y, dir, sc, life, spin) {
    var d = FXI[name]; if (!d) return;
    G.fx.push({ k: "fximg", img: name, x: x, y: y, dir: dir || 1, w: d[0] * sc, ax: d[1], ay: d[2], rot0: rnd(-0.35, 0.35), spin: spin === undefined ? rnd(-0.5, 0.5) : spin, life: life, max: life });
  }
  function spark(x, y, size, heavy, dir, elem, fin, killed) {
    elem = elem || "P"; var col = ELEM_COL[elem], i;
    if (fin) { impactFx("finisher", x, y, dir, 1, 22, 0.5); impactFx("heavy", x, y, dir, 0.7, 16, -0.8); }
    else if (killed) impactFx("ko", x, y, dir, 1, 20, 0.35);
    else if (size >= 3) impactFx("heavy", x, y, dir, 1, 16, 0.4);
    else if (elem === "K") impactFx("kick", x, y, dir, size >= 2 ? 1.12 : 0.9, 12, 0);
    else if (elem === "E") impactFx("punchE", x, y, dir, size >= 2 ? 1.1 : 0.85, 12, 0.5);
    else impactFx("punch", x, y, dir, size >= 2 ? 1.12 : 0.85, 12, 0.5);
    var nd = size >= 3 ? 6 : size === 2 ? 3 : 1;
    for (i = 0; i < nd; i++) G.fx.push({ k: "deb", x: x, y: y, vx: rnd(-3.4, 3.4) * (1 + size * 0.15) + (dir || 0) * size * 0.9, vy: rnd(-4.4, 0.4), life: 16 + (R() * 12 | 0), col: i % 3 === 0 ? col[2] : i % 3 === 1 ? col[1] : col[0], sz: size >= 3 && i < 3 ? 3 : 2 });
    if (size >= 2) G.fx.push({ k: "streak", x: x, y: y, dir: dir || 1, life: 8, max: 8, len: size * 16, col: col });
    if (fin) G.fx.push({ k: "lines", x: x, y: y, life: 10, max: 10, col: col });
  }
  /* 바닥을 스치는 기운줄 + 물 튀김 (젖은 골목 바닥) */
  function groundFx(x, y, dir, elem, n, big) {
    var col = ELEM_COL[elem] || ELEM_COL.P, i;
    for (i = 0; i < n; i++) G.fx.push({ k: "wisp", x: x + rnd(-5, 5), y: y + rnd(-1, 3), vx: (dir * rnd(0.4, 1) + rnd(-0.5, 0.5)) * rnd(2.5, big ? 6.5 : 4.5), len: (big ? 12 : 8) + (R() * 10 | 0), life: 10 + (R() * 6 | 0), max: 14, col: i & 1 ? col[1] : col[0] });
    if (elem === "K" || big) for (i = 0; i < (big ? 9 : 5); i++) G.fx.push({ k: "deb", x: x + rnd(-8, 8), y: y, vx: rnd(-1.8, 1.8) + dir * 0.8, vy: rnd(-3.8, -1.2), life: 14 + (R() * 8 | 0), col: i & 1 ? "#dff6ff" : col[1], sz: 2 });
  }
  function speedFx(p, dirv) {
    var col = ELEM_COL.K, i;
    for (i = 0; i < 2; i++) G.fx.push({ k: "wisp", x: p.x - dirv * rnd(0, 6), y: p.y - rnd(2, 26), vx: -dirv * rnd(1.5, 3), len: 12 + (R() * 12 | 0), life: 8, max: 8, col: i ? "#ffffff" : col[1] });
  }
  /* 콤보 게이지: 맞힐 때마다 차요(마무리는 많이). 가득 차면 20초(1200틱) 공격 UP, 그동안 게이지가 줄어들고 끝나면 0부터 다시. 버프 중엔 안 차요 */
  function gaugeAdd(h) {
    if (G.buff > 0 || !G.player) return;
    var g = h.g !== undefined ? h.g : (h.kind && h.kind !== "light" ? 7 : 5);
    G.gauge = Math.min(100, G.gauge + g);
    if (G.gauge >= 100) startBuff();
  }
  function startBuff() {
    var p = G.player; G.buff = G.buffMax = 1200; G.gauge = 100;
    popText(p.x, p.y - 74, "공격 UP!", 2); sfx.play("powerup");
    G.fx.push({ k: "ring", x: p.x, y: p.y - 4, r: 3, life: 14, max: 14, dr: 4 });
  }
  function popText(wx, wy, txt, lvl) {
    if (!stageEl) return;
    var el = document.createElement("div");
    el.className = "ptxt" + (lvl === 2 ? " big" : lvl === 1 ? " mid" : "");
    el.textContent = txt;
    el.style.left = ((wx - G.cam) * u) + "px"; el.style.top = (wy * u) + "px";
    el.style.setProperty("--rot", (rnd(-14, 14) | 0) + "deg");
    var box = document.getElementById("fxtext"); while (box.children.length > 5) box.removeChild(box.firstChild);
    box.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 650);
  }

  /* ---------- 기술 실행 ---------- */
  function beginMove(e, id) {
    var mv = (e.moves || MV)[id];
    e.move = mv; e.mid = id; e.mf = 0; e.mseq = ++G.mseq; e.hits = {}; e.state = "attack"; e.sf = 0; e.jumped = false;
    e.vy = 0; e.moving = false; e.hold = 0; e.held = false;
    if (e !== G.player) G.lastAtkStart = G.ct;
    startBlend(e, 3);
  }
  function endMove(e) {
    e.move = null; e.state = "idle"; e.sf = 0; e.lastEnd = G.ct; e.jumped = false; startBlend(e, 4);
    if (e !== G.player) {
      var c = e.def.cool; e.cool = rnd(c[0], c[1]) * (e.def.boss && e.hp < e.maxhp * 0.5 ? 0.6 : e.def.boss ? 1 : e.pers.cool);
      e.lastAtk = G.ct;
      if (!e.def.boss && R() < e.pers.wary) e.retreat = rnd(26, 46) | 0;   // 치고 빠지기
    }
  }
  function runMove(e) {
    var mv = e.move, i;
    /* 공격 예고: 적은 휘두르기 직전 자세에서 잠깐 멈춰 떨어요(플레이어가 보고 피할 시간). 연결 공격·플레이어는 해당 없음 */
    if (e !== G.player && mv.th) {
      if (e.hold > 0) { e.hold--; e.vx = 0; return; }
      if (!e.held && e.mf === mv.tell[1] - 1) { e.held = true; e.hold = Math.round(mv.th * e.pers.hold * (e.def.boss ? 1 : (e.hp < e.maxhp * 0.5 ? 0.85 : 1))); if (e.hold > 0) { e.hold--; e.vx = 0; return; } }
    }
    if (!(e.jumped && mv.land && e.mf >= mv.land - 1)) e.mf++;
    if (mv.jump && e.mf === mv.jump.f && !e.jumped) { e.jumped = true; e.vz = mv.jump.vz; e.vx = e.face * mv.jump.vx; }
    if (e.jumped) {
      e.vz -= GRAV; e.z += e.vz;
      if (e.z <= 0 && e.vz < 0) {
        e.z = 0; e.vz = 0; e.vx *= 0.15; e.jumped = false; if (mv.land && e.mf < mv.land) e.mf = mv.land;
        dust(e.x, e.y, 6, 1.4); sfx.play("thud"); G.shake = Math.max(G.shake, 2);
        if (mv.shock) {
          G.fx.push({ k: "shock", x: e.x, y: e.y, r: 4, life: 22, max: 22 }); G.shake = Math.max(G.shake, 8); sfx.play("slam"); dust(e.x, e.y, 14, 2.4);
        }
      }
    } else if (mv.vel) {
      var on = false;
      for (i = 0; i < mv.vel.length; i++) { var v = mv.vel[i]; if (e.mf >= v.f0 && e.mf <= v.f1) { e.vx = v.vx * e.face; on = true; } }
      if (!on) e.vx *= 0.7;
    } else e.vx *= 0.7;
    if (mv.sfx) for (i = 0; i < mv.sfx.length; i++) if (mv.sfx[i][0] === e.mf) sfx.play(mv.sfx[i][1]);
    var h0 = mv.hits && mv.hits[0];
    if (h0 && h0.sp >= 2) {
      if (e.mf === h0.f0) setSq(e, h0.sp >= 3 ? 1.14 : 1.08, h0.sp >= 3 ? 0.9 : 0.95, 6);                       // 타격 순간 늘어남
      if (e === G.player && h0.sp >= 3 && e.mf >= h0.f0 - 3 && e.mf < h0.f0) { e.x -= e.face * 0.7; if (e.mf === h0.f0 - 2) setSq(e, 1.05, 0.93, 4); }   // 큰 기술 직전 웅크림(예비동작)
      if (e.mf >= h0.f0 - 1 && e.mf <= h0.f1 + 2 && (e.mf & 1) === 0 && e.J) G.ghosts.push({ sp: e.sp, J: e.J, look: e.look, face: e.face, life: 7, max: 7, tint: e === G.player ? (h0.fin ? "R" : (h0.limb && h0.limb.charAt(1) === "f" ? "K" : "P")) : "E" });
    }
    // 적 연속 공격
    if (e !== G.player && mv.next && e.mf === mv.len - 10) {
      var p = G.player;
      if (R() < mv.nextP && Math.abs(p.x - e.x) < 44 && Math.abs(p.y - e.y) < 9 && p.state !== "down") { e.face = p.x >= e.x ? 1 : -1; beginMove(e, mv.next); return; }
    }
    if (e.mf >= mv.len) endMove(e);
  }

  /* ---------- 자세 계산 ---------- */
  function computePose(e) {
    var p, t = e.t;
    switch (e.state) {
      case "attack": p = M.sample(e.move.keys, Math.min(e.mf, e.move.len)); break;
      case "dash": p = M.poses.dash; break;
      case "roll": { p = M.P({ hy: 9.5, tor: 36, nk: 14, ff: [3, 10], bf: [-2, 9], fh: [5, 13], bh: [1, 11], dy: 7 }); p.rot = -360 * M.ease(Math.min(1, e.sf / (HERO().evade.len * 0.92)), "io"); break; }
      case "hurt": p = e.sf < 4 ? M.poses.hurt2 : M.poses.hurt; break;
      case "down":
        if (e.ph === "air") { p = M.P({}); var a = M.poses.air; for (var k in a) p[k] = a[k]; p.rot = -clamp(e.af * (e.launched ? 11 : 6), 0, e.launched ? 165 : 90); p.dy = 0; }
        else if (e.ph === "getup") p = M.sample(M.getup, e.sf);
        else p = M.poses.lie;
        break;
      default: p = e.moving ? M.poses.walk(e.walkPh) : M.poses.idle(t + e.id * 17);
    }
    if (e.bl > 0 && e.bt < e.bl && e.bf) { e.bt++; p = M.mix(e.bf, p, M.ease(e.bt / e.bl, "io")); }
    return p;
  }
  function finalize(e) {
    e.pose = computePose(e);
    e.J = gfx.solve(e.look, e.pose, e.x, e.y, e.z, e.face);
    e.sp = B.spr.compute(e);
  }

  /* ---------- 타격 ---------- */
  function foes(a) {
    if (a === G.player) return G.ents;
    return [G.player];
  }
  function hittable(t) {
    if (t.invuln > 0) return false;
    if (t.state === "down") return t.ph === "air" && t !== G.player;
    return true;
  }
  function strike(a) {
    var mv = a.move; if (!mv || a.state !== "attack") return;
    for (var hi = 0; hi < mv.hits.length; hi++) {
      var h = mv.hits[hi];
      if (a.mf < h.f0 || a.mf > h.f1) continue;
      var tg = foes(a), any = false;
      for (var i = 0; i < tg.length; i++) {
        var t = tg[i];
        if (t === a || !hittable(t)) continue;
        var key = t.id + ":" + hi, last = a.hits[key];
        if (last !== undefined && !(h.rehit && a.mf - last >= h.rehit)) continue;
        var rel = (t.x - a.x) * (h.back ? -a.face : a.face);
        if (h.both) rel = Math.abs(t.x - a.x);
        var tw = t.def.w, rk = a.def && a.def.reachK || 1;   // v30: 줄인 보스는 팔 길이(공격 거리)도 같은 비율로 줄여요
        if (rel + tw < h.x0 * rk || rel - tw > h.x1 * rk) continue;
        if (Math.abs(t.y - a.y) > h.dy + (h.aoe ? 0 : 0)) continue;
        var z0 = a.z + (h.z0 === undefined ? 0 : h.z0), z1 = a.z + (h.z1 === undefined ? 44 : h.z1);
        if (t.z > z1 || t.z + (t.def.spr ? 56 : 36 * t.look.S) < z0) continue;
        a.hits[key] = a.mf;
        applyHit(a, t, h);
        any = true;
      }
    }
  }
  function applyHit(a, t, h) {
    var isP = t === G.player, dir = h.both ? (t.x >= a.x ? 1 : -1) : (h.back ? -a.face : a.face);
    var hdm = (a === G.player && G.buff > 0) ? Math.round(h.dmg * 1.5) : h.dmg;   // 공격 UP: 피해 x1.5
    var dmg = (isP && G.god) ? 0 : hdm;
    t.hp = Math.max(0, t.hp - dmg);
    var killed = t.hp <= 0 && !(isP && G.god);
    if (isP && G.god && t.hp <= 0) t.hp = 1;
    var size = Math.max(h.sp, killed ? 3 : 0), fin = !!h.fin, boss = !!t.def.boss, ls = Math.min(3, size);
    var elem = isP ? "E" : (h.limb && h.limb.charAt(1) === "f" ? "K" : "P");
    /* 타격감: 무게별 히트스톱(멈춤)·번쩍임·찌그러짐. 가벼운 타격은 거의 안 흔들고, 무거운 타격·마무리·KO에서만 화면이 살짝 떨려요 */
    var HS = [0, 3, 5, 8][ls]; if (fin) HS = 11; if (killed) HS += boss ? 10 : 3; if (isP) HS = Math.max(HS, 5);
    var lastFoe = killed && !isP && !boss && G.wst === "fight" && !G.queue.length && G.ents.every(function (o) { return o === t || o.hp <= 0 || o.dying; });
    if (lastFoe) HS += 4;                       // 웨이브 마지막 적 KO: 한 박자 더 멈춤
    G.hitstop = Math.min(16, Math.max(G.hitstop, HS)); t.shk = HS;
    t.flashT0 = G.tick; t.flashW = fin || ls >= 3 ? 3 : 2;   // 처음 2~3틱만 하얗게, 이어서 따뜻한 색으로 식어요(하얀 실루엣으로 굳지 않게)
    t.flashUntil = G.tick + (fin ? 12 : ls >= 3 ? 9 : ls === 2 ? 6 : 5) + (killed && boss ? 6 : 0);
    var sk = [0, 0, 1.1, 3][ls] + (killed ? 1 : 0); if (fin) sk = 4.6; if (killed && boss) sk = 6.5; if (isP) sk = Math.max(sk, 1.4 + ls * 0.8); if (lastFoe) sk = Math.max(sk, 3.4);
    if (sk > 0) { G.shake = Math.min(7, Math.max(G.shake, sk)); G.shakeDir = dir; }
    if (isP) G.hurtUntil = G.tick + 16 + ls * 3;   // 맞았을 때 화면 가장자리가 붉게
    var sqv = fin ? [0.72, 1.26, 13] : ls >= 3 ? [0.78, 1.2, 10] : ls === 2 ? [0.84, 1.14, 9] : [0.89, 1.1, 8];
    setSq(t, sqv[0], sqv[1], sqv[2]);
    setSq(a, ls >= 3 ? 1.14 : 1.07, ls >= 3 ? 0.9 : 0.95, 7);
    G.fxGy = t.y;
    // 불꽃 위치
    var chest = [t.x - dir * 3, t.y - t.z - chestH(t, a, h)];
    var sx = chest[0], sy = chest[1];
    if (a.def.spr && !h.aoe) { sx = t.x - dir * 7; }
    spark(sx, sy, fin ? 3 : size, size >= 3 || killed, dir, elem, fin, killed);
    if (size >= 2) G.fx.push({ k: "shock", x: t.x, y: t.y, r: 4, dr: size >= 3 ? 5.4 : 3.6, life: size >= 3 ? 20 : 12, max: size >= 3 ? 20 : 12, col: ELEM_COL[elem] });
    if (size >= 2 || elem === "K") groundFx(t.x, t.y, dir, elem, size >= 3 ? 8 : size === 2 ? 5 : 3, size >= 3);
    dust(t.x, t.y, ls >= 3 ? 7 : ls === 2 ? 4 : 2, ls >= 3 ? 1.6 : 0.8);
    if (fin || (killed && boss)) { G.zoom = fin ? 0.036 : 0.05; G.zoomAt = [sx - G.cam, sy]; G.slowT = Math.max(G.slowT, fin ? 10 : 26); }
    else if (lastFoe) { G.zoom = Math.max(G.zoom, 0.03); G.zoomAt = [sx - G.cam, sy]; G.slowT = Math.max(G.slowT, 18); }   // 마지막 적: 짧은 슬로모션
    else if (ls >= 3) { G.zoom = Math.max(G.zoom, killed ? 0.022 : 0.013); G.zoomAt = [sx - G.cam, sy]; }
    if (fin) { G.inv = 3; G.invAt = [sx - G.cam, sy]; }
    if (fin || (killed && boss)) G.flashS = fin ? 3 : 4;
    sfx.hit(ls, elem, fin, killed);
    if (fin) popText(sx, sy - 66, "피니시!", 2); else if (killed && boss) popText(sx, sy - 66, "KO!", 2);
    var nsc = fin ? 3 : ls >= 3 ? 3 : 2 + Math.min(0.9, G.combo * 0.08); if (isP) nsc = 2.4;
    addNum(Math.round(t.x), Math.round(t.y - t.z - bodyH(t) - (G.combo & 1) * 9), hdm, elem === "E" ? "E" : elem, nsc, fin);
    if (a === G.player) { gaugeAdd(h); G.combo++; G.comboT = 100; if (G.combo > G.maxCombo) G.maxCombo = G.combo; G.target = t; G.targetT = 200; }
    if (isP) { G.combo = 0; sfx.play("hurt"); a.hitPlayer = (a.hitPlayer || 0) + 1; }
    // 반응
    if (t.def.boss) { bossReact(t, dir, h, killed); return; }
    var air = t.state === "down" && t.ph === "air";
    if (air) {
      t.juggle++;
      if (t.juggle <= 4) { t.vz = Math.max(t.vz, 0) + Math.max(1.2, (h.kz || 1.6) * 0.7); t.vx = dir * (h.kb || 2) * 0.6; t.af = Math.max(0, t.af - 4); }
    } else if (h.kind === "light" && !killed) hurt(t, dir, h);
    else knockdown(t, dir, fin ? { kb: (h.kb || 3) * 1.3, kz: (h.kz || 2.2) * 1.25, kind: "launch" } : h);
  }
  function bossReact(t, dir, h, killed) {
    if (t.state === "down") return;
    t.poise -= h.kind === "light" ? h.dmg * 1.6 : h.dmg * 2.6;
    var tired = t.move && t.move.tired && t.mf >= t.move.tired[0];
    if (killed) { knockdown(t, dir, { kb: 5, kz: 3.2, kind: "launch" }); return; }
    if (tired && h.kind !== "light") { knockdown(t, dir, h); t.poise = 70; return; }
    if (t.state === "attack" && !tired) { t.vx += dir * 0.3; return; }
    if (t.poise <= 0) { knockdown(t, dir, h); t.poise = 70; return; }
    if (h.kind === "light" || h.kind) { t.move = null; t.state = "hurt"; t.sf = 0; t.stun = 9; t.vx = dir * 0.8; t.bl = 0; }
  }
  function hurt(t, dir, h) {
    t.move = null; t.state = "hurt"; t.sf = 0; t.stun = h.stun || 14; t.vx = dir * (h.kb || 2) * 1; t.bl = 0; t.hold = 0; t.held = false; t.face = -dir; t.chain = ""; t.q = null; t.qn = null; t.dashReq = null;
  }
  function knockdown(t, dir, h) {
    t.move = null; t.state = "down"; t.ph = "air"; t.sf = 0; t.af = 0; t.vz = (h.kz || 2.2); t.vx = dir * (h.kb || 3); t.face = -dir; t.hold = 0; t.held = false;
    t.juggle = 0; t.bounced = false; t.launched = h.kind === "launch"; t.slam = h.kind === "slam"; t.bl = 0; t.chain = ""; t.q = null; t.qn = null; t.dashReq = null;
    t.z = Math.max(t.z, 0.01); t.vy = 0;
    if (t.hp <= 0) { t.dying = true; sfx.play("ko"); }
  }
  function updDown(e) {
    e.sf++;
    if (e.ph === "air") {
      e.af++; e.vz -= GRAV; e.z += e.vz;
      if (e.z <= 0 && e.vz < 0) {
        dust(e.x, e.y, e.slam ? 12 : 6, e.slam ? 2 : 1.2); sfx.play(e.slam ? "slam" : "thud");
        G.shake = Math.max(G.shake, e.slam ? 5 : e.launched ? 2.4 : 1.2); G.shakeDir = e.vx >= 0 ? 1 : -1;
        if (e.launched && !e.bounced) G.hitstop = Math.max(G.hitstop, 3);   // 떨어질 때 살짝 멈칫
        if (e.launched || e.slam) G.fx.push({ k: "shock", x: e.x, y: e.y, r: 3, dr: 3, life: 12, max: 12, col: ELEM_COL.P });
        if (e.slam) { G.hitstop = Math.max(G.hitstop, 6); G.fx.push({ k: "ring", x: e.x, y: e.y - 2, r: 3, life: 10, max: 10, dr: 3 }); }
        if (!e.bounced && Math.abs(e.vz) > 1.6) { e.bounced = true; e.z = 0.01; e.vz = -e.vz * (e.launched ? 0.42 : 0.34); e.slam = false; e.vx *= 0.6; }
        else {
          e.z = 0; e.vz = 0; e.ph = "lie"; e.sf = 0; e.vx *= 0.5; startBlend(e, 4);
          e.lieT = e.dying ? 60 : (e === G.player ? 34 : 38);
          if (e.hp <= 0) e.dying = true;
        }
      }
      if ((e.launched || Math.abs(e.vx) > 3) && (e.af & 1) === 0 && e.J) G.ghosts.push({ sp: e.sp, J: e.J, look: e.look, face: e.face, life: 8, max: 8 });
      e.x += e.vx; e.vx *= 0.985;
    } else if (e.ph === "lie") {
      e.vx *= 0.8; e.x += e.vx; if (Math.abs(e.vx) > 1.3 && e.sf % 3 === 0) dust(e.x - Math.sign(e.vx) * 4, e.y, 1, 0.6);
      if (e.dying) { if (e.sf > e.lieT) e.gone = true; }
      else if (e.sf >= e.lieT) { e.ph = "getup"; e.sf = 0; e.invuln = 40; startBlend(e, 2); }
    } else if (e.ph === "getup") {
      if (e.sf >= 24) { e.state = "idle"; e.sf = 0; e.invuln = Math.max(e.invuln, 10); startBlend(e, 3); if (e !== G.player) { e.cool = rnd(40, 80); if (R() < 0.3) e.retreat = rnd(30, 60) | 0; } }
    }
  }

  /* ---------- 플레이어 ---------- */
  function matchTokens(q, kind) {
    var buf = input.buf, i, arr = [];
    for (i = 0; i < buf.length; i++) {
      var k = buf[i].k;
      if ((kind === "JK" || kind === "UD") && (k === "L" || k === "R")) continue;
      if (kind === "DP" && (k === "U" || k === "D")) continue;
      if (buf[i].t <= q.t) arr.push(buf[i]);
    }
    var n = arr.length - 1;
    while (n >= 0 && !(arr[n].t === q.t && arr[n].k === q.b)) n--;
    if (n < 0) return false;
    if (kind === "UD") {
      return n >= 2 && arr[n - 1].k === "D" && arr[n - 2].k === "U" && q.t - arr[n - 1].t <= 30 && arr[n - 1].t - arr[n - 2].t <= 30;
    }
    if (kind === "JK") {
      return n >= 2 && arr[n - 1].k === "U" && arr[n - 2].k === "D" && q.t - arr[n - 1].t <= 30 && arr[n - 1].t - arr[n - 2].t <= 30;
    }
    return n >= 2 && (arr[n - 1].k === "L" || arr[n - 1].k === "R") && arr[n - 1].k === arr[n - 2].k && arr[n - 1].t - arr[n - 2].t <= 18 && q.t - arr[n - 1].t <= 34;
  }
  function startAttack(p) {
    var q = p.q, b = q.b, id;
    p.q = p.qn || null; p.qn = null; p.dashReq = null;   // 눌러둔 다음 입력이 하나 더 있으면 이어서 꺼내요 (공격이 길어져도 빠르게 누른 연타가 안 사라짐)
    if (input.held.L && !input.held.R) p.face = -1; else if (input.held.R && !input.held.L) p.face = 1;
    var hd = HERO(), sps = hd.specials, si;
    for (si = 0; si < sps.length && !id; si++) if (b === sps[si].btn && matchTokens(q, sps[si].pattern === "DU" ? "JK" : sps[si].pattern === "UD" ? "UD" : "DP")) { id = sps[si].move; p.chain = ""; }
    if (!id) {
      var cont = (p.state === "attack" || G.ct - p.lastEnd <= 27) && p.chain.length > 0 && p.chain.length < hd.maxChain, c = cont ? p.chain + b : b;
      if (cont && !hd.moves[c]) c = b;   // 이어지는 기술이 없으면 새로 시작
      p.chain = c; id = c;
    }
    beginMove(p, id);
    G.lastMoveName = p.moves[id].name;
  }
  function startDash(p) {
    var d = p.dashReq.dir; p.dashReq = null; p.dashCd = 12;
    p.state = "dash"; p.sf = 0; p.move = null; p.dd = d; p.invuln = 14; p.chain = "";
    if (d === "L") p.face = -1; if (d === "R") p.face = 1;
    startBlend(p, 2); sfx.play("dash"); dust(p.x, p.y, 7, 2); groundFx(p.x, p.y, d === "L" ? 1 : -1, "K", 4, false);
  }
  function startRoll(p) {
    p.evReq = null; p.evCd = HERO().evade.cd; p.state = "roll"; p.sf = 0; p.move = null; p.chain = ""; p.q = null; p.qn = null; p.dashReq = null;
    p.rd = -p.face; p.invuln = Math.max(p.invuln, HERO().evade.invuln); p.vy = 0; p.jumped = false;
    startBlend(p, 2); sfx.play("dash"); dust(p.x, p.y, 9, 2.2); groundFx(p.x, p.y, -p.rd, "K", 5, false);
    G.fx.push({ k: "ring", x: p.x, y: p.y - 4, r: 2, life: 8, max: 8, dr: 3 });
  }
  function updPlayer(p) {
    var inp = input.held, i;
    p.t++; p.sf++;
    if (p.invuln > 0) p.invuln--;
    if (p.flash > 0) p.flash--;
    if (p.shk > 0) p.shk--;
    if (p.dashCd > 0) p.dashCd--;
    if (p.evCd > 0) p.evCd--;
    if (p.evReq && G.ct - p.evReq.t > 12) p.evReq = null;
    if (p.q && G.ct - p.q.t > 38) p.q = null; if (p.qn && G.ct - p.qn.t > 38) p.qn = null;
    if (p.dashReq && G.ct - p.dashReq.t > 10) p.dashReq = null;
    p.moving = false;
    switch (p.state) {
      case "idle": {
        var mx = (inp.R ? 1 : 0) - (inp.L ? 1 : 0), my = (inp.D ? 1 : 0) - (inp.U ? 1 : 0);
        p.vx = mx * 1.4 * (my ? 0.86 : 1); p.vy = my * 1.0;
        if (mx) p.face = mx;
        p.moving = !!(mx || my);
        if (p.moving) p.walkPh += 0.2;
        if (p.evReq && p.evCd <= 0) startRoll(p);
        else if (p.dashReq && p.dashCd <= 0) startDash(p);
        else if (p.q) startAttack(p);
        break;
      }
      case "attack": {
        runMove(p);
        if (p.state !== "attack") break;
        var mv = p.move, cx = mv.cancel >= 0 ? mv.cancel : mv.len - 10;
        if (p.evReq && p.evCd <= 0 && !mv.air && p.mf >= Math.min(cx, mv.len * 0.6)) { startRoll(p); break; }
        if (p.dashReq && p.dashCd <= 0 && !mv.air && p.mf >= Math.min(cx, mv.len * 0.6)) { startDash(p); break; }
        if (p.q && mv.cancel >= 0 && p.mf >= mv.cancel && !mv.air) startAttack(p);
        break;
      }
      case "dash": {
        var sp = p.dd === "L" || p.dd === "R" ? 5.4 : 3.4, k = 1 - p.sf / 20;
        p.vx = p.dd === "L" ? -sp * k : p.dd === "R" ? sp * k : 0;
        p.vy = p.dd === "U" ? -sp * k : p.dd === "D" ? sp * k : 0;
        if (p.sf % 3 === 0) G.ghosts.push({ sp: p.sp, J: p.J, look: p.look, face: p.face, life: 9, max: 9 });
        if (p.sf === 2 || p.sf === 8) dust(p.x, p.y, 2, 0.8);
        if (p.sf % 2 === 0) speedFx(p, p.dd === "L" ? -1 : 1);
        if (p.evReq && p.evCd <= 0 && p.sf >= 4) { startRoll(p); break; }
        if (p.q && p.sf >= 2) { startAttack(p); break; }
        if (p.sf >= 17) { p.state = "idle"; p.sf = 0; p.lastEnd = G.ct; startBlend(p, 3); }
        break;
      }
      case "roll": {
        var rk = p.sf / HERO().evade.len, rs = HERO().evade.speed * Math.pow(Math.max(0, 1 - rk), 0.85);
        p.vx = p.rd * rs; p.vy = 0;
        p.z = Math.sin(Math.PI * Math.min(1, rk * 1.15)) * 6;
        if (p.sf % 3 === 0) G.ghosts.push({ sp: p.sp, J: p.J, look: p.look, face: p.face, life: 10, max: 10 });
        if (p.sf === 4 || p.sf === 12) dust(p.x, p.y, 2, 0.9);
        if (p.sf % 2 === 0) speedFx(p, p.rd);
        if (p.sf >= HERO().evade.len - 8 && p.q) { p.z = 0; startAttack(p); break; }
        if (p.sf >= HERO().evade.len) { p.state = "idle"; p.sf = 0; p.z = 0; p.lastEnd = G.ct; startBlend(p, 3); dust(p.x, p.y, 4, 1.2); }
        break;
      }
      case "hurt":
        p.vx *= 0.82; if (p.sf % 3 === 1 && Math.abs(p.vx) > 0.9) dust(p.x - Math.sign(p.vx) * 3, p.y, 1, 0.5); if (p.sf >= p.stun) { p.state = "idle"; p.sf = 0; p.invuln = 24; startBlend(p, 3); }
        break;
      case "down": updDown(p); break;
    }
    if (p.state !== "down") { p.x += p.vx; p.y += p.vy; }
    p.y = clamp(p.y, Y0, Y1);
    p.x = clamp(p.x, G.cam + 12, G.cam + W - 12);
    finalize(p);
    if (p.state === "attack") strike(p);
  }

  /* ---------- 적 ---------- */
  function updEnemy(e) {
    var p = G.player, d = e.def, spd = d.spd;
    e.t++; e.sf++;
    if (e.invuln > 0) e.invuln--;
    if (e.flash > 0) e.flash--;
    if (e.shk > 0) e.shk--;
    e.moving = false;
    switch (e.state) {
      case "attack": runMove(e); break;
      case "hurt":
        e.vx *= 0.8; if (e.sf % 3 === 1 && Math.abs(e.vx) > 0.9) dust(e.x - Math.sign(e.vx) * 3, e.y, 1, 0.5);
        if (e.sf >= e.stun) {
          e.state = "idle"; e.sf = 0; e.cool = Math.max(e.cool, 26); startBlend(e, 3);
          if (!d.boss && R() < (e.hp < e.maxhp * 0.4 ? 0.5 : e.hp < e.maxhp * 0.7 ? 0.12 : 0)) e.retreat = rnd(40, 75) | 0;   // 많이 맞으면 물러나 숨 고르기
        }
        break;
      case "down": updDown(e); break;
      default: ai(e, p, d, spd);
    }
    if (e.state !== "down") e.x += e.vx;
    e.y = clamp(e.y + e.vy, Y0 - 2, Y1 + 2);
    if (e.entered) e.x = clamp(e.x, G.cam + 8, G.cam + W - 8);
    finalize(e);
    if (e.state === "attack") strike(e);
  }
  /* 적 AI: 공격권(토큰) — 동시에 휘두르는 적은 최대 2명(체력이 35% 아래면 1명), 한 명이 시작하면 22틱은 다른 적이 못 시작해요.
     공격권이 없는 적은 바로 앞에서 어슬렁거리며 기다리고, 나머지는 바깥 고리에서 돌아요. (MengTo/Skills tune-enemy-ai·pixel-game '공격 토큰' 아이디어 참고) */
  function tokenFree(e) {
    if (e.def.boss) return true;
    var p = G.player, cap = p.hp < p.maxhp * 0.35 ? 1 : 2, n = 0, i;
    for (i = 0; i < G.ents.length; i++) { var o = G.ents[i]; if (o !== e && o.state === "attack" && o.hp > 0) n++; }
    return n < cap && G.ct - G.lastAtkStart >= 22;
  }
  function ai(e, p, d, spd) {
    e.vx = 0; e.vy = 0;
    if (e.cool > 0) e.cool--;
    var dx = p.x - e.x, dy = p.y - e.y, ad = Math.abs(dx), ps = e.pers;
    if (!e.entered) {
      var dir = e.x < G.cam + W / 2 ? 1 : -1;
      e.vx = dir * spd * 1.6; e.face = dir; e.moving = true; e.walkPh += 0.16;
      if (e.x > G.cam + 14 && e.x < G.cam + W - 14) e.entered = true;
      return;
    }
    if (!d.boss) spd *= ps.spd;
    if (e.sideLock > 0) e.sideLock--; else if (ad > 14) e.side = e.x < p.x ? -1 : 1;
    var pDown = p.hp <= 0 || p.state === "down";
    var retreating = e.retreat > 0; if (retreating) e.retreat--;
    var eng = G.engaged.indexOf(e) >= 0 && !pDown && !retreating;
    var tx, ty, speed = spd, wait = false;
    if (eng) {
      wait = !d.boss && (e.cool > 14 || !tokenFree(e));          // 쉬는 중·공격권 없음: 사정거리 바로 밖에서 서성
      tx = p.x + e.side * (d.range * 0.85 + (wait ? Math.sin(e.t * 0.05 + e.id) * 2 : 0));
      ty = p.y + (d.boss ? 0 : e.oy * 0.3);
      if (wait) { speed = Math.abs(tx - e.x) < 14 ? spd * 0.7 : spd; ty = p.y + e.oy * 0.3 + (e.id & 1 ? 4 : -4); }
    } else if (retreating) {
      tx = p.x + e.side * (d.ring + 34); ty = p.y + e.oy * 3; speed = spd * 0.85;
    } else { tx = p.x + e.side * (d.ring + e.slot * 22); ty = p.y + e.oy * 2.2 + (e.slot & 1 ? 15 : -15) * (e.slot ? 1 : 0); speed = spd * 0.6; }
    ty = clamp(ty, Y0, Y1); tx = clamp(tx, G.cam + 24, G.cam + W - 24);
    var mx = tx - e.x, my = ty - e.y;
    if (Math.abs(mx) > 3) e.vx = Math.sign(mx) * Math.min(speed, Math.abs(mx));
    if (Math.abs(my) > 2) e.vy = Math.sign(my) * Math.min(speed * 0.7, Math.abs(my));
    e.moving = !!(e.vx || e.vy);
    if (e.moving) e.walkPh += 0.15 * (speed / 0.8 + 0.4);
    if (e.state === "idle") e.face = p.x >= e.x ? 1 : -1;
    if (!eng || e.cool > 0 || wait) return;
    var aligned = Math.abs(dy) <= (d.boss ? 7 : 6);
    if (d.boss && d.style === "quick") {
      // 비서실장: 멀리 있으면 파고들고, 가까우면 빠른 잽 연타. 공격 사이 쉬는 시간이 짧아요.
      if (!aligned) return;
      var rq = R(), pq = e.hp < e.maxhp * 0.5;
      if (ad > 96) beginMove(e, rq < 0.8 ? "sd" : "sj");
      else if (ad < 60) beginMove(e, rq < 0.78 ? "sj" : "sd");
      else beginMove(e, rq < 0.55 ? "sd" : "sj");
      if (e.move) { sfx.play("whoosh"); e.cool = pq ? 10 : 18; }
      return;
    }
    if (d.boss) {
      if (!aligned) return;
      var r = R(), ph2 = e.hp < e.maxhp * 0.5;
      if (ad > 118) { beginMove(e, r < (ph2 ? 0.75 : 0.55) ? "bch" : "bj"); }
      else if (ad < 70) { beginMove(e, r < 0.55 ? "bj" : "bh1"); }
      else if (r < 0.02 * (ph2 ? 2 : 1) * 3) beginMove(e, "bch");
      if (e.move) { sfx.play("roar"); e.cool = ph2 ? 22 : 34; }
      return;
    }
    if (!tokenFree(e)) return;
    if (e.type === "kicker" && ad > 62 && ad < 150 && aligned && R() < 0.03) { beginMove(e, "fly"); return; }
    if (aligned && ad <= d.range + 4) {
      beginMove(e, d.atk || "tp");
    }
  }
  /* 가까이 붙을 적을 고르기: 가까운 순, 방금 공격한 적·소심한 적은 뒤로 미뤄서 돌아가며 덤벼요. 둘이 같은 쪽이면 한 명은 반대쪽으로 돌아가요(겹침 방지) */
  function calcEngaged() {
    var p = G.player, list = G.ents.filter(function (e) { return e.entered && e.state !== "down" && e.hp > 0 && e.retreat <= 0; });
    function score(e) { return Math.abs(e.x - p.x) + Math.abs(e.y - p.y) * 2 + (G.ct - e.lastAtk < 150 ? 170 : 0) + (e.pers.wary > 0.3 ? 25 : 0) - (e.pers.cool < 0.9 ? 15 : 0); }
    list.sort(function (a, b) { return score(a) - score(b); });
    G.engaged = [];
    var boss = list.filter(function (e) { return e.def.boss; });
    if (boss.length) G.engaged.push(boss[0]);
    var maxN = p.hp < p.maxhp * 0.35 ? 1 : 2, cnt = 0, i, first = null;
    for (i = 0; i < list.length && cnt < maxN; i++) {
      var e = list[i]; if (G.engaged.indexOf(e) >= 0) continue;
      if (first && e.side === first.side && e.sideLock <= 0 && Math.abs(e.y - first.y) < 14) { e.side = -e.side; e.sideLock = 150; }
      G.engaged.push(e); cnt++; if (!first) first = e;
    }
    var ring = list.filter(function (e) { return G.engaged.indexOf(e) < 0; }), L = 0, Rr = 0;
    ring.forEach(function (e) { if (e.side < 0) { e.slot = L++; } else { e.slot = Rr++; } });
    ring.forEach(function (e) {   // 돌아가는 성격: 적이 몰린 쪽의 반대편으로 슬금슬금 돌아가요
      var imb = e.side < 0 ? L - Rr : Rr - L; if (e.sideLock <= 0 && imb >= (e.pers.flank ? 2 : 3) && e.slot > 0) { e.side = -e.side; e.sideLock = 200; }
    });
  }
  function separate() {
    var a = G.ents, i, j;
    for (i = 0; i < a.length; i++) for (j = i + 1; j < a.length; j++) {
      var x = a[i], y = a[j];
      if (x.state === "down" || y.state === "down") continue;
      var dx = y.x - x.x, dy = y.y - x.y;
      if (Math.abs(dx) < 18 && Math.abs(dy) < 7) { var s = dx >= 0 ? 0.8 : -0.8; x.x -= s; y.x += s; if (Math.abs(dy) < 4) { var sy2 = dy > 0 ? 0.6 : dy < 0 ? -0.6 : (x.id < y.id ? 0.6 : -0.6); x.y -= sy2; y.y += sy2; } }
    }
    var p = G.player;
    if (p.state !== "down") for (i = 0; i < a.length; i++) {
      var e = a[i]; if (e.state === "down" || e.z > 4) continue;
      var ddx = e.x - p.x, ddy = e.y - p.y, rr = e.def.w + 4;
      if (Math.abs(ddx) < rr && Math.abs(ddy) < 4 && e.move === null) { e.x += (ddx >= 0 ? 0.5 : -0.5); }
    }
  }

  /* ---------- 웨이브 ---------- */
  /* 똘마니 10종(능력치는 모두 같음): 10개를 섞은 주머니에서 하나씩 꺼내서, 화면에 늘 여러 종류가 섞여 나와요 */
  function thugLook() {
    if (!G.thugBag || !G.thugBag.length) {
      var b = ((STAGE.chapter && STAGE.chapter.thugs) || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(), i, j, k;   // 장 데이터 thugs 로 나오는 똘마니 종류를 정해요
      for (i = b.length - 1; i > 0; i--) { j = (R() * (i + 1)) | 0; k = b[i]; b[i] = b[j]; b[j] = k; }
      G.thugBag = b;
    }
    var n = G.thugBag.pop(); return n === 1 ? "thug" : "thug" + n;
  }
  function spawnEnemy(type, side) {
    var e = mkEnt(type, side === "L" ? G.cam - 26 : G.cam + W + 26, rnd(Y0 + 6, Y1 - 6));
    e.side = side === "L" ? -1 : 1; e.face = side === "L" ? 1 : -1;
    if (type === "thug") e.spr = thugLook();
    e.pers = persFor(e); e.cool = rnd(45, 95);
    G.ents.push(e); finalize(e);
    if (e.def.boss) { sfx.play("roar"); G.shake = 6; }
    return e;
  }
  function startWave(i) {
    G.wave = i; G.wst = "fight"; G.spawnT = 0; G.bossSpawned2 = false;
    G.queue = STAGE.waves[i].spawns.slice();
    G.camMin = G.camMax = STAGE.locks[i];
    ui.banner(STAGE.waves[i].boss ? (STAGE.boss && STAGE.boss.warn || "경고! 보스 등장") : "웨이브 " + (i + 1) + " / " + (STAGE.waves.length - 1), STAGE.waves[i].boss ? "boss" : "");
  }
  function updWave() {
    var w = STAGE.waves[G.wave];
    if (G.wst === "intro") {
      G.wt++; if (G.wt === 1) ui.banner(STAGE.title, "");
      if (G.wt > 100) startWave(0);
    } else if (G.wst === "fight") {
      G.spawnT++;
      while (G.queue.length && G.spawnT >= G.queue[0][2]) { var s = G.queue.shift(); spawnEnemy(s[0], s[1]); }
      var alive = G.ents.filter(function (e) { return !e.gone; }).length;
      if (w.boss) {
        var b = G.ents.filter(function (e) { return e.def.boss; })[0];
        if (b && b.dying) {
          G.wst = "victory"; G.endT = 0; G.slowT = 70; G.flashS = 0; sfx.play("win");
          G.ents.forEach(function (o) { if (o !== b && o.hp > 0) { o.hp = 0; knockdown(o, o.x >= G.player.x ? 1 : -1, { kb: 4, kz: 3, kind: "knock" }); } });
          return;
        }
        if (b && !G.bossSpawned2 && b.hp < b.maxhp * 0.5 && b.hp > 0) { G.bossSpawned2 = true; spawnEnemy("thug", "L"); spawnEnemy("thug", "R"); ui.banner(STAGE.boss && STAGE.boss.rage || "보스가 화났다!", "boss"); sfx.play("roar"); }
      }
      if (!G.queue.length && alive === 0) waveClear(w);
    } else if (G.wst === "clear") {
      G.wt++;
    }
  }
  function waveClear(w) {
    if (w.boss) { G.wst = "victory"; G.endT = 0; G.slowT = 70; G.flashS = 0; sfx.play("win"); return; }
    G.wst = "clear"; G.wt = 0; G.camMax = STAGE.locks[G.wave + 1]; G.camMin = G.cam;
    sfx.play("go");
    if (w.drop) G.items.push({ x: G.cam + 192 + rnd(-30, 30), y: rnd(Y0 + 15, Y1 - 15), heal: 32 });
  }
  function updCamera() {
    var p = G.player;
    if (G.wst === "clear") {
      var target = clamp(p.x - 150, G.camMin, G.camMax);
      G.cam += clamp(target - G.cam, -3, 3.2) * 0.25 + (target > G.cam ? 0.2 : 0);
      if (G.cam > target) G.cam = target;
      if (G.cam < G.camMin) G.cam = G.camMin;
      G.camMin = Math.max(G.camMin, G.cam);
      if (G.cam >= G.camMax - 0.4) { G.cam = G.camMax; startWave(G.wave + 1); }
    } else {
      var t = STAGE.locks[G.wave];
      G.cam += (t - G.cam) * 0.1; if (Math.abs(t - G.cam) < 0.4) G.cam = t;
    }
  }

  function updFx() {
    var i;
    for (i = G.fx.length - 1; i >= 0; i--) {
      var f = G.fx[i]; f.life--;
      if (f.k === "dust") { f.x += f.vx; f.y += f.vy; f.vx *= 0.95; }
      else if (f.k === "deb") { f.x += f.vx; f.y += f.vy; f.vy += 0.25; }
      else if (f.k === "wisp") { f.x += f.vx; f.vx *= 0.9; }
      else if (f.k === "num") { f.y += f.vy; f.x += f.vx; f.vy *= 0.9; }
      else if (f.k === "dpuff") { f.x += f.vx; f.y += f.vy; f.vx *= 0.95; f.vy *= 0.96; }
      else if (f.k === "ring") f.r += f.dr;
      else if (f.k === "shock") f.r += f.dr || 4.2;
      else if (f.k === "heal") f.y -= 0.5;
      if (f.life <= 0) G.fx.splice(i, 1);
    }
    for (i = G.ghosts.length - 1; i >= 0; i--) { G.ghosts[i].life--; if (G.ghosts[i].life <= 0) G.ghosts.splice(i, 1); }
  }
  /* ---------- 한 프레임 ---------- */
  function step() {
    G.tick++; if (G.inv > 0) G.inv--;
    if (G.mode !== "play" || G.hitstop <= 0) G.ct++;   // 전투 시계: 히트스톱(멈춤) 동안은 안 가요 → 멈춤이 길어져도 입력 대기·콤보 이음 시간이 줄지 않아요
    if (G.mode === "title") { titleStep(); return; }
    if (G.mode === "story") { storyStep(); return; }
    if (G.mode !== "play") return;
    if (G.slowT > 0) G.slowT--;
    if (G.hitstop > 0) { G.hitstop--; if (G.shake > 0) G.shake *= 0.9; return; }
    G.time++;
    if (G.buff > 0) { G.buff--; G.gauge = G.buff / G.buffMax * 100; if (G.buff === 0) G.gauge = 0; }
    var p = G.player, qi;
    for (qi = 0; qi < G.ents.length; qi++) { var qe = G.ents[qi]; if (qe.sq && ++qe.sq.f >= qe.sq.len) qe.sq = null; }
    if (p.sq && ++p.sq.f >= p.sq.len) p.sq = null;
    updPlayer(p);
    var i;
    for (i = 0; i < G.ents.length; i++) updEnemy(G.ents[i]);
    if (G.tick % 12 === 0) calcEngaged();
    separate();
    for (i = G.ents.length - 1; i >= 0; i--) {
      var e = G.ents[i];
      if (e.gone) {
        G.ents.splice(i, 1);
        if (G.target === e) G.target = null;
      }
    }
    // 아이템
    for (i = G.items.length - 1; i >= 0; i--) {
      var it = G.items[i];
      if (Math.abs(it.x - p.x) < 14 && Math.abs(it.y - p.y) < 10 && p.hp > 0) {
        p.hp = Math.min(p.maxhp, p.hp + it.heal); G.items.splice(i, 1); sfx.play("pickup");
        G.fx.push({ k: "heal", x: p.x, y: p.y - 30, life: 30, max: 30 });
      }
    }
    updFx();
    if (G.comboT > 0) { G.comboT--; if (G.comboT === 0) G.combo = 0; }
    if (G.targetT > 0) G.targetT--;
    if (G.shake > 0) G.shake *= 0.86; if (G.shake < 0.3) G.shake = 0;
    if (G.flashS > 0) G.flashS--;
    if (G.zoom > 0.002) G.zoom *= 0.74; else G.zoom = 0;
    updWave();
    updCamera();
    // 승리 / 패배
    if (G.wst === "victory") { G.endT++; if (G.endT === 120) beginOutro(); }
    if (p.hp <= 0 && p.state === "down" && p.ph === "lie" && G.wst !== "victory") { G.overT++; if (G.overT === 1) sfx.play("lose"); if (G.overT > 50) endGame(false); }
    ui.hud();
  }
  /* ---------- 컷신(이야기 장면): 월드는 멈추지 않고 숨 쉬듯 움직이고, 글은 ui.story 가 겹쳐 보여줘요 ---------- */
  function storyStep() {
    G.tick++;
    var p = G.player; if (p) { p.t++; p.moving = false; if (p.state !== "idle") { p.state = "idle"; p.move = null; p.z = 0; } finalize(p); }
    var c = G.cut; if (c) for (var i = 0; i < c.length; i++) { c[i].t++; finalize(c[i]); }
    for (var j = 0; j < G.ents.length; j++) { G.ents[j].t++; }
    updFx();
    if (G.shake > 0) G.shake *= 0.86; if (G.shake < 0.3) G.shake = 0;
    if (G.flashS > 0) G.flashS--;
  }
  function beginStory(panels, done, scene) {
    G.cut = []; G.cutMap = {};
    if (scene && scene.boss) { var b = mkEnt("boss", G.cam + 306, 168); b.face = -1; b.hidden = true; G.cut.push(b); G.cutMap.boss = b; finalize(b); }
    G.mode = "story"; input.clear();
    ui.story.open(panels, function () { G.cut = []; G.cutMap = {}; done(); }, function (panel) { if (panel.show === "boss" && G.cutMap.boss) { G.cutMap.boss.hidden = false; G.shake = 3; sfx.play("roar"); } });
  }
  function beginOutro() {
    var c = STAGE.chapter, panels = c && c.outro;
    function fin() { endGame(true); }
    if (!panels || !panels.length || G.noStory) { fin(); return; }
    beginStory(panels, fin, null);
  }
  var titleHero, titleFoe;
  function titleStep() {
    var h = titleHero, f = titleFoe, ph = G.tick % 150;
    h.t++; f.t++;
    // 훈: 잽 동작(준비→맞히는 순간→거두기), 상대: 맞고 밀려났다 돌아오기
    var hf = ph < 20 ? -1 : ph < 34 ? Math.floor((ph - 20) / 14 * 5) : ph < 52 ? 7 : ph < 62 ? 8 : -1;
    if (hf < 0) h.sp = B.spr.make("hero", "idle", [3, 4, 5, 4][Math.floor(h.t / 12) % 4], h.x, h.y, 1);
    else h.sp = B.spr.make("hero", "jab", hf < 5 ? [2, 3, 4, 5, 6][hf] : hf, h.x, h.y, 1);
    if (ph >= 36 && ph < 80) {
      var k = (ph - 36) / 44; f.x = 304 + 11 * M.ease(Math.min(1, k * 3), "out") - 11 * M.ease(Math.max(0, (k - 0.6) / 0.4), "io");
      f.sp = B.spr.make("thug", "hit", ph < 40 ? 3 : ph < 48 ? 4 : ph < 60 ? 6 : 7, f.x, f.y, -1, ph < 52 ? -10 : -5);
    } else { f.x = 304; f.sp = B.spr.make("thug", "idle", (Math.floor(f.t / 6) + 4) % 9, f.x, f.y, -1); }
    if (ph === 33) {
      G.fxGy = undefined; spark(283, 165, 3, true, 1, "P", false, false); G.shake = 8; G.flashS = 3; G.fx.push({ k: "shock", x: 304, y: 192, r: 4, dr: 6, life: 20, max: 20, col: ELEM_COL.P }); groundFx(304, 192, 1, "P", 7, true);
    }
    f.flash = ph >= 33 && ph < 37 ? 1 : 0;
    updFx();
    if (G.shake > 0) G.shake *= 0.86; if (G.shake < 0.3) G.shake = 0;
    if (G.flashS > 0) G.flashS--;
  }
  function endGame(win) {
    G.mode = win ? "clear" : "over";
    if (win) { /* 기록 */ }
    ui.showEnd(win);
  }

  /* ---------- 새 게임 ---------- */
  function newGame(startWaveIdx, chapterId) {
    setChapter(chapterId || STAGE.id || 1);
    G.ents = []; G.fx = []; G.ghosts = []; G.items = []; G.hitstop = 0; G.shake = 0; G.flashS = 0; G.slowT = 0;
    G.combo = 0; G.maxCombo = 0; G.comboT = 0; G.gauge = 0; G.buff = 0; G.time = 0; G.overT = 0; G.endT = 0; G.target = null; G.targetT = 0; G.engaged = [];
    var s = startWaveIdx || 0;
    G.cam = STAGE.locks[s]; G.camMin = G.camMax = G.cam;
    G.player = mkEnt("hero", G.cam + 80, 170);
    G.player.hp = G.player.maxhp = 100;
    G.wave = s; G.wst = "intro"; G.wt = 0; G.mode = "play"; G.cut = []; G.cutMap = {};
    input.clear();
    ui.hideAll(); ui.hudReset();
    if (s > 0) { G.wt = 99; }
    finalize(G.player);
  }
  B.G = G; B.STAGE = STAGE;
  B.core = { step: step, setChapter: setChapter, beginStory: beginStory, storyStep: storyStep, newGame: newGame, mkEnt: mkEnt, finalize: finalize, spawnEnemy: spawnEnemy, setup: function (o) { canvas = o.canvas; ctx = o.ctx; layers = o.layers; stageEl = o.stage; titleHero = mkEnt("hero", 236, 192); titleFoe = mkEnt("thug", 304, 192); titleHero.face = 1; titleFoe.face = -1; titleStep(); }, setU: function (v) { u = v; },
    startAttack: startAttack, startDash: startDash, get EVADE_CD() { return B.hero.evade.cd; },  endGame: endGame, DEFS: DEFS, LIMB: LIMB, rnd: rnd, clamp: clamp, getTitle: function () { return [titleHero, titleFoe]; } };
  var ui = B.ui = B.ui || {};
})(window.B = window.B || {});

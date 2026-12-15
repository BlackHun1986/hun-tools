/* 골목 난투 - 영웅 정의 (데이터). 영웅을 추가하려면 B.defineHero({...}) 한 번만 더 부르면 돼요.
   엔진(game.js)은 현재 영웅의 moves / chains / specials / evade / stats / recipes 만 읽어요. */
(function (B) {
  "use strict";
  var BM = B.M, K = BM.K, P = BM.P, H = BM.H, poses = BM.poses;
  B.heroes = {};
  B.defineHero = function (def) {
    // look 이 객체면 겉모습(색·머리·코트)을 여기서 그대로 등록해요. 문자열이면 gfx.looks 의 기존 프리셋 이름.
    if (def.look && typeof def.look === "object") { B.gfx.looks["hero_" + def.id] = def.look; def.look = "hero_" + def.id; }
    B.heroes[def.id] = def; if (!B.hero) B.hero = def; return def;
  };
  B.setHero = function (id) { if (B.heroes[id]) B.hero = B.heroes[id]; return B.hero; };

  /* ===== 훈: 맨손 격투가 ===== */
  var M = {};
  /* ----- 영웅 ----- */
  M.P = { len: 20, cancel: 10, name: "잽",
    keys: [K(0, {}), K(3, { tor: -2, ox: -2, fh: [3, 23] }), K(5, { tor: 14, ox: 4, fh: [23, 25], ff: [10, 0] }, "out"), K(10, { tor: 12, ox: 4, fh: [22, 25], ff: [10, 0] }), K(20, {})],
    hits: [H({ f0: 5, f1: 8, x1: 27, dmg: 5, hs: 5, kb: 1.6, stun: 14, sp: 1, limb: "fh" })],
    vel: [{ f0: 3, f1: 6, vx: 1.4 }], smear: { f0: 5, f1: 9, limb: "fh" }, sfx: [[3, "whoosh"]] };
  M.PP = { len: 24, cancel: 12, name: "스트레이트",
    keys: [K(0, { tor: 12, ox: 4, fh: [22, 25], ff: [10, 0] }), K(4, { tor: -6, ox: -3, bh: [-3, 23], fh: [4, 22], ff: [9, 0], bf: [-8, 0] }),
      K(7, { tor: 22, ox: 5, bh: [24, 25], fh: [3, 22], ff: [13, 0], bf: [-9, 0] }, "out"), K(13, { tor: 20, ox: 5, bh: [23, 25], fh: [3, 22], ff: [13, 0], bf: [-9, 0] }), K(24, {})],
    hits: [H({ f0: 7, f1: 10, x1: 29, dmg: 6, hs: 6, kb: 2.2, stun: 16, sp: 1, limb: "bh" })],
    vel: [{ f0: 4, f1: 8, vx: 1.8 }], smear: { f0: 7, f1: 11, limb: "bh" }, sfx: [[4, "whoosh"]] };
  M.PPP = { len: 40, cancel: -1, name: "훅 마무리",
    keys: [K(0, { tor: 20, ox: 5, bh: [23, 25], fh: [3, 22], ff: [13, 0] }), K(8, { tor: -14, ox: -4, hy: 13, fh: [-4, 28], bh: [8, 22], ff: [10, 0], bf: [-9, 0] }), K(11, { tor: -16, ox: -5, hy: 12, fh: [-6, 26], bh: [9, 22], ff: [10, 0], bf: [-10, 0] }),
      K(14, { tor: 32, ox: 7, hy: 13, fh: [25, 22], bh: [-2, 24], ff: [14, 0], bf: [-9, 0] }, "out"), K(20, { tor: 30, ox: 7, hy: 13, fh: [24, 22], bh: [-2, 24], ff: [14, 0], bf: [-9, 0] }), K(40, {})],
    hits: [H({ f0: 13, f1: 17, x1: 33, dmg: 11, hs: 11, kind: "knock", kb: 4.8, kz: 2.6, sp: 3, sh: 7, limb: "fh" })],
    vel: [{ f0: 10, f1: 15, vx: 2.8 }], smear: { f0: 12, f1: 18, limb: "fh" }, sfx: [[10, "whooshHeavy"]] };
  M.K = { len: 24, cancel: 12, name: "앞차기",
    keys: [K(0, {}), K(3, { tor: -2, ff: [8, 13], fh: [8, 22] }), K(6, { tor: -10, ox: -2, ff: [26, 17], bf: [-6, 0], fh: [4, 24], bh: [0, 22] }, "out"), K(12, { tor: -9, ox: -2, ff: [26, 17], bf: [-6, 0], fh: [4, 24], bh: [0, 22] }), K(24, {})],
    hits: [H({ f0: 6, f1: 9, x1: 34, dmg: 6, hs: 5, kb: 2.4, stun: 15, sp: 1, limb: "ff" })],
    vel: [{ f0: 3, f1: 6, vx: 1 }], smear: { f0: 6, f1: 10, limb: "ff" }, sfx: [[3, "whoosh"]] };
  M.KK = { len: 28, cancel: 14, name: "돌려차기",
    keys: [K(0, { tor: -9, ox: -2, ff: [26, 17], bf: [-6, 0] }), K(4, { tor: 2, hy: 13, ff: [-8, 14], fh: [8, 22] }), K(8, { tor: -20, ox: -3, hy: 13, ff: [28, 24], bf: [-6, 0], fh: [-2, 26], bh: [8, 18] }, "out"), K(15, { tor: -19, ox: -3, hy: 13, ff: [28, 24], bf: [-6, 0], fh: [-2, 26], bh: [8, 18] }), K(28, {})],
    hits: [H({ f0: 8, f1: 12, x1: 36, dmg: 7, hs: 6, kb: 3, stun: 17, sp: 2, limb: "ff" })],
    smear: { f0: 8, f1: 13, limb: "ff" }, sfx: [[5, "whoosh"]] };
  M.KKK = { len: 44, cancel: -1, name: "회전차기 마무리",
    keys: [K(0, { tor: -19, ox: -3, hy: 13, ff: [28, 24] }), K(7, { hy: 11, tor: 20, ox: 2, fh: [14, 18], bh: [10, 16], ff: [8, 0], bf: [-10, 2] }),
      K(11, { hy: 15, tor: 34, ox: 2, fh: [10, 26], bh: [-6, 28], ff: [8, 6], bf: [-27, 22] }, "out"), K(15, { hy: 14, tor: -26, ox: -3, fh: [-4, 26], bh: [8, 20], ff: [31, 22], bf: [-6, 0] }, "out"), K(23, { hy: 14, tor: -24, ox: -3, fh: [-4, 26], bh: [8, 20], ff: [30, 22], bf: [-6, 0] }), K(44, {})],
    hits: [H({ f0: 13, f1: 18, x0: -4, x1: 38, dmg: 11, hs: 11, kind: "knock", kb: 5, kz: 2.6, sp: 3, sh: 7, limb: "ff" })],
    vel: [{ f0: 8, f1: 14, vx: 1.2 }], smear: { f0: 11, f1: 19, limb: "ff" }, sfx: [[9, "whooshHeavy"]] };
  M.PK = { len: 28, cancel: 15, name: "니킥",
    keys: [K(0, { tor: 12, ox: 4, fh: [22, 25], ff: [10, 0] }), K(3, { tor: 10, ox: -1, fh: [14, 27], bh: [12, 25] }), K(7, { tor: 8, ox: 3, hy: 15, ff: [16, 22], fh: [17, 28], bh: [14, 27] }, "out"), K(14, { tor: 8, ox: 3, hy: 15, ff: [16, 22], fh: [17, 28], bh: [14, 27] }), K(28, {})],
    hits: [H({ f0: 6, f1: 10, x1: 27, dmg: 7, hs: 6, kb: 2.6, stun: 16, sp: 2, limb: "ff" })],
    vel: [{ f0: 3, f1: 7, vx: 1.5 }], sfx: [[3, "whoosh"]] };
  M.KP = { len: 26, cancel: 13, name: "팔꿈치",
    keys: [K(0, { tor: -9, ox: -2, ff: [26, 17] }), K(4, { tor: -6, ox: -3, bh: [-3, 26], fh: [6, 22] }), K(7, { tor: 20, ox: 5, fh: [4, 22], bh: [18, 27], ff: [11, 0] }, "out"), K(14, { tor: 19, ox: 5, fh: [4, 22], bh: [18, 27], ff: [11, 0] }), K(26, {})],
    hits: [H({ f0: 7, f1: 10, x1: 27, dmg: 7, hs: 6, kb: 2.6, stun: 16, sp: 2, limb: "bh" })],
    vel: [{ f0: 4, f1: 8, vx: 1.6 }], sfx: [[4, "whoosh"]] };
  M.PPK = { len: 46, cancel: -1, name: "어퍼컷",
    keys: [K(0, { tor: 20, ox: 5, bh: [23, 25], fh: [3, 22], ff: [13, 0] }), K(5, { hy: 11, tor: 22, ox: -2, bh: [-3, 8], fh: [8, 18], ff: [8, 0], bf: [-8, 0] }), K(10, { hy: 10.5, tor: 26, ox: -2, bh: [2, 5], fh: [8, 18], ff: [8, 0], bf: [-8, 0] }),
      K(14, { hy: 17, tor: 6, ox: 4, bh: [14, 41], fh: [3, 22], ff: [8, 3], bf: [-8, 0], dy: 5 }, "out"), K(21, { hy: 17, tor: 6, ox: 4, bh: [14, 41], fh: [3, 22], ff: [8, 3], bf: [-8, 2], dy: 6 }), K(30, { hy: 15, tor: 12, ox: 2, dy: 1 }), K(46, {})],
    hits: [H({ f0: 13, f1: 18, x1: 28, dy: 12, dmg: 10, hs: 10, kind: "launch", kb: 1.5, kz: 5.4, sp: 3, sh: 6, limb: "bh", z1: 55 })],
    vel: [{ f0: 10, f1: 16, vx: 1.2 }], smear: { f0: 13, f1: 19, limb: "bh" }, sfx: [[10, "whooshHeavy"]] };
  M.KKP = { len: 52, cancel: -1, name: "내려찍기",
    keys: [K(0, { tor: -19, ox: -3, hy: 13, ff: [28, 24] }), K(6, { tor: -12, ox: -3, ff: [2, 30], fh: [2, 28], bh: [6, 24] }), K(13, { tor: -18, ox: -4, hy: 15, ff: [5, 41], fh: [-4, 30], bh: [8, 26] }),
      K(16, { tor: 24, ox: 4, hy: 10, ff: [17, 0], bf: [-8, 0], fh: [18, 14], bh: [2, 22] }, "out"), K(26, { tor: 24, ox: 4, hy: 10, ff: [17, 0], bf: [-8, 0], fh: [18, 14], bh: [2, 22] }), K(52, {})],
    hits: [H({ f0: 15, f1: 19, x0: 2, x1: 30, dmg: 13, hs: 12, kind: "slam", kb: 2, kz: 1.8, sp: 3, sh: 9, limb: "ff" })],
    smear: { f0: 13, f1: 19, limb: "ff" }, sfx: [[9, "whooshHeavy"], [16, "thud"]] };
  M.PKP = { len: 52, cancel: -1, name: "회전 연타",
    keys: [K(0, { tor: 12, ox: 4, fh: [22, 25], ff: [10, 0] }), K(4, { tor: 4, fh: [3, 24] }), K(6, { tor: 16, ox: 3, fh: [23, 25], ff: [10, 0] }, "out"), K(10, { tor: 12, ox: 3, fh: [22, 25] }), K(14, { tor: -8, ox: -2, ff: [-2, 0] }),
      K(18, { tor: 34, hy: 15, ox: -1, ff: [8, 0], bf: [-27, 18], fh: [10, 28], bh: [4, 18] }, "out"), K(23, { tor: 32, hy: 15, ox: -1, ff: [8, 0], bf: [-27, 18], fh: [10, 28], bh: [4, 18] }), K(28, { tor: -6, ox: -4, fh: [-6, 26], bh: [6, 22] }),
      K(32, { tor: 30, ox: 7, fh: [27, 24], bh: [0, 22], ff: [14, 0] }, "out"), K(40, { tor: 28, ox: 7, fh: [26, 24], bh: [0, 22], ff: [14, 0] }), K(52, {})],
    hits: [H({ f0: 6, f1: 8, x1: 28, dmg: 4, hs: 4, kb: 1, stun: 12, sp: 1, limb: "fh" }),
      H({ f0: 18, f1: 20, x0: -6, x1: 34, back: true, dmg: 4, hs: 5, kb: 1.5, stun: 14, sp: 2, limb: "bf" }),
      H({ f0: 32, f1: 36, x1: 33, dmg: 9, hs: 11, kind: "knock", kb: 4.6, kz: 2.4, sp: 3, sh: 7, limb: "fh" })],
    vel: [{ f0: 3, f1: 7, vx: 1.2 }, { f0: 29, f1: 34, vx: 2.4 }], smear: { f0: 32, f1: 37, limb: "fh" }, sfx: [[3, "whoosh"], [15, "whoosh"], [28, "whooshHeavy"]] };
  M.DP = { len: 38, cancel: -1, name: "돌진 펀치",
    keys: [K(0, poses.dash), K(3, { tor: 28, hy: 12, ox: 2, fh: [4, 22], ff: [12, 0], bf: [-12, 2] }), K(6, { tor: 36, hy: 12, ox: 6, fh: [28, 24], bh: [-6, 20], ff: [14, 2], bf: [-14, 6] }, "out"), K(18, { tor: 34, hy: 12, ox: 6, fh: [27, 24], bh: [-6, 20], ff: [12, 0], bf: [-12, 2] }), K(38, {})],
    hits: [H({ f0: 6, f1: 16, x1: 34, dmg: 9, hs: 9, kind: "knock", kb: 5, kz: 2.2, sp: 3, sh: 5, limb: "fh" })],
    vel: [{ f0: 2, f1: 14, vx: 4.6 }], smear: { f0: 6, f1: 17, limb: "fh" }, sfx: [[2, "dash"]] };
  M.JK = { len: 66, cancel: -1, name: "점프킥", air: true,
    jump: { f: 6, vz: 4.4, vx: 2.3 }, land: 44,
    keys: [K(0, {}), K(5, { hy: 9, tor: 18, ff: [6, 0], bf: [-8, 0], fh: [8, 16], bh: [2, 14] }), K(8, { hy: 14, tor: -6, ff: [10, 18], bf: [-4, 10] }),
      K(12, { tor: -24, hy: 15, ox: -2, ff: [27, 14], bf: [-8, 22], fh: [2, 30], bh: [10, 26] }, "out"), K(43, { tor: -24, hy: 15, ox: -2, ff: [27, 14], bf: [-8, 22], fh: [2, 30], bh: [10, 26] }),
      K(45, { hy: 9, tor: 22, ff: [10, 0], bf: [-8, 0], fh: [8, 14], bh: [2, 14] }), K(54, { hy: 12, tor: 12 }), K(66, {})],
    hits: [H({ f0: 11, f1: 43, x0: 4, x1: 34, dy: 12, z0: -14, z1: 34, rehit: 10, dmg: 8, hs: 8, kind: "knock", kb: 3.6, kz: 2.8, sp: 2, sh: 4, limb: "ff" })],
    smear: { f0: 10, f1: 43, limb: "ff" }, sfx: [[5, "whoosh"], [11, "whooshHeavy"]] };


  /* ---- 5연타 사슬: 손×5, 발×5 (4타까지 점점 세지고 5타째가 크게 터져요) ---- */
  var oldPPP = M.PPP, oldKKK = M.KKK;
  M.PPP = { len: 30, cancel: 15, name: "훅",
    keys: [K(0, { tor: 20, ox: 5, bh: [23, 25], fh: [3, 22], ff: [13, 0] }), K(4, { tor: -10, ox: -3, hy: 13, fh: [-3, 26], bh: [8, 22], ff: [11, 0], bf: [-9, 0] }),
      K(8, { tor: 26, ox: 6, hy: 13, fh: [24, 23], bh: [0, 24], ff: [14, 0], bf: [-9, 0] }, "out"), K(15, { tor: 25, ox: 6, hy: 13, fh: [23, 23], bh: [0, 24], ff: [14, 0], bf: [-9, 0] }), K(30, {})],
    hits: [H({ f0: 8, f1: 11, x1: 30, dmg: 7, hs: 7, kb: 3, stun: 19, sp: 2, sh: 3, limb: "fh" })],
    vel: [{ f0: 5, f1: 9, vx: 2 }], smear: { f0: 8, f1: 12, limb: "fh" }, sfx: [[5, "whoosh"]] };
  M.PPPP = { len: 34, cancel: 17, name: "보디블로",
    keys: [K(0, { tor: 25, ox: 6, fh: [23, 23], bh: [0, 24], ff: [14, 0] }), K(4, { hy: 10.5, tor: 36, ox: 2, fh: [4, 13], bh: [1, 15], ff: [12, 0], bf: [-10, 2] }),
      K(8, { hy: 10.5, tor: 38, ox: 8, fh: [26, 15], bh: [0, 20], ff: [16, 0], bf: [-10, 2] }, "out"), K(16, { hy: 10.5, tor: 37, ox: 8, fh: [25, 15], bh: [0, 20], ff: [16, 0], bf: [-10, 2] }), K(34, {})],
    hits: [H({ f0: 8, f1: 11, x1: 31, dy: 11, dmg: 9, hs: 8, kb: 3.4, stun: 22, sp: 2, sh: 4, limb: "fh" })],
    vel: [{ f0: 5, f1: 9, vx: 2.2 }], smear: { f0: 8, f1: 12, limb: "fh" }, sfx: [[5, "whooshHeavy"]] };
  M.PPPPP = oldPPP; M.PPPPP.len = 50; M.PPPPP.cancel = -1; M.PPPPP.name = "5연타 마무리";
  M.PPPPP.hits = [H({ f0: 13, f1: 18, x1: 37, dmg: 17, hs: 15, kind: "knock", kb: 6.4, kz: 3.3, sp: 4, sh: 12, limb: "fh", fin: true })];
  M.PPPPP.vel = [{ f0: 9, f1: 16, vx: 3.2 }]; M.PPPPP.smear = { f0: 11, f1: 19, limb: "fh" }; M.PPPPP.sfx = [[9, "whooshHeavy"], [13, "thud"]]; M.PPPPP.shock = 0;

  M.KKK = { len: 32, cancel: 17, name: "뒷발차기",
    keys: [K(0, { tor: -19, ox: -3, hy: 13, ff: [28, 24], bf: [-6, 0], fh: [-2, 26], bh: [8, 18] }), K(5, { tor: 4, hy: 13, ff: [2, 0], bf: [-14, 12], fh: [8, 22], bh: [3, 22] }),
      K(9, { tor: -16, ox: -2, hy: 14, bf: [25, 21], ff: [2, 0], fh: [0, 26], bh: [8, 20] }, "out"), K(17, { tor: -15, ox: -2, hy: 14, bf: [25, 21], ff: [2, 0], fh: [0, 26], bh: [8, 20] }), K(32, {})],
    hits: [H({ f0: 9, f1: 12, x1: 35, dmg: 8, hs: 7, kb: 3.4, stun: 19, sp: 2, sh: 3, limb: "bf" })],
    vel: [{ f0: 6, f1: 10, vx: 1.6 }], smear: { f0: 9, f1: 13, limb: "bf" }, sfx: [[6, "whoosh"]] };
  M.KKKK = { len: 36, cancel: 19, name: "하이킥",
    keys: [K(0, { tor: -15, ox: -2, hy: 14, bf: [25, 21], ff: [2, 0] }), K(5, { tor: 8, hy: 13, ff: [8, 12], bf: [-9, 0], fh: [8, 22] }),
      K(10, { tor: -32, ox: -5, hy: 14, ff: [29, 40], bf: [-8, 0], fh: [-5, 28], bh: [11, 21] }, "out"), K(18, { tor: -31, ox: -5, hy: 14, ff: [29, 40], bf: [-8, 0], fh: [-5, 28], bh: [11, 21] }), K(36, {})],
    hits: [H({ f0: 10, f1: 13, x1: 36, dmg: 10, hs: 9, kb: 3.6, stun: 22, sp: 2, sh: 4, limb: "ff" })],
    vel: [{ f0: 6, f1: 10, vx: 1.4 }], smear: { f0: 10, f1: 14, limb: "ff" }, sfx: [[6, "whooshHeavy"]] };
  M.KKKKK = oldKKK; M.KKKKK.len = 52; M.KKKKK.name = "5연 킥 마무리";
  M.KKKKK.hits = [H({ f0: 13, f1: 19, x0: -4, x1: 41, dmg: 17, hs: 15, kind: "knock", kb: 6.4, kz: 3.3, sp: 4, sh: 12, limb: "ff", fin: true })];
  M.KKKKK.vel = [{ f0: 8, f1: 14, vx: 1.6 }]; M.KKKKK.smear = { f0: 11, f1: 20, limb: "ff" }; M.KKKKK.sfx = [[9, "whooshHeavy"], [13, "thud"]];

  B.defineHero({
    id: "hun", name: "훈",
    /* 겉모습: S=몸 크기(2 = 무대 높이 대비 2배), S0=예전 기준 크기. coat 를 빼면 코트 없는 영웅이 돼요. */
    look: {
      S: 2, S0: 1, hr: 4, tw: 7, aw: 3, lw: 4, sleeve: true,
      skin: "#f1b98a", skinS: "#c98a63", hair: "#1b1620", hairStyle: "spiky", band: "#37c0ff",
      shirt: "#e0612c", shirtS: "#9a2f2c",           // 소매·몸통 = 코트 색
      inner: "#f4f1ea",                               // 코트 앞섶 사이 속옷
      pants: "#27325e", pantsS: "#1a2144", shoe: "#5a3a26", fist: "#d63a3a", belt: "#7a1840",
      coat: { col: "#e0612c", colS: "#9a2f2c", lining: "#8e1d48", n: 6, seg: 4, ax: 3, ay: 1, w: [5, 6, 7.5, 9, 10.5, 11.5] }   // 코트 자락: 마디 수·길이·너비
    },
    stats: { hp: 100, w: 7, size: 1 },
    moves: M,
    maxChain: 5,                     // 손/발 사슬 최대 길이 (id = 누른 순서 문자열: "PPPPP")
    specials: [                      // 방향 입력 + 버튼으로 나가는 기술
      { move: "JK", btn: "K", pattern: "DU" },   // ↓↑ + 발
      { move: "DP", btn: "P", pattern: "DASH" }  // →→ + 손
    ],
    evade: { cd: 180, len: 26, speed: 4.9, invuln: 22 },
    fx: { P: "#ffa43a", K: "#4fc3ff" },           // 손=따뜻한 주황, 발=전기 파랑 (궤적·타격 색)
    title: { move: "PPPPP", at: 20 },
    recipes: [
      { keys: ["손×5"], name: "5연타", desc: "한 대씩 점점 세져요. 5타째가 크게 터져요" },
      { keys: ["발×5"], name: "5연 킥", desc: "4타까지 이어 차고 5타째 회전차기로 날려요" },
      { keys: ["손", "손", "발"], name: "어퍼컷", desc: "상대를 공중으로 띄워요" },
      { keys: ["발", "발", "손"], name: "내려찍기", desc: "땅에 꽂는 가장 묵직한 한 방" },
      { keys: ["손", "발", "손"], name: "회전 연타", desc: "앞뒤로 때리고 마무리 강타" },
      { keys: ["→", "→"], name: "대시", desc: "휙 앞으로 달려요. 달리는 동안은 안 맞아요 (↑ ↓ ←도 가능)" },
      { keys: ["→", "→", "손"], name: "돌진 펀치", desc: "대시하면서 강하게 박아요" },
      { keys: ["↓", "↑", "발"], name: "점프킥", desc: "뛰어올라 날아차기. 공중 공격을 피해요" },
      { keys: ["회피"], name: "뒤로 구르기", desc: "바라보는 반대쪽으로 굴러요. 구르는 동안 안 맞아요 (다시 쓰려면 3초)" }
    ]
  });
})(window.B = window.B || {});

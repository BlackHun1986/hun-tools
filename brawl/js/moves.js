/* 골목 난투 - 자세(포즈), 기술(무브), 기술표 데이터 */
(function (B) {
  "use strict";
  var STAND = { hy: 14, tor: 5, nk: 0, ox: 0, dy: 0, rot: 0, fh: [10, 21], bh: [5, 22], ff: [6, 0], bf: [-6, 0] };
  function P(o) { var r = {}, k; for (k in STAND) r[k] = STAND[k]; for (k in o) r[k] = o[k]; return r; }
  function K(f, o, e) { return { f: f, p: P(o), e: e || "io" }; }
  function ease(t, e) {
    if (e === "out") return 1 - Math.pow(1 - t, 3);
    if (e === "in") return t * t;
    if (e === "lin") return t;
    return t * t * (3 - 2 * t);
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(a, b, t) {
    var r = {};
    for (var k in a) {
      if (a[k] instanceof Array) r[k] = [lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t)];
      else r[k] = lerp(a[k], b[k], t);
    }
    return r;
  }
  function sample(keys, f) {
    if (f <= keys[0].f) return keys[0].p;
    for (var i = 1; i < keys.length; i++) {
      if (f <= keys[i].f) {
        var a = keys[i - 1], b = keys[i], t = (f - a.f) / Math.max(1, b.f - a.f);
        return mix(a.p, b.p, ease(t, b.e));
      }
    }
    return keys[keys.length - 1].p;
  }
  /* 기본 자세들 */
  var poses = {
    idle: function (t) {
      var b = Math.sin(t * 0.09) * 0.7;
      return P({ hy: 13.4 + b, tor: 6, ff: [7, 0], bf: [-6, 0], fh: [10, 22 + b * 0.5], bh: [5, 23 + b * 0.5] });
    },
    walk: function (ph) {
      var s = Math.sin(ph), c = Math.cos(ph);
      return P({ hy: 13.6 - Math.abs(c) * 0.9, tor: 8, ff: [s * 8, Math.max(0, c) * 4.5], bf: [-s * 8, Math.max(0, -c) * 4.5],
        fh: [9 - s * 2, 21], bh: [5 + s * 2, 22] });
    },
    hurt: P({ hy: 13, tor: -17, nk: -10, ox: -3, fh: [3, 27], bh: [-4, 20], ff: [6, 0], bf: [-9, 0] }),
    hurt2: P({ hy: 12.5, tor: -22, nk: -12, ox: -4, fh: [-1, 25], bh: [-6, 22], ff: [8, 0], bf: [-9, 0] }),
    air: P({ hy: 15, tor: -26, nk: -8, fh: [-6, 30], bh: [-10, 24], ff: [9, 11], bf: [-4, 5] }),
    lie: P({ hy: 14, tor: 0, nk: 0, rot: -90, dy: -10, fh: [4, 12], bh: [-4, 12], ff: [3, 0], bf: [-2, 0] }),
    dash: P({ hy: 12, tor: 30, ox: 3, fh: [13, 18], bh: [-6, 21], ff: [12, 2], bf: [-12, 7] }),
    tired: P({ hy: 11, tor: 50, ox: 2, fh: [4, 7], bh: [-2, 9], ff: [6, 0], bf: [-6, 0] })
  };
  var getup = [K(0, poses.lie.constructor === Object ? { hy: 14, rot: -90, dy: -10, fh: [4, 12], bh: [-4, 12], ff: [3, 0], bf: [-2, 0], tor: 0 } : {}),
    K(7, { hy: 14, rot: -55, dy: -6, tor: 10, fh: [8, 10], bh: [-2, 8], ff: [8, 0], bf: [-2, 0] }),
    K(15, { hy: 9, rot: 0, dy: 0, tor: 30, ox: 2, fh: [8, 8], bh: [2, 12], ff: [10, 0], bf: [-8, 0] }),
    K(24, {})];

  /* 기술 정의: len 길이, cancel 다음 입력을 받는 프레임, keys 키프레임, hits 타격 판정, vel 이동, smear 궤적 */
  var M = {};
  function H(o) { var h = { f0: 0, f1: 0, x0: 0, x1: 28, dy: 10, dmg: 5, hs: 5, kind: "light", kb: 2, kz: 0, stun: 14, sp: 1, sh: 2, limb: "fh" }; for (var k in o) h[k] = o[k]; return h; }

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

  /* ----- 적 ----- */
  function punchMove(wind, dmg, kind, name, kb, kz) {
    var a = wind, b = wind + 3, len = wind + 24;
    return { len: len, name: name, tell: [Math.max(2, wind - 8), wind], keys: [K(0, {}), K(a, { tor: -6, ox: -3, fh: [-2, 26], bh: [8, 22], hy: 13 }), K(b, { tor: 18, ox: 5, fh: [24, 25], bh: [2, 22], ff: [11, 0] }, "out"), K(b + 6, { tor: 16, ox: 5, fh: [24, 25], bh: [2, 22], ff: [11, 0] }), K(len, {})],
      hits: [H({ f0: b, f1: b + 3, x1: 28, dmg: dmg, hs: kind === "knock" ? 9 : 6, kind: kind, kb: kb || 2, kz: kz || 0, stun: 16, sp: kind === "knock" ? 2 : 1, sh: kind === "knock" ? 5 : 2, limb: "fh" })],
      vel: [{ f0: b - 2, f1: b + 1, vx: 1.2 }], sfx: [[a - 2, "whoosh"]] };
  }
  M.tp = punchMove(16, 6, "light", "펀치", 1.8); M.tp.next = "tp2"; M.tp.nextP = 0.5;
  M.tp2 = punchMove(10, 7, "knock", "훅", 3.4, 2.1);
  M.kk = { len: 32, name: "킥", tell: [4, 10],
    keys: [K(0, {}), K(10, { tor: -4, ff: [6, 13], fh: [10, 22] }), K(13, { tor: -12, ox: -2, ff: [25, 18], fh: [4, 24] }, "out"), K(20, { tor: -12, ox: -2, ff: [25, 18], fh: [4, 24] }), K(32, {})],
    hits: [H({ f0: 13, f1: 16, x1: 33, dmg: 6, hs: 6, kind: "light", kb: 2.4, stun: 16, limb: "ff" })], vel: [{ f0: 10, f1: 14, vx: 1.4 }], sfx: [[9, "whoosh"]] };
  M.fly = { len: 70, name: "날아차기", air: true, tell: [4, 14],
    jump: { f: 14, vz: 4, vx: 3.4 }, land: 48,
    keys: [K(0, {}), K(12, { hy: 9, tor: 20, ff: [6, 0], bf: [-8, 0], fh: [8, 16], bh: [2, 14] }), K(16, { hy: 14, tor: -6, ff: [10, 18], bf: [-4, 10] }),
      K(19, { tor: -24, hy: 15, ox: -2, ff: [27, 14], bf: [-8, 22], fh: [2, 30], bh: [10, 26] }, "out"), K(47, { tor: -24, hy: 15, ox: -2, ff: [27, 14], bf: [-8, 22], fh: [2, 30], bh: [10, 26] }),
      K(50, { hy: 9, tor: 22, ff: [10, 0], bf: [-8, 0] }), K(70, {})],
    hits: [H({ f0: 18, f1: 47, x0: 4, x1: 34, dy: 12, z0: -14, z1: 34, dmg: 8, hs: 8, kind: "knock", kb: 3.6, kz: 2.4, sp: 2, sh: 4, limb: "ff" })],
    smear: { f0: 18, f1: 47, limb: "ff" }, sfx: [[14, "whoosh"]] };
  M.swing = { len: 60, name: "파이프 내려치기", tell: [10, 24],
    keys: [K(0, {}), K(18, { tor: -14, ox: -4, fh: [3, 45], bh: [7, 41] }), K(26, { tor: -16, ox: -5, fh: [2, 46], bh: [6, 42] }), K(30, { tor: 30, ox: 6, hy: 13, fh: [22, 17], bh: [15, 22], ff: [12, 0] }, "out"), K(40, { tor: 28, ox: 6, hy: 13, fh: [22, 17], bh: [15, 22], ff: [12, 0] }), K(60, {})],
    hits: [H({ f0: 28, f1: 33, x1: 40, dmg: 11, hs: 10, kind: "knock", kb: 4, kz: 2.4, sp: 3, sh: 5, limb: "fh" })], vel: [{ f0: 25, f1: 31, vx: 1.6 }], smear: { f0: 28, f1: 34, limb: "fh" }, sfx: [[24, "whooshHeavy"]] };
  /* 보스 */
  M.bh1 = { len: 78, name: "불곰 강타", tell: [14, 30],
    keys: [K(0, {}), K(24, { tor: -18, ox: -5, hy: 13, fh: [-6, 41], bh: [4, 37] }), K(32, { tor: -20, ox: -6, hy: 13, fh: [-7, 42], bh: [3, 38] }), K(36, { tor: 34, ox: 7, hy: 12, fh: [27, 16], bh: [19, 22], ff: [14, 0] }, "out"), K(48, { tor: 32, ox: 7, hy: 12, fh: [26, 16], bh: [19, 22], ff: [14, 0] }), K(78, {})],
    hits: [H({ f0: 34, f1: 40, x1: 42, dy: 12, dmg: 15, hs: 12, kind: "knock", kb: 5.4, kz: 2.8, sp: 3, sh: 8, limb: "fh" })], vel: [{ f0: 31, f1: 37, vx: 2 }], smear: { f0: 34, f1: 41, limb: "fh" }, sfx: [[28, "whooshHeavy"]] };
  M.bj = punchMove(14, 9, "light", "잽", 2.2); M.bj.next = "bj2"; M.bj.nextP = 1;
  M.bj2 = punchMove(10, 9, "light", "스트레이트", 2.4); M.bj2.next = "bj3"; M.bj2.nextP = 1;
  M.bj3 = punchMove(12, 13, "knock", "마무리", 5, 2.6);
  for (var bn in { bj: 1, bj2: 1, bj3: 1 }) M[bn].hits[0].x1 = 36;
  M.bs = { len: 100, name: "대지 강타", air: true, tell: [4, 20], jump: { f: 22, vz: 3.2, vx: 0 }, land: 56, slowJump: true,
    keys: [K(0, {}), K(18, { hy: 9.5, tor: 14, ox: -2, fh: [6, 20], bh: [2, 20] }), K(24, { hy: 16, tor: -12, fh: [2, 47], bh: [-2, 47], ff: [6, 5], bf: [-6, 4], dy: 5 }), K(55, { hy: 16, tor: -14, fh: [2, 48], bh: [-2, 48], ff: [6, 5], bf: [-6, 4], dy: 5 }),
      K(57, { hy: 10, tor: 32, ox: 4, fh: [18, 8], bh: [15, 10], ff: [10, 0], bf: [-10, 0] }, "out"), K(72, { hy: 10, tor: 30, ox: 4, fh: [18, 8], bh: [15, 10], ff: [10, 0], bf: [-10, 0] }), K(100, {})],
    hits: [H({ f0: 56, f1: 61, both: true, x0: -60, x1: 60, dy: 22, z0: 0, z1: 14, dmg: 14, hs: 12, kind: "knock", kb: 4.4, kz: 2.8, sp: 3, sh: 10, limb: "fh", aoe: true })],
    sfx: [[22, "whooshHeavy"]], shock: 56 };
  M.bch = { len: 118, name: "불곰 돌진", tell: [6, 30], tired: [66, 118],
    keys: [K(0, {}), K(28, { hy: 10, tor: 30, ox: -4, fh: [10, 14], bh: [6, 16], ff: [10, 0], bf: [-10, 0] }), K(34, { hy: 12, tor: 44, ox: 6, fh: [24, 22], bh: [10, 20], ff: [17, 3], bf: [-15, 6] }, "out"), K(64, { hy: 12, tor: 42, ox: 6, fh: [24, 22], bh: [10, 20], ff: [12, 0], bf: [-13, 5] }),
      K(72, poses.tired), K(104, poses.tired), K(118, {})],
    hits: [H({ f0: 34, f1: 64, x0: 0, x1: 34, dy: 14, dmg: 14, hs: 12, kind: "knock", kb: 6, kz: 2.8, sp: 3, sh: 8, limb: "fh" })],
    vel: [{ f0: 34, f1: 62, vx: 6 }], sfx: [[30, "roar"]] };

  /* 입력 기술표 (타이틀/일시정지 화면에 표시) */
  var RECIPES = [
    { keys: ["손", "손", "손"], name: "3연타", desc: "마지막 훅이 강해요. 상대가 날아가요" },
    { keys: ["발", "발", "발"], name: "3연 킥", desc: "마지막 회전차기가 앞뒤를 쓸어요" },
    { keys: ["손", "손", "발"], name: "어퍼컷", desc: "상대를 공중으로 띄워요" },
    { keys: ["발", "발", "손"], name: "내려찍기", desc: "땅에 꽂는 가장 묵직한 한 방" },
    { keys: ["손", "발", "손"], name: "회전 연타", desc: "앞뒤로 때리고 마무리 강타" },
    { keys: ["→", "→"], name: "대시", desc: "휙 앞으로 달려요. 달리는 동안은 안 맞아요 (↑ ↓ ←도 가능)" },
    { keys: ["→", "→", "손"], name: "돌진 펀치", desc: "대시하면서 강하게 박아요" },
    { keys: ["↓", "↑", "발"], name: "점프킥", desc: "뛰어올라 날아차기. 공중 공격을 피해요" },
    { keys: ["회피"], name: "뒤로 구르기", desc: "바라보는 반대쪽으로 굴러요. 구르는 동안 안 맞아요 (다시 쓰려면 3초)" }
  ];
  B.M = { STAND: STAND, P: P, K: K, mix: mix, ease: ease, sample: sample, poses: poses, getup: getup, moves: M, RECIPES: RECIPES };
})(window.B = window.B || {});

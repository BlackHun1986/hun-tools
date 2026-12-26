/* 잠룡전설 - 자세(포즈), 기술(무브), 기술표 데이터 */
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

  /* ----- 적 ----- */
  function punchMove(wind, dmg, kind, name, kb, kz) {
    var a = wind, b = wind + 3, len = wind + 24;
    return { len: len, name: name, tell: [Math.max(2, wind - 8), wind], keys: [K(0, {}), K(a, { tor: -6, ox: -3, fh: [-2, 26], bh: [8, 22], hy: 13 }), K(b, { tor: 18, ox: 5, fh: [24, 25], bh: [2, 22], ff: [11, 0] }, "out"), K(b + 6, { tor: 16, ox: 5, fh: [24, 25], bh: [2, 22], ff: [11, 0] }), K(len, {})],
      hits: [H({ f0: b, f1: b + 3, x1: 28, dmg: dmg, hs: kind === "knock" ? 9 : 6, kind: kind, kb: kb || 2, kz: kz || 0, stun: 16, sp: kind === "knock" ? 2 : 1, sh: kind === "knock" ? 5 : 2, limb: "fh" })],
      vel: [{ f0: b - 2, f1: b + 1, vx: 1.2 }], sfx: [[a - 2, "whoosh"]] };
  }
  M.tp = punchMove(16, 6, "light", "펀치", 1.8); M.tp.next = "tp2"; M.tp.nextP = 0.4; M.tp.th = 12;   // th = 공격 직전 멈춰 떠는 틱 수(예고)
  M.tp2 = punchMove(10, 7, "knock", "훅", 3.4, 2.1);
  M.hook = punchMove(26, 12, "knock", "큰 훅", 4.4, 2.4); M.hook.hits[0].x1 = 33; M.hook.th = 14;   // 덩치의 느리고 묵직한 한 방
  M.kk = { len: 32, name: "킥", tell: [4, 10], th: 10,
    keys: [K(0, {}), K(10, { tor: -4, ff: [6, 13], fh: [10, 22] }), K(13, { tor: -12, ox: -2, ff: [25, 18], fh: [4, 24] }, "out"), K(20, { tor: -12, ox: -2, ff: [25, 18], fh: [4, 24] }), K(32, {})],
    hits: [H({ f0: 13, f1: 16, x1: 33, dmg: 6, hs: 6, kind: "light", kb: 2.4, stun: 16, limb: "ff" })], vel: [{ f0: 10, f1: 14, vx: 1.4 }], sfx: [[9, "whoosh"]] };
  M.fly = { len: 70, name: "날아차기", air: true, tell: [4, 14], th: 12,
    jump: { f: 14, vz: 4, vx: 3.4 }, land: 48,
    keys: [K(0, {}), K(12, { hy: 9, tor: 20, ff: [6, 0], bf: [-8, 0], fh: [8, 16], bh: [2, 14] }), K(16, { hy: 14, tor: -6, ff: [10, 18], bf: [-4, 10] }),
      K(19, { tor: -24, hy: 15, ox: -2, ff: [27, 14], bf: [-8, 22], fh: [2, 30], bh: [10, 26] }, "out"), K(47, { tor: -24, hy: 15, ox: -2, ff: [27, 14], bf: [-8, 22], fh: [2, 30], bh: [10, 26] }),
      K(50, { hy: 9, tor: 22, ff: [10, 0], bf: [-8, 0] }), K(70, {})],
    hits: [H({ f0: 18, f1: 47, x0: 4, x1: 34, dy: 12, z0: -14, z1: 34, dmg: 8, hs: 8, kind: "knock", kb: 3.6, kz: 2.4, sp: 2, sh: 4, limb: "ff" })],
    smear: { f0: 18, f1: 47, limb: "ff" }, sfx: [[14, "whoosh"]] };
  M.swing = { len: 60, name: "파이프 내려치기", tell: [10, 24], th: 14,
    keys: [K(0, {}), K(18, { tor: -14, ox: -4, fh: [3, 45], bh: [7, 41] }), K(26, { tor: -16, ox: -5, fh: [2, 46], bh: [6, 42] }), K(30, { tor: 30, ox: 6, hy: 13, fh: [22, 17], bh: [15, 22], ff: [12, 0] }, "out"), K(40, { tor: 28, ox: 6, hy: 13, fh: [22, 17], bh: [15, 22], ff: [12, 0] }), K(60, {})],
    hits: [H({ f0: 28, f1: 33, x1: 40, dmg: 11, hs: 10, kind: "knock", kb: 4, kz: 2.4, sp: 3, sh: 5, limb: "fh" })], vel: [{ f0: 25, f1: 31, vx: 1.6 }], smear: { f0: 28, f1: 34, limb: "fh" }, sfx: [[24, "whooshHeavy"]] };
  /* 보스 */
  M.bh1 = { len: 78, name: "백상어 강타", tell: [14, 30], th: 10,
    keys: [K(0, {}), K(24, { tor: -18, ox: -5, hy: 13, fh: [-6, 41], bh: [4, 37] }), K(32, { tor: -20, ox: -6, hy: 13, fh: [-7, 42], bh: [3, 38] }), K(36, { tor: 34, ox: 7, hy: 12, fh: [27, 16], bh: [19, 22], ff: [14, 0] }, "out"), K(48, { tor: 32, ox: 7, hy: 12, fh: [26, 16], bh: [19, 22], ff: [14, 0] }), K(78, {})],
    hits: [H({ f0: 34, f1: 40, x1: 42, dy: 12, dmg: 15, hs: 12, kind: "knock", kb: 5.4, kz: 2.8, sp: 3, sh: 8, limb: "fh" })], vel: [{ f0: 31, f1: 37, vx: 2 }], smear: { f0: 34, f1: 41, limb: "fh" }, sfx: [[28, "whooshHeavy"]] };
  M.bj = punchMove(14, 9, "light", "잽", 2.2); M.bj.next = "bj2"; M.bj.nextP = 1; M.bj.th = 6;
  M.bj2 = punchMove(10, 9, "light", "스트레이트", 2.4); M.bj2.next = "bj3"; M.bj2.nextP = 1;
  M.bj3 = punchMove(12, 13, "knock", "마무리", 5, 2.6);
  for (var bn in { bj: 1, bj2: 1, bj3: 1 }) M[bn].hits[0].x1 = 36;
  M.bs = { len: 100, name: "대지 강타", air: true, tell: [4, 20], th: 8, jump: { f: 22, vz: 3.2, vx: 0 }, land: 56, slowJump: true,
    keys: [K(0, {}), K(18, { hy: 9.5, tor: 14, ox: -2, fh: [6, 20], bh: [2, 20] }), K(24, { hy: 16, tor: -12, fh: [2, 47], bh: [-2, 47], ff: [6, 5], bf: [-6, 4], dy: 5 }), K(55, { hy: 16, tor: -14, fh: [2, 48], bh: [-2, 48], ff: [6, 5], bf: [-6, 4], dy: 5 }),
      K(57, { hy: 10, tor: 32, ox: 4, fh: [18, 8], bh: [15, 10], ff: [10, 0], bf: [-10, 0] }, "out"), K(72, { hy: 10, tor: 30, ox: 4, fh: [18, 8], bh: [15, 10], ff: [10, 0], bf: [-10, 0] }), K(100, {})],
    hits: [H({ f0: 56, f1: 61, both: true, x0: -60, x1: 60, dy: 22, z0: 0, z1: 14, dmg: 14, hs: 12, kind: "knock", kb: 4.4, kz: 2.8, sp: 3, sh: 10, limb: "fh", aoe: true })],
    sfx: [[22, "whooshHeavy"]], shock: 56 };
  M.bch = { len: 118, name: "백상어 돌진", tell: [6, 30], th: 12, tired: [66, 118],
    keys: [K(0, {}), K(28, { hy: 10, tor: 30, ox: -4, fh: [10, 14], bh: [6, 16], ff: [10, 0], bf: [-10, 0] }), K(34, { hy: 12, tor: 44, ox: 6, fh: [24, 22], bh: [10, 20], ff: [17, 3], bf: [-15, 6] }, "out"), K(64, { hy: 12, tor: 42, ox: 6, fh: [24, 22], bh: [10, 20], ff: [12, 0], bf: [-13, 5] }),
      K(72, poses.tired), K(104, poses.tired), K(118, {})],
    hits: [H({ f0: 34, f1: 64, x0: 0, x1: 34, dy: 14, dmg: 14, hs: 12, kind: "knock", kb: 6, kz: 2.8, sp: 3, sh: 8, limb: "fh" })],
    vel: [{ f0: 34, f1: 62, vx: 6 }], sfx: [[30, "roar"]] };

  /* 3장 보스 비서실장: 준비 동작이 짧고 거두는 동작도 빠른 잽 3연타 + 짧은 파고들기 */
  function secretaryJab(wind, dmg, kind, name, kb, kz, tail) {
    var mv = punchMove(wind, dmg, kind, name, kb, kz);
    mv.len = wind + 3 + tail; mv.hits[0].x1 = 27;   // v29: 비서실장을 줄인 만큼 팔 길이도 줄임
    return mv;
  }
  M.sj = secretaryJab(8, 7, "light", "빠른 잽", 1.6, 0, 13); M.sj.next = "sj2"; M.sj.nextP = 1; M.sj.th = 3;
  M.sj2 = secretaryJab(6, 7, "light", "연속 잽", 1.8, 0, 12); M.sj2.next = "sj3"; M.sj2.nextP = 0.85; M.sj2.th = 2;
  M.sj3 = secretaryJab(7, 10, "knock", "마무리 스트레이트", 3.4, 2.2, 18); M.sj3.th = 3;
  M.sd = { len: 50, name: "비서실장 파고들기", tell: [2, 10], th: 4,
    keys: [K(0, {}), K(9, { hy: 11, tor: 26, ox: -3, fh: [10, 16], bh: [6, 18], ff: [10, 0], bf: [-10, 0] }), K(13, { hy: 12, tor: 36, ox: 5, fh: [24, 22], bh: [8, 20], ff: [15, 2], bf: [-13, 5] }, "out"), K(30, { hy: 12, tor: 32, ox: 4, fh: [22, 22], bh: [8, 20], ff: [12, 0], bf: [-12, 4] }), K(50, {})],
    hits: [H({ f0: 12, f1: 28, x0: 0, x1: 26, dy: 12, dmg: 9, hs: 9, kind: "knock", kb: 4.2, kz: 2.2, sp: 2, sh: 6, limb: "fh" })],
    vel: [{ f0: 10, f1: 27, vx: 5.4 }], sfx: [[8, "whoosh"]] };

  B.M = { H: H, STAND: STAND, P: P, K: K, mix: mix, ease: ease, sample: sample, poses: poses, getup: getup, moves: M };
})(window.B = window.B || {});

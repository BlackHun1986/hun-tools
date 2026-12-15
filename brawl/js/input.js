/* 골목 난투 - 입력: 키보드, 터치 십자키+손/발 버튼, 게임패드 */
(function (B) {
  "use strict";
  var DIRS = ["L", "R", "U", "D"];
  var src = {}; // 입력 장치별로 눌린 방향
  var held = { L: false, R: false, U: false, D: false };
  var handlers = { tap: null, btn: null, pause: null, any: null };
  var buf = []; // 입력 버퍼: { k, t }
  var tick = function () { return 0; };

  function push(k) { buf.push({ k: k, t: tick() }); if (buf.length > 24) buf.shift(); }
  function recompute(dir) {
    var on = false;
    for (var s in src) if (src[s][dir]) on = true;
    if (on && !held[dir]) { held[dir] = true; push(dir); if (handlers.tap) handlers.tap(dir); }
    else if (!on && held[dir]) held[dir] = false;
  }
  function setDir(source, dir, down) {
    var o = src[source] || (src[source] = {});
    if (!!o[dir] === down) return;
    o[dir] = down; recompute(dir);
  }
  function press(b) { if (b === "E") { if (handlers.evade) handlers.evade(); return; } push(b); if (handlers.btn) handlers.btn(b); }
  function releaseAll(source) { var o = src[source]; if (!o) return; for (var d in o) if (o[d]) { o[d] = false; recompute(d); } }

  /* 키보드 */
  var KEYS = { ArrowLeft: "L", ArrowRight: "R", ArrowUp: "U", ArrowDown: "D", KeyA: "L", KeyD: "R", KeyW: "U", KeyS: "D" };
  var BTN = { KeyJ: "P", KeyZ: "P", KeyK: "K", KeyX: "K", KeyL: "E", KeyC: "E" };
  window.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (handlers.any) handlers.any("key", e);
    var c = e.code;
    if (KEYS[c]) { e.preventDefault(); setDir("kb", KEYS[c], true); }
    else if (BTN[c]) { e.preventDefault(); if (!e.repeat) press(BTN[c]); }
    else if (c === "Escape" || c === "KeyP") { e.preventDefault(); if (!e.repeat && handlers.pause) handlers.pause(); }
    else if (c === "Space" || c === "Enter") { if (!e.repeat && handlers.confirm) { e.preventDefault(); handlers.confirm(); } }
  });
  window.addEventListener("keyup", function (e) { if (KEYS[e.code]) { e.preventDefault(); setDir("kb", KEYS[e.code], false); } });
  window.addEventListener("blur", function () { releaseAll("kb"); releaseAll("touch"); });

  /* 터치: 십자키(위/아래/왼쪽/오른쪽 네 버튼) + 손/발 */
  function bindTouch(root) {
    var dpad = root.querySelector("#dpad");
    var ptrs = {}; // pointerId -> true
    var btns = {};
    DIRS.forEach(function (d) { btns[d] = dpad.querySelector('[data-d="' + d + '"]'); });
    function update(e) {
      var r = dpad.getBoundingClientRect();
      var nx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), ny = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      var on = { L: nx < -0.26, R: nx > 0.26, U: ny < -0.26, D: ny > 0.26 };
      if (Math.hypot(nx, ny) < 0.16) on = { L: false, R: false, U: false, D: false };
      // 손가락마다 따로 기억했다가 합쳐요
      ptrs[e.pointerId] = on;
      applyDpad();
    }
    function applyDpad() {
      var sum = { L: false, R: false, U: false, D: false };
      for (var id in ptrs) DIRS.forEach(function (d) { if (ptrs[id][d]) sum[d] = true; });
      DIRS.forEach(function (d) { setDir("touch", d, sum[d]); btns[d].classList.toggle("on", sum[d]); });
    }
    dpad.addEventListener("pointerdown", function (e) { e.preventDefault(); if (handlers.any) handlers.any("touch", e); try { dpad.setPointerCapture(e.pointerId); } catch (x) {} update(e); });
    dpad.addEventListener("pointermove", function (e) { if (ptrs[e.pointerId]) { e.preventDefault(); update(e); } });
    function end(e) { if (!ptrs[e.pointerId]) return; delete ptrs[e.pointerId]; applyDpad(); }
    dpad.addEventListener("pointerup", end); dpad.addEventListener("pointercancel", end); dpad.addEventListener("lostpointercapture", end);
    [["bP", "P"], ["bK", "K"], ["bE", "E"]].forEach(function (p) {
      var el = root.querySelector("#" + p[0]);
      el.addEventListener("pointerdown", function (e) { e.preventDefault(); if (handlers.any) handlers.any("touch", e); el.classList.add("on"); press(p[1]); try { el.setPointerCapture(e.pointerId); } catch (x) {} });
      var up = function (e) { el.classList.remove("on"); };
      el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("lostpointercapture", up);
    });
    root.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }

  /* 게임패드 */
  var gpPrev = { L: false, R: false, U: false, D: false, P: false, K: false, S: false };
  function pollPad() {
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    var pad = null;
    for (var i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) { pad = pads[i]; break; }
    if (!pad) { if (gpPrev.any) { releaseAll("pad"); gpPrev.any = false; } return; }
    gpPrev.any = true;
    var ax = pad.axes[0] || 0, ay = pad.axes[1] || 0, b = pad.buttons;
    function bt(i) { return !!(b[i] && b[i].pressed); }
    var cur = { L: ax < -0.5 || bt(14), R: ax > 0.5 || bt(15), U: ay < -0.5 || bt(12), D: ay > 0.5 || bt(13),
      P: bt(2) || bt(3) || bt(5), K: bt(0) || bt(7), E: bt(1) || bt(4) || bt(6), S: bt(9) };
    DIRS.forEach(function (d) { setDir("pad", d, cur[d]); });
    if (cur.P && !gpPrev.P) press("P");
    if (cur.K && !gpPrev.K) press("K");
    if (cur.E && !gpPrev.E) press("E");
    if (cur.S && !gpPrev.S && handlers.pause) handlers.pause();
    if ((cur.P || cur.K || cur.E || cur.S) && handlers.any) handlers.any("pad");
    gpPrev.P = cur.P; gpPrev.K = cur.K; gpPrev.E = cur.E; gpPrev.S = cur.S;
  }
  B.input = {
    held: held, buf: buf, setDir: setDir, press: press, bindTouch: bindTouch, pollPad: pollPad,
    on: function (n, f) { handlers[n] = f; }, setClock: function (f) { tick = f; },
    clear: function () { buf.length = 0; }
  };
})(window.B = window.B || {});

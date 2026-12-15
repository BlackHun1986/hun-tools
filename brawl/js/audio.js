/* 골목 난투 - 효과음 (WebAudio 합성, 파일 없음) */
(function (B) {
  "use strict";
  var ac = null, master = null, noiseBuf = null, muted = false, last = {};
  try { muted = localStorage.getItem("brawl-mute") === "1"; } catch (e) {}
  function ensure() {
    if (ac) return ac;
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ac = new C();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.9;
    var comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6;
    master.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ac;
  }
  function unlock() { var a = ensure(); if (a && a.state === "suspended") a.resume(); }
  function tone(type, f0, f1, dur, vol, delay) {
    if (!ac) return;
    var t = ac.currentTime + (delay || 0);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, ftype, f0, f1, q, delay) {
    if (!ac) return;
    var t = ac.currentTime + (delay || 0);
    var s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    var f = ac.createBiquadFilter(); f.type = ftype; f.Q.value = q || 1;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    var g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  var S = {
    whoosh: function () { noise(0.14, 0.22, "bandpass", 500, 2600, 0.9); },
    whooshHeavy: function () { noise(0.26, 0.34, "bandpass", 260, 1700, 0.7); tone("sine", 160, 60, 0.2, 0.12); },
    hitL: function () { noise(0.07, 0.5, "bandpass", 2200, 900, 1.2); tone("sine", 220, 80, 0.09, 0.55); },
    hitM: function () { noise(0.1, 0.6, "bandpass", 1600, 500, 1); tone("sine", 170, 55, 0.14, 0.75); tone("square", 120, 50, 0.05, 0.12); },
    hitH: function () {
      noise(0.28, 0.85, "lowpass", 2400, 160, 0.8); tone("sine", 130, 34, 0.32, 1.0); tone("sawtooth", 90, 30, 0.12, 0.22);
      noise(0.08, 0.5, "highpass", 3500, 2000, 0.8);
    },
    thud: function () { tone("sine", 95, 32, 0.22, 0.8); noise(0.14, 0.4, "lowpass", 600, 120, 0.8); },
    slam: function () { tone("sine", 70, 24, 0.5, 1.0); noise(0.4, 0.8, "lowpass", 1400, 90, 0.7); tone("sawtooth", 60, 28, 0.25, 0.25); },
    dash: function () { noise(0.2, 0.28, "highpass", 900, 3200, 0.7); },
    hurt: function () { tone("sawtooth", 260, 120, 0.18, 0.25); },
    pickup: function () { tone("square", 660, 660, 0.07, 0.18); tone("square", 990, 990, 0.12, 0.18, 0.07); },
    ko: function () { tone("sawtooth", 300, 70, 0.5, 0.3); noise(0.4, 0.4, "lowpass", 1200, 100); },
    roar: function () { tone("sawtooth", 120, 55, 0.9, 0.4); tone("square", 80, 40, 0.9, 0.2); noise(0.8, 0.3, "lowpass", 900, 200, 1); },
    go: function () { tone("square", 523, 523, 0.1, 0.2); tone("square", 784, 784, 0.18, 0.2, 0.1); },
    ui: function () { tone("square", 440, 660, 0.08, 0.15); },
    start: function () { tone("square", 330, 330, 0.08, 0.2); tone("square", 495, 495, 0.08, 0.2, 0.08); tone("square", 660, 660, 0.2, 0.2, 0.16); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone("square", f, f, 0.2, 0.2, i * 0.13); }); },
    lose: function () { [392, 330, 262, 196].forEach(function (f, i) { tone("triangle", f, f * 0.98, 0.3, 0.3, i * 0.2); }); }
  };
  /* 타격음: 무게(1~3)·손/발·마무리에 따라 층을 쌓아요 (딱 하는 첫소리 + 몸통 울림 + 바삭한 잡음 + 묵직한 저음) */
  function hit(w, elem, fin, killed) {
    var v = 0.93 + Math.random() * 0.14, kick = elem === "K", foe = elem === "E";
    noise(0.025, 0.42 + w * 0.08, "highpass", 3600 * v, 2400, 0.8);                               // 딱 (타격 순간)
    tone("sine", (kick ? 250 : 190) * v * (1 - (w - 1) * 0.1), 52, 0.07 + w * 0.045, 0.5 + w * 0.14);   // 몸통
    noise(0.05 + w * 0.035, 0.38 + w * 0.06, "bandpass", (kick ? 2800 : 1700) * v, 520, 1.1);       // 바삭
    if (kick) tone("triangle", 1500 * v, 700, 0.05, 0.1);                                           // 발은 날카로운 챙
    if (foe) tone("sawtooth", 210 * v, 90, 0.14, 0.16);
    if (w >= 3) { tone("sine", 112 * v, 30, 0.32, 0.95); noise(0.2, 0.55, "lowpass", 1800, 120, 0.8); }
    if (fin) { tone("sine", 74, 22, 0.55, 1.0); noise(0.5, 0.7, "lowpass", 2600, 90, 0.7); tone("triangle", 880, 330, 0.28, 0.12); noise(0.12, 0.35, "highpass", 4200, 1800, 0.7, 0.03); }
    if (killed) tone("sawtooth", 220, 55, 0.32, 0.18, 0.04);
  }
  B.sfx = {
    hit: function (w, elem, fin, killed) {
      if (muted || !ensure()) return;
      var now = performance.now(); if (last.__hit && now - last.__hit < 22) return; last.__hit = now;
      try { hit(w || 1, elem, fin, killed); } catch (e) {}
    },
    unlock: unlock,
    play: function (n) {
      if (muted || !ensure() || !S[n]) return;
      var now = performance.now();
      if (last[n] && now - last[n] < 28) return;
      last[n] = now;
      try { S[n](); } catch (e) {}
    },
    isMuted: function () { return muted; },
    setMuted: function (m) { muted = !!m; try { localStorage.setItem("brawl-mute", muted ? "1" : "0"); } catch (e) {} if (master) master.gain.value = muted ? 0 : 0.9; }
  };
})(window.B = window.B || {});

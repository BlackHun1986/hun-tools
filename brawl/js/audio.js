/* 잠룡전설 - 소리: 효과음·배경음악은 CC0 파일(assets/audio, 출처는 CREDITS.md), 파일을 못 불러오면 WebAudio 합성음으로 대신해요 */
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
    powerup: function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone("square", f, f, 0.12, 0.2, i * 0.06); }); },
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

  /* ---------- 실제 소리 파일 (CC0, assets/audio/) : 있으면 이걸 쓰고, 못 불러왔으면 위의 합성음으로 대신해요 ---------- */
  var AV = "19", ADIR = "assets/audio/";
  var POOLS = { punch: 3, kick: 3, heavy: 3, hurt: 2, ko: 1, whoosh: 3, heal: 1, powerup: 1, clear: 1, over: 1, click: 1, start: 1 };
  var bufs = {}, samplesState = 0, unlocked = false;
  /* 파일은 페이지가 열리자마자 받아 두고(소리 없이), 첫 탭 때 디코딩해요 */
  var raw = {};
  function sampleNames() { var o = []; Object.keys(POOLS).forEach(function (k) { for (var i = 1; i <= POOLS[k]; i++) o.push([k, POOLS[k] > 1 ? k + i : k]); }); return o; }
  function prefetch() {
    sampleNames().forEach(function (p) {
      try { raw[p[1]] = fetch(ADIR + "sfx/" + p[1] + ".mp3?v=" + AV).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }); } catch (e) {}
    });
  }
  function loadSamples() {
    if (samplesState || !ac) return; samplesState = 1;
    sampleNames().forEach(function (p) {
      if (!bufs[p[0]]) bufs[p[0]] = [];
      if (!raw[p[1]]) return;
      raw[p[1]].then(function (ab) {
        return new Promise(function (ok, no) { var r = ac.decodeAudioData(ab, ok, no); if (r && r.then) r.then(ok, no); });
      }).then(function (b) { bufs[p[0]].push(b); }).catch(function () {});
    });
  }
  prefetch();
  /* 한 번 재생: 같은 종류가 여러 개면 무작위로 고르고, 속도(음높이)를 살짝 흔들어요 */
  function sample(k, vol, rate, jit, delay) {
    var list = bufs[k]; if (!ac || !list || !list.length) return false;
    var t = ac.currentTime + (delay || 0);
    var s = ac.createBufferSource(); s.buffer = list[(Math.random() * list.length) | 0];
    s.playbackRate.value = (rate || 1) * (1 + (Math.random() * 2 - 1) * (jit === undefined ? 0.06 : jit));
    var g = ac.createGain(); g.gain.value = vol === undefined ? 1 : vol;
    s.connect(g); g.connect(master); s.start(t);
    return true;
  }
  /* 이름 → 파일 소리 (끝의 수는 음량, 속도). 여기 없는 이름(go, roar)은 합성음 그대로 */
  var MAP = {
    whoosh: ["whoosh", 0.55, 1.0, 0.1], whooshHeavy: ["whoosh", 0.8, 0.8, 0.08], dash: ["whoosh", 0.7, 0.72, 0.08],
    thud: ["heavy", 0.55, 0.85, 0.06], slam: ["heavy", 1.0, 0.66, 0.05],
    hurt: ["hurt", 0.85, 1.0, 0.05], ko: ["ko", 1.0, 1.0, 0.04], pickup: ["heal", 0.9, 1.0, 0.02], powerup: ["powerup", 1.0, 1.0, 0],
    win: ["clear", 0.9, 1.0, 0], lose: ["over", 1.0, 1.0, 0], ui: ["click", 0.8, 1.0, 0.04], start: ["start", 0.8, 1.0, 0]
  };
  /* 타격: 무게(1~3)·손/발·마무리에 따라 파일 소리를 겹쳐요 */
  function hitSample(w, elem, fin, killed) {
    if (!bufs.punch || !bufs.punch.length || !bufs.heavy || !bufs.heavy.length) return false;
    var kick = elem === "K", foe = elem === "E";
    if (foe) { sample(kick ? "kick" : "punch", 0.7, 0.92); return true; }
    if (w <= 1) sample(kick ? "kick" : "punch", 0.95, 1);
    else if (w === 2) { sample(kick ? "kick" : "punch", 1, 0.96); sample("heavy", 0.4, 1.05, 0.05, 0.012); }
    else { sample("heavy", 1, 1); sample(kick ? "kick" : "punch", 0.55, 0.9, 0.05, 0.01); }
    if (fin) { sample("heavy", 1, 0.72, 0.03, 0.03); sample("heavy", 0.7, 1.1, 0.03, 0.07); }
    return true;
  }

  /* ---------- 배경음악 (HTMLAudio 루프, 장면이 바뀌면 부드럽게 교차) ---------- */
  var TRACKS = { title: ["title", 0.5], stage: ["stage", 0.42], alley: ["alley", 0.42], office: ["office", 0.42], boss: ["boss", 0.46] };   // alley = 2장 골목길 전투 배경음악
  var bgmExt = null, bgm = {}, want = null, cur = null, duck = 1, timer = 0, FADE = 700;
  function ext() {
    if (bgmExt) return bgmExt;
    try { var a = document.createElement("audio"); bgmExt = a.canPlayType && a.canPlayType('audio/ogg; codecs="opus"') ? "ogg" : "mp3"; } catch (e) { bgmExt = "mp3"; }
    return bgmExt;
  }
  function trackEl(n) {
    if (bgm[n]) return bgm[n];
    var a = new Audio(); a.loop = true; a.preload = "auto"; a.volume = 0;
    a.src = ADIR + "bgm/" + TRACKS[n][0] + "." + ext() + "?v=" + AV;
    return (bgm[n] = { el: a, v: 0, playing: false });
  }
  function bgmTick() {
    var step = 50 / FADE, busy = false;
    Object.keys(bgm).forEach(function (n) {
      var t = bgm[n], goal = (!muted && unlocked && !document.hidden && cur === n) ? TRACKS[n][1] * duck : 0;
      if (t.v < goal) t.v = Math.min(goal, t.v + step * TRACKS[n][1]); else if (t.v > goal) t.v = Math.max(goal, t.v - step * TRACKS[n][1]);
      try { t.el.volume = Math.max(0, Math.min(1, t.v)); } catch (e) {}
      if (t.v === 0 && goal === 0 && t.playing) { try { t.el.pause(); } catch (e) {} t.playing = false; }
      if (t.v !== goal) busy = true;
    });
    if (!busy) { clearInterval(timer); timer = 0; }
  }
  function bgmApply() {
    if (!unlocked) return;
    if (cur && !muted && !document.hidden) {
      var t = trackEl(cur);
      if (!t.playing) { t.playing = true; try { var p = t.el.play(); if (p && p.catch) p.catch(function () { t.playing = false; }); } catch (e) { t.playing = false; } }
    }
    if (!timer) timer = setInterval(bgmTick, 50);
  }
  function music(n) {
    if (n && !TRACKS[n]) n = null;
    want = n; if (n === cur) return;
    cur = n; bgmApply();
  }
  document.addEventListener("visibilitychange", function () { bgmApply(); });

  B.sfx = {
    hit: function (w, elem, fin, killed) {
      if (muted || !ensure()) return;
      var now = performance.now(); if (last.__hit && now - last.__hit < 22) return; last.__hit = now;
      try { if (!hitSample(w || 1, elem, fin, killed)) hit(w || 1, elem, fin, killed); } catch (e) {}
    },
    unlock: function () { unlock(); if (ac && !unlocked) { unlocked = true; loadSamples(); } bgmApply(); },
    music: music,
    duck: function (d) { var v = d ? 0.45 : 1; if (v !== duck) { duck = v; bgmApply(); } },
    play: function (n) {
      if (muted || !ensure() || !S[n]) return;
      var now = performance.now();
      if (last[n] && now - last[n] < 28) return;
      last[n] = now;
      try { var m = MAP[n]; if (!(m && sample(m[0], m[1], m[2], m[3]))) S[n](); } catch (e) {}
    },
    isMuted: function () { return muted; },
    setMuted: function (m) { muted = !!m; try { localStorage.setItem("brawl-mute", muted ? "1" : "0"); } catch (e) {} if (master) master.gain.value = muted ? 0 : 0.9; if (muted) Object.keys(bgm).forEach(function (n) { bgm[n].v = 0; try { bgm[n].el.volume = 0; bgm[n].el.pause(); } catch (e) {} bgm[n].playing = false; }); bgmApply(); }
  };
  /* 어느 화면이든 처음 손댄 순간 소리를 열어요(모바일은 터치 뒤에야 소리가 나요) */
  ["pointerup", "touchend", "mouseup", "click", "keydown"].forEach(function (ev) { window.addEventListener(ev, function () { B.sfx.unlock(); }, true); });
})(window.B = window.B || {});

/* 잠룡전설 - 화면 글자/버튼(HTML 겹침): 점수판, 안내, 기술표, 일시정지, 결과 */
(function (B) {
  "use strict";
  var ui = B.ui = B.ui || {};
  var el = {};
  function $(id) { return document.getElementById(id); }
  var lastCombo = 0, lastCd = -1, lastLow = null, lastBuff = null;
  /* 방향 화살표는 글꼴에 없으면 빈칸이 되는 폰이 있어서, 글자 대신 SVG로 그려요 (↓ 기준으로 돌림) */
  var ARROT = { "↓": 0, "↑": 180, "←": 90, "→": -90 };
  function arrowSvg(ch, cls) {
    return '<svg class="ar ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(' + ARROT[ch] + 'deg)"><path d="M12 4v15M5.5 12.5L12 19l6.5-6.5"/></svg>';
  }
  function arrowsHtml(s) { return s.replace(/[↑↓←→]/g, function (c) { return arrowSvg(c, "tx"); }); }
  ui.arrowsHtml = arrowsHtml;
  function keyChip(k) {
    if (ARROT[k] !== undefined) return '<i class="k a" aria-label="' + k + '">' + arrowSvg(k) + "</i>";
    var cls = k === "손" ? "p" : k === "발" ? "f" : k === "회피" ? "e" : "a";
    return '<i class="k ' + cls + '">' + k + "</i>";
  }
  ui.recipes = function (container) {
    var h = "";
    B.hero.recipes.forEach(function (r) {
      h += '<div class="rc"><span class="rk">' + r.keys.map(function (k, i) { var m = /^(.)×(\d)$/.exec(k); return (i ? '<b class="then">›</b>' : "") + (m ? keyChip(m[1]) + '<b class="rep">×' + m[2] + "</b>" : keyChip(k)); }).join("") + '</span><span class="rt"><strong>' + r.name + "</strong><small>" + arrowsHtml(r.desc) + "</small></span></div>";
    });
    container.innerHTML = h;
  };
  ui.init = function () {
    ["hpP", "hpPg", "ename", "hpE", "hpEg", "ebox", "pbox", "combo", "go", "banner", "title", "pause", "over", "clear", "overStats", "clearStats", "bE", "evhud", "gauge", "gaugeFill"].forEach(function (id) { el[id] = $(id); });
    el.sec = el.bE.querySelector(".sec");
    el.bannerText = el.banner.querySelector("span");
    Array.prototype.forEach.call(document.querySelectorAll(".recipes"), ui.recipes);
    Array.prototype.forEach.call(document.querySelectorAll(".arrs"), function (n) { n.innerHTML = arrowsHtml(n.textContent); });
    // 얼굴 그림: 게임 속 훈 스프라이트(대기 3번 프레임, 오른쪽 보기)의 머리·어깨를 잘라 2배 최근접 확대한 assets/hero_portrait.png
    var c = $("face"), x = c.getContext("2d");
    c.width = 52; c.height = 52; x.imageSmoothingEnabled = false;
    var pim = new Image();
    pim.onload = function () { x.clearRect(0, 0, 52, 52); x.drawImage(pim, 0, 0, 52, 52); };
    pim.src = "assets/hero_portrait.png?v=30";
    /* 예전 따로 그린 얼굴 (이제는 쓰지 않음)
    B.gfx.setCtx(x);
    var g = B.gfx;
    g.rect(0, 0, 20, 20, "#2a2240");
    g.rect(0, 14, 20, 6, "#1c1630");
    g.rect(0, 16, 20, 4, "#232a45"); g.rect(3, 15, 14, 2, "#2f3960"); g.rect(9, 15, 2, 5, "#14101c");
    g.disc(10, 10, 7, "#14101c"); g.disc(10, 10, 6, "#f1b98a"); g.rect(6, 15, 8, 1, "#e0a477");
    g.rect(3, 2, 14, 6, "#14101c"); g.rect(4, 3, 12, 5, "#1b1620");
    g.rect(4, 8, 2, 4, "#1b1620"); g.rect(14, 8, 2, 4, "#1b1620");
    g.rect(5, 1, 2, 2, "#1b1620"); g.rect(9, 0, 2, 3, "#1b1620"); g.rect(13, 1, 2, 2, "#1b1620");
    g.rect(6, 10, 2, 2, "#14101c"); g.rect(12, 10, 2, 2, "#14101c"); g.rect(9, 14, 3, 1, "#a1634a");
    g.rect(14, 3, 2, 1, "#4a4260");
    */
  };
  ui.hudReset = function () { lastCombo = 0; lastCd = -1; el.combo.className = ""; el.go.classList.remove("show"); el.ebox.classList.remove("show"); el.banner.className = ""; ui.hud(); };
  ui.hideAll = function () { ["title", "pause", "over", "clear"].forEach(function (k) { el[k].classList.remove("show"); }); };
  ui.show = function (k) { ui.hideAll(); el[k].classList.add("show"); };
  ui.banner = function (txt, cls) {
    el.bannerText.textContent = txt; el.banner.className = "";
    void el.banner.offsetWidth;
    el.banner.className = "show " + (cls || "");
  };
  ui.evDenied = function () {
    el.bE.classList.remove("denied"); void el.bE.offsetWidth; el.bE.classList.add("denied");
    el.evhud.classList.remove("denied"); void el.evhud.offsetWidth; el.evhud.classList.add("denied");
  };
  function pct(v, m) { return Math.max(0, Math.min(100, v / m * 100)) + "%"; }
  var TIER = [[12, "미쳤다!!"], [8, "대단해!"], [5, "좋아요!"]];
  ui.hud = function () {
    var G = B.G, p = G.player; if (!p) return;
    el.hpP.style.width = pct(p.hp, p.maxhp); el.hpPg.style.width = pct(p.hp, p.maxhp);
    el.gaugeFill.style.width = pct(G.gauge, 100);
    var ub = G.buff > 0; if (ub !== lastBuff) { lastBuff = ub; el.gauge.classList.toggle("buff", ub); }
    el.gauge.classList.toggle("warn", ub && G.buff < 180);
    var low = p.hp / p.maxhp < 0.3; if (low !== lastLow) { lastLow = low; el.pbox.classList.toggle("low", low); }
    var t = G.target;
    if (t && G.targetT > 0) {
      el.ebox.classList.add("show");
      el.ename.textContent = t.def.name;
      el.hpE.style.width = pct(t.hp, t.maxhp); el.hpEg.style.width = pct(t.hp, t.maxhp);
      el.ebox.classList.toggle("boss", !!t.def.boss);
    } else el.ebox.classList.remove("show");
    if (G.combo >= 2) {
      if (G.combo !== lastCombo) {
        el.combo.querySelector("b").textContent = G.combo;
        var tier = ""; for (var i = 0; i < TIER.length; i++) if (G.combo >= TIER[i][0]) { tier = TIER[i][1]; break; }
        el.combo.querySelector("em").textContent = tier;
        el.combo.className = ""; void el.combo.offsetWidth; el.combo.className = "show pop" + (G.combo >= 8 ? " hot" : "");
      }
    } else if (lastCombo >= 2 && G.combo < 2) el.combo.className = "";
    lastCombo = G.combo;
    el.go.classList.toggle("show", G.wst === "clear" && G.wt > 12);
    // 회피 쿨타임
    var cd = Math.round(p.evCd / B.core.EVADE_CD * 1000) / 1000;
    if (cd !== lastCd) {
      var was = lastCd; lastCd = cd;
      el.bE.style.setProperty("--cd", cd);
      el.evhud.style.setProperty("--cd", cd);
      el.bE.classList.toggle("cool", cd > 0); el.evhud.classList.toggle("cool", cd > 0);
      el.sec.textContent = cd > 0 ? Math.ceil(p.evCd / 60) : "";
      if (cd === 0 && was > 0) { el.bE.classList.remove("ready"); void el.bE.offsetWidth; el.bE.classList.add("ready"); el.evhud.classList.remove("ready"); void el.evhud.offsetWidth; el.evhud.classList.add("ready"); }
    }
  };
  function mmss(t) { var s = Math.floor(t / 60); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function stat(label, val, cls) { return '<div class="' + (cls || "") + '"><small>' + label + '</small><b class="num">' + val + "</b></div>"; }
  ui.showEnd = function (win) {
    var G = B.G;
    if (win) {
      var hp = Math.max(0, Math.round(G.player.hp)), rank = hp >= 70 ? "S" : hp >= 40 ? "A" : hp >= 15 ? "B" : "C";
      var ch = B.STAGE && B.STAGE.chapter, nx = B.story && B.story.next(B.STAGE.id);
      $("clearTitle").textContent = (ch ? ch.title : "스테이지") + " 클리어!";
      $("clearLine").textContent = (B.STAGE.boss && B.STAGE.boss.clear) || "보스를 쓰러뜨렸어요";
      $("btnNext").style.display = nx ? "" : "none";
      el.clearStats.innerHTML = stat("등급", rank, "rank") + stat("걸린 시간", mmss(G.time)) + stat("최고 연타", G.maxCombo) + stat("남은 체력", hp);
      ui.show("clear");
    } else {
      el.overStats.innerHTML = stat("최고 연타", G.maxCombo) + stat("도달한 곳", "웨이브 " + (G.wave + 1));
      ui.show("over");
    }
  };
  /* ---------- 컷신 글상자: 탭/키로 다음 칸, 건너뛰기 버튼·Esc 로 한 번에 넘김 ---------- */
  var S = { panels: null, i: 0, done: null, onPanel: null, full: "", n: 0, timer: 0, on: false, el: null };
  function sEl() {
    if (!S.el) S.el = { root: $("story"), box: $("sbox"), who: $("swho"), txt: $("stxt"), sub: $("ssub"), skip: $("sskip") };
    return S.el;
  }
  function showPanel() {
    var e = sEl(), p = S.panels[S.i];
    e.box.className = "sbox" + (p.cap ? " cap" : "") + (p.tease ? " tease" : "");
    e.who.textContent = p.cap ? "" : (p.who || "");
    e.sub.textContent = ""; S.full = p.text; S.n = 0; e.txt.textContent = "";
    e.box.classList.remove("in"); void e.box.offsetWidth; e.box.classList.add("in");
    e.root.setAttribute("data-i", S.i + 1); e.root.setAttribute("data-n", S.panels.length);
    if (S.onPanel) S.onPanel(p, S.i);
    clearInterval(S.timer);
    S.timer = setInterval(function () {
      S.n += 1; e.txt.textContent = S.full.slice(0, S.n);
      if (S.n >= S.full.length) { clearInterval(S.timer); S.timer = 0; if (p.sub) e.sub.textContent = p.sub; }
    }, 34);
  }
  function finishTyping() {
    var e = sEl(), p = S.panels[S.i];
    clearInterval(S.timer); S.timer = 0; S.n = S.full.length; e.txt.textContent = S.full; if (p.sub) e.sub.textContent = p.sub;
  }
  function closeStory() {
    clearInterval(S.timer); S.timer = 0; S.on = false; sEl().root.classList.remove("show");
    var d = S.done; S.done = null; S.panels = null; if (d) d();
  }
  ui.story = {
    isOpen: function () { return S.on; },
    open: function (panels, done, onPanel) {
      ui.hideAll(); S.panels = panels; S.i = 0; S.done = done; S.onPanel = onPanel; S.on = true;
      var e = sEl(); e.root.classList.add("show");
      if (!e.root.getAttribute("data-bound")) {
        e.root.setAttribute("data-bound", "1");
        e.root.addEventListener("pointerdown", function (ev) { ev.preventDefault(); if (B.sfx) B.sfx.unlock(); ui.story.advance(); });
        e.skip.addEventListener("pointerdown", function (ev) { ev.preventDefault(); ev.stopPropagation(); ui.story.skip(); });
      }
      showPanel();
    },
    advance: function () {
      if (!S.on) return;
      if (S.timer) { finishTyping(); return; }
      if (B.sfx) B.sfx.play("ui");
      S.i++;
      if (S.i >= S.panels.length) closeStory(); else showPanel();
    },
    skip: function () { if (S.on) closeStory(); }
  };
  ui.syncMute = function () {
    var m = B.sfx.isMuted();
    Array.prototype.forEach.call(document.querySelectorAll(".muteBtn"), function (b) { b.innerHTML = '<svg class="i"><use href="#i-' + (m ? "mute" : "sound") + '"/></svg>' + (m ? "소리 꺼짐" : "소리 켜짐"); });
  };
})(window.B = window.B || {});

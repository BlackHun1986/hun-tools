/* 골목 난투 - 화면 글자/버튼(HTML 겹침): 점수판, 안내, 기술표, 일시정지, 결과 */
(function (B) {
  "use strict";
  var ui = B.ui = B.ui || {};
  var el = {};
  function $(id) { return document.getElementById(id); }
  var lastCombo = 0, lastCd = -1, lastLow = null;
  function keyChip(k) {
    var cls = k === "손" ? "p" : k === "발" ? "f" : k === "회피" ? "e" : "a";
    return '<i class="k ' + cls + '">' + k + "</i>";
  }
  ui.recipes = function (container) {
    var h = "";
    B.hero.recipes.forEach(function (r) {
      h += '<div class="rc"><span class="rk">' + r.keys.map(function (k, i) { var m = /^(.)×(\d)$/.exec(k); return (i ? '<b class="then">›</b>' : "") + (m ? keyChip(m[1]) + '<b class="rep">×' + m[2] + "</b>" : keyChip(k)); }).join("") + '</span><span class="rt"><strong>' + r.name + "</strong><small>" + r.desc + "</small></span></div>";
    });
    container.innerHTML = h;
  };
  ui.init = function () {
    ["hpP", "hpPg", "ename", "hpE", "hpEg", "ebox", "pbox", "combo", "go", "banner", "title", "pause", "over", "clear", "overStats", "clearStats", "bE", "evhud"].forEach(function (id) { el[id] = $(id); });
    el.sec = el.bE.querySelector(".sec");
    el.bannerText = el.banner.querySelector("span");
    Array.prototype.forEach.call(document.querySelectorAll(".recipes"), ui.recipes);
    // 얼굴 그림 (도트)
    var c = $("face"), x = c.getContext("2d");
    B.gfx.setCtx(x);
    var g = B.gfx;
    g.rect(0, 0, 20, 20, "#2a2240");
    g.rect(0, 14, 20, 6, "#1c1630");
    g.disc(10, 11, 7, "#14101c"); g.disc(10, 11, 6, "#f1b98a"); g.rect(5, 15, 10, 2, "#e0a477");
    g.rect(3, 3, 14, 6, "#14101c"); g.rect(4, 4, 12, 5, "#1b1620");
    g.rect(5, 1, 2, 3, "#1b1620"); g.rect(9, 0, 2, 4, "#1b1620"); g.rect(13, 1, 2, 3, "#1b1620");
    g.rect(3, 9, 14, 2, "#e0323c"); g.rect(13, 10, 5, 2, "#e0323c"); g.rect(1, 9, 3, 1, "#e0323c"); g.rect(0, 11, 4, 1, "#e0323c");
    g.rect(12, 12, 2, 3, "#14101c"); g.rect(11, 17, 5, 1, "#a1634a");
    g.rect(14, 3, 2, 1, "#4a4260");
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
      el.clearStats.innerHTML = stat("등급", rank, "rank") + stat("걸린 시간", mmss(G.time)) + stat("최고 연타", G.maxCombo) + stat("남은 체력", hp);
      ui.show("clear");
    } else {
      el.overStats.innerHTML = stat("최고 연타", G.maxCombo) + stat("도달한 곳", "웨이브 " + (G.wave + 1));
      ui.show("over");
    }
  };
  ui.syncMute = function () {
    var m = B.sfx.isMuted();
    Array.prototype.forEach.call(document.querySelectorAll(".muteBtn"), function (b) { b.innerHTML = '<svg class="i"><use href="#i-' + (m ? "mute" : "sound") + '"/></svg>' + (m ? "소리 꺼짐" : "소리 켜짐"); });
  };
})(window.B = window.B || {});

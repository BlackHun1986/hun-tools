/* 골목 난투 - 화면 글자/버튼(HTML 겹침): 점수판, 안내, 기술표, 일시정지, 결과 */
(function (B) {
  "use strict";
  var ui = B.ui = B.ui || {};
  var el = {};
  function $(id) { return document.getElementById(id); }
  var lastCombo = 0;
  function keyChip(k) {
    var cls = k === "손" ? "p" : k === "발" ? "f" : "a";
    return '<i class="k ' + cls + '">' + k + "</i>";
  }
  ui.recipes = function (container) {
    var h = "";
    B.M.RECIPES.forEach(function (r) {
      h += '<div class="rc"><span class="rk">' + r.keys.map(function (k, i) { return (i ? '<b class="then">›</b>' : "") + keyChip(k); }).join("") + '</span><span class="rt"><strong>' + r.name + "</strong><small>" + r.desc + "</small></span></div>";
    });
    container.innerHTML = h;
  };
  ui.init = function () {
    ["hpP", "hpPg", "ename", "hpE", "hpEg", "ebox", "combo", "go", "banner", "title", "pause", "over", "clear", "overStats", "clearStats"].forEach(function (id) { el[id] = $(id); });
    Array.prototype.forEach.call(document.querySelectorAll(".recipes"), ui.recipes);
    var c = $("face"), x = c.getContext("2d");
    B.gfx.setCtx(x);
    var g = B.gfx;
    g.rect(0, 0, 20, 20, "#2a2438");
    g.disc(10, 11, 7, "#14101c"); g.disc(10, 11, 6, "#f1b98a");
    g.rect(3, 3, 14, 6, "#14101c"); g.rect(4, 4, 12, 5, "#1b1620");
    g.rect(5, 1, 2, 3, "#1b1620"); g.rect(9, 0, 2, 4, "#1b1620"); g.rect(13, 1, 2, 3, "#1b1620");
    g.rect(3, 9, 14, 2, "#e0323c"); g.rect(13, 10, 5, 2, "#e0323c");
    g.rect(12, 12, 2, 3, "#14101c"); g.rect(11, 17, 5, 1, "#a1634a");
  };
  ui.hudReset = function () { lastCombo = 0; el.combo.className = ""; el.go.classList.remove("show"); el.ebox.classList.remove("show"); el.banner.className = ""; ui.hud(); };
  ui.hideAll = function () { ["title", "pause", "over", "clear"].forEach(function (k) { el[k].classList.remove("show"); }); };
  ui.show = function (k) { ui.hideAll(); el[k].classList.add("show"); };
  ui.banner = function (txt, cls) {
    el.banner.textContent = txt; el.banner.className = "";
    void el.banner.offsetWidth;
    el.banner.className = "show " + (cls || "");
  };
  function pct(v, m) { return Math.max(0, Math.min(100, v / m * 100)) + "%"; }
  ui.hud = function () {
    var G = B.G, p = G.player; if (!p) return;
    el.hpP.style.width = pct(p.hp, p.maxhp); el.hpPg.style.width = pct(p.hp, p.maxhp);
    var t = G.target;
    if (t && G.targetT > 0) {
      el.ebox.classList.add("show");
      el.ename.textContent = t.def.name;
      el.hpE.style.width = pct(t.hp, t.maxhp); el.hpEg.style.width = pct(t.hp, t.maxhp);
      el.ebox.classList.toggle("boss", !!t.def.boss);
    } else el.ebox.classList.remove("show");
    if (G.combo >= 2) {
      if (G.combo !== lastCombo) { el.combo.innerHTML = "<b>" + G.combo + "</b><span>HIT!</span>"; el.combo.className = ""; void el.combo.offsetWidth; el.combo.className = "show pop" + (G.combo >= 6 ? " hot" : ""); }
    } else if (lastCombo >= 2 && G.combo < 2) el.combo.className = "";
    lastCombo = G.combo;
    el.go.classList.toggle("show", G.wst === "clear" && G.wt > 12);
  };
  function mmss(t) { var s = Math.floor(t / 60); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  ui.showEnd = function (win) {
    var G = B.G;
    if (win) {
      el.clearStats.innerHTML = "<div><small>걸린 시간</small><b>" + mmss(G.time) + "</b></div><div><small>최고 콤보</small><b>" + G.maxCombo + "</b></div><div><small>남은 체력</small><b>" + Math.max(0, Math.round(G.player.hp)) + "</b></div>";
      ui.show("clear");
    } else {
      el.overStats.innerHTML = "<div><small>최고 콤보</small><b>" + G.maxCombo + "</b></div><div><small>도달한 곳</small><b>웨이브 " + (G.wave + 1) + "</b></div>";
      ui.show("over");
    }
  };
  ui.syncMute = function () { var m = B.sfx.isMuted(); Array.prototype.forEach.call(document.querySelectorAll(".muteBtn"), function (b) { b.textContent = m ? "🔇 소리 꺼짐" : "🔊 소리 켜짐"; }); };
})(window.B = window.B || {});

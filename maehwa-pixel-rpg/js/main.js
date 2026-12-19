import { loadAllAssets } from "./assets.js?v=v2.01";
import { GameEngine } from "./engine.js?v=v2.01";
import { GameUI } from "./ui.js?v=v2.01";
import { STORY_SCRIPTS, SWORD_MAP } from "./data.js?v=v2.01";
import { MAPS } from "./maps.js?v=v2.01";

async function boot() {
  const canvas = document.getElementById("game");
  const textCanvas = document.getElementById("text-overlay");
  await loadAllAssets();

  let ui = null;
  const engine = new GameEngine(canvas, textCanvas, {
    onBanner: (sub, title) => ui && ui.showBanner(sub, title),
    onContextChange: (ctx) => ui && ui.setContext(ctx),
    onStory: (script, done) => ui && ui.startStory(script, done),
    onOpenModal: (kind) => ui && ui.openModal(kind),
    onHudDirty: () => ui && ui.syncHud()
  });

  ui = new GameUI(engine);

  if (engine.hasSave()) {
    ui.el.btnContinue.classList.remove("hidden");
  }

  ui.el.btnContinue.addEventListener("click", () => {
    ui.hideTitle();
    engine.loadGame();
    engine.mode = "play";
    ui.showGameplayChrome(true);
    ui.syncHud();
  });

  const startNewGame = (clearSave) => {
    if (clearSave) {
      try { localStorage.removeItem("maehwa_v5_save"); } catch {}
      ui.el.btnContinue.classList.add("hidden");
    }
    ui.hideTitle();
    engine.resetState();
    engine.loadMap("village", 215, false);
    ui.showGameplayChrome(true);
    ui.syncHud();
    ui.startStory(STORY_SCRIPTS.prologue, () => {
      ui.showBanner("화산의 재건", "화산파 본관 마을");
    });
  };

  ui.el.btnNewgame.addEventListener("click", () => {
    if (engine.hasSave()) {
      ui.openNewGameConfirm(() => startNewGame(true));
    } else {
      startNewGame(false);
    }
  });

  // Hidden dev keyboard hooks (never shown in UI)
  window.addEventListener("keydown", (e) => {
    if (engine.mode !== "play") return;
    if (e.key === "ArrowLeft") engine.input.left = true;
    if (e.key === "ArrowRight") engine.input.right = true;
    if (e.key === "ArrowUp") engine.triggerContext();
    if (e.key === " ") engine.triggerAction("attack");
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft") engine.input.left = false;
    if (e.key === "ArrowRight") engine.input.right = false;
  });

  engine.loadMap("village", 240, false, false); // 타이틀 미리보기 — 기존 저장 데이터를 덮어쓰지 않음

  // Optional verification query params
  const q = new URLSearchParams(location.search);
  if (q.get("skipintro") === "1") {
    ui.hideTitle();
    engine.resetState();
    if (q.get("lv")) {
      engine.state.level = Math.max(1, parseInt(q.get("lv"), 10) || 1);
      engine.state.hp = engine.getMaxHp();
      engine.state.mp = engine.getMaxMp();
    }
    if (q.get("silver")) engine.state.silver = parseInt(q.get("silver"), 10) || 0;
    if (q.get("unlock") === "all") engine.state.unlockedSkills = ["skill1", "skill2", "skill3", "skill4", "skill5", "skill6", "skill7", "skill8"];
    if (q.get("slots")) {
      const sl = q.get("slots").split(",").filter(Boolean).slice(0, 3);
      if (sl.length === 3) engine.state.skillSlots = sl;
    }
    const sw = q.get("sword");
    if (sw && SWORD_MAP[sw]) {
      if (!engine.state.ownedSwords.includes(sw)) engine.state.ownedSwords.push(sw);
      engine.state.equippedSword = sw;
    }
    const targetMap = MAPS[q.get("map")] ? q.get("map") : "village";
    const spawnX = q.get("x") ? parseFloat(q.get("x")) : (targetMap === "village" ? 310 : 160);
    engine.bossIntroSeen = q.get("nobossintro") === "1";
    engine.jongnamIntroSeen = q.get("nobossintro") === "1";
    engine.loadMap(targetMap, spawnX, false);
    engine.mode = "play";
    ui.showGameplayChrome(true);
    ui.syncHud();
    if (q.get("bagdemo") === "1") {
      engine.state.ownedSwords = ["sword_wood", "sword_bamboo", "sword_bandit", "sword_apprentice", "sword_steel", "sword_plum", "sword_petal", "sword_flame", "sword_tiger", "sword_blossom"];
      engine.state.equippedSword = "sword_blossom";
      engine.state.hpSmall = 8;
      engine.state.hpMid = 4;
      engine.state.hpLarge = 2;
      engine.state.mpPotions = 5;
      engine.state.elixirShards = { elixir_1: 12, elixir_2: 8, elixir_3: 5 };
      engine.state.elixirsUsed = { elixir_1: 3, elixir_2: 1, elixir_3: 0 };
      engine.state.shards = { shard_steel: 14, shard_plum: 9, shard_flame: 6 };
      engine.state.skillPages = { page_skill1: 5, page_skill2: 4, page_skill3: 3, page_skill5: 6, page_skill7: 4 };
    }
    if (q.get("modal")) ui.openModal(q.get("modal"));
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    engine.step(dt);
    engine.render();
    if (engine.mode === "play") ui.syncHud();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.__maehwa = { engine, ui };
  document.documentElement.dataset.ready = "1";
}

boot().catch((err) => {
  console.error("매화재림 초기화 실패:", err);
});

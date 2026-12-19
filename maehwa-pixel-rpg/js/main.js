import { loadAllAssets } from "./assets.js";
import { GameEngine } from "./engine.js";
import { GameUI } from "./ui.js";
import { STORY_SCRIPTS, SWORD_MAP } from "./data.js";
import { MAPS } from "./maps.js";

async function boot() {
  const canvas = document.getElementById("game");
  await loadAllAssets();

  let ui = null;
  const engine = new GameEngine(canvas, {
    onBanner: (sub, title) => ui && ui.showBanner(sub, title),
    onContextChange: (ctx) => ui && ui.setContext(ctx),
    onStory: (script, done) => ui && ui.startStory(script, done),
    onOpenModal: (kind) => ui && ui.openModal(kind),
    onHudDirty: () => ui && ui.syncHud()
  });

  ui = new GameUI(engine);

  // Title buttons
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

  ui.el.btnNewgame.addEventListener("click", () => {
    ui.hideTitle();
    engine.resetState();
    engine.loadMap("village", 164, false);
    ui.showGameplayChrome(true);
    ui.syncHud();
    ui.startStory(STORY_SCRIPTS.prologue, () => {
      ui.showBanner("화산의 재건", "화산파 본관 마을");
    });
  });

  // Hidden dev keyboard hooks (NEVER shown in UI)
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

  // Initial background preview on title screen
  engine.loadMap("village", 180, false);

  // Optional test/verification query params (?skipintro=1&map=hunting&x=1220&lv=8&sword=sword_legend&modal=smith)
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
    if (q.get("shards")) engine.state.swordShards = parseInt(q.get("shards"), 10) || 0;
    const sw = q.get("sword");
    if (sw && SWORD_MAP[sw]) {
      if (!engine.state.ownedSwords.includes(sw)) engine.state.ownedSwords.push(sw);
      engine.state.equippedSword = sw;
    }
    const targetMap = MAPS[q.get("map")] ? q.get("map") : "village";
    const spawnX = q.get("x") ? parseFloat(q.get("x")) : (targetMap === "village" ? 210 : 120);
    engine.bossIntroSeen = q.get("nobossintro") === "1";
    engine.loadMap(targetMap, spawnX, false);
    engine.mode = "play";
    ui.showGameplayChrome(true);
    ui.syncHud();
    if (q.get("modal")) ui.openModal(q.get("modal"));
  }

  // Fixed-timestep 60fps loop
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

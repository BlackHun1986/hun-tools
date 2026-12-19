import {
  CANVAS_W, CANVAS_H, GROUND_Y,
  GROWTH_STAGES, getStageForLevel, expForNextLevel,
  SWORDS, SWORD_MAP, SKILLS, SHOP_ITEMS, QUESTS, SPRITE_META, STORY_SCRIPTS
} from "./data.js";
import { IMG } from "./assets.js";
import { SFX } from "./audio.js";
import { MAPS, renderMapBackground } from "./maps.js";

const SAVE_KEY = "maehwa_v3_save";

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

export class GameEngine {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = false;
    this.cb = callbacks || {};

    // Offscreen scratch canvas for exact-silhouette white hit-flash
    this.flashCanvas = document.createElement("canvas");
    this.flashCanvas.width = 128;
    this.flashCanvas.height = 128;
    this.flashCtx = this.flashCanvas.getContext("2d");
    this.flashCtx.imageSmoothingEnabled = false;

    this.mode = "title"; // title | play | story | modal | pause
    this.time = 0;
    this.hitstop = 0;
    this.slowMo = 0;
    this.shakeT = 0;
    this.shakeMag = 0;
    this.fadeAlpha = 0;
    this.fadeDir = 0;
    this.pendingWarp = null;

    this.input = { left: false, right: false, up: false };
    this.mapId = "village";
    this.camX = 0;

    this.enemies = [];
    this.fxList = [];
    this.projectiles = [];
    this.particles = [];
    this.floaters = [];
    this.afterimages = [];

    this.dummy = {
      x: 282, y: GROUND_Y, wobble: 0, wobbleV: 0, flash: 0, combo: 0, comboT: 0
    };

    this.ambientPetals = Array.from({ length: 18 }, () => ({
      x: Math.random() * CANVAS_W,
      y: Math.random() * GROUND_Y,
      vx: -8 - Math.random() * 14,
      vy: 10 + Math.random() * 14,
      ph: Math.random() * 6.28,
      sz: Math.random() < 0.5 ? 2 : 3
    }));

    this.bossIntroSeen = false;
    this.activeContext = null;

    this.resetState();
  }

  resetState() {
    this.state = {
      level: 1,
      exp: 0,
      hp: 100,
      mp: 60,
      elixirCount: 0,
      silver: 30,
      swordShards: 0,
      pillShards: 0,
      hpPotions: 2,
      mpPotions: 2,
      ownedSwords: ["sword_wood"],
      equippedSword: "sword_wood",
      questsDone: [],
      elderTalked: false,
      tigerSlain: 0,
      mapId: "village",
      playerX: 164
    };
    this.initPlayer(164);
  }

  hasSave() {
    try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
  }

  saveGame() {
    try {
      this.state.mapId = this.mapId;
      this.state.playerX = Math.round(this.player.x);
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch {}
  }

  loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      this.state = { ...this.state, ...parsed };
      this.mapId = MAPS[this.state.mapId] ? this.state.mapId : "village";
      this.initPlayer(this.state.playerX || 164);
      this.loadMap(this.mapId, this.state.playerX || 164, false);
      return true;
    } catch {
      return false;
    }
  }

  getMaxHp() {
    const st = getStageForLevel(this.state.level);
    return 100 + st.hpBonus + this.state.elixirCount * 25;
  }

  getMaxMp() {
    const st = getStageForLevel(this.state.level);
    return 60 + st.mpBonus + this.state.elixirCount * 15;
  }

  getAttackPower() {
    const st = getStageForLevel(this.state.level);
    const sw = SWORD_MAP[this.state.equippedSword] || SWORDS[0];
    return 8 + st.atkBonus + sw.atk + this.state.elixirCount * 4;
  }

  getCurrentStage() {
    return getStageForLevel(this.state.level);
  }

  initPlayer(x) {
    this.player = {
      x,
      y: GROUND_Y,
      vx: 0,
      dir: 1,
      anim: "idle",
      frame: 0,
      animT: 0,
      attackT: 0,
      attackKind: "attack",
      attackHitDone: false,
      comboStep: 0,
      comboResetT: 0,
      dashT: 0,
      invulnT: 0,
      flashT: 0,
      cds: { attack: 0, dash: 0, skill1: 0, skill2: 0, skill3: 0 },
      queuedSkill2: 0,
      queuedSkill2T: 0
    };
  }

  loadMap(mapId, spawnX, withBanner = true) {
    const map = MAPS[mapId];
    if (!map) return;
    this.mapId = mapId;
    this.state.mapId = mapId;
    this.player.x = clamp(spawnX ?? 80, 26, map.width - 26);
    this.player.y = map.groundY;
    this.player.vx = 0;
    this.fxList = [];
    this.projectiles = [];
    this.particles = [];
    this.floaters = [];
    this.afterimages = [];

    this.enemies = [];
    if (map.spawns) {
      for (const sp of map.spawns) {
        this.enemies.push(this.createEnemy(sp.kind, sp.x));
      }
    }

    this.camX = clamp(this.player.x - CANVAS_W * 0.45, 0, Math.max(0, map.width - CANVAS_W));
    if (withBanner && this.cb.onBanner) {
      this.cb.onBanner(map.isInterior ? "실내 이동" : "지역 이동", map.name);
    }
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
  }

  createEnemy(kind, homeX) {
    if (kind === "bandit") {
      return {
        kind, name: "산적", sprite: "bandit_sd", isBoss: false,
        x: homeX, homeX, y: GROUND_Y, dir: -1,
        hp: 75, maxHp: 75, atk: 11, speed: 46, reach: 38, aggro: 165,
        anim: "idle", frame: 0, animT: 0,
        state: "patrol", stateT: 1 + Math.random(), attackCd: 0, hitDone: false,
        flashT: 0, vx: 0, dead: false, respawnT: 0,
        rewards: { exp: 26, silver: [14, 22], swordShardChance: 0.75, pillShardChance: 0.35 }
      };
    }
    if (kind === "wolf") {
      return {
        kind, name: "산늑대", sprite: "wolf", isBoss: false,
        x: homeX, homeX, y: GROUND_Y, dir: -1,
        hp: 95, maxHp: 95, atk: 15, speed: 74, reach: 42, aggro: 195,
        anim: "idle", frame: 0, animT: 0,
        state: "patrol", stateT: 0.8 + Math.random(), attackCd: 0, hitDone: false,
        flashT: 0, vx: 0, dead: false, respawnT: 0,
        rewards: { exp: 36, silver: [18, 28], swordShardChance: 0.85, pillShardChance: 0.55 }
      };
    }
    return {
      kind: "boss_tiger", name: "화산 맹호", sprite: "boss_tiger", isBoss: true,
      x: homeX, homeX, y: GROUND_Y, dir: -1,
      hp: 420, maxHp: 420, atk: 24, speed: 62, reach: 60, aggro: 240,
      anim: "idle", frame: 0, animT: 0,
      state: "patrol", stateT: 1.2, attackCd: 0, hitDone: false,
      flashT: 0, vx: 0, dead: false, respawnT: 0,
      rewards: { exp: 140, silver: [85, 115], swordShardMin: 2, pillShardMin: 2 }
    };
  }

  requestWarp(targetMap, targetX) {
    if (this.pendingWarp) return;
    this.pendingWarp = { targetMap, targetX };
    this.fadeDir = 1;
    SFX.playClick();
  }

  usePotion(type) {
    if (this.mode !== "play") return;
    if (type === "hp") {
      if (this.state.hpPotions <= 0 || this.state.hp >= this.getMaxHp()) return;
      this.state.hpPotions--;
      const heal = 60;
      this.state.hp = Math.min(this.getMaxHp(), this.state.hp + heal);
      this.addFloater(this.player.x, this.player.y - 54, "+" + heal + " 체력", "#ff7c94");
      SFX.playChime(false);
    } else if (type === "mp") {
      if (this.state.mpPotions <= 0 || this.state.mp >= this.getMaxMp()) return;
      this.state.mpPotions--;
      const heal = 45;
      this.state.mp = Math.min(this.getMaxMp(), this.state.mp + heal);
      this.addFloater(this.player.x, this.player.y - 54, "+" + heal + " 내공", "#6cc6ff");
      SFX.playChime(false);
    }
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
  }

  triggerAction(actId) {
    if (this.mode !== "play") return;
    const sk = SKILLS[actId];
    if (!sk) return;
    const p = this.player;
    if (this.state.level < sk.unlockLv) return;
    if (p.cds[actId] > 0) return;
    if (this.state.mp < sk.mp) {
      this.addFloater(p.x, p.y - 56, "내공 부족", "#8bcaff");
      return;
    }

    if (actId === "dash") {
      p.cds.dash = sk.cd;
      p.dashT = 0.22;
      p.invulnT = 0.34;
      p.vx = p.dir * 250;
      SFX.playDash();
      this.spawnSwordParticles(p.x, p.y - 26, "plum", 8, -p.dir);
      return;
    }

    if (p.attackT > 0.08 && actId === "attack") return;
    this.state.mp = Math.max(0, this.state.mp - sk.mp);
    p.cds[actId] = sk.cd;
    p.attackKind = actId;
    p.attackT = actId === "skill3" ? 0.44 : actId === "skill2" ? 0.42 : 0.32;
    p.attackHitDone = false;
    p.anim = "attack";
    p.frame = 0;
    p.animT = 0;

    const sw = SWORD_MAP[this.state.equippedSword] || SWORDS[0];
    SFX.playSwing(sw.sfx);

    if (actId === "attack") {
      p.comboStep = (p.comboStep + 1) % 3;
      p.comboResetT = 1.0;
      p.vx = p.dir * 55;
      this.spawnSlashFx(p.x + p.dir * 24, p.y - 30, p.dir, sw, 1.0 + p.comboStep * 0.12, p.comboStep === 2 ? -0.35 : 0.15);
    } else if (actId === "skill1") {
      // 낙화: 전방으로 날아가는 검기 파동
      p.vx = p.dir * 35;
      this.spawnSlashFx(p.x + p.dir * 24, p.y - 32, p.dir, sw, 1.25, 0);
      this.projectiles.push({
        x: p.x + p.dir * 22,
        y: p.y - 30,
        vx: p.dir * 215,
        dir: p.dir,
        life: 0.65,
        maxLife: 0.65,
        sw,
        dmg: Math.round(this.getAttackPower() * sk.mult),
        hitIds: new Set()
      });
    } else if (actId === "skill2") {
      // 삼연참: 3연속 전진 검기
      p.vx = p.dir * 135;
      p.queuedSkill2 = 2;
      p.queuedSkill2T = 0.11;
      this.spawnSlashFx(p.x + p.dir * 28, p.y - 32, p.dir, sw, 1.2, -0.25);
    } else if (actId === "skill3") {
      // 만개: 주변 전방위 매화 검강 폭발!
      p.vx = 0;
      this.addShake(0.28, 5);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        this.fxList.push({
          fxKey: sw.fx,
          x: p.x + Math.cos(ang) * 24,
          y: p.y - 30 + Math.sin(ang) * 14,
          dir: Math.cos(ang) >= 0 ? 1 : -1,
          rot: ang,
          scale: 1.35,
          life: 0.36,
          maxLife: 0.36,
          color: sw.color
        });
      }
      this.spawnSwordParticles(p.x, p.y - 32, sw.particle, 24, p.dir);
    }

    if (this.cb.onHudDirty) this.cb.onHudDirty();
  }

  triggerContext() {
    if (this.mode !== "play" || !this.activeContext) return;
    const c = this.activeContext;
    if (c.type === "door" || c.type === "portal") {
      this.requestWarp(c.targetMap, c.targetX);
    } else if (c.type === "npc") {
      SFX.playClick();
      if (c.id === "elder") {
        if (!this.state.elderTalked) {
          this.state.elderTalked = true;
          this.completeQuest("q1_village");
          this.cb.onStory && this.cb.onStory(STORY_SCRIPTS.elder_first);
        } else {
          this.cb.onStory && this.cb.onStory(STORY_SCRIPTS.elder_repeat);
        }
      } else if (c.id === "smith") {
        this.cb.onOpenModal && this.cb.onOpenModal("smith");
      } else if (c.id === "merchant") {
        this.cb.onOpenModal && this.cb.onOpenModal("shop");
      } else if (c.id === "master") {
        this.cb.onStory && this.cb.onStory(STORY_SCRIPTS.master_intro);
      }
    }
  }

  completeQuest(questId) {
    if (this.state.questsDone.includes(questId)) return;
    const q = QUESTS.find((item) => item.id === questId);
    if (!q) return;
    this.state.questsDone.push(questId);
    const r = q.reward || {};
    if (r.silver) this.state.silver += r.silver;
    if (r.hpPotions) this.state.hpPotions += r.hpPotions;
    if (r.swordShards) this.state.swordShards += r.swordShards;
    if (r.pillShards) this.state.pillShards += r.pillShards;
    if (r.exp) this.gainExp(r.exp);
    SFX.playChime(true);
    this.cb.onBanner && this.cb.onBanner("임무 완료!", q.title);
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
  }

  gainExp(amount) {
    this.state.exp += amount;
    let leveled = false;
    while (this.state.exp >= expForNextLevel(this.state.level)) {
      this.state.exp -= expForNextLevel(this.state.level);
      this.state.level++;
      leveled = true;
      const st = this.getCurrentStage();
      this.state.hp = this.getMaxHp();
      this.state.mp = this.getMaxMp();
      this.cb.onBanner && this.cb.onBanner(
        "경지 상승 · 레벨 " + this.state.level,
        st.stage + "단계 " + st.title
      );
      this.spawnSwordParticles(this.player.x, this.player.y - 32, "legend", 20, this.player.dir);
    }
    if (leveled) {
      SFX.playChime(true);
      this.saveGame();
    }
    if (this.cb.onHudDirty) this.cb.onHudDirty();
  }

  craftOrEquipSword(swordId) {
    const sw = SWORD_MAP[swordId];
    if (!sw) return false;
    if (this.state.ownedSwords.includes(swordId)) {
      this.state.equippedSword = swordId;
      SFX.playClick();
      this.saveGame();
      if (this.cb.onHudDirty) this.cb.onHudDirty();
      return true;
    }
    if (this.state.swordShards < sw.shards || this.state.silver < sw.silver) return false;
    this.state.swordShards -= sw.shards;
    this.state.silver -= sw.silver;
    this.state.ownedSwords.push(swordId);
    this.state.equippedSword = swordId;
    SFX.playChime(true);
    this.addFloater(this.player.x, this.player.y - 58, sw.name + " 제작!", "#ffd452");
    if (swordId === "sword_steel") this.completeQuest("q2_forge");
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  buyShopItem(itemId) {
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) return false;
    if (this.state.silver < item.costSilver) return false;
    if (this.state.pillShards < item.costPillShards) return false;
    this.state.silver -= item.costSilver;
    this.state.pillShards -= item.costPillShards;
    if (itemId === "hp_potion") this.state.hpPotions++;
    else if (itemId === "mp_potion") this.state.mpPotions++;
    else if (itemId === "plum_elixir") {
      this.state.elixirCount++;
      this.state.hp = this.getMaxHp();
      this.state.mp = this.getMaxMp();
      this.cb.onBanner && this.cb.onBanner("매화영단 복용", "최대 체력·내공·공격력 영구 상승!");
    }
    SFX.playChime(itemId === "plum_elixir");
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  spawnSlashFx(x, y, dir, sw, scale = 1.0, rotOffset = 0) {
    this.fxList.push({
      fxKey: sw.fx,
      x, y, dir,
      rot: rotOffset,
      scale,
      life: 0.24,
      maxLife: 0.24,
      color: sw.color
    });
    this.spawnSwordParticles(x, y, sw.particle, 10, dir);
  }

  spawnSwordParticles(x, y, style, count, dir = 1) {
    const palettes = {
      wind:    ["#fff8e6", "#e3d6be", "#ffffff"],
      steel:   ["#8ee0ff", "#d4f5ff", "#4ca8f0"],
      plum:    ["#ff77a3", "#ffc2d8", "#e8386b"],
      flame:   ["#ff621f", "#ffb72b", "#fff099"],
      thunder: ["#5ce1ff", "#fff066", "#ffffff"],
      legend:  ["#ffd452", "#ff5c8a", "#fff7cc"]
    };
    const pal = palettes[style] || palettes.wind;
    for (let i = 0; i < count; i++) {
      const ang = (Math.random() - 0.5) * 1.8 + (dir < 0 ? Math.PI : 0);
      const spd = 28 + Math.random() * 88;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (style === "flame" ? 30 : 10),
        life: 0.28 + Math.random() * 0.28,
        maxLife: 0.56,
        color: pal[i % pal.length],
        sz: style === "plum" || style === "legend" ? 3 : 2,
        gravity: style === "flame" ? -35 : style === "plum" ? 28 : 55
      });
    }
  }

  addFloater(x, y, text, color = "#fff4d6", icon = null) {
    this.floaters.push({ x, y, vy: -26, text, color, icon, life: 0.85, maxLife: 0.85 });
  }

  addShake(dur, mag) {
    this.shakeT = Math.max(this.shakeT, dur);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  step(rawDt) {
    // Handle map fade transition
    if (this.fadeDir !== 0) {
      this.fadeAlpha = clamp(this.fadeAlpha + this.fadeDir * rawDt * 4.5, 0, 1);
      if (this.fadeDir === 1 && this.fadeAlpha >= 1 && this.pendingWarp) {
        const w = this.pendingWarp;
        this.pendingWarp = null;
        this.loadMap(w.targetMap, w.targetX, true);
        this.fadeDir = -1;
      } else if (this.fadeDir === -1 && this.fadeAlpha <= 0) {
        this.fadeDir = 0;
      }
    }

    if (this.mode !== "play") {
      this.time += rawDt * 0.5;
      return;
    }

    if (this.hitstop > 0) {
      this.hitstop--;
      if (this.shakeT > 0) this.shakeT = Math.max(0, this.shakeT - rawDt);
      return;
    }

    const dt = this.slowMo > 0 ? rawDt * 0.35 : rawDt;
    if (this.slowMo > 0) this.slowMo = Math.max(0, this.slowMo - rawDt);
    this.time += dt;
    if (this.shakeT > 0) this.shakeT = Math.max(0, this.shakeT - rawDt);

    this.updatePlayer(dt);
    this.updateDummy(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateEffects(dt);
    this.updateCamera(dt);
    this.updateContext();
  }

  updatePlayer(dt) {
    const p = this.player;
    const map = MAPS[this.mapId];
    const sw = SWORD_MAP[this.state.equippedSword] || SWORDS[0];

    // Passive MP & HP regen (fast MP regen in 기술연마장!)
    const mpRegen = this.mapId === "interior_dojo" ? 24 : map.safeZone ? 10 : 3.2;
    this.state.mp = Math.min(this.getMaxMp(), this.state.mp + mpRegen * dt);
    if (map.safeZone && this.state.hp < this.getMaxHp()) {
      this.state.hp = Math.min(this.getMaxHp(), this.state.hp + 12 * dt);
    }

    // Cooldowns
    for (const k of Object.keys(p.cds)) {
      if (p.cds[k] > 0) p.cds[k] = Math.max(0, p.cds[k] - dt);
    }
    if (p.invulnT > 0) p.invulnT = Math.max(0, p.invulnT - dt);
    if (p.flashT > 0) p.flashT = Math.max(0, p.flashT - dt);
    if (p.comboResetT > 0) {
      p.comboResetT -= dt;
      if (p.comboResetT <= 0) p.comboStep = 0;
    }

    // Queued slashes for 삼연참
    if (p.queuedSkill2 > 0) {
      p.queuedSkill2T -= dt;
      if (p.queuedSkill2T <= 0) {
        p.queuedSkill2--;
        p.queuedSkill2T = 0.11;
        p.vx = p.dir * 125;
        SFX.playSwing(sw.sfx);
        this.spawnSlashFx(p.x + p.dir * 30, p.y - 30, p.dir, sw, 1.25, p.queuedSkill2 === 1 ? 0.3 : -0.3);
        this.performMeleeHit(sw.range + 16, Math.round(this.getAttackPower() * SKILLS.skill2.mult), true);
      }
    }

    // Movement
    if (p.dashT > 0) {
      p.dashT -= dt;
      if (Math.random() < 0.65) {
        this.afterimages.push({ x: p.x, y: p.y, dir: p.dir, tier: this.getCurrentStage().tier, life: 0.18, maxLife: 0.18 });
      }
    } else if (p.attackT > 0) {
      p.attackT -= dt;
      p.vx *= Math.pow(0.04, dt);
      // Active hit frame window
      if (!p.attackHitDone && p.attackT < 0.22) {
        p.attackHitDone = true;
        if (p.attackKind === "attack") {
          const mult = p.comboStep === 2 ? 1.25 : 1.0;
          this.performMeleeHit(sw.range, Math.round(this.getAttackPower() * mult), p.comboStep === 2);
        } else if (p.attackKind === "skill2") {
          this.performMeleeHit(sw.range + 14, Math.round(this.getAttackPower() * SKILLS.skill2.mult), true);
        } else if (p.attackKind === "skill3") {
          this.performAoeHit(88, Math.round(this.getAttackPower() * SKILLS.skill3.mult));
        }
      }
    } else {
      const move = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
      if (move !== 0) {
        p.dir = move;
        p.vx = move * 112;
        p.anim = "walk";
      } else {
        p.vx = 0;
        p.anim = "idle";
      }
      if (this.input.up && this.activeContext) {
        this.input.up = false;
        this.triggerContext();
      }
    }

    p.x = clamp(p.x + p.vx * dt, 24, map.width - 24);

    // Subtle plum-petal aura for stages 6–10 (NO geometric neck bars!)
    if (this.getCurrentStage().aura && Math.random() < 0.18) {
      this.particles.push({
        x: p.x + (Math.random() - 0.5) * 28,
        y: p.y - 10 - Math.random() * 44,
        vx: (Math.random() - 0.5) * 14,
        vy: -14 - Math.random() * 14,
        life: 0.55,
        maxLife: 0.55,
        color: this.getCurrentStage().stage >= 9 ? "#ffd452" : "#ff85ad",
        sz: 2,
        gravity: -4
      });
    }

    // Sprite frame stepping
    const meta = SPRITE_META[this.getCurrentStage().tier];
    const fps = p.anim === "attack" ? 26 : p.anim === "walk" ? 11 : 6;
    p.animT += dt * fps;
    const maxFrames = meta.rows[p.anim] || 4;
    if (p.anim === "attack") {
      p.frame = Math.min(maxFrames - 1, Math.floor(p.animT));
    } else {
      p.frame = Math.floor(p.animT) % maxFrames;
    }
  }

  performMeleeHit(range, dmg, heavy = false) {
    const p = this.player;
    const sw = SWORD_MAP[this.state.equippedSword] || SWORDS[0];
    let hitAny = false;

    // Training dummy in 기술연마장
    if (MAPS[this.mapId].hasDummy) {
      const dx = this.dummy.x - p.x;
      if (dx * p.dir >= -14 && Math.abs(dx) <= range + 16) {
        this.hitDummy(dmg, p.dir, sw, heavy);
        hitAny = true;
      }
    }

    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x;
      const extra = e.isBoss ? 24 : 10;
      if (dx * p.dir >= -18 && Math.abs(dx) <= range + extra) {
        this.damageEnemy(e, dmg, p.dir, sw, heavy);
        hitAny = true;
      }
    }

    if (hitAny) {
      this.hitstop = heavy ? 5 : 3;
      this.addShake(heavy ? 0.16 : 0.1, heavy ? 3.5 : 2);
      SFX.playHit(heavy);
    }
  }

  performAoeHit(radius, dmg) {
    const p = this.player;
    const sw = SWORD_MAP[this.state.equippedSword] || SWORDS[0];
    let hitAny = false;

    if (MAPS[this.mapId].hasDummy && Math.abs(this.dummy.x - p.x) <= radius) {
      this.hitDummy(dmg, this.dummy.x >= p.x ? 1 : -1, sw, true);
      hitAny = true;
    }

    for (const e of this.enemies) {
      if (e.dead) continue;
      if (Math.abs(e.x - p.x) <= radius + (e.isBoss ? 20 : 0)) {
        this.damageEnemy(e, dmg, e.x >= p.x ? 1 : -1, sw, true);
        hitAny = true;
      }
    }

    if (hitAny) {
      this.hitstop = 7;
      this.addShake(0.24, 5);
      SFX.playHit(true);
    }
  }

  hitDummy(dmg, dir, sw, heavy) {
    this.dummy.wobbleV = dir * (heavy ? 18 : 12);
    this.dummy.flash = 0.12;
    this.dummy.combo++;
    this.dummy.comboT = 2.0;
    this.spawnSwordParticles(this.dummy.x, this.dummy.y - 34, sw.particle, heavy ? 14 : 8, dir);
    this.addFloater(this.dummy.x + (Math.random() - 0.5) * 14, this.dummy.y - 54, String(dmg), heavy ? "#ffd452" : "#ffffff");
  }

  damageEnemy(e, dmg, dir, sw, heavy) {
    e.hp = Math.max(0, e.hp - dmg);
    e.flashT = 0.14;
    e.vx = dir * (e.isBoss ? 48 : heavy ? 110 : 75);
    if (!e.isBoss && e.state !== "attack") {
      e.state = "hurt";
      e.stateT = 0.24;
    }
    this.spawnSwordParticles(e.x, e.y - (e.isBoss ? 38 : 28), sw.particle, heavy ? 14 : 8, dir);
    this.addFloater(e.x + (Math.random() - 0.5) * 14, e.y - (e.isBoss ? 68 : 50), String(dmg), heavy ? "#ffd452" : "#ffffff");

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
    if (this.cb.onHudDirty) this.cb.onHudDirty();
  }

  killEnemy(e) {
    e.dead = true;
    e.respawnT = e.isBoss ? 28 : 12;
    this.spawnSwordParticles(e.x, e.y - 32, e.isBoss ? "legend" : "plum", e.isBoss ? 28 : 14, 1);

    const r = e.rewards;
    const silverGain = r.silver[0] + Math.floor(Math.random() * (r.silver[1] - r.silver[0] + 1));
    this.state.silver += silverGain;
    this.addFloater(e.x - 10, e.y - 44, "+" + silverGain + " 은량", "#ffd966", "icon_silver");

    let sShards = r.swordShardMin || (Math.random() < (r.swordShardChance || 0) ? 1 : 0);
    let pShards = r.pillShardMin || (Math.random() < (r.pillShardChance || 0) ? 1 : 0);
    if (sShards > 0) {
      this.state.swordShards += sShards;
      this.addFloater(e.x + 12, e.y - 58, "검 조각 +" + sShards, "#8ad8ff", "icon_shard_sword");
    }
    if (pShards > 0) {
      this.state.pillShards += pShards;
      this.addFloater(e.x, e.y - 72, "영단 조각 +" + pShards, "#ff99cc", "icon_shard_pill");
    }

    this.gainExp(r.exp);

    if (e.isBoss) {
      this.hitstop = 11;
      this.slowMo = 0.65;
      this.addShake(0.4, 6);
      this.state.tigerSlain++;
      this.completeQuest("q3_tiger");
      this.cb.onBanner && this.cb.onBanner("네임드 토벌!", "화산 맹호를 쓰러뜨렸다!");
    }
    this.saveGame();
  }

  updateDummy(dt) {
    if (!MAPS[this.mapId].hasDummy) return;
    const d = this.dummy;
    d.wobbleV += (-d.wobble * 90 - d.wobbleV * 9) * dt;
    d.wobble += d.wobbleV * dt;
    if (d.flash > 0) d.flash = Math.max(0, d.flash - dt);
    if (d.comboT > 0) {
      d.comboT -= dt;
      if (d.comboT <= 0) d.combo = 0;
    }
  }

  updateEnemies(dt) {
    const p = this.player;
    const map = MAPS[this.mapId];

    for (const e of this.enemies) {
      if (e.dead) {
        e.respawnT -= dt;
        if (e.respawnT <= 0 && Math.abs(e.homeX - p.x) > 150) {
          e.dead = false;
          e.hp = e.maxHp;
          e.x = e.homeX;
          e.state = "patrol";
          e.anim = "idle";
        }
        continue;
      }

      if (e.flashT > 0) e.flashT = Math.max(0, e.flashT - dt);
      if (e.attackCd > 0) e.attackCd = Math.max(0, e.attackCd - dt);

      const dx = p.x - e.x;
      const dist = Math.abs(dx);

      // Boss intro trigger when approaching 화산 맹호
      if (e.isBoss && !this.bossIntroSeen && dist < 195) {
        this.bossIntroSeen = true;
        this.cb.onStory && this.cb.onStory(STORY_SCRIPTS.boss_tiger_intro);
        return;
      }

      if (e.state === "hurt") {
        e.stateT -= dt;
        e.vx *= Math.pow(0.03, dt);
        if (e.stateT <= 0) e.state = "chase";
      } else if (e.state === "attack") {
        e.stateT -= dt;
        e.vx *= Math.pow(0.05, dt);
        // Active strike frame
        if (!e.hitDone && e.stateT < 0.28) {
          e.hitDone = true;
          if (e.isBoss) {
            e.vx = e.dir * 150;
            this.addShake(0.14, 3);
          }
          if (Math.abs(p.x - e.x) <= e.reach + 10 && p.invulnT <= 0) {
            this.damagePlayer(e.atk, e.dir);
          }
        }
        if (e.stateT <= 0) {
          e.state = "chase";
          e.attackCd = e.isBoss ? 1.35 : 1.05;
        }
      } else {
        if (dist <= e.reach && e.attackCd <= 0) {
          e.dir = dx >= 0 ? 1 : -1;
          e.state = "attack";
          e.stateT = e.isBoss ? 0.62 : 0.48;
          e.hitDone = false;
          e.anim = "attack";
          e.frame = 0;
          e.animT = 0;
          e.vx = 0;
        } else if (dist < e.aggro) {
          e.state = "chase";
          e.dir = dx >= 0 ? 1 : -1;
          e.vx = dist > e.reach - 8 ? e.dir * e.speed : 0;
          e.anim = e.vx !== 0 ? "walk" : "idle";
        } else {
          // Gentle patrol near homeX
          e.stateT -= dt;
          if (e.stateT <= 0) {
            e.stateT = 1.4 + Math.random() * 1.4;
            if (Math.abs(e.x - e.homeX) > 44) {
              e.dir = e.homeX > e.x ? 1 : -1;
              e.vx = e.dir * e.speed * 0.45;
            } else {
              e.vx = Math.random() < 0.5 ? 0 : (Math.random() < 0.5 ? 1 : -1) * e.speed * 0.4;
              if (e.vx !== 0) e.dir = e.vx > 0 ? 1 : -1;
            }
          }
          e.anim = e.vx !== 0 ? "walk" : "idle";
        }
      }

      e.x = clamp(e.x + e.vx * dt, 64, map.width - 30);

      const meta = SPRITE_META[e.sprite];
      const fps = e.anim === "attack" ? 16 : e.anim === "walk" ? 9 : 6;
      e.animT += dt * fps;
      const maxF = meta.rows[e.anim] || 4;
      e.frame = e.anim === "attack" ? Math.min(maxF - 1, Math.floor(e.animT)) : Math.floor(e.animT) % maxF;
    }
  }

  damagePlayer(dmg, dir) {
    const p = this.player;
    this.state.hp = Math.max(0, this.state.hp - dmg);
    p.invulnT = 0.7;
    p.flashT = 0.16;
    p.vx = dir * 95;
    this.hitstop = 4;
    this.addShake(0.18, 4);
    SFX.playHit(true);
    this.addFloater(p.x, p.y - 54, "-" + dmg, "#ff5c77");

    if (this.state.hp <= 0) {
      // Safe return to 화산파 본관 마을 with full recovery!
      this.state.hp = this.getMaxHp();
      this.state.mp = this.getMaxMp();
      this.cb.onBanner && this.cb.onBanner("기력이 다했다", "화산파 본관 마을로 복귀합니다");
      this.requestWarp("village", 164);
    }
    if (this.cb.onHudDirty) this.cb.onHudDirty();
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.life -= dt;

      if (Math.random() < 0.65) {
        this.spawnSwordParticles(pr.x, pr.y, pr.sw.particle, 1, pr.dir);
      }

      if (MAPS[this.mapId].hasDummy && !pr.hitIds.has("dummy") && Math.abs(pr.x - this.dummy.x) < 28) {
        pr.hitIds.add("dummy");
        this.hitDummy(pr.dmg, pr.dir, pr.sw, true);
        SFX.playHit(true);
      }

      for (const e of this.enemies) {
        if (e.dead || pr.hitIds.has(e)) continue;
        if (Math.abs(pr.x - e.x) < (e.isBoss ? 36 : 24)) {
          pr.hitIds.add(e);
          this.damageEnemy(e, pr.dmg, pr.dir, pr.sw, true);
          SFX.playHit(true);
        }
      }

      if (pr.life <= 0) this.projectiles.splice(i, 1);
    }
  }

  updateEffects(dt) {
    for (let i = this.fxList.length - 1; i >= 0; i--) {
      this.fxList[i].life -= dt;
      if (this.fxList[i].life <= 0) this.fxList.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const fl = this.floaters[i];
      fl.y += fl.vy * dt;
      fl.vy *= Math.pow(0.2, dt);
      fl.life -= dt;
      if (fl.life <= 0) this.floaters.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
    for (const ap of this.ambientPetals) {
      ap.x += ap.vx * dt;
      ap.y += ap.vy * dt;
      if (ap.x < -8) ap.x = CANVAS_W + 8;
      if (ap.y > GROUND_Y) { ap.y = -4; ap.x = Math.random() * CANVAS_W; }
    }
  }

  updateCamera(dt) {
    const map = MAPS[this.mapId];
    if (map.width <= CANVAS_W) {
      this.camX = 0;
      return;
    }
    const target = clamp(this.player.x - CANVAS_W * 0.44 + this.player.dir * 16, 0, map.width - CANVAS_W);
    this.camX += (target - this.camX) * Math.min(1, dt * 8);
  }

  updateContext() {
    const map = MAPS[this.mapId];
    const px = this.player.x;
    let found = null;

    for (const n of map.npcs) {
      if (Math.abs(px - n.x) < 42) {
        found = { type: "npc", id: n.id, label: n.actionLabel };
        break;
      }
    }
    if (!found) {
      for (const d of map.doors) {
        if (Math.abs(px - d.x) < 34) {
          found = { type: "door", label: d.label, targetMap: d.targetMap, targetX: d.targetX };
          break;
        }
      }
    }
    if (!found) {
      for (const pt of map.portals) {
        if (Math.abs(px - pt.x) < 38) {
          found = { type: "portal", label: pt.label, targetMap: pt.targetMap, targetX: pt.targetX };
          break;
        }
      }
    }

    const prevLabel = this.activeContext ? this.activeContext.label : null;
    const nextLabel = found ? found.label : null;
    this.activeContext = found;
    if (prevLabel !== nextLabel && this.cb.onContextChange) {
      this.cb.onContextChange(found);
    }
  }

  getActiveBoss() {
    if (this.mapId !== "hunting") return null;
    const b = this.enemies.find((e) => e.isBoss && !e.dead);
    if (!b) return null;
    return Math.abs(b.x - this.player.x) < 280 ? b : null;
  }

  // ===== RENDER =====
  render() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    const shakeX = this.shakeT > 0 ? Math.round((Math.random() - 0.5) * this.shakeMag * 2) : 0;
    const shakeY = this.shakeT > 0 ? Math.round((Math.random() - 0.5) * this.shakeMag * 2) : 0;

    ctx.save();
    ctx.translate(shakeX, shakeY);

    const camX = Math.round(this.camX);
    renderMapBackground(ctx, this.mapId, camX, this.time);

    const map = MAPS[this.mapId];

    // Draw NPCs
    for (const n of map.npcs) {
      this.drawNpc(ctx, n, camX);
    }

    // Draw Training Dummy in 기술연마장
    if (map.hasDummy) {
      this.drawDummy(ctx, camX);
    }

    // Draw Enemies
    for (const e of this.enemies) {
      if (!e.dead) this.drawEnemy(ctx, e, camX);
    }

    // Draw Dash Afterimages
    for (const ai of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = (ai.life / ai.maxLife) * 0.45;
      this.drawSheetChar(ctx, ai.tier, "walk", 2, ai.x - camX, ai.y, ai.dir, false);
      ctx.restore();
    }

    // Draw Player + Single Equipped PixelLab Sword (ZERO double swords!)
    this.drawPlayer(ctx, camX);

    // Draw Sword-Specific PixelLab VFX & Projectiles
    this.drawVfx(ctx, camX);

    // Draw Particles
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x - camX), Math.round(pt.y), pt.sz, pt.sz);
      ctx.restore();
    }

    // Ambient plum petals outdoors
    if (!map.isInterior) {
      ctx.fillStyle = "rgba(255, 168, 198, 0.72)";
      for (const ap of this.ambientPetals) {
        const px = Math.round(ap.x + Math.sin(this.time * 2 + ap.ph) * 5);
        ctx.fillRect(px, Math.round(ap.y), ap.sz, 2);
      }
    }

    // Floating Damage / Loot Numbers
    for (const fl of this.floaters) {
      ctx.save();
      ctx.globalAlpha = clamp(fl.life / (fl.maxLife * 0.45), 0, 1);
      const sx = Math.round(fl.x - camX);
      const sy = Math.round(fl.y);
      if (fl.icon && IMG[fl.icon]) {
        ctx.drawImage(IMG[fl.icon], sx - 22, sy - 9, 12, 12);
      }
      ctx.font = "bold 9px 'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#140b18";
      ctx.fillText(fl.text, sx + 1, sy + 1);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, sx, sy);
      ctx.restore();
    }

    ctx.restore();

    // Map transition fade
    if (this.fadeAlpha > 0) {
      ctx.fillStyle = `rgba(10, 6, 15, ${this.fadeAlpha})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }
  }

  drawShadow(ctx, sx, y, rx = 16) {
    ctx.fillStyle = "rgba(10, 6, 16, 0.42)";
    ctx.beginPath();
    ctx.ellipse(Math.round(sx), Math.round(y), rx, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawNpc(ctx, npc, camX) {
    const img = IMG[npc.sprite];
    if (!img) return;
    const meta = SPRITE_META[npc.sprite];
    const sx = Math.round(npc.x - camX);
    if (sx < -64 || sx > CANVAS_W + 64) return;
    this.drawShadow(ctx, sx, GROUND_Y, 15);
    const col = this.player.x >= npc.x ? 0 : 1; // 0=east, 1=west
    const bob = Math.round(Math.sin(this.time * 2.5 + npc.x) * 1);
    ctx.drawImage(
      img,
      col * meta.cellW, 0, meta.cellW, meta.cellH,
      sx - meta.anchorX, GROUND_Y - meta.footY + bob, meta.cellW, meta.cellH
    );

    // Clean Hangul name tag above NPC
    ctx.font = "bold 8px 'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
    ctx.textAlign = "center";
    const tw = ctx.measureText(npc.name).width + 10;
    ctx.fillStyle = "rgba(18, 11, 24, 0.78)";
    ctx.fillRect(Math.round(sx - tw / 2), GROUND_Y - 76, Math.round(tw), 12);
    ctx.fillStyle = "#ffe59e";
    ctx.fillText(npc.name, sx, GROUND_Y - 67);
  }

  drawDummy(ctx, camX) {
    const img = IMG.prop_dummy;
    if (!img) return;
    const d = this.dummy;
    const sx = Math.round(d.x - camX);
    this.drawShadow(ctx, sx, d.y, 14);
    ctx.save();
    ctx.translate(sx, d.y);
    ctx.rotate(d.wobble * 0.04);
    if (d.flash > 0) {
      this.drawFlashedImage(ctx, img, 0, 0, 64, 64, -24, -50, 48, 52);
    } else {
      ctx.drawImage(img, -24, -50, 48, 52);
    }
    ctx.restore();

    if (d.combo > 1) {
      ctx.font = "bold 9px 'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#140b18";
      ctx.fillText(d.combo + "연격!", sx + 1, d.y - 59);
      ctx.fillStyle = "#ffd452";
      ctx.fillText(d.combo + "연격!", sx, d.y - 60);
    }
  }

  drawEnemy(ctx, e, camX) {
    const sx = Math.round(e.x - camX);
    if (sx < -96 || sx > CANVAS_W + 96) return;
    this.drawShadow(ctx, sx, e.y, e.isBoss ? 28 : 16);
    this.drawSheetChar(ctx, e.sprite, e.anim, e.frame, sx, e.y, e.dir, e.flashT > 0);

    // Non-boss mini HP bar when damaged
    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = 34;
      const bx = Math.round(sx - bw / 2);
      const by = e.y - 66;
      ctx.fillStyle = "#180d1e";
      ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
      ctx.fillStyle = "#e6455d";
      ctx.fillRect(bx, by, Math.round(bw * (e.hp / e.maxHp)), 3);
    }
  }

  drawPlayer(ctx, camX) {
    const p = this.player;
    const tier = this.getCurrentStage().tier;
    const meta = SPRITE_META[tier];
    const sx = Math.round(p.x - camX);

    if (p.invulnT > 0 && Math.floor(this.time * 24) % 2 === 0 && p.dashT <= 0) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      this.drawShadow(ctx, sx, p.y, 16);
      this.drawSheetChar(ctx, tier, p.anim, p.frame, sx, p.y, p.dir, p.flashT > 0);
      this.drawEquippedSword(ctx, meta, p, sx);
      ctx.restore();
      return;
    }

    this.drawShadow(ctx, sx, p.y, 16);
    this.drawSheetChar(ctx, tier, p.anim, p.frame, sx, p.y, p.dir, p.flashT > 0);
    this.drawEquippedSword(ctx, meta, p, sx);
  }

  drawEquippedSword(ctx, meta, p, sx) {
    const sw = SWORD_MAP[this.state.equippedSword] || SWORDS[0];
    const swImg = IMG[sw.id];
    if (!swImg) return;

    const list = meta.handAnchor[p.anim] || meta.handAnchor.idle;
    const anchor = list[Math.min(p.frame, list.length - 1)] || list[0];
    const localX = anchor[0] - meta.anchorX;
    const localY = anchor[1] - meta.footY;

    // Smooth sword swing angle (sword PNG points at -45 deg from hilt (14,50) to tip (56,8))
    let angle = 0;
    if (p.anim === "attack") {
      const swingAngles = [-0.85, -0.95, -0.65, 0.35, 0.95, 1.15, 0.85, 0.35, 0.05];
      angle = swingAngles[Math.min(p.frame, swingAngles.length - 1)];
    } else if (p.anim === "walk") {
      angle = Math.sin(p.frame * 1.05) * 0.14 + 0.12;
    } else {
      angle = Math.sin(this.time * 3.2) * 0.05 + 0.08;
    }

    const sz = sw.id === "sword_legend" ? 32 : 28;
    const gripX = (14 / 64) * sz;
    const gripY = (50 / 64) * sz;

    ctx.save();
    ctx.translate(sx, p.y);
    if (p.dir < 0) ctx.scale(-1, 1);
    ctx.translate(localX, localY);
    ctx.rotate(angle);
    ctx.drawImage(swImg, -gripX, -gripY, sz, sz);
    ctx.restore();
  }

  drawSheetChar(ctx, key, anim, frame, sx, y, dir, flash) {
    const img = IMG[key];
    const meta = SPRITE_META[key];
    if (!img || !meta) return;
    const row = meta.rowIndex[anim] ?? 0;
    const srcX = frame * meta.cellW;
    const srcY = row * meta.cellH;

    ctx.save();
    ctx.translate(Math.round(sx), Math.round(y));
    if (dir < 0) ctx.scale(-1, 1);
    if (flash) {
      this.drawFlashedImage(ctx, img, srcX, srcY, meta.cellW, meta.cellH, -meta.anchorX, -meta.footY, meta.cellW, meta.cellH);
    } else {
      ctx.drawImage(img, srcX, srcY, meta.cellW, meta.cellH, -meta.anchorX, -meta.footY, meta.cellW, meta.cellH);
    }
    ctx.restore();
  }

  drawFlashedImage(ctx, img, sx, sy, sw, sh, dx, dy, dw, dh) {
    const fc = this.flashCtx;
    fc.clearRect(0, 0, 128, 128);
    fc.globalCompositeOperation = "source-over";
    fc.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    fc.globalCompositeOperation = "source-atop";
    fc.fillStyle = "rgba(255, 255, 255, 0.88)";
    fc.fillRect(0, 0, sw, sh);
    fc.globalCompositeOperation = "source-over";
    ctx.drawImage(this.flashCanvas, 0, 0, sw, sh, dx, dy, dw, dh);
  }

  drawVfx(ctx, camX) {
    for (const fx of this.fxList) {
      const img = IMG[fx.fxKey];
      if (!img) continue;
      const t = 1 - fx.life / fx.maxLife;
      const alpha = t < 0.25 ? 1 : clamp(1 - (t - 0.25) / 0.75, 0, 1);
      const sz = Math.round(52 * fx.scale * (0.85 + t * 0.35));

      ctx.save();
      ctx.translate(Math.round(fx.x - camX), Math.round(fx.y));
      if (fx.dir < 0) ctx.scale(-1, 1);
      ctx.rotate(fx.rot + t * 0.45);
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = alpha * 0.5;
      ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }

    for (const pr of this.projectiles) {
      const img = IMG[pr.sw.fx];
      if (!img) continue;
      ctx.save();
      ctx.translate(Math.round(pr.x - camX), Math.round(pr.y));
      if (pr.dir < 0) ctx.scale(-1, 1);
      ctx.rotate(0.4);
      ctx.drawImage(img, -28, -28, 56, 56);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.55;
      ctx.drawImage(img, -30, -30, 60, 60);
      ctx.restore();
    }
  }
}

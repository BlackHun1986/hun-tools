import {
  CANVAS_W, CANVAS_H, GROUND_Y,
  getStageForLevel, expForNextLevel, getSkillScaling,
  MAX_LEVEL, MAX_REALM, REALM_BREAKTHROUGHS, realmReqLevel, getRealmInfo, getLevelBonus,
  JONGNAM_UNLOCK,
  SKILL_GATES, ELIXIR_REALM_GATES, POTION_REALM_GATES, skillGate, swordRealmGate, gateText, realmGateLabel,
  ELIXIRS, ELIXIR_MAP, BREAKTHROUGHS, POTION_ITEMS, POTION_MAP,
  SWORDS, SWORD_MAP, rollSwordDrop, rollSwordOptionPct, clampSwordRollPct, swordWithRoll, swordSellPrice, swordRollLabel, SHARD_MAP, CRAFT_MATERIALS, CRAFT_MATERIAL_MAP, SKILLS, SKILL_SCROLLS, QUESTS, SPRITE_META, STORY_SCRIPTS
} from "./data.js?v=v2.01";
import { IMG } from "./assets.js?v=v2.01";
import { SFX } from "./audio.js?v=v2.01";
import { MAPS, renderMapBackground, getMapLabels, getGateSectLabels } from "./maps.js?v=v2.01";

const SAVE_KEY = "maehwa_v5_save";

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

export class GameEngine {
  constructor(canvas, textCanvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = false;

    this.textCanvas = textCanvas;
    this.tctx = textCanvas.getContext("2d");

    this.cb = callbacks || {};

    this.flashCanvas = document.createElement("canvas");
    this.flashCanvas.width = 128;
    this.flashCanvas.height = 128;
    this.flashCtx = this.flashCanvas.getContext("2d");
    this.tintCanvas = document.createElement("canvas");
    this.tintCanvas.width = 96;
    this.tintCanvas.height = 96;
    this.tintCtx = this.tintCanvas.getContext("2d");
    // v13 무공 이펙트: 장착 검 색 기반 휘도 보존 틴트 캐시
    this.swordTintCache = new Map();
    this.delayedSkillEvents = [];
    this.flashCtx.imageSmoothingEnabled = false;

    this.mode = "title";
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
    this.recallT = 0;
    this.namedFx = []; // 네임드(리틀 네임드·보스) 공격 이펙트
    this.fxList = [];
    this.projectiles = [];
    this.particles = [];
    this.floaters = [];
    this.afterimages = [];
    this.delayedSkillEvents = [];

    this.dummy = { x: 472, y: 326, wobble: 0, wobbleV: 0, flash: 0, combo: 0, comboT: 0 };

    this.ambientPetals = Array.from({ length: 22 }, () => ({
      x: Math.random() * CANVAS_W,
      y: Math.random() * GROUND_Y,
      vx: -10 - Math.random() * 16,
      vy: 12 + Math.random() * 16,
      ph: Math.random() * 6.28,
      sz: Math.random() < 0.5 ? 2 : 3
    }));

    this.bossIntroSeen = false;
    this.activeContext = null;
    this.recallT = 0;
    this.recallToast = "";
    this.recallToastT = 0;

    this.resetState();
  }

  resetState() {
    this.state = {
      level: 1,
      exp: 0,
      realm: 1, // 경지 1~10단계 (영약으로 돌파)
      progVer: 2, // 레벨·경지 분리 저장 형식
      elixirsOwned: { elixir_1: 0, elixir_2: 0, elixir_3: 0, elixir_4: 0, elixir_5: 0 }, // 조합해 보관한 영약
      pendingSkills: [], // 의뢰로 받았지만 경지·레벨 조건 전이라 아직 익히지 않은 무공
      pendingSwords: [], // 의뢰로 받았지만 경지 조건 전이라 보관 중인 전설·신화 검
      lateGateVer: 1,
      hp: 100,
      mp: 60,
      silver: 15,
      elixirShards: {
        elixir_1: 0,
        elixir_2: 0,
        elixir_3: 0,
        elixir_4: 0,
        elixir_5: 0
      },
      elixirsUsed: {
        elixir_1: 0,
        elixir_2: 0,
        elixir_3: 0,
        elixir_4: 0,
        elixir_5: 0
      },
      materials: {
        mat_iron_ore: 0,
        mat_whetstone: 0,
        mat_plum_sap: 0,
        mat_fire_coal: 0,
        mat_tiger_fang: 0,
        mat_star_crystal: 0
      },
      shards: {
        shard_steel: 0,
        shard_plum: 0,
        shard_flame: 0,
        shard_thunder: 0,
        shard_legend: 0
      },
      skillPages: {
        page_skill1: 0,
        page_skill2: 0,
        page_skill3: 0,
        page_skill5: 0,
        page_skill7: 0
      },
      unlockedSkills: ["skill1"], // 낙화는 기본 무공, 나머지 7종은 비급 또는 문파 의뢰로 해금
      skillSlots: ["skill1", "skill2", "skill3"],
      hpSmall: 2,
      hpMid: 0,
      hpLarge: 0,
      mpPotions: 2,
      autoPotion: true, // 체력 20% 미만일 때 금창약 자동 사용 (기본 켜짐)
      ownedSwords: ["sword_wood"],
      equippedSword: "sword_wood",
      discoveredSwords: ["sword_wood"], // 검 도감 기록 (판매해도 유지)
      swordRolls: { sword_wood: 0 }, // 검별 능력치 옵션 (-5% ~ +5%), 기본 지급 검은 0%
      mysterySwords: [], // 이미 가진 검이 또 떨어지면 미지의 검으로 보관 { id, swordId, rollPct }
      mysterySeq: 0,
      questsDone: [],
      questLog: { accepted: [], done: [], counters: {} }, // v6 문파 의뢰 기록 (수락/완료/처치 수)
      elderTalked: false,
      tigerSlain: 0,
      jongnamKills: 0, // 종남파 4~6단계 처치 수 (다음 단계 개방용, 기존 저장에는 없음 → 0)
      jongnamLordSlain: 0,
      mapId: "village",
      playerX: 215
    };
    this.initPlayer(215);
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
      this.state = {
        ...this.state,
        ...parsed,
        elixirShards: { ...this.state.elixirShards, ...(parsed.elixirShards || {}) },
        elixirsUsed: { ...this.state.elixirsUsed, ...(parsed.elixirsUsed || {}) },
        shards: { ...this.state.shards, ...(parsed.shards || {}) },
        materials: { ...this.state.materials, ...((parsed.materials && typeof parsed.materials === "object") ? parsed.materials : {}) },
        skillPages: { ...this.state.skillPages, ...(parsed.skillPages || {}) },
        unlockedSkills: Array.isArray(parsed.unlockedSkills) ? parsed.unlockedSkills.slice() : []
      };
      // 기존 저장 데이터도 기본 무공 낙화는 자동으로 익힌 상태로!
      if (!this.state.unlockedSkills.includes("skill1")) this.state.unlockedSkills.push("skill1");
      const rawSlots = Array.isArray(parsed.skillSlots) ? parsed.skillSlots : ["skill1", "skill2", "skill3"];
      this.state.skillSlots = [0, 1, 2].map((i) => (SKILLS[rawSlots[i]] && rawSlots[i].startsWith("skill") ? rawSlots[i] : "skill" + (i + 1)));
      if (parsed.hpSmall === undefined && typeof parsed.hpPotions === "number") {
        this.state.hpSmall = Math.max(0, parsed.hpPotions);
      }
      // 자동 물약: 예전 저장에 키가 없으면 켜짐으로 처리
      this.state.autoPotion = parsed.autoPotion === undefined ? true : parsed.autoPotion !== false;
      // v12 제작 재료: 빠진 키는 0으로 채우고 음수·비정상 값 정리
      {
        const mats = {};
        for (const m of CRAFT_MATERIALS) mats[m.id] = Math.max(0, Math.floor(Number(this.state.materials && this.state.materials[m.id]) || 0));
        this.state.materials = mats;
      }
      this.state.hpSmall = Math.max(0, this.state.hpSmall || 0);
      this.state.hpMid = Math.max(0, this.state.hpMid || 0);
      this.state.hpLarge = Math.max(0, this.state.hpLarge || 0);
      const ql = parsed.questLog && typeof parsed.questLog === "object" ? parsed.questLog : {};
      this.state.questLog = {
        accepted: Array.isArray(ql.accepted) ? ql.accepted.slice() : [],
        done: Array.isArray(ql.done) ? ql.done.slice() : [],
        counters: { ...(ql.counters || {}) }
      };
      // 이미 완료한 문파 의뢰의 무공 보상은 자동 해금
      const questSkillMap = { quest_steel: "skill4", quest_mid: "skill6", quest_tiger: "skill8" };
      for (const [qId, skId] of Object.entries(questSkillMap)) {
        if (this.state.questLog.done.includes(qId) && !this.state.unlockedSkills.includes(skId)) {
          this.state.unlockedSkills.push(skId);
        }
      }
      // 검 도감 기록: 없으면 현재 보유 검으로 채우고, 보유 검은 항상 포함
      {
        const owned = Array.isArray(this.state.ownedSwords) ? this.state.ownedSwords.filter((id) => SWORD_MAP[id]) : ["sword_wood"];
        const hasMystery = Array.isArray(parsed.mysterySwords) && parsed.mysterySwords.length > 0;
        this.state.ownedSwords = owned.length ? Array.from(new Set(owned)) : (Array.isArray(parsed.ownedSwords) && hasMystery ? [] : ["sword_wood"]);
        const disc = Array.isArray(parsed.discoveredSwords) ? parsed.discoveredSwords.filter((id) => SWORD_MAP[id]) : [];
        this.state.discoveredSwords = Array.from(new Set([...disc, ...this.state.ownedSwords]));
        const rolls = {};
        const src = parsed.swordRolls && typeof parsed.swordRolls === "object" ? parsed.swordRolls : {};
        for (const id of this.state.ownedSwords) rolls[id] = src[id] === undefined ? 0 : clampSwordRollPct(src[id]);
        this.state.swordRolls = rolls;
        if (!this.state.ownedSwords.includes(this.state.equippedSword)) this.state.equippedSword = this.state.ownedSwords[0] || null;
        const mys = Array.isArray(parsed.mysterySwords) ? parsed.mysterySwords : [];
        let seq = Math.max(0, Math.floor(Number(parsed.mysterySeq) || 0));
        const clean = [];
        for (const m of mys) {
          if (!m || !SWORD_MAP[m.swordId]) continue;
          seq += 1;
          clean.push({ id: typeof m.id === "string" ? m.id : "m" + seq, swordId: m.swordId, rollPct: clampSwordRollPct(m.rollPct) });
        }
        this.state.mysterySwords = clean;
        this.state.mysterySeq = seq;
        for (const m of clean) if (!this.state.discoveredSwords.includes(m.swordId)) this.state.discoveredSwords.push(m.swordId);
      }
      if (parsed.lateGateVer !== 1) {
        // 예전 저장: 이미 받은 의뢰 무공은 위에서 해금되어 그대로 유지된다
        this.state.pendingSkills = [];
        this.state.pendingSwords = [];
      } else {
        this.state.pendingSkills = Array.isArray(parsed.pendingSkills) ? parsed.pendingSkills.filter((id) => SKILLS[id]) : [];
        this.state.pendingSwords = Array.isArray(parsed.pendingSwords) ? parsed.pendingSwords.filter((id) => SWORD_MAP[id]) : [];
      }
      this.state.lateGateVer = 1;
      this.migrateProgression(parsed);
      this.releasePendingRewards(true);
      this.mapId = MAPS[this.state.mapId] ? this.state.mapId : "village";
      this.initPlayer(this.state.playerX || 215);
      this.loadMap(this.mapId, this.state.playerX || 215, false);
      return true;
    } catch {
      return false;
    }
  }

  isSkillUnlocked(actId) {
    const sk = SKILLS[actId];
    if (!sk) return false;
    if (actId === "attack" || actId === "dash" || sk.starter) return true;
    if (this.state.unlockedSkills.includes(actId)) return true;
    return false;
  }

  equipSkillSlot(slotIdx, skillId) {
    if (slotIdx < 0 || slotIdx > 2) return false;
    if (!SKILLS[skillId] || !skillId.startsWith("skill")) return false;
    if (!this.isSkillUnlocked(skillId)) return false;
    if (!Array.isArray(this.state.skillSlots) || this.state.skillSlots.length !== 3) {
      this.state.skillSlots = ["skill1", "skill2", "skill3"];
    }
    const prevIdx = this.state.skillSlots.indexOf(skillId);
    if (prevIdx === slotIdx) return true;
    if (prevIdx !== -1) {
      const tmp = this.state.skillSlots[slotIdx];
      this.state.skillSlots[slotIdx] = skillId;
      this.state.skillSlots[prevIdx] = tmp;
    } else {
      this.state.skillSlots[slotIdx] = skillId;
    }
    SFX.playChime(false);
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  // ===== 후반부 배치 조건 =====
  skillGateStatus(skillId) {
    const g = skillGate(skillId);
    const realmOk = this.getRealm() >= g.realm;
    const levelOk = this.state.level >= g.level;
    return { realm: g.realm, level: g.level, realmOk, levelOk, met: realmOk && levelOk, text: gateText(g.realm, g.level) };
  }

  elixirGateStatus(elixirId) {
    const need = ELIXIR_REALM_GATES[elixirId] || 1;
    return { realm: need, met: this.getRealm() >= need, text: gateText(need) };
  }

  potionGateStatus(itemId) {
    const need = POTION_REALM_GATES[itemId] || 1;
    return { realm: need, met: this.getRealm() >= need, text: gateText(need) };
  }

  swordGateStatus(swordId) {
    const need = swordRealmGate(SWORD_MAP[swordId]);
    return { realm: need, met: this.getRealm() >= need, text: gateText(need) };
  }

  // 조건을 채우면 보관 중이던 의뢰 무공·검을 받는다
  releasePendingRewards(silent = false) {
    const st = this.state;
    const msgs = [];
    if (Array.isArray(st.pendingSkills) && st.pendingSkills.length) {
      const keep = [];
      for (const id of st.pendingSkills) {
        if (st.unlockedSkills.includes(id)) continue;
        if (this.skillGateStatus(id).met) {
          st.unlockedSkills.push(id);
          msgs.push(SKILLS[id].name + " 무공 습득!");
        } else keep.push(id);
      }
      st.pendingSkills = keep;
    }
    if (Array.isArray(st.pendingSwords) && st.pendingSwords.length) {
      const keep = [];
      for (const id of st.pendingSwords) {
        if (this.swordGateStatus(id).met) {
          this.grantSword(id, "의뢰 보상");
          msgs.push(SWORD_MAP[id].name + " 수령!");
        } else keep.push(id);
      }
      st.pendingSwords = keep;
    }
    if (msgs.length) {
      if (!silent) this.cb.onBanner && this.cb.onBanner("후반 보상 해금!", msgs.join(" · "));
      this.saveGame();
      if (this.cb.onHudDirty) this.cb.onHudDirty();
    }
    return msgs.length > 0;
  }

  learnSkillFromElder(skillId) {
    const sk = SKILLS[skillId];
    if (!sk || !sk.needScroll) return false;
    if (this.state.unlockedSkills.includes(skillId)) return false;
    if (!this.skillGateStatus(skillId).met) return false;
    const have = this.state.skillPages[sk.pageId] || 0;
    if (have < sk.pagesNeed) return false;
    this.state.skillPages[sk.pageId] = have - sk.pagesNeed;
    this.state.unlockedSkills.push(skillId);
    SFX.playChime(true);
    this.cb.onBanner && this.cb.onBanner("무공 전수 완료!", sk.name + " 비급을 익혔다!");
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }


  // ===== 레벨 1~100 · 경지 1~10단계 =====
  migrateProgression(parsed) {
    const st = this.state;
    const clampInt = (v, lo, hi, dflt) => {
      const n = Math.floor(Number(v));
      if (!Number.isFinite(n)) return dflt;
      return Math.max(lo, Math.min(hi, n));
    };
    const oldLevel = clampInt(parsed.level, 1, 999, 1);
    if (parsed.progVer === 2 && parsed.realm !== undefined) {
      st.realm = clampInt(parsed.realm, 1, MAX_REALM, 1);
      st.level = clampInt(parsed.level, 1, MAX_LEVEL, 1);
    } else {
      // 예전 저장: 레벨(1~10)이 곧 경지 단계였으므로 경지로 그대로 옮기고 레벨도 유지
      st.realm = Math.max(1, Math.min(MAX_REALM, oldLevel));
      st.level = Math.max(1, Math.min(MAX_LEVEL, oldLevel));
      // 예전 경험치 곡선(레벨 1~10)과 새 곡선(레벨 1~100)의 요구치가 달라서,
      // 다음 레벨까지의 진행 비율을 그대로 옮겨 레벨이 갑자기 뛰지 않게 한다.
      const OLD_LEVEL_EXP = [0, 300, 750, 1500, 2800, 4800, 7800, 12000, 18000, 26000];
      const oldExp = Math.max(0, Math.floor(Number(parsed.exp) || 0));
      if (st.level < 10) {
        const oldNeed = OLD_LEVEL_EXP[st.level];
        const frac = Math.max(0, Math.min(1, oldExp / oldNeed));
        parsed = { ...parsed, exp: Math.floor(frac * expForNextLevel(st.level)) };
      } else {
        // 예전 최고 레벨(10)에서 쌓여 있던 경험치는 새 곡선 기준으로 이어서 사용
        parsed = { ...parsed, exp: oldExp };
      }
    }
    st.progVer = 2;
    st.exp = Math.max(0, Math.floor(Number(parsed.exp) || 0));
    if (st.level >= MAX_LEVEL) st.exp = 0;
    // 예전 "돌파 필요" 잠금 상태: 경험치가 다음 레벨 요구치에 묶여 있던 것도 그대로 두고,
    // 불러온 뒤 바로 레벨업을 확인한다 (이제 레벨은 경지에 막히지 않는다).
    const owned = {};
    const src = parsed.elixirsOwned && typeof parsed.elixirsOwned === "object" ? parsed.elixirsOwned : {};
    for (const el of Object.keys(ELIXIR_MAP)) owned[el] = Math.max(0, Math.floor(Number(src[el]) || 0));
    st.elixirsOwned = owned;
    delete st.breakthroughLocked;
    delete st.needBreakthrough;
    this.tryLevelUp(true);
    st.hp = Math.min(Math.max(1, Number(st.hp) || 1), this.getMaxHp());
    st.mp = Math.min(Math.max(0, Number(st.mp) || 0), this.getMaxMp());
  }

  getRealm() {
    return Math.max(1, Math.min(MAX_REALM, Math.floor(Number(this.state.realm) || 1)));
  }

  // 경지를 돌파하지 않은 채 경지 한계 레벨(경지×10)을 넘기면 경험치 30% 감소
  isXpPenalized() {
    const realm = this.getRealm();
    return realm < MAX_REALM && this.state.level > realm * 10;
  }

  getRealmAdvanceStatus() {
    const realm = this.getRealm();
    const cur = getRealmInfo(realm);
    if (realm >= MAX_REALM) {
      return { maxRealm: true, realm, cur, next: null, reqLevel: 0, levelOk: true, reqs: [], elixirOk: true, canAdvance: false, penalized: false };
    }
    const nextRealm = realm + 1;
    const reqLevel = realmReqLevel(nextRealm);
    const levelOk = this.state.level >= reqLevel;
    const owned = this.state.elixirsOwned || {};
    const reqs = (REALM_BREAKTHROUGHS[realm] || []).map((r) => {
      const el = ELIXIR_MAP[r.id];
      const have = owned[r.id] || 0;
      return { id: r.id, name: el ? el.name : r.id, icon: el ? el.icon : "icon_elixir_1", have, need: r.need, met: have >= r.need };
    });
    const elixirOk = reqs.length > 0 && reqs.every((r) => r.met);
    return {
      maxRealm: false, realm, cur, next: getRealmInfo(nextRealm), nextRealm, reqLevel, levelOk, reqs, elixirOk,
      canAdvance: levelOk && elixirOk, penalized: this.isXpPenalized()
    };
  }

  advanceRealm() {
    const info = this.getRealmAdvanceStatus();
    if (!info.canAdvance) return false;
    if (!this.state.elixirsOwned) this.state.elixirsOwned = {};
    for (const r of info.reqs) this.state.elixirsOwned[r.id] = Math.max(0, (this.state.elixirsOwned[r.id] || 0) - r.need);
    this.state.realm = info.nextRealm;
    this.releasePendingRewards(false);
    this.state.hp = this.getMaxHp();
    this.state.mp = this.getMaxMp();
    const nx = info.next;
    this.cb.onBanner && this.cb.onBanner(
      "경지 돌파 · " + nx.stage + "단계 " + nx.title,
      "최대 체력 +" + (nx.hpBonus - info.cur.hpBonus) + " · 내공 +" + (nx.mpBonus - info.cur.mpBonus) + " · 공격력 +" + (nx.atkBonus - info.cur.atkBonus) +
        (info.penalized ? " · 경험치 감소 해제!" : "")
    );
    this.spawnSwordParticles(this.player.x, this.player.y - 34, "legend", 30, this.player.dir);
    SFX.playChime(true);
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  // 영단 조합: 조각과 은량을 써서 영약 1개를 가방에 보관
  craftElixir(elixirId) {
    const el = ELIXIR_MAP[elixirId];
    if (!el || el.upcoming) return false;
    if (!this.elixirGateStatus(elixirId).met) return false;
    const have = this.state.elixirShards[elixirId] || 0;
    if (have < el.shardsNeed || this.state.silver < el.silverNeed) return false;
    this.state.elixirShards[elixirId] = have - el.shardsNeed;
    this.state.silver -= el.silverNeed;
    if (!this.state.elixirsOwned) this.state.elixirsOwned = {};
    this.state.elixirsOwned[elixirId] = (this.state.elixirsOwned[elixirId] || 0) + 1;
    SFX.playChime(false);
    this.cb.onBanner && this.cb.onBanner(el.name + " 조합 완료!", "영약으로 보관 · 가방에서 복용하거나 경지 돌파에 사용");
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  // 보관한 영약 복용: 영구 능력치 상승
  useElixir(elixirId) {
    const el = ELIXIR_MAP[elixirId];
    if (!el) return false;
    const owned = (this.state.elixirsOwned && this.state.elixirsOwned[elixirId]) || 0;
    if (owned <= 0) return false;
    this.state.elixirsOwned[elixirId] = owned - 1;
    this.state.elixirsUsed[elixirId] = (this.state.elixirsUsed[elixirId] || 0) + 1;
    this.bumpQuestCounter("elixir_" + elixirId);
    this.state.hp = this.getMaxHp();
    this.state.mp = this.getMaxMp();
    SFX.playChime(true);
    this.spawnSwordParticles(this.player.x, this.player.y - 34, "plum", 18, this.player.dir);
    this.cb.onBanner && this.cb.onBanner(el.name + " 복용!", "체력 +" + el.hp + " · 내공 +" + el.mp + " · 공격력 +" + el.atk);
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  getElixirBonus() {
    let hp = 0, mp = 0, atk = 0;
    for (const el of ELIXIRS) {
      const n = this.state.elixirsUsed[el.id] || 0;
      if (n > 0) {
        hp += n * el.hp;
        mp += n * el.mp;
        atk += n * el.atk;
      }
    }
    return { hp, mp, atk };
  }

  getMaxHp() {
    const st = getRealmInfo(this.getRealm());
    return 100 + getLevelBonus(this.state.level).hp + st.hpBonus + this.getElixirBonus().hp;
  }

  getMaxMp() {
    const st = getRealmInfo(this.getRealm());
    return 60 + getLevelBonus(this.state.level).mp + st.mpBonus + this.getElixirBonus().mp;
  }

  getCodexBonusPct() {
    return Math.min(80, this.getDiscoveredSwords().length * 2);
  }

  // ===== 검 옵션 · 도감 기록 =====
  getDiscoveredSwords() {
    if (!Array.isArray(this.state.discoveredSwords)) this.state.discoveredSwords = [];
    for (const id of this.state.ownedSwords || []) if (!this.state.discoveredSwords.includes(id)) this.state.discoveredSwords.push(id);
    return this.state.discoveredSwords;
  }

  getSwordRollPct(swordId) {
    const rolls = this.state.swordRolls;
    if (!rolls || typeof rolls !== "object" || rolls[swordId] === undefined) return 0;
    return clampSwordRollPct(rolls[swordId]);
  }

  // 옵션이 적용된 검 정보 (공격력·보조 능력치)
  getRolledSword(swordId) {
    const sw = SWORD_MAP[swordId];
    if (!sw) return null;
    return swordWithRoll(sw, this.getSwordRollPct(swordId));
  }

  getEquippedSword() {
    return this.getRolledSword(this.state.equippedSword) || SWORDS[0];
  }

  markDiscovered(swordId) {
    const d = this.getDiscoveredSwords();
    if (!d.includes(swordId)) d.push(swordId);
  }

  // 새로 얻은 검의 옵션을 새로 뽑는다 (기본 지급 검은 0%)
  rollNewSwordOption(swordId) {
    if (!this.state.swordRolls || typeof this.state.swordRolls !== "object") this.state.swordRolls = {};
    const pct = swordId === "sword_wood" ? 0 : rollSwordOptionPct();
    this.state.swordRolls[swordId] = pct;
    return pct;
  }

  optionText(pct) {
    return "옵션 " + swordRollLabel(pct).slice(1, -1);
  }

  getAttackPower() {
    const st = getRealmInfo(this.getRealm());
    const sw = this.getEquippedSword();
    const base = 8 + getLevelBonus(this.state.level).atk + st.atkBonus + sw.atk + this.getElixirBonus().atk;
    const buffMult = (this.player && this.player.violetAuraT > 0) ? 1.35 : 1.0;
    return Math.round(base * (1 + this.getCodexBonusPct() / 100) * buffMult);
  }

  getAttackSpeedMult() {
    const sw = this.getEquippedSword();
    const swSpd = (sw.passives && sw.passives.atkSpeedBonus) || 0;
    const buffSpd = (this.player && this.player.violetAuraT > 0) ? 0.25 : 0;
    return 1 + swSpd + buffSpd;
  }

  getSkillScale() {
    return getSkillScaling(this.getRealm());
  }

  getScaledSkillCd(actId) {
    const sk = SKILLS[actId];
    if (!sk) return 1;
    if (actId === "attack") {
      return sk.cd / this.getAttackSpeedMult();
    }
    if (actId.startsWith("skill")) {
      return sk.cd * this.getSkillScale().cdMult;
    }
    return sk.cd;
  }

  getBestHpPotionId() {
    if ((this.state.hpLarge || 0) > 0) return "hp_large";
    if ((this.state.hpMid || 0) > 0) return "hp_mid";
    return "hp_small";
  }

  getHpPotionCount(id) {
    if (id === "hp_large") return this.state.hpLarge || 0;
    if (id === "hp_mid") return this.state.hpMid || 0;
    if (id === "hp_small") return this.state.hpSmall || 0;
    return (this.state.hpSmall || 0) + (this.state.hpMid || 0) + (this.state.hpLarge || 0);
  }

  showRecallToast(msg, dur = 2.2) {
    this.recallToast = msg;
    this.recallToastT = dur;
    if (this.cb.onHudDirty) this.cb.onHudDirty();
  }

  toggleRecall() {
    if (this.mode !== "play" || this.mapId === "village") return false;
    if (this.recallT > 0) {
      this.recallT = 0;
      SFX.playClick();
      this.showRecallToast("마을 복귀 취소됨", 1.8);
      return false;
    }
    this.recallT = 3.0;
    SFX.playClick();
    this.showRecallToast("3초 후 본관 마을로 복귀합니다 (다시 누르면 취소)", 3.1);
    return true;
  }

  // ===== 종남파 사냥터 개방 =====
  isJongnamUnlocked() {
    const st = this.state;
    return (st.tigerSlain || 0) >= 1 || (st.level || 1) >= JONGNAM_UNLOCK.level || this.getRealm() >= JONGNAM_UNLOCK.realm;
  }

  isHuntingStageUnlocked(num) {
    if (num <= 3) return true;
    if (!this.isJongnamUnlocked()) return false;
    if (num === 4) return true;
    const kills = this.state.jongnamKills || 0;
    if (num === 5) return kills >= 1 || (this.state.level || 1) >= 16;
    if (num === 6) return kills >= 12 || (this.state.level || 1) >= 22;
    return false;
  }

  huntingStageLockText(num) {
    if (this.isHuntingStageUnlocked(num)) return "";
    if (!this.isJongnamUnlocked()) return "3단계 화산 맹호 토벌 또는 레벨 10 · 경지 2단계 달성 시 개방";
    if (num === 5) return "종남파에서 몬스터 1마리 이상 처치 또는 레벨 16 달성 시 개방";
    if (num === 6) return "종남파에서 몬스터 12마리 이상 처치 또는 레벨 22 달성 시 개방";
    return "아직 개방되지 않음";
  }

  getBreakthroughStatus() {
    const info = this.getRealmAdvanceStatus();
    return { ...info, maxLevel: info.maxRealm, met: info.canAdvance, upcoming: false, missingText: info.maxRealm ? "최고 경지 도달" : info.reqs.map((r) => r.name + " " + r.have + "/" + r.need).join(" · ") };
  }

  getCurrentStage() {
    return getRealmInfo(this.getRealm());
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
      comboNext: 0,
      comboResetT: 0,
      dashT: 0,
      invulnT: 0,
      flashT: 0,
      cds: { attack: 0, dash: 0, skill1: 0, skill2: 0, skill3: 0, skill4: 0, skill5: 0, skill6: 0, skill7: 0, skill8: 0 },
      violetAuraT: 0,
      queuedSkill2: 0,
      queuedSkill2T: 0
    };
  }

  loadMap(mapId, spawnX, withBanner = true, persist = true) {
    const map = MAPS[mapId];
    if (!map) return;
    this.mapId = mapId;
    this.state.mapId = mapId;
    this.player.x = clamp(spawnX ?? 120, map.minX ?? 34, map.maxX ?? map.width - 34);
    this.player.y = map.groundY;
    this.player.vx = 0;
    this.dummy.y = map.groundY;
    if (map.dummyX) this.dummy.x = map.dummyX;

    this.fxList = [];
    this.namedFx = [];
    this.projectiles = [];
    this.particles = [];
    this.floaters = [];
    this.afterimages = [];

    this.enemies = [];
    if (map.spawns) {
      for (const sp of map.spawns) {
        const en = this.createEnemy(sp.kind, sp.x, map.groundY);
        en.stageNum = map.stageNum || 0;
        if (sp.littleNamed) en.forceLittleNamed = true;
        this.enemies.push(en);
        this.maybeMakeLittleNamed(en, true);
      }
    }

    this.camX = clamp(this.player.x - CANVAS_W * 0.45, 0, Math.max(0, map.width - CANVAS_W));
    if (withBanner && this.cb.onBanner) {
      this.cb.onBanner(map.isInterior ? "실내 이동" : "지역 이동", map.name);
    }
    if (persist) this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
  }

  // ===== 리틀 네임드 (화산 맹호 제외, 한 사냥터에 동시에 1마리) =====
  littleNamedTitle(e) {
    const sp = e.sprite;
    if (sp === "bandit_sd") return "산적 두목";
    if (sp === "boar") return "엄니 대왕 멧돼지";
    if (sp === "wolf") return "은빛 우두머리 늑대";
    if (sp === "ronin") return "피안개 고수 낭인";
    if (sp === "jongnam_elite") return "종남파 정예";
    if (sp === "jongnam_elder") return "종남파 장로";
    return null;
  }

  maybeMakeLittleNamed(e, announce = true) {
    if (e.baseStats === undefined) {
      e.baseStats = { name: e.name, hp: e.hp, atk: e.atk, rewards: e.rewards };
    }
    // 원래 능력치로 되돌린 뒤 다시 판정
    e.littleNamed = false;
    e.name = e.baseStats.name;
    e.hp = e.maxHp = e.baseStats.hp;
    e.atk = e.baseStats.atk;
    e.rewards = e.baseStats.rewards;
    e.scale = 1.0;
    const stage = e.stageNum || 0;
    if (e.forceLittleNamed) {
      // 종남파: 정해진 자리에 서는 리틀 네임드 (정예·장로)
      const jt = this.littleNamedTitle(e);
      e.littleNamed = true;
      e.littleTitle = jt || e.baseStats.name;
      e.name = e.littleTitle;
      e.maxHp = Math.round(e.baseStats.hp * 1.6);
      e.hp = e.maxHp;
      e.atk = Math.round(e.baseStats.atk * 1.25);
      e.rewards = { ...e.baseStats.rewards, exp: Math.round(e.baseStats.rewards.exp * 2.2) };
      return;
    }
    if (e.isBoss || e.sprite === "boss_tiger" || stage < 1 || stage > 3) return;
    const title = this.littleNamedTitle(e);
    if (!title) return;
    const other = this.enemies.some((o) => o !== e && o.littleNamed && !o.dead);
    const force = this.forceLittleNamed === true;
    if (other) return;
    if (!force && Math.random() >= 0.2) return;
    e.littleNamed = true;
    e.littleTitle = title;
    e.name = title;
    e.maxHp = Math.round(e.baseStats.hp * 2.2);
    e.hp = e.maxHp;
    e.atk = Math.round(e.baseStats.atk * 1.35);
    e.rewards = { ...e.baseStats.rewards, exp: Math.round(e.baseStats.rewards.exp * 2.5) };
    if (announce && Math.abs(e.x - this.player.x) < 520) {
      this.cb.onBanner && this.cb.onBanner("리틀 네임드 출현!", "리틀 네임드 · " + title);
    }
  }

  createEnemy(kind, homeX, gy) {
    const templates = {
      bandit_1: {
        name: "산적", sprite: "bandit_sd", isBoss: false, scale: 1.0,
        hp: 95, atk: 10, speed: 52, reach: 44, aggro: 210,
        rewards: { exp: 14, silver: [12, 20], shardId: "shard_steel", shardChance: 0.26, elixirId: "elixir_1", pillChance: 0.18 }
      },
      wolf_1: {
        name: "산늑대", sprite: "wolf", isBoss: false, scale: 1.0,
        hp: 115, atk: 13, speed: 78, reach: 48, aggro: 240,
        rewards: { exp: 18, silver: [15, 24], shardId: "shard_steel", shardChance: 0.28, elixirId: "elixir_1", pillChance: 0.20 }
      },
      boar_1: {
        name: "산멧돼지", sprite: "boar", isBoss: false, scale: 1.0,
        hp: 130, atk: 14, speed: 70, reach: 46, aggro: 230,
        rewards: { exp: 20, silver: [16, 26], shardId: "shard_steel", shardChance: 0.28, elixirId: "elixir_1", pillChance: 0.20 }
      },
      boar_2: {
        name: "멧돼지", sprite: "boar", isBoss: false, scale: 1.0,
        hp: 270, atk: 25, speed: 76, reach: 48, aggro: 250,
        rewards: { exp: 36, silver: [34, 48], shardId: "shard_plum", shardChance: 0.25, pageId: "page_skill2", pageChance: 0.14, elixirId: "elixir_2", pillChance: 0.22 }
      },
      ronin_2: {
        name: "검객 낭인", sprite: "ronin", isBoss: false, scale: 1.0,
        hp: 230, atk: 23, speed: 64, reach: 52, aggro: 240,
        rewards: { exp: 32, silver: [30, 44], shardId: "shard_plum", shardChance: 0.25, pageId: "page_skill2", pageChance: 0.14, elixirId: "elixir_2", pillChance: 0.22 }
      },
      ronin_3: {
        name: "정예 낭인", sprite: "ronin", isBoss: false, scale: 1.0,
        hp: 420, atk: 35, speed: 70, reach: 54, aggro: 260,
        rewards: { exp: 60, silver: [54, 76], shardId: "shard_flame", shardChance: 0.24, pageId: "page_skill3", pageChance: 0.11, elixirId: "elixir_3", pillChance: 0.25 }
      },
      bandit_2: {
        name: "정예 산적", sprite: "bandit_sd", isBoss: false, scale: 1.0,
        hp: 210, atk: 20, speed: 60, reach: 46, aggro: 230,
        rewards: { exp: 28, silver: [26, 38], shardId: "shard_plum", shardChance: 0.24, pageId: "page_skill2", pageChance: 0.13, elixirId: "elixir_2", pillChance: 0.21 }
      },
      wolf_2: {
        name: "야생 늑대", sprite: "wolf", isBoss: false, scale: 1.0,
        hp: 250, atk: 24, speed: 88, reach: 50, aggro: 255,
        rewards: { exp: 35, silver: [32, 46], shardId: "shard_plum", shardChance: 0.25, pageId: "page_skill2", pageChance: 0.14, elixirId: "elixir_2", pillChance: 0.22 }
      },
      bandit_3: {
        name: "적염 산적", sprite: "bandit_sd", isBoss: false, scale: 1.0,
        hp: 380, atk: 32, speed: 66, reach: 48, aggro: 250,
        rewards: { exp: 52, silver: [48, 68], shardId: "shard_flame", shardChance: 0.22, pageId: "page_skill3", pageChance: 0.11, elixirId: "elixir_3", pillChance: 0.24 }
      },
      wolf_3: {
        name: "광폭 늑대", sprite: "wolf", isBoss: false, scale: 1.0,
        hp: 440, atk: 36, speed: 94, reach: 52, aggro: 270,
        rewards: { exp: 64, silver: [56, 78], shardId: "shard_flame", shardChance: 0.24, pageId: "page_skill3", pageChance: 0.11, elixirId: "elixir_3", pillChance: 0.25 }
      },
      // ===== 종남파 (4~6단계) =====
      jn_disciple_4: {
        name: "종남파 일반", sprite: "jongnam_disciple", isBoss: false, scale: 1.0,
        hp: 560, atk: 40, speed: 66, reach: 50, aggro: 260,
        rewards: { exp: 84, silver: [70, 96], shardId: "shard_flame", shardChance: 0.24, elixirId: "elixir_1", pillChance: 0.24 }
      },
      jn_hound_4: {
        name: "종남파 훈련견", sprite: "jongnam_hound", isBoss: false, scale: 1.0,
        hp: 470, atk: 36, speed: 118, reach: 46, aggro: 320,
        rewards: { exp: 80, silver: [66, 92], shardId: "shard_flame", shardChance: 0.22, elixirId: "elixir_1", pillChance: 0.22 }
      },
      jn_elite_4: {
        name: "종남파 정예", sprite: "jongnam_elite", isBoss: false, scale: 1.0,
        hp: 700, atk: 46, speed: 72, reach: 56, aggro: 280,
        rewards: { exp: 120, silver: [96, 130], shardId: "shard_flame", shardChance: 0.3, elixirId: "elixir_2", pillChance: 0.3 }
      },
      jn_elder_4: {
        name: "종남파 장로", sprite: "jongnam_elder", isBoss: false, scale: 1.0,
        hp: 860, atk: 50, speed: 62, reach: 60, aggro: 290,
        rewards: { exp: 150, silver: [120, 160], shardId: "shard_flame", shardChance: 0.34, elixirId: "elixir_2", pillChance: 0.34 }
      },
      jn_disciple_5: {
        name: "종남파 일반", sprite: "jongnam_disciple", isBoss: false, scale: 1.0,
        hp: 720, atk: 48, speed: 68, reach: 50, aggro: 265,
        rewards: { exp: 110, silver: [92, 124], shardId: "shard_flame", shardChance: 0.25, elixirId: "elixir_2", pillChance: 0.24 }
      },
      jn_hound_5: {
        name: "종남파 훈련견", sprite: "jongnam_hound", isBoss: false, scale: 1.0,
        hp: 610, atk: 44, speed: 124, reach: 46, aggro: 330,
        rewards: { exp: 104, silver: [88, 118], shardId: "shard_flame", shardChance: 0.23, elixirId: "elixir_2", pillChance: 0.22 }
      },
      jn_elite_5: {
        name: "종남파 정예", sprite: "jongnam_elite", isBoss: false, scale: 1.0,
        hp: 880, atk: 54, speed: 76, reach: 56, aggro: 285,
        rewards: { exp: 136, silver: [112, 150], shardId: "shard_flame", shardChance: 0.28, elixirId: "elixir_2", pillChance: 0.27 }
      },
      jn_elder_5: {
        name: "종남파 장로", sprite: "jongnam_elder", isBoss: false, scale: 1.0,
        hp: 1080, atk: 60, speed: 64, reach: 60, aggro: 295,
        rewards: { exp: 190, silver: [150, 200], shardId: "shard_flame", shardChance: 0.36, elixirId: "elixir_2", pillChance: 0.36 }
      },
      jn_elite_6: {
        name: "종남파 정예", sprite: "jongnam_elite", isBoss: false, scale: 1.0,
        hp: 1080, atk: 62, speed: 78, reach: 56, aggro: 290,
        rewards: { exp: 170, silver: [140, 184], shardId: "shard_flame", shardChance: 0.28, pageId: "page_skill5", pageChance: 0.08, elixirId: "elixir_2", pillChance: 0.28 }
      },
      jn_hound_6: {
        name: "종남파 훈련견", sprite: "jongnam_hound", isBoss: false, scale: 1.0,
        hp: 780, atk: 52, speed: 130, reach: 46, aggro: 340,
        rewards: { exp: 132, silver: [112, 150], shardId: "shard_flame", shardChance: 0.24, pageId: "page_skill5", pageChance: 0.06, elixirId: "elixir_2", pillChance: 0.24 }
      },
      jn_elder_6: {
        name: "종남파 장로", sprite: "jongnam_elder", isBoss: false, scale: 1.0,
        hp: 1340, atk: 70, speed: 66, reach: 60, aggro: 300,
        rewards: { exp: 240, silver: [190, 250], shardId: "shard_flame", shardChance: 0.38, pageId: "page_skill5", pageChance: 0.2, elixirId: "elixir_2", pillChance: 0.38 }
      },
      jn_lord: {
        name: "종남파 가주", sprite: "jongnam_lord", isBoss: true, jongnamLord: true, scale: 1.0,
        hp: 4200, atk: 78, speed: 80, reach: 84, aggro: 360,
        rewards: {
          exp: 720, silver: [520, 680],
          shardId: "shard_flame", shardMin: 3, shardMax: 4,
          pageId: "page_skill5", pageMin: 2,
          elixirId: "elixir_2", pillMin: 3, pillMax: 4
        }
      },
      boss_tiger: {
        name: "화산 맹호", sprite: "boss_tiger", isBoss: true, scale: 1.0,
        hp: 1450, atk: 44, speed: 74, reach: 72, aggro: 320,
        rewards: {
          exp: 240, silver: [180, 240],
          shardId: "shard_flame", shardMin: 2, shardMax: 3,
          pageId: "page_skill3", pageMin: 1,
          elixirId: "elixir_3", pillMin: 2, pillMax: 3
        }
      }
    };
    const t = templates[kind] || templates.bandit_1;
    return {
      kind, ...t, rewards: { ...t.rewards }, maxHp: t.hp,
      x: homeX, homeX, y: gy, dir: -1,
      anim: "idle", frame: 0, animT: 0,
      state: "patrol", stateT: 1 + Math.random(), attackCd: 0, hitDone: false,
      flashT: 0, vx: 0, dead: false, respawnT: 0
    };
  }

  requestWarp(targetMap, targetX) {
    if (this.pendingWarp) return;
    this.pendingWarp = { targetMap, targetX };
    this.fadeDir = 1;
    SFX.playClick();
  }

  // ===== 자동 물약 (체력 20% 미만) =====
  isAutoPotionOn() {
    return this.state.autoPotion !== false;
  }

  setAutoPotion(on) {
    this.state.autoPotion = !!on;
    this.autoPotionCd = 0;
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
  }

  // 장착된 금창약 퀵슬롯(= 가장 높은 등급) → 대 → 중 → 소 순서로 고른다
  pickAutoHpPotionId() {
    const quick = this.getBestHpPotionId();
    if (this.getHpPotionCount(quick) > 0) return quick;
    for (const id of ["hp_large", "hp_mid", "hp_small"]) {
      if (this.getHpPotionCount(id) > 0) return id;
    }
    return null;
  }

  tryAutoPotion() {
    if (!this.isAutoPotionOn()) return false;
    if (this.mode !== "play") return false;
    if ((this.autoPotionCd || 0) > 0 || this.pendingWarp) return false;
    const hp = this.state.hp;
    const maxHp = this.getMaxHp();
    if (!(hp > 0) || !(maxHp > 0) || hp / maxHp >= 0.20) return false;
    const pid = this.pickAutoHpPotionId();
    if (!pid) return false;
    this.autoPotionUsing = true;
    let ok = false;
    try { ok = this.usePotion(pid); } finally { this.autoPotionUsing = false; }
    if (ok) this.autoPotionCd = 1.0; // 같은 순간 두 번 마시지 않도록 짧은 간격
    return ok;
  }

  usePotion(type) {
    if (this.mode !== "play" && this.mode !== "modal") return false;
    if (type === "hp" || type === "hp_small" || type === "hp_mid" || type === "hp_large") {
      const pid = type === "hp" ? this.getBestHpPotionId() : type;
      const item = POTION_MAP[pid];
      const cnt = this.getHpPotionCount(pid);
      if (!item || cnt <= 0 || this.state.hp >= this.getMaxHp()) return false;
      if (pid === "hp_large") this.state.hpLarge--;
      else if (pid === "hp_mid") this.state.hpMid--;
      else this.state.hpSmall--;
      this.state.hp = Math.min(this.getMaxHp(), this.state.hp + item.healHp);
      if (this.autoPotionUsing) {
        this.addFloater(this.player.x, this.player.y - 68, "자동 회복 +" + item.healHp, "#ffb3c2");
        this.addFloater(this.player.x, this.player.y - 86, "자동 물약 · " + (item.shortName || "금창약"), "#ffe08a");
      } else {
        this.addFloater(this.player.x, this.player.y - 68, "+" + item.healHp + " 체력", "#ff7c94");
      }
      SFX.playChime(false);
    } else if (type === "mp" || type === "mp_potion") {
      if (this.state.mpPotions <= 0 || this.state.mp >= this.getMaxMp()) return false;
      this.state.mpPotions--;
      this.state.mp = Math.min(this.getMaxMp(), this.state.mp + 45);
      this.addFloater(this.player.x, this.player.y - 68, "+45 내공", "#6cc6ff");
      SFX.playChime(false);
    } else {
      return false;
    }
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  triggerAction(actId) {
    if (this.mode !== "play") return;
    const sk = SKILLS[actId];
    if (!sk) return;
    const p = this.player;
    if (!this.isSkillUnlocked(actId)) {
      const msg = sk.needQuest ? sk.questLabel : "장문인 비급 전수 필요";
      this.addFloater(p.x, p.y - 68, msg, "#ffd452");
      return;
    }
    if (p.cds[actId] > 0) return;
    if (this.state.mp < sk.mp) {
      this.addFloater(p.x, p.y - 68, "내공 부족", "#8bcaff");
      return;
    }

    if (actId === "dash") {
      p.cds.dash = sk.cd;
      p.dashT = 0.22;
      p.invulnT = 0.34;
      p.vx = p.dir * 320;
      SFX.playDash();
      this.spawnSwordParticles(p.x, p.y - 28, "plum", 9, -p.dir);
      return;
    }

    if (p.attackT > 0.08 && actId === "attack") return;
    const sw = this.getEquippedSword();
    const sc = this.getSkillScale();
    const atkSpd = this.getAttackSpeedMult();
    const swSkillMult = 1 + ((sw.passives && sw.passives.skillPowerBonus) || 0);

    this.state.mp = Math.max(0, this.state.mp - sk.mp);
    p.cds[actId] = this.getScaledSkillCd(actId);
    p.attackKind = actId;
    if (actId === "attack") {
      p.attackT = 0.40 / atkSpd;
    } else if (actId === "skill6") {
      p.attackT = Math.max(0.18, 0.26 / sc.speedMult);
    } else {
      const baseT = (actId === "skill3" || actId === "skill8") ? 0.46 : 0.40;
      p.attackT = Math.max(0.20, baseT / sc.speedMult);
    }
    p.attackHitDone = false;
    p.frame = 0;
    p.animT = 0;

    SFX.playSwing(actId === "skill6" ? "plum" : actId === "skill8" ? "legend" : sw.sfx);

    if (actId === "attack") {
      if (p.comboResetT <= 0) p.comboNext = 0;
      const step = p.comboNext || 0;
      p.comboNext = (step + 1) % 4;
      p.comboStep = step;
      p.anim = "attack" + (step + 1);
      p.comboResetT = 1.3;
      p.vx = p.dir * (step === 3 ? 150 : 65);
      const fxRot = [-0.55, 0.0, 0.6, 0.1][step];
      this.spawnSlashFx(p.x + p.dir * 30, p.y - 32, p.dir, sw, 1.05 + step * 0.08, fxRot);
    } else if (actId === "skill1") {
      p.anim = "attack1";
      p.vx = p.dir * 55;
      // v13 낙화: 검 참격 대신 떨어지는 매화 빛무리 이펙트(장착 검 색 틴트)
      this.spawnSwordParticles(p.x + p.dir * 28, p.y - 34, "plum", 8, p.dir, sw.color);
      const life = 0.72 * (1 + sc.tier * 0.04);
      this.projectiles.push({
        x: p.x + p.dir * 26,
        y: p.y - 32,
        vx: p.dir * Math.round(280 * sc.speedMult),
        vy: 0,
        dir: p.dir,
        life,
        maxLife: life,
        scale: Math.min(2.1, sc.rangeMult),
        hitRadius: Math.round(30 * sc.rangeMult),
        sw,
        fxKey: "fx_nakhwa",
        skillVfx: true,
        noSpin: true,
        rot: 0,
        dmg: Math.round(this.getAttackPower() * sk.mult * sc.powerMult * swSkillMult),
        hitIds: new Set()
      });
    } else if (actId === "skill2") {
      p.anim = "attack2";
      p.vx = p.dir * Math.round(165 * Math.min(1.5, sc.speedMult));
      p.skill2Swing = 0;
      p.queuedSkill2 = 2;
      p.queuedSkill2T = Math.max(0.055, 0.11 / sc.speedMult);
      this.spawnSamyeonFx(p.x, p.y, p.dir, sw, sc, 0);
    } else if (actId === "skill3") {
      p.anim = "attack3";
      p.vx = 0;
      this.addShake(0.28, 6 + sc.tier * 0.6);
      // v13 만개: 주변에 활짝 핀 매화 꽃이 크게 피어남(장착 검 색 틴트)
      this.fxList.push({
        fxKey: "fx_mangae",
        skillVfx: true,
        x: p.x,
        y: p.y - 34,
        dir: p.dir,
        rot: 0,
        noSpin: true,
        scale: Math.min(2.9, 2.05 * sc.rangeMult),
        life: 0.5,
        maxLife: 0.5,
        color: sw.color
      });
      const ringR = Math.round(40 * sc.rangeMult);
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
        this.fxList.push({
          fxKey: "fx_mangae",
          skillVfx: true,
          x: p.x + Math.cos(ang) * ringR,
          y: p.y - 34 + Math.sin(ang) * Math.round(ringR * 0.5),
          dir: 1,
          rot: ang,
          noSpin: true,
          scale: Math.min(1.5, 1.0 * sc.rangeMult),
          life: 0.42,
          maxLife: 0.42,
          color: sw.color
        });
      }
      this.spawnSwordParticles(p.x, p.y - 34, sw.element || sw.particle, 26 + sc.tier * 4, p.dir, sw.color);
    } else if (actId === "skill4") {
      // 칠매검: 7갈래 분홍 매화 검기 부채꼴 연사!
      p.anim = "attack2";
      p.vx = p.dir * 75;
      this.addShake(0.18, 4);
      const dmg = Math.round(this.getAttackPower() * sk.mult * sc.powerMult * swSkillMult);
      const spd = Math.round(305 * sc.speedMult);
      const fanCount = 7;
      for (let i = 0; i < fanCount; i++) {
        const norm = (i - (fanCount - 1) / 2) / ((fanCount - 1) / 2); // -1 .. +1
        const delay = i * Math.max(0.018, 0.032 / sc.speedMult);
        this.delayedSkillEvents.push({
          t: delay,
          run: () => {
            const life = 0.62 * (1 + sc.tier * 0.04);
            this.projectiles.push({
              x: p.x + p.dir * 26,
              y: p.y - 36 + norm * 8,
              vx: p.dir * (spd - Math.abs(norm) * 28),
              vy: norm * 72,
              dir: p.dir,
              rot: norm * 0.35,
              life,
              maxLife: life,
              scale: Math.min(1.85, 0.95 * sc.rangeMult),
              hitRadius: Math.round(28 * sc.rangeMult),
              sw,
              fxKey: "fx_seven_plum",
              skillVfx: true,
              particleStyle: "plum",
              dmg,
              hitIds: new Set()
            });
            this.spawnSwordParticles(p.x + p.dir * 26, p.y - 36, "plum", 3, p.dir, sw.color);
          }
        });
      }
    } else if (actId === "skill5") {
      // 매화삼농: 도약 후 전방 지면에 3연속 매화 검기 폭발!
      p.anim = "attack4";
      p.vx = p.dir * Math.round(210 * Math.min(1.45, sc.speedMult));
      const baseX = p.x;
      const dir = p.dir;
      const dmg = Math.round(this.getAttackPower() * sk.mult * sc.powerMult * swSkillMult);
      const stepDist = Math.round(62 * sc.rangeMult);
      const blastR = Math.round(66 * sc.rangeMult);
      for (let i = 0; i < 3; i++) {
        const delay = 0.08 + i * Math.max(0.09, 0.16 / sc.speedMult);
        const ex = clamp(baseX + dir * stepDist * (i + 1), 36, (MAPS[this.mapId].width || CANVAS_W) - 36);
        this.delayedSkillEvents.push({
          t: delay,
          run: () => {
            this.fxList.push({
              fxKey: "fx_plum_triple",
              skillVfx: true,
              x: ex,
              y: GROUND_Y - 34,
              dir,
              rot: 0,
              noSpin: true,
              scale: Math.min(2.35, (1.28 + i * 0.16) * sc.rangeMult),
              life: 0.44,
              maxLife: 0.44,
              color: sw.color
            });
            this.addShake(0.20, 5 + i * 1.4);
            SFX.playSwing("flame");
            this.spawnSwordParticles(ex, GROUND_Y - 26, "plum", 16, dir, sw.color);
            this.spawnSwordParticles(ex, GROUND_Y - 20, "flame", 8, dir, sw.color);
            this.performAoeHitAt(ex, blastR, dmg);
          }
        });
      }
    } else if (actId === "skill6") {
      // 자하신공: 10초간 보랏빛 자하 내공 버프 (공격+35%, 공속+25%, 치명타+20%)
      p.anim = "attack3";
      p.vx = 0;
      const dur = (sk.duration || 10) + sc.tier * 0.5;
      p.violetAuraT = dur;
      this.addShake(0.22, 4.5);
      SFX.playChime(true);
      this.fxList.push({
        fxKey: "fx_violet_aura",
        skillVfx: true,
        x: p.x,
        y: p.y - 36,
        dir: p.dir,
        rot: 0,
        noSpin: true,
        scale: Math.min(2.1, 1.55 * sc.rangeMult),
        life: 0.55,
        maxLife: 0.55,
        color: sw.color
      });
      this.spawnSwordParticles(p.x, p.y - 34, "dark", 14, p.dir, sw.color);
      this.spawnSwordParticles(p.x, p.y - 34, "celestial", 14, p.dir, sw.color);
      this.addFloater(p.x, p.y - 76, "자하신공 발동! (" + Math.round(dur) + "초)", "#d896ff");
    } else if (actId === "skill7") {
      // 매화검우: 하늘에서 불타는 붉은 영검 10~14자루가 대각선으로 비처럼 쏟아짐!
      p.anim = "attack3";
      p.vx = 0;
      const dir = p.dir;
      const originX = p.x;
      const mapW = MAPS[this.mapId].width || CANVAS_W;
      const swordCount = Math.min(14, 10 + Math.floor(sc.tier / 2));
      const dmg = Math.round(this.getAttackPower() * sk.mult * sc.powerMult * swSkillMult);
      const zoneMin = 28;
      const zoneMax = Math.round(230 * sc.rangeMult);
      this.addShake(0.26, 4.5);
      for (let i = 0; i < swordCount; i++) {
        const delay = i * Math.max(0.035, 0.068 / sc.speedMult);
        this.delayedSkillEvents.push({
          t: delay,
          run: () => {
            const targetX = clamp(
              originX + dir * (zoneMin + ((i + Math.random() * 0.7) / swordCount) * (zoneMax - zoneMin)),
              32,
              mapW - 32
            );
            const startX = targetX - dir * 85;
            const startY = 36 + Math.random() * 30;
            const fallTime = Math.max(0.22, 0.34 / sc.speedMult);
            this.projectiles.push({
              x: startX,
              y: startY,
              vx: (targetX - startX) / fallTime,
              vy: (GROUND_Y - 18 - startY) / fallTime,
              dir: -dir, // fx_sword_rain points bottom-left; flip when falling right
              rot: 0,
              noSpin: true,
              life: fallTime + 0.05,
              maxLife: fallTime + 0.05,
              scale: Math.min(1.65, 1.05 * sc.rangeMult),
              hitRadius: Math.round(38 * sc.rangeMult),
              groundImpact: true,
              sw,
              fxKey: "fx_sword_rain",
              skillVfx: true,
              particleStyle: "plum",
              dmg,
              hitIds: new Set()
            });
          }
        });
      }
    } else if (actId === "skill8") {
      // 이십사수 매화검법: 화면 전체를 가르는 화산파 궁극 연격!
      p.anim = "attack4";
      p.invulnT = Math.max(p.invulnT, 0.85);
      p.vx = p.dir * Math.round(240 * Math.min(1.4, sc.speedMult));
      const dmg = Math.round(this.getAttackPower() * sk.mult * sc.powerMult * swSkillMult);
      const mapW = MAPS[this.mapId].width || CANVAS_W;
      const waves = 5;
      this.addShake(0.55, 7.5);
      this.addFloater(p.x, p.y - 82, "이십사수 매화검법!", "#ffd452");
      for (let i = 0; i < waves; i++) {
        const delay = i * Math.max(0.08, 0.13 / sc.speedMult);
        this.delayedSkillEvents.push({
          t: delay,
          run: () => {
            const camLeft = this.camX;
            const cx = clamp(camLeft + 90 + (i / (waves - 1)) * (CANVAS_W - 180), 40, mapW - 40);
            const cy = GROUND_Y - 46 - (i % 2) * 26;
            this.afterimages.push({ x: p.x, y: p.y, dir: p.dir, tier: this.getCurrentStage().tier, life: 0.24, maxLife: 0.24 });
            this.fxList.push({
              fxKey: "fx_24_bloom",
              skillVfx: true,
              x: cx,
              y: cy,
              dir: i % 2 === 0 ? 1 : -1,
              rot: (i - 2) * 0.18,
              scale: Math.min(2.6, 1.75 * sc.rangeMult),
              life: 0.48,
              maxLife: 0.48,
              color: sw.color
            });
            SFX.playSwing("legend");
            this.spawnSwordParticles(cx, cy, "plum", 16, i % 2 === 0 ? 1 : -1, sw.color);
            this.spawnSwordParticles(cx, cy, "celestial", 12, i % 2 === 0 ? -1 : 1, sw.color);
            // 화면 전체 적 광역 참격
            this.performScreenCleave(dmg);
          }
        });
      }
    }

    if (this.cb.onHudDirty) this.cb.onHudDirty();
  }

  triggerContext() {
    if (this.mode !== "play" || !this.activeContext) return;
    const c = this.activeContext;
    if (c.type === "door") {
      this.requestWarp(c.targetMap, c.targetX);
    } else if (c.type === "portal") {
      if (c.modal) {
        this.cb.onOpenModal && this.cb.onOpenModal(c.modal);
      } else {
        this.requestWarp(c.targetMap, c.targetX);
      }
    } else if (c.type === "npc") {
      SFX.playClick();
      if (c.id === "elder") {
        this.state.elderTalked = true;
        this.cb.onOpenModal && this.cb.onOpenModal("elder");
      } else if (c.id === "smith") {
        this.cb.onOpenModal && this.cb.onOpenModal("smith");
      } else if (c.id === "merchant") {
        this.cb.onOpenModal && this.cb.onOpenModal("shop");
      } else if (c.id === "master") {
        this.cb.onOpenModal && this.cb.onOpenModal("dojo");
      }
    }
  }

  // ===== v6 문파 의뢰 (장문인 현종) =====
  questLogState() {
    if (!this.state.questLog) this.state.questLog = { accepted: [], done: [], counters: {} };
    const ql = this.state.questLog;
    if (!Array.isArray(ql.accepted)) ql.accepted = [];
    if (!Array.isArray(ql.done)) ql.done = [];
    if (!ql.counters) ql.counters = {};
    return ql;
  }

  bumpQuestCounter(key, n = 1) {
    const ql = this.questLogState();
    ql.counters[key] = (ql.counters[key] || 0) + n;
  }

  // 현재 진행 중인(아직 보상 수령 전) 의뢰의 순번. 모두 끝났으면 QUESTS.length
  currentQuestIndex() {
    const done = this.questLogState().done;
    let i = 0;
    while (i < QUESTS.length && done.includes(QUESTS[i].id)) i++;
    return i;
  }

  // "offer" 수락 가능 · "active" 진행 중 · "ready" 보고 가능(보상 수령) · "all_done"
  questStatus(idx = this.currentQuestIndex()) {
    if (idx >= QUESTS.length) return "all_done";
    const q = QUESTS[idx];
    const ql = this.questLogState();
    if (ql.done.includes(q.id)) return "done";
    if (!ql.accepted.includes(q.id)) return "offer";
    return this.questProgress(q).cur >= q.goal.need ? "ready" : "active";
  }

  questProgress(q) {
    const ql = this.questLogState();
    const g = q.goal;
    const accepted = ql.accepted.includes(q.id);
    let cur = 0;
    if (g.type === "kill") {
      cur = accepted ? (ql.counters["kill" + g.stage] || 0) : 0;
    } else if (g.type === "boss") {
      cur = accepted ? (ql.counters.boss3 || 0) : 0;
    } else if (g.type === "sword") {
      cur = this.getDiscoveredSwords().includes(g.swordId) ? 1 : 0;
    } else if (g.type === "elixir") {
      cur = accepted ? (ql.counters["elixir_" + g.elixirId] || 0) : 0;
    }
    return { cur: Math.min(cur, g.need), need: g.need };
  }

  // 장문인 머리 위 표시: "!" 새 의뢰 · "?" 보고/보상 · null 없음
  elderQuestMarker() {
    const st = this.questStatus();
    if (st === "offer") return "!";
    if (st === "ready") return "?";
    return null;
  }

  acceptQuest(questId) {
    const idx = this.currentQuestIndex();
    const q = QUESTS[idx];
    if (!q || q.id !== questId || this.questStatus(idx) !== "offer") return false;
    const ql = this.questLogState();
    ql.accepted.push(q.id);
    // 수락 시점부터 세는 목표(처치·복용)는 카운터를 초기화
    if (q.goal.type === "kill") ql.counters["kill" + q.goal.stage] = 0;
    if (q.goal.type === "boss") ql.counters.boss3 = 0;
    if (q.goal.type === "elixir") ql.counters["elixir_" + q.goal.elixirId] = 0;
    SFX.playChime(false);
    this.cb.onBanner && this.cb.onBanner("의뢰 수락!", q.title);
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  claimQuest(questId) {
    const idx = this.currentQuestIndex();
    const q = QUESTS[idx];
    if (!q || q.id !== questId || this.questStatus(idx) !== "ready") return false;
    const ql = this.questLogState();
    ql.done.push(q.id);
    const r = q.reward || {};
    const got = [];
    if (r.skillId && SKILLS[r.skillId]) {
      if (!this.state.unlockedSkills.includes(r.skillId)) {
        if (this.skillGateStatus(r.skillId).met) {
          this.state.unlockedSkills.push(r.skillId);
          got.push(SKILLS[r.skillId].name + " 무공 해금");
        } else {
          if (!Array.isArray(this.state.pendingSkills)) this.state.pendingSkills = [];
          if (!this.state.pendingSkills.includes(r.skillId)) this.state.pendingSkills.push(r.skillId);
          got.push(SKILLS[r.skillId].name + " 비급 전수 (" + this.skillGateStatus(r.skillId).text + ", 조건을 채우면 자동 습득)");
        }
      }
    }
    if (r.swordId) {
      const sw = SWORD_MAP[r.swordId];
      if (sw && !this.state.ownedSwords.includes(r.swordId) && !this.swordGateStatus(r.swordId).met) {
        if (!Array.isArray(this.state.pendingSwords)) this.state.pendingSwords = [];
        if (!this.state.pendingSwords.includes(r.swordId)) this.state.pendingSwords.push(r.swordId);
        this.markDiscovered(r.swordId);
        got.push(sw.name + " 보관 (" + this.swordGateStatus(r.swordId).text + ")");
      } else {
        this.grantSword(r.swordId, "의뢰 보상");
        if (sw) got.push(sw.name);
      }
    }
    if (r.silver) { this.state.silver += r.silver; got.push("은량 +" + r.silver); }
    if (r.hpSmall || r.hpPotions) { const n = r.hpSmall || r.hpPotions; this.state.hpSmall = (this.state.hpSmall || 0) + n; got.push("금창약 (소) +" + n); }
    if (r.hpMid) { this.state.hpMid = (this.state.hpMid || 0) + r.hpMid; got.push("금창약 (중) +" + r.hpMid); }
    if (r.hpLarge) { this.state.hpLarge = (this.state.hpLarge || 0) + r.hpLarge; got.push("금창약 (대) +" + r.hpLarge); }
    if (r.mpPotions) { this.state.mpPotions += r.mpPotions; got.push("청심환 +" + r.mpPotions); }
    for (const [k, v] of Object.entries(r.elixirShards || {})) {
      this.state.elixirShards[k] = (this.state.elixirShards[k] || 0) + v;
      got.push((ELIXIR_MAP[k]?.shardName || "영단 조각") + " +" + v);
    }
    for (const [k, v] of Object.entries(r.shards || {})) {
      this.state.shards[k] = (this.state.shards[k] || 0) + v;
      got.push((SHARD_MAP[k]?.name || "검조각") + " +" + v);
    }
    for (const [k, v] of Object.entries(r.skillPages || {})) {
      this.state.skillPages[k] = (this.state.skillPages[k] || 0) + v;
      got.push("비급 페이지 +" + v);
    }
    if (r.exp) { { const gotExp = this.gainExp(r.exp); got.push("경험치 +" + gotExp + (gotExp < r.exp ? " (경지 미돌파 -30%)" : "")); } }
    SFX.playChime(true);
    this.spawnSwordParticles(this.player.x, this.player.y - 40, "plum", 20, this.player.dir);
    this.cb.onBanner && this.cb.onBanner("의뢰 완료 · 보상 수령", q.title + " — " + got.join(" · "));
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  completeQuest(questId) {
    // 구버전 자동 완료 경로는 더 이상 보상을 주지 않는다(보상은 장문인에게 보고해야 수령).
    return;
  }

  tryBreakthrough() {
    return this.tryLevelUp(false);
  }

  // 경험치로 레벨 상승 (최대 레벨 100). 경지와 상관없이 오른다.
  tryLevelUp(silent = false) {
    let leveled = false;
    const from = this.state.level;
    while (this.state.level < MAX_LEVEL) {
      const needExp = expForNextLevel(this.state.level);
      if (this.state.exp < needExp) break;
      this.state.exp -= needExp;
      this.state.level++;
      leveled = true;
    }
    if (this.state.level >= MAX_LEVEL) {
      this.state.level = MAX_LEVEL;
      this.state.exp = 0;
    }
    if (leveled) {
      this.releasePendingRewards(false);
      this.state.hp = this.getMaxHp();
      this.state.mp = this.getMaxMp();
      if (!silent) {
        const realm = this.getRealm();
        const nextReq = realm < MAX_REALM ? realmReqLevel(realm + 1) : 0;
        let sub = "최대 체력·내공·공격력 상승";
        if (this.isXpPenalized()) sub = "경지 미돌파 · 경험치 -30% 적용 중";
        else if (nextReq && from < nextReq && this.state.level >= nextReq) sub = "경지 " + (realm + 1) + "단계 돌파 가능! 가방에서 영약으로 돌파";
        this.cb.onBanner && this.cb.onBanner("레벨 상승 · Lv." + this.state.level, sub);
        SFX.playChime(true);
      }
      this.saveGame();
    }
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return leveled;
  }

  gainExp(amount) {
    let amt = Math.max(0, Math.floor(Number(amount) || 0));
    if (amt > 0 && this.isXpPenalized()) amt = Math.max(1, Math.round(amt * 0.7));
    this.lastExpGain = amt;
    if (this.state.level >= MAX_LEVEL) return amt;
    this.state.exp += amt;
    this.tryLevelUp(false);
    return amt;
  }

  grantSword(swordId, sourceLabel = "획득") {
    const sw = SWORD_MAP[swordId];
    if (!sw) return false;
    if (this.state.ownedSwords.includes(swordId)) {
      const bonusSilver = 35 * Math.max(1, sw.tier || 1);
      const shardKey = sw.tier >= 3 ? "shard_flame" : sw.tier === 2 ? "shard_plum" : "shard_steel";
      const shardGain = sw.tier >= 3 ? 3 : 2;
      this.state.silver += bonusSilver;
      this.state.shards[shardKey] = (this.state.shards[shardKey] || 0) + shardGain;
      const sh = SHARD_MAP[shardKey];
      if (sourceLabel === "드롭") {
        // 이미 가진 검이 또 떨어지면 미지의 검으로 보관 (옵션은 숨긴 채 미리 뽑아 둠)
        this.addMysterySword(swordId);
        this.addFloater(this.player.x, this.player.y - 84, "미지의 검 획득! (화산 대장간에서 확인·비교 가능)", "#c9a6ff");
        this.addFloater(this.player.x, this.player.y - 104, "중복 검 환원: +" + bonusSilver + "은 · " + (sh ? sh.name : "검조각") + " +" + shardGain, "#ffd452");
        if (this.cb.onHudDirty) this.cb.onHudDirty();
        return false;
      }
      this.addFloater(this.player.x, this.player.y - 84, "중복 검 환원: +" + bonusSilver + "은 · " + (sh ? sh.name : "검조각") + " +" + shardGain, "#ffd452");
      return false;
    }
    this.state.ownedSwords.push(swordId);
    this.markDiscovered(swordId);
    const pct = this.rollNewSwordOption(swordId);
    SFX.playChime(true);
    this.addFloater(this.player.x, this.player.y - 84, sw.name + " 획득! " + this.optionText(pct), "#ffd452");
    if (sourceLabel === "드롭") {
      this.cb.onBanner && this.cb.onBanner("새 명검 획득!", sw.name + " (" + sw.rarity + ") " + this.optionText(pct) + " 도감 등록!");
    }
    return true;
  }

  buySword(swordId) {
    const sw = SWORD_MAP[swordId];
    if (!sw || !sw.shopSilver) return false;
    if (!this.state.ownedSwords.includes(swordId) && !this.swordGateStatus(swordId).met) return false;
    if (this.state.ownedSwords.includes(swordId)) {
      this.state.equippedSword = swordId;
      SFX.playClick();
      this.saveGame();
      if (this.cb.onHudDirty) this.cb.onHudDirty();
      return true;
    }
    if (this.state.silver < sw.shopSilver) return false;
    this.state.silver -= sw.shopSilver;
    this.state.ownedSwords.push(swordId);
    this.markDiscovered(swordId);
    const pct = this.rollNewSwordOption(swordId);
    this.state.equippedSword = swordId;
    SFX.playChime(true);
    this.addFloater(this.player.x, this.player.y - 68, sw.name + " 구매! " + this.optionText(pct), "#ffd452");
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  // ===== 미지의 검 =====
  getMysterySwords() {
    if (!Array.isArray(this.state.mysterySwords)) this.state.mysterySwords = [];
    return this.state.mysterySwords;
  }

  addMysterySword(swordId) {
    const list = this.getMysterySwords();
    this.state.mysterySeq = (Math.floor(Number(this.state.mysterySeq) || 0)) + 1;
    const m = { id: "m" + this.state.mysterySeq, swordId, rollPct: rollSwordOptionPct() };
    list.push(m);
    this.markDiscovered(swordId);
    return m;
  }

  mysteryCountFor(swordId) {
    return this.getMysterySwords().filter((m) => m.swordId === swordId).length;
  }

  // 화산 대장간에서는 같은 검을 가지고 있어도 바로 확인 가능 (확인 후 둘 중 하나를 고름)
  canConfirmMystery(mysteryId) {
    return !!this.getMysterySwords().find((x) => x.id === mysteryId);
  }

  ownsMysteryBase(mysteryId) {
    const m = this.getMysterySwords().find((x) => x.id === mysteryId);
    return !!m && this.state.ownedSwords.includes(m.swordId);
  }

  // 비교 화면용 정보: 기존 보유 검 옵션과 미지의 검 옵션
  getMysteryCompareInfo(mysteryId) {
    const m = this.getMysterySwords().find((x) => x.id === mysteryId);
    if (!m || !SWORD_MAP[m.swordId]) return null;
    return {
      mysteryId: m.id,
      swordId: m.swordId,
      owned: this.state.ownedSwords.includes(m.swordId),
      oldPct: this.getSwordRollPct(m.swordId),
      newPct: clampSwordRollPct(m.rollPct),
      sellPrice: swordSellPrice(SWORD_MAP[m.swordId])
    };
  }

  // 비교 후 선택: keepOld=true 기존 검 유지(새 검 판매), false 새 검 선택(기존 검 판매)
  resolveMysteryCompare(mysteryId, keepOld) {
    const list = this.getMysterySwords();
    const m = list.find((x) => x.id === mysteryId);
    if (!m) return false;
    if (!this.state.ownedSwords.includes(m.swordId)) return this.confirmMysterySword(mysteryId);
    const sw = SWORD_MAP[m.swordId];
    const price = swordSellPrice(sw);
    const newPct = clampSwordRollPct(m.rollPct);
    this.state.mysterySwords = list.filter((x) => x.id !== mysteryId);
    if (!this.state.swordRolls || typeof this.state.swordRolls !== "object") this.state.swordRolls = {};
    if (!keepOld) this.state.swordRolls[m.swordId] = newPct;
    this.state.silver += price;
    const pct = this.getSwordRollPct(m.swordId);
    const atk = swordWithRoll(sw, pct).atk;
    const msg = keepOld
      ? sw.name + " 유지! 공격력 " + atk + " " + swordRollLabel(pct) + " · 새 검 판매 +" + price + " 은량"
      : sw.name + " 교체! 공격력 " + atk + " " + swordRollLabel(pct) + " · 기존 검 판매 +" + price + " 은량";
    SFX.playChime(true);
    this.addFloater(this.player.x, this.player.y - 84, msg, "#ffd966", "icon_silver");
    this.cb.onBanner && this.cb.onBanner(keepOld ? "기존 검 유지" : "새 검 선택", msg);
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  confirmMysterySword(mysteryId) {
    const list = this.getMysterySwords();
    const m = list.find((x) => x.id === mysteryId);
    if (!m || this.state.ownedSwords.includes(m.swordId)) return false;
    const sw = SWORD_MAP[m.swordId];
    this.state.mysterySwords = list.filter((x) => x.id !== mysteryId);
    this.state.ownedSwords.push(m.swordId);
    if (!this.state.ownedSwords.includes(this.state.equippedSword)) this.state.equippedSword = m.swordId;
    this.markDiscovered(m.swordId);
    if (!this.state.swordRolls || typeof this.state.swordRolls !== "object") this.state.swordRolls = {};
    const pct = clampSwordRollPct(m.rollPct);
    this.state.swordRolls[m.swordId] = pct;
    const atk = swordWithRoll(sw, pct).atk;
    SFX.playChime(true);
    this.addFloater(this.player.x, this.player.y - 84, sw.name + " 확인! 공격력 " + atk + " " + swordRollLabel(pct), "#ffd452");
    this.cb.onBanner && this.cb.onBanner("미지의 검 확인!", sw.name + " (" + sw.rarity + ") · 공격력 " + atk + " " + swordRollLabel(pct));
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  // ===== 대장간 검 판매 · 다시 얻기 =====
  sellSword(swordId) {
    const sw = SWORD_MAP[swordId];
    if (!sw || !this.state.ownedSwords.includes(swordId)) return false;
    if (this.state.ownedSwords.length <= 1 && this.getMysterySwords().length === 0) {
      this.addFloater(this.player.x, this.player.y - 68, "1자루뿐이라 판매 불가", "#ff9a8a");
      return false;
    }
    const price = swordSellPrice(sw);
    this.state.ownedSwords = this.state.ownedSwords.filter((id) => id !== swordId);
    if (this.state.swordRolls) delete this.state.swordRolls[swordId]; // 다시 얻으면 옵션을 새로 뽑음
    this.markDiscovered(swordId); // 도감 기록은 유지
    this.state.silver += price;
    let switched = "";
    if (this.state.equippedSword === swordId) {
      let best = this.state.ownedSwords[0];
      for (const id of this.state.ownedSwords) {
        const a = this.getRolledSword(id), b = this.getRolledSword(best);
        if (a && b && a.atk > b.atk) best = id;
      }
      this.state.equippedSword = best || null;
      const nb = SWORD_MAP[best];
      switched = nb ? " · " + nb.name + " 장착" : "";
    }
    SFX.playChime(true);
    this.addFloater(this.player.x, this.player.y - 68, sw.name + " 판매! +" + price + " 은량" + switched, "#ffd966", "icon_silver");
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  // 팔았거나 잃어버린, 되풀이해 얻을 곳이 없는 검(기본 지급·의뢰 보상·도감 보상)을 대장간에서 다시 얻는다.
  canReacquireAtForge(swordId) {
    const sw = SWORD_MAP[swordId];
    if (!sw) return false;
    if (this.state.ownedSwords.includes(swordId)) return false;
    if (!this.getDiscoveredSwords().includes(swordId)) return false;
    return sw.obtain === "default" || sw.obtain === "quest" || sw.obtain === "codex";
  }

  reacquirePrice(swordId) {
    return swordSellPrice(SWORD_MAP[swordId]) * 2;
  }

  reacquireSword(swordId) {
    if (!this.canReacquireAtForge(swordId)) return false;
    const sw = SWORD_MAP[swordId];
    const price = this.reacquirePrice(swordId);
    if (this.state.silver < price) return false;
    this.state.silver -= price;
    this.state.ownedSwords.push(swordId);
    const pct = this.rollNewSwordOption(swordId);
    SFX.playChime(true);
    this.addFloater(this.player.x, this.player.y - 68, sw.name + " 다시 얻기! " + this.optionText(pct), "#ffd452");
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  getMaterialCount(mid) {
    return (this.state.materials && this.state.materials[mid]) || 0;
  }

  hasCraftMaterials(sw) {
    for (const [mid, need] of Object.entries((sw && sw.materials) || {})) {
      if (this.getMaterialCount(mid) < need) return false;
    }
    return true;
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
    if (sw.obtain !== "craft") return false;
    if (!this.swordGateStatus(swordId).met) return false;
    const haveShards = sw.shardId ? (this.state.shards[sw.shardId] || 0) : 0;
    if (haveShards < sw.shards || this.state.silver < sw.silver) return false;
    if (!this.hasCraftMaterials(sw)) return false;
    if (sw.shardId) this.state.shards[sw.shardId] = haveShards - sw.shards;
    for (const [mid, need] of Object.entries(sw.materials || {})) {
      this.state.materials[mid] = Math.max(0, (this.state.materials[mid] || 0) - need);
    }
    this.state.silver -= sw.silver;
    this.state.ownedSwords.push(swordId);
    this.markDiscovered(swordId);
    const pct = this.rollNewSwordOption(swordId);
    this.state.equippedSword = swordId;
    SFX.playChime(true);
    this.addFloater(this.player.x, this.player.y - 68, sw.name + " 제작! " + this.optionText(pct), "#ffd452");
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  buyPotion(itemId) {
    const item = POTION_ITEMS.find((i) => i.id === itemId);
    if (!item) return false;
    if (!this.potionGateStatus(itemId).met) return false;
    if (this.state.silver < item.costSilver) return false;
    this.state.silver -= item.costSilver;
    if (itemId === "hp_small") this.state.hpSmall = (this.state.hpSmall || 0) + 1;
    else if (itemId === "hp_mid") this.state.hpMid = (this.state.hpMid || 0) + 1;
    else if (itemId === "hp_large") this.state.hpLarge = (this.state.hpLarge || 0) + 1;
    else if (itemId === "mp_potion") this.state.mpPotions = (this.state.mpPotions || 0) + 1;
    SFX.playChime(false);
    this.saveGame();
    if (this.cb.onHudDirty) this.cb.onHudDirty();
    return true;
  }

  craftAndUseElixir(elixirId) {
    // 예전 이름 유지: 이제는 조합해서 영약으로 보관한다 (복용은 useElixir)
    return this.craftElixir(elixirId);
  }

  // v13: 무공 이펙트 원본 픽셀랩 모양은 유지하고, 장착 검의 이펙트 색을 기본 색으로 입힌다.
  // 휘도(L)를 보존해 어두운 외곽선·중간톤·밝은 하이라이트의 도트 대비를 살린다. 결과는 캐시.
  getSwordTintedVfx(fxKey, hexColor) {
    const img = IMG[fxKey];
    if (!img) return null;
    const hex = (hexColor || "#ff77a3").toLowerCase();
    const key = fxKey + "|" + hex;
    const cached = this.swordTintCache.get(key);
    if (cached) return cached;
    const w = img.naturalWidth || img.width || 64;
    const h = img.naturalHeight || img.height || 64;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const cx = c.getContext("2d", { willReadFrequently: true });
    cx.imageSmoothingEnabled = false;
    cx.drawImage(img, 0, 0);
    let tr = 255, tg = 119, tb = 163;
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (m) {
      const v = parseInt(m[1], 16);
      tr = (v >> 16) & 255; tg = (v >> 8) & 255; tb = v & 255;
    }
    const id = cx.getImageData(0, 0, w, h);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const L = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      let r, g, b;
      if (L < 0.18) {
        // 어두운 외곽선: 검 색을 아주 어둡게 깔아 윤곽을 또렷하게
        const k = 0.25 * (0.55 + 0.45 * (L / 0.18));
        r = tr * k; g = tg * k; b = tb * k;
      } else if (L <= 0.72) {
        // 중간톤: 검 색으로 선명하게, 명암 단계는 그대로
        const t = (L - 0.18) / (0.72 - 0.18);
        const k = 0.58 + 0.52 * t;
        r = tr * k; g = tg * k; b = tb * k;
      } else {
        // 하이라이트: 검 색이 살짝 섞인 흰빛으로 부드럽게 밝아지는 발광 중심
        const t = (L - 0.72) / 0.28;
        const wmix = 0.45 + 0.5 * t;
        r = tr * 1.1 * (1 - wmix) + 255 * wmix;
        g = tg * 1.1 * (1 - wmix) + 255 * wmix;
        b = tb * 1.1 * (1 - wmix) + 255 * wmix;
      }
      d[i] = Math.max(0, Math.min(255, Math.round(r)));
      d[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
      d[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
    }
    cx.putImageData(id, 0, 0);
    this.swordTintCache.set(key, c);
    return c;
  }

  getActiveSwordColor() {
    const sw = SWORD_MAP[this.state.equippedSword] || SWORDS[0];
    return (sw && sw.color) || "#ff77a3";
  }

  // v13 삼연참: 연속 3연격마다 매화 꽃잎 3장 이펙트가 앞으로 튀어나감
  spawnSamyeonFx(px, py, dir, sw, sc, swing) {
    this.fxList.push({
      fxKey: "fx_samyeon",
      skillVfx: true,
      x: px + dir * (40 + swing * 8),
      y: py - 34 + (swing === 1 ? -4 : swing === 2 ? 4 : 0),
      dir,
      rot: swing === 1 ? 0.18 : swing === 2 ? -0.18 : 0,
      noSpin: true,
      scale: Math.min(1.9, (1.15 + swing * 0.08) * sc.rangeMult),
      life: 0.26,
      maxLife: 0.26,
      color: sw.color
    });
    this.spawnSwordParticles(px + dir * 40, py - 34, sw.element || sw.particle, 7, dir, sw.color);
  }

  spawnSlashFx(x, y, dir, sw, scale = 1.0, rotOffset = 0) {
    const elem = (sw && sw.element) || (sw && sw.particle) || "wind";
    const col = (sw && sw.color) || "#f4ead5";
    this.fxList.push({
      fxKey: "fx_wind", // 모든 검 기본 참격 형태 통일(초승달 호), 검별 색상 틴트 적용
      isUnifiedSlash: true,
      tintColor: col,
      element: elem,
      x, y, dir,
      rot: rotOffset,
      scale,
      life: 0.24,
      maxLife: 0.24,
      color: col
    });
    this.spawnSwordParticles(x, y, elem, 11, dir, col);
  }

  spawnSwordParticles(x, y, style, count, dir = 1, baseColor = null) {
    const mapLegacy = { thunder: "electric", steel: "celestial", legend: "plum" };
    const elem = mapLegacy[style] || style || "wind";
    const palettes = {
      electric:  [baseColor || "#5ce1ff", "#c97aff", "#ffffff"],
      flame:     [baseColor || "#ff621f", "#ffb72b", "#fff099"],
      wind:      [baseColor || "#d6f5ff", "#ffffff", "#a8e6e0"],
      ice:       [baseColor || "#8eeeff", "#d4faff", "#ffffff"],
      poison:    [baseColor || "#5cff72", "#a6ff4d", "#1fa845"],
      plum:      [baseColor || "#ff77a3", "#ffc2d8", "#ffd452"],
      dark:      [baseColor || "#ff365c", "#a442ff", "#381448"],
      celestial: [baseColor || "#a8e6ff", "#ffffff", "#ffe8a6"]
    };
    const pal = palettes[elem] || palettes.wind;
    for (let i = 0; i < count; i++) {
      const ang = (Math.random() - 0.5) * 1.85 + (dir < 0 ? Math.PI : 0);
      const spd = elem === "electric" ? 55 + Math.random() * 120
                : elem === "wind" ? 65 + Math.random() * 115
                : elem === "poison" ? 18 + Math.random() * 48
                : 34 + Math.random() * 92;
      const vyBase = elem === "flame" ? -38
                   : elem === "poison" ? -34
                   : elem === "dark" ? -24
                   : elem === "ice" ? -8
                   : -12;
      const grav = elem === "flame" ? -38
                 : elem === "poison" ? -22
                 : elem === "dark" ? -14
                 : elem === "plum" ? 26
                 : elem === "wind" ? 6
                 : elem === "electric" ? 10
                 : 48;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 18,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + vyBase,
        life: (elem === "electric" ? 0.16 : 0.28) + Math.random() * 0.26,
        maxLife: 0.54,
        color: pal[i % pal.length],
        sz: elem === "plum" || elem === "ice" ? 3 : 2,
        shape: elem,
        gravity: grav
      });
    }
  }

  // ===== 네임드 공격 이펙트 (리틀 네임드 · 스테이지 보스) =====
  namedFxPalette(e) {
    if (e.isBoss) return { edge: "#ff3b2f", mid: "#ff8a2a", core: "#fff1b0", spark: ["#ffd45a", "#ff6a3a", "#fff6d0"] };
    if (e.sprite === "ronin") return { edge: "#a8326e", mid: "#e8457a", core: "#ffd6e6", spark: ["#ff7aa8", "#c850c0", "#ffe0ee"] };
    if (e.sprite === "wolf") return { edge: "#c0395a", mid: "#e8e8f4", core: "#ffffff", spark: ["#ffffff", "#d8dcf0", "#ff8aa0"] };
    return { edge: "#c8243a", mid: "#ff7a3a", core: "#ffe08a", spark: ["#ffd45a", "#ff5a4a", "#fff1c0"] };
  }

  spawnNamedStrikeFx(e) {
    if (!this.namedFx) this.namedFx = [];
    const boss = !!e.isBoss;
    const dir = e.dir >= 0 ? 1 : -1;
    const pal = this.namedFxPalette(e);
    const cx = e.x + dir * (boss ? 40 : 22);
    const cy = e.y - (boss ? 40 : 30);
    const life = boss ? 0.26 : 0.2;
    this.namedFx.push({ kind: boss ? "boss" : "little", x: cx, y: cy, dir, life, maxLife: life, pal });

    // 공격 방향으로 튀는 날카로운 픽셀 불꽃
    const n = boss ? 12 : 6 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const ang = (Math.random() - 0.5) * 1.1;
      const spd = (boss ? 110 : 85) + Math.random() * (boss ? 120 : 90);
      this.particles.push({
        x: cx + dir * (boss ? 18 : 10) + (Math.random() - 0.5) * 8,
        y: cy + (Math.random() - 0.5) * (boss ? 30 : 20),
        vx: dir * Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 10,
        life: 0.18 + Math.random() * 0.14, maxLife: 0.32,
        color: pal.spark[i % pal.spark.length],
        sz: Math.random() < 0.35 ? 2 : 1,
        gravity: 60
      });
    }

    if (boss) {
      // 바닥 흙먼지 + 불티
      for (let i = 0; i < 9; i++) {
        const dust = i < 6;
        this.particles.push({
          x: e.x + dir * (26 + Math.random() * 30),
          y: e.y - 2 - Math.random() * 3,
          vx: dir * (20 + Math.random() * 70) * (dust ? 1 : 1.3) + (Math.random() - 0.5) * 20,
          vy: dust ? -18 - Math.random() * 26 : -40 - Math.random() * 50,
          life: dust ? 0.3 + Math.random() * 0.2 : 0.18 + Math.random() * 0.12,
          maxLife: 0.5,
          color: dust ? (Math.random() < 0.5 ? "#b89a78" : "#8c7258") : pal.spark[i % pal.spark.length],
          sz: dust ? 2 + (Math.random() < 0.4 ? 1 : 0) : 1,
          gravity: dust ? 70 : 90
        });
      }
      this.addShake(0.1, 2.5); // 은은한 화면 흔들림(약 2~3px)
    }
  }

  drawNamedFx(ctx, camX) {
    if (!this.namedFx || !this.namedFx.length) return;
    for (const fx of this.namedFx) {
      if (fx.kind === "jn_frost" || fx.kind === "jn_cleave" || fx.kind === "jn_ice") {
        this.drawJongnamFx(ctx, camX, fx);
        continue;
      }
      const t = clamp(1 - fx.life / fx.maxLife, 0, 1);
      const alpha = t < 0.2 ? 1 : clamp(1 - (t - 0.2) / 0.8, 0, 1);
      const boss = fx.kind === "boss";
      const R = boss ? 40 : 25;
      const sweep = -0.55 + t * 0.3;
      const claws = boss ? [-1, 0, 1] : [0];
      ctx.save();
      ctx.translate(Math.round(fx.x - camX), Math.round(fx.y));
      if (fx.dir < 0) ctx.scale(-1, 1);
      for (const c of claws) {
        const rr = R - Math.abs(c) * (boss ? 4 : 0);
        const oy = c * (boss ? 11 : 0);
        const ox = -Math.abs(c) * (boss ? 7 : 0);
        const a0 = sweep - 0.95 + Math.abs(c) * 0.12;
        const a1 = sweep + 0.95 - Math.abs(c) * 0.12;
        const steps = Math.round(rr * 1.4);
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const a = a0 + (a1 - a0) * u;
          const taper = Math.sin(u * Math.PI);
          const thick = Math.max(1, Math.round((boss ? 5 : 3.5) * taper * (1 - t * 0.45)));
          const ca = Math.cos(a), sa = Math.sin(a);
          for (let k = 0; k < thick; k++) {
            const rad = rr - k;
            const px = Math.round(ox + ca * rad);
            const py = Math.round(oy + sa * rad);
            let col;
            if (k === 0) col = fx.pal.edge;
            else if (k >= thick - 1 || taper > 0.82) col = fx.pal.core;
            else col = fx.pal.mid;
            ctx.globalAlpha = alpha * (k === 0 ? 0.85 : 1);
            ctx.fillStyle = col;
            ctx.fillRect(px, py, 1, 1);
          }
        }
      }
      ctx.restore();
    }
  }

  drawNamedTelegraph(ctx, e, sx) {
    // 공격 준비(타격 전) 동안만 표시
    if (e.state !== "attack" || e.hitDone) return;
    if (!(e.isBoss || e.littleNamed)) return;
    const boss = !!e.isBoss;
    const total = boss ? 0.62 : 0.48;
    const prog = clamp(1 - (e.stateT - 0.28) / (total - 0.28), 0, 1);
    const blink = Math.floor(this.time * 24) % 2 === 0;
    ctx.save();
    if (boss) {
      // 금빛·붉은 고리 + 머리 위 번쩍임
      const rx = 40, ry = 9;
      for (let a = 0; a < 56; a++) {
        const th = (a / 56) * Math.PI * 2;
        const px = Math.round(sx + Math.cos(th) * rx * (0.7 + 0.3 * prog));
        const py = Math.round(e.y + Math.sin(th) * ry * (0.7 + 0.3 * prog));
        ctx.fillStyle = a % 4 < 2 ? "#ffd45a" : "#ff4a3a";
        ctx.globalAlpha = 0.55 + 0.45 * prog;
        ctx.fillRect(px, py, 1, 1);
      }
      const hx = Math.round(sx + e.dir * 10), hy = Math.round(e.y - 78);
      const L = 2 + Math.round(prog * 4);
      ctx.globalAlpha = blink || prog > 0.6 ? 1 : 0.7;
      ctx.fillStyle = "#fff4c0";
      ctx.fillRect(hx, hy - L, 1, L * 2 + 1);
      ctx.fillRect(hx - L, hy, L * 2 + 1, 1);
      ctx.fillStyle = "#ff5a3a";
      ctx.fillRect(hx - 1, hy - 1, 1, 1); ctx.fillRect(hx + 1, hy - 1, 1, 1);
      ctx.fillRect(hx - 1, hy + 1, 1, 1); ctx.fillRect(hx + 1, hy + 1, 1, 1);
    } else {
      // 호박빛·붉은빛 짧은 번쩍임 (공격 방향 앞쪽)
      const hx = Math.round(sx + e.dir * 16), hy = Math.round(e.y - 50);
      const L = 1 + Math.round(prog * 3);
      ctx.globalAlpha = blink ? 1 : 0.75;
      ctx.fillStyle = "#fff1b8";
      ctx.fillRect(hx, hy - L, 1, L * 2 + 1);
      ctx.fillRect(hx - L, hy, L * 2 + 1, 1);
      ctx.fillStyle = prog > 0.5 ? "#ff4a4a" : "#ffb43a";
      ctx.fillRect(hx - L - 1, hy, 1, 1); ctx.fillRect(hx + L + 1, hy, 1, 1);
      ctx.fillRect(hx, hy - L - 1, 1, 1); ctx.fillRect(hx, hy + L + 1, 1, 1);
    }
    ctx.restore();
  }

  drawJongnamTelegraph(ctx, e, sx) {
    if (e.state !== "attack" || e.hitDone) return;
    if (!(e.isBoss || e.littleNamed)) return;
    const blink = Math.floor(this.time * 22) % 2 === 0;
    ctx.save();
    if (e.jongnamLord) {
      const type = e.attackType || 1;
      const total = e.windup || 0.46;
      const prog = clamp(1 - (e.stateT - (e.activeDur || 0.42)) / total, 0, 1);
      if (type === 1) {
        // 설화 횡참: 검끝의 차가운 청은빛 번쩍임
        const hx = Math.round(sx + e.dir * 40), hy = Math.round(e.y - 48);
        const L = 2 + Math.round(prog * 6);
        ctx.globalAlpha = blink || prog > 0.6 ? 1 : 0.75;
        ctx.fillStyle = "#f2fdff";
        ctx.fillRect(hx, hy - L, 1, L * 2 + 1);
        ctx.fillRect(hx - L, hy, L * 2 + 1, 1);
        ctx.fillStyle = "#8fe0ff";
        const d = Math.max(2, Math.round(L * 0.6));
        ctx.fillRect(hx - d, hy - d, 1, 1); ctx.fillRect(hx + d, hy - d, 1, 1);
        ctx.fillRect(hx - d, hy + d, 1, 1); ctx.fillRect(hx + d, hy + d, 1, 1);
        // 앞쪽 바닥 가로 예고선
        ctx.globalAlpha = 0.35 + 0.4 * prog;
        ctx.fillStyle = "#bfeeff";
        for (let i = 0; i < 14; i++) ctx.fillRect(Math.round(sx + e.dir * (46 + i * 8)), e.y + 1, 4, 1);
      } else {
        // 운뢰 낙검: 짙은 남보라·흰빛 세로 기운 기둥 + 바닥 경고 고리
        const tx = Math.round(sx + ((e.targetX ?? e.x) - e.x));
        const top = Math.round(e.y - 150);
        ctx.globalAlpha = 0.22 + 0.3 * prog;
        ctx.fillStyle = "#5a5cc8";
        ctx.fillRect(tx - 9, top, 18, 150);
        ctx.globalAlpha = 0.35 + 0.4 * prog;
        ctx.fillStyle = "#a9a6ff";
        ctx.fillRect(tx - 4, top, 8, 150);
        ctx.globalAlpha = 0.6 + 0.4 * prog;
        ctx.fillStyle = "#f4f2ff";
        ctx.fillRect(tx - 1, top, 2, 150);
        const rx = 10 + Math.round(prog * 22), ry = Math.max(3, Math.round(rx * 0.24));
        for (let a = 0; a < 48; a++) {
          const th = (a / 48) * Math.PI * 2;
          const px = Math.round(tx + Math.cos(th) * rx);
          const py = Math.round(e.y + 2 + Math.sin(th) * ry);
          ctx.fillStyle = a % 4 < 2 ? "#c9c6ff" : "#ffffff";
          ctx.globalAlpha = blink ? 0.95 : 0.6;
          ctx.fillRect(px, py, 1, 1);
        }
      }
    } else {
      // 종남파 정예·장로: 얼음빛 짧은 번쩍임
      const prog = clamp(1 - (e.stateT - 0.28) / 0.2, 0, 1);
      const hx = Math.round(sx + e.dir * 18), hy = Math.round(e.y - 52);
      const L = 1 + Math.round(prog * 3);
      ctx.globalAlpha = blink ? 1 : 0.75;
      ctx.fillStyle = "#f2fdff";
      ctx.fillRect(hx, hy - L, 1, L * 2 + 1);
      ctx.fillRect(hx - L, hy, L * 2 + 1, 1);
      ctx.fillStyle = "#7fd4ff";
      ctx.fillRect(hx - L - 1, hy, 1, 1); ctx.fillRect(hx + L + 1, hy, 1, 1);
      ctx.fillRect(hx, hy - L - 1, 1, 1); ctx.fillRect(hx, hy + L + 1, 1, 1);
    }
    ctx.restore();
  }

  drawJongnamFx(ctx, camX, fx) {
    const t = clamp(1 - fx.life / fx.maxLife, 0, 1);
    const alpha = t < 0.15 ? 1 : clamp(1 - (t - 0.15) / 0.85, 0, 1);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (fx.kind === "jn_frost") {
      // 설화 횡참: 앞으로 뻗어 나가는 넓은 가로 얼음빛·은백색 초승달 검기
      const dir = fx.dir;
      const travel = Math.round(t * 120);
      const cx = Math.round(fx.x - camX + dir * travel);
      const cy = Math.round(fx.y);
      const R = 40 + Math.round(t * 12);
      ctx.translate(cx, cy);
      if (dir < 0) ctx.scale(-1, 1);
      const ox = -Math.round(R * 0.45);
      // 초승달 안쪽의 옅은 서리 기운
      ctx.globalAlpha = alpha * 0.22;
      ctx.fillStyle = "#bfeaff";
      for (let yy = -R + 6; yy < R - 6; yy += 2) {
        const hw = Math.round(Math.sqrt(Math.max(0, R * R - yy * yy)) * 0.55);
        ctx.fillRect(ox - hw + Math.round(R * 0.2), yy, hw, 2);
      }
      const bands = [
        { r: R, thick: 11, cols: ["#3f86c8", "#8fd4f6", "#d8f5ff", "#ffffff"] },
        { r: R - 15, thick: 6, cols: ["#5aa0d8", "#b4e8ff", "#e8faff", "#ffffff"] }
      ];
      for (const b of bands) {
        const a0 = -1.2, a1 = 1.2;
        const steps = Math.round(b.r * 2.2);
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const a = a0 + (a1 - a0) * u;
          const taper = Math.pow(Math.sin(u * Math.PI), 0.6);
          const thick = Math.max(1, Math.round(b.thick * taper * (1 - t * 0.35)));
          const ca = Math.cos(a), sa = Math.sin(a);
          for (let k = 0; k < thick; k++) {
            const rad = b.r - k;
            const px = Math.round(ox + ca * rad);
            const py = Math.round(sa * rad);
            let col;
            if (k === 0) col = b.cols[0];
            else if (k >= thick - 2 || taper > 0.9) col = b.cols[3];
            else if (k >= thick - 4) col = b.cols[2];
            else col = b.cols[1];
            ctx.globalAlpha = alpha * (k === 0 ? 0.9 : 1);
            ctx.fillRect(px, py, 2, 2);
          }
        }
      }
      // 뒤로 끌리는 바람 결 + 서리 불꽃
      for (let i = 0; i < 7; i++) {
        const yy = -30 + i * 10;
        const len = 18 + ((i * 7) % 16);
        const sx0 = ox - 10 - len - Math.round(t * 26) - (i % 2) * 8;
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = i % 2 ? "#dff6ff" : "#9fdcff";
        ctx.fillRect(sx0, yy, len, i % 3 === 0 ? 2 : 1);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sx0 - 5, yy + 3, 2, 2);
      }
    } else if (fx.kind === "jn_cleave") {
      // 운뢰 낙검: 위에서 내리꽂히는 남보라·은빛 번개 구름 기둥 + 바닥 원형 충격파
      const cx = Math.round(fx.x - camX);
      const gy = Math.round(fx.y);
      const top = gy - 190;
      const fade = alpha;
      const wOut = Math.round(34 * (1 - t * 0.45));
      // 바깥 남보라 기운
      ctx.globalAlpha = fade * 0.45;
      ctx.fillStyle = "#3a3aa0";
      ctx.fillRect(cx - Math.round(wOut / 2) - 4, top, wOut + 8, 190);
      ctx.globalAlpha = fade * 0.7;
      ctx.fillStyle = "#5a58c8";
      ctx.fillRect(cx - Math.round(wOut / 2), top, wOut, 190);
      ctx.globalAlpha = fade * 0.9;
      ctx.fillStyle = "#a9a6ff";
      ctx.fillRect(cx - Math.round(wOut / 4), top, Math.max(3, Math.round(wOut / 2)), 190);
      ctx.globalAlpha = fade;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx - 2, top, 4, 190);
      // 번개 가지 (지그재그) 양쪽
      for (const side of [-1, 1]) {
        let zx = cx;
        for (let y = top + (side > 0 ? 8 : 0); y < gy - 4; y += 7) {
          const k = ((y / 7) | 0);
          zx = cx + side * (6 + (k % 3) * 5);
          ctx.globalAlpha = fade * 0.95;
          ctx.fillStyle = k % 2 ? "#e4e2ff" : "#ffffff";
          ctx.fillRect(zx, y, 2, 5);
          ctx.fillRect(zx + (side > 0 ? 2 : -7), y + 3, 7, 2);
        }
      }
      // 구름 덩어리
      for (let i = 0; i < 6; i++) {
        const yy = top + 14 + i * 28;
        const ww = 12 + ((i * 5) % 10);
        ctx.globalAlpha = fade * 0.75;
        ctx.fillStyle = i % 2 ? "#cfd6ff" : "#eef0ff";
        ctx.fillRect(cx - Math.round(wOut / 2) - ww, yy, ww, 4);
        ctx.fillRect(cx - Math.round(wOut / 2) - ww + 3, yy - 3, ww - 6, 3);
        ctx.fillRect(cx + Math.round(wOut / 2), yy + 12, ww, 4);
        ctx.fillRect(cx + Math.round(wOut / 2) + 3, yy + 9, ww - 6, 3);
      }
      // 바닥 원형 충격파
      const rx = 14 + Math.round(t * 70);
      for (let ring = 0; ring < 2; ring++) {
        const rr = rx - ring * 9;
        if (rr <= 2) continue;
        const rry = Math.max(3, Math.round(rr * 0.26));
        for (let a = 0; a < 96; a++) {
          const th = (a / 96) * Math.PI * 2;
          const px = Math.round(cx + Math.cos(th) * rr);
          const py = Math.round(gy + 2 + Math.sin(th) * rry);
          ctx.fillStyle = ring === 0 ? (a % 3 === 0 ? "#ffffff" : "#b9c8ff") : "#8f8fe0";
          ctx.globalAlpha = fade * (ring === 0 ? 1 : 0.75);
          ctx.fillRect(px, py, ring === 0 ? 2 : 1, ring === 0 ? 2 : 1);
        }
      }
      // 바닥 갈라짐
      ctx.globalAlpha = fade * 0.85;
      ctx.fillStyle = "#4c5468";
      for (let i = 0; i < 6; i++) {
        const d = (i - 3) * 10;
        ctx.fillRect(cx + d, gy + 3 + (i % 2) * 2, 6, 1);
        ctx.fillRect(cx + d + 3, gy + 4 + (i % 2) * 2, 4, 1);
      }
    } else if (fx.kind === "jn_ice") {
      // 종남파 정예·장로 얼음빛 베기
      const dir = fx.dir;
      ctx.translate(Math.round(fx.x - camX), Math.round(fx.y));
      if (dir < 0) ctx.scale(-1, 1);
      const R = fx.big ? 32 : 26;
      const sweep = -0.55 + t * 0.3;
      const a0 = sweep - 0.95, a1 = sweep + 0.95;
      const steps = Math.round(R * 1.5);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const a = a0 + (a1 - a0) * u;
        const taper = Math.sin(u * Math.PI);
        const thick = Math.max(1, Math.round((fx.big ? 5 : 3.5) * taper * (1 - t * 0.45)));
        for (let k = 0; k < thick; k++) {
          const rad = R - k;
          const px = Math.round(Math.cos(a) * rad);
          const py = Math.round(Math.sin(a) * rad);
          ctx.fillStyle = k === 0 ? "#5aa8e0" : (k >= thick - 1 || taper > 0.82) ? "#f4fdff" : "#a9e4ff";
          ctx.globalAlpha = alpha * (k === 0 ? 0.85 : 1);
          ctx.fillRect(px, py, 1, 1);
        }
      }
    }
    ctx.restore();
  }

  addFloater(x, y, text, color = "#fff4d6", icon = null) {
    this.floaters.push({ x, y, vy: -32, text, color, icon, life: 0.95, maxLife: 0.95 });
  }

  addShake(dur, mag) {
    this.shakeT = Math.max(this.shakeT, dur);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  step(rawDt) {
    if ((this.autoPotionCd || 0) > 0) this.autoPotionCd = Math.max(0, this.autoPotionCd - rawDt);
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

    this.tryAutoPotion();
    const dt = this.slowMo > 0 ? rawDt * 0.35 : rawDt;
    if (this.slowMo > 0) this.slowMo = Math.max(0, this.slowMo - rawDt);
    this.time += dt;
    if (this.shakeT > 0) this.shakeT = Math.max(0, this.shakeT - rawDt);
    if (this.recallToastT > 0) this.recallToastT = Math.max(0, this.recallToastT - rawDt);
    if (this.recallT > 0 && this.mapId !== "village") {
      this.recallT = Math.max(0, this.recallT - rawDt);
      if (this.recallT <= 0) {
        for (const e of this.enemies) { e.state = "patrol"; e.vx = 0; }
        this.showRecallToast("본관 마을로 복귀합니다!", 1.4);
        this.requestWarp("village", 215);
      }
    }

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
    const sw = this.getEquippedSword();

    const baseMpRegen = this.mapId === "interior_dojo" ? 24 : map.safeZone ? 10 : 3.2;
    const mpRegen = baseMpRegen + ((sw.passives && sw.passives.mpRegen) || 0);
    this.state.mp = Math.min(this.getMaxMp(), this.state.mp + mpRegen * dt);
    if (map.safeZone && this.state.hp < this.getMaxHp()) {
      this.state.hp = Math.min(this.getMaxHp(), this.state.hp + 14 * dt);
    }

    for (const k of Object.keys(p.cds)) {
      if (p.cds[k] > 0) p.cds[k] = Math.max(0, p.cds[k] - dt);
    }
    if (p.invulnT > 0) p.invulnT = Math.max(0, p.invulnT - dt);
    if (p.flashT > 0) p.flashT = Math.max(0, p.flashT - dt);
    if (p.violetAuraT > 0) {
      p.violetAuraT = Math.max(0, p.violetAuraT - dt);
      if (Math.random() < 0.45) {
        this.spawnSwordParticles(p.x + (Math.random() - 0.5) * 24, p.y - 12 - Math.random() * 38, "dark", 1, p.dir, "#c97aff");
      }
    }
    for (let i = this.delayedSkillEvents.length - 1; i >= 0; i--) {
      const ev = this.delayedSkillEvents[i];
      ev.t -= dt;
      if (ev.t <= 0) {
        this.delayedSkillEvents.splice(i, 1);
        ev.run();
      }
    }
    if (p.comboResetT > 0) {
      p.comboResetT -= dt;
      if (p.comboResetT <= 0) p.comboStep = 0;
    }

    const sc = this.getSkillScale();
    const swSkillMult = 1 + ((sw.passives && sw.passives.skillPowerBonus) || 0);
    if (p.queuedSkill2 > 0) {
      p.queuedSkill2T -= dt;
      if (p.queuedSkill2T <= 0) {
        p.queuedSkill2--;
        p.queuedSkill2T = Math.max(0.055, 0.11 / sc.speedMult);
        p.skill2Swing = (p.skill2Swing || 0) + 1;
        p.anim = p.skill2Swing === 1 ? "attack3" : "attack2";
        p.frame = 0;
        p.animT = 0;
        const minAtkT = Math.max(0.18, 0.3 / sc.speedMult);
        if (p.attackT < minAtkT) p.attackT = minAtkT;
        p.vx = p.dir * Math.round(145 * Math.min(1.5, sc.speedMult));
        SFX.playSwing(sw.sfx);
        this.spawnSamyeonFx(p.x, p.y, p.dir, sw, sc, p.skill2Swing);
        this.performMeleeHit(Math.round((sw.range + 18) * sc.rangeMult), Math.round(this.getAttackPower() * SKILLS.skill2.mult * sc.powerMult * swSkillMult), true);
      }
    }

    if (p.dashT > 0) {
      p.dashT -= dt;
      if (Math.random() < 0.65) {
        this.afterimages.push({ x: p.x, y: p.y, dir: p.dir, tier: this.getCurrentStage().tier, life: 0.18, maxLife: 0.18 });
      }
    } else if (p.attackT > 0) {
      p.attackT -= dt;
      p.vx *= Math.pow(0.04, dt);
      const hitThresh = p.attackKind === "attack" ? 0.22 : Math.max(0.10, 0.22 / sc.speedMult);
      if (!p.attackHitDone && p.attackT < hitThresh) {
        p.attackHitDone = true;
        if (p.attackKind === "attack") {
          const mult = p.comboStep === 3 ? 1.3 : 1.0;
          this.performMeleeHit(sw.range, Math.round(this.getAttackPower() * mult), p.comboStep === 3);
        } else if (p.attackKind === "skill2") {
          this.performMeleeHit(Math.round((sw.range + 16) * sc.rangeMult), Math.round(this.getAttackPower() * SKILLS.skill2.mult * sc.powerMult * swSkillMult), true);
        } else if (p.attackKind === "skill3") {
          this.performAoeHit(Math.round(115 * sc.rangeMult), Math.round(this.getAttackPower() * SKILLS.skill3.mult * sc.powerMult * swSkillMult));
        }
      }
    } else {
      const move = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
      if (move !== 0) {
        p.dir = move;
        p.vx = move * 148;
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

    p.x = clamp(p.x + p.vx * dt, map.minX ?? 34, map.maxX ?? map.width - 34);

    if (this.getCurrentStage().aura && Math.random() < 0.18) {
      this.particles.push({
        x: p.x + (Math.random() - 0.5) * 30,
        y: p.y - 12 - Math.random() * 48,
        vx: (Math.random() - 0.5) * 14,
        vy: -14 - Math.random() * 14,
        life: 0.55,
        maxLife: 0.55,
        color: this.getCurrentStage().stage >= 9 ? "#ffd452" : "#ff85ad",
        sz: 2,
        gravity: -4
      });
    }

    const meta = SPRITE_META[this.getCurrentStage().tier];
    const isAtk = typeof p.anim === "string" && p.anim.startsWith("attack");
    const atkSpd = 1 + ((sw.passives && sw.passives.atkSpeedBonus) || 0);
    const atkFps = p.attackKind === "attack" ? Math.round(15 * atkSpd) : Math.round(15 * sc.speedMult);
    const fps = isAtk ? atkFps : p.anim === "walk" ? 11 : 6;
    p.animT += dt * fps;
    const maxFrames = meta.rows[p.anim] || 4;
    p.frame = isAtk ? Math.min(maxFrames - 1, Math.floor(p.animT)) : Math.floor(p.animT) % maxFrames;
    // v8: full-body attack footwork -> forward step momentum + foot-dust puffs on the planting / landing frames
    if (isAtk && p.attackT > 0) {
      const key = p.anim + ":" + p.frame;
      if (p.stepFxKey !== key) {
        p.stepFxKey = key;
        this.onAttackStepFrame(p, p.anim, p.frame);
      }
    } else if (!isAtk) {
      p.stepFxKey = null;
    }
  }

  onAttackStepFrame(p, anim, frame) {
    // [forward impulse px/s, dust: null | "front" | "back" | "both" | "land"]
    const STEP = {
      attack1: { 1: [0, "back"], 2: [120, "front"], 3: [40, null] },
      attack2: { 1: [0, null], 3: [80, "front"] },
      attack3: { 1: [0, "both"], 3: [60, null], 5: [0, "land"] },
      attack4: { 1: [0, "back"], 2: [90, null], 3: [170, "front"], 4: [60, null], 5: [0, "back"] }
    };
    const ev = STEP[anim] && STEP[anim][frame];
    if (!ev) return;
    if (ev[0]) p.vx = p.dir * Math.max(Math.abs(p.vx), ev[0]) * (p.vx * p.dir < 0 ? 1 : 1);
    if (ev[1]) this.spawnFootDust(p, ev[1]);
  }

  spawnFootDust(p, where) {
    const spots = [];
    if (where === "front" || where === "both") spots.push(p.dir * 9);
    if (where === "back" || where === "both") spots.push(-p.dir * 8);
    if (where === "land") { spots.push(-7, 7); }
    const cols = ["#f1e3c4", "#dcc49a", "#fff4dc", "#c9ab80"];
    for (const off of spots) {
      const n = where === "land" ? 6 : 5;
      for (let i = 0; i < n; i++) {
        const side = off >= 0 ? 1 : -1;
        this.particles.push({
          x: Math.round(p.x + off + (Math.random() - 0.5) * 6),
          y: Math.round(p.y - 1 - Math.random() * 2),
          vx: side * (10 + Math.random() * 26) + (where === "land" ? (off < 0 ? -8 : 8) : 0),
          vy: -(8 + Math.random() * 22),
          life: 0.34 + Math.random() * 0.14,
          maxLife: 0.48,
          color: cols[i % cols.length],
          sz: i % 2 === 0 ? 4 : 3,
          gravity: 30,
          dust: true
        });
      }
    }
  }

  performMeleeHit(range, dmg, heavy = false) {
    const p = this.player;
    const sw = this.getEquippedSword();
    let hitAny = false;

    if (MAPS[this.mapId].hasDummy) {
      const dx = this.dummy.x - p.x;
      if (dx * p.dir >= -16 && Math.abs(dx) <= range + 20) {
        this.hitDummy(dmg, p.dir, sw, heavy);
        hitAny = true;
      }
    }

    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x;
      const extra = e.isBoss ? 34 : 14;
      if (dx * p.dir >= -18 && Math.abs(dx) <= range + extra) {
        this.damageEnemy(e, dmg, p.dir, sw, heavy);
        hitAny = true;
      }
    }

    if (hitAny) {
      this.hitstop = heavy ? 5 : 3;
      this.addShake(heavy ? 0.16 : 0.1, heavy ? 4 : 2.5);
      SFX.playHit(heavy);
    }
  }

  performAoeHit(radius, dmg) {
    const p = this.player;
    const sw = this.getEquippedSword();
    let hitAny = false;

    if (MAPS[this.mapId].hasDummy && Math.abs(this.dummy.x - p.x) <= radius) {
      this.hitDummy(dmg, this.dummy.x >= p.x ? 1 : -1, sw, true);
      hitAny = true;
    }

    for (const e of this.enemies) {
      if (e.dead) continue;
      if (Math.abs(e.x - p.x) <= radius + (e.isBoss ? 28 : 0)) {
        this.damageEnemy(e, dmg, e.x >= p.x ? 1 : -1, sw, true);
        hitAny = true;
      }
    }

    if (hitAny) {
      this.hitstop = 7;
      this.addShake(0.24, 6);
      SFX.playHit(true);
    }
  }

  performAoeHitAt(centerX, radius, dmg) {
    const sw = this.getEquippedSword();
    let hitAny = false;
    if (MAPS[this.mapId].hasDummy && Math.abs(this.dummy.x - centerX) <= radius) {
      this.hitDummy(dmg, this.dummy.x >= centerX ? 1 : -1, sw, true);
      hitAny = true;
    }
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (Math.abs(e.x - centerX) <= radius + (e.isBoss ? 30 : 12)) {
        this.damageEnemy(e, dmg, e.x >= centerX ? 1 : -1, sw, true);
        hitAny = true;
      }
    }
    if (hitAny) {
      this.hitstop = 4;
      SFX.playHit(true);
    }
  }

  performScreenCleave(dmg) {
    const sw = this.getEquippedSword();
    const left = this.camX - 24;
    const right = this.camX + CANVAS_W + 24;
    let hitAny = false;
    if (MAPS[this.mapId].hasDummy && this.dummy.x >= left && this.dummy.x <= right) {
      this.hitDummy(dmg, this.player.dir, sw, true);
      hitAny = true;
    }
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.x >= left && e.x <= right) {
        this.damageEnemy(e, dmg, e.x >= this.player.x ? 1 : -1, sw, true);
        hitAny = true;
      }
    }
    if (hitAny) {
      this.hitstop = 4;
      SFX.playHit(true);
    }
  }

  hitDummy(dmg, dir, sw, heavy) {
    this.dummy.wobbleV = dir * (heavy ? 18 : 12);
    this.dummy.flash = 0.12;
    this.dummy.combo++;
    this.dummy.comboT = 2.0;
    this.spawnSwordParticles(this.dummy.x, this.dummy.y - 36, sw.element || sw.particle, heavy ? 14 : 8, dir, sw.color);
    this.addFloater(this.dummy.x + (Math.random() - 0.5) * 18, this.dummy.y - 66, String(dmg), heavy ? "#ffd452" : "#ffffff");
  }

  damageEnemy(e, dmg, dir, sw, heavy) {
    const critRate = 0.05 + ((sw.passives && sw.passives.critBonus) || 0) + (this.player && this.player.violetAuraT > 0 ? 0.20 : 0);
    const isCrit = Math.random() < critRate;
    const finalDmg = isCrit ? Math.round(dmg * 1.65) : dmg;
    e.hp = Math.max(0, e.hp - finalDmg);
    e.flashT = 0.14;
    e.vx = dir * (e.isBoss ? 52 : heavy ? 120 : 80);
    if (!e.isBoss && e.state !== "attack") {
      e.state = "hurt";
      e.stateT = 0.24;
    }
    const ls = (sw.passives && sw.passives.lifesteal) || 0;
    if (ls > 0 && this.state.hp < this.getMaxHp()) {
      const heal = Math.max(1, Math.round(finalDmg * ls));
      this.state.hp = Math.min(this.getMaxHp(), this.state.hp + heal);
    }
    this.spawnSwordParticles(e.x, e.y - (e.isBoss ? 48 : 30), sw.element || sw.particle, heavy || isCrit ? 14 : 8, dir, sw.color);
    const txt = isCrit ? "치명! " + finalDmg : String(finalDmg);
    const col = isCrit ? "#ff6b8b" : heavy ? "#ffd452" : "#ffffff";
    this.addFloater(e.x + (Math.random() - 0.5) * 16, e.y - (e.isBoss ? 92 : 62), txt, col);

    if (e.hp <= 0) this.killEnemy(e);
    if (this.cb.onHudDirty) this.cb.onHudDirty();
  }

  killEnemy(e) {
    e.dead = true;
    if (!e.isBoss && (e.stageNum === 1 || e.stageNum === 2)) this.bumpQuestCounter("kill" + e.stageNum);
    e.respawnT = e.isBoss ? 24 : 2.0;
    this.spawnSwordParticles(e.x, e.y - 36, e.isBoss ? "legend" : "plum", e.isBoss ? 28 : 14, 1);

    let r = e.rewards;
    const eqSw = this.getEquippedSword();
    const silverMult = 1 + ((eqSw.passives && eqSw.passives.silverBonus) || 0);
    let silverGain = r.silver[0] + Math.floor(Math.random() * (r.silver[1] - r.silver[0] + 1));
    if (e.littleNamed) silverGain = Math.round(silverGain * 2.5);
    silverGain = Math.round(silverGain * silverMult);
    this.state.silver += silverGain;
    let fy = e.y - 54;
    this.addFloater(e.x, fy, "+" + silverGain + " 은량", "#ffd966", "icon_silver");

    // 단계별 분리된 검조각 드롭
    let shardGain = 0;
    if (r.shardMin) {
      shardGain = r.shardMin + Math.floor(Math.random() * ((r.shardMax || r.shardMin) - r.shardMin + 1));
    } else if (r.shardChance && Math.random() < r.shardChance) {
      shardGain = 1;
    }
    if (e.littleNamed && r.shardId) shardGain += 2; // 같은 단계 검조각만 추가
    if (shardGain > 0 && r.shardId) {
      this.state.shards[r.shardId] = (this.state.shards[r.shardId] || 0) + shardGain;
      const sh = SHARD_MAP[r.shardId];
      fy -= 20;
      this.addFloater(e.x, fy, (sh ? sh.name : "검조각") + " +" + shardGain, sh ? sh.color : "#8ad8ff", "icon_shard_sword");
    }

    // 비급 페이지 드롭 (2단계: 삼연참/매화삼농, 3단계: 만개/매화삼농/매화검우)
    let pageGain = 0;
    if (r.pageMin) pageGain = r.pageMin;
    else if (r.pageChance && Math.random() < r.pageChance) pageGain = 1;
    let pageId = r.pageId;
    // 후반부 배치: 화산 산길 1~3단계에서는 삼연참·만개 비급만 나온다 (매화삼농·매화검우 비급은 후반 지역)
    if (e.stageNum === 3 && pageGain > 0 && Math.random() < 0.35) {
      pageId = "page_skill2";
    }
    if (e.littleNamed && e.stageNum >= 4) {
      // 종남파: 6단계 정예·장로에게서 매화삼농 비급 페이지
      if (e.stageNum === 6) {
        pageId = "page_skill5";
        if (pageGain === 0 && Math.random() < 0.35) pageGain = 1;
      }
    } else if (e.littleNamed) {
      const stagePages = {
        1: ["page_skill1"],
        2: ["page_skill2"],
        3: ["page_skill3", "page_skill2"]
      }[e.stageNum];
      if (stagePages && stagePages.length) {
        pageId = stagePages[Math.floor(Math.random() * stagePages.length)];
        // v15: 일반 비급 확률은 낮췄지만 리틀 네임드 비급 확률은 v14 수준 유지
        const lnBase = { 1: 0.15, 2: 0.19, 3: 0.155 }[e.stageNum] || 0.15;
        const chance = Math.min(0.85, lnBase + 0.35);
        if (pageGain === 0 && Math.random() < chance) pageGain = 1;
      }
    }
    if (pageGain > 0 && pageId) {
      this.state.skillPages[pageId] = (this.state.skillPages[pageId] || 0) + pageGain;
      const pageLabels = {
        page_skill1: "낙화 비급 페이지",
        page_skill2: "삼연참 비급 페이지",
        page_skill3: "만개 비급 페이지",
        page_skill5: "매화삼농 비급 페이지",
        page_skill7: "매화검우 비급 페이지"
      };
      fy -= 20;
      const pageSkill = SKILL_SCROLLS.find((s) => s.pageId === pageId);
      this.addFloater(e.x, fy, (pageLabels[pageId] || "비급") + " +" + pageGain, "#ffe89e", pageSkill && pageSkill.scrollIcon ? pageSkill.scrollIcon : null);
    }

    // 단계별 영단 조각 드롭 (쉬운 사냥터에서는 상위 영단 조각 절대 미드롭)
    let pillGain = 0;
    if (r.pillMin) {
      pillGain = r.pillMin + Math.floor(Math.random() * ((r.pillMax || r.pillMin) - r.pillMin + 1));
    } else if (r.pillChance && Math.random() < r.pillChance) {
      pillGain = 1;
    }
    if (e.littleNamed && r.elixirId) pillGain += 1; // 같은 단계 영단 조각만 추가
    if (pillGain > 0 && r.elixirId) {
      this.state.elixirShards[r.elixirId] = (this.state.elixirShards[r.elixirId] || 0) + pillGain;
      const el = ELIXIR_MAP[r.elixirId];
      fy -= 20;
      this.addFloater(e.x, fy, (el ? el.shardName : "영단 조각") + " +" + pillGain, el ? el.color : "#ff99cc", "icon_shard_pill");
    }

    // 단계별 금창약 (소/중/대) 드롭
    const potChance = e.isBoss ? 0.63 : e.littleNamed ? 0.39 : 0.15; // v15 드롭률 하향
    if (Math.random() < potChance) {
      if (e.stageNum >= 3) {
        this.state.hpLarge = (this.state.hpLarge || 0) + 1;
        fy -= 20;
        this.addFloater(e.x, fy, "금창약 (대) +1", "#ff7c94", "icon_hp_large");
      } else if (e.stageNum === 2) {
        this.state.hpMid = (this.state.hpMid || 0) + 1;
        fy -= 20;
        this.addFloater(e.x, fy, "금창약 (중) +1", "#ff7c94", "icon_hp_mid");
      } else {
        this.state.hpSmall = (this.state.hpSmall || 0) + 1;
        fy -= 20;
        this.addFloater(e.x, fy, "금창약 (소) +1", "#ff7c94", "icon_hp_small");
      }
    }

    // v12 검 제작 재료 드롭 (v15 드롭률 하향)
    {
      const stage = e.stageNum || 0;
      const special = !!(e.littleNamed || e.isBoss);
      const gained = {};
      const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
      const roll = (id, chance, a = 1, b = 1) => { if (Math.random() < chance) gained[id] = (gained[id] || 0) + rnd(a, b); };
      const sure = (id, a, b) => { gained[id] = (gained[id] || 0) + rnd(a, b); };
      if (stage === 1) {
        if (special) { sure("mat_iron_ore", 1, 2); sure("mat_whetstone", 1, 2); }
        else { roll("mat_iron_ore", 0.35, 1, 1); roll("mat_whetstone", 0.26, 1, 1); }
      } else if (stage === 2) {
        roll("mat_iron_ore", 0.30);
        roll("mat_whetstone", 0.22);
        if (special) { sure("mat_plum_sap", 1, 2); sure("mat_fire_coal", 1, 2); }
        else { roll("mat_plum_sap", 0.26); roll("mat_fire_coal", 0.20); }
      } else if (stage >= 4 && stage <= 6) {
        // 종남파: 종남 백옥 + 기존 재료 일부
        const jm = stage === 4 ? 0.3 : stage === 5 ? 0.36 : 0.42;
        if (e.isBoss) sure("mat_jongnam_jade", 3, 5);
        else if (special) sure("mat_jongnam_jade", 1, 3);
        else roll("mat_jongnam_jade", jm);
        roll("mat_fire_coal", 0.22);
        if (special) roll("mat_star_crystal", 0.5);
        else roll("mat_star_crystal", 0.08);
      } else if (stage >= 3) {
        roll("mat_plum_sap", 0.26);
        roll("mat_fire_coal", 0.30);
        if (special) { sure("mat_tiger_fang", 1, 2); sure("mat_star_crystal", 1, 1); }
        else { roll("mat_tiger_fang", 0.22); roll("mat_star_crystal", 0.13); }
      }
      if (!this.state.materials) this.state.materials = {};
      for (const m of CRAFT_MATERIALS) {
        const n = gained[m.id] || 0;
        if (n <= 0) continue;
        this.state.materials[m.id] = (this.state.materials[m.id] || 0) + n;
        fy -= 20;
        this.addFloater(e.x, fy, "+" + n + " " + m.name, m.color, m.id);
      }
    }

    // 검 드롭: 등급별 확률표(SWORD_GRADE_DROP_RATES)로 판정 (중복 시 은량 + 검조각 환원)
    const enemyTier = e.isBoss ? "boss" : e.littleNamed ? "little" : "regular";
    const dropSwordId = rollSwordDrop(e.stageNum, enemyTier);
    if (dropSwordId) this.grantSword(dropSwordId, "드롭");

    this.gainExp(r.exp);

    if ((e.stageNum || 0) >= 4) this.state.jongnamKills = (this.state.jongnamKills || 0) + 1;
    if (e.isBoss && e.jongnamLord) {
      this.hitstop = 11;
      this.slowMo = 0.65;
      this.addShake(0.4, 7);
      this.state.jongnamLordSlain = (this.state.jongnamLordSlain || 0) + 1;
      this.cb.onBanner && this.cb.onBanner("보스 토벌!", "종남파 가주를 쓰러뜨렸다!");
    } else if (e.isBoss) {
      this.hitstop = 11;
      this.slowMo = 0.65;
      this.addShake(0.4, 7);
      this.state.tigerSlain++;
      if (e.stageNum === 3) this.bumpQuestCounter("boss3");
      this.cb.onBanner && this.cb.onBanner("네임드 토벌!", "화산 맹호를 쓰러뜨렸다!");
    }
    this.saveGame();
  }

  // ===== 종남파 가주: 공격 2종 =====
  startJongnamLordAttack(e) {
    const type = e.nextAttack === 2 ? 2 : 1;
    e.nextAttack = type === 1 ? 2 : 1;
    e.attackType = type;
    e.state = "attack";
    e.windup = type === 1 ? 0.46 : 0.6;
    e.activeDur = type === 1 ? 0.42 : 0.45;
    e.stateT = e.windup + e.activeDur;
    e.hitDone = false;
    e.struck = false;
    e.anim = "attack";
    e.frame = 0;
    e.animT = 0;
    e.vx = 0;
    e.leapFromX = e.x;
    e.targetX = this.player.x;
  }

  updateJongnamLordAttack(e, dt, p) {
    e.stateT -= dt;
    const type = e.attackType || 1;
    if (!e.hitDone) {
      // 준비 동작
      e.vx = 0;
      if (type === 1 && Math.random() < dt * 30) {
        // 검끝 차가운 은빛 번쩍임
        this.particles.push({
          x: e.x + e.dir * (34 + Math.random() * 10), y: e.y - 44 - Math.random() * 10,
          vx: 0, vy: -6, life: 0.18, maxLife: 0.18,
          color: Math.random() < 0.5 ? "#dff8ff" : "#9fe6ff", sz: 1, gravity: 0, shape: "ice"
        });
      }
      if (e.stateT <= e.activeDur) {
        e.hitDone = true;
        e.strikeX = e.x;
        if (type === 1) {
          e.vx = e.dir * 150;
          this.spawnJongnamFrostWave(e);
        } else {
          this.spawnJongnamCloudCleave(e);
        }
      }
      return;
    }
    // 공격 동작 (자세 유지)
    if (type === 1) {
      e.vx *= Math.pow(0.02, dt);
    } else {
      // 뛰어올라 목표 쪽으로 내려찍는다
      const prog = clamp(1 - e.stateT / e.activeDur, 0, 1);
      if (prog < 0.45) {
        const tx = clamp(e.targetX - e.dir * 50, 90, MAPS[this.mapId].width - 44);
        e.x += (tx - e.x) * Math.min(1, dt * 7);
      }
      e.vx = 0;
      e.leapProg = prog;
      if (!e.struck && prog >= 0.42) {
        e.struck = true;
        this.landJongnamCloudCleave(e);
      }
    }
    if (type === 1 && !e.struck) {
      e.struck = true;
    }
    if (type === 1) {
      // 가로 서리 검기: 앞쪽 넓은 범위
      const fwd = (p.x - e.x) * e.dir;
      if (!e.waveHit && fwd > -16 && fwd < 150) {
        e.waveHit = true;
        if (p.invulnT <= 0) this.damagePlayer(e.atk, e.dir);
      }
    }
    if (e.stateT <= 0) {
      e.state = "chase";
      e.attackCd = 1.45;
      e.waveHit = false;
      e.leapProg = 0;
      e.anim = "idle";
    }
  }

  spawnJongnamIceStrike(e) {
    if (!this.namedFx) this.namedFx = [];
    const dir = e.dir >= 0 ? 1 : -1;
    const big = e.sprite === "jongnam_elder";
    const life = big ? 0.24 : 0.2;
    this.namedFx.push({ kind: "jn_ice", x: e.x + dir * (big ? 26 : 22), y: e.y - 32, dir, life, maxLife: life, big });
    const n = big ? 10 : 6;
    for (let i = 0; i < n; i++) {
      const ang = (Math.random() - 0.5) * 1.1;
      const spd = 80 + Math.random() * 90;
      this.particles.push({
        x: e.x + dir * 24, y: e.y - 30 + (Math.random() - 0.5) * 20,
        vx: dir * Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 10,
        life: 0.18 + Math.random() * 0.14, maxLife: 0.32,
        color: ["#f2fdff", "#9fe6ff", "#c8d8ff"][i % 3], sz: 1, gravity: 50, shape: "ice"
      });
    }
  }

  spawnJongnamFrostWave(e) {
    if (!this.namedFx) this.namedFx = [];
    const dir = e.dir >= 0 ? 1 : -1;
    const life = 0.46;
    this.namedFx.push({ kind: "jn_frost", x: e.x + dir * 30, y: e.y - 40, dir, life, maxLife: life, groundY: e.y });
    for (let i = 0; i < 16; i++) {
      this.particles.push({
        x: e.x + dir * (30 + Math.random() * 40), y: e.y - 20 - Math.random() * 44,
        vx: dir * (120 + Math.random() * 160), vy: (Math.random() - 0.5) * 60,
        life: 0.22 + Math.random() * 0.2, maxLife: 0.42,
        color: ["#e8fbff", "#9fe6ff", "#c8d8ff", "#ffffff"][i % 4], sz: Math.random() < 0.4 ? 2 : 1, gravity: 20, shape: i % 3 === 0 ? "wind" : "ice"
      });
    }
    this.addShake(0.08, 2);
  }

  spawnJongnamCloudCleave(e) {
    // 뛰어오르는 동안은 목표 바닥 경고만 (실제 낙검은 착지 순간)
  }

  landJongnamCloudCleave(e) {
    if (!this.namedFx) this.namedFx = [];
    const dir = e.dir >= 0 ? 1 : -1;
    const cx = e.x + dir * 46;
    const life = 0.5;
    this.namedFx.push({ kind: "jn_cleave", x: cx, y: e.y, dir, life, maxLife: life });
    for (let i = 0; i < 18; i++) {
      const shard = i % 2 === 0;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 30, y: e.y - 2 - Math.random() * 4,
        vx: (Math.random() - 0.5) * 260, vy: -60 - Math.random() * 150,
        life: 0.35 + Math.random() * 0.25, maxLife: 0.6,
        color: shard ? (Math.random() < 0.5 ? "#d8dde8" : "#a8b0c4") : (Math.random() < 0.5 ? "#dff8ff" : "#a9c8ff"),
        sz: shard ? 2 + (Math.random() < 0.4 ? 1 : 0) : 1, gravity: 420, shape: shard ? undefined : "ice"
      });
    }
    this.addShake(0.16, 3); // 은은한 화면 흔들림 (약 3px)
    const p = this.player;
    if (Math.abs(p.x - cx) <= 62 && p.invulnT <= 0) this.damagePlayer(Math.round(e.atk * 1.2), dir);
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
        if (e.respawnT <= 0 && Math.abs(e.homeX - p.x) > 110) {
          e.dead = false;
          e.x = e.homeX;
          e.state = "patrol";
          e.anim = "idle";
          this.maybeMakeLittleNamed(e, true);
          e.hp = e.maxHp;
        }
        continue;
      }

      if (e.flashT > 0) e.flashT = Math.max(0, e.flashT - dt);
      if (e.attackCd > 0) e.attackCd = Math.max(0, e.attackCd - dt);

      const dx = p.x - e.x;
      const dist = Math.abs(dx);

      if (e.isBoss && !e.jongnamLord && !this.bossIntroSeen && dist < 260) {
        this.bossIntroSeen = true;
        this.cb.onStory && this.cb.onStory(STORY_SCRIPTS.boss_tiger_intro);
        return;
      }
      if (e.jongnamLord && !this.jongnamIntroSeen && dist < 280) {
        this.jongnamIntroSeen = true;
        this.cb.onStory && this.cb.onStory(STORY_SCRIPTS.boss_jongnam_intro);
        return;
      }

      if (e.state === "hurt") {
        e.stateT -= dt;
        e.vx *= Math.pow(0.03, dt);
        if (e.stateT <= 0) e.state = "chase";
      } else if (e.state === "attack" && e.jongnamLord) {
        this.updateJongnamLordAttack(e, dt, p);
      } else if (e.state === "attack") {
        e.stateT -= dt;
        e.vx *= Math.pow(0.05, dt);
        if (!e.hitDone && e.stateT < 0.28) {
          e.hitDone = true;
          if (e.isBoss) {
            e.vx = e.dir * 185;
            this.addShake(0.14, 4);
          }
          if (typeof e.sprite === "string" && e.sprite.startsWith("jongnam_") && (e.littleNamed || e.sprite === "jongnam_elder")) this.spawnJongnamIceStrike(e);
          else if (e.isBoss || e.littleNamed) this.spawnNamedStrikeFx(e);
          if (Math.abs(p.x - e.x) <= e.reach + 12 && p.invulnT <= 0) {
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
          if (e.jongnamLord) {
            this.startJongnamLordAttack(e);
          } else {
          e.state = "attack";
          e.stateT = e.isBoss ? 0.62 : 0.48;
          e.hitDone = false;
          e.anim = "attack";
          e.frame = 0;
          e.animT = 0;
          e.vx = 0;
          }
        } else if (e.jongnamLord && dist <= e.reach + 70 && e.attackCd <= 0 && e.nextAttack === 2) {
          // 운뢰 낙검: 조금 떨어진 곳에서도 뛰어올라 내려벤다
          e.dir = dx >= 0 ? 1 : -1;
          this.startJongnamLordAttack(e);
        } else if (dist < e.aggro) {
          e.state = "chase";
          e.dir = dx >= 0 ? 1 : -1;
          e.vx = dist > e.reach - 10 ? e.dir * e.speed : 0;
          e.anim = e.vx !== 0 ? "walk" : "idle";
        } else {
          e.stateT -= dt;
          if (e.stateT <= 0) {
            e.stateT = 1.4 + Math.random() * 1.4;
            if (Math.abs(e.x - e.homeX) > 60) {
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

      e.x = clamp(e.x + e.vx * dt, 90, map.width - 44);

      if (e.littleNamed && Math.random() < dt * 7) {
        this.particles.push({
          x: e.x + (Math.random() - 0.5) * 34,
          y: e.y - 4 - Math.random() * 44,
          vx: (Math.random() - 0.5) * 8,
          vy: -10 - Math.random() * 10,
          life: 0.6, maxLife: 0.6,
          color: Math.random() < 0.5 ? "#ffe08a" : "#ffc23a",
          sz: 1, gravity: -2
        });
      }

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
    p.vx = dir * 115;
    this.hitstop = 4;
    this.addShake(0.18, 5);
    SFX.playHit(true);
    this.addFloater(p.x, p.y - 68, "-" + dmg, "#ff5c77");
    this.tryAutoPotion();

    if (this.state.hp <= 0) {
      this.state.hp = this.getMaxHp();
      this.state.mp = this.getMaxMp();
      this.cb.onBanner && this.cb.onBanner("기력이 다했다", "화산파 본관 마을로 복귀합니다");
      this.requestWarp("village", 215);
    }
    if (this.cb.onHudDirty) this.cb.onHudDirty();
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      if (pr.vy) pr.y += pr.vy * dt;
      pr.life -= dt;

      if (Math.random() < 0.65) {
        this.spawnSwordParticles(pr.x, pr.y, pr.particleStyle || pr.sw.element || pr.sw.particle, 1, pr.dir, pr.sw.color);
      }

      if (pr.groundImpact && pr.y >= GROUND_Y - 16) {
        // 매화검우 지면 충돌 폭발!
        this.fxList.push({
          fxKey: "fx_plum_triple",
          skillVfx: true,
          x: pr.x,
          y: GROUND_Y - 20,
          dir: 1,
          rot: 0,
          noSpin: true,
          scale: 0.72 * (pr.scale || 1),
          life: 0.28,
          maxLife: 0.28,
          color: pr.sw.color
        });
        this.spawnSwordParticles(pr.x, GROUND_Y - 16, "plum", 7, 1, pr.sw.color);
        this.performAoeHitAt(pr.x, pr.hitRadius || 38, pr.dmg);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (!pr.groundImpact) {
        if (MAPS[this.mapId].hasDummy && !pr.hitIds.has("dummy") && Math.abs(pr.x - this.dummy.x) < (pr.hitRadius || 34)) {
          pr.hitIds.add("dummy");
          this.hitDummy(pr.dmg, pr.dir, pr.sw, true);
          SFX.playHit(true);
        }

        for (const e of this.enemies) {
          if (e.dead || pr.hitIds.has(e)) continue;
          const rad = pr.hitRadius || 30;
          if (Math.abs(pr.x - e.x) < (e.isBoss ? rad + 18 : rad)) {
            pr.hitIds.add(e);
            this.damageEnemy(e, pr.dmg, pr.dir, pr.sw, true);
            SFX.playHit(true);
          }
        }
      }

      if (pr.life <= 0) this.projectiles.splice(i, 1);
    }
  }

  updateEffects(dt) {
    if (this.namedFx) {
      for (let i = this.namedFx.length - 1; i >= 0; i--) {
        this.namedFx[i].life -= dt;
        if (this.namedFx[i].life <= 0) this.namedFx.splice(i, 1);
      }
    }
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
    const target = clamp(this.player.x - CANVAS_W * 0.44 + this.player.dir * 22, 0, map.width - CANVAS_W);
    this.camX += (target - this.camX) * Math.min(1, dt * 8);
  }

  updateContext() {
    const map = MAPS[this.mapId];
    const px = this.player.x;
    let found = null;

    for (const n of map.npcs) {
      if (Math.abs(px - n.x) < 58) {
        found = { type: "npc", id: n.id, label: n.actionLabel };
        break;
      }
    }
    if (!found) {
      for (const d of map.doors) {
        if (Math.abs(px - d.x) < 52) {
          found = { type: "door", label: d.label, targetMap: d.targetMap, targetX: d.targetX };
          break;
        }
      }
    }
    if (!found) {
      for (const pt of map.portals) {
        if (Math.abs(px - pt.x) < 58) {
          found = { type: "portal", label: pt.label, modal: pt.modal, targetMap: pt.targetMap, targetX: pt.targetX };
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
    if (this.mapId !== "hunting_3" && this.mapId !== "hunting_6") return null;
    const b = this.enemies.find((e) => e.isBoss && !e.dead);
    if (!b) return null;
    return Math.abs(b.x - this.player.x) < 420 ? b : null;
  }

  // ===== PIXEL WORLD RENDER =====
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

    for (const n of map.npcs) this.drawNpc(ctx, n, camX, map.groundY);
    if (map.hasDummy) this.drawDummy(ctx, camX);
    for (const e of this.enemies) {
      if (!e.dead) this.drawEnemy(ctx, e, camX);
    }

    for (const ai of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = (ai.life / ai.maxLife) * 0.45;
      this.drawSheetChar(ctx, ai.tier, "walk", 2, ai.x - camX, ai.y, ai.dir, false, 1.0);
      ctx.restore();
    }

    this.drawPlayer(ctx, camX);
    this.drawVfx(ctx, camX);
    this.drawNamedFx(ctx, camX);

    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      const px = Math.round(pt.x - camX);
      const py = Math.round(pt.y);
      ctx.fillStyle = pt.color;
      if (pt.shape === "electric") {
        // 지직 번개 스파크(짧은 꺾인 선)
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px - 3, py - 2);
        ctx.lineTo(px, py);
        ctx.lineTo(px + 2, py - 3);
        ctx.lineTo(px + 4, py + 1);
        ctx.stroke();
      } else if (pt.shape === "wind") {
        // 가볍게 흐르는 바람 결
        ctx.fillRect(px - 3, py, 7, 1.5);
      } else if (pt.shape === "ice") {
        // 4각 서리 결정 마름모
        ctx.fillRect(px, py - 2, 2, 5);
        ctx.fillRect(px - 2, py, 6, 1.5);
      } else if (pt.shape === "poison") {
        // 보글거리는 독기 방울
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(px - 1, py - 1, 3, 3);
      } else if (pt.shape === "plum") {
        // 나풀거리는 매화 꽃잎
        ctx.fillRect(px, py, 3, 2);
        ctx.fillRect(px + 1, py + 1, 2, 2);
      } else if (pt.shape === "celestial") {
        // 정갈한 검기 별빛 반짝임
        ctx.fillRect(px, py - 1, 1.5, 4);
        ctx.fillRect(px - 1, py, 4, 1.5);
      } else if (pt.shape === "dark") {
        // 검붉은 암기 연기
        ctx.fillRect(px - 1, py - 1, 3, 3);
      } else {
        ctx.fillRect(px, py, pt.sz, pt.sz);
      }
      ctx.restore();
    }

    if (!map.isInterior && map.theme === "jongnam") {
      ctx.fillStyle = "rgba(226, 236, 255, 0.62)";
      for (const ap of this.ambientPetals) {
        const px = Math.round(ap.x + Math.sin(this.time * 1.4 + ap.ph) * 6);
        ctx.fillRect(px, Math.round(ap.y), 1, 1);
      }
    } else if (!map.isInterior) {
      ctx.fillStyle = "rgba(255, 168, 198, 0.72)";
      for (const ap of this.ambientPetals) {
        const px = Math.round(ap.x + Math.sin(this.time * 2 + ap.ph) * 5);
        ctx.fillRect(px, Math.round(ap.y), ap.sz, 2);
      }
    }

    ctx.restore();

    if (this.fadeAlpha > 0) {
      ctx.fillStyle = `rgba(10, 6, 15, ${this.fadeAlpha})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    // 고해상도 한글 텍스트 오버레이 렌더링 (절대 픽셀화/깨짐 없음!)
    this.renderSharpTextOverlay(camX, shakeX, shakeY);
  }

  renderSharpTextOverlay(camX, shakeX, shakeY) {
    const tc = this.textCanvas;
    const tctx = this.tctx;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const needW = Math.max(1, Math.round(rect.width * dpr));
    const needH = Math.max(1, Math.round(rect.height * dpr));
    if (tc.width !== needW || tc.height !== needH) {
      tc.width = needW;
      tc.height = needH;
    }

    tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tctx.clearRect(0, 0, rect.width, rect.height);

    // object-fit: cover 투영 계산
    const scale = Math.max(rect.width / CANVAS_W, rect.height / CANVAS_H);
    const offX = (rect.width - CANVAS_W * scale) / 2;
    const offY = (rect.height - CANVAS_H * scale) / 2;
    const toScreenX = (wx) => offX + (wx - camX + shakeX) * scale;
    const toScreenY = (wy) => offY + (wy + shakeY) * scale;

    tctx.textAlign = "center";
    tctx.textBaseline = "middle";

    // 1. 월드 라벨 (건물 간판, NPC 이름, 출입구 표지판)
    const labels = getMapLabels(this.mapId);
    for (const lb of labels) {
      const sx = toScreenX(lb.x);
      const sy = toScreenY(lb.y);
      if (sx < -80 || sx > rect.width + 80) continue;

      const isSign = lb.kind === "sign";
      const isPortal = lb.kind === "portal";
      tctx.font = isSign
        ? "800 13px 'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif"
        : "800 12px 'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif";
      const tw = tctx.measureText(lb.text).width;
      const pw = tw + (isSign ? 18 : 14);
      const ph = isSign ? 22 : 20;

      tctx.fillStyle = isSign
        ? "rgba(38, 20, 14, 0.90)"
        : isPortal
        ? "rgba(56, 20, 34, 0.90)"
        : "rgba(18, 11, 24, 0.84)";
      tctx.fillRect(Math.round(sx - pw / 2), Math.round(sy - ph / 2), Math.round(pw), ph);

      tctx.strokeStyle = isSign ? "#e6b86a" : isPortal ? "#ff98b6" : "#b89056";
      tctx.lineWidth = 1.5;
      tctx.strokeRect(Math.round(sx - pw / 2) + 0.5, Math.round(sy - ph / 2) + 0.5, Math.round(pw) - 1, ph - 1);

      tctx.fillStyle = isSign ? "#fff4d2" : isPortal ? "#ffe6ef" : "#ffe6a3";
      tctx.fillText(lb.text, Math.round(sx), Math.round(sy) + 0.5);
    }

    // 1-1. 화산 산길 문 나무 명패에 새긴 "대화산파" 글씨 (짙은 먹색 + 따뜻한 양각 하이라이트)
    for (const gl of getGateSectLabels(this.mapId)) {
      const sx = Math.round(toScreenX(gl.x));
      const sy = Math.round(toScreenY(gl.y));
      if (sx < -80 || sx > rect.width + 80) continue;
      const fs = Math.max(6, Math.round(7.2 * scale));
      tctx.font = "900 " + fs + "px 'Noto Serif KR','Nanum Myeongjo','Batang','Apple SD Gothic Neo','Noto Sans KR',serif";
      tctx.lineWidth = 1;
      const gtxt = gl.text || "대화산파";
      if (gl.jongnam) {
        tctx.font = "900 " + Math.max(7, Math.round(8.4 * scale)) + "px 'Noto Serif KR','Nanum Myeongjo','Batang','Apple SD Gothic Neo','Noto Sans KR',serif";
        tctx.fillStyle = "rgba(255, 255, 255, 0.7)";
        tctx.fillText(gtxt, sx + 0.6, sy + 0.8);
        tctx.fillStyle = "#1b2444";
        tctx.fillText(gtxt, sx, sy);
        continue;
      }
      tctx.fillStyle = "rgba(255, 226, 180, 0.75)";
      tctx.fillText(gtxt, sx + 0.6, sy + 0.8);
      tctx.fillStyle = "#2a1408";
      tctx.fillText(gtxt, sx, sy);
    }

    // 2. 허수아비 콤보 카운터
    if (MAPS[this.mapId].hasDummy && this.dummy.combo > 1) {
      const sx = toScreenX(this.dummy.x);
      const sy = toScreenY(this.dummy.y - 78);
      tctx.font = "900 15px 'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif";
      tctx.lineWidth = 3.5;
      tctx.strokeStyle = "#140b18";
      tctx.strokeText(this.dummy.combo + "연격!", sx, sy);
      tctx.fillStyle = "#ffd452";
      tctx.fillText(this.dummy.combo + "연격!", sx, sy);
    }

    // 2-1. 리틀 네임드 금테 이름표 (HP 바 위)
    for (const e of this.enemies) {
      if (e.dead || !e.littleNamed) continue;
      const sx = toScreenX(e.x);
      if (sx < -120 || sx > rect.width + 120) continue;
      const sy = toScreenY(e.y - 80);
      const label = "리틀 네임드 · " + e.littleTitle;
      tctx.font = "800 12px 'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif";
      const tw = tctx.measureText(label).width;
      const pw = Math.round(tw + 14), ph = 18;
      const px = Math.round(sx - pw / 2), py = Math.round(sy - ph / 2);
      tctx.fillStyle = "#2a1608";
      tctx.fillRect(px, py, pw, ph);
      tctx.strokeStyle = "#f2c14e";
      tctx.lineWidth = 1.5;
      tctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
      tctx.fillStyle = "#ffe9a8";
      tctx.fillText(label, Math.round(sx), Math.round(sy) + 0.5);
    }

    // 3. 데미지 숫자 및 전리품 드롭 팝업 (선명한 고해상도 한글!)
    for (const fl of this.floaters) {
      const sx = toScreenX(fl.x);
      const sy = toScreenY(fl.y);
      const alpha = clamp(fl.life / (fl.maxLife * 0.45), 0, 1);
      tctx.save();
      tctx.globalAlpha = alpha;
      const isDmg = /^[+-]?d+$/.test(fl.text);
      tctx.font = isDmg
        ? "900 16px 'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif"
        : "800 13px 'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif";

      const tw = tctx.measureText(fl.text).width;
      if (fl.icon && IMG[fl.icon]) {
        tctx.imageSmoothingEnabled = false;
        tctx.drawImage(IMG[fl.icon], Math.round(sx - tw / 2 - 20), Math.round(sy - 9), 17, 17);
      }

      tctx.lineWidth = 3.5;
      tctx.strokeStyle = "#140b18";
      tctx.strokeText(fl.text, sx, sy);
      tctx.fillStyle = fl.color;
      tctx.fillText(fl.text, sx, sy);
      tctx.restore();
    }
  }

  drawShadow(ctx, sx, y, rx = 18) {
    ctx.fillStyle = "rgba(10, 6, 16, 0.42)";
    ctx.beginPath();
    ctx.ellipse(Math.round(sx), Math.round(y), rx, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawNpc(ctx, npc, camX, gy) {
    const img = IMG[npc.sprite];
    if (!img) return;
    const meta = SPRITE_META[npc.sprite];
    const sx = Math.round(npc.x - camX);
    if (sx < -64 || sx > CANVAS_W + 64) return;
    this.drawShadow(ctx, sx, gy, 16);
    // col 0 = front-3/4 right, col 1 = front-3/4 left (절대 뒷모습 없음!)
    const col = this.player.x >= npc.x ? 0 : 1;
    const bob = Math.round(Math.sin(this.time * 2.5 + npc.x) * 1);
    ctx.drawImage(
      img,
      col * meta.cellW, 0, meta.cellW, meta.cellH,
      sx - meta.anchorX, gy - meta.footY + bob, meta.cellW, meta.cellH
    );
    if (npc.id === "elder") {
      const mark = this.elderQuestMarker();
      if (mark) this.drawQuestMarker(ctx, sx, gy - 116 + bob, mark);
    }
  }

  // 장문인 머리 위 픽셀 ! / ? (노랑=새 의뢰, 초록=보고·보상)
  drawQuestMarker(ctx, sx, topY, mark) {
    const PAT = {
      "!": ["XXX", "XXX", "XXX", "XXX", "XXX", "...", "XXX", "XXX"],
      "?": [".XXX.", "XX.XX", "....X", "...XX", "..XX.", "..X..", ".....", "..X.."]
    };
    const pat = PAT[mark] || PAT["!"];
    const w = pat[0].length;
    const bob = Math.round(Math.sin(this.time * 4) * 2);
    const ox = sx - Math.floor(w / 2) - 1;
    const oy = topY - 14 + bob;
    ctx.fillStyle = "#1a0f12";
    for (let y = 0; y < pat.length; y++) {
      for (let x = 0; x < w; x++) {
        if (pat[y][x] !== "X") continue;
        ctx.fillRect(ox + x - 1, oy + y, 3, 1);
        ctx.fillRect(ox + x, oy + y - 1, 1, 3);
      }
    }
    ctx.fillStyle = mark === "?" ? "#7dff9a" : "#ffd83a";
    for (let y = 0; y < pat.length; y++) {
      for (let x = 0; x < w; x++) {
        if (pat[y][x] === "X") ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  drawDummy(ctx, camX) {
    const img = IMG.prop_dummy;
    if (!img) return;
    const d = this.dummy;
    const sx = Math.round(d.x - camX);
    this.drawShadow(ctx, sx, d.y, 16);
    ctx.save();
    ctx.translate(sx, d.y);
    ctx.rotate(d.wobble * 0.04);
    if (d.flash > 0) {
      this.drawFlashedImage(ctx, img, 0, 0, 64, 64, -28, -58, 56, 60);
    } else {
      ctx.drawImage(img, -28, -58, 56, 60);
    }
    ctx.restore();
  }

  // 리틀 네임드 발밑 금빛 원 — 픽셀 타원 링 (스프라이트 확대 없음)
  drawLittleNamedAura(ctx, sx, y) {
    const rx = 20, ry = 6;
    const pulse = 0.75 + 0.25 * Math.sin(this.time * 5);
    ctx.fillStyle = `rgba(255, 196, 64, ${0.16 * pulse})`;
    for (let dy = -ry; dy <= ry; dy++) {
      const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
      ctx.fillRect(Math.round(sx) - w, Math.round(y) + dy, w * 2 + 1, 1);
    }
    for (let a = 0; a < 48; a++) {
      const th = (a / 48) * Math.PI * 2;
      const px = Math.round(sx + Math.cos(th) * rx);
      const py = Math.round(y + Math.sin(th) * ry);
      ctx.fillStyle = a % 6 < 3 ? "#ffd45a" : "#fff1b8";
      ctx.fillRect(px, py, 1, 1);
    }
  }

  // 종남파 한 장짜리 도트 그리기 (원본 1:1, 확대 없음)
  drawJongnamSprite(ctx, e, sx) {
    let key = e.sprite;
    let footY = null;
    let ox = 0, oy = 0;
    const meta = SPRITE_META[e.sprite];
    footY = meta ? meta.footY : 91;
    if (e.jongnamLord && e.state === "attack" && e.hitDone) {
      if (e.attackType === 2) { key = "jongnam_lord_atk2"; footY = 118; }
      else { key = "jongnam_lord_atk1"; footY = 123; }
    }
    const img = IMG[key];
    if (!img) return;
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    // 한 장짜리라 걸을 때는 살짝 들썩이고, 일반 공격은 앞으로 살짝 내딛는다
    if (e.state !== "attack" && e.anim === "walk") oy = -Math.abs(Math.round(Math.sin(this.time * 12 + e.homeX) * 2));
    if (e.state === "attack" && !e.jongnamLord) {
      const total = 0.48;
      const prog = clamp(1 - e.stateT / total, 0, 1);
      ox = e.dir * Math.round(Math.sin(prog * Math.PI) * (e.sprite === "jongnam_hound" ? 10 : 6));
    }
    if (e.jongnamLord && e.state === "attack" && e.hitDone && e.attackType === 2) {
      const prog = clamp(e.leapProg || 0, 0, 1);
      oy = -Math.round(Math.sin(Math.min(1, prog / 0.42) * Math.PI) * (prog < 0.42 ? 34 : 0));
      if (prog >= 0.42) oy = 0;
    }
    if (e.jongnamLord && e.state === "attack" && !e.hitDone && e.attackType === 2) {
      oy = 2; // 몸을 살짝 낮추고 뛰어오를 준비
    }
    const dx = Math.round(sx + ox - w / 2);
    const dy = Math.round(e.y - footY + oy);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(sx + ox), 0);
    if (e.dir < 0) ctx.scale(-1, 1);
    ctx.translate(-Math.round(sx + ox), 0);
    if (e.flashT > 0) this.drawFlashedImage(ctx, img, 0, 0, w, h, dx, dy, w, h);
    else ctx.drawImage(img, dx, dy, w, h);
    ctx.restore();
  }

  drawEnemy(ctx, e, camX) {
    const sx = Math.round(e.x - camX);
    if (sx < -120 || sx > CANVAS_W + 120) return;
    const jn = typeof e.sprite === "string" && e.sprite.startsWith("jongnam_");
    this.drawShadow(ctx, sx, e.y, e.isBoss ? 38 : e.sprite === "jongnam_hound" ? 22 : 18);
    if (e.littleNamed) this.drawLittleNamedAura(ctx, sx, e.y);
    if (jn) this.drawJongnamSprite(ctx, e, sx);
    else this.drawSheetChar(ctx, e.sprite, e.anim, e.frame, sx, e.y, e.dir, e.flashT > 0, 1.0);
    if (jn) this.drawJongnamTelegraph(ctx, e, sx);
    else this.drawNamedTelegraph(ctx, e, sx);

    if (!e.isBoss && (e.hp < e.maxHp || e.littleNamed)) {
      const bw = 40;
      const bx = Math.round(sx - bw / 2);
      const by = e.y - (e.sprite === "jongnam_hound" ? 50 : e.sprite === "jongnam_elder" ? 80 : 72);
      if (e.littleNamed) {
        ctx.fillStyle = "#f2c14e";
        ctx.fillRect(bx - 2, by - 2, bw + 4, 1);
        ctx.fillRect(bx - 2, by + 4, bw + 4, 1);
        ctx.fillRect(bx - 2, by - 2, 1, 7);
        ctx.fillRect(bx + bw + 1, by - 2, 1, 7);
      }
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
      this.drawShadow(ctx, sx, p.y, 17);
      this.drawSheetChar(ctx, tier, p.anim, p.frame, sx, p.y, p.dir, p.flashT > 0, 1.0);
      this.drawEquippedSword(ctx, meta, p, sx);
      ctx.restore();
      return;
    }

    this.drawShadow(ctx, sx, p.y, 17);
    if (p.violetAuraT > 0 && IMG.fx_violet_aura) {
      const pulse = 1 + Math.sin(this.time * 9) * 0.08;
      const sz = Math.round(74 * pulse);
      ctx.save();
      ctx.translate(sx, Math.round(p.y - 34));
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.65;
      const auraImg = this.getSwordTintedVfx("fx_violet_aura", this.getActiveSwordColor()) || IMG.fx_violet_aura;
      ctx.drawImage(auraImg, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }
    this.drawSheetChar(ctx, tier, p.anim, p.frame, sx, p.y, p.dir, p.flashT > 0, 1.0);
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

    let angle = 0;
    const isAtk = typeof p.anim === "string" && p.anim.startsWith("attack");
    if (isAtk) {
      const table = (meta.handAnchor.swordAngle && meta.handAnchor.swordAngle[p.anim]) || null;
      angle = table ? table[Math.min(p.frame, table.length - 1)] : 0;
    } else if (p.anim === "walk") {
      angle = Math.sin(p.frame * 1.05) * 0.12 + 0.06;
    } else {
      angle = Math.sin(this.time * 3.2) * 0.04 + 0.05;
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

  drawSheetChar(ctx, key, anim, frame, sx, y, dir, flash, scale = 1.0) {
    const img = IMG[key];
    const meta = SPRITE_META[key];
    if (!img || !meta) return;
    const row = meta.rowIndex[anim] ?? 0;
    const srcX = frame * meta.cellW;
    const srcY = row * meta.cellH;
    const dw = Math.round(meta.cellW * scale);
    const dh = Math.round(meta.cellH * scale);
    const ax = Math.round(meta.anchorX * scale);
    const fy = Math.round(meta.footY * scale);

    ctx.save();
    ctx.translate(Math.round(sx), Math.round(y));
    if (dir < 0) ctx.scale(-1, 1);
    if (flash) {
      this.drawFlashedImage(ctx, img, srcX, srcY, meta.cellW, meta.cellH, -ax, -fy, dw, dh);
    } else {
      ctx.drawImage(img, srcX, srcY, meta.cellW, meta.cellH, -ax, -fy, dw, dh);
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

  drawTintedSprite(img, tintColor) {
    const tc = this.tintCtx;
    const w = img.width || 64;
    const h = img.height || 64;
    tc.clearRect(0, 0, 96, 96);
    tc.globalCompositeOperation = "source-over";
    tc.drawImage(img, 0, 0, w, h);
    tc.globalCompositeOperation = "source-atop";
    tc.fillStyle = tintColor;
    tc.fillRect(0, 0, w, h);
    tc.globalCompositeOperation = "source-over";
    return { canvas: this.tintCanvas, w, h };
  }

  drawVfx(ctx, camX) {
    for (const fx of this.fxList) {
      const img = IMG[fx.fxKey];
      if (!img) continue;
      const t = 1 - fx.life / fx.maxLife;
      const alpha = t < 0.25 ? 1 : clamp(1 - (t - 0.25) / 0.75, 0, 1);
      const sz = Math.round(62 * fx.scale * (0.85 + t * 0.35));

      ctx.save();
      ctx.translate(Math.round(fx.x - camX), Math.round(fx.y));
      if (fx.dir < 0) ctx.scale(-1, 1);
      ctx.rotate(fx.rot + (fx.noSpin ? 0 : t * 0.45));
      ctx.globalAlpha = alpha;
      if (fx.skillVfx) {
        const tinted = this.getSwordTintedVfx(fx.fxKey, this.getActiveSwordColor()) || img;
        ctx.drawImage(tinted, -sz / 2, -sz / 2, sz, sz);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha * 0.35;
        ctx.drawImage(tinted, -sz / 2, -sz / 2, sz, sz);
      } else if (fx.isUnifiedSlash && fx.tintColor) {
        const tinted = this.drawTintedSprite(img, fx.tintColor);
        ctx.drawImage(tinted.canvas, 0, 0, tinted.w, tinted.h, -sz / 2, -sz / 2, sz, sz);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha * 0.45;
        ctx.drawImage(img, -sz * 0.42, -sz * 0.42, sz * 0.84, sz * 0.84);
      } else {
        ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha * 0.5;
        ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
      }
      ctx.restore();
    }

    for (const pr of this.projectiles) {
      const img = IMG[pr.fxKey || "fx_nakhwa"];
      if (!img) continue;
      const sz = Math.round(64 * (pr.scale || 1));
      ctx.save();
      ctx.translate(Math.round(pr.x - camX), Math.round(pr.y));
      if (pr.dir < 0) ctx.scale(-1, 1);
      ctx.rotate(pr.rot !== undefined ? pr.rot : 0.4);
      const pimg = pr.skillVfx ? (this.getSwordTintedVfx(pr.fxKey || "fx_nakhwa", this.getActiveSwordColor()) || img) : img;
      ctx.drawImage(pimg, -sz / 2, -sz / 2, sz, sz);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = pr.skillVfx ? 0.35 : 0.5;
      ctx.drawImage(pimg, -sz * 0.54, -sz * 0.54, sz * 1.08, sz * 1.08);
      ctx.restore();
    }
  }
}

import {
  expForNextLevel, ELIXIRS, ELIXIR_MAP, POTION_ITEMS, POTION_MAP,
  ALL_SWORDS, SWORDS, SWORD_MAP, RARITY_META, formatSwordPassives, swordSellPrice, swordRollLabel, swordWithRoll,
  SHARD_TYPES, SHARD_MAP, CRAFT_MATERIALS, CRAFT_MATERIAL_MAP, SKILLS, SKILL_SCROLLS, HUNTING_STAGES, HUNTING_REGIONS, QUESTS, STORY_SCRIPTS,
  gateText, skillGate, swordRealmGate
} from "./data.js?v=v2.04";
import { drawHeroPortrait } from "./assets.js?v=v2.04";

// 미지의 검 아이콘 (검은 실루엣 위에 물음표)
const MYSTERY_ICON = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges"><rect x="14" y="3" width="4" height="18" fill="#3a2a44" stroke="#8d78a0" stroke-width="1"/><rect x="9" y="21" width="14" height="3" fill="#5a3d2a"/><rect x="15" y="24" width="3" height="6" fill="#5a3d2a"/><text x="16" y="18" font-size="15" font-family="sans-serif" font-weight="bold" text-anchor="middle" fill="#e0c8ff">?</text></svg>');
import { SFX } from "./audio.js?v=v2.04";
import { MAPS } from "./maps.js?v=v2.04";

export class GameUI {
  constructor(engine) {
    this.engine = engine;
    this.lastTier = null;
    this.bannerTimer = null;
    this.storyQueue = [];
    this.storyIdx = 0;
    this.storyChar = 0;
    this.storyTimer = null;
    this.currentModal = null;
    this.bagTab = "swords";
    this.bagSelected = null;

    this.el = {
      hud: document.getElementById("hud"),
      portrait: document.getElementById("portrait-canvas"),
      lvBadge: document.getElementById("hud-lv-badge"),
      stage: document.getElementById("hud-stage"),
      hpFill: document.getElementById("hp-fill"),
      hpGhost: document.getElementById("hp-ghost"),
      hpText: document.getElementById("hp-text"),
      mpFill: document.getElementById("mp-fill"),
      mpText: document.getElementById("mp-text"),
      expFill: document.getElementById("exp-fill"),
      expText: document.getElementById("exp-text"),
      hudBreakthrough: document.getElementById("hud-breakthrough"),
      mapBadge: document.getElementById("map-badge"),
      questMini: document.getElementById("quest-mini"),
      silver: document.getElementById("hud-silver"),
      bossHud: document.getElementById("boss-hud"),
      bossName: document.getElementById("boss-name"),
      bossHpFill: document.getElementById("boss-hp-fill"),
      bossHpGhost: document.getElementById("boss-hp-ghost"),
      banner: document.getElementById("banner"),
      bannerSub: document.getElementById("banner-sub"),
      bannerTitle: document.getElementById("banner-title"),
      recallToast: document.getElementById("recall-toast"),
      touch: document.getElementById("touch-controls"),
      dpad: document.getElementById("dpad"),
      dpadInd: document.getElementById("dpad-ind"),
      ctxBtn: document.getElementById("btn-action"),
      quickHp: document.getElementById("quick-hp"),
      quickHpImg: document.getElementById("quick-hp-img"),
      quickHpName: document.getElementById("quick-hp-name"),
      quickMp: document.getElementById("quick-mp"),
      quickHpCnt: document.getElementById("quick-hp-cnt"),
      quickHpAuto: document.getElementById("quick-hp-auto"),
      quickMpCnt: document.getElementById("quick-mp-cnt"),
      storyLayer: document.getElementById("story-layer"),
      storyChapter: document.getElementById("story-chapter"),
      storySkip: document.getElementById("story-skip"),
      dlgBox: document.getElementById("dialogue-box"),
      dlgSpeaker: document.getElementById("dlg-speaker"),
      dlgText: document.getElementById("dlg-text"),
      modalBackdrop: document.getElementById("modal-backdrop"),
      modalTitle: document.getElementById("modal-title"),
      modalBody: document.getElementById("modal-body"),
      modalClose: document.getElementById("modal-close"),
      titleScreen: document.getElementById("title-screen"),
      btnContinue: document.getElementById("btn-continue"),
      btnNewgame: document.getElementById("btn-newgame"),
      btnRecall: document.getElementById("btn-recall"),
      btnBag: document.getElementById("btn-bag"),
      btnQuest: document.getElementById("btn-quest"),
      btnSound: document.getElementById("btn-sound"),
      btnPause: document.getElementById("btn-pause"),
    };

    this.actButtons = {};
    document.querySelectorAll(".act-btn").forEach((btn) => {
      const slotIdx = btn.dataset.slot !== undefined ? parseInt(btn.dataset.slot, 10) : undefined;
      this.actButtons[btn.dataset.act] = {
        btn,
        slotIdx,
        img: btn.querySelector("img"),
        lbl: btn.querySelector(".act-lbl"),
        mp: btn.querySelector(".act-mp"),
        cd: btn.querySelector(".act-cd"),
        sec: btn.querySelector(".act-sec"),
        lock: btn.querySelector(".act-lock")
      };
    });

    this.bindControls();
  }

  bindControls() {
    const dpad = this.el.dpad;
    let dpadPid = null;
    const updateDpad = (clientX, clientY) => {
      const r = dpad.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dead = r.width * 0.14;
      this.engine.input.left = dx < -dead;
      this.engine.input.right = dx > dead;
      this.engine.input.up = dy < -r.height * 0.24 && Math.abs(dy) > Math.abs(dx) * 0.8;

      const maxOff = r.width * 0.28;
      const ox = Math.max(-maxOff, Math.min(maxOff, dx));
      const oy = Math.max(-maxOff, Math.min(maxOff, dy));
      this.el.dpadInd.style.left = `calc(50% + ${ox}px)`;
      this.el.dpadInd.style.top = `calc(50% + ${oy}px)`;
    };
    const clearDpad = () => {
      dpadPid = null;
      dpad.classList.remove("active");
      this.engine.input.left = false;
      this.engine.input.right = false;
      this.engine.input.up = false;
    };

    dpad.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      dpadPid = e.pointerId;
      dpad.setPointerCapture(e.pointerId);
      dpad.classList.add("active");
      updateDpad(e.clientX, e.clientY);
    });
    dpad.addEventListener("pointermove", (e) => {
      if (e.pointerId !== dpadPid) return;
      e.preventDefault();
      updateDpad(e.clientX, e.clientY);
    });
    dpad.addEventListener("pointerup", (e) => { if (e.pointerId === dpadPid) clearDpad(); });
    dpad.addEventListener("pointercancel", (e) => { if (e.pointerId === dpadPid) clearDpad(); });

    for (const [actId, info] of Object.entries(this.actButtons)) {
      info.btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        info.btn.classList.add("pressed");
        const realAct = info.slotIdx !== undefined
          ? ((this.engine.state.skillSlots && this.engine.state.skillSlots[info.slotIdx]) || ("skill" + (info.slotIdx + 1)))
          : actId;
        this.engine.triggerAction(realAct);
      });
      const release = () => info.btn.classList.remove("pressed");
      info.btn.addEventListener("pointerup", release);
      info.btn.addEventListener("pointercancel", release);
      info.btn.addEventListener("pointerleave", release);
    }

    this.el.ctxBtn.addEventListener("click", () => this.engine.triggerContext());
    this.el.quickHp.addEventListener("click", () => this.engine.usePotion("hp"));
    this.el.quickMp.addEventListener("click", () => this.engine.usePotion("mp"));

    if (this.el.btnRecall) {
      this.el.btnRecall.addEventListener("click", () => this.engine.toggleRecall());
    }
    this.el.btnBag.addEventListener("click", () => this.openModal("bag"));
    this.el.btnQuest.addEventListener("click", () => this.openModal("quest"));
    this.el.btnPause.addEventListener("click", () => this.openModal("pause"));
    this.el.btnSound.addEventListener("click", () => {
      const muted = SFX.toggleMute();
      this.el.btnSound.classList.toggle("muted", muted);
    });

    this.el.modalClose.addEventListener("click", () => this.closeModal());
    this.el.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === this.el.modalBackdrop) this.closeModal();
    });

    this.el.dlgBox.addEventListener("click", () => this.advanceStory());
    this.el.storySkip.addEventListener("click", () => this.finishStory());
  }

  showGameplayChrome(show) {
    this.el.hud.classList.toggle("hidden", !show);
    this.el.touch.classList.toggle("hidden", !show);
  }

  hideTitle() {
    this.el.titleScreen.classList.add("hidden");
  }

  setContext(ctx) {
    if (ctx) {
      this.el.ctxBtn.textContent = ctx.label;
      this.el.ctxBtn.classList.remove("hidden");
    } else {
      this.el.ctxBtn.classList.add("hidden");
    }
  }

  showBanner(sub, title) {
    this.el.bannerSub.textContent = sub;
    this.el.bannerTitle.textContent = title;
    this.el.banner.classList.remove("hidden");
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      this.el.banner.classList.add("hidden");
    }, 1900);
  }

  // ===== STORY DIALOGUE =====
  startStory(script, onDone) {
    this.engine.mode = "story";
    this.engine.input.left = false;
    this.engine.input.right = false;
    this.storyQueue = script.lines || [];
    this.storyIdx = 0;
    this.storyOnDone = onDone || null;
    this.el.storyChapter.textContent = script.chapter || "매화재림";
    this.el.storyLayer.classList.remove("hidden");
    this.el.touch.classList.add("hidden");
    this.renderStoryLine();
  }

  renderStoryLine() {
    clearInterval(this.storyTimer);
    const line = this.storyQueue[this.storyIdx];
    if (!line) {
      this.finishStory();
      return;
    }
    this.el.dlgSpeaker.textContent = line.speaker;
    this.storyChar = 0;
    this.el.dlgText.textContent = "";
    this.storyTimer = setInterval(() => {
      this.storyChar += 2;
      this.el.dlgText.textContent = line.text.slice(0, this.storyChar);
      if (this.storyChar >= line.text.length) clearInterval(this.storyTimer);
    }, 24);
  }

  advanceStory() {
    const line = this.storyQueue[this.storyIdx];
    if (!line) return;
    SFX.playClick();
    if (this.storyChar < line.text.length) {
      clearInterval(this.storyTimer);
      this.storyChar = line.text.length;
      this.el.dlgText.textContent = line.text;
      return;
    }
    this.storyIdx++;
    this.renderStoryLine();
  }

  finishStory() {
    clearInterval(this.storyTimer);
    this.el.storyLayer.classList.add("hidden");
    this.engine.mode = "play";
    this.showGameplayChrome(true);
    const cb = this.storyOnDone;
    this.storyOnDone = null;
    if (cb) cb();
    this.syncHud();
  }

  // ===== 새로 시작 확인 =====
  openNewGameConfirm(onConfirm) {
    const box = document.getElementById("newgame-confirm");
    const ok = document.getElementById("newgame-confirm-ok");
    const cancel = document.getElementById("newgame-confirm-cancel");
    SFX.playClick();
    this.newGameConfirmOpen = true;
    box.classList.remove("hidden");
    const close = () => {
      box.classList.add("hidden");
      this.newGameConfirmOpen = false;
      ok.onclick = null;
      cancel.onclick = null;
    };
    cancel.onclick = () => { SFX.playClick(); close(); };
    ok.onclick = () => { SFX.playClick(); close(); onConfirm(); };
  }

  // ===== MODALS =====
  openModal(kind) {
    if (this.engine.mode === "title" || this.engine.mode === "story") return;
    SFX.playClick();
    this.currentModal = kind;
    this.engine.mode = "modal";
    this.engine.input.left = false;
    this.engine.input.right = false;
    this.el.modalBackdrop.classList.remove("hidden");
    const card = document.getElementById("modal-card");
    if (card) card.classList.toggle("stages-modal", kind === "stages");
    this.renderModal();
  }

  closeModal() {
    SFX.playClick();
    this.currentModal = null;
    this.el.modalBackdrop.classList.add("hidden");
    this.engine.mode = "play";
    this.syncHud();
  }

  rarityPillHtml(rarity) {
    const rm = RARITY_META[rarity] || RARITY_META["일반"];
    return `<span class="rarity-pill" style="color:${rm.color};background:${rm.bg};border-color:${rm.border}">${rm.label}</span>`;
  }

  // 검 공격력 + 옵션 표시: 보유 중이면 옵션 적용 수치와 (±N%), 아니면 기본 수치
  swordAtkHtml(sw, owned) {
    if (!owned) return `공격력 ${sw.atk}`;
    const pct = this.engine.getSwordRollPct(sw.id);
    const rs = this.engine.getRolledSword(sw.id) || sw;
    const cls = pct > 0 ? "opt-up" : pct < 0 ? "opt-down" : "opt-zero";
    return `공격력 ${rs.atk} <span class="sword-opt ${cls}">${swordRollLabel(pct)}</span>`;
  }

  renderBagModal(body) {
    const st = this.engine.state;
    const stage = this.engine.getCurrentStage();
    const codexPct = this.engine.getCodexBonusPct();
    this.el.modalTitle.textContent = "가방 · 검 도감";

    const items = [];
    if (this.bagTab === "swords") {
      for (const id of st.ownedSwords) {
        const sw = SWORD_MAP[id];
        if (!sw) continue;
        const eq = st.equippedSword === id;
        items.push({
          key: "sw_" + sw.id,
          icon: "./assets/swords/" + sw.id + ".png?v=v2.04",
          name: sw.name,
          rarity: sw.rarity,
          equipped: eq,
          qty: null,
          sub: `${this.swordAtkHtml(sw, true)} · ${formatSwordPassives(this.engine.getRolledSword(sw.id) || sw)}`,
          desc: sw.desc,
          actionLabel: eq ? "장착 중" : "장착",
          actionDisabled: eq,
          actionClass: eq ? "done" : "equip",
          onAction: () => { this.engine.craftOrEquipSword(sw.id); this.renderModal(); }
        });
      }
      for (const m of this.engine.getMysterySwords()) {
        items.push({
          key: "my_" + m.id,
          icon: MYSTERY_ICON,
          name: "미지의 검",
          rarity: "일반",
          mystery: true,
          qty: null,
          sub: "능력치 미확인 · 화산 대장간에서 확인 후 기존 검과 비교할 수 있어요",
          desc: "이미 가지고 있는 검이 또 떨어지면 미지의 검으로 보관됩니다. 화산 대장간의 미지의 검 탭에서 확인하면 어떤 검인지 알 수 있고, 기존 검과 나란히 비교해 남길 검을 고를 수 있습니다.",
          actionLabel: null,
          actionDisabled: true,
          actionClass: "done",
          onAction: null
        });
      }
    } else if (this.bagTab === "consumables") {
      for (const pot of POTION_ITEMS) {
        const cnt = pot.id === "mp_potion" ? (st.mpPotions || 0) : this.engine.getHpPotionCount(pot.id);
        items.push({
          key: "pot_" + pot.id,
          icon: "./assets/items/" + pot.icon + ".png?v=v2.04",
          name: pot.name,
          rarity: pot.rarity || "일반",
          qty: cnt,
          unowned: cnt <= 0,
          sub: pot.healHp ? `체력 +${pot.healHp} 회복 · 보유 ${cnt}개` : `내공 +${pot.healMp} 회복 · 보유 ${cnt}개`,
          desc: pot.desc,
          actionLabel: "사용",
          actionDisabled: cnt <= 0,
          actionClass: "equip",
          onAction: () => { if (this.engine.usePotion(pot.id)) this.renderModal(); }
        });
      }
      for (const el of ELIXIRS) {
        const used = st.elixirsUsed[el.id] || 0;
        const owned = (st.elixirsOwned && st.elixirsOwned[el.id]) || 0;
        const shards = st.elixirShards[el.id] || 0;
        const egate = this.engine.elixirGateStatus(el.id);
        const canCraft = egate.met && shards >= el.shardsNeed && st.silver >= el.silverNeed;
        items.push({
          key: "el_" + el.id,
          icon: "./assets/items/" + el.icon + ".png?v=v2.04",
          name: el.name + " (영약)",
          rarity: el.tier === 1 ? "희귀" : el.tier === 2 ? "영웅" : "전설",
          qty: owned,
          unowned: owned <= 0,
          sub: `보유 ${owned}개 · 복용 ${used}회 · 조각 ${shards}/${el.shardsNeed} · 은량 ${el.silverNeed}` + (egate.met ? "" : ` · 조합 조건: ${egate.text}`),
          desc: el.desc + `<br><span class="bag-detail-line"><b>경지 돌파</b> 보관한 영약은 아래 경지 돌파에 사용됩니다.</span>`,
          actionLabel: owned > 0 ? "복용" : egate.met ? "조합" : "잠김",
          actionDisabled: owned > 0 ? false : !canCraft,
          actionClass: "",
          onAction: () => { const ok = owned > 0 ? this.engine.useElixir(el.id) : this.engine.craftElixir(el.id); if (ok) this.renderModal(); },
          secondLabel: owned > 0 ? "조합" : null,
          secondDisabled: !canCraft,
          onSecond: () => { if (this.engine.craftElixir(el.id)) this.renderModal(); }
        });
      }
    } else if (this.bagTab === "materials") {
      // v12 검 제작 재료 6종
      const matRarity = { mat_jongnam_jade: "희귀", mat_iron_ore: "일반", mat_whetstone: "일반", mat_plum_sap: "희귀", mat_fire_coal: "희귀", mat_tiger_fang: "영웅", mat_star_crystal: "영웅" };
      for (const m of CRAFT_MATERIALS) {
        const cnt = (st.materials && st.materials[m.id]) || 0;
        const usedBy = ALL_SWORDS.filter((sw) => sw.obtain === "craft" && sw.materials && sw.materials[m.id])
          .map((sw) => sw.name + " " + sw.materials[m.id] + "개");
        items.push({
          key: "mat_" + m.id,
          icon: m.icon + "?v=v2.04",
          name: m.name,
          rarity: matRarity[m.id] || "일반",
          qty: cnt,
          unowned: cnt <= 0,
          matSlot: true,
          sub: "제작 재료 · 보유 " + cnt + "개",
          desc: m.desc + '<br><span class="bag-detail-line"><b>획득처</b> ' + m.stageHint + '</span><br><span class="bag-detail-line"><b>제작 사용처</b> ' + usedBy.join(" · ") + '</span>'
        });
      }
      for (const sh of SHARD_TYPES) {
        const cnt = st.shards[sh.id] || 0;
        items.push({
          key: "sh_" + sh.id,
          icon: "./assets/items/icon_shard_sword.png?v=v2.04",
          name: sh.name,
          rarity: sh.id === "shard_steel" ? "일반" : sh.id === "shard_plum" ? "희귀" : "영웅",
          qty: cnt,
          unowned: cnt <= 0,
          sub: `보유 ${cnt}개 · 획득: ${sh.stageHint}`,
          desc: "대장간에서 상위 명검을 벼리는 데 사용하는 검조각."
        });
      }
      for (const el of ELIXIRS) {
        const cnt = st.elixirShards[el.id] || 0;
        items.push({
          key: "elsh_" + el.id,
          icon: "./assets/items/" + el.icon + ".png?v=v2.04",
          name: el.shardName,
          rarity: el.tier === 1 ? "희귀" : el.tier === 2 ? "영웅" : "전설",
          qty: cnt,
          unowned: cnt <= 0,
          sub: `보유 ${cnt}/${el.shardsNeed}개 · 획득: ${el.dropHint}`,
          desc: `${el.name} 조합 재료. 상점이나 가방에서 영약으로 조합할 수 있다.`
        });
      }
      for (const sk of SKILL_SCROLLS) {
        if (!sk.needScroll) continue;
        const cnt = st.skillPages[sk.pageId] || 0;
        const learned = st.unlockedSkills.includes(sk.id);
        items.push({
          key: "pg_" + sk.pageId,
          icon: sk.scrollIcon ? "./assets/items/" + sk.scrollIcon + ".png?v=v2.04" : "./assets/ui/" + sk.icon + ".png?v=v2.04",
          name: sk.pageName,
          rarity: "영웅",
          qty: cnt,
          unowned: cnt <= 0 && !learned,
          sub: learned ? "전수 완료" : `보유 ${cnt}/${sk.pagesNeed}장 · 획득: ${sk.dropHint}` + (this.engine.skillGateStatus(sk.id).met ? "" : ` · 습득 조건: ${this.engine.skillGateStatus(sk.id).text}`),
          desc: `장문인 현종에게 가져가면 ${sk.name} 무공을 전수받는다.`
        });
      }
    } else if (this.bagTab === "skills") {
      const slots = st.skillSlots || ["skill1", "skill2", "skill3"];
      const sc = this.engine.getSkillScale();
      for (const sk of SKILL_SCROLLS) {
        const learned = this.engine.isSkillUnlocked(sk.id);
        const eqIdx = slots.indexOf(sk.id);
        const have = sk.pageId ? (st.skillPages[sk.pageId] || 0) : 0;
        const gate = this.engine.skillGateStatus(sk.id);
        const pending = (st.pendingSkills || []).includes(sk.id);
        const canLearn = !learned && sk.needScroll && have >= sk.pagesNeed && gate.met;
        const scaledCd = this.engine.getScaledSkillCd(sk.id).toFixed(1);
        const gateSuffix = gate.met ? "" : ` · 습득 조건: ${gate.text}`;
        const subText = learned
          ? (eqIdx >= 0 ? `전투 슬롯 ${eqIdx + 1} 장착 중` : "습득 완료") + ` · 내공 ${sk.mp} · 재사용 ${scaledCd}초`
          : pending
            ? `의뢰 비급 전수 받음 · ${gate.text} (채우면 자동 습득)`
            : sk.needQuest
              ? `해금 조건: ${sk.questLabel}${gateSuffix}`
              : `${sk.pageName} ${have}/${sk.pagesNeed}장 (${sk.dropHint})${gateSuffix}`;
        items.push({
          key: "sk_" + sk.id,
          icon: "./assets/ui/" + sk.icon + ".png?v=v2.04",
          name: sk.name,
          rarity: sk.id === "skill8" ? "신화" : (sk.id === "skill6" || sk.id === "skill7") ? "전설" : (sk.id === "skill3" || sk.id === "skill4" || sk.id === "skill5") ? "영웅" : "희귀",
          equipped: eqIdx >= 0,
          unowned: !learned,
          qty: eqIdx >= 0 ? ("S" + (eqIdx + 1)) : null,
          sub: subText,
          desc: sk.desc + (sk.isBuff ? "" : ` (현재 ${sc.stage}단계 위력 ${(sk.mult * sc.powerMult).toFixed(2)}배)`),
          skillId: sk.id,
          learned,
          canLearn,
          actionLabel: canLearn ? "비급 전수 받기" : null,
          actionClass: "",
          onAction: canLearn ? () => { this.engine.learnSkillFromElder(sk.id); this.renderModal(); } : null
        });
      }
    } else if (this.bagTab === "codex") {
      for (const sw of ALL_SWORDS) {
        const owned = st.ownedSwords.includes(sw.id);
        const found = this.engine.getDiscoveredSwords().includes(sw.id);
        const eq = st.equippedSword === sw.id;
        items.push({
          key: "cx_" + sw.id,
          icon: "./assets/swords/" + sw.id + ".png?v=v2.04",
          name: sw.name,
          rarity: sw.rarity,
          equipped: eq,
          unowned: !found,
          qty: null,
          sub: `${this.swordAtkHtml(sw, owned)} · ${formatSwordPassives(owned ? (this.engine.getRolledSword(sw.id) || sw) : sw)} · 획득: ${sw.sourceHint}${swordRealmGate(sw) > 1 ? ` · <b class="gate-tag">${gateText(swordRealmGate(sw))}</b>` : ""}${(st.pendingSwords || []).includes(sw.id) ? " · 의뢰 보상 보관 중" : ""}${found && !owned ? " · 판매함 (다시 얻을 수 있음)" : ""}`,
          desc: sw.desc,
          actionLabel: eq ? "장착 중" : owned ? "장착" : null,
          actionDisabled: eq,
          actionClass: eq ? "done" : "equip",
          onAction: owned && !eq ? () => { this.engine.craftOrEquipSword(sw.id); this.renderModal(); } : null
        });
      }
    }

    if (!items.find((it) => it.key === this.bagSelected)) {
      this.bagSelected = items[0] ? items[0].key : null;
    }
    const sel = items.find((it) => it.key === this.bagSelected) || null;

    body.innerHTML = `
      <div class="bag-summary">
        <span class="bag-summary-chip">Lv.${st.level} <b>${stage.stage}단계 ${stage.title}</b></span>
        <span class="bag-summary-chip">체력 <b>${this.engine.getMaxHp()}</b></span>
        <span class="bag-summary-chip">내공 <b>${this.engine.getMaxMp()}</b></span>
        <span class="bag-summary-chip">공격력 <b>${this.engine.getAttackPower()}</b></span>
        <span class="bag-summary-chip"><img src="./assets/items/icon_silver.png?v=v2.04" /><b>${st.silver}</b></span>
        <span class="bag-summary-chip">도감 <b>${this.engine.getDiscoveredSwords().length}/${ALL_SWORDS.length}</b> (공격 +${codexPct}%)</span>
      </div>
      <div class="bag-tabs">
        <button class="bag-tab ${this.bagTab === "swords" ? "active" : ""}" data-btab="swords" type="button">보유 검 (${st.ownedSwords.length})${this.engine.getMysterySwords().length ? " · 미지의 검 " + this.engine.getMysterySwords().length : ""}</button>
        <button class="bag-tab ${this.bagTab === "consumables" ? "active" : ""}" data-btab="consumables" type="button">소모품·영단</button>
        <button class="bag-tab ${this.bagTab === "materials" ? "active" : ""}" data-btab="materials" type="button">재료·비급</button>
        <button class="bag-tab ${this.bagTab === "skills" ? "active" : ""}" data-btab="skills" type="button">무공 (8종)</button>
        <button class="bag-tab ${this.bagTab === "codex" ? "active" : ""}" data-btab="codex" type="button">검 도감 (${this.engine.getDiscoveredSwords().length}/${ALL_SWORDS.length})</button>
      </div>
      ${this.bagTab === "consumables" ? '<div id="realm-panel" class="realm-panel"></div>' : ""}
      <div class="bag-grid" id="bag-grid"></div>
      <div class="bag-detail" id="bag-detail"></div>
    `;
    if (this.bagTab === "consumables") this.renderRealmPanel(body.querySelector("#realm-panel"));

    body.querySelectorAll(".bag-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        SFX.playClick();
        this.bagTab = btn.dataset.btab;
        this.bagSelected = null;
        this.renderModal();
      });
    });

    const grid = body.querySelector("#bag-grid");
    if (items.length === 0) {
      grid.innerHTML = '<div class="bag-empty">보유한 항목이 없습니다.</div>';
    } else {
      for (const it of items) {
        const slot = document.createElement("button");
        slot.type = "button";
        slot.className = "bag-slot rarity-" + it.rarity + (it.unowned ? " unowned" : "") + (it.mystery ? " mystery" : "") + (it.matSlot ? " mat-slot" : "") + (sel && sel.key === it.key ? " selected" : "");
        slot.title = it.name;
        slot.innerHTML =
          (it.equipped ? '<span class="bag-eq-tag">장착</span>' : "") +
          '<img src="' + it.icon + '" alt="' + it.name + '" />' +
          (it.qty !== null && it.qty !== undefined ? '<span class="bag-qty">' + it.qty + "</span>" : "");
        slot.addEventListener("click", () => {
          SFX.playClick();
          this.bagSelected = it.key;
          this.renderModal();
        });
        grid.appendChild(slot);
      }
    }

    const detail = body.querySelector("#bag-detail");
    if (sel) {
      detail.innerHTML = `
        <div class="bag-detail-icon"><img src="${sel.icon}" alt="${sel.name}" /></div>
        <div class="bag-detail-info">
          <div class="bag-detail-head">${sel.name} ${this.rarityPillHtml(sel.rarity)}</div>
          <div class="bag-detail-sub">${sel.sub}</div>
          <div class="bag-detail-desc">${sel.desc}</div>
        </div>
        ${sel.actionLabel || sel.secondLabel ? `<div class="bag-act-col">${sel.actionLabel ? `<button id="bag-act-btn" class="item-act-btn ${sel.actionClass || ""}" ${sel.actionDisabled ? "disabled" : ""} type="button">${sel.actionLabel}</button>` : ""}${sel.secondLabel ? `<button id="bag-act-btn2" class="item-act-btn" ${sel.secondDisabled ? "disabled" : ""} type="button">${sel.secondLabel}</button>` : ""}</div>` : ""}
      `;
      if (sel.secondLabel && sel.onSecond && !sel.secondDisabled) {
        const b2 = detail.querySelector("#bag-act-btn2");
        if (b2) b2.addEventListener("click", sel.onSecond);
      }
      if (sel.actionLabel && sel.onAction && !sel.actionDisabled) {
        detail.querySelector("#bag-act-btn").addEventListener("click", sel.onAction);
      }
    } else {
      detail.innerHTML = '<div class="bag-detail-desc">아이콘을 터치해 상세 정보를 확인하세요.</div>';
    }
  }

  renderSmithMystery(list, st) {
    const eng = this.engine;
    const mysteries = eng.getMysterySwords();
    const note = document.createElement("div");
    note.className = "sell-note";
    note.textContent = mysteries.length
      ? "확인하기를 누르면 어떤 검인지 알 수 있습니다. 같은 검을 가지고 있으면 기존 검과 나란히 비교해 남길 검을 고르고, 나머지 한 자루는 은량을 받고 판매합니다."
      : "보관 중인 미지의 검이 없습니다. 이미 가진 검이 또 떨어지면 이곳에 미지의 검으로 보관됩니다.";
    list.appendChild(note);
    for (const m of mysteries) {
      const owns = eng.ownsMysteryBase(m.id);
      const card = document.createElement("div");
      card.className = "item-card mystery-card";
      card.dataset.mid = m.id;
      card.innerHTML = `
        <div class="item-icon"><img src="${MYSTERY_ICON}" alt="미지의 검" /></div>
        <div class="item-info">
          <div class="item-title">미지의 검</div>
          <div class="item-desc">능력치 미확인 · ${owns ? "확인하면 기존 검과 비교할 수 있어요" : "확인하면 바로 보유 검이 됩니다"}</div>
        </div>
        <button class="item-act-btn equip" type="button">확인하기</button>
      `;
      card.querySelector("button").addEventListener("click", () => {
        SFX.playClick();
        if (eng.ownsMysteryBase(m.id)) {
          this.smithCompareId = m.id;
          this.renderModal();
        } else if (eng.confirmMysterySword(m.id)) {
          this.renderModal();
        }
      });
      list.appendChild(card);
    }
  }

  mysterySideHtml(label, sw, pct, higher, equipped) {
    const rs = swordWithRoll(sw, pct);
    const cls = pct > 0 ? "opt-up" : pct < 0 ? "opt-down" : "opt-zero";
    return `
      <div class="cmp-side ${higher ? "cmp-higher" : ""}">
        <div class="cmp-label">${label}${equipped ? ' <span class="sell-eq">장착 중</span>' : ""}${higher ? ' <span class="cmp-badge">더 높음</span>' : ""}</div>
        <div class="cmp-icon"><img src="./assets/swords/${sw.id}.png?v=v2.04" alt="${sw.name}" /></div>
        <div class="cmp-name">${sw.name} ${this.rarityPillHtml(sw.rarity)}</div>
        <div class="cmp-atk">공격력 ${rs.atk} <span class="sword-opt ${cls}">${swordRollLabel(pct)}</span></div>
        <div class="cmp-pass">${formatSwordPassives(rs)}</div>
      </div>
    `;
  }

  renderSmithCompare(list, st) {
    const eng = this.engine;
    const info = eng.getMysteryCompareInfo(this.smithCompareId);
    if (!info || !info.owned) { this.smithCompareId = null; this.renderModal(); return; }
    const sw = SWORD_MAP[info.swordId];
    const oldAtk = swordWithRoll(sw, info.oldPct).atk;
    const newAtk = swordWithRoll(sw, info.newPct).atk;
    const eq = st.equippedSword === sw.id;
    const wrap = document.createElement("div");
    wrap.className = "cmp-wrap";
    wrap.innerHTML = `
      <div class="cmp-head">
        <span>미지의 검 확인 결과 · 남길 검을 골라 주세요</span>
        <button class="cmp-back" type="button">목록으로</button>
      </div>
      <div class="cmp-row">
        ${this.mysterySideHtml("기존 보유 검", sw, info.oldPct, oldAtk > newAtk, eq)}
        <div class="cmp-vs">비교</div>
        ${this.mysterySideHtml("새로 확인한 검", sw, info.newPct, newAtk > oldAtk, false)}
      </div>
      <div class="cmp-actions">
        <button class="cmp-btn cmp-keep" type="button"><b>기존 검 유지</b><small>새 검 판매 +${info.sellPrice} 은량</small></button>
        <button class="cmp-btn cmp-take" type="button"><b>새 검 선택</b><small>기존 검 판매 +${info.sellPrice} 은량</small></button>
      </div>
    `;
    wrap.querySelector(".cmp-back").addEventListener("click", () => {
      SFX.playClick();
      this.smithCompareId = null;
      this.renderModal();
    });
    wrap.querySelector(".cmp-keep").addEventListener("click", () => {
      if (eng.resolveMysteryCompare(info.mysteryId, true)) { this.smithCompareId = null; this.renderModal(); }
    });
    wrap.querySelector(".cmp-take").addEventListener("click", () => {
      if (eng.resolveMysteryCompare(info.mysteryId, false)) { this.smithCompareId = null; this.renderModal(); }
    });
    list.appendChild(wrap);
  }

  renderSmithSell(list, st) {
    const eng = this.engine;
    const mysteries = eng.getMysterySwords();
    const lastOne = st.ownedSwords.length <= 1 && mysteries.length === 0;
    const note = document.createElement("div");
    note.className = "sell-note";
    note.textContent = "가진 검을 팔면 은량을 받고, 검 도감 기록은 그대로 남습니다. 판 검은 제작·상점·사냥터 드롭으로 다시 얻을 수 있고, 다시 얻을 때 옵션을 새로 뽑습니다. 이미 가진 검이 또 떨어지면 미지의 검이 되며, 미지의 검 탭에서 확인할 수 있습니다.";
    list.appendChild(note);
    const owned = st.ownedSwords.map((id) => SWORD_MAP[id]).filter(Boolean);
    for (const sw of owned) {
      const eq = st.equippedSword === sw.id;
      const price = swordSellPrice(sw);
      const card = document.createElement("div");
      card.className = "item-card" + (eq ? " equipped" : "");
      card.innerHTML = `
        <div class="item-icon"><img src="./assets/swords/${sw.id}.png?v=v2.04" alt="${sw.name}" /></div>
        <div class="item-info">
          <div class="item-title">${sw.name} ${this.rarityPillHtml(sw.rarity)}${eq ? ' <span class="sell-eq">장착 중</span>' : ""}${eng.mysteryCountFor(sw.id) ? ' <span class="mystery-badge">미지의 검 ' + eng.mysteryCountFor(sw.id) + '개</span>' : ""}</div>
          <div class="item-desc">${this.swordAtkHtml(sw, true)}</div>
          <div class="item-cost">판매가 은량 ${price}${lastOne ? " · 1자루뿐이라 판매 불가" : ""}</div>
        </div>
        <button class="item-act-btn sell" ${lastOne ? "disabled" : ""} type="button">${lastOne ? "판매 불가" : "판매"}</button>
      `;
      if (!lastOne) {
        card.querySelector("button").addEventListener("click", () => {
          if (eng.sellSword(sw.id)) this.renderModal();
        });
      }
      list.appendChild(card);
    }
    // 팔았지만 되풀이해 얻을 곳이 없는 검 (기본 지급·의뢰 보상·도감 보상)
    const lost = eng.getDiscoveredSwords().filter((id) => eng.canReacquireAtForge(id)).map((id) => SWORD_MAP[id]).filter(Boolean);
    const soldDrop = eng.getDiscoveredSwords().filter((id) => !st.ownedSwords.includes(id) && SWORD_MAP[id] && !eng.canReacquireAtForge(id)).map((id) => SWORD_MAP[id]);
    if (lost.length || soldDrop.length) {
      const h = document.createElement("div");
      h.className = "sell-note";
      h.textContent = "다시 얻을 수 있는 검";
      list.appendChild(h);
    }
    for (const sw of lost) {
      const price = eng.reacquirePrice(sw.id);
      const can = st.silver >= price;
      const card = document.createElement("div");
      card.className = "item-card";
      card.innerHTML = `
        <div class="item-icon"><img src="./assets/swords/${sw.id}.png?v=v2.04" alt="${sw.name}" /></div>
        <div class="item-info">
          <div class="item-title">${sw.name} ${this.rarityPillHtml(sw.rarity)}</div>
          <div class="item-desc">기본 공격력 ${sw.atk} · 다시 얻으면 옵션을 새로 뽑습니다</div>
          <div class="item-cost">다시 얻기 은량 ${price}</div>
        </div>
        <button class="item-act-btn" ${can ? "" : "disabled"} type="button">다시 얻기</button>
      `;
      if (can) {
        card.querySelector("button").addEventListener("click", () => {
          if (eng.reacquireSword(sw.id)) this.renderModal();
        });
      }
      list.appendChild(card);
    }
    for (const sw of soldDrop) {
      const where = sw.obtain === "craft" ? "검 제작에서 다시 만들 수 있음" : sw.obtain === "shop" ? "약방 상점에서 다시 살 수 있음" : "사냥터에서 다시 얻을 수 있음";
      const card = document.createElement("div");
      card.className = "item-card";
      card.innerHTML = `
        <div class="item-icon"><img src="./assets/swords/${sw.id}.png?v=v2.04" alt="${sw.name}" /></div>
        <div class="item-info">
          <div class="item-title">${sw.name} ${this.rarityPillHtml(sw.rarity)}</div>
          <div class="item-desc">판매함 · ${where}</div>
        </div>
      `;
      list.appendChild(card);
    }
  }


  // ===== 경지 1~10단계 돌파 (영약) =====
  renderRealmPanel(panel) {
    if (!panel) return;
    const st = this.engine.state;
    const info = this.engine.getRealmAdvanceStatus();
    const cur = info.cur;
    const dots = Array.from({ length: 10 }, (_, i) => `<span class="realm-dot ${i + 1 < info.realm ? "done" : i + 1 === info.realm ? "cur" : ""}">${i + 1}</span>`).join("");
    let right = "";
    let btn = "";
    let note = "";
    if (info.maxRealm) {
      right = `<span class="realm-next">최고 경지 도달</span>`;
      note = `<span class="realm-note ok">모든 경지를 돌파했습니다.</span>`;
    } else {
      const nx = info.next;
      right = `<span class="realm-arrow">→</span><span class="realm-next">${nx.stage}단계 · ${nx.title}</span>`;
      const lvChip = `<span class="realm-req ${info.levelOk ? "met" : "lack"}">Lv.${info.reqLevel} ${info.levelOk ? "충족" : "필요"} (현재 Lv.${st.level})</span>`;
      const elChips = info.reqs.map((r) => `<span class="realm-req ${r.met ? "met" : "lack"}"><img src="./assets/items/${r.icon}.png?v=v2.04" alt="${r.name}" />${r.name} ${r.have}/${r.need}</span>`).join("");
      note = lvChip + elChips;
      const label = !info.levelOk ? `Lv.${info.reqLevel} 필요` : !info.elixirOk ? "영약 부족" : "경지 돌파";
      btn = `<button id="realm-advance-btn" class="item-act-btn realm-btn" ${info.canAdvance ? "" : "disabled"} type="button">${label}</button>`;
    }
    const bonus = info.maxRealm ? "" : `<span class="realm-bonus">돌파 보너스: 체력 +${info.next.hpBonus - cur.hpBonus} · 내공 +${info.next.mpBonus - cur.mpBonus} · 공격력 +${info.next.atkBonus - cur.atkBonus} · 무공 강화</span>`;
    const penalty = info.penalized ? `<div class="realm-penalty">경지 미돌파 상태 · 경험치 30% 감소 적용 중 (돌파하면 바로 해제)</div>` : "";
    panel.innerHTML = `
      <div class="realm-row">
        <div class="realm-main">
          <div class="realm-line"><span class="realm-label">경지</span><span class="realm-cur">${cur.stage}단계 · ${cur.title}</span>${right}<span class="realm-dots">${dots}</span></div>
          <div class="realm-reqs">${note}${bonus}</div>
        </div>
        ${btn}
      </div>
      ${penalty}
    `;
    const b = panel.querySelector("#realm-advance-btn");
    if (b) b.addEventListener("click", () => {
      if (this.engine.advanceRealm()) this.renderModal();
    });
  }

  renderModal() {
    const st = this.engine.state;
    const stage = this.engine.getCurrentStage();
    const body = this.el.modalBody;
     body.innerHTML = "";
     body.classList.remove("smith-comparing");

    if (this.currentModal === "bag") {
      this.renderBagModal(body);
      return;
    }

    if (this.currentModal === "elder") {
      this.el.modalTitle.textContent = "장문인 현종 · 의뢰와 무공 전수";
      if (!this.elderTab) this.elderTab = "quests";
      const eng = this.engine;
      const curIdx = eng.currentQuestIndex();
      const curStatus = eng.questStatus(curIdx);
      const badge = curStatus === "offer" ? ' <span class="tab-mark offer">!</span>'
        : curStatus === "ready" ? ' <span class="tab-mark ready">?</span>' : "";
      body.innerHTML = [
        '<div class="elder-tabs">',
        '<button class="elder-tab ' + (this.elderTab === "quests" ? "active" : "") + '" data-tab="quests" type="button">문파 의뢰' + badge + '</button>',
        '<button class="elder-tab ' + (this.elderTab === "skills" ? "active" : "") + '" data-tab="skills" type="button">무공 비급 전수</button>',
        '</div>',
        '<div id="elder-panel"></div>'
      ].join("");
      body.querySelectorAll(".elder-tab").forEach((btn) => {
        btn.addEventListener("click", () => {
          SFX.playClick();
          this.elderTab = btn.dataset.tab;
          this.renderModal();
        });
      });
      const panel = body.querySelector("#elder-panel");
      if (this.elderTab === "quests") {
        const intro = curStatus === "all_done"
          ? '장문인 현종: "허허, 모든 문파 의뢰를 훌륭히 마쳤구나. 과연 화산의 희망이다!"'
          : curStatus === "ready"
            ? '장문인 현종: "오, 의뢰를 마쳤구나! 보고하고 보상을 받아 가거라."'
            : curStatus === "offer"
              ? '장문인 현종: "청명아, 네게 맡길 문파 의뢰가 있다. 목록을 보고 수락하거라."'
              : '장문인 현종: "맡은 의뢰를 마저 끝내고 오너라. 기다리고 있으마."';
        panel.innerHTML = '<div class="stat-strip"><div class="stat-chip">' + intro + '</div></div><div class="quest-list" id="elder-quests"></div>';
        const list = panel.querySelector("#elder-quests");
        QUESTS.forEach((q, i) => {
          const ql = eng.questLogState();
          const done = ql.done.includes(q.id);
          const isCur = i === curIdx;
          const status = isCur ? curStatus : (i < curIdx ? "done" : "locked");
          const prog = eng.questProgress(q);
          const card = document.createElement("div");
          card.className = "quest-card elder-quest " + status;
          let tag = "", btn = "";
          if (done || status === "done") {
            tag = "[완료]"; btn = '<span class="quest-state done">보상 수령 완료</span>';
          } else if (status === "locked") {
            tag = "[잠김]"; btn = '<span class="quest-state locked">이전 의뢰 완료 후 개방</span>';
          } else if (status === "offer") {
            tag = "[수락 가능]"; btn = '<button class="item-act-btn quest-accept" type="button">의뢰 수락</button>';
          } else if (status === "ready") {
            tag = "[보고 가능]"; btn = '<button class="item-act-btn quest-claim" type="button">보상 수령</button>';
          } else {
            tag = "[진행 중]"; btn = '<span class="quest-state active">진행 중</span>';
          }
          const pct = Math.round((prog.cur / prog.need) * 100);
          const progHtml = (status !== "locked" && status !== "offer")
            ? '<div class="quest-prog"><span>' + q.goal.label + " " + prog.cur + " / " + prog.need + '</span><div class="quest-bar"><i style="width:' + pct + '%"></i></div></div>'
            : "";
          card.innerHTML =
            '<div class="quest-head"><div class="item-title">' + (i + 1) + ". " + tag + " " + q.title + '</div>' + btn + '</div>' +
            '<div class="item-desc">' + q.desc + '</div>' +
            progHtml +
            '<div class="item-cost">보상: ' + q.rewardText + '</div>';
          if (status === "offer") {
            card.querySelector(".quest-accept").addEventListener("click", () => {
              if (eng.acceptQuest(q.id)) this.renderModal();
            });
          } else if (status === "ready") {
            card.querySelector(".quest-claim").addEventListener("click", () => {
              if (eng.claimQuest(q.id)) this.renderModal();
            });
          }
          list.appendChild(card);
        });
      } else {
        const sc = this.engine.getSkillScale();
        const slots = st.skillSlots || ["skill1", "skill2", "skill3"];
        panel.innerHTML =
          '<div class="stat-strip"><div class="stat-chip">장문인 현종: "화산파 8대 무공을 비급과 문파 의뢰로 익혀 전투 슬롯에 자유롭게 장착해 보거라!"</div></div>' +
          '<div class="item-list" id="elder-skills"></div>';
        const list = panel.querySelector("#elder-skills");
        for (const sk of SKILL_SCROLLS) {
          const learned = this.engine.isSkillUnlocked(sk.id);
          const have = sk.pageId ? (st.skillPages[sk.pageId] || 0) : 0;
          const gate = this.engine.skillGateStatus(sk.id);
          const pending = (st.pendingSkills || []).includes(sk.id);
          const canLearn = !learned && sk.needScroll && have >= sk.pagesNeed && gate.met;
          const eqIdx = slots.indexOf(sk.id);
          const card = document.createElement("div");
          card.className = "item-card skill-card" + (learned ? " equipped" : "");
          const gateHtml = gate.met ? "" : ` <span class="gate-lock-badge">${gate.text}</span>`;
          const costHtml = learned
            ? (eqIdx >= 0 ? `전투 슬롯 ${eqIdx + 1} 장착 중` : "습득 완료 · 슬롯에 장착 가능")
            : pending
              ? `<span class="quest-lock-badge">비급 전수 받음</span> ${gate.text} (채우면 자동 습득)`
              : sk.needQuest
                ? `<span class="quest-lock-badge">의뢰 해금</span> ${sk.questLabel}${gateHtml}`
                : `${sk.scrollIcon ? `<img class="scroll-book-mini" src="./assets/items/${sk.scrollIcon}.png?v=v2.04" alt="${sk.pageName}" /> ` : ""}${sk.pageName} ${have} / ${sk.pagesNeed}장 (${sk.dropHint})${gateHtml}`;
          const actionRow = learned
            ? '<div class="skill-slot-bar">' + [0, 1, 2].map((si) =>
                `<button class="slot-btn ${slots[si] === sk.id ? "active" : ""}" data-si="${si}" type="button">슬롯 ${si + 1}${slots[si] === sk.id ? " ✓" : ""}</button>`
              ).join("") + '</div>'
            : sk.needQuest
              ? ''
              : `<div class="skill-slot-bar"><button class="item-act-btn" ${!canLearn ? "disabled" : ""} type="button">전수 받기</button></div>`;
          card.innerHTML =
            '<div class="item-icon"><img src="./assets/ui/' + sk.icon + '.png?v=v2.04" alt="' + sk.name + '" /></div>' +
            '<div class="item-info">' +
              '<div class="item-title">' + sk.name + " (내공 " + sk.mp + ")" + (sk.starter ? ' <span class="starter-tag">기본 무공</span>' : "") + "</div>" +
              '<div class="item-desc">' + sk.desc + "</div>" +
              '<div class="item-cost">' + costHtml + "</div>" +
              actionRow +
            "</div>";
          if (learned) {
            card.querySelectorAll(".slot-btn").forEach((b) => {
              b.addEventListener("click", () => {
                if (this.engine.equipSkillSlot(parseInt(b.dataset.si, 10), sk.id)) this.renderModal();
              });
            });
          } else if (sk.needScroll) {
            const btn = card.querySelector("button");
            if (btn) btn.addEventListener("click", () => {
              if (this.engine.learnSkillFromElder(sk.id)) this.renderModal();
            });
          }
          list.appendChild(card);
        }
      }
    } else if (this.currentModal === "dojo") {
      const sc = this.engine.getSkillScale();
      const slots = st.skillSlots || ["skill1", "skill2", "skill3"];
      this.el.modalTitle.textContent = "화산 기술연마장 · 8대 무공 연마 & 슬롯 장착";
      const slotsHtml = slots.map((sid, i) => {
        const s = SKILLS[sid] || SKILLS.skill1;
        return `<div class="dojo-slot-pill"><img src="./assets/ui/${s.icon}.png?v=v2.04" alt="${s.name}" /><span>슬롯 ${i + 1}: <b>${s.shortName || s.name}</b></span></div>`;
      }).join("");
      body.innerHTML = `
        <div class="dojo-bonus-banner">
          현재 ${sc.stage}단계 경지 보너스: 위력 +${sc.powerPct}% · 속도 +${sc.speedPct}% · 범위 +${sc.rangePct}% · 재사용 -${sc.cdReducePct}%
        </div>
        <div class="dojo-slots-preview">
          ${slotsHtml}
        </div>
        <div class="item-list" id="dojo-skills"></div>
        <div style="display:flex;justify-content:flex-end;">
          <button id="dojo-story-btn" class="item-act-btn" type="button">무공 사범 안내 듣기</button>
        </div>
      `;
      const list = body.querySelector("#dojo-skills");
      for (const sk of SKILL_SCROLLS) {
        const learned = this.engine.isSkillUnlocked(sk.id);
        const scaledCd = this.engine.getScaledSkillCd(sk.id).toFixed(1);
        const statText = sk.isBuff
          ? `지속 ${Math.round((sk.duration || 10) + sc.tier * 0.5)}초 · 재사용 ${scaledCd}초`
          : `현재 위력 ${(sk.mult * sc.powerMult).toFixed(2)}배 · 재사용 ${scaledCd}초`;
        const have = sk.pageId ? (st.skillPages[sk.pageId] || 0) : 0;
        const gate = this.engine.skillGateStatus(sk.id);
        const pending = (st.pendingSkills || []).includes(sk.id);
        const canLearn = !learned && sk.needScroll && have >= sk.pagesNeed && gate.met;
        const eqIdx = slots.indexOf(sk.id);
        const card = document.createElement("div");
        card.className = "item-card skill-card" + (learned ? " equipped" : "");
        const gateHtml = gate.met ? "" : ` <span class="gate-lock-badge">${gate.text}</span>`;
        const unlockLine = learned
          ? (eqIdx >= 0 ? `전투 슬롯 ${eqIdx + 1} 장착 중 · 허수아비 시험 가능` : "습득 완료 · 슬롯을 눌러 즉시 장착")
          : pending
            ? `<span class="quest-lock-badge">비급 전수 받음</span> ${gate.text} (채우면 자동 습득)`
            : sk.needQuest
              ? `<span class="quest-lock-badge">의뢰 해금</span> ${sk.questLabel}${gateHtml}`
              : `<span class="scroll-lock-badge">비급 해금</span>${sk.scrollIcon ? ` <img class="scroll-book-mini" src="./assets/items/${sk.scrollIcon}.png?v=v2.04" alt="${sk.pageName}" />` : ""} ${sk.pageName} ${have} / ${sk.pagesNeed}장 (${sk.dropHint})${gateHtml}`;
        const actionRow = learned
          ? '<div class="skill-slot-bar">' + [0, 1, 2].map((si) =>
              `<button class="slot-btn ${slots[si] === sk.id ? "active" : ""}" data-si="${si}" type="button">슬롯 ${si + 1}${slots[si] === sk.id ? " ✓" : ""}</button>`
            ).join("") + '</div>'
          : canLearn
            ? '<div class="skill-slot-bar"><button class="item-act-btn dojo-learn-btn" type="button">비급 해금</button></div>'
            : '';
        card.innerHTML = `
          <div class="item-icon"><img src="./assets/ui/${sk.icon}.png?v=v2.04" alt="${sk.name}" /></div>
          <div class="item-info">
            <div class="item-title">${sk.name} <span class="skill-meta">내공 ${sk.mp} · ${statText}</span></div>
            <div class="item-desc">${sk.desc}</div>
            <div class="item-cost">${unlockLine}</div>
            ${actionRow}
          </div>
        `;
        if (learned) {
          card.querySelectorAll(".slot-btn").forEach((b) => {
            b.addEventListener("click", () => {
              if (this.engine.equipSkillSlot(parseInt(b.dataset.si, 10), sk.id)) this.renderModal();
            });
          });
        } else if (canLearn) {
          const lb = card.querySelector(".dojo-learn-btn");
          if (lb) lb.addEventListener("click", () => {
            if (this.engine.learnSkillFromElder(sk.id)) this.renderModal();
          });
        }
        list.appendChild(card);
      }
      body.querySelector("#dojo-story-btn").addEventListener("click", () => {
        this.closeModal();
        this.startStory(STORY_SCRIPTS.master_intro);
      });
    } else if (this.currentModal === "stages") {
      this.el.modalTitle.textContent = "강호 지도 · 사냥터 선택";
      body.innerHTML = `
        <div class="stat-strip">
          <div class="stat-chip">지역을 옆으로 넘겨 사냥터를 고르세요. 단계가 높을수록 더 강한 몬스터와 좋은 전리품이 나옵니다.</div>
        </div>
        <div class="region-scroll" id="region-scroll"></div>
      `;
      const scroll = body.querySelector("#region-scroll");
      for (const rg of HUNTING_REGIONS) {
        const col = document.createElement("div");
        col.className = "region-col region-" + rg.id;
        const stages = HUNTING_STAGES.filter((hs) => rg.stages.includes(hs.num));
        const regionLocked = rg.id === "jongnam" && !this.engine.isJongnamUnlocked();
        col.innerHTML = `
          <div class="region-head">
            <span class="region-name">${rg.name}</span>
            <span class="region-range">${rg.range}</span>
            ${regionLocked ? '<span class="region-lock">잠김</span>' : ''}
          </div>
          <div class="region-stages"></div>
        `;
        const list = col.querySelector(".region-stages");
        for (const hs of stages) {
          const unlocked = this.engine.isHuntingStageUnlocked(hs.num);
          const card = document.createElement("div");
          card.className = "item-card stage-card" + (unlocked ? "" : " stage-locked");
          card.dataset.stage = String(hs.num);
          const lockText = unlocked ? "" : this.engine.huntingStageLockText(hs.num);
          card.innerHTML = `
            <div class="item-info">
              <div class="item-title">${hs.title}</div>
              <div class="item-desc">난이도: ${hs.difficulty} · 드롭: ${hs.dropsText}</div>
              ${unlocked ? '' : `<div class="stage-lock-text">잠김 · ${lockText}</div>`}
            </div>
            <button class="item-act-btn" type="button" ${unlocked ? "" : "disabled"}>${unlocked ? "입장" : "잠김"}</button>
          `;
          if (unlocked) {
            card.querySelector("button").addEventListener("click", () => {
              this.closeModal();
              this.engine.requestWarp(hs.id, 118);
            });
          }
          list.appendChild(card);
        }
        scroll.appendChild(col);
      }
    } else if (this.currentModal === "smith") {
      this.el.modalTitle.textContent = "화산 대장간 · 검 제작·판매·확인";
      if (!this.smithTab) this.smithTab = "craft";
      const mysN = this.engine.getMysterySwords().length;
      if (this.smithCompareId && !this.engine.getMysterySwords().some((x) => x.id === this.smithCompareId)) this.smithCompareId = null;
      const comparing = this.smithTab === "mystery" && this.smithCompareId;
      body.innerHTML = `
        <div class="bag-tabs smith-tabs ${comparing ? "hidden" : ""}">
          <button class="bag-tab ${this.smithTab === "craft" ? "active" : ""}" data-stab="craft" type="button">검 제작</button>
          <button class="bag-tab ${this.smithTab === "sell" ? "active" : ""}" data-stab="sell" type="button">검 판매</button>
          <button class="bag-tab ${this.smithTab === "mystery" ? "active" : ""}" data-stab="mystery" type="button">미지의 검 (${mysN})</button>
        </div>
        <div class="stat-strip">
          <div class="stat-chip"><img src="./assets/items/icon_silver.png?v=v2.04" />은량 ${st.silver}</div>
          <div class="stat-chip"><img src="./assets/items/icon_shard_sword.png?v=v2.04" />청강 ${st.shards.shard_steel || 0}</div>
          <div class="stat-chip"><img src="./assets/items/icon_shard_sword.png?v=v2.04" />홍매 ${st.shards.shard_plum || 0}</div>
          <div class="stat-chip"><img src="./assets/items/icon_shard_sword.png?v=v2.04" />적염 ${st.shards.shard_flame || 0}</div>
        </div>
        <div class="stat-strip mat-strip">
          ${CRAFT_MATERIALS.map((m) => '<div class="stat-chip"><img src="' + m.icon + '?v=v2.04" />' + m.name + ' ' + ((st.materials && st.materials[m.id]) || 0) + '</div>').join("")}
        </div>
        <div class="item-list" id="smith-list"></div>
      `;
      body.querySelectorAll("[data-stab]").forEach((b) => b.addEventListener("click", () => {
        SFX.playClick();
        this.smithTab = b.dataset.stab;
        this.smithCompareId = null;
        this.renderModal();
      }));
      if (comparing) {
        body.classList.add("smith-comparing");
        body.querySelector("#smith-list").classList.add("smith-single");
        this.renderSmithCompare(body.querySelector("#smith-list"), st);
        return;
      }
      body.classList.remove("smith-comparing");
      if (this.smithTab === "mystery") {
        body.querySelector("#smith-list").classList.add("smith-single");
        this.renderSmithMystery(body.querySelector("#smith-list"), st);
        return;
      }
      if (this.smithTab === "sell") {
        this.renderSmithSell(body.querySelector("#smith-list"), st);
        return;
      }
      const list = body.querySelector("#smith-list");
      // 화산 산길 대장간: 현재 열린 제작 검 + 후반 전설·신화 제작 검(조건 표시용으로 잠금 상태로 노출)
      const craftable = [...SWORDS.filter((s) => s.obtain === "craft"), ...ALL_SWORDS.filter((s) => s.obtain === "craft" && s.stageUnlock > 3 && swordRealmGate(s) > 1)];
      for (const sw of craftable) {
        const sgate = this.engine.swordGateStatus(sw.id);
        const locked = !sgate.met && !st.ownedSwords.includes(sw.id);
        const owned = st.ownedSwords.includes(sw.id);
        const eq = st.equippedSword === sw.id;
        const shInfo = sw.shardId ? SHARD_MAP[sw.shardId] : null;
        const haveSh = sw.shardId ? (st.shards[sw.shardId] || 0) : 0;
        const matEntries = Object.entries(sw.materials || {});
        const matsOk = matEntries.every(([mid, need]) => ((st.materials && st.materials[mid]) || 0) >= need);
        const canCraft = !owned && !locked && haveSh >= sw.shards && st.silver >= sw.silver && matsOk;
        const matChips = owned ? "" : '<div class="mat-chips">' + matEntries.map(([mid, need]) => {
          const m = CRAFT_MATERIAL_MAP[mid];
          const have = (st.materials && st.materials[mid]) || 0;
          const nm = m ? m.name : mid;
          return '<span class="mat-chip ' + (have >= need ? "met" : "lack") + '"><img src="' + (m ? m.icon : "") + '?v=v2.04" alt="' + nm + '" />' + nm + ' <b>' + have + '/' + need + '</b></span>';
        }).join("") + '</div>';
        const card = document.createElement("div");
        card.className = "item-card" + (eq ? " equipped" : "");
        card.innerHTML = `
          <div class="item-icon"><img src="./assets/swords/${sw.id}.png?v=v2.04" alt="${sw.name}" /></div>
          <div class="item-info">
            <div class="item-title">${sw.name} ${this.rarityPillHtml(sw.rarity)} (${this.swordAtkHtml(sw, owned)})</div>
            <div class="item-desc">${formatSwordPassives(sw)} · 검기: ${sw.fxName}</div>
            <div class="item-cost">${owned ? "보유 중" : `${shInfo ? shInfo.name : "검조각"} ${haveSh}/${sw.shards}개 · 은량 ${sw.silver}`}</div>
            ${locked ? `<div class="item-cost"><span class="gate-lock-badge">제작 조건: ${sgate.text}</span></div>` : ""}
            ${matChips}
          </div>
          <button class="item-act-btn ${eq ? "done" : owned ? "equip" : ""}" ${!owned && !canCraft ? "disabled" : ""} type="button">
            ${eq ? "장착 중" : owned ? "장착" : locked ? "잠김" : "제작"}
          </button>
        `;
        if (!eq) {
          card.querySelector("button").addEventListener("click", () => {
            if (this.engine.craftOrEquipSword(sw.id)) this.renderModal();
          });
        }
        list.appendChild(card);
      }
    } else if (this.currentModal === "shop") {
      this.el.modalTitle.textContent = "화산 약방 상점 · 영단·회복약·검";
      const ri = this.engine.getRealmAdvanceStatus();
      const btLine = ri.maxRealm
        ? "현재 최고 경지 도달"
        : `다음 경지: ${ri.next.stage}단계 · ${ri.next.title} (Lv.${ri.reqLevel} 이상 · ` + ri.reqs.map((r) => `${r.name} ${r.have}/${r.need}`).join(" · ") + ") · 가방의 소모품·영단 탭에서 돌파";
      body.innerHTML = `
        <div class="breakthrough-box">
          <div class="bt-title">경지 돌파 안내 · 현재 ${ri.cur.stage}단계 · ${ri.cur.title} (Lv.${st.level})</div>
          <div class="bt-detail">${btLine}</div>
          ${ri.penalized ? '<div class="bt-detail realm-penalty-text">경지 미돌파 상태 · 경험치 30% 감소 적용 중</div>' : ""}
        </div>
        <div class="stat-strip">
          <div class="stat-chip"><img src="./assets/items/icon_silver.png?v=v2.04" />보유 은량 ${st.silver}</div>
          <div class="stat-chip"><img src="./assets/items/icon_elixir_1.png?v=v2.04" />소환단 조각 ${st.elixirShards.elixir_1 || 0}</div>
          <div class="stat-chip"><img src="./assets/items/icon_elixir_2.png?v=v2.04" />대환단 조각 ${st.elixirShards.elixir_2 || 0}</div>
          <div class="stat-chip"><img src="./assets/items/icon_elixir_3.png?v=v2.04" />자하영단 조각 ${st.elixirShards.elixir_3 || 0}</div>
        </div>
        <div class="section-heading">영단 조합 (조합한 영약은 가방에 보관 · 복용 또는 경지 돌파)</div>
        <div class="item-list" id="shop-elixirs"></div>
        <div class="section-heading">회복약 구매 (금창약 소·중·대 · 청심환)</div>
        <div class="item-list" id="shop-potions"></div>
        <div class="section-heading">상점 보검 구매</div>
        <div class="item-list" id="shop-swords"></div>
      `;
      const elList = body.querySelector("#shop-elixirs");
      for (const el of ELIXIRS) {
        const have = st.elixirShards[el.id] || 0;
        const used = st.elixirsUsed[el.id] || 0;
        const owned = (st.elixirsOwned && st.elixirsOwned[el.id]) || 0;
        const egate = this.engine.elixirGateStatus(el.id);
        const canCraft = egate.met && have >= el.shardsNeed && st.silver >= el.silverNeed;
        const card = document.createElement("div");
        card.className = "item-card";
        card.innerHTML = `
          <div class="item-icon"><img src="./assets/items/${el.icon}.png?v=v2.04" alt="${el.name}" /></div>
          <div class="item-info">
            <div class="item-title">${el.tier}단계 · ${el.name} <span class="item-sub-count">보유 ${owned}개 · 복용 ${used}회</span></div>
            <div class="item-desc">${el.desc}</div>
            <div class="item-cost">${el.shardName} ${have}/${el.shardsNeed}개 · 은량 ${el.silverNeed} (${el.dropHint})</div>
            ${egate.met ? "" : `<div class="item-cost"><span class="gate-lock-badge">조합 조건: ${egate.text}</span></div>`}
          </div>
          <button class="item-act-btn" ${!canCraft ? "disabled" : ""} type="button">${egate.met ? "조합" : "잠김"}</button>
        `;
        card.querySelector("button").addEventListener("click", () => {
          if (this.engine.craftAndUseElixir(el.id)) this.renderModal();
        });
        elList.appendChild(card);
      }
      const pList = body.querySelector("#shop-potions");
      for (const item of POTION_ITEMS) {
        const pgate = this.engine.potionGateStatus(item.id);
        const canBuy = pgate.met && st.silver >= item.costSilver;
        const ownedCnt = item.id === "mp_potion" ? (st.mpPotions || 0) : this.engine.getHpPotionCount(item.id);
        const card = document.createElement("div");
        card.className = "item-card";
        card.innerHTML = `
          <div class="item-icon"><img src="./assets/items/${item.icon}.png?v=v2.04" alt="${item.name}" /></div>
          <div class="item-info">
            <div class="item-title">${item.name} (보유 ${ownedCnt})</div>
            <div class="item-desc">${item.desc}</div>
            <div class="item-cost">은량 ${item.costSilver}${pgate.met ? "" : ` · <span class="gate-lock-badge">구매 조건: ${pgate.text}</span>`}</div>
          </div>
          <button class="item-act-btn" ${!canBuy ? "disabled" : ""} type="button">${pgate.met ? "구매" : "잠김"}</button>
        `;
        card.querySelector("button").addEventListener("click", () => {
          if (this.engine.buyPotion(item.id)) this.renderModal();
        });
        pList.appendChild(card);
      }
      const sList = body.querySelector("#shop-swords");
      for (const sw of SWORDS.filter((s) => s.obtain === "shop")) {
        const owned = st.ownedSwords.includes(sw.id);
        const eq = st.equippedSword === sw.id;
        const wgate = this.engine.swordGateStatus(sw.id);
        const canBuy = !owned && wgate.met && st.silver >= sw.shopSilver;
        const card = document.createElement("div");
        card.className = "item-card" + (eq ? " equipped" : "");
        card.innerHTML = `
          <div class="item-icon"><img src="./assets/swords/${sw.id}.png?v=v2.04" alt="${sw.name}" /></div>
          <div class="item-info">
            <div class="item-title">${sw.name} ${this.rarityPillHtml(sw.rarity)} (${this.swordAtkHtml(sw, owned)})</div>
            <div class="item-desc">${formatSwordPassives(sw)}</div>
            <div class="item-cost">${owned ? "보유 중" : "은량 " + sw.shopSilver}</div>
          </div>
          <button class="item-act-btn ${eq ? "done" : owned ? "equip" : ""}" ${!owned && !canBuy ? "disabled" : ""} type="button">
            ${eq ? "장착 중" : owned ? "장착" : "구매"}
          </button>
        `;
        if (!eq) {
          card.querySelector("button").addEventListener("click", () => {
            if (this.engine.buySword(sw.id)) this.renderModal();
          });
        }
        sList.appendChild(card);
      }
    } else if (this.currentModal === "quest") {
      this.el.modalTitle.textContent = "문파 의뢰";
      const eng = this.engine;
      const curIdx = eng.currentQuestIndex();
      body.innerHTML = '<div class="stat-strip"><div class="stat-chip">의뢰는 화산 본관 앞 장문인 현종에게서 수락하고 보고합니다.</div></div>';
      QUESTS.forEach((q, i) => {
        const done = eng.questLogState().done.includes(q.id);
        const status = done ? "done" : i === curIdx ? eng.questStatus(i) : "locked";
        const prog = eng.questProgress(q);
        const tag = done ? "[완료]" : status === "ready" ? "[보고 가능]" : status === "active" ? "[진행 중]" : status === "offer" ? "[수락 가능]" : "[잠김]";
        const card = document.createElement("div");
        card.className = "quest-card" + (done ? " cleared" : "");
        card.innerHTML =
          '<div class="item-title">' + (i + 1) + ". " + tag + " " + q.title + "</div>" +
          '<div class="item-desc">' + q.desc + "</div>" +
          (status === "active" || status === "ready" ? '<div class="quest-prog"><span>' + q.goal.label + " " + prog.cur + " / " + prog.need + "</span></div>" : "") +
          '<div class="item-cost">보상: ' + q.rewardText + "</div>";
        body.appendChild(card);
      });
    } else if (this.currentModal === "pause") {
      this.el.modalTitle.textContent = "일시정지";
      body.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:8px;max-width:260px;margin:6px auto;width:100%;">
          <button id="pause-resume" class="item-act-btn equip" type="button">계속하기</button>
          <button id="pause-auto-potion" class="item-act-btn pause-auto-toggle" type="button"></button>
          <button id="pause-village" class="item-act-btn" type="button">화산파 본관 마을로 복귀</button>
          <button id="pause-reset" class="item-act-btn" style="background:#5c2838;" type="button">처음부터 새로 시작</button>
        </div>
      `;
      const autoBtn = body.querySelector("#pause-auto-potion");
      const syncAuto = () => {
        const on = this.engine.isAutoPotionOn();
        autoBtn.textContent = "자동 물약 (체력 20% 미만): " + (on ? "켜짐" : "꺼짐");
        autoBtn.classList.toggle("on", on);
      };
      syncAuto();
      autoBtn.addEventListener("click", () => {
        this.engine.setAutoPotion(!this.engine.isAutoPotionOn());
        syncAuto();
      });
      body.querySelector("#pause-resume").addEventListener("click", () => this.closeModal());
      body.querySelector("#pause-village").addEventListener("click", () => {
        this.closeModal();
        this.engine.requestWarp("village", 215);
      });
      body.querySelector("#pause-reset").addEventListener("click", () => {
        const doReset = () => {
          try { localStorage.removeItem("maehwa_v5_save"); } catch {}
          this.closeModal();
          this.engine.resetState();
          this.engine.loadMap("village", 215, true);
        };
        if (this.engine.hasSave()) this.openNewGameConfirm(doReset);
        else doReset();
      });
    }
  }

  // ===== HUD SYNC =====
  syncHud() {
    const st = this.engine.state;
    const p = this.engine.player;
    const stage = this.engine.getCurrentStage();
    const maxHp = this.engine.getMaxHp();
    const maxMp = this.engine.getMaxMp();
    const nextExp = expForNextLevel(st.level);
    const atMaxLevel = st.level >= 100;

    if (this.lastTier !== stage.tier) {
      this.lastTier = stage.tier;
      drawHeroPortrait(this.el.portrait, stage.tier);
    }

    this.el.lvBadge.textContent = "Lv." + st.level;
    this.el.stage.textContent = `${stage.stage}단계 · ${stage.title}`;

    const hpPct = Math.max(0, Math.min(100, (st.hp / maxHp) * 100));
    const mpPct = Math.max(0, Math.min(100, (st.mp / maxMp) * 100));
    const expPct = atMaxLevel ? 100 : Math.max(0, Math.min(100, (st.exp / nextExp) * 100));

    this.el.hpFill.style.width = hpPct + "%";
    this.el.hpGhost.style.width = hpPct + "%";
    this.el.hpText.textContent = `${Math.ceil(st.hp)}/${maxHp}`;

    this.el.mpFill.style.width = mpPct + "%";
    this.el.mpText.textContent = `${Math.floor(st.mp)}/${maxMp}`;
    this.el.expFill.style.width = expPct + "%";
    if (this.el.expText) this.el.expText.textContent = atMaxLevel ? "최고 레벨" : `${st.exp}/${nextExp}`;

    if (this.el.hudBreakthrough) {
      const realm = this.engine.getRealm();
      const penal = this.engine.isXpPenalized();
      const ready = realm < 10 && st.level >= realm * 10 && this.engine.getRealmAdvanceStatus().elixirOk;
      if (penal) {
        this.el.hudBreakthrough.textContent = "경험치 -30% · 경지 돌파 필요";
        this.el.hudBreakthrough.classList.remove("hidden");
      } else if (ready) {
        this.el.hudBreakthrough.textContent = "경지 " + (realm + 1) + "단계 돌파 가능";
        this.el.hudBreakthrough.classList.remove("hidden");
      } else {
        this.el.hudBreakthrough.classList.add("hidden");
      }
    }

    // 마을 복귀 버튼 (본관 마을 외 모든 사냥터·실내에서 표시)
    if (this.el.btnRecall) {
      const showRecall = this.engine.mapId !== "village";
      this.el.btnRecall.classList.toggle("hidden", !showRecall);
      if (showRecall) {
        const recalling = this.engine.recallT > 0;
        this.el.btnRecall.classList.toggle("recalling", recalling);
        this.el.btnRecall.textContent = recalling
          ? "복귀 " + Math.ceil(this.engine.recallT) + "초"
          : "마을 복귀";
      }
    }
    if (this.el.recallToast) {
      const showToast = this.engine.recallToastT > 0 && !!this.engine.recallToast;
      this.el.recallToast.classList.toggle("hidden", !showToast);
      if (showToast) this.el.recallToast.textContent = this.engine.recallToast;
    }

    this.el.silver.textContent = String(st.silver);
    this.el.mapBadge.textContent = MAPS[this.engine.mapId]?.name || "";

    const eng = this.engine;
    const qi = eng.currentQuestIndex();
    if (qi < QUESTS.length) {
      const q = QUESTS[qi];
      const status = eng.questStatus(qi);
      const prog = eng.questProgress(q);
      let txt;
      if (status === "offer") txt = "의뢰 · 장문인 현종에게 새 의뢰 ! · " + q.title;
      else if (status === "ready") txt = "의뢰 · " + q.title + " 완료! 장문인에게 보고 ?";
      else txt = "의뢰 · " + q.title + " (" + prog.cur + "/" + prog.need + ")";
      this.el.questMini.textContent = txt;
      this.el.questMini.classList.toggle("quest-ready", status === "ready");
      this.el.questMini.classList.remove("hidden");
    } else {
      this.el.questMini.textContent = "의뢰 · 모든 문파 의뢰 완료";
      this.el.questMini.classList.remove("quest-ready");
      this.el.questMini.classList.remove("hidden");
    }

    const bestHpId = this.engine.getBestHpPotionId();
    const bestPot = POTION_MAP[bestHpId] || POTION_ITEMS[0];
    const hpCnt = this.engine.getHpPotionCount(bestHpId);
    const totalHp = this.engine.getHpPotionCount("all");
    if (this.el.quickHpImg) {
      const wantSrc = "./assets/items/" + bestPot.icon + ".png?v=v2.04";
      if (!this.el.quickHpImg.src.endsWith(wantSrc.slice(1))) {
        this.el.quickHpImg.src = wantSrc;
      }
    }
    if (this.el.quickHpName) this.el.quickHpName.textContent = bestPot.shortName || "금창약";
    this.el.quickHpCnt.textContent = String(hpCnt);
    this.el.quickMpCnt.textContent = String(st.mpPotions);
    this.el.quickHp.classList.toggle("empty", totalHp <= 0);
    if (this.el.quickHpAuto) this.el.quickHpAuto.classList.toggle("hidden", !this.engine.isAutoPotionOn());
    this.el.quickMp.classList.toggle("empty", st.mpPotions <= 0);

    const boss = this.engine.getActiveBoss();
    if (boss) {
      this.el.bossHud.classList.remove("hidden");
      this.el.bossName.textContent = boss.name;
      const bp = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100));
      this.el.bossHpFill.style.width = bp + "%";
      this.el.bossHpGhost.style.width = bp + "%";
    } else {
      this.el.bossHud.classList.add("hidden");
    }

    for (const [actId, info] of Object.entries(this.actButtons)) {
      const realActId = info.slotIdx !== undefined
        ? ((st.skillSlots && st.skillSlots[info.slotIdx]) || ("skill" + (info.slotIdx + 1)))
        : actId;
      const sk = SKILLS[realActId];
      if (!sk) continue;

      if (info.slotIdx !== undefined) {
        const wantSrc = "./assets/ui/" + sk.icon + ".png?v=v2.04";
        if (info.img && !info.img.src.endsWith(wantSrc.slice(1))) {
          info.img.src = wantSrc;
          info.img.alt = sk.name;
        }
        if (info.lbl) info.lbl.textContent = sk.shortName || sk.name;
        if (info.mp) info.mp.textContent = String(sk.mp);
      }

      const locked = !this.engine.isSkillUnlocked(realActId);
      info.btn.classList.toggle("locked", locked);
      if (info.lock) {
        info.lock.classList.toggle("hidden", !locked);
        if (locked) info.lock.textContent = sk.needQuest ? "의뢰" : "비급";
      }

      const maxCd = this.engine.getScaledSkillCd(realActId);
      const rem = p.cds[realActId] || 0;
      const cooling = !locked && rem > 0.05 && maxCd >= 0.6;
      info.btn.classList.toggle("cooling", cooling);
      if (cooling && info.cd && info.sec) {
        info.cd.style.setProperty("--cd", (rem / maxCd).toFixed(3));
        info.sec.textContent = rem >= 1 ? String(Math.ceil(rem)) : rem.toFixed(1);
      }

      const noMp = !locked && sk.mp > 0 && st.mp < sk.mp;
      info.btn.classList.toggle("no-mp", noMp);
      info.btn.classList.toggle("aura-active", realActId === "skill6" && p.violetAuraT > 0);
    }
  }
}

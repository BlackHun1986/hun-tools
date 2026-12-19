import {
  expForNextLevel, ELIXIRS, ELIXIR_MAP, POTION_ITEMS, POTION_MAP,
  ALL_SWORDS, SWORDS, SWORD_MAP, RARITY_META, formatSwordPassives,
  SHARD_TYPES, SHARD_MAP, CRAFT_MATERIALS, CRAFT_MATERIAL_MAP, SKILLS, SKILL_SCROLLS, HUNTING_STAGES, QUESTS, STORY_SCRIPTS
} from "./data.js?v=v14";
import { drawHeroPortrait } from "./assets.js?v=v14";
import { SFX } from "./audio.js?v=v14";
import { MAPS } from "./maps.js?v=v14";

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

  // ===== MODALS =====
  openModal(kind) {
    if (this.engine.mode === "title" || this.engine.mode === "story") return;
    SFX.playClick();
    this.currentModal = kind;
    this.engine.mode = "modal";
    this.engine.input.left = false;
    this.engine.input.right = false;
    this.el.modalBackdrop.classList.remove("hidden");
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
          icon: "./assets/swords/" + sw.id + ".png?v=v14",
          name: sw.name,
          rarity: sw.rarity,
          equipped: eq,
          qty: null,
          sub: `공격 +${sw.atk} · ${formatSwordPassives(sw)}`,
          desc: sw.desc,
          actionLabel: eq ? "장착 중" : "장착",
          actionDisabled: eq,
          actionClass: eq ? "done" : "equip",
          onAction: () => { this.engine.craftOrEquipSword(sw.id); this.renderModal(); }
        });
      }
    } else if (this.bagTab === "consumables") {
      for (const pot of POTION_ITEMS) {
        const cnt = pot.id === "mp_potion" ? (st.mpPotions || 0) : this.engine.getHpPotionCount(pot.id);
        items.push({
          key: "pot_" + pot.id,
          icon: "./assets/items/" + pot.icon + ".png?v=v14",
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
        const shards = st.elixirShards[el.id] || 0;
        const canUse = shards >= el.shardsNeed && st.silver >= el.silverNeed;
        items.push({
          key: "el_" + el.id,
          icon: "./assets/items/" + el.icon + ".png?v=v14",
          name: el.name,
          rarity: el.tier === 1 ? "희귀" : el.tier === 2 ? "영웅" : "전설",
          qty: used,
          sub: `복용 ${used}회 · 조각 ${shards}/${el.shardsNeed} · 은량 ${el.silverNeed}`,
          desc: el.desc,
          actionLabel: "조합·복용",
          actionDisabled: !canUse,
          actionClass: "",
          onAction: () => { if (this.engine.craftAndUseElixir(el.id)) this.renderModal(); }
        });
      }
    } else if (this.bagTab === "materials") {
      // v12 검 제작 재료 6종
      const matRarity = { mat_iron_ore: "일반", mat_whetstone: "일반", mat_plum_sap: "희귀", mat_fire_coal: "희귀", mat_tiger_fang: "영웅", mat_star_crystal: "영웅" };
      for (const m of CRAFT_MATERIALS) {
        const cnt = (st.materials && st.materials[m.id]) || 0;
        const usedBy = ALL_SWORDS.filter((sw) => sw.obtain === "craft" && sw.materials && sw.materials[m.id])
          .map((sw) => sw.name + " " + sw.materials[m.id] + "개");
        items.push({
          key: "mat_" + m.id,
          icon: m.icon + "?v=v14",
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
          icon: "./assets/items/icon_shard_sword.png?v=v14",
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
          icon: "./assets/items/" + el.icon + ".png?v=v14",
          name: el.shardName,
          rarity: el.tier === 1 ? "희귀" : el.tier === 2 ? "영웅" : "전설",
          qty: cnt,
          unowned: cnt <= 0,
          sub: `보유 ${cnt}/${el.shardsNeed}개 · 획득: ${el.dropHint}`,
          desc: `${el.name} 조합 재료. 상점이나 가방에서 조합·복용할 수 있다.`
        });
      }
      for (const sk of SKILL_SCROLLS) {
        if (!sk.needScroll) continue;
        const cnt = st.skillPages[sk.pageId] || 0;
        const learned = st.unlockedSkills.includes(sk.id);
        items.push({
          key: "pg_" + sk.pageId,
          icon: sk.scrollIcon ? "./assets/items/" + sk.scrollIcon + ".png?v=v14" : "./assets/ui/" + sk.icon + ".png?v=v14",
          name: sk.pageName,
          rarity: "영웅",
          qty: cnt,
          unowned: cnt <= 0 && !learned,
          sub: learned ? "전수 완료" : `보유 ${cnt}/${sk.pagesNeed}장 · 획득: ${sk.dropHint}`,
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
        const canLearn = !learned && sk.needScroll && have >= sk.pagesNeed;
        const scaledCd = this.engine.getScaledSkillCd(sk.id).toFixed(1);
        const subText = learned
          ? (eqIdx >= 0 ? `전투 슬롯 ${eqIdx + 1} 장착 중` : "습득 완료") + ` · 내공 ${sk.mp} · 재사용 ${scaledCd}초`
          : sk.needQuest
            ? `해금 조건: ${sk.questLabel}`
            : `${sk.pageName} ${have}/${sk.pagesNeed}장 (${sk.dropHint})`;
        items.push({
          key: "sk_" + sk.id,
          icon: "./assets/ui/" + sk.icon + ".png?v=v14",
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
        const eq = st.equippedSword === sw.id;
        items.push({
          key: "cx_" + sw.id,
          icon: "./assets/swords/" + sw.id + ".png?v=v14",
          name: sw.name,
          rarity: sw.rarity,
          equipped: eq,
          unowned: !owned,
          qty: null,
          sub: `공격 +${sw.atk} · ${formatSwordPassives(sw)} · 획득: ${sw.sourceHint}`,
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
        <span class="bag-summary-chip"><img src="./assets/items/icon_silver.png?v=v14" /><b>${st.silver}</b></span>
        <span class="bag-summary-chip">도감 <b>${st.ownedSwords.length}/${ALL_SWORDS.length}</b> (공격 +${codexPct}%)</span>
      </div>
      <div class="bag-tabs">
        <button class="bag-tab ${this.bagTab === "swords" ? "active" : ""}" data-btab="swords" type="button">보유 검 (${st.ownedSwords.length})</button>
        <button class="bag-tab ${this.bagTab === "consumables" ? "active" : ""}" data-btab="consumables" type="button">소모품·영단</button>
        <button class="bag-tab ${this.bagTab === "materials" ? "active" : ""}" data-btab="materials" type="button">재료·비급</button>
        <button class="bag-tab ${this.bagTab === "skills" ? "active" : ""}" data-btab="skills" type="button">무공 (8종)</button>
        <button class="bag-tab ${this.bagTab === "codex" ? "active" : ""}" data-btab="codex" type="button">검 도감 (${st.ownedSwords.length}/${ALL_SWORDS.length})</button>
      </div>
      <div class="bag-grid" id="bag-grid"></div>
      <div class="bag-detail" id="bag-detail"></div>
    `;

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
        slot.className = "bag-slot rarity-" + it.rarity + (it.unowned ? " unowned" : "") + (it.matSlot ? " mat-slot" : "") + (sel && sel.key === it.key ? " selected" : "");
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
        ${sel.actionLabel ? `<button id="bag-act-btn" class="item-act-btn ${sel.actionClass || ""}" ${sel.actionDisabled ? "disabled" : ""} type="button">${sel.actionLabel}</button>` : ""}
      `;
      if (sel.actionLabel && sel.onAction && !sel.actionDisabled) {
        detail.querySelector("#bag-act-btn").addEventListener("click", sel.onAction);
      }
    } else {
      detail.innerHTML = '<div class="bag-detail-desc">아이콘을 터치해 상세 정보를 확인하세요.</div>';
    }
  }

  renderModal() {
    const st = this.engine.state;
    const stage = this.engine.getCurrentStage();
    const body = this.el.modalBody;
    body.innerHTML = "";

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
          const canLearn = !learned && sk.needScroll && have >= sk.pagesNeed;
          const eqIdx = slots.indexOf(sk.id);
          const card = document.createElement("div");
          card.className = "item-card skill-card" + (learned ? " equipped" : "");
          const costHtml = learned
            ? (eqIdx >= 0 ? `전투 슬롯 ${eqIdx + 1} 장착 중` : "습득 완료 · 슬롯에 장착 가능")
            : sk.needQuest
              ? `<span class="quest-lock-badge">의뢰 해금</span> ${sk.questLabel}`
              : `${sk.scrollIcon ? `<img class="scroll-book-mini" src="./assets/items/${sk.scrollIcon}.png?v=v14" alt="${sk.pageName}" /> ` : ""}${sk.pageName} ${have} / ${sk.pagesNeed}장 (${sk.dropHint})`;
          const actionRow = learned
            ? '<div class="skill-slot-bar">' + [0, 1, 2].map((si) =>
                `<button class="slot-btn ${slots[si] === sk.id ? "active" : ""}" data-si="${si}" type="button">슬롯 ${si + 1}${slots[si] === sk.id ? " ✓" : ""}</button>`
              ).join("") + '</div>'
            : sk.needQuest
              ? ''
              : `<div class="skill-slot-bar"><button class="item-act-btn" ${!canLearn ? "disabled" : ""} type="button">전수 받기</button></div>`;
          card.innerHTML =
            '<div class="item-icon"><img src="./assets/ui/' + sk.icon + '.png?v=v14" alt="' + sk.name + '" /></div>' +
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
        return `<div class="dojo-slot-pill"><img src="./assets/ui/${s.icon}.png?v=v14" alt="${s.name}" /><span>슬롯 ${i + 1}: <b>${s.shortName || s.name}</b></span></div>`;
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
        const canLearn = !learned && sk.needScroll && have >= sk.pagesNeed;
        const eqIdx = slots.indexOf(sk.id);
        const card = document.createElement("div");
        card.className = "item-card skill-card" + (learned ? " equipped" : "");
        const unlockLine = learned
          ? (eqIdx >= 0 ? `전투 슬롯 ${eqIdx + 1} 장착 중 · 허수아비 시험 가능` : "습득 완료 · 슬롯을 눌러 즉시 장착")
          : sk.needQuest
            ? `<span class="quest-lock-badge">의뢰 해금</span> ${sk.questLabel}`
            : `<span class="scroll-lock-badge">비급 해금</span>${sk.scrollIcon ? ` <img class="scroll-book-mini" src="./assets/items/${sk.scrollIcon}.png?v=v14" alt="${sk.pageName}" />` : ""} ${sk.pageName} ${have} / ${sk.pagesNeed}장 (${sk.dropHint})`;
        const actionRow = learned
          ? '<div class="skill-slot-bar">' + [0, 1, 2].map((si) =>
              `<button class="slot-btn ${slots[si] === sk.id ? "active" : ""}" data-si="${si}" type="button">슬롯 ${si + 1}${slots[si] === sk.id ? " ✓" : ""}</button>`
            ).join("") + '</div>'
          : canLearn
            ? '<div class="skill-slot-bar"><button class="item-act-btn dojo-learn-btn" type="button">비급 해금</button></div>'
            : '';
        card.innerHTML = `
          <div class="item-icon"><img src="./assets/ui/${sk.icon}.png?v=v14" alt="${sk.name}" /></div>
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
      this.el.modalTitle.textContent = "사냥터 단계 선택";
      body.innerHTML = `
        <div class="stat-strip">
          <div class="stat-chip">단계가 높을수록 더 강한 몬스터와 상위 검조각·영단 조각·전용 보검이 나옵니다.</div>
        </div>
        <div class="item-list" id="stage-list"></div>
      `;
      const list = body.querySelector("#stage-list");
      for (const hs of HUNTING_STAGES) {
        const card = document.createElement("div");
        card.className = "item-card";
        card.innerHTML = `
          <div class="item-info">
            <div class="item-title">${hs.title}</div>
            <div class="item-desc">난이도: ${hs.difficulty} · 드롭: ${hs.dropsText}</div>
          </div>
          <button class="item-act-btn" type="button">입장</button>
        `;
        card.querySelector("button").addEventListener("click", () => {
          this.closeModal();
          this.engine.requestWarp(hs.id, 118);
        });
        list.appendChild(card);
      }
    } else if (this.currentModal === "smith") {
      this.el.modalTitle.textContent = "화산 대장간 · 검 제작";
      body.innerHTML = `
        <div class="stat-strip">
          <div class="stat-chip"><img src="./assets/items/icon_silver.png?v=v14" />은량 ${st.silver}</div>
          <div class="stat-chip"><img src="./assets/items/icon_shard_sword.png?v=v14" />청강 ${st.shards.shard_steel || 0}</div>
          <div class="stat-chip"><img src="./assets/items/icon_shard_sword.png?v=v14" />홍매 ${st.shards.shard_plum || 0}</div>
          <div class="stat-chip"><img src="./assets/items/icon_shard_sword.png?v=v14" />적염 ${st.shards.shard_flame || 0}</div>
        </div>
        <div class="stat-strip mat-strip">
          ${CRAFT_MATERIALS.map((m) => '<div class="stat-chip"><img src="' + m.icon + '?v=v14" />' + m.name + ' ' + ((st.materials && st.materials[m.id]) || 0) + '</div>').join("")}
        </div>
        <div class="item-list" id="smith-list"></div>
      `;
      const list = body.querySelector("#smith-list");
      const craftable = SWORDS.filter((s) => s.obtain === "craft");
      for (const sw of craftable) {
        const owned = st.ownedSwords.includes(sw.id);
        const eq = st.equippedSword === sw.id;
        const shInfo = sw.shardId ? SHARD_MAP[sw.shardId] : null;
        const haveSh = sw.shardId ? (st.shards[sw.shardId] || 0) : 0;
        const matEntries = Object.entries(sw.materials || {});
        const matsOk = matEntries.every(([mid, need]) => ((st.materials && st.materials[mid]) || 0) >= need);
        const canCraft = !owned && haveSh >= sw.shards && st.silver >= sw.silver && matsOk;
        const matChips = owned ? "" : '<div class="mat-chips">' + matEntries.map(([mid, need]) => {
          const m = CRAFT_MATERIAL_MAP[mid];
          const have = (st.materials && st.materials[mid]) || 0;
          const nm = m ? m.name : mid;
          return '<span class="mat-chip ' + (have >= need ? "met" : "lack") + '"><img src="' + (m ? m.icon : "") + '?v=v14" alt="' + nm + '" />' + nm + ' <b>' + have + '/' + need + '</b></span>';
        }).join("") + '</div>';
        const card = document.createElement("div");
        card.className = "item-card" + (eq ? " equipped" : "");
        card.innerHTML = `
          <div class="item-icon"><img src="./assets/swords/${sw.id}.png?v=v14" alt="${sw.name}" /></div>
          <div class="item-info">
            <div class="item-title">${sw.name} ${this.rarityPillHtml(sw.rarity)} (공격 +${sw.atk})</div>
            <div class="item-desc">${formatSwordPassives(sw)} · 검기: ${sw.fxName}</div>
            <div class="item-cost">${owned ? "보유 중" : `${shInfo ? shInfo.name : "검조각"} ${haveSh}/${sw.shards}개 · 은량 ${sw.silver}`}</div>
            ${matChips}
          </div>
          <button class="item-act-btn ${eq ? "done" : owned ? "equip" : ""}" ${!owned && !canCraft ? "disabled" : ""} type="button">
            ${eq ? "장착 중" : owned ? "장착" : "제작"}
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
      const bt = this.engine.getBreakthroughStatus();
      const btLine = bt.maxLevel
        ? "현재 최고 경지 도달"
        : bt.met
        ? "현재 경지 영단 조건 충족!"
        : "다음 경지 돌파 필요: " + bt.missingText;
      body.innerHTML = `
        <div class="breakthrough-box">
          <div class="bt-title">경지 돌파 안내 (레벨 ${st.level}${bt.maxLevel ? "" : " → " + (st.level + 1)})</div>
          <div class="bt-detail">${btLine}</div>
        </div>
        <div class="stat-strip">
          <div class="stat-chip"><img src="./assets/items/icon_silver.png?v=v14" />보유 은량 ${st.silver}</div>
          <div class="stat-chip"><img src="./assets/items/icon_elixir_1.png?v=v14" />소환단 조각 ${st.elixirShards.elixir_1 || 0}</div>
          <div class="stat-chip"><img src="./assets/items/icon_elixir_2.png?v=v14" />대환단 조각 ${st.elixirShards.elixir_2 || 0}</div>
          <div class="stat-chip"><img src="./assets/items/icon_elixir_3.png?v=v14" />자하영단 조각 ${st.elixirShards.elixir_3 || 0}</div>
        </div>
        <div class="section-heading">영단 조합 및 복용</div>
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
        const canCraft = have >= el.shardsNeed && st.silver >= el.silverNeed;
        const card = document.createElement("div");
        card.className = "item-card";
        card.innerHTML = `
          <div class="item-icon"><img src="./assets/items/${el.icon}.png?v=v14" alt="${el.name}" /></div>
          <div class="item-info">
            <div class="item-title">${el.tier}단계 · ${el.name} (복용 ${used}회)</div>
            <div class="item-desc">${el.desc}</div>
            <div class="item-cost">${el.shardName} ${have}/${el.shardsNeed}개 · 은량 ${el.silverNeed} (${el.dropHint})</div>
          </div>
          <button class="item-act-btn" ${!canCraft ? "disabled" : ""} type="button">복용</button>
        `;
        card.querySelector("button").addEventListener("click", () => {
          if (this.engine.craftAndUseElixir(el.id)) this.renderModal();
        });
        elList.appendChild(card);
      }
      const pList = body.querySelector("#shop-potions");
      for (const item of POTION_ITEMS) {
        const canBuy = st.silver >= item.costSilver;
        const ownedCnt = item.id === "mp_potion" ? (st.mpPotions || 0) : this.engine.getHpPotionCount(item.id);
        const card = document.createElement("div");
        card.className = "item-card";
        card.innerHTML = `
          <div class="item-icon"><img src="./assets/items/${item.icon}.png?v=v14" alt="${item.name}" /></div>
          <div class="item-info">
            <div class="item-title">${item.name} (보유 ${ownedCnt})</div>
            <div class="item-desc">${item.desc}</div>
            <div class="item-cost">은량 ${item.costSilver}</div>
          </div>
          <button class="item-act-btn" ${!canBuy ? "disabled" : ""} type="button">구매</button>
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
        const canBuy = !owned && st.silver >= sw.shopSilver;
        const card = document.createElement("div");
        card.className = "item-card" + (eq ? " equipped" : "");
        card.innerHTML = `
          <div class="item-icon"><img src="./assets/swords/${sw.id}.png?v=v14" alt="${sw.name}" /></div>
          <div class="item-info">
            <div class="item-title">${sw.name} ${this.rarityPillHtml(sw.rarity)} (공격 +${sw.atk})</div>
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
          <button id="pause-village" class="item-act-btn" type="button">화산파 본관 마을로 복귀</button>
          <button id="pause-reset" class="item-act-btn" style="background:#5c2838;" type="button">처음부터 새로 시작</button>
        </div>
      `;
      body.querySelector("#pause-resume").addEventListener("click", () => this.closeModal());
      body.querySelector("#pause-village").addEventListener("click", () => {
        this.closeModal();
        this.engine.requestWarp("village", 215);
      });
      body.querySelector("#pause-reset").addEventListener("click", () => {
        try { localStorage.removeItem("maehwa_v5_save"); } catch {}
        this.closeModal();
        this.engine.resetState();
        this.engine.loadMap("village", 215, true);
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

    if (this.lastTier !== stage.tier) {
      this.lastTier = stage.tier;
      drawHeroPortrait(this.el.portrait, stage.tier);
    }

    this.el.lvBadge.textContent = "Lv." + st.level;
    this.el.stage.textContent = `${stage.stage}단계 · ${stage.title}`;

    const hpPct = Math.max(0, Math.min(100, (st.hp / maxHp) * 100));
    const mpPct = Math.max(0, Math.min(100, (st.mp / maxMp) * 100));
    const expPct = Math.max(0, Math.min(100, (st.exp / nextExp) * 100));

    this.el.hpFill.style.width = hpPct + "%";
    this.el.hpGhost.style.width = hpPct + "%";
    this.el.hpText.textContent = `${Math.ceil(st.hp)}/${maxHp}`;

    this.el.mpFill.style.width = mpPct + "%";
    this.el.mpText.textContent = `${Math.floor(st.mp)}/${maxMp}`;
    this.el.expFill.style.width = expPct + "%";
    if (this.el.expText) this.el.expText.textContent = `${st.exp}/${nextExp}`;

    if (this.el.hudBreakthrough) {
      if (st.level < 8 && st.exp >= nextExp) {
        const bt = this.engine.getBreakthroughStatus();
        if (!bt.maxLevel && !bt.met) {
          this.el.hudBreakthrough.textContent = "돌파 필요: " + bt.missingText;
          this.el.hudBreakthrough.classList.remove("hidden");
        } else {
          this.el.hudBreakthrough.classList.add("hidden");
        }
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
      const wantSrc = "./assets/items/" + bestPot.icon + ".png?v=v14";
      if (!this.el.quickHpImg.src.endsWith(wantSrc.slice(1))) {
        this.el.quickHpImg.src = wantSrc;
      }
    }
    if (this.el.quickHpName) this.el.quickHpName.textContent = bestPot.shortName || "금창약";
    this.el.quickHpCnt.textContent = String(hpCnt);
    this.el.quickMpCnt.textContent = String(st.mpPotions);
    this.el.quickHp.classList.toggle("empty", totalHp <= 0);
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
        const wantSrc = "./assets/ui/" + sk.icon + ".png?v=v14";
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

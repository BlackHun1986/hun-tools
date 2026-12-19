import {
  expForNextLevel, SWORDS, SWORD_MAP, SKILLS, SHOP_ITEMS, QUESTS
} from "./data.js";
import { drawHeroPortrait } from "./assets.js";
import { SFX } from "./audio.js";
import { MAPS } from "./maps.js";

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
      touch: document.getElementById("touch-controls"),
      dpad: document.getElementById("dpad"),
      dpadInd: document.getElementById("dpad-ind"),
      ctxBtn: document.getElementById("ctx-action"),
      quickHp: document.getElementById("quick-hp"),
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
      btnBag: document.getElementById("btn-bag"),
      btnQuest: document.getElementById("btn-quest"),
      btnSound: document.getElementById("btn-sound"),
      btnPause: document.getElementById("btn-pause"),
    };

    this.actButtons = {};
    document.querySelectorAll(".act-btn").forEach((btn) => {
      this.actButtons[btn.dataset.act] = {
        btn,
        cd: btn.querySelector(".act-cd"),
        sec: btn.querySelector(".act-sec"),
        lock: btn.querySelector(".act-lock")
      };
    });

    this.bindControls();
  }

  bindControls() {
    // D-pad pointer/touch drag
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

    // Action emblem buttons
    for (const [actId, info] of Object.entries(this.actButtons)) {
      info.btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        info.btn.classList.add("pressed");
        this.engine.triggerAction(actId);
      });
      const release = () => info.btn.classList.remove("pressed");
      info.btn.addEventListener("pointerup", release);
      info.btn.addEventListener("pointercancel", release);
      info.btn.addEventListener("pointerleave", release);
    }

    // Contextual action button
    this.el.ctxBtn.addEventListener("click", () => this.engine.triggerContext());

    // Potion quick-slots
    this.el.quickHp.addEventListener("click", () => this.engine.usePotion("hp"));
    this.el.quickMp.addEventListener("click", () => this.engine.usePotion("mp"));

    // Top HUD buttons
    this.el.btnBag.addEventListener("click", () => this.openModal("bag"));
    this.el.btnQuest.addEventListener("click", () => this.openModal("quest"));
    this.el.btnPause.addEventListener("click", () => this.openModal("pause"));
    this.el.btnSound.addEventListener("click", () => {
      const muted = SFX.toggleMute();
      this.el.btnSound.classList.toggle("muted", muted);
    });

    // Modal close
    this.el.modalClose.addEventListener("click", () => this.closeModal());
    this.el.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === this.el.modalBackdrop) this.closeModal();
    });

    // Story dialogue advance & skip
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
      if (this.storyChar >= line.text.length) {
        clearInterval(this.storyTimer);
      }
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

  renderModal() {
    const st = this.engine.state;
    const stage = this.engine.getCurrentStage();
    const body = this.el.modalBody;
    body.innerHTML = "";

    if (this.currentModal === "bag") {
      this.el.modalTitle.textContent = "가방 · 장비";
      body.innerHTML = `
        <div class="stat-strip">
          <div class="stat-chip">레벨 ${st.level} (${stage.stage}단계 ${stage.title})</div>
          <div class="stat-chip">공격력 ${this.engine.getAttackPower()}</div>
          <div class="stat-chip"><img src="./assets/items/icon_silver.png" />은량 ${st.silver}</div>
          <div class="stat-chip"><img src="./assets/items/icon_shard_sword.png" />검 조각 ${st.swordShards}</div>
          <div class="stat-chip"><img src="./assets/items/icon_shard_pill.png" />영단 조각 ${st.pillShards}</div>
        </div>
        <div class="item-list" id="bag-swords"></div>
      `;
      const list = body.querySelector("#bag-swords");
      for (const id of st.ownedSwords) {
        const sw = SWORD_MAP[id];
        if (!sw) continue;
        const eq = st.equippedSword === id;
        const card = document.createElement("div");
        card.className = "item-card" + (eq ? " equipped" : "");
        card.innerHTML = `
          <div class="item-icon"><img src="./assets/swords/${sw.id}.png" alt="${sw.name}" /></div>
          <div class="item-info">
            <div class="item-title">${sw.name}</div>
            <div class="item-desc">공격력 +${sw.atk} · 고유 검기: ${sw.fxName}</div>
          </div>
          <button class="item-act-btn ${eq ? "done" : "equip"}" type="button">${eq ? "장착 중" : "장착"}</button>
        `;
        if (!eq) {
          card.querySelector("button").addEventListener("click", () => {
            this.engine.craftOrEquipSword(sw.id);
            this.renderModal();
          });
        }
        list.appendChild(card);
      }
    } else if (this.currentModal === "smith") {
      this.el.modalTitle.textContent = "화산 대장간 · 검 제작";
      body.innerHTML = `
        <div class="stat-strip">
          <div class="stat-chip"><img src="./assets/items/icon_silver.png" />보유 은량 ${st.silver}</div>
          <div class="stat-chip"><img src="./assets/items/icon_shard_sword.png" />보유 검 조각 ${st.swordShards}</div>
          <div class="stat-chip">검을 장착하면 손에 든 검과 검기 이펙트가 바뀝니다</div>
        </div>
        <div class="item-list" id="smith-list"></div>
      `;
      const list = body.querySelector("#smith-list");
      for (const sw of SWORDS) {
        const owned = st.ownedSwords.includes(sw.id);
        const eq = st.equippedSword === sw.id;
        const canCraft = !owned && st.swordShards >= sw.shards && st.silver >= sw.silver;
        const card = document.createElement("div");
        card.className = "item-card" + (eq ? " equipped" : "");
        card.innerHTML = `
          <div class="item-icon"><img src="./assets/swords/${sw.id}.png" alt="${sw.name}" /></div>
          <div class="item-info">
            <div class="item-title">${sw.name} (공격 +${sw.atk})</div>
            <div class="item-desc">고유 이펙트: ${sw.fxName}</div>
            <div class="item-cost">${owned ? "보유 중" : `검 조각 ${sw.shards}개 · 은량 ${sw.silver}`}</div>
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
      this.el.modalTitle.textContent = "화산 약방 상점";
      body.innerHTML = `
        <div class="stat-strip">
          <div class="stat-chip"><img src="./assets/items/icon_silver.png" />보유 은량 ${st.silver}</div>
          <div class="stat-chip"><img src="./assets/items/icon_shard_pill.png" />영단 조각 ${st.pillShards}</div>
          <div class="stat-chip"><img src="./assets/items/icon_hp_potion.png" />금창약 ${st.hpPotions}</div>
          <div class="stat-chip"><img src="./assets/items/icon_mp_potion.png" />청심환 ${st.mpPotions}</div>
        </div>
        <div class="item-list" id="shop-list"></div>
      `;
      const list = body.querySelector("#shop-list");
      for (const item of SHOP_ITEMS) {
        const canBuy = st.silver >= item.costSilver && st.pillShards >= item.costPillShards;
        const costText = item.costPillShards > 0
          ? `영단 조각 ${item.costPillShards}개 · 은량 ${item.costSilver}`
          : `은량 ${item.costSilver}`;
        const card = document.createElement("div");
        card.className = "item-card";
        card.innerHTML = `
          <div class="item-icon"><img src="./assets/items/${item.icon}.png" alt="${item.name}" /></div>
          <div class="item-info">
            <div class="item-title">${item.name}</div>
            <div class="item-desc">${item.desc}</div>
            <div class="item-cost">${costText}</div>
          </div>
          <button class="item-act-btn" ${!canBuy ? "disabled" : ""} type="button">구매</button>
        `;
        card.querySelector("button").addEventListener("click", () => {
          if (this.engine.buyShopItem(item.id)) this.renderModal();
        });
        list.appendChild(card);
      }
    } else if (this.currentModal === "quest") {
      this.el.modalTitle.textContent = "문파 임무";
      for (const q of QUESTS) {
        const done = st.questsDone.includes(q.id);
        const card = document.createElement("div");
        card.className = "quest-card" + (done ? " cleared" : "");
        card.innerHTML = `
          <div class="item-title">${done ? "[완료] " : "[진행] "}${q.title}</div>
          <div class="item-desc">${q.desc}</div>
          <div class="item-cost">보상: ${q.rewardText}</div>
        `;
        body.appendChild(card);
      }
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
        this.engine.requestWarp("village", 164);
      });
      body.querySelector("#pause-reset").addEventListener("click", () => {
        try { localStorage.removeItem("maehwa_v3_save"); } catch {}
        this.closeModal();
        this.engine.resetState();
        this.engine.loadMap("village", 164, true);
      });
    }
  }

  // ===== HUD SYNC (called every frame cheaply) =====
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

    this.el.lvBadge.textContent = String(st.level);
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

    this.el.silver.textContent = String(st.silver);
    this.el.mapBadge.textContent = MAPS[this.engine.mapId]?.name || "";

    // Mini active quest line
    const nextQuest = QUESTS.find((q) => !st.questsDone.includes(q.id));
    if (nextQuest) {
      this.el.questMini.textContent = "임무 · " + nextQuest.title;
      this.el.questMini.classList.remove("hidden");
    } else {
      this.el.questMini.classList.add("hidden");
    }

    // Quick potion counts
    this.el.quickHpCnt.textContent = String(st.hpPotions);
    this.el.quickMpCnt.textContent = String(st.mpPotions);
    this.el.quickHp.classList.toggle("empty", st.hpPotions <= 0);
    this.el.quickMp.classList.toggle("empty", st.mpPotions <= 0);

    // Boss HP bar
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

    // Skill button cooldowns, MP shortage, and level locks
    for (const [actId, info] of Object.entries(this.actButtons)) {
      const sk = SKILLS[actId];
      if (!sk) continue;
      const locked = st.level < sk.unlockLv;
      info.btn.classList.toggle("locked", locked);
      if (info.lock) info.lock.classList.toggle("hidden", !locked);

      const rem = p.cds[actId] || 0;
      const cooling = !locked && rem > 0.05 && sk.cd >= 0.8;
      info.btn.classList.toggle("cooling", cooling);
      if (cooling && info.cd && info.sec) {
        info.cd.style.setProperty("--cd", (rem / sk.cd).toFixed(3));
        info.sec.textContent = rem >= 1 ? String(Math.ceil(rem)) : rem.toFixed(1);
      }

      const noMp = !locked && sk.mp > 0 && st.mp < sk.mp;
      info.btn.classList.toggle("no-mp", noMp);
    }
  }
}

import {
  expForNextLevel, ELIXIRS, ELIXIR_MAP, POTION_ITEMS,
  SWORDS, SWORD_MAP, SHARD_TYPES, SHARD_MAP,
  SKILLS, SKILL_SCROLLS, HUNTING_STAGES, QUESTS
} from "./data.js?v=v8b";
import { drawHeroPortrait } from "./assets.js?v=v8b";
import { SFX } from "./audio.js?v=v8b";
import { MAPS } from "./maps.js?v=v8b";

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
      touch: document.getElementById("touch-controls"),
      dpad: document.getElementById("dpad"),
      dpadInd: document.getElementById("dpad-ind"),
      ctxBtn: document.getElementById("btn-action"),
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
        this.engine.triggerAction(actId);
      });
      const release = () => info.btn.classList.remove("pressed");
      info.btn.addEventListener("pointerup", release);
      info.btn.addEventListener("pointercancel", release);
      info.btn.addEventListener("pointerleave", release);
    }

    this.el.ctxBtn.addEventListener("click", () => this.engine.triggerContext());
    this.el.quickHp.addEventListener("click", () => this.engine.usePotion("hp"));
    this.el.quickMp.addEventListener("click", () => this.engine.usePotion("mp"));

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

  renderModal() {
    const st = this.engine.state;
    const stage = this.engine.getCurrentStage();
    const body = this.el.modalBody;
    body.innerHTML = "";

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
        '<button class="elder-tab ' + (this.elderTab === "quests" ? "active" : "") + '" data-tab="quests" type="button">문파 의뢰 (퀘스트 수락 및 보상 수령)' + badge + '</button>',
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
          let tag = "";
          let btn = "";
          if (done || status === "done") {
            tag = "[완료]";
            btn = '<span class="quest-state done">보상 수령 완료</span>';
          } else if (status === "locked") {
            tag = "[잠김]";
            btn = '<span class="quest-state locked">이전 의뢰 완료 후 개방</span>';
          } else if (status === "offer") {
            tag = "[수락 가능]";
            btn = '<button class="item-act-btn quest-accept" type="button">의뢰 수락</button>';
          } else if (status === "ready") {
            tag = "[보고 가능]";
            btn = '<button class="item-act-btn quest-claim" type="button">보상 수령</button>';
          } else {
            tag = "[진행 중]";
            btn = '<span class="quest-state active">진행 중</span>';
          }
          const pct = Math.round((prog.cur / prog.need) * 100);
          const showProg = status !== "locked" && status !== "offer";
          let progHtml = "";
          if (showProg) {
            progHtml = '<div class="quest-prog"><span>' + q.goal.label + " " + prog.cur + " / " + prog.need + '</span><div class="quest-bar"><i style="width:' + pct + '%"></i></div></div>';
          } else if (status === "offer") {
            progHtml = '<div class="quest-prog"><span>목표: ' + q.goal.label + " " + prog.cur + " / " + prog.need + "</span></div>";
          }
          card.innerHTML =
            '<div class="quest-main">' +
              '<div class="item-title"><span class="quest-no">' + (i + 1) + '.</span> ' + tag + " " + q.title + "</div>" +
              '<div class="item-desc">' + q.desc + "</div>" +
              progHtml +
              '<div class="item-cost">보상: ' + q.rewardText + "</div>" +
            "</div>" +
            '<div class="quest-side">' + btn + "</div>";
          const ab = card.querySelector(".quest-accept");
          if (ab) ab.addEventListener("click", () => { if (eng.acceptQuest(q.id)) this.renderModal(); });
          const cb = card.querySelector(".quest-claim");
          if (cb) cb.addEventListener("click", () => { if (eng.claimQuest(q.id)) this.renderModal(); });
          list.appendChild(card);
        });
      } else {
        panel.innerHTML =
          '<div class="stat-strip">' +
            '<div class="stat-chip">장문인 현종: "낙화는 이미 익혔지. 사냥터에서 흩어진 비급 페이지를 모아 오면 삼연참과 만개를 전수해 주마."</div>' +
          "</div>" +
          '<div class="item-list" id="elder-skills"></div>';
        const list = panel.querySelector("#elder-skills");
        for (const sk of SKILL_SCROLLS) {
          const learned = !sk.needScroll || st.unlockedSkills.includes(sk.id);
          const have = st.skillPages[sk.pageId] || 0;
          const canLearn = !learned && have >= sk.pagesNeed;
          const card = document.createElement("div");
          card.className = "item-card" + (learned ? " equipped" : "");
          card.innerHTML =
            '<div class="item-icon"><img src="./assets/ui/' + sk.icon + '.png" alt="' + sk.name + '" /></div>' +
            '<div class="item-info">' +
              '<div class="item-title">' + sk.name + " (내공 " + sk.mp + ")" + (sk.starter ? ' <span class="starter-tag">기본 무공</span>' : "") + "</div>" +
              '<div class="item-desc">' + sk.desc + "</div>" +
              '<div class="item-cost">' + (learned ? (sk.starter ? "처음부터 익힌 기본 무공" : "전수 완료") : sk.pageName + " " + have + " / " + sk.pagesNeed + "장 (" + sk.dropHint + ")") + "</div>" +
            "</div>" +
            '<button class="item-act-btn ' + (learned ? "done" : "") + '" ' + (!learned && !canLearn ? "disabled" : "") + ' type="button">' +
              (learned ? "습득 완료" : "전수 받기") +
            "</button>";
          if (!learned) {
            card.querySelector("button").addEventListener("click", () => {
              if (this.engine.learnSkillFromElder(sk.id)) this.renderModal();
            });
          }
          list.appendChild(card);
        }
      }
    } else if (this.currentModal === "stages") {
      this.el.modalTitle.textContent = "사냥터 단계 선택";
      body.innerHTML = `
        <div class="stat-strip">
          <div class="stat-chip">단계가 높을수록 더 강한 몬스터와 상위 검조각·비급 페이지가 나옵니다.</div>
        </div>
        <div class="item-list" id="stage-list"></div>
      `;
      const list = body.querySelector("#stage-list");
      for (const hs of HUNTING_STAGES) {
        const card = document.createElement("div");
        card.className = "item-card" + (hs.upcoming ? " upcoming" : "");
        card.innerHTML = `
          <div class="item-info">
            <div class="item-title">${hs.title}</div>
            <div class="item-desc">난이도: ${hs.difficulty} · 드롭: ${hs.dropsText}</div>
          </div>
          ${hs.upcoming
            ? `<span class="badge-upcoming">추후 업데이트 예정</span>`
            : `<button class="item-act-btn" type="button">입장</button>`
          }
        `;
        if (!hs.upcoming) {
          card.querySelector("button").addEventListener("click", () => {
            this.closeModal();
            this.engine.requestWarp(hs.id, 118);
          });
        }
        list.appendChild(card);
      }
    } else if (this.currentModal === "bag") {
      this.el.modalTitle.textContent = "가방 · 경지 돌파 및 재료";
      const nextExp = expForNextLevel(st.level);
      const bt = this.engine.getBreakthroughStatus();
      const btDetail = bt.maxLevel
        ? "최고 경지에 도달했습니다."
        : bt.upcoming
        ? "다음 경지 돌파: " + bt.label
        : bt.met
        ? "영단 조건 충족! 경험치 " + st.exp + " / " + nextExp + " 채우면 즉시 돌파"
        : "경험치 " + st.exp + " / " + nextExp + " · 돌파 필요: " + bt.missingText;
      const elixirChips = ELIXIRS.map((el) => el.upcoming
        ? '<div class="stat-chip" style="opacity:0.65">' + el.tier + "단계 " + el.name + " (추후 업데이트 예정)</div>"
        : '<div class="stat-chip"><img src="./assets/items/icon_shard_pill.png" />' + el.name + " 복용 " + (st.elixirsUsed[el.id] || 0) + "회 · 조각 " + (st.elixirShards[el.id] || 0) + "</div>"
      ).join("");
      body.innerHTML =
        '<div class="breakthrough-box">' +
          '<div class="bt-title">현재 경지 · 레벨 ' + st.level + " (" + stage.stage + "단계 " + stage.title + ")</div>" +
          '<div class="bt-detail">' + btDetail + "</div>" +
        "</div>" +
        '<div class="stat-strip">' +
          '<div class="stat-chip">체력 ' + this.engine.getMaxHp() + "</div>" +
          '<div class="stat-chip">내공 ' + this.engine.getMaxMp() + "</div>" +
          '<div class="stat-chip">공격력 ' + this.engine.getAttackPower() + "</div>" +
          '<div class="stat-chip"><img src="./assets/items/icon_silver.png" />은량 ' + st.silver + "</div>" +
          '<div class="stat-chip"><img src="./assets/items/icon_hp_potion.png" />금창약 ' + st.hpPotions + "</div>" +
          '<div class="stat-chip"><img src="./assets/items/icon_mp_potion.png" />청심환 ' + st.mpPotions + "</div>" +
        "</div>" +
        '<div class="section-heading">5단계 영단 복용 현황 · 영단 조각</div>' +
        '<div class="stat-strip">' + elixirChips + "</div>" +
        '<div class="section-heading">단계별 검조각 · 비급 페이지</div>' +
        '<div class="stat-strip">' +
          '<div class="stat-chip"><img src="./assets/items/icon_shard_sword.png" />청강 검조각 ' + (st.shards.shard_steel || 0) + "</div>" +
          '<div class="stat-chip"><img src="./assets/items/icon_shard_sword.png" />홍매 검조각 ' + (st.shards.shard_plum || 0) + "</div>" +
          '<div class="stat-chip"><img src="./assets/items/icon_shard_sword.png" />적염 검조각 ' + (st.shards.shard_flame || 0) + "</div>" +
          '<div class="stat-chip">삼연참 비급 ' + (st.skillPages.page_skill2 || 0) + "/8</div>" +
          '<div class="stat-chip">만개 비급 ' + (st.skillPages.page_skill3 || 0) + "/12</div>" +
        "</div>" +
        '<div class="section-heading">보유 검 (터치하여 즉시 장착)</div>' +
        '<div class="item-list" id="bag-swords"></div>';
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
          <div class="stat-chip"><img src="./assets/items/icon_silver.png" />은량 ${st.silver}</div>
          <div class="stat-chip"><img src="./assets/items/icon_shard_sword.png" />청강 ${st.shards.shard_steel || 0}</div>
          <div class="stat-chip"><img src="./assets/items/icon_shard_sword.png" />홍매 ${st.shards.shard_plum || 0}</div>
          <div class="stat-chip"><img src="./assets/items/icon_shard_sword.png" />적염 ${st.shards.shard_flame || 0}</div>
        </div>
        <div class="item-list" id="smith-list"></div>
      `;
      const list = body.querySelector("#smith-list");
      for (const sw of SWORDS) {
        const owned = st.ownedSwords.includes(sw.id);
        const eq = st.equippedSword === sw.id;
        const shInfo = sw.shardId ? SHARD_MAP[sw.shardId] : null;
        const haveSh = sw.shardId ? (st.shards[sw.shardId] || 0) : 0;
        const canCraft = !sw.upcoming && !owned && haveSh >= sw.shards && st.silver >= sw.silver;
        const card = document.createElement("div");
        card.className = "item-card" + (eq ? " equipped" : "") + (sw.upcoming ? " upcoming" : "");
        card.innerHTML = `
          <div class="item-icon"><img src="./assets/swords/${sw.id}.png" alt="${sw.name}" /></div>
          <div class="item-info">
            <div class="item-title">${sw.tier > 0 ? sw.tier + "단계 · " : ""}${sw.name} (공격 +${sw.atk})</div>
            <div class="item-desc">고유 이펙트: ${sw.fxName}</div>
            <div class="item-cost">${
              sw.upcoming
                ? "추후 업데이트 예정"
                : owned
                ? "보유 중"
                : `${shInfo ? shInfo.name : "검조각"} ${haveSh}/${sw.shards}개 · 은량 ${sw.silver}`
            }</div>
          </div>
          ${sw.upcoming
            ? `<span class="badge-upcoming">추후 업데이트</span>`
            : `<button class="item-act-btn ${eq ? "done" : owned ? "equip" : ""}" ${!owned && !canCraft ? "disabled" : ""} type="button">
                ${eq ? "장착 중" : owned ? "장착" : "제작"}
              </button>`
          }
        `;
        if (!sw.upcoming && !eq) {
          card.querySelector("button").addEventListener("click", () => {
            if (this.engine.craftOrEquipSword(sw.id)) this.renderModal();
          });
        }
        list.appendChild(card);
      }
    } else if (this.currentModal === "shop") {
      this.el.modalTitle.textContent = "화산 약방 상점 · 5단계 영단";
      const bt = this.engine.getBreakthroughStatus();
      const btLine = bt.maxLevel
        ? "최고 경지 도달"
        : bt.upcoming
        ? "다음 경지 돌파: " + bt.label
        : bt.met
        ? "현재 경지 영단 조건 충족!"
        : "다음 경지 돌파 필요: " + bt.missingText;
      body.innerHTML =
        '<div class="breakthrough-box">' +
          '<div class="bt-title">경지 돌파 안내 (레벨 ' + st.level + " → " + Math.min(10, st.level + 1) + ")</div>" +
          '<div class="bt-detail">' + btLine + "</div>" +
        "</div>" +
        '<div class="stat-strip">' +
          '<div class="stat-chip"><img src="./assets/items/icon_silver.png" />보유 은량 ' + st.silver + "</div>" +
          '<div class="stat-chip"><img src="./assets/items/icon_shard_pill.png" />소환단 조각 ' + (st.elixirShards.elixir_1 || 0) + "</div>" +
          '<div class="stat-chip"><img src="./assets/items/icon_shard_pill.png" />대환단 조각 ' + (st.elixirShards.elixir_2 || 0) + "</div>" +
          '<div class="stat-chip"><img src="./assets/items/icon_shard_pill.png" />자하영단 조각 ' + (st.elixirShards.elixir_3 || 0) + "</div>" +
        "</div>" +
        '<div class="section-heading">5단계 영단 조합 및 복용 (경지 돌파 필수)</div>' +
        '<div class="item-list" id="shop-elixirs"></div>' +
        '<div class="section-heading">회복약 구매</div>' +
        '<div class="item-list" id="shop-potions"></div>';
      const elList = body.querySelector("#shop-elixirs");
      for (const el of ELIXIRS) {
        const have = st.elixirShards[el.id] || 0;
        const used = st.elixirsUsed[el.id] || 0;
        const canCraft = !el.upcoming && have >= el.shardsNeed && st.silver >= el.silverNeed;
        const card = document.createElement("div");
        card.className = "item-card" + (el.upcoming ? " upcoming" : "");
        const titleExtra = el.upcoming ? "" : " (복용 " + used + "회)";
        const costLine = el.upcoming
          ? "추후 업데이트 예정"
          : el.shardName + " " + have + "/" + el.shardsNeed + "개 · 은량 " + el.silverNeed + " (" + el.dropHint + ")";
        const btnHtml = el.upcoming
          ? '<span class="badge-upcoming">추후 업데이트</span>'
          : '<button class="item-act-btn" ' + (!canCraft ? "disabled" : "") + ' type="button">복용</button>';
        card.innerHTML =
          '<div class="item-icon"><img src="./assets/items/icon_shard_pill.png" alt="' + el.name + '" /></div>' +
          '<div class="item-info">' +
            '<div class="item-title">' + el.tier + "단계 · " + el.name + titleExtra + "</div>" +
            '<div class="item-desc">' + el.desc + "</div>" +
            '<div class="item-cost">' + costLine + "</div>" +
          "</div>" + btnHtml;
        if (!el.upcoming) {
          card.querySelector("button").addEventListener("click", () => {
            if (this.engine.craftAndUseElixir(el.id)) this.renderModal();
          });
        }
        elList.appendChild(card);
      }
      const pList = body.querySelector("#shop-potions");
      for (const item of POTION_ITEMS) {
        const canBuy = st.silver >= item.costSilver;
        const card = document.createElement("div");
        card.className = "item-card";
        card.innerHTML =
          '<div class="item-icon"><img src="./assets/items/' + item.icon + '.png" alt="' + item.name + '" /></div>' +
          '<div class="item-info">' +
            '<div class="item-title">' + item.name + "</div>" +
            '<div class="item-desc">' + item.desc + "</div>" +
            '<div class="item-cost">은량 ' + item.costSilver + "</div>" +
          "</div>" +
          '<button class="item-act-btn" ' + (!canBuy ? "disabled" : "") + ' type="button">구매</button>';
        card.querySelector("button").addEventListener("click", () => {
          if (this.engine.buyPotion(item.id)) this.renderModal();
        });
        pList.appendChild(card);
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

    if (this.el.hudBreakthrough) {
      if (st.level < 10 && st.exp >= nextExp) {
        const bt = this.engine.getBreakthroughStatus();
        if (bt.upcoming) {
          this.el.hudBreakthrough.textContent = "추후 업데이트: " + bt.label;
          this.el.hudBreakthrough.classList.remove("hidden");
        } else if (!bt.met) {
          this.el.hudBreakthrough.textContent = "돌파 필요: " + bt.missingText;
          this.el.hudBreakthrough.classList.remove("hidden");
        } else {
          this.el.hudBreakthrough.classList.add("hidden");
        }
      } else {
        this.el.hudBreakthrough.classList.add("hidden");
      }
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

    this.el.quickHpCnt.textContent = String(st.hpPotions);
    this.el.quickMpCnt.textContent = String(st.mpPotions);
    this.el.quickHp.classList.toggle("empty", st.hpPotions <= 0);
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
      const sk = SKILLS[actId];
      if (!sk) continue;
      const locked = !this.engine.isSkillUnlocked(actId);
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

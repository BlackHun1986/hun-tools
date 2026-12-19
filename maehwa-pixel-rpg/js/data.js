// 100% 순수 한글 데이터 — 한자 사용 금지

export const CANVAS_W = 640;
export const CANVAS_H = 360;
export const GROUND_Y = 308;

export const GROWTH_STAGES = [
  { stage: 1,  lv: 1,  title: "입문 동자",       tier: "hero_tier1", hpBonus: 0,   mpBonus: 0,   atkBonus: 0,  aura: false },
  { stage: 2,  lv: 2,  title: "화산 외문 제자",  tier: "hero_tier1", hpBonus: 20,  mpBonus: 10,  atkBonus: 4,  aura: false },
  { stage: 3,  lv: 3,  title: "화산 내문 제자",  tier: "hero_tier1", hpBonus: 44,  mpBonus: 20,  atkBonus: 8,  aura: false },
  { stage: 4,  lv: 4,  title: "매화 검수",       tier: "hero_tier2", hpBonus: 72,  mpBonus: 32,  atkBonus: 13, aura: false },
  { stage: 5,  lv: 5,  title: "화산 정예 제자",  tier: "hero_tier2", hpBonus: 105, mpBonus: 44,  atkBonus: 19, aura: false },
  { stage: 6,  lv: 6,  title: "매화검 후인",     tier: "hero_tier2", hpBonus: 142, mpBonus: 58,  atkBonus: 26, aura: true  },
  { stage: 7,  lv: 7,  title: "일류 검객",       tier: "hero_tier2", hpBonus: 185, mpBonus: 74,  atkBonus: 34, aura: true  },
  { stage: 8,  lv: 8,  title: "절정 고수",       tier: "hero_tier3", hpBonus: 235, mpBonus: 92,  atkBonus: 43, aura: true  },
  { stage: 9,  lv: 9,  title: "화산 장로급",     tier: "hero_tier3", hpBonus: 290, mpBonus: 112, atkBonus: 54, aura: true  },
  { stage: 10, lv: 10, title: "매화검존 완전체", tier: "hero_tier3", hpBonus: 360, mpBonus: 140, atkBonus: 68, aura: true  },
];

// 묵직한 10단계 경험치 곡선 (레벨 1→2: 300, 2→3: 750 ... 9→10: 26000)
export const LEVEL_EXP = [0, 300, 750, 1500, 2800, 4800, 7800, 12000, 18000, 26000];

export function getStageForLevel(level) {
  let s = GROWTH_STAGES[0];
  for (const st of GROWTH_STAGES) {
    if (level >= st.lv) s = st;
  }
  return s;
}

export function expForNextLevel(level) {
  if (level < LEVEL_EXP.length) return LEVEL_EXP[level];
  return 26000;
}

// 5단계 영단 (1~3단계 오픈, 4~5단계 추후 업데이트 예정)
export const ELIXIRS = [
  {
    id: "elixir_1",
    tier: 1,
    name: "소환단",
    shardName: "소환단 조각",
    shardsNeed: 15,
    silverNeed: 220,
    hp: 18, mp: 10, atk: 3,
    color: "#ff99cc",
    dropHint: "1단계 이상 사냥터",
    upcoming: false,
    desc: "1단계 영단. 복용 시 최대 체력 +18, 내공 +10, 공격력 +3 영구 상승."
  },
  {
    id: "elixir_2",
    tier: 2,
    name: "대환단",
    shardName: "대환단 조각",
    shardsNeed: 20,
    silverNeed: 480,
    hp: 32, mp: 18, atk: 6,
    color: "#ff72a8",
    dropHint: "2단계 이상 사냥터",
    upcoming: false,
    desc: "2단계 영단. 복용 시 최대 체력 +32, 내공 +18, 공격력 +6 영구 상승."
  },
  {
    id: "elixir_3",
    tier: 3,
    name: "자하영단",
    shardName: "자하영단 조각",
    shardsNeed: 28,
    silverNeed: 950,
    hp: 50, mp: 28, atk: 10,
    color: "#d47aff",
    dropHint: "3단계 사냥터 · 화산 맹호",
    upcoming: false,
    desc: "3단계 영단. 복용 시 최대 체력 +50, 내공 +28, 공격력 +10 영구 상승."
  },
  {
    id: "elixir_4",
    tier: 4,
    name: "매화신단",
    shardName: "매화신단 조각",
    shardsNeed: 36,
    silverNeed: 1650,
    hp: 75, mp: 42, atk: 16,
    color: "#ff8c66",
    dropHint: "추후 업데이트 예정",
    upcoming: true,
    desc: "4단계 영단. 추후 업데이트 예정."
  },
  {
    id: "elixir_5",
    tier: 5,
    name: "태청금단",
    shardName: "태청금단 조각",
    shardsNeed: 48,
    silverNeed: 2800,
    hp: 110, mp: 60, atk: 24,
    color: "#ffd452",
    dropHint: "추후 업데이트 예정",
    upcoming: true,
    desc: "5단계 영단. 추후 업데이트 예정."
  }
];

export const ELIXIR_MAP = Object.fromEntries(ELIXIRS.map((e) => [e.id, e]));

// 경지 돌파 조건 (경험치 100% + 누적 영단 복용 수 모두 충족 시 돌파!)
export const BREAKTHROUGHS = {
  1: { reqs: [{ id: "elixir_1", need: 1 }] },
  2: { reqs: [{ id: "elixir_1", need: 3 }] },
  3: { reqs: [{ id: "elixir_1", need: 5 }, { id: "elixir_2", need: 1 }] },
  4: { reqs: [{ id: "elixir_2", need: 3 }] },
  5: { reqs: [{ id: "elixir_2", need: 5 }, { id: "elixir_3", need: 1 }] },
  6: { reqs: [{ id: "elixir_3", need: 3 }] },
  7: { reqs: [{ id: "elixir_3", need: 6 }] },
  8: { upcoming: true, label: "매화신단 (추후 업데이트 예정)" },
  9: { upcoming: true, label: "태청금단 (추후 업데이트 예정)" }
};

export const SHARD_TYPES = [
  { id: "shard_steel",   name: "청강 검조각", color: "#7ad6ff", stageHint: "1단계 이상" },
  { id: "shard_plum",    name: "홍매 검조각", color: "#ff7fa8", stageHint: "2단계 이상" },
  { id: "shard_flame",   name: "적염 검조각", color: "#ff9248", stageHint: "3단계 이상" },
  { id: "shard_thunder", name: "벽력 검조각", color: "#7ee8ff", stageHint: "추후 업데이트 예정", upcoming: true },
  { id: "shard_legend",  name: "신검 조각",   color: "#ffd452", stageHint: "추후 업데이트 예정", upcoming: true },
];

export const SHARD_MAP = Object.fromEntries(SHARD_TYPES.map((s) => [s.id, s]));

export const SWORDS = [
  {
    id: "sword_wood", tier: 0, name: "낡은 목검", atk: 12, range: 48,
    shardId: null, shards: 0, silver: 0,
    fx: "fx_wind", fxName: "바람 참격", color: "#f4ead5", particle: "wind", sfx: "wind",
    upcoming: false, desc: "오래 깎은 목검. 가벼운 바람 검기를 일으킨다."
  },
  {
    id: "sword_steel", tier: 1, name: "청강검", atk: 26, range: 54,
    shardId: "shard_steel", shards: 12, silver: 180,
    fx: "fx_steel", fxName: "청강 검기", color: "#7ad6ff", particle: "steel", sfx: "steel",
    upcoming: false, desc: "1단계 명검. 서늘한 푸른 강철 검기를 뿜는다."
  },
  {
    id: "sword_plum", tier: 2, name: "홍매검", atk: 44, range: 58,
    shardId: "shard_plum", shards: 24, silver: 450,
    fx: "fx_plum", fxName: "홍매 꽃잎", color: "#ff6e9c", particle: "plum", sfx: "plum",
    upcoming: false, desc: "2단계 명검. 휘두를 때마다 붉은 매화 꽃잎이 흩날린다."
  },
  {
    id: "sword_flame", tier: 3, name: "적염검", atk: 66, range: 62,
    shardId: "shard_flame", shards: 40, silver: 950,
    fx: "fx_flame", fxName: "화염 파동", color: "#ff7b29", particle: "flame", sfx: "flame",
    upcoming: false, desc: "3단계 명검. 뜨거운 화염 파동과 불티로 적을 불태운다."
  },
  {
    id: "sword_thunder", tier: 4, name: "벽력검", atk: 92, range: 66,
    shardId: "shard_thunder", shards: 55, silver: 1600,
    fx: "fx_thunder", fxName: "번개 섬광", color: "#5ce1ff", particle: "thunder", sfx: "thunder",
    upcoming: true, desc: "4단계 명검. 추후 업데이트 예정."
  },
  {
    id: "sword_legend", tier: 5, name: "매화검존의 신검", atk: 130, range: 72,
    shardId: "shard_legend", shards: 75, silver: 2800,
    fx: "fx_legend", fxName: "황금 매화 만개", color: "#ffd452", particle: "legend", sfx: "legend",
    upcoming: true, desc: "5단계 신검. 추후 업데이트 예정."
  }
];

export const SWORD_MAP = Object.fromEntries(SWORDS.map((s) => [s.id, s]));

export const SKILLS = {
  attack: { id: "attack", name: "검격",   mp: 0,  cd: 0.28, mult: 1.0,  needScroll: false },
  dash:   { id: "dash",   name: "경공",   mp: 0,  cd: 1.3,  mult: 0.0,  needScroll: false },
  skill1: {
    id: "skill1", name: "낙화", mp: 14, cd: 3.0, mult: 1.7, needScroll: false, starter: true,
    pageId: "page_skill1", pageName: "낙화 비급 페이지", pagesNeed: 5,
    icon: "btn_skill1", dropHint: "1단계 사냥터",
    desc: "전방으로 날카로운 검기 파동을 날린다."
  },
  skill2: {
    id: "skill2", name: "삼연참", mp: 22, cd: 4.5, mult: 1.3, needScroll: true,
    pageId: "page_skill2", pageName: "삼연참 비급 페이지", pagesNeed: 8,
    icon: "btn_skill2", dropHint: "2단계 사냥터",
    desc: "앞으로 파고들며 3연속 참격을 쏟아붓는다."
  },
  skill3: {
    id: "skill3", name: "만개", mp: 35, cd: 7.0, mult: 2.9, needScroll: true,
    pageId: "page_skill3", pageName: "만개 비급 페이지", pagesNeed: 12,
    icon: "btn_skill3", dropHint: "3단계 사냥터 · 화산 맹호",
    desc: "주변 전방위에 화산 매화 검강을 폭발시킨다."
  }
};

export const SKILL_SCROLLS = [SKILLS.skill1, SKILLS.skill2, SKILLS.skill3];

export const POTION_ITEMS = [
  {
    id: "hp_potion",
    name: "금창약",
    icon: "icon_hp_potion",
    costSilver: 25,
    desc: "체력을 즉시 60 회복한다."
  },
  {
    id: "mp_potion",
    name: "청심환",
    icon: "icon_mp_potion",
    costSilver: 25,
    desc: "내공을 즉시 45 회복한다."
  }
];

export const HUNTING_STAGES = [
  {
    id: "hunting_1", num: 1,
    title: "1단계 · 화산 기슭 산적 소굴",
    difficulty: "쉬움",
    dropsText: "청강 검조각 · 소환단 조각",
    upcoming: false
  },
  {
    id: "hunting_2", num: 2,
    title: "2단계 · 붉은 매화 협곡",
    difficulty: "보통",
    dropsText: "홍매 검조각 · 삼연참 비급 페이지 · 대환단 조각",
    upcoming: false
  },
  {
    id: "hunting_3", num: 3,
    title: "3단계 · 적염 암벽과 맹호의 절벽",
    difficulty: "어려움",
    dropsText: "적염 검조각 · 만개 비급 페이지 · 자하영단 조각 · 네임드 화산 맹호",
    upcoming: false
  },
  {
    id: "hunting_4", num: 4,
    title: "4단계 · 벽력 뇌운 고개",
    difficulty: "추후 공개",
    dropsText: "벽력 검조각 · 매화신단 조각 (예정)",
    upcoming: true
  },
  {
    id: "hunting_5", num: 5,
    title: "5단계 · 천마 절벽",
    difficulty: "추후 공개",
    dropsText: "신검 조각 · 태청금단 조각 (예정)",
    upcoming: true
  }
];

// v6 문파 의뢰 — 장문인 현종이 순서대로 내주는 의뢰 (수락 → 진행 → 보고 → 보상 수령)
export const QUESTS = [
  {
    id: "quest_scout",
    title: "화산 초입 정찰 · 산적·멧돼지 토벌",
    desc: "화산 초입 산길(1단계)을 어지럽히는 산적과 멧돼지를 살피고 5마리를 토벌해 오너라.",
    goal: { type: "kill", stage: 1, need: 5, label: "산적·멧돼지 토벌" },
    rewardText: "은량 60 · 금창약 2 · 경험치 80",
    reward: { silver: 60, hpPotions: 2, exp: 80 }
  },
  {
    id: "quest_steel",
    title: "첫 명검 벼리기",
    desc: "청강 검조각과 은량을 모아 대장간에서 청강검을 만들어 오너라.",
    goal: { type: "sword", swordId: "sword_steel", need: 1, label: "청강검 제작" },
    rewardText: "은량 80 · 소환단 조각 3 · 경험치 100",
    reward: { silver: 80, elixirShards: { elixir_1: 3 }, exp: 100 }
  },
  {
    id: "quest_elixir",
    title: "소환단 복용과 경지 돌파",
    desc: "소환단을 한 번 복용해 경지를 한 단계 끌어올려 보거라.",
    goal: { type: "elixir", elixirId: "elixir_1", need: 1, label: "소환단 복용" },
    rewardText: "은량 100 · 매화 검조각 4 · 경험치 140",
    reward: { silver: 100, shards: { shard_plum: 4 }, exp: 140 }
  },
  {
    id: "quest_mid",
    title: "중턱의 위협 소탕 · 늑대·낭인 토벌",
    desc: "화산 중턱 험로(2단계)를 어지럽히는 늑대와 낭인, 멧돼지를 6마리 소탕하거라.",
    goal: { type: "kill", stage: 2, need: 6, label: "늑대·낭인·멧돼지 토벌" },
    rewardText: "은량 140 · 삼연참 비급 페이지 2 · 경험치 200",
    reward: { silver: 140, skillPages: { page_skill2: 2 }, exp: 200 }
  },
  {
    id: "quest_tiger",
    title: "화산 맹호 토벌",
    desc: "화산 정상(3단계)을 지키는 화산 맹호를 쓰러뜨리고 돌아오너라.",
    goal: { type: "boss", need: 1, label: "화산 맹호 처치" },
    rewardText: "은량 300 · 불꽃 검조각 6 · 경험치 400",
    reward: { silver: 300, shards: { shard_flame: 6 }, exp: 400 }
  }
];


export const SPRITE_META = {
  hero_tier1: {
    cellW: 96, cellH: 96, footY: 92, anchorX: 48,
    rows: { idle: 4, walk: 6, attack: 6, attack1: 6, attack2: 6, attack3: 6, attack4: 6 },
    rowIndex: { idle: 0, walk: 1, attack: 2, attack1: 2, attack2: 3, attack3: 4, attack4: 5 },
    handAnchor: {
      idle:   [[52,78],[52,77],[52,77],[52,78]],
      walk:   [[51,78],[52,77],[53,78],[53,78],[52,77],[51,78]],
      attack: [[51,77],[50,75],[50,74],[54,76],[56,77],[56,78],[55,78],[53,78],[52,78]],
      attack1: [[53, 77], [65, 54], [68, 52], [63, 66], [62, 76], [56, 78]],
      attack2: [[54, 77], [48, 71], [45, 69], [57, 69], [64, 68], [65, 71]],
      attack3: [[54, 77], [58, 80], [61, 75], [63, 67], [63, 56], [67, 53]],
      attack4: [[51, 76], [46, 73], [54, 72], [64, 68], [69, 68], [59, 74]],
      swordAngle: {
        attack1: [1.5063, -0.9372, -0.1518, 1.2445, 2.0299, 2.2044],
        attack2: [1.5063, 3.9497, 3.9497, 0.8081, 0.8081, 0.9477],
        attack3: [1.8553, 2.2044, 1.3317, 0.7209, -0.0645, -0.5009],
        attack4: [1.3317, 3.7752, 0.8081, 0.8081, 0.8081, 1.1572]
      }
    }
    },
  hero_tier2: {
    cellW: 96, cellH: 96, footY: 92, anchorX: 48,
    rows: { idle: 4, walk: 6, attack: 6, attack1: 6, attack2: 6, attack3: 6, attack4: 6 },
    rowIndex: { idle: 0, walk: 1, attack: 2, attack1: 2, attack2: 3, attack3: 4, attack4: 5 },
    handAnchor: {
      idle:   [[57,74],[57,73],[57,73],[57,74]],
      walk:   [[56,74],[57,73],[58,74],[58,74],[57,73],[56,74]],
      attack: [[56,73],[55,71],[55,70],[59,72],[61,73],[61,74],[60,74],[58,74],[57,74]],
      attack1: [[54, 77], [66, 54], [69, 52], [64, 66], [63, 76], [57, 78]],
      attack2: [[55, 77], [49, 71], [46, 69], [58, 69], [65, 68], [66, 71]],
      attack3: [[55, 77], [59, 80], [62, 75], [64, 67], [64, 56], [68, 53]],
      attack4: [[52, 76], [47, 73], [55, 72], [65, 68], [70, 68], [60, 74]],
      swordAngle: {
        attack1: [1.5063, -0.9372, -0.1518, 1.2445, 2.0299, 2.2044],
        attack2: [1.5063, 3.9497, 3.9497, 0.8081, 0.8081, 0.9477],
        attack3: [1.8553, 2.2044, 1.3317, 0.7209, -0.0645, -0.5009],
        attack4: [1.3317, 3.7752, 0.8081, 0.8081, 0.8081, 1.1572]
      }
    }
    },
  hero_tier3: {
    cellW: 96, cellH: 96, footY: 92, anchorX: 48,
    rows: { idle: 4, walk: 6, attack: 6, attack1: 6, attack2: 6, attack3: 6, attack4: 6 },
    rowIndex: { idle: 0, walk: 1, attack: 2, attack1: 2, attack2: 3, attack3: 4, attack4: 5 },
    handAnchor: {
      idle:   [[62,66],[62,65],[62,65],[62,66]],
      walk:   [[61,66],[62,65],[63,66],[63,66],[62,65],[61,66]],
      attack: [[61,65],[60,63],[60,62],[64,64],[66,65],[66,66],[65,66],[63,66],[62,66]],
      attack1: [[55, 80], [67, 57], [70, 55], [65, 69], [64, 79], [58, 81]],
      attack2: [[56, 80], [50, 74], [47, 72], [59, 72], [66, 71], [67, 74]],
      attack3: [[56, 80], [60, 83], [63, 78], [65, 70], [65, 59], [69, 56]],
      attack4: [[53, 79], [48, 76], [56, 75], [66, 71], [71, 71], [61, 77]],
      swordAngle: {
        attack1: [1.5063, -0.9372, -0.1518, 1.2445, 2.0299, 2.2044],
        attack2: [1.5063, 3.9497, 3.9497, 0.8081, 0.8081, 0.9477],
        attack3: [1.8553, 2.2044, 1.3317, 0.7209, -0.0645, -0.5009],
        attack4: [1.3317, 3.7752, 0.8081, 0.8081, 0.8081, 1.1572]
      }
    }
    },
  bandit_sd: {
    cellW: 96, cellH: 96, footY: 92, anchorX: 48,
    rows: { idle: 4, walk: 6, attack: 9 },
    rowIndex: { idle: 0, walk: 1, attack: 2 }
  },
  wolf: {
    cellW: 96, cellH: 96, footY: 92, anchorX: 48,
    rows: { idle: 8, walk: 6, attack: 9 },
    rowIndex: { idle: 0, walk: 1, attack: 2 }
  },
  boar: {
    cellW: 96, cellH: 96, footY: 92, anchorX: 48,
    rows: { idle: 1, walk: 6, attack: 6 },
    rowIndex: { idle: 0, walk: 1, attack: 2 }
  },
  ronin: {
    cellW: 96, cellH: 96, footY: 92, anchorX: 48,
    rows: { idle: 1, walk: 6, attack: 6 },
    rowIndex: { idle: 0, walk: 1, attack: 2 }
  },
  boss_tiger: {
    cellW: 128, cellH: 128, footY: 124, anchorX: 64,
    rows: { idle: 9, walk: 6, attack: 9 },
    rowIndex: { idle: 0, walk: 1, attack: 2 }
  },
  npc_elder:    { type: "npc", cellW: 64, cellH: 64, footY: 62, anchorX: 32 },
  npc_smith:    { type: "npc", cellW: 64, cellH: 64, footY: 62, anchorX: 32 },
  npc_merchant: { type: "npc", cellW: 64, cellH: 64, footY: 62, anchorX: 32 },
  npc_master:   { type: "npc", cellW: 64, cellH: 64, footY: 62, anchorX: 32 }
};

export const STORY_SCRIPTS = {
  prologue: {
    chapter: "서장 · 백 년 만의 귀환",
    lines: [
      { speaker: "청명", text: "천마의 목을 베고 눈을 감은 지 백 년… 천하제일 화산파가 이리 초라하게 무너지다니!" },
      { speaker: "장문인 현종", text: "어허, 청명아! 화산 본관 앞으로 오너라. 산 아래 사냥터에서 검조각과 영단 조각, 비급 페이지부터 모아 와야 한다." },
      { speaker: "청명", text: "좋아. 영단으로 경지를 돌파하고 화산의 매화를 다시 천하에 피워 주지! 먼저 장문인 영감님부터 만나 볼까." }
    ]
  },
  master_intro: {
    chapter: "화산 기술연마장",
    lines: [
      { speaker: "무공 사범", text: "잘 왔네! 훈련 허수아비를 상대로 새로 벼린 검과 장문인께 전수받은 무공을 마음껏 시험해 보게. 연마장 안에서는 내공이 빠르게 차오른다네." }
    ]
  },
  boss_tiger_intro: {
    chapter: "네임드 출현 · 화산 맹호",
    lines: [
      { speaker: "화산 맹호", text: "크르르릉—!! 어흥!!" },
      { speaker: "청명", text: "드디어 3단계 절벽의 주인이 나왔군. 네 놈을 쓰러뜨리고 적염 검조각과 자하영단 조각, 만개 비급을 챙겨 가마!" }
    ]
  }
};

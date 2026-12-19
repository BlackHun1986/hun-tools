// 100% 순수 한글 데이터 — 한자 사용 금지

export const CANVAS_W = 384;
export const CANVAS_H = 216;
export const GROUND_Y = 184;

export const GROWTH_STAGES = [
  { stage: 1,  lv: 1,  title: "입문 동자",       tier: "hero_tier1", hpBonus: 0,   mpBonus: 0,  atkBonus: 0,  aura: false },
  { stage: 2,  lv: 2,  title: "화산 외문 제자",  tier: "hero_tier1", hpBonus: 18,  mpBonus: 8,  atkBonus: 3,  aura: false },
  { stage: 3,  lv: 3,  title: "화산 내문 제자",  tier: "hero_tier1", hpBonus: 38,  mpBonus: 16, atkBonus: 6,  aura: false },
  { stage: 4,  lv: 4,  title: "매화 검수",       tier: "hero_tier2", hpBonus: 62,  mpBonus: 26, atkBonus: 10, aura: false },
  { stage: 5,  lv: 5,  title: "화산 정예 제자",  tier: "hero_tier2", hpBonus: 90,  mpBonus: 36, atkBonus: 15, aura: false },
  { stage: 6,  lv: 6,  title: "매화검 후인",     tier: "hero_tier2", hpBonus: 120, mpBonus: 48, atkBonus: 21, aura: true  },
  { stage: 7,  lv: 7,  title: "일류 검객",       tier: "hero_tier2", hpBonus: 155, mpBonus: 62, atkBonus: 28, aura: true  },
  { stage: 8,  lv: 8,  title: "절정 고수",       tier: "hero_tier3", hpBonus: 195, mpBonus: 78, atkBonus: 36, aura: true  },
  { stage: 9,  lv: 9,  title: "화산 장로급",     tier: "hero_tier3", hpBonus: 240, mpBonus: 96, atkBonus: 45, aura: true  },
  { stage: 10, lv: 10, title: "매화검존 완전체", tier: "hero_tier3", hpBonus: 300, mpBonus: 120, atkBonus: 58, aura: true },
];

export function getStageForLevel(level) {
  let s = GROWTH_STAGES[0];
  for (const st of GROWTH_STAGES) {
    if (level >= st.lv) s = st;
  }
  return s;
}

export function expForNextLevel(level) {
  return Math.floor(45 + (level - 1) * 35 + Math.pow(level - 1, 1.55) * 18);
}

export const SWORDS = [
  {
    id: "sword_wood",
    name: "낡은 목검",
    atk: 12,
    range: 44,
    shards: 0,
    silver: 0,
    fx: "fx_wind",
    fxName: "바람 참격",
    color: "#f4ead5",
    glow: "#d8c8a8",
    particle: "wind",
    sfx: "wind",
    desc: "오래 깎은 목검. 가벼운 바람 검기를 일으킨다."
  },
  {
    id: "sword_steel",
    name: "청강검",
    atk: 24,
    range: 50,
    shards: 3,
    silver: 45,
    fx: "fx_steel",
    fxName: "청강 검기",
    color: "#7ad6ff",
    glow: "#b8ecff",
    particle: "steel",
    sfx: "steel",
    desc: "푸른 강철을 두드려 만든 검. 서늘한 푸른 검기를 뿜는다."
  },
  {
    id: "sword_plum",
    name: "홍매검",
    atk: 38,
    range: 54,
    shards: 6,
    silver: 110,
    fx: "fx_plum",
    fxName: "홍매 꽃잎",
    color: "#ff6e9c",
    glow: "#ffc2d8",
    particle: "plum",
    sfx: "plum",
    desc: "화산의 붉은 매화를 새긴 명검. 휘두를 때마다 꽃잎이 흩날린다."
  },
  {
    id: "sword_flame",
    name: "적염검",
    atk: 54,
    range: 58,
    shards: 10,
    silver: 210,
    fx: "fx_flame",
    fxName: "화염 파동",
    color: "#ff7b29",
    glow: "#ffd166",
    particle: "flame",
    sfx: "flame",
    desc: "화로의 불씨를 머금은 검. 불길과 불티가 적을 태운다."
  },
  {
    id: "sword_thunder",
    name: "벽력검",
    atk: 74,
    range: 62,
    shards: 15,
    silver: 340,
    fx: "fx_thunder",
    fxName: "번개 섬광",
    color: "#5ce1ff",
    glow: "#fff275",
    particle: "thunder",
    sfx: "thunder",
    desc: "천둥의 기운이 서린 검. 푸른 번개가 사납게 내리친다."
  },
  {
    id: "sword_legend",
    name: "매화검존의 신검",
    atk: 105,
    range: 68,
    shards: 22,
    silver: 550,
    fx: "fx_legend",
    fxName: "황금 매화 만개",
    color: "#ffd452",
    glow: "#ff5c8a",
    particle: "legend",
    sfx: "legend",
    desc: "백 년 전 천하를 울린 신검. 황금빛 매화 검강이 하늘을 덮는다."
  }
];

export const SWORD_MAP = Object.fromEntries(SWORDS.map((s) => [s.id, s]));

export const SKILLS = {
  attack: { id: "attack", name: "검격",   mp: 0,  cd: 0.28, unlockLv: 1, mult: 1.0 },
  dash:   { id: "dash",   name: "경공",   mp: 0,  cd: 1.3,  unlockLv: 1, mult: 0.0 },
  skill1: { id: "skill1", name: "낙화",   mp: 14, cd: 3.0,  unlockLv: 1, mult: 1.65 },
  skill2: { id: "skill2", name: "삼연참", mp: 22, cd: 4.5,  unlockLv: 3, mult: 1.25 },
  skill3: { id: "skill3", name: "만개",   mp: 35, cd: 7.0,  unlockLv: 6, mult: 2.85 },
};

export const SHOP_ITEMS = [
  {
    id: "hp_potion",
    name: "금창약",
    icon: "icon_hp_potion",
    costSilver: 25,
    costPillShards: 0,
    desc: "체력을 즉시 60 회복한다."
  },
  {
    id: "mp_potion",
    name: "청심환",
    icon: "icon_mp_potion",
    costSilver: 25,
    costPillShards: 0,
    desc: "내공을 즉시 45 회복한다."
  },
  {
    id: "plum_elixir",
    name: "매화영단",
    icon: "icon_shard_pill",
    costSilver: 80,
    costPillShards: 3,
    desc: "영단 조각 3개와 은량으로 빚는 영약. 최대 체력 +25, 최대 내공 +15, 공격력 +4 영구 상승!"
  }
];

export const QUESTS = [
  {
    id: "q1_village",
    title: "몰락한 화산 본관 둘러보기",
    desc: "화산 본관 앞 장문인 현종과 대화를 나누고 마을 건물을 확인하자.",
    rewardText: "은량 40 · 금창약 2 · 경험치 35",
    reward: { silver: 40, hpPotions: 2, exp: 35 }
  },
  {
    id: "q2_forge",
    title: "청강검 새로 벼리기",
    desc: "사냥터에서 산적과 산늑대를 물리쳐 검 조각 3개를 모으고 대장간에서 청강검을 만들자.",
    rewardText: "은량 80 · 영단 조각 2 · 경험치 75",
    reward: { silver: 80, pillShards: 2, exp: 75 }
  },
  {
    id: "q3_tiger",
    title: "네임드 화산 맹호 토벌",
    desc: "화산 기슭 사냥터 깊은 곳의 네임드 화산 맹호를 쓰러뜨려 화산의 이름을 되찾자.",
    rewardText: "은량 200 · 검 조각 5 · 영단 조각 3 · 경험치 180",
    reward: { silver: 200, swordShards: 5, pillShards: 3, exp: 180 }
  }
];

export const SPRITE_META = {
  hero_tier1: {
    cellW: 96, cellH: 96, footY: 92, anchorX: 48,
    rows: { idle: 4, walk: 6, attack: 9 },
    rowIndex: { idle: 0, walk: 1, attack: 2 },
    handAnchor: {
      idle:   [[52,69],[52,69],[52,69],[51,69]],
      walk:   [[50,68],[51,68],[50,68],[49,68],[48,68],[49,68]],
      attack: [[49,68],[48,68],[46,69],[62,73],[63,71],[56,67],[44,66],[56,73],[66,67]]
    }
  },
  hero_tier2: {
    cellW: 96, cellH: 96, footY: 92, anchorX: 48,
    rows: { idle: 4, walk: 6, attack: 9 },
    rowIndex: { idle: 0, walk: 1, attack: 2 },
    handAnchor: {
      idle:   [[58,77],[57,77],[56,77],[57,77]],
      walk:   [[59,75],[62,73],[59,75],[57,76],[55,77],[56,77]],
      attack: [[55,77],[55,77],[54,78],[58,75],[57,76],[68,74],[68,73],[60,63],[66,76]]
    }
  },
  hero_tier3: {
    cellW: 96, cellH: 96, footY: 92, anchorX: 48,
    rows: { idle: 4, walk: 6, attack: 9 },
    rowIndex: { idle: 0, walk: 1, attack: 2 },
    handAnchor: {
      idle:   [[62,68],[61,68],[61,68],[61,68]],
      walk:   [[64,65],[64,62],[62,64],[61,69],[57,75],[57,74]],
      attack: [[57,74],[59,74],[64,72],[66,59],[56,73],[59,72],[65,69],[64,70],[69,64]]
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
      { speaker: "청명", text: "천마의 목을 베고 눈을 감은 지 백 년… 그런데 이게 무슨 꼴이냐!" },
      { speaker: "청명", text: "천하제일 화산파가 이리 초라하게 무너지다니… 내 몸마저 어린 입문 동자로 돌아와 있군." },
      { speaker: "장문인 현종", text: "어허, 청명아! 멍하니 서 있지 말고 화산 본관 앞으로 오너라. 산 아래에 산적과 맹수가 들끓고 있다." },
      { speaker: "청명", text: "좋아. 다시 바닥부터 쌓아 올려서 화산의 매화를 천하에 피워 주지! 먼저 장문인 영감님부터 만나 볼까." }
    ]
  },
  elder_first: {
    chapter: "1장 · 무너진 화산의 재건",
    lines: [
      { speaker: "장문인 현종", text: "잘 왔다, 청명아. 지금 문파에 남은 것은 본관과 대장간, 기술연마장, 그리고 작은 상점뿐이구나." },
      { speaker: "장문인 현종", text: "마을 오른쪽 길로 나가면 화산 기슭 사냥터가 나온다. 거기서 산적과 산늑대를 물리쳐 검 조각과 영단 조각을 모아 오너라." },
      { speaker: "청명", text: "검 조각은 대장간에서 새 검을 벼리고, 영단 조각은 상점에서 매화영단으로 바꾸면 되겠군요. 맡겨 두십시오!" }
    ]
  },
  elder_repeat: {
    chapter: "화산 본관",
    lines: [
      { speaker: "장문인 현종", text: "무리하지 말고 상점에서 금창약과 청심환을 꼭 챙겨 다니거라. 화산의 앞날이 네 검 끝에 달려 있다." }
    ]
  },
  master_intro: {
    chapter: "기술연마장",
    lines: [
      { speaker: "무공 사범", text: "잘 왔네! 여기 훈련 허수아비를 상대로 새로 만든 검과 무공을 마음껏 시험해 보게. 연마장 안에서는 내공이 빠르게 차오른다네." },
      { speaker: "청명", text: "검마다 검기가 다르니, 새 검을 벼릴 때마다 여기서 마음껏 휘둘러 봐야겠군!" }
    ]
  },
  boss_tiger_intro: {
    chapter: "네임드 출현 · 화산 맹호",
    lines: [
      { speaker: "화산 맹호", text: "크르르릉—!! 어흥!!" },
      { speaker: "청명", text: "호오, 화산 기슭을 제 안방처럼 차지한 덩치 큰 호랑이 녀석이구나. 네 놈부터 매화검 맛을 보여 주마!" }
    ]
  }
};

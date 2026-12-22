// 100% 순수 한글 데이터 — 한자 사용 금지 (v14)

export const CANVAS_W = 640;
export const CANVAS_H = 360;
export const GROUND_Y = 308;
export const CURRENT_MAX_STAGE = 3;

// ===== 레벨 1~100 (경험치로 상승) 과 경지 1~10단계 (영약으로 돌파) 분리 =====
export const MAX_LEVEL = 100;
export const MAX_REALM = 10;

// 경지 1~10단계: 외형(복장 단계)·기운·단계 보너스는 경지를 따른다
export const GROWTH_STAGES = [
  { stage: 1,  title: "입문 동자",   tier: "hero_tier1", hpBonus: 0,   mpBonus: 0,   atkBonus: 0,  aura: false },
  { stage: 2,  title: "외문 제자",   tier: "hero_tier1", hpBonus: 20,  mpBonus: 10,  atkBonus: 4,  aura: false },
  { stage: 3,  title: "내문 제자",   tier: "hero_tier1", hpBonus: 44,  mpBonus: 20,  atkBonus: 8,  aura: false },
  { stage: 4,  title: "삼류 무사",   tier: "hero_tier2", hpBonus: 72,  mpBonus: 32,  atkBonus: 13, aura: false },
  { stage: 5,  title: "이류 고수",   tier: "hero_tier2", hpBonus: 105, mpBonus: 44,  atkBonus: 19, aura: false },
  { stage: 6,  title: "일류 고수",   tier: "hero_tier2", hpBonus: 142, mpBonus: 58,  atkBonus: 26, aura: true  },
  { stage: 7,  title: "절정 고수",   tier: "hero_tier2", hpBonus: 185, mpBonus: 74,  atkBonus: 34, aura: true  },
  { stage: 8,  title: "초절정 고수", tier: "hero_tier3", hpBonus: 235, mpBonus: 92,  atkBonus: 43, aura: true  },
  { stage: 9,  title: "화경",        tier: "hero_tier3", hpBonus: 290, mpBonus: 112, atkBonus: 54, aura: true  },
  { stage: 10, title: "현경",        tier: "hero_tier3", hpBonus: 360, mpBonus: 140, atkBonus: 68, aura: true  },
];

// 경지 돌파 조건: N단계 → N+1단계는 레벨 N*10 이상 + 영약(완성된 영단) 보유 필요
// 영단을 조합하면 곧바로 복용하지 않고 가방에 영약으로 보관된다.
export const REALM_BREAKTHROUGHS = {
  1: [{ id: "elixir_1", need: 1 }],
  2: [{ id: "elixir_1", need: 2 }],
  3: [{ id: "elixir_2", need: 1 }],
  4: [{ id: "elixir_2", need: 2 }],
  5: [{ id: "elixir_3", need: 1 }],
  6: [{ id: "elixir_3", need: 2 }],
  7: [{ id: "elixir_3", need: 3 }],
  8: [{ id: "elixir_2", need: 2 }, { id: "elixir_3", need: 3 }],
  9: [{ id: "elixir_3", need: 5 }],
};

export function realmReqLevel(realm) {
  return Math.max(0, (realm - 1) * 10);
}

export function getRealmInfo(realm) {
  const r = Math.max(1, Math.min(MAX_REALM, Math.floor(Number(realm) || 1)));
  return GROWTH_STAGES[r - 1];
}

// 레벨 능력치: 레벨마다 조금씩 꾸준히 오른다 (레벨 1 = 0)
export function getLevelBonus(level) {
  const l = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1))) - 1;
  return { hp: l * 5, mp: l * 2, atk: Math.floor(l * 0.6) };
}

// 레벨 L → L+1 필요 경험치 (완만한 성장 곡선)
// 레벨업이 너무 빠르다는 요청에 따라 모든 레벨의 필요 경험치를 이전의 5배로 올림
export const LEVEL_EXP_MULTIPLIER = 5;
export const LEVEL_EXP = (() => {
  const arr = [0];
  for (let L = 1; L < MAX_LEVEL; L++) {
    arr.push(Math.round((300 + 30 * (L - 1) + 6 * Math.pow(L - 1, 1.6)) / 10) * 10 * LEVEL_EXP_MULTIPLIER);
  }
  return arr;
})();

export function getStageForLevel(level) {
  // 예전 이름 유지: 이제는 레벨이 아니라 단계 번호(1~10)를 받는다
  return getRealmInfo(level);
}

export function expForNextLevel(level) {
  if (level >= MAX_LEVEL) return LEVEL_EXP[MAX_LEVEL - 1];
  if (level >= 1) return LEVEL_EXP[level];
  return LEVEL_EXP[1];
}

// 경지 단계별 스킬 위력·범위·속도·재사용 강화
export function getSkillScaling(realm) {
  const tier = Math.max(0, Math.min(9, (realm || 1) - 1));
  const powerMult = 1 + tier * 0.35;
  const rangeMult = 1 + tier * 0.14;
  const speedMult = 1 + tier * 0.18;
  const cdMult = Math.max(0.38, 1 - tier * 0.07);
  return {
    tier,
    stage: tier + 1,
    powerMult,
    rangeMult,
    speedMult,
    cdMult,
    powerPct: Math.round((powerMult - 1) * 100),
    rangePct: Math.round((rangeMult - 1) * 100),
    speedPct: Math.round((speedMult - 1) * 100),
    cdReducePct: Math.round((1 - cdMult) * 100)
  };
}


// ===== 후반부 배치: 좋은 무공·검·영약·회복약은 경지와 레벨을 채워야 얻을 수 있다 =====
// 무공 습득 조건 (이미 익힌 무공은 조건과 상관없이 그대로 사용 가능)
export const SKILL_GATES = {
  skill1: { realm: 1, level: 1 },
  skill2: { realm: 1, level: 5 },
  skill3: { realm: 2, level: 12 },
  skill4: { realm: 4, level: 30 },
  skill5: { realm: 5, level: 40 },
  skill6: { realm: 7, level: 60 },
  skill7: { realm: 8, level: 70 },
  skill8: { realm: 9, level: 80 },
};
// 영단 조합 조건 (경지)
export const ELIXIR_REALM_GATES = { elixir_1: 1, elixir_2: 3, elixir_3: 5, elixir_4: 7, elixir_5: 9 };
// 회복약 구매 조건 (경지)
export const POTION_REALM_GATES = { hp_small: 1, mp_potion: 1, hp_mid: 2, hp_large: 4 };
// 검 등급별 획득 조건 (제작·구매·의뢰 보상). 이미 가진 검은 그대로 사용 가능
export const SWORD_RARITY_REALM_GATES = { "전설": 5, "신화": 8 };

export function realmGateLabel(realm) {
  const r = getRealmInfo(realm);
  return r.stage + "단계 · " + r.title;
}
// "4단계 · 삼류 무사 (Lv.30) 필요" 형태의 안내 문구
export function gateText(realm, level) {
  const r = Math.max(1, realm || 1);
  let t = realmGateLabel(r);
  if (level && level > 1) t += " (Lv." + level + ")";
  return t + " 필요";
}
export function skillGate(skillId) {
  return SKILL_GATES[skillId] || { realm: 1, level: 1 };
}
export function swordRealmGate(sw) {
  if (!sw) return 1;
  return SWORD_RARITY_REALM_GATES[sw.rarity] || 1;
}

// 5단계 영단 전체 라이브러리 (현재 오픈된 단계까지만 게임 UI에 노출)
export const ALL_ELIXIRS = [
  {
    id: "elixir_1", stageUnlock: 1, tier: 1, name: "소환단", icon: "icon_elixir_1",
    shardName: "소환단 조각", shardsNeed: 15, silverNeed: 220,
    hp: 18, mp: 10, atk: 3, color: "#5ee88d", dropHint: "1단계 이상 사냥터",
    desc: "1단계 영단. 조합하면 영약으로 보관되며, 복용 시 최대 체력 +18, 내공 +10, 공격력 +3 영구 상승."
  },
  {
    id: "elixir_2", stageUnlock: 2, tier: 2, name: "대환단", icon: "icon_elixir_2",
    shardName: "대환단 조각", shardsNeed: 20, silverNeed: 480,
    hp: 32, mp: 18, atk: 6, color: "#ff6670", dropHint: "2단계 이상 사냥터",
    desc: "2단계 영단. 조합하면 영약으로 보관되며, 복용 시 최대 체력 +32, 내공 +18, 공격력 +6 영구 상승."
  },
  {
    id: "elixir_3", stageUnlock: 3, tier: 3, name: "자하영단", icon: "icon_elixir_3",
    shardName: "자하영단 조각", shardsNeed: 28, silverNeed: 950,
    hp: 50, mp: 28, atk: 10, color: "#c970ff", dropHint: "3단계 사냥터 · 화산 맹호",
    desc: "3단계 영단. 조합하면 영약으로 보관되며, 복용 시 최대 체력 +50, 내공 +28, 공격력 +10 영구 상승."
  },
  {
    id: "elixir_4", stageUnlock: 4, tier: 4, name: "매화신단", icon: "icon_elixir_4",
    shardName: "매화신단 조각", shardsNeed: 36, silverNeed: 1650,
    hp: 75, mp: 42, atk: 16, color: "#ff79b8", dropHint: "4단계 사냥터",
    desc: "4단계 영단. 조합하면 영약으로 보관되며, 복용 시 최대 체력 +75, 내공 +42, 공격력 +16 영구 상승."
  },
  {
    id: "elixir_5", stageUnlock: 5, tier: 5, name: "태청금단", icon: "icon_elixir_5",
    shardName: "태청금단 조각", shardsNeed: 48, silverNeed: 2800,
    hp: 110, mp: 60, atk: 24, color: "#ffd452", dropHint: "5단계 사냥터",
    desc: "5단계 영단. 조합하면 영약으로 보관되며, 복용 시 최대 체력 +110, 내공 +60, 공격력 +24 영구 상승."
  }
];

export const ELIXIRS = ALL_ELIXIRS.filter((e) => e.stageUnlock <= CURRENT_MAX_STAGE);
export const ELIXIR_MAP = Object.fromEntries(ALL_ELIXIRS.map((e) => [e.id, e]));

// (예전 레벨=경지 돌파 조건은 경지 1~10단계 영약 돌파 방식으로 대체됨)
export const BREAKTHROUGHS = {};

export const ALL_SHARD_TYPES = [
  { id: "shard_steel",   stageUnlock: 1, name: "청강 검조각", color: "#7ad6ff", stageHint: "1단계 이상" },
  { id: "shard_plum",    stageUnlock: 2, name: "홍매 검조각", color: "#ff7fa8", stageHint: "2단계 이상" },
  { id: "shard_flame",   stageUnlock: 3, name: "적염 검조각", color: "#ff9248", stageHint: "3단계 이상" },
  { id: "shard_thunder", stageUnlock: 4, name: "벽력 검조각", color: "#7ee8ff", stageHint: "4단계 이상" },
  { id: "shard_legend",  stageUnlock: 5, name: "신검 조각",   color: "#ffd452", stageHint: "5단계 이상" },
];

export const SHARD_TYPES = ALL_SHARD_TYPES.filter((s) => s.stageUnlock <= CURRENT_MAX_STAGE);
export const SHARD_MAP = Object.fromEntries(ALL_SHARD_TYPES.map((s) => [s.id, s]));

// v12 검 제작 재료 (픽셀랩 64x64 아이콘)
export const CRAFT_MATERIALS = [
  { id: "mat_iron_ore", name: "현철 광석", icon: "./assets/items/mat_iron_ore.png", color: "#7a8ea8", rarity: "일반",
    stageHint: "1~3단계 사냥터 일반 몬스터 드롭",
    desc: "검신을 벼리는 기본 쇳덩이. 화산 기슭의 산적과 짐승들이 이따금 지니고 다닌다." },
  { id: "mat_whetstone", name: "화산 숫돌", icon: "./assets/items/mat_whetstone.png", color: "#c96a52", rarity: "일반",
    stageHint: "1~2단계 산적·낭인 드롭",
    desc: "붉은 화산암을 깎아 만든 숫돌. 검날을 매끄럽게 갈아 날카롭게 세운다." },
  { id: "mat_plum_sap", name: "만년 매화진", icon: "./assets/items/mat_plum_sap.png", color: "#f5a76c", rarity: "희귀",
    stageHint: "2~3단계 사냥터·리틀 네임드 드롭",
    desc: "만 년을 묵은 매화나무에서 맺힌 진액. 검에 매화의 기운을 불어넣는다." },
  { id: "mat_fire_coal", name: "적염 목탄", icon: "./assets/items/mat_fire_coal.png", color: "#ff6e38", rarity: "희귀",
    stageHint: "2~3단계 정예·적염 암벽 드롭",
    desc: "붉게 타오르는 숯. 대장간 화로를 뜨겁게 달구어 단단한 검을 벼리게 한다." },
  { id: "mat_tiger_fang", name: "맹호 송곳니", icon: "./assets/items/mat_tiger_fang.png", color: "#f7e8c4", rarity: "영웅",
    stageHint: "3단계 백호·화산 맹호 드롭",
    desc: "맹호의 날카로운 송곳니. 명검의 손잡이와 검코를 장식하고 기운을 더한다." },
  { id: "mat_star_crystal", name: "천외 운철정", icon: "./assets/items/mat_star_crystal.png", color: "#b57aff", rarity: "영웅",
    stageHint: "3단계 리틀 네임드·화산 맹호 드롭",
    desc: "하늘 밖에서 떨어진 별의 쇳조각. 전설과 신화의 명검에만 쓰이는 귀한 재료다." },
  { id: "mat_jongnam_jade", name: "종남 백옥", icon: "./assets/items/mat_jongnam_jade.png", color: "#bcd4f2", rarity: "희귀",
    stageHint: "4~6단계 종남파 사냥터 드롭 (정예·장로·가주에게서 더 많이)",
    desc: "종남파 본산의 차가운 대리석 결에서 캐낸 흰 옥돌. 구름 무늬가 은은하게 비친다." }
];
export const CRAFT_MATERIAL_MAP = Object.fromEntries(CRAFT_MATERIALS.map((m) => [m.id, m]));

export const RARITY_META = {
  일반: { label: "일반", color: "#c2cad6", bg: "rgba(194,202,214,0.14)", border: "#8b96a8" },
  희귀: { label: "희귀", color: "#5ec8ff", bg: "rgba(94,200,255,0.16)",  border: "#46a8e8" },
  영웅: { label: "영웅", color: "#d08aff", bg: "rgba(208,138,255,0.18)", border: "#a85ce6" },
  전설: { label: "전설", color: "#ffb84d", bg: "rgba(255,184,77,0.20)",  border: "#e89a25" },
  신화: { label: "신화", color: "#ff5c8a", bg: "rgba(255,92,138,0.22)",  border: "#ff477e" },
};

// 40종 검 전체 라이브러리 (stageUnlock <= CURRENT_MAX_STAGE 13종이 현재 오픈)
export const ALL_SWORDS = [
  // === 기본 (Stage 0) ===
  {
    id: "sword_wood", element: "wind", stageUnlock: 0, tier: 0, name: "낡은 목검", rarity: "일반",
    atk: 12, range: 48, obtain: "default", sourceHint: "기본 지급",
    shardId: null, shards: 0, silver: 0,
    fx: "fx_wind", fxName: "바람 참격", color: "#f4ead5", particle: "wind", sfx: "wind",
    passives: { atkSpeedBonus: 0.04 },
    desc: "오래 깎은 목검. 가볍고 손에 잘 감긴다."
  },

  // === 1단계 오픈 (4종) ===
  {
    id: "sword_bamboo", element: "wind", stageUnlock: 1, tier: 1, name: "청죽검", rarity: "일반",
    atk: 18, range: 51, obtain: "shop", shopSilver: 110, sourceHint: "약방 상점",
    shardId: null, shards: 0, silver: 0,
    fx: "fx_wind", fxName: "대나무 바람", color: "#9ee88d", particle: "wind", sfx: "wind",
    passives: { atkSpeedBonus: 0.08, mpRegen: 1.0 },
    desc: "푸른 대나무를 단련한 검. 가벼운 검속과 내공 순환이 돋보인다."
  },
  {
    id: "sword_bandit", element: "dark", stageUnlock: 1, tier: 1, name: "산적의 녹슨 도", rarity: "일반",
    atk: 21, range: 52, obtain: "drop", sourceHint: "1단계 산적 드롭",
    shardId: null, shards: 0, silver: 0,
    fx: "fx_steel", fxName: "거친 참격", color: "#d6a47c", particle: "steel", sfx: "steel",
    passives: { critBonus: 0.06, silverBonus: 0.10 },
    desc: "산적들이 쓰던 투박한 도. 은량 획득량을 늘려 준다."
  },
  {
    id: "sword_apprentice", element: "celestial", stageUnlock: 1, tier: 1, name: "화산 수련검", rarity: "일반",
    atk: 24, range: 53, obtain: "quest", sourceHint: "의뢰 1 보상",
    shardId: null, shards: 0, silver: 0,
    fx: "fx_steel", fxName: "화산 검기", color: "#c2e6ff", particle: "steel", sfx: "steel",
    passives: { mpRegen: 1.5, skillPowerBonus: 0.08 },
    desc: "화산파 외문 제자들이 정식으로 수여받는 수련검."
  },
  {
    id: "sword_steel", element: "celestial", stageUnlock: 1, tier: 1, name: "청강검", rarity: "일반",
    atk: 26, range: 54, obtain: "craft", sourceHint: "대장간 제작",
    shardId: "shard_steel", shards: 12, silver: 180, materials: { mat_iron_ore: 3, mat_whetstone: 2 },
    fx: "fx_steel", fxName: "청강 검기", color: "#7ad6ff", particle: "steel", sfx: "steel",
    passives: { critBonus: 0.07 },
    desc: "1단계 명검. 서늘한 푸른 강철 검기를 뿜는다."
  },

  // === 2단계 오픈 (4종) ===
  {
    id: "sword_boar", element: "wind", stageUnlock: 4, tier: 2, name: "멧돼지 엄니 대검", rarity: "희귀",
    atk: 38, range: 58, obtain: "drop", sourceHint: "4단계 사냥터",
    shardId: null, shards: 0, silver: 0,
    fx: "fx_wind", fxName: "중량 강타", color: "#f5dcb0", particle: "wind", sfx: "steel",
    passives: { critBonus: 0.10, lifesteal: 0.04 },
    desc: "거대한 멧돼지 엄니로 벼린 중검. 묵직한 일격으로 체력을 흡수한다."
  },
  {
    id: "sword_ronin", element: "dark", stageUnlock: 2, tier: 2, name: "낭인의 흑도", rarity: "희귀",
    atk: 41, range: 57, obtain: "drop", sourceHint: "2단계 낭인 드롭",
    shardId: null, shards: 0, silver: 0,
    fx: "fx_steel", fxName: "흑야 일섬", color: "#b6b8d6", particle: "steel", sfx: "steel",
    passives: { atkSpeedBonus: 0.12, critBonus: 0.09 },
    desc: "떠돌이 낭인이 품던 검은 도. 빠른 연격과 높은 치명타를 자랑한다."
  },
  {
    id: "sword_petal", element: "plum", stageUnlock: 2, tier: 2, name: "연분홍 매화도", rarity: "희귀",
    atk: 43, range: 58, obtain: "quest", sourceHint: "의뢰 2 보상",
    shardId: null, shards: 0, silver: 0,
    fx: "fx_plum", fxName: "연분홍 꽃잎", color: "#ff99c2", particle: "plum", sfx: "plum",
    passives: { skillPowerBonus: 0.14, mpRegen: 2.0 },
    desc: "연분홍 매화 향기가 배어 있는 보검. 무공 위력을 크게 높여 준다."
  },
  {
    id: "sword_plum", element: "plum", stageUnlock: 2, tier: 2, name: "홍매검", rarity: "희귀",
    atk: 46, range: 59, obtain: "craft", sourceHint: "대장간 제작",
    shardId: "shard_plum", shards: 24, silver: 450, materials: { mat_iron_ore: 4, mat_plum_sap: 3 },
    fx: "fx_plum", fxName: "홍매 꽃잎", color: "#ff6e9c", particle: "plum", sfx: "plum",
    passives: { critBonus: 0.10, skillPowerBonus: 0.12 },
    desc: "2단계 명검. 휘두를 때마다 붉은 매화 꽃잎이 흩날린다."
  },

  // === 3단계 오픈 (4종) ===
  {
    id: "sword_moon", element: "celestial", stageUnlock: 3, tier: 3, name: "초승달 검", rarity: "영웅",
    atk: 58, range: 62, obtain: "quest", sourceHint: "의뢰 3 보상",
    shardId: null, shards: 0, silver: 0,
    fx: "fx_steel", fxName: "월광 참격", color: "#9ef0ff", particle: "steel", sfx: "plum",
    passives: { atkSpeedBonus: 0.14, mpRegen: 3.0 },
    desc: "초승달처럼 휜 영웅 보검. 내공 회복과 빠른 검속을 부여한다."
  },
  {
    id: "sword_flame", element: "flame", stageUnlock: 3, tier: 3, name: "적염검", rarity: "영웅",
    atk: 66, range: 62, obtain: "craft", sourceHint: "대장간 제작",
    shardId: "shard_flame", shards: 36, silver: 900, materials: { mat_fire_coal: 5, mat_plum_sap: 4 },
    fx: "fx_flame", fxName: "화염 파동", color: "#ff7b29", particle: "flame", sfx: "flame",
    passives: { critBonus: 0.14, skillPowerBonus: 0.16 },
    desc: "3단계 명검. 뜨거운 화염 파동과 불티로 적을 불태운다."
  },
  {
    id: "sword_tiger", element: "flame", stageUnlock: 3, tier: 3, name: "백호 발톱검", rarity: "영웅",
    atk: 70, range: 64, obtain: "drop", sourceHint: "화산 맹호 드롭",
    shardId: null, shards: 0, silver: 0,
    fx: "fx_flame", fxName: "맹호 할퀴기", color: "#ffb866", particle: "flame", sfx: "flame",
    passives: { critBonus: 0.18, lifesteal: 0.06 },
    desc: "화산 맹호의 기운이 서린 보검. 날카로운 치명타와 체력 흡수를 발휘한다."
  },
  {
    id: "sword_blossom", grip: [7, 56], element: "plum", stageUnlock: 3, tier: 3, name: "만개 매화검", rarity: "영웅",
    atk: 74, range: 65, obtain: "craft", sourceHint: "3단계 대장간 제작",
    shardId: "shard_flame", shards: 48, silver: 1250, materials: { mat_plum_sap: 5, mat_tiger_fang: 3 },
    fx: "fx_plum", fxName: "만개 매화검강", color: "#ff5c93", particle: "plum", sfx: "plum",
    passives: { skillPowerBonus: 0.24, atkSpeedBonus: 0.12, mpRegen: 2.5 },
    desc: "화산의 만개한 매화를 형상화한 영웅 명검. 모든 무공이 폭발적으로 강해진다."
  },

  // === 4~10단계 이후 확장용 라이브러리 (27종, 에셋 완비) ===
  { id: "sword_iron", element: "celestial", stageUnlock: 4, tier: 1, name: "무쇠검", rarity: "일반", atk: 22, range: 52, obtain: "drop", sourceHint: "4단계 드롭", shardId: null, shards: 0, silver: 0, fx: "fx_steel", fxName: "강철 일격", color: "#b0b8c4", particle: "steel", sfx: "steel", passives: { critBonus: 0.06 }, desc: "단단한 무쇠로 벼린 검." },
  { id: "sword_hunter", element: "wind", stageUnlock: 4, tier: 1, name: "사냥꾼의 단검", rarity: "일반", atk: 23, range: 49, obtain: "drop", sourceHint: "4단계 드롭", shardId: null, shards: 0, silver: 0, fx: "fx_wind", fxName: "쾌속 단격", color: "#d6dce6", particle: "wind", sfx: "wind", passives: { atkSpeedBonus: 0.14 }, desc: "가볍고 빠른 단검." },
  { id: "sword_copper", element: "celestial", stageUnlock: 1, tier: 1, name: "황동검", rarity: "일반", atk: 25, range: 52, obtain: "shop", shopSilver: 160, sourceHint: "약방 상점", shardId: null, shards: 0, silver: 0, fx: "fx_wind", fxName: "황동 빛살", color: "#e6be6a", particle: "wind", sfx: "steel", passives: { silverBonus: 0.15 }, desc: "은은한 황동 빛을 띠는 검." },
  { id: "sword_silver", element: "celestial", stageUnlock: 2, tier: 2, name: "백은검", rarity: "희귀", atk: 44, range: 57, obtain: "craft", sourceHint: "대장간 제작", shardId: "shard_plum", shards: 20, silver: 380, materials: { mat_iron_ore: 4, mat_whetstone: 3 }, fx: "fx_steel", fxName: "백은 섬광", color: "#e2f0ff", particle: "steel", sfx: "steel", passives: { critBonus: 0.11, mpRegen: 1.5 }, desc: "순백의 은빛 검기를 뿜는 명검." },
  { id: "sword_wolf", element: "celestial", stageUnlock: 5, tier: 2, name: "늑대이빨 검", rarity: "희귀", atk: 45, range: 56, obtain: "drop", sourceHint: "5단계 드롭", shardId: null, shards: 0, silver: 0, fx: "fx_steel", fxName: "야수 물어뜯기", color: "#ccd4e0", particle: "steel", sfx: "steel", passives: { lifesteal: 0.05, atkSpeedBonus: 0.10 }, desc: "늑대의 송곳니를 닮은 날카로운 검." },
  { id: "sword_jade", element: "celestial", stageUnlock: 2, tier: 2, name: "비취검", rarity: "희귀", atk: 47, range: 58, obtain: "shop", shopSilver: 420, sourceHint: "약방 상점", shardId: null, shards: 0, silver: 0, fx: "fx_wind", fxName: "비취 청풍", color: "#6ee8b8", particle: "wind", sfx: "plum", passives: { mpRegen: 3.0, skillPowerBonus: 0.10 }, desc: "맑은 비취 옥으로 장식한 검." },
  { id: "sword_wind", element: "wind", stageUnlock: 5, tier: 2, name: "질풍세검", rarity: "희귀", atk: 48, range: 59, obtain: "drop", sourceHint: "5단계 드롭", shardId: null, shards: 0, silver: 0, fx: "fx_wind", fxName: "질풍 연참", color: "#76f5e8", particle: "wind", sfx: "wind", passives: { atkSpeedBonus: 0.18 }, desc: "바람처럼 가벼운 세검." },
  { id: "sword_frost", element: "ice", stageUnlock: 5, tier: 2, name: "서리검", rarity: "희귀", atk: 50, range: 59, obtain: "drop", sourceHint: "5단계 드롭", shardId: null, shards: 0, silver: 0, fx: "fx_steel", fxName: "한기 서리", color: "#9ee8ff", particle: "steel", sfx: "steel", passives: { skillPowerBonus: 0.15 }, desc: "차가운 서리가 맺히는 검." },
  { id: "sword_obsidian", element: "dark", stageUnlock: 2, tier: 2, name: "흑요석 검", rarity: "희귀", atk: 52, range: 60, obtain: "craft", sourceHint: "대장간 제작", shardId: "shard_plum", shards: 28, silver: 560, materials: { mat_iron_ore: 5, mat_fire_coal: 3 }, fx: "fx_plum", fxName: "흑요 참격", color: "#a478ff", particle: "plum", sfx: "steel", passives: { critBonus: 0.14 }, desc: "검은 흑요석을 깎아 만든 예리한 검." },
  { id: "sword_crimson", element: "dark", stageUnlock: 6, tier: 3, name: "진홍혈검", rarity: "영웅", atk: 68, range: 62, obtain: "drop", sourceHint: "6단계 드롭", shardId: null, shards: 0, silver: 0, fx: "fx_plum", fxName: "진홍 혈기", color: "#ff4769", particle: "plum", sfx: "flame", passives: { lifesteal: 0.08, critBonus: 0.12 }, desc: "붉은 기운으로 체력을 빨아들이는 혈검." },
  { id: "sword_amber", element: "celestial", stageUnlock: 6, tier: 3, name: "호박금검", rarity: "영웅", atk: 70, range: 62, obtain: "craft", sourceHint: "대장간 제작", shardId: "shard_flame", shards: 38, silver: 980, materials: { mat_fire_coal: 5, mat_tiger_fang: 3 }, fx: "fx_flame", fxName: "호박 광휘", color: "#ffbe42", particle: "flame", sfx: "flame", passives: { silverBonus: 0.25, skillPowerBonus: 0.14 }, desc: "황금빛 호박으로 벼린 보검." },
  { id: "sword_poison", element: "poison", stageUnlock: 6, tier: 3, name: "만독검", rarity: "영웅", atk: 72, range: 63, obtain: "drop", sourceHint: "6단계 드롭", shardId: null, shards: 0, silver: 0, fx: "fx_wind", fxName: "녹독 검기", color: "#5cff72", particle: "wind", sfx: "plum", passives: { critBonus: 0.16, atkSpeedBonus: 0.10 }, desc: "짙은 독기가 서린 보검." },
  { id: "sword_shadow", element: "dark", stageUnlock: 7, tier: 3, name: "그림자 암검", rarity: "영웅", atk: 74, range: 63, obtain: "drop", sourceHint: "7단계 드롭", shardId: null, shards: 0, silver: 0, fx: "fx_steel", fxName: "암영 일섬", color: "#8d96b8", particle: "steel", sfx: "wind", passives: { atkSpeedBonus: 0.20, critBonus: 0.16 }, desc: "그림자처럼 보이지 않는 암검." },
  { id: "sword_lightning", element: "electric", stageUnlock: 7, tier: 3, name: "자전검", rarity: "영웅", atk: 78, range: 64, obtain: "drop", sourceHint: "7단계 드롭", shardId: null, shards: 0, silver: 0, fx: "fx_thunder", fxName: "자전 섬광", color: "#c97aff", particle: "thunder", sfx: "thunder", passives: { atkSpeedBonus: 0.18, skillPowerBonus: 0.18 }, desc: "보랏빛 번개가 흐르는 검." },
  { id: "sword_cloud", element: "wind", stageUnlock: 3, tier: 3, name: "구름비단 검", rarity: "영웅", atk: 76, range: 64, obtain: "quest", sourceHint: "의뢰 4 보상", shardId: null, shards: 0, silver: 0, fx: "fx_wind", fxName: "운무 검기", color: "#d6f0ff", particle: "wind", sfx: "plum", passives: { mpRegen: 4.0, skillPowerBonus: 0.20 }, desc: "구름처럼 부드럽고 날카로운 보검." },
  { id: "sword_thunder", element: "electric", stageUnlock: 8, tier: 4, name: "벽력검", rarity: "전설", atk: 92, range: 66, obtain: "craft", sourceHint: "대장간 제작", shardId: "shard_thunder", shards: 55, silver: 1600, materials: { mat_fire_coal: 6, mat_star_crystal: 3 }, fx: "fx_thunder", fxName: "번개 섬광", color: "#5ce1ff", particle: "thunder", sfx: "thunder", passives: { atkSpeedBonus: 0.20, critBonus: 0.18 }, desc: "4단계 전설 명검. 하늘의 벽력을 품었다." },
  { id: "sword_dragon", element: "celestial", stageUnlock: 8, tier: 4, name: "청룡검", rarity: "전설", atk: 96, range: 68, obtain: "drop", sourceHint: "8단계 드롭", shardId: null, shards: 0, silver: 0, fx: "fx_thunder", fxName: "청룡 승천", color: "#5ca8ff", particle: "thunder", sfx: "thunder", passives: { skillPowerBonus: 0.25, mpRegen: 4.0 }, desc: "청룡의 숨결이 깃든 전설의 검." },
  { id: "sword_phoenix", element: "flame", stageUnlock: 8, tier: 4, name: "주작염검", rarity: "전설", atk: 98, range: 67, obtain: "craft", sourceHint: "대장간 제작", shardId: "shard_thunder", shards: 60, silver: 1850, materials: { mat_fire_coal: 8, mat_tiger_fang: 4, mat_star_crystal: 3 }, fx: "fx_flame", fxName: "주작 화염", color: "#ff7a33", particle: "flame", sfx: "flame", passives: { lifesteal: 0.08, skillPowerBonus: 0.26 }, desc: "주작의 불꽃이 타오르는 전설의 검." },
  { id: "sword_glacier", element: "ice", stageUnlock: 8, tier: 4, name: "만년빙검", rarity: "전설", atk: 95, range: 67, obtain: "drop", sourceHint: "8단계 드롭", shardId: null, shards: 0, silver: 0, fx: "fx_steel", fxName: "만년 빙결", color: "#6ee8ff", particle: "steel", sfx: "thunder", passives: { critBonus: 0.22, mpRegen: 3.5 }, desc: "녹지 않는 만년빙으로 빚은 검." },
  { id: "sword_eclipse", element: "dark", stageUnlock: 9, tier: 4, name: "일식검", rarity: "전설", atk: 102, range: 68, obtain: "drop", sourceHint: "9단계 드롭", shardId: null, shards: 0, silver: 0, fx: "fx_plum", fxName: "일식 암강", color: "#ff6688", particle: "plum", sfx: "thunder", passives: { critBonus: 0.24, lifesteal: 0.07 }, desc: "해와 달이 겹치는 순간의 기운을 담은 검." },
  { id: "sword_star", element: "celestial", stageUnlock: 3, tier: 4, name: "칠성검", rarity: "전설", atk: 104, range: 68, obtain: "quest", sourceHint: "의뢰 5 보상", shardId: null, shards: 0, silver: 0, fx: "fx_legend", fxName: "칠성 검진", color: "#ffe28a", particle: "legend", sfx: "legend", passives: { skillPowerBonus: 0.28, critBonus: 0.18 }, desc: "북두칠성의 별빛을 새긴 전설의 보검." },
  { id: "sword_violet", element: "celestial", stageUnlock: 9, tier: 4, name: "자하신검", rarity: "전설", atk: 108, range: 69, obtain: "craft", sourceHint: "대장간 제작", shardId: "shard_thunder", shards: 65, silver: 2100, materials: { mat_plum_sap: 8, mat_star_crystal: 4 }, fx: "fx_plum", fxName: "자하 신강", color: "#c266ff", particle: "plum", sfx: "legend", passives: { mpRegen: 5.0, skillPowerBonus: 0.30 }, desc: "화산 최고 심법 자하신공과 공명하는 검." },
  { id: "sword_golden_plum", element: "plum", stageUnlock: 9, tier: 4, name: "황금매화검", rarity: "전설", atk: 112, range: 70, obtain: "craft", sourceHint: "대장간 제작", shardId: "shard_thunder", shards: 70, silver: 2300, materials: { mat_plum_sap: 8, mat_tiger_fang: 5, mat_star_crystal: 4 }, fx: "fx_legend", fxName: "황금 매화", color: "#ffd452", particle: "legend", sfx: "legend", passives: { silverBonus: 0.35, critBonus: 0.20, skillPowerBonus: 0.26 }, desc: "황금빛 매화 문양이 빛나는 전설 명검." },
  { id: "sword_legend", element: "plum", stageUnlock: 10, tier: 5, name: "매화검존의 신검", rarity: "신화", atk: 130, range: 72, obtain: "craft", sourceHint: "대장간 제작", shardId: "shard_legend", shards: 75, silver: 2800, materials: { mat_plum_sap: 10, mat_tiger_fang: 6, mat_star_crystal: 6 }, fx: "fx_legend", fxName: "황금 매화 만개", color: "#ffd452", particle: "legend", sfx: "legend", passives: { critBonus: 0.26, skillPowerBonus: 0.35, atkSpeedBonus: 0.18 }, desc: "매화검존의 전설이 깃든 신검." },
  { id: "sword_heaven", element: "dark", stageUnlock: 10, tier: 5, name: "천마멸절검", rarity: "신화", atk: 138, range: 74, obtain: "drop", sourceHint: "10단계 극희귀 드롭", shardId: null, shards: 0, silver: 0, fx: "fx_flame", fxName: "천마 멸절", color: "#ff477e", particle: "flame", sfx: "legend", passives: { critBonus: 0.30, lifesteal: 0.10 }, desc: "천마를 베어낸 기세가 서린 신화의 검." },
  { id: "sword_taecheong", element: "celestial", stageUnlock: 10, tier: 5, name: "태청선검", rarity: "신화", atk: 142, range: 74, obtain: "craft", sourceHint: "최상위 대장간 제작", shardId: "shard_legend", shards: 90, silver: 3600, materials: { mat_iron_ore: 12, mat_tiger_fang: 8, mat_star_crystal: 8 }, fx: "fx_thunder", fxName: "태청 선강", color: "#a8f0ff", particle: "thunder", sfx: "legend", passives: { mpRegen: 6.0, skillPowerBonus: 0.40, atkSpeedBonus: 0.20 }, desc: "태청의 경지에 오른 신선들의 검." },
  { id: "sword_hwasan_king", element: "plum", stageUnlock: 10, tier: 5, name: "화산개파 성검", rarity: "신화", atk: 150, range: 76, obtain: "codex", sourceHint: "검 도감 수집 달성 보상", shardId: null, shards: 0, silver: 0, fx: "fx_legend", fxName: "화산 개파 검강", color: "#ffe066", particle: "legend", sfx: "legend", passives: { critBonus: 0.28, skillPowerBonus: 0.42, lifesteal: 0.08, mpRegen: 5.0 }, desc: "화산파 개파조사의 성검. 모든 검을 모은 자에게 허락된다." }
];

// ===== 검 등급별 드롭 확률 (적 종류별, 해당 등급 검 1자루가 떨어질 확률) =====
// 한 번 처치할 때 무작위 값 하나로 누적 구간을 판정해 최대 한 자루만 떨어지므로, 등급별 실제 확률 = 표의 값.
// 같은 등급의 드롭 검이 여러 자루면 그중 하나를 같은 확률로 고른다.
// 드롭 대상: 획득 방식이 "drop"인 검 중 해금 단계가 현재 사냥터 단계 이하인 검.
// (1단계: 산적의 녹슨 도[일반] / 2단계: + 낭인의 흑도[희귀] / 3단계: + 백호 발톱검[영웅])
// 전설·신화 드롭 검은 8단계 이후에 풀리므로 지금 사냥터 1~3단계에는 나오지 않는다.
export const SWORD_GRADE_ORDER = ["일반", "고급", "희귀", "영웅", "전설", "신화"];
export const SWORD_GRADE_DROP_RATES = {
  regular: { "일반": 0.022,  "고급": 0.014, "희귀": 0.006,  "영웅": 0,      "전설": 0,      "신화": 0     },
  little:  { "일반": 0.100,  "고급": 0.060, "희귀": 0.016,  "영웅": 0.006,  "전설": 0,      "신화": 0     },
  boss:    { "일반": 0.190,  "고급": 0.110, "희귀": 0.035,  "영웅": 0.015,  "전설": 0,      "신화": 0     }
};

// 종남파 4~6단계 전설 드롭 검 (6단계 보스 종남파 가주에게서만 드물게)
export const JONGNAM_LEGEND_DROP_IDS = ["sword_dragon", "sword_glacier"];

export function swordDropPoolForStage(stage) {
  if ((stage || 0) >= 4 && (stage || 0) <= 6) {
    // 종남파: 획득 방식이 drop인 일반~영웅 검 (해금 단계 6 이하) + 전설 후보 (신화 제외)
    const base = ALL_SWORDS.filter((s) => s.obtain === "drop" && s.stageUnlock >= 1 && s.stageUnlock <= 6 && s.rarity !== "전설" && s.rarity !== "신화");
    const legend = ALL_SWORDS.filter((s) => JONGNAM_LEGEND_DROP_IDS.includes(s.id));
    return base.concat(legend);
  }
  const st = Math.min(stage || 0, CURRENT_MAX_STAGE);
  return ALL_SWORDS.filter((s) => s.obtain === "drop" && s.stageUnlock >= 1 && s.stageUnlock <= st);
}

// 적 처치 시 떨어질 검 id (없으면 null). enemyTier: "regular" | "little" | "boss"
// 종남파 4~6단계 등급별 확률 (신화 0%, 전설은 6단계 보스만)
export const JONGNAM_SWORD_DROP_RATES = {
  regular: { "일반": 0.020, "고급": 0.014, "희귀": 0.014, "영웅": 0.003, "전설": 0,     "신화": 0 },
  little:  { "일반": 0.060, "고급": 0.050, "희귀": 0.040, "영웅": 0.014, "전설": 0,     "신화": 0 },
  boss:    { "일반": 0.120, "고급": 0.100, "희귀": 0.080, "영웅": 0.050, "전설": 0.025, "신화": 0 }
};

export function rollSwordDrop(stage, enemyTier, rng = Math.random) {
  const jn = (stage || 0) >= 4 && (stage || 0) <= 6;
  let rates = jn ? (JONGNAM_SWORD_DROP_RATES[enemyTier] || JONGNAM_SWORD_DROP_RATES.regular) : (SWORD_GRADE_DROP_RATES[enemyTier] || SWORD_GRADE_DROP_RATES.regular);
  if (jn && enemyTier === "boss" && stage !== 6) rates = { ...rates, "전설": 0 };
  const pool = swordDropPoolForStage(stage);
  const roll = rng();
  let acc = 0;
  for (const grade of SWORD_GRADE_ORDER) {
    const cands = pool.filter((s) => s.rarity === grade);
    if (!cands.length) continue;
    acc += rates[grade] || 0;
    if (roll < acc) return cands[Math.min(cands.length - 1, Math.floor(rng() * cands.length))].id;
  }
  return null;
}

// ===== 검 능력치 무작위 옵션 (-5% ~ +5%) =====
// 검을 새로 얻을 때(드롭·제작·구매·의뢰 보상·다시 얻기)마다 정수 -5 ~ +5 중 하나를 뽑는다.
// 기본 지급 검(낡은 목검)과 기존 저장 데이터의 검은 옵션 0%로 둔다.
export const SWORD_ROLL_MIN = -5;
export const SWORD_ROLL_MAX = 5;
export function rollSwordOptionPct(rng = Math.random) {
  return SWORD_ROLL_MIN + Math.floor(rng() * (SWORD_ROLL_MAX - SWORD_ROLL_MIN + 1));
}
export function clampSwordRollPct(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return 0;
  return Math.max(SWORD_ROLL_MIN, Math.min(SWORD_ROLL_MAX, n));
}
// 옵션을 적용한 수치. 반올림 결과가 원래 값과 같으면 옵션이 0이 아닐 때 최소 ±1은 달라지게 한다.
export function applySwordRoll(base, pct) {
  const p = clampSwordRollPct(pct);
  const b = Number(base) || 0;
  let v = Math.round(b * (1 + p / 100));
  if (p !== 0 && v === Math.round(b)) v = Math.round(b) + (p > 0 ? 1 : -1);
  if (b > 0) v = Math.max(1, v);
  return v;
}
export function swordRollLabel(pct) {
  const p = clampSwordRollPct(pct);
  return "(" + (p > 0 ? "+" : p < 0 ? "-" : "") + Math.abs(p) + "%)";
}
// 옵션이 적용된 검 사본 (공격력 + 보조 능력치 모두 같은 비율 적용). 옵션 0이면 원본 그대로.
export function swordWithRoll(sw, pct) {
  if (!sw) return sw;
  const p = clampSwordRollPct(pct);
  if (!p) return sw;
  const passives = {};
  for (const [k, val] of Object.entries(sw.passives || {})) passives[k] = typeof val === "number" ? val * (1 + p / 100) : val;
  return { ...sw, atk: applySwordRoll(sw.atk, p), passives, rollPct: p };
}
// 대장간 검 판매가 (은량): 등급과 공격력에 따라 결정
export function swordSellPrice(sw) {
  if (!sw) return 0;
  const gradeMult = { "일반": 3, "고급": 4, "희귀": 5, "영웅": 8, "전설": 12, "신화": 16 }[sw.rarity] || 3;
  return Math.max(10, Math.round((sw.atk || 10) * gradeMult));
}

export const SWORDS = ALL_SWORDS.filter((s) => s.stageUnlock <= CURRENT_MAX_STAGE);
export const SWORD_MAP = Object.fromEntries(ALL_SWORDS.map((s) => [s.id, s]));

export function formatSwordPassives(sw) {
  const p = (sw && sw.passives) || {};
  const parts = [];
  if (p.critBonus) parts.push("치명타 +" + Math.round(p.critBonus * 100) + "%");
  if (p.atkSpeedBonus) parts.push("공속 +" + Math.round(p.atkSpeedBonus * 100) + "%");
  if (p.skillPowerBonus) parts.push("무공 위력 +" + Math.round(p.skillPowerBonus * 100) + "%");
  if (p.lifesteal) parts.push("체력 흡수 " + Math.round(p.lifesteal * 100) + "%");
  if (p.mpRegen) parts.push("내공 회복 +" + p.mpRegen + "/초");
  if (p.silverBonus) parts.push("은량 +" + Math.round(p.silverBonus * 100) + "%");
  return parts.join(" · ") || "기본 검격";
}

export const SKILLS = {
  attack: { id: "attack", name: "검격",   shortName: "검격",   mp: 0,  cd: 0.28, mult: 1.0,  needScroll: false },
  dash:   { id: "dash",   name: "경공",   shortName: "경공",   mp: 0,  cd: 1.3,  mult: 0.0,  needScroll: false },
  skill1: {
    id: "skill1", name: "낙화", shortName: "낙화", mp: 14, cd: 3.0, mult: 1.7,
    unlockType: "starter", needScroll: false, starter: true,
    pageId: "page_skill1", pageName: "낙화 비급 페이지", pagesNeed: 5,
    icon: "btn_skill1", fx: "fx_nakhwa", dropHint: "기본 무공",
    desc: "전방으로 날카로운 검기 파동을 날린다."
  },
  skill2: {
    id: "skill2", name: "삼연참", shortName: "삼연참", mp: 22, cd: 4.5, mult: 1.3,
    unlockType: "scroll", needScroll: true,
    pageId: "page_skill2", pageName: "삼연참 비급 페이지", pagesNeed: 8,
    icon: "btn_skill2", scrollIcon: "scroll_samyeon", fx: "fx_samyeon", dropHint: "2단계 사냥터",
    desc: "앞으로 파고들며 3연속 참격을 쏟아붓는다."
  },
  skill3: {
    id: "skill3", name: "만개", shortName: "만개", mp: 35, cd: 7.0, mult: 2.9,
    unlockType: "scroll", needScroll: true,
    pageId: "page_skill3", pageName: "만개 비급 페이지", pagesNeed: 12,
    icon: "btn_skill3", scrollIcon: "scroll_mangae", fx: "fx_mangae", dropHint: "3단계 사냥터 · 화산 맹호",
    desc: "주변 전방위에 화산 매화 검강을 폭발시킨다."
  },
  skill4: {
    id: "skill4", name: "칠매검", shortName: "칠매검", mp: 24, cd: 5.0, mult: 0.78,
    unlockType: "quest", needScroll: false, needQuest: true,
    questId: "quest_steel", questLabel: "문파 의뢰 2단계 완료 보상",
    icon: "btn_skill4", fx: "fx_seven_plum", dropHint: "문파 의뢰 2단계",
    desc: "전방으로 7갈래 분홍 매화 검기를 부채꼴로 빠르게 연사한다."
  },
  skill5: {
    id: "skill5", name: "매화삼농", shortName: "매화삼농", mp: 30, cd: 6.0, mult: 1.45,
    unlockType: "scroll", needScroll: true,
    pageId: "page_skill5", pageName: "매화삼농 비급 페이지", pagesNeed: 10,
    icon: "btn_skill5", scrollIcon: "scroll_plum_triple", fx: "fx_plum_triple", dropHint: "5단계 이상 사냥터 (경지 5단계 · Lv.40부터 습득)",
    desc: "도약 후 전방 지면에 붉은 매화 검기를 3연속 폭발시킨다."
  },
  skill6: {
    id: "skill6", name: "자하신공", shortName: "자하신공", mp: 32, cd: 14.0, mult: 0,
    isBuff: true, duration: 10.0,
    unlockType: "quest", needScroll: false, needQuest: true,
    questId: "quest_mid", questLabel: "문파 의뢰 4단계 완료 보상",
    icon: "btn_skill6", fx: "fx_violet_aura", dropHint: "문파 의뢰 4단계",
    desc: "10초간 보랏빛 자하 내공을 둘러 공격력 +35% · 공속 +25% · 치명타 +20%를 얻는다."
  },
  skill7: {
    id: "skill7", name: "매화검우", shortName: "매화검우", mp: 40, cd: 8.5, mult: 0.95,
    unlockType: "scroll", needScroll: true,
    pageId: "page_skill7", pageName: "매화검우 비급 페이지", pagesNeed: 14,
    icon: "btn_skill7", scrollIcon: "scroll_sword_rain", fx: "fx_sword_rain", dropHint: "8단계 이상 사냥터 (경지 8단계 · Lv.70부터 습득)",
    desc: "하늘에서 불타는 붉은 영검을 10~14자루 쏟아내어 넓은 범위를 초토화한다."
  },
  skill8: {
    id: "skill8", name: "이십사수 매화검법", shortName: "이십사수", mp: 52, cd: 11.0, mult: 1.2,
    unlockType: "quest", needScroll: false, needQuest: true,
    questId: "quest_tiger", questLabel: "문파 의뢰 5단계(화산 맹호 토벌) 완료 보상",
    icon: "btn_skill8", fx: "fx_24_bloom", dropHint: "문파 의뢰 5단계",
    desc: "화산파 궁극 절초. 화면 전체를 가르며 황금과 홍매의 검강 폭풍을 몰아친다."
  }
};

export const SKILL_SCROLLS = [
  SKILLS.skill1,
  SKILLS.skill2,
  SKILLS.skill3,
  SKILLS.skill4,
  SKILLS.skill5,
  SKILLS.skill6,
  SKILLS.skill7,
  SKILLS.skill8
];

export const POTION_ITEMS = [
  {
    id: "hp_small",
    name: "금창약 (소)",
    shortName: "금창약 소",
    icon: "icon_hp_small",
    healHp: 60,
    costSilver: 25,
    rarity: "일반",
    desc: "체력을 즉시 60 회복한다."
  },
  {
    id: "hp_mid",
    name: "금창약 (중)",
    shortName: "금창약 중",
    icon: "icon_hp_mid",
    healHp: 150,
    costSilver: 65,
    rarity: "희귀",
    desc: "체력을 즉시 150 회복한다."
  },
  {
    id: "hp_large",
    name: "금창약 (대)",
    shortName: "금창약 대",
    icon: "icon_hp_large",
    healHp: 350,
    costSilver: 150,
    rarity: "영웅",
    desc: "체력을 즉시 350 회복한다."
  },
  {
    id: "mp_potion",
    name: "청심환",
    shortName: "청심환",
    icon: "icon_mp_potion",
    healMp: 45,
    costSilver: 25,
    rarity: "일반",
    desc: "내공을 즉시 45 회복한다."
  }
];

export const POTION_MAP = Object.fromEntries(POTION_ITEMS.map((p) => [p.id, p]));

export const ALL_HUNTING_STAGES = [
  {
    id: "hunting_1", num: 1, stageUnlock: 1,
    title: "1단계 · 화산 기슭 산적 소굴",
    difficulty: "쉬움",
    dropsText: "청강 검조각 · 소환단 조각 · 금창약 (소) · 산적의 녹슨 도"
  },
  {
    id: "hunting_2", num: 2, stageUnlock: 2,
    title: "2단계 · 붉은 매화 협곡",
    difficulty: "보통",
    dropsText: "홍매 검조각 · 삼연참 비급 · 대환단 조각 · 금창약 (중) · 산적의 녹슨 도 · 낭인의 흑도"
  },
  {
    id: "hunting_3", num: 3, stageUnlock: 3,
    title: "3단계 · 적염 암벽과 맹호의 절벽",
    difficulty: "어려움",
    dropsText: "적염 검조각 · 만개·삼연참 비급 · 자하영단 조각 · 금창약 (대) · 화산 맹호 · 산적의 녹슨 도 · 낭인의 흑도 · 백호 발톱검"
  },
  {
    id: "hunting_4", num: 4, stageUnlock: 4, region: "jongnam",
    title: "4단계 · 종남파 외원",
    difficulty: "보통 이상",
    dropsText: "종남 백옥 · 적염 검조각 · 소환단·대환단 조각 · 금창약 (대) · 희귀 검"
  },
  {
    id: "hunting_5", num: 5, stageUnlock: 5, region: "jongnam",
    title: "5단계 · 종남파 연무장",
    difficulty: "어려움",
    dropsText: "종남 백옥 · 적염 검조각 · 대환단 조각 · 금창약 (대) · 희귀·영웅 검"
  },
  {
    id: "hunting_6", num: 6, stageUnlock: 6, region: "jongnam",
    title: "6단계 · 종남파 본전",
    difficulty: "매우 어려움",
    dropsText: "종남 백옥 · 매화삼농 비급 · 대환단 조각 · 영웅 검 · 종남파 가주 · 전설 검 (가주)"
  }
];

// 사냥터 선택 목록: 화산 산길(1~3단계) + 종남파(4~6단계). 종남파는 선택 창에서 개방 조건을 따로 확인한다.
export const HUNTING_MAX_STAGE = 6;
export const HUNTING_STAGES = ALL_HUNTING_STAGES.filter((s) => s.stageUnlock <= HUNTING_MAX_STAGE);

// 강호 지도 지역 (가로 스크롤). 이후 녹림·당가·마교 지역을 이 목록에 이어 붙인다.
export const HUNTING_REGIONS = [
  { id: "hwasan", name: "화산 산길", range: "1~3단계", stages: [1, 2, 3] },
  { id: "jongnam", name: "종남파", range: "4~6단계", stages: [4, 5, 6] }
];

// 종남파 개방: 3단계 화산 맹호 토벌 또는 레벨 10 이상 또는 경지 2단계 이상
export const JONGNAM_UNLOCK = { level: 10, realm: 2 };

// 문파 의뢰 — 장문인 현종이 순서대로 내주는 의뢰
export const QUESTS = [
  {
    id: "quest_scout",
    title: "화산 초입 정찰 · 산적·멧돼지 토벌",
    desc: "화산 초입 산길(1단계)을 어지럽히는 산적과 멧돼지를 살피고 5마리를 토벌해 오너라.",
    goal: { type: "kill", stage: 1, need: 5, label: "산적·멧돼지 토벌" },
    rewardText: "화산 수련검 · 은량 60 · 금창약 (소) 2 · 경험치 80",
    reward: { swordId: "sword_apprentice", silver: 60, hpSmall: 2, exp: 80 }
  },
  {
    id: "quest_steel",
    title: "첫 명검 벼리기",
    desc: "청강 검조각과 은량을 모아 대장간에서 청강검을 만들어 오너라.",
    goal: { type: "sword", swordId: "sword_steel", need: 1, label: "청강검 제작" },
    rewardText: "칠매검 비급 전수 (4단계 · 삼류 무사, Lv.30부터 습득) · 연분홍 매화도 · 은량 80 · 소환단 조각 3 · 경험치 100",
    reward: { skillId: "skill4", swordId: "sword_petal", silver: 80, elixirShards: { elixir_1: 3 }, exp: 100 }
  },
  {
    id: "quest_elixir",
    title: "소환단 복용과 경지 돌파",
    desc: "소환단을 한 번 조합해 복용해 보거라. 모아 둔 영약은 가방에서 경지 돌파에도 쓸 수 있다.",
    goal: { type: "elixir", elixirId: "elixir_1", need: 1, label: "소환단 복용" },
    rewardText: "초승달 검 · 은량 100 · 홍매 검조각 4 · 경험치 140",
    reward: { swordId: "sword_moon", silver: 100, shards: { shard_plum: 4 }, exp: 140 }
  },
  {
    id: "quest_mid",
    title: "중턱의 위협 소탕 · 늑대·낭인 토벌",
    desc: "화산 중턱 험로(2단계)를 어지럽히는 늑대와 낭인, 멧돼지를 6마리 소탕하거라.",
    goal: { type: "kill", stage: 2, need: 6, label: "늑대·낭인·멧돼지 토벌" },
    rewardText: "자하신공 비급 전수 (7단계 · 절정 고수, Lv.60부터 습득) · 구름비단 검 · 은량 160 · 삼연참 비급 2 · 금창약 (중) 2 · 경험치 220",
    reward: { skillId: "skill6", swordId: "sword_cloud", silver: 160, skillPages: { page_skill2: 2 }, hpMid: 2, exp: 220 }
  },
  {
    id: "quest_tiger",
    title: "화산 맹호 토벌",
    desc: "화산 정상(3단계)을 지키는 화산 맹호를 쓰러뜨리고 돌아오너라.",
    goal: { type: "boss", need: 1, label: "화산 맹호 처치" },
    rewardText: "이십사수 매화검법 비급 전수 (9단계 · 화경, Lv.80부터 습득) · 칠성검 (전설, 5단계부터 수령) · 은량 350 · 적염 검조각 8 · 금창약 (대) 2 · 경험치 420",
    reward: { skillId: "skill8", swordId: "sword_star", silver: 350, shards: { shard_flame: 8 }, hpLarge: 2, exp: 420 }
  }
];

export const SPRITE_META = {
  hero_tier1: {
    cellW: 96, cellH: 96, footY: 92, anchorX: 48,
    rows: { idle: 4, walk: 6, attack: 6, attack1: 6, attack2: 6, attack3: 6, attack4: 6 },
    rowIndex: { idle: 0, walk: 1, attack: 2, attack1: 2, attack2: 3, attack3: 4, attack4: 5 },
    handAnchor: {
      idle:   [[40,77],[40,76],[40,76],[40,77]],
      walk:   [[41,77],[40,76],[39,77],[39,77],[40,76],[41,77]],
      attack: [[52, 75], [61, 69], [63, 69], [55, 68], [54, 68], [60, 72]],
      attack1: [[52, 75], [61, 69], [63, 69], [55, 68], [54, 68], [60, 72]],
      attack2: [[47, 76], [46, 74], [58, 73], [58, 72], [58, 70], [60, 72]],
      attack3: [[57, 75], [62, 74], [60, 73], [61, 78], [58, 69], [56, 69]],
      attack4: [[52, 75], [54, 75], [57, 75], [58, 74], [58, 75], [65, 69]],
      swordAngle: {
        attack1: [-1.3000, -0.7800, -0.1000, 1.3000, 1.8500, 2.0000],
        attack2: [1.5000, 3.6000, 3.6000, 0.8000, 0.7000, 0.8500],
        attack3: [1.8500, 2.1000, 1.3000, 0.6000, -0.1000, -0.4500],
        attack4: [1.3000, 1.0000, 0.8000, 0.8000, 0.8000, 0.8000]
      }
    }
    },
  hero_tier2: {
    cellW: 96, cellH: 96, footY: 92, anchorX: 48,
    rows: { idle: 4, walk: 6, attack: 6, attack1: 6, attack2: 6, attack3: 6, attack4: 6 },
    rowIndex: { idle: 0, walk: 1, attack: 2, attack1: 2, attack2: 3, attack3: 4, attack4: 5 },
    handAnchor: {
      idle:   [[40,78],[40,77],[40,77],[40,78]],
      walk:   [[41,78],[40,77],[39,78],[39,78],[40,77],[41,78]],
      attack: [[58, 78], [56, 78], [66, 71], [62, 67], [64, 68], [62, 72]],
      attack1: [[58, 78], [56, 78], [66, 71], [62, 67], [64, 68], [62, 72]],
      attack2: [[56, 76], [58, 70], [60, 70], [60, 71], [57, 72], [56, 72]],
      attack3: [[58, 79], [55, 79], [54, 80], [51, 80], [56, 72], [60, 66]],
      attack4: [[62, 72], [63, 72], [66, 71], [66, 72], [68, 72], [66, 70]],
      swordAngle: {
        attack1: [-1.3000, -0.7800, -0.1000, 1.3000, 1.8500, 2.0000],
        attack2: [1.5000, 3.6000, 3.6000, 0.8000, 0.7000, 0.8500],
        attack3: [1.8500, 2.1000, 1.3000, 0.6000, -0.1000, -0.4500],
        attack4: [1.3000, 1.0000, 0.8000, 0.8000, 0.8000, 0.8000]
      }
    }
    },
  hero_tier3: {
    cellW: 96, cellH: 96, footY: 92, anchorX: 48,
    rows: { idle: 4, walk: 6, attack: 6, attack1: 6, attack2: 6, attack3: 6, attack4: 6 },
    rowIndex: { idle: 0, walk: 1, attack: 2, attack1: 2, attack2: 3, attack3: 4, attack4: 5 },
    handAnchor: {
      idle:   [[37,77],[37,76],[37,76],[37,77]],
      walk:   [[37,75],[37,76],[37,77],[37,78],[37,76],[37,77]],
      attack: [[60, 71], [57, 73], [66, 72], [64, 65], [68, 68], [69, 77]],
      attack1: [[60, 71], [57, 73], [66, 72], [64, 65], [68, 68], [69, 77]],
      attack2: [[60, 71], [58, 67], [63, 70], [58, 67], [58, 66], [63, 67]],
      attack3: [[57, 76], [53, 75], [64, 68], [60, 68], [58, 67], [62, 73]],
      attack4: [[60, 75], [61, 75], [62, 69], [63, 67], [64, 66], [70, 62]],
      swordAngle: {
        attack1: [-1.3000, -0.7800, -0.1000, 1.3000, 1.8500, 2.0000],
        attack2: [1.5000, 3.6000, 3.6000, 0.8000, 0.7000, 0.8500],
        attack3: [1.8500, 2.1000, 1.3000, 0.6000, -0.1000, -0.4500],
        attack4: [1.3000, 1.0000, 0.8000, 0.8000, 0.8000, 0.8000]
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
  // 종남파 몹 5종: 대기·걷기(2종 교차)·공격 실모션 멀티프레임 시트 (가주는 공격 1·2 별도 행)
  jongnam_disciple: { cellW: 96,  cellH: 96,  footY: 92,  anchorX: 48, rows: { idle: 4, walk: 6, attack: 7 }, rowIndex: { idle: 0, walk: 1, attack: 2 } },
  jongnam_hound:    { cellW: 96,  cellH: 96,  footY: 92,  anchorX: 48, rows: { idle: 4, walk: 6, attack: 6 }, rowIndex: { idle: 0, walk: 1, attack: 2 } },
  jongnam_elite:    { cellW: 96,  cellH: 96,  footY: 92,  anchorX: 48, rows: { idle: 4, walk: 6, attack: 7 }, rowIndex: { idle: 0, walk: 1, attack: 2 } },
  jongnam_elder:    { cellW: 112, cellH: 112, footY: 108, anchorX: 56, rows: { idle: 4, walk: 6, attack: 6 }, rowIndex: { idle: 0, walk: 1, attack: 2 } },
  jongnam_lord:     { cellW: 128, cellH: 128, footY: 124, anchorX: 64, rows: { idle: 4, walk: 6, attack: 6, attack1: 6, attack2: 6 }, rowIndex: { idle: 0, walk: 1, attack: 2, attack1: 2, attack2: 3 } },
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
  boss_jongnam_intro: {
    chapter: "보스 출현 · 종남파 가주",
    lines: [
      { speaker: "종남파 가주", text: "화산의 어린 검수가 감히 종남 본전까지 발을 들였느냐! 종남의 검은 구름처럼 빠르고 서리처럼 차갑다." },
      { speaker: "청명", text: "구름이든 서리든 매화 앞에서는 다 흩어지기 마련이지. 어디 종남파 가주의 검 솜씨 구경 좀 해 볼까!" }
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

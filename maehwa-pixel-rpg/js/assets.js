// 모든 픽셀랩 PNG 에셋 선로딩 및 정면 초상화 크롭 유틸리티 (v14)

const IMAGE_LIST = {
  // Sprites
  hero_tier1: "./assets/sprites/hero_tier1.png",
  hero_tier2: "./assets/sprites/hero_tier2.png",
  hero_tier3: "./assets/sprites/hero_tier3.png",
  bandit_sd: "./assets/sprites/bandit_sd.png",
  wolf: "./assets/sprites/wolf.png",
  boar: "./assets/sprites/boar.png",
  ronin: "./assets/sprites/ronin.png",
  boss_tiger: "./assets/sprites/boss_tiger.png",
  npc_elder: "./assets/sprites/npc_elder.png",
  npc_smith: "./assets/sprites/npc_smith.png",
  npc_merchant: "./assets/sprites/npc_merchant.png",
  npc_master: "./assets/sprites/npc_master.png",

  // Backgrounds, PixelLab Buildings & Interiors
  bg_sky_mountains: "./assets/bg/bg_sky_mountains.png",
  bg_pine_forest: "./assets/bg/bg_pine_forest.png",
  ground_tile: "./assets/bg/ground_tile.png",
  prop_hwasan_hall: "./assets/bg/prop_hwasan_hall.png",
  building_smith: "./assets/bg/building_smith.png",
  building_dojo: "./assets/bg/building_dojo.png",
  building_shop: "./assets/bg/building_shop.png",
  interior_smith: "./assets/bg/interior_smith.png",
  interior_dojo: "./assets/bg/interior_dojo.png",
  interior_shop: "./assets/bg/interior_shop.png",
  prop_plum_bloom: "./assets/bg/prop_plum_bloom.png",
  prop_plum_withered: "./assets/bg/prop_plum_withered.png",
  prop_stone_lantern: "./assets/bg/prop_stone_lantern.png",
  prop_barrels: "./assets/bg/prop_barrels.png",
  prop_dummy: "./assets/items/prop_dummy.png",
  // 화산 산길 문
  gate_hwasan: "./assets/bg/gate_hwasan.png",
  // 화산파 5잎 회오리 매화 문양
  emblem_hwasan: "./assets/bg/emblem_hwasan.png",

  // 종남파 (4~6단계) 배경·문·문양·몹
  emblem_jongnam: "./assets/jongnam/emblem_jongnam.png",
  tile_marble: "./assets/jongnam/tile_marble.png",
  wall_jongnam: "./assets/jongnam/wall_jongnam.png",
  building_jongnam: "./assets/jongnam/building_jongnam.png",
  gate_jongnam: "./assets/jongnam/gate_jongnam.png",
  jongnam_disciple: "./assets/jongnam/jongnam_disciple.png",
  jongnam_hound: "./assets/jongnam/jongnam_hound.png",
  jongnam_elite: "./assets/jongnam/jongnam_elite.png",
  jongnam_elder: "./assets/jongnam/jongnam_elder.png",
  jongnam_lord: "./assets/jongnam/jongnam_lord.png",
  jongnam_lord_atk1: "./assets/jongnam/jongnam_lord_atk1.png",
  jongnam_lord_atk2: "./assets/jongnam/jongnam_lord_atk2.png",
  mat_jongnam_jade: "./assets/items/mat_jongnam_jade.png",

  // 40 Swords
  sword_wood: "./assets/swords/sword_wood.png",
  sword_steel: "./assets/swords/sword_steel.png",
  sword_plum: "./assets/swords/sword_plum.png",
  sword_flame: "./assets/swords/sword_flame.png",
  sword_thunder: "./assets/swords/sword_thunder.png",
  sword_legend: "./assets/swords/sword_legend.png",
  sword_bamboo: "./assets/swords/sword_bamboo.png",
  sword_iron: "./assets/swords/sword_iron.png",
  sword_bandit: "./assets/swords/sword_bandit.png",
  sword_apprentice: "./assets/swords/sword_apprentice.png",
  sword_hunter: "./assets/swords/sword_hunter.png",
  sword_copper: "./assets/swords/sword_copper.png",
  sword_silver: "./assets/swords/sword_silver.png",
  sword_wolf: "./assets/swords/sword_wolf.png",
  sword_boar: "./assets/swords/sword_boar.png",
  sword_jade: "./assets/swords/sword_jade.png",
  sword_wind: "./assets/swords/sword_wind.png",
  sword_petal: "./assets/swords/sword_petal.png",
  sword_frost: "./assets/swords/sword_frost.png",
  sword_ronin: "./assets/swords/sword_ronin.png",
  sword_obsidian: "./assets/swords/sword_obsidian.png",
  sword_crimson: "./assets/swords/sword_crimson.png",
  sword_moon: "./assets/swords/sword_moon.png",
  sword_amber: "./assets/swords/sword_amber.png",
  sword_poison: "./assets/swords/sword_poison.png",
  sword_shadow: "./assets/swords/sword_shadow.png",
  sword_blossom: "./assets/swords/sword_blossom.png",
  sword_tiger: "./assets/swords/sword_tiger.png",
  sword_lightning: "./assets/swords/sword_lightning.png",
  sword_cloud: "./assets/swords/sword_cloud.png",
  sword_dragon: "./assets/swords/sword_dragon.png",
  sword_phoenix: "./assets/swords/sword_phoenix.png",
  sword_glacier: "./assets/swords/sword_glacier.png",
  sword_eclipse: "./assets/swords/sword_eclipse.png",
  sword_star: "./assets/swords/sword_star.png",
  sword_violet: "./assets/swords/sword_violet.png",
  sword_golden_plum: "./assets/swords/sword_golden_plum.png",
  sword_heaven: "./assets/swords/sword_heaven.png",
  sword_taecheong: "./assets/swords/sword_taecheong.png",
  sword_hwasan_king: "./assets/swords/sword_hwasan_king.png",

  // VFX
  fx_wind: "./assets/fx/fx_wind.png",
  fx_steel: "./assets/fx/fx_steel.png",
  fx_plum: "./assets/fx/fx_plum.png",
  fx_flame: "./assets/fx/fx_flame.png",
  fx_thunder: "./assets/fx/fx_thunder.png",
  fx_legend: "./assets/fx/fx_legend.png",
  fx_seven_plum: "./assets/fx/fx_seven_plum.png",
  fx_plum_triple: "./assets/fx/fx_plum_triple.png",
  fx_violet_aura: "./assets/fx/fx_violet_aura.png",
  fx_sword_rain: "./assets/fx/fx_sword_rain.png",
  fx_24_bloom: "./assets/fx/fx_24_bloom.png",
  // v13 검 모양 없는 신규 무공 이펙트
  fx_nakhwa: "./assets/fx/fx_nakhwa.png",
  fx_samyeon: "./assets/fx/fx_samyeon.png",
  fx_mangae: "./assets/fx/fx_mangae.png",

  // Items (including 3 HP potions + 5 distinct elixirs)
  icon_hp_potion: "./assets/items/icon_hp_small.png",
  icon_hp_small: "./assets/items/icon_hp_small.png",
  icon_hp_mid: "./assets/items/icon_hp_mid.png",
  icon_hp_large: "./assets/items/icon_hp_large.png",
  icon_mp_potion: "./assets/items/icon_mp_potion.png",
  icon_silver: "./assets/items/icon_silver.png",
  icon_shard_sword: "./assets/items/icon_shard_sword.png",
  icon_shard_pill: "./assets/items/icon_shard_pill.png",
  icon_elixir_1: "./assets/items/icon_elixir_1.png",
  icon_elixir_2: "./assets/items/icon_elixir_2.png",
  icon_elixir_3: "./assets/items/icon_elixir_3.png",
  icon_elixir_4: "./assets/items/icon_elixir_4.png",
  icon_elixir_5: "./assets/items/icon_elixir_5.png",

  // v12 검 제작 재료
  mat_iron_ore: "./assets/items/mat_iron_ore.png",
  mat_whetstone: "./assets/items/mat_whetstone.png",
  mat_plum_sap: "./assets/items/mat_plum_sap.png",
  mat_fire_coal: "./assets/items/mat_fire_coal.png",
  mat_tiger_fang: "./assets/items/mat_tiger_fang.png",
  mat_star_crystal: "./assets/items/mat_star_crystal.png",

  // v14 비급책 아이콘 (겉면에 무공 문양)
  scroll_samyeon: "./assets/items/scroll_samyeon.png",
  scroll_mangae: "./assets/items/scroll_mangae.png",
  scroll_plum_triple: "./assets/items/scroll_plum_triple.png",
  scroll_sword_rain: "./assets/items/scroll_sword_rain.png",
};

export const IMG = {};

export async function loadAllAssets() {
  const entries = Object.entries(IMAGE_LIST);
  await Promise.all(
    entries.map(([key, src]) =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          IMG[key] = img;
          resolve();
        };
        img.onerror = () => reject(new Error("이미지 로딩 실패: " + src));
        img.src = src.includes("?") ? src : src + "?v=v2.01";
      })
    )
  );
  return IMG;
}

export function drawHeroPortrait(canvas, tierKey) {
  const img = IMG[tierKey];
  if (!img || !canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const crops = {
    hero_tier1: [30, 32, 40, 40],
    hero_tier2: [28, 30, 42, 42],
    hero_tier3: [30, 32, 40, 40]
  };
  const [sx, sy, sw, sh] = crops[tierKey] || [30, 32, 40, 40];
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
}

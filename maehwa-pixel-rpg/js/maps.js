import { CANVAS_W, CANVAS_H, GROUND_Y } from "./data.js";
import { IMG } from "./assets.js";

export const MAPS = {
  village: {
    id: "village",
    name: "화산파 본관 마을",
    width: 1160,
    groundY: GROUND_Y,
    isInterior: false,
    safeZone: true,
    npcs: [
      { id: "elder", sprite: "npc_elder", name: "장문인 현종", role: "장문인", x: 256, dir: 1, actionLabel: "장문인 대화" }
    ],
    doors: [
      { id: "to_smith", x: 472, label: "대장간 들어가기", targetMap: "interior_smith", targetX: 68, building: "대장간" },
      { id: "to_dojo",  x: 702, label: "연마장 들어가기", targetMap: "interior_dojo",  targetX: 68, building: "기술연마장" },
      { id: "to_shop",  x: 922, label: "상점 들어가기",   targetMap: "interior_shop",  targetX: 68, building: "상점" }
    ],
    portals: [
      { id: "to_hunting", x: 1106, label: "사냥터 이동", targetMap: "hunting", targetX: 84, sign: "사냥터 →" }
    ]
  },

  interior_smith: {
    id: "interior_smith",
    name: "화산 대장간",
    width: 384,
    groundY: GROUND_Y,
    isInterior: true,
    safeZone: true,
    npcs: [
      { id: "smith", sprite: "npc_smith", name: "대장장이", role: "검 제작", x: 232, dir: -1, actionLabel: "대장간 제작" }
    ],
    doors: [
      { id: "exit_smith", x: 42, label: "마을로 나가기", targetMap: "village", targetX: 472 }
    ],
    portals: []
  },

  interior_dojo: {
    id: "interior_dojo",
    name: "화산 기술연마장",
    width: 384,
    groundY: GROUND_Y,
    isInterior: true,
    safeZone: true,
    hasDummy: true,
    dummyX: 282,
    npcs: [
      { id: "master", sprite: "npc_master", name: "무공 사범", role: "무공 안내", x: 146, dir: 1, actionLabel: "사범 대화" }
    ],
    doors: [
      { id: "exit_dojo", x: 42, label: "마을로 나가기", targetMap: "village", targetX: 702 }
    ],
    portals: []
  },

  interior_shop: {
    id: "interior_shop",
    name: "화산 약방 상점",
    width: 384,
    groundY: GROUND_Y,
    isInterior: true,
    safeZone: true,
    npcs: [
      { id: "merchant", sprite: "npc_merchant", name: "상인", role: "회복약·영단", x: 244, dir: -1, actionLabel: "상점 열기" }
    ],
    doors: [
      { id: "exit_shop", x: 42, label: "마을로 나가기", targetMap: "village", targetX: 922 }
    ],
    portals: []
  },

  hunting: {
    id: "hunting",
    name: "화산 기슭 사냥터",
    width: 1480,
    groundY: GROUND_Y,
    isInterior: false,
    safeZone: false,
    npcs: [],
    doors: [],
    portals: [
      { id: "to_village", x: 44, label: "마을 이동", targetMap: "village", targetX: 1058, sign: "← 본관 마을" }
    ],
    spawns: [
      { kind: "bandit", x: 350 },
      { kind: "bandit", x: 540 },
      { kind: "wolf",   x: 780 },
      { kind: "wolf",   x: 960 },
      { kind: "boss_tiger", x: 1310 }
    ]
  }
};

function drawTiledBg(ctx, img, scrollX, y, drawH, factor = 0.25) {
  if (!img) return;
  const scale = drawH / img.height;
  const drawW = Math.round(img.width * scale);
  let startX = -Math.floor((scrollX * factor) % drawW);
  if (startX > 0) startX -= drawW;
  for (let x = startX; x < CANVAS_W + drawW; x += drawW) {
    ctx.drawImage(img, Math.round(x), Math.round(y), drawW, Math.round(drawH));
  }
}

function drawGround(ctx, camX, groundY, tint = null) {
  const img = IMG.ground_tile;
  const tileH = CANVAS_H - groundY + 14;
  if (img) {
    const scale = tileH / img.height;
    const tileW = Math.round(img.width * scale);
    let startX = -Math.floor(camX % tileW);
    if (startX > 0) startX -= tileW;
    for (let x = startX; x < CANVAS_W + tileW; x += tileW) {
      ctx.drawImage(img, Math.round(x), groundY - 8, tileW, tileH);
    }
  } else {
    ctx.fillStyle = "#3a2a24";
    ctx.fillRect(0, groundY, CANVAS_W, CANVAS_H - groundY);
  }
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(0, groundY - 8, CANVAS_W, CANVAS_H - groundY + 8);
  }
}

function drawHanokBuilding(ctx, sx, groundY, { title, roofColor, roofDark, accent, kind, time }) {
  const w = 136;
  const h = 86;
  const bx = Math.round(sx - w / 2);
  const by = groundY - h;

  // Stone base
  ctx.fillStyle = "#59535c";
  ctx.fillRect(bx - 4, groundY - 10, w + 8, 10);
  ctx.fillStyle = "#7a727d";
  ctx.fillRect(bx - 4, groundY - 10, w + 8, 2);

  // Main wooden wall
  ctx.fillStyle = "#d9c5a0";
  ctx.fillRect(bx + 6, by + 26, w - 12, h - 36);
  ctx.fillStyle = "#c2aa82";
  ctx.fillRect(bx + 6, by + 56, w - 12, h - 66);

  // Timber beams & pillars
  ctx.fillStyle = "#4d2c1e";
  ctx.fillRect(bx + 4, by + 24, w - 8, 6);
  ctx.fillRect(bx + 6, by + 26, 7, h - 36);
  ctx.fillRect(bx + w - 13, by + 26, 7, h - 36);
  ctx.fillRect(bx + 44, by + 28, 5, h - 38);
  ctx.fillRect(bx + w - 49, by + 28, 5, h - 38);

  // Lattice windows left & right
  const winGlow = kind === "smith" ? "rgba(255, 132, 48, 0.85)" : "rgba(255, 224, 150, 0.72)";
  for (const wx of [bx + 16, bx + w - 42]) {
    ctx.fillStyle = "#3b2218";
    ctx.fillRect(wx, by + 40, 26, 22);
    ctx.fillStyle = winGlow;
    ctx.fillRect(wx + 2, by + 42, 22, 18);
    ctx.fillStyle = "#5c3926";
    ctx.fillRect(wx + 12, by + 42, 2, 18);
    ctx.fillRect(wx + 2, by + 50, 22, 2);
  }

  // Center glowing doorway
  const doorX = Math.round(sx - 15);
  const doorY = groundY - 46;
  ctx.fillStyle = "#2b1612";
  ctx.fillRect(doorX - 2, doorY - 2, 34, 38);
  const pulse = 0.75 + Math.sin(time * 3.5) * 0.12;
  ctx.fillStyle = kind === "smith"
    ? `rgba(255, 120, 40, ${pulse})`
    : `rgba(255, 212, 128, ${pulse})`;
  ctx.fillRect(doorX + 1, doorY + 1, 28, 35);
  // Open sliding door frames
  ctx.fillStyle = "#5c3624";
  ctx.fillRect(doorX + 1, doorY + 1, 5, 35);
  ctx.fillRect(doorX + 24, doorY + 1, 5, 35);

  // Curved hanok tiled roof
  ctx.fillStyle = roofDark;
  ctx.fillRect(bx - 10, by + 18, w + 20, 10);
  ctx.fillStyle = roofColor;
  ctx.fillRect(bx - 6, by + 10, w + 12, 11);
  ctx.fillRect(bx + 6, by + 3, w - 12, 9);
  ctx.fillStyle = "#201724";
  ctx.fillRect(bx + 14, by, w - 28, 4);
  // Upturned eaves
  ctx.fillStyle = roofColor;
  ctx.fillRect(bx - 14, by + 14, 7, 6);
  ctx.fillRect(bx + w + 7, by + 14, 7, 6);
  // Roof tile ribs
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  for (let rx = bx - 4; rx < bx + w + 4; rx += 8) {
    ctx.fillRect(rx, by + 11, 2, 14);
  }

  // Forge chimney for 대장간
  if (kind === "smith") {
    ctx.fillStyle = "#4c434a";
    ctx.fillRect(bx + w - 26, by - 14, 14, 22);
    ctx.fillStyle = "rgba(255, 190, 140, 0.35)";
    const sy = by - 20 - Math.floor((time * 12) % 10);
    ctx.fillRect(bx + w - 22, sy, 6, 5);
  }

  // Hanging lanterns
  for (const lx of [doorX - 8, doorX + 36]) {
    ctx.fillStyle = "#3a2118";
    ctx.fillRect(lx + 2, by + 28, 1, 5);
    ctx.fillStyle = accent;
    ctx.fillRect(lx, by + 33, 5, 7);
    ctx.fillStyle = "#fff5cc";
    ctx.fillRect(lx + 1, by + 35, 3, 3);
  }

  // Wooden Hangul signboard
  const boardW = title.length * 10 + 16;
  const boardX = Math.round(sx - boardW / 2);
  const boardY = by + 23;
  ctx.fillStyle = "#2b1610";
  ctx.fillRect(boardX, boardY, boardW, 15);
  ctx.strokeStyle = "#d9a95b";
  ctx.lineWidth = 1;
  ctx.strokeRect(boardX + 0.5, boardY + 0.5, boardW - 1, 14);
  ctx.fillStyle = "#fff3cf";
  ctx.font = "bold 9px 'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, Math.round(sx), boardY + 8);
}

function drawPortalGate(ctx, sx, groundY, signText, time) {
  const gx = Math.round(sx);
  // Stone pillar gate
  ctx.fillStyle = "#5c5460";
  ctx.fillRect(gx - 22, groundY - 56, 8, 56);
  ctx.fillRect(gx + 14, groundY - 56, 8, 56);
  ctx.fillStyle = "#7a707f";
  ctx.fillRect(gx - 26, groundY - 62, 52, 8);
  ctx.fillStyle = "#9c2d48";
  ctx.fillRect(gx - 28, groundY - 66, 56, 5);

  // Glowing portal mist inside gate
  const a = 0.28 + Math.sin(time * 4) * 0.12;
  ctx.fillStyle = `rgba(255, 160, 195, ${a})`;
  ctx.fillRect(gx - 13, groundY - 52, 26, 52);

  // Wooden signpost
  ctx.fillStyle = "#331c14";
  ctx.fillRect(gx - 26, groundY - 78, 52, 12);
  ctx.strokeStyle = "#e0b363";
  ctx.strokeRect(gx - 25.5, groundY - 77.5, 51, 11);
  ctx.fillStyle = "#fff4d6";
  ctx.font = "bold 8px 'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(signText, gx, groundY - 71.5);
}

function drawInteriorRoom(ctx, mapId, time) {
  const gy = GROUND_Y;
  // Back wall
  const wallBg = mapId === "interior_smith" ? "#26171a"
               : mapId === "interior_dojo"  ? "#3a281e"
               : "#2d1f24";
  ctx.fillStyle = wallBg;
  ctx.fillRect(0, 0, CANVAS_W, gy);

  // Wooden upper beam & rafters
  ctx.fillStyle = "#1c1012";
  ctx.fillRect(0, 0, CANVAS_W, 24);
  ctx.fillStyle = "#4d2f22";
  ctx.fillRect(0, 24, CANVAS_W, 8);
  for (let x = 24; x < CANVAS_W; x += 72) {
    ctx.fillStyle = "#3d241a";
    ctx.fillRect(x, 24, 10, gy - 24);
  }

  // Paper wall panels
  const panelColor = mapId === "interior_smith" ? "#3b2626"
                   : mapId === "interior_dojo"  ? "#c9b38c"
                   : "#a68b6b";
  for (let x = 36; x < CANVAS_W - 20; x += 72) {
    ctx.fillStyle = panelColor;
    ctx.fillRect(x, 38, 58, 92);
    ctx.strokeStyle = "#4f3122";
    ctx.strokeRect(x + 0.5, 38.5, 57, 91);
  }

  // Wooden floor
  ctx.fillStyle = mapId === "interior_smith" ? "#3a2c2c" : "#5c3b28";
  ctx.fillRect(0, gy - 6, CANVAS_W, CANVAS_H - gy + 6);
  ctx.fillStyle = "#331e14";
  ctx.fillRect(0, gy - 6, CANVAS_W, 3);
  for (let x = 0; x < CANVAS_W; x += 32) {
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.fillRect(x, gy - 3, 2, CANVAS_H - gy + 3);
  }

  // Left Exit Door
  ctx.fillStyle = "#241410";
  ctx.fillRect(24, gy - 64, 36, 58);
  ctx.fillStyle = "#87b5cc";
  ctx.fillRect(28, gy - 60, 28, 54);
  ctx.fillStyle = "#4d2c1e";
  ctx.fillRect(41, gy - 60, 2, 54);
  ctx.fillStyle = "#2b1610";
  ctx.fillRect(18, gy - 78, 48, 12);
  ctx.strokeStyle = "#d9a95b";
  ctx.strokeRect(18.5, gy - 77.5, 47, 11);
  ctx.fillStyle = "#fff3cf";
  ctx.font = "bold 8px 'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("← 마을로", 42, gy - 71.5);

  // Room-specific furniture
  if (mapId === "interior_smith") {
    // Brick furnace on right
    ctx.fillStyle = "#524144";
    ctx.fillRect(286, gy - 76, 68, 70);
    ctx.fillStyle = "#332629";
    ctx.fillRect(298, gy - 46, 44, 40);
    // Animated forge fire
    const f = Math.sin(time * 12) * 3;
    ctx.fillStyle = "#ff551a";
    ctx.fillRect(304, gy - 32 - f * 0.4, 32, 26 + f * 0.4);
    ctx.fillStyle = "#ffbb33";
    ctx.fillRect(310, gy - 24 - f * 0.3, 20, 18 + f * 0.3);
    ctx.fillStyle = "#fff3b0";
    ctx.fillRect(315, gy - 16, 10, 10);
    // Anvil
    ctx.fillStyle = "#2c2830";
    ctx.fillRect(256, gy - 20, 22, 14);
    ctx.fillStyle = "#57525e";
    ctx.fillRect(250, gy - 25, 34, 7);
    // Weapon rack on center wall
    ctx.fillStyle = "#4d2c1e";
    ctx.fillRect(128, 74, 68, 5);
    ctx.fillRect(128, 104, 68, 5);
    if (IMG.sword_steel) ctx.drawImage(IMG.sword_steel, 134, 58, 28, 28);
    if (IMG.sword_plum) ctx.drawImage(IMG.sword_plum, 164, 58, 28, 28);
    if (IMG.sword_flame) ctx.drawImage(IMG.sword_flame, 148, 86, 28, 28);
  } else if (mapId === "interior_dojo") {
    // Crimson plum banner in center
    ctx.fillStyle = "#7a1f36";
    ctx.fillRect(166, 36, 52, 68);
    ctx.strokeStyle = "#f2c66d";
    ctx.strokeRect(167.5, 37.5, 49, 65);
    ctx.fillStyle = "#fff4d6";
    ctx.font = "bold 10px 'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("화산", 192, 58);
    ctx.fillText("연무", 192, 76);
    // Training mat under dummy
    ctx.fillStyle = "#8a6d4b";
    ctx.fillRect(252, gy - 5, 62, 7);
  } else if (mapId === "interior_shop") {
    // Apothecary wooden shelves & medicine bottles
    ctx.fillStyle = "#4d2c1e";
    ctx.fillRect(132, 54, 152, 6);
    ctx.fillRect(132, 86, 152, 6);
    ctx.fillRect(132, 118, 152, 6);
    for (let i = 0; i < 4; i++) {
      if (IMG.icon_hp_potion) ctx.drawImage(IMG.icon_hp_potion, 140 + i * 34, 34, 20, 20);
      if (IMG.icon_mp_potion) ctx.drawImage(IMG.icon_mp_potion, 140 + i * 34, 66, 20, 20);
    }
    if (IMG.icon_shard_pill) ctx.drawImage(IMG.icon_shard_pill, 198, 96, 22, 22);
    // Shop counter
    ctx.fillStyle = "#5c3624";
    ctx.fillRect(204, gy - 28, 110, 24);
    ctx.fillStyle = "#7a4b32";
    ctx.fillRect(200, gy - 31, 118, 5);
  }

  // Warm overhead lanterns
  for (const lx of [118, 266]) {
    ctx.fillStyle = "#2b1610";
    ctx.fillRect(lx + 4, 24, 2, 10);
    ctx.fillStyle = "#e87e3c";
    ctx.fillRect(lx, 34, 10, 12);
    ctx.fillStyle = "#fff1b8";
    ctx.fillRect(lx + 2, 36, 6, 8);
  }
}

export function renderMapBackground(ctx, mapId, camX, time) {
  const map = MAPS[mapId];
  if (map.isInterior) {
    drawInteriorRoom(ctx, mapId, time);
    return;
  }

  const gy = map.groundY;
  // Parallax Sky + Mountains
  drawTiledBg(ctx, IMG.bg_sky_mountains, camX, 0, 145, 0.16);
  // Subtle dusk tint for hunting ground
  if (mapId === "hunting") {
    ctx.fillStyle = "rgba(38, 16, 46, 0.24)";
    ctx.fillRect(0, 0, CANVAS_W, gy);
  }
  // Parallax Pine Forest
  drawTiledBg(ctx, IMG.bg_pine_forest, camX, gy - 98, 106, 0.42);
  // Ground tiles
  drawGround(ctx, camX, gy, mapId === "hunting" ? "rgba(24, 12, 30, 0.22)" : null);

  if (mapId === "village") {
    // 화산 본관 (PixelLab prop_hwasan_hall)
    if (IMG.prop_hwasan_hall) {
      const hallW = 216;
      const hallH = Math.round(hallW * (IMG.prop_hwasan_hall.height / IMG.prop_hwasan_hall.width));
      ctx.drawImage(IMG.prop_hwasan_hall, Math.round(188 - hallW / 2 - camX), gy - hallH + 8, hallW, hallH);
    }
    // Blooming plum trees
    if (IMG.prop_plum_bloom) {
      ctx.drawImage(IMG.prop_plum_bloom, Math.round(28 - camX), gy - 94, 104, 96);
      ctx.drawImage(IMG.prop_plum_bloom, Math.round(310 - camX), gy - 88, 96, 90);
      ctx.drawImage(IMG.prop_plum_bloom, Math.round(996 - camX), gy - 92, 100, 94);
    }
    // Stone lanterns & barrels
    if (IMG.prop_stone_lantern) {
      ctx.drawImage(IMG.prop_stone_lantern, Math.round(112 - camX), gy - 44, 24, 46);
      ctx.drawImage(IMG.prop_stone_lantern, Math.round(576 - camX), gy - 44, 24, 46);
      ctx.drawImage(IMG.prop_stone_lantern, Math.round(804 - camX), gy - 44, 24, 46);
    }
    if (IMG.prop_barrels) {
      ctx.drawImage(IMG.prop_barrels, Math.round(380 - camX), gy - 26, 30, 26);
    }

    // 3 Hanok Buildings: 대장간, 기술연마장, 상점
    drawHanokBuilding(ctx, 472 - camX, gy, {
      title: "대장간", roofColor: "#57464e", roofDark: "#382c32", accent: "#ff7a33", kind: "smith", time
    });
    drawHanokBuilding(ctx, 702 - camX, gy, {
      title: "기술연마장", roofColor: "#633848", roofDark: "#3f202c", accent: "#ff6e9c", kind: "dojo", time
    });
    drawHanokBuilding(ctx, 922 - camX, gy, {
      title: "상점", roofColor: "#3e5952", roofDark: "#243833", accent: "#ffd166", kind: "shop", time
    });

    // Hunting portal on far right
    drawPortalGate(ctx, 1106 - camX, gy, "사냥터 →", time);
  } else if (mapId === "hunting") {
    // Return portal on far left
    drawPortalGate(ctx, 44 - camX, gy, "← 본관 마을", time);

    // Withered & blooming plum trees along hunting trail
    if (IMG.prop_plum_withered) {
      ctx.drawImage(IMG.prop_plum_withered, Math.round(160 - camX), gy - 90, 96, 92);
      ctx.drawImage(IMG.prop_plum_withered, Math.round(640 - camX), gy - 94, 100, 96);
      ctx.drawImage(IMG.prop_plum_withered, Math.round(1070 - camX), gy - 92, 98, 94);
    }
    if (IMG.prop_plum_bloom) {
      ctx.drawImage(IMG.prop_plum_bloom, Math.round(1375 - camX), gy - 96, 104, 98);
    }
    if (IMG.prop_stone_lantern) {
      ctx.drawImage(IMG.prop_stone_lantern, Math.round(290 - camX), gy - 44, 24, 46);
      ctx.drawImage(IMG.prop_stone_lantern, Math.round(1150 - camX), gy - 44, 24, 46);
    }
    if (IMG.prop_barrels) {
      ctx.drawImage(IMG.prop_barrels, Math.round(455 - camX), gy - 26, 30, 26);
    }
  }
}

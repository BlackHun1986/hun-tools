import { CANVAS_W, CANVAS_H, GROUND_Y } from "./data.js";
import { IMG } from "./assets.js";

export const MAPS = {
  village: {
    id: "village",
    name: "화산파 본관 마을",
    width: 1480,
    groundY: GROUND_Y,
    isInterior: false,
    safeZone: true,
    npcs: [
      { id: "elder", sprite: "npc_elder", name: "장문인 현종", role: "무공 전수", x: 300, actionLabel: "장문인 대화" }
    ],
    doors: [
      { id: "to_smith", x: 560,  label: "대장간 입장",   targetMap: "interior_smith", targetX: 112, building: "대장간" },
      { id: "to_dojo",  x: 835,  label: "연마장 입장",   targetMap: "interior_dojo",  targetX: 112, building: "기술연마장" },
      { id: "to_shop",  x: 1105, label: "상점 입장",     targetMap: "interior_shop",  targetX: 112, building: "상점" }
    ],
    portals: [
      { id: "to_stages", x: 1390, label: "사냥터 선택", modal: "stages", sign: "사냥터 포탈 →" }
    ]
  },

  interior_smith: {
    id: "interior_smith",
    name: "화산 대장간",
    width: 640,
    groundY: 326,
    isInterior: true,
    safeZone: true,
    npcs: [
      { id: "smith", sprite: "npc_smith", name: "대장장이", role: "검 제작", x: 392, actionLabel: "대장간 제작" }
    ],
    doors: [
      { id: "exit_smith", x: 76, label: "마을로 이동", targetMap: "village", targetX: 560 }
    ],
    portals: []
  },

  interior_dojo: {
    id: "interior_dojo",
    name: "화산 기술연마장",
    width: 640,
    groundY: 326,
    isInterior: true,
    safeZone: true,
    hasDummy: true,
    dummyX: 472,
    npcs: [
      { id: "master", sprite: "npc_master", name: "무공 사범", role: "무공 안내", x: 230, actionLabel: "사범 대화" }
    ],
    doors: [
      { id: "exit_dojo", x: 76, label: "마을로 이동", targetMap: "village", targetX: 835 }
    ],
    portals: []
  },

  interior_shop: {
    id: "interior_shop",
    name: "화산 약방 상점",
    width: 640,
    groundY: 326,
    isInterior: true,
    safeZone: true,
    npcs: [
      { id: "merchant", sprite: "npc_merchant", name: "상인", role: "회복약·영단", x: 405, actionLabel: "상점 열기" }
    ],
    doors: [
      { id: "exit_shop", x: 76, label: "마을로 이동", targetMap: "village", targetX: 1105 }
    ],
    portals: []
  },

  hunting_1: {
    id: "hunting_1",
    stageNum: 1,
    name: "1단계 · 화산 기슭 산적 소굴",
    width: 1640,
    groundY: GROUND_Y,
    isInterior: false,
    safeZone: false,
    tint: "rgba(34, 18, 42, 0.14)",
    groundTint: "rgba(20, 12, 26, 0.14)",
    npcs: [],
    doors: [],
    portals: [
      { id: "to_village", x: 64, label: "마을로 이동", targetMap: "village", targetX: 1330, sign: "← 본관 마을" }
    ],
    spawns: [
      { kind: "bandit_1", x: 420 },
      { kind: "bandit_1", x: 690 },
      { kind: "wolf_1",   x: 1020 },
      { kind: "wolf_1",   x: 1340 }
    ]
  },

  hunting_2: {
    id: "hunting_2",
    stageNum: 2,
    name: "2단계 · 붉은 매화 협곡",
    width: 1640,
    groundY: GROUND_Y,
    isInterior: false,
    safeZone: false,
    tint: "rgba(88, 22, 48, 0.24)",
    groundTint: "rgba(42, 12, 28, 0.20)",
    npcs: [],
    doors: [],
    portals: [
      { id: "to_village", x: 64, label: "마을로 이동", targetMap: "village", targetX: 1330, sign: "← 본관 마을" }
    ],
    spawns: [
      { kind: "bandit_2", x: 420 },
      { kind: "bandit_2", x: 700 },
      { kind: "wolf_2",   x: 1040 },
      { kind: "wolf_2",   x: 1360 }
    ]
  },

  hunting_3: {
    id: "hunting_3",
    stageNum: 3,
    name: "3단계 · 적염 암벽과 맹호의 절벽",
    width: 1720,
    groundY: GROUND_Y,
    isInterior: false,
    safeZone: false,
    tint: "rgba(96, 26, 18, 0.30)",
    groundTint: "rgba(50, 14, 14, 0.25)",
    npcs: [],
    doors: [],
    portals: [
      { id: "to_village", x: 64, label: "마을로 이동", targetMap: "village", targetX: 1330, sign: "← 본관 마을" }
    ],
    spawns: [
      { kind: "bandit_3",   x: 410 },
      { kind: "bandit_3",   x: 680 },
      { kind: "wolf_3",     x: 960 },
      { kind: "wolf_3",     x: 1180 },
      { kind: "boss_tiger", x: 1510 }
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
  const tileH = CANVAS_H - groundY + 18;
  if (img) {
    const scale = tileH / img.height;
    const tileW = Math.round(img.width * scale);
    let startX = -Math.floor(camX % tileW);
    if (startX > 0) startX -= tileW;
    for (let x = startX; x < CANVAS_W + tileW; x += tileW) {
      ctx.drawImage(img, Math.round(x), groundY - 10, tileW, tileH);
    }
  } else {
    ctx.fillStyle = "#3a2a24";
    ctx.fillRect(0, groundY, CANVAS_W, CANVAS_H - groundY);
  }
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(0, groundY - 10, CANVAS_W, CANVAS_H - groundY + 10);
  }
}

function drawPortalGate(ctx, sx, groundY, time) {
  const gx = Math.round(sx);
  // Crisp pixel stone portal gate
  ctx.fillStyle = "#5c5460";
  ctx.fillRect(gx - 28, groundY - 76, 10, 76);
  ctx.fillRect(gx + 18, groundY - 76, 10, 76);
  ctx.fillStyle = "#7d7382";
  ctx.fillRect(gx - 34, groundY - 84, 68, 10);
  ctx.fillStyle = "#9c2d48";
  ctx.fillRect(gx - 38, groundY - 90, 76, 7);

  const a = 0.28 + Math.sin(time * 4) * 0.12;
  ctx.fillStyle = `rgba(255, 160, 195, ${a})`;
  ctx.fillRect(gx - 17, groundY - 72, 34, 72);
}

export function renderMapBackground(ctx, mapId, camX, time) {
  const map = MAPS[mapId];
  const gy = map.groundY;

  if (map.isInterior) {
    // 100% PixelLab interiors cropped to remove black edges and fill 640x360 cleanly
    const img = IMG[mapId];
    if (img) {
      if (mapId === "interior_smith") {
        ctx.drawImage(img, 25, 15, 270, 179, 0, 0, CANVAS_W, CANVAS_H);
      } else if (mapId === "interior_dojo") {
        ctx.drawImage(img, 0, 22, 320, 184, 0, 0, CANVAS_W, CANVAS_H);
      } else {
        ctx.drawImage(img, 0, 0, 320, 216, 0, 0, CANVAS_W, CANVAS_H);
      }
    } else {
      ctx.fillStyle = "#24161a";
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    // Subtle warm left exit marker
    const a = 0.22 + Math.sin(time * 3.5) * 0.08;
    ctx.fillStyle = `rgba(255, 226, 156, ${a})`;
    ctx.fillRect(46, gy - 78, 56, 78);
    return;
  }

  // Outdoor parallax layers (640x360)
  drawTiledBg(ctx, IMG.bg_sky_mountains, camX, 0, 240, 0.15);
  if (map.tint) {
    ctx.fillStyle = map.tint;
    ctx.fillRect(0, 0, CANVAS_W, gy);
  }
  drawTiledBg(ctx, IMG.bg_pine_forest, camX, gy - 156, 166, 0.4);
  drawGround(ctx, camX, gy, map.groundTint || null);

  if (mapId === "village") {
    // 화산 본관 (PixelLab)
    if (IMG.prop_hwasan_hall) {
      const hallW = 280;
      const hallH = Math.round(hallW * (IMG.prop_hwasan_hall.height / IMG.prop_hwasan_hall.width));
      ctx.drawImage(IMG.prop_hwasan_hall, Math.round(215 - hallW / 2 - camX), gy - hallH + 10, hallW, hallH);
    }
    // Blooming plum trees
    if (IMG.prop_plum_bloom) {
      ctx.drawImage(IMG.prop_plum_bloom, Math.round(18 - camX), gy - 134, 146, 136);
      ctx.drawImage(IMG.prop_plum_bloom, Math.round(355 - camX), gy - 122, 132, 124);
      ctx.drawImage(IMG.prop_plum_bloom, Math.round(1210 - camX), gy - 132, 142, 134);
    }
    // 3 PixelLab Hanok Buildings: 대장간, 기술연마장, 상점 (164x164 crisp!)
    if (IMG.building_smith) {
      ctx.drawImage(IMG.building_smith, Math.round(560 - 82 - camX), gy - 148, 164, 164);
    }
    if (IMG.building_dojo) {
      ctx.drawImage(IMG.building_dojo, Math.round(835 - 82 - camX), gy - 146, 164, 164);
    }
    if (IMG.building_shop) {
      ctx.drawImage(IMG.building_shop, Math.round(1105 - 82 - camX), gy - 148, 164, 164);
    }
    // Stone lanterns & barrels
    if (IMG.prop_stone_lantern) {
      ctx.drawImage(IMG.prop_stone_lantern, Math.round(118 - camX), gy - 54, 28, 56);
      ctx.drawImage(IMG.prop_stone_lantern, Math.round(696 - camX), gy - 54, 28, 56);
      ctx.drawImage(IMG.prop_stone_lantern, Math.round(970 - camX), gy - 54, 28, 56);
    }
    if (IMG.prop_barrels) {
      ctx.drawImage(IMG.prop_barrels, Math.round(458 - camX), gy - 32, 36, 32);
    }
    // Hunting portal gate on far right
    drawPortalGate(ctx, 1390 - camX, gy, time);
  } else {
    // Hunting stages 1~3
    drawPortalGate(ctx, 64 - camX, gy, time);
    if (IMG.prop_plum_withered) {
      ctx.drawImage(IMG.prop_plum_withered, Math.round(210 - camX), gy - 126, 134, 128);
      ctx.drawImage(IMG.prop_plum_withered, Math.round(790 - camX), gy - 132, 140, 134);
      ctx.drawImage(IMG.prop_plum_withered, Math.round(1260 - camX), gy - 128, 136, 130);
    }
    if (IMG.prop_plum_bloom && map.stageNum >= 2) {
      ctx.drawImage(IMG.prop_plum_bloom, Math.round(1545 - camX), gy - 136, 146, 138);
    }
    if (IMG.prop_stone_lantern) {
      ctx.drawImage(IMG.prop_stone_lantern, Math.round(355 - camX), gy - 54, 28, 56);
      ctx.drawImage(IMG.prop_stone_lantern, Math.round(1350 - camX), gy - 54, 28, 56);
    }
    if (IMG.prop_barrels) {
      ctx.drawImage(IMG.prop_barrels, Math.round(570 - camX), gy - 32, 36, 32);
    }
  }
}

// 고해상도 텍스트 오버레이 캔버스에 그릴 월드 라벨 목록 (저해상도 캔버스 텍스트 완전 제거)
export function getMapLabels(mapId) {
  const map = MAPS[mapId];
  const gy = map.groundY;
  const labels = [];

  for (const n of map.npcs) {
    labels.push({ x: n.x, y: gy - 76, text: n.name, kind: "npc" });
  }
  if (mapId === "village") {
    labels.push({ x: 215,  y: gy - 160, text: "화산 본관", kind: "sign" });
    labels.push({ x: 560,  y: gy - 146, text: "대장간", kind: "sign" });
    labels.push({ x: 835,  y: gy - 146, text: "기술연마장", kind: "sign" });
    labels.push({ x: 1105, y: gy - 146, text: "상점", kind: "sign" });
    labels.push({ x: 1390, y: gy - 104, text: "사냥터 포탈 →", kind: "portal" });
  } else if (map.isInterior) {
    labels.push({ x: 74, y: gy - 92, text: "← 마을로", kind: "portal" });
  } else {
    labels.push({ x: 64, y: gy - 104, text: "← 본관 마을", kind: "portal" });
  }
  return labels;
}

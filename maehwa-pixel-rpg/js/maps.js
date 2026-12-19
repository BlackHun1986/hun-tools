import { CANVAS_W, CANVAS_H, GROUND_Y } from "./data.js";
import { IMG } from "./assets.js";

export const MAPS = {
  village: {
    id: "village",
    name: "화산파 본관 마을",
    width: 1600,
    groundY: GROUND_Y,
    isInterior: false,
    safeZone: true,
    npcs: [
      { id: "elder", sprite: "npc_elder", name: "장문인 현종", role: "무공 전수", x: 332, actionLabel: "장문인 대화" }
    ],
    doors: [
      { id: "to_smith", x: 610,  label: "대장간 입장",   targetMap: "interior_smith", targetX: 112, building: "대장간" },
      { id: "to_dojo",  x: 925,  label: "연마장 입장",   targetMap: "interior_dojo",  targetX: 112, building: "기술연마장" },
      { id: "to_shop",  x: 1235, label: "상점 입장",     targetMap: "interior_shop",  targetX: 112, building: "상점" }
    ],
    portals: [
      { id: "to_stages", x: 1505, label: "사냥터 선택", modal: "stages", sign: "사냥터 포탈 →" }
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
      { id: "exit_smith", x: 76, label: "마을로 이동", targetMap: "village", targetX: 610 }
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
      { id: "exit_dojo", x: 76, label: "마을로 이동", targetMap: "village", targetX: 925 }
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
      { id: "exit_shop", x: 76, label: "마을로 이동", targetMap: "village", targetX: 1235 }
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
      { id: "to_village", x: 64, label: "마을로 이동", targetMap: "village", targetX: 1440, sign: "← 본관 마을" }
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
      { id: "to_village", x: 64, label: "마을로 이동", targetMap: "village", targetX: 1440, sign: "← 본관 마을" }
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
      { id: "to_village", x: 64, label: "마을로 이동", targetMap: "village", targetX: 1440, sign: "← 본관 마을" }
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

function drawGroundedShadow(ctx, cx, gy, halfW) {
  ctx.fillStyle = "rgba(12, 7, 18, 0.42)";
  ctx.beginPath();
  ctx.ellipse(Math.round(cx), gy + 2, halfW, 7, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPortalGate(ctx, sx, groundY, time) {
  const gx = Math.round(sx);
  drawGroundedShadow(ctx, gx, groundY, 34);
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
    const img = IMG[mapId];
    if (img) {
      // 정확한 정수 2배(640×432) 스케일 — 비정수 늘림·도트 깨짐 완전 제거, 나무 바닥을 하단에 맞춤
      const dy = mapId === "interior_dojo" ? -52 : -32;
      ctx.drawImage(img, 0, 0, 320, 216, 0, dy, 640, 432);
    } else {
      ctx.fillStyle = "#24161a";
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    const a = 0.20 + Math.sin(time * 3.5) * 0.08;
    ctx.fillStyle = `rgba(255, 226, 156, ${a})`;
    ctx.fillRect(46, gy - 78, 56, 78);
    return;
  }

  drawTiledBg(ctx, IMG.bg_sky_mountains, camX, 0, 240, 0.15);
  if (map.tint) {
    ctx.fillStyle = map.tint;
    ctx.fillRect(0, 0, CANVAS_W, gy);
  }
  drawTiledBg(ctx, IMG.bg_pine_forest, camX, gy - 156, 166, 0.4);
  drawGround(ctx, camX, gy, map.groundTint || null);

  if (mapId === "village") {
    // 1. 화산 본관 (정면 한옥 · 웅장한 본관, 지면 완전 밀착)
    if (IMG.prop_hwasan_hall) {
      const hallW = 268;
      const hallH = Math.round(hallW * (IMG.prop_hwasan_hall.height / IMG.prop_hwasan_hall.width));
      drawGroundedShadow(ctx, 225 - camX, gy, 118);
      ctx.drawImage(IMG.prop_hwasan_hall, Math.round(225 - hallW / 2 - camX), gy - hallH + 2, hallW, hallH);
    }
    // 매화나무 (건물 사이 여유 배치)
    if (IMG.prop_plum_bloom) {
      ctx.drawImage(IMG.prop_plum_bloom, Math.round(14 - camX), gy - 130, 138, 132);
      ctx.drawImage(IMG.prop_plum_bloom, Math.round(396 - camX), gy - 122, 128, 124);
      ctx.drawImage(IMG.prop_plum_bloom, Math.round(1335 - camX), gy - 128, 136, 130);
    }
    // 2. 대장간 · 기술연마장 · 상점 (정확한 1:1 원본 128×128 픽셀, 지면 100% 수평 밀착!)
    const bw = 128, bh = 128;
    if (IMG.building_smith) {
      drawGroundedShadow(ctx, 610 - camX, gy, 58);
      ctx.drawImage(IMG.building_smith, Math.round(610 - bw / 2 - camX), gy - bh + 12, bw, bh);
    }
    if (IMG.building_dojo) {
      drawGroundedShadow(ctx, 925 - camX, gy, 60);
      ctx.drawImage(IMG.building_dojo, Math.round(925 - bw / 2 - camX), gy - bh + 15, bw, bh);
    }
    if (IMG.building_shop) {
      drawGroundedShadow(ctx, 1235 - camX, gy, 58);
      ctx.drawImage(IMG.building_shop, Math.round(1235 - bw / 2 - camX), gy - bh + 14, bw, bh);
    }
    // 석등 & 통
    if (IMG.prop_stone_lantern) {
      ctx.drawImage(IMG.prop_stone_lantern, Math.round(112 - camX), gy - 54, 28, 56);
      ctx.drawImage(IMG.prop_stone_lantern, Math.round(766 - camX), gy - 54, 28, 56);
      ctx.drawImage(IMG.prop_stone_lantern, Math.round(1080 - camX), gy - 54, 28, 56);
    }
    if (IMG.prop_barrels) {
      ctx.drawImage(IMG.prop_barrels, Math.round(500 - camX), gy - 32, 36, 32);
    }
    drawPortalGate(ctx, 1505 - camX, gy, time);
  } else {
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

export function getMapLabels(mapId) {
  const map = MAPS[mapId];
  const gy = map.groundY;
  const labels = [];

  for (const n of map.npcs) {
    labels.push({ x: n.x, y: gy - 76, text: n.name, kind: "npc" });
  }
  if (mapId === "village") {
    labels.push({ x: 225,  y: gy - 166, text: "화산 본관", kind: "sign" });
    labels.push({ x: 610,  y: gy - 116, text: "대장간", kind: "sign" });
    labels.push({ x: 925,  y: gy - 114, text: "기술연마장", kind: "sign" });
    labels.push({ x: 1235, y: gy - 112, text: "상점", kind: "sign" });
    labels.push({ x: 1505, y: gy - 104, text: "사냥터 포탈 →", kind: "portal" });
  } else if (map.isInterior) {
    labels.push({ x: 74, y: gy - 92, text: "← 마을로", kind: "portal" });
  } else {
    labels.push({ x: 64, y: gy - 104, text: "← 본관 마을", kind: "portal" });
  }
  return labels;
}

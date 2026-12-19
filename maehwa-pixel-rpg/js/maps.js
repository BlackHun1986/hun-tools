import { CANVAS_W, CANVAS_H, GROUND_Y } from "./data.js?v=v2.03";
import { IMG } from "./assets.js?v=v2.03";

export const MAPS = {
  village: {
    id: "village",
    name: "화산파 본관 마을",
    width: 1600,
    groundY: GROUND_Y,
    isInterior: false,
    safeZone: true,
    npcs: [
      { id: "elder", sprite: "npc_elder", name: "장문인 현종", role: "의뢰 · 무공 전수", x: 332, actionLabel: "장문인 대화" }
    ],
    doors: [
      { id: "to_smith", x: 610,  label: "대장간 입장",   targetMap: "interior_smith", targetX: 212, building: "대장간" },
      { id: "to_dojo",  x: 925,  label: "연마장 입장",   targetMap: "interior_dojo",  targetX: 212, building: "기술연마장" },
      { id: "to_shop",  x: 1235, label: "상점 입장",     targetMap: "interior_shop",  targetX: 212, building: "상점" }
    ],
    portals: [
      { id: "to_stages", x: 1505, label: "사냥터 선택", modal: "stages", sign: "화산 산길 →" }
    ]
  },

  interior_smith: {
    id: "interior_smith",
    name: "화산 대장간",
    width: 640,
    groundY: 248,
    isInterior: true,
    roomX: 160,
    roomY: 56,
    minX: 184,
    maxX: 456,
    safeZone: true,
    npcs: [
      { id: "smith", sprite: "npc_smith", name: "대장장이", role: "검 제작", x: 384, actionLabel: "대장간 제작" }
    ],
    doors: [
      { id: "exit_smith", x: 198, label: "마을로 이동", targetMap: "village", targetX: 610 }
    ],
    portals: []
  },

  interior_dojo: {
    id: "interior_dojo",
    name: "화산 기술연마장",
    width: 640,
    groundY: 258,
    isInterior: true,
    roomX: 160,
    roomY: 56,
    minX: 184,
    maxX: 456,
    safeZone: true,
    hasDummy: true,
    dummyX: 432,
    npcs: [
      { id: "master", sprite: "npc_master", name: "무공 사범", role: "무공 안내", x: 372, actionLabel: "사범 대화" }
    ],
    doors: [
      { id: "exit_dojo", x: 198, label: "마을로 이동", targetMap: "village", targetX: 925 }
    ],
    portals: []
  },

  interior_shop: {
    id: "interior_shop",
    name: "화산 약방 상점",
    width: 640,
    groundY: 248,
    isInterior: true,
    roomX: 160,
    roomY: 56,
    minX: 184,
    maxX: 456,
    safeZone: true,
    npcs: [
      { id: "merchant", sprite: "npc_merchant", name: "상인", role: "회복약·영단", x: 392, actionLabel: "상점 열기" }
    ],
    doors: [
      { id: "exit_shop", x: 198, label: "마을로 이동", targetMap: "village", targetX: 1235 }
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
      { kind: "bandit_1", x: 260 },
      { kind: "wolf_1",   x: 370 },
      { kind: "bandit_1", x: 480 },
      { kind: "boar_1",   x: 600 },
      { kind: "bandit_1", x: 730 },
      { kind: "wolf_1",   x: 860 },
      { kind: "boar_1",   x: 990 },
      { kind: "bandit_1", x: 1130 },
      { kind: "wolf_1",   x: 1270 },
      { kind: "boar_1",   x: 1420 }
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
      { kind: "wolf_2",   x: 250 },
      { kind: "ronin_2",  x: 360 },
      { kind: "boar_2",   x: 470 },
      { kind: "bandit_2", x: 590 },
      { kind: "ronin_2",  x: 710 },
      { kind: "wolf_2",   x: 840 },
      { kind: "boar_2",   x: 960 },
      { kind: "ronin_2",  x: 1090 },
      { kind: "bandit_2", x: 1210 },
      { kind: "wolf_2",   x: 1340 },
      { kind: "ronin_2",  x: 1470 }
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
      { kind: "ronin_3",    x: 250 },
      { kind: "wolf_3",     x: 360 },
      { kind: "bandit_3",   x: 470 },
      { kind: "ronin_3",    x: 590 },
      { kind: "wolf_3",     x: 710 },
      { kind: "bandit_3",   x: 830 },
      { kind: "ronin_3",    x: 950 },
      { kind: "wolf_3",     x: 1070 },
      { kind: "ronin_3",    x: 1190 },
      { kind: "wolf_3",     x: 1300 },
      { kind: "boss_tiger", x: 1510 }
    ]
  },

  // ===== 종남파 (4~6단계) =====
  hunting_4: {
    id: "hunting_4",
    stageNum: 4,
    theme: "jongnam",
    name: "4단계 · 종남파 외원",
    width: 1760,
    groundY: GROUND_Y,
    isInterior: false,
    safeZone: false,
    npcs: [],
    doors: [],
    portals: [
      { id: "to_village", x: 64, label: "마을로 이동", targetMap: "village", targetX: 1440, sign: "← 본관 마을" }
    ],
    spawns: [
      { kind: "jn_disciple_4", x: 270 },
      { kind: "jn_hound_4",    x: 390 },
      { kind: "jn_disciple_4", x: 510 },
      { kind: "jn_hound_4",    x: 640 },
      { kind: "jn_disciple_4", x: 770 },
      { kind: "jn_elite_4",    x: 900, littleNamed: true },
      { kind: "jn_hound_4",    x: 1030 },
      { kind: "jn_disciple_4", x: 1160 },
      { kind: "jn_hound_4",    x: 1290 },
      { kind: "jn_disciple_4", x: 1410 },
      { kind: "jn_elder_4",    x: 1560, littleNamed: true }
    ]
  },

  hunting_5: {
    id: "hunting_5",
    stageNum: 5,
    theme: "jongnam",
    name: "5단계 · 종남파 연무장",
    width: 1840,
    groundY: GROUND_Y,
    isInterior: false,
    safeZone: false,
    npcs: [],
    doors: [],
    portals: [
      { id: "to_village", x: 64, label: "마을로 이동", targetMap: "village", targetX: 1440, sign: "← 본관 마을" }
    ],
    spawns: [
      { kind: "jn_disciple_5", x: 270 },
      { kind: "jn_hound_5",    x: 390 },
      { kind: "jn_elite_5",    x: 510 },
      { kind: "jn_disciple_5", x: 630 },
      { kind: "jn_hound_5",    x: 750 },
      { kind: "jn_elite_5",    x: 870 },
      { kind: "jn_hound_5",    x: 990 },
      { kind: "jn_disciple_5", x: 1110 },
      { kind: "jn_elder_5",    x: 1250, littleNamed: true },
      { kind: "jn_elite_5",    x: 1390 },
      { kind: "jn_hound_5",    x: 1510 },
      { kind: "jn_elder_5",    x: 1660, littleNamed: true }
    ]
  },

  hunting_6: {
    id: "hunting_6",
    stageNum: 6,
    theme: "jongnam",
    name: "6단계 · 종남파 본전",
    width: 1960,
    groundY: GROUND_Y,
    isInterior: false,
    safeZone: false,
    npcs: [],
    doors: [],
    portals: [
      { id: "to_village", x: 64, label: "마을로 이동", targetMap: "village", targetX: 1440, sign: "← 본관 마을" }
    ],
    spawns: [
      { kind: "jn_elite_6",    x: 270 },
      { kind: "jn_hound_6",    x: 390 },
      { kind: "jn_elite_6",    x: 520 },
      { kind: "jn_hound_6",    x: 650 },
      { kind: "jn_elite_6",    x: 780 },
      { kind: "jn_elder_6",    x: 920, littleNamed: true },
      { kind: "jn_hound_6",    x: 1060 },
      { kind: "jn_elite_6",    x: 1180 },
      { kind: "jn_hound_6",    x: 1300 },
      { kind: "jn_elder_6",    x: 1430, littleNamed: true },
      { kind: "jn_lord",       x: 1740 }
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

// 화산 산길 문: 실제 나무 명패(이미지 x 49~78, y 45~60, 안쪽 베이지 면 x 51~76, y 47~58) 가운데에 "대화산파" 글씨 위치.
// 문 왼쪽 옆에 화산 문양 깃발(아래로 내려가는 깃발)을 건다.
export const GATE_SIGN = { cx: 63.5 - 64, cy: 52.5 - 120 };
function drawGateSideBanner(ctx, sx, gy, mapId) {
  const gx = Math.round(sx);
  if (mapId === "village") {
    // 마을: 문 왼쪽 옆, 작은 나무 기둥에 매단 깃발
    const px = gx - 74;
    ctx.fillStyle = "rgba(10, 6, 12, 0.38)";
    ctx.fillRect(px - 1, gy - 72, 5, 72);
    ctx.fillStyle = "#3a2218";
    ctx.fillRect(px, gy - 74, 3, 74);
    ctx.fillStyle = "#6b4428";
    ctx.fillRect(px, gy - 74, 1, 74);
    ctx.fillStyle = "#8a8a92";
    ctx.fillRect(px - 3, gy - 5, 9, 5);
    ctx.fillStyle = "#b8b8c0";
    ctx.fillRect(px - 3, gy - 5, 9, 1);
    drawHwasanBanner(ctx, px + 1, gy - 72, 26, 46, 20);
  } else {
    // 사냥터 쪽 돌아가는 문: 왼쪽은 화면 밖이라 오른쪽 기둥 옆에 건다
    const px = gx + 80;
    ctx.fillStyle = "rgba(10, 6, 12, 0.38)";
    ctx.fillRect(px - 1, gy - 72, 5, 72);
    ctx.fillStyle = "#3a2218";
    ctx.fillRect(px, gy - 74, 3, 74);
    ctx.fillStyle = "#6b4428";
    ctx.fillRect(px, gy - 74, 1, 74);
    ctx.fillStyle = "#8a8a92";
    ctx.fillRect(px - 3, gy - 5, 9, 5);
    ctx.fillStyle = "#b8b8c0";
    ctx.fillRect(px - 3, gy - 5, 9, 1);
    drawHwasanBanner(ctx, px + 1, gy - 72, 26, 46, 20);
  }
}

function drawPortalGate(ctx, sx, groundY, time) {
  const gx = Math.round(sx);
  const img = IMG.gate_hwasan;
  if (img) {
    // 원본 128×128 1:1 (확대 없음). 불투명 픽셀 맨 아랫줄(y=119)이 지면선에 닿도록 배치
    ctx.imageSmoothingEnabled = false;
    drawGroundedShadow(ctx, gx, groundY, 50);
    ctx.drawImage(img, gx - 64, groundY - 120);
    // 은은한 등불 빛 & 매화 꽃잎 기운
    const a = 0.16 + Math.sin(time * 3) * 0.06;
    ctx.fillStyle = "rgba(255, 176, 120, " + a + ")";
    ctx.fillRect(gx - 22, groundY - 44, 44, 44);
    ctx.fillStyle = "rgba(255, 170, 200, 0.85)";
    for (let i = 0; i < 4; i++) {
      const t = (time * 0.35 + i * 0.25) % 1;
      const px = gx - 30 + i * 19 + Math.round(Math.sin(time * 1.7 + i * 2) * 4);
      const py = groundY - 96 + Math.round(t * 90);
      ctx.globalAlpha = 1 - t * 0.6;
      ctx.fillRect(px, py, 2, 2);
    }
    ctx.globalAlpha = 1;
    return;
  }
  drawGroundedShadow(ctx, gx, groundY, 34);
  ctx.fillStyle = "#5c5460";
  ctx.fillRect(gx - 28, groundY - 76, 10, 76);
  ctx.fillRect(gx + 18, groundY - 76, 10, 76);
  ctx.fillStyle = "#7d7382";
  ctx.fillRect(gx - 34, groundY - 84, 68, 10);
  ctx.fillStyle = "#9c2d48";
  ctx.fillRect(gx - 38, groundY - 90, 76, 7);

  const a = 0.28 + Math.sin(time * 4) * 0.12;
  ctx.fillStyle = "rgba(255, 160, 195, " + a + ")";
  ctx.fillRect(gx - 17, groundY - 72, 34, 72);
}

// 아래로 내려가는 화산파 깃발: 나무 가로대(금색 끝장식) + 진홍색 세로 천 + 금테 + 제비꼬리 끝 + 화산 문양.
// cx = 깃발 가로 중심, topY = 가로대 윗변. 문양은 원본 64×64 이하로만 그린다.
function drawHwasanBanner(ctx, cx, topY, clothW, clothH, emblemSize) {
  const img = IMG.emblem_hwasan;
  const x0 = Math.round(cx - clothW / 2);
  const y0 = Math.round(topY);
  const rodW = clothW + 10;
  const rx = Math.round(cx - rodW / 2);
  const clothTop = y0 + 4;
  const notch = Math.max(5, Math.round(clothW * 0.22));
  ctx.imageSmoothingEnabled = false;
  // 그림자
  ctx.fillStyle = "rgba(10, 6, 12, 0.38)";
  ctx.fillRect(x0 + 2, clothTop + 2, clothW, clothH - notch);
  ctx.fillRect(rx + 2, y0 + 2, rodW, 3);
  // 나무 가로대 + 금색 끝장식
  ctx.fillStyle = "#5a3420";
  ctx.fillRect(rx + 2, y0, rodW - 4, 3);
  ctx.fillStyle = "#8a5432";
  ctx.fillRect(rx + 2, y0, rodW - 4, 1);
  ctx.fillStyle = "#d2a85e";
  ctx.fillRect(rx, y0 - 1, 3, 5);
  ctx.fillRect(rx + rodW - 3, y0 - 1, 3, 5);
  ctx.fillStyle = "#f2d28c";
  ctx.fillRect(rx, y0 - 1, 1, 1);
  ctx.fillRect(rx + rodW - 3, y0 - 1, 1, 1);
  // 진홍색 천 (아래는 제비꼬리 모양)
  const bodyH = clothH - notch;
  const half = clothW / 2;
  for (let y = 0; y < clothH; y++) {
    for (let x = 0; x < clothW; x++) {
      let edgeBottom = false;
      if (y >= bodyH) {
        const d = y - bodyH + 1; // 1..notch
        const distC = Math.abs(x + 0.5 - half);
        const inner = Math.round(d * (half - 2) / notch);      // 가운데 V 홈
        const outer = Math.round(d * 2 / notch);                // 바깥쪽도 살짝 좁아짐
        if (distC < inner) continue;
        if (x < outer || x >= clothW - outer) continue;
        const dNext = d + 1;
        const innerN = Math.round(dNext * (half - 2) / notch);
        const outerN = Math.round(dNext * 2 / notch);
        const distN = distC;
        edgeBottom = d === notch || distN < innerN + 1 || x < outerN || x >= clothW - outerN;
        if (d === notch) edgeBottom = true;
      }
      const edge = x === 0 || x === clothW - 1 || y === 0 || edgeBottom;
      const innerEdge = x === 1 || x === clothW - 2 || y === 1;
      let col;
      if (edge) col = "#d2a85e";
      else if (innerEdge) col = "#a02a42";
      else if (x === Math.round(clothW * 0.28) || x === Math.round(clothW * 0.72)) col = "#6e1628";
      else if (x < Math.round(clothW * 0.28)) col = "#9c2840";
      else col = "#8a2036";
      ctx.fillStyle = col;
      ctx.fillRect(x0 + x, clothTop + y, 1, 1);
    }
  }
  // 아래 양쪽 꼬리 끝 금색 술
  ctx.fillStyle = "#d2a85e";
  ctx.fillRect(x0 + 2, clothTop + clothH, 1, 3);
  ctx.fillRect(x0 + clothW - 3, clothTop + clothH, 1, 3);
  ctx.fillStyle = "#f2d28c";
  ctx.fillRect(x0 + 2, clothTop + clothH + 3, 1, 1);
  ctx.fillRect(x0 + clothW - 3, clothTop + clothH + 3, 1, 1);
  // 화산 문양 (원본 이하 크기)
  if (img) {
    const es = Math.min(emblemSize, img.naturalWidth || 64, img.naturalHeight || 64);
    const ey = clothTop + Math.max(3, Math.round((bodyH - es) * 0.38));
    ctx.drawImage(img, Math.round(cx - es / 2), ey, es, es);
  }
}

export function renderMapBackground(ctx, mapId, camX, time) {
  const map = MAPS[mapId];
  const gy = map.groundY;

  if (map.isInterior) {
    const img = IMG[mapId];
    const rx = map.roomX ?? 160;
    const ry = map.roomY ?? 56;
    // 한옥 실내 비네트: 깊은 온색 먹색 바탕 + 1px 목재 결
    ctx.fillStyle = "#100c10";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = "#17111a";
    for (let y = 6; y < CANVAS_H; y += 14) {
      ctx.fillRect(0, y, CANVAS_W, 1);
    }
    ctx.fillStyle = "#1d1519";
    for (let x = 8; x < CANVAS_W; x += 40) {
      ctx.fillRect(x, 0, 1, CANVAS_H);
    }
    // 방 아래 마루 문턱 (1px 정밀)
    ctx.fillStyle = "#2a1b1c";
    ctx.fillRect(rx - 6, ry + 216, 320 + 12, 5);
    ctx.fillStyle = "#4a2e28";
    ctx.fillRect(rx - 6, ry + 216, 320 + 12, 1);
    ctx.fillStyle = "#0a0709";
    ctx.fillRect(rx - 6, ry + 220, 320 + 12, 1);
    if (img) {
      // 정확한 1:1 원본 픽셀(320×216) — 확대·늘림 없음. 가로 중앙(x=160), 나무 바닥을 캐릭터 발 높이에 맞춤
      ctx.drawImage(img, rx, ry);
    }
    // 1px 목재 테두리
    ctx.fillStyle = "#3a2522";
    ctx.fillRect(rx - 1, ry - 1, 322, 1);
    ctx.fillRect(rx - 1, ry + 216, 322, 1);
    ctx.fillRect(rx - 1, ry - 1, 1, 218);
    ctx.fillRect(rx + 320, ry - 1, 1, 218);
    ctx.fillStyle = "#5a3a2c";
    ctx.fillRect(rx - 2, ry - 2, 324, 1);
    ctx.fillRect(rx - 2, ry - 2, 1, 220);
    return;
  }

  if (map.theme === "jongnam") {
    renderJongnamBackground(ctx, map, camX, time);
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
    // 화산파 깃발(아래로 내려가는 깃발): 대장간 · 기술연마장 · 상점 앞, 건물 이름표 바로 아래
    drawHwasanBanner(ctx, 610 - camX, 204, 30, 50, 24);
    drawHwasanBanner(ctx, 925 - camX, 207, 30, 50, 24);
    drawHwasanBanner(ctx, 1235 - camX, 206, 30, 50, 24);
    // 화산 산길 문 현판: 어두운 옻칠 현판 + 화산 문양 + "대화산파" 글씨(글씨는 글자 오버레이에서)
    drawGateSideBanner(ctx, 1505 - camX, gy, "village");
    // 장문인 현종 옆 화산 본관 벽: 큰 화산파 깃발
    drawHwasanBanner(ctx, 278 - camX, 200, 52, 84, 44);
  } else {
    drawPortalGate(ctx, 64 - camX, gy, time);
    drawGateSideBanner(ctx, 64 - camX, gy, mapId);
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
    labels.push({ x: 1505, y: gy - 136, text: "화산 산길 →", kind: "portal" });
  } else if (map.isInterior) {
    labels.push({ x: 198, y: gy - 78, text: "← 마을로", kind: "portal" });
  } else {
    labels.push({ x: 64, y: gy - 136, text: "← 본관 마을", kind: "portal" });
  }
  return labels;
}

// 화산 산길 문 나무 명패의 "대화산파" 글씨 위치 (월드 좌표)
export function getGateSectLabels(mapId) {
  const map = MAPS[mapId];
  if (!map || map.isInterior) return [];
  const gx = mapId === "village" ? 1505 : 64;
  if (map.theme === "jongnam") {
    // 종남파 문 돌 명패 (이미지 x 49~78, y 43~58) 가운데
    return [{ x: gx + (63.5 - 64), y: map.groundY + (50.5 - 120), text: "종남파", jongnam: true }];
  }
  return [{ x: gx + GATE_SIGN.cx, y: map.groundY + GATE_SIGN.cy, text: "대화산파" }];
}

// ===================== 종남파 (4~6단계) 배경 =====================
// 모든 종남파 그림은 원본 1:1 이하 크기로만 그린다 (확대 없음).
let jnSkyCache = null;
// 화산의 노을 산 배경을 밝기만 살려 차갑고 맑은 새벽 남보라·안개빛으로 바꾼다 (원본 크기 그대로).
function getJongnamSky() {
  const src = IMG.bg_sky_mountains;
  if (!src) return null;
  if (jnSkyCache) return jnSkyCache;
  const c = document.createElement("canvas");
  c.width = src.naturalWidth || src.width;
  c.height = src.naturalHeight || src.height;
  const g = c.getContext("2d");
  g.drawImage(src, 0, 0);
  try {
    const id = g.getImageData(0, 0, c.width, c.height);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const L = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
      const t = Math.pow(L, 0.9);
      // 어두운 곳: 짙은 남색 / 밝은 곳: 옅은 새벽 안개빛
      d[i]     = Math.round(34 + t * 196);
      d[i + 1] = Math.round(42 + t * 200);
      d[i + 2] = Math.round(78 + t * 172);
    }
    g.putImageData(id, 0, 0);
  } catch {}
  jnSkyCache = c;
  return c;
}

let jnForestCache = null;
function getJongnamForest() {
  const src = IMG.bg_pine_forest;
  if (!src) return null;
  if (jnForestCache) return jnForestCache;
  const c = document.createElement("canvas");
  c.width = src.naturalWidth || src.width;
  c.height = src.naturalHeight || src.height;
  const g = c.getContext("2d");
  g.drawImage(src, 0, 0);
  try {
    const id = g.getImageData(0, 0, c.width, c.height);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const L = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
      d[i]     = Math.round(18 + L * 90);
      d[i + 1] = Math.round(30 + L * 120);
      d[i + 2] = Math.round(52 + L * 150);
    }
    g.putImageData(id, 0, 0);
  } catch {}
  jnForestCache = c;
  return c;
}

// 대리석 바닥: 원본 512 폭 그대로(1:1), 세로로는 화면에 보이는 바닥 높이(ground_tile과 같은 70px)만큼 잘라서 붙인다.
function drawJongnamMarble(ctx, camX, groundY) {
  const img = IMG.tile_marble;
  const tileH = CANVAS_H - groundY + 18;
  if (!img) {
    ctx.fillStyle = "#cdd2da";
    ctx.fillRect(0, groundY - 10, CANVAS_W, CANVAS_H - groundY + 10);
    return;
  }
  const tileW = img.naturalWidth || img.width;
  const srcH = Math.min(tileH, img.naturalHeight || img.height);
  let startX = -Math.floor(camX % tileW);
  if (startX > 0) startX -= tileW;
  ctx.imageSmoothingEnabled = false;
  for (let x = startX; x < CANVAS_W + tileW; x += tileW) {
    ctx.drawImage(img, 0, 0, tileW, srcH, Math.round(x), groundY - 10, tileW, srcH);
  }
  // 차가운 새벽빛 기운을 아주 옅게
  ctx.fillStyle = "rgba(70, 90, 140, 0.08)";
  ctx.fillRect(0, groundY - 10, CANVAS_W, CANVAS_H - groundY + 10);
}

// 담벼락: 원본 256×96 1:1로 이어서, 담 아래끝이 지면선에 닿게 배치 + 흰 벽면에 종남 문양 메달
function drawJongnamWall(ctx, camX, gy) {
  const img = IMG.wall_jongnam;
  if (!img) return;
  const w = img.naturalWidth || 256, h = img.naturalHeight || 96;
  const top = gy - h + 2;
  let startX = -Math.floor(camX % w);
  if (startX > 0) startX -= w;
  ctx.imageSmoothingEnabled = false;
  for (let x = startX; x < CANVAS_W + w; x += w) {
    ctx.drawImage(img, Math.round(x), top, w, h);
  }
  const em = IMG.emblem_jongnam;
  if (em) {
    const es = 20; // 18~24px, 원본 64 이하
    // 담 한 칸(256px)마다 흰 벽면 두 곳에 문양 메달
    const first = Math.floor(camX / w) - 1;
    for (let k = first; k < first + Math.ceil(CANVAS_W / w) + 3; k++) {
      for (const off of [66, 194]) {
        const wx = k * w + off;
        const sx = Math.round(wx - camX - es / 2);
        if (sx < -es || sx > CANVAS_W) continue;
        // 옅은 돌 테두리
        ctx.fillStyle = "rgba(120, 132, 160, 0.55)";
        ctx.fillRect(sx - 1, top + 50 - 1, es + 2, es + 2);
        ctx.globalAlpha = 0.92;
        ctx.drawImage(em, sx, top + 50, es, es);
        ctx.globalAlpha = 1;
      }
    }
  }
}

// 아래로 내려가는 종남파 깃발: 남색 천 + 은빛 테두리 + 제비꼬리 + 종남 구름 문양
function drawJongnamBanner(ctx, cx, topY, clothW, clothH, emblemSize) {
  const img = IMG.emblem_jongnam;
  const x0 = Math.round(cx - clothW / 2);
  const y0 = Math.round(topY);
  const rodW = clothW + 10;
  const rx = Math.round(cx - rodW / 2);
  const clothTop = y0 + 4;
  const notch = Math.max(5, Math.round(clothW * 0.22));
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "rgba(8, 10, 22, 0.38)";
  ctx.fillRect(x0 + 2, clothTop + 2, clothW, clothH - notch);
  ctx.fillRect(rx + 2, y0 + 2, rodW, 3);
  // 가로대 + 은빛 끝장식
  ctx.fillStyle = "#2a2230";
  ctx.fillRect(rx + 2, y0, rodW - 4, 3);
  ctx.fillStyle = "#4a3e52";
  ctx.fillRect(rx + 2, y0, rodW - 4, 1);
  ctx.fillStyle = "#c8d2e2";
  ctx.fillRect(rx, y0 - 1, 3, 5);
  ctx.fillRect(rx + rodW - 3, y0 - 1, 3, 5);
  ctx.fillStyle = "#f0f6ff";
  ctx.fillRect(rx, y0 - 1, 1, 1);
  ctx.fillRect(rx + rodW - 3, y0 - 1, 1, 1);
  const bodyH = clothH - notch;
  const half = clothW / 2;
  for (let y = 0; y < clothH; y++) {
    for (let x = 0; x < clothW; x++) {
      let edgeBottom = false;
      if (y >= bodyH) {
        const d = y - bodyH + 1;
        const distC = Math.abs(x + 0.5 - half);
        const inner = Math.round(d * (half - 2) / notch);
        const outer = Math.round(d * 2 / notch);
        if (distC < inner) continue;
        if (x < outer || x >= clothW - outer) continue;
        const dNext = d + 1;
        const innerN = Math.round(dNext * (half - 2) / notch);
        const outerN = Math.round(dNext * 2 / notch);
        edgeBottom = d === notch || distC < innerN + 1 || x < outerN || x >= clothW - outerN;
      }
      const edge = x === 0 || x === clothW - 1 || y === 0 || edgeBottom;
      const innerEdge = x === 1 || x === clothW - 2 || y === 1;
      let col;
      if (edge) col = "#c8d2e2";
      else if (innerEdge) col = "#34447a";
      else if (x === Math.round(clothW * 0.28) || x === Math.round(clothW * 0.72)) col = "#1a2248";
      else if (x < Math.round(clothW * 0.28)) col = "#2c3a6e";
      else col = "#24305e";
      ctx.fillStyle = col;
      ctx.fillRect(x0 + x, clothTop + y, 1, 1);
    }
  }
  ctx.fillStyle = "#c8d2e2";
  ctx.fillRect(x0 + 2, clothTop + clothH, 1, 3);
  ctx.fillRect(x0 + clothW - 3, clothTop + clothH, 1, 3);
  ctx.fillStyle = "#f0f6ff";
  ctx.fillRect(x0 + 2, clothTop + clothH + 3, 1, 1);
  ctx.fillRect(x0 + clothW - 3, clothTop + clothH + 3, 1, 1);
  if (img) {
    const es = Math.min(emblemSize, img.naturalWidth || 64, img.naturalHeight || 64);
    const ey = clothTop + Math.max(3, Math.round((bodyH - es) * 0.38));
    ctx.drawImage(img, Math.round(cx - es / 2), ey, es, es);
  }
}

// 깃발 기둥 (돌 받침 + 나무 기둥 + 가로 걸이대)
function drawJongnamBannerPole(ctx, px, gy) {
  const x = Math.round(px);
  ctx.fillStyle = "rgba(8, 10, 22, 0.35)";
  ctx.fillRect(x - 1, gy - 92, 5, 92);
  ctx.fillStyle = "#2e2430";
  ctx.fillRect(x, gy - 94, 3, 94);
  ctx.fillStyle = "#5a4a58";
  ctx.fillRect(x, gy - 94, 1, 94);
  ctx.fillStyle = "#8c909c";
  ctx.fillRect(x - 4, gy - 5, 11, 5);
  ctx.fillStyle = "#c4c8d2";
  ctx.fillRect(x - 4, gy - 5, 11, 1);
  ctx.fillStyle = "#c8d2e2";
  ctx.fillRect(x - 1, gy - 97, 5, 3);
}

function drawJongnamBuilding(ctx, bx, gy, camX, banner) {
  const img = IMG.building_jongnam;
  if (!img) return;
  const w = img.naturalWidth || 256, h = img.naturalHeight || 160;
  const sx = Math.round(bx - camX);
  if (sx + w / 2 < -40 || sx - w / 2 > CANVAS_W + 40) return;
  drawGroundedShadow(ctx, sx, gy, 112);
  ctx.imageSmoothingEnabled = false;
  // 불투명 맨 아랫줄 y=157 이 지면 바로 위에 오도록 (원본 1:1)
  ctx.drawImage(img, sx - Math.round(w / 2), gy - 158, w, h);
  if (banner) {
    // 건물 앞면 기둥 사이에 걸린 종남 깃발 (현판 아래)
    drawJongnamBanner(ctx, sx + banner.dx, gy - 160 + banner.dy, banner.w, banner.h, banner.es);
  }
}

function drawJongnamGate(ctx, sx, gy, time) {
  const img = IMG.gate_jongnam;
  const gx = Math.round(sx);
  drawGroundedShadow(ctx, gx, gy, 50);
  ctx.imageSmoothingEnabled = false;
  if (img) ctx.drawImage(img, gx - 64, gy - 120, 128, 128);
  // 차가운 남빛 등불 기운 + 흩날리는 흰 구름 가루
  const a = 0.14 + Math.sin(time * 3) * 0.05;
  ctx.fillStyle = "rgba(150, 190, 255, " + a + ")";
  ctx.fillRect(gx - 22, gy - 44, 44, 44);
  ctx.fillStyle = "rgba(226, 236, 255, 0.85)";
  for (let i = 0; i < 4; i++) {
    const t = (time * 0.3 + i * 0.25) % 1;
    const px = gx - 30 + i * 19 + Math.round(Math.sin(time * 1.5 + i * 2) * 4);
    const py = gy - 96 + Math.round(t * 90);
    ctx.globalAlpha = 1 - t * 0.6;
    ctx.fillRect(px, py, 2, 2);
  }
  ctx.globalAlpha = 1;
  // 문 오른쪽 옆 깃발 기둥 + 종남 깃발
  drawJongnamBannerPole(ctx, gx + 80, gy);
  drawJongnamBanner(ctx, gx + 81, gy - 92, 26, 46, 20);
}

const JONGNAM_LAYOUT = {
  4: { buildings: [{ x: 640, banner: { dx: 0, dy: 62, w: 26, h: 44, es: 20 } }], poles: [200, 470, 1000, 1300, 1560] },
  5: { buildings: [{ x: 560, banner: { dx: -62, dy: 62, w: 26, h: 44, es: 20 } }, { x: 1240, banner: { dx: 62, dy: 62, w: 26, h: 44, es: 20 } }], poles: [210, 880, 1560] },
  6: { buildings: [{ x: 520, banner: { dx: -64, dy: 60, w: 28, h: 48, es: 22 } }, { x: 1120, banner: { dx: 0, dy: 60, w: 28, h: 48, es: 22 } }, { x: 1700, banner: { dx: -64, dy: 60, w: 28, h: 48, es: 22 }, banner2: { dx: 64, dy: 60, w: 28, h: 48, es: 22 } }], poles: [210, 820, 1420] }
};

function renderJongnamBackground(ctx, map, camX, time) {
  const gy = map.groundY;
  const sky = getJongnamSky();
  if (sky) drawTiledBg(ctx, sky, camX, 0, 240, 0.15);
  else { ctx.fillStyle = "#8e9cc4"; ctx.fillRect(0, 0, CANVAS_W, gy); }
  // 새벽 안개
  const mist = ctx.createLinearGradient(0, 60, 0, gy - 60);
  mist.addColorStop(0, "rgba(214, 224, 246, 0.10)");
  mist.addColorStop(1, "rgba(200, 212, 240, 0.30)");
  ctx.fillStyle = mist;
  ctx.fillRect(0, 60, CANVAS_W, gy - 120);
  const forest = getJongnamForest();
  if (forest) drawTiledBg(ctx, forest, camX, gy - 156, 166, 0.4);
  drawJongnamWall(ctx, camX, gy);
  drawJongnamMarble(ctx, camX, gy);

  const lay = JONGNAM_LAYOUT[map.stageNum] || JONGNAM_LAYOUT[4];
  for (const b of lay.buildings) drawJongnamBuilding(ctx, b.x, gy, camX, null);
  // 마당 깃발 기둥
  for (const px of lay.poles) {
    const sx = px - camX;
    if (sx < -40 || sx > CANVAS_W + 40) continue;
    drawJongnamBannerPole(ctx, sx, gy);
    drawJongnamBanner(ctx, sx + 1, gy - 92, 24, 44, 18);
  }
  // 건물 앞면에 걸린 깃발 (건물보다 앞)
  for (const b of lay.buildings) {
    if (!b.banner) continue;
    const sx = Math.round(b.x - camX);
    if (sx < -200 || sx > CANVAS_W + 200) continue;
    drawJongnamBanner(ctx, sx + b.banner.dx, gy - 160 + b.banner.dy, b.banner.w, b.banner.h, b.banner.es);
    if (b.banner2) drawJongnamBanner(ctx, sx + b.banner2.dx, gy - 160 + b.banner2.dy, b.banner2.w, b.banner2.h, b.banner2.es);
  }
  drawJongnamGate(ctx, 64 - camX, gy, time);
}

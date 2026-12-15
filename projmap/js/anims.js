// 내장 애니메이션 (모두 직접 그린 캔버스 그림, 외부 파일 없음)
// 각 함수는 (W,H) → { draw(ctx, t, dt) }
function rng(seed) { let s = (seed >>> 0) || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const TAU = Math.PI * 2;

function aquarium(W, H) {
  const R = rng(7);
  const fishCols = [["#ff8a3d", "#ffd23f"], ["#ff5d9e", "#ffb3d1"], ["#4da3ff", "#a8e0ff"], ["#3ddc84", "#c6f7a8"], ["#b57bff", "#e3c9ff"], ["#ff5d5d", "#ffc2a8"]];
  const fish = [];
  for (let i = 0; i < 10; i++) {
    const c = fishCols[i % fishCols.length];
    fish.push({ x: R() * W, y: 90 + R() * (H - 300), v: 40 + R() * 70, dir: R() < 0.5 ? -1 : 1, s: 0.7 + R() * 0.9, c1: c[0], c2: c[1], ph: R() * TAU, clown: i === 2 || i === 7 });
  }
  const bubbles = [];
  for (let i = 0; i < 28; i++) bubbles.push({ x: R() * W, y: R() * H, r: 3 + R() * 10, v: 30 + R() * 50, ph: R() * TAU });
  const weeds = [];
  for (let i = 0; i < 9; i++) weeds.push({ x: 40 + i * (W / 9) + R() * 40, h: 120 + R() * 130, ph: R() * TAU, col: i % 2 ? "#2fb86a" : "#1f9a5a" });
  const jelly = [{ x: W * 0.3, y: H * 0.35, ph: 0, s: 1 }, { x: W * 0.78, y: H * 0.5, ph: 2, s: 0.75 }];
  function drawFish(ctx, f, t) {
    ctx.save();
    ctx.translate(f.x, f.y + Math.sin(t * 1.5 + f.ph) * 10);
    ctx.scale(f.dir * f.s, f.s);
    const wag = Math.sin(t * 7 + f.ph) * 0.35;
    // 꼬리
    ctx.save(); ctx.translate(-42, 0); ctx.rotate(wag);
    ctx.fillStyle = f.c2; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-30, -24); ctx.quadraticCurveTo(-20, 0, -30, 24); ctx.closePath(); ctx.fill(); ctx.restore();
    // 등지느러미
    ctx.fillStyle = f.c2; ctx.beginPath(); ctx.moveTo(-10, -26); ctx.quadraticCurveTo(8, -52, 24, -24); ctx.closePath(); ctx.fill();
    // 몸
    const g = ctx.createLinearGradient(0, -30, 0, 30); g.addColorStop(0, f.c2); g.addColorStop(0.4, f.c1); g.addColorStop(1, f.c1);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 48, 29, 0, 0, TAU); ctx.fill();
    if (f.clown) {
      ctx.save(); ctx.clip(); ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.ellipse(0, 0, 48, 29, 0, 0, TAU); ctx.clip();
      ctx.fillRect(-18, -34, 9, 68); ctx.fillRect(12, -34, 8, 68); ctx.restore();
    }
    // 배 지느러미
    ctx.fillStyle = f.c2; ctx.beginPath(); ctx.ellipse(-2, 20, 14, 7, 0.6 + wag * 0.4, 0, TAU); ctx.fill();
    // 눈 / 입
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(24, -6, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = "#222"; ctx.beginPath(); ctx.arc(27, -6, 4.5, 0, TAU); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(28.5, -8, 1.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(32, 8, 7, 0.2, 1.3); ctx.stroke();
    ctx.restore();
  }
  return {
    draw(ctx, t, dt) {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#1aa6d8"); bg.addColorStop(0.55, "#0b6fa6"); bg.addColorStop(1, "#06355a");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      // 햇살
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 6; i++) {
        const x = i * (W / 5) - 80 + Math.sin(t * 0.3 + i) * 50;
        const g = ctx.createLinearGradient(x, 0, x + 120, H);
        g.addColorStop(0, "rgba(255,255,255,.22)"); g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 90, 0); ctx.lineTo(x + 260, H); ctx.lineTo(x + 60, H); ctx.fill();
      }
      ctx.restore();
      // 해파리
      for (const j of jelly) {
        const bob = Math.sin(t * 1.2 + j.ph), px = j.x + Math.sin(t * 0.4 + j.ph) * 60, py = j.y + bob * 40;
        ctx.save(); ctx.translate(px, py); ctx.scale(j.s * (1 + bob * 0.05), j.s * (1 - bob * 0.06));
        ctx.fillStyle = "rgba(255,170,230,.75)"; ctx.beginPath(); ctx.arc(0, 0, 46, Math.PI, 0); ctx.quadraticCurveTo(0, 14, -46, 0); ctx.fill();
        ctx.strokeStyle = "rgba(255,200,240,.7)"; ctx.lineWidth = 4; ctx.lineCap = "round";
        for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(k * 12, 6); ctx.quadraticCurveTo(k * 12 + Math.sin(t * 3 + k) * 10, 40, k * 12 + Math.sin(t * 2 + k) * 14, 70); ctx.stroke(); }
        ctx.restore();
      }
      // 물고기
      for (const f of fish) {
        f.x += f.dir * f.v * dt;
        if (f.dir > 0 && f.x > W + 90) { f.x = -90; f.y = 90 + R() * (H - 300); }
        if (f.dir < 0 && f.x < -90) { f.x = W + 90; f.y = 90 + R() * (H - 300); }
        drawFish(ctx, f, t);
      }
      // 모래
      ctx.fillStyle = "#e9cb8a"; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H - 70);
      ctx.bezierCurveTo(W * 0.25, H - 110, W * 0.5, H - 50, W * 0.75, H - 90); ctx.bezierCurveTo(W * 0.9, H - 105, W, H - 80, W, H - 80); ctx.lineTo(W, H); ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(0, H - 30, W, 30);
      // 해초
      ctx.lineCap = "round";
      for (const w of weeds) {
        ctx.strokeStyle = w.col; ctx.lineWidth = 14;
        ctx.beginPath(); ctx.moveTo(w.x, H - 50);
        const sw = Math.sin(t * 1.3 + w.ph) * 28;
        ctx.bezierCurveTo(w.x + sw, H - 50 - w.h * 0.35, w.x - sw, H - 50 - w.h * 0.7, w.x + sw * 1.4, H - 50 - w.h); ctx.stroke();
      }
      // 불가사리, 조개
      ctx.save(); ctx.translate(W * 0.62, H - 52); ctx.fillStyle = "#ff7a59"; ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * TAU) / 10, r = i % 2 ? 11 : 28; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.fill(); ctx.restore();
      ctx.fillStyle = "#ffd6e0"; ctx.beginPath(); ctx.arc(W * 0.2, H - 46, 22, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = "#e79ab0"; ctx.lineWidth = 3; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(W * 0.2, H - 46); ctx.lineTo(W * 0.2 + i * 9, H - 66); ctx.stroke(); }
      // 거품
      for (const b of bubbles) {
        b.y -= b.v * dt; if (b.y < -20) { b.y = H + 20; b.x = R() * W; }
        const x = b.x + Math.sin(t * 2 + b.ph) * 8;
        ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.fillStyle = "rgba(255,255,255,.15)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, b.y, b.r, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.beginPath(); ctx.arc(x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.22, 0, TAU); ctx.fill();
      }
    },
  };
}

function snow(W, H) {
  const R = rng(11);
  const flakes = [];
  for (let i = 0; i < 170; i++) flakes.push({ x: R() * W, y: R() * H, r: 1.8 + R() * 5.5, ph: R() * TAU, sw: 10 + R() * 30 });
  const trees = [[110, 0.9], [230, 0.65], [980, 0.8], [1110, 1.05], [1210, 0.7], [860, 0.6]];
  function tree(ctx, x, y, s) {
    ctx.fillStyle = "#5a3b24"; ctx.fillRect(x - 8 * s, y - 20 * s, 16 * s, 26 * s);
    for (let i = 0; i < 3; i++) {
      const w = (70 - i * 14) * s, top = y - (70 + i * 52) * s, bot = y - (14 + i * 46) * s + 0;
      ctx.fillStyle = "#1f6b4a"; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + w, bot + 36 * s); ctx.lineTo(x - w, bot + 36 * s); ctx.fill();
      ctx.fillStyle = "#f3f8ff"; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + w * 0.5, top + (bot + 36 * s - top) * 0.5); ctx.quadraticCurveTo(x, top + (bot + 36 * s - top) * 0.6, x - w * 0.5, top + (bot + 36 * s - top) * 0.5); ctx.fill();
    }
  }
  return {
    draw(ctx, t, dt) {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0a1740"); bg.addColorStop(0.6, "#2a4a85"); bg.addColorStop(1, "#6f93c6");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      // 달
      ctx.fillStyle = "rgba(255,250,215,.18)"; ctx.beginPath(); ctx.arc(W * 0.8, 110, 80, 0, TAU); ctx.fill();
      ctx.fillStyle = "#fff8d8"; ctx.beginPath(); ctx.arc(W * 0.8, 110, 52, 0, TAU); ctx.fill();
      // 먼 언덕
      ctx.fillStyle = "#b9cdee"; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * 0.66);
      ctx.bezierCurveTo(W * 0.2, H * 0.55, W * 0.35, H * 0.7, W * 0.55, H * 0.62); ctx.bezierCurveTo(W * 0.75, H * 0.54, W * 0.9, H * 0.68, W, H * 0.6); ctx.lineTo(W, H); ctx.fill();
      // 앞 언덕
      ctx.fillStyle = "#f4f8ff"; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * 0.82);
      ctx.bezierCurveTo(W * 0.25, H * 0.74, W * 0.5, H * 0.9, W * 0.75, H * 0.8); ctx.bezierCurveTo(W * 0.9, H * 0.74, W, H * 0.8, W, H * 0.8); ctx.lineTo(W, H); ctx.fill();
      for (const [x, s] of trees) tree(ctx, x, H * 0.84 + (s < 0.7 ? -22 : 6), s);
      // 눈사람
      ctx.save(); ctx.translate(W * 0.5, H * 0.9);
      ctx.fillStyle = "#fff"; ctx.strokeStyle = "#cfdcf2"; ctx.lineWidth = 3;
      for (const [cy, r] of [[-40, 52], [-108, 38], [-160, 28]]) { ctx.beginPath(); ctx.arc(0, cy, r, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = "#222"; for (const [ex, ey] of [[-9, -166], [9, -166], [0, -112], [0, -96], [0, -80]]) { ctx.beginPath(); ctx.arc(ex, ey, 3.6, 0, TAU); ctx.fill(); }
      ctx.fillStyle = "#ff8a3d"; ctx.beginPath(); ctx.moveTo(0, -160); ctx.lineTo(30, -154); ctx.lineTo(0, -149); ctx.fill();
      ctx.fillStyle = "#ff5d73"; ctx.fillRect(-30, -138, 60, 12); ctx.fillRect(14, -138, 12, 40);
      ctx.restore();
      // 눈송이
      for (const f of flakes) {
        f.y += (40 + f.r * 16) * dt; f.x += Math.sin(t * 0.8 + f.ph) * 12 * dt + 8 * dt;
        if (f.y > H + 10) { f.y = -10; f.x = R() * W; }
        if (f.x > W + 10) f.x = -10;
        const x = f.x + Math.sin(t + f.ph) * f.sw * 0.3;
        if (f.r > 5) {
          ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = 2; ctx.lineCap = "round";
          ctx.save(); ctx.translate(x, f.y); ctx.rotate(t * 0.5 + f.ph);
          for (let k = 0; k < 3; k++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-f.r * 1.4, 0); ctx.lineTo(f.r * 1.4, 0); ctx.stroke(); }
          ctx.restore();
        } else {
          ctx.fillStyle = "rgba(255,255,255," + (0.6 + f.r / 14) + ")"; ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, TAU); ctx.fill();
        }
      }
    },
  };
}

function stars(W, H) {
  const R = rng(23);
  const st = [];
  for (let i = 0; i < 190; i++) st.push({ x: R() * W, y: R() * H, r: 0.8 + R() * 2.4, ph: R() * TAU, sp: 1 + R() * 3, big: R() < 0.12, hue: [50, 200, 320, 40][Math.floor(R() * 4)] });
  let shoot = null, nextShoot = 2;
  function sparkle(ctx, x, y, r, a, hue) {
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha = a;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, "hsla(" + hue + ",100%,92%,1)"); g.addColorStop(1, "hsla(" + hue + ",100%,70%,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath();
    ctx.moveTo(0, -r * 1.6); ctx.quadraticCurveTo(r * 0.12, -r * 0.12, r * 1.6, 0); ctx.quadraticCurveTo(r * 0.12, r * 0.12, 0, r * 1.6);
    ctx.quadraticCurveTo(-r * 0.12, r * 0.12, -r * 1.6, 0); ctx.quadraticCurveTo(-r * 0.12, -r * 0.12, 0, -r * 1.6); ctx.fill();
    ctx.restore();
  }
  return {
    draw(ctx, t, dt) {
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.5, W * 0.7);
      bg.addColorStop(0, "#1b1650"); bg.addColorStop(0.6, "#0b0a2b"); bg.addColorStop(1, "#02020f");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      // 초승달
      ctx.save(); ctx.translate(W * 0.12, H * 0.2);
      ctx.beginPath(); ctx.rect(-300, -300, 600, 600); ctx.arc(26, -12, 54, 0, TAU, true); ctx.clip("evenodd");
      ctx.fillStyle = "#fff4c2"; ctx.shadowColor = "rgba(255,244,194,.8)"; ctx.shadowBlur = 40;
      ctx.beginPath(); ctx.arc(0, 0, 60, 0, TAU); ctx.fill();
      ctx.restore();
      for (const s of st) {
        const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
        if (s.big) sparkle(ctx, s.x, s.y, 7 + s.r * 3 * a, a, s.hue);
        else { ctx.fillStyle = "rgba(255,255,255," + a + ")"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill(); }
      }
      nextShoot -= dt;
      if (nextShoot <= 0 && !shoot) { shoot = { x: R() * W * 0.7 + 200, y: R() * H * 0.3, life: 0 }; nextShoot = 3 + R() * 3; }
      if (shoot) {
        shoot.life += dt; const k = shoot.life / 1.1;
        const x = shoot.x - k * 320, y = shoot.y + k * 200;
        const g = ctx.createLinearGradient(x, y, x + 160, y - 100); g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = g; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.globalAlpha = Math.max(0, 1 - k * k);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 160, y - 100); ctx.stroke(); ctx.globalAlpha = 1;
        sparkle(ctx, x, y, 10, Math.max(0, 1 - k), 50);
        if (k >= 1) shoot = null;
      }
    },
  };
}

function bubbles(W, H) {
  const R = rng(31);
  const mk = (y) => ({ x: R() * W, y, r: 22 + R() * 62, v: 28 + R() * 45, ph: R() * TAU, hue: R() * 360, pop: -1, top: 60 + R() * (H * 0.5) });
  const bs = []; for (let i = 0; i < 20; i++) bs.push(mk(R() * H));
  return {
    draw(ctx, t, dt) {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0e3a52"); bg.addColorStop(1, "#1f5d7a");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < bs.length; i++) {
        const b = bs[i];
        if (b.pop >= 0) {
          b.pop += dt; const k = Math.min(1, b.pop / 0.45);
          ctx.strokeStyle = "hsla(" + b.hue + ",90%,85%," + Math.max(0, 1 - k) + ")"; ctx.lineWidth = 4 * (1 - k) + 1;
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r * (1 + k * 0.5), 0, TAU); ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255," + Math.max(0, 1 - k) + ")";
          for (let d = 0; d < 8; d++) { const a = (d * TAU) / 8 + b.hue; ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * b.r * (1 + k * 0.9), b.y + Math.sin(a) * b.r * (1 + k * 0.9), 3.5 * (1 - k), 0, TAU); ctx.fill(); }
          if (k >= 1) bs[i] = mk(H + 90);
          continue;
        }
        b.y -= b.v * dt; b.hue += 20 * dt;
        if (b.y < b.top && Math.random() < dt * 0.5) b.pop = 0;
        if (b.y < -b.r - 10) { bs[i] = mk(H + b.r + 10); continue; }
        const sx = 1 + Math.sin(t * 3 + b.ph) * 0.04, sy = 1 - Math.sin(t * 3 + b.ph) * 0.04;
        const x = b.x + Math.sin(t * 1.1 + b.ph) * 26;
        ctx.save(); ctx.translate(x, b.y); ctx.scale(sx, sy);
        const g = ctx.createRadialGradient(0, 0, b.r * 0.55, 0, 0, b.r);
        g.addColorStop(0, "hsla(" + b.hue + ",100%,80%,0.03)"); g.addColorStop(0.8, "hsla(" + (b.hue + 80) + ",100%,75%,0.22)"); g.addColorStop(1, "hsla(" + (b.hue + 160) + ",100%,80%,0.6)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
        ctx.strokeStyle = "hsla(" + (b.hue + 40) + ",100%,88%,.75)"; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.ellipse(-b.r * 0.42, -b.r * 0.45, b.r * 0.2, b.r * 0.11, -0.7, 0, TAU); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.arc(b.r * 0.4, b.r * 0.42, b.r * 0.08, 0, TAU); ctx.fill();
        ctx.restore();
      }
    },
  };
}

function testgrid(W, H) {
  const cols = ["#ff5d73", "#3ddc84", "#4da3ff", "#ffd23f"];
  return {
    draw(ctx) {
      ctx.fillStyle = "#14141c"; ctx.fillRect(0, 0, W, H);
      const cell = 80;
      for (let x = 0; x <= W; x += cell) { ctx.strokeStyle = (x / cell) % 4 === 0 ? "rgba(255,255,255,.7)" : "rgba(255,255,255,.28)"; ctx.lineWidth = (x / cell) % 4 === 0 ? 3 : 1.5; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y <= H; y += cell) { ctx.strokeStyle = (y / cell) % 4 === 0 ? "rgba(255,255,255,.7)" : "rgba(255,255,255,.28)"; ctx.lineWidth = (y / cell) % 4 === 0 ? 3 : 1.5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, H); ctx.moveTo(W, 0); ctx.lineTo(0, H); ctx.stroke();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(W / 2, H / 2, H * 0.36, 0, TAU); ctx.stroke();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 12; ctx.strokeRect(6, 6, W - 12, H - 12);
      const lab = ["1", "2", "3", "4"], pos = [[0, 0], [W, 0], [W, H], [0, H]];
      ctx.font = "bold 70px Jua, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (let i = 0; i < 4; i++) {
        const [px, py] = pos[i], cx = px === 0 ? 70 : W - 70, cy = py === 0 ? 70 : H - 70;
        ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.arc(cx, cy, 52, 0, TAU); ctx.fill();
        ctx.fillStyle = "#111"; ctx.fillText(lab[i], cx, cy + 3);
      }
      ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(W / 2 - 210, H / 2 - 56, 420, 112);
      ctx.fillStyle = "#fff"; ctx.font = "56px Jua, sans-serif"; ctx.fillText("테스트 격자", W / 2, H / 2 - 8);
      ctx.font = "26px Jua, sans-serif"; ctx.fillStyle = "#ffd23f"; ctx.fillText("모서리를 벽 모양에 맞춰요", W / 2, H / 2 + 34);
    },
  };
}

export const ANIMS = {
  aquarium: { label: "수족관", emoji: "🐠", make: aquarium },
  snow: { label: "눈 내리는 밤", emoji: "❄️", make: snow },
  stars: { label: "반짝반짝 별", emoji: "✨", make: stars },
  bubbles: { label: "비눗방울", emoji: "🫧", make: bubbles },
  grid: { label: "테스트 격자", emoji: "📐", make: testgrid },
};


// 아이콘 생성기: 5개 앱 아이콘을 하나의 문법(같은 격자·모서리·빛·재질)으로 SVG 마스터로 만들고 PNG로 렌더해요.
// 잠룡전설(brawl) 아이콘 = 용(잠룡). 실행: node build.mjs <출력 루트>   (puppeteer-core 필요: /workspace/projmap-dev/node_modules)
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire("/workspace/projmap-dev/");
const puppeteer = require("puppeteer-core");

const SPADE = "M0,-72 C22,-42 72,-12 72,30 C72,62 42,70 22,54 C26,72 32,86 46,96 L-46,96 C-32,86 -26,72 -22,54 C-42,70 -72,62 -72,30 C-72,-12 -22,-42 0,-72 Z";
const LEAF = "M0,-190 C46,-92 44,92 0,190 C-24,92 -24,-92 0,-190 Z";

// 공통 팔레트: 어두운 바탕(앱 색조를 살짝 머금음) + 앱마다 액센트 하나
const APPS = {
  hub:     { accent: ["#FFD27A", "#F2A93B"], base: ["#252a35", "#0e1116"], glow: "#F2A93B" },
  projmap: { accent: ["#B7ADFF", "#7B6CF6"], base: ["#25214a", "#0d0c23"], glow: "#7B6CF6" },
  measure: { accent: ["#8CEBFA", "#27C3DE"], base: ["#12323c", "#07151b"], glow: "#27C3DE" },
  brawl:   { accent: ["#FFD27A", "#E8403F"], base: ["#34121f", "#12060d"], glow: "#F0364B" },
  holdem:  { accent: ["#7CF0C0", "#1FBF86"], base: ["#0f3a2b", "#061610"], glow: "#1FBF86" },
};

const GLYPH = {
  hub: () => {
    const s = 132, g = 24, o = g / 2, r = 36;
    const cell = (x, y, fill, op = 1) => '<rect x="' + x + '" y="' + y + '" width="' + s + '" height="' + s + '" rx="' + r + '" fill="' + fill + '" opacity="' + op + '"/>';
    return cell(-o - s, -o - s, "url(#acc)") + cell(o, -o - s, "url(#ink)", .96) + cell(-o - s, o, "url(#ink)", .96) + cell(o, o, "url(#ink)", .96);
  },
  projmap: () => {
    const P = [[-132, -100], [118, -146], [152, 118], [-112, 150]];
    const d = "M" + P.map(p => p.join(",")).join(" L") + " Z";
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m = [mid(P[0], P[1]), mid(P[1], P[2]), mid(P[2], P[3]), mid(P[3], P[0])];
    const dots = P.map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="31" fill="url(#ink)"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="12" fill="url(#acc)"/>').join("");
    return '<path d="' + d + '" fill="url(#acc)" fill-opacity=".30"/>' +
      '<path d="M' + m[0].join(",") + " L" + m[2].join(",") + " M" + m[1].join(",") + " L" + m[3].join(",") + '" stroke="url(#ink)" stroke-opacity=".34" stroke-width="9" stroke-linecap="round" fill="none"/>' +
      '<path d="' + d + '" stroke="url(#ink)" stroke-width="18" stroke-linejoin="round" fill="none"/>' + dots;
  },
  measure: () => {
    let ticks = "";
    for (let i = 0; i <= 10; i++) {
      const x = -150 + i * 30, long = i % 5 === 0, mid = i % 5 !== 0 && i % 1 === 0;
      const len = long ? 50 : (i % 2 === 0 ? 34 : 24);
      ticks += '<rect x="' + (x - 5) + '" y="' + (60 - len) + '" width="10" height="' + len + '" rx="3" fill="#0c1b22" opacity="' + (long ? ".9" : ".55") + '"/>';
    }
    return '<g transform="rotate(-38)">' +
      '<rect x="-190" y="-62" width="380" height="124" rx="30" fill="url(#ink)"/>' + ticks +
      '<rect x="-190" y="-62" width="62" height="124" rx="30" fill="url(#acc)"/>' +
      '<rect x="-150" y="-62" width="22" height="124" fill="url(#acc)"/>' +
      '<rect x="-128" y="-62" width="5" height="124" fill="#0c1b22" opacity=".18"/>' +
      '</g>';
  },
  brawl: () => {
  const w = (d, sw) => '<path d="' + d + '" fill="none" stroke="url(#ink)" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round"/>';
  const segs =
    w("M-82,66 C-100,52 -104,34 -88,22", 9) +
    w("M-88,22 C-70,8 -44,14 -20,26", 14) +
    w("M-20,26 C14,44 60,50 76,20", 22) +
    w("M76,20 C92,-10 54,-26 14,-30", 28) +
    w("M14,-30 C-34,-34 -66,-50 -48,-76", 30) +
    w("M-48,-76 C-36,-92 -4,-88 20,-84", 30);
  // 등지느러미(갈기) 톱니
  const spikes = '<g fill="url(#ink)">' +
    '<path d="M-30,12 L-34,-6 L-14,10 Z" transform="rotate(10)"/>' +
    '<path d="M44,50 L56,68 L70,44 Z"/>' +
    '<path d="M92,-6 L112,-8 L100,12 Z"/>' +
    '<path d="M-10,-44 L-8,-62 L12,-48 Z" transform="translate(6,6)"/>' +
    '</g>';
  // 머리: 오른쪽을 보는 용머리 (뿔, 수염, 눈, 입)
  const head = '<g transform="translate(20,-84)">' +
    '<path d="M-10,-24 C14,-30 44,-26 66,-12 C74,-8 76,-2 70,2 L50,4 C58,10 54,16 44,14 L22,12 C8,22 -12,22 -18,6 C-24,-6 -22,-18 -10,-24 Z" fill="url(#ink)"/>' +
    '<path d="M-6,-24 C-14,-44 -30,-54 -48,-58 C-34,-46 -28,-36 -26,-22 Z" fill="url(#ink)"/>' +
    '<path d="M4,-28 C2,-50 -8,-62 -22,-72 C-12,-58 -10,-46 -12,-28 Z" fill="url(#ink)"/>' +
    '<path d="M62,6 C80,16 96,14 104,30" fill="none" stroke="url(#ink)" stroke-width="5" stroke-linecap="round"/>' +
    '<path d="M54,-6 C74,-22 94,-18 104,-30" fill="none" stroke="url(#ink)" stroke-width="5" stroke-linecap="round"/>' +
    '<circle cx="14" cy="-8" r="7.5" fill="#34121f"/><circle cx="16" cy="-10" r="2.6" fill="#FFD27A"/>' +
    '<path d="M30,2 C40,6 52,6 60,1" fill="none" stroke="#34121f" stroke-width="3" stroke-linecap="round" opacity=".7"/>' +
    '</g>';
  
  
  return '<circle cx="0" cy="-8" r="122" fill="url(#acc)"/>' +
    '<circle cx="0" cy="-8" r="122" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="3"/>' +
    '<g transform="translate(-6,14) scale(1.1)">' + segs + spikes + head + '</g>';
  },
  holdem: () => {
    const card = (rot, tx, fill, extra = "") => '<g transform="translate(' + tx + ',8) rotate(' + rot + ')"><rect x="-100" y="-140" width="200" height="280" rx="32" fill="' + fill + '"/>' + extra + '</g>';
    const sp = '<g transform="translate(0,6) scale(.92)"><path d="' + SPADE + '" fill="url(#accDeep)"/></g>' +
      '<g transform="translate(-58,-92) scale(.26)"><path d="' + SPADE + '" fill="url(#accDeep)"/></g>';
    return card(-15, -52, "url(#ink)", "").replace('fill="url(#ink)"', 'fill="url(#ink)" fill-opacity=".42"') +
      card(10, 38, "url(#ink)", sp);
  },
};

function svg(name, mode) {
  const a = APPS[name], full = mode !== "any", S = 512;
  const gscale = mode === "maskable" ? 0.82 : 1;
  const rx = full ? 0 : 114;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">' +
  '<defs>' +
  '<linearGradient id="base" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a.base[0] + '"/><stop offset="1" stop-color="' + a.base[1] + '"/></linearGradient>' +
  '<radialGradient id="light" cx=".22" cy=".12" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="bloom" cx=".5" cy=".52" r=".5"><stop offset="0" stop-color="' + a.glow + '" stop-opacity=".34"/><stop offset="1" stop-color="' + a.glow + '" stop-opacity="0"/></radialGradient>' +
  '<linearGradient id="ink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfd6e4"/></linearGradient>' +
  '<linearGradient id="acc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a.accent[0] + '"/><stop offset="1" stop-color="' + a.accent[1] + '"/></linearGradient>' +
  '<linearGradient id="accDeep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a.accent[1] + '"/><stop offset="1" stop-color="#0b5a40"/></linearGradient>' +
  '<linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".35" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>' +
  '<filter id="sh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#000" flood-opacity=".5"/></filter>' +
  '<clipPath id="clip"><rect width="512" height="512" rx="' + rx + '"/></clipPath>' +
  '</defs>' +
  '<g clip-path="url(#clip)"><rect width="512" height="512" fill="url(#base)"/><rect width="512" height="512" fill="url(#bloom)"/><rect width="512" height="512" fill="url(#light)"/>' +
  (full ? '' : '<rect x="2" y="2" width="508" height="508" rx="112" fill="none" stroke="url(#rim)" stroke-width="4"/>') +
  '</g>' +
  '<g transform="translate(256,256) scale(' + gscale + ')" filter="url(#sh)">' + GLYPH[name]() + '</g>' +
  '</svg>';
}

export async function build(outRoot, targets) {
  const srcDir = path.join(outRoot, "icons-src");
  fs.mkdirSync(srcDir, { recursive: true });
  const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", userDataDir: "/tmp/ico-" + Date.now(), args: ["--no-sandbox"] });
  const p = await b.newPage();
  async function png(markup, size, file) {
    await p.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
    await p.setContent('<html><body style="margin:0;background:transparent"><div style="width:' + size + 'px;height:' + size + 'px">' + markup.replace('width="512" height="512"', 'width="' + size + '" height="' + size + '"') + '</div></body></html>');
    await p.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  }
  for (const [name, dir, files] of targets) {
    const any = svg(name, "any"), mask = svg(name, "maskable"), full = svg(name, "full");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(srcDir, name + ".svg"), any);
    fs.writeFileSync(path.join(srcDir, name + "-maskable.svg"), mask);
    fs.writeFileSync(path.join(dir, "icon.svg"), any);
    for (const [f, kind, size] of files) await png(kind === "any" ? any : kind === "maskable" ? mask : full, size, path.join(dir, f));
  }
  await b.close();
}

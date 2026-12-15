// 잠룡전설 아이콘만 다시 만들 때: node build-brawl.mjs
import { build } from "./lib.mjs";
const std = [["icon-192.png","any",192],["icon-512.png","any",512],["icon-maskable-512.png","maskable",512],["apple-touch-icon.png","full",180],["favicon-32.png","any",32]];
const H = "/workspace/hun-tools";
await build(H, [["brawl", H + "/brawl/icons", std]]);

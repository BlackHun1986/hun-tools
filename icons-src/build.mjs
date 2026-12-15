// 사용법: node build.mjs   (hun-tools 4개 앱 + 친구 홀덤 저장소 아이콘을 모두 다시 만들어요)
import { build } from "./lib.mjs";
const std = [["icon-192.png","any",192],["icon-512.png","any",512],["icon-maskable-512.png","maskable",512],["apple-touch-icon.png","full",180],["favicon-32.png","any",32]];
const H = "/workspace/hun-tools";
await build(H, [["hub", H + "/icons", std], ["projmap", H + "/projmap/icons", std], ["measure", H + "/measure/icons", std], ["brawl", H + "/brawl/icons", std]]);
await build("/workspace/holdem", [["holdem", "/workspace/holdem/icons", std]]);

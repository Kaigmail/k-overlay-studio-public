/**
 * 专业风停稳构图表:每张卡默认版式的托底形状和落位。雷同问题在这里管,不进卡内容约定。
 * 只对默认版式、默认托底(压暗)生效;别的版式、雾面、底板、用户拖动都走原来的路,拖动的偏移叠在这上面。
 *
 * 托底形状(都是百分比,都只托一小块):
 *   none 不压暗,字靠阴影站住 | spot 椭圆(中心 x y,半径 rx ry) | corner 角部聚光(角,半径 rx ry)
 *   edge 贴边窄条(边,宽度) | strip 一条横带(上 y0,下 y1)
 * k 是浓度,默认 1。落位:dx dy 平移 px,s 缩放,以画面左上角为原点。
 * 新增或调整后跑 npm run check:pro-same,同一托底、同一构图各不超过 6 张。
 */
export type ProWashShape =
  | { kind: "none" }
  | { kind: "spot"; x: number; y: number; rx: number; ry: number; k?: number }
  | { kind: "corner"; at: "tl" | "tr" | "bl" | "br"; rx: number; ry: number; k?: number }
  | { kind: "edge"; at: "l" | "r" | "t" | "b"; size: number; k?: number }
  | { kind: "strip"; y0: number; y1: number; k?: number };
export interface ProPose { wash: ProWashShape; dx?: number; dy?: number; s?: number }

const none: ProWashShape = { kind: "none" };
const spot = (x: number, y: number, rx: number, ry: number, k?: number): ProWashShape => ({ kind: "spot", x, y, rx, ry, k });
const corner = (at: "tl" | "tr" | "bl" | "br", rx: number, ry: number, k?: number): ProWashShape => ({ kind: "corner", at, rx, ry, k });
const edge = (at: "l" | "r" | "t" | "b", size: number, k?: number): ProWashShape => ({ kind: "edge", at, size, k });
const strip = (y0: number, y1: number, k?: number): ProWashShape => ({ kind: "strip", y0, y1, k });

export const PRO_STAGE: Record<string, { h?: ProPose; v?: ProPose }> = {
  // 贴边窄条
  "pro-ledger": { h: { wash: edge("r", 38) }, v: { wash: edge("t", 36), s: 0.82, dx: 20, dy: -30 } },
  "pro-check": { h: { wash: edge("r", 36, 0.9) }, v: { wash: corner("tl", 96, 50) } },
  "pro-range": { h: { wash: edge("l", 36) }, v: { wash: corner("tl", 66, 52) } },
  "pro-block": { h: { wash: edge("l", 30) }, v: { wash: spot(34, 28, 62, 28) } },
  "pro-steps": { h: { wash: edge("l", 26, 0.9) }, v: { wash: corner("tl", 66, 40), dy: 170 } },
  "pro-quote": { h: { wash: spot(82, 50, 20, 56) }, v: { wash: corner("tr", 80, 50), dx: 110 } },
  // 角部聚光
  "pro-toc": { h: { wash: corner("tl", 42, 74), dy: -210 }, v: { wash: corner("tl", 92, 44), s: 0.8, dx: 40 } },
  "pro-risk": { h: { wash: spot(15, 36, 31, 56), dy: -170 }, v: { wash: corner("tl", 84, 40) } },
  "pro-points": { h: { wash: corner("tr", 34, 118) }, v: { wash: corner("tr", 62, 54) } },
  "pro-table": { h: { wash: corner("tr", 42, 90), dy: -180 }, v: { wash: spot(50, 25, 66, 24), s: 0.9, dx: 50, dy: -60 } },
  "pro-rank": { h: { wash: corner("br", 54, 96) }, v: { wash: corner("tr", 100, 42) } },
  "pro-figure": { h: { wash: corner("br", 44, 58) }, v: { wash: strip(7, 35), dy: -120 } },
  "pro-bars": { h: { wash: corner("br", 46, 80) }, v: { wash: strip(14, 50), dy: -40 } },
  "pro-element": { h: { wash: corner("bl", 44, 110) }, v: { wash: strip(7, 47) } },
  "pro-underline": { h: { wash: corner("bl", 68, 46) }, v: { wash: spot(50, 18, 62, 14), dy: 40 } },
  "pro-shelf": { h: { wash: corner("bl", 90, 56, 0.9) }, v: { wash: edge("t", 40) } },
  "pro-listing": { h: { wash: corner("br", 110, 52, 0.95) }, v: { wash: edge("t", 37) } },
  // 只托一小块
  "pro-flow": { h: { wash: spot(16, 50, 25, 42) }, v: { wash: spot(50, 24, 48, 24) } },
  "pro-verdict": { h: { wash: spot(83, 76, 29, 46), dy: 290 }, v: { wash: strip(10, 39), dy: -60 } },
  "pro-dimension": { h: { wash: spot(16, 50, 26, 60) }, v: { wash: spot(46, 26, 54, 26) } },
  "pro-article": { h: { wash: spot(17, 50, 28, 56) }, v: { wash: edge("t", 44), s: 0.9, dx: 20 } },
  "pro-evidence": { h: { wash: spot(84, 52, 24, 58) }, v: { wash: edge("t", 42) } },
  "pro-exhibit": { h: { wash: spot(15, 58, 26, 42) }, v: { wash: corner("tl", 110, 50), dx: 40 } },
  "pro-redline": { h: { wash: spot(84, 36, 29, 46), dy: -150 }, v: { wash: spot(40, 30, 62, 18), dy: 150 } },
  "pro-invite": { h: { wash: spot(50, 88, 36, 20) }, v: { wash: spot(58, 22, 44, 20), dx: 120, dy: -220 } },
  "pro-contact": { h: { wash: spot(84, 78, 24, 38), dy: 300 }, v: { wash: spot(66, 32, 50, 20), dy: 190 } },
  "pro-share": { h: { wash: spot(84, 50, 24, 58) }, v: { wash: spot(44, 26, 54, 25) } },
  // 字直接站在画面上
  "pro-keyword": { h: { wash: spot(50, 80, 30, 20, 0.85) }, v: { wash: none, dy: 260 } },
  "pro-flank": { h: { wash: none }, v: { wash: none } },
  "pro-wipe": { h: { wash: none }, v: { wash: none } },
  "pro-screen": { h: { wash: corner("bl", 48, 50) }, v: { wash: spot(30, 33, 56, 12) } },
  // 横带
  "pro-line": { h: { wash: edge("b", 36) }, v: { wash: strip(6, 48) } },
  "pro-timeline": { h: { wash: edge("b", 30) }, v: { wash: edge("t", 35) } },
  "pro-compare": { v: { wash: edge("t", 33) } },
  "pro-tree": { v: { wash: strip(6, 31) } },
  "pro-term": { v: { wash: spot(40, 19, 62, 20) } },
  "pro-footnote": { v: { wash: strip(7, 40) } },
  "pro-credential": { v: { wash: spot(28, 33, 42, 22) } },
  "pro-deadline": { v: { wash: strip(5, 48) } },
};

/** 把形状写成 CSS。level 是进退场的淡入淡出(0-1),fill 是配色的压暗色 */
export function proWashCss(w: ProWashShape, fill: string, level: number) {
  const k = ("k" in w ? w.k ?? 1 : 1) * level;
  const c = (a: number) => `rgba(${fill},${(a * k).toFixed(2)})`;
  switch (w.kind) {
    case "none": return "none";
    case "spot": return `radial-gradient(ellipse ${w.rx}% ${w.ry}% at ${w.x}% ${w.y}%,${c(0.9)} 0%,${c(0.84)} 44%,${c(0.5)} 70%,${c(0.14)} 89%,${c(0)} 100%)`;
    case "corner": {
      const at = { tl: "0% 0%", tr: "100% 0%", bl: "0% 100%", br: "100% 100%" }[w.at];
      return `radial-gradient(ellipse ${w.rx}% ${w.ry}% at ${at},${c(0.92)} 0%,${c(0.84)} 48%,${c(0.5)} 72%,${c(0.14)} 89%,${c(0)} 100%)`;
    }
    case "edge": {
      const dir = { l: 90, r: 270, t: 180, b: 0 }[w.at];
      return `linear-gradient(${dir}deg,${c(0.92)} 0%,${c(0.84)} ${(w.size * 0.58).toFixed(1)}%,${c(0.4)} ${(w.size * 0.8).toFixed(1)}%,${c(0)} ${w.size}%)`;
    }
    case "strip": {
      const d = (w.y1 - w.y0) / 100;
      const at = (p: number) => (w.y0 + d * p).toFixed(1);
      return `linear-gradient(180deg,${c(0)} ${at(0)}%,${c(0.36)} ${at(10)}%,${c(0.84)} ${at(26)}%,${c(0.88)} ${at(50)}%,${c(0.84)} ${at(74)}%,${c(0.36)} ${at(90)}%,${c(0)} ${at(100)}%)`;
    }
  }
}

/** 从卡算好的托底里读出当前淡入程度:各种托底最强的一档都约 0.9 × a */
export function proWashLevel(css: string) {
  let max = 0;
  for (const m of css.matchAll(/rgba\([^)]*,\s*([\d.]+)\)/g)) max = Math.max(max, Number(m[1]));
  return Math.min(1, max / 0.84);
}

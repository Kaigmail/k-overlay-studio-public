import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { CREW_RECIPES, resolveCrew, type CrewCardLook, type CrewMaterial, type CrewTheme } from "../../crewTheme";
import { getDocStyleKit } from "../../../overlay/docStyleKits";
import { useStageSize } from "../../../stage";
import { useCardElapsed, usePlateSpeed } from "../useTimelineTime";
import { MediaImg } from "../MediaImg";
import { commonValues, compareCardNumbers, listNumberRows, parseCardNumber, splitLabelNumber, type CardNumber } from "../../cardNumber";
import type { Move } from "../../stageAvoid";

/** 综艺风「节目组」公共件。样式在 zongyi/style.css。全部按时间 t 算,预览和导出同一帧一致 */

export const cl = (v: number) => Math.max(0, Math.min(1, v));
export const prog = (t: number, a: number, b: number) => cl((t - a) / (b - a));
export const eOut = (x: number) => 1 - Math.pow(1 - x, 4);
export const eIn = (x: number) => x * x * x;
export const eInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const eBack = (x: number) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const f2 = (v: number) => v.toFixed(2);
/** 撞击后的衰减摆动:τ 是撞击后的秒数,没撞之前是 0 */
export const ring = (tau: number, freq = 24, decay = 10) => (tau > 0 ? Math.exp(-tau * decay) * Math.cos(tau * freq) : 0);

/** 字号百分比换算:base 是这张卡原来的默认像素,pct 是面板的 titleSize / itemSize(100 = 原样)。没填、0 或非数字按 100 */
export const sizeOf = (base: number, pct: unknown) => {
  const n = Number(pct);
  return base * (n > 0 ? n / 100 : 1);
};
/** 面板上的字号滑杆(百分比,100 = 这张卡原来的默认大小) */
export const sizeControl = (key: "titleSize" | "itemSize", label: string) =>
  ({ key, label, type: "range" as const, min: 40, max: 250, step: 1, unit: "%" });

export const INK = "#111014";
const CREW_FONTS = ["思源黑体", "优设标题黑", "庞门正道标题体", "站酷酷黑体", "站酷高端黑"];
export type ZyPalette = "acid" | "candy" | "mono" | "neon" | "paper" | "soda" | "pop" | "earth";
/** 每套配色:若干 [块色, 字色],line 是面条线的颜色,panel 是大色面 */
export const PALETTES: Record<ZyPalette, { line: string; panel: string; panelInk: string; tiles: string[][] }> = {
  acid: {
    line: "#d4ff3a", panel: "#5a2dff", panelInk: "#ffffff",
    tiles: [["#d4ff3a", INK], ["#5a2dff", "#ffffff"], ["#ff5233", INK], ["#ffb3e1", INK], [INK, "#d4ff3a"]],
  },
  candy: {
    line: "#ffe66b", panel: "#ff9e7a", panelInk: INK,
    tiles: [["#ffe66b", INK], ["#7bd7ff", INK], ["#ff9e7a", INK], ["#8ef0b8", INK], ["#c9a8ff", INK]],
  },
  mono: {
    line: "#ff3b1f", panel: INK, panelInk: "#ffffff",
    tiles: [["#ffffff", INK], [INK, "#ffffff"], ["#ff3b1f", "#ffffff"], ["#ffffff", INK], [INK, "#ff3b1f"]],
  },
  neon: {
    line: "#19e6ff", panel: "#14102c", panelInk: "#39ff88",
    tiles: [["#14102c", "#39ff88"], ["#ff2fd2", "#14102c"], ["#14102c", "#19e6ff"], ["#f6ff3a", "#14102c"], ["#14102c", "#ff2fd2"]],
  },
  paper: {
    line: "#c8321f", panel: "#efe6cf", panelInk: "#1d1a14",
    tiles: [["#efe6cf", "#1d1a14"], ["#1d1a14", "#efe6cf"], ["#c8321f", "#efe6cf"], ["#efe6cf", "#c8321f"], ["#d9c9a0", "#1d1a14"]],
  },
  soda: {
    line: "#ff7ac6", panel: "#22c8e8", panelInk: "#ffffff",
    tiles: [["#22c8e8", "#ffffff"], ["#ff7ac6", "#ffffff"], ["#ffc94d", "#7a3b00"], ["#7ae582", "#0c5a2b"], ["#a78bff", "#ffffff"]],
  },
  pop: {
    line: "#ffffff", panel: "#e6242b", panelInk: "#ffffff",
    tiles: [["#e6242b", "#ffffff"], ["#ffd400", INK], ["#1450f5", "#ffffff"], ["#00a651", "#ffffff"], ["#ff7a00", INK]],
  },
  earth: {
    line: "#e0a526", panel: "#2f5d5a", panelInk: "#f4ead5",
    tiles: [["#e0a526", "#2c2115"], ["#b5502f", "#f4ead5"], ["#2f5d5a", "#f4ead5"], ["#f4ead5", "#2c2115"], ["#7b6a3e", "#f4ead5"]],
  },
};

/**
 * 每张卡都带的外观参数,让不同人用出来不雷同。卡的 params 接口 extends ZyLookParams。
 * "auto"、负数、0 都表示跟随整片配方(doc.styleKits.zy);单张改了就只盖这一张。
 */
export interface ZyLookParams {
  recipe: string;
  palette: string;
  colorA: string;
  colorB: string;
  colorC: string;
  shapeSet: string;
  tilt: number;
  material: string;
  font: string;
  seed: number;
  cardSize: number;
  cardDX: number;
  cardDY: number;
}
export const LOOK_DEFAULTS: ZyLookParams = {
  recipe: "auto", palette: "auto", colorA: "#00d1b2", colorB: "#ff4d8d", colorC: "#ffd23f",
  shapeSet: "auto", tilt: -0.1, material: "auto", font: "auto", seed: 0, cardSize: 100, cardDX: 0, cardDY: 0,
};
const AUTO = { label: "跟随整套", value: "auto" };
/** 整屏卡用这份:没有整张缩放和整张平移 */
export const LOOK_CONTROLS_FIXED = [
  {
    key: "recipe", label: "风格配方(只改这张)", type: "select" as const,
    options: [
      AUTO,
      ...CREW_RECIPES.map((r) => ({ label: r.label, value: r.id })),
    ],
  },
  {
    key: "palette", label: "配色", type: "select" as const,
    options: [
      AUTO,
      { label: "酸性撞色", value: "acid" }, { label: "奶油糖果", value: "candy" }, { label: "黑白加一红", value: "mono" },
      { label: "夜店霓虹", value: "neon" }, { label: "旧报纸", value: "paper" }, { label: "果冻汽水", value: "soda" },
      { label: "白边贴纸", value: "pop" }, { label: "大地复古", value: "earth" },
      { label: "自定义三色(用下面三个颜色)", value: "custom" },
    ],
  },
  { key: "colorA", label: "自定义色 1", type: "color" as const },
  { key: "colorB", label: "自定义色 2", type: "color" as const },
  { key: "colorC", label: "自定义色 3", type: "color" as const },
  {
    key: "shapeSet", label: "块的形状", type: "select" as const,
    options: [
      AUTO,
      { label: "混搭", value: "mixed" }, { label: "全圆角方", value: "squircle" }, { label: "全圆", value: "circle" },
      { label: "全花瓣", value: "flower" }, { label: "全拱门", value: "arch" }, { label: "全爆炸星", value: "burst" },
    ],
  },
  {
    key: "material", label: "材质", type: "select" as const,
    options: [
      AUTO,
      { label: "扁平", value: "flat" }, { label: "白边贴纸", value: "sticker" }, { label: "黑边硬影", value: "outline" },
      { label: "网点", value: "halftone" }, { label: "果冻高光", value: "gloss" },
    ],
  },
  {
    key: "font", label: "字体", type: "select" as const,
    options: [AUTO, { label: "编辑台全局字体", value: "global" }, ...CREW_FONTS.map((f) => ({ label: f, value: f }))],
  },
  { key: "tilt", label: "歪斜程度(拉到最左 = 跟随整套,0 = 站齐)", type: "range" as const, min: -0.1, max: 2.5, step: 0.1, unit: "" },
  { key: "seed", label: "手工随机码(换个数字细节就变,0 = 跟随整套)", type: "range" as const, min: 0, max: 999, step: 1, unit: "" },
];
export const LOOK_CONTROLS = [
  ...LOOK_CONTROLS_FIXED,
  { key: "cardSize", label: "整张大小", type: "range" as const, min: 40, max: 200, step: 1, unit: "%" },
  { key: "cardDX", label: "整张 · 横移", type: "range" as const, min: -1600, max: 1600, step: 1, unit: "px" },
  { key: "cardDY", label: "整张 · 纵移", type: "range" as const, min: -1600, max: 1600, step: 1, unit: "px" },
];
/** 背景色上该配黑字还是白字 */
const inkOn = (hex: string) => {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.58 ? INK : "#ffffff";
};
/** 随机码派生的伪随机,取值 0~1。同样的 seed 和编号永远得到同样的数 */
export const prand = (seed: number, i: number, salt = 0) => {
  const x = Math.sin((seed + 1) * 127.1 + i * 311.7 + salt * 74.7) * 43758.5453;
  return x - Math.floor(x);
};
/** 把整套设置和这张卡的设置合起来,解析成卡真正要用的东西 */
export function lookFrom(theme: CrewTheme, params: { cardSize?: number; cardDX?: number; cardDY?: number; __move?: Move } = {}) {
  const custom = [theme.colorA, theme.colorB, theme.colorC];
  const base = theme.palette === "custom"
    ? {
        line: custom[0], panel: custom[1], panelInk: inkOn(custom[1]),
        tiles: [...custom, INK].map((c) => [c, c === INK ? custom[0] : inkOn(c)]),
      }
    : PALETTES[theme.palette as ZyPalette] ?? PALETTES.acid;
  const seed = theme.seed;
  const set = theme.shapeSet;
  // 随机码:颜色和形状的顺序都重新洗一遍,不只是平移
  const order = (n: number, salt: number) => {
    const idx = Array.from({ length: n }, (_, i) => i);
    if (seed) for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(prand(seed, i, salt) * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    return idx;
  };
  const shapeOrder = order(SHAPE_CYCLE.length, 11);
  const tileOrder = order(base.tiles.length, 13);
  return {
    ...base,
    seed,
    material: theme.material as CrewMaterial,
    font: theme.font,
    shape: (i: number) => (set !== "mixed" && SHAPES[set as keyof typeof SHAPES]) || SHAPE_CYCLE[shapeOrder[i % SHAPE_CYCLE.length]],
    tile: (i: number) => base.tiles[tileOrder[i % base.tiles.length]],
    /** 和 bg 不同色的第 i 个块:放在色面上的块用它,才不会和底色融成一片 */
    tileNot: (bg: string, i: number) => {
      const others = tileOrder.map((k) => base.tiles[k]).filter((c) => c[0].toLowerCase() !== bg.toLowerCase());
      return (others.length ? others : base.tiles)[i % (others.length || base.tiles.length)];
    },
    tilt: theme.tilt,
    /** 随机码带来的小变化,取值 -1~1。seed = 0 时恒为 0,卡的细节(位置、角度、波动)都可以乘它 */
    jit: (i: number, salt = 0) => (seed ? prand(seed, i, salt + 2) * 2 - 1 : 0),
    size: (Number(params.cardSize) || 100) / 100,
    dx: Number(params.cardDX) || 0,
    dy: Number(params.cardDY) || 0,
    /** 同屏让位这一刻要整张卡挪多少(withStyleDoc 算好,时间平滑过) */
    move: params.__move,
  };
}
/** 卡里用这个:读整片配方(doc.styleKits.zy),再按单张的选择覆盖 */
export function useLook(params: CrewCardLook & { cardSize?: number; cardDX?: number; cardDY?: number; __move?: Move }) {
  return lookFrom(resolveCrew(getDocStyleKit("zy"), params), params);
}
export type ZyLook = ReturnType<typeof lookFrom>;

/** 极坐标画一个闭合形状,半径 r(θ) 取 0~1,落在 100×100 的画布里 */
export const polar = (r: (a: number) => number) => {
  const pts = Array.from({ length: 96 }, (_, i) => {
    const a = (i / 96) * Math.PI * 2;
    return `${f2(50 + 50 * r(a) * Math.cos(a))} ${f2(50 + 50 * r(a) * Math.sin(a))}`;
  });
  return `M${pts.join("L")}Z`;
};
export const superEllipse = (n: number) => (a: number) =>
  Math.pow(Math.pow(Math.abs(Math.cos(a)), n) + Math.pow(Math.abs(Math.sin(a)), n), -1 / n);
/** 几种外形,都在 100×100 里。按顺序轮着用,相邻的字不会同形 */
export const SHAPES = {
  squircle: polar(superEllipse(4)),
  flower: polar((a) => 0.9 + 0.1 * Math.cos(a * 6)),
  arch: "M4 52A46 46 0 0 1 96 52V90Q96 96 90 96H10Q4 96 4 90Z",
  circle: polar(() => 0.98),
  burst: polar((a) => 0.92 + 0.08 * Math.cos(a * 10)),
};
export const SHAPE_CYCLE = [SHAPES.squircle, SHAPES.flower, SHAPES.arch, SHAPES.circle, SHAPES.burst];

/** 拆成一块块:英文单词不拆,句末标点跟着上一个字,不落到行首 */
export const tokens = (s: string) => s.match(/(?:[A-Za-z0-9]+|\S)[，。！？、：；,.!?:;）)」”]*|\s/gu) ?? [];
export const unitsOf = (w: string) => (/^[A-Za-z0-9]/.test(w) ? Math.max(1, w.length * 0.56) : Array.from(w).length);
const CH_W = 1.19;
/** 一段字占几个字宽(空格算 0.3)。算色面上的纯文字多宽就用它,乘字号就是像素 */
export const textUnits = (t: string | string[]) =>
  (typeof t === "string" ? tokens(t) : t).reduce((n, w) => n + (w.trim() ? unitsOf(w) : 0.3), 0);
/**
 * 人脸安全区:口播人通常在的位置,叠加卡默认别进这块。用户拖开了就不管了。
 * side.left / side.right 是人两侧能放东西的横向范围,band 是头顶和胸口以下的纵向范围。
 */
export function safeZone(stage: { w: number; h: number }) {
  const vertical = stage.h > stage.w;
  const m = vertical ? 60 : 64;
  const face = vertical
    ? { x0: 150, x1: stage.w - 150, y0: 320, y1: 1050 }
    : { x0: 660, x1: 1260, y0: 0, y1: 700 };
  return {
    vertical,
    face,
    side: { left: { x0: m, x1: face.x0 - 20 }, right: { x0: face.x1 + 20, x1: stage.w - m } },
    band: { top: { y0: vertical ? 120 : 40, y1: face.y0 - 20 }, bottom: { y0: face.y1 + 20, y1: stage.h - (vertical ? 260 : 40) } },
  };
}

/**
 * 太长先换行、再缩字。放得下就不动字号;手动 | 换行时按最长的一行算。
 * 两行也放不下时继续加行,字号不低于 minFs(默认 44),内容一个字都不丢。
 * 用的地方要按 lines.length 算高度,别假设最多两行。
 */
export function layoutText(text: string, size: number, maxW: number, minFs = 44) {
  const count = (ws: string[]) => ws.reduce((n, w) => n + unitsOf(w), 0);
  /** 把一串词尽量均匀地切成 L 行 */
  const split = (ws: string[], L: number) => {
    const total = count(ws);
    const out: string[][] = [];
    let cur: string[] = [], acc = 0, done = 0;
    for (const w of ws) {
      const left = L - out.length;
      if (cur.length && left > 1 && acc + unitsOf(w) / 2 > (total - done) / left) { out.push(cur); done += acc; cur = []; acc = 0; }
      cur.push(w); acc += unitsOf(w);
    }
    if (cur.length) out.push(cur);
    return out;
  };
  const room = maxW / CH_W;
  const manual = text.split("|").map((s) => s.trim()).filter(Boolean);
  const settle = (lines: string[][]) => ({ lines, fs: Math.max(minFs, Math.min(size, Math.floor(maxW / (Math.max(...lines.map(count)) * CH_W)))) });
  if (manual.length > 1) {
    const raw = manual.map(tokens);
    const fit = Math.floor(maxW / (Math.max(...raw.map(count)) * CH_W));
    if (fit >= minFs) return { lines: raw, fs: Math.min(size, fit) };
    // 手动的行太长:把长的行再切开,不让它出画
    return settle(raw.flatMap((ws) => split(ws, Math.max(1, Math.ceil((count(ws) * minFs) / room)))));
  }
  const ws = tokens(manual[0] ?? "");
  const total = count(ws);
  const twoLine = Math.floor((maxW * 2) / (total * CH_W));
  if (twoLine < minFs) return settle(split(ws, Math.ceil((total * minFs) / room)));
  const fs = Math.min(size, twoLine);
  if (total * fs * CH_W <= maxW) return { lines: [ws], fs };
  let acc = 0;
  const first: string[] = [];
  let i = 0;
  for (; i < ws.length && acc + unitsOf(ws[i]) / 2 < total / 2; i++) {
    first.push(ws[i]);
    acc += unitsOf(ws[i]);
  }
  return { lines: [first, ws.slice(i)], fs };
}

/** 高度也有限时用:放不下就继续缩字、加行,直到不超过 maxH(到 minFs 为止) */
export function layoutIn(text: string, size: number, maxW: number, maxH: number, lineH = 1.22, minFs = 26) {
  let l = layoutText(text, size, maxW);
  for (let f = Math.min(size, l.fs); l.lines.length * l.fs * lineH > maxH && f > minFs; ) {
    f = Math.max(minFs, f * 0.92);
    l = layoutText(text, f, maxW, f);
  }
  return l;
}

/**
 * 标题、结论太长、原来的位置放不下时的两个固定位置:竖版在头顶那条带里上下排,
 * 横版在人两侧的上方(side 指定时都放那一侧)。都折行、都不进脸。
 * 没超过 limit 时返回空对象,卡保持原来的位置。always = 不管多长都放这里。
 */
export function headSlots(stage: { w: number; h: number }, a: string, b: string, sizeA: number, sizeB: number, opts: { limit?: number; side?: "left" | "right"; always?: boolean } = {}) {
  const limit = opts.limit ?? 600;
  if (!opts.always && textUnits(a) * sizeA <= limit && textUnits(b) * sizeB <= limit) return { a: {} as CSSProperties, b: {} as CSSProperties };
  const vertical = stage.h > stage.w;
  const w = vertical ? stage.w - 120 : 576;
  // 竖版头顶那条带只有两百来像素高,尽量一条一行
  const fit = (s: string, f: number) => Math.max(30, Math.min(f, s ? ((vertical ? 0.96 : 1.7) * w) / textUnits(s) : f));
  const fa = fit(a, sizeA), fb = fit(b, sizeB);
  const hOf = (s: string, f: number) => (s ? Math.ceil((textUnits(s) * f) / (w - f)) * f * 1.2 + f * 0.56 : 0);
  const base = (f: number): CSSProperties => ({ ...wrapStyle(w), height: "auto", fontSize: f, translate: "0 0", marginLeft: 0, marginTop: 0, zIndex: 8 });
  const place = (side: "left" | "right", top: number): CSSProperties => (side === "left" ? { left: vertical ? 60 : 64, right: "auto", top, bottom: "auto" } : { left: "auto", right: vertical ? 60 : 64, top, bottom: "auto" });
  if (vertical || opts.side) {
    const side = opts.side ?? "left";
    const top = vertical ? 96 : 36;
    return { a: { ...base(fa), ...place(side, top) }, b: { ...base(fb), ...place(side, top + hOf(a, fa) + 8) } };
  }
  return { a: { ...base(fa), ...place("left", 36) }, b: { ...base(fb), ...place("right", 36) } };
}

/** 文字块的横向位置夹在画面里:宽 w 的块以 cx 为中心,离边至少 m */
export const clampCx = (cx: number, w: number, stageW: number, m = 40) =>
  w >= stageW - m * 2 ? stageW / 2 : Math.max(m + w / 2, Math.min(stageW - m - w / 2, cx));

/**
 * 小字条(标题、note、标签)能折行的样式:最宽 maxW,太长就折成两三行,不出画。
 * 配 .zy-crew / .zy-pill 用,盖掉它们的 nowrap。
 */
export const wrapStyle = (maxW: number): CSSProperties => ({
  whiteSpace: "normal", width: "max-content", maxWidth: maxW, textAlign: "center", textWrap: "balance", borderRadius: "0.6em",
} as CSSProperties);

/** 约定的 line1、line2 拼成一段,交给 layoutText(两行时手动换行) */
export const joinLines = (...ls: (string | undefined)[]) => ls.map((l) => (l ?? "").trim()).filter(Boolean).join("|");
/** 一排字块里,哪几块落在要强调的词上。emph 不在句子里时全是 false */
export function emphMask(words: string[], emph: string | undefined) {
  const e = (emph ?? "").trim();
  const joined = words.join("");
  const at = e ? joined.indexOf(e) : -1;
  let pos = 0;
  return words.map((w) => {
    const hit = at >= 0 && pos < at + e.length && pos + w.length > at;
    pos += w.length;
    return hit;
  });
}

/** 卡长(秒):单卡预览没有卡长时为 Infinity。要在开时钟之前先算卡点的卡(字幕)用 */
export const cardLen = (params: { __start?: number; __end?: number }) =>
  typeof params.__end === "number" ? Math.max(0, params.__end - (params.__start ?? 0)) : Infinity;

/** 卡点秒数(相对卡开始):times 的每一格、名字是 atN / xxxAt 的秒数参数,再加卡自己给的(字幕的逐字时刻) */
function cueAnchors(params: object, extra: number[]) {
  const out = [0, ...extra];
  for (const [k, v] of Object.entries(params)) {
    if (k === "times") String(v ?? "").split("|").forEach((x) => out.push(parseFloat(x)));
    else if (/^at\d+$|[a-z]At$/.test(k)) out.push(Number(v));
  }
  return [...new Set(out.filter((x) => Number.isFinite(x) && x >= 0))].sort((a, b) => a - b);
}

/** 退场前这一段不跟倍速:卡长到点必须演完退场,慢放也不能被切在半路 */
const SPEED_TAIL = 0.8;
let clockSpeed = { s: 1, anchors: [0], tail: Infinity };

/**
 * 「动画速度」:卡点秒数不动,只改卡点之后动作的快慢。
 * 每到一个卡点就从卡点重新起算、按倍速走;快放时走到下一个卡点前停住等它,慢放时到下一个卡点直接接上。
 */
const speedTime = (t: number) => {
  const { s, anchors, tail } = clockSpeed;
  if (s === 1 || t >= tail) return t;
  let i = 0;
  while (i + 1 < anchors.length && anchors[i + 1] <= t) i++;
  const a = anchors[i], next = anchors[i + 1] ?? Infinity;
  return Math.min(a + (t - a) * s, next - 0.001);
};
/** speedTime 反过来:卡里算的时刻 → 真实秒,写落点用 */
export const realTime = (x: number) => {
  const { s, anchors, tail } = clockSpeed;
  if (s === 1 || x >= tail) return x;
  let i = 0;
  while (i + 1 < anchors.length && anchors[i + 1] <= x) i++;
  const a = anchors[i], next = anchors[i + 1] ?? Infinity;
  return Math.min(a + (x - a) / s, next);
};

/**
 * 卡片时钟:t 是进场秒数(已按「动画速度」换算),D 是卡长(单卡预览没有卡长时为 Infinity),leave(dur) 是退场线性进度。
 * rt 是没换算的真实秒:运镜卡的口播窗几何(def.pipAt 拿的是真实秒)和贴着窗的东西用它,预览和导出才对得上。
 * cues:卡自己的卡点(times / xxxAt 之外的),比如字幕每个字被念到的秒
 */
export function useZyClock(params: { __t?: number; __start?: number; __end?: number }, playToken: number, cues: number[] = []) {
  const raw = useCardElapsed(params, playToken);
  const s = usePlateSpeed();
  const D = cardLen(params);
  const tail = Number.isFinite(D) ? Math.max(0, D - SPEED_TAIL) : Infinity;
  // tail 也算一个卡点:快放的动作停在它前面等,过了它按原速走到退场
  const anchors = cueAnchors(params, cues).filter((x) => x < tail);
  clockSpeed = { s, anchors: Number.isFinite(tail) ? [...anchors, tail] : anchors, tail };
  const rt = Math.min(raw, D);
  const t = speedTime(rt);
  // 退场提前一帧半走完:导出的最后一帧在 D 之前,要是这时才走到头,最后一帧还留着东西,下一帧才跳掉
  const exitEnd = D - 0.05;
  return { t, rt, D, leave: (dur: number) => (Number.isFinite(D) ? prog(rt, exitEnd - dur, exitEnd) : 0) };
}

/** 铺满画面的透明卡根。fixed = 整屏卡,不吃整张缩放和平移 */
/** lands 是卡里算的时刻(跟了动画速度),写进 data-land 前换回真实秒;rawLands = 传进来的已经是真实秒(运镜卡的几何落点) */
export function ZyStage({ look, lands, rawLands, children, style, fixed, bind }: { look: ZyLook; lands?: string; rawLands?: boolean; children: ReactNode; style?: CSSProperties; fixed?: boolean; bind?: Record<string, unknown> }) {
  const stage = useStageSize();
  const moved = !fixed && (look.size !== 1 || look.dx !== 0 || look.dy !== 0);
  const mv = fixed ? undefined : look.move;
  // 让位在最外层,原点放左上才和 stageAvoid 算的一致;里面的卡片大小仍绕舞台中心
  const avoid = mv
    ? {
        transformOrigin: "0 0",
        transform: `translate(${f2(mv.dx)}px,${f2(mv.dy)}px) scale(${mv.k.toFixed(4)}) translate(${look.dx + (stage.w / 2)}px,${look.dy + (stage.h / 2)}px) scale(${look.size}) translate(${-stage.w / 2}px,${-stage.h / 2}px)`,
      }
    : undefined;
  return (
    <div
      className="hud zy"
      {...bind}
      data-land={rawLands ? lands : lands?.split(",").map((x) => f2(realTime(parseFloat(x)))).join(",")}
      data-mat={look.material === "flat" ? undefined : look.material}
      style={{
        width: stage.w,
        height: stage.h,
        ["--zy-line" as string]: look.line,
        ...(look.font ? { ["--zy-font" as string]: `"${look.font}"` } : {}),
        ...(moved ? { transform: `translate(${look.dx}px,${look.dy}px) scale(${look.size})` } : {}),
        ...avoid,
        ...style,
      }}
    >
      {(look.material === "gloss" || look.material === "halftone") && (
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
          <defs>
            <linearGradient id="zy-mat-gloss" x1="0.2" y1="0" x2="0.5" y2="0.7">
              <stop offset="0" stopColor="#fff" stopOpacity="0.62" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <pattern id="zy-mat-dots" width="7" height="7" patternUnits="userSpaceOnUse">
              <circle cx="3.5" cy="3.5" r="1.7" fill="#111014" fillOpacity="0.3" />
            </pattern>
          </defs>
        </svg>
      )}
      {children}
    </div>
  );
}

/** 东西要从画面外进来、外缘长期藏在边外时包这一层:裁到画布内。整张挪过或缩放过就不裁,不然边上会露出一刀 */
export function ZyClip({ look, children }: { look: ZyLook; children: ReactNode }) {
  const moved = look.size !== 1 || look.dx !== 0 || look.dy !== 0;
  return <div style={{ position: "absolute", inset: 0, overflow: moved ? "visible" : "hidden" }}>{children}</div>;
}

/**
 * 一块形状:底色加材质那一层。卡里画几何形一律走这个,换材质才跟得上。
 * viewScale:svg 被放大时传放大倍数,网点按屏幕上 dotPx 像素一格画,不跟着放大成大圆斑。
 * glossK:高光的力度,占大半屏的形状调低,不然深色块上泛一大片灰
 */
export function MatShape({ d, fill, look, viewScale, dotPx = 12, glossK = 1 }: { d: string; fill: string; look: ZyLook; viewScale?: number; dotPx?: number; glossK?: number }) {
  const id = `zy-dots-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const dots = look.material === "halftone";
  return (
    <>
      <path d={d} fill={fill} />
      {look.material === "gloss" && <path d={d} fill="url(#zy-mat-gloss)" fillOpacity={glossK} />}
      {dots && viewScale && (
        <defs>
          <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform={`scale(${(dotPx / 7 / viewScale).toFixed(4)})`}>
            <circle cx="3.5" cy="3.5" r="1.7" fill="#111014" fillOpacity="0.3" />
          </pattern>
        </defs>
      )}
      {dots && <path d={d} fill={viewScale ? `url(#${id})` : "url(#zy-mat-dots)"} />}
    </>
  );
}
/** 圆角矩形的路径,配 MatShape 用 */
export const rrect = (x: number, y: number, w: number, h: number, r: number) => {
  const q = Math.min(r, w / 2, h / 2);
  return `M${f2(x + q)} ${f2(y)}H${f2(x + w - q)}A${f2(q)} ${f2(q)} 0 0 1 ${f2(x + w)} ${f2(y + q)}V${f2(y + h - q)}A${f2(q)} ${f2(q)} 0 0 1 ${f2(x + w - q)} ${f2(y + h)}H${f2(x + q)}A${f2(q)} ${f2(q)} 0 0 1 ${f2(x)} ${f2(y + h - q)}V${f2(y + q)}A${f2(q)} ${f2(q)} 0 0 1 ${f2(x + q)} ${f2(y)}Z`;
};

/** 一块字块。单字用几何外形,多字(英文词、带标点)用圆角条。fontSize 由父元素的 em 决定 */
export function Tile({ word, index, look, style }: { word: string; index: number; look: ZyLook; style?: CSSProperties }) {
  const [bg, fg] = look.tile(index);
  const wide = unitsOf(word) > 1.2;
  return (
    <span className={`zy-tile${wide ? " zy-tile--wide" : ""}`} style={{ color: fg, zIndex: index % 2 ? 2 : 1, background: wide ? bg : undefined, ...style }}>
      {!wide && <svg viewBox="0 0 100 100" aria-hidden><MatShape d={look.shape(index)} fill={bg} look={look} /></svg>}
      <span className="zy-glyph">{word}</span>
    </span>
  );
}

/** 字块落定后固定的歪斜和高低差:不站齐,但每次一样 */
export const tileRest = (i: number, fs: number, tilt = 1, seed = 0) => ({
  rot: (seed ? (prand(seed, i, 3) * 2 - 1) * 7 : [-5, 4, -2, 6, -4][i % 5]) * tilt,
  lift: (seed ? (prand(seed, i, 4) * 2 - 1) * 0.07 : [0.02, -0.05, 0.04, -0.02, 0.05][i % 5]) * fs * tilt,
});

/** 字块「砸下来」的整套动作:越落越快 → 压扁回弹 → 后面的块落地时被震一下 → 退场缩没 */
export function tileDrop(opts: { t: number; i: number; at: number; impacts: number[]; fs: number; out?: number; height?: number; tilt?: number; seed?: number }) {
  const { t, i, at, impacts, fs, out = 0, height = 1.5, tilt = 1, seed = 0 } = opts;
  const impact = impacts[i];
  const tau = t - impact;
  const fall = 1 - eIn(prog(t, at, impact));
  const hop = tau > 0 ? Math.abs(Math.sin(tau * 13)) * Math.exp(-tau * 9) * 0.2 : 0;
  const y = (-fall * height - hop) * fs;
  const squash = tau > 0 ? ring(tau, 24, 11) * 0.2 : -fall * 0.14;
  let shove = 0;
  for (let n = i + 1; n < Math.min(impacts.length, i + 3); n++) {
    const d = t - impacts[n];
    if (d > 0) shove += (Math.exp(-d * 10) * Math.sin(d * 26) * 7) / (n - i);
  }
  const { rot, lift } = tileRest(i, fs, tilt, seed);
  return {
    opacity: t >= at ? 1 : 0,
    transform: `translateY(${f2(y + lift)}px) rotate(${f2(rot + shove + fall * (i % 2 ? 22 : -22))}deg) scale(${f2((1 - squash) * (1 - out))},${f2((1 + squash) * (1 - out))})`,
  };
}

/** 退场:从后往前一块块缩没。leave 是线性进度 */
export const tileOut = (leave: number, i: number, count: number) => eIn(prog(leave, ((count - i - 1) / Math.max(count, 1)) * 0.5, 1));

/** 一排字块:拆行、算每块的落地时刻。step 按字数自动变快,整句落完不超过约一秒 */
export function dropTimes(count: number, startAt: number, fall = 0.13) {
  const step = Math.min(0.075, 1 / Math.max(count, 1));
  const ats = Array.from({ length: count }, (_, i) => startAt + i * step);
  return { ats, impacts: ats.map((a) => a + fall), done: startAt + count * step + 0.2 };
}

/** 「节目组」角色:一双眼。lid 是眼皮盖下多少(0~1),gx/gy 是瞳孔偏移(em) */
export function Eyes({ lid = 0, gx = 0, gy = 0, style }: { lid?: number; gx?: number; gy?: number; style?: CSSProperties }) {
  return (
    <span className="zy-eyes" aria-hidden style={style}>
      {[0, 1].map((e) => (
        <span className="zy-eye" key={e}>
          <span className="zy-pupil" style={{ transform: `translate(${f2(gx)}em,${f2(gy)}em)` }} />
          <span className="zy-lid" style={{ transform: `scaleY(${f2(lid)})` }} />
        </span>
      ))}
    </span>
  );
}

/** 眨眼:从 from 秒开始每 period 秒眨一下,返回眼皮盖下的程度 */
export function blinkAt(t: number, from: number, period = 1.9) {
  const p = t - from > 0 ? (t - from) % period : 1;
  return p < 0.14 ? Math.sin((p / 0.14) * Math.PI) : 0;
}

export type Pt = { x: number; y: number };
/** 三次贝塞尔只画前 u 这一段:线头永远精确落在手/珠子的位置,不靠虚线对位 */
export function bezSplit(p0: Pt, p1: Pt, p2: Pt, p3: Pt, u: number) {
  const m = (a: Pt, b: Pt) => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) });
  const a = m(p0, p1), b = m(p1, p2), c = m(p2, p3), d = m(a, b), e = m(b, c), f = m(d, e);
  return {
    d: `M${f2(p0.x)} ${f2(p0.y)}C${f2(a.x)} ${f2(a.y)} ${f2(d.x)} ${f2(d.y)} ${f2(f.x)} ${f2(f.y)}`,
    end: f,
    angle: Math.atan2(f.y - d.y, f.x - d.x),
  };
}

/** 图片/视频槽的控件。一律走这个,面板才会出上传按钮 */
export const mediaControl = (key: string, label: string) => ({
  key, label, type: "text" as const, accept: "image/*,video/mp4,video/quicktime,video/webm", presetRole: "media" as const,
});
/** 能拖位置的一块:参数名是 前缀+DX/DY */
export const moveControls = (p: string, label: string) => [
  { key: `${p}DX`, label: `${label} · 横移(也可直接拖)`, type: "range" as const, min: -1600, max: 1600, step: 1, unit: "px" },
  { key: `${p}DY`, label: `${label} · 纵移`, type: "range" as const, min: -1600, max: 1600, step: 1, unit: "px" },
];
/** 能拖位置、拖角改大小的一块素材:再多一个 前缀+DW(加宽 px) */
export const frameControls = (p: string, label: string) => [
  ...moveControls(p, label),
  { key: `${p}DW`, label: `${label} · 大小(拖右下角也行)`, type: "range" as const, min: -900, max: 1200, step: 1, unit: "px" },
];
export const moveDefaults = (...ps: string[]) =>
  Object.fromEntries(ps.flatMap((p) => [[`${p}DX`, 0], [`${p}DY`, 0]])) as Record<string, number>;
export const frameDefaults = (...ps: string[]) =>
  Object.fromEntries(ps.flatMap((p) => [[`${p}DX`, 0], [`${p}DY`, 0], [`${p}DW`, 0]])) as Record<string, number>;
/** 算出这块的位移和缩放比。baseW 是默认宽;最小缩到 25% */
export function frameGeom(params: object, p: string, baseW = 1) {
  const v = params as unknown as Record<string, unknown>;
  return {
    dx: Number(v[`${p}DX`]) || 0,
    dy: Number(v[`${p}DY`]) || 0,
    k: Math.max(0.25, (baseW + (Number(v[`${p}DW`]) || 0)) / baseW),
    drag: { "data-drag-x": `${p}DX`, "data-drag-y": `${p}DY` },
  };
}
/** 缩放把手:导出时由 hud.css 隐藏 */
export const Grip = ({ p }: { p: string }) => (
  <span className="zy-grip" data-drag-x={`${p}DW`} data-drag-y={`${p}GripDY`} title="拖我改大小" />
);

/** 每块字块落定后中心点的大致位置(相对文字块左上,px)。W 是文字块宽 */
export function tileCenters(lines: string[][], fs: number, align: "left" | "center" | "right", W: number) {
  const widthOf = (w: string) => (unitsOf(w) > 1.2 ? unitsOf(w) * 0.8 + 0.52 : 1.19) * fs;
  const out: Pt[] = [];
  lines.forEach((line, li) => {
    const ws = line.filter((w) => w.trim());
    const total = ws.reduce((n, w) => n + widthOf(w), 0);
    let x = align === "left" ? 0 : align === "right" ? W - total : (W - total) / 2;
    ws.forEach((w) => {
      const tw = widthOf(w);
      out.push({ x: x + tw / 2, y: (li + 0.5) * fs * 1.22 });
      x += tw;
    });
  });
  return out;
}

/** 字块「从某点飞出去落位」:沿弧线飞,落地压扁回弹。from/to 用舞台坐标,arc 是弧高(px) */
export function tileFly(opts: { t: number; i: number; at: number; dur?: number; from: Pt; to: Pt; arc: number; fs: number; out?: number; tilt?: number; seed?: number }) {
  const { t, i, at, dur = 0.36, from, to, arc, fs, out = 0, tilt = 1, seed = 0 } = opts;
  const p = prog(t, at, at + dur);
  const e = eOut(p);
  const tau = t - (at + dur);
  const squash = tau > 0 ? ring(tau, 24, 11) * 0.2 : 0;
  const { rot, lift } = tileRest(i, fs, tilt, seed);
  const flyX = (from.x - to.x) * (1 - e);
  const flyY = (from.y - to.y) * (1 - e) - Math.sin(p * Math.PI) * arc;
  const size = lerp(0.35, 1, e) * (1 - out);
  return {
    opacity: t >= at ? 1 : 0,
    transform: `translate(${f2(flyX)}px,${f2(flyY + lift)}px) rotate(${f2(rot + (1 - e) * (i % 2 ? 50 : -50))}deg) scale(${f2(size * (1 - squash))},${f2(size * (1 + squash))})`,
  };
}

/** 列表内容:items 每行用 | 隔开,一行几段用逗号(中英文都算)。返回每行的各段 */
export const parseRows = (items: string | undefined) =>
  (items ?? "").split(/[|\n]/).map((r) => r.trim()).filter(Boolean).map((r) => r.split(/[,,]/).map((s) => s.trim()));
/** 条数超过上限时,多出来的并进最后一条(各段用顿号接上),一条都不丢 */
export function foldRows(rows: string[][], max: number): string[][] {
  if (rows.length <= max) return rows;
  const n = Math.max(1, max);
  const rest = rows.slice(n - 1);
  const cols = Math.max(...rest.map((r) => r.length));
  return [...rows.slice(0, n - 1), Array.from({ length: cols }, (_, j) => rest.map((r) => r[j]).filter(Boolean).join("、"))];
}
/** 排名类:超过上限的并进最后一名,名字带着各自的数接起来,数值取这一名自己的,一项都不丢 */
export function foldRank<T extends { name: string; raw: string; v: number; i: number }>(rows: T[], max: number): T[] {
  if (rows.length <= max) return rows;
  const rest = rows.slice(max - 1);
  const name = rest.map((r) => (r.raw ? `${r.name} ${r.raw}` : r.name)).join("、");
  return [...rows.slice(0, max - 1), { ...rest[0], name, raw: "" }];
}
/** 一列文字超过上限时,多出来的并进最后一行,一行都不丢 */
export const foldList = (list: string[], max: number) => foldRows(list.map((s) => [s]), max).map((r) => r[0]);
/** 花瓣形的半径函数:n 瓣圆鼓鼓的花,depth 是瓣间凹多深,rot 是转角(弧度)。配 polar 用 */
export const petalR = (n: number, depth = 0.26, rot = 0) => (a: number) => 1 - depth + depth * Math.pow(Math.abs(Math.cos(((a + rot) * n) / 2)), 0.7);
/** 一段字放进 room 宽的色面:返回字号,max 封顶,min 保底 */
export const fitFs = (text: string, room: number, max: number, min = 26, pad = 0.9) => Math.max(min, Math.min(max, room / (textUnits(text) + pad)));

/** 一行「标签,数值」拆开。整行本身就是一个数(1,200)时没有标签;不是数又没逗号的整行当原文 */
function splitRow(r: string) {
  const whole = parseCardNumber(r);
  if (whole) return { label: "", raw: r, num: whole as CardNumber | null };
  const s = splitLabelNumber(r);
  return s.raw || s.num ? s : { label: "", raw: r, num: null as CardNumber | null };
}

/**
 * 趋势类卡的内容:items 每行「标签,数值」,按时间先后。
 * v 是换成同一把尺的数;cmp 为 false(有读不出的数,或单位对不上)时 v 全是 0,
 * 卡要画成等高、等量,原文照常显示,不许瞎画高低。
 */
export function parseTrend(items: string | undefined) {
  const rows = (items ?? "").split(/[|\n]/).map((r) => r.trim()).filter(Boolean).map(splitRow);
  const cv = commonValues(rows.map((r) => r.num));
  const cmp = rows.length > 0 && cv.every((x) => x != null);
  return rows.map((r, i) => ({ label: r.label, raw: r.raw, num: r.num, cmp, v: cmp ? (cv[i] as number) : 0 }));
}

/**
 * 排名类卡的内容:items 每行「名字,数值」。数值都读得出、单位一样或能换算时,v 按数值,可以排大小;
 * 否则 v 按输入顺序往下排(第一行最大),cmp 为 false,卡只按顺序画,不判大小。raw 是原文。
 */
export function parseRankRows(items: string | undefined) {
  const rows = listNumberRows(items).filter((r) => r.label || r.raw);
  const cv = commonValues(rows.map((r) => r.num));
  const cmp = rows.length > 0 && cv.every((x) => x != null);
  return rows.map((r, i) => ({ name: r.label, raw: r.raw, num: r.num, cmp, v: cmp ? (cv[i] as number) : rows.length - i, i }));
}

/**
 * 占比类卡的内容:items 每行「名字,数值」(名字可以不写)。value 是占整体的百分比(0~100),保证画出来的面积和 shown 对得上:
 * - 都是百分比(或没写单位)且合计不超过 100(independent 时只要每项不超过 100):照写的画,shown 就是写的数,剩下留空;
 * - 否则按各项占合计的比例换算,shown 是换算后的百分比;
 * - 有读不出的数、单位对不上:每项等分,text 是原文,卡不要加「%」。
 */
export function parseShareRows(items: string | undefined, independent = false) {
  const rows = (items ?? "").split(/[|\n]/).map((r) => r.trim()).filter(Boolean).map(splitRow).map((r) => ({ ...r, label: r.label || (r.num ? "" : r.raw), raw: r.label || r.num ? r.raw : "" }));
  const flat = rows.map((r) => (r.num && r.num.percent ? { ...r.num, percent: false } : r.num));
  const cv = commonValues(flat);
  const cmp = rows.length > 0 && cv.every((x) => x != null) && flat.every((n) => n && !n.unit);
  const fmt = (x: number) => String(Math.round(x * 10) / 10);
  if (!cmp) {
    const even = 100 / Math.max(1, rows.length);
    const allUnitsOk = rows.length > 0 && cv.every((x) => x != null);
    if (allUnitsOk) return shareByTotal(rows, cv as number[], fmt);
    return rows.map((r) => ({ name: r.label, value: even, shown: fmt(even), raw: fmt(even), text: r.raw }));
  }
  const vals = (cv as number[]).map((x) => Math.max(0, x));
  const sum = vals.reduce((s, x) => s + x, 0);
  const asWritten = independent ? vals.every((x) => x <= 100) : sum <= 100.5;
  if (asWritten) return rows.map((r, i) => ({ name: r.label, value: vals[i], shown: fmt(vals[i]), raw: r.raw.replace(/[%%]/g, "").trim() || fmt(vals[i]), text: undefined as string | undefined }));
  return shareByTotal(rows, vals, fmt);
}
function shareByTotal(rows: { label: string; raw: string }[], vals: number[], fmt: (x: number) => string) {
  const v = vals.map((x) => Math.max(0, x));
  const sum = v.reduce((s, x) => s + x, 0) || 1;
  return rows.map((r, i) => {
    const value = (v[i] / sum) * 100;
    return { name: r.label, value, shown: fmt(value), raw: fmt(value), text: undefined as string | undefined };
  });
}

/** 两边对比类卡的内容。winner 为 auto 时:数值大的赢,数值读不出或单位比不了时看要点多少;数值相等、或读不出数且要点一样多(都不为空),算不分胜负(tie)。winner 选 tie 也是不分胜负;此时 winner 字段固定为 1,只是占个位,画的时候看 tie */
export function versusData(params: { nameA?: string; nameB?: string; pointsA?: string; pointsB?: string; valueA?: string; valueB?: string; winner?: string }) {
  const side = (name?: string, points?: string, value?: string) => {
    const raw = (value ?? "").trim();
    return {
      name: (name ?? "").trim(),
      pts: (points ?? "").split(/[|\n]/).map((s) => s.trim()).filter(Boolean),
      raw,
    };
  };
  const a = side(params.nameA, params.pointsA, params.valueA);
  const b = side(params.nameB, params.pointsB, params.valueB);
  let winner: 0 | 1 = 1;
  let tie = false;
  // 3 天对 30 小时要先换成同一把尺;单位对不上、读不出数(null)就不拿数判,改看要点多少
  const cmp = compareCardNumbers(a.raw, b.raw);
  if (params.winner === "tie") tie = true;
  else if (params.winner === "a") winner = 0;
  else if (params.winner === "b") winner = 1;
  else if (cmp && cmp.a !== cmp.b) winner = cmp.a > cmp.b ? 0 : 1;
  else if (cmp && cmp.a === cmp.b) tie = true;
  else if (a.pts.length !== b.pts.length) winner = a.pts.length > b.pts.length ? 0 : 1;
  else if (a.pts.length > 0) tie = true; // 两边都没写数也没写要点时不算平局:默认示范仍是一边赢,画面才有戏
  return { a, b, sides: [a, b] as const, winner, tie };
}

/** 过控制点的平滑曲线,采样成折线。ids 记下每个控制点在折线上的下标 */
export function sampleCurve(pts: Pt[], per = 28) {
  const line: Pt[] = [];
  const at: number[] = [];
  const P = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let s = 0; s < pts.length - 1; s++) {
    at[s] = line.length;
    const [p0, p1, p2, p3] = [P(s - 1), P(s), P(s + 1), P(s + 2)];
    for (let j = 0; j < per; j++) {
      const u = j / per;
      const u2 = u * u, u3 = u2 * u;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (3 * b - a - 3 * c + d) * u3);
      line.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  at[pts.length - 1] = line.length;
  line.push(pts[pts.length - 1]);
  const len = [0];
  for (let i = 1; i < line.length; i++) len[i] = len[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y);
  return { line, len, at };
}
/** 折线上走到 s 的位置 */
export function pointAt(c: ReturnType<typeof sampleCurve>, s: number): Pt {
  const { line, len } = c;
  if (s <= 0) return line[0];
  if (s >= len[len.length - 1]) return line[line.length - 1];
  let lo = 0, hi = len.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= s) lo = m; else hi = m; }
  const k = (s - len[lo]) / (len[hi] - len[lo]);
  return { x: lerp(line[lo].x, line[hi].x, k), y: lerp(line[lo].y, line[hi].y, k) };
}
/** 只画到 s 的路径 */
export function pathTo(c: ReturnType<typeof sampleCurve>, s: number) {
  const { line, len } = c;
  if (s <= 0) return "";
  let d = `M${f2(line[0].x)} ${f2(line[0].y)}`;
  for (let i = 1; i < line.length && len[i] <= s; i += 2) d += `L${f2(line[i].x)} ${f2(line[i].y)}`;
  const e = pointAt(c, s);
  return `${d}L${f2(e.x)} ${f2(e.y)}`;
}

/** 一段字放进 w×h 的色面:试 1~maxLines 行,取字最大的排法。返回每行的字和字号 */
export function fitLines(text: string, w: number, h: number, max: number, min = 22, maxLines = 3) {
  const ws = tokens(text.trim()).filter((s) => s.trim());
  const total = ws.reduce((n, s) => n + unitsOf(s), 0);
  let best = { lines: [ws.join("")], fs: min };
  for (let L = 1; L <= Math.min(maxLines, ws.length || 1); L++) {
    const lines: string[] = [];
    let cur = "", acc = 0, done = 0;
    ws.forEach((s, i) => {
      const left = L - lines.length;
      if (cur && left > 1 && acc + unitsOf(s) / 2 > (total - done) / left) { lines.push(cur); done += acc; cur = ""; acc = 0; }
      cur += s; acc += unitsOf(s);
      if (i === ws.length - 1) lines.push(cur);
    });
    const widest = Math.max(...lines.map((s) => textUnits(s)), 0.5);
    const fs = Math.max(min, Math.min(max, w / widest, h / (lines.length * 1.18)));
    if (fs > best.fs + 0.5) best = { lines, fs };
  }
  return best;
}

/** 年份、时间这种短串:一行放得下(不小于 oneMin)就别拆成「2019/年」,放不下才交给 fitLines */
export function fitTime(text: string, w: number, h: number, max: number, min = 18, maxLines = 3, oneMin = 28) {
  const one = Math.min(max, w / Math.max(textUnits(text), 0.5), h / 1.18);
  return one >= Math.min(oneMin, max) ? { lines: [text.trim()], fs: one } : fitLines(text, w, h, max, min, maxLines);
}

/**
 * 一排标签放不下时挑哪几个显示:must 里的一定显示(碰上了就挪开一点),其余隔着放,碰到的就不显示。
 * 返回 下标 → 实际中心 x。row 不同的互不相碰。
 */
export function pickLabels(boxes: { i: number; x: number; w: number; row?: number }[], must: number[], stageW: number, gap = 8) {
  const shown = new Map<number, { x: number; w: number; row: number }>();
  const hits = (x: number, w: number, row: number) => [...shown.values()].find((s) => s.row === row && Math.abs(s.x - x) < (s.w + w) / 2 + gap);
  for (const m of must) {
    const b = boxes.find((c) => c.i === m);
    if (!b || shown.has(m)) continue;
    const row = b.row ?? 0;
    let x = Math.max(b.w / 2 + 12, Math.min(stageW - b.w / 2 - 12, b.x));
    for (let tries = 0; tries < 3; tries++) {
      const h = hits(x, b.w, row);
      if (!h) break;
      x = h.x + (x >= h.x && h.x + (h.w + b.w) / 2 + gap + b.w / 2 < stageW ? 1 : -1) * ((h.w + b.w) / 2 + gap);
    }
    shown.set(m, { x, w: b.w, row });
  }
  for (const b of boxes) {
    const row = b.row ?? 0;
    const x = Math.max(b.w / 2 + 12, Math.min(stageW - b.w / 2 - 12, b.x));
    if (!shown.has(b.i) && !hits(x, b.w, row)) shown.set(b.i, { x, w: b.w, row });
  }
  return new Map([...shown].map(([i, s]) => [i, s.x]));
}

/** 素材还没放时窗里的样子:斜纹加一双等着的眼睛,不写字 */
export function MediaEmpty({ size, lid = 0.15, gx = 0, gy = 0 }: { size: number; lid?: number; gx?: number; gy?: number }) {
  return (
    <div className="zy-win-empty">
      <Eyes lid={lid} gx={gx} gy={gy} style={{ fontSize: size }} />
    </div>
  );
}

/**
 * 一扇异形窗:形状(100×100 的路径,按 w×h 拉伸)托底,素材按同一形状裁在里面,四周留一圈边。
 * mediaW/mediaH 是素材框的大小,默认等于窗;给成落定后的大小,窗变大时就是把素材「撑」出来。
 * mediaX 是素材框中心相对窗中心的横移,窗有一半在画外时把素材挪到露出来的那半。
 */
export function ZyWindow({
  d, w, h, fill, look, src, tStart, clipStart, fit = "cover", inset = 0.04, mediaW, mediaH, mediaX = 0, mediaY = 0, mediaOpacity = 1, empty, glossK, style, children,
}: {
  d: string; w: number; h: number; fill: string; look: ZyLook; src?: string; tStart?: number; clipStart?: number; fit?: string; inset?: number;
  mediaW?: number; mediaH?: number; mediaX?: number; mediaY?: number; mediaOpacity?: number; empty?: ReactNode; glossK?: number; style?: CSSProperties; children?: ReactNode;
}) {
  const id = `zy-win-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const mr = useMediaRatio(src);
  const fitNow = resolveFit(fit, mr.ratio, mediaW ?? w, mediaH ?? h);
  return (
    <div className="zy-win" style={{ width: w, height: h, ...style }} {...mr.bind}>
      <svg className="zy-mat" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <defs>
          <clipPath id={id} clipPathUnits="objectBoundingBox">
            <path d={d} transform={`translate(${inset} ${inset}) scale(${(1 - 2 * inset) / 100})`} />
          </clipPath>
        </defs>
        <MatShape d={d} fill={fill} look={look} viewScale={Math.max(1, w / 100)} glossK={glossK} />
      </svg>
      <div className="zy-win-clip" style={{ clipPath: `url(#${id})`, opacity: mediaOpacity }}>
        <div
          className={`zy-win-fill${fitNow === "contain" ? " zy-win-fill--contain" : ""}`}
          style={{ width: mediaW ?? w, height: mediaH ?? h, transform: `translate(-50%,-50%) translate(${f2(mediaX)}px,${f2(mediaY)}px)` }}
        >
          {src ? <MediaImg src={src} tStart={tStart} clipStart={clipStart} /> : empty}
        </div>
      </div>
      {children}
    </div>
  );
}

/**
 * 素材的真实比例(高/宽)。从素材元素自己的加载事件读:图、预览里的视频、导出时换的视频帧图都走得通。
 * 读到之前是 null。把 bind 铺在素材外面那层。
 */
export function useMediaRatio(src: unknown) {
  const [got, setGot] = useState<{ src: unknown; r: number } | null>(null);
  const read = (e: { target: EventTarget }) => {
    const el = e.target as HTMLImageElement & HTMLVideoElement;
    const w = el.naturalWidth || el.videoWidth, h = el.naturalHeight || el.videoHeight;
    if (w > 0 && h > 0 && (!got || got.src !== src || Math.abs(got.r - h / w) > 0.001)) setGot({ src, r: h / w });
  };
  return { ratio: got && got.src === src ? got.r : null, bind: { onLoadCapture: read, onLoadedMetadataCapture: read } };
}
/**
 * 素材怎么放:cover / contain 照选;auto(默认)= 铺满会裁掉超过三成就完整显示,否则铺满。
 * 手机竖图放进横窗不会被裁成一条;读不到比例前先完整显示。
 */
export function resolveFit(fit: string | undefined, ratio: number | null, boxW: number, boxH: number): "cover" | "contain" {
  if (fit === "cover" || fit === "contain") return fit;
  if (!ratio || !(boxW > 0) || !(boxH > 0)) return "contain";
  const b = boxH / boxW;
  return 1 - Math.min(ratio, b) / Math.max(ratio, b) > 0.3 ? "contain" : "cover";
}
/** 框的比例跟素材走:竖图(高宽比 ≥ 1.2)给竖框,接近方的给方框,其余横框。读到前按横 */
export const frameFromMedia = (r: number | null): "wide" | "square" | "tall" => (r && r >= 1.2 ? "tall" : r && r >= 0.85 ? "square" : "wide");
/** 视频、电视这类整张比例的框:auto 就用素材自己的宽高比(夹在 9:16 到 16:9 之间),读到前按 16:9 */
export const screenRatio = (choice: string | undefined, table: Record<string, number>, r: number | null) =>
  !choice || choice === "auto" ? (r ? Math.max(9 / 16, Math.min(16 / 9, 1 / r)) : 16 / 9) : table[choice] ?? 16 / 9;
/** 「素材怎么放」的选项,三张以上卡共用 */
export const FIT_OPTIONS = [
  { label: "自动(竖图完整显示,横图铺满)", value: "auto" },
  { label: "铺满(可能裁边)", value: "cover" },
  { label: "完整显示", value: "contain" },
];

/** 常驻层的章节:items 每行「章节名,开始秒」(时间轴绝对秒)。有一行没写秒,就按卡长平均分 */
export function chaptersOf(items: string | undefined, cardStart: number, D: number) {
  const parsed = parseRows(items).map((r) => {
    const last = r[r.length - 1];
    const sec = r.length > 1 && /^\d+(\.\d+)?$/.test(last) ? parseFloat(last) : NaN;
    return { name: (Number.isNaN(sec) ? r : r.slice(0, -1)).join(" "), sec };
  });
  const n = parsed.length;
  const end = Number.isFinite(D) ? cardStart + D : cardStart + Math.max(1, n) * 3;
  const timed = n > 0 && parsed.every((p) => !Number.isNaN(p.sec));
  const list = timed
    ? [...parsed].sort((a, b) => a.sec - b.sec).map((p) => ({ name: p.name, start: p.sec }))
    : parsed.map((p, i) => ({ name: p.name, start: cardStart + ((end - cardStart) * i) / n }));
  const stop = n ? Math.max(end, list[n - 1].start + 0.5) : end;
  return { list, end: stop };
}
export type ZyChapter = ReturnType<typeof chaptersOf>["list"][number];
/** 现在是第几章。pin 是约定的 current(从 1 数,0 = 按时间走) */
export function chapterIndex(list: ZyChapter[], time: number, pin = 0) {
  if (pin > 0) return Math.min(pin - 1, list.length - 1);
  let k = 0;
  list.forEach((c, i) => { if (c.start <= time) k = i; });
  return k;
}
/** 进度轴:每章占的长度按时长分,但不小于 minShare(太短的章也要留得下名字)。at(时间) 给 0~1,marks[i] 是第 i 章开头 */
export function chapterAxis(list: ZyChapter[], end: number, minShare = 0) {
  const n = list.length;
  const dur = list.map((c, i) => Math.max(0.01, (i < n - 1 ? list[i + 1].start : end) - c.start));
  const total = dur.reduce((a, b) => a + b, 0);
  const raw = dur.map((d) => Math.max(d / total, minShare));
  const sum = raw.reduce((a, b) => a + b, 0);
  const marks = [0];
  raw.forEach((r, i) => { marks[i + 1] = marks[i] + r / sum; });
  return {
    marks,
    at(time: number) {
      if (time <= list[0].start) return 0;
      const k = chapterIndex(list, time);
      return lerp(marks[k], marks[k + 1], cl((time - list[k].start) / dur[k]));
    },
  };
}

/** 一块色牌上的字(类名 .zy-ss-tag):太长先折成两行再缩字。返回每行的字、字号和整块的宽高 */
export function fitTag(text: string, room: number, max: number, min = 24) {
  if (!text) return { lines: [] as string[], fs: 0, w: 0, h: 0 };
  const { lines, fs } = fitLines(text, Math.max(40, room - max), max * 2.4, max, min, 2);
  // 两行到最小字号还放不下,就再加行,不出画
  if (Math.max(...lines.map((l) => textUnits(l))) * fs > room - fs) { const more = fitLines(text, Math.max(40, room - min * 1.2), min * 6, max, min, 6); return { lines: more.lines, fs: more.fs, w: (Math.max(...more.lines.map((l) => textUnits(l))) + 1) * more.fs, h: (more.lines.length * 1.12 + 0.48) * more.fs }; }
  return { lines, fs, w: (Math.max(...lines.map((l) => textUnits(l))) + 1) * fs, h: (lines.length * 1.12 + 0.48) * fs };
}

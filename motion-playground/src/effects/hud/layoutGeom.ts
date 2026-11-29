/**
 * 版式运镜 —— 框位表 + 逐帧几何。画布(预览底层口播)和卡片(导出烤入口播、内容框)共用,
 * 同一时刻两边必然算出同一个位置。
 *
 * 版式数据取自 zhiou motion「分屏运镜」(split-stage.js 的 PRESETS),16:9 内容区按「拉到底」:
 * 上下都留 56。不 import stage.ts:那边整段带画幅分层标记,这里只认 "v" 和其余(横版按宽度算)。
 */

export type LayoutId = "third-left" | "two-three" | "board-circle" | "center-sides" | "center-pair" | "window-circle";
/** [x, y, w, h, 圆角];圆头像的圆角 = 短边一半 */
export type Box = [number, number, number, number, number];
type Slot = "a" | "b" | "c" | "d";
const SLOTS: Slot[] = ["a", "b", "c", "d"];

export interface LayoutBoxes {
  head: Box;
  a?: Box;
  b?: Box;
  /** 居中版式才有:a/b 在人物左边,c/d 在右边 */
  c?: Box;
  d?: Box;
  /** 人物在窗里放大多少(窗越小越要放大,才看得清脸) */
  zoom: number;
}

export const LAYOUT_OPTIONS: { label: string; value: LayoutId }[] = [
  { label: "一分二 · 人物 1/3 在左", value: "third-left" },
  { label: "二变三 · 人+引子在上,下面展开", value: "two-three" },
  { label: "大板 + 左下小圆头像", value: "board-circle" },
  { label: "人物居中 · 两侧各两框(A B 左,C D 右)", value: "center-sides" },
  { label: "人物居中 · 两侧各一框(A 左,C 右)", value: "center-pair" },
  { label: "窗口式 · 上面大窗(A),下面圆头像 + 一行大字(B)", value: "window-circle" },
];

const circle = (x: number, y: number, d: number): Box => [x, y, d, d, d / 2];

/** 版式 → 框位。W/H 是画布尺寸;竖版(9:16)走单独一套 */
export function layoutBoxes(layout: string | undefined, W: number, H: number): LayoutBoxes {
  if (H > W) {
    // 竖版:内容区 y 100–1380,下 1/5 留给抖音标题和按钮
    switch (layout) {
      case "two-three":
        return { head: [36, 100, 420, 470, 30], a: [476, 100, 568, 470, 30], b: [36, 590, 1008, 790, 30], zoom: 1.3 };
      case "board-circle":
        return { head: circle(40, 40, 230), a: [36, 320, 1008, 1060, 30], zoom: 1.6 };
      case "center-sides": // 竖版放不下左右两列:人在上,四个框在下面排成 2×2
        return { head: [36, 100, 1008, 600, 30], a: [36, 720, 496, 320, 30], c: [548, 720, 496, 320, 30], b: [36, 1060, 496, 320, 30], d: [548, 1060, 496, 320, 30], zoom: 1.1 };
      case "center-pair":
        return { head: [36, 100, 1008, 700, 30], a: [36, 820, 496, 560, 30], c: [548, 820, 496, 560, 30], zoom: 1.05 };
      case "window-circle": // 上面大窗,下面左圆头像、右一行大字
        return { a: [36, 100, 1008, 900, 30], head: circle(40, 1040, 320), b: [392, 1040, 652, 320, 30], zoom: 1.7 };
      default:
        return { a: [36, 100, 1008, 520, 30], head: [36, 640, 1008, 740, 30], zoom: 1 };
    }
  }
  const M = 56;
  const B = H - M; // 内容区下沿(拉到底)
  const BH = B - M;
  switch (layout) {
    case "two-three": {
      const s = 440; // 方块头像大一号:上排的人和引子都要看得清
      return {
        head: [M, M, s, s, 28],
        a: [M + s + 32, M, W - M - (M + s + 32), s, 28],
        b: [M, M + s + 32, W - 2 * M, B - (M + s + 32), 28],
        zoom: 1.35,
      };
    }
    case "board-circle":
      return { a: [M, M, W - 2 * M, BH, 28], head: circle(M, B - 240, 220), zoom: 1.8 };
    case "window-circle": {
      // 上面大窗占 2/3,下面一排:左圆头像、右一行大字(持械入宋那期的教程版式)
      const ah = Math.round(BH * 0.7);
      const y2 = M + ah + 24;
      const d = B - y2;
      return { a: [M, M, W - 2 * M, ah, 28], head: circle(M, y2, d), b: [M + d + 32, y2, W - M - (M + d + 32), d, 28], zoom: 1.8 };
    }
    case "center-sides":
    case "center-pair": {
      // 人物窗居中,左右各一列(每列 1–2 个框)
      const G = 32;
      const hw = Math.round(((W - 2 * M - 2 * G) * 800) / 1744); // 1920 宽时 = 800
      const sw = Math.round((W - 2 * M - 2 * G - hw) / 2);
      const rx = M + sw + G + hw + G;
      const half = Math.round((BH - G) / 2);
      if (layout === "center-pair") return { head: [M + sw + G, M, hw, BH, 28], a: [M, M, sw, BH, 28], c: [rx, M, sw, BH, 28], zoom: 1.05 };
      return {
        head: [M + sw + G, M, hw, BH, 28],
        a: [M, M, sw, half, 28],
        b: [M, M + half + G, sw, BH - half - G, 28],
        c: [rx, M, sw, half, 28],
        d: [rx, M + half + G, sw, BH - half - G, 28],
        zoom: 1.05,
      };
    }
    default: {
      const hw = Math.round(((W - 2 * M - 32) * 600) / 1776); // 1920 宽时 = 600:人物 1/3,演示 2/3
      return { head: [M, M, hw, BH, 28], a: [M + hw + 32, M, W - M - (M + hw + 32), BH, 28], zoom: 1 };
    }
  }
}

const FULL = (W: number, H: number): LayoutBoxes => ({ head: [0, 0, W, H, 0], zoom: 1 });

/** 两头很慢、中间快 —— zhiou motion 版式切换用的同一张曲线表 */
const CURVE = [0, 0.01, 0.03, 0.05, 0.08, 0.12, 0.17, 0.24, 0.33, 0.44, 0.56, 0.67, 0.76, 0.83, 0.89, 0.93, 0.96, 0.98, 0.99, 1, 1];
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export function layoutEase(u: number) {
  const x = clamp01(u) * 20;
  const i = Math.floor(x);
  return i >= 20 ? 1 : mix(CURVE[i], CURVE[i + 1], x - i);
}
/** 退场用:越走越快 */
const easeIn = (u: number) => Math.pow(clamp01(u), 2.2);
const mixBox = (a: Box, b: Box, k: number): Box => a.map((v, i) => mix(v, b[i], k)) as Box;

/** 往离得最近的画面边外滑,多出 40px */
function offBox(r: Box, W: number, H: number): Box {
  const [x, y, w, h] = r;
  const d = [x + w, W - x, y + h, H - y];
  const i = d.indexOf(Math.min(...d));
  return [i === 0 ? -w - 40 : i === 1 ? W + 40 : x, i === 2 ? -h - 40 : i === 3 ? H + 40 : y, w, h, r[4]];
}

export interface LayoutShotInput {
  layout?: string;
  /** 版式切换用时(ms) */
  moveMs?: number;
  /** 打开:结尾不回满屏,下一张版式卡从这里直接变过去 */
  chainNext?: boolean;
  camZoom?: number;
  focusX?: number;
  focusY?: number;
  /** 由 withLayoutChain 注入:上一张接过来的版式 */
  __fromLayout?: string;
  /** 上一张停留时的人物取景，连变不能退回默认缩放或焦点 */
  __fromCamera?: { camZoom?: number; focusX?: number; focusY?: number };
  /** 由 withLayoutChain 注入:后面确实接着一张版式卡 */
  __chainOut?: boolean;
  /** 由 withLayoutChain 注入:接下来那张的版式 */
  __toLayout?: string;
  /** 入场和出场分别比较相邻内容，三张连变时不能互相覆盖 */
  __keepIn?: string;
  __keepOut?: string;
  /** 由 withLayoutChain 注入:被别的卡借用的框("a,b") */
  __hosted?: string;
}

/** 与 overlay/types.ts 的 OUTRO_SEC 同值(那边 import 了 registry,直接引会成环) */
const OUTRO_SEC = 0.3;
const SLOT_IN = 0.6;
const SLOT_OUT = 0.45;
const SLOT_STAGGER = 0.08;

/**
 * 时间轴时刻 → 这一帧的人物窗、内容框、取景。
 * elapsed = 卡内已过秒数;toEnd = 距卡片终点秒数(效果库单卡预览没有终点,传 Infinity)。
 */
export function layoutShotFrame(p: LayoutShotInput, W: number, H: number, elapsed: number, toEnd: number) {
  const dur = Math.max(0.1, (Number(p.moveMs) || 700) / 1000);
  const to = layoutBoxes(p.layout, W, H);
  const from = p.__fromLayout ? layoutBoxes(p.__fromLayout, W, H) : FULL(W, H);
  const chainOut = p.__chainOut === true;
  // 接下一张:不淡出、不回满屏;否则回满屏要赶在整卡淡出前走完(和 pip-shrink 同一个道理)
  const fade = chainOut ? 0 : Math.min(OUTRO_SEC, Math.max(0, toEnd + elapsed) * 0.25);
  const rem = toEnd - fade;

  const kIn = layoutEase(elapsed / dur);
  const kBack = chainOut ? 0 : layoutEase(1 - rem / dur);
  let head = mixBox(from.head, to.head, kIn);
  const cameraZoom = (Number(p.camZoom) || 100) / 100;
  let zoom = p.__fromCamera
    ? mix(from.zoom * ((Number(p.__fromCamera.camZoom) || 100) / 100), to.zoom * cameraZoom, kIn)
    : mix(from.zoom, to.zoom, kIn);
  if (kBack > 0) {
    head = mixBox(head, FULL(W, H).head, kBack);
    zoom = mix(zoom, 1, kBack);
  }
  if (!p.__fromCamera) zoom *= mix(1, cameraZoom, Math.min(kIn, 1 - kBack));

  // 内容框:人先动,框从最近的边滑进来、错峰 80ms;讲完先滑出去,人再回满屏。
  // 接着上一张版式进来时:上一版式也有的框直接从旧位置变形过来,没有的才从边上滑进;
  // 接下一张出去时:下一版式也有的框原地不动(交给下一张接着变),没有的原地淡出。
  // 内容不一样:旧内容在交接前 0.25s 淡出,新内容边变形边淡入。
  const next = chainOut && p.__toLayout ? layoutBoxes(p.__toLayout, W, H) : null;
  const keepIn = new Set((p.__keepIn ?? "").split(","));
  const keepOut = new Set((p.__keepOut ?? "").split(","));
  const slotsOutEnd = rem - dur;
  const present = SLOTS.filter((s) => to[s]);
  const slots = present.flatMap((s, i) => {
    const box = to[s]!;
    const fromBox = p.__fromLayout ? from[s] : undefined;
    let r: Box;
    let shown: boolean;
    let alpha = 1;
    let contentAlpha = 1;
    const off = offBox(box, W, H);
    if (fromBox) {
      r = mixBox(fromBox, box, kIn);
      shown = true;
      if (!keepIn.has(s)) contentAlpha = layoutEase((elapsed - dur * 0.3) / 0.4);
    } else {
      const kSlotIn = layoutEase((elapsed - dur * 0.25 - i * SLOT_STAGGER) / SLOT_IN);
      r = mixBox(off, box, kSlotIn);
      shown = kSlotIn > 0;
    }
    if (next) {
      if (next[s]) {
        if (!keepOut.has(s)) contentAlpha *= clamp01(toEnd / 0.25);
      } else {
        alpha = clamp01(toEnd / 0.3);
      }
    } else {
      const kSlotOut = easeIn(1 - (slotsOutEnd - (present.length - 1 - i) * SLOT_STAGGER) / SLOT_OUT);
      r = mixBox(r, off, kSlotOut);
      shown = shown && kSlotOut < 1;
    }
    return [{ slot: s, box: r, size: box, shown: shown && alpha > 0, alpha, contentAlpha }];
  });

  // 取景:object-view-box 按焦点裁一块再 cover,窗越小放得越大
  const focusX = clamp01((Number(p.focusX ?? 50) || 0) / 100);
  const focusY = clamp01((Number(p.focusY ?? 35) || 0) / 100);
  const fx = p.__fromCamera ? mix(clamp01((Number(p.__fromCamera.focusX ?? 50) || 0) / 100), focusX, kIn) : focusX;
  const fy = p.__fromCamera ? mix(clamp01((Number(p.__fromCamera.focusY ?? 35) || 0) / 100), focusY, kIn) : focusY;
  const cut = 1 - 1 / Math.max(1, zoom);
  const pct = (v: number) => `${(v * 100).toFixed(3)}%`;
  const camStyle = {
    left: head[0],
    top: head[1],
    width: head[2],
    height: head[3],
    borderRadius: head[4],
    objectFit: "cover" as const,
    objectPosition: `${pct(fx)} ${pct(fy)}`,
    objectViewBox: `inset(${pct(fy * cut)} ${pct((1 - fx) * cut)} ${pct((1 - fy) * cut)} ${pct(fx * cut)})`,
  };
  return { head, slots, camStyle, kIn, kBack };
}

/** 卡片在时间轴上 → elapsed / toEnd(效果库单卡预览没有时间轴就一直停在版式上) */
export function layoutShotClock(t: number | undefined, start: number | undefined, end: number | undefined, fallbackElapsed: number) {
  if (typeof t === "number" && typeof end === "number") return { elapsed: t - (start ?? 0), toEnd: end - t };
  return { elapsed: fallbackElapsed, toEnd: Infinity };
}

/**
 * 同时标 __hosted:哪些框被别的卡借用了(见 LayoutSlotHost)。
 *
 * 「接下一张版式」:相邻两张版式卡首尾相接(缝 ≤ 0.15s)且前一张打开了 chainNext,
 * 前一张标 __chainOut(不回满屏、不淡出),后一张标 __fromLayout(从前一张的框位变过来)。
 * 编辑台和导出都在挑当前卡之前过一遍,两边结果一致。
 */
export function withLayoutChain<C extends { id: string; kind: string; start?: number; end?: number; params: Record<string, unknown> }>(cards: C[], t: number): C[] {
  const shots = cards.filter((c) => c.kind === "layout-shot").sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
  const patch = new Map<string, Record<string, unknown>>();
  const renderEnd = new Map<string, number>();
  for (let i = 0; i + 1 < shots.length; i++) {
    const a = shots[i];
    const b = shots[i + 1];
    if (a.params.chainNext !== true || a.end === undefined) continue;
    if (Math.abs((b.start ?? 0) - a.end) > 0.15) continue;
    const keep = SLOTS
      .filter((s) => ["Style", "Media", "Kicker", "Title", "Lines"].every((k) => a.params[s + k] === b.params[s + k]))
      .join(",");
    patch.set(a.id, { ...patch.get(a.id), __chainOut: true, __toLayout: b.params.layout ?? "third-left", __keepOut: keep });
    patch.set(b.id, { ...patch.get(b.id), __fromLayout: a.params.layout ?? "third-left", __fromCamera: { camZoom: a.params.camZoom, focusX: a.params.focusX, focusY: a.params.focusY }, __keepIn: keep });
    // 只调整渲染副本的终点：填满接受的小间隙，并避免重叠时旧版式盖住新版式。
    renderEnd.set(a.id, b.start ?? 0);
  }
  // 只在当前帧确有卡片借框时隐藏自带内容；预挂载期间也采用同一时间边界。
  for (const s of shots) {
    const hosted = new Set<string>();
    for (const c of cards) {
      const slot = c.params.inSlot;
      if (c.kind === "layout-shot" || (slot !== "a" && slot !== "b")) continue;
      const real = slot === "b" && !layoutBoxes(s.params.layout as string, 1920, 1080).b ? "a" : slot;
      if (t >= (c.start ?? 0) - 0.05 && t < (c.end ?? Infinity)) hosted.add(real);
    }
    patch.set(s.id, { ...patch.get(s.id), __hosted: [...hosted].join(",") });
  }
  if (!patch.size) return cards;
  return cards.map((c) => (patch.has(c.id) ? { ...c, ...(renderEnd.has(c.id) ? { end: renderEnd.get(c.id) } : {}), params: { ...c.params, ...patch.get(c.id) } } : c));
}

import { createContext, useContext, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { blockMove, isNoMove, moveFade, NO_MOVE, type CamTrail, type Rect } from "../../stageAvoid";
import { useStageSize } from "../../../stage";
import { FxVideo, MediaImg } from "../MediaImg";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { useCardElapsed } from "../useTimelineTime";
import { createSpeedClock } from "../speedClock";
import {
  FIN_FONTS, FIN_HUES, FIN_RECIPES, finLayoutOf, finPip, finRand, resolveLinTheme,
  type FinResolved,
} from "./theme";

export * from "./theme";

/** 财经风公共件:近黑底 + 一个本期主色 + 金色细线;画面分层,口播连续缩成圆头像。全按时间 t 算 */

export const IS_EXPORT =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("export") === "1";

export const cl = (v: number) => Math.max(0, Math.min(1, v));
export const prog = (t: number, a: number, dur: number) => cl((t - a) / dur);
export const eOut = (x: number) => 1 - Math.pow(1 - x, 4);
/** 镜头用:起落都柔 */
export const eCam = (x: number) => x * x * x * (x * (6 * x - 15) + 10);
/** 落位轻微过冲 */
export const eBack = (x: number) => 1 + 2.1 * Math.pow(x - 1, 3) + 1.1 * Math.pow(x - 1, 2);
export const mix = (a: number, b: number, u: number) => a + (b - a) * u;
export const f2 = (v: number) => v.toFixed(2);

export const FIN_SANS = '"PingFang SC","Microsoft YaHei",system-ui,sans-serif';
export const FIN_NUM = '"Helvetica Neue",Arial,"PingFang SC",sans-serif';
export const FIN_INK = "#F5F0E4";
export const FIN_GOLD = "#D8BE8A";
/** 叠在口播画面上的字用这个阴影,没有底板也看得清 */
/** 画面下方的条形卡,横版的底边不要低于这里:再往下是字幕(真人口播上试过) */
export const FIN_LOW_H = 925;
export const FIN_SHADOW = "0 2px 22px rgba(0,0,0,.78),0 0 2px rgba(0,0,0,.5)";

export const mediaControl = (key: string, label: string) => ({
  key, label, type: "text" as const, accept: "image/*,video/mp4,video/quicktime,video/webm", presetRole: "media" as const,
});
export const CAM_CONTROL = { key: "camSrc", label: "口播圆头像(留空导出用全局口播)", type: "text" as const };

const finSpeed = createSpeedClock();

/** 「动画速度」要的额外信息:cues 是卡自己的卡点(字幕逐字时刻、口播窗落位),tail 是卡尾按原速的秒数 */
export interface FinSpeedOpts { cues?: number[]; tail?: number }

/**
 * 卡片时钟:t 是进场秒数(已按「动画速度」换算,卡点秒数不动,只改卡点之后动作的快慢),D 是卡长(单卡预览没有卡长)。
 * rt 是没换算的真实秒:口播窗、小头像的几何(def.pipAt 拿的是真实秒)和退场用它,预览和导出才对得上。
 */
export function useLinClock(params: { __t?: number; __start?: number; __end?: number }, playToken: number, opts: FinSpeedOpts = {}) {
  const raw = useCardElapsed(params, playToken);
  const D = typeof params.__end === "number" ? Math.max(0, params.__end - (params.__start ?? 0)) : Infinity;
  const rt = Math.min(raw, D);
  return { t: finSpeed.useSpeedTime(params, rt, D, opts.cues, opts.tail), rt, D };
}

/** 全屏舞台的底:近黑 + 细网格;可垫一张压暗虚化、缓慢推近的照片。入场在口播缩小时一起亮起 */
export function FinBackdrop({ t, D, image, glow, material, seed, children }: { t: number; D: number; image?: string; glow?: string; material?: string; seed?: number; children: ReactNode }) {
  const r = finRand(seed ?? 0);
  const glowX = seed === undefined ? 50 : r("glow-x", 30, 70);
  const glowY = seed === undefined ? 42 : r("glow-y", 28, 58);
  const stage = useStageSize();
  const a = cl(t / 0.45) * (Number.isFinite(D) ? 1 - cl((t - (D - 0.35)) / 0.35) : 1);
  const push = 1.12 - 0.1 * cl(t / 14);
  return (
    <div className="hud fin-stage" style={{ width: stage.w, height: stage.h }}>
      <div className="fin-base" data-mat={material && material !== "grid" ? material : undefined} style={{ opacity: f2(a) }} />
      {image && (
        <div className="fin-photo" style={{ opacity: f2(a * 0.42), transform: `scale(${f2(push)})` }}>
          <MediaImg src={image} tStart={0} />
        </div>
      )}
      {glow && <div className="fin-glow" style={{ opacity: f2(a * 0.55), background: `radial-gradient(ellipse at ${f2(glowX + 8 * Math.sin(t * 0.3))}% ${f2(glowY)}%, ${glow}, transparent 62%)` }} />}
      <div className="fin-vignette" style={{ opacity: f2(a) }} />
      {children}
    </div>
  );
}

/** 标题组:中文字距宽,下面一行很小的英文,金色短线隔开 */
export function FinHeading({ t, at, out, zh, en, size = 54, kit, align = "center" }: { t: number; at: number; out: number; zh: string; en?: string; size?: number; kit?: FinKit; align?: "center" | "left" }) {
  const k = eOut(prog(t, at, 0.7));
  if (!zh && !en) return null;
  const sans = kit?.sans ?? FIN_SANS;
  const num = kit?.num ?? FIN_NUM;
  return (
    <div style={{ textAlign: align, opacity: f2(k * (1 - out)), transform: `translateY(${f2((1 - k) * 26)}px)` }}>
      {zh && <div style={{ font: `${kit?.zhWeight ?? 600} ${size}px ${sans}`, letterSpacing: ".2em", marginRight: "-.2em", color: FIN_INK }}>{zh}</div>}
      {en && <div style={{ font: `500 ${Math.round(size * 0.3)}px ${num}`, letterSpacing: ".28em", color: kit?.line ?? FIN_GOLD, marginTop: 10, textTransform: "uppercase" }}>{en}</div>}
    </div>
  );
}

/* ---- 定制层:后面每张卡都走这一套 ---- */

const opt = (rec: Record<string, { label: string }>) => [{ label: "跟随整套", value: "" }, ...Object.entries(rec).map(([value, v]) => ({ label: v.label, value }))];
const sel = (key: string, label: string, options: { label: string; value: string }[]) => ({ key, label, type: "select" as const, presetRole: "style" as const, options });
const SHAPES = [["柔角", "soft"], ["直角", "sharp"], ["大圆角", "round"], ["切角", "cut"], ["胶囊", "pill"]].map(([label, value]) => ({ label, value }));
const MATERIALS = [["细网格", "grid"], ["胶片颗粒", "grain"], ["毛玻璃", "glass"], ["蓝图线框", "blueprint"], ["石板", "slate"], ["纯平", "plain"]].map(([label, value]) => ({ label, value }));
const follow = (o: { label: string; value: string }[]) => [{ label: "跟随整套", value: "" }, ...o];

export const FIN_STYLE_DEFAULTS = {
  recipe: "", hue: "", font: "", material: "", panelShape: "", layout: "",
  colorA: "", colorB: "", colorHi: "", colorLine: "",
  titleSize: 100, itemSize: 100, seed: 1,
};
/** 满屏卡再加这组:内容块整体的位置和大小 */
export const FIN_CONTENT_DEFAULTS = { contentX: 0, contentY: 0, contentScale: 100 };
export const FIN_PIP_DEFAULTS = { pipShape: "", pipIn: "", pipOut: "", pipCorner: "", pipSize: 100, pipDX: 0, pipDY: 0 };

/** layouts 三项依次对应配方的版式倾向:舞台型、编辑型、密集型 */
export function finStyleControls(layouts: { label: string; value: string }[]) {
  return [
    sel("recipe", "风格配方", [{ label: "跟随整片", value: "" }, ...FIN_RECIPES.map((r) => ({ label: `${r.label}(${r.note})`, value: r.id }))]),
    sel("layout", "版式", follow(layouts)),
    sel("hue", "配色", [...opt(FIN_HUES), { label: "自定义(用下面四个色)", value: "custom" }]),
    sel("font", "字体", opt(FIN_FONTS)),
    sel("material", "材质", follow(MATERIALS)),
    sel("panelShape", "面板形状", follow(SHAPES)),
    { key: "titleSize", label: "标题字号", type: "range" as const, min: 50, max: 200, step: 5, unit: "%", presetRole: "style" as const },
    { key: "itemSize", label: "内容字号", type: "range" as const, min: 50, max: 200, step: 5, unit: "%", presetRole: "style" as const },
    { key: "seed", label: "手工随机码(换个数,细节就变)", type: "range" as const, min: 0, max: 999, step: 1, presetRole: "style" as const },
    { key: "colorA", label: "自定义 · 面板色一", type: "color" as const, presetRole: "style" as const },
    { key: "colorB", label: "自定义 · 面板色二", type: "color" as const, presetRole: "style" as const },
    { key: "colorHi", label: "自定义 · 高亮色", type: "color" as const, presetRole: "style" as const },
    { key: "colorLine", label: "自定义 · 细线色", type: "color" as const, presetRole: "style" as const },
  ];
}
export const FIN_CONTENT_CONTROLS = [
  { key: "contentX", label: "内容水平位置", type: "range" as const, min: -800, max: 800, step: 5, unit: "px", presetRole: "style" as const },
  { key: "contentY", label: "内容垂直位置", type: "range" as const, min: -800, max: 800, step: 5, unit: "px", presetRole: "style" as const },
  { key: "contentScale", label: "内容大小", type: "range" as const, min: 50, max: 180, step: 5, unit: "%", presetRole: "style" as const },
];
const PIP_MOTION = [{ label: "连续缩放", value: "shrink" }, { label: "弹出", value: "pop" }, { label: "滑动", value: "slide" }];
export const FIN_PIP_CONTROLS = [
  sel("pipShape", "头像造型", follow([{ label: "圆形细白圈", value: "circle" }, { label: "方形金边", value: "square" }, { label: "竖长条金边", value: "strip" }, { label: "无框柔边", value: "soft" }, { label: "不要头像", value: "none" }])),
  sel("pipIn", "头像入场", follow(PIP_MOTION)),
  sel("pipOut", "头像退场", follow(PIP_MOTION)),
  sel("pipCorner", "头像角落", [{ label: "自动", value: "" }, { label: "左上", value: "tl" }, { label: "右上", value: "tr" }, { label: "左下", value: "bl" }, { label: "右下", value: "br" }]),
  { key: "pipSize", label: "头像大小", type: "range" as const, min: 40, max: 240, step: 5, unit: "%", presetRole: "style" as const },
  { key: "pipDX", label: "头像水平微调(画布上也能拖)", type: "range" as const, min: -1920, max: 1920, step: 1, unit: "px", presetRole: "style" as const },
  { key: "pipDY", label: "头像垂直微调(画布上也能拖)", type: "range" as const, min: -1920, max: 1920, step: 1, unit: "px", presetRole: "style" as const },
];

export interface FinKit {
  /** t:进场秒数(跟「动画速度」);rt:没换算的真实秒(口播窗、小头像几何、退场用);D:卡长 */
  t: number; rt: number; D: number; V: boolean; W: number; H: number; seed: number;
  theme: FinResolved; a: string; b: string; hi: string; line: string; ink: string;
  sans: string; num: string; zhWeight: number; numWeight: number; material: string;
  /** 手工随机码取值:r("名字", 下限, 上限) */
  r: (salt: string, lo?: number, hi?: number) => number;
  /** 由随机码决定相位和快慢的摆动 */
  sway: (salt: string, amp: number, speed?: number) => number;
  title: (px: number) => number;
  item: (px: number) => number;
  /** 从三个版式里选一个:本卡选的优先,否则看配方的版式倾向 */
  layout: <T extends string>(list: readonly [T, T, T]) => T;
  /** 内容块的位置大小,套在 fin-lens 上 */
  lens: (opacity: number) => CSSProperties;
  /** 面板外观:材质 + 形状。focus 0~1 */
  panel: (focus?: number) => CSSProperties;
  /** 大面积底板:只带一点主色的近黑,不抢内容。panel 的强渐变只适合小块(节点、牌子),铺大了像 PPT */
  sheet: (focus?: number) => CSSProperties;
  /** 退场进度 0~1:卡尾最后 dur 秒。单卡预览没有卡长,恒为 0 */
  out: (dur?: number) => number;
  /** 卡最后 0.3 秒的透明度:退场演完还留在画面上的东西(黑幕、空框)靠它收掉,不硬切 */
  tail: () => number;
  /** 叠加卡的安全区:横版在人的一侧,竖版在人的胸前以下,都不压脸 */
  zone: FinZone;
  /** 这张卡被拖动的距离:不该跟着走的层(压暗)用它抵消 */
  ox: number; oy: number;
  /** 这一刻前后有多少时刻同屏有运镜窗(0-1):压暗层据此渐隐,不压到窗里的人 */
  camK: number;
}

/** dir:1 = 内容在左、朝右长;-1 = 内容在右、朝左长 */
export interface FinZone { x: number; y: number; w: number; h: number; dir: 1 | -1; align: "left" | "right" }

const camShare = (trail: CamTrail | undefined) => (trail ? trail.filter(Boolean).length / trail.length : 0);

/** 卡片开头一行拿齐:时钟、画幅、配色字体材质、随机码、字号、版式 */
export function useLinKit(params: Record<string, unknown>, playToken: number, speed: FinSpeedOpts = {}): FinKit {
  const stage = useStageSize();
  const { t, rt, D } = useLinClock(params as { __t?: number; __start?: number; __end?: number }, playToken, speed);
  const theme = resolveLinTheme(params);
  const seed = Number(params.seed) || 0;
  const r = finRand(seed);
  const { a, b, hi, line } = theme.palette;
  const f = FIN_FONTS[theme.font];
  const pct = (v: unknown) => Math.max(0.3, (Number(v) || 100) / 100);
  return {
    t, rt, D, V: stage.h > stage.w, W: stage.w, H: stage.h, seed, theme, a, b, hi, line, ink: FIN_INK,
    sans: f.sans, num: f.num, zhWeight: f.zhWeight, numWeight: f.numWeight, material: theme.material, r,
    sway: (salt, amp, speed = 0.4) => amp * Math.sin(t * speed * r(`${salt}-s`, 0.75, 1.25) + r(`${salt}-p`, 0, Math.PI * 2)),
    title: (px) => Math.round(px * pct(params.titleSize)),
    item: (px) => Math.round(px * pct(params.itemSize)),
    layout: (list) => finLayoutOf(params, list),
    lens: (opacity) => ({
      opacity: f2(opacity),
      transform: `translate(${Number(params.contentX) || 0}px,${Number(params.contentY) || 0}px) scale(${pct(params.contentScale)})`,
    }),
    panel: (focus = 0) => finPanelStyle(theme, focus),
    sheet: (focus = 0) => finSheetStyle(theme, focus),
    out: (dur = 0.6) => (Number.isFinite(D) ? eCam(cl((rt - (D - dur)) / dur)) : 0),
    tail: () => (Number.isFinite(D) ? 1 - cl((rt - (D - 0.3)) / 0.3) : 1),
    zone: finZone(params.side, stage.w, stage.h),
    ox: Number(params.offsetX) || 0, oy: Number(params.offsetY) || 0,
    camK: camShare(params.__camTrail as CamTrail | undefined),
  };
}

export function finZone(side: unknown, W: number, H: number): FinZone {
  // 11-02 放真人口播看过:横版人的头发到画面 31% 左右,横版素材裁成竖版时张嘴下唇到 1207
  if (H > W) return { x: 64, y: 1225, w: 860, h: 420, dir: 1, align: "left" };
  const w = Math.round(W * 0.275);
  return side === "right"
    ? { x: W - w - 72, y: 150, w, h: H - 300, dir: -1, align: "right" }
    : { x: 72, y: 150, w, h: H - 300, dir: 1, align: "left" };
}

/* ---- 叠加卡(不盖人)的外壳:一行拿到位置拖动、人的哪一侧 ---- */

export const FIN_OVERLAY_DEFAULTS = { ...FIN_STYLE_DEFAULTS, side: "left", ...OFFSET_DEFAULTS };

export function finOverlayControls(layouts: { label: string; value: string }[]) {
  return [
    { key: "side", label: "放在人的哪一侧(只影响横版)", type: "select" as const, presetRole: "style" as const, options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }] },
    ...finStyleControls(layouts),
    ...OFFSET_CONTROLS,
  ];
}

/** 叠加卡根节点。子元素自己定位,要拖动的那块挂 finDrag */
const FinUnmove = createContext("");

/** 所有可拖块(.fin-drag)的版面框,不含入退场的 transform,所以不随动画抖 */
function dragBox(root: HTMLElement): Rect | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (el: HTMLElement) => {
    let x = 0, y = 0;
    for (let n: HTMLElement | null = el; n && n !== root; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + el.offsetWidth); y1 = Math.max(y1, y + el.offsetHeight);
  };
  root.querySelectorAll<HTMLElement>(".fin-drag").forEach((el) => {
    // 1×1 的拖动锚点:真正的内容是它定位出去的子元素
    if (el.offsetWidth > 4) add(el);
    else Array.from(el.children).forEach((c) => { if (c instanceof HTMLElement) add(c); });
  });
  return x1 > x0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

/**
 * fixed:字幕自己算位置,不走这里的让位。指向类卡传 params={{}},目标点不能跟着挪,也不让。
 * 其余叠加卡同屏有运镜窗或字幕时整块让开;用户拖过的听用户的。
 */
export function FinOverlay({ kit, params, children, fixed, opacity }: { kit: FinKit; params: { offsetX?: number; offsetY?: number; __camTrail?: unknown; __capBox?: unknown }; children: ReactNode; fixed?: boolean; opacity?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Rect | null>(null);
  const scene = !fixed && !kit.ox && !kit.oy && !!(params.__camTrail || params.__capBox);
  useLayoutEffect(() => {
    if (!scene || !ref.current) return;
    const b = dragBox(ref.current);
    if (b && (!box || b.x !== box.x || b.y !== box.y || b.w !== box.w || b.h !== box.h)) setBox(b);
  });
  const m = scene && box ? blockMove(params, { w: kit.W, h: kit.H }, box) : NO_MOVE;
  const moved = !isNoMove(m);
  const crossing = scene && box ? moveFade(params.__camTrail as CamTrail | undefined, { w: kit.W, h: kit.H }, box) : 1;
  const unmove = moved ? `scale(${(1 / m.k).toFixed(4)}) translate(${f2(-m.dx)}px,${f2(-m.dy)}px)` : "";
  return (
    <div className="hud fin-free" style={{ width: kit.W, height: kit.H, pointerEvents: "none", zIndex: fixed ? 20 : 9 /* 运镜窗是 7,字幕和内容都压在窗上面 */, ...offsetVars(params), ...(opacity !== undefined ? { opacity: f2(opacity) } : {}) }}>
      <FinUnmove.Provider value={unmove}>
        <div ref={ref} style={{ position: "absolute", left: 0, top: 0, width: kit.W, height: kit.H, transformOrigin: "0 0", opacity: crossing < 1 ? f2(crossing) : undefined, transform: moved ? `translate(${f2(m.dx)}px,${f2(m.dy)}px) scale(${m.k.toFixed(3)})` : undefined }}>{children}</div>
      </FinUnmove.Provider>
    </div>
  );
}
export const finDrag = { "data-drag-x": "offsetX", "data-drag-y": "offsetY", "data-fx-role": "label" } as const;

/* ---- 指重点类的卡:目标点和说明都能拖,所以不走整卡偏移 ---- */

export const FIN_POINTER_DEFAULTS = { ...FIN_STYLE_DEFAULTS, targetX: 1500, targetY: 620, labelDX: 0, labelDY: 0 };
export function finPointerControls(layouts: { label: string; value: string }[]) {
  return [
    { key: "targetX", label: "目标水平位置(画布上也能拖)", type: "range" as const, min: 0, max: 1920, step: 1, unit: "px", presetRole: "style" as const },
    { key: "targetY", label: "目标垂直位置(画布上也能拖)", type: "range" as const, min: 0, max: 1920, step: 1, unit: "px", presetRole: "style" as const },
    { key: "labelDX", label: "说明水平微调(画布上也能拖)", type: "range" as const, min: -1000, max: 1000, step: 1, unit: "px", presetRole: "style" as const },
    { key: "labelDY", label: "说明垂直微调(画布上也能拖)", type: "range" as const, min: -1000, max: 1000, step: 1, unit: "px", presetRole: "style" as const },
    ...finStyleControls(layouts),
  ];
}
/** 目标点。默认值是按横版写的,竖版里超出画面时挪到胸前以下的安全区,不压脸 */
export function finTarget(params: Record<string, unknown>, W: number, H: number) {
  const x0 = Number(params.targetX), y0 = Number(params.targetY);
  const X = Number.isFinite(x0) ? x0 : W / 2, Y = Number.isFinite(y0) ? y0 : H / 2;
  const shifted = X > W && H > W;
  const x = shifted ? X - 700 : X, y = shifted ? Y + 670 : Y;
  return { x: Math.max(24, Math.min(W - 24, x)), y: Math.max(24, Math.min(H - 24, y)) };
}
/** 目标点周围轻轻压暗,到远处就没了,脸不跟着暗 */
export function FinSpot({ x, y, r, W, H, opacity }: { x: number; y: number; r: number; W: number; H: number; opacity: number }) {
  return <div className="fin-scrim" style={{ left: 0, top: 0, width: W, height: H, opacity: f2(opacity), background: `radial-gradient(circle at ${f2(x)}px ${f2(y)}px,transparent ${f2(r)}px,rgba(5,6,9,.34) ${f2(r * 1.3)}px,rgba(5,6,9,.2) ${f2(r * 1.9)}px,transparent ${f2(r * 2.8)}px)` }} />;
}

/** 素材格:图和视频都行,整张放下不裁(手机竖图也完整),空处用同一张虚化垫底。k > 1 时放大看 fx、fy 这个点(0~1)。没填素材就是一块空底,不画假图 */
export function FinMedia({ src, start, w, h, k = 1, fx = 0.5, fy = 0.5 }: { src: string; start: number; w: number; h: number; k?: number; fx?: number; fy?: number; kit?: FinKit }) {
  const iw = w * k, ih = h * k;
  const left = Math.min(0, Math.max(w - iw, w / 2 - fx * iw));
  const top = Math.min(0, Math.max(h - ih, h / 2 - fy * ih));
  return (
    <div style={{ position: "absolute", left, top, width: iw, height: ih }}>
      {src ? (
        <>
          <div className="fin-fitback"><MediaImg className="fin-cover" src={src} tStart={start} /></div>
          <MediaImg className="fin-fit" src={src} tStart={start} />
        </>
      ) : <div style={{ position: "absolute", inset: 0, background: "rgba(16,18,24,.92)" }} />}
    </div>
  );
}

/** 压暗层贴着画面铺:内容块让位缩小时它不跟着缩(否则露出硬边方框),同屏有运镜窗就渐隐 */
export function FinDim({ kit, children }: { kit: FinKit; children: ReactNode }) {
  const unmove = useContext(FinUnmove);
  return <div style={{ position: "absolute", left: 0, top: 0, width: kit.W, height: kit.H, transformOrigin: "0 0", transform: unmove || undefined, opacity: f2(1 - kit.camK) }}>{children}</div>;
}

/** 压暗人物一侧,字才站得住;只压安全区这一边,脸不变暗。贴着画面铺,卡被拖动时它不跟着走 */
export function FinScrim({ kit, opacity = 1 }: { kit: FinKit; opacity?: number }) {
  const { zone: z, W, H, V } = kit;
  const unmove = useContext(FinUnmove);
  const st: CSSProperties = V
    ? { left: 0, width: W, top: z.y - 110, height: H - z.y + 110, background: "linear-gradient(to top,rgba(5,6,9,.5) 58%,rgba(5,6,9,.4) 70%,rgba(5,6,9,.22) 84%,rgba(5,6,9,.06) 94%,transparent)" }
    : z.dir > 0
      ? { left: 0, top: 0, height: H, width: z.x + z.w + 120, background: "linear-gradient(to left,transparent,rgba(5,6,9,.08) 10%,rgba(5,6,9,.28) 22%,rgba(5,6,9,.5) 36%,rgba(5,6,9,.63) 50%,rgba(5,6,9,.66) 62%)" }
      : { left: z.x - 120, top: 0, height: H, width: W - z.x + 120, background: "linear-gradient(to right,transparent,rgba(5,6,9,.08) 10%,rgba(5,6,9,.28) 22%,rgba(5,6,9,.5) 36%,rgba(5,6,9,.63) 50%,rgba(5,6,9,.66) 62%)" };
  // 内容块让位时压暗层留在原地;同屏有运镜窗就渐隐,不把窗里的人压暗
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "0 0", transform: unmove || undefined }}>
      <div className="fin-scrim" style={{ ...st, opacity: f2(opacity * (1 - kit.camK)), transform: `translate(${-kit.ox}px,${-kit.oy}px)` }} />
    </div>
  );
}

function finSheetStyle(theme: FinResolved, focus: number): CSSProperties {
  const { a, line } = theme.palette;
  const radius = theme.panelShape === "sharp" || theme.panelShape === "cut" ? 2 : theme.panelShape === "soft" ? 8 : 22;
  return {
    borderRadius: radius,
    background: `linear-gradient(165deg,${a}${focus > 0.5 ? "4d" : "2e"},rgba(10,11,15,.9) 62%)`,
    border: `1px solid ${focus > 0.5 ? line : "rgba(245,240,228,.2)"}`,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.1),0 30px 70px rgba(0,0,0,.55)",
    ...(theme.material === "glass" ? { backdropFilter: "blur(16px)" } : {}),
  };
}

function finPanelStyle(theme: FinResolved, focus: number): CSSProperties {
  const { a, b, hi, line } = theme.palette;
  const edge = focus > 0.5 ? line : "rgba(245,240,228,.3)";
  const shape: CSSProperties =
    theme.panelShape === "sharp" ? { borderRadius: 0 }
      : theme.panelShape === "round" ? { borderRadius: 26 }
        : theme.panelShape === "pill" ? { borderRadius: 999 }
          : theme.panelShape === "cut" ? { borderRadius: 0, clipPath: "polygon(0 0,calc(100% - 22px) 0,100% 22px,100% 100%,22px 100%,0 calc(100% - 22px))" }
            : { borderRadius: 6 };
  const lift = `0 ${f2(24 + focus * 30)}px ${f2(44 + focus * 44)}px rgba(0,0,0,.65)`;
  switch (theme.material) {
    case "grain":
      return { ...shape, background: `linear-gradient(180deg,${b},#0d0c0b)`, border: `1px solid ${edge}`, boxShadow: lift };
    case "glass":
      return { ...shape, background: `linear-gradient(135deg,${a}66,rgba(255,255,255,.05))`, backdropFilter: "blur(14px)", border: `1px solid ${focus > 0.5 ? line : "rgba(255,255,255,.22)"}`, boxShadow: `inset 0 1px 0 rgba(255,255,255,.3),${lift}` };
    case "blueprint":
      return { ...shape, background: `${b}cc`, border: `1.5px solid ${focus > 0.5 ? hi : `${hi}55`}`, boxShadow: focus > 0.5 ? `0 0 26px ${hi}44` : "none" };
    case "slate":
      return { ...shape, background: "linear-gradient(180deg,#25272e,#14151a)", border: "1px solid rgba(255,255,255,.12)", borderLeft: `4px solid ${focus > 0.5 ? line : "rgba(245,240,228,.25)"}`, boxShadow: lift };
    case "plain":
      return { ...shape, background: focus > 0.5 ? a : b, border: "none", boxShadow: "none" };
    default:
      return { ...shape, background: `linear-gradient(112deg,${a},${b})`, border: `1.5px solid ${edge}`, boxShadow: `inset 0 1.5px 0 rgba(255,255,255,.28),0 7px 0 rgba(0,0,0,.55),${lift}` };
  }
}

/**
 * 小头像:导出时卡里自己画真口播,预览时口播由画布按 def.pipAt 挪过来,这里只画描边和拖动把手。
 * 几何和 def.pipAt 是同一个函数(finPip),圆角、羽化、透明度三边一致。
 */
export function FinPip({ kit, params, side, src }: { kit: FinKit; params: Record<string, unknown>; side: "left" | "right"; src?: string }) {
  const total = Number.isFinite(kit.D) ? kit.D : Infinity;
  // 头像几何按真实秒:和 def.pipAt 同一个函数,预览和导出才对得上
  const g = finPip(params, kit.W, kit.H, kit.rt, total, side);
  const box: CSSProperties = { left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r };
  const video: CSSProperties = {
    ...box,
    ...(g.opacity !== undefined ? { opacity: f2(g.opacity) } : {}),
    ...(g.mask ? { maskImage: g.mask, WebkitMaskImage: g.mask } : {}),
  };
  const framed = g.shape === "circle" || g.shape === "square" || g.shape === "strip";
  const seen = prog(g.dock, 0.7, 0.3) * (g.opacity ?? 1);
  return (
    <>
      {IS_EXPORT && src && <FxVideo className="fin-cam" src={src} tStart={0} style={video} />}
      {framed && seen > 0 && (
        <div
          className="fin-pipframe" data-shape={g.shape}
          style={{ ...box, opacity: f2(seen), ["--lin-line" as string]: kit.line, ["--lin-ink" as string]: kit.ink }}
        />
      )}
      {!IS_EXPORT && g.dock > 0.9 && g.shape !== "none" && (
        <div className="fin-piphandle" data-drag-x="pipDX" data-drag-y="pipDY" style={box} />
      )}
    </>
  );
}

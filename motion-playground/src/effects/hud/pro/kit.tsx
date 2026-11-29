import { useContext, type CSSProperties, type ReactNode } from "react";
import { stageGeom } from "../../../stage";
import { commonValues, parseCardNumber, splitLabelNumber, type CardNumber } from "../../cardNumber";
import { FxSpeedContext } from "../../useAnimation";
import { parseRecipe, resolveTokens } from "../../styleRecipe";
import { useCardElapsed } from "../useTimelineTime";
import { PRO_BASE, PRO_RECIPES, type ProCarrier, type ProHue, type ProMaterial, type ProShape, type ProTone } from "./recipes";

export const cl = (v: number) => Math.max(0, Math.min(1, v));
export const prog = (t: number, a: number, dur: number) => cl((t - a) / dur);
export const eOut = (x: number) => 1 - Math.pow(1 - x, 4);
export const eIn = (x: number) => x * x * x;
export const eInOut = (x: number) => x * x * (3 - 2 * x);
/** 轻微过冲:有弹性,但不跳 */
export const eSoft = (x: number) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
export const f2 = (v: number) => v.toFixed(2);

export const SERIF = '"Songti SC","Noto Serif SC","Source Han Serif SC","STSong",SimSun,serif';
export const SANS = "var(--hud-font, sans-serif)";
export const NUM = 'Baskerville,Georgia,"Songti SC",serif';

/** 文字靠什么立在画面上。scrim 压暗(默认)/ fog 雾面 / plate 立体底板 / behind 线条穿到人身后(要抠像) */
export type ProSide = "left" | "right";

export const CARRIER_CONTROL = {
  key: "carrier", label: "托底方式", type: "select" as const, presetRole: "style" as const,
  options: [
    { label: "跟随配方", value: "" },
    { label: "无底板 · 一侧压暗", value: "scrim" },
    { label: "无底板 · 雾面(亮画面用)", value: "fog" },
    { label: "立体底板(背景很乱时用)", value: "plate" },
    { label: "线条穿到人身后(要抠像)", value: "behind" },
  ],
};
export const SIDE_CONTROL = {
  key: "side", label: "放在人的哪边", type: "select" as const,
  options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
};

/**
 * 色调(章色):托底、细线、小字都带它,按章换底色靠这里。wash 不能太黑,不然窄托底上看不出色相;
 * 也不能太亮,亮背景上字要站得住(压暗浓度见 stageSpec)。想要别的颜色走 accentColor、popColor
 */
const HUES: Record<ProHue, { wash: string; solid: string; acc: string; deep: string; sub: string; lineRgb: string }> = {
  navy: { wash: "12,30,62", solid: "#14233c", acc: "#A9BDD4", deep: "#1F3A5F", sub: "#CFD8E2", lineRgb: "169,189,212" },
  wine: { wash: "58,14,26", solid: "#4f1720", acc: "#D9B8B0", deep: "#7A1F2B", sub: "#E6D2CE", lineRgb: "217,184,176" },
  ochre: { wash: "54,34,10", solid: "#47321a", acc: "#D8C7AC", deep: "#6E4F22", sub: "#E6DAC6", lineRgb: "216,199,172" },
  forest: { wash: "8,44,36", solid: "#123a32", acc: "#A9C4B6", deep: "#1C4A40", sub: "#CDDCD4", lineRgb: "169,196,182" },
  charcoal: { wash: "20,21,25", solid: "#1c1d21", acc: "#BDB9AF", deep: "#3A3D44", sub: "#D2D0CA", lineRgb: "189,185,175" },
};
export const HUE_CONTROL = {
  key: "hue", label: "色调", type: "select" as const, presetRole: "style" as const,
  options: [
    { label: "跟随配方", value: "" },
    { label: "藏青", value: "navy" }, { label: "酒红", value: "wine" }, { label: "赭石", value: "ochre" },
    { label: "炭黑", value: "charcoal" }, { label: "墨绿", value: "forest" },
  ],
};
export const ACCENT_CONTROL = { key: "accentColor", label: "强调色(可换成品牌色)", type: "color" as const, presetRole: "style" as const };
export const POP_CONTROL = { key: "popColor", label: "重点色(大数字、结论、当前项;留空是暖金)", type: "color" as const, presetRole: "style" as const };
export const TYPE_CONTROL = {
  key: "typeface", label: "标题字体", type: "select" as const, presetRole: "style" as const,
  options: [{ label: "跟随配方", value: "" }, { label: "宋体(庄重)", value: "serif" }, { label: "黑体(现代)", value: "sans" }],
};
/** 换色和换字的通用控件 + 默认值,每张卡都带上 */
export const LOOK_CONTROLS = [HUE_CONTROL, POP_CONTROL, ACCENT_CONTROL, TYPE_CONTROL];
export const LOOK_DEFAULTS = { hue: "" as ProHue | "", popColor: "", accentColor: "", typeface: "" as "serif" | "sans" | "" };
export interface ProLook { hue?: ProHue | ""; accentColor?: string; popColor?: string; typeface?: "serif" | "sans" | "" }
export const titleFont = (p: ProLook) => (p.typeface === "sans" ? SANS : SERIF);

/** 修订、风险、过线这类「出问题」的语义色,不跟强调色走,换色调也还是一眼能认 */
const MARK = { light: "#A8322A", dark: "#E0806F" };
/** 重点色默认暖金。深底 / 浅底各一个,浅底那个在象牙白上对比度 6 以上。每张卡只落在一两处真正的重点上,其余仍米白 */
export const PRO_GOLD = { dark: "#D9B672", light: "#74541A" };

export const proPalette = (carrier: ProCarrier, p: ProLook = {}) => {
  const hue = HUES[(p.hue || "navy") as ProHue] ?? HUES.navy;
  const accent = p.accentColor || undefined;
  const pop = p.popColor || undefined;
  return carrier === "fog"
    ? { ink: hue.solid, sub: `color-mix(in srgb,${hue.solid} 82%,#F3EFE5)`, acc: accent ?? hue.deep, pop: pop ?? PRO_GOLD.light, line: `color-mix(in srgb,${hue.deep} 30%,transparent)`, mark: MARK.light, onMark: "#F3EFE5", onAcc: "#F3EFE5", onPop: "#F3EFE5", wash: "246,243,235", solid: hue.solid }
    : { ink: "#F3EFE5", sub: hue.sub, acc: accent ?? hue.acc, pop: pop ?? PRO_GOLD.dark, line: `rgba(${hue.lineRgb},.42)`, mark: MARK.dark, onMark: "#F3EFE5", onAcc: hue.solid, onPop: hue.solid, wash: hue.wash, solid: hue.solid };
};

export function depth(t: number, at: number, z: number, out: number, fade = 1): CSSProperties {
  const k = eSoft(prog(t, at, 0.7));
  return { opacity: f2(cl((t - at) / 0.3) * (1 - out) * fade), transform: `translateZ(${f2((1 - k) * -520 + z)}px)` };
}

export interface ProNumRow {
  name: string; ev: string; raw: string; num: CardNumber | null;
  /** 能和别的行比的值;读不出或比不了是 false,value 记 0,不许当真数画长度 */
  known: boolean; value: number; dec: number;
  /** 写法里自带单位或百分号,不要再接「单位」参数 */
  own: boolean;
  /** 显示的字:纯数字按进度滚,带单位或换算过的直接显示原文 */
  text: (e?: number) => string;
}
const proPlain = (raw: string) => /^[+\-−]?[\d,]*(\.\d+)?$/.test(raw.normalize("NFKC"));
/**
 * 「名字,数值」列表统一走这里(见 cardNumber.ts):1,200 读得对,单位不同能换算才比,比不了的 known = false。
 * 超过 max 的并进最后一行:sum 单位一样才加,last 取最后一个;都不成就只留原文、不画。withEv:每行末尾可带一段说明。
 * same:所有行都读得出且单位相同,这时才可以加总、才可以把 value 当显示的数。
 */
export function proNumbers(s: unknown, max: number, opt: { how: "sum" | "last"; withEv?: boolean }) {
  let rows = String(s ?? "").split(/[|｜\n]/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const r = splitLabelNumber(l);
    if (r.num || !opt.withEv) return { name: r.label, raw: r.raw, num: r.num, ev: "" };
    const cut = Math.max(l.lastIndexOf(","), l.lastIndexOf("，"));
    const r2 = cut > 0 ? splitLabelNumber(l.slice(0, cut)) : null;
    return r2?.num ? { name: r2.label, raw: r2.raw, num: r2.num, ev: l.slice(cut + 1).trim() } : { name: r.label, raw: r.raw, num: null, ev: "" };
  });
  const key = (n: CardNumber | null) => (n ? `${n.percent ? "%" : ""}|${n.unit}` : null);
  if (rows.length > max) {
    const rest = rows.slice(max - 1);
    const name = rest.map((r) => r.name).join("、");
    const ev = rest.map((r) => r.ev).filter(Boolean).join("、");
    const canSum = rest.every((r) => r.num && key(r.num) === key(rest[0].num));
    const lastRow = rest[rest.length - 1];
    let merged = { name, ev, raw: rest.map((r) => r.raw).filter(Boolean).join("、"), num: null as CardNumber | null };
    if (opt.how === "last") merged = { name, ev, raw: lastRow.raw, num: lastRow.num };
    else if (canSum) {
      const total = rest.reduce((a, r) => a + r.num!.value, 0);
      const d = Math.max(0, ...rest.map((r) => /\.(\d+)/.exec(r.raw)?.[1].length ?? 0));
      const raw = `${total.toFixed(d)}${rest[0].num!.percent ? "%" : rest[0].num!.unit}`;
      merged = { name, ev, raw, num: parseCardNumber(raw) };
    }
    rows = [...rows.slice(0, max - 1), merged];
  }
  const same = rows.length > 0 && rows.every((r) => r.num && key(r.num) === key(rows[0].num));
  const common = same ? rows.map((r) => r.num!.value) : commonValues(rows.map((r) => r.num));
  const list: ProNumRow[] = rows.map((r, i) => {
    const v = common[i];
    const plain = !!r.num && proPlain(r.raw);
    const dec = /\.(\d+)/.exec(r.raw)?.[1].length ?? 0;
    return {
      ...r, known: v != null, value: v ?? 0, dec, own: !!r.num && (!!r.num.unit || r.num.percent),
      text: (e = 1) => (plain && e < 1 ? (r.num!.value * e).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: r.raw.includes(",") }) : r.raw),
    };
  });
  return { rows: list, same, dropped: list.filter((r) => !r.known).map((r) => r.name) };
}

export const bandWash = (wash: string, a: number, vertical: boolean) => vertical
  ? `linear-gradient(180deg,rgba(${wash},${f2(0.92 * a)}) 0%,rgba(${wash},${f2(0.82 * a)}) 42%,rgba(${wash},0) 50%)`
  : `linear-gradient(0deg,rgba(${wash},${f2(0.94 * a)}) 0%,rgba(${wash},${f2(0.84 * a)}) 30%,rgba(${wash},0) 42%)`;

/** 一侧托底的渐变。站在人一侧、竖版站上半屏都用它 */
export function sideWash(carrier: ProCarrier, wash: string, a: number, side: ProSide, vertical: boolean) {
  const dir = side === "left" ? 90 : 270;
  if (carrier === "plate") return "none";
  if (vertical) return bandWash(wash, a, true);
  return carrier === "fog"
    ? `linear-gradient(${dir}deg,rgba(${wash},${f2(0.96 * a)}) 0%,rgba(${wash},${f2(0.9 * a)}) 24%,rgba(${wash},${f2(0.6 * a)}) 30%,rgba(${wash},0) 35%)`
    : `linear-gradient(${dir}deg,rgba(${wash},${f2(0.9 * a)}) 0%,rgba(${wash},${f2(0.78 * a)}) 28%,rgba(${wash},0) 54%)`;
}

export interface ProCommon extends ProLook {
  recipe?: string;
  recipeData?: unknown;
  carrier?: ProCarrier | "";
  tone?: ProTone | "";
  layout?: string;
  material?: ProMaterial | "";
  shape?: ProShape | "";
  titleSize?: number;
  itemSize?: number;
  seed?: string | number;
  __start?: number;
  __end?: number;
  __t?: number;
}

/* ---- 随机码:只动整体的细节,不动单行,所以不会歪乱 ---- */
export interface ProVary {
  /** 漂移起点(圈)、方向、幅度倍数 */
  phase: number; swayDir: 1 | -1; swayK: number;
  /** 整块倾角增减(度)、上下错位(px)、小字字距增量(em)、细线粗细(px)、行距倍数 */
  tilt: number; nudge: number; tracking: number; rule: number; lead: number;
  /** 第 i 个元素的进场错后(秒),整体节奏变,先后次序不变 */
  delay: (i: number) => number;
}
export const NO_VARY: ProVary = { phase: 0, swayDir: 1, swayK: 1, tilt: 0, nudge: 0, tracking: 0, rule: 2, lead: 1, delay: () => 0 };

/** 同样的输入永远得到同样的数,0~1 */
function hash01(seed: number, text: string, salt: number) {
  let h = (seed * 2654435761 + salt * 40503) >>> 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 2654435761) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 1540483477) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
export function proVary(seed: number, id: string): ProVary {
  if (!seed) return NO_VARY;
  const r = (salt: number) => hash01(seed, id, salt);
  const beat = 0.02 + r(9) * 0.05;
  return {
    phase: r(1), swayDir: r(2) < 0.5 ? 1 : -1, swayK: 0.7 + r(3) * 0.6,
    tilt: (r(4) - 0.5) * 7, nudge: Math.round((r(5) - 0.5) * 56), tracking: (r(6) - 0.5) * 0.14,
    rule: 1.5 + r(7) * 1.5, lead: 0.96 + r(8) * 0.1, delay: (i) => i * beat,
  };
}

export const MATERIAL_CONTROL = {
  key: "material", label: "材质", type: "select" as const, presetRole: "style" as const,
  options: [{ label: "跟随配方", value: "" }, { label: "哑光实色", value: "matte" }, { label: "细线框", value: "hairline" }, { label: "半透面", value: "sheer" }],
};
export const SHAPE_CONTROL = {
  key: "shape", label: "形状(小标题和底板)", type: "select" as const, presetRole: "style" as const,
  options: [{ label: "跟随配方", value: "" }, { label: "直角,小标题不加框", value: "square" }, { label: "圆角", value: "soft" }, { label: "切角", value: "bevel" }],
};
const SIZE_CONTROLS = [
  { key: "titleSize", label: "大字字号", type: "range" as const, min: 60, max: 160, step: 5, unit: "%", presetRole: "style" as const },
  { key: "itemSize", label: "小字字号", type: "range" as const, min: 70, max: 150, step: 5, unit: "%", presetRole: "style" as const },
];
const RECIPE_CONTROL = {
  key: "recipe", label: "风格配方", type: "select" as const, presetRole: "style" as const,
  options: [{ label: "默认配方", value: "" }, ...PRO_RECIPES.map((r) => ({ label: `${r.label} · ${r.note}`, value: r.id }))],
};
const SEED_CONTROL = { key: "seed", label: "随机码(填数字改变细节,同一个数字结果不变)", type: "text" as const, presetRole: "style" as const };

/** 这张卡的全部样式控件。base 选 carrier(叠在人身上)或 tone(全屏)。layouts 第一个是默认版式 */
export function proControls(layouts: readonly { label: string; value: string }[]) {
  return [
    RECIPE_CONTROL,
    CARRIER_CONTROL,
    { key: "layout", label: "版式", type: "select" as const, presetRole: "style" as const, options: [{ label: "跟随配方", value: "" }, ...layouts] },
    ...LOOK_CONTROLS, MATERIAL_CONTROL, SHAPE_CONTROL, ...SIZE_CONTROLS, SEED_CONTROL,
  ];
}
export const proDefaults = () => ({
  carrier: "" as ProCarrier | "",
  recipe: "", layout: "", ...LOOK_DEFAULTS, material: "" as ProMaterial | "", shape: "" as ProShape | "", titleSize: 100, itemSize: 100, seed: "",
});

/* ---- 材质和形状 ---- */
const BEVEL = "polygon(18px 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%,0 18px)";
export const shapeCss = (shape: ProShape, radius = 16): CSSProperties =>
  shape === "soft" ? { borderRadius: radius } : shape === "bevel" ? { clipPath: BEVEL } : {};

/** 立体底板:carrier 是 plate 时放在卡内容最前面 */
export function ProPlate({ t, out, color, line, material, shape }: { t: number; out: number; color: string; line: string; material: ProMaterial; shape: ProShape }) {
  const face: CSSProperties =
    material === "hairline"
      ? { background: `color-mix(in srgb,${color} 58%,transparent)`, boxShadow: `inset 0 0 0 2px ${line}` }
      : material === "sheer"
        ? { background: `color-mix(in srgb,${color} 74%,transparent)`, boxShadow: "none" }
        : { background: color };
  return (
    <div
      className="pro-plate"
      style={{ ...face, ...shapeCss(shape, 24), opacity: f2(cl((t - 0.1) / 0.3) * (1 - out)), transform: `translateZ(${f2((1 - eOut(prog(t, 0.1, 0.8))) * -700)}px)` }}
    />
  );
}

/** 小标题:直角是纯文字;圆角是细框;切角是实色块 */
export function ProLabel({ text, shape, color, ink, font, tracking, style }: { text?: string; shape: ProShape; color: string; ink: string; font: string; tracking: number; style?: CSSProperties }) {
  if (!text) return null;
  const chip: CSSProperties =
    shape === "soft"
      ? { display: "inline-block", padding: ".22em .8em", border: `1.5px solid ${color}`, borderRadius: 99, color }
      : shape === "bevel"
        ? { display: "inline-block", padding: ".22em .8em", background: color, color: ink, clipPath: "polygon(.5em 0,100% 0,100% calc(100% - .5em),calc(100% - .5em) 100%,0 100%,0 .5em)" }
        : { color };
  return <div style={{ font, letterSpacing: `${f2(0.16 + tracking)}em`, whiteSpace: "nowrap", ...style }}><span style={chip}>{text}</span></div>;
}

export const proTextW = (s: string, size: number, tracking = 0) =>
  [...s].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2e7f ? 1 : 0.58) + tracking, 0) * size;

/** 长文案缩字号放进 room 宽度,最多缩到 min 倍,导出逐帧确定 */
export const proFit = (s: string | undefined, px: number, room: number, min = 0.5) =>
  Math.floor(Math.max(px * min, Math.min(px, room / Math.max(0.01, proTextW(s ?? "", 1)))));

export function usePro<L extends string>(params: ProCommon, id: string, layouts: readonly L[], playToken: number) {
  const elapsed = useCardElapsed(params, playToken);
  const speed = useContext(FxSpeedContext);
  const duration = params.__end === undefined ? Infinity : Math.max(0, params.__end - (params.__start ?? 0));
  const own = parseRecipe(params.recipeData, "pro") ?? PRO_RECIPES.find((recipe) => recipe.id === params.recipe);
  const tokens = resolveTokens(PRO_BASE, undefined, own, {
    hue: params.hue, accentColor: params.accentColor, popColor: params.popColor || params.accentColor,
    typeface: params.typeface, material: params.material, shape: params.shape,
    carrier: params.carrier, tone: params.tone, seed: Number(params.seed) || undefined,
  });
  const exit = (seconds: number) => {
    const window = Math.min(seconds, duration / 4);
    const lead = Math.min(0.08, duration / 8);
    return Number.isFinite(duration) && window > 0 ? eIn(prog(elapsed, duration - lead - window, window)) : 0;
  };
  return {
    t: elapsed * speed, exit,
    look: {
      hue: tokens.hue as ProHue, accentColor: tokens.accentColor,
      popColor: tokens.popColor, typeface: tokens.typeface as ProLook["typeface"],
    },
    carrier: tokens.carrier as ProCarrier,
    material: tokens.material as ProMaterial,
    shape: tokens.shape as ProShape,
    layout: layouts.find((layout) => layout === params.layout) ?? layouts[Number(tokens.arrange) % layouts.length] ?? layouts[0],
    v: proVary(Number(tokens.seed), id),
    titleK: (Number(params.titleSize) || 100) / 100,
    itemK: (Number(params.itemSize) || 100) / 100,
  };
}

/** 将作者版图表坐标放进一个可由 K 测量、拖动与适配安全区的内容框。 */
export function ProField({ vars, land, wash, perspective, origin, left, children }: {
  vars: CSSProperties;
  land: string;
  wash: string;
  perspective?: number;
  origin?: string;
  left: boolean;
  children: ReactNode;
}) {
  const { sw, sh, vertical, edge, minLeftX, topEdge } = stageGeom();
  const speed = useContext(FxSpeedContext);
  const width = vertical ? sw : sw - minLeftX + edge;
  const sourceX = vertical || left ? 0 : sw - width;
  // 纵向截取的是柱图原始设计自身的内容框，实际落位交给 K 的竖屏布局层。
  const sourceY = vertical ? 132 : 0;
  const height = vertical ? 848 : sh;
  const anchor = vertical ? "top-left" : left ? "left" : "right";
  return (
    <div className={`hud hud-anchor hud-anchor--${anchor} pro-bars-field`}
      data-land={f2(Number(land) / speed)}
      style={{ ...vars, width, height: Math.min(height, sh - (vertical ? topEdge : 0)) }}>
      <div className="pro-bars-plane" style={{ left: -sourceX, top: -sourceY, width: sw, height: sh, background: wash, perspective, perspectiveOrigin: origin }}>
        {children}
      </div>
    </div>
  );
}

import { commonValues, parseCardNumber, splitLabelNumber, type CardNumber } from "../../cardNumber";
import { createContext, createElement, useContext, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { stageSize, useStageRatio, useStageSize } from "../../../stage";
import { useCardElapsed } from "../useTimelineTime";
import { createSpeedClock } from "../speedClock";
import { FxVideo } from "../MediaImg";
import { parseRecipe, resolveTokens } from "../../styleRecipe";
import { camFrameTimes, camMoveTo } from "../libraryCamGeom";
import { getDocStyleKit } from "../../../overlay/docStyleKits";
import { PRO_STAGE, proWashCss, proWashLevel } from "./stageSpec";
import { PRO_BOX, PRO_NOTE } from "./stageBox";
import { barMove, blockMove, camFocus, hitRect, NO_MOVE, smoothMove, type AvoidScene, type Move, type Rect } from "../../stageAvoid";
import { PRO_BASE, PRO_RECIPES, type ProCarrier, type ProHue, type ProMaterial, type ProShape, type ProTone } from "./recipes";

export type { ProCarrier, ProHue, ProMaterial, ProShape, ProTone };

/** 专业风公共件。不用平贴的框:文字站在有景深的空间里,靠画面一侧压暗或起雾托住。全部按时间 t 算 */

export const cl = (v: number) => Math.max(0, Math.min(1, v));
export const prog = (t: number, a: number, dur: number) => cl((t - a) / dur);
export const eOut = (x: number) => 1 - Math.pow(1 - x, 4);
export const eIn = (x: number) => x * x * x;
export const eInOut = (x: number) => x * x * (3 - 2 * x);
/** 轻微过冲:有弹性,但不跳 */
export const eSoft = (x: number) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
export const f2 = (v: number) => v.toFixed(2);

export const SERIF = '"Songti SC","Noto Serif SC","Source Han Serif SC","STSong",SimSun,serif';
export const SANS = '"PingFang SC","Microsoft YaHei",system-ui,sans-serif';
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

/** 退场提前这么多秒走完:导出最后一帧在结束前 1/fps,24fps 也要落在退场走完之后,不留最后一帧硬切 */
const EXIT_LEAD = 0.08;
const proSpeed = createSpeedClock();
/** 卡里算的时刻(跟了动画速度)→ 真实秒,写 data-land 用 */
export const proRealTime = proSpeed.realTime;
/** 卡长(秒):单卡预览没有卡长时为 Infinity。要在开时钟之前先算卡点的卡(字幕、运镜窗)用 */
export const proCardLen = (params: { __start?: number; __end?: number }) =>
  typeof params.__end === "number" ? Math.max(0, params.__end - (params.__start ?? 0)) : Infinity;
/**
 * 卡片时钟:t 是进场秒数(已按「动画速度」换算),exit(dur) 是退场进度(单卡预览没有卡长,不退场)。
 * rt 是没换算的真实秒:运镜窗、小头像的几何(def.pipAt 拿的是真实秒)和退场用它,预览和导出才对得上。
 * cues:卡自己的卡点(times / xxxAt 之外的),比如字幕每个字被念到的秒
 */
export function useProClock(params: { __t?: number; __start?: number; __end?: number }, playToken: number, cues: number[] = []) {
  const raw = useCardElapsed(params, playToken);
  const D = proCardLen(params);
  const rt = Math.min(raw, D);
  const t = proSpeed.useSpeedTime(params, rt, D, cues);
  return { t, rt, exit: (dur: number) => (Number.isFinite(D) ? eIn(prog(rt, D - EXIT_LEAD - dur, dur)) : 0) };
}

/** 一层文字:从空间深处推到自己的前后位置,z 越大离观众越近。fade 是落定后额外压淡,1 = 不压 */
export function depth(t: number, at: number, z: number, out: number, fade = 1): CSSProperties {
  const k = eSoft(prog(t, at, 0.7));
  return { opacity: f2(cl((t - at) / 0.3) * (1 - out) * fade), transform: `translateZ(${f2((1 - k) * -520 + z)}px)` };
}

/** 列表内容的统一读法:行用 | 或换行隔开,一行里用逗号隔开,返回每行的几段 */
/** 每一项出现的秒(逗号分隔,相对卡起点),念到才动;没写的项用 fallback,所以留空等于没有这个参数 */
export function proTimes(raw: unknown, n: number, fallback: (i: number) => number) {
  const given = String(raw ?? "").split(/[,，\s]+/).filter(Boolean).map(Number);
  return Array.from({ length: n }, (_, i) => (Number.isFinite(given[i]) && given[i] >= 0 ? given[i] : fallback(i)));
}

export function proItems(s: unknown, max = 8) {
  const rows = String(s ?? "").split(/[|｜\n]/).map((l) => l.split(/[,，]/).map((p) => p.trim())).filter((p) => p[0]);
  if (rows.length <= max) return rows;
  // 放不下的几行并进最后一行,不悄悄丢内容:每一段用顿号连起来
  const rest = rows.slice(max - 1);
  const merged = Array.from({ length: Math.max(...rest.map((r) => r.length)) }, (_, c) => rest.map((r) => r[c] ?? "").filter(Boolean).join("、"));
  return [...rows.slice(0, max - 1), merged];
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
/** 读不出数的项不画,但要告诉观众,不悄悄少 */
export const proNoNumber = (note: unknown, dropped: string[]) =>
  [String(note ?? "").trim(), dropped.length ? `${dropped.join("、")}:—` : ""].filter(Boolean).join(" · ");

/** 读素材的宽高比(高/宽)。读到前是 null;bind 铺在素材外面那层 */
export function useMediaRatio(src: unknown) {
  const [got, setGot] = useState<{ src: unknown; r: number } | null>(null);
  const read = (e: { target: EventTarget }) => {
    const el = e.target as HTMLImageElement & HTMLVideoElement;
    const w = el.naturalWidth || el.videoWidth, h = el.naturalHeight || el.videoHeight;
    if (w > 0 && h > 0 && (!got || got.src !== src || Math.abs(got.r - h / w) > 0.001)) setGot({ src, r: h / w });
  };
  return { ratio: got && got.src === src ? got.r : null, bind: { onLoadCapture: read, onLoadedMetadataCapture: read } };
}

/** 素材框跟素材比例放进 maxW×maxH,不裁。ratio 是高/宽,还没读到时用 fallback */
export function proFitBox(ratio: number | null, maxW: number, maxH: number, fallback = 9 / 16) {
  const r = ratio ?? fallback;
  const w = Math.min(maxW, maxH / r);
  return { w: Math.round(w), h: Math.round(w * r) };
}

/** 普通的一串文字(不分段)超过 max 个:多的并进最后一个 */
export const proMergeList = (list: string[], max: number, sep = "、") =>
  list.length <= max ? list : [...list.slice(0, max - 1), list.slice(max - 1).join(sep)];

/** 圆弧路径:角度从 12 点钟顺时针算,画线动画就是把 b 往前推。整圈要留一点缝 */
export function arcPath(cx: number, cy: number, r: number, a: number, b: number) {
  const pt = (d: number) => [cx + r * Math.sin((d * Math.PI) / 180), cy - r * Math.cos((d * Math.PI) / 180)].map((n) => n.toFixed(1)).join(" ");
  return `M ${pt(a)} A ${r} ${r} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 1 : 0} ${pt(b)}`;
}

/** 这块舞台的宽度,卡里算图形大小要用,和 ProSpace 里的是同一份 */
export const proSpaceWidth = (carrier: ProCarrier, stageW: number, vertical: boolean) =>
  vertical ? stageW - 200 : carrier === "scrim" ? 600 : carrier === "plate" ? 530 : 490;

/**
 * 上下方向的托底:横版贴下沿,竖版盖上半屏。收得紧,是为了不压脸:
 * 横版在嘴下面收完(下巴约在 y=720),竖版在人像额头之前收完(让位后脸从 y≈915 起)。
 */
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

/** 只托住一块的椭圆托底(不是整条边):x、y 是中心点,rx、ry 是半径,都按画面百分比 */
export const spotWash = (wash: string, a: number, x: number, y: number, rx: number, ry: number) =>
  `radial-gradient(ellipse ${rx}% ${ry}% at ${x}% ${y}%,rgba(${wash},${f2(0.88 * a)}) 0%,rgba(${wash},${f2(0.72 * a)}) 52%,rgba(${wash},0) 100%)`;

/** 字和线的托举:一层贴字的暗边让笔画站住,一层散开的影子把它和底分开。不铺大块压暗时靠它 */
export const PRO_LIFT = "drop-shadow(0 1px 1.5px rgba(6,12,24,.95)) drop-shadow(0 0 3px rgba(6,12,24,.6)) drop-shadow(0 3px 18px rgba(6,12,24,.6))";

/** 这张卡的 id 和这一帧是否走默认版式 + 默认压暗。usePro 写,ProField 读 */
const ProCardCtx = createContext<{ id: string; on: boolean; fn?: string; layout?: string; params?: Record<string, unknown> } | null>(null);
/** 给每张卡包一层,ProField 才知道自己属于哪张卡,查得到停稳构图表和同屏场面 */
export function withProStage<D extends { id: string; Component: unknown; fn?: string }>(def: D): D {
  const Inner = def.Component as ComponentType<Record<string, unknown>>;
  const Wrapped = (props: Record<string, unknown>) => {
    const ref = useRef<{ id: string; on: boolean; fn?: string; layout?: string; params?: Record<string, unknown> }>({ id: def.id, on: false, fn: def.fn });
    ref.current.params = props.params as Record<string, unknown>;
    return createElement(ProCardCtx.Provider, { value: ref.current }, createElement(Inner, props));
  };
  return { ...def, Component: Wrapped };
}
function useProPose() {
  const ctx = useContext(ProCardCtx);
  const vertical = useStageRatio() === "v";
  if (!ctx?.on) return null;
  return PRO_STAGE[ctx.id]?.[vertical ? "v" : "h"] ?? null;
}

/** 常驻层(角标、章节条)不进窗口让出来的正中间,只挪到最近一个不压窗的地方 */
function nudgeOut(b: Rect, c: Rect, stage: { w: number; h: number }): Move {
  const m = 24;
  const tries = [
    { dx: c.x + c.w + m - b.x, dy: 0 }, { dx: c.x - m - b.w - b.x, dy: 0 },
    { dx: 0, dy: c.y + c.h + m - b.y }, { dx: 0, dy: c.y - m - b.h - b.y },
  ].filter((o) => b.x + o.dx >= 0 && b.x + b.w + o.dx <= stage.w && b.y + o.dy >= 0 && b.y + b.h + o.dy <= stage.h);
  if (!tries.length) return NO_MOVE;
  const best = tries.reduce((p, q) => (Math.hypot(q.dx, q.dy) < Math.hypot(p.dx, p.dy) ? q : p));
  return { ...best, k: 1 };
}

const rectUnion = (a: Rect, b: Rect): Rect => {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
};

/** 这张卡这一刻要不要给运镜窗和字幕让。纯函数,box 是量好的内容范围(stageBox.ts),跳到哪一帧结果都一样 */
export function proSceneMove(id: string, fn: string | undefined, layout: string | undefined, params: Record<string, unknown>, stage: { w: number; h: number }, ratio: string): { m: Move; box: Rect } | null {
  if (fn === "caption" || fn === "camera" || ratio === "4:3" || !layout) return null;
  const raw = PRO_BOX[id]?.[layout]?.[ratio === "v" ? "v" : "h"];
  if (!raw) return null;
  const box = { x: raw[0] + (Number(params.offsetX) || 0), y: raw[1] + (Number(params.offsetY) || 0), w: raw[2], h: raw[3] };
  const p = params as AvoidScene & { __holds?: Rect[] };
  const bar = params.__bar as Rect | undefined;
  // 高位章节条是整片固定的,不随人上下跳,也就不用躲窗
  if (params.__barHigh) return null;
  if (!p.__camTrail && !p.__capBox && !bar) return null;
  // 窗口旁的署名和窗口算一块:内容也躲它
  const trail = p.__holds?.length ? p.__camTrail?.map((s) => s && { ...s, box: p.__holds!.reduce(rectUnion, s.box) }) : p.__camTrail;
  const m = fn === "persistent"
    ? smoothMove(trail, (s) => (s && !s.sunk && hitRect(box, s.box, 16) ? nudgeOut(box, s.box, stage) : NO_MOVE))
    // 不走换边:这套的块本来就贴着人一侧,换边等于从脸前横穿过去
    : blockMove({ ...params, __camTrail: trail }, stage, box, undefined, ["lift", "shrink", "below"]);
  if (!bar) return { m, box };
  const inner = { x: box.x * m.k + m.dx, y: box.y * m.k + m.dy, w: box.w * m.k, h: box.h * m.k };
  const q = barMove(inner, bar, stage);
  return { m: { k: m.k * q.k, dx: m.dx * q.k + q.dx, dy: m.dy * q.k + q.dy }, box };
}

/** 块挪开之后托底跟着走:原来的托底按挪开的距离淡掉,挪到的地方淡入一块椭圆。没动就不加层,和原来一样 */
function movedWash(base: string, fill: string, m: Move, box: Rect, stage: { w: number; h: number }) {
  if (base === "none") return null;
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const nx = cx * m.k + m.dx, ny = cy * m.k + m.dy;
  const away = cl(Math.hypot(nx - cx, ny - cy) / 160);
  if (away < 0.005) return null;
  const spot = proWashCss(
    { kind: "spot", x: (nx / stage.w) * 100, y: (ny / stage.h) * 100, rx: (((box.w * m.k) * 0.72 + 90) / stage.w) * 100, ry: (((box.h * m.k) * 0.72 + 90) / stage.h) * 100 },
    fill, proWashLevel(base),
  );
  return { away, spot };
}

const LAYER: CSSProperties = { position: "absolute", inset: 0, pointerEvents: "none" };

/** 托底 + 让位那层。ProField 和自己写根节点的卡共用 */
export function useProMove(fill: string, base: string, given?: { m: Move; box: Rect; fade?: number }) {
  const ctx = useContext(ProCardCtx);
  const stage = useStageSize();
  const ratio = useStageRatio();
  const scene = given ?? (ctx?.params ? proSceneMove(ctx.id, ctx.fn, ctx.layout, ctx.params, stage, ratio) : null);
  const m = scene?.m ?? NO_MOVE;
  const wash = scene ? movedWash(base, fill, m, scene.box, stage) : null;
  return {
    // 窗口收放时一度铺满整屏,内容不能被它盖住再冒出来
    zIndex: !given && (ctx?.params as AvoidScene | undefined)?.__camTrail && scene ? 8 : undefined,
    background: wash ? "none" : base,
    layers: (
      <>
        {wash && <div style={{ ...LAYER, background: base, opacity: f2(1 - wash.away) }} />}
        {wash && <div style={{ ...LAYER, background: wash.spot, opacity: f2(wash.away) }} />}
      </>
    ),
    moveStyle: {
      position: "absolute", inset: 0, transformOrigin: "0 0",
      transform: m === NO_MOVE ? undefined : `translate(${f2(m.dx)}px,${f2(m.dy)}px) scale(${m.k.toFixed(4)})`,
      opacity: given?.fade !== undefined && given.fade < 1 ? f2(given.fade) : undefined,
    } as CSSProperties,
  };
}

/** land 是卡里算的时刻(跟了动画速度),写进 data-land 前换回真实秒 */
export const landReal = (land: string) => land.split(",").map((x) => { const v = parseFloat(x); return Number.isFinite(v) ? f2(proRealTime(v)) : x; }).join(",");

/**
 * 空的舞台:只管托底和透视,里面的东西卡自己摆(每块自己写 pro-world 和 data-drag)。
 * ProSpace(一块站在人一侧)、ProBand(一条通栏)都建在它上面;两块分站人两边、躺在地上这种版式直接用它。
 * move 只有字幕卡传,内容卡的让位在这里自动算,卡不用管。zIndex 同样只给字幕:要压在窗里的人上面。
 */
export function ProField({ vars, land, fill, wash, perspective, origin, move, zIndex, children }: { vars: CSSProperties; land: string; fill: string; wash: string; perspective?: number; origin?: string; move?: { m: Move; box: Rect; fade?: number }; zIndex?: number; children: ReactNode }) {
  const stage = useStageSize();
  const pose = useProPose();
  const dx = pose?.dx ?? 0, dy = pose?.dy ?? 0, s = pose?.s ?? 1;
  const lens: CSSProperties = { perspective, perspectiveOrigin: origin };
  if (pose) {
    lens.transformOrigin = "0 0";
    lens.transform = `translate(calc(var(--hud-ox,0px) + ${dx}px),calc(var(--hud-oy,0px) + ${dy}px)) scale(calc(var(--hud-scale,1) * ${s}))`;
    lens.filter = PRO_LIFT;
  }
  const mv = useProMove(fill, pose ? proWashCss(pose.wash, fill, proWashLevel(wash)) : wash, move);
  return (
    <div className="hud pro-stage" data-land={landReal(land)} style={{ ...vars, ["--pro-fill" as string]: `rgb(${fill})`, width: stage.w, height: stage.h, background: mv.background, zIndex: zIndex ?? mv.zIndex }}>
      {mv.layers}
      <div style={mv.moveStyle}>
        <div className="pro-lens" style={lens}>{children}</div>
      </div>
    </div>
  );
}

/**
 * 整张卡的空间:一侧托底 + 一块带透视、会缓慢漂移的舞台。
 * 横版站在人的一侧,竖版站在上半屏(人下沉)。竖版不倾斜,窄屏斜了字会变小。
 */
export function ProSpace({
  t, out, carrier, side, vars, land, look, v = NO_VARY, children,
}: {
  t: number; out: number; carrier: ProCarrier; side: ProSide;
  vars: CSSProperties; land: string; look?: ProLook; v?: ProVary; children: ReactNode;
}) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const c = proPalette(carrier, look);
  const a = eInOut(prog(t, 0.1, 0.9)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir;
  const gap = carrier === "plate" ? 110 : 60;
  const width = proSpaceWidth(carrier, stage.w, vertical);
  const tilt = vertical ? 0 : carrier === "behind" ? 0 : (side === "left" ? -1 : 1) * ((carrier === "scrim" ? -20 : carrier === "plate" ? -16 : -8) + v.tilt);
  const swing = (vertical || carrier === "behind" ? 0 : carrier === "fog" ? 3 : 5) * v.swayK;
  const place: CSSProperties = vertical
    ? { left: 100, top: 180 + v.nudge }
    : side === "left"
      ? { left: gap, top: `calc(50% + ${v.nudge}px)` }
      : { right: gap, top: `calc(50% + ${v.nudge}px)` };
  return (
    <ProField vars={vars} land={land} fill={c.wash} wash={sideWash(carrier, c.wash, a, side, vertical)} origin={side === "left" && !vertical ? "20% 50%" : "80% 50%"}>
      <div
        className="pro-world"
        data-drag-x="offsetX"
        data-drag-y="offsetY"
        style={{
          ...place,
          width,
          color: c.ink,
          transform:
            `${vertical ? "" : "translateY(-50%) "}` +
            `translateX(${f2((side === "left" ? -out : out) * 80)}px) translateZ(${f2((1 - a) * -300)}px) rotateY(${f2(tilt + swing * sway)}deg)`,
          transformOrigin: side === "left" ? "0% 50%" : "100% 50%",
        }}
      >
        {children}
      </div>
    </ProField>
  );
}

/** 图片/视频槽的控件。一律走这个,面板才会出上传按钮 */
export const mediaControl = (key: string, label: string) => ({
  key, label, type: "text" as const, accept: "image/*,video/mp4,video/quicktime,video/webm", presetRole: "media" as const,
});

/** 能在画布上拖位置、拖角改大小的一块素材:参数名是 前缀+DX/DY/DW(横移、纵移、加宽 px) */
export const frameControls = (p: string, label: string) => [
  { key: `${p}DX`, label: `${label} · 横移(也可直接拖)`, type: "range" as const, min: -1600, max: 1600, step: 1, unit: "px" },
  { key: `${p}DY`, label: `${label} · 纵移`, type: "range" as const, min: -1600, max: 1600, step: 1, unit: "px" },
  { key: `${p}DW`, label: `${label} · 大小(拖右下角也行)`, type: "range" as const, min: -900, max: 1200, step: 1, unit: "px" },
];
export const frameDefaults = (...ps: string[]) =>
  Object.fromEntries(ps.flatMap((p) => [[`${p}DX`, 0], [`${p}DY`, 0], [`${p}DW`, 0]])) as Record<string, number>;
/** 算出这块的位移和缩放比。baseW 是它默认的宽,最小缩到 25% */
export function frameGeom(params: object, p: string, baseW: number) {
  const v = params as unknown as Record<string, unknown>;
  return {
    dx: Number(v[`${p}DX`]) || 0,
    dy: Number(v[`${p}DY`]) || 0,
    k: Math.max(0.25, (baseW + (Number(v[`${p}DW`]) || 0)) / baseW),
    drag: { "data-drag-x": `${p}DX`, "data-drag-y": `${p}DY` },
  };
}
/** 缩放把手:横向拖改大小,导出时由 hud.css 隐藏 */
export const ProGrip = ({ p }: { p: string }) => (
  <span className="pro-grip" data-drag-x={`${p}DW`} data-drag-y={`${p}GripDY`} title="拖我改大小" />
);

/** 全屏卡的深浅:深色用色调铺底,白页用象牙白铺底。色调和强调色走 LOOK_CONTROLS。bg2 是同一张卡的第二块颜色 */
export const TONE_CONTROL = {
  key: "tone", label: "深浅", type: "select" as const, presetRole: "style" as const,
  options: [{ label: "跟随配方", value: "" }, { label: "深色", value: "navy" }, { label: "白页", value: "ivory" }],
};
export const proTone = (tone: ProTone | undefined, p: ProLook = {}) => {
  const hue = HUES[(p.hue || "navy") as ProHue] ?? HUES.navy;
  const accent = p.accentColor || undefined;
  const own = p.popColor || undefined;
  const pop = { dark: own ?? PRO_GOLD.dark, light: own ?? PRO_GOLD.light };
  return tone === "ivory"
    ? { pop: pop.light, pop2: pop.dark, onPop: "#F3EFE5", bg: "#F3EFE5", bg2: hue.solid, mark: MARK.light, ink: hue.solid, sub: `color-mix(in srgb,${hue.solid} 76%,#F3EFE5)`, acc: accent ?? hue.deep, ghost: `color-mix(in srgb,${accent ?? hue.deep} 13%,#F3EFE5)`, ink2: "#F3EFE5", sub2: accent ?? hue.acc }
    : { pop: pop.dark, pop2: pop.light, onPop: hue.solid, bg: hue.solid, bg2: "#F3EFE5", mark: MARK.dark, ink: "#F3EFE5", sub: `color-mix(in srgb,#F3EFE5 80%,${hue.solid})`, acc: accent ?? hue.acc, ghost: `color-mix(in srgb,${accent ?? hue.acc} 17%,${hue.solid})`, ink2: hue.solid, sub2: accent ?? hue.deep };
};

/* ============ 公共机制:新卡只调下面这些 ============ */

/** 每张卡都带的样式参数。留空 = 跟随配方,填了 = 这张说了算。取值顺序见 proTokens */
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

/** 卡默认 → 整片配方(doc.styleKits.pro)→ 这张选的配方(recipe)→ 这张改的值。layout 单独算,改了就不看 arrange */
export function proTokens(params: ProCommon) {
  const whole = getDocStyleKit("pro");
  const own = parseRecipe(params.recipeData, "pro") ?? PRO_RECIPES.find((r) => r.id === params.recipe);
  // 这张填的强调色、自定义整片配方的强调色都算品牌色,重点色跟它走;内置配方的强调色只管细线和小字,不把金色盖掉
  const wholeBrand = whole && !PRO_RECIPES.some((r) => r.id === whole.id) ? whole.tokens.accentColor : "";
  return resolveTokens(PRO_BASE, whole, own, {
    hue: params.hue, accentColor: params.accentColor, popColor: params.popColor || params.accentColor || wholeBrand, typeface: params.typeface, material: params.material,
    shape: params.shape, carrier: params.carrier, tone: params.tone,
    seed: Number(params.seed) || undefined,
  });
}

/**
 * 每张卡开头调一次:把四层取值解析好。
 * layouts 是这张卡的版式值,按顺序;layout 留空时取配方 arrange 那一个。
 */
export function usePro<L extends string>(params: ProCommon, id: string, layouts: readonly L[], playToken: number, cues: number[] = []) {
  const clock = useProClock(params, playToken, cues);
  const tk = proTokens(params);
  const look: ProLook = { hue: tk.hue as ProHue, accentColor: tk.accentColor, popColor: tk.popColor, typeface: tk.typeface as "serif" | "sans" };
  const layout = layouts.find((l) => l === params.layout) ?? layouts[Number(tk.arrange) % layouts.length];
  const ctx = useContext(ProCardCtx);
  if (ctx) { ctx.on = layout === layouts[0] && tk.carrier === "scrim"; ctx.layout = layout; }
  return {
    ...clock,
    look,
    carrier: tk.carrier as ProCarrier,
    tone: tk.tone as ProTone,
    material: tk.material as ProMaterial,
    shape: tk.shape as ProShape,
    layout,
    v: proVary(Number(tk.seed), id),
    titleK: (Number(params.titleSize) || 100) / 100,
    itemK: (Number(params.itemSize) || 100) / 100,
  };
}

/* ---- 三层定制的控件 ---- */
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
  key: "recipe", label: "风格配方(这张单独用,留空跟整片)", type: "select" as const, presetRole: "style" as const,
  options: [{ label: "跟随整片", value: "" }, ...PRO_RECIPES.map((r) => ({ label: `${r.label} · ${r.note}`, value: r.id }))],
};
const SEED_CONTROL = { key: "seed", label: "随机码(填数字改变细节,同一个数字结果不变)", type: "text" as const, presetRole: "style" as const };

/** 这张卡的全部样式控件。base 选 carrier(叠在人身上)或 tone(全屏)。layouts 第一个是默认版式 */
export function proControls(base: "carrier" | "tone", layouts: readonly { label: string; value: string }[]) {
  return [
    RECIPE_CONTROL,
    base === "carrier" ? CARRIER_CONTROL : TONE_CONTROL,
    { key: "layout", label: "版式", type: "select" as const, presetRole: "style" as const, options: [{ label: "跟随配方", value: "" }, ...layouts] },
    ...LOOK_CONTROLS, MATERIAL_CONTROL, SHAPE_CONTROL, ...SIZE_CONTROLS, SEED_CONTROL,
  ];
}
export const proDefaults = (base: "carrier" | "tone") => ({
  ...(base === "carrier" ? { carrier: "" as ProCarrier | "" } : { tone: "" as ProTone | "" }),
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

/** 全屏卡的底面。细线框用内缩描边,半透面用同色渐层(全屏不能真透明,否则露人) */
export const fillCss = (material: ProMaterial, bg: string, line: string): CSSProperties =>
  material === "hairline"
    ? { background: bg, outline: `2px solid ${line}`, outlineOffset: -36 }
    : material === "sheer"
      ? { background: `linear-gradient(120deg,${bg} 30%,color-mix(in srgb,${bg} 86%,#8c96a3))` }
      : { background: bg };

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

/** 通栏:贴画面下沿(竖版贴上半屏)的一条,有压暗托着,整条微微后仰。ledger、toc、contact 的横排版式用 */
export function ProBand({ t, out, carrier, vars, land, look, v = NO_VARY, children }: { t: number; out: number; carrier: ProCarrier; vars: CSSProperties; land: string; look?: ProLook; v?: ProVary; children: ReactNode }) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const c = proPalette(carrier, look);
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const wash = carrier === "plate" ? "none" : bandWash(c.wash, a, vertical);
  return (
    <ProField vars={vars} land={land} fill={c.wash} wash={wash} perspective={1600} origin={vertical ? "50% 20%" : "50% 80%"}>
      <div
        className="pro-world"
        data-drag-x="offsetX"
        data-drag-y="offsetY"
        style={{
          left: vertical ? 90 : 110, width: stage.w - (vertical ? 180 : 220), color: c.ink,
          ...(vertical ? { top: 180 + v.nudge } : { bottom: 90 - v.nudge }),
          transformOrigin: vertical ? "50% 0%" : "50% 100%",
          transform: `translateY(${f2((1 - a) * (vertical ? -60 : 60))}px) translateZ(${f2((1 - a) * -240)}px) rotateX(${f2(vertical ? 0 : 7 + sway * 1.2)}deg) rotateY(${f2(sway * (vertical ? 0.8 : 1.4))}deg)`,
        }}
      >
        {children}
      </div>
    </ProField>
  );
}

/* ---- 小头像:盖住人的整屏卡把人放回卡上 ---- */
export const AVATAR_CONTROLS = [
  { key: "avatarOn", label: "小头像(盖住人时把人放到卡上)", type: "toggle" as const, presetRole: "style" as const },
  { key: "camSrc", label: "口播视频", type: "text" as const },
  { key: "camTrim", label: "片源上下黑边,各裁百分之几(带黑边的片源用)", type: "range" as const, min: 0, max: 45, step: 0.1, unit: "%" },
  { key: "avatarShape", label: "小头像 · 形状", type: "select" as const, presetRole: "style" as const, options: [
    { label: "圆形", value: "circle" }, { label: "竖框 3:4", value: "portrait" }, { label: "拱门", value: "arch" }, { label: "方形", value: "square" }, { label: "细高条", value: "slab" },
  ] },
  { key: "avatarLook", label: "小头像 · 造型", type: "select" as const, presetRole: "style" as const, options: [
    { label: "细线环", value: "ring" }, { label: "错位细框", value: "offset" }, { label: "错位色块", value: "block" }, { label: "角标尺", value: "ticks" }, { label: "无修饰", value: "plain" },
  ] },
  { key: "avatarIn", label: "小头像 · 进退场", type: "select" as const, presetRole: "style" as const, options: [
    { label: "自下揭出", value: "rise" }, { label: "光圈展开", value: "iris" }, { label: "侧向滑入", value: "slide" },
  ] },
  ...frameControls("avatar", "小头像"),
];
export const AVATAR_DEFAULTS = { camTrim: 0, avatarOn: false, camSrc: "", avatarShape: "circle", avatarLook: "ring", avatarIn: "rise", ...frameDefaults("avatar") };
export interface ProAvatarParams { avatarOn?: boolean; camSrc?: string; avatarShape?: string; avatarLook?: string; avatarIn?: string; avatarDX?: number; avatarDY?: number; avatarDW?: number }

/** 卡自己定:什么时候整屏已盖严(inAt 秒,之后才放人)、退场前多久收走(leave 秒)、默认中心点 */
export type AvatarAnchor = (params: Record<string, unknown>, stage: { w: number; h: number }, vertical: boolean) => { inAt: number; leave: number; cx: number; cy: number };
/** 带小头像的卡的卡点:整屏盖严、人开始收进小窗那一刻。人按真实秒走,慢放时卡也要在这一刻接上,不让人在没盖严的画面上缩 */
export const proAvatarCues = (params: object, stage: { w: number; h: number }, vertical: boolean, anchor: AvatarAnchor) =>
  (params as { avatarOn?: unknown }).avatarOn === true ? [anchor(params as Record<string, unknown>, stage, vertical).inAt] : [];

/** 锚点要知道这一刻是哪个版式:和 usePro 同样的解析 */
export const avatarLayout = <L extends string>(p: Record<string, unknown>, layouts: readonly L[]): L =>
  layouts.find((l) => l === p.layout) ?? layouts[Number(proTokens(p as ProCommon).arrange) % layouts.length];

const ASPECT: Record<string, number> = { circle: 1, square: 1, portrait: 4 / 3, arch: 5 / 4, slab: 2 };

/** 这一刻人物窗口的几何:预览(def.pipAt)和导出烤入(ProAvatar)调同一个函数,两边才对得上 */
export function proAvatarAt(params: Record<string, unknown>, ratio: string, elapsed: number, total: number, anchor: AvatarAnchor) {
  const stage = stageSize(ratio);
  const vertical = ratio === "v";
  const { inAt, leave, cx, cy } = anchor(params, stage, vertical);
  const leaveAt = Math.max(inAt + 0.2, total - leave);
  // 没盖严或已开始退场:人是整屏的,垫在卡下面,和成片里透明处露出的原片一致
  if (elapsed < inAt || elapsed >= leaveAt) return { x: 0, y: 0, w: stage.w, h: stage.h, r: 0 as number | string, mask: undefined as string | undefined, pos: undefined as string | undefined, view: undefined as string | undefined, under: true, opacity: 1, a: 0 };
  const shape = String(params.avatarShape ?? "circle");
  const g = frameGeom(params, "avatar", 420);
  const base = (vertical ? 440 : 400) * (shape === "slab" ? 0.62 : 1);
  const w = Math.round(base * g.k);
  const h = Math.round(w * (ASPECT[shape] ?? 1));
  const a = eInOut(prog(elapsed, inAt, 0.6)) * (1 - eInOut(prog(elapsed, leaveAt - 0.5, 0.5)));
  const kind = params.avatarIn;
  const dir = cx > stage.w / 2 ? 1 : -1;
  const x = Math.round(cx - w / 2 + g.dx + (kind === "slide" ? (1 - a) * 120 * dir : 0));
  const y = Math.round(cy - h / 2 + g.dy + (kind === "rise" || kind === undefined ? (1 - a) * 48 : 0));
  const r: number | string = shape === "circle" ? "50%" : shape === "arch" ? `${w / 2}px ${w / 2}px 0 0` : shape === "square" || shape === "slab" ? 0 : 14;
  const edge = (dirn: string, on: number) => `linear-gradient(${dirn},#000 ${f2(on)}%,transparent ${f2(on)}%)`;
  const mask = kind === "iris" ? `radial-gradient(circle at 50% 50%,#000 ${f2(a * 75)}%,transparent ${f2(a * 75)}%)`
    : kind === "slide" ? edge(dir > 0 ? "to left" : "to right", a * 100)
    : edge("to top", a * 100);
  return { x, y, w, h, r, mask, pos: "50% 42%", view: camView(params), under: false, opacity: cl(a * 3), a };
}
/** 写进卡的定义:pipWhen 决定要不要动人,pipAt 报位置 */
export const proAvatarDef = (anchor: AvatarAnchor) => ({
  pipWhen: (p: Record<string, unknown>) => p.avatarOn === true,
  pipAt: (p: Record<string, unknown>, ratio: string, elapsed: number, total: number) => proAvatarAt(p, ratio, elapsed, total, anchor),
});

const IS_EXPORT = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("export") === "1";

/** 放在卡的最后:导出时把人烤进来,编辑台画造型和拖动手柄。人本身在编辑台是舞台上那条真视频,由 Canvas 按 pipAt 挪过来 */
export function ProAvatar({ params, t, color, anchor }: { params: ProAvatarParams & ProCommon; t: number; color: string; anchor: AvatarAnchor }) {
  const ratio = useStageRatio();
  if (params.avatarOn !== true) return null;
  const total = typeof params.__end === "number" ? Math.max(0.5, params.__end - (params.__start ?? 0)) : 12;
  const g = proAvatarAt(params as Record<string, unknown>, ratio, t, total, anchor);
  if (g.under) return null;
  const box: CSSProperties = { position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h };
  const look = params.avatarLook ?? "ring";
  const deco: CSSProperties | null =
    look === "ring" ? { ...box, left: g.x - 12, top: g.y - 12, width: g.w + 24, height: g.h + 24, border: `2px solid ${color}`, borderRadius: typeof g.r === "number" ? g.r + (g.r ? 12 : 0) : g.r === "50%" ? "50%" : `${g.w / 2 + 12}px ${g.w / 2 + 12}px 0 0` }
    : look === "offset" ? { ...box, left: g.x + 20, top: g.y + 20, border: `2px solid ${color}`, borderRadius: g.r }
    : look === "block" ? { ...box, left: g.x + 20, top: g.y + 20, background: color, borderRadius: g.r }
    : null;
  const tick = (l: string, tp: string) => <span style={{ position: "absolute", left: l, top: tp, width: 34, height: 2, background: color, transform: "translate(-50%,-50%)" }} />;
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 4 }}>
      {deco && <div style={{ ...deco, opacity: f2(g.opacity) }} />}
      {look === "ticks" && <div style={{ ...box, opacity: f2(g.opacity) }}>{tick("-24px", "0%")}{tick("calc(100% + 24px)", "0%")}{tick("-24px", "100%")}{tick("calc(100% + 24px)", "100%")}</div>}
      {IS_EXPORT && params.camSrc && (
        <FxVideo className="pro-avatar-cam" src={params.camSrc} tStart={0} style={{ ...box, borderRadius: g.r, maskImage: g.mask, WebkitMaskImage: g.mask, opacity: f2(g.opacity), objectViewBox: g.view } as CSSProperties} />
      )}
      {!IS_EXPORT && (
        <div data-drag-x="avatarDX" data-drag-y="avatarDY" title="拖动人物窗口" style={{ ...box, pointerEvents: "auto", cursor: "grab" }}>
          <ProGrip p="avatar" />
        </div>
      )}
    </div>
  );
}

/* ---- 运镜窗口:人从满屏收进一个窗口,动法和 cam-frame 同一条曲线,外框和版式卡自己画 ---- */
export interface ProCamParams { camSrc?: string; side?: string; size?: number; note?: string; role?: string; ground?: "fill" | "none"; expandOut?: boolean; camDX?: number; camDY?: number }
export interface ProCamBox { x: number; y: number; w: number; h: number; r: number; circle?: boolean; float?: boolean }
export type ProCamLayout = (p: Record<string, unknown>, ratio: string) => ProCamBox;

const CAM_TRIM_CONTROL = { key: "camTrim", label: "片源上下黑边,各裁百分之几(带黑边的片源用,配素材形状选横拍)", type: "range" as const, min: 0, max: 45, step: 0.1, unit: "%" };
export const CAM_CONTROLS = [
  { key: "camSrc", label: "口播视频", type: "text" as const },
  { key: "note", label: "署名或说明(可空)", type: "text" as const },
  { key: "role", label: "第二行小字(可空)", type: "text" as const },
  { key: "ground", label: "窗口外面", type: "select" as const, presetRole: "style" as const, options: [{ label: "铺一层底色", value: "fill" }, { label: "透明(下面垫别的素材)", value: "none" }] },
  { key: "expandOut", label: "结尾放回满屏", type: "toggle" as const },
  { key: "camShape", label: "口播素材形状", type: "select" as const, options: [{ label: "跟画幅一样", value: "" }, { label: "横拍", value: "wide" }, { label: "竖拍", value: "tall" }] },
  { key: "focusX", label: "人物水平取景", type: "range" as const, min: 0, max: 100, step: 1, unit: "%" },
  { key: "focusY", label: "人物垂直取景(0 = 按素材形状自动摆脸)", type: "range" as const, min: 0, max: 100, step: 1, unit: "%" },
  CAM_TRIM_CONTROL,
];
/** 片源上下有烧死的黑边:只取中间的真实画面。object-view-box 编辑台(Chrome)和导出一样;camTrim = 上下各裁掉百分之几 */
export const camView = (p: Record<string, unknown>) => {
  const trim = Math.max(0, Math.min(45, Number(p.camTrim) || 0));
  return trim > 0 ? `inset(${trim}% 0% ${trim}% 0%)` : undefined;
};
export const CAM_DEFAULTS = { camTrim: 0, camSrc: "", size: 0, note: "", role: "", ground: "fill" as "fill" | "none", expandOut: true, camDX: 0, camDY: 0, camShape: "", focusX: 50, focusY: 0 };

/** 这一刻的窗口:预览(def.pipAt)和导出烤入(ProCamLayer)调同一个函数。elapsed 是 Infinity = 停稳的位置 */
export function proCamAt(params: Record<string, unknown>, ratio: string, elapsed: number, total: number, layout: ProCamLayout) {
  const stage = stageSize(ratio);
  const b = layout(params, ratio);
  const times = camFrameTimes({ expandOut: params.expandOut !== false }, total);
  const g = camMoveTo(b, stage.w, stage.h, elapsed, times, b.circle === true, b.float !== false);
  return { x: g.x, y: g.y, w: g.w, h: g.h, r: g.r, pos: camFocus(b, stage, params).pos, view: camView(params) };
}
export const proCamDef = (layout: ProCamLayout, id: string, layouts: readonly string[]) => ({
  camZoneAt: (p: Record<string, unknown>, ratio: string) => { const b = layout(p, ratio); return { x: b.x, y: b.y, w: b.w, h: b.h }; },
  /** 窗口旁的署名不让:字幕躲开它。范围量好存在 stageBox.ts,相对窗口 */
  holdZone: (p: Record<string, unknown>, ratio: string) => {
    const sides = PRO_NOTE[id]?.[avatarLayout(p, layouts)]?.[ratio === "v" ? "v" : "h"];
    const side = String(p.side ?? "");
    const n = sides?.[side] ?? sides?.[side.includes("right") ? "right" : ""];
    if (!n) return null;
    const b = layout(p, ratio);
    return { x: b.x + n[0], y: b.y + n[1], w: n[2], h: n[3] };
  },
  pipAt: (p: Record<string, unknown>, ratio: string, elapsed: number, total: number, timed?: boolean) =>
    proCamAt(p, ratio, timed === false ? Infinity : elapsed, total, layout),
});

/** 运镜卡的卡点:窗口落定那一刻。传给 usePro,倍速只改窗旁装饰的快慢,不让它们抢在窗落定前出来 */
export const PRO_CAM_CUES = [camFrameTimes({}, Infinity).in1];

/**
 * 卡里取这一刻的窗口和节拍:at 落定的秒数,gone 外框该收多少(落定后出现,放回满屏前先收)。
 * 窗口几何和 gone 用真实秒 rt:def.pipAt 拿不到动画速度,预览和导出要对得上;窗旁装饰拿换算后的 t 跟倍速。
 */
export function useProCam(params: ProCommon & ProCamParams, clock: { rt: number }, layout: ProCamLayout) {
  const ratio = useStageRatio();
  const timed = typeof params.__t === "number";
  const total = typeof params.__end === "number" ? Math.max(0.5, params.__end - (params.__start ?? 0)) : Infinity;
  const g = proCamAt(params as Record<string, unknown>, ratio, timed ? clock.rt : Infinity, total, layout);
  const { in1, out0 } = camFrameTimes({ expandOut: params.expandOut !== false }, total);
  return { g, at: in1, gone: eInOut(prog(clock.rt, out0 - 0.42, 0.4)) };
}

/**
 * 运镜卡的骨架:窗口外的底色 + 导出时烤入的人 + 外框层。
 * 外框层 z=7 才压得过编辑台里 z=5 的真口播。导出没填口播时不铺底色,否则会把原片的人盖没。
 */
export function ProCamLayer({ params, g, t, bg, ink, lift, gone, drag = true, children }: { params: ProCamParams & { __t?: number }; g: { x: number; y: number; w: number; h: number; r: number; pos?: string; view?: string }; t: number; bg: string; ink: string; lift: number; gone: number; drag?: boolean; children: ReactNode }) {
  // 效果库单卡预览没有时间轴,卡层压在真口播上面,铺底色会把人盖住
  const showGround = params.ground !== "none" && (IS_EXPORT ? !!params.camSrc : typeof params.__t === "number");
  const light = 34 + 32 * Math.sin((t / 18) * Math.PI * 2);
  const a = lift * (1 - gone);
  return (
    <div className="hud" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {showGround && <div style={{ position: "absolute", inset: 0, zIndex: 0, background: `linear-gradient(112deg,${bg} ${f2(light - 42)}%,color-mix(in srgb,${bg} 93%,${ink}) ${f2(light)}%,${bg} ${f2(light + 42)}%)` }} />}
      {IS_EXPORT && params.camSrc && <FxVideo className="pro-avatar-cam" src={params.camSrc} tStart={0} style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r, zIndex: 6, objectPosition: g.pos, objectViewBox: g.view } as CSSProperties} />}
      {a > 0.001 && <div style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r, zIndex: 7, boxShadow: `0 ${f2(26 * a)}px ${f2(70 * a)}px rgba(0,0,0,${f2(0.34 * a)})` }} />}
      <div style={{ position: "absolute", inset: 0, zIndex: 7 }}>{children}</div>
      {!IS_EXPORT && drag && <div data-drag-x="camDX" data-drag-y="camDY" title="拖动人物窗口" style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, zIndex: 8, pointerEvents: "auto", cursor: "grab" }} />}
    </div>
  );
}

/* ---- 常驻层:章节表 ---- */
/** 粗估文字宽度:中文 1em,西文和数字 0.58em。常驻层框宽跟字走,不量 DOM,导出才逐帧确定 */
export const proTextW = (s: string, size: number, tracking = 0) =>
  [...s].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2e7f ? 1 : 0.58) + tracking, 0) * size;

/** 长文案缩字号放进 room 宽度,最多缩到 min 倍,导出逐帧确定 */
export const proFit = (s: string | undefined, px: number, room: number, min = 0.5) =>
  Math.floor(Math.max(px * min, Math.min(px, room / Math.max(0.01, proTextW(s ?? "", 1)))));

/**
 * items 读成章节表。写了秒数按秒走;没写秒数:current 大于 0 就固定在那一章,否则在卡长里平均分。
 * now 是时间轴秒。返回当前第几章、这章走了多少、上一章是谁、换章后过了几秒。
 */
export function proChapters(items: unknown, current: unknown, now: number, start: number, end: number | undefined) {
  const rows = proItems(items, 12);
  const timed = rows.some((r) => r[1] !== undefined && r[1] !== "" && Number.isFinite(Number(r[1])));
  const pin = Math.round(Number(current) || 0);
  const until = end ?? (timed ? 0 : start + rows.length * 12);
  const list = rows.map((r, i) => ({ name: r[0], start: timed ? Number(r[1]) || 0 : start + (i * (until - start)) / Math.max(1, rows.length) })).sort((a, b) => a.start - b.start);
  if (!list.length) return { list, idx: 0, prev: -1, since: Infinity, pct: 0, ends: [] as number[] };
  const last = list[list.length - 1].start;
  const stop = Math.max(until, last + 12);
  const ends = list.map((_, i) => list[i + 1]?.start ?? stop);
  let idx = 0;
  list.forEach((row, i) => { if (now >= row.start) idx = i; });
  if (!timed && pin > 0) idx = Math.min(list.length - 1, pin - 1);
  const pinned = !timed && pin > 0;
  const pct = pinned ? 1 : cl((now - list[idx].start) / Math.max(0.1, ends[idx] - list[idx].start));
  return { list, idx, prev: idx - 1, since: pinned ? Infinity : now - list[idx].start, pct, ends };
}

/* ---- 文字类卡:断行和重点词 ---- */
const SOFT_END = /[，,。；;、：:\s]+$/;

/** 一段话按 room 宽断成几行:优先在标点处断,西文和数字不拆开。strip 去掉行尾的逗号句号 */
const WORDS = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("zh", { granularity: "word" }) : null;
/** 切成不可再拆的小块:按词切,西文数字连着,重点词(keep)整块不拆 */
function proWords(s: string, keep?: string): string[] {
  if (keep && s.includes(keep)) {
    const parts = s.split(keep);
    return parts.flatMap((p, i) => [...proWords(p), ...(i < parts.length - 1 ? [keep] : [])]);
  }
  if (WORDS) return [...WORDS.segment(s)].map((x) => x.segment);
  return s.match(/[A-Za-z0-9.%]+|[\s\S]/g) ?? [];
}

function proBreak(text: string, roomEm: number, strip: boolean, keep?: string) {
  const lines: string[] = [];
  for (const para of text.split(/[|｜\n]/).map((s) => s.trim()).filter(Boolean)) {
    const phrases = para.match(/[^，,。；;、：:！？!?]+[，,。；;、：:！？!?]*/g) ?? [para];
    let cur = "";
    for (const ph of phrases) {
      if (cur && proTextW(cur + ph, 1) > roomEm + 1) { lines.push(cur); cur = ""; }
      if (proTextW(ph, 1) <= roomEm + 1) { cur += ph; continue; }
      // 一小句比一行还长:平均切开,别留下半截孤字
      const toks = proWords(ph, keep && proTextW(keep, 1) <= roomEm ? keep : undefined); // 重点词比一行还长就不当整块
      if (cur) { lines.push(cur); cur = ""; }
      const each = proTextW(ph, 1) / Math.ceil(proTextW(ph, 1) / roomEm);
      for (const tok of toks) {
        if (cur && proTextW(cur + tok, 1) > each + 0.4) { lines.push(cur); cur = ""; }
        cur += tok;
      }
    }
    if (cur) lines.push(cur);
  }
  return strip ? lines.map((l) => l.replace(SOFT_END, "")) : lines;
}

/** 断行并定字号:放不进 maxLines 行就逐步缩字,最多缩到 min 倍。导出逐帧确定,不量 DOM */
export function proFlow(text: string, room: number, px: number, maxLines: number, { min = 0.55, strip = true, keep }: { min?: number; strip?: boolean; keep?: string } = {}) {
  // 手写了换行就按手写的,放不下先缩字;缩到底还放不下才重新断
  const hand = text.split(/[|｜\n]/).map((s) => s.trim()).filter(Boolean);
  if (hand.length > 1 && hand.length <= maxLines) {
    const fit = Math.min(px, room / Math.max(0.01, ...hand.map((l) => proTextW(l, 1))));
    if (fit >= px * min) return { lines: strip ? hand.map((l) => l.replace(SOFT_END, "")) : hand, px: Math.floor(fit) };
  }
  let size = px;
  let lines = proBreak(text, room / size, strip, keep);
  while (lines.length > maxLines && size > px * min) {
    size = Math.max(px * min, size * 0.94);
    lines = proBreak(text, room / size, strip, keep);
  }
  return { lines, px: Math.floor(size) };
}

/** 短句按字数平均分成几行,不留单字尾巴:字号由 px 定,行数按 room 算。西文和数字不拆开 */
export function proEven(text: string, room: number, px: number) {
  const lines = Math.max(1, Math.ceil((proTextW(text, px) - 0.5) / Math.max(1, room)));
  const each = proTextW(text, 1) / lines;
  const out: string[] = [];
  let cur = "";
  for (const tok of text.match(/[A-Za-z0-9.%]+|[\s\S]/g) ?? []) {
    if (cur && out.length < lines - 1 && proTextW(cur + tok, 1) > each + 0.3) { out.push(cur); cur = ""; }
    cur += tok;
  }
  if (cur) out.push(cur);
  return out;
}
/** proFlow 断出来尾巴只剩一两个字时,改成平均分行 */
export const proNoTail = (f: { lines: string[]; px: number }, text: string, room: number) =>
  f.lines.length > 1 && Array.from(f.lines[f.lines.length - 1]).length <= 2 ? { ...f, lines: proEven(text, room, f.px) } : f;

/** 让 text 不超过 maxLines 行的最大字号 */
export const proEvenPx = (text: string, room: number, px: number, maxLines: number, min = 0.5) =>
  Math.floor(Math.max(px * min, Math.min(px, (room * maxLines) / Math.max(1, proTextW(text, 1) + maxLines))));

/** 重点词落在哪些字上:返回 hit(第几行, 第几个字)。跨行也认,比对时不看标点。没写重点词时全部不命中 */
export function proMarks(lines: string[], emph: string | undefined) {
  const skip = /[，,。；;、：:！？!?“”"'《》\s]/;
  const key = Array.from(String(emph ?? "")).filter((ch) => !skip.test(ch));
  const cells = lines.flatMap((l, li) => Array.from(l).map((ch, ci) => ({ ch, li, ci }))).filter((x) => !skip.test(x.ch));
  const set = new Set<string>();
  if (key.length) {
    const at = cells.findIndex((_, i) => key.every((ch, j) => cells[i + j]?.ch === ch));
    if (at >= 0) key.forEach((_, j) => set.add(`${cells[at + j].li}:${cells[at + j].ci}`));
  }
  return { any: set.size > 0, hit: (li: number, ci: number) => set.has(`${li}:${ci}`) };
}

/** 一段字放进 room 宽、maxH 高的字号:按面积估,字越多越小 */
export const proFitArea = (s: string, px: number, room: number, maxH: number, lead = 1.6, min = 0.5) =>
  Math.floor(Math.max(px * min, Math.min(px, Math.sqrt((room * maxH) / (Math.max(1, proTextW(s, 1)) * lead)) * 0.94)));

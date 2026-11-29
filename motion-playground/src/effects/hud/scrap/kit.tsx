import { createContext, useContext, useState, type CSSProperties, type ReactNode } from "react";
import { useStageSize } from "../../../stage";
import { useCardElapsed, usePlateSpeed } from "../useTimelineTime";
import { getDocStyleKit } from "../../../overlay/docStyleKits";
import { parseRecipe, resolveTokens } from "../../styleRecipe";
import { KIT_BASE, SCRAP_RECIPES, type KitTokens } from "./recipes";
import { faceFit, blockMove, hitRect, isNoMove, NO_MOVE, sceneTrail, stageFace, TRAIL_MID, trailFlip, type AvoidScene, type CapWay } from "../../stageAvoid";

/** 手账拼贴风公共件。样式在 hud.css 的 skb- 段。全部按时间 t 算,预览和导出同一帧一致 */

export const cl = (v: number) => Math.max(0, Math.min(1, v));
export const prog = (t: number, a: number, b: number) => cl((t - a) / (b - a));
export const eOut = (x: number) => 1 - Math.pow(1 - x, 4);
export const eIn = (x: number) => x * x * x;
export const eInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const eBack = (x: number) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
export const f2 = (v: number) => v.toFixed(2);

export const PAPERS = { cream: "#f1e9d8", butter: "#e8dca9", white: "#faf8f2", kraft: "#c9a877", pink: "#fde6e6", ink: "#20302b" };
export const HANDS = {
  hannotate: '"Hannotate SC","HanziPen SC","Kaiti SC",KaiTi,cursive',
  hanzipen: '"HanziPen SC","Hannotate SC","Kaiti SC",KaiTi,cursive', // 「了」像「3」,配方不用,只留给手动选
  kaiti: '"Kaiti SC","STKaiti",KaiTi,cursive',
};
const DISPLAYS: Record<string, string> = {
  black: '"思源黑体","PingFang SC",sans-serif',
  songti: '"Songti SC","STSong",serif',
  kaiti: '"Kaiti SC","STKaiti",KaiTi,serif',
  mono: 'Menlo,"思源黑体","PingFang SC",monospace',
  round: '"Yuanti SC","PingFang SC",sans-serif',
};
const NUMS: Record<string, string> = { georgia: 'Georgia,"Songti SC",serif', ...DISPLAYS };
/** 空 = 跟随整套(卡自己的默认 → 整片配方 → 这张选的配方) */
export type ScrapPaper = keyof typeof PAPERS | "";
export type ScrapHand = keyof typeof HANDS | "";
const FOLLOW = { label: "跟随整套", value: "" };

export const PAPER_CONTROL = {
  key: "paper", label: "纸色", type: "select" as const, presetRole: "style" as const,
  options: [FOLLOW, { label: "米白", value: "cream" }, { label: "奶黄", value: "butter" }, { label: "白纸", value: "white" }, { label: "牛皮", value: "kraft" }, { label: "粉", value: "pink" }, { label: "黑板", value: "ink" }],
};
export const HAND_CONTROL = {
  key: "hand", label: "手写字体", type: "select" as const, presetRole: "style" as const,
  options: [FOLLOW, { label: "手札体", value: "hannotate" }, { label: "翩翩体", value: "hanzipen" }, { label: "楷体", value: "kaiti" }],
};
/** 卡里的颜色参数:空 = 跟随整套 */
export const colorControl = (key: string, label: string) => ({ key, label, type: "color" as const, presetRole: "style" as const });

/** 每张卡都带的定制项:配方、墨色强调色、字体、质感、形状、随机码、整块位置大小 */
export const KIT_DEFAULTS = {
  recipe: "", kInk: "", kAccent: "", kDisplay: "", kTexture: "", kShape: "", kEdge: 0, kTilt: 0, seed: 0,
  ...frameDefaultsOf("box"),
};
function frameDefaultsOf(p: string) {
  return { [`${p}DX`]: 0, [`${p}DY`]: 0, [`${p}DW`]: 0 } as Record<string, number>;
}
export const KIT_CONTROLS = [
  { key: "recipe", label: "风格配方(这张单独用)", type: "select" as const, presetRole: "style" as const, options: [FOLLOW, ...SCRAP_RECIPES.map((r) => ({ label: r.label, value: r.id }))] },
  colorControl("kInk", "墨色"),
  colorControl("kAccent", "强调色"),
  { key: "kDisplay", label: "大字字体", type: "select" as const, presetRole: "style" as const, options: [FOLLOW, { label: "粗黑体", value: "black" }, { label: "宋体", value: "songti" }, { label: "楷体", value: "kaiti" }, { label: "等宽", value: "mono" }, { label: "圆体", value: "round" }, { label: "手写", value: "hand" }] },
  { key: "kTexture", label: "纸张质感", type: "select" as const, presetRole: "style" as const, options: [FOLLOW, { label: "方格", value: "grid" }, { label: "素纸", value: "plain" }, { label: "圆点", value: "dots" }, { label: "横线", value: "lined" }, { label: "牛皮纤维", value: "kraft" }, { label: "报纸网点", value: "news" }, { label: "蓝图", value: "blueprint" }, { label: "黑板", value: "chalk" }, { label: "和纸", value: "washi" }] },
  { key: "kShape", label: "形状", type: "select" as const, presetRole: "style" as const, options: [FOLLOW, { label: "卡纸(整齐小圆角)", value: "card" }, { label: "撕边", value: "torn" }, { label: "直角", value: "square" }, { label: "圆角", value: "round" }] },
  { key: "kEdge", label: "撕边幅度(0 = 跟随)", type: "range" as const, min: 0, max: 300, step: 5, unit: "%", presetRole: "style" as const },
  { key: "kTilt", label: "倾斜幅度(0 = 跟随)", type: "range" as const, min: 0, max: 250, step: 5, unit: "%", presetRole: "style" as const },
  { key: "seed", label: "手工随机码(换个数字,撕边倾斜笔迹都变)", type: "range" as const, min: 0, max: 99, step: 1, unit: "", presetRole: "style" as const },
];

/** 图片/视频槽的控件。一律走这个:面板才会出上传按钮(只有 img+数字 的键名会自动出,其余要靠 accept) */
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
/** 算出这块的位移和缩放比。baseW 是它默认的宽;缩放用 transform,比例不变,最小缩到 25% */
export function frameGeom(params: object, p: string, baseW: number) {
  const v = params as unknown as Record<string, unknown>;
  return {
    dx: Number(v[`${p}DX`]) || 0,
    dy: Number(v[`${p}DY`]) || 0,
    k: Math.max(0.25, (baseW + (Number(v[`${p}DW`]) || 0)) / baseW),
    drag: { "data-drag-x": `${p}DX`, "data-drag-y": `${p}DY` },
  };
}
/** 缩放把手:横向拖改大小。导出时由 hud.css 隐藏,纵向那一路没人读,只是 Canvas 要成对 */
export const Grip = ({ p }: { p: string }) => (
  <span className="skb-grip" data-drag-x={`${p}DW`} data-drag-y={`${p}GripDY`} title="拖我改大小" />
);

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
const realTime = (x: number) => {
  const { s, anchors, tail } = clockSpeed;
  if (s === 1 || x >= tail) return x;
  let i = 0;
  while (i + 1 < anchors.length && anchors[i + 1] <= x) i++;
  const a = anchors[i], next = anchors[i + 1] ?? Infinity;
  return Math.min(a + (x - a) / s, next);
};

/**
 * 卡片时钟:t 是进场秒数(已按「动画速度」换算),D 是卡长(单卡预览没有卡长时为 Infinity),exit(dur) 是退场进度。
 * cues:卡自己的卡点(times / xxxAt 之外的),比如字幕每个字被念到的秒
 */
export function useScrapClock(params: { __t?: number; __start?: number; __end?: number }, playToken: number, cues: number[] = []) {
  landScale = 1;
  const raw = useCardElapsed(params, playToken);
  const s = usePlateSpeed();
  const D = typeof params.__end === "number" ? Math.max(0, params.__end - (params.__start ?? 0)) : Infinity;
  const tail = Number.isFinite(D) ? Math.max(0, D - SPEED_TAIL) : Infinity;
  // tail 也算一个卡点:快放的动作停在它前面等,过了它按原速走到退场
  const anchors = cueAnchors(params, cues).filter((x) => x < tail);
  clockSpeed = { s, anchors: Number.isFinite(tail) ? [...anchors, tail] : anchors, tail };
  const tc = Math.min(raw, D);
  const t = speedTime(tc);
  return { t, D, exit: (dur: number) => (Number.isFinite(D) ? eIn(prog(tc, D - dur, D)) : 0) };
}

/** 拆成逐字动画的小块:英文单词不拆,句末标点跟着上一个字,不落到行首 */
export const tokens = (s: string) => (s ?? "").trim().match(/(?:[A-Za-z0-9]+|\S)[，。！？、：；,.!?:;）)」”]*|\s/gu) ?? [];

/** 太长先换行、再缩字:两行放得下就不动字号 */
export const fitSize = (n: number, base: number, min: number, perLine: number) =>
  n <= perLine * 2 ? base : Math.max(min, Math.floor((base * perLine * 2) / n));

/** 估算一串字占几个字宽:全角算 1,半角算 0.56。逐字动画量不到真实宽度,排版靠它 */
export const emW = (s: string) => Array.from(s ?? "").reduce((a, c) => a + (c.charCodeAt(0) < 128 ? 0.56 : 1), 0);

/**
 * 约定范围内的长文案:在一块 w×h 里排得下的最大字号。先换行再缩字,不小于 min。
 * 到 min 还放不下,用 clipEm 截断加省略号,不许叠字、出画。
 */
export function fitBox(s: string, w: number, h: number, max: number, min: number, lh = 1.25) {
  const em = Math.max(1, emW(s));
  for (let fs = Math.round(max); fs > min; fs -= 2) {
    const lines = Math.ceil((em * fs * 1.08) / w);
    if (lines * fs * lh <= h) return fs;
  }
  return min;
}
/** 这个字号下一块 w×h 最多放多少字宽 */
export const boxEm = (w: number, h: number, fs: number, lh = 1.25) => Math.floor(w / fs / 1.08) * Math.max(1, Math.floor(h / (fs * lh)));
/** 超过 maxEm 个字宽就截断加省略号 */
export function clipEm(s: string, maxEm: number) {
  const str = String(s ?? "");
  if (emW(str) <= maxEm + 0.01) return str; // 字号常是除出来的,恰好放下时别被浮点误差截掉
  let out = "", n = 0;
  for (const c of str) {
    n += c.charCodeAt(0) < 128 ? 0.56 : 1;
    if (n > maxEm - 1) break;
    out += c;
  }
  return `${out.trimEnd()}…`;
}

const WORD_SEG = new Intl.Segmenter("zh", { granularity: "word" });
/** 按词切:换行不拆「产出」这样的词,标点粘在前一个词后面,不落到行首 */
export function wordTokens(s: string) {
  const out: string[] = [];
  for (const { segment } of WORD_SEG.segment((s ?? "").trim())) {
    if (out.length && /^[，。！？、：；,.!?:;）)」”》…]+$/.test(segment)) out[out.length - 1] += segment;
    else out.push(segment);
  }
  return out;
}

/**
 * 把几段字一起排进 w×h,要算每行宽度(划线、荧光笔、走笔)的卡用它。先换行、再一起缩字,不小于 min;
 * 到 min 还放不下,从最长的那段往回截,末行加省略号。gap 是段间距。
 */
export function flowRows(texts: string[], w: number, h: number, max: number, min: number, lh = 1.25, gap = 0, keep = "") {
  const wrap = (s: string, fs: number) => {
    const rows: string[][] = [[]];
    let cur = 0;
    // keep 是不能被换行拆开的词(荧光笔要划的那个),放得下一行就整个走
    const at = keep ? s.indexOf(keep) : -1;
    const toks = at >= 0 ? [...wordTokens(s.slice(0, at)), keep, ...wordTokens(s.slice(at + keep.length))] : wordTokens(s);
    for (const tk of toks) {
      for (const x of emW(tk) * fs * 1.04 > w ? Array.from(tk) : [tk]) {
        const c = emW(x) * fs * 1.04;
        if (cur + c > w && rows[rows.length - 1].length) { rows.push([]); cur = 0; if (!x.trim()) continue; }
        rows[rows.length - 1].push(x);
        cur += c;
      }
    }
    // 哪一行只剩孤字:从上一行挪词下来(挪下来不会超宽,这行本来就短)
    for (let i = rows.length - 1; i > 0; i--) {
      while (emW(rows[i].join("").replace(/[，。！？、：；,.!?:;）)」”》…]/g, "")) <= 2 && rows[i - 1].length > 1) rows[i].unshift(rows[i - 1].pop()!);
    }
    return rows.map((r) => r.join("").trim()).filter(Boolean);
  };
  const room = (fs: number) => (h - gap * Math.max(0, texts.filter((x) => x.trim()).length - 1)) / (fs * lh);
  let fs = Math.round(max);
  let blocks = texts.map((x) => wrap(x, fs));
  while (fs > min && blocks.reduce((a, b) => a + b.length, 0) > room(fs)) {
    fs = Math.max(min, fs - 2);
    blocks = texts.map((x) => wrap(x, fs));
  }
  // 末行只剩一两个字:字号最多再缩到 72%,能收回去就收
  const orphan = (bs: string[][]) => bs.some((b) => b.length > 1 && emW(b[b.length - 1]) <= 2);
  if (orphan(blocks)) {
    for (let f = fs - 2; f >= Math.max(min, fs * 0.72); f -= 2) {
      const next = texts.map((x) => wrap(x, f));
      if (!orphan(next) && next.reduce((a, b) => a + b.length, 0) <= blocks.reduce((a, b) => a + b.length, 0)) { fs = f; blocks = next; break; }
    }
  }
  const cap = Math.max(1, Math.floor(room(fs)));
  const cut = new Set<number>();
  while (blocks.reduce((a, b) => a + b.length, 0) > cap) {
    const i = blocks.reduce((best, b, j) => (b.length > blocks[best].length ? j : best), 0);
    blocks[i] = blocks[i].slice(0, -1);
    cut.add(i);
  }
  cut.forEach((i) => { const b = blocks[i]; if (b.length) b[b.length - 1] = `${clipEm(b[b.length - 1], Math.max(2, w / fs / 1.04 - 1))}…`.replace(/……$/, "…"); });
  return { fs, blocks, cut: cut.size > 0 };
}

/** 面板「增加一项」列表的值:各项用 | 分开。空项不算。只有一个字段的列表用这个,内容里的逗号原样保留 */
export const listItems = (s: string, max: number) =>
  String(s ?? "").split("|").map((x) => x.trim()).filter(Boolean).slice(0, max);

/** 同 listItems,但放不下时有提示:超过 max 条时,最后一格写「其余 N 条」,不把几条的字挤成一条 */
export const listKeep = (s: string, max: number) => {
  const all = listItems(s, Infinity);
  return all.length <= max ? all : [...all.slice(0, max - 1), `其余 ${all.length - max + 1} 条`];
};

/** 一项里按中英文逗号拆字段。fields = 最多几段,多出来的逗号留在最后一段里(一句话里本来就有逗号) */
export const listFields = (x: string, fields = Infinity) => {
  const out: string[] = [];
  let rest = x;
  while (out.length < fields - 1) {
    const m = rest.search(/[,，]/);
    if (m < 0) break;
    out.push(rest.slice(0, m).trim());
    rest = rest.slice(m + 1);
  }
  return [...out, rest.trim()];
};
export const listRows = (s: string, max: number, fields = Infinity) => listItems(s, max).map((x) => listFields(x, fields));

/** 超过 max 条时均匀抽样,第一条和最后一条一定留着(趋势的终值不能丢) */
export function sampleEnds<T>(list: T[], max: number): T[] {
  if (list.length <= max) return list;
  return Array.from({ length: max }, (_, i) => list[Math.round((i * (list.length - 1)) / (max - 1))]);
}

/** 排的动作比卡长还久时整体加快,保证在退场前演完。E 是全部演完的秒 */
export const fitClock = (t: number, D: number, E: number) => {
  // 卡比动画短时整段压快,卡里算的落点是压快前的时间。记下倍数,ScrapStage 写落点时换回真实时间
  const fast = Number.isFinite(D) && D > 1 && E > D - 0.45;
  landScale = fast ? (D - 0.45) / E : 1;
  return fast ? t * (E / (D - 0.45)) : t;
};
let landScale = 1;

/** 按序号取固定的伪随机数,同一帧永远一样 */
export const rnd = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
type Pt = [number, number];

/* ============ 配色判断:配方换了颜色也读得清 ============ */
const rgbOf = (hex: string) => {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
  return m ? m.slice(1).map((x) => parseInt(x, 16)) : null;
};
const lumOf = (hex: string) => {
  const c = rgbOf(hex);
  if (!c) return null;
  const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** 两个颜色的对比度(1-21)。读不出的颜色(用户填的 rgba 等)按够用算 */
export const contrast = (a: string, b: string) => {
  const A = lumOf(a), B = lumOf(b);
  return A == null || B == null ? 21 : (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05);
};
const satOf = (hex: string) => { const c = rgbOf(hex); return c ? Math.max(...c) - Math.min(...c) : 0; };
/** 一条撕出来的边:大弯加细碎锯齿,首尾正好落在两个端点上 */
export function tornLine(x0: number, y0: number, x1: number, y1: number, seed: number, amp = 6, step = 12): Pt[] {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const n = Math.max(2, Math.round(len / step));
  const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    const taper = Math.min(1, Math.min(u, 1 - u) * 12);
    const off = taper * (amp * 1.6 * Math.sin(u * 7 + seed) + amp * 0.8 * Math.sin(u * 19 + seed * 2) + amp * (rnd(seed + i * 1.37) - 0.5) * 1.5);
    return [x0 + (x1 - x0) * u + nx * off, y0 + (y1 - y0) * u + ny * off] as Pt;
  });
}
export const polyCss = (pts: Pt[]) => `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",")})`;
/** 四边都是撕边的一块纸 */
export const tornRect = (w: number, h: number, seed: number, amp = 4, step = 14): Pt[] => [
  ...tornLine(0, 0, w, 0, seed, amp, step),
  ...tornLine(w, 0, w, h, seed + 1, amp, step).slice(1),
  ...tornLine(w, h, 0, h, seed + 2, amp, step).slice(1),
  ...tornLine(0, h, 0, 0, seed + 3, amp, step).slice(1),
];

/** 不撕边时的纸:小圆角,用多边形画,clip-path 能直接替换撕边 */
export const roundRect = (w: number, h: number, r = 12): Pt[] => {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  const arc = (cx: number, cy: number, a0: number) => Array.from({ length: 5 }, (_, i) => {
    const a = ((a0 + i * 22.5) * Math.PI) / 180;
    return [cx + Math.cos(a) * k, cy + Math.sin(a) * k] as Pt;
  });
  return [...arc(w - k, k, -90), ...arc(w - k, h - k, 0), ...arc(k, h - k, 90), ...arc(k, k, 180)];
};

/** 纸片外观:索引卡(厚边) / 折角 / 层叠(底下错开一层强调色) */
export type PaperSkin = "card" | "curl" | "layer";
export const SKIN_CONTROL = {
  key: "skin", label: "纸片外观", type: "select" as const, presetRole: "style" as const,
  options: [{ label: "硬卡", value: "card" }, { label: "折角", value: "curl" }, { label: "层叠", value: "layer" }],
};
/** 一块纸片的底:铺满父元素(父元素给宽高)。形状选「撕边」时退回撕边 */
export function PaperFace({ kit, skin, w, h, seed = 0, bg, ply }: { kit: Kit; skin?: string; w: number; h: number; seed?: number; bg?: string; ply?: string }) {
  if (kit.edgeK > 0) return <div className="skb-pf" style={{ backgroundColor: bg, boxShadow: "none", clipPath: polyCss(kit.tornRect(w, h, seed, 3, 16)) }} />;
  const r = kit.shape === "square" ? 0 : kit.shape === "round" ? 24 : 12;
  const c = Math.round(Math.min(34, w * 0.22, h * 0.4));
  const curl = skin === "curl";
  return (
    <>
      {skin === "layer" && <i className="skb-pf-ply" style={{ borderRadius: r, backgroundColor: ply || kit.accent }} />}
      <div className="skb-pf" data-skin={skin || "card"} style={{ borderRadius: r, backgroundColor: bg, clipPath: curl ? polyCss([[0, 0], [w, 0], [w, h - c], [w - c, h], [0, h]]) : undefined }} />
      {curl && (
        <svg className="skb-pf-flap" width={w} height={h} aria-hidden>
          <polygon points={`${w},${h - c} ${w - c},${h} ${w - c},${h - c}`} style={{ fill: bg || "var(--skb-card)" }} />
          <polygon points={`${w},${h - c} ${w - c},${h} ${w - c},${h - c}`} fill="url(#skb-pf-fold)" />
          <defs><linearGradient id="skb-pf-fold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.35" /><stop offset="1" stopColor="#000" stopOpacity="0.22" /></linearGradient></defs>
        </svg>
      )}
    </>
  );
}

/** 手工随机码传给笔迹:Stroke、HandText 不用每张卡自己接 */
const SeedCtx = createContext(0);

/**
 * 算出这张卡这一帧用的整套设定。fb 是卡自己的默认纸色和手写体。
 * seed = 0 时所有手工随机量都是 0,画面和没有这套机制时一样。
 */
export function resolveKit(params: object, fb: { paper?: ScrapPaper; hand?: ScrapHand } = {}) {
  const p = params as Record<string, unknown>;
  const own = parseRecipe(p.recipeData, "scrap") ?? SCRAP_RECIPES.find((r) => r.id === p.recipe);
  const tok = resolveTokens<KitTokens>(
    { ...KIT_BASE, paper: fb.paper || KIT_BASE.paper, hand: fb.hand || KIT_BASE.hand },
    getDocStyleKit("scrap"),
    own,
    {
      paper: p.paper, hand: p.hand, ink: p.kInk, cardInk: p.kInk, accent: p.kAccent,
      display: p.kDisplay, texture: p.kTexture, shape: p.kShape,
      // 滑杆没有「空」:0 = 跟随
      edge: Number(p.kEdge) > 0 ? p.kEdge : undefined, tilt: Number(p.kTilt) > 0 ? p.kTilt : undefined,
    },
  );
  tok.paper = PAPERS[tok.paper as keyof typeof PAPERS] ?? tok.paper;
  const seed = Number(p.seed) || 0;
  const sd = seed * 7.31;
  const edge = tok.shape === "torn" ? tok.edge / 100 : 0;
  const tiltK = tok.tilt / 100;
  const hand = HANDS[tok.hand as keyof typeof HANDS] ?? HANDS.hannotate;
  const vivid = satOf(tok.card) > 110;
  const sheet = vivid ? tok.paper : tok.card, sheetInk = vivid ? tok.ink : tok.cardInk;
  return {
    ...tok,
    seed,
    edgeK: edge,
    tiltK,
    /** 带随机码和撕边幅度的撕边 */
    torn: (x0: number, y0: number, x1: number, y1: number, s: number, amp = 6, step = 12) => tornLine(x0, y0, x1, y1, s + sd, amp * edge, step),
    /** 撕边形状才撕;卡纸/直角/圆角都是整齐的边 */
    tornRect: (w: number, h: number, s: number, amp = 4, step = 14) => (edge ? tornRect(w, h, s + sd, amp * edge, step) : roundRect(w, h, tok.shape === "square" ? 0 : tok.shape === "round" ? 28 : 12)),
    rnd: (n: number) => rnd(n + sd),
    /** 手工抖动:seed = 0 时是 0。i 是第几块,mag 是最大幅度 */
    jit: (i: number, mag: number) => (seed ? (rnd(i * 3.17 + seed * 9.73) - 0.5) * 2 * mag * tiltK : 0),
    /** 卡里写死的转角:按倾斜幅度放大缩小,再加上随机码的抖动 */
    rot: (deg: number, i = 0, mag = 3.5) => deg * tiltK + (seed ? (rnd(i * 3.17 + seed * 9.73) - 0.5) * 2 * mag * tiltK : 0),
    vars: {
      ["--skb-paper" as string]: tok.paper,
      ["--skb-ink" as string]: tok.ink,
      ["--skb-card" as string]: tok.card,
      ["--skb-card-ink" as string]: tok.cardInk,
      ["--skb-acc" as string]: tok.accent,
      ["--skb-on-acc" as string]: tok.onAccent,
      ["--skb-tape" as string]: tok.tape,
      ["--skb-hand" as string]: hand,
      ["--skb-display" as string]: tok.display === "hand" ? hand : DISPLAYS[tok.display] ?? DISPLAYS.black,
      ["--skb-num" as string]: tok.num === "hand" ? hand : NUMS[tok.num] ?? NUMS.georgia,
      ["--skb-r" as string]: tok.shape === "round" ? "28px" : tok.shape === "card" ? "12px" : "0px",
    } as CSSProperties,
    tex: tok.texture,
    /** 写字用的纸:配方的纸片色太艳(荧光绿)时换成纸色,红笔、灰字压上去才不发颤 */
    sheet,
    sheetInk,
    sheetVars: { ["--skb-card" as string]: sheet, ["--skb-card-ink" as string]: sheetInk } as CSSProperties,
    /** 写在纸片上的笔色:强调色和纸对比不够(黑板、蓝晒的黄)就换墨色,不然看不见 */
    penOnCard: contrast(sheet, tok.accent) < 3.2 ? sheetInk : tok.accent,
    /** fg 压在 bg 上读得清就用 fg,否则用 fallback */
    readable: (bg: string, fg: string, fallback: string) => (contrast(bg, fg) < 3.2 ? fallback : fg),
    /** 荧光笔色:盖住字后字还读得清、涂在纸上看得出来的颜色里,挑最艳的一个;太深的兑白 */
    marker: (bg: string, ink: string) => {
      const ok = [tok.accent2, tok.accent, tok.accent4, tok.accent3, tok.cover, tok.card].filter((c) => contrast(c, ink) >= 3 && contrast(c, bg) >= 1.25);
      const pick = ok.length ? ok.reduce((a, b) => (satOf(b) > satOf(a) ? b : a)) : tok.cover;
      return (lumOf(pick) ?? 1) < 0.24 ? `color-mix(in srgb, ${pick} 46%, #fff)` : pick;
    },
    /** 这个底色上该用深字还是浅字 */
    on: (hex: string) => {
      const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
      if (!m) return "#fbf4e4";
      const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16));
      return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#1d1a14" : "#fbf4e4";
    },
  };
}
export type Kit = ReturnType<typeof resolveKit>;

/** 铺满画面的卡根。kit 决定纸、墨、字和质感;整屏的纸由 .skb-paper 铺,不铺就是透明层 */
export function ScrapStage({
  kit, lands, itemLands, style, children, className = "", data,
}: {
  kit: Kit;
  data?: Record<string, string>;
  lands?: string;
  /** 逐条落点:第几条「落定、看得清」的时刻(秒,相对卡开始)。卡点工具靠它把 times 对准词,见 scripts/card-landing.ts */
  itemLands?: number[];
  style?: CSSProperties;
  className?: string;
  children: ReactNode;
}) {
  const stage = useStageSize();
  return (
    <SeedCtx.Provider value={kit.seed}>
      <div
        className={`hud skb ${className}`}
        data-land={lands?.split(",").map((x) => f2(realTime(parseFloat(x) * landScale))).join(",")}
        data-land-items={itemLands?.map((x) => f2(realTime(x * landScale))).join(",")}
        data-tex={kit.tex}
        {...data}
        style={{ width: stage.w, height: stage.h, ...kit.vars, ...style }}
      >
        {children}
      </div>
    </SeedCtx.Provider>
  );
}

/** 不铺满的卡(挂在锚点上)用它把随机码传给笔迹 */
export const SeedScope = ({ seed, children }: { seed: number; children: ReactNode }) => <SeedCtx.Provider value={seed}>{children}</SeedCtx.Provider>;

/** 整屏的纸。拖纸 = 挪整块内容(boxDX / boxDY),纸本身不动,不露底 */
export const PaperBg = () => <div className="skb-paper" data-drag-x="boxDX" data-drag-y="boxDY" />;

/** 整块内容的位置和大小。默认值不产生任何变换 */
export function KitBox({ params, children, origin = "50% 50%" }: { params: object; children: ReactNode; origin?: string }) {
  const g = frameGeom(params, "box", 1000);
  if (!g.dx && !g.dy && g.k === 1) return <>{children}</>;
  return <div style={{ position: "absolute", inset: 0, pointerEvents: "none", transformOrigin: origin, transform: `translate(${f2(g.dx)}px,${f2(g.dy)}px) scale(${f2(g.k)})` }}>{children}</div>;
}

/* ============ 不盖人的卡:和 cam-frame 摆开 ============ */

type Rect = { x: number; y: number; w: number; h: number };
export const camBoxOf = (params: object) => (params as { __camBox?: Rect }).__camBox;
/** 这块和同屏的取景框碰不碰 */
export function camHits(params: object, b: Rect) {
  const c = camBoxOf(params);
  return !!c && hitRect(b, c);
}
/**
 * 版式要在两个选择之间换(贴左还是贴右、哪个角):pick 拿到「这个框碰不碰窗」,返回选哪个。
 * v 是这一刻用的,k 在换的时刻前后走 1→0→1,卡用它收回去再从新位置出来。纯时间函数,所有换边都走这里,不会跳帧。
 */
export function camFlip<T>(params: object, pick: (hit: (b: Rect) => boolean) => T) {
  const p = params as AvoidScene;
  return trailFlip(sceneTrail(p), (s, i) => pick((b) => (!!s && hitRect(b, s.box)) || !!p.__spotTrail?.[i]?.some((r) => hitRect(b, r))));
}
/** 贴边的卡换边:想待的这边被窗压住、另一边空着才换。rectAt(true) 是贴右时的框。k 给卡收回去再出来用 */
export const sideFlip = (params: object, want: boolean, rectAt: (right: boolean) => Rect) =>
  camFlip(params, (hit) => (hit(rectAt(want)) && !hit(rectAt(!want)) ? !want : want));
/** 同屏不肯让的块 */
export const holdsOf = (params: object) => (params as { __holds?: Rect[] }).__holds ?? [];
/** 这块和满屏的脸或窗里的脸碰不碰 */
export function faceHits(params: object, stage: { w: number; h: number }, b: Rect) {
  const s = (params as AvoidScene).__camTrail?.[TRAIL_MID];
  return hitRect(b, s?.face ?? stageFace(stage));
}
export function CamAvoid({ params, stage, box, edge, ways, bleed = 0, fit = true, children }: { params: object; stage: { w: number; h: number }; box: Rect; edge?: "left" | "right" | "bottom"; ways?: CapWay[]; bleed?: number; fit?: boolean; children: ReactNode }) {
  const f = fit ? faceFit(params, stage, { x: box.x - bleed, y: box.y - bleed, w: box.w + bleed * 2, h: box.h + bleed * 2 }, edge) : NO_MOVE;
  const a = blockMove(params, stage, { x: box.x * f.k + f.dx, y: box.y * f.k + f.dy, w: box.w * f.k, h: box.h * f.k }, edge, ways);
  const m = { k: a.k * f.k, dx: f.dx * a.k + a.dx, dy: f.dy * a.k + a.dy };
  if (isNoMove(m)) return <>{children}</>;
  return <div style={{ position: "absolute", inset: 0, pointerEvents: "none", transformOrigin: "0 0", transform: `translate(${f2(m.dx)}px,${f2(m.dy)}px) scale(${m.k.toFixed(3)})` }}>{children}</div>;
}

/**
 * 不盖人的卡的内容块:能拖、能拖角改大小(boxDX/DY/DW),和 cam-frame 同屏时自动让开。
 * edge:贴边伸进来的卡写明贴哪条边,让开时不离开它。avoid={false}:指向类卡不能整块平移,自己算怎么让。
 * ways:碰到字幕时怎么让,按顺序试(抬、缩、换边、下移),见 stageAvoid.ts;[] = 不让,要配 def.holdZone。
 * bleed:画到框外多少(转角、胶带、吊钉),躲脸时算进去。
 */
export function ScrapBlock({ params, stage, x, y, w, h, className = "", edge, avoid = true, ways, bleed, children }: { params: object; stage: { w: number; h: number }; x: number; y: number; w: number; h: number; className?: string; edge?: "left" | "right" | "bottom"; avoid?: boolean; ways?: CapWay[]; bleed?: number; children: ReactNode }) {
  const g = frameGeom(params, "box", w);
  const block = (
    <div className={`skb-drag ${className}`} {...g.drag} data-fx-role="frame" style={{ position: "absolute", left: x, top: y, width: w, height: h, transformOrigin: "0 0", transform: `translate(${f2(g.dx)}px,${f2(g.dy)}px) scale(${f2(g.k)})` }}>
      {children}
      <Grip p="box" />
    </div>
  );
  if (!avoid) return block;
  return <CamAvoid params={params} stage={stage} edge={edge} ways={ways} bleed={bleed} box={{ x: x + g.dx, y: y + g.dy, w: w * g.k, h: h * g.k }}>{block}</CamAvoid>;
}

/**
 * 素材的真实比例(高/宽),框跟着它走才不裁主体。从素材元素自己的加载事件读,图、预览的视频、导出的视频帧图都走得通;
 * 读到前是 null,卡先按默认框 + 完整显示。把 bind 铺在素材外面那层。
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
/** 素材怎么放:默认完整显示,框跟比例;铺满才可能裁边 */
export const FIT_CONTROL = { key: "fit", label: "素材显示", type: "select" as const, options: [{ label: "完整显示(框跟素材比例)", value: "contain" }, { label: "铺满框(可能裁边)", value: "cover" }] };

/** 手写字:逐字写出。at 是开始秒,step 是字间隔 */
export function HandText({ text, t, at, step = 0.045, rise = 10 }: { text: string; t: number; at: number; step?: number; rise?: number }) {
  const seed = useContext(SeedCtx);
  return (
    <>
      {tokens(text).map((w, j) => {
        const k = eOut(prog(t, at + j * step, at + 0.2 + j * step));
        // 随机码换一个,每个字的歪斜和高低都换一套;0 就是端正的
        const jig = seed ? ` translateY(${f2((rnd(j * 2.3 + seed * 5.1) - 0.5) * 7)}px) rotate(${f2((rnd(j * 4.7 + seed * 3.3) - 0.5) * 6)}deg)` : "";
        return (
          <span key={j} className="skb-w" style={{ opacity: f2(k), transform: `translateY(${f2((1 - k) * rise)}px)${jig}` }}>
            {w}
          </span>
        );
      })}
    </>
  );
}

/** 笔迹抖动:路径里每个数都挪一点,同一个随机码永远挪成一样 */
function wobble(d: string, seed: number) {
  let i = 0;
  const amp = Math.max(0.6, Math.min(3, d.length / 40));
  return d.replace(/-?\d+(?:\.\d+)?/g, (m) => (Number(m) + (rnd(++i * 1.91 + seed * 6.7) - 0.5) * amp).toFixed(1));
}

/** 一笔画出来的线。k = 0 时完全不显示,不留圆头小点 */
export function Stroke({ d, k, className, style }: { d: string; k: number; className?: string; style?: CSSProperties }) {
  const seed = useContext(SeedCtx);
  return (
    <path
      className={className}
      style={style}
      pathLength={1}
      strokeDasharray="1"
      strokeDashoffset={f2(1 - k)}
      opacity={k > 0 ? 1 : 0}
      d={seed ? wobble(d, seed) : d}
    />
  );
}

/** 手绘下划线:宽度跟父元素走 */
export function Underline({ k }: { k: number }) {
  return (
    <svg className="skb-ul" viewBox="0 0 400 14" preserveAspectRatio="none" aria-hidden>
      <Stroke k={k} d="M3 8c60-7 118 5 180 0s130-5 214 1" />
    </svg>
  );
}

/** 没填素材时的示意:一块虚线框,写明「待放素材」。不画假图,观众一眼能分清这是没放还是放了张风景 */
export function MediaMock(_: { hue?: number } = {}) {
  return (
    <div className="skb-mock" style={{ background: "color-mix(in srgb, var(--skb-card) 86%, #888)", display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box", border: "5px dashed color-mix(in srgb, var(--skb-card-ink) 45%, transparent)", color: "color-mix(in srgb, var(--skb-card-ink) 70%, transparent)", fontFamily: "var(--skb-hand)", fontSize: 40, fontWeight: 600 }}>
      待放素材
    </div>
  );
}

/**
 * 竖版下巴以下的块:竖版字幕默认底边 1540,必然撞上。卡不让(ways={v ? [] : undefined}),写这个 holdZone 让字幕排到它下面。
 * 有运镜窗时卡被窗挤到哪,字幕就躲到哪(follow)。这张卡不在场时不占位,见 styleSets.ts。
 */
export const holdBelowChin = (_p: Record<string, unknown>, ratio: "h" | "v" | "4:3") =>
  ratio === "v" ? { x: 50, y: 1296, w: 980, h: 420, follow: true } : null;

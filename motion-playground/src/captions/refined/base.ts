/**
 * 精修版动效字幕 · 共用底座
 *
 * 每种精修样式只写一个 RefinedStyleDef(字号比例 + 每个字每一帧的姿态 + 强调词装饰),
 * 其余全由底座包办:强调词识别(和原版同一套规则)、拆字/英文词成组、自动换两行、
 * 描边投影、时间缩放(入场速度 + 短句压缩)、退场时刻。
 *
 * 画面是时间的纯函数:所有函数只吃 age(本句已过秒数)和参数,不读 DOM、不用随机数,
 * 导出逐帧确定。
 */
import type { ReactNode } from 'react';
import { captionRows } from '../keywordSegments';

/* ---------------- 缓动 / 弹簧 ---------------- */

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const easeOutCubic = (k: number) => 1 - Math.pow(1 - clamp(k), 3);
export const easeInCubic = (k: number) => Math.pow(clamp(k), 3);
export const easeInOutCubic = (k: number) => { const x = clamp(k); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const easeOutQuint = (k: number) => 1 - Math.pow(1 - clamp(k), 5);
export const easeInQuad = (k: number) => clamp(k) * clamp(k);
export const easeOutExpo = (k: number) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(k)));
export const easeInOutSine = (k: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(k));
/** 衰减振荡(冲击后的余震、抖动);t<=0 时为 0 */
export const ring = (t: number, freq: number, decay: number, phase = 0) => (t <= 0 ? 0 : Math.exp(-decay * t) * Math.sin(2 * Math.PI * freq * t + phase));
/** 整句当一个整体缩放 S 倍时,单个字(只能绕自己中心缩放)要补的位移 [dx, dy] */
export function wholeScaleOffset(l: RefinedLayout, u: RefinedUnit, S: number): [number, number] {
  return [u.cx * (S - 1), (u.line - (l.lines.length - 1) / 2) * l.lineHeightPx * (S - 1)];
}
/** 本单元实际字号(px,强调词已乘 emScale) */
export const unitFontPx = (l: RefinedLayout, u: RefinedUnit) => l.fontPx * (u.em ? l.emScale : 1);
/** 绕字中心做纵向缩放 sy 时,要把字底钉在基线上需补的 y 位移(压扁/拉长类动作用) */
export const baselinePin = (l: RefinedLayout, u: RefinedUnit, sy: number) => (1 - sy) * 0.4 * unitFontPx(l, u);
/** 阻尼弹簧 0→1(带过冲);t 秒,freq 赫兹,zeta 阻尼比(<1) */
export function spring(t: number, freq: number, zeta: number) {
  if (t <= 0) return 0;
  const w = 2 * Math.PI * freq, wd = w * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + (zeta * w / wd) * Math.sin(wd * t));
}

/* ---------------- 颜色 ---------------- */

function hexRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split('').map(c => c + c).join('') : m[1];
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}
/** 两色混合(k=0 → a,k=1 → b);解析不了的颜色原样返回 a */
export function mixColor(a: string, b: string, k: number) {
  const x = hexRgb(a), y = hexRgb(b);
  if (!x || !y) return a;
  return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], clamp(k)))).join(',')})`;
}

/* ---------------- 描边 + 投影(可读性,不靠底板) ---------------- */

/**
 * 三层文字阴影:细暗描边 + 近投影 + 远柔影。px = 当前字号 / 样式参考字号,阴影随字号等比。
 * strokeOn 时细边换成用户的描边(宽度 strokeW、颜色 strokeColor,圆角环形描边);关掉时用原作的 1px 细边。
 * 注意:舞台的「光晕总开关」默认会清掉 .hud 里所有 text-shadow,精修字靠 captions.css 里的
 * [data-refined] 规则把 --rcap-shadow 救回来。
 */
export function refinedShadow(px: number, strokeOn: boolean, strokeW: number, strokeColor: string) {
  const far = `0 ${3 * px}px ${6 * px}px rgba(0,0,0,.45), 0 ${8 * px}px ${26 * px}px rgba(0,0,0,.30)`;
  if (!strokeOn || strokeW <= 0) {
    const e = Math.max(1, px).toFixed(2), c = 'rgba(8,8,12,.55)';
    return `0 0 ${1.5 * px}px rgba(8,8,12,.85), ${e}px ${e}px 0 ${c}, -${e}px ${e}px 0 ${c}, ${e}px -${e}px 0 ${c}, -${e}px -${e}px 0 ${c}, ${far}`;
  }
  const ring: string[] = [];
  const n = Math.max(16, Math.ceil(strokeW * 8));
  for (const [r, k] of [[1, n], [0.5, Math.ceil(n / 2)]] as [number, number][]) {
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2;
      ring.push(`${(Math.cos(a) * strokeW * r).toFixed(2)}px ${(Math.sin(a) * strokeW * r).toFixed(2)}px 0 ${strokeColor}`);
    }
  }
  return `${ring.join(', ')}, ${far}`;
}

/* ---------------- 拆字 / 宽度估算 / 换行 ---------------- */

/** 一个动画单元:一个汉字/标点,或一整个英文词/数字串(不拆开) */
export interface RefinedUnit {
  text: string;
  em: boolean;
  /** 所属强调词组下标,普通字 = -1 */
  group: number;
  line: number;
  /** 全句按出场顺序的序号(direction=right 时从右往左数) */
  seq: number;
  /** 本行内按出场顺序的序号 */
  lineSeq: number;
  lineLen: number;
  /** 估算的本单元中心横坐标(px,相对本行中心),给「推开邻字」这类按距离衰减的动作用 */
  cx: number;
  w: number;
}
export interface RefinedGroup { index: number; line: number; units: RefinedUnit[]; cx: number; w: number }
export interface RefinedLayout {
  lines: RefinedUnit[][];
  units: RefinedUnit[];
  groups: RefinedGroup[];
  /** 实际字号(已含样式系数、放不下时的缩小) */
  fontPx: number;
  /** 强调词相对正文的字号倍数 */
  emScale: number;
  lineHeightPx: number;
  /** fontPx / 样式参考字号,像素类动作幅度乘它 */
  px: number;
}

const NO_LINE_START = /^[，。、！？；：,.!?;:）)\]」』”’…—%]/;
const SOFT_LINE_END = /[，、；：,;:]$/;
const isWide = (ch: string) => /[⺀-鿿豈-﫿︰-﹏＀-￯　-〿]/.test(ch);

/** 字宽估算(单位 em,不含字距)。纯算术不量 DOM,导出逐帧一致;只用来换行和定位,偏差几像素无妨 */
export function glyphEm(text: string) {
  let w = 0;
  for (const ch of text) w += ch === ' ' ? 0.3 : isWide(ch) ? 1 : /[A-Z0-9]/.test(ch) ? 0.64 : /[a-z]/.test(ch) ? 0.56 : 0.34;
  return w;
}

type RawUnit = { text: string; em: boolean; group: number };

/** 一行文字切成动画单元:英文词/数字串整体一个单元,其余逐字 */
function splitUnits(segs: { clean: string; keyword: boolean }[], groupOf: (segIndex: number) => number): RawUnit[] {
  const out: RawUnit[] = [];
  segs.forEach((s, i) => {
    const group = s.keyword ? groupOf(i) : -1;
    for (const m of s.clean.matchAll(/[A-Za-z0-9][A-Za-z0-9'’.\-+%]*|\s|./gu)) out.push({ text: m[0], em: s.keyword, group });
  });
  return out;
}

const trimLine = (u: RawUnit[]) => {
  let a = 0, b = u.length;
  while (a < b && u[a].text.trim() === '') a++;
  while (b > a && u[b - 1].text.trim() === '') b--;
  return u.slice(a, b);
};

/**
 * 一行放不下时找一个断点拆成两行:不拆英文词、行首不放标点、行尾的逗号顿号去掉;
 * 两行尽量等长,能在标点处断就优先在标点处断(和原作一样「去掉行尾逗号」)。
 */
function breakTwo(units: RawUnit[], widthOf: (u: RawUnit[]) => number): RawUnit[][] {
  const total = widthOf(units);
  let best = -1, bestCost = Infinity;
  for (let i = 1; i < units.length; i++) {
    const next = units[i], prev = units[i - 1];
    if (NO_LINE_START.test(next.text)) continue;
    const a = trimLine(units.slice(0, i)), b = trimLine(units.slice(i));
    if (!a.length || !b.length) continue;
    const wa = widthOf(a), wb = widthOf(b);
    let cost = Math.abs(wa - wb) + Math.max(wa, wb) * 0.2;
    if (SOFT_LINE_END.test(prev.text) || /[。！？.!?]$/.test(prev.text)) cost -= total * 0.3;
    else if (prev.text === ' ') cost -= total * 0.05;
    if (cost < bestCost) { bestCost = cost; best = i; }
  }
  if (best < 0) return [units];
  const a = trimLine(units.slice(0, best));
  while (a.length > 1 && SOFT_LINE_END.test(a[a.length - 1].text)) a.pop();
  return [a, trimLine(units.slice(best))];
}

export interface LayoutInput {
  text: string;
  keyword?: string;
  keywordMode?: string;
  keywordIndex?: number;
  /** 用户字号(captionSize) */
  size: number;
  /** 样式字号系数:精修字号 = captionSize × fontScale */
  fontScale: number;
  /** 强调词字号倍数(已乘 captionEmphasis) */
  emScale: number;
  /** 字距(em) */
  letterSpacing: number;
  lineHeight: number;
  /** 样式参考字号:原作的正文 px,决定 px 系数 */
  refPx: number;
  /** 本句可用最大行宽(px) */
  maxWidth: number;
  /** 舒适阅读行宽(em),超过就换两行,哪怕画面放得下 */
  readEm: number;
  direction?: string;
}

/**
 * 断行 + 编号 + 估算位置。最多两行:原文里手动换行(≤2 行)照用;否则单行放不下就自动拆两行;
 * 两行还放不下就整体缩小字号,保证不出画、竖版左右留白。
 */
export function layoutCaption(o: LayoutInput): RefinedLayout {
  // 独立字幕卡显式传 keyword 时保留原文;仅字幕轨模式解析 *词* 和 / 换行。
  const rows = captionRows(o.text, o.keyword, o.keywordMode, o.keywordIndex);
  let groupCount = 0;
  const rawRows = rows.map(segs => splitUnits(segs, () => groupCount++)).map(trimLine).filter(r => r.length);
  let fontPx = o.size * o.fontScale;
  const widthOf = (u: RawUnit[]) => u.reduce((n, x) => n + (glyphEm(x.text) * (x.em ? o.emScale : 1) + o.letterSpacing * [...x.text].length), 0);
  let lines: RawUnit[][];
  if (rawRows.length === 2) lines = rawRows;
  else {
    const flat = rawRows.length > 2 ? rawRows.flatMap((r, i) => i ? [{ text: ' ', em: false, group: -1 }, ...r] : r) : (rawRows[0] ?? []);
    const limitEm = Math.min(o.maxWidth / fontPx, o.readEm);
    lines = widthOf(flat) <= limitEm ? [flat] : breakTwo(flat, widthOf);
  }
  const widest = Math.max(1e-3, ...lines.map(widthOf));
  if (widest * fontPx > o.maxWidth) fontPx = o.maxWidth / widest;

  // 强调词组重新编号(去掉空组),按行内位置定出场顺序
  const right = o.direction === 'right';
  const units: RefinedUnit[] = [];
  const outLines: RefinedUnit[][] = lines.map((row, line) => {
    const lw = widthOf(row) * fontPx;
    let x = -lw / 2;
    const made = row.map((r, i) => {
      const w = (glyphEm(r.text) * (r.em ? o.emScale : 1) + o.letterSpacing * [...r.text].length) * fontPx;
      const u: RefinedUnit = { text: r.text, em: r.em, group: r.group, line, seq: 0, lineSeq: right ? row.length - 1 - i : i, lineLen: row.length, cx: x + w / 2, w };
      x += w;
      return u;
    });
    return made;
  });
  outLines.forEach(row => [...row].sort((a, b) => a.lineSeq - b.lineSeq).forEach(u => { u.seq = units.length; units.push(u); }));
  // 自动换行可能拆开同一个强调词;每行单独成组,文字和装饰都不能跨行重复。
  // 先按原 group 收集完,再编号,避免新编号碰到后面尚未处理的原编号。
  const groupedUnits = outLines.flatMap(row => {
    const byGroup = new Map<number, RefinedUnit[]>();
    for (const u of row) if (u.em) {
      const gu = byGroup.get(u.group) ?? [];
      gu.push(u);
      byGroup.set(u.group, gu);
    }
    return [...byGroup.values()];
  });
  const groups: RefinedGroup[] = groupedUnits.map((gu, index) => {
    gu.forEach(u => { u.group = index; });
    const l = gu[0].cx - gu[0].w / 2, r = gu[gu.length - 1].cx + gu[gu.length - 1].w / 2;
    return { index, line: gu[0].line, units: gu, cx: (l + r) / 2, w: r - l };
  });
  return { lines: outLines, units, groups, fontPx, emScale: o.emScale, lineHeightPx: fontPx * o.lineHeight, px: fontPx / o.refPx };
}

/* ---------------- 时间:入场速度 + 短句压缩 ---------------- */

/**
 * 样式在「设计时间」里写动作(原作秒数)。实际 age 乘 timeScale 变成设计时间:
 * 入场速度 captionSpeed 直接加速;句子太短装不下「入场 + 最短停留 + 退场」时整体压缩,
 * 不会被截成半截。
 */
export function timeScale(speed: number, duration: number, needSeconds: number) {
  return Math.max(Math.max(0.1, speed), needSeconds / Math.max(0.05, duration));
}

/** 逐字退场进度 0→1:最后一个字恰好在句末收完 */
export function exitProgress(t: number, dur: number, seq: number, lastSeq: number, outDur: number, outStag: number) {
  return clamp((t - (dur - outDur - lastSeq * outStag) - seq * outStag) / outDur);
}

/* ---------------- 样式接口 ---------------- */

export interface GlyphFrame {
  o: number; x: number; y: number; sx: number; sy: number; rot?: number; blur: number; color?: string;
  /** 逐字遮罩(-webkit-mask-image),如擦入的羽化边 */
  mask?: string;
  /** 覆盖本字的阴影(--rcap-shadow);如荧光底色上的深色字不要黑描边 */
  shadow?: string;
  /** 绕水平轴翻转(度,3D)。非 0 时才加 perspective,不给时 transform 与旧版完全一样 */
  rx?: number;
  /** rx 的透视距离(px),默认 600 */
  persp?: number;
  /** 横向剪切(skewX,度),前倾/甩动类动作用。不给时 transform 与旧版完全一样 */
  skew?: number;
  /** 本体字隐身(字面透明,color 照常继承给子层);叠在上面的复制层写 WebkitTextFillColor:'currentcolor' 即可显形 */
  hideText?: boolean;
}

export interface RefinedCtx {
  /** 设计时间(秒,已乘 timeScale) */
  t: number;
  /** 本句设计时长 */
  dur: number;
  layout: RefinedLayout;
  color: string;
  detailA: number;
  detailB: number;
  /** 真实秒数(未乘 timeScale),给要对齐语音时间点的样式(卡拉OK)用 */
  age?: number;
  realDur?: number;
  /** 卡拉OK 逐词分段 / 开始时间(和原版同一参数) */
  karaokeSegments?: string;
  karaokeTimes?: string;
}

export interface RefinedStyleDef {
  /** 精修字号 = captionSize × fontScale(原作字号 / 默认 44) */
  fontScale: number;
  /** 原作正文 px */
  refPx: number;
  /** 原作强调词 / 正文字号比;实际再乘 captionEmphasis */
  emScale: number;
  weight: number;
  emWeight: number;
  letterSpacing: number;
  /** 舒适阅读行宽(em) */
  readEm: number;
  /** 强调词的变形原点 */
  emOrigin?: string;
  /** 本句至少需要多少设计秒才能完整走完入场+停留+退场 */
  needSeconds(layout: RefinedLayout): number;
  glyph(ctx: RefinedCtx, u: RefinedUnit): GlyphFrame;
  /** 强调词组上的装饰(下划线、底色块等),画在组内,组是 position:relative 的 inline-block */
  groupDecor?(ctx: RefinedCtx, g: RefinedGroup): ReactNode;
  /** 单个字上的装饰(光标、擦入光条、卡拉OK 填色层),画在该字 span 内(span 此时 position:relative) */
  glyphDecor?(ctx: RefinedCtx, u: RefinedUnit): ReactNode;
  /** 整行装饰(整行荧光带、整行下划线):有它时该行内容包进 position:relative 的 inline-block,装饰宽度=实际行宽 */
  lineDecor?(ctx: RefinedCtx, line: number, row: RefinedUnit[]): ReactNode;
}

/** 整句统一收尾进度 0→1:句末前 outDur 秒开始,句末恰好收完(整句一起走的退场用) */
export const tailProgress = (t: number, dur: number, outDur: number) => clamp((t - (dur - outDur)) / outDur);

/** direction=right 时底座把行内出场序号倒过来编;据此判断这一句是不是「从右往左」(方向类样式用) */
export const isRightward = (l: RefinedLayout) => l.lines.some(r => r.length > 1 && r[0].lineSeq > r[r.length - 1].lineSeq);
/** 字在本行里离行中心的归一化距离 0(中心)→1(行端),「从中间往两边」类错峰用 */
export function centerRank(l: RefinedLayout, u: RefinedUnit) {
  const row = l.lines[u.line];
  const half = Math.max(1, row.reduce((n, x) => n + x.w, 0) / 2);
  return clamp(Math.abs(u.cx) / half);
}
/**
 * 叠在字上的「复制层」用的阴影变量:样式把本字 shadow 设成 'none'(隐藏本体)后,
 * 复制层写 style={{ ...REFINED_SHADOW_LAYER }} 并加 className="rcap-ch",就能拿回整句的描边投影。
 * 依赖 RefinedCaption 在根节点上同时写的 --rcap-shadow-base。
 */
export const REFINED_SHADOW_LAYER = { ['--rcap-shadow' as string]: 'var(--rcap-shadow-base)' } as Record<string, string>;

/** 确定性伪随机 0→1(同一个 n 永远同一个值;故障抖动、闪烁错峰用,代替 Math.random 保证导出逐帧一致) */
export const hash01 = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** 颜色加透明度 → rgba();解析不了的颜色原样返回(发光、拖尾这类要半透明强调色的地方用) */
export function withAlpha(color: string, a: number) {
  const c = hexRgb(color);
  return c ? `rgba(${c.join(',')},${clamp(a).toFixed(3)})` : color;
}

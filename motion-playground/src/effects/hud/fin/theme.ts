import { getDocStyleKit } from "../../../overlay/docStyleKits";
import { parseRecipe, resolveTokens, type RecipeTokens, type StyleRecipe } from "../../styleRecipe";
import { commonValues, splitLabelNumber, type CardNumber } from "../../cardNumber";

/**
 * 财经风的「定制层」纯函数:配色、字体、材质、配方、手工随机码、头像几何。
 * 不依赖 React,卡片和 def.pipAt 调同一份,预览和导出一定对得上。
 * 取值顺序走 resolveTokens:卡的默认 → 整片配方(doc.styleKits.lin)→ recipe 选的配方 → 这张改的值。空值 = 跟随上一层。
 */

export type FinHue = "indigo" | "wine" | "teal" | "graphite" | "ember" | "midnight" | "forest" | "mono" | "custom";
export type FinFont = "heiti" | "songti" | "mono" | "cond";
export type FinMaterial = "grid" | "grain" | "glass" | "blueprint" | "slate" | "plain";
export type FinPanelShape = "soft" | "sharp" | "round" | "cut" | "pill";
export type FinBias = "stage" | "editorial" | "dense";
export type FinPipShape = "circle" | "square" | "strip" | "soft" | "none";
export type FinPipMotion = "shrink" | "pop" | "slide";
export type FinPipCorner = "" | "tl" | "tr" | "bl" | "br";

export interface FinPalette { a: string; b: string; hi: string; line: string }

export const FIN_HUES: Record<Exclude<FinHue, "custom">, FinPalette & { label: string }> = {
  indigo: { label: "青紫", a: "#2A5F78", b: "#4A2C86", hi: "#8FD3E8", line: "#D8BE8A" },
  wine: { label: "酒红", a: "#7A2A45", b: "#3A1630", hi: "#FF6B6B", line: "#D8BE8A" },
  teal: { label: "青绿", a: "#14695F", b: "#17364F", hi: "#66E0C2", line: "#CFC69A" },
  graphite: { label: "石墨", a: "#3B3F49", b: "#191B21", hi: "#E8D5A8", line: "#D8BE8A" },
  ember: { label: "琥珀", a: "#8C4A16", b: "#2E1509", hi: "#FFB35C", line: "#E9C98F" },
  midnight: { label: "午夜蓝", a: "#124FB5", b: "#07183F", hi: "#58A9FF", line: "#C6D3E6" },
  forest: { label: "墨绿", a: "#21503B", b: "#0D2219", hi: "#B9E58A", line: "#D6C48E" },
  mono: { label: "黑白", a: "#2C2C2E", b: "#111113", hi: "#FFFFFF", line: "#EDEDED" },
};

/** 中文字体 + 配套的数字英文字体。黑体这一档让位给工程的全局字体(doc.font → --hud-font) */
export const FIN_FONTS: Record<FinFont, { label: string; sans: string; num: string; zhWeight: number; numWeight: number }> = {
  heiti: { label: "黑体", sans: 'var(--hud-font, "PingFang SC"),"PingFang SC","Microsoft YaHei",system-ui,sans-serif', num: '"Helvetica Neue",Arial,"PingFang SC",sans-serif', zhWeight: 600, numWeight: 300 },
  songti: { label: "宋体", sans: '"Songti SC","Noto Serif SC","STSong",SimSun,serif', num: 'Didot,"Bodoni 72","Times New Roman",serif', zhWeight: 700, numWeight: 400 },
  mono: { label: "等宽", sans: '"PingFang SC","Microsoft YaHei",sans-serif', num: '"SF Mono",Menlo,Consolas,monospace', zhWeight: 500, numWeight: 400 },
  cond: { label: "窄体", sans: '"PingFang SC","Microsoft YaHei",sans-serif', num: '"DIN Condensed","Helvetica Neue Condensed Bold","Arial Narrow",Impact,sans-serif', zhWeight: 800, numWeight: 700 },
};

/** 配方的 tokens。只管样式,不放内容字段 */
export type FinTokens = {
  hue: FinHue; colorA: string; colorB: string; colorHi: string; colorLine: string;
  font: FinFont; material: FinMaterial; panelShape: FinPanelShape; bias: FinBias;
  pipShape: FinPipShape; pipIn: FinPipMotion; pipOut: FinPipMotion;
};

/** 卡的默认,也是别人配方里缺的、写错的值的兜底 */
export const FIN_BASE: FinTokens = {
  hue: "indigo", colorA: "#2A5F78", colorB: "#4A2C86", colorHi: "#8FD3E8", colorLine: "#D8BE8A",
  font: "heiti", material: "grid", panelShape: "soft", bias: "stage",
  pipShape: "circle", pipIn: "shrink", pipOut: "shrink",
};

const ENUMS: Record<string, readonly string[]> = {
  hue: [...Object.keys(FIN_HUES), "custom"],
  font: Object.keys(FIN_FONTS),
  material: ["grid", "grain", "glass", "blueprint", "slate", "plain"],
  panelShape: ["soft", "sharp", "round", "cut", "pill"],
  bias: ["stage", "editorial", "dense"],
  pipShape: ["circle", "square", "strip", "soft", "none"],
  pipIn: ["shrink", "pop", "slide"],
  pipOut: ["shrink", "pop", "slide"],
};
const COLORS = ["colorA", "colorB", "colorHi", "colorLine"] as const;

const recipe = (id: string, label: string, note: string, tokens: Partial<FinTokens>): StyleRecipe =>
  ({ version: 1, style: "fin", id, label, note, tokens: tokens as unknown as RecipeTokens });

/** 配方不只是换色:字体、材质、面板形状、版式倾向、头像造型一起变 */
export const FIN_RECIPES: StyleRecipe[] = [
  recipe("finance", "财经夜场", "青紫块面 · 黑体 · 细网格 · 圆头像", { hue: "indigo", font: "heiti", material: "grid", panelShape: "soft", bias: "stage", pipShape: "circle", pipIn: "shrink", pipOut: "shrink" }),
  recipe("archive", "酒红档案", "胶片颗粒 · 宋体 · 方金框 · 编辑排版", { hue: "wine", font: "songti", material: "grain", panelShape: "sharp", bias: "editorial", pipShape: "square", pipIn: "pop", pipOut: "pop" }),
  recipe("terminal", "青绿终端", "等宽数字 · 蓝图线框 · 竖条头像 · 高密度", { hue: "teal", font: "mono", material: "blueprint", panelShape: "cut", bias: "dense", pipShape: "strip", pipIn: "slide", pipOut: "slide" }),
  recipe("report", "石墨研报", "石板面 · 黑体 · 无框柔边 · 克制", { hue: "graphite", font: "heiti", material: "slate", panelShape: "sharp", bias: "editorial", pipShape: "soft", pipIn: "shrink", pipOut: "shrink" }),
  recipe("amber", "琥珀玻璃", "毛玻璃 · 宋体 · 大圆角 · 暖光", { hue: "ember", font: "songti", material: "glass", panelShape: "round", bias: "stage", pipShape: "circle", pipIn: "pop", pipOut: "shrink" }),
  recipe("blueprint", "午夜蓝图", "银线蓝图 · 窄体大数 · 方框 · 层级堆叠", { hue: "midnight", font: "cond", material: "blueprint", panelShape: "sharp", bias: "dense", pipShape: "square", pipIn: "slide", pipOut: "pop" }),
  recipe("estate", "墨绿私行", "颗粒 · 宋体 · 胶囊牌 · 竖条金框", { hue: "forest", font: "songti", material: "grain", panelShape: "pill", bias: "editorial", pipShape: "strip", pipIn: "shrink", pipOut: "pop" }),
  recipe("press", "黑白快报", "纯黑白 · 窄体 · 平面无阴影 · 柔边人像", { hue: "mono", font: "cond", material: "plain", panelShape: "sharp", bias: "dense", pipShape: "soft", pipIn: "pop", pipOut: "slide" }),
];

export type FinResolved = FinTokens & { palette: FinPalette };

/** 算这张卡最终的样式。别人给的配方可能写错,不认识的值退回默认 */
export function resolveLinTheme(params: Record<string, unknown>): FinResolved {
  const own = parseRecipe(params.recipeData, "fin") ?? FIN_RECIPES.find((r) => r.id === params.recipe);
  const overrides = Object.fromEntries((Object.keys(FIN_BASE) as (keyof FinTokens)[]).map((k) => [k, params[k]]));
  const t = { ...resolveTokens(FIN_BASE, getDocStyleKit("fin"), own, overrides) };
  const raw = t as unknown as Record<string, unknown>;
  for (const [k, vals] of Object.entries(ENUMS)) if (!vals.includes(String(raw[k]))) raw[k] = (FIN_BASE as Record<string, unknown>)[k];
  for (const k of COLORS) if (!/^#[0-9a-fA-F]{6}$/.test(String(raw[k]))) raw[k] = FIN_BASE[k];
  const palette = t.hue === "custom" ? { a: t.colorA, b: t.colorB, hi: t.colorHi, line: t.colorLine } : FIN_HUES[t.hue as Exclude<FinHue, "custom">];
  return { ...t, palette };
}

/** 手工随机码:同一个数字、同一个名字永远得到同一个值,不用 Math.random */
export function finHash(seed: number, salt: string): number {
  let h = (2166136261 ^ Math.round(Number(seed) || 0)) >>> 0;
  for (let i = 0; i < salt.length; i++) h = Math.imul(h ^ salt.charCodeAt(i), 16777619);
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
export const finRand = (seed: number) => (salt: string, lo = 0, hi = 1) => lo + (hi - lo) * finHash(seed, salt);

/** 估一段文字的宽度,用来给盒子留够地方 */
export function finTextW(s: string, px: number, spacing = 0): number {
  return Array.from(s).reduce((sum, ch) => sum + (ch.charCodeAt(0) > 255 ? 1 : 0.58) + spacing, 0) * px;
}

/**
 * 约定的列表写法:行用换行或 | 隔开,一行里用逗号分段;行首空格保留,每两个算一层缩进。
 * 例:"母公司|  商业板块,Commercial|    酒店"
 */
export function finRows(src: unknown): { depth: number; parts: string[] }[] {
  return String(src ?? "").split(/\n|[|｜]/).filter((l) => l.trim()).map((line) => ({
    depth: Math.floor((line.length - line.trimStart().length) / 2),
    parts: line.trim().split(/[,，]/).map((s) => s.trim()),
  }));
}

/** 版式放不下时最后一格写「还有 N 条」,不静默丢。more 把这句话变成这张卡的一行 */
export function finCap<T>(list: T[], max: number, more: (text: string, rest: T[]) => T): T[] {
  return list.length <= max ? list : [...list.slice(0, max - 1), more(`还有 ${list.length - max + 1} 条`, list.slice(max - 1))];
}

/** 走势类放不下时等距抽点,第一个和最后一个一定留着 */
export function finKeepEnds<T>(list: T[], max: number): T[] {
  if (list.length <= max) return list;
  return Array.from({ length: max }, (_, i) => list[Math.round((i * (list.length - 1)) / (max - 1))]);
}

/** 从 1 数的 current 转成下标;留空或不合法返回 -1 */
export function finCurrent(v: unknown, count: number): number {
  const n = Math.round(Number(v));
  return String(v ?? "").trim() !== "" && n >= 1 && n <= count ? n - 1 : -1;
}

/** 给 count 项排出现时间:填了的用填的;没填的按步长排,短卡自动压缩,最后一项留得住 */
export function finWhen(times: unknown, count: number, D: number, first = 1.1, step = 1.5): number[] {
  const given = String(times ?? "").split(/[,，\s]+/).map(Number).filter((n) => Number.isFinite(n) && n > 0);
  const room = Number.isFinite(D) && count > 1 ? Math.max(0.25, (D - first - 1.6) / (count - 1)) : step;
  const s = Math.min(step, room);
  return Array.from({ length: count }, (_, i) => given[i] ?? first + i * s);
}

const cl = (v: number) => Math.max(0, Math.min(1, v));
const prog = (t: number, a: number, d: number) => cl((t - a) / d);
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const eCam = (x: number) => x * x * x * (x * (6 * x - 15) + 10);
const eOut = (x: number) => 1 - Math.pow(1 - x, 4);
const eBack = (x: number) => 1 + 2.1 * Math.pow(x - 1, 3) + 1.1 * Math.pow(x - 1, 2);

/** 按宽度折行:标点不落到行首,keep 里的词不拆开;再把行宽收到刚好不多折一行,末行不会只剩一两个字 */
export function finWrap(text: string, px: number, maxW: number, spacing = 0, keep: unknown = ""): string[] {
  const words = String(keep ?? "").split(/[,，|｜]/).map((w) => w.trim()).filter((w) => w && finTextW(w, px, spacing) <= maxW); // 比一行还长的词只能拆开
  const tokens: string[] = [];
  const chars = Array.from(text);
  for (let i = 0; i < chars.length;) {
    const w = words.find((x) => chars.slice(i, i + Array.from(x).length).join("") === x);
    const tok = w ?? chars[i];
    tokens.push(tok);
    i += Array.from(tok).length;
  }
  const fill = (limit: number) => {
    const lines: string[] = [];
    let cur = "";
    for (const tok of tokens) {
      if (cur && finTextW(cur + tok, px, spacing) > limit && !/^[,，。.、;；:：!！?？)）”’]/.test(tok)) { lines.push(cur); cur = tok; }
      else cur += tok;
    }
    if (cur) lines.push(cur);
    return lines;
  };
  const best = fill(maxW);
  let limit = maxW;
  while (limit > px * 2) {
    const next = fill(limit - px / 2);
    if (next.length > best.length) break;
    limit -= px / 2;
  }
  return fill(limit);
}

/** 折行不超过 maxLines 行:放不下就逐步缩字号 */
export function finFitLines(text: string, px: number, maxW: number, spacing = 0, maxLines = 2, keep: unknown = ""): { px: number; lines: string[] } {
  let size = px;
  let lines = finWrap(text, size, maxW, spacing, keep);
  while (lines.length > maxLines && size > 20) {
    size = Math.floor(size * 0.93);
    lines = finWrap(text, size, maxW, spacing, keep);
  }
  return { px: size, lines };
}

/** 在 maxW × maxH 的方框里取放得下的最大字号。巨字卡用:短句自动撑满,长句自动缩,不会出画 */
export function finFitBox(text: string, base: number, maxW: number, maxH: number, spacing = 0, lh = 1.15): { px: number; lines: string[] } {
  const fit = (wrap: (size: number) => string[]) => {
    let px = Math.max(16, base);
    let lines = wrap(px);
    while (px > 16 && (lines.length * px * lh > maxH || lines.some((l) => finTextW(l, px, spacing) > maxW))) {
      px = Math.floor(px * 0.96);
      lines = wrap(px);
    }
    return { px, lines };
  };
  const plain = fit((size) => finWrap(text, size, maxW, spacing));
  // 有标点就优先在标点处断行,「利润是观|点」这种把词拆开的断法最难看;只要字号不小太多就用它
  const clauses = text.match(/[^,，;；。!！?？]+[,，;；。!！?？]*/g) ?? [];
  if (clauses.length < 2) return plain;
  const byClause = fit(() => clauses);
  return byClause.px >= plain.px * 0.72 ? byClause : plain;
}

/** 字太长时缩字号放得下,不放大 */
export function finFit(text: string, px: number, maxW: number, spacing = 0): number {
  const w = finTextW(text, px, spacing);
  return w > maxW && w > 0 ? Math.floor((px * maxW) / w) : px;
}

/** 每个字是不是强调词的一部分。emph 可写多个,用逗号或 | 隔开 */
export function finEmph(text: string, emph: unknown): boolean[] {
  const chars = Array.from(text);
  const marks = chars.map(() => false);
  String(emph ?? "").split(/[,，|｜]/).map((w) => w.trim()).filter(Boolean).forEach((w) => {
    const word = Array.from(w);
    for (let i = 0; i + word.length <= chars.length; i++) {
      if (word.every((c, k) => chars[i + k] === c)) word.forEach((_, k) => { marks[i + k] = true; });
    }
  });
  return marks;
}

export interface FinNumRow { label: string; raw: string; num: CardNumber | null; v: number | null }

/** 「名字,数值」的列表:一行都不丢,v 是换到同一把尺上的值,读不出或比不了的是 null,只能显示 raw,不能画长度 */
export function finNumRows(src: unknown): FinNumRow[] {
  const rows = String(src ?? "").split(/\n|[|｜]/).map((l) => l.trim()).filter(Boolean).map(splitLabelNumber);
  const vals = commonValues(rows.map((r) => r.num));
  return rows.map((r, i) => ({ ...r, v: vals[i] }));
}

/** 逗号拆开的几段里把千分位拼回去:["甲","1","200"] → ["甲","1,200"] */
export function finJoinThousands(parts: string[]): string[] {
  return parts.reduce<string[]>((out, p) => {
    const prev = out[out.length - 1];
    if (prev !== undefined && /^\d{3}(?!\d)/.test(p) && /(^|[^\d.])\d{1,3}(,\d{3})*$/.test(prev)) out[out.length - 1] = `${prev},${p}`;
    else out.push(p);
    return out;
  }, []);
}

/** 数字滚到第 k(0~1)的样子,写法照原文(千分位、单位、倍数都不动),到头就是原文 */
export function finCount(raw: string, k: number): string {
  if (k >= 1) return raw;
  return raw.replace(/\d[\d,]*(\.\d+)?/, (m) => {
    const dec = (m.split(".")[1] ?? "").length;
    return (Number(m.replace(/,/g, "")) * k).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: m.includes(",") });
  });
}

export interface FinShare { name: string; pct: number; known: boolean; text: string }

/**
 * 占比:画多大和标多少走同一个 pct。合计超过 100、或写的是带单位的量(1,200 人)时按比例算到 100;
 * 不足 100 时 rest 是没标字的剩余。读不出的行面积是 0,原样显示写的字。
 */
export function finShares(src: unknown): { rows: FinShare[]; rest: number } {
  const list = finNumRows(src);
  const pos = (v: number | null) => (v != null && v > 0 ? v : 0);
  const sum = list.reduce((s, r) => s + pos(r.v), 0);
  const scaled = list.some((r) => r.num && !r.num.percent && r.num.unit) || sum > 100;
  const k = scaled && sum > 0 ? 100 / sum : 1;
  const rows = list.map((r) => {
    const known = pos(r.v) > 0;
    const pct = pos(r.v) * k;
    return { name: r.label, pct, known, text: known ? `${Math.round(pct * 10) / 10}%` : r.raw || "—" };
  });
  const rest = 100 - rows.reduce((s, r) => s + r.pct, 0);
  return { rows, rest: rest < 0.5 ? 0 : rest };
}

/**
 * 趋势类的 items:标签,数值。值统一换成第一个数的单位(3 天、30 小时 → 3、1.25),读不出或比不了的点画不了,跳过。
 * 不足两点时是一条平线,不编走势;一个数都读不出时 known 为 false,读数要写「—」,不能写 0。
 */
export function finSeries(src: unknown): { label: string; v: number; known: boolean }[] {
  const all = finNumRows(src);
  const first = all.find((r) => r.num && r.v != null);
  const k = first && first.v && first.num!.value ? first.num!.value / first.v : 1;
  const rows = all.filter((r) => r.v != null).map((r) => ({ label: r.label, v: (r.v as number) * k, known: true }));
  if (rows.length > 1) return rows;
  const only = rows[0] ?? { label: "", v: 0, known: false };
  return [only, { ...only }];
}

/** 走势线读数的单位:填了 unit 用 unit,没填用第一个数自己带的 */
export function finSeriesUnit(src: unknown, unit: unknown): string {
  const u = String(unit ?? "");
  if (u) return u;
  const first = finNumRows(src).find((r) => r.num)?.num;
  return first ? (first.percent ? "%" : first.unit) : "";
}

/** 整块内容的退场:left 从左擦掉,close 上下合拢,up 向上收,sink 往下沉没。out 是 0~1,没到退场不加裁切 */
export function finWipe(out: number, how: "left" | "close" | "up" | "sink"): { clipPath?: string } {
  if (out <= 0) return {};
  const p = (n: number) => `${(n * out).toFixed(2)}%`;
  const edge = "-20%";
  if (how === "left") return { clipPath: `inset(${edge} ${edge} ${edge} calc(-20% + ${p(140)}))` };
  if (how === "close") return { clipPath: `inset(calc(-20% + ${p(70)}) ${edge} calc(-20% + ${p(70)}) ${edge})` };
  if (how === "up") return { clipPath: `inset(${edge} ${edge} calc(-20% + ${p(140)}) ${edge})` };
  return { clipPath: `inset(calc(-20% + ${p(140)}) ${edge} ${edge} ${edge})` };
}

/** 当前走到第几项(带小数,换项时平滑过渡) */
export function finPos(when: number[], t: number, dur = 0.6): number {
  return when.reduce((sum, w, i) => sum + (i === 0 ? 0 : eCam(prog(t, w - 0.1, dur))), 0);
}

/** 走势线笔头的位置:p 是 0~1 的画线进度 */
export function finPen(vals: number[], p: number) {
  const fi = cl(p) * (vals.length - 1);
  const i = Math.min(vals.length - 2, Math.floor(fi));
  return { fi, i, u: fi - i, v: mix(vals[i], vals[i + 1], fi - i) };
}

/** 事件标注(一行一条:第几个点|文字),算出笔头画到那个点的时刻 */
export function finEvents(src: unknown, count: number, start: number, draw: number) {
  return String(src ?? "").split("\n").map((l) => l.split(/[|｜]/)).filter((e) => e[1]?.trim()).map((e) => {
    const i = Math.min(count - 1, Math.max(0, Number(e[0]) - 1 || 0));
    let lo = 0, hi = 1;
    for (let n = 0; n < 18; n++) { const m = (lo + hi) / 2; if (eCam(m) * (count - 1) < i) lo = m; else hi = m; }
    return { i, at: start + hi * draw, text: e[1].trim() };
  });
}

export interface FinPipGeom {
  x: number; y: number; w: number; h: number; r: number;
  /** 羽化遮罩:无框柔边用;其他造型没有 */
  mask?: string;
  /** 口播整体透明度:弹出、滑入两种入场时,满屏人像要先淡掉 */
  opacity?: number;
  /** 0 = 满屏,1 = 完全落位;描边跟着它显隐 */
  dock: number;
  shape: FinPipShape;
}

/** 落位后的框:造型决定长宽比和圆角,pipSize/pipCorner/pipDX/pipDY 调大小位置,出不了画面 */
function pipDock(p: Record<string, unknown>, shape: FinPipShape, W: number, H: number, side: "left" | "right") {
  const V = H > W;
  const k = Math.max(0.4, Math.min(2.4, (Number(p.pipSize) || 100) / 100));
  const unit = (V ? 270 : 300) * k;
  const w = shape === "strip" ? unit * 0.72 : shape === "soft" ? unit * 1.3 : unit;
  const h = shape === "strip" ? unit * 1.25 : shape === "soft" ? unit * 1.3 : unit;
  const r = shape === "circle" ? w / 2 : shape === "square" ? 8 : shape === "strip" ? 6 : 0;
  const c = ["tl", "tr", "bl", "br"].includes(String(p.pipCorner)) ? String(p.pipCorner) : V ? "tr" : side === "left" ? "bl" : "br";
  const mx = V ? 56 : 60;
  const top = V ? 196 : 60;
  const bottom = V ? 420 : 60;
  const x0 = c[1] === "l" ? mx : W - w - mx;
  const y0 = c[0] === "t" ? top : H - h - bottom;
  const x = Math.max(0, Math.min(W - w, x0 + (Number(p.pipDX) || 0)));
  const y = Math.max(0, Math.min(H - h, y0 + (Number(p.pipDY) || 0)));
  return { x, y, w, h, r, fromLeft: x + w / 2 < W / 2 };
}

const softMask = (u: number) => {
  const s = mix(260, 50, u).toFixed(1);
  return `radial-gradient(ellipse ${s}% ${s}% at 50% 50%,#000 62%,transparent 100%)`;
};

/**
 * 口播窗此刻在哪:满屏 → 落位 → 回满屏。纯函数,卡片导出和画布预览都调它。
 * shrink 连续缩放;pop 满屏先淡掉,图形立住后头像弹出;slide 同样先淡掉,再从最近的边滑入。
 */
export function finPip(
  params: Record<string, unknown>, W: number, H: number, el: number, total: number, side: "left" | "right",
): FinPipGeom {
  const theme = resolveLinTheme(params);
  const shape = theme.pipShape;
  const dock = pipDock(params, shape, W, H, side);
  const r = finRand(Number(params.seed) || 0);
  const dockAt = (u: number): FinPipGeom => ({
    x: mix(0, dock.x, u), y: mix(0, dock.y, u), w: mix(W, dock.w, u), h: mix(H, dock.h, u), r: mix(0, dock.r, u),
    dock: u, shape, mask: shape === "soft" && u > 0 ? softMask(u) : undefined,
  });
  const full = (opacity: number): FinPipGeom => ({ ...dockAt(0), opacity, dock: 0, mask: undefined });
  const scaled = (k: number): FinPipGeom => {
    const w = dock.w * k, h = dock.h * k;
    return { x: dock.x + (dock.w - w) / 2, y: dock.y + (dock.h - h) / 2, w, h, r: dock.r * k, dock: 1, shape, mask: shape === "soft" ? softMask(1) : undefined };
  };
  const slid = (u: number): FinPipGeom => {
    const off = (dock.fromLeft ? -(dock.x + dock.w + 40) : W - dock.x + 40) * (1 - u);
    return { ...scaled(1), x: dock.x + off };
  };
  // 不要头像:人淡掉,结尾再淡回来
  if (shape === "none") {
    const o = 1 - prog(el, 0, 0.45) + prog(el, total - 0.35, 0.35);
    return full(cl(o));
  }
  const drift = (g: FinPipGeom): FinPipGeom => {
    // 落位后极轻的漂移,方向和节奏由手工随机码决定
    const a = r("pip-a", 0, Math.PI * 2);
    const sp = r("pip-sp", 0.35, 0.6);
    const amp = r("pip-amp", 2, 5) * g.dock;
    return { ...g, x: g.x + Math.cos(a) * Math.sin(el * sp) * amp, y: g.y + Math.sin(a) * Math.sin(el * sp) * amp };
  };

  // 退场优先判断:走到这里就不再看入场了
  const outStart = theme.pipOut === "shrink" ? total - 0.7 : total - 1.05;
  if (el >= outStart) {
    if (theme.pipOut === "shrink") return drift(dockAt(1 - eCam(prog(el, total - 0.7, 0.7))));
    if (el >= total - 0.35) return full(prog(el, total - 0.35, 0.35));
    const u = eCam(prog(el, total - 1.05, 0.5));
    return theme.pipOut === "pop" ? (u >= 1 ? full(0) : drift(scaled(Math.max(0.001, 1 - u)))) : (u >= 1 ? full(0) : slid(1 - u));
  }
  if (theme.pipIn === "shrink") return drift(dockAt(eCam(prog(el, 0.1, 0.8))));
  if (el < 0.45) return full(1 - prog(el, 0, 0.45));
  const at = r("pip-at", 0.85, 1.25);
  if (el < at) return full(0);
  if (theme.pipIn === "pop") return drift(scaled(Math.max(0.001, eBack(prog(el, at, 0.55)))));
  return drift(slid(eOut(prog(el, at, 0.7))));
}

/**
 * 带小头像的卡给「动画速度」的卡点和卡尾:头像按真实秒走(def.pipAt 拿不到倍速),
 * 落位那一刻作为卡点;卡尾从头像开始放回满屏前算起按原速,窗旁的东西和人一起退。和 finPip 的时刻一一对应
 */
export function finPipSpeed(params: Record<string, unknown>): { cues: number[]; tail: number } {
  const theme = resolveLinTheme(params);
  if (theme.pipShape === "none") return { cues: [], tail: 0.8 };
  const land = theme.pipIn === "shrink" ? 0.9 : finRand(Number(params.seed) || 0)("pip-at", 0.85, 1.25) + (theme.pipIn === "pop" ? 0.55 : 0.7);
  return { cues: [land], tail: theme.pipOut === "shrink" ? 0.8 : 1.1 };
}

const FIN_BIAS: FinBias[] = ["stage", "editorial", "dense"];

/** 这张卡此刻用哪个版式:本卡选的优先,否则看配方的版式倾向。卡片和 pipAt 都走这里 */
export function finLayoutOf<T extends string>(params: Record<string, unknown>, list: readonly [T, T, T]): T {
  const own = String(params.layout ?? "");
  return (list as readonly string[]).includes(own) ? (own as T) : list[FIN_BIAS.indexOf(resolveLinTheme(params).bias)];
}

/** 版式决定横版头像默认在哪个角,竖版不变。用户选了角落就听用户的;卡片和 pipAt 传同一份 */
export function finPipCornerBy<T extends string>(params: Record<string, unknown>, list: readonly [T, T, T], corners: Partial<Record<T, FinPipCorner>>, vertical: boolean): Record<string, unknown> {
  const corner = corners[finLayoutOf(params, list)];
  return vertical || params.pipCorner || !corner ? params : { ...params, pipCorner: corner };
}

/** def.pipAt 一行接上 */
export const finPipAt = (side: "left" | "right") =>
  (params: Record<string, unknown>, ratio: "h" | "v" | "4:3", elapsed: number, total: number) => {
    const W = ratio === "v" ? 1080 : ratio === "4:3" ? 1440 : 1920;
    const H = ratio === "v" ? 1920 : 1080;
    const { x, y, w, h, r, mask, opacity } = finPip(params, W, H, elapsed, total, side);
    return { x, y, w, h, r, mask, opacity };
  };

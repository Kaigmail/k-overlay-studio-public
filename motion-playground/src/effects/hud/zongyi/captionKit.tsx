import { stageSize, type StageRatio } from "../../../stage";
import { captionAt, placeCaption, type CamSample, type CamTrail, type Rect } from "../../stageAvoid";
import { eIn, prog, textUnits, tokens, unitsOf, type ZyLook } from "./kit";

/**
 * 节目组字幕卡的公共件。lines 和字幕卡同一张表:「起始秒|结束秒|中文|英文」,一行一条,秒数相对卡片开始。
 * 认 *词* _词_ ^词^ 三种关键词标记,行首 ! 是金句;第五列是编辑台的备注,不进画面。
 * 没写时间的行按字数把空档分掉;逐字时间(charTimes)缺了就把这句的时长平分给每个字。
 */
export interface CapToken { w: string; at: number; kw: boolean; x: number; cw: number; li: number }
export interface CapCue { s: number; e: number; gold: boolean; en: string; toks: Omit<CapToken, "x" | "cw" | "li">[] }
export interface CapPage { toks: CapToken[]; lines: number; w: number; start: number }

const MARK = /([*_^])([^*_^]+)\1/g;
const isBang = (s: string) => s.startsWith("!") || s.startsWith("！");

function toksOf(text: string, s: number, e: number, times: number[]) {
  // 先摘掉标记,记下哪些字是关键词
  let plain = "";
  const kwAt: boolean[] = [];
  let last = 0;
  for (const m of text.matchAll(MARK)) {
    const before = Array.from(text.slice(last, m.index));
    before.forEach(() => kwAt.push(false));
    plain += before.join("");
    Array.from(m[2]).forEach(() => kwAt.push(true));
    plain += m[2];
    last = (m.index ?? 0) + m[0].length;
  }
  const tail = Array.from(text.slice(last));
  tail.forEach(() => kwAt.push(false));
  plain += tail.join("");
  const chars = Array.from(plain);
  const n = chars.length;
  const useGiven = times.length === n && times.every(Number.isFinite);
  const at = (i: number) => (useGiven ? times[i] : s + ((e - s) * i) / Math.max(1, n));
  let pos = 0;
  return tokens(plain).map((w) => {
    const first = pos;
    pos += Array.from(w).length;
    return { w, at: at(first), kw: kwAt[first] ?? false };
  });
}

/** 字幕的卡点:每句起止 + 每个字被念到的秒。动画速度只改字蹦出来的快慢,不改什么时候出 */
export const cueSecs = (cues: CapCue[]) => cues.flatMap((c) => [c.s, c.e, ...c.toks.map((k) => k.at)]);

export function parseCues(lines: string | undefined, charTimes: string | undefined, D: number): CapCue[] {
  const timeRows = (charTimes ?? "").split("\n");
  const rows = (lines ?? "").split("\n").map((raw, i) => {
    let row = raw.trim();
    if (!row) return null;
    let gold = false;
    if (isBang(row)) { gold = true; row = row.slice(1).trim(); }
    const parts = row.split("|");
    const a = Number(parts[0]), b = Number(parts[1]);
    const timed = parts.length >= 3 && parts[0].trim() !== "" && parts[1].trim() !== "" && Number.isFinite(a) && Number.isFinite(b);
    let text = (timed ? parts[2] : row).trim();
    if (!text) return null;
    if (isBang(text)) { gold = true; text = text.slice(1).trim(); }
    return { i, gold, text, en: timed ? (parts[3] ?? "").trim() : "", s: timed ? a : NaN, e: timed ? Math.max(b, a + 0.05) : NaN };
  }).filter((r): r is NonNullable<typeof r> => !!r);
  // 没写时间的连续几行,按字数分掉前后两条之间的空档
  const end = Number.isFinite(D) && D > 0 ? D : Math.max(6, rows.length * 2);
  for (let i = 0; i < rows.length; i++) {
    if (Number.isFinite(rows[i].s)) continue;
    let j = i;
    while (j < rows.length && !Number.isFinite(rows[j].s)) j++;
    const from = i > 0 ? rows[i - 1].e : 0;
    const to = j < rows.length ? rows[j].s : Math.max(end, from + (j - i));
    const weight = rows.slice(i, j).reduce((n, r) => n + Math.max(1, textUnits(r.text)), 0);
    let cur = from;
    for (let k = i; k < j; k++) {
      const d = ((to - from) * Math.max(1, textUnits(rows[k].text))) / weight;
      rows[k].s = cur;
      rows[k].e = cur + d;
      cur += d;
    }
    i = j - 1;
  }
  return rows
    .map((r) => ({
      s: r.s, e: r.e, gold: r.gold, en: r.en,
      toks: toksOf(r.text, r.s, r.e, (timeRows[r.i] ?? "").split(/[,，\s]+/).filter(Boolean).map(Number)),
    }))
    .sort((a, b) => a.s - b.s);
}

/**
 * 把一句排成若干屏,每屏最多 maxLines 行。太长不缩到看不清,也不出画:分屏,念到哪一屏显示哪一屏,一个字都不丢。
 * chW 是每个字占几个字号宽(字块比纯文字宽)。
 */
export function paginate(cue: CapCue, fs: number, maxW: number, chW: number, maxLines = 2): CapPage[] {
  const widthOf = (w: string) => (w.trim() ? unitsOf(w) * fs * chW : fs * 0.3);
  const total = cue.toks.reduce((n, t) => n + widthOf(t.w), 0);
  // 两行放得下时,按总宽一半折,不要头重脚轻
  const target = total > maxW && total <= maxW * maxLines ? Math.min(maxW, total / 2 + fs * 2) : maxW;
  const rows: CapCue["toks"][] = [[]];
  let cur = 0;
  cue.toks.forEach((tk) => {
    const w = widthOf(tk.w);
    const row = rows[rows.length - 1];
    if (cur + w > target && row.length) {
      rows.push([]);
      cur = 0;
    }
    if (tk.w.trim() || rows[rows.length - 1].length) {
      rows[rows.length - 1].push(tk);
      cur += w;
    }
  });
  const pages: CapPage[] = [];
  for (let p = 0; p < rows.length; p += maxLines) {
    const part = rows.slice(p, p + maxLines);
    const toks: CapToken[] = [];
    let wMax = 0;
    part.forEach((row, li) => {
      const clean = row.slice();
      while (clean.length && !clean[clean.length - 1].w.trim()) clean.pop();
      const rw = clean.reduce((n, t) => n + widthOf(t.w), 0);
      wMax = Math.max(wMax, rw);
      let x = -rw / 2;
      clean.forEach((t) => {
        const cw = widthOf(t.w);
        if (t.w.trim()) toks.push({ ...t, x: x + cw / 2, cw, li });
        x += cw;
      });
    });
    pages.push({ toks, lines: part.length, w: wMax, start: toks[0]?.at ?? cue.s });
  }
  return pages;
}

const FADE = 0.22;
const GAP = 0.15;
/** 这一刻念到哪句:当前句、它的序号、退场进度(和下一句几乎连着时直接切,不退场) */
export function capAt(cues: CapCue[], t: number, D: number) {
  let i = -1;
  cues.forEach((c, n) => { if (c.s <= t) i = n; });
  if (i < 0) return null;
  const cue = cues[i];
  const next = cues[i + 1];
  const cont = !!next && next.s - cue.e < GAP;
  const endOut = Number.isFinite(D) ? prog(t, D - FADE, D) : 0;
  const out = Math.max(cont ? 0 : prog(t, cue.e, cue.e + FADE), endOut);
  if (out >= 1) return null;
  return { cue, i, out: eIn(out), cont };
}
export const pageAt = (pages: CapPage[], t: number) => {
  let p = 0;
  pages.forEach((pg, n) => { if (pg.start <= t) p = n; });
  return { page: pages[p], index: p };
};

/** 字号和底边距:贴底、竖版让开平台界面,字再大也不往上顶到脸 */
export function capMetrics(stage: { w: number; h: number }, pct: unknown, y: unknown, gold: boolean, lh = 1.26) {
  const vertical = stage.h > stage.w;
  const n = Number(pct);
  const yv = Number(y);
  const bottom = (Number.isFinite(yv) ? yv : 70) + (vertical ? 190 : 0);
  const faceBottom = vertical ? 1070 : 720;
  const room = Math.max(160, stage.h - bottom - faceBottom);
  const base = (vertical ? 64 : 74) * (n > 0 ? n / 100 : 1) * (gold ? 1.22 : 1);
  return { vertical, bottom, fs: Math.min(base, room / (2 * lh + 0.7)), maxW: vertical ? stage.w - 220 : Math.min(1560, stage.w - 240), lh };
}

/** 字幕整块的形状,三张卡各报各的:字宽、行高、色条留边、上面伸出去多少(球、大字块、尾巴)、下面多少 */
export interface CapShape { chW: number; lineK: number; padK: number; above: number; below: number }

const zoneCache = new Map<string, { w: number; h: number }>();
/** 排 W 宽时,这张卡最宽最高的一屏占多大。按全部句子算,字幕换句时位置不抖 */
function capSize(p: Record<string, unknown>, ratio: StageRatio, shape: CapShape, W: number) {
  const key = [p.lines, p.charTimes, p.titleSize, p.y, ratio, W, shape.chW, shape.lineK, shape.padK, shape.above, shape.below].join("\u0001");
  const hit = zoneCache.get(key);
  if (hit) return hit;
  const stage = stageSize(ratio);
  let w = 0, h = 0;
  for (const cue of parseCues(p.lines as string, p.charTimes as string, Infinity)) {
    const m = capMetrics(stage, p.titleSize, p.y, cue.gold);
    const en = enBlock(cue.en, m.fs, Math.min(W, m.maxW));
    for (const pg of paginate(cue, m.fs, Math.min(W, m.maxW), shape.chW)) {
      w = Math.max(w, pg.w + m.fs * shape.padK * 2);
      h = Math.max(h, pg.lines * m.fs * shape.lineK + en.h + m.fs * (shape.above + shape.below));
    }
  }
  const out = { w: Math.min(W, w), h };
  if (zoneCache.size > 60) zoneCache.clear();
  zoneCache.set(key, out);
  return out;
}
const capDragged = (p: Record<string, unknown>) => !!Number(p.textDX) || !!Number(p.textDY);

function capPlaceAt(p: Record<string, unknown>, ratio: StageRatio, shape: CapShape, cam: CamSample | null, lift: number) {
  const stage = stageSize(ratio);
  const m = capMetrics(stage, p.titleSize, p.y, false);
  const bottom0 = stage.h - m.bottom - lift;
  const size = (W: number) => capSize(p, ratio, shape, W);
  const down = (m.fs * shape.below);
  const shifted = (W: number) => { const s = size(W); return { w: s.w, h: s.h - down }; };
  if (capDragged(p)) {
    const s = shifted(m.maxW);
    return { key: "user", w: m.maxW, bottom: bottom0, cx: stage.w / 2, rect: { x: stage.w / 2 - s.w / 2, y: bottom0 - s.h, w: s.w, h: s.h + down } };
  }
  return placeCaption({ stage, w0: m.maxW, bottom0, size: shifted, cam, holds: (p.__holds as Rect[] | undefined) ?? [] });
}
/** 字幕这一刻摆哪:place.w 排多宽、place.bottom 底边、place.cx 中线;fade 换摆法时淡出淡入。运镜窗、脸、不肯让的块都在这里躲 */
export function capPlace(p: Record<string, unknown>, ratio: StageRatio, shape: CapShape, lift = 0) {
  return captionAt(p.__camTrail as CamTrail | undefined, (s) => capPlaceAt(p, ratio, shape, s, lift));
}
/** 给 def.captionZone 用:同屏内容卡躲的那一条 */
export const capZone = (shapeOf: (p: Record<string, unknown>) => CapShape) => (p: Record<string, unknown>, ratio: StageRatio) =>
  capPlaceAt(p, ratio, shapeOf(p), (p.__camNow as CamSample | null | undefined) ?? null, 0).rect;

/** 这张色面上最醒目的颜色:从配方里挑亮度差最大的 */
const lum = (hex: string) => {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};
export function popOn(look: ZyLook, bg: string, avoid?: string) {
  const all = [look.line, ...[0, 1, 2, 3, 4].map((i) => look.tile(i)[0])].filter((c) => c.toLowerCase() !== bg.toLowerCase() && c.toLowerCase() !== avoid?.toLowerCase());
  return all.reduce((best, c) => (Math.abs(lum(c) - lum(bg)) > Math.abs(lum(best) - lum(bg)) ? c : best), all[0] ?? "#ffffff");
}

/** 英文那一列:小字,放在中文下面。按字数估几行,给卡留高度 */
export function enBlock(en: string, fs: number, maxW: number) {
  if (!en) return { fs: 0, h: 0, w: 0 };
  const efs = Math.max(22, fs * 0.46);
  const raw = en.length * efs * 0.52;
  const n = Math.ceil(raw / maxW);
  return { fs: efs, h: n * efs * 1.25 + efs * 0.25, w: Math.min(maxW, raw) };
}

export const CAP_LINES_DEFAULT = "0.2|1.5|先说*结论*\n1.6|3.0|再讲为什么这么想\n3.2|4.6|这件事*没那么复杂*\n4.8|6.4|一步一步来就好";
export const CAP_DEFAULTS = { lines: CAP_LINES_DEFAULT, charTimes: "", titleSize: 100, y: 70, textDX: 0, textDY: 0 };
export interface CapParams {
  lines: string; charTimes: string; titleSize: number; y: number; textDX: number; textDY: number;
  __start?: number; __end?: number;
}
export const CAP_CONTROLS = [
  {
    key: "lines", label: "字幕(一行一条 起始秒|结束秒|文字)", type: "textarea" as const, rows: 8,
    help: "和字幕卡同一张表,可以直接粘:12.3|14.8|这是一句字幕|英文(英文可不写)\n秒数相对卡片开始(卡从 0 拉到片尾 = 视频绝对秒)\n*词* 是关键词;行首加 ! 是金句\n不写时间只写字:按字数把卡长分掉\n一句太长不会丢字,念到哪屏显示哪屏",
  },
  { key: "charTimes", label: "逐字时间(可选,一行对应一条字幕,逗号隔开)", type: "textarea" as const, rows: 3, help: "每个字一个秒数,和字数对不上就按这句时长平分" },
  { key: "titleSize", label: "字号", type: "range" as const, min: 40, max: 250, step: 1, unit: "%" },
  { key: "y", label: "离底边多远(竖版会再多让开平台界面)", type: "range" as const, min: 0, max: 500, step: 2, unit: "px" },
  { key: "textDX", label: "字幕 · 横移(也可直接拖)", type: "range" as const, min: -1600, max: 1600, step: 1, unit: "px" },
  { key: "textDY", label: "字幕 · 纵移", type: "range" as const, min: -1600, max: 1600, step: 1, unit: "px" },
];

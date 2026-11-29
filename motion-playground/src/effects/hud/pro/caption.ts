import { useMemo } from "react";
import { parseCaptionLines, type CaptionChar, type CaptionLine } from "../captionLines";
import { captionAt, placeCaption, type CamSample, type CamTrail, type CapPlace, type Rect } from "../../stageAvoid";
import { stageSize } from "../../../stage";
import { avatarLayout, eOut, f2, prog, proTextW, proTokens, titleFont, type ProCommon, type ProLook } from "./libraryKit";

/** 专业风三张字幕卡的共同部分:读 lines、这一刻该显示哪句、按字宽断行(不量 DOM,导出才逐帧确定) */

const GAP = 0.15; // 前后句间隔小于它 = 连续,直接切换,和 caption-stream 一样
const FADE = 0.3;

/** 控件要在每张卡里写明:卡表脚本按源码读 key 和 label,AI 才知道这张卡收 lines */
export const LINES_HELP = "12.3|14.8|这是一句字幕\n  秒数相对卡片开始(卡从 0 拉到片尾 = 视频绝对秒)\n*词*      关键词:念到时变强调色\n!12.3|…   行首加 ! = 金句:字更大\n前后句无空档 = 直接切换;有空档 = 退场";
export const TIMES_HELP = "一行 = 上面同一行字幕每个字被念到的秒:12.3,12.5,12.6…\n字数要和去掉 * 后的文本一致;不一致/空行 = 按该行时长平均分配";
export const CAPTION_DEFAULTS = {
  lines: "0.2|1.6|这是一条*示例字幕*\n1.6|3.0|说到哪个字，哪个字就亮起来\n!3.3|5.1|*关键句*会用更大的字号强调\n5.3|6.8|句子之间有空档时会退场",
  charTimes: "",
};
export interface ProCaptionParams { lines: string; charTimes: string }

/** 字幕的卡点:每句起止 + 每个字被念到的秒。动画速度只改字升起来的快慢,不改什么时候出 */
export const useCaptionCues = (lines: string | undefined, charTimes: string | undefined) =>
  useMemo(() => parseCaptionLines(lines, charTimes).flatMap((L) => [L.s, L.e, ...L.chars.map((c) => c.at)]), [lines, charTimes]);

/** 这一刻的字幕:当前句、上一句、是否连着上一句,dt 是本句已开始的秒数,on 是退场进度(1 = 在场) */
export function useCaptionTrack(lines: string | undefined, charTimes: string | undefined, t: number) {
  const list = useMemo(() => parseCaptionLines(lines, charTimes), [lines, charTimes]);
  let idx = -1;
  for (let i = 0; i < list.length; i++) if (list[i].s <= t) idx = i;
  const L = idx >= 0 ? list[idx] : null;
  const next = list[idx + 1];
  const prev = idx > 0 ? list[idx - 1] : null;
  const contPrev = !!L && !!prev && L.s - prev.e < GAP;
  const on = !L ? 0 : next && next.s - L.e < GAP ? 1 : 1 - eOut(prog(t, L.e, FADE));
  return { list, idx, L, prev, contPrev, on, dt: L ? t - L.s : 0 };
}

/** 这句念到几成,0~1。给了逐字时间就跟字走 */
export function spoken(L: CaptionLine, t: number) {
  const n = L.chars.length;
  if (!n || t <= L.s) return 0;
  let k = 0;
  while (k < n && L.chars[k].at <= t) k++;
  if (k === 0) return 0;
  const a = L.chars[k - 1].at;
  const b = k < n ? L.chars[k].at : L.e;
  return Math.min(1, (k - 1 + Math.min(1, (t - a) / Math.max(0.01, b - a))) / n);
}

let ctx: CanvasRenderingContext2D | null | undefined;
const widths = new Map<string, number>();
function charEm(ch: string, font: string, weight: number) {
  const key = `${weight}|${font}|${ch}`;
  const hit = widths.get(key);
  if (hit !== undefined) return hit;
  if (ctx === undefined) ctx = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  let w = proTextW(ch, 1);
  if (ctx) {
    ctx.font = `${weight} 100px ${font}`;
    w = ctx.measureText(ch).width / 100;
  }
  widths.set(key, w);
  return w;
}

export interface CapChar extends CaptionChar { i: number; x: number; w: number }
export interface CapRow { chars: CapChar[]; w: number }

const CLOSING = /[,，。.、;；:：!！?？)）」》”’]/;
const ALNUM = /[A-Za-z0-9]/;

/** 断行:放得下就一行;放不下按总宽平分,优先断在标点后,关键词和英文单词不拆开 */
export function breakRows(chars: CaptionChar[], size: number, font: string, weight: number, track: number, maxW: number): CapRow[] {
  const ws = chars.map((c) => (charEm(c.ch, font, weight) + track) * size);
  const total = ws.reduce((a, b) => a + b, 0);
  const n = Math.max(1, Math.ceil(total / maxW));
  const target = total / n;
  const cuts: number[] = [];
  let from = 0;
  while (from < chars.length) {
    let acc = 0, best = -1, bestScore = Infinity, hard = chars.length;
    for (let j = from; j < chars.length; j++) {
      if (acc + ws[j] > maxW) { hard = Math.max(from + 1, j); break; }
      acc += ws[j];
      const nx = chars[j + 1];
      if (!nx) { best = -1; hard = chars.length; break; }
      const keepKw = chars[j].kw >= 0 && chars[j].kw === nx.kw;
      if (keepKw || CLOSING.test(nx.ch) || (ALNUM.test(chars[j].ch) && ALNUM.test(nx.ch))) continue;
      const score = Math.abs(acc - target) - (/[,，。、;；:：!！?？]/.test(chars[j].ch) ? target * 0.35 : 0);
      if (acc >= target * 0.55 && score < bestScore) { bestScore = score; best = j + 1; }
    }
    const remaining = ws.slice(from).reduce((a, b) => a + b, 0);
    const cut = remaining <= maxW ? chars.length : best > 0 ? best : hard;
    cuts.push(cut);
    from = cut;
  }
  let start = 0;
  return cuts.map((end) => {
    let x = 0;
    const row: CapChar[] = [];
    for (let i = start; i < end; i++) { row.push({ ...chars[i], i, x, w: ws[i] }); x += ws[i]; }
    start = end;
    return { chars: row, w: x };
  });
}

/** 每句断好的行。gold 是金句的放大倍数 */
export function useCaptionRows(list: CaptionLine[], size: number, font: string, weight: number, track: number, maxW: number, gold: number) {
  return useMemo(
    () => list.map((l) => breakRows(l.chars, l.gold ? size * gold : size, font, weight, track, maxW)),
    [list, size, font, weight, track, maxW, gold],
  );
}
export const rowsWidth = (rows: CapRow[] | undefined) => (rows ?? []).reduce((m, r) => Math.max(m, r.w), 0);

/** 字幕后面的一条横向托底:y0~y1 这一段最深,上下 fade px 内收完。只压暗,不碰脸 */
export const capWash = (wash: string, a: number, stageH: number, y0: number, y1: number, fade = 80, strength = 0.5) => {
  const pc = (y: number) => `${f2(Math.max(0, Math.min(100, (y / stageH) * 100)))}%`;
  return `linear-gradient(180deg,rgba(${wash},0) ${pc(y0 - fade)},rgba(${wash},${f2(strength * a)}) ${pc(y0)},rgba(${wash},${f2(strength * a)}) ${pc(y1)},rgba(${wash},0) ${pc(y1 + fade)})`;
};

/* ---- 字幕摆哪:躲脸、躲小窗,怎么躲见 stageAvoid.ts。三张卡各写一份几何,其余共用 ---- */

export interface CapGeom {
  /** 字号、这句最宽、底边 y;left 有值 = 左对齐 */
  size: number; maxW: number; bottom: number; left?: number;
  weight: number; track: number; gold: number; lead: number;
  /** 字外面多占的宽和高(内边距、线) */
  padW: number; padH: number;
}
export type CapMetrics = (p: Record<string, unknown>, ratio: string, layout: string) => CapGeom;

const sizes = new Map<string, { w: number; h: number }>();
function sizeOf(p: Record<string, unknown>, g: CapGeom, font: string, W: number) {
  const key = [p.lines, p.charTimes, g.size, g.weight, g.track, g.gold, g.lead, g.padW, g.padH, font, Math.round(W)].join("\u0001");
  const hit = sizes.get(key);
  if (hit) return hit;
  let w = 0, h = 0;
  for (const l of parseCaptionLines(p.lines as string | undefined, p.charTimes as string | undefined)) {
    const px = l.gold ? g.size * g.gold : g.size;
    const rows = breakRows(l.chars, px, font, g.weight, g.track, W);
    w = Math.max(w, rowsWidth(rows));
    h = Math.max(h, rows.length * Math.round(px * g.lead));
  }
  const out = { w: Math.min(W, w) + g.padW, h: h + g.padH };
  if (sizes.size > 200) sizes.clear();
  sizes.set(key, out);
  return out;
}
function placeAt(p: Record<string, unknown>, ratio: string, layouts: readonly string[], metrics: CapMetrics, cam: CamSample | null): CapPlace {
  const stage = stageSize(ratio);
  const g = metrics(p, ratio, avatarLayout(p, layouts));
  const tk = proTokens(p as ProCommon);
  const font = titleFont({ typeface: tk.typeface as ProLook["typeface"] });
  const size = (W: number) => sizeOf(p, g, font, W);
  const ox = Number(p.offsetX) || 0, oy = Number(p.offsetY) || 0;
  // 拖过就听用户的
  if (ox || oy) {
    const s = size(g.maxW);
    const x = (g.left ?? stage.w / 2 - s.w / 2) + ox;
    return { key: "user", w: g.maxW, bottom: g.bottom, cx: (g.left !== undefined ? g.left + s.w / 2 : stage.w / 2), rect: { x, y: g.bottom + oy - s.h, w: s.w, h: s.h } };
  }
  return placeCaption({ stage, w0: g.maxW, bottom0: g.bottom, left0: g.left, size, cam, holds: (p.__holds as Rect[] | undefined) ?? [] });
}
/** 这一刻摆哪。move 交给 ProField:整层平移,托底跟着;换摆法时 fade 过 0,重新断行看不到 */
export function capPlace(params: object, ratio: string, layouts: readonly string[], metrics: CapMetrics) {
  const p = params as Record<string, unknown>;
  const stage = stageSize(ratio);
  const { place, fade } = captionAt(p.__camTrail as CamTrail | undefined, (s) => placeAt(p, ratio, layouts, metrics, s));
  const g = metrics(p, ratio, avatarLayout(p, layouts));
  const home = g.left !== undefined ? g.left + place.rect.w / 2 : stage.w / 2;
  const dx = place.key === "user" ? 0 : place.cx - home, dy = place.key === "user" ? 0 : place.bottom - g.bottom;
  // 全屏卡盖住人时字幕收掉:那一屏只讲它自己的字,往哪放都压内容(__capHide 由 withStyleDoc 算,0~1)
  const shown = fade * (1 - (Number(p.__capHide) || 0));
  return { place, fade: shown, W: place.w, move: { m: { dx, dy, k: 1 }, box: { ...place.rect, x: place.rect.x - dx, y: place.rect.y - dy }, fade: shown } };
}
/** 写进卡定义的 captionZone */
export const capZone = (layouts: readonly string[], metrics: CapMetrics) => (p: Record<string, unknown>, ratio: string) =>
  placeAt(p, ratio, layouts, metrics, (p.__camNow as CamSample | null | undefined) ?? null).rect;

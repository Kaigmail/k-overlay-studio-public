import { useMemo, type CSSProperties } from "react";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS } from "../accent";
import { useStageRatio, stageSize, type StageRatio } from "../../../stage";
import { parseLines } from "../../captionLines";
import { captionAt, hitRect, placeCaption, trailFlip, type CamSample, type CamTrail, type CapPlace, type Rect } from "../../stageAvoid";
import { FIN_STYLE_DEFAULTS, cl, f2, finFitLines, finStyleControls, finTextW, prog, type FinKit } from "./kit";

/** 三张字幕卡的公共件。lines、charTimes 和 caption-stream 同一写法:起|止|文字,*词* 是关键词,行首 ! 是金句 */

export interface FinSubParams {
  lines: string;
  charTimes: string;
  offsetX?: number;
  offsetY?: number;
  [key: string]: unknown;
}

export interface SubChar { ch: string; kw: boolean; at: number }
export interface SubLine { s: number; e: number; gold: boolean; text: string; kws: string; chars: SubChar[] }

export const SUB_LINES_DEFAULT = "0.2|2.2|这是一条*示例字幕*\n2.2|4.4|说到哪句,哪句就换上来\n!4.6|6.8|*关键句*会更大更亮\n7.1|9.0|句子之间有空档时会淡出";

export const SUB_CONTROLS = [
  { key: "lines", label: "字幕(一行一条 起始秒|结束秒|文本)", type: "textarea" as const, rows: 8, help: "12.3|14.8|这是一句字幕\n  秒数相对卡片开始(卡从 0 拉到片尾 = 视频绝对秒)\n*词*      关键词:念到时变金色\n!12.3|…   行首加 ! = 金句:更大更亮\n前后句无空档 = 直接切换;有空档 = 淡出\n太长自动折成两行,还放不下就缩字号" },
  { key: "charTimes", label: "逐字时间(可选,一行对应一条字幕)", type: "textarea" as const, rows: 4, help: "一行 = 上面同一行字幕每个字被念到的秒:12.3,12.5,12.6…\n字数要和去掉 * 后的文本一致;不一致/空行 = 按该行时长平均分配" },
];

/** 没有面板的字幕用不上材质、形状、面板色 */
const NO_PANEL = new Set(["material", "panelShape", "colorA", "colorB"]);
export const subStyleControls = (layouts: { label: string; value: string }[]) =>
  finStyleControls(layouts).filter((c) => !NO_PANEL.has(c.key));

/** 位置拖动由 FinOverlay 接上 */
export const SUB_POS_DEFAULTS = { ...FIN_STYLE_DEFAULTS, ...OFFSET_DEFAULTS };
export const SUB_POS_CONTROLS = OFFSET_CONTROLS;

export function parseSubLines(src: unknown, timesSrc: unknown): SubLine[] {
  return parseLines(String(src ?? ""), String(timesSrc ?? ""), { safeTimes: true }).map((l) => {
    const kwList: string[] = [];
    l.chars.forEach((c) => { if (c.kw >= 0) kwList[c.kw] = (kwList[c.kw] ?? "") + c.ch; });
    return { s: l.s, e: l.e, gold: l.gold, text: l.chars.map((c) => c.ch).join(""), kws: kwList.join("|"), chars: l.chars.map((c) => ({ ch: c.ch, kw: c.kw >= 0, at: c.at })) };
  });
}

const GAP = 0.15; // 前后句间隔小于它 = 连续,直接切换
const FADE = 0.22;

export interface SubCursor {
  idx: number; dt: number;
  /** 淡出后的显示量:连续句恒为 1 */
  seen: number;
  /** 和上一句是连着的 */
  contPrev: boolean;
}

/** hold:前后句隔得比它近就算连着,当前句留到下一句来(两句同屏的卡用得长一些) */
export function subCursor(lines: SubLine[], t: number, hold = GAP): SubCursor {
  let idx = -1;
  lines.forEach((l, i) => { if (l.s <= t) idx = i; });
  if (idx < 0) return { idx, dt: 0, seen: 0, contPrev: false };
  const L = lines[idx], next = lines[idx + 1], prev = lines[idx - 1];
  return {
    idx, dt: t - L.s,
    seen: next && next.s - L.e < hold ? 1 : 1 - cl((t - L.e) / FADE),
    contPrev: !!prev && L.s - prev.e < hold,
  };
}

export const useSubLines = (params: FinSubParams) =>
  useMemo(() => parseSubLines(params.lines, params.charTimes), [params.lines, params.charTimes]);

/** 字幕的卡点:每句起止 + 每个字被念到的秒。动画速度只改字出来的快慢,不改什么时候出 */
export const subCues = (lines: SubLine[]) => ({ cues: lines.flatMap((l) => [l.s, l.e, ...l.chars.map((c) => c.at)]) });

/**
 * 字幕默认的位置:横版在卡片底边(FIN_LOW_H)之下,竖版在叠加卡(到 1550)和抖音底部文案之间。
 * bottom 是字幕底边的 y。人脸都在这之上。
 */
const baseZone = (V: boolean) => (V
  ? { bottom: 1690, maxW: 920, base: 58, edge: 64 }
  : { bottom: 1038, maxW: 1500, base: 54, edge: 110 });

/** 字幕卡比光字多占的地方。stack:上一句缩小留在上面 */
export interface SubShape { padX?: number; padY?: number; stack?: boolean }

const pct = (v: unknown) => Math.max(0.3, (Number(v) || 100) / 100);
const lineCache = new Map<string, SubLine[]>();
function linesOf(p: Record<string, unknown>) {
  const key = `${p.lines}\u0001${p.charTimes}`;
  let hit = lineCache.get(key);
  if (!hit) {
    if (lineCache.size > 40) lineCache.clear();
    hit = parseSubLines(p.lines, p.charTimes);
    lineCache.set(key, hit);
  }
  return hit;
}

function placeAt(p: Record<string, unknown>, ratio: StageRatio, shape: SubShape, cam: CamSample | null): CapPlace {
  const stage = stageSize(ratio);
  const V = stage.h > stage.w;
  const z = baseZone(V);
  const title = (px: number) => Math.round(px * pct(p.titleSize)), item = (px: number) => Math.round(px * pct(p.itemSize));
  const lines = linesOf(p);
  const size = (W: number) => {
    let w = 0, h = 0;
    for (const L of lines) {
      const lay = measureSub(V, title, item, L, 1, W);
      w = Math.max(w, lay.w); h = Math.max(h, lay.h);
    }
    return { w: w + (shape.padX ?? 0) * 2, h: h * (shape.stack ? 1.7 : 1) + (shape.padY ?? 0) * 2 };
  };
  // 用户拖过就听用户的,不自动让
  if (Number(p.offsetX) || Number(p.offsetY)) {
    const s = size(z.maxW);
    return { key: "user", w: z.maxW, bottom: z.bottom, cx: stage.w / 2, rect: { x: (stage.w - s.w) / 2, y: z.bottom - s.h, w: s.w, h: s.h } };
  }
  return placeCaption({ stage, w0: z.maxW, bottom0: z.bottom, size, cam, holds: (p.__holds as Rect[] | undefined) ?? [] });
}
/** 字幕这一刻摆哪:运镜窗、小窗、不肯让的块都在这里躲 */
export const subPlace = (p: Record<string, unknown>, ratio: StageRatio, shape: SubShape = {}) =>
  captionAt(p.__camTrail as CamTrail | undefined, (s) => placeAt(p, ratio, shape, s));
/** 字幕占的那一条,给同屏的内容卡让位 */
export const subBand = (shape: SubShape = {}) => (p: Record<string, unknown>, ratio: StageRatio) =>
  placeAt(p, ratio, shape, (p.__camNow as CamSample | null | undefined) ?? null).rect;

/**
 * 卡片里用:这一刻的字幕区。fade 在换摆法时走 1→0→1。
 * left:版式贴左排的时候(贴边金线、斜切牌)。placeCaption 按居中算,贴左的那个位置要是碰窗或脸,就退回居中。
 */
export function useSubZone(kit: FinKit, params: Record<string, unknown>, shape: SubShape = {}, left = false) {
  const ratio = useStageRatio();
  const { place, fade } = subPlace(params, ratio, shape);
  const z = baseZone(kit.V);
  const stay = place.key === "stay" || place.key === "user";
  const centered = place.cx - place.rect.w / 2;
  const trail = params.__camTrail as CamTrail | undefined;
  const flip = left && stay && place.key !== "user"
    ? trailFlip(trail, (s) => !!s && [s.face, ...(s.small ? [s.box] : [])].some((r) => hitRect({ ...place.rect, x: z.edge - 24 }, r, 8)))
    : { v: !stay, k: 1 };
  return { ...z, bottom: place.bottom, maxW: place.w, cx: place.cx, edge: flip.v ? centered : z.edge, fade: fade * flip.k, stay };
}
export type SubZone = ReturnType<typeof useSubZone>;

export const SUB_INK_SHADOW = "0 2px 3px rgba(0,0,0,.85),0 3px 24px rgba(0,0,0,.72)";
const SPACING = 0.02;

export interface SubLayout { size: number; rows: string[]; w: number; h: number; lh: number }

function measureSub(V: boolean, title: (px: number) => number, item: (px: number) => number, L: SubLine, scale: number, maxW: number): SubLayout {
  const base = baseZone(V).base;
  const want = L.gold ? title(Math.round(base * 1.2 * scale)) : item(Math.round(base * scale));
  const { px, lines } = finFitLines(L.text, want, maxW, SPACING, 2, L.kws);
  const lh = Math.round(px * 1.28);
  return { size: px, rows: lines, lh, h: lh * lines.length, w: Math.ceil(Math.max(...lines.map((r) => finTextW(r, px, SPACING)))) };
}
/** 排一句:最多两行,放不下缩字号。金句走 titleSize,普通句走 itemSize */
export const layoutSub = (kit: FinKit, L: SubLine, maxW: number, scale = 1) => measureSub(kit.V, kit.title, kit.item, L, scale, maxW);

/** 一句的字:念到哪亮到哪,关键词念到时变金色并弹一下 */
export function SubRows({ kit, L, lay, t, align = "center", color, lit = true, style }: {
  kit: FinKit; L: SubLine; lay: SubLayout; t: number; align?: "center" | "left";
  color?: string; lit?: boolean; style?: CSSProperties;
}) {
  const ink = color ?? kit.ink;
  let i = 0;
  return (
    <div style={{ textAlign: align, font: `${Math.max(kit.zhWeight, 700)} ${lay.size}px/${lay.lh}px ${kit.sans}`, letterSpacing: `${SPACING}em`, whiteSpace: "nowrap", textShadow: SUB_INK_SHADOW, ...style }}>
      {lay.rows.map((row, r) => (
        <div key={r}>
          {Array.from(row).map((_, j) => {
            const c = L.chars[i++];
            if (!c) return null;
            const said = lit ? prog(t, c.at, 0.08) : 1;
            const on = c.kw ? (lit ? prog(t, c.at, 0.12) : 1) : 0;
            const pop = c.kw && lit && t >= c.at ? 0.09 * Math.exp(-(t - c.at) * 9) : 0;
            return (
              <span key={j} style={{
                display: c.kw ? "inline-block" : undefined,
                opacity: f2(0.74 + 0.26 * said),
                color: c.kw ? `color-mix(in srgb,${kit.line} ${(on * 100).toFixed(0)}%,${ink})` : ink,
                transform: pop > 0.001 ? `scale(${(1 + pop).toFixed(3)})` : undefined,
              }}>{c.ch}</span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

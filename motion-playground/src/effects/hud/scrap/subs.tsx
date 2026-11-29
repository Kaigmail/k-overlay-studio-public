import { useMemo, type ReactNode } from "react";
import { parseLines, type CsChar, type CsLine } from "../../captionLines";
import { stageSize, useStageRatio, useStageSize, type StageRatio } from "../../../stage";
import { captionAt, hitRect, placeCaption, sceneTrail, TRAIL_MID, type AvoidScene, type CamSample, type CamTrail, type Rect } from "../../stageAvoid";
import { f2, frameControls, frameGeom, HAND_CONTROL, KIT_CONTROLS, KIT_DEFAULTS, prog, resolveKit, ScrapStage, useScrapClock, Grip, type Kit } from "./kit";

/** 三张手账字幕共用:内容解析、排版、这一刻哪句。全是时间的纯函数,跳到哪都一样 */

/** 一个不能拆开换行的小块:一个汉字、一个英文词或数字、一个关键词;句末标点跟着上一块 */
export interface SubUnit { chars: (CsChar & { i: number })[]; kw: number; word: boolean; em: number }
export interface SubLay { fs: number; rows: SubUnit[][]; rowEm: number[]; gold: boolean; line: CsLine; first: number }

const chEm = (c: string) => {
  const u = c.charCodeAt(0);
  if (u >= 128) return 1;
  if (c === " ") return 0.45;
  return /[A-Z0-9]/.test(c) ? 0.68 : 0.56;
};
const CLOSE = /[,。！？、：；,.!?:;）)」”’%]/;

function unitsOf(l: CsLine, kwK: number): SubUnit[] {
  const out: SubUnit[] = [];
  l.chars.forEach((c, i) => {
    const prev = out[out.length - 1];
    const latin = /[A-Za-z0-9.'’+\-_/]/.test(c.ch) && c.ch.charCodeAt(0) < 128;
    const k = c.kw >= 0 ? kwK : 1;
    const item = { ...c, i };
    if (prev && ((c.kw >= 0 && prev.kw === c.kw) || (latin && prev.word && c.kw === prev.kw) || CLOSE.test(c.ch))) {
      prev.chars.push(item);
      prev.em += chEm(c.ch) * k;
    } else out.push({ chars: [item], kw: c.kw, word: latin, em: chEm(c.ch) * k });
  });
  return out;
}
function wrap(units: SubUnit[], maxEm: number) {
  const rows: SubUnit[][] = [[]];
  let cur = 0;
  for (const u of units) {
    if (cur + u.em > maxEm && rows[rows.length - 1].length) {
      rows.push([]);
      cur = 0;
      if (u.chars[0].ch === " ") continue;
    }
    rows[rows.length - 1].push(u);
    cur += u.em;
  }
  return rows;
}
const rowW = (r: SubUnit[]) => r.reduce((a, u) => a + u.em, 0);

/** 一句排进 maxW:先换行,放不下再缩字,到 min 还放不下截断加省略号。两行时收得匀一点,不留一两个字的尾巴 */
function layLine(l: CsLine, W: number, max: number, min: number, maxRows: number, kwK: number): SubLay {
  const units = unitsOf(l, kwK);
  const total = rowW(units);
  const size = l.gold ? max * 1.16 : max;
  let fs = Math.round(size);
  let rows = wrap(units, W / (fs * 1.06));
  while (rows.length > maxRows && fs > min) {
    fs = Math.max(min, fs - 2);
    rows = wrap(units, W / (fs * 1.06));
  }
  // 缩到最小还放不下:多给一行再截,能显示全就不丢字
  if (rows.length > maxRows) maxRows += 1;
  if (rows.length > 1 && rows.length <= maxRows) {
    for (let extra = 1; extra < W / (fs * 1.06); extra += 1) {
      const even = wrap(units, Math.max(total / rows.length + extra, ...units.map((u) => u.em)));
      if (even.length === rows.length) { rows = even; break; }
    }
  }
  if (rows.length > maxRows) {
    rows = rows.slice(0, maxRows);
    const last = rows[rows.length - 1];
    const tail = last[last.length - 1];
    last[last.length - 1] = { ...tail, chars: [{ ...tail.chars[0], ch: "…" }], em: 1 };
  }
  return { fs, rows, rowEm: rows.map(rowW), gold: l.gold, line: l, first: l.chars[0]?.at ?? l.s };
}

const num = (p: Record<string, unknown>, k: string, d: number) => { const v = Number(p[k]); return Number.isFinite(v) && v > 0 ? v : d; };
const cache = new Map<string, SubLay[]>();
const defaultW = (ratio: StageRatio) => (ratio === "v" ? 860 : 1480);
export function subLayouts(p: Record<string, unknown>, ratio: StageRatio, kwK = 1, width?: number): SubLay[] {
  const v = ratio === "v";
  const ts = num(p, "titleSize", 100) / 100;
  const W = Math.round(width ?? defaultW(ratio));
  const key = [p.lines, p.charTimes, ratio, ts, kwK, W].join("\u0001");
  const hit = cache.get(key);
  if (hit) return hit;
  const narrow = W < defaultW(ratio) * 0.8;
  const out = parseLines(String(p.lines ?? ""), String(p.charTimes ?? ""), { safeTimes: true }).map((l) => layLine(l, W, (v ? 60 : 62) * ts, 40, (v ? 3 : 2) + (narrow ? 1 : 0), kwK));
  if (cache.size > 40) cache.clear();
  cache.set(key, out);
  return out;
}
const bottomOf = (p: Record<string, unknown>, ratio: StageRatio) => num(p, "y", ratio === "v" ? 380 : 56);

/** 用户自己拖过或填了底边距,就听用户的,不自动让 */
const userPlaced = (p: Record<string, unknown>) => num(p, "y", 0) > 0 || !!Number(p.boxDX) || !!Number(p.boxDY);
const sizeOf = (p: Record<string, unknown>, ratio: StageRatio, kwK: number, W: number) => {
  const lays = subLayouts(p, ratio, kwK, W);
  return {
    h: lays.reduce((a, l) => Math.max(a, l.rows.length * l.fs * 1.42), 0) + 16,
    w: Math.min(W, lays.reduce((a, l) => Math.max(a, Math.max(...l.rowEm, 0) * l.fs * 1.08 + l.fs * 1.3), 0)),
  };
};
function placeAt(p: Record<string, unknown>, ratio: StageRatio, kwK: number, cam: CamSample | null, holdsNow?: Rect[]) {
  const stage = stageSize(ratio);
  const holds = holdsNow ?? (p.__holds as Rect[] | undefined) ?? [];
  const w0 = defaultW(ratio), bottom0 = stage.h - bottomOf(p, ratio);
  const size = (W: number) => sizeOf(p, ratio, kwK, W);
  if (userPlaced(p)) { const g = frameGeom(p, "box", 1000); const s = size(w0); return { key: "user", w: w0, bottom: bottom0 + g.dy, cx: stage.w / 2 + g.dx, rect: { x: stage.w / 2 + g.dx - s.w / 2, y: bottom0 + g.dy - s.h, w: s.w, h: s.h } }; }
  return placeCaption({ stage, w0, bottom0, size, cam, holds });
}
/** 字幕这一刻摆哪。运镜窗、小窗、不肯让的块都在这里躲 */
export function subPlace(p: Record<string, unknown>, ratio: StageRatio, kwK = 1) {
  const scene = p as AvoidScene;
  return captionAt(sceneTrail(scene), (s, i) => placeAt(p, ratio, kwK, s, scene.__holdTrail?.[i]));
}
/** 字幕占的那一条,给同屏的内容卡让位。按这张卡最高最宽的那句算,横向是字实际占的宽度 */
export function subZone(p: Record<string, unknown>, ratio: StageRatio) {
  return placeAt(p, ratio, 1, (p.__camNow as CamSample | null | undefined) ?? null).rect;
}

const GAP = 0.15, FADE = 0.2;
export interface SubNow { lay: SubLay; idx: number; dt: number; out: number; prev?: SubLay; prevDt: number }
/** 这一刻哪句:最后一句已开始的;和下一句挨着就直接接,有空档就淡出 */
export function subNow(lays: SubLay[], t: number, D: number): SubNow | null {
  let idx = -1;
  lays.forEach((l, i) => { if (l.line.s <= t) idx = i; });
  if (idx < 0) return null;
  const lay = lays[idx];
  const next = lays[idx + 1];
  const cont = !!next && next.line.s - lay.line.e < GAP;
  const fade = cont ? 1 : 1 - prog(t, lay.line.e, lay.line.e + FADE);
  const out = fade * (Number.isFinite(D) ? 1 - prog(t, D - 0.2, D) : 1);
  if (out <= 0.001) return null;
  const pv = lays[idx - 1];
  const prevCont = !!pv && lay.line.s - pv.line.e < GAP;
  return { lay, idx, dt: t - lay.line.s, out, prev: prevCont ? pv : undefined, prevDt: t - lay.line.s };
}

/** 没标关键词的句子,英文词和数字算关键词(剪报字幕用) */
export const hasKw = (l: CsLine) => l.chars.some((c) => c.kw >= 0);

export function useSub(params: Record<string, unknown>, playToken: number, kwK = 1) {
  const stage = useStageSize();
  const ratio = useStageRatio();
  const kit = resolveKit(params);
  const { place, fade } = subPlace(params, ratio, kwK);
  const lays = useMemo(() => subLayouts(params, ratio, kwK, place.w), [params.lines, params.charTimes, params.titleSize, ratio, kwK, place.w]); // eslint-disable-line react-hooks/exhaustive-deps
  // 字幕的卡点 = 每句起止 + 每个字被念到的秒,动画速度只改字蹦出来的快慢,不改什么时候出
  const cues = useMemo(() => lays.flatMap((l) => [l.line.s, l.line.e, ...l.line.chars.map((c) => c.at)]), [lays]);
  const clock = useScrapClock(params as { __t?: number; __start?: number; __end?: number }, playToken, cues);
  const cam = (params.__camTrail as CamTrail | undefined)?.[TRAIL_MID];
  // 铺着运镜卡的纸、字幕又不在窗里:字落在纸上,不用白字黑晕
  const onPaper = !!params.__paper && !(cam && hitRect(place.rect, cam.box));
  return { stage, ratio, kit, ...clock, lays, now: subNow(lays, clock.t, clock.D), place, fade, onPaper };
}

/** 字幕块的外壳:底边和水平中心由 subPlace 定,能拖能拖角改大小,压在人和纸上面 */
export function SubShell({ params, kit, place, fade, className, children, lands }: { params: Record<string, unknown>; kit: Kit; place: SubPlaceT; fade: number; className: string; lands?: string; children: ReactNode }) {
  const g = frameGeom(params, "box", 1000);
  const W = place.w + 40;
  return (
    <ScrapStage kit={kit} lands={lands ?? "0.2"} className={className} style={kit.sheetVars}>
      <div style={{ position: "absolute", inset: 0, zIndex: 9, pointerEvents: "none" }}>
        <div className="skb-sub skb-drag" data-drag-x="boxDX" data-drag-y="boxDY" style={{ left: place.cx - W / 2, top: place.bottom, width: W, opacity: f2(fade), transformOrigin: "50% 100%", transform: `translateY(-100%) scale(${f2(g.k)})` }}>
          {children}
          <Grip p="box" />
        </div>
      </div>
    </ScrapStage>
  );
}

type SubPlaceT = ReturnType<typeof subPlace>["place"];
export const SUB_FN = { fn: "caption" as const, selfPosition: true, scalable: false, movable: false, selfExit: true, captionZone: subZone };
export const SUB_DEFAULTS = {
  ...KIT_DEFAULTS, hand: "" as const,
  lines: "0.2|2.4|这是一条*示例字幕*,说到哪写到哪\n2.5|4.6|中英混排也行 AI 和 3.5 倍都不拆开\n!4.9|7.0|*重点句*会换一个样子",
  charTimes: "", titleSize: 100, y: 0,
};
export const SUB_CONTROLS = [
  { key: "lines", label: "字幕(一行一条 起始秒|结束秒|文本)", type: "textarea" as const, rows: 8, help: "12.3|14.8|这是一句字幕\n  秒数相对卡片开始(卡从 0 拉到片尾 = 视频绝对秒)\n*词*      关键词\n!12.3|…   行首加 ! = 重点句\n前后句无空档 = 直接切换;有空档 = 淡出\n太长先换行,再缩字" },
  { key: "charTimes", label: "逐字时间(可选,一行对应一条字幕)", type: "textarea" as const, rows: 4, help: "一行 = 上面同一行字幕每个字被念到的秒:12.3,12.5,12.6…\n字数要和去掉 * 后的文本一致;不一致 / 空行 = 按该行时长平均分配" },
  { key: "titleSize", label: "字大小", type: "range" as const, min: 70, max: 140, step: 1, unit: "%" },
  { key: "y", label: "底边距(0 = 自动,竖版留出平台按钮)", type: "range" as const, min: 0, max: 900, step: 2, unit: "px" },
  HAND_CONTROL,
  ...KIT_CONTROLS,
  ...frameControls("box", "字幕位置"),
];

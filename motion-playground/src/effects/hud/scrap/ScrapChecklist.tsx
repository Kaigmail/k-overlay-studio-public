import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { hasTimes, itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { polyCss, eBack, emW, eOut, f2, fitClock, fitBox, HAND_CONTROL, HandText, listItems, PAPER_CONTROL, prog, ScrapStage, Stroke, tokens, useScrapClock, type ScrapHand, type ScrapPaper, colorControl, KIT_CONTROLS, KIT_DEFAULTS, resolveKit, frameControls, KitBox, PaperBg } from "./kit";
import { CAM_CONTROLS, CAM_DEFAULTS, CamRoom, camPip, ScrapCam, type CamSafe } from "./cam";

export interface ScrapChecklistParams extends Record<string, unknown> {
  paper: ScrapPaper;
  hand: ScrapHand;
  /** 版式:整屏大字 / 两栏 / 桌上一张小便签 */
  layout: "full" | "two" | "card";
  title: string;
  /** 清单项,各项用 | 分开;写成「内容,不勾」就只写不勾 */
  items: string;
  /** 全勾完贴一句 */
  note: string;
  pen: string;
  /** 打勾后划掉文字 */
  strike: boolean;
  startAt: number;
  gap: number;
  /** 第几秒开始打勾,0 = 写完自动 */
  tickAt: number;
  tickGap: number;
  /** 逐条秒数:念到这条开始写,写完就勾。空 = 等距 */
  times: string;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

const SAFE: CamSafe = (p, ratio) => {
  const card = p.layout === "card";
  if (ratio === "v") return card ? { x: 620, y: 1360, w: 420, h: 250 } : { x: 780, y: 150, w: 270, h: 300 };
  return card ? { x: 1500, y: 300, w: 400, h: 500 } : { x: 1570, y: 290, w: 330, h: 500, room: { dx: 0, dy: 104, k: 0.81 } };
};
const TICK = "M8 58C20 68 32 84 40 100 60 62 86 26 124 -14";

/** 手写清单:整屏只有大字,写的时候是淡墨;红笔一个大勾甩过去,这行才变实,背后的巨大计数跟着涨 */
function ScrapChecklist({ params, playToken }: EffectProps<ScrapChecklistParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params, { paper: "butter" });
  const layout = params.layout || "full";
  const card = layout === "card";
  const clock = useScrapClock(params, playToken);
  const rows = listItems(params.items, 7).map((x) => {
    const m = x.match(/^(.*)[,，]\s*不勾$/s);
    return { text: m ? m[1].trim() : x, tick: !m };
  });
  const n = Math.max(1, rows.length);
  const size = (Number(params.itemSize) || 100) / 100;
  const start = Number(params.startAt) || 0;
  const gap = Math.max(0.12, Number(params.gap) || 0.42);
  const timed = hasTimes(params.times);
  const writes = itemTimes(params.times, n, (i) => start + gap * i);
  const lastWrite = writes[n - 1] + 0.4;
  const tickStart = Number(params.tickAt) > 0 ? Number(params.tickAt) : lastWrite + 0.25;
  const tickGap = Math.max(0.12, Number(params.tickGap) || 0.48);
  let idx = 0;
  // 填了逐条秒数:写完这条立刻勾,勾跟口播走
  const ticks = rows.map((r, i) => (r.tick ? (idx++, timed ? writes[i] + 0.4 : tickStart + tickGap * (idx - 1)) : Infinity));
  const tot = idx;
  const lastTick = tot ? Math.max(...ticks.filter(Number.isFinite)) : lastWrite;
  const finish = lastTick + 0.34;
  const t = timed ? clock.t : fitClock(clock.t, clock.D, finish + 0.6);
  const sheet = eOut(prog(clock.t, 0, 0.42));
  const out = clock.exit(0.32);

  const A = card ? (v ? { x: 130, y: 500, w: 820, h: 760 } : { x: 520, y: 250, w: 880, h: 680 }) : v ? { x: 70, y: 470, w: 940, h: 950 } : { x: 110, y: 216, w: 1700, h: 800 };
  const cols = layout === "two" && !v ? 2 : 1;
  const nRows = Math.ceil(n / cols);
  const cellW = (A.w - (cols - 1) * 60) / cols;
  const rowH = Math.min(v ? 220 : card ? 140 : cols > 1 ? 280 : 190, A.h / nRows);
  const base = Math.min(v ? 96 : 102, rowH * 0.58) * size * (card ? 0.8 : 1);
  const gutter = rowH * 0.9 + (v ? 18 : 34);
  const done = ticks.filter((a) => t >= a + 0.16).length;
  const hit = ticks.reduce((a, b) => (t >= b + 0.16 && b > a ? b : a), -9);
  const pop = hit > 0 ? Math.exp(-(t - hit - 0.16) * 7) : 0;
  const giantFs = v ? 300 : 520;
  const titleTokens = tokens(params.title);
  const titleFs = fitBox(params.title ?? "", card ? A.w : v ? (params.camOn === true ? 680 : 900) : 1060, card ? 90 : v ? 240 : 130, (v ? 72 : 88) * ((Number(params.titleSize) || 100) / 100), 40);
  void titleTokens;
  const doneK = eBack(prog(t, finish, finish + 0.34));
  const lands = ticks.filter(Number.isFinite).map((a) => f2(a + 0.16)).join(",");

  return (
    <ScrapStage kit={kit} lands={lands} itemLands={writes.map((w, i) => (Number.isFinite(ticks[i]) ? ticks[i] + 0.16 : w + 0.3))} className="skb-chk" style={{ ["--skb-pen" as string]: params.pen || kit.accent }}>
      <div className="skb-sheet" style={{ transform: `translateY(${f2((1 - sheet) * 104 - out * 104)}%)` }}>
        {card ? <div className="skb-chk-desk" style={{ background: kit.desk }} /> : <PaperBg />}
        {card && <div className="skb-chk-sheet" style={v ? { left: 70, top: 150, width: 940, height: 1200, transform: `rotate(${f2(kit.rot(-0.7, 6))}deg)`, clipPath: polyCss(kit.tornRect(940, 1200, 3, 4, 16)) } : { left: 440, top: 40, width: 1040, height: 1000, transform: `rotate(${f2(kit.rot(-1, 6))}deg)`, clipPath: polyCss(kit.tornRect(1040, 1000, 3, 4, 16)) }} />}
        <KitBox params={params}><CamRoom params={params} safe={SAFE}>
        {tot > 0 && !card && !(v && params.camOn === true) && (
          <div className="skb-chk-giant" style={{ right: v ? 40 : 70, top: v ? 150 : 100, fontSize: giantFs, opacity: f2(0.15 * eOut(prog(t, 0.3, 0.8)) + pop * 0.2), transform: `scale(${f2(1 + pop * 0.07)})` }}>
            {done}<span style={{ fontSize: "0.42em", fontWeight: 400 }}>/{tot}</span>
          </div>
        )}
        <div className="skb-chk-title" style={card ? { left: A.x, top: A.y - titleFs * 1.5, width: A.w, fontSize: titleFs } : v ? { left: 70, top: 190, width: 700, fontSize: titleFs } : { left: 110, top: 76, width: 1100, fontSize: titleFs }}>
          <HandText text={params.title} t={t} at={0.26} step={0.05} />
        </div>

        {rows.map((r, i) => {
          const y = A.y + rowH * Math.floor(i / cols);
          const X = A.x + (cellW + 60) * (i % cols);
          const at = writes[i];
          const room = cellW - gutter - 20;
          const fs = Math.round(Math.min(base, room / Math.max(1, emW(r.text))));
          const w = emW(r.text) * fs;
          const len = tokens(r.text).length;
          const step = Math.min(0.045, Math.max(0.012, (gap + 0.05) / Math.max(1, len)));
          const tk = Number.isFinite(ticks[i]) ? prog(t, ticks[i], ticks[i] + 0.2) : 0;
          const solid = r.tick ? eOut(prog(t, ticks[i] + 0.04, ticks[i] + 0.2)) : 0;
          const mark = rowH * 0.78;
          const nudge = Number.isFinite(ticks[i]) && t >= ticks[i] + 0.16 ? Math.exp(-(t - ticks[i] - 0.16) * 9) * 7 : 0;
          return (
            <div key={i}>
              <svg className="skb-chk-rule" width={cellW} height={8} style={{ left: X, top: y + rowH - 4 }} aria-hidden>
                <Stroke k={eOut(prog(t, at - 0.06, at + 0.34))} d={`M2 4c${f2(cellW * 0.3)} -3 ${f2(cellW * 0.7)} 3 ${cellW - 4} 0`} />
              </svg>
              <svg className="skb-chk-mark" viewBox="0 0 110 110" style={{ left: X + 4, top: y + (rowH - mark) / 2, width: mark, height: mark }} aria-hidden>
                <Stroke className="skb-chk-hole" k={prog(t, at, at + 0.2)} d="M60 12C32 8 12 28 14 56c2 26 24 42 48 38 24-4 38-24 34-46-4-22-22-36-46-32" />
                {r.tick && <Stroke className="skb-chk-tick" k={tk} d={TICK} />}
              </svg>
              <div
                className="skb-chk-text"
                style={{ left: X + gutter, top: y, height: rowH, fontSize: fs, color: `color-mix(in srgb, var(--skb-ink) ${f2(46 + 54 * solid)}%, transparent)`, transform: `translateX(${f2(nudge)}px)` }}
              >
                <HandText text={r.text} t={t} at={at + 0.1} step={step} rise={5} />
                {params.strike && r.tick && (
                  <svg className="skb-chk-strike" viewBox={`0 0 ${f2(w)} 20`} style={{ width: w, height: 20 }} aria-hidden>
                    <Stroke k={prog(t, ticks[i] + 0.2, ticks[i] + 0.44)} d={`M0 12c${f2(w * 0.35)} -6 ${f2(w * 0.7)} 5 ${f2(w)} -3`} />
                  </svg>
                )}
              </div>
            </div>
          );
        })}

        {params.note && tot === rows.length && rows.length > 0 && (
          <div className="skb-chk-done" style={{ ...(card ? { left: A.x + 20, top: A.y + rowH * nRows + 16, maxWidth: A.w - 40, fontSize: fitBox(params.note, A.w - 110, 70, 52, 30) } : v ? { left: 70, top: A.y + rowH * nRows + 30, maxWidth: 900, fontSize: fitBox(params.note, 830, 130, 60, 34) } : { right: 110, top: 66, maxWidth: 560, fontSize: fitBox(params.note, 490, 112, 68, 34) }), opacity: t < finish ? 0 : 1, transform: `rotate(${f2(kit.rot(-2.5, 9) + (1 - doneK) * -9)}deg) scale(${f2(0.6 + 0.4 * doneK)})` }}>
            {params.note}
          </div>
        )}
        </CamRoom></KitBox>
      </div>
      <ScrapCam params={params} t={clock.t} D={clock.D} safe={SAFE} />
    </ScrapStage>
  );
}

export const scrapChecklistDef: EffectDef<ScrapChecklistParams> = {
  id: "scrap-checklist",
  addedAt: "2026-11-01",
  name: "ScrapChecklist",
  description: "手写清单 · 大字先写成淡墨,红笔一个大勾甩过去这行才变实,背后巨大的计数跟着涨",
  tags: ["逐条落位", "生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  fn: "checklist",
  ...camPip(SAFE),
  demo: { title: "开始之前,先对一遍", note: "都齐了,开始" },
  defaults: {
    ...KIT_DEFAULTS, ...CAM_DEFAULTS, camStyle: "torn", paper: "", hand: "", layout: "full",
    title: "",
    items: "目标写清楚了|素材都准备好了|开头三秒看过了|发出前再读一遍",
    note: "", pen: "", strike: false,
    startAt: 0.55, gap: 0.42, tickAt: 0, tickGap: 0.48, ...TIMES_DEFAULTS, titleSize: 100, itemSize: 100,
  },
  controls: [
    { key: "layout", label: "版式", type: "select", options: [{ label: "整屏大字", value: "full" }, { label: "两栏", value: "two" }, { label: "桌上小便签", value: "card" }] },
    PAPER_CONTROL, HAND_CONTROL,
    { key: "title", label: "手写标题", type: "text" },
    { key: "items", label: "清单项(写成「内容,不勾」就只写不勾)", type: "text", list: { max: 7 } },
    { key: "note", label: "全勾完贴一句", type: "text" },
    colorControl("pen", "红笔颜色(空 = 强调色)"),
    { key: "strike", label: "打勾后划掉文字", type: "toggle" },
    { key: "startAt", label: "开始写(s)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "gap", label: "每行间隔(s)", type: "range", min: 0.12, max: 5, step: 0.02, unit: "s" },
    { key: "tickAt", label: "第几秒开始打勾(0 = 写完自动)", type: "range", min: 0, max: 60, step: 0.1, unit: "s" },
    { key: "tickGap", label: "每个勾间隔(s)", type: "range", min: 0.12, max: 8, step: 0.02, unit: "s" },
    TIMES_CONTROL,
    { key: "titleSize", label: "标题大小", type: "range", min: 50, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "清单字大小", type: "range", min: 50, max: 140, step: 1, unit: "%" },
    ...CAM_CONTROLS,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapChecklist,
};

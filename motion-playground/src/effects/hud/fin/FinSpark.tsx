import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinOverlay, FinScrim, cl, eBack, eCam, eOut, f2, finDrag, finEvents, finOverlayControls, finPen, finSeries, finSeriesUnit, finTextW, mix, prog, useLinKit, type FinKit,
} from "./kit";

export interface FinSparkParams {
  /** 标签,数值。行用 | 或换行隔开 */
  items: string;
  title: string;
  unit: string;
  note: string;
  /** 一行一条:第几个数据点|文字 */
  events: string;
  drawSec: number;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx {
  kit: FinKit; rows: { label: string; v: number }[]; vals: number[]; fi: number; p: number; penV: number; dec: number;
  events: ReturnType<typeof finEvents>; start: number; draw: number; title: string; unit: string; note: string; out: number;
}
const fmt = (v: number, d: number) => d < 0 ? "—" : v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const axis = (vals: number[], w: number, h: number) => {
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  return { X: (i: number) => (i / (vals.length - 1)) * w, Y: (v: number) => h - ((v - lo) / span) * h };
};

/** 版式一 · 笔头带数:没有框也没有坐标轴,只有一条光线和跟着笔头走的数字;退场线从头开始被擦掉 */
function Pen({ kit, vals, fi, p, penV, dec, events, title, unit, note, out, start, draw }: Ctx) {
  const { t, V, zone: z } = kit;
  const w = z.w - 40, h = V ? 230 : 300;
  const { X, Y } = axis(vals, w, h);
  const line = vals.map((v, i) => `${i ? "L" : "M"}${f2(X(i))} ${f2(Y(v))}`).join("");
  const penX = (fi / (vals.length - 1)) * w, penY = Y(penV);
  const erase = out * w;
  const id = `fin-spark-${kit.seed}`;
  const numW = finTextW(fmt(penV, dec), kit.title(64)) + finTextW(unit, kit.item(26)) + 16;
  const flip = penX + numW + 20 > w;
  return (
    <>
      <FinScrim kit={kit} opacity={0.75 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag lin-3d" {...finDrag} style={{ left: z.x, top: V ? z.y + 90 : z.y + (z.h - h) / 2, width: w, height: h, textShadow: FIN_SHADOW }}>
        {title && <div style={{ position: "absolute", left: 0, top: V ? -86 : -112, font: `${kit.zhWeight} ${kit.title(36)}px ${kit.sans}`, letterSpacing: ".14em", color: kit.ink, whiteSpace: "nowrap", opacity: f2(cl((t - 0.2) / 0.4) * (1 - out)) }}>{title}</div>}
        <div style={{ position: "absolute", inset: 0, transform: `rotateY(${f2((V ? 0 : z.dir * 10) + kit.sway("spk", 1))}deg)` }}>
          <svg width={w} height={h} style={{ position: "absolute", overflow: "visible" }}>
            <defs><clipPath id={id}><rect x={erase - 12} y={-80} width={Math.max(0, penX + 12 - erase + 12)} height={h + 160} /></clipPath></defs>
            <path d={line} clipPath={`url(#${id})`} fill="none" strokeLinejoin="round" strokeLinecap="round" style={{ stroke: kit.hi, strokeWidth: 5, filter: `drop-shadow(0 0 9px ${kit.hi})` }} />
            {events.map((e, n) => {
              const a = eBack(prog(t, e.at, 0.5));
              return a > 0 && <g key={n} opacity={f2(cl(a) * (1 - out))}><line x1={X(e.i)} x2={X(e.i)} y1={Y(vals[e.i])} y2={Y(vals[e.i]) + 70 * a} style={{ stroke: kit.line, strokeWidth: 1.5 }} /><circle cx={X(e.i)} cy={Y(vals[e.i])} r={6} style={{ fill: kit.line }} /></g>;
            })}
            {p > 0 && <circle cx={penX} cy={penY} r={9} fill="#fff" opacity={f2(1 - out)} style={{ filter: `drop-shadow(0 0 10px ${kit.hi})` }} />}
          </svg>
          {events.map((e, n) => <div key={n} className="fin-chart-text" data-fx-role="label" style={{ left: Math.max(finTextW(e.text, kit.item(28)) / 2, Math.min(w - finTextW(e.text, kit.item(28)) / 2, X(e.i))), top: Y(vals[e.i]) + 76, transform: "translateX(-50%)", font: `600 ${kit.item(28)}px ${kit.sans}`, color: kit.line, opacity: f2(cl((t - e.at - 0.1) / 0.3) * (1 - out)) }}>{e.text}</div>)}
          <div className="fin-chart-text" data-fx-role="label" style={{ left: penX + (flip ? -20 : 20), top: penY - 84, transform: flip ? "translateX(-100%)" : undefined, opacity: f2(cl((t - start) / 0.25) * (1 - out)) }}>
            <span style={{ font: `${kit.numWeight} ${kit.title(64)}px ${kit.num}`, color: kit.ink, fontVariantNumeric: "tabular-nums" }}>{fmt(penV, dec)}</span>
            {unit && <span style={{ font: `500 ${kit.item(26)}px ${kit.sans}`, color: kit.line, marginLeft: 6 }}>{unit}</span>}
          </div>
        </div>
        {note && <div style={{ position: "absolute", left: 0, top: h + (V ? 104 : 118), font: `400 ${kit.item(24)}px ${kit.sans}`, color: "rgba(245,240,228,.8)", whiteSpace: "nowrap", opacity: f2(cl((t - start - draw) / 0.4) * (1 - out)) }}>{note}</div>}
      </div>
    </>
  );
}

/** 版式二 · 行情卡:一张窄卡从画外滑进。上面大读数和累计涨跌,下面贴底一条带面积的小线 */
function Card({ kit, rows, vals, fi, penV, dec, events, title, unit, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const w = z.w, chartH = V ? 130 : 200;
  const cardH = (V ? 330 : 440) + (note ? 40 : 0);
  const { X, Y } = axis(vals, w, chartH * 0.86);
  const line = vals.map((v, i) => `${i ? "L" : "M"}${f2(X(i))} ${f2(Y(v) + chartH * 0.1)}`).join("");
  const penX = (fi / (vals.length - 1)) * w;
  const k = eOut(prog(t, 0.05, 0.7));
  const change = vals[0] ? ((penV - vals[0]) / Math.abs(vals[0])) * 100 : 0;
  const id = `fin-sparkc-${kit.seed}`;
  const cur = events.filter((e) => t >= e.at).pop();
  return (
    <div className="fin-drag lin-3d" {...finDrag} style={{ left: z.x, top: V ? z.y + 10 : z.y + (z.h - cardH) / 2, width: w, height: cardH }}>
      <div style={{ ...kit.sheet(1), position: "absolute", inset: 0, overflow: "hidden", boxSizing: "border-box", opacity: f2(cl(t / 0.25) * (1 - out)), transform: `translateX(${f2(((1 - k) + out) * -z.dir * 260)}px) rotateY(${f2((1 - k) * z.dir * 30 + (V ? 0 : z.dir * 8) + kit.sway("card", 0.8))}deg)` }}>
        <div style={{ position: "absolute", left: 28, top: 22, right: 28, display: "flex", justifyContent: "space-between", whiteSpace: "nowrap", font: `500 ${kit.item(26)}px ${kit.sans}`, letterSpacing: ".08em", color: kit.line }}>
          <span>{title}</span><span style={{ font: `500 ${kit.item(22)}px ${kit.num}`, color: kit.ink, opacity: 0.7 }}>{rows[Math.round(fi)]?.label}</span>
        </div>
        <div style={{ position: "absolute", left: 28, top: 62, whiteSpace: "nowrap" }}>
          <span style={{ font: `${kit.numWeight} ${kit.title(V ? 104 : 112)}px/1.05 ${kit.num}`, color: kit.ink, letterSpacing: "-.02em", fontVariantNumeric: "tabular-nums" }}>{fmt(penV, dec)}</span>
          {unit && <span style={{ font: `500 ${kit.item(28)}px ${kit.sans}`, color: kit.line, marginLeft: 8 }}>{unit}</span>}
        </div>
        <div style={{ position: "absolute", left: 28, top: V ? 176 : 188, display: "flex", alignItems: "center", gap: 14, whiteSpace: "nowrap" }}>
          <span style={{ font: `600 ${kit.item(26)}px ${kit.num}`, color: "#10110f", background: kit.hi, padding: "3px 10px", borderRadius: 3, fontVariantNumeric: "tabular-nums" }}>{change >= 0 ? "+" : ""}{change.toFixed(1)}%</span>
          {cur && <span style={{ font: `${kit.zhWeight} ${kit.item(28)}px ${kit.sans}`, color: kit.ink, opacity: f2(cl((t - cur.at) / 0.3)) }}>{cur.text}</span>}
        </div>
        <svg width={w} height={chartH} style={{ position: "absolute", left: 0, bottom: note ? 40 : 0, overflow: "visible" }}>
          <defs>
            <linearGradient id={`${id}-a`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={kit.hi} stopOpacity=".4" /><stop offset="1" stopColor={kit.hi} stopOpacity="0" /></linearGradient>
            <clipPath id={id}><rect x={0} y={-10} width={penX} height={chartH + 20} /></clipPath>
          </defs>
          <g clipPath={`url(#${id})`}>
            <path d={`${line}L${w} ${chartH}L0 ${chartH}Z`} fill={`url(#${id}-a)`} />
            <path d={line} fill="none" style={{ stroke: kit.hi, strokeWidth: 3.5 }} />
          </g>
        </svg>
        {note && <div style={{ position: "absolute", left: 28, bottom: 8, font: `400 ${kit.item(22)}px ${kit.sans}`, color: "rgba(245,240,228,.72)", whiteSpace: "nowrap" }}>{note}</div>}
      </div>
    </div>
  );
}

/** 版式三 · 刻度针:走势拆成一排细针,笔头走过才长高,最新一根发亮;事件那根换金色并写字;退场所有针按顺序倒回地面 */
function Needles({ kit, vals, fi, penV, dec, events, title, unit, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const N = V ? 54 : 38;
  const w = z.w, h = V ? 210 : 300;
  const { Y } = axis(vals, 1, h * 0.84);
  const sample = (x: number) => finPen(vals, x).v;
  const head = (fi / (vals.length - 1)) * (N - 1);
  const evIdx = events.map((e) => ({ ...e, n: Math.round((e.i / (vals.length - 1)) * (N - 1)) }));
  const cur = events.filter((e) => t >= e.at).pop();
  const size = kit.title(V ? 84 : 92);
  return (
    <>
      <FinScrim kit={kit} opacity={0.8 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: V ? z.y + 10 : z.y + (z.h - h - 150) / 2, width: w, height: h + 150, textShadow: FIN_SHADOW }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", whiteSpace: "nowrap", opacity: f2(cl((t - 0.2) / 0.4) * (1 - out)) }}>
          <span style={{ font: `${kit.zhWeight} ${kit.title(32)}px ${kit.sans}`, letterSpacing: ".12em", color: kit.ink }}>{title}</span>
          <span>
            <span style={{ font: `${kit.numWeight} ${size}px ${kit.num}`, color: kit.ink, fontVariantNumeric: "tabular-nums" }}>{fmt(penV, dec)}</span>
            {unit && <span style={{ font: `500 ${kit.item(26)}px ${kit.sans}`, color: kit.line, marginLeft: 6 }}>{unit}</span>}
          </span>
        </div>
        <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 120, overflow: "visible" }}>
          {Array.from({ length: N }, (_, i) => {
            const k = eBack(cl((head - i + 2.5) / 2.5));
            const fall = eCam(cl(out * 1.8 - (i / N) * 0.8));
            const target = h - Y(sample(i / (N - 1)));
            const ht = Math.max(5, 5 + target * k * (1 - fall));
            const here = 1 - cl(Math.abs(i - head) / 1.5);
            const ev = evIdx.some((e) => e.n === i && t >= e.at);
            const x = (i / (N - 1)) * (w - 5) + 2.5;
            return <line key={i} x1={x} x2={x} y1={h} y2={h - ht} style={{ stroke: ev ? kit.line : here > 0.1 ? kit.hi : kit.ink, strokeOpacity: ev ? 1 : mix(i <= head ? 0.62 : 0.2, 1, here), strokeWidth: ev ? 5 : here > 0.1 ? 5 : 3, filter: here > 0.5 ? `drop-shadow(0 0 7px ${kit.hi})` : undefined }} />;
          })}
        </svg>
        <div style={{ position: "absolute", top: h + 134, left: 0, right: 0, height: 44, whiteSpace: "nowrap", font: `${kit.zhWeight} ${kit.item(30)}px ${kit.sans}`, color: kit.line, opacity: f2((cur ? cl((t - cur.at) / 0.3) : 0) * (1 - out)), textAlign: z.align }}>{cur?.text}</div>
        {note && !cur && <div style={{ position: "absolute", top: h + 134, left: 0, font: `400 ${kit.item(24)}px ${kit.sans}`, color: "rgba(245,240,228,.8)", whiteSpace: "nowrap", opacity: f2(1 - out) }}>{note}</div>}
      </div>
    </>
  );
}

const LAYOUTS = ["pen", "card", "needles"] as const;

/** 小走势:人留在画面里,走势站在人的一侧,念到事件才标注 */
function FinSpark({ params, playToken }: EffectProps<FinSparkParams>) {
  const kit = useLinKit(params, playToken);
  const { t, D } = kit;
  const rows = finSeries(params.items);
  const vals = rows.map((r) => r.v);
  const start = 0.6;
  const wanted = Math.max(1, Number(params.drawSec) || 3.5);
  const draw = Number.isFinite(D) ? Math.min(wanted, Math.max(1, D - start - 1)) : wanted;
  const p = eCam(prog(t, start, draw));
  const pen = finPen(vals, p);
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = {
    kit, rows, vals, fi: pen.fi, p, penV: pen.v, dec: !rows[0].known ? -1 : vals.some((v) => v % 1) ? 1 : 0, events: finEvents(params.events, vals.length, start, draw), start, draw,
    title: String(params.title ?? ""), unit: finSeriesUnit(params.items, params.unit), note: String(params.note ?? ""), out: kit.out(0.6),
  };
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "pen" && <Pen {...ctx} />}
      {layout === "card" && <Card {...ctx} />}
      {layout === "needles" && <Needles {...ctx} />}
    </FinOverlay>
  );
}

export const finSparkDef: EffectDef<FinSparkParams> = {
  id: "fin-spark",
  hideControls: ["colorB"],
  addedAt: "2026-11-01",
  name: "FinSpark",
  description: "小走势 · 叠在人一侧不压脸:笔头带数(只有一条光线)、行情卡(大读数加累计涨跌)、刻度针(一排细针逐根长高)三种版式,念到事件才标注",
  tags: ["生长描画", "滚动计数"],
  fn: "trend",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { items: "1月,120|2月,135|3月,128|4月,160|5月,210|6月,240", title: "", unit: "", note: "", events: "", drawSec: 3.5, ...FIN_OVERLAY_DEFAULTS },
  demo: { title: "用户数", unit: "万" },
  controls: [
    { key: "items", label: "数据(标签,数值;行用 | 或换行隔开)", type: "textarea", rows: 5 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    { key: "events", label: "事件标注(一行一条:第几个点|文字)", type: "textarea", rows: 3 },
    { key: "drawSec", label: "画线时长", type: "range", min: 1, max: 12, step: 0.5, unit: "秒" },
    ...finOverlayControls([{ label: "笔头带数", value: "pen" }, { label: "行情卡", value: "card" }, { label: "刻度针", value: "needles" }]),
  ],
  Component: FinSpark,
};

import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_STYLE_DEFAULTS, FinBackdrop, FinHeading, FinPip,
  cl, eCam, eOut, f2, finEvents, finPen, finPipAt, finKeepEnds, finSeries, finSeriesUnit, finStyleControls, finTextW, mediaControl, mix, prog, useLinKit, finPipSpeed, type FinKit, finWipe,
} from "./kit";

export interface FinLineParams {
  /** 标签,数值。行用 | 或换行隔开 */
  items: string;
  title: string;
  unit: string;
  note: string;
  titleEn: string;
  /** 一行一条:第几个数据点|文字 */
  events: string;
  drawSec: number;
  backdrop: string;
  camSrc?: string;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx {
  kit: FinKit; rows: { label: string; v: number }[]; vals: number[]; p: number; penV: number; fi: number; start: number; draw: number;
  events: ReturnType<typeof finEvents>; unit: string; decimals: number; title: string; en: string; note: string;
}

const fmt = (v: number, d: number) => d < 0 ? "—" : v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const scale = (vals: number[], w: number, h: number, padK = 0.2) => {
  const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo || 1) * padK;
  return { X: (i: number) => (i / (vals.length - 1)) * w, Y: (v: number) => h - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * h };
};
const pathOf = (vals: number[], X: (i: number) => number, Y: (v: number) => number) => vals.map((v, i) => `${i ? "L" : "M"}${f2(X(i))} ${f2(Y(v))}`).join("");

/** 版式一 · 笔头特写:倾斜平面上,镜头贴着笔头走,再拉回全图 */
function Pen({ kit, rows, vals, p, penV, fi, start, draw, events, unit, decimals, title, en }: Ctx) {
  const { t, V, W } = kit;
  const cw = V ? 900 : 1220, ch = V ? 600 : 560;
  const { X, Y } = scale(vals, cw, ch);
  const penX = (fi / (vals.length - 1)) * cw, penY = Y(penV);
  const line = pathOf(vals, X, Y);
  const pull = eCam(prog(t, start, draw + 0.8));
  const k = mix(1.55, 1, pull);
  const dx = mix(cw / 2 - penX, 0, pull), dy = mix(ch / 2 - penY, 0, pull);
  const pulse = 1 + 0.25 * Math.sin(t * 5);
  const id = `fin-line-${kit.seed}`;
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: V ? 510 : 54, zIndex: 2 }}>
        <FinHeading t={t} at={0.5} out={0} zh={title} en={en} size={kit.title(V ? 56 : 54)} kit={kit} />
      </div>
      <div className="fin-plane" style={{
        left: V ? (W - cw) / 2 : 170, top: V ? 800 : 300,
        transform: `rotateY(${f2(V ? 0 : kit.r("pen-y", -9, -5) + kit.sway("pen", 1.5))}deg) rotateX(${f2(V ? 0 : kit.r("pen-x", 5, 9))}deg) translate(${f2(dx * (k - 1))}px,${f2(dy * (k - 1))}px) scale(${k.toFixed(3)})`,
        transformOrigin: `${cw / 2}px ${ch / 2}px`,
      }}>
        <svg width={cw} height={ch} style={{ position: "absolute", overflow: "visible" }}>
          <defs>
            <linearGradient id={`${id}-a`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={kit.hi} stopOpacity=".34" /><stop offset="1" stopColor={kit.hi} stopOpacity="0" /></linearGradient>
            <clipPath id={`${id}-c`}><rect x={-20} y={-200} width={penX + 20} height={ch + 400} /></clipPath>
          </defs>
          {[0, 1, 2, 3, 4].map((g) => <line key={g} x1={0} x2={cw * eOut(prog(t, 0.4 + g * 0.06, 0.9))} y1={(g / 4) * ch} y2={(g / 4) * ch} stroke={kit.ink} strokeOpacity={g === 4 ? 0.45 : 0.1} strokeWidth={g === 4 ? 2 : 1.5} />)}
          <g clipPath={`url(#${id}-c)`}>
            <path d={`${line}L${cw} ${ch}L0 ${ch}Z`} fill={`url(#${id}-a)`} />
            <path d={line} fill="none" stroke={kit.hi} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 10px ${kit.hi})` }} />
          </g>
          {events.map((e, n) => {
            const a = eOut(prog(t, e.at, 0.5));
            return a > 0 ? <g key={n} opacity={f2(a)}><line x1={X(e.i)} x2={X(e.i)} y1={Y(vals[e.i])} y2={Y(vals[e.i]) - 110 * a} stroke={kit.line} strokeWidth={2} /><circle cx={X(e.i)} cy={Y(vals[e.i])} r={7} fill={kit.line} /></g> : null;
          })}
          {p > 0 && p < 1 && <circle cx={penX} cy={penY} r={22 * pulse} fill={kit.hi} opacity=".22" />}
          {p > 0 && <circle cx={penX} cy={penY} r={9} fill="#fff" style={{ filter: `drop-shadow(0 0 8px ${kit.hi})` }} />}
        </svg>
        {events.map((e, n) => (
          <div key={n} className="fin-chart-text" data-fx-role="label" style={{ left: X(e.i), top: Y(vals[e.i]) - 152, opacity: f2(eOut(prog(t, e.at, 0.5))), transform: "translateX(-50%)", font: `600 ${kit.item(28)}px ${kit.sans}`, color: kit.line }}>{e.text}</div>
        ))}
        {rows.map((r, i) => r.label && <div key={i} className="fin-chart-text" style={{ left: X(i), top: ch + 14, transform: i === 0 ? "none" : i === rows.length - 1 ? "translateX(-100%)" : "translateX(-50%)", opacity: f2(0.75 * cl((t - 0.8) / 0.4)), font: `500 ${kit.item(22)}px ${kit.num}`, color: kit.ink }}>{r.label}</div>)}
        <div className="fin-chart-text" data-fx-role="label" style={penX > cw * 0.72
          ? { left: penX - 24, top: Math.min(penY + 26, ch - 96), opacity: f2(cl((t - start) / 0.3)), transform: "translateX(-100%)" }
          : { left: penX + 20, top: penY - 112, opacity: f2(cl((t - start) / 0.3)) }}>
          <span style={{ font: `${kit.numWeight} ${kit.title(74)}px ${kit.num}`, color: kit.ink, fontVariantNumeric: "tabular-nums" }}>{fmt(penV, decimals)}</span>
          <span style={{ font: `500 ${kit.item(26)}px ${kit.sans}`, color: kit.line, marginLeft: 8 }}>{unit}</span>
        </div>
      </div>
    </>
  );
}

/** 版式二 · 边栏读数:左边一栏只放一个跳动的大数和事件记录;右边一排竖针,金色扫描线横着走过 */
function Margin({ kit, rows, vals, p, penV, fi, events, unit, decimals, title, en }: Ctx) {
  const { t, V, W } = kit;
  const colX = V ? 70 : 110, colW = V ? 700 : 500;
  const cx = V ? 70 : 680, cy = V ? 1000 : 180, cw = V ? W - 140 : 830, ch = V ? 500 : 640;
  const { X, Y } = scale(vals, cw, ch, 0.12);
  const scan = (fi / (vals.length - 1)) * cw;
  const numPx = kit.title(V ? 150 : 132);
  const rule = eCam(prog(t, 0.35, 0.9));
  return (
    <>
      <div style={{ position: "absolute", left: colX, top: V ? 500 : 180, width: colW, zIndex: 2 }}>
        <FinHeading t={t} at={0.45} out={0} zh={title} en={en} size={kit.title(44)} kit={kit} align="left" />
        <div style={{ width: colW * rule, height: 2, background: kit.line, margin: "26px 0 18px" }} />
        <div data-fx-role="label" style={{ display: "flex", alignItems: "baseline", gap: 10, opacity: f2(cl((t - 0.7) / 0.4)) }}>
          <span style={{ font: `${kit.numWeight} ${numPx}px/1 ${kit.num}`, letterSpacing: "-.03em", color: kit.ink, fontVariantNumeric: "tabular-nums" }}>{fmt(penV, decimals)}</span>
          <span style={{ font: `500 ${kit.item(32)}px ${kit.sans}`, color: kit.line }}>{unit}</span>
        </div>
        {!V && <div style={{ marginTop: 30 }}>
          {events.map((e, n) => {
            const a = eOut(prog(t, e.at, 0.5));
            return (
              <div key={n} data-fx-role="label" style={{ display: "flex", gap: 16, alignItems: "baseline", opacity: f2(a), transform: `translateX(${f2((1 - a) * -24)}px)`, marginBottom: 14, whiteSpace: "nowrap" }}>
                <span style={{ font: `500 ${kit.item(22)}px ${kit.num}`, color: kit.line }}>{rows[e.i]?.label}</span>
                <span style={{ font: `${kit.zhWeight} ${kit.item(32)}px ${kit.sans}`, color: kit.ink }}>{e.text}</span>
              </div>
            );
          })}
        </div>}
      </div>
      <div className="fin-plane" style={{ left: cx, top: cy }}>
        <svg width={cw} height={ch} style={{ position: "absolute", overflow: "visible" }}>
          <line x1={0} x2={cw * rule} y1={ch} y2={ch} stroke={kit.ink} strokeOpacity=".4" strokeWidth={1.5} />
          {vals.map((v, i) => {
            const k = eCam(prog(fi, i - 0.4, 0.8));
            const here = 1 - cl(Math.abs(i - fi));
            const y = mix(ch, Y(v), k);
            return (
              <g key={i}>
                <line x1={X(i)} x2={X(i)} y1={ch} y2={y} stroke={here > 0.3 ? kit.hi : kit.ink} strokeOpacity={mix(0.42, 1, here)} strokeWidth={here > 0.3 ? 3 : 1.5} />
                {k > 0 && <circle cx={X(i)} cy={y} r={mix(5, 10, here)} fill={here > 0.3 ? kit.hi : kit.ink} style={here > 0.3 ? { filter: `drop-shadow(0 0 8px ${kit.hi})` } : undefined} />}
              </g>
            );
          })}
          {events.map((e, n) => eOut(prog(t, e.at, 0.5)) > 0 && <circle key={n} cx={X(e.i)} cy={Y(vals[e.i])} r={15} fill="none" stroke={kit.line} strokeWidth={2} opacity={f2(eOut(prog(t, e.at, 0.5)))} />)}
          {p < 1 && <line x1={scan} x2={scan} y1={-30} y2={ch} stroke={kit.line} strokeWidth={1.5} opacity={f2(cl(p * 20))} />}
        </svg>
        {V && events.map((e, n) => <div key={n} className="fin-chart-text" data-fx-role="label" style={{ left: Math.min(X(e.i), cw - 90), top: Y(vals[e.i]) - 64, transform: "translateX(-50%)", opacity: f2(eOut(prog(t, e.at, 0.5))), font: `600 ${kit.item(28)}px ${kit.sans}`, color: kit.line }}>{e.text}</div>)}
        {finKeepEnds(rows.map((r, i) => ({ ...r, i })), 8).map((r) => r.label && <div key={r.i} className="fin-chart-text" style={{ left: X(r.i), top: ch + 14, transform: "translateX(-50%)", opacity: f2(0.7 * cl((t - 0.8) / 0.4)), font: `500 ${kit.item(22)}px ${kit.num}`, color: kit.ink }}>{r.label}</div>)}
      </div>
    </>
  );
}

/** 版式三 · 行情终端:顶上一排读数格子逐格点亮,下面一块面板里是阶梯线,最高最低自动标出 */
function Terminal({ kit, rows, vals, p, fi, events, unit, decimals, title, en }: Ctx) {
  const { t, V, W } = kit;
  const left = V ? 60 : 110, width = V ? W - 120 : 1370;
  const top = V ? 620 : 170;
  const step = Math.max(1, Math.ceil(rows.length / (V ? 4 : 8)));
  const cells = finKeepEnds(rows.map((r, i) => ({ ...r, i })), V ? 4 : 8);
  const gridH = 130;
  const pw = width - 80, ph = V ? 470 : 430;
  const { X, Y } = scale(vals, pw, ph, 0.14);
  const stepPath = vals.map((v, i) => (i ? `L${f2(X(i))} ${f2(Y(vals[i - 1]))}L${f2(X(i))} ${f2(Y(v))}` : `M0 ${f2(Y(v))}`)).join("");
  const hiI = vals.indexOf(Math.max(...vals)), loI = vals.indexOf(Math.min(...vals));
  const penX = (fi / (vals.length - 1)) * pw;
  const id = `fin-term-${kit.seed}`;
  const tilt = V ? 0 : kit.r("term-y", 3, 6);
  const mark = (i: number, tag: string) => {
    const a = eOut(prog(fi, i, 0.5));
    return a > 0 && <div key={tag} className="fin-chart-text" data-fx-role="label" style={{ left: Math.max(40, Math.min(pw - 40, X(i))), top: Y(vals[i]) + (i === hiI ? -50 : 14), transform: "translateX(-50%)", opacity: f2(a), font: `500 ${kit.item(24)}px ${kit.num}`, color: kit.line }}>{tag} {fmt(vals[i], decimals)}</div>;
  };
  return (
    <>
      <div style={{ position: "absolute", left, top: V ? 500 : 62, zIndex: 2, display: "flex", alignItems: "baseline", gap: 24 }}>
        <FinHeading t={t} at={0.4} out={0} zh={title} size={kit.title(40)} kit={kit} align="left" />
        {en && <span style={{ font: `500 ${kit.item(18)}px ${kit.num}`, letterSpacing: ".26em", color: kit.line, textTransform: "uppercase", opacity: f2(cl((t - 0.6) / 0.4)) }}>{en}</span>}
      </div>
      <div className="fin-plane" style={{ left, top, transform: `rotateY(${f2(tilt + kit.sway("term", 0.8))}deg) rotateX(${f2(V ? 0 : 2)}deg)` }}>
        <div style={{ position: "absolute", left: 0, top: 0, width, height: gridH, display: "flex" }}>
          {cells.map((c) => {
            const a = cl((t - 0.5 - c.i * 0.04) / 0.3);
            const lit = 1 - cl(Math.abs(c.i - fi) / step);
            const seen = c.i <= fi + 0.5;
            return (
              <div key={c.i} data-fx-role="label" style={{ flex: 1, minWidth: 0, borderLeft: "1px solid rgba(245,240,228,.2)", padding: "8px 14px", opacity: f2(a * mix(seen ? 0.7 : 0.28, 1, lit)), background: lit > 0.5 ? `linear-gradient(180deg,${kit.a}cc,transparent)` : undefined, whiteSpace: "nowrap", overflow: "hidden" }}>
                <div style={{ font: `500 ${kit.item(20)}px ${kit.num}`, color: kit.line, letterSpacing: ".08em" }}>{c.label}</div>
                <div style={{ font: `${kit.numWeight} ${kit.item(38)}px ${kit.num}`, color: kit.ink, marginTop: 8, fontVariantNumeric: "tabular-nums" }}>{seen ? fmt(c.v, decimals) : "—"}</div>
              </div>
            );
          })}
        </div>
        <div style={{ ...kit.sheet(0), position: "absolute", left: 0, top: gridH + 18, width, height: ph + 70, boxSizing: "border-box", opacity: f2(cl((t - 0.45) / 0.4)) }}>
          <div className="fin-plane" style={{ left: 40, top: 36 }}>
            <svg width={pw} height={ph} style={{ position: "absolute", overflow: "visible" }}>
              <defs><clipPath id={id}><rect x={-10} y={-40} width={penX + 10} height={ph + 80} /></clipPath></defs>
              <line x1={0} x2={pw} y1={Y(vals[0])} y2={Y(vals[0])} stroke={kit.ink} strokeOpacity=".28" strokeDasharray="3 9" />
              <path d={stepPath} clipPath={`url(#${id})`} fill="none" stroke={kit.hi} strokeWidth={3.5} />
              {p > 0 && <circle cx={penX} cy={Y(vals[Math.floor(fi)])} r={7} fill="#fff" style={{ filter: `drop-shadow(0 0 8px ${kit.hi})` }} />}
              {events.map((e, n) => eOut(prog(t, e.at, 0.4)) > 0 && <rect key={n} x={X(e.i) - 7} y={Y(vals[e.i]) - 7} width={14} height={14} fill={kit.line} transform={`rotate(45 ${f2(X(e.i))} ${f2(Y(vals[e.i]))})`} />)}
            </svg>
            {mark(hiI, "▲")}
            {mark(loI, "▼")}
            {events.map((e, n) => <div key={n} className="fin-chart-text" data-fx-role="label" style={{ left: Math.max(finTextW(e.text, kit.item(26)) / 2, Math.min(pw - finTextW(e.text, kit.item(26)) / 2, X(e.i))), top: Y(vals[e.i]) + (e.i === hiI ? 22 : -54), transform: "translateX(-50%)", opacity: f2(eOut(prog(t, e.at, 0.4))), font: `600 ${kit.item(26)}px ${kit.sans}`, color: kit.ink }}>{e.text}</div>)}
          </div>
        </div>
        {unit && <div className="fin-chart-text" style={{ left: width - 70, top: gridH + 34, font: `500 ${kit.item(20)}px ${kit.sans}`, color: kit.line, opacity: f2(cl((t - 0.7) / 0.4)) }}>{unit}</div>}
      </div>
    </>
  );
}

const LAYOUTS = ["pen", "margin", "terminal"] as const;

/** 走势线:线从左画到右,念到事件才标注。三种版式的镜头和读数方式都不同;人缩成小头像 */
function FinLine({ params, playToken }: EffectProps<FinLineParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const { t, D, V } = kit;
  const rows = finSeries(params.items);
  const vals = rows.map((r) => r.v);
  const out = kit.out(0.6);
  const start = 0.9;
  const draw = Math.max(1, Number(params.drawSec) || 4);
  const p = eCam(prog(t, start, draw));
  const pen = finPen(vals, p);
  const events = finEvents(params.events, vals.length, start, draw);
  const ctx: Ctx = {
    kit, rows, vals, p, penV: pen.v, fi: pen.fi, start, draw, events, unit: finSeriesUnit(params.items, params.unit),
    decimals: !rows[0].known ? -1 : vals.some((v) => v % 1) ? 1 : 0, title: String(params.title ?? ""), en: String(params.titleEn ?? ""), note: String(params.note ?? ""),
  };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinBackdrop t={t} D={D} image={params.backdrop} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={{ ...kit.lens(cl((t - 0.3) / 0.4)), ...finWipe(out, "left") }}>
        {layout === "pen" && <Pen {...ctx} />}
        {layout === "margin" && <Margin {...ctx} />}
        {layout === "terminal" && <Terminal {...ctx} />}
      </div>
      {ctx.note && <div className="fin-note" style={{ top: V ? 1520 : 1014, font: `400 ${kit.item(24)}px ${kit.sans}`, letterSpacing: ".1em", opacity: f2(cl((t - start - draw) / 0.5) * (1 - out)) }}>{ctx.note}</div>}
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finLineDef: EffectDef<FinLineParams> = {
  id: "fin-line",
  hideControls: ["colorB"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinLine",
  description: "发光走势线 · 笔头特写、边栏读数、行情终端三种版式,线从左画到右,数字跟着走,念到事件才标注;人缩成小头像",
  tags: ["生长描画", "推近定格"],
  fn: "trend",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  pipAt: finPipAt("right"),
  defaults: {
    items: "1月,3200|2月,3650|3月,4300|4月,5100|5月,6200|6月,5400|7月,4100|8月,3300",
    title: "",
    unit: "",
    note: "",
    titleEn: "",
    events: "",
    drawSec: 4.5,
    backdrop: "",
    camSrc: "",
    ...FIN_STYLE_DEFAULTS,
    ...FIN_CONTENT_DEFAULTS,
    ...FIN_PIP_DEFAULTS,
  },
  demo: { title: "指数走势", unit: "点" },
  controls: [
    { key: "items", label: "数据(标签,数值;行用 | 或换行隔开)", type: "textarea", rows: 5 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "note", label: "底部一句话(可空)", type: "text" },
    { key: "titleEn", label: "英文小字(可空)", type: "text" },
    { key: "events", label: "事件标注(一行一条:第几个点|文字)", type: "textarea", rows: 3 },
    { key: "drawSec", label: "画线时长", type: "range", min: 1, max: 12, step: 0.5, unit: "秒" },
    mediaControl("backdrop", "背景照片(可空,会压暗虚化)"),
    CAM_CONTROL,
    ...finStyleControls([{ label: "笔头特写", value: "pen" }, { label: "边栏读数", value: "margin" }, { label: "行情终端", value: "terminal" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinLine,
};

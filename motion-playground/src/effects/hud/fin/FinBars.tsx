import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinOverlay, FinScrim, cl, eBack, eCam, eOut, f2, finDrag, finFit, finOverlayControls, finPos, finCount, finNumRows, finWhen, mix, prog, useLinKit, type FinKit,
} from "./kit";

export interface FinBarsParams {
  /** 名称,数值;行用 | 或换行隔开 */
  items: string;
  title: string;
  unit: string;
  note: string;
  times: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Row { name: string; v: number; raw: string; u: string }
interface Ctx { kit: FinKit; rows: Row[]; max: number; lead: number; when: number[]; pos: number; title: string; unit: string; note: string; out: number }

const show = (r: Row, k: number) => finCount(r.raw, k);
const Title = ({ kit, title, align, out }: { kit: FinKit; title: string; align: "left" | "right" | "center"; out: number }) =>
  title ? <div style={{ font: `${kit.zhWeight} ${kit.title(34)}px/56px ${kit.sans}`, letterSpacing: ".14em", color: kit.ink, whiteSpace: "nowrap", textAlign: align, textShadow: FIN_SHADOW, opacity: f2(cl((kit.t - 0.1) / 0.4) * (1 - out)) }}>{title}</div> : null;

/** 版式一 · 立柱:站在一条金色地平线上的方柱,有顶面和侧面,一根根长高;最大的亮主色,退场全部沉回地面 */
function Rise({ kit, rows, max, lead, when, pos, title, unit, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const n = rows.length;
  const gap = V ? 30 : 22;
  const depth = V ? 20 : 16;
  const colW = Math.min(V ? 120 : 92, (z.w - depth - gap * (n - 1)) / n);
  const fullW = n * colW + (n - 1) * gap + depth;
  const maxH = V ? 230 : Math.min(420, z.h - 250);
  const svgH = maxH + 76;
  const blockH = (title ? 56 : 0) + svgH + 62 + (note ? 44 : 0);
  const x0 = z.dir > 0 ? 0 : z.w - fullW;
  const ground = eCam(prog(t, 0.05, 0.6)) * (1 - eCam(cl(out * 2 - 1)));
  return (
    <>
      <FinScrim kit={kit} opacity={0.78 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag lin-3d" {...finDrag} style={{ left: z.x, top: V ? z.y : z.y + (z.h - blockH) / 2, width: z.w, height: blockH }}>
        <Title kit={kit} title={title} align={z.align} out={out} />
        <svg width={z.w} height={svgH} style={{ display: "block", overflow: "visible", transform: `rotateY(${f2(z.dir * (V ? 0 : kit.r("bars-y", 7, 12)))}deg) rotateZ(${f2(kit.sway("bars", 0.25))}deg)` }}>
          {rows.map((r, i) => {
            const sink = eCam(cl(out * 1.7 - (n - 1 - i) * 0.1));
            const k = eCam(prog(t, when[i], 0.8)) * (1 - sink);
            if (k <= 0.002) return null;
            const h = (r.v / max) * maxH * k;
            const x = x0 + i * (colW + gap), yTop = svgH - h;
            const lit = i === lead;
            const near = 1 - cl(Math.abs(i - pos));
            const fill = lit ? kit.hi : `rgba(245,240,228,${f2(mix(0.34, 0.6, near))})`;
            return (
              <g key={i}>
                <rect x={x} y={yTop} width={colW} height={h} style={{ fill }} />
                <polygon points={`${x},${yTop} ${x + depth},${yTop - depth * 0.62} ${x + colW + depth},${yTop - depth * 0.62} ${x + colW},${yTop}`} style={{ fill, filter: "brightness(1.25)" }} />
                <polygon points={`${x + colW},${yTop} ${x + colW + depth},${yTop - depth * 0.62} ${x + colW + depth},${svgH - depth * 0.62} ${x + colW},${svgH}`} style={{ fill, filter: "brightness(.5)" }} />
                {lit && <rect x={x} y={yTop} width={colW} height={h} style={{ fill: `${kit.hi}`, filter: `drop-shadow(0 0 ${f2(22 * k)}px ${kit.hi}88)`, opacity: 0.5 }} />}
                <text x={x + colW / 2 + depth / 2} y={yTop - depth - 12} textAnchor="middle" style={{ font: `${kit.numWeight} ${kit.item(lit ? 44 : 32)}px ${kit.num}`, fill: kit.ink, paintOrder: "stroke", stroke: "rgba(5,6,9,.5)", strokeWidth: 3, opacity: f2(cl((k - 0.1) * 3)) }}>{show(r, k / (1 - sink || 1))}</text>
              </g>
            );
          })}
          <line x1={z.dir > 0 ? 0 : z.w} x2={z.dir > 0 ? z.w * ground : z.w * (1 - ground)} y1={svgH} y2={svgH} style={{ stroke: kit.line, strokeWidth: 2 }} />
        </svg>
        <div style={{ position: "relative", height: 62, textShadow: FIN_SHADOW }}>
          {rows.map((r, i) => (
            <div key={i} style={{ position: "absolute", left: x0 + i * (colW + gap) - gap / 2, width: colW + gap, top: 12, textAlign: "center", whiteSpace: "nowrap", font: `${i === lead ? kit.zhWeight : 500} ${finFit(r.name, kit.item(V ? 30 : 24), colW + gap - 4)}px ${kit.sans}`, color: kit.ink, opacity: f2(cl((t - when[i]) / 0.35) * (i === lead ? 1 : 0.76) * (1 - out)) }}>{r.name}</div>
          ))}
        </div>
        {(note || unit) && <div style={{ font: `400 ${kit.item(24)}px/44px ${kit.sans}`, color: "rgba(245,240,228,.76)", textAlign: z.align, whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(cl((t - when[n - 1] - 0.4) / 0.4) * (1 - out)) }}>{[unit && `单位:${unit}`, note].filter(Boolean).join("  ·  ")}</div>}
      </div>
    </>
  );
}

/** 版式二 · 细线赛道:没有柱子,每行一根很细的线从外往人的方向跑,数字骑在线头上;跑完第一名变粗发光,其余退暗 */
function Runway({ kit, rows, max, lead, when, title, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const n = rows.length;
  const head = title ? 66 : 0;
  const rowH = Math.min(V ? 92 : 112, (z.h - head - (note ? 44 : 0)) / n);
  const blockH = head + n * rowH + (note ? 44 : 0);
  const R = z.dir < 0;
  const settle = eCam(prog(t, when[n - 1] + 0.7, 0.6));
  return (
    <>
      <FinScrim kit={kit} opacity={0.8 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: V ? z.y : z.y + (z.h - blockH) / 2, width: z.w, height: blockH, textShadow: FIN_SHADOW }}>
        <Title kit={kit} title={title} align={z.align} out={out} />
        {rows.map((r, i) => {
          const back = eCam(cl(out * 1.6 - i * 0.08));
          const k = eCam(prog(t, when[i], 0.95));
          const len = ((r.v / max) * (z.w - (V ? 170 : 130)) * k) * (1 - back);
          const lit = i === lead;
          const a = mix(1, lit ? 1 : 0.58, settle) * cl((t - when[i] + 0.1) / 0.3);
          const thick = lit ? mix(4, 12, settle) : 4;
          const side = R ? "right" : "left";
          return (
            <div key={i} data-fx-role="label" style={{ position: "absolute", left: 0, right: 0, top: head + i * rowH, height: rowH, opacity: f2(a * (1 - cl(back * 1.4))) }}>
              <div style={{ position: "absolute", [side]: 0, top: rowH * 0.1, whiteSpace: "nowrap", font: `${lit ? kit.zhWeight : 500} ${finFit(r.name, kit.item(V ? 36 : 30), z.w - 150)}px ${kit.sans}`, color: kit.ink, letterSpacing: ".04em" } as CSSProperties}>{r.name}</div>
              <div style={{ position: "absolute", [side]: 0, right: R ? 0 : undefined, left: R ? 0 : 0, bottom: rowH * 0.2 + 1, height: 1, background: "rgba(245,240,228,.2)" }} />
              <div style={{ position: "absolute", [side]: 0, bottom: rowH * 0.2 - thick / 2 + 1, height: thick, width: len, background: lit ? kit.hi : kit.ink, boxShadow: lit ? `0 0 ${f2(20 * settle)}px ${kit.hi}` : undefined } as CSSProperties} />
              <div style={{ position: "absolute", [side]: len + 12, bottom: rowH * 0.2 - 12, whiteSpace: "nowrap", font: `${kit.numWeight} ${kit.item(lit ? 46 : 36)}px ${kit.num}`, color: kit.ink, fontVariantNumeric: "tabular-nums" } as CSSProperties}>{show(r, k)}{r.u && <span style={{ fontSize: "48%", color: kit.line, marginLeft: 4 }}>{r.u}</span>}</div>
            </div>
          );
        })}
        {note && <div style={{ position: "absolute", top: head + n * rowH, left: 0, right: 0, textAlign: z.align, whiteSpace: "nowrap", font: `400 ${kit.item(24)}px/44px ${kit.sans}`, color: "rgba(245,240,228,.76)", opacity: f2(cl((t - when[n - 1] - 0.6) / 0.4) * (1 - out)) }}>{note}</div>}
      </div>
    </>
  );
}

/** 版式三 · 点阵:每行一排小点,一颗颗点亮到自己的份额,第一名是主色;退场从尾巴往回灭 */
function Dots({ kit, rows, max, lead, when, title, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const n = rows.length;
  const cols = V ? 26 : 16;
  const pitch = z.w / cols;
  const dot = pitch * 0.64;
  const square = kit.theme.panelShape === "sharp" || kit.theme.panelShape === "cut";
  const labelH = V ? 58 : 56;
  const head = title ? 66 : 0;
  const rowH = labelH + pitch + 18;
  const blockH = head + n * rowH + (note ? 44 : 0);
  return (
    <>
      <FinScrim kit={kit} opacity={0.82 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: V ? z.y : z.y + (z.h - blockH) / 2, width: z.w, height: blockH, textShadow: FIN_SHADOW }}>
        <Title kit={kit} title={title} align={z.align} out={out} />
        {rows.map((r, i) => {
          const lit = i === lead;
          const on = Math.round((r.v / max) * cols);
          const k = eOut(prog(t, when[i], 0.9));
          const color = lit ? kit.hi : kit.ink;
          return (
            <div key={i} data-fx-role="label" style={{ position: "absolute", left: 0, right: 0, top: head + i * rowH, height: rowH, opacity: f2(cl((t - when[i] + 0.3) / 0.3)) }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", whiteSpace: "nowrap", height: labelH, flexDirection: z.dir < 0 ? "row-reverse" : "row", opacity: f2(1 - out) }}>
                <span style={{ font: `${lit ? kit.zhWeight : 500} ${finFit(r.name, kit.item(V ? 34 : 30), z.w - 170)}px ${kit.sans}`, color: kit.ink }}>{r.name}</span>
                <span style={{ font: `${kit.numWeight} ${kit.item(lit ? 48 : 38)}px ${kit.num}`, color: kit.ink, fontVariantNumeric: "tabular-nums" }}>{show(r, k)}{r.u && <span style={{ fontSize: "48%", color: kit.line, marginLeft: 4 }}>{r.u}</span>}</span>
              </div>
              {Array.from({ length: cols }, (_, c) => {
                const j = z.dir > 0 ? c : cols - 1 - c;
                const shown = j < on ? cl((t - when[i] - j * 0.035) / 0.14) * (1 - cl(out * 2.4 - (on - j) * 0.04)) : 0;
                return <div key={c} style={{ position: "absolute", left: c * pitch + (pitch - dot) / 2, top: labelH, width: dot, height: dot, borderRadius: square ? 1 : "50%", background: shown > 0 ? color : "rgba(245,240,228,.16)", opacity: f2(shown > 0 ? mix(0.3, 1, shown) : 1 - out), boxShadow: lit && shown > 0.9 ? `0 0 8px ${kit.hi}99` : undefined, transform: `scale(${f2(shown > 0 ? mix(0.6, 1, eBack(shown)) : 0.8)})` }} />;
              })}
            </div>
          );
        })}
        {note && <div style={{ position: "absolute", top: head + n * rowH, left: 0, right: 0, textAlign: z.align, whiteSpace: "nowrap", font: `400 ${kit.item(24)}px/44px ${kit.sans}`, color: "rgba(245,240,228,.76)", opacity: f2(cl((t - when[n - 1] - 0.6) / 0.4) * (1 - out)) }}>{note}</div>}
      </div>
    </>
  );
}

const LAYOUTS = ["rise", "runway", "dots"] as const;

/** 排名比大小:人留在画面里,数据站在人的一侧 */
function FinBars({ params, playToken }: EffectProps<FinBarsParams>) {
  const kit = useLinKit(params, playToken);
  const unit = String(params.unit ?? "");
  const all = finNumRows(params.items);
  // 能比的不足两行就不画长度、不亮第一:写了什么就显示什么
  const canCompare = all.length < 2 || all.filter((r) => r.v != null).length >= 2;
  const parsed: Row[] = all.map((r) => ({ name: r.label, v: canCompare ? Math.max(0, r.v ?? 0) : 0, raw: r.raw, u: r.raw && !r.num?.unit && !r.num?.percent ? unit : "" }));
  // 放不下时留最大的 6 个(第一名不能被挤掉),其余合成一行
  const keep = new Set(parsed.map((_, i) => i).sort((a, b) => parsed[b].v - parsed[a].v).slice(0, parsed.length > 7 ? 6 : 7));
  const fitted = parsed.length > 7 ? [...parsed.filter((_, i) => keep.has(i)), { name: `还有 ${parsed.length - 6} 条`, v: 0, raw: "", u: "" }] : parsed;
  const rows = fitted.length ? fitted : [{ name: "", v: 0, raw: "", u: "" }];
  const max = Math.max(...rows.map((r) => r.v), 0) || 1;
  const tops = rows.filter((r) => r.v === max);
  const when = finWhen(params.times, rows.length, kit.D, 0.35, 0.75);
  const ctx: Ctx = { kit, rows, max, lead: tops.length === 1 ? rows.indexOf(tops[0]) : -1, when, pos: finPos(when, kit.t), title: String(params.title ?? ""), unit, note: String(params.note ?? ""), out: kit.out(0.65) };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "rise" && <Rise {...ctx} />}
      {layout === "runway" && <Runway {...ctx} />}
      {layout === "dots" && <Dots {...ctx} />}
    </FinOverlay>
  );
}

export const finBarsDef: EffectDef<FinBarsParams> = {
  id: "fin-bars",
  addedAt: "2026-11-01",
  name: "FinBars",
  description: "排名比大小 · 叠在人一侧不压脸:立柱(有厚度,一根根长高)、细线赛道(数字骑线头跑)、点阵(小点逐颗点亮)三种版式,最大的亮",
  tags: ["生长描画", "滚动计数"],
  fn: "rank",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { items: "云业务,86|广告,64|硬件,41|其他,18", title: "", unit: "", note: "", times: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { title: "收入排名", unit: "亿" },
  controls: [
    { key: "items", label: "排名(名称,数值;行用 | 或换行隔开)", type: "textarea", rows: 5 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    { key: "times", label: "每项念到的秒数(可空,逗号隔开)", type: "text" },
    ...finOverlayControls([{ label: "立柱", value: "rise" }, { label: "细线赛道", value: "runway" }, { label: "点阵", value: "dots" }]),
  ],
  Component: FinBars,
};

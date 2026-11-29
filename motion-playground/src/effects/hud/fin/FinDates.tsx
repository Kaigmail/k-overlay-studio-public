import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinOverlay, FinScrim, cl, eCam, eOut, f2, finDrag, finFit, finFitLines, finOverlayControls, finPos, finRows, finWhen, mix, prog, useLinKit, type FinKit, finCap,
} from "./kit";

export interface FinDatesParams {
  /** 时间,事件,说明 */
  items: string;
  title: string;
  note: string;
  times: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Row { date: string; event: string; desc: string }
interface Ctx { kit: FinKit; rows: Row[]; when: number[]; pos: number; title: string; note: string; out: number }

const Small = ({ kit, text, top, a, align, color = "rgba(245,240,228,.8)" }: { kit: FinKit; text: string; top: number; a: number; align: CSSProperties["textAlign"]; color?: string }) =>
  text ? <div style={{ position: "absolute", left: 0, right: 0, top, textAlign: align, whiteSpace: "nowrap", font: `400 ${kit.item(24)}px ${kit.sans}`, color, opacity: f2(a) }}>{text}</div> : null;

/** 版式一 · 日期牌竖排:焦点线不动,牌子一格格往上走;过去的变灰上移,没到的淡淡等在下面 */
function Column({ kit, rows, when, pos, title, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const pitch = kit.item(V ? 118 : 138);
  const focus = V ? 150 : z.h * 0.44;
  const n = rows.length;
  const drift = eCam(cl(out * 1.1)) * pitch * 1.2;
  const chipW = V ? 230 : 190;
  const R = z.dir < 0;
  return (
    <>
      <FinScrim kit={kit} opacity={0.8 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: z.y, width: z.w, height: z.h, overflow: "hidden", textShadow: FIN_SHADOW, maskImage: "linear-gradient(to bottom,transparent,#000 12%,#000 86%,transparent)", WebkitMaskImage: "linear-gradient(to bottom,transparent,#000 12%,#000 86%,transparent)" }}>
        {title && !V && <div style={{ position: "absolute", top: 54, left: 0, right: 0, textAlign: z.align, font: `500 ${kit.title(26)}px ${kit.sans}`, letterSpacing: ".22em", color: kit.line, whiteSpace: "nowrap", opacity: f2(cl((t - 0.1) / 0.4) * cl(1 - pos) * (1 - out)) }}>{title}</div>}
        {rows.map((r, i) => {
          const d = i - pos;
          const lit = 1 - cl(Math.abs(d));
          const y = focus + d * pitch - (d < 0 ? (-d > 1 ? 0 : 0) : 0) - drift;
          const a = cl((t - 0.1 - i * 0.08) / 0.4);
          const base = d < 0 ? 0.3 : mix(0.52, 0.2, cl(d / 3));
          const scale = mix(0.82, 1, lit);
          return (
            <div key={i} data-fx-role="label" style={{ position: "absolute", left: 0, right: 0, top: y, height: pitch, display: "flex", flexDirection: V ? "row" : "column", alignItems: V ? "flex-start" : R ? "flex-end" : "flex-start", gap: V ? 24 : 6, opacity: f2(a * mix(base, 1, lit) * (1 - out)), transform: `scale(${f2(scale)}) translateX(${f2((1 - a) * -z.dir * 40)}px)`, transformOrigin: R ? "100% 0" : "0 0", filter: d < -0.3 ? "saturate(0)" : undefined }}>
              <div style={{ ...(lit > 0.5 ? kit.panel(1) : kit.sheet(0)), boxShadow: "none", flexShrink: 0, padding: V ? "8px 18px" : "3px 14px", minWidth: V ? chipW - 36 : undefined, textAlign: "center", whiteSpace: "nowrap", font: `${kit.numWeight > 400 ? kit.numWeight : 500} ${finFit(r.date, kit.title(V ? 44 : 34), chipW - 30)}px/1.25 ${kit.num}`, color: kit.ink, letterSpacing: ".04em" }}>{r.date}</div>
              <div style={{ whiteSpace: "nowrap", textAlign: z.align }}>
                <div style={{ font: `${kit.zhWeight} ${finFit(r.event, kit.item(V ? 46 : 46), z.w - (V ? chipW + 30 : 10), 0.02)}px/1.3 ${kit.sans}`, letterSpacing: ".02em", color: kit.ink }}>{r.event}</div>
                {r.desc && <div style={{ font: `400 ${finFit(r.desc, kit.item(V ? 26 : 24), z.w - (V ? chipW + 30 : 10))}px/1.4 ${kit.sans}`, color: "rgba(245,240,228,.8)", opacity: f2(lit) }}>{r.desc}</div>}
              </div>
            </div>
          );
        })}
      </div>
      {note && <div className="fin-drag" {...finDrag} style={{ left: z.x, width: z.w, top: V ? z.y + z.h + 6 : z.y + z.h - 30, textAlign: z.align, whiteSpace: "nowrap", font: `400 ${kit.item(24)}px ${kit.sans}`, color: "rgba(245,240,228,.8)", textShadow: FIN_SHADOW, opacity: f2(cl((t - when[n - 1] - 0.5) / 0.4) * (1 - out)) }}>{note}</div>}
    </>
  );
}

/** 版式二 · 撕日历:一本带金色装订线的日历,翻到下一件事时整页从上沿往后掀走;事件写在日历旁边 */
function Tear({ kit, rows, pos, title, note, when, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const n = rows.length;
  const size = V ? 330 : Math.min(z.w - 60, 340);
  const hBox = size * 0.96;
  const x = V ? 0 : z.dir > 0 ? 0 : z.w - size;
  const i0 = Math.min(n - 1, Math.floor(pos));
  const frac = pos - i0;
  const inK = eOut(prog(t, 0.05, 0.75));
  const tilt = kit.r("cal", 2, 4.5) * -z.dir;
  const leave = eCam(cl(out * 1.3));
  const page = (i: number, extra: CSSProperties) => (
    <div key={i} data-fx-role="label" style={{ ...kit.sheet(1), background: `linear-gradient(170deg,${kit.a},${kit.b} 50%,#0c0d12)`, position: "absolute", inset: 0, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", transformOrigin: "50% 0", backfaceVisibility: "hidden", ...extra }}>
      <div style={{ font: `${kit.numWeight} ${finFit(rows[i].date, kit.title(V ? 118 : 110), size - 44)}px ${kit.num}`, color: kit.ink, whiteSpace: "nowrap", letterSpacing: ".01em" }}>{rows[i].date}</div>
      <div style={{ position: "absolute", left: 18, right: 18, top: 42, height: 1, background: "rgba(245,240,228,.3)" }} />
    </div>
  );
  const r = rows[Math.round(pos)];
  const change = Math.abs(pos - Math.round(pos)) * 2;
  const txtW = V ? z.w - size - 36 : z.w;
  const txtX = V ? size + 36 : 0;
  const { px, lines } = finFitLines(r.event, kit.item(V ? 50 : 44), txtW, 0.02, 2);
  const blockH = hBox + (V ? 0 : 200);
  const top = V ? z.y + 20 : z.y + (z.h - blockH) / 2;
  return (
    <>
      <FinScrim kit={kit} opacity={0.78 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top, width: z.w, height: blockH, textShadow: FIN_SHADOW }}>
        <div className="lin-3d" style={{ position: "absolute", left: x, top: 0, width: size, height: hBox, transform: `translateY(${f2((1 - inK) * 70)}px) rotate(${f2(tilt)}deg)`, opacity: f2(cl(t / 0.3) * (1 - leave)) }}>
          {n - i0 > 2 && <div style={{ ...kit.sheet(0), position: "absolute", inset: 0, transform: "translate(10px,12px)" }} />}
          {n - i0 > 1 && <div style={{ ...kit.sheet(0), position: "absolute", inset: 0, transform: "translate(5px,6px)" }} />}
          {i0 + 1 < n && page(i0 + 1, {})}
          {page(i0, { transform: `rotateX(${f2(-frac * 86)}deg)`, opacity: f2(1 - cl((frac - 0.6) / 0.36)) })}
          {[0.28, 0.72].map((u) => <div key={u} style={{ position: "absolute", left: `${u * 100}%`, top: -9, width: 6, height: 26, marginLeft: -3, borderRadius: 3, background: kit.line, boxShadow: `0 0 8px ${kit.line}88` }} />)}
        </div>
        <div style={{ position: "absolute", left: txtX, top: V ? 26 : hBox + 30, width: txtW, textAlign: V ? "left" : z.align, whiteSpace: "nowrap", opacity: f2((1 - change) * cl((t - 0.3) / 0.4) * (1 - out)), transform: `translateY(${f2(change * 14)}px)` }}>
          {lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${px}px/1.34 ${kit.sans}`, color: kit.ink, letterSpacing: ".02em" }}>{l}</div>)}
          {r.desc && <div style={{ font: `400 ${finFit(r.desc, kit.item(26), txtW)}px/1.6 ${kit.sans}`, color: "rgba(245,240,228,.82)" }}>{r.desc}</div>}
          {title && <div style={{ font: `500 ${kit.title(22)}px/2.2 ${kit.sans}`, letterSpacing: ".24em", color: kit.line }}>{title}</div>}
        </div>
        <Small kit={kit} text={note} top={V ? hBox + 22 : blockH + 8} a={cl((t - when[n - 1] - 0.5) / 0.4) * (1 - out)} align={V ? "left" : z.align} />
      </div>
    </>
  );
}

/** 版式三 · 卷尺:一把密刻度尺贴着画面边走,红针不动,尺子带着日期滑过;当前日期放大,事件写在针旁边 */
function Ruler({ kit, rows, when, pos, title, note, out, }: Ctx) {
  const { t, V, W, zone: z } = kit;
  const n = rows.length;
  const gap = V ? 360 : 300;
  const span = V ? W : z.h;
  const mid = V ? W / 2 : z.y + z.h / 2;
  const stepN = 10;
  const step = gap / stepN;
  const R = z.dir < 0;
  const edge = V ? z.y + 96 : R ? W - 56 : 56;
  const off = pos * gap + eCam(cl(out * 1.2)) * gap * 0.5;
  const ticks = [];
  const iMin = Math.floor((off - span / 2) / step), iMax = Math.ceil((off + span / 2) / step);
  for (let i = iMin; i <= iMax; i++) {
    const p = mid + i * step - off;
    const major = i % stepN === 0;
    const onEvent = major && i / stepN >= 0 && i / stepN < n;
    const fade = cl(1.1 - Math.abs(p - mid) / (span / 2));
    const len = onEvent ? 46 : major ? 30 : 16;
    ticks.push(V
      ? <line key={i} x1={p} x2={p} y1={0} y2={len} style={{ stroke: onEvent ? kit.line : kit.ink, strokeWidth: major ? 2.5 : 1.5, strokeOpacity: fade * (onEvent ? 1 : 0.8) }} />
      : <line key={i} y1={p} y2={p} x1={0} x2={(R ? -1 : 1) * len} style={{ stroke: onEvent ? kit.line : kit.ink, strokeWidth: major ? 3 : 2, strokeOpacity: fade * (onEvent ? 1 : 0.8), filter: "drop-shadow(0 1px 2px rgba(0,0,0,.7))" }} />);
  }
  const a = cl(t / 0.45) * (1 - out);
  const r = rows[Math.round(pos)];
  const change = Math.abs(pos - Math.round(pos)) * 2;
  const tw = V ? W - 128 : z.w - 170;
  const { px, lines } = finFitLines(r.event, kit.item(V ? 54 : 46), tw, 0.02, 2);
  return (
    <>
      <FinScrim kit={kit} opacity={0.8 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: 0, top: 0, width: W, height: kit.H, textShadow: FIN_SHADOW }}>
        <svg width={1} height={1} style={{ position: "absolute", left: V ? 0 : edge, top: V ? edge : 0, overflow: "visible", opacity: f2(a) }}>{ticks}</svg>
        {rows.map((row, i) => {
          const p = mid + i * gap - off;
          if (Math.abs(p - mid) > span / 2 - 10) return null;
          const lit = 1 - cl(Math.abs(i - pos));
          const fs = kit.title(mix(V ? 32 : 28, V ? 50 : 44, lit));
          const st: CSSProperties = V
            ? { left: p, top: edge - 12, transform: "translate(-50%,-100%)" }
            : R ? { right: W - edge + 58, top: p, transform: "translateY(-50%)" } : { left: edge + 58, top: p, transform: "translateY(-50%)" };
          return <div key={i} style={{ position: "absolute", ...st, whiteSpace: "nowrap", font: `${lit > 0.5 ? kit.zhWeight : 400} ${fs}px ${kit.num}`, color: lit > 0.5 ? kit.ink : "rgba(245,240,228,.72)", opacity: f2(a * mix(0.7, 1, lit)) }}>{row.date}</div>;
        })}
        {V
          ? <div style={{ position: "absolute", left: mid - 1.5, top: edge - 4, width: 3, height: 72, background: kit.hi, boxShadow: `0 0 12px ${kit.hi}`, opacity: f2(a) }} />
          : <div style={{ position: "absolute", top: mid - 1.5, height: 3, width: 150, [R ? "right" : "left"]: R ? kit.W - edge : edge, background: `linear-gradient(${R ? 270 : 90}deg,${kit.hi},transparent)`, boxShadow: `0 0 12px ${kit.hi}88`, opacity: f2(a) } as CSSProperties} />}
        <div style={{ position: "absolute", ...(V ? { left: 64, width: tw, top: edge + 90, textAlign: "center" } : { [R ? "right" : "left"]: R ? kit.W - edge + 58 : edge + 58, width: tw, top: mid + 54, textAlign: z.align }), whiteSpace: "nowrap", opacity: f2((1 - change) * a), transform: `translateY(${f2(change * 12)}px)` } as CSSProperties}>
          {lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${px}px/1.32 ${kit.sans}`, color: kit.ink, letterSpacing: ".02em" }}>{l}</div>)}
          {r.desc && <div style={{ font: `400 ${finFit(r.desc, kit.item(26), tw)}px/1.6 ${kit.sans}`, color: "rgba(245,240,228,.84)" }}>{r.desc}</div>}
          {note && <div style={{ font: `400 ${kit.item(24)}px/1.8 ${kit.sans}`, color: kit.line, opacity: f2(cl((t - when[n - 1] - 0.5) / 0.4)) }}>{note}</div>}
        </div>
        {title && <div style={{ position: "absolute", ...(V ? { left: 0, width: W, top: edge - 84, textAlign: "center" as const, display: "none" } : { [R ? "right" : "left"]: R ? kit.W - edge + 58 : edge + 58, top: z.y }), font: `500 ${kit.title(26)}px ${kit.sans}`, letterSpacing: ".22em", color: kit.line, whiteSpace: "nowrap", opacity: f2(a) } as CSSProperties}>{title}</div>}
      </div>
    </>
  );
}

const LAYOUTS = ["column", "tear", "ruler"] as const;

/** 时间线:人留在画面里,日期站在人的一侧,当前的亮,过去的变灰 */
function FinDates({ params, playToken }: EffectProps<FinDatesParams>) {
  const kit = useLinKit(params, playToken);
  const parsed: Row[] = finRows(params.items).map((r) => ({ date: r.parts[0] ?? "", event: r.parts[1] ?? "", desc: r.parts.slice(2).join(",") })).filter((r) => r.date || r.event);
  const capped = finCap(parsed, 8, (event) => ({ date: "", event, desc: "" }));
  const rows = capped.length ? capped : [{ date: "", event: "", desc: "" }];
  const when = finWhen(params.times, rows.length, kit.D, 0.3, 1.5);
  const ctx: Ctx = { kit, rows, when, pos: finPos(when, kit.t, 0.7), title: String(params.title ?? ""), note: String(params.note ?? ""), out: kit.out(0.6) };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "column" && <Column {...ctx} />}
      {layout === "tear" && <Tear {...ctx} />}
      {layout === "ruler" && <Ruler {...ctx} />}
    </FinOverlay>
  );
}

export const finDatesDef: EffectDef<FinDatesParams> = {
  id: "fin-dates",
  addedAt: "2026-11-01",
  name: "FinDates",
  description: "时间线 · 叠在人一侧不压脸:日期牌竖排(牌子上移,过去变灰)、撕日历(整页往后掀)、卷尺(刻度滑过不动的针)三种版式",
  tags: ["逐条落位", "翻转轮换"],
  fn: "timeline",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { items: "2019,公司成立,三个人一间房|2021,拿到首轮融资,估值翻十倍|2023,用户破千万,开始盈利|2025,海外市场上线", title: "", note: "", times: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { title: "四个节点" },
  controls: [
    { key: "items", label: "时间线(时间,事件,说明;行用 | 或换行隔开)", type: "textarea", rows: 5 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    { key: "times", label: "每项念到的秒数(可空,逗号隔开)", type: "text" },
    ...finOverlayControls([{ label: "日期牌竖排", value: "column" }, { label: "撕日历", value: "tear" }, { label: "卷尺", value: "ruler" }]),
  ],
  Component: FinDates,
};

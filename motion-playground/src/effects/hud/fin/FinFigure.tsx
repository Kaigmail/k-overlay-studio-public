import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinOverlay, FinScrim, cl, eBack, eCam, eOut, f2, finDrag, finCount, finFit, finOverlayControls, finTextW, prog, useLinKit, type FinKit,
} from "./kit";

export interface FinFigureParams {
  value: string;
  unit: string;
  label: string;
  note: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; value: string; unit: string; label: string; note: string; out: number }

/** 版式一 · 巨碑:数字一位位从遮罩里顶上来,整块朝人微微侧转、缓缓推近;退场沉回遮罩 */
function Monolith({ kit, value, unit, label, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const chars = Array.from(value);
  const unitPx = kit.item(V ? 64 : 50);
  const room = z.w - finTextW(unit, unitPx) - 16;
  const size = finFit(value, kit.title(V ? 280 : 230), room);
  const rule = eCam(prog(t, 0.15, 0.7)) * (1 - out);
  const push = 1 + 0.05 * cl(t / 7);
  const top = z.y + (z.h - size * 1.6) / 2;
  return (
    <>
      <FinScrim kit={kit} opacity={cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag lin-3d" {...finDrag} style={{ left: z.x, top: V ? z.y + 20 : top, width: z.w, textAlign: z.align, textShadow: FIN_SHADOW }}>
        <div style={{ transform: `rotateY(${f2((V ? 3 : z.dir * 12) + kit.sway("mono", 1.2))}deg) scale(${push.toFixed(3)})`, transformOrigin: `${z.align} 50%` }}>
          {label && <div style={{ font: `${kit.zhWeight} ${kit.item(36)}px ${kit.sans}`, letterSpacing: ".18em", color: kit.ink, opacity: f2(cl((t - 0.25) / 0.4) * (1 - out)), whiteSpace: "nowrap" }}>{label}</div>}
          <div style={{ width: `${f2(rule * 100)}%`, height: 2, background: kit.line, margin: `14px ${z.dir < 0 ? "0 4px auto" : "auto 4px 0"}` }} />
          <div style={{ whiteSpace: "nowrap", lineHeight: 1.04 }}>
            {chars.map((c, i) => {
              const k = eBack(prog(t, 0.3 + i * 0.07, 0.65));
              const sink = eCam(cl(out * 1.5 - i * 0.08));
              return (
                <span key={i} className="fin-mask" style={{ height: size * 1.04 }}>
                  <span style={{ font: `${kit.numWeight} ${size}px/1.04 ${kit.num}`, letterSpacing: "-.03em", color: kit.ink, transform: `translateY(${f2((1 - k + sink) * 105)}%)` }}>{c}</span>
                </span>
              );
            })}
            {unit && <span style={{ font: `500 ${unitPx}px ${kit.sans}`, color: kit.line, marginLeft: 10, opacity: f2(cl((t - 0.9) / 0.35) * (1 - out)) }}>{unit}</span>}
          </div>
          {note && <div style={{ font: `400 ${kit.item(26)}px ${kit.sans}`, letterSpacing: ".08em", color: "rgba(245,240,228,.78)", marginTop: 12, whiteSpace: "nowrap", opacity: f2(cl((t - 1.5) / 0.5) * (1 - out)) }}>{note}</div>}
        </div>
      </div>
    </>
  );
}

/** 版式二 · 金线读数:一根金线贴着人立起来,字从线背后抽出,数字从 0 数到位;退场字缩回线后,线收起 */
function Rule({ kit, value, unit, label, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const shown = finCount(value, eCam(prog(t, 0.55, 1.4)));
  const size = finFit(value, kit.title(V ? 190 : 150), z.w - 40);
  const grow = eCam(prog(t, 0.1, 0.7)) * (1 - eCam(cl(out * 2 - 1)));
  const slide = eOut(prog(t, 0.45, 0.8)) * (1 - eCam(cl(out * 2)));
  const hBox = V ? 410 : 440;
  const inner: CSSProperties = V
    ? { position: "absolute", left: 28, right: 0, top: 0, height: hBox, transform: `translateX(${f2((slide - 1) * 100)}%)` }
    : { position: "absolute", top: 0, height: hBox, width: z.w - 28, [z.dir > 0 ? "right" : "left"]: 28, textAlign: z.dir > 0 ? "right" : "left", transform: `translateX(${f2((1 - slide) * z.dir * 100)}%)` };
  return (
    <>
      <FinScrim kit={kit} opacity={0.75 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: V ? z.y + 20 : z.y + (z.h - hBox) / 2, width: z.w, height: hBox, overflow: "hidden", textShadow: FIN_SHADOW }}>
        <div style={inner}>
          {label && <div style={{ font: `500 ${kit.item(22)}px ${kit.num}`, letterSpacing: ".3em", color: kit.line, marginTop: 20, whiteSpace: "nowrap" }}>{label}</div>}
          <div style={{ font: `${kit.numWeight} ${size}px/1.08 ${kit.num}`, color: kit.ink, marginTop: 14, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{shown}</div>
          {unit && <div style={{ font: `${kit.zhWeight} ${kit.item(46)}px ${kit.sans}`, letterSpacing: ".12em", color: kit.ink, marginTop: 8, whiteSpace: "nowrap" }}>{unit}</div>}
          {note && <div style={{ font: `400 ${kit.item(24)}px ${kit.sans}`, color: "rgba(245,240,228,.76)", marginTop: 20, whiteSpace: "nowrap", opacity: f2(cl((t - 1.9) / 0.5)) }}>{note}</div>}
        </div>
        <div style={{ position: "absolute", top: 0, width: 3, height: `${f2(grow * 100)}%`, background: kit.line, boxShadow: `0 0 14px ${kit.line}88`, [V || z.dir < 0 ? "left" : "right"]: 0 }} />
      </div>
    </>
  );
}

/** 版式三 · 计数器:窄面板,每位像机械表盘转几圈再咬合,底下一条刻度尺横滑;退场整块向后翻倒 */
function Tape({ kit, value, unit, label, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const chars = Array.from(value);
  const w = z.w;
  const size = finFit(value, kit.title(V ? 150 : 120), w - 90 - finTextW(unit, kit.item(36)));
  const h = Math.round(size * 1.12);
  const inK = eBack(prog(t, 0.1, 0.65));
  const tick = eCam(prog(t, 0.4, 1.9));
  const panelH = h + (label ? 62 : 26) + 74 + (note ? 46 : 0);
  return (
    <div className="fin-drag lin-3d" {...finDrag} style={{ left: z.x, top: V ? z.y + 40 : z.y + (z.h - panelH) / 2, width: w, height: panelH }}>
      <div style={{ ...kit.sheet(1), position: "absolute", inset: 0, boxSizing: "border-box", overflow: "hidden", transformOrigin: "50% 100%", opacity: f2(cl(t / 0.2) * (1 - out)), transform: `rotateX(${f2((1 - inK) * -55 + out * 80 + kit.sway("tape", 0.8) + (V ? 0 : 4))}deg) rotateY(${f2(V ? 0 : z.dir * 7)}deg)` }}>
        {label && <div style={{ position: "absolute", left: 28, top: 20, font: `${kit.zhWeight} ${kit.item(28)}px ${kit.sans}`, letterSpacing: ".12em", color: kit.line, whiteSpace: "nowrap" }}>{label}</div>}
        <div style={{ position: "absolute", left: 28, top: label ? 62 : 22, display: "flex", alignItems: "flex-end", height: h }}>
          {chars.map((c, i) => {
            const isNum = /\d/.test(c);
            const p = eCam(prog(t, 0.35 + i * 0.13, 1.1 + i * 0.1));
            const y = isNum ? (Number(c) + 20) * p : 0;
            return (
              <div key={i} style={{ height: h, overflow: "hidden", font: `${kit.numWeight} ${size}px/${h}px ${kit.num}`, color: kit.ink, textAlign: "center", width: isNum ? size * 0.62 : "auto", fontVariantNumeric: "tabular-nums", maskImage: "linear-gradient(transparent,#000 14%,#000 86%,transparent)", WebkitMaskImage: "linear-gradient(transparent,#000 14%,#000 86%,transparent)" }}>
                {isNum
                  ? <div style={{ transform: `translateY(${f2(-y * h)}px)` }}>{Array.from({ length: 31 }, (_, n) => <div key={n} style={{ height: h }}>{n % 10}</div>)}</div>
                  : c}
              </div>
            );
          })}
          {unit && <span style={{ font: `500 ${kit.item(36)}px ${kit.sans}`, color: kit.line, marginLeft: 12, marginBottom: size * 0.14 }}>{unit}</span>}
        </div>
        <svg width={w} height={46} style={{ position: "absolute", left: 0, top: (label ? 62 : 22) + h + 12 }}>
          {Array.from({ length: 80 }, (_, i) => {
            const x = i * 16 - tick * 500 + kit.r("tape-x", 0, 16);
            return x > -4 && x < w + 4 ? <line key={i} x1={x} x2={x} y1={0} y2={i % 5 === 0 ? 26 : 12} style={{ stroke: kit.ink, strokeOpacity: i % 5 === 0 ? 0.6 : 0.26, strokeWidth: 1.5 }} /> : null;
          })}
          <path d={`M${w / 2 - 8} 42L${w / 2} 28L${w / 2 + 8} 42Z`} style={{ fill: kit.hi, filter: `drop-shadow(0 0 6px ${kit.hi})` }} />
        </svg>
        {note && <div style={{ position: "absolute", left: 28, bottom: 16, font: `400 ${kit.item(24)}px ${kit.sans}`, color: "rgba(245,240,228,.76)", whiteSpace: "nowrap", opacity: f2(cl((t - 2) / 0.5)) }}>{note}</div>}
      </div>
    </div>
  );
}

const LAYOUTS = ["monolith", "rule", "tape"] as const;

/** 一个关键数:人留在画面里,数字站在人的一侧。巨碑、金线读数、计数器三种版式 */
function FinFigure({ params, playToken }: EffectProps<FinFigureParams>) {
  const kit = useLinKit(params, playToken);
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, value: String(params.value ?? ""), unit: String(params.unit ?? ""), label: String(params.label ?? ""), note: String(params.note ?? ""), out: kit.out(0.6) };
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "monolith" && <Monolith {...ctx} />}
      {layout === "rule" && <Rule {...ctx} />}
      {layout === "tape" && <Tape {...ctx} />}
    </FinOverlay>
  );
}

export const finFigureDef: EffectDef<FinFigureParams> = {
  id: "fin-figure",
  hideControls: ["colorB"],
  addedAt: "2026-11-01",
  name: "FinFigure",
  description: "一个关键数 · 叠在人一侧不压脸:巨碑(一位位顶上来再缓推)、金线读数(从线后抽出并数到位)、计数器(机械滚轮咬合)三种版式",
  tags: ["滚动计数", "翻转轮换"],
  fn: "metric",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { value: "92.4", unit: "", label: "", note: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { unit: "%", label: "毛利率", note: "来源:公司年报(示例)" },
  controls: [
    { key: "value", label: "数字", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "label", label: "这是什么数(可空)", type: "text" },
    { key: "note", label: "来源小字(可空)", type: "text" },
    ...finOverlayControls([{ label: "巨碑", value: "monolith" }, { label: "金线读数", value: "rule" }, { label: "计数器", value: "tape" }]),
  ],
  Component: FinFigure,
};

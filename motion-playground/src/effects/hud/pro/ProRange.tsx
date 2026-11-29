// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import { commonValues, parseCardNumber } from "../../cardNumber";
import type { ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  NUM, ProField, ProLabel, ProPlate, ProSpace, SANS, SIDE_CONTROL, bandWash, cl, depth, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proFit, proPalette, proSpaceWidth, proTextW, sideWash, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProRangeParams extends ProCommon {
  side: ProSide;
  /** 约定内容:这个数、单位、小标题、来源小字 */
  value: string;
  unit: string;
  label: string;
  note: string;
  /** 这张卡自己的:上下限和它们的叫法。都可空,没填就不标上下限,不编数 */
  min: string;
  max: string;
  minLabel: string;
  maxLabel: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["stand", "floor", "tape"] as const;
const DEMO_VALUE = "62";
const DEMO_NOTE = "示例数据，请换成你的真实数字和来源";
const TICKS = 50;

/**
 * 区间定位:一把细尺标出上下限,指针走过去停在这个数上;落在区间外,指针和数字换成醒目色。
 * 版式:竖立的尺,数字跟着指针走 / 尺子躺在人身前的地上,指针立起来 / 指针不动,尺子卷过来停住。
 * 只填一个数(比如从别的卡换过来):尺子照走,不标上下限,不编数字。
 */
function ProRange({ params, playToken }: EffectProps<ProRangeParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-range", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const raw = String(params.value ?? "").trim();
  // 三个数换到同一把尺;读不出或和尺子比不了的当没有,不猜位置
  const [lo0, hi0, val0] = commonValues([parseCardNumber(params.min), parseCardNumber(params.max), parseCardNumber(raw)]);
  const lo = lo0 ?? NaN, hi = hi0 ?? NaN, val = val0 ?? NaN;
  const plainVal = /^[\d,.\-−+]+$/.test(raw); // 带单位、换算过的直接显示原文
  const loLabel = params.minLabel || "";
  const hiLabel = params.maxLabel || "";
  const hasLo = Number.isFinite(lo);
  const hasHi = Number.isFinite(hi);
  // 尺子两头多留一段,指针走到区间外也有地方停
  // 上下限都有时尺子只按上下限算,数值超出就顶到尺头并标红,否则上下限的标签会被挤到一起
  const known = (hasLo && hasHi && hi > lo ? [lo, hi] : [lo, hi, val]).filter((n) => Number.isFinite(n));
  const span0 = known.length > 1 ? Math.max(...known) - Math.min(...known) : 0;
  const pad = span0 > 0 ? span0 * 0.28 : 1;
  const a0 = known.length > 1 ? Math.min(...known) - pad : 0;
  const b0 = known.length > 1 ? Math.max(...known) + pad : 1;
  const at = (n: number) => (n - a0) / (b0 - a0);
  const target = known.length > 1 && Number.isFinite(val) ? cl(at(val)) : 0.62;
  const outside = Number.isFinite(val) && ((hasLo && val < lo) || (hasHi && val > hi));
  const go = 0.75 + v.delay(1);
  const move = 1.5;
  const e = eSoft(prog(t, go, move));
  const landed = go + move;
  const pos = target * e;
  const marked = outside ? eInOut(prog(t, landed - 0.2, 0.4)) : 0;
  const hot = `color-mix(in srgb,${c.mark} ${f2(marked * 100)}%,${c.pop})`;
  const dec = raw.split(".")[1]?.length ?? 0;
  const shown = !raw ? "—"
    : Number.isFinite(val) && plainVal
      ? (known.length > 1 ? a0 + (val - a0) * e : val * Math.min(1, e)).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec })
      : raw;
  const finalText = !raw ? "—" : Number.isFinite(val) && plainVal ? val.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) : raw;
  const parsedVal = parseCardNumber(raw);
  const unit = raw && !(parsedVal && (parsedVal.unit || parsedVal.percent)) ? (params.unit ?? "").trim() : "";
  const sub = (px: number) => Math.round(px * itemK);
  const front = carrier === "plate" ? 60 : 0;
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;
  const draw = eOut(prog(t, 0.2, 1.0));
  const bandOn = eInOut(prog(t, 0.65, 0.6));
  const has2 = hasLo && hasHi;
  const bandA = has2 ? at(Math.min(lo, hi)) : 0;
  const bandB = has2 ? at(Math.max(lo, hi)) : 0;

  const fitNum = (base: number, room: number) => {
    const w = proTextW(finalText, 0.82) + (unit ? 0.1 + proTextW(unit, 0.34) : 0);
    return Math.floor(Math.min(base * titleK, room / Math.max(0.5, w)));
  };
  const number = (px: number, align: "left" | "right" | "center" = "left") => (
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center", whiteSpace: "nowrap", font: `400 ${px}px/1.06 ${NUM}`, fontVariantNumeric: "lining-nums tabular-nums", color: outside ? hot : c.pop }}>
      {shown}
      {unit && <span style={{ font: `400 ${Math.round(px * 0.34)}px ${SANS}`, marginLeft: px * 0.1, color: c.sub }}>{unit}</span>}
    </div>
  );
  const labelNode = (room: number, px: number, style = {}) => (
    <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${proFit(params.label, sub(px), room, 0.6)}px ${SANS}`} style={{ ...depth(t, 0.2, front, out), ...style }} />
  );
  const noteNode = (px: number, room: number, style = {}) => params.note && (
    <div style={{ font: `400 ${proFit(params.note, sub(px), room, 0.6)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(cl((t - landed) / 0.45) * (1 - out)), ...style }}>{params.note}</div>
  );
  // 上下限的名字单独包一层,面板的「字号」才找得到它(数值拼在同一串里时自动字号认不出原文)
  const endText = (n: number, name: string, i: number) => {
    const num = Number.isFinite(n) ? n.toLocaleString("en-US") : "";
    return <>{name && <span data-small-text={i ? "maxLabel" : "minLabel"}>{name}</span>}{name && num ? " " : ""}{num}</>;
  };

  /** 尺子本身:沿主轴 len 长,ticks 往一个方向长。horizontal 决定方向 */
  const ruler = (len: number, tick: number, horizontal: boolean, flip = false) => {
    const marks: ReactNode[] = [];
    for (let i = 0; i <= TICKS; i++) {
      const f = i / TICKS;
      if (f > draw) break;
      const major = i % 5 === 0;
      const l = tick * (major ? 1 : 0.55);
      const inBand = has2 && f >= bandA && f <= bandB;
      marks.push(<span key={i} style={{ position: "absolute", background: inBand ? c.ink : has2 ? c.line : c.sub, opacity: f2((inBand ? 0.45 + 0.55 * bandOn : has2 ? 1 : 0.7) * (1 - out)), ...(horizontal
        ? { left: f * len, top: flip ? tick - l : 0, width: major ? 2 : 1.5, height: l }
        : { top: (1 - f) * len, left: flip ? tick - l : 0, height: major ? 2 : 1.5, width: l }) }} />);
    }
    const band = has2 && (
      <span style={{ position: "absolute", background: c.acc, opacity: f2(bandOn), ...(horizontal
        ? { left: bandA * len, width: (bandB - bandA) * len, top: flip ? tick + 4 : -8, height: 4, transformOrigin: "0% 50%", transform: `scaleX(${f2(bandOn)})` }
        : { top: (1 - bandB) * len, height: (bandB - bandA) * len, left: flip ? tick + 4 : -8, width: 4, transformOrigin: "50% 100%", transform: `scaleY(${f2(bandOn)})` }) }} />
    );
    return <>{marks}{band}</>;
  };

  if (layout === "floor") {
    // 尺子躺平,靠近人的一边是铰链;指针和数字立起来,落在铰链线上
    const a = eInOut(prog(t, 0.05, 0.8)) * (1 - out);
    const len = vertical ? 900 : 1640;
    const left = (stage.w - len) / 2;
    const hinge = vertical ? 742 : 972;
    const x = left + pos * len;
    const px = fitNum(vertical ? 140 : 118, vertical ? 860 : 720);
    const w = proTextW(finalText, px * 0.82) + (unit ? px * 0.5 : 0);
    const flip = x + 14 + w > left + len; // 数字站在指针旁边,不被穿过;右边放不下就站左边,贴着指针
    const rise = eOut(prog(t, 0.55, 0.6));
    return (
      <ProField vars={offsetVars(params)} land={f2(landed)} fill={c.wash} wash={carrier === "plate" ? "none" : bandWash(c.wash, a, vertical)} perspective={1200} origin={`50% ${vertical ? 42 : 66}%`}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transform: `translateY(${f2(out * 110)}px)` }}>
          {carrier === "plate" && <div style={{ position: "absolute", left, top: hinge - px - 72, width: len, height: px + 150, transformStyle: "preserve-3d" }}>{plate}</div>}
          <div style={{ position: "absolute", left, top: hinge - 120, width: len, height: 120, transformOrigin: "50% 100%", transform: `translateZ(${front}px) rotateX(68deg)` }}>{ruler(len, 120, true, true)}</div>
          <div style={{ position: "absolute", left: x - 1.5, top: hinge - (px + 20) * rise, width: Math.max(3, v.rule), height: (px + 20) * rise, background: hot, transform: `translateZ(${front}px)` }} />
          <div style={{ position: "absolute", ...(flip ? { right: stage.w - x + 14 } : { left: x + 14 }), top: hinge - px - 34 - px * 0.1, opacity: f2(rise), transform: `translateZ(${front}px)` }}>{number(px, "left")}</div>
          <div style={{ position: "absolute", left, top: hinge - px - 76 - (vertical ? 60 : 0), maxWidth: len * 0.6 }}>{labelNode(len * 0.6, vertical ? 34 : 26)}</div>
          {has2 && [[bandA, lo, loLabel], [bandB, hi, hiLabel]].map(([f, n, name], i) => (
            <div key={i} style={{ position: "absolute", left: left + (f as number) * len, top: hinge + 12, transform: `translateX(-50%) translateZ(${front}px)`, font: `400 ${sub(vertical ? 30 : 24)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(bandOn) }}>{endText(n as number, name as string, i)}</div>
          ))}
          {noteNode(vertical ? 30 : 24, len, { position: "absolute", left, width: len, textAlign: "right", top: hinge + (has2 ? 46 : 12) })}
        </div>
      </ProField>
    );
  }

  if (layout === "tape") {
    // 指针钉死在正中,尺子卷过来。卷尺比窗口长,两头淡掉
    const width = proSpaceWidth(carrier, stage.w, vertical);
    const len = width * 1.1;
    const tick = vertical ? 70 : 60;
    const shift = width / 2 - pos * len;
    const px = fitNum(vertical ? 190 : 150, width);
    return (
      <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={f2(landed)}>
        {plate}
        {labelNode(width, vertical ? 34 : 28, { textAlign: "center", marginBottom: 10 })}
        <div style={{ opacity: f2(1 - out), transform: `translateZ(${front + 30}px)` }}>{number(px, "center")}</div>
        <div style={{ position: "relative", height: tick + 66, marginTop: 8, transform: `translateZ(${front}px)`, WebkitMaskImage: "linear-gradient(90deg,transparent,#000 10%,#000 90%,transparent)", maskImage: "linear-gradient(90deg,transparent,#000 10%,#000 90%,transparent)", opacity: f2(cl(t / 0.3) * (1 - out)) }}>
          <div style={{ position: "absolute", left: shift, top: 16, width: len, height: tick }}>
            {ruler(len, tick, true)}
            {has2 && [[bandA, lo, loLabel], [bandB, hi, hiLabel]].map(([f, n, name], i) => (
              <div key={i} style={{ position: "absolute", left: (f as number) * len, top: tick + 8, transform: "translateX(-50%)", font: `400 ${sub(vertical ? 30 : 24)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap" }}>{endText(n as number, name as string, i)}</div>
            ))}
          </div>
        </div>
        {/* 钉死的指针 */}
        <div style={{ height: 0, position: "relative", transform: `translateZ(${front + 10}px)` }}>
          <div style={{ position: "absolute", left: "50%", marginLeft: -1.5, bottom: 46, width: Math.max(3, v.rule), height: tick + 12, background: hot, opacity: f2(eInOut(prog(t, 0.3, 0.4)) * (1 - out)) }} />
        </div>
        {noteNode(vertical ? 30 : 24, width, { textAlign: "center", marginTop: 8, transform: `translateZ(${front}px)` })}
      </ProSpace>
    );
  }

  // 竖立的尺:下限在下、上限在上。尺站在靠人的一侧,数字跟着指针上下走
  const a = eInOut(prog(t, 0.05, 0.8)) * (1 - out);
  const len = vertical ? 590 : 660;
  const top = vertical ? 262 : 230;
  const right = !vertical && side === "right";
  const rx = vertical ? 110 : right ? 1296 : 620;
  const tick = 44;
  const y = top + (1 - pos) * len;
  const room = vertical ? 730 : 400;
  const px = fitNum(vertical ? 180 : 150, room);
  const towards = right || vertical ? 1 : -1;
  const nx = towards > 0 ? rx + tick + 150 : undefined;
  const tilt = vertical ? 0 : (right ? -1 : 1) * 12 + Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayK * 2;
  return (
    <ProField vars={offsetVars(params)} land={f2(landed)} fill={c.wash} wash={sideWash(carrier, c.wash, a, side, vertical)} perspective={1500} origin={right ? "80% 50%" : "20% 50%"}>
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformOrigin: right ? "100% 50%" : "0% 50%", transform: `rotateY(${f2(tilt)}deg) translateZ(${f2(out * -260)}px)` }}>
        {carrier === "plate" && <div style={{ position: "absolute", left: towards > 0 ? rx : 60, top: top - 62, width: towards > 0 ? (vertical ? 860 : 560) : 620, height: len + 62 + (params.note ? 50 : 0), transformStyle: "preserve-3d" }}>{plate}</div>}
        <div style={{ position: "absolute", left: towards > 0 ? rx : rx - tick, top, width: tick, height: len, transform: `translateZ(${front}px)` }}>{ruler(len, tick, false, towards < 0)}</div>
        {/* 指针:一根横线从尺子伸到数字 */}
        <div style={{ position: "absolute", top: y - 1, height: Math.max(3, v.rule), background: hot, ...(towards > 0 ? { left: rx - 8, width: tick + 140 } : { left: rx - tick - 140, width: tick + 148 }), transform: `translateZ(${front}px)`, opacity: f2(cl((t - 0.5) / 0.3)) }} />
        <div style={{ position: "absolute", top: y - px * 0.56, ...(towards > 0 ? { left: nx } : { right: stage.w - (rx - tick - 150) }), transform: `translateZ(${front + 30}px)`, opacity: f2(cl((t - 0.5) / 0.3)) }}>{number(px, towards > 0 ? "left" : "right")}</div>
        {has2 && [[bandA, lo, loLabel], [bandB, hi, hiLabel]].map(([f, n, name], i) => {
          // 上下限的字和跟着走的数字错开:靠尺子一侧小字,避让指针
          const ly = top + (1 - (f as number)) * len;
          const near = Math.abs(ly - y) < 34 ? cl(1 - Math.abs(ly - y) / 34) : 0;
          return <div key={i} style={{ position: "absolute", top: ly - 14, ...(towards > 0 ? { left: rx + tick + 12 } : { right: stage.w - (rx - tick - 12) }), font: `400 ${sub(vertical ? 30 : 24)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(bandOn * (1 - near)), transform: `translateZ(${front}px)` }}>{endText(n as number, name as string, i)}</div>;
        })}
        <div style={{ position: "absolute", top: top - (vertical ? 66 : 62), ...(towards > 0 ? { left: rx } : { right: stage.w - rx }) }}>{labelNode(vertical ? 860 : 560, vertical ? 34 : 28)}</div>
        {noteNode(vertical ? 30 : 24, vertical ? 860 : 560, { position: "absolute", top: top + len + 22, ...(towards > 0 ? { left: rx } : { right: stage.w - rx }) })}
      </div>
    </ProField>
  );
}

export const proRangeDef: EffectDef<ProRangeParams> = {
  id: "pro-range",
  hideControls: ["typeface"],
  fn: "metric",
  addedAt: "2026-11-01",
  name: "ProRange",
  description: "区间定位 · 一把细尺标出上下限,指针走过去停在这个数上,出界就变色;可竖立、躺地、指针不动尺子卷过来",
  tags: ["滚动计数", "生长描画"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { unit: "万", label: "区间示例", note: DEMO_NOTE, min: "40", max: "80", minLabel: "下限", maxLabel: "上限" },
  defaults: {
    side: "left",
    value: DEMO_VALUE,
    unit: "",
    label: "",
    note: "",
    min: "",
    max: "",
    minLabel: "",
    maxLabel: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "竖立的尺", value: "stand" }, { label: "尺子躺在身前", value: "floor" }, { label: "指针不动,尺子卷过来", value: "tape" }]),
    SIDE_CONTROL,
    { key: "value", label: "这个数", type: "text" },
    { key: "unit", label: "单位", type: "text" },
    { key: "min", label: "下限(可空)", type: "text" },
    { key: "max", label: "上限(可空)", type: "text" },
    { key: "minLabel", label: "下限叫什么(可空)", type: "text" },
    { key: "maxLabel", label: "上限叫什么(可空)", type: "text" },
    { key: "label", label: "小标题", type: "text" },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProRange,
};

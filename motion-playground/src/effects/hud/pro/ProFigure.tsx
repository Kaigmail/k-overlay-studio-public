// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  NUM, ProBand, ProField, ProLabel, ProPlate, ProSpace, SANS, SIDE_CONTROL, cl, depth, eInOut, eOut, f2, prog, proControls, proDefaults, proFit, proPalette, proSpaceWidth, proTextW, sideWash, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProFigureParams extends ProCommon {
  side: ProSide;
  /** 约定内容:数字(字符串)、单位、小标题、来源小字 */
  value: string;
  unit: string;
  label: string;
  note: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["ledge", "stand", "band"] as const;
const DIGIT = 0.56; // 老式数字一位约占的宽度(em)

/** 一位数字:真的是一只滚筒,数字贴在圆柱面上转。停住时上下邻位淡掉 */
function Drum({ d, px, t, at, dur, color, laps, out }: { d: number; px: number; t: number; at: number; dur: number; color: string; laps: number; out: number }) {
  const R = px * 2; // 每格 30 度,相邻两位正好隔一行
  const p = prog(t, at, dur);
  // 末段带一点过冲,像机械滚轮卡到位
  const e = p < 1 ? 1 - Math.pow(1 - p, 3) : 1;
  const bounce = Math.sin(prog(t, at + dur, 0.28) * Math.PI) * 0.05;
  const pos = (laps * 10 + d) * e - bounce;
  const settled = eInOut(prog(t, at + dur, 0.3));
  const base = Math.round(pos);
  const faces = [-2, -1, 0, 1, 2].map((o) => base + o);
  return (
    <span style={{ position: "relative", display: "inline-block", width: px * DIGIT, height: px * 1.04, transformStyle: "preserve-3d" }}>
      {faces.map((n) => {
        const ang = (n - pos) * 30;
        const front = Math.cos((ang * Math.PI) / 180);
        const op = cl(front * 2.4 - 1.4) * (Math.abs(n - pos) < 0.5 ? 1 : 0.5 * (1 - settled)) * (1 - out);
        if (op < 0.01) return null;
        return (
          <span key={n} style={{ position: "absolute", left: 0, top: 0, width: "100%", textAlign: "center", font: `400 ${px}px/1.04 ${NUM}`, fontVariantNumeric: "lining-nums", color, opacity: f2(op), backfaceVisibility: "hidden", transform: `translateZ(${f2(-R)}px) rotateX(${f2(-ang)}deg) translateZ(${f2(R)}px)` }}>
            {((n % 10) + 10) % 10}
          </span>
        );
      })}
    </span>
  );
}

const PUNCT = 0.3;
const glyphW = (ch: string) => (/\d/.test(ch) ? DIGIT : /[.,，]/.test(ch) ? PUNCT : proTextW(ch, 1));
const valueW = (s: string) => Array.from(s).reduce((w, ch) => w + glyphW(ch), 0);

/**
 * 大数字:每一位是一只滚筒,从低位到高位依次停住,最后才带出来源。
 * 版式:落在人肩旁,小标题竖排靠着数字 / 站在人一侧 / 下沿通栏,字和数字隔一根竖线。
 * 数字里的符号、文字不转,直接显示;没填数字时显示一条短横,不编数。
 */
function ProFigure({ params, playToken }: EffectProps<ProFigureParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-figure", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const given = String(params.value ?? "").trim();
  const value = given || "—";
  const unit = given ? (params.unit ?? "").trim() : "";
  const chars = Array.from(value);
  const digitIdx = chars.flatMap((ch, i) => (/\d/.test(ch) ? [i] : []));
  const dur = 1.1;
  const startAt = 0.35 + v.delay(1);
  const step = Math.min(0.3, 1.2 / Math.max(1, digitIdx.length - 1)); // 位数多时总时长不变长
  const stopOf = (i: number) => startAt + (digitIdx.length - 1 - digitIdx.indexOf(i)) * step; // 低位先停
  const landed = startAt + (Math.max(1, digitIdx.length) - 1) * step + 0.6;
  const front = carrier === "plate" ? 60 : 0;
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;
  const sub = (px: number) => Math.round(px * itemK);

  /** 数字一行。room 是这一行连单位能占的宽 */
  const figure = (base: number, room: number, align: "left" | "right" | "center") => {
    const unitK = 0.3;
    const w = valueW(value) + (unit ? 0.12 + proTextW(unit, unitK) : 0);
    const px = Math.floor(Math.min(base * titleK, room / Math.max(0.5, w)));
    return (
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center", whiteSpace: "nowrap", transformStyle: "preserve-3d", height: px * 1.08 }}>
        {chars.map((ch, i) => /\d/.test(ch)
          ? <Drum key={i} d={Number(ch)} px={px} t={t} at={stopOf(i) - dur + 0.6} dur={dur} color={c.pop} laps={1 + (digitIdx.length - digitIdx.indexOf(i)) % 3} out={out} />
          : <span key={i} style={{ display: "inline-block", width: px * glyphW(ch), height: px * 1.04, textAlign: "center", font: `400 ${px}px/1.04 ${NUM}`, color: c.pop, opacity: f2(cl((t - startAt) / 0.4) * (1 - out)) }}>{ch}</span>)}
        {unit && <span style={{ font: `400 ${Math.round(px * unitK)}px ${SANS}`, color: c.acc, marginLeft: px * 0.12, marginBottom: px * 0.2, opacity: f2(cl((t - landed + 0.35) / 0.4) * (1 - out)) }}>{unit}</span>}
      </div>
    );
  };
  const noteNode = (px: number, room: number, extra: object = {}) => params.note && (
    <div style={{ font: `400 ${proFit(params.note, sub(px), room, 0.6)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(cl((t - landed) / 0.45) * (1 - out)), transform: `translateZ(${front}px)`, ...extra }}>{params.note}</div>
  );
  const fade = 1 - out;

  if (layout === "band") {
    const bar = eOut(prog(t, 0.25, 0.7));
    const room = stage.w - (vertical ? 180 : 220);
    return (
      <ProBand t={t} out={out} carrier={carrier} vars={offsetVars(params)} look={look} v={v} land={f2(landed)}>
        {plate}
        <div style={{ display: "flex", flexDirection: vertical ? "column" : "row", alignItems: vertical ? "stretch" : "center", gap: vertical ? 16 : 40, transformStyle: "preserve-3d", transform: `translateZ(${front}px)` }}>
          <div style={{ flex: "0 0 auto", maxWidth: vertical ? undefined : 560, opacity: f2(fade) }}>
            <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${proFit(params.label, sub(vertical ? 36 : 34), vertical ? room : 560, 0.6)}px ${SANS}`} style={{ opacity: f2(cl((t - 0.3) / 0.4)) }} />
            {noteNode(vertical ? 30 : 24, vertical ? room : 560, { marginTop: 12 })}
          </div>
          {!vertical && <div style={{ width: v.rule, alignSelf: "stretch", background: c.acc, transformOrigin: "50% 100%", transform: `scaleY(${f2(bar * (1 - out))})` }} />}
          <div style={{ flex: 1, minWidth: 0, transformStyle: "preserve-3d" }}>{figure(vertical ? 240 : 230, vertical ? room : room - 640, vertical ? "left" : "right")}</div>
        </div>
      </ProBand>
    );
  }

  if (layout === "ledge") {
    // 不倾斜,数字贴着人肩落下,小标题竖排靠在数字外侧
    const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
    const room = vertical ? 900 : 590;
    const labelW = params.label ? 60 : 0;
    const right = !vertical && side === "right";
    const height = vertical ? 290 : 300;
    const labelPx = params.label ? Math.min(sub(30), Math.floor((height * 1.5) / Math.max(1, Array.from(params.label).length))) : 0;
    return (
      <ProField vars={offsetVars(params)} land={f2(landed)} fill={c.wash} wash={sideWash(carrier, c.wash, a, side, vertical)} perspective={1500}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ width: room, color: c.ink, transform: `translateZ(${f2(out * -260)}px)`, ...(vertical ? { left: 90, top: 350 } : right ? { right: 60, bottom: 90 } : { left: 60, bottom: 90 }) }}>
          {plate}
          <div style={{ display: "flex", flexDirection: right ? "row-reverse" : "row", gap: 22, alignItems: "stretch", transformStyle: "preserve-3d", transform: `translateZ(${front}px)` }}>
            {params.label && (
              <div style={{ flex: `0 0 ${labelW}px`, display: "flex", gap: 14, flexDirection: right ? "row-reverse" : "row" }}>
                <div style={{ width: v.rule, background: c.acc, transformOrigin: "50% 100%", transform: `scaleY(${f2(eOut(prog(t, 0.2, 0.9)) * (1 - out))})` }} />
                <div style={{ writingMode: "vertical-rl", font: `500 ${labelPx}px ${SANS}`, letterSpacing: `${f2(0.14 + v.tracking)}em`, color: c.acc, whiteSpace: "nowrap", opacity: f2(cl((t - 0.5) / 0.4) * (1 - out)) }}>{params.label}</div>
              </div>
            )}
            <div style={{ flex: 1, minWidth: 0, alignSelf: "flex-end", transformStyle: "preserve-3d" }}>
              {figure(vertical ? 300 : 280, room - labelW - 22, right ? "right" : "left")}
              {noteNode(vertical ? 30 : 24, room - labelW - 22, { marginTop: 8, textAlign: right ? "right" : "left" })}
            </div>
          </div>
        </div>
      </ProField>
    );
  }

  const width = proSpaceWidth(carrier, stage.w, vertical);
  const align = vertical || side === "left" ? "left" : "right";
  return (
    <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={f2(landed)}>
      {plate}
      <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${proFit(params.label, sub(vertical ? 36 : 32), width, 0.6)}px ${SANS}`} style={{ textAlign: align, marginBottom: 18, ...depth(t, 0.25, front, out) }} />
      <div style={{ transformStyle: "preserve-3d", transform: `translateZ(${front + (vertical ? 0 : 40)}px)` }}>{figure(vertical ? 300 : 260, width, align)}</div>
      <div style={{ height: v.rule, background: c.acc, margin: "18px 0", width: `${f2(100 * eOut(prog(t, landed - 0.2, 0.6)))}%`, marginLeft: align === "right" ? "auto" : 0, opacity: f2(1 - out), transform: `translateZ(${front}px)` }} />
      {noteNode(vertical ? 30 : 24, width, { textAlign: align })}
    </ProSpace>
  );
}

export const proFigureDef: EffectDef<ProFigureParams> = {
  id: "pro-figure",
  fn: "metric",
  addedAt: "2026-11-01",
  name: "ProFigure",
  description: "大数字 · 每一位是一只立体滚筒,从低位到高位依次停住,再带出来源;可落在肩旁、站在人一侧、下沿通栏",
  tags: ["滚动计数", "推近定格"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { unit: "%", label: "数字示例", note: "示例数据，请换成你的真实数字和来源" },
  defaults: {
    side: "right",
    value: "92.4",
    unit: "",
    label: "",
    note: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "落在肩旁,小标题竖排", value: "ledge" }, { label: "站在人一侧", value: "stand" }, { label: "下沿通栏", value: "band" }]),
    SIDE_CONTROL,
    { key: "value", label: "数字(可带小数点和逗号)", type: "text" },
    { key: "unit", label: "单位", type: "text" },
    { key: "label", label: "小标题", type: "text" },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProFigure,
};

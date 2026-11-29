import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { stageSize, useStageRatio } from "../../../stage";
import { CAM_CONTROLS, CAM_DEFAULTS, ProCamLayer, SANS, avatarLayout, eOut, f2, prog, proCamDef, PRO_CAM_CUES, proControls, proDefaults, proTone, titleFont, useProCam, usePro, type ProCamLayout, type ProCamParams, type ProCommon } from "./libraryKit";

export interface ProSplitcamParams extends ProCommon, ProCamParams {
  /** 人占画面的比例;splitDX 是拖分界线挪的像素 */
  split: string;
  splitDX: number;
}

const LAYOUTS = ["bleed", "step", "inset"] as const;

/** 人这一块贴哪边、占多少。竖版人在下面,内容在上面 */
const box: ProCamLayout = (p, ratio) => {
  const { w: SW, h: SH } = stageSize(ratio);
  const v = ratio === "v";
  const layout = avatarLayout(p, LAYOUTS);
  const full = v ? SH : SW;
  const raw = (Number(p.size) || full * (Number(p.split) || 0.382)) + (Number(p.splitDX) || 0) * (!v && String(p.side).includes("right") ? -1 : 1) * (v ? -1 : 1);
  const span = Math.round(Math.max(full * 0.26, Math.min(full * 0.72, raw)));
  const right = String(p.side ?? "").includes("right");
  const m = layout === "inset" ? (v ? 60 : 56) : 0;
  const foot = layout === "step" ? 150 : 0;
  if (v) return { x: m, y: SH - span - m, w: SW - m * 2 - (layout === "step" ? 150 : 0), h: span, r: 0, float: false };
  return { x: right ? SW - span - m : m, y: m, w: span - m, h: SH - m * 2 - foot, r: 0, float: false };
};

/**
 * 比例分屏:人占黄金比例的一侧,分界线贯穿全幅,线上两道短刻度标出比例,线可以拖。
 * 版式:通顶通底 / 人的下方留一条放署名 / 镶在页边距里,外面再套一圈细线。
 */
function ProSplitcam({ params, playToken }: EffectProps<ProSplitcamParams>) {
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-splitcam", LAYOUTS, playToken, PRO_CAM_CUES);
  const { t, look, tone, v, layout, titleK, itemK } = k;
  const T = proTone(tone, look);
  const { g, at, gone } = useProCam(params, k, box);
  const SW = vertical ? 1080 : 1920, SH = vertical ? 1920 : 1080;
  const right = !vertical && String(params.side ?? "").includes("right");
  const note = (params.note ?? "").trim();
  const role = (params.role ?? "").trim();
  const draw = eOut(prog(t, at - 0.12 + v.delay(1), 0.9)) * (1 - gone);
  const edge = vertical ? g.y : right ? g.x : g.x + g.w;
  const rule = Math.max(2, v.rule);
  const ticks = eOut(prog(t, at + 0.35 + v.delay(2), 0.5)) * (1 - gone);
  const mid = vertical ? SW * 0.618 : SH * 0.382;
  // 镶框版的线收在外框里,不穿出去
  const inset = layout === "inset" ? 26 : 0;
  const reach = ((vertical ? SW : SH) - inset * 2) * draw;
  const line: CSSProperties = vertical
    ? { position: "absolute", top: edge - rule / 2, height: rule, left: (SW - reach) / 2, width: reach, background: T.pop }
    : { position: "absolute", left: edge - rule / 2, width: rule, top: (SH - reach) / 2, height: reach, background: T.pop };
  const tick = (d: number): CSSProperties => {
    const len = 26 * ticks;
    return vertical
      ? { position: "absolute", left: mid + d * 10 - rule / 2, top: edge - len, width: rule, height: len * 2, background: T.pop }
      : { position: "absolute", top: mid + d * 10 - rule / 2, left: edge - len, height: rule, width: len * 2, background: T.pop };
  };
  const rise = (text: string, font: string, color: string, delay: number, style: CSSProperties) => {
    if (!text) return null;
    const a = eOut(prog(t, at + delay + v.delay(2), 0.6));
    return <div style={{ position: "absolute", overflow: "hidden", whiteSpace: "nowrap", font, color, opacity: f2(1 - gone), letterSpacing: `${f2(0.02 + v.tracking)}em`, ...style }}><div style={{ transform: `translateY(${f2((1 - a) * 112)}%)` }}>{text}</div></div>;
  };
  const noteFont = `500 ${Math.round((vertical ? 48 : 46) * titleK)}px/1.3 ${titleFont(look)}`;
  const roleFont = `400 ${Math.round((vertical ? 30 : 26) * itemK)}px/1.5 ${SANS}`;

  let words;
  if (layout === "step") {
    const y = g.y + g.h;
    const stripLine: CSSProperties = vertical
      ? { position: "absolute", left: g.x + g.w, top: g.y, width: rule, height: g.h * draw, background: T.pop }
      : { position: "absolute", left: g.x, top: y, height: rule, width: g.w * draw, background: T.pop };
    words = vertical ? (
      <>
        <div style={stripLine} />
        {rise(note, noteFont, T.ink, 0.35, { left: 70, top: g.y - 150 })}
        {rise(role, roleFont, T.sub, 0.5, { left: 70, top: g.y - 86 })}
      </>
    ) : (
      <>
        <div style={stripLine} />
        {rise(note, noteFont, T.ink, 0.35, { left: g.x + 48, top: y + 28 })}
        {rise(role, roleFont, T.sub, 0.5, { left: g.x + 48, top: y + 88 })}
      </>
    );
  } else {
    const mx = 48;
    const style: CSSProperties = vertical ? { left: 70 } : right ? { right: SW - edge + mx } : { left: edge + mx };
    words = (
      <>
        {rise(note, noteFont, T.ink, 0.35, vertical ? { ...style, bottom: SH - edge + 74 } : { ...style, bottom: role ? 122 : 72 })}
        {rise(role, roleFont, T.sub, 0.5, vertical ? { ...style, bottom: SH - edge + 30 } : { ...style, bottom: 72 })}
      </>
    );
  }
  const frameOn = layout === "inset" ? eOut(prog(t, at + v.delay(1), 0.7)) * (1 - gone) : 0;
  return (
    <ProCamLayer params={params} g={g} t={t} bg={T.bg} ink={T.ink} lift={0} gone={gone} drag={false}>
      {frameOn > 0 && <div style={{ position: "absolute", inset: 26, border: `${rule}px solid ${T.pop}`, opacity: f2(frameOn * 0.55) }} />}
      <div style={line} />
      <div style={tick(-1)} />
      <div style={tick(1)} />
      {words}
      {typeof window !== "undefined" && new URLSearchParams(window.location.search).get("export") !== "1" && (
        <div
          data-drag-x={vertical ? undefined : "splitDX"}
          data-drag-y={vertical ? "splitDX" : undefined}
          title="拖动改比例"
          style={vertical
            ? { position: "absolute", left: 0, right: 0, top: edge - 16, height: 32, pointerEvents: "auto", cursor: "ns-resize" }
            : { position: "absolute", top: 0, bottom: 0, left: edge - 16, width: 32, pointerEvents: "auto", cursor: "ew-resize" }}
        />
      )}
    </ProCamLayer>
  );
}

export const proSplitcamDef: EffectDef<ProSplitcamParams> = {
  id: "pro-splitcam",
  hideControls: ["material",  "shape"],
  fn: "camera",
  addedAt: "2026-11-01",
  name: "ProSplitcam",
  description: "比例分屏 · 人占黄金比例的一侧,分界线贯穿全幅并标出比例,可以拖动",
  tags: ["取景重构"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  ...proCamDef(box, "pro-splitcam", LAYOUTS),
  defaults: { ...CAM_DEFAULTS, side: "left", split: "0.382", splitDX: 0, note: "", role: "", ...proDefaults("tone") },
  controls: [
    ...proControls("tone", [{ label: "通顶通底", value: "bleed" }, { label: "下方留一条署名", value: "step" }, { label: "镶在页边距里", value: "inset" }]),
    ...CAM_CONTROLS,
    { key: "side", label: "人在哪边(竖版在下)", type: "select", options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }] },
    { key: "split", label: "人占多少", type: "select", options: [{ label: "黄金比例 0.382", value: "0.382" }, { label: "三分之一", value: "0.333" }, { label: "一半", value: "0.5" }, { label: "黄金比例 0.618", value: "0.618" }] },
    { key: "splitDX", label: "分界线微调(也可直接拖)", type: "range", min: -500, max: 500, step: 1, unit: "px" },
  ],
  Component: ProSplitcam,
};

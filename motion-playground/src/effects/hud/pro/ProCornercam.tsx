import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { stageSize, useStageRatio } from "../../../stage";
import { proFit, CAM_CONTROLS, CAM_DEFAULTS, ProCamLayer, SANS, avatarLayout, cl, eInOut, eOut, f2, prog, proCamDef, PRO_CAM_CUES, proControls, proDefaults, proTextW, proTone, titleFont, useProCam, usePro, type ProCamLayout, type ProCamParams, type ProCommon } from "./libraryKit";

export interface ProCornercamParams extends ProCommon, ProCamParams {}

const LAYOUTS = ["leader", "rail", "crop"] as const;
type Corner = { right: boolean; bottom: boolean };

/** 留空时每种版式有自己的角;竖版上半屏留给内容,人一律在下面 */
function corner(p: Record<string, unknown>, vertical: boolean): Corner {
  const layout = avatarLayout(p, LAYOUTS);
  const s = String(p.side ?? "");
  const right = s.includes("right") || (!s.includes("left") && layout === "crop");
  const bottom = vertical || s.includes("bottom") || (!s.includes("top") && layout === "rail");
  return { right, bottom };
}

const box: ProCamLayout = (p, ratio) => {
  const { w: SW, h: SH } = stageSize(ratio);
  const v = ratio === "v";
  const layout = avatarLayout(p, LAYOUTS);
  const { right, bottom } = corner(p, v);
  const w = Number(p.size) || (v ? 400 : layout === "crop" ? 330 : 350);
  const h = Math.round(w * 1.25);
  const mx = v ? 70 : 72;
  // 竖版收在平台底部文案之上
  const floor = v ? 450 : layout === "rail" ? 78 : 72;
  return {
    x: (right ? SW - mx - w : mx) + (Number(p.camDX) || 0),
    y: (bottom ? SH - floor - h : 72) + (Number(p.camDY) || 0),
    w, h, r: 28,
  };
};

/**
 * 角落机位:人退到一角,圆角窗口拉出一条标注线,像图纸上的引注。
 * 版式:折线引注 / 窗口站在一根贯穿全幅的基线上 / 四角裁切标记加一条短竖线。
 */
function ProCornercam({ params, playToken }: EffectProps<ProCornercamParams>) {
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-cornercam", LAYOUTS, playToken, PRO_CAM_CUES);
  const { t, look, tone, v, layout, titleK, itemK } = k;
  const T = proTone(tone, look);
  const { g, at, gone } = useProCam(params, k, box);
  const SW = vertical ? 1080 : 1920, SH = vertical ? 1920 : 1080;
  const { right, bottom } = corner(params as Record<string, unknown>, vertical);
  const sx = right ? -1 : 1, sy = bottom ? -1 : 1;
  const note = (params.note ?? "").trim();
  const role = (params.role ?? "").trim();
  const noteSize = Math.round((vertical ? 46 : 42) * titleK);
  const roleSize = Math.round((vertical ? 30 : 26) * itemK);
  const textLen = Math.max(proTextW(note, noteSize, 0.02), proTextW(role, roleSize, 0.06));
  const draw = eOut(prog(t, at + v.delay(1), 0.95)) * (1 - gone);
  const rise = (text: string, font: string, color: string, delay: number, style: CSSProperties) => {
    if (!text) return null;
    const a = eOut(prog(t, at + delay + v.delay(2), 0.6));
    return <div style={{ position: "absolute", overflow: "hidden", whiteSpace: "nowrap", font, color, opacity: f2(1 - gone), letterSpacing: `${f2(0.03 + v.tracking)}em`, ...style }}><div style={{ transform: `translateY(${f2((1 - a) * 112)}%)` }}>{text}</div></div>;
  };
  const anchor = (x: number): CSSProperties => (right ? { right: SW - x } : { left: x });
  const stroke = { fill: "none", stroke: T.pop, strokeWidth: v.rule, pathLength: 1000, strokeDasharray: "1000 1000", strokeDashoffset: f2(1000 * (1 - draw)) };
  const svg = (children: ReactNode) => <svg width={SW} height={SH} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>{children}</svg>;
  const inner = right ? g.x : g.x + g.w;

  let deco;
  if (layout === "rail") {
    const y = g.y + g.h + 14;
    const from = right ? SW - 40 : 40;
    const to = right ? 40 : SW - 40;
    const tickOn = cl(draw * 3);
    deco = (
      <>
        {svg(<>
          <path d={`M${from} ${y} L${to} ${y}`} {...stroke} />
          <path d={`M${inner} ${y - 14 * tickOn} L${inner} ${y + 14 * tickOn}`} stroke={T.pop} strokeWidth={v.rule} />
          <path d={`M${to} ${y - 14 * cl(draw * 2 - 1)} L${to} ${y}`} stroke={T.pop} strokeWidth={v.rule} />
        </>)}
        {rise(note, `500 ${noteSize}px/1.3 ${titleFont(look)}`, T.ink, 0.7, { ...(right ? { left: 66 } : { right: 66 }), bottom: SH - y + 12 })}
        {rise(role, `400 ${roleSize}px/1.5 ${SANS}`, T.sub, 0.85, { ...(right ? { left: 66 } : { right: 66 }), top: y + 12 })}
      </>
    );
  } else if (layout === "crop") {
    const off = 20 * eOut(prog(t, at + v.delay(1), 0.7)) * (1 - gone);
    const len = 40;
    const mark = (cx: number, cy: number, hx: number, hy: number) => {
      const x = cx + hx * off, y = cy + hy * off;
      return <path key={`${hx}${hy}`} d={`M${x + hx * len} ${y} L${x} ${y} L${x} ${y + hy * len}`} fill="none" stroke={T.pop} strokeWidth={v.rule} opacity={f2(cl((t - at) / 0.3) * (1 - gone))} />;
    };
    const x0 = g.x + g.w * 0.25;
    const start = bottom ? g.y - 20 : g.y + g.h + 20;
    const end = start + sy * 56;
    const textTop = bottom ? { bottom: SH - end + 8 } : { top: end + 8 };
    deco = (
      <>
        {svg(<>
          {mark(g.x, g.y, -1, -1)}{mark(g.x + g.w, g.y, 1, -1)}{mark(g.x, g.y + g.h, -1, 1)}{mark(g.x + g.w, g.y + g.h, 1, 1)}
          <path d={`M${x0} ${start} L${x0} ${end}`} {...stroke} />
        </>)}
        {rise(note, `500 ${proFit(note, noteSize, SW - x0 - 110, 0.32)}px/1.3 ${titleFont(look)}`, T.ink, 0.35, { left: x0, ...textTop })}
        {rise(role, `400 ${proFit(role, roleSize, SW - x0 - 134, 0.32)}px/1.5 ${SANS}`, T.sub, 0.5, bottom ? { left: x0 + 24, bottom: SH - end + 8 + noteSize * 1.4 } : { left: x0, top: end + 10 + noteSize * 1.4 })}
      </>
    );
  } else {
    const y0 = g.y + g.h * (bottom ? 0.3 : 0.7);
    const px = inner + sx * 90, dia = 74;
    const py = y0 + sy * dia;
    const run = Math.max(note || role ? textLen + 34 : 90, 90);
    const end = px + sx * dia + sx * run;
    const ax = px + sx * dia + sx * 4;
    const dot = eOut(prog(t, at + v.delay(1) - 0.05, 0.35)) * (1 - gone);
    const lineY = py + sy * dia * 0;
    deco = (
      <>
        {svg(<>
          <circle cx={inner} cy={y0} r={6 * dot} fill={T.pop} />
          <path d={`M${inner} ${y0} L${px} ${y0} L${px + sx * dia} ${py} L${end} ${py}`} {...stroke} />
        </>)}
        {rise(note, `500 ${proFit(note, noteSize, (right ? ax : SW - ax) - 40)}px/1.3 ${titleFont(look)}`, T.ink, 0.5, { ...anchor(ax), bottom: SH - lineY + 10 })}
        {rise(role, `400 ${proFit(role, roleSize, (right ? ax : SW - ax) - 40)}px/1.5 ${SANS}`, T.sub, 0.65, { ...anchor(ax), top: lineY + 12 })}
      </>
    );
  }
  const lift = eInOut(cl((1 - g.w / SW) * 2));
  return <ProCamLayer params={params} g={g} t={t} bg={T.bg} ink={T.ink} lift={lift} gone={gone}>{deco}</ProCamLayer>;
}

export const proCornercamDef: EffectDef<ProCornercamParams> = {
  id: "pro-cornercam",
  hideControls: ["material",  "shape"],
  fn: "camera",
  addedAt: "2026-11-01",
  name: "ProCornercam",
  description: "角落机位 · 人退到一角,圆角窗口拉出一条标注线,像图纸上的引注",
  tags: ["取景重构"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  ...proCamDef(box, "pro-cornercam", LAYOUTS),
  demo: { note: "这里写一句说明" },
  defaults: { ...CAM_DEFAULTS, side: "", note: "", role: "", ...proDefaults("tone") },
  controls: [
    ...proControls("tone", [{ label: "折线引注", value: "leader" }, { label: "贯穿基线", value: "rail" }, { label: "裁切标记", value: "crop" }]),
    ...CAM_CONTROLS,
    { key: "side", label: "哪个角", type: "select", options: [{ label: "按版式", value: "" }, { label: "左上", value: "top-left" }, { label: "右上", value: "top-right" }, { label: "左下", value: "bottom-left" }, { label: "右下", value: "bottom-right" }] },
    { key: "size", label: "窗宽(0 = 按版式)", type: "range", min: 0, max: 700, step: 10, unit: "px" },
  ],
  Component: ProCornercam,
};

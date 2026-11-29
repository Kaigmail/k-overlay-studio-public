import type { EffectDef, EffectProps } from "../../types";
import type { CSSProperties } from "react";
import { stageSize, useStageRatio } from "../../../stage";
import { proFit, CAM_CONTROLS, CAM_DEFAULTS, ProCamLayer, SANS, arcPath, avatarLayout, cl, eOut, f2, prog, proCamDef, PRO_CAM_CUES, proControls, proDefaults, proTextW, proTokens, proTone, titleFont, useProCam, usePro, type ProCamLayout, type ProCamParams, type ProCommon } from "./libraryKit";

export interface ProPipParams extends ProCommon, ProCamParams {}

const LAYOUTS = ["sign", "caption", "seal"] as const;

const box: ProCamLayout = (p, ratio) => {
  const { w: SW, h: SH } = stageSize(ratio);
  const v = ratio === "v";
  const right = String(p.side ?? "").includes("right");
  const layout = avatarLayout(p, LAYOUTS);
  const size = Number(p.size) || 0;
  const dx = Number(p.camDX) || 0, dy = Number(p.camDY) || 0;
  const soft = proTokens(p as ProCommon).shape === "soft" ? 14 : 0;
  const m = v ? 80 : 110;
  if (layout === "caption") {
    const w = size || (v ? 860 : 720);
    const h = Math.round((w * 9) / 16);
    return { x: (right ? SW - m - w : m) + dx, y: (v ? 900 : Math.round((SH - h - 96) / 2)) + dy, w, h, r: soft };
  }
  if (layout === "seal") {
    const w = size || (v ? 480 : 430);
    return { x: (right ? SW - m - w - 20 : m + 20) + dx, y: (v ? 900 : SH - w - 120) + dy, w, h: w, r: w / 2, circle: true };
  }
  const w = size || (v ? 400 : 420);
  const h = Math.round((w * 4) / 3);
  return { x: (right ? SW - m - w : m) + dx, y: (v ? 890 : SH - h - 120) + dy, w, h, r: soft };
};

/**
 * 落款画中画:人缩成小窗,一根细线从窗口走出来,署名像文章落款一样从线上揭出。
 * 版式:竖窗站在线上,名字落在窗旁 / 横窗像配图,图注在下 / 圆窗外一圈细环,切线带出名字。
 */
const DEMO_NOTE = "你的名字";

function ProPip({ params, playToken }: EffectProps<ProPipParams>) {
  const k = usePro(params, "pro-pip", LAYOUTS, playToken, PRO_CAM_CUES);
  const { t, look, tone, v, layout, titleK, itemK } = k;
  const T = proTone(tone, look);
  const { g, at, gone } = useProCam(params, k, box);
  const vertical = useStageRatio() === "v";
  const SW = vertical ? 1080 : 1920;
  const right = g.x + g.w / 2 > SW / 2;
  const dir = right ? -1 : 1;
  const name = (params.note ?? "").trim();
  const role = (params.role ?? "").trim();
  const line = eOut(prog(t, at - 0.05 + v.delay(1), 0.8)) * (1 - gone);
  const edge = (x: number, y: number, w: number) => (
    <div style={{ position: "absolute", top: y, height: v.rule, width: Math.abs(w) * line, background: T.pop, ...(w > 0 ? { left: x } : { right: SW - x }) }} />
  );
  const reveal = (text: string, size: string, color: string, delay: number, track: number, style: CSSProperties) => {
    if (!text) return null;
    const a = eOut(prog(t, at + delay + v.delay(2), 0.65));
    return (
      <div style={{ position: "absolute", overflow: "hidden", whiteSpace: "nowrap", font: size, color, letterSpacing: `${f2(track + v.tracking)}em`, opacity: f2(1 - gone), ...style }}>
        <div style={{ transform: `translateY(${f2((1 - a) * 112)}%)` }}>{text}</div>
      </div>
    );
  };
  const nameSize = (avail: number, base: number) => Math.floor(Math.min(base * titleK, avail / Math.max(1, proTextW(name, 1))));
  const sway = Math.sin((t / 16 + v.phase) * Math.PI * 2) * 5 * v.swayDir;

  let deco;
  if (layout === "caption") {
    const y = g.y + g.h + 24;
    const size = nameSize(role ? g.w * 0.5 : g.w, vertical ? 46 : 36);
    deco = (
      <>
        {edge(right ? g.x + g.w : g.x, y, right ? -g.w : g.w)}
        {reveal(name, `500 ${size}px/1.3 ${titleFont(look)}`, T.ink, 0.25, 0.02, { left: g.x, top: y + 14 })}
        {reveal(role, `400 ${proFit(role, Math.round((vertical ? 30 : 25) * itemK), g.w * 0.46)}px/1.7 ${SANS}`, T.sub, 0.4, 0.06, { right: SW - g.x - g.w, top: y + 18 })}
      </>
    );
  } else if (layout === "seal") {
    const cx = g.x + g.w / 2, cy = g.y + g.h / 2, R = g.w / 2 + 16;
    const from = right ? 270 : 90;
    const sweep = eOut(prog(t, at - 0.05 + v.delay(1), 1.1)) * (1 - gone);
    const start = cx + dir * R;
    const avail = right ? start - 90 : SW - start - (vertical ? 150 : 90);
    const reach = Math.min(avail, name || role ? Math.max(proTextW(name, nameSize(avail, vertical ? 60 : 58)), proTextW(role, 28, 0.06)) + 60 : 120);
    const textAt = start + dir * 34;
    const side = right ? { right: SW - textAt } : { left: textAt };
    deco = (
      <>
        <svg width={SW} height={vertical ? 1920 : 1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {sweep > 0.002 && <path d={arcPath(cx, cy, R, from, from + 356 * sweep)} fill="none" stroke={T.pop} strokeWidth={v.rule} />}
        </svg>
        {edge(start, cy - v.rule / 2, dir * reach)}
        {reveal(name, `500 ${nameSize(avail - 34, vertical ? 60 : 58)}px/1.25 ${titleFont(look)}`, T.ink, 0.35, 0.02, { ...side, bottom: (vertical ? 1920 : 1080) - cy + 14, transform: `translateX(${f2(sway)}px)` })}
        {reveal(role, `400 ${proFit(role, Math.round((vertical ? 30 : 28) * itemK), avail - 34)}px/1.5 ${SANS}`, T.sub, 0.5, 0.06, { ...side, top: cy + 16, transform: `translateX(${f2(sway)}px)` })}
      </>
    );
  } else {
    const y = g.y + g.h + 14;
    const start = right ? g.x + g.w + 44 : g.x - 44;
    const inner = right ? g.x - 36 : g.x + g.w + 36;
    const avail = right ? inner - 60 : SW - inner - (vertical ? 150 : 660);
    const size = nameSize(avail, vertical ? 66 : 66);
    const reach = g.w + 44 + 36 + (name || role ? Math.min(avail, Math.max(proTextW(name, size), proTextW(role, 28, 0.06)) + 40) : 110);
    const side = right ? { right: SW - inner } : { left: inner };
    deco = (
      <>
        {edge(start, y, dir * reach)}
        {reveal(name, `500 ${size}px/1.25 ${titleFont(look)}`, T.ink, 0.3, 0.02, { ...side, bottom: (vertical ? 1920 : 1080) - y + 12, transform: `translateX(${f2(sway)}px)` })}
        {reveal(role, `400 ${proFit(role, Math.round((vertical ? 30 : 28) * itemK), avail)}px/1.6 ${SANS}`, T.sub, 0.45, 0.06, { ...side, top: y + 14, transform: `translateX(${f2(sway)}px)` })}
      </>
    );
  }
  const lift = cl((1 - g.w / SW) * 3);
  return <ProCamLayer params={params} g={g} t={t} bg={T.bg} ink={T.ink} lift={lift} gone={gone}>{deco}</ProCamLayer>;
}

export const proPipDef: EffectDef<ProPipParams> = {
  id: "pro-pip",
  hideControls: ["material"],
  fn: "camera",
  addedAt: "2026-11-01",
  name: "ProPip",
  description: "落款画中画 · 人缩成小窗,细线从窗口走出,署名像文章落款一样揭出,内容让出主位",
  tags: ["取景重构"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  ...proCamDef(box, "pro-pip", LAYOUTS),
  demo: { note: DEMO_NOTE, role: "执业方向 · 所在机构" },
  defaults: { ...CAM_DEFAULTS, side: "left", note: "", role: "", ...proDefaults("tone") },
  controls: [
    ...proControls("tone", [{ label: "竖窗站在线上", value: "sign" }, { label: "横窗像配图", value: "caption" }, { label: "圆窗加细环", value: "seal" }]),
    ...CAM_CONTROLS,
    { key: "side", label: "放在哪边", type: "select", options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }] },
    { key: "size", label: "窗宽(0 = 按版式)", type: "range", min: 0, max: 1000, step: 10, unit: "px" },
  ],
  Component: ProPip,
};

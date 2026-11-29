import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { stageSize, useStageRatio } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { CAM_CONTROLS, CAM_DEFAULTS, ProCamLayer, SANS, avatarLayout, cl, eInOut, eOut, f2, mediaControl, prog, proCamAt, proCamDef, PRO_CAM_CUES, proControls, proDefaults, proFit, proFitBox, proTone, titleFont, useMediaRatio, usePro, useProCam, type ProCamLayout, type ProCamParams, type ProCommon } from "./libraryKit";

export interface ProSplitParams extends ProCommon, ProCamParams {
  /** 约定内容:视频、两行字、小字 */
  img: string;
  line1: string;
  line2: string;
  /** 这张卡自己的:人占多少、分界线微调、素材怎么放 */
  split: string;
  splitDX: number;
  fit: "whole" | "fill";
}

const LAYOUTS = ["push", "slant", "slab"] as const;
const IS_EXPORT = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("export") === "1";
/** 导出没有口播视频时人动不了,分屏只占脸外面这一块,不盖人 */
const noCam = (p: Record<string, unknown>) => IS_EXPORT && !p.camSrc;
const SLANT = 110;

const box: ProCamLayout = (p, ratio) => {
  const { w: SW, h: SH } = stageSize(ratio);
  if (noCam(p)) return { x: 0, y: 0, w: SW, h: SH, r: 0, float: false };
  const v = ratio === "v";
  const layout = avatarLayout(p, LAYOUTS);
  const right = String(p.side ?? "").includes("right");
  const full = v ? SH : SW;
  const pct = layout === "slab" ? Math.min(Number(p.split) || 0.5, 0.34) : Number(p.split) || 0.5;
  const raw = full * pct + (Number(p.splitDX) || 0) * (!v && right ? -1 : 1) * (v ? -1 : 1);
  const span = Math.round(Math.max(full * 0.26, Math.min(full * 0.72, raw))) + (layout === "slant" ? SLANT : 0);
  if (v) return { x: 0, y: SH - span, w: SW, h: span, r: 0, float: false };
  return { x: right ? SW - span : 0, y: 0, w: span, h: SH, r: 0, float: false };
};

/**
 * 分屏:一条分界线把人推到一边,视频占另一边。素材默认完整显示,手机竖屏不裁。
 * 版式:竖直分界 / 斜切分界 / 人收成窄条,视频当主角。
 * 导出没有口播视频时人动不了,视频只占脸外面的一块,不盖人。
 */
function ProSplit({ params, playToken }: EffectProps<ProSplitParams>) {
  const vertical = useStageRatio() === "v";
  const ratio = vertical ? "v" : "h";
  const k = usePro(params, "pro-split", LAYOUTS, playToken, PRO_CAM_CUES);
  const { t, look, tone, v, layout, titleK, itemK } = k;
  const T = proTone(tone, look);
  const font = titleFont(look);
  const SW = vertical ? 1080 : 1920, SH = vertical ? 1920 : 1080;
  const { g, at, gone } = useProCam(params, k, box);
  const rest = proCamAt(params as unknown as Record<string, unknown>, ratio, Infinity, Infinity, box);
  const held = noCam(params as unknown as Record<string, unknown>);
  const right = !vertical && String(params.side ?? "").includes("right");
  const out = eInOut(k.exit(0.55));
  const openK = eInOut(prog(t, 0.12, 0.8));
  const sl = layout === "slant" && !held ? SLANT : 0;
  // 这一刻的分界位置:跟着人的窗口走,人收多少,视频就占多少
  const heldSpan = (vertical ? 880 : 670) * openK * (1 - out);
  const edge = held
    ? vertical ? heldSpan : right ? heldSpan : SW - heldSpan
    : vertical ? g.y : right ? g.x : g.x + g.w;
  const edgeRest = held ? (vertical ? 880 : right ? 670 : SW - 670) : vertical ? rest.y : right ? rest.x : rest.x + rest.w;
  // 面板静止时的大小,里面的东西按这个摆,分界线移动时是「揭开」不是「挤压」
  const panel = vertical ? { x: 0, y: 0, w: SW, h: edgeRest } : right ? { x: 0, y: 0, w: edgeRest, h: SH } : { x: edgeRest, y: 0, w: SW - edgeRest, h: SH };
  const inset = 56;
  const hasText = !!(params.line1 || params.line2 || params.note);
  const px1 = Math.round((vertical ? 66 : layout === "slab" ? 72 : 60) * titleK);
  const textH = hasText ? (params.line1 ? px1 * 1.3 : 0) + (params.line2 ? 54 * itemK : 0) + (params.note ? 40 * itemK : 0) + 34 : 0;
  const top = vertical ? 170 : 56;
  const bottomGap = vertical ? 50 : 56;
  const media = useMediaRatio(params.img);
  const fitFill = params.fit === "fill";
  const boxW = panel.w - inset * 2, boxH = panel.h - top - bottomGap - textH;
  const fitted = proFitBox(media.ratio, boxW, boxH);
  const W = fitFill ? boxW : fitted.w, H = fitFill ? boxH : fitted.h;
  const vx = panel.x + (panel.w - W) / 2;
  const vy = top + (boxH - H) / 2;
  const reveal = eOut(prog(t, at - 0.3 + v.delay(1), 0.8)) * (1 - gone) * (1 - out);
  const draw = (held ? openK : eOut(prog(t, 0.12, 0.9))) * (1 - gone) * (1 - out);
  const rule = Math.max(2, v.rule);
  const lift = `translateY(${f2((1 - reveal) * 26)}px)`;
  // 斜边只往人这边切,不会在人和面板之间露缝
  const clip = vertical
    ? `polygon(0 0,100% 0,100% ${f2(edge)}px,0 ${f2(edge + sl)}px)`
    : right
      ? `polygon(0 0,${f2(edge)}px 0,${f2(edge + sl)}px 100%,0 100%)`
      : `polygon(${f2(edge)}px 0,100% 0,100% 100%,${f2(edge - sl)}px 100%)`;
  const line: CSSProperties = vertical
    ? { position: "absolute", left: 0, top: edge + sl, width: Math.hypot(SW, sl) * draw, height: rule, background: T.pop, transformOrigin: "0 0", transform: sl ? `rotate(${f2((Math.atan2(-sl, SW) * 180) / Math.PI)}deg)` : undefined }
    : { position: "absolute", top: 0, left: edge - rule / 2, width: rule, height: Math.hypot(SH, sl) * draw, background: T.pop, transformOrigin: "50% 0", transform: sl ? `rotate(${f2((Math.atan2(right ? -sl : sl, SH) * 180) / Math.PI)}deg)` : undefined };
  const row = (text: string | undefined, f: string, color: string, delay: number, mt: number) => text && (
    <div className="pro-mask-line" style={{ font: f, color, marginTop: mt, textAlign: "left" }}><div style={{ transform: `translateY(${f2((1 - eOut(prog(t, at + delay + v.delay(2), 0.6))) * 104)}%)` }}>{text}</div></div>
  );
  const room = panel.w - inset * 2;
  return (
    <ProCamLayer params={{ ...params, ground: held ? "none" : params.ground }} g={g} t={t} bg={T.bg} ink={T.ink} lift={0} gone={gone} drag={false}>
      <div style={{ position: "absolute", inset: 0, background: T.bg, clipPath: clip, overflow: "hidden" }}>
        <div {...media.bind} style={{ position: "absolute", left: vx, top: vy, width: W, height: H, overflow: "hidden", boxShadow: params.img ? `0 22px 60px rgba(0,0,0,${f2(0.3 * reveal)})` : undefined, outline: params.img ? undefined : `2px solid color-mix(in srgb,${T.acc} 35%,transparent)`, outlineOffset: -2, opacity: f2(cl(reveal * 2)), transform: lift }}>
          {params.img && <div style={{ position: "absolute", inset: 0, transform: `scale(${f2(1.07 - 0.07 * reveal)})` }}><MediaImg className={fitFill ? "pro-media" : "pro-media pro-whole"} src={params.img} tStart={params.__start ?? 0} /></div>}
        </div>
        {hasText && (
          <div style={{ position: "absolute", left: panel.x + inset, bottom: SH - panel.h + bottomGap, width: room, opacity: f2(1 - gone) }}>
            {row(params.line1, `600 ${proFit(params.line1, px1, room, 0.42)}px/1.3 ${font}`, T.ink, 0.1, 0)}
            {row(params.line2, `400 ${proFit(params.line2, Math.round(36 * itemK), room, 0.5)}px/1.45 ${SANS}`, T.sub, 0.22, 4)}
            {row(params.note, `400 ${proFit(params.note, Math.round((vertical ? 32 : 24) * itemK), room, 0.55)}px/1.5 ${SANS}`, T.sub, 0.32, 4)}
          </div>
        )}
      </div>
      <div style={line} />
      {!IS_EXPORT && (
        <div data-drag-x={vertical ? undefined : "splitDX"} data-drag-y={vertical ? "splitDX" : undefined} title="拖动改比例" style={vertical ? { position: "absolute", left: 0, right: 0, top: edge - 16, height: 32, pointerEvents: "auto", cursor: "ns-resize" } : { position: "absolute", top: 0, bottom: 0, left: edge - 16, width: 32, pointerEvents: "auto", cursor: "ew-resize" }} />
      )}
    </ProCamLayer>
  );
}

export const proSplitDef: EffectDef<ProSplitParams> = {
  id: "pro-split",
  hideControls: ["material",  "shape"],
  fn: "video",
  addedAt: "2026-11-01",
  name: "ProSplit",
  description: "分屏 · 分界线把人推到一边,视频占另一边,素材完整显示;可斜切分界,或人收成窄条",
  tags: ["取景重构"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  ...proCamDef(box, "pro-split", LAYOUTS),
  demo: { line1: "一边是人，一边是素材", line2: "换成你要放的视频" },
  defaults: { ...CAM_DEFAULTS, img: "", line1: "", line2: "", note: "", side: "left", split: "0.5", splitDX: 0, fit: "whole", ...proDefaults("tone") },
  controls: [
    ...proControls("tone", [{ label: "竖直分界", value: "push" }, { label: "斜切分界", value: "slant" }, { label: "人收成窄条", value: "slab" }]),
    mediaControl("img", "视频(或图片)"),
    { key: "line1", label: "第一行(可空)", type: "text" },
    { key: "line2", label: "第二行(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    { key: "fit", label: "素材怎么放", type: "select", options: [{ label: "完整显示,不裁", value: "whole" }, { label: "铺满,可能裁边", value: "fill" }] },
    { key: "side", label: "人在哪边(竖版在下)", type: "select", options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }] },
    { key: "split", label: "人占多少", type: "select", options: [{ label: "一半", value: "0.5" }, { label: "黄金比例 0.382", value: "0.382" }, { label: "三分之一", value: "0.333" }, { label: "黄金比例 0.618", value: "0.618" }] },
    { key: "splitDX", label: "分界线微调(也可直接拖)", type: "range", min: -500, max: 500, step: 1, unit: "px" },
    ...CAM_CONTROLS.filter((c) => c.key !== "note" && c.key !== "role"),
  ],
  Component: ProSplit,
};

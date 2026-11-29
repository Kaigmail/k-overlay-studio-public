import type { CSSProperties } from "react";
import { FxVideo } from "../MediaImg";
import { pipShrinkClock, pipShrinkProgress } from "../libraryCamGeom";
import { camFocus } from "../../stageAvoid";
import { IS_EXPORT, cl, eCam, eOut, f2, mix, prog, type FinKit } from "./kit";

/**
 * 运镜三张卡的公共件。动法直接用 camGeom 的时钟和缓动:满屏收进窗、结尾放回满屏,
 * 并赶在编辑台最后的整卡淡出前走完。卡片导出和画布预览调同一个几何函数。
 */

export const FIN_CAM_DEFAULTS = { camSrc: "", side: "left", size: 100, camDX: 0, camDY: 0 };
export const FIN_CAM_MS = 850;
const camSrcControl = { key: "camSrc", label: "口播视频(留空导出用全局口播)", type: "text" as const };
export const finCamControls = (sizeLabel: string) => [
  camSrcControl,
  { key: "side", label: "人放在哪一侧", type: "select" as const, presetRole: "style" as const, options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }] },
  { key: "size", label: sizeLabel, type: "range" as const, min: 60, max: 140, step: 5, unit: "%", presetRole: "style" as const },
  { key: "camDX", label: "窗水平微调(画布上也能拖)", type: "range" as const, min: -1920, max: 1920, step: 1, unit: "px", presetRole: "style" as const },
  { key: "camDY", label: "窗垂直微调(画布上也能拖)", type: "range" as const, min: -1920, max: 1920, step: 1, unit: "px", presetRole: "style" as const },
];

export const stageOf = (ratio: "h" | "v" | "4:3") => ({ W: ratio === "v" ? 1080 : ratio === "4:3" ? 1440 : 1920, H: ratio === "v" ? 1920 : 1080 });
/** 0 = 满屏,1 = 落位 */
export const finCamK = (el: number, total: number) => {
  const { elapsed, remaining } = pipShrinkClock(el, 0, total);
  return pipShrinkProgress({ shrinkMs: FIN_CAM_MS }, elapsed, remaining);
};
/** 内容的进退:人落位之后才出来,人开始放回满屏之前先走。rt = 真实秒,退场跟着人走,不跟动画速度 */
export const finCamShow = (t: number, D: number, at: number, rt = t) =>
  eOut(prog(t, at, 0.6)) * (Number.isFinite(D) ? 1 - eCam(prog(rt, D - 1.75, 0.55)) : 1);
/** 运镜卡的「动画速度」:内容出来那一刻是卡点,卡尾从内容退场前算起按原速(人放回满屏前内容要先走完) */
export const finCamSpeed = (at: number) => ({ cues: [at], tail: 1.8 });

export interface CamBox { x: number; y: number; w: number; h: number; r: number; mask?: string }
export const lerpBox = (b: CamBox, W: number, H: number, k: number): CamBox => ({
  x: mix(0, b.x, k), y: mix(0, b.y, k), w: mix(W, b.w, k), h: mix(H, b.h, k), r: mix(0, b.r, k), mask: b.mask,
});
export const clampBox = (b: CamBox, W: number, H: number): CamBox => ({ ...b, x: Math.max(0, Math.min(W - b.w, b.x)), y: Math.max(0, Math.min(H - b.h, b.y)) });
export const camOff = (p: Record<string, unknown>) => ({ dx: Number(p.camDX) || 0, dy: Number(p.camDY) || 0 });
export const camSize = (p: Record<string, unknown>) => Math.max(0.6, Math.min(1.4, (Number(p.size) || 100) / 100));

/** 人在窗里怎么取景:脸摆好,下巴不被切。预览(pipAt 的 pos)和导出同一个函数 */
export const camPos = (g: { x: number; y: number; w: number; h: number }, W: number, H: number) => camFocus(g, { w: W, h: H }, {}).pos;

/** 导出时卡里自己画真口播;预览时口播由画布按 def.pipAt 挪过来,这里只留拖动把手 */
export function FinCamVideo({ g, src, drag = true, k, pos }: { g: CamBox; src?: string; drag?: boolean; k: number; pos?: string }) {
  const box: CSSProperties = { left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r };
  if (IS_EXPORT) return src ? <FxVideo className="fin-cam" src={src} tStart={0} style={{ ...box, ...(pos ? { objectPosition: pos } : {}), ...(g.mask ? { maskImage: g.mask, WebkitMaskImage: g.mask } : {}) }} /> : null;
  return drag && k > 0.9 ? <div className="fin-piphandle" data-drag-x="camDX" data-drag-y="camDY" style={box} /> : null;
}

/** 窗口四角的小折线 */
export function FinBrackets({ g, kit, opacity, len = 34, gap = 10 }: { g: CamBox; kit: FinKit; opacity: number; len?: number; gap?: number }) {
  const x0 = -gap, y0 = -gap, x1 = g.w + gap, y1 = g.h + gap;
  const d = `M${x0} ${y0 + len}V${y0}H${x0 + len}M${x1 - len} ${y0}H${x1}V${y0 + len}M${x1} ${y1 - len}V${y1}H${x1 - len}M${x0 + len} ${y1}H${x0}V${y1 - len}`;
  return (
    <svg width={g.w} height={g.h} style={{ position: "absolute", left: g.x, top: g.y, zIndex: 8, overflow: "visible", opacity: f2(opacity), pointerEvents: "none" }}>
      <path d={d} fill="none" style={{ stroke: kit.line, strokeWidth: 2 }} />
    </svg>
  );
}

export const finClock = (s: number) => `${String(Math.floor(Math.max(0, s) / 60)).padStart(2, "0")}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;
export { cl };

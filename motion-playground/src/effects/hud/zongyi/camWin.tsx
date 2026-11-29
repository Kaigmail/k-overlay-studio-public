import type { CSSProperties } from "react";
import { FxVideo } from "../MediaImg";
import { f2 } from "./kit";

/**
 * 运镜卡共用:口播窗的几何由卡自己的纯函数算(def.pipAt 和卡里都调它),这里只负责把它画出来。
 * 预览时口播是舞台上那条真视频,压在卡的装饰之上;导出时这里烤进透明层。所以卡的装饰一律别画在窗上。
 */
export interface CamWinGeom {
  x: number; y: number; w: number; h: number; r: number;
  mask?: string; rot?: number; focus?: string;
}
const IS_EXPORT = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("export") === "1";

export function CamWin({ src, g }: { src?: string; g: CamWinGeom }) {
  if (!IS_EXPORT || !src) return null;
  const style: CSSProperties = {
    left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r,
    maskImage: g.mask, WebkitMaskImage: g.mask, objectPosition: g.focus,
    transform: g.rot ? `rotate(${f2(g.rot)}deg)` : undefined,
  };
  return <FxVideo className="zy-av-cam" src={src} tStart={0} style={style} />;
}

/** 预览里真人是画布的兄弟节点,事件冒不到卡上:盖一层透明热区,拖它写回 camDX / camDY。导出不要 */
export function CamDrag({ g }: { g: CamWinGeom }) {
  if (IS_EXPORT) return null;
  return <div className="zy-cam-drag" data-drag-x="camDX" data-drag-y="camDY" title="拖拽人物窗口" style={{ left: g.x, top: g.y, width: g.w, height: g.h }} />;
}

/** 卡长太短时把进退场压进卡长里 */
export const span = (total: number, want: number) => Math.min(want, Math.max(0.05, total * 0.3));
/** 面板上运镜卡都有的几项 */
export const CAM_CONTROLS = [
  { key: "camSrc", label: "口播视频(空 = 用工程的口播)", type: "text" as const },
  { key: "camDX", label: "人物窗 · 横移(也可直接拖)", type: "range" as const, min: -1600, max: 1600, step: 1, unit: "px" },
  { key: "camDY", label: "人物窗 · 纵移", type: "range" as const, min: -1600, max: 1600, step: 1, unit: "px" },
  { key: "focusX", label: "人像取景(左右)", type: "range" as const, min: 0, max: 100, step: 1, unit: "%" },
  { key: "camShape", label: "口播是横拍还是竖拍(取景和躲脸靠它)", type: "select" as const, options: [{ label: "和画幅一样", value: "" }, { label: "横拍", value: "wide" }, { label: "竖拍", value: "tall" }] },
];
export const CAM_DEFAULTS = { camSrc: "", camDX: 0, camDY: 0, focusX: 50, camShape: "" };
export interface CamParams { camSrc: string; camDX: number; camDY: number; focusX: number; camShape: string }

import type { Control } from "../types";
import { OFFSET_CONTROLS } from "../hud/accent";

export type DoodleComponent = "stickman" | "arrow" | "circle" | "icon" | "process" | "speech" | "relationship" | "before-after" | "scene";
export interface DoodleParams {
  variant: string; title: string; text: string; labels: string;
  position: string; scale: number; rotation: number; opacity: number;
  duration: number; easing: string; color: string; accentColor: string;
  fontSize: number; entrance: string; exit: string; paper: boolean; showTitle: boolean;
  offsetX: number; offsetY: number; __t?: number; __start?: number; __end?: number;
  __minimalMode?: boolean;
  arrowX1?: number; arrowY1?: number; arrowX2?: number; arrowY2?: number;
}
export const DOODLE_DEFAULTS = {
  position: "center", scale: 1, rotation: 0, opacity: 1, duration: 6,
  easing: "soft", color: "#26384b", accentColor: "#e56550", fontSize: 32,
  entrance: "draw", exit: "fade", paper: true, showTitle: true, offsetX: 0, offsetY: 0,
};
export const DOODLE_CONTROLS: Control[] = [
  { key: "title", label: "标题", type: "text" },
  { key: "text", label: "说明 / 气泡文字", type: "text" },
  { key: "labels", label: "节点 / 人物 / 前后文案（用 | 分隔，最多 4 项）", type: "text" },
  { key: "duration", label: "单卡演示时长（编辑台跟随卡片起止）", type: "range", min: 2, max: 30, step: 0.5, unit: "秒" },
  { key: "entrance", label: "入场", type: "select", options: [
    { label: "逐笔画出", value: "draw" }, { label: "轻弹出现", value: "pop" }, { label: "淡入", value: "fade" }] },
  { key: "exit", label: "退场", type: "select", options: [
    { label: "淡出", value: "fade" }, { label: "擦去线条", value: "erase" }, { label: "保留到结束", value: "none" }] },
  { key: "easing", label: "缓动", type: "select", options: [
    { label: "柔和", value: "soft" }, { label: "轻弹", value: "spring" }] },
  { key: "color", label: "画笔 / 文字颜色", type: "color" },
  { key: "accentColor", label: "强调色", type: "color" },
  { key: "paper", label: "暖白纸张底板", type: "toggle" },
  { key: "showTitle", label: "显示标题与页眉（关闭可作独立标注）", type: "toggle" },
  { key: "fontSize", label: "文字大小", type: "range", min: 20, max: 44, step: 1, unit: "px" },
  { key: "rotation", label: "旋转", type: "range", min: -25, max: 25, step: 1, unit: "°" },
  { key: "opacity", label: "不透明度", type: "range", min: 0.1, max: 1, step: 0.05 },
  { key: "position", label: "落位", type: "select", options: [
    { label: "居中", value: "center" }, { label: "左侧", value: "left" }, { label: "右侧", value: "right" },
    { label: "顶部", value: "top" }, { label: "底部", value: "bottom" }] },
  ...OFFSET_CONTROLS,
];

/** 同一参数协议，各组件只显示实际使用的内容字段。 */
export function doodleControls(component: DoodleComponent): Control[] {
  const text = !["arrow", "process", "before-after"].includes(component);
  const labels = ["arrow", "process", "relationship", "before-after", "scene"].includes(component);
  return DOODLE_CONTROLS.filter(c => (c.key !== "text" || text) && (c.key !== "labels" || labels));
}

import type { Control } from "../types";
import { OFFSET_CONTROLS } from "../hud/accent";

export interface PackParams {
  title: string; subtitle: string; label: string; keyword: string; number: string; items: string;
  variant: string; color: string; accentColor: string; background: string;
  fontSize: number; position: string; offsetX: number; offsetY: number; scale: number;
  entrance: string; exit: string; duration: number; stagger: number; motion: number;
  decoration: boolean; surface: boolean; opacity: number; blur: number; glassAlpha: number; radius: number;
  rotation: number; easing: string; borderRadius?: number;
  img1: string; img2: string; progress: number; texture: number; depth: number;
  scoreMax?: number; starMode?: "score" | "decorative";
  countdownBeatSec?: number;
  imageFit?: "cover" | "contain"; focusX?: number; focusY?: number;
  stepStates?: string; stepTimes?: string; formulaOperators?: string; pros?: string; cons?: string;
  __t?: number; __start?: number; __end?: number; __minimalMode?: boolean;
}
export const PACK_DEFAULTS = {
  title: "让重点被看见", subtitle: "把复杂想法，表达清楚。", label: "INSIGHT", keyword: "重点", number: "01",
  items: "清晰表达|保持专注|持续行动", variant: "default",
  color: "#f6f5ef", accentColor: "#dfff60", background: "#17191d", fontSize: 82,
  position: "center", offsetX: 0, offsetY: 0, scale: 1,
  entrance: "signature", exit: "fade", duration: 6, stagger: .065, motion: 1,
  decoration: true, surface: true, opacity: 1, blur: 24, glassAlpha: .22, radius: 36,
  rotation: 0, easing: "soft", img1: "", img2: "", progress: 76, texture: .25, depth: 12,
  imageFit: "cover" as const, focusX: 50, focusY: 50,
};

const CONTENT: Control[] = [
  { key: "title", label: "主文字", type: "textarea", rows: 2 },
  { key: "subtitle", label: "副标题 / 来源", type: "text" },
  { key: "label", label: "小标签", type: "text" },
  { key: "keyword", label: "重点词（主文字中的原词）", type: "text" },
  { key: "number", label: "编号 / 数值", type: "text" },
  { key: "items", label: "条目（用 | 分隔，最多 4 项）", type: "text" },
  { key: "img1", label: "照片 / 画面 1", type: "text" },
  { key: "img2", label: "照片 / 画面 2", type: "text" },
  { key: "progress", label: "进度 / 比例", type: "range", min: 0, max: 100, step: 1, unit: "%" },
  { key: "texture", label: "颗粒 / 纹理强度", type: "range", min: 0, max: 1, step: .05 },
  { key: "depth", label: "立体深度", type: "range", min: 2, max: 28, step: 1, unit: "px" },
];
export function packControls(pack: string, fields: string[], variants: { label: string; value: string }[]): Control[] {
  return [
    { key: "variant", label: "组件变体", type: "select", options: variants },
    ...CONTENT.filter(c => fields.includes(c.key)),
    ...(fields.some(field => /^img\d$/.test(field)) ? [
      { key: "imageFit", label: "图片显示方式", type: "select", options: [{ label: "填满裁切", value: "cover" }, { label: "完整显示", value: "contain" }] } as Control,
      { key: "focusX", label: "裁切焦点横向", type: "range", min: 0, max: 100, step: 1, unit: "%" } as Control,
      { key: "focusY", label: "裁切焦点纵向", type: "range", min: 0, max: 100, step: 1, unit: "%" } as Control,
    ] : []),
    { key: "entrance", label: "入场", type: "select", options: [
      { label: "风格默认动作", value: "signature" }, { label: "柔和淡入", value: "fade" }, { label: "向上浮入", value: "rise" }] },
    { key: "exit", label: "退场", type: "select", options: [
      { label: "淡出", value: "fade" }, { label: "滑出", value: "slide" }, { label: "收缩", value: "shrink" }] },
    { key: "duration", label: "单卡演示时长（编辑台以起止为准）", type: "range", min: 2, max: 30, step: .5, unit: "s" },
    ...(pack === "kinetic" ? [{ key: "stagger", label: "逐字间隔", type: "range", min: .02, max: .2, step: .01, unit: "s" } as Control] : []),
    { key: "motion", label: "动作幅度", type: "range", min: 0, max: 1.5, step: .1 },
    { key: "easing", label: "缓动", type: "select", options: [
      { label: "柔和", value: "soft" }, { label: "利落", value: "snappy" }, { label: "弹性", value: "spring" }] },
    { key: "rotation", label: "旋转", type: "range", min: -25, max: 25, step: 1, unit: "°" },
    { key: "fontSize", label: "主文字大小", type: "range", min: 28, max: 130, step: 1, unit: "px" },
    { key: "color", label: "文字颜色", type: "color" },
    { key: "accentColor", label: "强调色", type: "color" },
    { key: "background", label: "底板色", type: "color" },
    { key: "surface", label: "显示底板", type: "toggle" },
    { key: "decoration", label: "显示装饰", type: "toggle" },
    { key: "opacity", label: "不透明度", type: "range", min: .1, max: 1, step: .05 },
    ...(pack === "liquid-glass" ? [
      { key: "blur", label: "背景模糊", type: "range", min: 0, max: 60, step: 1, unit: "px" } as Control,
      { key: "glassAlpha", label: "玻璃底色浓度", type: "range", min: .05, max: 1, step: .05 } as Control,
      { key: "radius", label: "圆角", type: "range", min: 12, max: 60, step: 1, unit: "px" } as Control,
    ] : []),
    ...(["ui-notes", "scrapbook", "brutalist", "retro-digital", "cinematic", "tactile-3d", "variety", "cyberpunk"].includes(pack) ? [
      { key: "borderRadius", label: "圆角", type: "range", min: 0, max: 64, step: 1, unit: "px" } as Control,
    ] : []),
    { key: "position", label: "落位", type: "select", options: [
      { label: "居中", value: "center" }, { label: "左侧", value: "left" }, { label: "右侧", value: "right" },
      { label: "顶部", value: "top" }, { label: "底部", value: "bottom" }] },
    ...OFFSET_CONTROLS,
  ];
}

export const splitItems = (items: string) => items.split("|").map(s => s.trim()).filter(Boolean).slice(0, 4);

/** Preserve the number the editor supplied; a percent sign is a unit, not a clamp. */
export function parseDataItems(items: string) {
  return splitItems(items).map(item => {
    const colon = item.search(/[:：]/);
    if (colon < 0) return { label: item, value: null, unit: "" };
    const label = item.slice(0, colon).trim();
    const raw = item.slice(colon + 1).trim();
    const match = raw.match(/^([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*(%)?$/);
    if (!match || !label) return { label: label || item, value: null, unit: "", invalid: true };
    return { label, value: Number(match[1].replaceAll(",", "")), unit: match[2] ?? "" };
  });
}

export function stepState(params: PackParams, index: number, time: number, autoAt: number) {
  const state = (params.stepStates ?? "").split("|")[index]?.trim() ?? "auto";
  if (state === "done" || state === "pending" || state === "skip") return state;
  const entered = Number((params.stepTimes ?? "").split("|")[index]);
  const start = Number.isFinite(entered) && (params.stepTimes ?? "").split("|")[index]?.trim() ? entered : autoAt;
  return time >= start ? "done" : "pending";
}

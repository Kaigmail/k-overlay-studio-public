import type { EffectDef } from "../types";
import { DoodleArt } from "./shared";
import { DOODLE_DEFAULTS, doodleControls, type DoodleParams } from "./params";

export const doodleArrowDef: EffectDef<DoodleParams> = {

  id: "doodle-arrow", name: "手绘箭头",
  addedAt: "2026-09-30",
  description: "手绘箭头 · 因果、方向与相互作用",
  selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "doodle", component: "arrow",
    variants: [{"label":"直线箭头","value":"straight"},{"label":"弧线箭头","value":"curved"},{"label":"双向箭头","value":"both"}],
    semanticHints: ["所以","导致","指向"] },
  defaults: {
    ...DOODLE_DEFAULTS, variant: "straight",
    title: "把关系讲清楚", text: "从原因到结果", labels: "一个动作|一个变化",
    arrowX1: 210, arrowY1: 270, arrowX2: 690, arrowY2: 266,
  },
  controls: [
    { key: "variant", label: "组件变体", type: "select", options: [{"label":"直线箭头","value":"straight"},{"label":"弧线箭头","value":"curved"},{"label":"双向箭头","value":"both"}] },
    ...doodleControls("arrow"),
    { key: "arrowX1", label: "箭头起点 X", type: "range", min: 0, max: 900, step: 1, unit: "px" },
    { key: "arrowY1", label: "箭头起点 Y", type: "range", min: 0, max: 520, step: 1, unit: "px" },
    { key: "arrowX2", label: "箭头终点 X", type: "range", min: 0, max: 900, step: 1, unit: "px" },
    { key: "arrowY2", label: "箭头终点 Y", type: "range", min: 0, max: 520, step: 1, unit: "px" },
  ],
  Component: (props) => <DoodleArt component="arrow" {...props} />,
};

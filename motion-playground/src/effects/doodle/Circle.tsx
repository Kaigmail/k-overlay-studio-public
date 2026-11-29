import type { EffectDef } from "../types";
import { DoodleArt } from "./shared";
import { DOODLE_DEFAULTS, doodleControls, type DoodleParams } from "./params";

export const doodleCircleDef: EffectDef<DoodleParams> = {

  id: "doodle-circle", name: "圈重点",
  addedAt: "2026-09-30",
  description: "圈重点 · 圈选、下划线与框选",
  selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "doodle", component: "circle",
    variants: [{"label":"手绘圆圈","value":"oval"},{"label":"双笔下划线","value":"underline"},{"label":"手绘方框","value":"box"}],
    semanticHints: ["重点","关键","注意"] },
  defaults: {
    ...DOODLE_DEFAULTS, variant: "oval",
    title: "只记住这一点", text: "先做一小步", labels: "重点|行动",
  },
  controls: [
    { key: "variant", label: "组件变体", type: "select", options: [{"label":"手绘圆圈","value":"oval"},{"label":"双笔下划线","value":"underline"},{"label":"手绘方框","value":"box"}] },
    ...doodleControls("circle"),
  ],
  Component: (props) => <DoodleArt component="circle" {...props} />,
};

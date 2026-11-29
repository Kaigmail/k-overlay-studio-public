import type { EffectDef } from "../types";
import { DoodleArt } from "./shared";
import { DOODLE_DEFAULTS, doodleControls, type DoodleParams } from "./params";

export const doodleStickmanDef: EffectDef<DoodleParams> = {

  id: "doodle-stickman", name: "手绘人物",
  addedAt: "2026-09-30",
  description: "手绘人物 · 思考、情绪与行动",
  selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "doodle", component: "stickman",
    variants: [{"label":"思考火柴人","value":"thinking"},{"label":"欢呼火柴人","value":"celebrate"},{"label":"手绘人物","value":"character"}],
    semanticHints: ["困惑","情绪","庆祝"] },
  defaults: {
    ...DOODLE_DEFAULTS, variant: "thinking",
    title: "想法是怎样出现的", text: "换个角度试试看", labels: "我|新的想法",
  },
  controls: [
    { key: "variant", label: "组件变体", type: "select", options: [{"label":"思考火柴人","value":"thinking"},{"label":"欢呼火柴人","value":"celebrate"},{"label":"手绘人物","value":"character"}] },
    ...doodleControls("stickman"),
  ],
  Component: (props) => <DoodleArt component="stickman" {...props} />,
};

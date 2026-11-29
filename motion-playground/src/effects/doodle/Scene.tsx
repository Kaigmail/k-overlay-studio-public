import type { EffectDef } from "../types";
import { DoodleArt } from "./shared";
import { DOODLE_DEFAULTS, doodleControls, type DoodleParams } from "./params";

export const doodleSceneDef: EffectDef<DoodleParams> = {

  id: "doodle-scene", name: "手绘小场景",
  addedAt: "2026-09-30",
  description: "手绘小场景 · 工作、协作与成长旅程",
  selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "doodle", component: "scene",
    variants: [{"label":"桌前工作","value":"desk"},{"label":"共同讨论","value":"team"},{"label":"成长旅程","value":"journey"}],
    semanticHints: ["工作","协作","成长"] },
  defaults: {
    ...DOODLE_DEFAULTS, variant: "desk",
    title: "把故事放进场景", text: "慢慢来，也是在前进", labels: "小目标|下一步",
  },
  controls: [
    { key: "variant", label: "组件变体", type: "select", options: [{"label":"桌前工作","value":"desk"},{"label":"共同讨论","value":"team"},{"label":"成长旅程","value":"journey"}] },
    ...doodleControls("scene"),
  ],
  Component: (props) => <DoodleArt component="scene" {...props} />,
};

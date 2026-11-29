import type { EffectDef } from "../types";
import { DoodleArt } from "./shared";
import { DOODLE_DEFAULTS, doodleControls, type DoodleParams } from "./params";

export const doodleBeforeAfterDef: EffectDef<DoodleParams> = {

  id: "doodle-before-after", name: "前后对比",
  addedAt: "2026-09-30",
  description: "前后对比 · 认知、状态与信心变化",
  selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "doodle", component: "before-after",
    variants: [{"label":"从困惑到清晰","value":"clarity"},{"label":"从疲惫到活力","value":"energy"},{"label":"从犹豫到自信","value":"confidence"}],
    semanticHints: ["之前","之后","改变"] },
  defaults: {
    ...DOODLE_DEFAULTS, variant: "clarity",
    title: "改变从一小步开始", text: "行动带来反馈", labels: "没有头绪|开始行动",
  },
  controls: [
    { key: "variant", label: "组件变体", type: "select", options: [{"label":"从困惑到清晰","value":"clarity"},{"label":"从疲惫到活力","value":"energy"},{"label":"从犹豫到自信","value":"confidence"}] },
    ...doodleControls("before-after"),
  ],
  Component: (props) => <DoodleArt component="before-after" {...props} />,
};

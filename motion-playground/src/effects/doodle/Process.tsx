import type { EffectDef } from "../types";
import { DoodleArt } from "./shared";
import { DOODLE_DEFAULTS, doodleControls, type DoodleParams } from "./params";

export const doodleProcessDef: EffectDef<DoodleParams> = {

  id: "doodle-process", name: "手绘流程",
  addedAt: "2026-09-30",
  description: "手绘流程 · 步骤、分支与反馈循环",
  selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "doodle", component: "process",
    variants: [{"label":"逐步推进","value":"steps"},{"label":"分支选择","value":"branch"},{"label":"反馈循环","value":"loop"}],
    semanticHints: ["步骤","先后","循环"] },
  defaults: {
    ...DOODLE_DEFAULTS, variant: "steps",
    title: "从想法到行动", text: "每次只推进一步", labels: "发现问题|尝试方法|得到反馈",
  },
  controls: [
    { key: "variant", label: "组件变体", type: "select", options: [{"label":"逐步推进","value":"steps"},{"label":"分支选择","value":"branch"},{"label":"反馈循环","value":"loop"}] },
    ...doodleControls("process"),
  ],
  Component: (props) => <DoodleArt component="process" {...props} />,
};

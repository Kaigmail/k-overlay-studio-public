import type { EffectDef } from "../types";
import { DoodleArt } from "./shared";
import { DOODLE_DEFAULTS, doodleControls, type DoodleParams } from "./params";

export const doodleIconDef: EffectDef<DoodleParams> = {

  id: "doodle-icon", name: "手绘图标",
  addedAt: "2026-09-30",
  description: "手绘图标 · 灵感、关心与目标",
  selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "doodle", component: "icon",
    variants: [{"label":"灵感灯泡","value":"idea"},{"label":"爱心","value":"heart"},{"label":"目标靶心","value":"target"}],
    semanticHints: ["灵感","关心","目标"] },
  defaults: {
    ...DOODLE_DEFAULTS, variant: "idea",
    title: "让抽象概念有形状", text: "一个小小的灵感", labels: "想法|行动",
  },
  controls: [
    { key: "variant", label: "组件变体", type: "select", options: [{"label":"灵感灯泡","value":"idea"},{"label":"爱心","value":"heart"},{"label":"目标靶心","value":"target"}] },
    ...doodleControls("icon"),
  ],
  Component: (props) => <DoodleArt component="icon" {...props} />,
};

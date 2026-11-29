import type { EffectDef } from "../types";
import { DoodleArt } from "./shared";
import { DOODLE_DEFAULTS, doodleControls, type DoodleParams } from "./params";

export const doodleRelationshipDef: EffectDef<DoodleParams> = {

  id: "doodle-relationship", name: "人物关系",
  addedAt: "2026-09-30",
  description: "人物关系 · 合作、分歧与指导",
  selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "doodle", component: "relationship",
    variants: [{"label":"相互协作","value":"team"},{"label":"意见分歧","value":"conflict"},{"label":"指导关系","value":"mentor"}],
    semanticHints: ["合作","冲突","指导"] },
  defaults: {
    ...DOODLE_DEFAULTS, variant: "team",
    title: "一个人到一群人", text: "相互支持", labels: "我|伙伴",
  },
  controls: [
    { key: "variant", label: "组件变体", type: "select", options: [{"label":"相互协作","value":"team"},{"label":"意见分歧","value":"conflict"},{"label":"指导关系","value":"mentor"}] },
    ...doodleControls("relationship"),
  ],
  Component: (props) => <DoodleArt component="relationship" {...props} />,
};

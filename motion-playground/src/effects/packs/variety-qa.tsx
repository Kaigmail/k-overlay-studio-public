import type { EffectDef } from "../types";
import { Variety } from "./Variety";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const varietyQaDef: EffectDef<PackParams> = {

  id: "variety-qa", name: "快问快答",
  addedAt: "2026-09-30",
  description: "问答顺序弹出，支持对话与双卡并排",
  selfPosition: true, vTier: "half", tags: ["对撞并置","逐条落位"],
  stylePack: { id: "variety", component: "qa",
    variants: [{"label":"问答接力","value":"dialogue"},{"label":"双卡问答","value":"split"}], semanticHints: ["问答","采访","回答"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "dialogue",
  "color": "#202334",
  "accentColor": "#f3c44e",
  "background": "#fff9e9",
  "fontSize": 54,
  "borderRadius": 24,
  "easing": "spring",
  "title": "如何开始",
  "subtitle": "先做一个小尝试。",
  "label": "QUICK Q&A"
} },
  controls: packControls("variety", ["title","subtitle","label"], [{"label":"问答接力","value":"dialogue"},{"label":"双卡问答","value":"split"}]),
  Component: props => <Variety component="qa" {...props}/>,
};

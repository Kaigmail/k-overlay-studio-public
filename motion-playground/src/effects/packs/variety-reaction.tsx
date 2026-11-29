import type { EffectDef } from "../types";
import { Variety } from "./Variety";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const varietyReactionDef: EffectDef<PackParams> = {

  id: "variety-reaction", name: "表情反应贴纸",
  addedAt: "2026-09-30",
  description: "惊叹圆脸与疑惑方脸配反应字幕",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "variety", component: "reaction",
    variants: [{"label":"惊叹反应","value":"shocked"},{"label":"疑惑反应","value":"confused"}], semanticHints: ["反应","惊讶","疑惑"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "shocked",
  "color": "#202334",
  "accentColor": "#f3c44e",
  "background": "#fff9e9",
  "fontSize": 54,
  "borderRadius": 24,
  "easing": "spring",
  "title": "居然是这样",
  "subtitle": "等等，让我想一下。",
  "label": "REACTION"
} },
  controls: packControls("variety", ["title","subtitle","label"], [{"label":"惊叹反应","value":"shocked"},{"label":"疑惑反应","value":"confused"}]),
  Component: props => <Variety component="reaction" {...props}/>,
};

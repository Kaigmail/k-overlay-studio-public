import type { EffectDef } from "../types";
import { Variety } from "./Variety";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const varietyVoteDef: EffectDef<PackParams> = {

  id: "variety-vote", name: "观众投票",
  addedAt: "2026-09-30",
  description: "双方比例横条与双柱投票，支持实际百分比",
  selfPosition: true, vTier: "half", tags: ["对撞并置","生长描画"],
  stylePack: { id: "variety", component: "vote",
    variants: [{"label":"拔河比例","value":"tug"},{"label":"双柱票选","value":"duel"}], semanticHints: ["投票","占比","观众"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "tug",
  "color": "#202334",
  "accentColor": "#f3c44e",
  "background": "#fff9e9",
  "fontSize": 54,
  "borderRadius": 24,
  "easing": "spring",
  "title": "你会怎么选",
  "subtitle": "说说你的理由。",
  "items": "选 A|选 B",
  "progress": 68,
  "label": "VOTE"
} },
  controls: packControls("variety", ["title","subtitle","items","progress","label"], [{"label":"拔河比例","value":"tug"},{"label":"双柱票选","value":"duel"}]),
  Component: props => <Variety component="vote" {...props}/>,
};

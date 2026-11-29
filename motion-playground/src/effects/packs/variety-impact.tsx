import type { EffectDef } from "../types";
import { Variety } from "./Variety";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const varietyImpactDef: EffectDef<PackParams> = {

  id: "variety-impact", name: "爆点大字",
  addedAt: "2026-09-30",
  description: "爆炸放射与斜切横幅，让反转观点弹性砸入",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "variety", component: "impact",
    variants: [{"label":"爆炸贴字","value":"burst"},{"label":"斜切横幅","value":"banner"}], semanticHints: ["爆点","重点","反转"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "burst",
  "color": "#202334",
  "accentColor": "#f3c44e",
  "background": "#fff9e9",
  "fontSize": 54,
  "borderRadius": 24,
  "easing": "spring",
  "title": "这也太强了",
  "subtitle": "重点来了，注意看。",
  "label": "HIGHLIGHT"
} },
  controls: packControls("variety", ["title","subtitle","label"], [{"label":"爆炸贴字","value":"burst"},{"label":"斜切横幅","value":"banner"}]),
  Component: props => <Variety component="impact" {...props}/>,
};

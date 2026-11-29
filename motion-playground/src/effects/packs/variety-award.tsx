import type { EffectDef } from "../types";
import { Variety } from "./Variety";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const varietyAwardDef: EffectDef<PackParams> = {

  id: "variety-award", name: "高光颁奖",
  addedAt: "2026-09-30",
  description: "绶带奖章与奖杯形徽章，突出人物成就",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "variety", component: "award",
    variants: [{"label":"绶带奖章","value":"medal"},{"label":"奖杯徽章","value":"trophy"}], semanticHints: ["颁奖","成就","最佳"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "medal",
  "color": "#202334",
  "accentColor": "#f3c44e",
  "background": "#fff9e9",
  "fontSize": 54,
  "borderRadius": 24,
  "easing": "spring",
  "title": "本场最佳",
  "subtitle": "把掌声送给你。",
  "number": "1",
  "label": "MVP"
} },
  controls: packControls("variety", ["title","subtitle","number","label"], [{"label":"绶带奖章","value":"medal"},{"label":"奖杯徽章","value":"trophy"}]),
  Component: props => <Variety component="award" {...props}/>,
};

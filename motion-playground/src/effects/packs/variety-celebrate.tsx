import type { EffectDef } from "../types";
import { Variety } from "./Variety";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const varietyCelebrateDef: EffectDef<PackParams> = {

  id: "variety-celebrate", name: "彩带庆祝",
  addedAt: "2026-09-30",
  description: "上方撒彩带或底部喷射，搭配收尾祝贺文案",
  selfPosition: true, vTier: "half", tags: ["聚散飞行","粒子流场"],
  stylePack: { id: "variety", component: "celebrate",
    variants: [{"label":"落幕彩带","value":"shower"},{"label":"喷射庆祝","value":"fountain"}], semanticHints: ["庆祝","成功","收尾"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "shower",
  "color": "#202334",
  "accentColor": "#f3c44e",
  "background": "#fff9e9",
  "fontSize": 54,
  "borderRadius": 24,
  "easing": "spring",
  "title": "挑战成功",
  "subtitle": "这一刻，值得庆祝。",
  "label": "WELL DONE"
} },
  controls: packControls("variety", ["title","subtitle","label"], [{"label":"落幕彩带","value":"shower"},{"label":"喷射庆祝","value":"fountain"}]),
  Component: props => <Variety component="celebrate" {...props}/>,
};

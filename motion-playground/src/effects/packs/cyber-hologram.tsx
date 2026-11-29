import type { EffectDef } from "../types";
import { Cyberpunk } from "./Cyberpunk";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const cyberHologramDef: EffectDef<PackParams> = {

  id: "cyber-hologram", name: "全息信息卡",
  addedAt: "2026-09-30",
  description: "倾斜悬浮仪表与层叠信息面板",
  selfPosition: true, vTier: "half", tags: ["3D 浮屏"],
  stylePack: { id: "cyberpunk", component: "hologram",
    variants: [{"label":"倾斜悬浮","value":"tilt"},{"label":"层叠信息","value":"stack"}], semanticHints: ["全息","信息","汇总"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "tilt",
  "color": "#e0f6fa",
  "accentColor": "#53eee2",
  "background": "#091723",
  "fontSize": 50,
  "borderRadius": 4,
  "easing": "snappy",
  "title": "信息汇集",
  "subtitle": "让关键线索集中呈现。",
  "items": "观察|分析|判断|行动",
  "label": "HOLOGRAM",
  "number": "01"
} },
  controls: packControls("cyberpunk", ["title","subtitle","items","label","number"], [{"label":"倾斜悬浮","value":"tilt"},{"label":"层叠信息","value":"stack"}]),
  Component: props => <Cyberpunk component="hologram" {...props}/>,
};

import type { EffectDef } from "../types";
import { Cyberpunk } from "./Cyberpunk";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const cyberNeonDef: EffectDef<PackParams> = {

  id: "cyber-neon", name: "霓虹宣言",
  addedAt: "2026-09-30",
  description: "双色切片字与空心霓虹线字，建立片头视觉",
  selfPosition: true, vTier: "half", tags: ["光效发光","故障噪点"],
  stylePack: { id: "cyberpunk", component: "neon",
    variants: [{"label":"双色切片","value":"split"},{"label":"空心霓虹","value":"outline"}], semanticHints: ["片头","未来","宣言"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "split",
  "color": "#e0f6fa",
  "accentColor": "#53eee2",
  "background": "#091723",
  "fontSize": 50,
  "borderRadius": 4,
  "easing": "snappy",
  "title": "未来已至",
  "subtitle": "想象下一种可能。",
  "label": "NEXT SIGNAL"
} },
  controls: packControls("cyberpunk", ["title","subtitle","label"], [{"label":"双色切片","value":"split"},{"label":"空心霓虹","value":"outline"}]),
  Component: props => <Cyberpunk component="neon" {...props}/>,
};

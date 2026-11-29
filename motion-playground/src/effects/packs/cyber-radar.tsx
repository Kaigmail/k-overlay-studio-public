import type { EffectDef } from "../types";
import { Cyberpunk } from "./Cyberpunk";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const cyberRadarDef: EffectDef<PackParams> = {

  id: "cyber-radar", name: "雷达探测",
  addedAt: "2026-09-30",
  description: "旋转扇形扫描与方形探测面板，搭配信号清单",
  selfPosition: true, vTier: "half", tags: ["扫过点亮"],
  stylePack: { id: "cyberpunk", component: "radar",
    variants: [{"label":"圆形雷达","value":"sweep"},{"label":"方形探测","value":"sector"}], semanticHints: ["雷达","探测","机会"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sweep",
  "color": "#e0f6fa",
  "accentColor": "#53eee2",
  "background": "#091723",
  "fontSize": 50,
  "borderRadius": 4,
  "easing": "snappy",
  "title": "发现信号",
  "subtitle": "搜寻新的机会。",
  "items": "方向 A|方向 B|方向 C",
  "label": "RADAR",
  "number": "SCAN"
} },
  controls: packControls("cyberpunk", ["title","subtitle","items","label","number"], [{"label":"圆形雷达","value":"sweep"},{"label":"方形探测","value":"sector"}]),
  Component: props => <Cyberpunk component="radar" {...props}/>,
};

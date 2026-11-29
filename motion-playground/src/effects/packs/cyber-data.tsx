import type { EffectDef } from "../types";
import { Cyberpunk } from "./Cyberpunk";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const cyberDataDef: EffectDef<PackParams> = {

  id: "cyber-data", name: "数据矩阵",
  addedAt: "2026-09-30",
  description: "横向数据条与霓虹柱图；条目格式为 名称:百分比",
  selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "cyberpunk", component: "data",
    variants: [{"label":"横向矩阵","value":"horizontal"},{"label":"霓虹柱图","value":"vertical"}], semanticHints: ["数据","指标","百分比"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "horizontal",
  "color": "#e0f6fa",
  "accentColor": "#53eee2",
  "background": "#091723",
  "fontSize": 50,
  "borderRadius": 4,
  "easing": "snappy",
  "title": "数据概览",
  "subtitle": "各项完成比例",
  "items": "目标 A:86|目标 B:64|目标 C:48",
  "label": "METRICS",
  "number": "01"
} },
  controls: packControls("cyberpunk", ["title","subtitle","items","label","number"], [{"label":"横向矩阵","value":"horizontal"},{"label":"霓虹柱图","value":"vertical"}]),
  Component: props => <Cyberpunk component="data" {...props}/>,
};

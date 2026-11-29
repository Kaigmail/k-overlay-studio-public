import type { EffectDef } from "../types";
import { Cyberpunk } from "./Cyberpunk";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const cyberEnergyDef: EffectDef<PackParams> = {

  id: "cyber-energy", name: "能量仪表",
  addedAt: "2026-09-30",
  description: "斜切电量分段与半圆仪表，支持百分比",
  selfPosition: true, vTier: "half", tags: ["生长描画","滚动计数"],
  stylePack: { id: "cyberpunk", component: "energy",
    variants: [{"label":"分段能量","value":"segments"},{"label":"半圆仪表","value":"arc"}], semanticHints: ["能量","进度","状态"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "segments",
  "color": "#e0f6fa",
  "accentColor": "#53eee2",
  "background": "#091723",
  "fontSize": 50,
  "borderRadius": 4,
  "easing": "snappy",
  "title": "持续蓄能",
  "subtitle": "为下一次行动做好准备。",
  "progress": 82,
  "label": "POWER",
  "number": "01"
} },
  controls: packControls("cyberpunk", ["title","subtitle","progress","label","number"], [{"label":"分段能量","value":"segments"},{"label":"半圆仪表","value":"arc"}]),
  Component: props => <Cyberpunk component="energy" {...props}/>,
};

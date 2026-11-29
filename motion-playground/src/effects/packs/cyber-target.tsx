import type { EffectDef } from "../types";
import { Cyberpunk } from "./Cyberpunk";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const cyberTargetDef: EffectDef<PackParams> = {

  id: "cyber-target", name: "目标锁定",
  addedAt: "2026-09-30",
  description: "四角锁定框与刻度瞄准镜，动画收拢定位",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "cyberpunk", component: "target",
    variants: [{"label":"四角锁定","value":"bracket"},{"label":"刻度瞄准","value":"scope"}], semanticHints: ["目标","锁定","聚焦"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "bracket",
  "color": "#e0f6fa",
  "accentColor": "#53eee2",
  "background": "#091723",
  "fontSize": 50,
  "borderRadius": 4,
  "easing": "snappy",
  "title": "锁定目标",
  "subtitle": "TARGET ACQUIRED",
  "label": "FOCUS",
  "number": "01"
} },
  controls: packControls("cyberpunk", ["title","subtitle","label","number"], [{"label":"四角锁定","value":"bracket"},{"label":"刻度瞄准","value":"scope"}]),
  Component: props => <Cyberpunk component="target" {...props}/>,
};

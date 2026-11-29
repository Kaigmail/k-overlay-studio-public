import type { EffectDef } from "../types";
import { Cyberpunk } from "./Cyberpunk";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const cyberAlertDef: EffectDef<PackParams> = {

  id: "cyber-alert", name: "系统警报",
  addedAt: "2026-09-30",
  description: "切角警示面板与居中广播，附移动警戒条",
  selfPosition: true, vTier: "half", tags: ["光效发光"],
  stylePack: { id: "cyberpunk", component: "alert",
    variants: [{"label":"警示面板","value":"panel"},{"label":"紧急广播","value":"broadcast"}], semanticHints: ["警报","风险","异常"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "panel",
  "color": "#e0f6fa",
  "accentColor": "#ff668e",
  "background": "#091723",
  "fontSize": 50,
  "borderRadius": 4,
  "easing": "snappy",
  "title": "注意异常",
  "subtitle": "需要重新检查",
  "label": "SYSTEM ALERT",
  "number": "!"
} },
  controls: packControls("cyberpunk", ["title","subtitle","label","number"], [{"label":"警示面板","value":"panel"},{"label":"紧急广播","value":"broadcast"}]),
  Component: props => <Cyberpunk component="alert" {...props}/>,
};

import type { EffectDef } from "../types";
import { Cyberpunk } from "./Cyberpunk";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const cyberFlowDef: EffectDef<PackParams> = {

  id: "cyber-flow", name: "链路流程",
  addedAt: "2026-09-30",
  description: "横向链路与纵向步骤栈，展示执行路径",
  selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "cyberpunk", component: "flow",
    variants: [{"label":"水平链路","value":"chain"},{"label":"纵向步骤","value":"stack"}], semanticHints: ["流程","路径","步骤"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "chain",
  "color": "#e0f6fa",
  "accentColor": "#53eee2",
  "background": "#091723",
  "fontSize": 50,
  "borderRadius": 4,
  "easing": "snappy",
  "title": "执行路径",
  "subtitle": "让步骤形成闭环。",
  "items": "输入|处理|验证|输出",
  "label": "PIPELINE",
  "number": "04"
} },
  controls: packControls("cyberpunk", ["title","subtitle","items","label","number"], [{"label":"水平链路","value":"chain"},{"label":"纵向步骤","value":"stack"}]),
  Component: props => <Cyberpunk component="flow" {...props}/>,
};

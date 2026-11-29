import type { EffectDef } from "../types";
import { Cyberpunk } from "./Cyberpunk";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const cyberNetworkDef: EffectDef<PackParams> = {

  id: "cyber-network", name: "网络节点",
  addedAt: "2026-09-30",
  description: "中心辐射与闭环节点，表达关系与互联",
  selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "cyberpunk", component: "network",
    variants: [{"label":"中心网络","value":"hub"},{"label":"闭环网络","value":"ring"}], semanticHints: ["网络","关系","协同"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "hub",
  "color": "#e0f6fa",
  "accentColor": "#53eee2",
  "background": "#091723",
  "fontSize": 50,
  "borderRadius": 4,
  "easing": "snappy",
  "title": "连接每个节点",
  "subtitle": "形成协同关系。",
  "items": "内容|产品|用户|反馈",
  "label": "NETWORK",
  "number": "04"
} },
  controls: packControls("cyberpunk", ["title","subtitle","items","label","number"], [{"label":"中心网络","value":"hub"},{"label":"闭环网络","value":"ring"}]),
  Component: props => <Cyberpunk component="network" {...props}/>,
};

import type { EffectDef } from "../types";
import { Cyberpunk } from "./Cyberpunk";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const cyberAccessDef: EffectDef<PackParams> = {

  id: "cyber-access", name: "访问门禁",
  addedAt: "2026-09-30",
  description: "锁环开启授权与拦截访问，两种状态动作",
  selfPosition: true, vTier: "half", tags: ["扫过点亮"],
  stylePack: { id: "cyberpunk", component: "access",
    variants: [{"label":"授权开启","value":"granted"},{"label":"访问拦截","value":"denied"}], semanticHints: ["授权","门禁","访问"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "granted",
  "color": "#e0f6fa",
  "accentColor": "#53eee2",
  "background": "#091723",
  "fontSize": 50,
  "borderRadius": 4,
  "easing": "snappy",
  "title": "权限检查",
  "subtitle": "进入下一阶段前的确认。",
  "label": "ACCESS",
  "number": "01"
} },
  controls: packControls("cyberpunk", ["title","subtitle","label","number"], [{"label":"授权开启","value":"granted"},{"label":"访问拦截","value":"denied"}]),
  Component: props => <Cyberpunk component="access" {...props}/>,
};

import type { EffectDef } from "../types";
import { Cyberpunk } from "./Cyberpunk";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const cyberTerminalDef: EffectDef<PackParams> = {

  id: "cyber-terminal", name: "终端解码",
  addedAt: "2026-09-30",
  description: "逐行命令输入或字母解码，支持中文文案",
  selfPosition: true, vTier: "half", tags: ["故障噪点","逐条落位"],
  stylePack: { id: "cyberpunk", component: "terminal",
    variants: [{"label":"命令输入","value":"type"},{"label":"信息解码","value":"decrypt"}], semanticHints: ["终端","解码","连接"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "type",
  "color": "#e0f6fa",
  "accentColor": "#53eee2",
  "background": "#091723",
  "fontSize": 50,
  "borderRadius": 4,
  "easing": "snappy",
  "title": "建立连接",
  "subtitle": "准备进入下一阶段。",
  "items": "载入目标|解析信息|连接完成",
  "label": "TERMINAL",
  "number": "01"
} },
  controls: packControls("cyberpunk", ["title","subtitle","items","label","number"], [{"label":"命令输入","value":"type"},{"label":"信息解码","value":"decrypt"}]),
  Component: props => <Cyberpunk component="terminal" {...props}/>,
};

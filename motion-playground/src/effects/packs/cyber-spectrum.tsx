import type { EffectDef } from "../types";
import { Cyberpunk } from "./Cyberpunk";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const cyberSpectrumDef: EffectDef<PackParams> = {

  id: "cyber-spectrum", name: "信号频谱",
  addedAt: "2026-09-30",
  description: "实时感条形频谱与镜像信号波形，确定性时间驱动",
  selfPosition: true, vTier: "half", tags: ["光效发光"],
  stylePack: { id: "cyberpunk", component: "spectrum",
    variants: [{"label":"信号频谱","value":"bars"},{"label":"镜像波形","value":"mirror"}], semanticHints: ["信号","声音","频谱"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "bars",
  "color": "#e0f6fa",
  "accentColor": "#53eee2",
  "background": "#091723",
  "fontSize": 50,
  "borderRadius": 4,
  "easing": "snappy",
  "title": "保持同频",
  "subtitle": "让声音被看见。",
  "label": "SIGNAL",
  "number": "LIVE"
} },
  controls: packControls("cyberpunk", ["title","subtitle","label","number"], [{"label":"信号频谱","value":"bars"},{"label":"镜像波形","value":"mirror"}]),
  Component: props => <Cyberpunk component="spectrum" {...props}/>,
};

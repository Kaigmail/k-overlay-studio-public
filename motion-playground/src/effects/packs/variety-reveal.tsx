import type { EffectDef } from "../types";
import { Variety } from "./Variety";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const varietyRevealDef: EffectDef<PackParams> = {

  id: "variety-reveal", name: "悬念揭晓",
  addedAt: "2026-09-30",
  description: "双侧打开或向上揭纸，延迟展示答案",
  selfPosition: true, vTier: "half", tags: ["扫过点亮"],
  stylePack: { id: "variety", component: "reveal",
    variants: [{"label":"双侧开幕","value":"curtain"},{"label":"揭纸答案","value":"peel"}], semanticHints: ["悬念","揭晓","答案"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "curtain",
  "color": "#202334",
  "accentColor": "#f3c44e",
  "background": "#fff9e9",
  "fontSize": 54,
  "borderRadius": 24,
  "easing": "spring",
  "title": "答案揭晓",
  "subtitle": "准备好了吗",
  "label": "THE REVEAL",
  "number": "?"
} },
  controls: packControls("variety", ["title","subtitle","label","number"], [{"label":"双侧开幕","value":"curtain"},{"label":"揭纸答案","value":"peel"}]),
  Component: props => <Variety component="reveal" {...props}/>,
};

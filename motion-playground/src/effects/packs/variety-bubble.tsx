import type { EffectDef } from "../types";
import { Variety } from "./Variety";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const varietyBubbleDef: EffectDef<PackParams> = {

  id: "variety-bubble", name: "吐槽气泡",
  addedAt: "2026-09-30",
  description: "带尖角对话框与圆润内心气泡",
  selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "variety", component: "bubble",
    variants: [{"label":"吐槽对白","value":"speech"},{"label":"内心独白","value":"thought"}], semanticHints: ["吐槽","内心","对白"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "speech",
  "color": "#202334",
  "accentColor": "#f3c44e",
  "background": "#fff9e9",
  "fontSize": 54,
  "borderRadius": 24,
  "easing": "spring",
  "title": "这合理吗",
  "subtitle": "此刻的内心活动。",
  "label": "INNER VOICE",
  "number": "忍不住吐槽"
} },
  controls: packControls("variety", ["title","subtitle","label","number"], [{"label":"吐槽对白","value":"speech"},{"label":"内心独白","value":"thought"}]),
  Component: props => <Variety component="bubble" {...props}/>,
};

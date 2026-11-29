import type { EffectDef } from "../types";
import { Brutalist } from "./Brutalist";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const zineStampDef: EffectDef<PackParams> = {

  id: "zine-stamp", name: "态度印章",
  addedAt: "2026-09-30",
  description: "倾斜粗边印章，适合否定或强结论",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "brutalist", component: "stamp",
    variants: [{"label":"紧急印章","value":"urgent"},{"label":"判断印章","value":"approved"}], semanticHints: ["否定","警告","结论"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "urgent",
  "color": "#f2f0e8",
  "accentColor": "#ff483d",
  "background": "#181819",
  "fontSize": 84,
  "borderRadius": 0,
  "title": "停止内耗",
  "subtitle": "把精力用在能够改变的事上。",
  "label": "TAKE A STAND",
  "number": "04"
} },
  controls: packControls("brutalist", ["title","subtitle","label","number","texture"], [{"label":"紧急印章","value":"urgent"},{"label":"判断印章","value":"approved"}]),
  Component: props => <Brutalist component="stamp" {...props}/>,
};

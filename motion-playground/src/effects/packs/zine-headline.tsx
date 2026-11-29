import type { EffectDef } from "../types";
import { Brutalist } from "./Brutalist";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const zineHeadlineDef: EffectDef<PackParams> = {

  id: "zine-headline", name: "冲击巨字",
  addedAt: "2026-09-30",
  description: "高对比巨型标题或倾斜色块标题",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "brutalist", component: "headline",
    variants: [{"label":"黑白重字","value":"heavy"},{"label":"倾斜标题","value":"tilt"}], semanticHints: ["观点","直说","冲击"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "heavy",
  "color": "#f2f0e8",
  "accentColor": "#ff483d",
  "background": "#181819",
  "fontSize": 84,
  "borderRadius": 0,
  "title": "拒绝无效忙碌",
  "keyword": "拒绝",
  "subtitle": "让行动回到真正重要的事。",
  "label": "NO MORE NOISE",
  "number": "01"
} },
  controls: packControls("brutalist", ["title","keyword","subtitle","label","number","texture"], [{"label":"黑白重字","value":"heavy"},{"label":"倾斜标题","value":"tilt"}]),
  Component: props => <Brutalist component="headline" {...props}/>,
};

import type { EffectDef } from "../types";
import { Brutalist } from "./Brutalist";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const zinePosterDef: EffectDef<PackParams> = {

  id: "zine-poster", name: "观点海报",
  addedAt: "2026-09-30",
  description: "编号宣言与粗线分区组成海报，支持反白排版",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "brutalist", component: "poster",
    variants: [{"label":"宣言海报","value":"manifesto"},{"label":"反白海报","value":"inverted"}], semanticHints: ["宣言","商业观点","立场"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "manifesto",
  "color": "#f2f0e8",
  "accentColor": "#ff483d",
  "background": "#181819",
  "fontSize": 72,
  "borderRadius": 0,
  "title": "说清你的立场",
  "keyword": "立场",
  "subtitle": "每个选择，都有代价。",
  "label": "MAKE A POINT",
  "number": "02",
  "items": "拒绝模糊|直面问题|承担选择"
} },
  controls: packControls("brutalist", ["title","keyword","subtitle","label","number","items","texture"], [{"label":"宣言海报","value":"manifesto"},{"label":"反白海报","value":"inverted"}]),
  Component: props => <Brutalist component="poster" {...props}/>,
};

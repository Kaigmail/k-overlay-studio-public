import type { EffectDef } from "../types";
import { Brutalist } from "./Brutalist";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const zineXeroxDef: EffectDef<PackParams> = {

  id: "zine-xerox", name: "复印机质感",
  addedAt: "2026-09-30",
  description: "复印噪点、套印偏移或半调网点海报",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "brutalist", component: "xerox",
    variants: [{"label":"复印套印","value":"copy"},{"label":"半调网点","value":"halftone"}], semanticHints: ["吐槽","复印","质感"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "copy",
  "color": "#f2f0e8",
  "accentColor": "#ff483d",
  "background": "#181819",
  "fontSize": 76,
  "borderRadius": 0,
  "title": "真实，比完美重要",
  "keyword": "真实",
  "subtitle": "保留棱角，保留声音。",
  "label": "UNFILTERED",
  "number": "05",
  "texture": 0.6
} },
  controls: packControls("brutalist", ["title","keyword","subtitle","label","number","texture"], [{"label":"复印套印","value":"copy"},{"label":"半调网点","value":"halftone"}]),
  Component: props => <Brutalist component="xerox" {...props}/>,
};

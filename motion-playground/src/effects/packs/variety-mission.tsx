import type { EffectDef } from "../types";
import { Variety } from "./Variety";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const varietyMissionDef: EffectDef<PackParams> = {

  id: "variety-mission", name: "挑战任务卡",
  addedAt: "2026-09-30",
  description: "逐项勾选挑战清单或撕线任务票",
  selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "variety", component: "mission",
    variants: [{"label":"挑战清单","value":"check"},{"label":"任务票券","value":"tickets"}], semanticHints: ["挑战","任务","清单"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "check",
  "color": "#202334",
  "accentColor": "#f3c44e",
  "background": "#fff9e9",
  "fontSize": 54,
  "borderRadius": 24,
  "easing": "spring",
  "title": "今日挑战",
  "subtitle": "一步一步完成。",
  "items": "接受挑战|开始行动|完成目标",
  "progress": 100,
  "label": "MISSION"
} },
  controls: packControls("variety", ["title","subtitle","items","progress","label"], [{"label":"挑战清单","value":"check"},{"label":"任务票券","value":"tickets"}]),
  Component: props => <Variety component="mission" {...props}/>,
};

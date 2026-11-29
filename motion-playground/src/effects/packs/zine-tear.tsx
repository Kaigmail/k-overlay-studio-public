import type { EffectDef } from "../types";
import { Brutalist } from "./Brutalist";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const zineTearDef: EffectDef<PackParams> = {

  id: "zine-tear", name: "撕裂重音",
  addedAt: "2026-09-30",
  description: "撕裂色带与错位文字强调转折或冲突",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "brutalist", component: "tear",
    variants: [{"label":"撕裂色带","value":"rip"},{"label":"错位撕裂","value":"split"}], semanticHints: ["转折","撕裂","冲突"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "rip",
  "color": "#f2f0e8",
  "accentColor": "#ff483d",
  "background": "#181819",
  "fontSize": 84,
  "borderRadius": 0,
  "title": "打破旧的规则",
  "keyword": "打破",
  "subtitle": "新的答案，从质疑开始。",
  "label": "BREAK THE RULES",
  "number": "03"
} },
  controls: packControls("brutalist", ["title","keyword","subtitle","label","number","texture"], [{"label":"撕裂色带","value":"rip"},{"label":"错位撕裂","value":"split"}]),
  Component: props => <Brutalist component="tear" {...props}/>,
};

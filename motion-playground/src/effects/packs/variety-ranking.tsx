import type { EffectDef } from "../types";
import { Variety } from "./Variety";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const varietyRankingDef: EffectDef<PackParams> = {

  id: "variety-ranking", name: "人气排行榜",
  addedAt: "2026-09-30",
  description: "名次条逐一落位，或转换为领奖台",
  selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "variety", component: "ranking",
    variants: [{"label":"名次列表","value":"rows"},{"label":"领奖台","value":"podium"}], semanticHints: ["排行","人气","排名"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "rows",
  "color": "#202334",
  "accentColor": "#f3c44e",
  "background": "#fff9e9",
  "fontSize": 54,
  "borderRadius": 24,
  "easing": "spring",
  "title": "人气排行",
  "subtitle": "这一轮，你支持谁。",
  "items": "选项 A|选项 B|选项 C",
  "label": "TOP PICKS"
} },
  controls: packControls("variety", ["title","subtitle","items","label"], [{"label":"名次列表","value":"rows"},{"label":"领奖台","value":"podium"}]),
  Component: props => <Variety component="ranking" {...props}/>,
};

import type { EffectDef } from "../types";
import { Variety } from "./Variety";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const varietyScoreDef: EffectDef<PackParams> = {

  id: "variety-score", name: "高分亮牌",
  addedAt: "2026-09-30",
  description: "星级评分牌与翻页式数字牌",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "variety", component: "score",
    variants: [{"label":"星星亮牌","value":"stars"},{"label":"黑底计分牌","value":"flip"}], semanticHints: ["评分","得分","评价"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "stars",
  "color": "#202334",
  "accentColor": "#f3c44e",
  "background": "#fff9e9",
  "fontSize": 54,
  "borderRadius": 24,
  "easing": "spring",
  "title": "表现时刻",
  "subtitle": "本轮得分",
  "number": "9.8",
  "scoreMax": 10,
  "starMode": "score",
  "label": "SCORE"
} },
  controls: [
    ...packControls("variety", ["title","subtitle","number","label"], [{"label":"星星亮牌","value":"stars"},{"label":"黑底计分牌","value":"flip"}]).map(c => c.key === "number" ? { ...c, label: "得分" } : c),
    { key: "scoreMax", label: "评分满分", type: "range", min: 1, max: 100, step: 1 },
    { key: "starMode", label: "星星含义", type: "select", options: [{ label: "按得分显示", value: "score" }, { label: "装饰星星", value: "decorative" }] },
  ],
  Component: props => <Variety component="score" {...props}/>,
};

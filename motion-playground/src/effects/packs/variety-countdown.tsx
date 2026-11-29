import type { EffectDef } from "../types";
import { Variety } from "./Variety";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const varietyCountdownDef: EffectDef<PackParams> = {

  id: "variety-countdown", name: "开场倒计时",
  addedAt: "2026-09-30",
  description: "圆环节拍与电子大屏，归零后显示口号",
  selfPosition: true, vTier: "half", tags: ["滚动计数"],
  stylePack: { id: "variety", component: "countdown",
    variants: [{"label":"圆环倒数","value":"ring"},{"label":"大屏倒数","value":"digital"}], semanticHints: ["倒计时","开始","准备"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "ring",
  "color": "#202334",
  "accentColor": "#f3c44e",
  "background": "#fff9e9",
  "fontSize": 54,
  "borderRadius": 24,
  "easing": "spring",
  "title": "准备开始",
  "subtitle": "GO!",
  "number": "3",
  "countdownBeatSec": 1,
  "label": "COUNTDOWN"
} },
  controls: [...packControls("variety", ["title","subtitle","number","label"], [{"label":"圆环倒数","value":"ring"},{"label":"大屏倒数","value":"digital"}]).map(c => c.key === "number" ? { ...c, label: "倒计时秒数（1–99）" } : c.key === "subtitle" ? { ...c, label: "归零文案" } : c),
    { key: "countdownBeatSec", label: "每一拍时长（可压缩节奏）", type: "range", min: .15, max: 2, step: .01, unit: "s" }],
  Component: props => <Variety component="countdown" {...props}/>,
};

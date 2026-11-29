import type { EffectDef } from "../types";
import { Variety } from "./Variety";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const varietyVersusDef: EffectDef<PackParams> = {

  id: "variety-versus", name: "双人对决",
  addedAt: "2026-09-30",
  description: "双方滑入，居中 VS 碰撞，两种对阵构图",
  selfPosition: true, vTier: "half", tags: ["对撞并置"],
  stylePack: { id: "variety", component: "versus",
    variants: [{"label":"正面对阵","value":"arena"},{"label":"倾斜碰撞","value":"diagonal"}], semanticHints: ["对决","比较","选择"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "arena",
  "color": "#202334",
  "accentColor": "#f3c44e",
  "background": "#fff9e9",
  "fontSize": 54,
  "borderRadius": 24,
  "easing": "spring",
  "title": "方案 A",
  "subtitle": "方案 B",
  "label": "HEAD TO HEAD"
} },
  controls: packControls("variety", ["title","subtitle","label"], [{"label":"正面对阵","value":"arena"},{"label":"倾斜碰撞","value":"diagonal"}]),
  Component: props => <Variety component="versus" {...props}/>,
};

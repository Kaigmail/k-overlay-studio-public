import type { EffectDef } from "../types";
import { Variety } from "./Variety";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const varietyNameplateDef: EffectDef<PackParams> = {

  id: "variety-nameplate", name: "嘉宾出场牌",
  addedAt: "2026-09-30",
  description: "头像身份牌与入场通行证，支持上传人物素材",
  selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "variety", component: "nameplate",
    variants: [{"label":"嘉宾名牌","value":"guest"},{"label":"出场通行证","value":"pass"}], semanticHints: ["嘉宾","人物","介绍"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "guest",
  "color": "#202334",
  "accentColor": "#f3c44e",
  "background": "#fff9e9",
  "fontSize": 54,
  "borderRadius": 24,
  "easing": "spring",
  "title": "特邀嘉宾",
  "subtitle": "今天的分享者",
  "number": "01",
  "label": "MEET THE GUEST"
} },
  controls: packControls("variety", ["title","subtitle","number","label","img1"], [{"label":"嘉宾名牌","value":"guest"},{"label":"出场通行证","value":"pass"}]),
  Component: props => <Variety component="nameplate" {...props}/>,
};

import type { EffectDef } from "../types";
import { Variety } from "./Variety";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const varietyPhotoDef: EffectDef<PackParams> = {

  id: "variety-photo", name: "名场面照片卡",
  addedAt: "2026-09-30",
  description: "照片加反应贴纸或双画面对比，支持图片和视频素材",
  selfPosition: true, vTier: "half", tags: ["对撞并置"],
  stylePack: { id: "variety", component: "photo",
    variants: [{"label":"名场面贴纸","value":"sticker"},{"label":"双画面对照","value":"split"}], semanticHints: ["照片","名场面","回看"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sticker",
  "color": "#202334",
  "accentColor": "#f3c44e",
  "background": "#fff9e9",
  "fontSize": 54,
  "borderRadius": 24,
  "easing": "spring",
  "title": "这画面绝了",
  "subtitle": "名场面，值得回看。",
  "label": "REPLAY"
} },
  controls: packControls("variety", ["title","subtitle","label","img1","img2"], [{"label":"名场面贴纸","value":"sticker"},{"label":"双画面对照","value":"split"}]),
  Component: props => <Variety component="photo" {...props}/>,
};

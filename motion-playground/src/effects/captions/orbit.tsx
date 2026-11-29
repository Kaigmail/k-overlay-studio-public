import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionOrbitDef: EffectDef<CaptionCardParams> = {

  id: "caption-orbit", name: "旋入归位", description: "字形沿小弧线旋转归位",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["翻转轮换"],
  stylePack: { id: "animated-captions", component: "orbit",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["路径","探索","方向","变化"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "换条路径也能抵达目标", keyword: "换条路径", captionStyle: "orbit" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="orbit" />,
};

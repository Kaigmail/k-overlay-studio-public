import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionFlipDef: EffectDef<CaptionCardParams> = {

  id: "caption-flip", name: "翻转入场", description: "字形沿横轴逐个翻入，适合反转与转折",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["翻转轮换"],
  stylePack: { id: "animated-captions", component: "flip",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["反转", "转折", "对比", "发现"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "换个角度，结果就不同", keyword: "不同", captionStyle: "flip" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="flip" />,
};

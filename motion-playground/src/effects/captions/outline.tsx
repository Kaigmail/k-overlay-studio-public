import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionOutlineDef: EffectDef<CaptionCardParams> = {

  id: "caption-outline", name: "描边填色", description: "先显示空心轮廓，再从下向上填满字形",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["生长描画"],
  stylePack: { id: "animated-captions", component: "outline",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["构建","成形","实现","完善"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "把想法一步步变成现实", keyword: "现实", captionStyle: "outline" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="outline" />,
};

import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionShutterDef: EffectDef<CaptionCardParams> = {

  id: "caption-shutter", name: "纵向开幕", description: "从字形中心向上下打开遮罩",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["扫过点亮"],
  stylePack: { id: "animated-captions", component: "shutter",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["揭晓","公布","开幕","答案"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "答案现在正式揭晓", keyword: "答案", captionStyle: "shutter" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="shutter" />,
};

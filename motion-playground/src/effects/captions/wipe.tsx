import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionWipeDef: EffectDef<CaptionCardParams> = {

  id: "caption-wipe", name: "遮罩擦入", description: "横向遮罩揭开句子，适合答案与揭晓",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["扫过点亮"],
  stylePack: { id: "animated-captions", component: "wipe",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["答案", "揭晓", "转场", "总结"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "答案，其实就在这里", keyword: "答案", captionStyle: "wipe" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="wipe" />,
};

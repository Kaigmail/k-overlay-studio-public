import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionWaveDef: EffectDef<CaptionCardParams> = {

  id: "caption-wave", name: "波浪逐字", description: "字形依次轻起伏后落稳，适合轻松情绪",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["扫过点亮"],
  stylePack: { id: "animated-captions", component: "wave",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["轻松", "愉快", "节奏", "情绪"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "让生活多一点小惊喜", keyword: "惊喜", captionStyle: "wave" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="wave" />,
};

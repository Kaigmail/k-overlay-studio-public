import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionHighlightDef: EffectDef<CaptionCardParams> = {

  id: "caption-highlight", name: "荧光标记", description: "文字先显示，荧光色带逐字涂过",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["扫过点亮"],
  stylePack: { id: "animated-captions", component: "highlight",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["重点","记住","笔记","原则"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "请记住这个重要原则", keyword: "重要原则", captionStyle: "highlight" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="highlight" />,
};

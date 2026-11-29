import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionFocusDef: EffectDef<CaptionCardParams> = {

  id: "caption-focus", name: "聚焦变清", description: "整句从虚焦变清晰，字形位置保持稳定",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["玻璃虚化"],
  stylePack: { id: "animated-captions", component: "focus",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["清晰","洞察","本质","理解"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "现在看清真正的问题", keyword: "真正的问题", captionStyle: "focus" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="focus" />,
};

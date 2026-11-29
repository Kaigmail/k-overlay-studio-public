import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionEditorialDef: EffectDef<CaptionCardParams> = {

  id: "caption-editorial", name: "错落排版", description: "轻微错位与色带标记，适合金句引用",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["扫过点亮"],
  stylePack: { id: "animated-captions", component: "editorial",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["引用", "金句", "观点", "反思"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "慢一点，也是一种选择", keyword: "选择", captionStyle: "editorial" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="editorial" />,
};

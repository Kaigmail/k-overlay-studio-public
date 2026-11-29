import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionSplitDef: EffectDef<CaptionCardParams> = {

  id: "caption-split", name: "上下拼合", description: "每个字的上下两半从错位位置拼合",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["聚散飞行"],
  stylePack: { id: "animated-captions", component: "split",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["结合","协作","拼合","统一"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "两种思路终于合在一起", keyword: "合在一起", captionStyle: "split" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="split" />,
};

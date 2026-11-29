import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionTrackingDef: EffectDef<CaptionCardParams> = {

  id: "caption-tracking", name: "字距收拢", description: "字符从分散位置向中心收拢",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["聚散飞行"],
  stylePack: { id: "animated-captions", component: "tracking",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["聚合","联系","收束","总结"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "把分散的线索连起来", keyword: "线索", captionStyle: "tracking" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="tracking" />,
};

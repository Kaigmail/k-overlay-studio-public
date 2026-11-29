import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionElasticDef: EffectDef<CaptionCardParams> = {

  id: "caption-elastic", name: "弹性拉伸", description: "字形横向拉伸与纵向压缩后恢复",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["聚散飞行"],
  stylePack: { id: "animated-captions", component: "elastic",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["弹性","活力","适应","轻松"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "给变化留一点弹性", keyword: "弹性", captionStyle: "elastic" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="elastic" />,
};

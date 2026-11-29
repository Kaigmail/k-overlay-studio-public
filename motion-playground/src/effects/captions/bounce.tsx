import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionBounceDef: EffectDef<CaptionCardParams> = {

  id: "caption-bounce", name: "弹跳强调", description: "短促弹入，强调行动、数字和结论",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["扫过点亮"],
  stylePack: { id: "animated-captions", component: "bounce",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["强调", "行动", "数字", "结论"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "让重点跳出来", keyword: "重点", captionStyle: "bounce" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="bounce" />,
};

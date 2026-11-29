import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionNeonDef: EffectDef<CaptionCardParams> = {

  id: "caption-neon", name: "霓虹亮起", description: "文字柔和亮起并保留彩色光晕",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["光效发光"],
  stylePack: { id: "animated-captions", component: "neon",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["灵感","夜晚","未来","点亮"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "让灵感在此刻亮起", keyword: "灵感", captionStyle: "neon" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="neon" />,
};

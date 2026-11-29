import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionSlamDef: EffectDef<CaptionCardParams> = {

  id: "caption-slam", name: "冲击砸入", description: "整句由大砸落，适合短促的强结论",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["推近定格"],
  stylePack: { id: "animated-captions", component: "slam",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["冲击","警示","关键","结论"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "这就是最关键的一点", keyword: "最关键", captionStyle: "slam" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="slam" />,
};

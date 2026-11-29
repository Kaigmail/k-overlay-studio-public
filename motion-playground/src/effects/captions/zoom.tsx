import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionZoomDef: EffectDef<CaptionCardParams> = {

  id: "caption-zoom", name: "缩放推进", description: "字形从小到大推进后停稳，突出成长和递进",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["推近定格"],
  stylePack: { id: "animated-captions", component: "zoom",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["成长","推进","递进","进步"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "让每一步都更接近目标", keyword: "目标", captionStyle: "zoom" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="zoom" />,
};

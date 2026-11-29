import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionUnderlineDef: EffectDef<CaptionCardParams> = {

  id: "caption-underline", name: "下划线划入", description: "文字先显示，下划线依次绘出",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["生长描画"],
  stylePack: { id: "animated-captions", component: "underline",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["确认","结论","强调","依据"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "这条结论值得反复确认", keyword: "结论", captionStyle: "underline" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="underline" />,
};

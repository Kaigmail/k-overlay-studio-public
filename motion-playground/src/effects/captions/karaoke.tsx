import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionKaraokeDef: EffectDef<CaptionCardParams> = {

  id: "caption-karaoke", name: "卡拉 OK 高亮", description: "整句可读，高亮按句时长逐字推进",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["扫过点亮"],
  stylePack: { id: "animated-captions", component: "karaoke",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["跟读", "歌词", "朗读", "连续口播"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "跟着节奏，一起读出来", keyword: "节奏", captionStyle: "karaoke", karaokeSegments: "", karaokeTimes: "" },
  controls: [...captionCardControls,
    { key: "karaokeSegments", label: "逐词分段（拼起来需等于字幕原文）", type: "text" },
    { key: "karaokeTimes", label: "逐词开始时间（距本卡开始）", type: "text" },
  ],
  Component: props => <CaptionCard {...props} style="karaoke" />,
};

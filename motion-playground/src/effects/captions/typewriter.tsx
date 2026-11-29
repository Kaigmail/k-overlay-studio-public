import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionTypewriterDef: EffectDef<CaptionCardParams> = {

  id: "caption-typewriter", name: "打字机", description: "文字逐字敲入，适合提问、步骤和悬念",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["扫过点亮"],
  stylePack: { id: "animated-captions", component: "typewriter",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["提问", "步骤", "悬念", "记录"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "第一步，写下你的问题", keyword: "第一步", captionStyle: "typewriter" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="typewriter" />,
};

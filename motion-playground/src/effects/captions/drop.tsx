import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionDropDef: EffectDef<CaptionCardParams> = {

  id: "caption-drop", name: "落字回弹", description: "字形从上方落下并轻微回弹",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["逐条落位"],
  stylePack: { id: "animated-captions", component: "drop",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["到来","落地","清单","出现"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "新的机会已经到来", keyword: "机会", captionStyle: "drop" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="drop" />,
};

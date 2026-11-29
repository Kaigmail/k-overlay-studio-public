import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionSlideDef: EffectDef<CaptionCardParams> = {

  id: "caption-slide", name: "横向滑入", description: "字形带倾斜从侧面依次滑入",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["逐条落位"],
  stylePack: { id: "animated-captions", component: "slide",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["切换","接下来","流程","步骤"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "接下来进入下一个步骤", keyword: "下一个步骤", captionStyle: "slide" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="slide" />,
};

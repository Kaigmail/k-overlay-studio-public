import type { EffectDef } from '../types';
import { CaptionCard, CAPTION_CARD_DEFAULTS, captionCardControls, type CaptionCardParams } from './CaptionCard';
export const captionGlitchDef: EffectDef<CaptionCardParams> = {

  id: "caption-glitch", name: "故障错色", description: "短暂水平错位与红青重影，随后恢复清晰",
  addedAt: "2026-09-30",
  selfPosition: true, vTier: "still", tags: ["故障噪点"],
  stylePack: { id: "animated-captions", component: "glitch",
    variants: [{ label: "标准字幕", value: "default" }], semanticHints: ["异常","错误","故障","数字科技"] },
  defaults: { ...CAPTION_CARD_DEFAULTS, title: "系统出现了一个异常", keyword: "异常", captionStyle: "glitch" },
  controls: captionCardControls,
  Component: props => <CaptionCard {...props} style="glitch" />,
};

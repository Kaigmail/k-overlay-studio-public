import type { EffectDef } from '../types';
import { LiquidGlass } from './LiquidGlass';
import { PACK_DEFAULTS, packControls, type PackParams } from './params';

export const glassButtonDef: EffectDef<PackParams> = {

  id: "glass-button", name: "Glass Button",
  addedAt: "2026-09-30",
  description: "玻璃按钮造型与圆形箭头，适合行动提示的视觉展示",
  selfPosition: true, vTier: "half", tags: ["玻璃虚化"],
  stylePack: { id: "liquid-glass", component: "button",
    variants: [{"label":"主按钮","value":"primary"},{"label":"轻量按钮","value":"quiet"}], semanticHints: ["行动","点击","开始"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "primary",
  "color": "#f3f8ff",
  "accentColor": "#a5e2ff",
  "background": "#39537b",
  "fontSize": 72,
  "title": "开始下一步"
} },
  controls: packControls("liquid-glass", ["title"], [{"label":"主按钮","value":"primary"},{"label":"轻量按钮","value":"quiet"}]),
  Component: (props) => <LiquidGlass component="button" {...props} />,
};

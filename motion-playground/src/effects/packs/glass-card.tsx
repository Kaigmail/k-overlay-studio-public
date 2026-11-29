import type { EffectDef } from '../types';
import { LiquidGlass } from './LiquidGlass';
import { PACK_DEFAULTS, packControls, type PackParams } from './params';

export const glassCardDef: EffectDef<PackParams> = {

  id: "glass-card", name: "Glass 信息卡",
  addedAt: "2026-09-30",
  description: "高光边缘与半透明圆角信息框，承载关键指标",
  selfPosition: true, vTier: "half", tags: ["玻璃虚化"],
  stylePack: { id: "liquid-glass", component: "card",
    variants: [{"label":"磨砂玻璃","value":"frosted"},{"label":"通透玻璃","value":"clear"}], semanticHints: ["指标","数字","信息"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "frosted",
  "color": "#f3f8ff",
  "accentColor": "#a5e2ff",
  "background": "#39537b",
  "fontSize": 64,
  "title": "专注带来改变",
  "subtitle": "让每一次进步，都清晰可见。",
  "label": "OVERVIEW",
  "number": "86%",
  "items": "完成进度"
} },
  controls: packControls("liquid-glass", ["title","subtitle","label","number","items"], [{"label":"磨砂玻璃","value":"frosted"},{"label":"通透玻璃","value":"clear"}]),
  Component: (props) => <LiquidGlass component="card" {...props} />,
};

import type { EffectDef } from '../types';
import { LiquidGlass } from './LiquidGlass';
import { PACK_DEFAULTS, packControls, type PackParams } from './params';

export const glassTagDef: EffectDef<PackParams> = {

  id: "glass-tag", name: "半透明标签",
  addedAt: "2026-09-30",
  description: "悬浮状态标签或多个玻璃胶囊，适合分类和状态",
  selfPosition: true, vTier: "half", tags: ["玻璃虚化"],
  stylePack: { id: "liquid-glass", component: "tag",
    variants: [{"label":"状态标签","value":"status"},{"label":"胶囊标签组","value":"chips"}], semanticHints: ["标签","状态","分类"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "status",
  "color": "#f3f8ff",
  "accentColor": "#a5e2ff",
  "background": "#39537b",
  "fontSize": 64,
  "title": "灵感已就绪",
  "items": "清晰|轻盈|有序",
  "surface": true
} },
  controls: packControls("liquid-glass", ["title","items"], [{"label":"状态标签","value":"status"},{"label":"胶囊标签组","value":"chips"}]),
  Component: (props) => <LiquidGlass component="tag" {...props} />,
};

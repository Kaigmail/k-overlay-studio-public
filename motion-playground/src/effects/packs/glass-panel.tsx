import type { EffectDef } from '../types';
import { LiquidGlass } from './LiquidGlass';
import { PACK_DEFAULTS, packControls, type PackParams } from './params';

export const glassPanelDef: EffectDef<PackParams> = {

  id: "glass-panel", name: "悬浮信息面板",
  addedAt: "2026-09-30",
  description: "玻璃分区或多层悬浮面板，适合功能和要点总览",
  selfPosition: true, vTier: "half", tags: ["玻璃虚化"],
  stylePack: { id: "liquid-glass", component: "panel",
    variants: [{"label":"分区面板","value":"dashboard"},{"label":"悬浮叠层","value":"stack"}], semanticHints: ["功能","总览","面板"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "dashboard",
  "color": "#f3f8ff",
  "accentColor": "#a5e2ff",
  "background": "#39537b",
  "fontSize": 64,
  "title": "一切井然有序",
  "subtitle": "把想法整理成可以行动的步骤。",
  "label": "WORKSPACE",
  "items": "收集灵感|梳理结构|开始创作|完成交付"
} },
  controls: packControls("liquid-glass", ["title","subtitle","label","items"], [{"label":"分区面板","value":"dashboard"},{"label":"悬浮叠层","value":"stack"}]),
  Component: (props) => <LiquidGlass component="panel" {...props} />,
};

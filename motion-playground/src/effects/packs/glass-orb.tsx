import type { EffectDef } from '../types';
import { LiquidGlass } from './LiquidGlass';
import { PACK_DEFAULTS, packControls, type PackParams } from './params';

export const glassOrbDef: EffectDef<PackParams> = {

  id: "glass-orb", name: "玻璃光环",
  addedAt: "2026-09-30",
  description: "悬浮玻璃球和细轨道，适合数字强调与装饰层",
  selfPosition: true, vTier: "half", tags: ["玻璃虚化"],
  stylePack: { id: "liquid-glass", component: "orb",
    variants: [{"label":"悬浮气泡","value":"bubble"},{"label":"环绕轨道","value":"orbit"}], semanticHints: ["光环","里程碑","装饰"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "bubble",
  "color": "#f3f8ff",
  "accentColor": "#a5e2ff",
  "background": "#39537b",
  "fontSize": 60,
  "title": "进步，正在发生",
  "subtitle": "每一个小目标，都算数。",
  "label": "MILESTONE",
  "number": "01"
} },
  controls: packControls("liquid-glass", ["title","subtitle","label","number"], [{"label":"悬浮气泡","value":"bubble"},{"label":"环绕轨道","value":"orbit"}]),
  Component: (props) => <LiquidGlass component="orb" {...props} />,
};

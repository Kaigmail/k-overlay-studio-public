import type { EffectDef } from '../types';
import { Kinetic } from './Kinetic';
import { PACK_DEFAULTS, packControls, type PackParams } from './params';

export const kineticFocusDef: EffectDef<PackParams> = {

  id: "kinetic-focus", name: "单词重点",
  addedAt: "2026-09-30",
  description: "用下划线或细框聚焦句中的一个词，适合一句话重点",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "kinetic", component: "focus",
    variants: [{"label":"重点下划线","value":"underline"},{"label":"重点框选","value":"frame"}], semanticHints: ["重点词","聚焦","总结"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "underline",
  "color": "#f6f5ef",
  "accentColor": "#dfff60",
  "background": "#17191d",
  "fontSize": 82,
  "title": "关键在于持续行动",
  "keyword": "行动",
  "label": "ONE THING"
} },
  controls: packControls("kinetic", ["title","keyword","subtitle","label"], [{"label":"重点下划线","value":"underline"},{"label":"重点框选","value":"frame"}]),
  Component: (props) => <Kinetic component="focus" {...props} />,
};

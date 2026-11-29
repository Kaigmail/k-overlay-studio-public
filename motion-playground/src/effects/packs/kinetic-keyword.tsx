import type { EffectDef } from '../types';
import { Kinetic } from './Kinetic';
import { PACK_DEFAULTS, packControls, type PackParams } from './params';

export const kineticKeywordDef: EffectDef<PackParams> = {

  id: "kinetic-keyword", name: "关键词放大",
  addedAt: "2026-09-30",
  description: "把口播核心关键词推近放大，适合观点与结论",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "kinetic", component: "keyword",
    variants: [{"label":"重音放大","value":"pop"},{"label":"色块强调","value":"block"}], semanticHints: ["观点","重点","结论"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "pop",
  "color": "#f6f5ef",
  "accentColor": "#dfff60",
  "background": "#17191d",
  "fontSize": 82,
  "title": "把注意力留给重点",
  "keyword": "重点",
  "label": "THE KEY IDEA"
} },
  controls: packControls("kinetic", ["title","keyword","subtitle","label"], [{"label":"重音放大","value":"pop"},{"label":"色块强调","value":"block"}]),
  Component: (props) => <Kinetic component="keyword" {...props} />,
};

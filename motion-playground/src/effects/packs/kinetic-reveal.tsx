import type { EffectDef } from '../types';
import { Kinetic } from './Kinetic';
import { PACK_DEFAULTS, packControls, type PackParams } from './params';

export const kineticRevealDef: EffectDef<PackParams> = {

  id: "kinetic-reveal", name: "逐字出现",
  addedAt: "2026-09-30",
  description: "按字逐个落位或打字，适合短句揭示",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "kinetic", component: "reveal",
    variants: [{"label":"逐字升起","value":"rise"},{"label":"打字出现","value":"type"}], semanticHints: ["逐字","揭晓","短句"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "rise",
  "color": "#f6f5ef",
  "accentColor": "#dfff60",
  "background": "#17191d",
  "fontSize": 82,
  "title": "每个字，都有分量",
  "keyword": "分量",
  "label": "WORD BY WORD"
} },
  controls: packControls("kinetic", ["title","keyword","subtitle","label"], [{"label":"逐字升起","value":"rise"},{"label":"打字出现","value":"type"}]),
  Component: (props) => <Kinetic component="reveal" {...props} />,
};

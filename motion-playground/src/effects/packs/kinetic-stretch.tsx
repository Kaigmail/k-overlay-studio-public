import type { EffectDef } from '../types';
import { Kinetic } from './Kinetic';
import { PACK_DEFAULTS, packControls, type PackParams } from './params';

export const kineticStretchDef: EffectDef<PackParams> = {

  id: "kinetic-stretch", name: "拉伸压缩",
  addedAt: "2026-09-30",
  description: "整句拉伸或压缩后回到清晰字形，适合转折与反差",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "kinetic", component: "stretch",
    variants: [{"label":"纵向拉伸","value":"stretch"},{"label":"横向压缩","value":"compress"}], semanticHints: ["拉伸","压缩","转折"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "stretch",
  "color": "#f6f5ef",
  "accentColor": "#dfff60",
  "background": "#17191d",
  "fontSize": 82,
  "title": "突破思维边界",
  "keyword": "突破",
  "label": "BREAK THE FRAME"
} },
  controls: packControls("kinetic", ["title","keyword","subtitle","label"], [{"label":"纵向拉伸","value":"stretch"},{"label":"横向压缩","value":"compress"}]),
  Component: (props) => <Kinetic component="stretch" {...props} />,
};

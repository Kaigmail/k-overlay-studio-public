import type { EffectDef } from '../types';
import { Kinetic } from './Kinetic';
import { PACK_DEFAULTS, packControls, type PackParams } from './params';

export const kineticRotateDef: EffectDef<PackParams> = {

  id: "kinetic-rotate", name: "旋转错位",
  addedAt: "2026-09-30",
  description: "字形从旋转聚拢或形成错位基线，适合冲突与个性表达",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "kinetic", component: "rotate",
    variants: [{"label":"旋转聚拢","value":"scatter"},{"label":"错位排版","value":"offset"}], semanticHints: ["旋转","错位","冲突"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "scatter",
  "color": "#f6f5ef",
  "accentColor": "#dfff60",
  "background": "#17191d",
  "fontSize": 82,
  "title": "打破惯性思维",
  "keyword": "打破",
  "label": "THINK DIFFERENTLY"
} },
  controls: packControls("kinetic", ["title","keyword","subtitle","label"], [{"label":"旋转聚拢","value":"scatter"},{"label":"错位排版","value":"offset"}]),
  Component: (props) => <Kinetic component="rotate" {...props} />,
};

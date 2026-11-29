import type { EffectDef } from '../types';
import { Kinetic } from './Kinetic';
import { PACK_DEFAULTS, packControls, type PackParams } from './params';

export const kineticBounceDef: EffectDef<PackParams> = {

  id: "kinetic-bounce", name: "弹跳文字",
  addedAt: "2026-09-30",
  description: "字形带回弹依次进入，适合积极强调和节奏点",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "kinetic", component: "bounce",
    variants: [{"label":"依次弹入","value":"spring"},{"label":"上下波浪","value":"wave"}], semanticHints: ["弹跳","节奏","行动"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "spring",
  "color": "#f6f5ef",
  "accentColor": "#dfff60",
  "background": "#17191d",
  "fontSize": 82,
  "title": "现在就开始",
  "keyword": "开始",
  "label": "MAKE IT HAPPEN"
} },
  controls: packControls("kinetic", ["title","keyword","subtitle","label"], [{"label":"依次弹入","value":"spring"},{"label":"上下波浪","value":"wave"}]),
  Component: (props) => <Kinetic component="bounce" {...props} />,
};

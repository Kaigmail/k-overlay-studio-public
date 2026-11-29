import type { EffectDef } from '../types';
import { Kinetic } from './Kinetic';
import { PACK_DEFAULTS, packControls, type PackParams } from './params';

export const kineticSlideDef: EffectDef<PackParams> = {

  id: "kinetic-slide", name: "左右滑入",
  addedAt: "2026-09-30",
  description: "标题从左或右快速切入并停稳，适合观点切换",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "kinetic", component: "slide",
    variants: [{"label":"从左滑入","value":"left"},{"label":"从右滑入","value":"right"}], semanticHints: ["左滑","右滑","切换"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "left",
  "color": "#f6f5ef",
  "accentColor": "#dfff60",
  "background": "#17191d",
  "fontSize": 82,
  "title": "换一个角度看",
  "keyword": "角度",
  "label": "ANOTHER PERSPECTIVE"
} },
  controls: packControls("kinetic", ["title","keyword","subtitle","label"], [{"label":"从左滑入","value":"left"},{"label":"从右滑入","value":"right"}]),
  Component: (props) => <Kinetic component="slide" {...props} />,
};

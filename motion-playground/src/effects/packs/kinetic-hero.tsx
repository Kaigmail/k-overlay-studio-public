import type { EffectDef } from '../types';
import { Kinetic } from './Kinetic';
import { PACK_DEFAULTS, packControls, type PackParams } from './params';

export const kineticHeroDef: EffectDef<PackParams> = {

  id: "kinetic-hero", name: "超大标题",
  addedAt: "2026-09-30",
  description: "超大实心或轮廓文字，适合章节开场与关键数字",
  selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "kinetic", component: "hero",
    variants: [{"label":"实心巨字","value":"solid"},{"label":"轮廓巨字","value":"outline"}], semanticHints: ["开场","数字","章节"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "solid",
  "color": "#f6f5ef",
  "accentColor": "#dfff60",
  "background": "#17191d",
  "fontSize": 120,
  "title": "100%",
  "keyword": "100%",
  "subtitle": "把一件事，做到极致。",
  "label": "ALL IN"
} },
  controls: packControls("kinetic", ["title","keyword","subtitle","label"], [{"label":"实心巨字","value":"solid"},{"label":"轮廓巨字","value":"outline"}]),
  Component: (props) => <Kinetic component="hero" {...props} />,
};

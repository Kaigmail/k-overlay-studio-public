import type { EffectDef } from "../types";
import { Cyberpunk } from "./Cyberpunk";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const cyberMapDef: EffectDef<PackParams> = {

  id: "cyber-map", name: "坐标导航",
  addedAt: "2026-09-30",
  description: "抽象街区路线与十字坐标扫描，不依赖外部地图",
  selfPosition: true, vTier: "half", tags: ["生长描画","扫过点亮"],
  stylePack: { id: "cyberpunk", component: "map",
    variants: [{"label":"路径导航","value":"route"},{"label":"坐标扫描","value":"crosshair"}], semanticHints: ["导航","坐标","路线"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "route",
  "color": "#e0f6fa",
  "accentColor": "#53eee2",
  "background": "#091723",
  "fontSize": 50,
  "borderRadius": 4,
  "easing": "snappy",
  "title": "找到方向",
  "subtitle": "SECTOR / 01",
  "label": "NAVIGATION",
  "number": "01"
} },
  controls: packControls("cyberpunk", ["title","subtitle","label","number"], [{"label":"路径导航","value":"route"},{"label":"坐标扫描","value":"crosshair"}]),
  Component: props => <Cyberpunk component="map" {...props}/>,
};

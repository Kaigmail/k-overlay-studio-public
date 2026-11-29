import type { EffectDef } from "../types";
import { Cyberpunk } from "./Cyberpunk";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const cyberIdentityDef: EffectDef<PackParams> = {

  id: "cyber-identity", name: "身份扫描",
  addedAt: "2026-09-30",
  description: "矩形身份档案与圆形扫描镜，支持人物素材",
  selfPosition: true, vTier: "half", tags: ["扫过点亮"],
  stylePack: { id: "cyberpunk", component: "identity",
    variants: [{"label":"身份档案","value":"dossier"},{"label":"扫描圆镜","value":"reticle"}], semanticHints: ["身份","扫描","人物"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "dossier",
  "color": "#e0f6fa",
  "accentColor": "#53eee2",
  "background": "#091723",
  "fontSize": 50,
  "borderRadius": 4,
  "easing": "snappy",
  "title": "身份已确认",
  "subtitle": "个人档案",
  "items": "角色：创造者|状态：已连接|权限：已授权",
  "label": "IDENTITY",
  "number": "ID / 01"
} },
  controls: packControls("cyberpunk", ["title","subtitle","items","label","number","img1"], [{"label":"身份档案","value":"dossier"},{"label":"扫描圆镜","value":"reticle"}]),
  Component: props => <Cyberpunk component="identity" {...props}/>,
};

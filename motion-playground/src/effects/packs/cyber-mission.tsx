import type { EffectDef } from "../types";
import { Cyberpunk } from "./Cyberpunk";
import { PACK_DEFAULTS, packControls, type PackParams } from "./params";

export const cyberMissionDef: EffectDef<PackParams> = {

  id: "cyber-mission", name: "任务 HUD",
  addedAt: "2026-09-30",
  description: "编号任务列表与双列目标板，按进度逐项确认",
  selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "cyberpunk", component: "mission",
    variants: [{"label":"目标列表","value":"list"},{"label":"任务面板","value":"board"}], semanticHints: ["任务","目标","执行"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "list",
  "color": "#e0f6fa",
  "accentColor": "#53eee2",
  "background": "#091723",
  "fontSize": 50,
  "borderRadius": 4,
  "easing": "snappy",
  "title": "任务已开启",
  "subtitle": "明确目标，再开始行动。",
  "items": "收集线索|分析问题|验证方案|交付结果",
  "progress": 75,
  "label": "OBJECTIVES",
  "number": "01"
} },
  controls: packControls("cyberpunk", ["title","subtitle","items","progress","label","number"], [{"label":"目标列表","value":"list"},{"label":"任务面板","value":"board"}]),
  Component: props => <Cyberpunk component="mission" {...props}/>,
};

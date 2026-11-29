import type { EffectDef } from "../types";
import { SemanticCard } from "./SemanticCard";
import { PACK_DEFAULTS, packControls as basePackControls, type PackParams } from "./params";

const variants = [{ label: "依次展开", value: "sequence" }, { label: "逐项聚焦", value: "focus" }];

// These layouts reveal whole items, not individual kinetic characters.
function packControls(pack: string, fields: string[], choices: typeof variants) {
  return basePackControls(pack, fields, choices)
    .filter(control => control.key !== "stagger")
    .map(control => control.key === "radius" ? { ...control, key: "borderRadius" }
      : control.key === "keyword" ? { ...control, label: "判断条件" } : control);
}

export const zineSemCompareDef: EffectDef<PackParams> = {

  id: "zine-sem-compare", name: "海报 · 双栏对比",
  addedAt: "2026-09-30",
  description: "把两个方案左右并置，依次入场，展示差异与取舍。", selfPosition: true, vTier: "half", tags: ["对撞并置"],
  stylePack: { id: "brutalist", component: "semantic-compare", variants, semanticHints: ["对比","区别","前后","方案"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f2f0e8",
  "accentColor": "#ff463b",
  "background": "#181819",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "两种方法，放在一起看",
  "items": "方案 A：快速开始|方案 B：长期积累",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "COMPARE",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("brutalist", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="brutalist" kind="compare" {...props} />,
};

export const zineSemStepsDef: EffectDef<PackParams> = {

  id: "zine-sem-steps", name: "海报 · 步骤路线",
  addedAt: "2026-09-30",
  description: "编号节点沿横向路线依次出现，说明操作先后。", selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "brutalist", component: "semantic-steps", variants, semanticHints: ["步骤","流程","首先","然后"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f2f0e8",
  "accentColor": "#ff463b",
  "background": "#181819",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "把过程拆成三步",
  "items": "明确目标|执行计划|复盘结果",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "STEPS",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("brutalist", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="brutalist" kind="steps" {...props} />,
};

export const zineSemMetricDef: EffectDef<PackParams> = {

  id: "zine-sem-metric", name: "海报 · 指标计数",
  addedAt: "2026-09-30",
  description: "数值递增并展示独立可编辑的完成比例，突出量化结果。", selfPosition: true, vTier: "half", tags: ["滚动计数"],
  stylePack: { id: "brutalist", component: "semantic-metric", variants, semanticHints: ["指标","数字","增长","成果"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f2f0e8",
  "accentColor": "#ff463b",
  "background": "#181819",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "让结果可以衡量",
  "items": "目标|完成",
  "subtitle": "示例数据 · 请替换为实际数值",
  "label": "METRIC",
  "number": "128",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("brutalist", ["title","subtitle","label","number","progress"], variants),
  Component: props => <SemanticCard pack="brutalist" kind="metric" {...props} />,
};

export const zineSemBarsDef: EffectDef<PackParams> = {

  id: "zine-sem-bars", name: "海报 · 数据条形图",
  addedAt: "2026-09-30",
  description: "条形按实际数值比例生长；条目格式为 名称:数值，缺值显示横线。", selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "brutalist", component: "semantic-bars", variants, semanticHints: ["数据","占比","统计","排名"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f2f0e8",
  "accentColor": "#ff463b",
  "background": "#181819",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "用数据看清差异",
  "items": "方案 A:35|方案 B:68|方案 C:92",
  "subtitle": "示例数据 · 请替换为实际数值",
  "label": "BARS",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("brutalist", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="brutalist" kind="bars" {...props} />,
};

export const zineSemWarningDef: EffectDef<PackParams> = {

  id: "zine-sem-warning", name: "海报 · 风险提醒",
  addedAt: "2026-09-30",
  description: "提醒符号与风险条目先后出现，强调边界和注意事项。", selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "brutalist", component: "semantic-warning", variants, semanticHints: ["风险","警告","注意","误区"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f2f0e8",
  "accentColor": "#ff463b",
  "background": "#181819",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "行动之前，先看边界",
  "items": "核对信息来源|确认适用条件|为意外留出余量",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "WARNING",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("brutalist", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="brutalist" kind="warning" {...props} />,
};

export const zineSemFormulaDef: EffectDef<PackParams> = {

  id: "zine-sem-formula", name: "海报 · 因果公式",
  addedAt: "2026-09-30",
  description: "条件、过程和结果分段出现，用加号与等号连接因果关系。", selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "brutalist", component: "semantic-formula", variants, semanticHints: ["公式","因果","原理","等于"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f2f0e8",
  "accentColor": "#ff463b",
  "background": "#181819",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "把原因和结果连起来",
  "items": "清晰目标|持续反馈|有效进步",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "FORMULA",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("brutalist", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="brutalist" kind="formula" {...props} />,
};

export const zineSemChecklistDef: EffectDef<PackParams> = {

  id: "zine-sem-checklist", name: "海报 · 核对清单",
  addedAt: "2026-09-30",
  description: "检查项逐条打勾，适合准备、验收和执行确认。", selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "brutalist", component: "semantic-checklist", variants, semanticHints: ["清单","检查","完成","准备"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f2f0e8",
  "accentColor": "#ff463b",
  "background": "#181819",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "开始前，逐项确认",
  "items": "目标已经明确|材料已经齐全|结果可以验证",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "CHECKLIST",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("brutalist", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="brutalist" kind="checklist" {...props} />,
};

export const zineSemProsconsDef: EffectDef<PackParams> = {

  id: "zine-sem-proscons", name: "海报 · 利弊矩阵",
  addedAt: "2026-09-30",
  description: "优点与限制交错落位，成对展示收益、代价与争议。", selfPosition: true, vTier: "half", tags: ["对撞并置"],
  stylePack: { id: "brutalist", component: "semantic-proscons", variants, semanticHints: ["利弊","优点","缺点","限制"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f2f0e8",
  "accentColor": "#ff463b",
  "background": "#181819",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "把利弊一起摆出来",
  "items": "优势：容易开始|限制：需要时间|优势：可以复用|限制：依赖反馈",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "PROSCONS",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("brutalist", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="brutalist" kind="proscons" {...props} />,
};

export const zineSemPyramidDef: EffectDef<PackParams> = {

  id: "zine-sem-pyramid", name: "海报 · 层级金字塔",
  addedAt: "2026-09-30",
  description: "从窄到宽逐层建立结构，展示优先级和基础支撑。", selfPosition: true, vTier: "half", tags: ["堆叠累积"],
  stylePack: { id: "brutalist", component: "semantic-pyramid", variants, semanticHints: ["层级","优先级","基础","结构"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f2f0e8",
  "accentColor": "#ff463b",
  "background": "#181819",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "从基础走向目标",
  "items": "最终目标|关键能力|基础资源",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "PYRAMID",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("brutalist", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="brutalist" kind="pyramid" {...props} />,
};

export const zineSemFunnelDef: EffectDef<PackParams> = {

  id: "zine-sem-funnel", name: "海报 · 筛选漏斗",
  addedAt: "2026-09-30",
  description: "逐层收窄的阶段依次出现，解释筛选、转化和聚焦。", selfPosition: true, vTier: "half", tags: ["堆叠累积"],
  stylePack: { id: "brutalist", component: "semantic-funnel", variants, semanticHints: ["漏斗","筛选","转化","聚焦"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f2f0e8",
  "accentColor": "#ff463b",
  "background": "#181819",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "从众多可能到明确选择",
  "items": "收集线索|验证条件|确定方案",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "FUNNEL",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("brutalist", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="brutalist" kind="funnel" {...props} />,
};

export const kineticSemCompareDef: EffectDef<PackParams> = {

  id: "kinetic-sem-compare", name: "动态文字 · 双栏对比",
  addedAt: "2026-09-30",
  description: "把两个方案左右并置，依次入场，展示差异与取舍。", selfPosition: true, vTier: "half", tags: ["对撞并置"],
  stylePack: { id: "kinetic", component: "semantic-compare", variants, semanticHints: ["对比","区别","前后","方案"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f6f5ef",
  "accentColor": "#dfff60",
  "background": "#17191d",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "两种方法，放在一起看",
  "items": "方案 A：快速开始|方案 B：长期积累",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "COMPARE",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("kinetic", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="kinetic" kind="compare" {...props} />,
};

export const kineticSemStepsDef: EffectDef<PackParams> = {

  id: "kinetic-sem-steps", name: "动态文字 · 步骤路线",
  addedAt: "2026-09-30",
  description: "编号节点沿横向路线依次出现，说明操作先后。", selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "kinetic", component: "semantic-steps", variants, semanticHints: ["步骤","流程","首先","然后"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f6f5ef",
  "accentColor": "#dfff60",
  "background": "#17191d",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "把过程拆成三步",
  "items": "明确目标|执行计划|复盘结果",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "STEPS",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("kinetic", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="kinetic" kind="steps" {...props} />,
};

export const kineticSemMetricDef: EffectDef<PackParams> = {

  id: "kinetic-sem-metric", name: "动态文字 · 指标计数",
  addedAt: "2026-09-30",
  description: "数值递增并展示独立可编辑的完成比例，突出量化结果。", selfPosition: true, vTier: "half", tags: ["滚动计数"],
  stylePack: { id: "kinetic", component: "semantic-metric", variants, semanticHints: ["指标","数字","增长","成果"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f6f5ef",
  "accentColor": "#dfff60",
  "background": "#17191d",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "让结果可以衡量",
  "items": "目标|完成",
  "subtitle": "示例数据 · 请替换为实际数值",
  "label": "METRIC",
  "number": "128",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("kinetic", ["title","subtitle","label","number","progress"], variants),
  Component: props => <SemanticCard pack="kinetic" kind="metric" {...props} />,
};

export const kineticSemQuoteDef: EffectDef<PackParams> = {

  id: "kinetic-sem-quote", name: "动态文字 · 引用摘录",
  addedAt: "2026-09-30",
  description: "放大引号与正文逐层浮现，副标题可填写来源。", selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "kinetic", component: "semantic-quote", variants, semanticHints: ["引用","金句","观点","摘录"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f6f5ef",
  "accentColor": "#dfff60",
  "background": "#17191d",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "值得记住的一句话",
  "items": "把注意力放在可以改变的事情上。",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "QUOTE",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("kinetic", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="kinetic" kind="quote" {...props} />,
};

export const kineticSemWarningDef: EffectDef<PackParams> = {

  id: "kinetic-sem-warning", name: "动态文字 · 风险提醒",
  addedAt: "2026-09-30",
  description: "提醒符号与风险条目先后出现，强调边界和注意事项。", selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "kinetic", component: "semantic-warning", variants, semanticHints: ["风险","警告","注意","误区"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f6f5ef",
  "accentColor": "#dfff60",
  "background": "#17191d",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "行动之前，先看边界",
  "items": "核对信息来源|确认适用条件|为意外留出余量",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "WARNING",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("kinetic", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="kinetic" kind="warning" {...props} />,
};

export const kineticSemFormulaDef: EffectDef<PackParams> = {

  id: "kinetic-sem-formula", name: "动态文字 · 因果公式",
  addedAt: "2026-09-30",
  description: "条件、过程和结果分段出现，用加号与等号连接因果关系。", selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "kinetic", component: "semantic-formula", variants, semanticHints: ["公式","因果","原理","等于"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f6f5ef",
  "accentColor": "#dfff60",
  "background": "#17191d",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "把原因和结果连起来",
  "items": "清晰目标|持续反馈|有效进步",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "FORMULA",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("kinetic", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="kinetic" kind="formula" {...props} />,
};

export const kineticSemProsconsDef: EffectDef<PackParams> = {

  id: "kinetic-sem-proscons", name: "动态文字 · 利弊矩阵",
  addedAt: "2026-09-30",
  description: "优点与限制交错落位，成对展示收益、代价与争议。", selfPosition: true, vTier: "half", tags: ["对撞并置"],
  stylePack: { id: "kinetic", component: "semantic-proscons", variants, semanticHints: ["利弊","优点","缺点","限制"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f6f5ef",
  "accentColor": "#dfff60",
  "background": "#17191d",
  "borderRadius": 0,
  "fontSize": 48,
  "title": "把利弊一起摆出来",
  "items": "优势：容易开始|限制：需要时间|优势：可以复用|限制：依赖反馈",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "PROSCONS",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("kinetic", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="kinetic" kind="proscons" {...props} />,
};

export const glassSemCompareDef: EffectDef<PackParams> = {

  id: "glass-sem-compare", name: "玻璃 · 双栏对比",
  addedAt: "2026-09-30",
  description: "把两个方案左右并置，依次入场，展示差异与取舍。", selfPosition: true, vTier: "half", tags: ["对撞并置"],
  stylePack: { id: "liquid-glass", component: "semantic-compare", variants, semanticHints: ["对比","区别","前后","方案"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f4f7ff",
  "accentColor": "#82d8ef",
  "background": "#273d59",
  "borderRadius": 36,
  "fontSize": 48,
  "title": "两种方法，放在一起看",
  "items": "方案 A：快速开始|方案 B：长期积累",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "COMPARE",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("liquid-glass", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="liquid-glass" kind="compare" {...props} />,
};

export const glassSemStepsDef: EffectDef<PackParams> = {

  id: "glass-sem-steps", name: "玻璃 · 步骤路线",
  addedAt: "2026-09-30",
  description: "编号节点沿横向路线依次出现，说明操作先后。", selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "liquid-glass", component: "semantic-steps", variants, semanticHints: ["步骤","流程","首先","然后"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f4f7ff",
  "accentColor": "#82d8ef",
  "background": "#273d59",
  "borderRadius": 36,
  "fontSize": 48,
  "title": "把过程拆成三步",
  "items": "明确目标|执行计划|复盘结果",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "STEPS",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("liquid-glass", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="liquid-glass" kind="steps" {...props} />,
};

export const glassSemMetricDef: EffectDef<PackParams> = {

  id: "glass-sem-metric", name: "玻璃 · 指标计数",
  addedAt: "2026-09-30",
  description: "数值递增并展示独立可编辑的完成比例，突出量化结果。", selfPosition: true, vTier: "half", tags: ["滚动计数"],
  stylePack: { id: "liquid-glass", component: "semantic-metric", variants, semanticHints: ["指标","数字","增长","成果"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f4f7ff",
  "accentColor": "#82d8ef",
  "background": "#273d59",
  "borderRadius": 36,
  "fontSize": 48,
  "title": "让结果可以衡量",
  "items": "目标|完成",
  "subtitle": "示例数据 · 请替换为实际数值",
  "label": "METRIC",
  "number": "128",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("liquid-glass", ["title","subtitle","label","number","progress"], variants),
  Component: props => <SemanticCard pack="liquid-glass" kind="metric" {...props} />,
};

export const glassSemBarsDef: EffectDef<PackParams> = {

  id: "glass-sem-bars", name: "玻璃 · 数据条形图",
  addedAt: "2026-09-30",
  description: "条形按实际数值比例生长；条目格式为 名称:数值，缺值显示横线。", selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "liquid-glass", component: "semantic-bars", variants, semanticHints: ["数据","占比","统计","排名"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f4f7ff",
  "accentColor": "#82d8ef",
  "background": "#273d59",
  "borderRadius": 36,
  "fontSize": 48,
  "title": "用数据看清差异",
  "items": "方案 A:35|方案 B:68|方案 C:92",
  "subtitle": "示例数据 · 请替换为实际数值",
  "label": "BARS",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("liquid-glass", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="liquid-glass" kind="bars" {...props} />,
};

export const glassSemTimelineDef: EffectDef<PackParams> = {

  id: "glass-sem-timeline", name: "玻璃 · 事件时间线",
  addedAt: "2026-09-30",
  description: "节点沿纵轴依次展开，讲述阶段、时间和发展过程。", selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "liquid-glass", component: "semantic-timeline", variants, semanticHints: ["时间线","历史","阶段","演进"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f4f7ff",
  "accentColor": "#82d8ef",
  "background": "#273d59",
  "borderRadius": 36,
  "fontSize": 48,
  "title": "每个阶段，都有下一步",
  "items": "起点：发现问题|中段：寻找证据|现在：形成结论",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "TIMELINE",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("liquid-glass", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="liquid-glass" kind="timeline" {...props} />,
};

export const glassSemQuoteDef: EffectDef<PackParams> = {

  id: "glass-sem-quote", name: "玻璃 · 引用摘录",
  addedAt: "2026-09-30",
  description: "放大引号与正文逐层浮现，副标题可填写来源。", selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "liquid-glass", component: "semantic-quote", variants, semanticHints: ["引用","金句","观点","摘录"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f4f7ff",
  "accentColor": "#82d8ef",
  "background": "#273d59",
  "borderRadius": 36,
  "fontSize": 48,
  "title": "值得记住的一句话",
  "items": "把注意力放在可以改变的事情上。",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "QUOTE",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("liquid-glass", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="liquid-glass" kind="quote" {...props} />,
};

export const glassSemWarningDef: EffectDef<PackParams> = {

  id: "glass-sem-warning", name: "玻璃 · 风险提醒",
  addedAt: "2026-09-30",
  description: "提醒符号与风险条目先后出现，强调边界和注意事项。", selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "liquid-glass", component: "semantic-warning", variants, semanticHints: ["风险","警告","注意","误区"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f4f7ff",
  "accentColor": "#82d8ef",
  "background": "#273d59",
  "borderRadius": 36,
  "fontSize": 48,
  "title": "行动之前，先看边界",
  "items": "核对信息来源|确认适用条件|为意外留出余量",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "WARNING",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("liquid-glass", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="liquid-glass" kind="warning" {...props} />,
};

export const glassSemCycleDef: EffectDef<PackParams> = {

  id: "glass-sem-cycle", name: "玻璃 · 反馈闭环",
  addedAt: "2026-09-30",
  description: "环形连线描画后节点浮现，解释迭代、复盘和循环。", selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "liquid-glass", component: "semantic-cycle", variants, semanticHints: ["循环","闭环","迭代","反馈"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f4f7ff",
  "accentColor": "#82d8ef",
  "background": "#273d59",
  "borderRadius": 36,
  "fontSize": 48,
  "title": "用反馈推动下一轮",
  "items": "行动|观察|复盘|调整",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "CYCLE",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("liquid-glass", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="liquid-glass" kind="cycle" {...props} />,
};

export const glassSemBalanceDef: EffectDef<PackParams> = {

  id: "glass-sem-balance", name: "玻璃 · 取舍天平",
  addedAt: "2026-09-30",
  description: "两侧方案悬挂在可倾斜横梁上，用比例参数表达取舍倾向。", selfPosition: true, vTier: "half", tags: ["对撞并置"],
  stylePack: { id: "liquid-glass", component: "semantic-balance", variants, semanticHints: ["权衡","成本","收益","取舍"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f4f7ff",
  "accentColor": "#82d8ef",
  "background": "#273d59",
  "borderRadius": 36,
  "fontSize": 48,
  "title": "找到适合自己的平衡",
  "items": "投入的成本|获得的价值",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "BALANCE",
  "number": "01",
  "keyword": "重点",
  "progress": 65
} },
  controls: packControls("liquid-glass", ["title","subtitle","label","items","progress"], variants),
  Component: props => <SemanticCard pack="liquid-glass" kind="balance" {...props} />,
};

export const glassSemFunnelDef: EffectDef<PackParams> = {

  id: "glass-sem-funnel", name: "玻璃 · 筛选漏斗",
  addedAt: "2026-09-30",
  description: "逐层收窄的阶段依次出现，解释筛选、转化和聚焦。", selfPosition: true, vTier: "half", tags: ["堆叠累积"],
  stylePack: { id: "liquid-glass", component: "semantic-funnel", variants, semanticHints: ["漏斗","筛选","转化","聚焦"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#f4f7ff",
  "accentColor": "#82d8ef",
  "background": "#273d59",
  "borderRadius": 36,
  "fontSize": 48,
  "title": "从众多可能到明确选择",
  "items": "收集线索|验证条件|确定方案",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "FUNNEL",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("liquid-glass", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="liquid-glass" kind="funnel" {...props} />,
};

export const doodleSemMetricDef: EffectDef<PackParams> = {

  id: "doodle-sem-metric", name: "手绘 · 指标计数",
  addedAt: "2026-09-30",
  description: "数值递增并展示独立可编辑的完成比例，突出量化结果。", selfPosition: true, vTier: "half", tags: ["滚动计数"],
  stylePack: { id: "doodle", component: "semantic-metric", variants, semanticHints: ["指标","数字","增长","成果"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#26384b",
  "accentColor": "#e56550",
  "background": "#fff9ea",
  "borderRadius": 14,
  "fontSize": 48,
  "title": "让结果可以衡量",
  "items": "目标|完成",
  "subtitle": "示例数据 · 请替换为实际数值",
  "label": "METRIC",
  "number": "128",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("doodle", ["title","subtitle","label","number","progress"], variants),
  Component: props => <SemanticCard pack="doodle" kind="metric" {...props} />,
};

export const doodleSemBarsDef: EffectDef<PackParams> = {

  id: "doodle-sem-bars", name: "手绘 · 数据条形图",
  addedAt: "2026-09-30",
  description: "条形按实际数值比例生长；条目格式为 名称:数值，缺值显示横线。", selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "doodle", component: "semantic-bars", variants, semanticHints: ["数据","占比","统计","排名"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#26384b",
  "accentColor": "#e56550",
  "background": "#fff9ea",
  "borderRadius": 14,
  "fontSize": 48,
  "title": "用数据看清差异",
  "items": "方案 A:35|方案 B:68|方案 C:92",
  "subtitle": "示例数据 · 请替换为实际数值",
  "label": "BARS",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("doodle", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="doodle" kind="bars" {...props} />,
};

export const doodleSemQuoteDef: EffectDef<PackParams> = {

  id: "doodle-sem-quote", name: "手绘 · 引用摘录",
  addedAt: "2026-09-30",
  description: "放大引号与正文逐层浮现，副标题可填写来源。", selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "doodle", component: "semantic-quote", variants, semanticHints: ["引用","金句","观点","摘录"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#26384b",
  "accentColor": "#e56550",
  "background": "#fff9ea",
  "borderRadius": 14,
  "fontSize": 48,
  "title": "值得记住的一句话",
  "items": "把注意力放在可以改变的事情上。",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "QUOTE",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("doodle", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="doodle" kind="quote" {...props} />,
};

export const doodleSemWarningDef: EffectDef<PackParams> = {

  id: "doodle-sem-warning", name: "手绘 · 风险提醒",
  addedAt: "2026-09-30",
  description: "提醒符号与风险条目先后出现，强调边界和注意事项。", selfPosition: true, vTier: "half", tags: ["推近定格"],
  stylePack: { id: "doodle", component: "semantic-warning", variants, semanticHints: ["风险","警告","注意","误区"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#26384b",
  "accentColor": "#e56550",
  "background": "#fff9ea",
  "borderRadius": 14,
  "fontSize": 48,
  "title": "行动之前，先看边界",
  "items": "核对信息来源|确认适用条件|为意外留出余量",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "WARNING",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("doodle", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="doodle" kind="warning" {...props} />,
};

export const doodleSemFormulaDef: EffectDef<PackParams> = {

  id: "doodle-sem-formula", name: "手绘 · 因果公式",
  addedAt: "2026-09-30",
  description: "条件、过程和结果分段出现，用加号与等号连接因果关系。", selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "doodle", component: "semantic-formula", variants, semanticHints: ["公式","因果","原理","等于"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#26384b",
  "accentColor": "#e56550",
  "background": "#fff9ea",
  "borderRadius": 14,
  "fontSize": 48,
  "title": "把原因和结果连起来",
  "items": "清晰目标|持续反馈|有效进步",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "FORMULA",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("doodle", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="doodle" kind="formula" {...props} />,
};

export const doodleSemChecklistDef: EffectDef<PackParams> = {

  id: "doodle-sem-checklist", name: "手绘 · 核对清单",
  addedAt: "2026-09-30",
  description: "检查项逐条打勾，适合准备、验收和执行确认。", selfPosition: true, vTier: "half", tags: ["逐条落位"],
  stylePack: { id: "doodle", component: "semantic-checklist", variants, semanticHints: ["清单","检查","完成","准备"] },
  defaults: { ...PACK_DEFAULTS, ...{
  "variant": "sequence",
  "color": "#26384b",
  "accentColor": "#e56550",
  "background": "#fff9ea",
  "borderRadius": 14,
  "fontSize": 48,
  "title": "开始前，逐项确认",
  "items": "目标已经明确|材料已经齐全|结果可以验证",
  "subtitle": "内容示例 · 可按口播修改",
  "label": "CHECKLIST",
  "number": "01",
  "keyword": "重点",
  "progress": 76
} },
  controls: packControls("doodle", ["title","subtitle","label","items"], variants),
  Component: props => <SemanticCard pack="doodle" kind="checklist" {...props} />,
};

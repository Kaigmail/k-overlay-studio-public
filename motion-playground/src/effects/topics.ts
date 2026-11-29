/**
 * 效果库检索:每张卡都回答三件事 —— 讲什么内容(大类 → 用途组)、什么风格、哪一批加的。
 * 方案见 功能文档/进行中/效果库检索重设计.md(方案 B)。
 *
 * 「用途组」就是 registry 里按功能分的那 18 组(开场·章节·结尾、一个数字……)。
 * 风格包里的卡不在这些组里,这里替它们认一个用途组:
 *   1. 标了 fn(节目组/手账/财经/专业)→ 按 FN_GROUP 自动认
 *   2. 没标 fn 的老风格包 → 查 STYLE_CARD_GROUP 手工表
 * 新卡要么放进用途组,要么写 fn,要么进手工表 —— `npm run check:topics` 一张不漏地查。
 */
import type { CardFn } from "./cardFn";
import type { EffectDef } from "./types";

/** 内容大类 → 底下的用途组(组名和 registry 的 EFFECT_GROUPS 标题一致) */
export const TOPICS = [
  { name: "开场结尾", groups: ["开场·章节·结尾"] },
  { name: "观点金句", groups: ["金句观点", "文字特效"] },
  { name: "数字数据", groups: ["一个数字", "数据图表"] },
  { name: "对比反转", groups: ["对比取舍", "反转·痛点"] },
  { name: "步骤机制", groups: ["步骤流程", "机制演示"] },
  { name: "要点结构", groups: ["信息结构"] },
  { name: "讲解标注", groups: ["讲解标注"] },
  { name: "图片视频", groups: ["截图·文档·界面", "视频·作品集"] },
  { name: "字幕", groups: ["动效字幕"] },
  { name: "运镜常驻", groups: ["运镜·版式", "常驻层", "背景·衬底"] },
  { name: "情绪综艺", groups: ["情绪·综艺"] },
] as const;

export type TopicName = (typeof TOPICS)[number]["name"];
export type UsageGroup = (typeof TOPICS)[number]["groups"][number];

export const USAGE_GROUPS: readonly UsageGroup[] = TOPICS.flatMap((t) => t.groups);

const GROUP_TOPIC = new Map<string, TopicName>(TOPICS.flatMap((t) => t.groups.map((g) => [g, t.name] as const)));
export const topicOfGroup = (group: string): TopicName | undefined => GROUP_TOPIC.get(group);

/** 标了功能的风格卡 → 用途组 */
export const FN_GROUP: Record<CardFn, UsageGroup> = {
  "opening-title": "开场·章节·结尾",
  chapter: "开场·章节·结尾",
  cta: "开场·章节·结尾",
  quote: "金句观点",
  verdict: "金句观点",
  keyword: "文字特效",
  metric: "一个数字",
  share: "数据图表",
  rank: "数据图表",
  trend: "数据图表",
  versus: "对比取舍",
  flip: "反转·痛点",
  steps: "步骤流程",
  timeline: "步骤流程",
  checklist: "信息结构",
  outline: "信息结构",
  points: "信息结构",
  term: "讲解标注",
  pointer: "讲解标注",
  person: "讲解标注",
  shot: "截图·文档·界面",
  gallery: "视频·作品集",
  video: "视频·作品集",
  persistent: "常驻层",
  camera: "运镜·版式",
  caption: "动效字幕",
};

/** 没标功能的老风格包卡,逐张看介绍归的(2026-11-21)。归错了直接改这里 */
export const STYLE_CARD_GROUP: Record<string, UsageGroup> = {
  // 综艺风
  "variety-impact": "反转·痛点",
  "variety-reaction": "情绪·综艺",
  "variety-bubble": "情绪·综艺",
  "variety-reveal": "反转·痛点",
  "variety-versus": "对比取舍",
  "variety-score": "一个数字",
  "variety-vote": "对比取舍",
  "variety-countdown": "情绪·综艺",
  "variety-mission": "信息结构",
  "variety-award": "讲解标注",
  "variety-nameplate": "讲解标注",
  "variety-qa": "讲解标注",
  "variety-ranking": "数据图表",
  "variety-photo": "截图·文档·界面",
  "variety-celebrate": "开场·章节·结尾",
  // 赛博朋克风
  "cyber-neon": "开场·章节·结尾",
  "cyber-terminal": "文字特效",
  "cyber-alert": "反转·痛点",
  "cyber-identity": "讲解标注",
  "cyber-target": "讲解标注",
  "cyber-radar": "机制演示",
  "cyber-energy": "一个数字",
  "cyber-data": "数据图表",
  "cyber-network": "信息结构",
  "cyber-flow": "步骤流程",
  "cyber-hologram": "信息结构",
  "cyber-access": "机制演示",
  "cyber-map": "机制演示",
  "cyber-spectrum": "背景·衬底",
  "cyber-mission": "信息结构",
  // 粗野海报风
  "zine-headline": "开场·章节·结尾",
  "zine-poster": "金句观点",
  "zine-tear": "反转·痛点",
  "zine-stamp": "金句观点",
  "zine-xerox": "背景·衬底",
  "zine-sem-compare": "对比取舍",
  "zine-sem-steps": "步骤流程",
  "zine-sem-metric": "一个数字",
  "zine-sem-bars": "数据图表",
  "zine-sem-warning": "反转·痛点",
  "zine-sem-formula": "机制演示",
  "zine-sem-checklist": "信息结构",
  "zine-sem-proscons": "对比取舍",
  "zine-sem-pyramid": "信息结构",
  "zine-sem-funnel": "机制演示",
  // 动态文字风
  "kinetic-keyword": "文字特效",
  "kinetic-reveal": "文字特效",
  "kinetic-bounce": "文字特效",
  "kinetic-stretch": "文字特效",
  "kinetic-slide": "文字特效",
  "kinetic-rotate": "文字特效",
  "kinetic-hero": "开场·章节·结尾",
  "kinetic-focus": "文字特效",
  "kinetic-sem-compare": "对比取舍",
  "kinetic-sem-steps": "步骤流程",
  "kinetic-sem-metric": "一个数字",
  "kinetic-sem-quote": "金句观点",
  "kinetic-sem-warning": "反转·痛点",
  "kinetic-sem-formula": "机制演示",
  "kinetic-sem-proscons": "对比取舍",
  // 液态玻璃风
  "glass-card": "一个数字",
  "glass-panel": "信息结构",
  "glass-tag": "信息结构",
  "glass-button": "开场·章节·结尾",
  "glass-orb": "背景·衬底",
  "glass-sem-compare": "对比取舍",
  "glass-sem-steps": "步骤流程",
  "glass-sem-metric": "一个数字",
  "glass-sem-bars": "数据图表",
  "glass-sem-timeline": "步骤流程",
  "glass-sem-quote": "金句观点",
  "glass-sem-warning": "反转·痛点",
  "glass-sem-cycle": "机制演示",
  "glass-sem-balance": "对比取舍",
  "glass-sem-funnel": "机制演示",
  // 手绘故事风
  "doodle-stickman": "情绪·综艺",
  "doodle-arrow": "讲解标注",
  "doodle-circle": "讲解标注",
  "doodle-icon": "讲解标注",
  "doodle-process": "步骤流程",
  "doodle-speech": "情绪·综艺",
  "doodle-relationship": "信息结构",
  "doodle-before-after": "对比取舍",
  "doodle-scene": "情绪·综艺",
  "doodle-sem-metric": "一个数字",
  "doodle-sem-bars": "数据图表",
  "doodle-sem-quote": "金句观点",
  "doodle-sem-warning": "反转·痛点",
  "doodle-sem-formula": "机制演示",
  "doodle-sem-checklist": "信息结构",
};

/** 「也能讲 X」:主类之外,选这个大类时排在最底下一节。只给真跨界的少数卡 */
export const ALSO_TOPICS: Record<string, TopicName[]> = {
  "dumbbell-gap": ["数字数据"],
  "sankey-flow": ["数字数据"],
  "variety-vote": ["数字数据"],
  "kinetic-hero": ["数字数据"],
  "glass-orb": ["数字数据"],
  "cyber-hologram": ["数字数据"],
};

/** 加入批次的名字(按 addedAt)。没写名字的批次只显示日期和张数 */
export const BATCH_NAMES: Record<string, string> = {
  "2026-09-30": "首批登记",
  "2026-10-22": "叙事卡 · AI 时代人才",
  "2026-10-23": "数据卡",
  "2026-10-24": "稀缺人才沉淀",
  "2026-11-01": "四套风格系列",
  "2026-11-02": "手账风补卡",
  "2026-11-20": "转场运镜",
  "2026-11-21": "转场运镜 + 过程卡",
};

/** 没写 addedAt 的老卡归到这一批 */
export const BATCH_OLD = "更早";

export const batchOf = (e: EffectDef<any>) => e.addedAt ?? BATCH_OLD;
export const batchLabel = (date: string, count: number) =>
  date === BATCH_OLD ? `更早加入 · ${count} 张` : `${date.slice(5)}${BATCH_NAMES[date] ? ` · ${BATCH_NAMES[date]}` : ""} · ${count} 张`;

/**
 * 口播大白话 → 卡里常写的词。搜索时一个词命中原词或任一同义词都算。
 * 收录用户搜索时常用、卡片介绍里未使用的说法。
 */
export const SEARCH_SYNONYMS: Record<string, string[]> = {
  数据卡: ["数字数据"],
  数据: ["数字数据"],
  图表: ["数据图表", "柱", "折线", "占比"],
  数字: ["一个数字", "数字数据", "计数"],
  涨了: ["增长", "趋势", "走势", "折线", "上涨"],
  增长: ["趋势", "走势", "折线", "上涨"],
  翻倍: ["增长", "倍"],
  趋势: ["走势", "折线", "增长"],
  百分之: ["占比", "百分比", "比例"],
  比例: ["占比", "百分比"],
  排第几: ["排名", "名次"],
  前三: ["排名", "名次", "领奖台"],
  第一: ["排名", "名次"],
  vs: ["对比", "对阵", "取舍"],
  还是: ["对比", "取舍"],
  二选一: ["对比", "取舍"],
  第一步: ["步骤", "流程"],
  怎么做: ["步骤", "流程"],
  流程: ["步骤"],
  原理: ["机制演示"],
  开头: ["开场", "片头"],
  结尾: ["收尾", "关注号召"],
  关注: ["关注号召", "收尾"],
  名字: ["人名", "身份"],
  截图: ["截图·文档·界面", "界面"],
  转场: ["开场·章节·结尾", "运镜"],
};

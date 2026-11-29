import type { StyleRecipe } from "../../styleRecipe";

/**
 * 专业风的配方数据,走统一格式 StyleRecipe。tokens 只放样式:
 * hue 色调 · popColor 重点色(空 = 暖金) · accentColor 强调色(细线和小字) · typeface 字体 · material 材质 · shape 形状 ·
 * carrier 叠在人身上时的托底 · tone 全屏卡深浅 · arrange 版式倾向(第几种,0 起)· seed 随机码(0 = 不变化)
 */
export type ProHue = "navy" | "charcoal" | "forest" | "wine" | "ochre";
export type ProMaterial = "matte" | "hairline" | "sheer";
export type ProShape = "square" | "soft" | "bevel";
export type ProCarrier = "scrim" | "fog" | "plate" | "behind";
export type ProTone = "navy" | "ivory";

export const PRO_BASE = {
  hue: "navy" as string, popColor: "" as string, accentColor: "" as string, typeface: "serif" as string, material: "matte" as string,
  shape: "square" as string, carrier: "scrim" as string, tone: "navy" as string, arrange: 0, seed: 0,
};

const recipe = (id: string, label: string, note: string, tokens: Partial<typeof PRO_BASE>): StyleRecipe => ({ version: 1, style: "pro", id, label, note, tokens });

export const PRO_RECIPES: StyleRecipe[] = [
  recipe("gov-navy", "藏青公文", "默认气质,宋体,一侧压暗", { hue: "navy", typeface: "serif", material: "matte", shape: "square", carrier: "scrim", tone: "navy", arrange: 0, seed: 0 }),
  recipe("ivory-page", "象牙白页", "亮画面用,细线框,白页", { hue: "navy", typeface: "serif", material: "hairline", shape: "square", carrier: "fog", tone: "ivory", arrange: 0, seed: 101 }),
  recipe("charcoal-sans", "炭黑黑体", "现代,黑体,第二种版式", { hue: "charcoal", typeface: "sans", material: "hairline", shape: "square", carrier: "scrim", tone: "navy", arrange: 1, seed: 207 }),
  recipe("forest-firm", "墨绿事务所", "立体底板,圆角", { hue: "forest", typeface: "serif", material: "matte", shape: "soft", carrier: "plate", tone: "navy", arrange: 1, seed: 313 }),
  recipe("wine-steady", "酒红沉稳", "切角底板,第三种版式", { hue: "wine", typeface: "serif", material: "matte", shape: "bevel", carrier: "plate", tone: "navy", arrange: 2, seed: 419 }),
  recipe("ivory-charcoal", "白页炭字", "白页,黑体,第三种版式", { hue: "charcoal", typeface: "sans", material: "matte", shape: "soft", carrier: "fog", tone: "ivory", arrange: 2, seed: 523 }),
  recipe("slate-report", "灰蓝报告", "半透面,黑体,灰蓝强调", { hue: "navy", accentColor: "#8FA6BF", typeface: "sans", material: "sheer", shape: "square", carrier: "scrim", tone: "navy", arrange: 1, seed: 631 }),
  recipe("copper-line", "炭黑铜线", "细线框,铜色强调", { hue: "charcoal", accentColor: "#B8A47E", typeface: "serif", material: "hairline", shape: "bevel", carrier: "scrim", tone: "navy", arrange: 2, seed: 743 }),
];

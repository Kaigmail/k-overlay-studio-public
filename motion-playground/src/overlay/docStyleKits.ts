import type { StyleRecipe } from "../effects/styleRecipe";

/**
 * 整片配方(doc.styleKits)的「当前值」。
 * def.pipAt 是纯函数,只拿得到卡片参数,读不到 React 上下文;头像造型又必须预览和导出一致,
 * 所以 App 和 ExportView 渲染时写入这里,卡片和 pipAt 读取。
 */
export type StyleKits = Record<string, StyleRecipe>;

let current: StyleKits | undefined;

export function setDocStyleKits(kits: StyleKits | undefined) {
  current = kits;
}

export function getDocStyleKit(style: string): StyleRecipe | undefined {
  return current?.[style];
}

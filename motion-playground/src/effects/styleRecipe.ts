/**
 * 风格配方的统一格式。各套风格的 tokens 内容各不相同,外层和取值顺序只有这一份。
 *
 * 取值顺序:KitBase(卡的默认)→ 整片配方(doc.styleKits[style])→ 这张卡选的配方(params.recipe)→ 这张卡自己改的值。
 * 配方只管样式,不碰内容:tokens 里不放 cardFn.ts 约定的内容名称。
 * 导出给别人的就是一个 StyleRecipe 的 JSON 文件。
 */
export type RecipeTokens = Record<string, string | number | boolean>;

export interface StyleRecipe {
  version: 1;
  /** 属于哪套风格,和风格目录名相同:scrap、zy、pro、fin、lin */
  style: string;
  id: string;
  label: string;
  note?: string;
  tokens: RecipeTokens;
}

/** 一套风格对外的唯一入口,放在 hud/<风格>/index.ts。registry.ts 里只接这一个对象 */
export interface StyleSet<E = unknown> {
  id: string;
  title: string;
  effects: E[];
  recipes: StyleRecipe[];
}

/** 读别人给的配方文件。不合格返回 null,不抛错;风格对不上也返回 null */
export function parseRecipe(raw: unknown, style: string): StyleRecipe | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<StyleRecipe>;
  if (r.version !== 1 || r.style !== style) return null;
  if (typeof r.id !== "string" || !r.id || typeof r.label !== "string" || !r.label) return null;
  if (!r.tokens || typeof r.tokens !== "object" || Array.isArray(r.tokens)) return null;
  const ok = Object.values(r.tokens).every((v) => ["string", "number", "boolean"].includes(typeof v));
  return ok ? (r as StyleRecipe) : null;
}

/** 按统一顺序算出这张卡最终的样式。overrides 里空字符串和 undefined 表示跟随上一层 */
export function resolveTokens<T extends RecipeTokens>(
  base: T,
  whole: StyleRecipe | null | undefined,
  own: StyleRecipe | null | undefined,
  overrides: Partial<Record<keyof T, unknown>> = {},
): T {
  const out: RecipeTokens = { ...base, ...whole?.tokens, ...own?.tokens };
  for (const [k, v] of Object.entries(overrides)) {
    if (v !== "" && v !== undefined && v !== null) out[k] = v as string | number | boolean;
  }
  return out as T;
}

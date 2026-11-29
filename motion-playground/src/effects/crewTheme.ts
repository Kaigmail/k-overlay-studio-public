import { parseRecipe, resolveTokens, type RecipeTokens, type StyleRecipe } from "./styleRecipe";

/**
 * 节目组风格的配方和解析。纯函数,不依赖 React。
 * 取值顺序走 resolveTokens:卡的默认(CREW_BASE)→ 整片配方(doc.styleKits.zy)→ recipe 选的配方 → 这张改的值。
 */
export const CREW_PALETTES = ["acid", "candy", "mono", "neon", "paper", "soda", "pop", "earth", "custom"] as const;
export const CREW_SHAPES = ["mixed", "squircle", "circle", "flower", "arch", "burst"] as const;
export const CREW_MATERIALS = ["flat", "sticker", "outline", "halftone", "gloss"] as const;
export type CrewPalette = (typeof CREW_PALETTES)[number];
export type CrewShapeSet = (typeof CREW_SHAPES)[number];
export type CrewMaterial = (typeof CREW_MATERIALS)[number];

/** 配方的 tokens。只管样式,不放内容字段 */
export type CrewTheme = {
  palette: CrewPalette;
  colorA: string;
  colorB: string;
  colorC: string;
  shapeSet: CrewShapeSet;
  tilt: number;
  material: CrewMaterial;
  /** 字体名;空 = 跟编辑台的全局字体 */
  font: string;
  /** 手工随机码:同一个数字结果永远相同;0 = 不打乱 */
  seed: number;
};

export const CREW_BASE: CrewTheme = {
  palette: "acid", colorA: "#00d1b2", colorB: "#ff4d8d", colorC: "#ffd23f",
  shapeSet: "mixed", tilt: 1, material: "flat", font: "", seed: 0,
};

const recipe = (id: string, label: string, tokens: Partial<CrewTheme>): StyleRecipe =>
  ({ version: 1, style: "zy", id, label, tokens: { font: "", ...tokens } as RecipeTokens });

/** 内置配方:彼此要一眼看得出差别,不是只换颜色 */
export const CREW_RECIPES: StyleRecipe[] = [
  recipe("acid", "酸性撞色", { palette: "acid", shapeSet: "mixed", tilt: 1, material: "flat" }),
  recipe("candy", "奶油糖果", { palette: "candy", shapeSet: "circle", tilt: 0.5, material: "flat" }),
  recipe("mono", "黑白一红", { palette: "mono", shapeSet: "squircle", tilt: 0, material: "outline" }),
  recipe("neon", "夜店霓虹", { palette: "neon", shapeSet: "burst", tilt: 1.4, material: "gloss" }),
  recipe("paper", "旧报纸", { palette: "paper", shapeSet: "arch", tilt: 0.8, material: "halftone", font: "庞门正道标题体" }),
  recipe("soda", "果冻汽水", { palette: "soda", shapeSet: "flower", tilt: 1.1, material: "gloss" }),
  recipe("pop", "白边贴纸", { palette: "pop", shapeSet: "squircle", tilt: 1.8, material: "sticker" }),
  recipe("earth", "大地复古", { palette: "earth", shapeSet: "arch", tilt: 0.3, material: "flat", font: "优设标题黑" }),
];

/** 单张卡上和外观有关的参数。"auto" / 负数 / 0 都表示跟随上一层 */
export interface CrewCardLook {
  recipe?: string;
  recipeData?: unknown;
  palette?: string;
  colorA?: string;
  colorB?: string;
  colorC?: string;
  shapeSet?: string;
  tilt?: number;
  material?: string;
  font?: string;
  seed?: number;
}

const HEX = /^#[0-9a-f]{6}$/i;
const auto = (v: string | undefined) => (v === "auto" ? undefined : v);

/** 算这张卡最终的样式。whole 是整片配方。别人给的配方可能写错,不认识的值退回默认 */
export function resolveCrew(whole: StyleRecipe | null | undefined, card: CrewCardLook): CrewTheme {
  const custom = card.palette === "custom";
  const t = resolveTokens(CREW_BASE, whole, parseRecipe(card.recipeData, "zy") ?? CREW_RECIPES.find((r) => r.id === card.recipe), {
    palette: auto(card.palette),
    // 单张选自定义色才用单张的颜色
    colorA: custom ? card.colorA : undefined,
    colorB: custom ? card.colorB : undefined,
    colorC: custom ? card.colorC : undefined,
    shapeSet: auto(card.shapeSet),
    tilt: typeof card.tilt === "number" && card.tilt >= 0 ? card.tilt : undefined,
    material: auto(card.material),
    font: card.font === "global" ? undefined : auto(card.font),
    seed: card.seed || undefined,
  });
  return {
    palette: CREW_PALETTES.includes(t.palette) ? t.palette : CREW_BASE.palette,
    colorA: HEX.test(t.colorA) ? t.colorA : CREW_BASE.colorA,
    colorB: HEX.test(t.colorB) ? t.colorB : CREW_BASE.colorB,
    colorC: HEX.test(t.colorC) ? t.colorC : CREW_BASE.colorC,
    shapeSet: CREW_SHAPES.includes(t.shapeSet) ? t.shapeSet : CREW_BASE.shapeSet,
    tilt: typeof t.tilt === "number" && t.tilt >= 0 && t.tilt <= 3 ? t.tilt : CREW_BASE.tilt,
    material: CREW_MATERIALS.includes(t.material) ? t.material : CREW_BASE.material,
    font: card.font === "global" || typeof t.font !== "string" ? "" : t.font.slice(0, 60),
    seed: typeof t.seed === "number" && Number.isFinite(t.seed) ? Math.round(t.seed) : 0,
  };
}

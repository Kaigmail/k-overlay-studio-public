import type { StyleRecipe } from "../../styleRecipe";

/**
 * 手账风的配方:一整套「纸、墨、字、材质、形状」。不止换色,换一套画面气质就变。
 * 外层格式和取值顺序在 effects/styleRecipe.ts,这里只放 tokens。纯数据,导出页也读得到。
 */
export type KitTokens = {
  paper: string;
  ink: string;
  /** 纸片、便签这些小块的底色和字色(深色纸上它们还是浅的,字才读得清) */
  card: string;
  cardInk: string;
  accent: string;
  accent2: string;
  accent3: string;
  accent4: string;
  /** 铺在强调色上的字 */
  onAccent: string;
  desk: string;
  /** 牛皮纸这类盖面 */
  cover: string;
  /** 章节转场的大笔刷 */
  brush: string;
  tape: string;
  hand: string;
  display: string;
  num: string;
  texture: string;
  shape: string;
  /** 撕边幅度 %,100 = 默认 */
  edge: number;
  /** 倾斜幅度 %,100 = 默认 */
  tilt: number;
};

export const KIT_BASE: KitTokens = {
  paper: "#f1e9d8", ink: "#2b261e", card: "#fbf7ec", cardInk: "#2b261e",
  accent: "#a92f22", accent2: "#f0b429", accent3: "#26455a", accent4: "#4d6b4e", onAccent: "#fbf4e4",
  desk: "#31473f", cover: "#c6a673", brush: "#1c1a16", tape: "rgba(214,178,96,.68)",
  hand: "hannotate", display: "black", num: "georgia", texture: "grid", shape: "card", edge: 100, tilt: 100,
};

const r = (id: string, label: string, note: string, tokens: Partial<KitTokens>): StyleRecipe => ({ version: 1, style: "scrap", id, label, note, tokens });

export const SCRAP_RECIPES: StyleRecipe[] = [
  r("notebook", "手账本", "米白方格、手札字、红笔", { paper: "#f1e9d8", texture: "grid" }),
  r("kraft", "牛皮档案", "牛皮纸、楷体、蓝印章、撕得更狠", { paper: "#c9a877", ink: "#2c1e10", card: "#efe2c6", cardInk: "#2c1e10", accent: "#1f3f66", accent2: "#8a2f1c", accent3: "#50381c", accent4: "#6a6a32", desk: "#3a2a18", cover: "#e6d4ad", brush: "#2c1e10", tape: "rgba(244,236,214,.78)", hand: "kaiti", display: "songti", num: "songti", texture: "kraft", edge: 170, tilt: 80 }),
  r("blueprint", "蓝晒图纸", "深蓝底白线、等宽数字、直角不撕、几乎不歪", { paper: "#17406b", ink: "#eef5fb", card: "#eef5fb", cardInk: "#17406b", accent: "#ffd24a", accent2: "#7fd4ff", accent3: "#0d2a49", accent4: "#3f7fa8", onAccent: "#17406b", desk: "#0d2a49", cover: "#2b5e8f", brush: "#0d2a49", tape: "rgba(238,245,251,.3)", hand: "hannotate", display: "mono", num: "mono", texture: "blueprint", shape: "square", tilt: 15 }),
  r("chalk", "黑板粉笔", "墨绿黑板、粉笔字、手写大标题", { paper: "#20302b", ink: "#f1efe6", card: "#f1efe6", cardInk: "#20302b", accent: "#f2c14e", accent2: "#ef8a7a", accent3: "#7cc4b0", accent4: "#9fb1d9", onAccent: "#20302b", desk: "#151f1c", cover: "#5b6b64", brush: "#151f1c", tape: "rgba(241,239,230,.34)", hand: "hannotate", display: "hand", num: "hand", texture: "chalk", edge: 60, tilt: 70 }),
  r("newsprint", "旧报纸", "网点报纸、宋体大标题、朱红、撕边最碎", { paper: "#e6e0d0", ink: "#141414", card: "#f4f0e4", cardInk: "#141414", accent: "#c8102e", accent2: "#141414", accent3: "#55524a", accent4: "#8c8778", desk: "#26241f", cover: "#b9b2a0", brush: "#141414", tape: "rgba(20,20,20,.16)", hand: "kaiti", display: "songti", num: "songti", texture: "news", edge: 210, tilt: 90 }),
  r("candy", "软糖便签", "粉底圆点、圆体字、圆角不撕", { paper: "#fde6e6", ink: "#4a3042", card: "#fffaf3", cardInk: "#4a3042", accent: "#ff5d8f", accent2: "#ffc24b", accent3: "#59c3c3", accent4: "#9b8cf2", desk: "#ffb8c9", cover: "#ffd9a8", brush: "#ff5d8f", tape: "rgba(137,222,205,.72)", hand: "hannotate", display: "round", num: "round", texture: "dots", shape: "round", tilt: 130 }),
  r("acid", "荧光拼贴", "白纸黑字荧光绿、粗黑体、直角、歪得最猛", { paper: "#f6f6f2", ink: "#0c0c0c", card: "#d6ff3f", cardInk: "#0c0c0c", accent: "#ff3d00", accent2: "#d6ff3f", accent3: "#0c0c0c", accent4: "#3d5bff", onAccent: "#ffffff", desk: "#0c0c0c", cover: "#d6ff3f", brush: "#0c0c0c", tape: "rgba(214,255,63,.85)", hand: "hannotate", display: "black", num: "black", texture: "plain", shape: "square", tilt: 170 }),
  r("washi", "和纸水墨", "和纸纤维、楷体、朱砂、毛边、留白多", { paper: "#f3efe6", ink: "#20201c", card: "#fbf9f2", cardInk: "#20201c", accent: "#b3261e", accent2: "#20201c", accent3: "#6d7a6a", accent4: "#a59a84", desk: "#3a3a33", cover: "#dcd5c4", brush: "#20201c", tape: "rgba(32,32,28,.12)", hand: "kaiti", display: "kaiti", num: "kaiti", texture: "washi", edge: 140, tilt: 50 }),
];

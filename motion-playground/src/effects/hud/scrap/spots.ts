/**
 * 手账叠加卡大概落在画面哪一块,lint 拿它查「同时显示的卡压在同一处」。
 * 只求粗略:按版式和左右算,高度取常见内容量,和卡里的 X/Y 同一套站位。改了卡的站位要回来改这里。
 * 没写的卡(整屏卡、运镜卡、字幕)不参加这项检查。
 */
import type { SpotRect } from "../../types";

type P = Record<string, unknown>;
type Ratio = "h" | "v" | "4:3";
const STAGE_W = 1920;
const listN = (s: unknown) => String(s ?? "").split("|").filter((x) => x.trim()).length;

/** 横版靠左或靠右的一块;竖版一律是下巴下面那块 */
const block = (w: number, y: number, h: number, dflt: "left" | "right", margin = 56) => (p: P, r: Ratio): SpotRect[] => {
  if (r === "v") return [{ x: 50, y: 1100, w: 980, h: 480 }];
  const right = String(p.position || dflt) === "right";
  return [{ x: right ? STAGE_W - w - margin : margin, y, w, h }];
};

/** 撕页小本的两个角,和卡里的 xAt 同一套 */
const cornerSpot = (left: boolean, r: Ratio): SpotRect[] => (r === "v" ? [{ x: left ? 36 : 570, y: 170, w: 340, h: 200 }] : [{ x: left ? 56 : 1474, y: 54, w: 390, h: 220 }]);
/** 常驻层自己会换到的另一个位置,lint 判相撞时一起看 */
export const SCRAP_SPOT_ALTS: Record<string, (p: P, r: Ratio) => SpotRect[]> = {
  "scrap-corner": (p, r) => cornerSpot(String(p.position) === "right", r),
};

export const SCRAP_SPOTS: Record<string, (p: P, r: Ratio) => SpotRect[]> = {
  "scrap-name": (p, r) => (r === "v" ? [{ x: 0, y: 1250, w: 1040, h: 330 }] : p.layout === "side" ? [{ x: 64, y: 0, w: 280, h: 720 }] : [{ x: 0, y: 780, w: 720, h: 260 }]),
  "scrap-number": block(720, 600, 400, "right"),
  "scrap-highlight": block(700, 580, 400, "left", 64),
  "scrap-stamp": block(600, 680, 300, "right", 70),
  "scrap-note": block(520, 540, 450, "right", 72),
  "scrap-punch": block(680, 700, 290, "left", 64),
  "scrap-strike": (p, r) => (r === "v" ? block(950, 0, 0, "left")(p, r) : block(700, 96, 280, "left", 64)(p, r)),
  "scrap-tag": block(620, 650, 330, "left", 0),
  "scrap-flow": (p, r) => (r !== "v" && p.layout === "rail" ? [{ x: 160, y: 780, w: 1600, h: 250 }] : block(listN(p.items) <= 3 ? 620 : 660, 200, 840, "right", 46)(p, r)),
  "scrap-versus": block(660, 280, 760, "right", 44),
  "scrap-before": block(520, 40, 860, "left"),
  "scrap-pie": block(600, 200, 830, "right", 50),
  "scrap-bars": block(860, 260, 700, "left", 0),
  "scrap-line": block(700, 300, 720, "right", 50),
  "scrap-clip": block(660, 200, 790, "right"),
  "scrap-frame": block(860, 300, 680, "right", 70),
  "scrap-progress": block(540, 100, 680, "right"),
  "scrap-rank": block(540, 60, 800, "right", 48),
  "scrap-calendar": block(540, 50, 800, "right"),
  "scrap-receipt": block(440, 280, 800, "right", 90),
  "scrap-relation": block(530, 50, 800, "right", 40),
  "scrap-crumple": block(500, 240, 420, "left"),
  "scrap-sticker": block(520, 120, 640, "left"),
  "scrap-comment": (p, r) => (r === "v" ? [{ x: 40, y: 1320, w: 1000, h: 530 }] : p.layout === "wide" ? [{ x: 0, y: 170, w: 728, h: 400 }] : [{ x: p.layout === "right" ? 1150 : 110, y: 110, w: 660, h: 870 }]),
  "scrap-follow": (p, r) => (r === "v" ? [{ x: 40, y: 1320, w: 1000, h: 540 }] : p.layout === "stack" ? [{ x: 30, y: 445, w: 558, h: 595 }] : [{ x: 40, y: 400, w: 570, h: 640 }]),
  "scrap-chapterstrip": (p, r) => (r === "v" ? [{ x: 0, y: 1196, w: 1080, h: 200 }] : p.layout === "hang" ? [{ x: 1650, y: 0, w: 220, h: 800 }] : [{ x: 0, y: 806, w: 1100, h: 200 }]),
  "scrap-corner": (p, r) => cornerSpot(String(p.position) !== "right", r),
  // 书签按抽出来的宽度算:贴侧边时比右侧卡的页边宽,和靠右的卡是真的相交
  "scrap-tabs": (p, r) => {
    const n = Math.max(1, listN(p.items));
    if (p.layout === "top") return [{ x: 56, y: 0, w: 900, h: r === "v" ? 270 : 120 }];
    if (r === "v") return [{ x: 0, y: 240, w: 240, h: n * 62 }];
    return [{ x: p.position === "left" ? 0 : STAGE_W - 240, y: 120, w: 240, h: n * 60 }];
  },
  "scrap-ruler": (p, r) => [{ x: 0, y: p.layout === "bottom" ? (r === "v" ? 1540 : 980) : r === "v" ? 150 : 0, w: r === "v" ? 1080 : STAGE_W, h: 100 }],
  "scrap-recipe": (p, r) => (r === "v" ? [{ x: 40, y: 1296, w: 1000, h: 420 }] : p.layout === "rail" ? [{ x: 210, y: 746, w: 1500, h: 310 }] : block(560, 110, 860, "right", 36)(p, r)),
  "scrap-map": (p, r) => (r === "v" ? [{ x: 40, y: 1296, w: 1000, h: 420 }] : p.layout === "rail" ? [{ x: 180, y: 736, w: 1560, h: 320 }] : block(560, 110, 860, "right", 36)(p, r)),
  "scrap-table": (p, r) => (r === "v" ? [{ x: 40, y: 1296, w: 1000, h: 420 }] : p.layout === "columns" ? [{ x: 180, y: 736, w: 1560, h: 320 }] : block(560, 140, 800, "right", 36)(p, r)),
  // 气泡在上、票根在下,两张同屏不相交
  "scrap-bubble": (p, r) => (r === "v" ? [{ x: 40, y: 1296, w: 1000, h: 260 }] : block(485, 104, 490, "right", 110)(p, r)),
  "scrap-badge": (p, r) => (p.layout === "tag" ? (r === "v" ? [{ x: 40, y: 0, w: 500, h: 330 }] : block(440, 0, 480, "right", 80)(p, r)) : r === "v" ? [{ x: 40, y: 1566, w: 760, h: 150 }] : block(540, 610, 230, "right", 72)(p, r)),
  "scrap-circle": (p, r) => {
    const w = (Number(p.targetW) || 280) + 60, h = (Number(p.targetH) || 180) + 60, S = r === "v" ? 1080 : STAGE_W;
    return [{ x: Math.max(0, Math.min(S - w, (Number(p.targetX) || 0) - w / 2)), y: Math.max(0, (Number(p.targetY) || 0) - h / 2), w, h }];
  },
  "scrap-polaroid": (p, r) => (r === "v" ? [{ x: 50, y: 1296, w: 980, h: 420 }] : block(540, 200, 700, "right", 40)(p, r)),
  "scrap-album": (p, r) => (r === "v" ? [{ x: 50, y: 1296, w: 980, h: 420 }] : block(540, 200, 700, "right", 40)(p, r)),
  // 上下两条纸板:中间是人,别的卡可以放在两条之间
  "scrap-giant": (_p, r) => (r === "v" ? [{ x: 0, y: 190, w: 1080, h: 260 }, { x: 0, y: 1340, w: 1080, h: 260 }] : [{ x: 0, y: 0, w: STAGE_W, h: 210 }, { x: 0, y: 870, w: STAGE_W, h: 210 }]),
};

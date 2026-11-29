/**
 * 同屏让位:内容卡、字幕、运镜窗、人脸之间谁让谁。全是纯函数,跳到哪一帧结果都一样,四套风格通用。
 * withStyleDoc(styleSets.ts)每帧把场面算好塞进卡的 params,卡只调这里的函数:
 *
 * - __camTrail  这一刻前后共 TRAIL_N 个时刻的运镜窗(人脸框在里面)。任何换位都对它做时间平滑,所以没有状态也不会跳帧
 * - __capBox    字幕默认占的一条(没有运镜窗时);采样里的 cap 是那一刻字幕真正的位置
 * - __holds     同屏不肯让的块(def.holdZone):别的卡躲开它
 * - __holdTrail 字幕用:和 __camTrail 同样的时刻,每个时刻有哪些不让的块,按那张卡真正在场的时段算
 * - __spotTrail 常驻层用:和 __camTrail 同样的时刻,每个时刻内容卡占着哪几块(def.spotAt),压到就换角
 * - __paper     这一刻铺着运镜卡的整屏纸
 */

export type Rect = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };

export interface CamSample {
  /** 人占的窗 */
  box: Rect;
  /** 窗里的脸落在画面哪 */
  face: Rect;
  /** 小窗:字幕和内容连窗一起躲。大窗只躲脸 */
  small: boolean;
  /** 人下沉的半让:内容块不躲,只有字幕躲脸 */
  sunk?: boolean;
  /** 这一刻字幕真正占的那条 */
  cap?: Rect;
}
export type CamTrail = (CamSample | null)[];

/** 采样要比一帧密得多:一步跳变每过一个采样点动一下,采样比帧疏就会走走停停 */
export const TRAIL_N = 49;
export const TRAIL_STEP = 0.01;
export const TRAIL_MID = (TRAIL_N - 1) / 2;
/** 第 i 个采样相对当前时刻偏多少秒:前后各看 0.24 秒,窗还没到内容就先动 */
export const trailOffset = (i: number) => (i - TRAIL_MID) * TRAIL_STEP;
/** 升余弦权重:一步跳变滤完是一条缓入缓出的曲线 */
const WEIGHTS = Array.from({ length: TRAIL_N }, (_, i) => 0.5 + 0.5 * Math.cos(((i - TRAIL_MID) / (TRAIL_MID + 1)) * Math.PI));
const WEIGHT_SUM = WEIGHTS.reduce((a, b) => a + b, 0);

export const hitRect = (a: Rect, b: Rect, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
const overlapArea = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** 满屏口播时脸(发际线到下巴)大概在哪。实测自口播原片;竖版按横片居中裁切和竖拍取宽的那个 */
export function stageFace(stage: Size): Rect {
  return stage.h > stage.w
    ? { x: stage.w * 0.2, y: stage.h * 0.177, w: stage.w * 0.6, h: stage.h * 0.49 }
    : { x: stage.w * 0.31, y: stage.h * 0.1, w: stage.w * 0.38, h: stage.h * 0.57 };
}

const SRC = { wide: { w: 1920, h: 1080, face: { x: 0.31, y: 0.1, w: 0.38, h: 0.57 } }, tall: { w: 1080, h: 1920, face: { x: 0.2, y: 0.16, w: 0.6, h: 0.5 } } };
/** 口播素材的形状:没选就当和画幅一样 */
export const srcShapeOf = (stage: Size, shape: unknown): "wide" | "tall" => (shape === "wide" || shape === "tall" ? shape : stage.h > stage.w ? "tall" : "wide");

/**
 * 人在窗里怎么取景(object-fit: cover)。默认把脸摆到窗的 46% 高;脸比窗还高时保下巴,嘴和下巴不被切。
 * focusY 填了(>0)就听用户的。返回 CSS object-position 和脸落在画面的框。
 */
export function camFocus(box: Rect, stage: Size, p: { focusX?: unknown; focusY?: unknown; camShape?: unknown }) {
  const src = SRC[srcShapeOf(stage, p.camShape)];
  const scale = Math.max(box.w / src.w, box.h / src.h);
  const W = src.w * scale, H = src.h * scale;
  const overX = W - box.w, overY = H - box.h;
  const fx = Number(p.focusX ?? 50);
  const posX = Number.isFinite(fx) ? fx : 50;
  const fTop = src.face.y * H, fH = src.face.h * H;
  const asked = Number(p.focusY) || 0;
  let offY = asked > 0 ? (overY * asked) / 100 : fH > box.h * 0.92 ? fTop + fH + box.h * 0.04 - box.h : fTop + fH / 2 - box.h * 0.46;
  offY = Math.max(0, Math.min(overY, offY));
  const offX = (overX * posX) / 100;
  const raw = { x: box.x + src.face.x * W - offX, y: box.y + fTop - offY, w: src.face.w * W, h: fH };
  const x0 = Math.max(box.x, raw.x), y0 = Math.max(box.y, raw.y);
  const face = { x: x0, y: y0, w: Math.max(0, Math.min(box.x + box.w, raw.x + raw.w) - x0), h: Math.max(0, Math.min(box.y + box.h, raw.y + raw.h) - y0) };
  return { pos: `${posX}% ${overY > 0 ? Math.round((offY / overY) * 1000) / 10 : 50}%`, face };
}

export const isSmallWindow = (box: Rect, stage: Size) => box.w * box.h < stage.w * stage.h * 0.3 && box.w < stage.w * 0.72;

/* ============ 这一刻的值 → 平滑后的值 ============ */

export type Move = { dx: number; dy: number; k: number };
export const NO_MOVE: Move = { dx: 0, dy: 0, k: 1 };
const isNoMove = (m: Move) => Math.abs(m.dx) < 0.01 && Math.abs(m.dy) < 0.01 && Math.abs(m.k - 1) < 0.001;

/** 对场面前后的时刻各算一次摆法,加权平均。没有运镜窗就只算一次 */
export function smoothMove(trail: CamTrail | undefined, at: (s: CamSample | null) => Move): Move {
  if (!trail) return at(null);
  let dx = 0, dy = 0, k = 0;
  trail.forEach((s, i) => { const m = at(s); dx += m.dx * WEIGHTS[i]; dy += m.dy * WEIGHTS[i]; k += m.k * WEIGHTS[i]; });
  return { dx: dx / WEIGHT_SUM, dy: dy / WEIGHT_SUM, k: k / WEIGHT_SUM };
}

/**
 * 不能连续过渡的选择(贴哪条边、哪个角):v 是这一刻该用的,k 是 0→1,离换边时刻越近越小。
 * 卡用 k 把自己收回去再从另一边出来,换边那一帧 k = 0,看不到跳。
 */
export function trailFlip<T>(trail: CamTrail | undefined, pick: (s: CamSample | null, i: number) => T): { v: T; k: number } {
  if (!trail) return { v: pick(null, TRAIL_MID), k: 1 };
  const v = pick(trail[TRAIL_MID], TRAIL_MID);
  let d = TRAIL_MID + 1;
  trail.forEach((s, i) => { if (pick(s, i) !== v) d = Math.min(d, Math.abs(i - TRAIL_MID)); });
  const u = Math.max(0, d - 0.5) / TRAIL_MID;
  return { v, k: u >= 1 ? 1 : u * u * (3 - 2 * u) };
}

/* ============ 内容块躲运镜窗 ============ */

/**
 * 挑让到哪块空地:放得下多少为主,明显大才换。窗在落定时会抖一下,两边一样大时不这么挑,
 * 前后时刻会一会儿选左一会儿选右,平均下来正好落在窗后面。
 */
function bestRegion(regions: Rect[], b: Rect, stage: Size) {
  const rightFirst = b.x + b.w / 2 > stage.w / 2;
  const list = regions.filter((r) => r.w > 0 && r.h > 0).sort((p, q) => (rightFirst ? q.x - p.x : p.x - q.x));
  let best: Rect | null = null, k = -1;
  for (const r of list) {
    const q = Math.min(1, r.w / b.w, r.h / b.h);
    if (q > k + 0.08) { k = q; best = r; }
  }
  return { best, k };
}

/** 贴边伸进来的卡:只在还碰得到那条边的空地里缩放,不离开那条边,否则笔尾、笔底就悬空了 */
function camAvoidEdge(c: Rect, stage: Size, b: Rect, edge: "left" | "right" | "bottom"): Move {
  const m = 36;
  const regions: Rect[] = edge === "bottom"
    ? [{ x: m, y: m, w: c.x - m * 2, h: stage.h - m }, { x: c.x + c.w + m, y: m, w: stage.w - c.x - c.w - m * 2, h: stage.h - m }, { x: m, y: c.y + c.h + m, w: stage.w - m * 2, h: stage.h - c.y - c.h - m }]
    : [
        edge === "left" ? { x: 0, y: m, w: c.x - m, h: stage.h - m * 2 } : { x: c.x + c.w + m, y: m, w: stage.w - c.x - c.w - m, h: stage.h - m * 2 },
        { x: 0, y: m, w: stage.w, h: c.y - m * 2 },
        { x: 0, y: c.y + c.h + m, w: stage.w, h: stage.h - c.y - c.h - m * 2 },
      ];
  const { best, k } = bestRegion(regions, b, stage);
  if (!best) return NO_MOVE;
  const w = b.w * k, h = b.h * k;
  const x = edge === "left" ? 0 : edge === "right" ? stage.w - w : Math.max(best.x, Math.min(best.x + best.w - w, b.x));
  const y = edge === "bottom" ? stage.h - h : Math.max(best.y, Math.min(best.y + best.h - h, b.y));
  return { k, dx: x - b.x * k, dy: y - b.y * k };
}
/** 内容块放到取景框让出来的那边,放不下才缩。没挡到就不动。edge = 这块贴着哪条边,让开时不能离开 */
export function camAvoidMove(c: Rect | null | undefined, stage: Size, b: Rect, edge?: "left" | "right" | "bottom"): Move {
  if (!c || !hitRect(b, c)) return NO_MOVE;
  if (edge) return camAvoidEdge(c, stage, b, edge);
  const m = 36;
  const regions: Rect[] = [
    { x: m, y: m, w: c.x - m * 2, h: stage.h - m * 2 },
    { x: c.x + c.w + m, y: m, w: stage.w - c.x - c.w - m * 2, h: stage.h - m * 2 },
    { x: m, y: m, w: stage.w - m * 2, h: c.y - m * 2 },
    { x: m, y: c.y + c.h + m, w: stage.w - m * 2, h: stage.h - c.y - c.h - m * 2 },
  ];
  const { best, k: bestK } = bestRegion(regions, b, stage);
  if (!best) return NO_MOVE;
  return { k: bestK, dx: best.x + (best.w - b.w * bestK) / 2 - b.x * bestK, dy: best.y + (best.h - b.h * bestK) / 2 - b.y * bestK };
}

/* ============ 内容块躲字幕 ============ */

/** 内容块碰到字幕时愿意怎么让,按顺序试,都不行就不动(字幕盖一点,好过把卡顶到脸上)。空数组 = 这张卡不让,自己写 holdZone 让字幕躲 */
export type CapWay = "lift" | "shrink" | "side" | "below";
const CAP_DEFAULT: CapWay[] = ["lift", "shrink", "side", "below"];

/** 真正相交才动:横向不重叠的不抬 */
export const capTouches = (b: Rect, band: Rect) => b.x < band.x + band.w && band.x < b.x + b.w && b.y + b.h > band.y - 12 && b.y < band.y + band.h + 12;

export function capMove(b: Rect, band: Rect | null | undefined, face: Rect, stage: Size, ways: CapWay[] = CAP_DEFAULT): Move {
  if (!band || !capTouches(b, band)) return NO_MOVE;
  const m = 24, top = 40;
  const to = (x: number, y: number, k: number): Move => ({ k, dx: x - b.x * k, dy: y - b.y * k });
  const clear = (x: number, y: number, k: number) => y >= top && x + b.w * k <= stage.w + Math.max(0, b.x + b.w - stage.w) && !hitRect({ x, y, w: b.w * k, h: b.h * k }, face, 4) && !capTouches({ x, y, w: b.w * k, h: b.h * k }, band);
  const liftY = band.y - m - b.h;
  for (const way of ways) {
    if (way === "lift" && clear(b.x, liftY, 1)) return to(b.x, liftY, 1);
    if (way === "shrink") {
      const faceOver = b.x < face.x + face.w && face.x < b.x + b.w;
      const ceil = faceOver ? face.y + face.h + 10 : top;
      const k = Math.min(1, (band.y - m - ceil) / b.h);
      if (k >= 0.62) {
        const x = b.x <= 0 ? b.x : b.x + b.w >= stage.w ? b.x + b.w * (1 - k) : b.x + (b.w * (1 - k)) / 2;
        const y = band.y - m - b.h * k;
        if (clear(x, y, k)) return to(x, y, k);
      }
    }
    if (way === "side") {
      const y = Math.max(top, liftY);
      const left = face.x - m, right = stage.w - face.x - face.w - m;
      for (const [room, toLeft] of ([[left, true], [right, false]] as const).slice().sort((p, q) => q[0] - p[0])) {
        const k = Math.min(1, room / b.w);
        if (k >= 0.7) {
          const x = toLeft ? face.x - m - b.w * k : face.x + face.w + m;
          const yy = band.y - m - b.h * k;
          if (clear(x, Math.max(top, Math.min(y, yy)), k)) return to(x, Math.max(top, Math.min(y, yy)), k);
        }
      }
    }
    if (way === "below") {
      const y = band.y + band.h + 20;
      if (y + b.h <= stage.h - 24 && !hitRect({ ...b, y }, face)) return to(b.x, y, 1);
    }
  }
  return NO_MOVE;
}

/* ============ 内容块:两步合成一步 ============ */

export interface AvoidScene { __camTrail?: CamTrail; __capBox?: Rect; __camBox?: Rect; __holds?: Rect[]; __holdTrail?: Rect[][]; __spotTrail?: Rect[][] }
/** 没有运镜窗时的空采样:别的东西(不让的块、内容卡)随时间变时,也要走同一套平滑 */
const EMPTY_TRAIL: CamTrail = Array.from({ length: TRAIL_N }, () => null);
/** 这张卡要看的时刻表:有运镜窗用窗的,没有但有别的随时间变的东西用空的,都没有就是 undefined(不平滑,结果也不变) */
export const sceneTrail = (p: AvoidScene): CamTrail | undefined => p.__camTrail ?? (p.__holdTrail || p.__spotTrail ? EMPTY_TRAIL : undefined);

export function blockMove(params: object, stage: Size, b: Rect, edge?: "left" | "right" | "bottom", ways?: CapWay[]): Move {
  const p = params as AvoidScene;
  const tall = edge === "bottom" || b.h > stage.h * 0.8;
  // 贴上下边的通栏(尺子):块压到它就往里错开一点,否则顶上的字被盖
  const bands = edge === "bottom" ? [] : (p.__holds ?? []).filter((r) => r.w >= stage.w * 0.98);
  return smoothMove(p.__camTrail, (s) => {
    const a = s?.sunk ? NO_MOVE : camAvoidMove(s?.box, stage, b, edge);
    const inner = { x: b.x * a.k + a.dx, y: b.y * a.k + a.dy, w: b.w * a.k, h: b.h * a.k };
    const off = bands.reduce((d, r) => {
      if (!hitRect({ ...inner, y: inner.y + d }, r)) return d;
      return r.y < stage.h / 2 ? r.y + r.h + 10 - inner.y : r.y - 10 - inner.y - inner.h;
    }, 0);
    const moved = off ? { ...inner, y: inner.y + off } : inner;
    const c = tall ? NO_MOVE : capMove(moved, s?.cap ?? p.__capBox, s?.face ?? stageFace(stage), stage, ways);
    return { k: a.k * c.k, dx: a.dx * c.k + c.dx, dy: (a.dy + off) * c.k + c.dy };
  });
}
export { isNoMove };

/* ============ 不压脸(四套通用) ============ */

/**
 * 卡任何时刻都不能进的那块。比 stageFace 更狠:横版窄一点但下到下巴(近景脸宽 760-1220、下巴到 850),
 * 竖版上下各留余量给更满的近景,下沿和 holdBelowChin 的 1296 对齐。scripts/verify-face.mjs 量的就是这块。
 */
export function faceGuard(stage: Size): Rect {
  return stage.h > stage.w
    ? { x: stage.w * 0.2, y: stage.h * 0.156, w: stage.w * 0.6, h: stage.h * 0.519 }
    : { x: stage.w * 0.385, y: stage.h * 0.102, w: stage.w * 0.26, h: stage.h * 0.685 };
}
/** 脸周围放得下卡的地方 */
export function faceFreeZones(stage: Size): Rect[] {
  const f = faceGuard(stage), m = 12;
  return stage.h > stage.w
    ? [{ x: 0, y: f.y + f.h + m, w: stage.w, h: stage.h - f.y - f.h - m - 60 }, { x: 0, y: 40, w: stage.w, h: f.y - 40 - m }]
    : [{ x: 0, y: 0, w: f.x - m, h: stage.h }, { x: f.x + f.w + m, y: 0, w: stage.w - f.x - f.w - m, h: stage.h }, { x: 0, y: f.y + f.h + m, w: stage.w, h: stage.h - f.y - f.h - m }];
}
/**
 * 块落定的位置压到脸,就挪到最近的空地,放不下再缩。贴边的卡不离开它的边。
 * 运镜窗在场时由 blockMove 处理。用户手动拖动或缩放后，保留选定的位置和大小。
 */
export function faceFit(params: object, stage: Size, b: Rect, edge?: "left" | "right" | "bottom"): Move {
  const p = params as AvoidScene & Record<string, unknown>;
  if (p.__camTrail?.some(Boolean)) return NO_MOVE;
  if (Object.keys(p).some((k) => /(DX|DY|DW)$/.test(k) && Number(p[k]))) return NO_MOVE;
  if (!hitRect(b, faceGuard(stage))) return NO_MOVE;
  const tall = stage.h > stage.w;
  let best: { m: Move; k: number; d: number } | null = null;
  for (const z of faceFreeZones(stage)) {
    if (!tall && ((edge === "left" && z.x > 0) || (edge === "right" && z.x === 0))) continue;
    // 横版留在卡本来那一侧:卡的进退场方向按这一侧写的,换边会横穿脸。这边缩得太小才换
    const own = tall || z.w === stage.w || (b.x + b.w / 2 < stage.w / 2) === (z.x === 0);
    const k = Math.min(1, z.w / b.w, z.h / b.h), w = b.w * k, h = b.h * k;
    const x = edge === "right" ? stage.w - w : edge === "left" ? 0 : Math.min(z.x + z.w - w, Math.max(z.x, b.x));
    const y = edge === "bottom" ? stage.h - h : Math.min(z.y + z.h - h, Math.max(z.y, b.y));
    const d = Math.hypot(x - b.x, y - b.y);
    const score = own && !tall ? k + 0.5 : k;
    if (!best || score > best.k + 0.02 || (Math.abs(score - best.k) <= 0.02 && d < best.d)) best = { m: { k, dx: x - b.x * k, dy: y - b.y * k }, k: score, d };
  }
  return best?.m ?? NO_MOVE;
}

/**
 * 内容块躲章节条:条在上方就往下挪,条在下方就往上挪;挪不下才缩一点。
 * 碰边那一刻位移是 0,所以块跟着运镜窗慢慢移过来时也不会跳。范围太高(贴满整屏的版式)就不动,让条压一点。
 */
export function barMove(b: Rect, bar: Rect | null | undefined, stage: Size): Move {
  const m = 16;
  if (!bar || !hitRect(b, bar, m) || b.h > stage.h * 0.82) return NO_MOVE;
  const down = bar.y + bar.h / 2 < stage.h / 2;
  const limitBottom = stage.h > stage.w ? Math.max(b.y + b.h, 890) : stage.h - 12;
  const y = down ? bar.y + bar.h + m : bar.y - m - b.h;
  if (down) {
    const k = Math.min(1, (limitBottom - y) / b.h);
    return k < 0.78 ? NO_MOVE : { k, dx: b.x * (1 - k) + (b.w * (1 - k)) / 2, dy: y - b.y * k };
  }
  if (y >= 40) return { k: 1, dx: 0, dy: y - b.y };
  const k = (bar.y - m - 40) / b.h;
  return k < 0.78 ? NO_MOVE : { k, dx: b.x * (1 - k) + (b.w * (1 - k)) / 2, dy: 40 - b.y * k };
}

/* ============ 字幕摆哪 ============ */

/**
 * 窗缩放时最佳空地会从一边换到另一边,平滑后也是半秒飞过大半个画面,中途还会扫过脸。
 * 前后时刻要去的地方差得远时,让这块淡掉再在新位置出现:差 240px 开始淡,540px 全透明。没有窗恒为 1。
 */
export function moveFade(trail: CamTrail | undefined, stage: Size, b: Rect): number {
  if (!trail) return 1;
  const ms = trail.map((s) => (s?.sunk ? NO_MOVE : camAvoidMove(s?.box, stage, b)));
  const spread = Math.max(...ms.map((m) => Math.hypot(m.dx - ms[TRAIL_MID].dx, m.dy - ms[TRAIL_MID].dy)));
  return 1 - Math.max(0, Math.min(1, (spread - 240) / 300));
}

export interface CapPlace {
  /** 换摆法时用它判断,同一个 key 之间可以连续挪 */
  key: string;
  /** 这句排多宽 */
  w: number;
  /** 底边 y 和水平中心 */
  bottom: number;
  cx: number;
  rect: Rect;
}
export interface CapQuery {
  stage: Size;
  /** 默认排多宽、底边多高 */
  w0: number;
  bottom0: number;
  /** 排 W 宽时占多高、实际最宽多少 */
  size: (W: number) => { w: number; h: number };
  cam: CamSample | null;
  holds?: Rect[];
  /** 左对齐的字幕:不写 = 居中。写了就按这个左边算位置 */
  left0?: number;
}

/**
 * 字幕摆哪:默认底部,碰到脸、小窗或不肯让的块才动。
 * 顺序:不动 → 窗里脸下面 → 挨着小窗或不让的块排窄一点 → 挪到它上面或下面,就近。全都不行取压脸最少的。
 */
export function placeCaption(q: CapQuery): CapPlace {
  const { stage, w0, bottom0, cam, holds = [] } = q;
  const v = stage.h > stage.w;
  const topLimit = v ? 170 : 36, botLimit = stage.h - (v ? (holds.length ? 20 : 60) : 16); // 竖版下面被不让的块占着:宁可贴近底边也不压卡
  const face = cam?.face ?? stageFace(stage);
  const minW = v ? 430 : 700, pad = 30;
  // 横版半屏窗:另一边的纸放得下一句话,字幕就排在纸上,不压窗里的人
  const besideWin = !!cam && !cam.small && !v && (cam.box.x - pad * 2 >= minW || stage.w - cam.box.x - cam.box.w - pad * 2 >= minW);
  const hard = [face, ...(cam && (cam.small || besideWin) ? [cam.box] : []), ...holds].filter((r) => r.w > 0 && r.h > 0);
  const make = (key: string, W: number, bottom: number, at?: number): CapPlace => {
    const s = q.size(W);
    const cx = at ?? (q.left0 !== undefined ? q.left0 + s.w / 2 : stage.w / 2);
    return { key, w: W, bottom, cx, rect: { x: cx - s.w / 2, y: bottom - s.h, w: s.w, h: s.h } };
  };
  const fits = (c: CapPlace) => c.rect.y >= topLimit && c.rect.y + c.rect.h <= botLimit && c.rect.x >= 0 && c.rect.x + c.rect.w <= stage.w;
  const clean = (c: CapPlace) => fits(c) && !hard.some((r) => hitRect(c.rect, r, 8));
  const stay = make("stay", w0, bottom0);
  if (!hard.some((r) => hitRect(stay.rect, r, 8))) return stay;

  const list: CapPlace[] = [];
  if (cam && !cam.small && !besideWin && cam.face.h > 0) {
    const H = q.size(w0).h;
    list.push(make("in", w0, cam.face.y + cam.face.h + 14 + H));
  }
  // 挨着小窗、不让的块排窄:阅读位置不变,句子重新折行
  // 大窗里放不下(长句、左对齐的一栏)也可以排到窗旁边
  for (const r of [...hard.filter((x) => x !== face), ...(cam && !cam.small && !besideWin ? [cam.box] : [])]) {
    const left = r.x - pad * 2, right = stage.w - r.x - r.w - pad * 2;
    if (left >= minW) list.push(make("beside-l", Math.min(left, w0), bottom0, pad + Math.min(left, w0) / 2));
    if (right >= minW) list.push(make("beside-r", Math.min(right, w0), bottom0, stage.w - pad - Math.min(right, w0) / 2));
  }
  const blockers = hard.filter((r) => hitRect(stay.rect, r, 8) && r !== face);
  const main = blockers.length ? blockers : cam ? [cam.box] : [face];
  const y0 = Math.min(...main.map((r) => r.y)), y1 = Math.max(...main.map((r) => r.y + r.h));
  const stackH = q.size(w0).h;
  const above = make("above", w0, y0 - 24), below = make("below", w0, y1 + 24 + stackH);
  list.push(...[above, below].sort((a, b) => Math.abs(a.bottom - bottom0) - Math.abs(b.bottom - bottom0)));
  // 窗的上下都被不让的块占了:再往外一层
  for (const r of holds) list.push(make("above", w0, r.y - 24), make("below", w0, r.y + r.h + 24 + stackH));
  for (const c of list) if (clean(c)) return c;
  // 放不下:压脸最少、不出画
  const clamp = (c: CapPlace) => (fits(c) ? c : make(c.key, c.w, Math.max(topLimit + c.rect.h, Math.min(botLimit, c.bottom)), c.cx));
  const scored = [stay, ...list].map(clamp);
  const score = (c: CapPlace) => overlapArea(c.rect, face) * 4 + hard.reduce((a, r) => a + overlapArea(c.rect, r), 0);
  return scored.reduce((a, b) => (score(b) < score(a) ? b : a));
}

/** 字幕摆法随时间:同一摆法内连续挪;换摆法时淡出、落到新位置、淡入,换行那一下看不到 */
export function captionAt(trail: CamTrail | undefined, at: (s: CamSample | null, i: number) => CapPlace): { place: CapPlace; fade: number } {
  if (!trail) return { place: at(null, TRAIL_MID), fade: 1 };
  const places = trail.map((s, i) => at(s, i));
  const mid = places[TRAIL_MID];
  const flip = trailFlip(trail, (_, i) => places[i].key);
  let bottom = 0, cx = 0, sum = 0;
  places.forEach((c, i) => { if (c.key === mid.key) { bottom += c.bottom * WEIGHTS[i]; cx += c.cx * WEIGHTS[i]; sum += WEIGHTS[i]; } });
  return { place: { ...mid, bottom: bottom / sum, cx: cx / sum }, fade: flip.k };
}

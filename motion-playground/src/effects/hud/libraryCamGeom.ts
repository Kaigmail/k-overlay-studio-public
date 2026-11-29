import { stageSize, type StageRatio } from "../../stage";
import { resolveEmph, type EmphMode } from "../styles/emph";

/**
 * 运镜几何 —— 画布(预览)和卡片(导出)共用,两边必须算出同一个结果。
 *
 * 这些工具原先住在 PunchZoom / CamFrame 两张卡的文件里,但画布始终需要它们,
 * 而卡片可能不在某个发行版中(基础版只带一部分卡)。所以放进共享模块:
 * 卡片来去自如,画布不受影响。
 */

/** 推近的变换原点:焦点名 → CSS transform-origin */
export const PZ_ORIGIN: Record<string, string> = {
  center: "50% 38%",
  left: "32% 38%",
  right: "68% 38%",
};

/** camFrameGeom 需要的字段(CamFrameParams 的子集,结构兼容,直接传整个 params 即可) */
export interface CamFrameGeomInput {
  shape?: "circle" | "portrait" | "square";
  /** bottom = 底部居中:人缩成小圆沉到画面下方,上面整块让给内容;bottom-right / bottom-left = 蹲右下角 / 左下角 */
  side?: "left" | "right" | "bottom" | "bottom-right" | "bottom-left";
  size?: number;
  camDX?: number;
  camDY?: number;
}

/** 人物取景框的落位与尺寸。竖版没有左右可分,一律水平居中、垂直偏上 */
// ratio 必填,不给默认值:漏传就静默按横版算,预览和卡各画各的(踩过)
export function camFrameGeom(p: CamFrameGeomInput, ratio: StageRatio) {
  const { w: SW, h: SH } = stageSize(ratio);
  const shape = p.shape ?? "circle";
  const w = Number(p.size) || 520;
  const h = shape === "portrait" ? Math.round((w * 4) / 3) : w;
  const margin = 150;
  const bottomRight = p.side === "bottom-right";
  const bottomLeft = p.side === "bottom-left";
  const bottom = p.side === "bottom" || bottomRight || bottomLeft;
  const x = bottomRight
    ? SW - w - 40
    : bottomLeft
    ? 40
    : ratio === "v" || bottom
      ? Math.round((SW - w) / 2)
      : (p.side ?? "left") === "right"
        ? SW - margin - w
        : margin;
  // 横版垂直居中;竖版把框推到上半屏,给下面的内容让地方
  // 底部居中 / 右下角 / 左下角:贴着画面底边留 36px
  const y = bottom ? SH - h - 36 : ratio === "v" ? Math.round(SH * 0.16) : Math.round((SH - h) / 2);
  const r = shape === "circle" ? w / 2 : 36;
  return { x: x + (Number(p.camDX) || 0), y: y + (Number(p.camDY) || 0), w, h, r };
}

/** focus-card 需要的字段 */
export interface FocusCamGeomInput {
  side?: "left" | "right";
  camDX?: number;
  camDY?: number;
  camW?: number;
  camH?: number;
}

/**
 * focus-card 的口播落位框 —— 预览(Canvas)、导出(卡片 --fcd-*)共用这一份。
 *
 * 这套几何以前在 Canvas 和 FocusCard 里各写了一份,注释说「严格同源」其实是
 * 复制的;竖版改排版时只改了一处,画面里人像和落位框就对不上了。收进这里。
 *
 * 横版:人缩到左/右侧 700×700 方框,要点在另一侧。
 * 竖版:没有左右可分,人落在上方一块、要点排到下面,两者不重叠。
 */
export function focusCamGeom(p: FocusCamGeomInput, ratio: StageRatio) {
  const V = ratio === "v";
  const { w: SW } = stageSize(ratio);
  const y = V ? 120 : 190;
  // camW/camH 在 defaults 里恒为 700,没法用 ?? 区分「没调过」。
  // 竖版把这个横版默认值当作没调过,换成竖版尺寸;用户真调过(≠700)就听用户的。
  const w = V && (Number(p.camW) || 700) === 700 ? 960 : Number(p.camW) || 700;
  const h = V && (Number(p.camH) || 700) === 700 ? 720 : Number(p.camH) || 700;
  const x = V ? 60 : (p.side ?? "left") === "right" ? SW - 110 - w : 110;
  return {
    x: x + (Number(p.camDX) || 0),
    y: y + (Number(p.camDY) || 0),
    w,
    h,
    r: V ? 28 : 36,
  };
}

/** demoTourCamGeom 需要的字段(DemoTourParams 的子集) */
export interface DemoTourCamGeomInput {
  camX?: number;
  camY?: number;
}

/**
 * demo-tour 口播圆窗的落位与尺寸。
 * 横版蹲左下角;竖版挪到底部居中。camX/camY 是在这个默认位上的像素偏移,
 * 编辑台里拖圆窗写的就是这两个参数;超出画布的部分夹回来。
 */
export function demoTourCamGeom(p: DemoTourCamGeomInput, ratio: StageRatio) {
  const { w: SW, h: SH } = stageSize(ratio);
  const size = ratio === "v" ? 320 : 252;
  const bx = ratio === "v" ? Math.round((SW - size) / 2) : 56;
  const by = ratio === "v" ? SH - 180 - size : SH - 48 - size;
  const x = Math.max(0, Math.min(SW - size, bx + (Number(p.camX) || 0)));
  const y = Math.max(0, Math.min(SH - size, by + (Number(p.camY) || 0)));
  return { x, y, size };
}

/** pip-shrink 需要的字段 */
export interface PipShrinkGeomInput {
  side?: "left" | "right";
  camX?: number;
  camY?: number;
  camW?: number;
  camH?: number;
  /** 小窗整体大小(%,100 = 原尺寸),宽高等比 */
  camSize?: number;
  radius?: number;
  shrinkMs?: number;
  expandOut?: boolean;
  /** 由 withCamChain 注入:上一张 focus-card 停住的方框,缩窗从这里起步而不是满屏 */
  __fromBox?: { x: number; y: number; w: number; h: number; r: number };
}

/** 近似匀速起步、末段刹车:参考录屏逐帧量出来的曲线(前 60% 基本匀速,之后减速贴合) */
function pipEase(t: number): number {
  const u = Math.min(1, Math.max(0, t));
  // cubic-bezier(0.35, 0.35, 0.2, 1),二分求 x→参数
  const bx = (s: number) => 3 * (1 - s) * (1 - s) * s * 0.35 + 3 * (1 - s) * s * s * 0.2 + s * s * s;
  const by = (s: number) => 3 * (1 - s) * (1 - s) * s * 0.35 + 3 * (1 - s) * s * s + s * s * s;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (bx(mid) < u) lo = mid;
    else hi = mid;
  }
  return by((lo + hi) / 2);
}

/**
 * 时间轴时刻 → 卡内已过秒数 / 距「开始放大回满屏」还剩秒数。
 * 编辑台在卡片最后 OUTRO_SEC 秒会整卡淡出;放大必须赶在淡出前走完,
 * 否则淡出中的小窗和底下原片叠成重影(实测踩过)。
 */
// 与 overlay/types.ts 的 OUTRO_SEC 同值。不直接 import:那边 import 了 registry,
// registry 又会引到这里,成环。改那边的淡出时长要同步改这里。
const PIP_OUTRO_SEC = 0.3;

export function pipShrinkClock(t: number, start: number, end: number) {
  const fade = Math.min(PIP_OUTRO_SEC, Math.max(0, end - start) * 0.25);
  return { elapsed: t - start, remaining: end - fade - t };
}

/** 缩窗进度 0(满屏)→1(落进小窗)。elapsed/remaining 单位秒;结尾可反向放大回满屏 */
export function pipShrinkProgress(p: PipShrinkGeomInput, elapsed: number, remaining: number) {
  const dur = Math.max(0.05, (Number(p.shrinkMs) || 650) / 1000);
  const inP = pipEase(elapsed / dur);
  const outP = p.expandOut === false ? 1 : pipEase(remaining / dur);
  return Math.min(inP, outP);
}

/**
 * pip-shrink 的口播窗 —— 预览(Canvas 的底层视频)、导出(卡内烤入的口播)共用,
 * 按时间逐帧算,两边拿同一个时间点必然落在同一个位置。
 * 横版:竖长窗贴左(或右),另一侧放标题清单。竖版:窗居中偏上,清单在下。
 */
export function pipShrinkGeom(p: PipShrinkGeomInput, ratio: StageRatio, elapsed: number, remaining: number) {
  const { w: SW, h: SH } = stageSize(ratio);
  const V = ratio === "v";
  const sz = (Number(p.camSize) || 100) / 100;
  const w = (V ? 640 : Number(p.camW) || 590) * sz;
  const h = (V ? 880 : Number(p.camH) || 956) * sz;
  const baseX = V ? (SW - w) / 2 : (p.side ?? "left") === "right" ? SW - 60 - w : 60;
  const baseY = V ? 220 : 56;
  const tx = baseX + (Number(p.camX) || 0);
  const ty = baseY + (Number(p.camY) || 0);
  const k = pipShrinkProgress(p, elapsed, remaining);
  const lerp = (a: number, b: number) => a + (b - a) * k;
  return {
    x: lerp(0, tx),
    y: lerp(0, ty),
    w: lerp(SW, w),
    h: lerp(SH, h),
    r: lerp(0, Number(p.radius) || 38),
  };
}

/**
 * 取景框的逐帧位置:开头从满屏收进框,结尾(expandOut 没关时)从框放大回满屏。
 * 预览底层视频、导出烤入的口播、描边圈共用;和 pip-shrink 同一套时钟与缓动。
 * elapsed/remaining 用 pipShrinkClock 算;k 顺带返回,描边圈用它淡入淡出。
 */
export function camFrameGeomAt(p: CamFrameGeomInput & { expandOut?: boolean }, ratio: StageRatio, elapsed: number, remaining: number) {
  const g = camFrameGeom(p, ratio);
  const { w: SW, h: SH } = stageSize(ratio);
  const k = pipShrinkProgress({ shrinkMs: 800, expandOut: p.expandOut !== false }, elapsed, remaining);
  const lerp = (a: number, b: number) => a + (b - a) * k;
  return { x: lerp(0, g.x), y: lerp(0, g.y), w: lerp(SW, g.w), h: lerp(SH, g.h), r: lerp(0, g.r), k };
}

/* ============ screen-demo 精修版:口播缩角(预览画布 / 卡内烤入导出共用) ============ */

export interface ScreenDemoCamInput {
  corner?: "br" | "bl";
  /** 小窗大小(%),100 = 横版 400×534 / 竖版 600×800 */
  camSize?: number;
  camOffsetX?: number;
  camOffsetY?: number;
}

const sdClamp = (v: number) => Math.min(1, Math.max(0, v));
// 进度先比端点:b 是 Infinity(没有结束时间)时不会算出 NaN
const sdSeg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const sdEio = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
/** 带一点点过冲的弹簧,p=1 时精确收敛到 1 */
const sdSpring = (p: number, k: number, w: number) =>
  p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-k * p) * Math.cos(w * p) + p * Math.exp(-k) * Math.cos(w);

/** 小窗落位:横版 3:4 竖窗贴右下(或左下)角、边距 72;竖版人在下、居中 */
export function screenDemoPip(p: ScreenDemoCamInput, ratio: StageRatio) {
  const { w: SW, h: SH } = stageSize(ratio);
  const ox = Number(p.camOffsetX) || 0;
  const oy = Number(p.camOffsetY) || 0;
  const k = Math.max(60, Math.min(180, Number(p.camSize) || 100)) / 100;
  if (ratio === "v") {
    const w = Math.min(SW - 96, 600 * k), h = (w / 600) * 800;
    return { x: (SW - w) / 2 + ox, y: SH - 200 - h + oy, w, h, r: 36 };
  }
  const h = Math.min(SH - 144, 534 * k), w = (h / 534) * 400, m = 72;
  return { x: (p.corner === "bl" ? m : SW - m - w) + ox, y: SH - m - h + oy, w, h, r: 30 };
}

/**
 * 退场时刻:回满屏要在编辑台最后 PIP_OUTRO_SEC 的整卡淡出前走完(否则重影)。
 * dur = 卡片时长,没有结束时间传 Infinity(一直停在小窗)。
 */
export function screenDemoOut(dur: number) {
  const end = dur - Math.min(PIP_OUTRO_SEC, dur * 0.1);
  return { out0: end - Math.min(0.8, dur * 0.25), end };
}

/**
 * 口播画面在 t 秒(卡内已过秒数)的几何。0 秒正好满屏、和原片重合;
 * 缓起 → 弹簧缩进小窗(中心走弧线、尺寸带约 3% 过冲)→ 停留时极轻漂浮 → 结尾回满屏。
 */
export function screenDemoCamGeom(p: ScreenDemoCamInput, ratio: StageRatio, t: number, dur: number) {
  const { w: SW, h: SH } = stageSize(ratio);
  const P = screenDemoPip(p, ratio);
  const FULL = { x: 0, y: 0, w: SW, h: SH, r: 0 };
  // 没有时间轴(效果库单卡)直接停在小窗
  if (!Number.isFinite(t)) return P;
  const { out0, end } = screenDemoOut(dur);
  if (t <= 0 || t >= end) return FULL;
  const shrink = (tt: number) => {
    const u = sdSeg(tt, 0, 1.7);
    const lift = sdEio(sdSeg(tt, 0, 0.45));
    const ps = sdSpring(u, 5.2, 5.0) * lift;
    const px = sdSpring(u, 5.0, 4.6) * lift;
    const py = sdSpring(Math.pow(u, 1.25), 5.0, 4.6) * lift; // 垂直略滞后 → 弧线
    const sy = P.y + Math.sin((tt - 1.4) * 1.6) * 3 * sdSeg(tt, 1.4, 2.2);
    const w = SW + (P.w - SW) * ps;
    const h = SH + (P.h - SH) * ps;
    const cx = SW / 2 + (P.x + P.w / 2 - SW / 2) * px;
    const cy = SH / 2 + (sy + P.h / 2 - SH / 2) * py;
    return { x: cx - w / 2, y: cy - h / 2, w, h, r: P.r * sdClamp(ps * 1.2) };
  };
  if (t < out0) return shrink(t);
  const S = shrink(out0);
  const k = sdEio(sdSeg(t, out0, end));
  return { x: S.x * (1 - k), y: S.y * (1 - k), w: S.w + (SW - S.w) * k, h: S.h + (SH - S.h) * k, r: S.r * (1 - k) };
}

/* ============ demo-tour 精修版:口播缩成圆窗(预览画布 / 卡内烤入导出共用) ============ */

export interface DemoTourCamAtInput extends DemoTourCamGeomInput {
  /** 圆窗大小(%,只在精修版生效):100 = 横版直径 252 / 竖版 320 */
  camSize?: number;
  /** 圆窗里画面放大倍数(精修版):缩进圆窗后对准脸 */
  faceZoom?: number;
}

/** 精修版圆窗落位:默认和 demoTourCamGeom 一样(横版左下、竖版底部居中),camSize 从圆心不变的角落基准放大 */
export function demoTourPip(p: DemoTourCamAtInput, ratio: StageRatio) {
  const { w: SW, h: SH } = stageSize(ratio);
  const k = Math.max(60, Math.min(180, Number(p.camSize) || 100)) / 100;
  const size = Math.round((ratio === "v" ? 320 : 252) * k);
  const bx = ratio === "v" ? Math.round((SW - size) / 2) : 56;
  const by = ratio === "v" ? SH - 180 - size : SH - 48 - size;
  const x = Math.max(0, Math.min(SW - size, bx + (Number(p.camX) || 0)));
  const y = Math.max(0, Math.min(SH - size, by + (Number(p.camY) || 0)));
  return { x, y, w: size, h: size, r: size / 2 };
}

const dtEio5 = (u: number) => (u < 0.5 ? 16 * u * u * u * u * u : 1 - Math.pow(-2 * u + 2, 5) / 2);
const dtSs = (a: number, b: number, x: number) => {
  const u = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
  return u * u * (3 - 2 * u);
};

/** 退场:回满屏 0.8s,赶在编辑台最后 0.3s 整卡淡出前走完(和 screenDemoOut 同一套) */
export const demoTourOut = screenDemoOut;

/**
 * 口播在 t 秒(卡内已过秒数)的几何,原作 camGeom 逐拍搬来:
 * 0–1.05s 五次缓动从满屏缩进圆窗,宽先收、高后收(中途是一张圆角卡,不硬切成圆);
 * 停稳后 2~3px 漂浮;结尾 0.8s 原路回满屏。s = 缩窗进度(0 满屏 → 1 圆窗),圆里画面放大用它。
 */
export function demoTourCamGeomAt(p: DemoTourCamAtInput, ratio: StageRatio, t: number, dur: number, speed = 1) {
  const { w: SW, h: SH } = stageSize(ratio);
  const P = demoTourPip(p, ratio);
  if (!Number.isFinite(t)) return { ...P, s: 1 };
  const { out0, end } = screenDemoOut(dur);
  // 预览人物窗和卡内描边/导出共用倍速：入场加快，退场仍锚定原结束时刻。
  const spd = Number.isFinite(speed) && speed > 0 ? speed : 1;
  const exitAt = end - (end - out0) / spd;
  t = Number.isFinite(end)
    ? t >= exitAt ? out0 + (t - exitAt) * spd : Math.min(t * spd, out0 - 1e-6)
    : t * spd;
  if (t <= 0 || t >= end) return { x: 0, y: 0, w: SW, h: SH, r: 0, s: 0 };
  const s = t >= out0 ? 1 - dtEio5((t - out0) / (end - out0)) : dtEio5(Math.min(1, t / 1.05));
  const sw = Math.pow(s, 0.82), sh = Math.pow(s, 1.08);
  const w = SW + (P.w - SW) * sw, h = SH + (P.h - SH) * sh;
  const settle = dtSs(0.92, 1, s);
  const cx = SW / 2 + (P.x + P.w / 2 - SW / 2) * s;
  const cy = SH / 2 + (P.y + P.h / 2 - SH / 2) * s + settle * (2.6 * Math.sin(t * 1.35) + 1.2 * Math.sin(t * 2.9 + 0.7));
  const r = (Math.min(w, h) / 2) * Math.pow(s, 1.4);
  return { x: cx - w / 2, y: cy - h / 2, w, h, r, s };
}

/**
 * 圆里画面放大(原作 1 + 0.6·s²,围绕 50% 40% 放大):用 object-view-box 裁源画面,
 * 真视频元素本身不加 transform,和描边对得上。浏览器不支持时只是不放大。
 */
export function demoTourFaceStyle(p: DemoTourCamAtInput, s: number) {
  const z = 1 + (Math.max(1, Math.min(2.5, Number(p.faceZoom) || 1.6)) - 1) * s * s;
  const c = (1 - 1 / z) * 100;
  return {
    objectFit: "cover" as const,
    objectPosition: "50% 40%",
    objectViewBox: z > 1.0005 ? `inset(${(c * 0.4).toFixed(3)}% ${(c * 0.5).toFixed(3)}% ${(c * 0.6).toFixed(3)}% ${(c * 0.5).toFixed(3)}%)` : undefined,
  };
}

/* ============ pip-shrink 精修版:满屏缩成侧边竖长圆角窗(预览画布 / 卡内烤入导出共用) ============ */

/** 落位终点:和 pipShrinkGeom 停稳时同一个框(side / camX / camY / camW / camH / radius 决定) */
export function pipShrinkWin(p: PipShrinkGeomInput, ratio: StageRatio) {
  const { w: SW } = stageSize(ratio);
  const V = ratio === "v";
  const sz = (Number(p.camSize) || 100) / 100;
  const w = (V ? 640 : Number(p.camW) || 590) * sz;
  const h = (V ? 880 : Number(p.camH) || 956) * sz;
  const baseX = V ? (SW - w) / 2 : (p.side ?? "left") === "right" ? SW - 60 - w : 60;
  const baseY = V ? 220 : 56;
  return { x: baseX + (Number(p.camX) || 0), y: baseY + (Number(p.camY) || 0), w, h, r: Number(p.radius) || 38 };
}

/**
 * 时间节点(秒,卡内):ts = 缩窗用时(shrinkMs);exp0→end = 放大回满屏(原作 0.42s),
 * end 赶在编辑台最后 0.3s 整卡淡出前;expandOut 关掉或没有结束时间时两者都是 Infinity。
 */
export function pipShrinkTimes(p: PipShrinkGeomInput, dur: number) {
  const ts = Math.max(0.05, (Number(p.shrinkMs) || 650) / 1000);
  if (p.expandOut === false || !Number.isFinite(dur)) return { ts, exp0: Infinity, end: Infinity };
  const end = dur - Math.min(PIP_OUTRO_SEC, dur * 0.1);
  return { ts, exp0: end - Math.min(0.42, dur * 0.15), end };
}

const psClamp = (v: number) => Math.min(1, Math.max(0, v));
/** 缩小:起步带速度,末段刹车并有约 1.5% 轻过冲后贴合(原作 easeShrink) */
const psEaseShrink = (u: number) => 1 + 1.75 * Math.pow(u - 1, 3) + 0.75 * Math.pow(u - 1, 2);
/** 放大:四次缓入缓出,不过冲(过冲会露边) */
const psEaseExpand = (u: number) => (u < 0.5 ? 8 * u * u * u * u : 1 - Math.pow(-2 * u + 2, 4) / 2);
type PsBox = { x: number; y: number; w: number; h: number; r: number };
const psMix = (a: PsBox, b: PsBox, k: number, rk: number): PsBox => ({
  x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k, r: a.r + (b.r - a.r) * rk,
});

/**
 * 口播在 t 秒(卡内已过秒数)的几何,原作 camGeom 逐拍搬来:
 * 0→ts 带轻过冲缩进窗(圆角前 45% 行程就长满)→ 停留期以中心为锚极慢胀大 0.8% →
 * exp0→end 四次缓动放大回满屏 → 之后满屏静止接原片。dur 没有结束时间传 Infinity。
 */
export function pipShrinkGeomRefined(p: PipShrinkGeomInput, ratio: StageRatio, t: number, dur: number): PsBox {
  const { w: SW, h: SH } = stageSize(ratio);
  const WIN = pipShrinkWin(p, ratio);
  const FULL = { x: 0, y: 0, w: SW, h: SH, r: 0 };
  if (!Number.isFinite(t)) return WIN;
  const { ts, exp0, end } = pipShrinkTimes(p, dur);
  // 接在 focus-card 后面:起点是它停住的方框
  const FROM = p.__fromBox ?? FULL;
  if (t >= end) return FULL;
  if (t <= 0) return FROM;
  const holdEnd = Number.isFinite(exp0) ? exp0 : ts + 2.03; // 原作停留 2.03s 胀满
  const phase = (tt: number): PsBox => {
    if (tt < ts) {
      const u = tt / ts;
      return psMix(FROM, WIN, psEaseShrink(u), psClamp(u * 2.2));
    }
    const k = holdEnd > ts ? psClamp((tt - ts) / (holdEnd - ts)) : 1;
    const s = 1 + 0.008 * Math.sin(k * Math.PI * 0.5);
    const w = WIN.w * s, h = WIN.h * s;
    return { x: WIN.x + (WIN.w - w) / 2, y: WIN.y + (WIN.h - h) / 2, w, h, r: WIN.r };
  };
  if (t < exp0) return phase(t);
  const v = (t - exp0) / (end - exp0);
  return psMix(phase(exp0), FULL, psEaseExpand(v), psClamp((v - 0.45) / 0.55));
}

/* ============ focus-card 精修版:满屏缩进侧边圆角方框(预览画布 / 卡内烤入导出共用) ============ */

export interface FocusCamAtInput extends FocusCamGeomInput {
  /** 口播框大小(%,只在精修版生效):100 = camW×camH,以框的外侧边、垂直中线为基准缩放 */
  camSize?: number;
}

/** 精修版落位终点:camSize=100 时和 focusCamGeom 完全一样;放大缩小守住靠画面外侧的那条边 */
export function focusCamBox(p: FocusCamAtInput, ratio: StageRatio) {
  const B = focusCamGeom(p, ratio);
  const { h: SH } = stageSize(ratio);
  const k0 = Math.max(60, Math.min(160, Number(p.camSize) || 100)) / 100;
  const k = Math.min(k0, Math.max(0.3, (SH - 60) / B.h));
  if (k === 1) return B;
  const w = B.w * k, h = B.h * k;
  const x = ratio === "v" ? B.x + (B.w - w) / 2 : (p.side ?? "left") === "right" ? B.x + B.w - w : B.x;
  const y = Math.max(30, Math.min(SH - 30 - h, B.y + (B.h - h) / 2));
  return { x, y, w, h, r: B.r };
}

const fcSeg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
/** cubic-bezier,二分求解(确定性,原作 bez 原样) */
export function fcBez(x1: number, y1: number, x2: number, y2: number) {
  const c = (a1: number, a2: number, s: number) => { const u = 1 - s; return 3 * u * u * s * a1 + 3 * u * s * s * a2 + s * s * s; };
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, m = 0.5;
    for (let i = 0; i < 40; i++) { m = (lo + hi) / 2; if (c(x1, x2, m) < x) lo = m; else hi = m; }
    return c(y1, y2, m);
  };
}
const fcEaseIn = fcBez(0.55, 0, 0.12, 1); // 缩进:起步克制,迅速落位
const fcEaseBack = fcBez(0.6, 0, 0.25, 1); // 回满屏

/**
 * 时间节点(秒,卡内)。原作 12s:回满屏 10.95→11.7,结束前 0.3s 走完(编辑台最后 0.3s 整卡淡出)。
 * 没有结束时间时 back0/end 都是 Infinity(一直停在方框)。
 */
export function focusCardTimes(dur: number) {
  const { end } = screenDemoOut(dur);
  return { back0: end - Math.min(0.75, dur * 0.2), end };
}

/**
 * 口播在 t 秒(卡内已过秒数)的几何,原作 camGeom 逐拍搬来:
 * 0.05→1.05s 贝塞尔(0.55,0,0.12,1)从满屏缩进方框 → 落位后 ±4px、5.2s 周期上下浮动(回满屏前 0.65s 平滑归零)
 * → back0→end 贝塞尔(0.6,0,0.25,1)回满屏。
 */
export function focusCamGeomAt(p: FocusCamAtInput, ratio: StageRatio, t: number, dur: number) {
  const { w: SW, h: SH } = stageSize(ratio);
  const B = focusCamBox(p, ratio);
  if (!Number.isFinite(t)) return B;
  // 接下一张 pip-shrink(withCamChain 标的 __chainOut):停在方框不回满屏,浮动在卡尾归零好交接
  const chained = (p as { __chainOut?: boolean }).__chainOut === true;
  const { back0, end } = chained ? { back0: Infinity, end: Infinity } : focusCardTimes(dur);
  if (t <= 0 || t >= end) return { x: 0, y: 0, w: SW, h: SH, r: 0 };
  const k = t < back0 ? fcEaseIn(fcSeg(t, 0.05, 1.05)) : 1 - fcEaseBack(fcSeg(t, back0, end));
  const settle = chained ? dur : back0;
  const env = fcSeg(t, 1.2, 2.2) * (1 - fcSeg(t, settle - 0.65, settle));
  const bob = Math.sin(((t - 1.2) * Math.PI * 2) / 5.2) * 4 * env;
  return { x: B.x * k, y: B.y * k + bob, w: SW + (B.w - SW) * k, h: SH + (B.h - SH) * k, r: B.r * k };
}

/* ============ cam-frame 精修版:满屏收进取景框(预览画布 / 卡内烤入导出共用) ============ */

// 进度先比端点:b 是 Infinity(没有结束时间 / 不回满屏)时不会算出 NaN
const cfSeg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const cfSm = (t: number, a: number, b: number) => { const k = cfSeg(t, a, b); return k * k * (3 - 2 * k); };
const cfEio = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
/** 轻 back-out,约 2.5~3% 过冲再回(原作 spring) */
const cfSpring = (k: number) => { if (k <= 0) return 0; if (k >= 1) return 1; const c = 0.9, q = k - 1; return 1 + (c + 1) * q * q * q + c * q * q; };

/**
 * 时间节点(秒,卡内)。原作 5.8s:0.12→0.92 收进框;回满屏 0.62s,赶在编辑台最后 0.3s 整卡淡出前走完。
 * expandOut 关掉或没有结束时间时 out0/end 都是 Infinity(一直停在框里)。
 */
export function camFrameTimes(p: { expandOut?: boolean }, dur: number) {
  const in0 = 0.12, in1 = 0.92;
  if (p.expandOut !== true || !Number.isFinite(dur)) return { in0, in1, out0: Infinity, end: Infinity };
  const end = dur - Math.min(PIP_OUTRO_SEC, dur * 0.1);
  return { in0, in1, out0: Math.max(in1, end - 0.62), end };
}

/**
 * 口播在 t 秒(卡内已过秒数)的几何,原作 camGeom 逐拍搬来;落位终点 = camFrameGeom(形状/落位/框宽/camDX/camDY)。
 * 中心走 quart-out,尺寸走轻 back-out(宽比高先收,16:9 自然收成框的比例),圆角跟着长;
 * 停留期 ±3px 上下漂浮 + ±0.6% 呼吸;回满屏先微吸 2% 再 cubic in-out 放开,圆角按 (1-p)^1.3 收掉。
 * dur 没有结束时间传 Infinity;t 不是有限数时直接返回停稳的落位。
 */
export function camFrameGeomRefined(p: CamFrameGeomInput & { expandOut?: boolean }, ratio: StageRatio, t: number, dur: number) {
  const { w: SW, h: SH } = stageSize(ratio);
  const B = camFrameGeom(p, ratio);
  return camMoveTo(B, SW, SH, t, camFrameTimes(p, dur), (p.shape ?? "circle") === "circle");
}

/**
 * 满屏收进 B、再放回满屏这条曲线本身,cam-frame 和别的窗口卡共用。
 * float 关掉 = 停留期不漂浮不呼吸(窗口贴着画面边时用,否则边上会露缝)。
 */
export function camMoveTo(
  B: { x: number; y: number; w: number; h: number; r: number },
  SW: number,
  SH: number,
  t: number,
  { in0, in1, out0, end }: { in0: number; in1: number; out0: number; end: number },
  circle: boolean,
  float = true,
) {
  if (!Number.isFinite(t)) return B;
  if (t <= in0 || t >= end) return { x: 0, y: 0, w: SW, h: SH, r: 0 };
  const CX = B.x + B.w / 2, CY = B.y + B.h / 2;
  const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
  if (t < out0) {
    const k = cfSeg(t, in0, in1);
    const pc = 1 - Math.pow(1 - k, 4);
    const s = cfSpring(k);
    const sw = s >= 1 ? s : Math.min(1, s * 1.06);
    let w = lerp(SW, B.w, sw), h = lerp(SH, B.h, s);
    const cx = lerp(SW / 2, CX, pc);
    let cy = lerp(SH / 2, CY, pc);
    const th = Math.max(0, t - in1);
    const fade = float ? cfSm(t, in1, in1 + 0.5) * (1 - cfSm(t, out0 - 0.25, out0)) : 0;
    const breath = 1 + 0.006 * Math.sin(th * 2.1) * fade;
    w *= breath; h *= breath;
    cy += -3 * Math.sin(th * 1.6) * fade;
    const grow = cfSm(k, 0, 0.75);
    const r = circle ? (Math.min(w, h) / 2) * grow : Math.min(B.r, Math.min(w, h) / 2) * grow;
    return { x: cx - w / 2, y: cy - h / 2, w, h, r };
  }
  const k = cfSeg(t, out0, end);
  const a = k < 0.22 ? 0.02 * Math.sin(Math.PI * (k / 0.22)) : 0;
  const pe = cfEio(cfSeg(k, 0.08, 1));
  const w = lerp(B.w, SW, pe) * (1 - a), h = lerp(B.h, SH, pe) * (1 - a);
  const cx = lerp(CX, SW / 2, pe), cy = lerp(CY, SH / 2, pe);
  const r = B.r * Math.pow(1 - pe, 1.3) * (1 - a);
  return { x: cx - w / 2, y: cy - h / 2, w, h, r: Math.min(r, Math.min(w, h) / 2) };
}

/**
 * 运镜接力:focus-card 打开「接下一张运镜」(chainNext)且紧接着(缝 ≤ 0.15s)一张 pip-shrink 时,
 * 前一张标 __chainOut(停在方框、不回满屏、不淡出),后一张标 __fromBox(从那个方框直接变成竖窗)。
 * 编辑台和导出挑当前卡之前都过一遍(同 withLayoutChain),两边结果一致。
 */
export function withCamChain<C extends { id: string; kind: string; start?: number; end?: number; params: Record<string, unknown> }>(cards: C[], ratio: StageRatio = "h", emph?: EmphMode): C[] {
  const cams = cards.filter((c) => c.kind === "focus-card" || c.kind === "pip-shrink").sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
  const out = new Map<string, C>();
  for (let i = 0; i + 1 < cams.length; i++) {
    const a = cams[i];
    const b = cams[i + 1];
    if (a.kind !== "focus-card" || b.kind !== "pip-shrink" || a.params.chainNext !== true || a.end === undefined) continue;
    // 只有精修分支能接住共享方框；原版必须照旧回满屏再缩窗。
    if (![a, b].every(c => { const mode = resolveEmph(c.params.emph, emph); return mode === "plate" || mode === "bare"; })) continue;
    if (Math.abs((b.start ?? 0) - a.end) > 0.15) continue;
    out.set(a.id, { ...a, end: b.start, params: { ...a.params, __chainOut: true } });
    out.set(b.id, { ...b, params: { ...b.params, __fromBox: focusCamBox(a.params as FocusCamAtInput, ratio) } });
  }
  return out.size ? cards.map((c) => out.get(c.id) ?? c) : cards;
}

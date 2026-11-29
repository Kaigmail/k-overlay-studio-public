import { createContext, useContext, type CSSProperties } from "react";

/**
* 画布尺寸的唯一源头。
*
* 原版写死 16:9(1920×1080),竖屏口播(抖音/视频号)用不了。
* 现在画布由编排文件的 aspect 决定:
* - "16:9" 或缺省 → 1920×1080(与原版行为完全一致,旧编排不受影响)
* - "9:16" → 1080×1920
*
* STAGE 仍是同一个对象、原地改 w/h 不换引用:全仓读 STAGE 的地方(Canvas、
* ExportView、各卡组件)都是在渲染时读 STAGE.w/h,改完触发一次重渲染即可全场生效。
* 谁负责改:编辑台在编排载入/切换画布时调 setStage(App 的 effect),导出视图在
* 渲染前调(ExportView),导出脚本不走这里(它按 job.doc.aspect 自己算,见
* scripts/export-frames.mjs)。
*/
export type Aspect = "16:9" | "9:16";

export const STAGES: Record<Aspect, { w: number; h: number}> = {
"16:9": { w: 1920, h: 1080},
"9:16": { w: 1080, h: 1920},
};

export const STAGE = { w: 1920, h: 1080};

let currentAspect: Aspect = "16:9";

export function setStage(aspect: Aspect): void {
const s = STAGES[aspect]?? STAGES["16:9"];
STAGE.w = s.w;
STAGE.h = s.h;
currentAspect = aspect;
}

export function getAspect(): Aspect {
return currentAspect;
}

/** 从编排文件取画布:只有明确写了 "9:16" 才是竖屏,其余(缺省/非法值)一律横屏 */
export function aspectOfDoc(doc?: { aspect?: string} | null): Aspect {
return doc?.aspect === "9:16"? "9:16": "16:9";
}

/** 画板 1.png（1080×1920）的透明区域。右侧按钮从 y=769 开始占位。 */
export const VERTICAL_VISIBLE = { left: 59, top: 268, right: 1017, bottom: 1483, notchX: 887, notchY: 769 };

export const VERTICAL_PERSON = {
  left: 330, top: 712, width: 420, bottom: 1460, head: 250, gap: 12,
};

/** 布局线与平台遮挡之间留出空隙，容纳描边、阴影和轻微动画。 */
export const VERTICAL_LAYOUT = {
  chapter: { left: 79, top: 284, right: 997, bottom: 338 },
  upper: { left: 79, top: 352, right: 997, bottom: 690 },
  lower: { left: 79, top: 1010, right: 867, bottom: 1350 },
  caption: { left: 79, top: 1370, right: 867, bottom: 1460 },
} as const;

export type VerticalBand = keyof typeof VERTICAL_LAYOUT;

export function verticalBand(kind: string, params: Record<string, unknown>): VerticalBand {
  if (kind === "chapter-bar") return "chapter";
  if (kind === "caption-track" || kind === "caption-stream" || kind.startsWith("caption-")) return "caption";
  if (kind === "pro-bars") return "upper";
  const position = params.position ?? params.side;
  return position === "right" || position === "center" || position === "bottom" || params.centerOnStage === true ||
    kind === "versus-card" || kind === "ui-callout"
    ? "lower"
    : "upper";
}

export const VERTICAL_STAGE_VARS = {
  "--vertical-left": `${VERTICAL_LAYOUT.upper.left}px`,
  "--vertical-right": `${STAGES["9:16"].w - VERTICAL_LAYOUT.upper.right}px`,
  "--vertical-top": `${VERTICAL_LAYOUT.upper.top}px`,
  "--vertical-upper-height": `${VERTICAL_LAYOUT.upper.bottom - VERTICAL_LAYOUT.upper.top}px`,
  "--vertical-camera-top": `${VERTICAL_PERSON.top}px`,
  "--vertical-lower-center": `${(VERTICAL_LAYOUT.lower.left + VERTICAL_LAYOUT.lower.right) / 2}px`,
  "--vertical-lower-right": `${STAGES["9:16"].w - VERTICAL_LAYOUT.lower.right}px`,
  "--vertical-lower-bottom": `${STAGES["9:16"].h - VERTICAL_LAYOUT.lower.bottom}px`,
  "--vertical-caption-bottom": `${STAGES["9:16"].h - VERTICAL_LAYOUT.caption.bottom}px`,
} as Record<string, string>;

export interface StageGeom {
  sw: number;
  sh: number;
  vertical: boolean;
  edge: number;
  maxRightX: number;
  minLeftX: number;
  topEdge: number;
}

/** Pro 卡片内部使用的画幅标记，工程仍保存 K 的 Aspect。 */
export function stageRatio(geom = stageGeom()): "v" | "h" {
  return geom.vertical ? "v" : "h";
}

export function stageGeom(): StageGeom {
  const vertical = STAGE.h > STAGE.w;
  const { left, right, top } = VERTICAL_LAYOUT.upper;
  return vertical
    ? { sw: STAGE.w, sh: STAGE.h, vertical, edge: left, maxRightX: right, minLeftX: left, topEdge: top }
    : { sw: STAGE.w, sh: STAGE.h, vertical, edge: 120, maxRightX: 700, minLeftX: 1220, topEdge: 96 };
}

/** The imported cards use short ratio tokens. K's active canvas remains the default. */
export type StageRatio = "h" | "v" | "4:3";
export const StageRatioContext = createContext<StageRatio | undefined>(undefined);

export function stageSize(ratio?: StageRatio | string) {
  if (ratio === undefined) return STAGE;
  return STAGES[ratio === "v" ? "9:16" : "16:9"];
}

export function useStageRatio(): StageRatio {
  const override = useContext(StageRatioContext);
  return override ?? stageRatio();
}

export function useStageSize() {
  return stageSize(useStageRatio());
}

export type CompositionTier = "still" | "half" | "full";
type CameraBox = { x: number; y: number; w: number; h: number; r: number };
type CompositionCard = { kind: string; start: number; end: number; params: Record<string, unknown> };
type CompositionTarget = { tier: CompositionTier; box: CameraBox };
type CompositionMotion = { at: number; from: CameraBox; target: CompositionTarget };
type ExplicitCameraDef = { controls: readonly { key: string }[]; pipWhen?: (params: Record<string, unknown>) => boolean };

export function supportsCardComposition(tier?: CompositionTier): tier is "half" | "full" {
  return tier === "half" || tier === "full";
}

export function usesExplicitCamera(
  card: Pick<CompositionCard, "kind" | "params">, def: ExplicitCameraDef | undefined, hasPrimaryVideo: boolean,
): boolean {
  if (card.kind === "focus-card" && hasPrimaryVideo) return true;
  return typeof card.params.camSrc === "string" && !!card.params.camSrc && card.params.avatarOn !== false
    && !!def?.controls.some((control) => control.key === "camSrc") && def.pipWhen?.(card.params) !== false;
}

export function effectiveTier(params?: Record<string, unknown>, recommended?: CompositionTier): CompositionTier {
  if (params?.followCardComposition !== true || !supportsCardComposition(recommended)) return "still";
  const tier = params.vTier;
  return tier === "half" || tier === "full" ? tier : recommended;
}

const portrait = STAGES["9:16"];
const originalBox: CameraBox = { x: 0, y: 0, w: portrait.w, h: portrait.h, r: 0 };
const originalTarget: CompositionTarget = { tier: "still", box: originalBox };
const authorHalfTop = 700;
const halfTarget: CompositionTarget = {
  tier: "half", box: { x: 0, y: authorHalfTop, w: portrait.w, h: portrait.h - authorHalfTop, r: 0 },
};
const compositionLead = 0.05;
const compositionSeconds = 1.05;
const proHalfBridgeSeconds = 1.6;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const numberOr = (value: unknown, fallback: number) => typeof value === "number" && Number.isFinite(value) ? value : fallback;

function fullTarget(params: Record<string, unknown>): CompositionTarget {
  const w = clamp(numberOr(params.vCamW, 360), 120, portrait.w);
  const h = clamp(numberOr(params.vCamH, 480), 120, portrait.h);
  const x = clamp(numberOr(params.vCamX, portrait.w - 48 - w), 0, portrait.w - w);
  const y = clamp(numberOr(params.vCamY, portrait.h - 80 - h), 0, portrait.h - h);
  return { tier: "full", box: { x, y, w, h, r: 24 } };
}

function sameBox(a: CameraBox, b: CameraBox) {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h && a.r === b.r;
}

/** 反解作者的 cubic-bezier(0.22, 1, 0.36, 1)，直接按时间轴采样。 */
function compositionEase(progress: number) {
  const bezier = (t: number, a: number, b: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;
  let t = progress;
  for (let i = 0; i < 8; i++) {
    const dx = 0.66 * (1 - t) ** 2 + 0.84 * t * (1 - t) + 1.92 * t ** 2;
    t = clamp(t - (bezier(t, 0.22, 0.36) - progress) / dx, 0, 1);
  }
  return bezier(t, 1, 1);
}

function sampleMotion(motion: CompositionMotion | undefined, time: number): CameraBox {
  if (!motion) return originalBox;
  const progress = (time - motion.at) / compositionSeconds;
  const { from, target: { box } } = motion;
  if (progress <= 0) return from;
  if (progress >= 1) return box;
  const k = compositionEase(progress);
  const mix = (a: number, b: number) => a + (b - a) * k;
  return { x: mix(from.x, box.x), y: mix(from.y, box.y), w: mix(from.w, box.w), h: mix(from.h, box.h), r: mix(from.r, box.r) };
}

/** 从整条时间轴建立镜头轨迹，保证跳帧时也能从上次目标变化的位置接着过渡。 */
export function buildCardComposition(
  aspect: Aspect,
  cards: readonly CompositionCard[],
  recommendedTier: (kind: string) => CompositionTier | undefined,
) {
  if (aspect !== "9:16") return [];
  const framed = cards.flatMap((card) => {
    if (card.params.followCardComposition !== true) return [];
    const tier = effectiveTier(card.params, recommendedTier(card.kind));
    return tier === "still" ? [] : [{ ...card, at: Math.max(0, card.start - compositionLead), target: tier === "full" ? fullTarget(card.params) : halfTarget }];
  });

  // 作者的专业风半让衔接只考虑开启的实例，避免短空档内人物反复起落。
  const proHalves = framed.filter((card) => card.kind.startsWith("pro-") && card.target.tier === "half")
    .sort((a, b) => a.start - b.start);
  for (let i = 1; i < proHalves.length; i++) {
    const previous = proHalves[i - 1];
    const next = proHalves[i];
    const gap = next.start - previous.end;
    if (gap > 0 && gap < proHalfBridgeSeconds) previous.end = next.start;
  }

  const boundaries = [...new Set(framed.flatMap((card) => [card.at, card.end]))].sort((a, b) => a - b);
  const motions: CompositionMotion[] = [];
  for (const at of boundaries) {
    const active = framed.filter((card) => card.at <= at && at < card.end);
    const target = active.find((card) => card.target.tier === "full")?.target ?? active[0]?.target ?? originalTarget;
    const previous = motions.at(-1);
    if (sameBox(previous?.target.box ?? originalBox, target.box) && (previous?.target.tier ?? "still") === target.tier) continue;
    motions.push({ at, from: sampleMotion(previous, at), target });
  }
  return motions;
}

/** 显式运镜优先。普通镜头恢复到满屏后交还既有预览/导出路径。 */
export function cardCompositionAt(motions: readonly CompositionMotion[], time: number, explicitCamera = false) {
  if (explicitCamera) return null;
  const motion = motions.findLast((item) => item.at <= time);
  const box = sampleMotion(motion, time);
  return motion && !sameBox(box, originalBox) ? { ...box, tier: motion.target.tier } : null;
}

export function cardCompositionEnd(motions: readonly CompositionMotion[]) {
  const last = motions.at(-1);
  return last ? last.at + compositionSeconds : 0;
}

export function cardCameraStyle(camera: CameraBox & { tier: CompositionTier }, videoScale: number): CSSProperties {
  return {
    position: "absolute", left: camera.x, top: camera.y, width: camera.w, height: camera.h,
    right: "auto", bottom: "auto", borderRadius: camera.r, objectFit: "cover",
    zIndex: camera.tier === "full" ? 5 : undefined,
    transform: `scale(${videoScale})`, transition: "none",
  };
}

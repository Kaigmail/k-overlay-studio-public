import type { EffectDef, EffectProps } from "../../types";
import { stageSize, useStageRatio, useStageSize, type StageRatio } from "../../../stage";
import { cl, clipEm, eInOut, f2, HAND_CONTROL, KIT_CONTROLS, KIT_DEFAULTS, prog, resolveKit, ScrapStage, useScrapClock, type ScrapHand } from "./kit";
import { CAM_CARD_CONTROLS, CAM_CARD_DEFAULTS, camCardPip, CamLive, camMove, camPaperOpacity, type CamShape } from "./cam";

export interface ScrapCamSplitParams extends Record<string, unknown> {
  hand: ScrapHand;
  camSrc: string;
  side: string;
  size: number;
  note: string;
  layout: SplitLayout;
  /** 连续变版式:一行「秒|版式」,版式写 half / third / wide / corner */
  steps: string;
  __start?: number;
  __end?: number;
}
type SplitLayout = "half" | "third" | "wide" | "corner";
const LAYOUTS: SplitLayout[] = ["half", "third", "wide", "corner"];

/** 一个版式:窗 + 书脊。书脊 s 是沿主轴的位置(横版 x、竖版 y),写的是「人在前面那页」的情形,人在后面时镜像 */
function shape(l: SplitLayout, ratio: StageRatio, k: number) {
  const { w: SW, h: SH } = stageSize(ratio);
  const v = ratio === "v";
  const main = v ? SH : SW;
  const start = v ? 190 : 44, cross = v ? SW : SH, m = v ? 44 : 44;
  const end = v ? 1590 : SW - 44; // 竖版下面留平台按钮
  const len = end - start;
  if (l === "corner") {
    // 书脊滑出画面,整张纸都给内容,人缩成贴在角上的圆贴纸
    const d = (v ? 330 : 300) * Math.min(1.3, k);
    return { a: start, b: start + d, c0: m + 6, c1: m + 6 + d, r: d / 2, s: -80 };
  }
  const frac = (l === "third" ? 0.34 : l === "wide" ? 0.64 : 0.49) * k;
  const b = start + len * Math.min(0.8, frac);
  void main;
  // 竖版人占三分之一:贴满宽时脸比窗高,嘴下会被切。窗收窄,两边留纸
  const inset = v && l === "third" ? 210 : 0;
  return { a: start, b, c0: m + inset, c1: cross - m - inset, r: 0, s: b + (v ? 40 : 46) };
}
function parseSteps(p: Record<string, unknown>) {
  const first = (LAYOUTS.includes(p.layout as SplitLayout) ? p.layout : "half") as SplitLayout;
  const rows = String(p.steps ?? "").split(/\n|；|;/).map((r) => r.split(/[|,，]/).map((x) => x.trim())).filter((r) => r.length >= 2 && Number.isFinite(Number(r[0])) && LAYOUTS.includes(r[1] as SplitLayout));
  return [{ at: 0, l: first }, ...rows.map((r) => ({ at: Number(r[0]), l: r[1] as SplitLayout })).sort((a, b) => a.at - b.at)];
}
const MORPH = 0.7;
/** 这一刻的版式:版式之间 0.7 秒连续变形,窗和书脊走同一条曲线,是时间的纯函数 */
function splitAt(p: Record<string, unknown>, ratio: StageRatio, elapsed: number) {
  const { w: SW, h: SH } = stageSize(ratio);
  const v = ratio === "v";
  const k = Math.max(0.6, Math.min(1.25, (Number(p.size) || 100) / 100));
  const steps = parseSteps(p);
  let cur = shape(steps[0].l, ratio, k);
  for (const st of steps.slice(1)) {
    const q = eInOut(prog(elapsed, st.at, st.at + MORPH));
    if (q <= 0) break;
    const n = shape(st.l, ratio, k);
    cur = { a: cur.a + (n.a - cur.a) * q, b: cur.b + (n.b - cur.b) * q, c0: cur.c0 + (n.c0 - cur.c0) * q, c1: cur.c1 + (n.c1 - cur.c1) * q, r: cur.r + (n.r - cur.r) * q, s: cur.s + (n.s - cur.s) * q };
  }
  const later = p.side === "right";
  const main = v ? SH : SW;
  const mirrorEnd = v ? 190 + 1590 : main;
  const [a, b, s] = later ? [mirrorEnd - cur.b, mirrorEnd - cur.a, cur.s < 0 ? main + 80 : mirrorEnd - cur.s] : [cur.a, cur.b, cur.s];
  const dx = Number(p.camDX) || 0, dy = Number(p.camDY) || 0;
  // 「窗 · 加宽」:左边不动往右加,和拖右下角一个方向
  const dw = Number(p.camDW) || 0;
  const box: CamShape = v
    ? { x: cur.c0 + dx, y: a + dy, w: Math.max(120, cur.c1 - cur.c0 + dw), h: b - a, r: cur.r, rot: 0 }
    : { x: a + dx, y: cur.c0 + dy, w: Math.max(120, b - a + dw), h: cur.c1 - cur.c0, r: cur.r, rot: 0 };
  return { box, s, later };
}

/** 手账分屏:一本摊开的本子,人贴在一页,另一页给内容。中缝是缝线书脊,版式一变书脊带着窗一起滑,滑出画面时人缩成角上的圆贴纸 */
function ScrapCamSplit({ params, playToken }: EffectProps<ScrapCamSplitParams>) {
  const stage = useStageSize();
  const ratio = useStageRatio();
  const v = stage.h > stage.w;
  const p = params as Record<string, unknown>;
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const { box, s } = splitAt(p, ratio, t);
  const g = camMove(box, ratio, t, D);
  const frame = cl((g.k - 0.7) / 0.3);
  const note = String(params.note ?? "").trim();
  const noteFs = 32;
  const inView = s > -60 && s < (v ? stage.h : stage.w) + 60;
  // 书脊跟着人收进来:k = 0 时在窗外边
  const round = box.r > 20;
  const spine = v ? { left: 0, right: 0, top: s - 44, height: 88 } : { top: 0, bottom: 0, left: s - 44, width: 88 };
  return (
    <ScrapStage kit={kit} lands="0.72" className="skb-cs" style={kit.sheetVars}>
      <div className="skb-paper" data-drag-x="camDX" data-drag-y="camDY" style={{ opacity: f2(camPaperOpacity(p, g.k)) }} />
      {/* 本子的另一页:页边红线、点阵、折角,没内容时也像一本在用的手账 */}
      <div className="skb-cs-page" data-v={v || undefined} style={{ position: "absolute", opacity: f2(frame), ...(v ? (params.side === "right" ? { left: 0, right: 0, top: 0, height: Math.max(0, g.y) } : { left: 0, right: 0, top: g.y + g.h, bottom: 0 }) : params.side === "right" ? { top: 0, bottom: 0, left: 0, width: Math.max(0, g.x) } : { top: 0, bottom: 0, left: g.x + g.w, right: 0 }), pointerEvents: "none" }}>
        <i className="skb-cs-corner" />
      </div>
      <div className="skb-cs-stack" data-v={v || undefined} data-side={params.side === "right" ? "r" : undefined} style={{ opacity: f2(frame) }} />
      {inView && (
        <div className="skb-cs-spine" data-v={v || undefined} style={{ position: "absolute", ...spine, opacity: f2(cl((g.k - 0.3) / 0.5)), pointerEvents: "none" }}>
          <i className="skb-cs-thread" />
        </div>
      )}
      {/* 窗后面一块衬纸,人是贴上去的 */}
      {frame > 0 && <div className="skb-cs-mount" style={{ position: "absolute", zIndex: 4, left: g.x - 10, top: g.y - 10, width: g.w + 20, height: g.h + 20, borderRadius: round ? g.r + 10 : 2, opacity: f2(frame) }} />}
      <CamLive p={p} g={g} B={box} ratio={ratio} />
      {frame > 0 && !round && <i className="skb-tape" style={{ zIndex: 6, left: g.x + g.w * 0.5, top: g.y - 22, transform: `rotate(${f2(kit.rot(-3, 31, 3))}deg)`, opacity: f2(frame) }} />}
      {note && frame > 0 && (
        <div className="skb-slip" style={{ position: "absolute", zIndex: 7, fontSize: noteFs, left: round ? g.x + g.w * 0.4 : g.x + 24, top: g.y + g.h - (round ? 26 : 72), opacity: f2(prog(g.k, 0.86, 1)), transform: `rotate(${f2(kit.rot(-2, 32, 2.5))}deg)` }}>{clipEm(note, Math.max(8, (Math.max(g.w, 420) - 40) / (noteFs * 1.06)))}</div>
      )}
    </ScrapStage>
  );
}

export const scrapCamSplitDef: EffectDef<ScrapCamSplitParams> = {
  id: "scrap-camsplit",
  hideControls: ["kDisplay", "kEdge"],
  addedAt: "2026-11-01",
  name: "ScrapCamSplit",
  description: "手账分屏 · 摊开的本子,人贴一页,内容占另一页;缝线书脊带着窗连续滑动,一半、三分之一、三分之二、角上圆贴纸之间变版式",
  tags: ["取景重构"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  selfExit: true,
  fn: "camera",
  ...camCardPip((p, r, el) => splitAt(p, r, el).box),
  defaults: { ...KIT_DEFAULTS, hand: "", ...CAM_CARD_DEFAULTS, layout: "half", steps: "" },
  controls: [
    ...CAM_CARD_CONTROLS,
    { key: "layout", label: "开始的版式", type: "select", options: [{ label: "各一半", value: "half" }, { label: "人占三分之一", value: "third" }, { label: "人占三分之二", value: "wide" }, { label: "角上圆贴纸", value: "corner" }] },
    { key: "steps", label: "连续变版式(一行 秒|版式)", type: "textarea", rows: 3, help: "4|third   第 4 秒变成人占三分之一\n9|corner  第 9 秒人缩成角上圆贴纸\n版式写 half / third / wide / corner,秒相对卡片开始" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
  ],
  Component: ScrapCamSplit,
};

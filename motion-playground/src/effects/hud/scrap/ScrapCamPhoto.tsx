import type { EffectDef, EffectProps } from "../../types";
import { stageSize, useStageRatio, useStageSize, type StageRatio } from "../../../stage";
import { cl, clipEm, eBack, f2, frameControls, HAND_CONTROL, KIT_CONTROLS, KIT_DEFAULTS, prog, resolveKit, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";
import { CAM_CARD_CONTROLS, CAM_CARD_DEFAULTS, camCardPip, CamLive, camMove, camPaperOpacity, type CamShape } from "./cam";

export interface ScrapCamPhotoParams extends Record<string, unknown> {
  hand: ScrapHand;
  camSrc: string;
  side: string;
  size: number;
  note: string;
  layout: "wide" | "tall";
  __start?: number;
  __end?: number;
}

const BORDER = 22, FOOT = 84;
function photoBox(p: Record<string, unknown>, ratio: StageRatio): CamShape {
  const { w: SW, h: SH } = stageSize(ratio);
  const v = ratio === "v";
  const tall = p.layout === "tall";
  const k = Math.max(0.5, Math.min(1.4, (Number(p.size) || 100) / 100));
  const base = (tall ? (v ? 560 : 540) : v ? 880 : 800) * (p.__solo === true && !v ? 1.3 : 1);
  const w = Math.max(240, Math.min(v ? 920 : 1300, base * k + (Number(p.camDW) || 0)));
  const h = Math.round(w * (tall ? 1.32 : 0.75));
  const later = p.side === "right";
  // 同屏没内容卡:相片居中,不留半屏空纸
  const solo = p.__solo === true;
  const x = v || solo ? (SW - w) / 2 : later ? SW - 120 - w : 120;
  const y = v ? (solo ? Math.max(190, (1590 + 190 - h - FOOT) / 2) : later ? Math.max(1040, 1590 - FOOT - h) : 210) : Math.max(36, (SH - h - FOOT) / 2);
  return { x: x + (Number(p.camDX) || 0), y: y + (Number(p.camDY) || 0), w, h, r: 0, rot: resolveKit(p).rot(later ? 1.8 : -1.8, 11, 2) };
}

/** 胶带相框:人缩进一张洗出来的相片,两条胶带按住两角,底下还压着两张旧相片;另一边的纸只画四个铅笔角,留给内容 */
function ScrapCamPhoto({ params, playToken }: EffectProps<ScrapCamPhotoParams>) {
  const stage = useStageSize();
  const ratio = useStageRatio();
  const v = stage.h > stage.w;
  const p = params as Record<string, unknown>;
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const B = photoBox(p, ratio);
  const g = camMove(B, ratio, t, D);
  const frame = cl((g.k - 0.7) / 0.3);
  const pop = eBack(prog(g.k, 0.7, 1));
  const note = String(params.note ?? "").trim();
  const foot = note ? FOOT : BORDER + 12;
  const noteFs = 34;
  const later = params.side === "right";
  // 留给内容的那一块:四个铅笔角
  const free = v
    ? { x: 70, y: later ? 210 : B.y + B.h + FOOT + 44, w: stage.w - 140, h: later ? Math.max(200, B.y - 280) : Math.max(200, 1590 - (B.y + B.h + FOOT + 44)) }
    : { x: later ? 80 : B.x + B.w + 110, y: 110, w: later ? B.x - 190 : stage.w - (B.x + B.w + 110) - 80, h: stage.h - 220 };
  const c = 44;
  const ticks = [
    `M${free.x} ${free.y + c}V${free.y}H${free.x + c}`,
    `M${free.x + free.w - c} ${free.y}H${free.x + free.w}V${free.y + c}`,
    `M${free.x + free.w} ${free.y + free.h - c}V${free.y + free.h}H${free.x + free.w - c}`,
    `M${free.x + c} ${free.y + free.h}H${free.x}V${free.y + free.h - c}`,
  ];
  const print = (extra: object) => ({ position: "absolute" as const, left: g.x - BORDER, top: g.y - BORDER, width: g.w + BORDER * 2, height: g.h + BORDER + foot, ...extra });
  return (
    <ScrapStage kit={kit} lands="0.72" className="skb-cp" style={kit.sheetVars}>
      <div className="skb-paper" data-drag-x="camDX" data-drag-y="camDY" style={{ opacity: f2(camPaperOpacity(p, g.k)) }} />
      <svg style={{ position: "absolute", left: 0, top: 0, width: stage.w, height: stage.h, overflow: "visible", pointerEvents: "none" }} aria-hidden>
        {p.__solo !== true && free.w > 200 && ticks.map((d, i) => <Stroke key={i} d={d} k={prog(g.k, 0.75 + i * 0.05, 1)} style={{ fill: "none", stroke: kit.ink, strokeWidth: 3, strokeLinecap: "round", opacity: 0.32 }} />)}
      </svg>
      {frame > 0 && (
        <>
          {/* 压在下面的两张旧相片:先后错开,角度比最上面那张大 */}
          <div className="skb-cp-under" style={print({ zIndex: 3, opacity: f2(frame), transform: `rotate(${f2(g.rot + kit.rot(4.2, 12, 1.5) * pop)}deg) translate(${f2(14 * pop)}px,${f2(6 * pop)}px)` })} data-tone="a" />
          <div className="skb-cp-under" style={print({ zIndex: 3, opacity: f2(frame), transform: `rotate(${f2(g.rot - kit.rot(3, 13, 1.5) * pop)}deg) translate(${f2(-12 * pop)}px,${f2(4 * pop)}px)` })} data-tone="b" />
          <div className="skb-cp-print" style={print({ zIndex: 4, opacity: f2(frame), transform: `rotate(${f2(g.rot)}deg)`, transformOrigin: `${BORDER + g.w / 2}px ${BORDER + g.h / 2}px` })} />
        </>
      )}
      <CamLive p={p} g={g} B={B} ratio={ratio} />
      {frame > 0 && (
        <div style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, zIndex: 6, transform: `rotate(${f2(g.rot)}deg)`, pointerEvents: "none" }}>
          <i className="skb-tape skb-cp-tape" style={{ left: -44, top: -6, transformOrigin: "50% 50%", transform: `rotate(${f2(kit.rot(-38, 14, 4))}deg) scaleX(${f2(pop)})` }} />
          <i className="skb-tape skb-cp-tape" style={{ left: g.w - 126, top: -6, transform: `rotate(${f2(kit.rot(36, 15, 4))}deg) scaleX(${f2(prog(g.k, 0.82, 1))})` }} />
          {note && (
            <div className="skb-cp-note" style={{ top: g.h, height: FOOT - 8, fontSize: noteFs, clipPath: `inset(-6px ${f2((1 - prog(g.k, 0.85, 1)) * 100)}% -6px 0)` }}>{clipEm(note, (g.w + BORDER) / (noteFs * 1.06))}</div>
          )}
        </div>
      )}
    </ScrapStage>
  );
}

export const scrapCamPhotoDef: EffectDef<ScrapCamPhotoParams> = {
  id: "scrap-camphoto",
  hideControls: ["kDisplay", "kShape", "kEdge"],
  addedAt: "2026-11-01",
  name: "ScrapCamPhoto",
  description: "胶带相框 · 口播缩进一张洗出来的相片,两条胶带按住两角,底下压两张旧相片,另一边的纸留给内容",
  tags: ["取景重构"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  selfExit: true,
  fn: "camera",
  ...camCardPip(photoBox),
  defaults: { ...KIT_DEFAULTS, hand: "", ...CAM_CARD_DEFAULTS, layout: "wide" },
  controls: [
    ...CAM_CARD_CONTROLS,
    { key: "layout", label: "版式", type: "select", options: [{ label: "横相片", value: "wide" }, { label: "竖相片", value: "tall" }] },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容").slice(0, 0),
  ],
  Component: ScrapCamPhoto,
};

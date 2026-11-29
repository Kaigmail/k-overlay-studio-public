import type { EffectDef, EffectProps } from "../../types";
import { stageSize, useStageSize } from "../../../stage";
import { clipEm, cl, f2, frameControls, HAND_CONTROL, KIT_CONTROLS, KIT_DEFAULTS, prog, resolveKit, ScrapStage, Stroke, useScrapClock, frameGeom, Grip, type ScrapHand } from "./kit";
import { chapterAt, parseChapters, persistEnv, persistSpan, PERSIST_FIELDS } from "./persist";

export interface ScrapRulerParams extends Record<string, unknown> {
  hand: ScrapHand;
  items: string;
  label: string;
  current: number;
  /** 版式:贴上边 / 贴下边 */
  layout: "top" | "bottom";
  titleSize: number;
  __start?: number;
  __end?: number;
}

const rulerH = (v: boolean) => (v ? 78 : 66);
/** 尺子占的条。不让,字幕和角上的小本躲它 */
function rulerZone(p: Record<string, unknown>, ratio: "h" | "v" | "4:3") {
  const { w, h } = stageSize(ratio);
  const v = ratio === "v", RH = rulerH(v);
  const y = p.layout === "bottom" ? (v ? h - 300 - RH : h - RH) : v ? 150 : 0;
  return { x: 0, y: y + (Number(p.boxDY) || 0), w, h: RH };
}

/** 尺子进度条:贴边一把木尺,铅笔顶着尺边走,身后留一道铅笔线,走过章节处补一个记号 */
function ScrapRuler({ params, playToken }: EffectProps<ScrapRulerParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const RH = rulerH(v);
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const list = parseChapters(params.items, D);
  if (!list.length) return null;
  const ts = (Number(params.titleSize) || 100) / 100;
  const span = Math.max(0.1, persistSpan(list, D));
  const W = stage.w;
  const bottom = params.layout === "bottom";
  const Y = bottom ? (v ? stage.h - 300 - RH : stage.h - RH) : v ? 150 : 0;
  const g = frameGeom(params, "box", 1000);
  const env = persistEnv(list, t, D);
  const slide = (1 - env) * (bottom ? 1 : -1) * (v ? 90 : RH + 90);
  const idx = chapterAt(list, t, params.current);
  const xOf = (s: number) => (cl(s / span) * W);
  // 钉在某一章:铅笔停在那章末尾,不再走
  const fixed = Number(params.current) >= 1 && idx >= 0;
  const x = fixed ? xOf(list[idx + 1]?.start ?? span) : cl(t / span) * W;
  const fs = Math.max(26, Math.round((v ? 36 : 28) * ts));
  const label = String(params.label ?? "").trim();
  // 荧光配方的尺子常驻太抢:压成纸色里透一点
  const bodyCol = params.recipe === "acid" ? `color-mix(in srgb, ${kit.cover} 34%, ${kit.paper})` : kit.cover;
  const dir = bottom ? -1 : 1; // 铅笔往画面里斜
  const edge = bottom ? 0 : RH; // 尺子靠画面里那条边
  const segEnd = idx >= 0 ? xOf(list[idx + 1]?.start ?? span) : 0;
  return (
    <ScrapStage kit={kit} lands="0.36" className="skb-rl" style={{ ...kit.sheetVars, ["--skb-rl" as string]: bodyCol, ["--skb-rl-ink" as string]: kit.on(kit.cover) }}>
      <div style={{ position: "absolute", inset: 0, zIndex: 8, pointerEvents: "none" }}>
        <div className="skb-drag" data-drag-x="boxDX" data-drag-y="boxDY" style={{ position: "absolute", left: 0, top: Y, width: W, height: RH, transformOrigin: bottom ? "50% 100%" : "50% 0", transform: `translate(${f2(g.dx)}px,${f2(g.dy + slide)}px) scaleY(${f2(g.k)})` }}>
          <div className="skb-rl-body" />
          <div className="skb-rl-ticks" data-side={bottom ? "top" : "bottom"} />
          {/* 这一章走过的那段涂一层荧光笔,一眼看到讲到哪 */}
          {idx >= 0 && <i className="skb-rl-mark" style={{ left: xOf(list[idx].start), width: Math.max(0, Math.min(x, segEnd) - xOf(list[idx].start)), background: kit.marker(kit.cover, kit.on(kit.cover)) }} />}
          {list.map((c, i) => {
            const cx = xOf(c.start);
            const next = xOf(list[i + 1]?.start ?? span);
            const room = next - cx - 22;
            const on = i === idx;
            const name = room > fs * 1.6 ? clipEm(c.name, room / (fs * 1.06)) : "";
            return (
              <div key={i} className="skb-rl-name" data-on={on || undefined} style={{ left: cx + 16, top: (RH - fs * 1.25) / 2, fontSize: fs }}>{name}</div>
            );
          })}
          {label && <div className="skb-rl-label" style={{ fontSize: 26 }}>{label}</div>}
          <svg style={{ position: "absolute", left: 0, top: 0, width: W, height: RH, overflow: "visible" }} aria-hidden>
            {/* 铅笔线:贴着尺边,走到哪画到哪 */}
            <line x1={0} x2={x} y1={edge + dir * 4} y2={edge + dir * 4} style={{ stroke: kit.ink, strokeWidth: 3, opacity: 0.8 }} className="skb-rl-graphite" />
            {list.map((c, i) => {
              const cx = xOf(c.start);
              const k = cl(prog(t, c.start, c.start + 0.3));
              const d = `M${cx - 9} ${edge + dir * 4}L${cx + 2} ${edge + dir * 22}M${cx + 9} ${edge + dir * 2}L${cx - 4} ${edge + dir * 24}`;
              return (
                <g key={i}>
                  <line x1={cx} x2={cx} y1={0} y2={RH} style={{ stroke: kit.accent, strokeWidth: 2.5, opacity: 0.85 }} />
                  {cx > 4 && <Stroke d={d} k={k} style={{ fill: "none", stroke: kit.accent, strokeWidth: 4, strokeLinecap: "round" }} />}
                </g>
              );
            })}
          </svg>
          {/* 铅笔:笔尖顶在尺边上,不晃,只跟着走 */}
          <svg className="skb-rl-pencil" viewBox="0 0 150 34" style={{ left: x, top: edge, transform: `rotate(${dir * 28}deg) ${x > W - 200 ? "scaleX(-1)" : ""}`, transformOrigin: "0 17px", marginTop: -17 }} aria-hidden>
            <path d="M0 17 24 5v24z" style={{ fill: "#e6c9a0" }} />
            <path d="M0 17 9 12.5v9z" style={{ fill: "#2b261e" }} />
            <rect x="24" y="5" width="104" height="24" style={{ fill: kit.accent2 }} />
            <rect x="24" y="13" width="104" height="8" style={{ fill: "rgba(255,255,255,.22)" }} />
            <rect x="128" y="5" width="6" height="24" style={{ fill: "#b9b4a8" }} />
            <rect x="134" y="5" width="14" height="24" rx="5" style={{ fill: "#d8827a" }} />
          </svg>
          <Grip p="box" />
        </div>
      </div>
    </ScrapStage>
  );
}

export const scrapRulerDef: EffectDef<ScrapRulerParams> = {
  id: "scrap-ruler",
  hideControls: ["kDisplay", "kTexture", "kShape", "kEdge", "kTilt"],
  addedAt: "2026-11-01",
  name: "ScrapRuler",
  description: "尺子进度条 · 贴边一把木尺,铅笔顶着尺边走留下一道线,走过章节处补记号,当前章涂荧光",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "persistent",
  holdZone: rulerZone,
  defaults: { ...KIT_DEFAULTS, hand: "", items: "第一段,0|第二段,6|第三段,12", label: "", current: 0, layout: "top", titleSize: 100 },
  controls: [
    ...PERSIST_FIELDS,
    { key: "layout", label: "版式", type: "select", options: [{ label: "贴上边", value: "top" }, { label: "贴下边", value: "bottom" }] },
    { key: "titleSize", label: "字大小", type: "range", min: 90, max: 130, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapRuler,
};

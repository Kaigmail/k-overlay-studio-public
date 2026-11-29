import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, chapterAxis, chapterIndex, chaptersOf, cl, eBack, eIn, eOut, Eyes, f2, fitFs, INK, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, moveControls, moveDefaults, prog, ring, sizeControl, sizeOf,
  useLook, useZyClock, ZyClip, type ZyLookParams, ZyStage,
} from "./kit";

export interface ZyBarNoodleParams extends ZyLookParams {
  items: string;
  label: string;
  current: number;
  titleSize: number;
  /** 贴底 / 贴顶 / 贴人一侧竖着往下 */
  layout: "floor" | "top" | "side";
  side: "left" | "right";
  /** 面条粗细(px) */
  thick: number;
  /** 结的大小(%) */
  knot: number;
  /** 起伏(px) */
  wave: number;
  eyes: boolean;
  barDX: number; barDY: number;
  __start?: number;
  __end?: number;
}

const LOOP_PTS = 30;
const LOOP_T = 0.34;

/** 面条进度:一根粗面条沿底边随时间变长,到章节点绕一圈打个结,结拉紧时甩出两个线头 */
function ZyBarNoodle({ params, playToken }: EffectProps<ZyBarNoodleParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const leave = leaveOf(0.5);
  const cs = params.__start ?? 0;
  const { list, end } = chaptersOf(params.items, cs, D);
  const n = list.length;
  if (!n || leave >= 1) return null;

  const vertical = stage.h > stage.w;
  const layout = params.layout ?? "floor";
  const isSide = layout === "side";
  const right = params.side !== "left";
  const sdir = right ? -1 : 1; // 名字和结都往画面里长
  const pin = Math.round(Number(params.current) || 0);
  const axis = chapterAxis(list, end, Math.min(0.5 / n, 0.07));
  const idx = chapterIndex(list, t + cs, pin);
  const tEff = pin > 0 ? (list[idx].start + (idx < n - 1 ? list[idx + 1].start : end)) / 2 : t + cs;

  // ── 轴:u 沿前进方向,v 朝画面里。floor/top 横着走,side 竖着走
  const u0 = isSide ? (vertical ? 120 : 40) : vertical ? 60 : 64;
  const u1 = isSide ? (vertical ? 1660 : stage.h - 40) : stage.w - u0;
  const L = u1 - u0;
  const lineAt = isSide
    ? (right ? stage.w - (vertical ? 44 : 50) : vertical ? 44 : 50)
    : layout === "top" ? (vertical ? 136 : 44) : vertical ? 1626 : 1036;
  const inward = isSide ? sdir : layout === "top" ? 1 : -1;
  const P = (u: number, v: number) => (isSide ? { x: lineAt + v * inward, y: u } : { x: u, y: lineAt + v * inward });

  const thick = Math.max(6, Number(params.thick) || 16) * (vertical ? 1.1 : 1);
  const r0 = 27 * (Number(params.knot) || 100) / 100 * (vertical ? 1.15 : 1);
  const amp = Number(params.wave) || 0;
  const phase = look.jit(0) * 3;
  const wav = (u: number) => amp * Math.sin(u * 0.011 + phase) * cl((u - u0 + 40) / 200);
  const knotAt = (i: number) => u0 + axis.marks[i] * L;

  // ── 折线:每段直线加每个结的一圈。结拉紧前圈大,拉紧后回到 r0
  const rOf = (i: number) => {
    const tau = tEff - (list[i].start + LOOP_T / 2);
    return tau <= 0 ? r0 * 1.8 : lerp(r0 * 1.8, r0, eOut(prog(tau, 0, 0.3))) + ring(tau - 0.3, 22, 8) * r0 * 0.14;
  };
  const pts: { x: number; y: number }[] = [];
  const marks: { a: number; b: number }[] = [];
  const pushLine = (a: number, b: number) => {
    const count = Math.max(2, Math.ceil(Math.abs(b - a) / 22));
    for (let j = 0; j < count; j++) { const u = lerp(a, b, j / count); pts.push(P(u, wav(u))); }
  };
  const tail = u0 - (isSide ? 0 : 90);
  pushLine(tail, n > 1 ? knotAt(1) : u1);
  for (let i = 1; i < n; i++) {
    const a = pts.length;
    const r = rOf(i), ku = knotAt(i), base = wav(ku);
    for (let j = 0; j < LOOP_PTS; j++) {
      const th = (j / LOOP_PTS) * Math.PI * 2;
      pts.push(P(ku + r * Math.sin(th), base + r - r * Math.cos(th)));
    }
    marks.push({ a, b: pts.length });
    pushLine(ku, i < n - 1 ? knotAt(i + 1) : u1);
  }
  pts.push(P(u1, wav(u1)));
  // ── 时间 → 走到第几个点
  let head = 0;
  const lastIdx = pts.length - 1;
  const startOfLine = (i: number) => (i === 0 ? 0 : marks[i - 1].b);
  const endOfLine = (i: number) => (i === n - 1 ? lastIdx : marks[i].a);
  const tailIdx = Math.ceil(Math.max(0, u0 - tail) / 22);
  for (let i = 0; i < n; i++) {
    const s = list[i].start + (i > 0 ? LOOP_T / 2 : 0);
    const e = (i < n - 1 ? list[i + 1].start - LOOP_T / 2 : end);
    const a = startOfLine(i) + (i === 0 ? tailIdx : 0), b = endOfLine(i);
    if (tEff >= s) head = lerp(a, b, cl((tEff - s) / Math.max(0.01, e - s)));
    if (i < n - 1 && tEff >= e) head = b + (marks[i].b - marks[i].a) * cl((tEff - e) / LOOP_T);
  }
  head = Math.max(tailIdx, head);
  const inP = eOut(prog(t, 0.02, 0.5));
  const backP = eIn(prog(leave, 0, 0.82));
  const shown = head * inP * (1 - backP);
  const whole = Math.floor(shown);
  let d = "";
  if (shown > 0) {
    d = `M${f2(pts[0].x)} ${f2(pts[0].y)}`;
    for (let i = 1; i <= whole && i <= lastIdx; i++) d += `L${f2(pts[i].x)} ${f2(pts[i].y)}`;
  }
  const hA = pts[Math.min(whole, lastIdx)], hB = pts[Math.min(whole + 1, lastIdx)];
  const hp = { x: lerp(hA.x, hB.x, shown - whole), y: lerp(hA.y, hB.y, shown - whole) };
  if (shown > 0) d += `L${f2(hp.x)} ${f2(hp.y)}`;

  // 还没走到的路:一串小点,让人看得到还有多远
  const ghostGap = 46;
  const ghost: { x: number; y: number }[] = [];
  const hu = isSide ? hp.y : hp.x;
  for (let u = u0; u < u1; u += ghostGap) if (u > hu + 30) ghost.push(P(u, wav(u)));

  // ── 名字牌
  const want = sizeOf(34, params.titleSize) * (vertical ? 1.08 : 1);
  const label = (params.label ?? "").trim();
  const dx = Number(params.barDX) || 0, dy = Number(params.barDY) || 0;
  const popIn = (i: number) => eBack(prog(t, 0.1 + i * 0.05, 0.34 + i * 0.05)) * (1 - eIn(prog(leave, 0.05 + (0.5 * (n - i)) / n, 0.8)));
  const headEye = Math.max(20, thick * 1.7);
  const lid = Math.max(0.12, blinkAt(t, 1, 2.6));
  const ang = (Math.atan2(hB.y - hA.y, hB.x - hA.x) * 180) / Math.PI;

  return (
    <ZyStage look={look} lands="0.5">
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translate(${dx}px,${dy}px)` }}>
          <svg className="zy-arrow" style={{ pointerEvents: "none" }} aria-hidden>
            {ghost.map((g, i) => <circle key={i} cx={g.x} cy={g.y} r={thick * 0.22} fill={INK} fillOpacity={0.45 * inP * (1 - backP)} />)}
            {marks.map((_, i) => {
              const tied = tEff - (list[i + 1].start + LOOP_T / 2 + 0.18);
              if (tied <= 0 || backP > 0.3) return null;
              const fly = eBack(prog(tied, 0, 0.2));
              const base = P(knotAt(i + 1), wav(knotAt(i + 1)));
              const side = isSide ? { x: 0, y: 1 } : { x: 1, y: 0 };
              const out = isSide ? { x: inward, y: 0 } : { x: 0, y: inward };
              const len = r0 * 1.3 * fly * (1 - backP / 0.3);
              const w = (s: number) => `L${f2(base.x + side.x * s * r0 * 0.9 - out.x * len * 0.82)} ${f2(base.y + side.y * s * r0 * 0.9 - out.y * len * 0.82)}`;
              return (
                <g key={i}>
                  <path className="zy-noodle" d={`M${f2(base.x)} ${f2(base.y)}${w(1)}`} style={{ strokeWidth: thick * 0.72 }} />
                  <path className="zy-noodle" d={`M${f2(base.x)} ${f2(base.y)}${w(-1)}`} style={{ strokeWidth: thick * 0.72 }} />
                </g>
              );
            })}
            {d && <path className="zy-noodle" d={d} style={{ strokeWidth: thick }} />}
            {shown > 0 && <circle cx={hp.x} cy={hp.y} r={thick * 0.86} fill={look.line} />}
          </svg>
          {params.eyes !== false && shown > tailIdx * 0.5 && (
            <div style={{ position: "absolute", left: hp.x, top: hp.y, width: 0, height: 0 }}>
              <Eyes lid={lid} gx={Math.cos((ang * Math.PI) / 180) * 0.14} gy={Math.sin((ang * Math.PI) / 180) * 0.14} style={{ position: "absolute", left: -headEye * 1.2, top: -headEye * 0.58 - thick * 0.2, fontSize: headEye }} />
            </div>
          )}
          {list.map((c, i) => {
            const mid = (knotAt(i) + (i < n - 1 ? knotAt(i + 1) : u1)) / 2;
            const room = (i < n - 1 ? knotAt(i + 1) : u1) - knotAt(i) - r0 * 3;
            const on = i === idx, past = i < idx;
            const [bg, fg] = on ? look.tileNot(look.line, i) : past ? [look.panel, look.panelInk] : [INK, "#ffffff"];
            const p = popIn(i);
            const rot = (i % 2 ? 1.6 : -1.6) * look.tilt + look.jit(i, 2) * 2.4;
            if (isSide) {
              // 竖版侧边只有窄窄一条,名字竖着写;横版侧边横着写
              const vert = vertical;
              const fs = vert ? fitFs(c.name, room, want * 0.86, 15, 0.6) : Math.min(want, 34);
              const offs = thick * 0.7 + 10;
              return (
                <div key={i} className={`zy-bn-chip zy-big zy-surface${vert ? " zy-bn-chip--v" : ""}`} data-drag-x="barDX" data-drag-y="barDY" style={{ left: lineAt + inward * offs, top: mid, fontSize: fs, background: bg, color: fg, zIndex: on ? 3 : 1, opacity: p > 0 ? (on || past ? 1 : 0.86) : 0, transform: `translate(${right ? -100 : 0}%,-50%) rotate(${f2(rot)}deg) scale(${f2(Math.max(0, p) * (on ? 1.1 : 1))})` }}>{c.name}</div>
              );
            }
            const fs = fitFs(c.name, room, on ? want * 1.1 : want * 0.86, 15, 0.7);
            const off = thick * 0.5 + fs * 0.18 + 6;
            const top = layout === "top" ? lineAt + off : lineAt - off;
            return (
              <div key={i} className="zy-bn-chip zy-big zy-surface" data-drag-x="barDX" data-drag-y="barDY" style={{ left: mid, top, fontSize: fs, background: bg, color: fg, zIndex: on ? 3 : 1, opacity: p > 0 ? (on || past ? 1 : 0.86) : 0, transform: `translate(-50%,${layout === "top" ? 0 : -100}%) rotate(${f2(rot)}deg) scale(${f2(Math.max(0, p) * (on ? 1.08 : 1))})` }}>{c.name}</div>
            );
          })}
          {label && (() => {
            const p = popIn(0);
            const pos = isSide
              ? { left: right ? lineAt - 20 : lineAt + 20, top: vertical ? 40 : u0, tx: right ? "-100%" : "0%", ty: "0%" }
              : { left: u0, top: layout === "top" ? lineAt + want * 2.4 : lineAt - want * 3.2, tx: "0%", ty: "0%" };
            return <div className="zy-bn-chip zy-big zy-surface" style={{ left: pos.left, top: pos.top, fontSize: want * 0.76, background: look.tile(3)[0], color: look.tile(3)[1], opacity: p > 0 ? 1 : 0, transform: `translate(${pos.tx},${pos.ty}) scale(${f2(Math.max(0, p))})` }}>{label}</div>;
          })()}
        </div>
      </ZyClip>
    </ZyStage>
  );
}

export const zyBarNoodleDef: EffectDef<ZyBarNoodleParams> = {
  id: "zy-bar-noodle",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyBarNoodle",
  description: "面条进度 · 一根粗面条贴着底边随时间变长,线头顶着一双眼睛,到章节点绕一圈打个结,拉紧时甩出两个线头",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "persistent",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "开场|第一段|第二段|收尾",
    label: "",
    current: 0,
    titleSize: 100,
    layout: "floor",
    side: "right",
    thick: 16,
    knot: 100,
    wave: 6,
    eyes: true,
    ...moveDefaults("bar"),
  } as ZyBarNoodleParams,
  controls: [
    { key: "items", label: "章节(每行:章节名,开始秒。秒是时间轴上的绝对秒;都不写秒就按卡长平均分。多少章都显示)", type: "textarea", rows: 4 },
    { key: "label", label: "小牌(空 = 不要)", type: "text" },
    { key: "current", label: "停在第几章(0 = 按时间走)", type: "range", min: 0, max: 20, step: 1, unit: "" },
    sizeControl("titleSize", "字号"),
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "贴底", value: "floor" }, { label: "贴顶", value: "top" }, { label: "贴人一侧竖着往下", value: "side" }],
    },
    { key: "side", label: "竖着走时放哪边", type: "select", options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }] },
    { key: "thick", label: "面条粗细", type: "range", min: 6, max: 40, step: 1, unit: "px" },
    { key: "knot", label: "结的大小", type: "range", min: 50, max: 200, step: 1, unit: "%" },
    { key: "wave", label: "起伏", type: "range", min: 0, max: 40, step: 1, unit: "px" },
    { key: "eyes", label: "线头上的眼睛", type: "toggle" },
    ...moveControls("bar", "整条"),
  ],
  Component: ZyBarNoodle,
};

import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { hasTimes, itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { eBack, eIn, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, holdBelowChin, KIT_CONTROLS, KIT_DEFAULTS, listKeep, prog, resolveKit, ScrapBlock, ScrapStage, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapRelationParams extends Record<string, unknown> {
  hand: ScrapHand;
  items: string;
  /** 逐条秒数:念到第几项缝第几项。空 = 一口气缝完 */
  times: string;
  title: string;
  label: string;
  note: string;
  current: number | string;
  /** 版式:从中心放射 / 一条主线分出去 */
  layout: "radial" | "spine";
  position: "left" | "right";
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

type Rect = { x: number; y: number; w: number; h: number };
type P = [number, number];
const MAX = 8;

/** 一条弯线上的针脚:一针一段,针距固定,所以线长了针数就多 */
function stitchesOf(a: P, b: P, bow: number, gapLen = 26) {
  const mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * bow, my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * bow;
  const at = (u: number): P => [(1 - u) ** 2 * a[0] + 2 * (1 - u) * u * mx + u * u * b[0], (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * my + u * u * b[1]];
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / gapLen));
  return { n, at, segs: Array.from({ length: n }, (_, i) => [at(i / n), at((i + 0.62) / n)] as [P, P]) };
}
/** 射线碰到块边的位置:线缝到布边就停 */
function edgePoint(from: P, r: Rect): P {
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  const dx = from[0] - cx, dy = from[1] - cy;
  const q = Math.min(Math.abs(dx) > 0.1 ? (r.w / 2 + 2) / Math.abs(dx) : 99, Math.abs(dy) > 0.1 ? (r.h / 2 + 2) / Math.abs(dy) : 99);
  return [cx + dx * q, cy + dy * q];
}

/**
 * 关系图:中心一颗大纽扣,一根针走线,一针一针缝到周围的布贴上,布贴边上也有一圈针脚。
 * 当前项的线加粗、布贴换色。退场线从末端抽回,布贴掉下去。
 */
function ScrapRelation({ params, playToken }: EffectProps<ScrapRelationParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const spine = params.layout === "spine";
  const toRight = !v && params.position === "right";
  const items = listKeep(String(params.items ?? ""), MAX);
  const title = String(params.title ?? "").trim(), label = String(params.label ?? "").trim(), note = String(params.note ?? "").trim();
  const current = Number(params.current) || 0;
  if (!items.length) return <ScrapStage kit={kit}><></></ScrapStage>;
  const n = items.length;
  const W = v ? 980 : 530;
  const nf = flowRows([note], W - 50, v ? 44 : 80, 32 * is, 26, 1.22);
  const noteRows = note ? nf.blocks[0] : [];
  const noteH = noteRows.length ? noteRows.length * nf.fs * 1.22 + 30 : 0;
  const lf = flowRows([label], W - 200, 44, 30 * is, 26, 1.2);
  const labelText = label ? lf.blocks[0]?.[0] ?? "" : "";
  const labelH = labelText ? 52 : 0;
  const bodyH = (v ? 420 : 840) - noteH - labelH;

  // 算布块和中心的位置
  // 没写中心词:中间只钉一颗纽扣,不留空牌
  const hasHub = !!title;
  let hub: Rect; let slots: Rect[]; let origins: P[];
  if (spine) {
    if (v) {
      const titleW = hasHub ? 240 : 110, colN = Math.ceil(n / 2), cw = (W - titleW - 20) / Math.max(colN, 1);
      const ph = Math.min(150, (bodyH - 60) / 2);
      const midY = bodyH / 2;
      hub = hasHub ? { x: 0, y: midY - 70, w: titleW - 20, h: 140 } : { x: 0, y: midY - 48, w: 96, h: 96 };
      slots = items.map((_, i) => ({ x: titleW + 10 + Math.floor(i / 2) * cw, y: i % 2 ? midY + 30 : midY - 30 - ph, w: cw - 12, h: ph }));
      origins = slots.map((s): P => [s.x + s.w / 2, midY]);
    } else {
      // 一根线从上往下走,布贴左右交替缝在线两边,不是一列色块
      const hubH = hasHub ? 130 : 96, pitch = Math.min(112, (bodyH - hubH - 40) / (n + 0.6)), ph = Math.min(150, pitch * 1.76), sw = W / 2 - 22;
      hub = hasHub ? { x: 0, y: 0, w: W, h: hubH } : { x: W / 2 - 48, y: 0, w: 96, h: 96 };
      slots = items.map((_, i) => ({ x: i % 2 ? W / 2 + 22 : 0, y: hubH + 20 + i * pitch, w: sw, h: ph }));
      origins = slots.map((s): P => [W / 2, s.y + s.h / 2]);
    }
  } else if (v) {
    const hubW = hasHub ? 300 : 130, hubH = hasHub ? 170 : 130, sideW = (W - Math.max(hubW, 300) - 60) / 2, ph = Math.min(126, (bodyH - 20) / 3);
    hub = { x: (W - hubW) / 2, y: (bodyH - hubH) / 2, w: hubW, h: hubH };
    const L = (r: number) => ({ x: 0, y: r * (bodyH / 3) + (bodyH / 3 - ph) / 2, w: sideW, h: ph });
    const R = (r: number) => ({ ...L(r), x: W - sideW });
    const midW = hubW + 20, midH = (bodyH - hubH) / 2 - 16;
    const Tm = { x: (W - midW) / 2, y: 0, w: midW, h: midH }, Bm = { x: (W - midW) / 2, y: bodyH - midH, w: midW, h: midH };
    const seq = n <= 2 ? [L(1), R(1)] : n <= 4 ? [L(0), R(0), L(2), R(2)] : [L(0), R(0), L(1), R(1), L(2), R(2), Tm, Bm];
    slots = seq.slice(0, n);
    hub = hub!;
    origins = slots.map((): P => [hub.x + hub.w / 2, hub.y + hub.h / 2]);
  } else {
    // 上一排、下一排,多的放中心两侧:线都从中心直接出去,不从别的布贴上穿过
    const sides = Math.max(0, n - 6), rest = n - sides, topN = Math.ceil(rest / 2), botN = rest - topN;
    const hubH = hasHub ? 190 : 110, ph = Math.min(170, (bodyH - hubH - 110) / 2), g = 12, gapY = 62;
    const row = (count: number, idx: number, y: number): Rect => { const w = (W - g * (count - 1)) / count; return { x: idx * (w + g), y, w, h: ph }; };
    const midY = topN ? ph + gapY : 0;
    const sideW = sides ? 140 : 0;
    hub = hasHub ? { x: W / 2 - (sides ? 110 : 150), y: midY, w: sides ? 220 : 300, h: hubH } : { x: W / 2 - 55, y: midY, w: 110, h: hubH };
    slots = items.map((_, i) => {
      if (i < topN) return row(topN, i, 0);
      if (i < rest) return row(botN, i - topN, midY + hubH + gapY);
      return { x: i === rest ? 0 : W - sideW, y: midY, w: sideW, h: hubH };
    });
    origins = slots.map((): P => [hub.x + hub.w / 2, hub.y + hub.h / 2]);
  }
  const usedH = Math.max(hub.y + hub.h, ...slots.map((s) => s.y + s.h));
  const H = labelH + usedH + noteH;
  const X = v ? (stage.w - W) / 2 : toRight ? stage.w - W - 40 : 40;
  const Y = v ? 1296 : Math.max(50, 450 - H / 2);

  const step = Math.min(0.26, 1.8 / n);
  const timed = hasTimes(params.times);
  const ats = itemTimes(params.times, n, (i) => 0.36 + i * step);
  const links = slots.map((s, i) => {
    const o = origins[i];
    const start = spine ? o : edgePoint([s.x + s.w / 2, s.y + s.h / 2], hub);
    const end = edgePoint(o, s);
    const a = ats[i];
    return { ...stitchesOf(start, end, spine ? 0 : (i % 2 ? 0.1 : -0.1)), a, end };
  });
  const doneAt = ats[n - 1] + step + 0.3;
  const t = timed ? clock.t : fitClock(clock.t, clock.D, doneAt + 0.5);
  const ex = Number.isFinite(clock.D) ? prog(clock.t, clock.D - 0.34, clock.D - 0.02) : 0;
  // 退场:线一抽,布贴被拽向中心缩成一把,这一把再整个掉下去
  const pull = 1 - eIn(prog(ex, 0, 0.55));
  const fall = eIn(prog(ex, 0.58, 1));
  const hubK = eBack(prog(t, 0, 0.3));
  const hubCx = hub.x + hub.w / 2, hubCy = hub.y + hub.h / 2;
  const colors = [kit.accent3, kit.accent4, kit.accent2, kit.cover];
  const thread = kit.accent;
  const hubColor = kit.accent;
  const hubInk = kit.on(hubColor);
  const titleF = flowRows([title], hub.w - 40, hub.h - 30, 56 * ts, 28, 1.14);
  const titleRows = title ? titleF.blocks[0] : [];
  const needleLink = links.find((l) => t >= l.a && t < l.a + step);

  return (
    <ScrapStage kit={kit} lands={f2(doneAt)} itemLands={ats.map((a) => a + step)} className="skb-rel" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} ways={v ? [] : undefined}>
        {labelText && <div className="skb-slip" style={{ position: "absolute", left: 0, top: 0, fontSize: lf.fs, opacity: t > 0 ? 1 - prog(ex, 0, 0.3) : 0 }}>{labelText}</div>}
        <div style={{ position: "absolute", left: 0, top: labelH, width: W, height: usedH }}>
          {slots.map((s, i) => {
            const a = links[i].a + step * 0.7;
            const on = current === i + 1, dim = current > 0 && !on;
            const k = eBack(prog(t, a, a + 0.24));
            const reel = eIn(prog(ex, 0.04 + (i / n) * 0.16, 0.62));
            const bg = on ? kit.accent : colors[i % 4];
            const ink = kit.on(bg);
            const f = flowRows([items[i]], s.w - 40, s.h - 26, 36 * is, 26, 1.14);
            return (
              <div key={i} style={{ position: "absolute", left: s.x, top: s.y, width: s.w, height: s.h, opacity: k > 0 ? (dim ? 0.82 : 1) : 0, transform: `translate(${f2((hubCx - s.x - s.w / 2) * reel)}px,${f2((hubCy - s.y - s.h / 2) * reel + fall * (stage.h - Y + 120))}px) rotate(${f2(kit.rot((i % 2 ? 1 : -1) * 0.9, i + 2, 1.4) + reel * (i % 2 ? 18 : -18) + fall * (i % 2 ? 30 : -30))}deg) scale(${f2(Math.max(0, k) * (1 - reel * 0.6))})`, background: bg, color: ink, borderRadius: kit.shape === "square" ? 2 : 16, boxShadow: on ? "0 8px 14px rgba(20,12,4,.5)" : "0 5px 9px rgba(20,12,4,.38)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "var(--skb-hand)", fontWeight: 700, fontSize: f.fs, lineHeight: 1.14 }}>
                <i style={{ position: "absolute", inset: 7, border: `3px dashed ${ink}`, opacity: 0.6, borderRadius: kit.shape === "square" ? 0 : 11 }} />
                {(f.blocks[0] ?? []).map((row, j) => <div key={j} style={{ whiteSpace: "nowrap", position: "relative" }}>{row}</div>)}
              </div>
            );
          })}
          <svg width={W} height={usedH} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} aria-hidden>
            {spine && (() => {
              const a: P = v ? [hub.x + hub.w, hub.y + hub.h / 2] : [W / 2, hub.y + hub.h];
              const b: P = v ? [W, hub.y + hub.h / 2] : [W / 2, usedH];
              const line = stitchesOf(a, b, 0);
              const k = eOut(prog(t, 0.2, 0.36 + n * step));
              return line.segs.map(([p, q], j) => j / line.n < k * pull ? <g key={j}><line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="#fff" strokeWidth="12" strokeLinecap="round" opacity="0.9" /><line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={thread} strokeWidth="7" strokeLinecap="round" /></g> : null);
            })()}
            {links.map((l, i) => {
              const on = current === i + 1;
              const k = prog(t, l.a, l.a + step) * pull;
              const shownN = Math.floor(k * l.n + 0.001);
              return (
                <g key={i}>
                  {l.segs.slice(0, shownN).map(([p, q], j) => <line key={j} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="#fff" strokeWidth={on ? 14 : 11} strokeLinecap="round" opacity="0.92" />)}
                  {l.segs.slice(0, shownN).map(([p, q], j) => <line key={j} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={thread} strokeWidth={on ? 9 : 6} strokeLinecap="round" />)}
                </g>
              );
            })}
            {needleLink && ex === 0 && (() => {
              const u = prog(t, needleLink.a, needleLink.a + step);
              const [x, y] = needleLink.at(u);
              const [x2, y2] = needleLink.at(Math.min(1, u + 0.05));
              const deg = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI;
              return <g transform={`translate(${f2(x)} ${f2(y)}) rotate(${f2(deg)})`}><path d="M-60 -3.4L-52 -4.6L34 0L-52 4.6L-60 3.4Z" fill="#dfe3e7" stroke="#59616a" strokeWidth="1.5" /><ellipse cx="-50" cy="0" rx="6" ry="1.8" fill="#1d150b" /></g>;
            })()}
          </svg>
          {/* 中心:一颗大纽扣钉在布上,主题词写在布上 */}
          <div style={{ position: "absolute", left: hub.x, top: hub.y, width: hub.w, height: hub.h, opacity: t > 0 && hubK > 0 ? 1 : 0, transform: `translateY(${f2(fall * (stage.h - Y + 120))}px) scale(${f2(Math.max(0, hubK))}) rotate(${f2(kit.rot(-1.2, 1, 1.4) + fall * 24)}deg)`, background: hasHub ? hubColor : "transparent", color: hubInk, borderRadius: kit.shape === "square" ? 2 : 22, boxShadow: hasHub ? "0 8px 14px rgba(20,12,4,.46)" : undefined, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "var(--skb-display)", fontWeight: 900, fontSize: titleF.fs, lineHeight: 1.14 }}>
            {hasHub && <i style={{ position: "absolute", inset: 8, border: `3px dashed ${hubInk}`, opacity: 0.6, borderRadius: kit.shape === "square" ? 0 : 16 }} />}
            {titleRows.map((s, i) => <div key={i} style={{ whiteSpace: "nowrap", position: "relative" }}>{s}</div>)}
            {titleRows.length > 0 && <svg width="54" height="54" viewBox="-48 -48 96 96" aria-hidden style={{ position: "absolute", left: 6, top: -20, filter: "drop-shadow(0 3px 3px rgba(20,12,4,.4))" }}><circle r="46" fill={kit.sheet} /><circle r="36" fill="none" stroke={kit.sheetInk} strokeWidth="3" opacity="0.4" />{[[-11, -11], [11, -11], [-11, 11], [11, 11]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="6" fill={kit.sheetInk} />)}<path d="M-11 -11L11 11M11 -11L-11 11" stroke={thread} strokeWidth="6" /></svg>}
            {!titleRows.length && (
              <svg width="96" height="96" viewBox="-48 -48 96 96" aria-hidden style={{ position: "relative", filter: "drop-shadow(0 4px 4px rgba(20,12,4,.4))" }}>
                <circle r="46" fill={kit.sheet} /><circle r="36" fill="none" stroke={kit.sheetInk} strokeWidth="2.5" opacity="0.4" />
                {[[-11, -11], [11, -11], [-11, 11], [11, 11]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5.5" fill={kit.sheetInk} />)}
                <path d="M-11 -11L11 11M11 -11L-11 11" stroke={thread} strokeWidth="5" />
              </svg>
            )}
          </div>
        </div>
        {note && <div className="skb-slip" style={{ position: "absolute", left: toRight ? undefined : 0, right: toRight ? 0 : undefined, top: labelH + usedH + 14, fontSize: nf.fs, opacity: t >= doneAt - 0.1 ? 1 - prog(ex, 0, 0.3) : 0 }}>{noteRows.map((s, i) => <div key={i}>{s}</div>)}</div>}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapRelationDef: EffectDef<ScrapRelationParams> = {
  id: "scrap-relation",
  hideControls: ["kTexture"],
  addedAt: "2026-11-02",
  name: "ScrapRelation",
  description: "关系图 · 中心一块布贴,针走线一针一针缝到周围的布贴上,当前项线加粗换色,退场线抽回、布贴掉落;也有一条主线分出去的版式",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "outline",
  holdZone: holdBelowChin,
  demo: { title: "一条片子", label: "拆开来看" },
  defaults: { ...KIT_DEFAULTS, ...TIMES_DEFAULTS, hand: "", items: "选题|文稿|拍摄|剪辑|发布", title: "", label: "", note: "", current: 0, layout: "radial", position: "left", titleSize: 100, itemSize: 100 },
  controls: [
    { key: "items", label: "周围各项(用 | 分开,最多 8 项,多的并成「其余 N 条」)", type: "text" },
    { key: "title", label: "中心词(可空,空着是一颗纽扣)", type: "text" },
    { key: "label", label: "小标签(可空)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "current", label: "当前第几项(0 = 不标)", type: "range", min: 0, max: 8, step: 1, unit: "" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "从中心放射", value: "radial" }, { label: "一条主线分出去", value: "spine" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    TIMES_CONTROL,
    { key: "titleSize", label: "中心词大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "项目字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapRelation,
};

import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eInOut, eOut, Eyes, f2, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, prand, prog, ring,
  textUnits, useLook, useZyClock, wrapStyle, ZyClip, type ZyLookParams, ZyStage,
  sizeOf, parseShareRows,
} from "./kit";

export interface ZySharePizzaParams extends ZyLookParams {
  items: string;
  title: string;
  note: string;
  /** 一整张在人旁边 / 半张露在角落的巨饼 / 每块都炸开写上名字 */
  layout: "whole" | "corner" | "burst";
  side: "left" | "right";
  /** 拉出来的是第几条 */
  pick: number;
  titleSize: number;
  pieSize: number;
  /** 什么时候开切 */
  cutAt: number;
  cheese: boolean;
  toppings: number;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const TAU = Math.PI * 2;
const pt = (r: number, a: number) => `${f2(r * Math.cos(a))} ${f2(r * Math.sin(a))}`;
const wedge = (R: number, a0: number, a1: number) => {
  if (a1 - a0 >= TAU - 0.001) return `M${pt(R, 0)}A${f2(R)} ${f2(R)} 0 1 1 ${pt(R, Math.PI)}A${f2(R)} ${f2(R)} 0 1 1 ${pt(R, 0)}Z`;
  return `M0 0L${pt(R, a0)}A${f2(R)} ${f2(R)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${pt(R, a1)}Z`;
};
const crustBand = (R: number, r: number, a0: number, a1: number) => {
  const big = a1 - a0 > Math.PI ? 1 : 0;
  const end = Math.min(a1, a0 + TAU - 0.002);
  return `M${pt(R, a0)}A${f2(R)} ${f2(R)} 0 ${big} 1 ${pt(R, end)}L${pt(r, end)}A${f2(r)} ${f2(r)} 0 ${big} 0 ${pt(r, a0)}Z`;
};

/** 切一块披萨:饼滚进来,滚刀切两刀,那一块被拉出来,芝士拉丝绷断,百分比蹦上去站着 */
function ZySharePizza({ params, playToken }: EffectProps<ZySharePizzaParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const rows = parseShareRows(params.items);
  if (!rows.length) return null;
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();
  const vertical = stage.h > stage.w;
  const layout = params.layout ?? "whole";
  const corner = layout === "corner";
  const burst = layout === "burst";
  const onRight = params.side === "right";
  const mirror = onRight ? -1 : 1;
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const sizeK = (Number(params.pieSize) || 100) / 100;

  const sum = rows.reduce((s, r) => s + r.value, 0);
  const norm = sum > 100 ? 100 / sum : 1;
  const pickI = Math.min(rows.length - 1, Math.max(0, Math.round(Number(params.pick) || 1) - 1));

  const R = (corner ? (vertical ? 470 : 460) : vertical ? 300 : burst ? 245 : 270) * sizeK;
  const baseCx = corner ? (vertical ? 210 : 220) : vertical ? (burst ? 540 : 400) : burst ? 350 : 336;
  const cx = (onRight ? stage.w - baseCx : baseCx) + dx + look.jit(1) * 12;
  const cy = (corner ? (vertical ? 1640 : 1110) : vertical ? 1400 : burst ? 700 : 742) + dy + look.jit(2) * 10;
  const midDeg = corner ? -52 : vertical && !burst ? -26 : -52;
  const mid = onRight ? Math.PI - (midDeg * Math.PI) / 180 : (midDeg * Math.PI) / 180;

  // 从拉出来那块开始,顺时针排
  const order = rows.map((_, i) => (i + pickI) % rows.length);
  const a0 = mid - ((rows[pickI].value * norm) / 100) * TAU / 2;
  let cur = a0;
  const slices = order.map((idx, k) => {
    const span = ((rows[idx].value * norm) / 100) * TAU;
    const s = { idx, k, from: cur, to: cur + span, mid: cur + span / 2, ...rows[idx] };
    cur += span;
    return s;
  });
  const restSpan = a0 + TAU - cur;
  const picked = slices[0];

  const cutAt = Math.max(0.3, Number(params.cutAt) || 0.62);
  const cut1 = cutAt + 0.2;
  const cut2 = cut1 + 0.2;
  const pullAt = cut2 + 0.08;
  const pullDur = 0.5;
  const standAt = pullAt + pullDur * 0.72;
  const colored = t >= cut2;
  const lands = [cut1, cut2, standAt + 0.22].map(f2).join(",");

  const rollIn = eOut(prog(t, 0, cutAt - 0.08));
  const rollDist = onRight ? stage.w - cx + R + 40 : -(cx + R + 40);
  const out = eIn(leaveOf(0.38));
  const offX = rollDist * (1 - rollIn) + rollDist * out;
  const perim = TAU * R;
  const roll = (offX / perim) * 360;
  const cutHit = (at: number) => (t > at ? Math.exp(-(t - at) * 12) * Math.sin((t - at) * 30) * 0.018 : 0);
  const jolt = cutHit(cut1) + cutHit(cut2);
  const scale = 1 + jolt;

  const [sliceBg] = look.tileNot(look.panel, 0);
  const colorOf = (k: number) => look.tileNot(look.panel, k)[0];

  // 拉出来的距离:先往里缩一点蓄力,再猛地拉开,过冲回来
  const antic = prog(t, pullAt - 0.05, pullAt + 0.05);
  const pullP = prog(t, pullAt + 0.05, pullAt + pullDur);
  const D = R * (corner ? 0.25 : burst ? 0.2 : 0.42);
  const pull = (eBack(pullP) - Math.sin(antic * Math.PI) * 0.1 * (1 - pullP)) * D;
  const floatY = pullP >= 1 ? Math.sin((t - pullAt) * 2.4) * 5 : 0;
  const px = Math.cos(picked.mid) * pull;
  const py = Math.sin(picked.mid) * pull + floatY;

  // 炸开版:其余几块也往外跑
  const blast = burst ? eBack(prog(t, pullAt, pullAt + 0.42)) * R * 0.15 : 0;

  // 配料:每颗属于一块,跟着那块走
  const seed = look.seed || 3;
  const nTop = Math.max(0, Math.round(Number(params.toppings) ?? 12));
  const toppings = Array.from({ length: nTop }, (_, i) => {
    const a = prand(seed, i, 41) * TAU;
    const r = R * (0.26 + prand(seed, i, 42) * 0.52);
    const s = R * (0.03 + prand(seed, i, 43) * 0.04);
    return { a, r, s, tone: i % 3 };
  });
  const inSlice = (a: number, from: number, to: number) => {
    const m = ((a - from) % TAU + TAU) % TAU;
    return m < to - from;
  };
  const toppingDots = (from: number, to: number) => toppings.filter((d) => inSlice(d.a, from, to)).map((d, i) => (
    <circle key={i} cx={f2(d.r * Math.cos(d.a))} cy={f2(d.r * Math.sin(d.a))} r={f2(d.s)} fill={d.tone === 0 ? "#ffffff" : "#111014"} fillOpacity={d.tone === 0 ? 0.5 : 0.2} />
  ));

  // 滚刀:沿半径滚出去,线跟在后面
  const cutLine = (a: number, from: number, to: number) => {
    const p = eInOut(prog(t, from, to));
    return { p, x: R * p * Math.cos(a), y: R * p * Math.sin(a), a };
  };
  const pickedEnd = rows.length === 1 && picked.value * norm >= 99.9 ? null : picked;
  const lineA = pickedEnd ? cutLine(picked.from, cutAt, cut1) : null;
  const lineB = pickedEnd ? cutLine(picked.to, cut1, cut2) : null;
  const active = t < cut1 ? lineA : lineB;
  const cutterVisible = active && t >= cutAt - 0.08 && t < cut2 + 0.12;
  const cutterAway = eIn(prog(t, cut2, cut2 + 0.12));
  const wheelR = Math.max(26, R * 0.12);

  // 芝士拉丝:三根,绷到一定长度各自断
  const strands = params.cheese !== false && !burst && pickedEnd ? [
    { edge: picked.from, r: 0.42, snap: 0.5 },
    { edge: picked.to, r: 0.58, snap: 0.74 },
    { edge: picked.from, r: 0.84, snap: 0.92 },
    { edge: picked.to, r: 0.9, snap: 0.62 },
  ] : [];
  const stretch = pull / Math.max(D, 1);
  const strandEls = strands.map((s, i) => {
    const ax = cx + R * s.r * Math.cos(s.edge);
    const ay = cy + R * s.r * Math.sin(s.edge);
    const bx = ax + px;
    const by = ay + py;
    const on = pullP > 0;
    if (!on) return null;
    const snapT = pullAt + 0.05 + pullDur * s.snap * 0.62;
    const after = t - snapT;
    const w = lerp(16, 7, Math.min(1, stretch));
    if (after <= 0) {
      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2 + 14 + stretch * 16;
      return <path key={i} d={`M${f2(ax)} ${f2(ay)}Q${f2(mx)} ${f2(my)} ${f2(bx)} ${f2(by)}`} className="zy-noodle" style={{ strokeWidth: w }} />;
    }
    const back = eOut(prog(after, 0, 0.18));
    if (back >= 1) return null;
    const k = 0.5 * (1 - back);
    const whip = ring(after, 40, 12) * 16;
    return (
      <g key={i}>
        <path d={`M${f2(ax)} ${f2(ay)}L${f2(ax + (bx - ax) * k)} ${f2(ay + (by - ay) * k + whip)}`} className="zy-noodle" style={{ strokeWidth: w }} />
        <path d={`M${f2(bx)} ${f2(by)}L${f2(bx - (bx - ax) * k)} ${f2(by - (by - ay) * k - whip)}`} className="zy-noodle" style={{ strokeWidth: w }} />
      </g>
    );
  });

  const fs = sizeOf(118, params.titleSize) * (vertical ? 1.12 : 1);
  const pctText = (r: { shown: string; text?: string }) => (r.text !== undefined ? r.text : `${r.shown}%`);
  // 百分比站在拉出来那块上:先从块身上弹起来,落下压扁
  const standP = prog(t, standAt, standAt + 0.22);
  const standTau = t - (standAt + 0.22);
  const jump = standP > 0 ? Math.sin(standP * Math.PI) * fs * 0.9 : 0;
  const standSq = standTau > 0 ? ring(standTau, 22, 9) * 0.16 : 0;
  const pctW = Math.max(2.1, textUnits(pctText(picked)) * 0.68 + 0.6) * fs;
  const centroid = R * (picked.to - picked.from > 2.2 ? 0.68 : 0.8);
  const tileCx = cx + Math.cos(picked.mid) * (centroid + D) + (corner ? -mirror * R * 0.06 : 0);
  const tileBase = cy + Math.sin(picked.mid) * (centroid + D) + floatY + fs * 0.22;
  const [tileBg, tileFg] = look.tileNot(sliceBg, 1);
  const leavingTile = eIn(leaveOf(0.22));

  const titleSize = Math.max(32, fs * 0.36);
  // 没被拉出来的几项也要看得到:名字和数字排在饼旁边,叠加卡的规矩是不丢内容
  // 炸开版项多时标在饼上会叠,也排到旁边
  const manyBurst = burst && rows.length > 5;
  const others = slices.slice(1).filter((s) => s.value > 0 || s.text !== undefined);
  const legendSide = onRight ? { right: stage.w - (cx - R - 24) } : { left: cx + R + 24 };
  const legendEdge = onRight ? cx - R - 24 : stage.w - (cx + R + 24); // 这一侧到画面边还有多宽
  const legendWide = Math.max(280, Math.min(vertical ? 600 : 1100, legendEdge - 40));
  const legendTop0 = vertical ? (corner ? 1250 : 1400) : corner ? 760 : 730;
  const legendBot = vertical ? 1700 : 1060;
  const legendMinTop = vertical ? (title ? 1180 : 1090) : 716;
  /** 按小条实际折行估高度,放不下先加宽(横版),再缩字,再往上长 */
  const legendH = (w: number, f: number) => {
    let h = 0, row = 0;
    others.forEach((s) => {
      const pw = (textUnits(s.name || "") + textUnits(pctText(s)) + 1.8) * f;
      if (pw > w) { h += row ? f * 2.02 : 0; row = 0; h += Math.ceil(pw / w) * f * 1.26 + f * 0.82; return; }
      if (row && row + pw + f * 0.4 > w) { h += f * 2.02; row = 0; }
      row += (row ? f * 0.4 : 0) + pw;
    });
    return h + (row ? f * 1.68 : 0);
  };
  const legendPick = (() => {
    const start = others.length > 4 ? 30 : 38;
    const widths = vertical ? [legendWide] : legendWide > 620 ? [620, legendWide] : [legendWide];
    for (let f = start; f >= 22; f -= 2) for (const w of widths) if (legendH(w, f) <= legendBot - legendMinTop) return { f, w };
    return { f: 22, w: legendWide };
  })();
  const legendFs = legendPick.f;
  const legendBox: CSSProperties = { ...legendSide, width: legendPick.w, top: Math.max(legendMinTop, Math.min(legendTop0, legendBot - legendH(legendPick.w, legendPick.f))) };
  const eyeSize = Math.max(24, R * 0.095);
  const eyeA = picked.mid + Math.PI;
  const eyeR = R * (burst ? 0.1 : 0.34);

  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
          <g transform={`translate(${f2(cx + offX)} ${f2(cy)}) rotate(${f2(roll)}) scale(${f2(scale)})`}>
            {!colored && <><MatShape d={wedge(R, 0, TAU)} fill={look.panel} look={look} glossK={0.4} /><path d={crustBand(R, R * 0.88, 0, TAU - 0.001)} fill="#111014" fillOpacity={0.16} />{toppingDots(0, TAU)}</>}
            {colored && restSpan > 0.01 && (
              <g transform={burst ? `translate(${pt(-blast, picked.mid)})` : undefined}>
                <MatShape d={wedge(R, cur, cur + restSpan)} fill={look.panel} look={look} glossK={0.4} />
                <path d={crustBand(R, R * 0.88, cur, cur + restSpan)} fill="#111014" fillOpacity={0.16} />
                {toppingDots(cur, cur + restSpan)}
              </g>
            )}
            {colored && slices.slice(1).map((s) => {
              const off = burst ? pt(blast, s.mid) : "0 0";
              return (
                <g key={s.idx} transform={`translate(${off})`}>
                  <MatShape d={wedge(R, s.from, s.to)} fill={colorOf(s.k)} look={look} glossK={0.5} />
                  <path d={crustBand(R, R * 0.88, s.from, s.to)} fill="#111014" fillOpacity={0.16} />
                  {toppingDots(s.from, s.to)}
                </g>
              );
            })}
            {lineA && lineA.p > 0 && !colored && <path d={`M0 0L${f2(lineA.x)} ${f2(lineA.y)}`} stroke="#111014" strokeWidth={Math.max(5, R * 0.02)} strokeLinecap="round" />}
            {lineB && lineB.p > 0 && !colored && <path d={`M0 0L${f2(lineB.x)} ${f2(lineB.y)}`} stroke="#111014" strokeWidth={Math.max(5, R * 0.02)} strokeLinecap="round" />}
          </g>
          {/* 拉丝在下面,块在上面 */}
          <g style={{ opacity: out > 0 ? 0 : 1 }}>{strandEls}</g>
          {colored && (
            <g transform={`translate(${f2(cx + px + offX)} ${f2(cy + py)}) rotate(${f2(roll)})`}>
              <g transform={`scale(${f2(1 + Math.sin(pullP * Math.PI) * 0.05)})`}>
                <MatShape d={wedge(R, picked.from, picked.to)} fill={sliceBg} look={look} glossK={0.6} />
                <path d={crustBand(R, R * 0.88, picked.from, picked.to)} fill="#111014" fillOpacity={0.16} />
                {toppingDots(picked.from, picked.to)}
              </g>
            </g>
          )}
          {cutterVisible && active && (
            <g transform={`translate(${f2(cx + active.x)} ${f2(cy + active.y - cutterAway * 240)}) rotate(${f2(((active.a * 180) / Math.PI) + (mirror > 0 ? -38 : 38))})`} opacity={f2(1 - cutterAway)}>
              <rect x={-wheelR * 3.6} y={-wheelR * 0.36} width={wheelR * 3.2} height={wheelR * 0.72} rx={wheelR * 0.36} fill="#111014" />
              <circle r={wheelR} fill="#ffffff" />
              <circle r={wheelR * 0.34} fill="#111014" />
            </g>
          )}
        </svg>
        {params.showEyes !== false && t > cutAt - 0.2 && out < 0.5 && (
          <span className="zy-ns-eyes" style={{ left: cx + eyeR * Math.cos(eyeA), top: cy + eyeR * Math.sin(eyeA), marginLeft: -eyeSize * 1.2, marginTop: -eyeSize * 0.6, transform: `scale(${f2(eBack(prog(t, cutAt - 0.2, cutAt)) * (1 - out))})` }}>
            <Eyes
              lid={Math.max(0.12, blinkAt(t, standAt + 1, 2.4))}
              gx={t < pullAt ? 0.17 * Math.cos(active ? active.a : mid) : 0.18 * Math.cos(picked.mid)}
              gy={t < pullAt ? 0.17 * Math.sin(active ? active.a : mid) : 0.18 * Math.sin(picked.mid)}
              style={{ fontSize: eyeSize }}
            />
          </span>
        )}
      </ZyClip>

      {burst && !manyBurst ? (
        slices.filter((s) => s.value > 0).map((s) => {
          const inP = eBack(prog(t, pullAt + 0.08 + s.k * 0.07, pullAt + 0.34 + s.k * 0.07));
          const off = s.k === 0 ? D : blast;
          const span = s.to - s.from;
          const rr = R * (span > 2.5 ? 0.42 : span < 0.8 ? 0.98 : 0.64) + off;
          const [bg, fg] = s.k === 0 ? [tileBg, tileFg] : ["#111014", "#ffffff"];
          const size = fs * (s.k === 0 ? 0.56 : 0.4);
          return (
            <div
              key={s.idx}
              className="zy-panel zy-big zy-surface"
              data-drag-x="textDX"
              data-drag-y="textDY"
              style={{
                left: cx + rr * Math.cos(s.mid) + offX, top: cy + rr * Math.sin(s.mid), fontSize: size, padding: "0.2em 0.5em", borderRadius: "0.46em", background: bg, color: fg, whiteSpace: "nowrap", lineHeight: 1.12,
                opacity: inP > 0 ? 1 : 0,
                transform: `translate(-50%,-50%) rotate(${f2((s.k % 2 ? 3 : -3) * look.tilt + look.jit(s.k, 7) * 3)}deg) scale(${f2(inP * (1 - leavingTile))})`,
              }}
            >
              {s.name && <span style={{ fontSize: "0.72em" }}>{s.name}</span>}
              <span>{pctText(s)}</span>
            </div>
          );
        })
      ) : (
        <div
          className="zy-panel zy-big zy-surface"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{
            left: tileCx, top: tileBase - jump, width: pctW, height: fs * 1.24, marginLeft: -pctW / 2, marginTop: -fs * 1.24, fontSize: fs, background: tileBg, color: tileFg, borderRadius: fs * 0.3, whiteSpace: "nowrap", transformOrigin: "50% 100%",
            opacity: standP > 0 ? 1 : 0,
            transform: `rotate(${f2((standP < 1 ? (1 - standP) * 18 * mirror : 0) - 3 * mirror * look.tilt + look.jit(5) * 4)}deg) scale(${f2((0.3 + 0.7 * eOut(standP)) * (1 + standSq) * (1 - leavingTile))},${f2((0.3 + 0.7 * eOut(standP)) * (1 - standSq) * (1 - leavingTile))})`,
          }}
        >
          {pctText(picked)}
          {picked.name && (
            <span className="zy-crew" style={{ position: "absolute", left: "50%", bottom: "100%", translate: "-50% 0", margin: `0 0 ${f2(fs * 0.1)}px`, fontSize: Math.max(30, fs * 0.32), padding: "0.26em 0.66em", ...wrapStyle(Math.max(300, Math.min(760, (Math.min(tileCx, stage.w - tileCx) - 24) * 2))) }}>
              {picked.name}
            </span>
          )}
        </div>
      )}

      {(!burst || manyBurst) && others.length > 0 && (
        <div className="zy-sp-rest" data-drag-x="textDX" data-drag-y="textDY" style={{ ...legendBox, fontSize: legendFs }}>
          {others.map((s, i) => {
            const k = eBack(prog(t, standAt + 0.1 + i * 0.06, standAt + 0.34 + i * 0.06));
            const [bg, fg] = look.tileNot(look.panel, s.k);
            return (
              <div key={s.idx} className="zy-pill zy-surface" style={{ position: "relative", fontSize: legendFs, padding: "0.24em 0.6em", background: bg, color: fg, whiteSpace: "normal", opacity: k > 0 ? 1 : 0, transform: `rotate(${f2((i % 2 ? 1.4 : -1.4) * look.tilt + look.jit(s.k, 7) * 2)}deg) scale(${f2(k * (1 - leavingTile))})` }}>
                {s.name && <span style={{ marginRight: "0.4em" }}>{s.name}</span>}
                <span>{pctText(s)}</span>
              </div>
            );
          })}
        </div>
      )}

      {title && (
        <div
          className="zy-crew"
          style={{
            ...wrapStyle(vertical ? stage.w - 120 : 560),
            position: "absolute", margin: 0, top: corner ? Math.min(cy - R, tileBase - fs * 1.24 - (picked.name ? fs * 0.7 : 0)) - titleSize * 1.9 : cy - R - titleSize * 1.1, fontSize: titleSize, padding: "0.26em 0.66em",
            ...(onRight ? { right: stage.w - cx - (corner ? R * 0.2 : R) } : { left: cx - (corner ? R * 0.2 : R) }),
            opacity: rollIn > 0.5 ? 1 : 0,
            transform: `rotate(${f2(-1.5 * mirror * look.tilt + look.jit(8) * 2)}deg) scale(${f2(eBack(prog(t, cutAt - 0.2, cutAt + 0.06)) * (1 - leavingTile))})`,
          }}
        >
          {title}
        </div>
      )}
      {note && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", margin: 0, fontSize: titleSize * 0.86, padding: "0.26em 0.66em", translate: "-50% 0", ...wrapStyle(vertical ? 620 : 520),
            left: corner ? cx + mirror * R * 0.72 : cx, top: corner ? (vertical ? cy - R * 0.1 : cy - R * 0.34) : cy + R - titleSize * 0.7,
            opacity: standP >= 1 ? 1 : 0,
            transform: `rotate(${f2(1.5 * look.tilt + look.jit(9) * 2)}deg) scale(${f2(eBack(prog(t, standAt + 0.26, standAt + 0.5)) * (1 - leavingTile))})`,
          }}
        >
          {note}
        </div>
      )}
    </ZyStage>
  );
}

export const zySharePizzaDef: EffectDef<ZySharePizzaParams> = {
  id: "zy-share-pizza",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZySharePizza",
  description: "切一块披萨 · 饼滚进来,滚刀切两刀,那一块被拉开,芝士拉丝绷断,百分比蹦上去站着",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "share",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "付费用户,35",
    title: "",
    note: "",
    layout: "whole",
    side: "left",
    pick: 1,
    titleSize: 100,
    pieSize: 100,
    cutAt: 0.62,
    cheese: true,
    toppings: 12,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZySharePizzaParams,
  controls: [
    { key: "items", label: "内容(名称,百分比。多条用 | 隔开,只讲一个比例就写一条)", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "长什么样", type: "select",
      options: [{ label: "一整张在人旁边", value: "whole" }, { label: "角落里露半张巨饼", value: "corner" }, { label: "每块炸开写上名字", value: "burst" }],
    },
    {
      key: "side", label: "放在哪边", type: "select",
      options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }],
    },
    { key: "pick", label: "拉出来的是第几条", type: "range", min: 1, max: 6, step: 1, unit: "" },
    { key: "titleSize", label: "百分比字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "pieSize", label: "饼的大小", type: "range", min: 50, max: 160, step: 1, unit: "%" },
    { key: "cutAt", label: "第几秒开切", type: "range", min: 0.3, max: 4, step: 0.05, unit: "s" },
    { key: "toppings", label: "配料颗数", type: "range", min: 0, max: 30, step: 1, unit: "" },
    { key: "cheese", label: "芝士拉丝", type: "toggle" },
    { key: "showEyes", label: "眼睛", type: "toggle" },
    ...moveControls("text", "百分比"),
  ],
  Component: ZySharePizza,
};

import { useId } from "react";
import type { EffectDef, EffectProps } from "../../types";
import {
  clamp01,
  cues,
  enterStyle,
  inOutCubic,
  lerp,
  NV_BASE_DEFAULTS,
  NvKicker,
  NvPlate,
  NvRoot,
  nvControls,
  outCubic,
  px,
  rich,
  springAt,
  useNvTime,
  type NvBaseParams,
} from "./libraryKit";
import { fmtNum, parseRows, toneColor } from "./libraryDataKit";

export interface RoseBloomParams extends NvBaseParams {
  kickerEn: string;
  kickerZh: string;
  title: string;
  /** 一行一项:名称:数值(3–12 项) */
  items: string;
  unit: string;
  /** 聚焦哪一项(空 = 最大的) */
  focus: string;
  /** 开始绽开 | 聚焦 */
  times: string;
}

const RMAX = 138;
const R0 = 44; // 花心半径
const LAB = 74; // 外圈留给标签
const C = RMAX + LAB;

const pt = (a: number, r: number) => ({ x: C + r * Math.cos(a), y: C + r * Math.sin(a) });
function wedge(a0: number, a1: number, ro: number, ri: number) {
  if (a1 - a0 < 0.002 || ro <= ri) return "";
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const f = (v: number) => v.toFixed(2);
  const o0 = pt(a0, ro);
  const o1 = pt(a1, ro);
  const i1 = pt(a1, ri);
  const i0 = pt(a0, ri);
  return `M${f(i0.x)} ${f(i0.y)}L${f(o0.x)} ${f(o0.y)}A${ro} ${ro} 0 ${large} 1 ${f(o1.x)} ${f(o1.y)}L${f(i1.x)} ${f(i1.y)}A${ri} ${ri} 0 ${large} 0 ${f(i0.x)} ${f(i0.y)}Z`;
}

function RoseBloom({ params, playToken }: EffectProps<RoseBloomParams>) {
  const { t, sp, act } = useNvTime(params, playToken);
  const uid = useId().replace(/:/g, "");
  const [tBloom, tFocus] = cues(params.times, [0.4, 3.0]);
  const rows = parseRows(params.items)
    .slice(0, 12)
    .map((r) => ({ name: r.name, v: Math.max(0, r.nums[0] || 0), raw: r.raw[0] ?? "0" }));
  while (rows.length < 3) rows.push({ name: `类别 ${String.fromCharCode(65 + rows.length)}`, v: 1, raw: "1" });
  const N = rows.length;
  const maxV = Math.max(...rows.map((r) => r.v)) || 1;
  const sum = rows.reduce((a, r) => a + r.v, 0) || 1;
  // 面积诚实:半径按数值开方
  const rad = rows.map((r) => R0 + (RMAX - R0) * Math.sqrt(r.v / maxV));
  const order = rows.map((_, i) => i).sort((i, j) => rows[j].v - rows[i].v || i - j);
  const rank = new Array<number>(N);
  order.forEach((idx, k) => (rank[idx] = k));
  let fi = rows.findIndex((r) => params.focus?.trim() && r.name === params.focus.trim());
  if (fi < 0) fi = order[0];

  const step = (Math.PI * 2) / N;
  const GAP = Math.min(0.05, step * 0.08);
  const A0 = -Math.PI / 2;
  const mid = (i: number) => A0 + step * (i + 0.5);
  const stag = Math.min(0.16, 1.3 / N);
  // 整朵花开的时候顺时针转一点,落定
  const spin = lerp(-28, 0, outCubic(act(tBloom, 1.2 + N * stag)));
  const focusP = outCubic(act(tFocus, 0.5));
  const pop = springAt((t - tFocus) * sp, 14, 6.5);
  const enter = act(0, 0.5);
  const gridIn = outCubic(act(0.15, 0.6));
  const unit = params.unit ?? "";
  const two = N <= 8;
  const rings = [0.25, 0.5, 1].map((f) => ({ f, r: R0 + (RMAX - R0) * Math.sqrt(f) }));

  return (
    <NvRoot params={params} className="nv-rs">
      <NvPlate className="nv-rs-plate" style={enterStyle(enter)}>
        <NvKicker en={params.kickerEn} zh={params.kickerZh} />
        <div className="nv-rs-title">{rich(params.title)}</div>
        <svg className="nv-rs-svg" width={2 * C} height={2 * (RMAX + 44)} viewBox={`0 ${LAB - 44} ${2 * C} ${2 * (RMAX + 44)}`} aria-hidden>
          <defs>
            <radialGradient id={`${uid}s`} cx={C} cy={C} r={RMAX + 10} gradientUnits="userSpaceOnUse">
              <stop offset={R0 / (RMAX + 10)} stopColor="#000" stopOpacity={0.26} />
              <stop offset="0.75" stopColor="#000" stopOpacity={0.04} />
              <stop offset="1" stopColor="#000" stopOpacity={0} />
            </radialGradient>
          </defs>
          {/* 刻度环 + 辐条 */}
          {rings.map((g, k) => (
            <g key={k} style={{ opacity: gridIn }}>
              <circle cx={C} cy={C} r={g.r * lerp(0.7, 1, gridIn)} className="nv-rs-ring" />
            </g>
          ))}

          <g transform={`rotate(${spin.toFixed(2)} ${C} ${C})`}>
            {rows.map((_, i) => (
              <line key={i} x1={pt(A0 + step * i, R0).x} y1={pt(A0 + step * i, R0).y} x2={pt(A0 + step * i, RMAX + 6).x} y2={pt(A0 + step * i, RMAX + 6).y} className="nv-rs-spoke" style={{ opacity: gridIn }} />
            ))}
            {/* 花瓣:从正上方的花苞一片片转出去,半径带弹性长到位 */}
            {[...rows.keys()].reverse().map((i) => {
              const dt = (t - tBloom) * sp - i * stag;
              if (dt <= 0) return null;
              const unfold = inOutCubic(clamp01(dt / 0.55));
              const grow = springAt(dt - 0.08, 11, 5.2);
              const am = lerp(A0 + step * 0.5, mid(i), unfold);
              const half = (step / 2 - GAP / 2) * lerp(0.45, 1, unfold);
              const on = i === fi;
              const out = on ? 10 * Math.max(0, pop) : 0;
              const ro = lerp(R0 + 4, rad[i], grow) + out;
              const dim = on ? 1 : lerp(1, 0.5, focusP);
              return (
                <path
                  key={i}
                  d={wedge(am - half, am + half, ro, R0 + (on ? out * 0.3 : 0))}
                  fill={toneColor(rank[i], N)}
                  className={`nv-rs-petal ${on && focusP > 0 ? "is-on" : ""}`}
                  style={{ opacity: clamp01(dt * 6) * dim }}
                />
              );
            })}
            <circle cx={C} cy={C} r={RMAX + 10} fill={`url(#${uid}s)`} style={{ opacity: outCubic(act(tBloom, 0.6)) }} className="nv-rs-shade" />
          </g>

          {/* 花心 */}
          <circle cx={C} cy={C} r={R0 - 4} className="nv-rs-core" style={{ opacity: gridIn }} />
          {(() => {
            const pre = outCubic(act(tBloom + 0.3, 0.4)) * (1 - clamp01(focusP * 3));
            const share = (rows[fi].v / sum) * 100;
            return (
              <g>
                <g style={{ opacity: pre }}>
                  <text x={C} y={C + 2} textAnchor="middle" className="nv-rs-cbig">
                    {N}
                  </text>
                  <text x={C} y={C + 20} textAnchor="middle" className="nv-rs-csm">
                    项
                  </text>
                </g>
                <g style={{ opacity: clamp01(focusP * 1.5 - 0.4) }} transform={`translate(0 ${(6 * (1 - focusP)).toFixed(1)})`}>
                  <text x={C} y={C + 4} textAnchor="middle" className="nv-rs-cbig is-acc">
                    {fmtNum(share * outCubic(act(tFocus, 0.7)), share < 10 ? 1 : 0)}%
                  </text>
                  <text x={C} y={C + 21} textAnchor="middle" className="nv-rs-csm">
                    占比
                  </text>
                </g>
              </g>
            );
          })()}

          {/* 外圈标签:花瓣开到位后浮出 */}
          {rows.map((r, i) => {
            const a = mid(i) + (spin * Math.PI) / 180;
            const p = outCubic(act(tBloom + i * stag / sp + 0.45 / sp, 0.4));
            if (p <= 0) return null;
            const on = i === fi;
            const lr = RMAX + 16 + (on ? 10 * focusP : 0);
            const q = pt(a, lr - 8 * (1 - p));
            const cx = Math.cos(a);
            const anchor = cx > 0.28 ? "start" : cx < -0.28 ? "end" : "middle";
            const sy = Math.sin(a);
            const y0 = q.y + (two ? (sy < -0.5 ? -12 : sy > 0.5 ? 10 : -2) : sy < -0.5 ? -2 : sy > 0.5 ? 10 : 5);
            const dim = on ? 1 : lerp(1, 0.45, focusP);
            const val = `${r.raw}${unit}`;
            return (
              <g key={i} style={{ opacity: p * dim }}>
                {two ? (
                  <>
                    <text x={q.x} y={y0} textAnchor={anchor} className={`nv-rs-name ${on && focusP > 0.5 ? "is-on" : ""}`}>
                      {r.name}
                    </text>
                    <text x={q.x} y={y0 + 17} textAnchor={anchor} className="nv-rs-val">
                      {val}
                    </text>
                  </>
                ) : (
                  <text x={q.x} y={y0} textAnchor={anchor} className={`nv-rs-name is-sm ${on && focusP > 0.5 ? "is-on" : ""}`}>
                    {r.name}
                    <tspan dx={6} className="nv-rs-val">
                      {val}
                    </tspan>
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        <div className="nv-rs-foot" style={{ opacity: focusP, transform: `translateY(${px(8 * (1 - focusP))})`, maxWidth: px(2 * C) }}>
          <i style={{ background: toneColor(rank[fi], N) }} />
          <b>{rows[fi].name}</b>
          <span className="nv-mono">
            {rows[fi].raw}
            {unit} / 共 {fmtNum(sum, sum % 1 ? 1 : 0)}
            {unit}
          </span>
        </div>
      </NvPlate>
    </NvRoot>
  );
}

export const roseBloomDef: EffectDef<RoseBloomParams> = {
  id: "rose-bloom",
  vTier: "half",

  addedAt: "2026-10-23",
  name: "RoseBloom",
  description:
    "南丁格尔玫瑰 · 花瓣从正上方的花苞一片片顺时针转出去、半径带弹性长到位(半径按数值开方,面积诚实),整朵花边开边转一点后落定,标签在瓣尖外浮出;到卡点最大(或指定)的一瓣外推发光、其余压暗,花心滚出它的占比",
  tags: ["生长描画", "环绕循环", "滚动计数"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    kickerEn: "COMPOSITION",
    kickerZh: "分布",
    title: "玫瑰占比：*哪块开得最大*",
    items: "最大会弹出:42|瓣长按数量:31|自动排大小:26|最多十二瓣:18|第五瓣:15|第六瓣:11|小瓣:8|最小瓣:6",
    unit: "",
    focus: "",
    times: "0.4|3",
  },
  controls: nvControls([
    { key: "kickerEn", label: "眉题英文", type: "text" },
    { key: "kickerZh", label: "眉题中文", type: "text" },
    { key: "title", label: "标题(*词* 强调)", type: "text" },
    { key: "items", label: "条目(一行一项:名称:数值,3–12 项)", type: "textarea", rows: 6 },
    { key: "unit", label: "单位", type: "text" },
    { key: "focus", label: "聚焦条目名(空 = 最大的)", type: "text" },
    { key: "times", label: "卡点秒:开始绽开 | 聚焦", type: "text" },
  ]),
  Component: RoseBloom,
};

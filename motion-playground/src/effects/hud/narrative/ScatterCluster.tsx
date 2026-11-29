import type { EffectDef, EffectProps } from "../../types";
import {
  clamp01,
  cues,
  enterStyle,
  lerp,
  NV_BASE_DEFAULTS,
  NvKicker,
  NvPlate,
  NvRoot,
  nvControls,
  outBack,
  outCubic,
  px,
  rich,
  springAt,
  useNvTime,
  type NvBaseParams,
} from "./libraryKit";
import { hash, parseRows, toneColor } from "./libraryDataKit";

export interface ScatterClusterParams extends NvBaseParams {
  kickerEn: string;
  kickerZh: string;
  title: string;
  xLabel: string;
  yLabel: string;
  /** 一行一团:名称:中心 x,中心 y(0–100),1–5 团 */
  groups: string;
  /** 每团点数 */
  perGroup: number;
  /** 团的松散程度 */
  spread: number;
  /** 离群点坐标 "x,y"(空 = 没有) */
  outlier: string;
  outlierLabel: string;
  trendLabel: string;
  /** 点雨 | 聚团 | 趋势线 | 圈离群点 */
  times: string;
}

const PW = 470;
const PH = 286;
const ML = 30; // 左边留给 y 轴字
const MT = 18;
const RAIN = 1.3; // 点雨下完的秒数
const DOT_R = 4.6;

const X = (v: number) => ML + (clamp01(v / 100) * PW);
const Y = (v: number) => MT + (1 - clamp01(v / 100)) * PH;

function ScatterCluster({ params, playToken }: EffectProps<ScatterClusterParams>) {
  const { t, sp, act } = useNvTime(params, playToken);
  const [tRain, tCluster, tTrend, tOut] = cues(params.times, [0.4, 2.1, 3.2, 4.2]);
  const groups = parseRows(params.groups)
    .slice(0, 5)
    .map((g) => {
      const [x = 50, y = 50] = (g.raw[0] ?? "").split(/[,，]/).map((s) => Number(s.trim()));
      return { name: g.name, x: Number.isFinite(x) ? x : 50, y: Number.isFinite(y) ? y : 50 };
    });
  // 点团留空:画一个居中的无名默认团,别让后面的均值 / 趋势线算出 NaN
  if (!groups.length) groups.push({ name: "", x: 50, y: 50 });
  const G = groups.length;
  const per = Math.max(3, Math.min(40, Math.round(params.perGroup) || 14));
  const spread = Math.max(2, Math.min(25, Number(params.spread) || 7));
  const oParts = (params.outlier ?? "").split(/[,，]/).map((s) => Number(s.trim()));
  const hasOut = oParts.length === 2 && oParts.every(Number.isFinite);

  // 每个点:聚团后的位置(围着中心的二维正态)和点雨落地的位置(满场随机)
  const pts = groups.flatMap((g, gi) =>
    Array.from({ length: per }, (_, j) => {
      const id = gi * 97 + j;
      const r = spread * Math.sqrt(-2 * Math.log(Math.max(1e-4, hash(id, 1)))) * 0.75;
      const a = hash(id, 2) * Math.PI * 2;
      return {
        gi,
        id,
        cx: Math.max(2, Math.min(98, g.x + r * Math.cos(a) * 1.25)),
        cy: Math.max(2, Math.min(98, g.y + r * Math.sin(a))),
        rx: 6 + hash(id, 3) * 88,
        ry: 6 + hash(id, 4) * 88,
        delay: hash(id, 5),
      };
    }),
  );

  // 趋势线:对所有聚团点做最小二乘
  const n = pts.length || 1;
  const mx = pts.reduce((a, p) => a + p.cx, 0) / n;
  const my = pts.reduce((a, p) => a + p.cy, 0) / n;
  const sxy = pts.reduce((a, p) => a + (p.cx - mx) * (p.cy - my), 0);
  const sxx = pts.reduce((a, p) => a + (p.cx - mx) ** 2, 0) || 1;
  const slope = sxy / sxx;
  const xs = pts.map((p) => p.cx);
  const x0 = Math.max(0, Math.min(...xs) - 6);
  const x1 = Math.min(100, Math.max(...xs) + 6);
  const tl = { x: X(x0), y: Y(my + slope * (x0 - mx)) };
  const tr = { x: X(x1), y: Y(my + slope * (x1 - mx)) };
  const trendP = outCubic(act(tTrend, 0.9));

  const fall = (delay: number) => {
    const at = tRain + (delay * RAIN) / sp;
    return { at, p: clamp01(((t - at) * sp) / 0.42) };
  };

  const dots = pts.map((p) => {
    const { at, p: fp } = fall(p.delay);
    if (t < at) return null;
    const landY = Y(p.ry);
    // 下落(加速)→ 落地小弹一下
    const bounce = fp >= 1 ? Math.abs(Math.sin(((t - at) * sp - 0.42) * 16)) * Math.exp(-((t - at) * sp - 0.42) * 7) * 7 : 0;
    let x = X(p.rx);
    let y = lerp(MT + 4, landY, fp * fp) - bounce;
    // 聚团:各点错开一点出发,弹簧走一条弧线过去
    const cDt = (t - tCluster) * sp - p.delay * 0.35;
    const g = cDt > 0 ? springAt(cDt, 11, 6) : 0;
    if (g > 0) {
      const tx = X(p.cx);
      const ty = Y(p.cy);
      const bend = Math.sin(clamp01(g) * Math.PI) * (hash(p.id, 6) - 0.5) * 60;
      x = lerp(X(p.rx), tx, g) + bend * 0.3;
      y = lerp(landY, ty, g) + bend;
    }
    const tint = Math.round(clamp01(g) * 100);
    return (
      <circle
        key={p.id}
        cx={x.toFixed(1)}
        cy={y.toFixed(1)}
        r={DOT_R}
        style={{
          opacity: Math.min(1, fp * 2.5) * 0.92,
          fill: `color-mix(in srgb, ${toneColor(p.gi, G)} ${tint}%, var(--nv-sc-dot))`,
        }}
      />
    );
  });

  // 每团的圈和名字:聚好之后浮出来
  const halos = groups.map((g, gi) => {
    const mine = pts.filter((p) => p.gi === gi);
    const cx = mine.reduce((a, p) => a + p.cx, 0) / Math.max(1, mine.length);
    const cy = mine.reduce((a, p) => a + p.cy, 0) / Math.max(1, mine.length);
    const rx = Math.max(...mine.map((p) => Math.abs(X(p.cx) - X(cx)))) + 14;
    const ry = Math.max(...mine.map((p) => Math.abs(Y(p.cy) - Y(cy)))) + 14;
    const hp = act(tCluster + 0.9 + gi * 0.12, 0.5);
    if (hp <= 0) return null;
    const s = outBack(hp, 1.8);
    const labY = Y(cy) - ry - 10;
    return (
      <g key={gi}>
        <ellipse
          cx={X(cx)}
          cy={Y(cy)}
          rx={rx * s}
          ry={ry * s}
          className="nv-sc-halo"
          style={{ stroke: toneColor(gi, G), fill: `color-mix(in srgb, ${toneColor(gi, G)} 10%, transparent)`, opacity: outCubic(hp) }}
        />
        <text x={X(cx)} y={labY} textAnchor="middle" className="nv-sc-glabel" style={{ opacity: outCubic(hp), fill: `color-mix(in srgb, ${toneColor(gi, G)} 55%, var(--nv-ink))` }}>
          {g.name}
        </text>
      </g>
    );
  });

  // 离群点:跟着点雨一起落下,但不聚团;到点画一个手绘圈套住它
  let outEl = null;
  if (hasOut) {
    const { at, p: fp } = fall(0.55);
    if (t >= at) {
      const ox = X(oParts[0]);
      const oy = Y(oParts[1]);
      const y = lerp(MT + 4, oy, fp * fp);
      const ringP = outCubic(act(tOut, 0.6));
      const pulse = act(tOut, 0.8);
      const left = ox > ML + PW * 0.7;
      const lx = left ? ox - 34 : ox + 34;
      outEl = (
        <g>
          {pulse > 0 && pulse < 1 && <circle cx={ox} cy={oy} r={10 + 30 * outCubic(pulse)} className="nv-sc-ping" style={{ opacity: 1 - pulse }} />}
          <circle cx={ox} cy={y} r={DOT_R + 1.4 * outBack(act(tOut, 0.4), 3) * (ringP > 0 ? 1 : 0)} className="nv-sc-out" style={{ opacity: Math.min(1, fp * 1.6) }} />
          {ringP > 0 && (
            <>
              <path
                d={`M${ox + 15} ${oy - 4} C${ox + 16} ${oy - 17} ${ox - 14} ${oy - 19} ${ox - 16} ${oy - 2} C${ox - 17} ${oy + 13} ${ox + 10} ${oy + 18} ${ox + 16} ${oy + 3} L${ox + 13} ${oy - 9}`}
                pathLength={1}
                strokeDasharray="1 1"
                strokeDashoffset={1 - ringP}
                className="nv-sc-ring"
              />
              <g style={{ opacity: outCubic(act(tOut + 0.3, 0.35)), transform: `translateX(${px((left ? 8 : -8) * (1 - outCubic(act(tOut + 0.3, 0.4))))})` }}>
                <line x1={left ? ox - 18 : ox + 18} y1={oy} x2={lx} y2={oy} className="nv-sc-lead" />
                <text x={left ? lx - 6 : lx + 6} y={oy + 5} textAnchor={left ? "end" : "start"} className="nv-sc-olabel">
                  {params.outlierLabel}
                </text>
              </g>
            </>
          )}
        </g>
      );
    }
  }

  const axisP = outCubic(act(0.1, 0.6));
  const enter = act(0, 0.5);
  const ticks = [0, 20, 40, 60, 80, 100];
  const tAng = (Math.atan2(tr.y - tl.y, tr.x - tl.x) * 180) / Math.PI;

  return (
    <NvRoot params={params} className="nv-sc">
      <NvPlate className="nv-sc-plate" style={enterStyle(enter)}>
        <NvKicker en={params.kickerEn} zh={params.kickerZh} />
        <div className="nv-sc-title">{rich(params.title)}</div>
        <svg className="nv-sc-plot" width={ML + PW + 10} height={MT + PH + 30} viewBox={`0 0 ${ML + PW + 10} ${MT + PH + 30}`} aria-hidden>
          {/* 网格 + 轴 */}
          {ticks.slice(1).map((v, i) => (
            <line key={`h${v}`} x1={ML} x2={ML + PW * outCubic(act(0.15 + i * 0.05, 0.5))} y1={Y(v)} y2={Y(v)} className="nv-sc-grid" />
          ))}
          <line x1={ML} x2={ML + PW * axisP} y1={Y(0)} y2={Y(0)} className="nv-sc-axis" />
          <line x1={ML} x2={ML} y1={Y(0)} y2={Y(0) - PH * axisP} className="nv-sc-axis" />
          <text x={ML + PW} y={Y(0) + 24} textAnchor="end" className="nv-sc-alabel" style={{ opacity: axisP }}>
            <tspan data-small-text="xLabel">{params.xLabel}</tspan> →
          </text>
          <text x={ML - 10} y={MT - 2} textAnchor="start" className="nv-sc-alabel" style={{ opacity: axisP }}>
            ↑ <tspan data-small-text="yLabel">{params.yLabel}</tspan>
          </text>

          {halos}
          {dots}

          {trendP > 0 && (
            <g>
              <line x1={tl.x} y1={tl.y} x2={lerp(tl.x, tr.x, trendP)} y2={lerp(tl.y, tr.y, trendP)} className="nv-sc-trend-glow" />
              <line x1={tl.x} y1={tl.y} x2={lerp(tl.x, tr.x, trendP)} y2={lerp(tl.y, tr.y, trendP)} className="nv-sc-trend" />
              {params.trendLabel && (
                <g transform={`translate(${tr.x.toFixed(1)} ${tr.y.toFixed(1)}) rotate(${tAng.toFixed(1)})`} style={{ opacity: outCubic(act(tTrend + 0.7, 0.35)) }}>
                  <text x={-4} y={22} textAnchor="end" className="nv-sc-tlabel">
                    {params.trendLabel}
                  </text>
                </g>
              )}
            </g>
          )}
          {outEl}
        </svg>
      </NvPlate>
    </NvRoot>
  );
}

export const scatterClusterDef: EffectDef<ScatterClusterParams> = {
  id: "scatter-cluster",
  vTier: "half",

  addedAt: "2026-10-23",
  name: "ScatterCluster",
  description: "散点聚团 · 一阵点雨落进坐标、落地轻弹,随后各点沿弧线自己聚成几团并染上各团颜色,圈出团名;再画一条发光趋势线,最后手绘圈套住那个离群点",
  tags: ["聚散飞行", "粒子流场", "生长描画"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    kickerEn: "CORRELATION",
    kickerZh: "相关性",
    title: "散点图:看点*聚成几团*",
    xLabel: "横轴指标",
    yLabel: "竖轴指标",
    groups: "这里写团名:22,28|点自己聚团:52,52|按中心落位:80,76",
    perGroup: 16,
    spread: 7,
    outlier: "84,20",
    outlierLabel: "圈出例外",
    trendLabel: "趋势线",
    times: "0.4|2.1|3.2|4.2",
  },
  controls: nvControls([
    { key: "kickerEn", label: "眉题英文", type: "text" },
    { key: "kickerZh", label: "眉题中文", type: "text" },
    { key: "title", label: "标题(*词* 强调)", type: "text" },
    { key: "xLabel", label: "横轴名", type: "text" },
    { key: "yLabel", label: "纵轴名", type: "text" },
    { key: "groups", label: "点团(一行一团:名称:中心x,中心y,坐标 0–100,1–5 团)", type: "textarea", rows: 4 },
    { key: "perGroup", label: "每团点数", type: "range", min: 3, max: 40, step: 1 },
    { key: "spread", label: "团的松散程度", type: "range", min: 2, max: 25, step: 1 },
    { key: "outlier", label: "离群点坐标 x,y(空 = 没有)", type: "text" },
    { key: "outlierLabel", label: "离群点标注", type: "text" },
    { key: "trendLabel", label: "趋势线标注(空 = 不写)", type: "text" },
    { key: "times", label: "卡点秒:点雨 | 聚团 | 趋势线 | 圈离群点", type: "text" },
  ]),
  Component: ScatterCluster,
};

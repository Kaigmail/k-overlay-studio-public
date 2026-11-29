import type { EffectDef, EffectProps } from "../../types";
import {
  cues,
  enterStyle,
  lerp,
  list,
  NV_BASE_DEFAULTS,
  NvKicker,
  NvPlate,
  NvRoot,
  nvControls,
  outBack,
  outCubic,
  rich,
  useNvTime,
  type NvBaseParams,
} from "./libraryKit";
import { hash } from "./libraryDataKit";

export interface GaltonDistParams extends NvBaseParams {
  kickerEn: string;
  kickerZh: string;
  title: string;
  /** 每个区间的数量,| 分隔(5–13 个) */
  values: string;
  /** 区间下方的刻度字,| 分隔(可少填) */
  labels: string;
  /** 右上角计数的终值(0 = 不显示) */
  total: number;
  totalUnit: string;
  /** 均值落在第几格(1 起,可带小数;0 = 按数据自动算) */
  meanAt: number;
  meanLabel: string;
  /** 「你在这」标在第几格(0 = 不标) */
  markBin: number;
  markLabel: string;
  /** 开始落球 | 画曲线 + 均值线 | 标出位置 */
  times: string;
}

// 弹珠台几何(px)
const W = 500;
const HOPPER_Y = 22;
const PEG_TOP = 44;
const PEG_SPAN = 126; // 钉阵总高
const BIN_H = 132;
const BALL_R = 5.1;
const COL_STEP = 10.8;
const LAYER_H = 9.4;
const PEG_R = 2.4;
const MAX_BALLS = 260;
const DROP_WINDOW = 2.6; // 所有球放完用的秒数(按速度缩放)

/** 确定性伪随机:同一个 (i, j) 永远同一个值,预览和导出一致 */

/** 过各点的平滑曲线(Catmull-Rom 转贝塞尔) */
function smooth(pts: { x: number; y: number }[]) {
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += `C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function GaltonDist({ params, playToken }: EffectProps<GaltonDistParams>) {
  const { t, sp, act } = useNvTime(params, playToken);
  const [tDrop, tCurve, tMark] = cues(params.times, [0.5, 3.6, 4.6]);

  const vals = list(params.values)
    .map((v) => Math.max(0, Number(v) || 0))
    .slice(0, 13);
  while (vals.length < 5) vals.push(0);
  const N = vals.length;
  const R = N - 1; // 钉阵行数
  const dx = W / N;
  const cx = W / 2;
  const ry = PEG_SPAN / Math.max(1, R - 1);
  const binTop = PEG_TOP + PEG_SPAN + 24;
  const axisY = binTop + BIN_H;
  const H = axisY + 34;
  const binX = (k: number) => (k + 0.5) * dx;

  // 每格装多少球:按数据比例,最高那格堆到接近满
  const perLayer = Math.max(2, Math.floor((dx - 8) / COL_STEP));
  const maxLayers = Math.floor((BIN_H - 6) / LAYER_H);
  const vmax = Math.max(1, ...vals);
  const vsum = vals.reduce((a, b) => a + b, 0);
  const perBinCap = Math.min(perLayer * maxLayers, Math.floor((MAX_BALLS * vmax) / Math.max(1, vsum)));
  const counts = vals.map((v) => (v > 0 ? Math.max(1, Math.round((v / vmax) * perBinCap)) : 0));

  // 球的放出顺序:按哈希打乱,各格同时在长
  const order: number[] = [];
  counts.forEach((c, k) => {
    for (let s = 0; s < c; s++) order.push(k);
  });
  const balls = order
    .map((k, i) => ({ k, key: hash(i, 7) }))
    .sort((a, b) => a.key - b.key)
    .map((b) => b.k);
  const n = balls.length;
  const filled = new Array(N).fill(0);

  const D_FIRST = 0.16;
  const D_HOP = 0.072;
  const pegHit = new Map<string, number>(); // "行,列" → 最近一次被撞的亮度
  let landed = 0;

  const ballEls = balls.map((k, i) => {
    const slot = filled[k]++;
    const layer = Math.floor(slot / perLayer);
    const col = slot % perLayer;
    const shift = layer % 2 ? COL_STEP * 0.5 : 0;
    const sx = binX(k) + (col - (perLayer - 1) / 2) * COL_STEP + shift - (layer % 2 ? COL_STEP * 0.25 : 0);
    const sy = axisY - BALL_R - 1 - layer * LAYER_H;

    // 这颗球往右拐几次 = 落进第几格;拐弯的位置由哈希挑
    const rank = Array.from({ length: R }, (_, r) => ({ r, h: hash(i, r + 1) })).sort((a, b) => b.h - a.h);
    const right = new Set(rank.slice(0, k).map((o) => o.r));
    const colAt: number[] = [0];
    for (let r = 0; r < R; r++) colAt.push(colAt[r] + (right.has(r) ? 1 : 0));
    const pegX = (r: number) => cx + (colAt[r] - r / 2) * dx;
    const pegY = (r: number) => PEG_TOP + r * ry - PEG_R - BALL_R;

    const lt = (t - tDrop) * sp - (i / Math.max(1, n)) * DROP_WINDOW;
    if (lt < 0) return null;
    const lastY = pegY(R - 1);
    const dFall = 0.2 + (sy - lastY) / 1100;
    const total = D_FIRST + (R - 1) * D_HOP + dFall;

    let x: number;
    let y: number;
    let settled = false;
    if (lt < D_FIRST) {
      const p = lt / D_FIRST;
      x = cx;
      y = lerp(HOPPER_Y, pegY(0), p * p);
    } else if (lt < D_FIRST + (R - 1) * D_HOP) {
      const u = (lt - D_FIRST) / D_HOP;
      const r = Math.floor(u);
      const p = u - r;
      x = lerp(pegX(r), pegX(r + 1), p);
      y = lerp(pegY(r), pegY(r + 1), p) - ry * 0.6 * 4 * p * (1 - p);
      if (p < 0.35) {
        const id = `${r},${colAt[r]}`;
        pegHit.set(id, Math.max(pegHit.get(id) ?? 0, 1 - p / 0.35));
      }
    } else if (lt < total) {
      const p = (lt - D_FIRST - (R - 1) * D_HOP) / dFall;
      if (p < 0.2) {
        const id = `${R - 1},${colAt[R - 1]}`;
        pegHit.set(id, Math.max(pegHit.get(id) ?? 0, 1 - p / 0.2));
      }
      x = lerp(pegX(R - 1), sx, outCubic(Math.min(1, p * 1.6)));
      y = lerp(lastY, sy, p * p) - ry * 0.5 * 4 * p * (1 - p) * (1 - p);
    } else {
      x = sx;
      y = sy;
      settled = true;
      landed++;
    }

    // 「你在这」那一格的球,到点从下往上逐层点亮
    const lit = k === params.markBin - 1 ? outCubic(act(tMark + 0.1 + layer * 0.035, 0.22)) : 0;
    return (
      <circle
        key={i}
        cx={x.toFixed(1)}
        cy={y.toFixed(1)}
        r={BALL_R}
        className={`nv-gd-ball ${settled ? "" : "is-falling"}`}
        style={lit > 0 ? { fill: `color-mix(in srgb, var(--hud-acc) ${Math.round(lit * 100)}%, var(--nv-gd-ball))` } : undefined}
      />
    );
  });

  // 钉阵
  const pegs = [];
  for (let r = 0; r < R; r++) {
    for (let c = 0; c <= r; c++) {
      const show = outBack(act(0.12 + r * 0.04 + c * 0.012, 0.3));
      const hit = pegHit.get(`${r},${c}`) ?? 0;
      pegs.push(
        <circle
          key={`${r}-${c}`}
          cx={cx + (c - r / 2) * dx}
          cy={PEG_TOP + r * ry}
          r={PEG_R * show * (1 + 0.6 * hit)}
          className="nv-gd-peg"
          style={hit > 0 ? { fill: `color-mix(in srgb, var(--hud-acc) ${Math.round(hit * 100)}%, var(--nv-faint))` } : undefined}
        />,
      );
    }
  }

  // 分布曲线:沿每格最终堆高画
  const tops = counts.map((c, k) => ({ x: binX(k), y: axisY - 4 - Math.ceil(c / perLayer) * LAYER_H - 6 }));
  const curvePts = [{ x: 0, y: axisY - 2 }, ...tops, { x: W, y: axisY - 2 }];
  const curveP = outCubic(act(tCurve, 1.1));

  // 均值线
  const autoMean = vsum > 0 ? vals.reduce((a, v, k) => a + v * (k + 0.5), 0) / vsum : N / 2;
  const meanX = (params.meanAt > 0 ? params.meanAt - 0.5 : autoMean) * dx;
  const meanP = outCubic(act(tCurve + 0.35, 0.6));
  const meanTop = PEG_TOP + PEG_SPAN - 4;

  // 你在这
  const mk = params.markBin - 1;
  const hasMark = mk >= 0 && mk < N;
  const markIn = act(tMark, 0.5);
  const markY = hasMark ? tops[mk].y - 14 + 10 * (1 - outBack(markIn, 2.2)) : 0;

  const labels = list(params.labels);
  const enter = act(0, 0.5);
  const total = Number(params.total) || 0;
  const shown = Math.round(total * (n ? landed / n : 0));
  const countPulse = landed === n && n > 0 ? Math.exp(-Math.max(0, t - tDrop - (DROP_WINDOW + 1) / sp) * 4) : 0;

  return (
    <NvRoot params={params} className="nv-gd">
      <NvPlate className="nv-gd-plate" style={enterStyle(enter)}>
        <div className="nv-gd-head">
          <div>
            <NvKicker en={params.kickerEn} zh={params.kickerZh} />
            <div className="nv-gd-title">{rich(params.title)}</div>
          </div>
          {total > 0 && (
            <div className="nv-gd-count" style={{ opacity: outCubic(act(tDrop, 0.3)) }}>
              <span className="nv-mono">N =</span>
              <b className="nv-mono" style={{ transform: `scale(${(1 + 0.1 * countPulse).toFixed(3)})` }}>
                {shown.toLocaleString("en-US")}
              </b>
              <small>{params.totalUnit}</small>
            </div>
          )}
        </div>

        <svg className="nv-gd-board" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
          {/* 漏斗 */}
          <path
            d={`M${cx - 30} 0 L${cx - 7} ${HOPPER_Y - 2} M${cx + 30} 0 L${cx + 7} ${HOPPER_Y - 2}`}
            className="nv-gd-hopper"
            style={{ opacity: outCubic(act(0.05, 0.4)) }}
          />
          {pegs}
          {/* 格子隔板 + 底轴 */}
          <g style={{ opacity: outCubic(act(0.3, 0.5)) }}>
            {Array.from({ length: N - 1 }, (_, k) => (
              <line key={k} x1={(k + 1) * dx} x2={(k + 1) * dx} y1={axisY - BIN_H * outCubic(act(0.3 + k * 0.03, 0.5))} y2={axisY} className="nv-gd-wall" />
            ))}
            <line x1={0} x2={W} y1={axisY} y2={axisY} className="nv-gd-axis" />
          </g>
          {ballEls}

          {curveP > 0 && (
            <>
              <path d={smooth(curvePts)} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - curveP} className="nv-gd-curve-glow" />
              <path d={smooth(curvePts)} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - curveP} className="nv-gd-curve" />
            </>
          )}

          {meanP > 0 && (
            <g>
              <line x1={meanX} x2={meanX} y1={meanTop} y2={lerp(meanTop, axisY, meanP)} className="nv-gd-mean" />
              <g transform={`translate(${meanX.toFixed(1)} ${meanTop - 14})`} style={{ opacity: meanP }}>
                <rect x={-38} y={-13} width={76} height={24} rx={12} className="nv-gd-mean-pill" />
                <text y={4} textAnchor="middle" className="nv-gd-mean-text">
                  {params.meanLabel}
                </text>
              </g>
            </g>
          )}

          {hasMark && markIn > 0 && (
            <g transform={`translate(${binX(mk).toFixed(1)} ${markY.toFixed(1)})`} style={{ opacity: outCubic(markIn * 2) }}>
              <circle r={22 + 26 * outCubic(act(tMark + 0.15, 0.7))} className="nv-gd-ripple" style={{ opacity: 0.5 * (1 - outCubic(act(tMark + 0.15, 0.7))) }} />
              <path d="M-7 -14 L7 -14 L0 -5 Z" className="nv-gd-pin-tip" />
              <rect x={-48} y={-46} width={96} height={33} rx={10} className="nv-gd-pin" />
              <text y={-24} textAnchor="middle" className="nv-gd-pin-text">
                {params.markLabel}
              </text>
            </g>
          )}

          {labels.slice(0, N).map((s, k) => (
            <text key={k} x={binX(k)} y={axisY + 23} textAnchor="middle" className="nv-gd-label" style={{ opacity: outCubic(act(0.4 + k * 0.03, 0.4)) }}>
              {s}
            </text>
          ))}
        </svg>
      </NvPlate>
    </NvRoot>
  );
}

export const galtonDistDef: EffectDef<GaltonDistParams> = {
  id: "galton-dist",
  vTier: "half",

  addedAt: "2026-10-23",
  name: "GaltonDist",
  description: "弹珠台分布 · 小球从漏斗落下穿过钉阵,在格子里堆成分布直方图;随后画出分布曲线、落下均值线,再标出「你在这」那一格",
  tags: ["堆叠累积", "生长描画", "滚动计数"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    kickerEn: "DISTRIBUTION",
    kickerZh: "分布",
    title: "分布图:看*大多数*落在哪",
    values: "2|5|11|18|22|17|10|4|1",
    labels: "0|10|20|30|40|50|60|70|80",
    total: 1280,
    totalUnit: "个数据",
    meanAt: 0,
    meanLabel: "平均值",
    markBin: 7,
    markLabel: "标出这格",
    times: "0.5|3.6|4.6",
  },
  controls: nvControls([
    { key: "kickerEn", label: "眉题英文", type: "text" },
    { key: "kickerZh", label: "眉题中文", type: "text" },
    { key: "title", label: "标题(*词* 强调)", type: "text" },
    { key: "values", label: "每格数量(| 分隔,5–13 格)", type: "text" },
    { key: "labels", label: "格子下方刻度(| 分隔)", type: "text" },
    { key: "total", label: "右上角计数终值(0 = 不显示)", type: "range", min: 0, max: 1000000, step: 10 },
    { key: "totalUnit", label: "计数单位", type: "text" },
    { key: "meanAt", label: "均值在第几格(0 = 自动算)", type: "range", min: 0, max: 13, step: 0.1 },
    { key: "meanLabel", label: "均值标签", type: "text" },
    { key: "markBin", label: "「你在这」第几格(0 = 不标)", type: "range", min: 0, max: 13, step: 1 },
    { key: "markLabel", label: "标记文字", type: "text" },
    { key: "times", label: "卡点秒:落球 | 曲线 + 均值 | 标记", type: "text" },
  ]),
  Component: GaltonDist,
};

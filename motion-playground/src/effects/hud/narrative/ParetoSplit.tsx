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
  outBack,
  outCubic,
  px,
  rich,
  springAt,
  useNvTime,
  type NvBaseParams,
} from "./libraryKit";
import { fmtNum, parseRows } from "./libraryDataKit";

export interface ParetoSplitParams extends NvBaseParams {
  shareLabel: string;
  keyLabel: string;
  kickerEn: string;
  kickerZh: string;
  title: string;
  /** 一行一项:名称:数值(3–12 项,顺序随意,卡里会降序重排) */
  items: string;
  unit: string;
  /** 累计占比阈值(%) */
  threshold: number;
  /** 柱子长出 | 累计线画出 | 阈值线扫过 */
  times: string;
}

const CW = 450; // 收窄过:默认左列时卡右缘不过 x≈680
const CH = 250;
const TOP = 26;
const AX = 48; // 右侧百分比轴
const textW = (s: string, cn = 14, en = 7.8) => [...s].reduce((w, c) => w + (/[\u0000-ÿ]/.test(c) ? en : cn), 0);

function ParetoSplit({ params, playToken }: EffectProps<ParetoSplitParams>) {
  const { t, sp, act } = useNvTime(params, playToken);
  const uid = useId().replace(/:/g, "");
  const [tBars, tCurve, tCut] = cues(params.times, [0.4, 1.8, 3.2]);
  const raw = parseRows(params.items)
    .slice(0, 12)
    .map((r, i) => ({ name: r.name, v: Math.max(0, r.nums[0] || 0), src: i }));
  while (raw.length < 3) raw.push({ name: `类别 ${String.fromCharCode(65 + raw.length)}`, v: 1, src: raw.length });
  const N = raw.length;
  const sorted = [...raw].sort((a, b) => b.v - a.v || a.src - b.src);
  const rankOf = new Map(sorted.map((r, k) => [r.src, k]));
  const sum = sorted.reduce((a, r) => a + r.v, 0) || 1;
  const maxV = sorted[0].v || 1;
  const th = Math.max(1, Math.min(99, Number(params.threshold) || 80));
  const unit = params.unit ?? "";

  const cum: number[] = [];
  sorted.reduce((a, r, k) => ((cum[k] = ((a + r.v) / sum) * 100), a + r.v), 0);
  const cutK = Math.max(0, cum.findIndex((c) => c >= th - 1e-9));

  const slot = CW / N;
  const bw = Math.min(54, slot * 0.64);
  const nameW = Math.max(...sorted.map((r) => textW(r.name)));
  const tilt = nameW + 8 > slot;
  const BOT = tilt ? Math.min(78, 18 + nameW * 0.62) : 30;
  const H = TOP + CH + BOT;
  const base = TOP + CH;
  const yBar = (v: number) => base - (v / maxV) * CH * 0.82;
  const yPct = (p: number) => base - (p / 100) * CH;
  const sx = (k: number) => slot * (k + 0.5);

  // ① 柱子按原顺序冒出来 → ② 弹簧滑成降序
  const sortP = springAt((t - tBars) * sp - 0.75 - N * 0.04, 12, 6);
  // 累计线:从原点经过每根柱子右上角
  const nodes: [number, number][] = [[0, base], ...cum.map((c, k) => [slot * (k + 1), yPct(c)] as [number, number])];
  const curveP = inOutCubic(act(tCurve, 0.35 + N * 0.08));
  const seg = curveP * N;
  const sk = Math.min(N - 1, Math.floor(seg));
  const pts = nodes.slice(0, sk + 1);
  const tip: [number, number] = [lerp(nodes[sk][0], nodes[sk + 1][0], seg - sk), lerp(nodes[sk][1], nodes[sk + 1][1], seg - sk)];
  pts.push(tip);
  const d = pts.map(([x, y], k) => `${k ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const tipPct = sk < N ? lerp(sk ? cum[sk - 1] : 0, cum[sk], seg - sk) : 100;

  // ③ 阈值线从右轴向左扫到与曲线相交,再垂直落到底 —— 一刀切开
  const prevC = cutK ? cum[cutK - 1] : 0;
  const ix = lerp(slot * cutK, slot * (cutK + 1), (th - prevC) / Math.max(1e-6, cum[cutK] - prevC));
  const iy = yPct(th);
  const sweep = inOutCubic(act(tCut, 0.6));
  const drop = outCubic(act(tCut + 0.55 / sp, 0.35));
  const lit = outCubic(act(tCut + 0.8 / sp, 0.45));
  const chip = outBack(act(tCut + 0.9 / sp, 0.45), 2);
  const enter = act(0, 0.5);
  const axisIn = outCubic(act(0.15, 0.5));
  const W = CW + AX;
  const topShare = cum[cutK];
  const kShare = ((cutK + 1) / N) * 100;

  return (
    <NvRoot params={params} className="nv-pr">
      <NvPlate className="nv-pr-plate" style={enterStyle(enter)}>
        <NvKicker en={params.kickerEn} zh={params.kickerZh} />
        <div className="nv-pr-title">{rich(params.title)}</div>
        <svg className="nv-pr-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
          <defs>
            <linearGradient id={`${uid}z`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--hud-acc)" stopOpacity={0.16} />
              <stop offset="1" stopColor="var(--hud-acc)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          {/* 右侧百分比轴 */}
          {[0, 50, 100].map((p) => (
            <g key={p} style={{ opacity: axisIn }}>
              <line x1={0} x2={CW * axisIn} y1={yPct(p)} y2={yPct(p)} className={p ? "nv-pr-grid" : "nv-pr-base"} />
              <text x={CW + 10} y={yPct(p) + 4} className="nv-pr-tick">
                {p}%
              </text>
            </g>
          ))}
          {/* 被切出来的「关键少数」区域 */}
          {lit > 0 && <rect x={0} y={TOP} width={ix} height={CH} fill={`url(#${uid}z)`} style={{ opacity: lit }} />}

          {/* 柱子 */}
          {raw.map((r) => {
            const k = rankOf.get(r.src)!;
            const g = springAt((t - tBars) * sp - r.src * 0.06, 14, 6.5);
            if (g <= 0) return null;
            const x = lerp(sx(r.src), sx(k), sortP);
            const yt = lerp(base, yBar(r.v), g);
            const isTop = k <= cutK;
            const cls = lit > 0.5 ? (isTop ? "is-top" : "is-rest") : "";
            const lift = isTop ? -4 * lit : 0;
            const nm = outCubic(act(tBars + 0.2 + r.src * 0.06, 0.4));
            return (
              <g key={r.src} transform={`translate(0 ${lift.toFixed(1)})`}>
                <rect x={x - bw / 2} y={yt} width={bw} height={Math.max(0, base - yt)} rx={Math.min(4, bw / 5)} className={`nv-pr-bar ${cls}`} />
                {slot >= 34 && (
                  <text x={x} y={yt - 7} textAnchor="middle" className={`nv-pr-val ${cls}`} style={{ opacity: clamp01(g) }}>
                    {fmtNum(r.v * clamp01(g))}
                    {unit}
                  </text>
                )}
                {tilt ? (
                  <text x={x + 4} y={base + 16} textAnchor="end" transform={`rotate(-38 ${x + 4} ${base + 16})`} className={`nv-pr-name ${cls}`} style={{ opacity: nm }}>
                    {r.name}
                  </text>
                ) : (
                  <text x={x} y={base + 20} textAnchor="middle" className={`nv-pr-name ${cls}`} style={{ opacity: nm }}>
                    {r.name}
                  </text>
                )}
              </g>
            );
          })}

          {/* 累计曲线 + 节点 + 笔头读数 */}
          {curveP > 0 && (
            <g>
              <path d={d} className="nv-pr-curve" />
              {nodes.slice(1, sk + 1).map(([x, y], k) => (
                <circle key={k} cx={x} cy={y} r={3.4} className={`nv-pr-node ${lit > 0.5 && k <= cutK ? "is-top" : ""}`} />
              ))}
              {curveP < 1 && (
                <g>
                  <circle cx={tip[0]} cy={tip[1]} r={5} className="nv-pr-tip" />
                  <text x={tip[0] - 8} y={tip[1] - 10} textAnchor="end" className="nv-pr-tipv">
                    {fmtNum(tipPct)}%
                  </text>
                </g>
              )}
            </g>
          )}

          {/* 阈值线:从右轴扫进来,撞上曲线后垂直落下 */}
          {sweep > 0 && (
            <g>
              <line x1={CW} x2={lerp(CW, ix, sweep)} y1={iy} y2={iy} className="nv-pr-th" />
              <text x={CW + 10} y={iy + 4} className="nv-pr-thv">
                {fmtNum(th)}%
              </text>
              {drop > 0 && <line x1={ix} x2={ix} y1={iy} y2={lerp(iy, base, drop)} className="nv-pr-cut" />}
              {drop > 0 && <circle cx={ix} cy={iy} r={4 + 6 * (1 - drop)} className="nv-pr-hit" style={{ opacity: 0.4 + 0.6 * drop }} />}
            </g>
          )}
        </svg>
        <div className="nv-pr-foot" style={{ width: px(W), opacity: clamp01(chip * 1.4), transform: `translateY(${px(10 * (1 - clamp01(chip)))})` }}>
          <div>
            <small>{params.keyLabel}</small>
            <b className="nv-mono">
              前 {cutK + 1}
              <em>/{N}</em>
            </b>
            <span>占类别 {fmtNum(kShare)}%</span>
          </div>
          <i className="nv-pr-arrow" />
          <div>
            <small>{params.shareLabel}</small>
            <b className="nv-mono is-acc">{fmtNum(topShare * outCubic(act(tCut + 0.9 / sp, 0.7)), topShare % 1 ? 1 : 0)}%</b>
            <span>
              {fmtNum(sorted.slice(0, cutK + 1).reduce((a, r) => a + r.v, 0))}
              {unit} / {fmtNum(sum)}
              {unit}
            </span>
          </div>
        </div>
      </NvPlate>
    </NvRoot>
  );
}

export const paretoSplitDef: EffectDef<ParetoSplitParams> = {
  id: "pareto-split",
  vTier: "half",

  addedAt: "2026-10-23",
  name: "ParetoSplit",
  description:
    "帕累托 · 柱子按原顺序冒出、再弹簧滑成降序;累计占比曲线经过每根柱子右上角画过去(笔头带实时百分比);到卡点 80%(可改)阈值线从右轴扫进来、撞上曲线后垂直落下一刀切开,左边「关键少数」柱子点亮抬起、其余压暗,底部给出「前 K/N 项 → 贡献 X%」",
  tags: ["生长描画", "扫过点亮", "滚动计数"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    shareLabel: "贡献",
    keyLabel: "关键少数",
    kickerEn: "PARETO",
    kickerZh: "二八分布",
    title: "二八分布：*少数几项占大头*",
    items: "第三:60|最高的:480|第七:28|自动排序:300|第九:15|第四:45|最末:7|第五:35|第八:20|第十:10",
    unit: "",
    threshold: 80,
    times: "0.4|1.8|3.2",
  },
  controls: nvControls([
    { key: "kickerEn", label: "眉题英文", type: "text" },
    { key: "kickerZh", label: "眉题中文", type: "text" },
    { key: "title", label: "标题(*词* 强调)", type: "text" },
    { key: "items", label: "条目(一行一项:名称:数值,3–12 项,顺序随意)", type: "textarea", rows: 6 },
    { key: "unit", label: "单位", type: "text" },
    { key: "threshold", label: "累计阈值(%)", type: "range", min: 50, max: 95, step: 5, unit: "%" },
    { key: "times", label: "卡点秒:柱子长出 | 累计线画出 | 阈值线扫过", type: "text" },
    { key: "shareLabel", label: "右侧小字(贡献)", type: "text" },
    { key: "keyLabel", label: "左侧小字(关键少数)", type: "text" },
  ]),
  Component: ParetoSplit,
};

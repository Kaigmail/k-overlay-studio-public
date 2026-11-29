import type { EffectDef, EffectProps } from "../../types";
import {
  clamp01,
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
  px,
  rich,
  springAt,
  useNvTime,
  type NvBaseParams,
} from "./libraryKit";
import { hash, rollFigure } from "./libraryDataKit";

export interface HeatCalendarParams extends NvBaseParams {
  kickerEn: string;
  kickerZh: string;
  title: string;
  /** 周数(列数) */
  weeks: number;
  /** 整体走势:几个 0–10 的数,按周数拉伸(| 分隔) */
  trend: string;
  /** 换一个数就换一种格子分布 */
  seed: number;
  /** 列上方的时间刻度(| 分隔,均匀摆开) */
  colLabels: string;
  /** 右上角总数(空 = 不显示) */
  total: string;
  totalUnit: string;
  peakLabel: string;
  peakValue: string;
  /** 扫描点亮 | 最热那天弹出 */
  times: string;
}

const ROW_ZH = ["一", "", "三", "", "五", "", "日"];
const MAX_W = 470; // 格子区最宽
const SWEEP = 2.2; // 扫完所有列的秒数

function HeatCalendar({ params, playToken }: EffectProps<HeatCalendarParams>) {
  const { t, sp, act } = useNvTime(params, playToken);
  const [tSweep, tPeak] = cues(params.times, [0.4, 3.3]);
  const W = Math.max(6, Math.min(32, Math.round(params.weeks) || 20));
  const step = Math.min(32, MAX_W / W);
  const cell = step * 0.8;
  const prof = list(params.trend)
    .map(Number)
    .filter(Number.isFinite);
  const profile = prof.length ? prof : [5];
  const seed = Number(params.seed) || 0;

  // 每天的热度 0–1:走势 × 随机,周末淡一点,偶尔空一天
  const val = (w: number, d: number) => {
    const f = W <= 1 ? 0 : (w / (W - 1)) * (profile.length - 1);
    const i = Math.floor(f);
    const base = lerp(profile[i], profile[Math.min(profile.length - 1, i + 1)], f - i) / 10;
    const h = hash(w + seed * 31, d + 3);
    if (h < 0.1) return 0;
    return clamp01(base * (0.3 + 0.85 * hash(w * 7 + seed, d * 13 + 1)) * (d >= 5 ? 0.62 : 1));
  };
  const grid = Array.from({ length: W }, (_, w) => Array.from({ length: 7 }, (_, d) => val(w, d)));
  let pw = 0;
  let pd = 0;
  grid.forEach((col, w) =>
    col.forEach((v, d) => {
      if (v > grid[pw][pd]) {
        pw = w;
        pd = d;
      }
    }),
  );
  const levelOf = (v: number) => (v < 0.06 ? 0 : Math.min(4, 1 + Math.floor(v * 4.4)));

  // 扫描头:正弦缓入缓出地从左扫到右,每列在扫描头经过时点亮
  const invEase = (x: number) => Math.acos(1 - 2 * clamp01(x)) / Math.PI;
  const colAt = (w: number) => tSweep + (invEase((w + 0.5) / W) * SWEEP) / sp;
  const sweepU = clamp01(((t - tSweep) * sp) / SWEEP);
  const scanX = ((1 - Math.cos(Math.PI * sweepU)) / 2) * W * step;
  const scanOn = t >= tSweep ? 1 - outCubic(act(tSweep + SWEEP / sp, 0.3)) : 0;

  const peakP = act(tPeak, 0.45);
  const peakS = springAt((t - tPeak) * sp, 14, 7);
  const dim = lerp(1, 0.32, outCubic(peakP));

  const LX = 26; // 左边星期字
  const TY = 26; // 上边月份字
  const gw = W * step;
  const gh = 7 * step;
  const px0 = LX + pw * step + cell / 2;
  const py0 = TY + pd * step + cell / 2;

  // 气泡默认在上方;最热那天在头两行时放下方
  const below = pd < 3;
  const bubbleW = 132;
  const bx = Math.max(LX + bubbleW / 2 - 6, Math.min(LX + gw - bubbleW / 2 + 6, px0));
  const by = below ? py0 + cell * 1.4 + 10 : py0 - cell * 1.4 - 10;
  const bubIn = outBack(act(tPeak + 0.12, 0.4), 2);

  const cells = [];
  for (let w = 0; w < W; w++) {
    for (let d = 0; d < 7; d++) {
      const v = grid[w][d];
      const lv = levelOf(v);
      const at = colAt(w) + (d * 0.025) / sp;
      const lit = act(at, 0.4);
      const pop = springAt((t - at) * sp, 20, 9);
      const flash = t >= at ? Math.exp(-(t - at) * sp * 6) : 0;
      const isPeak = w === pw && d === pd;
      const s = (lit > 0 ? 0.55 + 0.45 * pop : 0.55) * (isPeak && peakP > 0 ? 1 + 1.25 * peakS : 1);
      const cx = LX + w * step + cell / 2;
      const cy = TY + d * step + cell / 2;
      cells.push(
        <rect
          key={`${w}-${d}`}
          x={cx - cell / 2}
          y={cy - cell / 2}
          width={cell}
          height={cell}
          rx={cell * 0.24}
          className={`nv-hc-cell nv-hc-l${lit > 0 ? lv : 0}`}
          transform={isPeak ? undefined : `translate(${cx} ${cy}) scale(${s.toFixed(3)}) translate(${-cx} ${-cy})`}
          style={{
            opacity: (0.35 + 0.65 * outCubic(act(0.15 + w * 0.012, 0.3))) * (isPeak ? 1 : dim),
            filter: flash > 0.05 && lv > 0 ? `brightness(${(1 + 0.8 * flash).toFixed(2)})` : undefined,
          }}
        />,
      );
    }
  }
  // 最热那格画在最上层
  function gwOf(k: number) {
    return k <= 1 ? 0 : gw / k;
  }
  const pk = (
    <g transform={`translate(${px0} ${py0}) scale(${(peakP > 0 ? 1 + 1.25 * peakS : act(colAt(pw) + (pd * 0.025) / sp, 0.4) > 0 ? 0.55 + 0.45 * springAt((t - colAt(pw) - (pd * 0.025) / sp) * sp, 20, 9) : 0.55).toFixed(3)})`}>
      {peakP > 0 && <rect x={-cell / 2 - 3} y={-cell / 2 - 3} width={cell + 6} height={cell + 6} rx={cell * 0.3} className="nv-hc-peak-ring" style={{ opacity: outCubic(peakP) }} />}
      <rect x={-cell / 2} y={-cell / 2} width={cell} height={cell} rx={cell * 0.24} className={`nv-hc-cell nv-hc-l${t >= colAt(pw) ? 4 : 0}`} />
    </g>
  );

  // 列太窄时刻度隔一个显示一个,避免挤在一起
  const allLabels = list(params.colLabels);
  const lStride = Math.max(1, Math.ceil(46 / (gwOf(allLabels.length) || 46)));
  const labels = allLabels.map((s, i) => (i % lStride ? "" : s));
  const enter = act(0, 0.5);

  return (
    <NvRoot params={params} className="nv-hc">
      <NvPlate className="nv-hc-plate" style={{ ...enterStyle(enter), width: px(Math.max(540, LX + gw + 60)) }}>
        <div className="nv-hc-head">
          <div>
            <NvKicker en={params.kickerEn} zh={params.kickerZh} />
            <div className="nv-hc-title">{rich(params.title)}</div>
          </div>
          {params.total && (
            <div className="nv-hc-total" style={{ opacity: outCubic(act(tSweep, 0.3)) }}>
              <b className="nv-mono">{rollFigure(params.total, (1 - Math.cos(Math.PI * sweepU)) / 2)}</b>
              <small>{params.totalUnit}</small>
            </div>
          )}
        </div>
        <div className="nv-hc-board">
        <svg className="nv-hc-svg" width={LX + gw} height={TY + gh + 34} viewBox={`0 0 ${LX + gw} ${TY + gh + 34}`} aria-hidden>
          {labels.map((s, i) => {
            const x = LX + (labels.length <= 1 ? 0 : (i / labels.length) * gw);
            return (
              <text key={i} x={x} y={14} className="nv-hc-axis" style={{ opacity: outCubic(act(0.2 + i * 0.06, 0.4)) }}>
                {s}
              </text>
            );
          })}
          {ROW_ZH.map((s, d) =>
            s ? (
              <text key={d} x={0} y={TY + d * step + cell / 2 + 5} className="nv-hc-axis" style={{ opacity: outCubic(act(0.2, 0.4)) }}>
                {s}
              </text>
            ) : null,
          )}
          {cells}
          {scanOn > 0.01 && (
            <g style={{ opacity: scanOn }}>
              <rect x={LX + scanX - 18} y={TY - 6} width={18} height={gh + 6} className="nv-hc-scan-glow" />
              <line x1={LX + scanX} x2={LX + scanX} y1={TY - 8} y2={TY + gh + 2} className="nv-hc-scan" />
            </g>
          )}
          {pk}
          {/* 图例 */}
          <g transform={`translate(${LX + gw} ${TY + gh + 22})`} style={{ opacity: outCubic(act(0.4, 0.4)) }}>
            <text x={-5 * 15 - 8} y={4} textAnchor="end" className="nv-hc-axis">
              少
            </text>
            {[0, 1, 2, 3, 4].map((l) => (
              <rect key={l} x={-5 * 15 + l * 15} y={-7} width={11} height={11} rx={3} className={`nv-hc-cell nv-hc-l${l}`} />
            ))}
            <text x={4} y={4} className="nv-hc-axis">
              多
            </text>
          </g>
        </svg>
        {/* 最热那天的气泡 */}
        {bubIn > 0 && (
          <div
            className={`nv-hc-bubble ${below ? "is-below" : ""}`}
            style={{
              left: px(bx - bubbleW / 2),
              top: px(by),
              width: px(bubbleW),
              opacity: clamp01(bubIn),
              transform: `translateY(${below ? "0" : "-100%"}) scale(${Math.max(0, bubIn).toFixed(3)})`,
            }}
          >
            <span>{params.peakLabel}</span>
            <b className="nv-mono">{params.peakValue}</b>
          </div>
        )}
        </div>
      </NvPlate>
    </NvRoot>
  );
}

export const heatCalendarDef: EffectDef<HeatCalendarParams> = {
  id: "heat-calendar",
  vTier: "half",

  addedAt: "2026-10-23",
  name: "HeatCalendar",
  description: "热力日历 · 贡献格日历,一道扫描光从左到右缓入缓出扫过,每列格子被扫到时闪亮弹起再落定到各自的热度色,总数跟着滚;最后最热那天放大弹出、其余压暗,冒出气泡写它的数",
  tags: ["扫过点亮", "逐条落位", "推近定格"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    kickerEn: "ACTIVITY",
    kickerZh: "活跃度",
    title: "热力日历:看哪段*最密*",
    weeks: 20,
    trend: "2|3|3|5|4|6|7|9",
    seed: 3,
    colLabels: "1月|2月|3月|4月|5月",
    total: "1,284",
    totalUnit: "次",
    peakLabel: "最热那天弹出",
    peakValue: "36 次",
    times: "0.4|3.3",
  },
  controls: nvControls([
    { key: "kickerEn", label: "眉题英文", type: "text" },
    { key: "kickerZh", label: "眉题中文", type: "text" },
    { key: "title", label: "标题(*词* 强调)", type: "text" },
    { key: "weeks", label: "周数(列数)", type: "range", min: 6, max: 32, step: 1 },
    { key: "trend", label: "整体走势(0–10 的数,| 分隔,按周拉伸)", type: "text" },
    { key: "seed", label: "格子分布(换个数换一种)", type: "range", min: 0, max: 50, step: 1 },
    { key: "colLabels", label: "上方时间刻度(| 分隔)", type: "text" },
    { key: "total", label: "右上角总数(空 = 不显示)", type: "text" },
    { key: "totalUnit", label: "总数单位", type: "text" },
    { key: "peakLabel", label: "最热那天的说明", type: "text" },
    { key: "peakValue", label: "最热那天的数", type: "text" },
    { key: "times", label: "卡点秒:开始扫 | 最热那天弹出", type: "text" },
  ]),
  Component: HeatCalendar,
};

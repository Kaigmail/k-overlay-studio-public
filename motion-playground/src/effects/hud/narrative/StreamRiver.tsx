import { useId } from "react";
import type { EffectDef, EffectProps } from "../../types";
import {
  clamp01,
  cues,
  enterStyle,
  inOutCubic,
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
  useNvTime,
  type NvBaseParams,
} from "./libraryKit";
import { fmtNum, parseRows, toneColor } from "./libraryDataKit";

export interface StreamRiverParams extends NvBaseParams {
  shareLabel: string;
  mainLabel: string;
  kickerEn: string;
  kickerZh: string;
  title: string;
  /** 时间点标签(| 分隔,3–12 个) */
  steps: string;
  /** 一行一层:名称:各时间点数值(2–6 层) */
  layers: string;
  unit: string;
  /** 鼓成主流的那层(空 = 占比涨得最多的) */
  focus: string;
  /** 河水涌入 | 主流鼓起 */
  times: string;
}

const W = 336; // 河道宽(收窄:默认左列时卡右缘不过 x≈680)
const H = 250; // 河道高
const S = 96; // 每层边界的采样数
const FLOW = 1.7; // 河水从左流到右的时长(秒,按速度缩放)
const SURGE = 0.42; // 主流鼓起时浪头最高多鼓出的比例

const textW = (s: string) => [...s].reduce((w, c) => w + (/[\u0000-ÿ]/.test(c) ? 9 : 16), 0);
/** 两个时间点之间用平切线的三次曲线过渡:所有层同一套权重,边界永不交叉 */
const smooth = (s: number) => s * s * (3 - 2 * s);

function StreamRiver({ params, playToken }: EffectProps<StreamRiverParams>) {
  const { t, sp, act } = useNvTime(params, playToken);
  const uid = useId().replace(/:/g, "");
  const [tIn, tFocus] = cues(params.times, [0.4, 2.9]);

  let steps = list(params.steps).slice(0, 12);
  const rowsIn = parseRows(params.layers).slice(0, 6);
  const P = Math.max(3, Math.min(12, steps.length || Math.max(3, ...rowsIn.map((r) => r.nums.length))));
  while (steps.length < P) steps.push(String(steps.length + 1));
  steps = steps.slice(0, P);
  const layers = rowsIn.map((r) => ({ name: r.name, v: Array.from({ length: P }, (_, i) => Math.max(0, r.nums[i] || 0)) }));
  while (layers.length < 2) layers.push({ name: `类别 ${String.fromCharCode(65 + layers.length)}`, v: Array(P).fill(1) });
  const L = layers.length;

  const colTot = Array.from({ length: P }, (_, i) => layers.reduce((a, l) => a + l.v[i], 0) || 1);
  const share = (li: number, i: number) => layers[li].v[i] / colTot[i];

  // 主流:点名的那层,否则占比从头到尾涨得最多的
  let fi = layers.findIndex((l) => params.focus?.trim() && l.name === params.focus.trim());
  if (fi < 0) {
    let best = -Infinity;
    layers.forEach((_, li) => {
      const d = share(li, P - 1) - share(li, 0);
      if (d > best) {
        best = d;
        fi = li;
      }
    });
  }

  // 比例尺按「浪头最高时」的总量算,鼓起来也不出河道
  const k = (H * 0.88) / Math.max(...colTot.map((c, i) => c + layers[fi].v[i] * SURGE));

  // 浪头:主流卡点后,一道鼓包从左到右沿主流推过去,推完留一点余量慢慢回落
  const dtF = (t - tFocus) * sp;
  const waveC = lerp(-0.25, 1.25, inOutCubic(dtF / 1.3));
  const waveA = dtF <= 0 ? 0 : SURGE * Math.min(1, dtF / 0.25) * (dtF < 1.3 ? 1 : Math.exp(-(dtF - 1.3) * 3));
  const swell = (xn: number) => 1 + waveA * Math.exp(-((xn - waveC) ** 2) / 0.045);

  // 采样:每个 x 上各层的厚度,中心对齐叠起来(河流形)
  const xs = Array.from({ length: S + 1 }, (_, j) => (j / S) * W);
  const bounds = layers.map(() => ({ top: [] as number[], bot: [] as number[] }));
  xs.forEach((x, j) => {
    const u = (x / W) * (P - 1);
    const i0 = Math.min(P - 2, Math.floor(u));
    const w = smooth(u - i0);
    const th = layers.map((l, li) => lerp(l.v[i0], l.v[i0 + 1], w) * k * (li === fi ? swell(x / W) : 1));
    // 河道中线缓缓起伏、波纹往右走:各层整体一起摆,厚度(数据)不变
    const wig = 7 * Math.sin((x / W) * Math.PI * 2.2 - t * 1.3) * Math.min(1, x / 60);
    let y = H / 2 + wig - th.reduce((a, b) => a + b, 0) / 2;
    th.forEach((h, li) => {
      bounds[li].top[j] = y;
      y += h;
      bounds[li].bot[j] = y;
    });
  });
  const f = (v: number) => v.toFixed(1);
  const layerPath = (li: number) => {
    const b = bounds[li];
    let d = `M${f(xs[0])} ${f(b.top[0])}`;
    for (let j = 1; j <= S; j++) d += `L${f(xs[j])} ${f(b.top[j])}`;
    for (let j = S; j >= 0; j--) d += `L${f(xs[j])} ${f(b.bot[j])}`;
    return d + "Z";
  };

  // 河水的前沿:从左往右涌,前沿是一道会晃的水线
  const flowP = inOutCubic(act(tIn, FLOW));
  const front = lerp(-14, W + 18, flowP);
  let edge = `M-20 -30L${f(front)} -30`;
  for (let y = -30; y <= H + 30; y += 10) edge += `L${f(front + 7 * Math.sin(y * 0.05 + t * 5.2))} ${y}`;
  edge += `L-20 ${H + 30}Z`;
  const frontGlow = flowP > 0 && flowP < 1 ? Math.min(1, flowP * 6, (1 - flowP) * 6) : 0;

  const focusP = outCubic(act(tFocus, 0.5));
  const settle = outCubic(act(tFocus + 1.0, 0.5));

  // 右端标签:各层出口处的中线,挤了往下推再整体收回
  const lastMid = layers.map((_, li) => (bounds[li].top[S] + bounds[li].bot[S]) / 2);
  const order = layers.map((_, li) => li).sort((a, b) => lastMid[a] - lastMid[b]);
  const ly = new Array<number>(L);
  const GAPL = 22;
  order.forEach((li, r) => (ly[li] = r === 0 ? lastMid[li] : Math.max(lastMid[li], ly[order[r - 1]] + GAPL)));
  const over = ly[order[L - 1]] - (H - 6);
  if (over > 0) order.forEach((li) => (ly[li] -= over));
  for (let r = 0; r < L; r++) ly[order[r]] = Math.max(ly[order[r]], 8 + r * GAPL);

  const unit = params.unit;
  const labW = Math.max(...layers.map((l) => textW(l.name) + 10 + textW(fmtNum(l.v[P - 1]) + unit) * 0.85)) + 54;
  const SW = W + 22 + labW;
  const enter = act(0, 0.5);
  const s0 = Math.round(share(fi, 0) * 100);
  const s1 = Math.round(share(fi, P - 1) * 100);

  return (
    <NvRoot params={params} className="nv-sv">
      <NvPlate className="nv-sv-plate" style={enterStyle(enter)}>
        <NvKicker en={params.kickerEn} zh={params.kickerZh} />
        <div className="nv-sv-title">{rich(params.title)}</div>
        <svg className="nv-sv-svg" width={SW} height={H + 30} viewBox={`0 0 ${SW} ${H + 30}`} aria-hidden>
          <defs>
            <clipPath id={`${uid}w`}>
              <path d={edge} />
            </clipPath>
            {/* 水面反光:一道道斜光带慢慢往右漂 */}
            <linearGradient id={`${uid}s`} gradientUnits="userSpaceOnUse" x1={t * 38} y1={0} x2={t * 38 + 110} y2={46} spreadMethod="repeat">
              <stop offset="0" stopColor="#fff" stopOpacity={0} />
              <stop offset="0.5" stopColor="#fff" stopOpacity={0.16} />
              <stop offset="1" stopColor="#fff" stopOpacity={0} />
            </linearGradient>
          </defs>

          {/* 时间刻度:竖虚线 + 底部标签,水流过了才亮 */}
          {steps.map((s, i) => {
            const x = (i / (P - 1)) * W;
            const on = outCubic(clamp01((front - x + 10) / 40));
            const anchor = i === 0 ? "start" : i === P - 1 ? "end" : "middle";
            return (
              <g key={i} style={{ opacity: 0.25 + 0.75 * on }}>
                <line x1={x} x2={x} y1={0} y2={H} className="nv-sv-grid" />
                <text x={x} y={H + 22} textAnchor={anchor} className="nv-sv-step">
                  {s}
                </text>
              </g>
            );
          })}

          <g clipPath={`url(#${uid}w)`}>
            {layers.map((_, li) => {
              const isF = li === fi;
              const d = layerPath(li);
              return (
                <g key={li} style={{ opacity: isF ? 1 : lerp(1, 0.4, focusP) }}>
                  <path d={d} className="nv-sv-layer" style={{ fill: toneColor(li, L) }} />
                  {isF && focusP > 0 && <path d={d} className="nv-sv-main" style={{ opacity: focusP }} />}
                  <path d={d} style={{ fill: `url(#${uid}s)` }} />
                </g>
              );
            })}
            {/* 主流的描边:浪头推过时最亮 */}
            {focusP > 0 && (
              <path
                d={layerPath(fi)}
                className="nv-sv-main-edge"
                style={{ opacity: focusP * (0.55 + 0.45 * Math.min(1, waveA / SURGE)) }}
              />
            )}
          </g>
          {frontGlow > 0 && (
            <line x1={front} x2={front} y1={H * 0.08} y2={H * 0.92} className="nv-sv-front" style={{ opacity: frontGlow }} />
          )}

          {/* 出口标签 */}
          {layers.map((l, li) => {
            const p = outCubic(act(tIn + FLOW * 0.82 / sp + li * 0.06, 0.45));
            if (p <= 0) return null;
            const isF = li === fi;
            const dim = isF ? 1 : lerp(1, 0.55, focusP);
            const y = ly[li];
            return (
              <g key={li} style={{ opacity: p * dim }} transform={`translate(${f(W + 22 - 10 * (1 - p))} 0)`}>
                <line x1={-18} x2={-4} y1={lastMid[li]} y2={y} className="nv-sv-tick" />
                <text x={0} y={y + 5} className={`nv-sv-name ${isF && focusP > 0.5 ? "is-on" : ""}`}>
                  {l.name}
                  <tspan dx={8} className="nv-sv-val">
                    {fmtNum(l.v[P - 1])}
                    {unit}
                  </tspan>
                </text>
              </g>
            );
          })}
        </svg>
        <div className="nv-sv-foot" style={{ width: px(SW), opacity: settle, transform: `translateY(${px(8 * (1 - settle))})` }}>
          <small>{params.mainLabel}</small>
          <span className="nv-sv-foot-name">{layers[fi].name}</span>
          <small>{params.shareLabel}</small>
          <b className="nv-sv-foot-from">{s0}%</b>
          <i className="nv-sv-arrow" />
          <b className="nv-sv-foot-to" style={{ transform: `scale(${Math.max(0, outBack(act(tFocus + 1.1, 0.45), 2.4)).toFixed(3)})` }}>
            {s1}%
          </b>
        </div>
      </NvPlate>
    </NvRoot>
  );
}

export const streamRiverDef: EffectDef<StreamRiverParams> = {
  id: "stream-river",
  vTier: "half",

  addedAt: "2026-10-23",
  name: "StreamRiver",
  description:
    "河流图 · 各层按真实数值叠成一条河(中心对齐),河水带着一道会晃的水线从左往右涌进来,水面反光斜带一直慢慢漂;到卡点,一道浪头沿主流(占比涨得最多或指定的那层)从左推到右、把别的层挤开,主流染成强调色描边发亮,其余压暗;底部写出主流占比从头到尾的变化",
  tags: ["生长描画", "粒子流场", "光效发光"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    shareLabel: "占比",
    mainLabel: "主流",
    kickerEn: "TREND MIX",
    kickerZh: "构成变化",
    title: "河流图：*谁变宽谁变窄*",
    steps: "1月|2月|3月|4月|5月|6月|7月|8月",
    layers: "慢慢变窄:30:34:31:27:29:25:22:21|越来越宽:6:9:15:18:26:33:44:55|基本持平:20:24:22:19:20:17:15:16|小幅波动:14:12:16:15:13:14:11:12",
    unit: "",
    focus: "",
    times: "0.4|2.9",
  },
  controls: nvControls([
    { key: "kickerEn", label: "眉题英文", type: "text" },
    { key: "kickerZh", label: "眉题中文", type: "text" },
    { key: "title", label: "标题(*词* 强调)", type: "text" },
    { key: "steps", label: "时间点(| 分隔,3–12 个)", type: "text" },
    { key: "layers", label: "各层(名称:各时间点数值,| 分隔,2–6 层)", type: "text" },
    { key: "unit", label: "单位", type: "text" },
    { key: "focus", label: "主流层名(空 = 占比涨得最多的)", type: "text" },
    { key: "times", label: "卡点秒:河水涌入 | 主流鼓起", type: "text" },
    { key: "shareLabel", label: "占比的小字", type: "text" },
    { key: "mainLabel", label: "主流那层的小字", type: "text" },
  ]),
  Component: StreamRiver,
};

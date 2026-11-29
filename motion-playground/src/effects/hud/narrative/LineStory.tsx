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
import { secList } from "../libraryKinetic";

export interface LineStoryParams extends NvBaseParams {
  kickerEn: string;
  kickerZh: string;
  title: string;
  /** 一行一个点:标签:数值(2–24 个) */
  points: string;
  /** 拐点事件:第几个点:事件文字(| 分隔,最多 6 个) */
  events: string;
  unit: string;
  /** 开始画线 | 拉远看全貌 */
  times: string;
  /** 每个事件被念到的秒(镜头在这一刻停到那个点) */
  eventTimes: string;
}

const VW = 600;
const VH = 270;
const PADL = 22;
const PADR = 30;
const TOPY = 30;
const BOTY = 34;
const HX = 0.6; // 追踪时笔头停在画面 60% 处,前方留出空间
const textW = (s: string, cn = 15, en = 8.4) => [...s].reduce((w, c) => w + (/[\u0000-ÿ]/.test(c) ? en : cn), 0);

function LineStory({ params, playToken }: EffectProps<LineStoryParams>) {
  const { t, sp, act } = useNvTime(params, playToken);
  const uid = useId().replace(/:/g, "");
  const [tStart, tWide] = cues(params.times, [0.4, 5.8]);
  const pts = parseRows(params.points)
    .slice(0, 24)
    .filter((r) => Number.isFinite(r.nums[0]))
    .map((r) => ({ name: r.name, v: r.nums[0] }));
  while (pts.length < 2) pts.push({ name: `${pts.length + 1}`, v: pts.length });
  const N = pts.length;
  const dec = Math.min(3, Math.max(0, ...parseRows(params.points).map((r) => (r.raw[0]?.includes(".") ? r.raw[0].split(".")[1].length : 0))));
  const unit = params.unit ?? "";
  const evTimes = secList(params.eventTimes);
  const events = parseRows(params.events)
    .map((r) => ({ i: Number(r.name) - 1, text: r.raw.join(":") }))
    .filter((e) => Number.isInteger(e.i) && e.i >= 0 && e.i < N)
    .slice(0, 6)
    .sort((a, b) => a.i - b.i)
    .map((e, k) => ({ ...e, text: e.text || `事件 ${k + 1}`, at: Number.isFinite(evTimes[k]) ? evTimes[k] : tStart + 1.2 + k * 1.4 }));

  // ── 笔头位置(第几个点,可带小数):起点 → 每个事件 → 终点,到事件那一刻刚好停住 ──
  const HOLD = 0.45 / sp;
  const anchors: { t: number; i: number; hold: number }[] = [{ t: tStart, i: 0, hold: 0 }];
  events.forEach((e) => anchors.push({ t: Math.max(e.at, anchors[anchors.length - 1].t + 0.3), i: e.i, hold: HOLD }));
  const lastA = anchors[anchors.length - 1];
  if (lastA.i < N - 1) {
    const dep = lastA.t + lastA.hold;
    anchors.push({ t: Math.min(Math.max(dep + 0.3, tWide), dep + Math.max(0.6, (N - 1 - lastA.i) * 0.3) / sp), i: N - 1, hold: 0 });
  }
  let head = 0;
  for (let k = 1; k < anchors.length; k++) {
    const a = anchors[k - 1];
    const b = anchors[k];
    const dep = Math.min(a.t + a.hold, b.t - 0.25);
    if (t >= dep) head = lerp(a.i, b.i, inOutCubic((t - dep) / Math.max(0.05, b.t - dep)));
  }
  if (t < tStart) head = 0;
  const drawn = t >= tStart;

  // ── 镜头:近景沿线追,最后拉远看全貌 ──
  const wide = inOutCubic(act(tWide, 1.1));
  const inner = VW - PADL - PADR;
  const wu = inner / (N - 1);
  const zu = Math.max(wu, inner / Math.min(N - 1, 3.2));
  let off = Math.min(PADL, VW * HX - head * zu);
  off = Math.max(off, VW - PADR - (N - 1) * zu);
  const sx = (i: number) => lerp(off + i * zu, PADL + i * wu, wide);

  const vs = pts.map((p) => p.v);
  let vMax = Math.max(...vs);
  let vMin = Math.min(...vs);
  const vpad = Math.max((vMax - vMin) * 0.12, Math.abs(vMax) * 0.01, 0.5);
  vMax += vpad;
  vMin -= vpad;
  const yw = (v: number) => TOPY + ((vMax - v) / (vMax - vMin)) * (VH - TOPY - BOTY);
  const valAt = (h: number) => {
    const i = Math.min(N - 2, Math.floor(h));
    return lerp(pts[i].v, pts[i + 1].v, h - i);
  };
  // 近景纵向放大 1.3 倍,中心跟着笔头附近的平均高度(高斯加权,镜头不抖)
  let wsum = 0;
  let ysum = 0;
  pts.forEach((p, i) => {
    const w = Math.exp(-((i - head) ** 2) / 2.2);
    wsum += w;
    ysum += w * yw(p.v);
  });
  const ky = lerp(1.3, 1, wide);
  const mid = (TOPY + VH - BOTY) / 2;
  const cY = Math.max(TOPY + (mid - TOPY) / 1.3, Math.min(VH - BOTY - (VH - BOTY - mid) / 1.3, ysum / wsum));
  const camY = lerp(cY, mid, wide);
  const sy = (v: number) => mid + (yw(v) - camY) * ky;

  // 折线(直线段,数据诚实)
  const hi = Math.floor(head);
  const linePts: [number, number][] = [];
  for (let i = 0; i <= hi; i++) linePts.push([sx(i), sy(pts[i].v)]);
  if (head > hi) linePts.push([lerp(sx(hi), sx(hi + 1), head - hi), sy(valAt(head))]);
  const d = linePts.map(([x, y], k) => `${k ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const [hx, hy] = linePts[linePts.length - 1];
  const area = `${d}L${hx.toFixed(1)} ${VH - BOTY + 8}L${linePts[0][0].toFixed(1)} ${VH - BOTY + 8}Z`;

  const unitPx = Math.abs(sx(1) - sx(0));
  const labEvery = Math.max(1, Math.ceil((Math.max(...pts.map((p) => textW(p.name, 13, 7.6))) + 14) / unitPx));
  const enter = act(0, 0.5);
  const lineIn = outCubic(act(tStart, 0.3));

  // 每个事件:到点弹出注释卡,笔头离开后收成编号圆钉
  const evState = events.map((e) => {
    const pop = springAt((t - e.at) * sp, 15, 7);
    const left = clamp01((head - e.i - 0.35) / 0.4);
    const card = pop > 0 ? clamp01(Math.min(pop, 1 - Math.max(left, wide * 1.6))) : 0;
    return { pop, card, pin: pop > 0 ? clamp01(1 - card * 1.4) : 0 };
  });
  const anyCard = Math.max(0, ...evState.map((s) => s.card));
  // 笔头停在某个事件点上、且该点已收成圆钉时,让位给圆钉
  const onPin = Math.max(0, ...events.map((e, k) => (Math.abs(e.i - head) < 0.02 ? evState[k].pin : 0)));

  return (
    <NvRoot params={params} className="nv-ls">
      <NvPlate className="nv-ls-plate" style={enterStyle(enter)}>
        <NvKicker en={params.kickerEn} zh={params.kickerZh} />
        <div className="nv-ls-title">{rich(params.title)}</div>
        <svg className="nv-ls-svg" width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} aria-hidden>
          <defs>
            <clipPath id={`${uid}c`}>
              <rect x={0} y={-60} width={VW} height={VH + 120} />
            </clipPath>
            <linearGradient id={`${uid}a`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--hud-acc)" stopOpacity={0.26} />
              <stop offset="1" stopColor="var(--hud-acc)" stopOpacity={0} />
            </linearGradient>
            <linearGradient id={`${uid}f`} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity={0} />
              <stop offset={0.06} stopColor="#fff" stopOpacity={1} />
              <stop offset={0.94} stopColor="#fff" stopOpacity={1} />
              <stop offset="1" stopColor="#fff" stopOpacity={0} />
            </linearGradient>
            <mask id={`${uid}m`}>
              <rect x={0} y={-60} width={VW} height={VH + 120} fill={`url(#${uid}f)`} style={{ opacity: 1 - wide }} />
              <rect x={0} y={-60} width={VW} height={VH + 120} fill="#fff" style={{ opacity: wide }} />
            </mask>
          </defs>

          {/* 固定网格:镜头在动,网格不动,像取景器 */}
          {[0, 1, 2, 3].map((k) => (
            <line key={k} x1={0} x2={VW * outCubic(act(0.15 + k * 0.05, 0.5))} y1={lerp(TOPY, VH - BOTY, k / 3)} y2={lerp(TOPY, VH - BOTY, k / 3)} className="nv-ls-grid" />
          ))}

          <g clipPath={`url(#${uid}c)`} mask={`url(#${uid}m)`}>
            {/* 横轴标签:跟着镜头走,挤了就隔几个显示一个 */}
            {pts.map((p, i) =>
              i % labEvery === 0 || (i === N - 1 && wide > 0.5 && (N - 1) % labEvery >= Math.ceil(labEvery * 0.6)) ? (
                <text key={i} x={sx(i)} y={VH - 8} textAnchor="middle" className="nv-ls-xl" style={{ opacity: drawn && i <= head + 0.05 ? 1 : 0.3 }}>
                  {p.name}
                </text>
              ) : null,
            )}
            {drawn && (
              <g style={{ opacity: lineIn }}>
                <path d={area} fill={`url(#${uid}a)`} />
                <path d={d} className="nv-ls-glow" />
                <path d={d} className="nv-ls-line" />
                {/* 经过的数据点 */}
                {pts.map((p, i) =>
                  i <= head && !events.some((e) => e.i === i) ? <circle key={i} cx={sx(i)} cy={sy(p.v)} r={3.2} className="nv-ls-pt" /> : null,
                )}
              </g>
            )}

            {/* 编号圆钉 */}
            {events.map((e, k) => {
              const s = evState[k];
              if (s.pop <= 0) return null;
              const x = sx(e.i);
              const y = sy(pts[e.i].v);
              const r = lerp(5, 11, s.pin);
              return (
                <g key={k}>
                  <circle cx={x} cy={y} r={r + 5 * (1 - s.pin) * Math.max(0, s.pop)} className="nv-ls-ring" style={{ opacity: 0.5 * (1 - s.pin) }} />
                  <circle cx={x} cy={y} r={r} className="nv-ls-pin" />
                  <text x={x} y={y + 4.5} textAnchor="middle" className="nv-ls-pinn" style={{ opacity: s.pin }}>
                    {k + 1}
                  </text>
                </g>
              );
            })}
          </g>

          {/* 笔头:发光点 + 竖向参考线 + 实时数值 */}
          {drawn && (
            <g style={{ opacity: lineIn }}>
              <line x1={hx} x2={hx} y1={hy + 8} y2={VH - BOTY + 6} className="nv-ls-guide" style={{ opacity: 1 - wide * 0.6 }} />
              <g style={{ opacity: 1 - onPin }}>
                <circle cx={hx} cy={hy} r={9} className="nv-ls-halo" />
                <circle cx={hx} cy={hy} r={5} className="nv-ls-head" />
              </g>
              {(() => {
                const label = `${fmtNum(valAt(Math.min(head, N - 1.0001)), dec)}${unit}`;
                const w = textW(label, 15, 8.6) + 18;
                const side = hy < TOPY + 34;
                const x = side ? hx - w / 2 - 16 : Math.max(w / 2 + 2, Math.min(VW - w / 2 - 2, hx));
                const y = side ? hy : hy - 30;
                return (
                  <g style={{ opacity: 1 - clamp01(anyCard * 2.5) }}>
                    <rect x={x - w / 2} y={y - 13} width={w} height={26} rx={13} className="nv-ls-tag" />
                    <text x={x} y={y + 5} textAnchor="middle" className="nv-ls-tagv">
                      {label}
                    </text>
                  </g>
                );
              })()}
            </g>
          )}

          {/* 事件注释卡:引线 + 编号 + 文字 + 当点数值 */}
          {events.map((e, k) => {
            const s = evState[k];
            if (s.card <= 0) return null;
            const x = sx(e.i);
            const y = sy(pts[e.i].v);
            const h = 52;
            const up = y >= 12 + 24 + h;
            const len = (up ? Math.min(54, y - 12 - h - 2) : 40) * outCubic(Math.min(1, s.pop));
            const ly = up ? y - 12 - len : y + 12 + len;
            const val = `${fmtNum(pts[e.i].v, dec)}${unit}`;
            const w = Math.max(textW(e.text, 17, 9.4), textW(val, 14, 8.4) + 26) + 50;
            const cx = Math.max(w / 2 + 4, Math.min(VW - w / 2 - 4, x));
            const cyTop = up ? ly - h : ly;
            const sc = Math.max(0, outBack(Math.min(1, s.pop * 1.15), 1.8));
            return (
              <g key={k} style={{ opacity: clamp01(s.card * 1.5) }}>
                <line x1={x} x2={x} y1={up ? y - 12 : y + 12} y2={ly} className="nv-ls-lead" />
                <g transform={`translate(${cx.toFixed(1)} ${ly.toFixed(1)}) scale(${sc.toFixed(3)}) translate(${(-cx).toFixed(1)} ${(-ly).toFixed(1)})`}>
                  <rect x={cx - w / 2} y={cyTop} width={w} height={h} rx={12} className="nv-ls-card" />
                  <circle cx={cx - w / 2 + 22} cy={cyTop + h / 2} r={11} className="nv-ls-pin" />
                  <text x={cx - w / 2 + 22} y={cyTop + h / 2 + 4.5} textAnchor="middle" className="nv-ls-pinn">
                    {k + 1}
                  </text>
                  <text x={cx - w / 2 + 42} y={cyTop + 22} className="nv-ls-ctext">
                    {e.text}
                  </text>
                  <text x={cx - w / 2 + 42} y={cyTop + 41} className="nv-ls-cval">
                    {pts[e.i].name} · {val}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>

        {/* 拉远后:事件图例 */}
        {events.length > 0 && (
          <div className="nv-ls-legend" style={{ width: px(VW) }}>
            {events.map((e, k) => {
              const p = outCubic(act(tWide + 0.5 + k * 0.12, 0.45));
              return (
                <span key={k} style={{ opacity: p, transform: `translateY(${px(10 * (1 - p))})` }}>
                  <i>{k + 1}</i>
                  {e.text}
                </span>
              );
            })}
          </div>
        )}
      </NvPlate>
    </NvRoot>
  );
}

export const lineStoryDef: EffectDef<LineStoryParams> = {
  id: "line-story",
  vTier: "half",

  addedAt: "2026-10-23",
  name: "LineStory",
  description:
    "事件折线 · 近景镜头跟着笔头沿折线追(笔头带实时数值),每到一个事件点在念到的那一刻刹停、引线弹出注释卡(编号 + 事件 + 当点数值);笔头离开后注释收成编号圆钉;最后镜头拉远看全貌,事件图例在下方排开。和增长曲线的区别:这张讲「线上发生了什么」",
  tags: ["生长描画", "推近定格", "逐条落位"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    kickerEn: "TIMELINE",
    kickerZh: "关键节点",
    title: "折线故事：*念到哪停哪*",
    points: "01:12|02:18|03:15|04:27|05:22|06:20|07:31|08:24|09:38|10:47",
    events: "4:念到停这里|8:旗子写原因|10:最后拉远",
    unit: "",
    times: "0.4|5.8",
    eventTimes: "1.7|3.2|4.6",
  },
  controls: nvControls([
    { key: "kickerEn", label: "眉题英文", type: "text" },
    { key: "kickerZh", label: "眉题中文", type: "text" },
    { key: "title", label: "标题(*词* 强调)", type: "text" },
    { key: "points", label: "数据点(一行一个:标签:数值,2–24 个)", type: "textarea", rows: 5 },
    { key: "events", label: "事件(第几个点:事件文字,| 分隔,最多 6 个)", type: "text" },
    { key: "unit", label: "单位", type: "text" },
    { key: "times", label: "卡点秒:开始画线 | 拉远看全貌", type: "text" },
    { key: "eventTimes", label: "每个事件念到的秒(| 分隔,镜头这一刻停到那个点)", type: "text" },
  ]),
  Component: LineStory,
};

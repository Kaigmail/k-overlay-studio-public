import { useId, useMemo } from "react";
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
  rich,
  springAt,
  useNvTime,
  wobbleAt,
  type NvBaseParams,
} from "./libraryKit";
import { fmtNum, hash, parseRows, toneColor } from "./libraryDataKit";

export interface BubblePackParams extends NvBaseParams {
  totalLabel: string;
  kickerEn: string;
  kickerZh: string;
  title: string;
  /** 一行一个:名称:数值(2–12 个,面积按数值) */
  items: string;
  unit: string;
  /** 泡泡冒出 | 最大泡泡撑开 */
  times: string;
}

const W = 520;
const H = 320;
const PAD = 5; // 泡泡之间的缝(布局单位)

const textW = (s: string) => [...s].reduce((w, c) => w + (/[\u0000-ÿ]/.test(c) ? 0.56 : 1), 0);

type Pt = { x: number; y: number };

/**
 * 确定性圆堆积:向心引力 + 两两推开,固定迭代次数 —— 同样的输入永远同样的结果。
 * 重的(半径大)挪得少,轻的挪得多;init 给了就从那里接着松弛。
 */
function relax(r: number[], init: Pt[], iters: number) {
  const pos = init.map((p) => ({ ...p }));
  const n = r.length;
  for (let it = 0; it < iters; it++) {
    const g = it < iters * 0.7 ? 0.03 : 0.012;
    for (const p of pos) {
      p.x -= p.x * g;
      p.y -= p.y * g * 2.1; // 竖向收得紧一点,整体偏横向,贴合卡片比例
    }
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        let dx = pos[j].x - pos[i].x;
        let dy = pos[j].y - pos[i].y;
        let d = Math.hypot(dx, dy);
        if (d < 1e-6) {
          const a = hash(i, j) * Math.PI * 2;
          dx = Math.cos(a);
          dy = Math.sin(a);
          d = 1;
        }
        const min = r[i] + r[j] + PAD;
        if (d >= min) continue;
        const push = min - d;
        const mi = r[i] * r[i];
        const mj = r[j] * r[j];
        const wi = mj / (mi + mj);
        pos[i].x -= (dx / d) * push * wi;
        pos[i].y -= (dy / d) * push * wi;
        pos[j].x += (dx / d) * push * (1 - wi);
        pos[j].y += (dy / d) * push * (1 - wi);
      }
  }
  return pos;
}

function layout(vals: number[]) {
  const n = vals.length;
  const vmax = Math.max(...vals) || 1;
  const rTrue = vals.map((v) => Math.max(6, Math.sqrt(v / vmax) * 100));
  const order = vals.map((_, i) => i).sort((a, b) => vals[b] - vals[a] || a - b);
  const big = order[0];
  // 开场:最大那个先缩成「看着不起眼」的大小,别的照真实大小挤在它周围
  const rSeed = rTrue.slice();
  rSeed[big] = n > 1 ? Math.min(rTrue[big], rTrue[order[1]] * 0.78) : rTrue[big] * 0.6;
  const mean = rTrue.reduce((a, b) => a + b, 0) / n;
  const init: Pt[] = new Array(n);
  order.forEach((idx, k) => {
    const a = k * 2.39996 + 0.6;
    const d = Math.sqrt(k) * mean * 1.3;
    init[idx] = { x: Math.cos(a) * d, y: Math.sin(a) * d };
  });
  const A = relax(rSeed, init, 420);
  // 撑开:从开场位置接着松弛,别的泡泡被最大那个顶出去
  const B = relax(rTrue, A, 420);
  // 按撑开后的外框缩放进卡片
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  B.forEach((p, i) => {
    x0 = Math.min(x0, p.x - rTrue[i]);
    x1 = Math.max(x1, p.x + rTrue[i]);
    y0 = Math.min(y0, p.y - rTrue[i]);
    y1 = Math.max(y1, p.y + rTrue[i]);
  });
  const s = Math.min((W - 16) / (x1 - x0), (H - 40) / (y1 - y0), 1.7); // 留出最大泡撑开过冲的余量
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const map = (p: Pt) => ({ x: W / 2 + (p.x - cx) * s, y: H / 2 + (p.y - cy) * s });
  return {
    big,
    rank: order.reduce((m, idx, k) => ((m[idx] = k), m), new Array<number>(n)),
    A: A.map(map),
    B: B.map(map),
    rA: rSeed.map((r) => r * s),
    rB: rTrue.map((r) => r * s),
  };
}

function BubblePack({ params, playToken }: EffectProps<BubblePackParams>) {
  const { t, sp, act } = useNvTime(params, playToken);
  const uid = useId().replace(/:/g, "");
  const [tPop, tPush] = cues(params.times, [0.4, 2.2]);
  const rows = parseRows(params.items)
    .slice(0, 12)
    .map((r) => ({ name: r.name, v: Math.max(0, r.nums[0] || 0) }));
  while (rows.length < 2) rows.push({ name: `类别 ${String.fromCharCode(65 + rows.length)}`, v: 1 });
  const n = rows.length;
  const vals = rows.map((r) => r.v || 0.0001);
  const key = vals.join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const L = useMemo(() => layout(vals), [key]);
  const total = vals.reduce((a, b) => a + b, 0);
  const unit = params.unit;

  // 冒泡顺序:从中心往外一圈圈
  const dist = L.A.map((p) => Math.hypot(p.x - W / 2, p.y - H / 2));
  const maxD = Math.max(1, ...dist);
  const popRank = dist.map((d, i) => dist.filter((e, j) => e < d || (e === d && j < i)).length);

  const dtP = (t - tPush) * sp;
  // 预备:撑开前 0.28 秒先往里收一点,再弹簧式撑到真实大小(带过冲)
  const pre = dtP < 0 ? outCubic(clamp01((dtP + 0.28) / 0.28)) : 1;
  const grow = springAt(dtP, 10, 4.8);
  const focusP = outCubic(act(tPush + 0.9, 0.5));
  const enter = act(0, 0.5);
  const headIn = outCubic(act(0.2, 0.5));

  const bubbles = rows.map((row, i) => {
    const isBig = i === L.big;
    const pop = springAt((t - tPop) * sp - popRank[i] * 0.07, 15, 6.5);
    // 被顶开:离最大泡越远,越晚被推到
    const delay = isBig ? 0 : 0.02 + (dist[i] / maxD) * 0.12;
    const mv = isBig ? grow : springAt(dtP - delay, 13, 5.6);
    let x = lerp(L.A[i].x, L.B[i].x, mv);
    let y = lerp(L.A[i].y, L.B[i].y, mv);
    let r = !isBig ? L.rB[i] : dtP < 0 ? L.rA[i] * (1 - 0.08 * pre) : lerp(L.rA[i] * 0.92, L.rB[i], grow);
    r *= Math.max(0, pop);
    // 被挤时沿受力方向压扁、回弹拉长
    const travel = Math.hypot(L.B[i].x - L.A[i].x, L.B[i].y - L.A[i].y);
    const theta = (Math.atan2(L.B[i].y - L.A[i].y, L.B[i].x - L.A[i].x) * 180) / Math.PI;
    const sq = isBig ? 0 : 0.16 * wobbleAt(dtP - delay, 13, 4.5) * Math.min(1, travel / 18);
    // 一直在轻轻浮动
    const bob = Math.min(1, Math.max(0, pop));
    x += 1.4 * Math.sin(t * 1.1 + hash(i, 3) * 6.28) * bob;
    y += 1.8 * Math.sin(t * 1.35 + hash(i, 9) * 6.28) * bob;
    return { i, row, isBig, x, y, r, sq, theta, pop };
  });
  // 最大的画在最上层
  bubbles.sort((a, b) => Number(a.isBig) - Number(b.isBig));

  return (
    <NvRoot params={params} className="nv-bp">
      <NvPlate className="nv-bp-plate" style={enterStyle(enter)}>
        <div className="nv-bp-head">
          <div>
            <NvKicker en={params.kickerEn} zh={params.kickerZh} />
            <div className="nv-bp-title">{rich(params.title)}</div>
          </div>
          <div className="nv-bp-total" style={{ opacity: headIn }}>
            <small>{params.totalLabel}</small>
            <b>
              {fmtNum(total * outCubic(act(tPop, 1.2)))}
              {unit}
            </b>
          </div>
        </div>
        <svg className="nv-bp-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
          <defs>
            <radialGradient id={`${uid}h`} cx="0.36" cy="0.3" r="0.75">
              <stop offset="0" stopColor="#fff" stopOpacity={0.26} />
              <stop offset="0.55" stopColor="#fff" stopOpacity={0.04} />
              <stop offset="1" stopColor="#fff" stopOpacity={0} />
            </radialGradient>
          </defs>
          {bubbles.map(({ i, row, isBig, x, y, r, sq, theta, pop }) => {
            if (r <= 0.5) return null;
            const rank = L.rank[i];
            const dim = isBig ? 1 : lerp(1, 0.5, focusP);
            const textDim = isBig ? 1 : lerp(1, 0.8, focusP);
            const fsName = Math.max(11, Math.min(isBig ? 26 : 19, r * 0.27));
            const fsVal = Math.max(10, Math.min(isBig ? 18 : 15, r * 0.2));
            const nameFits = textW(row.name) * fsName < r * 1.7;
            const showVal = r >= 22;
            const lbl = clamp01((pop - 0.6) / 0.4);
            const pct = (row.v / total) * 100;
            const bigRoll = isBig ? outCubic(act(tPush, 0.9)) : 1;
            const valText = `${fmtNum(row.v * bigRoll)}${unit}`;
            const shareIn = isBig ? outBack(act(tPush + 0.9, 0.45), 2.2) : 0;
            const sx = 1 - sq;
            const sy = 1 + sq * 0.6;
            return (
              <g
                key={i}
                transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${theta.toFixed(1)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) rotate(${(-theta).toFixed(1)})`}
              >
                {isBig && focusP > 0 && <circle r={r + 8} className="nv-bp-glow" style={{ opacity: focusP * 0.55 }} />}
                <g style={{ opacity: dim }}>
                  <circle r={r} className="nv-bp-base" />
                  <circle r={r} className="nv-bp-ball" style={{ fill: toneColor(rank, n) }} />
                  <circle r={r} style={{ fill: `url(#${uid}h)` }} />
                </g>
                {isBig && focusP > 0 && <circle r={r - 2} className="nv-bp-ring" style={{ opacity: focusP }} />}
                {lbl > 0 && (
                  <g style={{ opacity: lbl * textDim }} className={rank === 0 ? "nv-bp-top" : ""}>
                    {isBig && shareIn > 0 ? (
                      <>
                        <text y={-r * 0.12} textAnchor="middle" className="nv-bp-pct" style={{ fontSize: Math.max(18, Math.min(44, r * 0.42)) }} transform={`scale(${shareIn.toFixed(3)})`}>
                          {fmtNum(pct, pct < 10 ? 1 : 0)}%
                        </text>
                        <text y={r * 0.22} textAnchor="middle" className="nv-bp-name" style={{ fontSize: fsName * 0.8 }}>
                          {row.name}
                        </text>
                        <text y={r * 0.22 + fsVal * 1.25} textAnchor="middle" className="nv-bp-val" style={{ fontSize: fsVal * 0.9 }}>
                          {valText}
                        </text>
                      </>
                    ) : (
                      <>
                        {nameFits && (
                          <text y={showVal ? -fsVal * 0.2 : fsName * 0.35} textAnchor="middle" className="nv-bp-name" style={{ fontSize: fsName }}>
                            {row.name}
                          </text>
                        )}
                        {showVal && (
                          <text y={nameFits ? fsVal * 1.05 : fsVal * 0.35} textAnchor="middle" className="nv-bp-val" style={{ fontSize: fsVal }}>
                            {valText}
                          </text>
                        )}
                      </>
                    )}
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </NvPlate>
    </NvRoot>
  );
}

export const bubblePackDef: EffectDef<BubblePackParams> = {
  id: "bubble-pack",
  vTier: "half",

  addedAt: "2026-10-23",
  name: "BubblePack",
  description:
    "气泡体量 · 一组泡泡从中心往外一圈圈弹出来挤在一起(面积 = 数值),一直轻轻浮动;最大那个开场先缩着、看着不起眼,到卡点先往里一收再猛地撑到真实大小,周围泡泡被一圈圈顶开、沿受力方向压扁再回弹;最后最大泡亮环发光写出占比,其余压暗",
  tags: ["聚散飞行", "推近定格", "滚动计数"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    totalLabel: "合计",
    kickerEn: "VOLUME",
    kickerZh: "体量对比",
    title: "气泡体量：*圆越大量越大*",
    items: "最大的在中间:420|面积按数量:160|自动挤一起:130|最多十二个:96|第五:80|第六:64|第七:48|第八:36|最小:24",
    unit: "",
    times: "0.4|2.2",
  },
  controls: nvControls([
    { key: "kickerEn", label: "眉题英文", type: "text" },
    { key: "kickerZh", label: "眉题中文", type: "text" },
    { key: "title", label: "标题(*词* 强调)", type: "text" },
    { key: "items", label: "泡泡(名称:数值,| 分隔,2–12 个)", type: "text" },
    { key: "unit", label: "单位", type: "text" },
    { key: "times", label: "卡点秒:泡泡冒出 | 最大泡泡撑开", type: "text" },
    { key: "totalLabel", label: "合计数的小字", type: "text" },
  ]),
  Component: BubblePack,
};

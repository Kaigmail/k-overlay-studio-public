import type { ReactNode } from "react";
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
  rich,
  springAt,
  useNvTime,
  type NvBaseParams,
} from "./libraryKit";
import { fmtNum, parseRows, toneColor } from "./libraryDataKit";

export interface TreemapCutParams extends NvBaseParams {
  totalLabel: string;
  kickerEn: string;
  kickerZh: string;
  title: string;
  /** 一行一块:名称:数量(2–10 块) */
  items: string;
  unit: string;
  /** 第一刀 | 推近最大块(中间的刀自动等距排开) */
  times: string;
}

const W = 500; // 收窄过:默认左列时卡右缘不过 x≈680
const H = 300;
const GAP = 6;
const BLADE = 0.3; // 一刀划过去的时长(秒,按速度缩放)

interface Leaf {
  kind: "leaf";
  idx: number;
}
interface Split {
  kind: "split";
  vertical: boolean;
  ratio: number;
  a: Node;
  b: Node;
  order: number;
  depth: number;
}
type Node = Leaf | Split;
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 二分切:把(已降序的)条目分成和最接近的两半,沿长边切一刀,递归 */
function build(ids: number[], vals: number[], w: number, h: number, depth: number, splits: Split[]): Node {
  if (ids.length === 1) return { kind: "leaf", idx: ids[0] };
  const sum = ids.reduce((a, i) => a + vals[i], 0);
  let best = 1;
  let bestD = Infinity;
  let acc = 0;
  for (let k = 1; k < ids.length; k++) {
    acc += vals[ids[k - 1]];
    const d = Math.abs(acc - sum / 2);
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  const left = ids.slice(0, best);
  const ratio = left.reduce((a, i) => a + vals[i], 0) / sum;
  const vertical = w >= h;
  const node: Split = {
    kind: "split",
    vertical,
    ratio,
    depth,
    order: 0,
    a: { kind: "leaf", idx: -1 },
    b: { kind: "leaf", idx: -1 },
  };
  splits.push(node);
  node.a = build(left, vals, vertical ? w * ratio : w, vertical ? h : h * ratio, depth + 1, splits);
  node.b = build(ids.slice(best), vals, vertical ? w * (1 - ratio) : w, vertical ? h : h * (1 - ratio), depth + 1, splits);
  return node;
}

function TreemapCut({ params, playToken }: EffectProps<TreemapCutParams>) {
  const { t, sp, act } = useNvTime(params, playToken);
  const rows = parseRows(params.items)
    .slice(0, 10)
    .map((r) => ({ name: r.name, v: Math.max(0, r.nums[0] || 0) }))
    .filter((r) => r.v > 0);
  while (rows.length < 2) rows.push({ name: `类别 ${String.fromCharCode(65 + rows.length)}`, v: 1 });
  const n = rows.length;
  const order = rows.map((_, i) => i).sort((i, j) => rows[j].v - rows[i].v || i - j);
  const vals = rows.map((r) => r.v);
  const total = vals.reduce((a, b) => a + b, 0);
  const rankOf = new Array<number>(n);
  order.forEach((idx, r) => (rankOf[idx] = r));

  const splits: Split[] = [];
  const root = build(order, vals, W, H, 0, splits);
  // 刀序:先浅后深,同层大块先切
  [...splits].sort((p, q) => p.depth - q.depth).forEach((s, i) => (s.order = i));

  const [tCut, tFocus] = cues(params.times, [0.7, 3.4]);
  const step = Math.max(0.18, Math.min(0.6, (tFocus - 0.5 - tCut) / Math.max(1, n - 1)));
  const cutAt = (s: Split) => tCut + s.order * step;
  const opened = (s: Split) => t >= cutAt(s) + BLADE / sp;

  const biggest = order[0];
  const focusP = clamp01(springAt((t - tFocus) * sp, 9, 5.5));
  const focusIn = outCubic(act(tFocus, 0.4));
  const base = "color-mix(in srgb, var(--nv-ink) 13%, var(--nv-plate-solid))";
  const unit = params.unit;

  const leaves: { idx: number; r: Rect; born: number }[] = [];
  const blades: ReactNode[] = [];
  const blocks: ReactNode[] = [];

  const walk = (node: Node, r: Rect, born: number) => {
    if (node.kind === "leaf") {
      leaves.push({ idx: node.idx, r, born });
      return;
    }
    const tc = cutAt(node);
    const b = inOutCubic(act(tc, BLADE));
    if (!opened(node)) {
      // 还没切开:整块一个颜色,刀正在划
      blocks.push(<rect key={`u${node.order}`} x={r.x} y={r.y} width={Math.max(0, r.w)} height={Math.max(0, r.h)} rx={8} style={{ fill: base }} />);
      if (b > 0) {
        const sx = node.vertical ? r.x + r.w * node.ratio : r.x;
        const sy = node.vertical ? r.y : r.y + r.h * node.ratio;
        const ex = node.vertical ? sx : r.x + r.w * b;
        const ey = node.vertical ? r.y + r.h * b : sy;
        blades.push(
          <g key={`b${node.order}`}>
            <line x1={sx} y1={sy} x2={ex} y2={ey} className="nv-tm-blade-glow" />
            <line x1={sx} y1={sy} x2={ex} y2={ey} className="nv-tm-blade" />
            <circle cx={ex} cy={ey} r={4} className="nv-tm-blade-tip" />
          </g>,
        );
      }
      return;
    }
    // 切开:两半带弹性分开(gap 过冲一下再回到 GAP)
    const dt = (t - tc) * sp - BLADE;
    const g = GAP * springAt(dt, 16, 6);
    const fade = clamp01(1 - dt / 0.35);
    if (fade > 0) {
      const sx = node.vertical ? r.x + r.w * node.ratio : r.x;
      const sy = node.vertical ? r.y : r.y + r.h * node.ratio;
      blades.push(
        <line
          key={`f${node.order}`}
          x1={sx}
          y1={sy}
          x2={node.vertical ? sx : r.x + r.w}
          y2={node.vertical ? r.y + r.h : sy}
          className="nv-tm-blade-glow"
          style={{ opacity: fade }}
        />,
      );
    }
    const at = tc + BLADE / sp;
    if (node.vertical) {
      const s = r.w * node.ratio;
      walk(node.a, { x: r.x, y: r.y, w: s - g / 2, h: r.h }, at);
      walk(node.b, { x: r.x + s + g / 2, y: r.y, w: r.w - s - g / 2, h: r.h }, at);
    } else {
      const s = r.h * node.ratio;
      walk(node.a, { x: r.x, y: r.y, w: r.w, h: s - g / 2 }, at);
      walk(node.b, { x: r.x, y: r.y + s + g / 2, w: r.w, h: r.h - s - g / 2 }, at);
    }
  };
  walk(root, { x: 0, y: 0, w: W, h: H }, -1);

  // 推近:最大块朝镜头抬起来(放大 + 投影),其余压暗、略往后退
  leaves.sort((p, q) => Number(p.idx === biggest) - Number(q.idx === biggest));

  const enter = act(0, 0.5);
  const frameIn = outCubic(act(0.2, 0.5));

  return (
    <NvRoot params={params} className="nv-tm">
      <NvPlate className="nv-tm-plate" style={enterStyle(enter)}>
        <div className="nv-tm-head">
          <div>
            <NvKicker en={params.kickerEn} zh={params.kickerZh} />
            <div className="nv-tm-title">{rich(params.title)}</div>
          </div>
          <div className="nv-tm-total" style={{ opacity: frameIn }}>
            <small>{params.totalLabel}</small>
            <b>
              {fmtNum(total * outCubic(act(0.2, 0.9)))}
              {unit}
            </b>
          </div>
        </div>
        <svg className="nv-tm-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden style={{ opacity: frameIn, transform: `scale(${(0.97 + 0.03 * frameIn).toFixed(4)})` }}>
          <g>
            <g>
              {blocks}
              {leaves.map(({ idx, r, born }) => {
                const c = born < 0 ? 1 : outCubic(act(born, 0.45));
                const rank = rankOf[idx];
                const isBig = idx === biggest;
                // 块本身压暗退后,字只轻降一点 —— 压暗后占比和名字照样读得清
                const dim = isBig ? 1 : lerp(1, 0.42, focusIn);
                const textDim = isBig ? 1 : lerp(1, 0.82, focusIn);
                const pct = (vals[idx] / total) * 100;
                const lbl = born < 0 ? 1 : outCubic(act(born + 0.08, 0.4));
                const roomy = r.w >= 72 && r.h >= 52;
                const tiny = !roomy && r.w >= 40 && r.h >= 26;
                const cx = r.x + r.w / 2;
                const cy = r.y + r.h / 2;
                const sc = isBig ? 1 + 0.06 * focusP : 1 - 0.025 * focusIn;
                return (
                  <g
                    key={idx}
                    className={isBig && focusIn > 0 ? "nv-tm-lift" : ""}
                    transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(${sc.toFixed(4)}) translate(${(-cx).toFixed(1)} ${(-cy).toFixed(1)})`}
                  >
                    <g style={{ opacity: dim }}>
                    <rect x={r.x} y={r.y} width={Math.max(0, r.w)} height={Math.max(0, r.h)} rx={8} style={{ fill: base }} />
                    <rect
                      x={r.x}
                      y={r.y}
                      width={Math.max(0, r.w)}
                      height={Math.max(0, r.h)}
                      rx={8}
                      className={isBig ? "nv-tm-big" : ""}
                      style={{ fill: toneColor(rank, n), opacity: c * (rank === 0 ? 1 : 0.92) }}
                    />
                    {isBig && focusIn > 0 && <rect x={r.x + 1.5} y={r.y + 1.5} width={Math.max(0, r.w - 3)} height={Math.max(0, r.h - 3)} rx={7} className="nv-tm-ring" style={{ opacity: focusIn }} />}
                    </g>
                    {roomy && (
                      <g style={{ opacity: lbl * textDim }} transform={`translate(${(r.x + 12).toFixed(1)} ${(r.y + 12 + 8 * (1 - lbl)).toFixed(1)}) scale(${(isBig && r.h >= 120 && r.w >= 150 ? 1 + 0.45 * focusIn : 1).toFixed(4)})`}>
                        <text y={22} className={`nv-tm-pct ${rank === 0 ? "is-top" : ""}`}>
                          {fmtNum(pct, pct < 10 && Math.abs(pct - Math.round(pct)) > 0.05 ? 1 : 0)}%
                        </text>
                        <text y={44} className={`nv-tm-name ${rank === 0 ? "is-top" : ""}`}>
                          {rows[idx].name}
                        </text>
                        {r.h >= 86 && (
                          <text y={64} className={`nv-tm-val ${rank === 0 ? "is-top" : ""}`}>
                            {fmtNum(vals[idx])}
                            {unit}
                          </text>
                        )}
                      </g>
                    )}
                    {tiny && (
                      <text x={r.x + r.w / 2} y={r.y + r.h / 2 + 5} textAnchor="middle" className="nv-tm-pct is-sm" style={{ opacity: lbl * textDim }}>
                        {fmtNum(pct, 0)}%
                      </text>
                    )}
                  </g>
                );
              })}
              {blades}
            </g>
          </g>
        </svg>
      </NvPlate>
    </NvRoot>
  );
}

export const treemapCutDef: EffectDef<TreemapCutParams> = {
  id: "treemap-cut",
  vTier: "half",

  addedAt: "2026-10-23",
  name: "TreemapCut",
  description:
    "矩形树图 · 先是一整块(右上角合计数滚到位),一道亮刀按面积比例划过去切成两半,两半带弹性分开、各自染色;一刀接一刀切到每块面积 = 占比;最后最大那块朝镜头抬起(放大+投影+描边),其余压暗后退",
  tags: ["生长描画", "推近定格", "光效发光"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    totalLabel: "合计",
    kickerEn: "BREAKDOWN",
    kickerZh: "构成拆分",
    title: "矩形拆分：*面积就是占比*",
    items: "最大块会推近:38|面积按数量:22|一刀刀切开:15|最多十块:11|第五块:8|第六块:6",
    unit: "",
    times: "0.7|3.4",
  },
  controls: nvControls([
    { key: "kickerEn", label: "眉题英文", type: "text" },
    { key: "kickerZh", label: "眉题中文", type: "text" },
    { key: "title", label: "标题(*词* 强调)", type: "text" },
    { key: "items", label: "条目(名称:数量,| 分隔,2–10 块)", type: "text" },
    { key: "unit", label: "单位", type: "text" },
    { key: "times", label: "卡点秒:第一刀 | 推近最大块", type: "text" },
    { key: "totalLabel", label: "右上角合计数的小字", type: "text" },
  ]),
  Component: TreemapCut,
};

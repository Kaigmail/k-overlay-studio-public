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
  type NvBaseParams,
} from "./libraryKit";
import { fmtNum, parseRows } from "./libraryDataKit";

export interface SlopeRankParams extends NvBaseParams {
  kickerEn: string;
  kickerZh: string;
  title: string;
  leftLabel: string;
  rightLabel: string;
  /** 一行一条:名称:前值:后值(2–8 条) */
  rows: string;
  unit: string;
  /** 聚焦哪一条(空 = 名次变化最大的) */
  focus: string;
  /** 左列落位 | 名次换位 | 聚焦 */
  times: string;
}

const TOP = 44;
/** 估一个名字的像素宽(17px 粗体:汉字约 17,字母数字约 10) */
const textW = (s: string) => [...s].reduce((w, c) => w + (/[\u0000-\u00ff]/.test(c) ? 10 : 17.5), 0);

function SlopeRank({ params, playToken }: EffectProps<SlopeRankParams>) {
  const { t, sp, act } = useNvTime(params, playToken);
  const [tL, tSwap, tFocus] = cues(params.times, [0.4, 1.8, 3.0]);
  const rows = parseRows(params.rows)
    .slice(0, 8)
    .map((r) => ({ name: r.name, a: r.nums[0] || 0, b: r.nums[1] || 0 }));
  while (rows.length < 2) rows.push({ name: `类别 ${String.fromCharCode(65 + rows.length)}`, a: 0, b: 0 });
  const N = rows.length;
  const nameW = Math.max(56, ...rows.map((r) => textW(r.name)));
  const XL = nameW + 70;
  const XR = XL + 132; // 斜线段收窄过:默认左列时卡右缘不过 x≈680
  const SW = XR + 82 + nameW + 46;
  const gap = N <= 3 ? 58 : N <= 5 ? 50 : 42;
  const H = TOP + (N - 1) * gap + 26;
  const rowY = (rank: number) => TOP + rank * gap;

  // 名次:值大的排前面,并列按原顺序
  const rankBy = (key: "a" | "b") => {
    const order = rows.map((_, i) => i).sort((i, j) => rows[j][key] - rows[i][key] || i - j);
    const r = new Array<number>(N);
    order.forEach((idx, k) => (r[idx] = k));
    return r;
  };
  const rA = rankBy("a");
  const rB = rankBy("b");

  // 聚焦:点名的那条,否则名次变化最大的(并列看数值变化)
  let fi = rows.findIndex((r) => params.focus?.trim() && r.name === params.focus.trim());
  if (fi < 0) {
    let best = -1;
    rows.forEach((r, i) => {
      const score = Math.abs(rA[i] - rB[i]) * 1e6 + Math.abs(r.b - r.a);
      if (score > best) {
        best = score;
        fi = i;
      }
    });
  }
  const focusP = outCubic(act(tFocus, 0.5));
  const unit = params.unit;
  const enter = act(0, 0.5);
  const headIn = outCubic(act(0.15, 0.5));

  return (
    <NvRoot params={params} className="nv-sr">
      <NvPlate className="nv-sr-plate" style={enterStyle(enter)}>
        <NvKicker en={params.kickerEn} zh={params.kickerZh} />
        <div className="nv-sr-title">{rich(params.title)}</div>
        <svg className="nv-sr-svg" width={SW} height={H} viewBox={`0 0 ${SW} ${H}`} aria-hidden>
          {/* 两根竖轴 + 列名 */}
          {[XL, XR].map((x, k) => (
            <g key={k} style={{ opacity: headIn }}>
              <line x1={x} x2={x} y1={TOP - 14} y2={lerp(TOP - 14, H - 8, headIn)} className="nv-sr-axis" />
              <text x={x} y={14} textAnchor="middle" className="nv-sr-col">
                {k ? params.rightLabel : params.leftLabel}
              </text>
            </g>
          ))}

          {/* 连线:先平着拉到右列,到卡点时右端弹到新名次 —— 线就此交叉 */}
          {rows.map((_, i) => {
            const y0 = rowY(rA[i]);
            const draw = outCubic(act(tL + 0.35 + rA[i] * 0.06, 0.55));
            if (draw <= 0) return null;
            const sw = springAt((t - tSwap) * sp - rA[i] * 0.05, 11, 5.5);
            const y1 = lerp(y0, rowY(rB[i]), sw);
            const xe = lerp(XL, XR, draw);
            const ye = lerp(y0, y1, draw);
            const cx = (XL + xe) / 2;
            const dir = rB[i] < rA[i] ? "is-up" : rB[i] > rA[i] ? "is-down" : "is-flat";
            const colored = clamp01(((t - tSwap) * sp) / 0.4);
            const isF = i === fi;
            const dim = isF ? 1 : lerp(1, 0.28, focusP);
            const d = `M${XL} ${y0.toFixed(1)} C${cx.toFixed(1)} ${y0.toFixed(1)} ${cx.toFixed(1)} ${ye.toFixed(1)} ${xe.toFixed(1)} ${ye.toFixed(1)}`;
            return (
              <g key={i} style={{ opacity: dim }}>
                {isF && focusP > 0 && <path d={d} className={`nv-sr-glow ${dir}`} style={{ opacity: focusP * 0.5 }} />}
                <path d={d} className="nv-sr-line" style={{ opacity: 1 - colored }} />
                <path d={d} className={`nv-sr-line ${dir}`} style={{ opacity: colored, strokeWidth: isF ? lerp(3, 5, focusP) : 3 }} />
              </g>
            );
          })}

          {/* 左列 */}
          {rows.map((r, i) => {
            const y = rowY(rA[i]);
            const p = springAt((t - tL) * sp - rA[i] * 0.07, 14, 7);
            if (p <= 0) return null;
            const dim = i === fi ? 1 : lerp(1, 0.35, focusP);
            return (
              <g key={i} style={{ opacity: clamp01(p * 1.6) * dim }} transform={`translate(${((1 - p) * -18).toFixed(1)} 0)`}>
                <text x={XL - 66} y={y + 6} textAnchor="end" className="nv-sr-name">
                  {r.name}
                </text>
                <text x={XL - 16} y={y + 5} textAnchor="end" className="nv-sr-val">
                  {fmtNum(r.a)}
                  {unit}
                </text>
                <circle cx={XL} cy={y} r={6} className="nv-sr-dot" />
              </g>
            );
          })}

          {/* 右列:端点跟着线走,名字随端点换位 */}
          {rows.map((r, i) => {
            const y0 = rowY(rA[i]);
            const reach = act(tL + 0.35 + rA[i] * 0.06, 0.55);
            if (reach < 1) return null;
            const sw = springAt((t - tSwap) * sp - rA[i] * 0.05, 11, 5.5);
            const y = lerp(y0, rowY(rB[i]), sw);
            const moved = rA[i] - rB[i];
            const dir = moved > 0 ? "is-up" : moved < 0 ? "is-down" : "is-flat";
            const colored = clamp01(((t - tSwap) * sp) / 0.4);
            const roll = outCubic(act(tSwap, 0.9));
            const badge = moved !== 0 ? outBack(act(tSwap + 0.55 + rB[i] * 0.05, 0.4), 2.4) : 0;
            const isF = i === fi;
            const dim = isF ? 1 : lerp(1, 0.35, focusP);
            const pulse = isF && focusP > 0 ? 1 + 0.5 * Math.exp(-(t - tFocus) * sp * 3) : 1;
            return (
              <g key={i} style={{ opacity: dim }}>
                <circle cx={XR} cy={y} r={6 * pulse} className={`nv-sr-dot ${colored > 0.5 ? dir : ""}`} />
                <text x={XR + 16} y={y + 5} className={`nv-sr-val ${colored > 0.5 ? dir : ""}`}>
                  {fmtNum(lerp(r.a, r.b, roll))}
                  {unit}
                </text>
                <text x={XR + 82} y={y + 6} className={`nv-sr-name ${isF && focusP > 0 ? "is-focus" : ""}`}>
                  {r.name}
                </text>
                {badge > 0 && (
                  <text
                    x={SW - 4}
                    y={y + 5}
                    textAnchor="end"
                    className={`nv-sr-badge ${dir}`}
                    style={{ opacity: clamp01(badge), transform: `scale(${badge.toFixed(3)})`, transformOrigin: `${SW - 16}px ${y}px`, transformBox: "view-box" }}
                  >
                    {moved > 0 ? "▲" : "▼"}
                    {Math.abs(moved)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </NvPlate>
    </NvRoot>
  );
}

export const slopeRankDef: EffectDef<SlopeRankParams> = {
  id: "slope-rank",
  vTier: "half",

  addedAt: "2026-10-23",
  name: "SlopeRank",
  description:
    "斜率排名 · 左列按「之前」名次逐个落位,连线平着拉到右列;到卡点右端带弹性甩到新名次,线就此交叉换位,涨的染绿跌的染红、名次变化徽章弹出;最后聚焦名次变化最大(或指定)的那条,其余压暗",
  tags: ["生长描画", "对撞并置", "逐条落位"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    kickerEn: "RANK SHIFT",
    kickerZh: "名次变化",
    title: "名次变化:谁*上去*谁*掉下*",
    leftLabel: "之前",
    rightLabel: "之后",
    rows: "跌了染红:82:64|涨了染绿:74:88|名次自动排:66:58|变化最大亮:51:79|其余压暗:43:40",
    unit: "",
    focus: "",
    times: "0.4|1.8|3",
  },
  controls: nvControls([
    { key: "kickerEn", label: "眉题英文", type: "text" },
    { key: "kickerZh", label: "眉题中文", type: "text" },
    { key: "title", label: "标题(*词* 强调)", type: "text" },
    { key: "leftLabel", label: "左列名", type: "text" },
    { key: "rightLabel", label: "右列名", type: "text" },
    { key: "rows", label: "条目(名称:前值:后值,| 分隔,2–8 条)", type: "text" },
    { key: "unit", label: "单位", type: "text" },
    { key: "focus", label: "聚焦条目名(空 = 名次变化最大的)", type: "text" },
    { key: "times", label: "卡点秒:左列落位 | 名次换位 | 聚焦", type: "text" },
  ]),
  Component: SlopeRank,
};

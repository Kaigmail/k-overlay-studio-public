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
  rich,
  springAt,
  useNvTime,
  type NvBaseParams,
} from "./libraryKit";
import { fmtNum, parseRows } from "./libraryDataKit";

export interface CandleTickerParams extends NvBaseParams {
  changeLabel: string;
  kickerEn: string;
  kickerZh: string;
  title: string;
  /** 一行一根:标签:开:高:低:收(2–40 根) */
  bars: string;
  /** 关键日:第几根:旗子文字(| 分隔) */
  flags: string;
  /** 价格前缀,如 ¥ $ */
  prefix: string;
  /** 开始长出 | 收尾结论 */
  times: string;
}

const CW = 420; // 绘图区宽(收窄:默认左列时卡右缘不过 x≈680)
const CH = 270; // 绘图区高
const TOP = 54; // 上方留给旗子
const BOT = 26; // 下方留给标签
const GUT = 84; // 右侧价格轴
const textW = (s: string, cn = 15, en = 8.6) => [...s].reduce((w, c) => w + (/[\u0000-ÿ]/.test(c) ? en : cn), 0);

function CandleTicker({ params, playToken }: EffectProps<CandleTickerParams>) {
  const { t, sp, act } = useNvTime(params, playToken);
  const [tGrow, tEnd] = cues(params.times, [0.4, 4.4]);
  const rows = parseRows(params.bars).slice(0, 40);
  const bars = rows
    .filter((r) => r.nums.length >= 4 && r.nums.slice(0, 4).every(Number.isFinite))
    .map((r) => {
      const [o, h, l, c] = r.nums;
      return { name: r.name, o, c, h: Math.max(h, o, c), l: Math.min(l, o, c) };
    });
  while (bars.length < 2) bars.push({ name: `${bars.length + 1}`, o: 100, c: 100, h: 101, l: 99 });
  const N = bars.length;
  const dec = Math.min(4, Math.max(0, ...rows.flatMap((r) => r.raw.slice(0, 4).map((s) => (s.includes(".") ? s.split(".")[1].length : 0)))));
  const pre = params.prefix ?? "";
  const fmt = (v: number) => pre + fmtNum(v, dec);
  const flags = new Map<number, string>();
  for (const f of parseRows(params.flags)) {
    const k = Number(f.name) - 1;
    if (Number.isInteger(k) && k >= 0 && k < N) flags.set(k, f.raw.join(":") || `事件 ${flags.size + 1}`);
  }

  // 每根的起点:在两个卡点之间平均铺开(数据多就密、少就疏,踩点时刻不变)
  const span = Math.max(0.6, tEnd - 0.5 - tGrow);
  const step = span / N;
  const at = (i: number) => tGrow + i * step;
  const GROW = 0.5;

  // 已长出的部分决定纵轴范围 —— 新高/新低出现时,刻度跟着缓缓撑开
  let hi = bars[0].h;
  let lo = bars[0].l;
  bars.forEach((b, i) => {
    const e = inOutCubic(act(at(i), 0.7));
    if (e <= 0) return;
    hi = Math.max(hi, lerp(bars[0].h, b.h, e));
    lo = Math.min(lo, lerp(bars[0].l, b.l, e));
  });
  const pad = Math.max((hi - lo) * 0.1, Math.abs(hi) * 0.002, 0.01);
  hi += pad;
  lo -= pad;
  const y = (v: number) => TOP + ((hi - v) / (hi - lo)) * (CH - TOP - BOT);

  const slot = CW / N;
  const bw = Math.max(3, Math.min(22, slot * 0.58));
  const cx = (i: number) => slot * (i + 0.5);

  // 当前在长的那根 = 实时价格
  let cur = -1;
  bars.forEach((_, i) => {
    if (t >= at(i)) cur = i;
  });
  const bodyP = (i: number) => springAt((t - at(i)) * sp - 0.12, 15, 6.5);
  const live = cur < 0 ? bars[0].o : lerp(bars[cur].o, bars[cur].c, Math.min(1.08, bodyP(cur)));
  const liveUp = cur < 0 ? true : bars[cur].c >= bars[cur].o;
  const tick = cur < 0 ? 0 : Math.exp(-Math.max(0, t - at(cur)) * sp * 5);

  const first = bars[0].o;
  const last = bars[N - 1].c;
  const chg = first ? ((last - first) / Math.abs(first)) * 100 : 0;
  const endP = outBack(act(tEnd, 0.5), 1.8);
  const endIn = outCubic(act(tEnd, 0.4));
  const iHi = bars.reduce((m, b, i) => (b.h > bars[m].h ? i : m), 0);
  const iLo = bars.reduce((m, b, i) => (b.l < bars[m].l ? i : m), 0);

  const enter = act(0, 0.5);
  const axisIn = outCubic(act(0.15, 0.5));
  const labelEvery = Math.max(1, Math.ceil(N / 7));
  const W = CW + GUT;

  // 旗子挨得近就往上错层
  const flagLv = new Map<number, number>();
  let lastX = -1e9;
  let lv = 0;
  [...flags.keys()].sort((a, b) => a - b).forEach((k) => {
    lv = cx(k) - lastX < 120 ? (lv + 1) % 2 : 0;
    flagLv.set(k, lv);
    lastX = cx(k);
  });

  return (
    <NvRoot params={params} className="nv-ck">
      <NvPlate className="nv-ck-plate" style={enterStyle(enter)}>
        <div className="nv-ck-head">
          <div>
            <NvKicker en={params.kickerEn} zh={params.kickerZh} />
            <div className="nv-ck-title">{rich(params.title)}</div>
          </div>
          <div className={`nv-ck-sum ${chg >= 0 ? "is-rise" : "is-fall"}`} style={{ opacity: endIn, transform: `scale(${(0.7 + 0.3 * Math.max(0, endP)).toFixed(3)})` }}>
            <small>{params.changeLabel}</small>
            <b className="nv-mono">
              {chg >= 0 ? "+" : ""}
              {fmtNum(chg * outCubic(act(tEnd, 0.8)), 1)}%
            </b>
          </div>
        </div>
        <svg className="nv-ck-svg" width={W} height={CH} viewBox={`0 0 ${W} ${CH}`} aria-hidden>
          {/* 网格 + 右侧刻度:跟着纵轴范围实时滚动 */}
          {[0, 1, 2, 3].map((k) => {
            const yy = lerp(TOP, CH - BOT, k / 3);
            const v = lerp(hi, lo, k / 3);
            return (
              <g key={k} style={{ opacity: axisIn }}>
                <line x1={0} x2={CW * axisIn} y1={yy} y2={yy} className="nv-ck-grid" />
                <text x={CW + 12} y={yy + 4} className="nv-ck-tick">
                  {fmt(v)}
                </text>
              </g>
            );
          })}
          {/* 横轴标签 */}
          {bars.map((b, i) =>
            i % labelEvery === 0 || i === N - 1 ? (
              <text key={i} x={cx(i)} y={CH - 6} textAnchor="middle" className="nv-ck-xl" style={{ opacity: outCubic(act(at(i), 0.4)) }}>
                {b.name}
              </text>
            ) : null,
          )}

          {/* 蜡烛:影线先从开盘价上下探出,实体再从开盘价弹到收盘价 */}
          {bars.map((b, i) => {
            const p = act(at(i), GROW);
            if (p <= 0) return null;
            const up = b.c >= b.o;
            const wick = outCubic(clamp01(p / 0.6));
            const body = bodyP(i);
            const yo = y(b.o);
            const yc = lerp(yo, y(b.c), body);
            const top = Math.min(yo, yc);
            const h = Math.max(1.6, Math.abs(yc - yo));
            const dim = endIn > 0 && i !== iHi && i !== iLo ? lerp(1, 0.78, endIn) : 1;
            return (
              <g key={i} className={up ? "is-rise" : "is-fall"} style={{ opacity: clamp01(p * 3) * dim }}>
                <line x1={cx(i)} x2={cx(i)} y1={lerp(yo, y(b.h), wick)} y2={lerp(yo, y(b.l), wick)} className="nv-ck-wick" />
                <rect x={cx(i) - bw / 2} y={top} width={bw} height={h} rx={Math.min(2.5, bw / 4)} className={`nv-ck-body ${up ? "is-hollow" : ""}`} />
              </g>
            );
          })}

          {/* 最高 / 最低标记:收尾时出现 */}
          {endIn > 0 &&
            [
              { i: iHi, v: bars[iHi].h, txt: "高", dy: -12 },
              { i: iLo, v: bars[iLo].l, txt: "低", dy: 18 },
            ].map((m, k) => {
              const xx = Math.max(24, Math.min(CW - 24, cx(m.i)));
              return (
                <g key={k} style={{ opacity: endIn }}>
                  <circle cx={cx(m.i)} cy={y(m.v)} r={3.5} className="nv-ck-mark" />
                  <text
                    x={m.dy < 0 ? xx : cx(m.i) + (cx(m.i) < CW - 90 ? 9 : -9)}
                    y={y(m.v) + (m.dy < 0 ? -10 : 4)}
                    textAnchor={m.dy < 0 ? "middle" : cx(m.i) < CW - 90 ? "start" : "end"}
                    className="nv-ck-mtxt"
                  >
                    {m.txt} {fmt(m.v)}
                  </text>
                </g>
              );
            })}

          {/* 关键日插旗:蜡烛落定时旗杆从最高点升起,旗面弹开 */}
          {[...flags.entries()].map(([k, txt]) => {
            const ta = at(k) + 0.32 / sp;
            const pole = outCubic(act(ta, 0.3));
            if (pole <= 0) return null;
            const open = springAt((t - ta) * sp - 0.18, 14, 6.5);
            const xx = cx(k);
            const base = y(bars[k].h) - 6;
            const tipY = 12 + (flagLv.get(k) ?? 0) * 30;
            const yTop = lerp(base, tipY, pole);
            const fw = textW(txt, 14, 8.2) + 22;
            const left = xx + fw > CW + GUT - 4;
            const sx = Math.max(0, open);
            return (
              <g key={k}>
                <line x1={xx} x2={xx} y1={base} y2={yTop} className="nv-ck-pole" />
                <circle cx={xx} cy={base} r={3} className="nv-ck-pin" style={{ opacity: pole }} />
                <g transform={`translate(${xx} ${yTop}) scale(${(left ? -1 : 1) * sx} ${Math.min(1, 0.4 + sx)})`} style={{ opacity: clamp01(open * 2) }}>
                  <path d={`M0 0H${fw}L${fw - 7} 11L${fw} 22H0Z`} className="nv-ck-flag" />
                </g>
                <text x={left ? xx - fw + 9 : xx + 9} y={yTop + 15.5} className="nv-ck-ftxt" style={{ opacity: clamp01((open - 0.5) * 3) }}>
                  {txt}
                </text>
              </g>
            );
          })}

          {/* 价格游标:虚线 + 右侧价签,跟着正在长的那根实时跳 */}
          {cur >= 0 && (
            <g className={liveUp ? "is-rise" : "is-fall"} style={{ opacity: outCubic(act(tGrow, 0.3)) }}>
              <line x1={0} x2={CW} y1={y(live)} y2={y(live)} className="nv-ck-cursor" />
              <rect x={CW + 4} y={y(live) - 13} width={GUT - 6} height={26} rx={6} className="nv-ck-tag" style={{ filter: `drop-shadow(0 0 ${(10 * tick).toFixed(1)}px var(--ck-c))` }} />
              <text x={CW + 4 + (GUT - 6) / 2} y={y(live) + 5} textAnchor="middle" className="nv-ck-tagv">
                {fmt(live)}
              </text>
            </g>
          )}
        </svg>
      </NvPlate>
    </NvRoot>
  );
}

export const candleTickerDef: EffectDef<CandleTickerParams> = {
  id: "candle-ticker",
  vTier: "half",

  addedAt: "2026-10-23",
  name: "CandleTicker",
  description:
    "K 线 · 蜡烛一根根长出(影线先上下探出、实体再从开盘价弹到收盘价),纵轴随新高新低实时撑开、刻度滚动;价格游标虚线 + 右侧价签跟着当前那根跳;关键日蜡烛落定时旗杆升起、旗面弹开;收尾标出最高最低,右上角弹出区间涨跌",
  tags: ["生长描画", "逐条落位", "滚动计数"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    changeLabel: "区间涨跌",
    kickerEn: "PRICE ACTION",
    kickerZh: "走势",
    title: "K 线走势：*一根根长出来*",
    bars:
      "01:100:104:98:103|02:103:106:101:102|03:102:103:96:97|04:97:99:94:98|05:98:108:97:107|06:107:111:105:110|07:110:112:104:105|08:105:107:101:106|09:106:115:105:114|10:114:116:109:110|11:110:111:102:103|12:103:109:102:108|13:108:118:107:117|14:117:121:114:119",
    flags: "5:旗子标关键日|13:写发生了啥",
    prefix: "",
    times: "0.4|4.4",
  },
  controls: nvControls([
    { key: "kickerEn", label: "眉题英文", type: "text" },
    { key: "kickerZh", label: "眉题中文", type: "text" },
    { key: "title", label: "标题(*词* 强调)", type: "text" },
    { key: "bars", label: "K 线(一行一根:标签:开:高:低:收,2–40 根)", type: "textarea", rows: 6 },
    { key: "flags", label: "关键日(第几根:旗子文字,| 分隔)", type: "text" },
    { key: "prefix", label: "价格前缀(如 ¥ $)", type: "text" },
    { key: "times", label: "卡点秒:开始长出 | 收尾结论(蜡烛在两者之间铺开)", type: "text" },
    { key: "changeLabel", label: "涨跌幅的小字", type: "text" },
  ]),
  Component: CandleTicker,
};

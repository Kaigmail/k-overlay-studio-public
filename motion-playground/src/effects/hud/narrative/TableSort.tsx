import type { CSSProperties } from "react";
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
  springAt,
  useNvTime,
  wobbleAt,
  type NvBaseParams,
} from "./libraryKit";
import { parseFigure, fmtNum, parseRows } from "./libraryDataKit";

export interface TableSortParams extends NvBaseParams {
  kickerEn: string;
  kickerZh: string;
  title: string;
  /** 表头(| 分隔,第一列是名称列,最多 5 列) */
  header: string;
  /** 一行一条:名称:各列数值(2–8 行) */
  rows: string;
  /** 按哪列排序:列名,或第几列(从 1 数) */
  sortCol: string;
  sortDir: "desc" | "asc";
  /** 高亮哪一行(空 = 排完后的第一名) */
  highlight: string;
  /** 逐行刷入 | 点表头排序 | 高亮目标行 */
  times: string;
}

const RANK_W = 46;
const HEAD_H = 42;
/** 估宽:mono 数字约 0.6em,汉字 1em,其他半角 0.56em */
const textW = (s: string, fs: number, mono = false) =>
  [...s].reduce((w, c) => w + (/[\u0000-ÿ]/.test(c) ? (mono ? 0.62 : 0.56) : 1), 0) * fs;
const cellFigure = (text: string) => {
  const value = text.trim().replace(/−/g, "-");
  const figure = parseFigure(value);
  return value && figure.prefix !== value && Number.isFinite(figure.value) ? figure : null;
};

function TableSort({ params, playToken }: EffectProps<TableSortParams>) {
  const { t, sp, act } = useNvTime(params, playToken);
  const [tIn, tSort, tHi] = cues(params.times, [0.4, 2.4, 3.6]);

  const head0 = list(params.header).slice(0, 5);
  const rowsIn = parseRows(params.rows).slice(0, 8);
  const C = Math.max(2, Math.min(5, Math.max(head0.length, ...rowsIn.map((r) => r.raw.length + 1))));
  const head = Array.from({ length: C }, (_, c) => head0[c] ?? (c === 0 ? "名称" : `指标 ${c}`));
  const rows = rowsIn.map((r) => ({ name: r.name, cells: Array.from({ length: C - 1 }, (_, c) => r.raw[c] ?? "—") }));
  while (rows.length < 2) rows.push({ name: `类别 ${String.fromCharCode(65 + rows.length)}`, cells: Array(C - 1).fill("—") });
  const N = rows.length;

  // 排序列:先按列名找,再按数字(第几列),都不行用第二列
  const sc = (() => {
    const key = (params.sortCol ?? "").trim();
    const byName = head.findIndex((h) => key && h === key);
    if (byName >= 1) return byName;
    const k = Number(key);
    if (Number.isInteger(k) && k >= 2 && k <= C) return k - 1;
    return 1;
  })();
  const desc = params.sortDir !== "asc";
  const sortVal = rows.map((r) => cellFigure(r.cells[sc - 1])?.value ?? NaN);
  const sorted = rows
    .map((_, i) => i)
    .sort((a, b) => {
      const va = sortVal[a];
      const vb = sortVal[b];
      if (Number.isNaN(va) !== Number.isNaN(vb)) return Number.isNaN(va) ? 1 : -1;
      return (desc ? vb - va : va - vb) || a - b;
    });
  const newRank = new Array<number>(N);
  sorted.forEach((idx, k) => (newRank[idx] = k));
  let hi = rows.findIndex((r) => params.highlight?.trim() && r.name === params.highlight.trim());
  if (hi < 0) hi = sorted.find(i => Number.isFinite(sortVal[i])) ?? -1;

  // 列宽
  const fs = 17;
  const colW = head.map((h, c) => {
    const cellW = Math.max(...rows.map((r) => (c === 0 ? textW(r.name, fs) : textW(r.cells[c - 1], fs, true))));
    return Math.ceil(Math.max(textW(h, 14) + (c === sc ? 22 : 0), cellW) + (c === 0 ? 30 : 34));
  });
  const colX = colW.map((_, i) => RANK_W + colW.slice(0, i).reduce((a, b) => a + b, 0));
  const TW = RANK_W + colW.reduce((a, b) => a + b, 0);
  const rowH = N <= 4 ? 52 : N <= 6 ? 46 : 40;
  const rowY = (k: number) => k * rowH;

  const dtS = (t - tSort) * sp;
  const sorting = dtS > 0;
  const hiP = hi >= 0 ? outCubic(act(tHi, 0.5)) : 0;
  const bandP = outCubic(act(tSort, 0.4));
  const enter = act(0, 0.5);

  // 光标:提前滑到排序列表头,卡点那一刻按下
  const curFrom = tSort - 0.7 / sp;
  const curP = inOutCubic(act(curFrom, 0.7));
  const curOut = outCubic(act(tSort + 0.45, 0.35));
  const hx = colX[sc] + colW[sc] - 22;
  const hy = HEAD_H / 2;
  const cur = {
    x: lerp(hx + 70, hx, curP) + 18 * Math.sin(Math.PI * curP),
    y: lerp(hy + 150, hy, curP),
    s: 1 - 0.18 * Math.max(0, wobbleAt(dtS, 14, 7)),
    o: (t >= curFrom ? Math.min(1, act(curFrom, 0.2)) : 0) * (1 - curOut),
  };
  const press = 1 - 0.07 * wobbleAt(dtS, 16, 6);

  return (
    <NvRoot params={params} className="nv-tb">
      <NvPlate className="nv-tb-plate" style={enterStyle(enter)}>
        <NvKicker en={params.kickerEn} zh={params.kickerZh} />
        <div className="nv-tb-title">{rich(params.title)}</div>
        <div className="nv-tb-table" style={{ width: px(TW) }}>
          {/* 表头 */}
          <div className="nv-tb-head" style={{ height: px(HEAD_H), opacity: outCubic(act(tIn - 0.2, 0.4)) }}>
            <span className="nv-tb-hcell is-rank" style={{ left: 0, width: px(RANK_W) }}>
              #
            </span>
            {head.map((h, c) => {
              const isS = c === sc;
              const arrow = isS ? outBack(act(tSort, 0.4), 2) : 0;
              return (
                <span
                  key={c}
                  className={`nv-tb-hcell ${c ? "is-num" : ""} ${isS && sorting ? "is-sort" : ""}`}
                  style={{ left: px(colX[c]), width: px(colW[c]), transform: isS ? `scale(${press.toFixed(4)})` : undefined }}
                >
                  {h}
                  {isS && (
                    <i className="nv-tb-arrow" style={{ opacity: clamp01(arrow), transform: `rotate(${((1 - arrow) * -90).toFixed(1)}deg) scale(${Math.max(0, arrow).toFixed(3)})` }}>
                      {desc ? "▼" : "▲"}
                    </i>
                  )}
                </span>
              );
            })}
            {sorting && dtS < 0.6 && (
              <i
                className="nv-tb-ripple"
                style={{ left: px(hx), top: px(hy), transform: `translate(-50%, -50%) scale(${outCubic(dtS / 0.6).toFixed(3)})`, opacity: 1 - outCubic(dtS / 0.6) }}
              />
            )}
          </div>

          <div className="nv-tb-body" style={{ height: px(N * rowH) }}>
            {/* 名次槽:固定不动,行从它旁边滑过 */}
            {rows.map((_, k) => (
              <span
                key={k}
                className={`nv-tb-rank ${hiP > 0.5 && newRank[hi] === k ? "is-hi" : ""}`}
                style={{ top: px(rowY(k)), height: px(rowH), width: px(RANK_W), opacity: outCubic(act(tIn + k * 0.12, 0.3)) }}
              >
                {k + 1}
              </span>
            ))}
            {/* 斑马纹跟着槽位走,不跟着行走 —— 排完序条纹照样整齐 */}
            {rows.map((_, k) =>
              k % 2 ? <i key={k} className="nv-tb-stripe" style={{ top: px(rowY(k)), height: px(rowH), left: px(RANK_W), width: px(TW - RANK_W), opacity: outCubic(act(tIn + k * 0.12, 0.42)) }} /> : null,
            )}
            {/* 排序列的竖向光带 */}
            <i className="nv-tb-band" style={{ left: px(colX[sc]), width: px(colW[sc]), opacity: bandP, transform: `scaleY(${lerp(0.6, 1, bandP).toFixed(3)})` }} />

            {rows.map((r, i) => {
              const from = i;
              const to = newRank[i];
              const delay = 0.12 + Math.abs(to - from) * 0.03 + from * 0.02;
              const mv = sorting ? springAt(dtS - delay, 11, 5.6) : 0;
              const prog = clamp01(mv);
              const y = lerp(rowY(from), rowY(to), mv);
              const up = to < from;
              const arc = Math.sin(Math.PI * prog) * (to === from ? 0 : 1);
              const brush = outCubic(act(tIn + i * 0.12, 0.42));
              const isHi = i === hi;
              const textDim = isHi ? 1 : lerp(1, 0.58, hiP);
              const bar = isHi ? springAt((t - tHi) * sp, 15, 6) : 0;
              const style: CSSProperties = {
                top: 0,
                height: px(rowH),
                width: px(TW - RANK_W),
                left: px(RANK_W),
                transform: `translate(${px(up ? 6 * arc : -4 * arc)}, ${px(y)}) scale(${(1 + (up ? 0.025 : 0) * arc).toFixed(4)})`,
                zIndex: up ? 3 : to === from ? 2 : 1,
                boxShadow: up && arc > 0.02 ? `0 ${px(10 * arc)} ${px(22 * arc)} rgba(0,0,0,${(0.35 * arc).toFixed(3)})` : undefined,
                clipPath: brush < 1 ? `inset(0 ${((1 - brush) * 100).toFixed(2)}% 0 0)` : undefined,
              };
              return (
                <div key={i} className={`nv-tb-row ${up && arc > 0.02 ? "is-lift" : ""} ${isHi && hiP > 0 ? "is-hi" : ""}`} style={style}>
                  {isHi && hiP > 0 && <i className="nv-tb-hibg" style={{ opacity: hiP }} />}
                  {isHi && <i className="nv-tb-hibar" style={{ transform: `scaleY(${Math.max(0, bar).toFixed(3)})` }} />}
                  <span className="nv-tb-cell is-name" style={{ left: 0, width: px(colW[0]), opacity: textDim }}>
                    {r.name}
                  </span>
                  {r.cells.map((cell, c) => {
                    const col = c + 1;
                    const isS = col === sc;
                    const f = cellFigure(cell);
                    const roll = outCubic(act(tIn + i * 0.12 + 0.05 + c * 0.04, 0.7));
                    const shown = !f ? cell : f.prefix + fmtNum(f.value * roll, f.decimals, f.comma) + f.suffix;
                    const pop = isS && isHi ? 1 + 0.18 * Math.max(0, wobbleAt((t - tHi) * sp, 12, 5)) : 1;
                    return (
                      <span
                        key={c}
                        className={`nv-tb-cell is-num ${isS && sorting ? "is-sort" : ""}`}
                        style={{ left: px(colX[col] - RANK_W), width: px(colW[col]), opacity: textDim, transform: pop !== 1 ? `scale(${pop.toFixed(4)})` : undefined }}
                      >
                        {shown}
                      </span>
                    );
                  })}
                  {brush > 0 && brush < 1 && <i className="nv-tb-brush" style={{ left: `${(brush * 100).toFixed(2)}%`, opacity: Math.min(1, (1 - brush) * 5) }} />}
                </div>
              );
            })}
          </div>

          {cur.o > 0 && (
            <svg className="nv-tb-cursor" width={22} height={26} viewBox="0 0 22 26" style={{ left: px(cur.x - 3), top: px(cur.y - 2), opacity: cur.o, transform: `scale(${cur.s.toFixed(3)})` }} aria-hidden>
              <path d="M3 2 L3 20 L7.6 15.8 L10.8 23 L14 21.6 L10.9 14.6 L17 14.6 Z" />
            </svg>
          )}
        </div>
      </NvPlate>
    </NvRoot>
  );
}

export const tableSortDef: EffectDef<TableSortParams> = {
  id: "table-sort",
  vTier: "half",

  addedAt: "2026-10-23",
  name: "TableSort",
  description:
    "数据表 · 表头先亮,一道亮刷子逐行刷过去把每行写出来、数字滚到位;卡点前光标滑到排序列表头,卡点一按 —— 表头一沉一弹、箭头转进来、整列亮起光带,各行按这一列重新排位:往上走的行抬起带投影从前面越过,往下走的从后面让开,左边名次槽不动;最后目标行(指定或第一名)亮底色、侧边条弹出、排序值一跳,其余压暗",
  tags: ["逐条落位", "扫过点亮", "滚动计数"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    kickerEn: "LEADERBOARD",
    kickerZh: "数据对比",
    title: "表格排序：*换一列排名次全变*",
    header: "名称|第一列|按这列排|第三列",
    rows: "表头可改:1,280:4.2:36%|最多八行:960:6.8:52%|最多五列:1,540:3.1:28%|第一名高亮:720:8.9:61%|行会滑动:1,105:5.5:44%",
    sortCol: "按这列排",
    sortDir: "desc",
    highlight: "",
    times: "0.4|2.4|3.6",
  },
  controls: nvControls([
    { key: "kickerEn", label: "眉题英文", type: "text" },
    { key: "kickerZh", label: "眉题中文", type: "text" },
    { key: "title", label: "标题(*词* 强调)", type: "text" },
    { key: "header", label: "表头(| 分隔,第一列是名称,最多 5 列)", type: "text" },
    { key: "rows", label: "数据行(名称:各列值,| 分隔,2–8 行)", type: "text" },
    { key: "sortCol", label: "排序列(列名,或第几列数字)", type: "text" },
    {
      key: "sortDir",
      label: "排序方向",
      type: "select",
      options: [
        { label: "从大到小", value: "desc" },
        { label: "从小到大", value: "asc" },
      ],
    },
    { key: "highlight", label: "高亮行名(空 = 排完后的第一名)", type: "text" },
    { key: "times", label: "卡点秒:逐行刷入 | 点表头排序 | 高亮目标行", type: "text" },
  ]),
  Component: TableSort,
};

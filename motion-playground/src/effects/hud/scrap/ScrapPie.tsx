import { useId } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { commonValues, listNumberRows } from "../../cardNumber";
import { hasTimes, itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { clipEm, eBack, eInOut, emW, eOut, f2, flowRows, frameControls, HAND_CONTROL, HandText, KIT_CONTROLS, KIT_DEFAULTS, prog, resolveKit, ScrapBlock, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapPieParams extends Record<string, unknown> {
  hand: ScrapHand;
  items: string;
  title: string;
  note: string;
  /** 版式:整圆 / 半圆折扇 */
  layout: "disc" | "fan";
  position: "left" | "right";
  /** 逐条秒数:念到第几项才打开第几片。空 = 一口气打开 */
  times: string;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

const pol = (cx: number, cy: number, r: number, deg: number) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
function wedge(cx: number, cy: number, r: number, a0: number, a1: number) {
  if (a1 - a0 < 0.05) return "";
  const end = Math.min(a1, a0 + 359.9);
  const [x0, y0] = pol(cx, cy, r, a0), [x1, y1] = pol(cx, cy, r, end);
  return `M${f2(cx)} ${f2(cy)}L${f2(x0)} ${f2(y0)}A${r} ${r} 0 ${end - a0 > 180 ? 1 : 0} 1 ${f2(x1)} ${f2(y1)}Z`;
}

const MAX_ROWS = 6;
type PieRow = { name: string; label: string; frac: number; rest?: boolean };
/** 四舍五入成整数,合计仍是 100(最大余数法) */
function roundTo100(xs: number[]) {
  const floor = xs.map(Math.floor);
  let left = 100 - floor.reduce((a, b) => a + b, 0);
  xs.map((x, i) => [x - floor[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left-- > 0) floor[i] += 1; });
  return floor;
}
/**
 * 标注和面积必须是同一件事。写法规则(也写在控件和操作说明里):
 * - 合计不到 100:按写的画,没写到的留空白,图例多一行「其他」(只写一项时不加图例,留的空白就是另一部分);
 * - 合计 99-101:当四舍五入误差,标注照写;
 * - 合计超过 101:按真实比例换算,扇面和标注都用换算后的数(甲 80 乙 60 → 57% 43%);
 * - 带单位的(3个、20元):单位要能比,按份额画,标注照写;
 * - 读不出的数、负数、单位比不了的:不占面积,图例照抄原文,色块空心;全都这样就只画一个虚线空扇;只写一项且超过 100 也一样。
 * - 超过 6 项:后面的并成「其他 N 项」,不丢。
 */
function pieModel(items: unknown): { rows: PieRow[]; proportional: boolean; single: boolean } {
  let parsed = listNumberRows(items).map((r) => ({ name: r.label, raw: r.raw, num: r.num }));
  const vals0 = commonValues(parsed.map((r) => r.num));
  const num0 = parsed.find((r) => r.num)?.num;
  const isPct = !num0 || !num0.unit;
  let vals = vals0.map((x) => (x != null && x >= 0 ? x : null));
  let merged = 0;
  if (parsed.length > MAX_ROWS) {
    const rest = vals.slice(MAX_ROWS - 1);
    merged = rest.length;
    const sumRest = rest.reduce<number>((a, b) => a + (b ?? 0), 0);
    parsed = [...parsed.slice(0, MAX_ROWS - 1), { name: `其他 ${merged} 项`, raw: `${sumRest}${isPct ? "%" : num0?.unit ?? ""}`, num: null }];
    vals = [...vals.slice(0, MAX_ROWS - 1), sumRest];
  }
  const single = parsed.length === 1;
  const sum = vals.reduce<number>((a, b) => a + (b ?? 0), 0);
  const rawLabel = (r: { raw: string }) => r.raw;
  const pctLabel = (r: { raw: string; num: unknown }, i: number) => (vals[i] == null ? r.raw : /[%％成]/.test(r.raw) || !/\d$/.test(r.raw) ? r.raw : `${r.raw}%`);
  if (sum <= 0 || (single && isPct && sum > 100)) return { single, proportional: false, rows: parsed.map((r) => ({ name: r.name, label: r.raw, frac: 0 })) };
  if (!isPct) return { single, proportional: true, rows: parsed.map((r, i) => ({ name: r.name, label: rawLabel(r), frac: (vals[i] ?? 0) / sum })) };
  if (sum > 101) {
    const pct = roundTo100(vals.map((x) => ((x ?? 0) / sum) * 100));
    return { single, proportional: true, rows: parsed.map((r, i) => ({ name: r.name, label: vals[i] == null ? r.raw : `${pct[i]}%`, frac: (vals[i] ?? 0) / sum })) };
  }
  const base = sum >= 99 ? sum : 100;
  const rows: PieRow[] = parsed.map((r, i) => ({ name: r.name, label: pctLabel(r, i), frac: (vals[i] ?? 0) / base }));
  if (base === 100 && !single && 100 - sum >= 0.5) rows.push({ name: "其他", label: `${Math.round((100 - sum) * 10) / 10}%`, frac: (100 - sum) / 100, rest: true });
  return { single, proportional: true, rows };
}

/** 手绘饼图:像折扇一样从一根铆钉上一片片打开,每片一种印花,最大那片被抽出来一点;退场把扇子合上 */
function ScrapPie({ params, playToken }: EffectProps<ScrapPieParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const fan = params.layout === "fan";
  const right = !v && params.position !== "left";
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const { rows, proportional, single } = pieModel(params.items);
  if (!rows.length) return <ScrapStage kit={kit}><></></ScrapStage>;
  const span = fan ? 180 : 360, a0 = fan ? -180 : -90;
  const big = rows.reduce((b, r, i) => (!r.rest && r.frac > rows[b].frac ? i : b), 0);
  const INSIDE = 40; // 扇面小于这个角度,字放到饼外面
  const hasOuter = rows.some((r) => r.frac > 0 && r.frac * span < INSIDE && !(single && r.frac === 1));
  const outPad = hasOuter ? 52 : 0;

  const W = v ? 960 : 600;
  const sideBySide = v && !fan;
  const R = fan ? (v ? 290 : 262) : v ? 215 : 190;
  const pieW = R * 2 + 44 + outPad * 2, pieH = (fan ? R + 44 : R * 2 + 44) + outPad * (fan ? 1 : 2);
  const legendW = sideBySide ? W - pieW - 30 : W;
  const title = String(params.title ?? "").trim(), note = String(params.note ?? "").trim();
  const titleF = flowRows([title], W - 50, 100, 44 * ts, 28, 1.2);
  const titleRows = title ? titleF.blocks[0] : [];
  const titleH = titleRows.length ? titleRows.length * titleF.fs * 1.2 + 40 : 0;
  const noteF = flowRows([note], W - 50, 100, 38 * is, 28, 1.22);
  const noteRows = note ? noteF.blocks[0] : [];
  const noteH = noteRows.length ? noteRows.length * noteF.fs * 1.22 + 40 : 0;
  // 项多又带标题时行距收一点,不出画
  const legendRoom = sideBySide ? 9999 : stage.h - 72 - titleH - pieH - 12 - noteH;
  const rowH = Math.max(46, Math.min(58, legendRoom / rows.length));
  const legendH = rows.length * rowH;
  const H = titleH + (sideBySide ? Math.max(pieH, legendH) : pieH + 12 + legendH) + noteH;
  const X = v ? (stage.w - W) / 2 : right ? stage.w - W - 50 : 50;
  const Y = v ? Math.min(stage.h - H - 250, 1130) : Math.max(36, stage.h - H - 50);
  const cx = sideBySide ? pieW / 2 : W / 2;
  const cy = titleH + R + 22 + outPad;

  const open0 = 0.12, open1 = 1.05;
  const ex = Number.isFinite(D) ? prog(t, D - 0.34, D - 0.02) : 0;
  const timed = hasTimes(params.times);
  const OPEN = 0.42; // 逐片打开时,一片用多久
  const ats = itemTimes(params.times, rows.length, (i) => open0 + (i * (open1 - open0)) / rows.length);
  const openEnd = timed ? ats[rows.length - 1] + OPEN : open1;
  const close = 1 - eInOut(ex);
  const p = (timed ? eInOut(prog(t, ats[0], openEnd)) : eInOut(prog(t, open0, open1))) * close;
  const pop = eBack(prog(t, openEnd - 0.04, openEnd + 0.24)) * (1 - prog(ex, 0, 0.3));
  const colors = [kit.accent, kit.accent2, kit.accent3, kit.accent4, kit.accent, kit.accent2];
  const kinds = ["solid", "stripe", "dots", "cross", "dots", "solid"];
  let acc = 0;
  const wedges = rows.map((r, i) => {
    const w = r.frac * span;
    const out = { i, start: acc, w };
    acc += w;
    return out;
  });
  // 不定时:整把扇子一起开。定时:念到哪项开哪片,前面开过的不动
  let run = 0;
  const drawn = wedges.map((w) => {
    if (!timed) return { from: w.start * p, to: (w.start + w.w) * p, k: p };
    const k = eInOut(prog(t, ats[w.i], ats[w.i] + OPEN)) * close;
    const from = run;
    run += w.w * k;
    return { from, to: run, k };
  });
  const labelAt = (i: number) => (timed ? ats[i] + OPEN - 0.1 : open1 + 0.02 + i * 0.05);
  // 单项或合计不到 100 时,没写到的那部分
  const blankFrom = wedges.reduce((a, w) => a + (rows[w.i].rest ? 0 : w.w), 0);
  // 小扇面的字放饼外,同一边的上下挤开,不叠
  const outers = wedges.filter((w) => w.w > 0 && w.w < INSIDE).map((w) => {
    const mid = a0 + w.start + w.w / 2;
    const [x, y] = pol(cx, cy, R + 30, mid);
    return { i: w.i, mid, x, y, right: x >= cx };
  });
  for (const side of [true, false]) {
    const col = outers.filter((o) => o.right === side).sort((a, b) => a.y - b.y);
    col.forEach((o, j) => { if (j && o.y - col[j - 1].y < 36) o.y = col[j - 1].y + 36; });
  }
  const rivetK = eBack(prog(t, 0, 0.16)) * (1 - prog(ex, 0.8, 1));
  const lowerAt = openEnd + 0.1;
  const legendK = (i: number) => (timed ? eOut(prog(t, ats[i], ats[i] + 0.26)) : eOut(prog(t, 0.4 + i * 0.11, 0.66 + i * 0.11)));
  const legendOut = prog(ex, 0, 0.6);
  const fs = Math.max(28, Math.min(36 * is, 40, rowH - 12));

  return (
    <ScrapStage kit={kit} lands={f2(openEnd)} itemLands={ats.map((a) => a + OPEN)} className="skb-pie" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H}>
        {title && <div className="skb-slip" style={{ position: "absolute", left: 0, top: 0, fontSize: titleF.fs, opacity: t <= 0 || ex >= 1 ? 0 : 1, clipPath: `inset(-20px ${f2((1 - eOut(prog(t, 0, 0.3)) + legendOut) * 100)}% -20px 0)` }}>
          {titleRows.map((r, i) => <div key={i}>{r}</div>)}
        </div>}
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} aria-hidden>
          <defs>
            {colors.map((c, i) => (
              <pattern key={i} id={`${uid}p${i}`} width={kinds[i] === "dots" ? 18 : 16} height={kinds[i] === "dots" ? 18 : 16} patternUnits="userSpaceOnUse" patternTransform={`rotate(${kinds[i] === "solid" ? 0 : 38})`}>
                <rect width="20" height="20" fill={kinds[i] === "solid" ? c : kit.sheet} />
                {kinds[i] === "stripe" && <rect width="8" height="16" fill={c} />}
                {kinds[i] === "dots" && <circle cx="9" cy="9" r="5.2" fill={c} />}
                {kinds[i] === "cross" && <><rect width="5" height="16" fill={c} /><rect width="16" height="5" fill={c} /></>}
              </pattern>
            ))}
          </defs>
          {!proportional && <Stroke k={p} d={fan ? `M${f2(cx - R)} ${f2(cy)}A${R} ${R} 0 0 1 ${f2(cx + R)} ${f2(cy)}Z` : `M${f2(cx)} ${f2(cy - R)}A${R} ${R} 0 1 1 ${f2(cx - 0.1)} ${f2(cy - R)}Z`} style={{ fill: "none", stroke: "var(--skb-card)", strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" }} />}
          {proportional && blankFrom < span - 0.5 && <path d={wedge(cx, cy, R - 3, a0 + blankFrom * p, a0 + span * p)} fill="var(--skb-card)" stroke="var(--skb-card)" strokeWidth="6" opacity="0.72" />}
          {wedges.slice().reverse().map((w) => {
            if (rows[w.i].rest) return null; // 「其他」就是那块留白
            const isBig = w.i === big && !single;
            const mid = a0 + (drawn[w.i].from + drawn[w.i].to) / 2;
            const [dx, dy] = isBig ? pol(0, 0, 20 * pop, mid) : [0, 0];
            const d = wedge(cx + dx, cy + dy, R, a0 + drawn[w.i].from, a0 + drawn[w.i].to);
            if (!d) return null;
            return (
              <g key={w.i}>
                <path d={d} fill="var(--skb-card)" stroke="var(--skb-card)" strokeWidth="9" strokeLinejoin="round" />
                <path d={d} fill={`url(#${uid}p${w.i % 6})`} />
              </g>
            );
          })}
          {wedges.map((w) => {
            if (w.w < INSIDE || drawn[w.i].k < 0.98) return null;
            const mid = a0 + w.start + w.w / 2;
            const k = eOut(prog(t, labelAt(w.i), labelAt(w.i) + 0.22)) * (1 - prog(ex, 0, 0.2));
            const [dx, dy] = w.i === big && !single ? pol(0, 0, 20 * pop, mid) : [0, 0];
            const [x, y] = pol(cx + dx, cy + dy, R * 0.62, mid);
            const label = rows[w.i].label;
            const size = Math.min(w.i === big ? (v ? 62 : 56) : 38, (R * 0.9) / Math.max(1, emW(label) * 1.05));
            return <text key={w.i} className="skb-pie-num" x={f2(x)} y={f2(y)} fontSize={f2(size)} textAnchor="middle" dominantBaseline="central" opacity={f2(k)} fill="var(--skb-card-ink)" stroke="var(--skb-card)" strokeWidth={size * 0.26} strokeLinejoin="round" style={{ paintOrder: "stroke" }}>{label}</text>;
          })}
          {outers.map((o) => {
            if (drawn[o.i].k < 0.98) return null;
            const k = eOut(prog(t, labelAt(o.i), labelAt(o.i) + 0.22)) * (1 - prog(ex, 0, 0.2));
            const [x0, y0] = pol(cx, cy, R - 4, o.mid);
            return (
              <g key={o.i} opacity={f2(k)}>
                <path d={`M${f2(x0)} ${f2(y0)}L${f2(o.x + (o.right ? -6 : 6))} ${f2(o.y)}`} fill="none" stroke="var(--skb-card)" strokeWidth="4" strokeLinecap="round" />
                <text className="skb-pie-num" x={f2(o.x)} y={f2(o.y)} fontSize="32" textAnchor={o.right ? "start" : "end"} dominantBaseline="central" fill="var(--skb-card-ink)" stroke="var(--skb-card)" strokeWidth="9" strokeLinejoin="round" style={{ paintOrder: "stroke" }}>{rows[o.i].label}</text>
              </g>
            );
          })}
          {rivetK > 0 && <g transform={`translate(${f2(cx)} ${f2(cy)}) scale(${f2(rivetK)})`}><circle r="15" fill="var(--skb-card-ink)" /><circle r="6" cx="-3" cy="-3" fill="var(--skb-card)" /></g>}
        </svg>
        <div style={{ position: "absolute", left: sideBySide ? pieW + 30 : 0, top: sideBySide ? titleH + Math.max(0, (pieH - legendH) / 2) : titleH + pieH + 12, width: legendW }}>
          {rows.map((r, i) => {
            const label = r.label;
            const nameW = legendW - 58 - emW(label) * fs * 0.8 - 36;
            const k = legendK(i) * (1 - legendOut);
            return (
              <div key={i} className="skb-pie-row" style={{ height: rowH - 8, marginBottom: 8, fontSize: fs, opacity: k > 0 ? 1 : 0, transform: `translateX(${f2((1 - k) * (right ? 60 : -60))}px)`, clipPath: `inset(-6px ${f2((1 - k) * 100)}% -6px 0)` }}>
                <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden style={{ flex: "none" }}>{r.frac > 0 && !r.rest ? <rect width="40" height="40" fill={`url(#${uid}p${i % 6})`} /> : <rect x="3" y="3" width="34" height="34" fill={r.rest ? "var(--skb-card)" : "none"} opacity={r.rest ? 0.72 : 1} stroke="var(--skb-card-ink)" strokeWidth="3" strokeDasharray={r.rest ? undefined : "6 5"} />}</svg>
                <span className="skb-pie-name">{clipEm(r.name, nameW / (fs * 1.04))}</span>
                <b className="skb-pie-val">{label}</b>
              </div>
            );
          })}
        </div>
        {note && <div className="skb-slip" style={{ position: "absolute", left: 0, top: H - noteH + 8, fontSize: noteF.fs, opacity: t < lowerAt || legendOut >= 1 ? 0 : 1, clipPath: `inset(-20px ${f2(legendOut * 100)}% -20px 0)` }}>
          {noteRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={lowerAt + i * 0.16} step={0.025} rise={5} /></div>)}
        </div>}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapPieDef: EffectDef<ScrapPieParams> = {
  id: "scrap-pie",
  hideControls: ["kDisplay", "kTexture", "kEdge", "kTilt"],
  addedAt: "2026-11-01",
  name: "ScrapPie",
  description: "手绘饼图 · 像折扇一样从铆钉上一片片打开,每片一种印花,最大那片被抽出来,讲占比;也可换半圆折扇",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "share",
  demo: { title: "时间都去哪了" },
  defaults: { ...KIT_DEFAULTS, hand: "", items: "写稿,52|拍摄,28|剪辑,20", title: "", note: "", layout: "disc", position: "right", ...TIMES_DEFAULTS, titleSize: 100, itemSize: 100 },
  controls: [
    { key: "items", label: "各项(名称,百分比;用 | 分开,最多 6 项,多的并成其他;只写一项就是一个比例。合计不到 100 留「其他」,超过 100 按真实比例换算;写不成数字的不占面积)", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "整圆", value: "disc" }, { label: "半圆折扇", value: "fan" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    { key: "titleSize", label: "标题大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "项目字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    TIMES_CONTROL,
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapPie,
};

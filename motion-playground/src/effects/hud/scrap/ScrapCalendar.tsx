import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { commonValues, listNumberRows, withUnit } from "../../cardNumber";
import { clipEm, eBack, eIn, emW, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, holdBelowChin, KIT_CONTROLS, KIT_DEFAULTS, polyCss, prog, resolveKit, ScrapBlock, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapCalendarParams extends Record<string, unknown> {
  hand: ScrapHand;
  items: string;
  title: string;
  unit: string;
  note: string;
  /** 版式:挂历打叉 / 撕页台历 */
  layout: "wall" | "tear";
  position: "left" | "right";
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

const MAX_CELLS = 12;

/**
 * 日历划日子:挂历钉在画面上还在晃,红笔一天天打叉,叉的粗细跟当天的数走,最后一天不打叉、画圈。退场从钉子上扯下来掉走。
 * 另一版撕页台历:一页页撕掉,撕下的飞走、钉口留一圈毛茬,下面的柱子一根根记下每一页的数。
 */
function ScrapCalendar({ params, playToken }: EffectProps<ScrapCalendarParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const tear = params.layout === "tear";
  const toRight = !v && params.position === "right";
  const unit = String(params.unit ?? "").trim();
  const raw = listNumberRows(params.items);
  const nums = commonValues(raw.map((r) => r.num));
  const all = raw.map((r, i) => ({ label: r.label, str: withUnit(r.raw, r.num, unit), val: nums[i] }));
  if (!all.length) return <ScrapStage kit={kit}><></></ScrapStage>;
  const max = Math.max(...all.map((d) => Math.abs(d.val ?? 0)), 1e-6);
  const title = String(params.title ?? "").trim(), note = String(params.note ?? "").trim();
  const pen = kit.readable(kit.sheet, kit.accent, kit.sheetInk);
  const band = kit.accent, bandInk = kit.on(band);
  const areaW = v ? 960 : 540, areaH = v ? 420 : 800;
  const noteF = flowRows([note], areaW - 50, 80, 32 * is, 26, 1.22);
  const noteRows = note ? noteF.blocks[0] : [];
  const noteH = noteRows.length ? noteRows.length * noteF.fs * 1.22 + 32 : 0;
  const ex = Number.isFinite(clock.D) ? prog(clock.t, clock.D - 0.34, clock.D - 0.02) : 0;
  const pull = eIn(ex);
  const titleFor = (w: number) => flowRows([title], w, 90, 40 * ts, 28, 1.14);

  if (tear) {
    const S = v ? 390 - noteH * 0.6 : 500;
    const barsW = v ? areaW - S - 40 : S;
    // 只有一页:没有比较,不画柱子,否则一根柱子占满一大块
    const noBars = all.length < 2;
    const barsH = noBars ? 0 : v ? S - 90 : 150;
    const W = v ? (noBars ? S : areaW) : S;
    const tf = titleFor(v ? barsW - 40 : S - 40);
    const tRows = title ? tf.blocks[0] : [];
    const tH = tRows.length ? tRows.length * tf.fs * 1.14 + 28 : 0;
    const H = v ? Math.max(S, tH + barsH + 20) + noteH : S + (noBars ? 0 : 26) + barsH + tH + noteH;
    const X = v ? (stage.w - W) / 2 : toRight ? stage.w - W - 56 : 56;
    const Y = v ? 1296 : Math.max(50, 450 - H / 2);
    const n = all.length;
    const step = Math.min(0.42, 2 / Math.max(1, n));
    const doneAt = 0.3 + (n - 1) * step + 0.3;
    const t = fitClock(clock.t, clock.D, doneAt + 0.5);
    const inK = eBack(prog(t, 0, 0.28));
    const headH = S * 0.2;
    const barsX = v ? S + 40 : 0, barsY = v ? tH : S + 26 + tH;
    const page = (d: typeof all[number]) => {
      const inner = S - 44;
      const fs = Math.max(30, Math.min(S * 0.42, inner / Math.max(1, emW(d.str || d.label) * 1.02)));
      const lf = Math.max(26, Math.min(40 * is, inner / Math.max(1, emW(d.label) * 1.04)));
      return (
        <>
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: headH, background: band, color: bandInk, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--skb-display)", fontWeight: 800, fontSize: lf, whiteSpace: "nowrap" }}>{clipEm(d.label, inner / lf / 1.04)}</div>
          <div style={{ position: "absolute", left: 0, right: 0, top: headH, bottom: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--skb-num)", fontWeight: 800, fontSize: fs, color: kit.sheetInk, whiteSpace: "nowrap" }}>{d.str ? clipEm(d.str, inner / fs / 1.02) : ""}</div>
        </>
      );
    };
    const cur = Math.min(n - 1, Math.max(0, Math.floor((t - 0.3) / step) + 1));
    return (
      <ScrapStage kit={kit} lands={f2(doneAt)} className="skb-cal" style={kit.sheetVars}>
        <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} ways={v ? [] : undefined} bleed={v ? 40 : 0}>
          {title && <div className="skb-slip" style={{ position: "absolute", left: noBars && v ? S + 40 : barsX, top: v ? 0 : S + 20, fontSize: tf.fs, lineHeight: 1.14, opacity: t > 0 ? 1 - pull : 0 }}>{tRows.map((s, i) => <div key={i}>{s}</div>)}</div>}
          <div style={{ position: "absolute", left: 0, top: 0, width: S, height: S, opacity: t > 0 ? 1 : 0, transformOrigin: "50% 0", transform: `translateY(${f2((1 - inK) * (v ? 60 : -60) + pull * (stage.h - Y + 80))}px) rotate(${f2(kit.rot(toRight ? 1.5 : -1.5, 1, 2) + pull * (toRight ? 26 : -26))}deg) scale(${f2(Math.max(0.7, inK))})` }}>
            {/* 页厚:底下错开几层 */}
            {[3, 2, 1].map((o) => <div key={o} style={{ position: "absolute", left: o * 3, top: o * 5, width: S, height: S, background: "#e7e2d4", boxShadow: "0 8px 12px rgba(20,12,4,.32)" }} />)}
            <div style={{ position: "absolute", inset: 0, background: kit.sheet }}>{page(all[cur])}</div>
            {all.map((d, i) => {
              const a = 0.3 + i * step;
              const k = prog(t, a, a + 0.3);
              if (i >= n - 1 || i < cur - 1 || k >= 1 || t < a - step) return null;
              if (i !== cur - 1 && k <= 0) return null;
              const rip = eIn(k);
              return (
                <div key={i} style={{ position: "absolute", inset: 0, background: kit.sheet, transformOrigin: i % 2 ? "100% 0" : "0 0", transform: `translate(${f2(rip * (toRight ? 260 : -220))}px,${f2(rip * 220)}px) rotate(${f2(rip * (i % 2 ? -38 : 34))}deg)`, boxShadow: "0 16px 22px rgba(20,12,4,.4)", clipPath: polyCss([...kit.torn(0, 2, S, 2, 13 + i, 4, 16), [S, S], [0, S]]) }}>{page(d)}</div>
              );
            })}
            {/* 钉口:撕过的毛茬压在顶上 */}
            <div style={{ position: "absolute", left: 0, top: -12, width: S, height: 28, background: kit.accent3, boxShadow: "0 4px 7px rgba(20,12,4,.4)" }} />
          </div>
          <div style={{ position: "absolute", left: barsX, top: barsY, width: barsW, height: barsH, display: "flex", alignItems: "flex-end", gap: Math.max(2, Math.min(10, 60 / n)) }}>
            {all.map((d, i) => {
              const a = 0.3 + (i - 1) * step;
              const k = eOut(prog(t, a + 0.12, a + 0.36)) * (1 - pull);
              const h = d.val == null ? 22 : d.val === 0 ? 4 : Math.max(6, (Math.abs(d.val) / max) * (barsH - 6));
              return <div key={i} style={{ flex: 1, minWidth: 0, maxWidth: 110, height: h * k, background: i === n - 1 ? pen : d.val == null ? "transparent" : kit.sheet, border: d.val == null ? `3px dashed ${kit.sheet}` : undefined, boxSizing: "border-box", boxShadow: k > 0 ? "0 3px 5px rgba(20,12,4,.35)" : undefined }} />;
            })}
          </div>
          {note && <div className="skb-slip" style={{ position: "absolute", left: 0, top: H - noteH + 12, fontSize: noteF.fs, opacity: t >= doneAt - 0.1 ? 1 - pull : 0 }}>{noteRows.map((s, i) => <div key={i}>{s}</div>)}</div>}
        </ScrapBlock>
      </ScrapStage>
    );
  }

  // 挂历:超过 12 格时最前面的并成一格,写明几项
  const cells = all.length <= MAX_CELLS ? all : [{ label: `前 ${all.length - MAX_CELLS + 1} 项`, str: "", val: null as number | null }, ...all.slice(-(MAX_CELLS - 1))];
  const n = cells.length;
  const cols = v ? Math.min(6, Math.max(n <= 3 ? n : 3, Math.ceil(n / 2))) : n <= 3 ? n : n <= 6 ? 3 : 4;
  const rows = Math.ceil(n / cols);
  const W = areaW;
  const tf = titleFor(W - 180);
  const tRows = title ? tf.blocks[0] : [];
  const headH = Math.max(50, tRows.length * tf.fs * 1.14 + 22);
  const pagePad = 16;
  const gridH = Math.min(areaH - headH - noteH - pagePad * 2, rows * (v ? 150 : 165));
  const cellW = (W - pagePad * 2) / cols, cellH = gridH / rows;
  const pageH = headH + gridH + pagePad * 2;
  const H = pageH + noteH;
  const X = v ? (stage.w - W) / 2 : toRight ? stage.w - W - 48 : 48;
  const Y = v ? 1296 : Math.max(60, 440 - H / 2);
  const stepT = Math.min(0.2, 1.5 / n);
  const at = cells.map((_, i) => 0.36 + i * stepT);
  const doneAt = at[n - 1] + 0.42;
  const t = fitClock(clock.t, clock.D, doneAt + 0.5);
  const swing = t > 0 ? Math.exp(-t * 2.4) * Math.sin(t * 7) * 7 + Math.sin(t * 1.3) * 0.25 : 0;
  const dropK = eOut(prog(t, 0, 0.2));
  const labelFs = Math.max(26, Math.min(30 * is, 30));
  return (
    <ScrapStage kit={kit} lands={f2(doneAt)} className="skb-cal" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} ways={v ? [] : undefined} bleed={v ? 40 : 0}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: pageH, opacity: t > 0 ? 1 : 0, transformOrigin: "50% -14px", transform: `translateY(${f2((1 - dropK) * (v ? 70 : -70) + pull * (stage.h - Y + 100))}px) rotate(${f2(swing + pull * (toRight ? 20 : -20))}deg)`, filter: "drop-shadow(0 12px 14px rgba(20,12,4,.42))" }}>
          <div style={{ position: "absolute", inset: 0, background: kit.sheet, borderRadius: "var(--skb-r)", overflow: "hidden" }}>
            <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: headH, background: band, color: bandInk, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "var(--skb-display)", fontWeight: 800, fontSize: tf.fs, lineHeight: 1.14 }}>{tRows.map((s, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{s}</div>)}</div>
            {cells.map((c, i) => {
              const x = pagePad + (i % cols) * cellW, y = headH + pagePad + Math.floor(i / cols) * cellH;
              const last = i === n - 1;
              const k1 = prog(t, at[i], at[i] + stepT * 0.5), k2 = prog(t, at[i] + stepT * 0.45, at[i] + stepT * 0.95);
              const circle = prog(t, at[i], at[i] + 0.4);
              // 叉的粗细跟数走,比例从 0 算;读不出的数用最细的
              const sw = c.val == null ? 4 : 4 + (Math.abs(c.val) / max) * 11;
              const fs = Math.max(26, Math.min(cellH * 0.42, (cellW - 18) / Math.max(1, emW(c.str) * 1.04)));
              return (
                <div key={i} style={{ position: "absolute", left: x, top: y, width: cellW, height: cellH, boxSizing: "border-box", borderRight: (i + 1) % cols ? `2px solid color-mix(in srgb, ${kit.sheetInk} 22%, transparent)` : undefined, borderBottom: Math.floor(i / cols) < rows - 1 ? `2px solid color-mix(in srgb, ${kit.sheetInk} 22%, transparent)` : undefined }}>
                  <svg width={cellW} height={cellH} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} aria-hidden>
                    <g fill="none" stroke={pen} strokeLinecap="round" strokeWidth={last ? 6 : sw} opacity={last ? 1 : 0.6}>
                      {last
                        ? <Stroke k={circle} d={`M${f2(cellW * 0.56)} ${f2(cellH * 0.04)}C${f2(cellW * 1.06)} ${f2(cellH * 0.02)} ${f2(cellW * 1.04)} ${f2(cellH * 0.98)} ${f2(cellW * 0.46)} ${f2(cellH * 0.97)}C${f2(cellW * -0.06)} ${f2(cellH * 0.96)} ${f2(cellW * -0.04)} ${f2(cellH * 0.02)} ${f2(cellW * 0.66)} ${f2(cellH * 0.08)}`} />
                        : <>
                            <Stroke k={k1} d={`M${f2(cellW * 0.14)} ${f2(cellH * 0.16)}L${f2(cellW * 0.86)} ${f2(cellH * 0.86)}`} />
                            <Stroke k={k2} d={`M${f2(cellW * 0.86)} ${f2(cellH * 0.14)}L${f2(cellW * 0.14)} ${f2(cellH * 0.84)}`} />
                          </>}
                    </g>
                  </svg>
                  <div style={{ position: "absolute", left: 8, top: 4, right: 8, fontFamily: "var(--skb-hand)", fontWeight: 600, fontSize: labelFs, lineHeight: 1.2, color: kit.sheetInk, whiteSpace: "nowrap" }}>{clipEm(c.label, (cellW - 16) / labelFs / 1.04)}</div>
                  {c.str && <div style={{ position: "absolute", left: 0, right: 0, bottom: 4, textAlign: "center", fontFamily: "var(--skb-num)", fontWeight: 800, fontSize: fs, lineHeight: 1.1, color: kit.sheetInk, whiteSpace: "nowrap" }}>{clipEm(c.str, (cellW - 18) / fs / 1.04)}</div>}
                </div>
              );
            })}
          </div>
          {/* 顶上一颗钉子,整张挂在它上面晃 */}
          <div style={{ position: "absolute", left: W / 2 - 15, top: -15, width: 30, height: 30, borderRadius: "50%", background: "radial-gradient(circle at 35% 30%, #fff, #b9bec5 45%, #5e646b)", boxShadow: "0 3px 4px rgba(20,12,4,.5)" }} />
        </div>
        {note && <div className="skb-slip" style={{ position: "absolute", left: toRight ? undefined : 20, right: toRight ? 20 : undefined, top: pageH + 12, fontSize: noteF.fs, opacity: t >= doneAt - 0.1 ? 1 - pull : 0 }}>{noteRows.map((s, i) => <div key={i}>{s}</div>)}</div>}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapCalendarDef: EffectDef<ScrapCalendarParams> = {
  id: "scrap-calendar",
  hideControls: ["kTexture"],
  addedAt: "2026-11-02",
  name: "ScrapCalendar",
  description: "日历划日子 · 挂历钉着晃,红笔一天天打叉,叉的粗细跟数走,最后一天画圈,退场从钉子上扯走;也有撕页台历一版,底下柱子记每一页的数",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "trend",
  holdZone: holdBelowChin,
  demo: { title: "连续更新", unit: "条" },
  defaults: { ...KIT_DEFAULTS, hand: "", items: "周一,2|周二,3|周三,1|周四,4|周五,6|周六,5", title: "", unit: "", note: "", layout: "wall", position: "left", titleSize: 100, itemSize: 100 },
  controls: [
    { key: "items", label: "各项(标签,数值,按时间先后;用 | 分开。挂历最多 12 格,更早的并成一格)", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "挂历打叉", value: "wall" }, { label: "撕页台历", value: "tear" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    { key: "titleSize", label: "标题大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "项目字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapCalendar,
};

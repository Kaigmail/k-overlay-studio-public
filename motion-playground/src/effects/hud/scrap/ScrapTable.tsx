import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { hasTimes, itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { eIn, eInOut, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, holdBelowChin, KIT_CONTROLS, KIT_DEFAULTS, listFields, listKeep, prog, PaperFace, type PaperSkin, resolveKit, ScrapBlock, SKIN_CONTROL, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapTableParams extends Record<string, unknown> {
  hand: ScrapHand;
  items: string;
  title: string;
  note: string;
  /** 版式:一行一条 / 一列一条(横版放下方长条) */
  layout: "rows" | "columns";
  /** 表头(用 | 分开,2-4 列)。写了就是多列表:各条写「名字,第二列,第三列」,版式固定一行一条 */
  heads: string;
  /** 逐条秒数:念到哪条,尺子挪到哪条 */
  times: string;
  position: "left" | "right";
  skin: PaperSkin;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

/** 手绘表格:一把木尺压在纸上,挪一格,铅笔沿尺边拉一条线,这一格才写字,荧光笔跟着扫过;退场尺子倒着走,把表抹回去 */
function ScrapTable({ params, playToken }: EffectProps<ScrapTableParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const cols = params.layout === "columns" && (v || !params.__capBox) && !String(params.heads ?? "").trim(); // 横版长条在字幕的位置上,同屏时退回一行一条
  const right = !v && params.position !== "left";
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const heads = String(params.heads ?? "").split("|").map((x) => x.trim()).filter(Boolean).slice(0, 4);
  const multi = heads.length >= 2;
  const rows = listKeep(params.items as string, 8).map((x) => listFields(x, multi ? heads.length : 2)).map((f) => ({ name: f[0] ?? "", desc: multi ? "" : f[1] ?? "", fields: Array.from({ length: heads.length }, (_, j) => f[j] ?? "") })); // 超过 8 条,最后一行写「其余 N 条」
  const n = rows.length;
  if (!n) return <ScrapStage kit={kit}><></></ScrapStage>;
  const hasDesc = rows.some((r) => r.desc);
  const title = String(params.title ?? "").trim(), note = String(params.note ?? "").trim();
  const wideBand = cols && !v;
  const W = v ? 1000 : wideBand ? Math.min(1560, 340 * n + 200) : multi ? 240 + 210 * heads.length : 560;
  const titleF = flowRows([title], W - 80, v || wideBand ? 46 : 96, (v || wideBand ? 36 : 44) * ts, 28, 1.2);
  const titleRows = title ? titleF.blocks[0] : [];
  const titleH = titleRows.length ? titleRows.length * titleF.fs * 1.2 + 14 : 0;
  const noteF = flowRows([note], W - 90, v || wideBand ? 40 : 80, 32 * is, 26, 1.22);
  const noteRows = note ? noteF.blocks[0] : [];
  const noteH = noteRows.length ? noteRows.length * noteF.fs * 1.22 + 14 : 0;
  // 2 行时一行放大,6 行时压紧,两头都撑得住
  const rowH0 = n <= 2 ? 200 : n === 3 ? 170 : n === 4 ? 136 : n === 5 ? 112 : n === 6 ? 96 : 84;
  const headH = multi ? 58 : 0;
  const H = v ? 420 + headH : wideBand ? 320 : Math.min(800, titleH + headH + n * rowH0 + noteH + 34);
  const top = titleH + 14 + headH, bot = H - noteH - 14; // 表身
  const padX = 22, left = padX, tw = W - padX * 2, th = bot - top;
  const cellH = cols ? th : th / n, cellW = cols ? tw / n : tw;
  const nameW = hasDesc && !cols ? Math.round(cellW * (n <= 3 ? 0.42 : 0.38)) : cellW;
  const X = v || wideBand ? (stage.w - W) / 2 : right ? stage.w - W - 36 : 36;
  const Y = v ? 1296 : wideBand ? stage.h - H - 24 : Math.max(50, (stage.h - H) / 2 - 20);

  const cells = rows.map((r) => {
    if (cols) {
      const f = flowRows(r.desc ? [r.name, r.desc] : [r.name], cellW - 26, cellH - 20, (n <= 2 ? 56 : n === 3 ? 46 : 38) * is, 26, 1.22, 6);
      return { fs: f.fs, name: f.blocks[0], desc: f.blocks[1] ?? [], dfs: f.fs };
    }
    const a = flowRows([r.name], nameW - 30, cellH - 12, (n <= 2 ? 62 : n === 3 ? 52 : 42) * is, 26, 1.18);
    const b = r.desc ? flowRows([r.desc], cellW - nameW - 30, cellH - 12, (n <= 3 ? 42 : 36) * is, 26, 1.18) : null;
    return { fs: a.fs, name: a.blocks[0], desc: b?.blocks[0] ?? [], dfs: b?.fs ?? 0 };
  });

  const colW = multi ? tw / heads.length : 0;
  const fieldCells = !multi ? [] : rows.map((r) => r.fields.map((x, j) => flowRows([x], colW - 22, cellH - 12, (j ? (n <= 3 ? 38 : 32) : n <= 3 ? 44 : 36) * is, 26, 1.18)));
  const gap = Math.min(0.58, 2.2 / n);
  const openEnd = 0.34;
  const timed = hasTimes(params.times);
  const ats = itemTimes(params.times, n, (i) => openEnd + 0.26 + i * gap);
  const doneAt = ats[n - 1] + 0.42;
  const t = timed ? clock.t : fitClock(clock.t, clock.D, doneAt + 0.6);
  const ex = Number.isFinite(clock.D) ? eIn(prog(clock.t, clock.D - 0.34, clock.D - 0.02)) : 0;
  const paperK = eOut(prog(t, 0, openEnd));
  const lineAt = (i: number) => (cols ? left + (i + 1) * cellW : top + (i + 1) * cellH);
  const base = cols ? left : top;
  // 尺子:从上一条线挪到这一条线,全部写完从旁边抽走;退场倒着走回起点
  let rulerPos = base;
  for (let i = 0; i < n; i++) {
    const from = i ? lineAt(i - 1) : base;
    const k = eInOut(prog(t, ats[i] - 0.26, ats[i]));
    if (t >= ats[i] - 0.26) rulerPos = from + (lineAt(i) - from) * k;
  }
  const endPos = cols ? left + tw : top + th;
  if (ex > 0) rulerPos = endPos + (base - endPos) * ex;
  const rulerOff = eIn(prog(t, doneAt + 0.05, doneAt + 0.4)) * (1 - prog(ex, 0, 0.12));
  const rulerIn = eOut(prog(t, 0.1, openEnd));
  const cut = `calc(${f2(ex * 100)}% - ${f2((1 - ex) * 40)}px)`; // 没开始抹时多留 40px,层叠纸的底层不被裁
  const eraseCss = cols ? `inset(-40px ${cut} -40px -40px)` : `inset(-40px -40px ${cut} -40px)`;
  const curIdx = ats.reduce((a, x, i) => (t >= x ? i : a), -1);
  const lastFade = 1 - prog(t, ats[n - 1] + 1.1, ats[n - 1] + 1.5);
  const marker = kit.marker(kit.sheet, kit.sheetInk);
  const pen = { fill: "none", stroke: "var(--skb-card-ink)", strokeWidth: 4, strokeLinecap: "round" as const };

  return (
    <ScrapStage kit={kit} lands={f2(doneAt)} itemLands={ats.map((a) => a + 0.2)} className="skb-tbl" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} ways={v ? [] : undefined}>
        <div style={{ position: "absolute", inset: 0, clipPath: eraseCss }}>
          <div style={{ position: "absolute", left: 0, top: titleH ? titleH * 0.5 : 0, width: W, height: H - (titleH ? titleH * 0.5 : 0), opacity: f2(paperK), transform: `translateY(${f2((1 - paperK) * 26)}px) rotate(${f2(kit.rot(0.5, 1, 1))}deg)`, filter: "drop-shadow(0 8px 14px rgba(20, 12, 4, .36))" }}>
            <PaperFace kit={kit} skin={params.skin} w={W} h={H - (titleH ? titleH * 0.5 : 0)} seed={13} />
          </div>
          {rows.map((r, i) => {
            const a = ats[i];
            const k = eOut(prog(t, a + 0.02, a + 0.3));
            if (k <= 0) return null;
            const c = cells[i];
            const mK = eOut(prog(t, a + 0.06, a + 0.32)) * (i === curIdx ? (i === n - 1 ? lastFade : 1) : 0);
            const box = cols ? { left: left + i * cellW, top, width: cellW, height: cellH } : { left, top: top + i * cellH, width: cellW, height: cellH };
            return (
              <div key={i} style={{ position: "absolute", ...box }}>
                {mK > 0 && <i className="skb-tbl-mark" style={{ background: marker, clipPath: `inset(0 ${f2((1 - mK) * 100)}% 0 0)` }} />}
                {multi && <div className="skb-tbl-cell" style={{ flexDirection: "row", alignItems: "center", clipPath: `inset(-4px ${f2((1 - k) * 100)}% -4px -4px)` }}>
                  {r.fields.map((_, j) => <div key={j} className={j ? "skb-tbl-desc" : "skb-tbl-name"} style={{ width: colW - 22, marginRight: 22, fontSize: fieldCells[i][j].fs }}>{fieldCells[i][j].blocks[0].map((x, m) => <div key={m}>{x}</div>)}</div>)}
                </div>}
                {!multi && <div className="skb-tbl-cell" style={{ flexDirection: cols ? "column" : "row", alignItems: cols ? "flex-start" : "center", clipPath: `inset(-4px ${f2((1 - k) * 100)}% -4px -4px)` }}>
                  <div className="skb-tbl-name" style={{ width: cols ? "100%" : nameW - 24, fontSize: c.fs }}>{c.name.map((x, j) => <div key={j}>{x}</div>)}</div>
                  {r.desc && <div className="skb-tbl-desc" style={{ width: cols ? "100%" : cellW - nameW - 26, marginLeft: cols ? 0 : 26, marginTop: cols ? 6 : 0, fontSize: c.dfs }}>{c.desc.map((x, j) => <div key={j}>{x}</div>)}</div>}
                </div>}
              </div>
            );
          })}
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} aria-hidden>
            <Stroke k={eOut(prog(t, 0.14, 0.42))} d={cols ? `M${left} ${f2(top)}C${f2(left + 4)} ${f2(top + th * 0.4)} ${f2(left - 3)} ${f2(top + th * 0.7)} ${left} ${f2(bot)}` : `M${left} ${f2(top)}C${f2(left + tw * 0.4)} ${f2(top + 4)} ${f2(left + tw * 0.7)} ${f2(top - 3)} ${f2(left + tw)} ${f2(top)}`} style={pen} />
            {rows.map((_, i) => {
              const k = eOut(prog(t, ats[i] - 0.02, ats[i] + 0.2));
              const p = lineAt(i);
              return <Stroke key={i} k={k} d={cols ? `M${f2(p)} ${f2(top)}C${f2(p + 3)} ${f2(top + th * 0.4)} ${f2(p - 3)} ${f2(top + th * 0.7)} ${f2(p)} ${f2(bot)}` : `M${left} ${f2(p)}C${f2(left + tw * 0.4)} ${f2(p + 3)} ${f2(left + tw * 0.7)} ${f2(p - 3)} ${f2(left + tw)} ${f2(p)}`} style={pen} />;
            })}
            {multi && heads.slice(1).map((_, j) => <Stroke key={j} k={eOut(prog(t, 0.14, 0.42))} d={`M${f2(left + (j + 1) * colW - 11)} ${f2(top - headH)}L${f2(left + (j + 1) * colW - 11)} ${f2(bot)}`} style={{ fill: "none", stroke: "var(--skb-card-ink)", strokeWidth: 3, strokeLinecap: "round" }} />)}
            {hasDesc && !cols && <Stroke k={eOut(prog(t, ats[0], ats[n - 1] + 0.2))} d={`M${left + nameW} ${f2(top)}C${left + nameW + 3} ${f2(top + th * 0.4)} ${left + nameW - 3} ${f2(top + th * 0.7)} ${left + nameW} ${f2(bot)}`} style={{ ...pen, strokeWidth: 3 }} />}
          </svg>
          {multi && <div style={{ position: "absolute", left, top: top - headH, width: tw, height: headH, display: "flex", alignItems: "center", opacity: f2(eOut(prog(t, 0.1, 0.34))) }}>
            {heads.map((h, j) => <div key={j} style={{ width: colW - 22, marginRight: 22, paddingLeft: 11, fontFamily: "var(--skb-display)", fontWeight: 900, fontSize: Math.max(26, 30 * is), color: "var(--skb-acc)", whiteSpace: "nowrap", overflow: "hidden" }}>{h}</div>)}
          </div>}
          {titleRows.length > 0 && <div className="skb-slip" style={{ position: "absolute", left: 24, top: 0, fontSize: titleF.fs, lineHeight: 1.2, padding: "2px 18px 5px", background: "var(--skb-card-ink)", color: "var(--skb-card)", opacity: f2(paperK), transform: `rotate(${f2(kit.rot(-1, 3, 1))}deg)` }}>
            {titleRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={0.06} step={0.02} rise={4} /></div>)}
          </div>}
          {noteRows.length > 0 && <div className="skb-tbl-note" style={{ left: padX + 6, top: bot + 4, fontSize: noteF.fs, opacity: t < doneAt ? 0 : 1 }}>
            {noteRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={doneAt + i * 0.14} step={0.025} rise={4} /></div>)}
          </div>}
        </div>
        {rulerOff < 1 && rulerIn > 0 && (
          <div className="skb-tbl-ruler" data-cols={cols ? "1" : undefined} style={cols
            ? { left: rulerPos, top: -22 - (1 - rulerIn) * 40 + rulerOff * (stage.h - Y + 60), height: H + 44, opacity: f2(rulerIn), transform: `rotate(${f2(kit.rot(0.3, 5, 0.4))}deg)` }
            : { top: rulerPos, left: -22 + (1 - rulerIn) * 60 + rulerOff * (right ? 1 : -1) * (W + 200), width: W + 44, opacity: f2(rulerIn), transform: `rotate(${f2(kit.rot(-0.3, 5, 0.4))}deg)` }} />
        )}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapTableDef: EffectDef<ScrapTableParams> = {
  id: "scrap-table",
  hideControls: ["kTexture"],
  addedAt: "2026-11-02",
  name: "ScrapTable",
  description: "手绘表格 · 一把木尺压在纸上,挪一格拉一条线,这一格才写字,荧光笔跟着扫过;退场尺子倒着走把表抹掉;一行一条、一列一条两版,2-6 条行高自动撑满",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "points",
  demo: { title: "这几点放一起看" },
  holdZone: holdBelowChin,
  defaults: { ...KIT_DEFAULTS, hand: "", items: "第一点,一句说明|第二点,一句说明|第三点,一句说明", title: "", note: "", layout: "rows", heads: "", position: "right", skin: "layer", ...TIMES_DEFAULTS, titleSize: 100, itemSize: 100 },
  controls: [
    { key: "items", label: "各条(要点,说明;用 | 分开,最多 6 条,多的并进最后一条)", type: "text" },
    { key: "heads", label: "表头(用 | 分开,2-4 列;写了就是多列表,各条按列写,用逗号分开)", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "一行一条", value: "rows" }, { label: "一列一条", value: "columns" }] },
    { key: "position", label: "放哪边(横版一行一条)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    TIMES_CONTROL,
    { key: "titleSize", label: "标题大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "表格字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    SKIN_CONTROL,
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapTable,
};

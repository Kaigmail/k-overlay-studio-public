import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { listNumberRows, parseCardNumber, type CardNumber } from "../../cardNumber";
import { hasTimes, itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { eBack, eIn, emW, f2, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, holdBelowChin, KIT_CONTROLS, KIT_DEFAULTS, prog, resolveKit, ScrapBlock, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapProgressParams extends Record<string, unknown> {
  hand: ScrapHand;
  items: string;
  title: string;
  note: string;
  /** 版式:一排十格 / 十乘十百格 */
  layout: "strip" | "waffle";
  position: "left" | "right";
  /** 逐条秒数:念到第几项才开始涂。空 = 依次涂 */
  times: string;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

const MAX = 4;
/** 读出百分比:写 62%、62、六成都算;带别的单位(3 天)不是比例,按没有数画 */
const pctOf = (n: CardNumber | null) => (n && (n.percent || !n.unit) ? n.value : null);

/** 一格的排线:来回涂,涂到 frac 那么宽为止。比例和标注严格一致,62% 就是 6 格加第 7 格涂两成 */
function hatch(s: number, frac: number, seedShift: number) {
  const zigs = Math.max(2, Math.round((s * frac) / 7));
  let d = `M3 ${f2(s - 3)}`;
  for (let i = 1; i <= zigs; i++) {
    const x = 3 + ((s * frac - 6) * i) / zigs;
    d += `L${f2(Math.max(3, x - s * 0.1))} ${f2(i % 2 ? 3 + seedShift : s - 3 - seedShift)}`;
    d += `L${f2(x)} ${f2(i % 2 ? s - 3 : 3)}`;
  }
  return d;
}

/**
 * 手绘进度条:没有整张纸,一格一张小方纸贴在画面上,一支铅笔过去真的来回排线涂满。
 * 涂到比例那一格只涂到该涂的宽度,写上大数字。退场时小方纸从后往前一张张掉下去。
 */
function ScrapProgress({ params, playToken }: EffectProps<ScrapProgressParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const waffle = params.layout === "waffle";
  const toRight = !v && params.position === "right";
  const raw = listNumberRows(params.items);
  const shown = raw.length <= MAX ? raw : [...raw.slice(0, MAX - 1), (() => {
    const rest = raw.slice(MAX - 1), ok = rest.map((r) => pctOf(r.num));
    const sum = ok.every((x) => x != null) ? ok.reduce<number>((a, b) => a + (b as number), 0) : null;
    return { label: `其他 ${rest.length} 项`, raw: sum == null ? "" : `${Math.round(sum * 10) / 10}%`, num: sum == null ? null : parseCardNumber(`${sum}%`) };
  })()];
  if (!shown.length) return <ScrapStage kit={kit}><></></ScrapStage>;
  const data = shown.map((r) => {
    const pct = pctOf(r.num);
    const label = r.raw || (pct == null ? "" : "");
    const text = pct != null && !r.num!.percent ? `${label}%` : label;
    return { name: r.label, pct, text };
  });
  const title = String(params.title ?? "").trim(), note = String(params.note ?? "").trim();
  const areaW = v ? 980 : 540;
  const titleF = flowRows([title], areaW - 50, v ? 50 : 100, 42 * ts, 28, 1.2);
  const titleRows = title ? titleF.blocks[0] : [];
  const titleH = titleRows.length ? titleRows.length * titleF.fs * 1.2 + 34 : 0;
  const noteF = flowRows([note], areaW - 50, v ? 44 : 90, 34 * is, 26, 1.22);
  const noteRows = note ? noteF.blocks[0] : [];
  const noteH = noteRows.length ? noteRows.length * noteF.fs * 1.22 + 34 : 0;
  const areaH = (v ? 412 : 780) - titleH - noteH;
  const n = data.length;

  // 每一组:cols×rows 格,格子大小按画面算
  // 横版地方窄:一两项时两排五格,格子才够大看得出排线
  const cols = !waffle && !v && n <= 2 ? 5 : 10, rows = waffle ? 10 : cols === 5 ? 2 : 1;
  const across = waffle ? (v ? n : n > 2 ? 2 : 1) : 1;
  const down = Math.ceil(n / across);
  const groupW = (areaW - (across - 1) * 28) / across;
  // 竖版百格一排几组时格子窄,名字和数上下摆
  const stack = waffle && v && n >= 3;
  // 竖版百格一两组:字放在格子旁边,整个高度都给格子,格子才看得清
  const beside = waffle && v && n <= 2;
  const numFs = stack ? 34 : beside ? 72 : waffle ? 44 : v ? (n > 2 ? 40 : 60) : n > 2 ? 44 : 68;
  const nameRow = beside ? 0 : stack ? numFs + 74 : numFs + 10;
  const groupH = (areaH - (down - 1) * 16) / down;
  const gap = waffle ? 3 : 7;
  const numW = waffle ? 0 : 0;
  const cell = waffle
    ? Math.floor(Math.min((groupW - gap * 9) / cols, (groupH - nameRow - 8) / rows - gap))
    : Math.floor(Math.min((groupW - numW - gap * (cols - 1)) / cols, Math.max(26, (groupH - nameRow - 8 - gap * (rows - 1)) / rows)));
  const pitch = cell + gap;
  const gridW = pitch * cols - gap, gridH = pitch * rows - gap;
  const unitH = nameRow + gridH + 8;
  const unitW = beside ? groupW : gridW;
  const W = waffle ? across * unitW + (across - 1) * 28 : gridW;
  const contentH = down * unitH + (down - 1) * 16;
  const H = titleH + contentH + noteH;
  const X = v ? (stage.w - W) / 2 : toRight ? stage.w - W - 56 : 56;
  const Y = v ? 1296 : Math.max(60, 440 - H / 2);

  const slipX = v ? 50 - X : 0; // 格子窄时纸条按画面算,不跟着块缩进
  const cellT = waffle ? 0.016 : 0.1;
  let cursor = 0.3;
  const groups = data.map((d, gi) => {
    const fill = d.pct == null ? 0 : Math.max(0, Math.min(100, d.pct)) / 100 * cols * rows;
    const dur = Math.min(2.4 / data.length, Math.max(0.2, Math.ceil(fill) * cellT));
    const at = cursor;
    cursor += dur + 0.14;
    return { ...d, gi, fill, at, dur, ox: (gi % across) * (unitW + 28), oy: titleH + Math.floor(gi / across) * (unitH + 16) };
  });
  // 定时:每项按念到的秒开始涂,涂的时长不变
  const timed = hasTimes(params.times);
  const ats = itemTimes(params.times, groups.length, (i) => groups[i].at);
  if (timed) groups.forEach((g, i) => { g.at = ats[i]; });
  const doneAt = timed ? groups[groups.length - 1].at + groups[groups.length - 1].dur + 0.2 : cursor + 0.2;
  const t = timed ? clock.t : fitClock(clock.t, clock.D, doneAt + 0.6);
  const ex = Number.isFinite(clock.D) ? prog(clock.t, clock.D - 0.36, clock.D - 0.02) : 0;
  const colors = [kit.accent, kit.accent3, kit.accent4, kit.accent2];
  const textOut = 1 - prog(ex, 0, 0.3);

  return (
    <ScrapStage kit={kit} lands={f2(doneAt)} itemLands={groups.map((g) => g.at + g.dur)} className="skb-prg" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} ways={v ? [] : undefined}>
        {title && <div className="skb-slip" style={{ position: "absolute", left: slipX, top: 0, fontSize: titleF.fs, opacity: t > 0 ? textOut : 0, transform: `rotate(${f2(kit.rot(-1, 9, 1.2))}deg)` }}>{titleRows.map((s, i) => <div key={i}><HandText text={s} t={t} at={0.02} step={0.02} rise={5} /></div>)}</div>}
        {groups.map((g) => {
          const col = kit.readable(kit.sheet, colors[g.gi % 4], kit.sheetInk);
          const num = g.text;
          // 名字先折行再缩字:窄格子上下摆时给两行
          const nameRoom = beside ? groupW - gridW - 50 : stack ? gridW - 28 : gridW - (emW(num) * numFs + 40);
          const nameFlow = flowRows([g.name], Math.max(80, nameRoom), beside ? 220 : stack ? 74 : nameRow, (beside ? 40 : 32) * is, 26, 1.14);
          const tipCell = Math.min(cols * rows - 1, Math.floor(g.fill * prog(t, g.at, g.at + g.dur)));
          const penK = prog(t, g.at, g.at + g.dur);
          const penOn = penK > 0 && penK < 1 && g.fill > 0;
          const cellFrac = g.fill * penK - tipCell;
          const penX = (tipCell % cols) * pitch + cell * cellFrac, penY = Math.floor(tipCell / cols) * pitch + cell * (0.5 + 0.42 * Math.sin(t * 46));
          const numK = eBack(prog(t, g.at + g.dur, g.at + g.dur + 0.24));
          return (
            <div key={g.gi} style={{ position: "absolute", left: g.ox, top: g.oy, width: gridW, height: unitH }}>
              <div style={beside ? { position: "absolute", left: gridW + 24, right: -(groupW - gridW), top: 8, height: gridH, display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "center", gap: 14, opacity: t > 0 ? textOut : 0 } : { position: "absolute", left: 0, right: 0, top: 0, height: nameRow, display: "flex", flexDirection: stack ? "column" : "row", alignItems: stack ? "flex-start" : "center", justifyContent: "space-between", opacity: t > 0 ? textOut : 0 }}>
                {g.name ? <span className="skb-slip" style={{ fontSize: nameFlow.fs, padding: "2px 14px", lineHeight: 1.14 }}>{(nameFlow.blocks[0] ?? []).map((s, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{s}</div>)}</span> : <span />}
                {num && <span className="skb-slip" style={{ fontFamily: "var(--skb-num)", fontWeight: 800, fontSize: numFs, padding: "0 14px", lineHeight: `${numFs + 6}px`, color: col, transformOrigin: "100% 50%", transform: `scale(${f2(Math.max(0, numK))}) rotate(${f2(kit.rot(-3, g.gi + 4, 2))}deg)`, whiteSpace: "nowrap" }}>{num}</span>}
              </div>
              {Array.from({ length: cols * rows }, (_, c) => {
                const x = (c % cols) * pitch, y = nameRow + 8 + Math.floor(c / cols) * pitch;
                const inK = eBack(prog(t, g.gi * 0.08 + c * (waffle ? 0.002 : 0.016), g.gi * 0.08 + c * (waffle ? 0.002 : 0.016) + 0.2));
                const order = cols * rows - 1 - c;
                const outK = eIn(prog(ex, (order / (cols * rows)) * 0.6, (order / (cols * rows)) * 0.6 + 0.4));
                const frac = Math.max(0, Math.min(1, g.fill - c));
                const k = g.pct == null || frac <= 0 ? 0 : prog(t, g.at + (c / Math.max(1, g.fill)) * g.dur, g.at + ((c + frac) / Math.max(1, g.fill)) * g.dur);
                return (
                  <div key={c} style={{ position: "absolute", left: x, top: y, width: cell, height: cell, background: kit.sheet, opacity: inK > 0 && outK < 1 ? 1 : 0, boxShadow: waffle ? "0 1px 2px rgba(20,12,4,.32)" : "0 3px 6px rgba(20,12,4,.34)", border: g.pct == null ? `3px dashed ${kit.sheetInk}` : undefined, boxSizing: "border-box", transform: `translateY(${f2(outK * 240)}px) rotate(${f2(kit.rot(waffle ? 0 : (kit.rnd(c + 1) - 0.5) * 2.6, c, waffle ? 0 : 1) + outK * (c % 2 ? 40 : -40))}deg) scale(${f2(inK)})` }}>
                    {/* 百格的格子小,排线会糊成一片:涂实色,留一道斜的铅笔痕 */}
                    {frac > 0 && waffle && k > 0 && <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${f2(frac * k * 100)}%`, background: col, backgroundImage: "linear-gradient(135deg, transparent 44%, rgba(255,255,255,.14) 44%, rgba(255,255,255,.14) 56%, transparent 56%)" }} />}
                    {frac > 0 && !waffle && <svg width={cell} height={cell} style={{ position: "absolute", left: 0, top: 0 }} aria-hidden><Stroke k={k} d={hatch(cell, frac, kit.rnd(c) * 3)} style={{ fill: "none", stroke: col, strokeWidth: 4.2, strokeLinecap: "round", strokeLinejoin: "round" }} /></svg>}
                  </div>
                );
              })}
              {penOn && (
                <svg width={150} height={150} style={{ position: "absolute", left: penX, top: nameRow + 8 + penY - 150, overflow: "visible", filter: "drop-shadow(3px 5px 4px rgba(20,12,4,.4))" }} aria-hidden>
                  <g transform="translate(0 150) rotate(-52)">
                    <path d="M0 0L26 -9V9Z" fill="#e8cda4" /><path d="M0 0L9 -3V3Z" fill="#2b261e" />
                    <rect x="26" y="-9" width="118" height="18" fill={colors[g.gi % 4]} /><rect x="144" y="-9" width="14" height="18" fill="#b9bec5" /><rect x="158" y="-9" width="16" height="18" rx="4" fill="#e58f93" />
                  </g>
                </svg>
              )}
            </div>
          );
        })}
        {note && <div className="skb-slip" style={{ position: "absolute", left: slipX, top: titleH + contentH + 14, fontSize: noteF.fs, opacity: t >= doneAt - 0.2 ? textOut : 0, transform: `rotate(${f2(kit.rot(0.8, 8, 1))}deg)` }}>{noteRows.map((s, i) => <div key={i}><HandText text={s} t={t} at={doneAt - 0.2 + i * 0.1} step={0.02} rise={5} /></div>)}</div>}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapProgressDef: EffectDef<ScrapProgressParams> = {
  id: "scrap-progress",
  hideControls: ["kDisplay", "kTexture", "kEdge"],
  addedAt: "2026-11-02",
  name: "ScrapProgress",
  description: "手绘进度条 · 每格一张小方纸,铅笔来回排线涂到比例那一格,涂多少就是多少,退场方纸一张张掉;也有十乘十百格一版",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "share",
  holdZone: holdBelowChin,
  demo: { title: "这个月进度" },
  defaults: { ...KIT_DEFAULTS, hand: "", items: "已完成,62%", title: "", note: "", layout: "strip", position: "left", ...TIMES_DEFAULTS, titleSize: 100, itemSize: 100 },
  controls: [
    { key: "items", label: "各项(名称,百分比;用 | 分开,最多 4 项,多的并成其他;写不成比例的只画空格不涂)", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "一排十格", value: "strip" }, { label: "十乘十百格", value: "waffle" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    { key: "titleSize", label: "标题大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "项目字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    TIMES_CONTROL,
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapProgress,
};

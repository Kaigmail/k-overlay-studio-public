import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { commonValues, listNumberRows, withUnit } from "../../cardNumber";
import { clipEm, eBack, eIn, eInOut, emW, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, holdBelowChin, KIT_CONTROLS, KIT_DEFAULTS, prog, resolveKit, ScrapBlock, ScrapStage, sideFlip, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapRankParams extends Record<string, unknown> {
  hand: ScrapHand;
  items: string;
  title: string;
  unit: string;
  note: string;
  /** 版式:榜单 / 领奖台 */
  layout: "list" | "podium";
  position: "left" | "right";
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

const FOIL = [["#fff3b0", "#d9a520", "#fff8d6", "#b8860b"], ["#f4f6f8", "#a8b0b8", "#ffffff", "#7f8891"], ["#f6d0a8", "#b87333", "#ffe6cc", "#8b5a2b"]];
const starPath = (r: number) => Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? r * 0.5 : r;
  return `${i ? "L" : "M"}${f2(Math.cos(a) * q)} ${f2(Math.sin(a) * q)}`;
}).join("") + "Z";
/** 烫金星星贴纸:白边 + 按角度切开的金属面,不用滤镜 */
function Star({ r, tier, id }: { r: number; tier: number; id: string }) {
  const c = FOIL[tier];
  return (
    <svg width={r * 2.4} height={r * 2.4} viewBox={`${-r * 1.2} ${-r * 1.2} ${r * 2.4} ${r * 2.4}`} style={{ display: "block", overflow: "visible" }} aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={c[0]} /><stop offset="0.42" stopColor={c[1]} /><stop offset="0.58" stopColor={c[2]} /><stop offset="1" stopColor={c[3]} /></linearGradient></defs>
      <path d={starPath(r)} fill="#fff" stroke="#fff" strokeWidth={r * 0.26} strokeLinejoin="round" style={{ filter: "drop-shadow(0 4px 4px rgba(20,12,4,.45))" }} />
      <path d={starPath(r)} fill={`url(#${id})`} stroke={c[3]} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * 手写排行:榜从最后一名开始揭,每来一名把下面的全往下挤一格,第一名压轴。
 * 名次是手写大字,前三拍烫金星星贴纸,金银铜一眼分得出。也有领奖台一版。
 */
function ScrapRank({ params, playToken }: EffectProps<ScrapRankParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const podium = params.layout === "podium";
  const wantRight = !v && params.position === "right";
  const unit = String(params.unit ?? "").trim();
  const raw = listNumberRows(params.items);
  const vals = commonValues(raw.map((r) => r.num));
  // 有数的按大小排,并列同名次;读不出的数排在后面,照写的顺序,不给名次。一个都比不了就照写的顺序
  const sortable = vals.some((x) => x != null);
  const order = raw.map((r, i) => ({ name: r.label, str: withUnit(r.raw, r.num, unit), val: vals[i] })).map((r, i) => ({ ...r, i })).sort((a, b) => {
    if (!sortable) return a.i - b.i;
    if (a.val == null || b.val == null) return a.val == null && b.val == null ? a.i - b.i : a.val == null ? 1 : -1;
    return b.val - a.val || a.i - b.i;
  });
  if (!order.length) return <ScrapStage kit={kit}><></></ScrapStage>;
  const ranked = order.map((r, i) => ({ ...r, rank: sortable && r.val == null ? 0 : sortable && i > 0 && r.val === order[i - 1].val ? -1 : i + 1 }));
  ranked.forEach((r, i) => { if (r.rank < 0) r.rank = ranked[i - 1].rank; });

  const title = String(params.title ?? "").trim(), note = String(params.note ?? "").trim();
  const areaW = v ? 980 : 540;
  const titleF = flowRows([title], areaW - 50, v ? 50 : 100, 42 * ts, 28, 1.2);
  const titleRows = title ? titleF.blocks[0] : [];
  const titleH = titleRows.length ? titleRows.length * titleF.fs * 1.2 + 34 : 0;
  const noteF = flowRows([note], areaW - 50, v ? 44 : 90, 34 * is, 26, 1.22);
  const noteRows = note ? noteF.blocks[0] : [];
  const noteH = noteRows.length ? noteRows.length * noteF.fs * 1.22 + 34 : 0;
  const areaH = (v ? 420 : 820) - titleH - noteH;
  const colors = [kit.accent, kit.accent3, kit.accent4];

  if (podium) {
    const toRight = wantRight;
    const top = ranked.slice(0, 3);
    const rest = ranked.slice(3);
    const maxRest = v ? 5 : 3;
    const restRows = rest.length <= maxRest ? rest : [...rest.slice(0, maxRest - 1), { name: `其余 ${rest.length - maxRest + 1} 项`, str: "", rank: 0, val: null, i: 99 }];
    const podW = v ? (restRows.length ? 560 : 900) : 540;
    const colW = podW / 3;
    const restH = v || !restRows.length ? 0 : restRows.length * 56 + 14;
    const stageH = areaH - restH;
    const unitTop = 112; // 名字和星星占的高度
    const heights = [stageH - unitTop, (stageH - unitTop) * 0.72, (stageH - unitTop) * 0.5];
    const slotX = top.length === 1 ? [colW] : top.length === 2 ? [colW * 0.5, colW * 1.5] : [colW, 0, colW * 2];
    const W = v ? areaW : areaW;
    const H = titleH + stageH + restH + noteH;
    const X = v ? 50 : toRight ? stage.w - W - 48 : 48;
    const Y = v ? 1296 : Math.max(60, 460 - H / 2);
    const seq = top.map((_, i) => 0.14 + (top.length - 1 - i) * 0.34);
    const doneAt = 0.14 + top.length * 0.34 + restRows.length * 0.08 + 0.3;
    const t = fitClock(clock.t, clock.D, doneAt + 0.6);
    const ex = Number.isFinite(clock.D) ? prog(clock.t, clock.D - 0.34, clock.D - 0.02) : 0;
    const groundY = titleH + stageH;
    const textOut = 1 - prog(ex, 0, 0.3);
    return (
      <ScrapStage kit={kit} lands={f2(seq[0] + 0.3)} className="skb-rnk" style={kit.sheetVars}>
        <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} ways={v ? [] : undefined}>
          {title && <div className="skb-slip" style={{ position: "absolute", left: 0, top: 0, fontSize: titleF.fs, opacity: t > 0 ? textOut : 0 }}>{titleRows.map((s, i) => <div key={i}>{s}</div>)}</div>}
          {top.map((r, i) => {
            // 柱高跟名次走:并列的一样高。没有名次(读不出数)的矮一截
            const h = r.rank ? heights[r.rank - 1] ?? heights[2] : heights[2] * 0.6;
            const a = seq[i];
            const k = eBack(prog(t, a, a + 0.32)) * (1 - eIn(prog(ex, 0.1 * i, 0.1 * i + 0.8)));
            const starK = eBack(prog(t, a + 0.22, a + 0.46));
            const col = r.rank ? colors[Math.min(2, r.rank - 1)] : kit.sheet;
            const nameF = flowRows([r.name], colW - 18, 66, 34 * is, 26, 1.14);
            const lines = nameF.blocks[0] ?? [];
            const colH = h * Math.max(0, k);
            return (
              <div key={i} style={{ position: "absolute", left: slotX[i], top: 0, width: colW - 8, height: groundY }}>
                <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: colH, background: col, color: kit.on(col), clipPath: "polygon(0 0,100% 0,100% 100%,0 100%)", overflow: "hidden", boxShadow: "inset 0 14px 0 rgba(255,255,255,.14)" }}>
                  <div style={{ position: "absolute", left: 0, right: 0, top: Math.max(8, Math.min(58, h - 40 - Math.max(30, Math.min(92, h * 0.36)))), textAlign: "center", fontFamily: "var(--skb-hand)", fontWeight: 800, fontSize: Math.max(30, Math.min(92, h * 0.36)), lineHeight: 1.05 }}>{r.rank || "–"}</div>
                  {r.str && <div style={{ position: "absolute", left: 0, right: 0, bottom: 6, textAlign: "center", fontFamily: "var(--skb-num)", fontWeight: 700, whiteSpace: "nowrap", fontSize: Math.max(26, Math.min(34, (colW - 20) / Math.max(1, emW(r.str) * 1.04))) }}>{clipEm(r.str, (colW - 20) / 26 / 1.04)}</div>}
                </div>
                <div className="skb-slip" style={{ position: "absolute", left: "50%", bottom: colH + 8, maxWidth: colW - 8, padding: "2px 8px", fontSize: nameF.fs, lineHeight: 1.14, textAlign: "center", opacity: k > 0.3 ? textOut : 0, transform: "translateX(-50%)" }}>{lines.map((s, j) => <div key={j}>{s}</div>)}</div>
                {r.rank > 0 && <div style={{ position: "absolute", left: colW / 2 - 4, bottom: colH - 16, width: 0, height: 0 }}>
                  <div style={{ position: "absolute", transform: `translate(-50%,-50%) rotate(${f2(kit.rot(-12 + i * 12, i + 5, 6))}deg) scale(${f2(Math.max(0, starK) * (i === 0 ? 1 : 0.86) * (1 - eIn(ex)))})` }}><Star r={r.rank === 1 ? 34 : 28} tier={Math.min(2, r.rank - 1)} id={`skb-rnk-p${i}`} /></div>
                </div>}
              </div>
            );
          })}
          {restRows.length > 0 && <div style={{ position: "absolute", left: v ? 590 : 0, top: v ? titleH + 8 : groundY + 14, width: v ? areaW - 590 : areaW, opacity: textOut }}>
            {restRows.map((r, i) => {
              const k = eOut(prog(t, 0.2 + top.length * 0.34 + i * 0.08, 0.2 + top.length * 0.34 + i * 0.08 + 0.22));
              const w = v ? areaW - 590 : areaW;
              return <div key={i} className="skb-slip" style={{ display: "flex", justifyContent: "space-between", gap: 10, width: "100%", marginBottom: 8, padding: "4px 14px", fontSize: 28, opacity: k, transform: `translateX(${f2((1 - k) * (toRight ? 60 : -60))}px)` }}>
                <span>{r.rank ? `${r.rank}. ` : ""}{clipEm(r.name, (w - 60 - emW(r.str) * 28 - 56) / 28 / 1.04)}</span><span>{r.str}</span>
              </div>;
            })}
          </div>}
          {note && <div className="skb-slip" style={{ position: "absolute", left: 0, top: titleH + stageH + restH + 14, fontSize: noteF.fs, opacity: t >= doneAt - 0.2 ? textOut : 0 }}>{noteRows.map((s, i) => <div key={i}><HandText text={s} t={t} at={doneAt - 0.2} step={0.02} rise={5} /></div>)}</div>}
        </ScrapBlock>
      </ScrapStage>
    );
  }

  // 榜单
  const maxRows = Math.max(2, Math.min(v ? 6 : 8, Math.floor(areaH / 44)));
  const list = ranked.length <= maxRows ? ranked : [...ranked.slice(0, maxRows - 1), { name: `其余 ${ranked.length - maxRows + 1} 项`, str: "", rank: 0, val: null, i: 99 }];
  const n = list.length;
  const rowH = Math.min(v ? 84 : 112, Math.floor(areaH / n));
  const fs = Math.max(26, Math.min(rowH * 0.46 * is, 46));
  const W = areaW;
  const H = titleH + n * rowH + noteH;
  const Y = v ? 1296 : Math.max(60, 450 - H / 2);
  // 贴边的版式被运镜窗压住就换到另一边,不在这边缩成一小块
  const side = sideFlip(params, wantRight, (r) => ({ x: r ? stage.w - W : 0, y: Y, w: W, h: H }));
  const toRight = !v && side.v;
  const X = v ? 50 : toRight ? stage.w - W : 0;
  const step = Math.min(0.3, 1.5 / n);
  // 从最后一名往前揭:第 i 名的到场时刻
  const at = list.map((_, i) => 0.1 + (n - 1 - i) * step);
  const doneAt = at[0] + 0.5;
  const t = fitClock(clock.t, clock.D, doneAt + 0.6);
  const ex = Number.isFinite(clock.D) ? prog(clock.t, clock.D - 0.34, clock.D - 0.02) : 0;
  const textOut = 1 - prog(ex, 0, 0.3);
  const collapse = eInOut(prog(ex, 0, 0.6));
  const dir = toRight ? 1 : -1;
  return (
    <ScrapStage kit={kit} lands={f2(doneAt)} className="skb-rnk" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} edge={v ? undefined : toRight ? "right" : "left"} ways={v ? [] : undefined}>
        {title && <div className="skb-slip" style={{ position: "absolute", [toRight ? "right" : "left"]: 40, top: 0, fontSize: titleF.fs, opacity: t > 0 ? textOut : 0 } as React.CSSProperties}>{titleRows.map((s, i) => <div key={i}><HandText text={s} t={t} at={0.02} step={0.02} rise={5} /></div>)}</div>}
        {list.map((r, i) => {
          const k = eOut(prog(t, at[i], at[i] + 0.3));
          // 名次比它靠前的那些,到一个把它往下挤一格
          let push = 0;
          for (let j = 0; j < i; j++) push += eOut(prog(t, at[j], at[j] + 0.26));
          // 退场:名次一路往上收拢成一叠(进场挤下去的反动作),这一叠再从边上抽走
          const y = titleH + push * rowH * (1 - collapse);
          const out = eIn(prog(ex, 0.55 + (i / n) * 0.1, 1));
          const top3 = r.rank >= 1 && r.rank <= 3;
          const bg = top3 ? colors[r.rank - 1] : kit.sheet;
          const ink = top3 ? kit.on(bg) : kit.sheetInk;
          const valW = r.str ? emW(r.str) * Math.min(fs, 40) * 1.06 + 20 : 0;
          const leftPad = v ? 104 : 100;
          const room = W - leftPad - valW - (top3 ? 110 : 30);
          // 名字长先折成两行,再缩字;不够才截
          const nameFlow = flowRows([r.name], room, rowH - 12, fs, 26, 1.08);
          const slam = t > at[i] + 0.3 ? Math.exp(-(t - at[i] - 0.3) * 10) * Math.sin((t - at[i]) * 40) * 2 : 0;
          const starK = top3 ? eBack(prog(t, at[i] + 0.2, at[i] + 0.44)) : 0;
          return (
            <div key={i} style={{ position: "absolute", left: 0, top: y, width: W, height: rowH - 6, zIndex: 20 - i, opacity: k > 0 && out < 1 ? 1 : 0, transform: `translateX(${f2(((1 - k) + out + (1 - side.k)) * dir * (W + 60))}px) rotate(${f2(kit.rot((i % 2 ? 0.5 : -0.5) * dir, i, 0.8) + slam)}deg)`, transformOrigin: toRight ? "100% 50%" : "0 50%" }}>
              <div style={{ position: "absolute", inset: 0, background: bg, color: ink, boxShadow: "0 5px 9px rgba(20,12,4,.35)", borderRadius: "var(--skb-r)" }}>
                <div style={{ position: "absolute", left: leftPad, top: 0, bottom: 0, width: room, display: "flex", flexDirection: "column", justifyContent: "center", fontFamily: "var(--skb-hand)", fontWeight: 700, fontSize: nameFlow.fs, lineHeight: 1.08, whiteSpace: "nowrap" }}>{(nameFlow.blocks[0] ?? []).map((s, j) => <div key={j}>{s}</div>)}</div>
                {r.str && <div style={{ position: "absolute", right: top3 ? 104 : 24, top: 0, bottom: 0, display: "flex", alignItems: "center", fontFamily: "var(--skb-num)", fontWeight: 700, fontSize: Math.min(fs, 40), whiteSpace: "nowrap" }}>{r.str}</div>}
              </div>
              {r.rank > 0 && <div style={{ position: "absolute", left: v ? 16 : 26, top: "50%", width: 74, textAlign: "center", fontFamily: "var(--skb-hand)", fontWeight: 800, fontSize: Math.min(rowH * 1.04, 96), lineHeight: 1, color: ink, transform: `translateY(-54%) rotate(${f2(kit.rot(-5, i + 11, 3))}deg)` }}>{r.rank}</div>}
              {top3 && <div style={{ position: "absolute", right: v ? 40 : 54, top: "50%", width: 0, height: 0 }}><div style={{ position: "absolute", transform: `translate(-50%,-50%) rotate(${f2(kit.rot(14 - i * 9, i + 21, 8))}deg) scale(${f2(Math.max(0, starK))})` }}><Star r={Math.min(rowH * 0.42, 40) * (r.rank === 1 ? 1.14 : 1)} tier={r.rank - 1} id={`skb-rnk-s${i}`} /></div></div>}
            </div>
          );
        })}
        {note && <div className="skb-slip" style={{ position: "absolute", [toRight ? "right" : "left"]: 40, top: titleH + n * rowH + 14, zIndex: 30, fontSize: noteF.fs, opacity: t >= doneAt - 0.2 ? textOut : 0 } as React.CSSProperties}>{noteRows.map((s, i) => <div key={i}><HandText text={s} t={t} at={doneAt - 0.2} step={0.02} rise={5} /></div>)}</div>}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapRankDef: EffectDef<ScrapRankParams> = {
  id: "scrap-rank",
  hideControls: ["kDisplay", "kTexture", "kEdge"],
  addedAt: "2026-11-02",
  name: "ScrapRank",
  description: "手写排行 · 榜从最后一名揭起,每来一名把下面的挤下去,第一名压轴;名次手写大字,前三拍金银铜烫金星星;也有领奖台一版",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "rank",
  holdZone: holdBelowChin,
  demo: { title: "最花时间的事", unit: "小时" },
  defaults: { ...KIT_DEFAULTS, hand: "", items: "剪辑,12|写稿,8|拍摄,5|发布,2", title: "", unit: "", note: "", layout: "list", position: "left", titleSize: 100, itemSize: 100 },
  controls: [
    { key: "items", label: "各项(名称,数值;用 | 分开。数值都能比时按大小排,否则照写的顺序;放不下的并成「其余」)", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "榜单", value: "list" }, { label: "领奖台", value: "podium" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    { key: "titleSize", label: "标题大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "项目字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapRank,
};

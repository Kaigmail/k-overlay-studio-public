import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { hasTimes, itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { commonValues, listNumberRows, withUnit } from "../../cardNumber";
import { clipEm, eBack, eIn, emW, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, KIT_CONTROLS, KIT_DEFAULTS, prog, resolveKit, sampleEnds, ScrapBlock, ScrapStage, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapLineParams extends Record<string, unknown> {
  hand: ScrapHand;
  items: string;
  title: string;
  unit: string;
  note: string;
  /** 版式:硫酸纸 / 没有纸,直接钉在画面上 */
  layout: "vellum" | "bare";
  /** 没有数字时的示意走势:上升 / 下降 / 先升后降 / 先降后升。空 = 按数值画 */
  trend: "" | "up" | "down" | "peak" | "valley";
  /** 写「上面那条|下面那条」:线走到中间分成两条,末端各写一个名字。不看数值 */
  fork: string;
  times: string;
  position: "left" | "right";
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

const MAX_POINTS = 12;
/** 示意走势:横向 0-1 对应纵向 0-1,不代表具体数值 */
const TREND: Record<string, ((u: number) => number) | undefined> = {
  up: (u) => 0.08 + 0.84 * u ** 1.5,
  down: (u) => 0.92 - 0.84 * u ** 1.5,
  peak: (u) => 0.92 - 1.3 * Math.abs(u - 0.55) ** 1.3,
  valley: (u) => 0.08 + 1.3 * Math.abs(u - 0.55) ** 1.3,
};
const FORK_MID = 0.5; // 分叉前那段的高度

/** 手绘折线:半透明硫酸纸透出后面的人,图钉一颗颗按下,红线绕过去,每按一颗前一段线还在颤;最后一颗插小旗写终值。直接钉版红线从线轴放出来,绕过每颗钉 */
function ScrapLine({ params, playToken }: EffectProps<ScrapLineParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const bare = params.layout === "bare";
  const right = !v && params.position !== "left";
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  // 点多了按首尾保留均匀抽样,终值不丢。读不出的数不画到线上:线在这里断开,只留标签和原文
  const parsed = sampleEnds(listNumberRows(params.items), MAX_POINTS);
  const forkNames = String(params.fork ?? "").split("|").map((x) => x.trim()).filter(Boolean);
  const forked = forkNames.length === 2 && parsed.length >= 3;
  const shape = forked ? (u: number) => FORK_MID + Math.max(0, u - 0.5) * 0.84 : TREND[String(params.trend ?? "")];
  // 示意走势不写数:上面的高低只是形状,写数就是编数字
  const vals = shape ? parsed.map((_, i) => shape(parsed.length > 1 ? i / (parsed.length - 1) : 1)) : commonValues(parsed.map((r) => r.num));
  const rows = parsed.map((r, i) => ({ label: r.label, raw: shape ? "" : r.raw, num: shape ? null : r.num, val: vals[i] }));
  if (!rows.length) return <ScrapStage kit={kit}><></></ScrapStage>;
  const unit = String(params.unit ?? "").trim();
  const solo = rows.length === 1; // 只有一个点:一小张纸,插一面旗
  const W = solo ? 460 : v ? 960 : 700;
  const title = String(params.title ?? "").trim(), note = String(params.note ?? "").trim();
  const titleF = flowRows([title], W - 90, 100, 42 * ts, 28, 1.2);
  const titleRows = title ? titleF.blocks[0] : [];
  const titleH = titleRows.length ? titleRows.length * titleF.fs * 1.2 + 26 : 0;
  const noteF = flowRows([note], W - 90, 90, 34 * is, 28, 1.22);
  const noteRows = note ? noteF.blocks[0] : [];
  const noteH = noteRows.length ? noteRows.length * noteF.fs * 1.22 + 20 : 0;
  const plotH = solo ? 40 : v ? 330 : 300;
  const flagH = 74;
  const H = 40 + titleH + flagH + plotH + 62 + noteH + 28;
  const X = v ? (stage.w - W) / 2 : right ? stage.w - W - 50 : 50;
  const Y = v ? Math.min(1130, stage.h - H - 250) : Math.max(36, stage.h - H - 60);
  const px0 = 66, px1 = W - 66, py0 = 40 + titleH + flagH, py1 = py0 + plotH;
  const known = rows.flatMap((r) => (r.val == null ? [] : [r.val]));
  const lo = shape ? 0 : known.length ? Math.min(...known) : 0, hi = shape ? 1 : known.length ? Math.max(...known) : 0;
  const n = rows.length;
  const pts = rows.map((r, i) => ({
    x: n === 1 ? (px0 + px1) / 2 : px0 + ((px1 - px0) * i) / (n - 1),
    y: r.val == null ? py1 : hi === lo ? (py0 + py1) / 2 : py1 - ((r.val - lo) / (hi - lo)) * plotH,
  }));
  const spacing = n > 1 ? (px1 - px0) / (n - 1) : W;
  const labelFs = Math.max(26, Math.min(30 * is, 34));
  const labelEm = Math.max(...rows.map((r) => emW(r.label)), 1);
  const every = Math.max(1, Math.ceil((Math.min(labelEm, 5) * labelFs * 1.1) / spacing));
  const valFs = Math.max(26, Math.min(34 * is, 38));
  const valEm = Math.max(...rows.map((r) => emW(`${r.raw}`)), 1);
  const allVals = spacing > valEm * valFs * 1.1 + 12;

  const step = Math.min(0.34, 1.5 / Math.max(1, n));
  const timed = hasTimes(params.times);
  const ats = itemTimes(params.times, n, (i) => 0.34 + i * step);
  const aOf = (i: number) => ats[i];
  const flagAt = aOf(n - 1) + 0.16;
  const E = flagAt + 0.7;
  const t = timed ? clock.t : fitClock(clock.t, clock.D, E);
  const ex = Number.isFinite(clock.D) ? prog(clock.t, clock.D - 0.34, clock.D - 0.02) : 0;
  const sheetK = bare ? 1 : eOut(prog(t, 0, 0.3));
  const pull = eIn(ex);
  const pinOut = (i: number) => eIn(prog(ex, ((n - 1 - i) / Math.max(1, n)) * 0.5, ((n - 1 - i) / Math.max(1, n)) * 0.5 + 0.4));
  const thread = bare ? kit.accent : kit.readable("#dfe3e4", kit.accent, "#1d1a14"); // 浅色配方的强调色压在硫酸纸上看不见

  const seg = pts.slice(1).map((b, i) => {
    const a = pts[i];
    if (rows[i].val == null || rows[i + 1].val == null) return null;
    const start = aOf(i), arrive = aOf(i + 1);
    const k = eOut(prog(t, start + 0.03, arrive));
    if (k <= 0) return null;
    const tau = Math.max(0, t - arrive);
    const sag = (t < arrive ? 26 : 8 + 26 * Math.exp(-5 * tau) * Math.cos(26 * tau)) + ex * 120;
    const ex2 = a.x + (b.x - a.x) * k, ey2 = a.y + (b.y - a.y) * k;
    return `M${f2(a.x)} ${f2(a.y)}Q${f2((a.x + ex2) / 2)} ${f2((a.y + ey2) / 2 + sag)} ${f2(ex2)} ${f2(ey2)}`;
  }).filter(Boolean).join("");

  // 分叉:下面那条从中间那颗钉子分出去,虚线
  const forkFrom = Math.floor((n - 1) / 2);
  const lowY = (u: number) => py1 - (FORK_MID - Math.max(0, u - 0.5) * 0.84) * plotH;
  const lowPts = forked ? pts.map((p, i) => (i < forkFrom ? p : { x: p.x, y: lowY(i / (n - 1)) })) : [];
  const lowSeg = !forked ? "" : lowPts.slice(forkFrom + 1).map((b, j) => {
    const i = forkFrom + j, a = lowPts[i];
    const k = eOut(prog(t, aOf(i) + 0.03, aOf(i + 1)));
    return k <= 0 ? "" : `M${f2(a.x)} ${f2(a.y)}L${f2(a.x + (b.x - a.x) * k)} ${f2(a.y + (b.y - a.y) * k)}`;
  }).join("");
  const forkK = forked ? eOut(prog(t, aOf(n - 1), aOf(n - 1) + 0.24)) * (1 - prog(ex, 0, 0.3)) : 0;
  const last = pts[n - 1];
  const flagStr = shape ? "" : clipEm(withUnit(rows[n - 1].raw, rows[n - 1].num, unit), 8);
  const flagFs = Math.min(v ? 50 : 46, 300 / Math.max(1, emW(flagStr) * 1.06));
  const flagW = emW(flagStr) * flagFs * 1.06 + 44;
  const flagK = eBack(prog(t, flagAt, flagAt + 0.3)) * (1 - prog(ex, 0, 0.35));
  const flagTop = Math.max(titleH + 14, last.y - 60 - flagH);
  const outK = prog(ex, 0, 0.3);
  // 字贴着点居中,到纸边就往里收,不出纸
  // 标签各占一格:边界在相邻两个标签中间,首尾那格到纸边。长了先缩到 26 再截断,谁也不压谁
  const shown = pts.flatMap((_, i) => ((n - 1 - i) % every === 0 ? [i] : []));
  const slotOf = (i: number) => {
    const j = shown.indexOf(i);
    return {
      a: j > 0 ? (pts[shown[j - 1]].x + pts[i].x) / 2 + 6 : 10,
      b: j < shown.length - 1 ? (pts[i].x + pts[shown[j + 1]].x) / 2 - 6 : W - 10,
    };
  };
  const inside = (x: number, w: number) => Math.max(10, Math.min(W - 10 - w, x - w / 2));
  // 直接钉版:红线从一个线轴上放出来,一路绕过每颗钉子
  const spool = { x: 30, y: py0 + 26 };
  const leadK = eOut(prog(t, 0.1, aOf(0)));
  const lead = `M${f2(spool.x)} ${f2(spool.y)}Q${f2(spool.x - 34)} ${f2((spool.y + pts[0].y) / 2)} ${f2(spool.x + (pts[0].x - spool.x) * leadK)} ${f2(spool.y + (pts[0].y - spool.y) * leadK)}`;
  const reel = (t < flagAt ? t : flagAt) * 300;

  return (
    <ScrapStage kit={kit} lands={f2(flagAt)} itemLands={ats.map((a) => a + 0.06)} className="skb-lin" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H}>
        <div style={{ position: "absolute", inset: 0, transform: `translateX(${f2(pull * (right ? 1 : -1) * (W + 120))}px) rotate(${f2(pull * (right ? 7 : -7))}deg)`, transformOrigin: "50% 100%" }}>
          {!bare && (
            <div className="skb-lin-sheet" style={{ opacity: t <= 0 ? 0 : 1, transform: `translateY(${f2((1 - sheetK) * 120)}px) rotate(${f2(kit.rot(right ? 0.8 : -0.8, 1))}deg)` }}>
              <i className="skb-lin-tape" style={{ left: 40, transform: `rotate(${f2(kit.rot(-8, 2))}deg)` }} />
              <i className="skb-lin-tape" style={{ right: 40, transform: `rotate(${f2(kit.rot(7, 3))}deg)` }} />
            </div>
          )}
          {title && <div className={bare ? "skb-slip skb-lin-title" : "skb-lin-title"} style={{ fontSize: titleF.fs, opacity: t <= 0 || outK >= 1 ? 0 : 1 }}>
            {titleRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={0.12} step={0.02} rise={5} /></div>)}
          </div>}
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, overflow: "visible" }} aria-hidden>
            {seg && <path d={seg} transform="translate(2 6)" fill="none" stroke="rgba(20,14,6,.28)" strokeWidth="6" strokeLinecap="round" />}
            {seg && bare && <path d={seg} fill="none" stroke="var(--skb-card)" strokeWidth="10" strokeLinecap="round" />}
            {bare && !solo && rows[0].val != null && leadK > 0 && <>
              <path d={lead} fill="none" stroke="var(--skb-card)" strokeWidth="11" strokeLinecap="round" />
              <path d={lead} fill="none" stroke={thread} strokeWidth="6" strokeLinecap="round" />
            </>}
            {seg && <path d={seg} fill="none" stroke={thread} strokeWidth={bare ? 6 : 5} strokeLinecap="round" />}
            {lowSeg && bare && <path d={lowSeg} fill="none" stroke="var(--skb-card)" strokeWidth="10" strokeLinecap="round" />}
            {lowSeg && <path d={lowSeg} fill="none" stroke={thread} strokeWidth={bare ? 6 : 5} strokeLinecap="round" strokeDasharray="4 14" />}
            {bare && !solo && (
              <g transform={`translate(${f2(spool.x)} ${f2(spool.y + 8)}) scale(${f2(eBack(prog(t, 0, 0.2)) * (1 - pull))})`}>
                <rect x="-30" y="-36" width="60" height="12" rx="4" fill="var(--skb-card)" stroke="var(--skb-card-ink)" strokeWidth="3" />
                <rect x="-30" y="24" width="60" height="12" rx="4" fill="var(--skb-card)" stroke="var(--skb-card-ink)" strokeWidth="3" />
                <rect x="-23" y="-24" width="46" height="48" fill={thread} stroke="var(--skb-card)" strokeWidth="3" />
                {[0, 1, 2, 3].map((j) => { const y = -24 + ((((reel + j * 12) % 48) + 48) % 48); return <path key={j} d={`M-23 ${f2(y)}L23 ${f2(y + 2)}`} stroke="var(--skb-card)" strokeWidth="2" opacity="0.6" />; })}
              </g>
            )}
            {pts.map((p, i) => {
              const k = eBack(prog(t, aOf(i) - 0.1, aOf(i) + 0.06));
              const out = pinOut(i);
              if (k <= 0 || out >= 1 || rows[i].val == null) return null;
              const sc = 1 + (1 - Math.min(1, k)) * 1.6;
              return (
                <g key={i} transform={`translate(${f2(p.x)} ${f2(p.y - out * 90)}) scale(${f2(sc)})`} opacity={f2(Math.min(1, k * 1.5) * (1 - out))}>
                  <ellipse cx="4" cy="6" rx="12" ry="7" fill="rgba(20,14,6,.32)" />
                  {bare && !solo && <circle r="21" fill="none" stroke={thread} strokeWidth="5" />}
                  <circle r="14" fill={i === n - 1 ? kit.accent : kit.accent3} stroke="var(--skb-card)" strokeWidth="3" />
                  <circle cx="-4" cy="-5" r="4.4" fill="#fff" opacity="0.72" />
                </g>
              );
            })}
          </svg>
          {pts.map((p, i) => {
            const k = eOut(prog(t, aOf(i), aOf(i) + 0.22)) * (1 - outK);
            const showLabel = (n - 1 - i) % every === 0;
            // 读不出的数一定写出来:不写就看不出这个点为什么没上线
            const showVal = i !== n - 1 && (allVals || i === 0 || rows[i].val == null);
            const slot = slotOf(i);
            const pad = bare ? 16 : 0;
            const lbFs = Math.max(26, Math.min(labelFs, (slot.b - slot.a - pad) / Math.max(1, emW(rows[i].label) * 1.02)));
            const lb = clipEm(rows[i].label, (slot.b - slot.a - pad) / (lbFs * 1.02));
            const lbW = emW(lb) * lbFs * 1.02 + pad;
            const lbLeft = Math.max(slot.a, Math.min(slot.b - lbW, p.x - lbW / 2));
            const vW = emW(rows[i].raw) * valFs * 1.06 + (bare ? 16 : 0);
            return (
              <div key={i}>
                {showLabel && lb && <div className="skb-lin-t" data-bare={bare ? "1" : undefined} style={{ left: lbLeft, top: py1 + 22, fontSize: lbFs, opacity: f2(k) }}>{lb}</div>}
                {showVal && rows[i].raw && <div className="skb-lin-t skb-lin-v" data-bare={bare ? "1" : undefined} style={{ left: inside(p.x, vW), top: p.y - valFs * 1.3 - 20, fontSize: valFs, opacity: f2(k) }}>{rows[i].raw}</div>}
              </div>
            );
          })}
          {forked && forkK > 0 && forkNames.map((name, j) => {
            const fs = Math.max(26, Math.min(34 * is, 40));
            const y = (j ? lowPts[n - 1].y - 20 : last.y) - fs * 1.3 - 18;
            return <div key={j} className="skb-lin-t skb-lin-v" data-bare={bare ? "1" : undefined} style={{ right: W - px1 - 44, top: y, fontSize: fs, opacity: f2(forkK), whiteSpace: "nowrap" }}>{clipEm(name, (px1 - px0) / 2 / fs)}</div>;
          })}
          {flagK > 0 && flagStr && (
            <div style={{ position: "absolute", left: last.x, top: last.y, width: 0, height: 0, transform: `scale(${f2(flagK)})`, transformOrigin: "0 0" }}>
              <i className="skb-lin-pole" style={{ height: last.y - flagTop, top: flagTop - last.y }} />
              <div className="skb-lin-flag" style={{ top: flagTop - last.y, right: n > 1 ? -2 : undefined, left: n > 1 ? undefined : -flagW / 2, width: flagW, height: flagFs * 1.46, fontSize: flagFs, background: kit.accent, color: kit.on(kit.accent) }}>{flagStr}</div>
            </div>
          )}
          {note && <div className={bare ? "skb-slip skb-lin-note" : "skb-lin-note"} style={{ top: H - noteH - 22, fontSize: noteF.fs, opacity: t < flagAt || outK >= 1 ? 0 : 1 }}>
            {noteRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={flagAt + 0.1 + i * 0.16} step={0.025} rise={5} /></div>)}
          </div>}
        </div>
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapLineDef: EffectDef<ScrapLineParams> = {
  id: "scrap-line",
  hideControls: ["kDisplay", "kEdge"],
  addedAt: "2026-11-01",
  name: "ScrapLine",
  description: "手绘折线 · 半透明硫酸纸上图钉一颗颗按下,红线绕过去还在颤,最后一颗插小旗写终值,讲趋势;也可不要纸直接钉在画面上",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "trend",
  demo: { title: "这半年的变化", unit: "万" },
  defaults: { ...KIT_DEFAULTS, hand: "", items: "一月,12|二月,18|三月,15|四月,34|五月,52", title: "", unit: "", note: "", layout: "vellum", trend: "", fork: "", position: "right", ...TIMES_DEFAULTS, titleSize: 100, itemSize: 100 },
  controls: [
    { key: "items", label: "各点(标签,数值,按时间先后;用 | 分开,最多画 12 个,多了按首尾保留抽样;写不成数字的点不上线)", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "unit", label: "单位(可空,跟在终值后面)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "trend", label: "没有数字时的示意走势(各点只写标签)", type: "select", options: [{ label: "按数值画", value: "" }, { label: "上升", value: "up" }, { label: "下降", value: "down" }, { label: "先升后降", value: "peak" }, { label: "先降后升", value: "valley" }] },
    { key: "fork", label: "分叉:上面那条|下面那条(可空;写了线走到中间分成两条,至少 3 个点)", type: "text" },
    TIMES_CONTROL,
    { key: "layout", label: "版式", type: "select", options: [{ label: "硫酸纸", value: "vellum" }, { label: "直接钉在画面上", value: "bare" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    { key: "titleSize", label: "标题大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "标签字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapLine,
};

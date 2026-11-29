import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { hasTimes, itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { eBack, eIn, emW, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, holdBelowChin, KIT_CONTROLS, KIT_DEFAULTS, listKeep, polyCss, prog, PaperFace, type PaperSkin, resolveKit, ScrapBlock, SKIN_CONTROL, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapRecipeParams extends Record<string, unknown> {
  hand: ScrapHand;
  items: string;
  title: string;
  note: string;
  /** 结论:红线收紧后拍在线结上。空 = 只收束成一个结 */
  result: string;
  /** 逐条秒数:念到哪条钉哪条 */
  times: string;
  /** 第几秒收紧、落结论(0 = 钉完自动) */
  resultAt: number;
  /** 版式:一列钉板,线顺外侧往下收 / 一排字条(横版在下方) */
  layout: "board" | "rail";
  position: "left" | "right";
  skin: PaperSkin;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

type Slip = { x: number; y: number; w: number; h: number; px: number; py: number; cx: number; cy: number; dir: number };

/** 线索汇成结论:每讲一条钉一张字条,红线从图钉拉向同一个结;说到结论时所有线一起收紧,字条被拽得歪向结,结论拍在结上 */
function ScrapRecipe({ params, playToken }: EffectProps<ScrapRecipeParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const rail = params.layout === "rail" && (v || !params.__capBox); // 横版长条在字幕的位置上,同屏时退回一列
  const right = !v && params.position !== "left";
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const items = listKeep(params.items as string, 8); // 超过 8 条,最后一张写「其余 N 条」
  const n = items.length;
  if (!n) return <ScrapStage kit={kit}><></></ScrapStage>;
  const title = String(params.title ?? "").trim(), note = String(params.note ?? "").trim(), result = String(params.result ?? "").trim();
  const mode = v ? (rail ? "row" : "stack") : rail ? "row" : "gutter";
  // 一排字条按条数定宽,两条不会拉出一根长线
  const railSide = result ? 430 : 110;
  const railSw = Math.min(340, (1500 - railSide - (n - 1) * 14) / n);
  const W = v ? 1000 : rail ? n * railSw + (n - 1) * 14 + railSide : 560;
  const maxH = v ? 420 : rail ? 310 : 860;

  const titleF = flowRows([title], W - 60, v ? 46 : rail ? 48 : 100, (v ? 36 : 42) * ts, 28, 1.2);
  const titleRows = title ? titleF.blocks[0] : [];
  const titleH = titleRows.length ? titleRows.length * titleF.fs * 1.2 + (v || rail ? 26 : 36) : 0;
  const side = mode === "stack" || (mode === "row" && !v); // 结论放在结右边,不是下面
  const sideW = side ? (result ? (v ? 390 : 430) : 110) : 0;
  const resW = side ? sideW - 62 : W - 90;
  const bodyH = maxH - titleH;
  const resMax = side ? bodyH - (note ? 74 : 16) : mode === "row" ? 110 : 190;
  const resF = flowRows([result], resW - 44, resMax - 30, (side ? 54 : 66) * ts, 30, 1.2);
  const resRows = result ? resF.blocks[0] : [];
  const resH = resRows.length ? resRows.length * resF.fs * 1.2 + 34 : 0;
  const resMaxW = resRows.length ? Math.max(...resRows.map(emW)) * resF.fs * 1.08 + 50 : 0;
  const noteF = flowRows([note], side ? resW : W - 60, side ? 66 : 48, 34 * is, 26, 1.22);
  const noteRows = note ? noteF.blocks[0] : [];
  const noteH = noteRows.length ? noteRows.length * noteF.fs * 1.22 + 28 : 0;

  // 字条排法:线只走空当,不压字
  const slips: Slip[] = [];
  let kx = W / 2, ky = 0, H = 0;
  let texts: { fs: number; rows: string[] }[] = [];
  const perSlip = (w: number, h: number, base: number) => { texts = items.map((x) => { const f = flowRows([x], w, h, base * is, 26, 1.22); return { fs: f.fs, rows: f.blocks[0] }; }); };
  if (mode === "gutter") {
    // 字条一列,图钉在靠外一侧,线顺着外侧的空当往下收,不压字
    const margin = 92, sw = W - margin, g = 10;
    const room = (bodyH - resH - noteH - 90 - (n - 1) * g) / n;
    perSlip(sw - 70, Math.min(150, room) - 14, 42);
    const need = Math.max(...texts.map((x) => x.rows.length * x.fs * 1.22)) + 30;
    const sh = Math.min(Math.min(150, room), Math.max(84, need));
    const dir = right ? 1 : -1;
    items.forEach((_, i) => {
      const x = right ? 0 : margin, y = titleH + i * (sh + g);
      slips.push({ x, y, w: sw, h: sh, px: right ? x + sw - 22 : x + 22, py: y + sh / 2, cx: x + sw / 2, cy: y + sh / 2, dir });
    });
    kx = right ? W - 36 : 36;
    ky = titleH + n * sh + (n - 1) * g + 40;
    H = ky + 32 + resH + noteH;
  } else if (mode === "stack") {
    const sw = W - sideW - 76;
    const sh = Math.min(120, (bodyH - (n - 1) * 8) / n);
    perSlip(sw - 66, sh - 16, 36);
    items.forEach((_, i) => {
      const y = titleH + i * (sh + 8);
      slips.push({ x: 0, y, w: sw, h: sh, px: sw - 22, py: y + sh / 2, cx: sw / 2, cy: y + sh / 2, dir: 1 });
    });
    kx = sw + 58;
    ky = titleH + (n * sh + (n - 1) * 8) / 2;
    H = titleH + n * sh + (n - 1) * 8;
  } else {
    const usable = W - sideW;
    const gap = 14, sw = Math.min(v ? 300 : 340, (usable - (n - 1) * gap) / n);
    const sh = v ? Math.max(120, bodyH - resH - noteH - 84) : bodyH - 74;
    const clampH = Math.min(sh, v ? 210 : 230);
    perSlip(sw - 34, clampH - 42, 36);
    const need = Math.max(...texts.map((x) => x.rows.length * x.fs * 1.22)) + 44;
    const h = Math.min(clampH, Math.max(96, need));
    const total = n * sw + (n - 1) * gap;
    const x0 = (usable - total) / 2;
    items.forEach((_, i) => {
      const x = x0 + i * (sw + gap), y = titleH;
      slips.push({ x, y, w: sw, h, px: x + sw / 2, py: y + h - 16, cx: x + sw / 2, cy: y + h / 2, dir: 0 });
    });
    if (side) { kx = usable + 42; ky = titleH + h + 44; H = Math.max(titleH + h + 74, titleH + resH + noteH + 8); }
    else { kx = W / 2; ky = titleH + h + 46; H = ky + 30 + resH + noteH; }
  }
  const X = v ? (stage.w - W) / 2 : rail ? (stage.w - W) / 2 : right ? stage.w - W - 36 : 36;
  const Y = v ? 1296 : rail ? stage.h - H - 24 : Math.max(50, (stage.h - H) / 2 - 20);
  // 结论在结右边时,结论和手写句一起在这一栏里竖着居中
  const sideTop = titleH + Math.max(0, (H - titleH - resH - noteH - 4) / 2);

  // 节奏
  const step = Math.min(0.5, 2 / n);
  const timed = hasTimes(params.times) || Number(params.resultAt) > 0;
  const ats = itemTimes(params.times, n, (i) => 0.12 + i * step);
  const rAt = Number(params.resultAt) > 0 ? Number(params.resultAt) : ats[n - 1] + 0.75;
  const t = timed ? clock.t : fitClock(clock.t, clock.D, rAt + 0.7);
  const ex = Number.isFinite(clock.D) ? eIn(prog(clock.t, clock.D - 0.34, clock.D - 0.02)) : 0;
  const tight = eOut(prog(t, rAt - 0.12, rAt + 0.2));
  const ring = t > rAt ? Math.exp(-5 * (t - rAt)) * Math.sin((t - rAt) * 26) : 0; // 收紧后线还在颤
  const stampK = prog(t, rAt + 0.08, rAt + 0.3);
  const lastHit = Math.max(0, ...ats.map((a) => (t >= a + 0.42 ? a + 0.42 : 0)));
  const knotPing = lastHit ? 1 + 0.5 * Math.exp(-9 * (t - lastHit)) : 1;
  const knotK = eBack(prog(t, ats[0] + 0.3, ats[0] + 0.46)) * (1 - ex);

  const paperClip = (w: number, h: number, s: number): CSSProperties => (kit.shape === "torn" ? { clipPath: polyCss(kit.tornRect(w, h, s, 3, 16)) } : { borderRadius: "var(--skb-r)" });
  const st = (w: number, c: string) => ({ fill: "none", stroke: c, strokeWidth: w, strokeLinecap: "round" as const });
  const threads = slips.map((s, i) => {
    const a = ats[i];
    const px = s.px + (kx - s.px) * ex, py = s.py + (ky - s.py) * ex;
    const sag = (1 - tight) * (26 + 8 * Math.sin(t * 2.2 + i)) + ring * 7;
    const ctrl = mode === "gutter" ? [kx, py + (ky - py) * 0.5 + sag] : mode === "stack" ? [(px + kx) / 2, (py + ky) / 2 + sag] : [px + (kx - px) * 0.4, ky + sag];
    return { d: `M${f2(px)} ${f2(py)}Q${f2(ctrl[0])} ${f2(ctrl[1])} ${f2(kx)} ${f2(ky)}`, k: eOut(prog(t, a + 0.1, a + 0.42)) * (ex >= 1 ? 0 : 1) };
  });
  const outK = prog(ex, 0, 0.5);

  return (
    <ScrapStage kit={kit} lands={f2(rAt)} itemLands={ats.map((a) => a + 0.2)} className="skb-rcp" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} ways={v ? [] : undefined} bleed={v ? 40 : 0}>
        {titleRows.length > 0 && <div className="skb-slip" style={{ position: "absolute", left: 0, top: 0, fontSize: titleF.fs, lineHeight: 1.2, padding: "6px 18px 8px", opacity: t <= 0 ? 0 : 1, clipPath: `inset(-20px ${f2(outK * 100)}% -20px 0)` }}>
          {titleRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={0.02} step={0.02} rise={5} /></div>)}
        </div>}
        {slips.map((s, i) => {
          const a = ats[i];
          const k = prog(t, a, a + 0.2);
          if (k <= 0 || ex >= 1) return null;
          const land = eBack(k);
          const lean = tight * (s.dir ? s.dir * 2.2 : (kx - s.cx) > 0 ? 1.8 : -1.8) + ring * 0.8;
          const pullX = tight * ((kx - s.cx) / Math.hypot(kx - s.cx, ky - s.cy)) * 9, pullY = tight * ((ky - s.cy) / Math.hypot(kx - s.cx, ky - s.cy)) * 9;
          const x = s.x + pullX + (kx - s.cx) * ex, y = s.y + pullY + (ky - s.cy) * ex;
          const tx = texts[i];
          return (
            <div key={i} className="skb-rcp-slip" style={{ left: x, top: y, width: s.w, height: s.h, opacity: f2(Math.min(1, k * 3)), transformOrigin: `${f2(s.px - s.x)}px ${f2(s.py - s.y)}px`, transform: `translateY(${f2((1 - land) * -40)}px) scale(${f2(1 - ex * 0.8)}) rotate(${f2(kit.rot(i % 2 ? 1.4 : -1.3, i + 2) + lean)}deg) scale(${f2((1.16 - 0.16 * land) * (1 - ex * 0.92))})` }}>
              <PaperFace kit={kit} skin={params.skin} w={s.w} h={s.h} seed={i * 3 + 2} />
              <div className="skb-rcp-text" style={{ fontSize: tx.fs, padding: mode === "gutter" ? (s.dir > 0 ? "0 48px 0 20px" : "0 20px 0 48px") : mode === "stack" ? "0 48px 0 20px" : "0 16px 26px" }}>
                {tx.rows.map((r, j) => <div key={j}>{r}</div>)}
              </div>
            </div>
          );
        })}
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} aria-hidden>
          {threads.map((x, i) => <Stroke key={`h${i}`} k={x.k} d={x.d} style={st(10, "var(--skb-card)")} />)}
          {threads.map((x, i) => <Stroke key={i} k={x.k} d={x.d} style={st(5, kit.penOnCard)} />)}
          {!result && <g transform={`translate(${f2(kx)} ${f2(ky)}) scale(${f2(eBack(prog(t, rAt, rAt + 0.3)) * (1 - ex))})`}>
            {["M0 0C-34 -30 -62 -6 -40 10C-26 18 -10 8 0 0Z", "M0 0C34 -30 62 -6 40 10C26 18 10 8 0 0Z", "M0 0C-8 18 -22 34 -34 42", "M0 0C8 18 20 34 32 44"].map((d, i) => <g key={i}><path d={d} style={st(11, "var(--skb-card)")} /><path d={d} style={st(5, kit.penOnCard)} /></g>)}
          </g>}
          {knotK > 0 && <g transform={`translate(${f2(kx)} ${f2(ky)}) scale(${f2(knotK * knotPing)})`}>
            <circle r="17" fill="var(--skb-card)" />
            <circle r="12" fill={kit.penOnCard} />
            <path d="M-7 -3C-2 -9 5 -7 6 -1S0 8 -4 4" fill="none" stroke="var(--skb-card)" strokeWidth="2.5" strokeLinecap="round" />
          </g>}
        </svg>
        {slips.map((s, i) => {
          const k = prog(t, ats[i], ats[i] + 0.2);
          return k > 0 && ex < 1 ? <i key={i} className="skb-rcp-pin" style={{ left: s.px + (kx - s.px) * ex - 12, top: s.py + (ky - s.py) * ex - 12, background: kit.penOnCard, transform: `scale(${f2(eBack(k) * (1 - ex))})` }} /> : null;
        })}
        {resRows.length > 0 && stampK > 0 && (
          <div className="skb-rcp-result" style={{
            left: side ? kx + 34 : (W - Math.min(resMaxW, W)) / 2,
            top: side ? sideTop : ky + 24,
            width: resMaxW, height: resH, fontSize: resF.fs, background: kit.accent, color: kit.on(kit.accent), opacity: f2(Math.min(1, stampK * 3)),
            transform: `rotate(${f2(kit.rot(-1.8, 7))}deg) scale(${f2((1.32 - 0.32 * eOut(stampK)) * (1 - ex))})`,
            ...paperClip(Math.ceil(resMaxW), Math.ceil(resH), 41),
          }}>
            {resRows.map((r, i) => <div key={i}>{r}</div>)}
          </div>
        )}
        {noteRows.length > 0 && (
          <div className="skb-slip" style={{
            position: "absolute",
            left: side ? kx + 34 : (W - Math.min(W, Math.max(...noteRows.map(emW)) * noteF.fs * 1.06 + 44)) / 2,
            top: side ? sideTop + resH + 4 : H - noteH,
            fontSize: noteF.fs, lineHeight: 1.22, padding: "4px 16px 6px",
            opacity: t < rAt + 0.3 ? 0 : 1, clipPath: `inset(-20px ${f2(outK * 100)}% -20px 0)`,
          }}>
            {noteRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={rAt + 0.32 + i * 0.14} step={0.02} rise={4} /></div>)}
          </div>
        )}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapRecipeDef: EffectDef<ScrapRecipeParams> = {
  id: "scrap-recipe",
  hideControls: ["kTexture"],
  addedAt: "2026-11-02",
  name: "ScrapRecipe",
  description: "线索汇成结论 · 讲一条钉一张字条,红线从图钉拉向同一个结,说到结论时所有线一起收紧,字条被拽歪,结论拍在结上;不写结论就只收束成一个结;一列钉板、一排字条两版",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "checklist",
  demo: { result: "答案就在这里" },
  holdZone: holdBelowChin,
  defaults: { ...KIT_DEFAULTS, hand: "", items: "第一条线索|第二条线索|第三条线索", title: "", note: "", result: "", layout: "board", position: "right", skin: "card", ...TIMES_DEFAULTS, resultAt: 0, titleSize: 100, itemSize: 100 },
  controls: [
    { key: "items", label: "线索(用 | 分开,最多 6 条,多的并进最后一条)", type: "text" },
    { key: "result", label: "结论(可空,空 = 只收束成一个结)", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "手写一句(可空,结论之后才出)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "一列钉板", value: "board" }, { label: "一排字条", value: "rail" }] },
    { key: "position", label: "放哪边(横版一列钉板)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    SKIN_CONTROL,
    TIMES_CONTROL,
    { key: "resultAt", label: "第几秒收紧、落结论(0 = 钉完自动)", type: "range", min: 0, max: 60, step: 0.1, unit: "s" },
    { key: "titleSize", label: "标题和结论大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "线索字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapRecipe,
};

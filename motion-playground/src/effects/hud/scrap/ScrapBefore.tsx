import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { clipEm, eBack, eInOut, emW, eOut, f2, flowRows, frameControls, HAND_CONTROL, holdBelowChin, KIT_CONTROLS, KIT_DEFAULTS, listItems, prog, resolveKit, ScrapBlock, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapBeforeParams extends Record<string, unknown> {
  hand: ScrapHand;
  nameA: string;
  nameB: string;
  title: string;
  pointsA: string;
  pointsB: string;
  valueA: string;
  valueB: string;
  verdict: string;
  /** 第几秒翻,念到才变。0 = 自动(约卡长三成处) */
  at: number;
  /** 版式:翻盖(胶带当合页) / 挪开(旧纸被挪到一角) */
  layout: "flap" | "aside";
  /** 旧换新(下面那张划掉) / 类比(两张都是好好的,只是对照着看,不划) */
  mode: "swap" | "analogy";
  titleSize: number;
  itemSize: number;
  position: "left" | "right";
  __start?: number;
  __end?: number;
}

/** 一张纸上的内容:名字、数、要点依次排,放不下先缩字再截断 */
function Face({ w, h, name, value, points, min, ink, nameCol, ts, is, strike = 0, strikeCol, top = false }: { w: number; h: number; name: string; value: string; points: string[]; min: number; ink: string; nameCol: string; ts: number; is: number; strike?: number; strikeCol?: string; top?: boolean }) {
  const pad = 30, inW = w - pad * 2, inH = h - pad * 2;
  // 要点一条都不许丢:名字和数先一档档让路;到最小字还放不下,才把排不下的并成一行「还有几条」
  const lay = (scale: number, pts: string[]) => {
    const nf = flowRows([name], inW, Math.min(inH * 0.5, 200) * scale, 92 * ts * scale, min, 1.12);
    const nameH = (nf.blocks[0]?.length ?? 0) * nf.fs * 1.12;
    const vf = value ? Math.max(min, Math.min(84 * ts * scale, inW / Math.max(1, emW(value) * 1.04), (inH - nameH - 8 - (pts.length ? min * 2.5 : 0)) / 1.16)) : 0;
    const valH = value ? vf * 1.16 + 6 : 0;
    const room = Math.max(0, inH - nameH - valH - 8);
    const pf = flowRows(pts.map((p) => `· ${p}`), inW, room, 42 * is, min, 1.2, 4);
    return { nf, nameRows: nf.blocks[0] ?? [], vf, room, pf };
  };
  let L = lay(1, points);
  for (const scale of [0.8, 0.64, 0.5]) { if (!L.pf.cut) break; L = lay(scale, points); }
  for (let keep = points.length - 1; L.pf.cut && keep >= 1; keep--) L = lay(0.5, [...points.slice(0, keep), `还有 ${points.length - keep} 条`]);
  const { nf, nameRows, vf, room, pf } = L;
  return (
    <div style={{ position: "absolute", left: pad, top: pad, width: inW, height: inH, color: ink, overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: top || points.length > 2 ? "flex-start" : "center" }}>
      {nameRows.map((s, i) => <div key={i} style={{ position: "relative", width: "fit-content", fontFamily: "var(--skb-display)", fontWeight: 900, fontSize: nf.fs, lineHeight: 1.12, color: nameCol, whiteSpace: "nowrap" }}>{s}{strike > 0 && <svg style={{ position: "absolute", left: -8, top: "48%", width: "calc(100% + 16px)", height: 14, overflow: "visible" }} viewBox="0 0 400 14" preserveAspectRatio="none" aria-hidden><Stroke k={strike} d="M3 9c70-8 150 5 210-1s120-5 184 2" style={{ fill: "none", stroke: strikeCol, strokeWidth: 6, strokeLinecap: "round", vectorEffect: "non-scaling-stroke" }} /></svg>}</div>)}
      {value && <div style={{ fontFamily: "var(--skb-num)", fontWeight: 800, fontSize: vf, lineHeight: 1.16, marginTop: 6, whiteSpace: "nowrap" }}>{clipEm(value, inW / vf / 1.04)}</div>}
      {points.length > 0 && room >= min * 1.2 && <div style={{ marginTop: 8, fontFamily: "var(--skb-hand)", fontWeight: 600, fontSize: pf.fs, lineHeight: 1.2 }}>
        {pf.blocks.map((b, i) => <div key={i} style={{ marginBottom: 4 }}>{b.map((s, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{s}</div>)}</div>)}
      </div>}
    </div>
  );
}

const paper = (_: unknown, bg: string, extra?: CSSProperties): CSSProperties => ({ position: "absolute", inset: 0, background: bg, borderRadius: "var(--skb-r)", ...extra });

/**
 * 前后对比:上面一张旧纸,胶带当合页,整张翻过去,翻到背面还透着反写的字,背面用铅笔记着旧内容;
 * 下面才是新的那张。另一版是旧纸被抽起来挪到一角,缩小压在新纸上。退场旧纸翻回盖住,再一起滑走。
 */
function ScrapBefore({ params, playToken }: EffectProps<ScrapBeforeParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const aside = params.layout === "aside";
  const toRight = !v && params.position === "right";
  const nameA = String(params.nameA ?? "").trim(), nameB = String(params.nameB ?? "").trim();
  const valueA = String(params.valueA ?? "").trim(), valueB = String(params.valueB ?? "").trim();
  const pointsA = listItems(String(params.pointsA ?? ""), Infinity), pointsB = listItems(String(params.pointsB ?? ""), Infinity);
  const title = String(params.title ?? "").trim(), verdict = String(params.verdict ?? "").trim();
  const areaW = v ? 980 : 520, areaH = v ? 420 : 860;
  const tf = flowRows([title], areaW - 50, v ? 44 : 90, 40 * ts, 28, 1.18);
  const tRows = title ? tf.blocks[0] : [];
  const tH = tRows.length ? tRows.length * tf.fs * 1.18 + 30 : 0;
  const vf = flowRows([verdict], areaW - 50, v ? 40 : 90, 36 * is, 26, 1.2);
  const vRows = verdict ? vf.blocks[0] : [];
  const vH = vRows.length ? vRows.length * vf.fs * 1.2 + 32 : 0;
  const bodyH = areaH - tH - vH;
  const X0 = v ? 50 : toRight ? stage.w - areaW - 56 : 56;
  const Y0 = v ? 1296 : Math.max(40, 460 - areaH / 2);

  // at 填到卡尾之后翻不完:退回自动,不让这张卡一直不翻
  const autoAt = Number.isFinite(D) ? Math.max(0.5, Math.min(1.3, D * 0.3)) : 1.3;
  const asked = Number(params.at) > 0 ? Number(params.at) : 0;
  const flipAt = asked && (!Number.isFinite(D) || asked < D - 1.2) ? asked : autoAt;
  const inK = eBack(prog(t, 0, 0.3));
  const open = eInOut(prog(t, flipAt, flipAt + 0.62));
  const backAt = Number.isFinite(D) ? D - 0.34 : Infinity;
  const close = Number.isFinite(D) ? eInOut(prog(t, backAt, D - 0.14)) : 0;
  const slide = Number.isFinite(D) ? eInOut(prog(t, D - 0.22, D)) : 0;
  // 退场:旧纸翻回盖上之后,整叠被合页那条胶带拽走,带一点旋转,不是平移
  const yank = kit.rot(toRight ? 9 : -9, 12, 2) * slide;
  const vK = eBack(prog(t, flipAt + 0.6, flipAt + 0.86)) * (1 - prog(t, backAt, backAt + 0.1));
  const paperA = kit.cover, inkA = kit.on(paperA);
  const paperB = kit.sheet, inkB = kit.sheetInk;
  const nameBCol = kit.readable(paperB, kit.accent, inkB);
  const dirOut = (v ? 1 : toRight ? 1 : -1) * (stage.w + 200);
  const titleEl = title && <div className="skb-slip" style={{ position: "absolute", left: 0, top: 0, fontSize: tf.fs, lineHeight: 1.18, opacity: t > 0 && slide < 1 ? 1 : 0, transform: `rotate(${f2(kit.rot(-1, 7, 1))}deg)` }}>{tRows.map((s, i) => <div key={i}>{s}</div>)}</div>;
  const verdictEl = (top: number) => verdict && <div className="skb-slip" style={{ position: "absolute", left: toRight ? undefined : 24, right: toRight ? 24 : undefined, top, zIndex: 9, fontSize: vf.fs, lineHeight: 1.2, background: kit.accent, color: kit.on(kit.accent), opacity: vK > 0 ? 1 : 0, transform: `scale(${f2(Math.max(0, vK))}) rotate(${f2(kit.rot(1.2, 8, 1.4))}deg)` }}>{vRows.map((s, i) => <div key={i}>{s}</div>)}</div>;

  if (aside) {
    // 新纸占大头,旧纸缩到 72% 压在一角。缩完的字也不小于 26px,所以旧纸的 min 是 36
    const W = areaW, H = areaH;
    const k = 0.72;
    const bW = v ? 640 : W - 20, bH = v ? bodyH : bodyH * 0.6;
    const bX = v ? W - bW : 20, bY = v ? tH : tH + bodyH - bH;
    const aW = v ? (W - bW + 22) / k : (W - 60) / k, aH = v ? bH / k : (bodyH - bH + 14) / k;
    const aFromX = bX + (bW - aW) / 2, aFromY = bY + (bH - aH) / 2;
    const aToX = 0 - (aW - aW * k) / 2, aToY = tH - (aH - aH * k) / 2;
    const m = open - close;
    const lift = Math.sin(Math.max(0, Math.min(1, m)) * Math.PI);
    const ax = aFromX + (aToX - aFromX) * m, ay = aFromY + (aToY - aFromY) * m - lift * 30;
    const sc = 1 + (k - 1) * m + lift * 0.04;
    return (
      <ScrapStage kit={kit} lands={f2(flipAt + 0.62)} className="skb-bfr" style={kit.sheetVars}>
        <ScrapBlock params={params} stage={stage} x={X0} y={Y0} w={W} h={H} ways={v ? [] : undefined} bleed={v ? 70 : 0}>
          <div style={{ position: "absolute", inset: 0, opacity: t > 0 ? 1 : 0, transform: `translateX(${f2(slide * dirOut)}px) rotate(${f2(yank)}deg) scale(${f2(Math.max(0.6, inK))})`, transformOrigin: "50% 50%" }}>
            {titleEl}
            <div style={{ position: "absolute", left: bX, top: bY, width: bW, height: bH, transform: `rotate(${f2(kit.rot(toRight ? -0.8 : 0.8, 1, 1.2))}deg)` }}>
              <div style={paper(kit, paperB, { boxShadow: "0 10px 16px rgba(20,12,4,.4)" })} />
              <Face w={bW} h={bH} name={nameB} value={valueB} points={pointsB} min={26} ink={inkB} nameCol={nameBCol} ts={ts} is={is} />
            </div>
            <div style={{ position: "absolute", left: ax, top: ay, width: aW, height: aH, zIndex: 4, transform: `scale(${f2(sc)}) rotate(${f2(kit.rot(-3.2, 2, 2) * m)}deg)`, transformOrigin: "50% 50%" }}>
              <div style={paper(kit, paperA, { boxShadow: `0 ${f2(8 + lift * 22)}px ${f2(14 + lift * 26)}px rgba(20,12,4,.45)` })} />
              <Face w={aW} h={aH} name={nameA} value={valueA} points={pointsA} min={36} ink={inkA} nameCol={inkA} ts={ts * 1.2} is={is * 1.2} />
              {/* 旧纸挪开后斜贴一条胶带 */}
              <div style={{ position: "absolute", left: aW / 2 - 90, top: -22, width: 180, height: 48, background: kit.tape, opacity: f2(prog(m, 0.8, 1)), transform: `rotate(${f2(kit.rot(4, 3, 3))}deg)` }} />
            </div>
            {verdictEl(tH + bodyH + 12)}
          </div>
        </ScrapBlock>
      </ScrapStage>
    );
  }

  // 翻盖。横版合页在上下两张之间,竖版在左右两张之间
  const sW = v ? (areaW - 10) / 2 : areaW, sH = v ? bodyH : (bodyH - 8) / 2;
  const hingeX = v ? sW + 5 : 0, hingeY = v ? tH : tH + sH + 8;
  const angle = (open - close) * 176 + Math.sin(prog(t, flipAt + 0.62, flipAt + 1.2) * Math.PI * 2) * 2.4 * (1 - close);
  const backSide = angle > 90;
  const rotate = v ? `rotateY(${f2(-angle)}deg)` : `rotateX(${f2(angle)}deg)`;
  const unflip = v ? "scaleX(-1)" : "scaleY(-1)";
  const shade = Math.sin((angle / 180) * Math.PI) * 0.34;
  const analogy = params.mode === "analogy";
  const strikeK = analogy ? 0 : prog(t, flipAt + 0.6, flipAt + 0.84);
  return (
    <ScrapStage kit={kit} lands={f2(flipAt + 0.62)} className="skb-bfr" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X0} y={Y0} w={areaW} h={areaH} ways={v ? [] : undefined} bleed={v ? 30 : 0}>
        <div style={{ position: "absolute", inset: 0, opacity: t > 0 ? 1 : 0, transform: `translateX(${f2(slide * dirOut)}px) rotate(${f2(yank)}deg)`, perspective: 1800, perspectiveOrigin: v ? `${f2(hingeX)}px 50%` : `50% ${f2(hingeY)}px` }}>
          {titleEl}
          <div style={{ position: "absolute", left: hingeX, top: hingeY, width: sW, height: sH, transform: `scale(${f2(Math.max(0.6, inK))})`, transformOrigin: v ? "0 50%" : "50% 0", transformStyle: "preserve-3d" }}>
            <div style={paper(kit, paperB, { boxShadow: "0 10px 16px rgba(20,12,4,.4)" })} />
            <Face w={sW} h={sH} name={nameB} value={valueB} points={pointsB} min={26} ink={inkB} nameCol={nameBCol} ts={ts} is={is} />
            <div style={{ position: "absolute", inset: 0, transformOrigin: v ? "0 50%" : "50% 0", transform: rotate, zIndex: 5 }}>
              {backSide ? (
                <div style={{ position: "absolute", inset: 0, transform: unflip }}>
                  <div style={paper(kit, "#efeadc", { boxShadow: "0 8px 12px rgba(20,12,4,.36)" })} />
                  {/* 透过纸背看到的正面:反写的、很淡 */}
                  {emW(nameA) <= 6 && pointsA.length <= 2 && <div style={{ position: "absolute", inset: 0, opacity: 0.12, transform: unflip }}><Face w={sW} h={sH} name={nameA} value="" points={[]} min={26} ink="#2b261e" nameCol="#2b261e" ts={ts} is={is} top /></div>}
                  <Face w={sW} h={sH} name={nameA} value={valueA} points={pointsA} min={26} ink={analogy ? "var(--skb-card-ink)" : "#5a5448"} nameCol={analogy ? "var(--skb-card-ink)" : "#5a5448"} ts={ts * 0.86} is={is} strike={strikeK} strikeCol={kit.accent} top />
                </div>
              ) : (
                <>
                  <div style={paper(kit, paperA, { boxShadow: "0 8px 12px rgba(20,12,4,.4)" })} />
                  <Face w={sW} h={sH} name={nameA} value={valueA} points={pointsA} min={26} ink={inkA} nameCol={inkA} ts={ts} is={is} />
                </>
              )}
              <div style={{ position: "absolute", inset: 0, background: "#1a120a", opacity: f2(shade), borderRadius: "var(--skb-r)" }} />
            </div>
          </div>
          {/* 胶带合页 */}
          <div style={v
            ? { position: "absolute", left: hingeX - 26, top: hingeY + sH / 2 - 100, width: 52, height: 200, background: kit.tape, zIndex: 8, opacity: f2(eOut(prog(t, 0.2, 0.4))), transform: `rotate(${f2(kit.rot(1, 4, 1))}deg)` }
            : { position: "absolute", left: sW / 2 - 110, top: hingeY - 26, width: 220, height: 52, background: kit.tape, zIndex: 8, opacity: f2(eOut(prog(t, 0.2, 0.4))), transform: `rotate(${f2(kit.rot(-1, 4, 1))}deg)` }} />
          {verdictEl(tH + bodyH + 12)}
        </div>
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapBeforeDef: EffectDef<ScrapBeforeParams> = {
  id: "scrap-before",
  addedAt: "2026-11-02",
  name: "ScrapBefore",
  description: "前后对比 · 旧纸以胶带为合页整张翻过去,背面透着反写的字、铅笔记着旧内容,下面才是新的;也可把旧纸抽起挪到一角",
  tags: ["翻转轮换"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "versus",
  holdZone: holdBelowChin,
  demo: { pointsA: "手动剪|一条三天", pointsB: "模板起稿|一条半天", verdict: "省下的时间拿去想选题" },
  defaults: { ...KIT_DEFAULTS, hand: "", nameA: "以前", nameB: "现在", title: "", pointsA: "", pointsB: "", valueA: "", valueB: "", verdict: "", at: 0, mode: "swap", layout: "flap", position: "left", titleSize: 100, itemSize: 100 },
  controls: [
    { key: "nameA", label: "前(旧纸)", type: "text" },
    { key: "nameB", label: "后(新纸)", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "valueA", label: "前的数(可空)", type: "text" },
    { key: "valueB", label: "后的数(可空)", type: "text" },
    { key: "pointsA", label: "前的要点(用 | 分开,可空)", type: "text" },
    { key: "pointsB", label: "后的要点(用 | 分开,可空)", type: "text" },
    { key: "verdict", label: "结论(可空)", type: "text" },
    { key: "at", label: "第几秒翻(念到才变,0 = 自动)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "mode", label: "两张的关系", type: "select", options: [{ label: "旧换新(旧的划掉)", value: "swap" }, { label: "类比(不划)", value: "analogy" }] },
    { key: "layout", label: "版式", type: "select", options: [{ label: "翻盖", value: "flap" }, { label: "挪到一角", value: "aside" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    { key: "titleSize", label: "名字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "要点大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapBefore,
};

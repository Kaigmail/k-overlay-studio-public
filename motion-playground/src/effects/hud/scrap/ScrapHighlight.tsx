import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { colorControl, emW, eInOut, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, KIT_CONTROLS, KIT_DEFAULTS, polyCss, prog, resolveKit, ScrapBlock, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapHighlightParams extends Record<string, unknown> {
  hand: ScrapHand;
  text: string;
  /** 句子里要划的词。空 = 整句都划 */
  emph: string;
  note: string;
  /** 版式:撕下的一小片书页 / 逐行剪开的纸条 */
  layout: "page" | "strips";
  position: "left" | "right";
  color: string;
  titleSize: number;
  itemSize: number;
  at: number;
  __start?: number;
  __end?: number;
}

const LH = 1.56;

/** 荧光笔划字:一小片书页撕下来,方头荧光笔压过要紧的词,笔过的地方染亮,其余的字退成灰 */
function ScrapHighlight({ params, playToken }: EffectProps<ScrapHighlightParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const strips = params.layout === "strips";
  const right = !v && params.position === "right";
  const ts = (Number(params.titleSize) || 100) / 100;
  const is = (Number(params.itemSize) || 100) / 100;
  const ink = params.color || kit.marker(kit.sheet, kit.sheetInk);

  const W = v ? 950 : 700;
  const pad = strips ? 26 : 44;
  const inner = W - pad * 2;
  const note = (params.note ?? "").trim();
  const noteFlow = flowRows([note], inner, v ? 110 : 130, 46 * is, 28, 1.25);
  const noteH = note ? noteFlow.blocks[0].length * noteFlow.fs * 1.25 + 48 : 0;
  const maxH = (v ? 500 : 760) - noteH - (strips ? 0 : 96);
  const emph = (params.emph ?? "").trim();
  const { fs, blocks } = flowRows([params.text ?? ""], inner, maxH, (v ? 96 : 92) * ts, 34, LH, 0, emph);
  const rows = blocks[0];
  const rowH = fs * LH;

  // 要划的地方:按字数定位到每一行的一段。找不到或没写就整句
  const whole = rows.join("");
  const hit = emph ? whole.indexOf(emph) : -1;
  const [h0, h1] = hit >= 0 ? [hit, hit + emph.length] : [0, whole.length];
  const at = Number(params.at) > 0 ? Number(params.at) : 0.5;
  let acc = 0, when = at;
  const bars = rows.map((r) => {
    const a = Math.max(h0, acc) - acc, b = Math.min(h1, acc + r.length) - acc;
    acc += r.length;
    if (b <= a) return null;
    const x0 = emW(r.slice(0, a)) * fs, x1 = emW(r.slice(0, b)) * fs;
    const dur = Math.max(0.16, Math.min(0.5, (x1 - x0) / 1500));
    const bar = { a, b, x0, x1, at: when, dur };
    when += dur + 0.07;
    return bar;
  });
  const hlEnd = when;
  const noteAt = hlEnd + 0.1;
  const t = fitClock(clock.t, clock.D, noteAt + 0.5);
  const dim = hit >= 0 ? eOut(prog(t, at, at + 0.4)) : 0;
  const out = clock.exit(0.3); // 退场:这页被一把揪走
  const paperK = eOut(prog(t, 0, 0.28));

  const stackH = rows.length * rowH + (strips ? (rows.length - 1) * 12 : 0);
  const H = stackH + (strips ? 0 : 96) + noteH;
  const X = v ? (stage.w - W) / 2 : right ? stage.w - W - 64 : 64;
  const Y = stage.h - H - (v ? 340 : 96);

  // 笔头此刻的位置
  const cur = bars.reduce<{ x: number; y: number; on: boolean } | null>((res, b, i) => {
    if (!b) return res;
    if (t >= b.at - 0.1 && t <= b.at + b.dur + 0.06) {
      const k = eInOut(prog(t, b.at, b.at + b.dur));
      const sx = strips && right ? W - (emW(rows[i]) * fs + pad * 2 + fs * 0.2) - (i % 2 ? 22 : 0) : strips && i % 2 ? 22 : 0;
      return { x: sx + pad + b.x0 + (b.x1 - b.x0) * k, y: (strips ? 0 : 48) + i * (rowH + (strips ? 12 : 0)), on: true };
    }
    return res;
  }, null);

  const row = (r: string, i: number) => {
    const b = bars[i];
    const parts = b ? [r.slice(0, b.a), r.slice(b.a, b.b), r.slice(b.b)] : [r, "", ""];
    const k = b ? prog(t, b.at, b.at + b.dur) : 0;
    const k2 = b ? prog(t, b.at + b.dur * 0.55, b.at + b.dur * 1.5) : 0;
    const my = rowH * 0.5;
    const d = b ? `M${f2(b.x0 - fs * 0.06)} ${f2(my + fs * 0.03)}L${f2(b.x1 + fs * 0.1)} ${f2(my - fs * 0.05)}` : "";
    const d2 = b ? `M${f2(b.x0 + fs * 0.05)} ${f2(my + fs * 0.2)}L${f2(b.x1 - fs * 0.02)} ${f2(my + fs * 0.14)}` : "";
    const faded = `color-mix(in srgb, var(--skb-card-ink) ${f2(100 - dim * 40)}%, var(--skb-card))`;
    return (
      <div key={i} className="skb-hl-row" style={{ height: rowH, fontSize: fs, lineHeight: `${f2(rowH)}px`, opacity: strips ? 1 : undefined }}>
        {b && (
          <svg className="skb-hl-ink" width={inner + fs} height={rowH} style={{ left: 0, top: 0 }} aria-hidden>
            <Stroke k={k} d={d} style={{ stroke: ink, strokeWidth: fs * 1.08 }} />
            <Stroke k={k2} d={d2} style={{ stroke: ink, strokeWidth: fs * 0.5, opacity: 0.45 }} />
          </svg>
        )}
        <span style={{ color: faded }}>{parts[0]}</span>
        <span>{parts[1]}</span>
        <span style={{ color: faded }}>{parts[2]}</span>
      </div>
    );
  };

  return (
    <ScrapStage kit={kit} lands={bars.filter(Boolean).map((b) => f2(b!.at + b!.dur)).join(",")} className="skb-hl" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} bleed={v ? 30 : 0}>
        <div style={{ position: "absolute", inset: 0, transformOrigin: right ? "100% 100%" : "0 100%", transform: `translate(${f2(out * (right ? stage.w - X + 120 : -(X + W + 120)))}px,${f2(out * (v ? 0 : -60))}px) rotate(${f2(out * (v ? 0 : right ? 18 : -18))}deg)` }}>
          {!strips && (
            <div className="skb-hl-pagewrap" style={{ width: W, height: stackH + 96, opacity: t <= 0 ? 0 : 1, transform: `translateY(${f2((1 - paperK) * 90)}px) rotate(${f2(kit.rot(-1.1, 1) + (1 - paperK) * -5)}deg)` }}>
              <div className="skb-hl-page" style={kit.edgeK > 0 ? { clipPath: polyCss([[0, 0], ...kit.torn(W, 0, W, stackH + 96, 12, 7, 11), [0, stackH + 96]]) } : { borderRadius: "var(--skb-r)" }}>
                <i className="skb-hl-gutter" />
                {/* 上下两行被撕断的邻行:这是从一本书上撕下来的 */}
                <i className="skb-hl-cutline" style={{ top: 16 }} />
                <i className="skb-hl-cutline" style={{ bottom: 14 }} />
                <div style={{ position: "absolute", left: pad, top: 48 }}>{rows.map(row)}</div>
              </div>
            </div>
          )}
          {strips && rows.map((r, i) => {
            const w = emW(r) * fs + pad * 2 + fs * 0.2;
            const k = eOut(prog(t, i * 0.09, 0.26 + i * 0.09));
            return (
              <div key={i} className="skb-hl-stripwrap" style={{ left: right ? W - w - (i % 2 ? 22 : 0) : i % 2 ? 22 : 0, top: i * (rowH + 12), width: w, height: rowH, opacity: k > 0 ? 1 : 0, transform: `translateX(${f2((1 - k) * (right ? 200 : -200))}px) rotate(${f2(kit.rot(i % 2 ? 0.7 : -0.8, i + 3, 1.4))}deg)` }}>
                <div className="skb-hl-strip" style={{ paddingLeft: pad, clipPath: polyCss([...kit.torn(0, 0, w, 0, i + 3, 1.6, 22), ...kit.torn(w, rowH, 0, rowH, i + 5, 1.6, 22)]) }}>{row(r, i)}</div>
              </div>
            );
          })}
          {cur && <div className="skb-hl-pen" style={{ left: cur.x, top: cur.y + rowH * 0.5, fontSize: fs, background: ink }} />}
          {note && (
            <div className="skb-slip" style={{ position: "absolute", ...(right ? { right: 24 } : { left: 24 }), top: stackH + (strips ? 8 : 80), fontSize: noteFlow.fs, opacity: t < noteAt ? 0 : 1, transform: `rotate(${f2(kit.rot(right ? 1.4 : -1.4, 7))}deg)` }}>
              {noteFlow.blocks[0].map((r, i) => <div key={i}><HandText text={r} t={t} at={noteAt + i * 0.2} step={0.03} rise={5} /></div>)}
            </div>
          )}
        </div>
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapHighlightDef: EffectDef<ScrapHighlightParams> = {
  id: "scrap-highlight",
  hideControls: ["kDisplay", "kTexture"],
  addedAt: "2026-11-01",
  name: "ScrapHighlight",
  description: "荧光笔划字 · 从书上撕下来的一页印刷字,方头荧光笔压过要紧的词,其余的字退成灰,一句金句放在人旁边",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "quote",
  demo: { emph: "多想一步" },
  defaults: { ...KIT_DEFAULTS, hand: "", text: "真正拉开差距的,是你愿意多想一步", emph: "", note: "", layout: "page", position: "left", color: "", titleSize: 100, itemSize: 100, at: 0 },
  controls: [
    { key: "text", label: "金句", type: "text" },
    { key: "emph", label: "要划的词(空 = 整句都划)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "撕下的书页", value: "page" }, { label: "逐行剪开的纸条", value: "strips" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    colorControl("color", "荧光笔颜色(空 = 跟随)"),
    { key: "titleSize", label: "金句大小", type: "range", min: 50, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "手写大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "at", label: "开始划的秒(0 = 自动)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapHighlight,
};

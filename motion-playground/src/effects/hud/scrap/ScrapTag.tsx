import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { hasTimes, itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { cl, clipEm, emW, eInOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, KIT_CONTROLS, KIT_DEFAULTS, listKeep, polyCss, prog, resolveKit, ScrapBlock, ScrapStage, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapTagParams extends Record<string, unknown> {
  hand: ScrapHand;
  /** 每行一个词,用 | 分开 */
  items: string;
  note: string;
  /** 版式:贴边一摞 / 斜贴一角 */
  layout: "stack" | "corner";
  position: "left" | "right";
  titleSize: number;
  itemSize: number;
  startAt: number;
  gap: number;
  /** 逐条秒数:念到第几个词贴第几条。空 = 等距 */
  times: string;
  __start?: number;
  __end?: number;
}

/** 四种和纸胶带的花样。半透明,人能透过来 */
const pattern = (i: number, on: string): CSSProperties => {
  const c = on === "#1d1a14" ? "rgba(255,255,255,.26)" : "rgba(255,255,255,.14)";
  return [
    { backgroundImage: `repeating-linear-gradient(115deg, ${c} 0 12px, transparent 12px 32px)` },
    { backgroundImage: `radial-gradient(circle, ${c} 5px, transparent 5.5px)`, backgroundSize: "30px 30px" },
    { backgroundImage: `linear-gradient(${c} 50%, transparent 50%), linear-gradient(90deg, ${c} 50%, transparent 50%)`, backgroundSize: "34px 34px" },
    { backgroundImage: `linear-gradient(${c}, ${c}), linear-gradient(${c}, ${c})`, backgroundSize: "100% 9px", backgroundPosition: "0 10px, 0 calc(100% - 10px)", backgroundRepeat: "no-repeat" },
  ][i % 4];
};

/** 关键词胶带:一卷胶带从画面边上滚过去,滚过的地方留下一条印着词的和纸,到头咬断,卷子弹走。退场从远端撕回去 */
function ScrapTag({ params, playToken }: EffectProps<ScrapTagParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const corner = params.layout === "corner";
  const right = !v && params.position === "right";
  const ts = (Number(params.titleSize) || 100) / 100;
  const is = (Number(params.itemSize) || 100) / 100;
  const words = listKeep(params.items, 5); // 超过 5 条并进最后一条,不丢内容
  const n = Math.max(1, words.length);
  const start = Number(params.startAt) || 0.05;
  const gap = Math.max(0.1, Number(params.gap) || 0.34);
  const roll = 0.3;
  const timed = hasTimes(params.times);
  const ats = itemTimes(params.times, n, (i) => start + gap * i);
  const t = timed ? clock.t : fitClock(clock.t, clock.D, ats[n - 1] + roll + 0.7);
  const D = clock.D;

  const maxL = corner ? (v ? 860 : 680) : v ? 960 : 640;
  const edgeIn = 60; // 胶带从画面外接进来
  const deg = corner ? kit.rot(v ? -13 : -24, 1, 2) : 0;
  const tan = Math.abs(Math.tan((deg * Math.PI) / 180));
  // 每条自己定字号:长的缩,短的不跟着缩;总高度封顶,竖版不顶到脸
  const capH = v ? 520 : 620;
  const base = Math.min((v ? 124 : 108) * ts, capH / (n * 1.42 + (n - 1) * 0.12));
  const minFs = 36;
  const color4 = [kit.accent2, kit.accent, kit.accent3, kit.accent4];
  let stack = 0;
  const rows = words.slice().reverse().map((raw) => {
    const room0 = maxL - edgeIn - 74;
    const fs = Math.max(minFs, Math.min(base, room0 / Math.max(1, emW(raw))));
    const rowH = Math.round(fs * 1.42);
    const y = -(stack + rowH);
    stack += rowH + (corner ? 6 : 14);
    const extra = Math.abs(y + rowH / 2) * tan; // 斜贴时越靠上的条,画面外那截越长
    return { raw, fs, rowH, y, extra, s: clipEm(raw, room0 / fs) };
  }).reverse();
  const listH = stack;
  const note = (params.note ?? "").trim();
  const noteFlow = flowRows([note], maxL - 130, v ? 110 : 130, 42 * is, 28, 1.25);
  const noteH = note ? noteFlow.blocks[0].length * noteFlow.fs * 1.25 + 48 : 0;
  const noteAt = ats[n - 1] + roll + 0.1;

  const rise = corner ? tan * maxL * 0.9 : 0;
  const H = listH + noteH + rise;
  const W = maxL;
  const X = right ? stage.w - W : 0;
  const Y = stage.h - H - (v ? 330 : corner ? 30 : 100);

  return (
    <ScrapStage kit={kit} lands={words.map((_, i) => f2(ats[i] + roll)).join(",")} itemLands={ats.map((a) => a + roll)} className="skb-tag">
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H}>
        <div style={{ position: "absolute", left: right ? W : 0, top: rise + listH, transformOrigin: "0 0", transform: `rotate(${f2(right ? -deg : deg)}deg)` }}>
          {rows.map(({ s: word, fs, rowH, y, extra }, i) => {
            const L = emW(word) * fs + 74 + edgeIn + extra;
            const at = ats[i];
            const k = eInOut(prog(t, at, at + roll));
            // 退场按真实时间算(t 可能被 fitClock 加快),最后一条正好在卡结束时撕完
            const peelStart = Number.isFinite(D) ? D - 0.3 - (n - 1 - i) * 0.04 : Infinity;
            const peel = Number.isFinite(D) ? eInOut(prog(clock.t, peelStart, peelStart + 0.3)) : 0;
            const shown = L * k * (1 - peel);
            const color = color4[i % 4];
            const on = kit.on(color);
            const rd = rowH * (1.14 - 0.18 * k);
            const fly = eInOut(prog(t, at + roll, at + roll + 0.18));
            // 咬断的锯齿:只在远端
            const teeth: [number, number][] = [];
            const T = 8;
            for (let q = 0; q <= T; q++) teeth.push([L - (q % 2 ? 11 : 0), (q / T) * rowH]);
            const sign = right ? -1 : 1;
            return (
              <div key={i} style={{ position: "absolute", left: right ? -L : 0, top: y, width: L, height: rowH, transform: `rotate(${f2(kit.rot(i % 2 ? 0.8 : -0.9, i + 3, 1.2) * (corner ? 0.5 : 1))}deg)`, transformOrigin: right ? "100% 50%" : "0 50%" }}>
                {shown > 0 && <div className="skb-tag-clip" style={{ position: "absolute", top: -8, height: rowH + 16, width: shown, ...(right ? { right: 0 } : { left: 0 }), overflow: "hidden" }}>
                  <div style={{ position: "absolute", top: 8, width: L, height: rowH, ...(right ? { right: 0 } : { left: 0 }), transform: right ? "scaleX(-1)" : undefined, clipPath: polyCss([[0, 0], ...teeth, [0, rowH]]) }}>
                    <div className="skb-tag-tape" style={{ background: color, ...pattern(i, on) }} />
                  </div>
                  <div className="skb-tag-word" style={{ position: "absolute", top: 8, height: rowH, width: L, ...(right ? { right: 0, paddingRight: edgeIn + extra, paddingLeft: 40, textAlign: "right" } : { left: 0, paddingLeft: edgeIn + extra, paddingRight: 40 }), fontSize: fs, lineHeight: `${rowH}px`, color: on }}>{word}</div>
                </div>}
                {k > 0 && fly < 1 && (
                  <div className="skb-tag-roll" style={{ width: rd, height: rd, top: (rowH - rd) / 2, [right ? "right" : "left"]: L * k - rd / 2, background: color, opacity: f2(1 - cl((fly - 0.5) * 2)), transform: `translate(${f2(sign * fly * 140)}px,${f2((v ? 1 : -1) * fly * 90)}px) rotate(${f2(sign * k * 540 + sign * fly * 200)}deg)` }}>
                    <i />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {note && (
          <div className="skb-slip" style={{ position: "absolute", top: rise + listH + 8, ...(right ? { right: 44 } : { left: 44 }), fontSize: noteFlow.fs, opacity: t < noteAt ? 0 : 1, clipPath: `inset(-20px ${f2(clock.exit(0.24) * 100)}% -20px -20px)`, transform: `rotate(${f2(kit.rot(right ? 1.2 : -1.2, 9))}deg)` }}>
            {noteFlow.blocks[0].map((r, i) => <div key={i}><HandText text={r} t={t} at={noteAt + i * 0.2} step={0.03} rise={5} /></div>)}
          </div>
        )}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapTagDef: EffectDef<ScrapTagParams> = {
  id: "scrap-tag",
  hideControls: ["kTexture", "kEdge"],
  addedAt: "2026-11-01",
  name: "ScrapTag",
  description: "关键词胶带 · 胶带卷从画面边上滚过去,留下一条条印着词的半透明和纸,到头咬断,退场再撕回去",
  tags: ["逐条落位", "生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "keyword",
  defaults: { ...KIT_DEFAULTS, hand: "", items: "省时间|少返工|能复用", note: "", layout: "stack", position: "left", titleSize: 100, itemSize: 100, ...TIMES_DEFAULTS, startAt: 0.05, gap: 0.34 },
  controls: [
    { key: "items", label: "关键词(每行一个)", type: "text", list: { max: 5 } },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "贴边一摞", value: "stack" }, { label: "斜贴一角", value: "corner" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    { key: "titleSize", label: "关键词大小", type: "range", min: 50, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "手写大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    TIMES_CONTROL,
    { key: "startAt", label: "第一条的秒", type: "range", min: 0, max: 20, step: 0.05, unit: "s" },
    { key: "gap", label: "每条间隔(s)", type: "range", min: 0.1, max: 6, step: 0.02, unit: "s" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapTag,
};

// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import { useMemo, type CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import type { CaptionLine } from "../captionLines";
import { CAPTION_DEFAULTS, useCaptionCues, LINES_HELP, TIMES_HELP, capPlace, capWash, capZone, type CapMetrics, useCaptionRows, useCaptionTrack, type CapRow, type ProCaptionParams } from "./caption";
import { ProField, cl, eInOut, eOut, f2, fillCss, prog, proControls, proDefaults, proPalette, shapeCss, titleFont, usePro, type ProCommon } from "./libraryKit";

export interface ProSubfocusParams extends ProCommon, ProCaptionParams {
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["spot", "roll", "column"] as const;
const WEIGHT = 600, TRACK = 0.03, GOLD = 1.16;
const metrics: CapMetrics = (p, ratio, layout) => {
  const vertical = ratio === "v";
  const column = layout === "column";
  const size = Math.round((column ? (vertical ? 58 : 52) : vertical ? 48 : 50) * ((Number(p.titleSize) || 100) / 100));
  const lead = column ? 1.5 : 1.42;
  return { size, maxW: column ? (vertical ? 840 : 520) : vertical ? 760 : 1280, bottom: column && !vertical ? 900 : vertical ? 1452 : 1006, left: column ? (vertical ? 56 : 72) : undefined, weight: WEIGHT, track: TRACK, gold: GOLD, lead, padW: 8, padH: layout === "roll" ? Math.round(size * lead * 0.72) + 14 : 8 };
};

/** 把一句切成词:每个字属于第几个词。关键词算一个词 */
function wordsOf(L: CaptionLine) {
  const text = L.chars.map((c) => c.ch).join("");
  const seg = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("zh", { granularity: "word" }) : null;
  const of: number[] = [];
  const starts: number[] = [];
  const push = (from: number, len: number) => { starts.push(from); for (let i = 0; i < len; i++) of[from + i] = starts.length - 1; };
  if (seg) {
    // 按码元切的,chars 按字符算:逐段换算成字符数
    let at = 0;
    for (const s of seg.segment(text)) { const len = Array.from(s.segment).length; push(at, len); at += len; }
  } else {
    for (let i = 0; i < L.chars.length; i += 2) push(i, Math.min(2, L.chars.length - i));
  }
  // 关键词并成一个词
  const merged: number[] = [];
  let w = -1, lastKw = -1, lastOf = -1;
  L.chars.forEach((c, i) => {
    if (c.kw >= 0 ? c.kw !== lastKw : of[i] !== lastOf || lastKw >= 0) w++;
    merged[i] = w; lastKw = c.kw; lastOf = of[i];
  });
  const at: number[] = [];
  merged.forEach((m, i) => { if (at[m] === undefined) at[m] = L.chars[i].at; });
  return { of: merged, at };
}

/**
 * 重点字幕:整句压暗,只有正在念的词亮起来、微微抬一点,一根短线在词下面跟着走。
 * 版式:居中一句 / 提词式,上一句退到上面变小变暗 / 站在人一侧的一栏字。
 */
function ProSubfocus({ params, playToken }: EffectProps<ProSubfocusParams>) {
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-subfocus", LAYOUTS, playToken, useCaptionCues(params.lines, params.charTimes));
  const at = capPlace(params, ratio, LAYOUTS, metrics);
  const { t, look, carrier, material, shape, layout, v, titleK } = k;
  const c = proPalette(carrier, look);
  const font = titleFont(look);
  const column = layout === "column", roll = layout === "roll";
  const size = Math.round((column ? (vertical ? 58 : 52) : vertical ? 48 : 50) * titleK);
  const maxW = at.W;
  const tr = useCaptionTrack(params.lines, params.charTimes, t);
  const allRows = useCaptionRows(tr.list, size, font, WEIGHT, TRACK, maxW, GOLD);
  const words = useMemo(() => tr.list.map(wordsOf), [tr.list]);
  const { L, prev, contPrev, on, dt } = tr;
  if (!L || on <= 0.001) return <ProField vars={offsetVars(params)} land="0.5" fill={c.wash} wash="none"><div /></ProField>;

  const rows = allRows[tr.idx];
  const lhOf = (l: { gold: boolean }) => Math.round((l.gold ? size * GOLD : size) * (column ? 1.5 : 1.42));
  const lh = lhOf(L);
  const alignLeft = column;
  const x0 = vertical ? 56 : 72;
  const bottom = column && !vertical ? 900 : vertical ? 1452 : 1006;
  const cx = stage.w / 2;
  const rowX = (r: CapRow) => (alignLeft ? x0 : cx - r.w / 2);
  const W = words[tr.idx];
  let cur = -1;
  W.at.forEach((a, i) => { if (a <= t) cur = i; });
  const appear = contPrev ? 1 : eOut(prog(dt, 0, 0.4));
  const a = cl(t / 0.45);
  const blockH = rows.length * lh;

  /** 每个词的亮度:念到时升上来,下一个词开始后慢慢落回去 */
  const glow = (w: number) => {
    const on1 = cl((t - W.at[w]) / 0.09);
    const nextAt = W.at[w + 1];
    const off = nextAt === undefined ? (t > L.e ? cl((t - L.e) / 0.3) : 0) : cl((t - nextAt) / 0.28);
    return eInOut(on1) * (1 - eInOut(off));
  };
  const curRow = rows.findIndex((r) => r.chars.some((ch) => W.of[ch.i] === cur));
  /** 词下那根短线:位置和宽度都从上个词滑过来 */
  const wordBox = (w: number, r: CapRow) => {
    const hit = r.chars.filter((ch) => W.of[ch.i] === w);
    return hit.length ? { x: rowX(r) + hit[0].x, w: hit.reduce((s, ch) => s + ch.w, 0) } : null;
  };
  let tick: CSSProperties | null = null;
  if (cur >= 0 && curRow >= 0) {
    const now = wordBox(cur, rows[curRow])!;
    const was = cur > 0 ? wordBox(cur - 1, rows[curRow]) : null;
    const m = eOut(prog(t, W.at[cur], 0.16));
    const x = was ? was.x + (now.x - was.x) * m : now.x;
    const w = was ? was.w + (now.w - was.w) * m : now.w * m;
    const last = t > L.e ? 1 - cl((t - L.e) / 0.25) : 1;
    tick = { position: "absolute", left: x, width: Math.max(0, w - size * TRACK), top: (curRow + 1) * lh - Math.round(size * 0.1), height: Math.max(2, v.rule), background: c.pop, opacity: f2(last * appear * on) };
  }
  const shadow = carrier === "plate" ? "none" : `0 1px 6px rgba(${c.wash},.6)`;
  const line = (r: CapRow, ri: number) => (
    <div key={ri} style={{ position: "absolute", top: ri * lh, left: rowX(r), height: lh, font: `${WEIGHT} ${L.gold ? size * GOLD : size}px/${lh}px ${font}`, letterSpacing: `${TRACK}em`, whiteSpace: "nowrap", textShadow: shadow }}>
      {r.chars.map((ch) => {
        const w = W.of[ch.i];
        const g = t >= W.at[w] ? glow(w) : 0;
        const said = t >= W.at[w];
        const base = said ? 0.58 : 0.4;
        const kwAcc = ch.kw >= 0 && said;
        return (
          <span key={ch.i} style={{ display: "inline-block", color: kwAcc ? `color-mix(in srgb,${c.pop} ${f2(55 + 45 * g)}%,${c.ink})` : c.ink, opacity: f2(base + (1 - base) * g), transform: `translateY(${f2(-g * size * 0.05)}px)` }}>
            {ch.ch === " " ? " " : ch.ch}
          </span>
        );
      })}
    </div>
  );
  // 提词式:上一句往上滑到当前句头上,字变小变暗
  const backRow = roll && prev && (L.s - prev.e < 1.2) ? allRows[tr.idx - 1][allRows[tr.idx - 1].length - 1] : null;
  const rise = eOut(prog(dt, 0, 0.42));
  const smallK = 0.72;
  const enterY = roll ? (1 - rise) * lh * 0.9 : (1 - appear) * 22;
  const enterOp = roll && prev && contPrev ? rise : appear;
  const y1 = bottom, y0 = bottom - blockH - (backRow ? lh * smallK + 6 : 0);
  const wash = carrier === "plate" ? "none"
    : column && !vertical ? `radial-gradient(760px ${f2(blockH + 300)}px at 0px ${f2(bottom - blockH / 2)}px,rgba(${c.wash},${f2((carrier === "fog" ? 0.86 : 0.74) * a)}) 50%,rgba(${c.wash},0))`
    : capWash(c.wash, a, stage.h, y0 - 8, y1 + 8, carrier === "fog" ? 120 : 70, carrier === "fog" ? 0.6 : 0.62);
  const plated = carrier === "plate";
  const maxRow = rows.reduce((m, r) => Math.max(m, r.w), 0);
  const sway = Math.sin((t / 16 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  return (
    <ProField move={at.move} zIndex={9} vars={offsetVars(params)} land="0.5" fill={c.wash} wash={wash} perspective={1500} origin={column ? "10% 60%" : "50% 90%"}>
      <div
        className="pro-world"
        data-drag-x="offsetX"
        data-drag-y="offsetY"
        style={{ left: 0, top: bottom - blockH, width: stage.w, height: 0, color: c.ink, opacity: f2(on), transformOrigin: column ? "0% 0%" : "50% 100%", transform: `translateZ(${f2((1 - appear * on) * -90)}px) ${column && !vertical ? `rotateY(${f2(6 + sway * 1.5)}deg)` : `rotateX(${f2(sway * 0.6)}deg)`}` }}
      >
        {plated && <div style={{ position: "absolute", left: alignLeft ? x0 - 26 : cx - maxRow / 2 - 30, top: -14, width: maxRow + 56, height: blockH + 30, ...fillCss(material, c.solid, c.line), ...shapeCss(shape, 12), outline: "none", opacity: f2(appear) }} />}
        {backRow && (
          <div style={{ position: "absolute", left: 0, top: 0, width: stage.w, transform: `translateY(${f2(-(lhOf(prev!) * smallK + 4) * rise)}px)` }}>
            <div style={{ position: "absolute", left: rowX(backRow) + (alignLeft ? 0 : (backRow.w * (1 - (1 - (1 - smallK) * rise))) / 2), top: -lhOf(prev!) + lh * (1 - rise) * 0, height: lhOf(prev!), font: `${WEIGHT} ${prev!.gold ? size * GOLD : size}px/${lhOf(prev!)}px ${font}`, letterSpacing: `${TRACK}em`, whiteSpace: "nowrap", color: c.ink, opacity: f2(0.32 + 0.3 * (1 - rise)), transformOrigin: "0% 100%", transform: `scale(${f2(1 - (1 - smallK) * rise)})`, textShadow: shadow }}>
              {backRow.chars.map((ch) => ch.ch).join("")}
            </div>
          </div>
        )}
        <div style={{ position: "absolute", left: 0, top: 0, width: stage.w, height: blockH, transform: `translateY(${f2(enterY)}px)`, opacity: f2(enterOp) }}>
          {rows.map(line)}
          {tick && <div style={tick} />}
        </div>
      </div>
    </ProField>
  );
}

export const proSubfocusDef: EffectDef<ProSubfocusParams> = {
  id: "pro-subfocus",
  hideControls: ["itemSize"],
  fn: "caption",
  addedAt: "2026-11-01",
  name: "ProSubfocus",
  description: "重点字幕 · 整句压暗,只有正在念的词亮起来,一根短线在词下面跟着走",
  tags: ["扫过点亮"],
  selfPosition: true,
  captionZone: capZone(LAYOUTS, metrics),
  vTier: "still",

  defaults: { ...CAPTION_DEFAULTS, ...proDefaults("carrier"), ...OFFSET_DEFAULTS },
  controls: [
    ...proControls("carrier", [{ label: "居中一句", value: "spot" }, { label: "提词式 · 上一句退到上面", value: "roll" }, { label: "站在人左边的一栏", value: "column" }]),
    { key: "lines", label: "字幕(一行一条 起始秒|结束秒|文本)", type: "textarea", rows: 8, help: LINES_HELP },
    { key: "charTimes", label: "逐字时间(可选,一行对应一条字幕)", type: "textarea", rows: 4, help: TIMES_HELP },
    ...OFFSET_CONTROLS,
  ],
  Component: ProSubfocus,
};

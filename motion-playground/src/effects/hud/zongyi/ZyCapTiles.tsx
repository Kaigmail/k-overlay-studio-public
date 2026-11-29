import { useMemo } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { CAP_CONTROLS, CAP_DEFAULTS, capAt, capMetrics, capPlace, capZone, enBlock, pageAt, paginate, parseCues, popOn, type CapParams, type CapShape, cueSecs } from "./captionKit";
import { eBack, f2, LOOK_CONTROLS, LOOK_DEFAULTS, prog, ring, Tile, useLook, useZyClock, cardLen, ZyStage, type ZyLookParams } from "./kit";

export interface ZyCapTilesParams extends ZyLookParams, CapParams {
  /** 一条色条,当前字蹦出来 / 每个字都是字块 / 当前字变成大字块在句子上方蹦 */
  layout: "rail" | "tiles" | "big";
  /** 蹦多高(字号的百分比) */
  hop: number;
  bar: "panel" | "ink" | "line";
}
const shapeOf = (p: Record<string, unknown>): CapShape => {
  const layout = p.layout ?? "rail", hop = (Number(p.hop) || 70) / 100;
  if (layout === "tiles") return { chW: 1.26, lineK: 1.36, padK: 0, above: hop * 0.5, below: 0 };
  return { chW: 1.04, lineK: 1.26, padK: 0.5, above: 0.26 + (layout === "big" ? 2.7 + hop * 0.7 : hop * 0.8), below: 0.26 };
};
const HOLD = 0.34; // 一个字最多蹦这么久,语速慢时不会一直悬着

/** 字块字幕:念到哪个字,哪个字变成彩色几何块蹦起来 */
function ZyCapTiles({ params, playToken }: EffectProps<ZyCapTilesParams>) {
  const stage = useStageSize();
  const ratio = useStageRatio();
  const look = useLook(params);
  const D0 = cardLen(params);
  const cues = useMemo(() => parseCues(params.lines, params.charTimes, D0), [params.lines, params.charTimes, D0]);
  const { t, D } = useZyClock(params, playToken, cueSecs(cues));
  const layout = params.layout ?? "rail";
  const now = capAt(cues, t, D);
  if (!now) return <ZyStage look={look}><span /></ZyStage>;
  const { cue, out } = now;
  const { place, fade } = capPlace(params as unknown as Record<string, unknown>, ratio, shapeOf(params as unknown as Record<string, unknown>));
  const m0 = capMetrics(stage, params.titleSize, params.y, cue.gold);
  const m = { ...m0, maxW: Math.min(m0.maxW, place.w) };
  const tileMode = layout === "tiles";
  const chW = tileMode ? 1.26 : 1.04;
  const pages = paginate(cue, m.fs, m.maxW, chW);
  const { page, index } = pageAt(pages, t);
  const en = enBlock(cue.en, m.fs, m.maxW);
  const lineH = m.fs * (tileMode ? 1.36 : m.lh);
  const ph = page.lines * lineH + en.h;
  const padX = m.fs * 0.5, padY = m.fs * 0.26;
  const barFill = params.bar === "ink" ? "#111014" : params.bar === "line" ? look.line : look.panel;
  const ink = params.bar === "line" ? "#111014" : params.bar === "ink" ? "#ffffff" : look.panelInk;
  const accent = popOn(look, barFill, ink);
  const enter = eBack(prog(t, Math.max(cue.s, page.start), Math.max(cue.s, page.start) + 0.2));
  const startIdx = pages.slice(0, index).reduce((n, p) => n + p.toks.length, 0);
  const hopPx = m.fs * ((Number(params.hop) || 70) / 100);
  const baseTop = -ph;

  const nodes = page.toks.map((tk, n) => {
    const nextAt = page.toks[n + 1]?.at ?? pages[index + 1]?.start ?? cue.e;
    const dur = Math.max(0.14, Math.min(HOLD, nextAt - tk.at + 0.06));
    const u = (t - tk.at) / dur;
    const live = u > 0 && u < 1;
    const said = t >= tk.at;
    const lift = live ? Math.pow(Math.sin(u * Math.PI), 0.7) : 0;
    const top = baseTop + tk.li * lineH;
    const i = startIdx + n;
    const landed = ring(t - tk.at - dur, 26, 12);

    if (tileMode) {
      const dim = !said;
      return (
        <span key={n} className="zy-cap-tok" style={{ left: tk.x, top, fontSize: m.fs * 1.25, zIndex: live ? 3 : 1 }}>
          {dim ? (
            <span className="zy-cap-chip">{tk.w}</span>
          ) : (
            <Tile word={tk.w} index={i} look={look} style={{ transform: `translateY(${f2(-lift * hopPx)}px) rotate(${f2((i % 2 ? 7 : -7) * lift * (1 + look.jit(i) * 0.4))}deg) scale(${f2(1 + lift * 0.22 + landed * 0.07)},${f2(1 + lift * 0.22 - landed * 0.07)})` }} />
          )}
        </span>
      );
    }
    if (layout === "rail" && live) {
      return (
        <span key={n} className="zy-cap-tok" style={{ left: tk.x, top: top - m.fs * 0.1, fontSize: m.fs * 1.5, zIndex: 3 }}>
          <Tile word={tk.w} index={i} look={look} style={{ transform: `translateY(${f2(-lift * hopPx)}px) rotate(${f2((i % 2 ? 8 : -8) * lift * (1 + look.jit(i) * 0.4))}deg) scale(${f2(0.72 + lift * 0.4)})` }} />
        </span>
      );
    }
    return (
      <span key={n} className="zy-cap-tok zy-cap-plain" style={{ left: tk.x - tk.cw / 2, top, fontSize: m.fs, lineHeight: `${lineH}px`, color: said ? (tk.kw ? accent : ink) : ink, opacity: said ? 1 : 0.62, zIndex: 1 }}>
        {tk.w}
      </span>
    );
  });

  // 大字块:跟着念到的字走,蹦在句子上方
  let bigTile = null;
  if (layout === "big") {
    const flat = page.toks;
    let cur = -1;
    flat.forEach((tk, n) => { if (tk.at <= t) cur = n; });
    if (cur >= 0) {
      const tk = flat[cur];
      const tau = t - tk.at;
      const nextAt = flat[cur + 1]?.at ?? cue.e;
      const u = prog(t, tk.at, Math.max(tk.at + 0.08, Math.min(nextAt, tk.at + HOLD)));
      const jump = Math.sin(Math.min(1, u * 1.15) * Math.PI);
      const sq = ring(tau, 24, 13) * 0.16;
      const bigFs = m.fs * 2.1;
      bigTile = (
        <span className="zy-cap-tok" style={{ left: tk.x, top: -ph - padY - bigFs * 1.28, fontSize: bigFs, zIndex: 4 }}>
          <Tile word={tk.w} index={startIdx + cur} look={look} style={{ transform: `translateY(${f2(-jump * hopPx * 0.7)}px) rotate(${f2((cur % 2 ? 6 : -6) * look.tilt)}deg) scale(${f2((1 - sq) * eBack(prog(tau, 0, 0.1)))},${f2((1 + sq) * eBack(prog(tau, 0, 0.1)))})` }} />
        </span>
      );
    }
  }

  return (
    <ZyStage look={look} lands={cues.map((c) => f2(c.s)).join(",")}>
      <div className="zy-cap" data-drag-x="textDX" data-drag-y="textDY"
        style={{ left: place.cx, top: place.bottom, opacity: fade, transform: `translate(${Number(params.textDX) || 0}px,${Number(params.textDY) || 0}px) scale(${f2(1 - out * 0.5)},${f2(1 - out)})` }}>
        {!tileMode && (
          <div className="zy-cap-bar zy-surface" style={{
            left: -page.w / 2 - padX, top: -ph - padY, width: page.w + padX * 2, height: ph + padY * 2, background: barFill,
            borderRadius: m.fs * 0.42, transform: `scaleX(${f2(0.86 + 0.14 * enter)}) rotate(${f2(-0.5 * look.tilt + look.jit(index) * 0.6)}deg)`,
          }} />
        )}
        {nodes}
        {bigTile}
        {en.fs > 0 && <div className={tileMode ? "zy-cap-en zy-cap-en--chip" : "zy-cap-en"} style={{ left: -m.maxW / 2, width: m.maxW, top: -en.h, fontSize: en.fs, color: tileMode ? "#fff" : ink }}>{cue.en}</div>}
      </div>
    </ZyStage>
  );
}

export const zyCapTilesDef: EffectDef<ZyCapTilesParams> = {
  id: "zy-cap-tiles",
  addedAt: "2026-11-01",
  name: "ZyCapTiles",
  description: "字块字幕 · 贴底逐句走,念到哪个字,哪个字变成彩色几何块蹦起来,落回去接着念",
  tags: ["扫过点亮"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "caption",
  selfExit: true,
  captionZone: capZone(shapeOf),
  defaults: { ...LOOK_DEFAULTS, ...CAP_DEFAULTS, layout: "rail", hop: 70, bar: "panel" } as ZyCapTilesParams,
  controls: [
    ...CAP_CONTROLS,
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "一条色条,当前字蹦出来", value: "rail" }, { label: "每个字都是字块", value: "tiles" }, { label: "大字块在句子上方蹦", value: "big" }],
    },
    { key: "hop", label: "蹦多高", type: "range", min: 0, max: 160, step: 2, unit: "%" },
    { key: "bar", label: "色条颜色", type: "select", options: [{ label: "大色面", value: "panel" }, { label: "深色", value: "ink" }, { label: "线条色", value: "line" }] },
    ...LOOK_CONTROLS,
  ],
  Component: ZyCapTiles,
};

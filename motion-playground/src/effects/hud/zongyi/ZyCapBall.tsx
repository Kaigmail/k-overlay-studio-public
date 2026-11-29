import { useMemo } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { CAP_CONTROLS, CAP_DEFAULTS, capAt, capMetrics, capPlace, capZone, enBlock, pageAt, paginate, parseCues, popOn, type CapParams, type CapShape, cueSecs } from "./captionKit";
import { eBack, eInOut, Eyes, f2, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, prog, ring, SHAPES, useLook, useZyClock, cardLen, ZyStage, type ZyLookParams } from "./kit";

export interface ZyCapBallParams extends ZyLookParams, CapParams {
  /** 整条色条 / 每行一条胶囊,错开 / 每个字一颗圆片 */
  layout: "bar" | "pills" | "discs";
  ball: "ball" | "eye" | "shape";
  /** 球的大小(字号的百分比) */
  ballSize: number;
  /** 跳多高(字号的百分比) */
  hop: number;
  trail: boolean;
}

const shapeOf = (p: Record<string, unknown>): CapShape => {
  const discs = p.layout === "discs";
  const r = (Number(p.ballSize) || 40) / 100, hop = (Number(p.hop) || 62) / 100;
  return { chW: discs ? 1.3 : 1.04, lineK: discs ? 1.5 : 1.34, padK: discs ? 0 : 0.55, above: 0.28 + r * 2 + hop, below: discs ? 0 : 0.28 };
};

/** 跳球字幕:一颗小球踩着字跳,跳到哪个字,哪个字变色。卡拉 OK 的老办法,这里是有重量的:落地压扁,字被踩下去一点 */
function ZyCapBall({ params, playToken }: EffectProps<ZyCapBallParams>) {
  const stage = useStageSize();
  const ratio = useStageRatio();
  const look = useLook(params);
  const D0 = cardLen(params);
  const cues = useMemo(() => parseCues(params.lines, params.charTimes, D0), [params.lines, params.charTimes, D0]);
  const { t, D } = useZyClock(params, playToken, cueSecs(cues));
  const layout = params.layout ?? "bar";
  const now = capAt(cues, t, D);
  if (!now) return <ZyStage look={look}><span /></ZyStage>;
  const { cue, out, i: cueI } = now;
  const { place, fade } = capPlace(params as unknown as Record<string, unknown>, ratio, shapeOf(params as unknown as Record<string, unknown>));
  const m0 = capMetrics(stage, params.titleSize, params.y, cue.gold);
  const m = { ...m0, maxW: Math.min(m0.maxW, place.w) };
  const discs = layout === "discs";
  const pages = paginate(cue, m.fs, m.maxW, discs ? 1.3 : 1.04);
  const { page, index } = pageAt(pages, t);
  const en = enBlock(cue.en, m.fs, m.maxW);
  // 行距留出球跳的空当,第二行上方不挡第一行
  const lineH = m.fs * (discs ? 1.5 : 1.34);
  const ph = page.lines * lineH + en.h;
  const padX = m.fs * 0.55, padY = m.fs * 0.28;
  const plate = cue.gold ? look.line : look.panel;
  const ink = cue.gold ? popOn(look, plate) : look.panelInk;
  const hot = popOn(look, plate, ink);
  const lineTop = (li: number) => -ph + li * lineH;

  // 球:按念到的字插值。站在字头顶上
  const toks = page.toks;
  let cur = -1;
  toks.forEach((k, n) => { if (k.at <= t) cur = n; });
  const rBall = m.fs * ((Number(params.ballSize) || 40) / 100);
  const hop = m.fs * ((Number(params.hop) || 62) / 100) * (1 + look.jit(cueI) * 0.15);
  const seat = (n: number) => ({ x: toks[n].x, y: lineTop(toks[n].li) + (discs ? -m.fs * 0.02 : m.fs * 0.06) - rBall });
  let ball = { x: 0, y: 0 }, squash = 0;
  if (toks.length) {
    if (cur < 0) {
      // 句子还没开口:从上面落到第一个字
      const u = prog(t, Math.max(cue.s, page.start) - 0.2, Math.max(cue.s, page.start));
      const s = seat(0);
      ball = { x: s.x - m.fs * 0.8 * (1 - u), y: s.y - hop * 1.4 * (1 - u * u) };
    } else {
      const s0 = seat(cur);
      const next = cur + 1 < toks.length ? toks[cur + 1] : null;
      const tau = t - toks[cur].at;
      squash = ring(tau, 30, 15) * 0.24;
      if (next) {
        const s1 = seat(cur + 1);
        const u = prog(t, toks[cur].at, next.at);
        // 换行时跳得高一点
        const h = hop * (next.li !== toks[cur].li ? 1.5 : 1) * (1 + look.jit(cur, 2) * 0.2);
        ball = { x: lerp(s0.x, s1.x, eInOut(u) * 0.35 + u * 0.65), y: lerp(s0.y, s1.y, u) - 4 * u * (1 - u) * h };
      } else {
        // 最后一个字:原地小跳两下歇着
        const rest = Math.abs(Math.sin(tau * 9)) * Math.exp(-tau * 4) * hop * 0.5;
        ball = { x: s0.x, y: s0.y - rest };
      }
    }
  }
  const ballFill = popOn(look, plate, hot);
  const enter = eBack(prog(t, Math.max(cue.s, page.start), Math.max(cue.s, page.start) + 0.2));
  const rows = Array.from({ length: page.lines }, (_, li) => {
    const row = toks.filter((k) => k.li === li);
    if (!row.length) return { l: 0, w: 0 };
    const l = row[0].x - row[0].cw / 2, r = row[row.length - 1].x + row[row.length - 1].cw / 2;
    return { l, w: r - l };
  });

  return (
    <ZyStage look={look} lands={cues.map((c) => f2(c.s)).join(",")}>
      <div className="zy-cap" data-drag-x="textDX" data-drag-y="textDY"
        style={{ left: place.cx, top: place.bottom, opacity: fade, transform: `translate(${Number(params.textDX) || 0}px,${Number(params.textDY) || 0}px) translateY(${f2(out * 30)}px) scale(${f2(1 - out * 0.6)})` }}>
        {layout === "bar" && (
          <div className="zy-cap-bar zy-surface" style={{ left: -page.w / 2 - padX, top: -ph - padY, width: page.w + padX * 2, height: ph + padY * 2, background: plate, borderRadius: m.fs * 0.3, transform: `scaleX(${f2(0.9 + 0.1 * enter)})` }} />
        )}
        {layout === "pills" && rows.map((r, li) => (
          <div key={li} className="zy-cap-bar zy-surface" style={{
            left: r.l - padX, top: lineTop(li) + m.fs * 0.02, width: r.w + padX * 2, height: lineH - m.fs * 0.06, background: li % 2 ? look.tileNot(plate, 0)[0] : plate, borderRadius: lineH / 2,
            transform: `rotate(${f2((li % 2 ? 0.9 : -0.9) * look.tilt + look.jit(li + index, 5) * 0.8)}deg) scaleX(${f2(0.9 + 0.1 * enter)})`,
          }} />
        ))}
        {toks.map((tk, n) => {
          const on = t >= tk.at;
          const dent = n === cur ? Math.max(0, ring(t - tk.at, 30, 12)) * m.fs * 0.1 : 0;
          const rowInk = layout === "pills" && tk.li % 2 ? look.tileNot(plate, 0)[1] : ink;
          if (discs) {
            const wide = tk.cw > m.fs * 1.7;
            const [bg, fg] = on ? look.tile(cueI + n) : ["#111014", "#ffffff"];
            return (
              <span key={n} className="zy-cap-tok" style={{ left: tk.x, top: lineTop(tk.li) + dent + m.fs * 0.06, fontSize: m.fs, color: fg, zIndex: 1 }}>
                <span className="zy-cap-disc" style={{ width: wide ? tk.cw - m.fs * 0.08 : m.fs * 1.24, height: m.fs * 1.24 }}>
                  {wide
                    ? <i className="zy-surface" style={{ position: "absolute", inset: 0, borderRadius: m.fs * 0.5, background: bg }} />
                    : <svg viewBox="0 0 100 100" aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}><MatShape d={SHAPES.circle} fill={bg} look={look} /></svg>}
                  <span className="zy-glyph" style={{ fontSize: "0.86em" }}>{tk.w}</span>
                </span>
              </span>
            );
          }
          return (
            <span key={n} className="zy-cap-tok zy-cap-plain" style={{ left: tk.x - tk.cw / 2, top: lineTop(tk.li) + dent, fontSize: m.fs, lineHeight: `${lineH}px`, color: on ? (layout === "pills" && tk.li % 2 ? popOn(look, look.tileNot(plate, 0)[0], rowInk) : hot) : rowInk, opacity: on ? 1 : 0.72 }}>
              {tk.w}
            </span>
          );
        })}
        {en.fs > 0 && <div className="zy-cap-en" style={{ left: -m.maxW / 2, width: m.maxW, top: -en.h, fontSize: en.fs, color: discs ? "#fff" : ink }}>{cue.en}</div>}
        {params.trail !== false && cur > 0 && Array.from({ length: Math.min(3, cur) }, (_, k) => {
          const s = seat(cur - k - 1);
          return <i key={k} className="zy-cap-dot" style={{ left: s.x, top: s.y + rBall * 0.6, width: rBall * (0.5 - k * 0.11), height: rBall * (0.5 - k * 0.11), background: ballFill, opacity: 0.9 - k * 0.24 }} />;
        })}
        {toks.length > 0 && (
          <div className="zy-cap-ball" style={{
            left: ball.x - rBall, top: ball.y - rBall, width: rBall * 2, height: rBall * 2, fontSize: rBall * 0.92,
            transform: `scale(${f2(1 + squash)},${f2(1 - squash)})`, transformOrigin: "50% 100%",
          }}>
            {params.ball === "eye" ? (
              <Eyes lid={0.12} gx={0.14} gy={0.08} style={{ gap: "0.04em" }} />
            ) : (
              <svg viewBox="0 0 100 100" width="100%" height="100%" style={{ overflow: "visible" }} aria-hidden>
                <MatShape d={params.ball === "shape" ? look.shape(cur + 1 + cueI) : SHAPES.circle} fill={ballFill} look={look} />
              </svg>
            )}
          </div>
        )}
      </div>
    </ZyStage>
  );
}

export const zyCapBallDef: EffectDef<ZyCapBallParams> = {
  id: "zy-cap-ball",
  addedAt: "2026-11-01",
  name: "ZyCapBall",
  description: "跳球字幕 · 贴底逐句走,一颗小球踩着字跳,跳到哪个字,哪个字变色,落地压扁一下",
  tags: ["扫过点亮"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "caption",
  selfExit: true,
  captionZone: capZone(shapeOf),
  defaults: { ...LOOK_DEFAULTS, ...CAP_DEFAULTS, layout: "bar", ball: "ball", ballSize: 40, hop: 62, trail: true } as ZyCapBallParams,
  controls: [
    ...CAP_CONTROLS,
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "整条色条", value: "bar" }, { label: "每行一条胶囊,错开", value: "pills" }, { label: "每个字一颗圆片", value: "discs" }],
    },
    { key: "ball", label: "球长什么样", type: "select", options: [{ label: "圆球", value: "ball" }, { label: "一双眼", value: "eye" }, { label: "跟着换形状", value: "shape" }] },
    { key: "ballSize", label: "球的大小", type: "range", min: 16, max: 90, step: 1, unit: "%" },
    { key: "hop", label: "跳多高", type: "range", min: 0, max: 140, step: 2, unit: "%" },
    { key: "trail", label: "身后留几个小点", type: "toggle" },
    ...LOOK_CONTROLS,
  ],
  Component: ZyCapBall,
};

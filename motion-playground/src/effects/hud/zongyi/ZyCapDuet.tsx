import { useMemo } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { CAP_CONTROLS, CAP_DEFAULTS, capAt, capMetrics, capPlace, capZone, enBlock, pageAt, paginate, parseCues, popOn, type CapParams, type CapShape, cueSecs } from "./captionKit";
import { blinkAt, eBack, eIn, Eyes, f2, LOOK_CONTROLS, LOOK_DEFAULTS, prog, ring, sizeOf, useLook, useZyClock, cardLen, ZyStage, INK, type ZyLookParams } from "./kit";

export interface ZyCapDuetParams extends ZyLookParams, CapParams {
  /** 后期小字:一行一条「秒|字」或「起|止|字」。空 = 只有原话 */
  asides: string;
  /** 贴纸贴在气泡上 / 挂在气泡下面晃 / 从画面边上探出来 */
  layout: "stick" | "hang" | "edge";
  bubble: "white" | "panel" | "line";
  itemSize: number;
  showEyes: boolean;
}

const shapeOf = (p: Record<string, unknown>): CapShape => ({ chW: 1.04, lineK: 1.26, padK: 0.62, above: 0.3 + (p.showEyes !== false ? 0.5 : 0.46), below: 0.3 });

/** 解析后期小字,没写止就按字数给一段时间 */
function parseAsides(src: string | undefined) {
  return (src ?? "").split("\n").map((r) => r.trim()).filter(Boolean).flatMap((row) => {
    const p = row.split("|");
    const a = Number(p[0]);
    if (p.length >= 3 && Number.isFinite(a) && Number.isFinite(Number(p[1]))) return [{ s: a, e: Math.max(Number(p[1]), a + 0.3), text: p.slice(2).join("|").trim() }];
    if (p.length >= 2 && Number.isFinite(a)) { const text = p.slice(1).join("|").trim(); return [{ s: a, e: a + 1.5 + Array.from(text).length * 0.07, text }]; }
    return [];
  }).filter((x) => x.text).sort((x, y) => x.s - y.s);
}

/** 节目组对白:下面是原话的对白气泡,一双眼跟着念到的字看,偶尔冒一条后期小字插嘴 */
function ZyCapDuet({ params, playToken }: EffectProps<ZyCapDuetParams>) {
  const stage = useStageSize();
  const ratio = useStageRatio();
  const look = useLook(params);
  const D0 = cardLen(params);
  const cues = useMemo(() => parseCues(params.lines, params.charTimes, D0), [params.lines, params.charTimes, D0]);
  const { t, D } = useZyClock(params, playToken, cueSecs(cues));
  const asides = useMemo(() => parseAsides(params.asides), [params.asides]);
  const layout = params.layout ?? "stick";
  const now = capAt(cues, t, D);

  const bubbleFill = params.bubble === "panel" ? look.panel : params.bubble === "line" ? look.line : "#ffffff";
  const bubbleInk = params.bubble === "panel" ? look.panelInk : INK;

  // 字幕和后期小字各走各的时间:没有字幕的空档也可以插嘴
  const anchor = now ?? { cue: cues[0], out: 1, i: 0 };
  const m0 = capMetrics(stage, params.titleSize, params.y, !!now?.cue.gold);
  const showAside = asides.filter((a) => t >= a.s && t < a.e + 0.2);
  const hanging = layout === "hang" && asides.length > 0;
  // 挂在下面的版式:给小字留出地方,整句往上抬,没有小字时也不跳
  const asFs = sizeOf(m0.vertical ? 46 : 46, params.itemSize);
  const lift = hanging ? asFs * 1.9 : 0;
  const { place, fade } = capPlace(params as unknown as Record<string, unknown>, ratio, shapeOf(params as unknown as Record<string, unknown>), lift);
  const m = { ...m0, maxW: Math.min(m0.maxW, place.w) };

  let body = null;
  let plateW = 0, plateH = 0;
  if (now && anchor.cue) {
    const { cue, out } = now;
    const pages = paginate(cue, m.fs, m.maxW - (params.showEyes !== false ? m.fs * 1.2 : 0), 1.04);
    const { page, index } = pageAt(pages, t);
    const en = enBlock(cue.en, m.fs, m.maxW);
    const lineH = m.fs * m.lh;
    const ph = page.lines * lineH + en.h;
    const padX = m.fs * 0.62, padY = m.fs * 0.3;
    plateW = page.w + padX * 2;
    plateH = ph + padY * 2;
    const pgStart = Math.max(cue.s, page.start);
    const enter = eBack(prog(t, pgStart, pgStart + 0.18));
    const said = page.toks.filter((k) => k.at <= t).length;
    const progress = page.toks.length ? said / page.toks.length : 0;
    const accent = popOn(look, bubbleFill, bubbleInk);
    const tailX = -page.w * 0.2 + look.jit(index) * 40;
    const tail = m.fs * 0.5;
    body = (
      <div className="zy-cap" data-drag-x="textDX" data-drag-y="textDY"
        style={{ left: place.cx, top: place.bottom, transform: `translate(${Number(params.textDX) || 0}px,${Number(params.textDY) || 0}px) translateY(${f2(eIn(out) * 40)}px) scale(${f2(1 - out * 0.3)})`, opacity: out > 0.6 ? 0 : fade }}>
        <div style={{ position: "absolute", left: 0, top: 0, transform: `scale(${f2(0.9 + 0.1 * enter)}) rotate(${f2(-0.6 * look.tilt + look.jit(index, 1) * 0.8)}deg)`, transformOrigin: "50% 0" }}>
          <svg style={{ position: "absolute", left: tailX - tail, top: -ph - padY - tail * 0.92, width: tail * 2, height: tail, overflow: "visible" }} viewBox="0 0 100 50" aria-hidden>
            <path d={`M6 52Q${f2(40 + look.jit(2) * 14)} 34 ${f2(62 + look.jit(3) * 14)} 0Q70 30 94 52Z`} fill={bubbleFill} />
          </svg>
          <div className="zy-cap-bar zy-surface" style={{ left: -plateW / 2, top: -ph - padY, width: plateW, height: plateH, background: bubbleFill, borderRadius: m.fs * 0.62 }} />
          {page.toks.map((tk, n) => {
            const on = t >= tk.at;
            return (
              <span key={n} className="zy-cap-tok zy-cap-plain" style={{ left: tk.x - tk.cw / 2, top: -ph + tk.li * lineH, fontSize: m.fs, lineHeight: `${lineH}px`, color: on && tk.kw ? accent : bubbleInk, opacity: on ? 1 : 0.42 }}>
                {tk.kw && on && <i className="zy-cap-mark" style={{ background: popOn(look, bubbleFill, accent), opacity: 0.32 }} />}
                {tk.w}
              </span>
            );
          })}
          {en.fs > 0 && <div className="zy-cap-en" style={{ left: -m.maxW / 2, width: m.maxW, top: -en.h, fontSize: en.fs, color: bubbleInk }}>{cue.en}</div>}
          {params.showEyes !== false && (
            <div style={{ position: "absolute", fontSize: m.fs * 0.5, left: -plateW / 2 - m.fs * 0.2, top: -ph - padY - m.fs * 0.5 }}>
              <span className="zy-crew" style={{ fontSize: "1em", padding: "0.26em 0.4em", margin: 0, background: look.tileNot(bubbleFill, 2)[0], transform: `rotate(-6deg)` }}>
                <Eyes lid={Math.max(0.16, blinkAt(t, cue.s + 0.5, 1.9))} gx={-0.15 + progress * 0.3} gy={0.1} />
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 后期小字的落位
  const dragOff = { x: Number(params.textDX) || 0, y: Number(params.textDY) || 0 };
  const cx = place.cx + dragOff.x;
  const baseY = place.bottom + dragOff.y;
  const asideW = Math.min(m.maxW, m.vertical ? stage.w - 200 : 720);
  const asideNodes = showAside.map((a, n) => {
    const k = eBack(prog(t, a.s, a.s + 0.24));
    const gone = eIn(prog(t, a.e, a.e + 0.2));
    const tau = t - a.s;
    const bg = look.tile(asides.indexOf(a) + 2);
    const fill = bg[0].toLowerCase() === bubbleFill.toLowerCase() ? look.tile(asides.indexOf(a) + 3) : bg;
    const stackUp = n * asFs * 1.7;
    const jitR = look.jit(asides.indexOf(a), 4) * 3;
    let pos: { left: number; top: number }, rot: number, origin = "50% 100%", tf = "";
    if (layout === "hang") {
      pos = { left: cx - asideW / 2, top: baseY + m.fs * 0.34 + n * asFs * 1.7 };
      rot = Math.sin(tau * 5) * Math.exp(-tau * 1.5) * 7 - 1 * look.tilt + jitR;
      origin = "50% 0";
      tf = `translateY(${f2((1 - Math.min(1, k)) * -40)}px) scaleY(${f2(k * (1 - gone))})`;
    } else if (layout === "edge") {
      const rightSide = asides.indexOf(a) % 2 === 0;
      const edgeTop = m.vertical ? baseY - (plateH || m.fs * 2) - asFs * 3 - stackUp : place.bottom - (plateH || m.fs * 2) - asFs * 2 - stackUp;
      pos = { left: rightSide ? stage.w - asideW - 40 : 40, top: edgeTop };
      rot = (rightSide ? -3 : 3) * look.tilt + jitR;
      tf = `translateX(${f2((1 - Math.min(1, k) + gone) * (rightSide ? asideW : -asideW))}px)`;
      return (
        <div key={a.s + a.text} className="zy-cap-aside" style={{ ...pos, opacity: fade, width: asideW, justifyContent: rightSide ? "flex-end" : "flex-start", transform: `${tf} rotate(${f2(rot)}deg)`, transformOrigin: origin }}>
          <span className="zy-cap-asin zy-surface" style={{ fontSize: asFs, background: fill[0], color: fill[1] }}>
            <Eyes lid={0.3} gx={rightSide ? -0.14 : 0.14} gy={0.1} style={{ fontSize: "0.6em" }} />{a.text}
          </span>
        </div>
      );
    } else {
      pos = { left: cx - asideW / 2 + (plateW ? Math.min(plateW / 2 - asideW * 0.3, asideW * 0.3) : 0), top: baseY - (plateH || m.fs * 2) - asFs * 1.6 - stackUp };
      rot = -4 * look.tilt + ring(tau, 20, 7) * 6 + jitR;
      tf = `scale(${f2(k * (1 - gone))})`;
    }
    return (
      <div key={a.s + a.text} className="zy-cap-aside" style={{ ...pos, opacity: fade, width: asideW, justifyContent: "center", transform: `${tf} rotate(${f2(rot)}deg)`, transformOrigin: origin }}>
        <span className="zy-cap-asin zy-surface" style={{ fontSize: asFs, background: fill[0], color: fill[1] }}>{a.text}</span>
      </div>
    );
  });

  return (
    <ZyStage look={look} lands={[...cues.map((c) => c.s), ...asides.map((a) => a.s)].map(f2).join(",")}>
      {body}
      {asideNodes}
    </ZyStage>
  );
}

export const zyCapDuetDef: EffectDef<ZyCapDuetParams> = {
  id: "zy-cap-duet",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyCapDuet",
  description: "节目组对白 · 下面是原话的对白气泡,一双眼跟着念到的字看,偶尔冒一条后期小字插嘴",
  tags: ["扫过点亮"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "caption",
  selfExit: true,
  captionZone: capZone(shapeOf),
  defaults: { ...LOOK_DEFAULTS, ...CAP_DEFAULTS, asides: "", layout: "stick", bubble: "white", itemSize: 100, showEyes: true } as ZyCapDuetParams,
  demo: { asides: "1.7|(后期:这句记一下)\n3.6|(后期:真的吗)" },
  controls: [
    ...CAP_CONTROLS,
    { key: "asides", label: "后期小字(一行一条 秒|字,或 起|止|字;空 = 不要)", type: "textarea", rows: 3 },
    { key: "itemSize", label: "后期小字 · 字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "小字贴在气泡上", value: "stick" }, { label: "小字挂在气泡下面晃", value: "hang" }, { label: "小字从画面边上探出来", value: "edge" }],
    },
    { key: "bubble", label: "气泡颜色", type: "select", options: [{ label: "白", value: "white" }, { label: "大色面", value: "panel" }, { label: "线条色", value: "line" }] },
    { key: "showEyes", label: "气泡上的一双眼", type: "toggle" },
    ...LOOK_CONTROLS,
  ],
  Component: ZyCapDuet,
};

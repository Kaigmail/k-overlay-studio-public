// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProField, ProPlate, SANS, SIDE_CONTROL, bandWash, cl, eIn, eInOut, eOut, f2, prog, proControls, proDefaults, proFit, proItems, proPalette, proTextW, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProFlankParams extends ProCommon {
  side: ProSide;
  /** 约定内容:每行一个词(两个一组)、小字 */
  items: string;
  note: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["pillar", "shoulder", "diagonal"] as const;

/**
 * 大字夹人:两个大词从遮罩里揭出,一左一右,人站在中间。
 * 版式:两根竖排立柱,一个自上而下、一个自下而上揭出,落定后反向缓慢错动 /
 * 肩膀高度两个词,从各自的细线后面升起 / 一个在左上、一个在右下,从画面两边横着揭。
 * 超过两个词就两个一组轮换;只有一个词就站在选的那一边。
 */
function ProFlank({ params, playToken }: EffectProps<ProFlankParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-flank", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.7));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const font = titleFont(look);
  const words = proItems(params.items, 6).map((r) => r[0]);
  const note = (params.note ?? "").trim();
  const pages = Math.max(1, Math.ceil(words.length / 2));
  const total = typeof params.__end === "number" ? params.__end - (params.__start ?? 0) : Infinity;
  const per = Number.isFinite(total) ? Math.max(2.4, total / pages) : 3.4;
  const page = Math.min(pages - 1, Math.floor(t / per));
  const local = t - page * per;
  const isLast = page === pages - 1;
  // 这组的退场:最后一组走卡的退场,中间的组提前收
  const leave = isLast ? out : eIn(prog(local, per - 0.45, 0.45));
  const pair = words.slice(page * 2, page * 2 + 2);
  const single = pair.length < 2;
  const front = carrier === "plate" ? 60 : 0;
  const a = eInOut(prog(t, 0.05, 0.8)) * (1 - out);
  const w0 = `rgba(${c.wash},0)`;
  const wf = (n: number) => `rgba(${c.wash},${f2(n * a)})`;
  const plateOn = carrier === "plate";

  /** 揭开进度:at 开始,落定后停住,退场沿同方向走完 */
  const reveal = (at: number) => eOut(prog(local, at, 1.05));
  const plate = (at: number) => plateOn && (
    <ProPlate t={Math.max(0, local - at + 0.1)} out={leave} color={c.solid} line={c.acc} material={material} shape={shape} />
  );
  const noteNode = note && (
    <div style={{ position: "absolute", left: 90, right: 90, textAlign: "center", top: vertical ? 838 : 1012, font: `400 ${proFit(note, Math.round((vertical ? 30 : 24) * itemK), vertical ? 900 : 700, 0.6)}px ${SANS}`, color: c.ink, whiteSpace: "nowrap", opacity: f2(cl((local - 1.3) / 0.4) * (1 - leave)), textShadow: `0 1px 10px rgba(${c.wash},.7)` }}>{note}</div>
  );
  const world = (wash: string, inner: ReactNode) => (
    <ProField vars={offsetVars(params)} land="1.5" fill={c.wash} wash={wash} perspective={1500}>
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink }}>
        {inner}
        {noteNode}
      </div>
    </ProField>
  );

  if (layout === "shoulder") {
    const halfRoom = vertical ? 900 : single ? 1000 : 800;
    const px = Math.floor(Math.min((vertical ? 170 : 178) * titleK, ...pair.map((w) => halfRoom / Math.max(1, proTextW(w, 1)))));
    const y = (i: number) => (vertical ? 230 + i * (px + 120) : 1000 - 26 - px);
    const atSide = (i: number) => (single ? side : i === 0 ? "left" : "right");
    return world(
      plateOn ? "none" : bandWash(c.wash, a, vertical),
      pair.map((w, i) => {
        const at = 0.15 + i * 0.22 + v.delay(i);
        const r = reveal(at);
        const right = atSide(i) === "right";
        const edge: CSSProperties = right ? { right: vertical ? 90 : 70 } : { left: vertical ? 90 : 70 };
        const line = eOut(prog(local, at - 0.1, 0.8));
        return (
          <div key={`${page}-${i}`} style={{ position: "absolute", top: y(i), ...edge, height: px * 1.12 + 10, transformStyle: "preserve-3d", transform: `translateZ(${f2(sway(t, v, i) * 8)}px)` }}>
            {plate(at)}
            <div style={{ position: "relative", overflow: "hidden", height: px * 1.12, transform: `translateZ(${front}px)` }}>
              <div style={{ font: `600 ${px}px/1.12 ${font}`, color: i === pair.length - 1 ? c.pop : c.ink, whiteSpace: "nowrap", transform: `translateY(${f2((1 - r) * 104 + leave * 104)}%)` }}>{w}</div>
            </div>
            <div style={{ height: Math.max(2, v.rule), background: c.pop, marginTop: 6, transformOrigin: right ? "100% 50%" : "0% 50%", transform: `translateZ(${front}px) scaleX(${f2(line * (1 - leave))})` }} />
          </div>
        );
      }),
    );
  }

  if (layout === "diagonal") {
    const rooms = vertical ? [900, 900] : [570, 900];
    const fit = (w: string, i: number) => Math.floor(Math.min((vertical ? 180 : 188) * titleK, rooms[i] / Math.max(1, proTextW(w, 1))));
    return world(
      plateOn ? "none" : vertical ? bandWash(c.wash, a, true) : `linear-gradient(128deg,${wf(0.86)} 0%,${wf(0.6)} 18%,${w0} 34%),linear-gradient(0deg,${wf(0.86)} 0%,${wf(0.6)} 16%,${w0} 30%)`,
      pair.map((w, i) => {
        const at = 0.15 + i * 0.3 + v.delay(i);
        const r = reveal(at);
        const px = fit(w, i);
        const first = single ? side === "left" : i === 0;
        const pos: CSSProperties = first
          ? { left: vertical ? 90 : 70, top: vertical ? 190 : 84 }
          : { right: vertical ? 90 : 70, top: vertical ? (note ? 825 : 880) - px * 1.15 : 1002 - px * 1.15 };
        const dir = first ? -1 : 1;
        return (
          <div key={`${page}-${i}`} style={{ position: "absolute", ...pos, transformStyle: "preserve-3d", transform: `translate3d(${f2(dir * sway(t, v, i) * -10)}px,0,0)` }}>
            {plate(at)}
            <div style={{ position: "relative", overflow: "hidden", transform: `translateZ(${front}px)` }}>
              <div style={{ font: `600 ${px}px/1.15 ${font}`, whiteSpace: "nowrap", transform: `translateX(${f2(dir * ((1 - r) * 104 + leave * 104))}%)` }}>{w}</div>
            </div>
          </div>
        );
      }),
    );
  }

  // 立柱:竖排,人夹在中间。竖版立在人头上方的两边
  const tall = vertical ? 640 : 880;
  const longest = Math.max(1, ...pair.map((w) => Array.from(w).length));
  const px = Math.floor(Math.min((vertical ? 230 : 280) * titleK, tall / (longest * 1.05)));
  const margin = vertical ? 80 : 84;
  const cy = vertical ? 490 : stage.h / 2;
  return world(
    plateOn ? "none" : vertical ? bandWash(c.wash, a, true) : `linear-gradient(90deg,${single && side === "right" ? w0 : wf(0.84)} 0%,${w0} 29%),linear-gradient(270deg,${single && side === "left" ? w0 : wf(0.84)} 0%,${w0} 29%)`,
    pair.map((w, i) => {
      const at = 0.15 + i * 0.26 + v.delay(i);
      const r = reveal(at);
      const onLeft = single ? side === "left" : i === 0;
      const dir = onLeft ? -1 : 1;
      const h = Array.from(w).length * px * 1.05;
      // 两根柱落定后反向缓慢错动,像两块板分在人两边
      const drift = dir * sway(t, v, 0) * 14;
      const tilt = vertical ? 0 : dir * -9;
      return (
        <div key={`${page}-${i}`} style={{ position: "absolute", top: cy - h / 2, [onLeft ? "left" : "right"]: margin, transformStyle: "preserve-3d", transformOrigin: onLeft ? "0% 50%" : "100% 50%", transform: `rotateY(${f2(tilt)}deg) translate3d(0,${f2(drift)}px,0)` }}>
          {plate(at)}
          <div style={{ position: "relative", overflow: "hidden", height: h, width: px * 1.04, transform: `translateZ(${front}px)` }}>
            <div style={{ font: `600 ${px}px/1.04 ${font}`, color: i === pair.length - 1 ? c.pop : c.ink, writingMode: "vertical-rl", whiteSpace: "nowrap", letterSpacing: "0.01em", transform: `translateY(${f2(dir * ((1 - r) * 104 + leave * 104))}%)` }}>{w}</div>
          </div>
        </div>
      );
    }),
  );
}

const sway = (t: number, v: { phase: number; swayDir: number; swayK: number }, i: number) =>
  Math.sin((t / 12 + v.phase + i * 0.25) * Math.PI * 2) * v.swayDir * v.swayK;

export const proFlankDef: EffectDef<ProFlankParams> = {
  id: "pro-flank",
  fn: "keyword",
  addedAt: "2026-11-01",
  name: "ProFlank",
  description: "大字夹人 · 两个大词从遮罩里揭出,分居人物两侧;可做竖排立柱、肩膀高度两个词、一左上一右下",
  tags: ["推近定格", "塌缩收拢"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  defaults: {
    side: "right",
    items: "事实|证据",
    note: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "竖排立柱,分站两边", value: "pillar" }, { label: "肩膀高度,两个词", value: "shoulder" }, { label: "一左上一右下", value: "diagonal" }]),
    SIDE_CONTROL,
    { key: "items", label: "关键词(用 | 隔开,两个一组,最多 6 个)", type: "textarea", rows: 2 },
    { key: "note", label: "小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProFlank,
};

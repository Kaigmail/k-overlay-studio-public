// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProField, ProPlate, SANS, SIDE_CONTROL, bandWash, cl, eInOut, eOut, f2, prog, proControls, proDefaults, proFit, proItems, proPalette, proTextW, sideWash, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProKeywordParams extends ProCommon {
  side: ProSide;
  /** 约定内容:每行一个词、小字 */
  items: string;
  note: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["center", "stack", "column"] as const;
const CLOSE = 1.5;

const cellW = (ch: string) => proTextW(ch, 1) + (/[A-Z]/.test(ch) ? 0.14 : 0);

/**
 * 字距收拢:一个词的字先散开在很宽的距离上,一路收紧,到位时不减速,一下停住,字也在这一刻才变实。
 * 版式:胸前一行,一次一个词 / 一侧叠放,旧词退后变淡 / 字沿纵向收拢成一根竖列。
 */
function ProKeyword({ params, playToken }: EffectProps<ProKeywordParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-keyword", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.7));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const font = titleFont(look);
  const words = proItems(params.items, 6).map((r) => r[0]);
  const note = (params.note ?? "").trim();
  const total = typeof params.__end === "number" ? params.__end - (params.__start ?? 0) : Infinity;
  const per = Number.isFinite(total) ? Math.max(1.9, (total - 0.7) / Math.max(1, words.length)) : 2.6;
  const idx = Math.min(words.length - 1, Math.max(0, Math.floor(t / per)));
  const start = (i: number) => i * per + 0.12 + v.delay(1);
  const front = carrier === "plate" ? 60 : 0;
  // 退场和换词:字距重新散开
  const release = (i: number) => (layout === "stack" || i === words.length - 1 ? 0 : eInOut(prog(t, (i + 1) * per - 0.34, 0.34)));

  /** 一个词。axis x 横排,y 竖排;align 决定收拢后贴哪边。收紧曲线末端不减速,停住才有力 */
  const word = (s: string, i: number, px: number, span: number, axis: "x" | "y", align: "start" | "center" | "end", plain = 1) => {
    const chars = Array.from(s);
    const at = start(i);
    const p = prog(t, at, CLOSE);
    const close = cl(0.3 * p + 0.7 * eInOut(p));
    const gone = Math.max(out, release(i));
    const tight = axis === "x" ? 0.05 * px : 0.1 * px;
    const adv = chars.map((ch) => (axis === "x" ? cellW(ch) : 1) * px);
    const base = adv.reduce((a, b) => a + b, 0);
    const wide = Math.max(tight, (span - base) / Math.max(1, chars.length - 1));
    const gap = wide + (tight - wide) * close + gone * px * 1.1;
    const size = base + gap * (chars.length - 1);
    const from = align === "start" ? 0 : align === "end" ? -size : -size / 2;
    const thud = 1 + 0.03 * Math.sin(prog(t, at + CLOSE - 0.02, 0.32) * Math.PI);
    const z = (1 - close) * -420 + gone * -300;
    const op = cl((t - at) / 0.35) * (0.74 + 0.26 * eInOut(prog(t, at + CLOSE - 0.25, 0.25))) * (1 - gone) * plain;
    let walk = from;
    return chars.map((ch, n) => {
      const pos = walk;
      walk += adv[n] + gap;
      const style: CSSProperties = {
        position: "absolute", left: 0, top: 0, font: `600 ${px}px/1 ${font}`, whiteSpace: "nowrap", opacity: f2(op), color: i === words.length - 1 ? c.pop : c.ink,
        transform: `translate3d(${f2(axis === "x" ? pos : 0)}px,${f2(axis === "y" ? pos : 0)}px,${f2(z + front)}px) scale(${f2(thud)})`,
      };
      return <span key={n} style={style}>{ch}</span>;
    });
  };
  const landed = start(idx) + CLOSE;
  const noteOp = cl((t - landed) / 0.4) * (1 - out);
  const noteNode = (style: CSSProperties, room: number) => note && (
    <div style={{ position: "absolute", font: `400 ${proFit(note, Math.round((vertical ? 32 : 30) * itemK), room, 0.6)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(noteOp), transform: `translateZ(${front}px)`, ...style }}>{note}</div>
  );
  const a = eInOut(prog(t, 0.05, 0.8)) * (1 - out);
  const sway = Math.sin((t / 16 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const world = (wash: string, inner: React.ReactNode) => (
    <ProField vars={offsetVars(params)} land={f2(start(0) + CLOSE)} fill={c.wash} wash={wash} perspective={1500}>
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, transform: `rotateY(${f2(sway * 0.8)}deg)` }}>
        {inner}
      </div>
    </ProField>
  );
  const plate = (box: CSSProperties) => carrier === "plate" && (
    <div style={{ position: "absolute", transformStyle: "preserve-3d", ...box }}>
      <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />
    </div>
  );

  if (layout === "column") {
    const longest = Math.max(1, ...words.map((w) => Array.from(w).length));
    const room = vertical ? 690 : 800;
    const px = Math.min((vertical ? 170 : 180) * titleK, Math.floor(room / (longest * 1.1)));
    const cx = vertical ? stage.w / 2 : side === "right" ? stage.w - 310 : 310;
    const cy = vertical ? 515 : stage.h / 2;
    const cur = words[idx] ?? "";
    return world(
      vertical ? bandWash(c.wash, carrier === "plate" ? 0 : a, true) : sideWash(carrier, c.wash, a, side, false),
      <>
        {plate({ left: cx - px / 2 - 30, top: cy - (Array.from(cur).length * px * 1.1) / 2, width: px + 60, height: Array.from(cur).length * px * 1.1 + (note ? 50 : 0) })}
        <div style={{ position: "absolute", left: cx - px / 2, top: cy, width: px, transformStyle: "preserve-3d" }}>{cur && word(cur, idx, px, vertical ? 1100 : 1320, "y", "center")}</div>
        {noteNode({ left: cx - 280, width: 560, textAlign: "center", top: cy + (Array.from(cur).length * px * 1.1) / 2 + 22 }, 560)}
      </>,
    );
  }

  if (layout === "stack") {
    const room = vertical ? 900 : 590;
    const maxH = vertical ? 620 : 680;
    const widest = Math.max(1, ...words.map((w) => proTextW(w, 1) + (Array.from(w).length - 1) * 0.05));
    const px = Math.floor(Math.min((vertical ? 150 : 132) * titleK, room / widest, (maxH / Math.max(1, words.length)) / 1.3));
    const rowH = px * 1.3;
    const left = vertical ? 90 : side === "right" ? stage.w - room - 60 : 60;
    const top = vertical ? 190 : stage.h / 2 - (words.length * rowH + (note ? 40 : 0)) / 2;
    return world(
      sideWash(carrier, c.wash, a, side, vertical),
      <>
        {plate({ left, top, width: room, height: words.length * rowH + (note ? 50 : 0) })}
        {words.map((w, i) => {
          if (t < start(i)) return null;
          const old = eInOut(prog(t, start(i + 1), 0.5)) * (i < words.length - 1 ? 1 : 0);
          return <div key={i} style={{ position: "absolute", left, top: top + i * rowH, transformStyle: "preserve-3d", transform: `translateZ(${f2(old * -70)}px)` }}>{word(w, i, px, vertical ? 1500 : 860, "x", "start", 1 - old * 0.55)}</div>;
        })}
        {noteNode({ left, width: room, top: top + words.length * rowH + 12 }, room)}
      </>,
    );
  }

  // 胸前一行:横版在下巴以下,竖版在人的上方
  const cur = words[idx] ?? "";
  const room = vertical ? 900 : 1640;
  const wide = proTextW(cur, 1) + (Array.from(cur).length - 1) * 0.05;
  const px = Math.floor(Math.min((vertical ? 190 : 186) * titleK, room / Math.max(1, wide)));
  const cy = vertical ? 500 : Math.min(858, stage.h - px / 2 - (note ? 90 : 56));
  return world(
    carrier === "plate" ? "none" : bandWash(c.wash, a, vertical),
    <>
      {plate({ left: (stage.w - wide * px) / 2, top: cy - px / 2, width: wide * px, height: px + (note ? 50 : 0) })}
      <div style={{ position: "absolute", left: stage.w / 2, top: cy - px / 2, transformStyle: "preserve-3d" }}>{cur && word(cur, idx, px, stage.w * 1.08, "x", "center")}</div>
      {noteNode({ left: 90, right: 90, textAlign: "center", top: cy + px / 2 + 18 }, stage.w - 180)}
    </>,
  );
}

export const proKeywordDef: EffectDef<ProKeywordParams> = {
  id: "pro-keyword",
  fn: "keyword",
  addedAt: "2026-11-01",
  name: "ProKeyword",
  description: "字距收拢 · 一个词的字散开在整个画面宽度上,一路收紧,到位时一下停住才变实;也可一侧叠放、纵向收成竖列",
  tags: ["塌缩收拢", "推近定格"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  defaults: {
    side: "right",
    items: "举证责任",
    note: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "胸前一行,一次一个词", value: "center" }, { label: "一侧叠放,旧词退后", value: "stack" }, { label: "纵向收成竖列", value: "column" }]),
    SIDE_CONTROL,
    { key: "items", label: "关键词(用 | 隔开,一次一个,最多 6 个)", type: "textarea", rows: 2 },
    { key: "note", label: "小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProKeyword,
};

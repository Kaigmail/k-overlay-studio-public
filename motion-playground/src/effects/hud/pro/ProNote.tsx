// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProField, SANS, SIDE_CONTROL, cl, eInOut, eOut, f2, prog, proControls, proDefaults, proFit, proFlow, proPalette, proTextW, sideWash, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProNoteParams extends ProCommon {
  side: ProSide;
  /** 约定内容:一句话、小字 */
  text: string;
  note: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["clamp", "top", "gate"] as const;

/**
 * 一句话定格。版式:
 * 合拢 = 两根通栏细线从画面上下边缘一路合拢,夹住胸前一句话,线之间那一条变实 /
 * 上沿 = 同样两根线,合拢在人头顶上方,不碰字幕区 /
 * 对开 = 两根竖线从左右合拢,把一句话夹在人的一侧。
 * 合拢那一下字从放大压回原大,线略一过冲,然后整张定住不再漂移。退场时线重新分开。
 */
function ProNote({ params, playToken }: EffectProps<ProNoteParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-note", LAYOUTS, playToken);
  const { t, look, carrier, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.7));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const font = titleFont(look);
  const text = (params.text ?? "").trim();
  const note = (params.note ?? "").trim();
  const close = 0.2 + v.delay(1);
  const dur = 1.05;
  // 合拢:先快后慢,到头略过一点再回来。退场沿原路分开
  const raw = prog(t, close, dur);
  const shut = (raw < 0.82 ? eInOut(raw / 0.82) * 1.012 : 1.012 - 0.012 * eInOut((raw - 0.82) / 0.18)) * (1 - out);
  const a = cl((t - close) / 0.25) * (1 - out);
  const fillAt = eInOut(prog(t, close + dur * 0.62, 0.45)) * (1 - out);
  const squeeze = 1 + (1 - eOut(prog(t, close + 0.15, dur))) * 0.34;
  const textOp = cl((t - close - 0.3) / 0.4) * (1 - out);
  const notePx = Math.round((vertical ? 30 : 24) * itemK);
  const noteOp = cl((t - close - dur - 0.1) / 0.4) * (1 - out);
  const fillBg = carrier === "plate" ? c.solid : `rgba(${c.wash},${carrier === "fog" ? 0.94 : 0.8})`;
  const showFill = carrier !== "behind";

  if (layout === "gate") {
    const room = vertical ? 800 : 500;
    const flow = proFlow(text, room, (vertical ? 92 : 74) * titleK, vertical ? 4 : 6);
    const hH = flow.lines.length * flow.px * 1.34 + (note ? notePx * 2.4 : 0);
    const half = room / 2 + 44;
    const cx = vertical ? stage.w / 2 : side === "right" ? stage.w - half - 40 : half + 40;
    const cy = vertical ? 520 : stage.h / 2;
    const reach = (from: number) => from + (half - from) * shut;
    const leftX = cx - reach(Math.max(cx, stage.w - cx) + 20);
    const rightX = cx + reach(Math.max(cx, stage.w - cx) + 20);
    const a2 = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
    const bar: CSSProperties = { position: "absolute", top: cy - hH / 2 - 40, height: hH + 80, width: Math.max(2.5, v.rule), background: c.pop, opacity: f2(a) };
    return (
      <ProField vars={offsetVars(params)} land={f2(close + dur + 0.2)} fill={c.wash} wash={sideWash(carrier, c.wash, a2, side, vertical)} perspective={1500}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink }}>
          {showFill && carrier === "plate" && <div style={{ position: "absolute", left: out > 0 ? cx - half * (1 - out) : leftX, width: Math.max(0, out > 0 ? 2 * half * (1 - out) : rightX - leftX), top: cy - hH / 2 - 40, height: hH + 80, background: fillBg, opacity: f2(fillAt) }} />}
          <div style={{ ...bar, left: leftX }} />
          <div style={{ ...bar, left: rightX }} />
          <div style={{ position: "absolute", left: cx - room / 2, width: room, top: cy - hH / 2, textAlign: "center", transform: `scale(${f2(squeeze)})`, opacity: f2(textOp) }}>
            {flow.lines.map((l, i) => <div key={i} style={{ font: `600 ${flow.px}px/1.34 ${font}`, whiteSpace: "nowrap" }}>{l}</div>)}
            {note && <div style={{ font: `400 ${proFit(note, notePx, room)}px ${SANS}`, color: c.sub, marginTop: notePx, whiteSpace: "nowrap", opacity: f2(noteOp) }}>{note}</div>}
          </div>
        </div>
      </ProField>
    );
  }

  // 上下合拢:线之间这一条就是全部版面
  const top = layout === "top";
  const room = vertical ? 900 : 1640;
  const noteBelow = !!note && !top && (vertical || proTextW(note, notePx) > 300);
  const noteSide = !!note && !noteBelow;
  const sideRoom = top ? 460 : 320;
  const flow = proFlow(text, room - (noteSide ? sideRoom + 40 : 0), (top ? (vertical ? 76 : 66) : vertical ? 92 : 88) * titleK, top ? (vertical ? 2 : 1) : vertical ? 4 : 2);
  const pad = top ? 22 : 38;
  const stripH = flow.lines.length * flow.px * 1.3 + pad * 2 + (noteBelow ? notePx * 1.9 : 0);
  // 横版在下巴以下,竖版在人的上方;上沿版横版压在头顶上
  const center = top
    ? (vertical ? 170 + stripH / 2 : 26 + stripH / 2)
    : vertical ? 560 : Math.min(stage.h - 44 - stripH / 2, 744 + stripH / 2 + 34);
  const yT = center - stripH / 2;
  const yB = center + stripH / 2;
  const lineTop = -6 + (yT + 6) * shut;
  const lineBottom = stage.h + 6 + (yB - stage.h - 6) * shut;
  const line: CSSProperties = { position: "absolute", left: 0, right: 0, height: Math.max(2, v.rule), background: c.pop, opacity: f2(a) };
  return (
    <ProField vars={offsetVars(params)} land={f2(close + dur + 0.2)} fill={c.wash} wash="none" perspective={1500}>
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink }}>
        {/* 退场时色面原地收起,不跟线张开成整屏压暗 */}
        {showFill && <div style={{ position: "absolute", left: 0, right: 0, top: out > 0 ? yT + (stripH / 2) * out : lineTop, height: Math.max(0, out > 0 ? stripH * (1 - out) : lineBottom - lineTop), background: fillBg, opacity: f2(fillAt) }} />}
        <div style={{ ...line, top: lineTop }} />
        <div style={{ ...line, top: lineBottom }} />
        <div style={{ position: "absolute", left: (stage.w - room) / 2, width: room, top: yT + pad, display: "flex", flexDirection: noteBelow ? "column" : "row", justifyContent: noteSide ? "space-between" : "center", alignItems: noteBelow ? "center" : "baseline", gap: 40 }}>
          <div style={{ transformOrigin: noteSide ? "0% 50%" : "50% 50%", transform: `scale(${f2(squeeze)})`, opacity: f2(textOp), textAlign: noteSide ? "left" : "center" }}>
            {flow.lines.map((l, i) => <div key={i} style={{ font: `600 ${flow.px}px/1.3 ${font}`, whiteSpace: "nowrap" }}>{l}</div>)}
          </div>
          {note && <div style={{ font: `400 ${proFit(note, notePx, noteBelow ? room : sideRoom, 0.7)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(noteOp), marginTop: noteBelow ? -22 : 0 }}>{note}</div>}
        </div>
      </div>
    </ProField>
  );
}

export const proNoteDef: EffectDef<ProNoteParams> = {
  id: "pro-note",
  hideControls: ["material",  "shape"],
  fn: "verdict",
  addedAt: "2026-11-01",
  name: "ProNote",
  description: "一句话定格 · 两根通栏细线从画面上下边缘合拢,夹住一句话,线之间变实后定住;也可合拢在头顶、左右对开",
  tags: ["生长描画", "推近定格"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  defaults: {
    side: "right",
    text: "证据，比道理重要。",
    note: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "上下合拢在胸前", value: "clamp" }, { label: "合拢在头顶", value: "top" }, { label: "左右对开", value: "gate" }]),
    SIDE_CONTROL,
    { key: "text", label: "一句话(可用 | 手动断行)", type: "textarea", rows: 2 },
    { key: "note", label: "小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProNote,
};

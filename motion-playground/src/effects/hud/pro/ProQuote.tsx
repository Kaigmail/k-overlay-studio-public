// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  NUM, ProBand, ProPlate, ProSpace, SANS, SIDE_CONTROL, cl, depth, eInOut, eOut, f2, prog, proControls, proDefaults, proFit, proFlow, proMarks, proPalette, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProQuoteParams extends ProCommon {
  side: ProSide;
  /** 约定内容:引文、要强调的词、署名 */
  text: string;
  emph: string;
  note: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["column", "stairs", "band"] as const;
const DEMO = "专业不是多说，是每句话都有出处。";

/**
 * 引文页。版式:
 * 竖排 = 中文竖排,一列一列从上往下揭,两只细线书名角把整段框住,署名最后才到 /
 * 错落 = 每行往里错一格,从基线下面升出来,背后一个很大的引号 /
 * 通栏 = 下沿大字,一行一行横向揭开,一根线把署名推到行尾。
 */
function ProQuote({ params, playToken }: EffectProps<ProQuoteParams>) {
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-quote", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const font = titleFont(look);
  const front = carrier === "plate" ? 60 : 0;
  const text = (params.text ?? "").trim();
  // 重点词和署名配的是示范那句,换了引文就不再显示
  const note = (params.note || "").trim();
  const emph = params.emph || "";
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;

  /** 每行的揭开时间:按字数走,字多的行走得久,整段走完才轮到署名 */
  const schedule = (lines: string[], start: number, perChar: number) => {
    let at = start + v.delay(1);
    const rows = lines.map((l) => {
      const dur = Math.max(0.35, Math.min(1.1, l.length * perChar));
      const row = { at, dur };
      at += dur + 0.08;
      return row;
    });
    return { rows, end: at };
  };

  if (layout === "stairs") {
    const step = vertical ? 24 : 26;
    const room = (vertical ? 860 : carrier === "scrim" ? 590 : 480) - step * 2;
    const flow = proFlow(text, room, (vertical ? 98 : 74) * titleK, 5);
    const marks = proMarks(flow.lines, emph);
    const { rows, end } = schedule(flow.lines, 0.45, 0.05);
    const dim = eInOut(prog(t, end, 0.6));
    const notePx = Math.round((vertical ? 30 : 25) * itemK);
    return (
      <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={f2(end + 0.5)}>
        {plate}
        {/* 引号退在最后面,人一动它和字错开,才看得出前后 */}
        <div style={{ position: "absolute", left: -16, top: -Math.round(flow.px * 1.5), font: `400 ${Math.round(flow.px * 6)}px/1 ${NUM}`, color: c.acc, pointerEvents: "none", ...depth(t, 0.15, carrier === "plate" ? 8 : -170, out, 0.3) }}>“</div>
        <div style={{ transformStyle: "preserve-3d", transform: `translateZ(${front}px)` }}>
          {flow.lines.map((line, li) => {
            const e = eOut(prog(t, rows[li].at, 0.75));
            return (
              <div key={li} style={{ overflow: "hidden", marginLeft: Math.min(li, 2) * step, font: `500 ${flow.px}px/${f2(1.42 * v.lead)} ${font}`, whiteSpace: "nowrap", opacity: f2(1 - out) }}>
                <div style={{ transform: `translateY(${f2((1 - e) * 105)}%)` }}>
                  {Array.from(line).map((ch, ci) => {
                    const hot = marks.hit(li, ci);
                    return <span key={ci} style={{ color: hot ? c.pop : marks.any ? `color-mix(in srgb,${c.ink} ${f2(100 - dim * 34)}%,transparent)` : c.ink, fontWeight: hot ? 700 : undefined, boxShadow: hot ? `0 ${f2(dim * 3)}px 0 ${c.acc}` : undefined }}>{ch}</span>;
                  })}
                </div>
              </div>
            );
          })}
        </div>
        {note && (
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 30, marginLeft: step * Math.min(flow.lines.length - 1, 2), transformStyle: "preserve-3d", transform: `translateZ(${front}px)`, opacity: f2(1 - out) }}>
            <span style={{ width: `${f2(eOut(prog(t, end, 0.5)) * 54)}px`, height: v.rule, background: c.pop, flexShrink: 0 }} />
            <span style={{ font: `400 ${proFit(note, notePx, room - 70)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(cl((t - end - 0.2) / 0.4)) }}>{note}</span>
          </div>
        )}
      </ProSpace>
    );
  }

  if (layout === "band") {
    const room = vertical ? 900 : 1500;
    const flow = proFlow(text, room, (vertical ? 96 : 108) * titleK, vertical ? 4 : 2);
    const marks = proMarks(flow.lines, emph);
    const { rows, end } = schedule(flow.lines, 0.4, 0.045);
    const notePx = Math.round((vertical ? 30 : 26) * itemK);
    return (
      <ProBand t={t} out={out} carrier={carrier} vars={offsetVars(params)} look={look} v={v} land={f2(end + 0.5)}>
        {plate}
        <div style={{ transformStyle: "preserve-3d", transform: `translateZ(${front}px)` }}>
          {flow.lines.map((line, li) => {
            const w = eInOut(prog(t, rows[li].at, rows[li].dur));
            return (
              <div key={li} style={{ font: `500 ${flow.px}px/1.3 ${font}`, whiteSpace: "nowrap", clipPath: `inset(-10% ${f2((1 - w) * 100)}% -10% 0)`, opacity: f2(1 - out) }}>
                {Array.from(line).map((ch, ci) => <span key={ci} style={{ color: !marks.any ? c.ink : marks.hit(li, ci) ? c.pop : `color-mix(in srgb,${c.ink} ${f2(100 - eInOut(prog(t, end, 0.6)) * 36)}%,transparent)`, fontWeight: marks.hit(li, ci) ? 700 : undefined }}>{ch}</span>)}
              </div>
            );
          })}
          {note && (
            <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 20, opacity: f2(1 - out) }}>
              <span style={{ flex: `0 1 ${f2(eOut(prog(t, end - 0.1, 0.8)) * 100)}%`, height: v.rule, background: c.line }} />
              <span style={{ font: `400 ${notePx}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(cl((t - end - 0.25) / 0.4)) }}>{note}</span>
            </div>
          )}
        </div>
      </ProBand>
    );
  }

  // 竖排:一列一列从上往下揭,从右读到左
  const roomH = vertical ? 620 : 760;
  const px0 = (vertical ? 92 : 84) * titleK;
  const width = vertical ? 860 : carrier === "scrim" ? 560 : 450;
  const flow = proFlow(text, roomH, px0, Math.max(2, Math.floor((width - (note ? 60 : 0)) / (px0 * 1.42))));
  const marks = proMarks(flow.lines, emph);
  const { rows, end } = schedule(flow.lines, 0.55, 0.055);
  const hot = eInOut(prog(t, end, 0.7));
  const colH = Math.max(...flow.lines.map((l) => Array.from(l).length)) * flow.px * 1.08;
  const notePx = Math.round((vertical ? 30 : 24) * itemK);
  // 书名角:两段细线从角上往两边长出来
  const corner = (at: number, pos: CSSProperties, h: "left" | "right", vd: "top" | "bottom") => {
    const e = eOut(prog(t, at, 0.7));
    return (
      <div style={{ position: "absolute", width: 66, height: 66, ...pos, opacity: f2(1 - out) }}>
        <span style={{ position: "absolute", [h]: 0, [vd]: 0, width: `${f2(e * 100)}%`, height: v.rule, background: c.pop }} />
        <span style={{ position: "absolute", [h]: 0, [vd]: 0, width: v.rule, height: `${f2(e * 100)}%`, background: c.pop }} />
      </div>
    );
  };
  return (
    <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={f2(end + 0.5)}>
      {plate}
      <div style={{ display: "flex", justifyContent: "center", transformStyle: "preserve-3d" }}>
        <div style={{ position: "relative", padding: "40px 40px", display: "flex", flexDirection: "row-reverse", alignItems: "flex-start", gap: flow.px * 0.36, transformStyle: "preserve-3d", transform: `translateZ(${front}px)` }}>
          {corner(0.25, { right: 0, top: 0 }, "right", "top")}
          {corner(Math.max(0.5, end - 0.3), { left: 0, bottom: 0 }, "left", "bottom")}
          {flow.lines.map((line, li) => {
            const w = eInOut(prog(t, rows[li].at, rows[li].dur));
            const near = eOut(prog(t, rows[li].at - 0.1, 0.9));
            return (
              <div key={li} style={{ writingMode: "vertical-rl", font: `500 ${flow.px}px/1 ${font}`, letterSpacing: "0.08em", whiteSpace: "nowrap", color: c.ink, clipPath: `inset(-2% -30% ${f2((1 - w) * 102)}% -30%)`, transform: `translateZ(${f2((1 - near) * -160)}px)`, opacity: f2(1 - out) }}>
                {Array.from(line).map((ch, ci) => {
                  const on = marks.hit(li, ci);
                  return <span key={ci} style={on ? { color: c.pop, fontWeight: 700, backgroundImage: `linear-gradient(${c.pop},${c.pop})`, backgroundRepeat: "no-repeat", backgroundPosition: "100% 0", backgroundSize: `3px ${f2(hot * 100)}%`, paddingRight: 8 } : { color: marks.any ? `color-mix(in srgb,${c.ink} ${f2(100 - hot * 30)}%,transparent)` : c.ink }}>{ch}</span>;
                })}
              </div>
            );
          })}
          {note && (
            <div style={{ writingMode: "vertical-rl", alignSelf: "flex-end", font: `400 ${proFit(note, notePx, Math.max(colH, 300))}px ${SANS}`, letterSpacing: "0.1em", whiteSpace: "nowrap", color: c.sub, marginRight: flow.px * 0.3, opacity: f2(cl((t - end - 0.1) / 0.5) * (1 - out)), transform: `translateY(${f2((1 - eOut(prog(t, end - 0.1, 0.7))) * 26)}px)` }}>{note}</div>
          )}
        </div>
      </div>
    </ProSpace>
  );
}

export const proQuoteDef: EffectDef<ProQuoteParams> = {
  id: "pro-quote",
  fn: "quote",
  addedAt: "2026-11-01",
  name: "ProQuote",
  description: "引文页 · 中文竖排,一列列从上往下揭开,两只细线角框住整段,署名最后才到;也可错落升起、下沿通栏",
  tags: ["逐条落位", "生长描画"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { note: "张明远 · 执业律师", emph: "每句话都有出处" },
  defaults: {
    side: "right",
    text: DEMO,
    emph: "",
    note: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "竖排一列列揭开", value: "column" }, { label: "错落升起 + 大引号", value: "stairs" }, { label: "下沿通栏", value: "band" }]),
    SIDE_CONTROL,
    { key: "text", label: "引文(可用 | 手动断行)", type: "textarea", rows: 3 },
    { key: "emph", label: "要强调的词(可空)", type: "text" },
    { key: "note", label: "署名(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProQuote,
};

// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  NUM, ProField, ProPlate, SANS, SIDE_CONTROL, cl, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proEven, proEvenPx, proFit, proFlow, proNoTail, proPalette, proTextW, spotWash, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProFootnoteParams extends ProCommon {
  side: ProSide;
  /** 约定内容:关键词、注释、来源小字 */
  title: string;
  text: string;
  note: string;
  /** 这张卡自己的:上标符号,留空写 1 */
  mark: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["rail", "wrap", "compact"] as const;

/**
 * 脚注:关键词旁跳出上标,一根细线从上标走到注释,注释才写出来。
 * 版式:关键词在上角,线垂到画面底部成脚注线 / 关键词和注释分站对角,线从人下巴下面绕过去 / 关键词和注释挨在一起,只有一小段脚注线。
 */
function ProFootnote({ params, playToken }: EffectProps<ProFootnoteParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-footnote", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const retract = eInOut(k.exit(0.6));
  const c = proPalette(carrier, look);
  const left = (params.side ?? "left") === "left" && !vertical;
  const sub = (px: number) => Math.round(px * itemK);
  const font = titleFont(look);
  const word = String(params.title ?? "").trim();
  const mark = String(params.mark ?? "").trim() || "1";
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const d = v.delay(1);
  const supAt = 0.65 + d;
  const lineAt = 0.95 + d;
  const noteAt = 1.5 + d;

  /** 这一版关键词放哪、线怎么走、注释放哪 */
  const W = stage.w;
  const compact = layout === "compact";
  const wrap = layout === "wrap";
  const room = vertical ? 880 : compact ? 1000 : 520;
  const kwPx0 = Math.round((vertical ? 118 : compact ? 84 : 104) * titleK);
  const kwPx = word ? proEvenPx(word, room - 60, kwPx0, compact ? 1 : 2, 0.4) : 0;
  const kwLines = word ? proEven(word, room - 60, kwPx) : [];
  const lastW = kwLines.length ? proTextW(kwLines[kwLines.length - 1], kwPx) : 0;
  const lead = 1.2;
  const supPx = word ? Math.round(kwPx * 0.5) : Math.round((vertical ? 120 : 104) * titleK);
  const kwAtRight = !vertical && (wrap ? left : !left) && !compact;
  const kwX = vertical ? 90 : compact ? 90 : kwAtRight ? W - 90 - Math.min(room, Math.max(lastW, ...kwLines.map((l) => proTextW(l, kwPx))) + supPx) : 90;
  const kwY = vertical ? 200 : compact ? 744 : wrap ? 170 : 170;
  const kwH = kwLines.length * kwPx * lead;
  const supX = kwX + lastW + 8;
  const supY = kwY + Math.max(0, kwLines.length - 1) * kwPx * lead;
  const lineStartX = supX + proTextW(mark, supPx) * 0.5;
  const lineStartY = supY + supPx * 1.05;

  let path = "";
  let noteBox: { x: number; y: number; w: number; px: number; lines: string[] };
  const text = String(params.text ?? "");
  const flow = (w: number, px: number, n: number) => proNoTail(proFlow(text, w - sub(px), sub(px), n, { strip: false, min: 0.6 }), text, w - sub(px));
  if (compact) {
    const y = vertical ? kwY + Math.max(kwH, 130) + 40 : Math.max(lineStartY + 14, kwY + kwH + 2);
    const f = flow(vertical ? 900 : 1500, vertical ? 42 : 34, vertical ? 8 : 2);
    path = `M ${f2(lineStartX)} ${f2(lineStartY)} V ${f2(y)} H ${vertical ? 90 : 90}`;
    noteBox = { x: 90, y: y + 12, w: vertical ? 900 : 1500, px: f.px, lines: f.lines };
  } else if (wrap && !vertical) {
    // 对角:线往下走到下巴以下,再横穿人的胸前,落到对面的注释
    const nx = kwAtRight ? 90 : W - 90 - 560;
    const y = 770;
    const f = flow(560, 40, 4);
    path = `M ${f2(lineStartX)} ${f2(lineStartY)} V ${y} H ${kwAtRight ? nx : nx + 560}`;
    noteBox = { x: nx, y: y + 16, w: 560, px: f.px, lines: f.lines };
  } else if (wrap) {
    // 竖版:线先走到右边再往下
    const y = 590;
    const f = flow(600, 38, 4);
    path = `M ${f2(lineStartX)} ${f2(lineStartY)} V ${f2(Math.max(lineStartY + 30, kwY + kwH + 24))} H 990 V ${y} H 390`;
    noteBox = { x: 390, y: y + 14, w: 600, px: f.px, lines: f.lines };
  } else {
    // 默认:线垂到底部,折成一根脚注线
    const y = vertical ? 600 : 846;
    const f = flow(vertical ? 900 : 1740, vertical ? 38 : 40, vertical ? 4 : 3);
    const end = vertical ? 90 : kwAtRight ? 90 : 90;
    path = `M ${f2(lineStartX)} ${f2(lineStartY)} V ${y} H ${end}`;
    noteBox = { x: 90, y: y + 14, w: vertical ? 900 : 1740, px: f.px, lines: f.lines };
  }

  const draw = eInOut(prog(t, lineAt, 0.7)) * (1 - retract);
  const supE = eSoft(prog(t, supAt, 0.45));
  const noteLine = (i: number) => eOut(prog(t, noteAt + i * 0.1, 0.5));
  const wash = (() => {
    if (carrier === "plate") return "none";
    if (vertical) return `linear-gradient(180deg,rgba(${c.wash},${f2(0.88 * a)}) 0%,rgba(${c.wash},${f2(0.78 * a)}) 44%,rgba(${c.wash},0) 50%)`;
    const foot = compact || !wrap ? `linear-gradient(0deg,rgba(${c.wash},${f2(0.9 * a)}) 0%,rgba(${c.wash},${f2(0.76 * a)}) 22%,rgba(${c.wash},0) ${compact ? 36 : 28}%)` : spotWash(c.wash, a, kwAtRight ? 0 : 100, 92, 40, 40);
    return compact ? foot : `${spotWash(c.wash, a, kwAtRight ? 100 : 0, 22, 38, 44)},${foot}`;
  })();
  const plateAt = (box: CSSProperties) => carrier === "plate" && (
    <div style={{ position: "absolute", transformStyle: "preserve-3d", ...box }}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>
  );
  const noteH = noteBox.lines.length * noteBox.px * 1.5;
  const srcPx = proFit(params.note, sub(vertical ? 30 : 24), noteBox.w, 0.55);
  return (
    <ProField vars={offsetVars(params)} land={f2(noteAt + 0.6)} fill={c.wash} wash={wash} perspective={1600} origin={`${kwAtRight ? 85 : 15}% 50%`}>
      {plateAt(vertical ? { left: 50, top: 170, width: W - 100, height: noteBox.y + noteH + 50 - 170 } : { left: kwX - 30, top: kwY - 24, width: Math.max(lastW, ...kwLines.map((l) => proTextW(l, kwPx)), 60) + supPx + 70, height: Math.max(kwH, supPx) + 48 })}
      {!vertical && plateAt({ left: noteBox.x - 30, top: noteBox.y - 18, width: Math.min(noteBox.w + 60, Math.max(...noteBox.lines.map((l) => proTextW(l, noteBox.px)), 200) + 90), height: noteH + (params.note ? srcPx * 1.5 : 0) + 36 })}
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: W, height: stage.h, color: c.ink, transformStyle: "preserve-3d", transformOrigin: "50% 80%", opacity: f2(1 - out * out), transform: `rotateX(${f2(vertical ? 0 : 2 + sway * 0.8)}deg) rotateY(${f2(vertical ? 0 : sway * 0.9)}deg) translateZ(${f2((1 - a) * -180 + out * -200)}px)` }}>
        {kwLines.map((l, i) => {
          const e = eOut(prog(t, 0.2 + i * 0.12 + d, 0.65));
          return (
            <div key={i} className="pro-mask-line" style={{ position: "absolute", left: kwX, top: kwY + i * kwPx * lead, font: `600 ${kwPx}px/${lead} ${font}` }}>
              <div style={{ transform: `translateY(${f2((1 - e) * 104)}%)` }}>{l}</div>
            </div>
          );
        })}
        <div style={{ position: "absolute", left: word ? supX : kwX, top: supY, font: `400 ${supPx}px/1 ${NUM}`, fontVariantNumeric: "lining-nums", color: c.pop, opacity: f2(cl((t - supAt) / 0.18) * (1 - retract)), transformOrigin: "50% 100%", transform: `translateY(${f2((1 - supE) * 30)}px) scale(${f2(0.5 + supE * 0.5)})`, whiteSpace: "nowrap" }}>{mark}</div>
        <svg width={W} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
          <path d={path} fill="none" stroke={c.acc} strokeWidth={Math.max(1.5, v.rule)} pathLength={1} strokeDasharray={`${f2(draw)} 1`} />
        </svg>
        <div style={{ position: "absolute", left: noteBox.x, top: noteBox.y, width: noteBox.w, transform: `translateY(${f2(retract * 26)}px)` }}>
          {noteBox.lines.map((l, i) => (
            <div key={i} className="pro-mask-line" style={{ font: `400 ${noteBox.px}px/1.5 ${SANS}` }}>
              <div style={{ transform: `translateY(${f2((1 - noteLine(i)) * -104)}%)` }}>
                {i === 0 && <span style={{ font: `400 ${Math.round(noteBox.px * 0.7)}px/1 ${NUM}`, color: c.pop, verticalAlign: "super", marginRight: ".5em", fontVariantNumeric: "lining-nums" }}>{mark}</span>}
                {l}
              </div>
            </div>
          ))}
          {params.note && <div style={{ font: `400 ${srcPx}px/1.5 ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(cl((t - noteAt - 0.4) / 0.4)) }}>{params.note}</div>}
        </div>
      </div>
    </ProField>
  );
}

export const proFootnoteDef: EffectDef<ProFootnoteParams> = {
  id: "pro-footnote",
  fn: "term",
  addedAt: "2026-11-01",
  name: "ProFootnote",
  description: "脚注 · 关键词旁跳出上标,细线走到底部才写注释;可做线垂成脚注线、线从下巴下绕到对角、一小段脚注线",
  tags: ["生长描画", "逐条落位"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "善意第三人", note: "示例注释，请换成你自己的说法" },
  defaults: {
    side: "left",
    title: "",
    text: "不知情、也没有过错，并且支付了合理对价的买受人",
    note: "",
    mark: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "线垂成脚注线", value: "rail" }, { label: "线绕到对角", value: "wrap" }, { label: "一小段脚注线", value: "compact" }]),
    SIDE_CONTROL,
    { key: "title", label: "关键词", type: "text" },
    { key: "text", label: "注释", type: "textarea", rows: 3 },
    { key: "note", label: "来源小字(可空)", type: "text" },
    { key: "mark", label: "上标符号(留空写 1)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProFootnote,
};

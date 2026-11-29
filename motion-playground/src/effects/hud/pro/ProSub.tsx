// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { CAPTION_DEFAULTS, useCaptionCues, LINES_HELP, TIMES_HELP, capPlace, capWash, capZone, rowsWidth, type CapMetrics, spoken, useCaptionRows, useCaptionTrack, type CapRow, type ProCaptionParams } from "./caption";
import { ProField, cl, eIn, eOut, eSoft, f2, fillCss, prog, proControls, proDefaults, proPalette, shapeCss, titleFont, usePro, type ProCommon } from "./libraryKit";

export interface ProSubParams extends ProCommon, ProCaptionParams {
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["center", "shelf", "hang"] as const;
const WEIGHT = 600, TRACK = 0.04, GOLD = 1.2;
const metrics: CapMetrics = (p, ratio, layout) => {
  const vertical = ratio === "v";
  const size = Math.round((vertical ? 50 : 46) * ((Number(p.titleSize) || 100) / 100));
  const shelf = layout === "shelf", hang = layout === "hang";
  // 挂线版字往下长,按最多两行算底边
  const bottom = hang ? (vertical ? 1300 : 926) + Math.round(size * 1.42) * 2 : vertical ? 1452 : 1002;
  return { size, maxW: shelf ? (vertical ? 840 : 1300) : vertical ? 760 : 1300, bottom, left: shelf ? (vertical ? 56 : 96) : undefined, weight: WEIGHT, track: TRACK, gold: GOLD, lead: 1.42, padW: shelf ? 34 : 60, padH: hang ? Math.round(size * 1.42) + 12 : 12 };
};

/**
 * 基线字幕:字站在一根细线上,从线后面逐字升出来,换句时旧字沉回线下。线的长度跟句子走,线上的强调色就是念到哪了。
 * 版式:线在字下居中 / 线从画面左边伸出来当搁板 / 线在字上,字挂在线下。
 */
function ProSub({ params, playToken }: EffectProps<ProSubParams>) {
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-sub", LAYOUTS, playToken, useCaptionCues(params.lines, params.charTimes));
  const at = capPlace(params, ratio, LAYOUTS, metrics);
  const { t, look, carrier, material, shape, layout, v, titleK } = k;
  const c = proPalette(carrier, look);
  const font = titleFont(look);
  const size = Math.round((vertical ? 50 : 46) * titleK);
  const shelf = layout === "shelf", hang = layout === "hang";
  const maxW = at.W;
  const tr = useCaptionTrack(params.lines, params.charTimes, t);
  const allRows = useCaptionRows(tr.list, size, font, WEIGHT, TRACK, maxW, GOLD);
  const { L, prev, contPrev, on, dt } = tr;
  if (!L || on <= 0.001) return <ProField vars={offsetVars(params)} land="0.5" fill={c.wash} wash="none"><div /></ProField>;

  const rows = allRows[tr.idx];
  const lineH = (l: { gold: boolean }) => Math.round((l.gold ? size * GOLD : size) * 1.42);
  const x0 = vertical ? 56 : 96;
  const baseY = (hang ? (vertical ? 1300 : 926) - Math.max(0, rows.length - 2) * lineH(L) : vertical ? 1452 : 1002);
  const opened = contPrev ? 1 : eOut(prog(dt, 0, 0.5));
  const curW = rowsWidth(rows), prevW = contPrev ? rowsWidth(allRows[tr.idx - 1]) : curW;
  const W = (prevW + (curW - prevW) * eSoft(prog(dt, 0, 0.42))) * opened * on;
  const pad = shelf ? 0 : 30;
  const cx = stage.w / 2;
  const lineL = shelf ? 0 : cx - W / 2 - pad;
  const lineLen = shelf ? (x0 + W + 34) : W + pad * 2;
  const thin = Math.max(1.5, v.rule - (L.gold ? 0 : 0.5));
  const thick = L.gold ? thin + 1.5 : thin;
  const done = spoken(L, t);

  const block = (rs: CapRow[], lh: number, sz: number, charY: (i: number) => number, live: boolean, gold: boolean) => {
    const pos: CSSProperties = hang ? { top: 8 } : { bottom: 8 };
    return (
      <div style={{ position: "absolute", left: 0, width: stage.w, ...pos, textShadow: carrier === "plate" ? "none" : `0 1px 6px rgba(${c.wash},.7)` }}>
        {rs.map((r, ri) => (
          <div key={ri} style={{ position: "relative", height: lh, overflow: "hidden", font: `${WEIGHT} ${sz}px/${lh}px ${font}`, letterSpacing: `${TRACK}em`, whiteSpace: "nowrap" }}>
            <div style={{ position: "absolute", top: 0, left: shelf ? x0 : cx - r.w / 2 }}>
              {r.chars.map((ch) => {
                const said = live ? cl((t - ch.at) / 0.07) : 1;
                const kwOn = ch.kw >= 0 ? cl((t - (L.kwAt[ch.kw] ?? L.s)) / 0.12) : 0;
                return (
                  <span key={ch.i} style={{ display: "inline-block", transform: `translateY(${f2(charY(ch.i))}%)`, opacity: f2(0.74 + 0.26 * said), color: ch.kw >= 0 && (kwOn > 0 || !live) ? `color-mix(in srgb,${c.pop} ${f2((live ? kwOn : 1) * 100)}%,${c.ink})` : c.ink, fontWeight: gold && ch.kw >= 0 ? 700 : undefined }}>
                    {ch.ch === " " ? " " : ch.ch}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  };
  const dir = hang ? -1 : 1; // 字从线的另一侧过来
  const n = L.chars.length;
  const step = Math.min(0.014, 0.22 / Math.max(1, n));
  const curY = (i: number) => dir * 106 * (1 - eOut(prog(dt, (contPrev ? 0.04 : 0) + step * i + v.delay(0), 0.3))) + dir * 106 * eIn(1 - on);
  const curH = rows.length * lineH(L);
  const a = cl(t / 0.45);
  const y0 = hang ? baseY : baseY - curH;
  const y1 = hang ? baseY + curH : baseY;
  const wash = carrier === "plate" ? "none" : capWash(c.wash, a, stage.h, y0 - 10, y1 + 10, carrier === "fog" ? 120 : 74, carrier === "fog" ? 0.55 : 0.5);
  const sway = Math.sin((t / 16 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const plated = carrier === "plate";
  const plateStyle: CSSProperties = { position: "absolute", left: lineL - (shelf ? 0 : 18), width: lineLen + (shelf ? 18 : 36), height: curH + 26, ...(hang ? { top: -8 } : { bottom: -8 }), ...fillCss(material, c.solid, c.line), ...shapeCss(shape, 10), outline: "none", opacity: f2(opened * on) };
  return (
    <ProField move={at.move} zIndex={9} vars={offsetVars(params)} land="0.5" fill={c.wash} wash={wash} perspective={1500} origin="50% 90%">
      <div
        className="pro-world"
        data-drag-x="offsetX"
        data-drag-y="offsetY"
        style={{ left: 0, top: baseY, width: stage.w, height: 0, color: c.ink, transformOrigin: "50% 0%", transform: `translateZ(${f2((1 - opened * on) * -70)}px) rotateX(${f2(sway * 0.7)}deg)` }}
      >
        {plated && <div style={plateStyle} />}
        {prev && contPrev && dt < 0.09 && block(allRows[tr.idx - 1], lineH(prev), prev.gold ? size * GOLD : size, () => dir * 106 * eOut(prog(dt, 0, 0.08)), false, prev.gold)}
        {block(rows, lineH(L), L.gold ? size * GOLD : size, curY, true, L.gold)}
        <div style={{ position: "absolute", left: lineL, top: -thick / 2, width: lineLen, height: thick, background: c.line, boxShadow: `0 0 0 1px rgba(${c.wash},.16)` }} />
        <div style={{ position: "absolute", left: lineL, top: -thick / 2, width: lineLen * done, height: thick, background: L.gold ? c.pop : `color-mix(in srgb,${c.pop} 80%,${c.ink})` }} />
      </div>
    </ProField>
  );
}

export const proSubDef: EffectDef<ProSubParams> = {
  id: "pro-sub",
  hideControls: ["itemSize"],
  fn: "caption",
  addedAt: "2026-11-01",
  name: "ProSub",
  description: "基线字幕 · 字从一根细线后逐字升出,换句时沉回线下,线的长度跟句子走,线上走的颜色就是念到哪了",
  tags: ["扫过点亮", "生长描画"],
  selfPosition: true,
  captionZone: capZone(LAYOUTS, metrics),
  vTier: "still",

  defaults: { ...CAPTION_DEFAULTS, ...proDefaults("carrier"), ...OFFSET_DEFAULTS },
  controls: [
    ...proControls("carrier", [{ label: "线在字下 · 居中", value: "center" }, { label: "线从左边伸出 · 左对齐", value: "shelf" }, { label: "线在字上 · 字挂线下", value: "hang" }]),
    { key: "lines", label: "字幕(一行一条 起始秒|结束秒|文本)", type: "textarea", rows: 8, help: LINES_HELP },
    { key: "charTimes", label: "逐字时间(可选,一行对应一条字幕)", type: "textarea", rows: 4, help: TIMES_HELP },
    ...OFFSET_CONTROLS,
  ],
  Component: ProSub,
};

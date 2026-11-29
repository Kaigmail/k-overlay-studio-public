// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProField, ProLabel, ProPlate, SANS, SIDE_CONTROL, bandWash, cl, depth, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proFit, proFlow, proItems, proPalette, sideWash, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProDeadlineParams extends ProCommon {
  side: ProSide;
  /** 约定内容:每行 时间,事件,说明;标题、来源小字 */
  items: string;
  title: string;
  note: string;
  /** 这张卡自己的:小标题、截止线在第几项(0 = 最后一项)、走不走过线、过线后写什么、走到截止线要几秒 */
  label: string;
  limit: number;
  pass: boolean;
  overLabel: string;
  runSec: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["wall", "calendar"] as const;
const DEMO_ITEMS = "起算日,知道权利受损|第一年,先协商、留证据|第二年,协商不成尽早起诉|第三年,期限届满";
const DEMO_OVER = "过了这条线，可能失去保护";

/**
 * 期限尺:尺子走向截止线,过线的部分变色。
 * 版式:一道通天的截止线立在人身旁,尺子横过胸前走向它,过线后那一侧整面变色 / 日历方格一格格填满,过了截止格变色。
 */
function ProDeadline({ params, playToken }: EffectProps<ProDeadlineParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-deadline", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const left = (params.side ?? "right") === "left" && !vertical;
  const sub = (px: number) => Math.round(px * itemK);
  const rows = proItems(params.items, 6).map(([time, event, desc]) => ({ time, event: event ?? "", desc: desc ?? "" }));
  const n = Math.max(1, rows.length);
  const pick = Math.round(Number(params.limit) || 0);
  const limit = (pick > 0 ? Math.min(n, pick) : n) - 1;
  const overText = params.overLabel || "";
  const pass = params.pass !== false;
  const D = typeof params.__end === "number" ? Math.max(1, params.__end - (params.__start ?? 0)) : Infinity;
  const runSec = Number(params.runSec) > 0 ? Number(params.runSec) : Number.isFinite(D) ? Math.max(1.6, (D - 2.6) * 0.72) : 4;
  const from = 0.9 + v.delay(1);
  // 尺子一段段走:f 是走到第几项,走的时候是小数,到截止线那一刻 f = limit
  const stepDur = runSec / Math.max(1, limit);
  let f = 0;
  for (let i = 1; i <= limit; i++) f += eInOut(prog(t, from + (i - 1) * stepDur, stepDur * 0.86));
  const reachAt = from + runSec;
  const over = pass ? eInOut(prog(t, reachAt + 0.25, 1.1)) : 0;
  const hit = eSoft(prog(t, reachAt - 0.05, 0.45));
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const land = f2(reachAt + 1.2);
  const noteIn = cl((t - reachAt - 0.6) / 0.4) * (1 - out);
  const plateAt = (box: CSSProperties) => carrier === "plate" && (
    <div style={{ position: "absolute", transformStyle: "preserve-3d", ...box }}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>
  );
  const heading = (room: number, labelPx: number, titlePx: number, align: "left" | "right") => (
    <>
      <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${proFit(params.label, sub(Math.max(labelPx, vertical ? 40 : 34)), room, 0.8)}px ${SANS}`} style={{ marginBottom: 6, textAlign: align, ...depth(t, 0.2, 0, out) }} />
      {params.title && <div style={{ font: `600 ${proFit(params.title, Math.round(titlePx * titleK), room, 0.55)}px/1.25 ${titleFont(look)}`, textAlign: align, whiteSpace: "nowrap", ...depth(t, 0.3, 0, out) }}>{params.title}</div>}
    </>
  );

  if (layout === "calendar") {
    const cols = vertical ? 9 : 6;
    const rowsN = vertical ? 4 : 6;
    const count = cols * rowsN;
    const inTime = pass ? count - Math.max(3, Math.round(count / 6)) : count; // 截止前的格数
    const W = vertical ? 900 : 560;
    const cell = W / cols;
    const gx = vertical ? 90 : left ? 70 : 1290;
    const gy = vertical ? 280 : 180;
    const G = cell * rowsN;
    const fill = (f / Math.max(1, limit)) * inTime + over * (count - inTime);
    const cellOf = (i: number) => (limit > 0 ? Math.max(0, Math.round((i / limit) * inTime) - (i === 0 ? 0 : 1)) : inTime - 1);
    const milestones = new Set(rows.slice(0, limit + 1).map((_, i) => cellOf(i)));
    const wash = carrier === "plate" ? "none" : sideWash(carrier, c.wash, a, left ? "left" : "right", vertical);
    const room = W;
    const textTop = gy + G + (vertical ? 22 : 26);
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1400} origin={`${left || vertical ? 18 : 82}% 40%`}>
        {plateAt(vertical ? { left: 60, right: 60, top: 170, height: 720 } : { left: gx - 30, width: W + 60, top: 80, height: 950 })}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformOrigin: `${left || vertical ? 0 : 100}% 40%`, transform: `rotateY(${f2((vertical ? 0 : left ? 13 : -13) + sway * (vertical ? 0.8 : 2))}deg) rotateX(${f2(vertical ? 0 : 3 + sway)}deg) translateZ(${f2(out * -280)}px)` }}>
          <div style={{ position: "absolute", left: gx, width: W, top: vertical ? 172 : 84 }}>{heading(W, vertical ? 26 : 22, vertical ? 46 : 40, "left")}</div>
          {Array.from({ length: count }, (_, i) => {
            const col = i % cols;
            const r = Math.floor(i / cols);
            const e = cl(fill - i);
            const past = i >= inTime;
            const base = eOut(prog(t, 0.3 + (col + r) * 0.018, 0.4));
            const pulse = Math.sin(cl(fill - i) * Math.PI);
            const mile = milestones.has(i);
            return (
              <div key={i} style={{ position: "absolute", left: gx + col * cell + 3, top: gy + r * cell + 3, width: cell - 6, height: cell - 6, boxSizing: "border-box", opacity: f2(base), background: e > 0 ? `color-mix(in srgb,${past ? c.mark : c.pop} ${f2(e * (past ? 66 : 38))}%,transparent)` : "transparent", boxShadow: `inset 0 0 0 ${mile ? 2 : 1}px ${mile ? c.ink : c.line}`, transform: `translateZ(${f2(pulse * 34)}px)` }} />
            );
          })}
          {/* 截止格的外框,走到时弹一下 */}
          {inTime < count && (
            <div style={{ position: "absolute", left: gx + ((inTime - 1) % cols) * cell - 1, top: gy + Math.floor((inTime - 1) / cols) * cell - 1, width: cell + 2, height: cell + 2, boxSizing: "border-box", border: `3px solid ${c.mark}`, opacity: f2(cl(hit)), transform: `translateZ(${f2(30)}px) scale(${f2(1 + (1 - cl(hit)) * 0.4)})` }} />
          )}
          {rows.slice(0, limit + 1).map((r0, i) => {
            // 日历只走到截止线,线后的项并进最后一格的说明,不悄悄丢
            const r = i === limit && limit < n - 1 ? { ...r0, desc: [r0.desc, ...rows.slice(limit + 1).map((x) => [x.time, x.event, x.desc].filter(Boolean).join(" "))].filter(Boolean).join("；") } : r0;
            const on = cl(1 - Math.abs(i - f) * 1.8);
            const room2 = room;
            const fl = proFlow(r.desc, room2, sub(vertical ? 30 : 26), 2, { strip: false, min: 0.6 });
            return on > 0.01 && (
              <div key={i} style={{ position: "absolute", left: gx, width: room2, top: textTop, opacity: f2(on * cl((t - 0.5) / 0.3) * (1 - over)), transform: `translateZ(${f2(on * 20)}px) translateY(${f2((i - f) * 18)}px)` }}>
                <div style={{ whiteSpace: "nowrap", display: "flex", alignItems: "baseline", gap: 18 }}>
                  <span style={{ font: `600 ${proFit(r.time, Math.round((vertical ? 58 : 58) * titleK), room2 * 0.5, 0.55)}px/1.2 ${titleFont(look)}`, color: i === limit ? c.mark : c.ink }}>{r.time}</span>
                  <span style={{ font: `500 ${proFit(r.event, sub(vertical ? 36 : 34), room2 * 0.48, 0.55)}px/1.2 ${SANS}`, color: c.sub }}>{r.event}</span>
                </div>
                {r.desc && <div style={{ font: `400 ${fl.px}px/1.35 ${SANS}`, color: c.sub, marginTop: 4 }}>{fl.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>}
              </div>
            );
          })}
          {over > 0 && (() => {
            const text = overText || rows[limit]?.time || "";
            const fl = proFlow(text, W, Math.round((vertical ? 46 : 44) * titleK), 2, { strip: false, min: 0.6 });
            return <div style={{ position: "absolute", left: gx, width: W, top: textTop + 4, font: `600 ${fl.px}px/1.3 ${titleFont(look)}`, color: c.mark, opacity: f2(over) }}>{fl.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>;
          })()}
          {params.note && <div style={{ position: "absolute", left: gx, width: W, top: vertical ? 856 : 1016, font: `400 ${proFit(params.note, sub(vertical ? 38 : 24), W, 0.55)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(noteIn) }}>{params.note}</div>}
        </div>
      </ProField>
    );
  }

  // 默认:通天的截止线 + 横过胸前的尺子。线那一侧的面向后倒,过线后整面变色
  const lineX = vertical ? 850 : left ? 300 : 1630;
  const x0 = vertical ? 70 : left ? 1810 : 110;
  const dirX = left && !vertical ? -1 : 1;
  const y0 = vertical ? 620 : 815;
  const wallTop = vertical ? 170 : 0;
  const wallH = vertical ? 710 : stage.h;
  const reach = Math.abs(lineX - x0);
  const zoneW = vertical ? stage.w - lineX : left ? lineX : stage.w - lineX;
  const posAt = (i: number) => (limit > 0 ? (i / limit) * reach : reach);
  const beyond = (i: number) => reach + ((i - limit) / Math.max(1, n - 1 - limit)) * zoneW * 0.6;
  const head = posAt(f) + over * zoneW * 0.62;
  const X = (d: number) => x0 + d * dirX;
  const lineIn = eOut(prog(t, 0.3, 0.7));
  const wallIn = eOut(prog(t, 0.2, 0.8));
  const cell = reach / Math.max(1, limit);
  const washSpace = carrier === "plate" ? "none" : vertical ? bandWash(c.wash, a, true) : `linear-gradient(0deg,rgba(${c.wash},${f2(0.9 * a)}) 0%,rgba(${c.wash},${f2(0.78 * a)}) 24%,rgba(${c.wash},0) 36%)`;
  const major = Math.round(reach / 34);
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={washSpace} perspective={1500} origin={`${f2((lineX / stage.w) * 100)}% 50%`}>
      {plateAt(vertical ? { left: 40, right: 40, top: 170, height: 710 } : { left: 60, right: 60, top: 735, height: 310 })}
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transform: `rotateY(${f2(sway * (vertical ? 0.6 : 1.1))}deg) translateZ(${f2(out * -260)}px)` }}>
        {/* 过线的那一面:从截止线往后倒,进入这面就变色 */}
        <div style={{ position: "absolute", top: wallTop, height: wallH, ...(dirX > 0 ? { left: lineX, width: zoneW + 200 } : { left: lineX - zoneW - 200, width: zoneW + 200 }), transformOrigin: dirX > 0 ? "0% 50%" : "100% 50%", transform: `rotateY(${dirX > 0 ? 34 : -34}deg)`, background: `linear-gradient(${dirX > 0 ? 90 : 270}deg,color-mix(in srgb,${c.mark} ${f2(over * 46 + 12 * wallIn)}%,rgb(${c.wash})),color-mix(in srgb,${c.mark} ${f2(over * 18 + 4 * wallIn)}%,rgba(${c.wash},.3)))`, opacity: f2(wallIn * 0.94) }} />
        <div style={{ position: "absolute", left: lineX - 2, width: 4, top: wallTop, height: wallH * wallIn, background: c.mark, transform: `translateZ(2px) scaleX(${f2(1 + (1 - cl(hit)) * 2 * (t > reachAt - 0.05 ? 1 : 0))})` }} />
        {/* 标题站在截止线靠人这边的上方 */}
        <div style={{ position: "absolute", top: vertical ? 190 : 96, ...(dirX > 0 ? { right: stage.w - lineX + 26, width: vertical ? 700 : 370 } : { left: lineX + 26, width: 370 }) }}>
          {heading(vertical ? 700 : 370, vertical ? 26 : 22, vertical ? 50 : 42, dirX > 0 ? "right" : "left")}
        </div>
        {overText && (() => {
          const room = vertical ? 175 : zoneW - 40;
          const fl = proFlow(overText, room, Math.round((vertical ? 34 : 38) * titleK), 5, { strip: false, min: 0.6 });
          return <div style={{ position: "absolute", top: vertical ? 240 : 300, ...(dirX > 0 ? { left: lineX + 18, width: room } : { left: lineX - room - 18, width: room, textAlign: "right" as const }), font: `600 ${fl.px}px/1.35 ${titleFont(look)}`, color: c.onMark, opacity: f2(cl((over - 0.45) / 0.5)), transform: "translateZ(8px)" }}>{fl.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>;
        })()}
        {/* 尺子:底线、刻度、走过的实线 */}
        <div style={{ position: "absolute", left: dirX > 0 ? x0 : x0 - reach * lineIn, width: reach * lineIn, top: y0, height: 1.5, background: c.line }} />
        {Array.from({ length: major + 1 }, (_, i) => {
          const d = (i / major) * reach;
          const long = i % 5 === 0;
          return <div key={i} style={{ position: "absolute", left: X(d) - 0.75, top: y0 - (long ? 14 : 7), width: 1.5, height: long ? 14 : 7, background: d <= head ? c.acc : c.line, opacity: f2(cl((lineIn * reach - d) / 40)) }} />;
        })}
        <div style={{ position: "absolute", left: dirX > 0 ? x0 : X(Math.min(head, reach)), width: Math.min(head, reach), top: y0 - 2, height: 5, background: c.pop }} />
        {head > reach && <div style={{ position: "absolute", left: dirX > 0 ? lineX : X(head), width: head - reach, top: y0 - 2, height: 5, background: c.onMark, transform: `translateZ(10px) rotateY(0deg)` }} />}
        {/* 走到哪:一个竖着的小标 */}
        <div style={{ position: "absolute", left: X(head) - 2, top: y0 - 34, width: 4, height: 36, background: c.ink, opacity: f2(cl((t - from + 0.3) / 0.3)), transform: "translateZ(14px)" }} />
        {rows.map((r, i) => {
          const d = i <= limit ? posAt(i) : beyond(i);
          const been = head >= d - 2;
                    // 每项从自己的刻度往后写;截止那项写到线的另一侧,站在那面上
          const room = i < limit ? Math.max(110, cell - 14) : i === limit ? zoneW - 24 : Math.max(100, zoneW / Math.max(1, n - 1 - limit) - 14);
          const fle = proFlow(r.event, room, sub(vertical ? 30 : 32), 3, { strip: false, min: 0.6 });
          const fld = proFlow(r.desc, room, sub(vertical ? 30 : 24), 2, { strip: false, min: 0.6 });
          const e = eOut(prog(t, 0.55 + i * 0.08, 0.5));
          const style: CSSProperties = dirX > 0 ? { left: X(d) + 8, width: room, textAlign: "left" } : { left: X(d) - room - 8, width: room, textAlign: "right" };
          const showDesc = r.desc && !(vertical && n > 3);
          return (
            <div key={i} style={{ position: "absolute", top: y0 - (vertical ? 68 : 76), ...style, opacity: f2(e * (been ? 1 : 0.5)), transform: `translateZ(${f2(been ? 18 : 0)}px)` }}>
              <div style={{ font: `600 ${proFit(r.time, Math.round((vertical ? 34 : 40) * titleK), room, 0.55)}px/1.2 ${titleFont(look)}`, whiteSpace: "nowrap", color: i >= limit && over > 0.4 ? c.onMark : i === limit ? c.mark : c.ink }}>{r.time}</div>
              <div style={{ marginTop: vertical ? 34 : 40, font: `500 ${fle.px}px/1.3 ${SANS}`, color: i >= limit && over > 0.4 ? c.onMark : been ? c.ink : c.sub }}>{fle.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>
              {showDesc && <div style={{ marginTop: 4, font: `400 ${fld.px}px/1.3 ${SANS}`, color: c.sub }}>{fld.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>}
            </div>
          );
        })}
        {params.note && <div style={{ position: "absolute", top: vertical ? 852 : 1040, ...(dirX > 0 ? { left: x0 } : { right: stage.w - x0 }), width: reach, textAlign: dirX > 0 ? "left" : "right", font: `400 ${proFit(params.note, sub(vertical ? 38 : 24), reach, 0.55)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(noteIn) }}>{params.note}</div>}
      </div>
    </ProField>
  );
}

export const proDeadlineDef: EffectDef<ProDeadlineParams> = {
  id: "pro-deadline",
  fn: "timeline",
  addedAt: "2026-11-01",
  name: "ProDeadline",
  description: "期限尺 · 尺子走向截止线,过线的部分变色;可做通天截止线加横尺、日历方格一格格填满",
  tags: ["生长描画", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "三年时效示例", overLabel: DEMO_OVER },
  defaults: {
    side: "right",
    items: DEMO_ITEMS,
    title: "",
    note: "",
    label: "",
    limit: 0,
    pass: true,
    overLabel: "",
    runSec: 0,
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "通天截止线", value: "wall" }, { label: "日历方格", value: "calendar" }]),
    SIDE_CONTROL,
    { key: "items", label: "节点(时间,事件,说明 用 | 隔开,最多 6 项)", type: "textarea", rows: 4 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "limit", label: "截止线在第几项(0 = 最后一项)", type: "range", min: 0, max: 6, step: 1 },
    { key: "pass", label: "走过截止线", type: "toggle" },
    { key: "overLabel", label: "过线后写什么(可空)", type: "text" },
    { key: "runSec", label: "走到截止线要几秒(0 = 按卡长)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProDeadline,
};

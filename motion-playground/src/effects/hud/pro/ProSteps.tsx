// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  NUM, ProField, ProLabel, ProPlate, SANS, SIDE_CONTROL, cl, depth, eInOut, eOut, f2, prog, proControls, proDefaults, proFit, proFlow, proItems, proPalette, sideWash, titleFont, usePro,
  type ProCommon, type ProSide, proTimes } from "./libraryKit";

export interface ProStepsParams extends ProCommon {
  side: ProSide;
  /** 约定内容:每行 步骤,说明;标题、来源小字、停在第几步 */
  items: string;
  title: string;
  note: string;
  current: number;
  /** 这张卡自己的:小标题、每步几秒 */
  label: string;
  stepSec: number;
  times: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["drop", "stair", "column"] as const;
const two = (n: number) => String(n).padStart(2, "0");

/**
 * 编号步骤:竖线向下延伸,走到哪步亮哪步。
 * 版式:线从画面外垂下来,镜头跟着线尖往下走,步骤一页页上移 / 台阶从远处走下来,一步比一步近 / 整张步骤表都在,线沿着表走。
 */
function ProSteps({ params, playToken }: EffectProps<ProStepsParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-steps", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "left";
  const left = side === "left" || vertical;
  const sub = (px: number) => Math.round(px * itemK);
  const rows = proItems(params.items, 7).map(([name, desc]) => ({ name, desc: desc ?? "" }));
  const n = Math.max(1, rows.length);
  const D = typeof params.__end === "number" ? Math.max(1, params.__end - (params.__start ?? 0)) : Infinity;
  const gap = Number(params.stepSec) > 0 ? Number(params.stepSec) : Number.isFinite(D) ? Math.max(0.8, (D - 2.2) / n) : 1.6;
  const pin = Math.round(Number(params.current) || 0);
  const stop = pin > 0 ? Math.min(n, pin) - 1 : n - 1;
  const firstAt = 0.75 + v.delay(1);
  // f 是线走到第几步,走的时候是小数。第 0 步不用走
  const at = proTimes(params.times, n, (i) => firstAt + i * gap);
  let f = 0;
  for (let i = 1; i <= stop; i++) f += eInOut(prog(t, at[i] - 0.55, 0.65));
  const lit = (i: number) => cl(1 - Math.abs(i - f) * 1.6);
  const reached = (i: number) => cl(f - i + 1);
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const land = f2(at[stop] + 0.3);
  const lineIn = eOut(prog(t, 0.2, 0.6));
  const wash = carrier === "plate" ? "none" : sideWash(carrier, c.wash, a, left ? "left" : "right", vertical);
  const noteIn = cl((t - at[stop]) / 0.4) * (1 - out);
  const heading = (room: number, labelPx: number, titlePx: number, align: "left" | "right") => (
    <>
      <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${proFit(params.label, sub(labelPx), room, 0.6)}px ${SANS}`} style={{ marginBottom: 6, textAlign: align, ...depth(t, 0.2, 0, out) }} />
      {params.title && <div style={{ font: `600 ${proFit(params.title, Math.round(titlePx * titleK), room, 0.55)}px/1.25 ${titleFont(look)}`, textAlign: align, whiteSpace: "nowrap", ...depth(t, 0.3, 0, out) }}>{params.title}</div>}
    </>
  );
  const plateAt = (box: CSSProperties) => carrier === "plate" && (
    <div style={{ position: "absolute", transformStyle: "preserve-3d", ...box }}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>
  );

  if (layout === "stair") {
    // 台阶走向观众。自己按透视算屏幕位置,折线才接得上。第一级最远最小
    const W = vertical ? 900 : 590;
    const x0 = vertical ? 90 : left ? 72 : stage.w - W - 72;
    const top = vertical ? 320 : 200;
    const bottom = vertical ? 840 : 930;
    const scaleAt = (i: number) => (n > 1 ? 0.68 + (0.32 * i) / (n - 1) : 1);
    const yAt = (i: number) => top + ((i + 1) / n) * (bottom - top);
    const xAt = (i: number) => x0 + (1 - scaleAt(i)) * W * 0.5;
    const tread = (i: number) => W * scaleAt(i);
    // 折线:每级先竖着下来,再沿踏面走
    const path = rows.map((_, i) => {
      const sx = i === 0 ? xAt(0) : xAt(i);
      const py = i === 0 ? top : yAt(i - 1);
      return `${i === 0 ? "M" : "L"} ${f2(sx)} ${f2(py)} L ${f2(sx)} ${f2(yAt(i))}`;
    }).join(" ");
    const stepH = (bottom - top) / n;
    const len = cl((f + 1) / n);
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash}>
        {plateAt(vertical ? { left: 60, right: 60, top: 180, height: 700 } : { left: x0 - 10, width: W + 20, top: 110, height: 860 })}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transform: `translateZ(${f2(out * -300)}px) translateX(${f2(sway * 5)}px)` }}>
          <div style={{ position: "absolute", left: x0, width: W, top: vertical ? 180 : 106 }}>{heading(W, vertical ? 30 : 24, vertical ? 54 : 44, "left")}</div>
          <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
            <path d={path} fill="none" stroke={c.line} strokeWidth={2} opacity={f2(lineIn)} />
            <path d={path} fill="none" stroke={c.acc} strokeWidth={3.5} pathLength={1} strokeDasharray={`${f2(len * lineIn)} 1`} />
          </svg>
          {rows.map((r, i) => {
            const s = scaleAt(i);
            const y = yAt(i);
            const e = eOut(prog(t, 0.45 + i * 0.1, 0.55));
            const on = lit(i);
            const been = reached(i);
            const namePx = Math.min(sub(vertical ? 50 : 44) * s, stepH * 0.42);
            const roomW = tread(i) - 22;
            return (
              <div key={i} style={{ position: "absolute", left: xAt(i), width: tread(i), top: y - stepH, height: stepH, opacity: f2(e * (0.42 + 0.58 * Math.max(on, been * 0.72))), transform: `translateY(${f2((1 - e) * -16)}px)` }}>
                <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: on > 0.5 ? 3 : 1.5, background: on > 0.5 ? c.pop : c.line, transformOrigin: "0 50%", transform: `scaleX(${f2(e)})` }} />
                <div style={{ position: "absolute", left: 18, bottom: 8, right: 4, whiteSpace: "nowrap", display: "flex", alignItems: "baseline", gap: 14 }}>
                  <span style={{ font: `400 ${Math.round(namePx * 0.82)}px/1 ${NUM}`, fontVariantNumeric: "lining-nums", color: on > 0.5 ? c.pop : c.acc }}>{i + 1}</span>
                  <span>
                    <div style={{ font: `600 ${proFit(r.name, Math.round(namePx), roomW - namePx, 0.55)}px/1.15 ${titleFont(look)}` }}>{r.name}</div>
                    {r.desc && stepH >= 84 && <div style={{ font: `400 ${Math.max(vertical ? 28 : 22, proFit(r.desc, Math.round(sub(vertical ? 30 : 25) * s), roomW - namePx, 0.5))}px/1.2 ${SANS}`, color: c.sub, marginTop: 4 }}>{r.desc}</div>}
                  </span>
                </div>
              </div>
            );
          })}
          {params.note && <div style={{ position: "absolute", left: x0, width: W, top: bottom + 10, font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), W, 0.55)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(noteIn) }}>{params.note}</div>}
        </div>
      </ProField>
    );
  }

  if (layout === "column") {
    // 整张表都在:线沿左边走,当前这行前推,背后一个淡的大步号跟着换
    const W = vertical ? 900 : 560;
    const x = vertical ? 90 : left ? 72 : stage.w - W - 72;
    const headH = (params.title ? (vertical ? 76 : 62) : 0) + (params.label ? 40 : 0);
    const top = vertical ? 190 : Math.max(110, (stage.h - headH - n * Math.min(116, 640 / n)) / 2);
    const rowH = (vertical ? Math.min(120, 590 / n) : Math.min(116, 640 / n)) * Math.min(1.1, itemK);
    const listTop = top + headH + 16;
    const tilt = `rotateY(${f2((vertical ? 0 : left ? 14 : -14) + sway * (vertical ? 0.8 : 2.2))}deg) translateZ(${f2(out * -280)}px)`;
    const origin = `${left ? 0 : 100}% 50%`;
    const ghost = Math.round(f);
    const ghostK = Math.abs(f - ghost);
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1400} origin={`${left ? 12 : 88}% 50%`}>
        {plateAt({ left: x, top, width: W, height: headH + 16 + n * rowH + (params.note ? 40 : 0), transform: tilt, transformOrigin: origin })}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformOrigin: origin, transform: tilt }}>
          <div style={{ position: "absolute", left: x, width: W, top }}>{heading(W, vertical ? 30 : 24, vertical ? 56 : 44, "left")}</div>
          <div style={{ position: "absolute", right: stage.w - x - W, top: listTop + n * rowH - (vertical ? 190 : 170), font: `400 ${vertical ? 200 : 180}px/1 ${NUM}`, fontVariantNumeric: "lining-nums", color: c.pop, opacity: f2(0.16 * (1 - ghostK * 2) * cl((t - firstAt) / 0.4)), transform: `translateZ(-60px) translateY(${f2((f - ghost) * -40)}px)` }}>{two(ghost + 1)}</div>
          <div style={{ position: "absolute", left: x + 8, width: 1.5, top: listTop, height: n * rowH * lineIn, background: c.line }} />
          <div style={{ position: "absolute", left: x + 6.5, width: 4, top: listTop, height: (f + 0.5) * rowH * lineIn, background: c.acc }} />
          {rows.map((r, i) => {
            const on = lit(i);
            const been = reached(i);
            const e = eOut(prog(t, 0.45 + i * 0.09, 0.55));
            const room = W - 50;
            const fl = proFit(r.name, Math.round(sub(vertical ? 44 : 40) * (1 + on * 0.14)), room, 0.55);
            return (
              <div key={i} style={{ position: "absolute", left: x + 42, width: room, top: listTop + i * rowH, height: rowH, display: "flex", flexDirection: "column", justifyContent: "center", gap: 6, opacity: f2(e * (0.45 + 0.55 * Math.max(on, been * 0.7))), transform: `translateZ(${f2(on * 44)}px) translateX(${f2((1 - e) * -24)}px)` }}>
                <div style={{ position: "absolute", left: -38, top: "50%", width: 12, height: 12, marginTop: -6, borderRadius: "50%", background: been > 0.5 ? c.acc : `rgb(${c.wash})`, boxShadow: `inset 0 0 0 1.5px ${been > 0.5 ? c.acc : c.line}` }} />
                <div style={{ font: `${on > 0.5 ? 600 : 500} ${fl}px/1.15 ${titleFont(look)}`, whiteSpace: "nowrap" }}>{r.name}</div>
                {r.desc && <div style={{ font: `400 ${proFit(r.desc, sub(vertical ? 30 : 26), room, 0.55)}px/1.2 ${SANS}`, color: c.sub, whiteSpace: "nowrap" }}>{r.desc}</div>}
              </div>
            );
          })}
          {params.note && <div style={{ position: "absolute", left: x + 42, width: W - 42, top: listTop + n * rowH + 16, font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), W - 42, 0.55)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(noteIn) }}>{params.note}</div>}
        </div>
      </ProField>
    );
  }

  // 默认:线从画面上方垂下来,线尖不动,步骤往上走。一次只看清一步
  const lineX = vertical ? 96 : left ? 92 : stage.w - 92;
  const textRoom = vertical ? 860 : 520;
  const cy = vertical ? 500 : 530;
  const S = vertical ? 200 : 230;
  const topFade = vertical ? 300 : 210;
  const botFade = vertical ? 860 : 1000;
  const align = left ? "left" : "right";
  const place = (dx: number): CSSProperties => (left ? { left: lineX + dx } : { right: stage.w - lineX + dx });
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1300} origin={`${left ? 8 : 92}% ${cy}px`}>
      {plateAt(vertical ? { left: 60, right: 60, top: 180, height: 700 } : { [left ? "left" : "right"]: 60, width: 610, top: 70, height: 940 })}
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformOrigin: `${left ? 0 : 100}% ${cy}px`, transform: `rotateY(${f2((vertical ? 0 : left ? 10 : -10) + sway * (vertical ? 0.8 : 2))}deg) translateZ(${f2(out * -280)}px)` }}>
        <div style={{ position: "absolute", top: vertical ? 180 : 84, ...place(38), width: textRoom }}>{heading(textRoom, vertical ? 28 : 22, vertical ? 50 : 38, align)}</div>
        {/* 走过的是实线,线尖有一小横,像还在往下放 */}
        <div style={{ position: "absolute", left: lineX - 1.5, width: 3, top: 0, height: cy * lineIn, background: c.acc }} />
        <div style={{ position: "absolute", left: lineX - 9, width: 18, top: cy * lineIn - 1.5, height: 3, background: c.pop, opacity: f2(lineIn) }} />
        {rows.map((r, i) => {
          const d = i - f;
          const y = cy + d * S;
          const on = lit(i);
          const near = cl(1 - Math.abs(d));
          const fade = cl((y - topFade + 40) / 60) * cl((botFade - y) / 70);
          const e = cl((t - 0.45 - i * 0.05) / 0.4);
          const pxName = Math.round((vertical ? 46 + 30 * near : 36 + 36 * near) * titleK);
          const fl = proFlow(r.desc, textRoom, sub(vertical ? 34 : 30), 2, { strip: false, min: 0.6 });
          return (
            <div key={i} style={{ position: "absolute", top: y - 40, ...place(38), width: textRoom, textAlign: align, opacity: f2(fade * e * (0.32 + 0.68 * near)), transform: `translateZ(${f2(-Math.abs(d) * 150 + near * 30)}px)` }}>
              <div style={{ font: `400 ${sub(vertical ? 30 : 26)}px/1 ${NUM}`, fontVariantNumeric: "lining-nums", color: on > 0.5 ? c.pop : c.acc, marginBottom: 8 }}>{two(i + 1)}</div>
              <div style={{ font: `600 ${proFit(r.name, pxName, textRoom, 0.5)}px/1.2 ${titleFont(look)}`, whiteSpace: "nowrap" }}>{r.name}</div>
              {r.desc && (
                <div style={{ font: `400 ${fl.px}px/1.4 ${SANS}`, color: c.sub, marginTop: 8, opacity: f2(near) }}>
                  {fl.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
                </div>
              )}
            </div>
          );
        })}
        {params.note && <div style={{ position: "absolute", top: vertical ? 858 : 1010, ...place(38), width: textRoom, textAlign: align, font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), textRoom, 0.55)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(noteIn) }}>{params.note}</div>}
      </div>
    </ProField>
  );
}

export const proStepsDef: EffectDef<ProStepsParams> = {
  id: "pro-steps",
  fn: "steps",
  addedAt: "2026-11-01",
  name: "ProSteps",
  description: "编号步骤 · 竖线向下延伸,走到哪步亮哪步;可做线从画面外垂下、镜头跟着走,台阶由远及近,或整张步骤表",
  tags: ["生长描画", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "交易流程示例" },
  defaults: {
    side: "left",
    items: "看房签约,核对产权和限购条件|支付定金,写清违约责任|办理贷款,准备收入证明|过户缴税,本人到场核验|交房验收,结清物业水电",
    title: "",
    note: "",
    current: 0,
    label: "",
    stepSec: 0,
    times: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "线从画面外垂下", value: "drop" }, { label: "台阶由远及近", value: "stair" }, { label: "整张步骤表", value: "column" }]),
    SIDE_CONTROL,
    { key: "items", label: "步骤(步骤,说明 用 | 隔开,最多 7 步)", type: "textarea", rows: 5 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "current", label: "停在第几步(0 = 走完)", type: "range", min: 0, max: 7, step: 1 },
    { key: "stepSec", label: "每步几秒(0 = 按卡长平均分)", type: "range", min: 0, max: 15, step: 0.1, unit: "s" },
    { key: "times", label: "每步出现的秒(逗号分隔,可空)", type: "text" },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProSteps,
};

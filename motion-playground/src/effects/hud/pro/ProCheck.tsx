// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProField, ProLabel, ProPlate, SANS, SIDE_CONTROL, arcPath, cl, depth, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proEven, proEvenPx, proFit, proFlow, proItems, proPalette, sideWash, titleFont, usePro,
  type ProCommon, type ProSide, proTimes } from "./libraryKit";

export interface ProCheckParams extends ProCommon {
  side: ProSide;
  /** 约定内容:每行一条;标题、来源小字 */
  items: string;
  title: string;
  note: string;
  /** 这张卡自己的:小标题、每条几秒 */
  label: string;
  stepSec: number;
  times: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["tick", "pile", "thread"] as const;

/**
 * 逐项确认:勾号一笔画出,笔走到哪条,哪条定色。
 * 版式:一只巨大的勾,事项沿长笔画往上站 / 一次一个圆圈打勾,确认过的退进深处叠起来 / 一根线横穿胸前,每条在线上折出一个勾。
 */
function ProCheck({ params, playToken }: EffectProps<ProCheckParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-check", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const left = (params.side ?? "right") === "left" && !vertical;
  const sub = (px: number) => Math.round(px * itemK);
  const rows = proItems(params.items, 6).map((r) => r.filter(Boolean).join("，"));
  const n = Math.max(1, rows.length);
  const D = typeof params.__end === "number" ? Math.max(1, params.__end - (params.__start ?? 0)) : Infinity;
  const gap = Number(params.stepSec) > 0 ? Number(params.stepSec) : Number.isFinite(D) ? Math.min(1.8, Math.max(0.5, (D - 2.6) / n)) : 0.95;
  const when = proTimes(params.times, rows.length, (i) => 1 + i * gap + v.delay(i));
  const done = (i: number) => eOut(prog(t, when[i], 0.4));
  const lastAt = (when[n - 1] ?? 1) + 0.5;
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const wash = carrier === "plate" ? "none" : sideWash(carrier, c.wash, a, left ? "left" : "right", vertical);
  const land = f2(lastAt);
  const noteIn = cl((t - lastAt) / 0.4) * (1 - out);
  const heading = (room: number, labelPx: number, titlePx: number, align: "left" | "right" = "left") => (
    <>
      <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${proFit(params.label, sub(Math.max(labelPx, vertical ? 40 : 34)), room, 0.8)}px ${SANS}`} style={{ marginBottom: 6, textAlign: align, ...depth(t, 0.2, 0, out) }} />
      {params.title && <div style={{ font: `600 ${proFit(params.title, Math.round(titlePx * titleK), room, 0.55)}px/1.25 ${titleFont(look)}`, textAlign: align, whiteSpace: "nowrap", ...depth(t, 0.3, 0, out) }}>{params.title}</div>}
    </>
  );
  const plateAt = (box: CSSProperties) => carrier === "plate" && (
    <div style={{ position: "absolute", transformStyle: "preserve-3d", ...box }}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>
  );
  const noteNode = (room: number, style: CSSProperties) => params.note && (
    <div style={{ position: "absolute", font: `400 ${proFit(params.note, sub(vertical ? 30 : layout === "thread" ? 36 : 24), room, 0.55)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(noteIn), ...style }}>{params.note}</div>
  );
  const worldStyle = (rot: string, origin: string): CSSProperties => ({ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformOrigin: origin, transform: `${rot} translateZ(${f2(out * -300)}px)` });

  if (layout === "pile") {
    // 一次只确认一条:圆圈合上、勾画完,这条退进深处,摞在已确认的后面
    const cx = vertical ? 540 : left ? 340 : 1570;
    const cy = vertical ? 480 : 470;
    const r = vertical ? 76 : 88;
    const room = vertical ? 880 : 560;
    const textTop = cy + r + 34;
    const pileY = vertical ? 340 : 320;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1300} origin={`${f2((cx / stage.w) * 100)}% ${pileY}px`}>
        {plateAt(vertical ? { left: 60, right: 60, top: 170, height: 710 } : { left: cx - 300, width: 600, top: 90, height: 900 })}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={worldStyle(`rotateY(${f2((vertical ? 0 : left ? 8 : -8) + sway * (vertical ? 0.8 : 2))}deg)`, `${f2((cx / stage.w) * 100)}% 50%`)}>
          <div style={{ position: "absolute", left: cx - room / 2, width: room, top: vertical ? 170 : 92 }}>{heading(room, vertical ? 28 : 22, vertical ? 48 : 40, "left")}</div>
          {rows.map((text, i) => {
            const enter = eSoft(prog(t, when[i] - gap * 0.72, 0.5));
            const leave = i < n - 1 ? eInOut(prog(t, when[i + 1] - gap * 0.72, 0.5)) : 0;
            if (t < when[i] - gap * 0.72 - 0.05 && i > 0) return null;
            const passed = (when.filter((w) => t >= w - gap * 0.72 + 0.25).length - 1) - i; // 这条排在第几摞,0 是刚退下的
            const stack = Math.max(0, passed - 1);
            const fl = proFlow(text, room, sub(vertical ? 54 : 46), 3, { strip: false, min: 0.6 });
            const fade = i === 0 ? cl((t - when[0] + gap * 0.72) / 0.3) : cl(enter);
            const tickT = eInOut(prog(t, when[i] - 0.05, 0.42));
            const ring = eInOut(prog(t, when[i] - gap * 0.72, Math.max(0.35, gap * 0.6)));
            const backY = pileY - stack * (vertical ? 44 : 48);
            return (
              <div key={i} style={{ position: "absolute", left: cx - room / 2, width: room, top: 0, height: 0, transformStyle: "preserve-3d" }}>
                {/* 退下去之后只剩一行小字和小勾 */}
                {leave > 0 && (
                  <div style={{ position: "absolute", left: 0, width: room, top: backY, textAlign: "center", whiteSpace: "nowrap", font: `500 ${proFit(text, sub(vertical ? 42 : 38), room * 1.05, 0.5)}px ${titleFont(look)}`, color: c.sub, opacity: f2(leave * cl(0.66 - stack * 0.2)), transform: `translateZ(-60px) scale(${f2(0.86 - stack * 0.1)})` }}>
                    <span style={{ color: c.acc, marginRight: ".4em", font: `500 1em ${SANS}` }}>✓</span>{text}
                  </div>
                )}
                {leave < 1 && (
                  <div style={{ position: "absolute", left: 0, width: room, top: 0, opacity: f2(fade * (1 - leave) * (1 - leave)), transform: `translateZ(${f2((1 - enter) * -420 - leave * 300)}px) translateY(${f2(-leave * 120)}px)` }}>
                    <svg width={room} height={cy + r + 10} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
                      <circle cx={room / 2} cy={cy} r={r} fill="none" stroke={c.line} strokeWidth={2} />
                      {ring > 0 && <path d={arcPath(room / 2, cy, r, 0, Math.min(359.5, ring * 360))} fill="none" stroke={c.acc} strokeWidth={3} />}
                      <path d={`M ${room / 2 - r * 0.46} ${cy + r * 0.02} L ${room / 2 - r * 0.1} ${cy + r * 0.38} L ${room / 2 + r * 0.5} ${cy - r * 0.4}`} fill="none" stroke={c.pop} strokeWidth={6} pathLength={1} strokeDasharray={`${f2(tickT)} 1`} opacity={tickT > 0 ? 1 : 0} />
                    </svg>
                    <div style={{ position: "absolute", left: 0, width: room, top: textTop, textAlign: "center", font: `600 ${fl.px}px/1.3 ${titleFont(look)}`, color: `color-mix(in srgb,${c.ink} ${f2(62 + tickT * 38)}%,transparent)` }}>
                      {fl.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {noteNode(room, { left: cx - room / 2, width: room, textAlign: "center", top: vertical ? 850 : 985 })}
        </div>
      </ProField>
    );
  }

  if (layout === "thread") {
    // 一根线走过去,每条折出一个勾;竖版窄,折成两行
    const perRow = vertical ? (n > 3 ? Math.ceil(n / 2) : n) : n;
    const rowCount = Math.ceil(n / perRow);
    const x0 = vertical ? 60 : 90;
    const W = stage.w - x0 * 2;
    const y0s = Array.from({ length: rowCount }, (_, r) => (vertical ? (rowCount > 1 ? 410 + r * 250 : 480) : 850));
    const cell = W / perRow;
    const ruleIn = eOut(prog(t, 0.3, 0.8));
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? "none" : vertical ? wash : `linear-gradient(0deg,rgba(${c.wash},${f2(0.92 * a)}) 0%,rgba(${c.wash},${f2(0.82 * a)}) 24%,rgba(${c.wash},0) 34%)`} perspective={1500} origin="50% 85%">
        {plateAt(vertical ? { left: 40, right: 40, top: 170, height: 710 } : { left: 60, right: 60, top: 735, height: 310 })}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={worldStyle(`rotateX(${f2(vertical ? 0 : 5 + sway * 1)}deg) rotateY(${f2(sway * 1.2)}deg)`, "50% 85%")}>
          <div style={{ position: "absolute", left: x0, top: vertical ? 190 : 730, width: vertical ? W : 300 }}>{heading(vertical ? W : 300, vertical ? 28 : 20, vertical ? 50 : 32)}</div>
          {y0s.map((y0, r) => <div key={r} style={{ position: "absolute", left: x0, top: y0, width: W * ruleIn, height: 2, background: c.line }} />)}
          <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
            {rows.map((_, i) => {
              const mx = x0 + cell * ((i % perRow) + 0.5);
              const y0 = y0s[Math.floor(i / perRow)];
              const pen = eInOut(prog(t, when[i] - 0.15, 0.5));
              return <path key={i} d={`M ${f2(mx - 30)} ${y0 - 34} L ${f2(mx - 6)} ${y0 - 2} L ${f2(mx + 40)} ${y0 - 76}`} fill="none" stroke={c.pop} strokeWidth={6} pathLength={1} strokeDasharray={`${f2(pen)} 1`} opacity={pen > 0 ? 1 : 0} />;
            })}
          </svg>
          {rows.map((text, i) => {
            const r = Math.floor(i / perRow);
            const j = i % perRow;
            const px = Math.min(...rows.map((x) => proEvenPx(x, cell - 24, sub(vertical ? 32 : n > 4 ? 30 : 36), 2)));
            const fl = { lines: proEven(text, cell - 24, px), px };
            const on = done(i);
            return (
              <div key={i} style={{ position: "absolute", left: x0 + cell * j + 12, width: cell - 24, top: y0s[r] + 18, textAlign: "center", font: `${on > 0.5 ? 600 : 500} ${fl.px}px/1.3 ${titleFont(look)}`, color: on > 0.5 ? c.ink : c.sub, opacity: f2(cl((t - 0.4 - i * 0.06) / 0.4) * (0.45 + 0.55 * on)), transform: `translateZ(${f2(on * 24)}px) translateY(${f2((1 - on) * 6)}px)` }}>
                {fl.lines.map((l, q) => <div key={q} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
              </div>
            );
          })}
          {noteNode(vertical ? W : 440, vertical ? { left: x0, top: 852 } : { right: x0, top: 1004, width: 520, textAlign: "right" })}
        </div>
      </ProField>
    );
  }

  // 默认:一只大勾。先落短笔,再沿长笔往上,事项站在长笔右边,笔到哪条哪条定色
  const V = vertical ? { x: 170, y: 850 } : left ? { x: 110, y: 985 } : { x: 1330, y: 985 };
  const T = vertical ? { x: 520, y: 290 } : left ? { x: 320, y: 240 } : { x: 1540, y: 240 };
  const S = vertical ? { x: 96, y: 770 } : { x: V.x - 88, y: V.y - 96 };
  const rightEdge = vertical ? 1000 : left ? 650 : 1876;
  const L1 = Math.hypot(V.x - S.x, V.y - S.y);
  const L2 = Math.hypot(T.x - V.x, T.y - V.y);
  const us = rows.map((_, i) => (i + 0.5) / n);
  // 长笔进度:每条走到它那个位置,最后收到笔尖
  let g = 0;
  rows.forEach((_, i) => { g += eInOut(prog(t, when[i] - 0.42, 0.45)) * (us[i] - (us[i - 1] ?? 0)); });
  g += eOut(prog(t, lastAt - 0.1, 0.5)) * (1 - (us[n - 1] ?? 0));
  // 这几行字号统一:按最挤的那行定,不然越往上字越小
  const tickPx = Math.min((Math.abs(V.y - T.y) / n - 4) / 2.56, ...rows.map((text, i) => proEvenPx(text, rightEdge - (V.x + (T.x - V.x) * us[i]) - 40, sub(vertical ? 44 : 42), 2)));
  const shortIn = eInOut(prog(t, 0.3, 0.42));
  const pen = (shortIn * L1 + g * L2) / (L1 + L2);
  const path = `M ${S.x} ${S.y} L ${V.x} ${V.y} L ${T.x} ${T.y}`;
  const head = vertical ? { left: 90, top: 170, width: 900 } : left ? { left: 70, top: 96, width: 580 } : { right: 44, top: 96, width: 590 };
  const origin = `${left || vertical ? 0 : 100}% 60%`;
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1500} origin={`${left || vertical ? 12 : 88}% 60%`}>
      {plateAt(vertical ? { left: 60, right: 60, top: 160, height: 730 } : left ? { left: 40, width: 630, top: 80, height: 950 } : { right: 30, width: 660, top: 80, height: 950 })}
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={worldStyle(`rotateY(${f2((vertical ? 0 : left ? 7 : -7) + sway * (vertical ? 0.8 : 2))}deg) rotateX(${f2(sway * 0.6)}deg)`, origin)}>
        <div style={{ position: "absolute", ...head }}>{heading(head.width, vertical ? 28 : 22, vertical ? 50 : 42, !vertical && !left ? "right" : "left")}</div>
        <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transform: "translateZ(-40px)" }}>
          <path d={path} fill="none" stroke={c.line} strokeWidth={2} opacity={f2(cl((t - 0.15) / 0.4))} />
          <path d={path} fill="none" stroke={c.pop} strokeWidth={vertical ? 9 : 10} strokeLinejoin="miter" strokeLinecap="butt" pathLength={1} strokeDasharray={`${f2(pen)} 1`} />
        </svg>
        {rows.map((text, i) => {
          const y = V.y + (T.y - V.y) * us[i];
          const x = V.x + (T.x - V.x) * us[i];
          const textX = x + 40;
          const room = rightEdge - textX;
          const on = done(i);
          const fl = { lines: proEven(text, room, tickPx), px: tickPx };
          const e = eOut(prog(t, 0.45 + i * 0.07, 0.6));
          const lh = Math.round(fl.px * 1.28);
          return (
            <div key={i} style={{ position: "absolute", left: 0, top: 0, transformStyle: "preserve-3d", opacity: f2(e) }}>
              <div style={{ position: "absolute", left: x + 7, top: y - 1, width: 24 * on, height: 2, background: c.pop }} />
              <div style={{ position: "absolute", left: textX, top: y - (fl.lines.length * lh) / 2, width: room, font: `${on > 0.5 ? 600 : 500} ${fl.px}px/${lh}px ${titleFont(look)}`, color: on > 0.5 ? c.ink : c.sub, opacity: f2(0.42 + 0.58 * on), transform: `translateZ(${f2(on * 36 + (1 - e) * -200)}px)` }}>
                {fl.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
              </div>
            </div>
          );
        })}
        {noteNode(vertical ? 690 : 500, vertical ? { left: 300, top: 852 } : left ? { left: 150, top: 1020 } : { right: 44, top: 1020 })}
      </div>
    </ProField>
  );
}

export const proCheckDef: EffectDef<ProCheckParams> = {
  id: "pro-check",
  fn: "checklist",
  addedAt: "2026-11-01",
  name: "ProCheck",
  description: "逐项确认 · 勾号一笔画出,笔到哪条哪条定色;可做事项站在大勾长笔上、一次一个圆圈打勾再退进深处、一根线在胸前折出一个个勾",
  tags: ["生长描画", "逐条落位", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "签字前确认" },
  defaults: {
    side: "right",
    items: "主体资格已核对|条款逐条看过|付款节点写清楚|违约责任对等",
    title: "",
    note: "",
    label: "",
    stepSec: 0,
    times: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "站在大勾的长笔上", value: "tick" }, { label: "逐个打勾退进深处", value: "pile" }, { label: "一根线折出勾", value: "thread" }]),
    SIDE_CONTROL,
    { key: "items", label: "清单(用 | 隔开,最多 6 条)", type: "textarea", rows: 4 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "stepSec", label: "每条几秒(0 = 按卡长平均分)", type: "range", min: 0, max: 15, step: 0.1, unit: "s" },
    { key: "times", label: "每条出现的秒(逗号分隔,可空)", type: "text" },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProCheck,
};

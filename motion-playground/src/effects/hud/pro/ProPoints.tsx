// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  NUM, ProField, ProLabel, ProPlate, SANS, SIDE_CONTROL, cl, depth, eInOut, eOut, f2, prog, proControls, proDefaults, proFit, proFlow, proItems, proPalette, sideWash, titleFont, usePro,
  type ProCommon, type ProSide, proTimes } from "./libraryKit";

export interface ProPointsParams extends ProCommon {
  side: ProSide;
  /** 约定内容:每行 要点,说明;标题、来源小字 */
  items: string;
  title: string;
  note: string;
  /** 这张卡自己的:每条属于哪一类(用 | 隔开,和要点一一对应)、每条几秒 */
  cats: string;
  pageSec: number;
  times: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["hinge", "dolly", "bleed"] as const;

/**
 * 编号要点:大号数字依次换页,一次只看一条。
 * 版式:一本立着的册子,整页绕书脊翻走 / 数字一个排一个站在纵深里,镜头穿过去 / 超大空心数字被画面边切开,一个顶走一个。
 */
function ProPoints({ params, playToken }: EffectProps<ProPointsParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-points", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const left = (params.side ?? "right") === "left" && !vertical;
  const sub = (px: number) => Math.round(px * itemK);
  const rows = proItems(params.items, 6).map(([name, ...rest]) => ({ name, desc: rest.filter(Boolean).join("，") }));
  const cats = String(params.cats ?? "").split(/[|｜\n]/).map((s) => s.trim());
  const n = Math.max(1, rows.length);
  const D = typeof params.__end === "number" ? Math.max(1, params.__end - (params.__start ?? 0)) : Infinity;
  const gap = Number(params.pageSec) > 0 ? Number(params.pageSec) : Number.isFinite(D) ? Math.max(1, (D - 1.6) / n) : 2.2;
  const firstAt = 0.5 + v.delay(1);
  // f 是翻到第几页,翻的时候是小数
  const at = proTimes(params.times, n, (i) => firstAt + i * gap);
  let f = 0;
  for (let i = 1; i < n; i++) f += eInOut(prog(t, at[i] - 0.45, 0.8));
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const wash = carrier === "plate" ? "none" : sideWash(carrier, c.wash, a, left ? "left" : "right", vertical);
  const land = f2(at[n - 1] + 0.5);
  const firstIn = eOut(prog(t, 0.25, 0.7));
  const noteIn = cl((t - at[n - 1]) / 0.4) * (1 - out);
  const plateAt = (box: CSSProperties) => carrier === "plate" && (
    <div style={{ position: "absolute", transformStyle: "preserve-3d", ...box }}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>
  );
  const small = (i: number, room: number, style?: CSSProperties) => cats[i] ? (
    <ProLabel text={cats[i]} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${proFit(cats[i], sub(vertical ? 30 : 24), room, 0.6)}px ${SANS}`} style={style} />
  ) : null;
  const titleNode = (room: number, style: CSSProperties) => params.title && (
    <div style={{ position: "absolute", font: `500 ${proFit(params.title, Math.round((vertical ? 34 : 28) * titleK), room, 0.55)}px/1.25 ${titleFont(look)}`, color: c.sub, whiteSpace: "nowrap", ...depth(t, 0.25, 0, out), ...style }}>{params.title}</div>
  );
  const noteNode = (room: number, style: CSSProperties) => params.note && (
    <div style={{ position: "absolute", font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), room, 0.55)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(noteIn), ...style }}>{params.note}</div>
  );
  const textBlock = (r: { name: string; desc: string }, i: number, room: number, namePx: number, descPx: number, align: "left" | "right" | "center" = "left") => {
    const fn = proFlow(r.name, room, Math.round(namePx * titleK), 2, { strip: false, min: 0.55 });
    const fd = proFlow(r.desc, room, sub(descPx), 3, { strip: false, min: 0.6 });
    return (
      <div style={{ textAlign: align }}>
        {small(i, room, { marginBottom: 10 })}
        <div style={{ font: `600 ${fn.px}px/1.22 ${titleFont(look)}` }}>{fn.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>
        {r.desc && <div style={{ font: `400 ${fd.px}px/1.45 ${SANS}`, color: c.sub, marginTop: 12 }}>{fd.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>}
      </div>
    );
  };
  const digit = (i: number) => String(i + 1);

  if (layout === "dolly") {
    // 纵深里一排数字:当前的在面前,穿过去的放大淡出,没到的在远处等
    const cx = vertical ? 540 : left ? 340 : 1570;
    const cy = vertical ? 340 : 330;
    const room = vertical ? 860 : 570;
    const stepZ = 560;
    const numPx = vertical ? 300 : 360;
    const textTop = vertical ? 540 : 590;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1100} origin={`${f2(((cx + (vertical ? 0 : left ? 40 : -40)) / stage.w) * 100)}% ${cy - 40}px`}>
        {plateAt(vertical ? { left: 60, right: 60, top: 170, height: 720 } : { left: cx - 320, width: 640, top: 80, height: 940 })}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transform: `translateX(${f2(sway * 8)}px) translateZ(${f2(out * -300)}px)` }}>
          {titleNode(room, { left: cx - room / 2, width: room, textAlign: "center", top: vertical ? 176 : 80 })}
          {rows.map((_, i) => {
            const d = i - f;
            const z = -d * stepZ;
            const through = cl(-d * 2.2);
            const far = cl(d);
            const op = firstIn * (1 - through) * (d > 0 ? Math.max(0.14, 0.6 - 0.2 * d) + 0.4 * (1 - far) : 1);
            return op > 0.01 && d < 2.5 && (
              <div key={i} style={{ position: "absolute", left: cx - 300 + d * (left ? 270 : -270), width: 600, top: cy - numPx * 0.5 - d * 50, textAlign: "center", font: `400 ${numPx}px/1 ${NUM}`, fontVariantNumeric: "lining-nums", color: d > 0.5 ? c.pop : c.ink, opacity: f2(op), transform: `translateZ(${f2(z)}px)` }}>{digit(i)}</div>
            );
          })}
          {rows.map((r, i) => {
            const on = cl(1 - Math.abs(i - f) * 2.2);
            return on > 0.01 && (
              <div key={i} style={{ position: "absolute", left: cx - room / 2, width: room, top: textTop, opacity: f2(on * firstIn), transform: `translateY(${f2((i - f) * 40)}px) translateZ(${f2((1 - on) * -80)}px)` }}>
                {textBlock(r, i, room, vertical ? 60 : 56, vertical ? 34 : 32, "center")}
              </div>
            );
          })}
          {noteNode(room, { left: cx - room / 2, width: room, textAlign: "center", top: vertical ? 856 : 1020 })}
        </div>
      </ProField>
    );
  }

  if (layout === "bleed") {
    // 超大空心数字被画面边切开,一个把另一个顶走。字压在数字上,所以数字只留轮廓
    const numPx = vertical ? 900 : 1180;
    const H = stage.h;
    const textLeft = vertical ? 90 : left ? 60 : 1270;
    const room = vertical ? 800 : 600;
    const textTop = vertical ? 380 : 400;
    const slotY = vertical ? 80 : -60;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1500} origin={`${left ? 10 : 90}% 50%`}>
        {plateAt(vertical ? { left: 60, right: 60, top: 170, height: 720 } : left ? { left: 30, width: 640, top: 80, height: 920 } : { right: 30, width: 640, top: 80, height: 920 })}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformOrigin: `${left ? 0 : 100}% 50%`, transform: `rotateY(${f2((vertical ? 0 : left ? 9 : -9) + sway * (vertical ? 0.6 : 1.8))}deg) translateZ(${f2(out * -280)}px)` }}>
          <div style={{ position: "absolute", inset: 0, overflow: "hidden", ...(vertical ? { bottom: H - 890, top: 150 } : {}) }}>
            {rows.map((_, i) => {
              const d = i - f;
              if (Math.abs(d) >= 1) return null;
              const y = slotY - (vertical ? 150 : 0) + d * (vertical ? 760 : H) + (1 - firstIn) * (vertical ? 200 : 300);
              return (
                <div key={i} style={{ position: "absolute", top: y, ...(left ? { left: -numPx * 0.2 } : { right: vertical ? -numPx * 0.12 : -numPx * 0.2 }), font: `400 ${numPx}px/1 ${NUM}`, fontVariantNumeric: "lining-nums", color: "transparent", WebkitTextStroke: `2.5px ${c.pop}`, opacity: f2(firstIn * 0.75) }}>{digit(i)}</div>
              );
            })}
          </div>
          {titleNode(room, { left: textLeft, width: room, top: vertical ? 180 : 96, textAlign: left || vertical ? "left" : "left" })}
          {rows.map((r, i) => {
            const on = cl(1 - Math.abs(i - f) * 2.4);
            const shift = (i - f) * (left ? -60 : 60);
            return on > 0.01 && (
              <div key={i} style={{ position: "absolute", left: textLeft, width: room, top: textTop, opacity: f2(on * firstIn), transform: `translateX(${f2(shift)}px) translateZ(${f2(40 + (1 - on) * -60)}px)` }}>
                {textBlock(r, i, room, vertical ? 70 : 66, vertical ? 36 : 34)}
              </div>
            );
          })}
          {noteNode(room, { left: textLeft, top: vertical ? 856 : 1020 })}
        </div>
      </ProField>
    );
  }

  // 默认:立着的册子。书脊靠外,一页页绕书脊翻走,书脊旁留几道页边,看得出还剩几页
  const pageW = vertical ? 880 : 570;
  const pageH = vertical ? 680 : 830;
  const spineX = vertical ? 990 : left ? 60 : 1860;
  const top = vertical ? 190 : 130;
  const hingeRight = !left;
  const pageLeft = hingeRight ? spineX - pageW : spineX;
  const numPx = vertical ? 250 : 300;
  const inner = pageW - 50;
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1500} origin={`${hingeRight ? 94 : 6}% 50%`}>
      {plateAt({ left: pageLeft - 26, width: pageW + 52, top: top - 26, height: pageH + 52 })}
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformOrigin: `${hingeRight ? 100 : 0}% 50%`, transform: `rotateY(${f2((vertical ? 0 : hingeRight ? -8 : 8) + sway * (vertical ? 0.8 : 2))}deg) translateZ(${f2(out * -280)}px)` }}>
        {titleNode(pageW - 40, { ...(hingeRight ? { right: stage.w - spineX + 24 } : { left: spineX + 24 }), top: top - 54, width: pageW - 40, textAlign: hingeRight ? "right" : "left" })}
        <div style={{ position: "absolute", left: spineX - 1.5, width: 3, top, height: pageH * firstIn, background: c.acc }} />
        {/* 还没翻到的页边 */}
        {rows.map((_, i) => {
          const left2 = i - f;
          if (left2 <= 0.5) return null;
          return <div key={`e${i}`} style={{ position: "absolute", left: spineX + (hingeRight ? -1 : 1) * (10 + (i - Math.ceil(f) - 1) * 10), width: 1.5, top: top + 16, height: (pageH - 32) * firstIn, background: c.line }} />;
        })}
        {rows.map((r, i) => {
          const d = i - f;
          if (d > 0.999 || d <= -0.999) return null;
          // 走的这页绕书脊转开,来的这页从背后摆正
          const leaving = d < 0;
          const angle = leaving ? -d * 100 : d * -18;
          const op = (leaving ? cl(1 + d * 1.5) : cl(1 - d * 1.2)) * firstIn;
          const z = leaving ? 0 : -d * 120;
          return (
            <div key={i} style={{ position: "absolute", left: pageLeft, width: pageW, top, height: pageH, opacity: f2(op), transformOrigin: hingeRight ? "100% 50%" : "0% 50%", transform: `translateZ(${f2(z)}px) rotateY(${f2((hingeRight ? 1 : -1) * angle)}deg)`, boxSizing: "border-box", padding: hingeRight ? "0 34px 0 0" : "0 0 0 34px", display: "flex", flexDirection: "column", textAlign: hingeRight ? "right" : "left" }}>
              <div style={{ font: `400 ${numPx}px/1 ${NUM}`, fontVariantNumeric: "lining-nums", color: c.pop, marginTop: vertical ? 0 : 70, height: Math.round(numPx * (vertical ? 0.98 : 1)) }}>{digit(i)}</div>
              <div style={{ width: 90 * cl(1 - Math.abs(d) * 2), height: 2, background: c.ink, margin: hingeRight ? "14px 0 24px auto" : "14px auto 24px 0" }} />
              {textBlock(r, i, inner, vertical ? 64 : 62, vertical ? 36 : 34, hingeRight ? "right" : "left")}
            </div>
          );
        })}
        {noteNode(pageW - 40, { ...(hingeRight ? { right: stage.w - spineX + 24 } : { left: spineX + 24 }), width: pageW - 40, textAlign: hingeRight ? "right" : "left", top: top + pageH + 14 })}
      </div>
    </ProField>
  );
}

export const proPointsDef: EffectDef<ProPointsParams> = {
  id: "pro-points",
  fn: "points",
  addedAt: "2026-11-01",
  name: "ProPoints",
  description: "编号要点 · 大号数字依次换页,一次只看一条;可做绕书脊翻页的册子、镜头穿过一排数字、被画面边切开的超大空心数字",
  tags: ["3D 浮屏", "逐条落位"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "看合同抓三点" },
  defaults: {
    side: "right",
    items: "先看主体,合同是谁签的，有没有权限|再看内容,关键条款写清楚没有|最后看期限,什么时候到期，能不能续",
    title: "",
    note: "",
    cats: "",
    pageSec: 0,
    times: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "绕书脊翻页", value: "hinge" }, { label: "穿过一排数字", value: "dolly" }, { label: "画面边切开的大数字", value: "bleed" }]),
    SIDE_CONTROL,
    { key: "items", label: "要点(要点,说明 用 | 隔开,最多 6 条)", type: "textarea", rows: 4 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "cats", label: "分类(可空,用 | 隔开,和要点一一对应)", type: "text" },
    { key: "pageSec", label: "每条几秒(0 = 按卡长平均分)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "times", label: "每条出现的秒(逗号分隔,可空)", type: "text" },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProPoints,
};

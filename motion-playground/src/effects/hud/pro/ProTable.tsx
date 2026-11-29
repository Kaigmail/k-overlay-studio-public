// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  NUM, ProField, ProLabel, ProPlate, SANS, SIDE_CONTROL, cl, depth, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proFit, proPalette, sideWash, titleFont, usePro,
  type ProCommon, type ProSide, proNumbers,
} from "./libraryKit";

export interface ProTableParams extends ProCommon {
  side: ProSide;
  /** 约定内容:每行 名称,数值;标题、单位、来源小字 */
  items: string;
  title: string;
  unit: string;
  note: string;
  /** 这张卡自己的:小标题、第几秒换到正确名次(0 = 自动) */
  label: string;
  head?: string;
  sortAt: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["sheet", "recede", "corner"] as const;

/**
 * 名次表:一张真的表。先按念到的顺序填好,再换行:往上走的那行抬到前面越过别人,往下走的沉到后面让路,名次号最后才换上。
 * 版式:斜立在人一侧的表 / 躺向远处的表,第一名离观众最近 / 缩在画面上角的小表。
 */
function ProTable({ params, playToken }: EffectProps<ProTableParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-table", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "left";
  const left = side === "left" || vertical;
  const sub = (px: number) => Math.round(px * itemK);
  const rows = proNumbers(params.items, 6, { how: "sum" }).rows;
  const n = Math.max(1, rows.length);
  const order = rows.map((_, i) => i).sort((a, b) => rows[b].value - rows[a].value || a - b);
  const rankOf = rows.map((_, i) => order.indexOf(i));
  const when = rows.map((_, i) => 0.6 + i * 0.24 + v.delay(i));
  const sortAt = Number(params.sortAt) > 0 ? Number(params.sortAt) : (when[n - 1] ?? 0.6) + 0.95;
  const moved = (i: number) => prog(t, sortAt + Math.abs(rankOf[i] - i) * 0.05, 0.95);
  const pos = (i: number) => i + (rankOf[i] - i) * eSoft(moved(i));
  // 往上走的抬起来、往下走的沉下去,只在换行途中
  const swap = (i: number) => Math.sin(moved(i) * Math.PI) * Math.sign(i - rankOf[i]);
  const sorted = eInOut(prog(t, sortAt + 0.6, 0.45));
  const rowIn = (i: number) => eOut(prog(t, when[i], 0.6));
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const land = f2(sortAt + 1.2);
  const wash = carrier === "plate" ? "none" : sideWash(carrier, c.wash, a, left ? "left" : "right", vertical);

  const text = (i: number) => rows[i].text(rowIn(i));
  /** 一行:名次 | 名称 | 数值。名次先是一个点,排好才换成数字 */
  const cells = (i: number, w: number, noPx: number, namePx: number, valPx: number, gapL: number) => {
    const r = rows[i];
    const top = rankOf[i] === 0;
    const noW = noPx * 1.4;
    const valText = text(i);
    const fullVal = r.text();
    const valRoom = w * 0.34;
    const vPx = proFit(fullVal, valPx, valRoom, 0.55);
    const color = sorted > 0.5 && top ? c.pop : c.sub;
    return (
      <>
        <div style={{ position: "absolute", left: gapL, top: 0, bottom: 0, width: noW, display: "flex", alignItems: "center", font: `400 ${noPx}px/1 ${NUM}`, fontVariantNumeric: "lining-nums", color: top ? c.pop : c.acc }}>
          <span style={{ position: "absolute", opacity: f2(1 - sorted), color: c.line }}>·</span>
          <span style={{ opacity: f2(sorted) }}>{rankOf[i] + 1}</span>
        </div>
        <div style={{ position: "absolute", left: gapL + noW, top: 0, bottom: 0, display: "flex", alignItems: "center", font: `${top ? 500 : 400} ${proFit(r.name, namePx, w - gapL * 2 - noW - valRoom - 12, 0.5)}px/1 ${SANS}`, color: sorted > 0.5 && top ? c.ink : c.sub, whiteSpace: "nowrap" }}>{r.name}</div>
        <div style={{ position: "absolute", right: gapL, top: 0, bottom: 0, display: "flex", alignItems: "center", font: `400 ${vPx}px/1 ${NUM}`, fontVariantNumeric: "lining-nums tabular-nums", color, whiteSpace: "nowrap" }}>{valText}</div>
      </>
    );
  };
  const heading = (room: number, labelPx: number, titlePx: number, align: "left" | "right") => (
    <>
      <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${proFit(params.label, sub(labelPx), room, 0.6)}px ${SANS}`} style={{ marginBottom: 8, textAlign: align, ...depth(t, 0.2, 0, out) }} />
      {params.title && <div style={{ font: `600 ${proFit(params.title, Math.round(titlePx * titleK), room, 0.55)}px/1.25 ${titleFont(look)}`, textAlign: align, whiteSpace: "nowrap", ...depth(t, 0.3, 0, out) }}>{params.title}</div>}
    </>
  );
  const noteAt = (room: number, px: number, style: CSSProperties) => params.note && (
    <div style={{ position: "absolute", font: `400 ${proFit(params.note, sub(px), room, 0.6)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(sorted * (1 - out)), ...style }}>{params.note}</div>
  );
  const plateAt = (box: CSSProperties) => carrier === "plate" && (
    <div style={{ position: "absolute", transformStyle: "preserve-3d", ...box }}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>
  );

  if (layout === "recede") {
    // 表躺向远处:所有行站在同一条线上,只改前后距离,第一名最近最大。换名次就是在景深里穿行
    const W = vertical ? 860 : 600;
    const x = vertical ? 110 : left ? 70 : stage.w - W - 70;
    const baseY = vertical ? 800 : 900;
    const vy = vertical ? 200 : 110;
    const P = 1300;
    const stepZ = 180;
    const rowH = vertical ? 96 : 92;
    const cx = x + W / 2 + sway * 26;
    const farY = vy + (baseY - vy) * (P / (P + (n - 1) * stepZ));
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={P} origin={`${f2(cx)}px ${vy}px`}>
        {plateAt({ left: x, top: Math.max(vertical ? 180 : 96, farY - rowH / 2 - (vertical ? 96 : 90) - (params.label ? 38 : 0)), width: W, bottom: stage.h - baseY - rowH / 2 - (params.note ? 40 : 0) })}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, transform: `translateZ(${f2(out * -320)}px)` }}>
          <div style={{ position: "absolute", left: x, top: Math.max(vertical ? 180 : 96, farY - rowH / 2 - (vertical ? 96 : 90) - (params.label ? 38 : 0)), width: W }}>{heading(W, vertical ? 30 : 24, vertical ? 56 : 44, "left")}</div>
          {rows.map((_, i) => {
            const z = -pos(i) * stepZ + swap(i) * 80;
            const e = rowIn(i);
            return (
              <div key={i} style={{ position: "absolute", left: x, top: baseY - rowH / 2, width: W, height: rowH, transform: `translateZ(${f2(z - (1 - e) * 240)}px)`, opacity: f2(cl((t - when[i]) / 0.3) * (1 - out)) }}>
                <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: rankOf[i] === 0 ? 3 : 1.5, background: rankOf[i] === 0 ? c.pop : c.line, transformOrigin: "0 50%", transform: `scaleX(${f2(e)})` }} />
                {cells(i, W, sub(vertical ? 54 : 50), sub(vertical ? 46 : 42), sub(vertical ? 60 : 54), 6)}
              </div>
            );
          })}
          {noteAt(W, vertical ? 34 : 28, { left: x, top: baseY + rowH / 2 + 12 })}
        </div>
      </ProField>
    );
  }

  if (layout === "corner") {
    // 缩在上角的小表:人完全露出来,像报纸角上的一张数据
    const W = vertical ? 680 : 540;
    const rowH = (vertical ? 66 : 62) * itemK;
    const x = left ? (vertical ? 90 : 70) : stage.w - W - 70;
    const y = vertical ? 180 : 74;
    const glow = `radial-gradient(ellipse ${vertical ? 1000 : 840}px ${(n + 2) * rowH + 300}px at ${left ? "0%" : "100%"} 0%,rgba(${c.wash},${f2((carrier === "fog" ? 0.96 : 0.88) * a)}) 0%,rgba(${c.wash},${f2(0.7 * a)}) 52%,rgba(${c.wash},0) 100%)`;
    const headH = (params.title ? (vertical ? 62 : 54) : 0) + (params.label ? 40 : 0);
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? "none" : glow} perspective={1500} origin={`${left ? 15 : 85}% 10%`}>
        {plateAt({ left: x, top: y, width: W, height: headH + n * rowH + (params.note ? 44 : 8) })}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: x, top: y, width: W, color: c.ink, transformOrigin: `${left ? 0 : 100}% 0%`, transform: `rotateX(${f2(-3 + sway * 1.4)}deg) rotateY(${f2((left ? 6 : -6) + sway * 2)}deg) translateZ(${f2(out * -260)}px)` }}>
          {heading(W, vertical ? 34 : 24, vertical ? 44 : 38, "left")}
          <div style={{ position: "relative", height: n * rowH, marginTop: 8, transformStyle: "preserve-3d" }}>
            <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 2, background: c.acc, transformOrigin: "0 50%", transform: `scaleX(${f2(eOut(prog(t, 0.3, 0.7)))})`, opacity: f2(1 - out) }} />
            {rows.map((_, i) => {
              const e = rowIn(i);
              return (
                <div key={i} style={{ position: "absolute", left: 0, right: 0, top: pos(i) * rowH, height: rowH, background: rankOf[i] === 0 ? `color-mix(in srgb,${c.acc} ${f2(22 * sorted)}%,transparent)` : undefined, transform: `translateZ(${f2(swap(i) * 60)}px)`, opacity: f2(e * (1 - out)) }}>
                  <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 1, background: c.line }} />
                  {cells(i, W, sub(vertical ? 34 : 30), sub(vertical ? 34 : 32), sub(vertical ? 40 : 38), 8)}
                </div>
              );
            })}
          </div>
          {params.note && <div style={{ font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), W, 0.6)}px ${SANS}`, color: c.sub, marginTop: 10, whiteSpace: "nowrap", opacity: f2(sorted * (1 - out)) }}>{params.note}</div>}
        </div>
      </ProField>
    );
  }

  // 默认:一张斜立的表,竖向两根分隔线和横线都是先画好的,数字才填进去
  const W = vertical ? 900 : 570;
  const headH = (params.title ? (vertical ? 76 : 66) : 0) + (params.label ? 44 : 0);
  // 竖版不能碰到 y≈880 以下的人脸
  const rowH = vertical ? Math.min(96 * itemK, (880 - 190 - headH - 56 - (params.note ? 40 : 0)) / n) : Math.min(92, 500 / n) * itemK;
  const total = headH + 46 + n * rowH + (params.note ? 40 : 0);
  const x = vertical ? 90 : left ? 72 : stage.w - W - 72;
  const y = vertical ? 190 : Math.max(120, (stage.h - total) / 2);
  const noCol = sub(vertical ? 80 : 66);
  const lineIn = eOut(prog(t, 0.3, 0.8));
  const tilt = `translateX(${f2((left ? -out : out) * 100)}px) rotateY(${f2((vertical ? 0 : left ? 15 : -15) + sway * (vertical ? 1 : 2.4))}deg)`;
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1400} origin={`${left ? 15 : 85}% 50%`}>
      {plateAt({ left: x, top: y, width: W, height: total, transform: tilt, transformOrigin: `${left ? 0 : 100}% 50%` })}
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: x, top: y, width: W, color: c.ink, transformOrigin: `${left ? 0 : 100}% 50%`, transform: tilt }}>
        {heading(W, vertical ? 36 : 26, vertical ? 58 : 56, "left")}
        <div style={{ position: "relative", height: 46, marginTop: 10, font: `400 ${sub(vertical ? 30 : 24)}px/46px ${SANS}`, color: c.acc, opacity: f2(lineIn * (1 - out)) }}>
          {params.head && <span style={{ position: "absolute", left: 8 }}>{params.head}</span>}
          {params.unit && <span style={{ position: "absolute", right: 8 }}>{params.unit}</span>}
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 2, background: c.acc, transformOrigin: "0 50%", transform: `scaleX(${f2(lineIn)})` }} />
        </div>
        <div style={{ position: "relative", height: n * rowH, transformStyle: "preserve-3d" }}>
          {/* 这一条底色跟着第一名,排好才显出来 */}
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: rowH, background: `color-mix(in srgb,${c.acc} 20%,transparent)`, opacity: f2(sorted * (1 - out)) }} />
          {rows.map((_, i) => <div key={i} style={{ position: "absolute", left: 0, right: 0, top: (i + 1) * rowH - 1, height: 1, background: c.line, transformOrigin: "0 50%", transform: `scaleX(${f2(lineIn)})`, opacity: f2(1 - out) }} />)}
          <div style={{ position: "absolute", top: 0, bottom: 0, left: noCol, width: 1, background: c.line, transformOrigin: "50% 0", transform: `scaleY(${f2(lineIn)})`, opacity: f2(1 - out) }} />
          {rows.map((_, i) => (
            <div key={i} style={{ position: "absolute", left: 0, right: 0, top: pos(i) * rowH, height: rowH, transform: `translateZ(${f2(swap(i) * 90 + (1 - rowIn(i)) * -160)}px)`, opacity: f2(cl((t - when[i]) / 0.3) * (1 - out)) }}>
              {cells(i, W, sub(vertical ? 46 : 42), sub(vertical ? 40 : 38), sub(vertical ? 56 : 54), 10)}
            </div>
          ))}
        </div>
        {noteAt(W, vertical ? 36 : 24, { position: "relative", marginTop: 12 })}
      </div>
    </ProField>
  );
}

export const proTableDef: EffectDef<ProTableParams> = {
  id: "pro-table",
  fn: "rank",
  addedAt: "2026-11-01",
  name: "ProTable",
  description: "名次表 · 一张真的表,先按念到的顺序填好,再换行,往上走的行抬到前面越过别人;可做斜立表、躺向远处的表、上角小表",
  tags: ["生长描画", "滚动计数", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { head: "名次", title: "谁排第一", note: "示例数据，请换成你的真实数字和来源" },
  defaults: {
    side: "right",
    items: "第一项,46|第二项,82|第三项,31|第四项,64",
    title: "",
    head: "",
    unit: "",
    note: "",
    label: "",
    sortAt: 0,
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "斜立的表", value: "sheet" }, { label: "躺向远处的表", value: "recede" }, { label: "上角小表", value: "corner" }]),
    SIDE_CONTROL,
    { key: "items", label: "数据(名称,数值 用 | 隔开,最多 6 项,按念到的顺序写)", type: "textarea", rows: 4 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    { key: "head", label: "名次这一列的表头(可空)", type: "text" },
    { key: "sortAt", label: "第几秒换到正确名次(0 = 自动)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProTable,
};

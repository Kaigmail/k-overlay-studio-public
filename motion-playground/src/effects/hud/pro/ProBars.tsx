// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { stageGeom, stageRatio } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  NUM, ProField, ProLabel, ProPlate, SANS, SIDE_CONTROL, cl, depth, eInOut, eOut, f2, prog, proControls, proDefaults, proFit, proPalette, sideWash, titleFont, usePro,
  type ProCommon, type ProSide, proNumbers,
} from "./kit";

export interface ProBarsParams extends ProCommon {
  side: ProSide;
  /** 约定内容:每行 标签,数值(按时间先后);标题、单位、来源小字 */
  items: string;
  title: string;
  unit: string;
  note: string;
  /** 这张卡自己的:小标题、数值要不要累加(留空 = 看标题说没说累计) */
  label: string;
  sum: "" | "on" | "off" | boolean;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["stair", "colonnade", "stack"] as const;

/** 价格这类走势值不能相加,所以默认不加;标题或小标题明说累计、合计、总额才加。手动选的优先 */
export function barsSum(p: { sum?: unknown; title?: unknown; label?: unknown }) {
  if (p.sum === true || p.sum === "on") return true;
  if (p.sum === false || p.sum === "off") return false;
  return /累计|累积|合计|总计|总额|总共|一共|加起来/.test(`${p.title ?? ""}${p.label ?? ""}`);
}

/**
 * 累计柱:先划一根细线,每年的柱子从线上长出来。合计数字跟着每根柱子往上涨,念到最后才是总数。
 * 版式:每根接着上一根的顶往上走的阶梯 / 一排柱子由远及近,最新的最近 / 一根柱子贴在画面边,每年从底下顶进一段,合计数字骑在柱顶。
 */
function ProBars({ params, playToken }: EffectProps<ProBarsParams>) {
  const geom = stageGeom();
  const stage = { w: geom.sw, h: geom.sh };
  const vertical = stageRatio(geom) === "v";
  const k = usePro(params, "pro-bars", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, v, titleK, itemK } = k;
  const wantSum = barsSum(params);
  const { rows, same } = proNumbers(params.items, 8, { how: wantSum ? "sum" : "last" });
  const hasNegative = rows.some((row) => row.value < 0);
  const sum = wantSum && same && !hasNegative; // 累积阶梯只用于同口径的非负数。
  // 一根柱子叠起来本身就是相加,不累加时换成一排柱
  const layout = k.layout === "stack" && !sum ? "colonnade" : k.layout;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const left = side === "left" && !vertical;
  const sub = (px: number) => Math.round(px * itemK);
  const ownUnit = same && rows[0]?.own ? (rows[0].num?.percent ? "%" : rows[0].num?.unit ?? "") : "";
  const unitText = params.unit || ownUnit;
  const n = Math.max(1, rows.length);
  const dec = Math.max(0, ...rows.map((r) => r.dec));
  let run = 0;
  const parts = rows.map((r) => { const from = run; run += r.value; return { ...r, from, to: run }; });
  const total = Math.max(0.001, run);
  const max = sum ? total : Math.max(0.001, ...rows.map((r) => Math.abs(r.value)));
  const when = rows.map((_, i) => 0.7 + i * Math.min(0.6, 3 / n) + v.delay(i));
  const grow = (i: number) => eOut(prog(t, when[i], 0.65));
  const live = parts.reduce((acc, p, i) => acc + p.value * grow(i), 0);
  const latest = parts.reduce((acc, p, i) => (t >= when[i] ? p.value * grow(i) : acc), 0);
  const landed = (when[n - 1] ?? 0.7) + 0.7;
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const lineIn = eOut(prog(t, 0.25, 0.7));
  const land = f2(landed + 0.4);
  const wash = carrier === "plate" ? "none" : sideWash(carrier, c.wash, a, left ? "left" : "right", vertical);
  const num = (x: number) => x.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const bigTotal = (px: number, room: number, style: CSSProperties = {}) => {
    if (!same) return null; // 单位不一样的数凑不出一个总数字
    const shown = num(sum ? live : latest);
    const fit = proFit(num(sum ? total : max) + unitText, px, room, 0.5);
    return (
      <div style={{ font: `400 ${fit}px/1 ${NUM}`, fontVariantNumeric: "lining-nums tabular-nums", color: c.ink, whiteSpace: "nowrap", ...style }}>
        {shown}{unitText && <span style={{ font: `400 ${Math.round(fit * 0.42)}px ${SANS}`, marginLeft: "0.2em" }}>{unitText}</span>}
      </div>
    );
  };
  const heading = (room: number, labelPx: number, titlePx: number, align: "left" | "right") => (
    <>
      <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${proFit(params.label, sub(labelPx), room, 0.6)}px ${SANS}`} style={{ marginBottom: 6, textAlign: align, ...depth(t, 0.2, 0, out) }} />
      {params.title && <div style={{ font: `600 ${proFit(params.title, Math.round(titlePx * titleK), room, 0.55)}px/1.25 ${titleFont(look)}`, textAlign: align, whiteSpace: "nowrap", ...depth(t, 0.3, 0, out) }}>{params.title}</div>}
    </>
  );
  const noteNode = (room: number, px: number, style: CSSProperties) => params.note && (
    <div style={{ position: "absolute", font: `400 ${proFit(params.note, sub(px), room, 0.55)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(cl((t - landed) / 0.4) * (1 - out)), ...style }}>{params.note}</div>
  );
  const plateAt = (box: CSSProperties) => carrier === "plate" && (
    <div style={{ position: "absolute", transformStyle: "preserve-3d", ...box }}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>
  );

  if (layout === "colonnade") {
    // 柱子由远及近:这里自己按透视算屏幕位置,才能让地线、柱子、小字都对得上。镜头漂移时灭点跟着动,远近错动就是景深
    const X = vertical ? 930 : left ? 110 : stage.w - 150;
    const Y = vertical ? 815 : 960;
    const vx = (vertical ? 80 : left ? stage.w - 860 : 860) + sway * 60;
    const vy = vertical ? 460 : 500;
    const barW = vertical ? 96 : 108;
    const H = hasNegative ? 58 : vertical ? 400 : 560;
    const sAt = (i: number) => (n > 1 ? 0.5 + (0.5 * i) / (n - 1) : 1); // 最后一根最近
    const at = (s: number) => ({ x: vx + (X - vx) * s, y: vy + (Y - vy) * s });
    const near = at(1), far = at(0.5);
    const spacing = n === 1 ? barW : Math.abs(near.x - far.x) / (n - 1);
    const head = vertical ? { left: 90, top: 180, width: 700 } : left ? { left: 70, top: 110, width: 560 } : { right: 70, top: 110, width: 560 };
    return (
      <ProField vars={offsetVars(params)} land={land} wash={wash} left={left}>
        {plateAt(vertical ? { left: 60, right: 60, top: 180, height: 690 } : left ? { left: 60, width: 590, top: 120, height: 890 } : { right: 60, width: 590, top: 120, height: 890 })}
        <div className="pro-world" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transform: `translateZ(${f2(out * -300)}px)` }}>
          <div style={{ position: "absolute", ...head, textAlign: !vertical && !left ? "right" : "left" }}>
            {heading(head.width, vertical ? 30 : 24, vertical ? 54 : 44, !vertical && !left ? "right" : "left")}
            {bigTotal(vertical ? 96 : 90, head.width, { marginTop: 8, opacity: f2(cl((t - when[0]) / 0.3)) })}
          </div>
          <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
            <line x1={far.x + (near.x - far.x) * (1 - lineIn)} y1={far.y + (near.y - far.y) * (1 - lineIn)} x2={near.x} y2={near.y} stroke={c.acc} strokeWidth={2} />
          </svg>
          {parts.map((p, i) => {
            const s = sAt(i);
            const g = at(s);
            const e = grow(i);
            const h = Math.abs(sum ? p.to : p.value) / max * H * s * e;
            const w = barW * s;
            const newest = i === n - 1 || t < (when[i + 1] ?? Infinity);
            const fx = g.x - w / 2;
            const on = t >= when[i];
            return (
              <div key={i} style={{ opacity: f2(on ? 1 : 0) }}>
                <div style={{ position: "absolute", left: fx, top: p.value < 0 ? g.y : g.y - h, width: w, height: h, background: `color-mix(in srgb,${c.acc} ${newest ? 42 : 20}%,transparent)`, boxShadow: `inset 0 ${newest ? 4 : 2}px 0 ${newest ? c.pop : c.acc}` }} />
                <div style={{ position: "absolute", left: g.x - spacing, width: spacing * 2, top: g.y - h - 10 - Math.round(44 * s), textAlign: "center", font: `400 ${Math.max(vertical ? 28 : 22, proFit(num(p.to), Math.round((newest ? 46 : 36) * s * itemK), spacing * 1.6, 0.6))}px/1.2 ${NUM}`, fontVariantNumeric: "lining-nums tabular-nums", color: newest ? c.pop : c.sub, opacity: f2(cl((t - when[i]) / 0.3)) }}>
                  {sum ? num(p.from + p.value * e) : p.text(e)}
                </div>
                <div style={{ position: "absolute", left: g.x - Math.max(spacing, w) / 2, width: Math.max(spacing, w), top: g.y + (hasNegative ? H : 30) * s + 4, textAlign: "center", font: `400 ${Math.max(vertical ? 28 : 22, proFit(p.name, Math.round((vertical ? 26 : 24) * s * itemK), Math.max(spacing, w) - 4, 0.6))}px/1.2 ${SANS}`, color: c.sub, whiteSpace: "nowrap" }}>{p.name}</div>
              </div>
            );
          })}
          {noteNode(vertical ? 900 : 560, vertical ? 30 : 24, vertical ? { left: 90, top: hasNegative ? 903 : 867 } : left ? { left: 70, top: 1043 } : { right: 70, top: 1012 })}
        </div>
      </ProField>
    );
  }

  if (layout === "stack") {
    // 一根柱子贴画面边:每年从底下顶进一段,整根往上长,合计骑在柱顶一起走
    const H = vertical ? 520 : 690;
    const base = vertical ? 860 : 1000;
    const colW = vertical ? 190 : 170;
    const colX = vertical ? 90 : left ? 70 : stage.w - colW - 70;
    const inner = vertical ? 900 - colW - 30 : 400;
    const textX = vertical ? colX + colW + 30 : left ? colX + colW + 26 : colX - 26 - inner;
    const align = !vertical && !left ? "right" : "left";
    const hNow = parts.reduce((acc, p, i) => acc + (p.value / total) * H * grow(i), 0);
    const rowOf = vertical ? 66 : 62;
    // 名字对准各自那一段,段太薄就顺延开
    const midAt = (i: number) => (parts[i].from + parts[i].value / 2) / total * H;
    const ys: number[] = [];
    for (let i = 0; i < n; i++) ys[i] = Math.max(midAt(i), (ys[i - 1] ?? -rowOf) + rowOf);
    const over = (ys[n - 1] ?? 0) + rowOf / 2 - H;
    if (over > 0) for (let i = n - 1, cap = H - rowOf / 2; i >= 0; i--, cap -= rowOf) ys[i] = Math.min(ys[i], cap);
    return (
      <ProField vars={offsetVars(params)} land={land} wash={wash} left={left} perspective={1400} origin={`${left || vertical ? 10 : 90}% 60%`}>
        {plateAt(vertical ? { left: 60, right: 60, top: 180, height: 700 } : { [left ? "left" : "right"]: 60, width: 640, top: 96, height: 930 })}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformOrigin: `${left || vertical ? 0 : 100}% 60%`, transform: `rotateY(${f2((vertical ? 0 : left ? 12 : -12) + sway * 1.6)}deg) translateZ(${f2(out * -280)}px)` }}>
          <div style={{ position: "absolute", top: vertical ? 180 : 106, ...(vertical ? { left: 90, width: 900 } : left ? { left: 70, width: 620 } : { right: 70, width: 620 }) }}>
            {heading(vertical ? 900 : 620, vertical ? 28 : 22, vertical ? 50 : 42, align)}
          </div>
          <div style={{ position: "absolute", left: colX - 14, width: (colW + 28) * lineIn, top: base, height: 2, background: c.acc }} />
          {parts.map((p, i) => {
            const e = grow(i);
            const h = (p.value / total) * H;
            const bottom = parts.slice(i + 1).reduce((acc, q, j) => acc + (q.value / total) * H * grow(i + 1 + j), 0);
            const newest = i === n - 1 || t < (when[i + 1] ?? Infinity);
            return (
              <div key={i} style={{ position: "absolute", left: colX, width: colW, top: base - bottom - h * e, height: Math.max(0, h * e - 3), background: `color-mix(in srgb,${c.acc} ${newest ? 46 : 20}%,transparent)`, boxShadow: `inset 0 0 0 1.5px ${newest ? c.pop : c.acc}`, opacity: f2(cl((t - when[i]) / 0.15)) }} />
            );
          })}
          {parts.map((p, i) => {
            const newest = i === n - 1 || t < (when[i + 1] ?? Infinity);
            return (
              <div key={i} style={{ position: "absolute", left: textX, width: inner, top: base - H + ys[i] - rowOf / 2, height: rowOf, display: "flex", alignItems: "center", gap: 14, justifyContent: align === "right" ? "flex-end" : "flex-start", whiteSpace: "nowrap", opacity: f2(cl((t - when[i] - 0.1) / 0.35)) }}>
                <span style={{ font: `400 ${proFit(p.name, sub(vertical ? 30 : 28), inner * 0.55, 0.55)}px ${SANS}`, color: newest ? c.ink : c.sub }}>{p.name}</span>
                <span style={{ font: `400 ${proFit(p.text(), sub(vertical ? 46 : 44), inner * 0.35, 0.55)}px/1 ${NUM}`, fontVariantNumeric: "lining-nums tabular-nums", color: newest ? c.pop : c.sub }}>{num(p.value * grow(i))}</span>
              </div>
            );
          })}
          <div style={{ position: "absolute", left: colX - (align === "right" ? 220 : 0), width: colW + 220, top: base - hNow - (vertical ? 76 : 72), textAlign: align, opacity: f2(cl((t - when[0]) / 0.3)) }}>
            {bigTotal(vertical ? 70 : 64, colW + 220, align === "right" ? { display: "inline-block" } : {})}
          </div>
          {noteNode(vertical ? 900 : 620, vertical ? 30 : 24, vertical ? { left: 90, top: 872 } : { [left ? "left" : "right"]: 70, top: 1012 })}
        </div>
      </ProField>
    );
  }

  // 默认:阶梯。每根接着上一根的顶,左上角天然空出来放标题和合计
  const W = vertical ? 900 : 620;
  const H = hasNegative ? 64 : sum ? (vertical ? 440 : 430) : 300;
  const base = vertical ? 835 : 885;
  const x0 = vertical ? 90 : left ? 70 : stage.w - W - 70;
  const cell = W / n;
  const barW = cell * 0.74;
  const headTop = sum ? base - H - (vertical ? 20 : 40) : base - 300 - (vertical ? 270 : 200);
  const tilt = `rotateY(${f2((vertical ? 0 : left ? 12 : -12) + sway * (vertical ? 0.8 : 2))}deg) rotateX(${f2(sway * 0.8)}deg) translateZ(${f2(out * -280)}px)`;
  const origin = `${left || vertical ? 0 : 100}% ${base}px`;
  return (
    <ProField vars={offsetVars(params)} land={land} wash={wash} left={left} perspective={1400} origin={`${left ? 15 : 85}% 60%`}>
      {plateAt({ left: x0, top: headTop, width: W, height: base - headTop + 70, transform: tilt, transformOrigin: origin })}
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformOrigin: origin, transform: tilt }}>
        <div style={{ position: "absolute", left: x0, top: headTop, width: W * (sum ? 0.66 : 1) }}>
          {heading(W * (sum ? 0.66 : 1), vertical ? 28 : 24, vertical ? 50 : 40, "left")}
          {bigTotal(vertical ? 108 : 86, W * 0.6, { marginTop: 8, opacity: f2(cl((t - when[0]) / 0.3)) })}
        </div>
        <div style={{ position: "absolute", left: x0, width: W * lineIn, top: base, height: 2, background: c.acc }} />
        {parts.map((p, i) => {
          const e = grow(i);
          const from = sum ? (p.from / max) * H * 0.88 : 0; // 留一点头顶,标注不碰上面的大数字
          const hFull = (Math.abs(p.value) / max) * H * 0.88;
          const h = Math.max(1.5, hFull * e);
          const xi = x0 + i * cell + (cell - barW) / 2;
          const yBottom = base - from;
          const newest = i === n - 1 || t < (when[i + 1] ?? Infinity);
          const nextIn = i < n - 1 ? cl((t - when[i + 1]) / 0.2) : 0;
          return (
            <div key={i} style={{ opacity: f2(cl((t - when[i]) / 0.15)) }}>
              {/* 虚的落脚线:从地线到这一根的底,看得出是接着上一根长的 */}
              {sum && i > 0 && <div style={{ position: "absolute", left: xi + barW / 2, width: 1, top: yBottom, height: base - yBottom, background: c.line, transformOrigin: "50% 100%", transform: `scaleY(${f2(e)})` }} />}
              <div style={{ position: "absolute", left: xi, width: barW, top: p.value < 0 ? yBottom : yBottom - h, height: h, background: `color-mix(in srgb,${c.acc} ${newest ? 44 : 22}%,transparent)`, boxShadow: `inset 0 ${newest ? 4 : 2}px 0 ${newest ? c.pop : c.acc}` }} />
              {/* 接到下一根的横线 */}
              {sum && i < n - 1 && <div style={{ position: "absolute", left: xi + barW, width: (cell - barW) * nextIn, top: yBottom - hFull, height: 1.5, background: c.acc }} />}
              <div style={{ position: "absolute", left: xi - (cell - barW) / 2, width: cell, top: yBottom - h - Math.round(sub(vertical ? 34 : 30) * 1.25), textAlign: "center", font: `400 ${proFit(`+${p.text()}`, sub(vertical ? 32 : 30), cell - 2, 0.55)}px/1.2 ${NUM}`, fontVariantNumeric: "lining-nums tabular-nums", color: newest ? c.pop : c.sub, opacity: f2(e) }}>
                {sum ? "+" : ""}{p.text(e)}
              </div>
              <div style={{ position: "absolute", left: xi - (cell - barW) / 2, width: cell, top: base + (hasNegative ? 60 : 10), textAlign: "center", font: `400 ${proFit(p.name, sub(vertical ? 30 : 26), cell - 4, 0.5)}px/1.2 ${SANS}`, color: newest ? c.ink : c.sub, whiteSpace: "nowrap" }}>{p.name}</div>
            </div>
          );
        })}
        {noteNode(W, vertical ? 30 : 24, { left: x0, top: base + (hasNegative ? 95 : 52) })}
      </div>
    </ProField>
  );
}

export const proBarsDef: EffectDef<ProBarsParams> = {
  id: "pro-bars",
  name: "ProBars · 专业柱图",
  description: "累计柱 · 柱子从细线上逐年长出,合计数字跟着往上涨;可做接着上一根走的阶梯、由远及近的一排柱、贴画面边顶进来的一根柱",
  tags: ["生长描画", "滚动计数", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  defaults: {
    side: "right",
    items: "第一年,12|第二年,18|第三年,15|第四年,24|第五年,31",
    title: "",
    unit: "",
    note: "",
    label: "",
    sum: "",
    ...proDefaults(),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls([{ label: "接力阶梯", value: "stair" }, { label: "由远及近一排柱", value: "colonnade" }, { label: "贴边顶进的一根柱", value: "stack" }]),
    SIDE_CONTROL,
    { key: "items", label: "数据(标签,数值 用 | 隔开,最多 8 项,按时间先后)", type: "textarea", rows: 4 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    { key: "sum", label: "数值累加", type: "select", options: [{ label: "自动(标题写了累计、合计才加)", value: "" }, { label: "累加", value: "on" }, { label: "不累加(价格这类)", value: "off" }] },
    ...OFFSET_CONTROLS,
  ],
  Component: ProBars,
};

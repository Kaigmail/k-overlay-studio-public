// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import { compareCardNumbers } from "../../cardNumber";
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { proEvenPx, proFit, proTextW,
  NUM, ProField, ProLabel, ProPlate, SANS, SIDE_CONTROL, bandWash, depth, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proItems, proPalette, sideWash, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProCompareParams extends ProCommon {
  side: ProSide;
  /** 约定内容:两边的名字、要点(| 隔开)、数值、标题、结论 */
  nameA: string;
  nameB: string;
  title: string;
  pointsA: string;
  pointsB: string;
  valueA: string;
  valueB: string;
  verdict: string;
  /** 这张卡自己的:小标题 */
  label: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["corridor", "book", "beam"] as const;

/**
 * 两边对比。版式是三种站法:
 * 走廊 = 两面墙分站人两边,人就是中线 / 折页 = 一本在人旁边打开的册子 / 天平 = 下方一根横梁,按数值微微倾斜。
 */
function ProCompare({ params, playToken }: EffectProps<ProCompareParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-compare", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const A = proItems(params.pointsA, 5).map((p) => p.join("，"));
  const B = proItems(params.pointsB, 5).map((p) => p.join("，"));
  const n = Math.max(A.length, B.length);
  const sub = (px: number) => Math.round(px * itemK);
  const axisAt = 0.15 + v.delay(1);
  const axis = eOut(prog(t, axisAt, 0.7));
  const rowAt = (i: number, s: number) => 0.9 + i * 0.42 + s * 0.14 + v.delay(i);
  const lastAt = rowAt(Math.max(0, n - 1), 1);
  const land = f2(lastAt + 0.6);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const a = eInOut(prog(t, 0.05, 0.8)) * (1 - out);
  const front = carrier === "plate" ? 60 : 0;
  const titleNode = (px: number, style: CSSProperties = {}) => params.title && (
    <div style={{ font: `600 ${Math.round(px * titleK)}px/${f2(1.25 * v.lead)} ${titleFont(look)}`, ...depth(t, 0.3, front, out), ...style }}>{params.title}</div>
  );
  const verdictAt = lastAt + 0.5;
  const value = (text: string, px: number, color: string) => text && (
    <div style={{ font: `400 ${px}px/1.1 ${NUM}`, fontVariantNumeric: "lining-nums", color, whiteSpace: "nowrap" }}>{text}</div>
  );
  /** 一面:名字 + 数值 + 要点。要点从靠中线那边写出来,行高固定,两边才一行对一行 */
  const column = (name: string, val: string, pts: string[], s: 0 | 1, align: "left" | "right", font: number, rowH: number, nameFont: number, accent: string, room: number) => {
    const longest = [...A, ...B].reduce((m, x) => (proTextW(x, 1) > proTextW(m, 1) ? x : m), "");
    const cellPx = proEvenPx(longest, room, sub(font), Math.max(1, Math.floor(rowH / (sub(font) * 1.2))), 0.6); // 放不下就两行、缩字,两边同一个字号
    return (
    <div style={{ textAlign: align, transformStyle: "preserve-3d" }}>
      <div style={{ font: `600 ${proFit(name, Math.round(nameFont * titleK), room)}px/1.2 ${titleFont(look)}`, whiteSpace: "nowrap", ...depth(t, 0.55 + s * 0.12, front + 30, out) }}>{name}</div>
      <div style={{ ...depth(t, 0.7 + s * 0.12, front + 30, out), marginTop: val ? 6 : 0 }}>{value(val, Math.round(nameFont * 1.25 * titleK), accent)}</div>
      <div style={{ height: v.rule, background: accent, margin: "16px 0 4px", transformOrigin: align === "left" ? "0 50%" : "100% 50%", transform: `translateZ(${front}px) scaleX(${f2(eOut(prog(t, 0.6, 0.7)) * (1 - out))})` }} />
      {Array.from({ length: n }, (_, i) => {
        const at = rowAt(i, s);
        const wipe = eOut(prog(t, at, 0.55));
        const reveal = align === "left" ? `inset(-10% ${f2((1 - wipe) * 100)}% -10% 0)` : `inset(-10% 0 -10% ${f2((1 - wipe) * 100)}%)`;
        return (
          <div key={i} style={{ height: rowH, display: "flex", alignItems: "center", justifyContent: align === "left" ? "flex-start" : "flex-end", borderBottom: `1px solid ${c.line}`, opacity: f2((1 - out) * (t > at ? 1 : 0)), transform: `translateZ(${f2(front + (1 - eSoft(prog(t, at, 0.6))) * -120)}px)` }}>
            <span style={{ display: "block", font: `400 ${cellPx}px/1.2 ${SANS}`, color: pts[i] ? c.ink : c.sub, clipPath: reveal }}>{pts[i] ?? ""}</span>
          </div>
        );
      })}
    </div>
    );
  };
  const plate = (show: boolean) => show && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;

  if (layout === "beam") {
    // 有两个数值时,横梁按比例微微倾斜;没有数值就是平的
    const cmp = compareCardNumbers(params.valueA, params.valueB); // 比不了就是平的,不猜输赢
    const lean = cmp && cmp.a + cmp.b > 0 ? ((cmp.b - cmp.a) / (cmp.a + cmp.b)) * 2.4 : 0;
    const tilt = lean * eSoft(prog(t, lastAt + 0.2, 0.9));
    const wash = carrier === "plate" ? "none" : bandWash(c.wash, a, vertical);
    const W = stage.w - (vertical ? 100 : 320);
    const rowH = sub(vertical ? 88 : 62);
    const beamRoom = W / 2 - 50;
    const beamLong = [...A, ...B].reduce((m, x) => (proTextW(x, 1) > proTextW(m, 1) ? x : m), "");
    const beamPx = proEvenPx(beamLong, beamRoom, sub(vertical ? 40 : 38), vertical ? 2 : 1, 0.55);
    const headH = vertical ? 104 : 92;
    const side1 = (name: string, val: string, pts: string[], s: 0 | 1) => {
      const dir = s === 0 ? -1 : 1;
      return (
        <div style={{ position: "absolute", top: 0, width: W / 2 - 30, [s === 0 ? "left" : "right"]: 0, textAlign: s === 0 ? "right" : "left", transformStyle: "preserve-3d" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 20, justifyContent: "flex-start", flexDirection: s === 0 ? "row-reverse" : "row", height: headH, ...depth(t, 0.5 + s * 0.1, front + 30, out) }}>
            <span style={{ font: `600 ${proFit(name, Math.round((vertical ? 64 : 60) * titleK), (W / 2 - 50) * (val ? 0.55 : 1))}px/1.2 ${titleFont(look)}`, whiteSpace: "nowrap" }}>{name}</span>
            {value(val, proFit(val, Math.round((vertical ? 64 : 60) * titleK), (W / 2 - 50) * 0.4), c.acc)}
          </div>
          {Array.from({ length: n }, (_, i) => {
            const at = rowAt(i, s);
            const e = eSoft(prog(t, at, 0.6));
            return (
              <div key={i} style={{ height: rowH, display: "flex", alignItems: "center", justifyContent: s === 0 ? "flex-end" : "flex-start", font: `400 ${beamPx}px/1.2 ${SANS}`, color: c.sub, opacity: f2(Math.min(1, (t - at) / 0.25 > 0 ? (t - at) / 0.25 : 0) * (1 - out)), transform: `translateX(${f2((1 - e) * -dir * 60)}px) translateZ(${f2((1 - e) * -80)}px)` }}>
                {pts[i] ?? ""}
              </div>
            );
          })}
        </div>
      );
    };
    const h = headH + n * rowH;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1600} origin={vertical ? "50% 20%" : "50% 85%"}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: (stage.w - W) / 2, width: W, color: c.ink, ...(vertical ? { top: 170 + v.nudge } : { bottom: 70 - v.nudge }), transformOrigin: "50% 100%", transform: `translateY(${f2((1 - a) * (vertical ? -50 : 50))}px) translateZ(${f2((1 - a) * -200)}px) rotateX(${f2(vertical ? 0 : 8 + sway)}deg) rotateY(${f2(sway * 1.2)}deg)` }}>
          {plate(carrier === "plate")}
          <div style={{ textAlign: "center", marginBottom: params.title || params.label ? 18 : 0, transformStyle: "preserve-3d" }}>
            <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${sub(vertical ? 38 : 26)}px ${SANS}`} style={depth(t, 0.25, front, out)} />
            {titleNode(vertical ? 58 : 40)}
          </div>
          <div style={{ position: "relative", height: h, transformStyle: "preserve-3d", transform: `rotateZ(${f2(tilt)}deg)` }}>
            {/* 中线从支点往上长,横梁再向两头伸 */}
            <div style={{ position: "absolute", left: "50%", top: 0, bottom: 0, width: v.rule + 1, marginLeft: -1, background: c.acc, transformOrigin: "50% 100%", transform: `translateZ(${front + 20}px) scaleY(${f2(axis * (1 - out))})` }} />
            <div style={{ position: "absolute", left: 0, right: 0, top: headH - 4, height: v.rule, background: c.acc, transform: `translateZ(${front + 10}px) scaleX(${f2(eOut(prog(t, 0.55, 0.7)) * (1 - out))})` }} />
            {side1(params.nameA, params.valueA, A, 0)}
            {side1(params.nameB, params.valueB, B, 1)}
          </div>
          {params.verdict && <div style={{ textAlign: "center", marginTop: 14, font: `600 ${Math.round(38 * titleK)}px ${titleFont(look)}`, color: c.pop, ...depth(t, verdictAt, front + 30, out) }}>{params.verdict}</div>}
        </div>
      </ProField>
    );
  }

  if (layout === "book") {
    // 两页绕中线从合着打开,书脊在远处,翻到 V 形。页面有一层薄薄的面,左右受光不同
    const W = vertical ? stage.w - 100 : carrier === "fog" ? 540 : 620;
    const open = eSoft(prog(t, 0.35, 1.2));
    const angle = 86 - (86 - (vertical ? 13 : 18)) * open * (1 - out) + sway * 2; // 退场合上
    const page = (s: 0 | 1, name: string, val: string, pts: string[]) => (
      <div style={{ position: "absolute", top: 0, width: W / 2, [s === 0 ? "right" : "left"]: "50%", padding: vertical ? "34px 36px 26px" : "28px 28px 22px", background: `rgba(${c.wash},${s === 0 ? (carrier === "fog" ? 0.72 : 0.62) : carrier === "fog" ? 0.92 : 0.8})`, boxShadow: `inset 0 0 0 1px ${c.line}`, transformOrigin: s === 0 ? "100% 50%" : "0% 50%", transform: `rotateY(${f2(s === 0 ? angle : -angle)}deg)`, transformStyle: "preserve-3d", boxSizing: "border-box", opacity: f2(1 - out) }}>
        {column(name, val, pts, s, "left", vertical ? 40 : 32, sub(vertical ? 100 : 78), vertical ? 62 : 48, s === 0 ? c.sub : c.pop, W / 2 - (vertical ? 80 : 64))}
      </div>
    );
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={sideWash(carrier, c.wash, a, side, vertical)} perspective={1300} origin={vertical ? "50% 30%" : side === "left" ? "18% 50%" : "82% 50%"}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ width: W, color: c.ink, ...(vertical ? { left: 60, top: 170 + v.nudge } : { [side]: 50, top: `calc(50% + ${v.nudge}px)` }), transform: `${vertical ? "" : "translateY(-50%) "}translateZ(${f2((1 - a) * -260)}px) rotateY(${f2(vertical ? 0 : side === "left" ? 12 : -12)}deg)` }}>
          <div style={{ marginBottom: 22, transformStyle: "preserve-3d" }}>
            <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${sub(vertical ? 30 : 24)}px ${SANS}`} style={{ marginBottom: 8, ...depth(t, 0.2, 0, out) }} />
            {titleNode(vertical ? 62 : 46)}
          </div>
          <div style={{ position: "relative", height: (vertical ? 180 : 150) + (params.valueA || params.valueB ? 70 : 0) + n * sub(vertical ? 100 : 78), transformStyle: "preserve-3d" }}>
            <div style={{ position: "absolute", left: "50%", top: -14, bottom: -14, width: 2, marginLeft: -1, background: c.acc, transformOrigin: "50% 0", transform: `scaleY(${f2(axis * (1 - out))})` }} />
            {page(0, params.nameA, params.valueA, A)}
            {page(1, params.nameB, params.valueB, B)}
          </div>
          {params.verdict && <div style={{ marginTop: 26, font: `600 ${Math.round((vertical ? 44 : 34) * titleK)}px ${titleFont(look)}`, color: c.pop, ...depth(t, verdictAt, 30, out) }}>{params.verdict}</div>}
        </div>
      </ProField>
    );
  }

  // 走廊:两面墙像门一样向两边推开,靠人那条边是立柱,要点从立柱写向外面
  const wash = carrier === "plate" ? "none" : vertical
    ? bandWash(c.wash, a, true)
    : `linear-gradient(90deg,rgba(${c.wash},${f2(0.9 * a)}) 0%,rgba(${c.wash},${f2(0.72 * a)}) 24%,rgba(${c.wash},0) 36%,rgba(${c.wash},0) 64%,rgba(${c.wash},${f2(0.72 * a)}) 76%,rgba(${c.wash},${f2(0.9 * a)}) 100%)`;
  const swing = eSoft(prog(t, 0.2, 1.1));
  const W = vertical ? 430 : 500;
  const edge = vertical ? 60 : 70;
  const wall = (s: 0 | 1, name: string, val: string, pts: string[]) => {
    const rest = vertical ? 12 : 24;
    const angle = (rest + (1 - swing) * 62 + sway * 2) * (s === 0 ? 1 : -1);
    return (
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ width: W, color: c.ink, [s === 0 ? "left" : "right"]: edge, ...(vertical ? { top: (params.title ? 300 : 190) + v.nudge } : { top: `calc(50% + ${v.nudge}px)` }), transformOrigin: s === 0 ? "0% 50%" : "100% 50%", transform: `${vertical ? "" : "translateY(-50%) "}translateZ(${f2((1 - a) * -200)}px) rotateY(${f2(angle)}deg)` }}>
        {plate(carrier === "plate")}
        {/* 立柱在靠人一侧,先于文字立起 */}
        <div style={{ position: "absolute", top: -20, bottom: -20, width: 2, background: c.acc, [s === 0 ? "right" : "left"]: 0, transformOrigin: "50% 100%", transform: `scaleY(${f2(axis * (1 - out))})` }} />
        <div style={{ [s === 0 ? "paddingRight" : "paddingLeft"]: 28 }}>
          {column(name, val, pts, s, s === 0 ? "right" : "left", vertical ? 42 : 40, sub(vertical ? 100 : 92), vertical ? 66 : 72, s === 0 ? c.sub : c.pop, W - 30)}
        </div>
      </div>
    );
  };
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={vertical ? 1500 : 1200} origin={vertical ? "50% 25%" : "50% 50%"}>
      {(params.title || params.label) && (
        <div style={{ position: "absolute", left: 0, right: 0, textAlign: "center", color: c.ink, transformStyle: "preserve-3d", ...(vertical ? { top: 170 } : { width: 500, top: 80, left: side === "left" ? 70 : "auto", right: side === "right" ? 70 : "auto", textAlign: side }) }}>
          <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${sub(vertical ? 38 : 26)}px ${SANS}`} style={{ marginBottom: 8, ...depth(t, 0.2, 0, out) }} />
          {titleNode(vertical ? 60 : 40)}
        </div>
      )}
      {wall(0, params.nameA, params.valueA, A)}
      {wall(1, params.nameB, params.valueB, B)}
      {params.verdict && (
        <div style={{ position: "absolute", left: 0, right: 0, textAlign: "center", color: c.pop, ...(vertical ? { top: 860 } : { bottom: 60 }), font: `600 ${Math.round((vertical ? 44 : 40) * titleK)}px ${titleFont(look)}`, textShadow: `0 2px 18px rgba(${c.wash},.9)`, ...depth(t, verdictAt, 0, out) }}><span style={{ padding: "10px 70px", background: `radial-gradient(closest-side,rgba(${c.wash},.9) 60%,rgba(${c.wash},0))` }}>{params.verdict}</span></div>
      )}
    </ProField>
  );
}

export const proCompareDef: EffectDef<ProCompareParams> = {
  id: "pro-compare",
  fn: "versus",
  addedAt: "2026-11-01",
  name: "ProCompare",
  description: "两边对比 · 两面墙分站人两边像门推开,要点一行对一行写出;也可换成打开的折页或下方横梁",
  tags: ["对撞并置", "逐条落位", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { pointsA: "说不清楚|难以举证|容易扯皮", pointsB: "白纸黑字|有据可查|权责明确" },
  defaults: {
    side: "right",
    nameA: "口头约定",
    nameB: "书面合同",
    title: "",
    pointsA: "",
    pointsB: "",
    valueA: "",
    valueB: "",
    verdict: "",
    label: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "两面墙,分站人两边", value: "corridor" }, { label: "人旁边打开的折页", value: "book" }, { label: "下方横梁", value: "beam" }]),
    SIDE_CONTROL,
    { key: "nameA", label: "左边名字", type: "text" },
    { key: "nameB", label: "右边名字", type: "text" },
    { key: "pointsA", label: "左边要点(用 | 隔开,最多 5 条)", type: "textarea", rows: 3 },
    { key: "pointsB", label: "右边要点(用 | 隔开,最多 5 条)", type: "textarea", rows: 3 },
    { key: "valueA", label: "左边数值(可空)", type: "text" },
    { key: "valueB", label: "右边数值(可空)", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "verdict", label: "结论(可空,最后出现)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProCompare,
};

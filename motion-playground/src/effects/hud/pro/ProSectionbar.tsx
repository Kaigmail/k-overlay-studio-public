// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { EffectDef, EffectProps } from "../../types";
import { stageSize, useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { NUM, ProField, avatarLayout, SANS, cl, eInOut, eOut, f2, prog, proChapters, proControls, proDefaults, proPalette, proTextW, shapeCss, titleFont, usePro, type ProCommon } from "./libraryKit";

export interface ProSectionbarParams extends ProCommon {
  items: string;
  label: string;
  current: number;
  offsetX?: number;
  offsetY?: number;
  /** withStyleDoc 给:竖版有人下沉时线固定在上沿 / 全屏卡盖着时收起 */
  __barHigh?: boolean;
  __capHide?: number;
}

const LAYOUTS = ["base", "top", "rail"] as const;
const GAP = 8;
/** 竖版有人下沉的片子:线固定在这个高度,章名写在线上面,避开手机顶部标签栏,也不挡下面的内容块(内容块从 y≈170 起) */
const HIGH_Y = 152;
/** 贴底、贴顶两种的线在哪 */
const lineY = (layout: string, vertical: boolean, stageH: number, high: boolean) =>
  high ? HIGH_Y : layout === "top" ? (vertical ? 170 : 34) : vertical ? stageH - 450 : stageH - 40;

/**
 * 分段进度:一根线按章节长短断成几段,当前段加粗并推进,章名带一根小刻度跟着当前段走。
 * 版式:贴底 / 贴顶 / 竖在右边。
 */
function ProSectionbar({ params, playToken }: EffectProps<ProSectionbarParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-sectionbar", LAYOUTS, playToken);
  const { t, look, carrier, shape, layout, v, titleK, itemK } = k;
  const c = proPalette(carrier, look);
  const start = params.__start ?? 0;
  const ch = proChapters(params.items, params.current, start + t, start, params.__end);
  // 全屏卡盖着时收起来,它自己就在讲这一章
  const out = Math.max(eOut(k.exit(0.5)), Number(params.__capHide) || 0);
  const high = !!params.__barHigh && layout !== "rail";
  const n = ch.list.length;
  if (!n) return null;
  const rail = layout === "rail";
  const m = rail ? (vertical ? 240 : 120) : vertical ? 56 : 64;
  const span = (rail ? stage.h : stage.w) - m * 2 - (rail && vertical ? 200 : 0);
  const from = ch.list[0].start;
  const whole = Math.max(0.1, ch.ends[n - 1] - from);
  const room = span - GAP * (n - 1);
  const seg = ch.list.map((s, i) => ({ at: m + ((s.start - from) / whole) * room + i * GAP, len: Math.max(6, ((ch.ends[i] - s.start) / whole) * room) }));
  const grow = eOut(prog(t, 0.05, 0.9)) * (1 - out);
  const swap = eInOut(prog(ch.since, 0, 0.55));
  const prevAt = ch.prev >= 0 ? seg[ch.prev].at : seg[ch.idx].at;
  const headAt = prevAt + (seg[ch.idx].at - prevAt) * swap;
  const thin = Math.max(2, v.rule), thick = thin + 3;
  const size = Math.round((vertical ? 36 : 30) * titleK);
  const small = Math.round((vertical ? 30 : 24) * itemK);
  const name = ch.list[ch.idx].name;
  const old = ch.prev >= 0 && swap < 1 ? ch.list[ch.prev].name : null;
  const num = String(ch.idx + 1).padStart(2, "0");
  const nameW = proTextW(name, size, 0.03) + small * 2 + (params.label ? proTextW(params.label, small, 0.1) + 12 : 0) + 18;
  const tag = (
    <div style={{ display: "flex", alignItems: "center", gap: 12, whiteSpace: "nowrap", opacity: f2(cl(t / 0.5) * (1 - out)), textShadow: `0 1px 5px rgba(${c.wash},.75)` }}>
      <span style={{ font: `400 ${small + 2}px ${NUM}`, color: c.acc }}>{num}</span>
      {params.label && <span style={{ font: `400 ${small}px ${SANS}`, color: c.sub, letterSpacing: "0.1em" }}>{params.label}</span>}
      <div style={{ position: "relative", height: Math.round(size * 1.35), overflow: "hidden", font: `500 ${size}px/${Math.round(size * 1.35)}px ${titleFont(look)}`, color: c.ink, letterSpacing: "0.03em", width: Math.ceil(proTextW(name, size, 0.03)) + 4 }}>
        {old !== null && <div style={{ position: "absolute", left: 0, transform: `translateY(${f2(-swap * 100)}%)` }}>{old}</div>}
        <div style={{ position: "absolute", left: 0, transform: `translateY(${f2((old !== null ? 1 - swap : 0) * 100)}%)` }}>{name}</div>
      </div>
    </div>
  );
  const bars = seg.map((s, i) => {
    const appear = cl((grow * (n + 1.2) - i));
    const done = i < ch.idx ? 1 : i === ch.idx ? ch.pct : 0;
    const on = i === ch.idx;
    const w = on ? thin + (thick - thin) * swap : i === ch.prev ? thick - (thick - thin) * swap : thin;
    const rect = (a: number, l: number, color: string) => rail
      ? { position: "absolute" as const, top: a, height: l, left: -w / 2, width: w, background: color, ...shapeCss(shape === "soft" ? "soft" : "square", 4) }
      : { position: "absolute" as const, left: a, width: l, top: -w / 2, height: w, background: color, ...shapeCss(shape === "soft" ? "soft" : "square", 4) };
    return (
      <div key={i}>
        <div style={{ ...rect(s.at, s.len * appear, c.line), boxShadow: `0 0 0 1px rgba(${c.wash},.3)` }} />
        {done > 0 && <div style={rect(s.at, s.len * appear * done, on ? c.pop : c.ink)} />}
      </div>
    );
  });

  let inner;
  if (rail) {
    const x = stage.w - (vertical ? 36 : 50);
    inner = (
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: x, top: 0, width: 0, height: stage.h, opacity: f2(1 - out) }}>
        <div style={{ position: "absolute", right: 22, top: headAt - 4, display: "flex", alignItems: "center", gap: 10, height: 0 }}>
          {tag}
          <div style={{ width: 16, height: thin, background: c.pop, flex: "none" }} />
        </div>
        <div style={{ position: "absolute", left: 0, top: 0 }}>{bars}</div>
      </div>
    );
  } else {
    const top = layout === "top" && !high;
    const y = lineY(layout, vertical, stage.h, high);
    const tx = Math.min(headAt, stage.w - m - nameW);
    inner = (
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: y, width: stage.w, height: 0, opacity: f2(1 - out) }}>
        <div style={{ position: "absolute", left: headAt, width: thin, background: c.pop, ...(top ? { top: 0, height: 14 * grow } : { bottom: 0, height: 14 * grow }) }} />
        <div style={{ position: "absolute", left: tx + 10, ...(top ? { top: 12 } : { bottom: 12 }) }}>{tag}</div>
        <div style={{ position: "absolute", left: 0, top: 0 }}>{bars}</div>
      </div>
    );
  }
  const a = cl(t / 0.5) * (1 - out);
  const wash = carrier === "plate" ? `rgba(${c.wash},0)` : rail
    ? `linear-gradient(270deg,rgba(${c.wash},${f2(0.62 * a)}),rgba(${c.wash},0) 22%)`
    : layout === "top" || high
      ? `linear-gradient(180deg,rgba(${c.wash},${f2(0.62 * a)}),rgba(${c.wash},0) 12%)`
      : vertical
        ? `linear-gradient(0deg,rgba(${c.wash},0) 20%,rgba(${c.wash},${f2(0.38 * a)}) 24%,rgba(${c.wash},0) 28%)`
        : `linear-gradient(0deg,rgba(${c.wash},${f2(0.55 * a)}),rgba(${c.wash},0) 14%)`;
  return <ProField vars={offsetVars(params)} land="0.9" fill={c.wash} wash={wash}>{inner}</ProField>;
}

export const proSectionbarDef: EffectDef<ProSectionbarParams> = {
  id: "pro-sectionbar",
  hideControls: ["material"],
  fn: "persistent",
  addedAt: "2026-11-01",
  name: "ProSectionbar",
  description: "分段进度 · 一根线按章节长短断开,当前段加粗推进,章名带刻度跟着走",
  tags: ["生长描画"],
  selfPosition: true,
  vTier: "still",

  selfExit: true,
  barZone: (p, ratio) => {
    const layout = avatarLayout(p, LAYOUTS);
    if (layout === "rail" || ratio === "4:3") return null;
    const vertical = ratio === "v", S = stageSize(ratio);
    const high = !!p.__barHigh;
    const y = lineY(layout, vertical, S.h, high) + (Number(p.offsetY) || 0);
    const tag = vertical ? 66 : 58;
    return layout === "top" && !high ? { x: 0, y: y - 4, w: S.w, h: tag + 16 } : { x: 0, y: y - tag - 12, w: S.w, h: tag + 16 };
  },
  defaults: {
    items: "开场,0|为什么重要,6|怎么判断,14|怎么做,24",
    label: "",
    current: 0,
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "贴底", value: "base" }, { label: "贴顶", value: "top" }, { label: "竖在右边", value: "rail" }]),
    { key: "items", label: "章节(名称,开始秒,用 | 隔开)", type: "textarea", rows: 4 },
    { key: "label", label: "章名前的小字(可空)", type: "text" },
    { key: "current", label: "没写秒数时固定第几段(0 = 平均分)", type: "range", min: 0, max: 12, step: 1 },
    ...OFFSET_CONTROLS,
  ],
  Component: ProSectionbar,
};

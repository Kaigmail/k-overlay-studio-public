// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { NUM, ProField, SANS, arcPath, cl, eInOut, eOut, f2, prog, proChapters, proControls, proDefaults, proPalette, proTextW, titleFont, usePro, type ProCommon } from "./libraryKit";

export interface ProProgressParams extends ProCommon {
  items: string;
  label: string;
  current: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["edge", "frame", "dial"] as const;

/**
 * 细进度:整片一根不断开的极细线,贴死画面边,章名不跟线走,固定在角上,换章时从左往右擦出来。
 * 版式:贴边一根线 / 线沿画面四边走一圈 / 角上一个小环,环走的是这一章。
 */
function ProProgress({ params, playToken }: EffectProps<ProProgressParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-progress", LAYOUTS, playToken);
  const { t, look, carrier, layout, v, titleK, itemK } = k;
  const c = proPalette(carrier, look);
  const start = params.__start ?? 0;
  const ch = proChapters(params.items, params.current, start + t, start, params.__end);
  const n = ch.list.length;
  const out = eOut(k.exit(0.5));
  if (!n) return null;
  const from = ch.list[0].start;
  const whole = Math.max(0.1, ch.ends[n - 1] - from);
  const cur = ch.list[ch.idx];
  const done = cl((cur.start + (ch.ends[ch.idx] - cur.start) * ch.pct - from) / whole);
  const draw = eOut(prog(t, 0.05, 1)) * (1 - out);
  const swap = eInOut(prog(ch.since, 0, 0.6));
  const size = Math.round((vertical ? 32 : 26) * titleK);
  const small = Math.round((vertical ? 30 : 24) * itemK);
  const rule = Math.max(1.5, v.rule - 0.5);
  const count = `${String(ch.idx + 1).padStart(2, "0")}/${String(n).padStart(2, "0")}`;
  const show = cl(t / 0.5) * (1 - out);
  const shadow = `0 1px 5px rgba(${c.wash},.8)`;

  /** 章名:旧名往上淡走,新名从左往右擦出来。框宽不变,字不跳 */
  const name = cur.name;
  const old = ch.prev >= 0 && swap < 1 ? ch.list[ch.prev].name : null;
  const nameW = Math.ceil(Math.max(proTextW(name, size, 0.06), old ? proTextW(old, size, 0.06) : 0)) + 8;
  const lineH = Math.round(size * 1.4);
  const wipe = old !== null ? swap : eOut(prog(t, 0.15, 0.7));
  const nameEl = (align: "left" | "right") => (
    <div style={{ position: "relative", width: nameW, height: lineH, font: `500 ${size}px/${lineH}px ${titleFont(look)}`, color: c.ink, letterSpacing: "0.06em", whiteSpace: "nowrap", textAlign: align }}>
      {old !== null && <div style={{ position: "absolute", left: 0, right: 0, opacity: f2(1 - swap), transform: `translateY(${f2(-swap * 40)}%)` }}>{old}</div>}
      <div style={{ position: "absolute", left: 0, right: 0, clipPath: `inset(-20% ${f2((1 - wipe) * 100)}% -20% 0)` }}>{name}</div>
    </div>
  );
  const labelEl = params.label ? <span style={{ font: `400 ${small}px ${SANS}`, color: c.sub, letterSpacing: "0.12em", whiteSpace: "nowrap" }}>{params.label}</span> : null;
  const countEl = <span style={{ font: `400 ${small}px ${NUM}`, color: c.acc, letterSpacing: "0.04em", whiteSpace: "nowrap" }}>{count}</span>;
  const worldBase = { left: 0, top: 0, width: stage.w, height: 0 };
  /** 字后面垫一小团渐变,亮画面上也看得清 */
  const patch = <div style={{ position: "absolute", left: -36, right: -36, top: -24, bottom: -14, background: `radial-gradient(closest-side,rgba(${c.wash},${f2(0.5 * show)}) 30%,rgba(${c.wash},0))` }} />;

  let inner;
  if (layout === "frame") {
    // 沿四边走:从左上角出发顺时针。pathLength=1 让进度就是长度比例
    const m = 18, top = vertical ? 66 : m, bot = vertical ? 44 : m;
    const box = { x: m, y: top, w: stage.w - m * 2, h: stage.h - top - bot };
    const rect = <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={shapeRadius(k.shape)} pathLength={1} fill="none" />;
    inner = (
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ ...worldBase, opacity: f2(1 - out) }}>
        <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
          <g stroke={c.line} strokeWidth={rule} strokeDasharray={`${f2(draw)} 1`}>{rect}</g>
          <g stroke={c.pop} strokeWidth={rule + 0.5} strokeDasharray={`${(done * draw).toFixed(4)} 1`}>{rect}</g>
        </svg>
        <div style={{ position: "absolute", left: box.x + 28, top: box.y + 18, display: "flex", alignItems: "center", gap: 14, opacity: f2(show), textShadow: shadow }}>
          {patch}{countEl}{labelEl}{nameEl("left")}
        </div>
      </div>
    );
  } else if (layout === "dial") {
    // 小环走的是这一章:走满后换章重来
    const r = vertical ? 30 : 26;
    const cx = vertical ? 56 + r : stage.w - 56 - r;
    const cy = vertical ? 150 + r : 44 + r;
    const roll = ch.pct * draw;
    inner = (
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ ...worldBase, opacity: f2(1 - out) }}>
        <div style={{ position: "absolute", left: cx - 150, top: cy - 90, width: 300, height: 180, background: `radial-gradient(closest-side,rgba(${c.wash},${f2(0.6 * show)}),rgba(${c.wash},0))` }} />
        <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
          <circle cx={cx} cy={cy} r={r} fill="none" stroke={c.line} strokeWidth={rule} opacity={f2(show)} />
          {roll > 0.002 && <path d={arcPath(cx, cy, r, 0, Math.min(359.5, roll * 360))} fill="none" stroke={c.pop} strokeWidth={rule + 1} strokeLinecap="round" />}
        </svg>
        <div style={{ position: "absolute", left: cx - r, top: cy - r, width: r * 2, height: r * 2, display: "flex", alignItems: "center", justifyContent: "center", font: `400 ${Math.max(vertical ? 28 : 22, Math.round(r * 0.8))}px ${NUM}`, color: c.ink, opacity: f2(show), textShadow: shadow }}>{ch.idx + 1}</div>
        <div style={{ position: "absolute", top: cy - lineH / 2, ...(vertical ? { left: cx + r + 18 } : { right: stage.w - (cx - r - 18) }), display: "flex", alignItems: "center", gap: 12, opacity: f2(show), textShadow: shadow }}>
          {labelEl}{nameEl(vertical ? "left" : "right")}
        </div>
      </div>
    );
  } else {
    // 贴边:横版贴死下沿,竖版抖音下面有 tab 和文案,贴在顶部标签栏下
    const y = vertical ? 118 : stage.h - rule;
    const len = stage.w * draw;
    const head = stage.w * done * draw;
    inner = (
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ ...worldBase, top: y, opacity: f2(1 - out) }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: len, height: rule, background: c.line }} />
        <div style={{ position: "absolute", left: 0, top: 0, width: head, height: rule, background: c.ink }} />
        <div style={{ position: "absolute", left: Math.max(0, head - 44), top: -0.5, width: Math.min(44, head), height: rule + 1, background: c.pop }} />
        <div style={{ position: "absolute", right: vertical ? 40 : 44, ...(vertical ? { top: 16 } : { bottom: 16 }), display: "flex", alignItems: "center", gap: 14, opacity: f2(show), textShadow: shadow }}>
          {patch}{labelEl}{nameEl("right")}{countEl}
        </div>
      </div>
    );
  }
  return <ProField vars={offsetVars(params)} land="0.9" fill={c.wash} wash="none">{inner}</ProField>;
}

const shapeRadius = (shape: string) => (shape === "soft" ? 18 : 0);

export const proProgressDef: EffectDef<ProProgressParams> = {
  id: "pro-progress",
  hideControls: ["material"],
  fn: "persistent",
  addedAt: "2026-11-01",
  name: "ProProgress",
  description: "细进度 · 整片一根不断开的极细线贴死画面边,章名固定在角上,换章时擦出来",
  tags: ["生长描画"],
  selfPosition: true,
  vTier: "still",

  selfExit: true,
  defaults: {
    items: "开场,0|为什么重要,6|怎么判断,14|怎么做,24",
    label: "",
    current: 0,
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "贴边一根线", value: "edge" }, { label: "沿四边走一圈", value: "frame" }, { label: "角上小环", value: "dial" }]),
    { key: "items", label: "章节(名称,开始秒,用 | 隔开)", type: "textarea", rows: 4 },
    { key: "label", label: "章名前的小字(可空)", type: "text" },
    { key: "current", label: "没写秒数时固定第几段(0 = 平均分)", type: "range", min: 0, max: 12, step: 1 },
    ...OFFSET_CONTROLS,
  ],
  Component: ProProgress,
};

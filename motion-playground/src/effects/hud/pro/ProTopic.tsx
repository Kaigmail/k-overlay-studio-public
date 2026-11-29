// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { NUM, ProField, SANS, eInOut, eOut, f2, fillCss, prog, proChapters, proControls, proDefaults, proPalette, proTextW, shapeCss, titleFont, usePro, type ProCommon } from "./libraryKit";

export interface ProTopicParams extends ProCommon {
  /** 约定内容:章节名,开始秒。不写秒数时看 current */
  items: string;
  label: string;
  current: number;
  numbers: "on" | "off";
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["bracket", "tab", "under"] as const;

/**
 * 角标:全程挂在角上,换段时框不动,只有字在框里上下换,框宽慢慢跟上新字。
 * 版式:左上竖线 / 右上小底板 / 左下字压一根下划线。
 */
function ProTopic({ params, playToken }: EffectProps<ProTopicParams>) {
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-topic", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const c = proPalette(carrier, look);
  const start = params.__start ?? 0;
  const ch = proChapters(params.items, params.current, start + t, start, params.__end);
  const out = eOut(k.exit(0.4));
  const inn = eOut(prog(t, 0.05 + v.delay(1), 0.55));
  const swap = eInOut(prog(ch.since, 0, 0.55));
  const size = Math.round((vertical ? 38 : 32) * titleK);
  const small = Math.round((vertical ? 30 : 24) * itemK);
  const cur = ch.list[ch.idx]?.name ?? "";
  const old = ch.prev >= 0 && swap < 1 ? ch.list[ch.prev].name : null;
  const track = 0.04 + v.tracking;
  const widthOf = (s: string) => proTextW(s, size, track);
  const w = old !== null ? widthOf(old) + (widthOf(cur) - widthOf(old)) * swap : widthOf(cur);
  const numbers = params.numbers !== "off" && ch.list.length > 1;
  const num = (i: number) => String(i + 1).padStart(2, "0");
  const lineH = Math.round(size * 1.4);

  /** 换段:旧字往上走出框,新字从下面进来 */
  const roll = (a: string, b: string | null, font: string, color: string, width: number | string) => (
    <div style={{ position: "relative", height: lineH, width, overflow: "hidden", font, color, letterSpacing: `${f2(track)}em`, whiteSpace: "nowrap", lineHeight: `${lineH}px` }}>
      {b !== null && <div style={{ position: "absolute", left: 0, top: 0, transform: `translateY(${f2(-swap * 100)}%)` }}>{b}</div>}
      <div style={{ position: "absolute", left: 0, top: 0, transform: `translateY(${f2((1 - (b !== null ? swap : inn)) * 100)}%)` }}>{a}</div>
    </div>
  );
  const name = roll(cur, old, `500 ${size}px ${titleFont(look)}`, c.ink, Math.ceil(w) + 4);
  const index = numbers && <div style={{ flex: "none" }}>{roll(num(ch.idx), old !== null ? num(ch.prev) : null, `400 ${small + 2}px ${NUM}`, c.acc, Math.round((small + 2) * 1.3))}</div>;
  const label = params.label ? <span style={{ font: `400 ${small}px ${SANS}`, color: c.sub, letterSpacing: `${f2(0.12 + v.tracking)}em`, whiteSpace: "nowrap", opacity: f2(inn) }}>{params.label}</span> : null;

  const place: CSSProperties = layout === "tab"
    ? { right: vertical ? 56 : 60, top: vertical ? 170 : 52 }
    : layout === "under"
      ? { left: vertical ? 56 : 64, bottom: vertical ? 470 : 58 }
      : { left: vertical ? 56 : 64, top: vertical ? 170 : 52 };
  // 小角标不铺满屏:只在字后面垫一小团渐变,白底视频上也看得清
  const patch = carrier !== "plate" && layout !== "tab" && (
    <div style={{ position: "absolute", left: -50, right: -50, top: -40, bottom: -40, background: `radial-gradient(closest-side,rgba(${c.wash},${f2(0.72 * inn)}),rgba(${c.wash},0))` }} />
  );
  const plated = carrier === "plate" || layout === "tab";
  let body;
  if (layout === "under") {
    body = (
      <div style={{ position: "relative" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, paddingBottom: 8 }}>{index}{label}{name}</div>
        <div style={{ height: Math.max(2, v.rule), background: c.pop, width: `${f2(inn * 100)}%` }} />
      </div>
    );
  } else if (layout === "tab") {
    body = <div style={{ display: "flex", alignItems: "center", gap: 14 }}>{index}{label}{name}</div>;
  } else {
    body = (
      <div style={{ display: "flex", alignItems: "center", gap: 14, position: "relative", paddingLeft: 18 }}>
        <div style={{ position: "absolute", left: 0, top: "50%", width: Math.max(2, v.rule), height: `${f2(inn * 100)}%`, transform: "translateY(-50%)", background: c.pop }} />
        {index}{label}{name}
      </div>
    );
  }
  return (
    <ProField vars={offsetVars(params)} land="0.6" fill={c.wash} wash="none">
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ ...place, opacity: f2(1 - out), transform: `translateY(${f2(-out * 22)}px)`, width: "max-content", textShadow: carrier === "plate" || layout === "tab" ? "none" : `0 1px 5px rgba(${c.wash},.75)` }}>
        {patch}
        <div style={plated ? { padding: "8px 18px", ...fillCss(material, c.solid, c.acc), ...shapeCss(shape, 10), opacity: f2(inn), transformOrigin: "100% 50%" } : undefined}>{body}</div>
      </div>
    </ProField>
  );
}

export const proTopicDef: EffectDef<ProTopicParams> = {
  id: "pro-topic",
  fn: "persistent",
  addedAt: "2026-11-01",
  name: "ProTopic",
  description: "角标 · 小字挂在角上,换段时框不动,只有字在框里上下换",
  tags: ["翻转轮换"],
  selfPosition: true,
  vTier: "still",

  selfExit: true,
  defaults: {
    items: "开场,0|为什么重要,6|怎么判断,14|怎么做,24",
    label: "",
    current: 0,
    numbers: "on",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "左上竖线", value: "bracket" }, { label: "右上小底板", value: "tab" }, { label: "左下下划线", value: "under" }]),
    { key: "items", label: "章节(名称,开始秒,用 | 隔开)", type: "textarea", rows: 4 },
    { key: "label", label: "前缀小字(可空)", type: "text" },
    { key: "current", label: "没写秒数时固定第几段(0 = 平均分)", type: "range", min: 0, max: 12, step: 1 },
    { key: "numbers", label: "序号", type: "select", options: [{ label: "显示", value: "on" }, { label: "不显示", value: "off" }] },
    ...OFFSET_CONTROLS,
  ],
  Component: ProTopic,
};

// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { proFit,
  NUM, ProField, ProLabel, ProPlate, SANS, SIDE_CONTROL, bandWash, cl, depth, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proPalette, sideWash, titleFont, usePro,
  type ProCommon, type ProSide, proNumbers, type ProNumRow,
} from "./libraryKit";

export interface ProRankParams extends ProCommon {
  side: ProSide;
  /** 约定内容:每行 名称,数值;标题、单位、来源小字 */
  items: string;
  title: string;
  unit: string;
  note: string;
  /** 这张卡自己的:小标题、第几秒重新排(0 = 自动) */
  label: string;
  sortAt: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["fan", "rails", "skyline"] as const;

/**
 * 细条排名。条子先按念到的顺序伸出来,再一起挪到名次上,名次号最后才落。
 * 三种图形:从画面边插进来的细条,越靠前离观众越近 / 底部一排细柱互相换位 / 从画面角放射的光线,转到各自名次的角度。
 */
function ProRank({ params, playToken }: EffectProps<ProRankParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-rank", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const sub = (px: number) => Math.round(px * itemK);
  const rows = proNumbers(params.items, 6, { how: "sum" }).rows;
  const n = Math.max(1, rows.length);
  const order = rows.map((r, i) => ({ r, i })).sort((a, b) => b.r.value - a.r.value || a.i - b.i);
  const rankOf = rows.map((_, i) => order.findIndex((o) => o.i === i));
  const max = Math.max(1, ...rows.map((r) => r.value));
  const when = rows.map((_, i) => 0.6 + i * 0.32 + v.delay(i));
  const lastGrown = (when[n - 1] ?? 0.6) + 0.75;
  const sortAt = Number(params.sortAt) > 0 ? Number(params.sortAt) : lastGrown + 0.25;
  const pos = (i: number) => i + (rankOf[i] - i) * eSoft(prog(t, sortAt + Math.abs(rankOf[i] - i) * 0.04, 0.85));
  const sorted = eInOut(prog(t, sortAt + 0.5, 0.5));
  const grow = (i: number) => eOut(prog(t, when[i], 0.75));
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const land = f2(sortAt + 1);
  /** 这张卡是整幅舞台,底板单独摆在内容那块地方 */
  const plateAt = (box: CSSProperties) => carrier === "plate" && <div style={{ position: "absolute", ...box }}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>;
  const zBase = carrier === "plate" ? 110 : 0;
  const val = (r: ProNumRow, e: number, px: number, color: string) => (
    <span style={{ font: `400 ${px}px/1 ${NUM}`, fontVariantNumeric: "lining-nums tabular-nums", color, whiteSpace: "nowrap" }}>
      {r.text(e)}{params.unit && !r.own && r.raw && <span style={{ font: `400 ${Math.round(px * 0.5)}px ${SANS}`, marginLeft: "0.2em" }}>{params.unit}</span>}
    </span>
  );
  const head = (align: "left" | "right", px: number) => (
    <>
      <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${sub(vertical ? 30 : 24)}px ${SANS}`} style={{ marginBottom: 10, textAlign: align, ...depth(t, 0.3, 0, out) }} />
      {params.title && <div style={{ font: `600 ${proFit(params.title, Math.round(px * titleK), vertical ? 860 : 500)}px/${f2(1.25 * v.lead)} ${titleFont(look)}`, textAlign: align, ...depth(t, 0.4, 0, out) }}>{params.title}</div>}
    </>
  );
  const note = (align: "left" | "right", style?: CSSProperties) => params.note && (
    <div style={{ font: `400 ${sub(vertical ? 30 : 24)}px ${SANS}`, color: c.acc, textAlign: align, ...depth(t, sortAt + 0.6, 0, out, 0.85), ...style }}>{params.note}</div>
  );
  const rankNo = (i: number, px: number): CSSProperties => ({ font: `400 ${px}px/1 ${NUM}`, fontVariantNumeric: "lining-nums", color: rankOf[i] === 0 ? c.pop : c.acc, opacity: f2(sorted * (1 - out)) });

  if (layout === "skyline") {
    const areaL = vertical ? 90 : 500;
    const areaR = vertical ? stage.w - 90 : stage.w - 110;
    const base = vertical ? 800 : 1000;
    const Hm = vertical ? 400 : 196;
    const gap = (areaR - areaL) / n;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? "none" : bandWash(c.wash, a, vertical)} perspective={1300} origin={vertical ? "50% 20%" : "50% 60%"}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, cursor: "grab", pointerEvents: "none", transformOrigin: `50% ${base}px`, transform: `translateZ(${f2(out * -300)}px) rotateY(${f2(sway * 2.4)}deg)` }}>
          {plateAt(vertical ? { left: 60, right: 60, top: 180, height: 650 } : { left: 100, right: 100, top: 790, height: 240 })}
          <div style={{ position: "absolute", pointerEvents: "auto", ...(vertical ? { left: 90, right: 90, top: 170 } : { left: 110, width: 350, top: 790 }) }}>
            {head("left", vertical ? 62 : 44)}
            {note("left", { marginTop: 10 })}
          </div>
          <div style={{ position: "absolute", left: areaL, width: (areaR - areaL) * eOut(prog(t, 0.2, 0.9)), top: base, height: 2, background: c.acc, opacity: f2(1 - out) }} />
          {rows.map((r, i) => {
            const e = grow(i);
            const h = Math.max(2, (r.value / max) * Hm * e);
            const x = areaL + (pos(i) + 0.5) * gap;
            const top = rankOf[i] === 0;
            const z = zBase + (n - rankOf[i] * sorted * 2) * 10;
            return (
              <div key={i} style={{ position: "absolute", left: x, top: base, width: 0, height: 0, transform: `translateZ(${f2(z)}px)`, opacity: f2(cl((t - when[i]) / 0.2) * (1 - out)) }}>
                <div style={{ position: "absolute", left: top ? -5 : -2, width: top ? 10 : 4, bottom: 0, height: h, background: top ? c.pop : c.sub }} />
                <div style={{ position: "absolute", left: -gap / 2, width: gap, bottom: h + 10, textAlign: "center" }}>{val(r, e, sub(top ? (vertical ? 58 : 46) : vertical ? 44 : 36), top ? c.pop : c.sub)}</div>
                <div style={{ position: "absolute", left: -gap / 2, width: gap, top: 12, textAlign: "center", font: `400 ${proFit(r.name, sub(vertical ? 30 : 24), gap - 10, 0.6)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap" }}>{r.name}</div>
              </div>
            );
          })}
        </div>
      </ProField>
    );
  }

  // 放射版放不下太多根,超过 5 项退回细条版
  if (layout === "fan" && n <= 5) {
    // 从角上放射。竖版在右上角朝左下,横版在下角朝上
    const left = side === "left" && !vertical;
    const cx = left ? 0 : stage.w;
    const cy = vertical ? 0 : stage.h;
    const L = vertical ? 790 : 590;
    const a0 = vertical ? 250 : left ? 82 : 278;
    const a1 = vertical ? 190 : left ? 10 : 350;
    const ang = (p: number) => a0 + ((a1 - a0) * (n > 1 ? p / (n - 1) : 0.5));
    const spread = eOut(prog(t, 0.3, 1.1));
    const wash = carrier === "plate" ? "none" : sideWash(carrier, c.wash, a, left ? "left" : "right", vertical);
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, pointerEvents: "none", transformOrigin: `${cx}px ${cy}px`, transform: `translateZ(${f2(out * -300)}px) rotate(${f2(sway * 1.4 + out * (left ? -14 : 14))}deg) rotateX(${f2(sway * 3)}deg)` }}>
          {plateAt(vertical ? { left: 60, right: 60, top: 60, height: 760 } : left ? { left: 60, width: 640, top: 280, height: 750 } : { right: 60, width: 640, top: 280, height: 750 })}
          <div style={{ position: "absolute", pointerEvents: "auto", ...(vertical ? { left: 90, width: 500, top: 560 } : left ? { left: 80, width: 520, top: 270 } : { right: 80, width: 520, top: 270 }) }}>
            {head(vertical || left ? "left" : "right", vertical ? 60 : 46)}
            {note(vertical || left ? "left" : "right", { marginTop: 10 })}
          </div>
          {rows.map((r, i) => {
            const e = grow(i);
            // 先都挤在第一条的方向上,边长边展开,再转到名次的角度
            const deg = ang(pos(i) * spread);
            const len = (r.known ? 0.34 + 0.66 * (r.value / max) : 0.1) * L * e;
            const rad = (deg * Math.PI) / 180;
            const x = cx + Math.sin(rad) * len;
            const y = cy - Math.cos(rad) * len;
            const top = rankOf[i] === 0;
            const pointsLeft = Math.sin(rad) < 0;
            return (
              <div key={i} style={{ opacity: f2(cl((t - when[i]) / 0.2) * (1 - out)) }}>
                <div style={{ position: "absolute", left: cx, top: cy, width: top ? 5 : 2, height: len, background: top ? c.pop : c.sub, marginLeft: top ? -2.5 : -1, transformOrigin: "50% 0", transform: `rotate(${f2(deg + 180)}deg)` }} />
                <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0 }}>
                  <div style={{ position: "absolute", top: -14, [pointsLeft ? "right" : "left"]: 14, whiteSpace: "nowrap", display: "flex", alignItems: "baseline", gap: 12, flexDirection: pointsLeft ? "row" : "row-reverse" }}>
                    <span style={{ font: `400 ${proFit(r.name, sub(top ? (vertical ? 32 : 28) : vertical ? 28 : 24), 170, 0.7)}px ${SANS}`, color: top ? c.ink : c.sub }}>{r.name}</span>
                    {val(r, e, sub(top ? (vertical ? 56 : 46) : vertical ? 42 : 34), top ? c.pop : c.sub)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </ProField>
    );
  }

  // 默认:细条从画面边插进来,排得越靠前离观众越近;整组以画面边为轴微微张开
  const left = side === "left" && !vertical;
  const inset = carrier === "plate" ? 60 : 0;
  const Lm = (vertical ? 700 : 540) - (inset ? 110 : 0); // 底板离画面边有距离,字跟着往里收
  const rowH = (vertical ? 96 : Math.min(104, 500 / n)) * itemK;
  const topY = vertical ? 340 : (stage.h - n * rowH) / 2 + 70;
  const swing = (vertical ? 0 : left ? 15 : -15) + sway * (vertical ? 1 : 2.4);
  const wash = carrier === "plate" ? "none" : sideWash(carrier, c.wash, a, left ? "left" : "right", vertical);
  const edge = left ? "left" : "right";
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1300} origin={vertical ? "100% 50%" : `${left ? 20 : 80}% 50%`}>
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, pointerEvents: "none", transformOrigin: `${left ? 0 : 100}% 50%`, transform: `translateX(${f2((left ? -out : out) * 120)}px) rotateY(${f2(swing)}deg)` }}>
        {plateAt(vertical ? { left: 60, right: 60, top: topY - 130, height: n * rowH + 170 } : { [edge]: 60, width: 590, top: topY - 110, height: n * rowH + 150 })}
        <div style={{ position: "absolute", pointerEvents: "auto", [edge]: (vertical ? 90 : 76) + inset, top: topY - (vertical ? 170 : 150), width: vertical ? 900 : 560, textAlign: left ? "left" : "right" }}>
          {head(left ? "left" : "right", vertical ? 62 : 48)}
        </div>
        {rows.map((r, i) => {
          const e = grow(i);
          const y = topY + pos(i) * rowH;
          const top = rankOf[i] === 0;
          const len = (r.value / max) * Lm * e;
          const z = zBase + 60 - pos(i) * 40 * sorted;
          return (
            <div key={i} style={{ position: "absolute", top: y, [edge]: 0, width: 0, height: rowH, transform: `translateZ(${f2(z)}px)`, opacity: f2(cl((t - when[i]) / 0.2) * (1 - out)) }}>
              {/* 名字贴画面边,数值跟着条尖走,再短的条也不和名字打架 */}
              <div style={{ position: "absolute", [edge]: (vertical ? 90 : 100) + inset, top: 0, font: `${top ? 500 : 400} ${sub(vertical ? 34 : 28)}px/1.3 ${SANS}`, color: top ? c.ink : c.sub, whiteSpace: "nowrap" }}>{r.name}</div>
              <div style={{ position: "absolute", [edge]: 0, top: rowH * 0.56, width: Math.max(2, len), height: top ? 6 : 2, background: top ? c.pop : c.sub, opacity: top ? 1 : 0.9 }} />
              <div style={{ position: "absolute", [edge]: len + 16, top: rowH * 0.56 - (top ? 24 : 18) + (top ? 3 : 1) }}>{val(r, e, sub(top ? (vertical ? 56 : 48) : vertical ? 42 : 36), top ? c.pop : c.sub)}</div>
              {/* 名次号钉在画面边最外,排好才落下 */}
              <div style={{ position: "absolute", [edge]: (vertical ? 40 : 52) + inset, top: 2, ...rankNo(i, sub(vertical ? 36 : 30)) }}>{rankOf[i] + 1}</div>
            </div>
          );
        })}
        <div style={{ position: "absolute", pointerEvents: "auto", [edge]: (vertical ? 90 : 76) + inset, top: topY + n * rowH + 8, whiteSpace: "nowrap" }}>{note(left ? "left" : "right")}</div>
      </div>
    </ProField>
  );
}

export const proRankDef: EffectDef<ProRankParams> = {
  id: "pro-rank",
  fn: "rank",
  addedAt: "2026-11-01",
  name: "ProRank",
  description: "细条排名 · 细条从画面边插进来,按念到的顺序伸出,再挪到名次上,越靠前离观众越近;也可做底部细柱互换,或从画面角放射",
  tags: ["生长描画", "滚动计数", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "谁花得最多", note: "示例数据，请换成你的真实数字和来源" },
  defaults: {
    side: "right",
    items: "第一项,46|第二项,82|第三项,31|第四项,64",
    title: "",
    unit: "",
    note: "",
    label: "",
    sortAt: 0,
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "从画面角放射", value: "fan" }, { label: "细条从画面边插入", value: "rails" }, { label: "底部细柱互换", value: "skyline" }]),
    SIDE_CONTROL,
    { key: "items", label: "数据(名称,数值 用 | 隔开,最多 6 项,按念到的顺序写)", type: "textarea", rows: 4 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    { key: "sortAt", label: "第几秒重新排(0 = 自动)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProRank,
};

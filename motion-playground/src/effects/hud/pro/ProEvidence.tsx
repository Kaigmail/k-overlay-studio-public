// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  NUM, ProField, ProLabel, ProPlate, SANS, SIDE_CONTROL, cl, depth, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proEven, proEvenPx, proFit, proItems, proPalette, sideWash, titleFont, usePro,
  type ProCommon, type ProSide, proTimes } from "./libraryKit";

export interface ProEvidenceParams extends ProCommon {
  side: ProSide;
  /** 约定内容:每行一份材料;标题、来源小字 */
  items: string;
  title: string;
  note: string;
  /** 这张卡自己的:小标题、缺第几份(0 = 不缺)、缺的那份写什么、每份几秒 */
  label: string;
  missing: number;
  missingLabel: string;
  stepSec: number;
  times: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["desk", "shelf", "fan"] as const;
const DEMO_ITEMS = "身份证明|合同原件|付款凭证|沟通记录|交付记录|催告函";

/**
 * 材料清单:一份份到位,缺的那份留着空位并标出来。
 * 版式:纸从上方落到桌面,空的那格是虚线 / 档案一本本插上书架,缺的地方留个口,旁边那本歪过去 / 纸从手边的一个点一张张扇开。
 */
function ProEvidence({ params, playToken }: EffectProps<ProEvidenceParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-evidence", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const left = (params.side ?? "right") === "left" && !vertical;
  const sub = (px: number) => Math.round(px * itemK);
  const rows = proItems(params.items, 6).map((r) => r.filter(Boolean).join("，"));
  const n = Math.max(1, rows.length);
  const pick = Math.round(Number(params.missing) || 0);
  const miss = (pick > 0 ? Math.min(n, pick) : 0) - 1;
  const missText = params.missingLabel || "还缺这一份";
  const D = typeof params.__end === "number" ? Math.max(1, params.__end - (params.__start ?? 0)) : Infinity;
  const gap = Number(params.stepSec) > 0 ? Number(params.stepSec) : Number.isFinite(D) ? Math.min(1.3, Math.max(0.42, (D - 2.8) / n)) : 0.62;
  const when = proTimes(params.times, rows.length, (i) => 0.7 + i * gap + v.delay(i));
  const lastAt = (when[n - 1] ?? 0.7) + 0.6;
  const missAt = miss >= 0 ? lastAt : Infinity; // 都到齐了才看出缺哪份
  const missIn = eOut(prog(t, missAt, 0.5));
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const wash = carrier === "plate" ? "none" : sideWash(carrier, c.wash, a, left ? "left" : "right", vertical);
  const land = f2(lastAt + 0.6);
  const count = rows.filter((_, i) => i !== miss && t >= when[i] + 0.25).length;
  const total = n;
  const paper = carrier === "fog" ? "rgba(255,255,255,.62)" : `color-mix(in srgb,${c.solid} 78%,transparent)`;
  const heading = (room: number, labelPx: number, titlePx: number, align: "left" | "right" = "left") => (
    <>
      <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${proFit(params.label, sub(labelPx), room, 0.6)}px ${SANS}`} style={{ marginBottom: 6, textAlign: align, ...depth(t, 0.2, 0, out) }} />
      <div style={{ display: "flex", alignItems: "baseline", gap: 18, justifyContent: align === "right" ? "flex-end" : "flex-start", whiteSpace: "nowrap", ...depth(t, 0.3, 0, out) }}>
        {params.title && <span style={{ font: `600 ${proFit(params.title, Math.round(titlePx * titleK), room - 130, 0.55)}px/1.25 ${titleFont(look)}` }}>{params.title}</span>}
        <span style={{ font: `400 ${Math.round(titlePx * titleK)}px/1 ${NUM}`, fontVariantNumeric: "lining-nums tabular-nums", color: c.pop }}>{count}<span style={{ color: c.sub, fontSize: ".66em" }}> / {total}</span></span>
      </div>
    </>
  );
  const plateAt = (box: CSSProperties) => carrier === "plate" && (
    <div style={{ position: "absolute", transformStyle: "preserve-3d", ...box }}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>
  );
  const noteNode = (room: number, style: CSSProperties) => params.note && (
    <div style={{ position: "absolute", font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), room, 0.55)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(cl((t - lastAt) / 0.4) * (1 - out)), ...style }}>{params.note}</div>
  );
  const dash = `2px dashed ${c.mark}`;

  if (layout === "shelf") {
    const x0 = vertical ? 90 : left ? 70 : 1275;
    const W = vertical ? 900 : 590;
    const base = vertical ? 850 : 930;
    const maxH = vertical ? 500 : 610;
    const slot = W / n;
    const bw = Math.min(vertical ? 130 : 96, slot - 8);
    const hAt = (i: number) => maxH * (0.84 + ((i * 37) % 17) / 100);
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1500} origin={`${left || vertical ? 15 : 85}% 55%`}>
        {plateAt(vertical ? { left: 60, right: 60, top: 170, height: 720 } : { left: x0 - 20, width: W + 40, top: 90, height: 900 })}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformOrigin: `${left || vertical ? 0 : 100}% 60%`, transform: `rotateY(${f2((vertical ? 0 : left ? 12 : -12) + sway * (vertical ? 0.8 : 2))}deg) translateZ(${f2(out * -280)}px)` }}>
          <div style={{ position: "absolute", left: x0, width: W, top: vertical ? 180 : 100 }}>{heading(W, vertical ? 28 : 22, vertical ? 48 : 40)}</div>
          <div style={{ position: "absolute", left: x0 - 14, width: (W + 28) * eOut(prog(t, 0.2, 0.7)), top: base, height: 3, background: c.acc }} />
          {rows.map((text, i) => {
            const cx = x0 + slot * (i + 0.5);
            const h = hAt(i);
            const isMiss = i === miss;
            if (isMiss) {
              const words = proFit(text, sub(vertical ? 32 : 30), h - 70, 0.5);
              return (
                <div key={i} style={{ position: "absolute", left: cx - bw / 2, width: bw, top: base - h, height: h, border: dash, opacity: f2(missIn), color: c.mark, display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}>
                  <span style={{ writingMode: "vertical-rl", font: `500 ${words}px ${titleFont(look)}`, letterSpacing: ".06em", whiteSpace: "nowrap" }}>{text}</span>
                </div>
              );
            }
            const e = eSoft(prog(t, when[i], 0.6));
            // 紧挨缺口的那本到最后歪过去,一眼看出那里少了东西
            const lean = (i === miss + 1 ? -1 : i === miss - 1 ? 1 : 0) * (miss >= 0 ? missIn : 0) * 2;
            const words = proFit(text, sub(vertical ? 42 : 40), h - 70, 0.5);
            return (
              <div key={i} style={{ position: "absolute", left: cx - bw / 2, width: bw, top: base - h, height: h, background: `color-mix(in srgb,${c.acc} 20%,${paper})`, boxShadow: `inset 0 0 0 1.5px ${c.line}, inset 0 5px 0 ${c.acc}`, opacity: f2(cl((t - when[i]) / 0.15)), transformOrigin: lean < 0 ? "0% 100%" : "100% 100%", transform: `translateY(${f2((1 - e) * -300)}px) rotate(${f2(lean)}deg)`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ writingMode: "vertical-rl", font: `600 ${words}px ${titleFont(look)}`, letterSpacing: ".06em", whiteSpace: "nowrap" }}>{text}</span>
              </div>
            );
          })}
          {miss >= 0 && (
            <div style={{ position: "absolute", left: x0, width: W, top: base + 14, font: `500 ${proFit(missText, sub(vertical ? 30 : 28), W, 0.55)}px ${SANS}`, color: c.mark, whiteSpace: "nowrap", textAlign: Math.abs(miss - (n - 1) / 2) < 0.6 ? "center" : (miss + 0.5) / n > 0.5 ? "right" : "left", opacity: f2(missIn) }}>{missText}</div>
          )}
          {noteNode(W, { left: x0, top: base + (miss >= 0 ? 58 : 16) })}
        </div>
      </ProField>
    );
  }

  if (layout === "fan") {
    const dir = left ? -1 : 1;
    const px = vertical ? 1010 : left ? 80 : stage.w - 80;
    const py = vertical ? 878 : 1020;
    const L = vertical ? 760 : 590;
    const H = vertical ? 96 : 92;
    const a0 = vertical ? 6 : 6;
    const a1 = vertical ? 58 : 76;
    const angle = (i: number) => (n > 1 ? a0 + ((a1 - a0) * i) / (n - 1) : (a0 + a1) / 2);
    const align = left ? "right" : "left";
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1600} origin={`${left ? 5 : 95}% 90%`}>
        {plateAt(vertical ? { left: 60, right: 60, top: 170, height: 720 } : left ? { left: 40, width: 650, top: 90, height: 950 } : { right: 40, width: 650, top: 90, height: 950 })}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformOrigin: `${left ? 0 : 100}% 90%`, transform: `rotateY(${f2((vertical ? 0 : left ? 8 : -8) + sway * (vertical ? 0.6 : 1.6))}deg) translateZ(${f2(out * -280)}px)` }}>
          <div style={{ position: "absolute", top: vertical ? 170 : 96, ...(vertical ? { left: 70, width: 560 } : left ? { left: 70, width: 560 } : { right: 70, width: 560 }) }}>{heading(vertical ? 560 : 560, vertical ? 26 : 22, vertical ? 44 : 40, !vertical && !left ? "right" : "left")}</div>
          {rows.map((text, i) => {
            const e = eSoft(prog(t, when[i], 0.65));
            const ang = angle(i) * e * dir;
            const isMiss = i === miss;
            const shown = isMiss ? `${text} · ${missText}` : text;
            const px0 = proFit(shown, sub(vertical ? 42 : 36), L * 0.8, 0.5);
            return (
              <div key={i} style={{ position: "absolute", top: py - H / 2, height: H, width: L, left: left ? px : px - L, transformOrigin: left ? "0% 50%" : "100% 50%", transform: `rotate(${f2(ang)}deg)`, opacity: f2(isMiss ? missIn : cl((t - when[i]) / 0.18)), ...(isMiss ? { border: dash, boxSizing: "border-box" as const } : { background: paper, boxShadow: `inset 0 0 0 1.5px ${c.line}, 0 8px 22px rgba(0,0,0,.28)` }), display: "flex", alignItems: "center", justifyContent: align === "right" ? "flex-end" : "flex-start", padding: "0 24px" }}>
                <span style={{ font: `${isMiss ? 500 : 600} ${px0}px ${titleFont(look)}`, whiteSpace: "nowrap", color: isMiss ? c.mark : c.ink }}>{shown}</span>
              </div>
            );
          })}
          {noteNode(vertical ? 560 : 560, vertical ? { left: 70, top: 850 } : left ? { left: 70, top: 1040 } : { right: 170, top: 1040 })}
        </div>
      </ProField>
    );
  }

  // 默认:桌面。纸从上方落下来,影子跟着收紧,空的那格是虚线
  const cols = vertical ? 3 : 2;
  const rowsN = Math.ceil(n / cols);
  const W = vertical ? 920 : 620;
  const gapX = 18;
  const sw = (W - gapX * (cols - 1)) / cols;
  const sh = vertical ? 200 : Math.min(190, 640 / rowsN - 18);
  const deskX = vertical ? 80 : left ? 40 : 1262;
  const deskY = vertical ? 340 : 280;
  const pose = `rotateX(${vertical ? 18 : 30}deg) rotateZ(${f2((vertical ? -1.5 : left ? 3 : -3) + sway * 0.8)}deg)`;
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1500} origin={`${left || vertical ? 20 : 80}% 30%`}>
      {plateAt(vertical ? { left: 60, right: 60, top: 170, height: 720 } : left ? { left: 30, width: 650, top: 80, height: 950 } : { right: 30, width: 650, top: 80, height: 950 })}
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transform: `translateZ(${f2(out * -280)}px)` }}>
        <div style={{ position: "absolute", top: vertical ? 180 : 96, ...(vertical ? { left: 90, width: 900 } : left ? { left: 60, width: 590 } : { right: 50, width: 590 }) }}>{heading(vertical ? 900 : 590, vertical ? 28 : 22, vertical ? 50 : 42, !vertical && !left ? "right" : "left")}</div>
        <div style={{ position: "absolute", left: deskX, top: deskY, width: W, height: rowsN * (sh + 18), transformStyle: "preserve-3d", transformOrigin: "50% 40%", transform: pose }}>
          {rows.map((text, i) => {
            const col = i % cols;
            const r = Math.floor(i / cols);
            const isMiss = i === miss;
            const flPx = proEvenPx(text, sw - 44, sub(vertical ? 42 : 44), 2);
            const fl = { lines: proEven(text, sw - 44, flPx), px: flPx };
            const e = eSoft(prog(t, when[i], 0.55));
            const lift = 1 - cl(e);
            const box: CSSProperties = { position: "absolute", left: col * (sw + gapX), top: r * (sh + 18), width: sw, height: sh, boxSizing: "border-box", padding: "16px 22px" };
            if (isMiss) {
              return (
                <div key={i} style={{ ...box, border: dash, color: c.mark, opacity: f2(missIn), display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                  <div style={{ font: `500 ${proFit(missText, sub(24), sw - 44, 0.6)}px ${SANS}`, position: "absolute", top: 14, left: 22, whiteSpace: "nowrap" }}>{missText}</div>
                  <div style={{ font: `500 ${fl.px}px/1.25 ${titleFont(look)}` }}>{fl.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>
                </div>
              );
            }
            return (
              <div key={i} style={{ ...box, background: paper, boxShadow: `inset 0 0 0 1.5px ${c.line}, inset 0 4px 0 ${c.acc}, ${f2(-6 - lift * 30)}px ${f2(10 + lift * 60)}px ${f2(18 + lift * 70)}px rgba(0,0,0,${f2(0.34 - lift * 0.2)})`, opacity: f2(cl((t - when[i]) / 0.15)), transform: `translateZ(${f2(lift * 420)}px) rotateZ(${f2(lift * (i % 2 ? 7 : -6))}deg)`, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                <div style={{ position: "absolute", top: 14, left: 22, font: `400 ${sub(vertical ? 30 : 26)}px/1 ${NUM}`, fontVariantNumeric: "lining-nums", color: c.acc }}>{String(i + 1).padStart(2, "0")}</div>
                <div style={{ font: `600 ${fl.px}px/1.25 ${titleFont(look)}` }}>{fl.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>
              </div>
            );
          })}
        </div>
        {noteNode(vertical ? 900 : 590, vertical ? { left: 90, top: 856 } : left ? { left: 60, top: 1020 } : { right: 50, top: 1020 })}
      </div>
    </ProField>
  );
}

export const proEvidenceDef: EffectDef<ProEvidenceParams> = {
  id: "pro-evidence",
  fn: "checklist",
  addedAt: "2026-11-01",
  name: "ProEvidence",
  description: "材料清单 · 材料一份份到位,计数跟着涨,缺的那份留空并标出;可做纸落到桌面、档案插上书架、一叠纸扇开",
  tags: ["逐条落位", "滚动计数", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "要备齐的材料", missing: "3" },
  defaults: {
    side: "right",
    items: DEMO_ITEMS,
    title: "",
    note: "",
    label: "",
    missing: 0,
    missingLabel: "",
    stepSec: 0,
    times: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "纸落到桌面", value: "desk" }, { label: "档案插上书架", value: "shelf" }, { label: "一叠纸扇开", value: "fan" }]),
    SIDE_CONTROL,
    { key: "items", label: "材料(用 | 隔开,最多 6 份)", type: "textarea", rows: 4 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "missing", label: "缺第几份(0 = 不缺)", type: "range", min: 0, max: 6, step: 1 },
    { key: "missingLabel", label: "缺的那份写什么(可空)", type: "text" },
    { key: "stepSec", label: "每份几秒(0 = 按卡长平均分)", type: "range", min: 0, max: 15, step: 0.1, unit: "s" },
    { key: "times", label: "每条出现的秒(逗号分隔,可空)", type: "text" },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProEvidence,
};

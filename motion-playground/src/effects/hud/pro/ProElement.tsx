// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import { useId, type CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProField, ProLabel, ProPlate, SANS, SIDE_CONTROL, cl, depth, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proFit, proFlow, proItems, proPalette, sideWash, titleFont, usePro,
  type ProCommon, type ProSide, proTimes } from "./libraryKit";

export interface ProElementParams extends ProCommon {
  side: ProSide;
  /** 约定内容:每行一项;title 是齐了之后出的结论;小标题、来源小字 */
  items: string;
  title: string;
  label: string;
  note: string;
  /** 这张卡自己的:第几条不满足(0 = 都满足)、不成立时写什么、每条几秒 */
  fail: number;
  failLabel: string;
  stepSec: number;
  times: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["temple", "venn"] as const;

/**
 * 要件合成:几条逐一满足,缺一不成立,齐了才出结论。
 * 版式:几根柱子逐根立起,结论是一道横梁,柱子齐了才落下来 / 几个圆各带一条往中间靠,都叠上才出现交集和结论。
 */
function ProElement({ params, playToken }: EffectProps<ProElementParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const clipId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const k = usePro(params, "pro-element", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const left = (params.side ?? "right") === "left" && !vertical;
  const sub = (px: number) => Math.round(px * itemK);
  const rows = proItems(params.items, 6).map((r) => r.filter(Boolean).join("，"));
  const n = Math.max(1, rows.length);
  const pick = Math.round(Number(params.fail) || 0);
  const fail = (pick > 0 ? Math.min(n, pick) : 0) - 1;
  const D = typeof params.__end === "number" ? Math.max(1, params.__end - (params.__start ?? 0)) : Infinity;
  const gap = Number(params.stepSec) > 0 ? Number(params.stepSec) : Number.isFinite(D) ? Math.min(1.6, Math.max(0.5, (D - 3.4) / n)) : 0.85;
  const when = proTimes(params.times, rows.length, (i) => 0.7 + i * gap + v.delay(i));
  const lastAt = (when[n - 1] ?? 0.7) + 0.7;
  const ok = fail < 0;
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const wash = carrier === "plate" ? "none" : sideWash(carrier, c.wash, a, left ? "left" : "right", vertical);
  const land = f2(lastAt + 0.7);
  const failText = params.failLabel || "缺一不成立";
  const conclusion = params.title || "✓";
  const plateAt = (box: CSSProperties) => carrier === "plate" && (
    <div style={{ position: "absolute", transformStyle: "preserve-3d", ...box }}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>
  );
  const labelNode = (room: number, align: "left" | "right" | "center" = "left") => (
    <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${proFit(params.label, sub(vertical ? 30 : 24), room, 0.6)}px ${SANS}`} style={{ textAlign: align, ...depth(t, 0.2, 0, out) }} />
  );
  const noteNode = (room: number, style: CSSProperties) => params.note && (
    <div style={{ position: "absolute", font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), room, 0.55)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(cl((t - lastAt - 0.4) / 0.4) * (1 - out)), ...style }}>{params.note}</div>
  );

  if (layout === "venn") {
    const cx = vertical ? 540 : left ? 340 : 1570;
    const cy = vertical ? 520 : 480;
    const r = vertical ? 215 : 205;
    const d = r * 0.52;
    const pos = rows.map((_, i) => {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / n;
      return { ux: Math.cos(ang), uy: Math.sin(ang) };
    });
    const closeT = rows.map((_, i) => eSoft(prog(t, when[i], 0.75)));
    const allIn = eInOut(prog(t, lastAt, 0.6));
    const litAt = ok ? allIn : 0;
    const failIn = ok ? 0 : eOut(prog(t, lastAt, 0.5));
    const centerAt = (i: number) => {
      const away = i === fail ? 1.55 : 1 + (1 - cl(closeT[i])) * 1.2;
      return { x: cx + pos[i].ux * d * away, y: cy + pos[i].uy * d * away };
    };
    const circles = rows.map((_, i) => centerAt(i));
    const room = n > 4 ? d * 1.2 : d * 1.75;
    const fl = proFlow(conclusion, d * 1.7, Math.round((vertical ? 46 : 42) * titleK), 3, { strip: false, min: 0.55 });
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1400} origin={`${f2((cx / stage.w) * 100)}% 45%`}>
        {plateAt(vertical ? { left: 60, right: 60, top: 170, height: 720 } : { left: cx - 320, width: 640, top: 90, height: 860 })}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformOrigin: `${f2((cx / stage.w) * 100)}% 45%`, transform: `rotateY(${f2((vertical ? 0 : left ? 12 : -12) + sway * (vertical ? 1 : 2.4))}deg) rotateX(${f2(sway * 1.4)}deg) translateZ(${f2(out * -280)}px)` }}>
          {params.label && <div style={{ position: "absolute", left: cx - 300, width: 600, top: vertical ? 160 : 96 }}>{labelNode(600, "center")}</div>}
          <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
            <defs>
              {circles.reduce<{ node: React.ReactNode[]; prev: string }>((acc, p, i) => {
                const id = `${clipId}c${i}`;
                acc.node.push(<clipPath key={id} id={id} clipPath={acc.prev ? `url(#${acc.prev})` : undefined}><circle cx={p.x} cy={p.y} r={r} /></clipPath>);
                return { node: acc.node, prev: id };
              }, { node: [], prev: "" }).node}
            </defs>
            {litAt > 0 && <rect x={cx - r * 2} y={cy - r * 2} width={r * 4} height={r * 4} fill={c.acc} opacity={f2(litAt * 0.46)} clipPath={`url(#${clipId}c${n - 1})`} />}
            {circles.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={r} fill={i === fail ? "none" : `color-mix(in srgb,${c.acc} 9%,transparent)`} stroke={i === fail ? c.mark : c.ink} strokeWidth={i === fail ? 2 : 2} strokeDasharray={i === fail ? "9 8" : undefined} opacity={f2(cl((t - when[i]) / 0.3))} />
            ))}
          </svg>
          {rows.map((text, i) => {
            const p = circles[i];
            const u = pos[i];
            const tx = p.x + u.ux * r * (i === fail ? 0.3 : 0.56);
            const ty = p.y + u.uy * r * (i === fail ? 0.3 : 0.56);
            const f = proFlow(text, room * 0.84, sub(vertical ? (n < 4 ? 44 : 34) : n < 4 ? 40 : 30), 3, { strip: false, min: 0.55 });
            return (
              <div key={i} style={{ position: "absolute", left: tx - room / 2, width: room, top: ty, textAlign: "center", font: `600 ${f.px}px/1.25 ${titleFont(look)}`, color: i === fail ? c.mark : c.ink, opacity: f2(cl((t - when[i] - 0.1) / 0.3)), transform: `translateY(-50%) translateZ(26px)` }}>
                {f.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
              </div>
            );
          })}
          {litAt > 0 && (
            <div style={{ position: "absolute", left: cx - d * 0.9, width: d * 1.8, top: cy, textAlign: "center", font: `700 ${fl.px}px/1.2 ${titleFont(look)}`, color: c.pop, opacity: f2(litAt), transform: `translateY(-50%) translateZ(${f2(60 * litAt)}px) scale(${f2(0.92 + litAt * 0.08)})` }}>
              {fl.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
            </div>
          )}
          {failIn > 0 && <div style={{ position: "absolute", left: cx - 300, width: 600, top: vertical ? 866 : 860, textAlign: "center", font: `600 ${proFit(failText, Math.round((vertical ? 38 : 36) * titleK), 600, 0.55)}px ${titleFont(look)}`, color: c.mark, whiteSpace: "nowrap", opacity: f2(failIn) }}>{failText}</div>}
          {noteNode(600, { left: cx - 300, width: 600, textAlign: "center", top: vertical ? 900 : 1000 })}
        </div>
      </ProField>
    );
  }

  // 默认:柱子。逐根立起,每根旁边竖写这一条,齐了横梁才落下来
  const W = vertical ? 880 : 590;
  const x0 = vertical ? 100 : left ? 70 : 1270;
  const base = vertical ? 850 : 950;
  const beamH = vertical ? 96 : 92;
  const beamTop = vertical ? 240 : 250;
  const hang = vertical ? 60 : 96; // 悬着比落定高多少
  const colTop = beamTop + beamH;
  const H = base - colTop;
  const slot = W / n;
  const pw = Math.min(vertical ? 44 : 38, slot * 0.3);
  const drop = ok ? eSoft(prog(t, lastAt, 0.7)) : 0;
  const settled = ok ? eOut(prog(t, lastAt + 0.1, 0.5)) : 0;
  const failIn = ok ? 0 : eOut(prog(t, lastAt, 0.6));
  const hangIn = eOut(prog(t, 0.4, 0.6));
  const beamY = beamTop - hang * (1 - drop) + (1 - hangIn) * -60;
  const tiltBeam = ok ? (1 - cl(drop)) * -1.4 : failIn * (fail < n / 2 ? -3.4 : 3.4);
  const squash = ok ? Math.sin(cl((t - lastAt - 0.32) / 0.3) * Math.PI) * 0.012 : 0;
  const beamK = (ok ? 1 : 0.86);
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1400} origin={`${left || vertical ? 14 : 86}% 58%`}>
      {plateAt(vertical ? { left: 60, right: 60, top: 150, height: 740 } : { left: x0 - 26, width: W + 52, top: 70, height: 970 })}
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformOrigin: `${left || vertical ? 0 : 100}% 60%`, transform: `rotateY(${f2((vertical ? 0 : left ? 15 : -15) + sway * (vertical ? 0.8 : 2.2))}deg) translateZ(${f2(out * -280)}px)` }}>
        {params.label && <div style={{ position: "absolute", left: x0, width: W, top: vertical ? 150 : 80 }}>{labelNode(W)}</div>}
        {/* 地基 */}
        <div style={{ position: "absolute", left: x0 - 18, width: (W + 36) * eOut(prog(t, 0.2, 0.6)), top: base, height: 4, background: c.acc }} />
        <div style={{ position: "absolute", left: x0 - 38, width: (W + 76) * eOut(prog(t, 0.28, 0.6)), top: base + 10, height: 1.5, background: c.line }} />
        {rows.map((text, i) => {
          const cx = x0 + slot * (i + 0.5);
          const isFail = i === fail;
          const e = eSoft(prog(t, when[i], 0.65));
          const hNow = isFail ? H * 0.2 * e : H * e;
          const tw = slot - pw - 6;
          const px = Math.min(sub(vertical ? 40 : 40), tw - 2);
          const size = proFit(text, px, H - 20, 0.5);
          return (
            <div key={i} style={{ opacity: f2(cl((t - when[i]) / 0.15)) }}>
              <div style={{ position: "absolute", left: cx - slot / 2 + 2, width: pw, top: base - hNow, height: hNow, boxSizing: "border-box", transformOrigin: "50% 100%", transform: `scaleY(${f2(1 - squash)})`, ...(isFail ? { border: `2px dashed ${c.mark}` } : { background: `linear-gradient(90deg,color-mix(in srgb,${c.acc} 52%,transparent),color-mix(in srgb,${c.acc} 18%,transparent))`, boxShadow: `inset 0 0 0 1.5px ${c.acc}` }) }} />
              <div style={{ position: "absolute", left: cx - slot / 2 + 2 + pw + 6, width: tw, top: base - H + 8, height: H - 16, display: "flex", alignItems: "flex-end", justifyContent: "flex-start", opacity: f2(cl((t - when[i] - 0.15) / 0.3)) }}>
                <span style={{ writingMode: "vertical-rl", font: `600 ${size}px/1.1 ${titleFont(look)}`, letterSpacing: ".06em", color: isFail ? c.mark : c.ink, whiteSpace: "nowrap" }}>{text}</span>
              </div>
            </div>
          );
        })}
        {/* 横梁:齐了才落,没落之前结论看不清 */}
        <div style={{ position: "absolute", left: x0 - 18, width: W + 36, top: beamY, height: beamH, boxSizing: "border-box", opacity: f2(hangIn), transformOrigin: "50% 100%", transform: `rotate(${f2(tiltBeam)}deg) translateZ(${f2(14 + settled * 12)}px) scale(${beamK})`, background: !ok ? "transparent" : carrier === "fog" ? `rgba(255,255,255,${f2(0.2 + settled * 0.45)})` : `color-mix(in srgb,${c.solid} ${f2(40 + settled * 44)}%,transparent)`, boxShadow: ok ? `inset 0 0 0 2px ${settled > 0.3 ? c.ink : c.line}, 0 ${f2(4 + settled * 14)}px ${f2(10 + settled * 26)}px rgba(0,0,0,${f2(0.12 + settled * 0.22)})` : `inset 0 0 0 2px ${c.line}`, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 18px" }}>
          <span style={{ font: `700 ${proFit(conclusion, Math.round((vertical ? 58 : 50) * titleK), W - 10, 0.5)}px/1 ${titleFont(look)}`, whiteSpace: "nowrap", color: ok ? c.pop : c.sub, opacity: f2(ok ? 0.1 + settled * 0.9 : 0.34) }}>{conclusion}</span>
        </div>
        {failIn > 0 && <div style={{ position: "absolute", left: x0, width: W, textAlign: "center", top: base + 18, font: `600 ${proFit(failText, Math.round((vertical ? 34 : 38) * titleK), W, 0.55)}px ${titleFont(look)}`, color: c.mark, whiteSpace: "nowrap", opacity: f2(failIn) }}>{failText}</div>}
        {noteNode(W, { left: x0, top: vertical ? base + 18 + (failIn > 0 ? 44 : 0) : base + (failIn > 0 ? 62 : 22) })}
      </div>
    </ProField>
  );
}

export const proElementDef: EffectDef<ProElementParams> = {
  id: "pro-element",
  fn: "outline",
  addedAt: "2026-11-01",
  name: "ProElement",
  description: "要件合成 · 几条逐一满足,缺一不成立,齐了才出结论;可做柱子立齐后横梁落下、几个圆靠拢出现交集",
  tags: ["逐条落位", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "违约责任（示例）" },
  defaults: {
    side: "left",
    items: "存在有效合同|对方有违约行为|造成实际损失|行为与损失有因果",
    title: "",
    label: "",
    note: "",
    fail: 0,
    failLabel: "",
    stepSec: 0,
    times: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "柱子撑横梁", value: "temple" }, { label: "圆圈交集", value: "venn" }]),
    SIDE_CONTROL,
    { key: "items", label: "要件(用 | 隔开,最多 6 条)", type: "textarea", rows: 4 },
    { key: "title", label: "齐了之后的结论", type: "text" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "fail", label: "第几条不满足(0 = 都满足)", type: "range", min: 0, max: 6, step: 1 },
    { key: "failLabel", label: "不成立时写什么(可空)", type: "text" },
    { key: "stepSec", label: "每条几秒(0 = 按卡长平均分)", type: "range", min: 0, max: 15, step: 0.1, unit: "s" },
    { key: "times", label: "每条出现的秒(逗号分隔,可空)", type: "text" },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProElement,
};

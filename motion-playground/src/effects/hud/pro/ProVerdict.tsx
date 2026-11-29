// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProBand, ProField, ProPlate, ProSpace, SANS, SIDE_CONTROL, cl, depth, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proFit, proFlow, proItems, proPalette, proSpaceWidth, proTextW, sideWash, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProVerdictParams extends ProCommon {
  side: ProSide;
  /** 约定内容:结论、小字 */
  text: string;
  note: string;
  turnAt: number;
  /** 这张卡自己的:几行依据(| 隔开,可空) */
  basis: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["hinge", "collapse", "band"] as const;
const DEMO = "这笔费用，不该由你承担。";

/**
 * 结论页。版式:
 * 收束 = 几行依据先占满,再缩成小字退到上角,一句大字结论从深处推上来 /
 * 立起 = 依据躺在地面上,结论是一面墙,沿地线从平放立起来 /
 * 让位 = 下沿通栏,依据被结论从右边推着缩到左边一小列。
 * 没填依据时,只有结论自己的动作,不留空位。
 */
function ProVerdict({ params, playToken }: EffectProps<ProVerdictParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-verdict", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const font = titleFont(look);
  const front = carrier === "plate" ? 60 : 0;
  const text = (params.text ?? "").trim();
  const note = (params.note ?? "").trim();
  const basis = proItems(params.basis, 5).map((p) => p.join("，"));
  const n = basis.length;
  // 依据一行行上来,念完才收。没有依据就直接到结论
  const turn = Number(params.turnAt) > 0 ? Number(params.turnAt) : n ? 0.5 + n * 0.42 + 0.75 + v.delay(1) : 0.3;
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;
  const small = Math.round((vertical ? 30 : 25) * itemK);

  const noteNode = (at: number, room: number) => note && (
    <div style={{ font: `400 ${proFit(note, Math.round((vertical ? 30 : 24) * itemK), room)}px ${SANS}`, color: c.acc, whiteSpace: "nowrap", marginTop: 22, ...depth(t, at, front, out) }}>{note}</div>
  );

  if (layout === "hinge") {
    // 墙和地:地上躺着依据,墙沿地线立起。人站在另一边,像这句话立在他身旁
    const room = vertical ? 880 : 590;
    const flow = proFlow(text, room, (vertical ? 118 : 96) * titleK, vertical ? 3 : 4);
    const wall = eSoft(prog(t, turn, 1));
    const hinge = eOut(prog(t, 0.15, 0.7));
    const left = vertical ? 100 : side === "right" ? stage.w - room - 50 : 50;
    const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
    const floorPx = Math.round((vertical ? 44 : 38) * itemK);
    return (
      <ProField vars={offsetVars(params)} land={f2(turn + 1)} fill={c.wash} wash={sideWash(carrier, c.wash, a, side, vertical)} perspective={1100} origin={vertical ? "50% 20%" : `${f2(((left + room / 2) / stage.w) * 100)}% 30%`}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left, top: vertical ? 560 : 590, width: room, color: c.ink, transform: `translateY(${f2(out * 50)}px) translateZ(${f2(out * -200)}px)` }}>
          {/* 墙:底边贴着地线,从平放转到竖直 */}
          <div style={{ position: "absolute", left: 0, right: 0, bottom: "100%", transformOrigin: "50% 100%", transform: `rotateX(${f2((1 - wall) * 88)}deg)`, opacity: f2(cl((t - turn) / 0.2) * (1 - out)), paddingBottom: 18 }}>
            {carrier === "plate" && <div style={{ position: "absolute", inset: "-28px -30px 0", background: c.solid }} />}
            {flow.lines.map((l, i) => <div key={i} style={{ position: "relative", font: `600 ${flow.px}px/1.24 ${font}`, whiteSpace: "nowrap", color: c.pop }}>{l}</div>)}
          </div>
          {/* 地线 */}
          <div style={{ height: Math.max(3, v.rule + 1), background: c.acc, transformOrigin: "0% 50%", transform: `scaleX(${f2(hinge * (1 - out))})` }} />
          {/* 地面:躺平的几行依据,落定后压淡 */}
          <div style={{ transformOrigin: "50% 0%", transform: "rotateX(62deg)", paddingTop: 8, paddingBottom: carrier === "plate" ? 14 : 0, background: carrier === "plate" ? c.solid : "none", opacity: f2(carrier === "plate" ? 1 - out : 1) }}>
            {basis.map((b, i) => {
              const at = 0.5 + i * 0.42 + v.delay(i);
              const e = eOut(prog(t, at, 0.7));
              return <div key={i} style={{ font: `400 ${proFit(b, floorPx, room * 0.86)}px/1.5 ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(cl((t - at) / 0.3) * (1 - out) * (1 - eInOut(prog(t, turn, 0.8)) * 0.16)), transform: `translateY(${f2((1 - e) * 120)}px)` }}>{b}</div>;
            })}
            {note && <div style={{ font: `400 ${proFit(note, floorPx, room * 0.86)}px/1.5 ${SANS}`, color: c.acc, whiteSpace: "nowrap", marginTop: 8, opacity: f2(cl((t - turn - 0.7) / 0.4) * (1 - out)) }}>{note}</div>}
          </div>
        </div>
      </ProField>
    );
  }

  if (layout === "band") {
    // 依据在左,被结论推着缩小;结论从分界线后面横向揭出来
    const fullW = stage.w - (vertical ? 180 : 220);
    const squeeze = eInOut(prog(t, turn, 0.8));
    const big = Math.round((vertical ? 48 : 46) * itemK);
    const colW = n ? (vertical ? fullW : 440) : 0;
    const room = vertical ? fullW : fullW - colW - 60;
    const flow = proFlow(text, room, (vertical ? 104 : 96) * titleK, vertical ? 3 : 2);
    const wipe = eInOut(prog(t, turn + 0.15, 0.85));
    const widest = Math.max(1, ...basis.map((b) => proTextW(b, proFit(b, big, fullW))));
    const scale = 1 - squeeze * (1 - Math.min(small / big, (colW - 12) / widest));
    return (
      <ProBand t={t} out={out} carrier={carrier} vars={offsetVars(params)} look={look} v={v} land={f2(turn + 1)}>
        {plate}
        <div style={{ display: vertical ? "block" : "flex", alignItems: "flex-end", gap: 30, minHeight: vertical ? undefined : Math.max(flow.lines.length * flow.px * 1.28, 170), position: "relative", transformStyle: "preserve-3d", transform: `translateZ(${front}px)` }}>
          {n > 0 && (
            <div style={{ width: colW, flexShrink: 0, height: vertical ? Math.round(n * small * 1.6) + 18 : undefined, position: "relative", alignSelf: "stretch" }}>
              <div style={{ position: "absolute", left: 0, bottom: vertical ? 18 : 0, transformOrigin: "0% 100%", transform: `scale(${f2(scale)})`, width: fullW }}>
                {basis.map((b, i) => {
                  const at = 0.5 + i * 0.42 + v.delay(i);
                  return <div key={i} style={{ font: `400 ${proFit(b, big, fullW)}px/1.6 ${SANS}`, color: squeeze > 0.5 ? c.sub : c.ink, whiteSpace: "nowrap", opacity: f2(cl((t - at) / 0.35) * (1 - out) * (1 - squeeze * 0.2)), transform: `translateX(${f2((1 - eOut(prog(t, at, 0.6))) * -36)}px)` }}>{b}</div>;
                })}
              </div>
            </div>
          )}
          {n > 0 && !vertical && <div style={{ width: v.rule, alignSelf: "stretch", background: c.acc, flexShrink: 0, transformOrigin: "50% 100%", transform: `scaleY(${f2(eOut(prog(t, turn, 0.6)) * (1 - out))})` }} />}
          <div style={{ flex: 1, clipPath: `inset(-20% ${f2((1 - wipe) * 100)}% -20% 0)`, opacity: f2(1 - out) }}>
            {flow.lines.map((l, i) => <div key={i} style={{ font: `600 ${flow.px}px/1.26 ${font}`, whiteSpace: "nowrap", color: c.pop }}>{l}</div>)}
          </div>
        </div>
        {noteNode(turn + 0.8, fullW)}
      </ProBand>
    );
  }

  // 收束:依据缩成上角小字,大字结论从深处推上来
  const room = proSpaceWidth(carrier, stage.w, vertical);
  const flow = proFlow(text, room, (vertical ? 124 : 100) * titleK, vertical ? 3 : 4);
  const big = Math.round((vertical ? 56 : 46) * itemK);
  const bigLead = 1.55;
  const smallLead = 1.5;
  const fits = basis.map((b) => proFit(b, big, room));
  const bigH = fits.reduce((a, p) => a + p * bigLead, 0);
  const smallH = n * small * smallLead;
  const verdictH = flow.lines.length * flow.px * 1.22;
  const gap = n ? 34 : 0;
  const totalH = Math.max(bigH, smallH + gap + verdictH);
  const squeeze = eInOut(prog(t, turn, 0.75));
  const rule = eOut(prog(t, turn + 0.1, 0.7));
  const rise = eSoft(prog(t, turn + 0.2, 0.85));
  const topBig = (totalH - bigH) / 2;
  let yBig = topBig;
  return (
    <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={f2(turn + 1.1)}>
      {plate}
      <div style={{ position: "relative", height: totalH, transformStyle: "preserve-3d", transform: `translateZ(${front}px)` }}>
        {basis.map((b, i) => {
          const at = 0.5 + i * 0.42 + v.delay(i);
          const px = fits[i];
          const y0 = yBig;
          yBig += px * bigLead;
          const y1 = i * small * smallLead;
          const scale = 1 - squeeze * (1 - small / px);
          const y = y0 + (y1 - y0) * squeeze;
          // 后面的行先走,像被一起收拢
          return (
            <div key={i} style={{ position: "absolute", left: 0, top: 0, font: `400 ${px}px/${bigLead} ${SANS}`, whiteSpace: "nowrap", color: squeeze > 0.4 ? c.sub : c.ink, transformOrigin: "0% 0%", opacity: f2(cl((t - at) / 0.3) * (1 - out)), transform: `translateY(${f2(y)}px) translateZ(${f2((1 - eOut(prog(t, at, 0.7))) * -260 - squeeze * (carrier === "plate" ? 0 : 60))}px) scale(${f2(scale)})` }}>{b}</div>
          );
        })}
        <div style={{ position: "absolute", left: 0, top: n ? smallH + gap / 2 : -28, width: n ? `${f2(rule * 100)}%` : `${f2(rule * 120)}px`, height: v.rule, background: c.acc, opacity: f2(1 - out) }} />
        <div style={{ position: "absolute", left: 0, top: smallH + gap, opacity: f2(cl((t - turn - 0.2) / 0.3) * (1 - out)), transform: `translateZ(${f2(30 + (1 - rise) * -560)}px)`, transformOrigin: "0% 0%" }}>
          {flow.lines.map((l, i) => <div key={i} style={{ font: `600 ${flow.px}px/1.22 ${font}`, whiteSpace: "nowrap", color: c.pop }}>{l}</div>)}
        </div>
      </div>
      {noteNode(turn + 0.8, room)}
    </ProSpace>
  );
}

export const proVerdictDef: EffectDef<ProVerdictParams> = {
  id: "pro-verdict",
  fn: "verdict",
  addedAt: "2026-11-01",
  name: "ProVerdict",
  description: "结论页 · 几行依据先占满,再缩成上角小字,一句大字结论从深处推上来;也可沿地线立起、下沿让位",
  tags: ["塌缩收拢", "推近定格"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { basis: "合同里没有这项约定|对方拿不出证据|已经过了三年时效" },
  defaults: {
    side: "right",
    basis: "",
    text: DEMO,
    note: "",
    turnAt: 0,
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "结论沿地线立起", value: "hinge" }, { label: "依据缩小,结论推上来", value: "collapse" }, { label: "下沿让位", value: "band" }]),
    SIDE_CONTROL,
    { key: "basis", label: "依据(可空,用 | 隔开)", type: "textarea", rows: 3 },
    { key: "text", label: "结论", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    { key: "turnAt", label: "第几秒出结论(0 = 自动)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProVerdict,
};

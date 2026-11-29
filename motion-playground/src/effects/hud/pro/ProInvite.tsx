// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { ProField, SANS, bandWash, cl, eInOut, eOut, f2, mediaControl, prog, proControls, proDefaults, proFit, proFlow, proNoTail, proPalette, proTextW, spotWash, titleFont, usePro, type ProCommon } from "./libraryKit";

export interface ProInviteParams extends ProCommon {
  /** 约定内容:一句号召、姓名、小字、头像 */
  title: string;
  name: string;
  note: string;
  img: string;
  /** 这张卡自己的:按钮上的字,空时只有 + */
  button: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["gather", "tower", "floor"] as const;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/**
 * 一句邀请:一根线托着一句话,线收拢成一颗关注按钮,按下去,加号变成勾。
 * 版式:下沿横线向中间收 / 竖排一句话,竖线向下收 / 地上一圈细环收成按钮。
 */
function ProInvite({ params, playToken }: EffectProps<ProInviteParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-invite", LAYOUTS, playToken);
  const { t, look, carrier, layout, v, titleK, itemK } = k;
  const out = eInOut(k.exit(0.8));
  const c = proPalette(carrier, look);
  const font = titleFont(look);
  const sub = (px: number) => Math.round(px * itemK);
  const title = params.title ?? "";
  const a = eInOut(prog(t, 0.05, 0.7)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const gatherAt = 1.35 + v.delay(2);
  const gather = eInOut(prog(t, gatherAt, 0.75));
  const solid = cl((gather - 0.72) / 0.28);
  const pressAt = gatherAt + 1.15;
  const press = prog(t, pressAt, 0.34);
  const dip = Math.sin(Math.PI * press) * 0.07;
  const done = eOut(prog(t, pressAt + 0.12, 0.4));
  const land = f2(pressAt + 0.5);
  const bPx = sub(vertical ? 58 : 50);
  const pillH = Math.round(bPx * 2.15);
  const pillW = Math.round(pillH * 1.1 + (params.button ? proTextW(params.button, bPx) + bPx * 0.6 : 0));
  const gone = 1 - out;

  /** 按钮里的字:加号一笔变勾,不换字体 */
  const face = (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: bPx * 0.35, height: "100%", color: done > 0.5 ? c.ink : c.onPop, opacity: f2(cl((solid - 0.4) / 0.6)), whiteSpace: "nowrap", font: `600 ${bPx}px/1 ${SANS}` }}>
      <svg width={bPx * 0.8} height={bPx * 0.8} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
        <path d={`M${lerp(4, 4, done)} ${lerp(12, 13, done)} L${lerp(20, 10, done)} ${lerp(12, 19, done)}`} />
        <path d={`M${lerp(12, 10, done)} ${lerp(4, 19, done)} L${lerp(12, 21, done)} ${lerp(20, 6, done)}`} />
      </svg>
      {params.button && <span>{params.button}</span>}
    </div>
  );
  const fill = done > 0 ? `color-mix(in srgb,${c.pop} ${f2((1 - done) * 100)}%,transparent)` : c.pop;
  /** 线到按钮:x0-x1 是线,落到中心 cx,粗细从细线长到按钮高。竖线同理 */
  const beam = (horizontal: boolean, at: number, from: number, to: number, cMain: number, grow: number, outMove: CSSProperties) => {
    const len = lerp((to - from) * grow, pillW, gather);
    const main = lerp((from + to) / 2, cMain, gather);
    const th = lerp(v.rule, pillH, gather);
    const lenV = horizontal ? len : lerp((to - from) * grow, pillH, gather);
    const thV = horizontal ? th : lerp(v.rule, pillW, gather);
    return (
      <div style={{ position: "absolute", ...(horizontal ? { left: main - lenV / 2, top: at - thV / 2, width: lenV, height: thV } : { top: main - lenV / 2, left: at - thV / 2, height: lenV, width: thV }), background: fill, borderRadius: pillH / 2, boxShadow: `inset 0 0 0 2px ${f2(done) === "0.00" ? "transparent" : c.pop},0 ${f2(14 * solid)}px ${f2(34 * solid)}px rgba(0,0,0,${f2(0.3 * solid)})`, transform: `scale(${f2(1 - dip)})`, opacity: f2(gone), ...outMove }}>{solid > 0 && face}</div>
    );
  };
  const avatar = params.img && (
    <div style={{ width: pillH * 1.1, height: pillH * 1.1, borderRadius: "50%", overflow: "hidden", flex: "none", boxShadow: `0 0 0 2px ${c.pop}`, position: "relative" }}><MediaImg className="pro-media" src={params.img} tStart={params.__start ?? 0} /></div>
  );
  const nameBlock = (room: number, align: "left" | "right") => (params.name || params.note || params.img) && (
    <div style={{ display: "flex", alignItems: "center", gap: 18, flexDirection: align === "right" ? "row-reverse" : "row", textAlign: align, opacity: f2(cl((t - gatherAt - 0.45) / 0.4) * gone), transform: `translateX(${f2((1 - eOut(prog(t, gatherAt + 0.4, 0.6))) * (align === "right" ? 34 : -34))}px)` }}>
      {avatar}
      <div>
        {params.name && <div style={{ font: `600 ${proFit(params.name, sub(vertical ? 44 : 38), room, 0.55)}px/1.3 ${font}`, color: c.ink, whiteSpace: "nowrap" }}>{params.name}</div>}
        {params.note && <div style={{ font: `400 ${proFit(params.note, sub(vertical ? 30 : 25), room, 0.55)}px/1.45 ${SANS}`, color: c.sub, whiteSpace: "nowrap" }}>{params.note}</div>}
      </div>
    </div>
  );
  const lines = (fl: { lines: string[]; px: number }, style: CSSProperties, vert = false) => (
    <div style={{ font: `600 ${fl.px}px/1.3 ${font}`, color: c.ink, ...(vert ? { writingMode: "vertical-rl", letterSpacing: ".08em", display: "flex", flexDirection: "column", gap: fl.px * 0.2 } : {}), ...style }}>
      {fl.lines.map((l, i) => (
        <div key={i} className="pro-mask-line"><div style={{ transform: vert ? `translateY(${f2((1 - eOut(prog(t, 0.3 + i * 0.14 + v.delay(i), 0.8))) * -104 + out * 104)}%)` : `translateY(${f2((1 - eOut(prog(t, 0.3 + i * 0.14 + v.delay(i), 0.8))) * 104 + out * 104)}%)` }}>{l}</div></div>
      ))}
    </div>
  );
  const draw = eOut(prog(t, 0.1, 0.9));

  if (layout === "tower") {
    // 竖排一句话贴着画面边,旁边一根通顶的竖线向下收成按钮
    const X = vertical ? stage.w - 90 : stage.w - 74;
    const tPx = Math.round((vertical ? 92 : 96) * titleK);
    const fl = proFlow(title, (vertical ? 620 : 720) / 1.08 - tPx, tPx, 2, { strip: false, min: 0.5 });
    const top = vertical ? 170 : 70, bottom = vertical ? 870 : 1010;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? `linear-gradient(270deg,${c.solid} 0 ${f2(a * 16)}%,transparent ${f2(a * 16)}%)` : spotWash(c.wash, a, vertical ? 88 : 90, vertical ? 26 : 50, vertical ? 44 : 22, vertical ? 34 : 78)} perspective={1500} origin="90% 50%">
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ inset: 0, cursor: "default", pointerEvents: "none" }}>
          {lines(fl, { position: "absolute", right: stage.w - X + 46, top: top + 10, pointerEvents: "auto", transform: `translateZ(${f2((1 - a) * -300)}px) rotateY(${f2(sway * 2.2 - 6)}deg)`, transformOrigin: "100% 50%" }, true)}
          {beam(false, X - pillW / 2, top, bottom, bottom - pillH / 2, draw, { transform: `translateY(${f2(out * 120)}px) scale(${f2(1 - dip)})` })}
          <div style={{ position: "absolute", right: stage.w - X + pillW + 30, top: bottom - pillH * 1.1 + 2 }}>{nameBlock(vertical ? 520 : 420, "right")}</div>
        </div>
      </ProField>
    );
  }

  if (layout === "floor") {
    // 地上一圈细环围着人,一句话立在环前;环收到前方,落成一颗按钮
    const cx = stage.w / 2;
    const cy = vertical ? 720 : 880;
    const rx = lerp(vertical ? 490 : 860, pillW / 2, gather), ry = lerp(vertical ? 100 : 150, pillH / 2, gather);
    const by = vertical ? 810 : 985;
    const y = lerp(cy, by, gather);
    const fl = proNoTail(proFlow(title, vertical ? 880 : 1400, Math.round((vertical ? 104 : 82) * titleK), vertical ? 4 : 2, { strip: false, min: 0.45 }), title, vertical ? 880 : 1400);
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? (vertical ? `linear-gradient(180deg,${c.solid} 0 ${f2(a * 46)}%,transparent ${f2(a * 46)}%)` : `linear-gradient(0deg,${c.solid} 0 ${f2(a * 28)}%,transparent ${f2(a * 28)}%)`) : bandWash(c.wash, a, vertical)} perspective={1500} origin="50% 80%">
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ inset: 0, cursor: "default", pointerEvents: "none" }}>
          {lines(fl, { position: "absolute", left: 90, right: 90, textAlign: "center", ...(vertical ? { top: 190 } : { bottom: 170 }), transform: `translateZ(${f2((1 - a) * -300)}px) rotateX(${f2(vertical ? 0 : 6 + sway)}deg)`, transformOrigin: "50% 100%" })}
          <div style={{ position: "absolute", left: cx - rx, top: y - ry, width: rx * 2, height: ry * 2, borderRadius: lerp(0, pillH / 2, solid) ? `${f2(lerp(rx, pillH / 2, solid))}px / ${f2(lerp(ry, pillH / 2, solid))}px` : "50%", boxShadow: `inset 0 0 0 ${f2(Math.max(2, v.rule))}px ${c.pop},0 ${f2(14 * solid)}px ${f2(34 * solid)}px rgba(0,0,0,${f2(0.3 * solid)})`, background: solid > 0 ? `color-mix(in srgb,${c.pop} ${f2(solid * (1 - done) * 100)}%,transparent)` : "transparent", clipPath: gather > 0 ? undefined : `inset(0 ${f2((1 - draw) * 50)}% 0 ${f2((1 - draw) * 50)}%)`, transform: `translateY(${f2(out * 150)}px) scale(${f2(1 - dip)})`, opacity: f2(gone) }}>{solid > 0 && face}</div>
          <div style={{ position: "absolute", right: cx + pillW / 2 + 28, top: by - pillH * 0.55 }}>{nameBlock(vertical ? 380 : 620, "right")}</div>
        </div>
      </ProField>
    );
  }

  // 默认:下沿一根通栏细线托着一句话,线向中间收成按钮,这句话留在按钮上方
  const Y = vertical ? 810 : 985;
  const pad = vertical ? 70 : 110;
  const f0 = proFlow(title, stage.w - pad * 2 - 80, Math.round((vertical ? 112 : 96) * titleK), vertical ? 4 : 2, { strip: false, min: 0.42 });
  // 横版两行时收小,不碰下巴
  const fl = proNoTail(!vertical && f0.lines.length > 1 ? proFlow(title, stage.w - pad * 2 - 80, Math.min(f0.px, Math.round(76 * titleK)), 2, { strip: false, min: 0.42 }) : f0, title, stage.w - pad * 2);
  const lift = eInOut(prog(t, gatherAt, 0.7));
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? (vertical ? `linear-gradient(180deg,${c.solid} 0 ${f2(a * 46)}%,transparent ${f2(a * 46)}%)` : `linear-gradient(0deg,${c.solid} 0 ${f2(a * 30)}%,transparent ${f2(a * 30)}%)`) : bandWash(c.wash, a, vertical)} perspective={1500} origin="50% 85%">
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ inset: 0, cursor: "default", pointerEvents: "none" }}>
        {lines(fl, { position: "absolute", left: pad, right: pad, bottom: stage.h - Y + 26 + lift * (pillH / 2 + 2), textAlign: "center", transform: `translateZ(${f2((1 - a) * -320 + lift * 26)}px) rotateX(${f2(vertical ? 0 : 7 + sway)}deg)`, transformOrigin: "50% 100%" })}
        {beam(true, Y, pad, stage.w - pad, stage.w / 2, draw, { transform: `translateY(${f2(out * 120)}px) scale(${f2(1 - dip)})` })}
        <div style={{ position: "absolute", right: stage.w / 2 + pillW / 2 + 28, top: Y - pillH * 0.55 }}>{nameBlock(vertical ? 360 : 700, "right")}</div>
      </div>
    </ProField>
  );
}

export const proInviteDef: EffectDef<ProInviteParams> = {
  id: "pro-invite",
  hideControls: ["material",  "shape"],
  fn: "cta",
  addedAt: "2026-11-01",
  name: "ProInvite",
  description: "一句邀请 · 细线托着一句话,线收拢成关注按钮,按下去加号变成勾;可竖排、可地上一圈环",
  tags: ["3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { button: "关注" },
  defaults: { title: "想听下一期，点个关注", name: "", note: "", img: "", button: "", ...proDefaults("carrier"), ...OFFSET_DEFAULTS },
  controls: [
    ...proControls("carrier", [{ label: "下沿横线收成按钮", value: "gather" }, { label: "竖排,竖线收成按钮", value: "tower" }, { label: "地上一圈环收成按钮", value: "floor" }]),
    { key: "title", label: "一句号召", type: "text" },
    { key: "button", label: "按钮上的字(可空,空时只有 +)", type: "text" },
    { key: "name", label: "姓名(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    mediaControl("img", "头像(可空)"),
    ...OFFSET_CONTROLS,
  ],
  Component: ProInvite,
};

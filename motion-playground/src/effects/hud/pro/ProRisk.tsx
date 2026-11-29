// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProField, ProLabel, ProPlate, SANS, SIDE_CONTROL, cl, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proFit, proFlow, proItems, proPalette, proTextW, sideWash, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProRiskParams extends ProCommon {
  side: ProSide;
  /** 约定内容:那处有问题的话、正确说法、来源小字 */
  items: string;
  text: string;
  note: string;
  /** 这张卡自己的:小标题、这句前后的正文(留空用灰条代替)、第几秒框出来 */
  label: string;
  before: string;
  after: string;
  markAt: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["lift", "part", "scan"] as const;
const DEMO_OLD = "口头说好的就算数";
const DEMO_NEW = "写进合同的才算数";
// 灰条每行的长度,故意不齐,才像一段真正文
const BAR_A = [0.97, 0.91, 0.72];
const BAR_B = [0.95, 0.99, 0.84, 0.58];

/**
 * 风险提示:一段整洁的正文,只有一处是字,其余是灰条。那一处被框出来再放大。
 * 版式:那句话抬到眼前,其余压暗 / 上下文往两边让开,给它腾地方 / 一根阅读线一行行往下走,走到它停住。
 */
function ProRisk({ params, playToken }: EffectProps<ProRiskParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-risk", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? (layout === "lift" ? "left" : "right");
  const left = side === "left" || vertical;
  const sub = (px: number) => Math.round(px * itemK);

  const phrase = proItems(params.items, 4).map((p) => p.join("，")).join("；");
  const label = params.label || "";
  const W = vertical ? 880 : 540;
  const x = vertical ? 100 : left ? 74 : stage.w - W - 74;
  const K = layout === "part" ? 1.75 : layout === "scan" ? 1.28 : 1.5;
  const bodyPx = sub(vertical ? 36 : 28);
  const rowH = Math.round(bodyPx * 1.72);
  const flow = proFlow(phrase, W / K - 40, Math.round((vertical ? 74 : 62) * titleK) / K, 3, { min: 0.6 });
  const pxB = flow.px;
  const lineH = pxB * 1.34;
  const baseH = flow.lines.length * lineH + 14;
  const boxW = Math.min(W / K, Math.max(...flow.lines.map((l) => proTextW(l, pxB))) + 28);

  const hasCtx = !!(params.before || params.after);
  const ctx = (s: string, fall: number[]) => hasCtx ? proFlow(s, W, bodyPx, 3, { strip: false, min: 0.7 }).lines.map((text) => ({ text, w: 1 })) : fall.slice(0, vertical && flow.lines.length > 1 ? 2 : fall.length).map((w) => ({ text: "", w }));
  const pre = ctx(params.before, layout === "scan" ? [0.93, 0.98, 0.76, ...BAR_A] : BAR_A);
  const post = ctx(params.after, layout === "scan" ? [...BAR_B, 0.9] : BAR_B);

  const lineAt = (i: number) => 0.35 + i * 0.05 + v.delay(1);
  const allLines = pre.length + 1 + post.length;
  const scanDur = layout === "scan" ? 1.9 : 0;
  const markAt = Number(params.markAt) > 0 ? Number(params.markAt) : lineAt(allLines) + 0.55 + scanDur;
  const scanK = eInOut(prog(t, lineAt(allLines) + 0.3, scanDur || 0.01));
  const draw = eOut(prog(t, markAt, 0.55));
  const liftAt = markAt + 0.55;
  const grow = eSoft(prog(t, liftAt, 0.85));
  const growFlat = cl(grow);
  const newAt = liftAt + 0.75;
  const newIn = eOut(prog(t, newAt, 0.6));
  const land = f2(newAt + 0.7);
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;

  const flowNew = proFlow(params.text ?? "", W, sub(vertical ? 46 : 40), 2, { min: 0.65 });
  const newH = params.text ? flowNew.lines.length * flowNew.px * 1.36 + 26 : 0;
  // 一段字的上下位置:以中线为准往两边排
  const preH = pre.length * rowH;
  const postH = post.length * rowH;
  const openUp = layout === "part" ? ((K - 1) * baseH) / 2 + newH / 2 + 18 : 0;
  const openDown = layout === "part" ? ((K - 1) * baseH) / 2 + newH / 2 + 18 : 0;
  const spread = eInOut(prog(t, liftAt, 0.85));
  const headRoom = vertical ? 80 : 66;
  const noteH = params.note ? 44 : 0;
  // 整段按最后停住的样子量:下面不碰人脸(竖版)、不出画,放不下先往上挪
  const below = Math.max(baseH / 2 + postH + openDown, (K * baseH) / 2 + 18 + newH) + noteH;
  const above = baseH / 2 + preH + openUp + headRoom;
  const [minTop, maxBottom] = vertical ? [170, 880] : [90, 1020];
  const cy = Math.max(minTop + above, Math.min(vertical ? 540 : 560, maxBottom - below));
  const scroll = layout === "scan" ? (1 - scanK) * (preH * 0.55) : 0;
  const phraseTop = cy - baseH / 2 + scroll;
  const paraTop = phraseTop - preH;
  const ruler = paraTop + (preH + baseH / 2 - 8) * scanK;
  const dimCtx = layout === "lift" ? 0.28 : layout === "part" ? 0.42 : 0.3;
  const dim = 1 + (dimCtx - 1) * eInOut(prog(t, markAt + 0.2, 0.6));
  const readDim = (y: number) => (layout === "scan" ? (ruler > y + rowH / 2 && scanK > 0 ? 0.55 : 1) : 1);

  const bar = (row: { text: string; w: number }, i: number, y: number, at: number) => {
    const e = eOut(prog(t, at, 0.55));
    return (
      <div key={i} style={{ position: "absolute", left: 0, width: W, top: y, height: rowH, display: "flex", alignItems: "center", opacity: f2(cl((t - at) / 0.25) * dim * readDim(y)) }}>
        {row.text
          ? <span style={{ font: `400 ${bodyPx}px/1 ${SANS}`, color: c.sub, whiteSpace: "nowrap" }}>{row.text}</span>
          : <span style={{ display: "block", width: `${row.w * e * 100}%`, height: Math.max(5, bodyPx * 0.22), background: c.sub, opacity: 0.55 }} />}
      </div>
    );
  };

  const zLift = (layout === "lift" ? (vertical ? 40 : 150) : layout === "part" ? (vertical ? 20 : 60) : 30) * growFlat;
  const scale = 1 + (K - 1) * grow;
  const dropNew = (K - 1) * baseH * growFlat * 0.5 + baseH / 2 + 18;
  const midY = phraseTop + baseH / 2;
  const tilt = `translateX(${f2((left ? -out : out) * 90)}px) rotateY(${f2((vertical ? 0 : left ? 13 : -13) + sway * (vertical ? 0.8 : 2.2))}deg) translateZ(${f2(out * -280)}px)`;
  const origin = `${left ? 0 : 100}% 50%`;
  const headTop = paraTop - (vertical ? 80 : 66) - (layout === "part" ? openUp * spread : 0);
  const plateBox: CSSProperties = { position: "absolute", left: x, width: W, top: paraTop - (vertical ? 80 : 66) - openUp, height: preH + baseH + postH + (vertical ? 80 : 66) + openUp + openDown + (params.note ? 50 : 0), transform: tilt, transformOrigin: origin, transformStyle: "preserve-3d" };

  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? "none" : sideWash(carrier, c.wash, a, left ? "left" : "right", vertical)} perspective={1300} origin={`${left ? 12 : 88}% 50%`}>
      {carrier === "plate" && <div style={plateBox}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>}
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: x, top: 0, width: W, height: stage.h, color: c.ink, opacity: f2(1 - out), transformOrigin: origin, transform: tilt }}>
        <div style={{ position: "absolute", left: 0, width: W, top: headTop, opacity: f2(cl((t - 0.2) / 0.3)) }}>
          <ProLabel text={label} shape={shape} color={c.mark} ink={c.onAcc} tracking={v.tracking} font={`500 ${proFit(label, sub(vertical ? 32 : 26), W, 0.6)}px ${SANS}`} />
        </div>
        {pre.map((row, i) => bar(row, i, paraTop + i * rowH - (layout === "part" ? openUp * spread : 0), lineAt(i)))}
        {post.map((row, i) => bar(row, i + 50, phraseTop + baseH + i * rowH + (layout === "part" ? openDown * spread : 0), lineAt(pre.length + 1 + i)))}
        {layout === "scan" && t < markAt + 0.5 && (
          <div style={{ position: "absolute", left: -18, width: W + 36, top: ruler, height: 2, background: c.acc, opacity: f2(cl((t - lineAt(0)) / 0.3) * (1 - draw)), transform: "translateZ(6px)" }} />
        )}
        {/* 那句话:带框一起放大,框的线宽按放大倍数反算,放大后还是原来粗细 */}
        <div style={{ position: "absolute", left: 0, top: phraseTop, width: boxW, height: baseH, transformOrigin: "0% 50%", transform: `translateZ(${f2(zLift)}px) scale(${f2(scale)})`, opacity: f2(cl((t - lineAt(pre.length)) / 0.3)) }}>
          <div style={{ position: "absolute", inset: 0, background: `rgb(${c.wash})`, opacity: f2(0.92 * growFlat) }} />
          <div style={{ position: "absolute", left: 14, top: 7, font: `600 ${pxB}px/${f2(lineH)}px ${titleFont(look)}`, color: draw > 0.5 ? c.ink : c.sub, whiteSpace: "nowrap" }}>
            {flow.lines.map((l, i) => <div key={i}>{l}</div>)}
          </div>
          <svg width={boxW} height={baseH} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
            <rect x={0} y={0} width={boxW} height={baseH} fill="none" stroke={c.mark} strokeWidth={f2(3 / scale)} pathLength={1} strokeDasharray={`${f2(draw)} 1`} />
          </svg>
        </div>
        {params.text && (
          <div style={{ position: "absolute", left: 0, width: W, top: midY + dropNew, transform: `translateZ(${f2(zLift)}px) translateY(${f2((1 - newIn) * 18)}px)`, opacity: f2(newIn), paddingLeft: 18, boxSizing: "border-box" }}>
            <div style={{ position: "absolute", left: 0, top: 4, bottom: 4, width: 3, background: c.pop, transformOrigin: "50% 0", transform: `scaleY(${f2(newIn)})` }} />
            {carrier !== "plate" && carrier !== "fog" && <div style={{ position: "absolute", left: -30, right: -60, top: -14, bottom: -14, background: `linear-gradient(90deg,rgba(${c.wash},.86) 0%,rgba(${c.wash},.8) 70%,rgba(${c.wash},0) 100%)`, WebkitMaskImage: "linear-gradient(180deg,transparent,#000 24%,#000 76%,transparent)", maskImage: "linear-gradient(180deg,transparent,#000 24%,#000 76%,transparent)" }} />}
            <div style={{ position: "relative", font: `500 ${flowNew.px}px/1.36 ${titleFont(look)}`, color: c.pop }}>
              {flowNew.lines.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
            </div>
          </div>
        )}
        {params.note && <div style={{ position: "absolute", left: 0, top: Math.max(phraseTop + baseH + postH + (layout === "part" ? openDown : 0), params.text ? midY + (K - 1) * baseH * 0.5 + baseH / 2 + 18 + newH : 0) + 12, font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), W, 0.55)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(newIn * 0.9) }}>{params.note}</div>}
      </div>
    </ProField>
  );
}

export const proRiskDef: EffectDef<ProRiskParams> = {
  id: "pro-risk",
  fn: "flip",
  addedAt: "2026-11-01",
  name: "ProRisk",
  description: "风险提示 · 整洁的一段正文里,一处被框出再放大,正确说法跟在下面;可做抬到眼前、上下文让开、阅读线走到它停住",
  tags: ["生长描画", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { text: DEMO_NEW, label: "常见误区" },
  defaults: {
    side: "left",
    items: DEMO_OLD,
    text: "",
    note: "",
    label: "",
    before: "",
    after: "",
    markAt: 0,
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "抬到眼前", value: "lift" }, { label: "上下文让开", value: "part" }, { label: "阅读线走到它", value: "scan" }]),
    SIDE_CONTROL,
    { key: "items", label: "有问题的那句话", type: "textarea", rows: 2 },
    { key: "text", label: "正确说法(可空)", type: "text" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "before", label: "这句前面的正文(可空,留空是灰条)", type: "textarea", rows: 2 },
    { key: "after", label: "这句后面的正文(可空)", type: "textarea", rows: 2 },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    { key: "markAt", label: "第几秒框出来(0 = 自动)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProRisk,
};

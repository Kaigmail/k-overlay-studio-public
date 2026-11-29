// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProField, ProGrip, ProPlate, SANS, SIDE_CONTROL, bandWash, eInOut, eOut, f2, frameControls, frameDefaults, frameGeom, mediaControl, prog, proControls, proDefaults, proFit, proFitBox, proPalette, spotWash, titleFont, useMediaRatio, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProScreenParams extends ProCommon {
  side: ProSide;
  /** 约定内容:视频、两行字、小字 */
  img: string;
  line1: string;
  line2: string;
  note: string;
  imgDX?: number; imgDY?: number; imgDW?: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["stroke", "stage", "pocket"] as const;

/**
 * 视频框:细线框先画好,视频在框里揭开。框跟素材比例,手机竖屏不裁。
 * 版式:一笔画,线从画面外沿下沿走来,拐上去绕成框 / 框立在地上,地面有一层倒影 / 下沿小窗加一行大字。
 */
function ProScreen({ params, playToken }: EffectProps<ProScreenParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-screen", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eInOut(k.exit(0.8));
  const c = proPalette(carrier, look);
  const font = titleFont(look);
  const side = params.side ?? "right";
  const right = side === "right";
  const sub = (px: number) => Math.round(px * itemK);
  const has = !!params.img;
  const media = useMediaRatio(params.img);
  const m = frameGeom(params, "img", 620);
  const tall = (media.ratio ?? 0.56) > 1.05;
  const a = eInOut(prog(t, 0.05, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const draw = eInOut(prog(t, 0.1 + v.delay(1), 1.05));
  const openAt = 1 + v.delay(1);
  const open = eInOut(prog(t, openAt, 0.75)) * (1 - out);
  const land = f2(openAt + 0.9);
  const textAt = 0.7 + v.delay(2);
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;

  /** 框里的素材:从中线向两边揭开,图从略大收回,离线框有一点前后差 */
  const inner = (W: number, H: number, style?: CSSProperties) => has && (
    <div {...media.bind} {...m.drag} className="pro-cover-media" style={{ width: W, height: H, overflow: "hidden", clipPath: tall ? `inset(${f2((1 - open) * 50)}% 0 ${f2((1 - open) * 50)}% 0)` : `inset(0 ${f2((1 - open) * 50)}% 0 ${f2((1 - open) * 50)}%)`, boxShadow: `0 26px 70px rgba(0,0,0,${f2(0.45 * open)})`, ...style }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${f2(1.1 - 0.1 * eOut(prog(t, openAt, 1.5)))})` }}><MediaImg className="pro-media" src={params.img} tStart={params.__start ?? 0} /></div>
      <ProGrip p="img" />
    </div>
  );
  const textRow = (text: string, font0: string, color: string, at: number, mt = 0) => text && (
    <div className="pro-mask-line" style={{ font: font0, color, marginTop: mt }}><div style={{ transform: `translateY(${f2((1 - eOut(prog(t, at, 0.7))) * 104 + out * 104)}%)` }}>{text}</div></div>
  );
  const words = (room: number, px: number, style?: CSSProperties) => (
    <div style={style}>
      {textRow(params.line1, `600 ${proFit(params.line1, Math.round(px * titleK), room, 0.42)}px/1.26 ${font}`, c.ink, textAt)}
      {textRow(params.line2, `400 ${proFit(params.line2, sub(Math.round(px * 0.5)), room, 0.5)}px/1.45 ${SANS}`, c.sub, textAt + 0.14, 4)}
      {textRow(params.note, `400 ${proFit(params.note, sub(vertical ? 30 : 24), room, 0.55)}px/1.5 ${SANS}`, c.sub, textAt + 0.26, 4)}
    </div>
  );

  if (layout === "stage") {
    // 框立在地上,微微转向人;地面一层倒影把它压实
    const box = proFitBox(media.ratio, Math.round((vertical ? 860 : 620) * m.k), Math.round((vertical ? (tall ? 560 : 440) : tall ? 620 : 400) * m.k));
    const W = box.w, H = box.h;
    const floor = vertical ? 170 + H : tall ? 680 : 560;
    const x = vertical ? (stage.w - W) / 2 : right ? stage.w - W - 60 : 60;
    const turn = vertical ? 0 : (right ? -1 : 1) * (15 - 3 * open) + sway * 1.8;
    const textTop = vertical ? floor + 90 : floor + (tall ? 70 : 150);
    const room = vertical ? 900 : 640;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? "none" : spotWash(c.wash, a, vertical ? 50 : right ? 84 : 16, vertical ? 22 : 62, vertical ? 62 : 28, vertical ? 34 : 56)} perspective={1300} origin={vertical ? "50% 25%" : right ? "90% 50%" : "10% 50%"}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: x, top: floor - H, width: W, height: H, color: c.ink, transformOrigin: "50% 100%", transform: `translateY(${f2(out * 90)}px) translateZ(${f2((1 - a) * -420 - out * 200)}px) rotateY(${f2(turn)}deg)` }}>
          {plate}
          <svg width={W} height={H} style={{ position: "absolute", left: m.dx, top: m.dy, overflow: "visible", transform: "translateZ(-14px)" }}>
            <rect x={-10} y={-10} width={W + 20} height={H + 20} fill="none" stroke={c.pop} strokeWidth={Math.max(2, v.rule)} pathLength={1} strokeDasharray={`${f2(draw * (1 - out))} 1`} />
          </svg>
          {inner(W, H, { left: m.dx, top: m.dy })}
          {has && (
            <div style={{ position: "absolute", left: m.dx, top: m.dy + H + 12, width: W, height: H, overflow: "hidden", opacity: f2(0.26 * open), transform: "scaleY(-1)", maskImage: "linear-gradient(0deg,#000,transparent 34%)", WebkitMaskImage: "linear-gradient(0deg,#000,transparent 34%)", pointerEvents: "none" }}>
              <MediaImg className="pro-media" src={params.img} tStart={params.__start ?? 0} />
            </div>
          )}
        </div>
        {words(room, vertical ? 70 : 66, { position: "absolute", top: textTop, ...(vertical ? { left: 90 } : right ? { right: 60, textAlign: "right" } : { left: 60 }), width: room })}
      </ProField>
    );
  }

  if (layout === "pocket") {
    // 小窗贴下沿一角,后仰着;一行大字从小窗边上铺到另一头
    if (vertical) {
      const box = proFitBox(media.ratio, Math.round(900 * m.k), Math.round(440 * m.k));
      const y = 860 - box.h;
      return (
        <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? `linear-gradient(180deg,${c.solid} 0 ${f2(a * 46)}%,transparent ${f2(a * 46)}%)` : bandWash(c.wash, a, true)} perspective={1300} origin="50% 40%">
          {words(900, 88, { position: "absolute", left: 90, top: 170, width: 900 })}
          <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: (stage.w - box.w) / 2, top: y, width: box.w, height: box.h, transformOrigin: "50% 100%", transform: `translateY(${f2(out * 100)}px) rotateX(${f2(5 + sway)}deg)` }}>
            <svg width={box.w} height={box.h} style={{ position: "absolute", left: m.dx, top: m.dy, overflow: "visible" }}><rect x={-8} y={-8} width={box.w + 16} height={box.h + 16} fill="none" stroke={c.pop} strokeWidth={2} pathLength={1} strokeDasharray={`${f2(draw * (1 - out))} 1`} /></svg>
            {inner(box.w, box.h, { left: m.dx, top: m.dy })}
          </div>
        </ProField>
      );
    }
    const box = proFitBox(media.ratio, Math.round(500 * m.k), Math.round(tall ? 430 * m.k : 290 * m.k));
    const room = stage.w - box.w - 200;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? `linear-gradient(0deg,${c.solid} 0 ${f2(a * 28)}%,transparent ${f2(a * 28)}%)` : bandWash(c.wash, a, false)} perspective={1200} origin={right ? "90% 90%" : "10% 90%"}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ [right ? "right" : "left"]: 60, bottom: 46, width: box.w, height: box.h, transformOrigin: "50% 100%", transform: `translateY(${f2(out * 200)}px) rotateX(${f2(10 + sway)}deg) rotateY(${f2((right ? -1 : 1) * 12 + sway * 1.5)}deg)` }}>
          <svg width={box.w} height={box.h} style={{ position: "absolute", left: m.dx, top: m.dy, overflow: "visible" }}><rect x={-8} y={-8} width={box.w + 16} height={box.h + 16} fill="none" stroke={c.pop} strokeWidth={2} pathLength={1} strokeDasharray={`${f2(draw * (1 - out))} 1`} /></svg>
          {inner(box.w, box.h, { left: m.dx, top: m.dy })}
        </div>
        {words(room, 96, { position: "absolute", bottom: 58, [right ? "left" : "right"]: 70, width: room, textAlign: right ? "left" : "right" })}
      </ProField>
    );
  }

  // 默认一笔画:线从画面外走来,在框的底角拐上去,绕框一圈。字站在这根线下面
  const box = proFitBox(media.ratio, Math.round((vertical ? (tall ? 420 : 900) : 610) * m.k), Math.round((vertical ? (tall ? 680 : 470) : tall ? 650 : 380) * m.k));
  const W = box.w, H = box.h;
  const Y = vertical ? (tall ? 860 : 190 + H) : 770;
  const fx = (vertical ? (tall ? (right ? stage.w - W - 70 : 70) : (stage.w - W) / 2) : right ? stage.w - W - 56 : 56) + m.dx;
  const fy = Y - H + m.dy;
  const base = Y + m.dy;
  const near = right ? fx : fx + W; // 线到达框的这一角
  const far = right ? fx + W : fx;
  const startX = right ? -20 : stage.w + 20;
  const path = `M ${startX} ${base} H ${near} V ${fy} H ${far} V ${base} H ${near}`;
  const room = vertical ? (tall ? 470 : 900) : Math.min(1200, stage.w - 200);
  const textStyle: CSSProperties = vertical
    ? tall ? { left: right ? 70 : stage.w - room - 70, bottom: stage.h - base + 24, width: room } : { left: 90, top: base + 18, width: room }
    : { [right ? "left" : "right"]: 110, top: base + 22, width: room, textAlign: right ? "left" : "right" };
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? (vertical ? `linear-gradient(180deg,${c.solid} 0 ${f2(a * 46)}%,transparent ${f2(a * 46)}%)` : `linear-gradient(0deg,${c.solid} 0 ${f2(a * 28)}%,transparent ${f2(a * 28)}%)`) : bandWash(c.wash, a, vertical)} perspective={1500} origin={right ? "85% 60%" : "15% 60%"}>
      <svg width={stage.w} height={stage.h} style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}>
        <path d={path} fill="none" stroke={c.pop} strokeWidth={Math.max(2, v.rule)} pathLength={1} strokeDasharray="1 1" strokeDashoffset={f2(out > 0 ? -out : 1 - draw)} />
      </svg>
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: fx - m.dx, top: fy - m.dy, width: W, height: H, transformOrigin: "50% 50%", transform: `translateZ(${f2(open * 34 + sway * 8)}px) rotateY(${f2(sway * 1.6)}deg)` }}>
        {inner(W, H, { left: m.dx, top: m.dy })}
      </div>
      {words(room, vertical ? 76 : 88, { position: "absolute", ...textStyle })}
    </ProField>
  );
}

export const proScreenDef: EffectDef<ProScreenParams> = {
  id: "pro-screen",
  fn: "video",
  addedAt: "2026-11-01",
  name: "ProScreen",
  description: "视频框 · 细线从画面外走来绕成框,视频在框里揭开;可立在地上带倒影,或下沿小窗加大字",
  tags: ["取景重构", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { line1: "这段视频看这里", line2: "换成你要放的素材" },
  defaults: { side: "right", img: "", line1: "", line2: "", note: "", ...frameDefaults("img"), ...proDefaults("carrier"), ...OFFSET_DEFAULTS },
  controls: [
    ...proControls("carrier", [{ label: "一笔画成框", value: "stroke" }, { label: "立在地上带倒影", value: "stage" }, { label: "下沿小窗加大字", value: "pocket" }]),
    { ...SIDE_CONTROL, label: "视频放哪边" },
    mediaControl("img", "视频(或图片)"),
    ...frameControls("img", "视频"),
    { key: "line1", label: "第一行(可空)", type: "text" },
    { key: "line2", label: "第二行(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProScreen,
};

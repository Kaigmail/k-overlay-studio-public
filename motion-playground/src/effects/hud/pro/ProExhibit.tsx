// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProField, ProGrip, ProLabel, ProPlate, ProSpace, SANS, SIDE_CONTROL, cl, depth, eInOut, eOut, eSoft, f2, frameControls, frameDefaults, frameGeom, mediaControl, prog, proControls, proDefaults, proPalette, proSpaceWidth, sideWash, titleFont, usePro,
  type ProCommon, type ProSide, useMediaRatio,
} from "./libraryKit";

export interface ProExhibitParams extends ProCommon {
  side: ProSide;
  /** 约定内容:素材、标题、小字 */
  img: string;
  title: string;
  note: string;
  /** 这张卡自己的:编号、比例、放大哪里(中心点 %、框宽 %)、第几秒放大 */
  tag: string;
  aspect: "" | "4:3" | "3:4" | "1:1" | "16:9";
  zoomX: number;
  zoomY: number;
  zoomW: number;
  zoomAt: number;
  imgDX?: number; imgDY?: number; imgDW?: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["lift", "push", "desk"] as const;
const RATIO = { "4:3": 3 / 4, "3:4": 4 / 3, "1:1": 1, "16:9": 9 / 16 };

/** 素材铺满一个 w×h 的框。放大时同一份内容放大再错开,就是局部 */
const Sheet = ({ src, start }: { src: string; start: number }) =>
  src ? <MediaImg className="pro-media" src={src} tStart={start} /> : null; // 没放素材就是空框,不画假文件

/**
 * 附件框:素材带编号从深处进框,框出一处,再把那一处放大。
 * 版式:局部抬到前面、用四根引线连回原处 / 镜头推进框里 / 素材平躺在桌面,局部立起来。
 */
const DEMO_TITLE = "关键就在这一处";

function ProExhibit({ params, playToken }: EffectProps<ProExhibitParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-exhibit", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const sub = (px: number) => Math.round(px * itemK);
  const room = proSpaceWidth(carrier, stage.w, vertical);
  // 默认框跟素材比例,手机竖图不裁;手动选了比例才按那个比例铺满
  const media = useMediaRatio(params.img);
  const ratio = (params.aspect && RATIO[params.aspect]) || media.ratio || RATIO["4:3"];
  const m = frameGeom(params, "img", room);
  const W0 = Math.round(Math.min(room, (vertical ? 480 : 470) / ratio) * m.k);
  const W = W0, H = Math.round(W0 * ratio);
  const inAt = 0.2 + v.delay(1);
  const zoomAt = Math.max(inAt + 0.8, Number(params.zoomAt) || inAt + 1.3);
  const rectK = eOut(prog(t, zoomAt, 0.5));
  const zoomK = eSoft(prog(t, zoomAt + 0.35, 0.8));
  const land = f2(zoomAt + 1.1);
  const a = eInOut(prog(t, 0.05, 0.8)) * (1 - out);
  const start = params.__start ?? 0;
  const zw = Math.max(8, Math.min(90, Number(params.zoomW) || 34)) / 100;
  // 框的中心点,算上边界,不让框出界
  const tileAspect = 0.62;
  const rw = W * zw, rh = rw * tileAspect;
  const rx = Math.max(0, Math.min(W - rw, (W * (Number(params.zoomX) || 0)) / 100 - rw / 2));
  const ry = Math.max(0, Math.min(H - rh, (H * (Number(params.zoomY) || 0)) / 100 - rh / 2));
  const label = <ProLabel text={params.tag || ""} shape={shape === "square" ? "bevel" : shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${sub(vertical ? 32 : 26)}px ${SANS}`} style={{ marginBottom: 14, ...depth(t, inAt, carrier === "plate" ? 60 : 20, out) }} />;
  const title = (at: number, px: number) => params.title && <div style={{ font: `600 ${Math.round(px * titleK)}px/${f2(1.3 * v.lead)} ${titleFont(look)}`, ...depth(t, at, 30, out) }}>{params.title}</div>;
  const note = (at: number) => params.note && <div style={{ font: `400 ${sub(vertical ? 30 : 24)}px/1.4 ${SANS}`, color: c.sub, marginTop: 10, ...depth(t, at, 20, out, 0.9) }}>{params.note}</div>;
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;
  /** 框四角的小折线,先于素材画好,素材才「入框」 */
  const corners = (w: number, h: number, z: number, color: string) => {
    const L = 26 * eOut(prog(t, inAt - 0.1, 0.5));
    const g = 8;
    const d = `M ${-g} ${L - g} V ${-g} H ${L - g} M ${w + g - L} ${-g} H ${w + g} V ${L - g} M ${w + g} ${h + g - L} V ${h + g} H ${w + g - L} M ${L - g} ${h + g} H ${-g} V ${h + g - L}`;
    return <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transform: `translateZ(${z}px)`, opacity: f2(1 - out) }}><path d={d} fill="none" stroke={color} strokeWidth={2.5} /></svg>;
  };
  const enter = eOut(prog(t, inAt + 0.1, 0.9));
  /** 素材本身:自左向右揭开,外面带投影,看得出是浮着的一张 */
  const body = (w: number, h: number, children?: ReactNode) => (
    <div className="pro-cover-media" {...m.drag} style={{ left: m.dx, top: m.dy, width: w, height: h, boxShadow: `0 30px 70px rgba(0,0,0,${f2(0.42 * enter)})`, clipPath: `inset(0 ${f2((1 - enter) * 100)}% 0 0)`, opacity: f2(1 - out) }}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}><Sheet src={params.img} start={start} /></div>
      {children}
      {params.img && <ProGrip p="img" />}
    </div>
  );
  /** 放大的那一块:同一份素材放大后错开 */
  const tileInner = (tw: number) => {
    const s = tw / rw;
    return (
      <div style={{ position: "absolute", left: -rx * s, top: -ry * s, width: W * s, height: H * s }}><Sheet src={params.img} start={start} /></div>
    );
  };
  const rectBox = (
    <svg width={W} height={H} style={{ position: "absolute", left: m.dx, top: m.dy, overflow: "visible", transform: "translateZ(2px)", pointerEvents: "none" }}>
      <rect x={rx} y={ry} width={rw} height={rh} fill="none" stroke={c.mark} strokeWidth={4} pathLength={1} strokeDasharray={`${f2(rectK)} 1`} opacity={f2(1 - out)} />
    </svg>
  );

  if (layout === "push") {
    // 框不动,镜头往里推到那一处;角上留一张全图小样,红框标着现在看的是哪
    const s = 1 + (W / rw - 1) * eInOut(prog(t, zoomAt + 0.2, 1.3));
    const u = (s - 1) / Math.max(0.001, W / rw - 1);
    const ox = -rx * s * u, oy = -ry * s * u;
    const face = 1 - eInOut(prog(t, zoomAt, 1.2));
    const mapW = Math.round(W * 0.28), mapH = Math.round(mapW * ratio);
    return (
      <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={land}>
        {plate}
        {label}
        <div style={{ position: "relative", width: W, height: H, transformStyle: "preserve-3d", transform: `rotateY(${f2(vertical ? 0 : (side === "left" ? 1 : -1) * (face - 1) * -8)}deg) translateZ(${f2(enter * 20)}px)` }}>
          {corners(W, H, 0, c.pop)}
          <div className="pro-cover-media" {...m.drag} style={{ left: m.dx, top: m.dy, width: W, height: H, overflow: "hidden", clipPath: `inset(0 ${f2((1 - enter) * 100)}% 0 0)`, opacity: f2(1 - out), boxShadow: "0 30px 70px rgba(0,0,0,.4)" }}>
            <div style={{ position: "absolute", left: ox, top: oy, width: W * s, height: H * s }}><Sheet src={params.img} start={start} /></div>
            {params.img && <ProGrip p="img" />}
          </div>
          <div style={{ position: "absolute", [side === "left" ? "right" : "left"]: -18, bottom: -18, width: mapW, height: mapH, boxShadow: `0 0 0 2px ${c.pop},0 18px 40px rgba(0,0,0,.5)`, overflow: "hidden", transform: "translateZ(50px)", opacity: f2(cl((t - zoomAt - 0.2) / 0.4) * (1 - out)) }}>
            <Sheet src={params.img} start={start} />
            <div style={{ position: "absolute", left: `${f2((rx / W) * 100)}%`, top: `${f2((ry / H) * 100)}%`, width: `${f2(zw * 100)}%`, height: `${f2((rh / H) * 100)}%`, boxShadow: `0 0 0 2px ${c.mark}` }} />
          </div>
        </div>
        <div style={{ marginTop: 34, transformStyle: "preserve-3d" }}>{title(inAt + 0.6, vertical ? 60 : 48)}{note(inAt + 0.8)}</div>
      </ProSpace>
    );
  }

  if (layout === "desk") {
    // 素材先立着进来,再放倒在桌面上;框出的那一块从纸上立起来
    const lay = eInOut(prog(t, inAt + 0.5, 0.9));
    const tiltX = lay * 56;
    const spin = lay * (side === "left" ? 7 : -7);
    const DW = vertical ? 720 : Math.min(room + 40, 620), DH = Math.round(DW * ratio);
    const sk = DW / W;
    const tw = vertical ? 420 : 320, th = tw * tileAspect;
    const pop = zoomK;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={sideWash(carrier, c.wash, a, side, vertical)} perspective={1200} origin={vertical ? "50% 35%" : side === "left" ? "17% 40%" : "83% 40%"}>
        <div style={{ position: "absolute", color: c.ink, transformStyle: "preserve-3d", ...(vertical ? { left: 100, right: 100, top: 170 } : { [side]: 70, width: room, top: 110, textAlign: side }) }}>
          {label}{title(inAt + 0.4, vertical ? 58 : 46)}{note(inAt + 0.6)}
        </div>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ width: DW, height: DH, color: c.ink, ...(vertical ? { left: (stage.w - DW) / 2, top: 330 } : { [side]: 40, bottom: 50 }), transformOrigin: "50% 100%", transform: `translateY(${f2(out * 90)}px) translateZ(${f2((1 - a) * -300)}px) rotateX(${f2(tiltX)}deg) rotateZ(${f2(spin)}deg)` }}>
          <div style={{ position: "absolute", inset: 0, overflow: "hidden", boxShadow: `0 40px 60px rgba(0,0,0,.5)`, clipPath: `inset(0 ${f2((1 - enter) * 100)}% 0 0)` }}><Sheet src={params.img} start={start} /></div>
          <div style={{ position: "absolute", left: rx * sk, top: ry * sk, width: rw * sk, height: rh * sk, boxShadow: `0 0 0 3px ${c.mark}`, opacity: f2(rectK * (1 - out)), transform: "translateZ(1px)" }} />
          {/* 立起来的局部:底边贴在框的中点,用反向旋转抵消桌面的倾斜 */}
          <div style={{ position: "absolute", left: (rx + rw / 2) * sk, top: (ry + rh / 2) * sk, width: 0, height: 0, transformStyle: "preserve-3d", transform: `rotateZ(${f2(-spin)}deg) rotateX(${f2(-tiltX)}deg)`, opacity: f2(cl((t - zoomAt - 0.3) / 0.3) * (1 - out)) }}>
            <div style={{ position: "absolute", left: -1, bottom: 0, width: 2, height: 90 * pop, background: c.mark }} />
            <div style={{ position: "absolute", left: -tw / 2, bottom: 90 * pop, width: tw, height: th, overflow: "hidden", boxShadow: `0 0 0 3px ${c.pop},0 24px 50px rgba(0,0,0,.55)`, transformOrigin: "50% 100%", transform: `scale(${f2(Math.max(0.05, pop))})` }}>{tileInner(tw)}</div>
          </div>
        </div>
      </ProField>
    );
  }

  // 局部抬到前面,四根细线连回原处
  const tw = Math.round(W * 0.56), th = Math.round(tw * tileAspect);
  const tx = side === "left" ? W - tw + 34 : -34, ty = H - th + 44;
  const lineK = eOut(prog(t, zoomAt + 0.35, 0.6));
  const from: [number, number][] = [[rx, ry], [rx + rw, ry], [rx + rw, ry + rh], [rx, ry + rh]];
  const to: [number, number][] = [[tx, ty], [tx + tw, ty], [tx + tw, ty + th], [tx, ty + th]];
  return (
    <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={land}>
      {plate}
      {label}
      <div style={{ position: "relative", width: W, height: H, transformStyle: "preserve-3d", marginBottom: 78 }}>
        {corners(W, H, 0, c.pop)}
        {body(W, H)}
        {rectBox}
        <svg width={W} height={H} style={{ position: "absolute", left: m.dx, top: m.dy, overflow: "visible", transform: "translateZ(6px)", pointerEvents: "none", opacity: f2(1 - out) }}>
          {from.map((p, i) => <line key={i} x1={p[0]} y1={p[1]} x2={p[0] + (to[i][0] - p[0]) * lineK} y2={p[1] + (to[i][1] - p[1]) * lineK} stroke={c.mark} strokeWidth={1.5} />)}
        </svg>
        <div style={{ position: "absolute", left: m.dx + tx, top: m.dy + ty, width: tw, height: th, overflow: "hidden", boxShadow: `0 0 0 3px ${c.pop},0 26px 60px rgba(0,0,0,.55)`, transform: `translateZ(${f2(14 + zoomK * 30)}px) scale(${f2(0.4 + 0.6 * zoomK)})`, opacity: f2(cl((t - zoomAt - 0.35) / 0.3) * (1 - out)) }}>{tileInner(tw)}</div>
      </div>
      {title(inAt + 0.6, vertical ? 60 : 48)}
      {note(inAt + 0.8)}
    </ProSpace>
  );
}

export const proExhibitDef: EffectDef<ProExhibitParams> = {
  id: "pro-exhibit",
  fn: "shot",
  addedAt: "2026-11-01",
  name: "ProExhibit",
  description: "附件框 · 素材带编号入框,框出一处再把局部放大;也可镜头推进框里,或放倒在桌面、局部立起来",
  tags: ["推近定格", "取景重构", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: DEMO_TITLE, tag: "附件 01" },
  defaults: {
    side: "left",
    img: "",
    title: "",
    note: "",
    tag: "",
    aspect: "",
    zoomX: 45,
    zoomY: 56,
    zoomW: 42,
    zoomAt: 0,
    ...frameDefaults("img"),
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "局部抬到前面", value: "lift" }, { label: "镜头推进框里", value: "push" }, { label: "放倒在桌面,局部立起", value: "desk" }]),
    SIDE_CONTROL,
    mediaControl("img", "素材(图片或视频)"),
    ...frameControls("img", "素材"),
    { key: "aspect", label: "素材比例", type: "select", options: [{ label: "跟素材", value: "" }, { label: "4:3", value: "4:3" }, { label: "3:4", value: "3:4" }, { label: "1:1", value: "1:1" }, { label: "16:9", value: "16:9" }] },
    { key: "tag", label: "编号(可空)", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    { key: "zoomX", label: "放大哪里 · 横向", type: "range", min: 0, max: 100, step: 1, unit: "%" },
    { key: "zoomY", label: "放大哪里 · 纵向", type: "range", min: 0, max: 100, step: 1, unit: "%" },
    { key: "zoomW", label: "放大框的宽度", type: "range", min: 8, max: 90, step: 1, unit: "%" },
    { key: "zoomAt", label: "第几秒放大(0 = 自动)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProExhibit,
};

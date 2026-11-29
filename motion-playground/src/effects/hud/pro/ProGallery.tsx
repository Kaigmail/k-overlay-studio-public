import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import {
  AVATAR_CONTROLS, AVATAR_DEFAULTS, NUM, ProAvatar, SANS, avatarLayout, cl, eInOut, eOut, eSoft, f2, fillCss, frameControls, frameDefaults, frameGeom, mediaControl, prog, proAvatarDef, proAvatarCues, landReal, proControls, proDefaults, proEven, proEvenPx, proFit, proFitBox, proTone, titleFont, useMediaRatio, usePro,
  type AvatarAnchor, type ProAvatarParams, type ProCommon,
} from "./libraryKit";

export interface ProGalleryParams extends ProCommon, ProAvatarParams {
  /** 约定内容:最多 6 份素材、标题、小字、数量 */
  img1: string; img2: string; img3: string; img4: string; img5: string; img6: string;
  title: string;
  note: string;
  count: string;
  /** 这张卡自己的:最后停在第几格(0 = 最后一格)、素材怎么放 */
  focus: number;
  fit: "whole" | "fill";
  textDX?: number; textDY?: number; textDW?: number;
}

const LAYOUTS = ["settle", "wall", "drift"] as const;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
interface Rect { x: number; y: number; w: number; h: number }

/** 人放在哪:都落在文字块下面、作品区外面 */
const anchor: AvatarAnchor = (p, s, vertical) => {
  const layout = avatarLayout(p, LAYOUTS);
  if (layout === "wall") return { inAt: 1, leave: 0.8, cx: vertical ? s.w - 260 : s.w - 270, cy: vertical ? s.h - 270 : s.h - 250 };
  if (layout === "drift") return { inAt: 1, leave: 0.8, cx: vertical ? s.w - 260 : s.w - 250, cy: vertical ? s.h - 270 : s.h - 240 };
  return { inAt: 1, leave: 0.8, cx: vertical ? s.w - 260 : 280, cy: vertical ? s.h - 270 : s.h - 250 };
};

/**
 * 网格:等距网格逐格揭开,最后镜头停在一格,这一格放大、完整显示,其余退到后面压暗。盖整屏,可接小头像。
 * 版式:平铺网格 / 斜向退远的一面墙,那一格从墙上走出来 / 几列相向滑动,再停住。
 */
function ProGallery({ params, playToken }: EffectProps<ProGalleryParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-gallery", LAYOUTS, playToken, proAvatarCues(params, stage, vertical, anchor));
  const { t, look, tone, material, layout, v, titleK, itemK } = k;
  const out = eInOut(k.exit(0.8));
  const c = proTone(tone, look);
  const font = titleFont(look);
  const sub = (px: number) => Math.round(px * itemK);
  const srcs = [params.img1, params.img2, params.img3, params.img4, params.img5, params.img6].filter(Boolean);
  const has = srcs.length > 0;
  const n = has ? srcs.length : 6;
  const focusI = Math.min(n - 1, Math.max(0, (Math.round(Number(params.focus)) || n) - 1));
  const media = useMediaRatio(srcs[focusI]);
  const fitFill = params.fit === "fill";
  const cols = vertical ? (n <= 1 ? 1 : 2) : n <= 3 ? Math.max(1, n) : n === 4 ? 2 : 3;
  const rowsN = Math.ceil(n / cols);
  const D = typeof params.__end === "number" ? Math.max(1, params.__end - (params.__start ?? 0)) : Infinity;
  const gap = Math.min(0.2, 1.4 / n);
  const when = (i: number) => 0.8 + i * gap + v.delay(i);
  const focusAt = Math.max(when(n - 1) + 0.9, Number.isFinite(D) ? Math.min(D * 0.48, D - 2.2) : 2.8);
  const focusK = has ? eInOut(prog(t, focusAt, 1)) : 0;
  const open = eInOut(prog(t, 0, 0.8)) * (1 - out);
  const hasAvatar = params.avatarOn === true;
  const fill = fillCss(material, c.bg, c.acc);
  const g = frameGeom(params, "text", 500);
  const textMove: CSSProperties = { transform: `translate(${g.dx}px,${g.dy}px) scale(${f2(g.k)})`, transformOrigin: "0 0" };

  // 作品区:每种版式留出文字块和小头像的位置
  const area: Rect = (() => {
    if (layout === "settle") return vertical ? { x: 60, y: params.count ? 490 : 380, w: stage.w - 120, h: params.count ? 910 : 1020 } : { x: 590, y: 60, w: stage.w - 650, h: stage.h - 120 };
    if (layout === "wall") return vertical ? { x: 60, y: 120, w: stage.w - 120, h: 1040 } : { x: 70, y: 70, w: 1240, h: stage.h - 140 };
    return vertical ? { x: 0, y: 0, w: stage.w, h: 1420 } : { x: 0, y: 0, w: stage.w, h: 790 };
  })();
  const G = layout === "drift" ? 8 : 22;
  const cw = (area.w - G * (cols - 1)) / cols, ch = (area.h - G * (rowsN - 1)) / rowsN;
  const base = (i: number): Rect => ({ x: area.x + (i % cols) * (cw + G), y: area.y + Math.floor(i / cols) * (ch + G), w: cw, h: ch });
  const target = (() => {
    const b = fitFill ? { w: area.w * 0.86, h: area.h * 0.9 } : proFitBox(media.ratio, area.w * (layout === "wall" ? 0.72 : 0.9), area.h * (layout === "wall" ? 0.76 : 0.92), 3 / 4);
    return { x: area.x + (area.w - b.w) / 2, y: area.y + (area.h - b.h) / 2, w: b.w, h: b.h };
  })();
  const shell = (body: ReactNode) => (
    <div className="hud pro-stage" data-land={landReal(f2(focusAt + 1))} style={{ width: stage.w, height: stage.h }}>
      <div className="pro-lens" style={{ perspective: 1800 }}>
        <div style={{ position: "absolute", inset: 0, clipPath: vertical ? `inset(${f2((1 - open) * 50)}% 0)` : `inset(0 ${f2((1 - open) * 50)}%)`, transform: `translateZ(${f2(out * -420)}px)`, ...fill, color: c.ink, overflow: "hidden", perspective: 1500, perspectiveOrigin: layout === "wall" ? (vertical ? "50% 0%" : "100% 50%") : "50% 50%" }}>{body}</div>
      </div>
      <ProAvatar params={params} t={k.rt} color={c.acc} anchor={anchor} />
    </div>
  );
  const textBlock = (room: number, px: number, style: CSSProperties, maxLines = 3) => {
    const tPx = params.title ? proEvenPx(params.title, room, Math.round(px * titleK), maxLines, 0.45) : 0;
    const tl = params.title ? proEven(params.title, room, tPx) : [];
    return (
      <div data-drag-x="textDX" data-drag-y="textDY" style={{ position: "absolute", width: room, pointerEvents: "auto", cursor: "grab", ...style, ...textMove }}>
        {params.count && <div style={{ font: `400 ${proFit(params.count, Math.round(px * 1.3), room, 0.4)}px/1.1 ${NUM}`, fontVariantNumeric: "lining-nums", color: c.pop, marginBottom: 12, opacity: f2(cl((t - 0.6) / 0.4)), whiteSpace: "nowrap" }}>{params.count}</div>}
        <div style={{ font: `600 ${tPx}px/1.24 ${font}` }}>{tl.map((l, j) => <div key={j} className="pro-mask-line"><div style={{ transform: `translateY(${f2((1 - eOut(prog(t, 0.55 + j * 0.1, 0.6))) * 104)}%)` }}>{l}</div></div>)}</div>
        {params.note && <div style={{ font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), room, 0.5)}px/1.5 ${SANS}`, color: c.sub, marginTop: 14, whiteSpace: "nowrap", opacity: f2(cl((t - 1) / 0.4)) }}>{params.note}</div>}
      </div>
    );
  };
  /** 一格:未揭时是一块底色,一道边扫过揭出素材;没放素材就是一块空的底色 */
  const tile = (i: number, r: Rect, extra?: CSSProperties, z?: number) => {
    const e = eOut(prog(t, when(i), 0.65));
    const isF = i === focusI;
    const dim = isF ? 1 : 1 - 0.8 * focusK;
    return (
      <div key={i} {...(isF ? media.bind : {})} style={{ position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h, background: `color-mix(in srgb,${c.bg} 90%,${c.ink})`, opacity: f2(cl((t - when(i)) / 0.12) * dim), clipPath: `inset(${f2((1 - e) * 100)}% 0 0 0)`, overflow: "hidden", zIndex: isF ? 3 : 1, boxShadow: isF && focusK > 0 ? `0 40px 90px rgba(0,0,0,${f2(0.5 * focusK)})` : undefined, ...extra, ...(z != null ? { transform: `${extra?.transform ?? ""} translateZ(${f2(z)}px)` } : {}) }}>
        {srcs[i] && <div style={{ position: "absolute", inset: 0, transform: `scale(${f2(1.14 - 0.14 * e)})` }}><MediaImg className={fitFill ? "pro-media" : "pro-media pro-whole"} src={srcs[i]} tStart={params.__start ?? 0} /></div>}
      </div>
    );
  };
  const mix = (a: Rect, b: Rect, e: number): Rect => ({ x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), w: lerp(a.w, b.w, e), h: lerp(a.h, b.h, e) });

  if (layout === "wall") {
    // 一面退向远处的墙,墙只转不走;选中的那格转回正面,走到前面来
    const turn = vertical ? 26 : 34;
    const wallT = vertical ? `rotateX(${f2(turn + Math.sin(t / 5) * 0.8)}deg)` : `rotateY(${f2(turn + Math.sin(t / 5) * 0.8)}deg)`;
    return shell(
      <>
        <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transformOrigin: vertical ? "50% 0%" : "0% 50%", transform: wallT }}>
          {Array.from({ length: n }, (_, i) => {
            if (i === focusI) return null;
            return tile(i, base(i));
          })}
          {tile(focusI, mix(base(focusI), target, focusK), { transformOrigin: "50% 50%", transform: `${vertical ? `rotateX(${f2(-turn * focusK)}deg)` : `rotateY(${f2(-turn * focusK)}deg)`}` }, 180 * focusK)}
        </div>
        {textBlock(vertical ? 440 : 500, vertical ? 84 : 76, vertical ? { left: 70, top: 1430 } : { right: 50, top: 90, textAlign: "left" }, hasAvatar ? 3 : 5)}
      </>,
    );
  }

  if (layout === "drift") {
    // 几列相向滑动,再一齐刹住;文字在下沿的留白里
    const settle = eInOut(prog(t, 0.2, Math.max(1.2, focusAt - 0.4)));
    const slide = (i: number) => (1 - settle) * ((i % cols) % 2 ? -1 : 1) * (vertical ? 200 : 240);
    return shell(
      <>
        <div style={{ position: "absolute", left: 0, top: 0, width: stage.w, height: area.h, overflow: "hidden" }}>
          {Array.from({ length: n }, (_, i) => {
            const b = base(i);
            return i === focusI ? null : tile(i, { ...b, y: b.y + slide(i) });
          })}
          {tile(focusI, mix({ ...base(focusI), y: base(focusI).y + slide(focusI) }, target, focusK))}
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: area.h, height: 2, background: c.pop, transformOrigin: "0 0", transform: `scaleX(${f2(eOut(prog(t, 0.5, 1)))})` }} />
        {textBlock(vertical ? 480 : 1160, vertical ? 76 : 86, vertical ? { left: 70, top: area.h + 40 } : { left: 90, top: area.h + 40 }, vertical ? 4 : 2)}
      </>,
    );
  }

  // 默认:左边(竖版上边)是标题,网格占余下的地方
  return shell(
    <>
      {Array.from({ length: n }, (_, i) => {
        if (i === focusI) return null;
        const e = eSoft(prog(t, when(i), 0.65));
        const b = base(i);
        return tile(i, b, { transform: `translateZ(${f2((1 - cl(e)) * -160 - focusK * 240)}px)` });
      })}
      {tile(focusI, mix(base(focusI), target, focusK), { transform: `translateZ(${f2(focusK * 60)}px)` })}
      {textBlock(vertical ? stage.w - 140 : 480, vertical ? 88 : 80, vertical ? { left: 70, top: 170 } : { left: 60, top: 90 }, vertical ? 2 : hasAvatar ? 3 : 5)}
    </>,
  );
}

export const proGalleryDef: EffectDef<ProGalleryParams> = {
  id: "pro-gallery",
  hideControls: ["shape"],
  fn: "gallery",
  addedAt: "2026-11-01",
  name: "ProGallery",
  description: "网格 · 等距网格逐格揭开,最后停在一格放大,盖整屏可接小头像;可做退远的墙、相向滑动的几列",
  tags: ["逐条落位", "3D 浮屏", "取景重构"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  selfExit: true,
  ...proAvatarDef(anchor),
  demo: { title: "作品一览", note: "示例，放上你自己的作品" },
  defaults: { img1: "", img2: "", img3: "", img4: "", img5: "", img6: "", title: "", note: "", count: "", focus: 0, fit: "whole", ...proDefaults("tone"), ...frameDefaults("text"), ...AVATAR_DEFAULTS },
  controls: [
    ...proControls("tone", [{ label: "平铺网格", value: "settle" }, { label: "退远的一面墙", value: "wall" }, { label: "几列相向滑动", value: "drift" }]),
    mediaControl("img1", "作品 1"), mediaControl("img2", "作品 2"), mediaControl("img3", "作品 3"),
    mediaControl("img4", "作品 4"), mediaControl("img5", "作品 5"), mediaControl("img6", "作品 6"),
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    { key: "count", label: "数量(可空,如 120+)", type: "text" },
    { key: "focus", label: "最后停在第几格(0 = 最后一格)", type: "range", min: 0, max: 6, step: 1 },
    { key: "fit", label: "素材怎么放", type: "select", options: [{ label: "完整显示,不裁", value: "whole" }, { label: "铺满,可能裁边", value: "fill" }] },
    ...frameControls("text", "文字块"),
    ...AVATAR_CONTROLS,
  ],
  Component: ProGallery,
};

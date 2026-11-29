import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  eBack, eIn, eOut, f2, fitFs, frameControls, frameDefaults, frameGeom, Grip, lerp, Eyes, blinkAt, LOOK_CONTROLS, LOOK_DEFAULTS, MediaEmpty, mediaControl,
  moveControls, moveDefaults, petalR, polar, prog, ring, safeZone, SHAPES, sizeControl, sizeOf, textUnits, useLook, useZyClock, ZyClip, type ZyLookParams, ZyStage, ZyWindow,
} from "./kit";
import { FIT_OPTIONS, frameFromMedia, useMediaRatio } from "./kit";

export interface ZyShotShapeParams extends ZyLookParams {
  img: string;
  title: string;
  note: string;
  titleSize: number;
  /** 窗的形状 */
  shape: "arch" | "petal" | "burst" | "circle" | "squircle";
  /** 人一旁整扇窗 / 立在画面底边的门 / 半扇大窗贴着画面边 */
  layout: "side" | "floor" | "bleed";
  side: "left" | "right";
  /** 窗的比例 */
  frameRatio: "auto" | "tall" | "square" | "wide";
  fit: "auto" | "cover" | "contain";
  eyes: boolean;
  textDX: number; textDY: number;
  imgDX: number; imgDY: number; imgDW: number;
  __start?: number;
  __end?: number;
}

const WINDOWS: Record<ZyShotShapeParams["shape"], string> = {
  arch: SHAPES.arch,
  petal: polar(petalR(6, 0.2)),
  burst: polar((a) => 0.85 + 0.15 * Math.cos(a * 12)),
  circle: SHAPES.circle,
  squircle: SHAPES.squircle,
};
/** 撑开的那股劲:冲过头再回来 */
const spring = (tau: number) => (tau > 0 ? 1 - Math.exp(-6 * tau) * Math.cos(12 * tau) : 0);

/** 异形画框:一块小形状先弹出来,顿一下攒劲,里面的素材把它一下撑开成大窗,窗壁还抖两下 */
function ZyShotShape({ params, playToken }: EffectProps<ZyShotShapeParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const leave = leaveOf(0.3);
  const sz = safeZone(stage);
  const vertical = sz.vertical;
  const layout = params.layout ?? "side";
  const right = params.side !== "left";
  const img = (params.img ?? "").trim();
  // 窗的比例默认跟着素材走:手机竖图给竖窗,横图给横窗
  const mr = useMediaRatio(img);
  const ratio = !params.frameRatio || params.frameRatio === "auto" ? (mr.ratio ? frameFromMedia(mr.ratio) : "tall") : params.frameRatio;
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();
  const d = WINDOWS[params.shape] ?? WINDOWS.arch;

  // ── 落定后的窗
  const base = layout === "bleed"
    ? (vertical ? { w: 1120, h: 1000 } : { w: 980, h: 980 })
    : layout === "floor"
      ? (vertical ? { w: 800, h: 860 } : { w: 540, h: 780 })
      : vertical
        ? (ratio === "wide" ? { w: 880, h: 500 } : ratio === "square" ? { w: 540, h: 540 } : { w: 430, h: 550 })
        : (ratio === "wide" ? { w: 560, h: 390 } : ratio === "square" ? { w: 540, h: 540 } : { w: 470, h: 640 });
  const ig = frameGeom(params, "img", base.w);
  const W = base.w * ig.k, H = base.h * ig.k;
  const sideX = right ? (sz.side.right.x0 + sz.side.right.x1) / 2 : (sz.side.left.x0 + sz.side.left.x1) / 2;
  let cx: number, cy: number;
  if (layout === "bleed") {
    cx = vertical ? stage.w / 2 : right ? stage.w - W * 0.08 : W * 0.08;
    cy = vertical ? sz.band.bottom.y0 + H / 2 : stage.h / 2;
  } else if (layout === "floor") {
    cx = vertical ? stage.w / 2 + (right ? 60 : -60) : sideX;
    cy = stage.h + 24 - H / 2;
  } else {
    cx = vertical ? (ratio === "wide" ? stage.w / 2 : right ? stage.w - 90 - W / 2 : 90 + W / 2) : sideX;
    cy = vertical ? sz.band.bottom.y0 + 16 + H / 2 : stage.h / 2 - 14;
  }
  cx += ig.dx;
  cy += ig.dy;

  // ── 动作
  const popEnd = 0.26;
  const openAt = 0.44;
  const pop = eBack(prog(t, 0, popEnd));
  const charge = prog(t, popEnd + 0.04, openAt);
  const small = Math.min(W, H) * 0.3;
  const open = spring(t - openAt);
  const openH = spring(t - openAt - 0.05);
  const wob = ring(t - openAt - 0.34, 20, 7) * 0.03;
  const out = eIn(leave);
  const w = Math.max(1, lerp(small, W, open) * (1 + wob) * lerp(1, 0, out) * (open > 0 ? 1 : pop * (1 - charge * 0.14)));
  const h = Math.max(1, lerp(small, H, openH) * (1 - wob) * lerp(1, 0, out) * (open > 0 ? 1 : pop * (1 + charge * 0.1)));
  const shown = t > 0 && out < 1;
  // 贴底的窗从底边长高,不从中间长
  const anchorBottom = layout === "floor";
  const yNow = anchorBottom ? cy + H / 2 - h / 2 : cy;
  const rot = ((layout === "bleed" ? 0 : -2.5) * look.tilt + look.jit(0) * 3) * (1 - open * 0) + (1 - Math.min(open, 1)) * 10;
  const [bg] = look.tile(1);
  const lid = Math.max(0.1, blinkAt(t, 1.6, 2.4));

  // 贴边的窗:素材放在露出来的那半,不被裁到画外
  let mediaW = W, mediaH = H, mediaX = 0, mediaY = 0;
  if (layout === "bleed") {
    if (vertical) {
      const visible = stage.h - (cy - H / 2);
      mediaH = Math.min(H, visible);
      mediaY = (mediaH - H) / 2;
    } else {
      const visible = right ? stage.w - (cx - W / 2) : cx + W / 2;
      mediaW = Math.min(W, visible);
      mediaX = (right ? -1 : 1) * (W - mediaW) / 2;
    }
  } else if (layout === "floor") {
    const visible = Math.min(stage.h - (vertical ? 200 : 0), cy + H / 2) - (cy - H / 2);
    mediaH = Math.min(H, visible);
    mediaY = (mediaH - H) / 2;
  }

  // ── 标题和小字:色牌压在窗的边上
  const tx = Number(params.textDX) || 0;
  const ty = Number(params.textDY) || 0;
  const titleWant = sizeOf(62, params.titleSize) * (vertical ? 1.1 : 1);
  const edgeRoom = vertical ? stage.w - 120 : layout === "bleed" ? 560 : 560;
  const titleFs = title ? fitFs(title, edgeRoom, titleWant, 28, 1.1) : 0;
  const noteFs = note ? fitFs(note, edgeRoom, titleWant * 0.6, 22, 1.1) : 0;
  const titleW = title ? (textUnits(title) + 1) * titleFs : 0;
  const noteW = note ? (textUnits(note) + 1) * noteFs : 0;
  const clampX = (x: number, tw: number) => Math.max(40, Math.min(stage.w - tw - 40, x));
  const inner = right ? cx - W / 2 : cx + W / 2;
  const labelY = layout === "bleed" ? (vertical ? cy - H / 2 - 10 : cy + H * 0.2) : layout === "floor" ? cy - H / 2 + H * 0.55 : cy + H / 2 - titleFs * 1.1;
  const titleX = vertical
    ? clampX(cx - W / 2 - 10, titleW)
    : clampX(right ? inner - 40 : inner + 40 - titleW, titleW);
  const noteX = vertical
    ? clampX(cx + W / 2 - noteW + 10, noteW)
    : clampX(right ? inner + 20 : inner - 20 - noteW, noteW);
  const noteY = labelY + (title ? titleFs * 1.5 : 0);
  const titleIn = eBack(prog(t, openAt + 0.26, openAt + 0.5)) * (1 - out);
  const noteIn = eBack(prog(t, openAt + 0.38, openAt + 0.62)) * (1 - out);
  const [tBg, tFg] = look.tileNot(bg, 0);
  const [nBg, nFg] = look.tileNot(tBg, 2);

  // 眼睛:小形状时在正中,撑开后蹦到窗顶上趴着
  const eyeFs = Math.min(W, H) * 0.075;
  const eyeSmall = open <= 0;
  // 贴着侧边的窗,顶点在画外,眼睛挪到露出来的那瓣上
  const bleedSide = layout === "bleed" && !vertical;
  const eyeTop = eOut(prog(t, openAt + 0.2, openAt + 0.45)) * (1 - out);

  return (
    <ZyStage look={look} lands={f2(openAt)}>
      <ZyClip look={look}>
        {shown && (
          <div
            className="zy-ss-frame"
            {...ig.drag}
            {...mr.bind}
            style={{ left: cx - W / 2, top: yNow - H / 2, width: W, height: H, transform: `rotate(${f2(rot)}deg)` }}
          >
            <ZyWindow
              d={d} w={w} h={h} fill={bg} look={look} src={img} tStart={(params.__start ?? 0) + openAt} fit={params.fit}
              inset={0.035} mediaW={mediaW} mediaH={mediaH} mediaX={mediaX} mediaY={mediaY} mediaOpacity={open > 0 ? 1 : 0}
              glossK={0.4}
              empty={<MediaEmpty size={Math.min(W, H) * 0.13} lid={lid} gx={right ? -0.14 : 0.14} />}
              style={{ left: (W - w) / 2, top: (H - h) / 2 }}
            >
              {eyeSmall && (
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Eyes lid={charge > 0.5 ? 0.5 : 0.12} gx={0} gy={charge * 0.1} style={{ fontSize: small * 0.2 }} />
                </div>
              )}
            </ZyWindow>
            <Grip p="img" />
          </div>
        )}
        {params.eyes !== false && img && eyeTop > 0 && layout !== "floor" && (
          <div style={{ position: "absolute", left: bleedSide ? cx + (right ? -1 : 1) * W * 0.24 : cx, top: bleedSide ? cy - H * 0.39 : cy - H / 2 + (params.shape === "burst" ? H * 0.04 : 4), width: 0, height: 0 }}>
            <Eyes lid={lid} gx={right ? -0.14 : 0.14} style={{ position: "absolute", left: -eyeFs * 1.2, top: -eyeFs * 1.05 * eyeTop, fontSize: eyeFs }} />
          </div>
        )}
        {title && (
          <div
            className="zy-ss-tag zy-big zy-surface"
            data-drag-x="textDX"
            data-drag-y="textDY"
            style={{ left: titleX + tx, top: labelY + ty, fontSize: titleFs, background: tBg, color: tFg, pointerEvents: "auto", cursor: "move", opacity: titleIn > 0 ? 1 : 0, transform: `rotate(${f2(-3 * look.tilt + look.jit(1) * 3)}deg) scale(${f2(titleIn)})` }}
          >
            {title}
          </div>
        )}
        {note && (
          <div
            className="zy-ss-tag zy-big zy-surface"
            data-drag-x="textDX"
            data-drag-y="textDY"
            style={{ left: noteX + tx, top: noteY + ty, fontSize: noteFs, background: nBg, color: nFg, pointerEvents: "auto", cursor: "move", opacity: noteIn > 0 ? 1 : 0, transform: `rotate(${f2(2 * look.tilt + look.jit(2) * 3)}deg) scale(${f2(noteIn)})` }}
          >
            {note}
          </div>
        )}
      </ZyClip>
    </ZyStage>
  );
}

export const zyShotShapeDef: EffectDef<ZyShotShapeParams> = {
  id: "zy-shot-shape",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyShotShape",
  description: "异形画框 · 一块小形状先弹出来,顿一下攒劲,里面的素材把它撑开成拱门、花瓣或爆炸星形的大窗,窗壁再抖两下",
  tags: ["聚散飞行"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "shot",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    img: "",
    title: "",
    note: "",
    titleSize: 100,
    shape: "arch",
    layout: "side",
    side: "right",
    frameRatio: "auto",
    fit: "auto",
    eyes: true,
    ...moveDefaults("text"),
    ...frameDefaults("img"),
  } as ZyShotShapeParams,
  controls: [
    mediaControl("img", "截图或视频"),
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    sizeControl("titleSize", "字号"),
    ...LOOK_CONTROLS,
    {
      key: "shape", label: "窗的形状", type: "select",
      options: [{ label: "拱门", value: "arch" }, { label: "花瓣", value: "petal" }, { label: "爆炸星", value: "burst" }, { label: "圆", value: "circle" }, { label: "圆角方", value: "squircle" }],
    },
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "人一旁一整扇窗", value: "side" }, { label: "立在画面底边的门", value: "floor" }, { label: "半扇大窗贴着画面边", value: "bleed" }],
    },
    { key: "side", label: "放在哪边", type: "select", options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }] },
    {
      key: "frameRatio", label: "窗的比例(「人一旁」版式)", type: "select",
      options: [{ label: "跟着素材", value: "auto" }, { label: "竖", value: "tall" }, { label: "方", value: "square" }, { label: "横", value: "wide" }],
    },
    { key: "fit", label: "素材怎么放", type: "select", options: FIT_OPTIONS },
    { key: "eyes", label: "窗顶趴一双眼睛", type: "toggle" },
    ...frameControls("img", "窗"),
    ...moveControls("text", "标题和小字"),
  ],
  Component: ZyShotShape,
};

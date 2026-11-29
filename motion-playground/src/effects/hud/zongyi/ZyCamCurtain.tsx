import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { stageSize, useStageRatio } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { CAM_CONTROLS, CAM_DEFAULTS, CamDrag, CamWin, span, type CamParams, type CamWinGeom } from "./camWin";
import {
  blinkAt, eInOut, Eyes, f2, frameControls, frameDefaults, frameGeom, Grip, lerp, LOOK_CONTROLS_FIXED, LOOK_DEFAULTS, MatShape, mediaControl, moveControls, moveDefaults, prog, ring, rrect, sizeControl, sizeOf,
  textUnits, tokens, unitsOf, useLook, useZyClock, ZyStage, type ZyLook, type ZyLookParams,
} from "./kit";

export interface ZyCamCurtainParams extends ZyLookParams, CamParams {
  note: string;
  textA: string;
  textB: string;
  imgA: string;
  imgB: string;
  /** auto:横版左右拉,竖版上下拉 */
  layout: "auto" | "center" | "split" | "band";
  /** split 版式下人靠哪边 */
  side: "left" | "right";
  /** 中间那条的宽(上下拉时是高)。0 = 自动 */
  size: number;
  titleSize: number;
  folds: number;
  hem: boolean;
  showEyes: boolean;
  textDX: number; textDY: number;
  imgADX: number; imgADY: number; imgADW: number;
  imgBDX: number; imgBDY: number; imgBDW: number;
  __start?: number;
  __end?: number;
}

const CLOSE = 0.6;
const defaults = {
  ...LOOK_DEFAULTS, ...CAM_DEFAULTS,
  note: "", textA: "", textB: "", imgA: "", imgB: "", layout: "auto", side: "left", size: 0, titleSize: 100, folds: 7, hem: true, showEyes: true,
  ...moveDefaults("text"), ...frameDefaults("imgA", "imgB"),
} as ZyCamCurtainParams;

/** 中间那条的落位。axis x:幕从左右拉,y:幕从上下拉。a0、a1 是条的两条边 */
function stripOf(p: ZyCamCurtainParams, W: number, H: number) {
  const vertical = H > W;
  const layout = p.layout === "auto" || !p.layout ? (vertical ? "band" : "center") : p.layout;
  const size = Number(p.size) || 0;
  if (layout === "band") {
    const h = Math.min(size || 840, H - 400);
    const a0 = (vertical ? 270 : 150) + (Number(p.camDY) || 0);
    return { axis: "y" as const, L: H, a0, a1: a0 + h };
  }
  const w = Math.min(size || (vertical ? 560 : 600), W - 200);
  const dx = Number(p.camDX) || 0;
  const a0 = (layout === "split" ? (p.side === "right" ? W - w - W * 0.09 : W * 0.09) : (W - w) / 2) + dx;
  return { axis: "x" as const, L: W, a0, a1: a0 + w };
}

/** 两块幕此刻拉到哪:左幕比右幕早一点到,到了撞一下回弹 */
function edgesAt(p: ZyCamCurtainParams, W: number, H: number, el: number, total: number) {
  const s = stripOf(p, W, H);
  const c = span(total, CLOSE);
  const lag = c * 0.12;
  const closeOf = (d: number) => eInOut(prog(el, d, d + c - lag)) + ring(el - d - c + lag, 16, 7) * 0.035;
  const openK = eInOut(prog(el, total - c, total));
  const kA = closeOf(0) * (1 - openK), kB = closeOf(lag) * (1 - openK);
  return { ...s, kA, kB, e0: lerp(0, s.a0, kA), e1: lerp(s.L, s.a1, kB) };
}

/** 口播窗此刻的几何,预览(def.pipAt)和导出(卡里)都调它。窗就是两块幕中间的缝:人在原地不动,幕把他夹成一条 */
export function curtainGeom(params: Record<string, unknown>, ratio: "h" | "v" | "4:3", el: number, total: number): CamWinGeom | undefined {
  if (el <= 0 || el >= total) return undefined;
  const p = { ...defaults, ...params } as ZyCamCurtainParams;
  const { w: W, h: H } = stageSize(ratio);
  const e = edgesAt(p, W, H, el, total);
  const fx = Number(p.focusX);
  if (e.axis === "x") return { x: e.e0, y: 0, w: Math.max(2, e.e1 - e.e0), h: H, r: 0, focus: `${Number.isFinite(fx) ? fx : 50}% 50%` };
  const h = Math.max(2, e.e1 - e.e0);
  // 上下夹:取景点算到缝的位置和原片对齐,人的位置不跳
  const fy = H > h ? (e.e0 / (H - h)) * 100 : 50;
  return { x: 0, y: e.e0, w: W, h, r: 0, focus: `${Number.isFinite(fx) ? fx : 50}% ${f2(fy)}%` };
}

/** 把一段字排进一块地方:手动 | 换行优先,否则按能放下的最大字号自动折行,一个字都不丢 */
function fitBlock(text: string, roomW: number, roomH: number, base: number) {
  const manual = text.split("|").map((s) => s.trim()).filter(Boolean);
  const lh = 1.2;
  if (!manual.length) return { lines: [] as string[], fs: base };
  if (manual.length > 1) {
    const widest = Math.max(...manual.map((l) => textUnits(l)));
    return { lines: manual, fs: Math.min(base, roomW / (widest + 0.4), roomH / (manual.length * lh)) };
  }
  const total = textUnits(manual[0]);
  let best = { n: 1, fs: 0 };
  for (let n = 1; n <= 8; n++) {
    const fs = Math.min(base, roomW / (Math.ceil(total / n) + 1.2), roomH / (n * lh));
    if (fs > best.fs + 0.5) best = { n, fs };
  }
  const per = Math.ceil(total / best.n);
  const out: string[] = [];
  let cur = "", u = 0;
  for (const w of tokens(manual[0])) {
    const wu = w.trim() ? unitsOf(w) : 0.3;
    if (u + wu > per + 0.5 && cur) { out.push(cur.trim()); cur = ""; u = 0; }
    cur += w; u += wu;
  }
  if (cur.trim()) out.push(cur.trim());
  const widest = Math.max(...out.map((l) => textUnits(l)));
  return { lines: out, fs: Math.min(best.fs, roomW / (widest + 0.4), roomH / (out.length * lh)) };
}

/** 一块幕:幕布、褶子、靠缝的滚边。x0..x1 × y0..y1 是这块幕此刻占的地方,inner 是靠缝那条边 */
function Cloth({ x0, y0, x1, y1, axis, inner, fill, look, folds, hem, t, seed }: { x0: number; y0: number; x1: number; y1: number; axis: "x" | "y"; inner: "start" | "end"; fill: string; look: ZyLook; folds: number; hem: boolean; t: number; seed: number }) {
  const w = x1 - x0, h = y1 - y0;
  if (w <= 0 || h <= 0) return null;
  const main = axis === "x" ? w : h, cross = axis === "x" ? h : w;
  const hemW = hem ? 16 : 0;
  const n = Math.max(0, Math.round(folds));
  return (
    <>
      <MatShape look={look} fill={fill} d={rrect(x0, y0, w, h, 0)} glossK={0.25} />
      {Array.from({ length: n }, (_, i) => {
        // 褶子从靠缝这边往外排,外面的宽。随时间轻轻晃
        const u = (i + 0.5 + look.jit(i, seed) * 0.2) / n;
        const pos = (inner === "end" ? 1 - u : u) * main + Math.sin(t * 1.4 + i * 1.3 + seed) * 5;
        const fw = (main / n) * 0.34;
        return axis === "x"
          ? <rect key={i} x={x0 + pos - fw / 2} y={y0 - 2} width={fw} height={cross + 4} fill="#000" opacity={0.13} rx={fw / 2} />
          : <rect key={i} x={x0 - 2} y={y0 + pos - fw / 2} width={cross + 4} height={fw} fill="#000" opacity={0.13} rx={fw / 2} />;
      })}
      {hem && (axis === "x"
        ? <rect x={inner === "end" ? x1 - hemW : x0} y={y0} width={hemW} height={h} fill={look.line} />
        : <rect x={x0} y={inner === "end" ? y1 - hemW : y0} width={w} height={hemW} fill={look.line} />)}
    </>
  );
}

/** 拉幕分屏:两块色幕从两边拉过来,把人夹成中间一条,两侧的幕上放字和素材;结束幕拉开,人回满屏 */
function ZyCamCurtain({ params, playToken }: EffectProps<ZyCamCurtainParams>) {
  const look = useLook(params);
  // 口播窗的几何按真实秒走(def.pipAt 拿不到动画速度,预览和导出要对得上);只有字块、眨眼这些装饰跟倍速
  const { t: tFx, rt: t, D } = useZyClock(params, playToken);
  const ratio = useStageRatio();
  const { w: W, h: H } = stageSize(ratio);
  const total = Number.isFinite(D) ? D : 12;
  const el = Math.max(t, 0.0001);
  const e = edgesAt(params, W, H, el, total);
  const g = curtainGeom(params as unknown as Record<string, unknown>, ratio, el, total);
  const [bgA, fgA] = look.tile(1);
  const [bgB, fgB] = look.tileNot(bgA, 0);
  const folds = Number(params.folds ?? 7);
  const hem = params.hem !== false;
  const X = e.axis === "x";

  // 幕上的东西钉在幕上,跟着幕一起拉进来:算的是落定时的位置,再整体平移
  const slideA = e.e0 - e.a0, slideB = e.e1 - e.a1;
  const pad = 48;
  const box = (first: boolean): CSSProperties & { w: number; h: number } => {
    if (X) {
      const x0 = first ? 0 : e.a1, x1 = first ? e.a0 : W;
      return { left: x0 + pad, top: H > W ? 200 : 60, w: x1 - x0 - pad * 2, h: H - (H > W ? 520 : 120) };
    }
    const y0 = first ? 0 : e.a1, y1 = first ? e.a0 : H;
    const top = first ? y0 + (H > W ? 110 : 30) : y0 + 40;
    const bottom = first ? y1 - 24 : y1 - (H > W ? 280 : 40);
    // 上面那块幕左边探着一双眼,字让开,不叠在一起
    const eyeGap = first && params.showEyes !== false ? 190 : 0;
    return { left: 70 + eyeGap, top, w: W - 140 - eyeGap * 2, h: bottom - top };
  };

  // 普通函数,不当组件用:当组件每帧都会重新挂载,素材会闪
  const face = (first: boolean, texts: string[], imgs: { p: string; src: string }[], bg: string, fg: string, extra?: string) => {
    const b = box(first);
    const words = texts.filter((x) => x.trim());
    if (!words.length && !imgs.length && !extra) return null;
    const textRoomH = (b.h * (imgs.length ? 0.36 : extra ? 0.8 : 1)) / Math.max(1, words.length);
    const narrow = b.w < 240;
    // 太窄就竖排:宽高对调着排,一列就是一行
    const base = sizeOf(H > W ? 112 : 124, params.titleSize);
    const blocks = words.map((x) => (narrow ? fitBlock(x, Math.max(40, textRoomH), b.w, base) : fitBlock(x, b.w, Math.max(40, textRoomH), base)));
    const fsMain = blocks[0]?.fs ?? sizeOf(80, params.titleSize);
    const slide = first ? slideA : slideB;
    const baseW = Math.min(b.w * 0.86, 640);
    return (
      <div className="zy-cc-face" data-drag-x="textDX" data-drag-y="textDY"
        style={{
          left: b.left, top: b.top, width: b.w, height: b.h, color: fg,
          transform: `translate(${f2((X ? slide : 0) + (Number(params.textDX) || 0))}px,${f2((X ? 0 : slide) + (Number(params.textDY) || 0))}px)`,
        }}>
        {blocks.map(({ lines, fs }, n) => (
          <div key={n} className="zy-big" style={{ fontSize: fs, textAlign: "center", writingMode: narrow ? "vertical-rl" : undefined, lineHeight: 1.2 }}>
            {lines.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
          </div>
        ))}
        {imgs.map(({ p, src }, n) => {
          const ig = frameGeom(params, p, baseW);
          return (
            <div key={p} className="zy-cc-img zy-surface" data-drag-x={ig.drag["data-drag-x"]} data-drag-y={ig.drag["data-drag-y"]}
              style={{ width: baseW * ig.k, background: fg === "#ffffff" ? "#ffffff" : "#111014", ["--zy-cc-h" as string]: `${Math.round((b.h * (words.length ? 0.54 : 0.9)) / imgs.length)}px`, transform: `translate(${ig.dx}px,${ig.dy}px) rotate(${f2((n % 2 ? 2 : -2) * look.tilt)}deg)` }}>
              <MediaImg src={src} tStart={(params.__start ?? 0) + 0.06} />
              <Grip p={p} />
            </div>
          );
        })}
        {extra && <div className="zy-crew" style={{ fontSize: Math.max(30, Math.min(fsMain * 0.56, 56)), background: fg, color: bg, whiteSpace: "normal", maxWidth: b.w, transform: `rotate(${f2(-2 * look.tilt + look.jit(7) * 3)}deg)` }}>{extra}</div>}
      </div>
    );
  };
  // 哪块幕窄得放不下字(一大一小的小幕),内容一起放到另一块上,不缩成看不清的小字
  const tooNarrow = (first: boolean) => X && box(first).w < 150;
  const textA = params.textA ?? "", textB = params.textB ?? "";
  const imgsA = params.imgA ? [{ p: "imgA", src: params.imgA }] : [];
  const imgsB = params.imgB ? [{ p: "imgB", src: params.imgB }] : [];
  const note = (params.note ?? "").trim();
  const faces = tooNarrow(true)
    ? face(false, [textA, textB], [...imgsA, ...imgsB], bgB, fgB, note)
    : tooNarrow(false)
      ? face(true, [textA, textB], [...imgsA, ...imgsB], bgA, fgA, note)
      : <>{face(true, [textA], imgsA, bgA, fgA)}{face(false, [textB], imgsB, bgB, fgB, note)}</>;

  const eyeFs = 58;
  const eyeRoom = X ? e.e0 > eyeFs * 3.2 : e.e0 > eyeFs * 1.6;
  const lid = Math.max(0.3, blinkAt(tFx, CLOSE + 0.6, 2.3));

  return (
    <ZyStage look={look} fixed rawLands lands={f2(span(total, CLOSE))}>
      <svg className="zy-arrow" viewBox={`0 0 ${W} ${H}`} aria-hidden>
        {X ? (
          <>
            <Cloth x0={-2} y0={0} x1={e.e0 + 1} y1={H} axis="x" inner="end" fill={bgA} look={look} folds={folds} hem={hem} t={t} seed={1} />
            <Cloth x0={e.e1 - 1} y0={0} x1={W + 2} y1={H} axis="x" inner="start" fill={bgB} look={look} folds={folds} hem={hem} t={t} seed={2} />
          </>
        ) : (
          <>
            <Cloth x0={0} y0={-2} x1={W} y1={e.e0 + 1} axis="y" inner="end" fill={bgA} look={look} folds={Math.ceil(folds / 2)} hem={hem} t={t} seed={1} />
            <Cloth x0={0} y0={e.e1 - 1} x1={W} y1={H + 2} axis="y" inner="start" fill={bgB} look={look} folds={folds} hem={hem} t={t} seed={2} />
          </>
        )}
      </svg>
      {g && <CamWin src={params.camSrc} g={g} />}
      {g && prog(t, CLOSE, CLOSE + 0.1) >= 1 && t < total - CLOSE && <CamDrag g={g} />}
      {faces}
      {params.showEyes !== false && eyeRoom && (
        <div style={{ position: "absolute", fontSize: eyeFs, ...(X ? { left: e.e0 - eyeFs * 2.5 - (hem ? 26 : 10), top: H > W ? 150 : 60 } : { left: 70 + look.jit(9) * 30, top: e.e0 - eyeFs * 1.3 - (hem ? 24 : 8) }) }}>
          <Eyes lid={lid} gx={X ? 0.16 : 0.06} gy={X ? 0.04 : 0.16} />
        </div>
      )}
    </ZyStage>
  );
}

export const zyCamCurtainDef: EffectDef<ZyCamCurtainParams> = {
  id: "zy-cam-curtain",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyCamCurtain",
  description: "拉幕分屏 · 两块色幕从两边拉过来,把人夹成中间一条,两侧幕上放字和素材;结束幕拉开,人回满屏",
  tags: ["取景重构"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "camera",
  selfExit: true,
  pipAt: curtainGeom,
  defaults,
  controls: [
    ...CAM_CONTROLS,
    { key: "textA", label: "第一块幕的字(| 换行,空 = 不要)", type: "text" },
    mediaControl("imgA", "第一块幕的素材"),
    { key: "textB", label: "第二块幕的字(| 换行,空 = 不要)", type: "text" },
    mediaControl("imgB", "第二块幕的素材"),
    { key: "note", label: "第二块幕的小字(空 = 不要)", type: "text" },
    sizeControl("titleSize", "字号"),
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "自动(横版左右拉,竖版上下拉)", value: "auto" }, { label: "人在正中,左右拉", value: "center" }, { label: "人靠一边,一大一小", value: "split" }, { label: "上下拉,人在中间一横条", value: "band" }],
    },
    { key: "side", label: "一大一小时人靠哪边", type: "select", options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }] },
    { key: "size", label: "中间那条多宽(0 = 自动)", type: "range", min: 0, max: 1400, step: 10, unit: "px" },
    { key: "folds", label: "幕布褶子", type: "range", min: 0, max: 16, step: 1, unit: "道" },
    { key: "hem", label: "靠缝的滚边", type: "toggle" },
    { key: "showEyes", label: "幕上探一双眼", type: "toggle" },
    ...moveControls("text", "幕上的字"),
    ...frameControls("imgA", "第一块素材"),
    ...frameControls("imgB", "第二块素材"),
    ...LOOK_CONTROLS_FIXED,
  ],
  Component: ZyCamCurtain,
};

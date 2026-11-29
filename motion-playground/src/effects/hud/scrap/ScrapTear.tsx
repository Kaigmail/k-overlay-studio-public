import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { eIn, eInOut, emW, eOut, f2, HAND_CONTROL, HandText, PAPER_CONTROL, polyCss, prog, ScrapStage, Stroke, useScrapClock, type ScrapHand, type ScrapPaper, colorControl, KIT_CONTROLS, KIT_DEFAULTS, resolveKit, frameControls, KitBox, PaperBg } from "./kit";
import { CAM_CONTROLS, CAM_DEFAULTS, camPip, ScrapCam, type CamSafe } from "./cam";

export interface ScrapTearParams extends Record<string, unknown> {
  paper: ScrapPaper;
  hand: ScrapHand;
  /** 版式:裂口默认方向 / 换个方向撕 */
  layout: "cross" | "flip";
  label: string;
  title: string;
  titleSize: number;
  /** 夹在两层之间的那层纸 */
  inner: string;
  ink: string;
  __start?: number;
  __end?: number;
}

/** 单卡预览没有卡长时,按这个长度演完 */
const FALLBACK = 2.4;
/** 小头像贴在这张纸上:撕开之前放回满屏 */
const camT = (D: number) => {
  const L = Number.isFinite(D) ? Math.max(1.2, D) : FALLBACK;
  const ripAt = L - Math.min(0.78, L * 0.5);
  return { in0: 0.08, in1: Math.max(0.3, Math.min(0.55, ripAt * 0.45)), out0: Math.max(0.35, ripAt - 0.3), out1: ripAt };
};
type Pt = [number, number];
const SAFE: CamSafe = (_p, ratio) => (ratio === "v" ? { x: 620, y: 1290, w: 420, h: 310 } : { x: 1450, y: 680, w: 430, h: 380 });

/** 撕纸转场:整屏纸盖下来写章节名,一道裂口把字一起撕成两半,里面还夹着一层彩纸慢半拍跟着裂,碎纸屑往下掉 */
function ScrapTear({ params, playToken }: EffectProps<ScrapTearParams>) {
  const stage = useStageSize();
  const kit = resolveKit({ ...params, kShape: "torn" });
  const v = (stage.h > stage.w) !== (params.layout === "flip");
  const { t, D } = useScrapClock(params, playToken);
  const L = Number.isFinite(D) ? Math.max(1.2, D) : FALLBACK;
  const { w, h } = stage;
  const M = 700; // 纸比画面大一圈,转起来也不露边

  const enter = eOut(prog(t, 0, Math.min(0.3, L * 0.2)));
  const ripDur = Math.min(0.78, L * 0.5);
  const ripAt = L - ripDur;
  const crack = eInOut(prog(t, ripAt, ripAt + ripDur * 0.42)); // 裂开成 V 字
  const away = eIn(prog(t, ripAt + ripDur * 0.3, L)); // 两半飞走
  const ripped = t >= ripAt;

  // 横版裂口竖着走,字被从中间撕开;竖版裂口横着走,落在标题和小字之间偏上
  const seamOf = (seed: number, shift: number): Pt[] => (v
    ? kit.torn(-M, h * 0.5 + shift, w + M, h * 0.5 + 40 + shift, seed, 15, 20)
    : kit.torn(w * 0.525 + shift, -M, w * 0.475 + shift, h + M, seed, 15, 20));
  const sideA = (seam: Pt[]): Pt[] => (v
    ? [...seam, [w + 2 * M, -2 * M], [-2 * M, -2 * M]]
    : [...seam, [-2 * M, h + 2 * M], [-2 * M, -2 * M]]);
  const sideB = (seam: Pt[]): Pt[] => (v
    ? [...seam, [w + 2 * M, h + 2 * M], [-2 * M, h + 2 * M]]
    : [...seam, [w + 2 * M, h + 2 * M], [w + 2 * M, -2 * M]]);
  const inStage = (pts: Pt[]) => pts.map(([x, y]) => [x + M, y + M] as Pt);

  // 从裂口远端的支点转开
  const pivot = v ? `${M}px ${h * 0.5 + M}px` : `${w * 0.475 + M}px ${h + M}px`;
  const move = (side: 1 | -1, k: number, a: number) => {
    // side=-1 是 A 半边(横版左 / 竖版上)
    const deg = (v ? 15 : 9) * k + a * (v ? 13 : 11);
    const dist = a * (v ? h * 0.74 : w * 0.8);
    return v
      ? `translateY(${f2(side * dist)}px) rotate(${f2(side * deg)}deg)`
      : `translateX(${f2(side * dist)}px) rotate(${f2(side * deg)}deg)`;
  };
  const lag = 0.09;
  const crackIn = eInOut(prog(t, ripAt + lag, ripAt + lag + ripDur * 0.42));
  const awayIn = eIn(prog(t, ripAt + lag + ripDur * 0.3, L));

  const cap = 170 * ((Number(params.titleSize) || 100) / 100);
  const widthMax = w - (v ? 130 : 280);
  const em = emW(params.title);
  // 略超一点就缩字,超很多才换行,不留一个字掉到第二行
  const lines = widthMax / Math.max(1, em) >= cap * 0.7 ? 1 : v && (widthMax * 1.8) / Math.max(1, em) < 80 ? 3 : 2;
  const fs = Math.min(cap, (widthMax * (lines === 1 ? 0.95 : lines * 0.9)) / Math.max(1, em));
  const textAt = Math.min(0.26, L * 0.16);
  const textBlock: CSSProperties = v
    ? { left: 65, right: 65, top: h * 0.5 + 80, textAlign: "left" }
    : { left: 140, right: 140, top: h * 0.5 - fs * lines * 0.66 - 8, textAlign: "center" };
  const ulK = eOut(prog(t, textAt + 0.28, textAt + 0.62));

  const layerStyle: CSSProperties = { left: -M, top: -M, width: w + 2 * M, height: h + 2 * M };
  const ulW = Math.min(widthMax, (em * fs) / lines);
  const Content: ReactNode = (
    <>
      {params.label && (
        <div className="skb-tear-label" style={{ color: (params.ink || kit.ink), ...(v ? { left: 65, top: h * 0.5 - 190 } : { left: 0, right: 0, top: h * 0.5 - fs * lines * 0.66 - 96, textAlign: "center" }) }}>
          <HandText text={params.label} t={t} at={textAt - 0.06} step={0.025} rise={6} />
        </div>
      )}
      <div className="skb-tear-title" style={{ ...textBlock, fontSize: fs, color: (params.ink || kit.ink) }}>
        <HandText text={params.title} t={t} at={textAt} step={Math.min(0.05, 0.4 / Math.max(1, em))} />
        <svg className="skb-tear-ul" viewBox={`0 0 ${f2(ulW)} 16`} style={v ? { left: 0, width: ulW } : { left: "50%", width: ulW, marginLeft: -ulW / 2 }} aria-hidden>
          <Stroke k={ulK} d={`M3 9c${f2(ulW * 0.15)} -8 ${f2(ulW * 0.3)} 6 ${f2(ulW * 0.45)} 0s${f2(ulW * 0.33)} -5 ${f2(ulW * 0.54)} 1`} />
        </svg>
      </div>
    </>
  );

  const half = (side: 1 | -1) => {
    const make = side < 0 ? sideA : sideB;
    const seam = seamOf(5, 0);
    const lip = side < 0 ? 9 : -9;
    return (
      <div className="skb-tear-half" key={side} style={{ transformOrigin: pivot, ...layerStyle, transform: move(side, crack, away) }}>
        <div className="skb-tear-fill" style={{ background: "#fffdf6", clipPath: polyCss(inStage(make(seamOf(9, lip)))) }} />
        <div className="skb-tear-fill" style={{ clipPath: polyCss(inStage(make(seam))) }}>
          <PaperBg />
          <div style={{ position: "absolute", left: M, top: M, width: w, height: h }}><KitBox params={params}>{Content}</KitBox></div>
        </div>
      </div>
    );
  };
  const innerHalf = (side: 1 | -1) => {
    const make = side < 0 ? sideA : sideB;
    const shift = side < 0 ? 34 : -34;
    return (
      <div className="skb-tear-half" key={`i${side}`} style={{ transformOrigin: pivot, ...layerStyle, transform: move(side, crackIn, awayIn) }}>
        <div className="skb-tear-fill" style={{ background: (params.inner || kit.accent), clipPath: polyCss(inStage(make(seamOf(14, shift)))) }} />
      </div>
    );
  };

  // 碎纸屑:从裂口里蹦出来,按抛物线往下掉
  const bits = ripped ? Array.from({ length: 22 }, (_, i) => {
    const at = ripAt + kit.rnd(i + 1) * ripDur * 0.34;
    const life = 0.62;
    const u = (t - at) / life;
    if (u < 0 || u > 1) return null;
    const along = kit.rnd(i + 11);
    const x0 = v ? along * w : w * (0.525 - 0.05 * along);
    const y0 = v ? h * 0.5 + 40 * along : along * h;
    const dir = kit.rnd(i + 23) > 0.5 ? 1 : -1;
    const sp = 130 + kit.rnd(i + 37) * 330;
    const x = x0 + (v ? (kit.rnd(i + 41) - 0.5) * 220 * u : dir * sp * u);
    const y = y0 + (v ? dir * sp * 0.5 * u : -80 * u) + 900 * u * u;
    const s = 8 + kit.rnd(i + 53) * 22;
    return <i key={i} className="skb-tear-bit" style={{ left: x, top: y, width: s, height: s * (0.45 + kit.rnd(i + 61) * 0.7), background: i % 3 === 0 ? (params.inner || kit.accent) : i % 3 === 1 ? "#fffdf6" : "var(--skb-paper)", opacity: f2(1 - eIn(u)), transform: `rotate(${f2(kit.rnd(i + 67) * 360 + u * 460 * dir)}deg)` }} />;
  }) : null;

  return (
    <ScrapStage kit={kit} className="skb-tear" lands={[Math.min(0.3, L * 0.2), ripAt].map(f2).join(",")}>
      {!ripped ? (
        <div className="skb-sheet" style={{ transform: `translateY(${f2((1 - enter) * 106)}%)` }}><PaperBg /><KitBox params={params}>{Content}</KitBox></div>
      ) : (
        <>
          {innerHalf(-1)}{innerHalf(1)}
          {half(-1)}{half(1)}
          {bits}
        </>
      )}
      <ScrapCam params={params} t={t} D={D} T={camT(D)} safe={SAFE} />
    </ScrapStage>
  );
}

export const scrapTearDef: EffectDef<ScrapTearParams> = {
  id: "scrap-tear",
  addedAt: "2026-11-01",
  name: "ScrapTear",
  description: "撕纸转场 · 整屏纸盖下来写章节名,一道裂口连字一起撕成两半,夹层彩纸慢半拍跟着裂,露出下一段画面。卡长 2-3 秒",
  tags: ["聚散飞行"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  fn: "chapter",
  ...camPip(SAFE, camT),
  demo: { label: "CHAPTER 2" },
  defaults: { ...KIT_DEFAULTS, ...CAM_DEFAULTS, camStyle: "torn", paper: "", hand: "", layout: "cross", label: "", title: "接下来讲方法", titleSize: 100, inner: "", ink: "" },
  controls: [
    { key: "label", label: "小字", type: "text" },
    { key: "title", label: "章节名", type: "text" },
    { key: "titleSize", label: "章节名大小", type: "range", min: 40, max: 120, step: 1, unit: "%" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "裂口默认方向", value: "cross" }, { label: "换个方向撕", value: "flip" }] },
    colorControl("inner", "夹层彩纸(空 = 强调色)"),
    colorControl("ink", "字色(空 = 跟随)"),
    PAPER_CONTROL, HAND_CONTROL,
    ...CAM_CONTROLS,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapTear,
};

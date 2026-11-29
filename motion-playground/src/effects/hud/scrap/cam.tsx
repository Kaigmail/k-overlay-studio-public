import type { CSSProperties, ReactNode } from "react";
import { stageSize, useStageRatio, type StageRatio } from "../../../stage";
import { FxVideo } from "../MediaImg";
import { cl, eBack, eInOut, f2, Grip, polyCss, prog, resolveKit, tornRect } from "./kit";
import { camFocus } from "../../stageAvoid";

/* ============ 小头像:盖住人的整屏卡,把人贴回画面。预览和导出共用 scrapCamAt 这一份几何 ============ */

const IS_EXPORT = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("export") === "1";

export type CamStyle = "tape" | "sticker" | "torn" | "stamp" | "tag";
export const CAM_DEFAULTS = {
  camOn: false, camStyle: "tape" as CamStyle, camCorner: "", camHome: "br", camSrc: "", camInAt: 0.1, camDX: 0, camDY: 0, camDW: 0,
};
export const CAM_CONTROLS = [
  { key: "camOn", label: "小头像(把人贴回画面)", type: "toggle" as const },
  { key: "camStyle", label: "小头像 · 造型", type: "select" as const, options: [{ label: "胶带相片", value: "tape" }, { label: "圆形贴纸", value: "sticker" }, { label: "撕边纸片", value: "torn" }, { label: "邮票", value: "stamp" }, { label: "挂牌", value: "tag" }] },
  { key: "camCorner", label: "小头像 · 位置", type: "select" as const, options: [{ label: "自动", value: "" }, { label: "右下", value: "br" }, { label: "左下", value: "bl" }, { label: "右上", value: "tr" }, { label: "左上", value: "tl" }] },
  { key: "camDX", label: "小头像 · 横移(也可直接拖)", type: "range" as const, min: -1800, max: 1800, step: 1, unit: "px" },
  { key: "camDY", label: "小头像 · 纵移", type: "range" as const, min: -1800, max: 1800, step: 1, unit: "px" },
  { key: "camDW", label: "小头像 · 大小(拖右下角也行)", type: "range" as const, min: -220, max: 500, step: 1, unit: "px" },
  { key: "camSrc", label: "小头像 · 口播视频(烤进导出,空 = 用全局口播)", type: "text" as const, accept: "video/mp4,video/quicktime,video/webm" },
];
export const camIsOn = (p: Record<string, unknown>) => p.camOn === true;

/**
 * 安全区:小头像默认放哪,每张卡自己声明(按版式、画幅、内容多少算),不压字、不压素材。
 * - x/y/w/h 是这块空地,小头像在里面居中,放不下就缩到放得下。
 * - room:内容排满了腾不出空地时,开着小头像就把内容整块挪开缩小(CamRoom 用它),没有就不动。
 * 用户在面板选了「右下」这些位置,就听用户的。
 */
export interface CamZone { x: number; y: number; w: number; h: number; room?: { dx: number; dy: number; k: number } }
export type CamSafe = (p: Record<string, unknown>, ratio: StageRatio) => CamZone;
/** 相框伸出人像框的量(上、下、左右),算空地够不够要算上它 */
const CAM_OVER: Record<CamStyle, [number, number, number]> = { tape: [36, 54, 18], sticker: [26, 26, 26], torn: [22, 22, 22], stamp: [20, 20, 20], tag: [164, 16, 16] };

const CAM_ASPECT: Record<CamStyle, number> = { tape: 1.2, sticker: 1, torn: 1.08, stamp: 1.22, tag: 1.3 };
const CAM_ROT: Record<CamStyle, number> = { tape: -3.5, sticker: 4, torn: -2, stamp: 3, tag: 5 };

/** 小头像停稳时的框。按造型定比例,按四个角落位,竖版避开平台界面 */
export function scrapCamBox(p: Record<string, unknown>, ratio: StageRatio, safe?: CamSafe) {
  const { w: SW, h: SH } = stageSize(ratio);
  const v = ratio === "v";
  const kit = resolveKit(p);
  const style = ((p.camStyle as CamStyle) in CAM_ASPECT ? p.camStyle : "tape") as CamStyle;
  let w = Math.max(120, (v ? 320 : 340) + (Number(p.camDW) || 0));
  let h = Math.round(w * CAM_ASPECT[style]);
  const zone = !p.camCorner && safe ? safe(p, ratio) : null;
  if (zone) {
    const [oT, oB, oS] = CAM_OVER[style];
    const k = Math.min(1, (zone.w - oS * 2) / w, (zone.h - oT - oB) / h);
    if (k < 1) { w = Math.max(120, Math.round(w * k)); h = Math.round(w * CAM_ASPECT[style]); }
    const x = zone.x + (zone.w - w) / 2 + (Number(p.camDX) || 0);
    const y = zone.y + oT + (zone.h - oT - oB - h) / 2 + (Number(p.camDY) || 0);
    return { x, y, w, h, r: style === "sticker" ? w / 2 : style === "tape" || style === "tag" ? 4 : 0, rot: kit.rot(CAM_ROT[style], 91, 4), style, kit };
  }
  // 没声明安全区的卡:横版落在这张卡留的位置(camHome),竖版统一落右下
  const corner = String(p.camCorner || (v ? "br" : p.camHome || "br"));
  const mx = v ? 60 : 72, top = v ? 190 : 70, bot = v ? 330 : 80;
  const x = (corner.endsWith("l") ? mx : SW - mx - w) + (Number(p.camDX) || 0);
  const y = (corner.startsWith("t") ? top : SH - bot - h) + (Number(p.camDY) || 0);
  return { x, y, w, h, r: style === "sticker" ? w / 2 : style === "tape" || style === "tag" ? 4 : 0, rot: kit.rot(CAM_ROT[style], 91, 4), style, kit };
}

/** 邮票齿孔 / 撕边 的外形,百分比写,k 是撕开程度:满屏时是整块矩形,收进框才出边 */
function camClip(style: CamStyle, seed: number, k: number, edge: number) {
  if (k < 0.02) return undefined;
  if (style === "stamp") {
    const pts: string[] = [];
    const n = 14, m = 16, d = 1.4 * k;
    const side = (fn: (i: number) => [number, number], c: number) => {
      for (let i = 0; i < c; i++) { const [a, b] = fn(i); pts.push(`${f2(a)}% ${f2(b)}%`); }
    };
    side((i) => [(i / n) * 100, i % 2 ? d * 1.1 : 0], n);
    side((i) => [100 - (i % 2 ? d : 0), (i / m) * 100], m);
    side((i) => [100 - (i / n) * 100, 100 - (i % 2 ? d * 1.1 : 0)], n);
    side((i) => [i % 2 ? d : 0, 100 - (i / m) * 100], m);
    return `polygon(${pts.join(",")})`;
  }
  if (style === "torn") {
    const a = 2.2 * k * Math.max(0.4, edge);
    const pts = tornRect(100, 100, 41 + seed * 7.31, a, 7);
    return `polygon(${pts.map(([x, y]) => `${f2(Math.max(0, Math.min(100, x)))}% ${f2(Math.max(0, Math.min(100, y)))}%`).join(",")})`;
  }
  return undefined;
}

export interface CamTiming { in0?: number; in1?: number; out0?: number; out1?: number }

/**
 * 这一刻人在哪。开头从满屏(和原片重合)收进小框,结尾放回满屏。
 * 退场赶在编辑台最后 0.3 秒整卡淡出之前走完,否则会重影。
 * 画布按它挪舞台上那条真口播,导出按它画烤入的口播。
 */
export function scrapCamAt(p: Record<string, unknown>, ratio: StageRatio, elapsed: number, total: number, T: CamTiming = {}, safe?: CamSafe) {
  const { w: SW, h: SH } = stageSize(ratio);
  const B = scrapCamBox(p, ratio, safe);
  const in0 = T.in0 ?? (Number(p.camInAt) || 0), in1 = T.in1 ?? in0 + 0.62;
  const out1 = T.out1 ?? (Number.isFinite(total) ? total - Math.min(0.3, total * 0.1) : Infinity);
  const out0 = T.out0 ?? out1 - 0.58;
  const kIn = eInOut(prog(elapsed, in0, in1));
  const kOut = Number.isFinite(out1) ? eInOut(prog(elapsed, out0, out1)) : 0;
  const k = kIn * (1 - kOut);
  const lerp = (a: number, b: number) => a + (b - a) * k;
  return {
    x: lerp(0, B.x), y: lerp(0, B.y), w: lerp(SW, B.w), h: lerp(SH, B.h), r: lerp(0, B.r), rot: B.rot * k,
    clip: camClip(B.style, B.kit.seed, k, B.kit.edgeK),
    k, box: B,
  };
}

/** 给 EffectDef 用:pipAt 和 pipWhen 成对写,这张卡开了小头像才动舞台上的口播 */
export const camPip = (safe: CamSafe, T?: (total: number) => CamTiming) => ({
  pipWhen: camIsOn,
  camSafe: safe,
  pipAt: (p: Record<string, unknown>, ratio: StageRatio, elapsed: number, total: number, timed = true) => {
    if (!timed) return { ...scrapCamBox(p, ratio, safe), clip: camClip(scrapCamBox(p, ratio, safe).style, Number(p.seed) || 0, 1, resolveKit(p).edgeK) };
    const g = scrapCamAt(p, ratio, elapsed, total, T?.(total), safe);
    return { x: g.x, y: g.y, w: g.w, h: g.h, r: g.r, rot: g.rot, clip: g.clip };
  },
});

/* ============ 运镜卡:人一直在窗里,窗的形状和纸各卡自己画。几何从这里走,预览和导出共用 ============ */

export interface CamShape { x: number; y: number; w: number; h: number; r: number; rot: number }
/** 卡自己演完退场(selfExit):走到卡尾正好回满屏,没有整卡淡出要躲 */
export const camCardTiming = (total: number): CamTiming => ({ in0: 0.1, in1: 0.72, out0: total - 0.6, out1: total });

/** 这一刻窗在哪:满屏 → 停稳的框 → 回满屏。k 是收进去的程度 */
export function camMove(B: CamShape, ratio: StageRatio, elapsed: number, total: number) {
  const { w: SW, h: SH } = stageSize(ratio);
  const T = Number.isFinite(total) ? camCardTiming(total) : { in0: 0.1, in1: 0.72, out0: Infinity, out1: Infinity };
  const k = eInOut(prog(elapsed, T.in0!, T.in1!)) * (Number.isFinite(T.out1) ? 1 - eInOut(prog(elapsed, T.out0!, T.out1!)) : 1);
  const lerp = (a: number, b: number) => a + (b - a) * k;
  return { x: lerp(0, B.x), y: lerp(0, B.y), w: lerp(SW, B.w), h: lerp(SH, B.h), r: lerp(0, B.r), rot: B.rot * k, k };
}
/** 人在窗里的取景:按停稳的框和素材形状算,不填就自动把脸摆好 */
export const camPos = (p: Record<string, unknown>, B: CamShape, ratio: StageRatio) => camFocus(B, stageSize(ratio), p).pos;

export const CAM_CARD_DEFAULTS = { camSrc: "", side: "left", size: 100, note: "", camShape: "", focusX: 50, focusY: 0, camDX: 0, camDY: 0, camDW: 0 };
export const CAM_CARD_CONTROLS = [
  { key: "camSrc", label: "口播视频(烤进导出,空 = 用全局口播)", type: "text" as const, accept: "video/mp4,video/quicktime,video/webm" },
  { key: "side", label: "人在哪边(竖版:左 = 上,右 = 下)", type: "select" as const, options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
  { key: "size", label: "窗大小", type: "range" as const, min: 60, max: 130, step: 1, unit: "%" },
  { key: "note", label: "手写一句(可空)", type: "text" as const },
  { key: "focusX", label: "人物水平取景", type: "range" as const, min: 0, max: 100, step: 1, unit: "%" },
  { key: "focusY", label: "人物垂直取景(0 = 按素材形状自动摆脸)", type: "range" as const, min: 0, max: 100, step: 1, unit: "%" },
  { key: "camShape", label: "口播素材形状", type: "select" as const, options: [{ label: "跟画幅一样", value: "" }, { label: "横拍", value: "wide" }, { label: "竖拍", value: "tall" }] },
  { key: "camDX", label: "窗 · 横移(也可直接拖)", type: "range" as const, min: -1800, max: 1800, step: 1, unit: "px" },
  { key: "camDY", label: "窗 · 纵移", type: "range" as const, min: -1800, max: 1800, step: 1, unit: "px" },
  { key: "camDW", label: "窗 · 加宽(拖右下角也行)", type: "range" as const, min: -400, max: 500, step: 1, unit: "px" },
];

/** 给运镜卡的 def 用。boxAt 是停稳的框(版式会随时间变的卡才看 elapsed),clipAt 是窗的形状 */
export const camCardPip = (
  boxAt: (p: Record<string, unknown>, ratio: StageRatio, elapsed: number) => CamShape,
  clipAt?: (p: Record<string, unknown>, ratio: StageRatio, k: number, elapsed: number) => string | undefined,
) => ({
  camZoneAt: (p: Record<string, unknown>, ratio: StageRatio, elapsed: number) => boxAt(p, ratio, elapsed),
  pipAt: (p: Record<string, unknown>, ratio: StageRatio, elapsed: number, total: number, timed = true) => {
    if (!timed) { const B = boxAt(p, ratio, 0); return { ...B, clip: clipAt?.(p, ratio, 1, 0), pos: camPos(p, B, ratio) }; }
    const B = boxAt(p, ratio, elapsed);
    const g = camMove(B, ratio, elapsed, total);
    return { x: g.x, y: g.y, w: g.w, h: g.h, r: g.r, rot: g.rot, clip: clipAt?.(p, ratio, g.k, elapsed), pos: camPos(p, B, ratio) };
  },
});

/** 窗里的人:示意(没口播时不是空框)+ 导出烤入的口播 + 画布上的拖动把手 */
export function CamLive({ p, g, clip, B, ratio }: { p: Record<string, unknown>; g: { x: number; y: number; w: number; h: number; r: number; rot: number; k: number }; clip?: string; B: CamShape; ratio: StageRatio }) {
  const box: CSSProperties = { position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, transform: `rotate(${f2(g.rot)}deg)`, pointerEvents: "none", borderRadius: g.r, clipPath: clip };
  return (
    <>
      {g.k > 0.01 && (
        <div className="skb-cam-mock" style={{ ...box, zIndex: 4, overflow: "hidden" }}>
          <svg viewBox="0 0 100 120" preserveAspectRatio="xMidYMid slice" aria-hidden><circle cx="50" cy="46" r="21" /><path d="M10 124c2-34 20-48 40-48s38 14 40 48z" /></svg>
        </div>
      )}
      {IS_EXPORT && typeof p.camSrc === "string" && p.camSrc && (
        <FxVideo src={p.camSrc} tStart={0} style={{ ...box, zIndex: 5, objectFit: "cover", objectPosition: camPos(p, B, ratio) }} />
      )}
      {!IS_EXPORT && g.k > 0.5 && (
        <div className="skb-drag" data-drag-x="camDX" data-drag-y="camDY" title="拖动窗口" style={{ ...box, clipPath: undefined, zIndex: 7, pointerEvents: "auto" }}>
          <Grip p="cam" />
        </div>
      )}
    </>
  );
}
/** 铺在窗后面的纸:导出烤了口播时一直是满的(人收回满屏时盖住它);没口播时跟着收放淡入,不会突然一屏纸 */
export const camPaperOpacity = (p: Record<string, unknown>, k: number) => (IS_EXPORT && p.camSrc ? 1 : Math.min(1, k * 6));

/** 小头像的相框、胶带和拖动把手。口播本身:预览是舞台上那条视频,导出是这里烤入的那条 */
export function ScrapCam({ params, t, D, T, safe }: { params: object; t: number; D: number; T?: CamTiming; safe: CamSafe }) {
  const ratio = useStageRatio();
  const p = params as Record<string, unknown>;
  if (p.camOn !== true) return null;
  const g = scrapCamAt(p, ratio, t, D, T, safe);
  const { style } = g.box;
  // 相框等人快收进去才贴上来,退场先揭掉
  const pop = eBack(prog(g.k, 0.72, 1));
  const frame = cl((g.k - 0.72) * 6);
  const box: CSSProperties = { position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, transform: `rotate(${f2(g.rot)}deg)`, pointerEvents: "none" };
  const pad = style === "tape" ? 16 : style === "sticker" ? 16 : style === "torn" ? 20 : style === "stamp" ? 18 : 14;
  const padB = style === "tape" ? 52 : style === "tag" ? 14 : pad;
  const padT = style === "tag" ? 58 : pad;
  const backClip = style === "torn" ? polyCss(g.box.kit.tornRect(g.w + pad * 2, g.h + pad * 2, 53, 7, 15)) : style === "stamp" ? camClip("stamp", 0, 1, 1) : undefined;
  return (
    <>
      {frame > 0 && (
        <div className="skb-cam-back" data-style={style} style={{ ...box, zIndex: 4, opacity: f2(frame), transform: `rotate(${f2(g.rot)}deg) scale(${f2(0.86 + 0.14 * pop)})` }}>
          <div className="skb-cam-paper" style={{ position: "absolute", left: -pad, top: -padT, right: -pad, bottom: -padB, borderRadius: style === "sticker" ? "50%" : style === "tag" ? 10 : 2, clipPath: backClip }} />
          {style === "tag" && <i className="skb-cam-hole" style={{ left: g.w / 2 - 14, top: -42 }} />}
          {style === "sticker" && <i className="skb-cam-dash" />}
        </div>
      )}
      {/* 没传口播时的示意:预览里真口播压在它上面,导出没填 camSrc 也不会是个空框 */}
      {g.k > 0.9 && (
        <div className="skb-cam-mock" style={{ ...box, zIndex: 4, borderRadius: g.r, clipPath: g.clip, overflow: "hidden" }}>
          <svg viewBox="0 0 100 120" preserveAspectRatio="xMidYMid slice" aria-hidden><circle cx="50" cy="46" r="21" /><path d="M10 124c2-34 20-48 40-48s38 14 40 48z" /></svg>
        </div>
      )}
      {IS_EXPORT && typeof p.camSrc === "string" && p.camSrc && (
        <FxVideo src={p.camSrc} tStart={0} style={{ ...box, zIndex: 5, borderRadius: g.r, clipPath: g.clip, objectFit: "cover" }} />
      )}
      {frame > 0 && (style === "tape" || style === "tag") && (
        <div style={{ ...box, zIndex: 6, opacity: f2(frame) }}>
          {style === "tape" ? <i className="skb-tape" style={{ top: -34, transform: `rotate(${f2(-g.rot - 4)}deg) scaleX(${f2(0.5 + 0.5 * pop)})` }} /> : <i className="skb-cam-string" style={{ left: g.w / 2 - 2 }} />}
        </div>
      )}
      {!IS_EXPORT && (
        <div className="skb-drag" data-drag-x="camDX" data-drag-y="camDY" title="拖动小头像" style={{ ...box, zIndex: 6, pointerEvents: "auto" }}>
          <Grip p="cam" />
        </div>
      )}
    </>
  );
}

/** 内容排满腾不出空地的版式:开着小头像时把内容整块挪开缩小。没声明 room 或没开小头像就不动 */
export function CamRoom({ params, safe, children }: { params: object; safe: CamSafe; children: ReactNode }) {
  const ratio = useStageRatio();
  const p = params as Record<string, unknown>;
  const room = p.camOn === true && !p.camCorner ? safe(p, ratio).room : undefined;
  if (!room) return <>{children}</>;
  return <div style={{ position: "absolute", inset: 0, pointerEvents: "none", transformOrigin: "0 0", transform: `translate(${f2(room.dx)}px,${f2(room.dy)}px) scale(${f2(room.k)})` }}>{children}</div>;
}

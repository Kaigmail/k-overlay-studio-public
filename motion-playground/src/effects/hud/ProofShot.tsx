import type { EffectDef, EffectProps } from "../types";
import { easeOutExpo, useEnter } from "../useAnimation";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo, isVideoSrc, MediaImg } from "./MediaImg";
import { imgRetry } from "./imgRetry";
import { proofCuts, proofSequence } from "./proofSequence";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import {
  ACCENT_OPTIONS,
  ACCENT_SWATCH,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface ProofShotParams {
  theme: "dark" | "light";
  position: "left" | "right" | "top-left" | "top-right";
  /** 证据图或视频片段(后台数据/评论/新闻画面);img2/img3 填了就按 stepMs 依次翻页 */
  img1: string;
  img2: string;
  img3: string;
  /** 多图翻页间隔(翻到最后一张停住) */
  stepMs: number;
  /** 认证章文字,默认 "REAL · 数据自查" */
  tag: string;
  /** 截图下方中文说明 */
  caption: string;
  /** 说明的英文小字(可空) */
  captionEn: string;
  /** 红笔标注,一行一条:「图序|line|左%|上%|宽%」或「图序|box|左%|上%|宽%|高%」 */
  marks: string;
  /** 窗口宽度(px,1920 画布):600 = 标准小窗,1400 ≈ 占满七成屏(演示录屏用) */
  w?: number;
  nativeAspect?: boolean;
  maxH?: number;
  clipTimes?: string;
  /** 进场方式:slide 滑入(默认)/ grow 由小放大 */
  enter?: "slide" | "grow";
  /** grow 放大时长(ms) */
  growMs?: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
}

/**
 * 截图实证卡:真实截图滑入 + 绿色认证章 + 双语说明。
 * "语义可视化"的核心武器——观点用真素材背书,而不是文字复述。
 * 用途:后台数据截图、评论区截图、引用他人视频画面(caption 写来源归因)。
 */
interface Mark {
  img: number;
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

function parseMarks(raw: string): Mark[] {
  return (raw ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [img = "1", kind = "line", x = "0", y = "0", w = "30", h = "10"] = l
        .split("|")
        .map((s) => s.trim());
      return {
        img: parseInt(img) || 1,
        kind,
        x: parseFloat(x) || 0,
        y: parseFloat(y) || 0,
        w: parseFloat(w) || 0,
        h: parseFloat(h) || 0,
      };
    });
}

/** 红笔标注在编辑台里拖动 / 拉大小(原版和精修版共用;导出时没有 onParamChange,不挂手柄) */
function useMarkEditor(marks: string, onParamChange: EffectProps<ProofShotParams>["onParamChange"]) {
  const [liveMarks, setLiveMarks] = useState(() => parseMarks(marks));
  const dragMark = useRef<{ index:number; mode:"move"|"resize"; x:number; y:number; mark:Mark; rect:DOMRect } | null>(null);
  useEffect(() => { if (!dragMark.current) setLiveMarks(parseMarks(marks)); }, [marks]);
  const markAtPointer = (event: ReactPointerEvent, drag: NonNullable<typeof dragMark.current>): Mark => {
    const dx=(event.clientX-drag.x)/drag.rect.width*100, dy=(event.clientY-drag.y)/drag.rect.height*100;
    return drag.mode==="move" ? { ...drag.mark, x:Math.max(0,Math.min(100-drag.mark.w,drag.mark.x+dx)),
      y:Math.max(0,Math.min(100-drag.mark.h,drag.mark.y+dy)) }
      : { ...drag.mark, w:Math.max(2,Math.min(100-drag.mark.x,drag.mark.w+dx)),
        h:Math.max(2,Math.min(100-drag.mark.y,drag.mark.h+dy)) };
  };
  const startMark = (event: ReactPointerEvent<HTMLElement>, index: number, mode: "move"|"resize") => {
    event.stopPropagation(); event.preventDefault();
    const rect=event.currentTarget.closest(".psh-frame, [data-psx-frame]")?.getBoundingClientRect(); if (!rect) return;
    dragMark.current={ index, mode, x:event.clientX, y:event.clientY, mark:liveMarks[index], rect };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveMark = (event: ReactPointerEvent<HTMLElement>) => {
    if (!dragMark.current) return; event.stopPropagation();
    const drag=dragMark.current;
    setLiveMarks(previous=>previous.map((mark,i)=>i===drag.index?markAtPointer(event,drag):mark));
  };
  const finishMark = (event: ReactPointerEvent<HTMLElement>) => {
    const drag=dragMark.current; if (!drag) return; event.stopPropagation();
    const next=liveMarks.map((mark,i)=>i===drag.index?markAtPointer(event,drag):mark);
    dragMark.current=null; setLiveMarks(next);
    onParamChange?.("marks",next.map(mark=>[mark.img,mark.kind,...[mark.x,mark.y,mark.w,...(mark.kind==="box"?[mark.h]:[])].map(n=>Math.round(n*10)/10)].join("|")).join("\n"));
  };
  return { liveMarks, startMark, moveMark, finishMark };
}

function ProofShotClassic({ params, playToken, onParamChange }: EffectProps<ProofShotParams>) {
  const { position, img1, img2, img3, stepMs, tag, caption, captionEn, marks, accent, w } = params;
  const { liveMarks, startMark, moveMark, finishMark } = useMarkEditor(marks, onParamChange);
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as any, playToken);
  const imgs = [img1, img2, img3].filter(Boolean);
  // 多图依次翻页,翻到最后一张停住(证据序列讲完就定格)
  const {idx,offset} = proofSequence(params.clipTimes, imgs.length, elapsed, stepMs);
  const shown = imgs[idx] ?? "";
  // 红笔标注:翻到该页后类名翻转画出(导出虚拟时间安全)
  const markIn = useEnter(idx);
  const pageMarks = liveMarks.map((mark,index)=>({ ...mark,index })).filter((m) => m.img === idx + 1);
  // grow 进出场:进场从小放大,临近 end 再从大缩小(elapsed 驱动,导出确定性)
  const grow = params.enter === "grow";
  const inSec = (params.growMs ?? 700) / 1000;
  const pAny = params as unknown as { __start?: number; __end?: number };
  const dur = typeof pAny.__end === "number" ? pAny.__end - (pAny.__start ?? 0) : null;
  const outSec = Math.min(0.6, inSec);
  const kIn = easeOutExpo(Math.min(1, elapsed / inSec));
  const kOut = dur != null ? easeOutExpo(Math.max(0, Math.min(1, (dur - elapsed) / outSec))) : 1;
  const gk = Math.min(kIn, kOut);
  const growScale = grow ? 0.25 + 0.75 * gk : 1;

  return (
    <div
      className={`hud psh ${params.nativeAspect ? 'psh--native' : ''} hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ["--psh-w" as string]: `${w ?? 600}px`,
        ["--psh-max-h" as string]: `${params.maxH ?? 560}px`,
        ...offsetVars(params),
      }}
    >
      <div
        className="psh-box"
        style={grow ? { transform: `scale(${growScale.toFixed(3)})`, opacity: Math.min(1, gk * 2).toFixed(2), transformOrigin: "50% 100%" } : undefined}
      >
        <div data-fx-role="frame" className="psh-frame">
          {shown ? (
            <MediaImg key={idx} src={shown} className="psh-img" tStart={((params as any).__start ?? 0)+offset} />
          ) : (
            <div className="psh-empty">证据图/视频(右栏上传)</div>
          )}
          {pageMarks.map((m, i) => (
            <i
              key={`${idx}-${i}`}
              data-fx-role="decoration" className={`psh-mark psh-mark--${m.kind === "box" ? "box" : "line"} ${markIn ? "is-on" : ""}`}
              style={{
                left: `${m.x}%`,
                top: `${m.y}%`,
                width: `${m.w}%`,
                ...(m.kind === "box" ? { height: `${m.h}%` } : {}),
                transitionDelay: `${550 + i * 350}ms`,
                pointerEvents: onParamChange ? "auto" : "none",
                cursor: onParamChange ? "move" : undefined,
              }}
              onPointerDown={onParamChange ? event=>startMark(event,m.index,"move") : undefined}
              onPointerMove={onParamChange ? moveMark : undefined}
              onPointerUp={onParamChange ? finishMark : undefined}
              onPointerCancel={onParamChange ? finishMark : undefined}
            >{onParamChange && <button type="button" className="psh-resize-handle" title="拖动调整标注大小"
              onPointerDown={event=>startMark(event,m.index,"resize")} />}</i>
          ))}
          {tag && (
            <span data-fx-role="label" className="psh-tag" data-small-text="tag">
              <i>✓</i>
              {tag}
            </span>
          )}
        </div>
        {caption && <div data-fx-role="label" className="psh-cap" data-small-text="caption">{caption}</div>}
        {captionEn && <div className="psh-cap-en" data-small-text="captionEn">{captionEn}</div>}
      </div>
    </div>
  );
}

// ── 精修版(醒目·垫底板 / 新动效·无底板):照参考作品「截图实证」逐拍移植 ──
// 素材本身不改(原比例完整显示、不裁不调色);精修的是相框、进场翻页、手绘红圈、停留小动作
type PxRGB = [number, number, number];
// 进度函数先比端点:没有 __end 时退场时刻是 Infinity,直接相除会得 NaN
const pxProg = (t: number, a: number, d: number) => (t <= a ? 0 : t >= a + d ? 1 : (t - a) / d);
const pxClamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const pxLerp = (a: number, b: number, p: number) => a + (b - a) * p;
const pxOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const pxInCubic = (p: number) => p * p * p;
const pxInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const pxOutQuint = (p: number) => 1 - Math.pow(1 - p, 5);
// 阻尼弹簧(0→1),参考作品原式
const pxSpring = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-6.5 * p) * Math.cos(7.5 * p));
const px3 = (x: number) => x.toFixed(3);
const PX_RED = "#FF3B4E"; // 红笔 = 讲解笔迹,固定红,不跟强调色
const PX_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const PX_MONO = '"SF Mono", Menlo, "PingFang SC", monospace';
const PX_PAD = 22;
const PX_GAP = 16;

/** 强调色 → rgb;引用紫照参考作品用 #8B5CF6 */
function pxAcc(accent: string): PxRGB {
  const hex = accent === "violet" ? "#8B5CF6" : /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#8B5CF6";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const pxMix = (c: PxRGB, to: PxRGB, k: number): PxRGB => c.map((v, i) => Math.round(v + (to[i] - v) * k)) as PxRGB;
const pxRgba = (c: PxRGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** 粗量字宽(排版用,不求精确) */
function pxTextW(s: string, fs: number, ls = 0) {
  let w = 0;
  for (const c of Array.from(s)) {
    const code = c.codePointAt(0) ?? 0;
    const em = code > 0x2e80 ? 1 : /[A-Z]/.test(c) ? 0.68 : /[a-z0-9]/.test(c) ? 0.57 : c === " " ? 0.3 : 0.45;
    w += em * fs + ls;
  }
  return w;
}

/** 素材原尺寸(定相框比例用);读不到时按 16:9 */
function usePxMediaSize(src: string) {
  const [size, setSize] = useState<{ src: string; w: number; h: number } | null>(null);
  useEffect(() => {
    if (!src) return;
    let alive = true;
    const done = (w: number, h: number) => {
      if (alive && w > 0 && h > 0) setSize({ src, w, h });
    };
    if (isVideoSrc(src)) {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.muted = true;
      v.onloadedmetadata = () => done(v.videoWidth, v.videoHeight);
      v.src = src;
    } else {
      const im = new Image();
      im.onload = () => done(im.naturalWidth, im.naturalHeight);
      im.src = src;
    }
    return () => {
      alive = false;
    };
  }, [src]);
  return size && size.src === src ? size : null;
}

/** 图注拆段:「标签:A → B → C」;段数和页数一样时,当前页那段高亮 */
function pxCapParts(s: string) {
  const arrow = /\s*(?:→|->|➜|⟶)\s*/;
  const m = s.match(/^([^:：→]{1,10}[:：])\s*(.*)$/);
  let lab = m ? m[1] : "";
  let rest = m ? m[2] : s;
  if (!lab) {
    // 英文小字:「SOURCE · A → B」,第一段里最后一个 · 之前算标签
    const first = rest.split(arrow)[0];
    const at = first.lastIndexOf("·");
    if (at > 0 && rest.split(arrow).length > 1) {
      lab = rest.slice(0, at + 1) + " ";
      rest = rest.slice(at + 1).trim();
    }
  }
  return { lab, segs: rest.split(arrow).filter(Boolean) };
}

/** 手绘圈:略带螺旋、起笔收笔交叠,固定参数 → 完全可复现(参考作品原式) */
function pxLoopPts(b: { x: number; y: number; w: number; h: number }, seed: number, padX: number, padY: number) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, rx = b.w / 2 + padX, ry = b.h / 2 + padY;
  const a0 = -2.5 + seed * 0.4, turns = 1.14, n = 90, tilt = -0.06;
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = a0 + u * turns * Math.PI * 2;
    const wob = 1 + 0.035 * Math.sin(3 * a + seed) + 0.02 * Math.sin(5 * a + seed * 2.3) + (u - 0.5) * 0.09;
    const x = Math.cos(a) * rx * wob, y = Math.sin(a) * ry * wob;
    pts.push([cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]);
  }
  return pts;
}
/** 手绘下划线(line 标注):同一支笔,微微起伏、略上扬,收笔带个小钩 */
function pxLinePts(x: number, y: number, w: number, seed: number) {
  const pts: [number, number][] = [];
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    pts.push([x - 4 + u * (w + 8), y + 1.6 * Math.sin(u * Math.PI * 2.2 + seed) - (u - 0.5) * 4]);
  }
  pts.push([x + w + 1, y - 6]);
  return pts;
}
function pxPath(pts: [number, number][]) {
  let d = "", len = 0;
  const cum = [0];
  pts.forEach(([x, y], i) => {
    d += `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)} `;
    if (i) {
      len += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]);
      cum.push(len);
    }
  });
  return { d, len, cum, pts };
}
function pxPointAt(p: ReturnType<typeof pxPath>, at: number): [number, number] {
  let i = 1;
  while (i < p.cum.length - 1 && p.cum[i] < at) i++;
  const seg = p.cum[i] - p.cum[i - 1] || 1;
  const k = pxClamp((at - p.cum[i - 1]) / seg);
  return [pxLerp(p.pts[i - 1][0], p.pts[i][0], k), pxLerp(p.pts[i - 1][1], p.pts[i][1], k)];
}

function ProofShotPlate({ params, playToken, onParamChange }: EffectProps<ProofShotParams>) {
  // 新动效·无底板:去掉深紫玻璃卡身(底色、投影、描边)和顶边流光;截图本身、角标药丸、页码条、红圈保留,字加投影
  const bare = usePlateBare();
  const { position, img1, img2, img3, stepMs, tag, caption, captionEn, marks, accent } = params;
  const { liveMarks, startMark, moveMark, finishMark } = useMarkEditor(marks, onParamChange);
  const tp = params as ProofShotParams & { __start?: number; __end?: number; scale?: number; __scale?: number; vTier?: string };
  const tRaw = useCardElapsed(params as any, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点(翻页时刻)不动,每个动作本身加快
  const ratio: string = useStageRatio();
  const vertical = ratio === "v";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(tRaw, D));
  // 以卡点 a 为起点:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度);DD 是卡点后的流逝秒数(按 1 倍速计)
  const Pr = (a: number, o: number, d: number) => pxProg(t, a + o / spd, d / spd);
  const DD = (a: number, o = 0) => (t - a) * spd - o;
  const sizes = [usePxMediaSize(img1), usePxMediaSize(img2), usePxMediaSize(img3)];
  const pages = [img1, img2, img3].map((src, i) => ({ src, size: sizes[i] })).filter((p) => p.src);
  const n = Math.max(1, pages.length);
  const cuts = proofCuts(params.clipTimes, n, stepMs);
  let idx = 0;
  for (let k = 1; k < n; k++) if (t >= cuts[k]) idx = k;

  const acc = pxAcc(accent);
  const accL = pxMix(acc, [255, 255, 255], 0.3); // 流光 / 箭头 / 页码条
  const accD = pxMix(acc, [0, 0, 0], 0.3);

  // ── 宽:横版不越过人脸线(默认大小、默认位置算),拖开/拉大只防出画 ──
  const isRight = position === "right" || position === "top-right";
  const isTop = position === "top-left" || position === "top-right";
  const s = Math.max(0.2, (Number(tp.scale) || 1) * (Number(tp.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const within = (sc: number, o: number, limit: number) => (isRight ? SW - 120 + o - limit : SW - limit - 120 - o) / sc;
  const faceW = within(vertical ? s : 1, 0, vertical ? 48 : SW - 700);
  const CW = Math.max(360, Math.min(params.w ?? 600, faceW, within(s, ox, 48)));
  const IW = CW - PX_PAD * 2;

  // ── 顶行:角标 + 页码;角标太长先换两行 ──
  const tm = (tag ?? "").match(/^(.+?)\s*[·•|｜]\s*(.+)$/);
  const tagA = tm ? tm[1] : "";
  const tagB = tm ? tm[2] : tag ?? "";
  const BFS = 18;
  const pagerW = n > 1 ? n * 23 + 64 : 0;
  const badgeTextW = (tagA ? pxTextW(tagA, BFS, BFS * 0.14) + 22 : 0) + pxTextW(tagB, BFS, BFS * 0.06);
  const badgeRoom = IW - pagerW - 12 - 52;
  const badge2 = !!tag && badgeTextW > badgeRoom;
  const badgeH = badge2 ? Math.ceil(BFS * 1.3 * 2 + 10) : 36;
  const RH = Math.max(36, badgeH);
  const TOP = tag || n > 1 ? 20 + RH + 14 : PX_PAD;

  // ── 图注:先换行(最多两行)再缩字号(不小于 18) ──
  const cap = pxCapParts(caption ?? "");
  const capEn = pxCapParts(captionEn ?? "");
  const capFull = cap.lab + cap.segs.join(" → ");
  const enFull = capEn.lab + capEn.segs.join(" → ");
  let cfs = 24;
  const cw0 = pxTextW(capFull, cfs, cfs * 0.02);
  if (cw0 > IW * 1.9) cfs = Math.max(18, (cfs * IW * 1.9) / cw0);
  const capLines = caption ? Math.max(1, Math.ceil(pxTextW(capFull, cfs, cfs * 0.02) / (IW * 0.98))) : 0;
  const efs = 16;
  const enLines = captionEn ? Math.max(1, Math.ceil(pxTextW(enFull, efs, efs * 0.2) / (IW * 0.98))) : 0;
  const CAPH = (capLines ? capLines * cfs * 1.35 : 0) + (enLines ? (capLines ? 6 : 0) + enLines * efs * 1.45 : 0);
  const chrome = TOP + (CAPH ? PX_GAP + CAPH : 0) + PX_PAD;

  // ── 高:相框跟着素材比例走,完整显示;太高按原画幅上限 / 画面高度收住 ──
  const vHalf = vertical && (tp.vTier ?? "still") === "half";
  let availH = (isTop ? SH - 96 - 48 : SH - 96) / s;
  if (vertical) availH = Math.min((SH - 96 - 48) / s, vHalf ? 900 - 96 : Infinity);
  const hCap = Math.max(120, Math.min(params.nativeAspect ? params.maxH ?? 560 : IW * 0.84, availH - chrome));
  const boxes = (pages.length ? pages : [{ src: "", size: null }]).map((p) => {
    const a = p.size ? p.size.w / p.size.h : 16 / 9;
    const h = Math.min(IW / a, hCap);
    return { w: Math.min(IW, h * a), h };
  });
  const H = idx === 0 ? boxes[0].h : pxLerp(boxes[idx - 1].h, boxes[idx].h, pxInOut(Pr(cuts[idx], 0.08, 0.5)));
  const cardH = chrome + H;
  const CH = chrome + Math.max(...boxes.map((b) => b.h));
  // 横版左右居中锚点:以底边为锚(换到更扁的图整体往下收,不往上顶);顶部锚点 / 竖版:以上沿为锚
  const alignBottom = !vertical && !isTop;

  // ── 卡片进场 / 停留 / 退场(照搬 renderAt) ──
  const grow = params.enter === "grow";
  const pin = Pr(0, 0, grow ? Math.max(0.3, (params.growMs ?? 700) / 1000) : 0.7);
  const pout = pxProg(t, D - 0.5 / spd, 0.5 / spd);
  const eo = pxInCubic(pout);
  const hold = Pr(0, 0.7, 0.6) * (1 - pout);
  const floatY = Math.sin(DD(0, 0.7) * 1.7) * 2.6 * hold;
  const ty = (grow ? 0 : (1 - pxSpring(pin)) * 46) + floatY + eo * 28;
  const sc = (grow ? pxLerp(0.25, 1, pxSpring(pin)) : pxLerp(0.94, 1, pxOutCubic(pin))) * (1 - 0.04 * eo);
  const rot = (grow ? 0 : pxLerp(-1.6, 0, pxOutCubic(pin))) + Math.sin(DD(0, 0.7) * 1.1) * 0.18 * hold;
  const cardOp = pxClamp(pin * 2.4) * (1 - pxOutCubic(pout));
  const clipP = pxOutQuint(pin);
  // 顶边流光:进场扫一次,每次翻页再扫一次
  const g1 = Pr(0, 0.35, 0.9);
  const g2 = idx > 0 ? Pr(cuts[idx], 0, 0.9) : 0;
  const gp = g2 > 0 && g2 < 1 ? g2 : g1;

  // 角标:弹出 + 对勾一笔画出
  const pb = Pr(0, 0.28, 0.5);
  const chkOff = 1 - pxOutCubic(Pr(0, 0.5, 0.32));

  // 当前页位置(连续):页码条 / 图注高亮跟着它走
  const pos = idx === 0 ? 0 : idx - 1 + pxInOut(Pr(cuts[idx], 0, 0.55));
  const pc = Pr(0, 0.5, 0.45);

  const textLayer: CSSProperties = bare ? { filter: BARE_SHADOW } : {};
  const dimA = bare ? 0.85 : 0.48; // 非当前段:无底板时调亮,靠字重区分
  const segColor = (j: number, total: number) => {
    const wgt = total === n && n > 1 ? Math.max(0, 1 - Math.abs(pos - j)) : 1;
    return { color: `rgba(255,255,255,${pxLerp(dimA, 1, wgt).toFixed(3)})`, fontWeight: wgt > 0.5 ? 600 : 400 };
  };
  const arrowNudge = (j: number) => (n > 1 && Math.floor(pos) === j ? Math.sin((pos - j) * Math.PI) * 6 : 0);

  // ── 各页:第一张「咔嚓」拍下;之后上一张向上翻走、新一张从下面翻上来 ──
  const tStart = tp.__start ?? 0;
  const offs = cuts;
  const pageEls: ReactNode[] = [];
  const pageList = pages.length ? pages : [{ src: "", size: null }];
  pageList.forEach((pg, k) => {
    if (k > idx || (k < idx - 1) || (k === idx - 1 && t > cuts[idx] + 0.5 / spd)) return;
    const b = boxes[k];
    let op: number, tf: string, origin: string, flash: number;
    const out = k < n - 1 ? pxInOut(Pr(cuts[k + 1], 0, 0.44)) : 0;
    if (k === 0) {
      const ps1 = Pr(0, 0.42, 0.5);
      const e1 = pxOutCubic(ps1);
      op = pxClamp(ps1 * 3) * (1 - out);
      tf = `translateY(${((1 - e1) * 14 - out * 26).toFixed(2)}px) rotateX(${(out * 72).toFixed(2)}deg) scale(${pxLerp(0.965, 1, e1).toFixed(4)})`;
      origin = "50% 0%";
      flash = ps1 > 0 ? 0.85 * Math.exp(-ps1 * 7) : 0;
    } else {
      const in2 = Pr(cuts[k], 0.55 * 0.32, 0.55 * 0.68 + 0.12);
      const e2 = pxOutCubic(in2);
      op = pxClamp(in2 * 2.2) * (1 - out);
      tf = `translateY(${((1 - e2) * 30 - out * 26).toFixed(2)}px) rotateX(${(-(1 - e2) * 68 + out * 72).toFixed(2)}deg)`;
      origin = out > 0 ? "50% 0%" : "50% 100%";
      flash = in2 > 0 ? 0.7 * Math.exp(-in2 * 5.5) : 0;
    }
    // 红圈:翻到该页后依次画出;翻走前先收笔
    const readyA = k === 0 ? 0 : cuts[k];
    const readyO = k === 0 ? 1.05 : 0.7;
    const inkOp = k < n - 1 ? 1 - Pr(cuts[k + 1], -0.12, 0.16) : 1;
    const pms = liveMarks.map((m, i) => ({ ...m, index: i })).filter((m) => m.img === k + 1);
    const inks = pms.map((m, i) => {
      const seed = 0.7 + i * 1.4;
      const path = pxPath(
        m.kind === "box"
          ? pxLoopPts({ x: (m.x / 100) * b.w, y: (m.y / 100) * b.h, w: (m.w / 100) * b.w, h: (m.h / 100) * b.h }, seed, 8, 6)
          : pxLinePts((m.x / 100) * b.w, (m.y / 100) * b.h + 2, (m.w / 100) * b.w, seed),
      );
      const st = readyA + (readyO + i * 0.75) / spd;
      const p = pxProg(t, st, 0.62 / spd);
      const e = pxInOut(p);
      const off = path.len * (1 - e);
      const tip = p > 0 && p < 1 ? pxPointAt(path, path.len * e) : null;
      const sw = 4.2 + (p >= 1 ? 0.5 * Math.sin(Math.max(0, (t - st) * spd - 0.62) * 4.2) : 0); // 笔迹呼吸
      const dash = `${path.len.toFixed(1)} ${(path.len + 10).toFixed(1)}`;
      return (
        <g key={i} opacity={p > 0 ? 1 : 0}>
          <path d={path.d} fill="none" stroke="rgba(255,59,78,0.28)" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} strokeDashoffset={off.toFixed(2)} />
          <path d={path.d} fill="none" stroke={PX_RED} strokeWidth={sw.toFixed(2)} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} strokeDashoffset={off.toFixed(2)} />
          {tip && <circle cx={tip[0].toFixed(2)} cy={tip[1].toFixed(2)} r={4.5} fill="#FF6B78" />}
        </g>
      );
    });
    const mStyle: CSSProperties = { position: "absolute", left: 0, top: 0, width: "100%", height: "100%", objectFit: "contain", display: "block" };
    pageEls.push(
      <div key={k} style={{ position: "absolute", left: (IW - b.w) / 2, top: 0, width: b.w, height: b.h, transformOrigin: origin, transform: tf, opacity: px3(op) }}>
        <div
          data-fx-role="frame"
          data-psx-frame=""
          style={{ position: "absolute", inset: 0, borderRadius: 10, overflow: "hidden", boxShadow: "0 0 0 1px rgba(255,255,255,0.14), 0 10px 26px rgba(0,0,0,0.45)", background: pg.src ? undefined : "rgba(255,255,255,0.04)" }}
        >
          {pg.src ? (
            isVideoSrc(pg.src) ? (
              <FxVideo src={pg.src} tStart={tStart + (params.clipTimes ? offs[k] : 0)} loop style={mStyle} />
            ) : (
              <img src={pg.src} alt="" onError={imgRetry(pg.src)} style={mStyle} />
            )
          ) : (
            <div style={{ position: "absolute", inset: 0, borderRadius: 10, border: `2px dashed ${pxRgba(accL, 0.35)}`, display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,255,255,0.55)", fontSize: 22 }}>
              证据图/视频(右栏上传)
            </div>
          )}
          <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: px3(flash), pointerEvents: "none" }} />
          {onParamChange &&
            pms.map((m) => (
              <i
                key={`h${m.index}`}
                style={{ position: "absolute", left: `${m.x}%`, top: m.kind === "box" ? `${m.y}%` : `calc(${m.y}% - 8px)`, width: `${m.w}%`, height: m.kind === "box" ? `${m.h}%` : 18, cursor: "move", zIndex: 3 }}
                onPointerDown={(event) => startMark(event, m.index, "move")}
                onPointerMove={moveMark}
                onPointerUp={finishMark}
                onPointerCancel={finishMark}
              >
                <button type="button" className="psh-resize-handle" title="拖动调整标注大小" onPointerDown={(event) => startMark(event, m.index, "resize")} />
              </i>
            ))}
        </div>
        <svg width={b.w} height={b.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none", opacity: px3(inkOp) }}>
          {inks}
        </svg>
      </div>,
    );
  });

  const capSegs = (parts: { lab: string; segs: string[] }, labColor: string, en: boolean) => (
    <>
      {parts.lab && <span style={{ color: labColor }}>{parts.lab}</span>}
      {parts.segs.map((sg, j) => (
        <span key={j}>
          {j > 0 && (
            <span style={{ color: pxRgba(accL), margin: en ? "0 0.4em" : "0 6px", display: "inline-block", transform: `translateX(${arrowNudge(j - 1).toFixed(2)}px)` }}>→</span>
          )}
          <span style={en ? { color: (() => { const c = segColor(j, parts.segs.length); return parts.segs.length === n && n > 1 ? (c.fontWeight === 600 ? pxRgba(pxMix(acc, [255, 255, 255], 0.75)) : pxRgba(pxMix(acc, [150, 145, 170], 0.55), bare ? 1 : 0.9)) : pxRgba(pxMix(acc, [255, 255, 255], 0.7)); })() } : segColor(j, parts.segs.length)}>{sg}</span>
        </span>
      ))}
    </>
  );

  const bg0 = pxMix(acc, [8, 6, 14], 0.82);
  const bg1 = pxMix(acc, [8, 6, 14], 0.93);
  const bg2 = pxMix(acc, [8, 6, 14], 0.96);
  return (
    <div
      className={`hud psx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出,退场由照搬的收走动作负责;右侧锚点从右边缘缩放,拉大往左长
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
        opacity: 1,
        transformOrigin: isRight ? (isTop ? "right top" : "right center") : undefined,
      }}
    >
      <div style={{ position: "relative", width: CW, height: CH, fontFamily: PX_FONT }}>
        <div
          data-fx-role="group"
          style={{
            position: "absolute", left: 0, top: alignBottom ? CH - cardH : 0, width: CW, height: cardH, borderRadius: 18,
            ...(bare
              ? {}
              : {
                  background: `linear-gradient(162deg, ${pxRgba(bg0, 0.95)} 0%, ${pxRgba(bg1, 0.95)} 62%, ${pxRgba(bg2, 0.95)} 100%)`,
                  border: `1px solid ${pxRgba(pxMix(acc, [255, 255, 255], 0.35), 0.3)}`,
                  boxShadow: "0 28px 70px rgba(4,2,12,0.55), 0 0 0 1px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.07)",
                }),
            boxSizing: "border-box",
            transformOrigin: "30% 100%",
            transform: `translateY(${ty.toFixed(2)}px) scale(${sc.toFixed(4)}) rotate(${rot.toFixed(3)}deg)`,
            opacity: px3(cardOp),
            clipPath: pin < 1 && !grow ? `inset(${((1 - clipP) * 100).toFixed(2)}% 0 0 0 round 18px)` : undefined,
            filter: pout > 0 ? `blur(${(eo * 6).toFixed(2)}px)` : undefined,
          }}
        >
          {!bare && (
            <div
              style={{
                position: "absolute", left: 18, right: 18, top: -1, height: 2, borderRadius: 2,
                background: `linear-gradient(90deg, ${pxRgba(accL, 0)} 0%, ${pxRgba(accL)} 50%, ${pxRgba(accL, 0)} 100%)`,
                backgroundSize: "300% 100%", backgroundPosition: `${(100 - pxInOut(gp) * 100).toFixed(1)}% 0`,
                opacity: gp > 0 && gp < 1 ? px3(Math.sin(gp * Math.PI)) : 0,
              }}
            />
          )}
          {(tag || n > 1) && (
            <div style={{ position: "absolute", left: PX_PAD, right: PX_PAD, top: 20, height: RH, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              {tag ? (
                <div
                  data-fx-role="label"
                  data-small-text="tag"
                  style={{
                    display: "flex", alignItems: "center", gap: 8, minHeight: 36, padding: badge2 ? "5px 16px 5px 7px" : "0 16px 0 7px", borderRadius: badge2 ? 14 : 18, boxSizing: "border-box",
                    background: `linear-gradient(135deg, ${pxRgba(acc)}, ${pxRgba(accD)})`,
                    boxShadow: `0 6px 18px ${pxRgba(acc, 0.45)}, inset 0 1px 0 rgba(255,255,255,0.25)`,
                    transformOrigin: "0 50%",
                    transform: `translateX(${((1 - pxOutCubic(pb)) * -14).toFixed(2)}px) scale(${(0.6 + 0.4 * pxSpring(pb)).toFixed(4)})`,
                    opacity: px3(pxClamp(pb * 3)), maxWidth: IW - pagerW - 12, flex: "none",
                  }}
                >
                  <div style={{ width: 24, height: 24, borderRadius: "50%", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
                    <svg width={24} height={24} viewBox="0 0 22 22">
                      <path d="M6.2 11.4 L9.6 14.6 L15.9 7.8" fill="none" stroke={pxRgba(accD)} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={chkOff.toFixed(4)} />
                    </svg>
                  </div>
                  <div style={{ color: "#fff", fontSize: BFS, fontWeight: 700, letterSpacing: "0.06em", lineHeight: 1.3, whiteSpace: badge2 ? "normal" : "nowrap", lineBreak: "strict" }}>
                    {tagA && (
                      <>
                        <b style={{ fontWeight: 800, letterSpacing: "0.14em" }}>{tagA}</b>
                        <i style={{ fontStyle: "normal", opacity: 0.6, margin: "0 5px" }}>·</i>
                      </>
                    )}
                    {tagB}
                  </div>
                </div>
              ) : (
                <span />
              )}
              {n > 1 && (
                <div style={{ display: "flex", alignItems: "center", gap: 10, color: pxRgba(pxMix(acc, [190, 185, 210], 0.55)), fontSize: 14, fontWeight: 600, letterSpacing: "0.12em", fontFamily: PX_MONO, flex: "none", ...textLayer }}>
                  <div style={{ display: "flex", gap: 5 }}>
                    {Array.from({ length: n }, (_, j) => {
                      const fill = j === 0 ? pxClamp(pin * 1.4) : pxClamp(pos - (j - 1));
                      return (
                        <div key={j} style={{ position: "relative", width: 18, height: 4, borderRadius: 2, overflow: "hidden", background: pxRgba(accL, 0.28) }}>
                          <i style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: (18 * fill).toFixed(2) + "px", borderRadius: 2, background: pxRgba(accL), opacity: px3(pxLerp(1, 0.45, pxClamp(pos - j))) }} />
                        </div>
                      );
                    })}
                  </div>
                  <span style={{ color: "#EDE7FF" }}>{String(Math.round(pos) + 1).padStart(2, "0")}</span>
                  <span>/ {String(n).padStart(2, "0")}</span>
                </div>
              )}
            </div>
          )}
          <div style={{ position: "absolute", left: PX_PAD, top: TOP, width: IW, height: H, perspective: 1100 }}>{pageEls}</div>
          {CAPH > 0 && (
            <div
              style={{
                position: "absolute", left: PX_PAD, width: IW, top: TOP + H + PX_GAP,
                opacity: px3(pxOutCubic(pc)), transform: `translateY(${((1 - pxOutCubic(pc)) * 8).toFixed(2)}px)`, ...textLayer,
              }}
            >
              {caption && (
                <div data-fx-role="label" data-small-text="caption" style={{ fontSize: cfs, lineHeight: 1.35, letterSpacing: "0.02em", color: pxRgba(pxMix(acc, [240, 236, 250], 0.78)), lineBreak: "strict", overflowWrap: "normal" }}>
                  {capSegs(cap, pxRgba(pxMix(acc, [160, 155, 180], 0.6), bare ? 1 : 0.9), false)}
                </div>
              )}
              {captionEn && (
                <div data-small-text="captionEn" style={{ marginTop: caption ? 6 : 0, fontSize: efs, lineHeight: 1.45, letterSpacing: "0.2em", fontFamily: PX_MONO, color: pxRgba(pxMix(acc, [150, 145, 170], 0.55), bare ? 1 : 0.9) }}>
                  {capSegs(capEn, pxRgba(pxMix(acc, [150, 145, 170], 0.55), bare ? 1 : 0.9), true)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ProofShot(props: EffectProps<ProofShotParams>) {
  return useEmph() === "plate" ? <ProofShotPlate {...props} /> : <ProofShotClassic {...props} />;
}

export const proofShotDef: EffectDef<ProofShotParams> = {
  id: "proof-shot",
  vTier: "half",
  name: "ProofShot",
  description: "截图实证 · 真实截图 + 认证章,用素材背书",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "top-right",
    img1: "",
    img2: "",
    img3: "",
    stepMs: 3000,
    tag: "REAL · 角标写定性",
    caption: "图注写截图是什么、哪来的",
    captionEn: "SOURCE · EN NOTE",
    marks: "",
    enter: "slide",
    growMs: 700,
    w: 600,
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "nativeAspect", label: "保留素材原画幅(竖片不加黑边)", type: "toggle" },
    { key: "maxH", label: "原画幅最高高度", type: "range", min: 240, max: 1000, step: 10, unit: "px" },
    { key: "clipTimes", label: "切片时刻(相对起点,如 0|1.2|1.8;空=等间隔)", type: "text" },
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
        { label: "左上", value: "top-left" },
        { label: "右上", value: "top-right" },
      ],
    },
    { key: "img1", label: "证据图/视频 1", type: "text" },
    { key: "img2", label: "证据图/视频 2(可空,依次翻页)", type: "text" },
    { key: "img3", label: "证据图/视频 3(可空)", type: "text" },
    { key: "stepMs", label: "翻页间隔(卡点用)", type: "range", min: 1000, max: 8000, step: 100, unit: "ms" },
    { key: "tag", label: "认证章(空 = 不显示)", type: "text" },
    { key: "caption", label: "中文说明/来源归因", type: "text" },
    { key: "captionEn", label: "英文小字(可空)", type: "text" },
    {
      key: "marks",
      label: "红笔标注(一行一条:图序|line|左%|上%|宽% 或 图序|box|左%|上%|宽%|高%,翻到该页才画)",
      type: "textarea",
      rows: 2,
    },
    {
      key: "enter",
      label: "进场方式",
      type: "select",
      options: [
        { label: "滑入", value: "slide" },
        { label: "由小放大", value: "grow" },
      ],
    },
    { key: "growMs", label: "放大时长", type: "range", min: 300, max: 2000, step: 50, unit: "ms" },
    { key: "w", label: "窗口宽度(px)", type: "range", min: 480, max: 1560, step: 20, unit: "px" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: ProofShot,
};

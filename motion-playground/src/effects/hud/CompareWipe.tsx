import { useId } from "react";
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { easeOutExpo, useElapsed } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { MediaImg } from "./MediaImg";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface CompareWipeParams {
  theme: "dark" | "light";
  side: "center" | "left" | "right";
  /** 「之前」素材:图片或视频路径,留空显示占位色块 */
  beforeSrc: string;
  /** 「之后」素材:图片或视频路径,留空显示占位色块 */
  afterSrc: string;
  beforeLabel: string;
  afterLabel: string;
  showLabels: boolean;
  aspect: "16:9" | "4:3" | "1:1" | "3:4";
  /** 画框宽度(px),高度按比例算 */
  width: number;
  /** 扫完之后分割线停在哪(%,从左数) */
  holdAt: number;
  /** 进场后等多久开始扫 */
  delayMs: number;
  /** 扫过去再回到停留位的总时长 */
  sweepMs: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  __start?: number;
}

const AR: Record<CompareWipeParams["aspect"], string> = {
  "16:9": "16 / 9",
  "4:3": "4 / 3",
  "1:1": "1 / 1",
  "3:4": "3 / 4",
};

const ENTER_MS = 520;
const TAG_IN_MS = [120, 180]; // 两个标签错峰 60ms
const KNOB_IN_MS = 240;
const PRESS_MS = 90; // 预备:扫之前把手先往反方向顶一下
const START = 97; // 起始位:把手整颗留在画框里,右边缘露一条「之后」做暗示
const PEAK = 99.5; // 预备顶到的位置
const FAR = 6; // 扫到离左边缘还剩这么多就折返,不整张盖满
const REVEAL_RATIO = 0.62; // 扫描时长里前 62% 扫到底,剩下回到停留位

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

function Chevron({ dir }: { dir: -1 | 1 }) {
  return (
    <svg viewBox="0 0 10 16" aria-hidden="true">
      <polyline
        points={dir < 0 ? "8,2 2,8 8,14" : "2,2 8,8 2,14"}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * 前后对比滑块:「之前」铺底,「之后」从右边被分割线扫开,最后停在中间对照。
 * 全部由时间算出连续位置(不靠 CSS transition),导出逐帧可复现。
 */
function CompareWipeClassic({ params, playToken }: EffectProps<CompareWipeParams>) {
  const {
    side,
    beforeSrc,
    afterSrc,
    beforeLabel,
    afterLabel,
    showLabels,
    aspect,
    width,
    holdAt,
    delayMs,
    sweepMs,
    accent,
  } = params;

  const sweepAt = Math.max(ENTER_MS, delayMs) + PRESS_MS;
  const settleAt = sweepAt + sweepMs * REVEAL_RATIO;
  const ms = useElapsed(playToken, sweepAt + sweepMs + 50);
  const at = (from: number, dur: number) => clamp01((ms - from) / Math.max(1, dur));

  const tPress = at(sweepAt - PRESS_MS, PRESS_MS);
  const tSweep = at(sweepAt, sweepMs * REVEAL_RATIO);
  const tSettle = at(settleAt, sweepMs * (1 - REVEAL_RATIO));
  const pos =
    tSettle > 0
      ? FAR + (holdAt - FAR) * easeOutExpo(tSettle)
      : tSweep > 0
        ? PEAK - (PEAK - FAR) * easeInOutCubic(tSweep)
        : START + (PEAK - START) * easeOutExpo(tPress);

  const enter = easeOutExpo(at(0, ENTER_MS));
  const knobIn = easeOutExpo(at(KNOB_IN_MS, 420));
  const tagIn = TAG_IN_MS.map((d) => easeOutExpo(at(d, 420)));
  // 分割线盖到标签时让标签退掉,边缘连续渐变不闪
  const beforeVis = clamp01((pos - 14) / 8);
  const afterVis = clamp01((86 - pos) / 8);

  return (
    <div
      className={`hud cw hud-anchor hud-anchor--${side}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
      }}
    >
      <div
        data-fx-role="frame" className="cw-frame"
        style={
          {
            "--cw-w": `${width}px`,
            "--cw-ar": AR[aspect],
            opacity: enter,
            transform: `translateY(${(1 - enter) * 28}px)`,
          } as CSSProperties
        }
      >
        {/* 没填素材时是纯色块:文字交给底部标签,占位块里再写一遍会被分割线劈成两半 */}
        <div className="cw-layer">
          {beforeSrc ? (
            <MediaImg src={beforeSrc} className="cw-img" tStart={params.__start} />
          ) : (
            <div className="cw-ph cw-ph--before" />
          )}
        </div>
        <div className="cw-layer" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
          {afterSrc ? (
            <MediaImg src={afterSrc} className="cw-img" tStart={params.__start} />
          ) : (
            <div className="cw-ph cw-ph--after" />
          )}
        </div>

        {showLabels && (
          <>
            <div
              className="cw-tag cw-tag--before"
              style={{
                opacity: tagIn[0] * beforeVis,
                transform: `translateY(${(1 - tagIn[0]) * 14}px)`,
              }}
            >
              {beforeLabel}
            </div>
            <div
              className="cw-tag cw-tag--after"
              style={{
                opacity: tagIn[1] * afterVis,
                transform: `translateY(${(1 - tagIn[1]) * 14}px)`,
              }}
            >
              {afterLabel}
            </div>
          </>
        )}

        <div className="cw-line" style={{ left: `${pos}%`, opacity: knobIn }} />
        <div
          className="cw-knob"
          style={{ left: `${pos}%`, opacity: knobIn, transform: `scale(${0.6 + 0.4 * knobIn})` }}
        >
          <Chevron dir={-1} />
          <Chevron dir={1} />
        </div>
      </div>
    </div>
  );
}

/* ── 精修版「前后对比」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   画框从中间向两边展开并弹起、四角角标从内收位置弹到外侧;拖柄先从右缘探出、往回收一下蓄力,
   先慢后快再慢扫到最左,再弹簧回弹停在「最后停在」;分割线越快身后光带越宽、拖柄越被压扁,停下后轻轻呼吸;
   两层画面同步缓慢推近 3.5%;左上「之前」标签先弹入,右上「之后」标签在之后那层里、分割线扫过才弹出;
   最后 0.38s 下沉缩小淡出。
   素材是主角:两层显示卡的图片/视频参数;没填素材时才画通用占位(剪影 + 不带字的骨架小部件,扫过时依次弹出)。
   大小和位置照原卡(画框宽度参数、原落位),只在快出画时收住。全部画面是 t 的纯函数;只用行内样式 / SVG 属性。 */
const CW_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const CW_OUT = 0.38; // 最后 0.38s 收走(参考 3.62→4.0)
const CW_FAR = 0.035; // 扫到离左缘 3.5% 折返
const CW_W0 = 1060; // 参考画框宽
const CW_H0 = 596;
const CW_SAFE = 0.95; // 字宽是估算的,留一点余量
const CW_ARN: Record<CompareWipeParams["aspect"], number> = { "16:9": 16 / 9, "4:3": 4 / 3, "1:1": 1, "3:4": 3 / 4 };

const cwProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a)); // 先比端点:没有 __end 时退场时刻是 Infinity,不出 NaN
const cwClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const cwLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const eOutCubic = (k: number) => 1 - Math.pow(1 - k, 3);
const eInCubic = (k: number) => k * k * k;
const eInOutQuart = (k: number) => (k < 0.5 ? 8 * k * k * k * k : 1 - Math.pow(-2 * k + 2, 4) / 2);
const eInOutQuartInv = (y: number) => (y < 0.5 ? Math.pow(y / 8, 0.25) : 1 - Math.pow(2 * (1 - y), 0.25) / 2);
const eOutBack = (k: number, s = 1.7) => 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
/** 阻尼弹簧(0→1),参考原样 */
function cwSpring(k: number, zeta: number, freq: number) {
  if (k <= 0) return 0;
  const w = freq * 2 * Math.PI;
  const wd = w * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w * k) * (Math.cos(wd * k) + ((zeta * w) / wd) * Math.sin(wd * k));
}
const f3 = (n: number) => Math.round(n * 1000) / 1000;

/* ── 标签排版:单行放不下先换两行(自然断开)、再缩字号,不小于 18px ── */
const cwEm = (c: string) =>
  (c.codePointAt(0) ?? 0) >= 0x2e80 ? 1 : c === " " ? 0.3 : /[A-Z]/.test(c) ? 0.68 : /[0-9]/.test(c) ? 0.6 : /[a-z]/.test(c) ? 0.56 : 0.4;
const cwW = (cs: string[], fs: number, ls: number) => cs.reduce((w, c) => w + cwEm(c) * fs + ls, 0);
const cwIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const CW_NO_HEAD = /[，。、！？：；,.!?:;）)」』》”’·…]/;
function cwFit(s: string, maxW: number, base: number, oneMin: number, min: number, ls: number) {
  const cs = Array.from(s.trim());
  if (!cs.length) return { fs: base, lines: [] as string[] };
  maxW *= CW_SAFE;
  for (let fs = base; fs >= oneMin; fs--) if (cwW(cs, fs, ls) <= maxW) return { fs, lines: [cs.join("")] };
  // 两行:找左右最均衡、不拆英文单词、行首不放标点的断点
  let best = -1;
  let bestCost = Infinity;
  const total = cwW(cs, 1, 0);
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += cwEm(cs[i - 1]);
    if ((cwIsWord(cs[i - 1]) && cwIsWord(cs[i])) || CW_NO_HEAD.test(cs[i])) continue;
    const cost = Math.max(acc, total - acc) * (cs[i - 1] === " " || cs[i] === " " ? 0.97 : 1);
    if (cost < bestCost) {
      bestCost = cost;
      best = i;
    }
  }
  if (best > 0) {
    const two = [cs.slice(0, best).join("").trim(), cs.slice(best).join("").trim()];
    for (let fs = base; fs >= min; fs--)
      if (Math.max(cwW(Array.from(two[0]), fs, ls), cwW(Array.from(two[1]), fs, ls)) <= maxW) return { fs, lines: two };
    return { fs: min, lines: two };
  }
  return { fs: min, lines: [cs.join("")] };
}

type CwMode = "tag" | "pop" | "slide" | "prog";
/** 之后那层里的元素:分割线第一次扫过它时弹出(参考 fxList 的四种弹法) */
function cwFx(lt: number, mode: CwMode): { opacity: number; transform: string; fill: number } {
  if (!(lt > 0)) return { opacity: 0, transform: mode === "prog" ? "scaleX(0)" : "scale(0.6)", fill: 0 };
  if (mode === "tag") {
    const k = eOutBack(cwProg(lt, 0, 0.42), 2.0);
    return { opacity: cwProg(lt, 0, 0.15), transform: `translateX(${f3(cwLerp(26, 0, k))}px) scale(${f3(cwLerp(0.7, 1, k))})`, fill: 0 };
  }
  if (mode === "pop") {
    const s = cwSpring(lt, 0.48, 2.6);
    return { opacity: cwProg(lt, 0, 0.12), transform: `translateY(${f3(cwLerp(20, 0, s))}px) scale(${f3(cwLerp(0.55, 1, s))})`, fill: 0 };
  }
  if (mode === "slide") {
    const s = cwSpring(lt, 0.6, 2.2);
    return { opacity: cwProg(lt, 0, 0.15), transform: `translateX(${f3(cwLerp(-40, 0, s))}px)`, fill: 0 };
  }
  return { opacity: 1, transform: "scaleX(1)", fill: cwLerp(8, 62, eOutCubic(cwProg(lt, 0, 1.2))) };
}

/** 骨架条:占位小部件里代替文字的圆角条(不写任何话题字) */
const cwBar = (w: number, h: number, bg: string, extra: CSSProperties = {}): CSSProperties => ({
  width: w, height: h, borderRadius: h / 2, background: bg, ...extra,
});

function CompareWipePlate({ params, playToken }: EffectProps<CompareWipeParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉画框外投影、「之前」标签的深色胶囊底(字加投影);素材、分割线、拖柄、角标、白色「之后」胶囊保留
  const { side, beforeSrc, afterSrc, beforeLabel, afterLabel, showLabels, aspect, width, holdAt, delayMs, sweepMs, accent } = params;
  const tp = params as CompareWipeParams & { __end?: number; scale?: number; __scale?: number; vTier?: string; centerOnStage?: boolean };
  const tRaw = useCardElapsed(tp, playToken);
  const ratio: string = useStageRatio();
  const vertical = ratio === "v";
  const gid = useId().replace(/[^A-Za-z0-9_-]/g, "");
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.38s 收走;没有就一直停着
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(tRaw, D));
  const spd = usePlateSpeed(); // 动画速度:卡点(delayMs 开扫)秒数不动,动作本身按它加快
  // 以 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => cwProg(t, a + o / spd, a + (o + d) / spd);
  // 从 a 起算、动作内部流逝的秒数(按 1 倍速计),给弹簧/呼吸用
  const el = (a: number, o = 0) => (t - a) * spd - o;

  // ── 构图:大小、位置照原卡(画框宽度参数 + 原落位);只按真实大小和偏移防出画(离画面边 48) ──
  const s = Math.max(0.2, (Number(tp.scale) || 1) * (Number(tp.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const ar = CW_ARN[aspect] ?? 16 / 9;
  const want = Math.max(240, Number(width) || 1120);
  let W: number;
  // 锁住版式(默认):画框宽按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const outAt = (x: number) => (side === "right" ? (1920 - 120 + x - 48) / s : side === "left" ? (1920 - 48 - 120 - x) / s : (1920 - 96) / s);
  if (vertical) {
    // 竖版:原卡收到 960;半让档画框底边不过人像上沿 y700(按默认大小算),出画按真实大小
    const faceH = tp.vTier === "full" ? 1204 : 604;
    W = Math.min(want, 960, faceH * ar, 984 / s, ((1920 - 192) * ar) / s);
  } else {
    W = Math.min(want, params.reflowOnDrag ? outAt(ox) : outAt(0), ((1080 - 96) * ar) / s);
  }
  W = Math.round(Math.max(200, W));
  const H = Math.round(W / ar);
  const fitX = vertical ? 1 : lockFit(params.reflowOnDrag, outAt(ox), outAt(0), W);
  const k = W / CW_W0; // 相对参考画框的比例
  const kk = cwClamp(k, 0.7, 1.15); // 角标 / 拖柄 / 标签用的比例,小框不至于太小
  const kf = Math.min(W / CW_W0, H / CW_H0); // 占位小部件按框内能放下的比例
  const anchor = vertical ? "center" : side;
  const rootStyle: CSSProperties = {};
  if (!vertical && side === "right" && tp.centerOnStage !== true) rootStyle.transformOrigin = "right center";

  // ── 时间轴(参考 4s:探出 1.7 / 开扫 2.1 / 扫到底 3.12 / 停稳 3.5);开始扫 = delayMs,扫描时长 = sweepMs ──
  const TS = Math.max(1.0, (Number(delayMs) || 0) / 1000);
  const sw0 = Math.max(0.6, (Number(sweepMs) || 1400) / 1000);
  const sw = sw0 / spd; // 扫描这个动作本身加快(开扫时刻 TS 不动)
  const TP = TS - 0.4 / spd; // 拖柄探出
  const TQ = TS - 0.12 / spd; // 往回收蓄力
  const TF = TS + sw * (1.02 / 1.4); // 扫到最左
  const TSET = TS + sw; // 停稳,开始呼吸
  const hold = cwClamp((Number(holdAt) || 50) / 100, 0.05, 0.95);
  const fq = cwClamp((2.1 * 1.4) / sw0, 1.2, 4); // 回弹频率跟扫描时长走,1400ms 时 = 参考
  const TO = D - CW_OUT / spd;
  const TE = D;
  const lineP = (u: number) => {
    if (u < TP) return 1;
    if (u < TS) return 1 - 0.028 * eOutCubic(cwProg(u, TP, TQ)) + 0.012 * eOutCubic(cwProg(u, TQ, TS));
    if (u < TF) return cwLerp(0.984, CW_FAR, eInOutQuart(cwProg(u, TS, TF)));
    return cwLerp(CW_FAR, hold, cwSpring((u - TF) * spd, 0.62, fq));
  };
  // 分割线第一次扫过画框某处(0..1)的时刻:扫的那段单调,直接反解(参考是逐点采样,结果一致)
  const sweptAt = (x: number) => (x >= 0.984 ? TS : x <= CW_FAR ? Infinity : TS + eInOutQuartInv((0.984 - x) / (0.984 - CW_FAR)) * (TF - TS));

  // ── 整体入场 / 收走 ──
  const kin = P(0, 0, 0.6);
  const sIn = cwSpring(el(0), 0.7, 1.8);
  const kout = eInCubic(cwProg(t, TO, TE));
  const op = eOutCubic(cwClamp(kin * 1.6, 0, 1)) * (1 - kout);
  const ty = cwLerp(70, 0, sIn) + 46 * kout;
  const sc = cwLerp(0.9, 1, sIn) - 0.05 * kout;
  const open = eOutCubic(P(0, 0.02, 0.53)); // 画面从中心向两侧展开
  const insetX = (1 - open) * W * 0.5 * 0.6;
  // 角标:从内收位置弹到外侧
  const tk = cwSpring(el(0, 0.18), 0.55, 2.2);
  const tko = 1 - eInCubic(P(TO, -0.06, 0.26));
  const td = cwLerp(18, 0, tk) * kk;
  const tickOp = cwClamp(tk * 1.4, 0, 1) * tko;
  // 两层画面同步缓慢推近(对位不错开)
  const push = 1 + 0.035 * cwProg(t, 0, Number.isFinite(TE) ? TE : Math.max(4, TSET + 0.5));
  // 「之前」标签
  const kb = eOutBack(P(0, 0.32, 0.4), 1.6);
  const kbo = eInCubic(P(TO, -0.05, 0.23));
  // 分割线
  const p = lineP(t);
  const x = p * W;
  const speed = Math.abs((lineP(t + 0.008) - lineP(t - 0.008)) / 0.016); // 每秒画框宽度
  const lineVis = P(TP, 0, 0.18) * (1 - eInCubic(P(TO, -0.04, 0.2)));
  const squash = cwClamp(speed * 0.06, 0, 0.18);
  const breathe = t > TSET ? 0.03 * Math.sin(el(TSET) * 9) * Math.exp(-el(TSET) * 3) : 0;
  const kn = eOutBack(P(TP, 0, 0.35), 2.2);
  const fx = (xf: number, mode: CwMode) => cwFx((t - sweptAt(xf)) * spd, mode);

  // ── 标签 ──
  const tagFs0 = Math.max(20, Math.round(28 * kk));
  const tagR = tagFs0 / 28;
  const tagMax = W * 0.5 - 22 * kk - 64 * tagR - 8;
  const fitB = cwFit(beforeLabel, tagMax, tagFs0, Math.max(20, tagFs0 - 4), 18, 2);
  const fitA = cwFit(afterLabel, tagMax, tagFs0, Math.max(20, tagFs0 - 4), 18, 2);
  const tagBox = (fs: number, lines: number): CSSProperties => {
    const r = fs / 28;
    return {
      position: "absolute", top: 22 * kk, minHeight: 52 * r, boxSizing: "border-box",
      padding: `${f3(6 * r)}px ${f3(22 * r)}px ${f3(6 * r)}px ${f3(18 * r)}px`, borderRadius: lines > 1 ? 18 * r : 26 * r,
      display: "flex", alignItems: "center", gap: 12 * r, fontSize: fs, fontWeight: 700, letterSpacing: 2, lineHeight: 1.2, whiteSpace: "nowrap",
    };
  };
  const tagText = (lines: string[]) => <span>{lines.map((l, i) => (i ? [<br key={i} />, l] : l))}</span>;
  const fxTag = fx(0.8, "tag");

  // 之前 / 之后 两层的画面:有素材显示素材,没有才画通用占位
  const sceneTf = `translate(530 298) scale(${f3(push)}) translate(-530 -298)`;
  const mediaWrap: CSSProperties = { position: "absolute", inset: 0, transform: `scale(${f3(push)})`, transformOrigin: "50% 50%" };
  const sil = (chair: string, head: string, body: string) => (
    <>
      <path d="M300 596 L300 300 Q300 200 400 190 L660 190 Q760 200 760 300 L760 596 Z" fill={chair} />
      <circle cx={530} cy={250} r={78} fill={head} />
      <path d="M370 596 Q370 380 530 360 Q690 380 690 596 Z" fill={body} />
    </>
  );
  const svgBox: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" };
  const fxPos = (pos: CSSProperties, origin: string): CSSProperties => ({ position: "absolute", ...pos, transform: `scale(${f3(kf)})`, transformOrigin: origin });
  const fxTitle = fx(0.2, "slide");
  const fxLower = fx(0.12, "slide");
  const fxStat = fx(0.76, "pop");
  const fxChip1 = fx(0.72, "pop");
  const fxChip2 = fx(0.86, "pop");
  const fxProg = fx(0.96, "prog");
  const chip: CSSProperties = {
    height: 46, padding: "0 18px", borderRadius: 23, display: "flex", alignItems: "center", gap: 9, background: "#fff",
    boxShadow: "0 6px 16px rgba(20,8,50,.3)", boxSizing: "border-box",
  };

  return (
    <div
      className={`hud cw hud-anchor hud-anchor--${anchor}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...rootStyle, width: W * fitX, height: H * fitX, opacity: 1 }}
    >
      <div style={{ position: "relative", width: W, height: H, zoom: fitX < 1 ? fitX : undefined, fontFamily: CW_FONT, opacity: f3(op), transform: `translateY(${f3(ty)}px) scale(${f3(sc)})`, transformOrigin: "50% 70%" }}>
        {!bare && (
          <div style={{ position: "absolute", inset: 0, borderRadius: 20, opacity: f3(open), boxShadow: "0 30px 70px rgba(0,0,0,.45), 0 8px 20px rgba(0,0,0,.35)" }} />
        )}
        {[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy], i) => {
          const sz = 34 * kk;
          const bw = 2.5;
          return (
            <div
              key={i}
              style={{
                position: "absolute", width: sz, height: sz, boxSizing: "border-box",
                [dx > 0 ? "left" : "right"]: -14 * kk, [dy > 0 ? "top" : "bottom"]: -14 * kk,
                borderStyle: "solid", borderColor: "rgba(255,255,255,.85)", borderWidth: 0,
                [dx > 0 ? "borderLeftWidth" : "borderRightWidth"]: bw, [dy > 0 ? "borderTopWidth" : "borderBottomWidth"]: bw,
                [`border${dy > 0 ? "Top" : "Bottom"}${dx > 0 ? "Left" : "Right"}Radius`]: 8,
                transform: `translate(${f3(dx * td)}px,${f3(dy * td)}px)`, opacity: f3(tickOp),
                filter: bare ? BARE_SHADOW : undefined,
              }}
            />
          );
        })}
        <div
          data-fx-role="frame"
          style={{ position: "absolute", inset: 0, borderRadius: 20, overflow: "hidden", background: "#2c2f33", clipPath: `inset(0 ${f3(insetX)}px round 20px)` }}
        >
          {/* 之前 */}
          <div style={{ position: "absolute", inset: 0 }}>
            {beforeSrc ? (
              <div style={mediaWrap}>
                <MediaImg src={beforeSrc} className="cw-img" tStart={params.__start} />
              </div>
            ) : (
              <svg viewBox="0 0 1060 596" preserveAspectRatio="xMidYMid slice" style={svgBox}>
                <defs>
                  <linearGradient id={`${gid}b`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#6a6e74" />
                    <stop offset="1" stopColor="#3a3d42" />
                  </linearGradient>
                  <radialGradient id={`${gid}v`} cx=".5" cy=".45" r=".75">
                    <stop offset=".55" stopColor="#000" stopOpacity={0} />
                    <stop offset="1" stopColor="#000" stopOpacity={0.45} />
                  </radialGradient>
                </defs>
                <g transform={sceneTf}>
                  <rect width={1060} height={596} fill={`url(#${gid}b)`} />
                  <rect x={70} y={40} width={240} height={300} rx={6} fill="#7c8086" opacity={0.55} />
                  <rect x={760} y={70} width={220} height={150} rx={6} fill="#55595e" opacity={0.7} />
                  {sil("#5a5d61", "#8a8d91", "#7d8084")}
                </g>
                <rect x={-600} y={-400} width={2260} height={1396} fill={`url(#${gid}v)`} />
              </svg>
            )}
            {showLabels && fitB.lines.length > 0 && (
              <div
                style={{
                  ...tagBox(fitB.fs, fitB.lines.length), left: 22 * kk, transformOrigin: "0 50%",
                  color: bare ? "#fff" : "#e7e9ec",
                  background: bare ? undefined : "rgba(24,26,30,.78)",
                  boxShadow: bare ? undefined : "inset 0 0 0 1.5px rgba(255,255,255,.18)",
                  filter: bare ? BARE_SHADOW : undefined,
                  opacity: f3(P(0, 0.32, 0.23) * (1 - kbo)),
                  transform: `translateX(${f3(cwLerp(-18, 0, kb))}px) scale(${f3(cwLerp(0.8, 1, kb))})`,
                }}
              >
                <span style={{ width: 12 * (fitB.fs / 28), height: 12 * (fitB.fs / 28), borderRadius: "50%", background: "#9aa0a8", flex: "none" }} />
                {tagText(fitB.lines)}
              </div>
            )}
          </div>
          {/* 之后:分割线右边 */}
          <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 0 0 ${f3(x)}px)` }}>
            {afterSrc ? (
              <div style={mediaWrap}>
                <MediaImg src={afterSrc} className="cw-img" tStart={params.__start} />
              </div>
            ) : (
              <>
                <svg viewBox="0 0 1060 596" preserveAspectRatio="xMidYMid slice" style={svgBox}>
                  <defs>
                    <linearGradient id={`${gid}a`} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor="#1d1838" />
                      <stop offset="1" style={{ stopColor: "var(--hud-acc)" }} />
                    </linearGradient>
                    <linearGradient id={`${gid}c`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#ffc24a" />
                      <stop offset="1" stopColor="#e98a22" />
                    </linearGradient>
                    <linearGradient id={`${gid}d`} x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0" stopColor="#ffd9b8" />
                      <stop offset="1" stopColor="#f3eef8" />
                    </linearGradient>
                    <radialGradient id={`${gid}h`} cx=".5" cy=".42" r=".5">
                      <stop offset="0" stopColor="#ffe3a8" stopOpacity={0.55} />
                      <stop offset="1" stopColor="#ffe3a8" stopOpacity={0} />
                    </radialGradient>
                  </defs>
                  <g transform={sceneTf}>
                    <rect x={-600} y={-400} width={2260} height={1396} fill={`url(#${gid}a)`} />
                    <circle cx={530} cy={260} r={330} fill={`url(#${gid}h)`} />
                    <rect x={70} y={40} width={240} height={300} rx={6} fill="#fff" opacity={0.12} />
                    <rect x={760} y={70} width={220} height={150} rx={6} fill="#fff" opacity={0.1} />
                    {sil(`url(#${gid}c)`, "#ffd4b0", `url(#${gid}d)`)}
                  </g>
                </svg>
                {/* 占位小部件:标题卡 / 下沿条 / 数据框 / 两枚小药丸 / 进度条,全用骨架条,不写话题字 */}
                <div style={fxPos({ left: 48 * kf, top: 104 * kf }, "0 0")}>
                  <div style={{ padding: "18px 24px 20px", borderRadius: 14, background: "rgba(255,255,255,.95)", boxShadow: "0 10px 24px rgba(20,8,50,.35)", display: "flex", flexDirection: "column", gap: 10, transformOrigin: "0 50%", opacity: f3(fxTitle.opacity), transform: fxTitle.transform }}>
                    <div style={cwBar(72, 10, "#ff5a2e", { marginBottom: 4 })} />
                    <div style={cwBar(230, 22, "rgba(27,20,64,.85)")} />
                    <div style={cwBar(160, 22, "rgba(27,20,64,.85)")} />
                  </div>
                </div>
                <div style={fxPos({ left: 48 * kf, top: H - 126 * kf }, "0 0")}>
                  <div style={{ display: "flex", alignItems: "stretch", height: 64, transformOrigin: "0 50%", opacity: f3(fxLower.opacity), transform: fxLower.transform }}>
                    <div style={{ width: 8, borderRadius: 4, background: "linear-gradient(#ffb23f,#ff5a2e)", marginRight: 14 }} />
                    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 10 }}>
                      <div style={cwBar(250, 22, "#fff", { boxShadow: "0 2px 10px rgba(0,0,0,.3)" })} />
                      <div style={cwBar(160, 12, "rgba(255,255,255,.75)")} />
                    </div>
                  </div>
                </div>
                <div style={fxPos({ right: 58 * kf, top: 150 * kf }, "100% 0")}>
                  <div style={{ width: 230, boxSizing: "border-box", padding: "18px 22px", borderRadius: 18, background: "rgba(20,12,48,.55)", boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,.35)", transformOrigin: "50% 50%", opacity: f3(fxStat.opacity), transform: fxStat.transform }}>
                    <svg viewBox="0 0 120 74" width={120} height={74} style={{ display: "block" }}>
                      <defs>
                        <linearGradient id={`${gid}s`} x1="0" y1="1" x2="1" y2="0">
                          <stop offset="0" stopColor="#ff7a45" />
                          <stop offset="1" stopColor="#ffe08a" />
                        </linearGradient>
                      </defs>
                      {[0, 1, 2].map((i) => {
                        const bh = [26, 46, 72][i] * (0.3 + 0.7 * eOutCubic(cwProg((t - sweptAt(0.76)) * spd, 0.05 + i * 0.08, 0.5 + i * 0.08)));
                        return <rect key={i} x={i * 42} y={74 - bh} width={30} height={bh} rx={6} fill={`url(#${gid}s)`} />;
                      })}
                    </svg>
                    <div style={cwBar(120, 14, "rgba(255,255,255,.9)", { marginTop: 12 })} />
                  </div>
                </div>
                <div style={fxPos({ right: 200 * kf, top: H - 196 * kf }, "100% 0")}>
                  <div style={{ ...chip, transformOrigin: "50% 50%", opacity: f3(fxChip1.opacity), transform: fxChip1.transform }}>
                    <i style={{ width: 10, height: 10, borderRadius: 3, background: "#7a4dff", display: "block" }} />
                    <div style={cwBar(84, 12, "rgba(27,20,64,.35)")} />
                  </div>
                </div>
                <div style={fxPos({ right: 63 * kf, top: H - 136 * kf }, "100% 0")}>
                  <div style={{ ...chip, transformOrigin: "50% 50%", opacity: f3(fxChip2.opacity), transform: fxChip2.transform }}>
                    <i style={{ width: 10, height: 10, borderRadius: 3, background: "#ff5a2e", display: "block" }} />
                    <div style={cwBar(64, 12, "rgba(27,20,64,.35)")} />
                  </div>
                </div>
                <div style={{ position: "absolute", left: 40 * kf, right: 40 * kf, bottom: 22 * kf, height: Math.max(4, 6 * kf), borderRadius: 3, background: "rgba(255,255,255,.25)", overflow: "hidden", transformOrigin: "0 50%", opacity: fxProg.opacity, transform: fxProg.transform }}>
                  <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${f3(fxProg.fill)}%`, borderRadius: 3, background: "linear-gradient(90deg,#ffb23f,#ff5a2e)" }} />
                </div>
              </>
            )}
            {showLabels && fitA.lines.length > 0 && (
              <div
                style={{
                  ...tagBox(fitA.fs, fitA.lines.length), right: 22 * kk, transformOrigin: "100% 50%",
                  background: "#fff", color: "#1b1440", boxShadow: "0 6px 18px rgba(30,10,60,.35)",
                  opacity: f3(fxTag.opacity), transform: fxTag.transform,
                }}
              >
                <span style={{ width: 12 * (fitA.fs / 28), height: 12 * (fitA.fs / 28), borderRadius: "50%", background: "linear-gradient(135deg,#ff6a3d,#ffb23f)", boxShadow: "0 0 0 4px rgba(255,120,60,.22)", flex: "none" }} />
                {tagText(fitA.lines)}
              </div>
            )}
          </div>
          {/* 分割线:越快光带越宽、拖柄越扁 */}
          <div style={{ position: "absolute", top: 0, bottom: 0, left: f3(x), width: 0, zIndex: 15, opacity: f3(lineVis) }}>
            <div style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: f3(cwClamp(speed * 70, 0, 180) * k), opacity: f3(cwClamp(speed * 0.6, 0, 1)), background: "linear-gradient(90deg, rgba(255,240,220,.55), rgba(255,200,140,0))" }} />
            <div style={{ position: "absolute", top: 0, bottom: 0, left: -1.5, width: 3, background: "#fff", boxShadow: "0 0 12px rgba(255,255,255,.9), 0 0 2px rgba(0,0,0,.5)" }} />
            <div
              style={{
                position: "absolute", left: -30 * kk, top: H / 2 - 30 * kk, width: 60 * kk, height: 60 * kk, borderRadius: "50%", background: "#fff",
                boxShadow: "0 6px 18px rgba(0,0,0,.4), 0 0 0 6px rgba(255,255,255,.22)", display: "flex", alignItems: "center", justifyContent: "center",
                transform: `scale(${f3((1 + squash + breathe) * kn)},${f3((1 - squash * 0.6 + breathe) * kn)})`,
              }}
            >
              <svg viewBox="0 0 34 34" width={34 * kk} height={34 * kk} style={{ display: "block" }}>
                <path d="M13 10 L6 17 L13 24" fill="none" stroke="#1b1440" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
                <path d="M21 10 L28 17 L21 24" fill="none" stroke="#1b1440" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>
          <div style={{ position: "absolute", inset: 0, borderRadius: 20, boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,.28)", pointerEvents: "none", zIndex: 20 }} />
        </div>
      </div>
    </div>
  );
}

function CompareWipe(props: EffectProps<CompareWipeParams>) {
  return useEmph() === "plate" ? <CompareWipePlate {...props} /> : <CompareWipeClassic {...props} />;
}

export const compareWipeDef: EffectDef<CompareWipeParams> = {
  id: "compare-wipe",
  name: "CompareSlider",
  description: "前后对比滑块 · 分割线扫过揭开「之后」,停在中间对照",
  tags: ["对撞并置", "扫过点亮"],
  selfPosition: true,
  vTier: "half",

  defaults: {
    theme: "dark",
    side: "center",
    beforeSrc: "",
    afterSrc: "",
    beforeLabel: "之前",
    afterLabel: "之后",
    showLabels: true,
    aspect: "16:9",
    width: 1120,
    holdAt: 50,
    delayMs: 700,
    sweepMs: 1600,
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "side",
      label: "落位",
      type: "select",
      options: [
        { label: "居中", value: "center" },
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
      ],
    },
    { key: "beforeSrc", label: "「之前」图片/视频", type: "text" },
    { key: "afterSrc", label: "「之后」图片/视频", type: "text" },
    { key: "beforeLabel", label: "「之前」标签", type: "text" },
    { key: "afterLabel", label: "「之后」标签", type: "text" },
    { key: "showLabels", label: "显示标签", type: "toggle" },
    {
      key: "aspect",
      label: "画框比例",
      type: "select",
      options: [
        { label: "16:9", value: "16:9" },
        { label: "4:3", value: "4:3" },
        { label: "1:1", value: "1:1" },
        { label: "3:4", value: "3:4" },
      ],
    },
    { key: "width", label: "画框宽度", type: "range", min: 480, max: 1600, step: 20, unit: "px" },
    { key: "holdAt", label: "最后停在", type: "range", min: 10, max: 90, step: 1, unit: "%" },
    { key: "delayMs", label: "开始扫的时间", type: "range", min: 0, max: 4000, step: 100, unit: "ms" },
    { key: "sweepMs", label: "扫描时长", type: "range", min: 600, max: 4000, step: 100, unit: "ms" },
    { key: "accent", label: "占位色(没填「之后」素材时)", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: CompareWipe,
};

import { useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import type { EffectDef, EffectProps } from "../types";
import type { StrikeFlipParams } from "./StrikeFlip";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { VecIcon } from "./vecIcons";
import {
  ACCENT_OPTIONS,
  ACCENT_SWATCH,
  ACCENT_VAR,
  GLASS_CONTROLS,
  GLASS_DEFAULTS,
  glassClass,
  glassVars,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  REFLOW_CONTROL,
  lockFit,
} from "./accent";
import { clamp01, easeOut, easeOutBack, secList, shake, spring } from "./libraryKinetic";

/** 一格转轮的高度(px),和 CSS 的 .frl-item 行高一致 */
const ROW = 104;
/** 转轮至少 5 格(不够的循环填常识),上下才有邻居可以露半截 */
const MIN_SLOTS = 5;
const SPARKS = 8;

interface ReelEvent {
  at: number;
  to: number;
  dur: number;
  back: number;
}

/**
 * 翻牌老虎机:StrikeFlip 同参数换形(改 kind 就能互换)。
 * 一句常识停在转轮窗里,上下露着邻格;被否定时盖一个 ✗ 章、故障抖一下,
 * 然后转轮往下滚到下一句;真相那一拍猛转两圈,带着运动模糊砸停在真相格上,
 * 边框流光从红变强调色,窗口弹一下、上下迸火花。
 */
function FlipReelClassic({ params, playToken }: EffectProps<StrikeFlipParams>) {
  const { position, aText, aText2, aText3, bText, accent } = params;
  const t = useCardElapsed(params, playToken);
  const lines = [aText, aText2, aText3].filter((x): x is string => Boolean(x && x.trim()));
  const n = lines.length;

  const showAt = secList(params.times);
  const up = (i: number) => (showAt.length ? (showAt[i] ?? showAt[showAt.length - 1] ?? 0) : 0.2 + i * 0.3);
  const cutAt = secList(params.strikeTimes);
  const strikeAt = (i: number) =>
    cutAt.length ? (cutAt[i] ?? cutAt[cutAt.length - 1] ?? 0) : ((params.strikeAtMs ?? 1400) + i * (params.strikeStepMs ?? 1400)) / 1000;
  const lastStrike = n ? strikeAt(n - 1) : 0;
  const bAt = params.bAt && params.bAt > 0 ? params.bAt : lastStrike + 0.62;

  const slots = Math.max(MIN_SLOTS, n + 1);
  // 转轮事件:第一句从下面滚进来 → 每句被否定后滚到下一句 → 真相猛转两圈落定
  const events: ReelEvent[] = [];
  let prev = -Infinity;
  const push = (at: number, to: number, dur: number, back: number) => {
    const a = Math.max(at, prev + 0.2);
    events.push({ at: a, to, dur, back });
    prev = a;
  };
  if (n) push(up(0), 0, 0.45, 2);
  for (let i = 1; i < n; i++) push(Math.max(up(i), strikeAt(i - 1) + 0.32), i, 0.45, 2);
  // easeOutBack(1.3) 大约在 55% 处第一次到位 → 反推起转时刻,让「停上真相」正好踩 bAt
  const spinStart = Math.max(lastStrike + 0.18, bAt - 0.5);
  const spinDur = Math.max(0.5, (bAt - spinStart) / 0.55);
  push(spinStart, n + slots * 2, spinDur, 1.3);

  const posAt = (tt: number) => {
    let cur = -1;
    for (const ev of events) {
      if (tt < ev.at) break;
      const p = clamp01((tt - ev.at) / ev.dur);
      if (p < 1) return cur + (ev.to - cur) * easeOutBack(p, ev.back);
      cur = ev.to;
    }
    return cur;
  };
  const pos = posAt(t);
  const vel = (pos - posAt(t - 1 / 30)) * 30; // 格/秒
  const spinning = t >= spinStart;
  const land = t - bAt;
  const hit = land >= 0 ? Math.exp(-8 * land) * Math.cos(20 * land) : 0;
  const settled = land >= 0.35;
  const edge = t >= bAt ? "var(--hud-acc)" : "var(--hud-alert)";
  const tagFlip = clamp01(land / 0.3);

  const texts = [...lines, bText];
  const bImg = params.bImg?.trim();

  return (
    <div
      data-fx-role="group"
      className={`hud ${glassClass(params.glass)} frl hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      <div
        className="frl-tag"
        style={{
          background: land >= 0.15 ? "var(--hud-acc)" : "var(--hud-alert)",
          opacity: clamp01((t - (n ? up(0) : 0)) / 0.2),
          transform: `rotateX(${(tagFlip < 0.5 ? tagFlip * 180 : (tagFlip - 1) * 180).toFixed(1)}deg) translateY(${(Math.sin(t * 3.2) * 2).toFixed(2)}px)`,
        }}
      >
        <VecIcon name={land >= 0.15 ? "check" : "x"} size={24} />
      </div>

      <div
        className="frl-win"
        style={{
          ["--frl-ang" as string]: `${((t * (spinning && !settled ? 520 : 120)) % 360).toFixed(1)}deg`,
          ["--frl-edge" as string]: edge,
          opacity: clamp01(t / 0.25),
          transform: `scale(${(spring(t, 9, 16) * (1 + 0.06 * hit)).toFixed(3)}) translateY(${(Math.sin(t * 1.4) * 2).toFixed(2)}px)`,
        } as CSSProperties}
      >
        {/* 量宽用:所有句子叠在同一格里,取最长那句 */}
        <div className="frl-sizer" aria-hidden>
          {texts.map((x, j) => (
            <div key={j} className={j === n ? "is-b" : ""}>
              {j === n && bImg ? <img className="frl-b-img" src={bImg} alt="" style={{ width: params.bImgW ?? 460 }} /> : x}
            </div>
          ))}
        </div>

        <div className="frl-reel">
          {Array.from({ length: slots }, (_, j) => {
            // 补位格循环填常识:猛转时窗口里一直有东西刷过去,不会转成空白
            if (j > n && !n) return null;
            const src = j > n ? (j - n - 1) % n : j;
            if (j === n && !spinning) return null; // 真相格在起转前不露脸
            if (j < n && t < up(j)) return null;
            if (j > n && !spinning) return null;
            let off = (((j - pos) % slots) + slots) % slots;
            if (off > slots / 2) off -= slots;
            if (Math.abs(off) > 1.7) return null;

            const isB = j === n;
            const st = isB ? -1 : t - strikeAt(src);
            const struck = st >= 0;
            const glitch = struck && st < 0.28 ? Math.sin(st * 90) * 7 * (1 - st / 0.28) : 0;
            const blur = Math.min(9, Math.abs(vel) * 0.55);
            const stamp = struck ? spring(st, 12, 22) : 0;
            const style: CSSProperties = {
              transform:
                `translate(${(struck ? shake(st, 12, j, 10) : 0).toFixed(1)}px, ${(off * ROW).toFixed(1)}px) ` +
                `rotateX(${(off * -32).toFixed(1)}deg) scale(${(1 - Math.abs(off) * 0.08 + (isB && settled ? 0.012 * Math.sin(t * 2.4) : 0)).toFixed(3)})`,
              opacity: 1 - clamp01(Math.abs(off) - 0.3) * 0.7,
              filter: blur > 0.4 ? `blur(${blur.toFixed(1)}px)` : undefined,
              textShadow: glitch
                ? `${glitch.toFixed(1)}px 0 var(--hud-alert), ${(-glitch).toFixed(1)}px 0 var(--hud-teal)`
                : isB && land >= 0
                  ? `0 0 ${(18 + 14 * Math.sin(t * 2.4)).toFixed(1)}px color-mix(in srgb, var(--hud-acc) 55%, transparent)`
                  : undefined,
            };
            return (
              <div key={j} data-fx-role="label" className={`frl-item ${isB ? "is-b" : ""} ${struck ? "is-struck" : ""}`} style={style}>
                {isB && bImg ? <img className="frl-b-img" src={bImg} alt={bText} style={{ width: params.bImgW ?? 460 }} /> : texts[isB ? n : src]}
                {struck && (
                  <span
                    className="frl-stamp"
                    style={{ opacity: clamp01(st / 0.06), transform: `rotate(-14deg) scale(${(1 + (1 - stamp) * 1.2).toFixed(3)})` }}
                  >
                    <VecIcon name="x" size={30} />
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <i className="frl-pay frl-pay--l" style={{ transform: `translateX(${(Math.sin(t * 4) * 3).toFixed(2)}px)` }} />
        <i className="frl-pay frl-pay--r" style={{ transform: `translateX(${(-Math.sin(t * 4) * 3).toFixed(2)}px)` }} />
        {land >= 0 && land < 0.4 && <div className="frl-hit" style={{ opacity: 1 - land / 0.4 }} />}
        {land >= 0 &&
          land < 0.45 &&
          Array.from({ length: SPARKS }, (_, k) => {
            const p = easeOut(clamp01(land / 0.45));
            const dir = k % 2 ? -1 : 1;
            return (
              <i
                key={k}
                className="frl-spark"
                style={{
                  left: `${8 + k * 12}%`,
                  [dir < 0 ? "bottom" : "top"]: "100%",
                  height: 18 * (1 - p) + 2,
                  opacity: 1 - p,
                  transform: `translateY(${(-dir * (6 + 46 * p)).toFixed(1)}px)`,
                }}
              />
            );
          })}
      </div>
    </div>
  );
}

/* ================= 醒目 · 垫底板:「一句话被推翻」老虎机开奖(逐拍照搬隔离 Opus 的一次性作品) =================
 * 常识一句逐字翻入 → 橙色划线 + 打叉 + 变灰抖一下 → 缩小上移留在顶上、底板长高 →
 * 真相每个字一列字轮,依次停下,最后一列正好踩 bAt → 整行回弹、光线火花炸开、外框亮一下、下划线扫过 → 呼吸 → 上移淡出。
 * 原作字轮上下的渐变遮罩用的是一块色块,和底板颜色对不上能看到方框;这里改成 mask-image 淡出,有没有底板都不露边。 */

const FR_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
/** 字轮转动时掠过的字:用常识句和真相自己的字,不够 8 个再拿这串不带话题的数字补齐 */
const FR_FILLER = "0123456789";
const FR_LABEL = "其实是"; // 中间小标签默认字(参数 midLabel 可改,留空不显示)
const FR_PUNCT = /[，,、。.;；:：!！?？)）」』》〉"”'’…]/;
const FR_SOFT = /[\s，,、。;；:：!！?？—–-]/;
const FR_ALNUM = /[A-Za-z0-9]/;
const FR_STATIC = /[\s，,、。.;；:：!！?？()（）「」『』《》〈〉"“”'‘’…—–-]/;

const frClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const frProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : frClamp((t - a) / (b - a), 0, 1)); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const frLerp = (a: number, b: number, u: number) => a + (b - a) * u;
const frOutCubic = (u: number) => 1 - Math.pow(1 - u, 3);
const frInOutCubic = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const frOutExpo = (u: number) => (u >= 1 ? 1 : 1 - Math.pow(2, -10 * u));
const frInCubic = (u: number) => u * u * u;
const frOutBack = (u: number) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
};
const frHash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** 弹簧余震(原作同款):dt<0 返回 0 */
const frSpring = (dt: number, amp: number, freq: number, damp: number) => (dt < 0 ? 0 : amp * Math.exp(-damp * dt) * Math.sin(freq * dt));

let frCtx: CanvasRenderingContext2D | null | undefined;
function frMeasure(s: string, fs: number, weight: number) {
  if (frCtx === undefined) frCtx = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  if (frCtx) {
    frCtx.font = `${weight} ${fs}px ${FR_FONT}`;
    return frCtx.measureText(s).width;
  }
  return Array.from(s).reduce((w, ch) => w + (/[⺀-￿]/.test(ch) ? 1 : ch === " " ? 0.3 : 0.58) * fs, 0);
}

/** 一句拆两行:不拆英文单词、行首不放标点,优先在空格/标点后断,两行尽量等宽 */
function frSplit(cs: string[], widthOf: (cs: string[]) => number, prefer = -1): string[][] {
  let best = -1, bestScore = Infinity;
  const em = widthOf(["中", "中"]) - widthOf(["中"]);
  for (let i = 1; i < cs.length; i++) {
    if (FR_PUNCT.test(cs[i])) continue;
    if (FR_ALNUM.test(cs[i - 1]) && FR_ALNUM.test(cs[i])) continue;
    const a = cs.slice(0, i), b = cs.slice(i);
    // 两行差多少宽,减去「断在这里自然」的奖励(按字宽算):标点空格后 > 真相强调色起点(重点词不拆) > 的/是/了/就/都 之后
    let score = Math.abs(widthOf(a) - widthOf(b));
    if (FR_SOFT.test(cs[i - 1])) score -= 3 * em;
    else if (i === prefer) score -= 3 * em;
    else if (/[的是了就都]/.test(cs[i - 1])) score -= 2.5 * em;
    if (score < bestScore) { bestScore = score; best = i; }
  }
  if (best < 0) return [cs];
  const trim = (x: string[]) => {
    const y = [...x];
    while (y.length && /\s/.test(y[y.length - 1])) y.pop();
    while (y.length && /\s/.test(y[0])) y.shift();
    return y;
  };
  return [trim(cs.slice(0, best)), trim(cs.slice(best))];
}

/** 太长先换行(最多两行)再缩字号:返回各行和缩放系数 k(不小于 minK) */
function frFit(cs: string[], widthAt1: (cs: string[]) => number, avail: number, minK: number, prefer = -1) {
  const one = widthAt1(cs);
  if (one <= avail || cs.length < 2) return { lines: [cs], k: Math.max(minK, Math.min(1, avail / Math.max(1, one))) };
  const lines = frSplit(cs, widthAt1, prefer);
  const w = Math.max(...lines.map(widthAt1));
  return { lines, k: Math.max(minK, Math.min(1, avail / w)) };
}

/** 真相里从第几个字起上强调色:填了 key(参数 bKey)就从它最后一次出现处染起;
 *  没填照原作猜(原作只染「最划算」不染「哪个」):找最后一个「是/的/个/：/,」之后 2–6 个字;找不到就染后 60% */
function frAccentFrom(cs: string[], key = "") {
  const n = cs.length;
  const kk = Array.from(key.trim());
  if (kk.length) {
    for (let i = n - kk.length; i >= 0; i--) if (kk.every((c, j) => cs[i + j] === c)) return i;
  }
  if (n <= 2) return 0;
  for (let i = n - 3; i >= 0; i--) {
    if (/[是的个：:，,]/.test(cs[i]) && n - 1 - i >= 2 && n - 1 - i <= 6) return i + 1;
  }
  return n - Math.ceil(n * 0.6);
}

/** 每个字上不上强调色。key 用 | 分隔多个词 → 每个词(每次出现)单独染;
 *  只填一个词或空 → 老规矩,从 frAccentFrom 起染到句尾 */
function frAccentMask(cs: string[], rawKey = ""): boolean[] {
  const key = rawKey.replace(/｜/g, "|"); // 中文输入法打出的全角竖线也认
  const words = key.split("|").map((w) => Array.from(w.trim())).filter((w) => w.length);
  if (!key.includes("|") || !words.length) {
    const from = frAccentFrom(cs, key);
    return cs.map((_, i) => i >= from);
  }
  const m = cs.map(() => false);
  for (const w of words)
    for (let i = 0; i + w.length <= cs.length; i++)
      if (w.every((c, j) => cs[i + j] === c)) for (let j = 0; j < w.length; j++) m[i + j] = true;
  return m;
}
/** 两行时优先在哪断:最后一段强调词的开头 */
const frAccentBreak = (m: boolean[]) => {
  for (let i = m.length - 1; i > 0; i--) if (m[i] && !m[i - 1]) return i;
  return m[0] ? 0 : -1;
};

/** 卡(缩放前)最大宽:横版左锚右缘 ≤ x700、右锚左缘 ≥ x1220;居中/顶部/底部挂到脸下方那条带,不用躲脸;竖版左右各留 48。
 *  人脸线只按默认位置(offsetX=0)、默认大小(scale=1)算,拖开后卡宽锁住只防出画(离边 48)。 */
function frMaxWidth(position: string, vertical: boolean, ox: number, s: number) {
  const stageW = vertical ? 1080 : 1920;
  if (position === "left") {
    const frame = (stageW - 48 - 120 - ox) / s;
    return vertical ? frame : Math.min(700 - 120, frame); // 人脸线按默认大小(scale=1)算:拉大就真的变大,只防出画
  }
  if (position === "right") {
    const frame = (stageW - 120 + ox - 48) / s; // 右锚从右边缘缩放(见 anchorFix):右缘固定,左缘 = 右缘 − W·s 不出画
    return vertical ? frame : Math.min(stageW - 120 - 1220, frame); // 人脸线按 scale=1 算
  }
  const frame = (stageW - 96 - 2 * Math.abs(ox)) / s;
  return vertical ? frame : Math.min(1300, frame); // 1300 = 脸下方那条带的版宽,按 scale=1 算
}

function frAccentRgb(accent: string): [number, number, number] {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#ff7a1a";
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** 翻牌老虎机在 strike-flip 参数之外多两个可选项(只有新动效用;原卡不读) */
export interface FlipReelParams extends StrikeFlipParams {
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  /** 常识和真相之间的小标签;空 = 不显示 */
  midLabel?: string;
  /** 真相里要上强调色的词;空 = 自动挑 */
  bKey?: string;
}

function FlipReelPlate({ params, playToken }: EffectProps<FlipReelParams>) {
  const bare = usePlateBare(); // 新动效·无底板:深色底板、外框描边和外框橙光去掉;顶条、划线、✕、字轮、下划线、光线火花保留,灰字调亮
  const { position, aText, aText2, aText3, bText, accent } = params;
  const midLabel = (params.midLabel ?? FR_LABEL).trim();
  const bKey = params.bKey ?? "";
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快(转轮时长是 bAt 反推的排程,不动)
  const vertical = useStageRatio() === "v";
  const [imgRatio, setImgRatio] = useState(0);
  const acc = frAccentRgb(accent);
  const accA = (a: number) => `rgba(${acc[0]},${acc[1]},${acc[2]},${a.toFixed(3)})`;
  const accHit = `rgb(${Math.min(255, acc[0] + 0)},${Math.min(255, acc[1] + 16)},${Math.min(255, acc[2] + 16)})`; // 原作落定橙字比线条亮一点(#ff8a2a)

  // ---- 时刻:沿用原卡的 times / strikeTimes / bAt ----
  const texts = [aText, aText2, aText3].filter((x): x is string => Boolean(x && x.trim())).map((x) => x.trim());
  const n = texts.length;
  const showAt = secList(params.times);
  const cutAt = secList(params.strikeTimes);
  const up = (i: number) => (showAt.length ? (showAt[i] ?? showAt[showAt.length - 1] ?? 0) : 0.2 + i * 0.3);
  const strikeAt = (i: number) =>
    cutAt.length ? (cutAt[i] ?? cutAt[cutAt.length - 1] ?? 0) : ((params.strikeAtMs ?? 1400) + i * (params.strikeStepMs ?? 1400)) / 1000;
  // 多句常识:同一个位置轮换,后一句等前一句盖完章再翻进来
  const inAt: number[] = [];
  for (let i = 0; i < n; i++) inAt.push(i === 0 ? up(0) : Math.max(up(i), strikeAt(i - 1) + 0.55));
  const T_NO = n ? Math.max(strikeAt(n - 1), inAt[n - 1] + 0.3) : 0;
  const T_LAND = params.bAt && params.bAt > 0 ? params.bAt : T_NO + 0.62;
  const spinDur = n ? frClamp(T_LAND - (T_NO + 0.45), 0.6, 1.95) : 1.2; // 原作 3.35→5.3 转 1.95s
  const T_SPIN = T_LAND - spinDur;
  const T0 = Math.max(0, (n ? inAt[0] : T_SPIN - 0.3) - 0.1);
  const end = (params as { __end?: number }).__end;
  const T_END = typeof end === "number" ? Math.max(0.5, end - (params.__start ?? 0)) : Infinity;
  const T_OUT = T_END - 0.5 / spd;
  const t = Math.max(0, Math.min(T_END, tRaw));
  const P = (a: number, o: number, d: number) => frProg(t, a + o / spd, a + (o + d) / spd); // 卡点 a 之后 o 秒开始、d 秒做完(按 1 倍速写)
  const D = (a: number, o = 0) => (t - a) * spd - o; // 卡点之后动作内部的流逝秒数

  // ---- 版面:宽度受安全区限制;太长先换行再缩字号 ----
  const sc = Number((params as { scale?: number }).scale) || 1;
  const ox = params.offsetX ?? 0;
  // 锁住版式(默认):版面按没拖动时的宽算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const limR = frMaxWidth(position, vertical, ox, sc);
  const lim0 = frMaxWidth(position, vertical, 0, sc);
  const maxW = Math.max(420, params.reflowOnDrag ? limR : lim0);
  const avail = maxW - 120;
  // 常识句:72px,两侧各留 58 给 ✕(居中不偏)
  const aW1 = (cs: string[]) => frMeasure(cs.join(""), 72, 700) + 116;
  const aFits = texts.map((s) => frFit(Array.from(s), aW1, avail, 44 / 72));
  const kA = Math.min(1, ...aFits.map((f) => f.k));
  const aLines = Math.max(1, ...aFits.map((f) => f.lines.length));
  const lineHA = 100 * kA;
  const hA = n ? aLines * lineHA : 0;
  // 真相:每个字一列字轮,112px、列宽 124;标点空格不转
  const img = params.bImg?.trim() ?? "";
  const bChars = Array.from((bText ?? "").trim());
  const colW1 = (ch: string) => (/\s/.test(ch) ? 40 : FR_STATIC.test(ch) ? 70 : /[⺀-￿]/.test(ch) ? 124 : frMeasure(ch, 112, 800) + 12);
  const bW1 = (cs: string[]) => cs.reduce((w, ch) => w + colW1(ch), 0);
  const bFit = img ? { lines: [] as string[][], k: 1 } : frFit(bChars, bW1, avail, 44 / 112, frAccentBreak(frAccentMask(bChars, bKey)));
  const kB = bFit.k;
  const cellH = 132 * kB;
  const lineGapB = 10 * kB;
  const imgW = Math.min(params.bImgW ?? 460, avail);
  const imgH = imgW * (imgRatio || 0.4);
  const bLinesW = bFit.lines.map((ln) => bW1(ln) * kB);
  const bW = img ? imgW : Math.max(0, ...bLinesW);
  const hB = img ? imgH : bFit.lines.length * cellH + Math.max(0, bFit.lines.length - 1) * lineGapB;
  const aTextW = n ? Math.max(...aFits.flatMap((f) => f.lines.map((ln) => aW1(ln) * kA))) : 0;
  // 小标签单行:25px、字距 4、两侧各一段破折号;太宽就缩字号(不小于 18)
  const labelStr = midLabel ? `—— ${midLabel} ——` : "";
  const labNat = labelStr ? frMeasure(labelStr, 25, 600) + 4 * Array.from(labelStr).length : 0;
  const labFs = labNat ? Math.max(18, Math.min(25, (25 * (avail - 40)) / labNat)) : 25;
  const contentW = Math.max(aTextW, bW, 260, (labNat * labFs) / 25);
  const W = Math.round(Math.min(maxW, Math.max(560, contentW + 240)));

  // 纵向(原作:A 句 top35 高100 → 缩 0.62 后视觉顶边 15;标签 98;字轮 134;下划线 272;底边 314)
  const H1 = 35 + hA + 35;
  const aTop2 = 15 - hA * 0.19;
  const labelTop = n ? 15 + 0.62 * hA + 21 : 0;
  const bTop = n ? labelTop + (labelStr ? 36 : 6) : 36;
  const underTop = bTop + hB + 6;
  const H2 = underTop + 8 + 34;

  // 落位:横版居中/顶部/底部画面中间是人脸,整块挂到脸下方 y712–1060;竖版底部照半让档挂到顶上
  const center = position === "center" || position === "top" || position === "bottom";
  const below = center && !vertical;
  const rightOrigin = position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true; // 右锚点从右边缘缩放;「换卡居中」交给 hud.css
  const anchorFix: CSSProperties = below
    ? ({ top: "auto", bottom: 20, ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 100%" } as CSSProperties)
    : vertical && position === "bottom"
      ? ({ top: 96, bottom: "auto", ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 0" } as CSSProperties)
      : vertical
        ? // 竖版其余锚点改从上沿缩放:拉大只往下长,不顶出画面上沿(scale=1 时缩放原点不影响画面)
          ({ transformOrigin: `${position === "left" ? "0" : rightOrigin ? "100%" : "50%"} 0` } as CSSProperties)
        : rightOrigin
          ? ({ transformOrigin: "100% 50%" } as CSSProperties)
          : {};
  // 脸下方那条带(y712–1060)和竖版半让线(y≈700)是躲脸约束,按 scale=1 算;拉大后真的变大,
  // 脸下方那档底边贴 y1060 往上长,放大后只防上沿出画(留 48)
  const maxH = vertical ? Math.min(700 - 96 - 16, (1920 - 192) / sc) : below ? Math.min(1060 - 712, (1060 - 48) / sc) : (1080 - 80) / sc;
  const fit = Math.min(1, maxH / H2, lockFit(params.reflowOnDrag, limR, lim0, W));

  // ---- 整体出场 / 收走 ----
  const fin = Number.isFinite(T_END);
  const uIn = frOutExpo(P(T0, 0, 0.5));
  const uOut = fin ? frInCubic(frProg(t, T_OUT, T_END)) : 0;
  const groupOp = P(T0, 0, 0.18) * (1 - uOut);
  const uGrow = n ? frInOutCubic(P(T_SPIN, -0.4, 0.55)) : 1;
  const PW = frLerp(140, W, uIn) * frLerp(1, 0.92, uOut);
  const PH = frLerp(n ? H1 : H2, H2, uGrow) * frLerp(1, 0.55, uOut);
  const pLeft = (W - PW) / 2;
  const topline = frOutCubic(P(T0, 0.15, 0.55));

  // 开奖:闪光、呼吸、外框亮
  const dl = D(T_LAND);
  const breath = dl > 0.6 ? 0.5 + 0.5 * Math.sin((dl - 0.6) * 3.2 - Math.PI / 2) : 0;
  const flash = dl >= 0 ? Math.exp(-dl * 4) : 0;
  const g = frClamp(flash + 0.25 * breath * P(T_LAND, 0.6, 0.4), 0, 1);

  // ---- 常识句 ----
  const sA = frLerp(1, 0.62, uGrow);
  const yA = frLerp(35, aTop2, uGrow);
  const aNodes: ReactNode[] = texts.map((_, i) => {
    const tIn = inAt[i];
    if (t < tIn - 0.01 / spd) return null;
    const tLeave = i < n - 1 ? inAt[i + 1] : Infinity; // 后一句翻进来时,这句往上翻走
    if (t > tLeave + 0.5 / spd) return null;
    const st = strikeAt(i);
    const lines = aFits[i].lines;
    const total = lines.reduce((a, l) => a + l.length, 0);
    const shake = frSpring(D(st, 0.12), 12, 46, 9);
    const gray = P(st, 0.1, 0.35);
    const cv = Math.round(frLerp(255, bare ? 215 : 120, gray));
    const lh = lineHA;
    const top0 = (hA - lines.length * lh) / 2;
    let idx = 0;
    return (
      <div key={i} style={{ position: "absolute", left: 0, top: 0, width: W, height: hA, transform: `translateX(${shake.toFixed(2)}px)` }}>
        {lines.map((ln, li) => {
          const lw = frMeasure(ln.join(""), 72 * kA, 700);
          const uStrike = frOutCubic(P(st, li * 0.12, 0.26));
          const last = li === lines.length - 1;
          const uCross = P(st, 0.2 + (lines.length - 1) * 0.12, 0.3);
          return (
            <div key={li} style={{ position: "absolute", left: 0, width: W, top: top0 + li * lh, height: lh, lineHeight: `${lh}px`, textAlign: "center", whiteSpace: "nowrap" }}>
              <span style={{ position: "relative", display: "inline-block", color: `rgb(${cv},${cv},${cv})` }}>
                {ln.map((ch, j) => {
                  const k = idx++;
                  const u = P(tIn, k * 0.045, 0.42);
                  const e = frOutBack(u);
                  const wob = k === total - 1 ? 9 * Math.sin(D(tIn, 0.5) * 5.2) * P(tIn, 0.5, 0.3) * (1 - P(st, 0, 0.2)) : 0;
                  const uo = Number.isFinite(tLeave) ? frInCubic(P(tLeave, k * 0.03, 0.3)) : 0; // 被换下:往上翻走
                  return (
                    <span
                      key={j}
                      style={{
                        display: "inline-block", whiteSpace: "pre",
                        opacity: frClamp(u * 1.6, 0, 1) * (1 - uo),
                        transform: `translateY(${((1 - e) * 46 - uo * 46).toFixed(2)}px) rotateX(${((1 - e) * 70 - uo * 70).toFixed(1)}deg) rotate(${wob.toFixed(2)}deg)`,
                      }}
                    >
                      {ch}
                    </span>
                  );
                })}
                <span
                  style={{
                    position: "absolute", left: -10, width: lw + 20, top: "50%", height: 7 * Math.max(kA, 0.7), marginTop: -2,
                    background: accA(1), borderRadius: 4, transformOrigin: "0 50%", boxShadow: `0 0 14px ${accA(0.55)}`,
                    transform: `scaleX(${uStrike.toFixed(4)})`, opacity: uStrike > 0 ? 1 : 0,
                  }}
                />
                {last && (
                  <span
                    style={{
                      position: "absolute", left: lw + 14, top: "50%", width: 44, height: 44, marginTop: -22, borderRadius: "50%",
                      background: accA(1), color: "#140c06", fontSize: 30, fontWeight: 800, lineHeight: "44px", textAlign: "center",
                      opacity: frClamp(uCross * 3, 0, 1),
                      transform: `scale(${(uCross > 0 ? frOutBack(uCross) : 0).toFixed(3)}) rotate(${((1 - uCross) * -90).toFixed(1)}deg)`,
                    }}
                  >
                    ✕
                  </span>
                )}
              </span>
            </div>
          );
        })}
      </div>
    );
  });

  // ---- 「其实是」小标签 ----
  const uLab = frOutCubic(P(T_SPIN, -0.1, 0.45));

  // ---- 真相:字轮依次停下 ----
  const rowBOp = P(T_SPIN, -0.15, 0.3);
  const punch = dl >= 0 ? 1 + frSpring(dl, 0.09, 14, 6) : 1;
  const uU = frOutCubic(P(T_LAND, 0.05, 0.3));
  // 折行时行首行尾的空格会被去掉,下面按「排出来的字」逐个编号(c);
  // 标色是按原句算的,用 srcOf[c] 对回原句的位置,不然去掉一个空格后面的颜色就整体错一位
  const shown = bFit.lines.flat();
  const srcOf: number[] = [];
  for (let j = 0, c = 0; c < shown.length; c++) {
    while (j < bChars.length && bChars[j] !== shown[c]) j++;
    srcOf.push(j++);
  }
  const reelIdx = shown.map((ch) => !FR_STATIC.test(ch));
  const NR = Math.max(1, reelIdx.filter(Boolean).length);
  const stagger = Math.min(0.14, (spinDur - 0.3) / Math.max(1, NR - 1));
  const accMask = frAccentMask(bChars, bKey);
  const own = Array.from(new Set(Array.from([...texts, bText ?? ""].join("").replace(/[\s\p{P}\p{S}]/gu, ""))));
  const pool = own.length >= 8 ? own : [...own, ...Array.from(FR_FILLER).slice(0, 8 - own.length)];
  const glowText = (on: boolean) =>
    on && dl >= 0 ? `0 0 ${(10 + 26 * (flash + 0.4 * breath)).toFixed(1)}px ${accA(0.25 + 0.4 * flash + 0.15 * breath)}` : "none";
  const maskOf = (sh: number, edge: number) => {
    const a = (1 - 0.95 * sh).toFixed(3);
    return `linear-gradient(180deg, rgba(0,0,0,${a}) 0px, #000 ${edge.toFixed(1)}px, #000 calc(100% - ${edge.toFixed(1)}px), rgba(0,0,0,${a}) 100%)`;
  };
  // 下划线:最后一行里每段连续的强调字各画一段
  const unders: { l: number; w: number }[] = [];
  let reelNo = 0, gi = 0;
  const bRows: ReactNode[] = img
    ? []
    : bFit.lines.map((ln, li) => {
        const lw = bLinesW[li];
        let x = (bW - lw) / 2;
        const cols = ln.map((ch) => {
          const c = gi++;
          const w = colW1(ch) * kB;
          const left = x;
          x += w;
          const isAcc = !!accMask[srcOf[c]];
          if (li === bFit.lines.length - 1 && isAcc && !/\s/.test(ch)) {
            const u = unders[unders.length - 1];
            if (u && c > 0 && accMask[srcOf[c - 1]]) u.w = left + w - u.l;
            else unders.push({ l: left, w });
          }
          if (!reelIdx[c]) {
            // 标点/空格不转,跟着左边那列一起落
            const stop = T_LAND - (NR - 1 - Math.max(0, reelNo - 1)) * stagger;
            return (
              <div key={c} style={{ position: "absolute", left, top: 0, width: w, height: cellH, lineHeight: `${cellH}px`, textAlign: "center", fontSize: 112 * kB, fontWeight: 800, color: "#fff", opacity: P(stop, -0.05, 0.13) }}>
                {ch}
              </div>
            );
          }
          const r = reelNo++;
          const cells = 20 + Math.round((12 * r) / Math.max(1, NR - 1)); // 越靠后的列转得越多(原作 20/23/26/29/32)
          const stop = T_LAND - (NR - 1 - r) * stagger;
          const dur = stop - T_SPIN;
          const uu = frProg(t, T_SPIN, stop);
          let pos = (cells - 1) * frOutCubic(uu);
          const vel = t < T_SPIN ? 0 : ((cells - 1) * 3 * Math.pow(1 - uu, 2)) / dur;
          const land = D(stop);
          pos -= frSpring(land, 0.16, 26, 9); // 落定时的回弹
          const blur = frClamp(vel * 0.22, 0, 7) * kB;
          const bump = land >= 0 ? 1 + frSpring(land + 0.06, 0.12, 18, 8) : 1;
          const sh = 1 - P(stop, 0, 0.25); // 落定后边缘淡出褪掉,字完整露出
          const mask = maskOf(sh, 30 * kB);
          const k0 = Math.max(0, Math.floor(pos) - 1);
          const vis: ReactNode[] = [];
          for (let k = k0; k <= Math.min(cells, k0 + 3); k++) {
            const hit = k === cells - 1;
            vis.push(
              <div
                key={k}
                style={{
                  position: "absolute", left: 0, top: k * cellH, width: w, height: cellH, lineHeight: `${cellH}px`, textAlign: "center",
                  color: hit ? (isAcc ? accHit : "#fff") : "rgba(255,255,255,0.88)", textShadow: hit ? glowText(isAcc) : undefined,
                }}
              >
                {hit ? ch : pool[Math.floor(frHash(c * 31 + k * 7) * pool.length)]}
              </div>,
            );
          }
          return (
            <div
              key={c}
              style={{
                position: "absolute", left, top: 0, width: w, height: cellH, overflow: "hidden",
                transform: `scale(${bump.toFixed(4)})`, WebkitMaskImage: mask, maskImage: mask,
              }}
            >
              <div style={{ position: "absolute", left: 0, top: 0, width: w, transform: `translateY(${(-pos * cellH).toFixed(2)}px)`, filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : undefined, fontSize: 112 * kB, fontWeight: 800 }}>
                {vis}
              </div>
            </div>
          );
        });
        return (
          <div key={li} style={{ position: "absolute", left: 0, top: li * (cellH + lineGapB), width: bW, height: cellH }}>
            {cols}
          </div>
        );
      });
  if (img) unders.splice(0, unders.length, { l: 0, w: imgW });
  // 放图:当成一整列字轮,从上面滚下来落定
  let imgNode: ReactNode = null;
  if (img) {
    const uu = frProg(t, T_SPIN, T_LAND);
    let pos = 1 - frOutCubic(uu);
    pos -= frSpring(dl, 0.16, 26, 9) / 3;
    const vel = t < T_SPIN ? 0 : (9 * Math.pow(1 - uu, 2)) / spinDur;
    const blur = frClamp(vel * 0.22, 0, 7);
    const mask = maskOf(1 - P(T_LAND, 0, 0.25), 30);
    imgNode = (
      <div style={{ position: "absolute", left: 0, top: 0, width: imgW, height: imgH, overflow: "hidden", WebkitMaskImage: mask, maskImage: mask }}>
        <img
          src={img}
          alt={bText}
          onLoad={(e) => {
            const im = e.currentTarget;
            if (im.naturalWidth) setImgRatio(im.naturalHeight / im.naturalWidth);
          }}
          style={{ display: "block", width: imgW, transform: `translateY(${(-pos * imgH * 1.2).toFixed(2)}px)`, filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : undefined }}
        />
      </div>
    );
  }

  // ---- 光线 / 火花(从真相那行向外放射,不受底板裁切) ----
  const cx = W / 2, cy = bTop + hB / 2;
  const rx0 = bW / 2 + 30, ry0 = hB / 2 + 44;
  const fx: ReactNode[] = [];
  for (let r = 0; r < 18; r++) {
    const ang = (r / 18) * Math.PI * 2 + 0.17, len = 0.7 + 0.6 * frHash(r + 5), d = 0.03 * frHash(r + 9);
    const u2 = P(T_LAND, d, 0.55);
    if (!(u2 > 0 && u2 < 1)) continue;
    const eo = frOutCubic(u2);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const r0x = rx0 + 160 * eo, r0y = ry0 + 70 * eo;
    const L = 70 * len * (1 - u2);
    fx.push(
      <line
        key={`r${r}`} stroke={accA(1)} strokeLinecap="round"
        x1={cx + ca * r0x} y1={cy + sa * r0y} x2={cx + ca * (r0x + L)} y2={cy + sa * (r0y + L * 0.45)}
        strokeWidth={6 * (1 - u2) + 1} opacity={1 - u2 * 0.6}
      />,
    );
  }
  const u3 = P(T_LAND, 0.02, 0.9);
  if (u3 > 0 && u3 < 1) {
    const e3 = frOutCubic(u3);
    const spark = `rgb(${Math.min(255, acc[0] + 40)},${Math.min(255, acc[1] + 54)},${Math.min(255, acc[2] + 86)})`;
    for (let p = 0; p < 10; p++) {
      const ang = frHash(p + 40) * Math.PI * 2, sp = 0.6 + 0.8 * frHash(p + 60), rr = 3 + 4 * frHash(p + 80);
      fx.push(
        <circle
          key={`s${p}`} fill={spark}
          cx={cx + Math.cos(ang) * (rx0 - 40 + 260 * e3 * sp)} cy={cy + Math.sin(ang) * (ry0 - 10 + 120 * e3 * sp) + 60 * u3 * u3}
          r={rr * (1 - u3)} opacity={1 - u3}
        />,
      );
    }
  }

  const borderCol = `rgba(255,${Math.round(frLerp(255, 140, g))},${Math.round(frLerp(255, 60, g))},${frLerp(0.09, 0.9, g).toFixed(3)})`;

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的上移淡出负责
      style={{ ...offsetVars(params), ...anchorFix, opacity: 1 }}
    >
      {/* 外框按最终版面占位,锚点不会随底板长高漂移 */}
      <div style={{ position: "relative", width: W * fit, height: H2 * fit }}>
        <div
          data-fx-role="group"
          style={{
            position: "absolute", left: 0, top: 0, width: W, height: H2, transformOrigin: "0 0",
            transform: `scale(${fit}) translateY(${(-36 * uOut).toFixed(2)}px)`, opacity: groupOp,
            fontFamily: FR_FONT, WebkitFontSmoothing: "antialiased", color: "#fff",
          }}
        >
          {!bare && (
            <div
              style={{
                position: "absolute", left: pLeft, top: 0, width: PW, height: PH, borderRadius: 26, pointerEvents: "none",
                boxShadow: `0 0 ${(20 + 60 * g).toFixed(1)}px ${(4 + 10 * g).toFixed(1)}px ${accA(0.55 * g)}`,
              }}
            />
          )}
          <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H2, filter: bare ? BARE_SHADOW : undefined }}>
            <div
              style={{
                position: "absolute", left: pLeft, top: 0, width: PW, height: PH, borderRadius: 24, overflow: "hidden", boxSizing: "border-box",
                background: bare ? undefined : "linear-gradient(180deg, rgba(24,22,22,0.90), rgba(12,11,12,0.92))",
                border: bare ? undefined : `1px solid ${borderCol}`,
                boxShadow: bare ? undefined : "0 18px 50px rgba(0,0,0,0.35)",
              }}
            >
              <div style={{ position: "absolute", left: -pLeft - (bare ? 0 : 1), top: bare ? 0 : -1, width: W, height: H2 }}>
                <div style={{ position: "absolute", left: pLeft, top: 0, height: 4, width: PW, background: accA(1), transform: `scaleX(${topline.toFixed(4)})`, transformOrigin: "50% 50%" }} />
                {n > 0 && (
                  <div
                    data-fx-role="label"
                    style={{ position: "absolute", left: 0, top: yA, width: W, height: hA, fontSize: 72 * kA, fontWeight: 700, transform: `scale(${sA.toFixed(4)})`, transformOrigin: "50% 50%" }}
                  >
                    {aNodes}
                  </div>
                )}
                {n > 0 && labelStr && (
                  <div
                    style={{
                      position: "absolute", left: 0, width: W, top: labelTop, textAlign: "center", fontSize: labFs, letterSpacing: (4 * labFs) / 25, fontWeight: 600,
                      color: `rgba(255,255,255,${bare ? 0.88 : 0.5})`, opacity: uLab, transform: `translateY(${((1 - uLab) * 10).toFixed(2)}px)`, whiteSpace: "nowrap",
                    }}
                  >
                    {labelStr}
                  </div>
                )}
                <div
                  data-fx-role="label"
                  style={{ position: "absolute", left: (W - bW) / 2, top: bTop, width: bW, height: hB, opacity: rowBOp, transform: `scale(${punch.toFixed(4)})`, transformOrigin: "50% 50%" }}
                >
                  {img ? imgNode : bRows}
                </div>
                {unders.map((u, ui) => (
                  <div
                    key={ui}
                    style={{
                      position: "absolute", left: (W - bW) / 2 + u.l, top: underTop, width: u.w, height: 8, borderRadius: 4, background: accA(1),
                      transformOrigin: "0 50%", transform: `scaleX(${uU.toFixed(4)})`, opacity: uU > 0 ? 1 : 0,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
          <svg width={W} height={H2} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
            {fx}
          </svg>
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板 / 新动效·无底板时换成 FlipReelPlate(逐帧动画版);其余情况原卡原样 */
function FlipReel(props: EffectProps<FlipReelParams>) {
  return useEmph() === "plate" ? <FlipReelPlate {...props} /> : <FlipReelClassic {...props} />;
}

export const flipReelDef: EffectDef<FlipReelParams> = {
  id: "flip-reel",
  vTier: "half",

  name: "FlipReel",
  description: "翻牌老虎机 · 常识在转轮窗里被盖 ✗ 滚走,最后猛转两圈砸停在真相上(和 strike-flip 同参数,改 kind 可互换)",
  tags: ["翻转轮换", "故障噪点"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    aText: "旧认知 = 理所当然",
    aText2: "",
    aText3: "",
    bText: "转一圈,停在反转上",
    bImg: "",
    bImgW: 460,
    strikeAtMs: 1400,
    strikeStepMs: 1400,
    times: "",
    strikeTimes: "",
    bAt: 0,
    accent: "blue",
    midLabel: FR_LABEL,
    bKey: "",
    ...GLASS_DEFAULTS,
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "居中", value: "center" },
        { label: "顶部", value: "top" },
        { label: "底部", value: "bottom" },
        { label: "左列(左对齐)", value: "left" },
        { label: "右列(右对齐)", value: "right" },
      ],
    },
    { key: "aText", label: "被否定的话 1(常识)", type: "text" },
    { key: "aText2", label: "被否定的话 2(可空)", type: "text" },
    { key: "aText3", label: "被否定的话 3(可空)", type: "text" },
    { key: "bText", label: "停在的真相", type: "text" },
    { key: "bImg", label: "真相放图(如自家 logo;填了就用图)", type: "text" },
    { key: "bImgW", label: "图宽", type: "range", min: 160, max: 1200, step: 20, unit: "px" },
    { key: "times", label: "每句出现秒(| 分隔,踩台词开口;空 = 依次冒出)", type: "text" },
    { key: "strikeTimes", label: "每句盖 ✗ 的秒(| 分隔;空 = 按下面两个均匀推)", type: "text" },
    { key: "bAt", label: "停上真相的秒(0 = 最后一句盖章 0.62s 后;提前约 0.5s 起转)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "strikeAtMs", label: "第 1 句何时盖章(没填 strikeTimes 时用)", type: "range", min: 600, max: 8000, step: 100, unit: "ms" },
    { key: "strikeStepMs", label: "逐句盖章间隔(没填 strikeTimes 时用)", type: "range", min: 400, max: 4000, step: 100, unit: "ms" },
    { key: "accent", label: "真相颜色", type: "select", options: ACCENT_OPTIONS },
    { key: "midLabel", label: "中间小标签(醒目精修版用;空 = 不显示)", type: "text" },
    { key: "bKey", label: "真相里标色的词(多个用 | 分隔,如 动效|语义呈现;空 = 自动挑;醒目精修版用)", type: "text" },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: FlipReel,
};

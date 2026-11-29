import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { useId, type CSSProperties } from "react";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { chartNumber, dropPercent } from "../../overlay/chartData";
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

export interface DropArrowParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  /** 箭头方向:down 俯冲(降幅,默认) / up 上冲(涨幅/升级) */
  dir?: "down" | "up";
  /** 标题上方的图(logo 等,可空) */
  logo?: string;
  /** 顶部 EN 等宽 kicker */
  kicker: string;
  /** 标题,\n 分行,*星号包住*的段变强调色 */
  title: string;
  fromLabel: string;
  fromVal: string;
  toLabel: string;
  toVal: string;
  /** 降幅大字,如 −88% */
  pct: string;
  autoData?: boolean;
  pctNote: string;
  foot: string;
  /** 4 拍点亮秒数(距卡片开始,| 分隔):标题|前值|箭头+后值|降幅大字 */
  times: string;
  accent: string;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

const BEAT_FALLBACK = [0.3, 1.4, 2.8, 4.2];

function boldSegs(s: string) {
  return s.split("*").map((seg, i) => ({ seg, acc: i % 2 === 1 }));
}

/**
 * 降幅大箭头(压缩实测):前值立在左上,粗箭头大幅度俯冲画出、
 * 落点弹出后值,巨号"−88%"砸出收结论。4 拍跟口播卡点走。
 */
function DropArrowClassic({ params, playToken }: EffectProps<DropArrowParams>) {
  const {
    position, kicker, title, fromLabel, fromVal, toLabel, toVal,
    pct, pctNote, foot, times, accent, logo,
  } = params;
  const up = params.dir === "up";
  // 上冲 = 俯冲那条折线上下镜像(y → 400 − y),前值落左下、后值弹到右上
  const zig = up
    ? "M150 310 L245 205 L330 265 L420 160 L490 215 L540 150"
    : "M150 90 L245 195 L330 135 L420 240 L490 185 L540 250";
  const tip = up ? "581,182 589,87 499,118" : "581,218 589,313 499,282";
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as any, playToken);

  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const on = (i: number) => elapsed >= (Number.isFinite(ts[i]) ? ts[i] : BEAT_FALLBACK[i]);
  const fromNumber = chartNumber(fromVal), toNumber = chartNumber(toVal);
  const computedDrop = fromNumber !== null && toNumber !== null ? dropPercent(fromNumber, toNumber) : null;
  const displayedDrop = params.autoData ? computedDrop === null ? "无法计算" : `${computedDrop >= 0 ? "−" : "+"}${Math.abs(computedDrop).toFixed(1)}%` : pct;

  const lines = title.split("\n").map((ln) =>
    ln.split("*").map((seg, i) => ({ seg, acc: i % 2 === 1 })),
  );

  return (
    <div
      data-fx-role="group" className={`hud ${glassClass(params.glass)} dpa${up ? " dpa--up" : ""} hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
        ...glassVars(params.glassAlpha),
      }}
    >
      {kicker && (
        <div className={`dpa-kicker ${on(0) ? "is-on" : ""}`} data-small-text="kicker">
          <i className="dpa-bar" />
          {kicker}
        </div>
      )}
      {logo && <img className={`dpa-logo ${on(0) ? "is-on" : ""}`} src={logo} alt="" />}
      <div data-fx-role="label" className={`dpa-title ${on(0) ? "is-on" : ""}`}>
        {lines.map((segs, i) => (
          <div key={i}>
            {segs.map(({ seg, acc }, j) => (acc ? <b key={j}>{seg}</b> : <span key={j}>{seg}</span>))}
          </div>
        ))}
      </div>

      <div className="dpa-chart">
        {/* 前值:左上立起 */}
        <div className={`dpa-val dpa-val--from ${on(1) ? "is-on" : ""}`}>
          <div data-fx-role="reading" className="dpa-val-num">{fromVal}</div>
          <div className="dpa-val-lb" data-small-text="fromLabel">{fromLabel}</div>
        </div>

        {/* 暴跌之字箭头:折线笔画描出 + 错位阴影,大三角头收尾(颜色跟强调色) */}
        <svg className="dpa-svg" viewBox="0 0 620 400" aria-hidden="true">
          <g className={`dpa-arrow ${on(2) ? "is-on" : ""}`}>
            <g data-fx-role="decoration" className="dpa-shadow">
              <path className="dpa-zig" d={zig} />
              <polygon className="dpa-tip" points={tip} />
            </g>
            <g className="dpa-main">
              <path className="dpa-zig" d={zig} />
              <polygon className="dpa-tip" points={tip} />
            </g>
          </g>
        </svg>

        {/* 后值:箭头落点弹出 */}
        <div className={`dpa-val dpa-val--to ${on(2) ? "is-on" : ""}`}>
          <div data-fx-role="reading" className="dpa-val-num">{toVal}</div>
          <div className="dpa-val-lb" data-small-text="toLabel">{toLabel}</div>
        </div>

        {/* 降幅巨字 */}
        <div className={`dpa-pct ${on(3) ? "is-on" : ""}`}>
          <div data-fx-role="reading" className="dpa-pct-num">{displayedDrop}</div>
          {pctNote && <div className="dpa-pct-lb" data-small-text="pctNote">{pctNote}</div>}
        </div>
      </div>

      {foot && (
        <div data-fx-role="label" className={`dpa-foot ${on(3) ? "is-on" : ""}`}>
          {boldSegs(foot).map(({ seg, acc }, i) => (acc ? <b key={i}>{seg}</b> : <span key={i}>{seg}</span>))}
        </div>
      )}
    </div>
  );
}

/* ── 垫底板版「降幅大箭头」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   深色竖板从左向右展开 → 眉题字距收紧滑入、标题逐行从遮罩里升起、强调段下划线画出后轻呼吸
   → 前值从下方升起并从 0 数到目标值 → 粗箭头先平飞再加速俯冲(ease-in),箭头头随切线转向,
   左侧虚线标尺跟着往下长 → 落地挤压回弹 + 两圈冲击波,后值带回弹落下
   → 降幅巨字从模糊放大砸下,闪光 + 面板衰减抖动,前值变暗退成「过去」
   → 停留:数字小幅浮动、箭头辉光呼吸、高光每 1.6s 沿箭头扫一次;最后 0.5s 整块向左收走。
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css */
const DP = {
  W: 600, // 参考作品底板宽
  VW: 820, // 竖版最宽
  MIN_W: 420,
  padL: 44, padR: 44,
  dive: 348, // 前值顶 → 后值顶的落差(参考 302 → 650)
  vDive: 240, // 竖版压矮一些,别压到下半屏的人
  OUTLEN: 0.5,
};
const D_CN = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const D_NUM = '"DIN Alternate", "SF Pro Display", "Helvetica Neue", "PingFang SC", sans-serif';
const D_MONO = '"SF Mono", Menlo, "PingFang SC", monospace';
const D_FACE_X = 700;
const D_V_MARGIN = 48;
const D_SAFE = 0.96;

const dClamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const dProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : dClamp((t - a) / (b - a))); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const dOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const dOutExpo = (p: number) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p));
const dInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const dInQuad = (p: number) => p * p;
const dOutBack = (p: number, s = 1.7) => {
  const q = p - 1;
  return 1 + (s + 1) * q * q * q + s * q * q;
};
const dLerp = (a: number, b: number, p: number) => a + (b - a) * p;

/* ── 排版:先换行(最多两行,自然断开)再缩字号 ── */
type DChar = { c: string; key: boolean };
const dIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const dIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 中文字体估算字宽(em) */
const dEm = (c: string) => (dIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
/** DIN 数字估算字宽(em) */
const dNumEm = (c: string) =>
  dIsWide(c) ? 1 : /[0-9]/.test(c) ? 0.48 : /[.,:]/.test(c) ? 0.2 : /[−\-+~]/.test(c) ? 0.5 : c === "%" ? 0.7 : c === " " ? 0.26 : /[A-Za-z]/.test(c) ? 0.6 : 0.5;
const dMonoEm = (c: string) => (dIsWide(c) ? 1 : 0.62);
type DMeasure = (c: string) => number;
const dLineW = (cs: DChar[], m: DMeasure, fs: number, ls: number) => cs.reduce((w, ch) => w + (m(ch.c) + ls) * fs, 0);
const dTrim = (cs: DChar[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a].c === " ") a++;
  while (b > a && cs[b - 1].c === " ") b--;
  return cs.slice(a, b);
};
function dSplit2(cs: DChar[], m: DMeasure): [DChar[], DChar[]] | null {
  const w = cs.map((ch) => m(ch.c));
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1].c;
    const b = cs[i].c;
    let j = i;
    while (j < cs.length - 1 && cs[j].c === " ") j++;
    const head = cs[j].c; // 下一行真正的行首(跳过空格)
    const cost = Math.max(acc, total - acc) * (cs[i - 1].key && cs[i].key ? 1.25 : 1) * (a === " " || b === " " ? 0.97 : 1) * (cs[i - 1].key !== cs[i].key ? 0.8 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (dIsWord(a) && dIsWord(b)) continue;
    if (/[，。、！？：；,.!?:;）)」』》·]/.test(head)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [dTrim(cs.slice(0, pick.at)), dTrim(cs.slice(pick.at))] : null;
}
/** 单行原字号 → 单行缩到 oneMin → 两行(原字号往下缩到 min);两行 min 还放不下就停在 min 两行 */
function dFit(cs: DChar[], m: DMeasure, maxW: number, base: number, oneMin: number, min: number, ls: number, allowWrap = true) {
  for (let fs = base; fs >= oneMin; fs--) if (dLineW(cs, m, fs, ls) <= maxW) return { fs, lines: [cs] };
  const two = allowWrap && cs.length >= 2 ? dSplit2(cs, m) : null;
  if (two) {
    for (let fs = base; fs >= min; fs--) if (Math.max(dLineW(two[0], m, fs, ls), dLineW(two[1], m, fs, ls)) <= maxW) return { fs, lines: two };
    return { fs: min, lines: two };
  }
  for (let fs = oneMin; fs >= min; fs--) if (dLineW(cs, m, fs, ls) <= maxW) return { fs, lines: [cs] };
  return { fs: min, lines: [cs] };
}
const dChars = (s: string, key = false): DChar[] => Array.from(s).map((c) => ({ c, key }));
const dStarChars = (s: string): DChar[] => {
  const out: DChar[] = [];
  s.split("*").forEach((seg, i) => Array.from(seg).forEach((c) => out.push({ c, key: i % 2 === 1 })));
  return out;
};

/** 大数值拆成 前缀 / 数字 / 单位(单位小一号,照参考「52<small>万</small>」);数字部分可以从 0 数上去 */
function dSplitVal(v: string) {
  const m = v.match(/^(\D*?)(\d+(?:[.,]\d+)*)(.*)$/);
  if (!m) return { pre: v, num: "", suf: "", n: NaN, dec: 0 };
  const raw = m[2].replace(/,/g, "");
  const dec = (raw.split(".")[1] ?? "").length;
  return { pre: m[1], num: m[2], suf: m[3], n: Number(raw), dec };
}
function dValW(v: ReturnType<typeof dSplitVal>, fs: number) {
  const main = Array.from(v.pre + v.num).reduce((w, c) => w + (dNumEm(c) - 0.02) * fs, 0);
  const suf = v.suf ? Array.from(v.suf).reduce((w, c) => w + dNumEm(c) * 0.62 * fs, 0) + 4 : 0;
  return main + suf;
}
function dFitVal(v: ReturnType<typeof dSplitVal>, maxW: number, base: number, min: number) {
  for (let fs = base; fs > min; fs--) if (dValW(v, fs) <= maxW) return fs;
  return min;
}

/** 卡片(缩放前)最大宽,写法同 TermCard:人脸线只按默认位置算,拖动后只防出画 */
function dMaxWidth(ratio: string, position: string, scale: number, ox: number) {
  const SW = ratio === "v" ? 1080 : 1920;
  const s = Math.max(0.2, scale);
  if (position !== "left" && position !== "right") return (SW - 2 * D_V_MARGIN - 2 * Math.abs(ox)) / s; // 居中:用户自己选的,只防出画
  if (ratio === "v") return Math.min(dWidthWithin(SW, position, s, 0, D_V_MARGIN), dWidthWithin(SW, position, s, ox, D_V_MARGIN));
  // 横版人脸线只按默认大小(scale=1)、默认位置算:用户拉大就真的变大(盖脸是自己选的);按真实大小/偏移只防出画
  return Math.min(dWidthWithin(SW, position, 1, 0, SW - D_FACE_X), dWidthWithin(SW, position, s, ox, D_V_MARGIN));
}
function dWidthWithin(SW: number, position: string, s: number, ox: number, limit: number) {
  const edge = 120;
  if (position !== "right") return (SW - limit - edge - ox) / s;
  // 右锚点:新动效里从右边缘缩放(根元素 transformOrigin),右缘固定在 SW−120+ox,左缘 = 右缘 − W·s
  return (SW - edge + ox - limit) / s;
}

type DRgb = [number, number, number];
/** 强调色 → rgb。绿色照参考作品用更亮的 #3EE88F */
function dAccentRgb(accent: string): DRgb {
  const hex = accent === "green" ? "#3EE88F" : /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#3EE88F";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const dMix = (c: DRgb, k: number): DRgb => c.map((v) => Math.round(v + (255 - v) * k)) as DRgb;
const dRgba = (c: DRgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** 箭头路径:一段三次贝塞尔 + 一小段直线;采样成折线,自己算总长和「沿路径第 s 像素的点」(纯函数,不碰 DOM) */
function dArrowPath(sx: number, sy: number, W: number, ey: number, dive: number) {
  const c1 = [sx + 140, sy - 20];
  const c2 = [W - 64, sy + 58 * (dive / DP.dive)];
  const p3 = [W - 80, ey - 30];
  const p4 = [W - 84, ey];
  return dSampleArrow([sx, sy], c1, c2, p3, p4);
}
/** 竖版半让档的短斜箭头:从前值右边斜着走到后值左边(上升时往右上) */
function dArrowPathC(sx: number, sy: number, ex: number, ey: number) {
  const dx = ex - sx, dy = ey - sy;
  return dSampleArrow([sx, sy], [sx + dx * 0.45, sy - 12 * Math.sign(dy || 1)], [ex - dx * 0.3, ey - dy * 0.55], [ex - 14, ey - dy * 0.08], [ex, ey]);
}
function dSampleArrow([sx, sy]: number[], c1: number[], c2: number[], p3: number[], p4: number[]) {
  const pts: [number, number][] = [];
  const N = 64;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, d = u ** 3;
    pts.push([a * sx + b * c1[0] + c * c2[0] + d * p3[0], a * sy + b * c1[1] + c * c2[1] + d * p3[1]]);
  }
  pts.push([p4[0], p4[1]]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1];
  const at = (s: number): [number, number] => {
    const x = dClamp(s, 0, L);
    let i = 1;
    while (i < cum.length - 1 && cum[i] < x) i++;
    const k = (x - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    return [dLerp(pts[i - 1][0], pts[i][0], k), dLerp(pts[i - 1][1], pts[i][1], k)];
  };
  const d = `M ${sx} ${sy} C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p3[0]} ${p3[1]} L ${p4[0]} ${p4[1]}`;
  return { d, L, at, end: p4 };
}

function DropArrowPlate({ params, playToken }: EffectProps<DropArrowParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色竖板、角落绿辉光和砸字闪光;箭头、数字、标尺照留,灰字调亮
  const { position, kicker, title, fromLabel, fromVal, toLabel, toVal, pct, pctNote, foot, times, accent, logo } = params;
  const up = params.dir === "up";
  const uid = useId().replace(/:/g, "");
  const t0 = useCardElapsed(params as DropArrowParams & { __start?: number }, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string };
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const spd = usePlateSpeed(); // 动画速度:拍点(times 与由它推出的 A0/A1/P)不动,拍点前后的动作按它加快
  const EXIT0 = DUR - DP.OUTLEN / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  // 以 a 为起点的动作窗口:o0~o1 秒(按 1 倍速写,自动除以速度)
  const Q = (a: number, o0: number, o1: number) => dProg(t, a + o0 / spd, a + o1 / spd);
  // 拍点 a 之后 o 秒起算的流逝秒数(按 1 倍速计),给呼吸/脉冲用
  const DE = (a: number, o = 0) => (t - a) * spd - o;

  const acc = dAccentRgb(accent);
  const acc2 = dMix(acc, 0.5); // 参考 --g2 #9BFFC8
  const accHead = dMix(acc, 0.35); // 参考箭头头 #7DFFB8
  const accGlint = dMix(acc, 0.88); // 参考高光 #E9FFF2
  const ink = "#F3F6F4";
  const mute = `rgba(225,235,229,${bare ? 0.88 : 0.58})`;

  // ── 拍点:参数 times = 标题|前值|箭头落地+后值|降幅巨字,参考作品各动作相对这四拍平移 ──
  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const beat = (i: number) => (Number.isFinite(ts[i]) ? ts[i] : BEAT_FALLBACK[i]);
  const T0 = beat(0);
  const B = beat(1);
  const A0 = Math.max(B + 0.2, beat(2) - 0.65); // 箭头起笔(参考 4.45)
  const A1 = Math.max(beat(2), A0 + 0.25); // 落地(参考 5.1)
  const P = Math.max(beat(3), A1 + 0.1); // 砸字(参考 6.4)

  // ── 降幅文字(同原卡:autoData 时按前后值算) ──
  const fromNumber = chartNumber(fromVal), toNumber = chartNumber(toVal);
  const computedDrop = fromNumber !== null && toNumber !== null ? dropPercent(fromNumber, toNumber) : null;
  const pctText = params.autoData ? (computedDrop === null ? "无法计算" : `${computedDrop >= 0 ? "−" : "+"}${Math.abs(computedDrop).toFixed(1)}%`) : pct;

  // ── 排版:先定板宽(安全区),再自上而下排;短内容 = 参考坐标 ──
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  // 锁住版式(默认):板宽按没拖动时算,拖到哪样子都不变;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const ox = params.offsetX ?? 0;
  const reflow = !!params.reflowOnDrag;
  const maxW = dMaxWidth(vertical ? "v" : "h", position, cardScale, reflow ? ox : 0) * D_SAFE;
  const W = Math.round(dClamp(maxW, DP.MIN_W, vertical ? DP.VW : DP.W));
  let dive = vertical ? DP.vDive : DP.dive;
  const X = DP.padL;
  const TW = W - DP.padL - DP.padR;

  // 竖版半让档:视频从 y=700 开始,整卡要压到底边 ≤ 690(上边 96 起)→ 前值 / 后值改左右排、箭头斜着走
  const compact = vertical && (extra.vTier ?? "still") === "half";
  let y = compact ? 34 : 42;
  const kickFit = kicker ? dFit(dTrim(dChars(kicker)), dMonoEm, TW - 21, 19, 18, 18, 0.2) : null;
  const kickY = y;
  if (kickFit) y += kickFit.lines.length * 24 + 12;
  const logoY = y;
  if (logo) y += 56 + 14;
  // 标题:每个 \n 一行,行内太长再折一次;*段*强调
  const tLines: { cs: DChar[]; fs: number; lh: number; y: number }[] = [];
  title.split("\n").filter((s) => s.trim()).forEach((ln) => {
    const f = dFit(dTrim(dStarChars(ln)), dEm, TW, 56, 50, 44, 0.02);
    f.lines.forEach((cs) => {
      const lh = Math.round(f.fs * 1.25);
      tLines.push({ cs, fs: f.fs, lh, y });
      y += lh - (f.fs === 56 ? 2 : 0); // 参考行距 68(两行 78 / 146)
    });
  });
  // 强调下划线:第一段强调字的位置和宽
  let hl: { x: number; y: number; w: number } | null = null;
  for (const ln of tLines) {
    const i0 = ln.cs.findIndex((ch) => ch.key);
    if (i0 < 0) continue;
    let i1 = i0;
    while (i1 < ln.cs.length && ln.cs[i1].key) i1++;
    hl = { x: X + dLineW(ln.cs.slice(0, i0), dEm, ln.fs, 0.02), y: ln.y + ln.lh - 2, w: Math.max(40, dLineW(ln.cs.slice(i0, i1), dEm, ln.fs, 0.02) + 8) };
    break;
  }
  const titleBottom = tLines.length ? tLines[tLines.length - 1].y + tLines[tLines.length - 1].lh : y;
  const ruleY = Math.round(titleBottom + (compact ? 18 : 36)); // 参考 252

  // 前值 / 后值
  const fv = dSplitVal(fromVal);
  const tv = dSplitVal(toVal);
  const arrowRoom = Math.min(230, TW * 0.45); // 前值右边给箭头起笔留的空
  let fFs = dFitVal(fv, TW - arrowRoom - 10, 120, 64);
  let fW = dValW(fv, fFs);
  let tFs = dFitVal(tv, TW - 30, 120, 64);
  let tW = dValW(tv, tFs);
  const labLine = (s: string, maxW: number) => (s ? dFit(dTrim(dChars(s)), dEm, maxW, 23, 20, 18, 0.04) : null);
  let fLab = labLine(fromLabel, TW);
  const fLabH = fLab ? fLab.lines.length * 30 : 0;

  // 上排(down 时放前值,up 时放后值)
  const topLabY = ruleY + 24; // 参考 276
  const rowTop = topLabY + (up ? 0 : Math.max(26, fLabH - 4)); // 参考 302
  // 排版随落差 dv 整体平移;内容太长、整块超出画面高时先压矮落差(≥200),还不够才整体缩小
  const lay = (dv: number) => {
    const rowBot = rowTop + dv; // 参考 650
    const bNumY = up ? rowBot : rowTop;
    const aNumY = up ? rowTop : rowBot;
    const bLabY = up ? rowBot - Math.max(26, fLabH - 4) : topLabY;
    // 后值小注:放在后值左边同一排(参考 x78);挤不下就放到后值下面右对齐
    const aNumL = W - DP.padR - tW;
    const tLabSide = labLine(toLabel, aNumL - 78 - 16);
    const tLabInline = !!tLabSide && tLabSide.lines.length === 1 && dLineW(tLabSide.lines[0], dEm, tLabSide.fs, 0.04) <= aNumL - 78 - 16;
    const tLab = tLabInline ? tLabSide : labLine(toLabel, TW);
    const tLabH = tLab ? tLab.lines.length * 30 : 0;
    const aLabY = tLabInline ? aNumY + 86 : aNumY + 132;
    const below = !up && !tLabInline && tLab ? aLabY + tLabH : rowBot + 132;
    const rule2Y = Math.round(Math.max(rowBot + 150, below + 18)); // 参考 800

    // 降幅巨字 + 小注
    const pv = dChars(pctText);
    const pFit = dFit(pv, dNumEm, TW + 10, 172, 96, 96, -0.04, false);
    const pFs = pFit.fs;
    const pW = dLineW(pv, dNumEm, pFs, -0.04);
    const pctY = rule2Y + 6;
    const pLabFit = pctNote ? dFit(dTrim(dChars(pctNote)), dEm, TW, 30, 22, 18, 0.1) : null;
    const pLabW = pLabFit ? Math.max(...pLabFit.lines.map((l) => dLineW(l, dEm, pLabFit.fs, 0.1))) : 0;
    const pLabSide = !!pLabFit && 34 + pW + 16 + pLabW <= W - DP.padR + 20;
    const pLabX = pLabSide ? Math.max(34 + pW + 16, Math.min(446, W - DP.padR - pLabW)) : X;
    const pBoxH = Math.round(pFs * 176 / 172);
    const pLabY = pLabSide ? pctY + Math.round(pBoxH * 110 / 176) : pctY + pBoxH - 6;
    let H = pLabSide || !pLabFit ? pctY + pBoxH - 2 : pLabY + pLabFit.lines.length * 36 + 24; // 参考 980
    const footFit = foot ? dFit(dTrim(dStarChars(foot)), dEm, TW, 24, 20, 18, 0.04) : null;
    const footY = H - 8;
    if (footFit) H = footY + footFit.lines.length * 32 + 34;
    H = Math.round(H);
    return { rowBot, bNumY, aNumY, bLabY, tLabInline, tLab, aLabY, rule2Y, pFs, pctY, pLabFit, pLabX, pLabY, pBoxH, footFit, footY, H };
  };
  const roomH = (vertical ? 1920 : 1080) - 48;
  let lo = lay(dive);
  if (lo.H * cardScale > roomH) {
    dive = Math.max(200, dive - (lo.H - roomH / cardScale));
    lo = lay(dive);
  }
  // 半让档左右排:两个数值同字号放一排(后值比前值低 dv),小注同一行左右分;降幅巨字在下。
  // 超出 594 高就逐级压:数值 100→84(横版 120 的 70%)、巨字 132→120(172 的 70%)、落差 64→40
  const layC = (vBase: number, pBase: number, dv: number) => {
    let vf = vBase;
    while (vf > 84 && dValW(fv, vf) + dValW(tv, vf) + 190 > TW) vf--;
    const fw = dValW(fv, vf), tw = dValW(tv, vf);
    const vBox = Math.round(vf * 1.1);
    const halfW = (TW - 24) / 2;
    const fl = labLine(fromLabel, halfW);
    const tl = labLine(toLabel, halfW);
    const labY = ruleY + 16;
    const labH = Math.max(fl ? fl.lines.length * 30 : 0, tl ? tl.lines.length * 30 : 0);
    const rTop = labY + (labH ? labH + 2 : 0);
    const bNumY = up ? rTop + dv : rTop;
    const aNumY = up ? rTop : rTop + dv;
    const rowBot = rTop + dv + vBox;
    const rule2Y = rowBot + 14;
    const pv = dChars(pctText);
    const pFs = dFit(pv, dNumEm, TW + 10, pBase, 96, 96, -0.04, false).fs;
    const pW = dLineW(pv, dNumEm, pFs, -0.04);
    const pctY = rule2Y + 4;
    const pLabFit = pctNote ? dFit(dTrim(dChars(pctNote)), dEm, TW, 30, 22, 18, 0.1) : null;
    const pLabW = pLabFit ? Math.max(...pLabFit.lines.map((l) => dLineW(l, dEm, pLabFit.fs, 0.1))) : 0;
    const pLabSide = !!pLabFit && 34 + pW + 16 + pLabW <= W - DP.padR + 20;
    const pLabX = pLabSide ? Math.max(34 + pW + 16, Math.min(446, W - DP.padR - pLabW)) : X;
    const pBoxH = Math.round(pFs * 176 / 172);
    const pLabY = pLabSide ? pctY + Math.round(pBoxH * 110 / 176) : pctY + pBoxH - 6;
    let H = pLabSide || !pLabFit ? pctY + pBoxH - 4 : pLabY + pLabFit.lines.length * 36 + 20;
    const footFit = foot ? dFit(dTrim(dStarChars(foot)), dEm, TW, 24, 20, 18, 0.04) : null;
    const footY = H - 8;
    if (footFit) H = footY + footFit.lines.length * 32 + 24;
    H = Math.round(H);
    return { rowBot, bNumY, aNumY, bLabY: labY, tLabInline: false, tLab: tl, aLabY: labY, rule2Y, pFs, pctY, pLabFit, pLabX, pLabY, pBoxH, footFit, footY, H, vf, fw, tw, vBox, fl };
  };
  let vBox = 132; // 数值行的盒高(横排照参考 132)
  if (compact) {
    let c = layC(100, 132, 64);
    for (const [a, b, d] of [[96, 128, 56], [92, 124, 48], [88, 120, 44], [84, 120, 40]]) {
      if (c.H * cardScale <= 594) break;
      c = layC(a, b, d);
    }
    lo = c;
    fFs = tFs = c.vf;
    fW = c.fw;
    tW = c.tw;
    fLab = c.fl;
    vBox = c.vBox;
  }
  const { rowBot, bNumY, aNumY, bLabY, tLabInline, tLab, aLabY, rule2Y, pFs, pctY, pLabFit, pLabX, pLabY, pBoxH, footFit, footY, H } = lo;

  // 箭头
  const sx = Math.round(dClamp(X + fW + 90, 250, W - 200)); // 参考 330
  const sy = rowTop + 70; // 参考 372
  const ey = rowBot - 60; // 参考 590
  const flip = up && !compact; // 横排 up = 上下镜像;半让档左右排直接按真实坐标画
  const mir = (v: number) => (flip ? rowTop + rowBot + 132 - v : v);
  let arrow = dArrowPath(sx, sy, W, ey, dive);
  let gx1 = 0, gx2 = 0, gy1 = sy - 12, gy2 = ey + 50; // 渐变在镜像组里,用未镜像坐标
  let ringC: [number, number] = [arrow.end[0] - 2, mir(ey + 50)];
  const dropY1 = mir(rowTop + 150), dropY2 = mir(rowBot + 78); // 参考 452 → 728
  let rulerOn = true;
  if (compact) {
    const csx = Math.round(X + fW + 24), csy = Math.round(bNumY + vBox * 0.55);
    const cex = Math.round(Math.max(csx + 60, W - DP.padR - tW - 90)), cey = Math.round(aNumY + vBox * 0.5);
    arrow = dArrowPathC(csx, csy, cex, cey);
    [gx1, gy1, gx2, gy2] = [csx, 0, cex, 0];
    const q = arrow.at(arrow.L - 3);
    const ql = Math.hypot(cex - q[0], cey - q[1]) || 1;
    ringC = [cex + ((cex - q[0]) / ql) * 50, cey + ((cey - q[1]) / ql) * 50];
    // 落差只有几十像素,左侧标尺读不出来,半让档不画(箭头本身表达落差)
    rulerOn = false;
  }

  // ── 竖直方向不出画 ──
  const vTop = vertical && (extra.vTier ?? "still") === "half";
  const anchorCy = vTop ? 96 + (params.offsetY ?? 0) + H / 2 : (vertical ? 960 : 540) + (params.offsetY ?? 0);
  const stageH = vertical ? 1920 : 1080;
  const sy0 = cardScale;
  const room = stageH - 48;
  // 锁住版式时拖到边上不重排,整张卡等比缩小,远端离画面边留 D_V_MARGIN
  const fitX = lockFit(reflow, dMaxWidth(vertical ? "v" : "h", position, cardScale, ox), dMaxWidth(vertical ? "v" : "h", position, cardScale, 0), W);
  const fitZ = Math.min(H * sy0 > room ? room / (H * sy0) : 1, fitX);
  const halfH = (H * sy0 * fitZ) / 2;
  const shiftY = anchorCy - halfH < 24 ? 24 - (anchorCy - halfH) : anchorCy + halfH > stageH - 24 ? stageH - 24 - (anchorCy + halfH) : 0;

  // ── 底板进出 ──
  const pin = dOutExpo(Q(0, 0, 0.55));
  const pout = fin ? dInOut(dProg(t, EXIT0, DUR)) : 0;
  const clipR = dClamp(dLerp(100, 0, pin) + pout * 100, 0, 100);

  // 砸字时面板衰减抖动
  const spk = Q(P, 0, 0.6);
  const shake = spk > 0 && spk < 1 ? Math.sin(spk * 38) * 9 * Math.pow(1 - spk, 2.2) : 0;

  // 头部
  const e = dOutCubic(Q(T0, -0.05, 0.4));
  const hlP = dOutExpo(Q(T0, 0.5, 1.05));
  const breathe = 1 + 0.04 * Math.sin(DE(T0, 1.05) * 2.2) * Q(T0, 1.05, 1.6);
  const ruleK = dOutCubic(Q(T0, 0.4, 1.2));
  const rec = dOutCubic(Q(B, 0, 0.6)); // 数据进来后标题第一行退一点

  // 前值
  const bl = dOutCubic(Q(B, 0.1, 0.5));
  const bn = dOutExpo(Q(B, 0, 0.55));
  const dim = dOutCubic(Q(P, 0, 0.5));
  const floatB = Math.sin(t * spd * 1.6) * 2 * Q(B, 0.6, 1.1);
  const cnt = dOutCubic(Q(B, 0, 0.6));
  const fNumRaw = Number.isFinite(fv.n) ? (fv.n * cnt).toFixed(fv.dec) : fv.num;
  // 原值带千分位逗号(1,520,000)时,数的过程和停下来都按原格式补逗号
  const fNumShown = Number.isFinite(fv.n) && fv.num.includes(",") ? fNumRaw.replace(/^\d+/, (d) => d.replace(/\B(?=(\d{3})+$)/g, ",")) : fNumRaw;

  // 箭头俯冲(ease-in:越画越快)
  const AS = A1 - (A1 - A0) / spd; // 俯冲起点:落地(A1)是拍点不动,起笔随速度推后
  const ap = dInQuad(dProg(t, AS, A1));
  const L = arrow.L;
  const drawn = L * ap;
  let headTf = "";
  if (ap > 0) {
    const pt = arrow.at(drawn);
    const pa = arrow.at(Math.max(drawn, 2));
    const pb = arrow.at(Math.max(drawn, 2) - 2);
    let dx = pa[0] - pb[0], dy = (pa[1] - pb[1]) * (flip ? -1 : 1);
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl; dy /= dl;
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    const hs = dLerp(0.6, 1, dOutCubic(dProg(t, AS, AS + 0.25 / spd)));
    const land = Q(A1, 0, 0.25);
    const sq = land > 0 && land < 1 ? 1 + 0.18 * Math.sin(land * Math.PI) : 1;
    headTf = `translate(${(pt[0] + dx * 20).toFixed(2)},${(mir(pt[1]) + dy * 20).toFixed(2)}) rotate(${ang.toFixed(2)}) scale(${(hs * sq).toFixed(4)},${(hs / sq).toFixed(4)})`;
  }
  const glowOn = dProg(t, AS + 0.15 / spd, A1);
  const glowPulse = 0.35 + 0.15 * Math.sin(DE(A1) * 2.4);
  const glowOp = glowOn * (t < A1 ? 0.6 : glowPulse);
  const gOn = Q(A1, 0.3, 0.6) * (1 - pout);
  let cyc = (DE(A1, 0.3) / 1.6) % 1;
  if (cyc < 0) cyc += 1;
  const glintOp = gOn * 0.75 * Math.sin(cyc * Math.PI);
  // 左侧落差标尺(原作偏淡,这里调亮加粗)
  const dropY = dLerp(dropY1, dropY2, ap);
  const tickOp = dOutCubic(Q(A1, 0, 0.3));

  // 落地冲击
  const r1 = Q(A1, 0, 0.6), r2 = Q(A1, 0.08, 0.8);
  const an = Q(A1, 0, 0.45);
  const aS = an > 0 ? dOutBack(an, 2.2) : 0;
  const floatA = Math.sin(t * spd * 1.6 + 1.3) * 2 * Q(A1, 0.5, 1.0);
  const al = dOutCubic(Q(A1, 0.15, 0.5));

  // 砸字
  const r2K = dOutExpo(Q(P, -0.1, 0.4));
  const pp = Q(P, 0, 0.32);
  const pS = pp > 0 ? dLerp(1.9, 1, dOutBack(pp, 1.4)) : 1.9;
  const pB = 1 + 0.015 * Math.sin(DE(P, 0.5) * 2.0) * Q(P, 0.5, 0.9);
  const pBlur = (1 - dOutCubic(pp)) * 10 * (pp > 0 ? 1 : 0);
  const fl = Q(P, 0.07, 0.55);
  const flashOp = fl > 0 && fl < 1 ? (1 - fl) * 0.55 : 0;
  const pl = dOutCubic(Q(P, 0.22, 0.55));
  const gw = Q(P, 0, 0.5);
  const cornerGlow = gw * (0.8 + 0.2 * Math.sin(DE(P, 0.5) * 2.0));
  const ft = dOutCubic(Q(P, 0.4, 0.8));

  const lab = (fs: number): CSSProperties => ({ fontFamily: D_CN, fontSize: fs, lineHeight: "30px", fontWeight: 500, letterSpacing: "0.04em", whiteSpace: "nowrap", color: mute });
  const valSpan = (v: ReturnType<typeof dSplitVal>, numText: string) => (
    <>
      {v.pre}
      {numText}
      {v.suf && <small style={{ fontFamily: D_CN, fontSize: "0.62em", fontWeight: 700, marginLeft: 4, letterSpacing: 0 }}>{v.suf}</small>}
    </>
  );
  const segs = (cs: DChar[]) => {
    const out: { key: boolean; s: string }[] = [];
    cs.forEach((ch) => {
      const last = out[out.length - 1];
      if (last && last.key === ch.key) last.s += ch.c;
      else out.push({ key: ch.key, s: ch.c });
    });
    return out;
  };

  return (
    <div
      className={`hud dpax hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      // 右锚点从右边缘放大(拉大不往右冒出画);「换卡居中」由 hud.css 接管原点,不覆盖
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "right center" } : null) }}
    >
      {/* 高度放不下整体缩小时,右锚点贴右边缘缩(不在右边留空) */}
      <div style={{ width: W, height: H, transformOrigin: position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? "100% 50%" : position !== "left" && position !== "right" ? "50% 50%" : "0 50%", transform: shiftY || fitZ < 1 ? `translateY(${(shiftY / sy0).toFixed(2)}px) scale(${fitZ.toFixed(4)})` : undefined }}>
        <div
          data-fx-role="group"
          style={{
            position: "relative", width: W, height: H, borderRadius: 30, overflow: "hidden", color: ink, fontFamily: D_CN,
            background: bare ? undefined : `radial-gradient(120% 60% at 20% 100%, ${dRgba(acc, 0.13)}, ${dRgba(acc, 0)} 60%), linear-gradient(180deg, rgba(14,19,17,0.90), rgba(8,12,10,0.92))`,
            boxShadow: bare ? undefined : "0 30px 80px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.07)",
            clipPath: `inset(0 ${clipR.toFixed(3)}% 0 0 round 30px)`,
            transform: `translateX(${(dLerp(-40, 0, pin) - pout * 50).toFixed(2)}px)`,
            opacity: 1 - pout * 0.6,
          }}
        >
          {!bare && (
            <>
              <div style={{ position: "absolute", left: -120, top: H - 420, width: 520, height: 520, borderRadius: "50%", background: `radial-gradient(circle, ${dRgba(acc, 0.3)}, ${dRgba(acc, 0)} 65%)`, opacity: cornerGlow }} />
              <div style={{ position: "absolute", left: 0, top: rule2Y - 10, width: W, height: H - rule2Y + 10, background: `linear-gradient(90deg, ${dRgba(acc2, 0.55)}, ${dRgba(acc2, 0)})`, opacity: flashOp, mixBlendMode: "screen" }} />
            </>
          )}
          <div
            style={{
              position: "absolute", inset: 0, opacity: 1 - pout, filter: bare ? BARE_SHADOW : undefined,
              transform: `translate(${(shake * 0.4).toFixed(2)}px,${shake.toFixed(2)}px)`,
            }}
          >
            {/* 眉题:字距从宽收紧 + 滑入 */}
            {kickFit && (
              <div
                data-small-text="kicker"
                style={{
                  position: "absolute", left: X, top: kickY, display: "flex", alignItems: "flex-start", gap: 12,
                  fontFamily: D_MONO, fontSize: kickFit.fs, lineHeight: "24px", fontWeight: 600, color: dRgba(acc, 1), whiteSpace: "nowrap",
                  letterSpacing: `${dLerp(0.42, 0.2, e).toFixed(3)}em`, opacity: e, transform: `translateX(${dLerp(-18, 0, e).toFixed(2)}px)`,
                }}
              >
                <i style={{ display: "block", flex: "none", width: 9, height: 9, marginTop: 7.5, borderRadius: "50%", background: dRgba(acc, 1), boxShadow: `0 0 12px ${dRgba(acc, 1)}` }} />
                <div>{kickFit.lines.map((l, i) => <div key={i}>{l.map((c) => c.c).join("")}</div>)}</div>
              </div>
            )}
            {logo && (
              <img src={logo} alt="" style={{ position: "absolute", left: X, top: logoY, height: 56, width: "auto", maxWidth: TW, objectFit: "contain", opacity: e, transform: `translateY(${dLerp(14, 0, e).toFixed(2)}px)` }} />
            )}
            {/* 标题:逐行从遮罩里升起 */}
            {tLines.map((ln, i) => {
              const p = dOutExpo(Q(T0, i * 0.15, 0.6 + i * 0.15));
              return (
                <div key={i} data-fx-role={i === 0 ? "label" : undefined} style={{ position: "absolute", left: X, top: ln.y, width: TW + 4, height: ln.lh, overflow: "hidden", opacity: i === 0 ? 1 - 0.25 * rec : 1 }}>
                  <span style={{ position: "absolute", left: 0, top: 0, fontSize: ln.fs, lineHeight: `${ln.lh}px`, fontWeight: 700, letterSpacing: "0.02em", whiteSpace: "pre", transform: `translateY(${dLerp(80, 0, p).toFixed(2)}px)` }}>
                    {segs(ln.cs).map((sg, j) => (
                      <span key={j} style={{ color: sg.key ? dRgba(acc, 1) : ink }}>{sg.s}</span>
                    ))}
                  </span>
                </div>
              );
            })}
            {hl && (
              <div style={{ position: "absolute", left: hl.x, top: hl.y, width: hl.w, height: 7, borderRadius: 4, background: `linear-gradient(90deg, ${dRgba(acc, 1)}, ${dRgba(acc, 0.15)})`, transformOrigin: "0 50%", transform: `scaleX(${(hlP * breathe).toFixed(4)})`, opacity: hlP }} />
            )}
            <div style={{ position: "absolute", left: X, top: ruleY, width: TW, height: 1, background: "rgba(255,255,255,0.14)", transformOrigin: "0 50%", transform: `scaleX(${ruleK.toFixed(4)})` }} />

            {/* 前值:小注上浮,大数字从遮罩下升起并从 0 数上去;砸字后变暗退成「过去」 */}
            {fLab && (
              <div data-small-text="fromLabel" style={{ ...lab(fLab.fs), position: "absolute", left: X, top: bLabY, opacity: bl, transform: `translateY(${dLerp(10, 0, bl).toFixed(2)}px)` }}>
                {fLab.lines.map((l, i) => <div key={i}>{l.map((c) => c.c).join("")}</div>)}
              </div>
            )}
            <div style={{ position: "absolute", left: X - 4, top: bNumY + (vBox - Math.round(fFs * 1.1)) / 2, width: fW + 30, height: Math.round(fFs * 1.1), overflow: "hidden" }}>
              <span data-fx-role="reading" style={{ position: "absolute", left: 0, top: 0, fontFamily: D_NUM, fontSize: fFs, lineHeight: `${Math.round(fFs * 1.1)}px`, fontWeight: 700, letterSpacing: "-0.02em", whiteSpace: "nowrap", opacity: 1 - 0.55 * dim, transform: `translateY(${(dLerp(fFs * 1.17, 0, bn) + floatB).toFixed(2)}px)` }}>
                {valSpan(fv, fNumShown)}
              </span>
            </div>

            {/* 箭头:描边越画越快 + 辉光 + 定住后沿箭头扫的高光;左侧落差标尺跟着长 */}
            <svg viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, width: W, height: H, overflow: "visible" }} aria-hidden="true">
              <defs>
                <linearGradient id={`dpa-g-${uid}`} x1={gx1} y1={gy1} x2={gx2} y2={gy2} gradientUnits="userSpaceOnUse">
                  <stop offset="0" stopColor={dRgba(acc, 1)} stopOpacity="0.22" />
                  <stop offset="0.55" stopColor={dRgba(acc, 1)} stopOpacity="0.85" />
                  <stop offset="1" stopColor={dRgba(accHead, 1)} stopOpacity="1" />
                </linearGradient>
                <filter id={`dpa-b-${uid}`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10" /></filter>
              </defs>
              <g transform={flip ? `translate(0 ${rowTop + rowBot + 132}) scale(1 -1)` : undefined}>
                <path d={arrow.d} fill="none" stroke={dRgba(acc, 1)} strokeWidth={34} strokeLinecap="round" filter={`url(#dpa-b-${uid})`} strokeDasharray={`${L} ${L}`} strokeDashoffset={L - drawn} opacity={glowOp.toFixed(3)} />
                <path d={arrow.d} fill="none" stroke={`url(#dpa-g-${uid})`} strokeWidth={30} strokeLinecap="round" strokeDasharray={`${L} ${L}`} strokeDashoffset={L - drawn} opacity={ap > 0 ? 1 : 0} />
                <path d={arrow.d} fill="none" stroke={dRgba(accGlint, 1)} strokeWidth={6} strokeLinecap="round" strokeDasharray={`46 ${L + 200}`} strokeDashoffset={46 - cyc * (L + 46)} opacity={glintOp.toFixed(3)} />
              </g>
              <line x1={58} y1={dropY1} x2={58} y2={dropY} stroke={dRgba(acc2, bare ? 0.85 : 0.7)} strokeWidth={3} strokeDasharray="4 8" strokeLinecap="round" opacity={ap > 0 && rulerOn ? 1 - pout : 0} />
              <line x1={49} y1={dropY2} x2={67} y2={dropY2} stroke={dRgba(acc2, 0.9)} strokeWidth={3} strokeLinecap="round" opacity={rulerOn ? tickOp : 0} />
              {ap > 0 && (
                <g transform={headTf}>
                  <polygon points="0,-46 36,6 -36,6" fill={dRgba(accHead, 1)} />
                </g>
              )}
              <circle cx={ringC[0]} cy={ringC[1]} r={dLerp(8, 90, dOutCubic(r1))} fill="none" stroke={dRgba(acc2, 1)} strokeWidth={3} opacity={r1 > 0 && r1 < 1 ? (1 - r1) * 0.9 : 0} />
              <circle cx={ringC[0]} cy={ringC[1]} r={dLerp(8, 140, dOutCubic(r2))} fill="none" stroke={dRgba(acc, 1)} strokeWidth={2} opacity={r2 > 0 && r2 < 1 ? (1 - r2) * 0.5 : 0} />
            </svg>

            {/* 后值:带回弹落下 */}
            {tLab && (
              <div
                data-small-text="toLabel"
                style={{
                  ...lab(tLab.fs), color: dRgba(acc2, 1), position: "absolute", top: aLabY,
                  ...(tLabInline ? { left: 78 } : { right: DP.padR, textAlign: "right" as const }),
                  opacity: al * (bare ? 0.95 : 0.85), transform: `translateX(${dLerp(14, 0, al).toFixed(2)}px)`,
                }}
              >
                {tLab.lines.map((l, i) => <div key={i}>{l.map((c) => c.c).join("")}</div>)}
              </div>
            )}
            <div style={{ position: "absolute", right: DP.padR, top: aNumY + (vBox - Math.round(tFs * 1.1)) / 2, width: tW + 30, height: Math.round(tFs * 1.1), overflow: "hidden" }}>
              <span data-fx-role="reading" style={{ position: "absolute", right: 0, top: 0, fontFamily: D_NUM, fontSize: tFs, lineHeight: `${Math.round(tFs * 1.1)}px`, fontWeight: 700, letterSpacing: "-0.02em", color: dRgba(acc, 1), whiteSpace: "nowrap", textShadow: `0 0 40px ${dRgba(acc, 0.35)}`, opacity: an > 0 ? 1 : 0, transform: `translateY(${(dLerp(-tFs, 0, aS) + floatA).toFixed(2)}px)` }}>
                {valSpan(tv, tv.num)}
              </span>
            </div>

            {/* 降幅巨字:从模糊放大砸下 */}
            <div style={{ position: "absolute", left: X, top: rule2Y, width: TW, height: 1, background: dRgba(acc, 0.28), transformOrigin: "0 50%", transform: `scaleX(${r2K.toFixed(4)})` }} />
            <div style={{ position: "absolute", left: 34, top: pctY, height: pBoxH, width: TW + 10 }}>
              <span data-fx-role="reading" style={{ position: "absolute", left: 0, top: 0, fontFamily: D_NUM, fontSize: pFs, lineHeight: `${pBoxH}px`, fontWeight: 800, letterSpacing: "-0.04em", color: dRgba(acc, 1), whiteSpace: "nowrap", transformOrigin: "30% 60%", textShadow: `0 0 60px ${dRgba(acc, 0.45)}`, transform: `scale(${(pS * pB).toFixed(4)})`, opacity: dClamp(pp * 3), filter: pBlur > 0.01 ? `blur(${pBlur.toFixed(2)}px)` : undefined }}>
                {pctText}
              </span>
            </div>
            {pLabFit && (
              <div data-small-text="pctNote" style={{ position: "absolute", left: pLabX, top: pLabY, fontFamily: D_CN, fontSize: pLabFit.fs, lineHeight: "36px", fontWeight: 700, letterSpacing: "0.1em", color: ink, whiteSpace: "nowrap", opacity: pl, transform: `translateY(${dLerp(16, 0, pl).toFixed(2)}px)` }}>
                {pLabFit.lines.map((l, i) => <div key={i}>{l.map((c) => c.c).join("")}</div>)}
              </div>
            )}
            {footFit && (
              <div data-fx-role="label" style={{ position: "absolute", left: X, top: footY, fontFamily: D_CN, fontSize: footFit.fs, lineHeight: "32px", fontWeight: 500, letterSpacing: "0.04em", color: mute, whiteSpace: "nowrap", opacity: ft, transform: `translateY(${dLerp(10, 0, ft).toFixed(2)}px)` }}>
                {footFit.lines.map((l, i) => (
                  <div key={i}>{segs(l).map((sg, j) => <span key={j} style={sg.key ? { color: ink, fontWeight: 800 } : undefined}>{sg.s}</span>)}</div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板 / 新动效·无底板时换成 DropArrowPlate(逐帧动画版);其余情况原卡原样 */
function DropArrow(props: EffectProps<DropArrowParams>) {
  return useEmph() === "plate" ? <DropArrowPlate {...props} /> : <DropArrowClassic {...props} />;
}


export const dropArrowDef: EffectDef<DropArrowParams> = {
  id: "drop-arrow",
  vTier: "half",
  name: "DropArrow",
  description: "降幅大箭头 · 前值→俯冲箭头→后值,巨号降幅百分比砸出;dir=up 变上冲(涨幅/升级)",
  tags: ["生长描画"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    dir: "down",
    logo: "",
    kicker: "DROP · 眉题写英文",
    title: "做了这件事\n*降幅很明显*",
    fromLabel: "改之前",
    fromVal: "100",
    toLabel: "改之后",
    toVal: "12",
    pct: "−88%",
    autoData: true,
    pctNote: "降幅",
    foot: "",
    times: "0.3|1.4|2.8|4.2",
    accent: "blue",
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
        { label: "左侧", value: "left" },
        { label: "居中", value: "center" },
        { label: "右侧", value: "right" },
      ],
    },
    {
      key: "dir",
      label: "箭头方向",
      type: "select",
      options: [
        { label: "向下俯冲(降幅)", value: "down" },
        { label: "向上冲(涨幅/升级)", value: "up" },
      ],
    },
    { key: "logo", label: "标题上方的图(logo,可空)", type: "text" },
    { key: "kicker", label: "EN 眉题(可空)", type: "text" },
    { key: "title", label: "标题(\\n 分行,*词*强调)", type: "text" },
    { key: "fromVal", label: "前值", type: "text" },
    { key: "fromLabel", label: "前值小注", type: "text" },
    { key: "toVal", label: "后值", type: "text" },
    { key: "toLabel", label: "后值小注", type: "text" },
    { key: "autoData", label: "根据前后值计算降幅", type: "toggle" },
    { key: "pct", label: "降幅大字(如 −88%)", type: "text" },
    { key: "pctNote", label: "降幅小注", type: "text" },
    { key: "foot", label: "底注(可空,*词*加粗)", type: "text" },
    { key: "times", label: "4 拍点亮秒数:标题|前值|箭头+后值|降幅", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: DropArrow,
};

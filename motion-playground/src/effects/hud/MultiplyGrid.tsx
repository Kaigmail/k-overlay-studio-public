import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_SWATCH,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface MultiplyGridParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  /** 顶部 EN 等宽 kicker */
  kicker: string;
  /** 标题,\n 分行,*星号包住*的段变强调色 */
  title: string;
  /** 方块阵:列数 × 行数 = 乘法结果(方块颜色跟强调色) */
  gridCols: number;
  gridRows: number;
  /** 结果行(红色加粗),如 "= 6 倍成本" */
  result: string;
  factor1: string;
  factor2: string;
  gridCaption: string;
  /** 右卡大数字 + 角标 */
  statVal: string;
  statUnit: string;
  /** 右卡正文,*星号*=加粗 */
  statText: string;
  /** 5 拍点亮秒数(距卡片开始,| 分隔):标题|方块阵|结果行|大数字|正文 */
  times: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
}

const BEAT_FALLBACK = [0.3, 1.4, 2.8, 4.4, 5.6];

/**
 * 乘法成本(相乘不是相加):左卡方块阵逐个落下(列×行),
 * 点出"= N 倍"结果;右卡大数字压阵 + 一句扎心正文。
 */
function MultiplyGridClassic({ params, playToken }: EffectProps<MultiplyGridParams>) {
  const {
    position, kicker, title, gridCols, gridRows, result,
    factor1, factor2, gridCaption, statVal, statUnit, statText,
    times, accent,
  } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as any, playToken);

  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const on = (i: number) => elapsed >= (Number.isFinite(ts[i]) ? ts[i] : BEAT_FALLBACK[i]);

  const lines = title.split("\n").map((ln) =>
    ln.split("*").map((seg, i) => ({ seg, acc: i % 2 === 1 })),
  );

  const cols = Math.max(1, Math.min(6, Math.round(gridCols)));
  const rows = Math.max(1, Math.min(6, Math.round(gridRows)));
  const count = cols * rows;

  const textSegs = statText.split("*").map((seg, i) => ({ seg, acc: i % 2 === 1 }));

  return (
    <div
      className={`hud mpg hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
      }}
    >
      <div className="mpg-board">
        {kicker && (
          <div className="mpg-kicker">
            <i />
            <span data-small-text="kicker">{kicker}</span>
          </div>
        )}
        <div data-fx-role="label" className={`mpg-title ${on(0) ? "is-on" : ""}`}>
          {lines.map((lsegs, li) => (
            <div className="mpg-title-line" key={li} style={{ transitionDelay: `${li * 160}ms` }}>
              {lsegs.map((s, si) =>
                s.acc ? <em key={si}>{s.seg}</em> : <span key={si}>{s.seg}</span>,
              )}
            </div>
          ))}
        </div>

        <div className="mpg-row">
          <div data-fx-role="group" className={`mpg-card mpg-cardL ${on(1) ? "is-on" : ""}`}>
            <div className="mpg-flex">
              <div
                className="mpg-grid"
                style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
              >
                {Array.from({ length: count }, (_, i) => (
                  <i key={i} style={{ transitionDelay: `${i * 110}ms` }} />
                ))}
              </div>
              <div className="mpg-facts">
                <b data-fx-role="reading" className={`mpg-result ${on(2) ? "is-on" : ""}`}>{result}</b>
                <span className="mpg-factor">{factor1}</span>
                <span className="mpg-factor">{factor2}</span>
              </div>
            </div>
            <div data-fx-role="label" className="mpg-caption" data-small-text="gridCaption">{gridCaption}</div>
          </div>

          <div data-fx-role="group" className={`mpg-card mpg-cardR ${on(3) ? "is-on" : ""}`}>
            <div data-fx-role="reading" className="mpg-stat">
              {statVal}
              <sub>{statUnit}</sub>
            </div>
            <div data-fx-role="label" className={`mpg-text ${on(4) ? "is-on" : ""}`}>
              {textSegs.map((s, si) =>
                s.acc ? <strong key={si}>{s.seg}</strong> : <span key={si}>{s.seg}</span>,
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── 垫底板版「乘法成本」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   标题底板从左横向展开,眉题左滑入、圆点呼吸,标题逐行从遮罩下升起,*重点词*强调色色块从左扫入 + 轻弹;
   左卡升起、顶边色条划开,方块阵按乘法搭出来:先 1 格 → 横向长满一行(乘数一)→ 往下长满各行(乘数二),
   等结果时描边按对角线依次呼吸;结果拍方块对角线波浪式填满,「= N」从 1 跳到 N 并弹出,单位、底注跟上;
   右卡升起,大数字从 0 数上来并弹一下,角标落下、暖光呼吸;正文逐词浮现,*重点词*带强调色轻跳,
   正文里两个*百分数*会多画两根对照条(先短后长,看得见落差)。有终点时最后 0.5 秒右移 + 淡出 + 轻模糊收走。
   拍点 = times 五拍(标题|方块|结果|大数|正文);方块阵内部三步按「方块→结果」的间隔等比压缩。
   横版右/左:整块挂在人脸线外;横版居中:标题和左卡在脸左侧、右卡在脸右侧,不压脸。
   全部画面是 t 的纯函数;只用行内样式,不依赖 hud.css */
const MG_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const MG_NUM = '"SF Pro Display", "Helvetica Neue", "PingFang SC", sans-serif';
const MG_MONO = '"SF Mono", Menlo, monospace';
const MG_EXIT = 0.5;
const MG_SAFE = 0.95; // 字宽是估算的,留一点余量
const MG_MARGIN = 48; // 出画底线:离画面边 48
const MG_FACE_W = 1920 - 120 - 1220; // 横版左右锚点:整块不越过人脸线(左锚右缘 ≤ x700 / 右锚左缘 ≥ x1220)
const MG_CW = 315; // 单张卡宽(参考作品)
const MG_GAP = 20;
const MG_INSET = 28; // 标题底板比卡片向左多出 28
const MG_STACK_W = MG_INSET + MG_CW * 2 + MG_GAP; // 678:标题在上、两卡并排在下
const MG_FLANK_W = 1680; // 横版居中:x120–1800,脸在中间空着
const MG_BEATS = [0.3, 1.4, 2.8, 4.4, 5.6];
const INK = "244,241,234";

const mgCl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const mgProg = (t: number, a: number, d: number) => mgCl((t - a) / d);
const mgOut = (p: number) => 1 - Math.pow(1 - p, 3);
const mgOut5 = (p: number) => 1 - Math.pow(1 - p, 5);
const mgInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const mgIn = (p: number) => p * p * p;
/** 带轻微过冲的弹簧(参考作品原样) */
const mgSpring = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-6.5 * p) * Math.cos(9.5 * p) * (1 - p));
const f2 = (x: number) => +x.toFixed(2);
const f3 = (x: number) => +x.toFixed(3);

/* ── 排版:先换行(自然断开)再缩字号,有字号下限 ── */
const mgIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const mgIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 估算字宽(em):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,% 0.85,其余 0.4 */
const mgEm = (c: string) =>
  mgIsWide(c) ? 1 : c === " " ? 0.3 : c === "%" ? 0.85 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4;
const mgW = (s: string, fs: number, ls = 0) => Array.from(s).reduce((w, c) => w + mgEm(c) * fs + ls, 0);
const MG_NO_HEAD = /[，。、！？：；,.!?:;）)」』》%]/; // 行首不放的标点
function mgTrim<T>(a: T[], ch: (x: T) => string) {
  let i = 0;
  let j = a.length;
  while (i < j && ch(a[i]) === " ") i++;
  while (j > i && ch(a[j - 1]) === " ") j--;
  return a.slice(i, j);
}
/** 断成两行:不拆英文单词、行首不放标点,挑两行最均衡的位置(空格、标点后优先) */
function mgSplit2<T>(a: T[], ch: (x: T) => string): [T[], T[]] | null {
  const w = a.map((x) => mgEm(ch(x)));
  const total = w.reduce((p, q) => p + q, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < a.length; i++) {
    acc += w[i - 1];
    const x = ch(a[i - 1]);
    const y = ch(a[i]);
    const cost = Math.max(acc, total - acc) * (x === " " || y === " " || /[，。、！？：；,.!?:;]/.test(x) ? 0.9 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (mgIsWord(x) && mgIsWord(y)) continue;
    if (MG_NO_HEAD.test(y)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [mgTrim(a.slice(0, pick.at), ch), mgTrim(a.slice(pick.at), ch)] : null;
}
/** 兜底:按宽度贪心折多行(英文单词整个挪到下一行) */
function mgGreedy<T>(a: T[], ch: (x: T) => string, wOf: (l: T[]) => number, maxW: number) {
  const units: T[][] = [];
  a.forEach((x, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && mgIsWord(ch(a[i - 1])) && mgIsWord(ch(x))) last.push(x);
    else units.push([x]);
  });
  const lines: T[][] = [];
  let cur: T[] = [];
  units.forEach((u) => {
    if (cur.length && wOf([...cur, ...u]) > maxW && !MG_NO_HEAD.test(ch(u[0]))) {
      lines.push(mgTrim(cur, ch));
      cur = ch(u[0]) === " " ? [] : [...u];
    } else cur.push(...u);
  });
  if (cur.length) lines.push(mgTrim(cur, ch));
  return lines.filter((l) => l.length);
}
/** 字号与断行:单行 oneMax→oneMin → 两行 twoMax→min → min 字号多行兜底 */
function mgFitT<T>(a0: T[], ch: (x: T) => string, wOf: (l: T[], fs: number) => number, maxW: number, oneMax: number, oneMin: number, twoMax: number, min: number) {
  const a = mgTrim(a0, ch);
  if (!a.length) return { fs: oneMax, lines: [] as T[][] };
  for (let fs = oneMax; fs >= oneMin; fs--) if (wOf(a, fs) <= maxW) return { fs, lines: [a] };
  const two = a.length >= 2 ? mgSplit2(a, ch) : null;
  if (two) for (let fs = twoMax; fs >= min; fs--) if (Math.max(wOf(two[0], fs), wOf(two[1], fs)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: mgGreedy(a, ch, (l) => wOf(l, min), maxW) };
}
const mgId = (c: string) => c;
const mgFitS = (s: string, maxW: number, oneMax: number, oneMin: number, twoMax: number, min: number, lsEm = 0) => {
  const r = mgFitT(Array.from(s), mgId, (l, fs) => l.reduce((w, c) => w + mgEm(c) * fs + lsEm * fs, 0), maxW * MG_SAFE, oneMax, oneMin, twoMax, min);
  return { fs: r.fs, lines: r.lines.map((l) => l.join("")) };
};

/** 强调色 → rgb(每帧插值用);acc2 = 同色相压深一点,做渐变尾色(参考作品 #FFB547→#FF7A3D) */
function mgRgb(accent: string): [number, number, number] {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#f0a24f";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mgRgba = (c: number[], a: number) => `rgba(${c.map(Math.round).join(",")},${a})`;

/** 「2 倍单价」类乘数:拆出数字(大字)和前后文字;没写数字就用方块阵的列/行数 */
function mgFactor(raw: string, dim: number) {
  const s = String(raw ?? "").trim().replace(/^[×xX*]\s*/, "");
  if (!s) return null;
  const m = s.match(/(\d+(?:\.\d+)?)\s*(?:倍|×|x|X)?/);
  if (!m) return { b: `${dim}×`, t1: s, t2: "" };
  const before = s.slice(0, m.index).trim();
  const after = s.slice((m.index ?? 0) + m[0].length).trim();
  return before ? { b: `${m[1]}×`, t1: before, t2: after } : { b: `${m[1]}×`, t1: after, t2: "" };
}
/** 「前缀 数字 后缀」:数字部分逐帧数上来,保留原来的小数位和千分位 */
function mgNum(raw: string) {
  const m = String(raw ?? "").match(/^(.*?)(\d[\d,]*(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  const num = parseFloat(m[2].replace(/,/g, ""));
  const dec = (m[2].split(".")[1] ?? "").length;
  const comma = m[2].includes(",");
  const fmt = (v: number) => {
    const x = dec ? v.toFixed(dec) : String(Math.round(v));
    return comma ? x.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : x;
  };
  return { pre: m[1], num, post: m[3], fmt };
}

type MgTok = { s: string; kind: "" | "k" | "d" };
type MgCh = { c: string; acc: boolean };

function MultiplyGridPlate({ params, playToken }: EffectProps<MultiplyGridParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉标题深色底板、两张深色卡身(底色/描边)和大数字后的暖光;方块、色条、对照条照留,灰字调亮
  const { position, kicker, title, gridCols, gridRows, result, factor1, factor2, gridCaption, statVal, statUnit, statText, times, accent } = params;
  const t0 = useCardElapsed(params as MultiplyGridParams & { __start?: number; __t?: number }, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string; centerOnStage?: boolean };
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const OUT = DUR - MG_EXIT / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  const tAt = (a: number) => a + (t - a) * spd; // 以卡点 a 为起点的加速时间(退场用真实 t)
  const acc = mgRgb(accent);
  const acc2 = [acc[0], acc[1] * 0.75, acc[2] * 0.8];
  const grad = `linear-gradient(90deg, ${mgRgba(acc, 1)}, ${mgRgba(acc2, 1)})`;
  const dim = (a: number, b = 0.88) => `rgba(${INK},${bare ? Math.max(a, b) : a})`;

  // 五拍
  const tsRaw = String(times ?? "").split("|").map((x) => parseFloat(x.trim()));
  const T = MG_BEATS.map((d, i) => (Number.isFinite(tsRaw[i]) ? tsRaw[i] : d));
  const [T0, T1, T2, T3, T4] = T;
  // 方块阵搭建三步(参考作品:方块拍后 0.5 / 1.5 / 3.0 秒,结果拍在方块拍后 6.2 秒)按实际间隔等比压缩
  const kq = Math.max(0.15, Math.min(1, (T2 - T1) / 6.2));

  // ── 内容 ──
  const C = Math.max(1, Math.min(6, Math.round(Number(gridCols) || 1)));
  const R = Math.max(1, Math.min(6, Math.round(Number(gridRows) || 1)));
  const f1 = mgFactor(factor1, C);
  const f2x = mgFactor(factor2, R);
  const resRaw = String(result ?? "").trim().replace(/^[=＝]\s*/, "");
  const resNum = mgNum(resRaw);
  const resUnit = resNum ? (resNum.pre + resNum.post).trim() : "";
  const statNum = mgNum(statVal);

  // 标题:每行按 *星号* 分出重点词;太长先断两行再缩字号
  // 「×」自带左右间距(参考作品 margin 0 6px),两边手打的空格去掉
  const titleLines0 = String(title ?? "").split("\n").map((ln0) => {
    const ln = ln0.replace(/\s*×\s*/g, "×");
    const out: MgCh[] = [];
    ln.split("*").forEach((seg, i) => Array.from(seg).forEach((c) => out.push({ c, acc: i % 2 === 1 })));
    return out;
  }).filter((l) => l.length);

  // 右卡正文:*星号*=重点(强调色),括号里的补充说明=小一号灰字
  const segs = String(statText ?? "").split("*").map((seg, i) => ({ seg, acc: i % 2 === 1 }));
  const toks: MgTok[] = [];
  segs.forEach((sg) => {
    if (!sg.seg) return;
    if (sg.acc) return void toks.push({ s: sg.seg, kind: "k" });
    sg.seg.split(/([（(][^）)]*[）)])/).forEach((part, j) => {
      if (!part) return;
      if (j % 2 === 1) return void toks.push({ s: part, kind: "d" });
      (part.match(/[一-龥]{1,2}|[^\s一-龥]+\s*|\s+/g) ?? [part]).forEach((x) => toks.push({ s: x, kind: "" }));
    });
  });
  // 对照条:正文里前两个*重点百分数*(如 *27%* / *54%*)才画;标签取「X% 的 Y」里的 Y,两处都是「动词了/掉 X%」时带上动词
  const pct = segs
    .map((sg, i) => ({ i, m: sg.acc ? sg.seg.match(/(\d+(?:\.\d+)?)\s*%/) : null }))
    .filter((x) => x.m)
    .slice(0, 2);
  const bars = (() => {
    if (pct.length < 2) return null;
    const noun = (i: number) => segs[i + 1]?.seg.match(/^\s*的\s*([一-龥A-Za-z]{1,4})/)?.[1] ?? "";
    const verb = (i: number) => (segs[i - 1]?.seg.replace(/\s+$/, "").match(/([一-龥]{1,2})(?:了|掉)$/)?.[1] ?? "").replace(/^[只却才就都也还]/, "");
    const ns = pct.map((x) => noun(x.i));
    const vs = pct.map((x) => verb(x.i));
    const labels = ns.every(Boolean) ? (vs.every(Boolean) ? ns.map((n, j) => `${vs[j]}的${n}`) : ns) : ["", ""];
    const vals = pct.map((x) => parseFloat(x.m![1]));
    const mx = Math.max(100, ...vals);
    return pct.map((x, j) => ({ label: labels[j], text: segs[x.i].seg.trim(), w: (vals[j] / mx) * 100 }));
  })();

  // ── 尺寸:躲脸约束只按默认大小、默认位置(scale=1、offset=0)算;不出画按真实 scale / offset 算 ──
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const onStage = extra.centerOnStage === true;
  const side = !onStage && (position === "left" || position === "right") ? position : "center";
  const flank = !vertical && side === "center" && !onStage; // 横版居中:标题+左卡在脸左边,右卡在脸右边
  const vHalf = vertical && extra.vTier === "half"; // 竖版半让档:卡从 y96 往下挂,只能用到 y700
  const W = flank ? MG_FLANK_W : MG_STACK_W;
  const headW = flank ? MG_FACE_W : MG_STACK_W;

  // 标题区
  const contentW = headW - MG_INSET - 20;
  const kick = String(kicker ?? "").trim();
  const kFit = kick ? mgFitS(kick, contentW - 20, 18, 14, 14, 14, 0.18) : null;
  const titleW = (l: MgCh[], fs: number) => {
    let w = 0;
    let groups = 0;
    l.forEach((x, i) => {
      w += mgEm(x.c) * fs + 0.02 * fs;
      if (x.c === "×") w += (12 * fs) / 54;
      if (x.acc && (i === 0 || !l[i - 1].acc)) groups++;
    });
    return w + (groups * 20 * fs) / 54;
  };
  const tFits = titleLines0.map((l) => mgFitT(l, (x) => x.c, titleW, contentW * MG_SAFE, 54, 48, 48, 44));
  const tFs = tFits.length ? Math.min(...tFits.map((f) => f.fs)) : 54;
  const tLines = tFits.flatMap((f) => f.lines);
  const tLineH = Math.round((tFs * 72) / 54);
  const eyeH = kFit ? kFit.lines.length * kFit.fs * 1.35 : 0;
  const headH = Math.round(26 + eyeH + tLines.length * (6 + tLineH) + 24);

  // 左卡:方块阵(列×行)+ 结果 + 两个乘数 + 底注
  const pitch = Math.min(80, 160 / C, 237 / R);
  const cell = pitch * 0.825;
  const gridW = (C - 1) * pitch + cell;
  const gridH = (R - 1) * pitch + cell;
  const gridY = 72;
  const resX = 26 + gridW + 14;
  const resW = MG_CW - 19 - resX;
  let nFs = 112;
  const nStr = resNum ? resNum.fmt(resNum.num) : resRaw;
  if (!resNum) nFs = 60;
  while (nFs > 40 && mgW(nStr, nFs, -0.03 * nFs) > resW * MG_SAFE) nFs -= 2;
  const uFit = resUnit ? mgFitS(resUnit, resW, 26, 20, 22, 18) : null;
  const resH = resRaw ? 30 + nFs * 0.95 + (uFit ? 4 + uFit.lines.length * uFit.fs * 1.25 : 0) : 0;
  const resY = gridY + Math.max(0, (gridH - resH) / 2 + 9);
  const axisTxt = C > 1 ? (() => {
    const lab = f1 ? (f1.t2 || f1.t1) : "";
    const full = `${lab} ×${C}`.trim();
    return mgW(full, 15) <= Math.max(gridW, resX - 26) ? full : `×${C}`;
  })() : "";
  const mRow = (f: { b: string; t1: string; t2: string } | null) => {
    if (!f) return null;
    const bW = Math.max(58, mgW(f.b, 40, -0.02 * 40) + 4);
    const avail = MG_CW - 52 - bW - 12;
    const one = mgW(f.t1, 21) + 4 + mgW(f.t2, 17) <= avail * MG_SAFE;
    const l1 = one ? [f.t1] : mgGreedy(Array.from(f.t1), mgId, (l) => mgW(l.join(""), 21), avail * MG_SAFE).map((l) => l.join(""));
    const l2 = one || !f.t2 ? [] : mgGreedy(Array.from(f.t2), mgId, (l) => mgW(l.join(""), 17), avail * MG_SAFE).map((l) => l.join(""));
    const h = one ? 48 : Math.max(48, l1.length * 27 + l2.length * 24);
    return { ...f, bW, one, l1, l2, h };
  };
  const m1 = mRow(f1);
  const m2 = mRow(f2x);
  const m1Y = Math.max(gridY + gridH, resY + resH) + 30;
  const m2Y = m1Y + (m1 ? m1.h + 10 : 0);
  const mEnd = m2Y + (m2 ? m2.h : 0);
  const cap = String(gridCaption ?? "").trim();
  const footLines = cap ? mgGreedy(Array.from(cap), mgId, (l) => mgW(l.join(""), 18), (MG_CW - 52) * MG_SAFE).map((l) => l.join("")) : [];
  const footH = footLines.length * 18 * 1.6;
  const leftNeed = Math.ceil(mEnd + (footLines.length ? 56 + 35 + footH : 0) + 26);

  // 右卡:大数字 + 对照条 + 正文
  const sv = String(statVal ?? "").trim();
  const su = String(statUnit ?? "").trim();
  let bigFs = 168;
  while (bigFs > 64 && mgW(sv, bigFs, -0.05 * bigFs) + (su ? 4 + mgW(su, (bigFs * 52) / 168) : 0) > (MG_CW - 48) * MG_SAFE) bigFs -= 4;
  const bigY = 58;
  const bigH = sv ? bigFs : 0;
  const barY = bigY + bigH + (sv ? 54 : 0);
  const bodyY = bars ? barY + 124 : barY;
  const bodyW = (MG_CW - 48) * MG_SAFE;
  const tokW = (x: MgTok) => mgW(x.s, x.kind === "d" ? 19 : 22) * (x.kind === "k" ? 1.05 : 1);
  const bodyLines: MgTok[][] = [];
  {
    let cur: MgTok[] = [];
    let w = 0;
    toks.forEach((x) => {
      const tw = tokW(x);
      if (cur.length && w + tw > bodyW && !MG_NO_HEAD.test(x.s[0])) {
        bodyLines.push(cur);
        cur = [];
        w = 0;
        if (!x.s.trim()) return;
      }
      cur.push(x);
      w += tw;
    });
    if (cur.length) bodyLines.push(cur);
  }
  const bodyLH = 22 * 1.62;
  const rightNeed = Math.ceil(bodyY + bodyLines.length * bodyLH + 26);
  const cardH = Math.max(leftNeed, rightNeed);
  const cardY = headH + 56;
  const cardLX = MG_INSET;
  const cardRX = flank ? W - MG_INSET - MG_CW : MG_INSET + MG_CW + MG_GAP;
  const H = cardY + cardH;

  const frameW =
    side === "left" ? (SW - MG_MARGIN - 120 - ox) / s : side === "right" ? (SW - 120 + ox - MG_MARGIN) / s : (SW - 2 * MG_MARGIN - 2 * Math.abs(ox)) / s;
  const faceW = vertical || onStage || flank ? Infinity : MG_FACE_W;
  const faceH = vHalf ? 700 - 96 : Infinity;
  const frameH = vHalf ? (1920 - 2 * MG_MARGIN) / s : (SH - 2 * MG_MARGIN - 2 * Math.abs(oy)) / s;
  const fit = Math.min(1, Math.min(faceW, frameW) / W, Math.min(faceH, frameH) / H);
  // 竖版半让档从上沿往下放大;快出下边时整块上移(scale=1 时恒为 96)
  const vTop = Math.round(Math.min(96, 1920 - MG_MARGIN - oy - H * fit * s));
  const anchorFix: CSSProperties =
    side === "right"
      ? { transformOrigin: vHalf ? "100% 0" : "100% 50%" } // 右锚从右边缘缩放:拉大只往左长
      : vHalf
        ? { transformOrigin: side === "left" ? "0 0" : "50% 0" }
        : {};
  if (vHalf) anchorFix.top = vTop;

  // ── 动画 ──
  const out = fin ? mgIn(mgProg(t, OUT, MG_EXIT / spd)) : 0;
  const tf = (o: number, tx = 0, ty = 0, sc?: number): CSSProperties => ({
    opacity: f3(o),
    transform: `translate(${f2(tx)}px,${f2(ty)}px)${sc != null ? ` scale(${f3(sc)})` : ""}`,
  });
  const pP = mgOut5(mgProg(tAt(T0), T0, 0.7));
  const pE = mgOut(mgProg(tAt(T0), T0 + 0.15, 0.5));
  const dotS = 1 + 0.35 * Math.max(0, Math.sin(tAt(T0) * 3.0)) * (tAt(T0) > T0 + 0.6 ? 1 : 0);
  const pL = mgOut5(mgProg(tAt(T1), T1, 0.8));
  const pR = mgOut5(mgProg(tAt(T3), T3, 0.8));
  const card = (x: number, p: number, edgeAt: number, labAt: number, an: number, lab: string, kids: ReactNode) => (
    <div
      data-fx-role="group"
      style={{
        position: "absolute", left: x, top: cardY, width: MG_CW, height: cardH, borderRadius: 22, boxSizing: "border-box",
        overflow: bare ? "visible" : "hidden",
        ...(bare ? null : { background: "linear-gradient(160deg, rgba(18,19,25,0.90), rgba(12,12,16,0.86))", border: "1px solid rgba(255,255,255,0.09)" }),
        ...tf(p, 0, (1 - p) * 60),
      }}
    >
      <div style={{ position: "absolute", left: 0, top: 0, width: "100%", height: 3, background: grad, transformOrigin: "left", transform: `scaleX(${f3(mgOut(mgProg(tAt(an), edgeAt, 0.9)))})` }} />
      <div style={{ position: "absolute", inset: 0, filter: bare ? BARE_SHADOW : undefined }}>
        {lab && (
          <div style={{ position: "absolute", left: 26, top: 24, fontFamily: MG_MONO, letterSpacing: "0.18em", fontSize: 15, color: dim(0.55), whiteSpace: "nowrap", opacity: f3(mgOut(mgProg(tAt(an), labAt, 0.4))) }}>
            {lab}
          </div>
        )}
        {kids}
      </div>
    </div>
  );

  // 标题行
  let hotIdx = 0;
  const titleNode = tLines.map((line, li) => {
    const p = mgOut5(mgProg(tAt(T0), T0 + 0.25 + li * 0.2, 0.65));
    const groups: { acc: boolean; cs: string[] }[] = [];
    line.forEach((x) => {
      const g = groups[groups.length - 1];
      if (g && g.acc === x.acc) g.cs.push(x.c);
      else groups.push({ acc: x.acc, cs: [x.c] });
    });
    const k = tFs / 54;
    return (
      <div key={li} style={{ position: "relative", overflow: "hidden", height: tLineH, marginTop: 6 }}>
        <span style={{ display: "block", fontSize: tFs, fontWeight: 700, lineHeight: `${tLineH}px`, letterSpacing: "0.02em", whiteSpace: "pre", transform: `translateY(${f2((1 - p) * (tLineH + 4))}px)` }}>
          {groups.map((g, gi) => {
            if (!g.acc)
              return g.cs.map((c, ci) =>
                c === "×" ? <span key={`${gi}-${ci}`} style={{ color: mgRgba(acc, 1), fontWeight: 400, margin: `0 ${f2(6 * k)}px` }}>×</span> : <span key={`${gi}-${ci}`}>{c}</span>,
              );
            const h0 = T0 + 0.95 + hotIdx++ * 0.2;
            const pH = mgProg(tAt(T0), h0, 0.55);
            const pop = Math.sin(mgCl((tAt(T0) - h0 - 0.2) / 0.35) * Math.PI) * 0.08;
            return (
              <span key={gi} style={{ position: "relative", display: "inline-block", padding: `0 ${f2(8 * k)}px`, margin: `0 ${f2(2 * k)}px`, transform: `scale(${f3(1 + pop)})` }}>
                <span style={{ position: "absolute", left: 0, top: 10 * k, bottom: 8 * k, width: "100%", borderRadius: 8, background: grad, transformOrigin: "left center", transform: `scaleX(${f3(mgOut5(pH))})` }} />
                <span style={{ position: "relative", color: pH > 0.35 ? "#1A1209" : `rgb(${INK})` }}>{g.cs.join("")}</span>
              </span>
            );
          })}
        </span>
      </div>
    );
  });

  // 方块阵
  const idleOn = t > T1 + 3.8 * kq && t < T2 + 0.6;
  const squares: ReactNode[] = [];
  for (let r = 0; r < R; r++)
    for (let c = 0; c < C; c++) {
      const start = r === 0 && c === 0 ? T1 + 0.5 * kq : r === 0 ? T1 + 1.5 * kq + (c - 1) * 0.1 * kq : T1 + 3.0 * kq + ((r - 1) * 0.32 + c * 0.12) * kq;
      const p = mgProg(tAt(start), start, 0.55);
      const sp = mgSpring(p);
      const d = (40 * pitch) / 80;
      const dy = r > 0 ? (1 - mgOut(p)) * -d : 0;
      const dx = c > 0 && r === 0 ? (1 - mgOut(p)) * -d : 0;
      const pf = mgOut(mgProg(tAt(T2), T2 + (r + c) * 0.09, 0.45));
      const breathe = tAt(T2) > T2 + 1.0 ? 0.12 * Math.sin(tAt(T2) * 2.2 - (r * 0.9 + c * 0.6)) : 0;
      const idle = idleOn ? 0.5 + 0.5 * Math.sin(tAt(T1) * 3.2 - (r + c) * 0.8) : 0;
      const rad = (10 * cell) / 66;
      squares.push(
        <div
          key={`${r}-${c}`}
          style={{
            position: "absolute", left: c * pitch, top: r * pitch, width: cell, height: cell, boxSizing: "border-box", borderRadius: rad,
            border: `1.5px solid ${mgRgba(acc, 0.75)}`, background: mgRgba(acc, 0.1),
            boxShadow: idle > 0 ? `0 0 ${f2(14 * idle)}px ${mgRgba(acc, f3(0.35 * idle))}` : undefined,
            opacity: f3(mgCl(p * 3)), transform: `translate(${f2(dx)}px,${f2(dy)}px) scale(${f3(0.4 + 0.6 * sp)})`,
          }}
        >
          <i style={{ position: "absolute", inset: 0, borderRadius: Math.max(0, rad - 2), background: `linear-gradient(135deg, ${mgRgba(acc, 1)}, ${mgRgba(acc2, 1)})`, opacity: f3(mgCl(pf * (0.88 + breathe))) }} />
        </div>,
      );
    }

  const pAx = mgOut(mgProg(tAt(T1), T1 + 1.5 * kq, 0.6));
  const multNode = (m: NonNullable<ReturnType<typeof mRow>>, y: number, at: number) => {
    const p = mgOut5(mgProg(tAt(at), at, 0.6));
    const glow = 18 * Math.sin(mgProg(tAt(at), at, 0.9) * Math.PI);
    return (
      <div style={{ position: "absolute", left: 26, top: y, width: MG_CW - 52, display: "flex", alignItems: "baseline", gap: 12, ...tf(p, (1 - p) * -24, 0) }}>
        <b style={{ flex: "none", width: m.bW, fontFamily: MG_NUM, fontSize: 40, fontWeight: 800, color: mgRgba(acc, 1), letterSpacing: "-0.02em", lineHeight: 1.2, textShadow: glow > 0.05 ? `0 0 ${f2(glow)}px ${mgRgba(acc, 0.8)}` : undefined }}>
          {m.b}
        </b>
        {m.one ? (
          <span style={{ whiteSpace: "nowrap" }}>
            <span style={{ fontSize: 21, fontWeight: 600 }}>{m.t1}</span>
            {m.t2 && <span style={{ fontSize: 17, color: dim(0.6), marginLeft: 4 }}>{m.t2}</span>}
          </span>
        ) : (
          <div>
            {m.l1.map((l, i) => <div key={`a${i}`} style={{ fontSize: 21, fontWeight: 600, lineHeight: "27px", whiteSpace: "pre" }}>{l}</div>)}
            {m.l2.map((l, i) => <div key={`b${i}`} style={{ fontSize: 17, lineHeight: "24px", color: dim(0.6), whiteSpace: "pre" }}>{l}</div>)}
          </div>
        )}
      </div>
    );
  };

  // 结果 = N
  const pr = mgProg(tAt(T2), T2, 0.7);
  const pEq = mgOut(mgProg(tAt(T2), T2, 0.35));
  const n0 = resNum && resNum.num >= 1 ? 1 : 0; // 参考作品从 1 跳到 N
  const nShow = resNum ? resNum.fmt(n0 + (resNum.num - n0) * mgInOut(mgProg(tAt(T2), T2 + 0.05, 0.55))) : resRaw;
  const pN = mgSpring(mgProg(tAt(T2), T2 + 0.1, 0.7));
  const pU = mgOut(mgProg(tAt(T2), T2 + 0.4, 0.45));
  const footTop = cardH - 26 - footH;

  // 右卡
  const pc = mgOut5(mgProg(tAt(T3), T3 + 0.25, 1.25));
  const pB = mgSpring(mgProg(tAt(T3), T3 + 0.2, 0.8));
  const pBu = mgOut(mgProg(tAt(T3), T3 + 1.2, 0.4));
  const nTok = toks.length;
  const stag = fin ? Math.min(0.055, Math.max(0.015, (OUT - T4 - 0.8) / Math.max(1, nTok))) : 0.055;
  let wi = 0;

  return (
    <div
      className={`hud mgx hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...anchorFix }}
    >
      {/* 外框按缩放后的版面占位,锚点不随动画漂 */}
      <div style={{ position: "relative", width: W * fit, height: H * fit, flex: "none" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "0 0", transform: fit < 1 ? `scale(${f3(fit)})` : undefined }}>
          <div
            style={{
              position: "absolute", inset: 0, color: `rgb(${INK})`, fontFamily: MG_FONT, WebkitFontSmoothing: "antialiased",
              opacity: f3(1 - out), transform: `translateX(${f2(out * 40)}px)`, filter: out > 0 ? `blur(${f2(out * 6)}px)` : undefined,
            }}
          >
            {/* 标题区 */}
            {!bare && (
              <div
                style={{
                  position: "absolute", left: 0, top: 0, width: headW - 2, height: headH, borderRadius: 22, boxSizing: "border-box",
                  background: "linear-gradient(135deg, rgba(14,15,20,0.86), rgba(20,18,16,0.78))", border: "1px solid rgba(255,255,255,0.08)",
                  transformOrigin: "left center", opacity: f3(pP), transform: `scaleX(${f3(0.86 + 0.14 * pP)})`,
                }}
              />
            )}
            <div data-fx-role="label" style={{ position: "absolute", left: MG_INSET, top: 26, width: contentW, filter: bare ? BARE_SHADOW : undefined }}>
              {kFit && (
                <div style={{ display: "flex", alignItems: "center", gap: 12, fontFamily: MG_MONO, letterSpacing: "0.18em", fontSize: kFit.fs, color: mgRgba(acc, 1), lineHeight: 1.35, ...tf(pE, (1 - pE) * -16, 0) }}>
                  <span style={{ flex: "none", width: 8, height: 8, borderRadius: "50%", background: mgRgba(acc, 1), transform: `scale(${f3(dotS)})` }} />
                  <span data-small-text="kicker">
                    {kFit.lines.map((l, i) => <div key={i} style={{ whiteSpace: "pre" }}>{l}</div>)}
                  </span>
                </div>
              )}
              {titleNode}
            </div>

            {/* 左卡:方块阵 */}
            {card(cardLX, pL, T1 + 0.2, T1 + 0.3, T1, C > 1 || R > 1 ? `${C} × ${R}` : "", (
              <>
                {axisTxt && (
                  <>
                    <div style={{ position: "absolute", left: 26, top: 46, width: gridW, textAlign: "center", fontSize: 15, color: mgRgba(acc, 1), whiteSpace: "nowrap", ...tf(pAx, 0, (1 - pAx) * 6) }}>
                      <span style={{ display: "inline-block", minWidth: "100%" }}>{axisTxt}</span>
                    </div>
                    <div style={{ position: "absolute", left: 26, top: 66, width: gridW, height: 1, background: mgRgba(acc, 0.5), transformOrigin: "left", transform: `scaleX(${f3(pAx)})`, opacity: f3(pAx) }} />
                  </>
                )}
                <div style={{ position: "absolute", left: 26, top: gridY, width: gridW, height: gridH }}>{squares}</div>
                {resRaw && (
                  <div data-fx-role="reading" style={{ position: "absolute", left: resX, top: resY, width: resW }}>
                    <div style={{ fontSize: 30, lineHeight: 1, fontWeight: 300, color: dim(0.6), ...tf(pEq, (1 - pEq) * -12, 0) }}>=</div>
                    <div
                      style={{
                        fontFamily: MG_NUM, fontSize: nFs, lineHeight: 0.95, fontWeight: 800, color: mgRgba(acc, 1), letterSpacing: "-0.03em", whiteSpace: "nowrap",
                        transformOrigin: "left bottom", textShadow: tAt(T2) > T2 + 0.7 ? `0 0 ${f2(16 + 8 * Math.sin(tAt(T2) * 2.2))}px ${mgRgba(acc2, 0.45)}` : undefined,
                        ...tf(mgCl(pr * 2.5), 0, (1 - mgOut(pr)) * 20, 0.7 + 0.3 * pN),
                      }}
                    >
                      {nShow}
                    </div>
                    {uFit && (
                      <div style={{ marginTop: 4, fontSize: uFit.fs, lineHeight: 1.25, fontWeight: 700, ...tf(pU, 0, (1 - pU) * 10) }}>
                        {uFit.lines.map((l, i) => <div key={i} style={{ whiteSpace: "pre" }}>{l}</div>)}
                      </div>
                    )}
                  </div>
                )}
                {m1 && multNode(m1, m1Y, T1 + 1.5 * kq)}
                {m2 && multNode(m2, m2Y, T1 + 3.0 * kq)}
                {footLines.length > 0 && (
                  <>
                    <div style={{ position: "absolute", left: 26, right: 26, top: footTop - 35, height: 1, background: "rgba(255,255,255,0.14)", transformOrigin: "left", transform: `scaleX(${f3(mgOut(mgProg(tAt(T2), T2 + 0.8, 0.7)))})` }} />
                    <div data-small-text="gridCaption" style={{ position: "absolute", left: 26, right: 26, top: footTop, fontSize: 18, lineHeight: 1.6, color: dim(0.72, 0.9), ...tf(mgOut(mgProg(tAt(T2), T2 + 1.0, 0.6)), 0, (1 - mgOut(mgProg(tAt(T2), T2 + 1.0, 0.6))) * 12) }}>
                      {footLines.map((l, i) => <div key={i} style={{ whiteSpace: "pre" }}>{l}</div>)}
                    </div>
                  </>
                )}
              </>
            ))}

            {/* 右卡:大数字 + 对照条 + 正文 */}
            {card(cardRX, pR, T3 + 0.2, T3 + 0.3, T3, sv ? "KEY FIGURE" : "", (
              <>
                {!bare && sv && (
                  <div
                    style={{
                      position: "absolute", left: -30, top: 30, width: 300, height: 200, borderRadius: "50%",
                      background: `radial-gradient(closest-side, ${mgRgba(acc2, 0.3)}, ${mgRgba(acc2, 0)})`,
                      opacity: f3(mgOut(mgProg(tAt(T3), T3 + 0.8, 1.0)) * (0.75 + 0.25 * Math.sin(tAt(T3) * 1.8))),
                    }}
                  />
                )}
                {sv && (
                  <div data-fx-role="reading" style={{ position: "absolute", left: 22, top: bigY, display: "flex", alignItems: "flex-start", transformOrigin: "left top", ...tf(mgProg(tAt(T3), T3 + 0.2, 0.3), 0, 0, 0.82 + 0.18 * pB) }}>
                    <span style={{ fontFamily: MG_NUM, fontSize: bigFs, lineHeight: 1, fontWeight: 800, letterSpacing: "-0.05em", color: "#FFF6E6", whiteSpace: "nowrap" }}>
                      {statNum ? `${statNum.pre}${statNum.fmt(statNum.num * pc)}${statNum.post}` : sv}
                    </span>
                    {su && (
                      <span style={{ fontFamily: MG_NUM, fontSize: (bigFs * 52) / 168, fontWeight: 700, color: mgRgba(acc, 1), marginTop: (bigFs * 22) / 168, marginLeft: 4, whiteSpace: "nowrap", ...tf(pBu, 0, (1 - pBu) * -14) }}>
                        {su}
                      </span>
                    )}
                  </div>
                )}
                {bars &&
                  bars.map((b, j) => {
                    const pa = mgOut(mgProg(tAt(T4), T4 + j * 0.2, 0.45));
                    const fw = b.w * mgOut5(mgProg(tAt(T4), T4 + 0.15 + j * 0.2, 0.9 + j * 0.1));
                    return (
                      <div key={j} style={{ position: "absolute", left: 26, top: barY + j * 54, width: MG_CW - 52, ...tf(pa, 0, (1 - pa) * 10) }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 17, color: dim(0.7, 0.9), marginBottom: 7, lineHeight: 1.3 }}>
                          <span>{b.label}</span>
                          <em style={{ fontStyle: "normal", fontWeight: 700, fontFamily: MG_NUM, color: j === 1 ? mgRgba(acc, 1) : `rgb(${INK})` }}>{b.text}</em>
                        </div>
                        <div style={{ height: 10, borderRadius: 5, background: `rgba(255,255,255,${bare ? 0.2 : 0.09})`, position: "relative", overflow: "hidden" }}>
                          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 5, width: `${f2(fw)}%`, background: j === 1 ? grad : `rgba(${INK},0.55)` }} />
                        </div>
                      </div>
                    );
                  })}
                {bodyLines.length > 0 && (
                  <div data-fx-role="label" style={{ position: "absolute", left: 26, top: bodyY, width: MG_CW - 48, fontSize: 22, lineHeight: `${bodyLH}px`, color: dim(0.9, 0.92) }}>
                    {bodyLines.map((line, li) => (
                      <div key={li} style={{ height: bodyLH, whiteSpace: "nowrap" }}>
                        {line.map((w, j) => {
                          const k = wi++;
                          const p = mgOut(mgProg(tAt(T4), T4 + 0.1 + k * stag, 0.42));
                          const sc = w.kind === "k" ? 1 + 0.18 * Math.sin(mgCl((tAt(T4) - (T4 + 0.3 + k * stag)) / 0.4) * Math.PI) : undefined;
                          return (
                            <span
                              key={j}
                              style={{
                                display: "inline-block", whiteSpace: "pre",
                                ...(w.kind === "k" ? { color: mgRgba(acc, 1), fontWeight: 800 } : w.kind === "d" ? { color: dim(0.55, 0.85), fontSize: 19 } : null),
                                ...tf(p, 0, (1 - p) * 14, sc),
                              }}
                            >
                              {w.s}
                            </span>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}


/** 醒目=垫底板/无底板时换成 MultiplyGridPlate(逐帧动画版);其余情况原卡原样 */
function MultiplyGrid(props: EffectProps<MultiplyGridParams>) {
  return useEmph() === "plate" ? <MultiplyGridPlate {...props} /> : <MultiplyGridClassic {...props} />;
}

export const multiplyGridDef: EffectDef<MultiplyGridParams> = {
  id: "multiply-grid",
  vTier: "half",
  name: "MultiplyGrid",
  description: "乘法成本 · 方块阵 列×行,两个乘数是相乘不是相加",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    kicker: "MULTIPLY · 眉题写英文",
    title: "两个因素叠在一起\n是*相乘*,不是相加",
    gridCols: 2,
    gridRows: 3,
    result: "= 6 倍",
    factor1: "因素一 2 倍",
    factor2: "× 因素二 3 倍",
    gridCaption: "一句话说明为什么相乘比相加狠",
    statVal: "54",
    statUnit: "%",
    statText: "补一个数字佐证:*27%* 的量,吃掉了 *54%* 的成本",
    times: "0.3|1.4|2.8|4.4|5.6",
    accent: "blue",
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
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
      ],
    },
    { key: "kicker", label: "眉题(EN 等宽)", type: "text" },
    { key: "title", label: "标题(\\n 分行,*星号*=强调色)", type: "textarea", rows: 2 },
    { key: "gridCols", label: "方块列数", type: "range", min: 1, max: 6, step: 1 },
    { key: "gridRows", label: "方块行数", type: "range", min: 1, max: 6, step: 1 },
    { key: "result", label: "结果行(强调色)", type: "text" },
    { key: "factor1", label: "乘数一", type: "text" },
    { key: "factor2", label: "乘数二", type: "text" },
    { key: "gridCaption", label: "左卡小字", type: "text" },
    { key: "statVal", label: "右卡大数字", type: "text" },
    { key: "statUnit", label: "右卡角标", type: "text" },
    { key: "statText", label: "右卡正文(*星号*=加粗)", type: "textarea", rows: 3 },
    { key: "times", label: "5 拍秒数(标题|方块|结果|大数|正文)", type: "text" },
    { key: "accent", label: "强调色(方块/大数字)", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: MultiplyGrid,
};

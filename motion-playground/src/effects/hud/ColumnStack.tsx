import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { stageSize, useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_SWATCH,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface ColumnStackParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  /** 顶部 EN 等宽 kicker */
  kicker: string;
  /** 标题,\n 分行,*星号包住*的段变强调色 */
  title: string;
  /** 柱子根数 */
  rounds: number;
  /** 增长曲线指数,1=线性,越大越"后程发力" */
  pow: number;
  /** 顶部薄盖层图例(常量部分) */
  legendA: string;
  /** 底部厚底层图例(逐轮长高部分,颜色跟强调色) */
  legendB: string;
  /** 横轴刻度,| 分隔,首/中/尾均匀铺开 */
  ticks: string;
  foot: string;
  /** 4 拍点亮秒数(距卡片开始,| 分隔):标题|柱阵|图例|底注 */
  times: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

const BEAT_FALLBACK = [0.3, 1.2, 3.4, 5.4];
const BODY_MIN = 6;
const BODY_MAX = 86;

/**
 * 逐轮堆叠柱(历史重付):每根柱=薄盖层(这轮的新增)+厚底层(逐轮长高的历史),
 * 从左到右依次升起,一眼看出"底越垫越厚,新东西只有薄薄一层"。
 */
function ColumnStackClassic({ params, playToken }: EffectProps<ColumnStackParams>) {
  const {
    position, kicker, title, rounds, pow, legendA, legendB,
    ticks, foot, times, accent,
  } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as any, playToken);

  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const on = (i: number) => elapsed >= (Number.isFinite(ts[i]) ? ts[i] : BEAT_FALLBACK[i]);

  const lines = title.split("\n").map((ln) =>
    ln.split("*").map((seg, i) => ({ seg, acc: i % 2 === 1 })),
  );

  const n = Math.max(3, Math.min(20, Math.round(rounds)));
  const heights = Array.from({ length: n }, (_, i) => {
    const t = n <= 1 ? 1 : i / (n - 1);
    return BODY_MIN + (BODY_MAX - BODY_MIN) * Math.pow(t, pow);
  });
  const tickList = ticks.split("|").map((s) => s.trim()).filter(Boolean);

  return (
    <div
      className={`hud cst hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
      }}
    >
      <div className="cst-board">
        {kicker && (
          <div className="cst-kicker">
            <i />
            <span data-small-text="kicker">{kicker}</span>
          </div>
        )}
        <div data-fx-role="label" className={`cst-title ${on(0) ? "is-on" : ""}`}>
          {lines.map((lsegs, li) => (
            <div className="cst-title-line" key={li} style={{ transitionDelay: `${li * 160}ms` }}>
              {lsegs.map((s, si) =>
                s.acc ? <em key={si}>{s.seg}</em> : <span key={si}>{s.seg}</span>,
              )}
            </div>
          ))}
        </div>

        <div data-fx-role="group" className="cst-card">
          <div className={`cst-legend ${on(2) ? "is-on" : ""}`}>
            <span><i className="cst-sw cst-swA" />{legendA}</span>
            <span><i className="cst-sw cst-swB" />{legendB}</span>
          </div>

          <div className={`cst-cols ${on(1) ? "is-on" : ""}`}>
            {heights.map((h, i) => (
              <div className="cst-col" key={i}>
                <i data-fx-role="label" className="cst-cap" style={{ transitionDelay: `${i * 90 + 300}ms` }} />
                <i
                  data-fx-role="bar" className="cst-body"
                  style={{ height: `${h}%`, transitionDelay: `${i * 90}ms` }}
                />
              </div>
            ))}
          </div>

          <div className={`cst-ticks ${on(1) ? "is-on" : ""}`}>
            {tickList.map((t, i) => (
              <span key={i}>{t}</span>
            ))}
          </div>
        </div>

        <div data-fx-role="label" className={`cst-foot ${on(3) ? "is-on" : ""}`} data-small-text="foot">{foot}</div>
      </div>
    </div>
  );
}

/* ── 精修版「逐轮堆叠柱」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   深色底板从外侧滑入、自上而下揭开,顶边强调色细线拉出 → 眉题上浮 → 标题逐行遮罩上升,*强调段*下的色块从左划出
   → 底线拉出 → 柱子从左到右依次带回弹长出(下段=逐根变厚的累积段),薄盖层随后「落」在顶上 → 刻度跟着柱子亮起
   → 图例两项从左滑入 → 分隔线拉出、底注上浮。停留:一道亮光沿每根累积段自下而上扫过,之后变成低强度循环;
   底板角落光晕、强调色块轻呼吸。退场:最后 0.5s 柱子从右往左下沉淡出、底板往外淡出。
   通用化:原作「这一期」的字(眉题、标题、图例、刻度、底注、根数、曲线)全部来自卡片已有参数;底注里 *星号* 段变强调色。
   横版居中会压脸 → 整块挂到人脸下方,改成左文右图的横排。全部画面是 t 的纯函数;只用行内样式 */
const CS_Z = 1.2; // 参考作品整体放大 1.2 倍:最小字 15→18px,标题 37→44px
const CS = {
  W: 406, // 参考作品底板宽
  pad: 28,
  ebFs: 15, ebLH: 20,
  tFs: 37, tMin: 44 / CS_Z,
  smFs: 15, // 图例 / 底注 / 刻度(=18px)
  legLH: 21, footLH: 23,
  NEWH: 9, // 薄盖层高
  MAXH: 318, // 最高那根累积段
  HEAD: 33, // 图表顶部留白
  BW: 20, // 参考作品柱宽(12 根时)
  OUT: 0.5, // 最后 0.5s 收走
};
const CS_FACE_X = 700; // 横版人脸线:左卡右缘 / 右卡左缘(对称)不越过
const CS_MARGIN = 48; // 不出画留边 / 竖版左右留边
const CS_LOW_TOP = 712; // 横版居中:挂到人脸下方,上沿 y712
const CS_LOW_BOTTOM = 1040;
const CS_LOW_W = 1300; // 人脸下方那条带的版宽
const CS_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

const csCl = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const csProg = (t: number, a: number, d: number) => (t <= a ? 0 : t >= a + d ? 1 : csCl((t - a) / d)); // 先比端点:没有 __end 时退场时刻是 Infinity,不出 NaN
const csOC = (p: number) => 1 - Math.pow(1 - p, 3);
const csOQ = (p: number) => 1 - Math.pow(1 - p, 5);
const csOB = (p: number) => {
  const c = 1.5;
  const q = p - 1;
  return 1 + (c + 1) * q * q * q + c * q * q;
};
const csIC = (p: number) => p * p * p;

/* ── 排版:先加宽(到安全区)→ 换行(每行最多拆两行,自然断开)→ 缩字号(有下限)→ 下限多行兜底 ── */
type CsChar = { c: string; key: boolean };
const csIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const csEm = (c: string) => ((c.codePointAt(0) ?? 0) >= 0x2e80 ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const csW = (cs: CsChar[], fs: number, ls = 0) => cs.reduce((w, ch) => w + (csEm(ch.c) + ls) * fs, 0);
const CS_NOHEAD = /[，。、！？：；,.!?:;）)」』》”’·…%]/; // 不放行首
const CS_SOFT = /[\s·，、。；：！？,;:!?）)」』》]/; // 在它后面断最自然
const csTrim = (cs: CsChar[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a].c === " ") a++;
  while (b > a && cs[b - 1].c === " ") b--;
  return cs.slice(a, b);
};
/** *星号* 段 → key */
function csParse(s: string): CsChar[] {
  const out: CsChar[] = [];
  s.split("*").forEach((seg, i) => Array.from(seg).forEach((c) => out.push({ c, key: i % 2 === 1 })));
  return out;
}
/** 拆两行:不拆英文单词、行首不放标点、尽量不拆强调段,标点/空格后、强调段边上优先,挑最均衡的位置 */
function csSplit2(cs: CsChar[]): [CsChar[], CsChar[]] | null {
  const w = cs.map((ch) => csEm(ch.c));
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    if (csIsWord(a.c) && csIsWord(b.c)) continue;
    if (CS_NOHEAD.test(b.c)) continue;
    const cost = Math.max(acc, total - acc) * (CS_SOFT.test(a.c) ? 0.7 : 1) * (a.key && b.key ? 1.25 : a.key !== b.key ? 0.9 : 1);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  if (!best) return null;
  const l1 = csTrim(cs.slice(0, best.at));
  const l2 = csTrim(cs.slice(best.at));
  return l1.length && l2.length ? [l1, l2] : null;
}
/** 兜底:按宽度贪心折行(英文单词、强调段整个挪,标点跟着上一行) */
function csGreedy(cs: CsChar[], fs: number, ls: number, maxW: number) {
  const lines: CsChar[][] = [];
  let cur: CsChar[] = [];
  let i = 0;
  while (i < cs.length) {
    let j = i + 1;
    if (csIsWord(cs[i].c)) while (j < cs.length && csIsWord(cs[j].c)) j++;
    else if (cs[i].key) {
      let k = j;
      while (k < cs.length && cs[k].key) k++;
      if (csW(cs.slice(i, k), fs, ls) <= maxW) j = k; // 强调段整段挪,放得下就不拆
    }
    while (j < cs.length && CS_NOHEAD.test(cs[j].c)) j++;
    const u = cs.slice(i, j);
    if (cur.length && csW([...cur, ...u], fs, ls) > maxW) {
      lines.push(csTrim(cur));
      cur = csTrim(u);
    } else cur.push(...u);
    i = j;
  }
  if (cur.length) lines.push(csTrim(cur));
  return lines.filter((l) => l.length);
}
type CsFit = { fs: number; lines: CsChar[][] };
function csFit(src: CsChar[][], avail: number, base: number, min: number, ls = 0): CsFit {
  const lines0 = src.map(csTrim).filter((l) => l.length);
  const fits = (ls_: CsChar[][], fs: number) => ls_.every((l) => csW(l, fs, ls) <= avail);
  if (fits(lines0, base)) return { fs: base, lines: lines0 };
  const wrapped = lines0.flatMap((l) => (csW(l, base, ls) > avail ? csSplit2(l) ?? [l] : [l]));
  for (let fs = base; fs >= min - 1e-6; fs -= 0.5) if (fits(wrapped, fs)) return { fs, lines: wrapped };
  return { fs: min, lines: lines0.flatMap((l) => (csW(l, min, ls) > avail ? csGreedy(l, min, ls, avail) : [l])) };
}
/** 一行字按强调段切块 */
const csSegs = (l: CsChar[]) =>
  l.reduce<{ s: string; key: boolean }[]>((a, ch) => {
    const last = a[a.length - 1];
    if (last && last.key === ch.key) last.s += ch.c;
    else a.push({ s: ch.c, key: ch.key });
    return a;
  }, []);

/** 强调色 → rgb;「否定红」照参考作品用警示红 */
function csAccentRgb(accent: string): [number, number, number] {
  const hex = accent === "alert" ? "#ff3b30" : /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#5fa0fa";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const csMix = (c: [number, number, number], to: number, k: number) => c.map((v) => Math.round(v + (to - v) * k)).join(",");

/** 卡的远端边不越过离画面边 limit 的线时允许的最大宽(照 TermCard.tWidthWithin;右锚点根元素从右缘缩放) */
function csWidthWithin(SW: number, side: string, scale: number, ox: number, limit: number) {
  const s = Math.max(0.2, scale);
  return side === "right" ? (SW - 120 + ox - limit) / s : (SW - limit - 120 - ox) / s;
}

function ColumnStackPlate({ params, playToken }: EffectProps<ColumnStackParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板、内描边和角落光晕;柱子、底线、顶边色线、色块是内容保留,字靠投影托
  const { position, kicker, title, legendA, legendB, ticks, foot, times, accent } = params;
  const tp = params as ColumnStackParams & { __start?: number; __end?: number; scale?: number; __scale?: number; vTier?: string; centerOnStage?: boolean };
  const tRaw = useCardElapsed(tp, playToken);
  const spd = usePlateSpeed(); // 动画速度:times 四拍的秒数不动,各拍之后的动作/退场按它加快
  const ratio: string = useStageRatio();
  const { w: SW, h: SH } = stageSize(ratio);
  const vertical = ratio === "v";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const END = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(END);
  const t = Math.max(0, Math.min(END, tRaw));

  const onStage = tp.centerOnStage === true; // 「换卡居中」交给 hud.css 的中心缩放
  const side = onStage || position === "center" ? "center" : position === "right" ? "right" : "left";
  const low = !vertical && !onStage && side === "center"; // 横版居中会压脸:挂到人脸下方,左文右图
  const vHalf = vertical && !onStage && tp.vTier === "half"; // 竖版半让档:从 y96 往下挂,只能用到 y700
  const wide = low || vHalf; // 高度受限的两档改成左文右图的横排(竖排整体缩下来字太小)
  const s = Math.max(0.2, (Number(tp.scale) || 1) * (Number(tp.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;

  // ── 最大宽(参考作品单位):躲脸只按默认大小、默认位置算,不出画按真实大小、偏移算 ──
  const frameW = (SW - 2 * CS_MARGIN) / s; // 居中类:左右各留 48
  const maxPxAt = (x: number) =>
    side === "center"
      ? Math.min(frameW, low ? CS_LOW_W : Infinity)
      : Math.min(csWidthWithin(SW, side, vertical ? s : 1, 0, vertical ? CS_MARGIN : SW - CS_FACE_X), csWidthWithin(SW, side, s, x, CS_MARGIN));
  // 锁住版式(默认):版面按没拖动时的宽算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const limR = maxPxAt(ox) * 0.97;
  const lim0 = maxPxAt(0) * 0.97;
  const maxPx = params.reflowOnDrag ? maxPxAt(ox) : maxPxAt(0);
  const maxW = (maxPx / CS_Z) * 0.97; // 字宽是估算的,留一点余量

  // ── 文字 ──
  const titleSrc = title.split("\n").map(csParse);
  const titleNeed = Math.max(0, ...titleSrc.map((l) => csW(csTrim(l), CS.tFs, 0.01)));
  const kickSrc = [Array.from(kicker ?? "").map((c) => ({ c, key: false }))];
  const kickNeed = csW(csTrim(kickSrc[0]), CS.ebFs, 0.18) + 17;
  const n = Math.max(3, Math.min(20, Math.round(params.rounds)));
  const tickList = ticks.split("|").map((x) => x.trim()).filter(Boolean);

  // 横排(人脸下方):左栏文字、右栏图表
  const LW = wide ? Math.max(300, Math.min(440, Math.max(titleNeed, kickNeed) + 4, maxW - 56 - 40 - 300)) : 0;
  const W = wide
    ? Math.min(maxW, 56 + LW + 40 + 480)
    : Math.max(Math.min(300, maxW), Math.min(maxW, Math.max(CS.W, titleNeed + 56 + 4, kickNeed + 56)));
  const textW = wide ? LW : W - 2 * CS.pad;
  const CX = wide ? CS.pad + LW + 40 : CS.pad; // 图表左缘
  const CW = wide ? W - CX - CS.pad : W - 2 * CS.pad; // 图表宽

  const kFit = csFit(kickSrc, textW - 17, CS.ebFs, CS.ebFs, 0.18);
  const tFit = csFit(titleSrc, textW, CS.tFs, CS.tMin, 0.01);
  const legW = CW;
  const lA = csFit([csParse(legendA ?? "")], legW - 24, CS.smFs, CS.smFs);
  const lB = csFit([csParse(legendB ?? "")], legW - 24, CS.smFs, CS.smFs);
  const fFit = csFit([csParse(foot ?? "")], textW, CS.smFs, CS.smFs);

  // ── 纵向排版(参考作品:眉题 30 / 标题 60、行距 50 / 图表 196 / 图例 604 / 分隔线 666 / 底注 676 / 底 748) ──
  const pitch = (tFit.fs * 50) / 37;
  let y = wide ? 26 : 30;
  const ebTop = y;
  if (kFit.lines.length) y += kFit.lines.length * CS.ebLH + 10;
  const titleTop = y;
  y += tFit.lines.length * pitch;
  const legRows = [lA, lB].map((f, i) => ({ f, i })).filter((r) => r.f.lines.length);
  const legInline = wide && legRows.length === 2 && legRows.reduce((w, r) => w + 24 + csW(r.f.lines[0], CS.smFs), 0) + 28 <= CW && lA.lines.length === 1 && lB.lines.length === 1;
  const legH = legInline ? CS.legLH + 7 : legRows.reduce((h, r) => h + r.f.lines.length * CS.legLH + 7, 0);
  const footH = fFit.lines.length * CS.footLH;

  let chartTop: number, MAXH: number, HEAD: number, legTop: number, ruleTop: number, H: number;
  if (wide) {
    const leftBottom = fFit.lines.length ? y + 16 + 10 + footH : y;
    HEAD = 4;
    chartTop = 26;
    MAXH = Math.max(vHalf ? 200 : 130, leftBottom - (chartTop + HEAD + CS.NEWH + 2 + 46 + legH));
    legTop = chartTop + HEAD + CS.NEWH + 2 + MAXH + 46;
    ruleTop = y + 16;
    H = Math.max(leftBottom, legTop + legH) + 24;
  } else {
    HEAD = CS.HEAD;
    MAXH = CS.MAXH;
    chartTop = tFit.lines.length || kFit.lines.length ? y + 36 : 30;
    legTop = chartTop + HEAD + CS.NEWH + 2 + MAXH + 46;
    ruleTop = legTop + (legRows.length ? legH + 6 : 0);
    H = fFit.lines.length ? ruleTop + 10 + footH + 26 : legRows.length ? legTop + legH + 19 : legTop - 6;
  }
  const BASE = chartTop + HEAD + CS.NEWH + 2 + MAXH; // 柱子底线
  const footTop = ruleTop + 10;

  // 柱子:12 根时和参考作品一样(宽 20、间距 10);根数少时柱宽封顶,铺满图表宽
  const BW = Math.min(36, CW / (n + (n - 1) / 2));
  const GAP = n > 1 ? (CW - n * BW) / (n - 1) : 0;
  const pow = Math.max(0.3, Number(params.pow) || 1);
  const bars = Array.from({ length: n }, (_, i) => ({ x: i * (BW + GAP), target: MAXH * Math.pow(n <= 1 ? 1 : i / (n - 1), pow) }));
  // 刻度:首 / 中 / 尾…对到对应那根柱子下面(12 根 3 个刻度 = 第 1、6、12 根,同参考作品)
  const tickAt = tickList.map((txt, j) => {
    const bi = tickList.length === 1 ? 0 : Math.min(n - 1, Math.floor((j * (n - 1)) / (tickList.length - 1) + 1e-6));
    const w = csW(Array.from(txt).map((c) => ({ c, key: false })), CS.smFs);
    const cx = Math.max(w / 2 - 22, Math.min(CW - w / 2 + 22, bars[bi].x + BW / 2));
    return { txt, bi, cx };
  });

  // ── 尺寸落到屏幕:放不下先整体缩(躲人像只按默认大小),再防出画 ──
  const Wpx = W * CS_Z;
  const Hpx = H * CS_Z;
  const fitZ = Math.min(
    1,
    low ? (CS_LOW_BOTTOM - CS_LOW_TOP) / Hpx : 1,
    vHalf ? (700 - 96 - 8) / Hpx : 1,
    (vHalf ? SH - 96 - CS_MARGIN : SH - 2 * CS_MARGIN) / (Hpx * s),
    lockFit(params.reflowOnDrag, limR, lim0, Wpx),
  );
  const visH = Hpx * s * fitZ;
  let shiftY = 0;
  if (low) {
    const top = CS_LOW_TOP + oy;
    shiftY = top < 24 ? 24 - top : top + visH > SH - 24 ? SH - 24 - (top + visH) : 0;
  } else if (!vHalf) {
    const cy = SH / 2 + oy;
    shiftY = cy - visH / 2 < 24 ? 24 - (cy - visH / 2) : cy + visH / 2 > SH - 24 ? SH - 24 - (cy + visH / 2) : 0;
  }

  // ── 时间轴(照搬 renderAt;4 拍时刻来自 times:标题|柱阵|图例|底注) ──
  const ts = times.split("|").map((x) => parseFloat(x.trim()));
  const beat = (i: number) => (Number.isFinite(ts[i]) ? Math.max(0, ts[i]) : BEAT_FALLBACK[i]);
  const T0 = beat(0);
  const TB = beat(1);
  const TL = beat(2);
  const TF = beat(3);
  const OUT = END - CS.OUT / spd;
  const P = (a: number, o: number, d: number) => csProg(t, a + o / spd, d / spd);
  const El = (a: number, o = 0) => (t - a) * spd - o; // 卡点 a 之后动作内的流逝秒数(1 倍速计)
  const xi = fin ? csIC(csProg(t, OUT, (CS.OUT - 0.08) / spd)) : 0;
  const dir = side === "left" ? -1 : 1; // 往外的方向
  const pe = csOQ(P(0, 0, 0.55));
  const plateOp = pe * (1 - xi);
  const plateMove = (1 - pe) * 40 + xi * 36;
  const topK = csOQ(P(0, 0.05, 0.7));
  const glowOp = 0.75 + 0.25 * Math.sin(El(0) * 2.1);
  const eb = csOC(P(0, 0.08, 0.45));
  const lineStart = (k: number) => Math.max(0.12 / spd, T0 - 0.18 / spd) + (k * 0.18) / spd; // 参考作品:第 1 行 0.12、第 2 行 0.3(=强调色块)
  const pulse = El(T0) > 0.9 ? 0.06 * Math.max(0, Math.sin((El(T0) - 0.9) * 1.6)) : 0;
  const baseK = csOQ(P(TB, -0.15, 0.7));
  const stg = 0.11 * Math.min(1, 11 / Math.max(1, n - 1)); // 根数多时整体仍在约 1.2s 内长完
  const shineStg = 0.07 * Math.min(1, 11 / Math.max(1, n - 1));
  const g1 = csOC(P(TL, 0, 0.5));
  const g2 = csOC(P(TL, 0.12, 0.5));
  const frK = csOQ(P(TF, 0, 0.6));
  const fk = csOC(P(TF, 0.08, 0.55));

  const acc = csAccentRgb(accent);
  const accA = (a: number) => `rgba(${acc.join(",")},${a})`;
  const accLight = `rgb(${csMix(acc, 255, 0.25)})`;
  const accFoot = `rgb(${csMix(acc, 255, 0.3)})`;
  const histGrad = `linear-gradient(180deg, rgb(${csMix(acc, 255, 0.06)}), rgb(${csMix(acc, 0, 0.32)}))`;
  const ink = (a: number) => `rgba(244,236,234,${a})`;
  const abs: CSSProperties = { position: "absolute" };

  const barState = bars.map((b, i) => {
    const st = TB + (i * stg) / spd;
    const gp = P(st, 0, 0.6);
    const hh = Math.max(0, b.target * (gp <= 0 ? 0 : csOB(gp)));
    const qp = csOQ(P(st, 0.08, 0.4));
    const bx = fin ? csIC(csProg(t, OUT + ((n - 1 - i) * 0.012) / spd, 0.3 / spd)) : 0;
    // 扫光:先一道沿累积段自下而上的「重付」,之后低强度循环
    const sp = (El(TB, 2.1) - i * shineStg) / 1.3;
    const idleE = El(TB, 4.2); // >0 = 进入循环
    const idle = ((((idleE - i * 0.09) % 2.6) + 2.6) % 2.6) / 1.2;
    const inSweep = sp >= 0 && sp <= 1;
    const yv = inSweep ? sp : idleE > 0 && idle <= 1 ? idle : -1;
    const shine = yv >= 0 && hh > 4 ? { bottom: yv * (hh + 26) - 26, op: (idleE > 0 && !inSweep ? 0.55 : 1) * Math.sin(Math.PI * yv) } : null;
    return { ...b, st, hh, qp, bx, shine };
  });

  const rootStyle: CSSProperties = {
    ["--hud-acc" as string]: ACCENT_VAR[accent],
    ...offsetVars(params),
    opacity: 1, // 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的动作负责
    // 右锚点从右边缘缩放,拉大往左长;横版居中挂到脸下方,从上沿缩放;竖版半让档由 hud.css 改成从上沿起
    ...(side === "right" && !onStage ? { transformOrigin: "right center" } : {}),
    ...(low ? { top: CS_LOW_TOP, bottom: "auto", ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 0" } : {}),
  };
  const plateTf = low ? `translateY(${(plateMove * 0.6).toFixed(2)}px)` : `translateX(${(dir * plateMove).toFixed(2)}px)`;

  const textLine = (l: CsChar[], keyColor: string) =>
    csSegs(l).map((sg, i) => (sg.key ? <span key={i} style={{ color: keyColor }}>{sg.s}</span> : <span key={i}>{sg.s}</span>));

  return (
    <div className={`hud cstx hud-anchor hud-anchor--${side} is-in`} style={rootStyle}>
      <div style={{ position: "relative", width: Wpx * fitZ, height: Hpx * fitZ, transform: shiftY ? `translateY(${(shiftY / s).toFixed(2)}px)` : undefined }}>
        <div
          style={{
            ...abs, left: 0, top: 0, width: W, height: H, transformOrigin: "0 0", transform: `scale(${(CS_Z * fitZ).toFixed(4)})`,
            fontFamily: CS_FONT, color: "#f4ecea",
          }}
        >
          <div
            data-fx-role="group"
            style={{
              ...abs, left: 0, top: 0, width: W, height: H, borderRadius: 14, overflow: "hidden",
              background: bare ? undefined : `linear-gradient(180deg, rgba(${acc.map((v, k) => Math.round([10, 8, 10][k] + v * 0.06)).join(",")},.84), rgba(${acc.map((v, k) => Math.round([8, 6, 8][k] + v * 0.024)).join(",")},.80))`,
              boxShadow: bare ? undefined : `0 20px 60px rgba(0,0,0,.35), inset 0 0 0 1px rgba(${csMix(acc, 255, 0.45)},.14)`,
              filter: bare ? BARE_SHADOW : undefined,
              opacity: plateOp,
              transform: plateTf,
              clipPath: `inset(0 0 ${((1 - pe) * 100).toFixed(2)}% 0 round 14px)`,
            }}
          >
            {!bare && (
              <div style={{ ...abs, left: -80, top: -120, width: 420, height: 320, borderRadius: "50%", opacity: glowOp, background: `radial-gradient(closest-side, ${accA(0.22)}, ${accA(0)})` }} />
            )}
            <div style={{ ...abs, left: 0, top: 0, height: 3, width: "100%", background: `linear-gradient(90deg, rgb(${acc.join(",")}), rgb(${csMix(acc, 255, 0.3)}))`, transformOrigin: "left", transform: `scaleX(${topK.toFixed(4)})` }} />

            {/* 眉题 */}
            {kFit.lines.length > 0 && (
              <div data-small-text="kicker" style={{ ...abs, left: CS.pad, top: ebTop, width: textW, opacity: eb, transform: `translateY(${((1 - eb) * 8).toFixed(2)}px)` }}>
                {kFit.lines.map((l, i) => (
                  <div key={i} style={{ fontSize: kFit.fs, lineHeight: `${CS.ebLH}px`, letterSpacing: "0.18em", color: accLight, fontWeight: 600, whiteSpace: "nowrap" }}>
                    {i === 0 && <i style={{ display: "inline-block", width: 7, height: 7, background: `rgb(${acc.join(",")})`, borderRadius: "50%", marginRight: 10, verticalAlign: 1 }} />}
                    {i > 0 && <i style={{ display: "inline-block", width: 17 }} />}
                    {l.map((ch) => ch.c).join("")}
                  </div>
                ))}
              </div>
            )}

            {/* 标题:逐行遮罩上升,强调段下的色块从左划出 */}
            {tFit.lines.map((l, li) => {
              const st = lineStart(li);
              const a = csOQ(P(st, 0, 0.6));
              const ep = csOQ(P(st, 0, 0.55));
              const k = tFit.fs / 37;
              return (
                <div
                  key={li}
                  data-fx-role="label"
                  style={{ ...abs, left: CS.pad, top: titleTop + li * pitch, height: pitch, overflow: "hidden", whiteSpace: "nowrap", fontSize: tFit.fs, fontWeight: 700, lineHeight: `${pitch - 2}px`, letterSpacing: "0.01em" }}
                >
                  <span style={{ display: "inline-block", transform: `translateY(${((1 - a) * pitch * 1.04).toFixed(2)}px)` }}>
                    {csSegs(l).map((sg, i) =>
                      sg.key ? (
                        <span key={i} style={{ position: "relative", zIndex: 0, display: "inline-block" }}>
                          <span style={{ ...abs, left: -3, right: -3, bottom: 5 * k, height: 13 * k, background: `rgb(${acc.join(",")})`, opacity: 0.82 + pulse, transformOrigin: "left", transform: `scaleX(${ep.toFixed(4)})`, zIndex: -1, borderRadius: 2 }} />
                          <span style={{ position: "relative", color: "#fff" }}>{sg.s}</span>
                        </span>
                      ) : (
                        <span key={i}>{sg.s}</span>
                      ),
                    )}
                  </span>
                </div>
              );
            })}

            {/* 图表 */}
            <div style={{ ...abs, left: CX, top: 0, width: CW, height: H }}>
              {[0.25, 0.5, 0.75].map((f) => (
                <div key={f} style={{ ...abs, left: 0, width: CW, height: 1, top: BASE - MAXH * f - CS.NEWH, background: "rgba(255,255,255,.07)" }} />
              ))}
              <div style={{ ...abs, left: 0, top: BASE, width: CW, height: 1, background: "rgba(255,255,255,.35)", transformOrigin: "left", transform: `scaleX(${baseK.toFixed(4)})` }} />
              {barState.map((b, i) => (
                <div key={i} data-fx-role="bar" style={{ ...abs, left: b.x, top: 0, width: BW, height: BASE, opacity: 1 - b.bx, transform: `translateY(${(b.bx * 18).toFixed(2)}px)` }}>
                  <div style={{ ...abs, left: 0, bottom: 0, width: BW, height: b.hh, borderRadius: "2px 2px 0 0", background: histGrad, overflow: "hidden" }}>
                    {b.shine && (
                      <div style={{ ...abs, left: 0, width: BW, height: 26, bottom: b.shine.bottom, opacity: b.shine.op, background: "linear-gradient(180deg, rgba(255,255,255,0), rgba(255,230,220,.55), rgba(255,255,255,0))" }} />
                    )}
                  </div>
                  <div style={{ ...abs, left: 0, width: BW, height: CS.NEWH, bottom: b.hh + 2, background: "#fff3e8", borderRadius: 2, boxShadow: "0 0 10px rgba(255,240,225,.5)", opacity: b.qp, transform: `scaleX(${(0.4 + 0.6 * b.qp).toFixed(3)})` }} />
                </div>
              ))}
              {tickAt.map((tk, j) => (
                <div
                  key={j}
                  data-small-text="tick"
                  style={{ ...abs, left: tk.cx, top: BASE + 14, fontSize: CS.smFs, lineHeight: "20px", whiteSpace: "nowrap", transform: "translateX(-50%)", color: ink(bare ? 0.9 : 0.62), opacity: csOC(P(barState[tk.bi].st, 0.15, 0.4)) * 0.9 }}
                >
                  {tk.txt}
                </div>
              ))}

              {/* 图例 */}
              {legRows.map((r, k) => {
                const g = r.i === 0 ? g1 : g2;
                const top = legTop + (legInline ? 0 : legRows.slice(0, k).reduce((h, q) => h + q.f.lines.length * CS.legLH + 7, 0));
                const left = legInline && k === 1 ? 24 + csW(legRows[0].f.lines[0], CS.smFs) + 28 : 0;
                const sw: CSSProperties =
                  r.i === 0
                    ? { height: 6, background: "#fff3e8", boxShadow: "0 0 8px rgba(255,240,225,.6)" }
                    : { height: 14, background: histGrad };
                return (
                  <div key={r.i} data-small-text="legend" style={{ ...abs, left, top, opacity: g, transform: `translateX(${((1 - g) * -14).toFixed(2)}px)`, fontSize: CS.smFs, lineHeight: `${CS.legLH}px`, color: ink(bare ? 0.92 : 0.86), whiteSpace: "nowrap" }}>
                    <b style={{ ...abs, left: 0, top: (CS.legLH - (sw.height as number)) / 2, width: 14, borderRadius: 2, ...sw }} />
                    <div style={{ marginLeft: 24 }}>
                      {r.f.lines.map((l, li) => (
                        <div key={li}>{textLine(l, accFoot)}</div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 底注 */}
            {fFit.lines.length > 0 && (
              <>
                <div style={{ ...abs, left: CS.pad, top: ruleTop, width: textW, height: 1, background: "rgba(255,255,255,.12)", transformOrigin: "left", transform: `scaleX(${frK.toFixed(4)})` }} />
                <div data-small-text="foot" style={{ ...abs, left: CS.pad, top: footTop, width: textW, fontSize: CS.smFs, lineHeight: `${CS.footLH}px`, color: ink(bare ? 0.9 : 0.7), whiteSpace: "nowrap", opacity: fk, transform: `translateY(${((1 - fk) * 10).toFixed(2)}px)` }}>
                  {fFit.lines.map((l, li) => (
                    <div key={li}>{textLine(l, accFoot)}</div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}


function ColumnStack(props: EffectProps<ColumnStackParams>) {
  return useEmph() === "plate" ? <ColumnStackPlate {...props} /> : <ColumnStackClassic {...props} />;
}

export const columnStackDef: EffectDef<ColumnStackParams> = {
  id: "column-stack",
  vTier: "full",
  name: "ColumnStack",
  description: "逐轮堆叠柱 · 底层越垫越厚,新增只有薄薄一层",
  tags: ["堆叠累积", "生长描画"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    kicker: "STACK · 眉题写英文",
    title: "底下越垫越厚\n新增只有*薄薄一层*",
    rounds: 12,
    pow: 1.15,
    legendA: "每轮新增的部分",
    legendB: "一直累积下来的部分",
    ticks: "第 1 轮|第 6 轮|第 12 轮",
    foot: "脚注写这张图在说明什么",
    times: "0.3|1.2|3.4|5.4",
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
    { key: "rounds", label: "柱子根数", type: "range", min: 4, max: 20, step: 1 },
    { key: "pow", label: "增长曲线(1=线性,大=后程发力)", type: "range", min: 0.6, max: 2, step: 0.05, unit: "" },
    { key: "legendA", label: "图例·薄盖层(绿)", type: "text" },
    { key: "legendB", label: "图例·厚底层(跟强调色)", type: "text" },
    { key: "ticks", label: "横轴刻度(| 分隔均匀铺开)", type: "text" },
    { key: "foot", label: "底注", type: "text" },
    { key: "times", label: "4 拍秒数(标题|柱阵|图例|底注)", type: "text" },
    { key: "accent", label: "强调色(标题/柱身)", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: ColumnStack,
};

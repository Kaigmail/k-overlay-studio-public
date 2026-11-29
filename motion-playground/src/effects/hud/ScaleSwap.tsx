import type { EffectDef, EffectProps } from "../types";
import { useStageRatio } from "../../stage";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { VecIcon } from "./vecIcons";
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

export interface ScaleSwapParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  /** 标题,\n 分行,*星号包住*的段变强调色 */
  title: string;
  labelA: string;
  /** 假进度条显示的百分比(旧刻度下的读数) */
  pctA: number;
  tagA: string;
  /** 真实窗口在旧刻度上的位置(%) */
  markPct: number;
  markNote: string;
  labelB: string;
  valB: string;
  warnB: string;
  foot: string;
  /** 5 拍点亮秒数(距卡片开始,| 分隔):标题|条A|虚线标记|条B|底注 */
  times: string;
  /** 白玻璃底板透明度 */
  bgAlpha?: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

const BEAT_FALLBACK = [0.3, 1.2, 3.2, 5.2, 7.4];
const RULER_CELLS = 13;

/**
 * 尺子换对了(进度条假信号):同一数字、两把刻度。
 * 上条按旧刻度只填一小段"看起来还很空",虚线标出真实窗口早已满;
 * 下条把刻度换对,整根深红溢出 + 该换气警告。5 拍跟口播卡点走。
 */
function ScaleSwapBase({ params, playToken }: EffectProps<ScaleSwapParams>) {
  const {
    position, title, labelA, pctA, tagA, markPct, markNote,
    labelB, valB, warnB, foot, times, bgAlpha, accent,
  } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as any, playToken);

  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const on = (i: number) => elapsed >= (Number.isFinite(ts[i]) ? ts[i] : BEAT_FALLBACK[i]);

  // 标题按 \n 分行,行内 *强调段* 变红
  const lines = title.split("\n").map((ln) =>
    ln.split("*").map((seg, i) => ({ seg, acc: i % 2 === 1 })),
  );

  const pa = Math.max(2, Math.min(96, pctA));
  const mp = Math.max(2, Math.min(96, markPct));

  return (
    <div
      className={`hud ssw hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...(typeof bgAlpha === "number" ? { ["--ssw-alpha" as string]: bgAlpha } : {}),
        ...offsetVars(params),
      }}
    >
      <div className="ssw-board">
        <div data-fx-role="label" className={`ssw-title ${on(0) ? "is-on" : ""}`}>
          {lines.map((segs, li) => (
            <div className="ssw-title-line" key={li} style={{ transitionDelay: `${li * 160}ms` }}>
              {segs.map((s, si) =>
                s.acc ? <em key={si}>{s.seg}</em> : <span key={si}>{s.seg}</span>,
              )}
            </div>
          ))}
        </div>

        <div data-fx-role="group" className="ssw-card">
          {/* 条 A:旧刻度,读数看起来还很空 */}
          <div className={`ssw-row ${on(1) ? "is-on" : ""}`}>
            <div data-fx-role="label" className="ssw-label" data-small-text="labelA">{labelA}</div>
            <div className="ssw-trackwrap">
              <div className="ssw-track">
                <i data-fx-role="bar" className="ssw-fillA" style={{ width: `${pa}%` }} />
                <span className="ssw-tagA" style={{ left: `calc(${pa}% + 28px)` }} data-small-text="tagA">
                  {tagA}
                </span>
              </div>
              <div className={`ssw-mark ${on(2) ? "is-on" : ""}`} style={{ left: `${mp}%` }}>
                <i className="ssw-mark-line" />
                <span data-fx-role="label" className="ssw-mark-note" data-small-text="markNote">{markNote}</span>
              </div>
            </div>
          </div>

          {/* 条 B:刻度换对,整根溢出 */}
          <div className={`ssw-row ssw-rowB ${on(3) ? "is-on" : ""}`}>
            <div data-fx-role="label" className="ssw-label" data-small-text="labelB">{labelB}</div>
            <div className="ssw-track ssw-trackB">
              <i data-fx-role="bar" className="ssw-fillB" />
              <div className="ssw-bcontent">
                <b data-fx-role="reading" className="ssw-bval">{valB}</b>
                <span className="ssw-ruler">
                  {Array.from({ length: RULER_CELLS }, (_, i) => (
                    <i key={i} style={{ transitionDelay: `${420 + i * 45}ms` }} />
                  ))}
                </span>
                <span data-fx-role="warning" className="ssw-warn">
                  <VecIcon name="warn" size={24} />
                  {warnB}
                </span>
              </div>
            </div>
          </div>

          <div data-fx-role="label" className={`ssw-foot ${on(4) ? "is-on" : ""}`} data-small-text="foot">{foot}</div>
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════
   醒目 · 垫底板:「换把尺子」深色底板,动法逐拍照搬隔离 Opus 的一次性作品
   (底板右滑进 + 左侧色条往下长 → 标题两行上浮、强调段色块从左刷开并弹一下再呼吸 →
    尺子一:名目上浮、轨道从左拉开、刻度逐个冒出、青绿读数灌到位 + 读数头光点闪烁、旁注左滑进 →
    虚线从上往下画、琥珀圆点回弹落下并脉动光圈、注释右滑进 →
    换尺:琥珀框把「0 → 真实窗口」那一段框下来、下落并拉成整把尺子二,底板同时往下长高、
    尺子一退成半透明 → 满格端帽回弹、读数灌满后冲出满格(超出部分是流动的红斜纹)、
    越界瞬间抖一下、大数字从 0 滚到终值并变色回弹、警告牌弹出后微微脉动 →
    最后 0.5s 整体淡出往外侧移走)。
   只用行内样式;画面全是 t 的纯函数,导出逐帧确定。
   ════════════════════════════════════════════════════════════════════ */
const ssClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const ssProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : ssClamp((t - a) / (b - a), 0, 1)); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const ssOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const ssOutQuint = (x: number) => 1 - Math.pow(1 - x, 5);
const ssInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const ssInvInOut = (y: number) => (y < 0.5 ? Math.cbrt(y / 4) : 1 - Math.cbrt(2 * (1 - y)) / 2);
const ssOutBack = (x: number) => {
  const c1 = 1.6;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const ssLerp = (a: number, b: number, x: number) => a + (b - a) * x;

const SS_INK = "#F4F1EA";
const SS_TEAL = "#4FB8A3";
const SS_TEAL2 = "#7FD6C2";
const SS_AMBER = "#FFC24B";
const SS_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const SS_W = 620; // 参考作品底板宽
const SS_PADL = 50; // 内容左边距
const SS_OUT = 0.5; // 最后 0.5s 收走

/* ── 排版:估字宽 → 先换行(最多两行,自然断开)→ 两行还放不下再缩 ── */
const ssGlyph = (ch: string) =>
  /[⺀-￿]/.test(ch) ? 1 : /[0-9]/.test(ch) ? 0.6 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : /[:;,.!|'·]/.test(ch) ? 0.32 : ch === "%" ? 0.88 : 0.56;
const SS_NOHEAD = /^[,.!?;:%，。！？；：、)）」』”’·]/;
type SsCh = { c: string; w: number; f: number }; // w=基准字号下的宽;f=样式标记(0 普通 / 1 强调)
type SsFit = { k: number; lines: SsCh[][] };
const ssW = (cs: SsCh[]) => cs.reduce((a, x) => a + x.w, 0);
const ssTrim = (cs: SsCh[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a].c === " ") a++;
  while (b > a && cs[b - 1].c === " ") b--;
  return cs.slice(a, b);
};
const ssLegal = (cs: SsCh[], i: number) => {
  // 在 i 和 i+1 之间断:英文单词/数字中间不断,行首不放标点
  const a = cs[i].c;
  const b = cs[i + 1].c;
  const ascii = /[A-Za-z0-9.,%]/;
  if (b !== " " && a !== " " && ascii.test(a) && ascii.test(b)) return false;
  if (SS_NOHEAD.test(b)) return false;
  return true;
};
function ssSplit2(cs: SsCh[]): [SsCh[], SsCh[]] {
  const total = ssW(cs);
  let best = -1;
  let bestD = Infinity;
  let acc = 0;
  for (let i = 0; i < cs.length - 1; i++) {
    acc += cs[i].w;
    if (!ssLegal(cs, i)) continue;
    // 尽量不把强调段(重点词)拆到两行
    const cutsEm = cs[i].f && cs[i + 1].f ? 0.06 * total : 0;
    const d = Math.abs(acc - total / 2) - (cs[i + 1].c === " " ? 0.02 * total : 0) + cutsEm;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (best < 0) best = Math.max(0, Math.floor(cs.length / 2) - 1);
  return [ssTrim(cs.slice(0, best + 1)), ssTrim(cs.slice(best + 1))];
}
function ssGreedy(cs: SsCh[], maxW: number): SsCh[][] {
  const lines: SsCh[][] = [];
  let cur: SsCh[] = [];
  cs.forEach((x) => {
    if (cur.length && ssW(cur) + x.w > maxW) {
      lines.push(ssTrim(cur));
      cur = x.c === " " ? [] : [x];
    } else cur.push(x);
  });
  if (cur.length) lines.push(ssTrim(cur));
  return lines;
}
/** kOne=单行最多微缩到这个比例;kMin=两行时的下限比例 */
function ssFit(cs: SsCh[], maxW: number, kOne: number, kMin: number): SsFit {
  if (!cs.length) return { k: 1, lines: [] };
  const w = ssW(cs);
  for (let k = 1; k >= kOne - 1e-6; k -= 0.02) if (w * k <= maxW) return { k, lines: [cs] };
  if (cs.length >= 2) {
    const two = ssSplit2(cs);
    const mw = Math.max(ssW(two[0]), ssW(two[1]));
    for (let k = 1; k >= kMin - 1e-6; k -= 0.02) if (mw * k <= maxW) return { k, lines: two };
  }
  // 两行也放不下:按最少行数均匀分行,免得最后一行只剩一两个字
  const lim = maxW / kMin;
  const n = ssGreedy(cs, lim).length;
  let lo = lim / n;
  let hi = lim;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (ssGreedy(cs, mid).length <= n) hi = mid;
    else lo = mid;
  }
  return { k: kMin, lines: ssGreedy(cs, hi).slice(0, 3) };
}
/** 文本 → 字表;fs=基准字号,ls=字距(em),flag(i)=第 i 个字的样式 */
const ssChars = (s: string, fs: number, ls = 0, flag?: (i: number) => number, big?: number) =>
  Array.from(s).map((c, i) => {
    const f = flag ? flag(i) : 0;
    const size = f && big ? big : fs;
    return { c, w: (ssGlyph(c) + ls) * size, f };
  });
/** 把 [a,b) 范围内的字标成 1 */
const ssRange = (r: [number, number] | null) => (i: number) => (r && i >= r[0] && i < r[1] ? 1 : 0);
/** 找第一个「数字+单位」的字序区间(按码点) */
function ssFindNum(s: string, re: RegExp): [number, number] | null {
  const m = re.exec(s);
  if (!m) return null;
  const a = Array.from(s.slice(0, m.index)).length;
  return [a, a + Array.from(m[0].trimEnd()).length];
}
const SS_UNIT: Record<string, number> = { 万: 1e4, 亿: 1e8, 千: 1e3, k: 1e3, K: 1e3, m: 1e6, M: 1e6, b: 1e9, B: 1e9, w: 1e4, W: 1e4 };
const SS_NUM_RE = /(\d[\d,]*(?:\.\d+)?)\s*(万|亿|千|[KkMmBbWw](?![A-Za-z]))?/;
function ssParse(s: string): { v: number; unit: string } | null {
  const m = SS_NUM_RE.exec(s);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ""));
  if (!Number.isFinite(n)) return null;
  const unit = m[2] ?? "";
  return { v: n * (SS_UNIT[unit] ?? 1), unit };
}
/** 刻度读数:按尺子一名目里的单位写(25万 / 250K);没单位就写原数 */
function ssFmt(v: number, unit: string, sep = "") {
  const n = v / (SS_UNIT[unit] ?? 1);
  const r = Math.abs(n) >= 10 ? Math.round(n * 10) / 10 : Math.round(n * 100) / 100;
  return `${r}${unit ? sep + unit : ""}`;
}

/**
 * 卡片最大宽度(安全区):横版不越过人脸线(左锚右边缘 ≤ x700,右锚左边缘 ≥ x1220);
 * 竖版(1080 宽)不出画、左右各留 48px。按锚点的缩放原点把 scale/offsetX 一起算进去。
 * 横版人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:拉大小就真的按比例变大,手动拖开后卡宽锁住只平移;
 * 不出画(离画面边 48)按真实 scale / offsetX 算。
 */
function ssMaxWidth(position: string, vertical: boolean, ox: number, s: number) {
  const stageW = vertical ? 1080 : 1920;
  if (position !== "left" && position !== "right") return (stageW - 96 - 2 * Math.abs(ox)) / s;
  if (vertical) return ssWidthWithin(stageW, position, s, ox, 48);
  return Math.min(ssWidthWithin(stageW, position, 1, 0, 1220), ssWidthWithin(stageW, position, s, ox, 48));
}

/** 卡的远端边不越过离画面边 limit 的那条线时,允许的最大宽(左锚缩放原点在左,右锚在右:右缘固定往左长) */
function ssWidthWithin(stageW: number, position: string, s: number, ox: number, limit: number) {
  if (position === "left") return (stageW - limit - 120 - ox) / s;
  return (stageW - 120 + ox - limit) / s;
}

function ScaleSwapPlate({ params, playToken }: EffectProps<ScaleSwapParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板,左侧强调色条、尺子、警示条照留,灰字调亮
  const { position: posIn, title, labelA, pctA, tagA, markPct, markNote, labelB, valB, warnB, foot, times, accent } = params;
  const extra = params as ScaleSwapParams & { scale?: number; __scale?: number; __start?: number; __end?: number; centerOnStage?: boolean };
  const tRaw = useCardElapsed(extra, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  // 横版居中会压脸:新动效自动落到左侧安全区,排法同 position=left(拖动照常叠加);竖版不变
  const position = !vertical && posIn === "center" ? "left" : posIn;
  const dur = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const t = Math.min(tRaw, dur);
  // 以锚点 a 为起点:s~e 秒(按 1 倍速写,自动除以速度)
  const Q = (a: number, s: number, e: number) => ssProg(t, a + s / spd, a + e / spd);
  // 退场在卡片卸载前 0.04s 收完,最后一帧已经看不见,不闪
  const OUT = Number.isFinite(dur) ? Math.max(0, dur - 0.04 - SS_OUT / spd) : Infinity;

  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const beat = (i: number) => (Number.isFinite(ts[i]) ? ts[i] : BEAT_FALLBACK[i]);
  const [T0, T1, T2, T3, T4] = [0, 1, 2, 3, 4].map(beat);
  const P0 = Math.max(0, T0 - 0.3 / spd); // 底板比强调那一拍早 0.3s 进(参考作品 0 → 0.3)

  const acc = ACCENT_VAR[accent];
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  // 锁住版式(默认):卡宽按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const limR = ssMaxWidth(position, vertical, params.offsetX ?? 0, cardScale);
  const lim0 = ssMaxWidth(position, vertical, 0, cardScale);
  const W = Math.round(ssClamp(params.reflowOnDrag ? limR : lim0, 460, SS_W));
  const CW = W - 2 * SS_PADL; // 内容宽(参考作品 520)
  const WA = CW; // 尺子一长度
  const WB = Math.round((CW * 360) / 520); // 尺子二长度(参考作品 360)

  const pa = ssClamp(pctA, 0, 100) / 100;
  const mp = ssClamp(markPct, 1, 100) / 100;

  // ── 刻度:从尺子一名目里读满格值(如「100 万」),尺子二满格 = 真实窗口位置对应的值 ──
  const fullA = ssParse(labelA);
  const fullB = fullA ? fullA.v * mp : null;
  const vB = ssParse(valB);
  const unit = fullA?.unit ?? "";
  const ticksA = [0, 1, 2, 3, 4].map((i) => (fullA ? (i ? ssFmt((fullA.v * i) / 4, unit) : "0") : `${i * 25}%`));
  const ticksB = [0, 1, 2, 3, 4].map((i) =>
    i === 4 ? "" : fullB != null ? (i ? ssFmt((fullB * i) / 4, unit) : "0") : i ? `${Math.round((markPct * i) / 4)}%` : "0",
  );
  const endLab = `满格 ${fullB != null ? ssFmt(fullB, unit, /[一-龥]/.test(unit) ? " " : "") : `${Math.round(markPct)}%`}`;
  // 尺子二上读数占满格的比例:能从数字算就算(300K / 20 万 = 1.5),算不出按读数/窗口,再不行用参考作品的 1.5
  const rRaw = vB && fullB ? vB.v / fullB : pctA > markPct ? pctA / markPct : 1.5;
  const ratioB = ssClamp(rRaw, 0.05, 4);

  // ── 标题:最后一行是大字(参考作品第二行),前面的是小字;*星号段* 大字里刷色块、小字里加粗 ──
  const tLines = title.split("\n").filter((l, _i, arr) => l.trim() || arr.length === 1);
  const titleRows = tLines.map((ln, li) => {
    const big = li === tLines.length - 1;
    const segs = ln.split("*");
    const flags: number[] = [];
    const text = segs
      .map((seg, si) => {
        Array.from(seg).forEach(() => flags.push(si % 2));
        return seg;
      })
      .join("");
    // 小字行没有星号时,把数字(如 20%)加粗,照参考作品
    let fl = flags;
    if (!big && !flags.some(Boolean)) {
      const r = ssFindNum(text, /\d[\d,.]*\s*(%|万|亿|千|[KkMm](?![A-Za-z]))?/);
      fl = flags.map((_, i) => ssRange(r)(i));
    }
    const fs = big ? 54 : 34;
    const ls = big ? 0.02 : 0.03;
    const cs = ssChars(text, fs, ls, (i) => fl[i] ?? 0);
    const fit = big ? ssFit(cs, CW + 10, 50 / 54, 44 / 54) : ssFit(cs, CW, 32 / 34, 30 / 34);
    return { big, fs: fs * fit.k, lines: fit.lines };
  });

  // 尺子一名目:数字+单位用琥珀色(照参考作品「100 万」)
  const labA = ssFit(ssChars(labelA, 24, 0, ssRange(ssFindNum(labelA, SS_NUM_RE))), CW, 22 / 24, 20 / 24);
  // 旁注:跟在读数头右边;右边放不下就回到左边距
  const markX = SS_PADL + mp * WA;
  const fillEnd = SS_PADL + pa * WA;
  const tagCs = ssChars(tagA, 21, 0, ssRange(ssFindNum(tagA, /\d[\d,.]*\s*%?/)));
  let tagL = Math.max(fillEnd, markX) + 20;
  if (W - 30 - tagL < Math.min(ssW(tagCs), 240)) tagL = SS_PADL;
  const tagF = ssFit(tagCs, W - 30 - tagL, 1, 18 / 21);
  // 虚线注释:冒号前(或开头的数字)是琥珀大字,后面小字
  const colon = Array.from(markNote).findIndex((c) => c === ":" || c === "：");
  const headR: [number, number] | null = colon > 0 ? [0, colon] : ssFindNum(markNote, SS_NUM_RE);
  const annoCs = ssChars(markNote, 22, 0, ssRange(headR), 28);
  let annoL = markX + 20;
  let annoRight = false;
  if (W - 30 - annoL < Math.min(ssW(annoCs), 260) && markX - 20 - SS_PADL > W - 30 - annoL) annoRight = true;
  // 参考作品注释折成两行、不贴底板右沿:单行宽上限约内容宽的 62%
  const annoMax = Math.min(annoRight ? markX - 20 - SS_PADL : W - 30 - annoL, Math.max(0.62 * CW, ssW(annoCs) * 0.55));
  if (annoRight) annoL = SS_PADL;
  const annoF = ssFit(annoCs, annoMax, 1, 18 / 22);
  const labB = labelB.trim() ? ssFit(ssChars(labelB, 24), Math.max(160, WB - 110), 22 / 24, 20 / 24) : null;
  const warnF = ssFit(ssChars(warnB, 30), CW - 78, 1, 1);
  const footF = foot.trim() ? ssFit(ssChars(foot, 21), CW, 1, 18 / 21) : null;
  // 大数字:单行,放不下就缩(不小于 44)
  const bigUnits = Array.from(valB).reduce((a, c) => a + ssGlyph(c) - 2 / 116, 0);
  const bigFs = ssClamp(Math.min(116, (CW + 10) / Math.max(0.5, bigUnits)), 44, 116);
  const bigW = bigUnits * bigFs * 0.965;

  // ── 纵向排版(参考作品坐标,内容多了往下推) ──
  let y = 40;
  const titleY: number[] = [];
  let bigTitleY = 92;
  titleRows.forEach((r) => {
    if (r.big) {
      y = Math.max(y, titleY.length ? y : 40);
      bigTitleY = titleY.length ? y + 1 : 40;
      titleY.push(bigTitleY);
      y = bigTitleY + r.lines.length * r.fs * 1.25;
    } else {
      titleY.push(y);
      y += r.lines.length * r.fs * 1.53;
    }
  });
  const labAY = y + 60;
  const TY = labAY + labA.lines.length * 24 * labA.k * 1.42 + 24; // 尺子一轨道
  const tagY = TY + 64;
  const tagH = tagF.lines.length * 21 * tagF.k * 1.38;
  const annoY = tagL === SS_PADL && !annoRight ? tagY + tagH + 19 : Math.max(TY + 112, tagY + tagH + 19);
  const aLH = 22 * annoF.k * 1.35;
  const annoH = annoF.lines.length ? 28 * annoF.k * 1.35 + aLH * (annoF.lines.length - 1) : 0;
  const annoBottom = annoY + annoH;
  const dashTop = TY - 16;
  const dashH = annoY + 42 - dashTop;
  const H1 = Math.round(annoBottom + 32);
  const labBH = labB ? labB.lines.length * 24 * labB.k * 1.42 : 0;
  const Y2 = annoBottom + 68 + Math.max(0, labBH - 34); // 尺子二轨道
  const bigY = Y2 + 86;
  const warnBelow = warnF.lines.length > 0 && SS_PADL - 6 + bigW + 22 + ssW(warnF.lines[0] ?? []) + 78 > W - 14 || warnF.lines.length > 1;
  const warnH = 20 + warnF.lines.length * 30 * 1.3;
  const warnY = warnBelow ? bigY + bigFs + 16 : bigY + bigFs * 0.26;
  const warnL = warnBelow ? SS_PADL : SS_PADL - 6 + bigW + 22;
  let bottom = warnBelow ? warnY + warnH : bigY + bigFs;
  const footY = bottom + 18;
  if (footF) bottom = footY + footF.lines.length * 21 * footF.k * 1.4;
  const H2 = Math.round(bottom + 42);
  // 内容太多、底板比画面还高:整张等比缩(横版上下各留 40,竖版不越过上半屏)
  // 竖版上半屏线是躲人像,只按默认大小算;不出画按真实 scale / offsetY 算
  const availH = vertical
    ? Math.min(1920 / 2 - 96 - 10, (1920 - 48) / cardScale)
    : (1080 - 80 - 2 * Math.abs(params.offsetY ?? 0)) / cardScale;
  const fitS = Math.min(1, Math.max(0.4, availH / H2), lockFit(params.reflowOnDrag, limR, lim0, W));
  // 出画底线:按真实 scale / offsetX 算卡的左右边(右锚从右边缩放,右缘固定),离画面边不足 48 就平移回来
  const stageW = vertical ? 1080 : 1920;
  const Wf = W * fitS;
  const ox = params.offsetX ?? 0;
  const visL = position === "left" ? 120 + ox : position === "right" ? stageW - 120 + ox - Wf * cardScale : 48;
  const visR = position === "left" || position === "right" ? visL + Wf * cardScale : stageW - 48;
  const shiftX = visL < 48 ? 48 - visL : visR > stageW - 48 ? Math.max(48 - visL, stageW - 48 - visR) : 0;
  // 竖版纵向:中心缩放,拉大会往上探出;按真实大小和偏移挪回画内(上下各留 24,同 TermCard)
  const Hf = H2 * fitS;
  const vTop = ((params as { vTier?: string }).vTier ?? "still") === "half"; // 半让档从顶部挂(top 96),其余竖直居中
  const anchorCy = vTop ? 96 + (params.offsetY ?? 0) + Hf / 2 : 960 + (params.offsetY ?? 0);
  const halfH = (Hf * cardScale) / 2;
  const shiftY = !vertical ? 0 : anchorCy - halfH < 24 ? 24 - (anchorCy - halfH) : anchorCy + halfH > 1896 ? 1896 - (anchorCy + halfH) : 0;

  // ── 退场:最后 0.5s 淡出 + 往外侧移 ──
  const ex = ssInOut(ssProg(t, OUT, OUT + SS_OUT / spd));
  const exDir = position === "left" ? -1 : 1;
  // ── 底板入场 + 换尺时长高 ──
  const pp = ssOutQuint(Q(P0, 0, 0.55));
  const grow = ssOutQuint(Q(T3, 0, 0.55));
  const ph = ssLerp(H1, H2, grow);
  const ab = ssOutQuint(Q(P0, 0.1, 0.6));
  // ── 标题 ──
  const fadeUp = (a: number, o: number, d: number, dist: number) => {
    const p = ssOutCubic(Q(a, o, o + d));
    return { opacity: p, transform: `translate(0px, ${((1 - p) * dist).toFixed(2)}px)` };
  };
  const hp = ssOutQuint(Q(T0, 0, 0.45));
  const breathe = (t - T0) * spd > 0.5 ? 1 + 0.012 * Math.sin(((t - T0) * spd - 0.5) * 2.4) : 1;
  const pop = t > T0 && t < T0 + 0.6 / spd ? 1 + 0.06 * Math.sin(Math.PI * Q(T0, 0, 0.6)) : 1;
  const nSmall = titleRows.filter((r) => !r.big).length;
  // ── 尺子一 ──
  const focus2 = ssOutCubic(Q(T3, 0, 0.6));
  const r1dim = 1 - 0.5 * focus2;
  const lp = ssOutCubic(Q(T1, 0, 0.5));
  const tr = ssOutQuint(Q(T1, 0.1, 0.7));
  const fp = ssOutQuint(Q(T1, 0.5, 1.3));
  const fw = pa * WA * fp;
  const gl = fp > 0 ? 0.55 + 0.45 * Math.sin(t * spd * 3.1) : 0;
  const sp = ssOutCubic(Q(T1, 1.0, 1.5));
  // ── 虚线标记 ──
  const dp = ssOutQuint(Q(T2, 0, 0.45));
  const dd = ssOutBack(Q(T2, 0, 0.35));
  const ring = (t - T2) * spd > 0.3 ? 0.22 + 0.12 * Math.sin(((t - T2) * spd - 0.3) * 3.4) : 0.25;
  const ringR = 5 + 4 * Math.max(0, Math.sin(((t - T2) * spd - 0.3) * 3.4));
  const ap = ssOutCubic(Q(T2, 0.2, 0.7));
  // ── 换尺:把 0 → 真实窗口那一段框下来,下落并拉成尺子二 ──
  const g1 = ssInOut(Q(T3, 0, 0.35));
  const g2 = ssOutQuint(Q(T3, 0.25, 0.8));
  const gy = ssLerp(TY, Y2, g1);
  const gw = ssLerp(mp * WA, WB, g2);
  const ghostOn = t >= T3 && t < T3 + 0.95 / spd;
  const r2on = Q(T3, 0.75, 0.95);
  const ep = ssOutBack(Q(T3, 0.7, 1.05));
  const el2 = ssOutCubic(Q(T3, 0.8, 1.2));
  // 读数灌满再冲出去
  const rp = ssInOut(Q(T3, 0.9, 1.8));
  const rNow = ratioB * rp;
  const overMax = W - 30 - SS_PADL - WB;
  const inW = Math.min(rNow, 1) * WB;
  const overW = Math.min(Math.max(rNow - 1, 0) * WB, overMax);
  const tCross = ratioB > 1 ? T3 + (0.9 + 0.9 * ssInvInOut(1 / ratioB)) / spd : Infinity;
  const hot = ssProg(t, tCross - 0.05 / spd, tCross + 0.15 / spd);
  const tHit = ratioB > 1 ? tCross + 0.12 / spd : T3 + 1.8 / spd;
  const hitT = (t - tHit) * spd;
  const shake = ratioB > 1 && hitT > 0 ? Math.sin(hitT * 55) * 7 * Math.exp(-hitT * 7) : 0;
  // 大数字滚动(保留原文的前后缀和小数位)
  const np = ssOutCubic(Q(T3, 0.7, 1.1));
  const nm = /(\d[\d,]*(?:\.\d+)?)/.exec(valB);
  let bigText = valB;
  if (nm) {
    const raw = nm[1];
    const dec = raw.includes(".") ? raw.split(".")[1].length : 0;
    const v = Number(raw.replace(/,/g, "")) * rp;
    let s = v.toFixed(dec);
    if (raw.includes(",")) s = Number(s).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    bigText = valB.slice(0, nm.index) + s + valB.slice(nm.index + raw.length);
  }
  const bp = t > tHit ? 1 + 0.08 * Math.exp(-hitT * 6) * Math.cos(hitT * 18) : 1;
  const bb = (t - T3) * spd > 2.0 ? 1 + 0.012 * Math.sin(((t - T3) * spd - 2.0) * 2.6) : 1;
  const bigHot = ratioB > 1 ? rNow > 1 : rp >= 1;
  const wp = ssOutBack(Q(T3, 1.6, 2.0));
  const wpulse = (t - T3) * spd > 2.0 ? 1 + 0.025 * Math.sin(((t - T3) * spd - 2.0) * 4.2) : 1;
  const fo = fadeUp(T4, 0, 0.5, 14);

  const darkAcc = `color-mix(in srgb, ${acc} 78%, #000)`;
  const abs = { position: "absolute" } as const;
  const tick = (x: number, o: number, label: string, dy: number, key: number) => (
    <div key={key}>
      <div style={{ ...abs, left: x - 1, top: 0, width: 2, height: 10, background: "rgba(255,255,255,0.35)", opacity: o }} />
      <div
        style={{
          ...abs, left: x, top: 14, fontSize: 18, color: bare ? "rgba(244,241,234,0.88)" : "rgba(244,241,234,0.55)", whiteSpace: "nowrap",
          fontVariantNumeric: "tabular-nums", opacity: o, transform: `translate(-50%, ${dy.toFixed(2)}px)`,
        }}
      >
        {label}
      </div>
    </div>
  );
  /** 一行字:按样式标记分段 */
  const runs = (line: SsCh[]) => {
    const out: { s: string; f: number }[] = [];
    line.forEach((x) => {
      const last = out[out.length - 1];
      if (last && last.f === x.f) last.s += x.c;
      else out.push({ s: x.c, f: x.f });
    });
    return out;
  };

  return (
    <div
      data-fx-role="group"
      className={`hud hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场由下面照搬的淡出右移负责
      // 右锚点从右边缘放大(右缘固定往左长);换卡居中时交给 CSS 的中心缩放
      style={{ ["--hud-acc" as string]: acc, ...offsetVars(params), opacity: 1, ...(position === "right" && extra.centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}
    >
      <div
        style={{
          position: "relative", width: W * fitS, height: H2 * fitS, fontFamily: SS_FONT, color: SS_INK,
          filter: bare ? BARE_SHADOW : undefined, opacity: 1 - ex, transform: `translate(${(ex * 60 * exDir + shiftX / cardScale).toFixed(2)}px, ${(shiftY / cardScale).toFixed(2)}px)`,
        }}
      >
        <div
          style={{
            position: "absolute", left: 0, top: 0, width: W, height: H2,
            transformOrigin: "0 0", transform: fitS < 1 ? `scale(${fitS.toFixed(4)})` : undefined,
          }}
        >
        {/* 底板 */}
        <div
          style={{
            ...abs, left: 0, top: 0, width: W, height: ph, borderRadius: 28,
            background: bare ? undefined : "linear-gradient(160deg, rgba(20,22,28,0.86), rgba(12,13,17,0.90))",
            boxShadow: bare ? undefined : "0 30px 80px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.08)",
            opacity: pp, transform: `translateX(${((1 - pp) * 40).toFixed(2)}px)`,
          }}
        />
        <div
          style={{
            ...abs, left: 0, top: 0, width: 6, height: ph, borderRadius: "28px 0 0 28px", background: acc,
            opacity: ab, transform: `scaleY(${ab.toFixed(4)})`, transformOrigin: "top",
          }}
        />

        {/* 标题 */}
        {titleRows.map((r, ri) => {
          const smallIdx = titleRows.slice(0, ri).filter((x) => !x.big).length;
          const st = r.big ? fadeUp(P0, 0.15 + Math.max(0, nSmall - 1) * 0.1, 0.55, 26) : fadeUp(P0, 0.05 + smallIdx * 0.1, 0.5, 20);
          return (
            <div
              key={ri}
              data-fx-role="label"
              style={{
                ...abs, left: SS_PADL, top: titleY[ri], fontSize: r.fs, whiteSpace: "nowrap", ...st,
                fontWeight: r.big ? 800 : 500, letterSpacing: r.big ? "0.02em" : "0.03em",
                lineHeight: r.big ? 1.25 : 1.53, color: r.big ? SS_INK : bare ? "rgba(244,241,234,0.9)" : "rgba(244,241,234,0.78)",
              }}
            >
              {r.lines.map((ln, li) => (
                <div key={li}>
                  {runs(ln).map((u, ui) =>
                    !u.f ? (
                      <span key={ui}>{u.s}</span>
                    ) : r.big ? (
                      <span key={ui} style={{ position: "relative", display: "inline-block" }}>
                        <span
                          style={{
                            ...abs, left: -6, right: -6, top: "14%", bottom: "6%", background: acc, borderRadius: 6,
                            transformOrigin: "left center", transform: `scaleX(${hp.toFixed(4)})`, zIndex: 0,
                          }}
                        />
                        <span
                          style={{
                            position: "relative", zIndex: 1, display: "inline-block",
                            transform: `scale(${(pop * breathe).toFixed(4)})`, color: hp > 0.5 ? "#FFFFFF" : SS_INK,
                          }}
                        >
                          {u.s}
                        </span>
                      </span>
                    ) : (
                      <b key={ui} style={{ color: SS_INK, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                        {u.s}
                      </b>
                    ),
                  )}
                </div>
              ))}
            </div>
          );
        })}

        {/* 尺子一 */}
        <div
          data-fx-role="label"
          data-small-text="labelA"
          style={{
            ...abs, left: SS_PADL, top: labAY, fontSize: 24 * labA.k, lineHeight: 1.42, fontWeight: 600, whiteSpace: "nowrap",
            opacity: lp * r1dim, transform: `translate(0px, ${((1 - lp) * 16).toFixed(2)}px)`,
          }}
        >
          {labA.lines.map((ln, li) => (
            <div key={li}>
              {runs(ln).map((u, ui) => (u.f ? <span key={ui} style={{ color: SS_AMBER }}>{u.s}</span> : <span key={ui}>{u.s}</span>))}
            </div>
          ))}
        </div>
        <div style={{ ...abs, left: SS_PADL, top: TY, width: WA, height: 16, opacity: (tr > 0 ? 1 : 0) * r1dim }}>
          <div
            style={{
              ...abs, left: 0, top: 0, width: WA, height: 16, borderRadius: 8, background: "rgba(255,255,255,0.10)",
              transformOrigin: "left center", transform: `scaleX(${tr.toFixed(4)})`,
            }}
          />
          <div
            data-fx-role="bar"
            style={{ ...abs, left: 0, top: 0, height: 16, borderRadius: 8, width: fw, background: `linear-gradient(90deg, ${SS_TEAL}, ${SS_TEAL2})` }}
          />
          <div
            style={{
              ...abs, top: -6, left: fw - 14, width: 28, height: 28, borderRadius: "50%",
              background: "radial-gradient(circle, rgba(127,214,194,0.9), rgba(127,214,194,0) 70%)",
              opacity: gl * (1 - focus2),
            }}
          />
        </div>
        <div style={{ ...abs, left: SS_PADL, top: TY + 22, width: WA, height: 40 }}>
          {ticksA.map((lb, k) => {
            const p = ssOutCubic(Q(T1, 0.2 + k * 0.07, 0.6 + k * 0.07));
            return tick((WA * k) / 4, p * r1dim, lb, (1 - p) * 6, k);
          })}
        </div>
        <div
          data-small-text="tagA"
          style={{
            ...abs, left: tagL, top: tagY, fontSize: 21 * tagF.k, lineHeight: 1.38, color: bare ? "rgba(244,241,234,0.9)" : "rgba(244,241,234,0.72)", whiteSpace: "nowrap",
            opacity: sp * r1dim, transform: `translate(${((1 - sp) * -12).toFixed(2)}px, 0px)`,
          }}
        >
          {tagF.lines.map((ln, li) => (
            <div key={li}>
              {runs(ln).map((u, ui) => (u.f ? <b key={ui} style={{ color: SS_TEAL2, fontWeight: 700 }}>{u.s}</b> : <span key={ui}>{u.s}</span>))}
            </div>
          ))}
        </div>

        {/* 真实窗口:虚线 + 圆点 + 注释 */}
        <div
          style={{
            ...abs, left: markX - 1.5, top: dashTop, width: 0, height: dp * dashH,
            borderLeft: `3px dashed ${SS_AMBER}`, opacity: dp > 0 ? 1 : 0,
          }}
        />
        <div
          style={{
            ...abs, left: markX - 8.5, top: TY - 0.5, width: 17, height: 17, borderRadius: "50%", background: SS_AMBER,
            boxShadow: `0 0 0 ${ringR.toFixed(2)}px rgba(255,194,75,${ring.toFixed(3)})`,
            opacity: dp > 0 ? 1 : 0, transform: `scale(${dd.toFixed(4)})`,
          }}
        />
        <div
          data-fx-role="label"
          data-small-text="markNote"
          style={{
            ...abs, left: annoL, top: annoY, width: annoRight ? annoMax : undefined, textAlign: annoRight ? "right" : "left",
            whiteSpace: "nowrap", color: "rgba(244,241,234,0.85)", fontSize: 22 * annoF.k,
            opacity: ap * (1 - 0.35 * focus2), transform: `translate(${((1 - ap) * 14).toFixed(2)}px, 0px)`,
          }}
        >
          {annoF.lines.map((ln, li) => (
            <div key={li} style={{ lineHeight: `${(li === 0 && ln.some((x) => x.f) ? 28 * annoF.k * 1.35 : aLH).toFixed(1)}px` }}>
              {runs(ln).map((u, ui) =>
                u.f ? (
                  <b key={ui} style={{ color: SS_AMBER, fontSize: 28 * annoF.k, fontWeight: 800 }}>{u.s}</b>
                ) : (
                  <span key={ui}>{u.s}</span>
                ),
              )}
            </div>
          ))}
        </div>

        {/* 被框下来、拉成尺子二的那一段 */}
        <div
          style={{
            ...abs, left: SS_PADL, top: gy, width: gw, height: 16, borderRadius: 8, boxSizing: "border-box",
            border: `2px solid ${SS_AMBER}`, opacity: ghostOn ? 1 - Q(T3, 0.75, 0.95) : 0,
          }}
        />

        {/* 尺子二 */}
        {labB && (
          <div
            data-fx-role="label"
            data-small-text="labelB"
            style={{
              ...abs, left: SS_PADL, top: Y2 - 18 - labBH, fontSize: 24 * labB.k, lineHeight: 1.42, fontWeight: 600, whiteSpace: "nowrap",
              ...fadeUp(T3, 0.75, 0.5, 16),
            }}
          >
            {labB.lines.map((ln, li) => (
              <div key={li}>{ln.map((x) => x.c).join("")}</div>
            ))}
          </div>
        )}
        <div style={{ ...abs, left: SS_PADL, top: Y2, width: WB, height: 16, opacity: r2on, transform: `translateX(${shake.toFixed(2)}px)` }}>
          <div style={{ ...abs, left: 0, top: 0, width: WB, height: 16, borderRadius: 8, background: "rgba(255,255,255,0.10)" }} />
          <div
            data-fx-role="bar"
            style={{
              ...abs, left: 0, top: 0, height: 16, width: inW, borderRadius: rNow > 1 ? "8px 0 0 8px" : 8,
              background: `linear-gradient(90deg, ${SS_TEAL}, ${hot > 0 ? `color-mix(in srgb, ${acc} 72%, #fff)` : SS_TEAL2})`,
            }}
          />
          <div
            style={{
              ...abs, left: WB, top: 0, height: 16, width: overW, borderRadius: "0 8px 8px 0",
              background: `repeating-linear-gradient(-45deg, ${acc} 0 10px, ${darkAcc} 10px 20px)`,
              backgroundPosition: `${(t * spd * 40).toFixed(2)}px 0`,
              boxShadow: overW > 0 ? `0 0 ${(14 + 8 * Math.sin(t * spd * 5)).toFixed(2)}px color-mix(in srgb, ${acc} 65%, transparent)` : "none",
            }}
          />
        </div>
        <div
          style={{
            ...abs, left: SS_PADL + WB - 2, top: Y2 - 9, width: 4, height: 34, borderRadius: 2,
            background: hot > 0 ? acc : SS_INK, opacity: Q(T3, 0.7, 0.8), transform: `scaleY(${ep.toFixed(4)})`,
          }}
        />
        <div
          style={{
            ...abs, left: SS_PADL + WB, top: Y2 - 40, fontSize: 18, fontWeight: 700, whiteSpace: "nowrap",
            opacity: el2, transform: `translate(-50%, ${((1 - el2) * 8).toFixed(2)}px)`,
          }}
        >
          {endLab}
        </div>
        <div style={{ ...abs, left: SS_PADL, top: Y2 + 22, width: WB, height: 40 }}>
          {ticksB.map((lb, k) => {
            const p = ssOutCubic(Q(T3, 0.75 + k * 0.05, 1.1 + k * 0.05));
            return tick((WB * k) / 4, p, lb, 0, k);
          })}
        </div>
        <div
          data-fx-role="reading"
          style={{
            ...abs, left: SS_PADL - 6, top: bigY, fontSize: bigFs, fontWeight: 900, letterSpacing: -2 * (bigFs / 116), lineHeight: 1,
            fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", color: bigHot ? acc : SS_INK,
            opacity: np, transformOrigin: "left bottom", transform: `translateY(${((1 - np) * 20).toFixed(2)}px) scale(${(bp * bb).toFixed(4)})`,
          }}
        >
          {bigText}
        </div>
        {/* 警告语留空就不出警示牌(换话题时不一定要「该动手了」这类催促) */}
        {warnF.lines.length > 0 && (
        <div
          data-fx-role="warning"
          style={{
            ...abs, left: warnL, top: warnY, fontSize: 30, lineHeight: 1.3, fontWeight: 800, color: "#14161C", background: SS_AMBER,
            padding: "10px 20px", borderRadius: 12, whiteSpace: "nowrap",
            opacity: Q(T3, 1.6, 1.75), transformOrigin: "left center", transform: `scale(${(wp * wpulse).toFixed(4)})`,
          }}
        >
          {warnF.lines.map((ln, li) => (
            <div key={li}>
              {li === 0 ? "⚠ " : ""}
              {ln.map((x) => x.c).join("")}
            </div>
          ))}
        </div>
        )}
        {footF && (
          <div
            data-fx-role="label"
            data-small-text="foot"
            style={{ ...abs, left: SS_PADL, top: footY, fontSize: 21 * footF.k, lineHeight: 1.4, color: bare ? "rgba(244,241,234,0.9)" : "rgba(244,241,234,0.72)", whiteSpace: "nowrap", ...fo }}
          >
            {footF.lines.map((ln, li) => (
              <div key={li}>{ln.map((x) => x.c).join("")}</div>
            ))}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}

/** 外壳:开了「醒目 · 垫底板」走 ScaleSwapPlate,否则原版一点不变 */
function ScaleSwap(props: EffectProps<ScaleSwapParams>) {
  return useEmph() === "plate" ? <ScaleSwapPlate {...props} /> : <ScaleSwapBase {...props} />;
}

export const scaleSwapDef: EffectDef<ScaleSwapParams> = {
  id: "scale-swap",
  vTier: "half",
  name: "ScaleSwap",
  description: "尺子换对了 · 同一数字两把刻度,假进度条现形",
  tags: ["对撞并置", "生长描画"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    title: "同一个数字\n换把尺子*结论就反了*",
    labelA: "尺子一 · 刻度画到 100 万",
    pctA: 30,
    tagA: "显示 30% · 看起来还很空",
    markPct: 20,
    markNote: "真正的临界点其实在这里",
    labelB: "尺子二 · 刻度改到 20 万",
    valB: "300K",
    warnB: "该动手了",
    foot: "同一个数字,只是把尺子换对了",
    times: "0.3|1.2|3.2|5.2|7.4",
    bgAlpha: 0.7,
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
    { key: "title", label: "标题(\\n 分行,*星号*=强调红)", type: "textarea", rows: 2 },
    { key: "labelA", label: "条A名目(旧刻度)", type: "text" },
    { key: "pctA", label: "条A读数(%)", type: "range", min: 5, max: 95, step: 1, unit: "%" },
    { key: "tagA", label: "条A旁注", type: "text" },
    { key: "markPct", label: "真实窗口位置(%)", type: "range", min: 5, max: 95, step: 1, unit: "%" },
    { key: "markNote", label: "虚线标记注释", type: "text" },
    { key: "labelB", label: "条B名目(新刻度)", type: "text" },
    { key: "valB", label: "条B大数字", type: "text" },
    { key: "warnB", label: "条B警告语", type: "text" },
    { key: "foot", label: "底注", type: "text" },
    { key: "times", label: "5 拍秒数(标题|条A|标记|条B|底注)", type: "text" },
    { key: "bgAlpha", label: "底板透明度(越小越透)", type: "range", min: 0.2, max: 1, step: 0.05, unit: "" },
    { key: "accent", label: "强调色(标题红/深红条)", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: ScaleSwap,
};

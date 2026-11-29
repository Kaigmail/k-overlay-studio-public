import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { chartNumber, relativeBars } from "../../overlay/chartData";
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

export interface CompareBarsParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  /** 顶部 EN 等宽 kicker */
  kicker: string;
  /** 标题,\n 分行,*星号包住*的段变强调色 */
  title: string;
  /** 反例卡(粉徽标):"徽标~标题~正文",正文 *星号*=加粗 */
  cardBad: string;
  /** 正例卡(绿徽标):"徽标~标题~正文" */
  cardGood: string;
  /** 上条(红):名目 */
  barALabel: string;
  barAVal: string;
  /** 上条长度(%) */
  barAPct: number;
  /** 下条(绿):名目 */
  barBLabel: string;
  barBVal: string;
  barBPct: number;
  autoData?: boolean;
  /** 下条旁的绿色结论,如 "轻约 5 倍" */
  barNote: string;
  /** 5 拍点亮秒数(距卡片开始,| 分隔):标题|反例卡|正例卡|条A|条B */
  times: string;
  accent: string;
  /** 精修版:量级条表头左侧小字,留空不显示 */
  barHead?: string;
  /** 精修版:量级条表头右侧单位小字,留空不显示 */
  barUnit?: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

const BEAT_FALLBACK = [0.3, 1.2, 2.4, 4.0, 5.2];

function boldSegs(s: string) {
  return s.split("*").map((seg, i) => ({ seg, acc: i % 2 === 1 }));
}

function parseCard(s: string) {
  const [badge, head, ...rest] = s.split("~");
  return {
    badge: (badge ?? "").trim(),
    head: (head ?? "").trim(),
    body: boldSegs(rest.join("~").trim()),
  };
}

/**
 * 派与不派(量级对比):反例/正例两张徽标卡先后进场,
 * 下方两根横条一长一短,短条旁点出"轻约 N 倍"的结论。
 */
function CompareBarsClassic({ params, playToken }: EffectProps<CompareBarsParams>) {
  const {
    position, kicker, title, cardBad, cardGood,
    barALabel, barAVal, barAPct, barBLabel, barBVal, barBPct, barNote,
    times, accent,
  } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as any, playToken);

  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const on = (i: number) => elapsed >= (Number.isFinite(ts[i]) ? ts[i] : BEAT_FALLBACK[i]);

  const lines = title.split("\n").map((ln) =>
    ln.split("*").map((seg, i) => ({ seg, acc: i % 2 === 1 })),
  );

  const bad = parseCard(cardBad);
  const good = parseCard(cardGood);
  const aValue = chartNumber(barAVal), bValue = chartNumber(barBVal);
  const derived = aValue !== null && bValue !== null ? relativeBars(aValue, bValue) : null;
  const pa = Math.max(0, Math.min(100, params.autoData && derived ? derived[0] : barAPct));
  const pb = Math.max(0, Math.min(100, params.autoData && derived ? derived[1] : barBPct));

  return (
    <div
      data-fx-role="group" className={`hud cpb hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
      }}
    >
      <div className="cpb-board">
        {kicker && (
          <div className="cpb-kicker">
            <i />
            <span data-small-text="kicker">{kicker}</span>
          </div>
        )}
        <div data-fx-role="label" className={`cpb-title ${on(0) ? "is-on" : ""}`}>
          {lines.map((lsegs, li) => (
            <div data-fx-role="label" className="cpb-title-line" key={li} style={{ transitionDelay: `${li * 160}ms` }}>
              {lsegs.map((s, si) =>
                s.acc ? <em key={si}>{s.seg}</em> : <span key={si}>{s.seg}</span>,
              )}
            </div>
          ))}
        </div>

        <div className="cpb-cards">
          {[
            { c: bad, cls: "cpb-bad", beat: 1 },
            { c: good, cls: "cpb-good", beat: 2 },
          ].map(({ c, cls, beat }, i) => (
            <div data-fx-role="group" className={`cpb-card ${cls} ${on(beat) ? "is-on" : ""}`} key={i}>
              <span className="cpb-badge">{c.badge}</span>
              <div data-fx-role="warning" className="cpb-head">{c.head}</div>
              <div data-fx-role="warning" className="cpb-body">
                {c.body.map((s, si) =>
                  s.acc ? <strong key={si}>{s.seg}</strong> : <span key={si}>{s.seg}</span>,
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="cpb-barcard">
          <div className={`cpb-row ${on(3) ? "is-on" : ""}`}>
            <div className="cpb-label" data-small-text="barALabel">{barALabel}</div>
            <div className="cpb-track">
              <i data-fx-role="bar" className="cpb-fill cpb-fillA" style={{ width: `${pa}%` }}>
                <b>{barAVal}</b>
              </i>
            </div>
          </div>
          <div className={`cpb-row ${on(4) ? "is-on" : ""}`}>
            <div className="cpb-label" data-small-text="barBLabel">{barBLabel}</div>
            <div className="cpb-track">
              <i data-fx-role="bar" className="cpb-fill cpb-fillB" style={{ width: `${pb}%` }} />
              <span data-fx-role="label" className="cpb-note" style={{ left: `calc(${pb}% + 24px)` }} data-small-text="barNote">
                <b>{barBVal}</b>
                {barNote}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── 垫底板版「量级对比」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   标题底板横向展开 → 眉题逐字滑入 → 标题逐字带模糊上浮 → *强调段* 荧光笔扫过、变色、轻弹;
   反例卡从左、正例卡从右弹簧滑入(色条长出、徽标上浮、✕/✓ 描出来、标题和要点依次上浮),
   正例出现后反例退暗、正例边框亮一下再呼吸;量级条底板上浮 → A 条长出(斜纹流动)数字跟着计数 →
   B 条弹出(扫光)→ 虚线框出「本来要花的那一截」→ 尺寸线从 A 的终点拉回 → 结论药丸弹出,A 条退暗。
   最后 0.5s 量级条 / 卡片 / 标题分三组错开收走。
   构图:居中 = 参考作品的「围着人摆」(标题顶部、反例左、正例右、量级条在下,脸那一圈空着);
   左侧 / 右侧 = 四块叠成一列守在人脸线外;竖版 = 叠成一列(两张卡放得下就并排),
   人不让位时放在下半屏衣服区,半让 / 全让时挂在顶部特效区。
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css */
const CB_BAD = "#FF6B57"; // 反例暖红 / 正例薄荷绿:好坏语义色,不跟强调色走
const CB_GOOD = "#5CE6C4";
const CB_GOOD2 = "#3FD3B0";
const CB_BAD_RGB: [number, number, number] = [255, 107, 87];
const CB_GOOD_RGB: [number, number, number] = [92, 230, 196];
const CB_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const CB_NUM = '"SF Pro Display", "Helvetica Neue", "PingFang SC", sans-serif';
const CB_OUT = 0.5; // 最后 0.5s 收走(参考 6.7→7.2)
const CB_SAFE = 0.96; // 字宽是估算的,留一点余量
/** 居中构图的设计框:参考作品各块的外包围 x72–1848 / y34–1042 */
const CB_SPREAD = { w: 1776, h: 1008, cy: 538, cardCy: 400, cardW: 470, cardMaxW: 628, titleW: 760, barsW: 1240 };
const CB_COL_W = 580; // 左右侧一列:120 → 700(人脸线)
const CB_GAP = 16;

const cbProg = (t: number, a: number, d: number) => (t <= a ? 0 : t >= a + d ? 1 : (t - a) / d); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const cbOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const cbOutQuart = (x: number) => 1 - Math.pow(1 - x, 4);
const cbInCubic = (x: number) => x * x * x;
const cbInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** 阻尼弹簧:0 → 1,带一次小回弹(s 是秒) */
const cbSpring = (s: number, k: number, w: number) => (s <= 0 ? 0 : 1 - Math.exp(-k * s) * Math.cos(w * s));
const cbLerp = (a: number, b: number, x: number) => a + (b - a) * x;
const cbMid = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* ── 长内容排版:先换行(最多两行、自然断开),两行还放不下再缩字号,有下限 ── */
type CbCh = { c: string; k: boolean };
const cbIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const cbIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const cbEm = (c: string) =>
  cbIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z]/.test(c) ? 0.68 : /[0-9]/.test(c) ? 0.6 : /[a-z]/.test(c) ? 0.56 : 0.4;
const cbW = (cs: CbCh[], fs: number, ls = 0) => cs.reduce((w, ch) => w + (cbEm(ch.c) + ls) * fs, 0);
const cbStr = (s: string, fs: number, ls = 0) => cbW(Array.from(s).map((c) => ({ c, k: false })), fs, ls);
/** *星号包住* 的段 = 重点 */
const cbChars = (s: string): CbCh[] =>
  s.split("*").flatMap((seg, i) => Array.from(seg).map((c) => ({ c, k: i % 2 === 1 })));
const cbTrim = (cs: CbCh[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a].c === " ") a++;
  while (b > a && cs[b - 1].c === " ") b--;
  return cs.slice(a, b);
};
const CB_NO_HEAD = /[，。、！？：；,.!?:;）)」』》”’·…]/; // 不放行首
/** 一分为二:不拆英文单词/数字、行首不放标点、尽量不拆重点词,在两行最均衡的地方断 */
function cbSplit2(cs: CbCh[]): [CbCh[], CbCh[]] | null {
  const w = cs.map((ch) => cbEm(ch.c));
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1].c;
    const b = cs[i].c;
    if (cbIsWord(a) && cbIsWord(b)) continue;
    if (CB_NO_HEAD.test(b)) continue;
    const cost = Math.max(acc, total - acc) * (cs[i - 1].k && cs[i].k ? 1.25 : 1) * (a === " " || b === " " ? 0.97 : 1);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  return best ? [cbTrim(cs.slice(0, best.at)), cbTrim(cs.slice(best.at))] : null;
}
/** 下限字号两行还放不下:按宽度贪心折成多行(宁可多一行也不出卡) */
function cbGreedy(cs: CbCh[], fs: number, ls: number, maxW: number) {
  const lines: CbCh[][] = [];
  let cur: CbCh[] = [];
  cs.forEach((ch) => {
    if (cur.length && cbW([...cur, ch], fs, ls) > maxW) {
      lines.push(cbTrim(cur));
      cur = ch.c === " " ? [] : [ch];
    } else cur.push(ch);
  });
  if (cur.length) lines.push(cbTrim(cur));
  return lines.filter((l) => l.length);
}
type CbFit = { fs: number; lines: CbCh[][] };
/** 定字号和断行:单行原字号 → 单行微缩到 oneMin → 两行(从原字号往下缩到 min) → min 字号多行兜底 */
function cbFit(cs: CbCh[], maxW: number, base: number, oneMin: number, min: number, ls = 0): CbFit {
  cs = cbTrim(cs);
  if (!cs.length) return { fs: base, lines: [] };
  for (let fs = base; fs >= oneMin; fs--) if (cbW(cs, fs, ls) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? cbSplit2(cs) : null;
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(cbW(two[0], fs, ls), cbW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  for (let fs = oneMin - 1; fs >= min; fs--) if (cbW(cs, fs, ls) <= maxW) return { fs, lines: [cs] };
  return { fs: min, lines: cbGreedy(cs, min, ls, maxW) };
}
/** 一行拆成 普通段 / 重点段 */
const cbSegs = (line: CbCh[]) => {
  const segs: { k: boolean; s: string }[] = [];
  line.forEach((ch) => {
    const last = segs[segs.length - 1];
    if (last && last.k === ch.k) last.s += ch.c;
    else segs.push({ k: ch.k, s: ch.c });
  });
  return segs;
};
/** 数值字符串 → 前缀 / 数 / 后缀,数字跟着条长计数;没有数字就原样显示 */
function cbNum(s: string) {
  const m = s.match(/^(.*?)(\d[\d,]*(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  const raw = m[2];
  const dec = raw.includes(".") ? raw.split(".")[1].length : 0;
  return { pre: m[1], val: parseFloat(raw.replace(/,/g, "")), dec, comma: raw.includes(","), suf: m[3] };
}
function cbCount(s: string, k: number) {
  const n = cbNum(s);
  if (!n) return s;
  const v = n.val * Math.max(0, Math.min(1, k));
  let txt = v.toFixed(n.dec);
  if (n.comma) txt = Number(txt).toLocaleString("en-US", { minimumFractionDigits: n.dec, maximumFractionDigits: n.dec });
  return n.pre + txt + n.suf;
}
function cbAccentRgb(accent: string): [number, number, number] {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#5fa0fa";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const cbRgba = (c: [number, number, number], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/* ── 各块排版(只算尺寸,画法在组件里) ── */
function cbTitleLayout(kicker: string, title: string, W: number) {
  const avail = (W - 80) * CB_SAFE;
  const kc = Array.from(kicker.trim()).map((c) => ({ c, k: false }));
  const kick = kc.length ? cbFit(kc, avail, 18, 18, 18, 0.02) : null;
  const rows = title.split("\n").map(cbChars).map(cbTrim).filter((r) => r.length);
  let head: CbFit;
  if (rows.length > 1) {
    // 手动分了行:整体缩到最宽那行放得下,下限还放不下就各自折行
    let fs = 54;
    while (fs > 44 && Math.max(...rows.map((r) => cbW(r, fs))) > avail) fs--;
    head = { fs, lines: rows.flatMap((r) => (cbW(r, fs) <= avail ? [r] : cbGreedy(r, fs, 0, avail))) };
  } else head = cbFit(rows[0] ?? [], avail, 54, 48, 44);
  const kickH = kick ? kick.lines.length * 22 : 0;
  const headTop = kick ? 24 + kickH : 22;
  const lh = Math.round(head.fs * (64 / 54));
  const H = headTop + head.lines.length * lh + (kick ? 16 : 22);
  const need = Math.max(kick ? cbW(kc, 18, 0.02) : 0, ...rows.map((r) => cbW(r, 54))) / CB_SAFE + 80;
  return { kick, head, headTop, lh, H, need };
}
type CbTitleL = ReturnType<typeof cbTitleLayout>;

function cbParseCard(s: string) {
  const [badge, head, ...rest] = s.split("~");
  return {
    badge: (badge ?? "").trim(),
    head: (head ?? "").trim(),
    rows: rest.join("~").split("\n").map((r) => r.trim()).filter(Boolean),
  };
}
function cbCardNeed(c: ReturnType<typeof cbParseCard>) {
  const badgeW = c.badge ? 8 + 28 + 10 + cbStr(c.badge, 20) + 16 : 0;
  return Math.max(badgeW, cbStr(c.head, 40, 0.025), ...c.rows.map((r) => cbW(cbChars(r), 26) + 22)) / CB_SAFE + 66;
}
function cbCardLayout(c: ReturnType<typeof cbParseCard>, W: number) {
  const inner = (W - 66) * CB_SAFE;
  const badgeFs = c.badge ? cbMid(Math.floor((inner - 62) / Math.max(1, cbStr(c.badge, 1))), 14, 20) : 20;
  const h3 = cbFit(Array.from(c.head).map((ch) => ({ c: ch, k: false })), inner, 40, 34, 30, 0.025);
  const rows = c.rows.map((r) => cbFit(cbChars(r), inner - 22, 26, 22, 20));
  const h3Top = c.badge ? 88 : 34;
  const h3LH = Math.round(h3.fs * 1.2);
  const linesTop = h3Top + h3.lines.length * h3LH + (h3.lines.length ? 22 : 0);
  const rowLH = (f: CbFit) => Math.round(f.fs * (36 / 26));
  const rowTops: number[] = [];
  let y = linesTop;
  rows.forEach((f) => {
    rowTops.push(y);
    y += f.lines.length * rowLH(f) + 10;
  });
  const H = Math.round((rows.length ? y - 10 : linesTop - (h3.lines.length ? 22 : 0)) + 28);
  return { badgeFs, h3, h3Top, h3LH, rows, rowTops, rowLH, H };
}
type CbCardL = ReturnType<typeof cbCardLayout>;

function cbBarsLayout(p: { barALabel: string; barAVal: string; barBLabel: string; barBVal: string; barNote: string; head: boolean }, pb: number, W: number) {
  const inner = W - 88;
  const labA = cbFit(Array.from(p.barALabel).map((c) => ({ c, k: false })), inner * CB_SAFE, 22, 20, 18);
  const labB = cbFit(Array.from(p.barBLabel).map((c) => ({ c, k: false })), inner * CB_SAFE, 22, 20, 18);
  const valAW = cbStr(p.barAVal, 44) * 1.04;
  const valBW = cbStr(p.barBVal, 44) * 1.04;
  const verdictW = p.barNote.trim() ? cbStr(p.barNote, 32) * 1.06 + 44 : 0;
  const base = Math.max(valAW, valBW) + 24;
  let below = false;
  let track = Math.min(920, inner - Math.max(base, verdictW + 24));
  // 结论药丸放在轨道右边挤得太窄,或会撞上 B 的数字 → 挪到 B 轨道下方(右端对齐尺寸线)
  if (verdictW && (track < inner * 0.6 || (track * pb) / 100 + 18 + valBW > track + 16)) {
    below = true;
    track = Math.min(920, inner - base);
  }
  track = Math.max(120, track);
  const rowsTop = p.head ? 60 : 26;
  const tA = labA.lines.length * 28 + 8;
  const hA = tA + 34 + 16;
  const topB = rowsTop + hA + 4;
  const tB = labB.lines.length * 28 + 8;
  const hB = tB + 34 + 16 + (below ? 66 : 0);
  return { labA, labB, valAW, valBW, verdictW, below, track, rowsTop, tA, hA, topB, tB, hB, H: topB + hB + 14 };
}
type CbBarsL = ReturnType<typeof cbBarsLayout>;

function CompareBarsPlate({ params, playToken }: EffectProps<CompareBarsParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉标题 / 两张卡 / 量级条的深色底板和正例边框光;色条、徽标、条、药丸是内容保留
  const { position, kicker, title, cardBad, cardGood, barALabel, barAVal, barAPct, barBLabel, barBVal, barBPct, barNote, times, accent } = params;
  const barHead = (params.barHead ?? "").trim();
  const barUnit = (params.barUnit ?? "").trim();
  const tp = params as CompareBarsParams & { __start?: number; __end?: number; scale?: number; __scale?: number; vTier?: string; centerOnStage?: boolean };
  const tRaw = useCardElapsed(tp, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const ratio: string = useStageRatio();
  const vertical = ratio === "v";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(tRaw, D));
  const EX = D - CB_OUT / spd;
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => cbProg(t, a + o / spd, d / spd);
  // 卡点 a 之后的流逝秒数(按 1 倍速计),给弹簧/呼吸/扫光用(D 已被卡片时长占用,故叫 DE)
  const DE = (a: number, o = 0) => (t - a) * spd - o;

  const ts = times.split("|").map((x) => parseFloat(x.trim()));
  const beat = (i: number) => (Number.isFinite(ts[i]) ? ts[i] : BEAT_FALLBACK[i]);
  const T = { title: beat(0), bad: beat(1), good: beat(2), barA: beat(3), barB: beat(4) };

  const aValue = chartNumber(barAVal);
  const bValue = chartNumber(barBVal);
  const derived = aValue !== null && bValue !== null ? relativeBars(aValue, bValue) : null;
  const pa = Math.max(0, Math.min(100, params.autoData && derived ? derived[0] : barAPct));
  const pb = Math.max(0, Math.min(100, params.autoData && derived ? derived[1] : barBPct));

  const bad = cbParseCard(cardBad);
  const good = cbParseCard(cardGood);
  const barsIn = { barALabel, barAVal, barBLabel, barBVal, barNote, head: !!(barHead || barUnit) };

  // ── 构图 ──
  const s = Math.max(0.2, (Number(tp.scale) || 1) * (Number(tp.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  type Box = { x: number; y: number; w: number };
  let Wg!: number;
  let Hg!: number;
  let fz = 1;
  let TL!: CbTitleL;
  let LB!: CbCardL;
  let LG!: CbCardL;
  let BL!: CbBarsL;
  let bTitle!: Box;
  let bBad!: Box;
  let bGood!: Box;
  let bBars!: Box;
  const rootStyle: CSSProperties = {};
  let anchor = position;

  const stack = (W: number, sideBySide: boolean) => {
    TL = cbTitleLayout(kicker, title, W);
    const cw = sideBySide ? (W - 20) / 2 : W;
    LB = cbCardLayout(bad, cw);
    LG = cbCardLayout(good, cw);
    BL = cbBarsLayout(barsIn, pb, W);
    bTitle = { x: 0, y: 0, w: W };
    let y = TL.H + CB_GAP;
    if (sideBySide) {
      const ch = Math.max(LB.H, LG.H);
      LB = { ...LB, H: ch };
      LG = { ...LG, H: ch };
      bBad = { x: 0, y, w: cw };
      bGood = { x: cw + 20, y, w: cw };
      y += ch + CB_GAP;
    } else {
      bBad = { x: 0, y, w: W };
      y += LB.H + CB_GAP;
      bGood = { x: 0, y, w: W };
      y += LG.H + CB_GAP;
    }
    bBars = { x: 0, y, w: W };
    return y + BL.H;
  };

  if (vertical) {
    // 竖版:一列。宽只受「不出画」约束,按大小算、不按拖动算(拖动整组平移、不变窄)
    const W = Math.round(Math.min(984, 984 / s));
    const sbs = Math.max(cbCardNeed(bad), cbCardNeed(good)) <= (W - 20) / 2;
    Wg = W;
    Hg = stack(W, sbs);
    const tier = tp.vTier;
    // 人不让位:放在下半屏衣服区;半让 / 全让:挂在顶部特效区(半让人像从 y700 起,头顶约 y900;全让小窗在右下)
    const [top, bottom] = tier === "half" ? [96, 900] : tier === "full" ? [96, 1300] : [1150, 1872];
    fz = Math.min(1, (bottom - top) / Hg, (1920 - 96) / (Hg * s));
    anchor = "center";
    const h = Hg * fz;
    Object.assign(rootStyle, {
      top: tier === "half" || tier === "full" ? top : bottom - h,
      ["--anchor-tf" as string]: "translateX(-50%)",
      transformOrigin: tier === "half" || tier === "full" ? "50% 0" : "50% 100%",
    });
  } else if (position === "center") {
    // 居中:参考作品的分布式构图。躲脸按默认大小算;拉大时先把两侧往里收、上下往里收,还不够才整体缩
    const cardW = Math.round(cbMid(Math.max(cbCardNeed(bad), cbCardNeed(good)), CB_SPREAD.cardW, CB_SPREAD.cardMaxW));
    LB = cbCardLayout(bad, cardW);
    LG = cbCardLayout(good, cardW);
    const ch = Math.max(LB.H, LG.H);
    LB = { ...LB, H: ch };
    LG = { ...LG, H: ch };
    const t0 = cbTitleLayout(kicker, title, CB_SPREAD.titleW);
    const titleW = Math.round(cbMid(t0.need, CB_SPREAD.titleW, 1200));
    TL = titleW === CB_SPREAD.titleW ? t0 : cbTitleLayout(kicker, title, titleW);
    BL = cbBarsLayout(barsIn, pb, CB_SPREAD.barsW);
    const wMin = Math.max(cardW * 2 + 160, CB_SPREAD.barsW, titleW);
    const hMin = TL.H + ch + BL.H + 48;
    const wMax = (1920 - 96) / s;
    const hMax = (1080 - 60) / s;
    Wg = Math.max(wMin, Math.min(CB_SPREAD.w, wMax));
    Hg = Math.max(hMin, Math.min(CB_SPREAD.h, hMax));
    fz = Math.min(1, wMax / Wg, hMax / Hg);
    const cardY = cbMid(CB_SPREAD.cardCy - ch / 2, TL.H + 24, Hg - BL.H - 24 - ch);
    bTitle = { x: (Wg - titleW) / 2, y: 0, w: titleW };
    bBad = { x: 0, y: cardY, w: cardW };
    bGood = { x: Wg - cardW, y: cardY, w: cardW };
    bBars = { x: (Wg - CB_SPREAD.barsW) / 2, y: Hg - BL.H, w: CB_SPREAD.barsW };
    rootStyle.top = CB_SPREAD.cy; // 整组中心固定在 y538(参考作品的位置)
  } else {
    // 左侧 / 右侧:叠成一列。人脸线只按默认大小、默认位置算;出画按真实大小和偏移算(离画面边 48)
    const outAt = (x: number) => (position === "right" ? (1920 - 120 + x - 48) / s : (1920 - 48 - 120 - x) / s);
    // 锁住版式(默认):列宽按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
    const outW = params.reflowOnDrag ? outAt(ox) : outAt(0);
    const W = Math.round(Math.max(360, Math.min(CB_COL_W, outW)));
    Wg = W;
    Hg = stack(W, false);
    fz = Math.min(1, (1080 - 96) / Hg, (1080 - 96) / (Hg * s), lockFit(params.reflowOnDrag, outAt(ox), outAt(0), W));
    const halfH = (Hg * fz * s) / 2;
    const cy = 540 + oy;
    const shift = cy - halfH < 48 ? 48 - (cy - halfH) : cy + halfH > 1032 ? 1032 - (cy + halfH) : 0;
    rootStyle.top = 540 + shift / s;
    if (position === "right" && tp.centerOnStage !== true) rootStyle.transformOrigin = "right center";
  }
  // ── 时间轴(照搬 renderAt) ──
  const fin = Number.isFinite(D);
  const exBars = fin ? cbInCubic(P(EX, 0, 0.4)) : 0;
  const exCards = fin ? cbInCubic(P(EX, 0.05, 0.4)) : 0;
  const exTitle = fin ? cbInCubic(P(EX, 0.1, 0.4)) : 0;
  const acc = cbAccentRgb(accent);
  const dimText = (a: number) => `rgba(255,255,255,${bare ? 0.88 : a})`;
  const plate = (r: number): CSSProperties =>
    bare
      ? { borderRadius: r }
      : {
          borderRadius: r, background: "rgba(13,14,19,0.80)", border: "1px solid rgba(255,255,255,0.10)", boxSizing: "border-box",
          boxShadow: "0 18px 50px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.06)",
        };
  const textLayer: CSSProperties = bare ? { filter: BARE_SHADOW } : {};

  // ── 标题 ──
  const titleNode = (() => {
    const pp = cbOutCubic(P(T.title, 0, 0.45));
    const headChars = TL.head.lines.flat();
    const n = headChars.length;
    const step = Math.min(0.04, 1.2 / Math.max(1, n)); // 字多时逐字间隔收紧,整句不拖太久
    const kickStep = Math.min(0.012, 0.6 / Math.max(1, TL.kick ? TL.kick.lines.flat().length : 1));
    let ci = 0;
    let ki = 0;
    let si = 0;
    return (
      <div
        style={{
          position: "absolute", left: bTitle.x, top: bTitle.y, width: bTitle.w, height: TL.H, textAlign: "center", pointerEvents: "auto",
          opacity: 1 - exTitle, transform: `translateY(${(-exTitle * 24).toFixed(2)}px)`,
        }}
      >
        <div style={{ position: "absolute", inset: 0, ...plate(22), opacity: pp, transform: `scaleX(${cbLerp(0.6, 1, pp).toFixed(4)})` }} />
        <div style={{ position: "absolute", inset: 0, ...textLayer }}>
          {TL.kick && (
            <div data-small-text="kicker" style={{ position: "absolute", left: 0, right: 0, top: 20, fontSize: TL.kick.fs, lineHeight: "22px", fontWeight: 600, color: dimText(0.62), whiteSpace: "nowrap" }}>
              {TL.kick.lines.map((line, li) => (
                <div key={li}>
                  {line.map((ch, j) => {
                    const pe = cbOutCubic(P(T.title, 0.05 + ki++ * kickStep, 0.4));
                    return (
                      <span key={j} style={{ display: "inline-block", whiteSpace: "pre", width: ch.c === " " ? 6 : undefined, opacity: pe, transform: `translateX(${((1 - pe) * 10).toFixed(2)}px)` }}>
                        {ch.c}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
          <div data-fx-role="label" style={{ position: "absolute", left: 0, right: 0, top: TL.headTop, fontSize: TL.head.fs, lineHeight: `${TL.lh}px`, fontWeight: 700, color: "#F4F5F7", whiteSpace: "nowrap" }}>
            {TL.head.lines.map((line, li) => {
              // 一行拆成段:重点段包一层,里面先放荧光笔再放字
              const runs: { k: boolean; chs: CbCh[] }[] = [];
              line.forEach((ch) => {
                const last = runs[runs.length - 1];
                if (last && last.k === ch.k) last.chs.push(ch);
                else runs.push({ k: ch.k, chs: [ch] });
              });
              const charNode = (ch: CbCh, key: number) => {
                const i = ci++;
                const ph = cbOutCubic(P(T.title, 0.12 + i * step, 0.5));
                const style: CSSProperties = { display: "inline-block", whiteSpace: "pre", opacity: ph, filter: ph < 1 ? `blur(${((1 - ph) * 8).toFixed(2)}px)` : "none" };
                let y = (1 - ph) * 28;
                if (ch.k) {
                  const j = si++;
                  const pc = P(T.title, 0.65 + j * 0.07, 0.25);
                  style.color = `rgb(${[0, 1, 2].map((q) => Math.round(cbLerp([244, 244, 247][q], acc[q], pc))).join(",")})`;
                  style.position = "relative";
                  y += Math.sin(Math.PI * P(T.title, 0.65 + j * 0.07, 0.3)) * -6;
                }
                style.transform = `translateY(${y.toFixed(2)}px)`;
                return <span key={key} style={style}>{ch.c}</span>;
              };
              return (
                <div key={li}>
                  {runs.map((r, ri) => {
                    if (!r.k) return r.chs.map((ch, j) => charNode(ch, ri * 1000 + j));
                    const mk = cbInOut(P(T.title, 0.65 + si * 0.07, 0.45));
                    return (
                      <span key={ri} style={{ position: "relative", display: "inline-block" }}>
                        <span
                          style={{
                            position: "absolute", left: -6, right: -6, bottom: 6 * (TL.head.fs / 54), height: 18 * (TL.head.fs / 54), borderRadius: 4,
                            background: cbRgba(acc, 0.3), transformOrigin: "left center", transform: `scaleX(${mk.toFixed(4)})`,
                          }}
                        />
                        {r.chs.map((ch, j) => charNode(ch, j))}
                      </span>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  })();

  // ── 卡片:从外侧弹簧滑入,内部依次出现 ──
  const rise = (p: number, dy: number): CSSProperties => ({ opacity: p, transform: `translateY(${((1 - p) * dy).toFixed(2)}px)` });
  const cardNode = (which: "bad" | "good") => {
    const isBad = which === "bad";
    const c = isBad ? bad : good;
    const L = isBad ? LB : LG;
    const box = isBad ? bBad : bGood;
    const start = isBad ? T.bad : T.good;
    const dir = isBad ? -1 : 1;
    const col = isBad ? CB_BAD : CB_GOOD;
    const rgb = isBad ? CB_BAD_RGB : CB_GOOD_RGB;
    const sp = cbSpring(DE(start), 7, 10);
    let op = cbOutCubic(P(start, 0, 0.35));
    const float = Math.sin(t * spd * 1.4 + (dir > 0 ? 1.7 : 0)) * 3 * op;
    const x = (1 - sp) * 70 * dir + exCards * 60 * dir;
    op *= 1 - exCards;
    // 正例出现后,反例退半步(注意力交接)
    if (isBad) op *= cbLerp(1, 0.62, cbInOut(P(T.good, 0.2, 0.5)));
    const pathLen = isBad ? 26 : 18;
    const dash = pathLen * (1 - cbInOut(P(start, 0.25, 0.35)));
    // 正例边框亮一下,然后保持微弱呼吸
    const pulse = P(T.good, 0.45, 0.9);
    const breathe = DE(T.good) > 1.35 ? 0.18 + 0.08 * Math.sin(DE(T.good) * 2.6) : 0;
    const glow = (pulse > 0 && pulse < 1 ? Math.sin(Math.PI * pulse) * 0.9 : 0) + breathe * (pulse >= 1 ? 1 : 0);
    let lineI = 0;
    return (
      <div
        key={which}
        data-fx-role="group"
        style={{
          position: "absolute", left: box.x, top: box.y, width: box.w, height: L.H, ...plate(22), pointerEvents: "auto",
          opacity: op, transform: `translate(${x.toFixed(2)}px,${float.toFixed(2)}px) scale(${cbLerp(0.94, 1, sp).toFixed(4)})`,
        }}
      >
        <div
          style={{
            position: "absolute", left: 0, top: 26, bottom: 26, width: 5, borderRadius: "0 4px 4px 0", background: col,
            transform: `scaleY(${cbOutQuart(P(start, 0.1, 0.4)).toFixed(4)})`,
          }}
        />
        {!isBad && !bare && (
          <div style={{ position: "absolute", inset: -1, borderRadius: 22, border: `2px solid ${CB_GOOD}`, pointerEvents: "none", opacity: glow }} />
        )}
        <div style={{ position: "absolute", inset: 0, ...textLayer }}>
          {c.badge && (
            <div
              style={{
                position: "absolute", left: 36, top: 32, height: 40, display: "flex", alignItems: "center", gap: 10, padding: "0 16px 0 8px",
                borderRadius: 20, fontSize: L.badgeFs, fontWeight: 600, whiteSpace: "nowrap", color: col, background: cbRgba(rgb, bare ? 0.24 : 0.16),
                ...rise(cbOutCubic(P(start, 0.12, 0.35)), 12),
              }}
            >
              <svg width="28" height="28" viewBox="0 0 28 28" style={{ flex: "none" }}>
                <circle cx="14" cy="14" r="12" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.5" />
                <path
                  d={isBad ? "M9.5 9.5 L18.5 18.5 M18.5 9.5 L9.5 18.5" : "M8.5 14.5 L12.5 18.5 L19.5 10"}
                  fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
                  strokeDasharray={pathLen} strokeDashoffset={dash.toFixed(2)}
                />
              </svg>
              {c.badge}
            </div>
          )}
          {L.h3.lines.length > 0 && (
            <div
              data-fx-role="warning"
              style={{
                position: "absolute", left: 36, top: L.h3Top, fontSize: L.h3.fs, lineHeight: `${L.h3LH}px`, fontWeight: 700, letterSpacing: "0.025em",
                color: "#F4F5F7", whiteSpace: "nowrap", ...rise(cbOutCubic(P(start, 0.2, 0.4)), 16),
              }}
            >
              {L.h3.lines.map((ln, i) => <div key={i}>{ln.map((ch) => ch.c).join("")}</div>)}
            </div>
          )}
          {L.rows.map((f, ri) => {
            const lh = L.rowLH(f);
            return (
              <div
                key={ri}
                data-fx-role="warning"
                style={{
                  position: "absolute", left: 36, right: 30, top: L.rowTops[ri], fontSize: f.fs, lineHeight: `${lh}px`,
                  color: `rgba(244,245,247,${bare ? 0.94 : 0.86})`, whiteSpace: "nowrap",
                  ...rise(cbOutCubic(P(start, 0.34 + lineI++ * 0.12, 0.4)), 14),
                }}
              >
                <i style={{ position: "absolute", left: 0, top: lh / 2 - 4, width: 8, height: 8, borderRadius: "50%", background: col }} />
                {f.lines.map((ln, li) => (
                  <div key={li} style={{ paddingLeft: 22 }}>
                    {cbSegs(ln).map((sg, si) =>
                      sg.k ? (
                        <span key={si} style={{ color: col, fontWeight: 700, whiteSpace: "pre" }}>{sg.s}</span>
                      ) : (
                        <span key={si} style={{ whiteSpace: "pre" }}>{sg.s}</span>
                      ),
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // ── 量级条 ──
  const barsNode = (() => {
    const TR = BL.track;
    const P_A = pa / 100;
    const P_B = pb / 100;
    const pin = cbOutCubic(P(T.barA, -0.25, 0.45));
    // 条 A
    const la = cbOutCubic(P(T.barA, 0, 0.35));
    const faK = cbOutQuart(P(T.barA, 0.1, 1.0));
    const aDim = cbInOut(P(T.barB, 0.6, 0.5));
    // 条 B:短条带一点弹性
    const lb = cbOutCubic(P(T.barB, 0, 0.35));
    const fbRaw = P(T.barB, 0.1, 0.6);
    const fbK = fbRaw >= 1 ? cbSpring(0.6, 9, 12) : cbSpring(fbRaw * 0.6, 9, 12);
    const bw = TR * P_B * fbK;
    const sh = (DE(T.barB, 0.8) * 0.55) % 1;
    const sheenL = DE(T.barB, 0.8) > 0 ? cbLerp(-60, bw + 60, sh) : -80;
    // 差距:虚线幽灵段(本来要花的那一截)+ 尺寸线从 A 的终点拉回到 B 的数字后面
    const aEnd = TR * P_A;
    const bEnd = TR * P_B;
    const gp = cbOutCubic(P(T.barB, 0.55, 0.45));
    const gEnd = bEnd + 18 + BL.valBW + 16;
    const dp = cbInOut(P(T.barB, 0.65, 0.5));
    const hasGhost = aEnd - bEnd > 24;
    const hasDim = aEnd - gEnd > 24;
    const vsp = cbSpring(DE(T.barB, 0.95), 8, 13);
    const valStyle: CSSProperties = { position: "absolute", fontFamily: CB_NUM, fontVariantNumeric: "tabular-nums", fontSize: 44, fontWeight: 700, lineHeight: "52px", whiteSpace: "nowrap" };
    const labStyle = (f: CbFit): CSSProperties => ({ position: "absolute", left: 0, top: 0, fontSize: f.fs, lineHeight: "28px", fontWeight: 600, color: `rgba(244,245,247,${bare ? 0.92 : 0.82})`, whiteSpace: "nowrap" });
    const trackBg = bare ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.05)";
    return (
      <div
        style={{
          position: "absolute", left: bBars.x, top: bBars.y, width: bBars.w, height: BL.H, ...plate(22), pointerEvents: "auto",
          opacity: pin * (1 - exBars), transform: `translateY(${((1 - pin) * 30 + exBars * 30).toFixed(2)}px)`,
        }}
      >
        <div style={{ position: "absolute", inset: 0, ...textLayer }}>
          {barsIn.head && (
            <div style={{ position: "absolute", left: 44, right: 44, top: 22, height: 26, display: "flex", justifyContent: "space-between", gap: 24, fontSize: 18, fontWeight: 600, color: dimText(0.55), whiteSpace: "nowrap", overflow: "hidden" }}>
              <span>{barHead}</span>
              <span>{barUnit}</span>
            </div>
          )}
          <div style={{ position: "absolute", left: 44, top: BL.rowsTop, width: bBars.w - 88, height: BL.hA, ...rise(la, 10) }}>
            <div data-small-text="barALabel" style={labStyle(BL.labA)}>
              {BL.labA.lines.map((l, i) => <div key={i}>{l.map((ch) => ch.c).join("")}</div>)}
            </div>
            <div style={{ position: "absolute", left: 0, top: BL.tA, width: TR, height: 34, borderRadius: 8, background: trackBg }}>
              <div
                data-fx-role="bar"
                style={{
                  position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 8, overflow: "hidden", width: (TR * P_A * faK).toFixed(2) + "px",
                  backgroundColor: CB_BAD, backgroundImage: "repeating-linear-gradient(-45deg, rgba(255,255,255,0.0) 0 10px, rgba(255,255,255,0.13) 10px 20px)",
                  backgroundPosition: `${(t * spd * 26).toFixed(2)}px 0`, opacity: cbLerp(1, 0.7, aDim),
                }}
              />
            </div>
            <div style={{ ...valStyle, color: CB_BAD, left: TR + 24, top: BL.tA - 10, opacity: cbOutCubic(P(T.barA, 0.15, 0.3)) }}>
              {cbCount(barAVal, faK)}
            </div>
          </div>
          <div style={{ position: "absolute", left: 44, top: BL.topB, width: bBars.w - 88, height: BL.hB, ...rise(lb, 10) }}>
            <div data-small-text="barBLabel" style={labStyle(BL.labB)}>
              {BL.labB.lines.map((l, i) => <div key={i}>{l.map((ch) => ch.c).join("")}</div>)}
            </div>
            <div style={{ position: "absolute", left: 0, top: BL.tB, width: TR, height: 34, borderRadius: 8, background: trackBg }}>
              {hasGhost && (
                <div style={{ position: "absolute", top: 0, height: 34, left: bEnd, width: aEnd - bEnd, borderRadius: 8, border: "2px dashed rgba(92,230,196,0.35)", boxSizing: "border-box", opacity: gp }} />
              )}
              {hasDim && (
                <div
                  style={{
                    position: "absolute", top: 17, height: 0, left: gEnd, width: aEnd - gEnd, borderTop: "2px solid rgba(92,230,196,0.55)",
                    transformOrigin: "right center", transform: `scaleX(${dp.toFixed(4)})`, opacity: dp > 0 ? 1 : 0,
                  }}
                >
                  <div style={{ position: "absolute", right: -1, top: -9, width: 2, height: 16, background: "rgba(92,230,196,0.8)" }} />
                </div>
              )}
              <div data-fx-role="bar" style={{ position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 8, overflow: "hidden", width: bw.toFixed(2) + "px", background: `linear-gradient(90deg, ${CB_GOOD2}, ${CB_GOOD})` }}>
                <div style={{ position: "absolute", top: 0, bottom: 0, width: 60, left: sheenL, background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.55), rgba(255,255,255,0))" }} />
              </div>
            </div>
            <div style={{ ...valStyle, color: CB_GOOD, left: bw + 18, top: BL.tB - 10, opacity: cbOutCubic(P(T.barB, 0.2, 0.3)) }}>
              {cbCount(barBVal, fbRaw >= 1 || P_B <= 0 ? 1 : Math.min(1, bw / (TR * P_B)))}
            </div>
            {BL.verdictW > 0 && (
              <div
                data-small-text="barNote"
                style={{
                  position: "absolute", height: 56, padding: "0 22px", borderRadius: 28, display: "flex", alignItems: "center", boxSizing: "border-box",
                  ...(BL.below ? { left: Math.max(0, aEnd - BL.verdictW), top: BL.tB + 34 + 10 } : { left: TR + 24, top: BL.tB - 12 }),
                  background: CB_GOOD, color: "#062B22", fontSize: 32, fontWeight: 800, whiteSpace: "nowrap", transformOrigin: BL.below ? "right center" : "left center",
                  boxShadow: "0 8px 28px rgba(92,230,196,0.35)",
                  opacity: cbOutCubic(P(T.barB, 0.95, 0.2)), transform: `scale(${cbLerp(0.6, 1, vsp).toFixed(4)})`,
                }}
              >
                {barNote}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  })();

  return (
    <div
      className={`hud cbx hud-anchor hud-anchor--${anchor} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责。
      // 根元素 = 各块的外包围(拖动整组平移);透明空白处不接鼠标,只有各块能点中
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
        ...rootStyle,
        width: Wg * fz,
        height: Hg * fz,
        opacity: 1,
        pointerEvents: "none",
      }}
    >
      <div style={{ position: "relative", width: Wg, height: Hg, fontFamily: CB_FONT, transformOrigin: "0 0", transform: fz < 1 ? `scale(${fz.toFixed(4)})` : undefined }}>
        {barsNode}
        {cardNode("bad")}
        {cardNode("good")}
        {titleNode}
      </div>
    </div>
  );
}

/** 外壳:开了「醒目 · 垫底板」(或精修·无底板)走照搬版,否则原卡一点不变 */
function CompareBars(props: EffectProps<CompareBarsParams>) {
  return useEmph() === "plate" ? <CompareBarsPlate {...props} /> : <CompareBarsClassic {...props} />;
}

export const compareBarsDef: EffectDef<CompareBarsParams> = {
  id: "compare-bars",
  vTier: "half",
  name: "CompareBars",
  description: "派与不派 · 反例/正例徽标卡 + 一长一短量级条",
  tags: ["对撞并置", "生长描画"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    kicker: "COMPARE · 眉题写英文",
    title: "两种做法,*差一个量级*",
    cardBad: "不这么做~问题写在这里~*后果*写在这里,星号会变色",
    cardGood: "这么做~做法写在这里~*好处*写在这里,星号会变色",
    barALabel: "做法 A · 每次平均",
    barAVal: "243K",
    barAPct: 100,
    barBLabel: "做法 B · 每次平均",
    barBVal: "52K",
    barBPct: 21,
    autoData: true,
    barNote: "轻约 5 倍",
    times: "0.3|1.2|2.4|4.0|5.2",
    accent: "blue",
    barHead: "同一个任务 · 同一口径",
    barUnit: "单位 / 次",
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
    { key: "cardBad", label: "反例卡(徽标~标题~正文)", type: "textarea", rows: 2 },
    { key: "cardGood", label: "正例卡(徽标~标题~正文)", type: "textarea", rows: 2 },
    { key: "barALabel", label: "条A名目(红长条)", type: "text" },
    { key: "barAVal", label: "条A数值", type: "text" },
    { key: "autoData", label: "按数值自动计算条长", type: "toggle" },
    { key: "barAPct", label: "条A长度(%)", type: "range", min: 10, max: 100, step: 1, unit: "%" },
    { key: "barBLabel", label: "条B名目(绿短条)", type: "text" },
    { key: "barBVal", label: "条B数值", type: "text" },
    { key: "barBPct", label: "条B长度(%)", type: "range", min: 4, max: 100, step: 1, unit: "%" },
    { key: "barNote", label: "条B结论(绿)", type: "text" },
    { key: "times", label: "5 拍秒数(标题|反例|正例|条A|条B)", type: "text" },
    { key: "accent", label: "强调色(眉题/标题)", type: "select", options: ACCENT_OPTIONS },
    { key: "barHead", label: "量级条表头(精修版,可空)", type: "text" },
    { key: "barUnit", label: "量级条单位(精修版,可空)", type: "text" },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: CompareBars,
};

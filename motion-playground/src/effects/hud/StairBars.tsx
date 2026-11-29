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
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface StairBarsParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  /** 顶部 EN 等宽 kicker */
  kicker: string;
  /** 标题,\n 分行,*星号包住*的段变强调色 */
  title: string;
  /** 柱值(数字,| 分隔,决定柱高) */
  vals: string;
  /** 柱顶数值文案(| 分隔,与 vals 对应) */
  valTexts: string;
  /** 柱底档位标签(| 分隔) */
  labels: string;
  /** 柱色(CSS 颜色,| 分隔,与 vals 对应,不够时循环;支持 var(--hud-green) 等令牌) */
  colors: string;
  /** 横向网格线数值(| 分隔) */
  grid: string;
  /** 网格线标签单位 */
  gridUnit: string;
  /** 柱下小字说明 */
  caption: string;
  /** 底注,*星号*=加粗 */
  foot: string;
  /** 4 拍点亮秒数(距卡片开始,| 分隔):标题|柱|说明|底注 */
  times: string;
  accent: string;
  /** 精修版:脉冲光圈标在哪根柱上(最后一根 / 第一根 / 最高 / 最低 / 不标) */
  focus?: "last" | "first" | "max" | "min" | "none";
  /** 精修版:柱顶趋势线(平滑虚线 / 折线虚线 / 不画) */
  trend?: "smooth" | "line" | "none";
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

const BEAT_FALLBACK = [0.3, 1.3, 3.4, 5.2];

/**
 * 分档对比柱(逐级恶化):几档同一指标从左到右升起,绿→橙→红,
 * 网格线打底,柱顶数值同色点名,底注收一句结论。
 */
function StairBarsClassic({ params, playToken }: EffectProps<StairBarsParams>) {
  const {
    position, kicker, title, vals, valTexts, labels, colors,
    grid, gridUnit, caption, foot, times, accent,
  } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as any, playToken);

  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const on = (i: number) => elapsed >= (Number.isFinite(ts[i]) ? ts[i] : BEAT_FALLBACK[i]);

  const lines = title.split("\n").map((ln) =>
    ln.split("*").map((seg, i) => ({ seg, acc: i % 2 === 1 })),
  );

  const vlist = vals.split("|").map((s) => parseFloat(s.trim())).filter((v) => Number.isFinite(v));
  const vtexts = valTexts.split("|").map((s) => s.trim());
  const llist = labels.split("|").map((s) => s.trim());
  const palette = colors.split("|").map((s) => s.trim()).filter(Boolean);
  const glist = grid.split("|").map((s) => parseFloat(s.trim())).filter((v) => Number.isFinite(v));
  const gMax = Math.max(...vlist, ...glist, 1) * 1.08;

  const footSegs = foot.split("*").map((seg, i) => ({ seg, acc: i % 2 === 1 }));

  return (
    <div
      className={`hud stb hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
      }}
    >
      <div className="stb-board">
        {kicker && (
          <div className="stb-kicker">
            <i />
            <span data-small-text="kicker">{kicker}</span>
          </div>
        )}
        <div data-fx-role="label" className={`stb-title ${on(0) ? "is-on" : ""}`}>
          {lines.map((lsegs, li) => (
            <div className="stb-title-line" key={li} style={{ transitionDelay: `${li * 160}ms` }}>
              {lsegs.map((s, si) =>
                s.acc ? <em key={si}>{s.seg}</em> : <span key={si}>{s.seg}</span>,
              )}
            </div>
          ))}
        </div>

        <div data-fx-role="group" className="stb-card">
          <div className={`stb-chart ${on(1) ? "is-on" : ""}`}>
            {glist.map((g, i) => (
              <div className="stb-grid" key={i} style={{ bottom: `${(g / gMax) * 100}%` }}>
                <span>{g}{gridUnit}</span>
              </div>
            ))}
            {vlist.map((v, i) => {
              const color = palette[i % Math.max(1, palette.length)] ?? "#999";
              return (
                <div className="stb-slot" key={i}>
                  <div className="stb-barwrap" style={{ height: `${(v / gMax) * 100}%` }}>
                    <b data-fx-role="reading" className="stb-val" style={{ color, transitionDelay: `${i * 220 + 420}ms` }}>
                      {vtexts[i] ?? v}
                    </b>
                    <i
                      data-fx-role="bar" className="stb-bar"
                      style={{ background: color, transitionDelay: `${i * 220}ms` }}
                    />
                  </div>
                  <span className="stb-label">{llist[i] ?? ""}</span>
                </div>
              );
            })}
          </div>
          <div data-fx-role="label" className={`stb-caption ${on(2) ? "is-on" : ""}`} data-small-text="caption">{caption}</div>
        </div>

        <div data-fx-role="label" className={`stb-foot ${on(3) ? "is-on" : ""}`}>
          {footSegs.map((s, si) =>
            s.acc ? <strong key={si}>{s.seg}</strong> : <span key={si}>{s.seg}</span>,
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────── 精修版(醒目 · 垫底板 / 新动效·无底板):照搬隔离 Opus 参考作品「分档柱」的 renderAt ─────────
   底板从下往上揭开 + 左缘渐变色条长出 → 眉题 / 标题浮上,重点词弹一下再画荧光底 → 基线、刻度线从左画出 →
   柱子依次带回弹长出、数值从 0 数到位并骑在柱顶 → 柱顶趋势虚线从左揭开 → 重点柱脉冲光圈 + 呼吸光晕 →
   说明逐行浮上(多段时最后一段放大)→ 分隔线 + 底注 → 最后 0.5s 往外侧滑走、模糊、淡出。
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css */
const SB_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const SB_INK = "#F4F2EE";
const SB_OUT = 0.5; // 最后 0.5s 收走(参考 5.9→6.4)
const SB_SAFE = 0.96; // 字宽是估算的,留一点余量
const SB_W0 = 456; // 参考作品卡宽(x 1424–1880)
const SB_FACE_W = 580; // 左右侧卡宽上限:120 → 700(人脸线),右侧对称 1220 → 1800
const SB_M = 48; // 离画面边
const SB_SPREAD = 1680; // 居中:文字块和柱图分到人脸两侧(x 120–1800)
/** 柱图几何(参考:图高 290,底部留 50 给档位标签,柱高满量程 215) */
const SB_CH = 290;
const SB_BASE = 50;
const SB_PLOT = 215;

type SbRgb = [number, number, number];
type SbCh = { c: string; k: boolean };

const sbProg = (t: number, a: number, d: number) => (t <= a ? 0 : t >= a + d ? 1 : (t - a) / d); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const sbOut = (x: number) => 1 - Math.pow(1 - x, 3);
const sbInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const sbIn = (x: number) => x * x * x;
/** 阻尼弹簧 0→1,带一点回弹(参考原样) */
const sbSpring = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6.5 * x) * Math.cos(9 * x));
const sbMid = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const sbRgba = (c: SbRgb, a: number) => `rgba(${c.map(Math.round).join(",")},${a})`;
const sbHex = (h: string): SbRgb => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** 柱色:绿 / 红两个令牌照参考作品的渐变(橙跟色板走);其余令牌取色盘近似色,自定义 #hex / rgb() 直接用。返回 [柱顶色, 柱底色] */
const SB_TOKEN: Record<string, [string, string]> = {
  green: ["#3DDC97", "#1F9E6A"],
  alert: ["#FF5A4E", "#C7352D"],
};
function sbColor(raw: string): [SbRgb, SbRgb] {
  const s = raw.trim();
  const key = s.match(/^var\(\s*--hud-([a-z]+)\s*\)$/i)?.[1] ?? s;
  if (SB_TOKEN[key]) return [sbHex(SB_TOKEN[key][0]), sbHex(SB_TOKEN[key][1])];
  let c: SbRgb | null = null;
  if (/^#[0-9a-fA-F]{6}$/.test(s)) c = sbHex(s);
  else if (/^#[0-9a-fA-F]{3}$/.test(s)) c = sbHex("#" + s.slice(1).split("").map((x) => x + x).join(""));
  else if (ACCENT_SWATCH[key]) c = sbHex(ACCENT_SWATCH[key]);
  else {
    const m = s.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
    if (m) c = [+m[1], +m[2], +m[3]];
  }
  const top = c ?? [153, 153, 153];
  return [top, top.map((v) => v * 0.72) as SbRgb];
}
/** 强调色:否定红照参考作品的 #FF6A5A,其余取色盘 */
function sbAccent(accent: string): SbRgb {
  if (accent === "alert") return [255, 106, 90];
  return sbHex(/^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#5fa0fa");
}

/* ── 长内容排版:先换行(自然断开),再缩字号,有下限 ── */
const sbIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const sbIsWord = (c: string) => /[A-Za-z0-9.]/.test(c);
const sbEm = (c: string) =>
  sbIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z]/.test(c) ? 0.68 : /[0-9]/.test(c) ? 0.6 : /[a-z]/.test(c) ? 0.56 : 0.42;
const sbW = (cs: SbCh[], fs: number, ls = 0) => cs.reduce((w, ch) => w + (sbEm(ch.c) + ls) * fs, 0);
const sbPlain = (s: string): SbCh[] => Array.from(s).map((c) => ({ c, k: false }));
/** *星号包住* 的段 = 重点 */
const sbStars = (s: string): SbCh[] => s.split("*").flatMap((seg, i) => Array.from(seg).map((c) => ({ c, k: i % 2 === 1 })));
const sbTrim = (cs: SbCh[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a].c === " ") a++;
  while (b > a && cs[b - 1].c === " ") b--;
  return cs.slice(a, b);
};
const SB_NO_HEAD = /[，。、！？：；,.!?:;）)」』》”’·…—]/; // 不放行首
/** 一分为二:不拆英文单词/数字、行首不放标点、尽量不拆重点词,在两行最均衡的地方断 */
function sbSplit2(cs: SbCh[]): [SbCh[], SbCh[]] | null {
  const w = cs.map((ch) => sbEm(ch.c));
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1].c;
    const b = cs[i].c;
    if (sbIsWord(a) && sbIsWord(b)) continue;
    if (SB_NO_HEAD.test(b)) continue;
    const cost = Math.max(acc, total - acc) * (cs[i - 1].k && cs[i].k ? 1.25 : 1) * (a === " " || b === " " ? 0.97 : 1);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  return best ? [sbTrim(cs.slice(0, best.at)), sbTrim(cs.slice(best.at))] : null;
}
/** 按宽度贪心折行(不拆英文单词、行首不放标点) */
function sbGreedy(cs: SbCh[], fs: number, ls: number, maxW: number) {
  const lines: SbCh[][] = [];
  let cur: SbCh[] = [];
  cs.forEach((ch) => {
    if (cur.length && sbW([...cur, ch], fs, ls) > maxW && ch.c !== " " && !SB_NO_HEAD.test(ch.c)) {
      // 往回找一个能断的地方(别拆英文单词)
      let at = cur.length;
      if (sbIsWord(ch.c)) {
        let j = cur.length;
        while (j > 0 && sbIsWord(cur[j - 1].c)) j--;
        if (j > 0) at = j;
      }
      lines.push(sbTrim(cur.slice(0, at)));
      cur = [...cur.slice(at)];
    }
    if (!(cur.length === 0 && ch.c === " ")) cur.push(ch);
  });
  if (cur.length) lines.push(sbTrim(cur));
  const out = lines.filter((l) => l.length);
  // 最后一行别只剩一两个字:从上一行末尾挪几个字下来(不拆英文单词、不把标点挪到行首)
  const k = out.length - 1;
  if (k >= 1) {
    while (out[k].length < 3 && out[k - 1].length > 4) {
      const prev = out[k - 1];
      const ch = prev[prev.length - 1];
      if (sbIsWord(ch.c) && sbIsWord(out[k][0].c)) break;
      if (SB_NO_HEAD.test(out[k][0].c) && out[k].length === 1) {
        out[k - 1] = prev.slice(0, -1);
        out[k] = [ch, ...out[k]];
        continue;
      }
      out[k - 1] = sbTrim(prev.slice(0, -1));
      out[k] = [ch, ...out[k]];
    }
  }
  return out;
}
type SbFit = { fs: number; lines: SbCh[][] };
/** 定字号和断行:单行原字号 → 两行(从原字号往下缩到 min) → min 字号多行兜底 */
function sbFit(cs: SbCh[], maxW: number, base: number, min: number, ls = 0): SbFit {
  cs = sbTrim(cs);
  if (!cs.length) return { fs: base, lines: [] };
  if (sbW(cs, base, ls) <= maxW) return { fs: base, lines: [cs] };
  const two = cs.length >= 2 ? sbSplit2(cs) : null;
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(sbW(two[0], fs, ls), sbW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: sbGreedy(cs, min, ls, maxW) };
}
const sbSegs = (line: SbCh[]) => {
  const segs: { k: boolean; s: string }[] = [];
  line.forEach((ch) => {
    const last = segs[segs.length - 1];
    if (last && last.k === ch.k) last.s += ch.c;
    else segs.push({ k: ch.k, s: ch.c });
  });
  return segs;
};
/** 柱顶数值:数字跟着柱子从 0 数上去(整数小值也带一位小数,和参考作品一样),到位显示原文案 */
function sbCount(s: string, k: number) {
  if (k >= 1) return s;
  const m = s.match(/^(.*?)(\d[\d,]*(?:\.\d+)?)(.*)$/);
  if (!m) return s;
  const raw = m[2];
  const val = parseFloat(raw.replace(/,/g, ""));
  const dec = raw.includes(".") ? raw.split(".")[1].length : val < 10 ? 1 : 0;
  let txt = (val * Math.max(0, k)).toFixed(dec);
  if (raw.includes(",")) txt = Number(txt).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  return m[1] + txt + m[3];
}

/* ── 文字块(眉题 / 标题 / [柱图] / 说明 / 分隔线 / 底注)的竖向排版。tw = 卡宽(含左右各 32 内边距) ── */
function sbTextLayout(p: { kicker: string; title: string; caption: string; foot: string }, tw: number, chartH: number | null) {
  const avail = (tw - 64) * SB_SAFE;
  const kick = p.kicker.trim() ? sbFit(sbPlain(p.kicker.trim()), avail - 18, 16, 16, 3 / 16) : null;
  const kickTop = 30;
  const kickH = kick ? kick.lines.length * 22 : 0;
  const titleTop = kick ? kickTop + kickH + 10 : 30; // 参考:眉题 30 / 标题第一行 62
  const rows = p.title.split("\n").map(sbStars).map(sbTrim).filter((r) => r.length);
  const tLines = rows.flatMap((r) => sbFit(r, avail, 44, 44).lines);
  const tStep = 54;
  const titleBot = titleTop + tLines.length * tStep - 4;
  let y = tLines.length ? titleBot + 34 : titleTop + 4;
  const chartTop = y;
  if (chartH !== null) y += chartH + 22;
  // 说明:按「·」分段逐行浮上;多段时最后一段放大加粗(参考:c1 / c2 20px,c3 24px 粗)
  const parts = p.caption.split(/\s*[·•]\s*/).map((x) => x.trim()).filter(Boolean);
  const capTop = y;
  let cy = 0;
  const cap = parts.map((part, i) => {
    const big = parts.length > 1 && i === parts.length - 1;
    const fs = big ? 24 : 20;
    const fit = sbFit(sbStars(part), avail, fs, 18);
    if (big) cy += 6;
    const top = cy;
    cy += fit.lines.length * 30;
    return { fit, big, top };
  });
  if (parts.length) y = capTop + cy;
  // 底注:「·」处另起一行(参考作品底注就是在这里换行),每段放不下再按宽度折
  const footParts = p.foot.split(/\s*[·•]\s*/).map((x) => x.trim()).filter(Boolean);
  const hasFoot = footParts.length > 0;
  const ruleTop = parts.length ? y + 32 : y + (chartH !== null ? 4 : 10);
  const footTop = ruleTop + 18;
  // 星号跨段时按整句的奇偶算,别断开后颜色错位
  let starOn = false;
  const footLines = footParts.flatMap((part) => {
    const cs = sbStars(part).map((ch) => ({ ...ch, k: starOn ? !ch.k : ch.k }));
    if (((part.match(/\*/g) ?? []).length & 1) === 1) starOn = !starOn;
    return sbGreedy(cs, 18, 0, avail);
  });
  const bottom = hasFoot ? footTop + footLines.length * 28.8 + 8 : (parts.length ? y + 30 : y + 8);
  const need = Math.max(kick ? sbW(sbPlain(p.kicker.trim()), 16, 3 / 16) + 18 : 0, ...rows.map((r) => sbW(r, 44, 1 / 44)), ...parts.map((x, i) => sbW(sbStars(x), parts.length > 1 && i === parts.length - 1 ? 24 : 20))) / SB_SAFE + 64;
  return { kick, kickTop, titleTop, tLines, tStep, chartTop, cap, capTop, ruleTop, footTop, footLines, hasFoot, bottom, need };
}
type SbTextL = ReturnType<typeof sbTextLayout>;

/* ── 柱图排版:cw = 图宽(参考 392);条数、数值文案、档位标签都可变 ── */
function sbChartLayout(p: { vals: number[]; texts: string[]; labels: string[]; colors: string[]; grid: number[]; unit: string }, cw: number) {
  const n = Math.max(1, p.vals.length);
  const gTxt = p.grid.map((g) => `${g}${p.unit}`);
  const X0 = Math.max(34, ...gTxt.map((g) => sbW(sbPlain(g), 14) + 8));
  const slot = (cw - X0) / n;
  const bw = Math.min(74, slot * 0.62);
  const labels = p.vals.map((_, i) => sbFit(sbPlain(p.labels[i] ?? ""), slot - 6, 16, 14));
  const labLines = Math.max(1, ...labels.map((l) => l.lines.length));
  const BASE = SB_BASE + (labLines - 1) * 20;
  const CH = SB_CH + (labLines - 1) * 20;
  const MAXV = Math.max(...p.vals, ...p.grid, 1e-6) * 1.054; // 参考:最高 9.3 → 满量程 9.8
  const y = (v: number) => CH - BASE - (Math.max(0, v) / MAXV) * SB_PLOT;
  const bars = p.vals.map((v, i) => {
    const text = p.texts[i] || String(v);
    const valFs = Math.round(sbMid(Math.floor((slot - 4) / Math.max(0.1, sbW(sbPlain(text), 1))), 16, 30));
    const [c1, c2] = sbColor(p.colors.length ? p.colors[i % p.colors.length] : "#999999");
    return { v, text, valFs, c1, c2, cx: X0 + slot * i + slot / 2, top: y(v), lab: labels[i] };
  });
  const need = X0 + n * 118 + 64;
  return { n, X0, slot, bw, BASE, CH, MAXV, y, bars, grid: p.grid.map((g, i) => ({ g, txt: gTxt[i], top: y(g) })), need };
}
type SbChartL = ReturnType<typeof sbChartLayout>;

function StairBarsPlate({ params, playToken }: EffectProps<StairBarsParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板(渐变底 + 投影 + 内描边);左缘渐变色条、柱子、刻度线、光圈是内容保留
  const { position, kicker, title, vals, valTexts, labels, colors, grid, gridUnit, caption, foot, times, accent } = params;
  const focus = params.focus ?? "last";
  const trend = params.trend ?? "smooth";
  const tp = params as StairBarsParams & { __start?: number; __end?: number; scale?: number; __scale?: number; vTier?: string; centerOnStage?: boolean };
  const tRaw = useCardElapsed(tp, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点(times)秒数不动,动作本身按它加快
  const ratio: string = useStageRatio();
  const vertical = ratio === "v";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(tRaw, D));
  const EX = D - SB_OUT / spd; // 退场加快后仍恰好在结束时刻退完
  const P = (a: number, o: number, d: number) => sbProg(t, a + o / spd, d / spd); // 卡点 a 之后 o 秒起、d 秒做完(1 倍速写)

  const ts = times.split("|").map((x) => parseFloat(x.trim()));
  const beat = (i: number) => (Number.isFinite(ts[i]) ? ts[i] : BEAT_FALLBACK[i]);
  const T = { title: beat(0), bars: beat(1), cap: beat(2), foot: beat(3) };

  const vlist = vals.split("|").map((x) => parseFloat(x.trim())).filter((v) => Number.isFinite(v));
  const chartIn = {
    vals: vlist,
    texts: valTexts.split("|").map((x) => x.trim()),
    labels: labels.split("|").map((x) => x.trim()),
    colors: colors.split("|").map((x) => x.trim()).filter(Boolean),
    grid: grid.split("|").map((x) => parseFloat(x.trim())).filter((v) => Number.isFinite(v)),
    unit: gridUnit ?? "",
  };
  const textIn = { kicker: kicker ?? "", title: title ?? "", caption: caption ?? "", foot: foot ?? "" };

  // ── 构图:左右侧 = 参考作品的一列竖卡;居中 = 文字块和柱图分到人脸两侧;竖版 = 一块宽板里左字右图 ──
  const s = Math.max(0.2, (Number(tp.scale) || 1) * (Number(tp.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  type Panel = { x: number; y: number; w: number; h: number; dir: number; text?: { x: number; w: number }; chart?: { x: number; y: number } };
  let Wg!: number;
  let Hg!: number;
  let fz = 1;
  let TL!: SbTextL;
  let CL!: SbChartL;
  let panels: Panel[] = [];
  const rootStyle: CSSProperties = {};
  let anchor: string = position;
  const out = position === "left" ? -1 : 1; // 进出场往外侧走,不往脸上甩

  const probeT = sbTextLayout(textIn, SB_W0, SB_CH);
  const probeC = sbChartLayout(chartIn, SB_W0 - 64);
  const want = Math.max(SB_W0, Math.min(SB_FACE_W, Math.max(probeT.need, probeC.need)));

  if (vertical) {
    // 竖版:一块宽板,左边文字、右边柱图。宽只受「不出画」约束(按真实大小),拖动整组平移、不变窄
    Wg = Math.round(Math.min(984, (1080 - 2 * SB_M) / s));
    const colW = Math.round((Wg - 32) / 2); // 两列各带 32 内边距,中间再隔 32
    CL = sbChartLayout(chartIn, colW - 64);
    TL = sbTextLayout(textIn, colW, null);
    Hg = Math.round(Math.max(TL.bottom, CL.CH + 60));
    panels = [{ x: 0, y: 0, w: Wg, h: Hg, dir: 1, text: { x: 0, w: colW }, chart: { x: Wg - colW + 32, y: (Hg - CL.CH) / 2 } }];
    const tier = tp.vTier;
    // 人不让位:放在下半屏衣服区;半让 / 全让:挂在顶部特效区(半让人像头顶约 y900)
    const [top, bottom] = tier === "half" ? [96, 900] : tier === "full" ? [96, 1300] : [1150, 1872];
    fz = Math.min(1, (bottom - top) / Hg, (1920 - 96) / (Hg * s));
    anchor = "center";
    Object.assign(rootStyle, {
      top: tier === "half" || tier === "full" ? top : bottom - Hg * fz,
      ["--anchor-tf" as string]: "translateX(-50%)",
      transformOrigin: tier === "half" || tier === "full" ? "50% 0" : "50% 100%",
    });
  } else if (position === "center") {
    // 居中:文字块贴左(120→)、柱图贴右(→1800),中间留给人脸;躲脸按默认大小算,拉大只防出画
    const W = Math.round(Math.max(340, Math.min(want, ((1920 - 2 * SB_M) / s - 40) / 2)));
    TL = sbTextLayout(textIn, W, null);
    CL = sbChartLayout(chartIn, W - 64);
    const hC = CL.CH + 60;
    Hg = Math.round(Math.max(TL.bottom, hC));
    // 锁住版式(默认):两块间距按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
    const wMaxAt = (x: number) => (2 * (960 - SB_M - Math.abs(x))) / s;
    const wMax = params.reflowOnDrag ? wMaxAt(ox) : wMaxAt(0);
    Wg = Math.max(2 * W + 40, Math.min(SB_SPREAD, wMax));
    fz = Math.min(1, wMax / Wg, (1080 - 2 * SB_M) / (Hg * s), lockFit(params.reflowOnDrag, wMaxAt(ox), wMaxAt(0), Wg));
    panels = [
      { x: 0, y: 0, w: W, h: Hg, dir: -1, text: { x: 0, w: W } },
      { x: Wg - W, y: 0, w: W, h: Hg, dir: 1, chart: { x: 32, y: (Hg - CL.CH) / 2 } },
    ];
  } else {
    // 左侧 / 右侧:参考作品的一列。人脸线只按默认大小、默认位置算;出画按真实大小和偏移算(离画面边 48)
    const outAt = (x: number) => (position === "right" ? (1920 - 120 + x - SB_M) / s : (1920 - SB_M - 120 - x) / s);
    // 锁住版式(默认):列宽按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
    const W = Math.round(Math.max(340, Math.min(want, params.reflowOnDrag ? outAt(ox) : outAt(0))));
    CL = sbChartLayout(chartIn, W - 64);
    TL = sbTextLayout(textIn, W, CL.CH);
    Wg = W;
    Hg = Math.round(TL.bottom);
    panels = [{ x: 0, y: 0, w: W, h: Hg, dir: out, text: { x: 0, w: W }, chart: { x: 32, y: TL.chartTop } }];
    fz = Math.min(1, (1080 - 2 * SB_M) / (Hg * s), lockFit(params.reflowOnDrag, outAt(ox), outAt(0), W));
    const halfH = (Hg * fz * s) / 2;
    const cy = 540 + oy;
    const shift = cy - halfH < SB_M ? SB_M - (cy - halfH) : cy + halfH > 1080 - SB_M ? 1080 - SB_M - (cy + halfH) : 0;
    if (shift) rootStyle.top = 540 + shift / s;
    if (position === "right" && tp.centerOnStage !== true) rootStyle.transformOrigin = "right center";
  }

  // ── 时间轴(照搬 renderAt;参考 4 拍 = 0.3 | 1.6 | 3.4 | 4.9) ──
  const fin = Number.isFinite(D);
  const ex = fin ? sbIn(sbProg(t, EX, SB_OUT / spd)) : 0;
  const acc = sbAccent(accent);
  const dim = (a: number) => `rgba(244,242,238,${bare ? Math.max(a, 0.88) : a})`;
  const textLayer: CSSProperties = bare ? { filter: BARE_SHADOW } : {};
  const fadeUp = (st: number, dur: number, dist: number): CSSProperties => {
    const k = sbOut(sbProg(t, st, dur / spd));
    return { opacity: k, transform: `translateY(${((1 - k) * dist).toFixed(2)}px)` };
  };
  const n = CL.bars.length;
  const step = n > 1 ? Math.min(0.35, 1.05 / (n - 1)) : 0; // 参考 3 根间隔 0.35s;根数多时整串不拖太久
  const barT0 = (i: number) => T.bars + (i * step) / spd;
  const lastT0 = barT0(Math.max(0, n - 1));
  const T_TREND = lastT0 + 0.65 / spd; // 参考:最后一根 2.3 起,趋势线 2.95
  const T_IDLE = lastT0 + 0.7 / spd; // 参考:3.0 起脉冲 + 呼吸
  const fi = (() => {
    if (!n || focus === "none") return -1;
    if (focus === "first") return 0;
    if (focus === "max" || focus === "min") {
      let k = 0;
      CL.bars.forEach((b, i) => {
        if (focus === "max" ? b.v > CL.bars[k].v : b.v < CL.bars[k].v) k = i;
      });
      return k;
    }
    return n - 1;
  })();
  const edgeStops = (CL.bars.length ? CL.bars : [{ c1: acc }]).map((b) => sbRgba(b.c1, 1));

  // ── 文字块 ──
  const textNode = (box: { x: number; w: number }) => {
    return (
      <div style={{ position: "absolute", left: box.x + 32, top: 0, width: box.w - 64, ...textLayer }}>
        {TL.kick && (
          <div style={{ position: "absolute", left: 0, top: TL.kickTop, fontSize: 16, lineHeight: "22px", letterSpacing: 3, fontWeight: 600, color: dim(0.62), whiteSpace: "nowrap", ...fadeUp(0.1 / spd, 0.45, 10) }}>
            {TL.kick.lines.map((ln, i) => (
              <div key={i}>
                {i === 0 && <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: sbRgba(acc, 1), marginRight: 10, verticalAlign: 2 }} />}
                {i > 0 && <span style={{ display: "inline-block", width: 18 }} />}
                {ln.map((ch) => ch.c).join("")}
              </div>
            ))}
          </div>
        )}
        {TL.tLines.map((ln, li) => {
          const st = Math.max(0, T.title + (-0.15 + li * 0.1) / spd); // 参考:t1 0.15 / t2 0.25
          const ek = P(T.title, 0, 0.55); // 0.3s 重点词弹一下
          const sc = 1 + 0.12 * Math.sin(Math.PI * sbMid(ek * 1.2, 0, 1)) * (1 - ek * 0.3);
          const bar = sbOut(P(T.title, 0.15, 0.5));
          return (
            <div key={li} style={{ position: "absolute", left: 0, top: TL.titleTop + li * TL.tStep, fontSize: 44, lineHeight: 1.15, fontWeight: 700, letterSpacing: 1, color: SB_INK, whiteSpace: "nowrap", ...fadeUp(st, 0.5, 18) }}>
              {sbSegs(ln).map((sg, si) =>
                sg.k ? (
                  <span key={si} style={{ position: "relative", display: "inline-block", color: sbRgba(acc, 1), transformOrigin: "left 70%", transform: `scale(${sc.toFixed(4)})` }}>
                    <span style={{ position: "absolute", left: 0, bottom: 2, height: 8, width: "100%", background: sbRgba(acc, 0.3), borderRadius: 2, transformOrigin: "left center", transform: `scaleX(${bar.toFixed(4)})` }} />
                    <span style={{ position: "relative" }}>{sg.s}</span>
                  </span>
                ) : (
                  <span key={si}>{sg.s}</span>
                ),
              )}
            </div>
          );
        })}
        {TL.cap.length > 0 && (
          <div style={{ position: "absolute", left: 0, top: TL.capTop, width: "100%" }}>
            {TL.cap.map((c, i) => {
              const st = T.cap + (i * 0.15 + (c.big ? 0.05 : 0)) / spd; // 参考:3.4 / 3.55 / 3.75
              return (
                <div key={i} style={{ position: "absolute", left: 0, top: c.top, whiteSpace: "nowrap", fontSize: c.fit.fs, lineHeight: "30px", fontWeight: c.big ? 700 : 400, color: c.big ? SB_INK : dim(0.8), ...fadeUp(st, c.big ? 0.5 : 0.45, 12) }}>
                  {c.fit.lines.map((ln, k) => (
                    <div key={k}>
                      {sbSegs(ln).map((sg, si) => (sg.k ? <span key={si} style={{ color: sbRgba(acc, 1), fontWeight: 700 }}>{sg.s}</span> : <span key={si}>{sg.s}</span>))}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
        {TL.hasFoot && (
          <>
            <div style={{ position: "absolute", left: 0, top: TL.ruleTop, width: "100%", height: 1, background: dim(0.16), transformOrigin: "left center", transform: `scaleX(${sbInOut(P(T.foot, -0.1, 0.5)).toFixed(4)})` }} />
            <div style={{ position: "absolute", left: 0, top: TL.footTop, width: "100%", fontSize: 18, lineHeight: "28.8px", color: dim(0.58), ...fadeUp(T.foot, 0.55, 12) }}>
              {TL.footLines.map((ln, k) => (
                <div key={k} style={{ whiteSpace: "nowrap" }}>
                  {sbSegs(ln).map((sg, si) => (sg.k ? <b key={si} style={{ color: SB_INK, fontWeight: 700 }}>{sg.s}</b> : <span key={si}>{sg.s}</span>))}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );
  };

  // ── 柱图 ──
  const chartNode = (at: { x: number; y: number }) => {
    const cw = CL.X0 + CL.slot * n;
    const pts = CL.bars.map((b, i) => {
      const last = i === n - 1 && n > 1;
      const vw = sbW(sbPlain(b.text), b.valFs) / 2;
      return last ? [Math.max(b.cx - vw - 20, CL.bars[i - 1].cx + 8), b.top - 26] : [b.cx, b.top - 46]; // 参考:最后一点落在数值左边
    });
    let d = pts.length ? `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}` : "";
    for (let i = 1; i < pts.length; i++) {
      const mx = (pts[i - 1][0] + pts[i][0]) / 2;
      d += trend === "line"
        ? ` L${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`
        : ` C${mx.toFixed(1)} ${pts[i - 1][1].toFixed(1)} ${mx.toFixed(1)} ${pts[i][1].toFixed(1)} ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`;
    }
    const tk = sbInOut(P(T_TREND, 0, 0.6));
    const fb = fi >= 0 ? CL.bars[fi] : null;
    const idle = t > T_IDLE;
    const ph = idle ? (((t - T_IDLE) * spd) % 1.3) / 1.3 : 0;
    const pr = 10 + ph * 46;
    const glow = idle ? 0.35 + 0.25 * Math.sin((t - T_IDLE) * spd * Math.PI * 1.6) : 0;
    // 刻度线从低到高依次画出(参考 r3 / r6 / r9)
    const gridOrder = CL.grid.map((g, i) => ({ ...g, i })).sort((a, b) => a.g - b.g);
    return (
      <div style={{ position: "absolute", left: at.x, top: at.y, width: cw, height: CL.CH, fontVariantNumeric: "tabular-nums", ...textLayer }}>
        {gridOrder.map((g, k) => (
          <div key={g.i}>
            <div style={{ position: "absolute", left: CL.X0, right: 0, top: g.top, height: 0, borderTop: `1px dashed ${dim(bare ? 0.4 : 0.22)}`, transformOrigin: "left center", transform: `scaleX(${sbInOut(P(T.bars, -0.45 + k * 0.1, 0.5)).toFixed(4)})` }} />
            <div style={{ position: "absolute", left: 0, width: CL.X0 - 6, top: g.top - 9, textAlign: "right", fontSize: 14, lineHeight: "18px", whiteSpace: "nowrap", color: dim(0.45), opacity: sbOut(P(T.bars, -0.35 + k * 0.1, 0.35)) }}>{g.txt}</div>
          </div>
        ))}
        <div style={{ position: "absolute", left: CL.X0, right: 0, top: CL.CH - CL.BASE, height: 1, background: dim(0.35), transformOrigin: "left center", transform: `scaleX(${sbInOut(P(T.bars, -0.6, 0.5)).toFixed(4)})` }} />
        {trend !== "none" && n > 1 && (
          <svg width={cw} height={CL.CH} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: tk > 0 ? 1 : 0, clipPath: `inset(-20px ${((1 - tk) * 100).toFixed(2)}% -20px 0)` }}>
            <path d={d} fill="none" stroke={dim(0.55)} strokeWidth={2} strokeLinecap="round" strokeDasharray="2 7" />
          </svg>
        )}
        {fb && idle && (
          <div style={{ position: "absolute", left: fb.cx - pr, top: fb.top - pr, width: pr * 2, height: pr * 2, borderRadius: "50%", border: `2px solid ${sbRgba(fb.c1, 1)}`, boxSizing: "border-box", opacity: (1 - ph) * 0.55 }} />
        )}
        {CL.bars.map((b, i) => {
          const x = P(barT0(i), 0, 0.75);
          const h = Math.max(0, sbSpring(x) * (Math.max(0, b.v) / CL.MAXV) * SB_PLOT);
          const r = Math.min(8, CL.bw * 0.2);
          return (
            <div
              key={i}
              style={{
                position: "absolute", left: b.cx - CL.bw / 2, width: CL.bw, bottom: CL.BASE, height: h, opacity: x > 0 ? 1 : 0,
                borderRadius: `${r}px ${r}px 2px 2px`,
                boxShadow: i === fi && glow > 0 ? `0 0 ${(18 + glow * 20).toFixed(1)}px ${sbRgba(b.c1, +(glow * 0.7).toFixed(3))}` : undefined,
              }}
            >
              <div style={{ position: "absolute", inset: 0, borderRadius: `${r}px ${r}px 2px 2px`, background: `linear-gradient(180deg,${sbRgba(b.c1, 1)},${sbRgba(b.c2, 1)})` }} />
              <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 3, borderRadius: `${r}px ${r}px 0 0`, background: "rgba(255,255,255,0.55)" }} />
            </div>
          );
        })}
        {CL.bars.map((b, i) => {
          const x = P(barT0(i), 0, 0.75);
          const h = Math.max(0, sbSpring(x) * (Math.max(0, b.v) / CL.MAXV) * SB_PLOT);
          const k = x >= 1 ? 1 : sbOut(P(barT0(i), 0, 0.7));
          const txt = x >= 1 ? b.text : sbCount(b.text, k >= 1 ? 0.9999 : k);
          return (
            <div key={i} style={{ position: "absolute", left: b.cx, top: CL.CH - CL.BASE - h - b.valFs * 1.4, transform: "translateX(-50%)", fontSize: b.valFs, lineHeight: `${Math.round(b.valFs * 1.25)}px`, fontWeight: 700, whiteSpace: "nowrap", color: sbRgba(b.c1, 1), opacity: sbOut(P(barT0(i), 0.08, 0.3)) }}>
              {txt}
            </div>
          );
        })}
        {CL.bars.map((b, i) => {
          const k = sbOut(P(barT0(i), 0, 0.4));
          const lh = Math.round(b.lab.fs * 1.25);
          return b.lab.lines.length ? (
            <div key={i} style={{ position: "absolute", left: b.cx, top: CL.CH - 14 - b.lab.lines.length * lh + 4, transform: `translate(-50%, ${((1 - k) * 8).toFixed(2)}px)`, textAlign: "center", fontSize: b.lab.fs, lineHeight: `${lh}px`, whiteSpace: "nowrap", color: dim(0.7), opacity: k }}>
              {b.lab.lines.map((ln, j) => <div key={j}>{ln.map((ch) => ch.c).join("")}</div>)}
            </div>
          ) : null;
        })}
      </div>
    );
  };

  // ── 底板:从下往上揭开 + 往里滑一点;左缘渐变色条(柱色从头到尾)向下长出 ──
  const pk = sbOut(P(0, 0, 0.55));
  const edgeK = sbInOut(P(0, 0.15, 1.0));
  const panelNode = (pn: Panel, i: number): ReactNode => (
    <div
      key={i}
      style={{
        position: "absolute", left: pn.x, top: pn.y, width: pn.w, height: pn.h, pointerEvents: "auto",
        opacity: 1 - ex, transform: `translateX(${(pn.dir * ex * 60).toFixed(2)}px)`, filter: ex > 0 ? `blur(${(ex * 6).toFixed(2)}px)` : undefined,
      }}
    >
      {!bare && (
        <div
          style={{
            position: "absolute", inset: 0, borderRadius: 22, opacity: pk,
            background: "linear-gradient(170deg, rgba(22,24,30,0.90), rgba(12,13,17,0.92))",
            boxShadow: "0 30px 60px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.08)",
            clipPath: `inset(0 0 ${((1 - pk) * 100).toFixed(2)}% 0 round 22px)`,
            transform: `translateX(${((1 - pk) * 40 * pn.dir).toFixed(2)}px)`,
          }}
        />
      )}
      {i === 0 && (
        <div style={{ position: "absolute", left: 0, top: 28, width: 3, height: edgeK * Math.max(0, pn.h - 56), borderRadius: 2, background: edgeStops.length > 1 ? `linear-gradient(${edgeStops.join(",")})` : edgeStops[0] }} />
      )}
      {pn.text && textNode(pn.text)}
      {pn.chart && chartNode(pn.chart)}
    </div>
  );

  return (
    <div
      className={`hud stbx hud-anchor hud-anchor--${anchor} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责。
      // 右锚点从右边缘缩放(放大往左长、不往右冒出画);透明空白处不接鼠标,只有底板能点中
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
        ...rootStyle,
        width: Wg * fz,
        height: Hg * fz,
        opacity: 1,
        pointerEvents: "none",
        color: SB_INK,
      }}
    >
      <div style={{ position: "relative", width: Wg, height: Hg, fontFamily: SB_FONT, WebkitFontSmoothing: "antialiased", transformOrigin: "0 0", transform: fz < 1 ? `scale(${fz.toFixed(4)})` : undefined }}>
        {panels.map(panelNode)}
      </div>
    </div>
  );
}

/** 外壳:开了「醒目 · 垫底板」(或精修·无底板)走照搬版,否则原卡一点不变 */
function StairBars(props: EffectProps<StairBarsParams>) {
  return useEmph() === "plate" ? <StairBarsPlate {...props} /> : <StairBarsClassic {...props} />;
}

export const stairBarsDef: EffectDef<StairBarsParams> = {
  id: "stair-bars",
  vTier: "half",
  name: "StairBars",
  description: "分档对比柱 · 绿到红逐级恶化,同指标不同档",
  tags: ["对撞并置", "逐条落位", "生长描画"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    kicker: "LEVELS · 眉题写英文",
    title: "同一件事\n从 3 变成 *9.3*",
    vals: "3|4.8|9.3",
    valTexts: "3s|4.8s|9.3s",
    labels: "第一档|第二档|第三档",
    colors: "var(--hud-green)|var(--hud-orange)|var(--hud-alert)",
    grid: "3|6|9",
    gridUnit: "s",
    caption: "小注写这三档是按什么分的",
    foot: "脚注写数据口径 · 星号包住的词会*变强调色*",
    times: "0.3|1.3|3.4|5.2",
    accent: "blue",
    focus: "last",
    trend: "smooth",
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
    { key: "vals", label: "柱值(数字,| 分隔)", type: "text" },
    { key: "valTexts", label: "柱顶数值文案(| 分隔)", type: "text" },
    { key: "labels", label: "档位标签(| 分隔)", type: "text" },
    { key: "colors", label: "柱色(| 分隔,可用 var(--hud-*) 令牌)", type: "text" },
    { key: "grid", label: "网格线数值(| 分隔)", type: "text" },
    { key: "gridUnit", label: "网格线单位", type: "text" },
    { key: "caption", label: "柱下说明", type: "text" },
    { key: "foot", label: "底注(*星号*=加粗)", type: "text" },
    { key: "times", label: "4 拍秒数(标题|柱|说明|底注)", type: "text" },
    { key: "accent", label: "强调色(眉题/标题)", type: "select", options: ACCENT_OPTIONS },
    {
      key: "focus",
      label: "重点柱(精修版)",
      type: "select",
      options: [
        { label: "最后一根", value: "last" },
        { label: "第一根", value: "first" },
        { label: "最高", value: "max" },
        { label: "最低", value: "min" },
        { label: "不标", value: "none" },
      ],
    },
    {
      key: "trend",
      label: "柱顶趋势线(精修版)",
      type: "select",
      options: [
        { label: "平滑虚线", value: "smooth" },
        { label: "折线虚线", value: "line" },
        { label: "不画", value: "none" },
      ],
    },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: StairBars,
};

import type { ReactNode } from "react";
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

export interface StudioBuildParams {
  theme: "dark" | "light";
  position: "left" | "right" | "center";
  /** 眉题(EN · 中文) */
  kicker: string;
  /** ① 动效库这一拍 */
  libZh: string;
  libEn: string;
  /** ② 编辑台这一拍 */
  deckZh: string;
  deckEn: string;
  /** ③ 收益那一句(药丸) */
  payZh: string;
  payEn: string;
  /** 库里铺几张小卡 */
  chips: number;
  /** 小卡逐张飞入的间隔(ms) */
  chipStepMs: number;
  /** ① 第一张小卡飞进来的秒数(距卡片 start,卡点用) */
  libAt: number;
  /** ② 编辑台这一拍开始的秒数(距卡片 start,卡点用) */
  deckAt: number;
  /** ③ 收益那一拍开始的秒数 */
  payAt: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
}

/** 小卡里的图形:轮着来五种,一眼看出"库里躺的是各式各样的动效" */
function ChipGlyph({ i }: { i: number }) {
  switch (i % 5) {
    case 0:
      return (
        <span className="sbd-g sbd-g-bars">
          <i style={{ width: "72%" }} />
          <i style={{ width: "46%" }} />
          <i style={{ width: "88%" }} />
        </span>
      );
    case 1:
      return (
        <span className="sbd-g sbd-g-ring">
          <svg viewBox="0 0 40 40" aria-hidden>
            <circle cx="20" cy="20" r="14" className="sbd-ring-bg" />
            <circle cx="20" cy="20" r="14" className="sbd-ring-fg" />
          </svg>
        </span>
      );
    case 2:
      return (
        <span className="sbd-g sbd-g-dots">
          {Array.from({ length: 9 }, (_, k) => (
            <i key={k} className={k < 6 ? "is-on" : ""} />
          ))}
        </span>
      );
    case 3:
      return (
        <span className="sbd-g sbd-g-spark">
          <svg viewBox="0 0 56 28" aria-hidden>
            <path d="M2 22 L14 14 L24 18 L36 6 L54 3" />
          </svg>
        </span>
      );
    default:
      return (
        <span className="sbd-g sbd-g-type">
          <b />
          <i />
        </span>
      );
  }
}

/**
 * 基建三拍:① 动效库铺开 → ② 收进编辑台 → ③ 以后每条几分钟。
 * 讲"先建库、再搭台、之后复利"这套逻辑时用一张卡演完,不用叠三张。
 * 三拍按秒数卡点(deckAt / payAt),对着台词填。
 */
function StudioBuildClassic({ params, playToken }: EffectProps<StudioBuildParams>) {
  const {
    position, kicker, libZh, libEn, deckZh, deckEn, payZh, payEn,
    chips, chipStepMs, libAt, deckAt, payAt, accent,
  } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params, playToken);
  const n = Math.max(3, Math.min(16, Math.round(chips ?? 12)));
  const step = (chipStepMs ?? 130) / 1000;
  const onDeck = elapsed >= (deckAt ?? 4);
  const onPay = elapsed >= (payAt ?? 7.7);

  return (
    <div
      className={`hud sbd hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""} ${
        onDeck ? "is-deck" : ""
      } ${onPay ? "is-pay" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      {kicker && (
        <div className="sbd-kick">
          <i />
          <span data-small-text="kicker">{kicker}</span>
        </div>
      )}

      {/* ① 动效库:小卡逐张飞进来铺成一面墙 */}
      <div className="sbd-step">
        <span className="sbd-no">01</span>
        <span className="sbd-en">{libEn}</span>
        <span data-fx-role="label" className="sbd-zh">{libZh}</span>
      </div>
      <div className="sbd-lib">
        {Array.from({ length: n }, (_, i) => (
          <span key={i} data-fx-role="item" className={`sbd-chip ${elapsed >= (libAt ?? 0.25) + i * step ? "is-on" : ""}`}>
            <ChipGlyph i={i} />
          </span>
        ))}
      </div>

      {/* ② 编辑台:库收小让位,台子画出来,三张卡落到轨道上 */}
      <div className="sbd-step sbd-step2">
        <span className="sbd-no">02</span>
        <span className="sbd-en">{deckEn}</span>
        <span data-fx-role="label" className="sbd-zh">{deckZh}</span>
      </div>
      <div className="sbd-deck">
        <span className="sbd-bar">
          <i /><i /><i />
        </span>
        <span className="sbd-track">
          <b data-fx-role="bar" className="sbd-fill" />
          {Array.from({ length: 3 }, (_, i) => (
            <span key={i} data-fx-role="item" className="sbd-slot" style={{ transitionDelay: `${0.18 + i * 0.14}s` }} />
          ))}
        </span>
      </div>

      {/* ③ 收益 */}
      <div className="sbd-pay">
        <span data-fx-role="label" className="sbd-pay-zh">{payZh}</span>
        {payEn && <span data-fx-role="label" className="sbd-pay-en">{payEn}</span>}
      </div>
    </div>
  );
}

/* ── 垫底板版「基建三拍」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   卡片从右侧滑入并随三拍逐段长高 → 眉题 + 分隔线 → ① 编号上推、英文擦出、中文逐字模糊上浮,
   小卡用阻尼弹簧依次飞进虚线空位(卡里的小图持续微动) → ② 库缩到 58% 让位、补数量标签,
   编辑台浮上来,被选中的三张先在库里亮框再沿弧线飞到轨道空位、落下回弹,播放头扫过逐张点亮
   → ③ 药丸从圆点横向展开、指针快转两圈停住、高光扫过;最后 0.5s 自上而下分层上收,卡身淡出。
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css */
const SB = {
  W: 600, PAD: 38, IW: 524, // 参考作品卡宽 / 左右内边距 / 内容宽
  COLW: 134, ROWH: 104, // 库墙格距
  WALL_SHRINK: 0.58, // ② 库墙缩到 58% 让位
  DECK_H: 200,
  SLOT_X: [16, 184, 352], SLOT_SCALE: 1.15,
  zhFs: 27, zhLH: 40 / 27, zhMin: 22,
  payFs: 30, payLH: 42 / 30, payMin: 24,
  OUTLEN: 0.5, // 最后 0.5 秒收走
};
const SB_MONO = '"SF Mono", Menlo, Consolas, monospace';
const SB_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const SB_FACE_X = 700; // 横版人脸左缘约 720,卡不越过这条线(右锚点对称)
const SB_V_MARGIN = 48; // 离画面边至少留的边
const SB_SAFE = 0.96;
const SB_INK = "#F4F1EC";
const SB_DARK = "#16120E";

/* 工具函数:原样搬 */
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const prog = (t: number, s: number, d: number) => clamp01((t - s) / d);
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const oCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const oQuint = (p: number) => 1 - Math.pow(1 - p, 5);
const iCubic = (p: number) => p * p * p;
const ioCubic = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
/** 阻尼弹簧,p=1 时落定 */
const spring = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-6.5 * p) * Math.cos(11 * p));
const f2 = (n: number) => n.toFixed(2);

function sbRgb(accent: string): [number, number, number] {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#FF7A1A";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const sbRgba = (c: [number, number, number], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

/* ── 排版:中文句子按「·」分段,太长先换两行(优先在「·」处断)再缩字号 ── */
type SItem = { c: string; sep: boolean };
const sIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const sIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const sEm = (c: string) => (sIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const sW = (items: SItem[], fs: number) => items.reduce((w, it) => w + (it.sep ? 0.3 * fs + 16 : sEm(it.c) * fs), 0);
function sParse(text: string): SItem[] {
  const parts = (text ?? "").split(/\s*[·•|]\s*/).map((x) => x.trim()).filter(Boolean);
  const out: SItem[] = [];
  parts.forEach((part, pi) => {
    if (pi > 0) out.push({ c: "·", sep: true });
    Array.from(part).forEach((c) => out.push({ c, sep: false }));
  });
  return out;
}
const sTrim = (cs: SItem[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && (cs[a].c === " " || cs[a].sep)) a++;
  while (b > a && (cs[b - 1].c === " " || cs[b - 1].sep)) b--;
  return cs.slice(a, b);
};
/** 断成两行:有「·」就在最均衡的那个「·」处断(断点上的点去掉);否则不拆英文单词、行首不放标点 */
function sSplit2(cs: SItem[]): [SItem[], SItem[]] | null {
  const total = sW(cs, 1);
  let best: { at: number; cost: number } | null = null;
  let bestSep: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += sW([cs[i - 1]], 1);
    const cost = Math.max(acc, total - acc);
    if (cs[i].sep) {
      if (!bestSep || cost < bestSep.cost) bestSep = { at: i, cost };
      continue;
    }
    if (sIsWord(cs[i - 1].c) && sIsWord(cs[i].c)) continue;
    if (/[，。、！？：；,.!?:;）)」』》]/.test(cs[i].c)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  // 「·」断点不能比最均衡断点差太多(否则一行很长一行很短)
  const pick = bestSep && (!best || bestSep.cost <= best.cost * 1.18) ? bestSep : best;
  if (!pick) return null;
  return [sTrim(cs.slice(0, pick.at)), sTrim(cs.slice(pick.at))];
}
function sGreedy(cs: SItem[], fs: number, maxW: number) {
  const lines: SItem[][] = [];
  let cur: SItem[] = [];
  cs.forEach((ch, i) => {
    const wordCont = i > 0 && sIsWord(cs[i - 1].c) && sIsWord(ch.c);
    if (cur.length && sW([...cur, ch], fs) > maxW && !wordCont) {
      lines.push(sTrim(cur));
      cur = ch.c === " " || ch.sep ? [] : [ch];
    } else cur.push(ch);
  });
  if (cur.length) lines.push(sTrim(cur));
  return lines.filter((l) => l.length);
}
/** 单行原字号 → 两行(原字号往下缩到 min) → min 字号多行兜底 */
function sFit(text: string, maxW: number, base: number, min: number) {
  const cs = sParse(text);
  if (sW(cs, base) <= maxW) return { fs: base, lines: [cs] };
  const two = cs.length >= 2 ? sSplit2(cs) : null;
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(sW(two[0], fs), sW(two[1], fs)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: sGreedy(cs, min, maxW) };
}
/** 单行小字(英文标签/眉题):放不下就缩,有下限 */
function sOneLine(text: string, maxW: number, base: number, min: number, perChar: (c: string) => number) {
  const w = Array.from(text ?? "").reduce((s, c) => s + perChar(c), 0);
  for (let fs = base; fs > min; fs -= 0.5) if (w * fs <= maxW) return fs;
  return min;
}

/** 卡片(缩放前)最大宽:横版不越过人脸线,竖版/拖动后不出画。人脸线只按默认位置(offsetX=0)算,拖开后卡宽锁住只平移 */
function sMaxWidth(vertical: boolean, position: string, scale: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  const face = vertical ? SB_V_MARGIN : SW - SB_FACE_X;
  if (position === "center") return (SW - 2 * SB_V_MARGIN - 2 * Math.abs(ox)) / Math.max(0.2, scale);
  // 人脸线只按默认大小(scale=1)算:用户拉大就真的变大;出画按真实 scale / offset。竖版只有出画约束,保持真实 scale
  return Math.min(sWidthWithin(SW, position, vertical ? scale : 1, 0, face), sWidthWithin(SW, position, scale, ox, SB_V_MARGIN));
}
function sWidthWithin(SW: number, position: string, scale: number, ox: number, limit: number) {
  const edge = 120; // .hud-anchor 左右锚点离边 120px
  const s = Math.max(0.2, scale);
  if (position !== "right") return (SW - limit - edge - ox) / s; // 左锚点:缩放原点在左边
  // 右锚点:根元素 transformOrigin 在右边,右缘固定 = SW−120+ox,左缘 = 右缘 − W·s(放大只往左长)
  return (SW - edge + ox - limit) / s;
}

/* ── 小卡里的通用动效缩略图:条形 / 圆环 / 点阵 / 折线 / 打字 / 饼图,都在持续微动 ── */
const SB_TYPES = ["bars", "ring", "dots", "line", "type", "pie", "line", "bars", "pie", "type", "ring", "dots"];
const SB_DIM = "rgba(244,241,236,0.30)";
const SB_SOFT = "rgba(244,241,236,0.12)";
function SbThumb({ type, t, a, alt, acc }: { type: string; t: number; a: number; alt: boolean; acc: string }) {
  const main = alt ? SB_INK : acc;
  const sub = alt ? acc : SB_INK;
  const els: ReactNode[] = [];
  if (type === "bars") {
    for (let i = 0; i < 6; i++) {
      const h = (14 + 40 * (0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.1))) * a;
      els.push(<rect key={i} x={17 + i * 15} y={f2(74 - h)} width={9} height={f2(h)} rx={2} fill={i === 3 ? main : SB_DIM} />);
    }
    els.push(<rect key="b" x={14} y={76} width={94} height={1.5} fill={SB_SOFT} />);
  } else if (type === "ring") {
    const C = 2 * Math.PI * 24;
    const pr = a * (0.62 + 0.25 * Math.sin(t * 1.4));
    els.push(<circle key="a" cx={61} cy={46} r={24} fill="none" stroke={SB_SOFT} strokeWidth={7} />);
    els.push(<circle key="b" cx={61} cy={46} r={24} fill="none" stroke={main} strokeWidth={7} strokeLinecap="round" strokeDasharray={f2(C)} strokeDashoffset={f2(C * (1 - pr))} transform="rotate(-90 61 46)" />);
    els.push(<text key="c" x={61} y={51} textAnchor="middle" fontSize={14} fontWeight={700} fill={SB_INK} fontFamily={SB_MONO}>{Math.round(pr * 100)}</text>);
  } else if (type === "dots") {
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 7; c++) {
        const d = Math.sin(t * 3.2 - c * 0.75 - r * 0.5);
        els.push(<circle key={`${r}-${c}`} cx={22 + c * 13} cy={26 + r * 13} r={f2((2.6 + 1.4 * Math.max(0, d)) * a)} fill={d > 0.55 ? main : SB_DIM} />);
      }
  } else if (type === "line") {
    const pts: [string, string][] = [];
    for (let i = 0; i <= 9; i++) pts.push([(14 + i * 10.4).toFixed(1), f2(52 - 16 * Math.sin(i * 0.75 + t * 1.6) - i * 1.4)]);
    els.push(<polyline key="a" points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={main} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={f2(1 - a)} />);
    els.push(<circle key="b" cx={pts[9][0]} cy={pts[9][1]} r={f2(4.5 * a)} fill={sub} />);
    els.push(<rect key="c" x={14} y={74} width={94} height={1.5} fill={SB_SOFT} />);
  } else if (type === "type") {
    // 原作打的是一句具体中文;换成通用的字形块逐个打出,光标闪烁
    const total = 5;
    let n = Math.min(total, 1 + Math.floor((t * 5) % 9));
    if (a < 1) n = Math.max(1, Math.floor(total * a));
    for (let i = 0; i < n; i++) els.push(<rect key={i} x={16 + i * 15} y={31} width={i === 2 ? 0 : 12} height={14} rx={2} fill={i === 1 ? main : SB_INK} opacity={i === 1 ? 1 : 0.85} />);
    if (Math.floor(t * 2.5) % 2 === 0) els.push(<rect key="cur" x={16 + n * 15 + 1} y={29} width={2.5} height={19} fill={main} />);
    els.push(<rect key="l1" x={16} y={58} width={f2(70 * a)} height={5} rx={2.5} fill={SB_SOFT} />);
    els.push(<rect key="l2" x={16} y={69} width={f2(46 * a)} height={5} rx={2.5} fill={SB_SOFT} />);
  } else if (type === "pie") {
    const R = 22;
    const Cc = 2 * Math.PI * R;
    const rot = t * 50;
    const segs: [number, string][] = [[0.45, main], [0.3, SB_DIM], [0.25, sub]];
    let off = 0;
    segs.forEach(([k, col], i) => {
      const len = k * a * Cc;
      els.push(<circle key={i} cx={61} cy={46} r={R} fill="none" stroke={col} strokeWidth={12} strokeDasharray={`${f2(Math.max(0, len - 3))} ${f2(Cc)}`} strokeDashoffset={f2(-off)} transform={`rotate(${f2(rot - 90)} 61 46)`} />);
      off += k * Cc;
    });
  }
  return (
    <svg width={122} height={92} viewBox="0 0 122 92" style={{ position: "absolute", left: 0, top: 0 }}>
      {els}
    </svg>
  );
}

/** 一行一行排逐字上浮的中文(「·」画成强调色分隔点);idx 跨行连续,逐字节奏换行后照旧 */
function SbChars({ lines, fs, lh, t, start, step, spd, color, sepColor, sepOpacity }: {
  lines: SItem[][]; fs: number; lh: number; t: number; start: number; step: number; spd: number; color: string; sepColor?: string; sepOpacity?: number;
}) {
  let idx = 0;
  return (
    <>
      {lines.map((line, li) => (
        <div key={li} style={{ position: "absolute", left: 0, top: li * lh, fontSize: fs, lineHeight: `${lh}px`, whiteSpace: "nowrap", color }}>
          {line.map((it, ci) => {
            const p = prog(t, start + idx++ * step, 0.42 / spd);
            const e = oQuint(p);
            return (
              <i
                key={ci}
                style={{
                  fontStyle: "normal", display: "inline-block",
                  padding: it.sep ? "0 8px" : undefined,
                  color: it.sep ? sepColor : undefined,
                  opacity: clamp01(p * 2.2) * (it.sep ? sepOpacity ?? 1 : 1),
                  transform: `translateY(${f2((1 - e) * 22)}px)`,
                  filter: p < 1 ? `blur(${f2((1 - e) * 6)}px)` : "none",
                  whiteSpace: "pre",
                }}
              >
                {it.c}
              </i>
            );
          })}
        </div>
      ))}
    </>
  );
}

function StudioBuildPlate({ params, playToken }: EffectProps<StudioBuildParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色卡身渐变、卡身投影和描边、角落暖光;小卡、编辑台、药丸是内容,保留
  const { position, kicker, libZh, libEn, deckZh, deckEn, payZh, payEn, chips, chipStepMs, libAt, deckAt, payAt, accent } = params;
  const t0 = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点(libAt/deckAt/payAt/小卡间隔)不动,各段动作本身按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const T_EXIT = DUR - SB.OUTLEN / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => prog(t, a + o / spd, d / spd);
  // 卡点 a 之后动作内部的流逝秒数(按 1 倍速计)
  const D = (a: number, o = 0) => (t - a) * spd - o;
  const accRgb = sbRgb(accent);
  const ACC = `rgb(${accRgb.join(",")})`;
  const dimA = (a: number) => (bare ? Math.max(a, 0.88) : a); // 无底板时压暗的次要字调亮

  // ── 参数 → 时间轴(参考作品:库 1.6 / 台 4.1 / 收益 7.7,其余动作按它们的相对间隔排) ──
  const n = Math.max(3, Math.min(16, Math.round(chips ?? 12)));
  const step = Math.max(0.02, (chipStepMs ?? 130) / 1000);
  const LIB = libAt ?? 1.6;
  const DECK = deckAt ?? 4.1;
  const PAY = payAt ?? 7.7;
  const FLY_T = [DECK + 0.85 / spd, DECK + 1.3 / spd, DECK + 1.75 / spd];
  const FLY_D = 0.7 / spd;
  const exitP = (k: number) => (fin ? iCubic(prog(t, T_EXIT + (k * 0.045) / spd, 0.3 / spd)) : 0);

  // ── 排版(参考作品坐标,卡宽 600) ──
  const zhW = SB.IW - 76;
  const cols = n <= 12 ? 4 : Math.ceil(n / 3);
  const rows = Math.ceil(n / cols);
  const cs = 4 / cols; // 小卡多于 12 张时整格缩小,库墙宽度不变
  // 中文小节标题:原作 27px,卡被人脸线收窄后屏幕上只剩约 27px;按宽度缩放反推,保证屏幕上 ≥ 32px(长了就换两行、卡变高)
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const maxW = sMaxWidth(vertical, position, cardScale, params.offsetX ?? 0) * SB_SAFE;
  const kW = Math.min(1, maxW / SB.W);
  // 字号按默认大小、默认位置的卡宽反推(拉大小时不再反向缩字,整卡等比变大)
  const kW1 = Math.min(1, (sMaxWidth(vertical, position, 1, 0) * SB_SAFE) / SB.W);
  const zhBase = Math.max(SB.zhFs, Math.min(44, Math.ceil(32 / Math.max(0.2, kW1))));
  const z1 = sFit(libZh, zhW, zhBase, SB.zhMin);
  const z2 = sFit(deckZh, zhW, zhBase, SB.zhMin);
  const zP = sFit(payZh, SB.IW - 88 - 30, SB.payFs, SB.payMin);
  const lh1 = z1.fs * SB.zhLH;
  const lh2 = z2.fs * SB.zhLH;
  const lhP = zP.fs * SB.payLH;
  const hdH = (lines: number, lh: number) => 24 + lines * lh + 12;
  const HD1_T = 84;
  const WALL_X = SB.PAD;
  const WALL_Y = HD1_T + hdH(z1.lines.length, lh1) + 8;
  const wallH = (rows * SB.ROWH - 12) * cs;
  const H1 = WALL_Y + wallH + 30;
  const HD2_T = WALL_Y + wallH * SB.WALL_SHRINK + 46;
  const DECK_T = HD2_T + hdH(z2.lines.length, lh2) + 16;
  const H2 = DECK_T + SB.DECK_H + 36;
  const PILL_T = H2;
  const PILL_H = 12 + zP.lines.length * lhP + 38;
  const H3 = payZh ? PILL_T + PILL_H + 38 : H2;
  const HF = H3;
  const enFs1 = sOneLine(libEn, zhW, 14, 10, () => 0.6 + 4 / 14);
  const enFs2 = sOneLine(deckEn, zhW, 14, 10, () => 0.6 + 4 / 14);
  const enFsP = sOneLine(payEn, SB.IW - 90 - 30, 12, 9, () => 0.6 + 4 / 12);
  const kParts = (kicker ?? "").split(/\s+·\s+/);
  const kHead = kParts.length > 1 ? kParts[0] : "";
  const kRest = kParts.length > 1 ? kParts.slice(1).join(" · ") : kicker ?? "";
  const kFs = sOneLine(kicker ?? "", SB.IW - 20, 17, 12, (c) => sEm(c) + 3 / 17);

  // 三张被挑去编辑台的小卡:原作是 12 张里的 0/4/10,按张数等比取,保证不重复
  const pick: number[] = [];
  [0, Math.round((n - 1) * 0.36), n - 2].forEach((v) => {
    let x = Math.max(0, Math.min(n - 1, v));
    while (pick.includes(x)) x = (x + 1) % n;
    pick.push(x);
  });

  // ── 安全区:先定整卡缩放 k(宽不越人脸线 / 不出画,高不出画) ──
  const stageH = vertical ? 1920 : 1080;
  const kH = Math.min(1, (stageH - 48) / (HF * cardScale));
  const k = Math.max(0.3, Math.min(kW, kH));
  const BW = SB.W * k;
  const BH = HF * k;
  const vTop = vertical && (extra.vTier ?? "still") === "half"; // 竖版半让档从顶部挂(top 96),其余锚点竖直居中
  const anchorCy = vTop ? 96 + (params.offsetY ?? 0) + BH / 2 : stageH / 2 + (params.offsetY ?? 0);
  const halfH = (BH * cardScale) / 2;
  const shiftY = anchorCy - halfH < 24 ? 24 - (anchorCy - halfH) : anchorCy + halfH > stageH - 24 ? stageH - 24 - (anchorCy + halfH) : 0;

  // ── 卡身:滑入,随三拍逐段长高 ──
  const pIn = oQuint(P(0, 0, 0.6));
  let H = 132;
  H = lerp(H, H1, ioCubic(prog(t, Math.max(0, Math.min(0.35, LIB - 1.25 / spd)), 1.0 / spd)));
  H = lerp(H, H2, ioCubic(P(DECK, -0.05, 0.7)));
  H = lerp(H, H3, ioCubic(P(PAY, -0.15, 0.6)));
  const exC = fin ? iCubic(prog(t, DUR - 0.35 / spd, 0.35 / spd)) : 0;

  // 眉题
  const exE = exitP(0);
  const pE = oQuint(P(0, 0.1, 0.6));
  const pulse = 0.5 + 0.5 * Math.sin(t * spd * 3.2);

  // 小节标题:编号上推 → 英文擦出 → 中文逐字
  const header = (a: number, o: number) => ({
    pn: oQuint(P(a, o, 0.55)),
    pe: oCubic(P(a, o + 0.12, 0.6)),
    chars: a + (o + 0.22) / spd,
  });
  const h1 = header(0, 0.45);
  const h2 = header(DECK, 0.15);
  const focus2 = ioCubic(P(DECK, 0, 0.5));
  const ex1 = exitP(1);
  const hd1Op = (1 - ex1) * (1 - 0.35 * focus2);
  const ex2 = exitP(3);
  const hd2Op = P(DECK, 0.1, 0.05) * (1 - ex2) * (1 - 0.25 * ioCubic(P(PAY, 0, 0.5)));

  // 库墙
  const wallScale = (tt: number) => 1 - (1 - SB.WALL_SHRINK) * ioCubic(prog(tt, DECK, 0.65 / spd));
  const ws = wallScale(t);
  const exW = exitP(2);
  const pT = oCubic(P(DECK, 0.35, 0.6));

  // 编辑台
  const exD = exitP(4);
  const pD = oQuint(P(DECK, 0.3, 0.7));
  const playheadX = (tt: number) => {
    const dd = (tt - DECK) * spd;
    if (dd < 2.65) return -1;
    if (dd < 3.65) return lerp(0, 492, ioCubic(clamp01(dd - 2.65)));
    if (dd < 4.2) return -1;
    return lerp(0, 492, ((dd - 4.2) / 1.9) % 1);
  };
  const phx = playheadX(t);
  const slotPos = (j: number) => ({ x: SB.PAD + SB.SLOT_X[j] + (154 - 122 * SB.SLOT_SCALE) / 2, y: DECK_T + 62 + (114 - 92 * SB.SLOT_SCALE) / 2 });

  // 收益药丸
  const exP = exitP(5);
  const pP = P(PAY, 0, 0.75);
  const eP = oQuint(pP);
  const pEn = oCubic(P(PAY, 0.65, 0.6));
  const shp = P(PAY, 1.1, 0.9);
  const spin = oQuint(P(PAY, 0.15, 1.3));
  const ang = spin * 720 + (D(PAY) > 1.45 ? (D(PAY) - 1.45) * 30 : 0);
  const ringP = oCubic(P(PAY, 0.15, 1.0));
  const CI = 2 * Math.PI * 22;

  const abs = { position: "absolute" as const, left: 0, top: 0 };
  const sectionHead = (top: number, num: string, en: string, enFs: number, z: { fs: number; lines: SItem[][] }, lh: number, h: ReturnType<typeof header>, op: number, ex: number) => (
    <div style={{ ...abs, left: SB.PAD, top, width: SB.IW, height: hdH(z.lines.length, lh), opacity: op, transform: `translateY(${f2(-ex * 18)}px)` }}>
      <div style={{ ...abs, width: 64, height: 60, overflow: "hidden" }}>
        <span style={{ ...abs, fontFamily: SB_MONO, fontSize: 50, lineHeight: "60px", fontWeight: 700, color: ACC, letterSpacing: -1, transform: `translateY(${f2((1 - h.pn) * 62)}px)` }}>{num}</span>
      </div>
      {en && (
        <div data-small-text="en" style={{ ...abs, left: 76, top: 4, fontFamily: SB_MONO, fontSize: enFs, letterSpacing: 4, fontWeight: 600, whiteSpace: "nowrap", color: `rgba(244,241,236,${dimA(0.55)})`, clipPath: `inset(0 ${f2((1 - h.pe) * 100)}% 0 0)` }}>{en}</div>
      )}
      <div data-fx-role="label" style={{ ...abs, left: 76, top: en ? 24 : 12, fontWeight: 600, color: "#F7F4EF" }}>
        <SbChars lines={z.lines} fs={z.fs} lh={lh} t={t} start={h.chars} step={0.032 / spd} spd={spd} color="#F7F4EF" sepColor={ACC} />
      </div>
    </div>
  );

  return (
    <div
      className={`hud sbx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      // 右锚点从右边缘缩放(纵向保持中心),拉大往左长;换卡居中时交给 hud.css 的中心缩放
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, transformOrigin: position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? "right center" : undefined }}
    >
      <div style={{ position: "relative", width: BW, height: BH, transform: shiftY ? `translateY(${f2(shiftY / cardScale)}px)` : undefined }}>
        <div style={{ ...abs, width: SB.W, height: HF, transformOrigin: "0 0", transform: `scale(${k.toFixed(4)})` }}>
          <div
            data-fx-role="group"
            style={{
              ...abs, width: SB.W, height: H, transformOrigin: "50% 0",
              fontFamily: SB_FONT, color: SB_INK,
              opacity: clamp01(pIn * 1.4) * (1 - exC),
              transform: `translateX(${f2((1 - pIn) * 60 + exC * 40)}px) scale(${(lerp(0.96, 1, pIn) - exC * 0.04).toFixed(4)})`,
              filter: bare ? BARE_SHADOW : undefined,
            }}
          >
            {!bare && (
              <div
                style={{
                  position: "absolute", inset: 0, borderRadius: 28,
                  background: "linear-gradient(160deg, rgba(30,28,27,0.94) 0%, rgba(14,14,16,0.95) 55%, rgba(10,10,12,0.96) 100%)",
                  boxShadow: "0 30px 80px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.07)",
                }}
              />
            )}
            <div style={{ position: "absolute", inset: 0, borderRadius: 28, overflow: "hidden" }}>
              {!bare && (
                <div
                  style={{
                    ...abs, width: 520, height: 520, borderRadius: "50%",
                    background: `radial-gradient(circle, ${sbRgba(accRgb, 0.22)} 0%, ${sbRgba(accRgb, 0.06)} 40%, ${sbRgba(accRgb, 0)} 70%)`,
                    transform: `translate(${f2(250 + 40 * Math.sin(t * spd * 0.6))}px,${f2(-260 + H * 0.15 + 30 * Math.cos(t * spd * 0.45))}px)`,
                  }}
                />
              )}
              <div style={{ ...abs, left: SB.PAD, height: 3, borderRadius: "0 0 3px 3px", background: ACC, width: f2(SB.IW * oCubic(P(0, 0.2, 0.9))) + "px" }} />

              {/* 眉题 */}
              {kicker && (
                <div
                  style={{
                    ...abs, left: SB.PAD, top: 30, fontSize: kFs, letterSpacing: 3, whiteSpace: "nowrap", color: `rgba(244,241,236,${dimA(0.72)})`,
                    opacity: pE * (1 - exE), transform: `translateX(${f2((1 - pE) * -24)}px) translateY(${f2(-exE * 14)}px)`,
                  }}
                >
                  <div style={{ ...abs, top: 7 * (kFs / 17), width: 9, height: 9, borderRadius: "50%", background: ACC, boxShadow: `0 0 0 ${f2(3 + pulse * 5)}px ${sbRgba(accRgb, 0.28 - pulse * 0.2)}` }} />
                  <div data-small-text="kicker" style={{ ...abs, left: 20 }}>
                    {kHead && <b style={{ fontFamily: SB_MONO, color: ACC, fontWeight: 600 }}>{kHead}</b>}
                    {kHead ? ` · ${kRest}` : kRest}
                  </div>
                </div>
              )}
              <div style={{ ...abs, left: SB.PAD, top: 66, height: 1, width: SB.IW, background: "rgba(255,255,255,0.12)", transformOrigin: "0 0", transform: `scaleX(${(oCubic(P(0, 0.3, 0.9)) * (1 - exE)).toFixed(4)})` }} />

              {/* ① */}
              {sectionHead(HD1_T, "01", libEn, enFs1, z1, lh1, h1, hd1Op, ex1)}

              {/* 库墙:小卡阻尼弹簧依次飞进虚线空位 */}
              <div style={{ ...abs, width: SB.IW, height: wallH, transformOrigin: "0 0", transform: `translate(${WALL_X}px,${WALL_Y}px) scale(${ws.toFixed(4)})`, opacity: 1 - exW }}>
                {Array.from({ length: n }, (_, i) => {
                  const col = i % cols;
                  const row = Math.floor(i / cols);
                  const gp = oCubic(P(LIB, -0.45 + i * 0.03, 0.4));
                  const st = LIB + i * step;
                  const p = prog(t, st, 0.6 / spd);
                  const sp = spring(p);
                  const rot = (1 - sp) * (i % 2 ? -10 : 10);
                  const pickI = pick.indexOf(i);
                  const hl = pickI >= 0 ? Math.sin(Math.PI * prog(t, FLY_T[pickI] - 0.15 / spd, 0.9 / spd)) : 0;
                  const a = oCubic(prog(t, st + 0.15 / spd, 0.7 / spd));
                  return (
                    <div key={i} style={{ ...abs, left: col * SB.COLW * cs, top: row * SB.ROWH * cs, width: 122, height: 92, transformOrigin: "0 0", transform: cs < 1 ? `scale(${cs.toFixed(4)})` : undefined }}>
                      <div style={{ ...abs, width: 120, height: 90, borderRadius: 11, border: "1px dashed rgba(255,255,255,0.16)", opacity: gp * (1 - prog(t, st + 0.2 / spd, 0.2 / spd)) }} />
                      {p > 0 && (
                        <div
                          data-fx-role="item"
                          style={{
                            ...abs, width: 122, height: 92, borderRadius: 11, background: "#1E1D21", overflow: "hidden", transformOrigin: "50% 50%",
                            boxShadow: `inset 0 0 0 1px rgba(255,255,255,0.08), 0 0 0 ${f2((hl * 3) / ws / cs)}px ${sbRgba(accRgb, hl)}`,
                            opacity: clamp01(p * 3.5),
                            transform: `translate(${f2((1 - sp) * 70)}px,${f2((1 - sp) * 46)}px) rotate(${f2(rot)}deg) scale(${(0.62 + 0.38 * sp).toFixed(4)})`,
                          }}
                        >
                          <SbThumb type={SB_TYPES[i % SB_TYPES.length]} t={t * spd} a={a} alt={i % 3 === 2} acc={ACC} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              {/* 库缩小后补的数量标签(原作写的是具体话题词,这里只留张数 + 通用字) */}
              <div
                style={{
                  ...abs, left: SB.PAD + SB.IW * SB.WALL_SHRINK + 22, top: WALL_Y + (wallH * SB.WALL_SHRINK) / 2 - 22,
                  fontSize: 14, letterSpacing: 2, whiteSpace: "nowrap", color: `rgba(244,241,236,${dimA(0.6)})`,
                  opacity: pT * (1 - exW), transform: `translateX(${f2((1 - pT) * 20)}px)`,
                }}
              >
                <em style={{ fontStyle: "normal", fontFamily: SB_MONO, color: ACC, fontSize: 34, fontWeight: 700, letterSpacing: 0, marginRight: 6, verticalAlign: -4 }}>{n}</em>
                项 · 已就位
              </div>

              {/* ② */}
              {sectionHead(HD2_T, "02", deckEn, enFs2, z2, lh2, h2, hd2Op, ex2)}

              {/* 编辑台:窗口栏 + 刻度尺 + 三个空位 + 播放头 */}
              <div
                style={{
                  ...abs, left: SB.PAD, top: DECK_T, width: SB.IW, height: SB.DECK_H, borderRadius: 16, background: "#17161A",
                  boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.09)", overflow: "hidden",
                  opacity: clamp01(pD * 1.5) * (1 - exD),
                  transform: `translateY(${f2((1 - pD) * 30 - exD * 18)}px) scale(${lerp(0.96, 1, pD).toFixed(4)})`,
                }}
              >
                <div style={{ ...abs, width: SB.IW, height: 30, background: "#222126" }}>
                  {[14, 30, 46].map((x) => (
                    <div key={x} style={{ ...abs, left: x, top: 10, width: 10, height: 10, borderRadius: "50%", background: "rgba(255,255,255,0.22)" }} />
                  ))}
                </div>
                <div style={{ ...abs, left: 16, top: 36, width: 492, height: 18 }}>
                  {Array.from({ length: 25 }, (_, q) => (
                    <div key={q}>
                      <div style={{ ...abs, left: (q * 492) / 24, top: q % 6 === 0 ? 6 : 10, width: 1, height: q % 6 === 0 ? 10 : 6, background: q % 6 === 0 ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.2)" }} />
                      {q % 6 === 0 && q < 24 && (
                        <div style={{ ...abs, left: (q * 492) / 24 + 4, top: -3, fontFamily: SB_MONO, fontSize: 10, color: "rgba(244,241,236,0.38)" }}>{"00:" + ("0" + q / 2).slice(-2)}</div>
                      )}
                    </div>
                  ))}
                </div>
                {SB.SLOT_X.map((x, s2) => {
                  const landT = FLY_T[s2] + FLY_D;
                  const landed = prog(t, landT - 0.05 / spd, 0.25 / spd);
                  const bump = t >= landT ? Math.exp(-7 * (t - landT) * spd) : 0;
                  return (
                    <div
                      key={s2}
                      data-fx-role="item"
                      style={{
                        ...abs, left: x, top: 62, width: 154, height: 114, borderRadius: 12, boxSizing: "border-box",
                        border: landed > 0.5 ? `1px solid ${sbRgba(accRgb, 0.2 + 0.7 * bump)}` : "1px dashed rgba(255,255,255,0.2)",
                      }}
                    >
                      <div style={{ ...abs, width: 152, textAlign: "center", lineHeight: "112px", fontSize: 26, color: "rgba(255,255,255,0.25)", opacity: 1 - landed }}>+</div>
                    </div>
                  );
                })}
                {phx >= 0 && (
                  <>
                    <div style={{ ...abs, left: 16 + phx - 40, top: 62, width: 40, height: 114, background: `linear-gradient(90deg, ${sbRgba(accRgb, 0)}, ${sbRgba(accRgb, 0.18)})` }} />
                    <div data-fx-role="bar" style={{ ...abs, left: 16 + phx, top: 34, width: 2, height: 156, background: ACC }}>
                      <div style={{ ...abs, left: -5, top: -2, width: 12, height: 8, borderRadius: 2, background: ACC }} />
                    </div>
                  </>
                )}
              </div>

              {/* 被选中的三张:沿弧线从库飞到轨道空位,落下回弹,播放头扫过时点亮 */}
              {pick.map((idx, j) => {
                const fp = prog(t, FLY_T[j], FLY_D);
                const exF = exD;
                if (fp <= 0 || exF >= 1) return null;
                const c0 = idx % cols;
                const r0 = Math.floor(idx / cols);
                const ws0 = wallScale(FLY_T[j]);
                const sx = WALL_X + c0 * SB.COLW * cs * ws0;
                const sy0 = WALL_Y + r0 * SB.ROWH * cs * ws0;
                const end = slotPos(j);
                const e = ioCubic(fp);
                const sc = spring(fp);
                const x = lerp(sx, end.x, e);
                const y = lerp(sy0, end.y, e) - Math.sin(Math.PI * e) * 70;
                const scl = lerp(ws0 * cs, SB.SLOT_SCALE, sc);
                const tilt = Math.sin(Math.PI * e) * (j === 1 ? -7 : 7);
                const land = Math.exp(-8 * Math.max(0, t - FLY_T[j] - FLY_D) * spd);
                const squash = t > FLY_T[j] + FLY_D ? 1 - 0.05 * land * Math.cos((t - FLY_T[j] - FLY_D) * spd * 22) : 1;
                const lift = Math.sin(Math.PI * e);
                const near = phx >= 0 ? Math.max(0, 1 - Math.abs(phx + 16 - (SB.SLOT_X[j] + 77)) / 90) : 0;
                return (
                  <div
                    key={j}
                    style={{
                      ...abs, width: 122, height: 92, transformOrigin: "0 0",
                      opacity: clamp01(fp * 6) * (1 - exF),
                      transform: `translate(${f2(x)}px,${f2(y - exF * 18)}px) rotate(${f2(tilt)}deg) scale(${scl.toFixed(4)},${(scl * squash).toFixed(4)})`,
                    }}
                  >
                    <div
                      style={{
                        ...abs, width: 122, height: 92, borderRadius: 11, background: "#1E1D21", overflow: "hidden",
                        boxShadow:
                          `inset 0 0 0 1px rgba(255,255,255,${f2(0.08 + near * 0.5)}), 0 ${f2(6 + lift * 18)}px ${f2(14 + lift * 26)}px rgba(0,0,0,${f2(0.25 + lift * 0.3)})` +
                          (near > 0 ? `, 0 0 0 2px ${sbRgba(accRgb, near)}` : ""),
                      }}
                    >
                      <SbThumb type={SB_TYPES[idx % SB_TYPES.length]} t={t * spd} a={1} alt={idx % 3 === 2} acc={ACC} />
                    </div>
                  </div>
                );
              })}

              {/* ③ 收益药丸:从圆点横向展开 → 指针快转两圈停住 → 高光扫过 */}
              {payZh && (
                <div style={{ ...abs, left: SB.PAD, top: PILL_T, width: SB.IW, height: PILL_H, opacity: clamp01(pP * 4) * (1 - exP), transform: `translateY(${f2((1 - oCubic(P(PAY, 0, 0.4))) * 24 - exP * 14)}px)` }}>
                  <div
                    style={{
                      ...abs, height: PILL_H, borderRadius: 46, background: ACC, overflow: "hidden",
                      boxShadow: `0 12px 34px ${sbRgba(accRgb, 0.28)}`, width: f2(lerp(92, SB.IW, eP)) + "px",
                    }}
                  >
                    {shp > 0 && shp < 1 && (
                      <div style={{ ...abs, left: lerp(-140, 560, ioCubic(shp)), width: 120, height: PILL_H, background: "linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.35) 50%, rgba(255,255,255,0) 100%)" }} />
                    )}
                    <svg viewBox="0 0 52 52" width={52} height={52} style={{ ...abs, left: 20, top: (PILL_H - 52) / 2 }}>
                      <circle cx={26} cy={26} r={22} fill="rgba(22,18,14,0.12)" />
                      <circle cx={26} cy={26} r={22} fill="none" stroke={SB_DARK} strokeWidth={3.5} strokeLinecap="round" strokeDasharray={f2(CI)} strokeDashoffset={f2(CI * (1 - ringP))} transform="rotate(-90 26 26)" />
                      <line x1={26} y1={26} x2={26} y2={12} stroke={SB_DARK} strokeWidth={3.5} strokeLinecap="round" transform={`rotate(${f2(ang)} 26 26)`} />
                      <line x1={26} y1={26} x2={35} y2={26} stroke={SB_DARK} strokeWidth={3.5} strokeLinecap="round" transform={`rotate(${f2(ang / 12)} 26 26)`} />
                      <circle cx={26} cy={26} r={3.2} fill={SB_DARK} />
                    </svg>
                    <div data-fx-role="label" style={{ ...abs, left: 88, top: 12, fontWeight: 700 }}>
                      <SbChars lines={zP.lines} fs={zP.fs} lh={lhP} t={t} start={PAY + 0.25 / spd} step={0.04 / spd} spd={spd} color={SB_DARK} sepOpacity={0.55} />
                    </div>
                    {payEn && (
                      <div data-small-text="payEn" style={{ ...abs, left: 90, top: 12 + zP.lines.length * lhP + 2, fontFamily: SB_MONO, fontSize: enFsP, letterSpacing: 4, fontWeight: 600, whiteSpace: "nowrap", color: "rgba(22,18,14,0.62)", clipPath: `inset(0 ${f2((1 - pEn) * 100)}% 0 0)` }}>
                        {payEn}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板 / 新动效·无底板时换成 StudioBuildPlate(逐帧动画版);其余情况原卡原样 */
function StudioBuild(props: EffectProps<StudioBuildParams>) {
  return useEmph() === "plate" ? <StudioBuildPlate {...props} /> : <StudioBuildClassic {...props} />;
}

export const studioBuildDef: EffectDef<StudioBuildParams> = {
  id: "studio-build",
  vTier: "half",
  name: "StudioBuild",
  description: "基建三拍 · 动效库铺开→收进编辑台→以后每条几分钟",
  tags: ["逐条落位", "塌缩收拢"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    kicker: "THE LOGIC · 这套逻辑",
    libEn: "STEP ONE",
    libZh: "第一步做什么(换成你的话)",
    deckEn: "STEP TWO",
    deckZh: "第二步做什么(换成你的话)",
    payEn: "THE PAYOFF",
    payZh: "之后能省下什么",
    chips: 12,
    chipStepMs: 130,
    libAt: 0.3,
    deckAt: 4,
    payAt: 7.7,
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
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "kicker", label: "眉题(EN · 中文)", type: "text" },
    { key: "libEn", label: "① EN 标签", type: "text" },
    { key: "libZh", label: "① 中文说明", type: "text" },
    { key: "deckEn", label: "② EN 标签", type: "text" },
    { key: "deckZh", label: "② 中文说明", type: "text" },
    { key: "payEn", label: "③ EN 标签", type: "text" },
    { key: "payZh", label: "③ 中文(药丸)", type: "text" },
    { key: "chips", label: "库里铺几张小卡", type: "range", min: 3, max: 16, step: 1, unit: "张" },
    { key: "chipStepMs", label: "小卡逐张间隔", type: "range", min: 40, max: 400, step: 10, unit: "ms" },
    { key: "libAt", label: "① 第一张小卡出现秒(卡点)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "deckAt", label: "② 编辑台出现秒(卡点)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "payAt", label: "③ 收益出现秒(卡点)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: StudioBuild,
};

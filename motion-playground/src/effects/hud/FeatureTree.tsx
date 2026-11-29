import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo, isVideoSrc } from "./MediaImg";
import { imgRetry } from "./imgRetry";
import {
  ACCENT_OPTIONS,
  ACCENT_SWATCH,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  REFLOW_CONTROL,
} from "./accent";

export interface FeatureTreeParams {
  theme: "dark" | "light";
  position: "left" | "center" | "right";
  /** 产品 logo(图路径,可空) */
  logo: string;
  /** 升级箭头尖上的版本号(可空 = 不画箭头) */
  version: string;
  /** 母功能名 */
  parent: string;
  /** 母功能上方 mono 小标 */
  parentEn: string;
  /** 子功能:一行一个「中文/动画图标」,图标 = cut / nodes / wand / sparkle */
  kids: string;
  /** 产出行左边的输入(可空 = 不画产出行) */
  input: string;
  /** 产出素材(图或视频路径) */
  outSrc: string;
  /** 产出小窗下的标注 */
  outLabel: string;
  /** 卡点秒(距卡片开始,| 分隔):logo升级|母功能|子1|子2|子3…|输入|产出。同秒的相邻子功能自动错开 0.55s */
  times: string;
  accent: string;
  /** 精修版:版本号旁的小字(空 = 不画这块) */
  verCap?: string;
  /** 精修版:母功能右上角标(空 = 不画) */
  badge?: string;
  /** 精修版:子功能图标 = 按每行写的 / 统一换成通用图形 */
  kidIcon?: "each" | "check" | "dot" | "sparkle";
  /** 子功能整块(含主干分支)相对默认位置的偏移,画布上直接拖子功能写入 */
  kidsX?: number;
  kidsY?: number;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  __t?: number;
  __start?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const easeBack = (p: number) => {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};

/* ---- 会动的图标:动作即语义,只在点亮后开始动(el = 点亮后经过的秒) ---- */

function IconSparkle({ el }: { el: number }) {
  const s = 0.86 + 0.14 * Math.sin(el * 4.2);
  const tw = 0.5 + 0.5 * Math.sin(el * 5.3 + 1.2);
  return (
    <svg viewBox="0 0 32 32" width="30" height="30">
      <g transform={`translate(14 16) rotate(${el * 40}) scale(${s})`}>
        <path d="M0 -11 L3 -3 L11 0 L3 3 L0 11 L-3 3 L-11 0 L-3 -3 Z" fill="currentColor" />
      </g>
      <g transform={`translate(26 7) scale(${0.4 + 0.6 * tw})`}>
        <path d="M0 -4 L1.2 -1.2 L4 0 L1.2 1.2 L0 4 L-1.2 1.2 L-4 0 L-1.2 -1.2 Z" fill="currentColor" />
      </g>
    </svg>
  );
}

/** 剪刀一开一合 = 拆镜 */
function IconCut({ el }: { el: number }) {
  const a = 8 + 14 * Math.abs(Math.sin(el * 5));
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <g transform={`rotate(${-a} 16 16)`}>
        <line x1="16" y1="16" x2="29" y2="16" />
        <circle cx="8" cy="16" r="4.2" />
        <line x1="12" y1="16" x2="16" y2="16" />
      </g>
      <g transform={`rotate(${a} 16 16)`}>
        <line x1="16" y1="16" x2="29" y2="16" />
        <circle cx="8" cy="16" r="4.2" />
        <line x1="12" y1="16" x2="16" y2="16" />
      </g>
      <circle cx="16" cy="16" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** 节点一个个连上 = 创建节点 */
function IconNodes({ el }: { el: number }) {
  const pts: [number, number][] = [[6, 24], [16, 8], [26, 24]];
  const cyc = (el * 0.9) % 1.6; // 0-1.2 依次连三条,之后停一下再重来
  const seg = (i: number) => clamp01((cyc - i * 0.4) / 0.4);
  const edges: [number, number][] = [[0, 1], [1, 2], [2, 0]];
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      {edges.map(([a, b], i) => {
        const p = seg(i);
        const [x1, y1] = pts[a];
        const [x2, y2] = pts[b];
        return <line key={i} x1={x1} y1={y1} x2={x1 + (x2 - x1) * p} y2={y1 + (y2 - y1) * p} opacity={p > 0 ? 1 : 0} />;
      })}
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={3.4 + 0.8 * Math.max(0, Math.sin(el * 6 - i * 1.3))} fill="currentColor" stroke="none" />
      ))}
    </svg>
  );
}

/** 魔法棒挥一下冒星 = 批量优化 */
function IconWand({ el }: { el: number }) {
  const r = -14 + 12 * Math.sin(el * 4.5);
  const burst = Math.abs(Math.sin(el * 4.5));
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
      <g transform={`rotate(${r} 8 26)`}>
        <line x1="8" y1="26" x2="21" y2="11" />
        <g transform={`translate(22 9) scale(${0.5 + 0.7 * burst})`}>
          <path d="M0 -5 L1.4 -1.4 L5 0 L1.4 1.4 L0 5 L-1.4 1.4 L-5 0 L-1.4 -1.4 Z" fill="currentColor" stroke="none" />
        </g>
      </g>
      <circle cx="27" cy="18" r={1.6 * burst} fill="currentColor" stroke="none" />
      <circle cx="15" cy="5" r={1.3 * (1 - burst)} fill="currentColor" stroke="none" />
    </svg>
  );
}

/** 问号轻轻晃 = 什么都不懂 */
function IconQuestion({ el }: { el: number }) {
  return (
    <svg viewBox="0 0 32 32" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
      <g transform={`rotate(${10 * Math.sin(el * 3)} 16 16)`}>
        <path d="M11 11 a5 5 0 1 1 7.5 4.3 c-1.6 1 -2.5 2 -2.5 4" />
        <circle cx="16" cy="25" r="1.6" fill="currentColor" stroke="none" />
      </g>
    </svg>
  );
}

const KID_ICON: Record<string, (p: { el: number }) => React.ReactElement> = {
  cut: IconCut,
  nodes: IconNodes,
  wand: IconWand,
  sparkle: IconSparkle,
};

/* 升级折线:和 drop-arrow 的 up 版同一套笔画(粗折线 + 错位阴影 + 三角头),缩成头部尺寸 */
const ZIG = "M10 98 L62 54 L96 76 L168 18";
const ZIG_LEN = 206;
// 箭头头部按最后一段的走向算:尖顺着方向伸出,底边垂直卡住杆子末端、比杆子宽一倍
const TIP = "194.5,-3.3 182.5,42.3 147.3,-1.3";
const TIP_ORIGIN = "164.9px 20.5px";

/**
 * 功能树:一个画面讲完「产品升级 → 一个母功能 → N 个子功能 → 产出」。
 * logo 立起、粗折线上冲弹出版本号;母功能大卡落下;树干一段段往下画,
 * 子功能挨个接上(每个图标用动作演它的意思);最后输入 → 流动箭头 → 真素材小窗。
 */
function FeatureTreeClassic({ params, playToken }: EffectProps<FeatureTreeParams>) {
  const { position, logo, version, parent, parentEn, kids, input, outSrc, outLabel, times, accent } = params;
  const entered = useEnter(playToken);
  const t = useCardElapsed(params, playToken);

  const kidList = (kids ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [zh, icon] = l.split("/").map((s) => s.trim());
      return { zh, icon: icon || "sparkle" };
    });
  const n = kidList.length;

  const raw = (times ?? "").split("|").map((s) => Number(s.trim()));
  const at = (i: number, fb: number) => (Number.isFinite(raw[i]) ? raw[i] : fb);
  const headAt = at(0, 0.2);
  const parentAt = at(1, headAt + 1);
  const kidAt: number[] = [];
  for (let i = 0; i < n; i++) {
    let v = at(2 + i, parentAt + 1 + i);
    if (i > 0 && v <= kidAt[i - 1] + 0.05) v = kidAt[i - 1] + 0.55; // 同秒自动错开
    kidAt.push(v);
  }
  const inAt = at(2 + n, (kidAt[n - 1] ?? parentAt) + 1.2);
  const outAt = at(3 + n, inAt + 1);

  const eLogo = easeOut(clamp01((t - headAt) / 0.45));
  const eZig = clamp01((t - headAt - 0.3) / 0.7);
  const eTip = easeBack(clamp01((t - headAt - 0.9) / 0.35));
  const eVer = easeBack(clamp01((t - headAt - 1.05) / 0.4));
  // 母功能:落位慢一拍(它在同一句话的后半截才被说出来)
  const pShow = parentAt + (parentAt <= headAt + 0.05 ? 1.1 : 0);
  const eParent = easeBack(clamp01((t - pShow) / 0.45));
  const eIn = easeOut(clamp01((t - inAt) / 0.4));
  const eFlow = clamp01((t - inAt - 0.25) / 0.6);
  const eOut = easeBack(clamp01((t - outAt) / 0.5));

  const ROW = 78; // 子功能行距(高 64 + 间距 14)
  const KID_H = 64;

  return (
    <div
      data-fx-role="group"
      className={`hud ftr hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      {/* ① 产品 + 升级 */}
      {(logo || version) && (
        <div className="ftr-head">
          {logo && (
            <img
              className="ftr-logo"
              src={logo}
              alt=""
              onError={imgRetry(logo)}
              style={{ opacity: eLogo, transform: `translateY(${(1 - eLogo) * 14}px)` }}
            />
          )}
          {version && (
            <div className="ftr-up">
              <svg className="ftr-zig" viewBox="0 0 214 110" aria-hidden="true">
                <g transform="translate(6 7)" opacity={eZig > 0 ? 1 : 0}>
                  <path className="ftr-zig-shadow" d={ZIG} strokeDasharray={ZIG_LEN} strokeDashoffset={ZIG_LEN * (1 - easeOut(eZig))} />
                  <polygon className="ftr-zig-shadow-tip" points={TIP} opacity={eTip} />
                </g>
                <g opacity={eZig > 0 ? 1 : 0}>
                  <path className="ftr-zig-main" d={ZIG} strokeDasharray={ZIG_LEN} strokeDashoffset={ZIG_LEN * (1 - easeOut(eZig))} />
                  <polygon
                    className="ftr-zig-tip"
                    points={TIP}
                    style={{ transformOrigin: TIP_ORIGIN, transform: `scale(${eTip})` }}
                  />
                </g>
              </svg>
              <b className="ftr-ver" style={{ opacity: clamp01(eVer * 1.4), transform: `rotate(-4deg) scale(${0.4 + 0.6 * eVer})` }}>
                {version}
              </b>
            </div>
          )}
        </div>
      )}

      {/* ② 母功能 */}
      <div
        className="ftr-parent"
        style={{ opacity: clamp01(eParent * 1.3), transform: `translateY(${(1 - eParent) * -18}px) scale(${0.9 + 0.1 * eParent})` }}
      >
        <span className="ftr-parent-ic">
          <IconSparkle el={Math.max(0, t - pShow)} />
        </span>
        <span className="ftr-parent-txt">
          {parentEn && <em>{parentEn}</em>}
          <b>{parent}</b>
        </span>
      </div>

      {/* ③ 子功能:树干一段段往下画,子卡挨个接上 */}
      <div className="ftr-tree" style={{ height: n ? (n - 1) * ROW + KID_H : 0 }}>
        <svg className="ftr-lines" width="80" height={(n - 1) * ROW + KID_H + 20} aria-hidden="true">
          {kidList.map((_, i) => {
            const e = easeOut(clamp01((t - kidAt[i] + 0.15) / 0.35));
            const y0 = i === 0 ? -18 : (i - 1) * ROW + KID_H / 2;
            const y1 = i * ROW + KID_H / 2;
            const vy = y0 + (y1 - y0) * Math.min(1, e * 1.6);
            const hx = 34 + 40 * clamp01((e - 0.55) / 0.45);
            return (
              <g key={i} opacity={e > 0 ? 1 : 0}>
                <line className="ftr-trunk" x1="34" y1={y0} x2="34" y2={vy} />
                {e > 0.55 && <line className="ftr-trunk" x1="34" y1={y1} x2={hx} y2={y1} />}
                {e > 0.55 && <circle className="ftr-joint" cx="34" cy={y1} r="5" />}
              </g>
            );
          })}
        </svg>
        {kidList.map((k, i) => {
          const e = easeBack(clamp01((t - kidAt[i] - 0.12) / 0.42));
          const Icon = KID_ICON[k.icon] ?? IconSparkle;
          const el = Math.max(0, t - kidAt[i]);
          return (
            <div
              key={i}
              className="ftr-kid"
              style={{ top: i * ROW, opacity: clamp01(e * 1.4), transform: `translateX(${(1 - e) * -26}px)` }}
            >
              <span className="ftr-kid-ic">
                <Icon el={el} />
              </span>
              <b>{k.zh}</b>
            </div>
          );
        })}
      </div>

      {/* ④ 产出:输入 → 流动箭头 → 真素材 */}
      {input && (
        <div className="ftr-out">
          <div className="ftr-in" style={{ opacity: eIn, transform: `translateY(${(1 - eIn) * 12}px)` }}>
            <span className="ftr-in-ic">
              <IconQuestion el={Math.max(0, t - inAt)} />
            </span>
            <b>{input}</b>
          </div>
          <svg className="ftr-flow" width="96" height="40" viewBox="0 0 96 40" aria-hidden="true" style={{ opacity: eFlow > 0 ? 1 : 0 }}>
            <line
              className="ftr-flow-line"
              x1="4"
              y1="20"
              x2={4 + 74 * easeOut(eFlow)}
              y2="20"
              strokeDashoffset={-(t * 46)}
            />
            <polygon className="ftr-flow-tip" points="78,9 94,20 78,31" opacity={eFlow >= 1 ? 1 : 0} />
          </svg>
          <div className="ftr-res" style={{ opacity: clamp01(eOut * 1.3), transform: `scale(${0.6 + 0.4 * eOut})` }}>
            <div className="ftr-res-frame">
              {outSrc ? (
                isVideoSrc(outSrc) ? (
                  <FxVideo className="ftr-res-media" src={outSrc} tStart={(params.__start ?? 0) + outAt} loop />
                ) : (
                  <img className="ftr-res-media" src={outSrc} alt="" onError={imgRetry(outSrc)} />
                )
              ) : (
                <div className="ftr-res-ph">产出素材</div>
              )}
            </div>
            {outLabel && <span className="ftr-res-lb">{outLabel}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── 垫底板版「功能树」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   每块深色圆角底板从左滑入(带一次轻微过冲的阻尼弹簧 + 模糊转清晰 + 0.96→1 缩放);
   升级行:logo 先到、版本号末位数字从下往上滚到位、上箭头浮起后轻轻上下点;
   母功能:字距由宽收紧、右上光晕慢呼吸;
   子功能:主干在每个子功能出现前「长」到位、分支线描出来、卡片弹入、图标框亮一下并回正;
   主干长成后光点沿主干循环下行;输入:逐字打出 + 光标闪;输入→产出:虚线流下来、箭头头点亮;
   产出:素材小窗弹入、画面 1.08→1 收紧、外框亮一下、进度条走、(视频)红点闪。
   有终点时最后 0.5 秒自下而上依次向左收走。全部画面是 t 的纯函数;只用行内样式。
   版式两种:stack = 参考作品的竖排(子功能在母功能下面);
   side = 竖版半让档,产出小窗挪到树的右边(竖排太高塞不进 y96–700)。
   子功能整块可在画布上单独拖(kidsX / kidsY),落位由用户自己定 */
const FT_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const FT_MONO = '"SF Mono", "Menlo", "PingFang SC", monospace';
const FT_EXIT = 0.5;
const FT_MARGIN = 48; // 出画底线:离画面边 48
const FT_FACE_W = 1920 - 120 - 1220; // 横版左右锚点:卡宽不越过人脸线(左锚右缘 ≤ x700 / 右锚左缘 ≥ x1220)
const FT_BASE_W = 470; // 参考作品的列宽
const FT_SAFE = 0.96; // 字宽是估算的,留一点余量
const FT_KID_X = 84; // 子卡离主列左缘(参考 156−72)
const FT_TRUNK_X = 40; // 主干 x(参考 112−72)
const FT_SIDE_OUT_W = 360; // side 版式的产出小窗宽

const ftCl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ftProg = (t: number, a: number, d: number) => ftCl((t - a) / d);
const ftEOut = (p: number) => 1 - Math.pow(1 - p, 3);
const ftEIO = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
/** 阻尼弹簧:0→1,带一次轻微过冲(照搬) */
const ftSpring = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-6 * p) * Math.cos(9 * p));
const f2 = (x: number) => +x.toFixed(2);
const f4 = (x: number) => +x.toFixed(4);

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限(和 RankBars 同一套) ── */
const ftIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const ftIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const ftEm = (c: string): number => (ftIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const ftMonoEm = (c: string): number => (ftIsWide(c) ? 1 : 0.62);
const ftLineW = (cs: string[], fs: number, ls: number, em = ftEm) => cs.reduce((w, c) => w + em(c) * fs + ls, 0);
const ftW = (s: string, fs: number, ls: number, em = ftEm) => ftLineW(Array.from(s), fs, ls, em);
const ftTrim = (cs: string[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
function ftSplit2(cs: string[]): [string[], string[]] | null {
  const w = cs.map((c) => ftEm(c));
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    const cost = Math.max(acc, total - acc) * (a === " " || b === " " || /[，。、！？：；·,.!?:;]/.test(a) ? 0.9 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (ftIsWord(a) && ftIsWord(b)) continue;
    const nb = cs.slice(i).find((c) => c !== " ") ?? "";
    if (/[，。、！？：；·,.!?:;）)」』》]/.test(nb)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [ftTrim(cs.slice(0, pick.at)), ftTrim(cs.slice(pick.at))] : null;
}
function ftGreedy(cs: string[], fs: number, ls: number, maxW: number) {
  const units: string[][] = [];
  cs.forEach((c, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && ftIsWord(cs[i - 1]) && ftIsWord(c)) last.push(c);
    else units.push([c]);
  });
  const lines: string[][] = [];
  let cur: string[] = [];
  units.forEach((u) => {
    if (cur.length && ftLineW([...cur, ...u], fs, ls) > maxW && (u.length > 1 ? ftLineW(u, fs, ls) <= maxW : true)) {
      lines.push(ftTrim(cur));
      cur = u[0] === " " ? [] : [...u];
    } else cur.push(...u);
  });
  if (cur.length) lines.push(ftTrim(cur));
  return lines.filter((l) => l.length);
}
type FtFit = { fs: number; lines: string[][] };
/** 字号与断行:单行 oneMax→oneMin → 两行 twoMax→min → min 字号多行兜底 */
function ftFit(text: string, maxW: number, oneMax: number, oneMin: number, twoMax: number, min: number, ls: number): FtFit {
  const cs = ftTrim(Array.from(text));
  if (!cs.length) return { fs: oneMax, lines: [] };
  for (let fs = oneMax; fs >= oneMin; fs--) if (ftLineW(cs, fs, ls) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? ftSplit2(cs) : null;
  if (two) for (let fs = twoMax; fs >= min; fs--) if (Math.max(ftLineW(two[0], fs, ls), ftLineW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: ftGreedy(cs, min, ls, maxW) };
}

type FtRgb = [number, number, number];
const ftRgba = (c: FtRgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const ftMix = (a: FtRgb, b: FtRgb, k: number): FtRgb => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * k)) as FtRgb;
/** 强调色 → 亮端 a1 / 深端 a2 */
function ftPalette(accent: string): { a1: FtRgb; a2: FtRgb } {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? ACCENT_SWATCH.blue;
  const n = parseInt(hex.slice(1), 16);
  const base: FtRgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return { a1: ftMix(base, [255, 255, 255], 0.22), a2: base };
}

/* ── 子功能图标:参考作品的静态线稿(剪刀 / 节点 / 魔杖)+ 通用图形(星芒 / 勾 / 圆点) ── */
function FtIcon({ name, color }: { name: string; color: string }) {
  const sp = { fill: "none", stroke: color, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" {...sp}>
      {name === "cut" ? (
        <>
          <circle cx="6" cy="6" r="3" />
          <circle cx="6" cy="18" r="3" />
          <path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12" />
        </>
      ) : name === "nodes" ? (
        <>
          <circle cx="5" cy="12" r="2.5" />
          <circle cx="19" cy="5" r="2.5" />
          <circle cx="19" cy="19" r="2.5" />
          <path d="M7.3 11L16.7 6M7.3 13l9.4 5" />
        </>
      ) : name === "wand" ? (
        <>
          <path d="M4 20L15 9" />
          <path d="M15 9l2-2" />
          <path d="M18 2v3M18 9v3M21 6h-3M15 6h-1M12.5 3.5l1.5 1.5M21.5 9.5L20 8" />
        </>
      ) : name === "check" ? (
        <path d="M5 12.5l4.5 4.5L19 7.5" strokeWidth={2.6} />
      ) : name === "dot" ? (
        <circle cx="12" cy="12" r="5" fill={color} stroke="none" />
      ) : (
        <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z" fill={color} stroke="none" />
      )}
    </svg>
  );
}

/* ── 版本号:去掉开头的 v;末位是数字就让末位从下往上滚到位(参考 1.0 → 1.5) ── */
function ftVersion(raw: string) {
  const s = raw.trim();
  const body = s.replace(/^[vV](?=\d)/, "");
  const vMark = /^\d/.test(body); // 数字版本号前面加小号 v
  const m = /^(.*?)(\d)$/.exec(body);
  if (!m) return { vMark, head: body, roll: null as number[] | null };
  const d = Number(m[2]);
  return { vMark, head: m[1], roll: Array.from({ length: 6 }, (_, i) => (d - 5 + i + 10) % 10) };
}

type FtBox = { x: number; y: number; w: number; h: number };
type FtContent = {
  logo: boolean;
  ver: ReturnType<typeof ftVersion> | null;
  cap: string;
  eb: string;
  title: string;
  badge: string;
  kids: string[];
  input: string;
};
type FtLay = {
  W: number;
  H: number;
  logo: FtBox | null;
  ver: (FtBox & { fs: number }) | null;
  mother: FtBox & { eb: FtFit | null; title: FtFit; titleTop: number };
  kids: (FtBox & { fit: FtFit; by: number })[];
  trunkX: number;
  trunkY0: number;
  tgt: number[];
  branches: string[];
  input: (FtBox & { fit: FtFit }) | null;
  flow: { x1: number; y1: number; x2: number; y2: number; head: string } | null;
  out: FtBox | null;
};

const FT_CAP_LS = 1.8;
const ftCapW = (cap: string) => (cap ? Math.max(ftW("UPGRADE", 13, FT_CAP_LS, ftMonoEm), ftW(cap, 15, 0)) : 0);
const ftNumW = (v: NonNullable<FtContent["ver"]>, fs: number) =>
  (v.vMark ? 0.6 * fs * 0.48 + 4 : 0) + ftW(v.head, fs, -0.02 * fs) + (v.roll ? 0.6 * fs : 0);
const ftVerW = (c: FtContent, fs: number) => (c.ver ? 22 + (c.cap ? ftCapW(c.cap) + 16 : 0) + ftNumW(c.ver, fs) + 16 + 26 + 26 : 0);
const ftBadgeW = (b: string) => (b ? ftW(b, 14, 0.5) + 22 : 0);
const FT_TAG_W = ftW("INPUT", 14, 2, ftMonoEm);
// 各块在单行时需要的宽(估算)
const ftNeedHead = (c: FtContent) => (c.logo ? 104 : 0) + ftVerW(c, 58);
const ftNeedMother = (c: FtContent) => 60 + (c.badge ? ftBadgeW(c.badge) + 12 : 0) + ftW(c.title, 54, 2) / FT_SAFE;
const ftNeedKid = (zh: string) => 124 + ftW(zh, 30, 1) / FT_SAFE; // 子卡自身宽
const ftNeedInput = (c: FtContent) => 96 + FT_TAG_W + ftW(c.input, 30, 1.2) / FT_SAFE;

function ftLayout(c: FtContent, mode: "stack" | "side", W: number): FtLay {
  const n = c.kids.length;
  const KH = n >= 5 ? 58 : 66;
  const KG = n >= 5 ? 10 : 14;
  // ① 升级行
  let y = 0;
  let logo: FtBox | null = null;
  let ver: FtLay["ver"] = null;
  if (c.logo || c.ver) {
    if (c.logo) logo = { x: 0, y: 0, w: 88, h: 88 };
    if (c.ver) {
      const vx = c.logo ? 104 : 0;
      let fs = 58;
      while (fs > 36 && ftVerW(c, fs) > W - vx) fs--;
      ver = { x: vx, y: 0, w: ftVerW(c, fs), h: 88, fs };
    }
    y = 116;
  }
  // ② 母功能
  const bw = c.badge ? ftBadgeW(c.badge) + 12 : 0;
  const eb = c.eb ? ftFit(c.eb, (W - 58 - bw) * FT_SAFE, 17, 14, 14, 14, 2.4) : null;
  const ebH = eb ? eb.lines.length * eb.fs * 1.3 : 0;
  const titleTop = eb ? 20 + ebH + 2 : 24;
  const title = ftFit(c.title, (W - 60 - bw) * FT_SAFE, 54, 44, 48, 44, 2);
  const mH = Math.round(titleTop + Math.max(1, title.lines.length) * title.fs * 1.15 + 14);
  const mother = { x: 0, y, w: W, h: mH, eb, title, titleTop };
  // ③ 子功能 + 主干
  const kw = W - FT_KID_X;
  const kx = FT_KID_X;
  const trunkX = FT_TRUNK_X;
  const kids: FtLay["kids"] = [];
  const tgt: number[] = [];
  const branches: string[] = [];
  const trunkY0 = mother.y + mH;
  let ky = mother.y + mH + 34;
  c.kids.forEach((zh) => {
    const fit = ftFit(zh, (kw - 124) * FT_SAFE, 30, 30, 30, 30, 1);
    const h = Math.max(KH, Math.round(Math.max(1, fit.lines.length) * 30 * 1.25 + 22));
    const by = ky + h / 2;
    tgt.push(by - 14);
    branches.push(`M${trunkX} ${by - 14} Q${trunkX} ${by} ${trunkX + 14} ${by} L${kx} ${by}`);
    kids.push({ x: kx, y: ky, w: kw, h, fit, by });
    ky += h + KG;
  });
  const kidsBottom = n ? ky - KG : mother.y + mH;
  let H = kidsBottom;
  let Wtot = W;
  // ④ 输入 → 产出
  let input: FtLay["input"] = null;
  let flow: FtLay["flow"] = null;
  let out: FtBox | null = null;
  if (c.input) {
    const iw = W;
    const ix = 0;
    const iy = kidsBottom + 30;
    const fit = ftFit(c.input, (iw - 96 - FT_TAG_W) * FT_SAFE, 30, 30, 30, 30, 1.2);
    const ih = Math.max(66, Math.round(Math.max(1, fit.lines.length) * 30 * 1.3 + 22));
    input = { x: ix, y: iy, w: iw, h: ih, fit };
    const ib = iy + ih;
    if (mode === "side") {
      // 竖版半让:产出小窗放到树的右边,流线横着走
      const ow = FT_SIDE_OUT_W;
      const oh = Math.round((ow * 9) / 16);
      const cy = iy + ih / 2;
      flow = { x1: W, y1: cy, x2: W + 30, y2: cy, head: `M${W + 28} ${cy - 8} L${W + 38} ${cy} L${W + 28} ${cy + 8}` };
      out = { x: W + 42, y: Math.max(0, ib - oh), w: ow, h: oh };
      H = Math.max(ib, out.y + oh);
      Wtot = W + 42 + ow;
    } else {
      const fx = ix + iw / 2;
      flow = { x1: fx, y1: ib, x2: fx, y2: ib + 30, head: `M${fx - 8} ${ib + 28} L${fx} ${ib + 38} L${fx + 8} ${ib + 28}` };
      const oh = Math.round((iw * 264) / 470);
      out = { x: ix, y: ib + 42, w: iw, h: oh };
      H = Math.max(H, ib + 42 + oh);
    }
  }
  return { W: Wtot, H, logo, ver, mother, kids, trunkX, trunkY0, tgt, branches, input, flow, out };
}

function FeatureTreePlate({ params, playToken }: EffectProps<FeatureTreeParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉各块深色底板(底色/细描边/投影)和母功能身后的光晕;强调色条、图标框、角标、产出小窗照留,灰字调亮
  const { position, logo, version, parent, parentEn, kids, input, outSrc, outLabel, times, accent } = params;
  const t0 = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string; centerOnStage?: boolean };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const T_OUT = DUR - FT_EXIT / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  const P = (a: number, o: number, d: number) => ftProg(t, a + o / spd, d / spd); // 卡点 a 之后 o 秒开始、d 秒做完(按 1 倍速写)
  const D = (a: number, o = 0) => (t - a) * spd - o; // 卡点之后动作内部的流逝秒数(1 倍速计)
  const pal = ftPalette(accent);
  const A1 = ftRgba(pal.a1, 1);

  // ── 内容 ──
  const kidList = String(kids ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [zh, icon] = l.split("/").map((s) => s.trim());
      return { zh: zh ?? "", icon: icon || "sparkle" };
    });
  const n = kidList.length;
  const iconMode = params.kidIcon ?? "each";
  const verText = String(version ?? "").trim();
  const C: FtContent = {
    logo: !!logo,
    ver: verText ? ftVersion(verText) : null,
    cap: String(params.verCap ?? "").trim(),
    eb: String(parentEn ?? "").trim(),
    title: String(parent ?? "").trim(),
    badge: String(params.badge ?? "").trim(),
    kids: kidList.map((k) => k.zh),
    input: String(input ?? "").trim(),
  };
  const hasHead = C.logo || !!C.ver;

  // ── 卡点(和原卡同一套 times):升级|母功能|子1…|输入|产出 ──
  const raw = String(times ?? "").split("|").map((s) => Number(s.trim()));
  const at = (i: number, fb: number) => (Number.isFinite(raw[i]) ? raw[i] : fb);
  const headAt = at(0, 0.2);
  const parentAt = at(1, headAt + 1);
  const kidAt: number[] = [];
  for (let i = 0; i < n; i++) {
    let v = at(2 + i, parentAt + 1 + i);
    if (i > 0 && v <= kidAt[i - 1] + 0.05) v = kidAt[i - 1] + 0.2; // 同秒紧跟上一个(参考 4.8 → 5.0)
    kidAt.push(v);
  }
  const inAt = at(2 + n, (kidAt[n - 1] ?? parentAt) + 1.2);
  const outAt = at(3 + n, inAt + 1);
  // 母功能和升级同一秒时晚 0.2s(参考 0.15 → 0.35)
  const motherAt = hasHead && parentAt <= headAt + 0.05 ? headAt + 0.2 : parentAt;

  // ── 版面尺寸:躲脸约束只按默认大小、默认位置(scale=1、offset=0)算;不出画按真实 scale / offset 算 ──
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const onStage = extra.centerOnStage === true; // 「换卡居中」交给 hud.css 的中心缩放
  const side = onStage || position === "center" ? "center" : position === "right" ? "right" : "left";
  const vHalf = vertical && !onStage && extra.vTier === "half"; // 竖版半让档:卡从 y96 往下挂,只能用到 y700
  const mode: "stack" | "side" = vHalf && C.input ? "side" : "stack";
  const frameW =
    side === "left" ? (SW - FT_MARGIN - 120 - ox) / s : side === "right" ? (SW - 120 + ox - FT_MARGIN) / s : (SW - 2 * FT_MARGIN - 2 * Math.abs(ox)) / s;
  // 锁住版式(默认):排版宽按没拖动时算,拖到哪样子都不变,出画只靠下面 fit 整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const frameL = params.reflowOnDrag
    ? frameW
    : side === "left" ? (SW - FT_MARGIN - 120) / s : side === "right" ? (SW - 120 - FT_MARGIN) / s : (SW - 2 * FT_MARGIN) / s;
  const faceW = vertical || side === "center" ? Infinity : FT_FACE_W;
  const colMax = Math.min(faceW, frameL, 600);
  const kidNeed = Math.max(0, ...C.kids.map(ftNeedKid));
  // 宽度跟着内容走:短内容保持参考作品的 470,长了往宽里让,到上限再换行
  const need = Math.max(FT_BASE_W, ftNeedHead(C), ftNeedMother(C), FT_KID_X + kidNeed, C.input ? ftNeedInput(C) : 0);
  const L = ftLayout(C, mode, Math.round(Math.max(420, Math.min(colMax, need))));
  const { W, H } = L;
  // 高度上限:竖版半让区 y96–700 按 scale=1 算(躲脸);不出画按真实 scale / offset
  const frameH = vHalf ? (SH - 2 * FT_MARGIN) / s : (SH - 2 * FT_MARGIN - 2 * Math.abs(oy)) / s;
  const maxH = Math.min(vHalf ? 700 - 96 : Infinity, frameH);
  const fit = Math.min(1, maxH / H, frameW / W);
  // 竖版半让档:从上沿往下放大;放大后快出下边时整块上移(scale=1 时恒为 96)
  const vTopHalf = Math.round(Math.min(96, SH - FT_MARGIN - H * fit * s));
  const anchorFix: CSSProperties = onStage
    ? {}
    : side === "right"
      ? { transformOrigin: vHalf ? "100% 0" : "100% 50%", ...(vHalf ? { top: vTopHalf } : null) } // 右锚从右边缘缩放:拉大只往左长
      : vHalf
        ? { transformOrigin: side === "center" ? "50% 0" : "0 0", top: vTopHalf }
        : {};
  const dirX = side === "right" ? 1 : -1; // 进出场方向:靠哪边就从哪边进出
  // 子功能整块的拖动偏移:参数按舞台像素存,版面里有 fit / 整卡缩放,换算回版面坐标
  const kidsShift = `translate(${f2((Number(params.kidsX) || 0) / (fit * s))}px, ${f2((Number(params.kidsY) || 0) / (fit * s))}px)`;

  // ── 统一入场/出场(照搬 block):从侧边滑入 + 弹簧 + 模糊转清晰;收走按顺序 ──
  const out = ftEIO(ftProg(t, T_OUT, 0.5 / spd));
  const block = (anchor: number, delay: number, dur: number, order: number, dx = 36): { st: CSSProperties; inP: number } => {
    const pi = P(anchor, delay, dur);
    const sp = ftSpring(pi);
    const o = ftEOut(ftCl(pi * 1.6));
    const po = ftEIO(ftProg(t, T_OUT + (order * 0.03) / spd, 0.26 / spd));
    const x = dirX * (dx * (1 - sp) + 60 * po);
    const filters = [pi < 1 ? `blur(${f2((1 - o) * 6)}px)` : "", bare ? BARE_SHADOW : ""].filter(Boolean).join(" ");
    return {
      inP: pi,
      st: {
        opacity: f4(o * (1 - po)),
        transform: `translateX(${f2(x)}px) scale(${f4(0.96 + 0.04 * sp)})`,
        transformOrigin: side === "right" ? "right center" : "left center",
        filter: filters || undefined,
      },
    };
  };
  const plate = (r = 18): CSSProperties =>
    bare
      ? { borderRadius: r }
      : {
          borderRadius: r,
          background: "rgba(16,17,22,0.80)",
          border: "1px solid rgba(255,255,255,0.10)",
          boxShadow: "0 18px 40px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.08)",
        };
  const dim = (a: number, b: number) => `rgba(255,255,255,${bare ? b : a})`;
  const abs = (b: FtBox): CSSProperties => ({ position: "absolute", left: b.x, top: b.y, width: b.w, height: b.h, boxSizing: "border-box" });
  const oN = n + 2; // 收走顺序:产出 0 → 输入 2 → 子功能 → 母功能 → 升级行(自下而上)

  // ── 主干生长(照搬:第一段提前 0.25s 长 0.3s,之后每段提前 0.2s 长 0.22s,紧跟的段按间隔压短) ──
  const grow = kidAt.map((k, i) => {
    if (i === 0) return { a: k - 0.25 / spd, d: 0.3 / spd };
    const g = Math.min(0.2, Math.max(0.08, (k - kidAt[i - 1]) * 0.9));
    return { a: k - g / spd, d: Math.min(0.22, g) / spd };
  });
  let trunkY = L.trunkY0;
  grow.forEach((g, i) => {
    const pg = ftEOut(ftProg(t, g.a, g.d));
    const from = i === 0 ? L.trunkY0 : L.tgt[i - 1];
    if (pg > 0) trunkY = from + (L.tgt[i] - from) * pg;
  });
  const trunkOn = n > 0 && t >= grow[0].a;
  // 光点:生长时跟着生长端,长成后沿主干循环下行
  const lastAt = kidAt[n - 1] ?? 0;
  const yEnd = L.tgt[n - 1] ?? L.trunkY0;
  let sy = L.trunkY0;
  let so = 0;
  if (n > 0 && t >= grow[0].a) {
    if (t < lastAt) {
      sy = trunkY;
      so = 1;
    } else if (yEnd - L.trunkY0 > 1) {
      const cyc = (((t - lastAt) * spd) % 1.6) / 1.6;
      sy = L.trunkY0 + (yEnd - L.trunkY0) * ftEIO(cyc);
      so = Math.sin(cyc * Math.PI);
    }
  }

  // ① 升级行
  const bLogo = block(headAt, 0, 0.6, oN + 2);
  const bVer = block(headAt, 0.1, 0.6, oN + 2);
  const rp = ftEIO(P(headAt, 0.3, 0.7));
  const ap = P(headAt, 0.95, 0.5);
  const bob = ap >= 1 ? Math.sin(D(headAt, 1.45) * Math.PI * 1.2) * 2.5 : 0;
  // ② 母功能
  const bMom = block(motherAt, 0, 0.7, oN + 1);
  const breath = 0.55 + 0.45 * Math.sin((t * spd * Math.PI * 2) / 2.6);
  const lt = ftCl(bMom.inP * 1.4);
  // ④ 输入 / 产出
  const bIn = block(inAt, -0.2, 0.55, 2);
  const inLen = L.input ? L.input.fit.lines.reduce((a, l) => a + l.length, 0) : 0;
  const typedN = Math.floor(Math.min(inLen, Math.max(0, ((t - inAt) * spd) / 0.09)));
  const typing = t >= inAt && typedN < inLen;
  const curOn = typing || Math.floor(t * spd * 2.4) % 2 === 0;
  const pf = ftEOut(P(outAt, -0.35, 0.35));
  const headOp = ftEOut(P(outAt, -0.15, 0.2));
  const bOut = block(outAt, 0, 0.7, 0, 30);
  const st = Math.max(0, D(outAt));
  const isVid = !!outSrc && isVideoSrc(outSrc);
  const ofl = Math.exp(-st * 2.5) * (t >= outAt ? 1 : 0);

  const ver = C.ver;
  const vfs = L.ver?.fs ?? 58;
  const tFit = L.mother.title;
  const tSize = tFit.fs;
  let ci = 0; // 输入逐字的全局序号

  return (
    <div
      className={`hud ftrx hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...anchorFix }}
    >
      {/* 外框按缩放后的版面占位,锚点不随动画漂 */}
      <div style={{ position: "relative", width: W * fit, height: H * fit, flex: "none" }}>
        <div
          data-fx-role="group"
          style={{
            position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "0 0", transform: fit < 1 ? `scale(${f4(fit)})` : undefined,
            color: "#fff", fontFamily: FT_FONT, WebkitFontSmoothing: "antialiased",
          }}
        >
          {/* 连线层:输入→产出的流线(在各块下面);主干 / 分支跟子功能一起在下面的可拖块里 */}
          <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", filter: bare ? BARE_SHADOW : undefined }} aria-hidden="true">
            {L.flow && (
              <>
                <line
                  x1={L.flow.x1} y1={L.flow.y1}
                  x2={f2(L.flow.x1 + (L.flow.x2 - L.flow.x1) * pf)} y2={f2(L.flow.y1 + (L.flow.y2 - L.flow.y1) * pf)}
                  stroke={A1} strokeWidth={3} strokeLinecap="round" strokeDasharray="2 8" strokeDashoffset={f2(-(t * spd * 30) % 10)}
                  opacity={pf > 0 ? f4(1 - out) : 0}
                />
                <path d={L.flow.head} fill="none" stroke={A1} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" opacity={f4(headOp * (1 - out))} />
              </>
            )}
          </svg>

          {/* ① 升级行:logo + 版本号末位滚动 + 上箭头 */}
          {L.logo && (
            <div
              style={{
                ...abs(L.logo), ...bLogo.st, borderRadius: 22, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center",
                ...(bare ? null : { background: "rgba(16,17,22,0.85)", border: "1px solid rgba(255,255,255,0.10)" }),
              }}
            >
              <img src={logo} alt="" onError={imgRetry(logo)} style={{ width: "100%", height: "100%", objectFit: "contain", padding: bare ? 0 : 12, boxSizing: "border-box" }} />
            </div>
          )}
          {L.ver && ver && (
            <div
              data-fx-role="reading"
              style={{
                position: "absolute", left: L.ver.x, top: L.ver.y, height: 88, boxSizing: "border-box", padding: "0 26px 0 22px",
                display: "flex", alignItems: "center", gap: 16, whiteSpace: "nowrap", ...plate(), ...bVer.st,
              }}
            >
              {C.cap && (
                <div style={{ fontSize: 15, color: dim(0.62, 0.88), lineHeight: 1.3 }}>
                  <b style={{ display: "block", color: A1, fontWeight: 600, fontSize: 13, fontFamily: FT_MONO, letterSpacing: FT_CAP_LS }}>UPGRADE</b>
                  {C.cap}
                </div>
              )}
              <div style={{ fontSize: vfs, fontWeight: 800, lineHeight: 1, display: "flex", alignItems: "flex-end", letterSpacing: "-0.02em" }}>
                {ver.vMark && (
                  <span style={{ fontSize: vfs * 0.48, color: dim(0.5, 0.85), marginRight: 4, paddingBottom: vfs * 0.086, fontWeight: 600 }}>v</span>
                )}
                {ver.head}
                {ver.roll && (
                  <span style={{ display: "inline-block", height: vfs, overflow: "hidden", position: "relative", width: vfs * 0.6 }}>
                    <span style={{ position: "absolute", left: 0, top: 0, color: A1, transform: `translateY(${f2(-vfs * (ver.roll.length - 1) * rp)}px)` }}>
                      {ver.roll.map((d, k) => (
                        <div key={k} style={{ height: vfs, lineHeight: `${vfs}px` }}>{d}</div>
                      ))}
                    </span>
                  </span>
                )}
              </div>
              <svg viewBox="0 0 24 24" width="26" height="26" style={{ flex: "none", opacity: f4(ftEOut(ap)), transform: `translateY(${f2((1 - ftEOut(ap)) * 14 + bob)}px)` }}>
                <path d="M12 20V5M5 11l7-7 7 7" fill="none" stroke={A1} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          )}

          {/* ② 母功能:强调色竖条 + 小标 + 大字(字距收紧)+ 角标 + 光晕呼吸 */}
          <div style={{ ...abs(L.mother), overflow: "hidden", ...plate(), ...bMom.st }}>
            {!bare && (
              <div
                style={{
                  position: "absolute", right: -60, top: -60, width: 220, height: 220, borderRadius: "50%",
                  background: `radial-gradient(circle, ${ftRgba(pal.a1, 0.35)}, ${ftRgba(pal.a1, 0)} 65%)`,
                  opacity: f4(ftEOut(bMom.inP) * (0.5 + 0.5 * breath)),
                }}
              />
            )}
            <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, background: `linear-gradient(180deg, ${A1}, ${ftRgba(pal.a2, 1)})` }} />
            {L.mother.eb && (
              <div style={{ position: "absolute", left: 34, top: 20, fontSize: L.mother.eb.fs, lineHeight: 1.3, color: A1, fontFamily: FT_MONO, letterSpacing: "0.14em", whiteSpace: "pre" }}>
                {L.mother.eb.lines.map((l) => l.join("")).join("\n")}
              </div>
            )}
            <div
              data-fx-role="label"
              style={{
                position: "absolute", left: 32, top: L.mother.titleTop, fontSize: tSize, lineHeight: 1.15, fontWeight: 800, whiteSpace: "pre",
                letterSpacing: `${f4(0.04 + 0.12 * (1 - ftEOut(lt)))}em`,
              }}
            >
              {tFit.lines.map((l) => l.join("")).join("\n")}
            </div>
            {C.badge && (
              <div
                style={{
                  position: "absolute", right: 22, top: 22, fontSize: 14, lineHeight: 1.2, padding: "5px 10px", borderRadius: 999, whiteSpace: "nowrap",
                  background: ftRgba(pal.a1, 0.16), color: A1, border: `1px solid ${ftRgba(pal.a1, 0.4)}`,
                }}
              >
                {C.badge}
              </div>
            )}
          </div>

          {/* ③ 子功能:分支描完卡片弹入,图标框亮一下并回正。整块(含主干分支)可在画布上单独拖 */}
          <div
            data-drag-x="kidsX"
            data-drag-y="kidsY"
            style={{ position: "absolute", left: 0, top: 0, width: W, height: H, pointerEvents: "none", transform: kidsShift }}
          >
          <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", filter: bare ? BARE_SHADOW : undefined }} aria-hidden="true">
            {trunkOn && (
              <line x1={L.trunkX} y1={L.trunkY0} x2={L.trunkX} y2={f2(trunkY)} stroke={A1} strokeWidth={3} strokeLinecap="round" opacity={f4(1 - out)} />
            )}
            {L.branches.map((d, k) => {
              const pb = ftEOut(P(kidAt[k], -0.1, 0.22));
              return (
                <path
                  key={k} d={d} fill="none" stroke={A1} strokeWidth={3} strokeLinecap="round" pathLength={1}
                  strokeDasharray="1 1" strokeDashoffset={f4(1 - pb)} opacity={pb > 0 ? f4(1 - out) : 0}
                />
              );
            })}
          </svg>
          {n > 0 && (
            <div
              style={{
                position: "absolute", left: L.trunkX - 12, top: f2(sy - 12), width: 24, height: 24, borderRadius: "50%", pointerEvents: "none",
                background: `radial-gradient(circle, #fff 0%, ${A1} 40%, ${ftRgba(pal.a1, 0)} 100%)`, opacity: f4(so * (1 - out)),
              }}
            />
          )}
          {L.kids.map((k, i) => {
            const b = block(kidAt[i], 0, 0.6, oN - i, 24);
            const flash = Math.exp(-Math.max(0, D(kidAt[i])) * 3) * (t >= kidAt[i] ? 1 : 0);
            const icon = iconMode === "each" ? kidList[i].icon : iconMode;
            return (
              <div
                key={i}
                data-fx-role="reading"
                style={{ ...abs(k), display: "flex", alignItems: "center", gap: 16, padding: "0 18px 0 12px", ...plate(16), ...b.st, pointerEvents: "auto", cursor: "move" }}
              >
                <div
                  style={{
                    width: 44, height: 44, borderRadius: 12, flex: "none", display: "flex", alignItems: "center", justifyContent: "center",
                    background: ftRgba(pal.a1, f4(0.14 + 0.4 * flash)), border: `1px solid ${ftRgba(pal.a1, 0.35)}`,
                    transform: `rotate(${f2(-12 * (1 - ftSpring(P(kidAt[i], 0, 0.6))))}deg)`,
                  }}
                >
                  <FtIcon name={icon} color={A1} />
                </div>
                <div data-fx-role="label" style={{ flex: 1, minWidth: 0, fontSize: k.fit.fs, lineHeight: 1.25, fontWeight: 700, letterSpacing: 1, whiteSpace: "pre" }}>
                  {k.fit.lines.map((l) => l.join("")).join("\n")}
                </div>
              </div>
            );
          })}
          </div>

          {/* ④ 输入:逐字打出 + 光标 */}
          {L.input && (
            <div
              data-fx-role="reading"
              style={{
                ...abs(L.input), display: "flex", alignItems: "center", gap: 14, padding: "0 22px",
                ...plate(L.input.fit.lines.length > 1 ? 26 : 999), ...bIn.st,
              }}
            >
              <span style={{ color: A1, fontSize: 26, fontWeight: 700, flex: "none" }}>›</span>
              <div style={{ flex: 1, minWidth: 0, fontSize: 30, lineHeight: 1.3, fontWeight: 700, letterSpacing: 1.2, whiteSpace: "pre" }}>
                {L.input.fit.lines.map((line, li) => (
                  <div key={li}>
                    {line.map((c, j) => {
                      const idx = ci++;
                      return (
                        <span key={j}>
                          {idx === 0 && typedN === 0 && <FtCursor on={curOn} color={A1} />}
                          <span style={{ visibility: idx < typedN ? "visible" : "hidden" }}>{c}</span>
                          {idx === typedN - 1 && <FtCursor on={curOn} color={A1} />}
                        </span>
                      );
                    })}
                  </div>
                ))}
              </div>
              <span style={{ flex: "none", fontSize: 14, fontFamily: FT_MONO, letterSpacing: 2, color: dim(0.45, 0.85) }}>INPUT</span>
            </div>
          )}

          {/* ⑤ 产出:素材小窗(没素材 = 色块流动的通用占位) */}
          {L.out && (
            <div style={{ ...abs(L.out), borderRadius: 18, overflow: "hidden", ...(bare ? null : { boxShadow: "0 18px 40px rgba(0,0,0,0.28)" }), ...bOut.st }}>
              <div
                style={{
                  position: "absolute", inset: 0, background: "linear-gradient(160deg,#1b2233,#2a1c22)",
                  transform: `scale(${f4(1.08 - 0.08 * ftEOut(P(outAt, 0, 1.2)))})`,
                }}
              >
                {outSrc ? (
                  isVid ? (
                    <FxVideo src={outSrc} tStart={(extra.__start ?? 0) + outAt} loop style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <img src={outSrc} alt="" onError={imgRetry(outSrc)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                  )
                ) : (
                  (
                    [
                      [40, 10, 0.9, 70, 40, 260, pal.a1, 0.55],
                      [240, 60, 1.3, 60, 50, 220, [110, 140, 255] as FtRgb, 0.5],
                      [140, 120, 0.7, 80, 30, 180, [255, 110, 140] as FtRgb, 0.45],
                    ] as [number, number, number, number, number, number, FtRgb, number][]
                  ).map(([bx, by, sp, ax, ay, sz, col, a], j) => {
                    const k = L.out!.w / 470;
                    const x = (bx + Math.sin(st * sp + j * 2) * ax) * k;
                    const yy = (by + Math.cos(st * sp * 0.8 + j) * ay) * k;
                    return (
                      <div
                        key={j}
                        style={{
                          position: "absolute", left: 0, top: 0, width: sz * k, height: sz * k, borderRadius: "50%",
                          background: `radial-gradient(circle, ${ftRgba(col, a)}, ${ftRgba(col, 0)} 70%)`, transform: `translate(${f2(x)}px, ${f2(yy)}px)`,
                        }}
                      />
                    );
                  })
                )}
              </div>
              <div
                style={{
                  position: "absolute", left: 16, top: 14, fontSize: 14, padding: "5px 10px", borderRadius: 999, background: "rgba(0,0,0,0.45)",
                  color: "#fff", fontFamily: FT_MONO, letterSpacing: "0.14em", whiteSpace: "nowrap",
                }}
              >
                {isVid && (
                  <i
                    style={{
                      display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: "#ff5a4f", marginRight: 7, verticalAlign: 1,
                      opacity: Math.floor(t * spd * 2) % 2 === 0 ? 1 : 0.25,
                    }}
                  />
                )}
                {String(outLabel ?? "").trim() ? `OUTPUT · ${String(outLabel).trim()}` : "OUTPUT"}
              </div>
              {isVid && (
                <div style={{ position: "absolute", left: 16, right: 16, bottom: 16, height: 4, borderRadius: 2, background: "rgba(255,255,255,0.2)" }}>
                  <div style={{ height: "100%", borderRadius: 2, background: A1, width: `${f2(ftCl(st / 1.6) * 100)}%` }} />
                </div>
              )}
              <div style={{ position: "absolute", inset: 0, borderRadius: 18, border: `1.5px solid ${ftRgba(pal.a1, f4(0.9 * ofl))}`, pointerEvents: "none" }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FtCursor({ on, color }: { on: boolean; color: string }) {
  return <span style={{ display: "inline-block", width: 3, height: 32, background: color, verticalAlign: -5, marginLeft: 3, opacity: on ? 1 : 0 }} />;
}


/** 醒目=垫底板/无底板时换成 FeatureTreePlate(逐帧动画版);其余情况原卡原样 */
function FeatureTree(props: EffectProps<FeatureTreeParams>) {
  return useEmph() === "plate" ? <FeatureTreePlate {...props} /> : <FeatureTreeClassic {...props} />;
}

export const featureTreeDef: EffectDef<FeatureTreeParams> = {
  id: "feature-tree",
  addedAt: "2026-09-30",
  vTier: "full",

  name: "FeatureTree",
  description: "功能树 · 产品升级 → 母功能 → 子功能逐个接上(图标会动)→ 输入到产出,一个画面讲完",
  tags: ["生长描画", "逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    logo: "",
    version: "2.0",
    parent: "一个大功能",
    parentEn: "FEATURE TREE · 功能树",
    kids: "拆成子功能/cut\n逐个接上/nodes\n各显其能/wand",
    input: "",
    outSrc: "",
    outLabel: "",
    times: "0.2|1.2|2.2|3.2|4.2|5.4|6.4",
    accent: "blue",
    verCap: "产品升级",
    badge: "NEW",
    kidIcon: "each",
    kidsX: 0,
    kidsY: 0,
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
    { key: "logo", label: "产品 logo(图路径,可空)", type: "text" },
    { key: "version", label: "升级版本号(空 = 不画上冲箭头)", type: "text" },
    { key: "parent", label: "母功能名", type: "text" },
    { key: "parentEn", label: "母功能小标(mono)", type: "text" },
    { key: "kids", label: "子功能(一行一个:中文/图标 cut·nodes·wand·sparkle)", type: "textarea" },
    { key: "input", label: "产出行的输入(空 = 不画产出行)", type: "text" },
    { key: "outSrc", label: "产出素材(图/视频路径)", type: "text" },
    { key: "outLabel", label: "产出标注", type: "text" },
    { key: "times", label: "卡点秒:升级|母功能|子1|子2|…|输入|产出", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    { key: "verCap", label: "版本号旁小字(精修版,空 = 不画)", type: "text" },
    { key: "badge", label: "母功能角标(精修版,空 = 不画)", type: "text" },
    {
      key: "kidIcon",
      label: "子功能图标(精修版)",
      type: "select",
      options: [
        { label: "按每行写的", value: "each" },
        { label: "统一:勾", value: "check" },
        { label: "统一:圆点", value: "dot" },
        { label: "统一:星芒", value: "sparkle" },
      ],
    },
    { key: "kidsX", label: "子功能块水平位置(画布上直接拖子功能也行)", type: "range", min: -1200, max: 1200, step: 10, unit: "px" },
    { key: "kidsY", label: "子功能块垂直位置", type: "range", min: -900, max: 900, step: 10, unit: "px" },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: FeatureTree,
};

import { useId, type CSSProperties, type ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { ACCENT_OPTIONS, ACCENT_SWATCH, ACCENT_VAR, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, THEME_OPTIONS } from "./accent";

export interface FitSplitParams {
  theme: "dark" | "light";
  /** 左栏标题(擅长感性的那一方) */
  leftName: string;
  /** 左栏两个标签:演示区里分别对应「情绪」动画和「抽象」动画 */
  leftTag1: string;
  leftTag2: string;
  /** 右栏标题(擅长逻辑的那一方) */
  rightName: string;
  /** 右栏三个标签:流程图 / 数据对比 / 结论(准星锁定) */
  rightTag1: string;
  rightTag2: string;
  rightTag3: string;
  /** 右栏收尾结论(准星锁定时亮出) */
  rightGoal: string;
  /** 卡点秒(距卡片开始,| 分隔):左标题|左演示|右标题+演示|右中间标签|右结论锁定 */
  times: string;
  /** 新动效:左/右卡的示意图 wave 波浪 / flowbars 流程+柱子 / flow 流程 / bars 柱子 / grid 格子 / none 不画 */
  leftMotif?: FsMotifKind;
  rightMotif?: FsMotifKind;
  /** 新动效:顶部眉题,留空不显示 */
  eyebrow?: string;
  /** 新动效:卡左上小字,留空不显示 */
  kicker?: string;
  accent: string;
  /** 右卡颜色:空 = 按强调色自动配(青→薄荷,撞色时换金→珊瑚);选了就整套用这个颜色推 */
  rightAccent?: string;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const easeBack = (p: number) => 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2);

/** 左演示:情绪(脸从难过到笑 + 心跳)+ 抽象(色团绕转变形 + 飘动波浪线) */
function FeelDemo({ el, e }: { el: number; e: number }) {
  const mood = easeOut(clamp01(el / 1.2)); // 0 难过 → 1 笑
  const mouthY = 118 + 10 * (1 - mood) - 10 * mood;
  const blink = Math.abs(Math.sin(el * 1.7)) > 0.97 ? 0.2 : 1;
  const beat = 1 + 0.14 * Math.pow(Math.max(0, Math.sin(el * 7)), 6);
  const wave = Array.from({ length: 24 }, (_, i) => {
    const x = 250 + i * 7;
    const y = 190 + 12 * Math.sin(i * 0.55 + el * 3);
    return `${i ? "L" : "M"}${x} ${y.toFixed(1)}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 440 240" className="fsp-svg" style={{ opacity: e }}>
      {/* 情绪:一张脸 + 心跳 */}
      <g>
        <circle cx="90" cy="110" r="56" className="fsp-face" />
        <ellipse cx="70" cy="96" rx="6" ry={7 * blink} className="fsp-ink" />
        <ellipse cx="110" cy="96" rx="6" ry={7 * blink} className="fsp-ink" />
        <path d={`M66 ${118} Q90 ${mouthY + 12} 114 ${118}`} className="fsp-mouth" />
        {mood < 0.6 && <path d="M68 108 q-4 10 0 14 q4 -4 0 -14" className="fsp-tear" opacity={1 - mood / 0.6} />}
        <g transform={`translate(172 70) scale(${beat})`}>
          <path d="M0 8 C0 -6 -20 -6 -20 8 C-20 20 0 30 0 38 C0 30 20 20 20 8 C20 -6 0 -6 0 8 Z" className="fsp-heart" />
        </g>
      </g>
      {/* 抽象:三团色块绕中心转、呼吸变形 */}
      <g transform="translate(320 88)">
        {[0, 1, 2].map((i) => {
          const a = el * 1.4 + (i * Math.PI * 2) / 3;
          const r = 30 + 8 * Math.sin(el * 2 + i);
          return (
            <ellipse
              key={i}
              cx={Math.cos(a) * r}
              cy={Math.sin(a) * r * 0.8}
              rx={22 + 6 * Math.sin(el * 3 + i * 2)}
              ry={22 - 6 * Math.sin(el * 3 + i * 2)}
              className={`fsp-blob fsp-blob--${i}`}
            />
          );
        })}
      </g>
      <path d={wave} className="fsp-wave" />
    </svg>
  );
}

/** 右演示:流程图逐格连上 + 两根对比柱长出 + 准星锁定柱顶 */
function LogicDemo({ el, lockEl, e }: { el: number; lockEl: number; e: number }) {
  const box = (i: number) => easeBack(clamp01((el - i * 0.35) / 0.3));
  const arrow = (i: number) => easeOut(clamp01((el - 0.25 - i * 0.35) / 0.25));
  const barA = easeOut(clamp01((el - 1.1) / 0.6));
  const barB = easeOut(clamp01((el - 1.3) / 0.6));
  const lock = easeOut(clamp01(lockEl / 0.45));
  const aimX = 300;
  const aimY = 128 + (1 - lock) * -40;
  return (
    <svg viewBox="0 0 440 240" className="fsp-svg" style={{ opacity: e }}>
      {/* 流程图 */}
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${30 + i * 140} 26)`} opacity={box(i) > 0 ? 1 : 0}>
          <rect x="0" y="0" width="100" height="44" rx="10" className="fsp-node" style={{ transformOrigin: "50px 22px", transform: `scale(${box(i)})` }} />
          <rect x="18" y="16" width={64 * box(i)} height="5" rx="2.5" className="fsp-node-ln" />
          <rect x="18" y="26" width={40 * box(i)} height="5" rx="2.5" className="fsp-node-ln" />
        </g>
      ))}
      {[0, 1].map((i) => {
        const p = arrow(i);
        const x1 = 130 + i * 140;
        return (
          <g key={i} opacity={p > 0 ? 1 : 0}>
            <line x1={x1 + 2} y1="48" x2={x1 + 2 + 32 * p} y2="48" className="fsp-arrow" />
            {p > 0.9 && <polygon points={`${x1 + 36},41 ${x1 + 38},48 ${x1 + 36},55 ${x1 + 40},48`} className="fsp-arrowhead" />}
          </g>
        );
      })}
      {/* 对比柱 */}
      <line x1="200" y1="226" x2="420" y2="226" className="fsp-axis" />
      <rect x="260" y={226 - 96 * barA} width="80" height={96 * barA} rx="6" className="fsp-bar fsp-bar--a" />
      <rect x="360" y={226 - 50 * barB} width="50" height={50 * barB} rx="6" className="fsp-bar fsp-bar--b" />
      {barA > 0.9 && <line x1="206" y1="130" x2="420" y2="130" className="fsp-tick" />}
      {/* 准星锁定 */}
      {lockEl > 0 && (
        <g transform={`translate(${aimX} ${aimY})`} opacity={lock}>
          <circle r={26 - 8 * lock} className="fsp-aim" />
          <line x1="-36" y1="0" x2="-14" y2="0" className="fsp-aim" />
          <line x1="14" y1="0" x2="36" y2="0" className="fsp-aim" />
          <line x1="0" y1="-36" x2="0" y2="-14" className="fsp-aim" />
          <line x1="0" y1="14" x2="0" y2="36" className="fsp-aim" />
          <circle r="4" className="fsp-aim-dot" />
        </g>
      )}
      {/* 左下角两行代码:这些图是代码写出来的 */}
      <text x="30" y="150" className="fsp-code">{"<svg/>"}</text>
      <text x="30" y="184" className="fsp-code fsp-code--dim">{"x = 96"}</text>
    </svg>
  );
}

/**
 * 各擅所长:左右两栏各演自己擅长的东西,不是摆字 ——
 * 左边(视频大模型)演「情绪」和「抽象」:一张脸从难过变笑、心在跳、色团绕转变形;
 * 右边(代码)演「逻辑」和「准确」:流程图逐格连上、对比柱长出、准星锁在柱顶。
 */
function FitSplitClassic({ params, playToken }: EffectProps<FitSplitParams>) {
  const { leftName, leftTag1, leftTag2, rightName, rightTag1, rightTag2, rightTag3, rightGoal, times, accent } = params;
  const entered = useEnter(playToken);
  const t = useCardElapsed(params, playToken);
  const ts = (times ?? "").split("|").map((s) => Number(s.trim()));
  const at = (i: number, fb: number) => (Number.isFinite(ts[i]) ? ts[i] : fb);
  const lHead = at(0, 0.2);
  const lDemo = at(1, lHead + 1.5);
  const rHead = at(2, lDemo + 2);
  const rMid = at(3, rHead + 1.5);
  const rLock = at(4, rMid + 1.5);

  const eL = easeBack(clamp01((t - lHead) / 0.45));
  const eLD = easeOut(clamp01((t - lDemo) / 0.4));
  const eR = easeBack(clamp01((t - rHead) / 0.45));
  const eRD = easeOut(clamp01((t - rHead - 0.15) / 0.4));
  const tag = (s: number) => easeBack(clamp01((t - s) / 0.35));
  const eGoal = easeBack(clamp01((t - rLock - 0.35) / 0.4));

  return (
    <div
      data-fx-role="group"
      className={`hud fsp ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="fsp-col fsp-col--l" style={{ opacity: clamp01(eL * 1.3), transform: `translateX(${(1 - eL) * -30}px)` }}>
        <div className="fsp-head">
          <span className="fsp-head-ic">✦</span>
          <b>{leftName}</b>
        </div>
        <div className="fsp-stage">
          <FeelDemo el={Math.max(0, t - lDemo)} e={eLD} />
        </div>
        <div className="fsp-tags">
          {leftTag1 && <span className="fsp-tag" style={{ opacity: clamp01(tag(lDemo) * 1.3), transform: `scale(${0.6 + 0.4 * tag(lDemo)})` }}>♥ {leftTag1}</span>}
          {leftTag2 && <span className="fsp-tag" style={{ opacity: clamp01(tag(lDemo + 0.5) * 1.3), transform: `scale(${0.6 + 0.4 * tag(lDemo + 0.5)})` }}>◌ {leftTag2}</span>}
        </div>
      </div>

      <div className="fsp-col fsp-col--r" style={{ opacity: clamp01(eR * 1.3), transform: `translateX(${(1 - eR) * 30}px)` }}>
        <div className="fsp-head">
          <span className="fsp-head-ic">{"</>"}</span>
          <b>{rightName}</b>
        </div>
        <div className="fsp-stage">
          <LogicDemo el={Math.max(0, t - rHead)} lockEl={t - rLock} e={eRD} />
          {rightGoal && (
            <span className="fsp-goal" style={{ opacity: clamp01(eGoal * 1.3), transform: `scale(${1.4 - 0.4 * eGoal}) rotate(-4deg)` }}>
              ✓ {rightGoal}
            </span>
          )}
        </div>
        <div className="fsp-tags">
          {rightTag1 && <span className="fsp-tag" style={{ opacity: clamp01(tag(rHead) * 1.3), transform: `scale(${0.6 + 0.4 * tag(rHead)})` }}>▭→▭ {rightTag1}</span>}
          {rightTag2 && <span className="fsp-tag" style={{ opacity: clamp01(tag(rHead + 0.9) * 1.3), transform: `scale(${0.6 + 0.4 * tag(rHead + 0.9)})` }}>▮▯ {rightTag2}</span>}
          {rightTag3 && <span className="fsp-tag fsp-tag--solid" style={{ opacity: clamp01(tag(rMid) * 1.3), transform: `scale(${0.6 + 0.4 * tag(rMid)})` }}>{rightTag3}</span>}
        </div>
      </div>
    </div>
  );
}

/* ── 精修版「各擅所长」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   眉题从上落下、两侧细线展开 → 左卡自下而上划开(阻尼弹簧带一次回弹)、顶边色条拉出、标题逐字上浮、
   情绪波(三层流动波形 + 跑动的光点)起势 → 左标签弹入,波形同时涌一下 →
   右卡同法进场(从右侧),网格淡入、流程图逐段描出、对比柱弹簧长高,标签 1/2 一起弹入 →
   标签 3 弹入并亮一下 → 结论条从上弹落、对勾描线、光环扩散,冷色柱再长一截;
   右卡进场后左卡去饱和、光晕变暗(结论时再暗一档),把焦点交给右边。
   有终点时最后 0.5 秒眉题、左卡、右卡、结论依次下沉淡出。全部画面是 t 的纯函数;只用行内样式。
   通用化:左右示意图由 leftMotif / rightMotif 选(波浪 / 流程+柱子 / 流程 / 柱子 / 格子 / 不画),默认左波浪、右流程+柱子;
   眉题、卡角小字是可选参数(留空不显示);强调色和右卡青→薄荷撞色(绿/青/蓝)时右卡自动换金→珊瑚。 */
export type FsMotifKind = "wave" | "flowbars" | "flow" | "bars" | "grid" | "none";
const FS_MOTIF_OPTIONS = [
  { label: "波浪", value: "wave" },
  { label: "流程+柱子", value: "flowbars" },
  { label: "流程", value: "flow" },
  { label: "柱子", value: "bars" },
  { label: "格子", value: "grid" },
  { label: "不画", value: "none" },
];
const FS_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const FS_MONO = '"SF Mono", Menlo, Consolas, monospace';
const FS_EYEBROW = "各擅所长";
const FS_KICKER = "擅长";
const FS_CW = 580; // 参考作品卡宽(左卡 x96–676、右卡 x1244–1824,躲开人脸线 700 / 1220)
const FS_CH = 560; // 参考作品卡高(内容多时往下长)
const FS_PAD = 44;
const FS_EDGE = 96; // 卡离画面左右边
const FS_TOP = 268; // 横版卡顶
const FS_EB_TOP = 58; // 横版眉题顶
const FS_VGAP = 22; // 右卡与结论条间距
const FS_MARGIN = 48; // 出画底线
const FS_COLGAP = 24; // 竖版两卡间距
const FS_SAFE = 0.96; // 字宽是估算的,留一点余量

const fsCl = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const fsProg = (t: number, t0: number, d: number) => fsCl((t - t0) / d);
const fsOut = (p: number) => 1 - Math.pow(1 - p, 3);
const fsIn = (p: number) => p * p * p;
const fsIO = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
/** 阻尼弹簧:x 为秒,0→1 带一次回弹 */
const fsSpring = (x: number, k: number, w: number) => (x <= 0 ? 0 : 1 - Math.exp(-k * x) * Math.cos(w * x));
const r1 = (x: number) => +x.toFixed(1);
const r2 = (x: number) => +x.toFixed(2);
const r4 = (x: number) => +x.toFixed(4);

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限 ── */
const fsIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const fsEm = (c: string) => ((c.codePointAt(0) ?? 0) >= 0x2e80 ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const fsLineW = (cs: string[], fs: number, ls: number) => cs.reduce((w, c) => w + fsEm(c) * fs + ls, 0);
const fsTrim = (cs: string[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
/** 断成两行:不拆英文单词、行首不放标点,挑两行最均衡的位置 */
function fsSplit2(cs: string[]): [string[], string[]] | null {
  const w = cs.map(fsEm);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1];
    const cost = Math.max(acc, total - acc) * (a === " " || cs[i] === " " || /[，。、！？：；·,.!?:;]/.test(a) ? 0.9 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (fsIsWord(a) && fsIsWord(cs[i])) continue;
    const nb = cs.slice(i).find((c) => c !== " ") ?? "";
    if (/[，。、！？：；·,.!?:;）)」』》]/.test(nb)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [fsTrim(cs.slice(0, pick.at)), fsTrim(cs.slice(pick.at))] : null;
}
/** 兜底:下限字号两行还放不下,按宽度贪心折多行(英文单词整个挪行) */
function fsGreedy(cs: string[], fs: number, ls: number, maxW: number) {
  const units: string[][] = [];
  cs.forEach((c, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && fsIsWord(cs[i - 1]) && fsIsWord(c)) last.push(c);
    else units.push([c]);
  });
  const lines: string[][] = [];
  let cur: string[] = [];
  units.forEach((u) => {
    if (cur.length && fsLineW([...cur, ...u], fs, ls) > maxW) {
      lines.push(fsTrim(cur));
      cur = u[0] === " " ? [] : [...u];
    } else cur.push(...u);
  });
  if (cur.length) lines.push(fsTrim(cur));
  return lines.filter((l) => l.length);
}
/** 字号与断行:单行 oneMax→oneMin → 两行 twoMax→min → min 字号多行兜底;ls = 字距占字号的比例 */
function fsFit(text: string, maxW: number, oneMax: number, oneMin: number, twoMax: number, min: number, lsK: number) {
  const cs = fsTrim(Array.from(String(text ?? "")));
  if (!cs.length) return { fs: oneMax, lines: [] as string[][] };
  for (let fs = oneMax; fs >= oneMin; fs--) if (fsLineW(cs, fs, fs * lsK) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? fsSplit2(cs) : null;
  if (two) for (let fs = twoMax; fs >= min; fs--) if (Math.max(fsLineW(two[0], fs, fs * lsK), fsLineW(two[1], fs, fs * lsK)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: fsGreedy(cs, min, min * lsK, maxW) };
}

type FsRgb = [number, number, number];
const fsRgba = (c: FsRgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const fsMix = (a: FsRgb, b: FsRgb, k: number): FsRgb => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * k)) as FsRgb;
type FsPal = { deep: FsRgb; light: FsRgb; tagBg: string; tagBd: string; tagInk: string; glow: string; orb: string; bar: string };
/** 左卡(感性一方)的暖色:跟强调色变 */
function fsWarm(accent: string): FsPal {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? ACCENT_SWATCH.orange;
  const n = parseInt(hex.slice(1), 16);
  const b: FsRgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const hi = fsMix(b, [255, 255, 255], 0.25);
  return { deep: b, light: fsMix(b, [255, 255, 255], 0.4), tagBg: fsRgba(b, 0.18), tagBd: fsRgba(hi, 0.65), tagInk: fsRgba(fsMix(b, [255, 255, 255], 0.82), 1), glow: fsRgba(b, 0.3), orb: fsRgba(fsMix(b, [255, 255, 255], 0.6), 1), bar: fsRgba(hi, 0.75) };
}
/** 右卡(逻辑一方)的冷色:参考作品的青→薄荷 */
const FS_COOL: FsPal = { deep: [63, 208, 255], light: [140, 245, 181], tagBg: "rgba(70,214,255,0.14)", tagBd: "rgba(110,220,255,0.6)", tagInk: "#d8f6ff", glow: "rgba(70,214,255,0.26)", orb: "#8cf5b5", bar: "#3fd0ff" };
const FS_KEY = { bg: "rgba(140,245,181,0.16)", bd: "rgba(140,245,181,0.75)", ink: "#e3ffee" };
/** 右卡整套配色(卡色 + 实心标签 + 结论条) */
type FsRightSet = { pal: FsPal; key: typeof FS_KEY; keyGlow: string; vGrad: string; vInk: string; vShadow: string; ring: string };
const FS_RIGHT_COOL: FsRightSet = {
  pal: FS_COOL, key: FS_KEY, keyGlow: "rgba(140,245,181,0.8)",
  vGrad: "linear-gradient(100deg,#3fd0ff,#8cf5b5)", vInk: "#06202a", vShadow: "0 20px 50px rgba(63,208,255,0.35)", ring: "#8cf5b5",
};
/** 强调色是绿/青/蓝时和青→薄荷撞色,右卡换金→珊瑚 */
const FS_RIGHT_GOLD: FsRightSet = {
  pal: { deep: [255, 184, 64], light: [255, 132, 100], tagBg: "rgba(255,190,80,0.16)", tagBd: "rgba(255,200,110,0.65)", tagInk: "#fff0d6", glow: "rgba(255,184,64,0.26)", orb: "#ffd9a0", bar: "#ffb840" },
  key: { bg: "rgba(255,150,110,0.16)", bd: "rgba(255,150,110,0.75)", ink: "#ffe6dc" }, keyGlow: "rgba(255,150,110,0.8)",
  vGrad: "linear-gradient(100deg,#ffb840,#ff8464)", vInk: "#2a1200", vShadow: "0 20px 50px rgba(255,170,70,0.35)", ring: "#ff9a70",
};
function fsRightSet(accent: string): FsRightSet {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? ACCENT_SWATCH.orange;
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  const mx = Math.max(r, g, b);
  const d = mx - Math.min(r, g, b);
  if (d < 0.12) return FS_RIGHT_COOL; // 接近灰,不算撞
  const h = (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return h >= 110 && h <= 235 ? FS_RIGHT_GOLD : FS_RIGHT_COOL;
}

/** 右卡指定了颜色:卡色、实心标签、结论条都从这一个颜色往亮端推 */
function fsRightFrom(color: string): FsRightSet {
  const hex = /^#[0-9a-fA-F]{6}$/.test(color) ? color : ACCENT_SWATCH[color] ?? "#3fd0ff";
  const n = parseInt(hex.slice(1), 16);
  const b: FsRgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const W: FsRgb = [255, 255, 255];
  const hi = fsMix(b, W, 0.45);
  return {
    pal: { deep: b, light: hi, tagBg: fsRgba(b, 0.14), tagBd: fsRgba(fsMix(b, W, 0.25), 0.6), tagInk: fsRgba(fsMix(b, W, 0.85), 1), glow: fsRgba(b, 0.26), orb: fsRgba(hi, 1), bar: fsRgba(b, 1) },
    key: { bg: fsRgba(hi, 0.16), bd: fsRgba(hi, 0.75), ink: fsRgba(fsMix(hi, W, 0.8), 1) },
    keyGlow: fsRgba(hi, 0.8),
    vGrad: `linear-gradient(100deg,${fsRgba(b, 1)},${fsRgba(hi, 1)})`,
    vInk: fsRgba(fsMix(b, [0, 0, 0], 0.85), 1),
    vShadow: `0 20px 50px ${fsRgba(b, 0.35)}`,
    ring: fsRgba(hi, 1),
  };
}

type FsTag = { text: string; at: number; key?: boolean; fit: { fs: number; lines: string[][] }; w: number; h: number; x: number; y: number };
/** 标签:36px 起,放不下缩到 30 再换两行;按行贪心排(gap 16) */
function fsTags(items: { text: string; at: number; key?: boolean }[], avail: number) {
  const out: FsTag[] = [];
  let x = 0;
  let y = 0;
  let rowH = 0;
  items.forEach((it) => {
    const fit = fsFit(it.text, (avail - 55) * FS_SAFE, 36, 30, 30, 30, 0);
    const tw = Math.max(...fit.lines.map((l) => fsLineW(l, fit.fs, 0)), 0);
    const w = Math.ceil(tw / FS_SAFE) + 55;
    const h = Math.round(fit.lines.length * fit.fs * 1.32 + 27);
    if (x > 0 && x + w > avail) {
      x = 0;
      y += rowH + 16;
      rowH = 0;
    }
    out.push({ ...it, fit, w, h, x, y });
    x += w + 16;
    rowH = Math.max(rowH, h);
  });
  return { tags: out, h: out.length ? y + rowH : 0 };
}

type FsCardLay = { title: { fs: number; lines: string[][] }; titleH: number; motifTop: number; tagsTop: number; tags: FsTag[]; tagsH: number };
function fsCardLay(noMotif: boolean, name: string, tags: { text: string; at: number; key?: boolean }[]): FsCardLay {
  const avail = FS_CW - FS_PAD * 2;
  const title = fsFit(name, avail * FS_SAFE, 70, 60, 60, 44, 2 / 70);
  const titleH = Math.max(1, title.lines.length) * title.fs * 1.15;
  const motifTop = Math.round(86 + titleH + 30);
  const tagsTop = noMotif ? motifTop : motifTop + 150 + 30;
  const tg = fsTags(tags, avail);
  return { title, titleH, motifTop, tagsTop, tags: tg.tags, tagsH: tg.h };
}

/** 左右两卡共用的进场/退场(cardIn 照搬) */
function fsCardMotion(t: number, t0: number, side: number, outT: number, spd: number) {
  const P = (o: number, d: number) => fsProg(t, t0 + o / spd, d / spd);
  const s = fsSpring((t - t0) * spd, 5.2, 8.5);
  const o = fsOut(P(0, 0.35));
  const po = fsIn(fsProg(t, outT, 0.4 / spd));
  const ty = (1 - s) * 70 + po * 60;
  const sc = 0.94 + 0.06 * s - po * 0.04;
  return {
    opacity: r4(o * (1 - po)),
    transform: `translate(${r2(side * (1 - s) * 40)}px,${r2(ty)}px) scale(${r4(sc)})`,
    clip: (1 - fsOut(P(0, 0.4))) * 100,
    bar: fsOut(P(0.15, 0.6)),
    kicker: fsOut(P(0.2, 0.4)),
    idx: fsOut(P(0.3, 0.4)),
  };
}
/** 标签弹入(tagIn 照搬) */
const fsTagMotion = (t: number, t0: number, spd: number) => {
  const s = fsSpring((t - t0) * spd, 6.5, 13);
  return { opacity: r4(fsOut(fsProg(t, t0, 0.18 / spd))), transform: `translateY(${r2((1 - s) * 26)}px) scale(${r4(0.7 + 0.3 * s)})` };
};
/** 情绪波(wave 照搬):三层流动波形 */
function fsWave(t: number, amp: number, freq: number, phase: number, yc: number) {
  let d = "";
  for (let i = 0; i <= 48; i++) {
    const u = i / 48;
    const env = Math.sin(Math.PI * u);
    const yy = yc + amp * env * Math.sin(u * Math.PI * 2 * freq + t * 1.6 + phase) + amp * 0.35 * env * Math.sin(u * Math.PI * 5 - t * 1.1 + phase * 2);
    d += `${i ? "L" : "M"}${(u * 492).toFixed(1)} ${yy.toFixed(1)}`;
  }
  return d;
}
const FS_BARS = [52, 118, 70, 104]; // 对比柱:暖/冷交替,冷色(逻辑一方)更高
/** 流程线 e0(M82 34 H110 V75 H138)上按比例取点 */
function fsOnE0(p: number) {
  const d = p * 97;
  if (d <= 28) return [82 + d, 34];
  if (d <= 69) return [110, 34 + (d - 28)];
  return [110 + (d - 69), 75];
}

/** 示意图(viewBox 492×150)。base = 这张卡进场时刻;beat = 标签弹入、图跟着涌一下的时刻;lock = 结论时刻(只右卡有) */
type FsMotifCtx = { t: number; spd: number; base: number; beat: number; lock: number | null; own: FsPal; other: FsPal; gid: string };
function fsMotif(kind: FsMotifKind, c: FsMotifCtx): ReactNode {
  const { t, spd, base, beat, lock, own, other, gid } = c;
  const P = (a: number, o: number, d: number) => fsProg(t, a + o / spd, d / spd); // 卡点 a 之后 o 秒开始、d 秒做完
  const D = (a: number, o = 0) => (t - a) * spd - o; // 卡点之后动作内部的流逝秒数
  const ts = t * spd; // 循环类(波形/光点)的相位
  const ownHex = (k: "deep" | "light") => fsRgba(own[k], 1);
  const gridLines = (x0: number, cols: number, rows: number, o0: number) => (
    <g stroke="rgba(255,255,255,0.08)" strokeWidth={1} opacity={r4(fsOut(P(base, o0, 0.5)))}>
      {Array.from({ length: cols }, (_, i) => <line key={`x${i}`} x1={x0 + i * 28} y1={8} x2={x0 + i * 28} y2={140} />)}
      {Array.from({ length: rows }, (_, i) => <line key={`y${i}`} x1={x0} y1={8 + i * 22} x2={x0 + (cols - 1) * 28} y2={8 + i * 22} />)}
    </g>
  );
  // 流程图:节点和连线逐段描出,之后一颗光点沿连线跑
  const flow = (dx: number) => {
    const pp = (Math.max(0, D(base, 1.25)) * 0.7) % 1;
    const [px, py] = fsOnE0(pp);
    return (
      <g transform={dx ? `translate(${dx} 0)` : undefined}>
        <g fill="none" stroke={ownHex("deep")} strokeWidth={2.5}>
          {([
            ["rect", 4, 14, fsOut(P(base, 0.25, 0.35))],
            ["rect", 4, 96, fsOut(P(base, 0.35, 0.35))],
            ["path", "M82 34 H110 V75 H138", 0, fsIO(P(base, 0.5, 0.4))],
            ["path", "M82 116 H110 V75", 0, fsIO(P(base, 0.6, 0.4))],
            ["rect", 138, 55, fsOut(P(base, 0.85, 0.35))],
          ] as const).map((d, i) => {
            const p = d[3];
            const dash = { pathLength: 1, strokeDasharray: 1, strokeDashoffset: r4(1 - p), opacity: p > 0 ? 1 : 0 };
            return d[0] === "rect" ? <rect key={i} x={d[1]} y={d[2]} width={78} height={40} rx={8} {...dash} /> : <path key={i} d={d[1]} {...dash} />;
          })}
        </g>
        <circle r={5} cx={r1(px)} cy={r1(py)} fill={ownHex("light")} opacity={r4(P(base, 1.25, 0.2) * Math.sin(Math.PI * pp))} />
      </g>
    );
  };
  // 对比柱:对方色/本方色交替,弹簧长高,本方更高;结论时本方柱再长一截
  const bars = (x0: number, step: number, heights: number[], x1: number) => (
    <g>
      {heights.map((bh, i) => {
        const sp = fsSpring(D(base, 0.4 + i * 0.09), 6, 11);
        let h = bh * Math.max(0, sp);
        if (i % 2 === 1 && lock !== null) h += 10 * fsOut(P(lock, 0.05, 0.4));
        return <rect key={i} x={x0 + i * step} width={34} rx={4} y={r1(140 - h)} height={r1(Math.max(0, h))} fill={i % 2 ? ownHex(i % 4 === 1 ? "deep" : "light") : other.bar} />;
      })}
      <line x1={x0 - 16} y1={140} x2={x1} y2={140} stroke="rgba(255,255,255,0.35)" strokeWidth={2} />
    </g>
  );
  if (kind === "none") return null;
  if (kind === "wave") {
    const wv = fsOut(P(base, 0.32, 1.2));
    const energy = 1 + (t >= beat ? 0.35 * Math.exp(-3 * Math.max(0, D(beat))) : 0);
    const ou = (ts * 0.18) % 1;
    const oenv = Math.sin(Math.PI * ou);
    const orbY = 75 + 34 * wv * energy * oenv * Math.sin(ou * Math.PI * 2 * 1.6 + ts * 1.6) + 34 * 0.35 * wv * energy * oenv * Math.sin(ou * Math.PI * 5 - ts * 1.1);
    return (
      <>
        <defs>
          <linearGradient id={gid} x1="0" x2="1">
            <stop offset="0" stopColor={ownHex("deep")} />
            <stop offset="1" stopColor={ownHex("light")} />
          </linearGradient>
        </defs>
        <path d={fsWave(ts, 34 * wv * energy, 1.6, 0, 75)} fill="none" stroke={`url(#${gid})`} strokeWidth={5} strokeLinecap="round" />
        <path d={fsWave(ts * 0.8, 26 * wv * energy, 2.1, 1.3, 75)} fill="none" stroke={`url(#${gid})`} strokeWidth={3} strokeLinecap="round" opacity={0.55} />
        <path d={fsWave(ts * 0.6, 46 * wv, 1.2, 2.6, 75)} fill="none" stroke={`url(#${gid})`} strokeWidth={2} strokeLinecap="round" opacity={0.3} />
        <circle r={9} cx={r1(ou * 492)} cy={r1(orbY)} fill={own.orb} opacity={r4(wv * oenv)} />
      </>
    );
  }
  if (kind === "flowbars")
    return (
      <>
        {gridLines(262, 9, 7, 0.2)}
        {flow(0)}
        {bars(278, 54, FS_BARS, 488)}
      </>
    );
  if (kind === "flow")
    return (
      <>
        {gridLines(20, 17, 7, 0.2)}
        {flow(138)}
      </>
    );
  if (kind === "bars")
    return (
      <>
        {gridLines(20, 17, 7, 0.2)}
        {bars(36, 58, [52, 118, 70, 104, 60, 124, 78, 112], 476)}
      </>
    );
  // grid:格子逐个弹出 → 从左往右逐格点亮(约六成)→ 停留时一格亮光循环扫过亮格;标签弹入时亮格整体涌一下
  const COLS = 9;
  const ROWS = 3;
  const lit = (ci: number, ri: number) => (ci * 5 + ri * 3) % 7 < 4 || ci === COLS - 1;
  const litOrder: number[] = [];
  for (let ci = 0; ci < COLS; ci++) for (let ri = 0; ri < ROWS; ri++) if (lit(ci, ri)) litOrder.push(ci * ROWS + ri);
  const scan = litOrder[Math.floor(Math.max(0, D(base, 1.6)) * 4) % litOrder.length];
  const surge = t >= beat ? Math.exp(-3 * Math.max(0, D(beat))) : 0;
  return (
    <g>
      {Array.from({ length: COLS * ROWS }, (_, idx) => {
        const ci = Math.floor(idx / ROWS);
        const ri = idx % ROWS;
        const x = 7 + ci * 54;
        const y = 7 + ri * 48;
        const sp = fsSpring(D(base, 0.25 + (ci + ri) * 0.04), 6.5, 13);
        const on = lit(ci, ri) ? fsOut(P(base, 0.7 + ci * 0.08, 0.3)) : 0;
        const col = fsRgba(fsMix(own.deep, own.light, ci / (COLS - 1)), 1);
        const hot = D(base, 1.6) > 0 && idx === scan ? 1 : 0;
        const sc = Math.max(0, sp) * (1 + 0.08 * surge * on);
        return (
          <g key={idx} transform={`translate(${x + 21} ${y + 19}) scale(${r4(sc)})`} opacity={sp > 0 ? 1 : 0}>
            <rect x={-21} y={-19} width={42} height={38} rx={6} fill={on > 0 ? col : "none"} fillOpacity={r4(on * (0.55 + 0.35 * hot))} stroke={on > 0.5 ? col : "rgba(255,255,255,0.22)"} strokeWidth={hot ? 3 : 1.5} />
          </g>
        );
      })}
    </g>
  );
}

function FitSplitPlate({ params, playToken }: EffectProps<FitSplitParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色卡身(底色/描边/投影)、卡角光晕和眉题深色胶囊;色条、波形、流程图、柱子、标签、结论条照留,灰字调亮
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const { leftName, leftTag1, leftTag2, rightName, rightTag1, rightTag2, rightTag3, rightGoal, times, accent } = params;
  const t0 = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as FitSplitParams & { scale?: number; __scale?: number; __end?: number; vTier?: string };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const T_OUT = DUR - 0.5 / spd;
  const t = Math.max(0, Math.min(DUR, t0));

  // 卡点:左标题|左标签|右卡+标签1/2|右标签3|结论(和原卡同一套 times)
  const ts = (times ?? "").split("|").map((x) => Number(x.trim()));
  const at = (i: number, fb: number) => (Number.isFinite(ts[i]) ? ts[i] : fb);
  const lHead = at(0, 0.2);
  const lDemo = at(1, lHead + 1.5);
  const rHead = at(2, lDemo + 2);
  const rMid = at(3, rHead + 1.5);
  const rLock = at(4, rMid + 1.5);
  const ebT0 = Math.max(0, lHead - 0.23 / spd);

  const warm = fsWarm(accent);
  // 右卡配色:手动选了就用选的;没选按强调色自动配(撞色时换一套)
  const rs = params.rightAccent ? fsRightFrom(params.rightAccent) : fsRightSet(accent);
  const leftMotif: FsMotifKind = params.leftMotif ?? "wave";
  const rightMotif: FsMotifKind = params.rightMotif ?? "flowbars";
  const noMotif = leftMotif === "none" && rightMotif === "none"; // 两边都不画:示意图那一段收掉
  const ebText = String(params.eyebrow ?? FS_EYEBROW).trim();
  const kickText = String(params.kicker ?? FS_KICKER).trim();
  const goal = String(rightGoal ?? "").trim();
  const LL = fsCardLay(noMotif, leftName, [
    { text: String(leftTag1 ?? "").trim(), at: lDemo },
    { text: String(leftTag2 ?? "").trim(), at: lDemo + 0.12 },
  ].filter((x) => x.text));
  const RL = fsCardLay(noMotif, rightName, [
    { text: String(rightTag1 ?? "").trim(), at: rHead },
    { text: String(rightTag2 ?? "").trim(), at: rHead + 0.08 },
    { text: String(rightTag3 ?? "").trim(), at: rMid, key: true },
  ].filter((x) => x.text));
  // 两卡同高:短内容保持参考作品的 560,标签/标题多了往下长
  const CH = Math.max(noMotif ? FS_CH - 180 : FS_CH, LL.tagsTop + LL.tagsH + 18, RL.tagsTop + RL.tagsH + 18);
  // 结论条:62px 起,放不下缩到 52 再换两行(下限 44)
  const vFit = goal ? fsFit(goal, (FS_CW - 62 - 22 - 48) * FS_SAFE, 62, 52, 52, 44, 12 / 62) : null;
  const VH = vFit ? Math.max(118, Math.round(vFit.lines.length * vFit.fs * 1.15 + 40)) : 0;
  const colH = CH + (vFit ? FS_VGAP + VH : 0); // 右列(卡 + 结论)最高
  // 眉题:34px 起,长了缩到 26 再换两行(下限 22);留空不占位
  const ebFit = ebText ? fsFit(ebText, 660 * FS_SAFE, 34, 26, 28, 22, 10 / 34) : null;
  const EBH = ebFit ? Math.round(ebFit.lines.length * ebFit.fs * 1.4 + 16 + 2) : 0;
  const kFit = kickText ? fsFit(kickText, (FS_CW - FS_PAD * 2 - 90) * FS_SAFE, 22, 18, 18, 18, 4 / 22) : null;

  // ── 尺寸:躲脸只按默认大小、默认位置(scale=1、offset=0)算;不出画按真实 scale / offset ──
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const vHalf = vertical && extra.vTier === "half"; // 竖版半让档:从 y96 往下挂,躲脸只能用到 y700
  let k: number; // 卡的整体缩放(含用户的 scale)
  let colTop: number; // 横版:两卡卡顶;竖版:整块顶
  if (!vertical) {
    // 横版:左卡从左边缘、右卡从右边缘放大(只往脸的方向长),眉题从上沿中点放大;
    // 竖直方向:眉题下方到画面底线之间放得下两列,否则整体收住
    const kFace = Math.min(1, (SH - FS_MARGIN - (FS_EB_TOP + 16)) / (colH + EBH)); // scale=1 时放不下才缩
    const kFrame = Math.min((SH - FS_MARGIN - Math.abs(oy) - (FS_EB_TOP + 16)) / (colH + EBH), (SW - 2 * FS_EDGE - 40) / (2 * FS_CW));
    k = Math.min(kFace * s, kFrame);
    colTop = Math.round(Math.max(FS_EB_TOP + EBH * k + 16, Math.min(FS_TOP, SH - FS_MARGIN - colH * k)));
  } else {
    // 竖版:眉题 + 两卡并排 + 结论排成一整块,从上沿往下放大;快出下边时整块上移
    const blockW = FS_CW * 2 + FS_COLGAP;
    const blockH = (EBH ? EBH + 20 : 0) + colH;
    const kBase = Math.min((SW - 2 * FS_EDGE) / blockW, vHalf ? (700 - 96) / blockH : Infinity);
    const kFrame = Math.min((SW - 2 * FS_MARGIN - 2 * Math.abs(ox)) / blockW, (SH - 2 * FS_MARGIN) / blockH);
    k = Math.min(kBase * s, kFrame);
    colTop = Math.round(Math.min(96, SH - FS_MARGIN - blockH * k));
  }

  // ── 时间轴(照搬) ──
  const ebO = fsOut(fsProg(t, ebT0, 0.45 / spd)) * (1 - fsIn(fsProg(t, T_OUT, 0.35 / spd)));
  const ebY = (1 - fsOut(fsProg(t, ebT0, 0.5 / spd))) * -18;
  const ebLine = fsOut(fsProg(t, ebT0 + 0.15 / spd, 0.6 / spd));
  const dim = fsIO(fsProg(t, rHead, 0.6 / spd)) * 0.18 + fsIO(fsProg(t, rLock, 0.5 / spd)) * 0.1; // 右卡进场后左卡退半步
  const vs = fsSpring((t - rLock) * spd, 5.5, 11);
  const vout = fsIn(fsProg(t, T_OUT + 0.12 / spd, 0.38 / spd));
  const rp = fsProg(t, rLock + 0.15 / spd, 0.7 / spd);
  const soft = (a: number, b: number) => (bare ? b : a);

  const eyebrow = (
    <div
      data-fx-role="label"
      style={{
        display: "flex", alignItems: "center", gap: 18, whiteSpace: "nowrap", opacity: r4(ebO), transform: `translateY(${r2(ebY)}px)`,
        filter: bare ? BARE_SHADOW : undefined,
      }}
    >
      <div style={{ height: 2, width: 120, background: "linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,0.85))", transform: `scaleX(${r4(ebLine)})` }} />
      <div
        style={{
          fontSize: ebFit?.fs, fontWeight: 700, letterSpacing: Math.round(((ebFit?.fs ?? 34) * 10) / 34), lineHeight: 1.4, textAlign: "center", padding: "8px 22px 8px 32px", borderRadius: 999,
          background: bare ? undefined : "rgba(12,14,20,0.62)", border: bare ? "1px solid transparent" : "1px solid rgba(255,255,255,0.18)",
          textShadow: "0 2px 8px rgba(0,0,0,0.4)",
        }}
      >
        {ebFit?.lines.map((l, li) => (
          <div key={li} style={{ whiteSpace: "pre" }}>
            {l.join("")}
          </div>
        ))}
      </div>
      <div style={{ height: 2, width: 120, background: "linear-gradient(90deg,rgba(255,255,255,0.85),rgba(255,255,255,0))", transform: `scaleX(${r4(ebLine)})` }} />
    </div>
  );

  const card = (side: -1 | 1) => {
    const L = side < 0 ? LL : RL;
    const pal = side < 0 ? warm : rs.pal;
    const m = fsCardMotion(t, side < 0 ? lHead : rHead, side, side < 0 ? T_OUT : T_OUT + 0.08 / spd, spd);
    let ci = 0;
    const tStart = (side < 0 ? lHead : rHead) + 0.12 / spd;
    const mk = side < 0 ? leftMotif : rightMotif;
    const motif: ReactNode =
      mk === "none" ? null : (
        <svg viewBox="0 0 492 150" preserveAspectRatio={mk === "wave" ? "none" : undefined} style={{ position: "absolute", left: FS_PAD, right: FS_PAD, top: L.motifTop, width: FS_CW - FS_PAD * 2, height: 150, overflow: "visible" }}>
          {fsMotif(mk, {
            t, spd, base: side < 0 ? lHead : rHead, beat: side < 0 ? lDemo : rMid, lock: side < 0 ? null : rLock,
            own: pal, other: side < 0 ? rs.pal : warm, gid: `fsg${side < 0 ? "l" : "r"}${uid}`,
          })}
        </svg>
      );
    return (
      <div
        data-fx-role="group"
        style={{
          position: "relative", width: FS_CW, height: CH, borderRadius: 28, overflow: "hidden", boxSizing: "border-box",
          background: bare ? undefined : "rgba(13,15,22,0.80)",
          border: bare ? "1px solid transparent" : "1px solid rgba(255,255,255,0.14)",
          boxShadow: bare ? undefined : "0 30px 70px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.08)",
          transformOrigin: "50% 100%", opacity: m.opacity, transform: m.transform,
          clipPath: m.clip > 0.01 ? `inset(${r2(m.clip)}% 0 0 0 round 28px)` : undefined,
          filter: [side < 0 ? `saturate(${r4(1 - dim * 1.6)})` : "", bare ? BARE_SHADOW : ""].join(" ").trim() || undefined,
        }}
      >
        {!bare && (
          <div
            style={{
              position: "absolute", inset: 0, pointerEvents: "none", opacity: side < 0 ? r4(1 - dim * 2.5) : 1,
              background: `radial-gradient(120% 70% at ${side < 0 ? "0%" : "100%"} 0%, ${pal.glow}, rgba(0,0,0,0) 60%)`,
            }}
          />
        )}
        <div
          style={{
            position: "absolute", left: 0, top: 0, height: 6, width: "100%", transformOrigin: side < 0 ? "0 50%" : "100% 50%", transform: `scaleX(${r4(m.bar)})`,
            background: `linear-gradient(90deg, ${fsRgba(pal.deep, 1)}, ${fsRgba(pal.light, 1)})`,
          }}
        />
        <div style={{ position: "absolute", left: FS_PAD, right: FS_PAD, top: 40, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontSize: kFit?.fs, letterSpacing: 4, lineHeight: 1.4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: FS_CW - FS_PAD * 2 - 90, opacity: r4(soft(0.75, 0.9) * m.kicker) }}>
            {kFit?.lines.map((l) => l.join("")).join("")}
          </div>
          <div style={{ fontSize: 22, lineHeight: 1.3, padding: "4px 12px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.3)", fontFamily: FS_MONO, opacity: r4(m.idx) }}>
            {side < 0 ? "A" : "B"}
          </div>
        </div>
        <div data-fx-role="title" style={{ position: "absolute", left: FS_PAD, right: FS_PAD, top: 86, fontSize: L.title.fs, fontWeight: 800, letterSpacing: 2, lineHeight: 1.15, whiteSpace: "nowrap" }}>
          {L.title.lines.map((line, li) => (
            <div key={li}>
              {line.map((c, j) => {
                const tc = tStart + (ci++ * 0.06) / spd;
                const sx = fsSpring((t - tc) * spd, 6, 10);
                return (
                  <span key={j} style={{ display: "inline-block", whiteSpace: "pre", opacity: r4(fsOut(fsProg(t, tc, 0.25 / spd))), transform: `translateY(${r2((1 - sx) * 36)}px)` }}>
                    {c}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
        {motif}
        <div style={{ position: "absolute", left: FS_PAD, top: L.tagsTop, width: FS_CW - FS_PAD * 2, height: L.tagsH }}>
          {L.tags.map((tg, i) => {
            const mm = fsTagMotion(t, tg.at, spd);
            const glow = tg.key && t >= tg.at ? 28 * Math.exp(-2.5 * (t - tg.at) * spd) : 0; // 标签 3 落定时亮一下
            return (
              <div
                key={i}
                data-fx-role="chip"
                style={{
                  position: "absolute", left: tg.x, top: tg.y, width: tg.w, height: tg.h, boxSizing: "border-box", padding: "12px 26px", borderRadius: 16,
                  fontSize: tg.fit.fs, fontWeight: 600, lineHeight: 1.32, whiteSpace: "nowrap", transformOrigin: "30% 80%",
                  background: tg.key ? rs.key.bg : pal.tagBg, border: `1.5px solid ${tg.key ? rs.key.bd : pal.tagBd}`, color: tg.key ? rs.key.ink : pal.tagInk,
                  boxShadow: glow > 0.05 ? `0 0 ${r1(glow)}px ${rs.keyGlow}` : undefined,
                  ...mm,
                }}
              >
                {tg.fit.lines.map((l, li) => (
                  <div key={li} style={{ whiteSpace: "pre" }}>
                    {l.join("")}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const verdict = vFit ? (
    <div style={{ position: "relative", width: FS_CW, height: VH, marginTop: FS_VGAP }}>
      <div
        style={{
          position: "absolute", inset: 0, borderRadius: 24, border: `3px solid ${rs.ring}`, pointerEvents: "none", boxSizing: "border-box",
          opacity: rp > 0 && rp < 1 ? r4((1 - rp) * 0.9) : 0, transform: `scale(${r4(1 + fsOut(rp) * 0.12)},${r4(1 + fsOut(rp) * 0.5)})`,
        }}
      />
      <div
        data-fx-role="badge"
        style={{
          position: "absolute", inset: 0, borderRadius: 24, background: rs.vGrad, color: rs.vInk,
          display: "flex", alignItems: "center", justifyContent: "center", gap: 22, boxShadow: rs.vShadow,
          transformOrigin: "50% 0%", opacity: r4(fsOut(fsProg(t, rLock, 0.15 / spd)) * (1 - vout)),
          transform: `translateY(${r2((1 - vs) * -40 + vout * 40)}px) scaleY(${r4(0.6 + 0.4 * vs)})`,
        }}
      >
        <svg viewBox="0 0 62 62" style={{ width: 62, height: 62, flex: "none" }}>
          <circle cx={31} cy={31} r={28} fill={rs.vInk} />
          <path d="M17 32 L27 42 L46 21" fill="none" stroke={rs.ring} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={r4(1 - fsOut(fsProg(t, rLock + 0.22 / spd, 0.35 / spd)))} />
        </svg>
        <div style={{ fontSize: vFit.fs, fontWeight: 900, letterSpacing: Math.round(vFit.fs * 0.19), paddingLeft: Math.round(vFit.fs * 0.19), lineHeight: 1.15, whiteSpace: "nowrap" }}>
          {vFit.lines.map((l, li) => (
            <div key={li} style={{ whiteSpace: "pre" }}>
              {l.join("")}
            </div>
          ))}
        </div>
      </div>
    </div>
  ) : null;

  const rootStyle: CSSProperties = {
    position: "absolute", inset: 0, pointerEvents: "none", color: "#fff", fontFamily: FS_FONT, WebkitFontSmoothing: "antialiased",
    ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params),
    transform: "translate(var(--hud-ox, 0px), var(--hud-oy, 0px))",
    opacity: 1, // 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场由照搬的下沉淡出负责
  };
  const leftCol = <div>{card(-1)}</div>;
  const rightCol = (
    <div>
      {card(1)}
      {verdict}
    </div>
  );

  if (vertical) {
    const blockW = FS_CW * 2 + FS_COLGAP;
    return (
      <div className="hud fsx" style={rootStyle}>
        <div style={{ position: "absolute", left: Math.round((SW - blockW) / 2), top: colTop, width: blockW, transformOrigin: "50% 0", transform: `scale(${r4(k)})` }}>
          {ebFit && <div style={{ display: "flex", justifyContent: "center", height: EBH, marginBottom: 20 }}>{eyebrow}</div>}
          <div style={{ display: "flex", gap: FS_COLGAP, alignItems: "flex-start" }}>
            {leftCol}
            {rightCol}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="hud fsx" style={rootStyle}>
      {ebFit && <div style={{ position: "absolute", left: SW / 2, top: FS_EB_TOP, transform: `translateX(-50%) scale(${r4(k)})`, transformOrigin: "50% 0" }}>{eyebrow}</div>}
      {/* 左卡从左边缘、右卡从右边缘放大:拉大只往中间长 */}
      <div style={{ position: "absolute", left: FS_EDGE, top: colTop, transformOrigin: "0 0", transform: `scale(${r4(k)})` }}>{leftCol}</div>
      <div style={{ position: "absolute", right: FS_EDGE, top: colTop, transformOrigin: "100% 0", transform: `scale(${r4(k)})` }}>{rightCol}</div>
    </div>
  );
}

/** 醒目=垫底板/无底板时换成 FitSplitPlate(逐帧动画版);其余情况原卡原样 */
function FitSplit(props: EffectProps<FitSplitParams>) {
  return useEmph() === "plate" ? <FitSplitPlate {...props} /> : <FitSplitClassic {...props} />;
}

export const fitSplitDef: EffectDef<FitSplitParams> = {
  id: "fit-split",
  addedAt: "2026-09-30",
  vTier: "full",

  name: "FitSplit",
  description: "各擅所长 · 左右两栏各演自己擅长的:左边情绪/抽象(脸变笑·心跳·色团),右边逻辑/准确(流程图·对比柱·准星锁定)",
  tags: ["对撞并置", "生长描画"],
  selfPosition: true,
  scalable: false,
  defaults: {
    theme: "dark",
    leftName: "A 方",
    leftTag1: "左标签一",
    leftTag2: "左标签二",
    rightName: "B 方",
    rightTag1: "右标签一",
    rightTag2: "右标签二",
    rightTag3: "右标签三",
    rightGoal: "结论",
    times: "0.2|1.8|3.6|5.2|6.8",
    leftMotif: "wave",
    rightMotif: "flowbars",
    eyebrow: FS_EYEBROW,
    kicker: FS_KICKER,
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    { key: "leftName", label: "左栏标题", type: "text" },
    { key: "leftTag1", label: "左标签 1(配心跳/表情)", type: "text" },
    { key: "leftTag2", label: "左标签 2(配抽象色团)", type: "text" },
    { key: "rightName", label: "右栏标题", type: "text" },
    { key: "rightTag1", label: "右标签 1(配流程图)", type: "text" },
    { key: "rightTag2", label: "右标签 2(配对比柱)", type: "text" },
    { key: "rightTag3", label: "右标签 3(实心)", type: "text" },
    { key: "rightGoal", label: "准星锁定时的结论", type: "text" },
    { key: "times", label: "卡点秒:左标题|左演示|右标题+演示|右标签3|准星锁定", type: "text" },
    { key: "leftMotif", label: "左卡示意图(精修版)", type: "select", options: FS_MOTIF_OPTIONS },
    { key: "rightMotif", label: "右卡示意图(精修版)", type: "select", options: FS_MOTIF_OPTIONS },
    { key: "eyebrow", label: "顶部眉题(精修版,留空不显示)", type: "text" },
    { key: "kicker", label: "卡角小字(精修版,留空不显示)", type: "text" },
    { key: "accent", label: "左卡颜色(强调色)", type: "select", options: ACCENT_OPTIONS },
    { key: "rightAccent", label: "右卡颜色(精修版;自动 = 按左卡颜色配)", type: "select", options: [{ label: "自动", value: "" }, ...ACCENT_OPTIONS] },
    ...OFFSET_CONTROLS,
  ],
  Component: FitSplit,
};

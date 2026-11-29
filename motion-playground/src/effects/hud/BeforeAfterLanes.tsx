import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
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
} from "./accent";

export interface BeforeAfterLanesParams {
  theme: "dark" | "light";
  position: "left" | "right";
  /** 上轨(以前)的 EN 小标 / 中文小标 */
  beforeEn: string;
  beforeZh: string;
  /** 下轨(现在)的 EN 小标 / 中文小标 */
  afterEn: string;
  afterZh: string;
  /** 上轨四个问题(| 分隔),依次在 扛/对不上/糊涂/重来 四拍弹出 */
  beforeTags: string;
  /** 下轨四个解法(| 分隔),依次在 派活/卡点/上下文/只重做 四拍弹出 */
  afterTags: string;
  /** 上轨盖章文字(整条重来那一拍) */
  stampBefore: string;
  /** 下轨盖章文字(只重做一段那一拍) */
  stampAfter: string;
  /** 下轨拆成几段(3-6) */
  segments: number;
  /** 下轨出问题、只重做的是第几段(从 1 开始) */
  redoIndex: number;
  /** 上轨 / 下轨各自的位置微调(px)。两轨可以分开摆:在画布上拖哪一轨就只动哪一轨 */
  beforeX: number;
  beforeY: number;
  afterX: number;
  afterY: number;
  /**
   * 15 拍卡点(秒,距卡片开始,| 分隔),顺序固定:
   *  上轨  1 拖着整条走 · 2 时长靠猜 · 3 弹「对不上」· 4 起雾糊涂 · 5 整条闪红 · 6 清零重画
   *  下轨  7 下轨出场 · 8 切成几段 · 9 工人各领一段 · 10 吸附字幕刻度 · 11 弹「卡点」
   *       12 各自上下文框 · 13 弹「上下文」· 14 某段闪红 · 15 只重画那一段
   */
  times: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  __t?: number;
  __start?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

/** 照着字幕切出来的段本来就长短不一 —— 用不等宽,吸附动作才看得出来 */
const WEIGHTS = [1, 1.3, 0.8, 1.45, 1.05, 1.2];
/** 单卡预览时的缺省节拍(编排里一定会被 times 覆盖) */
const DEFAULT_TIMES = [0.3, 1.3, 2.0, 2.8, 3.6, 4.3, 5.2, 6.0, 6.8, 7.6, 8.3, 9.0, 9.7, 10.4, 11.1];

/** 胶片条所在区域:左边 48px 给人物徽章,右边留 14px */
const STRIP_X0 = 48;
const STRIP_AREA = 458;
/** 字幕刻度尺的总长;上轨的条会超出它(对不上口播),下轨正好对齐。
 *  取 0.78:右边要给下轨的盖章留位置,不然章会压住最后一个工人 */
const RULER_W = Math.round(STRIP_AREA * 0.78);

function Person() {
  return (
    <svg viewBox="0 0 18 22" aria-hidden="true">
      <circle cx="9" cy="5" r="4" fill="currentColor" />
      <path d="M2.5 21c0-5 2.9-8.5 6.5-8.5s6.5 3.5 6.5 8.5z" fill="currentColor" />
    </svg>
  );
}

function Boss() {
  return (
    <svg viewBox="0 0 18 22" aria-hidden="true">
      <circle cx="9" cy="6" r="4" fill="currentColor" />
      {/* 安全帽:包工头的身份标志 */}
      <path d="M3.6 5.2a5.4 5.4 0 0 1 10.8 0z" fill="currentColor" />
      <rect x="2.4" y="4.6" width="13.2" height="1.8" rx="0.9" fill="currentColor" />
      <path d="M2.5 21c0-5 2.9-8.5 6.5-8.5s6.5 3.5 6.5 8.5z" fill="currentColor" />
    </svg>
  );
}

const splitTags = (raw: string) =>
  String(raw ?? "")
    .split("|")
    .map((s) => s.trim())
    .slice(0, 4);

/**
 * 双轨对照:上轨 BEFORE / 下轨 AFTER 演**同一根**「整条动画」胶片条,
 * 让观众看出每个解法到底解决了上面哪个问题。
 *
 * 上轨:一个人拖着整根条走 → 条尾对不上字幕刻度 → 起雾糊涂 → 整条闪红清零重画。
 * 下轨:包工头出场 → 同一根条切成几段 → 工人各领一段 → 段边吸附字幕刻度
 *      → 每人一个自己的上下文框 → 只有一段闪红、只重画那一段。
 * 两轨下方各有四个 ✗/✓ 标签随拍弹出,最后同屏停住,一眼看完对比。
 *
 * 全部由 elapsed 内联算(不走 CSS transition),导出逐帧可复现。
 */
function BeforeAfterLanesClassic({ params, playToken }: EffectProps<BeforeAfterLanesParams>) {
  const {
    position,
    beforeEn,
    beforeZh,
    afterEn,
    afterZh,
    beforeTags,
    afterTags,
    stampBefore,
    stampAfter,
    segments,
    redoIndex,
    accent,
  } = params;
  const e = useCardElapsed(params, playToken);
  /** 整卡缩放倍数:两轨的位移按屏幕像素记,渲染时除回容器内坐标 */
  const laneK = Number((params as unknown as { scale?: number }).scale) > 0
    ? Number((params as unknown as { scale?: number }).scale)
    : 1;

  const cells = String(params.times ?? "").split("|");
  const T = (i: number) => {
    const s = (cells[i] ?? "").trim();
    const v = Number(s);
    return s !== "" && Number.isFinite(v) ? v : DEFAULT_TIMES[i];
  };
  /** 从 t 开始、用 d 秒走完的缓出进度 */
  const P = (t: number, d: number) => easeOut(clamp01((e - t) / d));

  const n = Math.max(3, Math.min(6, Math.round(Number(segments)) || 5));
  const redo = Math.max(1, Math.min(n, Math.round(Number(redoIndex)) || 3)) - 1;
  const weights = WEIGHTS.slice(0, n);
  const sum = weights.reduce((a, b) => a + b, 0);
  const ticks = [0];
  weights.reduce((acc, v) => {
    const next = acc + v;
    ticks.push(next / sum);
    return next;
  }, 0);

  const bTags = splitTags(beforeTags);
  const aTags = splitTags(afterTags);

  /* ───────── 上轨 BEFORE ───────── */
  const bHead = easeOut(clamp01(e / 0.4));
  const bIn = P(T(0), 0.8);
  // 时长靠猜:条子长度来回晃,晃着晃着越过刻度尺的终点
  const guessSpan = Math.max(0.3, T(2) - T(1));
  const guessP = clamp01((e - T(1)) / guessSpan);
  const wobble = e >= T(1) && e < T(2) ? Math.sin((e - T(1)) * 9) * 0.06 * (1 - guessP) : 0;
  const stripLen = RULER_W + (STRIP_AREA - RULER_W) * easeOut(guessP) + RULER_W * wobble;
  const bRuler = P(T(1), 0.4);
  const bGap = P(T(2), 0.3);
  // 越做越糊涂:起雾;清零重画那一刻雾散掉
  const fog = P(T(3), 0.8) * (1 - P(T(5), 0.3));
  const bRed = P(T(4), 0.25) * (1 - P(T(5) + 1.2, 0.5));
  // 整条重来:整根条先抹掉,再从头画回来
  const bFill =
    e < T(5) ? 1 : e < T(5) + 0.3 ? 1 - (e - T(5)) / 0.3 : easeInOut(clamp01((e - T(5) - 0.3) / 0.9));
  const bSpin = e >= T(5) && e < T(5) + 1.3 ? 1 : 0;
  const bStamp = P(T(5), 0.35);
  const bTagAt = [T(0) + 0.5, T(2), T(3) + 0.5, T(5)];
  const carrying = e < T(4);
  const bob = carrying ? Math.sin(e * 6) * 1.5 : 0;

  /* ───────── 下轨 AFTER ───────── */
  const aIn = P(T(6), 0.6);
  const split = easeInOut(clamp01((e - T(7)) / 0.6));
  const gap = 10 * split;
  const snap = easeInOut(clamp01((e - T(9)) / 0.7));
  const aRuler = P(T(9), 0.3);
  const aRed = P(T(13), 0.25) * (1 - P(T(14) + 1.0, 0.4));
  const aFillRedo =
    e < T(14) ? 1 : e < T(14) + 0.3 ? 1 - (e - T(14)) / 0.3 : easeInOut(clamp01((e - T(14) - 0.3) / 0.7));
  const aSpin = e >= T(14) && e < T(14) + 1.0 ? 1 : 0;
  const aStamp = P(T(14), 0.35);
  const aTagAt = [T(8), T(10), T(12), T(14)];

  const segs = Array.from({ length: n }, (_, i) => {
    const eqX = (RULER_W * i) / n;
    const eqW = RULER_W / n;
    const snX = RULER_W * ticks[i];
    const snW = RULER_W * (ticks[i + 1] - ticks[i]);
    const x = eqX + (snX - eqX) * snap;
    const w = eqW + (snW - eqW) * snap;
    return { x, w };
  });

  const tag = (text: string, at: number, mark: string, key: number) => {
    if (!text) return null;
    const p = P(at, 0.35);
    return (
      <span
        key={key}
        data-fx-role="label"
        className="bal-tag"
        style={{ opacity: p, transform: `scale(${0.86 + 0.14 * p})` }}
      >
        <i>{mark}</i>
        {text}
      </span>
    );
  };

  return (
    <div
      data-fx-role="group"
      className={`hud bal hud-anchor hud-anchor--${position}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      {/* ── 上轨 ── */}
      <div
        className="bal-lane bal-lane--before"
        data-drag-x="beforeX"
        data-drag-y="beforeY"
        title="拖我单独挪上轨"
        /* 除以整卡缩放:轨道在缩放后的容器里,不除的话拖 100px 会跑 130px,不跟手 */
        style={{ transform: `translate(${(Number(params.beforeX) || 0) / laneK}px, ${(Number(params.beforeY) || 0) / laneK}px)` }}
      >
        <div className="bal-head" style={{ opacity: bHead }}>
          {beforeEn && <span className="bal-en">{beforeEn}</span>}
          {beforeZh && <span className="bal-zh">{beforeZh}</span>}
        </div>
        <div className="bal-stage" style={{ opacity: bHead }}>
          <div className="bal-ruler" style={{ left: STRIP_X0, width: RULER_W, opacity: bRuler }}>
            {ticks.map((t, i) => (
              <span key={i} className="bal-tick" style={{ left: t * RULER_W }} />
            ))}
          </div>
          <div
            className="bal-gap"
            style={{
              left: STRIP_X0 + RULER_W,
              width: Math.max(0, stripLen - RULER_W),
              opacity: bGap * (1 - bStamp),
            }}
          />
          <div
            data-fx-role="bar"
            className={`bal-strip ${bRed > 0.5 ? "is-red" : ""}`}
            style={{
              left: STRIP_X0,
              width: stripLen,
              opacity: bIn,
              transform: `translateX(${(1 - bIn) * -40}px)`,
              filter: fog > 0.001 ? `blur(${(fog * 3.5).toFixed(2)}px)` : undefined,
            }}
          >
            <span className="bal-fill" style={{ width: `${bFill * 100}%` }}>
              <span className="bal-fill-red" style={{ opacity: bRed }} />
            </span>
            <span className="bal-holes" />
          </div>
          <span
            className="bal-badge"
            style={{ left: 24, top: 74 + bob, opacity: bIn, filter: fog > 0.001 ? `blur(${(fog * 1.5).toFixed(2)}px)` : undefined }}
          >
            <Person />
          </span>
          <span className="bal-q" style={{ left: 44, top: 32, opacity: fog, transform: `scale(${0.6 + 0.4 * fog})` }}>
            ?
          </span>
          <span
            className="bal-spin"
            style={{
              left: STRIP_X0 + STRIP_AREA / 2 - 11,
              top: 74,
              opacity: bSpin,
              transform: `rotate(${((e - T(5)) * 540) % 360}deg)`,
            }}
          >
            ↻
          </span>
          {stampBefore && (
            <span className="bal-stamp" style={{ opacity: bStamp, transform: `rotate(-8deg) scale(${1.35 - 0.35 * bStamp})` }}>
              {stampBefore}
            </span>
          )}
        </div>
        <div className="bal-tags">{bTags.map((t, i) => tag(t, bTagAt[i], "✗", i))}</div>
      </div>

      {/* ── 下轨 ── */}
      <div
        className="bal-lane bal-lane--after"
        data-drag-x="afterX"
        data-drag-y="afterY"
        title="拖我单独挪下轨"
        style={{
          opacity: aIn,
          transform: `translate(${(Number(params.afterX) || 0) / laneK}px, ${(Number(params.afterY) || 0) / laneK}px)`,
        }}
      >
        <div className="bal-head">
          {afterEn && <span className="bal-en">{afterEn}</span>}
          {afterZh && <span className="bal-zh">{afterZh}</span>}
        </div>
        <div className="bal-stage">
          <div className="bal-ruler" style={{ left: STRIP_X0, width: RULER_W, opacity: aRuler }}>
            {ticks.map((t, i) => (
              <span key={i} className={`bal-tick ${snap > 0.95 ? "is-hit" : ""}`} style={{ left: t * RULER_W }} />
            ))}
          </div>
          {/* 每人一个自己的上下文框 */}
          {segs.map((s, i) => {
            const p = clamp01((e - T(11) - i * 0.07) / 0.4);
            return (
              <span
                key={`ctx${i}`}
                className="bal-ctx"
                style={{
                  left: STRIP_X0 + s.x + gap / 2 - 3,
                  width: Math.max(0, s.w - gap + 6),
                  opacity: p > 0 ? 1 : 0,
                  clipPath: `inset(0 ${((1 - easeOut(p)) * 100).toFixed(2)}% 0 0)`,
                }}
              />
            );
          })}
          {/* 切开之前:一整根 */}
          <div className="bal-strip" style={{ left: STRIP_X0, width: RULER_W, opacity: 1 - split }}>
            <span className="bal-fill" style={{ width: "100%" }} />
            <span className="bal-holes" />
          </div>
          {/* 切开之后:几段,各自吸附到字幕刻度 */}
          {segs.map((s, i) => {
            const isRedo = i === redo;
            return (
              <div
                key={`seg${i}`}
                data-fx-role="bar"
                className={`bal-strip ${isRedo && aRed > 0.5 ? "is-red" : ""}`}
                style={{ left: STRIP_X0 + s.x + gap / 2, width: Math.max(0, s.w - gap), opacity: split }}
              >
                <span className="bal-fill" style={{ width: `${(isRedo ? aFillRedo : 1) * 100}%` }}>
                  {isRedo && <span className="bal-fill-red" style={{ opacity: aRed }} />}
                </span>
                <span className="bal-holes" />
              </div>
            );
          })}
          {/* 工人各领一段 */}
          {segs.map((s, i) => {
            const p = P(T(8) + i * 0.08, 0.35);
            return (
              <span
                key={`w${i}`}
                className="bal-badge bal-badge--sm"
                style={{ left: STRIP_X0 + s.x + s.w / 2, top: 26 - (1 - p) * 24, opacity: p }}
              >
                <Person />
              </span>
            );
          })}
          <span className="bal-badge bal-badge--boss" style={{ left: 24, top: 71 }}>
            <Boss />
          </span>
          <span
            className="bal-spin"
            style={{
              left: STRIP_X0 + segs[redo].x + segs[redo].w / 2 - 11,
              top: 74,
              opacity: aSpin,
              transform: `rotate(${((e - T(14)) * 540) % 360}deg)`,
            }}
          >
            ↻
          </span>
          {stampAfter && (
            <span className="bal-stamp" style={{ opacity: aStamp, transform: `rotate(-8deg) scale(${1.35 - 0.35 * aStamp})` }}>
              {stampAfter}
            </span>
          )}
        </div>
        <div className="bal-tags">{aTags.map((t, i) => tag(t, aTagAt[i], "✓", i))}</div>
      </div>
    </div>
  );
}

/* ── 垫底板版「双轨对照」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   两张深色玻璃卡上下叠放,左缘色条(上红=问题、下强调色=解法)。
   上轨:卡从左滑入,EN 小标浮起、标题横移进场、刻度尺逐根亮起 → 一根进度条慢慢往前推(边推边晃)
        → 刀口偏离刻度(对不上)→ 斜纹变脏 → 变红 → 落章(弹簧砸下 + 横向震动、整卡一抖)→ 整条清空。
   下轨登场时上轨退到半透明;同一根条子弹簧拆成 n 段,各段错峰并行填满、光泽扫过,
   切口处刻度吸附变色(卡点)→ 某一段变红闪烁、其余退暗,小章 + 连线指向它 → 清空后单独重新填满。
   问题/解法小卡按拍回弹弹入,带一次轻闪。有终点时最后 0.5 秒两张卡左滑淡出。
   15 拍卡点沿用 times 参数;全部画面是 t 的纯函数,只用行内样式,不依赖 hud.css */
const BL_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const BL_MONO = '"SF Mono", Menlo, monospace';
const BL_EXIT = 0.5; // 最后 0.5 秒收走
const BL_FACE_W = 1920 - 120 - 1220; // 横版:卡宽不越过人脸线(左锚右缘 ≤ x700 / 右锚左缘 ≥ x1220)
const BL_MARGIN = 48; // 出画底线:离画面边 48
const BL_BASE_W = 600; // 参考作品的卡宽
const BL_PL = 36; // 卡内左右边距
const BL_LANE_GAP = 24; // 两张卡的间距
const BL_SAFE = 0.96; // 字宽是估算的,留一点余量
const BL_GAP = 10; // 段与段的缝

type BlRgb = [number, number, number];
const blRgba = (c: BlRgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const blMix = (a: BlRgb, b: BlRgb, k: number): BlRgb => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * k)) as BlRgb;
const BL_RED: BlRgb = [255, 90, 78];
const BL_RED_LT: BlRgb = [255, 138, 128];
/** 下轨强调色 → 主色 / 填充深浅两端 / 标题重点字 / 勾的墨色 / 小章垫底。绿色照参考作品的薄荷绿 */
function blPalette(accent: string) {
  if (accent === "green")
    return { main: [62, 232, 166] as BlRgb, deep: [47, 215, 150] as BlRgb, light: [122, 245, 198] as BlRgb, hl: [111, 242, 191] as BlRgb, ink: [6, 38, 26] as BlRgb, stampBg: [6, 26, 18] as BlRgb };
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? ACCENT_SWATCH.green;
  const n = parseInt(hex.slice(1), 16);
  const base: BlRgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return { main: base, deep: blMix(base, [0, 0, 0], 0.08), light: blMix(base, [255, 255, 255], 0.4), hl: blMix(base, [255, 255, 255], 0.35), ink: blMix(base, [0, 0, 0], 0.85), stampBg: blMix(base, [0, 0, 0], 0.9) };
}

const blCl = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const blProg = (t: number, a: number, d: number) => blCl((t - a) / d);
const blOut = (x: number) => 1 - Math.pow(1 - x, 3);
const blBack = (x: number) => {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
const blIO = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** 带阻尼回弹:0→1,过冲后稳定 */
const blSpring = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(9 * x));
const bf2 = (x: number) => +x.toFixed(2);
const bf4 = (x: number) => +x.toFixed(4);

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限 ── */
const blIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const blIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 估算字宽(em):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,其余 0.4 */
const blEm = (c: string) => (blIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const blLineW = (cs: string[], fs: number, ls: number) => cs.reduce((w, c) => w + blEm(c) * fs + ls, 0);
const blTrim = (cs: string[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
/** 断成两行:不拆英文单词、行首不放标点,挑两行最均衡的位置(空格、标点后优先) */
function blSplit2(cs: string[]): [string[], string[]] | null {
  const w = cs.map(blEm);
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
    if (blIsWord(a) && blIsWord(b)) continue;
    const nb = cs.slice(i).find((c) => c !== " ") ?? "";
    if (/[，。、！？：；·,.!?:;）)」』》]/.test(nb)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [blTrim(cs.slice(0, pick.at)), blTrim(cs.slice(pick.at))] : null;
}
/** 兜底:下限字号两行还放不下,按宽度贪心折多行(英文单词整个挪到下一行,一行都放不下才硬拆) */
function blGreedy(cs: string[], fs: number, ls: number, maxW: number) {
  const units: string[][] = [];
  cs.forEach((c, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && blIsWord(cs[i - 1]) && blIsWord(c)) last.push(c);
    else units.push([c]);
  });
  const lines: string[][] = [];
  let cur: string[] = [];
  units.forEach((u) => {
    if (cur.length && blLineW([...cur, ...u], fs, ls) > maxW && (u.length > 1 ? blLineW(u, fs, ls) <= maxW : true)) {
      lines.push(blTrim(cur));
      cur = u[0] === " " ? [] : [...u];
    } else cur.push(...u);
  });
  if (cur.length) lines.push(blTrim(cur));
  return lines.filter((l) => l.length);
}
/** 字号与断行:单行 oneMax→oneMin → 两行 twoMax→min → min 字号多行兜底 */
function blFit(text: string, maxW: number, oneMax: number, oneMin: number, twoMax: number, min: number, ls: number) {
  const cs = blTrim(Array.from(text));
  if (!cs.length) return { fs: oneMax, lines: [] as string[][] };
  for (let fs = oneMax; fs >= oneMin; fs--) if (blLineW(cs, fs, ls) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? blSplit2(cs) : null;
  if (two) for (let fs = twoMax; fs >= min; fs--) if (Math.max(blLineW(two[0], fs, ls), blLineW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: blGreedy(cs, min, ls, maxW) };
}

type BlChip = { x: number; y: number; w: number; h: number; fs: number; lines: string[][] };
/** 问题/解法小卡:两列 → 一列 → 一列折两行。两轨共用同一种排法,上下对得齐 */
function blChips(lanes: string[][], CW: number): { chips: BlChip[][]; heights: number[] } {
  const deco = 32 + 28 + 12; // 左右内边距 + 圆标 + 间距
  const all = lanes.flat();
  const place = (cols: number, fsOf: (s: string) => { fs: number; lines: string[][] }) => {
    const cw = cols === 2 ? (CW - 12) / 2 : CW;
    const chips = lanes.map((tags) => {
      const out: BlChip[] = [];
      let y = 0;
      tags.forEach((s, i) => {
        const f = fsOf(s);
        const h = Math.max(56, Math.round(f.lines.length * f.fs * 1.25 + 22));
        if (cols === 2) out.push({ x: i % 2 ? cw + 12 : 0, y: Math.floor(i / 2) * 68, w: cw, h: 56, fs: f.fs, lines: f.lines });
        else {
          out.push({ x: 0, y, w: cw, h, fs: f.fs, lines: f.lines });
          y += h + 12;
        }
      });
      return out;
    });
    return { chips, heights: chips.map((cs) => (cs.length ? Math.max(...cs.map((c) => c.y + c.h)) : 0)) };
  };
  for (const cols of [2, 1]) {
    const avail = ((cols === 2 ? (CW - 12) / 2 : CW) - deco) * BL_SAFE;
    for (let fs = 26; fs >= 22; fs--)
      if (all.every((s) => blLineW(Array.from(s), fs, 0) <= avail)) return place(cols, (s) => ({ fs, lines: [Array.from(s)] }));
  }
  return place(1, (s) => blFit(s, (CW - deco) * BL_SAFE, 22, 22, 22, 20, 0));
}

/** 一条轨的竖向版面(参考作品:小标 26 / 标题 56 / 进度条 140 / 小卡 222 / 卡高 368) */
function blLane(en: string, title: string, CW: number, chipsH: number, hasChips: boolean) {
  const enFit = en ? blFit(en, (CW - 19) * BL_SAFE, 16, 14, 16, 14, 3.5) : null;
  const tagH = enFit ? enFit.fs + (enFit.lines.length - 1) * enFit.fs * 1.3 : 0;
  const titleTop = enFit ? 26 + tagH + 14 : 30;
  const tFit = title ? blFit(title, CW * BL_SAFE, 42, 36, 36, 30, 1) : null;
  const titleH = tFit ? tFit.lines.length * tFit.fs * 1.2 : 0;
  const barTop = Math.round(titleTop + titleH + (tFit ? 34 : 10));
  const chipsTop = barTop + 82;
  const H = Math.round(hasChips ? chipsTop + chipsH + 22 : barTop + 68 + 22);
  return { enFit, titleTop, tFit, barTop, chipsTop, H };
}

/** 标题重点字:有空格时最后一截上色(如「一个 AI 从头扛到尾」→「从头扛到尾」);没空格不上色 */
function blHlCount(title: string) {
  const s = title.trim();
  const at = s.lastIndexOf(" ");
  if (at <= 0) return 0;
  const tail = s.slice(at + 1).replace(/\s/g, "");
  const total = s.replace(/\s/g, "").length;
  return tail.length && tail.length <= total * 0.7 ? tail.length : 0;
}

const BL_CROSS = (ink: BlRgb) => (
  <svg width="14" height="14" viewBox="0 0 14 14" style={{ display: "block" }}>
    <path d="M3 3l8 8M11 3l-8 8" fill="none" stroke={blRgba(ink, 1)} strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);
const BL_CHECK = (ink: BlRgb) => (
  <svg width="16" height="16" viewBox="0 0 16 16" style={{ display: "block" }}>
    <path d="M3 8.5l3 3 7-7" fill="none" stroke={blRgba(ink, 1)} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function BeforeAfterLanesPlate({ params, playToken }: EffectProps<BeforeAfterLanesParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉两张深色玻璃卡身(底色/描边/投影)和盖章的深色垫底;左缘色条、轨道、问题/解法色块、刻度照留,灰字调亮
  const { position, beforeEn, beforeZh, afterEn, afterZh, beforeTags, afterTags, stampBefore, stampAfter, segments, redoIndex, accent } = params;
  const t0 = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string; centerOnStage?: boolean };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const OUT = DUR - BL_EXIT / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  const pal = blPalette(accent);
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const Q = (a: number, o: number, d: number) => blProg(t, a + o / spd, d / spd);

  const cells = String(params.times ?? "").split("|");
  const T = (i: number) => {
    const v = Number((cells[i] ?? "").trim());
    return (cells[i] ?? "").trim() !== "" && Number.isFinite(v) ? v : DEFAULT_TIMES[i];
  };
  const n = Math.max(3, Math.min(6, Math.round(Number(segments)) || 5));
  const r = Math.max(1, Math.min(n, Math.round(Number(redoIndex)) || 3)) - 1;
  const bTags = splitTags(beforeTags).filter(Boolean);
  const aTags = splitTags(afterTags).filter(Boolean);
  const enA = String(beforeEn ?? "").trim();
  const enB = String(afterEn ?? "").trim();
  const zhA = String(beforeZh ?? "").trim();
  const zhB = String(afterZh ?? "").trim();
  const stA = String(stampBefore ?? "").trim();
  const stB = String(stampAfter ?? "").trim();

  // ── 版面尺寸:躲脸约束只按默认大小、默认位置(scale=1、offset=0)算;不出画按真实 scale / offset 算 ──
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const onStage = extra.centerOnStage === true; // 「换卡居中」交给 hud.css 的中心缩放
  const side = onStage ? "center" : position === "right" ? "right" : "left";
  const vHalf = vertical && !onStage && extra.vTier === "half"; // 竖版半让档:卡从 y96 往下挂(hud.css),只能用到 y700
  const frameW =
    side === "left" ? (SW - BL_MARGIN - 120 - ox) / s : side === "right" ? (SW - 120 + ox - BL_MARGIN) / s : (SW - 2 * BL_MARGIN - 2 * Math.abs(ox)) / s;
  // 锁住版式(默认):排版宽按没拖动时算,拖到哪样子都不变,出画只靠下面 fit 整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const frameL = params.reflowOnDrag
    ? frameW
    : side === "left" ? (SW - BL_MARGIN - 120) / s : side === "right" ? (SW - 120 - BL_MARGIN) / s : (SW - 2 * BL_MARGIN) / s;
  const faceW = vertical || onStage ? Infinity : BL_FACE_W;
  const layout = (w: number) => {
    const cw = w - 2 * BL_PL;
    const ch = blChips([bTags, aTags], cw);
    const la = blLane(enA, zhA, cw, ch.heights[0], bTags.length > 0);
    const lb = blLane(enB, zhB, cw, ch.heights[1], aTags.length > 0);
    return { W: w, CW: cw, CH: ch, LA: la, LB: lb, H: la.H + BL_LANE_GAP + lb.H };
  };
  const W0 = Math.round(Math.max(420, Math.min(faceW, frameL, BL_BASE_W)));
  // 竖版没有人脸线、横向有富余:内容长到要缩时,试着加宽(小卡回到两列、标题少折行),挑字最大的那档。
  // 只按默认大小、默认位置算,拉大小不改版式
  const pick = () => {
    const base = layout(W0);
    if (!vertical || onStage) return base;
    const score = (l: typeof base) => Math.min(1, (vHalf ? 700 - 96 : SH - 2 * BL_MARGIN) / l.H, (SW - BL_MARGIN - 120) / l.W);
    let best = base;
    for (const w of [720, 840]) {
      if (w > SW - BL_MARGIN - 120) continue;
      const l = layout(w);
      if (score(l) > score(best) + 0.02) best = l;
    }
    return best;
  };
  const { W, CW, CH, LA, LB, H } = pick();
  // 高度上限:竖版半让区 y96–700 按 scale=1 算(躲脸);不出画按真实 scale
  const frameH = vHalf ? (SH - 2 * BL_MARGIN) / s : (SH - 2 * BL_MARGIN - 2 * Math.abs(oy)) / s;
  const maxH = Math.min(vHalf ? 700 - 96 : Infinity, frameH);
  const fit = Math.min(1, maxH / H, frameW / W);
  // 竖版半让档从上沿往下放大;放大后快出下边时整块上移(scale=1 时恒为 96)
  const vTop = Math.round(Math.min(96, SH - BL_MARGIN - H * fit * s));
  const anchorFix: CSSProperties = onStage
    ? {}
    : side === "right"
      ? { transformOrigin: vHalf ? "100% 0" : "100% 50%", ...(vHalf ? { top: vTop } : null) } // 右锚从右边缘缩放:拉大只往左长
      : vHalf
        ? { transformOrigin: "0 0", top: vTop }
        : {};
  // 两轨各自的拖动位移按屏幕像素记,除回容器内坐标才跟手
  const k = s * fit;
  const drag = (x: unknown, y: unknown) => `translate(${bf2((Number(x) || 0) / k)}px, ${bf2((Number(y) || 0) / k)}px)`;
  const dim = (a: number, b: number) => `rgba(255,255,255,${bare ? b : a})`;

  // ── 时间轴(照搬;参考作品的秒数换成 15 拍卡点) ──
  const exit = blIO(Q(OUT, 0, 0.5));
  const laneIn = (at: number) => blOut(Q(at, -0.25, 0.5));
  const chipStyle = (at: number): CSSProperties => {
    const p = Q(at, 0, 0.45);
    const e = blBack(p);
    const flash = Math.max(0, 1 - Math.abs((t - at) * spd - 0.18) / 0.25); // 进场时一次轻闪
    return {
      opacity: bf4(blCl(p * 2.2)),
      transform: `translateY(${bf2((1 - e) * 22)}px) scale(${bf4(0.88 + 0.12 * e)})`,
      boxShadow: flash > 0 ? `0 0 ${bf2(24 * flash)}px rgba(255,255,255,${bf4(0.25 * flash)})` : undefined,
    };
  };
  const stampStyle = (a: number, b: number, rot: number): CSSProperties => {
    if (t < a || t > b + 0.35 / spd) return { opacity: 0 };
    const p = Q(a, 0, 0.28);
    const sc = 2.4 - 1.4 * blSpring(p);
    const out = Q(b, 0, 0.3);
    const da = (t - a) * spd;
    const shake = da > 0.18 ? Math.max(0, 1 - (da - 0.18) / 0.3) : 0; // 落章时的震动
    const dx = Math.sin(da * 90) * 5 * shake;
    return {
      opacity: bf4(blCl(p * 4) * (1 - out)),
      transform: `translate(-50%,-50%) translateX(${bf2(dx)}px) rotate(${rot}deg) scale(${bf4(sc * (1 - 0.1 * out))})`,
    };
  };
  /** 小章字号:放不进内容宽就缩 */
  const stampFs = (text: string, fs0: number, minFs: number, pad: number) => {
    const cs = Array.from(text);
    for (let fs = fs0; fs > minFs; fs--) if (blLineW(cs, fs, 3) * 1.08 + pad <= CW) return fs;
    return minFs;
  };

  const laneBox = (H0: number, top: number, color: BlRgb, op: number, tf: string, dx: unknown, dy: unknown, dragX: string, dragY: string, label: string, body: ReactNode) => (
    <div
      data-drag-x={dragX}
      data-drag-y={dragY}
      title={label}
      style={{
        position: "absolute", left: 0, top, width: W, height: H0, boxSizing: "border-box", borderRadius: 24, overflow: "hidden",
        pointerEvents: "auto", cursor: "grab",
        background: bare ? undefined : "linear-gradient(160deg, rgba(22,24,30,0.86), rgba(10,11,15,0.80))",
        border: bare ? "1px solid transparent" : "1px solid rgba(255,255,255,0.09)",
        boxShadow: bare ? undefined : "0 18px 48px rgba(0,0,0,0.35)",
        opacity: bf4(op), transformOrigin: "0 50%", transform: `${drag(dx, dy)} ${tf}`,
      }}
    >
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, background: blRgba(color, 1) }} />
      <div style={{ position: "absolute", inset: 0, filter: bare ? BARE_SHADOW : undefined }}>{body}</div>
    </div>
  );

  const head = (L: ReturnType<typeof blLane>, title: string, color: BlRgb, hl: BlRgb, tg: number, ti: number) => {
    const hlN = blHlCount(title);
    const total = L.tFit ? L.tFit.lines.reduce((a, l) => a + l.filter((c) => c !== " ").length, 0) : 0;
    let ns = 0;
    return (
      <>
        {L.enFit && (
          <div
            style={{
              position: "absolute", left: BL_PL, top: 26, display: "flex", alignItems: "flex-start", gap: 10, fontFamily: BL_MONO, fontWeight: 600,
              fontSize: L.enFit.fs, lineHeight: 1.3, letterSpacing: 3.5, color: dim(0.62, 0.9), whiteSpace: "nowrap",
              opacity: bf4(tg), transform: `translateY(${bf2((1 - blOut(tg)) * 10)}px)`, marginTop: -L.enFit.fs * 0.15,
            }}
          >
            <i style={{ display: "block", width: 9, height: 9, flex: "none", borderRadius: "50%", background: blRgba(color, 1), marginTop: (L.enFit.fs * 1.3 - 9) / 2 }} />
            <div>
              {L.enFit.lines.map((l, i) => (
                <div key={i}>{l.join("")}</div>
              ))}
            </div>
          </div>
        )}
        {L.tFit && (
          <div
            data-fx-role="label"
            style={{
              position: "absolute", left: BL_PL, top: L.titleTop, fontSize: L.tFit.fs, lineHeight: 1.2, fontWeight: 700, letterSpacing: 1,
              whiteSpace: "pre", textShadow: "0 2px 10px rgba(0,0,0,0.35)", opacity: bf4(ti), transform: `translateX(${bf2((1 - ti) * -24)}px)`,
            }}
          >
            {L.tFit.lines.map((l, i) => (
              <div key={i}>
                {l.map((c, j) => {
                  const on = c !== " " && ns++ >= total - hlN;
                  return on ? (
                    <b key={j} style={{ fontWeight: 800, color: blRgba(hl, 1) }}>
                      {c}
                    </b>
                  ) : (
                    <span key={j}>{c}</span>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </>
    );
  };

  const chipsEl = (L: ReturnType<typeof blLane>, chips: BlChip[], tags: string[], at: number[], color: BlRgb, ink: BlRgb, icon: (c: BlRgb) => ReactNode, a: number) => (
    <div style={{ position: "absolute", left: BL_PL, top: L.chipsTop, width: CW }}>
      {tags.map((_, i) => {
        const c = chips[i];
        return (
          <div
            key={i}
            data-fx-role="label"
            style={{
              position: "absolute", left: c.x, top: c.y, width: c.w, height: c.h, boxSizing: "border-box", borderRadius: 14, display: "flex",
              alignItems: "center", gap: 12, padding: "0 16px", fontSize: c.fs, fontWeight: 600, lineHeight: 1.25, whiteSpace: "pre",
              background: blRgba(color, a), border: `1px solid ${blRgba(color, 0.35)}`, ...chipStyle(at[i] ?? at[at.length - 1]),
            }}
          >
            <span style={{ flex: "none", width: 28, height: 28, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: blRgba(color, 1) }}>
              {icon(ink)}
            </span>
            <span>
              {c.lines.map((l, j) => (
                <div key={j}>{l.join("")}</div>
              ))}
            </span>
          </div>
        );
      })}
    </div>
  );

  /* ───────── 上轨(以前) ───────── */
  const A0 = T(0);
  const aIn = laneIn(A0);
  const dimA = 1 - 0.5 * blOut(Q(T(6), 0, 0.5)); // 下轨登场后上轨退为背景
  const shakeA = t > T(5) && t < T(5) + 0.35 / spd ? Math.sin((t - T(5)) * spd * 80) * 6 * (1 - ((t - T(5)) * spd) / 0.35) : 0;
  const grow = blProg(t, A0 + 0.18 / spd, Math.max(0.3 / spd, T(5) - (A0 + 0.18 / spd)));
  const wob = Math.sin(t * spd * 7.3) * 0.012 + Math.sin(t * spd * 3.1) * 0.01;
  const retract = blIO(Q(T(5), 0.05, 0.35)); // 盖章后整条清空
  const fw = CW * blCl(0.04 + 0.74 * Math.pow(grow, 0.8) + (grow > 0 && grow < 1 ? wob : 0)) * (1 - retract);
  const red = Q(T(4), 0, 0.5);
  const mud = Q(T(3), 0, 0.8);
  const dr = blOut(Q(T(2), 0, 0.4)) * (1 - retract); // 对不上口播:刀口偏离节拍刻度
  const fsA = stampFs(stA, 46, 24, 50);
  const ticksA = Array.from({ length: 26 }, (_, i) => i);

  const laneA = laneBox(
    LA.H, 0, BL_RED, aIn * dimA * (1 - exit),
    `translateX(${bf2((1 - aIn) * -60 - exit * 80 + shakeA)}px) scale(${bf4(1 - (0.03 * (1 - dimA)) / 0.5)})`,
    params.beforeX, params.beforeY, "beforeX", "beforeY", "拖我单独挪上轨",
    <>
      {head(LA, zhA, BL_RED, BL_RED_LT, Q(A0, -0.07, 0.4), blOut(Q(A0, 0.05, 0.45)))}
      <div style={{ position: "absolute", left: BL_PL, top: LA.barTop, width: CW, height: 60 }}>
        {ticksA.map((i) => (
          <div key={i} style={{ position: "absolute", top: 0, left: bf2((i * CW) / 25 - (i === 25 ? 2 : 0)), width: 2, height: 12, borderRadius: 1, background: "rgba(255,255,255,0.35)", opacity: bf4(Q(A0, 0.13 + i * 0.02, 0.2)) }} />
        ))}
        <div style={{ position: "absolute", left: 0, top: 20, width: CW, height: 30, borderRadius: 8, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
          <div
            data-fx-role="bar"
            style={{
              position: "absolute", left: 0, top: 0, bottom: 0, width: bf2(fw), borderRadius: 8, overflow: "hidden",
              background: `linear-gradient(90deg, rgba(255,255,255,${bf4(0.85 - 0.35 * mud)}), rgba(255,${Math.round(255 - 165 * red)},${Math.round(255 - 177 * red)},${bf4(0.9 - 0.2 * mud)}))`,
            }}
          >
            {/* 越做越糊涂:斜纹变脏 */}
            <div style={{ position: "absolute", inset: 0, opacity: bf4(mud), background: "repeating-linear-gradient(-45deg, rgba(0,0,0,0.38) 0 6px, rgba(0,0,0,0) 6px 14px)" }} />
            <div style={{ position: "absolute", top: 0, bottom: 0, width: 90, left: bf2(((t * spd * 260) % (CW + 180)) - 90), opacity: bf4((1 - mud) * 0.8), background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.45), rgba(255,255,255,0))" }} />
          </div>
        </div>
        {[
          [0.3, 22],
          [0.62, -18],
        ].map(([base, off], j) => {
          const x = base * CW + off * (1 + 0.25 * Math.sin(t * spd * 5 + j * 2)) * dr;
          return (
            <div key={j} style={{ position: "absolute", top: -2, left: bf2(x), width: 3, height: 58, borderRadius: 2, background: blRgba(BL_RED, 1), boxShadow: "0 0 10px rgba(255,90,78,0.8)", opacity: bf4(dr * (base * CW < fw ? 1 : 0.35)) }} />
          );
        })}
      </div>
      {bTags.length > 0 && chipsEl(LA, CH.chips[0], bTags, [A0, T(2), T(3), T(4)], BL_RED, [42, 7, 5], BL_CROSS, 0.13)}
      {stA && (
        <div
          style={{
            position: "absolute", left: W / 2, top: LA.barTop + 32, padding: `${Math.round(fsA * 0.17)}px ${Math.round(fsA * 0.43)}px`, border: "5px solid", borderRadius: 10,
            fontFamily: '"Helvetica Neue", "PingFang SC", sans-serif', fontWeight: 900, fontSize: fsA, lineHeight: 1, letterSpacing: 3, whiteSpace: "nowrap",
            color: blRgba(BL_RED, 1), borderColor: blRgba(BL_RED, 1), background: bare ? undefined : "rgba(30,8,8,0.82)", transformOrigin: "50% 50%",
            ...stampStyle(T(5), OUT, -9),
          }}
        >
          {stA}
        </div>
      )}
    </>,
  );

  /* ───────── 下轨(现在) ───────── */
  const bIn = laneIn(T(6));
  const barIn = blOut(Q(T(6), 0.2, 0.5));
  const sp = blCl(blSpring(Q(T(7), 0, 0.55)), 0, 1.15); // 同一根条子 → 弹簧拆成 n 段
  const SWd = (CW - BL_GAP * (n - 1)) / n;
  const R0 = T(14) + 0.3 / spd; // 出问题那段单独重做的起点
  const lock = blOut(Q(T(9), 0, 0.5)); // 精准卡点:切口正对刻度,刻度变色
  const nt = n * 5;
  const fsB = stampFs(stB, 30, 18, 36);
  const stBW = blLineW(Array.from(stB), fsB, 3) * 1.08 + 36;
  // 小章放标题右边;标题太长时尽量让开标题第一行,放不下就压在标题上(盖章本来就是盖上去的)
  const tW0 = LB.tFit && LB.tFit.lines[0] ? blLineW(LB.tFit.lines[0], LB.tFit.fs, 1) : 0;
  const stBX = Math.max(BL_PL + stBW / 2, Math.min(W - 20 - stBW / 2, Math.max(W - 100, BL_PL + tW0 + 12 + stBW / 2)));
  const segX = (i: number) => BL_PL + i * (SWd + BL_GAP) + SWd / 2;
  const lp = blOut(Q(T(13), 0.15, 0.25)) * (1 - Q(T(14), 0.45, 0.3));

  const laneB = laneBox(
    LB.H, LA.H + BL_LANE_GAP, pal.main, bIn * (1 - exit), `translateX(${bf2((1 - bIn) * -60 - exit * 80)}px)`,
    params.afterX, params.afterY, "afterX", "afterY", "拖我单独挪下轨",
    <>
      {head(LB, zhB, pal.main, pal.hl, Q(T(6), -0.05, 0.4), blOut(Q(T(6), 0.05, 0.45)))}
      <div style={{ position: "absolute", left: BL_PL, top: LB.barTop, width: CW, height: 60 }}>
        {Array.from({ length: nt + 1 }, (_, i) => {
          const onCut = i % 5 === 0;
          const h = onCut ? 12 + 6 * lock : 12;
          const base = (i * CW) / nt - (i === nt ? 2 : 0);
          const cut = (i / 5) * (SWd + BL_GAP) - BL_GAP / 2 - 1; // 刻度跟着段落切口吸附
          const x = onCut && i > 0 && i < nt ? base + (cut - base) * blCl(sp) : base;
          return (
            <div
              key={i}
              style={{
                position: "absolute", left: bf2(x), top: bf2(12 - h), width: 2, height: bf2(h), borderRadius: 1, opacity: bf4(Q(T(6), 0.2 + i * 0.015, 0.2)),
                background: onCut && lock > 0 ? blRgba(pal.main, bf4(0.35 + 0.65 * lock)) : "rgba(255,255,255,0.3)",
              }}
            />
          );
        })}
        {Array.from({ length: n }, (_, i) => {
          const whole = i * (CW / n);
          const parted = i * (SWd + BL_GAP);
          const left = whole + (parted - whole) * sp;
          const w = CW / n + (SWd - CW / n) * sp;
          const rr = sp > 0.05 ? 8 : 0;
          const radius = n === 1 ? "8px" : i === 0 ? `8px ${rr}px ${rr}px 8px` : i === n - 1 ? `${rr}px 8px 8px ${rr}px` : `${rr}px`;
          // 各段并行开工(错峰);出问题那段闪红 → 清空 → 单独重做
          const p = blOut(Q(T(7), 0.15 + i * 0.22, 2.2 + (i % 2) * 0.4));
          const isR = i === r;
          const empty = isR ? blIO(Q(T(13), 0.2, 0.35)) : 0;
          const redo = isR ? blIO(Q(R0, 0, 0.75)) : 0;
          const fp = isR && t >= T(13) ? 1 - empty + redo : p;
          const isRed = isR && t >= T(13) && t < R0;
          const fullGlow = (!isR || t > T(14) + 1.05 / spd) && fp >= 1 ? 0.55 + 0.2 * Math.sin(t * spd * 4 + i) : 0;
          const focus = !isR ? 1 - 0.45 * Q(T(13), 0, 0.25) * (1 - Q(T(14), 0.95, 0.3)) : 1; // 其余段退后,焦点给出问题那段
          const numCol = isR && t >= T(13) && t < R0 ? blRgba(BL_RED_LT, 1) : isR && t >= R0 && t < T(14) + 1.2 / spd ? blRgba(pal.hl, 1) : dim(0.55, 0.9);
          return (
            <div key={i}>
              <div
                data-fx-role="bar"
                style={{
                  position: "absolute", top: 20, height: 30, left: bf2(left), width: bf2(Math.max(0, w * barIn)), borderRadius: radius, overflow: "hidden",
                  opacity: bf4(barIn), background: `rgba(255,255,255,${bf4(0.08 + 0.14 * (1 - blCl(sp)))})`,
                  boxShadow: isRed ? "0 0 18px rgba(255,90,78,0.7)" : fullGlow ? `0 0 ${bf2(10 * fullGlow)}px ${blRgba(pal.main, bf4(fullGlow * 0.6))}` : undefined,
                  filter: focus < 1 ? `saturate(${bf4(focus)}) brightness(${bf4(0.6 + 0.4 * focus)})` : undefined,
                }}
              >
                <div
                  style={{
                    position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 8, overflow: "hidden", width: `${bf2(blCl(fp) * 100)}%`,
                    background: isRed ? "linear-gradient(90deg,#ff5a4e,#ff8a80)" : `linear-gradient(90deg, ${blRgba(pal.deep, 1)}, ${blRgba(pal.light, 1)})`,
                    opacity: isRed ? bf4(0.7 + 0.3 * Math.abs(Math.sin((t - T(13)) * spd * 12))) : 1,
                  }}
                >
                  <div style={{ position: "absolute", top: 0, bottom: 0, width: 90, left: bf2(((t * spd * 180 + i * 67) % (SWd + 120)) - 90), opacity: fp > 0 && fp < 1 ? 0.7 : 0, background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.45), rgba(255,255,255,0))" }} />
                </div>
              </div>
              <div
                style={{
                  position: "absolute", top: 54, left: bf2(left + SWd / 2), width: 40, marginLeft: -20, textAlign: "center", fontFamily: BL_MONO, fontWeight: 600, fontSize: 14, lineHeight: 1,
                  color: numCol, opacity: bf4(Q(T(7), 0.1 + i * 0.06, 0.3) * (isR && t > T(13) && t < T(14) + 1 / spd ? 1 : 0.8)),
                }}
              >
                #{i + 1}
              </div>
            </div>
          );
        })}
      </div>
      {aTags.length > 0 && chipsEl(LB, CH.chips[1], aTags, [T(8), T(10), T(12), T(14)], pal.main, pal.ink, BL_CHECK, 0.12)}
      <div style={{ position: "absolute", left: bf2(segX(r)), top: LB.barTop - 28, width: 2, height: 44, background: blRgba(pal.main, 1), transformOrigin: "50% 0", transform: `scaleY(${bf4(lp)})`, opacity: bf4(lp) }} />
      {stB && (
        <div
          style={{
            position: "absolute", left: bf2(stBX), top: LB.titleTop + 28, padding: "7px 14px", border: "4px solid", borderRadius: 10,
            fontFamily: '"Helvetica Neue", "PingFang SC", sans-serif', fontWeight: 900, fontSize: fsB, lineHeight: 1, letterSpacing: 3, whiteSpace: "nowrap",
            color: blRgba(pal.main, 1), borderColor: blRgba(pal.main, 1), background: bare ? undefined : blRgba(pal.stampBg, 0.9), transformOrigin: "50% 50%",
            ...stampStyle(T(13), T(14) + 0.45, -6),
          }}
        >
          {stB}
        </div>
      )}
    </>,
  );

  return (
    <div
      className={`hud bal-x hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的左滑淡出负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...anchorFix }}
    >
      {/* 外框按缩放后的版面占位,锚点不随动画漂 */}
      <div style={{ position: "relative", width: W * fit, height: H * fit, flex: "none" }}>
        <div
          data-fx-role="group"
          style={{
            position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "0 0", transform: fit < 1 ? `scale(${bf4(fit)})` : undefined,
            color: "#fff", fontFamily: BL_FONT, WebkitFontSmoothing: "antialiased",
          }}
        >
          {laneA}
          {laneB}
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板/无底板时换成 BeforeAfterLanesPlate(逐帧动画版);其余情况原卡原样 */
function BeforeAfterLanes(props: EffectProps<BeforeAfterLanesParams>) {
  return useEmph() === "plate" ? <BeforeAfterLanesPlate {...props} /> : <BeforeAfterLanesClassic {...props} />;
}

export const beforeAfterLanesDef: EffectDef<BeforeAfterLanesParams> = {
  id: "before-after-lanes",
  vTier: "full",

  name: "BeforeAfterLanes",
  description: "双轨对照 · 上轨一个人扛整条、下轨拆段分工,同一根胶片条演问题和解法",
  tags: ["逐条落位", "聚散飞行"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    beforeEn: "BEFORE",
    beforeZh: "以前的做法",
    afterEn: "AFTER",
    afterZh: "现在的做法",
    beforeTags: "问题一|问题二|问题三|问题四",
    afterTags: "解法一|解法二|解法三|解法四",
    stampBefore: "整条重来",
    stampAfter: "只重做一段",
    segments: 5,
    redoIndex: 3,
    beforeX: 0,
    beforeY: 0,
    afterX: 0,
    afterY: 0,
    times: DEFAULT_TIMES.join("|"),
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
      ],
    },
    { key: "beforeEn", label: "上轨 EN 小标", type: "text" },
    { key: "beforeZh", label: "上轨中文小标", type: "text" },
    { key: "afterEn", label: "下轨 EN 小标", type: "text" },
    { key: "afterZh", label: "下轨中文小标", type: "text" },
    { key: "beforeTags", label: "上轨四个问题(| 分隔)", type: "text" },
    { key: "afterTags", label: "下轨四个解法(| 分隔)", type: "text" },
    { key: "stampBefore", label: "上轨盖章(整条重来那拍)", type: "text" },
    { key: "stampAfter", label: "下轨盖章(只重做那拍)", type: "text" },
    { key: "segments", label: "下轨拆成几段", type: "range", min: 3, max: 6, step: 1, unit: "段" },
    { key: "redoIndex", label: "只重做第几段", type: "range", min: 1, max: 6, step: 1, unit: "" },
    { key: "beforeX", label: "上轨横移(也可直接在画布上拖上轨)", type: "range", min: -900, max: 1400, step: 10, unit: "px" },
    { key: "beforeY", label: "上轨纵移", type: "range", min: -600, max: 600, step: 10, unit: "px" },
    { key: "afterX", label: "下轨横移(也可直接在画布上拖下轨)", type: "range", min: -900, max: 1400, step: 10, unit: "px" },
    { key: "afterY", label: "下轨纵移", type: "range", min: -600, max: 600, step: 10, unit: "px" },
    {
      key: "times",
      label:
        "15 拍卡点(| 分隔):上轨 扛整条/时长靠猜/弹对不上/起雾/闪红/清零重画 · 下轨 出场/切段/工人领段/吸附刻度/弹卡点/上下文框/弹上下文/某段闪红/只重画那段",
      type: "text",
    },
    { key: "accent", label: "强调色(下轨)", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: BeforeAfterLanes,
};

import type { EffectDef, EffectProps } from "../types";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { VecIcon } from "./vecIcons";
import { ACCENT_OPTIONS, ACCENT_SWATCH, ACCENT_VAR, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, THEME_OPTIONS } from "./accent";
import { clamp01, easeOut, secList, spring } from "./libraryKinetic";

export interface TripleVerdictParams {
  theme: "dark" | "light";
  position: "center" | "left";
  /** 顶部来源行(EN 等宽) */
  kicker: string;
  /** 来源行中文小注 */
  kickerZh: string;
  /** 主角名(快、便宜的那个) */
  aName: string;
  /** 对照名 */
  bName: string;
  /** 速度倍数:下限 / 上限(只给一个就只滚到它) */
  speedLo: string;
  speedHi: string;
  /** 成本倍数(滚到它,后面带 +) */
  costHi: string;
  /** 三行底子先铺出来(压暗等着)的秒;0 = 不铺,每行念到才出现 */
  rowsAt: number;
  /** 卡点(相对本卡 start,秒):开跑|下限倍数砸出|滚到上限|成本|成本滚满|能力|≈ 砸下 */
  times: string;
  /** 新动效:三行行名(| 分隔,某段留空 = 不显示那一行) */
  rowNames?: string;
  /** 新动效:数字后的小字(第1行|第2行|第3行) */
  rowSuffix?: string;
  /** 新动效:第1、2行强调色条旁的小注(| 分隔) */
  rowNotes?: string;
  /** 新动效:第3行(接近)主角条停在几成 */
  nearRatio?: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
}

const px = (v: number) => `${v.toFixed(1)}px`;
const COINS = 40;

/**
 * 一行的外壳:左边名目,中间演示,右边大数字。
 * ready = 底子铺出来之后过了几秒(压暗等着),on = 念到这一行之后过了几秒(点亮)。
 * 都没到先占位不显示,整张卡不跳版。
 */
function Row({ ready, on, icon, en, zh, big, children }: { ready: number; on: number; icon: string; en: string; zh: string; big: React.ReactNode; children: React.ReactNode }) {
  const shown = Math.max(ready, on);
  const k = spring(shown, 12, 16);
  const lit = on >= 0 ? 0.4 + 0.6 * clamp01(on / 0.2) : 0.4;
  return (
    <div className="tvd-row" style={{ opacity: clamp01(shown / 0.2) * lit, transform: `translateY(${px((1 - k) * 36)})` }}>
      <div className="tvd-name">
        <span className="tvd-ic"><VecIcon name={icon} size={34} /></span>
        <span className="tvd-en">{en}</span>
        <span data-fx-role="label" className="tvd-zh">{zh}</span>
      </div>
      <div className="tvd-demo">{children}</div>
      <div className="tvd-big">{big}</div>
    </div>
  );
}

/**
 * 三项对比:速度赛跑 / 成本堆币 / 能力对齐,一行一项念到才亮、前面的留着。
 * 让速度倍数、成本倍数、「接近」三个数被看见差距,而不是读出来。
 * 全部按时间轴逐帧算,预览和导出同一时间点画面一致。
 */
function TripleVerdictClassic({ params, playToken }: EffectProps<TripleVerdictParams>) {
  const { position, kicker, kickerZh, aName, bName, speedLo, speedHi, costHi, accent } = params;
  const t = useCardElapsed(params, playToken);
  const [sAt = 0.3, sLo = 0.7, sHi = 1.2, cAt = 1.8, cHi = 2.8, qAt = 3.8, qHi = 5.0] = secList(params.times);
  // 三行底子依次铺出来(间隔 0.25s);没设就不铺,ready 恒为负
  const rowsAt = Number(params.rowsAt) || 0;
  const ready = (i: number) => (rowsAt > 0 ? t - (rowsAt + i * 0.25) : -1);

  // 速度:新方案 0.35s 冲到头;老方案按上限倍数的速度爬,几乎看不出在动
  const S = t - sAt;
  const lo = Number(speedLo) || 0;
  const hi = Number(speedHi) || lo;
  const aRun = easeOut(clamp01(S / 0.35));
  const bRun = S > 0 ? Math.min(0.08, S / (0.35 * Math.max(lo, 1))) : 0;
  const upK = easeOut(clamp01((t - sHi) / 0.6));
  // 数字跟着念:念到下限砸出来,念到上限滚上去
  const speedTxt =
    t < sLo ? "" : lo && hi > lo ? (t < sHi ? `${lo}×` : `${lo}–${Math.round(lo + (hi - lo) * upK)}×`) : `${hi}×`;
  const loPop = t >= sLo && t < sLo + 0.4 ? 1 + 0.5 * Math.exp(-10 * (t - sLo)) : 1;

  // 成本:老方案那边一枚枚铺成长条,新方案只有一枚;数字从 1 滚到上限
  const C = t - cAt;
  const coinK = clamp01(C / Math.max(0.3, cHi - cAt));
  const cost = Number(costHi) || 0;
  const costTxt = C < 0 ? "" : `${Math.max(1, Math.round(cost * easeOut(coinK)))}×${coinK >= 1 ? "+" : ""}`;

  // 能力:两根条一起涨,新方案停在九成多;≈ 在点上砸下
  const Q = t - qAt;
  const qa = easeOut(clamp01(Q / 1.2)) * 0.94;
  const qb = easeOut(clamp01(Q / 1.2));
  const W = t - qHi;
  const approx = W >= 0 ? 1 + 1.2 * Math.exp(-9 * W) : 0;

  return (
    <div
      data-fx-role="group"
      className={`hud tvd hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="tvd-kicker" style={{ opacity: clamp01(t / 0.2) }}>
        <span className="tvd-src">{kicker}</span>
        {kickerZh && <span data-fx-role="label" className="tvd-srczh">{kickerZh}</span>}
      </div>

      <Row ready={ready(0)} on={S} icon="bolt" en="SPEED" zh="速度" big={<span className="tvd-num" style={{ transform: `scale(${loPop.toFixed(3)})` }}>{speedTxt}</span>}>
        <div className="tvd-lane">
          <span className="tvd-who is-a">{aName}</span>
          <span className="tvd-track">
            <i className="tvd-fill is-a" style={{ width: `${(aRun * 100).toFixed(1)}%` }} />
            <i className="tvd-dot is-a" style={{ left: `${(aRun * 100).toFixed(1)}%` }} />
            {aRun >= 1 && S < 0.9 && <i className="tvd-flash" style={{ opacity: 1 - (S - 0.35) / 0.55 }} />}
          </span>
        </div>
        <div className="tvd-lane">
          <span className="tvd-who">{bName}</span>
          <span className="tvd-track">
            <i className="tvd-fill" style={{ width: `${(bRun * 100).toFixed(1)}%` }} />
            <i className="tvd-dot" style={{ left: `${(bRun * 100).toFixed(1)}%` }} />
          </span>
        </div>
      </Row>

      <Row ready={ready(1)} on={C} icon="trend-down" en="COST" zh="成本" big={<span className="tvd-num">{costTxt}</span>}>
        <div className="tvd-lane">
          <span className="tvd-who is-a">{aName}</span>
          <span className="tvd-coins">{C >= 0 && <i className="tvd-coin is-a" />}</span>
        </div>
        <div className="tvd-lane">
          <span className="tvd-who">{bName}</span>
          <span className="tvd-coins">
            {Array.from({ length: COINS }, (_, i) =>
              coinK * COINS > i ? (
                <i key={i} className="tvd-coin" style={{ transform: `translateY(${px((1 - clamp01((coinK * COINS - i) * 0.8)) * -24)})` }} />
              ) : null,
            )}
          </span>
        </div>
      </Row>

      <Row
        ready={ready(2)}
        on={Q}
        icon="target"
        en="QUALITY"
        zh="能力"
        big={W >= 0 ? <span className="tvd-num tvd-approx" style={{ transform: `scale(${approx.toFixed(3)})` }}>≈</span> : null}
      >
        <div className="tvd-lane">
          <span className="tvd-who is-a">{aName}</span>
          <span className="tvd-track"><i className="tvd-fill is-a" style={{ width: `${(qa * 100).toFixed(1)}%` }} /></span>
        </div>
        <div className="tvd-lane">
          <span className="tvd-who">{bName}</span>
          <span className="tvd-track"><i className="tvd-fill is-b" style={{ width: `${(qb * 100).toFixed(1)}%` }} /></span>
        </div>
      </Row>
    </div>
  );
}

/* ───────── 醒目 · 新动效:照隔离参考作品逐拍搬(深色面板,每行上灰下强调色两条同长轨道) ───────── */

const TV_FACE_X = 700; // 横版人脸左缘约 720,左列卡右缘不越过这条线
const TV_MARGIN = 48; // 离画面边至少留的边
const TV_SAFE = 0.96; // 字宽是估算的,留一点余量
const TV_OUTLEN = 0.5; // 最后 0.5 秒下沉淡出
const TV_LAB = 112; // 行名列宽
const TV_VAL = 220; // 右侧数字列宽

// 参考作品的工具函数,原样搬
const tvClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const tvProg = (t: number, a: number, b: number) => (b <= a ? (t >= b ? 1 : 0) : tvClamp((t - a) / (b - a), 0, 1));
const tvOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const tvOutQuint = (p: number) => 1 - Math.pow(1 - p, 5);
const tvInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const tvOutBack = (p: number) => {
  const c = 1.7, c3 = c + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};
const tvLerp = (a: number, b: number, p: number) => a + (b - a) * p;
const tvLogLerp = (a: number, b: number, p: number) => Math.exp(tvLerp(Math.log(a), Math.log(b), p));

/** 估算字宽:中文 1em,西文 asc em,再加字距 */
const tvTw = (s: string, fs: number, asc = 0.58, ls = 0) =>
  Array.from(s).reduce((a, c) => a + (/[⺀-￿]/.test(c) ? fs : asc * fs) + ls, 0);

type TvRgb = [number, number, number];
/** 强调色三档(主 / 亮 / 深);没选色时照参考作品的 #ff8a2a / #ffb15e / #ff7a18 */
function tvAccent(accent: string): { c: TvRgb; hi: TvRgb; lo: TvRgb } {
  if (!accent) return { c: [255, 138, 42], hi: [255, 177, 94], lo: [255, 122, 24] };
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#ff8a2a";
  const n = parseInt(hex.slice(1), 16);
  const c: TvRgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const mix = (d: number, k: number) => c.map((v) => Math.round(v + (d - v) * k)) as TvRgb;
  return { c, hi: mix(255, 0.3), lo: mix(0, 0.08) };
}
const tvRgba = (c: TvRgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** 新动效的通用文案参数默认值(=移植时写死的样子);旧工程没有这些键时照此显示 */
const TV_ROW_NAMES = "速度|成本|能力";
const TV_ROW_SUFFIX = "更快|更便宜|接近";
const TV_ROW_NOTES = "同一任务，只用这么久|同样的活，只花这么多";
/** | 分隔的三段;没给这个键用默认值,给了某段留空就是空 */
const tvSegs = (v: unknown, def: string) => {
  const a = (typeof v === "string" ? v : def).split("|").map((x) => x.trim());
  return [a[0] ?? "", a[1] ?? "", a[2] ?? ""];
};

/** 卡的远端边不越过离画面边 limit 的那条线时,允许的最大宽(左列从左缩放;居中从中心缩放) */
function tvWidthWithin(SW: number, position: string, s: number, ox: number, limit: number) {
  if (position === "left") return (SW - limit - 120 - ox) / s;
  return (2 * (SW / 2 - Math.abs(ox) - limit)) / s;
}
/** 人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:拉大就真变大,拖开后卡宽锁住只平移;出画按真实 scale 算。
 *  横版居中挂在下巴线以下(同参考作品),不碰脸,只管左右不出画。 */
function tvMaxWidth(vertical: boolean, position: string, s: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  const face = position === "left" && !vertical ? SW - TV_FACE_X : TV_MARGIN;
  const fs = position === "left" && !vertical ? 1 : s; // 人脸线按默认大小算
  return Math.min(tvWidthWithin(SW, position, fs, 0, face), tvWidthWithin(SW, position, s, ox, TV_MARGIN));
}

function TripleVerdictPlate({ params, playToken }: EffectProps<TripleVerdictParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色面板底、外投影和面板扫光,靠投影托字;轨道、色条、数字都留着
  const { position, kicker, kickerZh, aName, bName, accent } = params;
  const t0 = useCardElapsed(params, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string; centerOnStage?: boolean };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 下沉淡出;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const t = fin ? Math.min(DUR, t0) : t0;
  const spd = usePlateSpeed(); // 动画速度:times 卡点秒数不动,卡点之后的动作按它加快
  const T_OUT = DUR - TV_OUTLEN / spd;
  const A = tvAccent(accent);
  // 以 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => tvProg(t, a + o / spd, a + (o + d) / spd);

  const [sAt = 0.3, sLo = 0.7, sHi = 1.2, cAt = 1.8, cHi = 2.8, qAt = 3.8, qHi = 5.0] = secList(params.times);
  const rowsAt = Number(params.rowsAt) || 0;
  const lo = Math.max(1, Number(params.speedLo) || 0);
  const hiRaw = Number(params.speedHi) || 0;
  const hasRange = (Number(params.speedLo) || 0) >= 1 && hiRaw > lo;
  const speedTop = hasRange ? hiRaw : Math.max(1, hiRaw || lo); // 只给一个倍数:直接滚到它
  const cost = Math.max(1, Number(params.costHi) || 1);
  const fmtX = (n: number) => (n >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10));
  // 通用化:行名 / 数字后小字 / 条旁小注 / 接近行定格比例都来自参数(默认 = 原来的样子)
  let names = tvSegs(params.rowNames, TV_ROW_NAMES);
  if (!names.some(Boolean)) names = tvSegs(undefined, TV_ROW_NAMES); // 全空等于没填,不让整张卡空掉
  const suffixes = tvSegs(params.rowSuffix, TV_ROW_SUFFIX);
  const notes = tvSegs(params.rowNotes, TV_ROW_NOTES);
  const nearRaw = params.nearRatio == null ? NaN : Number(params.nearRatio);
  const near = Number.isFinite(nearRaw) ? tvClamp(nearRaw, 0.3, 1) : 0.94;
  const shown = [0, 1, 2].filter((i) => names[i]);
  const nRows = shown.length;

  // ── 排版:先定卡宽(安全区),宽的照参考作品一行排开,窄的(左列)把轨道放到行名下面 ──
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const maxW = tvMaxWidth(vertical, position, cardScale, params.offsetX ?? 0) * TV_SAFE;
  const W = Math.round(Math.max(420, Math.min(1120, maxW)));
  const wide = W >= 860;
  const pad = wide ? 40 : 32;
  const inner = W - pad * 2;
  // 行名列:按最长行名放宽(112–200),还放不下再缩字(≥18)
  const LAB_FS = 28;
  const labNat = Math.max(0, ...shown.map((i) => tvTw(names[i], LAB_FS, 0.58, 4)));
  // 数字列:按最宽的「数字 × 小字」放宽(220–300)
  const numNat = (n: string, suf: string) => tvTw(n, 46, 0.6, -1) + 2 + tvTw("×", 28, 0.6) + (suf ? 8 + tvTw(suf, 18, 0.58, 1) : 0);
  const valNeed = Math.max(
    names[0] ? numNat(fmtX(speedTop), suffixes[0]) : 0,
    names[1] ? numNat(fmtX(cost), suffixes[1]) : 0,
    names[2] ? tvTw("≈", 46, 0.6) + (suffixes[2] ? 6 + tvTw(suffixes[2], 34, 0.58) : 0) : 0,
  );
  const valW = Math.round(tvClamp(valNeed + 8, TV_VAL, wide ? 300 : Math.max(TV_VAL, inner * 0.55)));
  const labW = wide ? Math.round(tvClamp(labNat + 24, TV_LAB, 200)) : inner;
  const labRoom = wide ? labW - 16 : inner - valW - 12;
  const labFs = Math.max(18, Math.min(LAB_FS, (LAB_FS * labRoom) / Math.max(1, labNat)));
  const nearFs = suffixes[2] ? tvClamp((34 * (valW - tvTw("≈", 46, 0.6) - 10)) / tvTw(suffixes[2], 34, 0.58), 18, 34) : 34;
  const trackW = wide ? inner - labW - valW - 68 : inner;
  const rowsTop = wide ? 96 : 132;
  const rowStep = wide ? 66 : 112;
  const rowH = wide ? 64 : 104;
  const trackTop = wide ? 13 : 64;
  const H = wide ? rowsTop + rowStep * (nRows - 1) + rowH + 8 : rowsTop + rowStep * (nRows - 1) + rowH + 16;
  // 表头:名字太长先缩名字(最多缩到 0.7),来源行放不下就省略号
  const srcW = Math.max(tvTw(kicker ?? "", 15, 0.6, 2.5), tvTw(kickerZh ?? "", 18));
  const whoNat = 22 + tvTw(aName, 34, 0.62) + 14 + tvTw("VS", 18, 0.62, 2) + 14 + 20 + tvTw(bName, 24, 0.6);
  const srcRoom = wide ? Math.min(srcW, inner * 0.42) : inner;
  const whoK = tvClamp((wide ? inner - srcRoom - 24 : inner) / whoNat, 0.7, 1);
  const srcMax = wide ? Math.max(inner * 0.3, inner - whoNat * whoK - 24) : inner;

  // ── 竖直落位:横版居中挂在下巴线以下(下缘 y≈1042,同参考作品);竖版 still 档挂到下方安全带 ──
  const tier = extra.vTier === "half" || extra.vTier === "full" ? extra.vTier : "still";
  const stageH = vertical ? 1920 : 1080;
  const lowBand = extra.centerOnStage !== true && (vertical ? tier === "still" : position === "center");
  const fitZ = H * cardScale > stageH - 48 ? (stageH - 48) / (H * cardScale) : 1;
  // 横版下巴线(742)只按默认大小算:先定 scale=1 时的下缘,拉大从下缘往上长;顶到画面上边才收住
  const hBottom = Math.max(742, 1042 - H / 2) + H / 2;
  const hTop = Math.max(24 + (H * cardScale * fitZ) / 2, hBottom - (H * cardScale) / 2);
  const anchorTop = lowBand
    ? vertical
      ? Math.max(1100, stageH - 160 - (H * cardScale) / 2)
      : cardScale === 1 ? Math.max(742, stageH - 38 - H / 2) : hTop
    : undefined;

  // ── 面板进 / 出 ──
  const inP = P(0, 0, 0.7);
  const outP = fin ? tvProg(t, T_OUT, DUR) : 0;
  const py = tvLerp(46, 0, tvOutQuint(inP)) + tvLerp(0, 40, tvInOut(outP) * tvInOut(outP));
  const pop = tvOutCubic(P(0, 0, 0.45)) * (1 - tvInOut(outP));
  const psc = tvLerp(0.96, 1, tvOutQuint(inP)) * tvLerp(1, 0.97, tvInOut(outP));
  const edgeK = tvOutCubic(P(0, 0.15, 0.75));
  const sw = ((t * spd * 0.18) % 1.4) / 1.4; // 很慢的一道扫光
  const sheenX = tvLerp(-300, W + 60, sw);
  const head = (at: number) => {
    const p = tvOutCubic(P(0, at, 0.5));
    return { opacity: p, transform: `translateY(${tvLerp(10, 0, p).toFixed(2)}px)` };
  };
  const ruleK = tvOutCubic(P(0, 0.5, 0.8));

  const INK = "#f4f1ec";
  const MUTE = bare ? "rgba(244,241,236,0.88)" : "rgba(244,241,236,0.52)";
  const DIM = bare ? "rgba(244,241,236,0.5)" : "rgba(244,241,236,0.28)";
  const WAIT_HOT = tvRgba(A.hi, 0.7);
  const pulse = 0.75 + 0.25 * Math.sin(t * spd * 6.0);

  /** 行的明暗:暗框先铺 → 念到才亮;当前行左侧竖条,下一行开始就收 */
  const frame = (i: number, startT: number, nextT: number | null) => {
    i = Math.max(0, shown.indexOf(i)); // 只按显示出来的行排先后
    const a0 = rowsAt > 0 ? Math.min(rowsAt + (i * 0.12) / spd, startT) : startT;
    const appear = tvOutCubic(P(a0, 0, 0.5));
    const lit = tvOutCubic(P(startT, 0, 0.35));
    const active = lit * (nextT != null ? 1 - P(nextT, 0, 0.4) : 1);
    const draw = tvInOut(P(startT, 0, 0.55));
    return { appear, lit, active, draw };
  };
  /** 数字落定:放大 1.28 再 0.35s 收回 */
  const numScale = (popT: number) => (popT <= t ? tvLerp(1.28, 1, tvOutCubic(P(popT, 0, 0.35))) : 1);
  /** 条旁小注:放不下就只留逗号后半句,再放不下缩字;没填就不显示 */
  const gapTag = (full: string, w: number, op: number) => {
    if (!full) return null;
    const cut = full.split(/[，,]/);
    const short = cut[cut.length - 1].trim() || full;
    const room = trackW - w - 14 - 4;
    const text = tvTw(full, 18, 0.58, 1) <= room ? full : short;
    const fs = Math.max(15, Math.min(18, (18 * room) / Math.max(1, tvTw(text, 18, 0.58, 1))));
    return { text, op, left: w + 14, fs };
  };

  // ===== 第 1 行 速度:强调色条「缩短」到 1/倍数,原长度留虚线框 =====
  const startOf = [sAt, cAt, qAt];
  const nextOf = (i: number) => {
    const k = shown.indexOf(i);
    return k >= 0 && k < nRows - 1 ? startOf[shown[k + 1]] : null;
  };
  const f1 = frame(0, sAt, nextOf(0));
  const p40 = tvOutQuint(P(sLo, -0.05, 0.4));
  const p200 = hasRange ? tvOutQuint(P(sHi, -0.05, 0.45)) : 0;
  const rr1 = t < sLo - 0.05 / spd ? 1 : p200 > 0 ? tvLogLerp(lo, speedTop, p200) : tvLogLerp(1, hasRange ? lo : speedTop, p40);
  const w1 = Math.max((f1.draw / rr1) * trackW, 10);
  const gapAt1 = hasRange ? sHi : sLo;
  let num1: React.ReactNode = null;
  let sc1 = 1;
  if (t >= sLo) {
    if (!hasRange || t < sHi) {
      num1 = fmtX(hasRange ? lo : speedTop);
      sc1 = numScale(sLo);
    } else {
      num1 = fmtX(tvLogLerp(lo, speedTop, tvOutCubic(P(sHi, 0, 0.35))));
      sc1 = numScale(sHi + 0.3 / spd);
    }
  }

  // ===== 第 2 行 成本:按对数一路数到满 =====
  const f2 = frame(1, cAt, nextOf(1));
  // 数字滚满的时刻 cHi 是卡点(落在这一秒);滚动本身加快 = 开始得更晚、仍在 cHi 滚满
  const cCount0 = Math.min(cAt + 0.5, cHi - 0.05);
  const cCount = cHi - (cHi - cCount0) / spd;
  const cp = tvInOut(tvProg(t, cCount, cHi));
  const cr = tvLogLerp(1, cost, cp);
  const w2 = Math.max((f2.draw / cr) * trackW, 10);
  let num2: React.ReactNode = null;
  let sc2 = 1;
  let op2 = 1;
  if (t >= cCount && t < cHi) {
    num2 = String(Math.max(1, Math.round(cr)));
    op2 = 0.85;
  } else if (t >= cHi) {
    num2 = fmtX(cost);
    sc2 = numScale(cHi);
  }

  // ===== 第 3 行 接近:两条一起长,强调色条晃几下追上,定格在 near(默认 0.94),括号框住小缺口 =====
  const f3 = frame(2, qAt, nextOf(2));
  const grow = tvProg(t, qHi - (qHi - Math.min(qAt + 0.2, qHi - 0.05)) / spd, qHi);
  let chase = grow <= 0 ? 0 : (near * (1 - Math.exp(-3.2 * grow) * Math.cos(5.5 * grow))) / (1 - Math.exp(-3.2) * Math.cos(5.5));
  if (t >= qHi) chase = near;
  chase = tvClamp(chase, 0, 1);
  const w3 = Math.max(chase * trackW, 10);
  const lk = tvOutBack(P(qHi, 0, 0.4));

  const allRows: TvRowProps[] = [
    {
      lab: names[0], f: f1, w: w1, jevOp: f1.lit, ghostOp: f1.lit * tvProg(rr1, 1.2, 4),
      gap: gapTag(notes[0], w1, P(gapAt1, 0.3, 0.4)),
      waitOp: t < sLo ? 1 - f1.lit + f1.lit * (0.55 + 0.35 * Math.sin(t * spd * 5)) : 0,
      waitHot: f1.lit > 0.5 && t < sLo,
      num: num1, suffix: suffixes[0], numSc: sc1, numOp: 1,
    },
    {
      lab: names[1], f: f2, w: w2, jevOp: f2.lit, ghostOp: f2.lit * tvProg(cr, 1.2, 4),
      gap: gapTag(notes[1], w2, P(cHi, 0.2, 0.4)),
      waitOp: t < cCount ? 1 - f2.lit + f2.lit * (0.55 + 0.35 * Math.sin(t * spd * 5)) : 0,
      waitHot: f2.lit > 0.5 && t < cCount,
      num: num2, suffix: t >= cHi ? suffixes[1] : "", numSc: sc2, numOp: op2,
    },
    {
      lab: names[2], f: f3, w: w3, jevOp: f3.lit * (chase > 0.01 ? 1 : 0), ghostOp: 0, gap: null,
      waitOp: t < qHi ? (f3.lit > 0 ? 0.6 + 0.4 * Math.sin(t * spd * 5) : 1 - f3.lit) : 0,
      waitHot: f3.lit > 0.5 && t < qHi,
      num: t >= qHi ? "≈" : null, approx: true, suffix: suffixes[2], numSc: t >= qHi ? numScale(qHi) : 1, numOp: 1,
      bracket: { left: w3 + 4, width: Math.max(trackW - w3 + 8, 12), op: tvClamp(lk, 0, 1), sy: tvClamp(lk, 0, 1.2) },
    },
  ];
  const rows = shown.map((i) => allRows[i]);

  return (
    <div
      className={`hud tvd-plate hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的下沉淡出负责
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1,
        ...(anchorTop != null ? { top: anchorTop } : {}),
      }}
    >
      <div style={{ width: W, height: H, transform: fitZ < 1 ? `scale(${fitZ.toFixed(4)})` : undefined }}>
        <div
          data-fx-role="group"
          style={{
            position: "relative", width: W, height: H, borderRadius: 22, overflow: "hidden",
            fontFamily: 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)', color: INK,
            opacity: pop, visibility: pop <= 0.001 ? "hidden" : "visible",
            transform: `translateY(${py.toFixed(2)}px) scale(${psc.toFixed(4)})`,
            filter: bare ? BARE_SHADOW : undefined,
          }}
        >
          {!bare && (
            <>
              <div
                style={{
                  position: "absolute", inset: 0, borderRadius: 22,
                  background: "linear-gradient(180deg, rgba(22,20,19,0.86), rgba(12,11,11,0.92))",
                  boxShadow: "0 24px 60px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.07)",
                }}
              />
              <div
                style={{
                  position: "absolute", top: 0, bottom: 0, left: sheenX, width: 260,
                  background: `linear-gradient(90deg, ${tvRgba(A.hi, 0)}, ${tvRgba(A.hi, 0.07)}, ${tvRgba(A.hi, 0)})`,
                }}
              />
            </>
          )}
          <div
            style={{
              position: "absolute", left: 0, top: 0, height: 2, width: "100%", transform: `scaleX(${edgeK.toFixed(4)})`,
              background: `linear-gradient(90deg, ${tvRgba(A.c, 0)}, ${tvRgba(A.c, 1)} 30%, ${tvRgba(A.hi, 1)} 50%, ${tvRgba(A.c, 1)} 70%, ${tvRgba(A.c, 0)})`,
            }}
          />

          {/* 表头:主角 VS 对照 · 来源 */}
          <div
            style={
              wide
                ? { position: "absolute", left: pad, right: pad, top: 24, height: 44, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24 }
                : { position: "absolute", left: pad, right: pad, top: 66, height: 44, display: "flex", alignItems: "center" }
            }
          >
            <div style={{ display: "flex", alignItems: "baseline", gap: 14 * whoK, whiteSpace: "nowrap", minWidth: 0 }}>
              <span style={{ fontSize: 34 * whoK, fontWeight: 800, letterSpacing: 0.5, color: INK, display: "flex", alignItems: "center", gap: 10, ...head(0.25) }}>
                <i style={{ display: "inline-block", width: 12, height: 12, borderRadius: 3, background: tvRgba(A.c, 1), boxShadow: `0 0 12px ${tvRgba(A.c, 0.8)}` }} />
                {aName}
              </span>
              <span style={{ fontSize: 18 * whoK, fontWeight: 600, color: MUTE, letterSpacing: 2, ...head(0.38) }}>VS</span>
              <span style={{ fontSize: 24 * whoK, fontWeight: 600, color: bare ? "#e2e4e8" : "#c9cbd0", display: "flex", alignItems: "center", gap: 8, ...head(0.48) }}>
                <i style={{ display: "inline-block", width: 12, height: 12, borderRadius: 3, background: "#8c8f96" }} />
                {bName}
              </span>
            </div>
            {wide && <TvSrc kicker={kicker} kickerZh={kickerZh} max={srcMax} align="right" mute={MUTE} bare={bare} style={head(0.6)} />}
          </div>
          {!wide && (
            <div style={{ position: "absolute", left: pad, top: 20 }}>
              <TvSrc kicker={kicker} kickerZh={kickerZh} max={srcMax} align="left" mute={MUTE} bare={bare} style={head(0.6)} />
            </div>
          )}
          <div
            style={{
              position: "absolute", left: pad, right: pad, top: wide ? 80 : 120, height: 1,
              background: "rgba(255,255,255,0.1)", transformOrigin: "0 50%", transform: `scaleX(${ruleK.toFixed(4)})`,
            }}
          />

          {rows.map((r, i) => (
            <TvRow key={i} {...r} top={rowsTop + i * rowStep} pad={pad} inner={inner} rowH={rowH} wide={wide} trackW={trackW}
              trackTop={trackTop} labW={labW} labFs={labFs} valW={valW} nearFs={nearFs} t={t} pulse={pulse} A={A} ink={INK} mute={MUTE} dim={DIM} waitHotColor={WAIT_HOT} bare={bare} />
          ))}
        </div>
      </div>
    </div>
  );
}

function TvSrc({ kicker, kickerZh, max, align, mute, bare, style }: { kicker: string; kickerZh: string; max: number; align: "left" | "right"; mute: string; bare: boolean; style: React.CSSProperties }) {
  const clip: React.CSSProperties = { maxWidth: max, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
  return (
    <div style={{ textAlign: align, lineHeight: 1.25, flex: "none", ...style }}>
      {kicker && <div style={{ fontFamily: '"SF Mono", Menlo, monospace', fontSize: 15, letterSpacing: 2.5, color: mute, ...clip }}>{kicker}</div>}
      {kickerZh && <div data-fx-role="label" style={{ fontSize: 18, color: bare ? "rgba(244,241,236,0.9)" : "rgba(244,241,236,0.7)", ...clip }}>{kickerZh}</div>}
    </div>
  );
}

interface TvRowProps {
  lab: string;
  f: { appear: number; lit: number; active: number; draw: number };
  w: number;
  jevOp: number;
  ghostOp: number;
  gap: { text: string; op: number; left: number; fs: number } | null;
  waitOp: number;
  waitHot: boolean;
  num: React.ReactNode;
  suffix?: string;
  approx?: boolean;
  numSc: number;
  numOp: number;
  bracket?: { left: number; width: number; op: number; sy: number };
}

function TvRow(p: TvRowProps & {
  top: number; pad: number; inner: number; rowH: number; wide: boolean; trackW: number; trackTop: number;
  labW: number; labFs: number; valW: number; nearFs: number; t: number; pulse: number;
  A: { c: TvRgb; hi: TvRgb; lo: TvRgb }; ink: string; mute: string; dim: string; waitHotColor: string; bare: boolean;
}) {
  const { f, A, trackW } = p;
  const stripe = (top: number): React.CSSProperties => ({ position: "absolute", left: 0, top, width: trackW, height: 13, borderRadius: 7, background: "rgba(255,255,255,0.07)" });
  return (
    <div
      style={{
        position: "absolute", left: p.pad, top: p.top, width: p.inner, height: p.rowH,
        opacity: f.appear * tvLerp(0.32, 1, f.lit), transform: `translateY(${tvLerp(14, 0, f.appear).toFixed(2)}px)`,
      }}
    >
      <div
        style={{
          position: "absolute", left: -p.pad, top: 10, width: 4, height: p.rowH - 20, borderRadius: "0 3px 3px 0",
          background: tvRgba(A.c, 1), opacity: f.active, transform: `scaleY(${f.active.toFixed(3)})`,
        }}
      />
      <div data-fx-role="label" style={{ position: "absolute", left: 0, top: 12, fontSize: p.labFs, lineHeight: "40px", fontWeight: 700, letterSpacing: (4 * p.labFs) / 28, color: f.lit > 0.5 ? p.ink : p.mute, whiteSpace: "nowrap", maxWidth: p.wide ? p.labW - 8 : p.inner - p.valW - 8, overflow: "hidden", textOverflow: "ellipsis" }}>
        {p.lab}
      </div>
      <div style={{ position: "absolute", left: p.wide ? p.labW : 0, top: p.trackTop, width: trackW, height: 40 }}>
        <div style={stripe(0)} />
        <div style={stripe(21)} />
        <div
          style={{
            position: "absolute", left: 0, top: 0, width: trackW, height: 13, borderRadius: 7, transformOrigin: "0 50%",
            background: "linear-gradient(90deg, #6f727a, #9a9da4)", transform: `scaleX(${Math.max(f.draw, 0.0001).toFixed(4)})`,
          }}
        />
        <div style={{ position: "absolute", left: 0, top: 21, width: trackW, height: 13, borderRadius: 7, boxSizing: "border-box", border: `1px dashed ${tvRgba(A.c, 0.45)}`, opacity: p.ghostOp }} />
        <div
          style={{
            position: "absolute", left: 0, top: 21, width: p.w, height: 13, borderRadius: 7, opacity: p.jevOp,
            background: `linear-gradient(90deg, ${tvRgba(A.lo, 1)}, ${tvRgba(A.hi, 1)})`, boxShadow: `0 0 14px ${tvRgba(A.c, 0.55)}`,
          }}
        />
        <div
          style={{
            position: "absolute", left: p.w - 13, top: 21, width: 13, height: 13, borderRadius: "50%", opacity: p.jevOp * p.pulse,
            background: "#fff3e4", boxShadow: `0 0 10px 3px ${tvRgba(A.hi, 0.9)}`,
          }}
        />
        {p.gap && (
          <div style={{ position: "absolute", left: p.gap.left, top: 21 + 6.5 - p.gap.fs * 0.65, fontSize: p.gap.fs, lineHeight: 1.3, fontWeight: 600, letterSpacing: 1, color: tvRgba(A.hi, 0.9), whiteSpace: "nowrap", opacity: p.gap.op }}>
            {p.gap.text}
          </div>
        )}
        {p.bracket && (
          <div
            style={{
              position: "absolute", left: p.bracket.left, top: 2, height: 30, width: p.bracket.width, boxSizing: "border-box",
              border: `2px solid ${tvRgba(A.c, 1)}`, borderLeft: "none", borderRadius: "0 6px 6px 0",
              opacity: p.bracket.op, transform: `scaleY(${p.bracket.sy.toFixed(3)})`,
            }}
          />
        )}
      </div>
      <div style={{ position: "absolute", right: 0, top: 0, width: p.valW, height: 64, textAlign: "right", whiteSpace: "nowrap" }}>
        <span style={{ position: "absolute", right: 0, top: 0, lineHeight: "64px", fontSize: 30, fontWeight: 700, letterSpacing: 6, color: p.waitHot ? p.waitHotColor : p.dim, opacity: p.waitOp }}>···</span>
        {p.num != null && (
          <span
            style={{
              display: "inline-block", fontSize: 46, fontWeight: 800, color: tvRgba(A.c, 1), letterSpacing: -1, lineHeight: "64px",
              fontVariantNumeric: "tabular-nums", textShadow: `0 0 22px ${tvRgba(A.c, 0.35)}`, transformOrigin: "100% 60%",
              transform: `scale(${p.numSc.toFixed(4)})`, opacity: p.numOp,
            }}
          >
            {p.num}
            {p.approx ? (
              p.suffix && <em style={{ fontStyle: "normal", fontSize: p.nearFs, fontWeight: 800, color: tvRgba(A.c, 1), marginLeft: 6 }}>{p.suffix}</em>
            ) : (
              <>
                <small style={{ fontSize: 28, fontWeight: 700, marginLeft: 2 }}>×</small>
                {p.suffix && <em style={{ fontStyle: "normal", fontSize: 18, fontWeight: 600, color: p.bare ? "rgba(244,241,236,0.9)" : "rgba(244,241,236,0.75)", marginLeft: 8, letterSpacing: 1 }}>{p.suffix}</em>}
              </>
            )}
          </span>
        )}
      </div>
    </div>
  );
}

/** 醒目=垫底板 / 新动效·无底板时换成 TripleVerdictPlate(逐帧照搬参考作品);其余情况原卡原样 */
function TripleVerdict(props: EffectProps<TripleVerdictParams>) {
  return useEmph() === "plate" ? <TripleVerdictPlate {...props} /> : <TripleVerdictClassic {...props} />;
}

export const tripleVerdictDef: EffectDef<TripleVerdictParams> = {
  id: "triple-verdict",
  addedAt: "2026-09-30",
  vTier: "still",

  name: "TripleVerdict",
  description: "三项对比 · 速度赛跑 / 成本堆币 / 能力对齐,念到才亮,倍数差距看得见",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    kicker: "SOURCE · 官方评测",
    kickerZh: "同一批任务",
    aName: "新方案",
    bName: "老方案",
    speedLo: "10",
    speedHi: "50",
    costHi: "100",
    rowsAt: 0,
    times: "0.3|0.7|1.2|1.8|2.8|3.8|5.0",
    rowNames: TV_ROW_NAMES,
    rowSuffix: TV_ROW_SUFFIX,
    rowNotes: TV_ROW_NOTES,
    nearRatio: 0.94,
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
        { label: "左列", value: "left" },
      ],
    },
    { key: "kicker", label: "来源行(EN)", type: "text" },
    { key: "kickerZh", label: "来源行中文小注", type: "text" },
    { key: "aName", label: "主角名", type: "text" },
    { key: "bName", label: "对照名", type: "text" },
    { key: "speedLo", label: "速度倍数 · 下限", type: "text" },
    { key: "speedHi", label: "速度倍数 · 上限", type: "text" },
    { key: "costHi", label: "成本倍数", type: "text" },
    { key: "rowsAt", label: "三行底子先铺出来的秒(0 = 念到才出现)", type: "range", min: 0, max: 20, step: 0.05, unit: "s" },
    { key: "times", label: "卡点秒:开跑|下限倍数|滚到上限|成本|成本滚满|能力|≈ 砸下(| 分隔)", type: "text" },
    { key: "rowNames", label: "精修版 · 三行行名(| 分隔,某段留空就不显示那一行)", type: "text" },
    { key: "rowSuffix", label: "精修版 · 数字后的小字(第1行|第2行|第3行,留空不显示)", type: "text" },
    { key: "rowNotes", label: "精修版 · 第1、2行色条旁的小注(| 分隔,留空不显示)", type: "text" },
    { key: "nearRatio", label: "精修版 · 第3行主角条停在几成(越接近 1 差距越小)", type: "range", min: 0.5, max: 1, step: 0.01 },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: TripleVerdict,
};

import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "./types";
import { useEnter, useProgress } from "./useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "./styles/emph";
import { useCardElapsed, usePlateSpeed } from "./hud/useTimelineTime";
import { stageSize, useStageRatio } from "../stage";
import {
  ACCENT_OPTIONS,
  ACCENT_SWATCH,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  GLASS_CONTROLS,
  GLASS_DEFAULTS,
  glassClass,
  glassVars,
  REFLOW_CONTROL,
  lockFit,
} from "./hud/accent";

export interface CompareSplitParams {
  theme: "dark" | "light";
  side: "left" | "right";
  title: string;
  aLabel: string;
  aValue: number;
  bLabel: string;
  bValue: number;
  suffix: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
  note?: string; // 精修版:标题下的说明小字,留空不显示
  ratioTag?: "auto" | "off"; // 精修版:两数可比时自动标「×倍数」
}

function Row({
  variant,
  label,
  value,
  frac,
  suffix,
  progress,
  delay,
}: {
  variant: "a" | "b";
  label: string;
  value: number;
  frac: number;
  suffix: string;
  progress: number;
  delay: number;
}) {
  return (
    <div className="cp-row" data-variant={variant}>
      <div data-fx-role="reading" className="cp-head">
        <span className="cp-label" data-small-text="label">{label}</span>
        <span className="cp-num">
          {Math.round(value * progress).toLocaleString("en-US")}
          {suffix}
        </span>
      </div>
      <div className="cp-track">
        <div
          data-fx-role="bar" className="cp-fill"
          style={{ ["--cp-frac" as string]: frac, transitionDelay: `${delay}ms` }}
        />
      </div>
    </div>
  );
}

function CompareSplitClassic({ params, playToken }: EffectProps<CompareSplitParams>) {
  const { side, title, aLabel, aValue, bLabel, bValue, suffix, accent } = params;
  const entered = useEnter(playToken);
  const progress = useProgress(1100, playToken);
  const max = Math.max(aValue, bValue, 1);

  return (
    <div
      className={`hud ${glassClass(params.glass)} cp hud-anchor hud-anchor--${side} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      <div data-fx-role="group" className="cp-card hud-glass">
        <div className="hud-kicker">{title}</div>
        <Row
          variant="a"
          label={aLabel}
          value={aValue}
          frac={aValue / max}
          suffix={suffix}
          progress={progress}
          delay={140}
        />
        <div className="cp-vs hud-fade">VS</div>
        <Row
          variant="b"
          label={bLabel}
          value={bValue}
          frac={bValue / max}
          suffix={suffix}
          progress={progress}
          delay={320}
        />
      </div>
    </div>
  );
}

/* ── 精修版「前后对比」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   深色圆角底板从外侧弹入 → 标题上浮、强调色短条拉出 → 强调项柱子带弹性长高、数字从 0 滚到目标(落定轻跳)
   → VS 旋转弹出 → 对照项灰柱长高 → 虚线把矮柱的高度横拉到高柱上,弹出「×倍数」。
   停留:高柱(强调项)上扫光、底板里强调色光晕呼吸。退场:各元素错开 0.04–0.12s 缩回、底板往外淡出。
   左列 = 对照项(B),右列 = 强调项(A),从前到后读。柱高严格按两数比例;倍数由两数自动算,不可比时不显示。
   参考作品写死的「同一项指标」小字改成可选参数 note(默认空)。全部画面是 t 的纯函数;只用行内样式 */
const CP_W = 384; // 参考作品底板宽
const CP_H = 624; // 参考作品底板高(单行标题、单行名称)
const CP_HMAX = 300; // 高柱高度
const CP_BAR = 112; // 柱宽
const CP_OUT = 0.5; // 最后 0.5s 收走
const CP_FACE_X = 700; // 横版人脸线:左卡右缘 / 右卡左缘(对称)不越过
const CP_MARGIN = 48; // 竖版左右留边 / 不出画留边
const CP_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

const cpClamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const cpProg = (t: number, a: number, d: number) => (t <= a ? 0 : t >= a + d ? 1 : cpClamp((t - a) / d)); // 先比端点:没有 __end 时不出 NaN
const cpOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const cpOutExpo = (p: number) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p));
const cpLerp = (a: number, b: number, p: number) => a + (b - a) * p;
/** 阻尼弹簧 0→1(带过冲),原样搬 */
function cpSpring(t: number, a: number, dur: number, bounce?: number) {
  const p = (t - a) / dur;
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  const k = bounce == null ? 1 : bounce;
  return 1 - Math.exp(-6 * p) * Math.cos(p * Math.PI * (2.2 + k));
}

/* ── 长内容排版:先换行(最多两行、自然断开),两行放不下再缩字号,有下限 ── */
const cpGlyph = (ch: string) => (/[⺀-￿]/.test(ch) ? 1 : ch === " " ? 0.3 : /[A-Z]/.test(ch) ? 0.68 : 0.56);
const cpTextW = (s: string, fs: number, ls: number) => Array.from(s).reduce((w, ch) => w + (cpGlyph(ch) + ls) * fs, 0);
const CP_NO_HEAD = /[，。、！？：；,.!?:;）)」』》”’·…%]/; // 不放行首
function cpSplit2(s: string): [string, string] | null {
  const cs = Array.from(s);
  const w = cs.map(cpGlyph);
  const total = w.reduce((a, b) => a + b, 0);
  let best = -1;
  let bestCost = Infinity;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    if (/[A-Za-z0-9]/.test(cs[i - 1]) && /[A-Za-z0-9]/.test(cs[i])) continue;
    if (CP_NO_HEAD.test(cs[i])) continue;
    const cost = Math.max(acc, total - acc) * (cs[i - 1] === " " || cs[i] === " " ? 0.97 : 1);
    if (cost < bestCost) {
      bestCost = cost;
      best = i;
    }
  }
  return best < 0 ? null : [cs.slice(0, best).join("").trim(), cs.slice(best).join("").trim()];
}
type CpFit = { fs: number; lines: string[] };
/** 单行原字号 → 单行微缩到 oneMin → 两行(原字号往下缩到 min) → min 字号硬截两行 */
function cpFit(s: string, maxW: number, base: number, oneMin: number, min: number, ls: number): CpFit {
  if (!s) return { fs: base, lines: [] };
  for (let fs = base; fs >= oneMin; fs--) if (cpTextW(s, fs, ls) <= maxW) return { fs, lines: [s] };
  const two = cpSplit2(s);
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(cpTextW(two[0], fs, ls), cpTextW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  for (let fs = oneMin - 1; fs >= min; fs--) if (cpTextW(s, fs, ls) <= maxW) return { fs, lines: [s] };
  return { fs: min, lines: two ?? [s] };
}

/** 数字显示:4 位以内照参考作品不加千分位,5 位起加;小数位跟目标值走(最多 2 位) */
function cpDecimals(v: number) {
  const m = String(v).match(/\.(\d+)/);
  return m ? Math.min(2, m[1].length) : 0;
}
function cpFormat(v: number, dec: number) {
  const fixed = v.toFixed(dec);
  return Math.abs(v) >= 10000 ? Number(fixed).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) : fixed;
}
/** 粗体等宽数字的估算宽(字距 -1px)+ 后缀(半号字) */
const cpNumW = (num: string, suffix: string, fs: number) =>
  Array.from(num).reduce((w, ch) => w + (/[0-9]/.test(ch) ? 0.62 : 0.32) * fs - 1, 0) + (suffix ? 4 + cpTextW(suffix, fs * 0.5, 0) : 0);
/** 倍数:大 ÷ 小;有一边 ≤0 或几乎相等(<1.1 倍)就不可比、不显示 */
function cpRatio(a: number, b: number) {
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  if (!(lo > 0) || !Number.isFinite(hi / lo) || hi / lo < 1.1) return "";
  const r = hi / lo;
  return `×${r >= 10 ? Math.round(r) : Number(r.toFixed(1))}`;
}

/** 强调色 → rgb;「达成绿」用参考作品的薄荷绿 */
function cpAccentRgb(accent: string): [number, number, number] {
  const hex = accent === "green" ? "#46F0B4" : /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#5fa0fa";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const cpMix = (c: [number, number, number], to: number, k: number) => c.map((v) => Math.round(v + (to - v) * k)).join(",");

/** 卡的远端边不越过离画面边 limit 的线时允许的最大宽(照 TermCard.tWidthWithin) */
function cpWidthWithin(SW: number, side: string, scale: number, ox: number, limit: number) {
  const s = Math.max(0.2, scale);
  // 左锚点从左缘缩放:右缘 = 120+ox+W·s;右锚点根元素从右缘缩放:左缘 = SW−120+ox−W·s
  return side === "right" ? (SW - 120 + ox - limit) / s : (SW - limit - 120 - ox) / s;
}

function CompareSplitPlate({ params, playToken }: EffectProps<CompareSplitParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板和底板里的光晕;柱子、底线、VS 章、倍数章是内容保留
  const { side, title, aLabel, bLabel, suffix, accent } = params;
  const aValue = Number(params.aValue) || 0;
  const bValue = Number(params.bValue) || 0;
  const note = params.note ?? "";
  const tp = params as CompareSplitParams & { __t?: number; __start?: number; __end?: number; scale?: number; __scale?: number; vTier?: string };
  const tRaw = useCardElapsed(tp, playToken);
  const spd = usePlateSpeed(); // 动画速度:此卡没有卡点参数,动作用「卡内时间 × 速度」;退场按真实结束时刻对齐
  const ratio: string = useStageRatio();
  const { w: SW, h: SH } = stageSize(ratio);
  const vertical = ratio === "v";
  const right = side === "right";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  // t 是「按 1 倍速计的卡内时间」:真实时间 × spd,封顶在 D×spd(= 真实结束时刻),所以退场仍恰好在结束时刻完成
  const t = Math.max(0, Math.min(D, tRaw) * spd);
  const OUT = D * spd - CP_OUT;

  // ── 排版:默认 384 宽;内容长先加宽到安全区,再换行、缩字号 ──
  const s = Math.max(0.2, (Number(tp.scale) || 1) * (Number(tp.__scale) || 1));
  const ox = params.offsetX ?? 0;
  // 躲脸只按默认大小、默认位置算;不出画按真实大小、偏移算
  const faceLimit = vertical ? CP_MARGIN : SW - CP_FACE_X;
  // 锁住版式(默认):版面按没拖动时的宽算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const limAt = (x: number) => Math.min(cpWidthWithin(SW, side, vertical ? s : 1, 0, faceLimit), cpWidthWithin(SW, side, s, x, CP_MARGIN));
  const limR = limAt(ox);
  const lim0 = limAt(0);
  const maxW = params.reflowOnDrag ? limR : lim0;
  const decA = cpDecimals(aValue);
  const decB = cpDecimals(bValue);
  const strA = cpFormat(aValue, decA);
  const strB = cpFormat(bValue, decB);
  const colNeed = Math.max(cpNumW(strA, suffix, 60), cpNumW(strB, suffix, 40), cpTextW(aLabel, 22, 0), cpTextW(bLabel, 22, 0));
  const W = Math.round(Math.max(300, Math.min(maxW, Math.max(CP_W, 2 * colNeed + 32, cpTextW(title, 34, 0.12) + 72))));
  const cxB = 98 + (W - CP_W) / 4; // 左列(对照项)中心;默认 98,和参考作品一致
  const cxA = W - cxB; // 右列(强调项)中心;默认 286
  const colW = Math.min(2 * (cxB - 8), W - 2 * cxB - 12);
  const ti = cpFit(title, W - 72, 34, 30, 26, 0.12);
  const no = cpFit(note, W - 96 - 36, 18, 18, 18, 0.1);
  const numFs = (str: string, base: number) => {
    let fs = base;
    while (fs > 30 && cpNumW(str, suffix, fs) > colW) fs--;
    return fs;
  };
  const fsA = numFs(strA, 60);
  const fsB = Math.min(numFs(strB, 40), fsA); // 对照项字永远不比强调项大
  const laA = cpFit(aLabel, colW, 22, 20, 18, 0);
  const laB = cpFit(bLabel, colW, 22, 20, 18, 0);
  const tiH = ti.lines.length * ti.fs * 1.2;
  const dyTitle = Math.round(tiH - 34 * 1.2); // 标题多一行 / 没有标题,下面整体挪
  const dy = dyTitle + (no.lines.length > 1 ? 22 : 0); // 说明小字折成两行再往下挪
  const labLines = Math.max(laA.lines.length, laB.lines.length, 1);
  const labFs = Math.min(laA.fs, laB.fs);
  const H = Math.round(CP_H + dy + (labLines - 1) * labFs * 1.2);
  const BASE = 520 + dy;
  const max = Math.max(aValue, bValue, 1);
  const hA = Math.max(aValue > 0 ? 6 : 0, (CP_HMAX * Math.max(0, aValue)) / max);
  const hB = Math.max(bValue > 0 ? 6 : 0, (CP_HMAX * Math.max(0, bValue)) / max);
  const ratioTxt = params.ratioTag === "off" ? "" : cpRatio(aValue, bValue);
  const tallA = hA >= hB;

  // 纵向:横版竖直居中;竖版半让档从 y96 挂(人像从 y700 起);放不下先整体缩(躲人像只按默认大小)
  const vTop = vertical && tp.vTier === "half";
  const room = SH - 2 * CP_MARGIN;
  const fitZ = Math.min(1, vTop ? (700 - 96 - 8) / H : 1, (vTop ? SH - 96 - CP_MARGIN : room) / (H * s), lockFit(params.reflowOnDrag, limR, lim0, W));

  // ── 时间轴(照搬 renderAt) ──
  const fin = Number.isFinite(D);
  const exitK = (delay: number) => {
    if (!fin) return 0;
    const q = cpProg(t, OUT + delay, 0.3);
    return q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;
  };
  const dir = right ? 1 : -1; // 往外的方向
  const pin = cpSpring(t, 0, 0.75, 0.2);
  const exP = exitK(0.12);
  const pOp = cpClamp(t / 0.25) * (1 - exP);
  const pX = dir * (cpLerp(60, 0, pin) + exP * 40);
  const pS = cpLerp(0.94, 1, pin) - exP * 0.04;
  const breathe = 0.75 + 0.25 * Math.sin(t * 2.4);
  const glowOp = cpClamp((t - 0.6) / 0.6) * breathe;

  const tiK = cpOutExpo(cpProg(t, 0.12, 0.5));
  const tk = 1 - exitK(0);
  const tickK = cpOutExpo(cpProg(t, 0.28, 0.5));
  const su = cpOutCubic(cpProg(t, 0.38, 0.4));
  const baseK = cpOutExpo(cpProg(t, 0.3, 0.7));

  // 强调项 A:先长
  const ga = cpSpring(t, 0.45, 1.05, 0.0);
  const cntA = cpOutCubic(cpProg(t, 0.45, 1.0));
  const exA = exitK(0.04);
  const na = cpOutExpo(cpProg(t, 0.45, 0.4));
  const pop = Math.exp(-Math.pow((t - 1.48) / 0.09, 2)) * 0.08; // 数字落定那一下轻跳
  const la = cpOutCubic(cpProg(t, 0.55, 0.4));
  // 高柱扫光:停留期每 1.1s 一道
  const sh = (((t - 1.5) % 1.1) + 1.1) % 1.1;
  const shOn = t > 1.5 && t < OUT + 0.1 ? 1 : 0;
  // VS 旋转弹出
  const v = cpSpring(t, 0.9, 0.55, 0.6);
  const exV = exitK(0.1);
  // 对照项 B
  const gb = cpSpring(t, 1.1, 0.9, 0.0);
  const cntB = cpOutCubic(cpProg(t, 1.1, 0.8));
  const exB = exitK(0.08);
  const nb = cpOutExpo(cpProg(t, 1.1, 0.4));
  const lb = cpOutCubic(cpProg(t, 1.2, 0.4));
  // 参考虚线:矮柱的高度横拉到高柱上 → 倍数弹出
  const rl = cpOutExpo(cpProg(t, 2.0, 0.55));
  const exR = exitK(0);
  const m = cpSpring(t, 2.3, 0.55, 0.6);

  const acc = cpAccentRgb(accent);
  const accLight = `rgb(${cpMix(acc, 255, 0.45)})`;
  const accMid = `rgb(${cpMix(acc, 0, 0.1)})`;
  const accDark = `rgb(${cpMix(acc, 0, 0.32)})`;
  const accA = (a: number) => `rgba(${acc.join(",")},${a})`;

  const abs: CSSProperties = { position: "absolute" };
  const hTall = Math.max(hA, hB);
  const hShort = Math.min(hA, hB);
  const refY = BASE - hShort - 1;
  const cxTall = tallA ? cxA : cxB;
  // 倍数章放高柱上、虚线上方;太挤(两柱差不多高)就放虚线下方
  const multTop = refY - 81 >= BASE - hTall + 8 ? refY - 81 : refY + 13;
  const numCount = (target: number, k: number, dec: number) => cpFormat(target * k, dec);
  const lineBlock = (f: CpFit, style: CSSProperties) =>
    f.lines.length ? (
      <div style={{ ...abs, fontSize: f.fs, lineHeight: 1.2, whiteSpace: "nowrap", ...style }}>
        {f.lines.map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </div>
    ) : null;
  const num = (str: string, fs: number) => (
    <>
      {str}
      {suffix && <span style={{ fontSize: fs * 0.5, marginLeft: 4, letterSpacing: 0, fontWeight: 700 }}>{suffix}</span>}
    </>
  );

  return (
    <div
      className={`hud cpx hud-anchor hud-anchor--${side} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的动作负责
      // 右锚点从右边缘缩放(纵向保持中心),拉大往左长、不往右冒出画;竖版半让档由 hud.css 改成从上沿起
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, transformOrigin: right ? "right center" : undefined }}
    >
      <div style={{ width: W * fitZ, height: H * fitZ, position: "relative" }}>
        <div
          style={{
            ...abs, left: 0, top: 0, width: W, height: H, fontFamily: CP_FONT, color: "#fff",
            transformOrigin: "0 0", transform: fitZ < 1 ? `scale(${fitZ.toFixed(4)})` : undefined,
          }}
        >
          <div
            data-fx-role="group"
            style={{
              ...abs, left: 0, top: 0, width: W, height: H, opacity: pOp,
              transformOrigin: right ? "100% 50%" : "0% 50%",
              transform: `translateX(${pX.toFixed(2)}px) scale(${pS.toFixed(4)})`,
              filter: bare ? BARE_SHADOW : undefined,
            }}
          >
            {!bare && (
              <div
                style={{
                  ...abs, left: 0, top: 0, width: W, height: H, borderRadius: 28, overflow: "hidden",
                  background: "linear-gradient(160deg, rgba(22,26,34,.90), rgba(10,12,18,.86))",
                  boxShadow: "0 30px 70px rgba(0,0,0,.35), inset 0 0 0 1px rgba(255,255,255,.08)",
                }}
              >
                <div
                  style={{
                    ...abs, left: cxA - 136, top: 120 + dy, width: 320, height: 420, borderRadius: "50%", opacity: glowOp,
                    background: `radial-gradient(closest-side, ${accA(0.22)}, ${accA(0)})`,
                  }}
                />
              </div>
            )}
            {lineBlock(ti, {
              left: 36, top: 38, fontWeight: 700, letterSpacing: "0.12em",
              opacity: tiK * tk, transform: `translateY(${(cpLerp(18, 0, tiK) - exitK(0) * 10).toFixed(2)}px)`,
            })}
            <div
              style={{
                ...abs, left: 36, top: 88 + dyTitle, width: 44, height: 4, borderRadius: 2,
                background: `rgb(${acc.join(",")})`, transformOrigin: "0 50%", opacity: tk, transform: `scaleX(${tickK.toFixed(4)})`,
              }}
            />
            {lineBlock(no, {
              left: 96, top: 80 + dyTitle, letterSpacing: "0.1em",
              color: bare ? "rgba(255,255,255,.88)" : "rgba(255,255,255,.5)",
              opacity: su * tk, transform: `translateX(${cpLerp(-10, 0, su).toFixed(2)}px)`,
            })}
            <div
              style={{
                ...abs, left: 28, top: BASE, width: W - 56, height: 2, background: "rgba(255,255,255,.18)",
                transformOrigin: "0 50%", opacity: tk, transform: `scaleX(${baseK.toFixed(4)})`,
              }}
            />
            {/* 对照项柱(左) */}
            <div
              style={{
                ...abs, left: cxB - CP_BAR / 2, top: BASE - hB, width: CP_BAR, height: hB, borderRadius: "14px 14px 4px 4px",
                transformOrigin: "50% 100%", overflow: "hidden", opacity: 1 - exB,
                transform: `scaleY(${(Math.max(0, gb) * (1 - exB)).toFixed(4)})`,
                background: bare
                  ? "linear-gradient(180deg,rgba(255,255,255,.62),rgba(255,255,255,.36))"
                  : "linear-gradient(180deg,rgba(255,255,255,.34),rgba(255,255,255,.16))",
              }}
            />
            {/* 强调项柱(右) */}
            <div
              style={{
                ...abs, left: cxA - CP_BAR / 2, top: BASE - hA, width: CP_BAR, height: hA, borderRadius: "14px 14px 4px 4px",
                transformOrigin: "50% 100%", overflow: "hidden", opacity: 1 - exA,
                transform: `scaleY(${(Math.max(0, ga) * (1 - exA)).toFixed(4)})`,
                background: `linear-gradient(180deg,${accLight} 0%,${accMid} 55%,${accDark} 100%)`,
                boxShadow: `0 0 36px ${accA(0.35)}`,
              }}
            >
              {tallA && (
                <div
                  style={{
                    ...abs, left: -80, top: 0, width: 60, height: "100%",
                    background: "linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.55),rgba(255,255,255,0))",
                    transform: `translateX(${((sh / 0.6) * 260).toFixed(2)}px) skewX(-18deg)`, opacity: shOn * (sh < 0.6 ? 1 : 0),
                  }}
                />
              )}
            </div>
            {ratioTxt && (
              <>
                <div
                  style={{
                    ...abs, left: cxB - CP_BAR / 2, top: refY, width: cxA - cxB + CP_BAR, height: 0, borderTop: "2px dashed rgba(255,255,255,.5)",
                    transformOrigin: tallA ? "0 50%" : "100% 50%", opacity: 1 - exR, transform: `scaleX(${(rl * (1 - exR)).toFixed(4)})`,
                  }}
                />
                <div
                  style={{
                    ...abs, left: cxTall, top: multTop, height: 34, minWidth: 72, padding: "0 12px", boxSizing: "border-box",
                    borderRadius: 17, background: "#0E1117", color: accLight, fontSize: 19, fontWeight: 800,
                    display: "flex", alignItems: "center", justifyContent: "center", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap",
                    opacity: cpClamp((t - 2.3) / 0.12) * (1 - exR),
                    transform: `translateX(-50%) scale(${(Math.max(0, m) * (1 - exR * 0.5)).toFixed(4)})`,
                  }}
                >
                  {ratioTxt}
                </div>
              </>
            )}
            <div
              style={{
                ...abs, left: cxB, top: BASE - hB * gb * (1 - exB) - (56 * fsB) / 40, fontSize: fsB, lineHeight: 1.2, fontWeight: 800,
                fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", letterSpacing: -1,
                color: bare ? "rgba(255,255,255,.92)" : "rgba(255,255,255,.72)",
                opacity: nb * (1 - exB), transform: `translateX(-50%) translateY(${(exB * 16).toFixed(2)}px)`,
              }}
            >
              {num(numCount(bValue, cntB, decB), fsB)}
            </div>
            <div
              style={{
                ...abs, left: cxA, top: BASE - hA * ga * (1 - exA) - (78 * fsA) / 60, fontSize: fsA, lineHeight: 1.2, fontWeight: 800,
                fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", letterSpacing: -1,
                textShadow: `0 2px 18px ${accA(0.45)}`,
                opacity: na * (1 - exA), transform: `translateX(-50%) scale(${(1 + pop).toFixed(4)}) translateY(${(exA * 16).toFixed(2)}px)`,
              }}
            >
              {num(numCount(aValue, cntA, decA), fsA)}
            </div>
            <div
              style={{
                ...abs, left: W / 2 - 26, top: BASE - 74, width: 48, height: 48, borderRadius: "50%", background: "#0E1117",
                boxShadow: "0 0 0 2px rgba(255,255,255,.22)", fontSize: 18, fontWeight: 800, fontStyle: "italic",
                display: "flex", alignItems: "center", justifyContent: "center",
                opacity: cpClamp((t - 0.9) / 0.12) * (1 - exV),
                transform: `scale(${(Math.max(0, v) * (1 - exV * 0.6)).toFixed(4)}) rotate(${cpLerp(-25, 0, cpClamp(v)).toFixed(2)}deg)`,
              }}
            >
              VS
            </div>
            {lineBlock({ fs: labFs, lines: laB.lines }, {
              left: cxB, top: BASE + 16, fontWeight: 600, textAlign: "center",
              color: bare ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.62)",
              opacity: lb * (1 - exB), transform: `translateX(-50%) translateY(${cpLerp(10, 0, lb).toFixed(2)}px)`,
            })}
            {lineBlock({ fs: labFs, lines: laA.lines }, {
              left: cxA, top: BASE + 16, fontWeight: 600, textAlign: "center", color: accLight,
              opacity: la * (1 - exA), transform: `translateX(-50%) translateY(${cpLerp(10, 0, la).toFixed(2)}px)`,
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 外壳:开了「醒目 · 垫底板 / 精修·无底板」走照搬版,否则原卡一点不变 */
function CompareSplit(props: EffectProps<CompareSplitParams>) {
  return useEmph() === "plate" ? <CompareSplitPlate {...props} /> : <CompareSplitClassic {...props} />;
}


export const compareSplitDef: EffectDef<CompareSplitParams> = {
  id: "compare-split",
  name: "CompareSplit",
  description: "左右对比卡 · 双项条形对照",
  tags: ["对撞并置", "滚动计数", "生长描画"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    side: "right",
    title: "前后对比",
    aLabel: "用了之后",
    aValue: 8600,
    bLabel: "用之前",
    bValue: 3200,
    suffix: "",
    accent: "blue",
    note: "",
    ratioTag: "auto",
    ...GLASS_DEFAULTS,
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "side",
      label: "落位",
      type: "select",
      options: [
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
      ],
    },
    { key: "title", label: "标题", type: "text" },
    { key: "aLabel", label: "A 名称(强调项)", type: "text" },
    { key: "aValue", label: "A 数值", type: "range", min: 0, max: 10000, step: 100 },
    { key: "bLabel", label: "B 名称(对照项)", type: "text" },
    { key: "bValue", label: "B 数值", type: "range", min: 0, max: 10000, step: 100 },
    { key: "suffix", label: "后缀单位", type: "text" },
    { key: "accent", label: "强调色(优胜项)", type: "select", options: ACCENT_OPTIONS },
    { key: "note", label: "说明小字(精修版)", type: "text" },
    {
      key: "ratioTag",
      label: "倍数标记(精修版)",
      type: "select",
      options: [
        { label: "自动(两数可比时显示)", value: "auto" },
        { label: "不显示", value: "off" },
      ],
    },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: CompareSplit,
};

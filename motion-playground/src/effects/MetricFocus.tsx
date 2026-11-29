import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "./types";
import { useCountUp, useEnter } from "./useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "./styles/emph";
import { useStageRatio } from "../stage";
import { useCardElapsed, usePlateSpeed } from "./hud/useTimelineTime";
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
} from "./hud/accent";

export interface MetricFocusParams {
  theme: "dark" | "light";
  side: "left" | "right";
  kicker: string;
  value: number;
  decimals: number;
  suffix: string;
  caption: string;
  duration: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
}

function MetricFocusClassic({ params, playToken }: EffectProps<MetricFocusParams>) {
  const { side, kicker, value, decimals, suffix, caption, duration, accent } = params;
  const entered = useEnter(playToken);
  const current = useCountUp(value, duration, playToken);

  const display = current.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <div
      className={`hud ${glassClass(params.glass)} mf hud-anchor hud-anchor--${side} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      <div data-fx-role="group" className="mf-card hud-glass">
        <div className="hud-kicker" data-small-text="kicker">{kicker}</div>
        <div data-fx-role="reading" className="mf-value">
          <span>{display}</span>
          {suffix && <span className="mf-suffix">{suffix}</span>}
        </div>
        <div className="mf-bar" />
        {caption && (
          <div className="mf-caption hud-fade" style={{ transitionDelay: "260ms" }} data-small-text="caption">
            {caption}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── 垫底板版「核心数字」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   深色圆角卡 0~0.5s 从左往右划开(带 30px 位移),左侧强调色竖条同步从上往下长出;
   眉题上浮淡入;大数字是真里程表:每一位独立竖条滚动,低位转满一圈高位才进一格,按转速加动态模糊,
   四次方缓出、滚动时长(duration 参数,参考作品 1.6s)定格;高位还是 0 时淡掉;
   单位 0.25s 起回弹放大出场,定格瞬间再弹一下;下方进度条同步增长(单位是 % 且 ≤100 时按百分比,否则走滚动进度),
   定格时端点放一圈光环、0.3s 后一道光扫过;说明文字 0.85s 起从左往右擦出;
   卡里一团强调色暖光缓慢漂移(呼吸层)。有终点时最后 0.5s:内容先左移淡出,底板随后从右向左收走。
   全部画面是 t 的纯函数;只用行内样式,不依赖 hud.css */
const MF_FONT = 'var(--hud-font, -apple-system, "SF Pro Display", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const MF_EXIT = 0.5; // 最后 0.5 秒收走
const MF_SAFE = 0.96; // 字宽是估算的,留一点余量
const MF_W = 588; // 参考作品卡宽
const MF_FACE_W = 1920 - 120 - 1220; // 横版左右锚点:卡宽不越过人脸线(左锚右缘 ≤ x700 / 右锚左缘 ≥ x1220)
const MF_MARGIN = 48; // 出画底线:离画面边 48
const MF_PAD_L = 52;
const MF_PAD_R = 44;

const mfCl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mfSeg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : mfCl((t - a) / (b - a))); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const mfOCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const mfOQuart = (p: number) => 1 - Math.pow(1 - p, 4);
const mfOExpo = (p: number) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p));
const mfICubic = (p: number) => p * p * p;
const mfOBack = (p: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};
const mfFix = (x: number) => Math.round(x * 1e6) / 1e6;
const f2 = (x: number) => +x.toFixed(2);
const f4 = (x: number) => +x.toFixed(4);

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限(和 NumberBeats 同一套) ── */
const mfIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const mfIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 估算字宽(em):全角 1,箭头 1,大写/数字 0.66,小写 0.56,空格 0.3,其余 0.4 */
const mfEm = (c: string) =>
  mfIsWide(c) || c === "→" ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4;
const mfLineW = (cs: string[], fs: number, ls: number) => cs.reduce((w, c) => w + mfEm(c) * fs + ls, 0);
const mfTrim = (cs: string[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
function mfSplit2(cs: string[]): [string[], string[]] | null {
  const w = cs.map(mfEm);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    const cost = Math.max(acc, total - acc) * (/[，。、！？：；,.!?:;]/.test(a) ? 0.75 : a === " " || b === " " ? 0.9 : 1); // 标点后断开优先,少拆词
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (mfIsWord(a) && mfIsWord(b)) continue;
    if (/[，。、！？：；,.!?:;）)」』》]/.test(b)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [mfTrim(cs.slice(0, pick.at)), mfTrim(cs.slice(pick.at))] : null;
}
function mfGreedy(cs: string[], fs: number, ls: number, maxW: number) {
  const units: string[][] = [];
  cs.forEach((c, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && mfIsWord(cs[i - 1]) && mfIsWord(c)) last.push(c);
    else units.push([c]);
  });
  const lines: string[][] = [];
  let cur: string[] = [];
  units.forEach((u) => {
    if (cur.length && mfLineW([...cur, ...u], fs, ls) > maxW && (u.length > 1 ? mfLineW(u, fs, ls) <= maxW : true)) {
      lines.push(mfTrim(cur));
      cur = u[0] === " " ? [] : [...u];
    } else cur.push(...u);
  });
  if (cur.length) lines.push(mfTrim(cur));
  return lines.filter((l) => l.length);
}
/** 字号与断行:单行 oneMax→oneMin → 两行 twoMax→min → min 字号多行兜底 */
function mfFit(text: string, maxW: number, oneMax: number, oneMin: number, twoMax: number, min: number, lsEm: number) {
  const cs = mfTrim(Array.from(text));
  if (!cs.length) return { fs: oneMax, lines: [] as string[][] };
  for (let fs = oneMax; fs >= oneMin; fs--) if (mfLineW(cs, fs, fs * lsEm) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? mfSplit2(cs) : null;
  if (two)
    for (let fs = twoMax; fs >= min; fs--)
      if (Math.max(mfLineW(two[0], fs, fs * lsEm), mfLineW(two[1], fs, fs * lsEm)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: mfGreedy(cs, min, min * lsEm, maxW) };
}

/** 强调色 → rgb(每帧插值用)。橙色照参考作品用暖黄 #F6B93B */
function mfAccentRgb(accent: string): [number, number, number] {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#F6B93B";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mfRgba = (c: [number, number, number], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** 里程表各位:places 从高到低(10^q),最低位连续转,高位在低位 9→0 那一下才进一格 */
function mfColumns(v: number, places: number[], unit: number) {
  v = mfFix(v);
  const low = places[places.length - 1];
  return places.map((q) => {
    if (q === low) return mfFix(v / unit);
    const Q = Math.pow(10, q);
    const r = mfFix(v - Math.floor(v / Q + 1e-9) * Q);
    return mfFix(Math.floor(v / Q + 1e-9) + (r > Q - unit ? (r - (Q - unit)) / unit : 0));
  });
}

function MetricFocusPlate({ params, playToken }: EffectProps<MetricFocusParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色卡身(底色/描边/投影)和卡里的暖光;强调色竖条、数字、进度条照留,说明灰字调亮
  const { side, kicker, value, decimals, suffix, caption, duration, accent } = params;
  const t0 = useCardElapsed(params as MetricFocusParams & { __start?: number; __t?: number }, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string; centerOnStage?: boolean };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const spd = usePlateSpeed(); // 动画速度:无卡点参数,动作用卡内时间 t*spd,退场按真实结束时刻
  const OUT0 = DUR - MF_EXIT / spd;
  const tr = Math.max(0, Math.min(DUR, t0)); // 真实流逝秒数(只给退场用)
  const t = tr * spd;
  const acc = mfAccentRgb(accent);
  const accCss = ACCENT_VAR[accent] ?? mfRgba(acc, 1);
  const ROLL = mfCl((Number(duration) || 1600) / 1000, 0.4, 3);

  // ── 数字:按参数的数值 / 小数位排出各位;千分位逗号同原卡 ──
  const dec = Math.round(mfCl(Number(decimals) || 0, 0, 2));
  const target = Math.max(0, Number(value) || 0);
  const unit = Math.pow(10, -dec);
  const intLen = Math.floor(mfFix(target)).toString().length;
  const places: number[] = [];
  for (let q = intLen - 1; q >= -dec; q--) places.push(q);
  const commas = Math.floor((intLen - 1) / 3);
  const numEm = places.length * 0.6 + (dec > 0 ? 0.26 : 0) + commas * 0.26;
  const suf = String(suffix ?? "").trim();
  const sufEm = suf ? (Array.from(suf).reduce((w, c) => w + mfEm(c), 0) * 76 + 10) / 168 : 0;
  const isPct = /[%％]/.test(suf) && target <= 100;

  // ── 版面尺寸:躲脸约束只按默认大小、默认位置(scale=1、offset=0)算;不出画按真实 scale / offset 算 ──
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const onStage = extra.centerOnStage === true; // 「换卡居中」交给 hud.css 的中心缩放
  const pos = onStage ? "center" : side === "right" ? "right" : "left";
  const vHalf = vertical && extra.vTier === "half"; // 竖版半让档:卡从 y96 往下挂(hud.css),躲脸只用到 y700
  const frameAt = (x: number) =>
    pos === "left" ? (SW - MF_MARGIN - 120 - x) / s : pos === "right" ? (SW - 120 + x - MF_MARGIN) / s : (SW - 2 * MF_MARGIN - 2 * Math.abs(x)) / s;
  const frameW = frameAt(ox);
  const faceW = vertical || onStage ? Infinity : MF_FACE_W;
  // 锁住版式(默认):卡宽、字号按没拖动时算,拖到哪样子都不变,出画只靠下面 fit 整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const W = Math.round(Math.max(360, Math.min(MF_W, faceW, params.reflowOnDrag ? frameW : frameAt(0))));
  const cw = W - MF_PAD_L - MF_PAD_R;

  // 大数字字号:整串(各位 + 小数点 + 逗号 + 单位)摆进内容宽,参考作品 168
  const numFs = Math.max(72, Math.min(168, Math.floor((cw * MF_SAFE) / Math.max(0.1, numEm + sufEm))));
  const k = numFs / 168;
  const sufFs = 76 * k;
  const kick = mfFit(String(kicker ?? ""), cw * MF_SAFE - 22, 24, 24, 24, 18, 0.18);
  const cap = mfFit(String(caption ?? ""), cw * MF_SAFE, 26, 26, 26, 18, 0);
  const kickH = kick.lines.length * kick.fs * 1.4;
  const numTop = 40 + (kickH > 0 ? kickH + 10 : 0);
  const barTop = numTop + numFs + 22 * k;
  const capTop = barTop + 8 + 26;
  const capH = cap.lines.length * cap.fs * 1.3;
  const H = Math.round(cap.lines.length ? capTop + capH + 30 : barTop + 8 + 34);
  // 高度上限:竖版半让区(y96–700)按 scale=1 躲脸;出画按真实 scale(半让档放大快出下边时整块上移,见 vTop)
  const faceH = vHalf ? 700 - 96 : Infinity;
  const frameH = vHalf ? (SH - 2 * MF_MARGIN) / s : (SH - 2 * MF_MARGIN - 2 * Math.abs(oy)) / s;
  const fit = Math.min(1, Math.min(faceH, frameH) / H, frameW / W);
  // 竖版半让档挂在 y96、从上沿往下放大;放大后底边快出画(离底 48)就整块上移(scale=1 时恒为 96)
  const vTop = Math.round(Math.min(96, SH - MF_MARGIN - oy - H * fit * s));
  const anchorFix: CSSProperties = onStage
    ? {}
    : vHalf
      ? { top: vTop, transformOrigin: pos === "right" ? "100% 0" : "0 0" }
      : pos === "right"
        ? { transformOrigin: "100% 50%" } // 右锚从右边缘缩放:拉大只往左长
        : {};

  // ── 时间 ──
  const fin = Number.isFinite(DUR);
  const open = mfOExpo(mfSeg(t, 0, 0.5));
  const out = fin ? mfICubic(mfSeg(tr, OUT0 + 0.12 / spd, DUR)) : 0; // 底板收走
  const outC = fin ? mfICubic(mfSeg(tr, OUT0, DUR - 0.1 / spd)) : 0; // 内容先走
  const clipR = (1 - open) * 100 + out * 100;
  const rail = mfOCubic(mfSeg(t, 0.05, 0.45));
  const glowTf = `translate(${f2(Math.sin(t * 1.3) * 26)}px,${f2(Math.cos(t * 1.1) * 18)}px)`;
  const glowOp = 0.75 + 0.25 * Math.sin(t * 2.1);
  const eb = mfOCubic(mfSeg(t, 0.12, 0.55));

  const valueAt = (tt: number) => target * mfOQuart(mfSeg(tt, 0, ROLL));
  const v = valueAt(t);
  const dt = 1 / 120;
  const a = mfColumns(v, places, unit);
  const b = mfColumns(valueAt(Math.min(t + dt, ROLL)), places, unit);
  const low = places.length - 1;
  const nIn = mfOCubic(mfSeg(t, 0.08, 0.45));
  const pop = mfSeg(t, ROLL - 0.05, ROLL + 0.4);
  const popS = pop <= 0 || pop >= 1 ? 1 : 1 + 0.16 * Math.sin(Math.PI * pop) * (1 - pop * 0.4);
  const pctIn = mfOBack(mfSeg(t, 0.25, 0.75));

  const w = isPct ? mfCl(v / 100) : target > 0 ? mfCl(v / target) : mfOQuart(mfSeg(t, 0, ROLL));
  const barIn = mfOCubic(mfSeg(t, 0.2, 0.55));
  const rp = mfSeg(t, ROLL, ROLL + 0.7);
  const sp = mfSeg(t, ROLL + 0.3, ROLL + 1.15);
  const fillPx = cw * w;
  const cp = mfOCubic(mfSeg(t, 0.85, 1.55));

  // 各位竖条 + 小数点 + 千分位逗号
  const numCells: ReactNode[] = [];
  places.forEach((q, i) => {
    const speed = Math.abs(b[i] - a[i]) / dt;
    const [capB, sc] = i === low ? [4, 0.0028] : i === low - 1 ? [3, 0.012] : [2.2, 0.012];
    const blur = Math.min(capB, speed * sc) * k;
    const m = ((a[i] % 10) + 10) % 10;
    const op = q >= 1 ? mfCl(a[i]) : 1; // 高位还是 0 的时候淡掉,避免出现「07.3」
    numCells.push(
      <div key={`c${q}`} style={{ position: "relative", width: "0.6em", height: "1em", overflow: "hidden", opacity: op < 1 ? f4(op) : undefined }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: "100%", transform: `translateY(${f4(-m)}em)`, filter: blur > 0.05 ? `blur(${f2(blur)}px)` : undefined }}>
          {Array.from({ length: 11 }, (_, n) => (
            <span key={n} style={{ display: "block", height: "1em", lineHeight: "1em", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
              {n % 10}
            </span>
          ))}
        </div>
      </div>,
    );
    if (q >= 3 && q % 3 === 0)
      numCells.push(<div key={`k${q}`} style={{ width: "0.26em", height: "1em", lineHeight: "1em", textAlign: "center", opacity: op < 1 ? f4(op) : undefined }}>,</div>);
    if (q === 0 && dec > 0) numCells.push(<div key="dot" style={{ width: "0.26em", height: "1em", lineHeight: "1em", textAlign: "center" }}>.</div>);
  });

  const subA = bare ? 0.9 : 0.72;

  return (
    <div
      className={`hud mfx hud-anchor hud-anchor--${side}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: accCss, ...offsetVars(params), opacity: 1, ...anchorFix }}
    >
      {/* 外框按缩放后的版面占位,锚点不随动画漂 */}
      <div style={{ position: "relative", width: W * fit, height: H * fit, flex: "none" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "0 0", transform: fit < 1 ? `scale(${f4(fit)})` : undefined }}>
          <div
            data-fx-role="group"
            style={{
              position: "absolute", inset: 0, color: "#fff", fontFamily: MF_FONT, WebkitFontSmoothing: "antialiased",
              clipPath: bare
                ? clipR > 0.01 ? `inset(-60px ${f2(clipR)}% -60px -60px)` : "none"
                : `inset(0 ${f2(clipR)}% 0 0 round 22px)`,
              transform: `translateX(${f2(-(1 - open) * 30 - out * 24)}px)`,
            }}
          >
            {!bare && (
              <div
                style={{
                  position: "absolute", inset: 0, borderRadius: 22, overflow: "hidden",
                  background: "linear-gradient(155deg, rgba(24,24,28,0.84) 0%, rgba(14,14,17,0.78) 100%)",
                  boxShadow: "0 24px 60px rgba(0,0,0,0.28), inset 0 0 0 1px rgba(255,255,255,0.08)",
                }}
              >
                <div
                  style={{
                    position: "absolute", left: -120, top: -160, width: 520, height: 420, borderRadius: "50%", pointerEvents: "none",
                    background: `radial-gradient(closest-side, ${mfRgba(acc, 0.3)}, ${mfRgba(acc, 0)})`, transform: glowTf, opacity: f4(glowOp),
                  }}
                />
                <div style={{ position: "absolute", left: 0, top: 0, width: 6, height: "100%", background: accCss, transformOrigin: "50% 0", transform: `scaleY(${f4(rail)})` }} />
              </div>
            )}
            {bare && (
              <div style={{ position: "absolute", left: 0, top: 0, width: 6, height: "100%", borderRadius: 3, background: accCss, transformOrigin: "50% 0", transform: `scaleY(${f4(rail)})`, filter: BARE_SHADOW }} />
            )}
            <div
              style={{
                position: "absolute", inset: 0, filter: bare ? BARE_SHADOW : undefined,
                opacity: f4(1 - outC), transform: `translateX(${f2(-outC * 36)}px)`,
              }}
            >
              {kick.lines.length > 0 && (
                <div
                  style={{
                    position: "absolute", left: MF_PAD_L, top: 40, width: cw, display: "flex", alignItems: "center", gap: 12,
                    fontSize: kick.fs, fontWeight: 600, letterSpacing: "0.18em", lineHeight: 1.4, color: accCss,
                    opacity: f4(eb), transform: `translateY(${f2((1 - eb) * 14)}px)`,
                  }}
                >
                  <i style={{ display: "block", flex: "none", width: 10, height: 10, borderRadius: "50%", background: accCss }} />
                  <span style={{ whiteSpace: "pre" }}>{kick.lines.map((l) => l.join("")).join("\n")}</span>
                </div>
              )}
              <div
                data-fx-role="reading"
                style={{
                  position: "absolute", left: MF_PAD_L, top: numTop, display: "flex", alignItems: "flex-end", height: numFs,
                  fontSize: numFs, fontWeight: 700, lineHeight: 1, letterSpacing: "-0.02em", color: "#fff", whiteSpace: "nowrap",
                  opacity: f4(nIn), transform: `translateY(${f2((1 - nIn) * 22)}px)`,
                }}
              >
                {numCells}
                {suf && (
                  <div
                    style={{
                      marginLeft: 10 * k, marginBottom: 18 * k, fontSize: sufFs, fontWeight: 600, lineHeight: 1, color: accCss, letterSpacing: 0,
                      transformOrigin: "0 100%", transform: `scale(${f4(popS * pctIn)})`, opacity: f4(mfCl(pctIn * 1.5)),
                    }}
                  >
                    {suf}
                  </div>
                )}
              </div>
              {/* 进度条:刻度 + 填充(扫光)+ 端点 + 定格光环 */}
              <div style={{ position: "absolute", left: MF_PAD_L, top: barTop, width: cw, height: 8, borderRadius: 4, background: "rgba(255,255,255,0.12)", opacity: f4(barIn) }}>
                {[25, 50, 75].map((x) => (
                  <div key={x} style={{ position: "absolute", top: -5, left: `${x}%`, width: 2, height: 18, background: "rgba(255,255,255,0.18)" }} />
                ))}
                <div
                  style={{
                    position: "absolute", left: 0, top: 0, height: "100%", width: `${f4(w * 100)}%`, borderRadius: 4, overflow: "hidden",
                    background: `linear-gradient(90deg, ${mfRgba(acc, 0.55)}, ${mfRgba(acc, 1)})`,
                  }}
                >
                  {sp > 0 && sp < 1 && (
                    <div
                      style={{
                        position: "absolute", top: 0, width: 90, height: "100%", left: f2(-90 + mfOCubic(sp) * (fillPx + 90)),
                        background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.75), rgba(255,255,255,0))",
                      }}
                    />
                  )}
                </div>
                {rp > 0 && rp < 1 && (
                  <div
                    style={{
                      position: "absolute", top: "50%", left: `${f4(w * 100)}%`, width: 18, height: 18, margin: "-9px 0 0 -9px", borderRadius: "50%",
                      boxSizing: "border-box", border: `2px solid ${accCss}`, opacity: f4((1 - rp) * 0.9), transform: `scale(${f4(1 + mfOCubic(rp) * 2.6)})`,
                    }}
                  />
                )}
                <div
                  style={{
                    position: "absolute", top: "50%", left: `${f4(w * 100)}%`, width: 18, height: 18, margin: "-9px 0 0 -9px", borderRadius: "50%",
                    background: "#fff", boxShadow: `0 0 0 4px ${mfRgba(acc, 0.55)}, 0 0 18px ${mfRgba(acc, 0.9)}`,
                  }}
                />
              </div>
              {cap.lines.length > 0 && (
                <div
                  style={{
                    position: "absolute", left: MF_PAD_L, top: capTop, width: cw + 20, fontSize: cap.fs, fontWeight: 500, lineHeight: 1.3,
                    color: `rgba(255,255,255,${subA})`, whiteSpace: "pre",
                    clipPath: `inset(-10px ${f2((1 - cp) * 100)}% -10px 0)`, transform: `translateX(${f2((1 - cp) * -10)}px)`,
                  }}
                >
                  {cap.lines.map((line, li) => (
                    <div key={li}>
                      {line.map((c, j) => (c === "→" ? <span key={j} style={{ color: accCss }}>{c}</span> : c))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板/无底板时换成 MetricFocusPlate(逐帧动画版);其余情况原卡原样 */
function MetricFocus(props: EffectProps<MetricFocusParams>) {
  return useEmph() === "plate" ? <MetricFocusPlate {...props} /> : <MetricFocusClassic {...props} />;
}

export const metricFocusDef: EffectDef<MetricFocusParams> = {
  id: "metric-focus",
  vTier: "half",
  name: "MetricFocus",
  description: "核心数字动效 · 数字滚动聚焦",
  tags: ["滚动计数"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    side: "left",
    kicker: "核心数字",
    value: 92.4,
    decimals: 1,
    suffix: "%",
    caption: "大数字滚动定格,一行小字说明它为什么重要。",
    duration: 1600,
    accent: "blue",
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
    { key: "kicker", label: "小标签", type: "text" },
    { key: "value", label: "数值", type: "range", min: 0, max: 10000, step: 0.1 },
    { key: "decimals", label: "小数位", type: "range", min: 0, max: 2, step: 1 },
    { key: "suffix", label: "后缀单位", type: "text" },
    { key: "caption", label: "说明文字", type: "text" },
    { key: "duration", label: "滚动时长", type: "range", min: 400, max: 3000, step: 100, unit: "ms" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: MetricFocus,
};

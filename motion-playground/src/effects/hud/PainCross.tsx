import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { cloneElement, Children } from "react";
import type { CSSProperties, ReactElement, ReactNode } from "react";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import {
  ACCENT_OPTIONS,
  ACCENT_SWATCH,
  ACCENT_VAR,
  GLASS_CONTROLS,
  GLASS_DEFAULTS,
  glassClass,
  glassVars,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface PainCrossParams {
  theme: "dark" | "light";
  position: "left" | "center" | "right";
  /** 眉题(英文等宽) */
  kicker: string;
  /** 眉题中文小注 */
  kickerZh: string;
  /** 痛点,一行一条:文字|图标名 */
  pains: string;
  /** 每条痛点出现秒(| 分隔,踩台词开口) */
  times: string;
  /** 大红 ✗ 划下来的秒(等痛点出齐) */
  crossAt: number;
  /** 方案中文(划掉痛点后从下方长出来) */
  solveZh: string;
  /** 方案 EN 小字 */
  solveEn: string;
  /** 方案图标(矢量名) */
  solveIcon: string;
  /** 方案出现秒(卡点) */
  solveAt: number;
  retainFocus?: boolean;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
  __t?: number;
  __start?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);

/**
 * 痛点打叉卡:先把几条痛点一条条摆出来,等出齐了一个大红 ✗ 两笔划过整组、
 * 整组压暗,紧接着下方长出解决方案条。
 * 「问题 → 一笔勾销 → 我做了这个」这套三拍是口播最常见的结构,
 * 比 rule-card(一上来就带删除线)多了"先立后破"的过程。
 */
function PainCross({ params, playToken }: EffectProps<PainCrossParams>) {
  const emph = useEmph();
  return emph === "plate" ? <PainPlate params={params} playToken={playToken} /> : <PainMark params={params} playToken={playToken} />;
}

function PainMark({ params, playToken }: EffectProps<PainCrossParams>) {
  const { position, kicker, kickerZh, pains, times, crossAt, solveZh, solveEn, solveIcon, solveAt, accent } =
    params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params, playToken);

  const rows = (pains ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((line) => {
      const [zh = "", icon = ""] = line.split("|").map((s) => s.trim());
      return { zh, icon };
    });

  const at = (times ?? "")
    .split("|")
    .map((s) => Number(s.trim()))
    .filter((v) => Number.isFinite(v));
  const shownAt = (i: number) => (at.length ? (at[i] ?? at[at.length - 1] ?? 0) : i * 0.9);

  const eCross = easeOut(clamp01((elapsed - (crossAt ?? 3)) / 0.55));
  const eSolve = solveZh ? easeOut(clamp01((elapsed - (solveAt ?? crossAt + 1)) / 0.5)) : 0;

  return (
    <div
      data-fx-role="group" className={`hud ${glassClass(params.glass)} pcr hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      {(kicker || kickerZh) && (
        <div className="pcr-head" style={{ opacity: easeOut(clamp01(elapsed / 0.4)) }}>
          {kicker && <span className="pcr-kick">{kicker}</span>}
          {kickerZh && <span className="pcr-kick-zh">{kickerZh}</span>}
        </div>
      )}

      <div className="pcr-group">
        <div className="pcr-rows" style={{ opacity: 1 - 0.55 * eCross }}>
          {rows.map((r, i) => {
            const e = easeOut(clamp01((elapsed - shownAt(i)) / 0.4));
            return (
              <div
                key={i}
                className="pcr-row"
                style={{ opacity: e * (params.retainFocus && i < rows.length - 1 && elapsed >= shownAt(i + 1) ? .46 : 1), transform: `translateX(${(1 - e) * -26}px)` }}
              >
                <span data-fx-role="icon" className="pcr-ico">
                  {r.icon ? (
                    hasVecIcon(r.icon) ? <VecIcon name={r.icon} size={24} /> : <b>{r.icon}</b>
                  ) : (
                    <i className="pcr-dot" />
                  )}
                </span>
                <span className="pcr-zh">{r.zh}</span>
              </div>
            );
          })}
        </div>
        {/* 大红 ✗:两笔按 elapsed 画出来,盖住整组痛点 */}
        <svg className="pcr-cross" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden style={{ opacity: eCross > 0 ? 1 : 0 }}>
          <path
            d="M4 6 96 94"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - clamp01(eCross / 0.62)}
          />
          <path
            d="M96 6 4 94"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - clamp01((eCross - 0.38) / 0.62)}
          />
        </svg>
      </div>

      {solveZh && (
        <div
          className="pcr-solve"
          style={{ opacity: eSolve, transform: `translateY(${(1 - eSolve) * 30}px)` }}
        >
          <span data-fx-role="icon" className="pcr-solve-ico">
            {hasVecIcon(solveIcon) ? <VecIcon name={solveIcon} size={30} /> : <b>{solveIcon}</b>}
          </span>
          <span className="pcr-solve-zh">{solveZh}</span>
          {solveEn && <span className="pcr-solve-en">{solveEn}</span>}
        </div>
      )}
    </div>
  );
}

/* ── 垫底板版:逐条照搬隔离 Opus 一次性作品(pain-cross board.html)的 renderAt,画面是 t 的纯函数 ── */
const pcClamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const pcProg = (t: number, a: number, d: number) => pcClamp((t - a) / d);
const pcOut = (p: number) => 1 - Math.pow(1 - p, 3);
const pcIn = (p: number) => p * p * p;
const pcInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
/** 阻尼弹簧:0→1,带一点过冲(参考作品原样) */
const pcSpring = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-7 * p) * Math.cos(11 * p));
const pcRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
const pcRgba = (c: number[], a: number) => `rgba(${c.map((v) => Math.round(v)).join(",")},${a.toFixed(3)})`;
const pcMix = (a: number[], b: number[], p: number) => a.map((v, i) => v + (b[i] - v) * p);
const PC_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const PC_MONO = '"SF Mono", Menlo, monospace';
const PC_FS = 44; // 痛点字号
const PC_ITEM = 92; // 单行痛点条高
const PC_GAP = 20; // 条间距(ROW 112 = 92 + 20)
const PC_PAD = 34; // 底板底边留白
const PC_SFS = 40; // 方案字号

/** 估字宽(em):中文/全角 1,大写数字 0.66,小写 0.56,空格 0.3,其他半角 0.4;再加字间距 */
const pcChW = (c: string) =>
  /[⺀-￯]/.test(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4;
const pcTextW = (s: string, fs: number, ls = 0.04) => Array.from(s).reduce((w, c) => w + (pcChW(c) + ls) * fs, 0);
/** 断行单位:英文单词整块、中文逐字;标点粘到前一块(行首不放标点) */
function pcTokens(s: string) {
  const out: string[] = [];
  for (const m of s.match(/[A-Za-z0-9][A-Za-z0-9'’.\-]*|\s+|./gu) ?? []) {
    if (/^[，。、；：！？,.;:!?）)」』”]$/.test(m) && out.length) out[out.length - 1] += m;
    else out.push(m);
  }
  return out;
}
/** 放不下就断成最均衡的两行(标点/空格后的断点优先) */
function pcSplit(s: string, fs: number, avail: number, ls = 0.04): string[] {
  if (pcTextW(s, fs, ls) <= avail) return [s];
  const tk = pcTokens(s);
  if (tk.length < 2) return [s];
  let best: string[] = [s], bw = Infinity;
  for (let k = 1; k < tk.length; k++) {
    const a = tk.slice(0, k).join("").trimEnd(), b = tk.slice(k).join("").trimStart();
    if (!a || !b) continue;
    const m = Math.max(pcTextW(a, fs, ls), pcTextW(b, fs, ls)) * (/[，。、；：！？,.;:!?\s]$/.test(tk[k - 1]) ? 0.9 : 1);
    if (m < bw) { bw = m; best = [a, b]; }
  }
  return best;
}
const pcDash = (p: number): CSSProperties => ({ strokeDasharray: "1 1", strokeDashoffset: 1 - p });

/** 图标:clock / mic / spin / warn 照参考作品手画 + 各自小动作;其余名字用矢量库逐笔描出 + 轻晃 */
function PcIcon({ name, t, a, tx, still, ink, acc, spd = 1 }: {
  name: string; t: number; a: number; tx: number; still: number; ink: string; acc: string; spd?: number;
}) {
  const pd = pcOut(pcProg(t, a + 0.05 / spd, 0.6 / spd));
  const d = { pathLength: 1, style: pcDash(pd) };
  const sv: CSSProperties = { width: 44, height: 44, overflow: "visible", fill: "none", stroke: ink, strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };
  const key = (name ?? "").trim().toLowerCase();
  if (key === "clock") {
    const since = Math.max(0, t - a) * spd;
    const hm = Math.max(0, Math.min(t, tx) - a) * spd * 260;
    const q = since > 0.5 ? (0.55 + 0.45 * Math.sin(since * 5)) * (1 - still) : 0;
    return (
      <svg viewBox="0 0 24 24" style={sv}>
        <circle {...d} cx="12" cy="12" r="9.5" />
        <g transform={`rotate(${hm.toFixed(2)} 12 12)`}><line {...d} x1="12" y1="12" x2="12" y2="5.5" /></g>
        <g transform={`rotate(${(hm / 12).toFixed(2)} 12 12)`}><line {...d} x1="12" y1="12" x2="16" y2="12" /></g>
        <text x="17.5" y="7" style={{ fill: acc, stroke: "none", font: "700 8px sans-serif", opacity: q }}>?</text>
      </svg>
    );
  }
  if (key === "mic") {
    const since = (t - a) * spd;
    const w1 = (since > 0.5 ? 0.5 + 0.5 * Math.sin(since * 6) : 0) * (1 - still);
    const w2 = (since > 0.5 ? 0.5 + 0.5 * Math.sin(since * 6 + 1.6) : 0) * (1 - still);
    return (
      <svg viewBox="0 0 24 24" style={sv}>
        <rect {...d} x="9" y="2.5" width="6" height="11.5" rx="3" />
        <path {...d} d="M5.5 11a6.5 6.5 0 0 0 13 0" />
        <line {...d} x1="12" y1="17.5" x2="12" y2="21.5" />
        <path d="M20.5 6.5q1.6 2.3 0 4.6" style={{ opacity: w1 }} />
        <path d="M3.5 6.5q-1.6 2.3 0 4.6" style={{ opacity: w2 }} />
      </svg>
    );
  }
  if (key === "spin") {
    const since = Math.max(0, Math.min(t, tx) - a) * spd;
    return (
      <svg viewBox="0 0 24 24" style={sv}>
        <g transform={`rotate(${(since * 140).toFixed(2)} 12 12)`}>
          <path {...d} d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
          <path {...d} d="M18 2.8v4.4h-4.4" />
        </g>
      </svg>
    );
  }
  if (key === "warn") {
    const since = (t - a) * spd;
    const op = since > 0.4 ? (Math.sin(since * 9) > -0.2 ? 1 : 0.15) * (1 - still) + still * 0.6 : 0;
    return (
      <svg viewBox="0 0 24 24" style={sv}>
        <path {...d} d="M12 3.2 21.6 20H2.4Z" />
        <line {...d} x1="12" y1="9.5" x2="12" y2="14" />
        <circle cx="12" cy="17" r={since > 0.4 ? 0.9 : 0.6} style={{ fill: ink, opacity: op }} />
      </svg>
    );
  }
  // 其余:矢量库图标逐笔描出,之后轻轻左右晃(打叉后定住)
  const tt = Math.min(t, tx);
  const wob = Math.sin(((tt - a) * spd - 0.6) * 3.1) * 6 * pcProg(tt, a + 0.6 / spd, 0.3 / spd);
  if (key && hasVecIcon(key)) {
    const svgEl = VecIcon({ name: key, size: 44 }) as ReactElement<{ children?: ReactNode }>;
    const parts = Children.map(svgEl.props.children, (child) => {
      const el = child as ReactElement<Record<string, unknown>>;
      const filled = el.props.fill != null && el.props.fill !== "none";
      if (filled) return cloneElement(el, { stroke: "none", fill: ink, opacity: pd });
      return cloneElement(el, { stroke: ink, strokeWidth: 2, pathLength: 1, style: pcDash(pd) });
    });
    return (
      <svg viewBox="0 0 24 24" style={{ ...sv, color: ink }}>
        <g transform={`rotate(${wob.toFixed(2)} 12 12)`}>{parts}</g>
      </svg>
    );
  }
  if (key) {
    return <b style={{ fontSize: 34, lineHeight: 1, color: ink, opacity: pd, transform: `rotate(${wob.toFixed(2)}deg)` }}>{name.trim()}</b>;
  }
  return <i style={{ width: 12, height: 12, borderRadius: "50%", background: ink, opacity: pd, transform: `scale(${pd})` }} />;
}

function PainPlate({ params, playToken }: EffectProps<PainCrossParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板(连同顶边亮线、打叉红闪)和方案条的深底/描边/闪光,图标圆章、竖轨、✗ 照留
  const { position, kicker, kickerZh, pains, times, solveIcon, accent } = params;
  const t = Math.max(0, useCardElapsed(params, playToken));
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const ap = (a: number, o: number, d: number) => pcProg(t, a + o / spd, d / spd);
  // 卡点 a 之后、动作内部流逝秒数(按 1 倍速计)
  const ad = (a: number, o = 0) => (t - a) * spd - o;
  const ratio = useStageRatio();
  const vertical = ratio === "v";

  const rows = (pains ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((line) => {
      const [zh = "", icon = ""] = line.split("|").map((s) => s.trim());
      return { zh, icon };
    });
  const at = (times ?? "")
    .split("|")
    .map((s) => Number(s.trim()))
    .filter((v) => Number.isFinite(v));
  const T_IN = rows.map((_, i) => (at.length ? (at[i] ?? at[at.length - 1] ?? 0) : i * 0.9));
  const T_X = params.crossAt ?? 3;
  const solveZh = (params.solveZh ?? "").trim();
  const solveEn = (params.solveEn ?? "").trim();
  const T_S = params.solveAt ?? T_X + 1;
  const span = (params as { __end?: number }).__end;
  const T_END = span == null ? Infinity : span - (params.__start ?? 0);

  // 颜色:参考作品的琥珀 = 卡的强调色(橙 ≈ 原琥珀);图标描线是强调色提亮 60%;✗ 固定红
  const accHex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#FFB84D";
  const ACC = pcRgb(accHex);
  const INK = pcRgba(pcMix(ACC, [255, 255, 255], 0.6), 1);
  const ACC_S = pcRgba(ACC, 1);

  // ── 安全区:左/右锚点卡宽 ≤ 580(人脸线 700 / 1220),竖版留 48 边;算上单卡 scale 和 offset ──
  const sc0 = Math.max(0.5, Number((params as { scale?: number }).scale) || 1);
  const oxs = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const spanW = vertical ? (position === "center" ? 984 : 912) : 580;
  // 横版人脸线只按默认位置算:手动拖开后卡宽锁住只平移,拖动后只防出画(离画面边 48)
  // 躲脸(横版 580)只按默认大小 scale=1 算:拉大就真的变大;出画约束用真实 scale / offset
  const limAt = (xs: number) => {
    const x = Math.abs(xs);
    const edgeW = position === "center" ? 1920 - 96 - 2 * x : 1920 - 120 - 48 - (position === "right" ? -xs : xs);
    return (vertical ? (spanW - x) / sc0 : Math.min(spanW, edgeW / sc0)) - 12; // 12 = 打叉冲击横抖
  };
  // 锁住版式(默认):卡宽和断行按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const reflow = !!params.reflowOnDrag;
  const maxW = Math.max(320, reflow ? limAt(oxs) : limAt(0));
  // 高度:横版卡纵向居中(中心在 540+oy),上下留 24;竖版半让档从 y=96 挂下,不进 700 以下的人像区
  // (竖版人像线同样只按默认位置算,往下拖只防出画:离底 48)
  // (人像线 684 只按默认大小算,不除 scale;出画按真实 scale)
  const maxHAt = (y: number) => (vertical ? Math.min(684 - 96, (1920 - 48 - 96 - Math.max(0, y)) / sc0) : (2 * (516 - Math.abs(y))) / sc0);
  const maxH = reflow ? maxHAt(oy) : maxHAt(0);

  // ── 宽度:短内容 = 参考作品 540;放不下先去掉右侧编号、整体略缩(≥0.86),再换行、再缩字号 ──
  const tw = rows.map((r) => pcTextW(r.zh, PC_FS));
  const twMax = Math.max(0, ...tw);
  let showNum = true, f = 1, W: number;
  if (224 + twMax <= maxW) W = Math.max(224 + twMax, Math.min(540, maxW));
  else if (184 + twMax <= maxW) { showNum = false; W = maxW; }
  else { showNum = false; f = Math.max(0.86, maxW / (184 + twMax)); W = maxW / f; }
  const avail = W - (showNum ? 224 : 184) + 0.01; // +0.01:W 正好按最长一条算出时,浮点误差别让它白白换行
  const rowLines = rows.map((r) => pcSplit(r.zh, PC_FS, avail));
  const lineMax = Math.max(1, ...rowLines.flat().map((s) => pcTextW(s, PC_FS)));
  const fs = Math.max(30, Math.min(PC_FS, (PC_FS * avail) / lineMax));
  const rowH = rowLines.map((ls) => (ls.length > 1 ? Math.max(PC_ITEM, ls.length * fs * 1.2 + 8) : PC_ITEM));

  // 眉题 / 中文小注:放不下就缩(小字 ≥ 18)
  const hasK = !!(kicker ?? "").trim(), hasZ = !!(kickerZh ?? "").trim();
  const headAvail = W - 88;
  const kN = Array.from(kicker ?? "").length;
  const kFs = hasK ? Math.max(18, Math.min(30, headAvail / Math.max(1, kN * 0.92))) : 30;
  // 定住时的字距:默认 0.32em,太长时收紧(≥0.06em);入场字距从 kLs0 收到 kLs1,不撑出底板
  const kLs1 = Math.min(0.32, Math.max(0.06, headAvail / Math.max(1, kN) / kFs - 0.62));
  const kLs0 = Math.min(0.6, Math.max(kLs1, headAvail / Math.max(1, kN) / kFs - 0.62));
  const zFs = hasZ ? Math.max(18, Math.min(26, (26 * headAvail) / Math.max(1, pcTextW(kickerZh, 26, 0.08)))) : 26;
  const HEAD_H = hasK && hasZ ? 150 : hasK ? 112 : hasZ ? 104 : 32;

  // 方案条(参考作品没有,按同一套语言补):中文 40,放不下先两行再缩,EN 小字等宽在下
  const sAvail = W - 160;
  const sLines = solveZh ? pcSplit(solveZh, PC_SFS, sAvail) : [];
  const sFs = solveZh ? Math.max(30, Math.min(PC_SFS, (PC_SFS * sAvail) / Math.max(1, ...sLines.map((s) => pcTextW(s, PC_SFS))))) : PC_SFS;
  const enFs = solveEn ? Math.max(18, Math.min(20, sAvail / Math.max(1, Array.from(solveEn).length * 0.88))) : 20;
  const SOLVE_H = solveZh ? Math.max(96, 44 + sLines.length * sFs * 1.2 + (solveEn ? enFs + 8 : 0)) : 0;

  const rowTop: number[] = [];
  rows.forEach((_, i) => { rowTop[i] = i === 0 ? HEAD_H : rowTop[i - 1] + rowH[i - 1] + PC_GAP; });
  const HP = HEAD_H + rowH.reduce((s, h) => s + h + PC_GAP, 0) + (rows.length ? PC_PAD : 0);
  const SOLVE_Y = HP + 18;
  const H_ALL = solveZh ? SOLVE_Y + SOLVE_H : HP;
  // 高度放不下:整体等比缩(正文落到屏上不小于 30px)
  // 不出画优先:极端多条长内容时允许正文在屏上略小于 30(最多缩到 0.5)
  f = Math.min(f, Math.max(0.5, maxH / H_ALL));
  // 屏幕上的卡宽高 = W·f / H_ALL·f,拖动后放不下就整体缩
  f *= Math.min(lockFit(reflow, limAt(oxs), limAt(0), W * f), lockFit(reflow, maxHAt(oy), maxHAt(0), H_ALL * f));

  // ── 整体入场 / 退场 ──
  const dir = position === "right" ? 1 : -1; // 右侧卡从右边进、往右边收,不往脸上走
  const pin = pcOut(ap(0, 0, 0.55));
  const pout = Number.isFinite(T_END) ? pcIn(pcProg(t, T_END - 0.5 / spd, 0.5 / spd)) : 0;
  let shk = 0;
  if (ad(T_X, 0.12) > 0 && ad(T_X, 0.9) < 0) { const k = ad(T_X, 0.12); shk = Math.sin(k * 70) * 9 * Math.exp(-k * 7); }
  const wx = (1 - pin) * 40 * dir + pout * 70 * dir + shk;
  const wsc = 0.96 + 0.04 * pin;
  const wop = t > T_END ? 0 : pin * (1 - pout);

  // ── 底板高度随痛点增长 ──
  let grow = 0, hp = HEAD_H;
  rows.forEach((_, i) => { const g = pcOut(ap(T_IN[i], -0.1, 0.5)); grow += g; hp += g * (rowH[i] + PC_GAP); });
  hp += PC_PAD * Math.min(1, grow);

  // ── 眉题 ──
  const pe = pcOut(ap(0, 0.15, 0.6));
  const pn = pcOut(ap(0, 0.45, 0.5));

  // ── 竖轨:从头一路延伸到最新一条(「从头扛到尾」)──
  let railLen = 0;
  rows.forEach((_, j) => {
    const seg = j === 0 ? rowH[0] / 2 : rowTop[j] + rowH[j] / 2 - (rowTop[j - 1] + rowH[j - 1] / 2);
    railLen += pcInOut(ap(T_IN[j], -0.25, 0.45)) * seg;
  });

  // ── 打叉 ──
  const dimP = pcOut(ap(T_X, 0.25, 0.4));
  const still = t > T_X ? Math.min(1, ad(T_X) / 0.3) : 0;
  const p1 = ap(T_X, 0, 0.26), p2 = ap(T_X, 0.2, 0.24);
  const glow = 26 * (1 - pcOut(ap(T_X, 0.4, 0.8))) + 8;
  const xs = ad(T_X, 0.2) >= 0 ? 1 + 0.06 * Math.exp(-ad(T_X, 0.2) * 9) * Math.sin(ad(T_X, 0.2) * 30) : 1;
  const fl = ad(T_X, 0.1) >= 0 ? 0.22 * Math.exp(-ad(T_X, 0.1) * 6) : 0;
  const fx = W / 540, fy = (HP - 0) / 632; // 参考作品 540×632 底板上的两笔,按本卡底板等比换算
  const P = (x: number, y: number) => `${(x * fx).toFixed(1)} ${(y * fy).toFixed(1)}`;
  const ringBase = pcMix(ACC, [255, 64, 57], dimP);

  // ── 方案条 ──
  const sp = ap(T_S, 0, 0.7);
  const sGrow = pcOut(ap(T_S, -0.05, 0.5));
  const sO = pcOut(ap(T_S, 0, 0.25));
  const sIco = pcSpring(ap(T_S, 0, 0.55));
  const sPd = pcOut(ap(T_S, 0.05, 0.6));
  const sPt = pcOut(ap(T_S, 0.08, 0.5));
  const sEn = pcOut(ap(T_S, 0.3, 0.6));
  const sFl = ad(T_S, 0.1) >= 0 ? 0.2 * Math.exp(-ad(T_S, 0.1) * 6) : 0;
  const sBreath = ad(T_S, 0.8) > 0 ? 0.5 + 0.2 * Math.sin(ad(T_S, 0.8) * 3) : 0.55;
  let sGlyph: ReactNode = null;
  const sKey = (solveIcon ?? "").trim().toLowerCase();
  if (sKey && hasVecIcon(sKey)) {
    const svgEl = VecIcon({ name: sKey, size: 36 }) as ReactElement<{ children?: ReactNode }>;
    sGlyph = (
      <svg viewBox="0 0 24 24" style={{ width: 36, height: 36, overflow: "visible", color: INK }}>
        {Children.map(svgEl.props.children, (child) => {
          const el = child as ReactElement<Record<string, unknown>>;
          const filled = el.props.fill != null && el.props.fill !== "none";
          return filled ? cloneElement(el, { stroke: "none", fill: INK, opacity: sPd }) : cloneElement(el, { stroke: INK, strokeWidth: 2.2, pathLength: 1, style: pcDash(sPd) });
        })}
      </svg>
    );
  } else if (sKey) sGlyph = <b style={{ fontSize: 30, lineHeight: 1, color: INK, opacity: sPd }}>{solveIcon.trim()}</b>;

  return (
    // 有终点时退场由自己收(左滑淡出),行内 opacity:1 盖掉 hud.css 通用的 [data-outro] .hud 淡出
    // 右锚点从右边缘放大(右缘固定往左长,上面 edgeW 的不出画算法就是按这个算的);换卡居中时交给 CSS 的中心缩放
    <div className={`hud hud-anchor hud-anchor--${position}`} style={{ ...offsetVars(params), ...(Number.isFinite(T_END) ? { opacity: 1 } : null), ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}>
      <div style={{ position: "relative", width: W * f, height: H_ALL * f }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H_ALL, transform: `scale(${f.toFixed(4)})`, transformOrigin: "0 0" }}>
          <div
            data-fx-role="group"
            style={{
              position: "absolute", left: 0, top: 0, width: W, height: H_ALL, fontFamily: PC_FONT,
              transformOrigin: dir > 0 ? `${W}px 0` : "0 0",
              transform: `translate(${wx.toFixed(2)}px,0) scale(${wsc.toFixed(4)})`, opacity: wop,
              filter: bare ? BARE_SHADOW : undefined,
            }}
          >
            <div
              style={{
                position: "absolute", left: 0, top: 0, width: W, height: hp, borderRadius: 26, overflow: "hidden", display: bare ? "none" : undefined,
                background: "linear-gradient(160deg, rgba(28,26,30,0.86), rgba(14,13,16,0.90))",
                boxShadow: "0 30px 70px rgba(0,0,0,0.32), inset 0 0 0 1.5px rgba(255,255,255,0.08)",
              }}
            >
              <div style={{ position: "absolute", left: 0, top: 0, right: 0, height: 2, background: `linear-gradient(90deg, ${pcRgba(ACC, 0)}, ${pcRgba(ACC, 0.8)}, ${pcRgba(ACC, 0)})` }} />
              <div style={{ position: "absolute", inset: 0, borderRadius: 26, background: "#FF3B30", opacity: fl, mixBlendMode: "screen" }} />
            </div>
            {rows.length > 0 && (
              <div style={{ position: "absolute", left: 75, top: HEAD_H, width: 2, height: railLen, opacity: 0.7, background: `linear-gradient(${ACC_S}, ${pcRgba(ACC, 0.15)})` }} />
            )}
            {(hasK || hasZ) && (
              <div style={{ position: "absolute", left: 44, top: 40, width: headAvail }}>
                {hasK && (
                  <div style={{ fontFamily: PC_MONO, fontSize: kFs, fontWeight: 700, color: ACC_S, whiteSpace: "nowrap", opacity: pe, letterSpacing: `${(kLs0 - (kLs0 - kLs1) * pe).toFixed(3)}em`, overflow: "hidden", textOverflow: "ellipsis" }}>
                    {kicker}
                  </div>
                )}
                {hasZ && (
                  <div style={{ marginTop: hasK ? 10 : 0, fontSize: zFs, fontWeight: 500, color: bare ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.62)", letterSpacing: "0.08em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", opacity: pn, transform: `translateY(${((1 - pn) * 12).toFixed(2)}px)` }}>
                    {kickerZh}
                  </div>
                )}
              </div>
            )}

            {rows.map((r, n) => {
              const a = T_IN[n];
              const s = pcSpring(ap(a, 0, 0.7));
              const o = pcOut(ap(a, 0, 0.25));
              const focus = params.retainFocus && n < rows.length - 1 ? 1 - 0.54 * pcOut(ap(T_IN[n + 1], 0, 0.3)) : 1;
              const ps = pcSpring(ap(a, 0, 0.55));
              const pt = pcOut(ap(a, 0.08, 0.5));
              const lines = rowLines[n];
              return (
                <div
                  key={n}
                  data-fx-role="item"
                  style={{
                    position: "absolute", left: 36, top: rowTop[n], width: W - 70, height: rowH[n], display: "flex", alignItems: "center",
                    opacity: o * (focus + (1 - focus) * dimP) * (1 - 0.55 * dimP),
                    transform: `translateX(${((1 - s) * -46).toFixed(2)}px)`,
                  }}
                >
                  <div
                    data-fx-role="icon"
                    style={{
                      position: "relative", width: 80, height: 80, flex: "0 0 80px", borderRadius: "50%", background: "#1d1b20",
                      boxShadow: `inset 0 0 0 2px ${pcRgba(ringBase, 0.55 - 0.25 * dimP)}`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      transform: `scale(${(0.4 + 0.6 * ps).toFixed(4)})`,
                    }}
                  >
                    <PcIcon name={r.icon} t={t} a={a} tx={T_X} still={still} ink={INK} acc={ACC_S} spd={spd} />
                  </div>
                  <div
                    style={{
                      marginLeft: 28, fontSize: fs, fontWeight: 600, color: "#fff", letterSpacing: "0.04em", lineHeight: 1.2,
                      transform: `translateY(${((1 - pt) * 18).toFixed(2)}px)`, filter: `blur(${((1 - pt) * 8).toFixed(2)}px)`,
                    }}
                  >
                    {lines.map((ln, li) => {
                      // 打叉:每条依次被划掉(两行时第二行紧跟着划)
                      const pk = pcOut(ap(T_X, 0.3 + n * 0.07 + li * 0.1, 0.3));
                      return (
                        <div key={li} style={{ position: "relative", whiteSpace: "nowrap", width: "fit-content" }}>
                          {ln}
                          <div style={{ position: "absolute", left: -6, top: "52%", height: Math.max(3, (4 * fs) / PC_FS), borderRadius: 2, background: "#FF4A3D", width: `calc(${(pk * 100).toFixed(2)}% + ${(pk * 12).toFixed(1)}px)` }} />
                        </div>
                      );
                    })}
                  </div>
                  {showNum && (
                    <div style={{ position: "absolute", right: 6, fontFamily: PC_MONO, fontSize: 20, color: bare ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.28)", letterSpacing: "0.1em", opacity: pcOut(ap(a, 0.3, 0.4)) }}>
                      {String(n + 1).padStart(2, "0")}
                    </div>
                  )}
                </div>
              );
            })}

            {/* 大红 ✗:两笔先后划下,第二笔落下时整块板一抖、闪红、✗ 带辉光回弹 */}
            {rows.length > 0 && (
              <svg
                width={W} height={HP} viewBox={`0 0 ${W} ${HP}`} aria-hidden
                style={{
                  position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none",
                  filter: `drop-shadow(0 0 ${glow.toFixed(1)}px rgba(255,59,48,0.55)) drop-shadow(0 6px 10px rgba(0,0,0,0.35))`,
                  transform: `scale(${xs.toFixed(4)})`, transformOrigin: `${(W * 0.5).toFixed(1)}px ${(HP * 0.538).toFixed(1)}px`,
                }}
              >
                <path d={`M${P(52, 88)} Q ${P(260, 330)} ${P(488, 610)}`} pathLength={1} fill="none" stroke="#FF3B30" strokeWidth={34} strokeLinecap="round" style={{ ...pcDash(pcInOut(p1)), opacity: p1 > 0 ? 1 : 0 }} />
                <path d={`M${P(492, 74)} Q ${P(290, 300)} ${P(64, 622)}`} pathLength={1} fill="none" stroke="#FF3B30" strokeWidth={34} strokeLinecap="round" style={{ ...pcDash(pcInOut(p2)), opacity: p2 > 0 ? 1 : 0 }} />
              </svg>
            )}

            {/* 方案条:打叉之后从底板下方长出来,同一套弹簧滑入 / 图标弹出描线 / 字从模糊站起 */}
            {solveZh && (
              <div
                data-fx-role="item"
                style={{
                  position: "absolute", left: 0, top: SOLVE_Y, width: W, height: SOLVE_H * sGrow, borderRadius: 22, overflow: "hidden", opacity: sO,
                  background: bare ? undefined : "linear-gradient(160deg, rgba(28,26,30,0.88), rgba(14,13,16,0.92))",
                  boxShadow: bare ? undefined : `0 24px 60px rgba(0,0,0,0.30), inset 0 0 0 1.5px ${pcRgba(ACC, 0.45)}`,
                }}
              >
                <div style={{ position: "absolute", left: 0, top: 0, right: 0, height: 2, background: `linear-gradient(90deg, ${pcRgba(ACC, 0)}, ${pcRgba(ACC, 0.9)}, ${pcRgba(ACC, 0)})`, display: bare ? "none" : undefined }} />
                <div style={{ position: "absolute", inset: 0, background: ACC_S, opacity: bare ? 0 : sFl, mixBlendMode: "screen" }} />
                <div
                  style={{
                    position: "absolute", left: 36, top: 0, width: W - 72, height: SOLVE_H, display: "flex", alignItems: "center",
                    transform: `translateX(${((1 - pcSpring(sp)) * -46).toFixed(2)}px)`,
                  }}
                >
                  <div
                    data-fx-role="icon"
                    style={{
                      width: 64, height: 64, flex: "0 0 64px", borderRadius: "50%", background: pcRgba(ACC, 0.16),
                      boxShadow: `inset 0 0 0 2px ${pcRgba(ACC, sBreath)}, 0 0 ${(18 * sBreath).toFixed(1)}px ${pcRgba(ACC, 0.25 * sBreath)}`,
                      display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${(0.4 + 0.6 * sIco).toFixed(4)})`,
                    }}
                  >
                    {sGlyph}
                  </div>
                  <div style={{ marginLeft: 24, transform: `translateY(${((1 - sPt) * 18).toFixed(2)}px)`, filter: `blur(${((1 - sPt) * 8).toFixed(2)}px)` }}>
                    {sLines.map((ln, li) => (
                      <div key={li} style={{ fontSize: sFs, fontWeight: 700, color: "#fff", letterSpacing: "0.04em", lineHeight: 1.2, whiteSpace: "nowrap" }}>{ln}</div>
                    ))}
                    {solveEn && (
                      <div style={{ marginTop: 6, fontFamily: PC_MONO, fontSize: enFs, fontWeight: 700, color: ACC_S, whiteSpace: "nowrap", opacity: sEn, letterSpacing: `${(0.6 - 0.32 * sEn).toFixed(3)}em`, overflow: "hidden", maxWidth: sAvail }}>
                        {solveEn}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export const painCrossDef: EffectDef<PainCrossParams> = {
  id: "pain-cross",
  vTier: "half",

  name: "PainCross",
  description: "痛点打叉 · 痛点逐条立起来,大红 ✗ 一笔勾销,下方长出方案",
  tags: ["逐条落位", "生长描画"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    kicker: "EN KICKER",
    kickerZh: "这几件事很烦",
    pains: "第一条痛点|warn\n第二条痛点|clock\n第三条痛点|key",
    times: "0.2|1.4|2.6",
    crossAt: 4,
    solveZh: "所以我做了这个",
    solveEn: "THE FIX",
    solveIcon: "check",
    solveAt: 5.2,
    accent: "blue",
    ...GLASS_DEFAULTS,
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
    { key: "kicker", label: "眉题(英文等宽)", type: "text" },
    { key: "kickerZh", label: "眉题中文小注", type: "text" },
    { key: "pains", label: "痛点(一行一条:文字|图标名)", type: "textarea", rows: 4 },
    { key: "times", label: "每条出现秒(| 分隔,踩台词开口)", type: "text" },
    { key: "crossAt", label: "大红 ✗ 划下的秒(等痛点出齐)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "solveZh", label: "方案中文(空 = 不要方案条)", type: "text" },
    { key: "solveEn", label: "方案 EN 小字", type: "text" },
    { key: "solveIcon", label: "方案图标(矢量名)", type: "text" },
    { key: "solveAt", label: "方案长出来的秒(卡点)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "accent", label: "强调色(方案条;✗ 固定红)", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: PainCross,
};

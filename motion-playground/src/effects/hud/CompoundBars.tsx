import { useContext, type CSSProperties, type ReactElement } from "react";
import { StageRatioContext } from "../../stage";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface CompoundBarsParams {
  theme: "dark" | "light";
  position: "left" | "center" | "right";
  /** 眉题(英文等宽) */
  kicker: string;
  /** 眉题中文小注 */
  kickerZh: string;
  /** 每一次的新增量(| 分隔,越往后越大 = 复利感) */
  adds: string;
  /** 每根柱子长出的秒(| 分隔,踩台词开口) */
  times: string;
  /** 累计数右边的单位 */
  unit: string;
  /** 累计数左边的名目 */
  totalLabel: string;
  /** 结论巨字(可空) */
  punch: string;
  punchEn: string;
  /** 巨字砸下的秒 */
  punchAt: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);

/**
 * 复利堆:一根柱子 = 一次制作。柱子逐根长出来,**继承下来的那截压暗、
 * 这一次新增的那截高亮**,而且新增一次比一次大 —— 复利不是"变多",
 * 是"每次加的都比上次多",这张卡把这件事直接画出来。
 * 顶上跟一个累计计数,末尾砸结论。
 */
function CompoundBarsClassic({ params, playToken }: EffectProps<CompoundBarsParams>) {
  const { position, kicker, kickerZh, adds, times, unit, totalLabel, punch, punchEn, punchAt, accent } =
    params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params, playToken);

  const inc = (adds ?? "")
    .split("|")
    .map((x) => Number(x.trim()))
    .filter((x) => Number.isFinite(x) && x > 0);
  const at = (times ?? "")
    .split("|")
    .map((x) => Number(x.trim()))
    .filter((x) => Number.isFinite(x));
  const n = Math.max(1, inc.length);
  const growAt = (i: number) => (at.length ? (at[i] ?? at[at.length - 1] ?? 0) : i * 1.1);

  // 累计高度
  const cum: number[] = [];
  inc.reduce((s, v) => {
    cum.push(s + v);
    return s + v;
  }, 0);
  const top = cum[cum.length - 1] || 1;

  // 当前累计(跟着柱子一根根长)
  let shown = 0;
  for (let i = 0; i < n; i++) {
    const e = easeOut(clamp01((elapsed - growAt(i)) / 0.5));
    shown += inc[i] * e;
  }
  const punchE = punch ? easeOut(clamp01((elapsed - (punchAt ?? 0)) / 0.42)) : 0;

  return (
    <div
      data-fx-role="group" className={`hud cpb hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      {(kicker || kickerZh) && (
        <div data-fx-role="warning" className="cpb-head" style={{ opacity: easeOut(clamp01(elapsed / 0.4)) }}>
          {kicker && <span className="cpb-kick">{kicker}</span>}
          {kickerZh && <span className="cpb-kick-zh">{kickerZh}</span>}
        </div>
      )}

      <div data-fx-role="reading" className="cpb-total" style={{ opacity: easeOut(clamp01((elapsed - growAt(0)) / 0.5)) }}>
        {totalLabel && <span className="cpb-total-lb">{totalLabel}</span>}
        <b>{Math.round(shown)}</b>
        {unit && <i>{unit}</i>}
      </div>

      <div className="cpb-bars">
        {inc.map((v, i) => {
          const e = easeOut(clamp01((elapsed - growAt(i)) / 0.5));
          const base = (cum[i] - v) / top; // 上一根继承下来的高度
          const add = (v / top) * e; // 这一次新增,长出来
          return (
            <div key={i} className="cpb-col">
              <span data-fx-role="bar" className="cpb-bar" style={{ height: `${(base + add) * 100}%` }}>
                <span className="cpb-inherit" style={{ height: `${(base / (base + add || 1)) * 100}%` }} />
                <span className="cpb-add" style={{ opacity: e }} />
              </span>
              <span className="cpb-no" style={{ opacity: e }}>
                {String(i + 1).padStart(2, "0")}
              </span>
            </div>
          );
        })}
      </div>

      {punch && (
        <div className="cpb-punch" style={{ opacity: punchE, transform: `scale(${1.2 - 0.2 * punchE})` }}>
          <b>{punch}</b>
          {punchEn && <i>{punchEn}</i>}
        </div>
      )}
    </div>
  );
}

/* ===================== 醒目 · 垫底板:复利柱 =====================
 * 动法逐拍照搬隔离 Opus 的一次性作品(DOM 版 renderAt),全部行内样式:
 * 深色底板从左擦入(clip-path)+ 右移归位 → 名目/图例淡入、网格线逐条亮起 →
 * 每根新柱:上一根的总量作为米色块从左边滑过来垫底(0.32s)→ 橙色新增段弹簧弹出(带过冲)+ 一道高光从下往上扫 →
 * +N 标签回弹放大、编号上浮;最新一段呼吸发光,旧的新增段降饱和;虚线连柱顶、圆点回弹;
 * 累计数随新增段实时滚动,每次跳变放大变暖 → punchAt 底板向下展开、横线划出、结论逐字升起(后半强调色)、
 * EN 小字字距拉开 → 最后 0.5s 各层错开左移淡出。
 * 坐标系 = 参考作品底板内的局部像素(底板 580 宽);安全区放不下时整体按 k 等比缩。 */
const bc = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const bp = (t: number, a: number, d: number) => (d <= 0 ? (t >= a ? 1 : 0) : bc((t - a) / d));
const bEoc = (x: number) => 1 - Math.pow(1 - x, 3);
const bEio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const bEob = (x: number) => {
  const s = 1.7;
  const y = x - 1;
  return 1 + (s + 1) * y * y * y + s * y * y;
};
/** 阻尼弹簧,略过冲 */
const bSpring = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-6 * t) * Math.cos(11 * t));
const bLerp = (a: number, b: number, x: number) => a + (b - a) * x;

/* 字宽估算 + 先换行再缩字号 */
const bGlyph = (ch: string) => (/[⺀-￿]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : 0.56);
const bTextW = (s: string, fs: number, ls = 0) => Array.from(s).reduce((w, ch) => w + bGlyph(ch) * fs + ls, 0);
const B_NO_HEAD = /^[，,、。.;；:：!！?？)）」』%]/;
function bSplit2(s: string): [string, string] {
  const cs = Array.from(s);
  const total = cs.reduce((w, ch) => w + bGlyph(ch), 0);
  let best = -1;
  let bestD = Infinity;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += bGlyph(cs[i - 1]);
    const prev = cs[i - 1];
    const cur = cs[i];
    if (B_NO_HEAD.test(cur)) continue;
    if (/[A-Za-z0-9]/.test(prev) && /[A-Za-z0-9]/.test(cur)) continue;
    const d = Math.abs(acc - total / 2) - (cur === " " || prev === " " ? 0.6 : 0);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (best < 0) best = Math.max(1, Math.floor(cs.length / 2));
  return [cs.slice(0, best).join("").trim(), cs.slice(best).join("").trim()];
}
/** 单行原字号 → 两行(从原字号往下缩到下限) → 下限两行 + 横向压缩 sq */
function bFit(s: string, maxW: number, base: number, min: number, lsPerFs = 0) {
  const w = (x: string, fs: number) => bTextW(x, fs, lsPerFs * fs);
  if (w(s, base) <= maxW || Array.from(s).length < 2) {
    const fs = Math.max(min, base);
    return { fs, lines: [s], sq: Math.min(1, maxW / Math.max(1, w(s, fs))) };
  }
  const two = bSplit2(s);
  for (let fs = base; fs >= min; fs--) if (Math.max(w(two[0], fs), w(two[1], fs)) <= maxW) return { fs, lines: two, sq: 1 };
  return { fs: min, lines: two, sq: Math.min(1, maxW / Math.max(w(two[0], min), w(two[1], min))) };
}

const B_PW = 580; // 底板宽(参考作品)
const B_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const B_MONO = '"SF Mono", Menlo, Consolas, "PingFang SC", monospace';
const B_X0 = 56;
const B_MAXBAR = 378; // 参考:18 份 × 21px
const B_UNIT = 21; // 参考作品的每份高度(没有数据时兜底)

function CompoundBarsPlate({ params, playToken }: EffectProps<CompoundBarsParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板和描边,柱子/强调色竖边/图例色块是内容保留
  const { position, accent } = params;
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,每个动作本身加快
  const end = (params as { __end?: number }).__end;
  const DUR = typeof end === "number" ? Math.max(0, end - (params.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(tRaw, DUR));
  // 以卡点 a 为起点:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度);DD 是卡点后的流逝秒数(按 1 倍速计)
  const Pr = (a: number, o: number, d: number) => bp(t, a + o / spd, d / spd);
  const DD = (a: number, o = 0) => (t - a) * spd - o;
  const ratio = useContext(StageRatioContext);
  const vert = ratio === "v";
  const cardScale = Number((params as { scale?: number }).scale) || 1;
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;

  const OR = "var(--hud-acc)";
  const OR_D = "color-mix(in srgb, var(--hud-acc) 80%, black)";
  const OR_DOT = "color-mix(in srgb, var(--hud-acc) 40%, white)";
  const OR_NT = "color-mix(in srgb, var(--hud-acc) 86%, white)"; // 新增段顶:偏亮(参考 #FFC15A)
  const OR_NB = "color-mix(in srgb, var(--hud-acc) 84%, black)"; // 新增段底:更浓(参考 #FF7A1A)
  const accA = (a: number) => `color-mix(in srgb, var(--hud-acc) ${Math.round(bc(a) * 100)}%, transparent)`;

  // ---- 数据 ----
  const rawAdds = (params.adds ?? "").split("|").map((x) => x.trim()).filter((x) => Number.isFinite(Number(x)) && Number(x) > 0);
  const ADD = rawAdds.map(Number);
  const n = ADD.length;
  const dec = Math.min(2, Math.max(0, ...rawAdds.map((x) => (x.includes(".") ? x.split(".")[1].length : 0))));
  const at = (params.times ?? "").split("|").map((x) => Number(x.trim())).filter((x) => Number.isFinite(x));
  const T0 = ADD.map((_, i) => (at.length ? (at[i] ?? at[at.length - 1] ?? 0) : i * 1.1));
  const TOTAL: number[] = [];
  ADD.reduce((s, v) => {
    TOTAL.push(s + v);
    return s + v;
  }, 0);
  const top = TOTAL[n - 1] || 0;
  // 通用化:最高那根总按参考作品的满高(378)画,数字多大都铺满纵向(默认 2|3|5|8 = 18 份正好 21px/份,和参考一样)
  const UNIT = top > 0 ? B_MAXBAR / top : B_UNIT;
  const EXIT0 = DUR - 0.5 / spd;

  const punch = (params.punch ?? "").trim();
  const punchEn = (params.punchEn ?? "").trim();
  const hasConcl = !!(punch || punchEn);
  const PAT = params.punchAt ?? 0;

  // ---- 版面先按 k=1 估高,再按安全区求 k ----
  const kick = (params.kicker ?? "").trim();
  const kickZh = (params.kickerZh ?? "").trim();
  const headH = kick || kickZh ? 40 : 0;
  // 先用 k=1 的字号估一遍总高,算出 k 后按真实缩放重排一次(字号下限按屏幕像素 = 局部 × k × scale)
  const layout = (ks: number) => {
    const m = (px: number, base: number) => Math.max(base, px / ks);
    // 图例
    const lgFs = m(18, 18);
    const lgW = 2 * (14 + 8) * (lgFs / 18) + bTextW("之前累计本次新增", lgFs) + lgFs * 0.9;
    // 名目:放在图例左边,放不下先换两行再缩
    const label = (params.totalLabel ?? "").trim();
    const labBase = m(18, 24);
    const labLs = 4 / 24;
    // 名目在图例旁放不下、但独占一行放得下 → 图例挪到名目下一行,别把名目拆成两行
    const labOneW = bTextW(label, labBase, labLs * labBase);
    const lgBelow = !!label && labOneW > 484 - lgW - 24 && labOneW <= 484;
    const labMax1 = lgBelow ? 484 : 484 - lgW - 24;
    const labFit = label ? bFit(label, Math.max(120, labMax1), labBase, m(18, 18), labLs) : { fs: labBase, lines: [] as string[], sq: 1 };
    const labW = label ? Math.max(...labFit.lines.map((l) => bTextW(l, labFit.fs, labLs * labFit.fs))) * labFit.sq : 0;
    const labLH = labFit.fs * 1.3;
    const labExtra = Math.max(0, labFit.lines.length - 1) * labLH;
    const lgX = lgBelow ? 48 : Math.min(Math.max(300, 48 + labW + 24), 548 - lgW);
    const lgY = lgBelow ? 44 + headH + labLH + 4 : 52 + headH;
    const dy = headH + labExtra + (lgBelow ? lgFs * 1.6 : 0);
    // 累计数 + 单位
    const unit = (params.unit ?? "").trim();
    const finalStr = top.toFixed(dec);
    let numFs = 132;
    let unitFs = m(18, 34);
    const numW = (fs: number) => finalStr.length * (fs * 0.6 - 2);
    const unitW = (fs: number) => (unit ? bTextW(" " + unit, fs) : 0);
    while (numFs > m(44, 72) && numW(numFs) + unitW(unitFs) > 502) numFs -= 2;
    while (unitFs > m(18, 22) && numW(numFs) + unitW(unitFs) > 502) unitFs -= 1;
    const BASE = 640 + dy;
    // 柱子
    const avail = B_PW - 2 * B_X0;
    const BW = n <= 4 ? 80 : avail / (n + (n - 1) * 0.616);
    const GAP = n <= 4 ? 49.33 : BW * 0.616;
    const X0 = B_X0 + (avail - (n * BW + Math.max(0, n - 1) * GAP)) / 2;
    const tagFs = m(18, 26 * Math.min(1, BW / 80));
    const idxFs = m(18, 22 * Math.min(1, BW / 80));
    // 结论
    const ry = BASE + 70;
    const pf = punch ? bFit(punch, 484, 84, m(44, 44), 10 / 84) : { fs: 84, lines: [] as string[], sq: 1 };
    const lineH = 96 * (pf.fs / 84);
    const wrapTop = ry + 28;
    const blockH = pf.lines.length * lineH;
    const enFs = m(18, 20);
    const engTop = wrapTop + blockH + (punch ? 8 : -10);
    const H0 = 740 + dy;
    const H1 = hasConcl ? (punchEn ? engTop + 58 : wrapTop + blockH + 40) : H0;
    return { lgFs, lgW, lgX, lgY, label, labFit, labLH, dy, unit, numFs, unitFs, BASE, BW, GAP, X0, tagFs, idxFs, ry, pf, lineH, wrapTop, enFs, engTop, H0, H1 };
  };
  // 安全区:左锚右缘 ≤ x700;右锚左缘 ≥ x1220;竖版左右各留 48、高度落在上半让区里
  // 人脸线 / 竖版上半让区只按默认大小、默认位置(scale=1、offset=0)算:拉大就真变大、拖开卡宽锁住只平移;
  // 出画按真实 scale/offset 算(离边 48)
  const stageW = vert ? 1080 : 1920;
  const wWithin = (dx: number, lim: number, sc: number) =>
    position === "left"
      ? (stageW - lim - 120 - dx) / sc
      : position === "right"
        ? (stageW - 120 + dx - lim) / sc // 右锚从右边缘缩放(见卡根 transformOrigin),右缘固定只往左长
        : (stageW - 96 - 2 * Math.abs(dx)) / sc;
  const wMax = vert ? wWithin(ox, 48, cardScale) : Math.min(wWithin(0, 1220, 1), wWithin(ox, 48, cardScale));
  const hMax = vert ? Math.min(640, (1920 - 96 - 48 - oy) / cardScale) : (1000 - 2 * Math.abs(oy)) / cardScale;
  let k = 1;
  let L = layout(cardScale);
  for (let it = 0; it < 3; it++) {
    k = bc(Math.min(1, wMax / B_PW, hMax / L.H1), 0.3, 1);
    L = layout(k * cardScale);
  }
  const { BASE, BW, GAP, X0 } = L;
  const bx = (i: number) => X0 + i * (BW + GAP);
  // 右锚从右边缘缩放:拉大只往左长,右缘不出画(换卡居中时交给 CSS 的中心缩放)
  const rightOrigin = position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "right center" } : null;

  if (!(t < DUR) || n === 0) {
    return (
      <div className={`hud cpb hud-anchor hud-anchor--${position} is-in`} style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...rightOrigin }}>
        <div data-fx-role="group" style={{ position: "relative", width: B_PW * k, height: L.H1 * k }} />
      </div>
    );
  }

  // exit:错开收走
  const ex = (d: number) => (Number.isFinite(DUR) ? bEio(bp(t, EXIT0 + d / spd, (0.4 - d) / spd)) : 0);

  // 底板进场 + 结论展开
  const pin = bEoc(Pr(0, 0, 0.45));
  const ext = hasConcl ? bEio(Pr(PAT, 0, 0.45)) : 0;
  const pe = ex(0.12);
  const ph = bLerp(L.H0, L.H1, ext) * (1 - pe * 0.15);

  // 表头
  const hin = bEoc(Pr(0, 0.12, 0.4));
  const he = ex(0);

  // ---- 柱子 ----
  let shown = 0;
  let latest = -1;
  const pts: [number, number][] = [];
  const els: ReactElement[] = [];
  const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ position: "absolute", left: x, top: y, width: w, height: Math.max(0, h) });
  const seg: CSSProperties = { borderRadius: "6px 6px 0 0" };
  const accBg: CSSProperties = {
    background: "linear-gradient(rgba(247,232,210,.34),rgba(247,232,210,.16))",
    boxShadow: "inset 0 2px 0 rgba(255,245,230,.5)",
  };
  const segFx: { filter: string; boxShadow: string }[] = [];
  for (let i = 0; i < n; i++) {
    const ti = T0[i];
    const prev = i ? TOTAL[i - 1] : 0;
    const vis = t >= ti;
    const growStart = ti + (i ? 0.3 : 0.2) / spd;
    const g = t >= growStart ? bSpring(DD(growStart)) : 0;
    if (vis) {
      latest = i;
      shown = Math.min(TOTAL[i], prev + ADD[i] * Math.min(g, 1));
      if (t >= growStart) pts.push([bx(i) + BW / 2, BASE - prev * UNIT - ADD[i] * UNIT * g]);
      const carry0 = i ? bEio(Pr(ti, 0, 0.32)) : 1;
      if (i > 0 && carry0 < 1) shown = prev;
    }
  }
  for (let i = 0; i < n; i++) {
    const hot = i === latest;
    if (hot) {
      const br = 0.55 + 0.45 * Math.sin(t * spd * 5.2);
      segFx.push({ filter: "none", boxShadow: `0 0 ${(18 + 16 * br).toFixed(1)}px ${accA(0.35 + 0.25 * br)}` });
    } else {
      const cool = Pr(T0[i + 1] ?? 99, 0, 0.4);
      segFx.push({ filter: `saturate(${(1 - 0.45 * cool).toFixed(3)}) brightness(${(1 - 0.18 * cool).toFixed(3)})`, boxShadow: "none" });
    }
  }
  for (let i = 0; i < n; i++) {
    const ti = T0[i];
    const prev = i ? TOTAL[i - 1] : 0;
    const carry = i ? bEio(Pr(ti, 0, 0.32)) : 1;
    const growStart = ti + (i ? 0.3 : 0.2) / spd;
    const g = t >= growStart ? bSpring(DD(growStart)) : 0;
    const x = bx(i);
    const hp = prev * UNIT;
    const hn = ADD[i] * UNIT * g;
    const vis = t >= ti;
    const be = ex(n > 1 ? (0.12 * i) / (n - 1) : 0);
    if (!vis) continue;
    // 上一根的总量作为米色块从左边滑过来垫底
    if (i && carry < 1) els.push(<div key={`g${i}`} style={{ ...box(bLerp(bx(i - 1), x, carry), BASE - hp, BW, hp), ...seg, ...accBg, opacity: 0.9 }} />);
    if (i && carry >= 1) els.push(<div key={`a${i}`} style={{ ...box(x, BASE - hp, BW, hp), ...seg, ...accBg, opacity: 1 - be }} />);
    if (t >= growStart) {
      const sp = Pr(growStart, 0.1, 0.6);
      els.push(
        <div
          key={`n${i}`}
          data-fx-role="bar"
          style={{
            ...box(x, BASE - hp - hn, BW, hn),
            ...seg,
            background: `linear-gradient(${OR_NT},${OR_NB})`,
            overflow: "hidden",
            opacity: 1 - be,
            ...segFx[i],
          }}
        >
          {/* 生长时一道高光从下往上扫 */}
          <div
            style={{
              position: "absolute",
              left: 0,
              width: "100%",
              height: 60,
              top: bLerp(ADD[i] * UNIT + 40, -80, bEio(sp)),
              background: "linear-gradient(transparent,rgba(255,255,255,.55),transparent)",
              opacity: sp > 0 && sp < 1 ? 0.7 : 0,
            }}
          />
        </div>,
      );
    }
    // +N 标签
    const tin = bEob(Pr(growStart, 0.15, 0.35));
    const tw = BW + GAP;
    els.push(
      <div
        key={`t${i}`}
        style={{
          position: "absolute",
          left: x + BW / 2 - tw / 2,
          top: BASE - hp - hn - L.tagFs * 1.7,
          width: tw,
          textAlign: "center",
          fontSize: L.tagFs,
          lineHeight: 1.3,
          fontWeight: 700,
          color: OR,
          fontVariantNumeric: "tabular-nums",
          whiteSpace: "nowrap",
          opacity: tin * (1 - be),
          transform: `scale(${(0.6 + 0.4 * tin).toFixed(4)})`,
        }}
      >
        +{rawAdds[i]}
      </div>,
    );
    // 编号
    const iin = bEoc(Pr(ti, 0, 0.35));
    els.push(
      <div
        key={`i${i}`}
        style={{
          position: "absolute",
          left: x + BW / 2 - tw / 2,
          width: tw,
          top: BASE + 16 + 10 * (1 - iin),
          textAlign: "center",
          fontSize: L.idxFs,
          lineHeight: 1.3,
          letterSpacing: 3 * (L.idxFs / 22),
          fontWeight: 600,
          color: bare ? "rgba(247,239,227,.88)" : "rgba(247,239,227,.55)",
          opacity: iin * (1 - be),
        }}
      >
        {String(i + 1).padStart(2, "0")}
      </div>,
    );
  }

  // ---- 网格 + 曲线 ----
  const le = ex(0);
  const gridYs = [105, 210, 315].map((h) => BASE - h);
  const lines: ReactElement[] = gridYs.map((y, kk) => (
    <line key={`gl${kk}`} x1={B_X0 - 8} x2={B_PW - B_X0 + 8} y1={y} y2={y} stroke="rgba(247,239,227,.08)" strokeWidth={1} opacity={(bEoc(Pr(0, 0.2 + 0.06 * kk, 0.4)) * (1 - le)).toFixed(3)} />
  ));
  lines.push(
    <line key="base" x1={B_X0 - 8} x2={B_PW - B_X0 + 8} y1={BASE + 1} y2={BASE + 1} stroke="rgba(247,239,227,.3)" strokeWidth={2} opacity={(bEoc(Pr(0, 0.38, 0.4)) * (1 - le)).toFixed(3)} />,
  );
  const dots: ReactElement[] = [];
  for (let i = 0; i < pts.length; i++) {
    if (t < T0[i] + 0.45 / spd) continue;
    const dp = bEob(Pr(T0[i], 0.45, 0.3));
    dots.push(<circle key={`d${i}`} cx={pts[i][0].toFixed(2)} cy={pts[i][1].toFixed(2)} r={Math.max(0, 6 * dp).toFixed(2)} style={{ fill: OR_DOT }} opacity={(1 - le).toFixed(3)} />);
  }

  // ---- 累计数 ----
  const num = shown.toFixed(dec);
  let bump = 0;
  for (let i = 1; i < n; i++) {
    const d = DD(T0[i], 0.3);
    if (d > 0 && d < 0.5) bump = Math.max(bump, Math.sin((d / 0.5) * Math.PI));
  }
  const numCol = bump > 0.05 ? `color-mix(in srgb, var(--hud-acc) ${Math.round(70 * bump)}%, #FFF6EA)` : "#FFF6EA";

  // ---- 结论 ----
  const rp = bEio(Pr(PAT, 0.05, 0.5));
  const ce = ex(0.08);
  const pChars = L.pf.lines.map((l) => Array.from(l));
  const allN = pChars.reduce((s, l) => s + l.length, 0);
  const step = allN > 1 ? Math.min(0.07, 0.5 / (allN - 1)) : 0;
  const hotFrom = Math.floor(allN / 2);
  const ep = bEoc(Pr(PAT, 0.45, 0.5));
  const enLsMax = punchEn ? Math.max(1, Math.min(14, (484 - bTextW(punchEn, L.enFs)) / Array.from(punchEn).length)) : 14;
  const enLs = bLerp(Math.min(4, enLsMax), enLsMax, ep);
  const enSq = punchEn ? Math.min(1, 484 / Math.max(1, bTextW(punchEn, L.enFs, enLsMax))) : 1;

  const lgSw = 14 * (L.lgFs / 18);
  let ci = 0;

  return (
    <div
      className={`hud cpb hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出,退场由照搬的错开左移淡出负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...rightOrigin }}
    >
      <div data-fx-role="group" style={{ position: "relative", width: B_PW * k, height: L.H1 * k }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: B_PW, height: L.H1, transform: `scale(${k.toFixed(4)})`, transformOrigin: "0 0", fontFamily: B_FONT, color: "#F7EFE3" }}>
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: B_PW,
              height: ph,
              borderRadius: 28,
              background: bare ? undefined : "linear-gradient(160deg,rgba(28,24,20,.86),rgba(16,14,12,.80))",
              boxShadow: bare ? undefined : "0 30px 80px rgba(0,0,0,.35), inset 0 0 0 1px rgba(255,236,210,.10)",
              filter: bare ? BARE_SHADOW : undefined,
              overflow: "hidden",
              opacity: pin * (1 - pe),
              transform: `translateX(${(-50 * (1 - pin) - 40 * pe).toFixed(2)}px)`,
              clipPath: `inset(0 ${(100 - 100 * pin).toFixed(2)}% 0 0 round 28px)`,
            }}
          >
            <div style={{ position: "absolute", left: 0, top: 0, width: 4, height: "100%", background: `linear-gradient(${OR},${OR_D})` }} />

            {/* 眉题(参考作品没有,卡片有:名目上方一行) */}
            {headH > 0 && (
              <div
                style={{
                  position: "absolute",
                  left: 48,
                  top: 40,
                  whiteSpace: "nowrap",
                  opacity: hin * (1 - he),
                  transformOrigin: "left center",
                  transform: `scaleX(${Math.min(1, 484 / Math.max(1, bTextW(kick, L.lgFs, 4) + (kickZh ? 14 + bTextW(kickZh, L.lgFs * 1.1) : 0))).toFixed(4)})`,
                }}
              >
                {kick && <span style={{ fontFamily: B_MONO, fontSize: L.lgFs, fontWeight: 700, letterSpacing: 4, color: OR }}>{kick}</span>}
                {kickZh && <span style={{ marginLeft: kick ? 14 : 0, fontSize: L.lgFs * 1.1, fontWeight: 500, color: bare ? "rgba(247,239,227,.88)" : "rgba(247,239,227,.62)" }}>{kickZh}</span>}
              </div>
            )}

            {/* 名目 */}
            {L.label && (
              <div
                style={{
                  position: "absolute",
                  left: 48,
                  top: 44 + headH,
                  fontSize: L.labFit.fs,
                  lineHeight: `${L.labLH}px`,
                  marginTop: -(L.labLH - L.labFit.fs) / 2,
                  letterSpacing: 4 * (L.labFit.fs / 24),
                  color: bare ? "rgba(247,239,227,.88)" : "rgba(247,239,227,.66)",
                  fontWeight: 500,
                  whiteSpace: "nowrap",
                  opacity: hin * (1 - he),
                  transformOrigin: "left top",
                  transform: L.labFit.sq < 1 ? `scaleX(${L.labFit.sq.toFixed(4)})` : undefined,
                }}
              >
                {L.labFit.lines.map((ln, li) => (
                  <div key={li}>{ln}</div>
                ))}
              </div>
            )}

            {/* 累计数 */}
            <div
              style={{
                position: "absolute",
                left: 46,
                top: 84 + L.dy + (132 - L.numFs),
                whiteSpace: "nowrap",
                opacity: hin * (1 - he),
                transform: `translateY(${(16 * (1 - hin)).toFixed(2)}px) scale(${(1 + 0.06 * bump).toFixed(4)})`,
                transformOrigin: "left bottom",
              }}
            >
              <span data-fx-role="reading" style={{ fontSize: L.numFs, fontWeight: 700, lineHeight: 1, letterSpacing: -2, fontVariantNumeric: "tabular-nums", color: numCol }}>
                {num}
              </span>
              {L.unit && <span style={{ fontSize: L.unitFs, fontWeight: 600, color: "rgba(247,239,227,.75)" }}> {L.unit}</span>}
            </div>

            {/* 图例 */}
            <div style={{ position: "absolute", left: L.lgX, top: L.lgY, fontSize: L.lgFs, color: bare ? "rgba(247,239,227,.88)" : "rgba(247,239,227,.6)", whiteSpace: "nowrap", opacity: 0.9 * bEoc(Pr(0, 0.35, 0.5)) * (1 - he) }}>
              <span style={{ display: "inline-block", width: lgSw, height: lgSw, borderRadius: 3, verticalAlign: -1, marginRight: 8, background: "rgba(247,232,210,.32)" }} />
              之前累计&nbsp;&nbsp;&nbsp;
              <span style={{ display: "inline-block", width: lgSw, height: lgSw, borderRadius: 3, verticalAlign: -1, marginRight: 8, background: OR }} />
              本次新增
            </div>

            <svg width={B_PW} height={L.H1} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} aria-hidden>
              {lines}
              <polyline
                points={pts.map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(" ")}
                fill="none"
                style={{ stroke: OR }}
                strokeWidth={2.5}
                strokeDasharray="2 9"
                strokeLinecap="round"
                opacity={pts.length > 1 ? (0.85 * (1 - le)).toFixed(3) : 0}
              />
              {dots}
            </svg>

            {els}

            {hasConcl && (
              <>
                <div style={{ position: "absolute", left: 48, top: L.ry, height: 2, width: 484 * rp, background: "rgba(247,239,227,.22)", opacity: 1 - ex(0.05) }} />
                {L.pf.lines.map((_, li) => (
                  <div key={li} style={{ position: "absolute", left: 48, top: L.wrapTop + li * L.lineH, width: 500, height: L.lineH, overflow: "hidden" }}>
                    <div
                      data-fx-role="label"
                      style={{
                        position: "absolute",
                        left: 0,
                        top: 4 * (L.pf.fs / 84),
                        fontSize: L.pf.fs,
                        fontWeight: 800,
                        letterSpacing: 10 * (L.pf.fs / 84),
                        lineHeight: 1,
                        whiteSpace: "nowrap",
                        transformOrigin: "left top",
                        transform: L.pf.sq < 1 ? `scaleX(${L.pf.sq.toFixed(4)})` : undefined,
                      }}
                    >
                      {pChars[li].map((ch) => {
                        const idx = ci++;
                        const cp = bEoc(Pr(PAT, 0.15 + step * idx, 0.45));
                        return (
                          <span
                            key={idx}
                            style={{
                              display: "inline-block",
                              whiteSpace: "pre",
                              transform: `translateY(${(100 * (1 - cp) - 60 * ce).toFixed(2)}%)`,
                              opacity: 1 - ce,
                              color: idx >= hotFrom ? OR : "#FFF6EA",
                            }}
                          >
                            {ch}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {punchEn && (
                  <div
                    style={{
                      position: "absolute",
                      left: 52,
                      top: L.engTop,
                      fontSize: L.enFs,
                      fontWeight: 600,
                      color: OR,
                      whiteSpace: "nowrap",
                      opacity: ep * (1 - ce),
                      letterSpacing: enLs,
                      transformOrigin: "left top",
                      transform: enSq < 1 ? `scaleX(${enSq.toFixed(4)})` : undefined,
                    }}
                  >
                    {punchEn}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function CompoundBars(props: EffectProps<CompoundBarsParams>) {
  // 醒目 · 垫底板:整张换成参考作品的「复利柱」底板(见 CompoundBarsPlate);关着时原版 DOM 一点不变
  return useEmph() === "plate" ? <CompoundBarsPlate {...props} /> : <CompoundBarsClassic {...props} />;
}

export const compoundBarsDef: EffectDef<CompoundBarsParams> = {
  id: "compound-bars",
  vTier: "half",

  name: "CompoundBars",
  description: "复利堆 · 柱子逐根长高,新增高亮、继承压暗,越加越多",
  tags: ["堆叠累积", "生长描画", "滚动计数"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    kicker: "EN KICKER",
    kickerZh: "什么在越积越厚",
    adds: "2|3|5|8",
    times: "0.2|1.4|2.6|3.8",
    unit: "份",
    totalLabel: "累计",
    punch: "结论巨字",
    punchEn: "EN",
    punchAt: 3.8,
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
        { label: "居中", value: "center" },
        { label: "右侧", value: "right" },
      ],
    },
    { key: "kicker", label: "眉题(英文等宽)", type: "text" },
    { key: "kickerZh", label: "眉题中文小注", type: "text" },
    { key: "adds", label: "每次新增量(| 分隔,越往后越大 = 复利)", type: "text" },
    { key: "times", label: "每根长出秒(| 分隔,踩台词开口)", type: "text" },
    { key: "totalLabel", label: "累计数的名目", type: "text" },
    { key: "unit", label: "累计数的单位", type: "text" },
    { key: "punch", label: "结论巨字(可空)", type: "text" },
    { key: "punchEn", label: "结论 EN 小字", type: "text" },
    { key: "punchAt", label: "巨字砸下秒(卡点)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: CompoundBars,
};

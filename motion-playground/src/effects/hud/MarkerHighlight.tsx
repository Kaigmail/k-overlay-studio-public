import type { EffectDef, EffectProps } from "../types";
import type { CSSProperties, ReactNode } from "react";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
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
} from "./accent";

export interface MarkerHighlightParams {
  theme: "dark" | "light";
  position: "top" | "bottom" | "left" | "right";
  style: "marker" | "underline" | "circle";
  text: string; // 用 *...* 标记要圈注的关键词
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

/** 把 *关键词* 包成 mk-key,马克笔/下划线扫过;红笔模式额外画一圈手绘椭圆 */
function render(text: string, circle: boolean) {
  return text.split(/(\*[^*]+\*)/).map((seg, i) =>
    seg.startsWith("*") && seg.endsWith("*") ? (
      <span className="mk-key" key={i}>
        {seg.slice(1, -1)}
        {circle && (
          <svg className="mk-ring" viewBox="0 0 120 60" preserveAspectRatio="none" aria-hidden="true">
            {/* 起笔在右上、收笔越过起点:像真人随手画的圈 */}
            <path pathLength={100} d="M74,7 C33,3 8,13 8,30 C8,47 34,56 62,56 C92,56 113,46 113,29 C113,13 92,5 56,8" />
          </svg>
        )}
      </span>
    ) : (
      <span key={i}>{seg}</span>
    ),
  );
}

function MarkerHighlight({ params, playToken }: EffectProps<MarkerHighlightParams>) {
  return useEmph() === "plate"
    ? <MarkerHighlightPlate params={params} playToken={playToken} />
    : <MarkerHighlightMark params={params} playToken={playToken} />;
}

/* ── 垫底板版:逐条照搬隔离 Opus 一次性作品(marker-highlight board.html)的 renderAt,画面是 t 的纯函数 ──
   两种笔触:荧光笔从左扫过(扫之前字微糊、扫过变清楚、黄底深字)/ 手绘红圈(抖线、字变暖)。
   style=marker 时按关键词交替用这两种(和参考作品一致),circle 全用红圈,underline 全用手绘下划线。 */
const mkClamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mkProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : mkClamp((t - a) / (b - a))); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const outCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const inOutCubic = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const outBack = (p: number) => { const c = 1.4; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
const inCubic = (p: number) => p * p * p;
/** 确定性哈希噪声(抖线用,代替随机数) */
const hash = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

function pathFrom(pts: number[][], tail?: [number, number]) {
  let d = "M" + pts[0][0].toFixed(2) + " " + pts[0][1].toFixed(2);
  for (let k = 1; k < pts.length - 1; k++) {
    const mx = (pts[k][0] + pts[k + 1][0]) / 2, my = (pts[k][1] + pts[k + 1][1]) / 2;
    d += " Q" + pts[k][0].toFixed(2) + " " + pts[k][1].toFixed(2) + " " + mx.toFixed(2) + " " + my.toFixed(2);
  }
  const L = pts[pts.length - 1];
  d += " L" + (L[0] + (tail?.[0] ?? 0)).toFixed(2) + " " + (L[1] + (tail?.[1] ?? 0)).toFixed(2);
  return d;
}
/** 手绘圈:比一圈多一点、半径微抖、略微外旋,收笔带个小勾 */
function ringD(w: number, h: number, boil: number) {
  const cx = w / 2 + 1, cy = h / 2 + 4, rx = w / 2 + 16, ry = h / 2 + 7;
  const pts: number[][] = [], N = 44, start = Math.PI * 1.08, turn = Math.PI * 2 * 1.12;
  for (let i = 0; i <= N; i++) {
    const u = i / N, a = start + turn * u;
    const drift = 1 + 0.06 * u;
    const j = (hash(i + boil * 53) - 0.5) * 2.2;
    const tilt = -0.05;
    const x = Math.cos(a) * rx * drift + j, y = Math.sin(a) * ry * drift + j * 0.6;
    pts.push([cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]);
  }
  return pathFrom(pts, [14, -10]);
}
/** 手绘下划线(underline 档):同一套抖线,从左往右一笔带过、尾巴微微上挑 */
function underlineD(w: number, h: number, boil: number) {
  const pts: number[][] = [], N = 18;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const j = (hash(i + boil * 53) - 0.5) * 2.2;
    pts.push([-8 + (w + 14) * u, h * 0.9 + Math.sin(u * Math.PI) * 3 - u * 5 + j * 0.6]);
  }
  return pathFrom(pts, [10, -7]);
}

const MK_YELLOW = "#FFD23F";
const MK_RED = "#FF5B4A";
const MK_INK = [247, 243, 236];
const MK_FS = 64;
const MK_FS_MIN = 44;
const MK_LS = 2; // letter-spacing
const MK_PAD_L = 52, MK_PAD_R = 40;
const MK_RING_GAP = 16; // 红圈关键词和旁边的字/左边色条留的空(参考作品 #m2 margin-left)
const MK_FACE_X = 700;
const MK_V_MARGIN = 48;
/** 字宽估算(em):全角 1,拉丁大写/数字 0.66,小写 0.56,空格 0.3,其他 0.4 */
function mkCharEm(c: string) {
  if ((c.codePointAt(0) ?? 0) >= 0x2e80) return 1;
  if (c === " ") return 0.3;
  if (/[A-Z0-9]/.test(c)) return 0.66;
  if (/[a-z]/.test(c)) return 0.56;
  return 0.4;
}
type MkChar = { c: string; key: number }; // key = 关键词序号,-1 = 普通字
type MkKind = "marker" | "ring" | "underline";

/** 卡片(缩放前)最大宽:按画幅、锚点、缩放、水平偏移推算,不越人脸线 / 不出画。
 *  横版人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:拉大就真的变大,手动拖开就锁住卡宽只平移;
 *  出画(离边 MK_V_MARGIN)按真实 scale、offsetX 算。 */
function mkMaxWidth(vertical: boolean, position: string, s: number, ox: number) {
  if (vertical) return mkWidthWithin(1080, position, s, ox, MK_V_MARGIN, false);
  return Math.min(mkWidthWithin(1920, position, 1, 0, 1920 - MK_FACE_X, true), mkWidthWithin(1920, position, s, ox, MK_V_MARGIN, false));
}

/** 左右锚点:远端边不越过离画面边 lim 的线;居中:face=true 时还要避开人脸,false 只防出画 */
function mkWidthWithin(SW: number, position: string, s: number, ox: number, lim: number, face: boolean) {
  if (position === "left") return (SW - lim - 120 - ox) / s;
  if (position === "right") {
    // 右锚点从右边缘缩放(右缘固定往左长):左缘 = 右缘 − W·s
    return (SW - 120 + ox - lim) / s;
  }
  // top / bottom:水平居中,卡心 = 画面中线 + ox
  const cx = SW / 2 + ox;
  const edge = Math.min(cx - MK_V_MARGIN, SW - MK_V_MARGIN - cx);
  if (!face) return (2 * edge) / s;
  // 横版:卡整块放在人脸左边或右边;卡心压在人脸上(没拖开)时退回原卡的 760 上限
  const side = cx <= 960 ? MK_FACE_X - cx : cx - (SW - MK_FACE_X);
  const w = (2 * Math.min(side, edge)) / s;
  return w >= 360 ? w : Math.min(760, (2 * edge) / s);
}

/** 一行的宽(px):字宽 + 字距 + 红圈关键词两侧留空 */
function mkLineW(chars: MkChar[], fs: number, kinds: MkKind[]) {
  let w = 0;
  chars.forEach((ch, i) => {
    w += mkCharEm(ch.c) * fs + MK_LS;
    if (ch.key >= 0 && kinds[ch.key] === "ring") {
      const prev = chars[i - 1], next = chars[i + 1];
      if (!prev || prev.key !== ch.key) w += MK_RING_GAP; // 行首也留:圈往外凸,别压到左边那道色条
      if (next && next.key !== ch.key) w += MK_RING_GAP;
    }
  });
  return w * 1.03; // 估算留点余量
}

/** 一行拆两行:最均衡、不拆英文单词、行首不放标点、尽量不拆关键词 */
function mkSplit(chars: MkChar[], fs: number, kinds: MkKind[]) {
  let best: { at: number; cost: number } | null = null;
  for (let i = 1; i < chars.length; i++) {
    const a = chars[i - 1], b = chars[i];
    if (/[A-Za-z0-9]/.test(a.c) && /[A-Za-z0-9]/.test(b.c)) continue;
    if (/[，。、！？：；,.!?:;）)」』》]/.test(b.c)) continue;
    const m = Math.max(mkLineW(chars.slice(0, i), fs, kinds), mkLineW(chars.slice(i), fs, kinds));
    const cost = m * (a.key >= 0 && a.key === b.key ? 1.3 : 1);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  return best ? [chars.slice(0, best.at), chars.slice(best.at)] : [chars];
}

/** 排版:每行能一行就一行;放不下先拆两行,还放不下再缩字号(≥44);44 都放不下就按宽度贪心多折几行 */
function mkLayout(rows: MkChar[][], avail: number, kinds: MkKind[]) {
  const tryAt = (fs: number) => {
    const out: MkChar[][] = [];
    for (const r of rows) {
      if (mkLineW(r, fs, kinds) <= avail) { out.push(r); continue; }
      const two = mkSplit(r, fs, kinds);
      if (two.length < 2 || two.some((l) => mkLineW(l, fs, kinds) > avail)) return null;
      out.push(...two);
    }
    return out;
  };
  for (let fs = MK_FS; fs >= MK_FS_MIN; fs--) {
    const lines = tryAt(fs);
    if (lines) return { fs, lines };
  }
  // 贪心按「块」装行:关键词整段、英文单词整个算一块,标点粘在前一块上(行首不放标点);
  // 关键词本身比一行还宽才拆成单字
  const lines: MkChar[][] = [];
  for (const r of rows) {
    const atoms: MkChar[][] = [];
    r.forEach((ch, i) => {
      const prev = r[i - 1];
      const last = atoms[atoms.length - 1];
      const glue = last && prev && (
        (ch.key >= 0 && ch.key === prev.key) ||
        (/[A-Za-z0-9]/.test(ch.c) && /[A-Za-z0-9]/.test(prev.c)) ||
        /[，。、！？：；,.!?:;）)」』》]/.test(ch.c));
      if (glue) last.push(ch); else atoms.push([ch]);
    });
    const pieces = atoms.flatMap((a) => (mkLineW(a, MK_FS_MIN, kinds) > avail ? a.map((c) => [c]) : [a]));
    let cur: MkChar[] = [];
    for (const a of pieces) {
      if (cur.length && mkLineW([...cur, ...a], MK_FS_MIN, kinds) > avail) { lines.push(cur); cur = []; }
      cur.push(...a);
    }
    if (cur.length) lines.push(cur);
  }
  return { fs: MK_FS_MIN, lines };
}

function MarkerHighlightPlate({ params, playToken }: EffectProps<MarkerHighlightParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板,左侧色条/荧光笔/红圈是内容保留
  const { position, style, text, accent } = params;
  const t = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:圈注时刻(kT)和起止秒数不动,动作本身按它加快
  // 以 a 为起点、o0~o1 秒(按 1 倍速写)的进度
  const P = (a: number, o0: number, o1: number) => mkProg(t, a + o0 / spd, a + o1 / spd);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const end = (params as { __end?: number }).__end;
  const dur = typeof end === "number" ? end - (params.__start ?? 0) : null;
  const END = dur ?? Infinity;
  const OUT = END - 0.5 / spd;
  const OUT0 = END - 0.5; // 圈注排程用(排程不随速度变)

  // ── 解析:空格或 | = 换行,*关键词* = 圈注 ──
  const rows: MkChar[][] = [];
  let nk = 0;
  (text ?? "").split(/[|\s]+/).filter(Boolean).forEach((row) => {
    const r: MkChar[] = [];
    row.split(/(\*[^*]+\*)/).forEach((seg) => {
      const isKey = seg.length > 2 && seg.startsWith("*") && seg.endsWith("*");
      const key = isKey ? nk++ : -1;
      Array.from(isKey ? seg.slice(1, -1) : seg).forEach((c) => r.push({ c, key }));
    });
    if (r.length) rows.push(r);
  });
  const kinds: MkKind[] = Array.from({ length: nk }, (_, k) =>
    style === "circle" ? "ring" : style === "underline" ? "underline" : k % 2 === 0 ? "marker" : "ring",
  );
  // 圈注时刻:参考作品 0.95 / 2.45,间隔 1.5s;关键词多就收紧(≥0.8s),卡太短就整体压进退场前
  let gap = nk > 1 ? Math.max(0.8, Math.min(1.5, 4 / (nk - 1))) : 1.5;
  if (Number.isFinite(OUT) && nk > 1) gap = Math.max(0.3, Math.min(gap, (OUT0 - 0.95 - 0.8) / (nk - 1)));
  const kT = (k: number) => 0.95 + k * gap;

  // ── 排版 ──
  const extra = params as { scale?: number; __scale?: number };
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  // 锁住版式(默认):断行按没拖动时的宽算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const limR = mkMaxWidth(vertical, position, s, params.offsetX ?? 0) * 0.97;
  const lim0 = mkMaxWidth(vertical, position, s, 0) * 0.97;
  const maxW = params.reflowOnDrag ? limR : lim0;
  const { fs, lines } = mkLayout(rows, maxW - MK_PAD_L - MK_PAD_R, kinds);
  const W = Math.ceil(Math.max(...lines.map((l) => mkLineW(l, fs, kinds)), 0) + MK_PAD_L + MK_PAD_R);
  const fitX = lockFit(params.reflowOnDrag, limR, lim0, W);
  const h = fs * 1.32;

  // ── 底板进出 ──
  const vis = t < END;
  const pin = outCubic(P(0, 0, 0.3));
  const pout = inCubic(mkProg(t, OUT + 0.1 / spd, END));
  const ruleS = outCubic(P(0, 0.05, 0.4)) * (1 - inCubic(P(OUT, 0, 0.3)));
  const shimmer = Math.sin(t * spd * 9) * 0.5 + 0.5;
  const boil = Math.floor(t * spd * 7); // 7fps 抖线 = 手绘的生命感

  const renderKey = (k: number, str: string, wPx: number, ml: number, mr: number, pk: number): ReactNode => {
    const T = kT(k);
    const kind = kinds[k];
    if (kind === "marker") {
      // 荧光笔:字先微糊+重影,笔从左扫过变清楚,落笔轻轻一弹;常驻每 3.6s 掠过一道柔光;退场向右收回
      const sw = inOutCubic(P(T, 0, 0.4));
      const ret = inOutCubic(P(OUT, 0, 0.28));
      const fuzz = 1 - outCubic(P(T, 0.05, 0.4));
      const barScale = sw * (1 - ret);
      const inkL = ret > 0 ? ret * 100 : 0, inkR = (1 - sw) * 100;
      const pop = Math.sin(Math.PI * P(T, 0.3, 0.6)) * 0.06;
      const gp = ((((t - T) * spd - 0.8) % 3.6 + 3.6) % 3.6) / 1.1;
      return (
        <span key={pk} style={{ position: "relative", display: "inline-block", marginLeft: ml, marginRight: mr, transform: `scale(${(1 + pop).toFixed(4)})` }}>
          <span style={{
            position: "absolute", left: -8, right: -6, top: "22%", bottom: "6%", background: MK_YELLOW,
            borderRadius: "6px 10px 5px 12px / 10px 6px 12px 5px", overflow: "hidden", zIndex: 0,
            transformOrigin: ret > 0 ? "100% 50%" : "0% 50%", transform: `scaleX(${barScale.toFixed(4)}) rotate(-1.2deg)`,
          }}>
            <span style={{
              position: "absolute", top: 0, bottom: 0, width: 90,
              background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.55), rgba(255,255,255,0))",
              opacity: (t - T) * spd > 0.8 && gp < 1 ? 1 : 0, left: -100 + gp * (wPx + 200),
            }} />
          </span>
          <span style={{
            position: "relative", zIndex: 1, display: "inline-block",
            filter: fuzz > 0.001 ? `blur(${(fuzz * (1.1 + shimmer * 0.5)).toFixed(2)}px)` : "none",
            textShadow: fuzz > 0.001
              ? `${(fuzz * 5).toFixed(2)}px 0 rgba(247,243,236,.35), ${(-fuzz * 4).toFixed(2)}px 1px rgba(247,243,236,.25)`
              : "none",
          }}>{str}</span>
          <span style={{
            position: "absolute", left: 0, top: 0, zIndex: 2, color: "#1A140C", whiteSpace: "nowrap",
            clipPath: `inset(-10% ${inkR.toFixed(2)}% -10% ${inkL.toFixed(2)}%)`, visibility: barScale > 0.001 ? "visible" : "hidden",
          }}>{str}</span>
        </span>
      );
    }
    // 手绘圈 / 手绘下划线:一笔画出,落笔轻弹,字随之变暖;常驻抖线;退场擦掉
    const isRing = kind === "ring";
    const draw = inOutCubic(P(T, 0, isRing ? 0.55 : 0.4));
    const undraw = inCubic(P(OUT, 0, 0.25));
    const pop = Math.sin(Math.PI * P(T, 0.45, 0.75)) * 0.05;
    const warm = outCubic(P(T, 0.4, 0.8)) * (1 - undraw);
    const col = `rgb(${MK_INK[0]},${Math.round(MK_INK[1] - 26 * warm)},${Math.round(MK_INK[2] - 36 * warm)})`;
    return (
      <span key={pk} style={{ position: "relative", display: "inline-block", marginLeft: ml, marginRight: mr, transform: `scale(${(1 + pop).toFixed(4)})` }}>
        <span style={{ display: "inline-block", color: col }}>{str}</span>
        <svg width={wPx} height={h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", zIndex: 3, pointerEvents: "none", visibility: draw > 0 ? "visible" : "hidden" }}>
          <path
            d={isRing ? ringD(wPx, h, boil) : underlineD(wPx, h, boil)}
            pathLength={1} fill="none" stroke={isRing ? MK_RED : MK_YELLOW} strokeWidth={isRing ? 5 : 6}
            strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={(1 - draw - undraw).toFixed(4)}
          />
        </svg>
      </span>
    );
  };

  const lineStyle = (i: number): CSSProperties => {
    // 各行 0.3s 内依次弹入(参考作品两行:0–0.26 / 0.06–0.30)
    const a = outBack(P(0, 0.06 * i, 0.26 + 0.04 * i));
    return {
      position: "relative", color: "rgb(247,243,236)", fontSize: fs, fontWeight: 600, lineHeight: 1.32,
      letterSpacing: MK_LS, whiteSpace: "nowrap", marginTop: i ? 6 : 0,
      opacity: mkClamp(a * 1.4), transform: `translateY(${((1 - a) * 22).toFixed(2)}px)`,
    };
  };

  return (
    // 有终点时退场由自己收,行内 opacity:1 盖掉 hud.css 通用的 [data-outro] .hud 淡出;右锚点从右边缘放大(换卡居中时交给 CSS)
    <div data-fx-role="group" className={`hud hud-anchor hud-anchor--${position}`} style={{ ...offsetVars(params), ...(dur != null ? { opacity: 1 } : null), ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}>
      <div style={{
        zoom: fitX < 1 ? fitX : undefined,
        position: "relative", width: W, padding: `34px ${MK_PAD_R}px 36px ${MK_PAD_L}px`, boxSizing: "border-box", borderRadius: 22,
        background: bare ? undefined : "linear-gradient(160deg, rgba(30,27,24,.86), rgba(16,14,13,.84))",
        boxShadow: bare ? undefined : "0 18px 50px rgba(0,0,0,.28), inset 0 1px 0 rgba(255,255,255,.08)",
        filter: bare ? BARE_SHADOW : undefined,
        fontFamily: 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)',
        visibility: vis ? "visible" : "hidden", opacity: pin * (1 - pout), transformOrigin: "0% 100%",
        transform: `translateY(${((1 - pin) * 28 + pout * 24).toFixed(2)}px) scale(${(0.97 + 0.03 * pin).toFixed(4)})`,
      }}>
        <div style={{
          position: "absolute", left: 22, top: 40, bottom: 40, width: 5, borderRadius: 3,
          background: ACCENT_VAR[accent] ?? MK_YELLOW, transformOrigin: "50% 0", transform: `scaleY(${ruleS.toFixed(4)})`,
        }} />
        <div data-fx-role="label">
          {lines.map((ln, li) => {
            // 按关键词把一行切成若干段
            const parts: { key: number; chars: MkChar[] }[] = [];
            ln.forEach((ch) => {
              const last = parts[parts.length - 1];
              if (last && last.key === ch.key) last.chars.push(ch);
              else parts.push({ key: ch.key, chars: [ch] });
            });
            return (
              <div key={li} style={lineStyle(li)}>
                {parts.map((p, pi) => {
                  const str = p.chars.map((c) => c.c).join("");
                  if (p.key < 0) return <span key={pi}>{str}</span>;
                  const ring = kinds[p.key] === "ring";
                  const wPx = p.chars.reduce((w, c) => w + mkCharEm(c.c) * fs + MK_LS, 0);
                  return renderKey(p.key, str, wPx, ring ? MK_RING_GAP : 0, ring && pi < parts.length - 1 ? MK_RING_GAP : 0, pi);
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MarkerHighlightMark({ params, playToken }: EffectProps<MarkerHighlightParams>) {
  const { theme, position, style, text, accent } = params;
  void theme;
  const entered = useEnter(playToken);
  return (
    <div
      data-fx-role="group" className={`hud ${glassClass(params.glass)} mk ${style === "underline" ? "is-underline" : ""} ${style === "circle" ? "is-circle" : ""} hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      <div data-fx-role="label" className="mk-line">
        {/* 空格或 | = 手动换行,敲几个空格就分几行 */}
        {text
          .split(/[|\s]+/)
          .filter(Boolean)
          .map((line, li) => (
            <div className="mk-row" key={li}>
              {render(line, style === "circle")}
            </div>
          ))}
      </div>
    </div>
  );
}

export const markerHighlightDef: EffectDef<MarkerHighlightParams> = {
  id: "marker-highlight",
  name: "MarkerHighlight",
  description: "关键词圈注 · 马克笔/下划线扫过重点",
  tags: ["扫过点亮", "生长描画"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "top",
    style: "marker",
    text: "一整句话里,用马克笔圈出*最重要的那几个字*。",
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
        { label: "顶部留白", value: "top" },
        { label: "底部居中", value: "bottom" },
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
      ],
    },
    {
      key: "style",
      label: "圈注样式",
      type: "select",
      options: [
        { label: "马克笔", value: "marker" },
        { label: "下划线", value: "underline" },
        { label: "红笔画圈", value: "circle" },
      ],
    },
    { key: "text", label: "文字(*关键词* 圈注,敲空格 = 换行)", type: "text" },
    { key: "accent", label: "圈注色", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: MarkerHighlight,
};

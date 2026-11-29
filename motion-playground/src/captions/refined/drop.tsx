/**
 * 落字回弹 · 精修版(语义:到来 / 落地 / 出现)
 *
 * 核心动法沿用原版「字从上方落下 + 轻微回弹」,改成有重量的真实下落:
 * - 普通字:重力加速落下(不是缓出滑入),触地一瞬压扁,再弹起一个很小的二次落地,然后完全静止
 * - 强调词:比自己的位置晚一拍、从更高处落下,更重;触地压扁更深,同行的字被震得往下一沉再回位,
 *   落点下方一道强调色的「着地线」向两边散开后消失,词本身落地一瞬提亮再沉回强调色
 * - 停留:落定就是落定,纹丝不动(和 bounce 的上浮呼吸区分开)
 * - 退场:逐字继续往下掉出画面并淡出(重力方向一致),最后一个字恰在句末收完
 *
 * 参数映射:captionDetailA = 下落高度,captionDetailB = 着地冲击(压扁、震动)。
 */
import { baselinePin, clamp, easeInCubic, easeOutCubic, exitProgress, lerp, mixColor, ring, type GlyphFrame, type RefinedCtx, type RefinedGroup, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const STAGGER = 0.036;
const LINE_GAP = 0.16;
const FALL = 0.28;      // 普通字下落时长
const DROP_H = 64;      // 普通字下落高度(参考字号 px)
const HOP = 0.07;       // 二次弹起高度 / 下落高度
const EM_WAIT = 0.2;    // 强调词比自己的错峰位置晚出发
const EM_FALL = 0.36;
const EM_H = 150;
const OUT_DUR = 0.26;
const OUT_STAG = 0.012;
const MIN_HOLD = 0.3;

const charStart = (u: RefinedUnit) => u.line * LINE_GAP + u.lineSeq * STAGGER;
const emStart = (l: RefinedLayout, g: number) => charStart(l.groups[g].units[0]) + EM_WAIT;
const emLand = (l: RefinedLayout, g: number) => emStart(l, g) + EM_FALL;
const lastSeq = (l: RefinedLayout) => l.units.length - 1;

/**
 * 重力下落 + 一次小弹跳。返回 y(负 = 在上方)、下落进度 s(0..1)、触地后经过的秒数(两次触地取最近一次)
 */
function fall(lt: number, T: number, h: number) {
  if (lt < T) {
    const s = clamp(lt / T);
    return { y: -h * (1 - s * s), s, k: -1, w: 0 };
  }
  const g = (2 * h) / (T * T);
  const hb = h * HOP, up = Math.sqrt((2 * hb) / g), v0 = g * up;
  const a = lt - T;
  if (a < 2 * up) return { y: -(v0 * a - 0.5 * g * a * a), s: 1, k: a, w: 1 };
  // 二次触地:冲击只剩三成
  return { y: 0, s: 1, k: a - 2 * up, w: 0.3 };
}

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const px = l.px;
  let color: string | undefined;
  const st = u.em ? emStart(l, u.group) : charStart(u);
  const T = u.em ? EM_FALL : FALL;
  const h = (u.em ? EM_H : DROP_H) * px * A;
  const lt = t - st;
  const f = fall(lt, T, h);
  let y = f.y;
  const x = 0;
  const o = easeOutCubic(lt / 0.1);
  // 下落时顺着速度方向微微拉长,触地瞬间压扁再回位
  const stretch = f.k < 0 ? 0.07 * f.s * f.s : 0;
  const squash = f.k >= 0 ? (u.em ? 0.22 : 0.13) * B * f.w * Math.exp(-f.k * 16) * Math.cos(f.k * 28) : 0;
  const sy = 1 + stretch - squash;
  const sx = 1 - stretch * 0.5 + squash * 0.7;
  y += baselinePin(l, u, sy);
  const blur = f.k < 0 ? 3.5 * px * f.s * f.s : 0;

  if (u.em) {
    const k = t - emLand(l, u.group);
    color = mixColor(c.color, '#ffffff', k > 0 ? 0.75 * Math.exp(-k * 7) : 0.15);
  } else {
    // 强调词落地:同一行的字被震得往下一沉再回位(按距离衰减)
    for (const g of l.groups) {
      const k = t - emLand(l, g.index);
      if (g.line !== u.line || k <= 0 || lt < T) continue;
      const fallOff = Math.exp(-Math.abs(u.cx - g.cx) / (220 * px));
      y += 6 * px * B * fallOff * ring(k, 7, 11, 0.6);
    }
  }

  // 退场:继续往下掉出去
  const q = easeInCubic(exitProgress(t, dur, u.seq, lastSeq(l), OUT_DUR, OUT_STAG));
  let oo = o;
  if (q > 0) { oo *= 1 - q; y += 30 * px * q; }
  return { o: oo, x, y, sx, sy, blur: blur + 3 * px * q, color };
}

/** 着地线:强调词落地时在脚下向两边散开的一道强调色细线,随即消失;落地前有一团渐浓的接触影 */
function groundLine(c: RefinedCtx, g: RefinedGroup) {
  const { t, layout: l } = c;
  const land = emLand(l, g.index);
  const k = t - land;
  const pre = clamp((t - emStart(l, g.index)) / EM_FALL);
  const lineOp = k > 0 ? Math.exp(-k * 5) : 0;
  const shadowOp = k > 0 ? 0.35 * Math.exp(-k * 6) : 0.35 * pre * pre;
  const common = { position: 'absolute' as const, left: '-8%', right: '-8%', pointerEvents: 'none' as const };
  return <>
    <span aria-hidden="true" style={{ ...common, height: `${(0.22 * l.fontPx).toFixed(2)}px`, bottom: `${(-0.06 * l.fontPx).toFixed(2)}px`,
      background: 'radial-gradient(ellipse at center, rgba(0,0,0,.7), rgba(0,0,0,0) 70%)',
      opacity: shadowOp, transform: `scaleX(${lerp(0.35, 1, pre).toFixed(4)})` }} />
    <span aria-hidden="true" style={{ ...common, height: `${Math.max(2, 3 * l.px).toFixed(2)}px`, bottom: `${(0.02 * l.fontPx).toFixed(2)}px`,
      borderRadius: 2, background: `linear-gradient(90deg, transparent, ${c.color} 30%, ${c.color} 70%, transparent)`,
      opacity: lineOp, transform: `scaleX(${lerp(0.5, 1.5, easeOutCubic(k / 0.4)).toFixed(4)})` }} />
  </>;
}

export const dropRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 1.16,
  weight: 700,
  emWeight: 800,
  letterSpacing: 0.04,
  readEm: 16,
  emOrigin: '50% 50%',
  needSeconds(l) {
    const hopT = 2 * Math.sqrt(HOP) * FALL;
    const lastStart = Math.max(0, ...l.units.filter(u => !u.em).map(charStart));
    const lastLand = Math.max(0, ...l.groups.map(g => emLand(l, g.index)));
    const enterEnd = Math.max(lastStart + FALL + hopT + 0.1, l.groups.length ? lastLand + 0.35 : 0);
    return enterEnd + MIN_HOLD + OUT_DUR + lastSeq(l) * OUT_STAG;
  },
  glyph,
  groupDecor: groundLine,
};

/**
 * 翻转入场 · 精修版(语义:反转 / 转折 / 对比 / 发现)
 *
 * 核心动法沿用原版「字形沿横轴逐个翻入」,做成翻牌:
 * - 普通字:逐字绕水平轴从「躺平」(-95°)翻立起来,弹簧略翻过头(约 +12°)再回正;
 *   侧着的时候变暗(受光面转开),立正时亮起来——有真实的 3D 翻牌感
 * - 强调词 = 一次「反转」:先和普通字一样以正文色翻进来,停一拍后整词再翻一次面——
 *   前半程翻走正文色那面,后半程翻出强调色那面,翻出瞬间微微放大、提亮
 * - 停留:不动
 * - 退场:逐字向后翻倒(上沿往里倒)并变暗淡出,最后一个字恰在句末收完
 *
 * 参数映射:captionDetailA = 翻转角度,captionDetailB = 透视强度(越大越立体)。
 */
import { clamp, easeInCubic, easeInQuad, easeOutCubic, exitProgress, lerp, mixColor, spring, type GlyphFrame, type RefinedCtx, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const STAGGER = 0.042;
const LINE_GAP = 0.16;
const TURN_WAIT = 0.42;  // 强调词翻进来后,隔这么久再「反转」
const TURN_HALF = 0.11;  // 反转前半程(翻走旧面)
const OUT_DUR = 0.26;
const OUT_STAG = 0.014;
const MIN_HOLD = 0.3;

const charStart = (u: RefinedUnit) => u.line * LINE_GAP + u.lineSeq * STAGGER;
/** 强调词反转开始时刻(组内逐字错开一点,像一排翻牌依次翻) */
const turnStart = (l: RefinedLayout, u: RefinedUnit) => {
  const g = l.groups[u.group];
  return charStart(g.units[g.units.length - 1]) + TURN_WAIT + g.units.indexOf(u) * 0.05;
};
const lastSeq = (l: RefinedLayout) => l.units.length - 1;

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const px = l.px;
  const fs = l.fontPx * (u.em ? l.emScale : 1);
  const lt = t - charStart(u);
  const e = spring(lt, 2.1, 0.48);
  let rx = (1 - e) * -95 * A;
  let s = 1, color: string | undefined;
  let o = lt > 0 ? easeOutCubic(lt / 0.05) : 0;

  if (u.em) {
    const k = t - turnStart(l, u);
    // k < 0:还是普通字颜色那一面(color 不设,跟正文同色)
    if (k < 0) color = undefined;
    else if (k < TURN_HALF) {
      rx = 90 * easeInQuad(k / TURN_HALF);            // 正文色那面翻走
      s = 1 + 0.06 * (k / TURN_HALF);
    } else {
      const k2 = k - TURN_HALF;
      rx = -90 * (1 - spring(k2, 2.6, 0.45));         // 强调色那面翻出来
      color = mixColor(c.color, '#ffffff', 0.6 * Math.exp(-k2 * 6));
      s = 1 + 0.06 * Math.exp(-k2 * 5);
    }
  }

  // 退场:向后翻倒
  const q = easeInCubic(exitProgress(t, dur, u.seq, lastSeq(l), OUT_DUR, OUT_STAG));
  if (q > 0) { rx += 88 * q; o *= 1 - clamp((q - 0.4) / 0.6); }

  // 侧面变暗:越接近 90° 越暗
  const side = Math.abs(Math.sin((rx * Math.PI) / 180));
  o *= 1 - 0.45 * side * side;
  const blur = side > 0.6 ? (side - 0.6) * 4 * px : 0;
  return { o, x: 0, y: 0, sx: s, sy: s, blur, color, rx: Math.abs(rx) < 0.01 ? 0 : rx, persp: fs * lerp(9, 4, clamp((B - 0.5) / 1.5)) };
}

export const flipRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 1.14,
  weight: 700,
  emWeight: 800,
  letterSpacing: 0.05,
  readEm: 16,
  emOrigin: '50% 50%',
  needSeconds(l) {
    const lastStart = Math.max(0, ...l.units.map(charStart));
    const lastTurn = Math.max(0, ...l.units.filter(u => u.em).map(u => turnStart(l, u)));
    const enterEnd = Math.max(lastStart + 0.45, l.groups.length ? lastTurn + TURN_HALF + 0.35 : 0);
    return enterEnd + MIN_HOLD + OUT_DUR + lastSeq(l) * OUT_STAG;
  },
  glyph,
};

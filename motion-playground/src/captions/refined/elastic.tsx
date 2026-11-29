/**
 * 弹性拉伸 · 精修版(语义:弹性 / 活力 / 适应 / 轻松)
 *
 * 核心动法沿用原版「横向拉伸 + 纵向压缩后恢复」,做成有体积感的橡皮:
 * - 普通字:逐字从「压扁摊平」(横宽纵扁)弹起,欠阻尼弹簧,纵向冲过头时横向随之收窄
 *   (近似体积守恒),字底始终钉在基线上——像软糖落在桌面上
 * - 强调词:被从左端「拉长」出来——整个词先横向拉到 0.2 倍宽再像橡皮筋一样弹回,
 *   来回晃几下才定住,颜色在弹回时从白变成强调色
 * - 停留:不动(弹性只在进出两头,停留不晃,读字不累)
 * - 退场:逐字被压回扁平(纵向压到底、横向摊开)并淡出,像橡皮被按回桌面
 *
 * 参数映射:captionDetailA = 拉伸幅度,captionDetailB = 弹性(越大来回晃得越多)。
 */
import { baselinePin, clamp, easeInCubic, easeOutCubic, exitProgress, lerp, mixColor, spring, type GlyphFrame, type RefinedCtx, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const STAGGER = 0.04;
const LINE_GAP = 0.16;
const EM_WAIT = 0.18;
const OUT_DUR = 0.22;
const OUT_STAG = 0.012;
const MIN_HOLD = 0.3;

const charStart = (u: RefinedUnit) => u.line * LINE_GAP + u.lineSeq * STAGGER;
const emStart = (l: RefinedLayout, g: number) => charStart(l.groups[g].units[0]) + EM_WAIT;
const lastSeq = (l: RefinedLayout) => l.units.length - 1;
/** 弹性越大阻尼越小 */
const zetaOf = (B: number, base: number) => clamp(base / Math.max(0.3, B), 0.12, 0.9);

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const px = l.px;
  let o: number, x = 0, sx: number, sy: number, color: string | undefined;

  if (!u.em) {
    const lt = t - charStart(u);
    const e = spring(lt, 2.3, zetaOf(B, 0.34));
    sy = lerp(0.12, 1, e);
    // 体积感:纵向多出来多少,横向就收多少(幅度受 A 控制)
    sx = 1 + (1 - sy) * 0.85 * A;
    o = easeOutCubic(lt / 0.07);
  } else {
    const g = l.groups[u.group];
    const et = t - emStart(l, u.group);
    const e = spring(et, 1.8, zetaOf(B, 0.3));
    const S = lerp(1 - 0.8 * Math.min(1, A), 1, e);  // 整个词的横向倍数
    const left = g.cx - g.w / 2;
    x = (u.cx - left) * (S - 1);               // 以词的左端为原点拉伸
    sx = S;
    sy = 1 + (1 - S) * 0.35;                   // 拉窄时纵向鼓起一点,拉宽时变扁
    o = easeOutCubic(et / 0.06);
    color = mixColor(c.color, '#ffffff', 1 - easeOutCubic(et / 0.35));
  }

  // 退场:按回桌面
  const q = easeInCubic(exitProgress(t, dur, u.seq, lastSeq(l), OUT_DUR, OUT_STAG));
  if (q > 0) {
    sy *= lerp(1, 0.06, q);
    sx *= lerp(1, 1.35, q);
    o *= 1 - clamp((q - 0.35) / 0.65);
  }
  const y = baselinePin(l, u, sy);
  // 压得很扁时加一点横向模糊感(只在动作中,停留时为 0)
  const blur = Math.abs(1 - sy) > 0.25 ? 1.2 * px * (Math.abs(1 - sy) - 0.25) : 0;
  return { o, x, y, sx, sy, blur, color };
}

export const elasticRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 1.16,
  weight: 800,
  emWeight: 900,
  letterSpacing: 0.04,
  readEm: 16,
  emOrigin: '50% 50%',
  needSeconds(l) {
    const lastStart = Math.max(0, ...l.units.filter(u => !u.em).map(charStart));
    const lastEm = Math.max(0, ...l.groups.map(g => emStart(l, g.index)));
    const enterEnd = Math.max(lastStart + 0.45, l.groups.length ? lastEm + 0.6 : 0);
    return enterEnd + MIN_HOLD + OUT_DUR + lastSeq(l) * OUT_STAG;
  },
  glyph,
};

/**
 * 缩放推进 · 精修版(语义:成长 / 推进 / 递进 / 进步)
 *
 * 核心动法沿用原版「字形从小到大推进后停稳」,只走纵深一个轴(不上下、不左右):
 * - 普通字:逐字从远处(0.3 倍 + 景深模糊)推到眼前,指数缓出——前段快、末段长长地刹住,没有过冲
 * - 强调词:最后一个推到,从更远处冲上来并越过一点(约 1.06 倍)再退回定住,颜色由白推成强调色;
 *   推到那一刻整句被「带」得往前一涌(整体 +2%)再回落
 * - 停留:整句像镜头慢推一样极缓慢地放大 2.5%(推进感,不晃不跳)
 * - 退场:整句穿过镜头——逐字放大、模糊、淡出,往观众身后飞走
 *
 * 参数映射:captionDetailA = 纵深距离(起始越小越远),captionDetailB = 强调词冲过头的幅度。
 */
import { clamp, easeInCubic, easeOutCubic, easeOutExpo, exitProgress, lerp, mixColor, ring, spring, wholeScaleOffset, type GlyphFrame, type RefinedCtx, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const STAGGER = 0.045;
const LINE_GAP = 0.18;
const IN = 0.55;
const EM_WAIT = 0.16;
const OUT_DUR = 0.24;
const OUT_STAG = 0.008;
const MIN_HOLD = 0.3;
const DOLLY = 0.025;

const charStart = (u: RefinedUnit) => u.line * LINE_GAP + u.lineSeq * STAGGER;
const lastNormalStart = (l: RefinedLayout) => Math.max(0, ...l.units.filter(u => !u.em).map(charStart));
/** 强调词:尽量排在普通字之后最后推上来(空位最多等 0.5 秒) */
const emStart = (l: RefinedLayout, g: number) => {
  const own = charStart(l.groups[g].units[0]);
  return Math.min(Math.max(own + EM_WAIT, lastNormalStart(l) + 0.12), own + 0.5) + g * 0.12;
};
const emArrive = (l: RefinedLayout, g: number) => emStart(l, g) + 0.2;
const lastSeq = (l: RefinedLayout) => l.units.length - 1;

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const px = l.px;
  const from = clamp(1 - 0.7 * A, 0.05, 0.95);
  let s: number, o: number, blur: number, color: string | undefined, gx = 0;

  if (!u.em) {
    const lt = t - charStart(u);
    const p = easeOutExpo(lt / IN);
    s = lerp(from, 1, p);
    o = easeOutCubic(lt / 0.22);
    blur = (1 - p) * 9 * px;
  } else {
    const et = t - emStart(l, u.group);
    const sp = spring(et, 1.9, 0.64 - 0.15 * clamp(B - 1, -1, 1));
    s = lerp(from * 0.5, 1, sp);
    o = easeOutCubic(et / 0.14);
    blur = (1 - easeOutCubic(et / 0.3)) * 12 * px;
    color = mixColor(c.color, '#ffffff', 1 - easeOutCubic(et / 0.45));
    // 整个词绕词中心缩放,字不各自缩成一团
    const g = l.groups[u.group];
    gx = (u.cx - g.cx) * (s - 1);
  }

  // 整句纵深:强调词推到时一涌,停留时镜头慢推
  let S = 1 + DOLLY * (easeOutCubic(t / dur) - 1);
  for (const g of l.groups) S += 0.02 * ring(t - emArrive(l, g.index), 2.2, 5, 0) * (t > emArrive(l, g.index) ? 1 : 0);
  let [x, y] = wholeScaleOffset(l, u, S);
  x += gx * S;
  let sc = s * S;

  // 退场:穿过镜头
  const q = easeInCubic(exitProgress(t, dur, u.seq, lastSeq(l), OUT_DUR, OUT_STAG));
  if (q > 0) {
    const Sq = 1 + 0.3 * q;
    const [dx, dy] = wholeScaleOffset(l, u, Sq);
    x += dx; y += dy; sc *= Sq; o *= 1 - q; blur += 7 * px * q;
  }
  return { o, x, y, sx: sc, sy: sc, blur, color };
}

export const zoomRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 1.18,
  weight: 600,
  emWeight: 800,
  letterSpacing: 0.05,
  readEm: 16,
  emOrigin: '50% 50%',
  needSeconds(l) {
    const normEnd = lastNormalStart(l) + IN * 0.7;
    const emEnd = l.groups.length ? Math.max(...l.groups.map(g => emStart(l, g.index))) + 0.6 : 0;
    return Math.max(normEnd, emEnd) + MIN_HOLD + OUT_DUR + lastSeq(l) * OUT_STAG;
  },
  glyph,
};

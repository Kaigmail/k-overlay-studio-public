/**
 * 逐字浮现 · 精修版(讲解 / 叙述:安静、可信,不抢话)
 *
 * - 普通字:逐字从下方 18px 柔和浮起 + 去模糊,五次方缓出,无过冲——像呼吸,不像弹跳
 * - 强调词:在它的错峰位置之后「停半拍」(0.18s)才浮起,行程更长、更慢;
 *   先以白色出现,再慢慢「亮」成强调色(颜色晚于形体 0.22s 到位)——讲解里的「点亮」
 * - 停留:整句以极慢速度上浮 1.5px,强调词不动
 * - 退场:整句(按行轻错峰)一起淡出 + 上抬 8px + 微模糊,干净在句末收完
 *
 * 参数映射(沿用原版语义):captionDetailA = 起始模糊 + 错峰间隔倍数,captionDetailB = 上浮距离。
 */
import { clamp, easeInCubic, easeOutCubic, easeOutQuint, lerp, mixColor, tailProgress, type GlyphFrame, type RefinedCtx, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const STAGGER = 0.045;
const LINE_GAP = 0.2;
const RISE = 0.6;       // 普通字浮起时长
const EM_WAIT = 0.18;   // 强调词多等的半拍
const EM_RISE = 0.8;
const EM_TINT = 0.22;   // 颜色比形体晚到
const OUT_DUR = 0.34;
const OUT_LINE = 0.05;
const MIN_HOLD = 0.3;

const stag = (A: number) => STAGGER * Math.max(0.3, A);
const charStart = (u: RefinedUnit, A: number) => u.line * LINE_GAP + u.lineSeq * stag(A) + (u.em ? EM_WAIT : 0);

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const px = l.px;
  const lt = t - charStart(u, A);
  let o: number, y: number, s = 1, blur: number, color: string | undefined;
  if (!u.em) {
    const p = easeOutQuint(lt / RISE);
    o = easeOutCubic(lt / 0.36);
    y = (1 - p) * 18 * px * B;
    blur = (1 - easeOutCubic(lt / 0.42)) * 6 * px * A;
  } else {
    const p = easeOutQuint(lt / EM_RISE);
    o = easeOutCubic(lt / 0.42);
    y = (1 - p) * 26 * px * B;
    s = lerp(0.94, 1, p);
    blur = (1 - easeOutCubic(lt / 0.5)) * 7 * px * A;
    color = mixColor('#ffffff', c.color, easeOutCubic((lt - EM_TINT) / 0.45));
  }
  y -= 1.5 * px * clamp(t / dur);
  const q = easeInCubic(tailProgress(t, dur + u.line * OUT_LINE - (l.lines.length - 1) * OUT_LINE, OUT_DUR));
  if (q > 0) { o *= 1 - q; y -= 8 * px * q; blur += 4 * px * q; }
  return { o, x: 0, y, sx: s, sy: s, blur, color };
}

export const revealRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 58 / 52,
  weight: 500,
  emWeight: 700,
  letterSpacing: 0.05,
  readEm: 16,
  emOrigin: '50% 80%',
  needSeconds(l: RefinedLayout) {
    const end = Math.max(0, ...l.units.map(u => charStart(u, 1) + (u.em ? EM_TINT + 0.45 : RISE * 0.7)));
    return end + MIN_HOLD + OUT_DUR + (l.lines.length - 1) * OUT_LINE;
  },
  glyph,
};

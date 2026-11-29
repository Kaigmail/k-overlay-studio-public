/**
 * 横向滑入 · 精修版(语义:切换 / 接下来 / 流程:镜头横移,画面从一侧滑进来)
 *
 * 核心动法沿用原版「字形带倾斜从侧面依次滑入」,做成有惯性的横移镜头:
 * - 普通字:逐字从侧面滑进,指数缓出(前快后长刹车);滑行时字身前倾 + 横向轻拉长(速度感),
 *   刹住时惯性让字身反向微倾一下再回正——像车停稳那一下
 * - 强调词:晚一拍、从远得多的地方「甩」进来(从自己的槽位边上冒出,不压前面的字),冲过落点几像素再拉回;身后拖一道强调色速度线,
 *   词到位时速度线缩进词里消失,词由白沉成强调色
 * - 停留:整句沿滑入方向极慢平移 3px(镜头还在缓缓跟拍)
 * - 退场:不回头——顺着同一方向继续滑走(领头的字先走),加速 + 前倾 + 淡出,句末收完
 * 参数映射:captionDetailA = 滑行距离,captionDetailB = 前倾角度。direction=right 时从右往左。
 */
import { clamp, easeInCubic, easeOutCubic, easeOutExpo, exitProgress, isRightward, lerp, mixColor, spring, type GlyphFrame, type RefinedCtx, type RefinedGroup, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const STAGGER = 0.03;
const LINE_GAP = 0.16;
const TRAVEL = 0.5;      // 普通字滑行时长
const EM_WAIT = 0.16;    // 强调词比自己的错峰位置晚这么多
const EM_TRAVEL = 0.42;
const OUT_DUR = 0.24;
const OUT_STAG = 0.012;
const MIN_HOLD = 0.3;

const charStart = (u: RefinedUnit) => u.line * LINE_GAP + u.lineSeq * STAGGER;
const emStart = (l: RefinedLayout, g: number) => charStart(l.groups[g].units[0]) + EM_WAIT;
const lastSeq = (l: RefinedLayout) => l.units.length - 1;

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const px = l.px, dir = isRightward(l) ? 1 : -1; // dir = 字来的那一侧
  let o: number, x: number, sx = 1, blur = 0, skew: number, color: string | undefined, mask: string | undefined;
  if (!u.em) {
    const lt = t - charStart(u);
    const p = easeOutExpo(lt / TRAVEL);
    o = easeOutCubic(lt / 0.16);
    x = dir * (1 - p) * 70 * px * A;
    const v = 1 - easeOutCubic(lt / 0.28); // 速度感,前段大
    sx = 1 + 0.18 * v;
    blur = 3.5 * px * v;
    // 前倾 → 刹车时反向微倾 → 回正
    skew = dir * 16 * B * (1 - spring(lt, 2.2, 0.48));
  } else {
    const st = emStart(l, u.group);
    const lt = t - st;
    const p = spring(lt, 2.4, 0.78); // 很轻的过冲:冲过落点一点再拉回
    o = easeOutCubic(lt / 0.08);
    x = dir * (1 - p) * 160 * px * A;
    // 从自己的「槽位」边上冒出来:越过本组落点外沿的部分遮掉,不压到前面已经停好的字
    const g = l.groups[u.group];
    const gEdge = dir < 0 ? g.cx - g.w / 2 : g.cx + g.w / 2;
    const uLeft = u.cx - u.w / 2 + x;
    const b = gEdge - uLeft; // 遮罩边界(本字局部坐标,px)
    const F = 6 * px;
    if (dir < 0 ? b > 0.5 : b < u.w - 0.5) mask = dir < 0
      ? `linear-gradient(to right, transparent ${b.toFixed(1)}px, #000 ${(b + F).toFixed(1)}px)`
      : `linear-gradient(to right, #000 ${(b - F).toFixed(1)}px, transparent ${b.toFixed(1)}px)`;
    const v = 1 - easeOutCubic(lt / 0.22);
    sx = 1 + 0.16 * v;
    blur = 4 * px * v;
    skew = dir * 22 * B * (1 - spring(lt, 2.6, 0.42));
    color = mixColor(c.color, '#ffffff', lt < 0.2 ? 0.85 : 0.85 * Math.exp(-(lt - 0.2) * 6));
  }
  // 停留:顺着来势极慢平移 3px
  x -= dir * 3 * px * clamp(t / dur);
  // 退场:顺同一方向滑走,领头的字先走
  const q = easeInCubic(exitProgress(t, dur, lastSeq(l) - u.seq, lastSeq(l), OUT_DUR, OUT_STAG));
  if (q > 0) { o *= 1 - q; x -= dir * 46 * px * A * q; skew += dir * 14 * B * q; sx *= 1 + 0.2 * q; blur += 3 * px * q; }
  return { o, x, y: 0, sx, sy: 1, blur, color, skew, mask };
}

/** 强调词身后的速度线:词甩进来时拖在身后,到位时缩进词里 */
function speedLine(c: RefinedCtx, g: RefinedGroup) {
  const { t, dur, layout: l, detailA: A } = c;
  const right = isRightward(l);
  const lt = t - emStart(l, g.index);
  if (lt <= 0 || lt > 0.5 || t > dur) return null;
  const len = 1 - easeOutCubic(lt / 0.36);   // 相对词宽的长度
  const w = g.w * (0.3 + 0.9 * len) * Math.min(1.4, A);
  const op = clamp(lt / 0.05) * (1 - clamp((lt - 0.3) / 0.2));
  return <span aria-hidden="true" style={{
    position: 'absolute', top: '96%', height: `${Math.max(2, 3 * l.px).toFixed(2)}px`, width: `${w.toFixed(1)}px`,
    [right ? 'left' : 'right']: '100%', marginRight: right ? undefined : `${(-0.15 * g.w).toFixed(1)}px`, marginLeft: right ? `${(-0.15 * g.w).toFixed(1)}px` : undefined,
    borderRadius: '3px', pointerEvents: 'none',
    background: `linear-gradient(${right ? 'to left' : 'to right'}, transparent, ${c.color})`,
    boxShadow: `0 0 ${(6 * l.px).toFixed(1)}px ${c.color}`,
    opacity: Number(op.toFixed(3)),
    transform: `translateX(${(right ? -1 : 1) * lerp(0, 0.4, 1 - len) * g.w}px)`,
  }} />;
}

export const slideRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 60 / 52,
  weight: 600,
  emWeight: 800,
  letterSpacing: 0.04,
  readEm: 16,
  emOrigin: '50% 60%',
  needSeconds(l) {
    const lastStart = Math.max(0, ...l.units.map(charStart));
    const lastEm = Math.max(0, ...l.groups.map(g => emStart(l, g.index)));
    return Math.max(lastStart + TRAVEL * 0.7, l.groups.length ? lastEm + EM_TRAVEL : 0) + MIN_HOLD + OUT_DUR + lastSeq(l) * OUT_STAG;
  },
  glyph,
  groupDecor: speedLine,
};

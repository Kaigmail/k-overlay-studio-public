/**
 * 旋入归位 · 精修版(语义:路径 / 探索 / 方向 / 变化)
 *
 * 核心动法沿用原版「字形沿小弧线旋转归位」,做成真正绕一个支点转的弧线:
 * - 普通字:每个字绕自己正下方的支点,从左下方沿圆弧摆上来归位,字身始终贴着弧线的切线方向;
 *   阻尼弹簧收尾,轻轻过冲两三度再定住。逐字错峰,像一排指针依次拨正
 * - 强调词:普通字归位后等一拍,整个词作为一个整体,绕词下方更大的支点从「反方向」(右下)旋进来,
 *   身后拖一条强调色的弧形轨迹(语义「路径」),落位后轨迹顺着弧线收掉
 * - 停留:完全静止
 * - 退场:每个字绕支点继续顺时针转出一小段并淡出(不是原路退回),逐字错峰在句末收完
 *
 * 参数映射:captionDetailA = 弧线半径,captionDetailB = 旋入角度。
 */
import type { ReactNode } from 'react';
import { clamp, easeInCubic, easeOutCubic, exitProgress, spring, type GlyphFrame, type RefinedCtx, type RefinedGroup, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const STAGGER = 0.032;
const LINE_GAP = 0.12;
const IN_ANGLE = -58;     // 普通字从左下方摆上来
const EM_ANGLE = 72;      // 强调词从右下方反向旋进
const EM_BEAT = 0.2;
const EM_GAP = 0.2;
const OUT_ANGLE = 22;
const OUT_DUR = 0.26;
const OUT_STAG = 0.012;
const MIN_HOLD = 0.3;
const TRAIL_LAG = 0.22;   // 轨迹尾巴比词晚多少秒

const rad = (d: number) => (d * Math.PI) / 180;
const charStart = (u: RefinedUnit) => u.line * LINE_GAP + u.lineSeq * STAGGER;
const normalEnd = (l: RefinedLayout) => Math.max(0, ...l.units.filter(u => !u.em).map(charStart));
const emStart = (l: RefinedLayout, g: number) => normalEnd(l) + EM_BEAT + g * EM_GAP;
const lastSeq = (l: RefinedLayout) => l.units.length - 1;
const radius = (c: RefinedCtx) => 0.85 * c.layout.fontPx * Math.max(0.3, c.detailA);
const emRadius = (c: RefinedCtx, g: RefinedGroup) => Math.max(1.4 * c.layout.fontPx, g.w * 0.6) * Math.max(0.3, c.detailA);

/** 强调词组在设计时间 t 的旋转角(度) */
const emAngle = (c: RefinedCtx, g: number, t: number) => EM_ANGLE * Math.max(0.2, c.detailB) * (1 - spring(t - emStart(c.layout, g), 1.8, 0.55));

/** 点 (dx,0) 绕其下方 R 处的支点转 θ 后,相对原位的位移 */
function orbitOffset(dx: number, R: number, th: number): [number, number] {
  const a = rad(th), cs = Math.cos(a), sn = Math.sin(a);
  return [dx * cs + R * sn - dx, dx * sn + R - R * cs];
}

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailB: B } = c;
  let th: number, R: number, dx = 0, o: number;
  if (!u.em) {
    const lt = t - charStart(u);
    th = IN_ANGLE * Math.max(0.2, B) * (1 - spring(lt, 2.2, 0.68));
    R = radius(c);
    o = easeOutCubic(lt / 0.14);
  } else {
    const g = l.groups[u.group];
    th = emAngle(c, u.group, t);
    R = emRadius(c, g);
    dx = u.cx - g.cx;
    o = easeOutCubic((t - emStart(l, u.group)) / 0.12);
  }
  // 退场:顺着来时方向继续转出去
  const q = easeInCubic(exitProgress(t, dur, u.seq, lastSeq(l), OUT_DUR, OUT_STAG));
  if (q > 0) { th += OUT_ANGLE * q; o *= 1 - easeOutCubic(q); }
  const [x, y] = orbitOffset(dx, R, th);
  return { o, x, y, sx: 1, sy: 1, rot: th, blur: 0, color: u.em ? c.color : undefined };
}

/** 强调词身后的弧形轨迹:彗星尾,落位后顺弧线收掉 */
function trail(c: RefinedCtx, g: RefinedGroup): ReactNode {
  const { t, dur, layout: l } = c;
  const k = t - emStart(l, g.index);
  if (k <= 0 || t > dur) return null;
  const R = emRadius(c, g);
  const head = emAngle(c, g.index, t), tail = emAngle(c, g.index, Math.max(emStart(l, g.index), t - TRAIL_LAG));
  if (Math.abs(tail - head) < 0.4) return null;
  const pt = (th: number) => { const [x, y] = orbitOffset(0, R, th); return `${x.toFixed(2)} ${y.toFixed(2)}`; };
  const fade = 1 - clamp((k - 0.5) / 0.3);
  const sweep = head < tail ? 0 : 1;
  return <svg aria-hidden="true" width="1" height="1" style={{ position: 'absolute', left: '50%', top: '50%', overflow: 'visible', pointerEvents: 'none', zIndex: -1 }}>
    <path d={`M ${pt(tail)} A ${R.toFixed(2)} ${R.toFixed(2)} 0 0 ${sweep} ${pt(head)}`} fill="none" stroke={c.color}
      strokeWidth={Math.max(2, 4 * l.px)} strokeLinecap="round" opacity={(0.8 * fade).toFixed(3)} />
  </svg>;
}

export const orbitRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 58 / 52,
  weight: 600,
  emWeight: 800,
  letterSpacing: 0.04,
  readEm: 16,
  needSeconds(l) {
    const enterEnd = l.groups.length ? emStart(l, l.groups.length - 1) + 0.5 : normalEnd(l) + 0.4;
    return enterEnd + MIN_HOLD + OUT_DUR + lastSeq(l) * OUT_STAG;
  },
  glyph,
  groupDecor: trail,
};

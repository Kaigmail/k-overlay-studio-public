/**
 * 错落排版 · 精修版(语义:引用 / 金句 / 观点 / 反思)
 *
 * 核心动法沿用原版「分段左右交替错位滑入 + 强调词微倾斜 + 色带标记」,做成杂志引语的排版感:
 * - 以「段」为单位动(强调词把句子切成几段),不是逐字蹦:每段从左/右交替、带一点由下往上,
 *   用长尾的指数缓出慢慢「滑」到位,段内字有极小错峰,读起来是一整块在走,节奏从容
 * - 两行时两行左右错开约 0.3 个字(错落),像排版里的悬挂缩进
 * - 强调词:所有普通段到位后等一拍,从略大(1.16×)收到原大,同时整个词绕自己中心倾斜到 -2°;
 *   身后一条强调色胶带从左往右贴上(压在字的下半截,不挡字)
 * - 停留:完全静止
 * - 退场:胶带先往右收走,整句随即淡出并上移 6px,在句末收完
 *
 * 字体:沿用原版错落排版的衬线字(captions.css 的 SimSun/Songti),「字体」参数可覆盖。
 * 参数映射:captionDetailA = 滑入距离,captionDetailB = 强调词倾斜角度。
 */
import type { ReactNode } from 'react';
import { clamp, easeInCubic, easeOutCubic, easeOutExpo, lerp, spring, tailProgress, type GlyphFrame, type RefinedCtx, type RefinedGroup, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const SEG_GAP = 0.11;    // 相邻普通段的间隔
const CHAR_STAG = 0.012; // 段内字的极小错峰
const GLIDE = 0.6;
const EM_BEAT = 0.24;
const EM_GAP = 0.18;
const TAPE_DELAY = 0.1;
const TAPE = 0.36;
const OUT = 0.32;
const MIN_HOLD = 0.35;
const STAGGER_EM = 0.3;  // 两行左右错开(em)
const TILT = -2;

interface Seg { order: number; index: number }
const cache = new WeakMap<RefinedLayout, Map<RefinedUnit, Seg>>();
/** 按出场顺序把字分段:换行、进出强调词都算新的一段;普通段单独编号(决定左右交替) */
function segs(l: RefinedLayout) {
  const hit = cache.get(l);
  if (hit) return hit;
  const m = new Map<RefinedUnit, Seg>();
  let normal = -1, idx = 0, prev: RefinedUnit | undefined;
  for (const u of l.units) {
    const fresh = !prev || prev.line !== u.line || prev.em !== u.em || prev.group !== u.group;
    if (fresh) { idx = 0; if (!u.em) normal++; }
    m.set(u, { order: u.em ? -1 : normal, index: idx++ });
    prev = u;
  }
  cache.set(l, m);
  return m;
}
const normalCount = (l: RefinedLayout) => Math.max(0, ...[...segs(l).values()].map(s => s.order + 1));
const emStart = (l: RefinedLayout, g: number) => Math.max(0, normalCount(l) - 1) * SEG_GAP + EM_BEAT + g * EM_GAP;
const tilt = (c: RefinedCtx, g: number) => TILT * c.detailB * easeOutCubic((c.t - emStart(c.layout, g)) / 0.4);

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A } = c;
  const px = l.px;
  const sg = segs(l).get(u)!;
  const lines = l.lines.length;
  let x = lines > 1 ? (u.line === 0 ? -1 : 1) * STAGGER_EM * l.fontPx / 2 : 0;
  let y = 0, o: number, s = 1, rot = 0, blur = 0;
  if (!u.em) {
    const lt = t - sg.order * SEG_GAP - sg.index * CHAR_STAG;
    const p = easeOutExpo(lt / GLIDE);
    const dir = sg.order % 2 ? 1 : -1;
    x += dir * (1 - p) * 34 * px * A;
    y += (1 - p) * 10 * px * A;
    o = easeOutCubic(lt / 0.3);
    blur = (1 - easeOutCubic(lt / 0.25)) * 2 * px;
  } else {
    const g = l.groups[u.group];
    const k = t - emStart(l, u.group);
    s = lerp(1.16, 1, spring(k, 2.4, 0.78));
    o = easeOutCubic(k / 0.18);
    rot = tilt(c, u.group);
    // 整个词绕词中心倾斜:每个字按离中心的距离补纵向位移,并补整体缩放的横向位移
    const dx = u.cx - g.cx;
    y += dx * Math.sin((rot * Math.PI) / 180);
    x += dx * (s - 1);
  }
  const q = easeInCubic(clamp((tailProgress(t, dur, OUT) - 0.25) / 0.75));
  if (q > 0) { o *= 1 - q; y -= 6 * px * q; }
  return { o, x, y, sx: s, sy: s, rot, blur };
}

/** 强调词下半截的色带:从左贴上,退场时往右收走 */
function tape(c: RefinedCtx, g: RefinedGroup): ReactNode {
  const { t, dur, layout: l } = c;
  const k = t - emStart(l, g.index) - TAPE_DELAY;
  if (k <= 0) return null;
  const qo = easeInCubic(clamp(tailProgress(t, dur, OUT) / 0.5));
  const leaving = qo > 0;
  const shift = l.lines.length > 1 ? (g.line === 0 ? -1 : 1) * STAGGER_EM * l.fontPx / 2 : 0;
  return <span aria-hidden="true" style={{
    position: 'absolute', left: '-0.12em', right: '-0.12em', bottom: '0.02em', height: '0.4em',
    background: c.color, opacity: 0.88, zIndex: -1, pointerEvents: 'none', borderRadius: '0.06em',
    boxShadow: '0 2px 8px rgba(0,0,0,.3)',
    transformOrigin: leaving ? '100% 50%' : '0 50%',
    transform: `translateX(${shift.toFixed(2)}px) rotate(${tilt(c, g.index).toFixed(2)}deg) scaleX(${(leaving ? 1 - qo : easeOutCubic(k / TAPE)).toFixed(4)})`,
  }} />;
}

export const editorialRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 64 / 52,
  weight: 700,
  emWeight: 900,
  letterSpacing: 0.03,
  // 金句更愿意排成两行错落
  readEm: 13,
  needSeconds(l) {
    const enterEnd = l.groups.length ? emStart(l, l.groups.length - 1) + TAPE_DELAY + TAPE : (normalCount(l) - 1) * SEG_GAP + GLIDE * 0.6;
    return enterEnd + MIN_HOLD + OUT;
  },
  glyph,
  groupDecor: tape,
};

/**
 * 荧光标记 · 精修版(重点 / 原则:像有人拿荧光笔在字幕上划了一道)
 *
 * - 文字先出:逐字快速淡入 + 6px 上移,0.3s 内整句可读
 * - 停半拍后,荧光带从左往右「涂」过重点:有强调词只涂强调词,没有就整行涂;
 *   多处依次涂。带子略微倾斜、两端圆头、颜色有浓淡(像真的马克笔),
 *   涂过的字从白变深色(深字压亮底,对比最高),描边换成浅色细边
 * - 涂完那一下带子轻轻「压实」(纵向 1.06→1)
 * - 停留:静止
 * - 退场:整句连带子一起淡出 + 上抬 6px,在句末收完
 *
 * 参数映射:captionDetailA = 荧光带高度倍数,captionDetailB = 荧光带浓度倍数(和原版一致)。
 */
import type { ReactNode } from 'react';
import { clamp, easeInCubic, easeInOutCubic, easeOutCubic, mixColor, tailProgress, type GlyphFrame, type RefinedCtx, type RefinedGroup, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const STAGGER = 0.016;
const LINE_GAP = 0.1;
const IN = 0.2;
const BEAT = 0.16;      // 文字到齐后停半拍再涂
const GAP = 0.12;       // 多处之间
const OUT = 0.3;
const HOLD = 0.35;
const INK = '#17150c';

const charStart = (u: RefinedUnit) => u.line * LINE_GAP + u.lineSeq * STAGGER;
/** 涂一段的时长:随宽度,带一个最短 */
const strokeDur = (w: number, l: RefinedLayout) => 0.26 + (w / l.px) / 2600;

interface Target { line: number; units: RefinedUnit[]; left: number; w: number; t0: number; t1: number }
const cache = new WeakMap<RefinedLayout, Target[]>();
function targets(l: RefinedLayout): Target[] {
  const hit = cache.get(l);
  if (hit) return hit;
  const textIn = Math.max(0, ...l.units.map(charStart)) + IN;
  const raw = l.groups.length
    ? l.groups.map(g => ({ line: g.line, units: g.units }))
    : l.lines.map((row, line) => ({ line, units: row }));
  let t = textIn + BEAT;
  const out = raw.map(r => {
    const left = r.units[0].cx - r.units[0].w / 2, right = r.units[r.units.length - 1].cx + r.units[r.units.length - 1].w / 2;
    const w = right - left, d = strokeDur(w, l);
    const tg = { ...r, left, w, t0: t, t1: t + d };
    t += d + GAP;
    return tg;
  });
  cache.set(l, out);
  return out;
}
const targetOf = (l: RefinedLayout, u: RefinedUnit) => targets(l).find(x => x.units.includes(u));
/** 涂抹前沿进度(0→1,按宽度) */
const sweep = (tg: Target, t: number) => easeInOutCubic((t - tg.t0) / (tg.t1 - tg.t0));

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l } = c;
  const px = l.px;
  const lt = t - charStart(u);
  const e = easeOutCubic(lt / IN);
  let o = e, y = (1 - e) * 6 * px;
  let color: string | undefined, shadow: string | undefined;
  const tg = targetOf(l, u);
  if (tg) {
    // 字中心被带子盖过后变深
    const at = (u.cx - tg.left) / Math.max(1, tg.w);
    const k = clamp((sweep(tg, t) - at) / 0.08 + 0.5);
    if (k > 0) {
      color = mixColor('#ffffff', INK, k);
      shadow = k >= 1 ? `0 0 ${(1.2 * px).toFixed(2)}px rgba(255,255,255,.35)` : undefined;
    }
  }
  const q = easeInCubic(tailProgress(t, dur, OUT));
  if (q > 0) { o *= 1 - q; y -= 6 * px * q; }
  return { o, x: 0, y, sx: 1, sy: 1, blur: 0, color, shadow };
}

function band(c: RefinedCtx, tg: Target | undefined): ReactNode {
  if (!tg) return null;
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const p = sweep(tg, t);
  if (p <= 0) return null;
  const settle = 1 + 0.06 * (1 - easeOutCubic((t - tg.t1) / 0.25)) * (t > tg.t1 ? 1 : 0);
  const q = easeInCubic(tailProgress(t, dur, OUT));
  const h = clamp(0.78 * Math.max(0.3, A), 0.3, 1.05);
  const dense = clamp(0.94 * Math.max(0.2, B), 0.2, 1);
  return <span aria-hidden="true" style={{
    position: 'absolute', left: '-0.08em', right: '-0.1em', top: `${(50 - h * 50).toFixed(1)}%`, height: `${(h * 100).toFixed(1)}%`,
    zIndex: -1, pointerEvents: 'none', borderRadius: '0.22em 0.12em 0.2em 0.1em',
    background: `linear-gradient(100deg, ${c.color} 0%, ${mixColor(c.color, '#ffffff', 0.18)} 45%, ${c.color} 70%, ${mixColor(c.color, '#000000', 0.06)} 100%)`,
    opacity: Number((dense * (1 - q)).toFixed(3)),
    transformOrigin: '0 50%',
    transform: `translateY(${(-6 * l.px * q).toFixed(2)}px) rotate(-1.2deg) skewX(-8deg) scale(${p.toFixed(4)},${settle.toFixed(4)})`,
    boxShadow: '0 2px 10px rgba(0,0,0,.25)',
  }} />;
}

export const highlightRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 56 / 52,
  weight: 600,
  emWeight: 800,
  letterSpacing: 0.04,
  readEm: 16,
  needSeconds(l) {
    const ts = targets(l);
    return (ts.length ? ts[ts.length - 1].t1 + 0.25 : 0.4) + HOLD + OUT;
  },
  glyph,
  groupDecor: (c, g: RefinedGroup) => band(c, targets(c.layout).find(x => x.units === g.units)),
  lineDecor: (c, line) => c.layout.groups.length ? null : band(c, targets(c.layout).find(x => x.line === line)),
};

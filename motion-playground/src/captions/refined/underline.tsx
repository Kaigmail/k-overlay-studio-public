/**
 * 下划线划入 · 精修版(结论 / 确认:编辑拿笔在结论下面划了一道)
 *
 * - 文字先出:整行一起淡入 + 5px 上移(第二行晚 0.08s),先能读
 * - 停半拍后,一道手写笔触从左往右划过:略带弧度、起笔细收笔圆、笔尖是墨水软边;
 *   有强调词:只划强调词,划过的字同时染成强调色,紧接着第二道短笔「再确认一次」(双下划线);
 *   没有强调词:每行划一道细线,依次划
 * - 停留:静止
 * - 退场:笔画从起笔端往收笔端收走,同时整句淡出,在句末收完
 *
 * 参数映射:captionDetailA = 笔画粗细倍数,captionDetailB = 笔画离字的距离倍数(和原版一致)。
 */
import type { ReactNode } from 'react';
import { clamp, easeInCubic, easeInOutCubic, easeOutCubic, mixColor, tailProgress, type GlyphFrame, type RefinedCtx, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const LINE_GAP = 0.08;
const IN = 0.24;
const BEAT = 0.14;
const GAP = 0.1;
const SECOND = 0.1;     // 第二道笔比第一道晚
const OUT = 0.3;
const HOLD = 0.35;

const strokeDur = (w: number, l: RefinedLayout) => 0.24 + (w / l.px) / 2400;

interface Target { line: number; units: RefinedUnit[]; left: number; w: number; t0: number; t1: number; em: boolean }
const cache = new WeakMap<RefinedLayout, Target[]>();
function targets(l: RefinedLayout): Target[] {
  const hit = cache.get(l);
  if (hit) return hit;
  const em = l.groups.length > 0;
  const raw = em ? l.groups.map(g => ({ line: g.line, units: g.units })) : l.lines.map((row, line) => ({ line, units: row }));
  let t = (l.lines.length - 1) * LINE_GAP + IN + BEAT;
  const out = raw.map(r => {
    const a = r.units[0], b = r.units[r.units.length - 1];
    const left = a.cx - a.w / 2, w = b.cx + b.w / 2 - left, d = strokeDur(w, l);
    const tg = { ...r, left, w, t0: t, t1: t + d, em };
    t += d + (em ? SECOND : 0) + GAP;
    return tg;
  });
  cache.set(l, out);
  return out;
}
const draw = (tg: Target, t: number, delay = 0) => easeInOutCubic((t - tg.t0 - delay) / (tg.t1 - tg.t0));

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l } = c;
  const px = l.px;
  const e = easeOutCubic((t - u.line * LINE_GAP) / IN);
  let o = e, y = (1 - e) * 5 * px;
  let color: string | undefined;
  if (u.em) {
    const tg = targets(l).find(x => x.units.includes(u));
    if (tg) {
      const at = (u.cx - tg.left) / Math.max(1, tg.w);
      color = mixColor('#ffffff', c.color, clamp((draw(tg, t) - at) / 0.15 + 0.3));
    }
  }
  const q = easeInCubic(tailProgress(t, dur, OUT));
  if (q > 0) { o *= 1 - q; y -= 4 * px * q; }
  return { o, x: 0, y, sx: 1, sy: 1, blur: 0, color };
}

/** 一道笔画:SVG 弧线 + 墨水软边遮罩露出已划部分;退场时从起笔端收走 */
function stroke(c: RefinedCtx, tg: Target, second: boolean): ReactNode {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const p = draw(tg, t, second ? SECOND : 0);
  if (p <= 0) return null;
  const q = easeInOutCubic(tailProgress(t, dur, OUT));
  const thick = Math.max(2.5, (tg.em ? 0.085 : 0.06) * l.fontPx * Math.max(0.2, A)) * (second ? 0.75 : 1);
  const head = p * 104, tail = q * 104;
  const mask = `linear-gradient(to right, transparent ${(tail - 4).toFixed(1)}%, #000 ${tail.toFixed(1)}%, #000 ${(head - 4).toFixed(1)}%, transparent ${head.toFixed(1)}%)`;
  // 离字距离:第一道贴着字底,第二道再低一点;两行时也不碰到下一行的字
  const drop = (second ? 0.1 : 0) * Math.max(0, B) + 0.06 * (Math.max(0, B) - 1);
  // 第二道短一些、略偏右,像随手补的一笔
  const box = second ? { left: '14%', right: '10%' } : { left: '-0.04em', right: '-0.04em' };
  const d = second ? 'M1 5.5 Q50 7.5 99 4.5' : 'M1 4 Q40 8.5 99 3';
  return <svg aria-hidden="true" viewBox="0 0 100 10" preserveAspectRatio="none" style={{
    position: 'absolute', ...box, bottom: `${(-0.1 - drop).toFixed(3)}em`, height: '0.24em', overflow: 'visible', pointerEvents: 'none',
    WebkitMaskImage: mask, maskImage: mask, opacity: tg.em ? 1 : 0.9,
    filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.45))',
  }}>
    <path d={d} fill="none" stroke={c.color} strokeWidth={thick} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
  </svg>;
}

export const underlineRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 56 / 52,
  weight: 600,
  emWeight: 700,
  letterSpacing: 0.04,
  readEm: 16,
  needSeconds(l) {
    const ts = targets(l);
    return (ts.length ? ts[ts.length - 1].t1 + 0.2 + (ts[0].em ? SECOND : 0) : 0.4) + HOLD + OUT;
  },
  glyph,
  groupDecor: (c, g) => {
    const tg = targets(c.layout).find(x => x.units === g.units);
    return tg ? <>{stroke(c, tg, false)}{stroke(c, tg, true)}</> : null;
  },
  lineDecor: (c, line) => {
    if (c.layout.groups.length) return null;
    const tg = targets(c.layout).find(x => x.line === line);
    return tg ? stroke(c, tg, false) : null;
  },
};

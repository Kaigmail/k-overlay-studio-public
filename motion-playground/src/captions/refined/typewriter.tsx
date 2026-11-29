/**
 * 打字机 · 精修版(提问 / 步骤 / 悬念:有人正在当场敲出来)
 *
 * - 有呼吸的打字节奏:普通字等速敲入,逗号句号后多停一下,换行前顿一下
 * - 强调词:敲到它之前停一拍(悬念),逐字敲得更慢、更重;敲完一瞬「盖章」:
 *   白色一闪沉成强调色 + 轻微弹簧放大回位
 * - 每个字落下时有 1 帧级别的小冲击(1.1→1 缩回),不是淡入
 * - 强调色光标:打字时常亮、停留时慢闪、退场时跟着删
 * - 退场:退格键从句尾往回删,最后一个字恰好在句末删完(打字语义的收尾)
 *
 * 参数映射:captionDetailA = 打字速度倍数(和原版一致),captionDetailB = 光标(0 关)。
 */
import type { ReactNode } from 'react';
import { clamp, easeOutCubic, mixColor, spring, type GlyphFrame, type RefinedCtx, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const KEY = 0.058;        // 普通字间隔
const EM_KEY = 0.1;       // 强调字间隔
const PUNCT_PAUSE = 0.14; // 标点后
const LINE_PAUSE = 0.1;   // 换行
const EM_BEAT = 0.2;      // 强调词前的悬念拍
const STAMP = 0.06;       // 强调词敲完到盖章
const HOLD = 0.4;
const DEL_MAX = 0.42;     // 退格总时长上限
const DEL_KEY = 0.024;

interface Plan { at: number[]; order: RefinedUnit[]; stamp: number[]; typedEnd: number }
const cache = new WeakMap<RefinedLayout, Map<number, Plan>>();

/** 每个单元被敲出的设计时刻(阅读顺序,与 direction 无关:打字总是从头敲) */
function plan(l: RefinedLayout, A: number): Plan {
  let m = cache.get(l);
  if (!m) cache.set(l, m = new Map());
  const hit = m.get(A);
  if (hit) return hit;
  const order = l.lines.flat();
  const k = 1 / Math.max(0.2, A);
  const at: number[] = new Array(order.length);
  const stamp: number[] = new Array(l.groups.length).fill(0);
  let t = 0.04;
  order.forEach((u, i) => {
    const prev = order[i - 1];
    if (prev) {
      t += (prev.em ? EM_KEY : KEY) * k;
      if (/[，。！？；：,.!?;:、…]$/.test(prev.text)) t += PUNCT_PAUSE * k;
      if (prev.line !== u.line) t += LINE_PAUSE * k;
      if (u.em && prev.group !== u.group) t += EM_BEAT * k;
    }
    at[u.seq] = t;
    if (u.em) stamp[u.group] = t + EM_KEY * k * 0.6 + STAMP;
  });
  const p = { at, order, stamp, typedEnd: t };
  m.set(A, p);
  return p;
}

const delKey = (n: number) => Math.min(DEL_KEY, DEL_MAX / Math.max(1, n));
/** 第 i 个(阅读顺序)单元被删掉的时刻:从句尾往回删,第 0 个恰在句末 */
const delAt = (dur: number, n: number, i: number) => dur - 0.03 - i * delKey(n);

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A } = c;
  const px = l.px;
  const P = plan(l, A);
  const n = P.order.length;
  const ri = P.order.indexOf(u);
  const lt = t - P.at[u.seq];
  if (lt < 0 || t >= delAt(dur, n, ri)) return { o: 0, x: 0, y: 0, sx: 1, sy: 1, blur: 0 };
  const hit = 1 - easeOutCubic(lt / 0.09);
  let s = 1 + 0.1 * hit;
  let y = -2 * px * hit;
  let color: string | undefined;
  if (u.em) {
    const st = t - P.stamp[u.group];
    if (st < 0) color = '#ffffff';
    else {
      color = mixColor(c.color, '#ffffff', 0.85 * Math.exp(-st * 9));
      s *= 1 + 0.08 * (1 - spring(st, 3.4, 0.45));
    }
  }
  return { o: clamp(lt / 0.025), x: 0, y, sx: s, sy: s, blur: 0, color };
}

/** 光标挂在「最后一个可见字」后面;一个字都没有时挂在第一个字前面 */
function caret(c: RefinedCtx, u: RefinedUnit): ReactNode {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  if (B <= 0) return null;
  const P = plan(l, A);
  const n = P.order.length;
  const visible = (i: number) => t >= P.at[P.order[i].seq] && t < delAt(dur, n, i);
  let last = -1;
  for (let i = 0; i < n; i++) if (visible(i)) last = i;
  const ri = P.order.indexOf(u);
  const before = last < 0 && ri === 0;
  if (!(ri === last || before)) return null;
  // 打字中 / 退格中常亮;停留时 1.1Hz 慢闪(平滑方波);全删完后淡掉
  const typing = t < P.typedEnd + 0.12;
  const deleting = t >= delAt(dur, n, n - 1) - 0.05;
  const blink = typing || deleting ? 1 : clamp(0.5 + 2.2 * Math.cos((t - P.typedEnd) * 2 * Math.PI * 1.1));
  const fadeIn = clamp(t / 0.08);
  const o = blink * fadeIn * (before && t > dur - 0.2 ? clamp((dur - t) / 0.08) : 1) * Math.min(1, B);
  return <span aria-hidden="true" className="rcap-tw-caret" style={{
    position: 'absolute', top: '14%', height: '72%', width: `${Math.max(2, 4 * l.px).toFixed(2)}px`,
    ...(before ? { left: '-0.12em' } : { right: '-0.1em' }),
    background: c.color, borderRadius: '1px', opacity: Number(o.toFixed(3)),
    boxShadow: '0 0 0 1px rgba(8,8,12,.35), 0 2px 6px rgba(0,0,0,.35)',
  }} />;
}

export const typewriterRefined: RefinedStyleDef = {
  fontScale: 50 / 44,
  refPx: 50,
  emScale: 56 / 50,
  weight: 500,
  emWeight: 700,
  letterSpacing: 0.06,
  readEm: 16,
  emOrigin: '50% 70%',
  needSeconds(l) {
    const P = plan(l, 1);
    const n = P.order.length;
    return P.typedEnd + (l.groups.length ? STAMP + 0.3 : 0.1) + HOLD + 0.03 + (n - 1) * delKey(n);
  },
  glyph,
  glyphDecor: caret,
};

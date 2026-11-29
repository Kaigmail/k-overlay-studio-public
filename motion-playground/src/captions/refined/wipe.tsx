/**
 * 遮罩擦入 · 精修版(答案 / 揭晓:一道光把句子揭开)
 *
 * - 每行由一道羽化遮罩匀速揭开,遮罩前沿带一根强调色细光条(扫描线),揭过的字顺势从左滑 8px 归位
 * - 强调词 = 答案:光条扫到它前面「停一拍」并轻轻呼吸(悬念),然后以 3 倍速一刀揭开;
 *   揭开瞬间白光一闪沉成强调色 + 1.06→1 收回,光条同时变粗变亮再熄灭
 * - 第二行在第一行揭到 70% 时接上
 * - 停留:静止(只有强调词极轻呼吸 ±1%)
 * - 退场:同方向反向擦除(前面的字先消失),整句在句末收完
 *
 * 参数映射:captionDetailA = 擦入速度倍数,captionDetailB = 羽化软边宽度倍数(和原版一致)。
 * direction=right 时从右往左揭。
 */
import type { ReactNode } from 'react';
import { clamp, easeInOutCubic, easeOutCubic, mixColor, tailProgress, type GlyphFrame, type RefinedCtx, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const SPEED = 1500;     // 前沿速度 px/s(参考字号下)
const EM_SPEED_X = 3;
const EM_BEAT = 0.26;   // 停在答案前的悬念
const LINE_OVERLAP = 0.3;
const OUT = 0.3;
const HOLD = 0.35;

/** 一行的前沿时间表:分段 [t0,t1,x0,x1](x 为沿揭开方向、从行首量起的 px)+ 每个强调组揭开的时刻 */
interface Lane { segs: [number, number, number, number][]; width: number; start: number; end: number; pos: Map<RefinedUnit, [number, number]>; emAt: Map<number, number> }
const cache = new WeakMap<RefinedLayout, Map<string, Lane[]>>();

function lanes(l: RefinedLayout, A: number, dirRight: boolean): Lane[] {
  const key = `${A}|${dirRight}`;
  let m = cache.get(l);
  if (!m) cache.set(l, m = new Map());
  const hit = m.get(key);
  if (hit) return hit;
  const v = SPEED * l.px * Math.max(0.2, A);
  let start = 0.06;
  const out = l.lines.map(row => {
    const lw = row.reduce((n, u) => n + u.w, 0);
    const ord = dirRight ? [...row].reverse() : row;
    const pos = new Map<RefinedUnit, [number, number]>();
    let x = 0;
    for (const u of ord) { pos.set(u, [x, x + u.w]); x += u.w; }
    const segs: [number, number, number, number][] = [];
    const emAt = new Map<number, number>();
    let t = start, cx = 0;
    const go = (to: number, speed: number) => { if (to <= cx) return; const d = (to - cx) / speed; segs.push([t, t + d, cx, to]); t += d; cx = to; };
    for (let i = 0; i < ord.length; i++) {
      const u = ord[i];
      if (u.em && (i === 0 || ord[i - 1].group !== u.group)) {
        go(pos.get(u)![0], v);
        segs.push([t, t + EM_BEAT, cx, cx]); t += EM_BEAT;
        emAt.set(u.group, t);
        let j = i; while (j < ord.length && ord[j].group === u.group) j++;
        go(pos.get(ord[j - 1])![1], v * EM_SPEED_X);
        i = j - 1;
      } else go(pos.get(u)![1], v);
    }
    const lane: Lane = { segs, width: lw, start, end: t, pos, emAt };
    start = start + (t - start) * (1 - LINE_OVERLAP);
    return lane;
  });
  m.set(key, out);
  return out;
}

/** 前沿位置(px,从行首量);-1 = 还没开始 */
function edgeAt(lane: Lane, t: number) {
  if (t < lane.start) return -1;
  for (const [a, b, x0, x1] of lane.segs) if (t < b) return t < a ? x0 : x0 + (x1 - x0) * easeInOutLinear((t - a) / Math.max(1e-4, b - a));
  return lane.width + 1e4;
}
// 前沿基本匀速,只在段首段尾各柔一点,避免停拍处硬刹车
const easeInOutLinear = (k: number) => 0.85 * k + 0.15 * easeInOutCubic(k);

const feather = (l: RefinedLayout, B: number) => Math.max(4, 0.45 * l.fontPx * Math.max(0.1, B));

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const right = isRight(c);
  const lane = lanes(l, A, right)[u.line];
  const [x0] = lane.pos.get(u)!;
  const F = feather(l, B);
  const px = l.px;
  const dir = right ? 'to left' : 'to right';
  let mask: string | undefined, o = 1, x = 0, s = 1, color: string | undefined;
  if (u.em) {
    const at = lane.emAt.get(u.group) ?? 0;
    const k = t - at;
    const e = edgeAt(lane, t) - x0; // 3 倍速段内照样用前沿遮罩
    if (k < 0) o = 0;
    else if (e < u.w + F) mask = `linear-gradient(${dir}, #000 ${(e - F).toFixed(1)}px, transparent ${e.toFixed(1)}px)`;
    color = mixColor(c.color, '#ffffff', k < 0 ? 1 : 0.85 * Math.exp(-k * 6));
    s = k < 0 ? 1.06 : 1 + 0.06 * (1 - easeOutCubic(k / 0.35));
    s *= 1 + 0.01 * clamp((k - 0.6) / 0.4) * Math.sin((k - 0.6) * Math.PI * 1.4);
  } else {
    const e = edgeAt(lane, t) - x0;
    if (e <= 0) o = 0;
    else if (e < u.w + F) mask = `linear-gradient(${dir}, #000 ${(e - F).toFixed(1)}px, transparent ${e.toFixed(1)}px)`;
    // 揭开后顺势滑入归位
    const since = (e - u.w / 2) / (SPEED * px * Math.max(0.2, A));
    x = (right ? 1 : -1) * 8 * px * (1 - easeOutCubic(since / 0.3));
  }
  // 退场:同方向反向擦除
  const q = tailProgress(t, dur, OUT);
  if (q > 0) {
    const ex = easeInOutCubic(q) * (lane.width + F) - x0;
    if (ex >= u.w + F) o = 0;
    else if (ex > 0) mask = `linear-gradient(${dir}, transparent ${(ex - F).toFixed(1)}px, #000 ${ex.toFixed(1)}px)`;
  }
  return { o, x, y: 0, sx: s, sy: s, blur: 0, color, mask };
}

/** direction=right 时底座把行内出场序号倒过来编,据此判断揭开方向 */
const isRight = (c: RefinedCtx) => c.layout.lines.some(r => r.length > 1 && r[0].lineSeq > r[r.length - 1].lineSeq);

/** 前沿光条:按估算行宽换成百分比定位,停拍时呼吸,揭开答案时一亮 */
function bar(c: RefinedCtx, line: number): ReactNode {
  const { t, layout: l, detailA: A, detailB: B } = c;
  const right = isRight(c);
  const lane = lanes(l, A, right)[line];
  const F = feather(l, B);
  const e = edgeAt(lane, t);
  if (e < 0 || t > lane.end + 0.18) return null;
  const done = clamp((t - lane.end) / 0.18);
  let flare = 0;
  for (const at of lane.emAt.values()) { const k = t - at; if (k > -EM_BEAT && k < 0) flare = Math.max(flare, 0.3 + 0.2 * Math.sin((k + EM_BEAT) * Math.PI * 8)); else if (k >= 0) flare = Math.max(flare, Math.exp(-k * 7)); }
  const pos = clamp((Math.min(e, lane.width) - F * 0.3) / lane.width) * 100;
  const w = Math.max(2, 3 * l.px) * (1 + 1.2 * flare);
  return <span aria-hidden="true" style={{
    position: 'absolute', top: '6%', height: '88%', width: `${w.toFixed(2)}px`, borderRadius: `${w}px`,
    [right ? 'right' : 'left']: `calc(${pos.toFixed(2)}% - ${(w / 2).toFixed(2)}px)`,
    background: mixColor(c.color, '#ffffff', 0.35 * flare),
    boxShadow: `0 0 ${(8 + 14 * flare) * l.px}px ${c.color}, 0 0 2px rgba(0,0,0,.5)`,
    opacity: Number(((1 - done) * clamp((t - lane.start) / 0.06)).toFixed(3)), pointerEvents: 'none',
  }} />;
}

export const wipeRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 62 / 52,
  weight: 600,
  emWeight: 800,
  letterSpacing: 0.04,
  readEm: 16,
  emOrigin: '50% 60%',
  needSeconds(l) {
    const ls = lanes(l, 1, false);
    return Math.max(...ls.map(x => x.end)) + 0.25 + HOLD + OUT;
  },
  glyph,
  lineDecor: bar,
};

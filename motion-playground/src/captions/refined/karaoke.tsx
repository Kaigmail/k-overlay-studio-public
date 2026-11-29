/**
 * 卡拉 OK 高亮 · 精修版(跟读 / 连续口播:整句先可读,颜色跟着嘴走)
 *
 * - 进场:整句一次性出现(0.16s 轻淡入 + 6px 上移),不逐字进,保证先读得到
 * - 填色:强调色从左往右流过每个字,边缘是羽化的软边,不是一格一格跳
 *   · 填了 karaokeSegments / karaokeTimes(且和原版同样校验通过)→ 按真实时间点逐词点亮,
 *     词内逐字匀速流过;没填 → 按字宽匀速铺满整句(留出句尾停留)
 * - 正在唱的那个字轻轻抬起 3px、放大 4%,唱过落回——视线有落点
 * - 强调词被唱到的一瞬:弹簧放大 + 白色高光一闪再沉回强调色,是全句唯一的「重拍」
 * - 退场:整句一起淡出 + 微缩,干净在句末收完
 *
 * 参数映射:captionDetailA = 填色速度倍数(和原版一致),captionDetailB = 「抬起 / 重拍」力度。
 */
import type { ReactNode } from 'react';
import { clamp, easeInCubic, easeOutCubic, glyphEm, mixColor, spring, tailProgress, type GlyphFrame, type RefinedCtx, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const IN = 0.16;
const OUT = 0.24;
const TAIL_HOLD = 0.35; // 没有逐词时间时,填色在句末前这么多秒填满

/** 每个单元的填色区间 [a, b](真实秒,距句首) */
type Spans = Map<RefinedUnit, [number, number]>;
const cache = new WeakMap<RefinedLayout, { key: string; spans: Spans }>();

function spans(c: RefinedCtx): Spans {
  const l = c.layout;
  const dur = c.realDur ?? c.dur;
  const A = Math.max(0.1, c.detailA);
  const key = `${dur}|${A}|${c.karaokeSegments ?? ''}|${c.karaokeTimes ?? ''}`;
  const hit = cache.get(l);
  if (hit && hit.key === key) return hit.spans;
  const order = l.lines.flat();
  const out: Spans = new Map();

  // 和原版同一套校验:分段拼起来 = 原文(去空白后比较,精修排版会去掉行首尾空格),时间单调非负
  const words = (c.karaokeSegments ?? '').split('|').filter(Boolean);
  const starts = (c.karaokeTimes ?? '').split('|').map(v => Number(v.trim()));
  const flat = order.map(u => u.text).join('');
  const strip = (s: string) => s.replace(/\s+/g, '');
  const synced = words.length > 0 && Boolean(c.karaokeTimes?.trim()) && strip(words.join('')) === strip(flat) &&
    starts.length === words.length && starts.every((v, i) => Number.isFinite(v) && v >= 0 && (i === 0 || v >= starts[i - 1]));

  if (synced) {
    // 每个非空白字符 → 第几个词、词内第几个
    const owner: { w: number; j: number; len: number }[] = [];
    words.forEach((w, wi) => { const cs = [...strip(w)]; cs.forEach((_, j) => owner.push({ w: wi, j, len: cs.length })); });
    let ci = 0;
    for (const u of order) {
      const cs = [...strip(u.text)];
      if (!cs.length) { const prev = owner[Math.max(0, ci - 1)]; const t = prev ? starts[prev.w] : 0; out.set(u, [t, t]); continue; }
      const first = owner[ci], last = owner[ci + cs.length - 1];
      ci += cs.length;
      const win = (wi: number, len: number) => Math.min(Math.max(0.05, (starts[wi + 1] ?? dur - 0.1) - starts[wi]), (0.08 + 0.09 * len) / A);
      const a = starts[first.w] + win(first.w, first.len) * first.j / first.len;
      const b = starts[last.w] + win(last.w, last.len) * (last.j + 1) / last.len;
      out.set(u, [a, Math.max(a + 0.01, b)]);
    }
  } else {
    const t0 = 0.08, t1 = Math.max(t0 + 0.2, t0 + (dur - t0 - TAIL_HOLD) / A);
    const ws = order.map(u => Math.max(0.01, glyphEm(u.text)));
    const total = ws.reduce((a, b) => a + b, 0);
    let acc = 0;
    order.forEach((u, i) => { const a = t0 + (t1 - t0) * acc / total; acc += ws[i]; out.set(u, [a, t0 + (t1 - t0) * acc / total]); });
  }
  cache.set(l, { key, spans: out });
  return out;
}

const realAge = (c: RefinedCtx) => c.age ?? c.t;
const fillOf = (c: RefinedCtx, u: RefinedUnit) => { const [a, b] = spans(c).get(u) ?? [0, 0]; return clamp((realAge(c) - a) / Math.max(0.01, b - a)); };

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailB: B } = c;
  const px = l.px;
  const e = easeOutCubic(t / IN);
  let o = e, y = (1 - e) * 6 * px, s = 1;
  const [a, b] = spans(c).get(u) ?? [0, 0];
  const age = realAge(c);
  // 正在唱:抬起;唱完 0.25s 内落回
  const lift = age < a ? 0 : age < b ? easeOutCubic((age - a) / Math.min(0.12, b - a + 0.01)) : clamp(1 - (age - b) / 0.25);
  y -= 3 * px * B * lift;
  s *= 1 + 0.04 * B * lift;
  if (u.em) {
    const g = l.groups[u.group];
    const ga = spans(c).get(g.units[0])?.[0] ?? 0;
    const k = age - ga;
    if (k > 0) s *= 1 + 0.14 * B * (1 - spring(k, 3, 0.4)) * Math.exp(-k * 2);
  }
  const q = easeInCubic(tailProgress(t, dur, OUT));
  if (q > 0) { o *= 1 - q; s *= 1 - 0.03 * q; }
  return { o, x: 0, y, sx: s, sy: s, blur: 0 };
}

/** 填色层:同一个字叠一层强调色,用羽化遮罩露出已唱部分 */
function fill(c: RefinedCtx, u: RefinedUnit): ReactNode {
  const h = fillOf(c, u);
  if (h <= 0 || !u.text.trim()) return null;
  let color = c.color;
  if (u.em) {
    const g = c.layout.groups[u.group];
    const k = realAge(c) - (spans(c).get(g.units[0])?.[0] ?? 0);
    color = mixColor(c.color, '#ffffff', 0.75 * Math.exp(-Math.max(0, k) * 6));
  }
  const edge = h * 120 - 10; // 软边 20% 字宽,h=1 时完全盖住
  const mask = h >= 1 ? undefined : `linear-gradient(to right, #000 ${(edge - 10).toFixed(1)}%, transparent ${(edge + 10).toFixed(1)}%)`;
  return <span aria-hidden="true" style={{ position: 'absolute', inset: 0, color, whiteSpace: 'pre', pointerEvents: 'none', WebkitMaskImage: mask, maskImage: mask }}>{u.text}</span>;
}

export const karaokeRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 58 / 52,
  weight: 600,
  emWeight: 800,
  letterSpacing: 0.04,
  readEm: 16,
  emOrigin: '50% 75%',
  // 卡拉OK 跟语音走真实时间,设计时间只管进出场,所以要求很低,不让短句压缩把进场拉没
  needSeconds: () => IN + 0.2 + OUT,
  glyph,
  glyphDecor: fill,
};

/**
 * 字距收拢 · 精修版(语义:聚合 / 联系 / 收束 / 总结:片头字幕那种慢慢收紧的字距)
 *
 * 核心动法沿用原版「字符从分散位置向中心收拢」,做成电影片头的字距收拢:
 * - 整行同时出现在很松的字距上(离中心越远散得越开,远端有上限不出画),
 *   淡入 + 去模糊,然后用很长的指数缓出往中心收——前段快、后面长长地慢慢收紧
 * - 强调词 = 那个「结」:整句收好后停一拍,它才在自己的槽位上以很松的字距淡入、
 *   单独快速收拢,收过头一点(字挤在一起)再弹开到正常字距——「咔」地锁住,同时由白沉成强调色
 * - 停留:字距还在以肉眼刚能察觉的速度继续收紧 2~3px(片头字幕的慢收),不跳不晃
 * - 退场:字距重新松开散出 + 淡出 + 微模糊,整句一起,句末收完
 * 参数映射:captionDetailA = 初始分散程度,captionDetailB = 强调词「锁住」的力度。
 */
import { clamp, easeInCubic, easeOutCubic, easeOutExpo, easeOutQuint, mixColor, spring, tailProgress, type GlyphFrame, type RefinedCtx, type RefinedGroup, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const LINE_GAP = 0.1;
const GATHER = 0.9;    // 主收拢时长(指数缓出,0.4s 时已收 95%)
const EM_BEAT = 0.12;
const EM_GATHER = 0.32;
const OUT = 0.32;
const MIN_HOLD = 0.35;
const RESIDUAL = 0.05; // 停留时还在慢收的那一点

/** 离行中心距离 → 初始偏移(软上限 3 个字宽,长句远端不出画) */
function spread(l: RefinedLayout, x: number, A: number) {
  const cap = 3 * l.fontPx;
  return Math.sign(x) * cap * Math.tanh(Math.abs(x) * 0.55 * A / cap);
}
const lineStart = (u: RefinedUnit) => u.line * LINE_GAP;
const bodyDone = (l: RefinedLayout) => (l.lines.length - 1) * LINE_GAP + 0.32;
const emAt = (l: RefinedLayout, g: number) => bodyDone(l) + EM_BEAT + g * 0.14;

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const px = l.px;
  const holdEnd = dur - OUT;
  let o: number, x: number, blur: number, color: string | undefined, s = 1;
  if (!u.em) {
    const lt = t - lineStart(u);
    const p = easeOutExpo(lt / GATHER);
    const slow = 1 - clamp((t - GATHER) / Math.max(0.2, holdEnd - GATHER));
    x = spread(l, u.cx, A) * ((1 - p) * (1 - RESIDUAL) + RESIDUAL * slow);
    o = easeOutCubic(lt / 0.3);
    blur = (1 - easeOutCubic(lt / 0.35)) * 5 * px;
  } else {
    const g = l.groups[u.group];
    const k = t - emAt(l, u.group);
    // 正文收好前它不在;停一拍后在自己的槽位上从很松的字距快速收拢(只围绕组心散开,出现时是淡的,不压邻字)
    const p = k <= 0 ? 0 : spring(k, 3.2, 0.6);
    const loose = (u.cx - g.cx) * 1.3 * A;
    // 收过头一点:组内字距先挤紧再弹开
    const squeeze = k > 0 ? -0.12 * Math.min(1.6, B) * (u.cx - g.cx) * Math.exp(-k * 7) * Math.sin(Math.min(Math.PI, k * 14)) : 0;
    x = loose * (1 - p) + squeeze;
    o = k <= 0 ? 0 : easeOutQuint(k / 0.2);
    blur = (1 - easeOutCubic(k / EM_GATHER)) * 3 * px;
    s = k > 0 ? 1 + 0.05 * Math.min(1.6, B) * Math.exp(-k * 8) * Math.sin(Math.min(Math.PI, k * 12)) : 1;
    color = k <= 0 ? '#ffffff' : mixColor(c.color, '#ffffff', 0.85 * Math.exp(-Math.max(0, k - 0.12) * 6));
  }
  // 退场:字距松开散出
  const q = easeInCubic(tailProgress(t, dur, OUT));
  if (q > 0) { x += spread(l, u.cx, A) * 0.5 * q; o *= 1 - q; blur += 4 * px * q; }
  return { o, x, y: 0, sx: s, sy: s, blur, color };
}

export const trackingRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 60 / 52,
  weight: 600,
  emWeight: 800,
  letterSpacing: 0.06,
  readEm: 15,
  emOrigin: '50% 55%',
  needSeconds(l) {
    const enter = l.groups.length ? Math.max(...l.groups.map((g: RefinedGroup) => emAt(l, g.index))) + EM_GATHER : bodyDone(l);
    return enter + MIN_HOLD + OUT;
  },
  glyph,
};

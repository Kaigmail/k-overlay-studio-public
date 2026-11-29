/**
 * 纵向开幕 · 精修版(语义:揭晓 / 公布 / 开幕 / 答案:电影遮幅打开)
 *
 * 核心动法沿用原版「从字形中心向上下打开遮罩」,做成遮幅开幕:
 * - 普通字:每行从行中心往两端依次开幕(中间的字先开),遮罩边是软边;
 *   开幕时字在缝里纵向微微舒展(0.92→1),像画面被拉开
 * - 强调词 = 答案:整句开好后它还封着,只剩一道强调色细缝在发光、轻轻呼吸;
 *   停一拍后细缝一亮,以更快的速度猛地张开,上下两道细线顺势弹到字的上下沿再熄灭,词由白沉成强调色
 * - 停留:静止
 * - 退场:老电视关机——每行从两端往中间合上成一道白线,白线再横向缩成一点熄灭,句末收完
 * 参数映射:captionDetailA = 开合幅度(细缝发光强度/弹出距离),captionDetailB = 开幕速度。
 */
import type { ReactNode } from 'react';
import { centerRank, clamp, easeInCubic, easeOutCubic, easeOutExpo, easeOutQuint, mixColor, type GlyphFrame, type RefinedCtx, type RefinedGroup, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const LINE_GAP = 0.14;
const SPREAD = 0.14;   // 行中心 → 行端的开幕错峰
const OPEN = 0.36;
const EM_BEAT = 0.26;  // 句子开好后,答案封着的时长
const EM_OPEN = 0.2;
const OUT = 0.36;
const MIN_HOLD = 0.3;

const sp = (c: RefinedCtx) => Math.max(0.3, c.detailB);
const openAt = (l: RefinedLayout, u: RefinedUnit) => 0.04 + u.line * LINE_GAP + centerRank(l, u) * SPREAD;
const bodyDone = (l: RefinedLayout) => 0.04 + (l.lines.length - 1) * LINE_GAP + SPREAD + OPEN * 0.6;
const emOpenAt = (l: RefinedLayout, g: number) => bodyDone(l) + EM_BEAT + g * 0.16;

/** 竖向「缝」遮罩:h=0 全封,h=1 全开;软边 */
function slit(h: number) {
  if (h >= 1) return undefined;
  // 字形在行盒里略偏下,缝的中心对准字形中心(C),不是行盒中心
  const C = 56, H = 60 * clamp(h), S = Math.min(5, H);
  return `linear-gradient(to bottom, transparent ${(C - H).toFixed(2)}%, #000 ${(C - H + S).toFixed(2)}%, #000 ${(C + H - S).toFixed(2)}%, transparent ${(C + H).toFixed(2)}%)`;
}

/** 退场合上进度:行两端先合,中间最后 */
const closeQ = (c: RefinedCtx, u: RefinedUnit) => clamp((c.t - (c.dur - OUT) - (1 - centerRank(c.layout, u)) * 0.07) / 0.18);

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, layout: l } = c;
  let h: number, sy = 1, color: string | undefined, s = 1;
  if (!u.em) {
    const k = (t - openAt(l, u)) / (OPEN / sp(c));
    h = easeOutQuint(k);
    sy = 0.92 + 0.08 * easeOutCubic(k);
  } else {
    const k = t - emOpenAt(l, u.group);
    h = k <= 0 ? 0 : easeOutExpo(k / (EM_OPEN / sp(c)));
    sy = 0.85 + 0.15 * easeOutCubic(k / 0.3);
    s = k <= 0 ? 1 : 1 + 0.05 * Math.exp(-k * 6);
    color = mixColor(c.color, '#ffffff', k < 0.05 ? 0.85 : 0.85 * Math.exp(-(k - 0.05) * 5));
  }
  const q = easeInCubic(closeQ(c, u));
  if (q > 0) h = Math.min(h, 1 - q);
  return { o: h > 0 ? 1 : 0, x: 0, y: 0, sx: s, sy: sy * s, blur: 0, color, mask: slit(h) };
}

/** 答案的发光细缝 → 张开时上下两道细线弹开熄灭 */
function emSlit(c: RefinedCtx, g: RefinedGroup): ReactNode {
  const { t, layout: l, detailA: A } = c;
  const appear = Math.min(...g.units.map(u => openAt(l, u)));
  const k = t - emOpenAt(l, g.index);
  if (t < appear || k > 0.4 || t > c.dur - OUT) return null;
  const hgt = Math.max(1.5, 2.2 * l.px);
  const glow = (6 + 8 * Math.min(1.5, A)) * l.px;
  const line = (dy: number, op: number, key: string) => <span key={key} aria-hidden="true" style={{
    position: 'absolute', left: '-4%', right: '-4%', top: '56%', height: `${hgt.toFixed(2)}px`, borderRadius: `${hgt}px`, pointerEvents: 'none',
    transform: `translateY(${(dy - hgt / 2).toFixed(2)}px)`,
    background: mixColor(c.color, '#ffffff', k > -0.06 ? 0.7 : 0.25), boxShadow: `0 0 ${glow.toFixed(1)}px ${c.color}`,
    opacity: Number(clamp(op).toFixed(3)),
  }} />;
  if (k <= 0) {
    // 封着:一道缝,先从中间横向划开,然后轻呼吸
    const w = easeOutCubic((t - appear) / 0.25);
    const br = 0.75 + 0.25 * Math.sin((t - appear) * Math.PI * 2 * 1.6);
    return <span aria-hidden="true" style={{ position: 'absolute', inset: 0, transform: `scaleX(${w.toFixed(3)})`, pointerEvents: 'none' }}>{line(0, br, 'm')}</span>;
  }
  // 张开:两道线弹到字的上下沿再熄灭
  const d = easeOutExpo(k / 0.18) * 0.5 * l.fontPx * l.emScale * (0.9 + 0.2 * Math.min(1.5, A));
  const op = 1 - clamp((k - 0.06) / 0.2);
  return <>{line(-d, op, 'a')}{line(d, op, 'b')}</>;
}

/** 退场:合成一道白线,再横向缩成一点熄灭 */
function tvOff(c: RefinedCtx): ReactNode {
  const { t, dur, layout: l } = c;
  const lt = t - (dur - OUT);
  if (lt < 0.1) return null;
  const w = lt < 0.22 ? 1 : 1 - easeInCubic((lt - 0.22) / (OUT - 0.22));
  const hgt = Math.max(1.5, 2.4 * l.px);
  return <span aria-hidden="true" style={{
    position: 'absolute', left: 0, right: 0, top: '56%', height: `${hgt.toFixed(2)}px`, marginTop: `${(-hgt / 2).toFixed(2)}px`, borderRadius: `${hgt}px`,
    background: '#fff', boxShadow: `0 0 ${(10 * l.px).toFixed(1)}px rgba(255,255,255,.8), 0 0 2px rgba(0,0,0,.5)`, pointerEvents: 'none',
    transform: `scaleX(${clamp(w).toFixed(3)})`, opacity: Number((clamp((lt - 0.1) / 0.06) * (w > 0.02 ? 1 : 0)).toFixed(3)),
  }} />;
}

export const shutterRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 62 / 52,
  weight: 700,
  emWeight: 800,
  letterSpacing: 0.05,
  readEm: 16,
  emOrigin: '50% 50%',
  needSeconds(l) {
    const enter = l.groups.length ? Math.max(...l.groups.map(g => emOpenAt(l, g.index))) + EM_OPEN + 0.15 : bodyDone(l) + 0.1;
    return enter + MIN_HOLD + OUT;
  },
  glyph,
  groupDecor: emSlit,
  lineDecor: tvOff,
};

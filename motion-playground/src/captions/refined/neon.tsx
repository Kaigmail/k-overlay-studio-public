/**
 * 霓虹亮起 · 精修版(语义:灵感 / 夜晚 / 未来 / 点亮)
 *
 * 核心动法沿用原版「文字柔和亮起并保留彩色光晕」,做成真灯管通电:
 * - 句子先以「没通电的灯管」出现(暗灰、无光,0.1s 淡入),观众能先读到字
 * - 普通字依次通电:闪-灭-亮-暗-亮 的灯管打火节奏(带一点不规则错峰),亮后光晕慢慢晕开;
 *   灯芯接近白色、外圈是强调色光(真霓虹的「白芯彩晕」)
 * - 强调词:普通字全亮后它还是暗的,等一拍才打火,打火更挣扎(多闪两下),
 *   亮起瞬间光晕过冲放大再收回;灯芯偏强调色,光晕比普通字浓
 * - 停留:普通字恒亮不动;只有强调词的光晕极轻地「嗡」(±6%)
 * - 退场:断电——光晕先塌,灯芯闪一下再熄,整句在句末收完
 *
 * 参数映射:captionDetailA = 灯芯近光强度,captionDetailB = 外圈光晕大小(和原版一致)。
 * strokeOn 描边在霓虹精修里不起作用(灯管靠光晕+一层柔暗投影保可读性)。
 */
import { clamp, easeInCubic, easeOutCubic, hash01, tailProgress, withAlpha, type GlyphFrame, type RefinedCtx, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const UNLIT_IN = 0.1;
const START = 0.12;      // 第一个字打火
const STAG = 0.035;
const JITTER = 0.03;
const NORMAL_FIRE = 0.14; // 普通字打火序列长度
const EM_BEAT = 0.2;
const EM_FIRE = 0.28;
const EM_GAP = 0.18;
const WARM = 0.32;       // 亮起后光晕晕开
const OUT = 0.32;
const MIN_HOLD = 0.35;
const UNLIT = '#6b6f78';

const fireAt = (u: RefinedUnit) => START + u.seq * STAG + hash01(u.seq * 3.7 + 1) * JITTER;
const normalLit = (l: RefinedLayout) => Math.max(START, ...l.units.filter(u => !u.em).map(fireAt)) + NORMAL_FIRE;
const emFire = (l: RefinedLayout, g: number) => normalLit(l) + EM_BEAT + g * EM_GAP;

/** 灯管打火:分段的亮度序列(不是平滑渐变,像真灯管) */
function flicker(lt: number, em: boolean) {
  if (lt < 0) return 0;
  const seq = em
    ? [[0.04, 1], [0.1, 0.08], [0.13, 0.85], [0.2, 0.05], [0.24, 1], [0.28, 0.35]]
    : [[0.035, 1], [0.07, 0.12], [0.1, 1], [0.14, 0.45]];
  for (const [end, v] of seq) if (lt < end) return v;
  return 1;
}

const rgb = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : [255, 255, 255];
};
/** 灯芯颜色:强调色混白 white 比例,再按亮度 b 从「没通电的灰」过渡过去 */
function litColor(color: string, white: number, b: number) {
  const u = rgb(UNLIT), c = rgb(color);
  return `rgb(${c.map((v, i) => Math.round(u[i] + (v + (255 - v) * white - u[i]) * clamp(b))).join(',')})`;
}

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const px = l.px;
  const fire = u.em ? emFire(l, u.group) : fireAt(u);
  const lt = t - fire;
  let b = flicker(lt, u.em);
  const fireLen = u.em ? EM_FIRE : NORMAL_FIRE;
  // 光晕:打火后慢慢晕开;强调词亮起瞬间过冲
  let halo = b * (0.55 + 0.45 * easeOutCubic((lt - fireLen) / WARM));
  if (u.em && lt > fireLen) halo *= 1 + 0.6 * Math.exp(-(lt - fireLen) * 5);
  if (u.em && lt > fireLen + WARM) halo *= 1 + 0.06 * Math.sin((t - fire) * 2 * Math.PI * 1.3);

  // 退场:光晕先塌,灯芯闪一下再熄
  const q = tailProgress(t, dur, OUT);
  let o = easeOutCubic(t / UNLIT_IN);
  if (q > 0) {
    halo *= 1 - easeOutCubic(q * 1.6);
    b *= q < 0.42 ? 1 : q < 0.52 ? 0.25 : q < 0.6 ? 0.9 : 1 - (q - 0.6) / 0.4;
    o *= 1 - easeInCubic(clamp((q - 0.3) / 0.7));
  }

  const color = litColor(c.color, u.em ? 0.12 : 0.88, b);
  const strength = u.em ? 1.1 : 0.5;
  const h = halo * strength;
  const glow = c.color;
  const shadow = [
    `0 0 ${(1.5 * px).toFixed(2)}px ${withAlpha('#ffffff', 0.55 * b * clamp(A))}`,
    `0 0 ${(6 * px * A).toFixed(2)}px ${withAlpha(glow, 0.95 * h)}`,
    `0 0 ${(16 * px * B).toFixed(2)}px ${withAlpha(glow, 0.7 * h)}`,
    `0 0 ${(36 * px * B).toFixed(2)}px ${withAlpha(glow, 0.4 * h)}`,
    `0 ${(2 * px).toFixed(2)}px ${(5 * px).toFixed(2)}px rgba(0,0,0,${(0.55 * (1 - 0.4 * b)).toFixed(3)})`,
  ].join(', ');
  // 没通电的灯管只淡淡显出来
  o *= 0.42 + 0.58 * b;
  return { o, x: 0, y: 0, sx: 1, sy: 1, blur: 0, color, shadow };
}

export const neonRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 58 / 52,
  weight: 600,
  emWeight: 700,
  letterSpacing: 0.06,
  readEm: 16,
  needSeconds: l => (l.groups.length ? emFire(l, l.groups.length - 1) + EM_FIRE : normalLit(l)) + 0.2 + MIN_HOLD + OUT,
  glyph,
};

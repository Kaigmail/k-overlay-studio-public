/**
 * 故障错色 · 精修版(语义:异常 / 错误 / 故障 / 数字科技)
 *
 * 核心动法沿用原版「短暂水平错位 + 红青重影,随后恢复清晰」,但做成「数字信号」的质感:
 * - 时间按 24 格/秒跳格走(不做平滑缓动),这是和其他样式拉开区分度的关键
 * - 普通字:乱序闪现(不是从左到右),出现后 3~4 格内带红青错色 + 横向抖,逐格收敛到干净白字
 * - 强调词:先空一拍(位置留空),然后一次「信号撕裂」:字被横切成三条各自错位,红青错色更大,
 *   白/强调色逐格交替,最后「咔」一下定成干净的强调色
 * - 停留:完全静止;强调词每隔约 1.8 秒出现 2 格极轻的错色(1~2px),像信号偶尔一跳
 * - 退场:整句像显像管关机:跳格压成一条横线(纵向压扁、横向略拉)并闪白,在句末收完
 *
 * 参数映射:captionDetailA = 错位/错色幅度,captionDetailB = 撕裂力度(强调词切条位移、横向拉伸)。
 * 描边:错色那几格换成「错色 + 原描边投影」,干净后完全是原描边投影,strokeOn 照常生效。
 */
import type { ReactNode } from 'react';
import { hash01, mixColor, tailProgress, type GlyphFrame, type RefinedCtx, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const FPS = 24;               // 跳格帧率
const IN_SPAN = 0.22;         // 普通字全部闪现完的时间窗
const LINE_GAP = 0.06;
const SETTLE = 0.14;          // 普通字出现后错色收敛时长
const EM_BEAT = 0.14;         // 强调词比全句到齐再晚一拍
const EM_BURST = 0.3;         // 强调词撕裂时长
const EM_GAP = 0.2;           // 多个强调词之间
const OUT = 0.24;
const MIN_HOLD = 0.3;
const TICK_EVERY = 1.8;       // 停留时强调词偶发小跳的间隔
const RED = 'rgba(255,58,120,.9)', CYAN = 'rgba(70,232,255,.9)';

const frame = (t: number) => Math.floor(t * FPS);
const snap = (t: number) => frame(t) / FPS;
const appear = (u: RefinedUnit) => snap(u.line * LINE_GAP + hash01(u.seq * 7.31 + 3) * IN_SPAN);
const textIn = (l: RefinedLayout) => Math.max(0, ...l.units.filter(u => !u.em).map(appear)) + SETTLE;
const emStart = (l: RefinedLayout, g: number) => snap(textIn(l) + EM_BEAT + g * EM_GAP);
const emEnd = (l: RefinedLayout) => (l.groups.length ? emStart(l, l.groups.length - 1) + EM_BURST : textIn(l));

/** 红青错色阴影:d 为错开像素,接上整句原本的描边投影 */
const split = (d: number) => `${d.toFixed(2)}px 0 0 ${RED}, ${(-d).toFixed(2)}px 0 0 ${CYAN}, var(--rcap-shadow-base)`;

/** 强调词这一格处于撕裂中的强度(0 = 干净);跳格量化 */
function burst(c: RefinedCtx, u: RefinedUnit) {
  const k = c.t - emStart(c.layout, u.group);
  if (k < 0 || k >= EM_BURST) return 0;
  return 1 - snap(k) / EM_BURST;
}
/** 停留时偶发的小跳(2 格):返回 0/1 */
function tick(c: RefinedCtx, u: RefinedUnit) {
  const k = c.t - emEnd(c.layout) - 0.6 - u.group * 0.37;
  if (k < 0) return 0;
  const ph = k % TICK_EVERY;
  return ph < 2 / FPS && c.t < c.dur - OUT - 0.1 ? 1 : 0;
}

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const px = l.px;
  const n = frame(t);
  let o = 1, x = 0, sx = 1, sy = 1;
  let color: string | undefined, shadow: string | undefined;

  if (!u.em) {
    const lt = t - appear(u);
    if (lt < 0) return { o: 0, x: 0, y: 0, sx: 1, sy: 1, blur: 0 };
    if (lt < SETTLE) {
      const I = 1 - snap(lt) / SETTLE;
      o = frame(lt) === 1 ? 0.4 : 1;                       // 第二格闪一下
      x = (hash01(n * 3.1 + u.seq) - 0.5) * 12 * px * A * I;
      shadow = split(6 * px * A * I);
    }
  } else {
    const st = emStart(l, u.group);
    if (t < st) return { o: 0, x: 0, y: 0, sx: 1, sy: 1, blur: 0 };
    const I = burst(c, u);
    color = c.color;
    if (I > 0) {
      o = hash01(n * 1.7 + u.group) < 0.18 ? 0.35 : 1;
      x = (hash01(n * 2.3 + u.group * 5) - 0.5) * 16 * px * A * I;
      sx = 1 + 0.14 * B * I * hash01(n * 4.1 + u.group);
      color = n % 2 ? '#ffffff' : c.color;
      if (slicing(c, u)) { color = 'transparent'; shadow = 'none'; }
      else shadow = split(10 * px * A * I);
    } else if (tick(c, u)) {
      x = 1.5 * px * A;
      shadow = split(2 * px * A);
    }
  }

  // 退场:显像管关机——跳格压成横线并闪白
  const q = snap(tailProgress(t, dur, OUT) * OUT) / OUT;
  if (q > 0) {
    sy *= Math.max(0.04, 1 - 1.05 * q);
    sx *= 1 + 0.25 * B * q;
    color = mixColor(color ?? '#ffffff', '#ffffff', q);
    shadow = split(4 * px * A * q);
    if (q > 0.8) o *= (1 - q) / 0.2;
  }
  return { o, x, y: 0, sx, sy, blur: 0, color, shadow };
}

/** 本格强调词是不是处在「横切成三条」的撕裂格 */
const slicing = (c: RefinedCtx, u: RefinedUnit) => {
  const I = burst(c, u);
  return I > 0.25 && hash01(frame(c.t) * 5.3 + u.group * 11) > 0.35;
};

/** 撕裂格:同一个字切成上中下三条,各自横向错位并带错色 */
function slices(c: RefinedCtx, u: RefinedUnit): ReactNode {
  if (!u.em || !slicing(c, u)) return null;
  const I = burst(c, u), n = frame(c.t), px = c.layout.px;
  const bands: [number, number][] = [[0, 62], [38, 36], [64, 0]];  // inset 上% / 下%
  return bands.map(([top, bottom], i) => {
    const dx = i === 1 ? 0 : (hash01(n * 6.7 + i * 13 + u.group) - 0.5) * 2 * 18 * px * c.detailB * I;
    return <span aria-hidden="true" className="rcap-ch" key={i} style={{
      position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, pointerEvents: 'none',
      color: i === 1 ? c.color : '#ffffff',
      clipPath: `inset(${top}% -40% ${bottom}% -40%)`,
      transform: `translateX(${dx.toFixed(2)}px)`,
      ['--rcap-shadow' as string]: split(10 * px * c.detailA * I),
    }}>{u.text}</span>;
  });
}

export const glitchRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 58 / 52,
  weight: 700,
  emWeight: 800,
  letterSpacing: 0.05,
  readEm: 16,
  needSeconds: l => emEnd(l) + MIN_HOLD + OUT,
  glyph,
  glyphDecor: slices,
};

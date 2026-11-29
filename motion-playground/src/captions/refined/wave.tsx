/**
 * 波浪逐字 · 精修版(语义:轻松 / 愉快 / 节奏 / 情绪)
 *
 * 核心动法沿用原版「字形依次轻起伏后落稳」,做成一道从左往右推过去的浪:
 * - 普通字:浪头经过时,字从略低处浮起、被托到浪尖、再轻轻落回基线;顺着浪的坡度微微点头
 *   (上坡后仰、下坡前倾),全程正弦缓动,没有任何硬停
 * - 强调词:浪经过它时浪头更高,词在浪尖从白亮成强调色;词下方一条强调色的波浪线随浪画出
 * - 停留:字完全不动,只有强调词下的波浪线极慢地流动(唯一的小动作)
 * - 退场:第二道浪推过去,把字一个个托起带走(上浮淡出)
 * - 第二行接着第一行的浪继续推,不是两行同时起
 *
 * 参数映射:captionDetailA = 浪高,captionDetailB = 点头幅度。
 */
import { clamp, easeInOutSine, easeOutCubic, exitProgress, lerp, mixColor, type GlyphFrame, type RefinedCtx, type RefinedGroup, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const STAGGER = 0.05;   // 浪头每个字推进的时间
const WAVE = 0.56;      // 单个字被浪托起再落下的时长
const RISE = 20;        // 浪高(参考字号 px)
const EM_RISE = 1.7;
const OUT_DUR = 0.34;
const OUT_STAG = 0.022;
const MIN_HOLD = 0.3;

const charStart = (u: RefinedUnit) => u.seq * STAGGER;
const lastSeq = (l: RefinedLayout) => l.units.length - 1;

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const px = l.px;
  const lt = t - charStart(u);
  const s = clamp(lt / WAVE);
  const H = RISE * px * A * (u.em ? EM_RISE : 1);
  // 从下方 0.35H 浮起 → 浪尖 → 落回 0
  let y = 0.35 * H * (1 - easeOutCubic(s)) - H * Math.sin(Math.PI * easeInOutSine(s)) * (1 - 0.15 * s);
  // 顺坡点头:上坡后仰、下坡前倾
  const rot = s > 0 && s < 1 ? -5 * B * Math.sin(2 * Math.PI * s) * (1 - s) : 0;
  const lift = Math.sin(Math.PI * s);
  const sc = 1 + 0.05 * lift * (u.em ? 1.6 : 1);
  let o = easeOutCubic(lt / 0.2);
  let color: string | undefined;
  if (u.em) color = mixColor(c.color, '#ffffff', 1 - easeOutCubic((s - 0.25) / 0.4));

  // 退场:第二道浪把字托起带走
  const qs = exitProgress(t, dur, u.seq, lastSeq(l), OUT_DUR, OUT_STAG);
  if (qs > 0) {
    y -= H * 0.9 * Math.sin((Math.PI / 2) * qs);
    o *= 1 - easeInOutSine(qs);
  }
  return { o, x: 0, y, sx: sc, sy: sc, rot, blur: 2 * px * Math.max(0, qs - 0.3), color };
}

/** 强调词下的波浪线:随浪从左画出,停留时极慢地流动,退场随字淡掉 */
function waveLine(c: RefinedCtx, g: RefinedGroup) {
  const { t, dur, layout: l } = c;
  const first = g.units[0], last = g.units[g.units.length - 1];
  const draw = easeInOutSine((t - charStart(first) - WAVE * 0.35) / (WAVE * 0.5 + (last.seq - first.seq) * STAGGER));
  if (draw <= 0) return null;
  const out = 1 - easeInOutSine(exitProgress(t, dur, first.seq, lastSeq(l), OUT_DUR, OUT_STAG));
  const h = Math.max(8, 0.2 * l.fontPx * l.emScale);
  const amp = h * 0.28, lambda = Math.max(24, 0.62 * l.fontPx);
  // 短词(如 AI)线至少两个波长,否则只剩一个弯像个笑脸
  const w = Math.max(g.w, 2 * lambda), left = (g.w - w) / 2;
  const phase = t * 1.6; // 极慢流动
  const pts: string[] = [];
  for (let x = 0; x <= w + 0.01; x += 3) pts.push(`${x.toFixed(1)},${(h / 2 + amp * Math.sin((2 * Math.PI * x) / lambda - phase)).toFixed(2)}`);
  const sw = Math.max(2, 3.2 * l.px);
  return <svg aria-hidden="true" width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{
    position: 'absolute', left, bottom: `${(-0.12 * l.fontPx).toFixed(2)}px`, overflow: 'visible', pointerEvents: 'none', opacity: out,
    filter: 'drop-shadow(0 1px 0 rgba(8,8,12,.55)) drop-shadow(0 3px 6px rgba(0,0,0,.4))',
  }}>
    <polyline points={pts.join(' ')} fill="none" stroke={c.color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"
      pathLength={1} strokeDasharray="1 1" strokeDashoffset={lerp(1, 0, draw)} />
  </svg>;
}

export const waveRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 1.12,
  weight: 600,
  emWeight: 700,
  letterSpacing: 0.05,
  readEm: 16,
  emOrigin: '50% 60%',
  needSeconds(l) {
    return lastSeq(l) * STAGGER + WAVE + MIN_HOLD + OUT_DUR + lastSeq(l) * OUT_STAG;
  },
  glyph,
  groupDecor: waveLine,
};

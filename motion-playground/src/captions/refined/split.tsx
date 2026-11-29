/**
 * 上下拼合 · 精修版(语义:结合 / 协作 / 拼合 / 统一:两半对上,严丝合缝)
 *
 * 核心动法沿用原版「每个字的上下两半从错位位置拼合」,做成两条胶片对齐:
 * - 普通字:上半从左、下半从右横向错开(不是斜飞),逐字快速对齐;对上前一瞬减速,
 *   合上时整字纵向「咔」地压 3% 再回位——拼接有手感
 * - 强调词:整句拼好之后,强调词的上下两半先被上下拉开一条缝停在那儿(悬念),
 *   一拍后像磁铁一样「啪」地吸合,合缝处一道强调色细光向左右划开再熄灭,词由白沉成强调色
 * - 停留:静止(合上就是合上)
 * - 退场:沿合缝再切开——上半往左、下半往右错开淡出,和入场对称;逐字,句末收完
 * 参数映射:captionDetailA = 错开距离,captionDetailB = 拼合速度(和原版 detailB 作用一致)。
 */
import type { ReactNode } from 'react';
import { REFINED_SHADOW_LAYER, clamp, easeInCubic, easeOutCubic, easeOutQuint, exitProgress, mixColor, type GlyphFrame, type RefinedCtx, type RefinedGroup, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const STAGGER = 0.026;
const LINE_GAP = 0.12;
const JOIN = 0.34;       // 普通字对齐时长
const EM_GAP_WAIT = 0.14; // 句子拼好后,强调词悬着的时长
const EM_JOIN = 0.16;
const OUT_DUR = 0.22;
const OUT_STAG = 0.01;
const MIN_HOLD = 0.3;

const speedK = (c: RefinedCtx) => Math.max(0.3, c.detailB);
const charStart = (u: RefinedUnit) => u.line * LINE_GAP + u.lineSeq * STAGGER;
/** 普通字全部拼好的时刻 */
const bodyDone = (l: RefinedLayout) => Math.max(0, ...l.units.filter(u => !u.em).map(charStart)) + JOIN;
/** 强调词开始出现(两半悬在缝两边)/ 吸合完成 */
const emAppear = (l: RefinedLayout, g: number) => charStart(l.groups[g].units[0]) + 0.05;
const emSnap = (l: RefinedLayout, g: number) => Math.max(bodyDone(l) - 0.1, emAppear(l, g) + 0.25) + EM_GAP_WAIT + g * 0.12;
const lastSeq = (l: RefinedLayout) => l.units.length - 1;

/** 本字上下两半此刻的偏移 [上半dx, 上半dy, 下半dx, 下半dy] 和合缝进度(1=完全合上) */
function halves(c: RefinedCtx, u: RefinedUnit) {
  const { t, dur, layout: l, detailA: A } = c;
  const px = l.px, k = speedK(c);
  let hx: number, vy: number, op: number, joined: number;
  if (!u.em) {
    const lt = (t - charStart(u)) * k;
    const p = easeOutQuint(lt / JOIN);
    hx = (1 - p) * 34 * px * A; vy = 0;
    op = easeOutCubic(lt / 0.14);
    joined = lt >= JOIN ? 1 : 0;
  } else {
    const ta = t - emAppear(l, u.group), ts = emSnap(l, u.group) - t;
    const G = 0.09 * l.fontPx * l.emScale * Math.min(1.5, A); // 悬着时上下拉开的缝
    op = easeOutCubic(ta / 0.16);
    hx = (1 - easeOutCubic(ta / 0.3)) * 40 * px * A;            // 进场:横向错位先收回
    vy = ts > 0 ? G : G * (1 - easeInCubic(-ts / EM_JOIN));      // 悬着 → 加速吸合
    joined = ts <= -EM_JOIN ? 1 : 0;
  }
  // 退场:沿合缝再切开
  const q = easeInCubic(exitProgress(t, dur, u.seq, lastSeq(l), OUT_DUR, OUT_STAG));
  if (q > 0) { hx += q * 30 * px * A; op *= 1 - q; joined = 0; }
  return { hx, vy, op, joined };
}

function emColor(c: RefinedCtx, u: RefinedUnit) {
  if (!u.em) return undefined;
  const k = c.t - emSnap(c.layout, u.group) - EM_JOIN;
  return mixColor(c.color, '#ffffff', k < 0 ? 0.85 : 0.85 * Math.exp(-k * 6));
}

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, layout: l, detailB: B } = c;
  const h = halves(c, u);
  // 合上一刻纵向「咔」一下
  const at = u.em ? emSnap(l, u.group) + EM_JOIN : charStart(u) + JOIN / speedK(c);
  const kk = t - at;
  const clack = kk > 0 ? 1 - (u.em ? 0.07 : 0.03) * Math.min(1.6, B) * Math.exp(-kk * 14) * Math.cos(kk * 30) : 1;
  const color = emColor(c, u);
  // 没合上时本体隐身(字面透明 + 阴影关掉),由两个半字复制层来画
  if (!h.joined) return { o: 1, x: 0, y: 0, sx: 1, sy: 1, blur: 0, color, shadow: 'none', hideText: true };
  return { o: 1, x: 0, y: 0, sx: 1, sy: clack, blur: 0, color };
}

/** 两个半字复制层 */
function halvesDecor(c: RefinedCtx, u: RefinedUnit): ReactNode {
  const h = halves(c, u);
  if (h.joined || h.op <= 0.001 || !u.text.trim()) return null;
  const color = emColor(c, u);
  const base = { ...REFINED_SHADOW_LAYER, position: 'absolute' as const, left: 0, top: 0, whiteSpace: 'pre' as const, pointerEvents: 'none' as const, color, WebkitTextFillColor: 'currentcolor', opacity: Number(h.op.toFixed(3)) };
  return <>
    <span aria-hidden="true" className="rcap-ch" style={{ ...base, clipPath: 'inset(-40% -40% 50% -40%)', transform: `translate(${(-h.hx).toFixed(2)}px,${(-h.vy).toFixed(2)}px)` }}>{u.text}</span>
    <span aria-hidden="true" className="rcap-ch" style={{ ...base, clipPath: 'inset(50% -40% -40% -40%)', transform: `translate(${h.hx.toFixed(2)}px,${h.vy.toFixed(2)}px)` }}>{u.text}</span>
  </>;
}

/** 强调词吸合那一刻,合缝处的光线向两边划开 */
function seam(c: RefinedCtx, g: RefinedGroup): ReactNode {
  const { t, layout: l } = c;
  const k = t - emSnap(l, g.index) - EM_JOIN;
  if (k < -0.04 || k > 0.45) return null;
  const grow = easeOutCubic((k + 0.04) / 0.25);
  const op = clamp((k + 0.04) / 0.04) * (1 - clamp((k - 0.12) / 0.33));
  const hgt = Math.max(1.5, 2.5 * l.px);
  return <span aria-hidden="true" style={{
    position: 'absolute', left: '50%', top: '50%', width: `${(g.w * (0.3 + 1.0 * grow)).toFixed(1)}px`, height: `${hgt.toFixed(2)}px`,
    transform: 'translate(-50%,-50%)', borderRadius: `${hgt}px`, pointerEvents: 'none',
    background: `linear-gradient(to right, transparent, ${mixColor(c.color, '#ffffff', 0.5)} 30%, #fff 50%, ${mixColor(c.color, '#ffffff', 0.5)} 70%, transparent)`,
    boxShadow: `0 0 ${(10 * l.px).toFixed(1)}px ${c.color}`,
    opacity: Number(op.toFixed(3)),
  }} />;
}

export const splitRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 60 / 52,
  weight: 700,
  emWeight: 800,
  letterSpacing: 0.04,
  readEm: 16,
  emOrigin: '50% 50%',
  needSeconds(l) {
    const enter = l.groups.length ? Math.max(...l.groups.map(g => emSnap(l, g.index))) + EM_JOIN + 0.2 : bodyDone(l);
    return enter + MIN_HOLD + OUT_DUR + lastSeq(l) * OUT_STAG;
  },
  glyph,
  glyphDecor: halvesDecor,
  groupDecor: seam,
};

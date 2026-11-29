/**
 * 弹跳强调 · 精修版(移植自隔离 Opus 原作 caption-bounce/board.html,动作逐拍照搬)
 *
 * - 普通字逐字从下方短促弹起:阻尼弹簧轻过冲 + 0.86→1 放大 + 一点运动模糊
 * - 强调词「先空一拍」再从上方砸下:压扁—回弹—定住;落地瞬间先亮成近白再沉回强调色
 * - 落地时同行邻字被推开再弹回(按距离衰减)
 * - 强调词下划线落地后从左划出,退场时向右收走
 * - 停留:整句慢慢上浮 2px,强调词 ±1.2% 慢呼吸
 * - 退场:逐字快速上抬 + 淡出 + 微模糊,最后一个字恰好在句末收完
 *
 * 参数映射:captionDetailA = 入场位移幅度(上弹/下砸距离),captionDetailB = 冲击力度(压扁、推开邻字)。
 */
import { clamp, easeInCubic, easeOutCubic, exitProgress, lerp, mixColor, spring, type GlyphFrame, type RefinedCtx, type RefinedGroup, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const STAGGER = 0.032;  // 普通字间隔
const OUT_DUR = 0.2;    // 单字退场
const OUT_STAG = 0.01;
const LINE_GAP = 0.18;  // 第二行延后
const EM_WAIT = 0.12 + 0.16; // 强调词比它的错峰位置晚这么多才落地
const MIN_HOLD = 0.25;  // 短句压缩时至少留给「看清」的停留

const charStart = (u: RefinedUnit) => u.line * LINE_GAP + u.lineSeq * STAGGER;
const impactOf = (l: RefinedLayout, g: number) => charStart(l.groups[g].units[0]) + EM_WAIT;
const lastSeq = (l: RefinedLayout) => l.units.length - 1;

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const px = l.px;
  let o: number, x = 0, y: number, sx: number, sy: number, blur: number, color: string | undefined;
  const st = charStart(u);

  if (!u.em) {
    // 普通字:从下方短促弹起,轻过冲
    const lt = t - st;
    const p = spring(lt, 3.2, 0.62);
    o = easeOutCubic(lt / 0.14);
    y = (1 - p) * 26 * px * A;
    sx = sy = lerp(0.86, 1, p);
    blur = (1 - easeOutCubic(lt / 0.16)) * 6 * px;
    // 强调词落地时,同行邻字被轻轻推开再回弹
    for (const g of l.groups) {
      const k = t - impactOf(l, g.index);
      if (g.line !== u.line || k <= 0) continue;
      const dist = u.cx - g.cx;
      const fall = Math.exp(-Math.abs(dist) / (160 * px));
      x += (dist > 0 ? 1 : -1) * 7 * px * B * fall * Math.exp(-k * 9) * Math.sin(k * 30);
    }
  } else {
    // 强调词:先空着,一拍后从上方砸下,压扁 - 回弹 - 定住
    const impact = impactOf(l, u.group);
    const et = t - (impact - 0.16);
    const pd = spring(et, 2.6, 0.38);
    o = easeOutCubic(et / 0.08);
    y = (1 - pd) * -46 * px * A;
    sx = sy = lerp(0.35, 1, spring(et, 2.8, 0.42));
    blur = (1 - easeOutCubic(et / 0.12)) * 8 * px;
    const k2 = t - impact;
    if (k2 > 0) {
      const sq = Math.exp(-k2 * 11) * Math.sin(k2 * 34 + 1.2);
      sx *= 1 + 0.10 * B * sq; sy *= 1 - 0.13 * B * sq;
      // 落地一瞬高光,再沉回强调色
      color = mixColor(c.color, '#ffffff', 0.8 * Math.exp(-k2 * 7));
    } else color = mixColor(c.color, '#ffffff', 0.8);
    // 停留时极轻微呼吸
    const hold = clamp((t - impact - 0.6) / 0.4);
    const br = 1 + 0.012 * hold * Math.sin((t - impact) * 2 * Math.PI * 0.7);
    sx *= br; sy *= br;
  }

  // 整句停留时极慢上浮 2px,保持「活着」
  y -= 2 * px * clamp(t / dur);

  // 退场:逐字快速上抬淡出,干净收走
  const q = easeInCubic(exitProgress(t, dur, u.seq, lastSeq(l), OUT_DUR, OUT_STAG));
  if (q > 0) { o *= 1 - q; y -= 14 * px * q; blur += 5 * px * q; }

  return { o, x, y, sx, sy, blur, color };
}

/** 强调下划线:落地后从左划出,退场时向右收走 */
function underline(c: RefinedCtx, g: RefinedGroup) {
  const { t, dur, layout: l } = c;
  const bt = t - impactOf(l, g.index) - 0.05;
  const out = easeInCubic(exitProgress(t, dur, g.units[0].seq, lastSeq(l), OUT_DUR, OUT_STAG));
  const leaving = out > 0;
  return <span aria-hidden="true" className="rcap-bounce-bar" style={{
    height: `${Math.max(2, 4 * l.px).toFixed(2)}px`,
    bottom: `${(0.035 * l.fontPx).toFixed(2)}px`,
    background: c.color,
    transformOrigin: leaving ? '100% 50%' : '0 50%',
    transform: `scaleX(${(leaving ? 1 - out : easeOutCubic(bt / 0.32)).toFixed(4)})`,
    opacity: leaving ? 1 - out : bt > 0 ? 1 : 0,
  }} />;
}

export const bounceRefined: RefinedStyleDef = {
  // 原作正文 52px / 默认字号 44 → 默认观感与原作一致
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 60 / 52,
  weight: 600,
  emWeight: 700,
  letterSpacing: 0.04,
  // 一行超过 16 个字就拆两行(原作长句 19 字拆成两行)
  readEm: 16,
  emOrigin: '50% 85%',
  needSeconds(l) {
    const lastStart = Math.max(0, ...l.units.map(charStart));
    const lastImpact = Math.max(0, ...l.groups.map(g => impactOf(l, g.index)));
    const enterEnd = Math.max(lastStart + 0.42, l.groups.length ? lastImpact + 0.45 : 0);
    return enterEnd + MIN_HOLD + OUT_DUR + lastSeq(l) * OUT_STAG;
  },
  glyph,
  groupDecor: underline,
};

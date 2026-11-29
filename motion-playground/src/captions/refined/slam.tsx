/**
 * 冲击砸入 · 精修版(语义:冲击 / 警示 / 关键 / 结论)
 *
 * 核心动法沿用原版「整句同时由大砸落」,改成两记重拳:
 * - 第一记:整句(除强调词)作为一个整体从 1.9 倍加速砸到屏幕上(越近越快,不是缓出),
 *   砸中瞬间整体往里一缩再回弹,整句短促震动,运动模糊在砸中前收干净
 * - 第二记:句子落稳后空出的强调词位置停一拍,强调词从更大(2.6 倍)单独砸进空位,
 *   砸中时整句再震一次,强调词先爆白再沉回强调色,一圈强调色冲击框从词边向外炸开消失
 * - 停留:完全静止(结论就该钉住)
 * - 退场:整句一起微缩 + 模糊 + 淡出,0.16 秒干脆收走
 *
 * 参数映射:captionDetailA = 砸入起始倍数,captionDetailB = 冲击力度(回缩、震动、冲击框)。
 */
import { clamp, easeInQuad, easeInCubic, easeOutCubic, exitProgress, lerp, mixColor, ring, wholeScaleOffset, type GlyphFrame, type RefinedCtx, type RefinedGroup, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const IN = 0.15;        // 整句砸入时长(加速)
const EM_GAP = 0.2;     // 句子砸中后空这么久,强调词再砸
const EM_IN = 0.13;
const OUT_DUR = 0.16;
const MIN_HOLD = 0.35;

const emHit = (l: RefinedLayout) => (l.groups.length ? IN + EM_GAP + EM_IN : -1);

/** 砸入曲线:起始倍数 S0 加速落到 1;砸中后回缩一下再回弹 */
function slamScale(t: number, T: number, S0: number, B: number, depth: number) {
  if (t < T) return lerp(S0, 1, easeInQuad(t / T));
  return 1 - depth * B * ring(t - T, 4.2, 9);
}

/** 整句震动:两次冲击(句子、强调词)各一次,衰减很快 */
function shake(t: number, l: RefinedLayout, B: number): [number, number] {
  const px = l.px;
  let x = 6 * px * B * ring(t - IN, 13, 12) , y = 3 * px * B * ring(t - IN, 11, 12, 1.1);
  const h = emHit(l);
  if (h > 0) { x += 8 * px * B * ring(t - h, 12, 11, 0.4); y += 4 * px * B * ring(t - h, 10, 11, 2); }
  return [x, y];
}

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const px = l.px;
  const S0 = 1 + 0.9 * A;
  const Ss = slamScale(t, IN, S0, B, 0.045);
  let o = easeOutCubic(t / 0.08);
  let S = Ss, x: number, y: number, blur = t < IN ? 7 * px * (1 - t / IN) : 0;
  let color: string | undefined;
  [x, y] = wholeScaleOffset(l, u, Ss);

  if (u.em) {
    const g = l.groups[u.group];
    const h = emHit(l);
    const et = t - (h - EM_IN);
    const Se = slamScale(et, EM_IN, 1 + 1.6 * A, B, 0.07);
    S = Ss * Se;
    // 词绕自己中心放大,词中心再跟着整句走
    x = g.cx * (Ss - 1) + (u.cx - g.cx) * (S - 1);
    o = easeOutCubic(et / 0.06);
    blur = et < EM_IN ? 9 * px * (1 - clamp(et / EM_IN)) : 0;
    const k = t - h;
    color = mixColor(c.color, '#ffffff', k > 0 ? 0.85 * Math.exp(-k * 6) : 0.85);
  }

  const [sx, sy] = shake(t, l, B);
  x += sx; y += sy;

  // 退场:整句一起收走
  const q = easeInCubic(exitProgress(t, dur, 0, 0, OUT_DUR, 0));
  if (q > 0) {
    const Sq = 1 - 0.07 * q;
    const [dx, dy] = wholeScaleOffset(l, u, Sq);
    x += dx; y += dy; S *= Sq; o *= 1 - q; blur += 5 * px * q;
  }
  return { o, x, y, sx: S, sy: S, blur, color };
}

/** 冲击框:强调词砸中时,一圈强调色细框从词边向外炸开并消失 */
function shock(c: RefinedCtx, _g: RefinedGroup) {
  const { t, layout: l, detailB: B } = c;
  const k = t - emHit(l);
  if (k <= 0 || k > 0.45 || B <= 0) return null;
  const p = easeOutCubic(k / 0.4);
  const pad = 0.1 * l.fontPx * l.emScale;
  return <span aria-hidden="true" style={{
    position: 'absolute', left: -pad, right: -pad, top: '6%', bottom: '2%', pointerEvents: 'none',
    border: `${Math.max(2, 3 * l.px).toFixed(2)}px solid ${c.color}`, borderRadius: 4,
    boxShadow: '0 0 0 1px rgba(8,8,12,.35)',
    opacity: (1 - p) * Math.min(1, B), transform: `scale(${lerp(1, 1.18 + 0.12 * B, p).toFixed(4)},${lerp(1, 1.35 + 0.2 * B, p).toFixed(4)})`,
  }} />;
}

export const slamRefined: RefinedStyleDef = {
  // 砸入类要压得住:比 bounce 略大、更粗
  fontScale: 54 / 44,
  refPx: 54,
  emScale: 1.18,
  weight: 800,
  emWeight: 900,
  letterSpacing: 0.03,
  readEm: 15,
  emOrigin: '50% 50%',
  needSeconds(l) {
    const enterEnd = l.groups.length ? emHit(l) + 0.3 : IN + 0.3;
    return enterEnd + MIN_HOLD + OUT_DUR;
  },
  glyph,
  groupDecor: shock,
};

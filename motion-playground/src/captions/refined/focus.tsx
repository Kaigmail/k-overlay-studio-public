/**
 * 聚焦变清 · 精修版(语义:清晰 / 洞察 / 本质 / 理解:摄影师拉焦)
 *
 * 核心动法沿用原版「整句从虚焦变清晰,字形位置保持稳定」,做成真实的拉焦:
 * - 整句同时从虚焦淡入,焦点用 S 形曲线拉过来(不是线性去模糊);拉焦时镜头「呼吸」,
 *   整句从 103.5% 收到 100%;到焦点后轻轻「找焦」——过焦一点点再回实,像手动跟焦
 * - 强调词 = 焦点转移:整句清晰时它还在另一个焦平面上(虚、半透明、白色);停一拍后焦点「转」到它:
 *   它变实并亮成强调色,同时其余的字短暂虚一点、暗一点(景深让位),随后其余字再回实,整句都可读
 * - 停留:静止,位置纹丝不动
 * - 退场:整句一起失焦淡出(焦点拉走 + 镜头呼吸 100%→102%),句末收完
 * 参数映射:captionDetailA = 起始虚焦程度,captionDetailB = 焦点转移时其余字的让位程度。
 */
import { clamp, easeInCubic, easeInOutCubic, easeOutCubic, mixColor, tailProgress, wholeScaleOffset, type GlyphFrame, type RefinedCtx, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const PULL = 0.55;     // 主拉焦
const HUNT = 0.24;     // 过焦再回实
const EM_BEAT = 0.2;
const RACK = 0.3;      // 焦点转到强调词
const RECOVER = 0.45;  // 其余字回实
const OUT = 0.34;
const MIN_HOLD = 0.35;

const rackAt = (_l: RefinedLayout, g: number) => PULL + EM_BEAT + g * (RACK + 0.1);
/** 0→1→0:焦点转到强调词期间,其余字的「让位」程度 */
function yieldK(c: RefinedCtx) {
  let k = 0;
  for (const g of c.layout.groups) {
    const d = c.t - rackAt(c.layout, g.index);
    if (d <= 0) continue;
    k = Math.max(k, d < RACK ? easeInOutCubic(d / RACK) : 1 - easeInOutCubic((d - RACK) / RECOVER));
  }
  return k;
}

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailA: A, detailB: B } = c;
  const px = l.px;
  const pull = easeInOutCubic(t / PULL);
  // 找焦:到焦后过焦一点再回实
  const h = t > PULL * 0.85 ? Math.sin(Math.PI * clamp((t - PULL * 0.85) / HUNT)) : 0;
  let blur = (1 - pull) * 13 * px * A + h * 1.3 * px;
  let o = easeOutCubic(t / 0.3);
  let S = 1 + 0.035 * (1 - easeOutCubic(t / (PULL + 0.1)));
  let color: string | undefined;
  if (u.em) {
    const d = t - rackAt(l, u.group);
    const r = easeInOutCubic(d / RACK);
    // 另一个焦平面:主拉焦之后还留着 5px 虚、半透明
    blur = Math.max(blur, (1 - r) * 5.5 * px);
    o *= 0.55 + 0.45 * r;
    color = d <= 0 ? '#ffffff' : mixColor(c.color, '#ffffff', 0.7 * (1 - r) + 0.15 * Math.exp(-Math.max(0, d - RACK) * 5));
    S *= 1 + 0.025 * Math.sin(Math.PI * clamp(d / RACK));
  } else {
    const y = yieldK(c) * Math.min(1.6, B);
    blur += 1.4 * px * y;
    o *= 1 - 0.2 * y;
  }
  // 退场:失焦淡出
  const q = tailProgress(t, dur, OUT);
  if (q > 0) { blur += easeInOutCubic(q) * 10 * px; o *= 1 - easeInCubic(q); S *= 1 + 0.02 * easeOutCubic(q); }
  const [x, yy] = wholeScaleOffset(l, u, S);
  return { o, x, y: yy, sx: S, sy: S, blur, color };
}

export const focusRefined: RefinedStyleDef = {
  fontScale: 52 / 44,
  refPx: 52,
  emScale: 58 / 52,
  weight: 600,
  emWeight: 800,
  letterSpacing: 0.04,
  readEm: 16,
  emOrigin: '50% 50%',
  needSeconds(l) {
    const enter = l.groups.length ? Math.max(...l.groups.map(g => rackAt(l, g.index))) + RACK + 0.15 : PULL + HUNT;
    return enter + MIN_HOLD + OUT;
  },
  glyph,
};

/**
 * 描边填色 · 精修版(语义:构建 / 成形 / 实现 / 完善)
 *
 * 核心动法沿用原版「先显示空心轮廓,再从下向上填满字形」,做成「往模具里灌满」:
 * - 空心轮廓逐字快速出现(微缩放 0.94→1),先把句子的骨架立起来
 * - 填色像液面:从字底往上涨,液面略带倾斜、边缘柔;涨潮从左往右推过整行(第二行接着推)
 * - 强调词:普通字灌满后再等一拍,用强调色单独灌,灌得更快;灌满那一下字轻轻「鼓」一下
 * - 停留:完全静止(实心字,轮廓藏在填色下)
 * - 退场:液面从上往下退回去(又露出空心轮廓),随即轮廓淡出,在句末收完
 *
 * 参数映射:captionDetailA = 空心轮廓线粗细,captionDetailB = 灌注速度(和原版「时间系数」同向:大=快)。
 * strokeOn 描边作用在填满后的实心字上(原描边投影);空心阶段用样式自己的细轮廓。
 */
import type { ReactNode } from 'react';
import { REFINED_SHADOW_LAYER, clamp, easeInCubic, easeInOutCubic, easeOutCubic, tailProgress, type GlyphFrame, type RefinedCtx, type RefinedLayout, type RefinedStyleDef, type RefinedUnit } from './base';

const IN_STAG = 0.022;
const IN = 0.18;
const FILL_START = 0.22;
const SWEEP = 0.34;      // 涨潮从行首推到行尾
const LINE_GAP = 0.12;
const FILL = 0.34;
const EM_BEAT = 0.14;
const EM_FILL = 0.24;
const EM_GAP = 0.16;
const OUT = 0.36;
const MIN_HOLD = 0.3;
const TILT = 8;          // 液面倾斜(度)

const speed = (c: { detailB: number }) => Math.max(0.3, c.detailB);
const lineW = (l: RefinedLayout, line: number) => l.lines[line].reduce((n, x) => n + x.w, 0);
/** 普通字开始灌的时刻(设计时间,未除速度) */
const fillAt = (l: RefinedLayout, u: RefinedUnit) => {
  const w = Math.max(1, lineW(l, u.line));
  return FILL_START + u.line * LINE_GAP + clamp((u.cx + w / 2) / w) * SWEEP;
};
const normalFull = (l: RefinedLayout) => Math.max(FILL_START, ...l.units.filter(u => !u.em).map(u => fillAt(l, u))) + FILL;
const emAt = (l: RefinedLayout, g: number) => normalFull(l) + EM_BEAT + g * EM_GAP;

/** 本字液面高度 0→1 */
function level(c: RefinedCtx, u: RefinedUnit) {
  const l = c.layout, k = speed(c);
  const h = u.em ? easeOutCubic((c.t - emAt(l, u.group) / k) / (EM_FILL / k)) : easeInOutCubic((c.t - fillAt(l, u) / k) / (FILL / k));
  // 退场:液面先往下退
  const q = tailProgress(c.t, c.dur, OUT);
  return Math.min(h, 1 - easeInOutCubic(q / 0.65));
}

function glyph(c: RefinedCtx, u: RefinedUnit): GlyphFrame {
  const { t, dur, layout: l, detailB: B } = c;
  const lt = t - u.seq * IN_STAG;
  const e = easeOutCubic(lt / IN);
  let s = 0.94 + 0.06 * e;
  if (u.em) {
    // 灌满那一下轻轻鼓一下
    const k = t - (emAt(l, u.group) + EM_FILL) / speed(c);
    if (k > 0) s *= 1 + 0.07 * Math.max(0.3, B) * Math.exp(-k * 7) * Math.sin(Math.min(k * 16, Math.PI * 3));
  }
  const q = tailProgress(t, dur, OUT);
  const o = e * (1 - easeInCubic(clamp((q - 0.45) / 0.55)));
  // 字本体只占位(透明、无阴影),轮廓和填色都由下面两层画
  return { o, x: 0, y: 0, sx: s, sy: s, blur: 0, color: 'transparent', shadow: 'none' };
}

function layers(c: RefinedCtx, u: RefinedUnit): ReactNode {
  if (!u.text.trim()) return null;
  const px = c.layout.px;
  const h = level(c, u);
  const ink = u.em ? c.color : '#ffffff';
  const edge = h * 112 - 6;
  const mask = h >= 1 ? undefined : `linear-gradient(${TILT}deg, #000 ${(edge - 5).toFixed(1)}%, transparent ${(edge + 5).toFixed(1)}%)`;
  const full = { position: 'absolute' as const, left: 0, top: 0, right: 0, bottom: 0, pointerEvents: 'none' as const, whiteSpace: 'pre' as const };
  return <>
    <span aria-hidden="true" style={{
      ...full, color: 'transparent', textShadow: 'none',
      WebkitTextStroke: `${(Math.max(0.5, c.detailA) * 1.6 * px).toFixed(2)}px ${u.em ? c.color : 'rgba(255,255,255,.95)'}`,
      filter: `drop-shadow(0 0 ${(1.2 * px).toFixed(2)}px rgba(0,0,0,.75)) drop-shadow(0 ${(2 * px).toFixed(2)}px ${(4 * px).toFixed(2)}px rgba(0,0,0,.45))`,
    }}>{u.text}</span>
    {h > 0 && <span aria-hidden="true" className="rcap-ch" style={{ ...full, ...REFINED_SHADOW_LAYER, color: ink, WebkitMaskImage: mask, maskImage: mask }}>{u.text}</span>}
  </>;
}

export const outlineRefined: RefinedStyleDef = {
  fontScale: 54 / 44,
  refPx: 54,
  emScale: 60 / 54,
  weight: 800,
  emWeight: 900,
  letterSpacing: 0.05,
  readEm: 15,
  emOrigin: '50% 80%',
  needSeconds: l => (l.groups.length ? emAt(l, l.groups.length - 1) + EM_FILL + 0.2 : normalFull(l)) + MIN_HOLD + OUT,
  glyph,
  glyphDecor: layers,
};

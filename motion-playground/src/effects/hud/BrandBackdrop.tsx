import { useEffect, useRef } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useCardElapsed } from "./useTimelineTime";
import { useStageSize } from "../../stage";
import { ACCENT_OPTIONS, THEME_OPTIONS } from "./accent";

// @refined-classic 10-11 整卡重做成科技感背景(网格 / 点阵),只有这一种样子,不另做 Plate 分支

export interface BrandBackdropParams {
  theme: "dark" | "light";
  accent: string;
  /** 图案:grid 透视网格 / dots 点阵 */
  pattern: "grid" | "dots";
  /** 底色:ink 深墨 / black 纯黑 / warm 暖褐 */
  base: "ink" | "black" | "warm";
  /** 网格形态:tunnel 上下对穿(中间留空)/ floor 只有地面 */
  gridStyle: "tunnel" | "floor";
  /** 线 / 点的颜色:neutral 中性 / accent 跟强调色 */
  gridColor: "neutral" | "accent";
  /** 网格浓度(0 = 不要网格) */
  grid: number;
  /** 网格向观众推进的速度(格/秒,越小越慢) */
  gridSpeed: number;
  /** 网格横线的弧度(0 = 直线透视) */
  curve: number;
  /** 点阵浓度(0 = 不要);只在点阵图案下生效 */
  dots: number;
  /** 点阵密度:越大点越密 */
  density: number;
  /** 强调色光团强度(0 = 不要) */
  glow: number;
  /** 四角压暗 */
  vignette: number;
  /** 整体浓度:垫在人物下面时往下压 */
  dim: number;
  __t?: number;
  __start?: number;
}

// canvas 取不到 CSS 变量,按强调色写死(取值同 hud.css 的 --hud-*)
const RGB: Record<string, [number, number, number]> = {
  blue: [95, 160, 250],
  teal: [69, 198, 207],
  violet: [143, 134, 234],
  pink: [248, 123, 172],
  lav: [185, 178, 238],
  alert: [232, 134, 134],
  green: [111, 208, 140],
  orange: [240, 162, 79],
};

const BASE_DARK: Record<string, [string, string]> = {
  ink: ["#06080e", "#0c0f18"],
  black: ["#000000", "#05060a"],
  warm: ["#0b0806", "#151009"],
};
const BASE_LIGHT: Record<string, [string, string]> = {
  ink: ["#eef1f6", "#e2e6ee"],
  black: ["#f3f3f4", "#e6e6e8"],
  warm: ["#f5efe6", "#eae0d2"],
};

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const rgba = (c: readonly number[], a: number) =>
  `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(4)})`;
const mix = (a: readonly number[], b: readonly number[], f: number) =>
  [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

/** 点阵光波:每 WAVE_P 秒从一个偏离中心的点扩散一圈,起点轮换 */
const WAVE_P = 9;
const WAVE_ORIGINS: [number, number][] = [
  [0.12, 0.82],
  [0.88, 0.16],
  [0.9, 0.86],
  [0.1, 0.14],
];

/** 网格 / 点阵的间距:密度 0 → 44px,100 → 14px(按 1080 短边等比) */
const pitch = (W: number, H: number, density: number) =>
  (44 - 30 * clamp01(density / 100)) * (Math.min(W, H) / 1080);

/** 透视网格:相机高 1,地面 y=+1 / 天花板 y=-1,焦距 = 半屏高(Z=1 的横线刚好落在画面上下边) */
const SP = 0.42; // 一格的世界长度
const Z_MIN = 0.5;
const Z_MAX = 8;
const X_MAX = 17; // 竖线左右各几根

/** 扫描光:每 SCAN_P 秒从远处沿网格扫向观众一次,扫完歇一会儿 */
const SCAN_P = 8;
const SCAN_RUN = 4.6;

function drawGrid(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  p: BrandBackdropParams,
  k: number,
  lineRgb: readonly number[],
  acc: readonly number[],
  light: boolean,
) {
  const g = (p.grid / 100) * k * (light ? 0.75 : 1);
  if (g <= 0) return;
  const cx = W / 2;
  const cy = H / 2;
  const F = H / 2;
  const bow = ((Number.isFinite(p.curve) ? p.curve : 40) / 100) * H * 0.22;
  const adv = Math.max(0, t * (Number.isFinite(p.gridSpeed) ? p.gridSpeed : 0.15));
  const phase = adv - Math.floor(adv);
  // 远处淡出:按「相邻两条横线在屏上隔多远」算,间距小于 ~26px 就开始淡,小于 ~10px 已经没了。
  // 这样横线在挤密之前就融进暗处,地平线那里不会挤出一条亮带;竖线用同一把尺子,一起收住。
  const unit = Math.min(W, H) / 1080;
  const fade = (z: number) => {
    const gap = (F * SP) / (z * (z + SP));
    const f = clamp01((gap - 10 * unit) / (16 * unit));
    return f * f * (3 - 2 * f);
  };
  // 屏幕坐标:s=+1 地面 / -1 天花板
  const proj = (X: number, Z: number, s: number): [number, number] => {
    const sx = cx + (F * X) / Z;
    const d = Math.min(1, 1 / Z);
    const u = (sx - cx) / cx;
    return [sx, cy + s * (F / Z + bow * d * u * u)];
  };

  // 扫描光所在的深度(淡出处 → 近,先慢后快),和它的强度包络
  const sc = t - Math.floor(t / SCAN_P) * SCAN_P;
  const sp = sc >= SCAN_RUN ? 1 : sc / SCAN_RUN;
  const scanOn = sc < SCAN_RUN ? Math.sin(Math.PI * sp) : 0;
  const scanZ = 4.2 * Math.pow(1 - sp, 1.6) + 0.6;
  const scanAt = (z: number) => {
    if (scanOn <= 0) return 0;
    const e = (z - scanZ) / (0.3 + scanZ * 0.1);
    return scanOn * Math.exp(-e * e) * fade(z);
  };

  const rows = Math.ceil((Z_MAX - Z_MIN) / SP) + 1;
  const halves = p.gridStyle === "floor" ? [1] : [1, -1];
  ctx.lineCap = "round";

  for (const s of halves) {
    // 横线:越近越亮、线越细越利;越远越淡,挤密之前就消失
    for (let i = 0; i < rows; i++) {
      const Z = Z_MIN + (i + 1 - phase) * SP;
      if (Z <= Z_MIN || Z > Z_MAX) continue;
      const near = clamp01((1.6 - Z) / 1.1); // 0 远 → 1 贴脸
      const a = g * 0.6 * fade(Z) * (0.35 + 0.9 * near);
      const boost = scanAt(Z);
      if (a + boost <= 0.004) continue;
      ctx.beginPath();
      const STEP = 40;
      for (let n = 0; n <= STEP; n++) {
        const sx = (W * n) / STEP;
        const [x, y] = proj(((sx - cx) * Z) / F, Z, s);
        if (n) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.strokeStyle = rgba(lineRgb, a);
      ctx.lineWidth = 1.4 - near * 0.5;
      ctx.stroke();
      if (boost > 0.01) {
        // 扫描光:一道软辉光 + 一条亮芯
        ctx.strokeStyle = rgba(acc, boost * g * (light ? 0.3 : 0.24));
        ctx.lineWidth = 8 + near * 10;
        ctx.stroke();
        ctx.strokeStyle = rgba(light ? mix(acc, [20, 24, 36], 0.25) : mix(acc, [255, 255, 255], 0.35), boost * g * 1.0);
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    }

    // 竖线:从远处扇出,分段画,好让淡出和扫描光沿线变化
    const SEG = 22;
    for (let j = -X_MAX; j <= X_MAX; j++) {
      const X = j * SP;
      const side = 1 - Math.abs(j) / (X_MAX + 2);
      for (let n = 0; n < SEG; n++) {
        const z0 = Z_MIN * Math.pow(Z_MAX / Z_MIN, n / SEG);
        const z1 = Z_MIN * Math.pow(Z_MAX / Z_MIN, (n + 1) / SEG);
        const zm = (z0 + z1) / 2;
        const a = g * 0.4 * fade(zm) * side;
        const boost = scanAt(zm) * side;
        if (a + boost * 0.4 <= 0.004) continue;
        const [x0, y0] = proj(X, z0, s);
        const [x1, y1] = proj(X, z1, s);
        if ((x0 < -50 && x1 < -50) || (x0 > W + 50 && x1 > W + 50)) continue;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.strokeStyle = boost > 0.01 ? rgba(mix(lineRgb, acc, clamp01(boost)), a + boost * g * 0.5) : rgba(lineRgb, a);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }
}

function drawDots(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  p: BrandBackdropParams,
  k: number,
  lineRgb: readonly number[],
  acc: readonly number[],
  light: boolean,
) {
  const base = (p.dots / 100) * k * (light ? 0.8 : 1);
  if (base <= 0) return;
  const step = pitch(W, H, p.density);
  const R = Math.hypot(W, H) / 2;

  // 光波:起点轮换,半径从 0 扩到最远角,强度先升后落
  const cyc = Math.floor(t / WAVE_P);
  const wp = (t - cyc * WAVE_P) / WAVE_P;
  const [ox, oy] = WAVE_ORIGINS[cyc % WAVE_ORIGINS.length];
  const OX = ox * W;
  const OY = oy * H;
  const reach = Math.max(Math.hypot(OX, OY), Math.hypot(W - OX, OY), Math.hypot(OX, H - OY), Math.hypot(W - OX, H - OY));
  const ringR = Math.pow(wp, 0.8) * reach * 1.05;
  const ringW = 0.06 * R + 0.05 * R * wp;
  const env = Math.sin(Math.PI * wp);

  const dotRgb = light ? lineRgb : mix(lineRgb, [255, 255, 255], 0.1);
  const litRgb = light ? acc : mix(acc, [255, 255, 255], 0.12);
  const r0 = step * 0.07 + 0.45;
  // 点阵以画面中心对齐,左右上下对称
  const x0 = W / 2 - Math.floor(W / 2 / step) * step;
  const y0 = H / 2 - Math.floor(H / 2 / step) * step;
  for (let y = y0; y <= H; y += step) {
    for (let x = x0; x <= W; x += step) {
      // 光波经过:点变大变亮、颜色往强调色走;身后留一小段余晖
      const dd = Math.hypot(x - OX, y - OY) - ringR;
      const e = dd / ringW;
      let wave = Math.exp(-e * e);
      if (dd < 0) wave = Math.max(wave, Math.exp(dd / (0.35 * R)) * 0.22);
      wave *= env;
      const rad = r0 * (1 + 1.5 * wave);
      const a = Math.min(1, base * 0.42 + wave * Math.min(1, base * 1.8) * 0.75);
      ctx.fillStyle = rgba(wave > 0.02 ? mix(dotRgb, litRgb, wave) : dotRgb, a);
      if (rad < 1.1) {
        ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      } else {
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // 光波本体的一圈极淡的光晕,让"扩散"读得出来
  if (env > 0.02) {
    const inner = Math.max(0, ringR - ringW * 1.6);
    const ring = ctx.createRadialGradient(OX, OY, inner, OX, OY, ringR + ringW * 1.6);
    ring.addColorStop(0, rgba(acc, 0));
    ring.addColorStop(0.5, rgba(acc, env * base * (light ? 0.06 : 0.09)));
    ring.addColorStop(1, rgba(acc, 0));
    ctx.fillStyle = ring;
    ctx.fillRect(0, 0, W, H);
  }
}

/**
 * 品牌底板:讲解 / demo 时垫在缩小人物下面的全屏科技感背景。
 *
 * 两种图案(pattern):
 * - grid 透视网格:上下两片(或只有地面)向远处延伸,缓慢向观众推进;近处线更亮更利,
 *   远处的线在挤密之前就淡出,融进中间的暗区(不在地平线挤出亮带);
 *   每 8 秒一道扫描光从远处沿网格扫过来。
 * - dots 点阵:平面、等距的整齐点阵;每 9 秒一道柔和的光波从四角轮流扩散开,
 *   经过的点变大变亮。
 * 不放任何随机闪烁的点。
 * 共用:底色、强调色光团、中心压暗(留给人物和卡片)、四角压暗、整体浓度。
 *
 * 画面是时间轴时间的纯函数(useCardElapsed),导出逐帧确定;一张 canvas,不堆 DOM。
 */
function BrandBackdrop({ params, playToken }: EffectProps<BrandBackdropParams>) {
  const { theme, accent, pattern, base, gridStyle, gridColor, grid, gridSpeed, curve, dots, density, glow, vignette, dim } =
    params;
  const { w: W, h: H } = useStageSize();
  const t = useCardElapsed(params, playToken);
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    const light = theme === "light";
    // 自定义色值(含「转变橙」)不在表里:直接解析,别退回蓝色
    const acc: [number, number, number] =
      RGB[accent] ?? (/^#[0-9a-fA-F]{6}$/.test(accent) ? [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16)) as [number, number, number] : RGB.blue);
    const neutral = light ? [34, 42, 60] : [214, 224, 242];
    const lineRgb = gridColor === "accent" ? (light ? mix(acc, [20, 24, 36], 0.3) : acc) : neutral;
    const [c0, c1] = (light ? BASE_LIGHT : BASE_DARK)[base] ?? (light ? BASE_LIGHT.ink : BASE_DARK.ink);
    const k = clamp01((Number.isFinite(dim) ? dim : 85) / 100);
    const cx = W / 2;
    const cy = H / 2;
    const p: BrandBackdropParams = { ...params, grid, gridSpeed, curve, dots, density: density ?? 50, gridStyle };

    ctx.clearRect(0, 0, W, H);

    // ① 底色
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, c0);
    bg.addColorStop(1, c1);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // ② 强调色光团:两团偏在对角,很慢地漂,只在余光里觉得画面在呼吸
    if (glow > 0) {
      const gl = (glow / 100) * k * (light ? 0.55 : 1);
      const blobs: [number, number, number, number][] = [
        [0.2 + Math.sin(t * 0.07) * 0.06, 0.22 + Math.cos(t * 0.05) * 0.05, 0.6, 0.45],
        [0.82 + Math.cos(t * 0.06) * 0.05, 0.8 + Math.sin(t * 0.045) * 0.05, 0.5, 0.3],
      ];
      const S = Math.max(W, H);
      for (const [px, py, r, w] of blobs) {
        const rad = ctx.createRadialGradient(px * W, py * H, 0, px * W, py * H, r * S);
        rad.addColorStop(0, rgba(acc, gl * w));
        rad.addColorStop(0.5, rgba(acc, gl * w * 0.3));
        rad.addColorStop(1, rgba(acc, 0));
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, W, H);
      }
    }

    // ③ 图案
    if (pattern === "dots") drawDots(ctx, W, H, t, p, k, lineRgb, acc, light);
    else drawGrid(ctx, W, H, t, p, k, lineRgb, acc, light);

    // ④ 中心压暗(亮底是往底色里洗淡):中间留给人物小窗和卡片
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(Math.max(1, W / H) * 0.9, Math.max(1, H / W) * 0.75);
    const midR = Math.min(W, H) * 0.62;
    const mid = ctx.createRadialGradient(0, 0, 0, 0, 0, midR);
    const calm = light ? c0 : "#000000";
    const ca = (light ? 0.7 : 0.6) * k;
    mid.addColorStop(0, hexA(calm, ca));
    mid.addColorStop(0.55, hexA(calm, ca * 0.55));
    mid.addColorStop(1, hexA(calm, 0));
    ctx.fillStyle = mid;
    ctx.fillRect(-midR, -midR, midR * 2, midR * 2);
    ctx.restore();

    // ⑤ 四角压暗
    if (vignette > 0) {
      const v = (vignette / 100) * (light ? 0.28 : 0.85);
      const rad = ctx.createRadialGradient(cx, cy, Math.min(W, H) * 0.25, cx, cy, Math.hypot(cx, cy) * 1.02);
      rad.addColorStop(0, "rgba(0,0,0,0)");
      rad.addColorStop(1, light ? `rgba(40,46,62,${v.toFixed(3)})` : `rgba(0,0,0,${v.toFixed(3)})`);
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, W, H);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H, t, theme, accent, pattern, base, gridStyle, gridColor, grid, gridSpeed, curve, dots, density, glow, vignette, dim]);

  return (
    <canvas
      ref={ref}
      className="hud bbd"
      width={W}
      height={H}
      style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", display: "block", pointerEvents: "none" }}
    />
  );
}

/** "#rrggbb" + 透明度 → rgba() */
function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return rgba([(n >> 16) & 255, (n >> 8) & 255, n & 255], a);
}

export const brandBackdropDef: EffectDef<BrandBackdropParams> = {
  id: "brand-backdrop",
  vTier: "still",

  /** 不吃「卡片大小」:满屏底板 */
  scalable: false,
  movable: false,
  name: "BrandBackdrop",
  description: "科技感全屏背景 · 透视网格(远处淡出、扫描光)或平面点阵(光波扩散),中间留暗区垫在缩小的人物下面",
  tags: ["光效发光"],
  selfPosition: true,
  defaults: {
    pattern: "grid",
    theme: "dark",
    accent: "blue",
    base: "ink",
    gridStyle: "tunnel",
    gridColor: "neutral",
    grid: 60,
    gridSpeed: 0.15,
    curve: 40,
    dots: 60,
    density: 50,
    glow: 40,
    vignette: 55,
    dim: 85,
  },
  controls: [
    {
      key: "pattern",
      label: "图案",
      type: "select",
      options: [
        { label: "透视网格", value: "grid" },
        { label: "点阵", value: "dots" },
      ],
    },
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "gridStyle",
      label: "网格形态",
      type: "select",
      options: [
        { label: "上下对穿(中间留空)", value: "tunnel" },
        { label: "只有地面", value: "floor" },
      ],
    },
    {
      key: "gridColor",
      label: "线 / 点颜色",
      type: "select",
      options: [
        { label: "中性浅灰", value: "neutral" },
        { label: "跟强调色", value: "accent" },
      ],
    },
    { key: "grid", label: "网格浓度", type: "range", min: 0, max: 100, step: 5, unit: "%" },
    { key: "gridSpeed", label: "网格推进速度", type: "range", min: 0, max: 0.5, step: 0.01, unit: "格/s" },
    { key: "curve", label: "横线弧度", type: "range", min: 0, max: 100, step: 5, unit: "%" },
    { key: "dots", label: "点阵浓度", type: "range", min: 0, max: 100, step: 5, unit: "%" },
    { key: "density", label: "点阵密度", type: "range", min: 0, max: 100, step: 5, unit: "%" },
    { key: "accent", label: "强调色(光团 / 扫描光 / 光波)", type: "select", options: ACCENT_OPTIONS },
    {
      key: "base",
      label: "底色",
      type: "select",
      options: [
        { label: "深墨", value: "ink" },
        { label: "纯黑", value: "black" },
        { label: "暖褐", value: "warm" },
      ],
    },
    { key: "glow", label: "光团", type: "range", min: 0, max: 100, step: 5, unit: "%" },
    { key: "vignette", label: "四角压暗", type: "range", min: 0, max: 100, step: 5, unit: "%" },
    { key: "dim", label: "整体浓度", type: "range", min: 10, max: 100, step: 5, unit: "%" },
  ],
  Component: BrandBackdrop,
};

import { useId, useMemo } from "react";
import { usePaintStyle } from "../styles/context";
import { useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio, useStageSize } from "../../stage";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface ConfettiPopParams {
  theme: "dark" | "light";
  /** 从哪儿炸 */
  origin: "center" | "left" | "right" | "top";
  /** 炸开的秒(卡点:那句开心的话开口那一刻) */
  burstAt: number;
  /** 纸片数量 */
  count: number;
  /** 撒开的力度 */
  power: number;
  /** 落下来的快慢 */
  gravity: number;
  /** 配色:跟强调色 / 彩色喜庆 */
  palette: "accent" | "party";
  /** 再炸一轮的间隔(0 = 只炸一次) */
  encoreAt: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
  __end?: number;
}

const PARTY = ["#ffd83d", "#ff7a9c", "#5ac8fa", "#35c07a", "#c4a6ff", "#ff9f43"];

/** 确定性伪随机:同一个 i 永远给同一个数(不能用 Math.random,导出要逐帧可复现) */
function rnd(i: number, salt: number) {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const ORIGIN_X: Record<string, number> = { center: 50, left: 24, right: 76, top: 50 };
const ORIGIN_Y: Record<string, number> = { center: 46, left: 48, right: 48, top: 12 };

/**
 * 撒花:一把彩色纸片从一点炸开,边转边被重力拽下去,末尾自己淡掉。
 * 给"开源了/发布了/成了"这类开心时刻用 —— 情绪件,不承载信息,
 * 叠在标题或 logo 上就行。位置和旋转全部由时间轴直算,导出逐帧可复现。
 */
function ConfettiPop(props: EffectProps<ConfettiPopParams>) {
  return useEmph() === "plate" ? <ConfettiPopPlate {...props} /> : <ConfettiPopClassic {...props} />;
}

function ConfettiPopClassic({ params, playToken }: EffectProps<ConfettiPopParams>) {
  const { origin, burstAt, count, power, gravity, palette, encoreAt, accent } = params;
  const entered = useEnter(playToken);
  const style = usePaintStyle();
  const colors = style ? [style.accent, style.secondary, style.ink] : PARTY;
  const elapsed = useCardElapsed(params, playToken);

  const n = Math.max(12, Math.min(200, Math.round(count || 90)));
  const ox = ORIGIN_X[origin] ?? 50;
  const oy = ORIGIN_Y[origin] ?? 46;
  const pw = power || 1;
  const g = gravity || 1;

  const rounds = encoreAt && encoreAt > 0 ? [burstAt ?? 0, (burstAt ?? 0) + encoreAt] : [burstAt ?? 0];

  const bits: React.ReactNode[] = [];
  rounds.forEach((t0, r) => {
    const t = elapsed - t0;
    if (t < 0 || t > 4.2) return;
    for (let i = 0; i < n; i++) {
      const seed = i + r * 1000;
      const ang = rnd(seed, 1) * Math.PI * 2;
      const spd = (0.35 + rnd(seed, 2) * 0.95) * pw;
      const delay = rnd(seed, 3) * 0.16;
      const tt = t - delay;
      if (tt < 0) continue;
      const x = ox + Math.cos(ang) * spd * tt * 26;
      const y = oy + Math.sin(ang) * spd * tt * 22 + 0.5 * (46 * g) * tt * tt;
      if (y > 118) continue;
      const life = Math.max(0, 1 - tt / (2.6 + rnd(seed, 7) * 1.1));
      const w = 7 + rnd(seed, 4) * 9;
      const h = w * (0.42 + rnd(seed, 8) * 0.5);
      const spin = (rnd(seed, 5) - 0.5) * 1500 * tt;
      const flip = Math.cos(tt * (3 + rnd(seed, 9) * 5) * Math.PI);
      const color =
        palette === "party"
          ? colors[Math.floor(rnd(seed, 6) * colors.length) % colors.length]
          : "var(--hud-acc)";
      bits.push(
        <i
          key={`${r}-${i}`}
          className="cfp-bit"
          style={{
            left: `${x}%`,
            top: `${y}%`,
            width: w,
            height: h,
            background: color,
            opacity: life,
            transform: `translate(-50%, -50%) rotate(${spin}deg) scaleY(${flip})`,
          }}
        />,
      );
    }
  });

  return (
    <div
      className={`hud cfp ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      {bits}
    </div>
  );
}

/* ================= 新动效(醒目:垫底板 / 精修·无底板) =================
 * 照隔离 Opus 原作逐拍移植:线性空气阻力解析解(先猛冲、被空气刹住、再以终端速度飘落),
 * 「砰——砰」两轮(第二轮稍弱、角度更平),远/中/近三层景深,爆点暖光晕 + 淡冲击环 + 高速火花线,
 * 纸片 3D 翻面(侧翻变暗、正对光闪高光),靠近人脸的纸片提前变淡,最后 0.5 秒整体 easeIn 淡出并轻微缩小。
 * 全部画在一张 SVG 里(每片纸一个元素,明暗直接算进填充色),导出逐帧确定:随机数全用固定种子。
 */

/** 固定种子随机(mulberry32,和原作同一个) */
function cfRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const cfClamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** 进度:先比端点(退场时刻可能是 Infinity,直接相除会出 NaN) */
const cfProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const cfEaseOut = (x: number) => 1 - Math.pow(1 - x, 3);
const cfEaseIn = (x: number) => x * x * x;

/** 派对多彩(原作配色);前两格是「强调色加权」位,原作这里是加倍的橙 */
const CF_PARTY = ["#FFA94D", "#FF5A5F", "#FFD166", "#4CC9F0", "#7B6CFF", "#3DDC97", "#FF7AC6", "#FFF4E0", "#F7C948"];
/** 景深三层:远(小、暗、慢、微虚) 中 近(大、略虚、快) */
const CF_LAYERS = [
  { s: 0.6, o: 0.7, blur: 0.6, sp: 0.75, w: 0.3 },
  { s: 1, o: 1, blur: 0, sp: 1, w: 0.55 },
  { s: 1.55, o: 0.95, blur: 1.6, sp: 1.12, w: 0.15 },
];

interface CfBurst { round: 0 | 1; x: number; y: number; a0: number; a1: number; v0: number; v1: number; power: number; mirror: boolean }
interface CfPart { b: number; L: number; w: number; h: number; round: boolean; u: number; d: number; vx: number; vy: number; k: number; g: number; swA: number; swF: number; swP: number; rz: number; spin: number; spinS: number; fx: number; fsp: number; axDeg: number }
interface CfSpark { b: number; ang: number; v: number; len: number; d: number; life: number }

/** 发射点:按原作「左下角」两轮的位置/角度/速度,其他落点由它镜像或改朝向得到 */
function cfBursts(origin: string, V: boolean): CfBurst[] {
  const { w: W, h: H } = useStageSize();
  const side = (mirror: boolean): CfBurst[] => {
    const m = (b: Omit<CfBurst, "mirror">): CfBurst => ({ ...b, mirror, x: mirror ? W - b.x : b.x });
    if (origin === "top") {
      // 顶部撒下:从上方角落朝斜下方炸开,第二轮更平
      return [
        m({ round: 0, x: 60, y: -20, a0: 8, a1: 64, v0: 520, v1: 1250, power: 1 }),
        m({ round: 1, x: 30, y: V ? 220 : 120, a0: -18, a1: 30, v0: 480, v1: 1150, power: 0.9 }),
      ];
    }
    return [
      m({ round: 0, x: 40, y: V ? H * 0.78 : 800, a0: -78, a1: -14, v0: 700, v1: 1550, power: 1 }),
      m({ round: 1, x: 20, y: V ? H * 0.64 : 560, a0: -62, a1: 4, v0: 620, v1: 1380, power: 0.9 }),
    ];
  };
  if (origin === "right") return side(true);
  if (origin === "left") return side(false);
  // 中央 / 顶部:两侧对喷(画面中间是人脸,不从正中炸)
  return [...side(false), ...side(true)];
}

function cfBuild(origin: string, count: number, V: boolean) {
  const bursts = cfBursts(origin, V);
  const pair = bursts.length > 2;
  const R = cfRng(20261010);
  const rr = (a: number, b: number) => a + (b - a) * R();
  const parts: CfPart[] = [];
  const sparks: CfSpark[] = [];
  bursts.forEach((B, bi) => {
    const n0 = B.round === 0 ? count : Math.round((count * 90) / 110);
    const n = pair ? Math.ceil(n0 / 2) : n0;
    for (let k = 0; k < (pair ? 10 : 16); k++) {
      sparks.push({ b: bi, ang: (rr(B.a0 - 4, B.a1 + 4) * Math.PI) / 180, v: rr(1400, 2300) * B.power, len: rr(50, 120), d: rr(0, 0.05), life: rr(0.32, 0.5) });
    }
    for (let k = 0; k < n; k++) {
      const r0 = R();
      const L = r0 < CF_LAYERS[0].w ? 0 : r0 < CF_LAYERS[0].w + CF_LAYERS[1].w ? 1 : 2;
      const ly = CF_LAYERS[L];
      const shape = R();
      let w: number, h: number;
      let round = false;
      if (shape < 0.55) { w = rr(11, 18); h = rr(6, 10); } // 方纸片
      else if (shape < 0.8) { w = rr(3.5, 5); h = rr(18, 28); } // 细长条
      else if (shape < 0.93) { w = h = rr(8, 11); round = true; } // 圆点
      else { w = rr(14, 20); h = rr(14, 20); } // 大方片
      w *= ly.s * 1.3;
      h *= ly.s * 1.3;
      const u = R(); // 颜色
      const sp = Math.pow(R(), 0.7); // 速度偏态:多数中速,少数冲得很远
      const ang = (rr(B.a0, B.a1) * Math.PI) / 180;
      const v = (B.v0 + (B.v1 - B.v0) * sp) * B.power * ly.sp;
      const kd = rr(1.9, 2.8) * (shape >= 0.55 && shape < 0.8 ? 1.15 : 1); // 阻力:细条更飘
      const ax = rr(0.35, 1) * (R() < 0.5 ? -1 : 1);
      const ay = rr(0.35, 1) * (R() < 0.5 ? -1 : 1);
      parts.push({
        b: bi, L, w, h, round, u,
        d: rr(0, 0.07), vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, k: kd, g: rr(430, 560),
        swA: rr(14, 42), swF: rr(1.6, 3.2), swP: rr(0, 6.28),
        rz: rr(0, 360), spin: rr(-900, 900), spinS: rr(-160, 160),
        fx: rr(0, 360), fsp: rr(260, 720) * (R() < 0.5 ? -1 : 1),
        axDeg: (Math.atan2(ay, ax) * 180) / Math.PI,
      });
    }
  });
  return { bursts, parts, sparks };
}

/** 翻面明暗:侧翻压暗(原作黑罩 0~0.45),正对光提亮(原作白色高光)。hex 直接算,主题色令牌走 color-mix */
function cfFill(col: string, dark: number, light: number) {
  if (/^#[0-9a-fA-F]{6}$/.test(col)) {
    const c = [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16) * (1 - dark));
    return `rgb(${c.map((v) => Math.round(v + (255 - v) * light)).join(",")})`;
  }
  const d = Math.round(dark * 100);
  const l = Math.round(light * 100);
  return `color-mix(in srgb, color-mix(in srgb, ${col} ${100 - d}%, black) ${100 - l}%, white)`;
}

function ConfettiPopPlate({ params, playToken }: EffectProps<ConfettiPopParams>) {
  const t = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:炸开的秒(burstAt / encoreAt)和起止秒数不动,炸开后的整段物理(飞散/旋转/落下)与退场按它加快
  const bare = usePlateBare(); // 新动效·无底板:去掉左侧那块渐隐深色衬底,纸片改用一层很淡的投影托住
  const V = useStageRatio() === "v";
  const uid = useId().replace(/:/g, "");
  const { w: W, h: H } = useStageSize();
  const origin = params.origin ?? "center";
  const n = Math.max(12, Math.min(200, Math.round(params.count || 90)));
  const { bursts, parts, sparks } = useMemo(() => cfBuild(origin, n, V), [origin, n, V]);

  const pw = params.power || 1;
  const gv = params.gravity || 1;
  const t0 = params.burstAt ?? 0;
  const enc = params.encoreAt && params.encoreAt > 0 ? params.encoreAt : 0;
  const bT = (B: CfBurst) => (B.round === 0 ? t0 : enc ? t0 + enc : Infinity);
  const tEnd = params.__end == null ? Infinity : params.__end - (params.__start ?? 0);
  const EXIT = 0.5 / spd;
  const ex = cfProg(t, tEnd - EXIT, tEnd);
  const GA = 1 - cfEaseIn(ex);
  const exitS = 1 - 0.25 * ex;
  // 人脸线(本地坐标,跟卡一起拖):左侧发射的纸片过了这条线逐渐变淡,右侧镜像
  const fa = V ? 300 : 600;
  const fb = V ? 370 : 690;
  const acc = ACCENT_VAR[params.accent] ?? ACCENT_VAR.blue;
  const pal =
    params.palette === "accent"
      ? [acc, acc, `color-mix(in srgb, ${acc} 62%, white)`, `color-mix(in srgb, ${acc} 32%, white)`, `color-mix(in srgb, ${acc} 75%, black)`, "#FFF4E0"]
      : [acc, acc, ...CF_PARTY];
  const f1 = (x: number) => x.toFixed(1);

  // 深色衬底:随第一轮炸开淡入、收尾淡出,只在发射的那一侧
  const scrimOp = bare ? 0 : cfEaseOut(cfProg(t, t0 + 0.05 / spd, t0 + 0.4 / spd)) * GA;
  const light = params.theme === "light";
  const scrimRGB = light ? "255,251,244" : "12,9,24";
  const scrimSides = Array.from(new Set(bursts.map((B) => B.mirror)));

  const fx: React.ReactNode[] = [];
  bursts.forEach((B, bi) => {
    const tau = (t - bT(B)) * spd;
    if (!(tau >= 0 && tau <= 0.9)) return;
    const gi = cfClamp(tau / 0.06, 0, 1) * Math.exp(-tau * 6.5);
    const gs = 0.35 + cfEaseOut(cfClamp(tau / 0.5, 0, 1)) * 0.9;
    const rp = cfClamp(tau / 0.7, 0, 1);
    const rs = 0.1 + cfEaseOut(rp) * 2.1;
    const bw = (3 * (1 - rp) + 0.5) * rs;
    fx.push(
      <g key={`fx${bi}`}>
        <circle cx={B.x} cy={B.y} r={f1(300 * gs)} fill={`url(#${uid}glow)`} opacity={(gi * 0.9 * GA).toFixed(3)} style={{ mixBlendMode: "screen" }} />
        <circle cx={B.x} cy={B.y} r={f1(Math.max(0, 200 * rs - bw / 2))} fill="none" stroke="rgba(255,220,170,0.9)" strokeWidth={bw.toFixed(2)} opacity={((1 - rp) * (1 - rp) * 0.32 * GA).toFixed(3)} />
      </g>,
    );
  });
  sparks.forEach((s, i) => {
    const B = bursts[s.b];
    const tau = (t - bT(B)) * spd - s.d;
    if (!(tau >= 0 && tau <= s.life)) return;
    const k = 7;
    const v = s.v * pw;
    const dist = (v / k) * (1 - Math.exp(-k * tau));
    const len = Math.min(s.len, 12 + v * Math.exp(-k * tau) * 0.06);
    const ang = B.mirror ? Math.PI - s.ang : s.ang;
    const x = B.x + Math.cos(ang) * dist;
    const y = B.y + Math.sin(ang) * dist;
    fx.push(
      <rect key={`s${i}`} x={f1(-len)} y={-1} width={f1(len)} height={2} rx={1} fill={`url(#${uid}spark)`}
        transform={`translate(${f1(x)} ${f1(y)}) rotate(${((ang * 180) / Math.PI).toFixed(2)})`}
        opacity={(Math.pow(1 - tau / s.life, 1.6) * GA).toFixed(3)} style={{ mixBlendMode: "screen" }} />,
    );
  });

  const layers: React.ReactNode[][] = [[], [], []];
  parts.forEach((p, i) => {
    const B = bursts[p.b];
    const tau = (t - bT(B)) * spd - p.d;
    if (!(tau > 0)) return;
    const k = p.k;
    const q = 1 - Math.exp(-k * tau);
    const g = p.g * gv;
    const vx = (B.mirror ? -p.vx : p.vx) * pw;
    const vy = p.vy * pw;
    let x = B.x + (vx / k) * q;
    const y = B.y + ((vy - g / k) / k) * q + (g / k) * tau;
    // 飘摆随减速逐渐出现
    const sw = p.swA * q * q * Math.sin(p.swF * tau * Math.PI + p.swP);
    x += sw;
    // 离人脸近的纸片提前变淡,绝不越过人脸线
    const faceFade = 1 - cfClamp(((B.mirror ? W - x : x) - fa) / (fb - fa), 0, 1);
    const pop = cfEaseOut(cfClamp(tau / 0.12, 0, 1));
    const offY = cfClamp((y - (H - 40)) / 80, 0, 1);
    const a = CF_LAYERS[p.L].o * pop * (1 - offY) * faceFade * GA;
    if (a <= 0.001) return;
    const rz = p.rz + (p.spin * (1 - Math.exp(-2.5 * tau))) / 2.5 + p.spinS * tau + sw * 1.2;
    const fl = p.fx + p.fsp * tau;
    const c = Math.cos((fl * Math.PI) / 180);
    const sc = (0.35 + 0.65 * pop) * exitS;
    const col = pal[Math.floor(p.u * pal.length) % pal.length];
    const fill = cfFill(col, (1 - Math.abs(c)) * 0.45, Math.pow(Math.max(0, c), 6) * 0.38);
    // rotate3d(轴在平面内) 的正交投影 = 沿轴不变、垂直于轴压成 cos 倍
    const tr = `translate(${f1(x)} ${f1(y)}) rotate(${f1(rz)}) rotate(${f1(p.axDeg)}) scale(1 ${c.toFixed(3)}) rotate(${f1(-p.axDeg)}) scale(${sc.toFixed(3)})`;
    layers[p.L].push(
      <rect key={i} x={f1(-p.w / 2)} y={f1(-p.h / 2)} width={f1(p.w)} height={f1(p.h)} rx={p.round ? f1(p.w / 2) : 1.5}
        fill={fill} opacity={a.toFixed(3)} transform={tr} />,
    );
  });

  const ox0 = bursts[0].x;
  const oy0 = bursts[0].y;
  const tOrigin = origin === "left" || origin === "right" ? `${ox0}px ${oy0}px` : origin === "top" ? "50% 0%" : `50% ${oy0}px`;

  return (
    <div
      className="hud"
      style={{
        position: "absolute", left: 0, top: 0, width: W, height: H, pointerEvents: "none", opacity: 1,
        ...offsetVars(params),
        transform: "translate(var(--hud-ox, 0px), var(--hud-oy, 0px)) scale(var(--hud-scale, 1))",
        transformOrigin: tOrigin,
      }}
    >
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <defs>
          <radialGradient id={`${uid}glow`} cx="0.5" cy="0.5" r="0.707">
            <stop offset="0" stopColor="rgb(255,236,200)" stopOpacity={0.95} />
            <stop offset="0.18" stopColor="rgb(255,170,80)" stopOpacity={0.45} />
            <stop offset="0.42" stopColor="rgb(255,120,60)" stopOpacity={0.12} />
            <stop offset="0.68" stopColor="rgb(255,120,60)" stopOpacity={0} />
          </radialGradient>
          <linearGradient id={`${uid}spark`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="rgb(255,240,210)" stopOpacity={0} />
            <stop offset="1" stopColor="rgb(255,240,210)" stopOpacity={0.95} />
          </linearGradient>
          {scrimSides.map((m) => (
            <radialGradient key={String(m)} id={`${uid}scrim${m ? "r" : "l"}`} gradientUnits="userSpaceOnUse"
              cx={m ? W - (V ? 70 : 120) : V ? 70 : 120} cy={V ? H * 0.68 : 640} r={V ? 620 : 760}
              gradientTransform={`translate(${m ? W - (V ? 70 : 120) : V ? 70 : 120} ${V ? H * 0.68 : 640}) scale(1 ${(900 / 760).toFixed(4)}) translate(${-(m ? W - (V ? 70 : 120) : V ? 70 : 120)} ${-(V ? H * 0.68 : 640)})`}>
              <stop offset="0" stopColor={`rgb(${scrimRGB})`} stopOpacity={0.6} />
              <stop offset="0.45" stopColor={`rgb(${scrimRGB})`} stopOpacity={0.34} />
              <stop offset="0.85" stopColor={`rgb(${scrimRGB})`} stopOpacity={0} />
            </radialGradient>
          ))}
          <filter id={`${uid}b0`} filterUnits="userSpaceOnUse" x={-200} y={-200} width={W + 400} height={H + 400}>
            <feGaussianBlur stdDeviation={CF_LAYERS[0].blur} />
          </filter>
          <filter id={`${uid}b2`} filterUnits="userSpaceOnUse" x={-200} y={-200} width={W + 400} height={H + 400}>
            <feGaussianBlur stdDeviation={CF_LAYERS[2].blur} />
          </filter>
        </defs>
        {scrimOp > 0.001
          ? scrimSides.map((m) => <rect key={String(m)} x={-W} y={-H} width={W * 3} height={H * 3} fill={`url(#${uid}scrim${m ? "r" : "l"})`} opacity={scrimOp.toFixed(3)} />)
          : null}
        {fx}
        <g style={bare ? { filter: "drop-shadow(0 1px 1.5px rgba(0,0,0,0.35))" } : undefined}>
          <g filter={`url(#${uid}b0)`}>{layers[0]}</g>
          <g>{layers[1]}</g>
          <g filter={`url(#${uid}b2)`}>{layers[2]}</g>
        </g>
      </svg>
    </div>
  );
}

export const confettiPopDef: EffectDef<ConfettiPopParams> = {
  id: "confetti-pop",
  vTier: "still",

  name: "ConfettiPop",
  description: "撒花 · 彩色纸片炸开旋转落下,开心时刻的情绪件",
  tags: ["粒子流场", "聚散飞行"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    origin: "center",
    burstAt: 0.2,
    count: 90,
    power: 1,
    gravity: 1,
    palette: "party",
    encoreAt: 0,
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "origin",
      label: "从哪儿炸",
      type: "select",
      options: [
        { label: "画面中央", value: "center" },
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
        { label: "顶部撒下", value: "top" },
      ],
    },
    { key: "burstAt", label: "炸开的秒(卡点)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "encoreAt", label: "隔多久再炸一轮(0 = 只炸一次)", type: "range", min: 0, max: 6, step: 0.1, unit: "s" },
    { key: "count", label: "纸片数量", type: "range", min: 12, max: 200, step: 2, unit: "片" },
    { key: "power", label: "撒开力度", type: "range", min: 0.4, max: 2.2, step: 0.05, unit: "×" },
    { key: "gravity", label: "落下来的快慢", type: "range", min: 0.3, max: 2.4, step: 0.05, unit: "×" },
    {
      key: "palette",
      label: "配色",
      type: "select",
      options: [
        { label: "彩色喜庆", value: "party" },
        { label: "跟强调色", value: "accent" },
      ],
    },
    { key: "accent", label: "强调色(配色选「跟强调色」时生效)", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: ConfettiPop,
};

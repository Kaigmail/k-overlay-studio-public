import { useId } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo, isVideoSrc } from "./MediaImg";
import { imgRetry } from "./imgRetry";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "./accent";

export interface ClipRingParams {
  /** 一行一块:「路径 | 素材起始秒」;块数少于环上格数就从头循环 */
  tiles: string;
  /** 环上摆几格 */
  slots: number;
  /** 轨道宽 / 高(px):卡片骑在这条轨道上,中间那个洞留给人 */
  ringW: number;
  ringH: number;
  /** 轨道圆角(0 = 走方框,1 = 圆到贴边) */
  round: number;
  /** 单块宽(px) */
  cardW: number;
  /** 单块 高/宽(1 = 正方) */
  cardAspect: number;
  /** 单块圆角(px) */
  cardRound: number;
  /** 转一圈的秒数 */
  loopSec: number;
  /** 转向 */
  dir: "ccw" | "cw";
  /** 整环开始铺出来的时刻(秒,距卡片 start) */
  inAt: number;
  /** 逐块弹入间隔(ms) */
  stepMs: number;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** 弹入曲线:冲过头一点再回来(参考片没有进场,这一下是编辑台自己的规矩:卡要"落"进来) */
function backOut(t: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

interface Seg {
  len: number;
  at: (t: number) => [number, number];
}

/**
 * 圆角矩形闭合轨道,从正上方中点起、顺时针一圈。
 * 拆成「半条顶边 → 四个圆角 + 三条整边 → 另外半条顶边」九段,
 * 按弧长取点 —— 这样格与格之间的间距在直边和转角上是一样的,
 * 转角不会因为走弧线被挤密(参考片九张卡的实测间距差 < 3%)。
 */
function buildRing(A: number, B: number, r: number): { segs: Seg[]; P: number } {
  const hx = A - r;
  const hy = B - r;
  const q = (Math.PI / 2) * r;
  const line = (x0: number, y0: number, x1: number, y1: number): Seg => ({
    len: Math.hypot(x1 - x0, y1 - y0),
    at: (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t],
  });
  const arc = (cx: number, cy: number, a0: number): Seg => ({
    len: q,
    at: (t) => {
      const a = a0 + (Math.PI / 2) * t;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    },
  });
  const segs: Seg[] = [
    line(0, -B, hx, -B),
    arc(hx, -hy, -Math.PI / 2),
    line(A, -hy, A, hy),
    arc(hx, hy, 0),
    line(hx, B, -hx, B),
    arc(-hx, hy, Math.PI / 2),
    line(-A, hy, -A, -hy),
    arc(-hx, -hy, Math.PI),
    line(-hx, -B, 0, -B),
  ];
  return { segs, P: segs.reduce((s, g) => s + g.len, 0) };
}

/** u ∈ [0,1) → 轨道上的点(0 = 正上方中点,增大 = 顺时针) */
function ringPoint(ring: { segs: Seg[]; P: number }, u: number): [number, number] {
  let s = (((u % 1) + 1) % 1) * ring.P;
  for (const g of ring.segs) {
    if (g.len <= 0) continue;
    if (s <= g.len) return g.at(s / g.len);
    s -= g.len;
  }
  return ring.segs[0].at(0);
}

function parseTiles(raw: string) {
  return (raw ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 16)
    .map((l) => {
      const [src = "", clip = "0"] = l.split("|").map((s) => s.trim());
      return { src, clip: parseFloat(clip) || 0 };
    });
}

/**
 * 素材环带:一圈等大的圆角素材块沿圆角矩形轨道匀速平移,卡片始终摆正、
 * 相邻两块咬合压住一点点,中间留出一个洞 —— 洞里就是你(配抠像),
 * 或者留给一句标题。
 *
 * 它和 photo-halo 的分工:那张是绕人**公转**(有远近、有摆动,像素材在飘);
 * 这张是**传送带**,一圈作品匀速走过去、走不完 —— 讲"这些都是它做的"用这张。
 *
 * 位置全部由时间轴直算(useCardElapsed),没有 CSS transition,导出逐帧可复现。
 */
function ClipRingClassic({ params, playToken }: EffectProps<ClipRingParams>) {
  const elapsed = useCardElapsed(params, playToken);
  const { ringW, ringH, round, cardW, cardAspect, cardRound, loopSec, dir, inAt, stepMs } = params;

  const A = Math.max(80, ringW || 720) / 2;
  const B = Math.max(80, ringH || 620) / 2;
  const r = Math.min(A, B) * clamp01(round ?? 0.8);
  const ring = buildRing(A, B, r);

  const n = Math.max(4, Math.min(16, Math.round(params.slots) || 9));
  const list = parseTiles(params.tiles);
  const w = Math.max(60, cardW || 260);
  const h = w * Math.max(0.5, Math.min(2, cardAspect || 1));

  // 走过的圈数:逆时针 = 轨道参数倒着走
  const lap = loopSec && loopSec > 0 ? elapsed / loopSec : 0;
  const spin = dir === "cw" ? lap : -lap;

  return (
    <div className="hud crg" style={offsetVars(params)}>
      <div className="crg-hub" style={{ ["--crg-round" as string]: `${cardRound ?? 22}px` }}>
        {Array.from({ length: n }, (_, i) => {
          const [x, y] = ringPoint(ring, i / n + spin);
          // 逐块弹入:按行进方向依次落位
          const p = clamp01((elapsed - (inAt ?? 0) - (i * (stepMs ?? 90)) / 1000) / 0.5);
          if (p <= 0) return null;
          const sc = 0.42 + 0.58 * backOut(p);
          const t = list.length ? list[i % list.length] : null;
          return (
            <div
              key={i}
              data-fx-role="frame" className="crg-slot"
              style={{
                left: x,
                top: y,
                width: w,
                height: h,
                // z 沿行进方向递增:后面的压住前面的(参考片就是这么叠的,
                // 数组回绕那一处接缝跟着卡一起转,肉眼看不出来)
                zIndex: 10 + i,
                opacity: clamp01(p * 2),
                transform: `translate(-50%, -50%) scale(${sc.toFixed(4)})`,
              }}
            >
              {t?.src ? (
                isVideoSrc(t.src) ? (
                  <FxVideo src={t.src} tStart={params.__start} clipStart={t.clip} loop />
                ) : (
                  <img src={t.src} alt="" onError={imgRetry(t.src)} />
                )
              ) : (
                <span className="crg-empty">{i + 1}</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ───────────────────────── 精修版(醒目:垫底板 / 新动效·无底板) ─────────────────────────
// 拍立得米白相框沿「以人为中心」的圆角方形轨道逆时针匀速走:轨道线先画出 → 卡带回弹逐块落位
// (±8° 倾角回正)→ 平滑加速后匀速绕行,刻度点半速同向流动 → 各块错相轻摆浮动,转到人正下方的
// 那块阴影加深、圆点亮橙 → 最后 0.5s 逆序 back-in 缩回、轨道线反向收回。素材本身原比例完整显示。

const CR_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const CR_MONO = '"SF Mono", Menlo, Consolas, monospace';
const crCl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
// 进度先比端点:没有 __end 时退场时刻是 Infinity,直接相除会得 NaN
const crProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const crEO = (x: number) => 1 - Math.pow(1 - crCl(x), 3);
const crEIO = (x: number) => {
  const v = crCl(x);
  return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
};
const crSpring = (u: number) => (u <= 0 ? 0 : 1 - Math.exp(-9 * u) * Math.cos(14 * u));
const crBackIn = (x: number) => {
  const v = crCl(x);
  const c = 1.7;
  return (c + 1) * v * v * v - c * v * v;
};
const f3 = (v: number) => (Number.isFinite(v) ? v : 0).toFixed(3);

/** 没填素材时的九块示意方块(纯图形,不带任何话题字),按块循环 */
function CrPlaceholder({ k, uid }: { k: number; uid: string }) {
  const g = `${uid}g${k}`;
  const sv = (body: ReactNode, defs?: ReactNode) => (
    <svg viewBox="0 0 150 150" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" style={{ display: "block" }}>
      {defs && <defs>{defs}</defs>}
      {body}
    </svg>
  );
  switch (k % 9) {
    case 0:
      return sv(
        <>
          <rect width="150" height="150" fill={`url(#${g})`} />
          <rect x="22" y="32" width="74" height="15" rx="7" fill="#3B1B0C" />
          <rect x="22" y="56" width="50" height="15" rx="7" fill="#3B1B0C" />
          <circle cx="112" cy="112" r="22" fill="#3B1B0C" />
        </>,
        <linearGradient id={g} x1="0.3" y1="0" x2="0.7" y2="1"><stop offset="0" stopColor="#FF8A5B" /><stop offset="1" stopColor="#FFD36E" /></linearGradient>,
      );
    case 1:
      return sv(
        <>
          <rect width="150" height="150" fill="#1E2230" />
          <polygon points="55,50 101,76 55,102" fill="#fff" />
          <rect x="14" y="130" width="122" height="4" fill="#444a5e" />
          <rect x="14" y="130" width="49" height="4" fill="#FF4D6D" />
        </>,
      );
    case 2:
      return sv(
        <>
          <rect width="150" height="150" fill="#F2F5FA" />
          {[40, 72, 56, 104, 88].map((h, i) => (
            <rect key={i} x={18 + i * 24} y={132 - h} width="16" height={h} rx="4" fill={i === 3 ? "#2F6BFF" : "#B9C8E8"} />
          ))}
        </>,
      );
    case 3:
      return sv(
        <>
          <rect width="150" height="150" fill={`url(#${g})`} />
          <circle cx="91" cy="75" r="35" fill={`url(#${g}b)`} />
        </>,
        <>
          <radialGradient id={g} cx="0.3" cy="0.3" r="0.75"><stop offset="0" stopColor="#B57BFF" /><stop offset="0.7" stopColor="#3A1C71" /></radialGradient>
          <radialGradient id={`${g}b`} cx="0.35" cy="0.35" r="0.7"><stop offset="0" stopColor="#FFE6F7" /><stop offset="1" stopColor="#FF7AC6" /></radialGradient>
        </>,
      );
    case 4:
      return sv(
        <>
          <rect width="150" height="150" fill="#0F3D3E" />
          <rect width="150" height="150" fill={`url(#${g})`} />
          <rect x="16" y="16" width="118" height="62" fill="#F4E9D8" />
          <rect x="26" y="30" width="70" height="11" rx="2" fill="#0F3D3E" />
          <rect x="26" y="50" width="46" height="11" rx="2" fill="#0F3D3E" />
        </>,
        <pattern id={g} width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="20" fill="#145354" /></pattern>,
      );
    case 5:
      return sv(
        <>
          <rect width="150" height="150" fill="#111" />
          <rect width="150" height="10" fill="#E8FF59" />
          <rect y="140" width="150" height="10" fill="#E8FF59" />
          <circle cx="75" cy="75" r="30" fill="none" stroke="#E8FF59" strokeWidth="10" />
        </>,
      );
    case 6:
      return sv(
        <>
          <rect width="150" height="150" fill="#FFF6E9" />
          {[18, 40, 62, 30, 74, 50, 26, 58, 36, 20].map((h, i) => (
            <rect key={i} x={17 + i * 12} y={75 - h / 2} width="6" height={h} rx="3" fill="#E0663A" />
          ))}
        </>,
      );
    case 7:
      return sv(
        <>
          <rect width="150" height="150" fill="#fff" />
          <rect x="14" y="14" width="122" height="62" rx="6" fill={`url(#${g})`} />
          <rect x="14" y="88" width="80" height="8" rx="4" fill="#CBD3E1" />
          <rect x="14" y="104" width="110" height="8" rx="4" fill="#E3E8F0" />
          <rect x="14" y="120" width="60" height="8" rx="4" fill="#E3E8F0" />
        </>,
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#2B59C3" /><stop offset="1" stopColor="#5AC8FA" /></linearGradient>,
      );
    default:
      return sv(
        <>
          <rect width="150" height="150" fill={`url(#${g})`} />
          <rect x="35" y="35" width="80" height="80" rx="22" fill="#fff" />
          <circle cx="75" cy="75" r="14" fill="#222" />
        </>,
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF5E5B" /><stop offset="0.33" stopColor="#FFED66" /><stop offset="0.66" stopColor="#00CECB" /><stop offset="1" stopColor="#5B5FFF" />
        </linearGradient>,
      );
  }
}

function ClipRingPlate({ params, playToken }: EffectProps<ClipRingParams>) {
  // 新动效·无底板:这张没有深色底板(米白相框是素材的容器,保留);去掉轨道的暖色辉光层,轨道线和刻度点加投影
  const bare = usePlateBare();
  const tp = params as ClipRingParams & { __end?: number; vTier?: string };
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点(inAt / stepMs)秒数不动,动作本身加快
  const ratio: string = useStageRatio();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const vertical = ratio === "v";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直转
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(tRaw, D));
  const OUT = D - 0.5 / spd;

  // ── 相框尺寸:原作素材 150px 对应卡上默认单块宽 260 ──
  const m = Math.max(60, params.cardW || 260) * (150 / 260);
  const mh = m * Math.max(0.5, Math.min(2, params.cardAspect || 1));
  const rad = Math.max(0, (params.cardRound ?? 22) * (11 / 22));
  const PAD = 8;
  const CAP = 36;
  const fw = m + PAD * 2;
  const fh = mh + PAD + CAP;

  // ── 轨道:以人为中心的圆角方形;两侧和底边让开人脸区,顶边卡整张留在画内 ──
  const SW = vertical ? 1080 : ratio === "4:3" ? 1440 : 1920;
  const SH = vertical ? 1920 : 1080;
  const vHalf = vertical && tp.vTier === "half";
  const k = SW / 1920;
  const CX = SW / 2;
  const face = vertical
    ? { half: 170, y0: vHalf ? 900 : 560, y1: vHalf ? 1480 : 1180 }
    : { half: 240 * k, y0: 80, y1: 700 };
  const tilt = 14; // ±8° 倾角 + 摆动让相框角多伸出的量
  const aMin = face.half + fw / 2 + 20;
  const aMax = Math.max(aMin, SW / 2 - 48 - fw / 2);
  // 卡上轨道宽默认 720 ↔ 原作轨道宽 880
  const A = Math.min(aMax, Math.max(aMin, (Math.max(80, params.ringW || 720) * (880 / 720)) / 2));
  const X0 = CX - A;
  const X1 = CX + A;
  // 顶边卡的下沿停在人脸区上方,但整张卡不出画(上沿留 24px)
  const Y0 = Math.max(fh / 2 + tilt + 24, face.y0 - fh / 2 - tilt);
  const Hraw = Math.max(80, params.ringH || 620) * (825 / 620);
  const Y1 = Math.max(face.y1 + fh / 2 + 6, Math.min(SH - fh / 2 - 24, Y0 + Hraw));
  const R = Math.min(A, (Y1 - Y0) / 2) * crCl(params.round ?? 0.8) * (170 / (0.8 * 412.5));
  const sB = A - R;
  const sV = Y1 - Y0 - 2 * R;
  const sT = 2 * A - 2 * R;
  const sA = (Math.PI * R) / 2;
  const L = 2 * sB + 2 * sV + sT + 4 * sA;
  // 起点 = 底边中点,沿屏幕逆时针(向右 → 上 → 向左 → 下)
  const pointAt = (s0: number): [number, number] => {
    let d = ((s0 % L) + L) % L;
    if (d < sB) return [CX + d, Y1];
    d -= sB;
    if (d < sA) { const a = d / (R || 1); return [X1 - R + R * Math.sin(a), Y1 - R + R * Math.cos(a)]; }
    d -= sA;
    if (d < sV) return [X1, Y1 - R - d];
    d -= sV;
    if (d < sA) { const a = d / (R || 1); return [X1 - R + R * Math.cos(a), Y0 + R - R * Math.sin(a)]; }
    d -= sA;
    if (d < sT) return [X1 - R - d, Y0];
    d -= sT;
    if (d < sA) { const a = d / (R || 1); return [X0 + R - R * Math.sin(a), Y0 + R - R * Math.cos(a)]; }
    d -= sA;
    if (d < sV) return [X0, Y0 + R + d];
    d -= sV;
    if (d < sA) { const a = d / (R || 1); return [X0 + R - R * Math.cos(a), Y1 - R + R * Math.sin(a)]; }
    d -= sA;
    return [X0 + R + d, Y1];
  };
  const pd =
    `M${CX},${Y1} L${X1 - R},${Y1} A${R},${R} 0 0 0 ${X1},${Y1 - R}` +
    ` L${X1},${Y0 + R} A${R},${R} 0 0 0 ${X1 - R},${Y0}` +
    ` L${X0 + R},${Y0} A${R},${R} 0 0 0 ${X0},${Y0 + R}` +
    ` L${X0},${Y1 - R} A${R},${R} 0 0 0 ${X0 + R},${Y1} Z`;

  // ── 时间:inAt 对应原作 0.1s;0.75s 后起步加速,转一圈 loopSec 秒 ──
  const base = (params.inAt ?? 0.1) - 0.1;
  const step = Math.max(0, params.stepMs ?? 90) / 1000;
  const loop = params.loopSec && params.loopSec > 0 ? params.loopSec : 8;
  const SPEED = (L / loop) * (params.dir === "cw" ? -1 : 1);
  const T0 = base + 0.85 / spd;
  const RAMP = 0.6 / spd; // 起步加速变短;转一圈 loopSec 是速率设置,不动
  const u0 = t - T0;
  const off = u0 <= 0 ? 0 : u0 < RAMP ? (SPEED * u0 * u0) / (2 * RAMP) : SPEED * (RAMP / 2 + (u0 - RAMP));

  // 轨道线:0.7s 画出,退场反向收回
  const draw = crEIO(((t - base) * spd) / 0.7) * (1 - crEIO(crProg(t, OUT, OUT + 0.45 / spd)));
  const tickA = crCl(((t - base) * spd - 0.5) / 0.4) * (1 - crProg(t, OUT, OUT + 0.3 / spd));
  const NT = 36;

  // ── 素材:一行一块,不够就从头循环;一块没填用九块示意方块 ──
  const n = Math.max(4, Math.min(16, Math.round(params.slots) || 9));
  const list = parseTiles(params.tiles);
  const pad2 = (x: number) => String(x).padStart(2, "0");
  const lineShadow: CSSProperties = bare ? { filter: BARE_SHADOW } : {};

  const cards = Array.from({ length: n }, (_, i) => {
    const s = (i * L) / n + off;
    const [px, py] = pointAt(s);
    const tin = base + 0.1 + i * step;
    const u = (t - tin) * spd;
    let sc = crSpring(u);
    let op = crCl(u / 0.12);
    const drop = (1 - crEO(u / 0.45)) * -40; // 进场从轨道外侧轻落
    let rot = (1 - crEO(u / 0.6)) * (i % 2 ? 8 : -8);
    // 停留小动作:每块不同相位轻摇、浮动
    const idle = crCl((u - 0.5) / 0.6);
    rot += idle * Math.sin(t * spd * 1.7 + i * 0.83) * 1.8;
    const bob = idle * Math.sin(t * spd * 2.1 + i * 1.31) * 3;
    // 退场:逆序快速收走
    const te = OUT + ((n - 1 - i) * 0.028) / spd;
    const v = crProg(t, te, te + 0.24 / spd);
    if (v > 0) {
      sc *= 1 - crBackIn(v);
      op *= 1 - crCl((v - 0.5) / 0.5);
      rot += v * (i % 2 ? -10 : 10);
    }
    // 转到人正下方(底边中点)时高亮
    let ds = ((s % L) + L) % L;
    ds = Math.min(ds, L - ds);
    const hi = Math.max(0, 1 - ds / 220) * idle;
    if (op <= 0) return null;
    const tile = list.length ? list[i % list.length] : null;
    // 素材原比例完整放进相框:以 m × mh 为限,不裁切
    const mStyle: CSSProperties = { display: "block", maxWidth: m, maxHeight: mh, width: "auto", height: "auto" };
    const media = !tile?.src ? (
      <div style={{ width: m, height: mh }}><CrPlaceholder k={i} uid={uid} /></div>
    ) : isVideoSrc(tile.src) ? (
      // 视频给定框、contain 完整显示(取帧前没有固有尺寸,不能靠 auto 撑)
      <FxVideo src={tile.src} tStart={params.__start} clipStart={tile.clip} loop style={{ display: "block", width: m, height: mh, objectFit: "contain", background: "#15171c" }} />
    ) : (
      <img src={tile.src} alt="" onError={imgRetry(tile.src)} style={mStyle} />
    );
    return (
      <div key={i} style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, zIndex: Math.round(py) + 2000, opacity: f3(op), transform: `translate(${px.toFixed(2)}px, ${(py + drop + bob).toFixed(2)}px)` }}>
        <div
          data-fx-role="frame"
          style={{
            position: "absolute", left: 0, top: 0, boxSizing: "border-box", minWidth: 96,
            padding: `${PAD}px ${PAD}px 0 ${PAD}px`, background: "#F6F3EC", borderRadius: 18,
            transform: `translate(-50%, -50%) rotate(${rot.toFixed(3)}deg) scale(${Math.max(0, sc).toFixed(4)})`,
            boxShadow: `0 ${(10 + hi * 14).toFixed(1)}px ${(28 + hi * 20).toFixed(1)}px rgba(0,0,0,${f3(0.28 + hi * 0.12)}), 0 0 0 1px rgba(0,0,0,.06)`,
          }}
        >
          <div style={{ borderRadius: rad, overflow: "hidden", display: "flex", justifyContent: "center", background: "#E9E4DA" }}>{media}</div>
          <div data-fx-role="label" style={{ height: CAP, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 3px" }}>
            <b style={{ font: `600 18px/1 ${CR_MONO}`, color: "#9A8F80", letterSpacing: "1px" }}>{pad2(i + 1)}</b>
            <span style={{ width: 7, height: 7, borderRadius: 4, background: hi > 0.05 ? `rgba(255,140,40,${f3(0.35 + hi * 0.65)})` : "#D9D2C6" }} />
          </div>
        </div>
      </div>
    );
  });

  return (
    <div
      className="hud"
      // opacity:1 盖掉编辑台通用的末尾淡出,退场由照搬的收走动作负责;满屏层吃位置微调 + 缩放
      style={{
        ...offsetVars(params), position: "absolute", left: 0, top: 0, width: SW, height: SH, pointerEvents: "none", opacity: 1,
        transform: "translate(var(--hud-ox, 0px), var(--hud-oy, 0px)) scale(var(--hud-scale, 1))", fontFamily: CR_FONT,
      }}
    >
      <svg width={SW} height={SH} viewBox={`0 0 ${SW} ${SH}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", ...lineShadow }}>
        <defs>
          <filter id={`${uid}gl`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3" /></filter>
        </defs>
        {!bare && (
          <path d={pd} fill="none" stroke="#FFE2A8" strokeWidth="6" opacity=".35" filter={`url(#${uid}gl)`} strokeDasharray={`${L} ${L}`} strokeDashoffset={f3(L * (1 - draw))} />
        )}
        <path d={pd} fill="none" stroke="#FFFFFF" strokeWidth="2" opacity={bare ? 0.9 : 0.75} strokeDasharray={`${L} ${L}`} strokeDashoffset={f3(L * (1 - draw))} />
        {tickA > 0 &&
          Array.from({ length: NT }, (_, j) => {
            const [x, y] = pointAt((j * L) / NT + off * 0.5); // 刻度点半速同向流动,做出前后景层次
            return <circle key={j} cx={x.toFixed(2)} cy={y.toFixed(2)} r="3" fill="#fff" opacity={f3(tickA * (bare ? 0.75 : 0.55))} />;
          })}
      </svg>
      {cards}
    </div>
  );
}

function ClipRing(props: EffectProps<ClipRingParams>) {
  return useEmph() === "plate" ? <ClipRingPlate {...props} /> : <ClipRingClassic {...props} />;
}

export const clipRingDef: EffectDef<ClipRingParams> = {
  id: "clip-ring",
  vTier: "still",

  name: "ClipRing",
  description: "素材环带 · 一圈作品沿圆角方环匀速走过,中间留洞给人",
  tags: ["环绕循环"],
  selfPosition: true,
  defaults: {
    tiles: "",
    slots: 9,
    ringW: 720,
    ringH: 620,
    round: 0.8,
    cardW: 260,
    cardAspect: 1,
    cardRound: 22,
    loopSec: 8,
    dir: "ccw",
    inAt: 0.1,
    stepMs: 90,
    ...OFFSET_DEFAULTS,
  },
  controls: [
    {
      key: "tiles",
      label: "素材(一行一块,不够就从头循环)",
      type: "textarea",
      rows: 6,
      help: [
        "一行一块:  路径 | 素材起始秒",
        "",
        "/demo/ep01.mp4|3.5     从第 3.5 秒开始播",
        "/demo/cover-02.png     图片:第二列不用写",
        "",
        "块数少于「环上格数」时按顺序循环铺满。",
      ].join("\n"),
    },
    { key: "slots", label: "环上摆几格", type: "range", min: 4, max: 16, step: 1, unit: "格" },
    { key: "loopSec", label: "转一圈的秒数(越大越慢)", type: "range", min: 3, max: 30, step: 0.5, unit: "s" },
    {
      key: "dir",
      label: "转向",
      type: "select",
      options: [
        { label: "逆时针(顶边往左走)", value: "ccw" },
        { label: "顺时针(顶边往右走)", value: "cw" },
      ],
    },
    { key: "ringW", label: "轨道宽", type: "range", min: 300, max: 1500, step: 20, unit: "px" },
    { key: "ringH", label: "轨道高", type: "range", min: 300, max: 900, step: 20, unit: "px" },
    { key: "round", label: "轨道圆角(0 = 方框走位)", type: "range", min: 0, max: 1, step: 0.05, unit: "" },
    { key: "cardW", label: "单块宽", type: "range", min: 100, max: 460, step: 10, unit: "px" },
    { key: "cardAspect", label: "单块 高/宽(1 = 正方)", type: "range", min: 0.5, max: 2, step: 0.05, unit: "×" },
    { key: "cardRound", label: "单块圆角", type: "range", min: 0, max: 60, step: 2, unit: "px" },
    { key: "inAt", label: "开始铺出来的秒(卡点)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "stepMs", label: "逐块弹入间隔", type: "range", min: 0, max: 400, step: 10, unit: "ms" },
    ...OFFSET_CONTROLS,
  ],
  Component: ClipRing,
};

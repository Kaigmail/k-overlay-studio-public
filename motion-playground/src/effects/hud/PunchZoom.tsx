import type { EffectDef, EffectProps } from "../types";
import { PZ_ORIGIN } from "./libraryCamGeom";
import { FxVideo } from "./MediaImg";
import { ACCENT_OPTIONS, ACCENT_VAR, THEME_OPTIONS } from "./accent";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio, useStageSize } from "../../stage";

export interface PunchZoomParams {
  theme: "dark" | "light";
  /** 口播视频(H264):填了就把"镜头推近"直接烤进导出 */
  camSrc?: string;
  /** 一过性:整条时间轴后移、但口播源文件没跟着移时,填入偏移秒数把口型对回来
      (取帧变成 t − camDelay)。默认 0 = 原行为;刻意不进 defaults/controls,
      面板上不出现,只在 JSON 里填。口播源重新导出对齐后即可删掉此参数。 */
  camDelay?: number;
  /** 推近幅度(1.15 = 放大 15%) */
  amount: number;
  /** 推向哪里(人物在画面哪侧) */
  focus: "center" | "left" | "right";
  /** 推近时长 */
  pushMs: number;
  accent: string;
  __start?: number;
  __end?: number;
  __t?: number;
}

/** 推近焦点 → transform-origin(偏上对准人物面部) */
/**
 * 镜头推近(punch-in):金句/爆点时刻镜头快推一下再定住。
 * 预览:Studio 里直接推近你导入的视频;
 * 导出:传入口播 H264(camSrc),推近画面烤进 MOV,剪映整段覆盖即可。
 * 常与 burst-halo 同窗使用(先推近,光环随后炸开)。
 */
function PunchZoom(props: EffectProps<PunchZoomParams>) {
  return useEmph() === "plate" ? <PunchZoomPlate {...props} /> : <PunchZoomClassic {...props} />;
}

function PunchZoomClassic({ params }: EffectProps<PunchZoomParams>) {
  const { camSrc, amount, focus, pushMs, accent } = params;

  if (camSrc) {
    return (
      <FxVideo
        className="pz-cam"
        src={camSrc}
        tStart={Number(params.camDelay) || 0}
        style={{
          ["--pz-amount" as string]: amount,
          ["--pz-ms" as string]: `${pushMs}ms`,
          transformOrigin: PZ_ORIGIN[focus],
        }}
      />
    );
  }

  // 预览:推近由 Canvas 对底层视频施加(is-punch-zoom),画面上不放任何提示
  void accent;
  return null;
}

/* ================= 精修版(醒目开垫底板 / 精修·无底板时走) =================
 * 推近仍交给原有机制:导出时卡片自己画满屏口播(pz-cam),这里改成逐帧按曲线算 transform;
 * 编辑台预览由画布给底层视频挂 is-punch-zoom(CSS 动画,画布管,不在本卡)。
 * 叠加层只活在画面外圈椭圆(中心 ~70% 留空,不碰脸):暗角 → 边缘光 → 冲击环 → 速度线 → 光尘 → 取景角标 + 倍率读数。
 * 所有特效由「推近速度」驱动:冲刺那一下最热闹,定住后自动安静。 */
const pzClamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** 进度:先比端点(没有结束时间时端点是 Infinity,直接相除会得 NaN) */
const pzProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const pzSstep = (a: number, b: number, x: number) => {
  const u = pzProg(x, a, b);
  return u * u * (3 - 2 * u);
};
const pzInOutCubic = (u: number) => {
  u = pzClamp(u, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};
const pzHash = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const PZ_STREAKS = Array.from({ length: 60 }, (_, i) => ({
  a: ((i + pzHash(i, 1) * 0.8) / 60) * Math.PI * 2,
  base: 0.74 + pzHash(i, 2) * 0.22,
  spd: 0.6 + pzHash(i, 3) * 0.9,
  w: 1 + pzHash(i, 4) * 2.2,
  op: 0.35 + pzHash(i, 5) * 0.65,
}));
const PZ_DUST = Array.from({ length: 40 }, (_, j) => ({
  a: pzHash(j, 6) * Math.PI * 2,
  base: 0.78 + pzHash(j, 7) * 0.3,
  spd: 0.4 + pzHash(j, 8),
  r: 1.2 + pzHash(j, 9) * 2.4,
  ph: pzHash(j, 10) * 6.28,
  white: j % 4 === 0,
}));

/** 推近曲线(临界阻尼):起速为 0、约 0.11s(按推近时长等比)冲到峰值速度、推近时长末完全落定;最后 0.5s 三次缓入缓出收回 */
function pzCurve(amountParam: number, pushMs: number, tEnd: number, spd = 1) {
  const ZMAX = Math.max(0.001, (Number(amountParam) || 1.15) - 1);
  const IN_END = Math.max(0.2, (Number(pushMs) || 1400) / 1000) / spd;
  const K = 12.6 / IN_END; // 参考作品 K=9 配 1.4s,时长变了保持同一曲线形状
  const OUT_LEN = 0.5 / spd;
  const OUT_START = tEnd - OUT_LEN; // 没有结束时间时为 Infinity → 不退场
  const PN = 1 - (1 + K * IN_END) * Math.exp(-K * IN_END);
  const pushP = (t: number) => (t <= 0 ? 0 : t >= IN_END ? 1 : (1 - (1 + K * t) * Math.exp(-K * t)) / PN);
  const exitE = (t: number) => pzInOutCubic(pzProg(t, OUT_START, tEnd));
  const amount = (t: number) => {
    const tc = Math.max(0, Math.min(t, tEnd));
    return ZMAX * pushP(tc) * (1 - exitE(tc));
  };
  const VMAX = (ZMAX * (K / Math.E)) / PN;
  const vel = (t: number) => {
    const d = 1 / 240;
    return (amount(t + d) - amount(Math.max(0, t - d))) / (t - d < 0 ? t + d : 2 * d) / VMAX;
  };
  return { ZMAX, IN_END, OUT_START, tEnd, pushP, exitE, amount, vel };
}

/** 推近焦点 → 原点(和 PZ_ORIGIN 同一组百分比,角标按真实裁切收拢) */
const PZ_ORIGIN_FR: Record<string, [number, number]> = {
  center: [0.5, 0.38],
  left: [0.32, 0.38],
  right: [0.68, 0.38],
};

function PunchZoomPlate({ params, playToken }: EffectProps<PunchZoomParams>) {
  const t = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:推近/退场/各小动作按它加快,卡起止秒数不动
  const bare = usePlateBare(); // 新动效·无底板:只去掉倍率读数下面那块深色小底,暗角/光/线/角标都是特效本身,保留
  const V = useStageRatio() === "v";
  const { w: W, h: H } = useStageSize();
  const CX = W / 2;
  const CY = H / 2;
  const tEnd = params.__end == null ? Infinity : params.__end - (params.__start ?? 0);
  const C = pzCurve(params.amount, params.pushMs, tEnd, spd);
  const tau = C.IN_END / 1.4; // 冲击环 / 锁定脉冲跟推近时长等比
  const focus = PZ_ORIGIN_FR[params.focus] ?? PZ_ORIGIN_FR.center;
  const acc = ACCENT_VAR[params.accent] ?? ACCENT_VAR.blue;
  const mix = (p: number, other: string) => `color-mix(in srgb, ${acc} ${p}%, ${other})`;

  const A = C.amount(t);
  const n = A / C.ZMAX;
  const v = C.vel(t);
  const av = Math.min(1.2, Math.abs(v));
  const s = 1 + A;
  const p = C.pushP(t);
  const ex = C.exitE(t);
  const appear = pzSstep(0, 0.08 / spd, t) * (1 - pzSstep(C.OUT_START + 0.15 / spd, tEnd, t));

  // 外圈椭圆(参考作品 980×560 @1920×1080,按画幅等比)
  const ERX = W * (980 / 1920);
  const ERY = H * (560 / 1080);
  const onE = (a: number, rho: number): [number, number] => [CX + Math.cos(a) * ERX * rho, CY + Math.sin(a) * ERY * rho];
  const f1 = (x: number) => x.toFixed(1);

  // 冲击环
  const ru = pzClamp(t / (0.55 * tau), 0, 1);
  const rr = 0.8 + 0.55 * (1 - Math.pow(1 - ru, 3));
  const ringOp = ru > 0 && ru < 1 ? 0.45 * Math.sin(Math.PI * ru) : 0;

  // 速度线漂移项:参考作品 2.2s 内一直在走;长卡定住后不再外漂,退场时还在画内
  const tDrift = Math.min(t, C.IN_END + 0.8 / spd) * spd;

  // 取景角标:从画面四角收拢到新取景框(按 1/s 和焦点算,和真实裁切一致),落定时一次锁定脉冲
  const inset = V ? 48 : 46;
  const k = 1 - 1 / s;
  const ixL = W * focus[0] * k + inset;
  const ixR = W - W * (1 - focus[0]) * k - inset;
  const iyT = H * focus[1] * k + inset;
  const iyB = H - H * (1 - focus[1]) * k - inset;
  const lock = Math.exp(-Math.pow((t - 0.5 * tau) / (0.09 * Math.max(1, tau)), 2));
  const arm = 70 + 26 * lock;
  const corners: [number, number, number, number][] = [
    [ixL, iyT, 1, 1],
    [ixR, iyT, -1, 1],
    [ixR, iyB, -1, -1],
    [ixL, iyB, 1, -1],
  ];
  const bo = appear * (0.55 + 0.45 * n);

  // 读数:贴在右下角标内侧,数值跟着倍率跳到卡片参数给的幅度
  const rx = ixR - 18;
  const ry = iyB - 22;
  const roOp = appear * pzSstep(0.08 / spd, 0.3 / spd, t);

  return (
    <>
      {params.camSrc ? (
        <FxVideo
          className="pz-cam"
          src={params.camSrc}
          tStart={Number(params.camDelay) || 0}
          style={{
            animation: "none",
            transform: `scale(${s.toFixed(5)})`,
            transformOrigin: PZ_ORIGIN[params.focus] ?? PZ_ORIGIN.center,
          }}
        />
      ) : null}
      <div
        className="hud"
        data-zoom={s.toFixed(5)}
        style={{ position: "absolute", left: 0, top: 0, width: W, height: H, pointerEvents: "none", zIndex: 2, opacity: 1 }}
      >
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <defs>
            <radialGradient
              id="pzp-vig"
              cx={CX}
              cy={CY}
              r={W * (1100 / 1920)}
              gradientUnits="userSpaceOnUse"
              gradientTransform={`translate(${CX} ${CY}) scale(1 ${((H * 0.631) / (W * 0.573)).toFixed(4)}) translate(${-CX} ${-CY})`}
            >
              <stop offset="0.56" style={{ stopColor: mix(30, "#020a1c"), stopOpacity: 0 }} />
              <stop offset="0.80" style={{ stopColor: mix(45, "#03102c"), stopOpacity: 0.35 }} />
              <stop offset="1" style={{ stopColor: mix(18, "#020818"), stopOpacity: 0.85 }} />
            </radialGradient>
            <filter id="pzp-soft" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="10" />
            </filter>
            <filter id="pzp-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            {PZ_STREAKS.map((S, i) => {
              const head = S.base + 0.28 * S.spd * (p - 0.5 * ex) + 0.04 * S.spd * tDrift;
              const len = (0.03 + 0.26 * av) * S.spd;
              const tail = v >= 0 ? head - len : head + len;
              const P1 = onE(S.a, tail);
              const P2 = onE(S.a, head);
              return (
                <linearGradient key={i} id={`pzp-sg${i}`} gradientUnits="userSpaceOnUse" x1={f1(P1[0])} y1={f1(P1[1])} x2={f1(P2[0])} y2={f1(P2[1])}>
                  <stop offset="0" style={{ stopColor: mix(85, "#0a2a8a"), stopOpacity: 0 }} />
                  <stop offset="0.7" style={{ stopColor: mix(75, "white"), stopOpacity: 0.8 }} />
                  <stop offset="1" style={{ stopColor: "#ffffff", stopOpacity: 1 }} />
                </linearGradient>
              );
            })}
          </defs>
          {/* 暗角 + 边缘光:随推近加深,速度峰值处额外一跳 */}
          <rect x={0} y={0} width={W} height={H} fill="url(#pzp-vig)" opacity={(0.42 * n + 0.22 * av).toFixed(4)} />
          <rect
            x={14}
            y={14}
            width={W - 28}
            height={H - 28}
            fill="none"
            style={{ stroke: acc }}
            strokeWidth={18}
            filter="url(#pzp-soft)"
            opacity={(0.38 * av).toFixed(4)}
          />
          {/* 冲击环:推近起始一圈由内向外扩散的细环 */}
          <ellipse
            cx={CX}
            cy={CY}
            rx={f1(ERX * rr)}
            ry={f1(ERY * rr)}
            fill="none"
            style={{ stroke: mix(55, "white") }}
            strokeWidth={(3.5 * (1 - ru) + 0.5).toFixed(2)}
            opacity={ringOp.toFixed(4)}
          />
          {/* 速度线:只在外圈,长度/亮度跟速度走;推近时向外甩,收走时向内收 */}
          <g>
            {PZ_STREAKS.map((S, i) => {
              const head = S.base + 0.28 * S.spd * (p - 0.5 * ex) + 0.04 * S.spd * tDrift;
              const len = (0.03 + 0.26 * av) * S.spd;
              const tail = v >= 0 ? head - len : head + len;
              const P1 = onE(S.a, tail);
              const P2 = onE(S.a, head);
              const o = S.op * Math.pow(av, 1.3) * appear * pzSstep(0.7, 0.8, Math.min(head, tail));
              return (
                <line
                  key={i}
                  x1={f1(P1[0])}
                  y1={f1(P1[1])}
                  x2={f1(P2[0])}
                  y2={f1(P2[1])}
                  stroke={`url(#pzp-sg${i})`}
                  strokeLinecap="round"
                  strokeWidth={(S.w * (0.6 + 0.6 * av)).toFixed(2)}
                  opacity={o.toFixed(4)}
                />
              );
            })}
          </g>
          {/* 光尘:推近时随画面外甩,定住后缓慢漂移、微微闪烁;长卡漂出外圈后从内侧重新进来 */}
          <g>
            {PZ_DUST.map((D, j) => {
              const rho0 = D.base + 0.22 * D.spd * (p - 0.6 * ex);
              let rho = rho0 + 0.025 * D.spd * t * spd;
              if (rho0 <= 1.25 && rho > 1.25) rho = 0.72 + ((rho - 0.72) % 0.53);
              const P = onE(D.a + 0.02 * Math.sin(t * spd * 1.3 + D.ph), rho);
              const tw = 0.6 + 0.4 * Math.sin(t * spd * 5 + D.ph);
              const od = (0.18 * tw + 0.7 * av) * appear * pzSstep(0.74, 0.84, rho) * (1 - pzSstep(1.12, 1.25, rho));
              return (
                <circle
                  key={j}
                  cx={f1(P[0])}
                  cy={f1(P[1])}
                  r={(D.r * (1 + 0.5 * av)).toFixed(2)}
                  style={{ fill: D.white ? "#ffffff" : mix(60, "white") }}
                  opacity={od.toFixed(4)}
                />
              );
            })}
          </g>
          {/* 取景角标 */}
          <g filter="url(#pzp-glow)">
            {corners.map((Cn, q) => {
              const d = `M${f1(Cn[0] + Cn[2] * arm)} ${f1(Cn[1])} L${f1(Cn[0])} ${f1(Cn[1])} L${f1(Cn[0])} ${f1(Cn[1] + Cn[3] * arm)}`;
              return (
                <g key={q}>
                  <path
                    d={d}
                    fill="none"
                    style={{ stroke: acc }}
                    strokeWidth={(5 + 8 * lock).toFixed(2)}
                    strokeLinecap="square"
                    opacity={(bo * (0.35 + 0.65 * lock)).toFixed(4)}
                  />
                  <path d={d} fill="none" style={{ stroke: mix(12, "white") }} strokeWidth={2.5} strokeLinecap="square" opacity={bo.toFixed(4)} />
                </g>
              );
            })}
          </g>
          {/* 倍率读数 */}
          <g
            opacity={roOp.toFixed(4)}
            style={{ fontFamily: '"SF Mono", Menlo, "PingFang SC", "Hiragino Sans GB", sans-serif', filter: bare ? BARE_SHADOW : undefined }}
          >
            {bare ? null : <rect x={f1(rx - 132)} y={f1(ry - 64)} width={150} height={78} rx={10} fill="rgba(4,10,26,0.55)" />}
            <line x1={f1(rx - 96)} x2={f1(rx)} y1={f1(ry - 30)} y2={f1(ry - 30)} style={{ stroke: mix(55, "white") }} strokeWidth={1.5} />
            <text x={f1(rx)} y={f1(ry - 38)} textAnchor="end" fontSize={18} letterSpacing={3} style={{ fill: mix(40, "white") }}>
              ZOOM
            </text>
            <text x={f1(rx)} y={f1(ry)} textAnchor="end" fontSize={30} fontWeight={600} letterSpacing={1} fill="#ffffff">
              {s.toFixed(2)}×
            </text>
          </g>
        </svg>
      </div>
    </>
  );
}

export const punchZoomDef: EffectDef<PunchZoomParams> = {
  id: "punch-zoom",
  name: "PunchZoom",
  description: "镜头推近 · 金句/爆点快推定住,烤进导出",
  tags: ["推近定格"],
  selfPosition: true,
  /* 满屏推镜头,不吃整卡缩放 */
  scalable: false,
  defaults: {
    theme: "dark",
    camSrc: "",
    amount: 1.15,
    focus: "center",
    pushMs: 1400,
    accent: "blue",
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    { key: "camSrc", label: "口播视频(烤进导出)", type: "text" },
    { key: "amount", label: "推近幅度", type: "range", min: 1.05, max: 1.35, step: 0.01, unit: "×" },
    {
      key: "focus",
      label: "推向",
      type: "select",
      options: [
        { label: "居中", value: "center" },
        { label: "偏左", value: "left" },
        { label: "偏右", value: "right" },
      ],
    },
    { key: "pushMs", label: "推近时长", type: "range", min: 400, max: 4000, step: 100, unit: "ms" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
  ],
  Component: PunchZoom,
};

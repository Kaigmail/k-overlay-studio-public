import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { easeOutExpo, useEnter } from "../useAnimation";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo } from "./MediaImg";
import { THEME_OPTIONS } from "./accent";
import { useStageRatio, useStageSize } from "../../stage";
import { useEmph, usePlateBare } from "../styles/emph";

export interface CamPanParams {
  theme: "dark" | "light";
  videoSrc: string;
  /** 运镜方式:推近 / 拉远 / 左漂 / 右漂 / 斜切环绕 */
  motion: "in" | "out" | "drift-l" | "drift-r" | "tilt";
  /** 目标放大倍数(运镜幅度) */
  zoom: number;
  /** 一段运镜走完的时长(秒) */
  moveSec: number;
  /** 退场淡出时长(秒):全屏卡硬切消失会"闪一下",留一点溶解更自然 */
  fadeOut?: number;
  /** 录屏窗大小(%,精修版生效):缩小后四周露出桌面底 */
  winSize?: number;
  offsetX?: number;
  offsetY?: number;
  /** 时间轴导出时由 renderCard 注入:卡片 start(秒),录屏从此刻起算 */
  __start?: number;
}

/** 导出模式下视频不自动播,由导出脚本逐帧 seek */
const IS_EXPORT =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("export") === "1";

function CamPanClassic({ params, playToken }: EffectProps<CamPanParams>) {
  const { videoSrc, motion, zoom, moveSec } = params;
  const entered = useEnter(playToken);
  // 临近 end 时整卡淡出:全屏运镜卡一帧切没会很"闪",给它一点溶解
  const elapsed = useCardElapsed(params as { __t?: number; __start?: number }, playToken);
  const pAny = params as unknown as { __start?: number; __end?: number };
  const dur = typeof pAny.__end === "number" ? pAny.__end - (pAny.__start ?? 0) : null;
  const fo = params.fadeOut ?? 0.4;
  const outK = dur != null && fo > 0 ? easeOutExpo(Math.max(0, Math.min(1, (dur - elapsed) / fo))) : 1;

  return (
    <div
      className={`hud cpn ${entered ? "is-in" : ""}`}
      data-motion={motion}
      style={{
        ["--cp-z" as string]: zoom,
        ["--cp-sec" as string]: `${moveSec}s`,
        ...(outK < 1 ? { opacity: outK } : {}),
      }}
    >
      <div className="cpn-move">
        {videoSrc ? (
          <FxVideo src={videoSrc} tStart={params.__start ?? 0} />
        ) : (
          <div className="sd-empty">
            <div className="sd-empty-bars">
              <span /><span /><span />
            </div>
            {!IS_EXPORT && (
              <div className="sd-empty-hint">
                右栏「📁 选择录屏文件」,镜头会在画面上慢慢推移
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============ 精修版(隔离 Opus 原作「录屏运镜」逐拍移植) ============
 * 镜头:sine 缓入缓出慢推 + 轻漂 + 7.3s/11.1s 两层呼吸;背景 40% / 画面 100% / 前景 135% 三层视差;
 * 暗角 + 屏幕反光慢扫。推近倍数(zoom)、方向(motion)、时长(moveSec)、退场(fadeOut)仍由原参数驱动。
 * 没放录屏:画无字界面骨架,并演「有人在操作」(光标滑到高点、点切换器+涟漪、弹浮卡、悬停列表行);
 * 放了真录屏:只运镜,不画假光标/假弹卡。所有画面是 t 的纯函数。 */
const cpClamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** 先比端点:没有 __end 时退场时刻是 Infinity,直接相除会得 NaN */
const cpSeg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const cpSine = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * cpClamp(u));
const cpCubicOut = (u: number) => 1 - Math.pow(1 - cpClamp(u), 3);
const cpCubicIO = (u: number) => {
  const x = cpClamp(u);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const cpLerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** 原作设计稿尺寸:骨架按 1920×1080 画,其他画幅等比放进画面中间 */
const CP_W = 1920;
const CP_H = 1080;
const CP_ACC = "#ff7a3d";
const CP_KPI = ["#ff7a3d", "#6f7dff", "#2fc39a", "#ffb02e"];
const CP_PTS = [0.3, 0.36, 0.33, 0.45, 0.42, 0.55, 0.5, 0.62, 0.58, 0.71, 0.68, 0.8, 0.77, 0.88];
const CP_PTS_B = [0.22, 0.25, 0.3, 0.28, 0.34, 0.33, 0.4, 0.38, 0.43, 0.46, 0.44, 0.5, 0.53, 0.55];
const cpPx = (i: number) => 40 + i * (840 / (CP_PTS.length - 1));
const cpPy = (v: number) => 260 - v * 220;
function cpSmooth(arr: number[], amp: number) {
  let d = "";
  for (let i = 0; i < arr.length; i++) {
    const x = cpPx(i);
    const y = cpPy(arr[i] * amp);
    if (i === 0) {
      d += `M${x} ${y}`;
      continue;
    }
    const x0 = cpPx(i - 1);
    const y0 = cpPy(arr[i - 1] * amp);
    const cx = (x0 + x) / 2;
    d += ` C${cx} ${y0} ${cx} ${y} ${x} ${y}`;
  }
  return d;
}
/** 光标关键帧(原作 21.9s 时间轴,设计稿坐标) */
const CP_K: [number, number, number][] = [
  [0, 1460, 860],
  [2.2, 1460, 860],
  [5.6, 1150, 572],
  [9.0, 1250, 540],
  [12.6, 1150, 444],
  [13.6, 1157, 425],
  [15.4, 1000, 890],
  [19.8, 1060, 893],
  [21.9, 1110, 896],
];
const CP_STORY = 21.9;

const ab = (l: number, t: number, w: number, h: number, bg: string, r = 6, extra?: CSSProperties): CSSProperties => ({
  position: "absolute", left: l, top: t, width: w, height: h, borderRadius: r, background: bg, ...extra,
});
const SK = "#dcdad4";
const SK_D = "#c9c6be";
const SK_L = "#e8e6e1";
const CARD: CSSProperties = { position: "absolute", background: "#fff", borderRadius: 14, boxShadow: "0 1px 0 #e6e4de,0 6px 18px rgba(30,25,15,.05)" };

/** 无字界面骨架(录屏占位)。ta = 「录屏里的活动」时间(按原作 21.9s 故事线) */
function CamPanSkeleton({ ta }: { ta: number }) {
  const t = ta;
  const wob = 1 + 0.02 * Math.sin(t * 0.9);
  const dL = cpSmooth(CP_PTS, wob);
  const hp = cpClamp(cpLerp(0, CP_PTS.length - 1, cpCubicIO((t - 3) / 9)), 0, CP_PTS.length - 1);
  const hi = Math.floor(hp);
  const hf = hp - hi;
  const hn = Math.min(hi + 1, CP_PTS.length - 1);
  const hx = cpLerp(cpPx(hi), cpPx(hn), hf);
  const hy = cpPy(cpLerp(CP_PTS[hi], CP_PTS[hn], cpSine(hf)) * wob);
  const segU = cpCubicIO((t - 13.7) / 0.45);
  const r = 0.94 + 0.06 * cpSine((t - 4) / 6);
  const CIRC = 2 * Math.PI * 92;
  const rings: [string, number, number][] = [
    ["#ff7a3d", 0.46 * r, 0],
    ["#6f7dff", 0.28 * r, 0.46 * r + 0.01 * r],
    ["#2fc39a", 0.16 * r, 0.46 * r + 0.28 * r + 0.02 * r],
  ];
  const pv = [0.82, 0.54, 0.68, 0.36];
  const hv = cpClamp(Math.min((t - 15.6) / 0.25, (20.6 - t) / 0.25));
  const bh = [60, 84, 72, 104, 90, 118, 136, 98, 112];
  const kvW = [120, 96, 140, 108];
  const navW = [118, 96, 132, 84, 108, 90, 124];
  const av = ["#ffd2bd", "#d6dbff", "#c8f0e3", "#ffe6b8"];

  // 光标
  let cx = CP_K[0][1];
  let cy = CP_K[0][2];
  if (t > CP_K[CP_K.length - 1][0]) {
    cx = CP_K[CP_K.length - 1][1];
    cy = CP_K[CP_K.length - 1][2];
  } else {
    for (let i = 0; i < CP_K.length - 1; i++) {
      if (t >= CP_K[i][0] && t <= CP_K[i + 1][0]) {
        const q = cpCubicIO((t - CP_K[i][0]) / (CP_K[i + 1][0] - CP_K[i][0]));
        cx = cpLerp(CP_K[i][1], CP_K[i + 1][1], q);
        cy = cpLerp(CP_K[i][2], CP_K[i + 1][2], q);
        break;
      }
    }
  }
  const press = Math.max(0, 1 - Math.abs(t - 13.6) / 0.14);
  const rp = (t - 13.6) / 0.7;

  return (
    <>
      <div style={ab(80, 56, 1760, 968, "#f6f5f2", 18, { overflow: "hidden", boxShadow: "0 40px 120px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.08)" })}>
        {/* 标题栏 */}
        <div style={ab(0, 0, 1760, 52, "#ecebe7", 0, { borderBottom: "1px solid #dddbd5" })}>
          {["#ff5f57", "#febc2e", "#28c840"].map((c, i) => (
            <div key={c} style={ab(22 + i * 24, 19, 14, 14, c, 7)} />
          ))}
          <div style={ab(610, 13, 540, 26, "#fff", 13, { boxShadow: "inset 0 0 0 1px #dedcd6" })} />
          <div style={ab(640, 22, 180, 8, SK, 4)} />
          <div style={ab(1640, 17, 90, 18, SK, 9)} />
        </div>
        {/* 侧栏 */}
        <div style={ab(0, 52, 272, 916, "#efeee9", 0, { borderRight: "1px solid #e0ded8" })}>
          <div style={ab(26, 28, 40, 40, "linear-gradient(135deg,#ff8a4c,#ff5a36)", 11)} />
          <div style={ab(78, 36, 110, 12, SK_D)} />
          <div style={ab(78, 56, 70, 8, SK)} />
          {navW.map((w, i) => {
            const y = 112 + i * 50;
            return (
              <div key={i}>
                {i === 2 && <div style={ab(14, y - 12, 244, 40, "#fff", 10, { boxShadow: "0 1px 3px rgba(0,0,0,.06)" })} />}
                <div style={ab(30, y - 2, 16, 16, i === 2 ? CP_ACC : "#cfccc4", 5)} />
                <div style={ab(60, y, w, 10, i === 2 ? SK_D : SK)} />
              </div>
            );
          })}
          <div style={ab(30, 480, 60, 8, "#d6d3cc")} />
          {["#6f7dff", "#2fc39a", "#ffb02e", "#ef5da8"].map((c, j) => (
            <div key={c}>
              <div style={ab(30, 510 + j * 42, 10, 10, c, 5)} />
              <div style={ab(54, 511 + j * 42, [100, 86, 120, 74][j], 8, SK)} />
            </div>
          ))}
          <div style={ab(22, 760, 228, 120, "#e6e4de", 14)} />
          <div style={ab(40, 780, 120, 10, SK_D)} />
          <div style={ab(40, 806, 190, 8, "#f3f2ee", 4)} />
          <div style={ab(40, 806, 190 * (0.25 + 0.4 * cpSine((t - 2) / 14)), 8, CP_ACC, 4)} />
          <div style={ab(40, 836, 96, 28, "#1d1d22", 8)} />
        </div>
        {/* 主区 */}
        <div style={{ position: "absolute", left: 272, top: 52, width: 1488, height: 916 }}>
          <div style={ab(44, 40, 300, 22, SK_D, 7)} />
          <div style={ab(44, 76, 460, 10, SK)} />
          <div style={ab(1112, 38, 150, 44, "#fff", 12, { boxShadow: "inset 0 0 0 1px #dedcd6" })} />
          <div style={ab(1278, 38, 166, 44, "#1d1d22", 12)} />
          <div style={ab(1306, 56, 90, 8, "rgba(255,255,255,.55)", 4)} />
          {/* KPI */}
          {CP_KPI.map((c, i) => {
            const k = 0.92 + 0.08 * cpSine((t - 1 - i * 0.4) / 3);
            let d = "";
            for (let j = 0; j < 8; j++) {
              const v = 0.5 + 0.32 * Math.sin(j * 0.9 + i * 1.7 + t * 0.35) + j * 0.03;
              d += (j ? " L" : "M") + j * 15 + " " + (46 - v * 36).toFixed(1);
            }
            return (
              <div key={i} style={{ ...CARD, left: 44 + i * 350, top: 118, width: 330, height: 134 }}>
                <div style={ab(24, 24, 34, 34, c, 10, { opacity: 0.16 })} />
                <div style={ab(33, 33, 16, 16, c, 5)} />
                <div style={ab(72, 30, 90, 9, SK)} />
                <div style={ab(24, 76, kvW[i] * (0.35 + 0.65 * k), 22, "#2a2a30", 6)} />
                <div style={ab(24, 108, 52, 8, c, 4, { opacity: 0.55 })} />
                <svg style={{ position: "absolute", left: 200, top: 62 }} width={110} height={52}>
                  <path d={d} fill="none" stroke={c} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            );
          })}
          {/* 大折线图 */}
          <div style={{ ...CARD, left: 44, top: 276, width: 910, height: 370 }}>
            <div style={ab(30, 28, 160, 14, SK_D)} />
            <div style={ab(30, 52, 96, 8, SK)} />
            <div style={ab(640, 24, 240, 32, "#f1f0ec", 9)} />
            <div style={ab(643 + 80 * segU, 27, 76, 26, "#fff", 7, { boxShadow: "0 1px 3px rgba(0,0,0,.1)" })} />
            <svg style={{ position: "absolute", left: 0, top: 80 }} width={910} height={290} viewBox="0 0 910 290">
              <defs>
                <linearGradient id="cpn-ga" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#ff7a3d" stopOpacity={0.32} />
                  <stop offset="1" stopColor="#ff7a3d" stopOpacity={0} />
                </linearGradient>
              </defs>
              <g stroke="#efede8" strokeWidth={1}>
                {[40, 100, 160, 220].map((y) => (
                  <line key={y} x1={30} y1={y} x2={880} y2={y} />
                ))}
              </g>
              <path d={cpSmooth(CP_PTS_B, 1)} fill="none" stroke="#9aa6ff" strokeWidth={3} strokeDasharray="2 8" strokeLinecap="round" />
              <path d={`${dL} L${cpPx(CP_PTS.length - 1)} 270 L${cpPx(0)} 270 Z`} fill="url(#cpn-ga)" />
              <path d={dL} fill="none" stroke="#ff6a2c" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
              <circle cx={hx.toFixed(1)} cy={hy.toFixed(1)} r={8} fill="#fff" stroke="#ff6a2c" strokeWidth={4} />
            </svg>
          </div>
          {/* 环图 */}
          <div style={{ ...CARD, left: 978, top: 276, width: 466, height: 370 }}>
            <div style={ab(30, 28, 130, 14, SK_D)} />
            <svg style={{ position: "absolute", left: 30, top: 84 }} width={250} height={250} viewBox="0 0 250 250">
              <circle cx={125} cy={125} r={92} fill="none" stroke="#f1efea" strokeWidth={30} />
              {rings.map(([c, a, off]) => (
                <circle key={c} cx={125} cy={125} r={92} fill="none" stroke={c} strokeWidth={30} transform="rotate(-90 125 125)"
                  strokeDasharray={`${(a * CIRC).toFixed(1)} ${CIRC.toFixed(1)}`} strokeDashoffset={(-off * CIRC).toFixed(1)} />
              ))}
            </svg>
            {["#ff7a3d", "#6f7dff", "#2fc39a"].map((c, i) => (
              <div key={c}>
                <div style={ab(310, 124 + i * 56, 12, 12, c, 4)} />
                <div style={ab(332, 126 + i * 56, [86, 70, 96][i], 8, SK)} />
                <div style={ab(332, 142 + i * 56, 44, 10, SK_D)} />
              </div>
            ))}
          </div>
          {/* 列表 */}
          <div style={{ ...CARD, left: 44, top: 670, width: 910, height: 220 }}>
            <div style={ab(30, 26, 140, 12, SK_D)} />
            {pv.map((p0, i) => {
              const ry = 60 + i * 38;
              const p = p0 * (0.9 + 0.1 * cpSine((t - i * 0.6) / 5)) + (i === 1 ? 0.3 * cpSine((t - 8) / 9) : 0);
              return (
                <div key={i}>
                  <div style={ab(14, ry - 6, 882, 34, `rgba(255,122,61,${i === 1 ? (0.08 * hv).toFixed(3) : 0})`, 9)} />
                  <div style={ab(30, ry, 22, 22, av[i], 11)} />
                  <div style={ab(66, ry + 7, [210, 170, 240, 150][i], 8, SK)} />
                  <div style={ab(380, ry + 7, 120, 8, SK_L)} />
                  <div style={ab(560, ry + 6, 220, 10, "#f1efea", 5)} />
                  <div style={ab(560, ry + 6, 220 * Math.min(p, 1), 10, CP_KPI[i], 5)} />
                  <div style={ab(810, ry + 2, 62, 18, CP_KPI[i], 9, { opacity: 0.16 })} />
                </div>
              );
            })}
          </div>
          {/* 柱状 */}
          <div style={{ ...CARD, left: 978, top: 670, width: 466, height: 220 }}>
            <div style={ab(30, 26, 110, 12, SK_D)} />
            {bh.map((b, i) => {
              const hh = b * (1 + 0.04 * Math.sin(t * 0.7 + i));
              return <div key={i} style={ab(34 + i * 46, 176 - hh, 26, hh, i === 6 ? CP_ACC : "#e3e0f9", 0, { borderRadius: "6px 6px 3px 3px" })} />;
            })}
          </div>
        </div>
      </div>
      {/* 模拟有人在操作:光标 + 点击涟漪(只在占位骨架里演,真录屏不画) */}
      {rp > 0 && rp < 1 && (
        <div style={ab(0, 0, 60, 60, "transparent", 30, {
          border: `3px solid ${CP_ACC}`, boxSizing: "border-box", opacity: 1 - rp,
          transform: `translate(${cx - 30}px,${cy - 30}px) scale(${0.3 + 1.2 * cpCubicOut(rp)})`,
        })} />
      )}
      <svg viewBox="0 0 30 40" width={30} height={40}
        style={{ position: "absolute", left: 0, top: 0, transform: `translate(${cx - 3}px,${cy - 2}px) scale(${1 - 0.12 * press})` }}>
        <path d="M3 2 L3 31 L10.5 24 L15.5 36 L20.5 34 L15.5 22.5 L26 22.5 Z" fill="#111" stroke="#fff" strokeWidth={2.2} strokeLinejoin="round" />
      </svg>
    </>
  );
}

/** 点击后弹出的浮卡(前景层,视差最强);只在占位骨架里演 */
function CamPanPop({ ta }: { ta: number }) {
  const pin = cpCubicOut((ta - 13.9) / 0.55);
  const pout = cpSine((ta - 19.6) / 0.5);
  const pa = pin * (1 - pout);
  if (pa <= 0) return null;
  return (
    <div style={ab(0, 0, 340, 176, "rgba(255,255,255,.96)", 16, {
      boxShadow: "0 30px 70px rgba(20,15,5,.28),0 0 0 1px rgba(0,0,0,.05)", opacity: pa,
      transform: `translate(1190px,${470 + 22 * (1 - pin) - 10 * pout}px) scale(${0.94 + 0.06 * pin})`,
    })}>
      <div style={ab(22, 22, 38, 38, "linear-gradient(135deg,#ff8a4c,#ff5a36)", 10)} />
      <div style={ab(74, 26, 150, 12, SK_D)} />
      <div style={ab(74, 46, 96, 8, SK)} />
      <div style={ab(22, 84, 296, 8, SK_L)} />
      <div style={ab(22, 104, 240, 8, SK_L)} />
      <div style={ab(22, 128, 296, 10, "#f1efea", 5)} />
      <div style={ab(22, 128, 296 * cpCubicOut((ta - 14.2) / 3.6), 10, "linear-gradient(90deg,#ff8a4c,#ff5a36)", 5)} />
    </div>
  );
}

function CamPanPlate({ params, playToken }: EffectProps<CamPanParams>) {
  // 无底板:满屏录屏本身就是内容,没有给字垫的深色底可去,和垫底板画面相同
  usePlateBare();
  const ratio = useStageRatio();
  const V = ratio === "v";
  const { w: SW, h: SH } = useStageSize();
  const tp = params as CamPanParams & { __end?: number; __start?: number; __t?: number };
  const t = useCardElapsed(tp, playToken);
  const spd = usePlateSpeed(); // 动画速度:溶入/呼吸/淡出按它加快;镜头运动秒数(moveSec)是用户设的时长,不动
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const hasVideo = !!params.videoSrc;
  const Z = Math.max(1, params.zoom ?? 1.18);
  const moveSec = Math.max(0.5, params.moveSec ?? 8);
  const fo = params.fadeOut ?? 0.4;

  // ---- 整体透明度:0s 从 55% 溶入 0.18s;末 fadeOut 秒 sine 淡出(行内 opacity 盖掉编辑台末 0.3s 统一淡出)----
  let op = cpLerp(0.55, 1, cpCubicOut((t * spd) / 0.18));
  if (fo > 0) op *= 1 - cpSine(cpSeg(t, D - fo / spd, D));

  // ---- 镜头:sine 缓入缓出(先慢后快再慢)+ 两层呼吸 ----
  const e = cpSine(cpSeg(t, 0, moveSec));
  const b1 = Math.sin((t * spd * 2 * Math.PI) / 7.3);
  const b2 = Math.sin((t * spd * 2 * Math.PI) / 11.1 + 1.2);
  // 骨架按设计稿等比放进画面;焦点:骨架落在大折线图(原作),真录屏落在画面中心
  const k = Math.min(SW / CP_W, SH / CP_H);
  const offX = (SW - CP_W * k) / 2;
  const offY = (SH - CP_H * k) / 2;
  const fx = hasVideo ? SW / 2 : offX + 820 * k;
  const fy = hasVideo ? SH / 2 : offY + 460 * k;
  const over = hasVideo ? 1.02 : 1; // 真录屏铺满:留 2% 余量,呼吸晃动不露边
  let s = 1;
  let dx = 0;
  let dy = 0;
  let rx = 0;
  let rz = 0;
  const m = params.motion;
  if (m === "out") {
    s = Z - (Z - 1) * e;
    dx = -26 * (1 - e);
    dy = -14 * (1 - e);
  } else if (m === "drift-l" || m === "drift-r") {
    s = Z;
    const axis = V ? SH : SW;
    const room = ((Z * over - 1) * axis) / 2 - 6;
    const a = hasVideo ? Math.max(0, Math.min(0.035 * axis, room)) : 0.035 * axis;
    const d = (m === "drift-l" ? 1 : -1) * a * (1 - 2 * e);
    if (V) dy = d;
    else dx = d;
  } else if (m === "tilt") {
    s = Z * (1.04 + 0.14 * e);
    rx = 7 * e;
    rz = -6.5 * e;
    dx = -0.025 * SW * e;
    dy = 0.015 * SH * e;
  } else {
    s = 1 + (Z - 1) * e;
    dx = -26 * e;
    dy = -14 * e;
  }
  const sw = s * over + 0.0018 * b1;
  const camT = (sc: number, ddx: number, ddy: number) =>
    `translate(${fx + ddx}px,${fy + ddy}px) scale(${sc})${rx || rz ? ` rotateX(${rx}deg) rotateZ(${rz}deg)` : ""} translate(${-fx}px,${-fy}px)`;
  const worldT = camT(sw, dx + 3 * b2, dy + 2 * b1);
  // 景深视差:背景约 40%,前景约 135%
  const bgT = `translate(${-0.385 * dx + 1.2 * b2}px,${-0.43 * dy}px) scale(${1 + 0.4 * (s - 1)})`;
  const fgT = camT(1 + 1.36 * (s - 1) + 0.0024 * b1, 1.385 * dx + 4 * b2, 1.43 * dy + 2.6 * b1);
  // 屏幕反光慢扫
  const gx = cpLerp(-20, 120, e);

  // 「录屏里的活动」按原作 21.9s 故事线;卡更短就等比加快(最短按 12s 演完)
  const story = Number.isFinite(D) ? Math.max(D, 12) : CP_STORY;
  const ta = Math.max(0, t) * (CP_STORY / story);

  const light = params.theme === "light";
  const desk = light
    ? "radial-gradient(1200px 700px at 70% 30%, rgba(255,170,90,.18), transparent 60%),radial-gradient(900px 700px at 15% 85%, rgba(90,120,255,.12), transparent 60%),linear-gradient(160deg,#e7e5e0 0%,#d6d3cc 100%)"
    : "radial-gradient(1200px 700px at 70% 30%, rgba(255,170,90,.16), transparent 60%),radial-gradient(900px 700px at 15% 85%, rgba(90,120,255,.14), transparent 60%),linear-gradient(160deg,#17181d 0%,#0f1014 100%)";
  const fit: CSSProperties = { position: "absolute", left: offX, top: offY, width: CP_W, height: CP_H, transform: `scale(${k})`, transformOrigin: "0 0" };
  // 录屏窗大小 + 位置(面板通用的水平/垂直位置):整块镜头画面以画面中心缩放再平移;拖开只防整块出画
  const ws = Math.max(0.3, Math.min(1.2, (params.winSize ?? 100) / 100));
  const limX = Math.max(0, (SW * (1 + ws)) / 2 - 120);
  const limY = Math.max(0, (SH * (1 + ws)) / 2 - 120);
  const ox = Math.max(-limX, Math.min(limX, params.offsetX ?? 0));
  const oy = Math.max(-limY, Math.min(limY, params.offsetY ?? 0));
  const winT = `translate(${ox}px,${oy}px) scale(${ws})`;
  const layer: CSSProperties = { position: "absolute", inset: 0, transformOrigin: "0 0" };

  return (
    <div className="hud cpn" style={{ opacity: op, background: light ? "#dcd9d2" : "#0f1014" }}>
      <div style={{ position: "absolute", left: -60, top: -40, width: SW + 120, height: SH + 80, background: desk, transform: bgT }} />
      <div style={{ position: "absolute", inset: 0, transform: winT, transformOrigin: "50% 50%" }}>
      <div style={{ ...layer, transform: worldT, pointerEvents: "auto" }}>
        {hasVideo ? (
          <div style={{
            position: "absolute", inset: 0, overflow: "hidden", background: "#0b0d13",
            ...(m === "tilt" ? { borderRadius: 26, boxShadow: "0 40px 90px rgba(0,0,0,0.45)" } : {}),
          }}>
            <FxVideo src={params.videoSrc} tStart={params.__start ?? 0}
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          </div>
        ) : (
          <div style={fit}>
            <CamPanSkeleton ta={ta} />
          </div>
        )}
      </div>
      {!hasVideo && (
        <div style={{ ...layer, transform: fgT, pointerEvents: "none" }}>
          <div style={fit}>
            <CamPanPop ta={ta} />
          </div>
        </div>
      )}
      </div>
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", mixBlendMode: "screen",
        background: `linear-gradient(115deg, transparent ${gx - 18}%, rgba(255,255,255,.045) ${gx}%, transparent ${gx + 18}%)` }} />
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none",
        background: `radial-gradient(130% 110% at 55% 45%, transparent 55%, rgba(0,0,0,${light ? 0.22 : 0.42}) 100%)` }} />
    </div>
  );
}

function CamPan(props: EffectProps<CamPanParams>) {
  const emph = useEmph();
  return emph === "plate" ? <CamPanPlate {...props} /> : <CamPanClassic {...props} />;
}


export const camPanDef: EffectDef<CamPanParams> = {
  id: "cam-pan",
  /** 不吃「卡片大小」:全屏录屏运镜 */
  scalable: false,
  name: "CamPan",
  description: "全屏录屏运镜 · 慢推近/漂移/斜切环绕",
  tags: ["推近定格"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    videoSrc: "",
    motion: "in",
    zoom: 1.18,
    moveSec: 8,
    fadeOut: 0.4,
    winSize: 100,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    { key: "videoSrc", label: "录屏路径(/demo/xxx.mp4)", type: "text" },
    {
      key: "motion",
      label: "运镜方式",
      type: "select",
      options: [
        { label: "推近", value: "in" },
        { label: "拉远", value: "out" },
        { label: "左漂", value: "drift-l" },
        { label: "右漂", value: "drift-r" },
        { label: "斜切环绕", value: "tilt" },
      ],
    },
    { key: "zoom", label: "运镜幅度(放大倍数)", type: "range", min: 1.05, max: 1.6, step: 0.01, unit: "×" },
    { key: "fadeOut", label: "退场淡出(0=硬切)", type: "range", min: 0, max: 1.5, step: 0.05, unit: "s" },
    { key: "moveSec", label: "运镜时长", type: "range", min: 2, max: 20, step: 0.5, unit: "s" },
    { key: "winSize", label: "录屏窗大小(精修版生效)", type: "range", min: 30, max: 120, step: 1, unit: "%" },
  ],
  Component: CamPan,
};

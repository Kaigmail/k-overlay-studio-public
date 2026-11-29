import { useId } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { useEmph } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { stageSize, useStageRatio } from "../../stage";

export interface FrostScreenParams {
  theme: "dark" | "light";
  /** 玻璃底色:dark 黑玻璃 / light 白玻璃 */
  tone: "dark" | "light";
  /** 背景虚化程度(px) */
  blur: number;
  /** 玻璃底不透明度(0=只虚化不压色) */
  alpha: number;
  /** 顶部让开的高度(px):默认 48 = 章节条正身高度,毛玻璃的上沿正好压在它那道
      1px 底边线下面。填成 49+ 会在两者之间露出一条没虚化的原片,像一道亮线 */
  topSafe: number;
  /** 底部让开的高度(px):烧录字幕要露出来时填 */
  bottomSafe: number;
}

/**
 * 全屏毛玻璃:把整块画面(默认让开顶部进度条)虚化 + 压一层黑/白玻璃底。
 * 用途:讲某段内容时把 A-Roll / B-Roll 整个糊掉当背景板,前面的卡照常叠上去。
 *
 * ⚠️ 虚化是 backdrop-filter,吃的是"它下面那一层画面"。导出透明动效层时下面
 * 是透明的,没东西可虚化 —— 所以导出会自动退回"只有玻璃底、不虚化",并把
 * 底色加厚一档。要成片里真的糊,得在剪映给那一段的视频轨加模糊,这张卡负责
 * 上面那层玻璃色。
 */
function FrostScreenClassic({ params, playToken }: EffectProps<FrostScreenParams>) {
  const { tone, blur, alpha, topSafe, bottomSafe } = params;
  const entered = useEnter(playToken);

  return (
    <div
      data-fx-role="group" className={`hud frs frs--${tone} ${entered ? "is-in" : ""}`}
      style={{
        ["--frs-blur" as string]: `${blur}px`,
        ["--frs-a" as string]: alpha,
        ["--frs-top" as string]: `${topSafe}px`,
        ["--frs-bot" as string]: `${bottomSafe}px`,
      }}
    />
  );
}

/* ============================================================
   精修版:隔离 Opus 原作逐拍移植。
   玻璃底不是均匀黑:脸附近淡、四周深(径向渐变,中心按画幅算),再叠冷暖色调、
   低频霜斑、斜向光泽带、暗角、固定种子细颗粒、上沿内阴影 + 1px 高光线。
   进场 0.6s 缓出淡入 + 光泽带 1.6s 从左上扫进停住;待机光泽 40s 周期 ±60px 漂移、
   光泽 17s / 霜斑 23s 周期千分级呼吸。全部是 t 的纯函数,没有随机数。
   原作只是叠色(透明层没法虚化),这里把卡原来的 backdrop-filter 真虚化保留在同一层上:
   预览/编辑台里真糊 + 玻璃质感;导出透明层时下面没画面可虚化,照原卡退回不虚化、浓度加厚 0.18。
   无底板:这张卡整张就是底(去掉玻璃就什么都不剩),bare 和有底板画法一致。
   ============================================================ */
const fsClamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const fsEaseOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const fsEaseInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** 原作的平均浓度;卡的「玻璃底浓度」按它等比缩放整组渐变 */
const FS_BASE_A = 0.42;

/** 两种玻璃底色的配色:dark 照搬原作;light 是白玻璃版(底色换白,颗粒换深色,暗角换成白雾) */
const FS_TONE = {
  dark: { body: ["#07090c", "#07090c", "#05070a", "#030406"], vig: "#000", grain: "1", frostRGB: "0.85 0.9 1" },
  light: { body: ["#f8f7f4", "#f8f7f4", "#f3f2ee", "#eeede8"], vig: "#fff", grain: "0", frostRGB: "1 1 1" },
} as const;

function isExportingNow(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("export-mode") ||
    typeof (window as unknown as { __startExport?: unknown }).__startExport === "function";
}

function FrostScreenPlate({ params, playToken }: EffectProps<FrostScreenParams>) {
  const uid = useId().replace(/:/g, "");
  const tCard = useCardElapsed(params as FrostScreenParams & { __start?: number; __t?: number }, playToken);
  const spd = usePlateSpeed(); // 动画速度:无卡点,进场/扫光/漂移从卡片起点按倍速走
  const t = tCard * spd;
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const { w: SW, h: SH } = stageSize(ratio);
  const tone = params.tone === "light" ? "light" : "dark";
  const pal = FS_TONE[tone];
  const top = Math.max(0, Number(params.topSafe) || 0);
  const bot = Math.max(0, Number(params.bottomSafe) || 0);
  const W = SW;
  const H = Math.max(1, SH - top - bot);
  const exporting = isExportingNow();
  const blur = Math.max(0, Number(params.blur) || 0);
  // 导出时没东西可虚化:照原卡把浓度加厚一档
  const alpha = fsClamp((Number(params.alpha) || 0) + (exporting ? 0.18 : 0), 0, 0.98);
  const k = alpha / FS_BASE_A; // 底色整组缩放
  const tex = Math.min(1, k); // 质感层跟着浓度走:浓度 0 = 只虚化不压色
  const op = (v: number) => fsClamp(v * k, 0, 0.99).toFixed(4);

  // 「脸附近」的中心按画幅算:横版人脸在中间偏上,竖版人在中下
  const faceY = (vertical ? 0.47 : 0.415) * SH - top;
  const vigY = (vertical ? 0.52 : 0.48) * SH - top;
  const R = 1150 * (Math.max(SW, SH) / 1920);
  const RV = 1100 * (Math.max(SW, SH) / 1920);
  const sx = SW / 1920; // 光泽带的横向行程跟画幅宽走

  // —— renderAt(t) 逐拍搬 ——
  const a = fsEaseOutCubic(fsClamp(t / 0.6, 0, 1)); // 进场 0.6s 淡入
  const sweepP = fsClamp((t - 0.1) / 1.6, 0, 1);
  const sweep = fsEaseInOut(sweepP);
  const baseX = (-700 + sweep * 1500) * sx; // 停在 x≈800 一带
  const drift = Math.sin((t * Math.PI * 2) / 40) * 60 * sx; // ±60px / 40s
  const x = baseX + drift * sweep;
  const flare = Math.sin(sweepP * Math.PI);
  const breathe = 0.004 * Math.sin((t * Math.PI * 2) / 17);
  const sheenOp = (0.035 + 0.05 * flare + breathe) * tex;
  const frostOp = (0.05 + 0.006 * Math.sin((t * Math.PI * 2) / 23 + 1)) * tex;

  const id = (n: string) => `frs-${n}-${uid}`;
  const layer = { position: "absolute", inset: 0, display: "block" } as const;

  return (
    <div
      data-fx-role="group"
      className="hud"
      style={{
        position: "absolute", left: 0, right: 0, top, bottom: bot, zIndex: 0, pointerEvents: "none",
        opacity: Number.isFinite(a) ? a : 1,
        backdropFilter: exporting || blur <= 0 ? "none" : `blur(${blur}px) saturate(1.05)`,
        WebkitBackdropFilter: exporting || blur <= 0 ? "none" : `blur(${blur}px) saturate(1.05)`,
      }}
    >
      {/* 静态层:底色、色调、暗角、颗粒、内阴影、高光线(不随时间变,不重画) */}
      <svg style={layer} width={W} height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <defs>
          <radialGradient id={id("body")} cx={W / 2} cy={faceY} r={R} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={pal.body[0]} stopOpacity={op(0.34)} />
            <stop offset="0.45" stopColor={pal.body[1]} stopOpacity={op(0.4)} />
            <stop offset="0.8" stopColor={pal.body[2]} stopOpacity={op(0.5)} />
            <stop offset="1" stopColor={pal.body[3]} stopOpacity={op(0.62)} />
          </radialGradient>
          <linearGradient id={id("tint")} x1="0" y1="0" x2={W} y2={H} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#9fb4c8" stopOpacity={0.045 * tex} />
            <stop offset="0.5" stopColor="#9fb4c8" stopOpacity="0" />
            <stop offset="1" stopColor="#000000" stopOpacity={0.08 * tex} />
          </linearGradient>
          <filter id={id("grain")} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={7} stitchTiles="stitch" />
            <feColorMatrix type="matrix" values={`0 0 0 0 ${pal.grain}  0 0 0 0 ${pal.grain}  0 0 0 0 ${pal.grain}  0 0 0 0 0`} />
            <feComponentTransfer>
              <feFuncA type="table" tableValues="0 0 0 0.6 1" />
            </feComponentTransfer>
          </filter>
          <radialGradient id={id("vig")} cx={W / 2} cy={vigY} r={RV} gradientUnits="userSpaceOnUse">
            <stop offset="0.55" stopColor={pal.vig} stopOpacity="0" />
            <stop offset="1" stopColor={pal.vig} stopOpacity={0.32 * tex} />
          </radialGradient>
          <linearGradient id={id("topShade")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#000" stopOpacity={0.22 * tex} />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={id("edge")} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.04" />
            <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.16" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        <rect width={W} height={H} fill={`url(#${id("body")})`} />
        <rect width={W} height={H} fill={`url(#${id("tint")})`} />
        <rect width={W} height={H} fill={`url(#${id("vig")})`} />
        <rect width={W} height={H} filter={`url(#${id("grain")})`} opacity={0.045 * tex} />
        <rect width={W} height={Math.min(26, H)} fill={`url(#${id("topShade")})`} />
        <rect width={W} height={1} fill={`url(#${id("edge")})`} />
      </svg>
      {/* 霜斑:低频起伏,只改外层 opacity 做 23s 呼吸 */}
      <svg style={{ ...layer, opacity: frostOp }} width={W} height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <defs>
          <filter id={id("frost")} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.006 0.009" numOctaves={3} seed={3} />
            <feColorMatrix type="matrix" values={`0 0 0 0 ${pal.frostRGB.split(" ")[0]}  0 0 0 0 ${pal.frostRGB.split(" ")[1]}  0 0 0 0 ${pal.frostRGB.split(" ")[2]}  1.4 0 0 0 -0.55`} />
          </filter>
        </defs>
        <rect width={W} height={H} filter={`url(#${id("frost")})`} />
      </svg>
      {/* 光泽带:x 逐帧驱动(进场扫入 + 40s 漂移) */}
      <svg style={{ ...layer, opacity: sheenOp }} width={W} height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id={id("sheen")} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="900" y2="520"
            gradientTransform={`translate(${x.toFixed(2)},-120)`}>
            <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="0.42" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#eaf2ff" stopOpacity="1" />
            <stop offset="0.58" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width={W} height={H} fill={`url(#${id("sheen")})`} />
      </svg>
    </div>
  );
}

function FrostScreen(props: EffectProps<FrostScreenParams>) {
  return useEmph() === "plate" ? <FrostScreenPlate {...props} /> : <FrostScreenClassic {...props} />;
}

export const frostScreenDef: EffectDef<FrostScreenParams> = {
  id: "frost-screen",
  /** 不吃「卡片大小」:全屏毛玻璃 */
  scalable: false,
  movable: false,
  name: "FrostScreen",
  description: "全屏毛玻璃 · 整块画面虚化+黑/白玻璃底,让开顶部进度条",
  tags: ["玻璃虚化"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    tone: "dark",
    blur: 18,
    alpha: 0.42,
    topSafe: 48,
    bottomSafe: 0,
  },
  controls: [
    {
      key: "tone",
      label: "玻璃底色",
      type: "select",
      options: [
        { label: "黑玻璃", value: "dark" },
        { label: "白玻璃", value: "light" },
      ],
    },
    // blur 不进面板:hud.css「毛玻璃模糊总关」把卡内虚化全关了(导出背景透明,糊不进成片),拖了没效果;参数保留兼容旧工程
    { key: "alpha", label: "玻璃底浓度", type: "range", min: 0, max: 0.95, step: 0.01, unit: "" },
    { key: "topSafe", label: "顶部让开(章节条 48px)", type: "range", min: 0, max: 200, step: 1, unit: "px" },
    { key: "bottomSafe", label: "底部让开(字幕)", type: "range", min: 0, max: 300, step: 4, unit: "px" },
  ],
  Component: FrostScreen,
};

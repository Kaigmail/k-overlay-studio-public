import type { EffectDef, EffectProps } from "../types";
import { FxVideo } from "./MediaImg";
import { useStageRatio } from "../../stage";
import { pipShrinkClock, pipShrinkGeom, pipShrinkGeomRefined, pipShrinkTimes, pipShrinkWin } from "./libraryCamGeom";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { ACCENT_OPTIONS, ACCENT_VAR, THEME_OPTIONS } from "./accent";
import { useStageSize } from "../../stage";
import { useEmph, usePlateBare } from "../styles/emph";

export interface PipShrinkParams {
  theme: "dark" | "light";
  /** 全屏底色:跟随主题色 / 米色 / 雾白 / 暗色 */
  bg: "theme" | "cream" | "mist" | "dark";
  /** 跟随强调色的背景深浅:0 深底,100 浅底;不影响固定底色 */
  bgLightness?: number;
  /** 口播缩到哪一侧(另一侧留白,自己叠动效卡) */
  side?: "left" | "right";
  /** 口播视频(H264):填了就把缩窗运镜直接烤进导出 */
  camSrc?: string;
  accent: string;
  showRing: boolean;
  /** 缩窗用时 */
  shrinkMs: number;
  /** 结尾反向放大回满屏 */
  expandOut: boolean;
  /** 口播窗落位微调 / 尺寸 / 圆角 */
  camX?: number;
  camY?: number;
  camW?: number;
  camH?: number;
  /** 小窗整体大小(%) */
  camSize?: number;
  radius?: number;
  /** 人物在窗里的水平取景(object-position %) */
  focusX: number;
}

/** 导出模式下视频不自动播,由导出脚本逐帧 seek */
const IS_EXPORT =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("export") === "1";

/**
 * 画中画缩窗:满屏口播一路缩成侧边竖长圆角窗,另一侧留白给别的卡。
 * 几何按时间轴逐帧计算(不靠 CSS 过渡),预览和导出同一时间点画面一致。
 */
function PipShrinkClassic({ params, playToken }: EffectProps<PipShrinkParams>) {
  const p = params as PipShrinkParams & { __t?: number; __start?: number; __end?: number };
  const ratio = useStageRatio();
  const selfElapsed = useCardElapsed(p, playToken);
  // 在时间轴上:和预览底层视频走同一个 pipShrinkClock;效果库单卡预览没有终点,不放大回去
  const timed = typeof p.__t === "number" && typeof p.__end === "number";
  const { elapsed, remaining } = timed
    ? pipShrinkClock(p.__t as number, p.__start ?? 0, p.__end as number)
    : { elapsed: selfElapsed, remaining: Infinity };
  const g = pipShrinkGeom(p, ratio, elapsed, remaining);

  return (
    <div
      className="hud pips"
      data-bg={p.bg}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[p.accent],
        ["--pips-theme-base" as string]: `hsl(0 0% ${12 + Math.min(100, Math.max(0, Number(p.bgLightness) || 0)) * 0.82}%)`,
      }}
    >
      <div className="pips-bg" />

      {/* 口播烤入导出:几何逐帧算,和预览底层视频同一份 pipShrinkGeom */}
      {IS_EXPORT && p.camSrc && (
        <FxVideo
          className="pips-cam"
          src={p.camSrc}
          tStart={0}
          style={{
            left: g.x,
            top: g.y,
            width: g.w,
            height: g.h,
            borderRadius: g.r,
            objectPosition: `${p.focusX}% 50%`,
          }}
        />
      )}

      {/* 口播落位框:成片时口播画面对齐这里(已烤入则不显示) */}
      {p.showRing && !p.camSrc && (
        <div
          className="pips-ring"
          style={{ left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r }}
        />
      )}
      <PipDragGrip p={p} />
    </div>
  );
}

/** 画布拖拽抓手:盖在小窗最终落位上,拖它改 camX/camY(卡本身其余层都不接鼠标);导出不画 */
function PipDragGrip({ p }: { p: PipShrinkParams }) {
  const ratio = useStageRatio();
  if (IS_EXPORT) return null;
  const W = pipShrinkWin(p, ratio);
  return (
    <div
      data-drag-x="camX"
      data-drag-y="camY"
      style={{ position: "absolute", left: W.x, top: W.y, width: W.w, height: W.h, borderRadius: W.r, zIndex: 8, pointerEvents: "auto", cursor: "move" }}
    />
  );
}

const psClamp = (v: number) => Math.min(1, Math.max(0, v));
// 进度先比端点:b 是 Infinity(没有结束时间)时不会算出 NaN
const psSeg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));

/**
 * 精修版(隔离 Opus 原作移植):口播几何走 pipShrinkGeomRefined(画布预览同一个函数);
 * 卡里画窗外投影、内描白边(强度跟「缩小程度」挂钩,满屏时为 0)、离窗 9px 的强调色细环
 * (到位时从左上顺时针画满 → 闭合一圈柔光外扩 → 极轻呼吸 → 放大前淡掉)。
 */
function PipShrinkPlate({ params, playToken }: EffectProps<PipShrinkParams>) {
  // 无底板:没有垫字的深色底;去掉的是窗外那圈压暗周围的深色投影,细环和内描边保留
  const bare = usePlateBare();
  const p = params as PipShrinkParams & { __start?: number; __end?: number; __t?: number };
  const ratio = useStageRatio();
  const { w: SW, h: SH } = useStageSize();
  const t = useCardElapsed(p, playToken);
  const spd = usePlateSpeed(); // 动画速度:缩窗时刻(几何)不动,只加快细环这些动作
  const D = typeof p.__end === "number" ? Math.max(0, p.__end - (p.__start ?? 0)) : Infinity;
  const g = pipShrinkGeomRefined(p, ratio, t, D);
  const W = pipShrinkWin(p, ratio);
  const { ts, exp0 } = pipShrinkTimes(p, D);
  const acc = ACCENT_VAR[p.accent] ?? ACCENT_VAR.blue;

  // 「小窗程度」0~1:驱动投影与内描高光
  const small = psClamp((SW - g.w) / Math.max(1, SW - W.w));
  // 细环:缩窗收尾前 0.03s 起笔,0.42s 三次缓出画满;放大前 0.26s 起 0.22s 淡掉
  const d0 = ts - 0.03 / spd;
  const draw = 1 - Math.pow(1 - psSeg(t, d0, d0 + 0.42 / spd), 3);
  const fade = 1 - psSeg(t, exp0 - 0.26 / spd, exp0 - 0.04 / spd);
  const on = p.showRing !== false && t >= d0 && t < exp0 ? 1 : 0;
  // 闭合瞬间一圈柔光外扩,之后极轻脉动
  const f0 = ts + 0.39 / spd;
  const flash = psSeg(t, f0, f0 + 0.5 / spd);
  const fl = flash > 0 && flash < 1 ? (1 - flash) * 0.45 : 0;
  const pulse = t > f0 ? 0.1 + 0.06 * Math.sin((t - f0) * spd * Math.PI * 1.4) : 0;
  const rect = (pad: number) => ({
    x: g.x - pad, y: g.y - pad, width: g.w + pad * 2, height: g.h + pad * 2, rx: g.r + pad, ry: g.r + pad,
  });

  return (
    <div
      className="hud pips"
      data-bg={p.bg}
      style={{
        ["--hud-acc" as string]: acc,
        ["--pips-theme-base" as string]: `hsl(0 0% ${12 + Math.min(100, Math.max(0, Number(p.bgLightness) || 0)) * 0.82}%)`,
      }}
    >
      <div className="pips-bg" />

      {/* 口播烤入导出:同一条运镜曲线(预览里由画布的真口播走这条线) */}
      {IS_EXPORT && p.camSrc && (
        <FxVideo
          src={p.camSrc}
          tStart={0}
          style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r, objectFit: "cover", objectPosition: `${p.focusX}% 50%`, zIndex: 6, pointerEvents: "none" }}
        />
      )}

      {/* 窗外投影 + 内描白边:z 7 压在画布的口播小窗之上(外投影不画进窗内) */}
      <div
        style={{
          position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r, zIndex: 7, pointerEvents: "none",
          boxShadow: [
            bare ? "" : `0 ${(34 * small).toFixed(1)}px ${(80 * small).toFixed(1)}px rgba(0,0,0,${(0.42 * small).toFixed(3)}), 0 ${(6 * small).toFixed(1)}px ${(16 * small).toFixed(1)}px rgba(0,0,0,${(0.25 * small).toFixed(3)})`,
            `inset 0 0 0 1.5px rgba(255,255,255,${(0.22 * small).toFixed(3)})`,
          ].filter(Boolean).join(", "),
        }}
      />

      {/* 强调色细环 */}
      <svg
        viewBox={`0 0 ${SW} ${SH}`}
        style={{ position: "absolute", left: 0, top: 0, width: SW, height: SH, overflow: "visible", zIndex: 7, pointerEvents: "none" }}
      >
        <rect
          {...rect(9)}
          fill="none"
          style={{ stroke: acc }}
          strokeWidth={4}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={`${draw} 1.001`}
          strokeDashoffset={0}
          opacity={(on * fade * (draw > 0 ? 1 : 0)).toFixed(3)}
        />
        <rect
          {...rect(9 + flash * 14)}
          fill="none"
          style={{ stroke: acc }}
          strokeWidth={(10 - flash * 6).toFixed(2)}
          pathLength={1}
          opacity={(on * fade * (fl + pulse)).toFixed(3)}
        />
      </svg>
      <PipDragGrip p={p} />
    </div>
  );
}

function PipShrink(props: EffectProps<PipShrinkParams>) {
  const emph = useEmph();
  return emph === "plate" ? <PipShrinkPlate {...props} /> : <PipShrinkClassic {...props} />;
}

export const pipShrinkDef: EffectDef<PipShrinkParams> = {
  id: "pip-shrink",
  name: "PipShrink",
  description: "画中画缩窗运镜 · 满屏口播缩成侧边竖长圆角窗,另一侧留白叠内容",
  tags: ["取景重构"],
  selfPosition: true,
  vTier: "full",

  /* 满屏布局卡:口播窗几何要和预览底层视频严格对齐,不吃整卡缩放 */
  scalable: false,
  movable: false,
  defaults: {
    theme: "dark",
    bg: "dark",
    side: "left",
    camSrc: "",
    accent: "blue",
    showRing: true,
    shrinkMs: 650,
    expandOut: true,
    camSize: 100,
    camX: 0,
    camY: 0,
    camW: 590,
    camH: 956,
    radius: 38,
    focusX: 50,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "bg",
      label: "底色",
      type: "select",
      options: [
        { label: "跟随主题色(随统一强调色切换)", value: "theme" },
        { label: "米色", value: "cream" },
        { label: "雾白", value: "mist" },
        { label: "暗色", value: "dark" },
      ],
    },
    { key: "bgLightness", label: "主题背景深浅(0 深 / 100 浅)", type: "range", min: 0, max: 100, step: 1 },
    {
      key: "side",
      label: "口播缩到哪侧",
      type: "select",
      options: [
        { label: "左侧(右侧留白)", value: "left" },
        { label: "右侧(左侧留白)", value: "right" },
      ],
    },
    { key: "camSrc", label: "口播视频(烤进导出)", type: "text" },
    { key: "shrinkMs", label: "缩窗快慢", type: "range", min: 250, max: 2000, step: 50, unit: "ms" },
    { key: "expandOut", label: "结尾放大回满屏", type: "toggle" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    { key: "showRing", label: "显示口播落位框", type: "toggle" },
    { key: "camW", label: "小窗宽", type: "range", min: 300, max: 1000, step: 10, unit: "px" },
    { key: "camH", label: "小窗高", type: "range", min: 300, max: 1080, step: 10, unit: "px" },
    { key: "camSize", label: "小窗大小", type: "range", min: 50, max: 180, step: 1, unit: "%" },
    { key: "camX", label: "小窗水平移动(画布里也能直接拖)", type: "range", min: -1400, max: 1400, step: 1, unit: "px" },
    { key: "camY", label: "小窗垂直移动", type: "range", min: -800, max: 800, step: 1, unit: "px" },
    { key: "radius", label: "小窗圆角", type: "range", min: 0, max: 120, step: 2, unit: "px" },
    { key: "focusX", label: "人物水平取景", type: "range", min: 0, max: 100, step: 1, unit: "%" },
  ],
  Component: PipShrink,
};

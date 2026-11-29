import type { EffectDef, EffectProps } from "../types";
import { useId } from "react";
import { camFrameGeom, camFrameGeomAt, camFrameGeomRefined, camFrameTimes, pipShrinkClock } from "./libraryCamGeom";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useStageSize } from "../../stage";
import { useEnter } from "../useAnimation";
import { FxVideo } from "./MediaImg";
import { ACCENT_OPTIONS, ACCENT_VAR } from "./accent";

export interface CamFrameParams {
  theme: "dark" | "light";
  /** 取景形状:circle 圆 · portrait 3:4 竖框 · square 圆角方 */
  shape: "circle" | "portrait" | "square";
  /** 落位:画面左侧 / 右侧 / 底部居中(人缩成小圆沉到下方)/ 右下角 / 左下角 */
  side: "left" | "right" | "bottom" | "bottom-right" | "bottom-left";
  /** 框宽(px),高度按形状自动算 */
  size: number;
  /** 落位微调 */
  camDX: number;
  camDY: number;
  /** 描边:框边一圈强调色 */
  ring: boolean;
  /** 结尾从框放大回满屏(关掉 = 卡片结束时直接切回)。默认关:老编排保持原样 */
  expandOut?: boolean;
  /** 口播视频(H264):填了就烤进导出;预览走 PIP 用导入的那条 */
  camSrc?: string;
  accent: string;
  __start?: number;
}

const IS_EXPORT =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("export") === "1";

/**
 * 取景框几何:预览的 PIP 和导出烤入的视频共用这一份计算,
 * 两边永远对得上(改一处就够,不会出现"预览是圆的导出是方的")。
 */

/**
 * 人物取景框:把整块 A-Roll 收成一个圆 / 3:4 竖框 / 圆角方,挪到画面左边或右边,
 * 另一半空出来给内容卡。讲"流程/清单/结构"这种需要大块版面的段落时用。
 *
 * 预览走 PIP(直接搬你导入的那条口播,所见即所得);导出时如果填了「口播视频」
 * 就把画面烤进透明层——那一段在剪映里要把原始口播轨盖掉,否则会看到两层人。
 */
function CamFrameClassic({ params, playToken }: EffectProps<CamFrameParams>) {
  const { ring, camSrc, accent } = params;
  const entered = useEnter(playToken);
  const ratio = useStageRatio();
  const g = camFrameGeom(params, ratio);
  // 打开 expandOut 且在时间轴上(预览/导出都会注入 __t/__end):逐帧算,开头收进框、结尾放大回满屏。
  // 没打开就走原来的 CSS 进场 + 结束硬切,老片子重新导出不变样
  const p = params as CamFrameParams & { __t?: number; __start?: number; __end?: number };
  const timed = p.expandOut === true && typeof p.__t === "number" && typeof p.__end === "number";
  const clock = timed ? pipShrinkClock(p.__t as number, p.__start ?? 0, p.__end as number) : null;
  const a = clock ? camFrameGeomAt(p, ratio, clock.elapsed, clock.remaining) : null;
  const box = (b: { x: number; y: number; w: number; h: number; r: number }) => ({
    left: b.x,
    top: b.y,
    width: b.w,
    height: b.h,
    borderRadius: b.r,
  });

  return (
    <div
      className={`hud cfr ${entered ? "is-in" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ["--cfr-x" as string]: `${g.x}px`,
        ["--cfr-y" as string]: `${g.y}px`,
        ["--cfr-w" as string]: `${g.w}px`,
        ["--cfr-h" as string]: `${g.h}px`,
        ["--cfr-r" as string]: `${g.r}px`,
      }}
    >
      {/* 烤入导出:满屏起步 → 收进取景框,和预览的 PIP 走同一份几何 */}
      {IS_EXPORT && camSrc && (
        <FxVideo className="cfr-cam" src={camSrc} tStart={0} style={a ? { ...box(a), animation: "none" } : undefined} />
      )}
      {ring && (
        <div
          className="cfr-ring"
          // 逐帧时:描边贴着口播框走,收进框后才亮、放大回去前先淡掉
          style={a ? { ...box(a), opacity: Math.max(0, (a.k - 0.7) / 0.3), transform: "none", transition: "none" } : undefined}
        />
      )}
      {/*
        编辑台拖拽命中层：预览里的真人画面是 Canvas 的兄弟节点，并不在这张卡的 DOM
        里面，所以不能直接从 video 把事件冒泡给 CardShell。用同一组 --cfr-* 几何盖一层
        透明热区，拖动时让 CardShell 把位移写回 camDX / camDY；导出不需要这层。
      */}
      {!IS_EXPORT && (
        <div
          className="cfr-drag-handle"
          data-drag-x="camDX"
          data-drag-y="camDY"
          title="拖拽人物窗口"
          aria-label="拖拽人物窗口"
        />
      )}
    </div>
  );
}


/* ============ 精修版(醒目开垫底板 / 新动效·无底板时走) ============ */

const cfSeg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const cfSm = (t: number, a: number, b: number) => { const k = cfSeg(t, a, b); return k * k * (3 - 2 * k); };
const cfExpo = (k: number) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k));

/** 圆角矩形描边路径:从 12 点(上边中点)起顺时针一圈;r 到半边长时就是正圆 */
function rrPath(x: number, y: number, w: number, h: number, r: number) {
  const R = Math.max(0, Math.min(r, w / 2, h / 2));
  return `M${x + w / 2} ${y}H${x + w - R}A${R} ${R} 0 0 1 ${x + w} ${y + R}V${y + h - R}A${R} ${R} 0 0 1 ${x + w - R} ${y + h}H${x + R}A${R} ${R} 0 0 1 ${x} ${y + h - R}V${y + R}A${R} ${R} 0 0 1 ${x + R} ${y}Z`;
}
/** 圆角矩形周长上第 f 圈(0=12 点,顺时针)的点:小亮点绕框公转用 */
function rrPoint(x: number, y: number, w: number, h: number, r: number, f: number) {
  const R = Math.max(0, Math.min(r, w / 2, h / 2));
  const sx = w - 2 * R, sy = h - 2 * R, arc = (Math.PI / 2) * R;
  const segs: Array<[number, (u: number) => [number, number]]> = [
    [sx / 2, (u) => [x + w / 2 + u, y]],
    [arc, (u) => { const a = -Math.PI / 2 + u / Math.max(R, 1e-6); return [x + w - R + R * Math.cos(a), y + R + R * Math.sin(a)]; }],
    [sy, (u) => [x + w, y + R + u]],
    [arc, (u) => { const a = u / Math.max(R, 1e-6); return [x + w - R + R * Math.cos(a), y + h - R + R * Math.sin(a)]; }],
    [sx, (u) => [x + w - R - u, y + h]],
    [arc, (u) => { const a = Math.PI / 2 + u / Math.max(R, 1e-6); return [x + R + R * Math.cos(a), y + h - R + R * Math.sin(a)]; }],
    [sy, (u) => [x, y + h - R - u]],
    [arc, (u) => { const a = Math.PI + u / Math.max(R, 1e-6); return [x + R + R * Math.cos(a), y + R + R * Math.sin(a)]; }],
    [sx / 2, (u) => [x + R + u, y]],
  ];
  const total = segs.reduce((s, [l]) => s + l, 0);
  let d = (((f % 1) + 1) % 1) * total;
  for (const [l, fn] of segs) {
    if (d <= l) return fn(d);
    d -= l;
  }
  return [x + w / 2, y] as [number, number];
}

/**
 * 精修版:原作逐拍 —— 口播从满屏收进框(轻回弹)→ 描边从 12 点顺时针画满、闪一次 →
 * 外圈细线慢半拍外扩、小亮点绕圈,窗 ±3px 漂浮 ±0.6% 呼吸 → 回满屏前阴影和描边先淡、再放开。
 * 口播几何在 camGeom.ts 的 camFrameGeomRefined,画布预览和这里烤入导出共用。
 */
function CamFramePlate({ params, playToken }: EffectProps<CamFrameParams>) {
  // 无底板:去掉窗下面的深色投影(只留 1px 亮边);描边、光晕、亮点是内容,保留
  const bare = usePlateBare();
  const p = params as CamFrameParams & { __start?: number; __end?: number; __t?: number };
  const ratio = useStageRatio();
  const { w: SW, h: SH } = useStageSize();
  const uid = useId().replace(/:/g, "");
  const t = useCardElapsed(p, playToken);
  const spd = usePlateSpeed(); // 动画速度:收窗/放大的几何时刻不动,只加快描边、光晕、亮点这些动作
  const D = typeof p.__end === "number" ? Math.max(0, p.__end - (p.__start ?? 0)) : Infinity;
  const g = camFrameGeomRefined(p, ratio, t, D);
  const B = camFrameGeom(p, ratio);
  const { in0, in1, out0, end } = camFrameTimes(p, D);
  const acc = ACCENT_VAR[p.accent] ?? ACCENT_VAR.blue;

  // 阴影:离开满屏后出现,让窗浮起来;回满屏时先收
  const lift = cfSm(t, in0 + 0.2, in1) * (1 - cfSm(t, out0 + 0.1, end - 0.1));
  // 描边:到位后从 12 点顺时针画满并亮起;回满屏前先淡掉
  const draw = cfExpo(cfSeg(t, in1 - 0.05 / spd, in1 + 0.5 / spd));
  const out = 1 - cfSm(t, out0 - 0.28 / spd, out0 + 0.02 / spd);
  const flash = cfSm(t, in1 + 0.35 / spd, in1 + 0.5 / spd) * (1 - cfSm(t, in1 + 0.5 / spd, in1 + 1.0 / spd));
  const th = Math.max(0, t - in1) * spd;
  const pulse = 0.5 + 0.5 * Math.sin(th * 2.4);
  const mainOp = draw > 0 ? Math.min(1, 0.25 + draw) * out : 0;
  const haloOp = (0.25 + 0.55 * flash + 0.12 * pulse) * draw * out;
  // 外圈细线比主描边慢半拍,轻轻外扩到位;小亮点沿外圈慢慢公转
  const o = cfSm(t, in1 + 0.25 / spd, in1 + 0.9 / spd) * out;
  const op = 20 + 10 * (1 - o);
  const ring = (pad: number) => rrPath(g.x - pad, g.y - pad, g.w + pad * 2, g.h + pad * 2, g.r + pad);
  const [dx, dy] = rrPoint(g.x - op, g.y - op, g.w + op * 2, g.h + op * 2, g.r + op, (0.9 * Math.max(0, (t - in1) * spd - 0.4)) / (Math.PI * 2));

  return (
    <div
      className="hud"
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        opacity: 1,
        ["--hud-acc" as string]: acc,
        ["--cfr-x" as string]: `${B.x}px`,
        ["--cfr-y" as string]: `${B.y}px`,
        ["--cfr-w" as string]: `${B.w}px`,
        ["--cfr-h" as string]: `${B.h}px`,
        ["--cfr-r" as string]: `${B.r}px`,
      }}
    >
      {/* 口播烤入导出:同一条运镜曲线(预览里由画布的真口播走这条线) */}
      {IS_EXPORT && p.camSrc && (
        <FxVideo
          src={p.camSrc}
          tStart={0}
          style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r, objectFit: "cover", objectPosition: "50% 42%", zIndex: 6, pointerEvents: "none" }}
        />
      )}
      {/* 窗投影 + 1px 亮边:z 7 压在画布的口播小窗之上(外投影不画进框内) */}
      {lift > 0.001 && (
        <div
          style={{
            position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r, zIndex: 7, pointerEvents: "none",
            boxShadow: `${bare ? "" : `0 ${(24 * lift).toFixed(1)}px ${(60 * lift).toFixed(1)}px rgba(0,0,0,${(0.35 * lift).toFixed(3)}), `}0 0 0 ${lift.toFixed(2)}px rgba(255,255,255,${(0.18 * lift).toFixed(3)})`,
          }}
        />
      )}
      {p.ring && (
        <svg viewBox={`0 0 ${SW} ${SH}`} style={{ position: "absolute", left: 0, top: 0, width: SW, height: SH, overflow: "visible", zIndex: 7, pointerEvents: "none" }}>
          <defs>
            <filter id={`cfglow${uid}`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7" /></filter>
          </defs>
          <path d={ring(7)} fill="none" style={{ stroke: acc }} strokeWidth={10} filter={`url(#cfglow${uid})`} pathLength={1000} strokeDasharray="1000 1000" strokeDashoffset={(1000 * (1 - draw)).toFixed(2)} opacity={haloOp.toFixed(3)} />
          <path d={ring(7)} fill="none" style={{ stroke: acc }} strokeWidth={4} strokeLinecap="round" pathLength={1000} strokeDasharray="1000 1000" strokeDashoffset={(1000 * (1 - draw)).toFixed(2)} opacity={mainOp.toFixed(3)} />
          <path d={ring(op)} fill="none" style={{ stroke: `color-mix(in srgb, ${acc} 55%, white)` }} strokeWidth={1.5} opacity={(0.45 * o).toFixed(3)} />
          <circle cx={dx.toFixed(2)} cy={dy.toFixed(2)} r={6} style={{ fill: `color-mix(in srgb, ${acc} 12%, white)` }} opacity={(0.95 * o).toFixed(3)} />
        </svg>
      )}
      {!IS_EXPORT && (
        <div className="cfr-drag-handle" data-drag-x="camDX" data-drag-y="camDY" title="拖拽人物窗口" aria-label="拖拽人物窗口" />
      )}
    </div>
  );
}

function CamFrame(props: EffectProps<CamFrameParams>) {
  const emph = useEmph();
  return emph === "plate" ? <CamFramePlate {...props} /> : <CamFrameClassic {...props} />;
}

export const camFrameDef: EffectDef<CamFrameParams> = {
  id: "cam-frame",
  /** 不吃「卡片大小」:取景框自带「框宽」 */
  scalable: false,
  movable: false,
  name: "CamFrame",
  description: "人物取景框 · A-Roll 收成圆/3:4竖框/圆角方并挪到一侧,另一半留给内容",
  tags: ["取景重构"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    shape: "circle",
    side: "left",
    size: 520,
    camDX: 0,
    camDY: 0,
    ring: true,
    expandOut: false,
    camSrc: "",
    accent: "blue",
  },
  controls: [
    {
      key: "shape",
      label: "取景形状",
      type: "select",
      options: [
        { label: "圆", value: "circle" },
        { label: "3:4 竖框(人物)", value: "portrait" },
        { label: "圆角方", value: "square" },
      ],
    },
    {
      key: "side",
      label: "落位",
      type: "select",
      options: [
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
        { label: "底部居中", value: "bottom" },
        { label: "右下角", value: "bottom-right" },
        { label: "左下角", value: "bottom-left" },
      ],
    },
    { key: "size", label: "框宽", type: "range", min: 160, max: 900, step: 10, unit: "px" },
    { key: "camDX", label: "水平位置（也可直接拖人物窗口）", type: "range", min: -2000, max: 2000, step: 1, unit: "px" },
    { key: "camDY", label: "垂直位置", type: "range", min: -2000, max: 2000, step: 1, unit: "px" },
    { key: "ring", label: "描边", type: "toggle" },
    { key: "expandOut", label: "结尾放大回满屏", type: "toggle" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    { key: "camSrc", label: "口播视频(烤进导出)", type: "text" },
  ],
  Component: CamFrame,
};

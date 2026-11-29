import { parseStopInput, parseStops, formatStops, round1, clamp, type TourStop } from "./demoTourRoute";
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo } from "./MediaImg";
import { demoTourCamGeom, demoTourCamGeomAt, demoTourFaceStyle, demoTourOut } from "./libraryCamGeom";
import { useStageSize } from "../../stage";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { ACCENT_OPTIONS, ACCENT_VAR, THEME_OPTIONS } from "./accent";

export interface DemoTourParams {
  theme: "dark" | "light";
  videoSrc: string;
  clipStart?: number;
  clipEnd?: number;
  /** 录屏播放倍速:长录屏塞进短窗口时用(1.5 / 2 / 3 …) */
  vidRate?: number;
  /** 静态截图(填了就用图,不放视频)——巡览全靠镜头动,截图也能"活" */
  imgSrc: string;
  /** 巡览路线:每行一站「横偏%,纵偏%,放大」,0,0 = 画面中心;站与站之间镜头缓滑过去 */
  stops: string;
  /** Studio 预览里显示可点击、可拖动的巡览路线编辑层 */
  routeEdit?: boolean;
  /** 点击画面新增焦点时使用的放大倍率 */
  markZoom?: number;
  /** 走完整条路线的时长(秒) */
  tourSec: number;
  /** 浮屏 3D 倾斜幅度(度);镜头移动时倾角会跟着焦点微变,像手持飞行 */
  tilt: number;
  /** 口播视频(H264):左下圆形头像窗;留空导出时用全局口播 */
  camSrc?: string;
  /** 圆窗位置偏移(px):编辑台里直接拖圆窗就是改这两个;几何见 camGeom.demoTourCamGeom */
  camX?: number;
  camY?: number;
  /** 运镜焦点整体微调(%):推近各站的焦点一起平移,全景站不动 */
  panX: number;
  panY: number;
  accent: string;
  /** 每站一行站名(精修版):「站名|一句说明」,留空就只显示编号和进度 */
  stopNames?: string;
  /** 左上角提示语(精修版):留空不显示 */
  tourTitle?: string;
  /** 口播圆窗大小(%,精修版生效):100 = 横版直径 252 / 竖版 320 */
  camSize?: number;
  /** 圆窗里画面放大倍数(精修版):缩进圆窗后对准脸 */
  faceZoom?: number;
  /** 展示窗大小(%):100 = 原尺寸;拉大到约 140 接近全屏 */
  winSize?: number;
  /** 舞台底:solid = 自带底色+网格(盖住下面的卡) · none = 透明,只画浮屏,透出下面的背景卡 */
  stageBg?: "solid" | "none";
  /** 展示窗位置偏移(px):画布里直接拖展示窗就是改这两个 */
  winX?: number;
  winY?: number;
  /** 时间轴导出时由 renderCard 注入:卡片 start(秒),录屏从此刻起算 */
  __start?: number;
}

/** 导出模式下视频不自动播,由导出脚本逐帧 seek */
const IS_EXPORT =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("export") === "1";

/** 一站的镜头姿态:先倾斜(rotate)再推近(scale),最后把焦点平移回画面中心 */
function stopTransform(s: TourStop, tilt: number): string {
  const rx = (tilt * 0.42 + s.y * 0.06).toFixed(2);
  const ry = (-tilt * 0.8 - s.x * 0.08).toFixed(2);
  return `translate(${(-s.x * s.z).toFixed(2)}%, ${(-s.y * s.z).toFixed(2)}%) scale(${s.z}) rotateX(${rx}deg) rotateY(${ry}deg)`;
}

/** cubic-bezier(0.55, 0, 0.16, 1) 求值:牛顿迭代解出 t,再取 y */
export function ease(x: number): number {
  const p1 = 0.55, p2 = 0.16;
  const cx = 3 * p1, bx = 3 * (p2 - p1) - cx, ax = 1 - cx - bx;
  const cy = 0, by = 3 * (1 - 0) - 0, ay = 1 - by;
  const fx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const dfx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  let t = x;
  for (let i = 0; i < 6; i++) {
    const d = fx(t) - x;
    const s = dfx(t);
    if (Math.abs(d) < 1e-5 || Math.abs(s) < 1e-6) break;
    t -= d / s;
  }
  t = Math.max(0, Math.min(1, t));
  return ((ay * t + by) * t + cy) * t;
}

/**
 * 巡览到第几站、走到哪了 —— **按时间轴时间算,不用 CSS 动画**。
 *
 * 为什么不用 @keyframes:CSS 动画是从"卡片挂载那一刻"开始跑的,和时间轴位置无关。
 * 预览里一拖播放头,卡片重新挂载,巡览就从头开始;导出是按虚拟时间逐帧推进的,
 * 同一秒拿到的是真实的巡览位置 —— 于是**预览和导出对不上**
 * (实测:拖到卡内 4.6s / 8.0s,预览的 scale 都是 1.0 = 刚起步,
 *  导出同一时刻已经推到别处了)。改成每帧现算,预览拖到哪都和导出一致。
 *
 * 节奏和原来的 keyframes 一致:每段前 35% 停留讲解,后 65% 缓滑到下一站。
 */
function tourTransform(stops: TourStop[], tourSec: number, elapsed: number, tilt: number): string {
  if (stops.length < 2) return stopTransform(stops[0], tilt);
  const n = stops.length - 1;
  const seg = Math.max(tourSec, 0.1) / n;
  const k = Math.min(n - 1, Math.max(0, Math.floor(elapsed / seg)));
  const local = Math.max(0, Math.min(1, (elapsed - k * seg) / seg));
  const p = local <= 0.35 ? 0 : ease((local - 0.35) / 0.65);
  const a = stops[k], b = stops[k + 1];
  return stopTransform(
    { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p, z: a.z + (b.z - a.z) * p },
    tilt,
  );
}

/** 路线编辑层:点击加站、拖动挪站、滚轮缩放、双击删除(原版和精修版共用,DOM 不变) */
function RouteEditor({
  editStops,
  markZoom,
  onParamChange,
}: {
  editStops: TourStop[];
  markZoom?: number;
  onParamChange: (key: string, value: unknown) => void;
}) {
  return (
    <div
      className="dtr-route-editor"
      title="点击添加焦点"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        e.stopPropagation();
        const r = e.currentTarget.getBoundingClientRect();
        const next = [
          ...editStops,
          {
            x: clamp(((e.clientX - r.left) / r.width) * 100 - 50, -50, 50),
            y: clamp(((e.clientY - r.top) / r.height) * 100 - 50, -50, 50),
            z: clamp(Number(markZoom) || 1.6, 1, 3),
          },
        ];
        onParamChange("stops", formatStops(next));
      }}
    >
      <svg className="dtr-route-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {editStops.length > 1 && (
          <polyline
            points={editStops.map((s) => `${clamp(50 + s.x, 0, 100)},${clamp(50 + s.y, 0, 100)}`).join(" ")}
          />
        )}
      </svg>
      {editStops.map((stop, index) => (
        <button
          type="button"
          key={index}
          className="dtr-route-stop"
          style={{ left: `${clamp(50 + stop.x, 0, 100)}%`, top: `${clamp(50 + stop.y, 0, 100)}%` }}
          title={`第 ${index + 1} 站 · ${stop.z}× · 拖动调整，滚轮缩放，双击删除`}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            e.stopPropagation();
            const marker = e.currentTarget;
            const editor = marker.parentElement as HTMLDivElement;
            marker.setPointerCapture(e.pointerId);
            const move = (ev: PointerEvent) => {
              const r = editor.getBoundingClientRect();
              const next = editStops.map((s, i) =>
                i === index
                  ? {
                      ...s,
                      x: clamp(((ev.clientX - r.left) / r.width) * 100 - 50, -50, 50),
                      y: clamp(((ev.clientY - r.top) / r.height) * 100 - 50, -50, 50),
                    }
                  : s,
              );
              onParamChange("stops", formatStops(next));
            };
            const up = () => {
              marker.removeEventListener("pointermove", move);
              marker.removeEventListener("pointerup", up);
              marker.removeEventListener("pointercancel", up);
            };
            marker.addEventListener("pointermove", move);
            marker.addEventListener("pointerup", up);
            marker.addEventListener("pointercancel", up);
          }}
          onWheel={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const next = editStops.map((s, i) =>
              i === index ? { ...s, z: clamp(s.z - Math.sign(e.deltaY) * 0.1, 1, 3) } : s,
            );
            onParamChange("stops", formatStops(next));
          }}
          onDoubleClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onParamChange("stops", formatStops(editStops.filter((_, i) => i !== index)));
          }}
        >
          <span>{index + 1}</span>
          <small>{round1(stop.z)}×</small>
        </button>
      ))}
      <div className="dtr-route-help">点击添加 · 拖动调整 · 滚轮缩放 · 双击删除</div>
      {editStops.length > 0 && (
        <button
          type="button"
          className="dtr-route-clear"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onParamChange("stops", "");
          }}
        >
          清空路线
        </button>
      )}
    </div>
  );
}

/** 展示窗大小 % → 缩放倍数;缺省 / 非法 = 1 */
const winK = (v: unknown) => Math.max(50, Math.min(140, Number(v) || 100)) / 100;

function DemoTourClassic({ params, playToken, onParamChange }: EffectProps<DemoTourParams>) {
  const { videoSrc, imgSrc, stops, tourSec, tilt, camSrc, panX, panY, accent, vidRate } = params;
  const entered = useEnter(playToken);
  const editingRoute = !IS_EXPORT && params.routeEdit === true && !!onParamChange;
  const editStops = parseStopInput(stops);
  // 焦点微调:自动路线没推到想展示的区域时,把推近各站整体平移过去(全景站不动)
  const elapsed = useCardElapsed(params, playToken);
  const route = parseStops(stops).map((s) =>
    s.z > 1.05 ? { ...s, x: s.x + (panX || 0), y: s.y + (panY || 0) } : s,
  );
  // 圆窗几何和 Canvas 里搬真口播的 PIP 是同一个函数算的,拖到哪描边就在哪
  const ratio = useStageRatio();
  const cam = demoTourCamGeom(params, ratio);
  const camStyle = { left: cam.x, top: cam.y, bottom: "auto", width: cam.size, height: cam.size } as const;

  return (
    <div
      className={`hud dtr ${entered ? "is-in" : ""}${editingRoute ? " is-route-edit" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent] }}
    >
      {params.stageBg !== "none" && <div className="dtr-bg" />}
      <div className="dtr-stage" style={{ transform: `translate(${Number(params.winX) || 0}px, ${Number(params.winY) || 0}px) scale(${winK(params.winSize)})`, transformOrigin: "50% 44%" }}>
        <div
          className="dtr-plane"
          style={{ transform: editingRoute ? "none" : tourTransform(route, tourSec, elapsed, tilt) }}
        >
          <div data-fx-role="frame" className="dtr-frame" {...(editingRoute ? {} : { "data-drag-x": "winX", "data-drag-y": "winY" })}>
            {imgSrc ? (
              <img src={imgSrc} alt="" />
            ) : videoSrc ? (
              <FxVideo src={videoSrc} tStart={params.__start ?? 0} clipStart={Number(params.clipStart)||0} clipEnd={Number(params.clipEnd)||0} rate={Number(vidRate) || 1} loop />
            ) : (
              <div className="sd-empty">
                <div className="sd-empty-bars">
                  <span />
                  <span />
                  <span />
                </div>
                {!IS_EXPORT && (
                  <div className="sd-empty-hint">
                    右栏填录屏路径或截图路径,镜头会沿路线逐站巡览
                  </div>
                )}
              </div>
            )}
            {editingRoute && onParamChange && (
              <RouteEditor editStops={editStops} markZoom={params.markZoom} onParamChange={onParamChange} />
            )}
          </div>
        </div>
      </div>
      {/* 口播圆窗:tStart 必须是 0 —— 口播是跟着整条时间轴走的,填卡片 start 会让
          它在这张卡出现时从视频 0:00 重新开始,画面和声音就对不上了(和
          screen-demo / focus-card 保持一致)。
          预览不在这里画:交给 PIP 直接搬舞台上那条真口播,所见即所得;
          这里只留一个圆环当落位框。 */}
      {IS_EXPORT && camSrc && <FxVideo className="dtr-cam" src={camSrc} tStart={0} style={camStyle} />}
      {!IS_EXPORT && camSrc && <div className="dtr-camring" style={camStyle} />}
    </div>
  );
}

/* ============ 精修版(醒目开「垫底板 / 精修·无底板」时) ============
   照隔离 Opus 原作逐拍移植:口播五次缓动缩进左下圆窗(宽先收高后收,几何在 camGeom 的
   demoTourCamGeomAt,画布预览和这里烤入导出共用),深色舞台 + 透视网格 + 漂移光斑做纵深;
   浮屏在口播人缩到八成时浮现,镜头沿 stops 路线逐站:先停再滑,滑行中途略拉远再推近,
   落点小回弹,倾角随焦点和横向速度变,叠两层手持晃动;到站后焦点外压暗、角标框画出、
   扫光、编号胶囊;左上角站名卡逐站滚动 + 分段进度。结尾浮屏收走、人回满屏。 */

const dtClamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const dtLerp = (a: number, b: number, u: number) => a + (b - a) * u;
// 进度先比端点:没有结束时间时 b 是 Infinity,直接相除会得 NaN
const dtSeg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const dtSs = (a: number, b: number, x: number) => {
  const u = dtSeg(x, a, b);
  return u * u * (3 - 2 * u);
};
const dtEio = (u: number) => {
  u = dtClamp(u);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};
const dtEout = (u: number) => 1 - Math.pow(1 - dtClamp(u), 3);
/** 落点极小回弹 */
const dtEbackio = (u: number) => {
  u = dtClamp(u);
  const c = 0.9 * 1.525;
  return u < 0.5
    ? (Math.pow(2 * u, 2) * ((c + 1) * 2 * u - c)) / 2
    : (Math.pow(2 * u - 2, 2) * ((c + 1) * (u * 2 - 2) + c) + 2) / 2;
};

/** 路线位置:每站 seg 秒,先停 hold 秒再滑到下一站;最后一站一直停 */
function dtRoute(t: number, n: number, seg: number, hold: number) {
  const k = Math.min(n - 1, Math.max(0, Math.floor(t / seg)));
  const local = t - k * seg;
  if (k >= n - 1 || local < hold) return { k, p: 0, u: k };
  const p = dtClamp((local - hold) / (seg - hold));
  return { k, p, u: k + dtEio(p) };
}
function dtPose(t: number, st: TourStop[], seg: number, hold: number) {
  const r = dtRoute(t, st.length, seg, hold);
  const a = st[r.k], b = st[Math.min(st.length - 1, r.k + 1)];
  const e = dtEbackio(r.p);
  const flight = Math.sin(Math.PI * dtClamp(r.p));
  return {
    fx: dtLerp(a.x, b.x, e) / 100,
    fy: dtLerp(a.y, b.y, e) / 100,
    z: dtLerp(a.z, b.z, dtEio(r.p)) * (1 - 0.075 * flight), // 滑行中途略拉远,像无人机抬升
    flight,
    r,
  };
}

/** 估算一行字宽(px):中文 1em,英文数字约 0.56em */
const dtTextW = (s: string, fs: number) =>
  [...s].reduce((w, ch) => w + (/[\u0000-ɏ]/.test(ch) ? 0.56 : 1), 0) * fs;

type DtEl = [number, number, number, number, string, number?, string?];

/** 横版占位骨架(1400×788,不带文字):通用软件界面——侧栏、素材格、预览、属性、轨道 */
function dtSkeletonH(): DtEl[] {
  const W = 1400, H = 788;
  const r: DtEl[] = [[0, 0, W, 44, "bar", 0], [520, 13, 360, 18, "sk", 9], [1214, 11, 96, 22, "accS", 11], [1326, 10, 24, 24, "sk2", 12], [1358, 10, 24, 24, "sk", 12]];
  ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => r.push([18 + i * 20, 16, 12, 12, c, 6, "dot"]));
  r.push([0, 44, 56, H - 44, "rail", 0]);
  for (let i = 0; i < 6; i++) r.push([16, 68 + i * 50, 24, 24, i === 1 ? "accM" : "sk", 6]);
  r.push([76, 62, 120, 12, "sk2", 6], [76, 82, 70, 8, "sk", 4], [420, 60, 80, 22, "sk", 11], [508, 60, 80, 22, "accF", 11]);
  const hues = [[212, 30], [28, 40], [160, 26], [260, 28], [340, 30], [190, 34], [45, 36], [120, 22]];
  for (let row = 0; row < 4; row++)
    for (let c = 0; c < 2; c++) {
      const x = c ? 332 : 76, y = 104 + row * 140, hu = hues[(row * 2 + c) % 8];
      r.push([x, y, 240, 100, `linear-gradient(135deg,hsl(${hu[0]},${hu[1]}%,34%) 0%,hsl(${hu[0] + 30},${hu[1]}%,20%) 100%)`, 8, "thumb"]);
      r.push([x + 12, y + 74, 34, 14, "rgba(0,0,0,.35)", 4]);
      r.push([x, y + 110, 150, 9, "sk2", 5], [x + 164, y + 110, 40, 9, "sk", 5]);
    }
  r.push([600, 44, 1, H - 44, "line", 0], [616, 60, 180, 14, "sk2", 6], [1112, 58, 64, 20, "sk", 10]);
  r.push([616, 92, 560, 315, "PREVIEW", 10]);
  r.push([800, 346, 220, 22, "rgba(255,255,255,.82)", 5], [840, 374, 140, 12, "rgba(255,255,255,.45)", 4]);
  r.push([616, 420, 560, 1, "line", 0], [872, 428, 32, 22, "sk3", 11], [836, 434, 22, 10, "sk", 5], [918, 434, 22, 10, "sk", 5], [632, 436, 90, 8, "sk", 4], [1080, 436, 90, 8, "sk", 4]);
  r.push([1192, 44, 1, 420, "line", 0]);
  for (let i = 0; i < 6; i++) {
    r.push([1210, 64 + i * 62, 70, 9, "sk2", 5], [1210, 82 + i * 62, 160, 10, "sk", 5]);
    r.push([1210, 82 + i * 62, 30 + ((i * 53) % 110), 10, i === 2 ? "accM" : "sk3", 5]);
  }
  r.push([616, 464, W - 616, 1, "line", 0], [616, 472, 768, 18, "ruler", 0]);
  const tracks = [
    [[616, 180, 210], [804, 260, 210], [1072, 300, 210]],
    [[640, 120, 30], [770, 210, 30], [992, 140, 30], [1140, 200, 30]],
    [[616, 340, 150], [964, 420, 150]],
    [[700, 160, 280], [880, 90, 280], [1000, 220, 280]],
  ];
  tracks.forEach((tr, i) => tr.forEach(([x, w, h]) => r.push([x, 500 + i * 50, w, 40, `linear-gradient(180deg,hsla(${h},55%,58%,.55),hsla(${h},55%,42%,.45))`, 7, "clip"])));
  for (let i = 0; i < 60; i++) {
    const a = Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.37));
    r.push([620 + i * 12.6, 718 - (4 + a * 14), 4, (4 + a * 14) * 2, "rgba(120,200,170,.45)", 2]);
  }
  return r;
}

/** 竖版占位骨架(608×1080,手机界面,不带文字) */
function dtSkeletonV(): DtEl[] {
  const W = 608;
  const r: DtEl[] = [[0, 0, W, 64, "bar", 0], [24, 22, 120, 18, "sk2", 9], [520, 18, 28, 28, "sk", 14], [560, 18, 28, 28, "accS", 14]];
  r.push([24, 88, 560, 315, "PREVIEW", 14]);
  r.push([24, 424, 100, 30, "accF", 15], [134, 424, 100, 30, "sk", 15], [244, 424, 100, 30, "sk", 15]);
  const hues = [[212, 30], [28, 40], [160, 26], [260, 28], [340, 30], [190, 34]];
  for (let row = 0; row < 3; row++)
    for (let c = 0; c < 2; c++) {
      const x = c ? 316 : 24, y = 476 + row * 172, hu = hues[(row * 2 + c) % 6];
      r.push([x, y, 268, 128, `linear-gradient(135deg,hsl(${hu[0]},${hu[1]}%,34%) 0%,hsl(${hu[0] + 30},${hu[1]}%,20%) 100%)`, 12, "thumb"]);
      r.push([x, y + 138, 160, 10, "sk2", 5], [x + 176, y + 138, 50, 10, "sk", 5]);
    }
  r.push([0, 1000, W, 1, "line", 0]);
  for (let i = 0; i < 4; i++) r.push([62 + i * 140, 1022, 32, 32, i === 0 ? "accM" : "sk2", 10]);
  return r;
}
const DT_SKEL_H = dtSkeletonH();
const DT_SKEL_V = dtSkeletonV();

function DemoTourPlate({ params, playToken, onParamChange }: EffectProps<DemoTourParams>) {
  // 无底板:去掉左上角站名卡的深色玻璃底(背景 / 描边 / 投影 / 模糊),字加投影、次要字调亮;
  // 舞台、浮屏、圆窗描边都是内容本身,保留
  const bare = usePlateBare();
  const ratio = useStageRatio();
  const V = ratio === "v";
  const { w: SW, h: SH } = useStageSize();
  const tp = params as DemoTourParams & { __end?: number; __start?: number; __t?: number };
  const t = useCardElapsed(tp, playToken);
  const spd = usePlateSpeed(); // 动画速度:路线停靠/滑行的节奏(tourSec、每站 SEG/HOLD)是卡点,不动;其余动作按它加快
  // 有 __end 才退场:卡片时长 = __end − __start;没有就一直停着
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const { out0, end } = demoTourOut(D);
  // 退场时刻:以结束时刻 end 为锚往前缩短,保证到 end 前退完(没有结束时刻时不变)
  const E = (x: number) => (Number.isFinite(end) ? end - (end - x) / spd : x);
  const acc = ACCENT_VAR[params.accent] ?? ACCENT_VAR.blue;
  const acc2 = `color-mix(in srgb, ${acc} 55%, #ffffff)`;
  const accA = (a: number) => `color-mix(in srgb, ${acc} ${Math.round(a * 100)}%, transparent)`;
  const acc2A = (a: number) => `color-mix(in srgb, ${acc2} ${Math.round(a * 100)}%, transparent)`;
  const light = params.theme === "light";
  const ink = light ? "20,30,50" : "255,255,255";
  const editingRoute = !IS_EXPORT && params.routeEdit === true && !!onParamChange;

  // ---- 路线(和原版同一套 stops / panX / panY)----
  const route = parseStops(params.stops).map((s) =>
    s.z > 1.05 ? { ...s, x: s.x + (Number(params.panX) || 0), y: s.y + (Number(params.panY) || 0) } : s,
  );
  const n = route.length;
  const SEG = Math.max(Number(params.tourSec) || 9, 0.5) / n;
  const HOLD = SEG * (1.4 / 2.25); // 原作每站 2.25s:先停 1.4s,再滑 0.85s
  const pose = (tt: number) => dtPose(tt, route, SEG, HOLD);
  const P = editingRoute ? { fx: 0, fy: 0, z: 1, flight: 0, r: { k: 0, p: 0, u: 0 } } : pose(t);
  const tiltK = (Number.isFinite(Number(params.tilt)) ? Number(params.tilt) : 7) / 7;

  // ---- 口播人小窗(和画布预览同一个函数)----
  const g = demoTourCamGeomAt(params, ratio, t, D, spd);
  const s = g.s;
  const ro = dtSs(0.86, 1, s);
  const voice = 0.5 + 0.5 * Math.sin(t * spd * 6.3) * Math.sin(t * spd * 1.7 + 0.6); // 说话起伏(确定性)
  const ccx = g.x + g.w / 2, ccy = g.y + g.h / 2, R = g.w / 2;
  const pad = 22, sz = R * 2 + pad * 2;
  const r1 = R + 7, C1 = 2 * Math.PI * r1, arc = C1 * (0.26 + 0.06 * voice);
  const r2 = R + 14 + 3 * voice;
  const ang = t * spd * 0.11 * 2 * Math.PI + arc / r1; // 光点骑在弧头
  const hs = R * 2 + 120 + 20 * voice;

  // ---- 舞台 ----
  const stageOp = dtSs(0, 0.3 / spd, t) * (1 - dtSs(end - 0.25 / spd, end, t));

  // ---- 浮屏 / 镜头 ----
  const PW = V ? 608 : 1400, PH = V ? 1080 : 788;
  const PCX = SW / 2 + (Number(params.winX) || 0), PCY = (V ? 830 : SH / 2) + (Number(params.winY) || 0);
  const pin = editingRoute ? 1 : dtEout((t - 0.42 / spd) / (0.9 / spd)); // 口播人快缩到位时浮屏浮现
  const pout = editingRoute ? 0 : dtEio(dtSeg(t, E(out0 - 0.08), E(out0 + 0.52))); // 浮屏收走
  const vis = pin * (1 - pout);
  const hx = 6 * Math.sin(t * spd * 0.83) + 3 * Math.sin(t * spd * 1.91 + 0.4);
  const hy = 5 * Math.sin(t * spd * 0.67 + 1.2) + 2.5 * Math.sin(t * spd * 1.53);
  const ox = V ? 0 : dtLerp(60, 0, dtClamp(P.z - 1)), oy = V ? 0 : dtLerp(-16, 0, dtClamp(P.z - 1));
  const vx = editingRoute ? 0 : (pose(t + 0.04).fx - pose(t - 0.04).fx) / 0.08; // 横向速度 → 侧倾
  const vy = editingRoute ? 0 : (pose(t + 0.04).fy - pose(t - 0.04).fy) / 0.08;
  const ry = editingRoute ? 0 : (-7 + P.fx * 22) * tiltK + 0.45 * Math.sin(t * spd * 0.7 + 1) + vx * -6;
  const rx = editingRoute ? 0 : (4 - P.fy * 26) * tiltK + 0.35 * Math.sin(t * spd * 0.9) + vy * 5 + (1 - pin) * 16 + pout * 10;
  const rz = editingRoute ? 0 : vx * -1.6 + 0.18 * Math.sin(t * spd * 0.6);
  const zin = dtLerp(0.9, 1, pin) * dtLerp(1, 0.86, pout);
  const Z = P.z * zin * winK(params.winSize);
  const wobX = editingRoute ? 0 : hx, wobY = editingRoute ? 0 : hy;
  const worldT = `translate3d(${(ox + wobX).toFixed(2)}px,${(oy + wobY + (1 - pin) * 110 + pout * 90).toFixed(2)}px,${(-(1 - pin) * 260 - pout * 320).toFixed(2)}px)`;
  const panelT = `scale3d(${Z.toFixed(4)},${Z.toFixed(4)},${Z.toFixed(4)}) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) rotateZ(${rz.toFixed(3)}deg) translate(${(-P.fx * PW).toFixed(2)}px,${(-P.fy * PH).toFixed(2)}px)`;

  // ---- 焦点:到站后焦点外压暗 + 角标框 + 扫光 + 编号 ----
  const box = (st: TourStop) => {
    if (st.z <= 1.05) return { x: 0, y: 0, w: PW, h: PH, dim: 0 };
    const w = Math.min(PW - 16, (PW * 0.4) / st.z), h = Math.min(PH - 16, (PH * 0.4) / st.z);
    const cx = dtClamp(PW * (0.5 + st.x / 100), 8 + w / 2, PW - 8 - w / 2);
    const cy = dtClamp(PH * (0.5 + st.y / 100), 8 + h / 2, PH - 8 - h / 2);
    return { x: cx - w / 2, y: cy - h / 2, w, h, dim: 0.5 };
  };
  const rk = P.r.k, rp = P.r.p;
  const A = box(route[rk]), B = box(route[Math.min(n - 1, rk + 1)]), e = dtEio(rp);
  const bx = dtLerp(A.x, B.x, e), by = dtLerp(A.y, B.y, e), bw = dtLerp(A.w, B.w, e), bh = dtLerp(A.h, B.h, e);
  const da = editingRoute ? 0 : dtLerp(A.dim, B.dim, e) * (1 - 0.45 * P.flight) * (1 - pout);
  const rr = 10;
  const hole = `M${bx + rr},${by}H${bx + bw - rr}Q${bx + bw},${by} ${bx + bw},${by + rr}V${by + bh - rr}Q${bx + bw},${by + bh} ${bx + bw - rr},${by + bh}H${bx + rr}Q${bx},${by + bh} ${bx},${by + bh - rr}V${by + rr}Q${bx},${by} ${bx + rr},${by}Z`;
  const since = t - rk * SEG;
  const focusable = !editingRoute && route[rk].z > 1.05 && rp === 0;
  const fA = !focusable
    ? 0
    : rk === n - 1
      ? dtSs(0.1 / spd, 0.45 / spd, since) * (1 - dtSs(E(out0 - 0.2), E(out0 + 0.05), t))
      : dtSs(0.1 / spd, 0.45 / spd, since) * (1 - dtSs(HOLD - 0.18 / spd, HOLD, since));
  const draw = dtEout((since - 0.1 / spd) / (0.5 / spd));
  const pad2 = 8 * (1 - draw);
  const fx0 = bx - pad2, fy0 = by - pad2, fw = bw + pad2 * 2, fh = bh + pad2 * 2;
  const Lb = Math.min(26, fw / 4, fh / 3) * draw;
  const brk = `M${fx0},${fy0 + Lb}V${fy0}H${fx0 + Lb} M${fx0 + fw - Lb},${fy0}H${fx0 + fw}V${fy0 + Lb} M${fx0 + fw},${fy0 + fh - Lb}V${fy0 + fh}H${fx0 + fw - Lb} M${fx0 + Lb},${fy0 + fh}H${fx0}V${fy0 + fh - Lb}`;
  const su = dtClamp((since - 0.2 / spd) / (0.7 / spd));
  const chipY = fy0 < 34 ? fy0 + 8 : fy0 - 30 + 6 * (1 - draw);

  // ---- 浮屏里:真素材优先,没放才画骨架 ----
  const hasMedia = !!params.imgSrc || !!params.videoSrc;
  const skel = V ? DT_SKEL_V : DT_SKEL_H;
  const tok = (c: string): string =>
    c === "bar" ? `rgba(${ink},.035)` : c === "rail" ? `rgba(${ink},.02)` : c === "sk" ? `rgba(${ink},.07)` : c === "sk2" ? `rgba(${ink},.12)` : c === "sk3" ? `rgba(${ink},.2)` : c === "line" ? `rgba(${ink},.06)` :
    c === "accS" ? accA(0.85) : c === "accM" ? accA(0.6) : c === "accF" ? accA(0.25) : c === "ruler" ? `repeating-linear-gradient(90deg,rgba(${ink},.16) 0 1px,transparent 1px 32px)` : c;
  const pvBg = `radial-gradient(ellipse 60% 70% at ${30 + ((t * spd * 4) % 50)}% 45%, hsl(${210 + t * spd * 4},40%,26%) 0%, #0b0e14 70%), linear-gradient(120deg,#121a28,#0b0e14)`;
  const phx = 640 + ((t * spd * 36) % 740);

  // ---- 左上角站名卡 ----
  const names = (params.stopNames ?? "").split(/\n/).map((l) => {
    const [a, ...rest] = l.split(/[|｜]/);
    return { name: (a ?? "").trim(), sub: rest.join("|").trim() };
  });
  const hasNames = names.slice(0, n).some((x) => x.name || x.sub);
  const eyebrow = (params.tourTitle ?? "").trim();
  const hudL = V ? 48 : 64, hudT = V ? 56 : 56;
  const hudMax = V ? SW - 96 : 700 - hudL; // 横版右缘不过人脸线 x≈700;竖版左右各留 48
  const inner = hudMax - 52;
  const num = (i: number) => String(i + 1).padStart(2, "0");
  const titleFs = (() => {
    // 先换行(最多两行)再缩字号,不小于 44
    let fs = 46;
    for (let i = 0; i < n; i++) {
      const w = dtTextW(num(i), 46) + 14 + dtTextW(names[i]?.name ?? "", 46);
      if (w > inner * 2 * 0.92) fs = Math.min(fs, Math.max(44, (46 * inner * 2 * 0.92) / w));
    }
    return fs;
  })();
  const rows = Array.from({ length: n }, (_, i) => {
    const nm = names[i]?.name ?? "", sub = names[i]?.sub ?? "";
    const tw = dtTextW(num(i), titleFs) + 14 + dtTextW(nm || `/ ${num(n - 1)}`, titleFs);
    const tl = Math.max(1, Math.ceil(tw / inner));
    const sw = dtTextW(sub, 24);
    const sl = sub ? Math.max(1, Math.ceil(sw / inner)) : 0;
    return { nm, sub, tw: Math.max(tw, sw), h: tl * Math.round(titleFs * 1.22) + sl * 38 };
  });
  const titlesH = Math.max(...rows.map((x) => x.h));
  const segGap = 8;
  const segW = Math.max(14, Math.min(80, (inner - segGap * (n - 1)) / n));
  const cardW = Math.min(hudMax, Math.max(360, Math.max(...rows.map((x) => x.tw)) + 52, n * segW + (n - 1) * segGap + 52, dtTextW(eyebrow, 20) * 1.12 + 19 + 52));
  const ho = dtSs(1.0 / spd, 1.45 / spd, t) * (1 - dtSs(E(out0 - 0.2), E(out0 + 0.1), t));
  const showCard = hasNames || !!eyebrow;
  const segs = (
    <div style={{ display: "flex", gap: segGap, marginTop: 12 }}>
      {route.map((_, i) => (
        <div key={i} style={{ position: "relative", width: segW, height: 4, borderRadius: 2, background: `rgba(255,255,255,${bare ? 0.3 : 0.14})`, overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 2, width: `${dtClamp(P.r.u - i + 1) * 100}%`, background: Math.round(P.r.u) === i ? acc : "rgba(255,255,255,.45)" }} />
        </div>
      ))}
    </div>
  );

  return (
    <div
      className="hud dtr-plate"
      style={{ position: "absolute", left: 0, top: 0, width: SW, height: SH, overflow: "hidden", pointerEvents: "none", fontFamily: '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif', ["--hud-acc" as string]: acc }}
    >
      {/* 舞台:深色径向底 + 漂移光斑 + 透视网格地面(镜头动时反向视差);舞台底选透明就整块不画 */}
      {params.stageBg !== "none" && <div style={{ position: "absolute", inset: 0, opacity: stageOp, overflow: "hidden", background: light ? "radial-gradient(ellipse 70% 60% at 52% 42%, #f3f6fb 0%, #e3e8f0 48%, #cfd6e2 100%)" : "radial-gradient(ellipse 70% 60% at 52% 42%, #142036 0%, #0b111d 48%, #05070b 100%)" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 720, height: 520, borderRadius: "50%", filter: "blur(90px)", background: accA(0.22), transform: `translate(${(560 - P.fx * 260 + 40 * Math.sin(t * spd * 0.4)).toFixed(1)}px,${(120 - P.fy * 200 + 20 * Math.sin(t * spd * 0.53)).toFixed(1)}px)` }} />
        <div style={{ position: "absolute", left: 0, top: 0, width: 620, height: 460, borderRadius: "50%", filter: "blur(90px)", background: "rgba(130,90,255,.14)", transform: `translate(${(SW - 740 - P.fx * 180 + 50 * Math.sin(t * spd * 0.31 + 1)).toFixed(1)}px,${(360 - P.fy * 160 + 30 * Math.cos(t * spd * 0.47)).toFixed(1)}px)` }} />
        <div style={{ position: "absolute", left: 0, top: 0, width: 900, height: 260, borderRadius: "50%", filter: "blur(90px)", background: accA(0.16), transform: `translate(${(520 * (SW / 1920) - P.fx * 120).toFixed(1)}px,${(SH - 300 - P.fy * 80).toFixed(1)}px)` }} />
        <div
          style={{
            position: "absolute", left: -SW / 2, top: SH * 0.574, width: SW * 2, height: 1400, transformOrigin: "50% 0",
            transform: `perspective(900px) rotateX(72deg) translate(${(-P.fx * 600).toFixed(1)}px,${((t * spd * 40) % 96).toFixed(1)}px)`,
            backgroundImage: `linear-gradient(rgba(${light ? "40,60,120" : "120,160,255"},.10) 1px, transparent 1px), linear-gradient(90deg, rgba(${light ? "40,60,120" : "120,160,255"},.10) 1px, transparent 1px)`,
            backgroundSize: "96px 96px",
            WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,.9), transparent 70%)",
            maskImage: "linear-gradient(to bottom, rgba(0,0,0,.9), transparent 70%)",
          }}
        />
        <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse 80% 75% at 50% 50%, transparent 55%, rgba(0,0,0,${light ? 0.12 : 0.55}) 100%)` }} />
      </div>}

      {/* 悬浮的软件画面 */}
      <div style={{ position: "absolute", inset: 0, perspective: 2400, perspectiveOrigin: `${PCX}px ${PCY}px` }}>
        <div style={{ position: "absolute", left: PCX, top: PCY, width: 0, height: 0, transformStyle: "preserve-3d", opacity: vis, transform: worldT }}>
          <div
            data-fx-role="frame"
            {...(editingRoute ? {} : { "data-drag-x": "winX", "data-drag-y": "winY" })}
            style={{
              position: "absolute", left: -PW / 2, top: -PH / 2, width: PW, height: PH, borderRadius: 18, overflow: "hidden",
              background: light ? "linear-gradient(180deg,#ffffff 0%,#f2f4f8 100%)" : "linear-gradient(180deg,#161b26 0%,#10141c 100%)",
              boxShadow: `0 0 0 1px rgba(${ink},.09), 0 60px 140px rgba(0,0,0,${light ? 0.25 : 0.65}), 0 0 120px ${accA(0.12)}`,
              transform: panelT, pointerEvents: IS_EXPORT ? "none" : "auto", cursor: editingRoute ? undefined : "move",
            }}
          >
            {params.imgSrc ? (
              <img src={params.imgSrc} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            ) : params.videoSrc ? (
              <FxVideo src={params.videoSrc} tStart={params.__start ?? 0} clipStart={Number(params.clipStart) || 0} clipEnd={Number(params.clipEnd) || 0} rate={Number(params.vidRate) || 1} loop style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            ) : (
              <>
                {skel.map(([x, y, w, h, c, br, kind], i) =>
                  c === "PREVIEW" ? (
                    <div key={i} style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: br, overflow: "hidden", background: pvBg, boxShadow: `inset 0 0 0 1px rgba(${ink},.08)` }}>
                      <div style={{ position: "absolute", left: 54, top: 100, width: 160, height: 140, borderRadius: "50% 50% 12px 12px", background: "rgba(255,255,255,.10)", transform: `translateX(${((t * spd * 3) % 200).toFixed(1)}px)` }} />
                    </div>
                  ) : (
                    <div key={i} style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: br, background: tok(c), opacity: kind === "dot" ? 0.55 : undefined, boxShadow: kind === "thumb" ? `inset 0 0 0 1px rgba(255,255,255,.07)` : kind === "clip" ? "inset 0 0 0 1px rgba(255,255,255,.12)" : undefined }} />
                  ),
                )}
                {!V && (
                  <>
                    <div style={{ position: "absolute", left: phx, top: 466, width: 2, height: 300, borderRadius: 1, background: acc, boxShadow: `0 0 10px ${acc}` }} />
                    <div style={{ position: "absolute", left: phx - 6, top: 462, width: 14, height: 14, borderRadius: 3, background: acc }} />
                  </>
                )}
              </>
            )}
            {/* 扫过画面的一道反光 */}
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: `linear-gradient(115deg, rgba(255,255,255,0) 30%, rgba(255,255,255,${hasMedia ? 0.04 : 0.06}) 45%, rgba(255,255,255,0) 60%)`, transform: `translateX(${((P.fx * -0.6 + t * spd * 0.02) * PW).toFixed(1)}px)` }} />
            {/* 焦点外压暗 + 角标框 + 扫光 + 编号 */}
            {!editingRoute && (
              <svg width={PW} height={PH} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
                <defs>
                  <filter id="dtrGl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4" /></filter>
                  <linearGradient id="dtrScanG">
                    <stop offset="0" style={{ stopColor: acc2, stopOpacity: 0 }} />
                    <stop offset=".5" style={{ stopColor: "#e6f1ff", stopOpacity: 0.9 }} />
                    <stop offset="1" style={{ stopColor: acc2, stopOpacity: 0 }} />
                  </linearGradient>
                </defs>
                <path fillRule="evenodd" fill="#04060a" d={`M-10,-10H${PW + 10}V${PH + 10}H-10Z ${hole}`} style={{ opacity: da }} />
                <rect x={fx0} y={fy0} width={fw} height={fh} rx={10} fill="none" strokeWidth={5} filter="url(#dtrGl)" style={{ stroke: acc, opacity: fA * (0.35 + 0.2 * Math.sin(t * spd * 3.2)) }} />
                <rect x={fx0} y={fy0} width={fw} height={fh} rx={10} strokeWidth={1.5} style={{ fill: accA(0.06), stroke: acc2A(0.55), opacity: fA }} />
                <path d={brk} fill="none" strokeWidth={3.5} strokeLinecap="round" style={{ stroke: acc2, opacity: fA }} />
                <rect x={fx0} y={fy0 + fh * dtEio(su)} width={fw} height={2} fill="url(#dtrScanG)" style={{ opacity: fA * Math.sin(Math.PI * su) }} />
                <g transform={`translate(${fx0},${chipY})`} style={{ opacity: fA }}>
                  <rect rx={11} height={22} width={40} style={{ fill: acc }} />
                  <text x={20} y={16} textAnchor="middle" fontSize={13} fontWeight={700} fill="#fff" fontFamily="PingFang SC, sans-serif">{num(rk)}</text>
                </g>
              </svg>
            )}
            {editingRoute && onParamChange && (
              <RouteEditor editStops={parseStopInput(params.stops)} markZoom={params.markZoom} onParamChange={onParamChange} />
            )}
          </div>
        </div>
      </div>

      {/* 左上角:站名卡(stopNames 留空就只显示编号和进度) */}
      {n > 1 && (
        <div style={{ position: "absolute", left: hudL, top: hudT, opacity: ho, transform: `translateY(${((1 - dtSs(1.0 / spd, 1.5 / spd, t)) * -16).toFixed(2)}px)` }}>
          {showCard ? (
            <div
              style={{
                position: "relative", width: cardW, boxSizing: "border-box", padding: "20px 26px 22px 26px", borderRadius: 18,
                background: bare ? undefined : "rgba(10,14,22,.62)",
                boxShadow: bare ? undefined : "0 0 0 1px rgba(255,255,255,.08), 0 20px 50px rgba(0,0,0,.35)",
                backdropFilter: bare ? undefined : "blur(14px)",
                WebkitBackdropFilter: bare ? undefined : "blur(14px)",
                filter: bare ? BARE_SHADOW : undefined,
              }}
            >
              {eyebrow && (
                <div style={{ fontSize: 20, letterSpacing: ".12em", color: `rgba(255,255,255,${bare ? 0.88 : 0.62})`, display: "flex", alignItems: "center", gap: 10, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  <div style={{ flex: "none", width: 9, height: 9, borderRadius: "50%", background: acc, boxShadow: `0 0 12px ${acc}` }} />
                  {eyebrow}
                </div>
              )}
              <div style={{ position: "relative", height: titlesH, marginTop: eyebrow ? 8 : 0, overflow: "hidden" }}>
                {rows.map((row, i) => {
                  const dd = P.r.u - i;
                  return (
                    <div key={i} style={{ position: "absolute", left: 0, top: 0, width: cardW - 52, opacity: dtClamp(1 - Math.abs(dd) * 2.2), transform: `translateY(${(-dd * 46).toFixed(2)}px)`, lineBreak: "strict", overflowWrap: "break-word" }}>
                      <b style={{ display: "block", fontSize: titleFs, lineHeight: `${Math.round(titleFs * 1.22)}px`, fontWeight: 700, color: "#fff", letterSpacing: ".02em" }}>
                        <i style={{ fontStyle: "normal", color: acc2, fontWeight: 600, marginRight: 14, fontVariantNumeric: "tabular-nums" }}>{num(i)}</i>
                        {row.nm || <span style={{ color: `rgba(255,255,255,${bare ? 0.85 : 0.5})`, fontWeight: 600 }}>/ {num(n - 1)}</span>}
                      </b>
                      {row.sub && <span style={{ display: "block", fontSize: 24, lineHeight: "38px", color: `rgba(255,255,255,${bare ? 0.9 : 0.72})` }}>{row.sub}</span>}
                    </div>
                  );
                })}
              </div>
              {segs}
            </div>
          ) : (
            // 只有编号 + 进度:小胶囊
            <div style={{ display: "inline-block", padding: "12px 18px 14px", borderRadius: 16, background: bare ? undefined : "rgba(10,14,22,.62)", boxShadow: bare ? undefined : "0 0 0 1px rgba(255,255,255,.08), 0 14px 36px rgba(0,0,0,.3)", backdropFilter: bare ? undefined : "blur(14px)", filter: bare ? BARE_SHADOW : undefined }}>
              <div style={{ position: "relative", height: 40, overflow: "hidden" }}>
                {route.map((_, i) => {
                  const dd = P.r.u - i;
                  return (
                    <div key={i} style={{ position: "absolute", left: 0, top: 0, whiteSpace: "nowrap", opacity: dtClamp(1 - Math.abs(dd) * 2.2), transform: `translateY(${(-dd * 40).toFixed(2)}px)`, fontVariantNumeric: "tabular-nums" }}>
                      <span style={{ fontSize: 34, lineHeight: "40px", fontWeight: 700, color: acc2 }}>{num(i)}</span>
                      <span style={{ fontSize: 22, fontWeight: 600, marginLeft: 8, color: `rgba(255,255,255,${bare ? 0.88 : 0.6})` }}>/ {num(n - 1)}</span>
                    </div>
                  );
                })}
              </div>
              <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                {route.map((_, i) => (
                  <div key={i} style={{ position: "relative", width: Math.max(14, Math.min(40, (hudMax - 36 - 6 * (n - 1)) / n)), height: 4, borderRadius: 2, background: `rgba(255,255,255,${bare ? 0.3 : 0.14})`, overflow: "hidden" }}>
                    <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 2, width: `${dtClamp(P.r.u - i + 1) * 100}%`, background: Math.round(P.r.u) === i ? acc : "rgba(255,255,255,.45)" }} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 口播人身后的光晕(画布的口播小窗 z5 压在它上面) */}
      <div style={{ position: "absolute", left: ccx - hs / 2, top: ccy - hs / 2, width: hs, height: hs, borderRadius: "50%", opacity: ro * (0.55 + 0.25 * voice), background: `radial-gradient(circle, ${accA(0.45)} 0%, transparent 68%)`, pointerEvents: "none" }} />
      {/* 口播烤入导出:同一条运镜曲线 + 圆里放大对准脸(预览里由画布的真口播走这条线) */}
      {IS_EXPORT && params.camSrc && (
        <FxVideo src={params.camSrc} tStart={0} style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r, zIndex: 6, pointerEvents: "none", ...(demoTourFaceStyle(params, s) as CSSProperties) }} />
      )}
      {/* 圆窗描边:白细圈 + 旋转的强调色弧(弧头光点)+ 随说话起伏的外圈,z 7 压在口播小窗上 */}
      <svg width={sz} height={sz} style={{ position: "absolute", left: ccx - sz / 2, top: ccy - sz / 2, overflow: "visible", opacity: ro, zIndex: 7, pointerEvents: "none" }}>
        <defs>
          <linearGradient id="dtrRg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: acc2 }} />
            <stop offset="1" style={{ stopColor: acc }} />
          </linearGradient>
        </defs>
        <circle cx={sz / 2} cy={sz / 2} r={R + 1.5} fill="none" stroke="rgba(255,255,255,.9)" strokeWidth={3} style={{ opacity: 0.16 }} />
        <circle cx={sz / 2} cy={sz / 2} r={r1} fill="none" stroke="url(#dtrRg)" strokeWidth={3} strokeLinecap="round" strokeDasharray={`${arc} ${C1 - arc}`} strokeDashoffset={-(t * 0.11 * C1)} />
        <circle cx={sz / 2} cy={sz / 2} r={r2} fill="none" strokeWidth={1.2} style={{ stroke: acc2A(0.35), opacity: 0.35 + 0.4 * voice }} />
        <circle cx={sz / 2 + r1 * Math.cos(ang)} cy={sz / 2 + r1 * Math.sin(ang)} r={5} fill="#e6f1ff" />
      </svg>
    </div>
  );
}

function DemoTour(props: EffectProps<DemoTourParams>) {
  const emph = useEmph();
  return emph === "plate" ? <DemoTourPlate {...props} /> : <DemoTourClassic {...props} />;
}

export const demoTourDef: EffectDef<DemoTourParams> = {
  id: "demo-tour",
  /** 不吃「卡片大小」:全屏浮屏运镜(坐标要和口播小窗对齐) */
  scalable: false,
  movable: false,
  name: "DemoTour",
  description: "demo 巡览运镜 · 黑底浮屏 3D 倾斜,镜头逐站推近讲解焦点",
  tags: ["3D 浮屏", "推近定格", "取景重构"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    videoSrc: "",
    clipStart: 0,
    clipEnd: 0,
    vidRate: 1,
    imgSrc: "",
    stops: "0,0,1\n-16,-6,1.55\n4,8,1.9\n15,-2,2.15",
    routeEdit: false,
    markZoom: 1.6,
    tourSec: 9,
    tilt: 7,
    camSrc: "",
    camX: 0,
    camY: 0,
    panX: 0,
    panY: 0,
    accent: "blue",
    stopNames: "",
    tourTitle: "一起看一下这个界面",
    camSize: 100,
    faceZoom: 1.6,
    winSize: 100,
    stageBg: "solid",
    winX: 0,
    winY: 0,
  },
  controls: [
    {
      key: "vidRate",
      label: "录屏播放倍速",
      type: "select",
      options: [
        { label: "1× 原速", value: "1" },
        { label: "1.25×", value: "1.25" },
        { label: "1.5×", value: "1.5" },
        { label: "2×", value: "2" },
        { label: "3×", value: "3" },
        { label: "4×", value: "4" },
      ],
    },
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    { key: "videoSrc", label: "录屏路径(/demo/xxx.mp4)", type: "text" },
    { key: "clipStart", label: "录屏起播秒", type: "range", min: 0, max: 600, step: 0.01, unit: "s" },
    { key: "clipEnd", label: "录屏截止秒（0＝播到结尾）", type: "range", min: 0, max: 600, step: 0.01, unit: "s" },
    { key: "imgSrc", label: "截图(填了优先用图)", type: "text", accept: "image/*" },
    {
      key: "routeEdit",
      label: "在画面上标记巡览路线",
      type: "toggle",
    },
    { key: "markZoom", label: "新标记默认放大", type: "range", min: 1, max: 3, step: 0.1, unit: "×" },
    {
      key: "stops",
      label: "巡览路线（点击选点）",
      type: "textarea",
      rows: 5,
    },
    { key: "tourSec", label: "巡览总时长", type: "range", min: 3, max: 24, step: 0.5, unit: "s" },
    { key: "tilt", label: "3D 倾斜幅度", type: "range", min: 0, max: 14, step: 0.5, unit: "°" },
    { key: "panX", label: "焦点横移(推近各站整体)", type: "range", min: -40, max: 40, step: 1, unit: "%" },
    { key: "panY", label: "焦点纵移(推近各站整体)", type: "range", min: -40, max: 40, step: 1, unit: "%" },
    { key: "camSrc", label: "口播圆窗(留空导出用全局口播)", type: "text" },
    { key: "camX", label: "圆窗横移(画布里也能直接拖)", type: "range", min: -900, max: 900, step: 1, unit: "px" },
    { key: "camY", label: "圆窗纵移(画布里也能直接拖)", type: "range", min: -1600, max: 1600, step: 1, unit: "px" },
    { key: "accent", label: "强调色(圆窗描边)", type: "select", options: ACCENT_OPTIONS },
    { key: "stopNames", label: "每站站名(精修版):一行一站「站名|一句说明」,留空只显示编号", type: "textarea", rows: 4 },
    { key: "tourTitle", label: "左上角提示语(精修版,留空不显示)", type: "text" },
    { key: "camSize", label: "口播圆窗大小(精修版生效)", type: "range", min: 60, max: 180, step: 1, unit: "%" },
    {
      key: "stageBg",
      label: "舞台底",
      type: "select",
      options: [
        { label: "有底(盖住下面的卡)", value: "solid" },
        { label: "透明(透出下面的背景卡)", value: "none" },
      ],
    },
    { key: "winX", label: "展示窗横移(画布里也能直接拖)", type: "range", min: -900, max: 900, step: 1, unit: "px" },
    { key: "winY", label: "展示窗纵移(画布里也能直接拖)", type: "range", min: -900, max: 900, step: 1, unit: "px" },
    { key: "winSize", label: "展示窗大小(100=原尺寸;精修版约 140、原版约 120 接近全屏)", type: "range", min: 50, max: 140, step: 1, unit: "%" },
    { key: "faceZoom", label: "圆窗里画面放大(精修版)", type: "range", min: 1, max: 2.5, step: 0.05, unit: "×" },
  ],
  Component: DemoTour,
};

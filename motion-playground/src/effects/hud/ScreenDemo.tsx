import { useLayoutEffect, useRef, type CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { easeOutExpo, useEnter } from "../useAnimation";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo } from "./MediaImg";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";
import { useStageRatio, useStageSize } from "../../stage";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { screenDemoCamGeom, screenDemoOut, screenDemoPip } from "./libraryCamGeom";

export interface ScreenDemoParams {
  theme: "dark" | "light";
  corner: "br" | "bl";
  /** 演示窗方向:横屏大窗(默认)/ 竖屏窄窗(竖版录屏铺满不留黑边) */
  orient?: "landscape" | "portrait";
  /**
   * 演示窗比例:auto = 跟着「演示窗方向」走老布局(默认,老编排行为不变);
   * 选了具体比例就按它算窗口几何,窗宽由 winSize 决定、水平居中。
   */
  winRatio?: "auto" | "16:9" | "9:16" | "4:3" | "1:1";
  /** 演示窗大小:占画布的百分比(横向比例吃宽度,竖向比例吃高度) */
  winSize?: number;
  title: string;
  videoSrc: string;
  clipStart?: number;
  clipEnd?: number;
  /** 口播视频(H264):填了就把"满屏缩角"运镜直接烤进导出,成片不用再对位 */
  camSrc?: string;
  /** 全屏纯色底:盖住底下的原片,不留"口播影子"(none = 旧行为,透出原片) */
  bg?: "mist" | "cream" | "dark" | "none";
  accent: string;
  showRing: boolean;
  /** 分段变焦:一行「起秒|焦点X%|焦点Y%|倍率|过渡秒」 */
  zooms?: string;
  /** 快进带过:一行一段「卡内起秒|跳过录屏多少秒」,那 0.35 秒里录屏飞快过去、角上亮「▶▶」 */
  skips?: string;
  offsetX?: number;
  offsetY?: number;
  /** 人物框相对落角的位置，独立于录屏窗。 */
  camOffsetX?: number;
  camOffsetY?: number;
  /** 口播小窗大小(%,只在精修版生效):100 = 400×534 */
  camSize?: number;
  /** 时间轴导出时由 renderCard 注入:卡片 start(秒),录屏从此刻起算 */
  __start?: number;
}

/** 导出模式下视频不自动播,由导出脚本逐帧 seek */
const IS_EXPORT =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("export") === "1";


/** 分段变焦:一行一段「起秒|焦点X%|焦点Y%|倍率|过渡秒」,顺序生效 */
function zoomState(zooms: string | undefined, elapsed: number, ease: (t: number) => number) {
  let zx = 50, zy = 50, zk = 1;
  for (const line of (zooms ?? "").split(/[\n;]/)) {
    const seg = line.trim();
    if (!seg) continue;
    const [t, x, y, k, d] = seg.split("|").map((s) => parseFloat(s.trim()));
    if (!Number.isFinite(t) || elapsed < t) continue;
    const f = ease(Math.max(0, Math.min(1, (elapsed - t) / Math.max(0.1, d || 0.7))));
    zx += ((Number.isFinite(x) ? x : 50) - zx) * f;
    zy += ((Number.isFinite(y) ? y : 50) - zy) * f;
    zk += ((Number.isFinite(k) ? k : 1) - zk) * f;
  }
  return { zx, zy, zk };
}


/* ============ 录屏快进 ============
   录屏里不重要的部分 0.35 秒快进过去,角上亮「▶▶」。实现:按跳过点把录屏切成几段,
   每段一个 FxVideo(起播秒 / 倍速各自算好,预览和导出走同一套对位),当前段可见。 */
const FF_DUR = 0.35;
function skipSegments(skips: string | undefined, clip: number) {
  const segs: { s: number; p: number; r: number }[] = [{ s: 0, p: clip, r: 1 }];
  const list = (skips ?? "")
    .split(/[\n;]/)
    .map((l) => l.split("|").map((x) => parseFloat(x.trim())))
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > 0)
    .sort((x, y) => x[0] - y[0]);
  for (const [at, len] of list) {
    const last = segs[segs.length - 1];
    if (at < last.s) continue;
    const p = last.p + (at - last.s) * last.r;
    segs.push({ s: at, p, r: len / FF_DUR }, { s: at + FF_DUR, p: p + len, r: 1 });
  }
  return segs;
}
/** 编辑器按项目时间解码。在跳段的 0.35 秒内，浏览器无需支持几十倍原生播放速率。 */
function ScreenVideoPreview({ src, time, style }: { src: string; time: number; style: CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null);
  const wanted = useRef(time);
  const sync = () => {
    const video = ref.current;
    if (!video || !video.readyState || video.seeking || !Number.isFinite(video.duration)) return;
    const next = Math.max(0, Math.min(wanted.current, video.duration - 0.001));
    if (Math.abs(video.currentTime - next) > 0.001) video.currentTime = next;
  };
  useLayoutEffect(() => { wanted.current = time; sync(); }, [src, time]);
  return <video ref={ref} src={src} muted playsInline preload="auto" style={style} onLoadedMetadata={sync} onSeeked={sync} />;
}
function SkipVideo({ src, t, start, clipStart, clipEnd, skips, accent, style }: { src: string; t: number; start: number; clipStart?: number; clipEnd?: number; skips?: string; accent: string; style?: CSSProperties }) {
  const clip = Math.max(0, clipStart || 0);
  const end = clipEnd && clipEnd > clip ? clipEnd : undefined;
  const segs = skipSegments(skips, clip);
  if (segs.length === 1) return <FxVideo src={src} tStart={start} clipStart={clipStart} clipEnd={clipEnd} loop style={style} />;
  const active = segs.findLast(segment => segment.s <= t) ?? segs[0];
  const sourceTime = active.p + Math.max(0, t - active.s) * active.r;
  const videoStyle: CSSProperties = { width: "100%", height: "100%", objectFit: "cover", ...style };
  const ff = segs.find((g) => g.r > 1 && t >= g.s - 0.05 && t < g.s + FF_DUR + 0.25);
  const flick = ff ? 0.82 + 0.18 * Math.abs(Math.sin(t * 60)) : 1;
  return (
    <>
      <div style={{ position: "absolute", inset: 0, filter: active.r > 1 ? `brightness(${flick.toFixed(3)}) blur(1.5px)` : undefined }}>
        {IS_EXPORT
          ? <FxVideo src={src} tStart={start + active.s} clipStart={end ? Math.min(active.p, Math.max(clip, end - 0.001)) : active.p} clipEnd={end} rate={active.r} style={videoStyle} />
          : <ScreenVideoPreview src={src} time={end ? Math.min(sourceTime, end - 0.001) : sourceTime} style={videoStyle} />}
      </div>
      {ff && (
        <div style={{ position: "absolute", right: 24, top: 20, zIndex: 3, display: "flex", alignItems: "center", gap: 10, padding: "10px 18px", borderRadius: 12, background: "rgba(11,12,16,.82)", color: "#fff", fontSize: 30, fontWeight: 900, border: `2px solid ${accent}`, opacity: Math.min(1, (t - ff.s + 0.05) / 0.08) * Math.min(1, (ff.s + FF_DUR + 0.25 - t) / 0.12) }}>
          <span style={{ color: accent, letterSpacing: -6 }}>▶▶</span>
          <span>快进</span>
        </div>
      )}
    </>
  );
}

/* ============ 精修版(醒目开「垫底板 / 精修·无底板」时) ============
   照隔离 Opus 原作逐拍移植:口播先缓起再弹簧缩进角落小窗(几何在 camGeom 的
   screenDemoCamGeom,画布预览和这里烤入导出共用),演示窗等人缩到八成再升起,
   录屏骨架逐层浮现;推近前光标划过去点一下,焦点框收紧再推;结尾窗收走、人回满屏。 */

const sdClamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sdLerp = (a: number, b: number, p: number) => a + (b - a) * p;
// 进度先比端点:没有结束时间时 b 是 Infinity,直接相除会得 NaN
const sdSeg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const sdEio = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const sdEo = (p: number) => 1 - Math.pow(1 - p, 3);
const sdEo5 = (p: number) => 1 - Math.pow(1 - p, 5);

/** 三套窗口配色:跟全屏底走(透明底时跟「底色」走) */
const SD_PAL = {
  mist: { bg1: "#f4f6f9", bg2: "#e6eaf0", dot: "rgba(30,40,60,.07)", win: "#ffffff", bar: "#f3f4f7", line: "rgba(20,30,50,.08)", sk1: "#e9ecf2", sk2: "#dfe3ea", sk3: "#cfd5df", ink: "#1d2433", shadow: "rgba(30,45,80,.18)" },
  cream: { bg1: "#f6f1e8", bg2: "#ebe3d4", dot: "rgba(80,60,30,.08)", win: "#fffdf9", bar: "#f5f0e7", line: "rgba(70,50,20,.09)", sk1: "#efe8dc", sk2: "#e6ddce", sk3: "#d6cab5", ink: "#2d2618", shadow: "rgba(80,60,30,.18)" },
  dark: { bg1: "#1a1d24", bg2: "#0f1115", dot: "rgba(255,255,255,.05)", win: "#20242c", bar: "#272b34", line: "rgba(255,255,255,.07)", sk1: "#2a2f39", sk2: "#323844", sk3: "#3e4552", ink: "#e9edf4", shadow: "rgba(0,0,0,.5)" },
};
type SdPal = (typeof SD_PAL)["mist"];

/** 录屏占位骨架(设计尺寸 1328×747,不带文字):[x,y,w,h,色,圆角,出场序,描边] */
type SkRect = [number, number, number, number, string, number, number, boolean?];
const SD_CW = 1328, SD_CH = 747;
const SD_SKEL: SkRect[] = (() => {
  const r: SkRect[] = [[0, 0, 232, 747, "bar", 0, 0], [24, 26, 120, 14, "sk3", 7, 1]];
  for (let k = 0; k < 7; k++) {
    r.push([24, 80 + k * 46, 22, 22, k === 1 ? "acc" : "sk2", 6, 2 + k]);
    r.push([58, 86 + k * 46, k === 1 ? 120 : 90 + ((k * 37) % 60), 10, k === 1 ? "sk3" : "sk2", 5, 2 + k]);
  }
  r.push([24, 640, 184, 72, "sk1", 12, 10]);
  r.push([264, 24, 260, 16, "sk3", 8, 3], [264, 52, 180, 10, "sk2", 5, 4], [1060, 22, 104, 40, "sk1", 10, 4, true], [1176, 22, 124, 40, "acc", 10, 5]);
  r.push([264, 96, 560, 315, "sk1", 14, 5], [290, 122, 200, 12, "sk2", 6, 6], [290, 152, 508, 232, "grad", 10, 6]);
  r.push([348, 286, 154, 56, "win", 12, 7, true], [362, 300, 28, 28, "acc", 8, 7], [400, 304, 84, 9, "sk3", 5, 7], [400, 320, 58, 7, "sk2", 4, 7]);
  r.push([848, 96, 452, 315, "sk1", 14, 6]);
  for (let k = 0; k < 5; k++) {
    r.push([872, 124 + k * 54, 110, 10, "sk2", 5, 7 + k]);
    r.push([872, 142 + k * 54, 404 - ((k * 53) % 140), 18, "win", 6, 7 + k, true]);
  }
  r.push([264, 436, 1036, 286, "sk1", 14, 9]);
  const segs = [[400, 300], [716, 180], [912, 240], [1168, 108]];
  for (let k = 0; k < 4; k++) {
    r.push([288, 466 + k * 60, 90, 12, "sk2", 6, 10 + k]);
    segs.forEach((g, j) => {
      const off = (k * 71 + j * 43) % 90;
      r.push([g[0] + off * (j ? 0.5 : 0), 458 + k * 60, g[1] - off * 0.6, 30, k === 0 && j === 1 ? "accsoft" : "sk2", 7, 10 + k]);
    });
  }
  return r;
})();

/** 分段变焦:逐段缓动到「焦点 / 倍率」,返回当前焦点(0~1)和倍率 */
function sdZoom(zooms: string | undefined, t: number, spd = 1) {
  let fx = 0.5, fy = 0.5, k = 1;
  const segs: { t: number; x: number; y: number; k: number }[] = [];
  for (const line of (zooms ?? "").split(/[\n;]/)) {
    const seg = line.trim();
    if (!seg) continue;
    const [st, x, y, kk, d] = seg.split("|").map((v) => parseFloat(v.trim()));
    if (!Number.isFinite(st)) continue;
    const tx = (Number.isFinite(x) ? x : 50) / 100, ty = (Number.isFinite(y) ? y : 50) / 100, tk = Number.isFinite(kk) ? kk : 1;
    segs.push({ t: st, x: tx, y: ty, k: tk });
    if (t <= st) continue;
    const f = sdEio(sdSeg(t, st, st + Math.max(0.1, d || 0.7) / spd));
    fx += (tx - fx) * f;
    fy += (ty - fy) * f;
    k += (tk - k) * f;
  }
  return { fx, fy, k, segs };
}

function ScreenDemoPlate({ params, playToken }: EffectProps<ScreenDemoParams>) {
  // 无底板:去掉小窗里「说话中」音量条的深色胶囊,改用投影托住;演示窗和全屏底是内容本身,保留
  const bare = usePlateBare();
  const ratio = useStageRatio();
  const { w: SW, h: SH } = useStageSize();
  const V = ratio === "v";
  const tp = params as ScreenDemoParams & { __end?: number; __start?: number; __t?: number };
  const t = useCardElapsed(tp, playToken);
  const spd = usePlateSpeed(); // 动画速度:变焦起点 zooms 的秒数不动,其余动作按 ta=t*spd 加快;口播小窗运镜在 camGeom.ts(共用)没动
  const ta = t * spd;
  // 有 __end 才退场:卡片时长 = __end − __start;没有就一直停着
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const { out0 } = screenDemoOut(D);
  const acc = ACCENT_VAR[params.accent] ?? ACCENT_VAR.blue;
  const bgKey = params.bg ?? "mist";
  const pal: SdPal = SD_PAL[bgKey === "none" ? (params.theme === "light" ? "mist" : "dark") : bgKey];
  const color = (c: string) =>
    c === "acc" ? acc : c === "accsoft" ? `color-mix(in srgb, ${acc} 55%, ${pal.sk2})` : c === "grad" ? `linear-gradient(135deg, ${pal.sk2}, ${pal.sk1})` : (pal as Record<string, string>)[c];

  // ---- 镜头(和画布预览同一个函数)----
  const g = screenDemoCamGeom(params, ratio, t, D);
  const P = screenDemoPip(params, ratio);
  const pip = sdClamp(1 - (g.w - P.w) / (SW - P.w));
  // 「显示口播落位框」关掉:小窗那圈强调色描边不画(投影保留,小窗本身还在)
  const ringOn = params.showRing === false ? 0 : sdSeg(ta, 1.0, 1.6) * (1 - sdSeg(t, out0, out0 + 0.3));
  const breathe = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(ta * 3.1));
  const micOn = sdSeg(ta, 1.3, 1.8) * (1 - sdSeg(t, out0 - 0.1, out0 + 0.2));

  // ---- 演示窗几何:避开小窗(按默认落位算,拖人物框不挤窗)----
  const P0 = screenDemoPip({ corner: params.corner, camSize: params.camSize }, ratio);
  const gap = 48;
  const reg = V
    ? { x0: 48, x1: SW - 48, y0: 120, y1: P0.y - gap }
    : params.corner === "bl"
      ? { x0: P0.x + P0.w + gap, x1: SW - 72, y0: 72, y1: SH - 72 }
      : { x0: 72, x1: P0.x - gap, y0: 72, y1: SH - 72 };
  const custom = !!params.winRatio && params.winRatio !== "auto";
  const A = custom
    ? (() => { const [aw, ah] = params.winRatio!.split(":").map(Number); return (aw || 16) / (ah || 9); })()
    : params.orient === "portrait" ? 9 / 16 : 16 / 9;
  const BAR = 44;
  // 演示窗大小:精修版不管比例选没选都生效。默认 82 = 正好填满小窗旁边那块;
  // 往大拉可以盖到小窗后面(人物小窗永远在上层),只防出画
  const fit = Math.max(40, Math.min(100, params.winSize ?? 82)) / 82;
  const vwMax = Math.min(SW - 96, (SH - 96 - BAR) * A);
  const vw = Math.round(Math.min(vwMax, Math.min(reg.x1 - reg.x0, (reg.y1 - reg.y0 - BAR) * A) * fit));
  const vh = Math.round(vw / A);
  const winH = vh + BAR;
  const winX = Math.round(Math.min(SW - 48 - vw, Math.max(48, (reg.x0 + reg.x1 - vw) / 2)));
  const winY = Math.round(Math.min(SH - 48 - winH, Math.max(V ? reg.y0 : 48, (reg.y0 + reg.y1 - winH) / 2 - (V ? 0 : 26))));

  const wi = sdEo5(sdSeg(ta, 0.75, 1.6));
  const wo = sdEio(sdSeg(t, out0 - 0.1, out0 + 0.4));
  const winOp = sdSeg(ta, 0.75, 1.15) * (1 - wo);
  const wy = (1 - wi) * 70 + wo * 40;
  const ws = sdLerp(0.94, 1, wi) - wo * 0.05;

  // ---- 窗里的录屏 / 占位骨架 + 推近 ----
  const z = sdZoom(params.zooms, t, spd);
  const c = sdClamp(z.k - 1);
  const fxp = z.fx * vw, fyp = z.fy * vh;
  const tx = Math.min(0, Math.max(vw - vw * z.k, sdLerp(fxp, vw / 2, c) - fxp * z.k));
  const ty = Math.min(0, Math.max(vh - vh * z.k, sdLerp(fyp, vh / 2, c) - fyp * z.k));
  const hasVideo = !!params.videoSrc;
  const skS = Math.max(vw / SD_CW, vh / SD_CH);
  const skX = (vw - SD_CW * skS) / 2, skY = (vh - SD_CH * skS) / 2;

  // 占位时演一遍「光标划过去点一下 → 焦点框收紧 → 推近」;真录屏自带光标,不画
  const push = z.segs.find((s) => s.k > 1);
  const back = push ? z.segs.find((s) => s.t > push.t) : undefined;
  const tz = push ? push.t : Infinity;
  const tBack = back ? back.t : out0 - 0.2;
  const TX = push ? push.x * vw : 0, TY = push ? push.y * vh : 0;
  const cur = (() => {
    const pts: [number, number, number][] = [[1.5 / spd, vw * 0.74, vh * 0.8], [tz - 0.35 / spd, TX + 6, TY + 4], [tBack + 0.1 / spd, TX + 6, TY + 4], [tBack + 1.2 / spd, vw * 0.91, vh * 0.05]];
    if (t <= pts[0][0]) return [pts[0][1], pts[0][2]];
    for (let k = 0; k < pts.length - 1; k++) {
      const [a, x0, y0] = pts[k], [b, x1, y1] = pts[k + 1];
      if (t <= b) {
        const p = sdEio(sdSeg(t, a, b));
        return [sdLerp(x0, x1, p), sdLerp(y0, y1, p) + Math.sin(p * Math.PI) * (k === 0 ? -60 : 40) * (vw / SD_CW)];
      }
    }
    return [pts[3][1], pts[3][2]];
  })();
  const showCur = !hasVideo && !!push && tz > 1.9;
  const press = showCur ? Math.exp(-Math.pow(((t - (tz - 0.2 / spd)) * spd) / 0.07, 2)) : 0;
  const rp = sdSeg(t, tz - 0.2 / spd, tz + 0.4 / spd);
  const rs = (10 + sdEo(rp) * 90) * (vw / SD_CW);
  const fIn = sdEo(sdSeg(t, tz - 0.2 / spd, tz + 0.25 / spd)), fOut = sdEio(sdSeg(t, tBack, tBack + 0.4 / spd));
  const fPad = sdLerp(26, 10, fIn) * (vw / SD_CW);
  const fW = 154 * (vw / SD_CW), fH = 56 * (vw / SD_CW);
  const curScale = vw / SD_CW;
  const sec = Math.max(0, Math.floor(t - 0.6));
  const recTime = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

  return (
    <div
      className="hud sd-plate"
      data-corner={params.corner}
      style={{ position: "absolute", left: 0, top: 0, width: SW, height: SH, fontFamily: '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif', ...offsetVars(params) }}
    >
      {bgKey !== "none" && (
        <div
          style={{
            position: "absolute", inset: 0,
            background: `radial-gradient(circle at 1px 1px, ${pal.dot} 1.2px, transparent 1.6px) 0 0/28px 28px, radial-gradient(120% 90% at 30% 20%, ${pal.bg1} 0%, ${pal.bg2} 100%)`,
          }}
        />
      )}

      {/* 演示窗 */}
      <div
        data-fx-role="frame"
        style={{
          position: "absolute", left: winX, top: winY, width: vw, height: winH, borderRadius: 18, background: pal.win,
          boxShadow: `0 1px 0 ${pal.line} inset, 0 0 0 1px ${pal.line}, 0 30px 80px -20px ${pal.shadow}, 0 8px 24px -8px ${pal.shadow}`,
          overflow: "hidden", transformOrigin: "50% 60%", opacity: winOp,
          transform: `translate(var(--hud-ox, 0px), var(--hud-oy, 0px)) translateY(${wy.toFixed(2)}px) scale(${ws.toFixed(4)})`,
        }}
      >
        <div style={{ position: "absolute", left: 0, top: 0, right: 0, height: BAR, background: pal.bar, borderBottom: `1px solid ${pal.line}`, display: "flex", alignItems: "center", padding: "0 18px", boxSizing: "border-box" }}>
          {["#ff5f57", "#febc2e", "#28c840"].map((bg) => (
            <span key={bg} style={{ width: 12, height: 12, borderRadius: "50%", marginRight: 8, background: bg }} />
          ))}
          <span data-fx-role="label" style={{ position: "absolute", left: 120, right: 120, textAlign: "center", fontSize: 17, fontWeight: 600, color: pal.ink, letterSpacing: ".02em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {params.title}
          </span>
          <span style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 600, color: acc, fontVariantNumeric: "tabular-nums", background: `color-mix(in srgb, ${acc} 10%, transparent)`, padding: "5px 11px 5px 9px", borderRadius: 999 }}>
            <span style={{ width: 9, height: 9, borderRadius: "50%", background: acc, opacity: Math.cos(ta * Math.PI * 2) > -0.2 ? 1 : 0.51 }} />
            {recTime}
          </span>
        </div>
        <div style={{ position: "absolute", left: 0, top: BAR, width: vw, height: vh, overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 0, top: 0, width: vw, height: vh, transformOrigin: "0 0", transform: `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${z.k.toFixed(4)})` }}>
            {hasVideo ? (
              <SkipVideo src={params.videoSrc} t={t} start={params.__start ?? 0} clipStart={params.clipStart} clipEnd={params.clipEnd} skips={params.skips} accent={acc} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <div style={{ position: "absolute", left: skX, top: skY, width: SD_CW, height: SD_CH, transformOrigin: "0 0", transform: `scale(${skS.toFixed(4)})` }}>
                {SD_SKEL.map(([x, y, w, h, col, r, i, border], k) => {
                  const p = sdEo(sdSeg(ta, 1.0 + i * 0.045, 1.5 + i * 0.045));
                  const isTarget = k === SD_SKEL.findIndex((s) => s[0] === 348 && s[1] === 286);
                  return (
                    <div key={k} style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: r, background: color(col), boxShadow: border ? `inset 0 0 0 1px ${pal.line}` : undefined, opacity: p, transform: `translateY(${((1 - p) * 12).toFixed(2)}px)${isTarget ? ` scale(${(1 - 0.04 * press).toFixed(4)})` : ""}` }} />
                  );
                })}
                {/* 时间线播放头 */}
                <div style={{ position: "absolute", left: 560 + ((Math.max(0, ta - 1) * 58) % 700), top: 448, width: 3, height: 266, borderRadius: 2, background: acc, opacity: sdEo(sdSeg(ta, 1.54, 2.04)) }} />
              </div>
            )}
            {showCur && (
              <>
                <div style={{ position: "absolute", left: TX - fW / 2 - fPad, top: TY - fH / 2 - fPad, width: fW + fPad * 2, height: fH + fPad * 2, border: `3px solid ${acc}`, borderRadius: 16, boxSizing: "border-box", boxShadow: `0 0 0 8px color-mix(in srgb, ${acc} 16%, transparent)`, opacity: fIn * (1 - fOut) }} />
                <div style={{ position: "absolute", left: TX - rs / 2, top: TY - rs / 2, width: rs, height: rs, borderRadius: "50%", border: `2px solid ${acc}`, boxSizing: "border-box", opacity: rp > 0 && rp < 1 ? (1 - rp) * 0.9 : 0 }} />
                <svg viewBox="0 0 24 24" style={{ position: "absolute", left: cur[0] - 4, top: cur[1] - 3, width: 30 * Math.max(0.7, curScale), height: 30 * Math.max(0.7, curScale), filter: "drop-shadow(0 3px 4px rgba(0,0,0,.25))", opacity: sdSeg(ta, 1.4, 1.8) * (1 - sdSeg(t, tBack + 1.1 / spd, tBack + 1.3 / spd)), transform: `scale(${(1 - 0.18 * press).toFixed(4)})` }}>
                  <path d="M4 2.5 L4 19 L8.6 14.8 L11.6 21.2 L14.4 20 L11.5 13.7 L17.8 13.4 Z" fill="#11151c" stroke="#fff" strokeWidth={1.6} strokeLinejoin="round" />
                </svg>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 口播烤入导出:同一条运镜曲线(预览里由画布的真口播走这条线) */}
      {IS_EXPORT && params.camSrc && (
        <FxVideo src={params.camSrc} tStart={0} style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r, objectFit: "cover", zIndex: 6, pointerEvents: "none" }} />
      )}
      {/* 小窗描边 + 阴影 + 说话音量条:z 7 压在画布的口播小窗之上 */}
      <div
        data-drag-x="camOffsetX"
        data-drag-y="camOffsetY"
        style={{
          position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r, zIndex: 7, pointerEvents: params.showRing ? "auto" : "none",
          boxShadow: `0 ${24 * pip}px ${60 * pip}px -${10 * pip}px rgba(10,20,40,${(0.35 * pip).toFixed(3)}), 0 0 0 ${pip > 0.01 ? 1 : 0}px rgba(255,255,255,${(0.5 * pip).toFixed(3)})`,
        }}
      >
        <div style={{ position: "absolute", inset: 0, borderRadius: "inherit", boxShadow: `inset 0 0 0 3px ${acc}`, opacity: ringOn * 0.85 * breathe }} />
        {(!IS_EXPORT || !!params.camSrc) && (
          <div style={{ position: "absolute", left: 16, bottom: 16, height: 34, padding: "0 12px", borderRadius: 999, display: "flex", alignItems: "center", gap: 4, background: bare ? undefined : "rgba(15,18,25,.55)", backdropFilter: bare ? undefined : "blur(8px)", filter: bare ? BARE_SHADOW : undefined, opacity: micOn, transform: `translateY(${((1 - sdEo(micOn)) * 10).toFixed(2)}px)` }}>
            {[0, 1, 2, 3, 4].map((k) => {
              const v = 0.5 + 0.5 * Math.sin(ta * (7.3 + k * 1.7) + k * 1.9) * Math.sin(ta * (2.3 + k * 0.6) + k);
              return <i key={k} style={{ display: "block", width: 4, borderRadius: 2, background: "#fff", height: 6 + 14 * Math.abs(v) }} />;
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function ScreenDemo(props: EffectProps<ScreenDemoParams>) {
  const emph = useEmph();
  return emph === "plate" ? <ScreenDemoPlate {...props} /> : <ScreenDemoClassic {...props} />;
}

function ScreenDemoClassic({ params, playToken }: EffectProps<ScreenDemoParams>) {
  const { corner, orient, title, videoSrc, camSrc, bg, accent, showRing, winRatio, winSize } =
    params;
  const { w: SW, h: SH } = useStageSize();
  const V = useStageRatio() === "v";
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as unknown as { __t?: number; __start?: number }, playToken);
  const zm = zoomState((params as any).zooms, elapsed, easeOutExpo);

  // 演示窗几何:选了具体比例就自己算(水平居中,竖版偏上、横版垂直居中),
  // 留 auto 就走老的 CSS 布局 —— 老编排一行不动
  const custom = !!winRatio && winRatio !== "auto";
  const winVars = custom
    ? (() => {
        const [aw, ah] = winRatio!.split(":").map(Number);
        const a = (aw || 16) / (ah || 9);
        const size = Math.max(40, Math.min(100, winSize ?? 82)) / 100;
        // 横向比例吃画布宽度,竖向比例吃高度 —— 这样滑杆推到 100% 不会溢出
        const w = a >= 1 ? Math.round(SW * size) : Math.round(SH * size * a);
        const h = a >= 1 ? Math.round((SW * size) / a) : Math.round(SH * size);
        return {
          ["--sdw-x" as string]: `${Math.round((SW - w) / 2)}px`,
          ["--sdw-y" as string]: `${V ? Math.round(SH * 0.1) : Math.round((SH - h) / 2)}px`,
          ["--sdw-w" as string]: `${w}px`,
          ["--sdw-h" as string]: `${h}px`,
        };
      })()
    : {};

  return (
    <div
      className={`hud sd ${entered ? "is-in" : ""}`}
      data-corner={corner}
      data-orient={orient ?? "landscape"}
      data-bg={bg ?? "mist"}
      data-win={custom ? "custom" : undefined}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ["--sd-cam-x" as string]: `${Number(params.camOffsetX) || 0}px`,
        ["--sd-cam-y" as string]: `${Number(params.camOffsetY) || 0}px`,
        ...winVars, ...offsetVars(params),
      }}
    >
      {/* 全屏纯色底:独占全屏卡,盖住底下原片(口播画面只留在小窗里) */}
      <div className="sd-backdrop" />
      {/* 大演示窗:几乎满屏、3D 轻倾斜,等口播缩角后升起 */}
      <div data-fx-role="frame" className="sd-win">
        <div className="sd-bar">
          <span className="sd-dot r" />
          <span className="sd-dot y" />
          <span className="sd-dot g" />
          <span data-fx-role="label" className="sd-title">{title}</span>
          <span className="sd-live">REC</span>
        </div>
        <div className="sd-screen">
          <div
            className="sd-zoom"
            style={{ transform: `scale(${zm.zk.toFixed(3)})`, transformOrigin: `${zm.zx.toFixed(1)}% ${zm.zy.toFixed(1)}%` }}
          >
          {videoSrc ? (
            <SkipVideo src={videoSrc} t={elapsed} start={params.__start ?? 0} clipStart={params.clipStart} clipEnd={params.clipEnd} skips={params.skips} accent={ACCENT_VAR[accent] ?? ACCENT_VAR.orange} />
          ) : (
            <div className="sd-empty">
              <div className="sd-empty-bars">
                <span /><span /><span />
              </div>
              {!IS_EXPORT && (
                <div className="sd-empty-hint">
                  把录屏放进 public/demo/,右栏填「/demo/文件名.mp4」
                </div>
              )}
            </div>
          )}
          </div>
        </div>
      </div>

      {/* 口播烤入导出:满屏起步 → 缩进角落,起点画面与底下原片相同,接管无痕。
          只在导出时渲染;预览里由 Canvas 的 PIP 实时演示同一运镜 */}
      {IS_EXPORT && camSrc && <FxVideo className="sd-cam" src={camSrc} tStart={0} />}

      {/* 口播落位框:标出 3:4 小窗位置,成片时口播画面对齐这里(已烤入则不显示) */}
      {showRing && !camSrc && (
        <div className="sd-ring" data-drag-x="camOffsetX" data-drag-y="camOffsetY" title="拖动人物框" />
      )}
    </div>
  );
}

export const screenDemoDef: EffectDef<ScreenDemoParams> = {
  id: "screen-demo",
  /** 不吃「卡片大小」:全屏演示运镜 */
  scalable: false,
  name: "ScreenDemo",
  description: "录屏演示运镜 · 口播缩角 + 大窗 3D 展示",
  tags: ["3D 浮屏", "取景重构"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    corner: "br",
    orient: "landscape",
    winRatio: "auto",
    winSize: 82,
    camSize: 100,
    title: "你的软件画面 — 录屏演示",
    videoSrc: "",
    clipStart: 0,
    clipEnd: 0,
    camSrc: "",
    bg: "dark",
    accent: "blue",
    showRing: true,
    zooms: "",
    skips: "",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "bg",
      label: "全屏底(盖住原片,不留口播影子)",
      type: "select",
      options: [
        { label: "雾白", value: "mist" },
        { label: "米色", value: "cream" },
        { label: "暗色", value: "dark" },
        { label: "透明(透出原片)", value: "none" },
      ],
    },
    {
      key: "corner",
      label: "口播落角",
      type: "select",
      options: [
        { label: "右下", value: "br" },
        { label: "左下", value: "bl" },
      ],
    },
    {
      key: "orient",
      label: "演示窗方向(仅当下面「比例」= 跟着方向走时生效)",
      type: "select",
      options: [
        { label: "横屏大窗", value: "landscape" },
        { label: "竖屏窄窗(竖版录屏铺满)", value: "portrait" },
      ],
    },
    { key: "camSize", label: "口播小窗大小(精修版生效)", type: "range", min: 60, max: 180, step: 1, unit: "%" },
    { key: "camOffsetX", label: "人物框横向位置", type: "range", min: -1920, max: 1920, step: 1, unit: "px" },
    { key: "camOffsetY", label: "人物框纵向位置", type: "range", min: -1920, max: 1920, step: 1, unit: "px" },
    {
      key: "winRatio",
      label: "演示窗比例(选了具体比例就盖过上面的方向)",
      type: "select",
      options: [
        { label: "跟着方向走(默认)", value: "auto" },
        { label: "16:9 电脑录屏", value: "16:9" },
        { label: "9:16 手机录屏", value: "9:16" },
        { label: "4:3 窗口", value: "4:3" },
        { label: "1:1 方形", value: "1:1" },
      ],
    },
    { key: "winSize", label: "演示窗大小(精修版直接生效;原版要先选具体比例)", type: "range", min: 40, max: 100, step: 1, unit: "%" },
    { key: "title", label: "窗口标题", type: "text" },
    { key: "videoSrc", label: "录屏路径(/demo/xxx.mp4)", type: "text" },
    { key: "clipStart", label: "录屏起播秒", type: "range", min: 0, max: 600, step: 0.01, unit: "s" },
    { key: "clipEnd", label: "录屏截止秒（0＝播到结尾）", type: "range", min: 0, max: 600, step: 0.01, unit: "s" },
    { key: "camSrc", label: "口播视频(烤进导出)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    { key: "zooms", label: "分段变焦(一行:起秒|X%|Y%|倍率|过渡秒)", type: "textarea", rows: 2 },
    { key: "skips", label: "快进带过(一行:卡内起秒|跳过录屏多少秒)", type: "textarea", rows: 2 },
    { key: "showRing", label: "显示口播落位框", type: "toggle" },
    ...OFFSET_CONTROLS,
  ],
  videoSourceEnd(key, params, elapsed) {
    if (key !== "videoSrc" || typeof params.skips !== "string" || !params.skips.trim()) return;
    const clip = Math.max(0, Number(params.clipStart) || 0);
    const segments = skipSegments(params.skips, clip);
    const active = segments.findLast(segment => segment.s <= elapsed)!;
    return active.p + (elapsed - active.s) * active.r;
  },
  Component: ScreenDemo,
};

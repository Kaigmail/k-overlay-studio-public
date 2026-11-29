import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo, isVideoSrc, MediaImg } from "./MediaImg";
import { imgRetry } from "./imgRetry";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, THEME_OPTIONS } from "./accent";

export interface GhostVideoParams {
  theme: "dark" | "light";
  /** 参考视频/录屏/网页截图路径(视频预览循环播,导出按时间轴对位) */
  src: string;
  clipEnd?: number;
  side: "left" | "right";
  /** 距顶(px) */
  top: number;
  /** 宽度(px),高度按素材比例自适应 */
  w: number;
  /** 整体透明度:0.7-0.9 之间"在场但不压人脸" */
  opacity: number;
  /** 四边羽化宽度(px):0 = 硬边 */
  feather: number;
  /** 3D 倾斜(度):屏幕绕竖轴转,靠人一侧退远;0 = 正对镜头 */
  tilt: number;
  /** 描边粗细(px,0 = 无边框);全屏铺 B-roll/demo 时给画面收个边 */
  edge?: number;
  /** 描边颜色:gold 金 / accent 强调色 / white 白 */
  edgeColor?: "gold" | "accent" | "white";
  /** 从素材的第几秒开始播:接着前一张卡的进度往下演,而不是从头重播 */
  clipStart?: number;
  /** 精修版:相框标题(空 = 不显示) */
  title?: string;
  /** 精修版:底部说明,交代素材来历(空 = 不显示) */
  note?: string;
  /** 精修版:画面窗口比例;素材按比例完整放进去,不裁切 */
  frame?: "16:9" | "4:3" | "1:1" | "9:16";
  offsetX?: number;
  offsetY?: number;
  __start?: number;
}

/**
 * 幽灵参考视频:素材半透明浮在场景里,直接融进口播画面,
 * 无边框无底板,四边羽化 + 半透明,展示参考内容但不完全盖住背景和人。
 * 用途:引用别人的视频/网页/文档滚动录屏,比 proof-shot 更"氛围",
 * 适合"我看到了这个东西"而非"这是证据"的场景。
 */
function GhostVideoClassic({ params, playToken }: EffectProps<GhostVideoParams>) {
  const { src, side, top, w, opacity, feather, tilt, edge, edgeColor } = params;
  const EDGE: Record<string, string> = { gold: "#e0ad5a", accent: "var(--hud-acc)", white: "rgba(255,255,255,0.85)" };
  const entered = useEnter(playToken);

  return (
    <div
      className={`hud gsv gsv--${side} ${entered ? "is-in" : ""}`}
      style={{
        ["--gsv-top" as string]: `${top}px`,
        ["--gsv-w" as string]: `${w}px`,
        ["--gsv-op" as string]: opacity,
        ["--gsv-f" as string]: `${feather}px`,
        ["--gsv-rot" as string]: `${side === "right" ? -(tilt ?? 0) : (tilt ?? 0)}deg`,
        ["--gsv-edge" as string]: `${edge ?? 0}px`,
        ["--gsv-edge-c" as string]: EDGE[edgeColor ?? "gold"] ?? EDGE.gold,
        ...offsetVars(params),
      }}
    >
      {src && <MediaImg src={src} className="gsv-media" tStart={params.__start} clipStart={params.clipStart} clipEnd={params.clipEnd} />}
    </div>
  );
}

// ── 精修版(醒目·垫底板 / 新动效·无底板):照参考作品「参考视频叠加层」逐拍移植 ──
// 素材本身不动(不裁切、不调色、不遮挡),精修的是相框:横线展开的卡身、取景角标、进度条、录制点。
// 卡片本来的核心表达「素材半透明、羽化融进画面」保留:相框中间是镂空的窗,素材按 opacity / feather 参数叠在画面上。
const GV_PAD_X = 22;
const GV_PAD_T = 16;
const GV_PAD_B = 18;
const GV_HEAD_PB = 10;
const GV_FOOT_PT = 16;
const GV_FACE_X = 700; // 横版人脸左缘约 720:左锚点卡右缘不过这条线(右锚点对称,左缘不过 1220)
const GV_MARGIN = 48; // 不出画:离画面边至少 48px
const GV_V_HALF_BOT = 900; // 竖版半让档:卡挂在顶部 96 到 900 之间
const GV_PLATE = "rgba(16,16,19,0.945)";
const GV_INK = "#F3EEE6";
const GV_RED = "#FF5A3C"; // 录制点固定红
const GV_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const GV_MONO = '"SF Mono", Menlo, Consolas, monospace';
const GV_AR: Record<string, number> = { "16:9": 16 / 9, "4:3": 4 / 3, "1:1": 1, "9:16": 9 / 16 };
// 角标 / 进度条颜色跟「描边颜色」参数走;金色用参考作品的琥珀
const GV_EDGE: Record<string, { c: string; glow: string }> = {
  gold: { c: "#FFB547", glow: "rgba(255,181,71,0.28)" },
  accent: { c: "var(--hud-acc)", glow: "color-mix(in srgb, var(--hud-acc) 28%, transparent)" },
  white: { c: "rgba(255,255,255,0.9)", glow: "rgba(255,255,255,0.28)" },
};

// 进度函数先比端点:没有 __end 时退场时刻是 Infinity,直接相除会得 NaN
const gvProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const gvClamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const gvOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const gvOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const gvInCubic = (x: number) => x * x * x;
const gvOutBack = (x: number) => {
  const c = 1.6;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
const f3 = (x: number) => x.toFixed(3);
const gvMMSS = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** 粗量字宽(排版用,不求精确) */
function gvTextW(s: string, fs: number, ls = 0) {
  let w = 0;
  for (const c of Array.from(s)) {
    const code = c.codePointAt(0) ?? 0;
    const em = code > 0x2e80 ? 1 : /[A-Z]/.test(c) ? 0.68 : /[a-z0-9]/.test(c) ? 0.56 : c === " " ? 0.3 : 0.45;
    w += em * fs + ls;
  }
  return w;
}

/** 一行放不下先换两行(按 CSS 自然断行:不拆英文单词、行首不放标点),两行还放不下再缩字号 */
function gvFit(text: string, avail: number, fs: number, min: number, ls = 0) {
  const one = gvTextW(text, fs, ls);
  if (one <= avail) return { fs, lines: 1 };
  let f = fs;
  while (f > min && gvTextW(text, f, ls * (f / fs)) > 2 * avail * 0.9) f -= 0.5;
  return { fs: Math.max(min, f), lines: 2 };
}

/** 没有素材时的通用占位:一段正在播放的动画画面(不含任何文字),由 t 驱动 */
function GvPlaceholder({ t }: { t: number }) {
  const k = t % 12;
  const ring = gvOutExpo(gvProg(k, 0.2, 1.6));
  const tri = gvOutBack(gvProg(k, 0.5, 1.3));
  return (
    <svg width="100%" height="100%" viewBox="0 0 600 337.5" preserveAspectRatio="xMidYMid slice" style={{ position: "absolute", inset: 0, display: "block" }}>
      <defs>
        <linearGradient id="gvSky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1B2A6B" />
          <stop offset=".55" stopColor="#5B2C83" />
          <stop offset="1" stopColor="#E0603F" />
        </linearGradient>
        <radialGradient id="gvSun" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#FFE3A3" />
          <stop offset="1" stopColor="#FFB547" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gvSweep" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="600" height="337.5" fill="url(#gvSky)" />
      <circle cx={(430 - k * 6).toFixed(2)} cy={(140 + Math.sin(k * 0.6) * 6).toFixed(2)} r="120" fill="url(#gvSun)" />
      <g
        fill="none"
        stroke="#fff"
        strokeOpacity={f3(0.35 * ring)}
        transform={`translate(300 168) scale(${f3(0.4 + 0.6 * ring)}) rotate(${(k * 4).toFixed(2)}) translate(-300 -168)`}
      >
        <circle cx="300" cy="168" r="40" />
        <circle cx="300" cy="168" r="80" />
        <circle cx="300" cy="168" r="120" />
      </g>
      {Array.from({ length: 9 }, (_, i) => (
        <rect
          key={i}
          x={(((i * 71 + k * (40 + i * 9)) % 680) - 40).toFixed(2)}
          y={30 + i * 33}
          width={14 + ((i * 37) % 22)}
          height="4"
          rx="2"
          fill="#fff"
          fillOpacity={0.15 + 0.1 * (i % 3)}
        />
      ))}
      <rect x={(-200 + ((k * 260) % 900)).toFixed(2)} y="0" width="160" height="337.5" fill="url(#gvSweep)" />
      {/* 原作这里是片头标题字;换成不带话题的播放符号 */}
      <path
        d="M-16 -20 L22 0 L-16 20 Z"
        fill="#fff"
        fillOpacity={f3(0.85 * gvProg(k, 0.5, 1.0))}
        transform={`translate(300 168) scale(${f3(0.85 + 0.15 * tri)})`}
      />
    </svg>
  );
}

function GhostVideoPlate({ params, playToken }: EffectProps<GhostVideoParams>) {
  // 新动效·无底板:去掉深色卡身(相框底色)和内描边;素材、取景角标、进度条、录制点、标签描边保留,字加投影、次要字调亮
  const bare = usePlateBare();
  const { src, side, w, opacity, feather, tilt, edge, edgeColor } = params;
  const tp = params as GhostVideoParams & { __end?: number; scale?: number; __scale?: number; vTier?: string };
  const tRaw = useCardElapsed(params, playToken);
  const ratio: string = useStageRatio();
  const vertical = ratio === "v";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(D);
  const t = Math.max(0, Math.min(tRaw, D));
  const spd = usePlateSpeed(); // 动画速度:无卡点参数,t 仍是真实秒(时间码/进度/素材播放不动),动作用 ts=t*spd,退场按真实结束时刻
  const ts = t * spd;
  const OUT = D - 0.5 / spd;
  const right = side === "right";
  const m = right ? -1 : 1; // 左侧往左收、右侧往右收
  const ec = GV_EDGE[edgeColor ?? "gold"] ?? GV_EDGE.gold;
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();
  const isVideo = !src || isVideoSrc(src); // 没素材时的占位也按「一段视频」处理,有进度条

  // ── 时间码 / 进度:素材从 clipStart 起播;总长取 clipEnd,没有就用卡片时长 ──
  const clip0 = Math.max(0, params.clipStart ?? 0);
  const vt = clip0 + t;
  const total = (params.clipEnd ?? 0) > clip0 ? (params.clipEnd as number) : fin ? clip0 + D : 0;
  const p = total > 0 ? gvClamp(vt / total) : (t % 12) / 12;

  // ── 构图:人脸线只按默认大小 / 默认位置算(拖开、拉大锁宽);不出画按真实大小和偏移算 ──
  const s = Math.max(0.2, (Number(tp.scale) || 1) * (Number(tp.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const vHalf = vertical && tp.vTier === "half";
  const faceW = vertical ? Infinity : GV_FACE_X - 120; // 默认位置下卡宽上限(左右对称)
  const outW = right ? (SW - 120 + ox - GV_MARGIN) / s : (SW - GV_MARGIN - 120 - ox) / s;
  const maxW = Math.min(faceW, outW);
  const ar = GV_AR[params.frame ?? "16:9"] ?? GV_AR["16:9"];

  // 头尾两行先按最宽排一次估高,定下窗口大小后再按真实宽度排
  const layoutText = (W: number) => {
    const inner = W - GV_PAD_X * 2 - 12;
    const tagW = gvTextW("REF", 15, 0.9) + 22;
    const tt = title ? gvFit(title, inner - 24 - tagW - 12, 28, 20, 0.56) : null;
    const tcW = isVideo ? gvTextW(total > 0 ? "00:00 / 00:00" : "00:00", 18, 1.08) : 0;
    const nt = note ? gvFit(note, inner - tcW - (tcW ? 16 : 0), 22, 18) : null;
    const headH = Math.max(34, tt ? tt.lines * tt.fs * 1.25 : 0) + GV_HEAD_PB;
    const metaH = Math.max(nt ? nt.lines * nt.fs * 1.35 : 0, isVideo ? 26 : 0);
    const footH = isVideo ? GV_FOOT_PT + 4 + 12 + metaH : metaH > 0 ? GV_FOOT_PT + metaH : 0;
    return { tt, nt, headH, footH, chrome: GV_PAD_T + headH + footH + GV_PAD_B };
  };
  const pre = layoutText(maxW);
  const hvOut = (SH - 96) / s - pre.chrome;
  const hvMax = vHalf ? Math.min(hvOut, GV_V_HALF_BOT - 96 - pre.chrome) : hvOut;
  const wParam = w > 0 ? w : Infinity;
  const Wv = Math.round(Math.max(160, Math.min(maxW - GV_PAD_X * 2, hvMax * ar, wParam)));
  const Hv = Wv / ar;
  const W = Wv + GV_PAD_X * 2;
  const L = layoutText(W);
  const H = L.chrome + Hv;
  // 竖直方向不出画:太靠上/下就整体挪回画内
  const top0 = vHalf ? 96 + oy : SH / 2 + oy - (H * s) / 2;
  const bot0 = top0 + H * s;
  const shiftY = top0 < 24 ? 24 - top0 : bot0 > SH - 24 ? SH - 24 - bot0 : 0;

  // ── 进场 0–0.95s(照搬 renderAt) ──
  const aCard = gvOutExpo(gvProg(ts, 0.0, 0.6)); // 卡片从一条横线展开
  const aHead = gvOutCubic(gvProg(ts, 0.3, 0.75));
  const aBr = gvOutBack(gvProg(ts, 0.45, 0.85));
  const aFoot = gvOutCubic(gvProg(ts, 0.5, 0.95));
  // ── 退场:最后 0.5s,角标先散开,卡片再上下对合、往外滑走 ──
  const xBr = fin ? gvInCubic(gvProg(t, OUT, OUT + 0.2 / spd)) : 0;
  const xCard = fin ? gvInCubic(gvProg(t, OUT + 0.08 / spd, D)) : 0;
  const openInset = 50 * (1 - aCard) + 50 * xCard;
  const cardOp = Math.min(gvProg(ts, 0, 0.15), fin ? 1 - gvProg(t, D - 0.12 / spd, D) : 1);
  const cardTx = m * (-36 * (1 - aCard) - 48 * xCard);
  const cardSc = 1 - 0.03 * xCard;

  // 录制点:轻微呼吸
  const pulse = 0.5 + 0.5 * Math.sin(ts * Math.PI * 1.6);
  // 取景角标:进场从外扩处吸附,停留时缓慢一张一合,退场先外扩消失
  const breathe = 2.5 * Math.sin(ts * Math.PI * 0.8);
  const off = 9 + 20 * (1 - aBr) + breathe * aBr + 24 * xBr;
  const bo = gvClamp(aBr) * (1 - xBr);

  // ── 素材:完整放进窗口(contain,不裁切不变形),透明度 / 羽化照卡片参数 ──
  const fpx = Math.max(0, Math.min(feather ?? 0, Math.min(Wv, Hv) * 0.45));
  const mask = fpx > 0
    ? `linear-gradient(90deg, transparent 0, #000 ${fpx}px, #000 calc(100% - ${fpx}px), transparent 100%), linear-gradient(180deg, transparent 0, #000 ${fpx}px, #000 calc(100% - ${fpx}px), transparent 100%)`
    : undefined;
  const mStyle: CSSProperties = {
    position: "absolute", left: 0, top: 0, width: "100%", height: "100%", objectFit: "contain", display: "block",
    ...(mask ? { WebkitMaskImage: mask, WebkitMaskComposite: "source-in", maskImage: mask, maskComposite: "intersect" } : {}),
  };
  const tStart = params.__start ?? 0;
  let media: ReactNode;
  if (!src) media = <GvPlaceholder t={ts} />;
  else if (isVideoSrc(src)) media = <FxVideo src={src} tStart={tStart} clipStart={params.clipStart} clipEnd={params.clipEnd} style={mStyle} />;
  else media = <img src={src} alt="" onError={imgRetry(src)} style={mStyle} />;

  const textLayer: CSSProperties = bare ? { filter: BARE_SHADOW } : {};
  const dim = (a: number) => `rgba(243,238,230,${bare ? 0.88 : a})`;
  const brk = (i: number): CSSProperties => {
    const Lf = i % 2 === 0;
    const T = i < 2;
    const b = `3px solid ${ec.c}`;
    return {
      position: "absolute", width: 26, height: 26, boxSizing: "border-box", opacity: f3(bo),
      ...(Lf ? { left: -off, borderLeft: b } : { right: -off, borderRight: b }),
      ...(T ? { top: -off, borderTop: b } : { bottom: -off, borderBottom: b }),
      [`border${T ? "Top" : "Bottom"}${Lf ? "Left" : "Right"}Radius`]: 8,
    } as CSSProperties;
  };
  const rot = right ? -(tilt ?? 0) : tilt ?? 0;

  return (
    <div
      className={`hud gsx hud-anchor hud-anchor--${right ? "right" : "left"} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出,退场由照搬的收走动作负责;右锚点从右边缘缩放,拉大往左长
      style={{ ...offsetVars(params), opacity: 1, transformOrigin: right ? "right center" : undefined, fontFamily: GV_FONT, color: GV_INK }}
    >
      <div
        style={{
          width: W, height: H, transformOrigin: right ? "right center" : "left center",
          // 卡片原有的 3D 倾斜:靠人一侧退远(tilt=0 时正对镜头,和参考作品一样)
          transform: `${shiftY ? `translateY(${(shiftY / s).toFixed(2)}px) ` : ""}${rot ? `perspective(1500px) rotateY(${rot}deg)` : ""}` || undefined,
        }}
      >
        <div
          data-fx-role="frame"
          style={{
            position: "relative", width: W, height: H, boxSizing: "border-box", padding: `${GV_PAD_T}px ${GV_PAD_X}px ${GV_PAD_B}px`,
            borderRadius: 18, overflow: "hidden",
            clipPath: `inset(${openInset.toFixed(3)}% 0 ${openInset.toFixed(3)}% 0 round 18px)`,
            opacity: f3(cardOp),
            transform: `translateX(${cardTx.toFixed(2)}px) scale(${f3(cardSc)})`,
          }}
        >
          {/* 标题行:录制点 + 标题 + REF 标签 */}
          <div
            data-fx-role="label"
            style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", height: L.headH, padding: `0 6px ${GV_HEAD_PB}px`, boxSizing: "border-box", ...textLayer }}
          >
            <div
              style={{
                width: 12, height: 12, borderRadius: "50%", background: GV_RED, marginRight: 12, flex: "none",
                opacity: f3(aHead * (0.55 + 0.45 * pulse)),
                boxShadow: `0 0 0 ${(2 + 5 * pulse).toFixed(2)}px rgba(255,90,60,${f3(0.25 * (1 - pulse) * aHead)})`,
              }}
            />
            {L.tt && (
              <div
                style={{
                  fontSize: L.tt.fs, fontWeight: 700, letterSpacing: "0.02em", lineHeight: 1.25, minWidth: 0,
                  whiteSpace: L.tt.lines === 1 ? "nowrap" : "normal", lineBreak: "strict", overflowWrap: "normal",
                  opacity: f3(aHead), transform: `translateY(${(10 * (1 - aHead)).toFixed(2)}px)`,
                }}
              >
                {title}
              </div>
            )}
            <div
              style={{
                marginLeft: "auto", paddingLeft: 12, flex: "none",
                opacity: f3(aHead * (1 - xBr)), transform: `translateX(${(16 * (1 - aHead)).toFixed(2)}px)`,
              }}
            >
              <div style={{ fontFamily: GV_MONO, letterSpacing: "0.06em", fontSize: 15, color: dim(0.6), border: `1px solid ${dim(bare ? 0.45 : 0.25)}`, padding: "5px 10px", borderRadius: 999, whiteSpace: "nowrap" }}>
                REF
              </div>
            </div>
          </div>
          {/* 画面窗口:素材本体,不裁不遮;非无底板时窗外一圈用阴影铺成深色卡身,窗里镂空让素材的透明度/羽化透出画面 */}
          <div
            style={{
              position: "relative", zIndex: 0, width: Wv, height: Hv, borderRadius: 6,
              boxShadow: bare ? undefined : `0 0 0 3000px ${GV_PLATE}`,
              outline: edge ? `${edge}px solid ${ec.c}` : undefined,
            }}
          >
            <div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: 6, opacity: opacity ?? 1 }}>{media}</div>
            {[0, 1, 2, 3].map((i) => <div key={i} style={brk(i)} />)}
          </div>
          {/* 底栏:进度条从左划出 + 说明 + 时间码 */}
          {L.footH > 0 && (
            <div style={{ position: "relative", zIndex: 1, padding: `${GV_FOOT_PT}px 6px 0`, ...textLayer }}>
              {isVideo && (
                <div style={{ position: "relative", height: 4, background: `rgba(243,238,230,${bare ? 0.3 : 0.14})`, borderRadius: 2, transformOrigin: "left center", transform: `scaleX(${f3(aFoot)})` }}>
                  <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(p * 100).toFixed(3)}%`, background: ec.c, borderRadius: 2 }} />
                  <div
                    style={{
                      position: "absolute", top: "50%", left: `${(p * 100).toFixed(3)}%`, width: 12, height: 12, margin: "-6px 0 0 -6px", borderRadius: "50%",
                      background: "#FFF4E0", boxShadow: `0 0 0 4px ${ec.glow}`, opacity: f3(aFoot),
                    }}
                  />
                </div>
              )}
              <div
                style={{
                  display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16, marginTop: isVideo ? 12 : 0,
                  opacity: f3(aFoot), transform: `translateY(${(8 * (1 - aFoot)).toFixed(2)}px)`,
                }}
              >
                <div
                  style={{
                    fontSize: L.nt?.fs ?? 22, color: "rgba(243,238,230,0.88)", lineHeight: 1.35, minWidth: 0,
                    whiteSpace: L.nt && L.nt.lines > 1 ? "normal" : "nowrap", lineBreak: "strict", overflowWrap: "normal",
                  }}
                >
                  {note}
                </div>
                {isVideo && (
                  <div style={{ fontFamily: GV_MONO, letterSpacing: "0.06em", fontSize: 18, color: dim(0.65), whiteSpace: "nowrap", flex: "none" }}>
                    <b style={{ color: GV_INK, fontWeight: 600 }}>{gvMMSS(vt)}</b>
                    {total > 0 ? ` / ${gvMMSS(total)}` : ""}
                  </div>
                )}
              </div>
            </div>
          )}
          {/* 卡身内描边 */}
          {!bare && <div style={{ position: "absolute", inset: 0, borderRadius: 18, boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.07)", zIndex: 2, pointerEvents: "none" }} />}
        </div>
      </div>
    </div>
  );
}

function GhostVideo(props: EffectProps<GhostVideoParams>) {
  return useEmph() === "plate" ? <GhostVideoPlate {...props} /> : <GhostVideoClassic {...props} />;
}

export const ghostVideoDef: EffectDef<GhostVideoParams> = {
  id: "ghost-video",
  name: "GhostVideo",
  description: "幽灵参考视频 · 半透明+四边羽化融进画面,展示素材不压人脸",
  tags: ["玻璃虚化", "3D 浮屏"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    src: "",
    clipStart: 0,
    clipEnd: 0,
    side: "right",
    top: 110,
    w: 820,
    opacity: 0.82,
    feather: 90,
    tilt: 14,
    edge: 0,
    edgeColor: "gold",
    title: "参考片段",
    note: "",
    frame: "16:9",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    { key: "src", label: "素材路径(视频/图)", type: "text", accept: "video/*,image/*" },
    { key: "clipStart", label: "素材起播秒（视频）", type: "range", min: 0, max: 600, step: 0.01, unit: "s" },
    { key: "clipEnd", label: "素材截止秒（0＝播到结尾）", type: "range", min: 0, max: 600, step: 0.01, unit: "s" },
    {
      key: "side",
      label: "落位",
      type: "select",
      options: [
        { label: "右侧", value: "right" },
        { label: "左侧", value: "left" },
      ],
    },
    { key: "top", label: "距顶", type: "range", min: 0, max: 600, step: 10, unit: "px" },
    { key: "w", label: "宽度", type: "range", min: 160, max: 1400, step: 20, unit: "px" },
    { key: "opacity", label: "透明度", type: "range", min: 0.4, max: 1, step: 0.02, unit: "" },
    { key: "feather", label: "边缘羽化", type: "range", min: 0, max: 200, step: 10, unit: "px" },
    { key: "tilt", label: "3D 倾斜", type: "range", min: 0, max: 30, step: 1, unit: "°" },
    { key: "edge", label: "描边粗细(0 = 无边框)", type: "range", min: 0, max: 12, step: 1, unit: "px" },
    {
      key: "edgeColor",
      label: "描边颜色",
      type: "select",
      options: [
        { label: "金色", value: "gold" },
        { label: "强调色", value: "accent" },
        { label: "白", value: "white" },
      ],
    },
    { key: "title", label: "相框标题(精修版,空 = 不显示)", type: "text" },
    { key: "note", label: "底部说明(精修版,空 = 不显示)", type: "text" },
    {
      key: "frame",
      label: "画面比例(精修版)",
      type: "select",
      options: [
        { label: "16:9 横屏", value: "16:9" },
        { label: "4:3", value: "4:3" },
        { label: "1:1 方形", value: "1:1" },
        { label: "9:16 竖屏", value: "9:16" },
      ],
    },
    ...OFFSET_CONTROLS,
  ],
  Component: GhostVideo,
};

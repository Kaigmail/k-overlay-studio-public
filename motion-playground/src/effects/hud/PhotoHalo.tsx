import { useId } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo, isVideoSrc, MediaImg } from "./MediaImg";
import { imgRetry } from "./imgRetry";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "./accent";

export interface PhotoHaloParams {
  img1?: string;
  img2?: string;
  img3?: string;
  img4?: string;
  img5?: string;
  img6?: string;
  /** 逐张弹入间隔 */
  stepMs?: number;
  /** 绕人公转一圈的秒数(0 = 不转) */
  orbitSec?: number;
  /** 原地摆动幅度(px,0 = 不摆) */
  bob?: number;
  /** 精修版:左上角眉题(空 = 不显示) */
  title?: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
}

/** 六张卡的基准角(均分一圈)+ 各自宽度/歪斜 */
const SLOTS = [
  { a0: -2.62, w: 250, r: -6 },
  { a0: -1.57, w: 220, r: 4 },
  { a0: -0.52, w: 235, r: -3 },
  { a0: 0.52, w: 235, r: 5 },
  { a0: 1.57, w: 240, r: -5 },
  { a0: 2.62, w: 225, r: 6 },
];

/**
 * 照片环绕(素材光环):最多 6 张圆角照片绕着人物缓缓公转
 * (椭圆轨道,转到下方近、转到上方远,近大远小),外加轻微摆动——
 * 一堆素材/案例/截图"集体亮相"的开场时刻。
 * 人物会被部分卡片盖住:配合剪映"智能抠像"把人叠回最上层,
 * 就是"照片绕着人转"的效果(和终端背景板同一打法)。
 */
function PhotoHaloClassic({ params, playToken }: EffectProps<PhotoHaloParams>) {
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as any, playToken); // 秒
  const { stepMs, orbitSec, bob } = params;
  const imgs = [params.img1, params.img2, params.img3, params.img4, params.img5, params.img6];
  const step = stepMs ?? 260;
  const spin =
    orbitSec && orbitSec > 0 ? (elapsed / orbitSec) * Math.PI * 2 : 0;
  const amp = bob ?? 10;

  return (
    <div className={`hud pho ${entered ? "is-in" : ""}`} style={offsetVars(params)}>
      {SLOTS.map((s, i) => {
        const src = imgs[i]?.trim();
        const a = s.a0 + spin;
        // 椭圆轨道:人物在中心;下方(sin>0)近、上方远 → 近大远小
        const x = 50 + 41 * Math.cos(a);
        const y = 56 + 30 * Math.sin(a);
        const depth = (Math.sin(a) + 1) / 2; // 0 远(上) → 1 近(下)
        const wob = amp ? Math.sin(elapsed * 1.4 + i * 2.1) * amp : 0;
        return (
          <div
            className="pho-slot"
            key={i}
            style={{
              left: `${x}%`,
              top: `${y}%`,
              width: s.w,
              zIndex: Math.round(10 + depth * 10),
              transform: `translate(-50%, -50%) translateY(${wob.toFixed(1)}px) rotate(${s.r}deg) scale(${(0.8 + 0.28 * depth).toFixed(3)})`,
            }}
          >
            <div data-fx-role="frame" className="pho-card" style={{ transitionDelay: entered ? `${i * step}ms` : "0ms" }}>
              {src ? (
                <MediaImg src={src} tStart={(params as any).__start} />
              ) : (
                <span className="pho-empty">图 {i + 1}</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── 精修版(醒目·垫底板 / 新动效·无底板):照参考作品「照片环绕」逐拍移植 ──
// 素材本身不动(不裁切、不调色、不变形),精修的是相框(暖白卡纸边 + 双层投影)、弹入、落定光环、序号标签、
// 停留时的慢公转 + 错相位浮动轻摆;照片转到后半圈、和人脸区重叠时淡出,像绕到人脑后。
// 照片张数 = 填了的照片数(1–6 张均匀排在轨道上);一张都没填时用 6 张无文字的抽象占位图。
const PH_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const PH_MONO = '"SF Mono", Menlo, Consolas, monospace';
const PH_GOLD = "#ffd166";
const PH_SIZE = [1.0, 0.92, 0.96, 0.86, 0.9, 0.94];
const PH_TILT = [-4, 5, 3, -6, 4, -3];

// 进度函数先比端点:没有 __end 时退场时刻是 Infinity,直接相除会得 NaN
const phCl = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const phProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const phSS = (a: number, b: number, x: number) => {
  const k = phProg(x, a, b);
  return k * k * (3 - 2 * k);
};
const phEO = (x: number) => 1 - Math.pow(1 - phCl(x), 3);
const phEI = (x: number) => Math.pow(phCl(x), 3);
const phSpring = (u: number) => (u <= 0 ? 0 : u >= 1.6 ? 1 : 1 - Math.exp(-5.5 * u) * Math.cos(9 * u));
const f3 = (x: number) => x.toFixed(3);
const DEG = Math.PI / 180;

/** 粗量字宽(排版用,不求精确) */
function phTextW(s: string, fs: number, ls = 0) {
  let w = 0;
  for (const c of Array.from(s)) {
    const code = c.codePointAt(0) ?? 0;
    const em = code > 0x2e80 ? 1 : /[A-Z]/.test(c) ? 0.68 : /[a-z0-9]/.test(c) ? 0.56 : c === " " ? 0.3 : 0.45;
    w += em * fs + ls;
  }
  return w;
}

/** 一行放不下先换两行(CSS 自然断行),两行还放不下再缩字号 */
function phFit(text: string, avail: number, fs: number, min: number, lsEm = 0) {
  if (phTextW(text, fs, fs * lsEm) <= avail) return { fs, lines: 1 };
  let f = fs;
  while (f > min && phTextW(text, f, f * lsEm) > 2 * avail * 0.9) f -= 0.5;
  return { fs: Math.max(min, f), lines: 2 };
}

/** 没填照片时的占位:6 张不带任何文字、不绑话题的抽象构图(4:3) */
function PhPlaceholder({ k, uid }: { k: number; uid: string }) {
  const g = `${uid}g${k}`;
  const sv = (body: ReactNode, defs?: ReactNode) => (
    <svg viewBox="0 0 400 300" width="100%" height="100%" style={{ display: "block" }}>
      {defs && <defs>{defs}</defs>}
      {body}
    </svg>
  );
  switch (k % 6) {
    case 0:
      return sv(
        <>
          <rect width="400" height="300" fill={`url(#${g})`} />
          <circle cx="270" cy="140" r="52" fill="#fff3c4" />
          <path d="M0 230 L110 160 L200 215 L290 140 L400 225 V300 H0Z" fill="#7a3b5e" />
        </>,
        <linearGradient id={g} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff7e5f" /><stop offset="1" stopColor="#feb47b" /></linearGradient>,
      );
    case 1:
      return sv(
        <>
          <rect width="400" height="300" fill="#0f1b2d" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <circle key={i} cx={70 + i * 52} cy={150 + 60 * Math.sin(i * 1.3)} r={14 + (i % 3) * 10} fill={i === 3 ? "#46d39a" : "#3d6bff"} fillOpacity={0.85} />
          ))}
        </>,
      );
    case 2:
      return sv(
        <>
          <rect width="400" height="300" fill="#f1ece2" />
          <rect x="0" y="0" width="160" height="300" fill="#1d3557" />
          <circle cx="250" cy="120" r="80" fill="#e63946" />
          <rect x="200" y="190" width="170" height="70" fill="#f4a261" />
        </>,
      );
    case 3:
      return sv(
        <>
          <rect width="400" height="300" fill="#1a1625" />
          {[0, 1, 2, 3, 4].map((i) => (
            <path key={i} d={`M0 ${80 + i * 36} C 100 ${40 + i * 36}, 300 ${130 + i * 36}, 400 ${80 + i * 36}`} fill="none" stroke={["#b388ff", "#5ee6c9", "#ff8fab", "#ffd166", "#7f9cf5"][i]} strokeWidth="10" strokeLinecap="round" />
          ))}
        </>,
      );
    case 4:
      return sv(
        <>
          <rect width="400" height="300" fill="#ffd166" />
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3, 4].map((c) => <rect key={`${r}-${c}`} x={40 + c * 66} y={40 + r * 58} width="48" height="40" rx="8" fill="#16181f" fillOpacity={(r + c) % 3 === 0 ? 0.85 : 0.18} />),
          )}
        </>,
      );
    default:
      return sv(
        <>
          <rect width="400" height="300" fill={`url(#${g})`} />
          <circle cx="200" cy="150" r="96" fill="#fff" fillOpacity="0.55" />
          <circle cx="200" cy="150" r="56" fill="#7f9cf5" />
        </>,
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a1c4fd" /><stop offset="1" stopColor="#c2e9fb" /></linearGradient>,
      );
  }
}

function PhotoHaloPlate({ params, playToken }: EffectProps<PhotoHaloParams>) {
  // 新动效·无底板:去掉序号的深色胶囊(序号改成金色药丸);照片相框、光环、轨道线是内容保留,字加投影
  const bare = usePlateBare();
  const tp = params as PhotoHaloParams & { __end?: number; vTier?: string };
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:每张的起点(stepMs)和起止秒数不动,弹入/退场/眉题等动作按它加快(轨道公转有自己的 orbitSec,不动)
  const ratio: string = useStageRatio();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const vertical = ratio === "v";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直转
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(tRaw, D));
  const OUT = D - 0.5 / spd;

  // ── 素材:填了几张就排几张;一张没填用 6 张占位 ──
  const srcs = [params.img1, params.img2, params.img3, params.img4, params.img5, params.img6].map((x) => (x ?? "").trim()).filter(Boolean);
  const n = srcs.length || 6;
  const step = Math.max(0, params.stepMs ?? 260) / 1000;
  const degPerSec = (params.orbitSec ?? 36) > 0 ? 360 / (params.orbitSec as number) : 0;
  const amp = Math.max(0, params.bob ?? 10);
  const sway = 1.2 * Math.min(1, amp / 10);
  const title = (params.title ?? "").trim();

  // ── 轨道几何:以人脸为中心的扁椭圆(横版照原作;竖版按竖版人脸位置重算,半让档人像下移) ──
  const SW = vertical ? 1080 : ratio === "4:3" ? 1440 : 1920;
  const SH = vertical ? 1920 : 1080;
  const vHalf = vertical && tp.vTier === "half";
  const k = SW / 1920;
  const G = vertical
    ? { cx: 540, cy: vHalf ? 1450 : 1150, rx: 360, ry: vHalf ? 260 : 300, W: 240, H: 180, faceHalf: 200, fy0: vHalf ? 900 : 560, fy1: vHalf ? 1480 : 1180 }
    : { cx: SW / 2, cy: 575, rx: 820 * k, ry: 290, W: 300 * Math.max(0.8, k), H: 225 * Math.max(0.8, k), faceHalf: 270 * k, fy0: -40, fy1: 740 };
  const { cx: CX, cy: CY, rx: RX, ry: RY, W, H } = G;

  // 基准角:均匀排一圈,正前方(0°=最下方)先弹入,离正前方越远越晚,最后一张从人脑后绕出来;
  // 张数少时整体错开到两侧,别让一半照片一直藏在脸后
  const start = n === 1 ? -40 : n === 2 ? -60 : -12;
  const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
  const base = Array.from({ length: n }, (_, j) => start + (j * 360) / n).sort((a, b) => Math.abs(wrap(a)) - Math.abs(wrap(b)));

  // ── 轨道线 ──
  const outG = phEI(phProg(t, OUT, D));
  const oIn = phEO((t * spd) / 0.9);
  const oOp = oIn * (1 - outG);
  const osc = 0.9 + 0.1 * oIn;
  const maskId = `${uid}fm`;
  const blurId = `${uid}fz`;
  const gradId = `${uid}og`;

  // ── 眉题 ──
  const tg = phEO(phProg(t, 0.15 / spd, 0.75 / spd));
  const tgo = 1 - phEO(phProg(t, D - 0.55 / spd, D - 0.2 / spd));
  const barW = 260 * phEO(phProg(t, 0.35 / spd, 1.15 / spd));
  const tagL = vertical ? 64 : 96 * k;
  const tagT = vertical ? 140 : 92;
  const tagMax = vertical ? SW - 128 : Math.max(240, 700 * k - tagL); // 横版右缘不过人脸线 x≈700
  const tf = title ? phFit(title, tagMax, 40, 30, 0.06) : null;
  const pad2 = (x: number) => String(x).padStart(2, "0");

  const textShadow: CSSProperties = bare ? { filter: BARE_SHADOW } : {};

  const cards = base.map((b, i) => {
    const st = i * step;
    const u = (t - st) * spd; // 自本张起点起的动作秒数(按 1 倍速计)
    let th = (b - degPerSec * t) * DEG;
    // 退场:逆序轻微错开,沿轨道加速 + 收向圆心
    const ex = phEI(phProg(t, OUT + ((n - 1 - i) * 0.025) / spd, OUT + ((n - 1 - i) * 0.025 + 0.36) / spd));
    th -= ex * 28 * DEG;
    const d = Math.cos(th);
    const x = CX + RX * Math.sin(th) * (1 - 0.35 * ex);
    let y = CY + RY * d * (1 - 0.35 * ex);
    y += amp * Math.sin((2 * Math.PI * t * spd) / 2.6 + i * 1.1); // 轻微上下浮动
    const depth = (d + 1) / 2;
    const s = (0.6 + 0.4 * depth) * PH_SIZE[i % 6];
    // 弹入:弹簧缩放 + 歪斜回正 + 微上抬
    const pin = phCl(u / 0.18);
    const popS = u <= 0 ? 0 : 0.35 + 0.65 * phSpring(u * 1.6);
    const rot = PH_TILT[i % 6] + (1 - phEO(u / 0.7)) * (i % 2 ? 14 : -14) + sway * Math.sin((2 * Math.PI * t * spd) / 3.4 + i);
    const lift = (1 - phEO(u / 0.6)) * 36;
    // 绕到人脑后:后半圈和人脸区重叠时淡出
    const hw = (W * s) / 2;
    const behind = d < 0 ? 1 - phSS(G.faceHalf - 20, G.faceHalf + 80, Math.abs(x - CX) - hw * 0.3) : 0;
    const op = pin * (1 - behind) * (1 - ex) * (0.78 + 0.22 * depth);
    const fs = s * popS * (1 - 0.45 * ex);
    // 落定瞬间的白色光环
    const rg = phCl((u - 0.12) / 0.5);
    const ringO = u > 0.12 && u < 0.62 ? (1 - rg) * 0.9 : 0;
    // 序号标签:只在前半圈出现,反向缩放保证字号稳定
    const capIn = phEO((u - 0.35) / 0.4);
    const capO = phSS(-0.4, 0, d) * capIn * (1 - phEI(phProg(t, D - 0.6 / spd, D - 0.35 / spd)));
    const src = srcs[i];
    // 按原比例完整显示:4:3 正好 W×H;方图、竖图以高 H 为限,超宽图最宽 1.3W
    const mStyle: CSSProperties = { display: "block", maxWidth: W * 1.3, maxHeight: H, width: "auto", height: "auto" };
    const media = !src ? (
      <div style={{ width: W, height: H }}><PhPlaceholder k={i} uid={uid} /></div>
    ) : isVideoSrc(src) ? (
      <FxVideo src={src} tStart={params.__start ?? 0} style={mStyle} />
    ) : (
      <img src={src} alt="" onError={imgRetry(src)} style={mStyle} />
    );
    return (
      <div key={i} style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, zIndex: Math.round(100 + d * 100), opacity: f3(op), transform: `translate(${x.toFixed(2)}px, ${(y + lift).toFixed(2)}px)` }}>
        <div style={{ position: "absolute", left: 0, top: 0, transform: `translate(-50%, -50%) rotate(${rot.toFixed(2)}deg) scale(${fs.toFixed(4)})` }}>
          {/* 相框:暖白卡纸边 + 双层投影;素材按原比例完整放进去 */}
          <div
            data-fx-role="frame"
            style={{
              position: "relative", padding: 9, background: "#fbfaf7", borderRadius: 18,
              boxShadow: "0 22px 46px rgba(10,14,30,.34), 0 4px 10px rgba(10,14,30,.22), inset 0 0 0 1px rgba(0,0,0,.06)",
            }}
          >
            <div style={{ borderRadius: 11, overflow: "hidden" }}>{media}</div>
            <div style={{ position: "absolute", inset: 0, borderRadius: 20, border: "2px solid #fff", opacity: f3(ringO), transform: `scale(${f3(1 + 0.16 * phEO(rg))})` }} />
            <div
              data-fx-role="label"
              style={{
                position: "absolute", left: "50%", top: "100%", marginTop: 18, whiteSpace: "nowrap", transformOrigin: "50% 0",
                opacity: f3(capO),
                transform: `translateX(-50%) translateY(${((1 - capIn) * 8).toFixed(1)}px) rotate(${(-rot).toFixed(2)}deg) scale(${f3((1 / Math.max(fs, 0.3)) * 0.9)})`,
                font: `700 18px/1 ${PH_MONO}`, letterSpacing: "0.04em", borderRadius: 999,
                ...(bare
                  ? { padding: "6px 10px", background: PH_GOLD, color: "#16181f", filter: BARE_SHADOW }
                  : { padding: "8px 14px", background: "rgba(16,18,28,.78)", color: PH_GOLD, boxShadow: "0 6px 16px rgba(0,0,0,.25)" }),
              }}
            >
              {pad2(i + 1)}
            </div>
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
        transform: "translate(var(--hud-ox, 0px), var(--hud-oy, 0px)) scale(var(--hud-scale, 1))", fontFamily: PH_FONT,
      }}
    >
      <svg width={SW} height={SH} viewBox={`0 0 ${SW} ${SH}`} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <filter id={blurId} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40" /></filter>
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width={SW} height={SH}>
            <rect width={SW} height={SH} fill="#fff" />
            <rect x={CX - G.faceHalf} y={G.fy0} width={G.faceHalf * 2} height={G.fy1 - G.fy0} rx={G.faceHalf * 0.74} fill="#000" filter={`url(#${blurId})`} />
          </mask>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".25" />
            <stop offset="1" stopColor="#fff" stopOpacity=".85" />
          </linearGradient>
        </defs>
        <g mask={`url(#${maskId})`}>
          <ellipse cx={CX} cy={CY} rx={f3(RX * osc)} ry={f3(RY * osc)} fill="none" stroke={`url(#${gradId})`} strokeWidth="2" strokeDasharray="2 12" strokeLinecap="round" strokeDashoffset={(-t * spd * 18).toFixed(2)} opacity={f3(0.9 * oOp)} />
          <ellipse cx={CX} cy={CY} rx={f3(RX * osc)} ry={f3(RY * osc)} fill="none" stroke={`url(#${gradId})`} strokeWidth="1" opacity={f3(0.35 * oOp)} />
        </g>
      </svg>
      {title && tf && (
        <div
          data-fx-role="title"
          style={{
            position: "absolute", left: tagL, top: tagT, width: tagMax, color: "#fff", zIndex: 300,
            opacity: f3(tg * tgo), transform: `translateY(${((1 - tg) * 14 - (1 - tgo) * 10).toFixed(2)}px)`, ...textShadow,
          }}
        >
          <div style={{ font: `700 16px/1 ${PH_MONO}`, letterSpacing: "0.32em", color: PH_GOLD }}>{`01 — ${pad2(n)}`}</div>
          <div
            style={{
              marginTop: 12, fontSize: tf.fs, fontWeight: 700, letterSpacing: "0.06em", lineHeight: 1.25,
              whiteSpace: tf.lines === 1 ? "nowrap" : "normal", lineBreak: "strict", overflowWrap: "normal",
              textShadow: "0 2px 14px rgba(0,0,0,.45)",
            }}
          >
            {title}
          </div>
          <div style={{ marginTop: 16, height: 3, width: barW, background: `linear-gradient(90deg, ${PH_GOLD}, rgba(255,209,102,0))` }} />
        </div>
      )}
      {cards}
    </div>
  );
}

function PhotoHalo(props: EffectProps<PhotoHaloParams>) {
  return useEmph() === "plate" ? <PhotoHaloPlate {...props} /> : <PhotoHaloClassic {...props} />;
}

export const photoHaloDef: EffectDef<PhotoHaloParams> = {
  id: "photo-halo",
  name: "PhotoHalo",
  description: "照片环绕 · 一圈素材卡绕人物缓缓公转(配抠像在人身后)",
  tags: ["环绕循环"],
  selfPosition: true,
  defaults: {
    img1: "",
    img2: "",
    img3: "",
    img4: "",
    img5: "",
    img6: "",
    stepMs: 260,
    orbitSec: 36,
    bob: 10,
    title: "",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "img1", label: "照片 1(空 = 该槽不显示)", type: "text" },
    { key: "img2", label: "照片 2", type: "text" },
    { key: "img3", label: "照片 3", type: "text" },
    { key: "img4", label: "照片 4", type: "text" },
    { key: "img5", label: "照片 5", type: "text" },
    { key: "img6", label: "照片 6", type: "text" },
    { key: "stepMs", label: "逐张弹入间隔", type: "range", min: 0, max: 1200, step: 20, unit: "ms" },
    { key: "orbitSec", label: "公转一圈秒数(0 = 不转)", type: "range", min: 0, max: 90, step: 2, unit: "s" },
    { key: "bob", label: "摆动幅度(0 = 不摆)", type: "range", min: 0, max: 30, step: 1, unit: "px" },
    { key: "title", label: "眉题(精修版,空 = 不显示)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: PhotoHalo,
};

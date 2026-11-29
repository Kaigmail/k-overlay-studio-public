import { parseMediaList } from "./mediaList";
import type { EffectDef, EffectProps } from "../types";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo, isVideoSrc } from "./MediaImg";
import { imgRetry } from "./imgRetry";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";
import { useStageRatio, useStageSize } from "../../stage";
import { useId } from "react";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";

export interface VideoShowcaseParams {
  theme: "dark" | "light";
  /** 一行一块:「路径 | 素材起始秒 | 标签」;2-3 块最稳,最多 6 块 */
  clips: string;
  /** 素材框比例:横屏 16:9 / 竖屏 9:16 / 方形 / 4:3 */
  frameRatio?: "16:9" | "9:16" | "1:1" | "4:3";
  /** 排法:auto = 横版横排、竖版竖排;也可强制横排/竖排/网格 */
  layout?: "auto" | "row" | "column" | "grid";
  /** 相邻两块之间连一根流动虚线(精修版生效;三屏「原片 → 中间结果 → 成片」对照用) */
  linkLine?: boolean;
  offsetX?: number;
  offsetY?: number;
  /** 左上角标(EN 等宽) */
  kicker: string;
  /** 角标中文小字 */
  kickerZh: string;
  /** 角标位置微调(画布上直接拖角标写入,舞台 px) */
  kickerX?: number;
  kickerY?: number;
  /** 角标字号(%,100 = 原始大小;也可拖角标右下角把手) */
  kickerSize?: number;
  /** 标签字号(%,所有标签共用;也可拖标签右下角把手) */
  labelSize?: number;
  /** 窗口大小(%,100 = 原始大小):嫌素材框小就拉大 */
  winSize?: number;
  /** 第一块升起的时刻(秒,距卡片 start) */
  startAt: number;
  /** 两块之间的进场间隔(ms) */
  stepMs: number;
  /** 两块屏向内的 3D 倾斜(度,0 = 正对镜头) */
  tilt: number;
  /** 托稳后的上下呼吸幅度(px,0 = 不动) */
  float: number;
  /** 底部字幕安全区(%画面高):原片烧录字幕露出来 */
  safeBottom: number;
  /** 全屏底(盖住原片) */
  bg: "dark" | "none";
  accent: string;
}


const parseClips = (raw: string) => parseMediaList(raw, 6);

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * 双屏展台:两条(最多三条)往期视频并排、各自向内微微 3D 倾斜,
 * 像展台上的两台显示器同时在放,各带一条名字标签,托稳后缓缓呼吸。
 * 用途:开场自证"我这几期的动效都是这么做的"——观众直接看效果,不用听描述。
 * 独占全屏,勿与其他卡同屏;safeBottom 留出原片烧录字幕。
 * 角标和每条标签都能在画布上直接拖位置、拖右下角把手改字号。
 */
function VideoShowcaseClassic({ params, playToken }: EffectProps<VideoShowcaseParams>) {
  const elapsed = useCardElapsed(params as any, playToken);
  const { kicker, kickerZh, startAt, stepMs, tilt, float, safeBottom, bg, accent } = params;
  /* 每条标签的位置微调由画布拖拽写进 labelX0…labelY5(舞台 px,通用拖拽机制只写数字),
     跟 demo-dissect 的 rowY* 一个路子:块数不固定,不好逐个写进 defaults。 */
  const nudge = (k: string) =>
    Number((params as unknown as Record<string, unknown>)[k]) || 0;
  // 字号倍率:拖把手写的是"百分比",这里夹一下,免得拖过头字大到出画/小到看不见
  const sizeK = (v: unknown) => Math.max(0.4, Math.min(4, (Number(v) || 100) / 100));
  const kickerK = sizeK(params.kickerSize);
  const labelK = sizeK(params.labelSize);
  // 窗口大小:只放大素材框本身,不动全屏底 —— 底跟着缩放就会露出原片边缘
  const winK = sizeK(params.winSize);
  const clips = parseClips(params.clips);
  const shown = clips.length ? clips : [{ src: "", clip: 0, label: "" }, { src: "", clip: 0, label: "" }];
  const safe = Math.max(0, Math.min(25, safeBottom));
  // 排法:auto 跟画幅走 —— 竖版并排会把每块挤成窄条,竖着叠才看得清
  const V = useStageRatio() === "v";
  const lay = !params.layout || params.layout === "auto" ? (V ? "column" : "row") : params.layout;
  const ar = (params.frameRatio ?? "16:9").replace(":", " / ");

  return (
    <div
      className="hud vsc"
      data-n={shown.length}
      data-layout={lay}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ["--vsc-safe" as string]: `${safe}%`,
        ["--vsc-ar" as string]: ar,
        ["--vsc-kicker-k" as string]: kickerK,
        ["--vsc-label-k" as string]: labelK,
        ...offsetVars(params),
      }}
    >
      {bg !== "none" && (
        <div
          className="vsc-backdrop"
          style={{ opacity: clamp01((elapsed - startAt + 0.3) / 0.5) }}
        />
      )}

      <div className="vsc-row">
        {shown.map((c, i) => {
          const p = clamp01((elapsed - startAt - (i * stepMs) / 1000) / 0.7);
          const e = easeOut(p);
          // 两块向内倾:左块正角、右块负角;中间块不倾
          const dir = shown.length === 1 ? 0 : i === 0 ? 1 : i === shown.length - 1 ? -1 : 0;
          const bob = p >= 1 && float ? Math.sin((elapsed - startAt - i * 0.3) * 1.3) * float : 0;
          return (
            <div
              key={i}
              className="vsc-screen"
              style={{
                opacity: p,
                transform: `perspective(2200px) rotateY(${dir * tilt}deg) translateY(${(1 - e) * 70 + bob}px) scale(${((0.9 + e * 0.1) * winK).toFixed(3)})`,
              }}
            >
              <div data-fx-role="frame" className="vsc-frame">
                {c.src ? (
                  isVideoSrc(c.src) ? (
                    <FxVideo
                      src={c.src}
                      tStart={(params as any).__start ?? 0}
                      clipStart={c.clip}
                      loop
                    />
                  ) : (
                    <img src={c.src} alt="" onError={imgRetry(c.src)} />
                  )
                ) : (
                  <div className="vsc-empty">往期视频(右栏填 /demo/xxx.mp4)</div>
                )}
              </div>
              {c.label && (
                <span
                  data-fx-role="label" className="vsc-label"
                  data-drag-x={`labelX${i}`}
                  data-drag-y={`labelY${i}`}
                  title="拖我挪这条标签;拖右下角把手改字号"
                  style={{
                    transform: `translate(${nudge(`labelX${i}`)}px, ${nudge(`labelY${i}`)}px)`,
                  }}
                >
                  {c.label}
                  {/* 把手:x/y 都写同一个参数 —— 通用拖拽会先写 x 再写 y,同名时以 y 为准,
                      于是「往下拖变大、往上拖变小」,也不会往卡里塞没人读的垃圾参数 */}
                  <span
                    className="vsc-grip"
                    data-drag-x="labelSize"
                    data-drag-y="labelSize"
                    title="拖我改字号(往下变大;所有标签一起)"
                  />
                </span>
              )}
            </div>
          );
        })}
      </div>

      {(kicker || kickerZh) && (
        <div
          className="vsc-kicker"
          data-drag-x="kickerX"
          data-drag-y="kickerY"
          title="拖我挪角标;拖右下角把手改字号"
          style={{
            opacity: clamp01((elapsed - startAt + 0.2) / 0.5),
            transform: `translate(${params.kickerX ?? 0}px, ${params.kickerY ?? 0}px)`,
          }}
        >
          {kicker && <b data-small-text="kicker">{kicker}</b>}
          {kickerZh && <i data-small-text="kickerZh">{kickerZh}</i>}
          <span
            className="vsc-grip"
            data-drag-x="kickerSize"
            data-drag-y="kickerSize"
            title="拖我改角标字号(往下变大)"
          />
        </div>
      )}
    </div>
  );
}

/* ============================================================
   精修版:熄灯展厅 · V 字双屏(隔离 Opus 原作逐拍移植)
   ============================================================ */
const vsP = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const vsEoc = (p: number) => 1 - Math.pow(1 - p, 3);
const vsEic = (p: number) => p * p * p;
const vsEio = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
/** 阻尼弹簧 0→1,略过冲 */
const vsSpring = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-6.5 * p) * Math.cos(9.5 * p));
/** 粗估字宽(em):排版前判断要不要换行/缩字 */
const vsEm = (s: string) =>
  [...s].reduce(
    (w, ch) =>
      w + (/[\u2E80-\uFFFF]/.test(ch) ? 1 : ch === " " ? 0.28 : /[A-Z0-9]/.test(ch) ? 0.7 : /[a-z]/.test(ch) ? 0.57 : 0.4),
    0,
  );

/** 没放视频时的占位骨架:不带文字、不带具体题材,只分「画面类(暖)」「界面类(冷)」两种,一看就是两段 */
function VsSkeleton({ kind, lt, acc, uid }: { kind: 0 | 1; lt: number; acc: string; uid: string }) {
  const svgProps = {
    viewBox: "0 0 780 439",
    preserveAspectRatio: "xMidYMid slice",
    style: { position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" } as const,
  };
  if (kind === 0) {
    // 画面类:暖色画面 + 灯光呼吸 + 中间一块「主体画面」轻轻晃(原作这里是说话的人物,换成通用图片块)
    const sx = Math.sin(lt * 1.3) * 4, sy = Math.sin(lt * 2.1) * 2;
    const pulse = Math.abs(Math.sin(lt * 11)) * Math.abs(Math.sin(lt * 3.3));
    return (
      <svg {...svgProps}>
        <defs>
          <linearGradient id={`${uid}w`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5a3d2a" />
            <stop offset="1" stopColor="#2a1d16" />
          </linearGradient>
          <radialGradient id={`${uid}l`} cx="78%" cy="22%" r="45%">
            <stop offset="0" stopColor="#ffb066" stopOpacity=".45" />
            <stop offset="1" stopColor="#ffb066" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="780" height="439" fill={`url(#${uid}w)`} />
        <rect width="780" height="439" fill={`url(#${uid}l)`} opacity={(0.85 + 0.15 * Math.sin(lt * 1.7)).toFixed(3)} />
        <rect x="560" y="120" width="170" height="8" rx="3" fill="#7a5640" opacity=".7" />
        <rect x="580" y="78" width="22" height="42" rx="3" fill="#a77a55" opacity=".6" />
        <rect x="608" y="88" width="16" height="32" rx="3" fill="#c49064" opacity=".5" />
        <rect x="640" y="94" width="40" height="26" rx="6" fill="#8b6447" opacity=".6" />
        <ellipse cx="390" cy="360" rx="230" ry="190" fill="#c88b2c" opacity=".55" />
        <g transform={`translate(${sx.toFixed(2)},${sy.toFixed(2)})`}>
          <rect x="270" y="150" width="240" height="170" rx="18" fill="#e8e1d6" opacity=".9" />
          <path d="M288 302 L352 236 L392 272 L432 222 L492 302 Z" fill="#c9a888" />
          <circle cx="458" cy="190" r={(14 + pulse * 3).toFixed(2)} fill="#e0b99b" />
        </g>
        <rect x="40" y="352" width="200" height="14" rx="7" fill="#fff" opacity=".22" />
        <rect x="40" y="374" width="130" height="10" rx="5" fill="#fff" opacity=".14" />
      </svg>
    );
  }
  // 界面类:冷色窗口 + 侧栏选中项跳动 + 内容微滚 + 一行在长(原作这里是 AI 对话和游走光标,换成通用界面)
  const sel = Math.floor(lt / 1.2) % 3;
  const tw = (lt * 160) % 520;
  return (
    <svg {...svgProps}>
      <rect width="780" height="439" fill="#1b2230" />
      <rect width="780" height="34" fill="#252e3f" />
      <circle cx="22" cy="17" r="6" fill="#ff5f57" />
      <circle cx="42" cy="17" r="6" fill="#febc2e" />
      <circle cx="62" cy="17" r="6" fill="#28c840" />
      <rect x="220" y="10" width="340" height="14" rx="7" fill="#3a465c" />
      <rect x="0" y="34" width="150" height="405" fill="#202839" />
      <rect x="18" y="58" width="100" height="10" rx="5" fill="#4b5873" />
      <rect x="18" y="84" width="80" height="10" rx="5" fill="#3d4860" />
      <rect x="18" y="110" width="110" height="10" rx="5" fill="#3d4860" />
      <rect x="18" y="136" width="70" height="10" rx="5" fill="#3d4860" />
      <rect x="10" y={78 + sel * 26} width="130" height="22" rx="6" style={{ fill: acc }} opacity=".22" />
      <g transform={`translate(0,${(-Math.min(lt, 3) * 6).toFixed(2)})`}>
        <rect x="180" y="60" width="300" height="24" rx="8" fill="#4b5873" />
        <rect x="180" y="116" width="420" height="16" rx="8" fill="#55627c" />
        <rect x="180" y="142" width="460" height="16" rx="8" fill="#4b5873" />
        <rect x="180" y="168" width="360" height="16" rx="8" fill="#4b5873" />
        <rect x="180" y="200" width="240" height="110" rx="10" fill="#2c3750" />
        <rect x="196" y="216" width="208" height="78" rx="6" fill="#36435f" />
        <rect x="436" y="200" width="240" height="110" rx="10" fill="#2c3750" />
        <rect x="452" y="216" width="208" height="78" rx="6" fill="#3a4a6a" />
      </g>
      <rect x="180" y="328" width={Math.max(0, tw).toFixed(1)} height="16" rx="8" fill="#6d7c99" />
      <rect x="170" y="372" width="590" height="44" rx="12" fill="#262f42" stroke="#3a465c" />
      <rect x="186" y="388" width="160" height="12" rx="6" fill="#3a465c" />
      <rect x="716" y="380" width="30" height="28" rx="8" style={{ fill: acc }} />
    </svg>
  );
}

function VideoShowcasePlate({ params, playToken }: EffectProps<VideoShowcaseParams>) {
  // 无底板:去掉全屏熄灯展厅底(底色、点阵、暗角、地面线),口播透出来;
  // 屏幕本身、地面光晕、投影是内容保留;角标/标签字加投影,次要字调亮
  const bare = usePlateBare();
  const V = useStageRatio() === "v";
  const { w: SW, h: SH } = useStageSize();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const tp = params as VideoShowcaseParams & { __end?: number; __start?: number; __t?: number };
  const t = useCardElapsed(tp, playToken);
  const spd = usePlateSpeed(); // 动画速度:升起时刻/间隔(startAt、stepMs)不动,动作本身按它加快
  // 以卡点 a 为起点,o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => vsP(t, a + o / spd, a + (o + d) / spd);
  // 有 __end 才退场:卡片时长 = __end − __start;没有就一直停着
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const acc = ACCENT_VAR[params.accent] ?? ACCENT_VAR.orange;
  const sizeK = (v: unknown) => Math.max(0.4, Math.min(4, (Number(v) || 100) / 100));
  const nudge = (k: string) => Number((params as unknown as Record<string, unknown>)[k]) || 0;
  const kK = sizeK(params.kickerSize);
  const labelK = sizeK(params.labelSize);
  const winK = sizeK(params.winSize);
  const safe = Math.max(0, Math.min(25, params.safeBottom ?? 12)) / 100;
  const tilt = params.tilt ?? 7;
  const float = params.float ?? 6;
  // 时间轴:原作第一块 0.2s 升起,角标/底色都相对它排;升起时刻、间隔走卡参数
  const s0 = Math.max(0, params.startAt ?? 0.2);
  const step = Math.max(0, (params.stepMs ?? 1100) / 1000);
  const tA = s0 - 0.2; // 角标时钟起点(原作时刻)
  const bgStart = Math.max(0, s0 - 0.2);

  const clips = parseClips(params.clips);
  const shown = clips.length ? clips : [{ src: "", clip: 0, label: "" }, { src: "", clip: 0, label: "" }];
  const n = shown.length;
  const [aw, ah] = (params.frameRatio ?? "16:9").split(":").map(Number);
  const A = (aw || 16) / (ah || 9);

  // ---- 地面与窗的几何:底部 safe 留给字幕,地面光晕落在字幕线上方 ----
  const floorY = SH * (1 - safe) - 66; // 原作 884(12% 时)
  const bottom = floorY - 63; // 窗底,原作 821
  const tagH = 46 * labelK;
  // 排法:auto 跟画幅走(横版并排、竖版叠;块多时两行/两列);横排=一行排开;竖排=一列叠下来;网格=两列
  const lay = params.layout ?? "auto";
  const cols =
    lay === "row" ? n
    : lay === "column" ? 1
    : lay === "grid" ? Math.min(n, 2)
    : V ? (n <= 3 ? 1 : 2) : n <= 3 ? n : Math.ceil(n / 2);
  const rows = Math.ceil(n / cols);
  const gap = 60;
  const gapY = 28 + tagH;
  const mX = V ? 72 : 96;
  const top0 = V ? 560 : 330; // 默认大小时窗顶不越过这条线(上面是角标)
  let W = V ? SW - 2 * mX : n === 1 ? 960 : n === 2 ? 780 : 9999;
  W = Math.min(W, (SW - 2 * mX - (cols - 1) * gap) / cols, ((bottom - top0 - (rows - 1) * gapY) / rows) * A);
  W *= winK;
  // 窗口大小真生效;只防出画
  W = Math.min(W, (SW - 2 * mX - (cols - 1) * gap) / cols, ((bottom - 48 - tagH - (rows - 1) * gapY) / rows) * A);
  W = Math.max(120, W);
  const H = W / A;
  const s = W / 780;
  const wins = shown.map((c, i) => {
    const r = Math.floor(i / cols);
    const c0 = i % cols;
    const inRow = Math.min(cols, n - r * cols);
    const rowW = inRow * W + (inRow - 1) * gap;
    const x = (SW - rowW) / 2 + c0 * (W + gap);
    const y = bottom - (rows - r) * H - (rows - 1 - r) * gapY;
    // 向内倾:每行最左正角、最右负角;单列(竖排)上下交错
    const dir = cols === 1 ? (n === 1 ? 0 : i % 2 === 0 ? 1 : -1) : inRow === 1 ? 0 : c0 === 0 ? 1 : c0 === inRow - 1 ? -1 : 0;
    return { c, i, x, y, dir, start: s0 + i * step, phase: i * 1.6 };
  });

  // 拖动偏移:整组平移,只防出画(离画面边 48px)
  const gx0 = Math.min(...wins.map((w) => w.x)), gx1 = Math.max(...wins.map((w) => w.x + W));
  const gy0 = Math.min(...wins.map((w) => w.y)) - tagH, gy1 = bottom + 63 * s;
  const ox = Math.max(Math.min(0, 48 - gx0), Math.min(Math.max(0, SW - 48 - gx1), params.offsetX ?? 0));
  const oy = Math.max(Math.min(0, 48 - gy0), Math.min(Math.max(0, SH - 48 - gy1), params.offsetY ?? 0));

  // ---- 退场:最后 0.5s 两屏下沉外翻,角标上收;最后 0.25s 底色淡出 ----
  const exitP = vsP(t, D - 0.5 / spd, D - 0.05 / spd);
  const e = vsEic(exitP);
  const bgO = vsEoc(P(bgStart, 0, 0.45)) * (1 - vsEic(vsP(t, D - 0.25 / spd, D)));
  const progSpan = Number.isFinite(D) ? Math.max(1, D - 0.4) : 5.2;

  // ---- 角标:标题参数驱动,留空就不画 ----
  const kicker = (params.kicker ?? "").trim();
  const kickerZh = (params.kickerZh ?? "").trim();
  const bx = (V ? 64 : 96) + (params.kickerX ?? 0);
  const by = (V ? 150 : 70) + (params.kickerY ?? 0);
  const maxW = SW - 2 * (V ? 64 : 96) - 36;
  const words = kicker.split(/\s+/).filter(Boolean);
  const wGap = 0.2; // 原作 AI 与 SLOP 间 26px ≈ 0.2em
  const enEm = words.reduce((w, x) => w + vsEm(x), 0) + Math.max(0, words.length - 1) * wGap;
  const F0 = 132 * kK;
  const zhF0 = 40 * kK;
  const zhGap = 14 / 132;
  // 高度预算:角标底不压到默认大小的窗顶
  const hBudget = Math.max(160, (V ? 520 : 300) - 30 - 70);
  const zhH = kickerZh ? zhF0 * 1.1 : 0;
  // 先换行(最多两行)再缩字号:按估算字宽贪心排行,从原作字号往下试,第一个排得下的就用
  const wrapLines = (f: number) => {
    let L = 1, cur = 0;
    for (const wd of words) {
      const w = vsEm(wd) * f;
      const add = cur ? f * wGap + w : w;
      if (cur && cur + add > maxW) { L++; cur = w; } else cur += add;
      if (cur > maxW) { L += Math.ceil(cur / maxW) - 1; cur = cur % maxW; }
    }
    return L;
  };
  const fits = (f: number) => {
    const L = wrapLines(f);
    return L <= 1 || (L <= 2 && f * (2 + zhGap) + zhH <= hBudget);
  };
  let F = F0;
  while (words.length && F > 44 && !fits(F)) F -= 2;
  F = Math.max(44, F);
  const lines = words.length ? Math.min(2, wrapLines(F)) : 1;
  const enW = Math.min(maxW, lines === 2 ? F * (enEm / 2 + 0.6) : F * enEm);
  const zhEm = vsEm(kickerZh) + [...kickerZh].length * 0.15;
  const zhF = Math.max(18, Math.min(zhF0, zhEm > 0 ? maxW / zhEm : zhF0));
  const enH = words.length ? F * lines : 0;
  const zhTop = enH ? enH + 14 * (F / 132) : 0;
  const barH = (zhTop + (kickerZh ? zhF * 1.1 : 0)) || F;
  const ruleW = Math.min(maxW, Math.max(enW * 0.78, zhF * zhEm + 40));
  const bp = vsEoc(P(tA, 0.15, 0.45));
  const rp = vsEoc(P(tA, 0.6, 0.5));
  const zp = vsEoc(P(tA, 0.75, 0.45));
  const be = vsEic(vsP(t, D - 0.45 / spd, D - 0.05 / spd));
  const cream = "#f4f1ea";
  const hasBadge = !!(kicker || kickerZh);

  return (
    <div
      className="hud"
      data-n={n}
      style={{
        position: "absolute", left: 0, top: 0, width: SW, height: SH, overflow: "hidden", pointerEvents: "none",
        opacity: 1, // 盖掉编辑台最后 0.3s 的统一淡出,退场由下面照搬的曲线负责
        fontFamily: '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif',
        ...offsetVars(params),
      }}
    >
      {/* 熄灯展厅:径向渐变 + 极淡点阵 + 地面线 + 暗角 */}
      {!bare && params.bg !== "none" && (
        <div style={{ position: "absolute", inset: 0, opacity: bgO }}>
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 70% 55% at 50% 52%, #23252c 0%, #15161b 55%, #0b0c0f 100%)" }} />
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 16px 16px, rgba(255,255,255,0.05) 1.2px, transparent 1.7px) 0 0/32px 32px" }} />
          <div style={{ position: "absolute", left: 0, right: 0, top: floorY + 12, height: 1, background: "rgba(255,255,255,0.05)" }} />
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 70% 70% at 50% 50%, rgba(0,0,0,0) 60%, rgba(0,0,0,0.55) 100%)" }} />
        </div>
      )}

      <div style={{ position: "absolute", inset: 0, transform: `translate(${ox}px, ${oy}px)` }}>
        {/* 地面光晕:每块屏底下一团强调色,随呼吸轻微起伏 */}
        <svg width={SW} height={SH} viewBox={`0 0 ${SW} ${SH}`} style={{ position: "absolute", left: 0, top: 0 }}>
          <defs>
            <radialGradient id={`${uid}og`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" style={{ stopColor: acc }} stopOpacity="0.35" />
              <stop offset="100%" style={{ stopColor: acc }} stopOpacity="0" />
            </radialGradient>
          </defs>
          {wins.map((w) => {
            const o = vsEoc(P(w.start, 0, 0.35));
            return (
              <ellipse
                key={w.i}
                cx={w.x + W / 2}
                cy={w.y + H + 63 * s}
                rx={440 * s}
                ry={70 * s}
                fill={`url(#${uid}og)`}
                opacity={(o * (1 - e) * (0.85 + 0.15 * Math.sin(t * 2 * spd + w.phase))).toFixed(3)}
              />
            );
          })}
          {params.linkLine &&
            wins.slice(1).map((w, j) => {
              const a = wins[j];
              const k = vsEio(P(w.start, 0.5, 0.6));
              if (k <= 0) return null;
              const x1 = a.x + W / 2, y1 = a.y + H / 2, x2 = w.x + W / 2, y2 = w.y + H / 2;
              return (
                <line
                  key={`ln${w.i}`}
                  x1={x1}
                  y1={y1}
                  x2={x1 + (x2 - x1) * k}
                  y2={y1 + (y2 - y1) * k}
                  stroke={acc}
                  strokeWidth={4 * s}
                  strokeDasharray={`${14 * s} ${12 * s}`}
                  strokeDashoffset={(-t * spd * 40 * s).toFixed(1)}
                  opacity={(0.9 * (1 - e)).toFixed(3)}
                />
              );
            })}
        </svg>

        {wins.map((w) => {
          const p = P(w.start, 0, 0.9);
          const k = vsSpring(p);
          const o = vsEoc(P(w.start, 0, 0.35));
          const rise = (1 - k) * 160 * s;
          const ry = tilt * w.dir + (1 - k) * 18 * w.dir;
          const rx = (1 - k) * 14;
          const br = P(w.start, 0.6, 0.8);
          const breathe = Math.sin((t - w.start) * spd * 1.9 + w.phase) * float * vsEio(br);
          const ey = e * 120 * s;
          const es = 1 - e * 0.08;
          const sc = (0.9 + 0.1 * k) * es;
          const sp = P(w.start, 0.35, 1.0);
          const lt0 = Math.max(0, t - w.start); // 进度条按真实秒走(跨整张卡的时长),不加速
          const lt = lt0 * spd; // 骨架占位动画的卡内时间
          const c = w.c;
          const showTag = n > 1 || !!c.label;
          return (
            <div key={w.i} style={{ position: "absolute", left: w.x, top: w.y, width: W, height: H, opacity: o * (1 - e) }}>
              {/* 投影 */}
              <div
                style={{
                  position: "absolute", left: 60 * s, right: 60 * s, top: H + 31 * s, height: 40 * s, borderRadius: "50%",
                  background: "radial-gradient(ellipse at center, rgba(0,0,0,.6), rgba(0,0,0,0) 70%)",
                  opacity: Math.max(0, 0.9 - breathe / 40),
                  transform: `scaleX(${(0.9 + 0.1 * k - breathe / 200).toFixed(4)})`,
                }}
              />
              <div
                style={{
                  position: "absolute", inset: 0, transformStyle: "preserve-3d",
                  transform: `perspective(${(1800 * s).toFixed(0)}px) translateY(${(rise + breathe + ey).toFixed(2)}px) rotateX(${rx.toFixed(3)}deg) rotateY(${(ry + e * 10 * w.dir).toFixed(3)}deg) scale(${sc.toFixed(4)})`,
                }}
              >
                {showTag && (
                  <div
                    data-fx-role="label"
                    data-drag-x={`labelX${w.i}`}
                    data-drag-y={`labelY${w.i}`}
                    title="拖我挪这条标签;拖右下角把手改字号"
                    style={{
                      position: "absolute", left: 4, bottom: H + 14 * labelK, display: "flex", alignItems: "center", gap: 12 * labelK,
                      fontSize: 22 * labelK, letterSpacing: 3 * labelK, fontWeight: 600, whiteSpace: "nowrap", maxWidth: W,
                      color: bare ? "rgba(240,236,228,.92)" : "rgba(240,236,228,.75)", pointerEvents: "auto", cursor: "grab",
                      filter: bare ? BARE_SHADOW : undefined,
                      transform: `translate(${nudge(`labelX${w.i}`)}px, ${nudge(`labelY${w.i}`)}px)`,
                    }}
                  >
                    <i style={{ width: 10 * labelK, height: 10 * labelK, borderRadius: "50%", background: acc, display: "inline-block", flex: "none" }} />
                    <em style={{ fontStyle: "normal", fontFamily: '"Helvetica Neue",Arial,sans-serif', color: acc, fontWeight: 700, letterSpacing: 1 * labelK }}>
                      {String(w.i + 1).padStart(2, "0")}
                    </em>
                    {c.label && <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{c.label}</span>}
                    <span className="vsc-grip" data-drag-x="labelSize" data-drag-y="labelSize" title="拖我改字号(往下变大;所有标签一起)" />
                  </div>
                )}
                <div
                  data-fx-role="frame"
                  style={{
                    position: "absolute", inset: 0, borderRadius: 16, overflow: "hidden", background: "#111",
                    boxShadow: "0 0 0 2px rgba(255,255,255,.10), 0 40px 80px rgba(0,0,0,.55), 0 10px 24px rgba(0,0,0,.4)",
                  }}
                >
                  {c.src ? (
                    isVideoSrc(c.src) ? (
                      <FxVideo src={c.src} tStart={tp.__start ?? 0} clipStart={c.clip} loop style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                    ) : (
                      <img src={c.src} alt="" onError={imgRetry(c.src)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                    )
                  ) : (
                    <VsSkeleton kind={(w.i % 2) as 0 | 1} lt={lt} acc={acc} uid={`${uid}s${w.i}`} />
                  )}
                  {/* 「正在播放」进度条 */}
                  <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 10 * s, background: "rgba(0,0,0,.35)" }} />
                  <div style={{ position: "absolute", left: 0, bottom: 0, height: 10 * s, width: `${(Math.min(1, lt0 / progSpan) * 100).toFixed(2)}%`, background: acc }} />
                  {/* 落地扫光 */}
                  <div
                    style={{
                      position: "absolute", inset: 0, pointerEvents: "none",
                      background: "linear-gradient(115deg, rgba(255,255,255,0) 30%, rgba(255,255,255,.10) 45%, rgba(255,255,255,0) 60%)",
                      transform: `translateX(${((-900 + sp * 1800) * s).toFixed(1)}px)`,
                      opacity: sp > 0 && sp < 1 ? 1 : 0,
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 角标:竖条长出 → 标题逐词弹起 → 细线划开 → 小字滑入;退场上收 */}
      {hasBadge && (
        <div
          data-drag-x="kickerX"
          data-drag-y="kickerY"
          title="拖我挪角标;拖右下角把手改字号"
          style={{
            position: "absolute", left: bx, top: by, width: Math.max(enW, ruleW) + 40, height: barH + 10,
            pointerEvents: "auto", cursor: "grab", opacity: 1 - be, transform: `translateY(${(-be * 30).toFixed(2)}px)`,
            filter: bare ? BARE_SHADOW : undefined,
          }}
        >
          <div style={{ position: "absolute", left: 0, top: 10 * (F / 132), width: 10, height: bp * barH, background: acc, borderRadius: 2 }} />
          {words.length > 0 && (
            <div
              style={{
                position: "absolute", left: 36, top: -6 * (F / 132), width: maxW,
                whiteSpace: lines === 2 ? "normal" : "nowrap",
                fontFamily: '"Helvetica Neue","PingFang SC",Arial,sans-serif', fontWeight: 800, fontSize: F, lineHeight: 1, letterSpacing: -2 * (F / 132), color: cream,
              }}
            >
              {words.map((wd, i) => {
                const a0 = 0.25 + 0.13 * Math.min(i, 5);
                const a = vsSpring(P(tA, a0, 0.75));
                return (
                  <span
                    key={i}
                    data-small-text={i === 0 ? "kicker" : undefined}
                    style={{
                      display: "inline-block", marginRight: i < words.length - 1 ? F * wGap : 0,
                      color: i === 0 && words.length > 1 ? acc : cream,
                      transform: `translateY(${((1 - a) * 60).toFixed(2)}px)`,
                      opacity: P(tA, a0, 0.25),
                    }}
                  >
                    {wd}
                  </span>
                );
              })}
            </div>
          )}
          {kickerZh && (
            <>
              <div style={{ position: "absolute", left: 40, top: Math.max(0, zhTop - 10 * (F / 132)), height: 2, width: rp * ruleW, background: "rgba(255,255,255,.18)", display: words.length ? undefined : "none" }} />
              <div
                data-small-text="kickerZh"
                style={{
                  position: "absolute", left: 40, top: zhTop, maxWidth: maxW, whiteSpace: zhF * zhEm > maxW ? "normal" : "nowrap",
                  fontSize: zhF, fontWeight: 600, color: bare ? "#f4f1ea" : "#e9e4da", letterSpacing: 6 * (zhF / 40),
                  opacity: zp, transform: `translateX(${((1 - zp) * -20).toFixed(2)}px)`,
                }}
              >
                {kickerZh}
              </div>
            </>
          )}
          <span className="vsc-grip" data-drag-x="kickerSize" data-drag-y="kickerSize" title="拖我改角标字号(往下变大)" />
        </div>
      )}
    </div>
  );
}

function VideoShowcase(props: EffectProps<VideoShowcaseParams>) {
  const emph = useEmph();
  return emph === "plate" ? <VideoShowcasePlate {...props} /> : <VideoShowcaseClassic {...props} />;
}

export const videoShowcaseDef: EffectDef<VideoShowcaseParams> = {
  id: "video-showcase",
  /** 不吃「卡片大小」:自带画幅/排法 */
  scalable: false,
  name: "VideoShowcase",
  description: "双屏展台 · 两条往期视频并排微倾同时放",
  tags: ["3D 浮屏", "逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    clips: "",
    frameRatio: "16:9",
    layout: "auto",
    linkLine: false,
    ...OFFSET_DEFAULTS,
    kicker: "",
    kickerZh: "",
    kickerX: 0,
    kickerY: 0,
    kickerSize: 100,
    labelSize: 100,
    winSize: 100,
    startAt: 0.2,
    stepMs: 260,
    tilt: 7,
    float: 6,
    safeBottom: 12,
    bg: "dark",
    accent: "blue",
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    { key: "clips", label: "素材(一行一块:路径|起始秒|标签,最多 6 块)", type: "textarea" },
    {
      key: "frameRatio",
      label: "素材框比例",
      type: "select",
      options: [
        { label: "16:9 横屏", value: "16:9" },
        { label: "9:16 竖屏", value: "9:16" },
        { label: "1:1 方形", value: "1:1" },
        { label: "4:3", value: "4:3" },
      ],
    },
    {
      key: "layout",
      label: "排法",
      type: "select",
      options: [
        { label: "跟画幅走(横版横排/竖版竖排)", value: "auto" },
        { label: "横排", value: "row" },
        { label: "竖排", value: "column" },
        { label: "网格", value: "grid" },
      ],
    },
    { key: "linkLine", label: "相邻两块连一根流动虚线(精修版)", type: "toggle" },
    { key: "kicker", label: "左上角标(EN)", type: "text" },
    { key: "kickerZh", label: "角标中文小字", type: "text" },
    { key: "kickerSize", label: "角标字号(或拖角标右下角把手)", type: "range", min: 50, max: 300, step: 5, unit: "%" },
    { key: "labelSize", label: "标签字号(或拖标签右下角把手)", type: "range", min: 50, max: 300, step: 5, unit: "%" },
    { key: "winSize", label: "窗口大小(单块约 125% 就顶到上下边)", type: "range", min: 60, max: 160, step: 5, unit: "%" },
    { key: "startAt", label: "升起时刻(s)", type: "range", min: 0, max: 10, step: 0.1, unit: "s" },
    { key: "stepMs", label: "两块进场间隔", type: "range", min: 0, max: 1200, step: 20, unit: "ms" },
    { key: "tilt", label: "向内倾斜(度)", type: "range", min: 0, max: 16, step: 1, unit: "°" },
    { key: "float", label: "呼吸幅度(px)", type: "range", min: 0, max: 16, step: 1, unit: "px" },
    {
      key: "safeBottom",
      label: "底部字幕安全区(%)",
      type: "range",
      min: 0,
      max: 25,
      step: 1,
      unit: "%",
    },
    {
      key: "bg",
      label: "全屏底",
      type: "select",
      options: [
        { label: "暗底(盖住原片)", value: "dark" },
        { label: "透明(透出原片)", value: "none" },
      ],
    },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: VideoShowcase,
};

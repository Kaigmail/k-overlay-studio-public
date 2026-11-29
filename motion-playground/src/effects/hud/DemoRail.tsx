import type { EffectDef, EffectProps } from "../types";
import { easeOutExpo } from "../useAnimation";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo, isVideoSrc } from "./MediaImg";
import { useVideoDurs } from "./videoDur";
import { imgRetry } from "./imgRetry";
import { hasVecIcon, VecIcon } from "./vecIcons";
import { ACCENT_OPTIONS, ACCENT_SWATCH, ACCENT_VAR, THEME_OPTIONS } from "./accent";
import { useStageRatio, useStageSize } from "../../stage";
import { useId } from "react";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";

export interface DemoRailParams {
  theme: "dark" | "light";
  /** 场号(SCENE 01);空 = 不显示 */
  scene: string;
  /** 场号下的中文小字 */
  sceneZh: string;
  /** 左侧步骤链,一行一步:「中文 | EN 小字 | 图标名(可空)」 */
  steps: string;
  /** 每步点亮时刻(秒,距卡片 start,| 分隔;按你讲到那一步的时刻填) */
  times: string;
  /** 录屏路径(/demo/xxx.mp4)或截图;空 = 占位框 */
  videoSrc: string;
  /** 素材从第几秒开始播 */
  clipStart: number;
  /** 第 2 / 3 段录屏:填了就在同一个窗里接着播(拼成一条演示) */
  videoSrc2?: string;
  clipStart2?: number;
  videoSrc3?: string;
  clipStart3?: number;
  /** 每段各播多少秒,逗号分隔(如 3,4,3);留空 = 每段按素材自己的时长播完就换下一段 */
  segSecs?: string;
  /** 录屏播放倍速:长录屏塞进短窗口时用(1.5 / 2 / 3 …) */
  vidRate?: number;
  /** 录屏窗 3D 倾斜(度) */
  tilt: number;
  /** 录屏窗宽度(px,1920 画布):拉大就盖得更满 */
  winW: number;
  /** 录屏窗的画幅比例:要和你的录屏一致,否则不是裁掉就是留黑边 */
  winAspect: "16/9" | "16/10" | "3/2" | "4/3" | "1/1" | "9/16";
  /** 画面怎么塞进窗口:contain 完整显示(留边) · cover 填满(会裁切) */
  fit: "contain" | "cover";
  /** 录屏窗位置微调(px):也可以直接在画布上拖这个窗 */
  winX: number;
  winY: number;
  /** 编号样式:数字圆圈 / 只有图标 */
  bullet: "num" | "icon";
  /** 分段变焦:一行「起秒|焦点X%|焦点Y%|倍率|过渡秒」 */
  zooms?: string;
  /** 底部字幕安全区(%画面高) */
  safeBottom: number;
  /** 全屏底(盖住原片) */
  bg: "dark" | "none";
  accent: string;
  /** 每步高亮框位置(只在精修版生效):一行一步「左X%|上Y%|宽%|高%」;留空 = 按步骤均匀分布;off = 不画 */
  spots?: string;
}

interface Step {
  zh: string;
  en: string;
  icon: string;
}

function parseSteps(raw: string): Step[] {
  return (raw ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 6)
    .map((l) => {
      const [zh = "", en = "", icon = ""] = l.split("|").map((s) => s.trim());
      return { zh, en, icon };
    });
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * 多段录屏接力:把填了的几段排成一条时间线,算出此刻该播第几段、那一段是从卡片
 * 的第几秒开始的。段起点要回传,因为导出是按"素材第几秒"逐帧取图的 —— 第二段
 * 必须从它自己的 0 秒(或 clipStart)重新起算,不能接着第一段数。
 *
 * 每段占多久:优先用手填的「每段各播几秒」;没填就用**素材自己的可播时长**
 * (减掉起播秒、除以倍速)—— 均分会让短素材在自己那一格里反复循环好几遍才换下一段。
 * 素材时长还没探到(预览刚打开那一瞬)才退回均分。
 * 整条链播完会从第一段重新开始,所以 at 里带上"第几轮"的偏移。
 */
function pickSeg(
  elapsed: number,
  srcs: string[],
  segSecs: string,
  total: number,
  vidDurs: number[],
  clips: unknown[],
  rate: number,
) {
  const parsed = (segSecs ?? "")
    .split(/[,,|\s]+/)
    .map((x) => Number(x))
    .filter((n) => Number.isFinite(n) && n > 0);
  const even = total / Math.max(1, srcs.length);
  const durs = srcs.map((_, i) => {
    if (parsed[i] > 0) return parsed[i];
    const playable = (vidDurs[i] ?? 0) - (Number(clips[i]) || 0);
    return playable > 0.3 ? playable / rate : even;
  });
  const chain = durs.reduce((a, b) => a + b, 0);
  const lap = chain > 0.3 ? Math.floor(elapsed / chain) * chain : 0;
  const e = elapsed - lap;
  let at = 0;
  for (let i = 0; i < durs.length; i++) {
    if (e < at + durs[i] || i === durs.length - 1) return { i, at: lap + at };
    at += durs[i];
  }
  return { i: 0, at: lap };
}

/**
 * 演示轨:录屏窗靠右 3D 微倾,
 * 左侧一条编号竖线步骤链(①②③),讲到哪一步哪一步点亮、连线注水。
 * 录屏窗大小用「录屏窗放大」滑杆调,位置直接在画布上拖它。
 * 用途:演示自己的软件/工作流——观众左边看步骤、右边看真画面,
 * 比"整块录屏铺满"更容易跟上。独占全屏,勿与其他卡同屏。
 */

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

function DemoRailClassic({ params, playToken }: EffectProps<DemoRailParams>) {
  const { w: STAGE_W } = useStageSize();
  const V = useStageRatio() === "v";
  const elapsed = useCardElapsed(params as any, playToken);
  const { scene, sceneZh, videoSrc, clipStart, tilt, winW, winAspect, fit, winX, winY, bullet, safeBottom, bg, accent } =
    params;
  // 多段录屏:填了几段就在同一个窗里按顺序接力播
  const p = params as any;
  const srcs = [videoSrc, p.videoSrc2, p.videoSrc3]
    .map((x: unknown) => String(x ?? "").trim())
    .filter(Boolean);
  const clips = [clipStart, p.clipStart2, p.clipStart3];
  const total = Math.max(0.5, (p.__end ?? 0) - (p.__start ?? 0) || 8);
  const rate = Number(p.vidRate) || 1;
  const vidDurs = useVideoDurs(srcs);
  const seg = pickSeg(elapsed, srcs, p.segSecs, total, vidDurs, clips, rate);
  const segSrc = srcs[seg.i] ?? "";
  const segClip = Number(clips[seg.i]) || 0;
  const steps = parseSteps(params.steps);
  const times = (params.times ?? "")
    .split("|")
    .map((s) => parseFloat(s.trim()))
    .filter((v) => Number.isFinite(v));
  const at = (i: number) => (times[i] != null ? times[i] : 0.6 + i * 1.6);
  const safe = Math.max(0, Math.min(25, safeBottom));
  // 连线注水:走到最后一个已点亮的步骤
  const zm = zoomState((p as any).zooms, elapsed, easeOutExpo);
  const lit = steps.reduce((acc, _s, i) => (elapsed >= at(i) ? i : acc), -1);
  const railP = steps.length > 1 ? clamp01((lit + 1) / steps.length) : 1;

  return (
    <div
      className="hud dmr"
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ["--dmr-safe" as string]: `${safe}%`,
        ["--dmr-tilt" as string]: `${tilt}deg`,
      }}
    >
      {bg !== "none" && (
        <div className="dmr-backdrop" style={{ opacity: clamp01((elapsed + 0.2) / 0.5) }} />
      )}

      <div className="dmr-left">
        {(scene || sceneZh) && (
          <div className="dmr-scene" style={{ opacity: clamp01(elapsed / 0.5) }}>
            {scene && <b>{scene}</b>}
            {sceneZh && <i>{sceneZh}</i>}
          </div>
        )}
        <div className="dmr-rail">
          <span className="dmr-line" />
          <span className="dmr-line-fill" style={{ height: `${railP * 100}%` }} />
          {steps.map((s, i) => {
            const on = elapsed >= at(i);
            const p = clamp01((elapsed - at(i) + 0.35) / 0.5);
            return (
              <div key={i} className={`dmr-step ${on ? "is-on" : ""}`} style={{ opacity: p }}>
                <span className="dmr-bullet">
                  {bullet === "icon" && s.icon && hasVecIcon(s.icon) ? (
                    <VecIcon name={s.icon} size={20} />
                  ) : (
                    String(i + 1).padStart(2, "0")
                  )}
                </span>
                <span data-fx-role="label" className="dmr-txt">
                  <b>{s.zh}</b>
                  {s.en && <i>{s.en}</i>}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div
        data-fx-role="frame" className="dmr-win"
        data-drag-x="winX"
        data-drag-y="winY"
        data-fit={fit ?? "contain"}
        style={{
          opacity: clamp01((elapsed - 0.15) / 0.6),
          width: `${V && (winW || 1180) === 1180 ? STAGE_W - 96 : winW || 1180}px`,
          aspectRatio: (winAspect ?? "16/9").replace("/", " / "),
          transform: `translate(${winX || 0}px, ${winY || 0}px) perspective(2400px) rotateY(${-(tilt || 0)}deg) rotateX(1.4deg)`,
        }}
      >
        <div
          className="dmr-zoom"
          style={{ transform: `scale(${zm.zk.toFixed(3)})`, transformOrigin: `${zm.zx.toFixed(1)}% ${zm.zy.toFixed(1)}%` }}
        >
        {segSrc ? (
          isVideoSrc(segSrc) ? (
            /* key=段号:换段时整个换掉 <video>,新的一段从自己的 clipStart 重新起播 */
            <FxVideo
              key={seg.i}
              src={segSrc}
              tStart={((params as any).__start ?? 0) + seg.at}
              clipStart={segClip}
              rate={rate}
              loop
            />
          ) : (
            <img src={segSrc} alt="" onError={imgRetry(segSrc)} />
          )
        ) : (
          <div className="dmr-empty">录屏 / 截图(右栏填 /demo/xxx.mp4)</div>
        )}
        </div>
        {/* 两段以上才出:告诉观众这是拼接的几段,现在在第几段 */}
        {srcs.length > 1 && (
          <span className="dmr-segs">
            {srcs.map((_, i) => (
              <i key={i} className={i === seg.i ? "is-on" : ""} />
            ))}
          </span>
        )}
      </div>
    </div>
  );
}

/* ============ 精修版(醒目开「垫底板 / 精修·无底板」时) ============
   照隔离 Opus 原作逐拍移植:深色底淡入,录屏窗从右侧大角度转进来停在内倾 tilt°、轻浮动、扫光;
   左上场号逐字升起;灰竖线先画出,每步点亮前橙色水柱带亮点流到编号圈,编号弹一下扩一圈波纹,
   当前步骤白字+底光、做完的降半亮;右边高亮框跟着当前步骤移到对应区域;收尾左侧依次向左淡出、
   窗口向右转出、底色最后淡掉。
   通用化:原作窗里「选色板 / 拖滑杆 / 点运行 / 划掉对话框」是那一期的内容,换成不带话题的
   通用操作(光标点一下 → 那一块的条点亮 → 预览闪一下);只在没放录屏时画,放了真录屏不画假光标。 */

const drClamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const drLerp = (a: number, b: number, u: number) => a + (b - a) * u;
// 进度先比端点:没有结束时间时退场时刻是 Infinity,直接相除会得 NaN
const drProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const drOut = (u: number) => 1 - Math.pow(1 - u, 3);
const drIn = (u: number) => u * u * u;
const drIO = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const drBack = (u: number) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };

type Rgb = [number, number, number];
const drHex = (h: string): Rgb => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const drMix = (a: Rgb, b: Rgb, u: number): Rgb => [0, 1, 2].map((i) => Math.round(drLerp(a[i], b[i], u))) as Rgb;
const drRgba = (c: Rgb, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${+a.toFixed(3)})`;
/** 强调色:没选色时用原作的 #FF7A1A 一套,其余从色板推出亮/暗两档 */
function drPalette(accent: string) {
  if (!accent) return { a: drHex("#FF7A1A"), light: drHex("#FFB15C"), dark: drHex("#2b1a0d"), ink: drHex("#1a0e05"), head: drHex("#FFD2A6"), hot: drHex("#ff9447") };
  const a = drHex(/^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#FF7A1A");
  const W: Rgb = [255, 255, 255], K: Rgb = [0, 0, 0];
  return { a, light: drMix(a, W, 0.35), dark: drMix(a, K, 0.83), ink: drMix(a, K, 0.9), head: drMix(a, W, 0.62), hot: drMix(a, W, 0.2) };
}

/* ── 排版:先换行(最多两行,自然断开)再缩字号 ── */
const drWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const drEm = (c: string) => (drWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const drW = (s: string, fs: number, ls: number) => Array.from(s).reduce((w, c) => w + (drEm(c) + ls) * fs, 0);
function drSplit2(s: string): [string, string] | null {
  const cs = Array.from(s);
  let best: { at: number; cost: number } | null = null;
  for (let i = 1; i < cs.length; i++) {
    const a = cs[i - 1], b = cs[i];
    if (/[A-Za-z0-9]/.test(a) && /[A-Za-z0-9]/.test(b)) continue; // 不拆英文单词
    if (/[，。、！？：；,.!?:;）)」』》]/.test(b)) continue; // 行首不放标点
    const l = drW(cs.slice(0, i).join(""), 1, 0), r = drW(cs.slice(i).join(""), 1, 0);
    const cost = Math.max(l, r) * (a === " " || b === " " ? 0.97 : 1);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  return best ? [cs.slice(0, best.at).join("").trim(), cs.slice(best.at).join("").trim()] : null;
}
function drFit(s: string, maxW: number, base: number, min: number, ls: number) {
  if (drW(s, base, ls) <= maxW) return { fs: base, lines: [s] };
  const two = drSplit2(s);
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(drW(two[0], fs, ls), drW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  for (let fs = base; fs >= min; fs--) if (drW(s, fs, ls) <= maxW) return { fs, lines: [s] };
  return { fs: min, lines: two ?? [s] };
}

/** 原作自己画的三个图标(齿轮慢转 / 靶心飞镖扎入 / 气泡打字点),其余图标名走内置矢量图标库 + 点亮弹一下 */
function DrIcon({ name, t, at, cur, size, spd = 1 }: { name: string; t: number; at: number; cur: boolean; size: number; spd?: number }) {
  const key = name.trim().toLowerCase();
  const lit = t >= at;
  const since = Math.max(0, t - at) * spd; // 点亮后的流逝(按 1 倍速计)
  const box = { width: size, height: size, overflow: "visible" as const, display: "block", flex: "none" as const };
  if (key === "gear") {
    const ang = lit ? drOut(drProg(t, at, at + 0.6 / spd)) * 120 + (cur ? since * 40 : 0) : 0;
    return (
      <svg viewBox="0 0 24 24" style={box}>
        <g transform={`rotate(${ang.toFixed(2)} 12 11.7)`}>
          <path d="M13 2.5h-2l-.6 2.6a7.6 7.6 0 0 0-2 .8L6.2 4.5 4.8 5.9l1.4 2.2a7.6 7.6 0 0 0-.8 2L2.8 10.7v2l2.6.6a7.6 7.6 0 0 0 .8 2l-1.4 2.2 1.4 1.4 2.2-1.4a7.6 7.6 0 0 0 2 .8l.6 2.6h2l.6-2.6a7.6 7.6 0 0 0 2-.8l2.2 1.4 1.4-1.4-1.4-2.2a7.6 7.6 0 0 0 .8-2l2.6-.6v-2l-2.6-.6a7.6 7.6 0 0 0-.8-2l1.4-2.2-1.4-1.4-2.2 1.4a7.6 7.6 0 0 0-2-.8z" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
          <circle cx="12" cy="11.7" r="3.2" fill="none" stroke="currentColor" strokeWidth={1.6} />
        </g>
      </svg>
    );
  }
  if (key === "target") {
    const hit = drBack(drProg(t, at, at + 0.35 / spd));
    const off = lit ? drLerp(8, 0, hit) : 8;
    return (
      <svg viewBox="0 0 24 24" style={box}>
        <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth={1.6} />
        <circle cx="12" cy="12" r={(5.8 + (cur ? 0.6 * Math.sin(since * 5) : 0)).toFixed(3)} fill="none" stroke="currentColor" strokeWidth={1.6} />
        <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        <path d="M12 12 L20 4 M17 3.5 L20.5 3.5 L20.5 7" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" transform={`translate(${off.toFixed(2)} ${(-off).toFixed(2)})`} opacity={lit ? Math.min(1, hit * 1.5) : 0} />
      </svg>
    );
  }
  if (key === "chat") {
    // 轮到它之前打字点一直跳(等着说话),点亮后停住
    const waiting = !lit && t > at - 1.5 / spd;
    return (
      <svg viewBox="0 0 24 24" style={box}>
        <path d="M5 3.5h14a2.5 2.5 0 0 1 2.5 2.5v9a2.5 2.5 0 0 1-2.5 2.5h-8l-4.5 3.5v-3.5H5A2.5 2.5 0 0 1 2.5 15V6A2.5 2.5 0 0 1 5 3.5z" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
        {[0, 1, 2].map((k) => (
          <circle key={k} cx={8 + k * 4} cy={(10.5 - (waiting ? Math.max(0, Math.sin(t * spd * 7 - k * 0.9)) * 1.6 : 0)).toFixed(3)} r="1.3" fill="currentColor" />
        ))}
      </svg>
    );
  }
  if (!key || !hasVecIcon(key)) return null;
  const pop = lit ? drLerp(0.8, 1, drBack(drProg(t, at, at + 0.38 / spd))) : 1;
  const wob = cur ? Math.sin(since * 4) * 5 : 0;
  return (
    <span style={{ ...box, display: "inline-flex", transform: `scale(${pop.toFixed(4)}) rotate(${wob.toFixed(2)}deg)` }}>
      <VecIcon name={key} size={size} />
    </span>
  );
}

/** 通用录屏骨架(设计宽 1320,高跟画幅走):侧栏 / 画布预览 / 时间线 / 右侧 n 块面板(n = 步骤数) */
const DR_DW = 1320;

function DemoRailPlate({ params, playToken }: EffectProps<DemoRailParams>) {
  // 无底板:去掉编号圈的深色实心底(未点亮 / 已做完),场号和步骤字加投影、半亮字调亮;全屏底和录屏窗是内容本身,保留
  const bare = usePlateBare();
  const ratio = useStageRatio();
  const V = ratio === "v";
  const { w: SW, h: SH } = useStageSize();
  const uid = useId().replace(/:/g, "");
  const tp = params as DemoRailParams & { __start?: number; __end?: number };
  const t = useCardElapsed(tp as any, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点(LIT 步骤时刻)不动,卡点前后的动作按它加快
  // 以 a 为起点的动作窗口:o0~o1 秒(按 1 倍速写,自动除以速度)
  const PR = (a: number, o0: number, o1: number) => drProg(t, a + o0 / spd, a + o1 / spd);
  // 有 __end 才退场:最后 0.5 秒整屏收走;没有就一直停着
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const EXIT = D - 0.5 / spd;
  const pal = drPalette(params.accent);
  const A = pal.a;
  const darkInk = params.bg === "none" && params.theme === "light";
  const INK: Rgb = darkInk ? [24, 28, 38] : [244, 241, 236];

  // ---- 录屏素材(多段接力 / 倍速 / 变焦,和原卡同一套) ----
  const srcs = [params.videoSrc, params.videoSrc2, params.videoSrc3].map((x) => String(x ?? "").trim()).filter(Boolean);
  const clips = [params.clipStart, params.clipStart2, params.clipStart3];
  const total = Math.max(0.5, (tp.__end ?? 0) - (tp.__start ?? 0) || 8);
  const rate = Number(params.vidRate) || 1;
  const vidDurs = useVideoDurs(srcs);
  const seg = pickSeg(t, srcs, params.segSecs ?? "", total, vidDurs, clips, rate);
  const segSrc = srcs[seg.i] ?? "";
  const hasVideo = !!segSrc;
  const zm = zoomState(params.zooms, t, easeOutExpo);

  // ---- 步骤与时间点 ----
  const steps = parseSteps(params.steps);
  const n = steps.length;
  const times = (params.times ?? "").split("|").map((s) => parseFloat(s.trim())).filter((v) => Number.isFinite(v));
  const LIT = steps.map((_, i) => (times[i] != null ? times[i] : 0.6 + i * 1.6));
  let act = -1;
  LIT.forEach((a, i) => { if (t >= a) act = i; });

  // ---- 版式 ----
  const safeY = SH * (1 - drClamp(params.safeBottom ?? 14, 0, 25) / 100); // 字幕区上沿,下面不放东西
  const tilt = Number(params.tilt) || 0;
  const [aw, ah] = String(params.winAspect ?? "3/2").split("/").map(Number);
  const AR = (aw || 3) / (ah || 2);
  const hasScene = !!(params.scene || params.sceneZh);
  const RAIL_X = 112; // 编号圈圆心 x
  const TXT_X = 170;
  let W: number, H: number, winL: number, winT: number;
  // 面板通用的「水平/垂直位置」叠到录屏窗横移/纵移上(这张卡自己管落位,不走 hud-anchor)
  const mvX = (Number(params.winX) || 0) + (Number((params as { offsetX?: number }).offsetX) || 0);
  const mvY = (Number(params.winY) || 0) + (Number((params as { offsetY?: number }).offsetY) || 0);
  if (!V) {
    // 横版:窗右缘贴 SW−56、上下居中在 y≈468(原作 1320×880 落在 544,28);左边给步骤链至少留 466
    const botMax = safeY - 20, topMin = 24, leftMin = TXT_X + 260 + 16;
    W = Math.max(400, Number(params.winW) || 1320);
    W = Math.min(W, (botMax - topMin) * AR, SW - 24 - leftMin);
    H = W / AR;
    winL = drClamp(SW - 56 - W + mvX, leftMin, SW - 24 - W);
    winT = drClamp(Math.min(468 - H / 2, botMax - H) + mvY, topMin, botMax - H);
  } else {
    // 竖版:录屏在上(场号下面)、步骤链在下
    W = Math.min(Math.max(400, Number(params.winW) || 984), SW - 96, SH * 0.42 * AR);
    H = W / AR;
    winL = drClamp(48 + (SW - 96 - W) / 2 + mvX, 24, SW - 24 - W);
    winT = drClamp((hasScene ? 230 : 120) + mvY, 24, SH * 0.55 - H);
  }
  const k = W / DR_DW; // 骨架设计坐标 → 屏幕
  const DH = DR_DW / AR;
  const winB = winT + H;

  // 步骤文字:横版不伸进录屏窗,竖版不出画;先换行再缩字号(34 → 30)
  const txtMax = V ? SW - 60 - TXT_X : Math.max(260, winL - 16 - TXT_X); // 窗内倾后可见左缘比排版左缘靠右约 40
  const fits = steps.map((s) => drFit(s.zh, txtMax, 34, 30, 0.04));
  const blockH = (i: number) => 34 + fits[i].lines.length * fits[i].fs * 1.22;
  const minSp = n ? Math.max(...steps.map((_, i) => blockH(i) + 22)) : 0;
  let first = V ? winB + 150 : hasScene ? 380 : 220;
  const railEnd = safeY - 70;
  let sp = n > 1 ? Math.min(190, Math.max(minSp, (railEnd - first) / (n - 1))) : 0;
  if (n > 1 && first + sp * (n - 1) > railEnd) {
    first = Math.max(V ? winB + 110 : hasScene ? 250 : 120, railEnd - sp * (n - 1));
    sp = Math.max(60, (railEnd - first) / (n - 1));
  }
  const STEP_Y = steps.map((_, i) => first + i * sp);
  const RAIL_TOP = first - 80;
  const lastY = n ? STEP_Y[n - 1] : first;

  // ---- 背景 ----
  const bgIn = drOut(PR(0, 0, 0.22));
  const bgOut = drIO(PR(D, -0.32, 0));

  // ---- 窗 ----
  const wIn = PR(0, 0.06, 0.72), wE = drOut(wIn), wB = drBack(wIn);
  const wOut = drIn(PR(EXIT, 0, 0.38));
  const floatY = Math.sin(t * spd * 1.4) * 4, floatRX = Math.sin(t * spd * 0.9 + 0.6) * 0.5;
  const rotY = drLerp(-(tilt + 18), -tilt, wE) - 10 * wOut;
  const wtx = drLerp(160, 0, wE) + 180 * wOut;
  const wsc = drLerp(0.94, 1, Math.min(1, wB)) - 0.04 * wOut;
  const winOp = drOut(PR(0, 0.06, 0.4)) * (1 - wOut);
  const glowOp = 0.6 * wE * (1 - wOut) + 0.25 * Math.sin(t * spd * 2.2) * wE * (1 - wOut) * 0.4;
  const shU = PR(0, 0.45, 1.25);

  // ---- 骨架几何(设计坐标) ----
  const TLY = DH - 194; // 时间线条上沿
  const pvCY = (46 + TLY) / 2 - 6;
  const pvBase = Math.min(1, Math.max(0.45, (TLY - 46 - 80) / 300));
  const nSec = Math.max(1, n || 3);
  const secTop = 62, secBot = DH - 24, secGap = 14;
  const secH = (secBot - secTop - secGap * (nSec - 1)) / nSec;
  const SEC = Array.from({ length: nSec }, (_, i) => [946, secTop + i * (secH + secGap), 358, secH]);
  const trackY = (i: number) => SEC[i][1] + Math.min(secH * 0.5, 54);

  // ---- 高亮框:参数 spots(左X%|上Y%|宽%|高%)> 没录屏时落在右侧对应那块面板 > 有录屏时沿对角线均匀分布 ----
  const spotsRaw = String(params.spots ?? "").trim();
  const frameOff = /^off$/i.test(spotsRaw);
  const FW = hasVideo ? W : DR_DW, FH = hasVideo ? H : DH; // 框所在坐标系
  const userSpots = spotsRaw && !frameOff
    ? spotsRaw.split(/\n/).map((l) => l.split("|").map((v) => parseFloat(v))).filter((v) => v.length >= 4 && v.every(Number.isFinite))
    : [];
  const spotRect = (i: number): number[] => {
    const u = userSpots[Math.min(i, userSpots.length - 1)];
    if (u) return [(u[0] / 100) * FW, (u[1] / 100) * FH, (u[2] / 100) * FW, (u[3] / 100) * FH];
    if (!hasVideo) return SEC[Math.min(i, nSec - 1)];
    const m = Math.max(1, n), bw = Math.min(36, 110 / m), bh = Math.min(30, 90 / m);
    const cx = ((i + 0.5) / m) * 100, cy = ((i + 0.5) / m) * 100;
    return [(drClamp(cx - bw / 2, 3, 97 - bw) / 100) * FW, (drClamp(cy - bh / 2, 3, 97 - bh) / 100) * FH, (bw / 100) * FW, (bh / 100) * FH];
  };
  const showFrame = n > 0 && !frameOff;
  let fr = spotRect(0);
  for (let i = 1; i < n; i++) {
    const mv = drIO(PR(LIT[i], -0.3, 0.1));
    if (mv > 0) { const b = spotRect(i); fr = fr.map((v, j) => drLerp(v, b[j], mv)); }
  }
  const fIn = n ? drOut(PR(LIT[0], -0.05, 0.3)) : 0;
  const grow = (1 - fIn) * 10;
  const frOp = fIn * (0.75 + 0.25 * Math.sin(t * spd * 5));

  // ---- 光标(只在没放录屏时):逐步移到那一块,点亮那一刻点一下 ----
  const CK: [number, number, number][] = [[0.3, 640, Math.min(DH - 60, pvCY + 240)]];
  steps.forEach((_, i) => {
    const prev = CK[CK.length - 1][0];
    const arrive = Math.max(prev + 0.12, LIT[i] - 0.13);
    const sr = spotRect(i);
    const p: [number, number] = userSpots.length ? [sr[0] + sr[2] * 0.6, sr[1] + sr[3] * 0.55] : [960 + 330 * 0.62, trackY(i) + 4];
    CK.push([arrive, p[0], p[1]], [Math.max(arrive, LIT[i]) + 0.3, p[0], p[1]]);
  });
  const lastK = CK[CK.length - 1];
  if (n) CK.push([lastK[0] + 0.7, lastK[1] - 65, lastK[2] - 96]);
  const cursorAt = (tt: number): [number, number] => {
    if (tt <= CK[0][0]) return [CK[0][1], CK[0][2]];
    for (let i = 0; i < CK.length - 1; i++) {
      const a = CK[i], b = CK[i + 1];
      if (tt <= (n > 0 && i === CK.length - 2 ? a[0] + (b[0] - a[0]) / spd : b[0])) {
        // 到达时刻(b[0])是卡点,不动:移动压缩进到达前的 (b-a)/spd 秒;最后一段飘走没有卡点,从起点开始做
        const last = n > 0 && i === CK.length - 2;
        const u = drIO(last ? drProg(tt, a[0], a[0] + (b[0] - a[0]) / spd) : drProg(tt, b[0] - (b[0] - a[0]) / spd, b[0]));
        const dx = b[1] - a[1], dy = b[2] - a[2], len = Math.hypot(dx, dy) || 1;
        const arc = Math.sin(Math.PI * u) * Math.min(60, len * 0.12);
        return [drLerp(a[1], b[1], u) - (dy / len) * arc, drLerp(a[2], b[2], u) + (dx / len) * arc];
      }
    }
    const L = CK[CK.length - 1];
    return [L[1] + Math.sin(tt * spd * 2.1) * 6, L[2] + Math.cos(tt * spd * 1.7) * 4];
  };
  const pressedNow = LIT.some((c) => t >= c - 0.06 / spd && t <= c + 0.07 / spd);
  const cp = cursorAt(t);
  let ripR = 0, ripOp = 0, ripP: [number, number] = [0, 0];
  LIT.forEach((c) => { const u = PR(c, 0, 0.45); if (t >= c && u < 1) { ripP = cursorAt(c); ripR = 6 + 34 * drOut(u); ripOp = 0.8 * (1 - u); } });

  // 预览卡:每点一下闪一下、轻轻鼓一下,强调条一步步变长
  let bump = 1, flash = 0, done = 0;
  LIT.forEach((c) => {
    bump += 0.04 * Math.sin(Math.PI * PR(c, 0, 0.42));
    const fu = PR(c, 0, 0.45);
    if (fu > 0) flash = 0.35 * (1 - drOut(fu));
    done += drOut(PR(c, 0, 0.4));
  });
  const pvS = pvBase * bump;
  const cw = 380 * pvS, ch = 270 * pvS, pvX = 565 - cw / 2, pvY = pvCY - ch / 2;
  const pvAcc = (70 + 230 * (n ? done / n : 0.4) + 20 * Math.sin(t * spd * 1.6) * 0.5) * pvS;
  const ph = 230 + ((t * spd * 150) % 660);
  const sideRows = Math.max(1, Math.min(12, Math.floor((DH - 96) / 44)));

  // ---- 场号 / 竖线 ----
  const sceneMaxW = V ? SW - 140 : Math.max(240, winL - 120);
  const sceneChars = Array.from(params.scene || "");
  // 等宽字:半角约 0.62em、全角 1em,再加 0.22em 字距
  const sceneEm = sceneChars.reduce((w, c) => w + (drWide(c) ? 1 : 0.62) + 0.22, 0);
  const sceneFs = Math.max(18, Math.min(30, (sceneMaxW - 24) / Math.max(1, sceneEm)));
  const sceneWrap = sceneEm * 18 > sceneMaxW - 24; // 18px 还放不下就换行
  const sOut = drIn(PR(EXIT, 0, 0.3));
  const subU = drOut(PR(0, 0.38, 0.8));
  const trackU = drIO(PR(0, 0.2, 0.75));
  let level = RAIL_TOP, flowing = false;
  STEP_Y.forEach((y, i) => {
    const a = LIT[i] - (i === 0 ? 0.35 : 0.45) / spd, from = i === 0 ? RAIL_TOP : STEP_Y[i - 1];
    if (t >= a) { const u = drProg(t, a, LIT[i]); level = drLerp(from, y, drIO(u)); if (u > 0 && u < 1) flowing = true; }
  });
  const railOut = drIn(PR(EXIT, 0, 0.35));
  const headOp = level > RAIL_TOP + 1 && flowing ? 1 : 0;

  const mono = '"SF Mono","Menlo","Monaco","Consolas",monospace';
  const dimSub = bare ? 0.88 : 0.62;
  const iconNum = params.bullet === "icon";

  return (
    <div
      className="hud dmr-plate"
      style={{ position: "absolute", left: 0, top: 0, width: SW, height: SH, overflow: "hidden", pointerEvents: "none", opacity: 1, color: drRgba(INK), fontFamily: '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif' }}
    >
      {/* 全屏底:暖调深色 + 窗后强调色辉光 + 点阵 + 极淡噪点 + 暗角 */}
      {params.bg !== "none" && (
        <div style={{ position: "absolute", inset: 0, opacity: bgIn * (1 - bgOut) }}>
          <div style={{ position: "absolute", inset: 0, background: `radial-gradient(${Math.round(W * 0.83)}px ${Math.round(H * 0.86)}px at ${Math.round(winL + W * 0.53)}px ${Math.round(winT + H * 0.45)}px, ${drRgba(A, 0.1)}, ${drRgba(A, 0)} 70%), radial-gradient(900px 700px at 160px ${Math.round(SH * 0.48)}px, rgba(90,110,160,0.10), rgba(0,0,0,0) 70%), linear-gradient(180deg, #121318 0%, #0b0c0f 100%)` }} />
          <svg width={SW} height={SH} style={{ position: "absolute", inset: 0, opacity: 0.5 }}>
            <defs>
              <pattern id={`dr-dots-${uid}`} width="40" height="40" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="rgba(255,255,255,0.07)" /></pattern>
            </defs>
            <rect width={SW} height={Math.round(safeY)} fill={`url(#dr-dots-${uid})`} />
          </svg>
          <svg width={SW} height={SH} style={{ position: "absolute", inset: 0, opacity: 0.07, mixBlendMode: "overlay" }}>
            <filter id={`dr-nz-${uid}`}><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={7} stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /></filter>
            <rect width={SW} height={SH} filter={`url(#dr-nz-${uid})`} />
          </svg>
          <div style={{ position: "absolute", inset: 0, background: `radial-gradient(${Math.round(SW * 0.73)}px ${Math.round(SH * 0.83)}px at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)` }} />
        </div>
      )}

      {/* 录屏窗 */}
      <div style={{ position: "absolute", inset: 0, perspective: 2400, perspectiveOrigin: `${Math.round(winL + W / 2)}px ${Math.round(winT + H / 2)}px` }}>
        <div style={{ position: "absolute", left: winL + 56 * k, top: winT + 92 * k, width: W - 20 * k, height: H - 60 * k, borderRadius: 40, background: `radial-gradient(closest-side, ${drRgba(A, 0.22)}, ${drRgba(A, 0)})`, filter: "blur(30px)", opacity: glowOp, transform: `translateX(${(wtx * 0.6).toFixed(1)}px)` }} />
        <div
          data-fx-role="frame"
          data-drag-x="winX"
          data-drag-y="winY"
          style={{
            position: "absolute", left: winL, top: winT, width: W, height: H, borderRadius: 18, overflow: "hidden", background: "#15161b",
            transformOrigin: "100% 50%", pointerEvents: "auto", cursor: "grab", opacity: winOp,
            boxShadow: "0 0 0 1px rgba(255,255,255,0.09), 0 40px 90px rgba(0,0,0,0.6), 0 12px 30px rgba(0,0,0,0.45)",
            transform: `translate3d(${wtx.toFixed(2)}px,${(floatY - 6 * wE).toFixed(2)}px,0) rotateY(${rotY.toFixed(3)}deg) rotateX(${floatRX.toFixed(3)}deg) scale(${wsc.toFixed(4)})`,
          }}
        >
          {hasVideo ? (
            <div style={{ position: "absolute", inset: 0, transform: `scale(${zm.zk.toFixed(3)})`, transformOrigin: `${zm.zx.toFixed(1)}% ${zm.zy.toFixed(1)}%` }}>
              {isVideoSrc(segSrc) ? (
                <FxVideo key={seg.i} src={segSrc} tStart={(tp.__start ?? 0) + seg.at} clipStart={Number(clips[seg.i]) || 0} rate={rate} loop style={{ width: "100%", height: "100%", objectFit: params.fit ?? "contain", display: "block" }} />
              ) : (
                <img src={segSrc} alt="" onError={imgRetry(segSrc)} style={{ width: "100%", height: "100%", objectFit: params.fit ?? "contain", display: "block" }} />
              )}
              {showFrame && (
                <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
                  <rect x={fr[0] - grow} y={fr[1] - grow} width={fr[2] + grow * 2} height={fr[3] + grow * 2} rx={14} fill={drRgba(A, 0.06)} stroke={drRgba(A)} strokeWidth={2.5} opacity={frOp} />
                </svg>
              )}
            </div>
          ) : (
            /* 占位骨架:不带文字的通用编辑器界面 */
            <svg width={W} height={H} viewBox={`0 0 ${DR_DW} ${DH}`} style={{ position: "absolute", left: 0, top: 0 }}>
              <defs>
                <pattern id={`dr-cd-${uid}`} width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="rgba(255,255,255,0.06)" /></pattern>
                <linearGradient id={`dr-cg-${uid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#23252c" /><stop offset="1" stopColor="#1a1b21" /></linearGradient>
              </defs>
              {/* 标题栏 */}
              <rect x="0" y="0" width={DR_DW} height="46" fill="#1c1d23" />
              <rect x="0" y="45" width={DR_DW} height="1" fill="rgba(255,255,255,0.06)" />
              <circle cx="24" cy="23" r="6" fill="#ff5f57" opacity="0.85" />
              <circle cx="44" cy="23" r="6" fill="#febc2e" opacity="0.85" />
              <circle cx="64" cy="23" r="6" fill="#28c840" opacity="0.85" />
              <rect x="480" y="14" width="360" height="18" rx="9" fill="rgba(255,255,255,0.06)" />
              <rect x="1200" y="15" width="90" height="16" rx="8" fill="rgba(255,255,255,0.05)" />
              {/* 侧栏 */}
              <rect x="0" y="46" width="200" height={DH - 46} fill="#18191e" />
              <rect x="199" y="46" width="1" height={DH - 46} fill="rgba(255,255,255,0.06)" />
              <rect x="8" y={76 + 2 * 44 - 8} width="184" height="32" rx="8" fill={drRgba(A, 0.12)} />
              {Array.from({ length: sideRows }, (_, r) => (
                <g key={r}>
                  <rect x="18" y={76 + r * 44} width="16" height="16" rx="4" fill={`rgba(255,255,255,${r === 2 ? 0.35 : 0.14})`} />
                  <rect x="44" y={80 + r * 44} width={70 + ((r * 37) % 60)} height="8" rx="4" fill={`rgba(255,255,255,${r === 2 ? 0.35 : 0.12})`} />
                </g>
              ))}
              {/* 画布 + 预览卡 */}
              <rect x="200" y="46" width="730" height={DH - 46} fill="#101115" />
              <rect x="200" y="46" width="730" height={Math.max(0, TLY - 46)} fill={`url(#dr-cd-${uid})`} />
              <rect x={pvX} y={pvY} width={cw} height={ch} rx={22} fill={`url(#dr-cg-${uid})`} stroke="rgba(255,255,255,0.08)" />
              <circle cx={pvX + 64 * pvS} cy={pvY + 64 * pvS} r={30 * pvS} fill={drRgba(A)} />
              <rect x={pvX + 34 * pvS} y={pvY + 128 * pvS} width={230 * pvS} height={16 * pvS} rx={6} fill="rgba(255,255,255,0.75)" />
              <rect x={pvX + 34 * pvS} y={pvY + 160 * pvS} width={300 * pvS} height={11 * pvS} rx={5} fill="rgba(255,255,255,0.28)" />
              <rect x={pvX + 34 * pvS} y={pvY + 182 * pvS} width={250 * pvS} height={11 * pvS} rx={5} fill="rgba(255,255,255,0.18)" />
              <rect x={pvX + 34 * pvS} y={pvY + 222 * pvS} width={pvAcc} height={14 * pvS} rx={4} fill={drRgba(A)} />
              <rect x={pvX} y={pvY} width={cw} height={ch} rx={22} fill="#fff" opacity={flash} />
              {/* 时间线 + 一直在走的播放头 */}
              <rect x="200" y={TLY} width="730" height="1" fill="rgba(255,255,255,0.06)" />
              {[[230, 0, 180, 0.3], [420, 0, 260, 0.18], [690, 0, 210, 0.24], [230, 1, 120, 0.12], [360, 1, 330, 0.2], [700, 1, 120, 0.14], [260, 2, 420, 0.1]].map(([x, r, w, o], j) => (
                <rect key={j} x={x} y={TLY + 26 + r * 44} width={w} height="32" rx="7" fill={j === 1 ? drRgba(A) : `rgba(255,255,255,${o})`} opacity={j === 1 ? 0.55 : 1} />
              ))}
              <rect x={ph - 1} y={TLY + 14} width="2" height="160" fill={drRgba(A)} />
              <circle cx={ph} cy={TLY + 14} r="5" fill={drRgba(A)} />
              {/* 右侧面板:每步一块,点到那块时它的条点亮 */}
              <rect x="930" y="46" width="390" height={DH - 46} fill="#17181d" />
              <rect x="930" y="46" width="1" height={DH - 46} fill="rgba(255,255,255,0.06)" />
              {SEC.map(([, y], i) => {
                const lu = n ? drOut(PR(LIT[i] ?? Infinity, 0, 0.45)) : 0;
                const ty = trackY(i);
                const base = 0.18 + 0.1 * (i % 3);
                return (
                  <g key={i}>
                    <rect x="960" y={y + 16} width={80 + ((i * 37) % 50)} height="10" rx="5" fill="rgba(255,255,255,0.22)" />
                    <rect x="960" y={ty - 3} width="330" height="6" rx="3" fill="rgba(255,255,255,0.10)" />
                    <rect x="960" y={ty - 3} width={330 * drLerp(base, 0.86, lu)} height="6" rx="3" fill={drRgba(A)} opacity={drLerp(0.35, 1, lu)} />
                    <circle cx={960 + 330 * drLerp(base, 0.86, lu)} cy={ty} r={11 + 2 * Math.sin(Math.PI * PR(LIT[i] ?? Infinity, 0, 0.3))} fill="#f4f1ec" stroke="rgba(0,0,0,0.4)" strokeWidth={1} />
                    {secH >= 110 && <rect x="960" y={y + secH - 40} width={140 + ((i * 53) % 90)} height="10" rx="5" fill="rgba(255,255,255,0.12)" />}
                    {secH >= 140 && <rect x="960" y={y + secH - 22} width={220 - ((i * 41) % 70)} height="10" rx="5" fill="rgba(255,255,255,0.08)" />}
                  </g>
                );
              })}
              {showFrame && (
                <rect x={fr[0] - grow} y={fr[1] - grow} width={fr[2] + grow * 2} height={fr[3] + grow * 2} rx={14} fill={drRgba(A, 0.06)} stroke={drRgba(A)} strokeWidth={1.5} opacity={frOp} />
              )}
              {n > 0 && <circle cx={ripP[0]} cy={ripP[1]} r={ripR} fill="none" stroke="#fff" strokeWidth={2} opacity={ripOp} />}
              {n > 0 && (
                <g transform={`translate(${cp[0].toFixed(2)} ${cp[1].toFixed(2)}) scale(${pressedNow ? 0.86 : 1})`} opacity={drOut(PR(0, 0.3, 0.55))}>
                  <path d="M0 0 L0 30 L8 23 L14 36 L20 33 L14 21 L25 21 Z" fill="#fff" stroke="#111" strokeWidth={1.6} strokeLinejoin="round" />
                </g>
              )}
            </svg>
          )}
          {/* 扫光 */}
          <div style={{ position: "absolute", top: -200 * k, left: drLerp(-400, 1500, drIO(shU)) * k, width: 260 * k, height: H + 400 * k, transform: "rotate(18deg)", background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.10), rgba(255,255,255,0))", opacity: shU > 0 && shU < 1 ? 1 : 0 }} />
          {/* 两段以上才出:拼接的第几段 */}
          {srcs.length > 1 && (
            <span style={{ position: "absolute", right: 14, bottom: 12, display: "flex", gap: 7, padding: "6px 9px", borderRadius: 999, background: "rgba(10,12,18,0.55)" }}>
              {srcs.map((_, i) => (
                <i key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: i === seg.i ? drRgba(A) : "rgba(255,255,255,0.32)", transform: i === seg.i ? "scale(1.25)" : undefined }} />
              ))}
            </span>
          )}
        </div>
      </div>

      {/* 场号 */}
      {hasScene && (
        <div style={{ position: "absolute", left: 80, top: 70, maxWidth: sceneMaxW, opacity: 1 - sOut, transform: `translateX(${(-50 * sOut).toFixed(2)}px)`, filter: bare ? BARE_SHADOW : undefined }}>
          {params.scene && (
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ width: 10, height: 10, flex: "none", background: drRgba(A), borderRadius: 2, boxShadow: `0 0 14px ${drRgba(A, 0.8)}`, transform: `scale(${drBack(PR(0, 0.1, 0.4)).toFixed(3)})` }} />
              <div style={{ fontFamily: mono, fontSize: sceneFs, fontWeight: 700, letterSpacing: "0.22em", color: darkInk ? drRgba(INK) : "#f4f1ec", whiteSpace: sceneWrap ? "normal" : "nowrap", lineHeight: 1.3 }}>
                {sceneChars.map((c, i) => {
                  const u = drOut(PR(0, 0.12 + i * 0.03, 0.5 + i * 0.03));
                  return <span key={i} style={{ display: "inline-block", opacity: u, transform: `translateY(${((1 - u) * 22).toFixed(2)}px)` }}>{c === " " ? " " : c}</span>;
                })}
              </div>
            </div>
          )}
          <div style={{ height: 1, width: 300, margin: "16px 0 14px", background: `linear-gradient(90deg, ${drRgba(INK, 0.45)}, ${drRgba(INK, 0)})`, transformOrigin: "left center", transform: `scaleX(${drIO(PR(0, 0.25, 0.75)).toFixed(4)})` }} />
          {params.sceneZh && (
            <div style={{ fontSize: 22, color: drRgba(INK, dimSub), letterSpacing: "0.12em", lineHeight: 1.35, opacity: subU, transform: `translateY(${((1 - subU) * 10).toFixed(2)}px)` }}>{params.sceneZh}</div>
          )}
        </div>
      )}

      {/* 竖线 + 注水 */}
      {n > 0 && (
        <svg width={SW} height={SH} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: 1 - railOut, transform: `translateX(${(-40 * railOut).toFixed(2)}px)` }}>
          <defs>
            <linearGradient id={`dr-fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={drRgba(A)} stopOpacity={0.35} />
              <stop offset="1" stopColor={drRgba(pal.light)} />
            </linearGradient>
          </defs>
          <line x1={RAIL_X} y1={RAIL_TOP} x2={RAIL_X} y2={drLerp(RAIL_TOP, lastY, trackU)} stroke={drRgba(INK, darkInk ? 0.25 : 0.14)} strokeWidth={2} />
          <rect x={RAIL_X - 3} y={RAIL_TOP} width={6} height={Math.max(0, level - RAIL_TOP)} rx={3} fill={`url(#dr-fill-${uid})`} />
          <circle cx={RAIL_X} cy={level} r={7} fill={drRgba(pal.head)} opacity={headOp} />
          <circle cx={RAIL_X} cy={level} r={18 + 4 * Math.sin(t * spd * 20)} fill={drRgba(A)} opacity={headOp * 0.35} />
        </svg>
      )}

      {/* 步骤 */}
      {steps.map((s, i) => {
        const y = STEP_Y[i];
        const at = LIT[i];
        const inU = drOut(PR(0, 0.28 + i * 0.09, 0.7 + i * 0.09));
        const exo = Math.min(i, 6) * 0.05;
        const outS = drIn(PR(EXIT, exo, exo + 0.3));
        const lit = t >= at;
        const cur = act === i;
        const pop = lit ? drBack(PR(at, 0, 0.38)) : 0;
        const anticip = !lit && t > at - 0.25 / spd ? PR(at, -0.25, 0) : 0;
        const sc = lit ? drLerp(0.82, 1, pop) * (cur ? 1 + 0.025 * Math.sin((t - at) * spd * 4) : 0.92) : 1 + anticip * 0.06;
        const rU = PR(at, 0, 0.7);
        const textU = lit ? drOut(PR(at, 0, 0.5)) : 0;
        const gOut = act > i ? drOut(PR(LIT[i + 1], 0, 0.3)) : 0;
        const fit = fits[i];
        const bh = blockH(i);
        const txtW = Math.min(txtMax, Math.max(...fit.lines.map((l) => drW(l, fit.fs, 0.04))));
        const numBg = lit ? (cur ? drRgba(A) : bare ? "transparent" : drRgba(pal.dark)) : bare ? "transparent" : "#14151a";
        const numBorder = lit ? drRgba(A) : drRgba(INK, (darkInk ? 0.35 : 0.2) + anticip * 0.4);
        const numColor = lit ? (cur ? drRgba(pal.ink) : drRgba(pal.light)) : drRgba(INK, bare ? 0.7 : 0.45);
        const zhColor = lit ? (cur ? (darkInk ? drRgba(INK) : "#ffffff") : drRgba(INK, dimSub)) : drRgba(INK, bare ? 0.45 : 0.3);
        const enColor = lit ? (cur ? drRgba(A) : drRgba(pal.light, bare ? 0.85 : 0.6)) : drRgba(INK, bare ? 0.42 : 0.26);
        const showIcon = !iconNum && !!s.icon;
        return (
          <div key={i} style={{ position: "absolute", left: 0, top: y - 60, width: SW, height: 120, opacity: inU * (1 - outS), transform: `translate(${(-50 * outS).toFixed(2)}px,${((1 - inU) * 24).toFixed(2)}px)` }}>
            <div style={{ position: "absolute", left: 150, top: 60 - (bh + 24) / 2, width: txtW + 60, height: bh + 24, borderRadius: 14, background: `linear-gradient(90deg, ${drRgba(A, 0.16)}, ${drRgba(A, 0)})`, transformOrigin: "left center", opacity: lit ? drOut(PR(at, 0, 0.35)) * (1 - gOut) : 0, transform: `scaleX(${(lit ? drLerp(0.4, 1, drOut(PR(at, 0, 0.45))) : 0.4).toFixed(3)})` }} />
            <div style={{ position: "absolute", left: RAIL_X - 30, top: 30, width: 60, height: 60, borderRadius: "50%", border: `2px solid ${drRgba(A)}`, boxSizing: "border-box", opacity: lit && rU < 1 ? 0.9 * (1 - rU) : 0, transform: `scale(${(1 + 1.3 * drOut(rU)).toFixed(3)})` }} />
            <div style={{ position: "absolute", left: RAIL_X - 30, top: 30, width: 60, height: 60, borderRadius: "50%", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: mono, fontSize: 22, fontWeight: 700, background: numBg, border: `2px solid ${numBorder}`, color: numColor, boxShadow: lit && cur ? `0 0 ${(24 + 8 * Math.sin(t * spd * 3)).toFixed(1)}px ${drRgba(A, 0.55)}` : "none", transform: `scale(${sc.toFixed(4)})` }}>
              {iconNum && s.icon && (["gear", "target", "chat"].includes(s.icon.toLowerCase()) || hasVecIcon(s.icon)) ? <DrIcon name={s.icon} t={t} at={at} cur={cur} size={28} spd={spd} /> : i + 1}
            </div>
            <div data-fx-role="label" style={{ position: "absolute", left: TXT_X, top: 60 - bh / 2 - 4, width: txtMax, filter: bare ? BARE_SHADOW : undefined, transform: `translateX(${(cur ? 10 * textU : lit ? 4 : 0).toFixed(2)}px)` }}>
              {(s.en || showIcon) && (
                <div style={{ display: "flex", alignItems: "center", gap: 10, height: 26, fontFamily: mono, fontSize: 14, letterSpacing: "0.2em", color: enColor, whiteSpace: "nowrap", overflow: "hidden" }}>
                  {showIcon && <DrIcon name={s.icon} t={t} at={at} cur={cur} size={26} spd={spd} />}
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{s.en}</span>
                </div>
              )}
              <div style={{ fontSize: fit.fs, fontWeight: 700, marginTop: s.en || showIcon ? 8 : 0, letterSpacing: "0.04em", lineHeight: 1.22, color: zhColor, whiteSpace: "nowrap" }}>
                {fit.lines.map((l, j) => <div key={j}>{l}</div>)}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DemoRail(props: EffectProps<DemoRailParams>) {
  const emph = useEmph();
  return emph === "plate" ? <DemoRailPlate {...props} /> : <DemoRailClassic {...props} />;
}

export const demoRailDef: EffectDef<DemoRailParams> = {
  id: "demo-rail",
  /** 不吃「卡片大小」:自带「录屏窗放大」 */
  scalable: false,
  name: "DemoRail",
  description: "演示轨 · 录屏靠右微倾 + 左侧编号步骤链逐步点亮",
  tags: ["3D 浮屏", "逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    scene: "",
    sceneZh: "",
    steps: "",
    times: "",
    videoSrc: "",
    clipStart: 0,
    tilt: 6,
    videoSrc2: "",
    clipStart2: 0,
    videoSrc3: "",
    clipStart3: 0,
    segSecs: "",
    vidRate: 1,
    winW: 1180,
    winAspect: "16/9",
    fit: "contain",
    winX: 0,
    winY: 0,
    bullet: "num",
    zooms: "",
    safeBottom: 12,
    bg: "dark",
    accent: "blue",
    spots: "",
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    { key: "scene", label: "场号(SCENE 01)", type: "text" },
    { key: "sceneZh", label: "场号中文小字", type: "text" },
    { key: "steps", label: "步骤(一行一步:中文|EN|图标名)", type: "textarea" },
    { key: "times", label: "每步点亮秒(| 分隔)", type: "text" },
    { key: "videoSrc", label: "录屏路径(/demo/xxx.mp4)", type: "text" },
    { key: "clipStart", label: "素材起始秒", type: "range", min: 0, max: 300, step: 1, unit: "s" },
    { key: "videoSrc2", label: "第 2 段录屏(可空)", type: "text" },
    { key: "clipStart2", label: "第 2 段从第几秒开始播", type: "range", min: 0, max: 600, step: 1, unit: "s" },
    { key: "videoSrc3", label: "第 3 段录屏(可空)", type: "text" },
    { key: "clipStart3", label: "第 3 段从第几秒开始播", type: "range", min: 0, max: 600, step: 1, unit: "s" },
    { key: "segSecs", label: "每段各播几秒(逗号分隔,如 3,4,3;留空=素材播完就换下一段)", type: "text" },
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
    { key: "tilt", label: "录屏窗倾斜(度)", type: "range", min: 0, max: 14, step: 1, unit: "°" },
    { key: "winW", label: "录屏窗放大(宽度 px)", type: "range", min: 700, max: 1900, step: 20, unit: "px" },
    {
      key: "winAspect",
      label: "录屏画幅(和你的录屏对齐)",
      type: "select",
      options: [
        { label: "16:9(常见录屏)", value: "16/9" },
        { label: "16:10(Mac 全屏)", value: "16/10" },
        { label: "3:2", value: "3/2" },
        { label: "4:3", value: "4/3" },
        { label: "1:1 方", value: "1/1" },
        { label: "9:16 竖", value: "9/16" },
      ],
    },
    {
      key: "fit",
      label: "画面怎么塞进窗口",
      type: "select",
      options: [
        { label: "完整显示(留边,不裁)", value: "contain" },
        { label: "填满(会裁掉边上)", value: "cover" },
      ],
    },
    { key: "winX", label: "录屏窗横移(px)", type: "range", min: -900, max: 400, step: 10, unit: "px" },
    { key: "winY", label: "录屏窗纵移(px)", type: "range", min: -200, max: 400, step: 10, unit: "px" },
    {
      key: "bullet",
      label: "步骤编号样式",
      type: "select",
      options: [
        { label: "数字圆圈", value: "num" },
        { label: "图标", value: "icon" },
      ],
    },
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
    { key: "spots", label: "每步高亮框位置(一行一步:左X%|上Y%|宽%|高%;留空=均匀分布;off=不画)(精修版)", type: "textarea", rows: 2 },
  ],
  Component: DemoRail,
};

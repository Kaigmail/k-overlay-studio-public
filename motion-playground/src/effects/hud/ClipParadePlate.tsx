import { useId } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { EffectProps } from "../types";
import { BARE_SHADOW, usePlateBare } from "../styles/emph";
import { useStageRatio, useStageSize } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo, isVideoSrc } from "./MediaImg";
import { imgRetry } from "./imgRetry";
import { parseMediaList } from "./mediaList";
import { ACCENT_SWATCH, ACCENT_VAR } from "./accent";
import { dustFieldDef } from "./DustField";
import type { ClipParadeParams } from "./ClipParade";

/*
 * 素材墙收队 · 精修版(醒目开「垫底板 / 新动效·无底板」时走)。
 * 逐拍照搬隔离 Opus 原作 board.html 的 renderAt:
 *   进场 —— 每块窗阻尼弹簧上浮(轻微过冲、缩放 0.94→1、多歪 3° 再回正),透明度 0.22 秒到满;
 *   大字说明 —— 普通 / 流动蓝紫渐变 / 等宽逐字打出 + 闪烁光标 + 逐段画出的小流程图;
 *   收队 —— 逐块 quart 缓动飞进侧栏,走上拱 60px 的弧线并带惯性倾斜,落位微弹一次 + 边框闪一下暖光,
 *           缩略图下滑出「字母 + 说明」小签,大字说明在起飞前淡出;
 *   晚进场的对比窗 —— 从左侧弹簧滑入(0.92→1),名字标签带呼吸点滑出,四周两段对向霓虹光弧带三节拖尾绕圈;
 *   让位 —— 到点平滑上移;角标在让位前先收走;有结束时间时最后 0.5 秒全部淡出右移。
 * 窗里没放素材时画原作那种不带文字的会动的画面骨架;放了素材就直接播素材。
 * 示例字(「蓝紫渐变」「代码示意图」「别人做出来的」「SAME AI」)全部走卡参数 cap/label/kicker,空着就不画。
 */

type RGB = [number, number, number];
const MONO = '"SF Mono", Menlo, "PingFang SC", monospace';
const FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const FLY = 0.6; // 原作:飞行时长
const OUT_AT = 0.5; // 原作:结束前 0.5 秒开始收场
const CHIP_H = 46; // 缩略图下小签占的高度(含间距)
const ROW_GAP = 38; // 小签和下一张缩略图的距离(原作 268→560)
const FREE_ROT = [-1.1, 0.9, -0.5, 1.1]; // 原作 A -1.1° / B 0.9°

/* ── 原作的工具函数(原样搬;prog 先比端点,退场时刻为 Infinity 时不出 NaN) ── */
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const prog = (t: number, a: number, d: number) => (t <= a ? 0 : t >= a + d ? 1 : (t - a) / d);
const eOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const eInOutCubic = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const eInOutQuart = (p: number) => (p < 0.5 ? 8 * p * p * p * p : 1 - Math.pow(-2 * p + 2, 4) / 2);
const spring = (s: number, k = 7, w = 13) => (s <= 0 ? 0 : 1 - Math.exp(-k * s) * Math.cos(w * s));
const frac = (x: number) => x - Math.floor(x);

function accRgb(accent?: string): RGB {
  // 原作橙 #FF8A2A;其余预设取色盘,自定义色直接用
  const a = accent ?? "orange";
  const hex = /^#[0-9a-fA-F]{6}$/.test(a) ? a : ACCENT_SWATCH[a] ?? "#FF8A2A";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mix = (a: RGB, b: RGB, x: number): RGB => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * x)) as RGB;
const rgb = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;
const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const WHITE: RGB = [255, 255, 255];

/* ── 排版:先换行(自然断开,最多两行)再缩字号,有下限 ── */
const isWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const isWord = (c: string) => /[A-Za-z0-9]/.test(c);
const em = (c: string) => (isWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const lineW = (cs: string[], fs: number, ls: number) => cs.reduce((w, c) => w + (em(c) + ls) * fs, 0);
type Fit = { fs: number; lines: string[] };
function split2(cs: string[]): [string[], string[]] | null {
  const w = cs.map(em);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    if (isWord(cs[i - 1]) && isWord(cs[i])) continue;
    if (/[，。、！？：；,.!?:;）)」』》]/.test(cs[i])) continue;
    const cost = Math.max(acc, total - acc);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  if (!best) return null;
  return [cs.slice(0, best.at), cs.slice(best.at)].map((l) => Array.from(l.join("").trim())) as [string[], string[]];
}
/** 单行原字号 → 单行缩到 oneMin → 两行(往下缩到 min);两行还放不下就停在 min,交给浏览器折行 */
function fit(text: string, maxW: number, base: number, oneMin: number, min: number, ls: number): Fit {
  const cs = Array.from(text.trim());
  for (let fs = base; fs >= oneMin; fs--) if (lineW(cs, fs, ls) <= maxW) return { fs, lines: [cs.join("")] };
  const two = cs.length >= 2 ? split2(cs) : null;
  if (two)
    for (let fs = oneMin; fs >= min; fs--)
      if (Math.max(lineW(two[0], fs, ls), lineW(two[1], fs, ls)) <= maxW) return { fs, lines: two.map((l) => l.join("")) };
  return { fs: min, lines: two ? two.map((l) => l.join("")) : [cs.join("")] };
}
const Lines = ({ f }: { f: Fit }) => (
  <>
    {f.lines.map((l, i) => (
      <div key={i}>{l}</div>
    ))}
  </>
);

interface Tile {
  src: string;
  clip: number;
  label: string;
  cap: string;
  fx: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  late: boolean;
  num?: number;
  keyX?: string;
  keyY?: string;
}

/* ═════════ 窗里的画面骨架(原作三种,无文字;设计尺寸里画好再按窗宽缩放) ═════════ */
const BLOBS: [string, number][] = [["#3d6bff", 420], ["#8b4dff", 380], ["#3fd0ff", 300], ["#c070ff", 260]];
function SceneBlobs({ t }: { t: number }) {
  return (
    <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg,#0c1030,#1a0f3a 60%,#0a1a3a)", overflow: "hidden" }}>
      {BLOBS.map(([c, r], i) => {
        const a = t * (0.5 + i * 0.17) + i * 1.7;
        const cx = 430 + Math.cos(a) * (180 + i * 40) - r / 2;
        const cy = 242 + Math.sin(a * 1.3) * (110 + i * 10) - r / 2;
        return (
          <div
            key={i}
            style={{
              position: "absolute", left: 0, top: 0, width: r, height: r, borderRadius: "50%", opacity: 0.85, mixBlendMode: "screen",
              background: `radial-gradient(circle at 50% 50%,${c} 0%,${c}00 70%)`,
              transform: `translate(${cx}px,${cy}px) scale(${1 + 0.12 * Math.sin(t * 1.4 + i)})`,
            }}
          />
        );
      })}
      <div
        style={{
          position: "absolute", left: 0, top: 0, width: 190, height: 190, borderRadius: "50%",
          border: "2px solid rgba(255,255,255,.35)", boxShadow: "0 0 40px rgba(160,140,255,.5) inset",
          transform: `translate(${335 + Math.sin(t * 0.9) * 30}px,${147 + Math.cos(t * 0.7) * 18}px) scale(${1 + 0.06 * Math.sin(t * 2)})`,
        }}
      />
    </div>
  );
}

const CODE_ROWS: [number, [number, string][]][] = [
  [0, [[60, "#c792ea"], [120, "#82aaff"]]], [1, [[40, "#89ddff"], [160, "#c3e88d"]]], [1, [[90, "#ffcb6b"], [70, "#eeffff"], [50, "#f78c6c"]]],
  [2, [[130, "#82aaff"], [90, "#c3e88d"]]], [2, [[60, "#89ddff"], [150, "#eeffff"]]], [1, [[50, "#c792ea"]]], [0, []],
  [0, [[70, "#c792ea"], [100, "#ffcb6b"]]], [1, [[110, "#82aaff"], [60, "#eeffff"]]], [1, [[80, "#c3e88d"], [40, "#f78c6c"]]], [0, [[30, "#c792ea"]]],
];
const NODES = [[60, 70], [200, 70], [130, 190], [60, 310], [220, 310]];
const EDGES = [[0, 2], [1, 2], [2, 3], [2, 4]];
/** 原作用 getTotalLength 取脉冲点;这里直接按三次贝塞尔算(逐帧确定) */
function edgePt(e: number, u: number): [number, number] {
  const [a, b] = EDGES[e];
  const [x1, y1] = NODES[a];
  const [x2, y2] = NODES[b];
  const my = (y1 + y2) / 2 + 22;
  const P = [[x1 + 40, y1 + 22], [x1 + 40, my], [x2 + 40, my], [x2 + 40, y2 + 22]];
  const m = 1 - u;
  const k = [m * m * m, 3 * m * m * u, 3 * m * u * u, u * u * u];
  return [0, 1].map((d) => P.reduce((s, p, i) => s + p[d] * k[i], 0)) as [number, number];
}
function SceneCode({ t }: { t: number }) {
  const loop = frac(t / 4.5);
  const pe = Math.floor(t / 1.6) % 4;
  const [px, py] = edgePt(pe, frac(t / 1.6));
  return (
    <div style={{ position: "absolute", inset: 0, background: "#0e1117", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 54, height: 484, background: "#0a0c11", borderRight: "1px solid rgba(255,255,255,.06)" }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 860, height: 34, background: "#151922", borderBottom: "1px solid rgba(255,255,255,.06)" }} />
      {["#ff5f57", "#febc2e", "#28c840"].map((c, i) => (
        <div key={c} style={{ position: "absolute", left: 16 + i * 20, top: 11, width: 12, height: 12, borderRadius: "50%", background: c, opacity: 0.8 }} />
      ))}
      <div style={{ position: "absolute", left: 55, top: 48 + Math.floor(loop * 11) * 36, width: 420, height: 30, background: "rgba(124,240,196,.08)", borderLeft: "3px solid #7cf0c4" }} />
      {CODE_ROWS.map(([ind, segs], r) => {
        let x = 74 + ind * 28;
        return (
          <div key={r}>
            <div style={{ position: "absolute", left: 20, top: 56 + r * 36, width: 18, height: 8, borderRadius: 6, background: "rgba(255,255,255,.18)" }} />
            {segs.map(([w, c], k) => {
              const left = x;
              x += w + 12;
              const p = clamp(loop * 40 - (r * 3 + k));
              return <div key={k} style={{ position: "absolute", left, top: 54 + r * 36, width: w * eOutCubic(p), height: 12, borderRadius: 6, background: c, opacity: 0.75 }} />;
            })}
          </div>
        );
      })}
      <div style={{ position: "absolute", left: 500, top: 34, width: 360, height: 450, background: "#121620", borderLeft: "1px solid rgba(255,255,255,.06)" }} />
      <svg width={360} height={450} style={{ position: "absolute", left: 500, top: 34 }}>
        {EDGES.map(([a, b], i) => {
          const [x1, y1] = NODES[a];
          const [x2, y2] = NODES[b];
          const my = (y1 + y2) / 2 + 22;
          const q = clamp(frac(t / 3) * 3 - i * 0.4);
          return (
            <path
              key={i}
              d={`M${x1 + 40} ${y1 + 22} C${x1 + 40} ${my},${x2 + 40} ${my},${x2 + 40} ${y2 + 22}`}
              fill="none" stroke="#7cf0c4" strokeWidth={2} pathLength={100} opacity={0.7}
              strokeDasharray="100 100" strokeDashoffset={100 - 100 * eOutCubic(q)}
            />
          );
        })}
        {NODES.map(([x, y], i) => (
          <rect
            key={i} x={x} y={y} width={80} height={44} rx={8} strokeWidth={2}
            fill={i === 2 ? "rgba(124,240,196,.18)" : "rgba(130,170,255,.14)"} stroke={i === 2 ? "#7cf0c4" : "#82aaff"}
            opacity={0.7 + 0.3 * Math.sin(t * 3 + i)}
          />
        ))}
        <circle r={5} cx={px} cy={py} fill="#fff" />
      </svg>
    </div>
  );
}

/** 原作大窗的暖色「成品」画面;主色跟强调色走 */
function SceneWarm({ g, acc }: { g: number; acc: RGB }) {
  const hi = mix(acc, WHITE, 0.35);
  const deep = mix(acc, [0, 0, 0], 0.78);
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: `radial-gradient(120% 90% at 70% 30%,${rgb(deep)} 0%,${rgb(mix(deep, [0, 0, 0], 0.5))} 45%,#08070a 100%)` }}>
      <div
        style={{
          position: "absolute", left: 0, top: 0, width: 560, height: 560, borderRadius: "50%", mixBlendMode: "screen",
          background: `radial-gradient(circle,${rgb(hi)} 0%,${rgba(acc, 0.33)} 40%,${rgba(acc, 0)} 70%)`,
          transform: `translate(${700 + Math.sin(g * 0.5) * 40}px,${-40 + Math.cos(g * 0.4) * 30}px) scale(${1 + 0.05 * Math.sin(g * 1.3)})`,
        }}
      />
      {[0, 1, 2].map((i) => {
        const sz = 260 + i * 120;
        return (
          <div
            key={i}
            style={{
              position: "absolute", left: 0, top: 0, width: sz, height: sz, borderRadius: "50%", border: `1.5px solid ${rgba(hi, 0.35 - i * 0.09)}`,
              transform: `translate(${980 - sz / 2}px,${230 - sz / 2}px) scale(${1 + 0.04 * Math.sin(g * 1.2 + i * 0.8)})`,
            }}
          />
        );
      })}
      {[[90, 150], [90, 440], [950, 480]].map(([x, y], i) => (
        <div
          key={i}
          style={{
            position: "absolute", left: 0, top: 0, width: 250, height: 150, borderRadius: 18, background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.14)",
            transform: `translate(${x}px,${y + Math.sin(g * 1.3 + i * 2) * 8}px)`,
          }}
        >
          <div style={{ position: "absolute", left: 18, top: 20, width: 46, height: 46, borderRadius: 12, background: rgb(mix(acc, WHITE, [0, 0.45, 0.15][i])) }} />
          {[[84, 26, 130, 12], [84, 48, 90, 10], [18, 92, 210, 10], [18, 112, 160, 10]].map(([bx, by, bw, bh], k) => (
            <div key={k} style={{ position: "absolute", left: bx, top: by, width: bw, height: bh, borderRadius: 6, background: "rgba(255,255,255,.22)" }} />
          ))}
        </div>
      ))}
      <div
        style={{
          position: "absolute", left: 0, top: 0, width: 420, height: 500, borderRadius: 26, background: "linear-gradient(160deg,rgba(255,255,255,.16),rgba(255,255,255,.04))",
          border: "1px solid rgba(255,255,255,.22)", boxShadow: "0 40px 80px rgba(0,0,0,.5)",
          transform: `translate(440px,${110 + Math.sin(g * 1.1) * 10}px) rotate(${Math.sin(g * 0.7) * 1.2}deg)`,
        }}
      >
        <div style={{ position: "absolute", left: 24, top: 24, width: 372, height: 230, borderRadius: 16, background: `linear-gradient(${135 + Math.sin(g * 0.6) * 25}deg,${rgb(hi)},${rgb(acc)} 50%,#7a2cff)` }} />
        {[[24, 280, 260, 18, 0.55], [24, 314, 320, 12, 0.3], [24, 338, 220, 12, 0.3]].map(([x, y, w, h, o], k) => (
          <div key={k} style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 6, background: `rgba(255,255,255,${o})` }} />
        ))}
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} style={{ position: "absolute", left: 24 + i * 54, width: 38, bottom: 28, borderRadius: 6, background: i === 4 ? rgb(hi) : "rgba(255,255,255,.28)", height: 40 + 40 * (0.5 + 0.5 * Math.sin(g * 2 + i * 0.9)) }} />
        ))}
      </div>
    </div>
  );
}

/* ═════════ 霓虹光边:两段对向光弧,每段三节递减透明的拖尾,外加模糊外光和一圈暗轨 ═════════ */
const TAILS: [number, number][] = [[150, 1], [90, 0.55], [45, 0.25]];
function Neon({ w, h, t, since, acc, lapSec, nw, glow, on, fid }: { w: number; h: number; t: number; since: number; acc: RGB; lapSec: number; nw: number; glow: number; on: number; fid: string }) {
  const lap = since / lapSec;
  const rect = { x: 30, y: 30, width: w, height: h, rx: 16, fill: "none", pathLength: 1000 };
  const pieces = (isGlow: boolean) =>
    [0, 1].flatMap((k) =>
      TAILS.map(([len, op], j) => {
        const head = frac(lap + k * 0.5) * 1000;
        return (
          <rect
            key={`${k}-${j}`} {...rect}
            stroke={isGlow ? rgb(mix(acc, [255, 100, 0], 0.15)) : j === 0 ? rgb(mix(acc, WHITE, 0.6)) : rgb(acc)}
            strokeWidth={isGlow ? nw * 4 : nw} strokeLinecap="round"
            strokeDasharray={`${len} ${1000 - len}`} strokeDashoffset={-(head - len)}
            opacity={(isGlow ? 0.75 * glow : 1) * op * (0.85 + 0.15 * Math.sin(t * 6 + k))}
          />
        );
      }),
    );
  return (
    <svg width={w + 60} height={h + 60} viewBox={`0 0 ${w + 60} ${h + 60}`} style={{ position: "absolute", left: -30, top: -30, overflow: "visible", opacity: on, pointerEvents: "none" }}>
      <defs>
        <filter id={fid} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={7} />
        </filter>
      </defs>
      <rect {...rect} stroke={rgb(acc)} strokeWidth={2} opacity={0.22 * on} />
      {glow > 0 && <g filter={`url(#${fid})`}>{pieces(true)}</g>}
      <g>{pieces(false)}</g>
    </svg>
  );
}

const capGrad = "linear-gradient(100deg,#4f7bff 0%,#8a5cff 22%,#c58bff 38%,#5fa8ff 55%,#7a4dff 75%,#4f7bff 100%)";
/** 原作说明旁的小流程图:方框 → 分叉 → 两个方框 → 汇合,逐段画出 */
const DIAG: ({ rect: [number, number, number, number] } | { d: string })[] = [
  { rect: [3, 25, 38, 24] }, { d: "M41 37 H66 L80 14 H92" }, { d: "M66 37 L80 60 H92" },
  { rect: [92, 3, 44, 22] }, { rect: [92, 49, 44, 22] }, { d: "M136 14 H150 V60 H136 M150 37 H166" },
];

export function ClipParadePlate({ params, playToken }: EffectProps<ClipParadeParams>) {
  // 无底板:去掉角标 / 缩略图小签 / 窗上名字标签的深色毛玻璃底和描边、深色底幕,字加 BARE_SHADOW,次要小字调亮;
  // 视频窗本身、霓虹光边、强调色条和呼吸点是内容,保留
  const bare = usePlateBare();
  const { w: SW, h: SH } = useStageSize();
  const V = useStageRatio() === "v";
  const fid = `clpn${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const t0 = useCardElapsed(params as ClipParadeParams & { __start?: number }, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,每个动作本身加快
  const ext = params as ClipParadeParams & { __start?: number; __end?: number };
  const DUR = typeof ext.__end === "number" ? Math.max(0, ext.__end - (ext.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(DUR, t0));
  // 以卡点 a 为起点:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度);DD 是卡点后的流逝秒数(按 1 倍速计)
  const Pr = (a: number, o: number, d: number) => prog(t, a + o / spd, d / spd);
  const DD = (a: number, o = 0) => (t - a) * spd - o;
  const ts = t * spd; // 循环类(场景漂移/光标闪/渐变流动)用
  const FLYs = FLY / spd;
  const EXIT = DUR - OUT_AT / spd;
  const exitP = (delay: number) => eInOutCubic(Pr(EXIT, delay, 0.4));
  const acc = accRgb(params.accent);
  const {
    layout, cols, kicker, kickerZh, buildAt, buildStepMs, paradeAt, paradeStepMs, listSide, listW, lateAt, titleEn, title, titleZh,
    safeTop, safeBottom, tileTilt, bg, bgSrc, bgDust, bgAlpha, bgFeather, bgInsetX, accent,
  } = params;
  const lateShiftAt = Number(params.lateShiftAt) || 0;
  const lateShiftY = Number(params.lateShiftY) || 0;
  const pr = params as unknown as Record<string, string | number>;
  const top = Math.max(0, safeTop ?? 64);
  const wallBottom = SH * (1 - Math.max(0, Math.min(30, safeBottom)) / 100);
  const wallH = Math.max(120, wallBottom - top);
  const right = listSide !== "left";

  // ── 每块的进场位置(整墙 = 格子;自由 = 参数坐标),和原卡同一套算法 ──
  const tiles: Tile[] = [];
  if (layout === "free") {
    for (let i = 1; i <= 4; i++) {
      const src = String(pr[`img${i}`] ?? "");
      const label = String(pr[`label${i}`] ?? "");
      const cap = String(pr[`cap${i}`] ?? "").trim();
      // 原卡只认素材/标签;精修版只填了大字说明的块也排出来(窗里画骨架)
      if (!src && !label && !cap) continue;
      const w = Number(pr[`w${i}`]) || 720;
      const late = i === 4 && (lateAt ?? 0) > 0;
      tiles.push({
        src, label, late, num: i, keyX: `x${i}`, keyY: `y${i}`,
        clip: Number(pr[`clip${i}`]) || 0,
        cap,
        fx: String(pr[`capFx${i}`] || "plain"),
        x: Number(pr[`x${i}`]) || 0,
        y: Number(pr[`y${i}`]) || 0,
        w,
        h: (w * 9) / 16,
        rot: late ? 0 : (FREE_ROT[i - 1] ?? 0) * (tileTilt ?? 0),
      });
    }
  } else {
    const list = parseMediaList(params.tiles, 12);
    const nCols = Math.max(1, Math.min(4, Math.round(cols) || 3));
    const rows = Math.ceil((list.length || 1) / nCols);
    const cellW = SW / nCols;
    const cellH = wallH / rows;
    list.forEach((it, i) =>
      tiles.push({
        ...it, cap: "", fx: "plain", late: false,
        x: (i % nCols) * cellW + 3, y: top + Math.floor(i / nCols) * cellH + 3, w: cellW - 6, h: cellH - 6, rot: 0,
      }),
    );
  }

  // ── 侧栏(收队落位):原作缩略图 370 宽、右缘对齐 1860、整列在画面竖直居中;块多就缩小 ──
  const railIdx = new Map<number, number>();
  tiles.forEach((it, i) => { if (!it.late) railIdx.set(i, railIdx.size); });
  const n = Math.max(railIdx.size, 1);
  const chipText = (it: Tile) => it.cap || it.label;
  const chipH = tiles.some((it) => !it.late && chipText(it)) ? CHIP_H : 0;
  const rail = (() => {
    if (V) {
      // 竖版只有 1080 宽,收到底部横排一条(和原卡一样)
      const gap = 14;
      const w = listW > 0 ? listW : Math.min(280, (SW - 120 - gap * (n - 1)) / n);
      const h = (w * 9) / 16;
      const span = w * n + gap * (n - 1);
      return { w, x0: Math.round((SW - span) / 2), y0: Math.round(wallBottom - h - chipH - 32), dx: w + gap, dy: 0 };
    }
    const fitH = (wallH - 40 - n * chipH - (n - 1) * ROW_GAP) / n;
    const w = listW > 0 ? listW : Math.max(120, Math.min(370, (fitH * 16) / 9));
    const h = (w * 9) / 16;
    const total = n * (h + chipH) + (n - 1) * ROW_GAP;
    const y0 = clamp(SH / 2 - total / 2, top + 20, Math.max(top + 20, wallBottom - total - 20));
    return { w, x0: right ? SW - 60 - w : 60, y0, dx: 0, dy: h + chipH + ROW_GAP };
  })();
  const paradeSpan = ((n - 1) * paradeStepMs) / 1000 + FLY;
  const paradeAll = prog(t, paradeAt, Math.max(((n - 1) * paradeStepMs) / 1000 + FLYs, 0.4 / spd));
  const lateTile = tiles.find((it) => it.late);

  const parts: ReactNode[] = [];
  tiles.forEach((it, i) => {
    const r = railIdx.get(i) ?? 0;
    const appear = it.late ? lateAt : buildAt + (i * buildStepMs) / 1000;
    const flyAt = paradeAt + (r * paradeStepMs) / 1000;
    const st = t - appear;
    const sd = DD(appear); // 进场后的流逝秒数(按 1 倍速计)
    const k = it.num;
    const rdx = k ? Number(pr[`rdx${k}`]) || 0 : 0;
    const rdy = k ? Number(pr[`rdy${k}`]) || 0 : 0;
    const rdw = k ? Number(pr[`rdw${k}`]) || 0 : 0;
    const railW = Math.max(120, rail.w + rdw);
    const TS = railW / it.w;
    // 手调增量照加,但收住不出画(rdx/rdy 可能是在原卡侧栏上调的,基准不同)
    const thH = it.h * TS;
    const tx = clamp(rail.x0 + r * rail.dx + rdx, 48, Math.max(48, SW - 48 - railW));
    const ty = clamp(rail.y0 + r * rail.dy + rdy, 24, Math.max(24, SH - 24 - thH - chipH));
    let x = it.x;
    let y = it.y;
    let s = 1;
    let rot = it.rot;
    let op = 0;
    let fp = 0;
    let e = 0;
    let landed = -1;
    if (st >= 0) {
      if (it.late) {
        // 原作大窗:从左侧弹簧滑入,0.92→1;到点上移让位
        const sp = spring(sd, 7, 11);
        x = it.x + (1 - sp) * -90;
        s = lerp(0.92, 1, sp);
        op = clamp(sd / 0.25);
        if (lateShiftAt > 0) y -= lateShiftY * eInOutCubic(Pr(lateShiftAt, 0, 0.7));
      } else {
        // 进场:阻尼弹簧上浮 70px,缩放 0.94→1,多歪 3.2° 再回正
        const sp = spring(sd, 8, 12);
        op = clamp(sd / 0.22);
        y += (1 - sp) * 70;
        s = lerp(0.94, 1, sp);
        rot = it.rot + (1 - sp) * 3.2 * (i % 2 === 0 ? -1 : 1);
        // 收队:quart 缓动,弧线上拱 60px,惯性倾斜,落位微弹
        fp = prog(t, flyAt, FLYs);
        e = eInOutQuart(fp);
        if (fp > 0) {
          x = lerp(it.x, tx, e);
          y = lerp(it.y, ty, e) - Math.sin(Math.PI * e) * 60;
          s = lerp(1, TS, e);
          rot = lerp(it.rot, 0, e) + Math.sin(Math.PI * e) * (i % 2 === 0 ? 2.5 : -2);
          const ls = DD(flyAt + FLYs);
          if (ls > 0) {
            s = TS * (1 + Math.exp(-14 * ls) * Math.sin(ls * 30) * 0.035);
            landed = ls;
          }
        }
      }
    }
    const xp = exitP(it.late ? 0 : r * 0.06);
    if (xp > 0) {
      op *= 1 - xp;
      if (it.late) {
        s *= 1 - 0.05 * xp;
        y += xp * 30;
      } else x += xp * 120;
    }
    const inList = fp > 0.5;
    const flash = landed >= 0 ? Math.exp(-4 * landed) : 0;
    const rimW = fp > 0 ? lerp(2, (2 / TS) * 1.2, e) : 2;
    const rimC = it.late
      ? rgba(mix(acc, WHITE, 0.55), 0.22)
      : `rgba(255,${Math.round(lerp(255, 200, flash))},${Math.round(lerp(255, 150, flash))},${0.16 + 0.5 * flash + (fp >= 1 ? 0.14 : 0)})`;
    const DW = it.late ? 1300 : 860;
    const DH = it.late ? 730 : 484;
    const neonOn = k !== undefined && k === (Number(params.neonTile) || 0);
    const lp = eOutCubic(Pr(appear, 0.45, 0.45)) * (1 - e);
    const labelFit = it.label ? fit(it.label, Math.max(160, it.w - 80), 28, 22, 18, 0.08) : null;
    const scrub = it.late ? frac(sd / 8) : i % 2 === 0 ? frac(ts / 6) : frac(ts / 5 + 0.3);

    parts.push(
      <div
        key={`w${i}`}
        className="clp-tile"
        data-drag-x={inList && k ? `rdx${k}` : it.keyX}
        data-drag-y={inList && k ? `rdy${k}` : it.keyY}
        style={{
          position: "absolute", left: 0, top: 0, width: it.w, height: it.h, transformOrigin: "0 0", opacity: op,
          zIndex: it.late ? 1 : fp > 0 && fp < 1 ? 5 + n - r : 2,
          transform: `translate(${x}px,${y}px) rotate(${rot}deg) scale(${s})`,
          visibility: op <= 0 ? "hidden" : undefined,
        }}
      >
        <div style={{ position: "absolute", inset: 0, borderRadius: 16, overflow: "hidden", background: "#0b0d14", boxShadow: "0 30px 70px rgba(0,0,0,.45), 0 6px 18px rgba(0,0,0,.35)" }}>
          {it.src ? (
            isVideoSrc(it.src) ? (
              <FxVideo src={it.src} tStart={ext.__start ?? 0} clipStart={it.clip} loop style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            ) : (
              <img src={it.src} alt="" onError={imgRetry(it.src)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            )
          ) : (
            <>
              <div style={{ position: "absolute", left: 0, top: 0, width: DW, height: DH, transformOrigin: "0 0", transform: `scale(${it.w / DW},${it.h / DH})` }}>
                {it.late ? <SceneWarm g={sd} acc={acc} /> : i % 2 === 0 ? <SceneBlobs t={ts} /> : <SceneCode t={ts} />}
              </div>
              <div style={{ position: "absolute", left: 22, right: 22, bottom: 18, height: 4, borderRadius: 2, background: "rgba(255,255,255,.18)" }}>
                <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 2, background: "rgba(255,255,255,.85)", width: `${scrub * 100}%` }} />
              </div>
            </>
          )}
        </div>
        <div style={{ position: "absolute", inset: 0, borderRadius: 16, pointerEvents: "none", boxSizing: "border-box", border: `${rimW}px solid ${rimC}` }} />
        {neonOn && (
          <Neon
            w={it.w} h={it.h} t={t} since={t - appear} acc={acc} fid={fid}
            lapSec={Math.max(0.5, Number(params.neonLapSec) || 3)}
            nw={Math.max(1, Number(params.neonWidth) || 4)}
            glow={clamp(Number.isFinite(Number(params.neonGlow)) ? Number(params.neonGlow) / 0.8 : 1)}
            on={eOutCubic(Pr(appear, 0.25, 0.6))}
          />
        )}
        {labelFit && lp > 0 && (
          <div
            style={{
              position: "absolute", left: 26, top: 24, zIndex: 3, display: "flex", alignItems: "center", gap: 12, padding: "10px 18px 10px 14px", borderRadius: 10,
              maxWidth: it.w - 52, boxSizing: "border-box",
              background: bare ? "transparent" : "rgba(10,10,14,.68)", border: bare ? "none" : `1px solid ${rgba(acc, 0.45)}`,
              filter: bare ? BARE_SHADOW : undefined,
              fontFamily: FONT, fontSize: labelFit.fs, fontWeight: 700, color: "#fff", letterSpacing: "0.08em", lineHeight: 1.2, whiteSpace: "nowrap",
              opacity: lp, transform: `translateX(${(1 - lp) * -24}px)`,
            }}
          >
            <span style={{ flex: "none", width: 12, height: 12, borderRadius: "50%", background: rgb(acc), boxShadow: `0 0 0 4px ${rgba(acc, 0.25)},0 0 14px ${rgba(acc, 0.9)}` }} />
            <div><Lines f={labelFit} /></div>
          </div>
        )}
      </div>,
    );

    // ── 大字说明:跟着窗进场,起飞前淡出(晚进场的窗到让位时淡出) ──
    if (it.cap) {
      const isCode = it.fx === "code";
      const isGrad = it.fx === "gradient";
      const inAt = appear + (isCode ? 0.2 : 0.25) / spd;
      const ainP = eOutCubic(Pr(inAt, 0, 0.5));
      const outAt = it.late ? (lateShiftAt > 0 ? lateShiftAt - 0.1 / spd : Infinity) : flyAt - 0.05 / spd;
      const outP = Pr(outAt, 0, 0.28);
      const capOp = ainP * (1 - outP) * (1 - exitP(0));
      if (capOp > 0) {
        const cx = it.x + 10;
        const maxW = Math.min(Math.max(it.w, 420), SW - cx - 40) - (isCode ? 210 : 0);
        const f = fit(it.cap, Math.max(160, maxW), isCode ? 64 : 72, isCode ? 52 : 56, 44, 0.04);
        const capH = f.lines.length * f.fs * 1.1;
        const cy = Math.min(it.y + it.h + 24, SH - 16 - capH);
        const shadow = "drop-shadow(0 3px 10px rgba(0,0,0,.65)) drop-shadow(0 0 2px rgba(0,0,0,.6))";
        const base: CSSProperties = {
          position: "absolute", left: 0, top: 0, zIndex: 7, fontFamily: isCode ? MONO : FONT, fontWeight: isCode ? 700 : 800,
          fontSize: f.fs, lineHeight: 1.1, letterSpacing: "0.04em", whiteSpace: "nowrap", opacity: capOp,
          transform: `translate(${cx}px,${cy + (1 - ainP) * 28 - outP * 10}px)`,
        };
        if (isCode) {
          const full = Array.from(it.cap);
          const nShow = t >= inAt ? Math.max(1, Math.floor(clamp(DD(inAt) / 0.4) * full.length + 1e-6)) : 0;
          const typed = full.slice(0, nShow).join("");
          // 打字阶段按已打出的字数逐行截
          let left = typed.length;
          const lines = f.lines.map((l) => {
            const seg = Array.from(l).slice(0, Math.max(0, left)).join("");
            left -= Array.from(l).length;
            return seg;
          });
          parts.push(
            <div key={`c${i}`} style={{ ...base, color: "#f2f4f8", textShadow: "0 3px 12px rgba(0,0,0,.7),0 0 2px rgba(0,0,0,.6)", display: "flex", alignItems: "center" }}>
              <div>
                {lines.map((l, j) => (
                  <div key={j} style={{ display: "flex", alignItems: "center", minHeight: f.fs * 1.1 }}>
                    {l}
                    {j === lines.length - 1 && (
                      <span style={{ display: "inline-block", width: 6, height: f.fs * 0.97, marginLeft: 8, background: "#7cf0c4", borderRadius: 2, boxShadow: "0 0 12px rgba(124,240,196,.8)", opacity: frac(ts * 1.8) < 0.55 ? 1 : 0.08 }} />
                    )}
                  </div>
                ))}
              </div>
              <svg width={170} height={74} viewBox="0 0 170 74" style={{ marginLeft: 28, flex: "none", filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }}>
                <g fill="none" stroke="#7cf0c4" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                  {DIAG.map((el, d) => {
                    const p = eOutCubic(Pr(appear, 0.4 + d * 0.08, 0.16));
                    const dash = { pathLength: 100, strokeDasharray: "100 100", strokeDashoffset: 100 - 100 * p };
                    return "rect" in el ? (
                      <rect key={d} x={el.rect[0]} y={el.rect[1]} width={el.rect[2]} height={el.rect[3]} rx={5} {...dash} />
                    ) : (
                      <path key={d} d={el.d} {...dash} />
                    );
                  })}
                </g>
              </svg>
            </div>,
          );
        } else {
          parts.push(
            <div key={`c${i}`} style={{ ...base, filter: shadow }}>
              <div
                style={
                  isGrad
                    ? { color: "transparent", WebkitBackgroundClip: "text", backgroundClip: "text", backgroundImage: capGrad, backgroundSize: "300% 100%", backgroundPosition: `${frac(ts / 2.4) * -200}% 0` }
                    : { color: "#fff" }
                }
              >
                <Lines f={f} />
              </div>
            </div>,
          );
        }
      }
    }

    // ── 缩略图下的小签:落位后滑出「字母 + 说明」 ──
    const ct = !it.late ? chipText(it) : "";
    if (ct && landed >= 0) {
      const p = eOutCubic(clamp(landed / 0.35));
      const cop = p * (1 - xp);
      const chipMax = V ? railW : Math.max(railW, 200);
      parts.push(
        <div
          key={`p${i}`}
          style={{
            position: "absolute", left: 0, top: 0, zIndex: 7, maxWidth: chipMax, boxSizing: "border-box",
            fontFamily: FONT, fontSize: 19, fontWeight: 600, color: "#fff", letterSpacing: "0.06em", lineHeight: 1.3,
            padding: "6px 12px", borderRadius: 8, overflowWrap: "anywhere",
            background: bare ? "transparent" : "rgba(12,14,20,.66)", border: bare ? "none" : "1px solid rgba(255,255,255,.14)",
            filter: bare ? BARE_SHADOW : undefined, opacity: cop,
            transform: `translate(${tx + (1 - p) * 14 + xp * 120}px,${ty + it.h * TS + 10}px)`,
          }}
        >
          <b style={{ fontFamily: MONO, fontWeight: 700, color: rgb(mix(acc, WHITE, 0.25)), marginRight: 8 }}>{String.fromCharCode(65 + r)}</b>
          {ct}
        </div>,
      );
    }
  });

  // ── 角标:EN + 中文小字 + 强调色竖条;让位前先收走 ──
  let tag: ReactNode = null;
  if (kicker || kickerZh) {
    const inP = eOutCubic(Pr(buildAt, 0.05, 0.45));
    const outAt = lateTile && lateShiftAt > 0 ? lateShiftAt - 0.15 / spd : Infinity;
    const outP = eInOutCubic(Pr(outAt, 0, 0.35));
    const kop = inP * (1 - outP) * (1 - exitP(0));
    const enFit = kicker ? fit(kicker, 560, 30, 22, 20, 0.16) : null;
    const zhFit = kickerZh ? fit(kickerZh, 560, 18, 18, 18, 0.12) : null;
    tag = (
      <div
        style={{
          position: "absolute", left: 60, top: top + 16, zIndex: 8, display: "flex", alignItems: "center", gap: 14, padding: "14px 20px 14px 18px", borderRadius: 12,
          background: bare ? "transparent" : "rgba(12,14,20,.62)", backdropFilter: bare ? undefined : "blur(10px)", WebkitBackdropFilter: bare ? undefined : "blur(10px)",
          border: bare ? "none" : "1px solid rgba(255,255,255,.14)", filter: bare ? BARE_SHADOW : undefined,
          opacity: kop, transform: `translate(${(1 - inP) * -30}px,${-outP * 30}px)`, visibility: kop <= 0 ? "hidden" : undefined,
        }}
      >
        <span style={{ flex: "none", alignSelf: "stretch", minHeight: 44, width: 10, borderRadius: 5, background: `linear-gradient(${rgb(mix(acc, WHITE, 0.3))},${rgb(acc)})`, boxShadow: `0 0 14px ${rgba(acc, 0.7)}` }} />
        <div>
          {enFit && (
            <div style={{ fontFamily: '"SF Pro Display","Helvetica Neue",Arial,sans-serif', fontWeight: 800, fontSize: enFit.fs, letterSpacing: "0.16em", color: "#fff", lineHeight: 1.05 }}>
              <Lines f={enFit} />
            </div>
          )}
          {zhFit && (
            <div style={{ fontFamily: FONT, fontSize: zhFit.fs, color: `rgba(255,255,255,${bare ? 0.9 : 0.78})`, marginTop: enFit ? 7 : 0, letterSpacing: "0.12em", lineHeight: 1.2 }}>
              <Lines f={zhFit} />
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── 收队后另一侧的结论大标题(原卡有、原作没有:同一套缓出手法补上) ──
  let titleEl: ReactNode = null;
  if (title || titleEn || titleZh) {
    const tp = eOutCubic(Pr(paradeAt + paradeSpan * 0.55, 0, 0.7)) * (1 - exitP(0));
    const regionW = V ? SW - 96 : right ? rail.x0 - 90 - 80 : SW - (rail.x0 + rail.w) - 90 - 80;
    const tf = title ? fit(title, Math.max(300, regionW), 84, 64, 44, 0.02) : null;
    titleEl = (
      <div
        style={{
          position: "absolute", zIndex: 7, left: V ? 48 : right ? 90 : rail.x0 + rail.w + 80, top: V ? SH * 0.3 : SH / 2, width: Math.max(300, regionW),
          opacity: tp, transform: `translateY(calc(-50% + ${(1 - tp) * 26}px))`, filter: bare ? BARE_SHADOW : "drop-shadow(0 3px 10px rgba(0,0,0,.6))",
          fontFamily: FONT, color: "#fff", visibility: tp <= 0 ? "hidden" : undefined,
        }}
      >
        {titleEn && <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: "0.16em", color: rgb(mix(acc, WHITE, 0.2)), marginBottom: 12 }}>{titleEn}</div>}
        {tf && (
          <div style={{ fontSize: tf.fs, fontWeight: 800, lineHeight: 1.12, letterSpacing: "0.02em" }}>
            <Lines f={tf} />
          </div>
        )}
        {titleZh && <div style={{ fontSize: 26, marginTop: 14, color: `rgba(255,255,255,${bare ? 0.9 : 0.78})`, letterSpacing: "0.08em" }}>{titleZh}</div>}
      </div>
    );
  }

  // 底幕:原卡同一层(收队时淡出);无底板时深色底幕(暗黑 / 墨蓝、没素材没光尘)不画
  const darkOnly = (bg === "dark" || bg === "ink") && !bgSrc && !bgDust;
  const showBackdrop = (bg !== "none" || bgSrc || bgDust) && !(bare && darkOnly);

  return (
    <div className="clp hud" data-layout={layout} data-side={listSide} style={{ opacity: 1, ["--hud-acc" as string]: ACCENT_VAR[accent] }}>
      {showBackdrop && (
        <div
          className="clp-backdrop"
          data-bg={bg}
          style={{
            opacity: (1 - paradeAll) * (bgAlpha ?? 0.92) * (1 - exitP(0)),
            top, height: wallH, left: bgInsetX ?? 0, right: bgInsetX ?? 0,
            ["--clp-f" as string]: `${bgFeather ?? 0}px`,
            ...(bg === "gradient"
              ? {
                  background: [
                    `radial-gradient(60% 70% at ${(30 + Math.sin(ts * 0.6) * 8).toFixed(2)}% ${(35 + Math.cos(ts * 0.5) * 6).toFixed(2)}%, rgba(64, 110, 255, 0.55), transparent 70%)`,
                    `radial-gradient(55% 65% at ${(72 + Math.cos(ts * 0.55) * 8).toFixed(2)}% ${(68 + Math.sin(ts * 0.45) * 7).toFixed(2)}%, rgba(150, 80, 255, 0.55), transparent 70%)`,
                    "linear-gradient(160deg, #0a0d24, #120a2a 55%, #07060f)",
                  ].join(", "),
                }
              : {}),
          }}
        >
          {bgSrc &&
            (isVideoSrc(bgSrc) ? (
              <FxVideo className="clp-bgmedia" src={bgSrc} tStart={ext.__start ?? 0} loop />
            ) : (
              <img className="clp-bgmedia" src={bgSrc} alt="" onError={imgRetry(bgSrc)} />
            ))}
          {bgDust && <dustFieldDef.Component params={{ ...dustFieldDef.defaults, theme: "dark", accent }} playToken={playToken} />}
        </div>
      )}
      {parts}
      {titleEl}
      {tag}
    </div>
  );
}

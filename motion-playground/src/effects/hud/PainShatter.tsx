import { Children, cloneElement } from "react";
import type { CSSProperties, ReactElement, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
import type { PainCrossParams } from "./PainCross";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import {
  ACCENT_OPTIONS,
  ACCENT_SWATCH,
  ACCENT_VAR,
  GLASS_CONTROLS,
  GLASS_DEFAULTS,
  glassClass,
  glassVars,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";
import { clamp01, easeOut, hash, parsePains, secList, shake, spring, wobble } from "./libraryKinetic";

/** 每块的歪斜角,轮着用 —— 摞起来像一堆乱贴的胶带 */
const TILT = [-2.4, 1.8, -1.3, 2.1, -1.8];
/** 劈开线在每块上的高度(左端 / 右端,占块高 %):左下 → 右上,和整组那一刀同向 */
const CUT_L = 70;
const CUT_R = 30;
const SHARDS = 12;

const pad2 = (n: number) => String(n).padStart(2, "0");
const px = (v: number) => `${v.toFixed(1)}px`;

/**
 * 痛点碎裂:PainCross 同参数换形(改 kind 就能互换)。
 * 痛点一块块砸下来摞成一堆,每落一块整组顿一下,越摞越抖;
 * crossAt 一道白光斜劈过去,每块沿刀口裂成两半、带着重力甩飞;
 * solveAt 方案从大到小砸进空位,带冲击环,落定后呼吸 + 周期扫光。
 */
function PainShatterClassic({ params, playToken }: EffectProps<PainCrossParams>) {
  const { position, kicker, kickerZh, solveZh, solveEn, solveIcon, accent } = params;
  const t = useCardElapsed(params, playToken);
  const rows = parsePains(params.pains);
  const at = secList(params.times);
  const shownAt = (i: number) => (at.length ? (at[i] ?? at[at.length - 1] ?? 0) : i * 0.9);
  const crossAt = params.crossAt ?? 3;
  const solveAt = params.solveAt ?? crossAt + 1;
  const cut = t - crossAt;
  const s = t - solveAt;
  const landed = rows.filter((_, i) => t >= shownAt(i)).length;

  // 整组:每落一块往下顿一下;劈开那一刻大震
  let gx = 0;
  let gy = 0;
  rows.forEach((_, i) => {
    gy += shake(t - shownAt(i) - 0.1, 6, i, 9);
  });
  if (cut >= 0) {
    gx += shake(cut, 16, 3, 6);
    gy += shake(cut, 10, 7, 6);
  }
  // 越摞越紧绷:劈之前,落下的块越多抖得越凶
  const jitter = cut < 0 ? Math.max(0, landed - 1) * 0.45 : 0;
  const countPop = landed > 0 && cut < 0 ? Math.exp(-10 * (t - shownAt(landed - 1))) : 0;

  const inner = (r: { zh: string; icon: string }) => (
    <div className="psh-tape">
      <span data-fx-role="icon" className="psh-ico">
        {r.icon ? hasVecIcon(r.icon) ? <VecIcon name={r.icon} size={24} /> : <b>{r.icon}</b> : <i className="psh-dot" />}
      </span>
      <span data-fx-role="label" className="psh-zh">{r.zh}</span>
    </div>
  );

  return (
    <div
      data-fx-role="group"
      className={`hud ${glassClass(params.glass)} psh hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      {(kicker || kickerZh) && (
        <div className="kx-head" style={{ clipPath: `inset(-30% ${((1 - easeOut(clamp01(t / 0.45))) * 100).toFixed(1)}% -30% 0)` }}>
          <i className="kx-rec" style={{ opacity: cut < 0 && Math.sin(t * 7) > -0.2 ? 1 : 0.25 }} />
          {kicker && <span className="kx-kick">{kicker}</span>}
          {kickerZh && <span className="kx-kick-zh">{kickerZh}</span>}
          {rows.length > 1 && (
            <span className="kx-count" style={{ transform: `scale(${(1 + 0.35 * countPop).toFixed(3)})` }}>
              {pad2(landed)}/{pad2(rows.length)}
            </span>
          )}
        </div>
      )}

      <div className="psh-group" style={{ transform: `translate(${px(gx)}, ${px(gy)})` }}>
        {rows.map((r, i) => {
          const e = t - shownAt(i);
          if (e < 0) {
            return (
              <div key={i} className="psh-slot" style={{ visibility: "hidden" }}>
                {inner(r)}
              </div>
            );
          }
          const land = spring(e, 8, 17);
          const tilt = TILT[i % TILT.length];
          const dim = params.retainFocus && cut < 0 && i < rows.length - 1 && t >= shownAt(i + 1) ? 0.5 : 1;
          const slotTf =
            `translate(${px(Math.sin(t * 47 + i * 3) * jitter)}, ${px((1 - land) * -80 + wobble(t, i) * 3)}) ` +
            `rotate(${(tilt + (1 - land) * (i % 2 ? 16 : -16) + wobble(t * 0.8, i + 7) * 0.6).toFixed(2)}deg) ` +
            `scale(${(1 + (1 - land) * 0.4).toFixed(3)})`;

          const u = cut - 0.1 - i * 0.025;
          if (u <= 0) {
            const hot = cut >= 0 ? 1 - clamp01(cut / 0.14) : 0;
            return (
              <div
                key={i}
                className="psh-slot"
                style={{ opacity: clamp01(e / 0.1) * dim, transform: slotTf, filter: hot > 0 ? `brightness(${(1 + hot * 1.6).toFixed(2)})` : undefined }}
              >
                {inner(r)}
              </div>
            );
          }
          const fade = 1 - clamp01((u - 0.12) / 0.5);
          if (fade <= 0) {
            return (
              <div key={i} className="psh-slot" style={{ visibility: "hidden" }}>
                {inner(r)}
              </div>
            );
          }
          const blur = `blur(${Math.min(5, u * 9).toFixed(1)}px)`;
          return (
            <div key={i} className="psh-slot" style={{ opacity: fade, transform: slotTf }}>
              <div
                className="psh-half-top"
                style={{
                  clipPath: `polygon(0 0,100% 0,100% ${CUT_R}%,0 ${CUT_L}%)`,
                  transform: `translate(${px(-150 * u - 16)}, ${px(-110 * u + 950 * u * u)}) rotate(${(-(14 + i * 5) * u).toFixed(2)}deg)`,
                  filter: blur,
                }}
              >
                {inner(r)}
              </div>
              <div
                className="psh-half-bot"
                style={{
                  clipPath: `polygon(0 ${CUT_L}%,100% ${CUT_R}%,100% 100%,0 100%)`,
                  transform: `translate(${px(120 * u + 14)}, ${px(50 * u + 1500 * u * u)}) rotate(${((18 + i * 4) * u).toFixed(2)}deg)`,
                  filter: blur,
                }}
              >
                {inner(r)}
              </div>
            </div>
          );
        })}

        {/* 一刀:白芯 + 红光晕,0.12s 劈完 */}
        {cut >= 0 && cut < 0.6 && (
          <svg className="psh-slash" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden style={{ opacity: 1 - clamp01((cut - 0.18) / 0.35) }}>
            {["psh-slash-glow", "psh-slash-core"].map((c) => (
              <path key={c} className={c} d="M-6 106 106 -6" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - easeOut(clamp01(cut / 0.12))} />
            ))}
          </svg>
        )}
        {cut >= 0 && cut < 0.2 && <div className="psh-flash" style={{ opacity: (1 - cut / 0.2) * 0.8 }} />}

        {/* 碎屑:沿刀口崩出去 */}
        {cut >= 0.08 &&
          cut < 0.98 &&
          Array.from({ length: SHARDS }, (_, k) => {
            const u = cut - 0.08;
            const along = hash(k + 1);
            const size = 6 + hash(k + 37) * 14;
            return (
              <i
                key={k}
                className="psh-shard"
                style={{
                  left: `${(along * 100).toFixed(1)}%`,
                  top: `${((1 - along) * 100).toFixed(1)}%`,
                  width: size,
                  height: size,
                  background: k % 3 ? "var(--hud-alert)" : "var(--hud-ink)",
                  opacity: 1 - u / 0.9,
                  transform: `translate(${px((hash(k + 11) - 0.5) * 700 * u)}, ${px((-200 - hash(k + 23) * 500) * u + 1600 * u * u)}) rotate(${((hash(k + 5) - 0.5) * 900 * u).toFixed(1)}deg)`,
                }}
              />
            );
          })}

        {solveZh && s >= 0 && (
          <div
            className="psh-solve-wrap"
            style={{
              opacity: clamp01(s / 0.08),
              transform: `translateY(calc(-50% + ${px(Math.sin(t * 1.3) * 2.5)})) scale(${((1 + (1 - spring(s, 9, 19)) * 1.1) * (1 + 0.012 * Math.sin(t * 2.4))).toFixed(3)})`,
              filter: s < 0.2 ? `blur(${((1 - s / 0.2) * 8).toFixed(1)}px)` : undefined,
            }}
          >
            {s < 0.7 && (
              <span
                className="psh-ring"
                style={{
                  width: 40 + 360 * easeOut(clamp01(s / 0.65)),
                  height: 40 + 360 * easeOut(clamp01(s / 0.65)),
                  opacity: 1 - clamp01(s / 0.65),
                  borderWidth: 1 + 4 * (1 - clamp01(s / 0.65)),
                }}
              />
            )}
            <div className="psh-solve">
              <span data-fx-role="icon" className="psh-solve-ico" style={{ transform: `rotate(${(Math.sin(t * 3) * 7).toFixed(2)}deg)` }}>
                {hasVecIcon(solveIcon) ? <VecIcon name={solveIcon} size={30} /> : <b>{solveIcon}</b>}
              </span>
              <span data-fx-role="label" className="psh-solve-zh">{solveZh}</span>
              {solveEn && (
                <span
                  className="psh-solve-en"
                  style={{
                    letterSpacing: `${(0.22 + 0.5 * (1 - easeOut(clamp01((s - 0.12) / 0.6)))).toFixed(3)}em`,
                    opacity: clamp01((s - 0.12) / 0.3),
                  }}
                >
                  {solveEn}
                </span>
              )}
              {s > 0.5 && (s - 0.5) % 2.6 < 0.75 && (
                <span className="psh-shine" style={{ left: `${(-40 + (((s - 0.5) % 2.6) / 0.75) * 160).toFixed(1)}%` } as CSSProperties} />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── 新动效版「痛点碎裂」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   眉题从侧边滑入、红色短线拉出 → 痛点卡逐条弹簧冲进来(红边条落地闪一下,后来的落地把前面的震一下),
   图标一直有小动作 → crossAt 前依次划上红色删除线、卡往后一缩蓄力 → 一道强调色光线从上往下扫,
   扫到哪条哪条闪白、碎成 6 道横条甩飞并崩出红碎屑 → 光线缩成呼吸的小点停在原地 →
   solveAt 从这个点里先横后竖撑开方案卡:圆环画出、打勾、光圈外扩,标题逐字弹起、下划线拉开;
   最后 0.5s 整组往外侧滑出淡出。全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css */
export type PainShatterParams = PainCrossParams & {
  /** 新动效:痛点卡右侧的 01/02 编号 */
  painNum?: boolean;
};

const PS = {
  W0: 460, // 参考作品卡宽 440,字号抬到下限后略放宽
  CH: 88, // 单行痛点卡高
  GAP: 16,
  FS: 34, // 痛点字号(正文 ≥30)
  TXL: 96, // 痛点文字左缘
  NUMW: 62, // 右侧编号占位
  PADR: 26,
  TILE: 56,
  KFS: 18, // 英文眉题(小字 ≥18)
  ZFS: 30, // 中文眉题
  TFS: 46, // 方案标题(标题 ≥44)
  TXT0: 134, // 方案文字左缘
  EFS: 18, // 方案 EN 小字
  OUTLEN: 0.5,
};
const PS_STRIPS = 6;
const PS_SHARDS = 10;
const PS_RED = "#FF4D4F";
const PS_ICO = "#FF6B6B";
const PS_MONO = '"SF Mono", Menlo, Consolas, monospace';
const PS_V_MARGIN = 48;

const psClamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** 参考作品的 prog(t, a, d);先比端点,a 为 Infinity(没有 __end 的退场)时不出 NaN */
const psProg = (t: number, a: number, d: number) => (t <= a ? 0 : t >= a + d ? 1 : psClamp((t - a) / d));
const psOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const psInCubic = (x: number) => x * x * x;
const psOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const psInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const psOutBack = (x: number) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);
/** 阻尼弹簧 0→1(参考作品原样) */
const psSpring = (x: number, k = 14, z = 0.45) => (x <= 0 ? 0 : 1 - Math.exp(-z * k * x) * Math.cos(k * Math.sqrt(1 - z * z) * x));
/** 按索引的确定性伪随机(参考作品原样):碎条、碎屑逐帧可复现 */
const psHash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
type Rgb = [number, number, number];
const psRgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const psMix = (a: Rgb, b: Rgb, k: number): Rgb => a.map((v, i) => Math.round(v + (b[i] - v) * k)) as Rgb;
const psRgba = (c: Rgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${+a.toFixed(3)})`;

/* ── 排版:估字宽 → 先换行(最多两行,自然断开)再缩字号 ── */
const psChW = (c: string, mono: boolean) =>
  mono ? 0.62 : /[⺀-￯]/.test(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4;
const psTextW = (s: string, fs: number, ls = 0.02, mono = false) => Array.from(s).reduce((w, c) => w + (psChW(c, mono) + ls) * fs, 0);
/** 断行单位:英文单词整块、中文逐字;标点粘到前一块(行首不放标点) */
function psTokens(s: string) {
  const out: string[] = [];
  for (const m of s.match(/[A-Za-z0-9][A-Za-z0-9'’.\-]*|\s+|./gu) ?? []) {
    if (/^[，。、；：！？,.;:!?）)」』”]$/.test(m) && out.length) out[out.length - 1] += m;
    else out.push(m);
  }
  return out;
}
function psSplit2(s: string, fs: number, ls: number, mono: boolean): string[] | null {
  const tk = psTokens(s);
  let best: string[] | null = null;
  let bw = Infinity;
  for (let k = 1; k < tk.length; k++) {
    const a = tk.slice(0, k).join("").trimEnd();
    const b = tk.slice(k).join("").trimStart();
    if (!a || !b) continue;
    const m = Math.max(psTextW(a, fs, ls, mono), psTextW(b, fs, ls, mono)) * (/[，。、；：！？,.;:!?\s]$/.test(tk[k - 1]) ? 0.9 : 1);
    if (m < bw) {
      bw = m;
      best = [a, b];
    }
  }
  return best;
}
function psGreedy(s: string, fs: number, ls: number, mono: boolean, avail: number) {
  const lines: string[] = [];
  let cur = "";
  for (const tk of psTokens(s)) {
    if (cur && psTextW((cur + tk).trimEnd(), fs, ls, mono) > avail) {
      lines.push(cur.trimEnd());
      cur = tk.trimStart();
    } else cur += tk;
  }
  if (cur.trim()) lines.push(cur.trimEnd());
  return lines;
}
const psLinesFit = (ls0: string[], fs: number, ls: number, mono: boolean, avail: number) =>
  ls0.every((l) => psTextW(l, fs, ls, mono) <= avail + 0.01);
/** 原字号一行 → 原字号两行 → 两行缩到 min → min 字号多行兜底 */
function psFit(s: string, base: number, min: number, avail: number, ls = 0.02, mono = false): { fs: number; lines: string[] } {
  const str = s.trim();
  if (!str) return { fs: base, lines: [] };
  if (psTextW(str, base, ls, mono) <= avail + 0.01) return { fs: base, lines: [str] };
  const two = psSplit2(str, base, ls, mono);
  if (two) for (let fs = base; fs >= min; fs--) if (psLinesFit(two, fs, ls, mono, avail)) return { fs, lines: two };
  // 兜底多行:先按宽度贪心数出行数,再按均分宽度重排,别在最后一行剩一个字
  const k = psGreedy(str, min, ls, mono, avail).length;
  const even = psGreedy(str, min, ls, mono, Math.min(avail, (psTextW(str, min, ls, mono) / k) * 1.1));
  return { fs: min, lines: even.length <= k ? even : psGreedy(str, min, ls, mono, avail) };
}

/** 卡(缩放前)最大宽。躲脸只按默认大小、默认位置算(scale=1、offsetX=0):拉大 / 拖开是用户自己挑的,
 *  卡按比例真变大、宽度锁住只平移;只有不出画按真实 scale / offsetX 算(离画面边 48) */
function psMaxWidth(vertical: boolean, position: string, scale: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  const s = Math.max(0.2, scale);
  if (position === "center") {
    // 居中从中心缩放:半宽 ≤ 半屏 − 48 − |ox|;横版再按左右两侧同样的 580 收住
    const out = (2 * (SW / 2 - PS_V_MARGIN - Math.abs(ox))) / s;
    return vertical ? out : Math.min(580, out);
  }
  const face = vertical ? PS_V_MARGIN : 1220; // 横版人脸线:左侧卡右缘 ≤ 700(右侧对称)
  return Math.min(psWithin(SW, position, vertical ? s : 1, 0, face), psWithin(SW, position, s, ox, PS_V_MARGIN));
}
function psWithin(SW: number, position: string, s: number, ox: number, limit: number) {
  const edge = 120; // .hud-anchor 左右锚点离边 120px
  if (position !== "right") return (SW - limit - edge - ox) / s; // 左锚点从左缘缩放
  return (SW - edge + ox - limit) / s; // 右锚点:根元素 transformOrigin 在右,右缘固定往左长
}

/** 痛点图标:warn / clock / key 照参考作品手画 + 各自小动作(闪、指针转、晃);其余矢量名用矢量库 + 通用轻晃,文字图标同样轻晃 */
function PsIcon({ name, lt }: { name: string; lt: number }) {
  const key = (name ?? "").trim().toLowerCase();
  const sv: CSSProperties = { position: "absolute", left: 13, top: 13, width: 30, height: 30, overflow: "visible" };
  if (key === "warn") {
    const blink = 0.55 + 0.45 * Math.cos(lt * 7);
    return (
      <svg viewBox="0 0 28 28" style={sv}>
        <path d="M14 2.5 L26.5 24.5 H1.5 Z" fill="none" stroke={PS_ICO} strokeWidth={2.6} strokeLinejoin="round" />
        <g opacity={lt > 0.5 ? blink.toFixed(3) : 1}>
          <line x1="14" y1="10" x2="14" y2="16.5" stroke={PS_ICO} strokeWidth={2.8} strokeLinecap="round" />
          <circle cx="14" cy="20.6" r="1.7" fill={PS_ICO} />
        </g>
      </svg>
    );
  }
  if (key === "clock") {
    return (
      <svg viewBox="0 0 28 28" style={sv}>
        <circle cx="14" cy="14" r="12" fill="none" stroke={PS_ICO} strokeWidth={2.6} />
        <line x1="14" y1="14" x2="14" y2="8" stroke={PS_ICO} strokeWidth={2.6} strokeLinecap="round" transform={`rotate(${(lt * 20).toFixed(2)} 14 14)`} />
        <line x1="14" y1="14" x2="14" y2="5" stroke="#FFB3B3" strokeWidth={2} strokeLinecap="round" transform={`rotate(${(lt * 240).toFixed(2)} 14 14)`} />
        <circle cx="14" cy="14" r="1.8" fill={PS_ICO} />
      </svg>
    );
  }
  // 晃:落地先大幅摆几下再衰减成轻摆(参考作品钥匙的动作,其余图标共用)
  const sway = Math.sin(lt * 9) * Math.exp(-Math.max(0, lt - 0.2) * 2.2) * 14 + Math.sin(lt * 3) * 3;
  if (key === "key") {
    return (
      <svg viewBox="0 0 28 28" style={sv}>
        <g transform={`rotate(${sway.toFixed(2)} 8.5 14)`}>
          <circle cx="8.5" cy="14" r="6" fill="none" stroke={PS_ICO} strokeWidth={2.6} />
          <path d="M14.5 14 H26 M22 14 V18.5 M26 14 V19" fill="none" stroke={PS_ICO} strokeWidth={2.6} strokeLinecap="round" />
        </g>
      </svg>
    );
  }
  if (key && hasVecIcon(key)) {
    return (
      <span style={{ ...sv, display: "flex", color: PS_ICO, transform: `rotate(${(sway * 0.7).toFixed(2)}deg)` }}>
        <VecIcon name={key} size={30} />
      </span>
    );
  }
  if (key) {
    return (
      <b style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, lineHeight: 1, color: PS_ICO, transform: `rotate(${(sway * 0.7).toFixed(2)}deg)` }}>
        {name.trim()}
      </b>
    );
  }
  // 没给图标:红点一闪一闪(同警告号的闪法)
  return <i style={{ position: "absolute", left: 21, top: 21, width: 14, height: 14, borderRadius: "50%", background: PS_ICO, opacity: lt > 0.5 ? 0.55 + 0.45 * Math.cos(lt * 7) : 1 }} />;
}

function PainShatterPlate({ params, playToken }: EffectProps<PainShatterParams>) {
  // 新动效·无底板:去掉痛点卡和方案卡的深色卡身(连同阴影、内描边、方案卡辉光与外扩光框)、英文眉题的深色小标签、
  // 扫中时的白闪;红边条、图标块、删除线、碎条碎屑、扫光、对勾圆章都是内容,照留
  const bare = usePlateBare();
  const { position, kicker, kickerZh, solveIcon, accent } = params;
  const t0 = useCardElapsed(params as PainShatterParams & { __start?: number; __t?: number }, playToken);
  const spd = usePlateSpeed(); // 动画速度:times / crossAt / solveAt 不动,每个动作本身按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string; centerOnStage?: boolean };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const T_OUT = DUR - PS.OUTLEN / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => psProg(t, a + o / spd, d / spd);
  // 卡点 a 之后按 1 倍速流逝的秒数,给弹簧 / 抖动 / 循环用
  const D = (a: number, o = 0) => (t - a) * spd - o;
  const dir = position === "right" ? 1 : -1; // 右侧卡往右边进出、往右边碎,不往脸上甩

  const rows = parsePains(params.pains);
  const n = rows.length;
  const at = secList(params.times);
  const T_IN = rows.map((_, i) => (at.length ? (at[i] ?? at[at.length - 1] ?? 0) : i * 0.9));
  const T_X = params.crossAt ?? 3;
  const solveZh = (params.solveZh ?? "").trim();
  const solveEn = (params.solveEn ?? "").trim();
  const T_FIX = params.solveAt ?? T_X + 1;
  // 参考作品:删除线 3.55 / 光线 3.92→4.2 / 眉题收 4.0(crossAt = 4)
  const T_STRIKE = T_X - 0.45;
  const T_SW0 = T_X - 0.08;

  // 颜色:强调色 = 参考作品的蓝(数据蓝直接用原作的 #2F7BFF 那一套),浅色按同样比例掺白
  const A0: Rgb = accent === "blue" ? [47, 123, 255] : psRgb(/^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#5fa0fa");
  const W1 = psMix(A0, [255, 255, 255], 0.2); // #5B9BFF
  const W2 = psMix(A0, [255, 255, 255], 0.12); // #4C8DFF 圆环
  const W3 = psMix(A0, [255, 255, 255], 0.38); // #7FB0FF EN 小字
  const W4 = psMix(A0, [255, 255, 255], 0.45); // #8DBBFF 下划线
  const W5 = psMix(A0, [255, 255, 255], 0.7); // #B9D4FF 光芯
  const PANEL = psMix([8, 10, 14], A0, 0.07); // 方案卡深底(原作 rgb(12,18,32))

  // ── 排版:先定卡宽(安全区),再定各块字号和断行 ──
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const maxW = Math.max(340, psMaxWidth(vertical, position, cardScale, params.offsetX ?? 0) * 0.96);
  const hasK = !!(kicker ?? "").trim();
  const hasZ = !!(kickerZh ?? "").trim();
  const numWant = params.painNum !== false && n > 0;
  const twMax = Math.max(0, ...rows.map((r) => psTextW(r.zh, PS.FS)));
  const needPain = (num: boolean) => (n ? PS.TXL + twMax + (num ? PS.NUMW : PS.PADR) : 0);
  const needTitle = solveZh ? PS.TXT0 + psTextW(solveZh, PS.TFS) + 32 : 0;
  const needKick = Math.max(hasK ? psTextW(kicker, PS.KFS, 0.22, true) + 24 : 0, hasZ ? psTextW(kickerZh, PS.ZFS) : 0);
  const W = Math.round(Math.min(maxW, Math.max(PS.W0, needPain(numWant), needTitle, needKick)));
  const showNum = numWant && needPain(true) <= W + 0.5; // 放不下先去掉编号,再换行、再缩字号

  // 痛点:各条统一字号(取最小的那条),放不下先两行再缩,正文 ≥30
  const pAvail = W - PS.TXL - (showNum ? PS.NUMW : PS.PADR);
  const pFs = Math.min(PS.FS, ...rows.map((r) => psFit(r.zh, PS.FS, 30, pAvail).fs));
  const pLines = rows.map((r) => psFit(r.zh, pFs, pFs, pAvail).lines);
  const pLH = Math.round(pFs * 1.18);
  const cardH = pLines.map((ls) => (ls.length > 1 ? Math.max(PS.CH, ls.length * pLH + 26) : PS.CH));

  // 眉题:英文等宽小标签(字距先收紧,再换行)+ 中文一行(放不下两行)
  const kAvail = W - 24;
  const kLs = hasK ? Math.max(0.06, Math.min(0.22, kAvail / Math.max(1, Array.from(kicker).length * PS.KFS) - 0.62)) : 0.22;
  const kFit = hasK ? psFit(kicker, PS.KFS, PS.KFS, kAvail, kLs, true) : { fs: PS.KFS, lines: [] as string[] };
  const zFit = hasZ ? psFit(kickerZh, PS.ZFS, PS.ZFS, W) : { fs: PS.ZFS, lines: [] as string[] };
  const kPillH = kFit.lines.length * Math.round(PS.KFS * 1.4) + 12;
  let HEAD = 0;
  if (hasK) HEAD += kPillH;
  if (hasZ) HEAD += (hasK ? 10 : 0) + zFit.lines.length * 42;
  if (hasK || hasZ) HEAD += 14 + 2 + 20; // 红色短线 + 和痛点的间距

  // 痛点卡位置
  const cardY: number[] = [];
  rows.forEach((_, i) => (cardY[i] = i === 0 ? HEAD : cardY[i - 1] + cardH[i - 1] + PS.GAP));
  const stackTop = HEAD;
  const stackBot = n ? cardY[n - 1] + cardH[n - 1] : HEAD;

  // 方案卡:标题放不下先两行再缩(≥44);EN 小字字距收紧
  const tAvail = W - PS.TXT0 - 30;
  const tFit = solveZh ? psFit(solveZh, PS.TFS, 44, tAvail) : { fs: PS.TFS, lines: [] as string[] };
  const tLH = Math.round(tFit.fs * 1.2);
  const eLs = solveEn ? Math.max(0.06, Math.min(0.22, tAvail / Math.max(1, Array.from(solveEn).length * PS.EFS) - 0.62)) : 0.22;
  const blockH = (solveEn ? 28 : 0) + tFit.lines.length * tLH + 15;
  const FH = Math.max(176, blockH + 104);
  const blockTop = (FH - blockH) / 2;
  const fixTop = Math.max(0, (n ? (stackTop + stackBot) / 2 : HEAD) - FH / 2);
  const H = Math.ceil(Math.max(stackBot, solveZh ? fixTop + FH : 0, 1));

  // 竖直方向不出画:太高先整体挪回画内,还放不下再整体缩小
  const sy = cardScale;
  const vTop = vertical && (extra.vTier ?? "still") === "half"; // 竖版半让档从顶部挂(top 96),其余锚点竖直居中
  const anchorCy = vTop ? 96 + (params.offsetY ?? 0) + H / 2 : (vertical ? 960 : 540) + (params.offsetY ?? 0);
  const stageH = vertical ? 1920 : 1080;
  const fitZ = H * sy > stageH - 48 ? (stageH - 48) / (H * sy) : 1;
  const halfH = (H * sy * fitZ) / 2;
  const shiftY = anchorCy - halfH < 24 ? 24 - (anchorCy - halfH) : anchorCy + halfH > stageH - 24 ? stageH - 24 - (anchorCy + halfH) : 0;

  // ── 时间轴 ──
  const fin = Number.isFinite(DUR);
  const ex = fin ? psInCubic(psProg(t, T_OUT, PS.OUTLEN / spd)) : 0; // 整组往外侧滑出淡出

  // 眉题
  const kIn = psOutExpo(P(0, 0, 0.6));
  const kOut = psInCubic(P(T_X, 0, 0.35));
  const kRule = psOutCubic(P(0, 0.15, 0.6));

  // 扫光:从第一条上方扫到最后一条底边,时长随痛点总高略伸缩(原作三条 0.28s)
  const swDur = 0.28 * Math.min(1.6, Math.max(0.7, (stackBot - stackTop) / 300));
  const swD = swDur / spd; // 扫光本身的时长
  const T_SW1 = T_SW0 + swD;
  const swA = stackTop - 14;
  const swB = stackBot;
  const sw = psProg(t, T_SW0, swD);
  const swY = swA + (swB - swA) * psInOut(sw);
  const ant = psInOut(P(T_SW0, -0.3, 0.3)); // 扫之前往后一缩蓄力

  // 光线 → 小点 → 方案卡
  const swIn = psOutCubic(P(T_SW0, -0.12, 0.14));
  const settle = psInOut(P(T_SW1, 0, 0.45));
  const collapse = psInOut(P(T_SW1, 0.3, 0.5));
  const fixCY = solveZh ? fixTop + FH / 2 : (stackTop + stackBot) / 2;
  const ly = swY + (fixCY - swY) * settle;
  const lw = 1 - 0.985 * collapse; // 宽 W+30 → 约 7px
  const breathe = collapse >= 1 ? 1 + 0.35 * Math.sin(D(T_SW1, 0.8) * 9) : 1;
  // 没有方案卡时,小点呼吸一会儿自己散掉
  const sOut = solveZh ? P(T_FIX, 0, 0.08) : P(T_SW1, 1.6, 0.3);
  const swOp = t < T_SW0 - 0.12 / spd ? 0 : swIn * (1 - sOut);

  // 方案卡
  const gx = psOutExpo(P(T_FIX, 0, 0.35));
  const gy = psSpring(P(T_FIX, 0.08, 0.9), 13, 0.5);
  const pulse = P(T_FIX, 0.62, 0.7);
  const ckS = psOutBack(P(T_FIX, 0.18, 0.45));
  const ringP = psInOut(P(T_FIX, 0.2, 0.5));
  const tickP = psOutCubic(P(T_FIX, 0.45, 0.25));
  const discP = psOutCubic(P(T_FIX, 0.6, 0.3));
  const idle = D(T_FIX) > 1.2 ? 0.04 * Math.sin(D(T_FIX) * 3.2) : 0;
  const discA = 0.18 + 0.5 * Math.max(0, 1 - pulse * 2) * discP * (pulse > 0 ? 1 : 0);
  const enP = psOutCubic(P(T_FIX, 0.25, 0.4));
  const ruleP = psOutExpo(P(T_FIX, 0.7, 0.6));
  const ringLen = 2 * Math.PI * 44;

  // 方案图标:check = 参考作品的手画对勾(圆环画出后一笔打勾);其余矢量名在圆环里逐笔描出;文字图标弹出
  const sKey = (solveIcon ?? "").trim().toLowerCase();
  let sGlyph: ReactNode = null;
  if (sKey === "check" || sKey === "") {
    sGlyph = <path d="M28 49 L42 63 L69 34" fill="none" stroke="#fff" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={(1 - tickP).toFixed(4)} />;
  } else if (hasVecIcon(sKey)) {
    const svgEl = VecIcon({ name: sKey, size: 40 }) as ReactElement<{ children?: ReactNode }>;
    sGlyph = (
      <g transform="translate(24 24) scale(2)">
        {Children.map(svgEl.props.children, (child) => {
          const el = child as ReactElement<Record<string, unknown>>;
          const filled = el.props.fill != null && el.props.fill !== "none";
          return filled
            ? cloneElement(el, { stroke: "none", fill: "#fff", opacity: tickP })
            : cloneElement(el, { stroke: "#fff", strokeWidth: 2.6, pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - tickP });
        })}
      </g>
    );
  } else {
    sGlyph = (
      <text x="48" y="48" textAnchor="middle" dominantBaseline="central" fill="#fff" fontSize={40} fontWeight={800} opacity={tickP} transform={`translate(48 48) scale(${(0.6 + 0.4 * tickP).toFixed(3)}) translate(-48 -48)`}>
        {solveIcon.trim()}
      </text>
    );
  }

  const font = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
  const dimText = bare ? 0.88 : 0.38;
  let charIdx = 0;

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的滑出淡出负责
      // 右锚点从右边缘缩放(拉大往左长,不往右冒出画);换卡居中时交给 hud.css 的中心缩放
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, transformOrigin: position === "right" && extra.centerOnStage !== true ? "right center" : undefined }}
    >
      <div style={{ width: W, height: H, transformOrigin: `${position === "right" ? "100%" : "0"} 50%`, transform: shiftY || fitZ < 1 ? `translateY(${(shiftY / sy).toFixed(2)}px) scale(${fitZ.toFixed(4)})` : undefined }}>
        <div
          data-fx-role="group"
          style={{
            position: "relative", width: W, height: H, fontFamily: font, color: "#fff",
            transform: `translateX(${(dir * 70 * ex).toFixed(2)}px)`, opacity: +(1 - ex).toFixed(4),
          }}
        >
          {/* 眉题 */}
          {(hasK || hasZ) && (
            <div
              style={{
                position: "absolute", left: 0, top: 0, width: W,
                opacity: +(kIn * (1 - kOut)).toFixed(4),
                transform: `translateX(${(dir * (24 * (1 - kIn) + 30 * kOut)).toFixed(2)}px)`,
                filter: bare ? BARE_SHADOW : undefined,
              }}
            >
              {hasK && (
                <div
                  data-small-text="en"
                  style={{
                    display: "inline-block", fontFamily: PS_MONO, fontSize: PS.KFS, fontWeight: 700, color: "#FF8A8A",
                    letterSpacing: `${kLs.toFixed(3)}em`, lineHeight: `${Math.round(PS.KFS * 1.4)}px`,
                    background: bare ? undefined : "rgba(18,14,18,0.78)", padding: "6px 10px 6px 12px", borderRadius: 6, whiteSpace: "nowrap",
                  }}
                >
                  {kFit.lines.map((l, i) => <div key={i}>{l}</div>)}
                </div>
              )}
              {hasZ && (
                <div
                  data-fx-role="label"
                  style={{
                    marginTop: hasK ? 10 : 0, fontSize: PS.ZFS, fontWeight: 700, lineHeight: "42px", whiteSpace: "nowrap",
                    textShadow: "0 1px 2px rgba(0,0,0,.55), 0 2px 16px rgba(0,0,0,.55)",
                  }}
                >
                  {zFit.lines.map((l, i) => <div key={i}>{l}</div>)}
                </div>
              )}
              <div style={{ marginTop: 14, height: 2, width: 88, background: `linear-gradient(90deg, ${PS_RED}, rgba(255,77,79,0))`, transformOrigin: "left", transform: `scaleX(${kRule.toFixed(4)})` }} />
            </div>
          )}

          {/* 痛点卡:弹簧冲入 → 删除线 → 扫中碎成横条 */}
          {rows.map((r, k) => {
            const a = T_IN[k];
            if (t < a) return null;
            const h = cardH[k];
            const cy = cardY[k] + h / 2;
            const hit = T_SW0 + swD * ((cy - swA) / (swB - swA + 14));
            if (t > hit + 0.75 / spd) return null;
            const inP = P(a, 0, 0.9);
            const sp = psSpring(inP * 0.9, 13, 0.42);
            const op = psClamp(((t - a) * spd) / 0.18);
            let recoil = 0; // 后面一条落地,前面几条被震一下
            for (let m = k + 1; m < n; m++) {
              const dt = D(T_IN[m], 0.08);
              if (dt > 0) recoil += Math.sin(dt * 26) * Math.exp(-dt * 9) * 3.5;
            }
            const bx = dir * (90 * (1 - sp) + 10 * ant);
            const sc = 0.94 + 0.06 * Math.min(sp, 1.04);
            const lt = D(a);
            const stk = psOutCubic(P(T_STRIKE, k * 0.09, 0.22));
            const flashIn = Math.max(0, 1 - (Math.abs(t - hit) * spd) / 0.06);
            const land = lt > 0 ? Math.exp(-Math.max(0, lt - 0.1) * 5) : 0;
            const focus = params.retainFocus && k < n - 1 ? 1 - 0.45 * psOutCubic(P(T_IN[k + 1], 0, 0.3)) : 1;
            const txtA = (stk > 0 ? 1 - 0.45 * stk : 1) * focus;
            const lines = pLines[k];
            const txtTop = (h - lines.length * pLH) / 2;
            const face = (
              <div
                style={{
                  position: "absolute", inset: 0, borderRadius: 14, overflow: "hidden",
                  background: bare ? undefined : "rgba(18,14,18,0.80)",
                  boxShadow: bare ? undefined : "0 10px 30px rgba(0,0,0,.28), inset 0 0 0 1px rgba(255,255,255,.06)",
                }}
              >
                <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: PS_RED, boxShadow: `0 0 ${(18 * land).toFixed(2)}px rgba(255,77,79,${(0.9 * land).toFixed(3)})` }} />
                <div
                  data-fx-role="icon"
                  style={{
                    position: "absolute", left: 20, top: (h - PS.TILE) / 2, width: PS.TILE, height: PS.TILE, borderRadius: 12,
                    background: "rgba(255,77,79,.16)", boxShadow: "inset 0 0 0 1px rgba(255,77,79,.35)",
                  }}
                >
                  <PsIcon name={r.icon} lt={lt} />
                </div>
                <div data-fx-role="label" style={{ position: "absolute", left: PS.TXL, top: txtTop, fontSize: pFs, lineHeight: `${pLH}px`, fontWeight: 700, letterSpacing: "0.02em", whiteSpace: "nowrap", color: `rgba(255,255,255,${txtA.toFixed(3)})` }}>
                  {lines.map((l, li) => <div key={li}>{l}</div>)}
                </div>
                {showNum && (
                  <div data-small-text="num" style={{ position: "absolute", right: 20, top: 0, height: h, display: "flex", alignItems: "center", fontFamily: PS_MONO, fontSize: 18, letterSpacing: "0.22em", color: `rgba(255,255,255,${dimText})` }}>
                    {String(k + 1).padStart(2, "0")}
                  </div>
                )}
                {/* 删除线:每行一条,依次划上 */}
                {lines.map((l, li) => {
                  const p = li === 0 ? stk : psOutCubic(P(T_STRIKE, k * 0.09 + li * 0.08, 0.22));
                  return (
                    <div
                      key={li}
                      style={{
                        position: "absolute", left: PS.TXL - 4, top: txtTop + li * pLH + pLH / 2 - 1.5, height: 3, borderRadius: 2,
                        width: ((psTextW(l, pFs) + 6) * p).toFixed(2) + "px", background: PS_RED, boxShadow: "0 0 10px rgba(255,77,79,.7)",
                      }}
                    />
                  );
                })}
                {!bare && <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: +(flashIn * 0.55).toFixed(3) }} />}
              </div>
            );
            return (
              <div key={k}>
                <div
                  style={{
                    position: "absolute", left: 0, top: 0, width: W, height: h, opacity: op,
                    transformOrigin: position === "right" ? "right center" : "left center",
                    transform: `translate(${bx.toFixed(2)}px, ${(cardY[k] + recoil).toFixed(2)}px) scale(${sc.toFixed(4)})`,
                    filter: bare ? BARE_SHADOW : undefined,
                  }}
                >
                  {/* 扫中之前整块画一次(横条叠缝处半透明底会叠出细线),碎裂开始才拆成 6 道横条 */}
                  {t < hit - 0.04 / spd ? face : Array.from({ length: PS_STRIPS }, (_, i) => {
                    const top = (h / PS_STRIPS) * i;
                    const bot = h - (h / PS_STRIPS) * (i + 1);
                    const sd = hit + ((i - PS_STRIPS / 2) * 0.012 + psHash(k * 13 + i) * 0.03) / spd;
                    const f = psProg(t, sd, 0.55 / spd);
                    const e = psInCubic(f) * 0.6 + psOutCubic(f) * 0.4;
                    const dx = dir * (280 + psHash(k * 31 + i) * 360) * e;
                    const dy = (psHash(k * 17 + i * 3) - 0.5) * 70 * e + (i - PS_STRIPS / 2) * 6 * e;
                    const rot = (psHash(k * 7 + i * 5) - 0.5) * 16 * e;
                    const skew = dir * 18 * Math.sin(Math.PI * f) * (0.5 + psHash(i + k));
                    return (
                      <div
                        key={i}
                        style={{
                          position: "absolute", left: 0, top: 0, width: W, height: h,
                          clipPath: `inset(${i === 0 ? 0 : top - 0.5}px -40px ${i === PS_STRIPS - 1 ? 0 : bot - 0.5}px -40px)`,
                          transform: f > 0 ? `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) rotate(${rot.toFixed(2)}deg) skewX(${skew.toFixed(2)}deg)` : undefined,
                          opacity: +(1 - psInCubic(psProg(t, sd + 0.12 / spd, 0.4 / spd))).toFixed(3),
                        }}
                      >
                        {face}
                      </div>
                    );
                  })}
                </div>
                {/* 红碎屑:从扫中处崩出,大多往外侧飞,带一点下坠 */}
                {Array.from({ length: PS_SHARDS }, (_, j) => {
                  const f = psProg(t, hit + (psHash(k * 91 + j) * 0.06) / spd, 0.7 / spd);
                  if (f <= 0 || f >= 1) return null;
                  const w = 6 + psHash(k * 50 + j) * 16;
                  const hh = 3 + psHash(k * 70 + j) * 6;
                  const ang = Math.PI + (psHash(k * 11 + j) - 0.5) * 1.9;
                  const dist = (120 + psHash(k * 23 + j) * 320) * psOutCubic(f);
                  const x0 = 90 + psHash(k * 29 + j) * (W - 120);
                  const y0 = cardY[k] + 10 + psHash(k * 37 + j) * (h - 20);
                  const x = x0 - dir * Math.cos(ang) * dist; // cos 多为负:左侧卡往左飞,右侧卡镜像往右
                  const y = y0 + Math.sin(ang) * dist * 0.6 + 120 * f * f;
                  return (
                    <i
                      key={`s${j}`}
                      style={{
                        position: "absolute", left: 0, top: 0, width: w, height: hh, borderRadius: 1, background: j % 3 === 0 ? "#FFB3B3" : PS_RED,
                        transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${(psHash(j + k * 3) * 360 + f * 400 * (j % 2 ? 1 : -1)).toFixed(1)}deg)`,
                        opacity: +(1 - psInCubic(f)).toFixed(3),
                      }}
                    />
                  );
                })}
              </div>
            );
          })}

          {/* 扫光 → 缩成呼吸的小点 */}
          {swOp > 0 && (n > 0 || solveZh) && (
            <div
              style={{
                position: "absolute", left: -15, top: 0, width: W + 30, height: 3, borderRadius: 2,
                background: `linear-gradient(90deg, ${psRgba(A0, 0)}, ${psRgba(W1, 1)} 20%, ${psRgba(W5, 1)} 50%, ${psRgba(W1, 1)} 80%, ${psRgba(A0, 0)})`,
                boxShadow: `0 0 18px 3px ${psRgba(A0, 0.65)}`,
                opacity: +swOp.toFixed(3),
                transform: `translateY(${ly.toFixed(2)}px) scale(${(lw * breathe).toFixed(4)}, ${((1 + 1.6 * collapse) * breathe).toFixed(4)})`,
              }}
            />
          )}

          {/* 方案卡:从小点里先横后竖撑开 */}
          {solveZh && t >= T_FIX && (
            <div style={{ position: "absolute", left: 0, top: fixTop, width: W, height: FH }}>
              {!bare && (
                <>
                  <div
                    style={{
                      position: "absolute", inset: 0, borderRadius: 20, background: psRgba(PANEL, 0.84),
                      boxShadow: `0 18px 50px rgba(0,0,0,.35), inset 0 0 0 1.5px ${psRgba(W1, 0.55)}, 0 0 40px ${psRgba(A0, 0.25)}`,
                      transform: `scale(${(0.02 + 0.98 * gx).toFixed(4)}, ${Math.max(0.015, gy).toFixed(4)})`, opacity: psClamp(gx * 3),
                    }}
                  />
                  <div
                    style={{
                      position: "absolute", inset: 0, borderRadius: 20, border: `2px solid ${psRgba(W1, 1)}`,
                      opacity: pulse > 0 && pulse < 1 ? +(0.85 * (1 - psOutCubic(pulse))).toFixed(3) : 0,
                      transform: `scale(${(1 + 0.08 * psOutCubic(pulse)).toFixed(4)}, ${(1 + 0.22 * psOutCubic(pulse)).toFixed(4)})`,
                    }}
                  />
                </>
              )}
              <div style={{ position: "absolute", inset: 0, filter: bare ? BARE_SHADOW : undefined }}>
                <svg
                  data-fx-role="icon"
                  viewBox="0 0 96 96"
                  style={{ position: "absolute", left: 26, top: (FH - 88) / 2, width: 88, height: 88, overflow: "visible", transformOrigin: "44px 44px", transform: `scale(${ckS.toFixed(4)})` }}
                >
                  <circle cx="48" cy="48" r={(44 * (0.6 + 0.4 * discP) * (1 + idle)).toFixed(2)} fill={psRgba(A0, discA)} />
                  <circle cx="48" cy="48" r="44" fill="none" stroke={psRgba(W2, 1)} strokeWidth={4} strokeLinecap="round" transform="rotate(-90 48 48)" strokeDasharray={ringLen.toFixed(2)} strokeDashoffset={(ringLen * (1 - ringP)).toFixed(2)} />
                  {sGlyph}
                </svg>
                <div style={{ position: "absolute", left: PS.TXT0, top: blockTop, width: W - PS.TXT0 - 16 }}>
                  {solveEn && (
                    <div
                      data-small-text="en"
                      style={{
                        fontFamily: PS_MONO, fontSize: PS.EFS, fontWeight: 600, color: psRgba(W3, 1), letterSpacing: `${eLs.toFixed(3)}em`,
                        lineHeight: "22px", height: 28, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                        opacity: enP, transform: `translateX(${(-14 * (1 - enP)).toFixed(2)}px)`,
                      }}
                    >
                      {solveEn}
                    </div>
                  )}
                  <div data-fx-role="label" style={{ marginLeft: -2, fontSize: tFit.fs, lineHeight: `${tLH}px`, fontWeight: 800, letterSpacing: "0.02em", whiteSpace: "nowrap" }}>
                    {tFit.lines.map((l, li) => (
                      <div key={li}>
                        {Array.from(l).map((c, ci) => {
                          const i = charIdx++;
                          const cp = P(T_FIX, 0.3 + i * 0.045, 0.55);
                          const cs = psSpring(cp, 14, 0.5);
                          return (
                            <span key={ci} style={{ display: "inline-block", whiteSpace: "pre", opacity: psClamp(cp * 4), transform: `translateY(${(26 * (tFit.fs / 41) * (1 - cs)).toFixed(2)}px)` }}>
                              {c}
                            </span>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                  <div
                    style={{
                      marginTop: 12, height: 3, width: Math.max(120, W - PS.TXT0 - 36), borderRadius: 2,
                      background: `linear-gradient(90deg, ${psRgba(A0, 1)}, ${psRgba(W4, 1)}, ${psRgba(W4, 0)})`,
                      transformOrigin: "left", transform: `scaleX(${ruleP.toFixed(4)})`, opacity: psClamp(P(T_FIX, 0.7, 0.1)),
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板 / 新动效·无底板时换成 PainShatterPlate(逐帧动画版);其余情况原卡原样 */
function PainShatter(props: EffectProps<PainShatterParams>) {
  return useEmph() === "plate" ? <PainShatterPlate {...props} /> : <PainShatterClassic {...props} />;
}

export const painShatterDef: EffectDef<PainShatterParams> = {
  id: "pain-shatter",
  vTier: "half",

  name: "PainShatter",
  description: "痛点碎裂 · 痛点一块块砸下来越摞越抖,一刀劈开碎落,方案砸进空位(和 pain-cross 同参数,改 kind 可互换)",
  tags: ["逐条落位", "聚散飞行", "光效发光"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    kicker: "EN KICKER",
    kickerZh: "这几件事很烦",
    pains: "第一条痛点|warn\n第二条痛点|clock\n第三条痛点|key",
    times: "0.2|1.4|2.6",
    crossAt: 4,
    solveZh: "所以我做了这个",
    solveEn: "THE FIX",
    solveIcon: "check",
    solveAt: 5.2,
    accent: "blue",
    painNum: true,
    ...GLASS_DEFAULTS,
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "左侧", value: "left" },
        { label: "居中", value: "center" },
        { label: "右侧", value: "right" },
      ],
    },
    { key: "kicker", label: "眉题(英文等宽)", type: "text" },
    { key: "kickerZh", label: "眉题中文小注", type: "text" },
    { key: "pains", label: "痛点(一行一条:文字|图标名)", type: "textarea", rows: 4 },
    { key: "times", label: "每块砸下的秒(| 分隔,踩台词开口)", type: "text" },
    { key: "crossAt", label: "一刀劈开的秒(等痛点出齐)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "solveZh", label: "方案中文(空 = 不要方案条)", type: "text" },
    { key: "solveEn", label: "方案 EN 小字", type: "text" },
    { key: "solveIcon", label: "方案图标(矢量名)", type: "text" },
    { key: "solveAt", label: "方案砸进来的秒(卡点)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "accent", label: "强调色(方案条;刀光和痛点固定红)", type: "select", options: ACCENT_OPTIONS },
    { key: "painNum", label: "痛点编号 01/02(精修版)", type: "toggle" },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
  ],
  Component: PainShatter,
};

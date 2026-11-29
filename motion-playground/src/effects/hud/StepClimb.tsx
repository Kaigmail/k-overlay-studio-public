import { useId, type CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_SWATCH,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface StepClimbParams {
  theme: "dark" | "light";
  position: "left" | "center" | "right";
  /** 整条横条上的字(被拆的那件事) */
  whole: string;
  /** 眉题(拆开时亮出,可空) */
  kicker: string;
  /** 眉题单独挪位置 / 缩放(不影响台阶和小人) */
  kickerX?: number;
  kickerY?: number;
  kickerScale?: number;
  /** 拆成几级台阶(2-6) */
  steps: number;
  /** 小人头顶的身份标签 */
  who: string;
  /** 登顶后砸下的结论 */
  goal: string;
  goalEn: string;
  /** 精修版:眉题下的英文小字(可空) */
  kickerEn?: string;
  /** 卡点秒(距卡片开始,| 分隔):横条出现并劈开 | 小人开始爬 */
  times: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const easeBack = (p: number) => 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2);

/* 版面(卡内坐标,px) */
const W = 560;
const GROUND = 400;
const BAR_Y = 150;
const BAR_H = 64;
const X0 = 78;
const GAP = 10;

/** 火柴小人:pose 0 站 / 1 蹲(蓄力) / 2 腾空收腿 / 3 欢呼 */
function Stick({ x, y, pose, wave }: { x: number; y: number; pose: number; wave: number }) {
  const crouch = pose === 1 ? 10 : 0;
  const hip = y - 30 + crouch;
  const neck = hip - 26;
  const head = neck - 12;
  const legs =
    pose === 2
      ? `M${x} ${hip} L${x - 10} ${hip + 12} L${x - 2} ${hip + 24} M${x} ${hip} L${x + 12} ${hip + 10} L${x + 8} ${hip + 24}`
      : `M${x} ${hip} L${x - 9 - crouch / 2} ${y - 12 + crouch / 2} L${x - 8} ${y} M${x} ${hip} L${x + 9 + crouch / 2} ${y - 12 + crouch / 2} L${x + 8} ${y}`;
  const arms =
    pose === 3
      ? `M${x} ${neck + 4} L${x - 14} ${neck - 16 - wave * 5} M${x} ${neck + 4} L${x + 14} ${neck - 16 + wave * 5}`
      : pose === 2
        ? `M${x} ${neck + 4} L${x - 16} ${neck - 6} M${x} ${neck + 4} L${x + 16} ${neck - 6}`
        : `M${x} ${neck + 4} L${x - 12} ${neck + 20} M${x} ${neck + 4} L${x + 12} ${neck + 20}`;
  return (
    <g className="scl-stick">
      <path d={`M${x} ${neck} L${x} ${hip}`} />
      <path d={legs} />
      <path d={arms} />
      <circle cx={x} cy={head} r="10" className="scl-stick-head" />
    </g>
  );
}

/**
 * 拆开爬上去:一整条「过程」被三道刀光劈开,碎块落成一级级台阶;
 * 小白从地面起跳,一级一级蹦上顶,举手欢呼,结论印章砸下来。
 * 「拆」和「上手」两个动词都是画面里真的发生的动作。
 */
function StepClimbClassic({ params, playToken }: EffectProps<StepClimbParams>) {
  const { position, whole, kicker, who, goal, goalEn, times, accent } = params;
  const entered = useEnter(playToken);
  const t = useCardElapsed(params, playToken);

  const n = Math.max(2, Math.min(6, Math.round(params.steps || 4)));
  const ts = (times ?? "").split("|").map((s) => Number(s.trim()));
  const barAt = Number.isFinite(ts[0]) ? ts[0] : 0.2;
  const climbAt = Number.isFinite(ts[1]) ? ts[1] : barAt + 2;

  const bw = (W - X0 - GAP * (n - 1)) / n;
  const stepH = (i: number) => 46 + ((GROUND - BAR_Y - 60) / n) * (i + 0.2);
  const bx = (i: number) => X0 + i * (bw + GAP);

  // 横条出现 → 0.6s 后刀光 → 再 0.25s 碎块落成台阶
  const eBar = easeOut(clamp01((t - barAt) / 0.4));
  const cutAt = barAt + 0.6;
  const eCut = clamp01((t - cutAt) / 0.3);
  const fallE = (i: number) => easeInOut(clamp01((t - cutAt - 0.25 - i * 0.08) / 0.55));
  const eKick = easeOut(clamp01((t - cutAt) / 0.4));

  // 小人:出场 0.3s,之后每级 0.5s(蓄力 0.1 + 腾空 0.34 + 落地 0.06)
  const eWho = easeBack(clamp01((t - climbAt) / 0.35));
  const hop0 = climbAt + 0.35;
  const HOP = 0.5;
  const doneAt = hop0 + n * HOP;
  const foot = (k: number): [number, number] =>
    k < 0 ? [X0 - 40, GROUND] : [bx(k) + bw / 2, GROUND - stepH(k)];
  let sx: number;
  let sy: number;
  let pose = 0;
  if (t < hop0) {
    [sx, sy] = foot(-1);
  } else if (t >= doneAt) {
    [sx, sy] = foot(n - 1);
    pose = 3;
  } else {
    const k = Math.floor((t - hop0) / HOP);
    const p = (t - hop0 - k * HOP) / HOP;
    const [ax, ay] = foot(k - 1);
    const [cx, cy] = foot(k);
    if (p < 0.2) {
      [sx, sy] = [ax, ay];
      pose = 1;
    } else if (p < 0.88) {
      const q = (p - 0.2) / 0.68;
      sx = ax + (cx - ax) * q;
      sy = ay + (cy - ay) * q - 70 * 4 * q * (1 - q);
      pose = 2;
    } else {
      [sx, sy] = [cx, cy];
      pose = 1;
    }
  }
  const wave = Math.sin((t - doneAt) * 9);
  const eGoal = easeBack(clamp01((t - doneAt - 0.05) / 0.4));

  return (
    <div
      data-fx-role="group"
      className={`hud scl hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      {kicker && (
        <div
          className="scl-kick"
          style={{
            opacity: eKick,
            transform: `translate(${params.kickerX ?? 0}px, ${(params.kickerY ?? 0) + (1 - eKick) * 10}px) scale(${params.kickerScale ?? 1})`,
          }}
        >
          <i />
          {kicker}
        </div>
      )}
      <div className="scl-stage" style={{ width: W, height: GROUND + 24 }}>
        {/* 横条 → 台阶:每块从横条里自己的那一段位置,落到自己的台阶 */}
        {Array.from({ length: n }, (_, i) => {
          const f = fallE(i);
          const h = stepH(i);
          const top = BAR_Y + (GROUND - h - BAR_Y) * f;
          const height = BAR_H + (h - BAR_H) * f;
          // 劈开前各段无缝拼成一整条(左右各吃掉半个缝)
          const join = f === 0 ? GAP / 2 : (1 - f) * (GAP / 2);
          const left = bx(i) - (i > 0 ? join : 0);
          const width = bw + (i > 0 ? join : 0) + (i < n - 1 ? join : 0);
          return (
            <div
              key={i}
              className={`scl-block ${f > 0 ? "is-split" : ""} ${i === n - 1 ? "is-top" : ""}`}
              style={{ left, top, width, height, opacity: eBar }}
            >
              {f > 0.4 && (
                <span className="scl-no" style={{ opacity: clamp01((f - 0.4) / 0.4) }}>
                  {String(i + 1).padStart(2, "0")}
                </span>
              )}
            </div>
          );
        })}
        {whole && (
          <div
            className="scl-whole"
            style={{ left: X0, top: BAR_Y, width: W - X0, height: BAR_H, opacity: eBar * (1 - clamp01((t - cutAt - 0.15) / 0.2)) }}
          >
            {whole}
          </div>
        )}
        {/* 刀光:竖着劈过每条缝 */}
        {eCut > 0 && eCut < 1 &&
          Array.from({ length: n - 1 }, (_, i) => (
            <span
              key={i}
              className="scl-slash"
              style={{ left: bx(i + 1) - GAP / 2 - 2, top: BAR_Y - 30, height: (BAR_H + 60) * easeOut(eCut), opacity: 1 - eCut * 0.6 }}
            />
          ))}
        {/* 地面 */}
        <span className="scl-ground" style={{ left: 0, top: GROUND, width: W, opacity: eBar }} />
        {/* 小人 */}
        <svg className="scl-svg" width={W} height={GROUND + 24} style={{ opacity: clamp01(eWho * 1.4) }}>
          <g transform={`translate(${sx} ${sy}) scale(${0.6 + 0.4 * eWho}) translate(${-sx} ${-sy})`}>
            <Stick x={sx} y={sy} pose={pose} wave={wave} />
          </g>
        </svg>
        {who && (
          <span className="scl-who" style={{ left: sx, top: sy - 108, opacity: clamp01(eWho * 1.4) * (1 - eGoal) }}>
            {who}
          </span>
        )}
        {goal && (
          <div
            className="scl-goal"
            style={{
              left: foot(n - 1)[0] - 150,
              top: GROUND - stepH(n - 1) - 196,
              opacity: clamp01(eGoal * 1.3),
              transform: `rotate(-6deg) scale(${1.5 - 0.5 * eGoal})`,
            }}
          >
            <b>{goal}</b>
            {goalEn && <i>{goalEn}</i>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============ 新动效(醒目=垫底板/无底板):StepClimbPlate ============
   逐拍照搬参考作品「拆开爬上去」:底板回弹浮入 → 强调色竖条长出、眉题逐字上浮、英文小字淡入 →
   整条横条从左擦入 → 每条缝闪一道强调色裂缝 → 各段带弹簧落/升成一级级台阶(字跟着台阶走,编号淡入)、地面拉开 →
   小人从上方落到地面、头顶标签弹出 → 每级「下蹲蓄力 → 空中弧线 → 落地缓冲」加压扁拉伸,落地有波纹 →
   登顶:顶级台阶染强调色、小人举双手蹦一下、头顶放射线;结论逐字弹起(后半染强调色)+ 下划线 + 英文小字字距收紧。
   停留:小人呼吸。有终点时最后 0.5 秒整块缩小上移淡出。全部画面是 t 的纯函数;只用行内样式 / SVG 属性 */
const SC_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const SC_MONO = '"SF Mono", Menlo, Consolas, monospace';
const SC_W = 580; // 参考作品底板 600 宽;横版左锚右缘不过人脸线 x700,收成 580
const SC_FACE_W = 1920 - 120 - 1220; // 横版左右锚点卡宽上限 580
const SC_MARGIN = 48;
const SC_EXIT = 0.5;
const SC_BX = 150; // 横条左缘(左边留给小人起跳的地面)
const SC_HOP = 0.62; // 参考:两跳间隔 0.62s
const SC_INK = "#16181d";
const SC_PAPER = "#F4F1EA";

const scCl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const scLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const scProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : scCl((t - a) / (b - a))); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const scOut = (p: number) => 1 - Math.pow(1 - p, 3);
const scIn = (p: number) => p * p * p;
const scInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const scBack = (p: number, s = 1.7) => 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2);
/** 带回弹的弹簧,p=1 时精确落在 1(照搬) */
const scSpring = (p: number) => (p >= 1 ? 1 : 1 - Math.exp(-5.5 * p) * Math.cos(11 * p) * (1 - p));
const g2 = (x: number) => +x.toFixed(2);
const g3 = (x: number) => +x.toFixed(3);

type ScRgb = [number, number, number];
const scHex = (h: string): ScRgb => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const scMix = (a: ScRgb, b: ScRgb, k: number) => `rgb(${a.map((v, i) => Math.round(scLerp(v, b[i], k))).join(",")})`;

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限 ── */
const scIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const scIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const scEm = (c: string) => (scIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const scLineW = (cs: string[], fs: number, ls: number) => cs.reduce((w, c) => w + scEm(c) * fs + ls, 0);
const scTrim = (cs: string[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
const SC_PUNCT_HEAD = /[，。、！？：；·,.!?:;）)」』》]/;
/** 断成两行:不拆英文单词、行首不放标点,挑两行最均衡的位置 */
function scSplit2(cs: string[]): [string[], string[]] | null {
  const w = cs.map(scEm);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    const cost =
      Math.max(acc, total - acc) *
      (a === " " || b === " " || /[，。、！？：；·,.!?:;+]/.test(a) ? 0.9 : 1) *
      (/[的地得]/.test(a) ? 0.72 : /[也是就都才还和与]/.test(b) ? 0.8 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (scIsWord(a) && scIsWord(b)) continue;
    const nb = cs.slice(i).find((c) => c !== " ") ?? "";
    if (SC_PUNCT_HEAD.test(nb)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [scTrim(cs.slice(0, pick.at)), scTrim(cs.slice(pick.at))] : null;
}
/** 拆成最小单位:英文单词 / 数字串整个算一个 */
function scUnits(cs: string[]) {
  const units: string[][] = [];
  cs.forEach((c, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && scIsWord(cs[i - 1]) && scIsWord(c)) last.push(c);
    else units.push([c]);
  });
  return units;
}
/** 兜底:下限字号两行还放不下,按宽度贪心折多行 */
function scGreedy(cs: string[], fs: number, ls: number, maxW: number) {
  const lines: string[][] = [];
  let cur: string[] = [];
  scUnits(cs).forEach((u) => {
    if (cur.length && scLineW([...cur, ...u], fs, ls) > maxW && !SC_PUNCT_HEAD.test(u[0])) {
      lines.push(scTrim(cur));
      cur = u[0] === " " ? [] : [...u];
    } else cur.push(...u);
  });
  if (cur.length) lines.push(scTrim(cur));
  return lines.filter((l) => l.length);
}
/** 字号与断行:单行 oneMax→oneMin → 两行 twoMax→min → min 字号多行兜底 */
function scFit(text: string, maxW: number, oneMax: number, oneMin: number, twoMax: number, min: number, ls: number) {
  const cs = scTrim(Array.from(text ?? ""));
  if (!cs.length) return { fs: oneMax, lines: [] as string[][] };
  for (let fs = oneMax; fs >= oneMin; fs--) if (scLineW(cs, fs, ls) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? scSplit2(cs) : null;
  if (two) for (let fs = twoMax; fs >= min; fs--) if (Math.max(scLineW(two[0], fs, ls), scLineW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: scGreedy(cs, min, ls, maxW) };
}

/* ── 小人姿势(脚底为原点,y 向上为负;照搬) ── */
type ScPose = Record<"hip" | "sh" | "hd" | "fL" | "kL" | "fR" | "kR" | "hL" | "eL" | "hR" | "eR", [number, number]>;
const SC_P: Record<"stand" | "crouch" | "air" | "win", ScPose> = {
  stand: { hip: [0, -34], sh: [0, -60], hd: [0, -76], fL: [-9, 0], kL: [-7, -17], fR: [9, 0], kR: [7, -17], hL: [-15, -34], eL: [-12, -47], hR: [15, -34], eR: [12, -47] },
  crouch: { hip: [2, -26], sh: [5, -50], hd: [7, -65], fL: [-9, 0], kL: [3, -14], fR: [9, 0], kR: [13, -13], hL: [-18, -40], eL: [-8, -44], hR: [-6, -38], eR: [-2, -46] },
  air: { hip: [0, -38], sh: [2, -64], hd: [4, -80], fL: [-4, -10], kL: [8, -24], fR: [12, -6], kR: [14, -22], hL: [-10, -88], eL: [-8, -74], hR: [20, -84], eR: [14, -72] },
  win: { hip: [0, -35], sh: [0, -61], hd: [0, -77], fL: [-11, 0], kL: [-8, -17], fR: [11, 0], kR: [8, -17], hL: [-22, -96], eL: [-15, -78], hR: [22, -96], eR: [15, -78] },
};
const scMixPose = (a: ScPose, b: ScPose, k: number) => {
  const o = {} as ScPose;
  for (const key in a) {
    const kk = key as keyof ScPose;
    o[kk] = [scLerp(a[kk][0], b[kk][0], k), scLerp(a[kk][1], b[kk][1], k)];
  }
  return o;
};
const scPt = (p: [number, number]) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
type ScSpot = { x: number; y: number };
type ScHop = { x: number; y: number; pose: ScPose; sq: number; done?: boolean };
/** 一次跳跃:起跳下蹲 → 空中弧线 → 落地缓冲(照搬;hs = 跳得比参考快时的时间压缩比) */
function scHopAt(t: number, t0: number, from: ScSpot, to: ScSpot, peak: number, hs: number): ScHop | null {
  const crouchEnd = t0 + 0.12 * hs;
  const airEnd = crouchEnd + 0.36 * hs;
  const landEnd = airEnd + 0.16 * hs;
  if (t < t0) return null;
  if (t < crouchEnd) {
    const k = Math.sin((scProg(t, t0, crouchEnd) * Math.PI) / 2);
    return { x: from.x, y: from.y, pose: scMixPose(SC_P.stand, SC_P.crouch, k), sq: k };
  }
  if (t < airEnd) {
    const p = scProg(t, crouchEnd, airEnd);
    const e = scInOut(p);
    const top = Math.min(from.y, to.y) - peak;
    const y = (1 - p) * (1 - p) * from.y + 2 * (1 - p) * p * (top * 2 - (from.y + to.y) / 2) + p * p * to.y;
    const pose = p < 0.5 ? scMixPose(SC_P.crouch, SC_P.air, scOut(p * 2)) : scMixPose(SC_P.air, SC_P.stand, scIn((p - 0.5) * 2) * 0.6);
    return { x: scLerp(from.x, to.x, e), y, pose, sq: -0.12 * Math.sin(p * Math.PI) };
  }
  if (t < landEnd) {
    const k = Math.sin(scProg(t, airEnd, landEnd) * Math.PI);
    return { x: to.x, y: to.y, pose: scMixPose(SC_P.stand, SC_P.crouch, k * 0.8), sq: k * 0.8 };
  }
  return { x: to.x, y: to.y, pose: SC_P.stand, sq: 0, done: true };
}

function StepClimbPlate({ params, playToken }: EffectProps<StepClimbParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板(渐变底/描边/投影);台阶块、小人、标签、强调色元素照留,灰字和地面线调亮,整层加 BARE_SHADOW
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { position, whole, kicker, who, goal, goalEn, times, accent } = params;
  const t0 = useCardElapsed(params, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string; centerOnStage?: boolean };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const t = Math.max(0, Math.min(DUR, t0));
  const accHex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#f0a24f";
  const acc = scHex(accHex);

  const n = Math.max(2, Math.min(6, Math.round(params.steps || 4)));
  const ts = (times ?? "").split("|").map((x) => Number(x.trim()));
  const barAt = Number.isFinite(ts[0]) ? ts[0] : 0.2;
  const climbAt = Number.isFinite(ts[1]) ? ts[1] : barAt + 2;
  // 每跳间隔 0.62s;级数多或时长短时压缩,保证退场前结论亮完
  const gap = Number.isFinite(DUR) ? Math.min(SC_HOP, Math.max(0.36, (DUR - SC_EXIT - 1.28 - climbAt) / (n - 1))) : SC_HOP;
  const hs = gap / SC_HOP;
  const hsA = hs / spd; // 一跳内部(下蹲/空中/落地)的时间压缩比,再按动画速度加快
  const hopAt = (k: number) => climbAt + k * gap;
  const LAND = hopAt(n - 1) + 0.64 * hsA; // 参考:登顶落地(= 参考作品 3.46s),之后的庆祝/结论都跟着它
  // 以锚点 a 为起点:s~e 秒(按 1 倍速写,自动除以速度)
  const Q = (a: number, s: number, e: number) => scProg(t, a + s / spd, a + e / spd);

  const W = SC_W;
  const kickT = String(kicker ?? "").trim();
  const kickEnT = String(params.kickerEn ?? "STEP BY STEP").trim(); // 老存档没有这个键时按默认值显示
  const goalT = String(goal ?? "").trim();
  const goalEnT = String(goalEn ?? "").trim();
  const whoT = String(who ?? "").trim();
  const wholeRaw = String(whole ?? "").trim();
  const wholeT = wholeRaw.replace(/\s*\|\s*/g, " "); // 「|」当分段符,横条上显示成空格

  // ── 版面(卡内坐标,参考作品 600×480 的布局,宽收成 580)──
  const KF = scFit(kickT, W - 62 - 40, 44, 44, 44, 44, 2);
  const kLH = 52;
  const kLast = 76 + Math.max(0, KF.lines.length - 1) * kLH;
  const hdrBottom = kickT ? (kickEnT ? kLast + 32 : kLast + 14) : 20;
  // 台阶:横条 [BX, W−60] 等分 n 段;台阶宽 =(条宽 − 缝 10×(n−1))/n,最高一级高 190,最矮 90(参考作品那级)
  const BW = W - 60 - SC_BX;
  const sw = (BW - 10 * (n - 1)) / n;
  const dh = (190 - 90) / (n - 1);
  const stepH = (i: number) => 190 - (n - 1 - i) * dh;
  const stepX = (i: number) => SC_BX + i * (sw + 10);
  // 结论:放在左上空处,右边不越过最高一级台阶
  const GF = scFit(goalT, stepX(n - 1) - 40 - 16, 60, 50, 52, 44, 2);
  const gLH = Math.round(GF.fs * 1.12);
  const gFirst = hdrBottom + 40 + GF.fs;
  const gLast = gFirst + Math.max(0, GF.lines.length - 1) * gLH;
  const G = Math.round(Math.max(370, 420 + (hdrBottom - 108) + Math.max(0, GF.lines.length - 1) * gLH)); // 地面
  const H = G + 60;
  // 整条上的字:先收字距再缩字号,还放不下折两行(条加高)
  let BF: { fs: number; ls: number; lines: string[][] } = { fs: 38, ls: 22, lines: [] };
  {
    const cs = scTrim(Array.from(wholeT));
    let done = !cs.length;
    for (let fs = 38; fs >= 30 && !done; fs--)
      for (const ls of [22, 14, 8, 2])
        if (!done && scLineW(cs, fs, ls) <= BW - 24) {
          BF = { fs, ls, lines: [cs] };
          done = true;
        }
    if (!done) {
      const two = scSplit2(cs);
      BF = two && Math.max(scLineW(two[0], 30, 2), scLineW(two[1], 30, 2)) <= BW - 24 ? { fs: 30, ls: 2, lines: two } : { fs: 30, ls: 2, lines: scGreedy(cs, 30, 2, BW - 24) };
    }
  }
  const barH = BF.lines.length > 1 ? Math.max(70, BF.lines.length * 34 + 8) : 70;
  const barY = G - 170 - (barH - 70);
  // 每级台阶上的字:整条的字按顺序均分到各级(英文单词不拆)
  // 用空格或 | 分了段就按段分(段不拆开),否则按字分
  const toks = wholeRaw.split(/[\s|]+/).filter(Boolean);
  const units = toks.length >= 2 ? toks.map((x) => [x]) : scUnits(scTrim(Array.from(wholeT)));
  const U = units.length;
  const segs = Array.from({ length: n }, (_, k) =>
    U >= n ? units.slice(Math.floor((k * U) / n), Math.floor(((k + 1) * U) / n)).flat().join("").trim() : (units[k] ?? []).join("").trim(),
  );
  const SF = segs.map((sg) => scFit(sg, sw - 14, 38, 30, 30, 22, 0));
  const S = Array.from({ length: n }, (_, i) => ({ x: stepX(i), y: G - stepH(i), w: sw, h: stepH(i) }));
  const Hs = Array.from({ length: n }, (_, i) => ({ x: SC_BX + (i * BW) / n, y: barY, w: BW / n, h: barH }));
  const SPOT: ScSpot[] = [{ x: SC_BX - 58, y: G }, ...S.map((r) => ({ x: r.x + r.w / 2, y: r.y }))];

  // ── 版面尺寸:躲脸约束只按默认大小、默认位置(scale=1、offset=0)算;不出画按真实 scale / offset 算 ──
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const onStage = extra.centerOnStage === true; // 「换卡居中」交给 hud.css 的中心缩放
  const side = onStage ? "center" : position === "left" ? "left" : position === "right" ? "right" : "center";
  const vHalf = vertical && !onStage && (extra.vTier ?? "full") === "half"; // 竖版半让档:卡从 y96 往下挂,只能用到 y700
  const below = !vertical && !onStage && side === "center"; // 横版居中会压脸:整块挪到人脸下方,上缘挂在 y712
  // 右锚从右边缘缩放:右缘固定在 SW−120+ox;左锚从左边缘缩放;居中从中心
  const frameW =
    side === "left" ? (SW - 120 - ox - SC_MARGIN) / s : side === "right" ? (SW - 120 + ox - SC_MARGIN) / s : (SW - 2 * SC_MARGIN - 2 * Math.abs(ox)) / s;
  const faceW = vertical || side === "center" ? Infinity : SC_FACE_W;
  const frameH = vHalf || below ? (SH - 2 * SC_MARGIN) / s : (SH - 2 * SC_MARGIN - 2 * Math.abs(oy)) / s;
  const maxH = Math.min(vHalf ? 700 - 96 : below ? 1040 - 712 : Infinity, frameH);
  const fit = Math.min(1, faceW / W, frameW / W, maxH / H);
  // 竖版半让档 / 横版脸下方:从上沿往下放大;放大后快出下边时整块上移(scale=1 时恒为 96 / 712)
  const vTop = Math.round(Math.min(96, SH - SC_MARGIN - oy - H * fit * s));
  const bTop = Math.round(Math.min(712, SH - 40 - oy - H * fit * s));
  const anchorFix: CSSProperties = onStage
    ? {}
    : below
      ? ({ top: bTop, bottom: "auto", ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 0" } as CSSProperties)
      : side === "right"
        ? { transformOrigin: vHalf ? "100% 0" : "100% 50%", ...(vHalf ? { top: vTop } : null) } // 右锚从右边缘缩放:拉大只往左长
        : side === "left"
          ? vHalf
            ? { transformOrigin: "0 0", top: vTop }
            : {}
          : vHalf
            ? { transformOrigin: "50% 0", top: vTop }
            : {};

  // ── 整体进出场(照搬)──
  const inP = scBack(Q(0, 0, 0.42), 1.4);
  const outP = Number.isFinite(DUR) ? scIn(scProg(t, DUR - 0.02 - (SC_EXIT - 0.02) / spd, DUR - 0.02)) : 0;
  const sc = scLerp(0.94, 1, inP) - 0.05 * outP;
  const ty = scLerp(26, 0, inP) - 30 * outP;
  const wrapOp = scCl((t * spd) / 0.25) * (1 - outP);

  // 眉题:竖条先长,字逐个上浮
  const tickP = scOut(Q(0, 0.05, 0.35));
  const kChars = KF.lines.reduce((a, l) => a + l.length, 0);
  const kStep = Math.min(0.06, 0.4 / Math.max(1, kChars - 1));
  const subOp = (bare ? 0.88 : 0.45) * scOut(Q(0, 0.4, 0.75));

  // 整条擦入 → 裂缝闪一下 → 拆成台阶
  const wipe = scOut(Q(barAt, 0.0, 0.4));
  const SPLIT = barAt + 0.7 / spd;
  const crackP = Q(barAt, 0.47, 0.71);
  const split = t >= SPLIT;
  const nP = scOut(Q(barAt, 1.05, 1.35));
  const gP = scOut(Q(barAt, 0.7, 1.2));
  const glow = scOut(Q(LAND, -0.04, 0.24));

  // 小人:落到地面 → 一级级跳 → 登顶庆祝
  const figIn = Q(climbAt, -0.65, -0.25);
  let st: ScHop | null = null;
  for (let k = n - 1; k >= 0 && !st; k--) st = scHopAt(t, hopAt(k), SPOT[k], SPOT[k + 1], 46, hsA);
  const lastDone = !!st && !!st.done && st.x === SPOT[n].x && st.y === SPOT[n].y;
  if (!st) {
    const d = scBack(figIn, 1.6);
    st = { x: SPOT[0].x, y: SPOT[0].y - 40 * (1 - d), pose: SC_P.stand, sq: 0 };
  }
  let pose = st.pose;
  let fy = st.y;
  const winP = Q(LAND, 0.04, 0.32);
  if (lastDone) {
    pose = scMixPose(SC_P.stand, SC_P.win, scBack(winP, 2));
    fy = st.y - 10 * Math.sin(Q(LAND, 0.04, 0.49) * Math.PI);
  }
  const winLift = lastDone ? scOut(winP) : 0;
  const breathe = Math.sin(t * spd * 7) * 1.2;
  const fsx = 1 + 0.1 * st.sq;
  const fsy = 1 - 0.14 * st.sq;
  const q: ScPose = { ...pose, sh: [pose.sh[0], pose.sh[1] + breathe * 0.5], hd: [pose.hd[0], pose.hd[1] + breathe * 0.6] };
  const tagPop = Q(climbAt, -0.45, -0.1);
  const tagS = Math.max(0, scBack(tagPop, 2.2));
  const tagX = st.x + q.hd[0] * fsx;
  const tagY = fy + (q.hd[1] - 36 - 18 * winLift) * fsy;
  const tagW = Math.max(68, scLineW(Array.from(whoT), 21, 0) + 26);

  const ring = (k: number) => {
    const p = Q(hopAt(k), 0.48 * hs, 0.48 * hs + 0.45);
    if (p <= 0 || p >= 1) return null;
    const e = scOut(p);
    return (
      <ellipse key={`r${k}`} cx={SPOT[k + 1].x} cy={SPOT[k + 1].y} rx={g2(16 + 54 * e)} ry={g2(4 + 10 * e)} fill="none" stroke={accHex} opacity={g3((1 - p) * 0.9)} strokeWidth={g2(4 * (1 - p) + 0.5)} />
    );
  };
  const bP = Q(LAND, 0.04, 0.49);

  // 结论:逐字弹起,后半染强调色;下划线拉在前半下面
  const gChars = GF.lines.reduce((a, l) => a + l.length, 0);
  const gHalf = Math.ceil(gChars / 2);
  const gStep = Math.min(0.07, 0.5 / Math.max(1, gChars - 1));
  const gColK = scOut(Q(LAND, 0.29, 0.54));
  const line0 = GF.lines[0] ?? [];
  // 下划线拉在最后一行的「前半」(没染色的字)下面;两行时不会划穿第二行
  const lineL = GF.lines[GF.lines.length - 1] ?? [];
  const before = gChars - lineL.length;
  const plainL = Math.max(0, Math.min(lineL.length, gHalf - before));
  const ulCs = plainL > 0 ? lineL.slice(0, plainL) : line0.slice(0, Math.min(gHalf, line0.length));
  const ulY = plainL > 0 ? gLast + 18 : gFirst + 18;
  const ulW = Math.max(0, ulCs.reduce((w, c) => w + scEm(c) * GF.fs + 2, 0) - 4);
  const eP = scOut(Q(LAND, 0.34, 0.64));
  const easyBase = (goalT ? gLast : hdrBottom + 100) + 56;

  const charRow = (cs: string[], fs: number, gapPx: number, x0: number) => {
    let acc0 = 0;
    return cs.map((c) => {
      const w = scEm(c) * fs;
      const x = x0 + acc0 + w / 2;
      acc0 += w + gapPx;
      return x;
    });
  };
  let ki = 0;
  let gi = 0;

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...anchorFix }}
    >
      <svg
        data-fx-role="group"
        width={g2(W * fit)}
        height={g2(H * fit)}
        viewBox={`0 0 ${W} ${H}`}
        style={{ display: "block", overflow: "visible", fontFamily: SC_FONT, visibility: t < DUR ? "visible" : "hidden", filter: bare ? BARE_SHADOW : undefined }}
      >
        <defs>
          <linearGradient id={`scg${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1b1e26" stopOpacity="0.86" />
            <stop offset="1" stopColor="#101217" stopOpacity="0.9" />
          </linearGradient>
          <filter id={`scs${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="14" stdDeviation="18" floodColor="#000" floodOpacity="0.28" />
          </filter>
          <clipPath id={`scc${uid}`}>
            <rect x={SC_BX} y={barY} width={g2(BW * wipe)} height={barH} />
          </clipPath>
        </defs>
        <g transform={`translate(${g2((W / 2) * (1 - sc))},${g2((H / 2) * (1 - sc) + ty)}) scale(${sc.toFixed(4)})`} opacity={g3(wrapOp)}>
          {!bare && <rect x="0" y="0" width={W} height={H} rx="22" fill={`url(#scg${uid})`} stroke="#ffffff" strokeOpacity="0.08" filter={`url(#scs${uid})`} />}

          {/* 眉题 */}
          {kickT && (
            <>
              <rect x="40" y={g2(40 + 20 * (1 - tickP))} width="6" height={g2(40 * tickP)} rx="3" fill={accHex} />
              {KF.lines.map((ln, r) => {
                const xs = charRow(ln, 44, 2, 62);
                return ln.map((c, k) => {
                  const i = ki++;
                  const p = scOut(Q(0, 0.08 + i * kStep, 0.48 + i * kStep));
                  return (
                    <text key={`k${r}-${k}`} data-fx-role="title" x={g2(xs[k])} y={g2(76 + r * kLH + 22 * (1 - p))} opacity={g3(p)} fontSize="44" fontWeight="800" fill="#ffffff" textAnchor="middle">
                      {c}
                    </text>
                  );
                });
              })}
              {kickEnT && (
                <text x="44" y={kLast + 32} fontFamily={SC_MONO} fontSize="15" letterSpacing="4" fill="#ffffff" opacity={g3(subOp)}>
                  {kickEnT}
                </text>
              )}
            </>
          )}

          {/* 地面 */}
          <line x1={g2(W / 2 - (W / 2 - 40) * gP)} y1={G} x2={g2(W / 2 + (W / 2 - 40) * gP)} y2={G} stroke="#ffffff" strokeOpacity={bare ? 0.55 : 0.25} strokeWidth="2" strokeLinecap="round" opacity={g3(gP)} />

          {/* 整条:擦入 */}
          {!split && (
            <g clipPath={`url(#scc${uid})`}>
              <rect x={SC_BX} y={barY} width={BW} height={barH} rx="12" fill={SC_PAPER} />
              {BF.lines.map((ln, r) => (
                <text
                  key={r}
                  x={SC_BX + BW / 2}
                  y={BF.lines.length > 1 ? barY + (barH - BF.lines.length * 34) / 2 + r * 34 + 27 : barY + 48 - (38 - BF.fs) * 0.4}
                  textAnchor="middle"
                  fontSize={BF.fs}
                  fontWeight="700"
                  fill={SC_INK}
                  letterSpacing={BF.ls}
                >
                  {ln.join("")}
                </text>
              ))}
            </g>
          )}
          {/* 裂缝:每条缝闪一道 */}
          {crackP > 0 &&
            crackP < 1 &&
            Array.from({ length: n - 1 }, (_, k) => {
              const cx = SC_BX + ((k + 1) * BW) / n;
              const cy = barY + barH / 2;
              const half = (barH / 2 + 6) * scOut(crackP);
              return <line key={`c${k}`} x1={g2(cx)} x2={g2(cx)} y1={g2(cy - half)} y2={g2(cy + half)} stroke={accHex} strokeWidth="4" strokeLinecap="round" opacity={g3(Math.sin(crackP * Math.PI))} />;
            })}

          {/* 拆成一级级台阶(各段依次弹簧落/升到位) */}
          {split &&
            S.map((target, i) => {
              const k = scSpring(Q(barAt, 0.7 + i * 0.06, 1.3 + i * 0.06));
              const r = { x: scLerp(Hs[i].x, target.x, k), y: scLerp(Hs[i].y, target.y, k), w: scLerp(Hs[i].w, target.w, k), h: scLerp(Hs[i].h, target.h, k) };
              const top = i === n - 1;
              const f = SF[i];
              const textBot = 14 + f.fs * 1.15 * f.lines.length;
              const noOk = scCl((target.h - textBot - 22) / 4); // 字下面放得下编号才显示
              return (
                <g key={`s${i}`} data-fx-role="item">
                  <rect x={g2(r.x)} y={g2(r.y)} width={g2(r.w)} height={g2(Math.max(0, r.h))} rx="12" fill={top ? scMix(scHex(SC_PAPER), acc, glow) : SC_PAPER} />
                  {f.lines.map((ln, j) => (
                    <text key={j} x={g2(r.x + r.w / 2)} y={g2(r.y + 14 + 0.895 * f.fs + j * f.fs * 1.15)} textAnchor="middle" fontSize={f.fs} fontWeight="700" fill={SC_INK}>
                      {ln.join("")}
                    </text>
                  ))}
                  {noOk > 0 && (
                    <text x={g2(r.x + r.w / 2)} y={g2(r.y + r.h - 14)} textAnchor="middle" fontFamily={SC_MONO} fontSize="14" letterSpacing="2" fill={SC_INK} fillOpacity="0.45" opacity={g3(nP * noOk)}>
                      {String(i + 1).padStart(2, "0")}
                    </text>
                  )}
                </g>
              );
            })}

          {/* 落地波纹 */}
          {Array.from({ length: n }, (_, k) => ring(k))}
          {/* 登顶放射线 */}
          {bP > 0 &&
            bP < 1 &&
            Array.from({ length: 8 }, (_, i) => {
              const a = -Math.PI / 2 + (i - 3.5) * 0.38;
              const e = scOut(bP);
              const cx = SPOT[n].x;
              const cy = SPOT[n].y - 78;
              const r0 = 52 + 30 * e;
              const r1 = r0 + 22 * (1 - bP);
              return (
                <line key={`b${i}`} x1={g2(cx + Math.cos(a) * r0)} y1={g2(cy + Math.sin(a) * r0)} x2={g2(cx + Math.cos(a) * r1)} y2={g2(cy + Math.sin(a) * r1)} stroke={accHex} strokeWidth="4" strokeLinecap="round" opacity={g3(1 - bP)} />
              );
            })}

          {/* 小人 + 头顶标签 */}
          <g opacity={g3(scCl(figIn * 2.5))}>
            <g transform={`translate(${g2(st.x)},${g2(fy)}) scale(${fsx.toFixed(3)},${fsy.toFixed(3)})`} fill="none" stroke="#ffffff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
              <polyline points={[q.hip, q.kL, q.fL].map(scPt).join(" ")} />
              <polyline points={[q.hip, q.kR, q.fR].map(scPt).join(" ")} />
              <line x1={q.hip[0]} y1={q.hip[1]} x2={q.sh[0]} y2={q.sh[1]} />
              <polyline points={[q.sh, q.eL, q.hL].map(scPt).join(" ")} />
              <polyline points={[q.sh, q.eR, q.hR].map(scPt).join(" ")} />
              <circle cx={g2(q.hd[0])} cy={g2(q.hd[1])} r="12" fill="#ffffff" stroke="none" />
            </g>
            {whoT && (
              <g data-fx-role="label" transform={`translate(${g2(tagX)},${g2(tagY)}) scale(${tagS.toFixed(3)})`} opacity={g3(scCl(tagPop * 3))}>
                <rect x={g2(-tagW / 2)} y="-17" width={g2(tagW)} height="34" rx="17" fill={accHex} />
                <path d="M-6 16 L0 23 L6 16 Z" fill={accHex} />
                <text x="0" y="8" textAnchor="middle" fontSize="21" fontWeight="700" fill={SC_INK}>
                  {whoT}
                </text>
              </g>
            )}
          </g>

          {/* 结论 + 下划线 + 英文小字 */}
          {GF.lines.map((ln, r) => {
            const xs = charRow(ln, GF.fs, 2, 40);
            return ln.map((c, k) => {
              const i = gi++;
              const p = Q(LAND, -0.04 + i * gStep, 0.34 + i * gStep);
              const e = scBack(p, 2.4);
              return (
                <text
                  key={`g${r}-${k}`}
                  data-fx-role="title"
                  x={g2(xs[k])}
                  y={g2(gFirst + r * gLH + 30 * (1 - e))}
                  opacity={g3(scCl(p * 2.5))}
                  fontSize={GF.fs}
                  fontWeight="900"
                  textAnchor="middle"
                  fill={i >= gHalf ? scMix([255, 255, 255], acc, gColK) : "#ffffff"}
                >
                  {c}
                </text>
              );
            });
          })}
          {goalT && <rect x="42" y={ulY} width={g2(ulW * scOut(Q(LAND, 0.24, 0.59)))} height="5" rx="2.5" fill={accHex} />}
          {goalEnT && (
            <text x="44" y={easyBase} fontFamily={SC_MONO} fontSize="18" fontWeight="700" letterSpacing={g2(scLerp(20, 9, eP))} fill={accHex} opacity={g3(eP)}>
              {goalEnT}
            </text>
          )}
        </g>
      </svg>
    </div>
  );
}

/** 醒目=垫底板/无底板时换成 StepClimbPlate(逐帧动画版);其余情况原卡原样 */
function StepClimb(props: EffectProps<StepClimbParams>) {
  return useEmph() === "plate" ? <StepClimbPlate {...props} /> : <StepClimbClassic {...props} />;
}

export const stepClimbDef: EffectDef<StepClimbParams> = {
  id: "step-climb",
  addedAt: "2026-09-30",
  vTier: "full",

  name: "StepClimb",
  description: "拆开爬上去 · 一整条被刀光劈成台阶,小白一级级蹦上顶欢呼,结论印章砸下",
  tags: ["生长描画", "塌缩收拢"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    whole: "一整件事",
    kicker: "拆开看",
    kickerX: 0,
    kickerY: 0,
    kickerScale: 1,
    steps: 4,
    who: "新手",
    goal: "结论",
    goalEn: "EASY",
    kickerEn: "STEP BY STEP",
    times: "0.2|2.2",
    accent: "blue",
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
    { key: "whole", label: "整条上的字(被拆的那件事)", type: "text" },
    { key: "kicker", label: "眉题(劈开时亮出,可空)", type: "text" },
    { key: "kickerX", label: "眉题横移(只动眉题)", type: "range", min: -600, max: 600, step: 1, unit: "px" },
    { key: "kickerY", label: "眉题纵移(只动眉题)", type: "range", min: -400, max: 400, step: 1, unit: "px" },
    { key: "kickerScale", label: "眉题大小(只动眉题)", type: "range", min: 0.5, max: 3, step: 0.05 },
    { key: "steps", label: "拆成几级", type: "range", min: 2, max: 6, step: 1 },
    { key: "who", label: "小人头顶标签", type: "text" },
    { key: "goal", label: "登顶结论", type: "text" },
    { key: "goalEn", label: "结论 EN 小字", type: "text" },
    { key: "kickerEn", label: "眉题下英文小字(精修版,可空)", type: "text" },
    { key: "times", label: "卡点秒:横条出现并劈开|小人开始爬", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: StepClimb,
};

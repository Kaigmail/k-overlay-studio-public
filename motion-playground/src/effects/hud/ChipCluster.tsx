import type { ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
import { hasVecIcon, VecIcon } from "./vecIcons";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  GLASS_CONTROLS,
  GLASS_DEFAULTS,
  glassClass,
  glassVars,
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface ChipClusterParams {
  stepMs?: number;
  theme: "dark" | "light";
  position: "left" | "right";
  title: string;
  chips: string; // "图标,文字|图标,文字"
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
}

const STAGGER = 160;

function ChipClusterClassic({ params, playToken }: EffectProps<ChipClusterParams>) {
  const { theme, position, title, chips, accent } = params;
  void theme;
  const entered = useEnter(playToken);
  const parsed = chips.split("|").map((c) => {
    const [ic, label] = c.split(",");
    return { ic: (ic ?? "").trim(), label: (label ?? "").trim() };
  });

  return (
    <div
      className={`hud ${glassClass(params.glass)} cc hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      <div className="hud-kicker hud-fade">{title}</div>
      <div className="cc-row">
        {parsed.map((chip, i) => (
          <div data-fx-role="item" className="cc-chip" key={i} style={{ transitionDelay: `${i * (params.stepMs ?? STAGGER)}ms` }}>
            <div data-fx-role="icon" className="cc-ic">
              {hasVecIcon(chip.ic) ? <VecIcon name={chip.ic} size={54} /> : chip.ic}
            </div>
            <div data-fx-role="label" className="cc-lb">{chip.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── 垫底板版「一个你 → 几样东西」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   标题深色底板 + 下伸强调色脊线,每个标签由节点+短枝接上;标签阻尼弹簧带过冲+起手模糊依次弹出,
   图标落地后各做小动作,「」里的字放进强调色块,每个标签落地时它轻跳一下;最后 0.5s 自下而上收走。
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css */
const cClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const cProg = (t: number, s: number, d: number) => cClamp((t - s) / d, 0, 1);
const cOut = (p: number) => 1 - Math.pow(1 - p, 3);
const cIn = (p: number) => p * p * p;
const cInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
/** 阻尼弹簧 0 → 1,x = 起步后的秒数 */
function cSpring(x: number, f: number, z: number) {
  if (x <= 0) return 0;
  const w = 2 * Math.PI * f;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * x) * (Math.cos(wd * x) + ((z * w) / wd) * Math.sin(wd * x));
}

const C_EXIT = 0.5; // 结尾前多少秒开始收(参考作品 4.4s 起收、4.9s 清空)
const C_TITLE_H = 96;
const C_SPINE_X = 34; // 脊线离卡边(参考 112 − 78)
const C_CHIP_X = 72; // 标签离卡边(参考 150 − 78)
const C_ZIG = 22; // 左右交错
const C_CHIP_H = 74;
const C_GAP = 12; // 标签之间(参考 86 − 74)
const C_TOP_GAP = 30; // 标题底到第一个标签
const C_FACE_X = 700; // 横版左侧卡右边缘不越过
const C_V_MARGIN = 48; // 竖版左右留边

/* ── 排版估算:只用来定断行/缩字号/卡宽,不求精确 ── */
const cGlyph = (ch: string) => (/[⺀-￿]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : 0.56);
const cTextW = (cs: string[], fs: number, ls = 0) => cs.reduce((w, ch) => w + cGlyph(ch) * fs + ls, 0);
const cIsWord = (ch: string) => /[A-Za-z0-9]/.test(ch);
/** 断成两行:挑两行最均衡、行首不放标点、不拆英文词、尽量不拆 keep 区间(重点词)的位置 */
function cSplit2(cs: string[], keep?: [number, number]): [string[], string[]] | null {
  const total = cs.reduce((w, ch) => w + cGlyph(ch), 0);
  let best = -1;
  let bestCost = Infinity;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += cGlyph(cs[i - 1]);
    const a = cs[i - 1];
    const b = cs[i];
    if (cIsWord(a) && cIsWord(b)) continue;
    if (/[，。、！？：；,.!?:;）)」』》]/.test(b) || /[（(「『《]/.test(a)) continue;
    let cost = Math.max(acc, total - acc);
    if (keep && i > keep[0] && i < keep[1]) cost += 100;
    if (cost < bestCost) {
      bestCost = cost;
      best = i;
    }
  }
  if (best < 0) return null;
  const l1 = cs.slice(0, best);
  const l2 = cs.slice(best);
  while (l2[0] === " ") l2.shift();
  return [l1, l2];
}
/** 定字号和断行:单行原字号 → 单行微缩 → 两行(从原字号往下缩) → 下限字号贪心多行兜底 */
function cFit(cs: string[], maxW: number, base: number, oneMin: number, min: number, ls = 0, keep?: [number, number]) {
  for (let fs = base; fs >= oneMin; fs--) if (cTextW(cs, fs, ls) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? cSplit2(cs, keep) : null;
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(cTextW(two[0], fs, ls), cTextW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  const lines: string[][] = [];
  let cur: string[] = [];
  cs.forEach((ch) => {
    if (cur.length && cTextW([...cur, ch], min, ls) > maxW) {
      lines.push(cur);
      cur = ch === " " ? [] : [ch];
    } else cur.push(ch);
  });
  if (cur.length) lines.push(cur);
  return { fs: min, lines };
}

/** 卡片最大宽度(安全区),把卡自己的 scale 和 offsetX 算进去。
 *  横版人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:拉大就真变大、拖开卡宽锁住只平移;
 *  出画按真实 scale/offsetX 算(离画面边 C_V_MARGIN) */
function cMaxWidth(vertical: boolean, right: boolean, s: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  if (vertical) return cWidthWithin(SW, right, s, ox, C_V_MARGIN);
  const face = right ? 1220 : SW - C_FACE_X; // 左锚右缘不过 x700,右锚左缘不过 x1220
  return Math.min(cWidthWithin(SW, right, 1, 0, face), cWidthWithin(SW, right, s, ox, C_V_MARGIN));
}

/** 卡的远端边不越过离画面边 limit 的那条线时,允许的最大宽 */
function cWidthWithin(SW: number, right: boolean, s: number, ox: number, limit: number) {
  const edge = 120; // .hud-anchor 左右锚点离边 120px
  if (!right) {
    // 左锚点:缩放原点在左边,右边缘 = 120 + ox + W·s
    return (SW - limit - edge - ox) / s;
  }
  // 右锚点:缩放原点在右边,右缘固定在 SW−120+ox,左边缘 = 右缘 − W·s
  return (SW - edge + ox - limit) / s;
}

const C_STROKE = { fill: "none", stroke: "#fff", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** 图标:参考作品那五个照搬各自的小动作;其余矢量图标做弹入+轻摆;不认识的名字原样显示文字/emoji */
function CcIcon({ k, a }: { k: string; a: number }) {
  const key = k.trim().toLowerCase();
  let body: ReactNode = null;
  if (key === "palette") {
    const dots: [number, number][] = [[7.6, 11], [10.4, 7.2], [15.2, 7.6]];
    body = (
      <>
        <path {...C_STROKE} d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.3-1-1.6-1-2.8 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.4 17 3 12 3z" />
        {dots.map(([cx, cy], j) => {
          const sc = cClamp(cSpring(a - 0.22 - j * 0.07, 3.2, 0.42), 0, 1.6);
          return <circle key={j} cx={cx} cy={cy} r="1.6" fill="#fff" transform={`translate(${cx} ${cy}) scale(${sc.toFixed(4)}) translate(${-cx} ${-cy})`} />;
        })}
      </>
    );
  } else if (key === "pen") {
    const p = cOut(cProg(a, 0.3, 0.5));
    const wob = a > 0.3 ? Math.sin((a - 0.3) * 14) * 6 * (1 - p * 0.7) : 0;
    body = (
      <>
        <g transform={`rotate(${wob.toFixed(3)} 12 12)`}>
          <path {...C_STROKE} d="M15.5 3.5l5 5L10 19l-6 1.5L5.5 14.5z" />
          <path {...C_STROKE} d="M13 6l5 5" />
        </g>
        <path {...C_STROKE} d="M3 23.5c2.5-1.6 4.5 1.4 7 0s4-1.4 6 0" pathLength={1} strokeDasharray="1 1" strokeDashoffset={(1 - p).toFixed(4)} />
      </>
    );
  } else if (key === "timer") {
    // 秒针每 0.25s 跳一格 45°
    const ang = a > 0.2 ? Math.floor((a - 0.2) * 4) * 45 + 45 * cOut(cClamp((((a - 0.2) * 4) % 1) * 3, 0, 1)) : 0;
    body = (
      <>
        <circle {...C_STROKE} cx="12" cy="13.5" r="8.5" />
        <path {...C_STROKE} d="M9.5 2.5h5M12 2.5v2.5" />
        <g transform={`rotate(${ang.toFixed(3)} 12 13.5)`}>
          <path {...C_STROKE} d="M12 13.5V8.5" />
        </g>
        <circle cx="12" cy="13.5" r="1.4" fill="#fff" />
      </>
    );
  } else if (key === "layers") {
    const sp = cSpring(a - 0.2, 2.4, 0.35);
    const lift = Math.sin(sp * Math.PI) * 2.5 + Math.sin(a * 2.4) * 0.6;
    body = (
      <>
        <g transform={`translate(0 ${(lift * 0.4).toFixed(3)})`}>
          <path {...C_STROKE} d="M12 16l9-4.2-9-4.3-9 4.3z" opacity=".55" />
        </g>
        <g transform={`translate(0 ${(-lift * 0.4).toFixed(3)})`}>
          <path {...C_STROKE} d="M12 12.6l9-4.2-9-4.3-9 4.3z" opacity=".8" />
        </g>
        <g transform={`translate(0 ${(-lift * 1.2).toFixed(3)})`}>
          <path {...C_STROKE} d="M12 9.2l9-4.2-9-4.3L3 5z" fill="rgba(255,255,255,.25)" />
        </g>
      </>
    );
  } else if (key === "sparkle") {
    const b = 1 + 0.12 * Math.sin(a * 6);
    const s2 = cClamp(cSpring(a - 0.3, 2.6, 0.4), 0, 1.5) * (0.75 + 0.25 * Math.sin(a * 9 + 1));
    body = (
      <>
        <g transform={`rotate(${(Math.sin(a * 3) * 10).toFixed(3)} 11 10) translate(11 10) scale(${b.toFixed(4)}) translate(-11 -10)`}>
          <path {...C_STROKE} d="M11 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z" fill="rgba(255,255,255,.25)" />
        </g>
        <g transform={`translate(19 18.5) rotate(${(a * 40).toFixed(2)}) scale(${s2.toFixed(4)}) translate(-19 -18.5)`}>
          <path d="M19 15.5c.3 1.9 1 2.6 3 3-2 .3-2.7 1-3 3-.3-2-1-2.7-3-3 2-.4 2.7-1.1 3-3z" fill="#fff" />
        </g>
      </>
    );
  }
  if (body) {
    return (
      <svg viewBox="0 0 24 24" width="30" height="30" style={{ overflow: "visible", display: "block" }}>
        {body}
      </svg>
    );
  }
  // 参考作品没有的图标:同一套手法——落地后图标自己再弹一下,之后轻轻摆
  const pop = cClamp(cSpring(a - 0.22, 3.2, 0.42), 0, 1.6);
  const sway = a > 0.22 ? Math.sin((a - 0.22) * 3) * 8 : 0;
  const tf = `scale(${(0.4 + 0.6 * pop).toFixed(4)}) rotate(${sway.toFixed(3)}deg)`;
  if (hasVecIcon(key)) {
    return (
      <div style={{ width: 30, height: 30, color: "#fff", transform: tf, lineHeight: 0 }}>
        <VecIcon name={key} size={30} />
      </div>
    );
  }
  return <div style={{ fontSize: 26, lineHeight: 1, color: "#fff", transform: tf }}>{k}</div>;
}

function ChipClusterPlate({ params, playToken }: EffectProps<ChipClusterParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉标题和各标签的深色胶囊(连同标签扫光),强调色条、脊线、节点、彩色图标圆照留
  const { position, title, chips, accent } = params;
  const tp = params as ChipClusterParams & { __t?: number; __start?: number; __end?: number };
  const tRaw = useCardElapsed(tp, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const right = position === "right";
  const dir = right ? -1 : 1; // 右侧整组镜像:脊线贴外侧,标签往里排
  const side = right ? "right" : "left";
  const end = tp.__end;
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const dur = typeof end === "number" ? Math.max(0, end - (tp.__start ?? 0)) : Infinity;
  const spd = usePlateSpeed(); // 动画速度:每个标签的出场时刻(stepMs 排程)不动,动作本身按它加快
  const t = Math.min(tRaw, dur);
  const ta = t * spd; // 以卡起点为锚的动作用的「按 1 倍速计的流逝秒数」(标题、标题色条)
  const EXIT = dur - C_EXIT / spd; // 退场整体按 spd 缩短,仍恰好在结束时刻前收完
  const step = Math.max(0.02, (params.stepMs ?? STAGGER) / 1000);

  const list = chips
    .split("|")
    .map((c) => {
      const [ic, ...rest] = c.split(",");
      return { ic: (ic ?? "").trim(), label: rest.join(",").trim() };
    })
    .filter((c) => c.ic || c.label);
  const n = list.length;

  // ── 排版:最大宽(安全区) → 标题/标签断行与字号 → 卡高;太高先收紧间距、再整体缩、再往画里推 ──
  const extra = params as { scale?: number; __scale?: number; offsetY?: number };
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  // 锁住版式(默认):断行按没拖动时的宽算,拖到哪样子都不变;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const fitMaxW = cMaxWidth(vertical, right, s, params.offsetX ?? 0) * 0.97;
  const maxW = params.reflowOnDrag ? fitMaxW : cMaxWidth(vertical, right, s, 0) * 0.97;

  // 标题:「」里的字放进强调色块(参考作品的「你」);没有「」就整句普通字
  const tcs = Array.from(title);
  const o = tcs.indexOf("「");
  const c = o >= 0 ? tcs.indexOf("」", o + 1) : -1;
  const hlRange: [number, number] | undefined = o >= 0 && c > o + 1 ? [o + 1, c] : undefined;
  const titleFit = cFit(tcs, maxW - 74 - (hlRange ? 20 : 0), 54, 50, 44, 1, hlRange);
  const tLH = Math.round(titleFit.fs * 1.18);
  const titleH = titleFit.lines.length > 1 ? titleFit.lines.length * tLH + 44 : C_TITLE_H;
  let titleW = 74 + (hlRange ? 20 : 0) + Math.max(...titleFit.lines.map((l) => cTextW(l, titleFit.fs, 1)));

  // 标签里大家都有的开头(参考作品的「你的」)压暗一档,只剩不一样的字是亮的
  const labels = list.map((c2) => Array.from(c2.label));
  let pre = 0;
  if (n >= 2) {
    const minLen = Math.min(...labels.map((l) => l.length));
    while (pre < minLen - 1 && labels.every((l) => l[pre] === labels[0][pre])) pre++;
  }
  const chipTextMax = maxW - (C_CHIP_X + C_ZIG) - 13 - 50 - 16 - 30;
  const rows = labels.map((l, i) => {
    const f = cFit(l, chipTextMax, 34, 32, 30);
    const lh = Math.round(f.fs * 1.2);
    const h = f.lines.length > 1 ? Math.max(C_CHIP_H, f.lines.length * lh + 22) : C_CHIP_H;
    const w = 13 + 50 + 16 + 30 + Math.max(...f.lines.map((ln) => cTextW(ln, f.fs)));
    return { ...f, lh, h, w, x: C_CHIP_X + (i % 2) * C_ZIG };
  });
  const stageH = vertical ? 1920 : 1080;
  const availH = (stageH - 80) / s;
  const heightAt = (gap: number) => titleH + (n ? C_TOP_GAP + rows.reduce((a, r) => a + r.h, 0) + (n - 1) * gap : 0);
  const gap = heightAt(C_GAP) <= availH ? C_GAP : Math.max(4, C_GAP - (heightAt(C_GAP) - availH) / Math.max(1, n - 1));
  const ys: number[] = [];
  rows.reduce((y, r) => (ys.push(y), y + r.h + gap), titleH + C_TOP_GAP);
  const H = heightAt(gap);
  rows.forEach((r) => (titleW = Math.max(titleW, r.x + r.w)));
  const W = Math.ceil(titleW + 4);
  const k = Math.min(1, availH / H, lockFit(params.reflowOnDrag, fitMaxW, cMaxWidth(vertical, right, s, 0) * 0.97, W)); // 实在太多条、或拖到边上才整体缩
  // 竖直方向不出画:上下各留 40,压出去就往画里推。
  // 横版/竖版不让:锚点在画面中线、卡竖向居中;竖版半让:hud.css 把锚点改成顶部 96px 挂(缩放仍绕卡中心)
  const vHalf = vertical && (params as { vTier?: string }).vTier === "half";
  const cy = (vHalf ? 96 + (H * k) / 2 : stageH / 2) + (extra.offsetY ?? 0);
  const halfVis = (H * k * s) / 2;
  const push = (Math.max(0, 40 - (cy - halfVis)) - Math.max(0, cy + halfVis - (stageH - 40))) / s;

  // 每个标签的起点:0.2s 起按 stepMs 依次
  const starts = list.map((_, i) => 0.2 + step * i);
  const exStep = n > 1 ? Math.min(0.035, 0.28 / (n - 1)) : 0;

  // ── 标题 ──
  const tin = cOut(cProg(ta, 0, 0.42));
  const tExit = cIn(cProg(t, dur - 0.32 / spd, 0.3 / spd));
  const clipR = Math.min(100, (1 - tin) * 100 + tExit * 100);
  const hp = cSpring(ta - 0.3, 2.2, 0.45);
  const yp = cSpring(ta - 0.34, 2.6, 0.4);
  // 每个标签落地那一下,「你」轻跳一次——几样东西都指回它
  let beat = 0;
  starts.forEach((s0) => {
    const d = (t - s0) * spd - 0.12;
    if (d > 0 && d < 0.3) beat = Math.max(beat, Math.sin((d / 0.3) * Math.PI));
  });
  const nPre = hlRange ? hlRange[0] : tcs.length;
  const nPost = hlRange ? tcs.length - hlRange[1] : 0;
  const chStep = Math.min(0.028, 0.5 / Math.max(1, nPre));
  const postStep = Math.min(0.028, 0.3 / Math.max(1, nPost));
  const charAt = (j: number) => {
    if (!hlRange || j < hlRange[0]) return cProg(ta, 0.04 + j * chStep, 0.32);
    return cProg(ta, 0.36 + (j - hlRange[1]) * postStep, 0.3);
  };
  let gi = 0; // 标题字的全局序号
  const titleLines = titleFit.lines.map((ln, li) => {
    const out: ReactNode[] = [];
    let hlBuf: string[] = [];
    const flushHl = (key: string) => {
      if (!hlBuf.length) return;
      out.push(
        <span key={key} style={{ position: "relative", display: "inline-block", padding: "0 8px", margin: "0 2px", color: "#fff" }}>
          <b
            style={{
              position: "absolute", left: 0, right: 0, top: 6, bottom: 2, borderRadius: 10, background: "var(--hud-acc)", zIndex: -1,
              opacity: cClamp((ta - 0.3) / 0.08, 0, 1),
              transform: `scale(${(0.2 + 0.8 * hp).toFixed(4)},${(0.2 + 0.8 * hp).toFixed(4)}) rotate(${((1 - hp) * -8).toFixed(3)}deg)`,
              filter: `brightness(${(1 + beat * 0.18).toFixed(4)})`,
            }}
          />
          <span
            style={{
              position: "relative", display: "inline-block",
              opacity: cClamp((ta - 0.34) / 0.08, 0, 1),
              transform: `scale(${(ta > 0.5 ? 1 + beat * 0.06 : 0.5 + 0.5 * yp).toFixed(4)})`,
            }}
          >
            {hlBuf.join("")}
          </span>
        </span>,
      );
      hlBuf = [];
    };
    ln.forEach((ch) => {
      const j = gi++;
      if (hlRange && j >= hlRange[0] && j < hlRange[1]) {
        hlBuf.push(ch);
        return;
      }
      flushHl(`h${j}`);
      const p = cOut(charAt(j));
      out.push(
        <span key={j} style={{ display: "inline-block", whiteSpace: "pre", opacity: p, transform: `translateY(${((1 - p) * 22).toFixed(2)}px)` }}>
          {ch}
        </span>,
      );
    });
    flushHl(`h-end${li}`);
    return (
      <div key={li} style={{ whiteSpace: "nowrap", lineHeight: titleFit.lines.length > 1 ? `${tLH}px` : undefined }}>
        {out}
      </div>
    );
  });

  // ── 脊线 ──
  const lastMid = n ? ys[n - 1] + rows[n - 1].h / 2 : titleH;
  const spIn = cInOut(cProg(t, 0.1, 0.2 + step * Math.max(0, n - 1) + 0.05));
  const spOut = cIn(cProg(t, EXIT, 0.32 / spd));

  const plateBg = bare ? undefined : "rgba(20, 17, 15, 0.82)";
  const plateSh = bare ? undefined : "0 14px 40px rgba(0,0,0,0.28), inset 0 0 0 1px rgba(255,255,255,0.07)";

  return (
    <div
      className={`hud ccx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由下面照搬的收走负责,不叠两层
      // 右锚点从右边缘放大(右缘固定往左长);换卡居中时交给 CSS 的中心缩放
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent] ?? ACCENT_VAR.orange, ...offsetVars(params), opacity: 1, ...(right && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}
    >
      {/* 外框按整组的最终尺寸占位,锚点不会随生长漂 */}
      <div data-fx-role="group" style={{ position: "relative", width: W * k, height: H * k, color: "#fff" }}>
        <div
          style={{
            position: "absolute", top: push, [side]: 0, width: W, height: H,
            transform: k < 1 ? `scale(${k.toFixed(4)})` : undefined, transformOrigin: `${side} top`,
            filter: bare ? BARE_SHADOW : undefined,
          }}
        >
          {/* 标题底板:从锚点一侧擦开 + 轻滑到位;退场反向擦掉 */}
          <div
            style={{
              position: "absolute", [side]: 0, top: 0, height: titleH, boxSizing: "border-box",
              padding: right ? "0 40px 0 34px" : "0 34px 0 40px",
              display: "flex", flexDirection: "column", justifyContent: "center", alignItems: right ? "flex-end" : "flex-start",
              isolation: "isolate", fontSize: titleFit.fs, fontWeight: 700, letterSpacing: 1, whiteSpace: "nowrap",
              background: plateBg, borderRadius: 20, boxShadow: plateSh,
              clipPath: right ? `inset(0 0 0 ${clipR.toFixed(3)}% round 20px)` : `inset(0 ${clipR.toFixed(3)}% 0 0 round 20px)`,
              transform: `translateX(${(dir * ((1 - tin) * -24 - tExit * 30)).toFixed(2)}px)`,
              opacity: 1 - tExit,
            }}
          >
            <div
              style={{
                position: "absolute", [side]: 0, top: 22, width: 8, height: titleH - 44,
                borderRadius: right ? "6px 0 0 6px" : "0 6px 6px 0", background: "var(--hud-acc)",
                transformOrigin: "top", transform: `scaleY(${cOut(cProg(ta, 0.08, 0.3)).toFixed(4)})`,
              }}
            />
            {titleLines}
          </div>

          {/* 脊线:标题下伸出,和标签同步往下长;退场缩回 */}
          {n > 0 && (
            <div
              style={{
                position: "absolute", [side]: C_SPINE_X, top: titleH, width: 4, height: lastMid - titleH, borderRadius: 2,
                background: "linear-gradient(var(--hud-acc), color-mix(in srgb, var(--hud-acc) 35%, transparent))",
                transformOrigin: "top", transform: `scaleY(${(spIn * (1 - spOut)).toFixed(4)})`,
              }}
            />
          )}

          {/* 节点 + 短枝(压在标签下面) */}
          {rows.map((r, i) => {
            const a = (t - starts[i]) * spd; // 该标签出场后按 1 倍速计的流逝秒数
            const ex = cIn(cProg(t, EXIT + ((n - 1 - i) * exStep) / spd, 0.2 / spd));
            const np = cSpring(a + 0.04, 3, 0.45);
            const mid = ys[i] + r.h / 2;
            return (
              <div key={`n${i}`}>
                <div
                  style={{
                    position: "absolute", [side]: C_SPINE_X + 2 - 7, top: mid - 7, width: 14, height: 14, borderRadius: "50%",
                    background: "var(--hud-acc)", boxShadow: "0 0 0 4px color-mix(in srgb, var(--hud-acc) 25%, transparent)",
                    transform: `scale(${(cClamp(np, 0, 1.4) * (1 - ex)).toFixed(4)})`,
                  }}
                />
                <div
                  style={{
                    position: "absolute", [side]: C_SPINE_X + 2, top: mid - 1.5, height: 3, width: r.x - C_SPINE_X - 2 + 20,
                    background: "var(--hud-acc)", borderRadius: 2, transformOrigin: `${side} center`,
                    transform: `scaleX(${(cOut(cProg(a, -0.02, 0.14)) * (1 - ex)).toFixed(4)})`,
                  }}
                />
              </div>
            );
          })}

          {/* 标签:阻尼弹簧带过冲弹出 + 起手模糊;落地后扫光一次、轻呼吸浮动;退场自下而上往外滑出 */}
          {rows.map((r, i) => {
            const a = (t - starts[i]) * spd; // 该标签出场后按 1 倍速计的流逝秒数
            const sp = cSpring(a, 1.9, 0.5);
            const op = cClamp(a / 0.1, 0, 1);
            const ex = cIn(cProg(t, EXIT + ((n - 1 - i) * exStep) / spd, 0.2 / spd));
            const idle = a > 0.6 ? Math.sin(a * 2.2 + i * 1.1) * 1.6 : 0;
            const sh = cProg(a, 0.28, 0.55);
            let ci = 0;
            return (
              <div
                key={`c${i}`}
                data-fx-role="item"
                style={{
                  position: "absolute", [side]: r.x, top: ys[i], height: r.h, boxSizing: "border-box",
                  display: "flex", alignItems: "center", flexDirection: right ? "row-reverse" : "row",
                  padding: right ? "0 13px 0 30px" : "0 30px 0 13px",
                  borderRadius: 37, overflow: "hidden", whiteSpace: "nowrap",
                  background: plateBg, boxShadow: plateSh,
                  transformOrigin: right ? "100% 50%" : "0 50%",
                  opacity: op * (1 - ex),
                  transform: `translate(${(dir * ((1 - sp) * -34 - ex * 46)).toFixed(2)}px,${idle.toFixed(2)}px) scale(${((0.55 + 0.45 * sp) * (1 - ex * 0.15)).toFixed(4)})`,
                  filter: a < 0.12 ? `blur(${((1 - Math.max(0, a) / 0.12) * 4).toFixed(2)}px)` : "none",
                }}
              >
                <div
                  data-fx-role="icon"
                  style={{
                    width: 50, height: 50, borderRadius: "50%", background: "var(--hud-acc)", flex: "none",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    [right ? "marginLeft" : "marginRight"]: 16,
                  }}
                >
                  <CcIcon k={list[i].ic} a={a} />
                </div>
                <div data-fx-role="label" style={{ fontSize: r.fs, fontWeight: 700, lineHeight: r.lines.length > 1 ? `${r.lh}px` : undefined, textAlign: right ? "right" : "left" }}>
                  {r.lines.map((ln, li) => (
                    <div key={li}>
                      {ln.map((ch, j) => {
                        const dim = ci++ < pre;
                        return dim ? (
                          <i key={j} style={{ fontStyle: "normal", fontWeight: 500, color: bare ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.62)", marginRight: ci === pre ? 2 : 0 }}>
                            {ch}
                          </i>
                        ) : (
                          <span key={j}>{ch}</span>
                        );
                      })}
                    </div>
                  ))}
                </div>
                {/* 扫光:落地后扫一次 */}
                <div
                  style={{
                    position: "absolute", top: 0, bottom: 0, width: 90, left: 0,
                    background: "linear-gradient(100deg, transparent, color-mix(in srgb, color-mix(in srgb, var(--hud-acc) 45%, #fff) 28%, transparent), transparent)",
                    opacity: !bare && sh > 0 && sh < 1 ? 1 : 0,
                    transform: `translateX(${(-100 + cInOut(sh) * (r.w + 30)).toFixed(2)}px)`,
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板时换成 ChipClusterPlate(逐帧动画版);其余情况原卡原样 */
function ChipCluster(props: EffectProps<ChipClusterParams>) {
  return useEmph() === "plate" ? <ChipClusterPlate {...props} /> : <ChipClusterClassic {...props} />;
}

export const chipClusterDef: EffectDef<ChipClusterParams> = {
  id: "chip-cluster",
  name: "ChipCluster",
  description: "胶囊组 · 图标标签逐个定格弹入",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    stepMs: 160,
    theme: "dark",
    position: "right",
    title: "并列的几个场景",
    chips: "pen,场景一|rocket,场景二|target,场景三",
    accent: "blue",
    ...GLASS_DEFAULTS,
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "stepMs", label: "每条间隔(卡点用)", type: "range", min: 100, max: 8000, step: 100, unit: "ms" },
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "右侧", value: "right" },
        { label: "左侧", value: "left" },
      ],
    },
    { key: "title", label: "小标题", type: "text" },
    { key: "chips", label: "胶囊(图标,文字 用 | 分隔)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: ChipCluster,
};

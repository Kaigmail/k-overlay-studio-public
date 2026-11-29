import type { CSSProperties } from "react";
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
  GLASS_CONTROLS,
  GLASS_DEFAULTS,
  glassClass,
  glassVars,
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface FactStackParams {
  theme: "dark" | "light";
  position: "bottom-left" | "left" | "bottom-right";
  /** 事实胶囊,| 分隔,每颗「大字 小注」,如 "2名 全栈设计师|¥1万 每人报酬|2周 全部交付" */
  items: string;
  /** 每颗落地间隔(卡点:对齐你报出数字的时刻) */
  stepMs: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
  __t?: number;
  __start?: number;
}

interface Fact {
  value: string;
  label: string;
}

function parseFacts(raw: string): Fact[] {
  return raw
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((seg) => {
      const sp = seg.indexOf(" ");
      return sp > 0
        ? { value: seg.slice(0, sp), label: seg.slice(sp + 1).trim() }
        : { value: seg, label: "" };
    });
}

/**
 * 累积数字胶囊:故事里的数字逐颗落地、全程不消失 —
 * "2名设计师 → ¥1万/人 → 2周交付" 讲到哪颗弹哪颗,已弹的一直堆着。
 * 卡片时长应覆盖整段故事(10-40s),stepMs 对齐你报数字的时刻。
 */
function FactStack({ params, playToken }: EffectProps<FactStackParams>) {
  const emph = useEmph();
  return emph === "plate" ? <FactStackPlate params={params} playToken={playToken} /> : <FactStackMark params={params} playToken={playToken} />;
}

function FactStackMark({ params, playToken }: EffectProps<FactStackParams>) {
  const { position, items, stepMs, accent } = params;
  const entered = useEnter(playToken);
  const facts = parseFacts(items);

  return (
    <div
      className={`hud ${glassClass(params.glass)} fst fst--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      <div className="fst-row">
        {facts.map((f, i) => (
          <span
            data-fx-role="item" className="fst-pill"
            key={i}
            style={{ transitionDelay: `${300 + i * stepMs}ms` }}
          >
            <b>{f.value}</b>
            {f.label && <span>{f.label}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

// ───────────────────────── 醒目 · 垫底板(照隔离 Opus 原作「数字故事累积」逐拍移植) ─────────────────────────
const FK_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const FK_BIG = 50; // 大字
const FK_NOTE = 25; // 小注
const FK_H = 96; // 单行胶囊高
const FK_GAP = 16; // 胶囊间距
const FK_FALL = 0.24; // 下落时长
const FK_DROP = 230; // 下落高度
const FK_OUT = 0.5; // 整摞收走
const FK_CX = 30; // 胶囊离容器边(左侧留给竖线 + 节点)
const FK_EDGE = 80; // 容器离画面边:胶囊外缘 = 110,和原卡 .fst 落位一致
const FK_BOTTOM = 150;

const fkClamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const fkEaseOut3 = (x: number) => 1 - Math.pow(1 - fkClamp(x, 0, 1), 3);
const fkEaseIn2 = (x: number) => { x = fkClamp(x, 0, 1); return x * x; };
const fkBackOut = (x: number) => { x = fkClamp(x, 0, 1); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

type FkRgb = [number, number, number];
const fkHex = (h: string): FkRgb => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const fkMix = (a: FkRgb, b: FkRgb, k: number): FkRgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const fkMul = (a: FkRgb, k: number): FkRgb => [a[0] * k, a[1] * k, a[2] * k];
const fkRgba = (c: FkRgb, a: number) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const WHITE: FkRgb = [255, 255, 255];

/** 估字宽(em):中文/全角 1,大写数字 0.66,小写 0.56,空格 0.3,其他半角 0.4;再加字间距 */
const fkChW = (c: string) =>
  /[⺀-￯]/.test(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4;
const fkTextW = (s: string, fs: number, ls = 0.04) => Array.from(s).reduce((w, c) => w + (fkChW(c) + ls) * fs, 0);
/** 断行单位:英文单词/数字整块、中文逐字;标点粘到前一块(行首不放标点) */
function fkTokens(s: string) {
  const out: string[] = [];
  for (const m of s.match(/[A-Za-z0-9¥$￥%][A-Za-z0-9'’.,%\-]*|\s+|./gu) ?? []) {
    if (/^[，。、；：！？,.;:!?）)」』”%]$/.test(m) && out.length) out[out.length - 1] += m;
    else out.push(m);
  }
  return out;
}
/** 放不下就断成最均衡的两行(标点/空格后的断点优先) */
function fkSplit(s: string, fs: number, avail: number): string[] {
  if (fkTextW(s, fs) <= avail) return [s];
  const tk = fkTokens(s);
  if (tk.length < 2) return [s];
  let best: string[] = [s], bw = Infinity;
  for (let k = 1; k < tk.length; k++) {
    const a = tk.slice(0, k).join("").trimEnd(), b = tk.slice(k).join("").trimStart();
    if (!a || !b) continue;
    const m = Math.max(fkTextW(a, fs), fkTextW(b, fs)) * (/[，。、；：！？,.;:!?\s]$/.test(tk[k - 1]) ? 0.9 : 1);
    if (m < bw) { bw = m; best = [a, b]; }
  }
  return best;
}
const fkLinesW = (ls: string[], fs: number) => Math.max(0, ...ls.map((l) => fkTextW(l, fs)));

interface FkLayout { big: string[]; note: string[]; bigFs: number; noteFs: number; w: number; h: number }
/** 一颗胶囊的排法:先一行;放不下先把小注折两行,再把大字折两行;还放不下才缩字号(大字 ≥44、小注 ≥18) */
function fkLayout(f: Fact, avail: number): FkLayout {
  const hasNote = !!f.label;
  const fixed = 24 + 28 + 26 + (hasNote ? 38 : 0); // 左内距 + 圆点 + 右内距 + 竖分隔
  const room = avail - fixed;
  const mk = (big: string[], note: string[], bigFs: number, noteFs: number): FkLayout => {
    const bw = fkLinesW(big, bigFs), nw = hasNote ? fkLinesW(note, noteFs) : 0;
    const content = Math.max(big.length * bigFs * (big.length > 1 ? 1.1 : 1), note.length * noteFs * 1.25);
    return { big, note, bigFs, noteFs, w: fixed + bw + nw, h: Math.max(FK_H, Math.round(content + 44)) };
  };
  const note1 = hasNote ? [f.label] : [];
  let L = mk([f.value], note1, FK_BIG, FK_NOTE);
  if (L.w <= avail) return L;
  const bw1 = fkTextW(f.value, FK_BIG);
  if (hasNote) {
    L = mk([f.value], fkSplit(f.label, FK_NOTE, Math.max(60, room - bw1)), FK_BIG, FK_NOTE);
    if (L.w <= avail) return L;
  }
  // 大字也折:大字按一半空间断,小注拿剩下的
  const big2 = fkSplit(f.value, FK_BIG, hasNote ? room * 0.62 : room);
  const note2 = hasNote ? fkSplit(f.label, FK_NOTE, Math.max(60, room - fkLinesW(big2, FK_BIG))) : [];
  L = mk(big2, note2, FK_BIG, FK_NOTE);
  if (L.w <= avail) return L;
  const k = room / Math.max(1, L.w - fixed);
  return mk(big2, note2, Math.max(44, FK_BIG * k), Math.max(18, FK_NOTE * k));
}

function FactStackPlate({ params, playToken }: EffectProps<FactStackParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉每颗胶囊的深色底、描边和落地辉光,圆点/分隔线/竖线节点保留
  const { position, items, accent } = params;
  const t = Math.max(0, useCardElapsed(params, playToken));
  const spd = usePlateSpeed(); // 动画速度:每颗落地的卡点(stepMs)不动,落下/回弹/收走按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const vHalf = vertical && (params as { vTier?: string }).vTier === "half";
  const facts = parseFacts(items ?? "");
  const step = Math.max(0.2, (Number(params.stepMs) || 2500) / 1000);
  const span = (params as { __end?: number }).__end;
  const T_END = span == null ? Infinity : span - (params.__start ?? 0);

  // 颜色:参考作品整套紫按强调色换算(底板 = 强调色压暗,描边/圆点/小注 = 强调色提亮)
  const accHex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#8f86ea";
  const ACC = fkHex(accHex);
  const right = position === "bottom-right";

  // ── 安全区:左锚点胶囊右缘 ≤ 700、右锚点左缘 ≥ 1220;竖版左右各留 48;算上单卡 scale 和 offset ──
  const sc = Math.max(0.3, Number((params as { scale?: number }).scale) || 1);
  const ox = params.offsetX ?? 0, oy = params.offsetY ?? 0;
  // 横版人脸线只按默认位置(offsetX=0)、默认大小(scale=1)算:手动拖开/拉大就锁住排版宽,卡真的变大;只防出画(离边 48)按真实 scale/offset
  const reachAt = (limX: number, dx: number) => limX - FK_EDGE + (right ? dx : -dx); // 容器外缘到界线的距离
  const reachOf = (dx: number) => (vertical ? reachAt(1080 - 48, dx) / sc : Math.min(reachAt(700, 0), reachAt(1920 - 48, dx) / sc));
  // 锁住版式(默认):胶囊断行按没拖动时的宽算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const limR = (reachOf(ox) - FK_CX) / 1.05;
  const lim0 = (reachOf(0) - FK_CX) / 1.05;
  const availW = Math.max(280, params.reflowOnDrag ? limR : lim0); // 1.05 = 落地压扁横向外扩
  const lay = facts.map((f) => fkLayout(f, availW));
  const capW = Math.max(0, ...lay.map((l) => l.w));
  const Wc = FK_CX + capW;
  const Hc = lay.reduce((s, l) => s + l.h, 0) + Math.max(0, facts.length - 1) * FK_GAP;

  // 高度:底锚点从底边往上不出画(上留 24);左中锚点上下各留 24;竖版半让档底边在 y=684,不进人像区
  const SH = vertical ? 1920 : 1080;
  const maxH = vHalf
    ? (684 + Math.min(0, oy) - 48) / sc
    : position === "left"
      ? (2 * (SH / 2 - 24 - Math.abs(oy))) / sc
      : (SH - FK_BOTTOM + oy - 24) / sc;
  const fit = Math.max(0.5, Math.min(1, availW / Math.max(1, capW), maxH / Math.max(1, Hc), lockFit(params.reflowOnDrag, limR, lim0, capW)));

  // 槽位:第一颗在最底,往上摞
  const slotTop: number[] = [];
  let acc = Hc;
  lay.forEach((l, i) => { acc -= l.h; slotTop[i] = acc; acc -= FK_GAP; });
  const T = facts.map((_, i) => 0.3 + i * step);

  // ── 整摞收走 ──
  const ex = Number.isFinite(T_END) ? fkEaseIn2((t - (T_END - FK_OUT / spd)) * spd / FK_OUT) : 0;
  const exitY = 46 * ex, exitA = 1 - ex, exitS = 1 - 0.06 * ex;

  const side = right ? "right" : "left";
  const anchor: CSSProperties = vHalf
    ? { [side]: FK_EDGE, bottom: 1920 - 684, transformOrigin: `${side} bottom` }
    : position === "left"
      ? { [side]: FK_EDGE, top: "50%", ["--anchor-tf" as string]: "translateY(-50%)", transformOrigin: "left center" }
      : { [side]: FK_EDGE, bottom: FK_BOTTOM, transformOrigin: `${side} bottom` };

  let spineTarget = Hc;
  const caps = facts.map((_, i) => {
    const L = lay[i];
    const H = L.h;
    const u = (t - T[i]) * spd; // 落地后的流逝秒数(1 倍速计)
    if (u < 0) return null;
    let y: number, sx = 1, sy = 1, rot = 0;
    const a = fkClamp(u / 0.09, 0, 1);
    if (u < FK_FALL) {
      // 重力下落:越落越快,落的时候拉长 + 微倾,快着地时扶正
      const p = u / FK_FALL;
      y = -FK_DROP * (1 - p * p);
      sy = 1 + 0.06 * p; sx = 1 - 0.04 * p;
      rot = (right ? 2.5 : -2.5) * (1 - p);
    } else {
      const v = u - FK_FALL;
      y = -14 * Math.exp(-9 * v) * Math.abs(Math.sin(13 * v)); // 小回弹
      const sq = 0.13 * Math.exp(-13 * v) * Math.cos(24 * v); // 着地压扁
      sy = 1 - sq; sx = 1 + sq * 0.55;
    }
    // 后落下的胶囊把冲击传给下面这颗(越往下越弱)
    let dip = 0;
    for (let j = i + 1; j < facts.length; j++) {
      const w = (t - T[j]) * spd - FK_FALL;
      if (w > 0) dip += (8 / (j - i)) * Math.exp(-10 * w) * Math.sin(22 * w);
    }
    const finalY = slotTop[i] + y + dip + exitY;
    const lv = u - FK_FALL;
    const glowO = lv >= 0 ? Math.exp(-5.5 * lv) * 0.9 : 0;
    const np = fkBackOut((u - FK_FALL - 0.04) / 0.32);
    const noteO = fkClamp((u - FK_FALL - 0.04) / 0.15, 0, 1);
    const dp = fkBackOut((u - FK_FALL) / 0.28);
    const dotS = 0.4 + 0.6 * dp + (lv >= 0 ? 0.5 * Math.exp(-7 * Math.max(0, lv)) : 0);
    const tp = fkBackOut((u - FK_FALL - 0.06) / 0.3);
    const tickO = fkClamp((u - FK_FALL - 0.06) / 0.1, 0, 1) * exitA;
    if (u >= FK_FALL) {
      const g = fkEaseOut3((u - FK_FALL) / 0.4);
      const target = slotTop[i] + H / 2;
      const prev = i === 0 ? Hc : slotTop[i - 1] + lay[i - 1].h / 2;
      spineTarget = Math.min(spineTarget, prev + (target - prev) * g);
    }
    const sepH = Math.min(H - 44, Math.max(38, L.note.length * L.noteFs * 1.25 - 4));
    return (
      <div key={i}>
        <div
          data-fx-role="item"
          style={{
            position: "absolute", top: 0, [side]: FK_CX, height: H, boxSizing: "border-box",
            display: "flex", alignItems: "center", padding: "0 26px 0 24px", borderRadius: 48,
            background: bare ? undefined : `linear-gradient(180deg, ${fkRgba(fkMul(ACC, 0.3), 0.9)}, ${fkRgba(fkMul(ACC, 0.18), 0.9)})`,
            boxShadow: bare ? undefined : `0 14px 30px ${fkRgba(fkMul(ACC, 0.15), 0.35)}, inset 0 1px 0 rgba(255,255,255,0.14), inset 0 0 0 1.5px ${fkRgba(fkMix(ACC, WHITE, 0.2), 0.45)}`,
            filter: bare ? BARE_SHADOW : undefined,
            transformOrigin: "50% 100%", whiteSpace: "nowrap", fontFamily: FK_FONT,
            opacity: a * exitA,
            transform: `translate(0px,${finalY.toFixed(2)}px) rotate(${rot.toFixed(3)}deg) scale(${(sx * exitS).toFixed(4)},${(sy * exitS).toFixed(4)})`,
          }}
        >
          <div style={{ position: "absolute", inset: -2, borderRadius: 50, pointerEvents: "none", opacity: bare ? 0 : glowO, boxShadow: `0 0 0 2px ${fkRgba(fkMix(ACC, WHITE, 0.45), 0.9)}, 0 0 34px 6px ${fkRgba(ACC, 0.75)}` }} />
          <div style={{ width: 12, height: 12, borderRadius: 6, marginRight: 16, flex: "none", background: fkRgba(fkMix(ACC, WHITE, 0.3), 1), boxShadow: `0 0 12px ${fkRgba(fkMix(ACC, WHITE, 0.3), 0.9)}`, transform: `scale(${dotS.toFixed(4)})` }} />
          <div style={{ fontSize: L.bigFs, fontWeight: 800, color: "#FFFFFF", letterSpacing: "0.04em", lineHeight: L.big.length > 1 ? 1.1 : 1 }}>
            {L.big.map((s, k) => <div key={k}>{s}</div>)}
          </div>
          {L.note.length > 0 && (
            <>
              <div style={{ width: 2, height: sepH, margin: "0 18px", flex: "none", background: fkRgba(fkMix(ACC, WHITE, 0.45), 0.45), transform: `scaleY(${fkClamp(np, 0, 1.2).toFixed(4)})` }} />
              <div style={{ fontSize: L.noteFs, fontWeight: 600, color: fkRgba(fkMix(ACC, WHITE, 0.65), 1), letterSpacing: "0.04em", lineHeight: 1.25, transformOrigin: "0 50%", opacity: noteO, transform: `translateX(${(-14 * (1 - np)).toFixed(2)}px) scale(${(0.85 + 0.15 * np).toFixed(4)})` }}>
                {L.note.map((s, k) => <div key={k}>{s}</div>)}
              </div>
            </>
          )}
        </div>
        <div
          style={{
            position: "absolute", top: 0, [side]: 0, width: 16, height: 16, borderRadius: 8, boxSizing: "border-box",
            background: fkRgba(ACC, 1), border: `3px solid ${fkRgba(fkMix(ACC, WHITE, 0.85), 1)}`, boxShadow: `0 0 12px ${fkRgba(ACC, 0.9)}`,
            opacity: tickO,
            transform: `translateY(${(slotTop[i] + H / 2 - 8 + dip + exitY).toFixed(2)}px) scale(${(Math.max(0, tp) * exitS).toFixed(4)})`,
          }}
        />
      </div>
    );
  });
  const spineH = Math.max(0, Hc - spineTarget);

  return (
    // 有终点时整摞自己收(下沉缩小淡出),行内 opacity:1 盖掉 hud.css 通用的 [data-outro] .hud 淡出
    <div
      className="hud hud-anchor"
      style={{ ...offsetVars(params), ...anchor, ...(Number.isFinite(T_END) ? { opacity: 1 } : null), zIndex: 25 }}
    >
      <div style={{ position: "relative", width: Wc * fit, height: Hc * fit }}>
        <div
          data-fx-role="group"
          style={{ position: "absolute", top: 0, [side]: 0, width: Wc, height: Hc, transform: `scale(${fit.toFixed(4)})`, transformOrigin: `${side} top` }}
        >
          <div
            style={{
              position: "absolute", [side]: 6, width: 4, borderRadius: 2, top: spineTarget + exitY, height: spineH,
              background: `linear-gradient(0deg, ${fkRgba(ACC, 0.95)}, ${fkRgba(fkMix(ACC, WHITE, 0.45), 0.6)})`,
              boxShadow: `0 0 10px ${fkRgba(ACC, 0.6)}`, opacity: exitA * (spineH > 0 ? 1 : 0),
            }}
          />
          {caps}
        </div>
      </div>
    </div>
  );
}

export const factStackDef: EffectDef<FactStackParams> = {
  id: "fact-stack",
  name: "FactStack",
  description: "累积数字胶囊 · 逐颗落地全程不消失",
  tags: ["堆叠累积"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "bottom-left",
    items: "数字1 开头的胶囊|数字2 跟着讲述落地|数字3 全程不消失",
    stepMs: 2500,
    accent: "blue",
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
        { label: "左下", value: "bottom-left" },
        { label: "左中", value: "left" },
        { label: "右下", value: "bottom-right" },
      ],
    },
    { key: "items", label: "胶囊(大字 小注,| 分隔)", type: "text" },
    { key: "stepMs", label: "每颗落地间隔(卡点用)", type: "range", min: 500, max: 10000, step: 100, unit: "ms" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: FactStack,
};

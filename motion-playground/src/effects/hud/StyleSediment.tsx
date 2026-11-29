import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import {
  ACCENT_OPTIONS,
  ACCENT_SWATCH,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface StyleSedimentParams {
  theme: "dark" | "light";
  position: "left" | "center" | "right";
  /** 眉题(英文等宽) */
  kicker: string;
  /** 眉题中文小注 */
  kickerZh: string;
  /** 一行一片沉淀物:"图标,文字"用 | 分隔 */
  layers: string;
  /** 第一片落下的秒(相对卡片起点) */
  startAt: number;
  /** 每片之间隔多久(毫秒) */
  stepMs: number;
  /** 累计数左边的名目 */
  totalLabel: string;
  /** 累计数右边的单位 */
  unit: string;
  /** 结论巨字(可空) */
  punch: string;
  punchEn: string;
  /** 巨字砸下的秒 */
  punchAt: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
/** 落地那一下的压扁回弹:0→1 先过冲再收住 */
const squash = (p: number) => Math.sin(clamp01(p) * Math.PI) * (1 - clamp01(p) * 0.35);

const DROP_MS = 0.3; // 下落
const PACK_MS = 0.16; // 落地压实
const DIM_MS = 0.7; // 由高亮渐渐沉成底层

const LAYER_H = 82; // 一层的厚度(px),含层间空隙
const FALL_FROM = -150; // 从堆顶上方多高掉下来

/**
 * 风格沉淀:一片"偏好"从上面掉下来 —— 落地那一下压扁回弹 ——
 * 摊平成一层地层压在前几层上面,整摞跟着往上长。
 * 最新落下的一层高亮带内高光,先前沉下去的逐层压暗(和复利堆同一套语言:
 * **压暗的是攒下的、高亮的是这一次新增的**)。
 * 用途:讲"越用越懂你/越积越厚"这类沉淀语义 —— 沉淀是个动作,不是一排图标。
 */
function StyleSedimentClassic({ params, playToken }: EffectProps<StyleSedimentParams>) {
  const { position, kicker, kickerZh, layers, startAt, stepMs, totalLabel, unit, punch, punchEn, punchAt, accent } =
    params;
  const elapsed = useCardElapsed(params, playToken);

  const rows = (layers ?? "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [ic, ...rest] = s.split(",");
      return { ic: (ic ?? "").trim(), tx: rest.join(",").trim() };
    });
  const step = Math.max(0.05, (stepMs > 0 ? stepMs : 420) / 1000);
  const dropAt = (i: number) => (startAt ?? 0) + i * step;

  /** 一片的三段进度:落下 → 压实 → 沉成底层 */
  const phase = (i: number) => {
    const e = elapsed - dropAt(i);
    return {
      fall: easeOut(clamp01(e / DROP_MS)),
      pack: clamp01((e - DROP_MS) / PACK_MS),
      dim: easeOut(clamp01((e - DROP_MS - PACK_MS) / DIM_MS)),
      landed: e >= DROP_MS,
    };
  };

  // 堆高:已经落地的层才计厚度,所以整摞是被一层层"顶"上来的
  const stacked = rows.reduce((n, _, i) => n + (phase(i).landed ? 1 : 0), 0);
  const punchE = punch ? easeOut(clamp01((elapsed - (punchAt ?? 0)) / 0.42)) : 0;

  return (
    <div
      className={`hud stsd hud-anchor hud-anchor--${position}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      {(kicker || kickerZh) && (
        <div className="stsd-head" style={{ opacity: easeOut(clamp01(elapsed / 0.4)) }}>
          {kicker && <span className="stsd-kick">{kicker}</span>}
          {kickerZh && <span className="stsd-kick-zh">{kickerZh}</span>}
        </div>
      )}

      <div data-fx-role="reading" className="stsd-total" style={{ opacity: easeOut(clamp01((elapsed - dropAt(0)) / 0.5)) }}>
        {totalLabel && <span className="stsd-total-lb">{totalLabel}</span>}
        <b>{String(stacked).padStart(2, "0")}</b>
        {unit && <i>{unit}</i>}
      </div>

      {/* 地层堆:每层 absolute 定在自己的层位上,下面的先落、上面的后落 */}
      <div className="stsd-stack" style={{ height: `${rows.length * LAYER_H}px` }}>
        {rows.map((r, i) => {
          const ph = phase(i);
          if (ph.fall <= 0) return null;
          // 没落地前悬在堆顶上方;落地后归位到自己的层高
          const y = (1 - ph.fall) * FALL_FROM;
          const sq = squash(ph.pack); // 落地压扁一下再弹回
          return (
            <div
              key={i}
              data-fx-role="group" className={`stsd-layer ${ph.landed ? "is-down" : ""}`}
              style={{
                bottom: `${i * LAYER_H}px`,
                height: `${LAYER_H - 18}px`,   // 减出来的就是层间距 —— 条挨条会糊成一片
                transform: `translateY(${y.toFixed(1)}px) scale(${(1 + sq * 0.06).toFixed(3)}, ${(1 - sq * 0.18).toFixed(3)})`,
                opacity: ph.fall,
                // 落下时高亮,沉下去后压暗 —— dim 越大越暗
                ["--stsd-dim" as string]: ph.dim.toFixed(3),
              }}
            >
              <span className="stsd-ico">
                {hasVecIcon(r.ic) ? <VecIcon name={r.ic} size={34} /> : r.ic}
              </span>
              <span data-fx-role="label" className="stsd-tx">{r.tx}</span>
              <span data-fx-role="label" className="stsd-no">{String(i + 1).padStart(2, "0")}</span>
            </div>
          );
        })}
      </div>

      {punch && (
        <div className="stsd-punch" style={{ opacity: punchE, transform: `scale(${1.18 - 0.18 * punchE})` }}>
          <b>{punch}</b>
          {punchEn && <i>{punchEn}</i>}
        </div>
      )}
    </div>
  );
}

/* ============ 新动效(醒目=垫底板/无底板):StyleSedimentPlate ============
   逐拍照搬参考作品「风格沉淀」:底板从左滑入 → 眉题逐字上浮、标题从遮罩里升起、标题下细线和地平线拉开、累计数淡入 →
   每层「岩层」从堆顶下方的遮罩里重力下落(下落时略拉长)→ 落地压扁再回弹,图标块放大发亮、扫一道光,
   下面的层被轻轻压一下,整摞随层数越压越实;左侧刻度尺弹簧往上填色、刻度点亮;累计数上翻滚动、圆点逐个点亮 →
   全部落完数字发一次光,整摞再统一扫一次光;停留时每层极轻呼吸。
   有终点时最后 0.5 秒自上而下逐层上浮淡出、底板同时往外侧滑走。结论巨字(参考作品没有)照「岩层落地」同一手法砸下。
   全部画面是 t 的纯函数;只用行内样式 */
const SD_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const SD_MONO = '"SF Mono", Menlo, Consolas, monospace';
const SD_NUM = '"SF Pro Display", "PingFang SC", sans-serif';
const SD_W = 540; // 参考作品底板宽
const SD_FACE_W = 1920 - 120 - 1220; // 横版左右锚点卡宽上限 580(人脸线)
const SD_MARGIN = 48;
const SD_EXIT = 0.5;
const SD_FALL = 0.3;
/** 地层配色(琥珀/赭红/鼠尾草绿/灰蓝/淡紫),层数多了循环 */
const SD_STRATA = ["#E8A23A", "#E27D5E", "#86B79C", "#7FA2D0", "#C792DA"];

const sdCl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sdLerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 先比端点:没有 __end 时退场时刻是 Infinity,不出 NaN */
const sdProg = (t: number, a: number, d: number) => (t <= a ? 0 : t >= a + d ? 1 : (t - a) / d);
const sdOut = (k: number) => 1 - Math.pow(1 - k, 3);
const sdIn = (k: number) => k * k * k;
const sdInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
/** 阻尼弹簧 0→1(照搬) */
const sdSpring = (x: number, w = 18, z = 6) => (x <= 0 ? 0 : 1 - Math.exp(-z * x) * Math.cos(w * x));
/** 衰减鼓包:0 起、冲高、回落到 0(照搬) */
const sdBump = (x: number, w = 22, z = 9) => (x <= 0 ? 0 : Math.exp(-z * x) * Math.sin(w * x));
const sdRgb = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const sdA = (h: string, a: number) => `rgba(${sdRgb(h).join(",")},${a})`;
const sdLight = (h: string, k: number) => `rgb(${sdRgb(h).map((v) => Math.round(v + (255 - v) * k)).join(",")})`;
const f2 = (x: number) => x.toFixed(2);

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限 ── */
const sdIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const sdIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const sdEm = (c: string) => (sdIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
/** ls 是字距(em) */
const sdLineW = (cs: string[], fs: number, ls: number) => cs.reduce((w, c) => w + (sdEm(c) + ls) * fs, 0);
const sdTrim = (cs: string[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
const SD_PUNCT_HEAD = /[，。、！？：；·,.!?:;）)」』》]/;
function sdSplit2(cs: string[]): [string[], string[]] | null {
  const w = cs.map(sdEm);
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
    if (sdIsWord(a) && sdIsWord(b)) continue;
    const nb = cs.slice(i).find((c) => c !== " ") ?? "";
    if (SD_PUNCT_HEAD.test(nb)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [sdTrim(cs.slice(0, pick.at)), sdTrim(cs.slice(pick.at))] : null;
}
function sdGreedy(cs: string[], fs: number, ls: number, maxW: number) {
  const units: string[][] = [];
  cs.forEach((c, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && sdIsWord(cs[i - 1]) && sdIsWord(c)) last.push(c);
    else units.push([c]);
  });
  const lines: string[][] = [];
  let cur: string[] = [];
  units.forEach((u) => {
    if (cur.length && sdLineW([...cur, ...u], fs, ls) > maxW && !SD_PUNCT_HEAD.test(u[0])) {
      lines.push(sdTrim(cur));
      cur = u[0] === " " ? [] : [...u];
    } else cur.push(...u);
  });
  if (cur.length) lines.push(sdTrim(cur));
  return lines.filter((l) => l.length);
}
/** 单行 max → 两行 max→min → min 字号多行兜底 */
function sdFit(text: string, maxW: number, max: number, min: number, ls: number) {
  const cs = sdTrim(Array.from(text ?? ""));
  if (!cs.length) return { fs: max, lines: [] as string[][] };
  if (sdLineW(cs, max, ls) <= maxW) return { fs: max, lines: [cs] };
  const two = cs.length >= 2 ? sdSplit2(cs) : null;
  if (two) for (let fs = max; fs >= min; fs--) if (Math.max(sdLineW(two[0], fs, ls), sdLineW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: sdGreedy(cs, min, ls, maxW) };
}

function StyleSedimentPlate({ params, playToken }: EffectProps<StyleSedimentParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板(渐变底/描边/投影);地层条、图标块、刻度尺、圆点、强调色字照留,灰字调亮,整层加 BARE_SHADOW
  const { position, kicker, kickerZh, layers, startAt, stepMs, totalLabel, unit, punch, punchEn, punchAt, accent } = params;
  const t0 = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,每个动作本身加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __end?: number; vTier?: string; centerOnStage?: boolean };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (params.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(DUR, t0));
  // 以卡点 a 为起点:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度);D 是卡点后的流逝秒数(按 1 倍速计)
  const Pr = (a: number, o: number, d: number) => sdProg(t, a + o / spd, d / spd);
  const D = (a: number, o = 0) => (t - a) * spd - o;
  const FALL = SD_FALL / spd;
  const EX = SD_EXIT / spd;
  const accHex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#f0a24f";
  const accLt = sdLight(accHex, 0.22); // 参考作品数字 / 标题重点用的是比眉题浅一档的同色

  const rows = (layers ?? "")
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const [ic, ...rest] = x.split(",");
      return { ic: (ic ?? "").trim(), tx: rest.join(",").trim() };
    });
  const n = rows.length;
  const T0 = Math.max(0.12, startAt ?? 0); // 参考:第一层 0.12s 开始落
  const STEP = Math.max(0.05, (stepMs > 0 ? stepMs : 420) / 1000);
  const landT = (i: number) => T0 + i * STEP + FALL;
  const color = (i: number) => SD_STRATA[i % SD_STRATA.length];

  // ── 版面(卡内坐标;参考作品 540 宽,内容区 x58 起、右留 36)──
  const SLAB_H = n <= 5 ? 76 : n === 6 ? 70 : 64;
  const GAP = n <= 5 ? 10 : 8;
  const kickT = String(kicker ?? "").trim();
  const titleT = String(kickerZh ?? "").trim();
  const lbT = String(totalLabel ?? "").trim();
  const unitT = String(unit ?? "").trim();
  const punchT = String(punch ?? "").trim();
  const punchEnT = String(punchEn ?? "").trim();
  const labelNeed = Math.max(0, ...rows.map((r) => sdLineW(Array.from(r.tx), 30, 0.04)));
  const titleNeed = sdLineW(Array.from(titleT), 38, 0.02);
  const W = Math.round(Math.min(SD_FACE_W, Math.max(SD_W, labelNeed + 144 + 94, titleNeed + 92)));
  const CW = W - 94;
  // 眉题:字距 0.42em,太宽先收字距(到 0.1em),还放不下折行
  const kCs = Array.from(kickT);
  const kNat = sdLineW(kCs, 18, 0);
  const kLs = kCs.length ? Math.max(0.1, Math.min(0.42, (CW - kNat) / 18 / kCs.length)) : 0.42;
  const kLines = !kCs.length ? [] : sdLineW(kCs, 18, kLs) <= CW ? [kCs] : sdGreedy(kCs, 18, kLs, CW);
  const kTop = 40;
  const kBottom = kTop + kLines.length * 26;
  const TF = sdFit(titleT, CW + 2, 38, 38, 0.02);
  const tLH = TF.lines.length > 1 ? 50 : 56;
  const tTop = kLines.length ? kBottom + 6 : 40;
  const tH = TF.lines.length * tLH;
  const ruleTop = TF.lines.length ? tTop + tH + 18 : kLines.length ? kBottom + 18 : 0;
  const stackTop = ruleTop ? ruleTop + 30 : 40;
  const LF = rows.map((r) => sdFit(r.tx, CW - 144, 30, 30, 0.04));
  const slabH = LF.map((f) => (f.lines.length > 1 ? Math.max(SLAB_H, f.lines.length * 36 + 16) : SLAB_H));
  const stackH = n ? slabH.reduce((a, b) => a + b, 0) + (n - 1) * GAP : 0;
  // restY:第 i 层(0=最下面)落定后的顶边
  const restY = slabH.map((_, i) => stackH - slabH.slice(0, i + 1).reduce((a, b) => a + b, 0) - i * GAP);
  const floorTop = stackTop + stackH + 14;
  const numDigits = String(n).length;
  const numW = 38 + (numDigits - 1) * 24;
  const countW = sdLineW(Array.from(lbT), 24, 0) + (lbT ? 6 : 0) + numW + (unitT ? 6 : 0) + sdLineW(Array.from(unitT), 24, 0);
  const dotsW = n * 18 - 8;
  const dotsBelow = countW + 16 + dotsW > CW; // 名目太长时圆点挪到数字下面一行
  const floorH = dotsBelow ? 78 : 56;
  const PF = sdFit(punchT, CW, 56, 44, 0.02);
  const pLH = Math.round(PF.fs * 1.12);
  const punchTop = floorTop + floorH + 22;
  const punchEnTop = punchTop + PF.lines.length * pLH + 8;
  const H = Math.round(
    (punchT ? (punchEnT ? punchEnTop + 22 : punchTop + PF.lines.length * pLH) : punchEnT ? floorTop + floorH + 30 : floorTop + floorH) + 24,
  );

  // ── 尺寸:躲脸约束只按默认大小、默认位置(scale=1、offset=0)算;不出画按真实 scale / offset 算 ──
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
    side === "left" ? (SW - 120 - ox - SD_MARGIN) / s : side === "right" ? (SW - 120 + ox - SD_MARGIN) / s : (SW - 2 * SD_MARGIN - 2 * Math.abs(ox)) / s;
  const faceW = vertical || side === "center" ? Infinity : SD_FACE_W;
  const frameH = vHalf || below ? (SH - 2 * SD_MARGIN) / s : (SH - 2 * SD_MARGIN - 2 * Math.abs(oy)) / s;
  const maxH = Math.min(vHalf ? 700 - 96 : below ? 1040 - 712 : Infinity, frameH);
  const fit = Math.min(1, faceW / W, frameW / W, maxH / H);
  // 竖版半让档 / 横版脸下方:从上沿往下放大;放大后快出下边时整块上移(scale=1 时恒为 96 / 712)
  const vTop = Math.round(Math.min(96, SH - SD_MARGIN - oy - H * fit * s));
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
  const dir = side === "right" ? -1 : 1; // 右侧卡从右边滑入、往右收走

  // ── 整体进出场(照搬)──
  const exitK = sdInOut(sdProg(t, DUR - EX, EX * 0.92));
  const pin = sdOut(Pr(0, 0, 0.38));
  const panelOp = pin * (1 - exitK);
  const panelTf = `translateX(${f2(dir * (sdLerp(-26, 0, pin) - exitK * 40))}px) scale(${sdLerp(0.985, 1, pin).toFixed(4)})`;
  const tp = sdOut(Pr(0, 0.1, 0.45));
  const ruleK = sdInOut(Pr(0, 0.2, 0.6));
  const floorK = sdInOut(Pr(0, 0.05, 0.5));
  const countOp = sdOut(Pr(0, 0.15, 0.35));

  let landed = 0;
  for (let i = 0; i < n; i++) if (t >= landT(i)) landed = i + 1;
  const full = n ? landT(n - 1) : Infinity;
  const sweepAt = full + 0.45 / spd; // 参考:全满(2.1s)后 0.45s 整摞统一扫一次

  // 刻度尺
  let fillH = 0;
  for (let i = 0; i < n; i++) fillH += sdCl(sdSpring(D(landT(i)), 16, 7), 0, 1.1) * (slabH[i] + GAP);
  fillH = Math.min(stackH, fillH);

  // 累计数上翻
  const last = landed > 0 ? landT(landed - 1) : -1;
  const rp = landed > 0 ? sdOut(Pr(last, 0, 0.28)) : 1;
  const numA = landed > 0 ? String(landed - 1) : "0";
  const numB = String(landed);
  const pulse = n && t >= full ? Math.exp(-D(full) * 3) : 0;

  // 结论巨字:和岩层同一手法 —— 重力落下(略拉长)→ 落地压扁回弹
  const pa = punchAt ?? 0;
  const pfp = sdProg(t, pa, FALL);
  let pY = 0;
  let pOp = 0;
  let pSy = 1;
  let pSx = 1;
  if (punchT && t >= pa) {
    if (t < pa + FALL) {
      pY = -60 * (1 - pfp * pfp);
      pOp = sdCl(pfp * 2.2);
      pSy = 1 + 0.06 * pfp;
      pSx = 1 - 0.03 * pfp;
    } else {
      const sq = sdBump(D(pa + FALL), 20, 8);
      pOp = 1;
      pSy = 1 - 0.1 * sq;
      pSx = 1 + 0.05 * sq;
    }
  }
  const pEnOp = sdOut(Pr(pa + FALL, 0, 0.4));

  const ink = "#F7F1E6";
  const dimInk = (a: number) => `rgba(247,241,230,${bare ? Math.max(a, 0.88) : a})`;
  let qOn = false;

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...anchorFix }}
    >
      <div style={{ position: "relative", width: W * fit, height: H * fit }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: `scale(${fit.toFixed(4)})`, transformOrigin: "0 0" }}>
          <div
            data-fx-role="group"
            style={{
              position: "absolute", left: 0, top: 0, width: W, height: H, fontFamily: SD_FONT, color: ink, WebkitFontSmoothing: "antialiased",
              opacity: +panelOp.toFixed(4), transform: panelTf, visibility: t < DUR ? "visible" : "hidden",
              filter: bare ? BARE_SHADOW : undefined,
            }}
          >
            {!bare && (
              <div
                style={{
                  position: "absolute", inset: 0, borderRadius: 28,
                  background: "linear-gradient(160deg, rgba(34,27,20,0.86), rgba(18,15,12,0.80))",
                  boxShadow: "0 30px 60px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,236,200,0.10)",
                  border: "1px solid rgba(255,226,180,0.10)",
                }}
              />
            )}

            {/* 刻度尺 + 每层一个刻度 */}
            {n > 0 && (
              <div style={{ position: "absolute", left: 30, top: stackTop, width: 3, height: stackH, borderRadius: 2, background: `rgba(255,236,200,${bare ? 0.3 : 0.1})`, overflow: "hidden" }}>
                <div style={{ position: "absolute", left: 0, bottom: 0, width: "100%", height: +fillH.toFixed(1), borderRadius: 2, background: `linear-gradient(to top, ${color(0)}, ${color(Math.min(n, SD_STRATA.length) - 1)})` }} />
              </div>
            )}
            {rows.map((_, i) => (
              <div
                key={`k${i}`}
                style={{
                  position: "absolute", left: 24, top: +(stackTop + restY[i] + slabH[i] / 2 - 1).toFixed(1), width: 15, height: 2, borderRadius: 1,
                  background: t >= landT(i) ? sdA(color(i), 0.9) : `rgba(255,236,200,${bare ? 0.4 : 0.18})`,
                  transform: `scaleX(${(1 + 0.5 * sdBump(D(landT(i)), 18, 8)).toFixed(3)})`,
                }}
              />
            ))}

            {/* 眉题:逐字上浮 */}
            {kLines.map((ln, r) => {
              const before = kLines.slice(0, r).reduce((a, l) => a + l.length, 0);
              return (
                <div key={`e${r}`} style={{ position: "absolute", left: 58, top: kTop + r * 26, fontSize: 18, lineHeight: "22px", letterSpacing: `${kLs.toFixed(3)}em`, fontWeight: 600, color: accHex, whiteSpace: "nowrap" }}>
                  {ln.map((c, k) => {
                    const p = sdOut(Pr(0, 0.04 + (before + k) * 0.025, 0.3));
                    return (
                      <i key={k} style={{ fontStyle: "normal", display: "inline-block", opacity: +p.toFixed(3), transform: `translateY(${f2((1 - p) * 10)}px)`, whiteSpace: "pre" }}>
                        {c}
                      </i>
                    );
                  })}
                </div>
              );
            })}

            {/* 标题:从遮罩里升起;「」里的字染强调色 */}
            {TF.lines.length > 0 && (
              <div data-fx-role="title" style={{ position: "absolute", left: 56, top: tTop, width: CW + 4, height: tH, overflow: "hidden" }}>
                <div style={{ transform: `translateY(${f2((1 - tp) * tH)}px)`, opacity: +tp.toFixed(3) }}>
                  {TF.lines.map((ln, r) => (
                    <div key={r} style={{ height: tLH, lineHeight: `${tLH}px`, fontSize: TF.fs, fontWeight: 700, letterSpacing: "0.02em", whiteSpace: "nowrap" }}>
                      {ln.map((c, k) => {
                        if (c === "「") qOn = true;
                        const on = qOn;
                        if (c === "」") qOn = false;
                        return (
                          <span key={k} style={on ? { color: accLt } : undefined}>
                            {c}
                          </span>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {ruleTop > 0 && (
              <div
                style={{
                  position: "absolute", left: 58, top: ruleTop, height: 1, width: CW - 6, transformOrigin: "left center", transform: `scaleX(${ruleK.toFixed(4)})`,
                  background: `linear-gradient(to right, ${sdA(accHex, 0.7)}, ${sdA(accHex, 0)})`,
                }}
              />
            )}

            {/* 地层堆:上沿是遮罩,每层从上沿下面落进来;下面的先落 */}
            <div style={{ position: "absolute", left: 58, top: stackTop, width: CW, height: stackH, clipPath: "inset(0 -40px -40px -40px)" }}>
              {rows.map((r, i) => {
                const c = color(i);
                const a = T0 + i * STEP;
                const fp = sdProg(t, a, FALL);
                let y: number;
                let op: number;
                let sy = 1;
                let sx = 1;
                if (t < a) {
                  op = 0;
                  y = restY[i] - 90;
                } else if (t < a + FALL) {
                  const k = fp * fp; // 重力下落
                  y = restY[i] - 90 * (1 - k);
                  op = sdCl(fp * 2.2);
                  sy = 1 + 0.06 * fp; // 下落时拉长
                  sx = 1 - 0.03 * fp;
                } else {
                  y = restY[i];
                  op = 1;
                  const sq = sdBump(D(a + FALL), 20, 8); // 落地压扁再回弹
                  sy = 1 - 0.1 * sq;
                  sx = 1 + 0.05 * sq;
                }
                // 后落的层压下来时,下面的层被轻轻压一下
                let press = 0;
                for (let j = i + 1; j < n; j++) press += sdBump(D(landT(j)), 18, 8) * 5 * Math.pow(0.7, j - i - 1);
                y += press;
                y += (landed > i ? landed - 1 - i : 0) * 1.2; // 越压越实
                const breathe = Math.sin(t * spd * 2.2 + i * 0.9) * 0.8 * Pr(landT(i), 0.3, 0.4);
                // 退场:上面的层先走,上浮淡出
                const ek = sdIn(sdProg(t, DUR - EX + ((n - 1 - i) * Math.min(0.05, 0.2 / Math.max(1, n - 1))) / spd, 0.3 / spd));
                y -= ek * 24;
                op *= 1 - ek;
                if (op <= 0) return null;
                const g = t >= landT(i) ? Math.exp(-D(landT(i)) * 4) : 0;
                // 光:落地扫一道,全满后整摞再统一扫一次
                let shX = -140;
                const lp = Pr(landT(i), 0, 0.55);
                if (lp > 0 && lp < 1) shX = sdLerp(-140, CW + 24, sdOut(lp));
                const sw = sdProg(t, sweepAt + (i * 0.07) / spd, 0.9 / spd);
                if (sw > 0 && sw < 1) shX = sdLerp(-140, CW + 24, sdInOut(sw));
                const f = LF[i];
                const h = slabH[i];
                return (
                  <div
                    key={i}
                    data-fx-role="item"
                    style={{
                      position: "absolute", left: 0, top: 0, width: CW, height: h, borderRadius: 16, overflow: "hidden", transformOrigin: "50% 100%",
                      opacity: +op.toFixed(4), transform: `translateY(${f2(y + breathe)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`,
                    }}
                  >
                    <div style={{ position: "absolute", inset: 0, borderRadius: 16, border: `1px solid ${sdA(c, 0.32)}`, background: `linear-gradient(90deg, ${sdA(c, 0.3)} 0%, ${sdA(c, 0.12)} 55%, rgba(255,240,220,0.04) 100%)` }} />
                    <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, background: c }} />
                    <div
                      style={{
                        position: "absolute", left: 18, top: (h - 48) / 2, width: 48, height: 48, borderRadius: 13, display: "flex", alignItems: "center", justifyContent: "center",
                        background: sdA(c, 0.22), color: c, boxShadow: `inset 0 0 0 1px ${sdA(c, 0.45)}`, fontSize: 26, lineHeight: 1,
                        transform: `scale(${(1 + 0.18 * sdBump(D(landT(i)), 16, 7)).toFixed(4)})`, filter: `brightness(${(1 + 0.6 * g).toFixed(3)})`,
                      }}
                    >
                      {hasVecIcon(r.ic) ? <VecIcon name={r.ic} size={28} /> : r.ic}
                    </div>
                    <div
                      data-fx-role="label"
                      style={{
                        position: "absolute", left: 84, top: (h - f.lines.length * 36) / 2, fontSize: f.fs, lineHeight: "36px", fontWeight: 600,
                        letterSpacing: "0.04em", color: "#FBF6EC", whiteSpace: "nowrap",
                      }}
                    >
                      {f.lines.map((ln, k) => (
                        <div key={k}>{ln.join("")}</div>
                      ))}
                    </div>
                    <div style={{ position: "absolute", right: 20, top: 0, lineHeight: `${h}px`, fontSize: 16, fontWeight: 600, letterSpacing: "0.12em", fontFamily: SD_MONO, color: `rgba(251,246,236,${bare ? 0.85 : 0.42})` }}>
                      {String(i + 1).padStart(2, "0")}
                    </div>
                    <div
                      style={{
                        position: "absolute", top: 0, bottom: 0, left: 0, width: 120, transform: `translateX(${shX.toFixed(1)}px)`,
                        background: "linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,250,235,0.22) 50%, rgba(255,255,255,0) 100%)",
                      }}
                    />
                  </div>
                );
              })}
            </div>

            {/* 地平线 + 累计数(上翻滚动)+ 圆点 */}
            <div style={{ position: "absolute", left: 58, top: floorTop, width: CW, height: floorH }}>
              <div style={{ position: "absolute", left: 0, top: 0, width: CW, height: 2, borderRadius: 1, transformOrigin: "left center", transform: `scaleX(${floorK.toFixed(4)})`, background: `linear-gradient(to right, rgba(255,236,200,${bare ? 0.75 : 0.55}), rgba(255,236,200,0.08))` }} />
              <div data-fx-role="reading" style={{ position: "absolute", left: 0, top: 12, height: 44, fontSize: 24, fontWeight: 500, color: dimInk(0.82), whiteSpace: "nowrap", display: "flex", alignItems: "center", opacity: +countOp.toFixed(3) }}>
                {lbT}
                <span
                  style={{
                    position: "relative", display: "inline-block", width: numW, height: 44, overflow: "hidden", margin: `0 ${unitT ? 6 : 0}px 0 ${lbT ? 6 : 0}px`,
                    filter: `drop-shadow(0 0 ${(14 * pulse).toFixed(1)}px rgba(${sdRgb(accHex).join(",")},${(0.9 * pulse).toFixed(2)}))`,
                  }}
                >
                  {[numA, numB].map((v, k) => (
                    <span
                      key={k}
                      style={{
                        position: "absolute", left: 0, top: 0, width: "100%", textAlign: "center", lineHeight: "44px", fontSize: 40, fontWeight: 800, color: accLt, fontFamily: SD_NUM,
                        fontVariantNumeric: "tabular-nums",
                        transform:
                          landed === 0
                            ? k === 0 ? "translateY(0)" : "translateY(44px)"
                            : k === 0
                              ? `translateY(${f2(-44 * rp)}px)`
                              : `translateY(${f2(44 * (1 - rp))}px) scale(${(1 + 0.25 * sdBump(D(last), 16, 7)).toFixed(3)})`,
                      }}
                    >
                      {v}
                    </span>
                  ))}
                </span>
                {unitT}
              </div>
              <div style={{ position: "absolute", right: dotsBelow ? undefined : 0, left: dotsBelow ? 0 : undefined, top: dotsBelow ? 64 : 26, display: "flex", gap: 8, opacity: +countOp.toFixed(3) }}>
                {rows.map((_, i) => (
                  <b
                    key={i}
                    style={{
                      display: "block", width: 10, height: 10, borderRadius: "50%",
                      background: t >= landT(i) ? color(i) : `rgba(255,236,200,${bare ? 0.4 : 0.16})`,
                      transform: `scale(${(1 + 0.6 * sdBump(D(landT(i)), 18, 7)).toFixed(3)})`,
                    }}
                  />
                ))}
              </div>
            </div>

            {/* 结论巨字(参考作品没有,卡片参数补上):照岩层落地的手法砸下 */}
            {punchT && pOp > 0 && (
              <div
                data-fx-role="title"
                style={{
                  position: "absolute", left: 58, top: punchTop, width: CW, transformOrigin: "0% 100%", opacity: +pOp.toFixed(4),
                  transform: `translateY(${f2(pY)}px) scale(${pSx.toFixed(4)}, ${pSy.toFixed(4)})`,
                }}
              >
                {PF.lines.map((ln, k) => (
                  <div key={k} style={{ height: pLH, lineHeight: `${pLH}px`, fontSize: PF.fs, fontWeight: 900, letterSpacing: "0.02em", color: accHex, whiteSpace: "nowrap" }}>
                    {ln.join("")}
                  </div>
                ))}
              </div>
            )}
            {punchEnT && (
              <div style={{ position: "absolute", left: 60, top: punchT ? punchEnTop : floorTop + floorH + 8, fontFamily: SD_MONO, fontSize: 18, fontWeight: 700, letterSpacing: "0.2em", color: dimInk(0.6), whiteSpace: "nowrap", opacity: +pEnOp.toFixed(3) }}>
                {punchEnT}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板/无底板时换成 StyleSedimentPlate(逐帧动画版);其余情况原卡原样 */
function StyleSediment(props: EffectProps<StyleSedimentParams>) {
  return useEmph() === "plate" ? <StyleSedimentPlate {...props} /> : <StyleSedimentClassic {...props} />;
}

export const styleSedimentDef: EffectDef<StyleSedimentParams> = {
  id: "style-sediment",
  vTier: "half",

  name: "StyleSediment",
  description: "风格沉淀 · 偏好一片片掉下来压实成地层,整摞越堆越厚",
  tags: ["堆叠累积", "滚动计数"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    kicker: "EN KICKER",
    kickerZh: "什么在被一层层记住",
    layers: "palette,第一片|pen,第二片|timer,第三片",
    startAt: 0,
    stepMs: 420,
    totalLabel: "已沉淀",
    unit: "项",
    punch: "",
    punchEn: "",
    punchAt: 2.6,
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
        { label: "左", value: "left" },
        { label: "中", value: "center" },
        { label: "右", value: "right" },
      ],
    },
    { key: "kicker", label: "眉题(英文)", type: "text" },
    { key: "kickerZh", label: "眉题中文小注", type: "text" },
    { key: "layers", label: "沉淀物(图标,文字 用 | 分隔;下面的先落)", type: "textarea" },
    { key: "startAt", label: "第一片落下的秒", type: "range", min: 0, max: 10, step: 0.05, unit: "s" },
    { key: "stepMs", label: "每片间隔", type: "range", min: 120, max: 900, step: 20, unit: "ms" },
    { key: "totalLabel", label: "累计数名目", type: "text" },
    { key: "unit", label: "累计数单位", type: "text" },
    { key: "punch", label: "结论巨字(可空)", type: "text" },
    { key: "punchEn", label: "巨字英文小注", type: "text" },
    { key: "punchAt", label: "巨字砸下的秒", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: StyleSediment,
};

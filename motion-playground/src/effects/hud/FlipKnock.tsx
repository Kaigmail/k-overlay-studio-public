import type { EffectDef, EffectProps } from "../types";
import type { StrikeFlipParams } from "./StrikeFlip";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { VecIcon } from "./vecIcons";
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
  REFLOW_CONTROL,
  lockFit,
} from "./accent";
import { clamp01, easeOut, hash, secList, shake, spring, wobble } from "./libraryKinetic";
import { useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";

/** 真相从右边飞进来的用时:bAt 前这么久起飞,bAt 正好撞上 */
const APPROACH = 0.24;
const STREAKS = 8;
const BITS = 14;

const px = (v: number) => `${v.toFixed(1)}px`;

/**
 * 撞飞卡:StrikeFlip 同参数换形(改 kind 就能互换)。
 * 常识带着斜切甩进来,停住后轻轻晃;被否定时不划线,而是「泄气」——
 * 以左端为轴耷拉下去、变灰、打哆嗦,旁边弹出 ✗;
 * 真相拖着速度线从右侧高速飞入,正面撞上:整组被撞飞出画、真相压扁回弹、
 * 全卡震一下、撞击点迸碎屑,落定后底下画出一道弧线。
 */
function FlipKnockClassic({ params, playToken }: EffectProps<StrikeFlipParams>) {
  const { position, aText, aText2, aText3, bText, accent } = params;
  const t = useCardElapsed(params, playToken);
  const lines = [aText, aText2, aText3].filter((x): x is string => Boolean(x && x.trim()));
  const n = lines.length;

  const showAt = secList(params.times);
  const up = (i: number) => (showAt.length ? (showAt[i] ?? showAt[showAt.length - 1] ?? 0) : 0.2 + i * 0.3);
  const cutAt = secList(params.strikeTimes);
  const strikeAt = (i: number) =>
    cutAt.length ? (cutAt[i] ?? cutAt[cutAt.length - 1] ?? 0) : ((params.strikeAtMs ?? 1400) + i * (params.strikeStepMs ?? 1400)) / 1000;
  const bAt = params.bAt && params.bAt > 0 ? params.bAt : (n ? strikeAt(n - 1) : 0) + 0.62;

  const k = t - bAt; // 撞上之后
  const a = t - (bAt - APPROACH); // 起飞之后
  const gx = k >= 0 ? shake(k, 18, 5, 7) : 0;
  const gy = k >= 0 ? shake(k, 9, 9, 7) : 0;

  // 真相块的姿态
  let bx = 0;
  let skew = 0;
  let sx = 1;
  let sy = 1;
  let bBlur = 0;
  if (a >= 0 && k < 0) {
    const p = clamp01(a / APPROACH);
    bx = 1150 * (1 - p * p); // 越飞越快
    skew = -24 * (1 - p * 0.6);
    bBlur = (1 - p) * 10;
  } else if (k >= 0) {
    const q = Math.exp(-9 * k) * Math.cos(22 * k);
    sx = 1 - 0.2 * q;
    sy = 1 + 0.16 * q;
    bx = -22 * Math.exp(-8 * k) * Math.sin(18 * k);
    skew = 9 * Math.exp(-9 * k) * Math.cos(20 * k);
    if (k > 0.5) {
      const br = 1 + 0.012 * Math.sin(t * 2.3);
      sx *= br;
      sy *= br;
    }
  }
  const bImg = params.bImg?.trim();

  return (
    <div
      data-fx-role="group"
      className={`hud ${glassClass(params.glass)} fkn hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      <div className="fkn-stage" style={{ transform: `translate(${px(gx)}, ${px(gy)})` }}>
        <div className="fkn-stack">
          {lines.map((text, j) => {
            const e = t - up(j);
            if (e < 0) {
              return (
                <div key={j} className="fkn-line" style={{ visibility: "hidden" }}>
                  {text}
                </div>
              );
            }
            const land = spring(e, 9, 15);
            let x = (1 - land) * -140;
            let y = wobble(t, j) * 3;
            let rot = wobble(t * 0.7, j + 3) * 0.6;
            let op = clamp01(e / 0.12);
            let blur = 0;
            const st = t - strikeAt(j);
            const struck = st >= 0;
            if (struck) {
              const sg = spring(st, 6, 13);
              rot += (j % 2 ? 5 : -5) * sg;
              y += 12 * sg;
              x += Math.sin(t * 53 + j) * 1.2 + shake(st, 14, j, 11);
            }
            const kj = k - j * 0.035;
            if (kj >= 0) {
              x += -(900 + 260 * j) * kj;
              y += (-420 + 160 * j) * kj + 2400 * kj * kj;
              rot += -(70 + 40 * j) * kj;
              op *= 1 - clamp01((kj - 0.08) / 0.4);
              blur = Math.min(8, kj * 20);
            }
            if (op <= 0) {
              return (
                <div key={j} className="fkn-line" style={{ visibility: "hidden" }}>
                  {text}
                </div>
              );
            }
            const xPop = struck ? spring(st, 11, 20) : 0;
            return (
              <div
                key={j}
                data-fx-role="label"
                className={`fkn-line ${struck ? "is-struck" : ""}`}
                style={{
                  opacity: op,
                  transform: `translate(${px(x)}, ${px(y)}) rotate(${rot.toFixed(2)}deg) skewX(${((1 - land) * -16).toFixed(2)}deg)`,
                  filter: blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : undefined,
                }}
              >
                {text}
                {struck && (
                  <span
                    className="fkn-x"
                    style={{ opacity: clamp01(st / 0.06), transform: `rotate(${(Math.sin(t * 9 + j) * 6).toFixed(1)}deg) scale(${(0.3 + 0.7 * xPop).toFixed(3)})` }}
                  >
                    <VecIcon name="x" size={28} />
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {a >= 0 && (
          <div className="fkn-bwrap">
            <div
              data-fx-role="label"
              className="fkn-b"
              style={{
                transform: `translateX(${px(bx)}) skewX(${skew.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
                filter: bBlur > 0.3 ? `blur(${bBlur.toFixed(1)}px)` : undefined,
                textShadow: k > 0.3 ? `0 0 ${(20 + 12 * Math.sin(t * 2.3)).toFixed(1)}px color-mix(in srgb, var(--hud-acc) 45%, transparent)` : undefined,
              }}
            >
              {bImg ? <img className="fkn-b-img" src={bImg} alt={bText} style={{ width: params.bImgW ?? 460 }} /> : bText}
              {k >= 0.18 && (
                <svg className="fkn-swoosh" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden>
                  <path d="M2 14 Q 42 3 98 9" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - easeOut(clamp01((k - 0.18) / 0.4))} />
                </svg>
              )}
            </div>

            <div className="fkn-fx" aria-hidden>
              {/* 速度线:从右往左扫,撞上后很快散掉 */}
              {k < 0.35 &&
                Array.from({ length: STREAKS }, (_, m) => {
                  const p = clamp01((a - hash(m + 9) * 0.1) / (APPROACH + 0.15));
                  return (
                    <i
                      key={m}
                      className="fkn-streak"
                      style={{
                        top: `${(8 + hash(m) * 84).toFixed(1)}%`,
                        left: px(1300 * (1 - p) - 120),
                        width: 140 + hash(m + 5) * 260,
                        opacity: (1 - clamp01((a - APPROACH) / 0.35)) * 0.85,
                      }}
                    />
                  );
                })}
              {k >= 0 && k < 0.5 && (
                <i
                  className="fkn-ring"
                  style={{
                    width: 30 + 300 * easeOut(clamp01(k / 0.5)),
                    height: 30 + 300 * easeOut(clamp01(k / 0.5)),
                    opacity: 1 - clamp01(k / 0.5),
                    borderWidth: 1 + 5 * (1 - clamp01(k / 0.5)),
                  }}
                />
              )}
              {k >= 0 &&
                k < 0.7 &&
                Array.from({ length: BITS }, (_, m) => {
                  const th = Math.PI * (0.5 + hash(m + 3));
                  const v = 300 + hash(m + 17) * 700;
                  const size = 6 + hash(m + 29) * 10;
                  return (
                    <i
                      key={m}
                      className="fkn-bit"
                      style={{
                        width: size,
                        height: size,
                        opacity: 1 - k / 0.7,
                        background: m % 3 ? "var(--hud-acc)" : "var(--hud-ink)",
                        transform: `translate(${px(Math.cos(th) * v * k)}, ${px(Math.sin(th) * v * k + 1400 * k * k)}) rotate(${(hash(m) * 720 * k).toFixed(1)}deg)`,
                      }}
                    />
                  );
                })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** 醒目=垫底板 / 新动效·无底板时换成 FlipKnockPlate(逐帧动画版);其余情况原卡原样 */
function FlipKnock(props: EffectProps<FlipKnockParams>) {
  return useEmph() === "plate" ? <FlipKnockPlate {...props} /> : <FlipKnockClassic {...props} />;
}

/* ── 垫底板版「撞飞卡」:动作逐拍照搬隔离 Opus 一次性作品(flip-knock board.html)的 renderAt(t) ──
   深色小卡从左擦出、左侧强调色竖条长出 → 眉题、常识上浮 → 否定:强调色线划过,原句变灰缩小轻坠一下,
   「不对」章带回弹盖上 → 重锤:整卡预压,真相逐字从 2.4 倍带模糊砸下弹簧回位,同刻闪屏、整卡衰减抖动、
   冲击线朝下炸开(避开脸)、原句被挤小,卡片往下撑开 → 下划线扫出,光晕和字轻呼吸
   → 最后 0.5s:内容上提淡出、卡片收成一条线、再从右往左抽走。画面是 t 的纯函数,只用行内样式 / SVG 属性 */
const fkClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const fkProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : fkClamp((t - a) / (b - a), 0, 1)); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const fkOut3 = (x: number) => 1 - Math.pow(1 - x, 3);
const fkOut5 = (x: number) => 1 - Math.pow(1 - x, 5);
const fkIn3 = (x: number) => x * x * x;
const fkInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** 阻尼弹簧:0→1,带过冲(参考作品原式) */
const fkSpring = (x: number, z: number, w: number) => (x <= 0 ? 0 : 1 - Math.exp(-z * x) * Math.cos(w * x));
const fkLerp = (a: number, b: number, k: number) => a + (b - a) * k;

const FK_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const FK_EN = '"SF Pro Display", "Helvetica Neue", Arial, sans-serif';
/** 参考作品版面(卡宽 520,眉题 28 / 原句 64 / 分隔线 158 / 真相 182 / 下划线 312 / 撑开后高 352) */
const FK = { W: 520, padL: 38, padR: 38, ebTop: 28, oldTop: 64, oldFs: 54, oldGap: 14, ruleGap: 40, truthGap: 24, truthL: 34, truthFs: 112, underGap: 18, padB: 32, padB0: 58, tagFs: 22, tagGap: 22 };
const FK_EYEBROW = "你以为的"; // 眉题默认字(参数 eyebrow 可改,留空不显示)
const FK_TAG = "不对"; // 否定小章默认字(参数 tag 可改,留空不盖章)
// 冲击线:固定角度,只朝下方放射,不往脸的方向飞(右锚点镜像)
const FK_RAYS = [52, 66, 80, 94, 108, 122, 136, 150].map((a, i) => ({ a, len: 40 + ((i * 37) % 50), w: 3 + (i % 3) }));

/** 量字宽(em):浏览器里用 canvas 真量(导出同一个浏览器,逐帧确定),量不到时按 em 估 */
let fkCtx: CanvasRenderingContext2D | null | undefined;
function fkMeasure(s: string, weight: number, family: string) {
  if (fkCtx === undefined) fkCtx = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  if (fkCtx) {
    fkCtx.font = `${weight} 100px ${family}`;
    return fkCtx.measureText(s).width / 100;
  }
  return Array.from(s).reduce((w, c) => w + ((c.codePointAt(0) ?? 0) >= 0x2e80 ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : 0.56), 0);
}

type FkTok = { c: string; w: number; en: boolean; key: boolean };
const fkIsAl = (c: string) => /[A-Za-z0-9]/.test(c);
const FK_PUNCT = /[，,、。.;；:：!！?？)）」』》"”'’…]/;
const FK_SOFT = /[\s，,、。;；:：!！?？—–-]/;
const fkW = (ln: FkTok[]) => ln.reduce((w, x) => w + x.w, 0);
const fkTrim = (ln: FkTok[]) => {
  let a = 0;
  let b = ln.length;
  while (a < b && ln[a].c === " ") a++;
  while (b > a && ln[b - 1].c === " ") b--;
  return ln.slice(a, b);
};

/** 原句:英文/数字照参考作品换西文字体(500 字重、字距 0.01em),其余 PingFang 600 */
function fkOldToks(s: string): FkTok[] {
  return Array.from(s.trim()).map((c) => {
    const en = fkIsAl(c);
    return { c, en, key: false, w: en ? fkMeasure(c, 500, FK_EN) + 0.01 : fkMeasure(c, 600, FK_FONT) };
  });
}

/** 真相:*重点* 标了就点亮标的字;没标照参考作品点亮结尾两个汉字(「只做**选择**」),句子太长就不点 */
function fkTruthToks(s: string): FkTok[] {
  const raw = s.trim();
  const tok = (c: string, key: boolean): FkTok => ({ c, key, en: false, w: fkMeasure(c, 800, FK_FONT) });
  if (/\*[^*]+\*/.test(raw)) {
    const out: FkTok[] = [];
    raw.split(/(\*[^*]+\*)/).filter(Boolean).forEach((seg) => {
      const key = seg.length > 2 && seg.startsWith("*") && seg.endsWith("*");
      Array.from(key ? seg.slice(1, -1) : seg).forEach((c) => out.push(tok(c, key)));
    });
    return out;
  }
  const cs = Array.from(raw);
  let end = cs.length;
  while (end > 0 && /[，。、！？：；,.!?:;\s…]/.test(cs[end - 1])) end--;
  const hl = cs.length <= 8 && end >= 3 && cs.slice(end - 2, end).every((c) => /[一-鿿]/.test(c));
  return cs.map((c, i) => tok(c, hl && i >= end - 2 && i < end));
}

/**
 * 定字号和断行(通用规矩):单行原字号 → 单行微缩到 0.9 → 两行(自然断开)从原字号往下缩到下限 → 下限字号贪心折行兜底。
 * 断点:不拆英文单词/数字、行首不放标点、重点词尽量不拆;标点/空格后、重点词边上优先。
 */
function fkFit(toks: FkTok[], avail: number, base: number, min: number): { fs: number; lines: FkTok[][] } {
  const full = fkTrim(toks);
  const w1 = Math.max(fkW(full), 0.01);
  if (w1 * base <= avail || full.length < 2) return { fs: Math.max(min, Math.min(base, avail / w1)), lines: [full] };
  if (w1 * base * 0.9 <= avail) return { fs: avail / w1, lines: [full] };
  let best = -1;
  let bestC = Infinity;
  for (let i = 1; i < full.length; i++) {
    const a = full[i - 1];
    const b = full[i];
    if (fkIsAl(a.c) && fkIsAl(b.c)) continue;
    if (FK_PUNCT.test(b.c)) continue;
    const m = Math.max(fkW(fkTrim(full.slice(0, i))), fkW(fkTrim(full.slice(i))));
    const cost = m * (a.key && b.key ? 1.25 : 1) * (FK_SOFT.test(a.c) || b.c === " " ? 0.92 : 1) * (a.key !== b.key ? 0.9 : 1);
    if (cost < bestC) {
      bestC = cost;
      best = i;
    }
  }
  if (best > 0) {
    const two = [fkTrim(full.slice(0, best)), fkTrim(full.slice(best))];
    const fs = Math.min(base, avail / Math.max(fkW(two[0]), fkW(two[1]), 0.01));
    if (fs >= min) return { fs, lines: two };
  }
  // 兜底:下限字号两行还放不下,按宽度贪心折行(英文单词整个挪到下一行)
  const units: FkTok[][] = [];
  full.forEach((x, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && fkIsAl(full[i - 1].c) && fkIsAl(x.c)) last.push(x);
    else units.push([x]);
  });
  const lines: FkTok[][] = [];
  let cur: FkTok[] = [];
  units.forEach((u) => {
    if (cur.length && (fkW(cur) + fkW(u)) * min > avail && !FK_PUNCT.test(u[0].c)) {
      lines.push(fkTrim(cur));
      cur = u[0].c === " " ? [] : [...u];
    } else cur.push(...u);
  });
  if (cur.length) lines.push(fkTrim(cur));
  return { fs: min, lines: lines.filter((l) => l.length) };
}

/**
 * 卡片最大宽度(安全区):横版左锚右边缘 ≤ x700、右锚左边缘 ≥ x1220;居中类挂到脸下方,左右各留 48;
 * 竖版(1080 宽)不出画、左右各留 48。人脸线只按默认位置(offsetX=0)、默认大小(scale=1)算:手动拖开卡宽锁住只平移,拖开后只防出画。
 */
function fkMaxWidth(position: string, vertical: boolean, ox: number, s: number) {
  const stageW = vertical ? 1080 : 1920;
  if (position === "left") {
    const frame = (stageW - 48 - 120 - ox) / s;
    return vertical ? frame : Math.min(700 - 120, frame); // 人脸线按默认大小(scale=1)算:拉大就真的变大,只防出画
  }
  if (position === "right") {
    const frame = (stageW - 120 + ox - 48) / s; // 右锚从右边缘缩放(见 anchorFix):右缘固定,左缘 = 右缘 − W·s 不出画
    return vertical ? frame : Math.min(stageW - 120 - 1220, frame); // 人脸线按 scale=1 算
  }
  const frame = (stageW - 96 - 2 * Math.abs(ox)) / s;
  return vertical ? frame : Math.min(900, frame); // 900 = 挂脸下方的版宽,按 scale=1 算
}

/** 撞飞卡在 strike-flip 参数之外多两个可选小字(只有新动效用;原卡不读) */
export interface FlipKnockParams extends StrikeFlipParams {
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  /** 眉题(原句上方的小字);空 = 不显示 */
  eyebrow?: string;
  /** 否定时盖在原句后的小章;空 = 不盖章 */
  tag?: string;
}

function FlipKnockPlate({ params, playToken }: EffectProps<FlipKnockParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色卡身、阴影、细纹和卡内闪屏;竖条、划线、章、下划线、冲击线、光晕保留,灰字调亮
  const { position, aText, aText2, aText3, bText, accent } = params;
  const eyebrow = (params.eyebrow ?? FK_EYEBROW).trim();
  const tagText = (params.tag ?? FK_TAG).trim();
  const oldTop0 = eyebrow ? FK.oldTop : FK.ebTop + 12; // 没眉题:原句上移补位
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点(times/strikeTimes/bAt)秒数不动,动作本身按它加快
  const vertical = useStageRatio() === "v";
  const [imgRatio, setImgRatio] = useState(0);
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.orange;
  const accHex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? ACCENT_SWATCH.orange;
  const accN = parseInt(accHex.slice(1), 16);
  const accRgba = (a: number) => `rgba(${(accN >> 16) & 255},${(accN >> 8) & 255},${accN & 255},${a})`;

  // ---- 时刻:和原卡同一套(times / strikeTimes / bAt,空时退回老算法) ----
  const texts = [aText, aText2, aText3].filter((x): x is string => Boolean(x && x.trim()));
  const n = texts.length;
  const showAt = secList(params.times);
  const cutAt = secList(params.strikeTimes);
  const upAt = (i: number) => (showAt.length ? (showAt[i] ?? showAt[showAt.length - 1] ?? 0) : 0.2 + i * 0.3);
  const negAt = (i: number) =>
    cutAt.length ? (cutAt[i] ?? cutAt[cutAt.length - 1] ?? 0) : ((params.strikeAtMs ?? 1400) + i * (params.strikeStepMs ?? 1400)) / 1000;
  const T_HIT = params.bAt && params.bAt > 0 ? params.bAt : (n ? negAt(n - 1) : 0) + 0.62;
  const T_IN = n ? upAt(0) : Math.max(0, T_HIT - 0.45);
  // 有 __end 才退场:最后 0.5s 收走(参考作品 4.0–4.5);没有就一直停着
  const end = (params as { __end?: number }).__end;
  const T_END = typeof end === "number" ? Math.max(0.5, end - (params.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(T_END);
  const T_OUT = T_END - 0.5 / spd; // 退场加快后仍恰好在结束时刻退完
  const t = Math.max(0, Math.min(T_END, tRaw));
  // 以卡点 a 为起点、o1~o2 秒(1 倍速写)的进度;D = 卡点 a 之后的流逝秒数(按 1 倍速计),给弹簧/抖动用
  const P = (a: number, o1: number, o2: number) => fkProg(t, a + o1 / spd, a + o2 / spd);
  const D = (a: number, o = 0) => (t - a) * spd - o;

  // ---- 版面:宽度受安全区限制;太长先换行再缩字号 ----
  const sc = Number((params as { scale?: number }).scale) || 1;
  const ox = params.offsetX ?? 0;
  // 锁住版式(默认):版面按没拖动时的宽算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const limR = fkMaxWidth(position, vertical, ox, sc) / 1.035;
  const lim0 = fkMaxWidth(position, vertical, 0, sc) / 1.035;
  const maxW = Math.max(360, params.reflowOnDrag ? limR : lim0); // 重锤那一下整卡会放大 3.5%
  const tagW = tagText ? (fkMeasure(tagText, 600, FK_FONT) + 0.08 * Array.from(tagText).length) * FK.tagFs + 24 + 4 : 0;
  const tagGap = tagText ? FK.tagGap : 0;
  // 眉题单行:字距 0.32em,太宽先收字距再按卡宽截(卡身 overflow 裁掉)
  const ebNat = eyebrow ? fkMeasure(eyebrow, 500, FK_FONT) * 18 : 0;
  const ebLs = eyebrow ? Math.max(0.06, Math.min(0.32, (maxW - FK.padL - FK.padR - ebNat) / 18 / Array.from(eyebrow).length)) : 0.32;
  const ebW = ebNat + ebLs * 18 * Array.from(eyebrow).length;
  // 高度上限:横版整屏 / 脸下方那条带、竖版半让区;放不下先把字号整体往下压(不低于下限),最后才整卡缩小
  const right = position === "right";
  const center = position === "center" || position === "top" || position === "bottom";
  const below = center && !vertical;
  const rightOrigin = right && (params as { centerOnStage?: boolean }).centerOnStage !== true; // 右锚点从右边缘缩放;「换卡居中」交给 hud.css
  const anchorFix: CSSProperties = below
    ? ({ top: 712, bottom: "auto", ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 0" } as CSSProperties)
    : vertical && position === "bottom"
      ? ({ top: 96, bottom: "auto", ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 0" } as CSSProperties)
      : vertical
        ? // 竖版其余锚点改从上沿缩放:拉大只往下长,不顶出画面上沿(scale=1 时缩放原点不影响画面)
          ({ transformOrigin: `${position === "left" ? "0" : rightOrigin ? "100%" : "50%"} 0` } as CSSProperties)
        : rightOrigin
          ? ({ transformOrigin: "100% 50%" } as CSSProperties)
          : {};
  // 脸下方那条带(y712–1060)和竖版半让线(y≈700)是躲脸约束,按 scale=1 算;拉大后真的变大,
  // 脸下方那档放大放不下时整块上移(见 belowTop),只防出画(上沿留 48)
  const maxH = vertical ? Math.min(700 - 96 - 16, (1920 - 192) / sc) : below ? Math.min(1060 - 712, (1060 - 48) / sc) : (1080 - 80) / sc;
  const lineW = (ln: FkTok[], fs: number) => fkW(ln) * fs;
  const img = params.bImg?.trim() ?? "";
  const truthAvail = maxW - FK.truthL - FK.padR;
  const imgW = Math.min(params.bImgW ?? 460, truthAvail);
  const imgH = imgW * (imgRatio || 0.4);
  const layout = (kF: number) => {
    const oldAvail = maxW - FK.padL - FK.padR - tagGap - tagW;
    const oldFits = texts.map((s) => fkFit(fkOldToks(s), oldAvail, Math.max(30, FK.oldFs * kF), 30));
    const oldFs = Math.min(Math.max(30, FK.oldFs * kF), ...oldFits.map((f) => f.fs)); // 多句统一字号
    const oldLead = oldFs * 0.14;
    const itemH = oldFits.map((f) => f.lines.length * oldFs + (f.lines.length - 1) * oldLead);
    const itemTop: number[] = [];
    let yAcc = oldTop0;
    itemH.forEach((h) => {
      itemTop.push(yAcc);
      yAcc += h + FK.oldGap;
    });
    const oldBottom = n ? yAcc - FK.oldGap : 0;

    const tFit = img ? null : fkFit(fkTruthToks(bText ?? ""), truthAvail, Math.max(44, FK.truthFs * kF), 44);
    const tFs = tFit ? tFit.fs : FK.truthFs;
    const tLead = tFs * 0.06;
    const truthH = tFit ? tFit.lines.length * tFs + (tFit.lines.length - 1) * tLead : imgH;
    const ruleTop = oldBottom + FK.ruleGap;
    const truthTop = n ? ruleTop + FK.truthGap : 40;
    const underTop = truthTop + truthH + FK.underGap;
    const H1 = underTop + 8 + FK.padB;
    const oldNatW = Math.max(0, ...oldFits.flatMap((f) => f.lines.map((l) => lineW(l, oldFs))));
    const truthLineW = tFit ? tFit.lines.map((l) => lineW(l, tFs)) : [imgW];
    const W = Math.round(Math.min(maxW, Math.max(FK.W, FK.padL + oldNatW + tagGap + tagW + FK.padR, FK.padL + ebW + FK.padR, FK.truthL + Math.max(...truthLineW) + FK.padR)));
    return { oldFits, oldFs, oldLead, itemH, itemTop, oldBottom, tFit, tFs, tLead, truthH, ruleTop, truthTop, underTop, H1, truthLineW, W };
  };
  let lay = layout(1);
  for (let kF = 0.95; lay.H1 > maxH && kF >= 0.39; kF -= 0.05) lay = layout(kF);
  const { oldFits, oldFs, oldLead, itemH, itemTop, tFit, tFs, tLead, truthH, ruleTop, truthTop, underTop, H1, truthLineW, W } = lay;
  const fit = Math.min(1, maxH / H1, lockFit(params.reflowOnDrag, limR, lim0, W));
  // 放大后底边会出画:整块往上挪到底边贴 y1060(scale=1 时恒为 712,和改前一样)
  const belowTop = Math.round(Math.min(712, 1060 - H1 * fit * sc));
  const dir = right ? -1 : 1;
  const originX = right ? "100%" : center ? "50%" : "0";

  // ---- 卡片高度:先小卡(原句陆续冒出时跟着长),重锤时向下撑开 ----
  let oldNowH = oldTop0;
  texts.forEach((_, i) => {
    const g = i === 0 ? 1 : fkOut3(P(upAt(i), 0, 0.3));
    oldNowH += (itemH[i] + (i ? FK.oldGap : 0)) * g;
  });
  const H0 = n ? oldNowH + FK.padB0 : 96;
  const hitK = t >= T_HIT ? fkSpring(D(T_HIT), 9, 16) : 0;
  const oA = fin ? fkInOut(P(T_OUT, 0.1, 0.32)) : 0;
  const oB = fin ? fkIn3(P(T_OUT, 0.24, 0.48)) : 0;
  let cardH = fkLerp(H0, H1, fkClamp(hitK, 0, 1.08));
  if (fin && t >= T_OUT) cardH = fkLerp(cardH, 6, oA);

  // ---- 入场:卡从左侧擦出(右锚点镜像),竖条长出 ----
  const inK = fkOut5(P(T_IN, 0, 0.38));
  const clipR = fin && t >= T_OUT ? oB * 100 : (1 - inK) * 100;
  const barK = fkOut3(P(T_IN, 0, 0.3));
  const ebK = fkOut3(P(T_IN, 0.12, 0.4));

  // ---- 重锤:原句被挤小让位、预压 ----
  const squash = t >= T_HIT ? fkOut5(P(T_HIT, 0, 0.3)) : 0;
  const anticip = fkInOut(P(T_HIT, -0.16, 0)) * (1 - squash);
  const ruleK = fkOut5(P(T_HIT, 0.05, 0.45));
  const fl = D(T_HIT, 0.04) >= 0 ? Math.exp(-14 * D(T_HIT, 0.04)) * 0.85 : 0;
  // 下划线:砸完后从左扫出,随后缓慢呼吸
  const uK = fkOut5(P(T_HIT, 0.22, 0.62));
  const uBreath = D(T_HIT, 0.7) > 0 ? 0.5 + 0.5 * Math.sin(D(T_HIT, 0.7) * 2.6) : 0;
  const gK = t >= T_HIT ? Math.exp(-3.2 * D(T_HIT)) * 0.9 + 0.35 + 0.12 * Math.sin(D(T_HIT) * 2.6) : 0;
  // 退场第一拍:内容先上提淡出
  const cK = fin ? fkIn3(P(T_OUT, 0, 0.2)) : 0;
  // 冲击线
  const rK = P(T_HIT, 0.03, 0.42);
  const rS = Math.max(0.6, tFs / FK.truthFs);
  const CX = FK.truthL + truthLineW[0] * 0.4;
  const CY = truthTop + truthH * 0.6;
  // 整卡震动:预压 → 冲击 → 衰减抖动(确定性)
  const dt = D(T_HIT);
  let shX = 0;
  let shY = 0;
  let rs = 1;
  if (dt >= 0) {
    const env = Math.exp(-11 * dt);
    shX = env * (Math.sin(dt * 71) * 10 + Math.sin(dt * 113) * 4);
    shY = env * (Math.sin(dt * 89 + 1.3) * 7);
    rs = 1 + env * 0.035;
  } else if (dt > -0.16) {
    rs = 1 - fkInOut(P(T_HIT, -0.16, 0)) * 0.02;
  }
  const exitX = fin && t >= T_OUT ? -oB * 30 * dir : 0;

  // ---- 被否定的原句 ----
  const oldEls: ReactNode[] = texts.map((_, i) => {
    const ui = upAt(i);
    const ni = negAt(i);
    const oldIn = fkOut5(P(ui, 0.08, 0.42));
    const deflate = fkOut3(P(ni, 0.12, 0.6));
    // 被否定后的余波:轻微下坠一下
    const sag = D(ni, 0.12) > 0 ? Math.exp(-6 * D(ni, 0.12)) * Math.sin(14 * D(ni, 0.12)) * 3 : 0;
    const oldScale = fkLerp(1, 0.9, deflate) * fkLerp(1, 0.8, squash) * (1 - anticip * 0.03);
    const oldY = (1 - oldIn) * 18 + deflate * 4 + sag - squash * 6;
    const op = oldIn * fkLerp(1, bare ? 0.88 : 0.62, deflate) * fkLerp(1, bare ? 0.92 : 0.75, squash);
    const gTo = bare ? [212, 208, 204] : [150, 146, 142];
    const col = `rgb(${Math.round(fkLerp(244, gTo[0], deflate))},${Math.round(fkLerp(239, gTo[1], deflate))},${Math.round(fkLerp(234, gTo[2], deflate))})`;
    const tagK = D(ni, 0.18) >= 0 ? fkSpring(D(ni, 0.18), 8, 18) : 0;
    const lines = oldFits[i].lines;
    return (
      <div
        key={i}
        data-fx-role="label"
        style={{
          position: "absolute", left: FK.padL, top: itemTop[i], height: itemH[i], transformOrigin: "0 50%", whiteSpace: "nowrap",
          transform: `translate(${((1 - oldIn) * -10).toFixed(2)}px, ${oldY.toFixed(2)}px) scale(${oldScale.toFixed(4)})`,
          opacity: op, color: col, fontSize: oldFs, fontWeight: 600, lineHeight: 1,
        }}
      >
        {lines.map((ln, li) => {
          const sK = fkInOut(P(ni, li * 0.12, li * 0.12 + 0.22));
          const lw = lineW(ln, oldFs);
          const runs: { en: boolean; s: string }[] = [];
          ln.forEach((x) => {
            const last = runs[runs.length - 1];
            if (last && last.en === x.en) last.s += x.c;
            else runs.push({ en: x.en, s: x.c });
          });
          return (
            <div key={li} style={{ position: "relative", width: lw, height: oldFs, marginTop: li ? oldLead : 0 }}>
              {runs.map((r, ri) =>
                r.en ? (
                  <span key={ri} style={{ fontFamily: FK_EN, fontWeight: 500, letterSpacing: "0.01em", whiteSpace: "pre" }}>{r.s}</span>
                ) : (
                  <span key={ri} style={{ whiteSpace: "pre" }}>{r.s}</span>
                ),
              )}
              <div
                style={{
                  position: "absolute", left: -6, top: "50%", height: 6, marginTop: -1, borderRadius: 3, background: acc,
                  width: ((lw + 12) * sK).toFixed(2) + "px",
                }}
              />
              {li === lines.length - 1 && tagText && (
                <div
                  style={{
                    position: "absolute", left: lw + tagGap, top: "50%", fontSize: FK.tagFs, fontWeight: 600, color: acc, letterSpacing: "0.08em",
                    padding: "7px 12px 7px", border: `2px solid ${acc}`, borderRadius: 4, whiteSpace: "nowrap", lineHeight: 1, transformOrigin: "0 50%",
                    opacity: fkClamp(tagK * 1.6, 0, 1),
                    transform: `translateY(-50%) rotate(${fkLerp(-14, -4, fkClamp(tagK, 0, 1.2)).toFixed(2)}deg) scale(${fkLerp(1.8, 1, tagK).toFixed(4)})`,
                  }}
                >
                  {tagText}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  });

  // ---- 真相:逐字从 2.4 倍带模糊砸下,弹簧过冲回位,落地后整体呼吸 ----
  const charStyle = (gi: number): CSSProperties => {
    const st = T_HIT + (gi * 0.028) / spd;
    const k = t >= st ? fkSpring((t - st) * spd, 11, 22) : 0;
    const a = t >= st ? fkClamp(((t - st) * spd) / 0.05, 0, 1) : 0;
    const s = fkLerp(2.4, 1, k);
    const ty = fkLerp(-60, 0, k) * (tFs / FK.truthFs);
    const br = D(T_HIT, 0.8) > 0 ? 1 + 0.012 * Math.sin(D(T_HIT, 0.8) * 3.2 + gi * 0.6) : 1;
    const blur = t >= st ? Math.max(0, 6 * (1 - ((t - st) * spd) / 0.1)) : 0;
    return {
      display: "inline-block", transformOrigin: "50% 100%", whiteSpace: "pre", opacity: a,
      transform: `translateY(${ty.toFixed(2)}px) scale(${(s * br).toFixed(4)})`,
      filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : undefined,
    };
  };
  let gi = 0;
  const truthEl = tFit ? (
    tFit.lines.map((ln, li) => (
      <div key={li} style={{ height: tFs, marginTop: li ? tLead : 0, whiteSpace: "nowrap" }}>
        {ln.map((x, j) => (
          <span key={j} style={{ ...charStyle(gi++), color: x.key ? acc : undefined }}>
            {x.c}
          </span>
        ))}
      </div>
    ))
  ) : (
    <img
      src={img}
      alt={bText}
      onLoad={(e) => {
        const el = e.currentTarget;
        if (el.naturalWidth) setImgRatio(el.naturalHeight / el.naturalWidth);
      }}
      style={{ ...charStyle(0), display: "block", width: imgW }}
    />
  );

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: acc, ...offsetVars(params), ...anchorFix, ...(below ? { top: belowTop } : null), opacity: 1 }}
    >
      {/* 外框按撑开后的版面占位,锚点不随动画漂 */}
      <div style={{ position: "relative", width: W * fit, height: H1 * fit }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H1, transform: `scale(${fit.toFixed(4)})`, transformOrigin: "0 0" }}>
          <div
            data-fx-role="group"
            style={{
              position: "absolute", left: 0, top: 0, width: W, height: H1, transformOrigin: `${originX} 0`, fontFamily: FK_FONT,
              WebkitFontSmoothing: "antialiased", visibility: t >= T_IN && t < T_END ? "visible" : "hidden",
              transform: `translate(${(shX + exitX).toFixed(2)}px, ${shY.toFixed(2)}px) scale(${rs.toFixed(4)})`,
            }}
          >
            <svg width={W} height={H1} viewBox={`0 0 ${W} ${H1}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }} aria-hidden>
              {FK_RAYS.map((R, j) => {
                const ang = ((right ? 180 - R.a : R.a) * Math.PI) / 180;
                const r0 = (fkLerp(130, 250, fkOut3(rK)) + (j % 3) * 10) * rS;
                const r1 = r0 + R.len * (1 - rK) * rS;
                const ca = Math.cos(ang);
                const sa = Math.sin(ang);
                return (
                  <line
                    key={j}
                    x1={(CX + ca * r0).toFixed(2)} y1={(CY + sa * r0).toFixed(2)} x2={(CX + ca * r1).toFixed(2)} y2={(CY + sa * r1).toFixed(2)}
                    stroke={acc} strokeLinecap="round" strokeWidth={R.w} opacity={rK > 0 && rK < 1 ? 1 - rK : 0}
                  />
                );
              })}
            </svg>
            <div
              style={{
                position: "absolute", left: -40, top: truthTop - 62, width: W + 80, height: truthH + 148, pointerEvents: "none",
                background: `radial-gradient(ellipse at 30% 60%, ${accRgba(0.35)}, ${accRgba(0)} 65%)`,
                opacity: fkClamp(gK, 0, 1) * (1 - oA),
              }}
            />
            <div
              style={{
                position: "absolute", left: 0, top: 0, width: W, height: cardH, borderRadius: 6, overflow: "hidden",
                background: bare ? undefined : "linear-gradient(160deg, rgba(26,22,20,0.94) 0%, rgba(14,12,11,0.94) 100%)",
                boxShadow: bare ? undefined : "0 18px 50px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.06)",
                clipPath: right ? `inset(0 0 0 ${clipR.toFixed(2)}%)` : `inset(0 ${clipR.toFixed(2)}% 0 0)`,
              }}
            >
              {!bare && (
                <div style={{ position: "absolute", inset: 0, opacity: 0.5, background: "repeating-linear-gradient(90deg, rgba(255,255,255,0.018) 0 1px, transparent 1px 6px)" }} />
              )}
              {!bare && <div style={{ position: "absolute", inset: 0, background: acc, opacity: fl }} />}
              <div style={{ position: "absolute", left: 0, top: 0, width: 6, height: "100%", background: acc, transformOrigin: "50% 0", transform: `scaleY(${barK.toFixed(4)})` }} />
              <div
                style={{
                  position: "absolute", left: 0, top: 0, width: W, height: H1, opacity: 1 - cK, transform: `translateY(${(-14 * cK).toFixed(2)}px)`,
                  filter: bare ? BARE_SHADOW : undefined,
                }}
              >
                {n > 0 && eyebrow && (
                  <div
                    style={{
                      position: "absolute", left: FK.padL, top: FK.ebTop, fontSize: 18, letterSpacing: `${ebLs.toFixed(3)}em`, fontWeight: 500, whiteSpace: "nowrap",
                      color: bare ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.55)", opacity: ebK, transform: `translateX(${((1 - ebK) * -14).toFixed(2)}px)`,
                    }}
                  >
                    {eyebrow}
                  </div>
                )}
                {oldEls}
                {n > 0 && (
                  <div
                    style={{
                      position: "absolute", left: FK.padL, top: ruleTop, width: W - FK.padL - FK.padR, height: 1, transformOrigin: "0 50%",
                      background: bare ? "rgba(255,255,255,0.4)" : "rgba(255,255,255,0.14)", transform: `scaleX(${ruleK.toFixed(4)})`, opacity: t >= T_HIT ? 1 : 0,
                    }}
                  />
                )}
                <div
                  data-fx-role="label"
                  style={{ position: "absolute", left: FK.truthL, top: truthTop, fontSize: tFs, fontWeight: 800, color: "#FFFFFF", lineHeight: 1, letterSpacing: 0, transformOrigin: "0 100%" }}
                >
                  {truthEl}
                </div>
                <div
                  style={{
                    position: "absolute", left: FK.padL, top: underTop, height: 8, background: acc, transformOrigin: "0 50%",
                    width: ((W - FK.padL - FK.padR) * uK).toFixed(2) + "px", opacity: fkLerp(1, 0.7, uBreath * uK),
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export const flipKnockDef: EffectDef<FlipKnockParams> = {
  id: "flip-knock",
  vTier: "half",

  name: "FlipKnock",
  description: "撞飞卡 · 常识被否定后泄气耷拉,真相拖着速度线从右侧撞进来把它们撞飞(和 strike-flip 同参数,改 kind 可互换)",
  tags: ["对撞并置", "聚散飞行"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    aText: "旧认知 = 理所当然",
    aText2: "",
    aText3: "",
    bText: "真相撞进来",
    bImg: "",
    bImgW: 460,
    strikeAtMs: 1400,
    strikeStepMs: 1400,
    times: "",
    strikeTimes: "",
    bAt: 0,
    accent: "blue",
    eyebrow: FK_EYEBROW,
    tag: FK_TAG,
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
        { label: "居中", value: "center" },
        { label: "顶部", value: "top" },
        { label: "底部", value: "bottom" },
        { label: "左列(左对齐)", value: "left" },
        { label: "右列(右对齐)", value: "right" },
      ],
    },
    { key: "aText", label: "被撞飞的话 1(常识)", type: "text" },
    { key: "aText2", label: "被撞飞的话 2(可空)", type: "text" },
    { key: "aText3", label: "被撞飞的话 3(可空)", type: "text" },
    { key: "bText", label: "撞进来的真相", type: "text" },
    { key: "bImg", label: "真相放图(如自家 logo;填了就用图)", type: "text" },
    { key: "bImgW", label: "图宽", type: "range", min: 160, max: 1200, step: 20, unit: "px" },
    { key: "times", label: "每句出现秒(| 分隔,踩台词开口;空 = 依次冒出)", type: "text" },
    { key: "strikeTimes", label: "每句泄气打 ✗ 的秒(| 分隔;空 = 按下面两个均匀推)", type: "text" },
    { key: "bAt", label: "撞上的秒(0 = 最后一句打 ✗ 0.62s 后)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "strikeAtMs", label: "第 1 句何时打 ✗(没填 strikeTimes 时用)", type: "range", min: 600, max: 8000, step: 100, unit: "ms" },
    { key: "strikeStepMs", label: "逐句打 ✗ 间隔(没填 strikeTimes 时用)", type: "range", min: 400, max: 4000, step: 100, unit: "ms" },
    { key: "accent", label: "真相颜色", type: "select", options: ACCENT_OPTIONS },
    { key: "eyebrow", label: "眉题小字(醒目精修版用;空 = 不显示)", type: "text" },
    { key: "tag", label: "否定小章(醒目精修版用;空 = 不盖章)", type: "text" },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: FlipKnock,
};

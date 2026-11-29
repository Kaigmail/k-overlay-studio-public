import type { ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import {
  ACCENT_OPTIONS,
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

export interface TierGateParams {
  theme: "dark" | "light";
  position: "left" | "right" | "center";
  /** 眉题(英文等宽) */
  kicker: string;
  /** 眉题中文小注 */
  kickerZh: string;
  /** 档位表,一行一档:阈值|中文标签|图标名(可空) */
  tiers: string;
  /** 每档点亮秒(| 分隔,相对卡片 start,踩台词开口) */
  times: string;
  /** 达到第几档(1 起;0 = 一档都没到) */
  hit: number;
  /** 左侧当前值大字(可空) */
  value: string;
  /** 大字下的小注 */
  valueLabel: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
  __t?: number;
  __start?: number;
}

/**
 * 阈值梯队卡:一列「>阈值 · 中文标签」的达标等级,逐档点亮,
 * 命中的那一档整条上强调色并弹一下 —— 观众一眼看出「现在站在哪一档」。
 * 比只报一个百分数清楚:数字有了坐标系才有意义。
 */
function TierGateBase({ params, playToken }: EffectProps<TierGateParams>) {
  const { position, kicker, kickerZh, tiers, times, hit, value, valueLabel, accent } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params, playToken);

  const rows = (tiers ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((line) => {
      const [gate = "", zh = "", icon = ""] = line.split("|").map((s) => s.trim());
      return { gate, zh, icon };
    });

  const at = (times ?? "")
    .split("|")
    .map((s) => Number(s.trim()))
    .filter((v) => Number.isFinite(v));

  const shownAt = (i: number) => (at.length ? (at[i] ?? at[at.length - 1] ?? 0) : i * 0.9);
  // hit 填得比档位条数还大时钳到最后一条 —— 只写一条档位、hit 却填 2 的情况很常见,
  // 钳不住的话那唯一一条永远不算命中,整条会一直挂在"未达标"的浅色上
  const hitRaw = Math.round(hit ?? 0);
  const hitIdx = hitRaw > rows.length ? rows.length - 1 : hitRaw - 1;
  /* 进场进度直接由 elapsed 算,不交给 CSS transition ——
     transition 的触发相位不受虚拟时钟控制,导出会逐帧错位(见 verify-effect 的确定性检查) */
  const reveal = (t0: number, dur = 0.42) => {
    const p = Math.max(0, Math.min(1, (elapsed - t0) / dur));
    return 1 - Math.pow(1 - p, 3);
  };

  return (
    <div
      data-fx-role="group" className={`hud ${glassClass(params.glass)} tgt hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      /* 进场靠 elapsed 直算,is-in 只保留给外层通用样式 */
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      {(kicker || kickerZh) && (
        <div className="tgt-head" style={{ opacity: reveal(0, 0.4) }}>
          {kicker && <span className="tgt-kick">{kicker}</span>}
          {kickerZh && <span className="tgt-kick-zh">{kickerZh}</span>}
        </div>
      )}

      <div className="tgt-body">
        {value && (
          <div
            data-fx-role="reading" className="tgt-val"
            style={{
              opacity: reveal(shownAt(0), 0.4),
              transform: `scale(${0.8 + 0.2 * reveal(shownAt(0), 0.52)})`,
            }}
          >
            <b>{value}</b>
            {valueLabel && <i>{valueLabel}</i>}
          </div>
        )}
        <div className="tgt-rows">
          {rows.map((r, i) => {
            const e = reveal(shownAt(i), 0.42);
            const isHit = i === hitIdx;
            return (
              <div
                key={i}
                className={`tgt-row ${isHit ? "is-hit" : ""}`}
                style={{
                  opacity: e * (isHit ? 1 : 0.82),
                  transform: `translateX(${(1 - e) * -24}px)`,
                }}
              >
                <span data-fx-role="bar" className="tgt-bar" />
                <span className="tgt-gate">{r.gate}</span>
                <span data-fx-role="label" className="tgt-zh">{r.zh}</span>
                {r.icon && (
                  <span className="tgt-ico">
                    {hasVecIcon(r.icon) ? <VecIcon name={r.icon} size={22} /> : <b>{r.icon}</b>}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ══════════ 醒目 · 垫底板:动法逐拍照搬隔离 Opus 的一次性作品(阈值档位) ══════════ */

const tgClamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const tgProg = (t: number, a: number, d: number) => tgClamp((t - a) / d);
const tgOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const tgOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const tgInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** 欠阻尼弹簧,x∈[0,1] → 带过冲到 1 */
const tgSpring = (x: number, k = 1) =>
  x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(x * Math.PI * 2.4 * k);
/** 脉冲包络:t0 起,dur 内先冲后衰 */
const tgPulse = (t: number, t0: number, dur: number) => {
  const x = (t - t0) / dur;
  if (x < 0 || x > 1) return 0;
  return Math.sin(Math.PI * Math.pow(x, 0.55)) * (1 - x * 0.3);
};

const TG_NUM = '"SF Pro Display", "Helvetica Neue", "PingFang SC", sans-serif';
const TG_CN = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const TG_MONO = '"SF Mono", "Menlo", "PingFang SC", monospace';
const TG_INK = "#1B120C";
/** 参考作品卡宽;安全区放不下才收窄 */
const TG_W = 620;

/* ── 排版估宽(只用来决定断行/缩字号) ── */
const tgIsCn = (ch: string) => /[\u2E80-\uFFFF]/.test(ch);
/** 粗体数字字体每字占几个 em */
const tgNumGlyph = (ch: string) =>
  tgIsCn(ch) ? 1 : /[0-9]/.test(ch) ? 0.6 : ch === "%" ? 0.88 : ch === " " ? 0.28
    : /[A-Z]/.test(ch) ? 0.7 : /[a-z]/.test(ch) ? 0.56 : 0.5;
const tgMonoGlyph = (ch: string) => (tgIsCn(ch) ? 1 : 0.6);
const tgTextW = (s: string, fs: number, ls: number, g: (c: string) => number) =>
  Array.from(s).reduce((w, ch) => w + (g(ch) + ls) * fs, 0);
const TG_NO_HEAD = /[，。、！？：；,.!?:;%)）」』”’]/;
/** 一分为二:不拆英文单词/数字、行首不放标点,有空格优先在空格断,尽量靠中点 */
function tgSplit2(s: string, g: (c: string) => number): [string, string] | null {
  const cs = Array.from(s);
  if (cs.length < 2) return null;
  const total = cs.reduce((w, ch) => w + g(ch), 0);
  let acc = 0;
  let best = -1;
  let bestScore = Infinity;
  for (let k = 1; k < cs.length; k++) {
    acc += g(cs[k - 1]);
    const a = cs[k - 1];
    const b = cs[k];
    if (/[A-Za-z0-9]/.test(a) && /[A-Za-z0-9.%-]/.test(b)) continue;
    if (TG_NO_HEAD.test(b)) continue;
    const score = Math.abs(acc - total / 2) - (b === " " || a === " " ? total * 0.15 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = k;
    }
  }
  if (best < 0) return null;
  const l = cs.slice(0, best).join("").trim();
  const r = cs.slice(best).join("").trim();
  return l && r ? [l, r] : null;
}
/** 两行在下限字号还放不下时的兜底:按宽度贪心折行 */
function tgGreedy(s: string, fs: number, ls: number, maxW: number, g: (c: string) => number): string[] {
  const lines: string[] = [];
  let cur = "";
  Array.from(s).forEach((ch) => {
    if (cur && tgTextW(cur + ch, fs, ls, g) > maxW) {
      lines.push(cur.trim());
      cur = ch === " " ? "" : ch;
    } else cur += ch;
  });
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}
/** 单行原字号 → 单行微缩到 oneMin → 两行(从原字号往下缩到 min) → 下限字号贪心折行 */
function tgFit(s: string, maxW: number, base: number, oneMin: number, min: number, ls: number, g: (c: string) => number) {
  for (let fs = base; fs >= oneMin; fs--) if (tgTextW(s, fs, ls, g) <= maxW) return { fs, lines: [s] };
  const two = tgSplit2(s, g);
  if (two) {
    for (let fs = base; fs >= min; fs--)
      if (Math.max(tgTextW(two[0], fs, ls, g), tgTextW(two[1], fs, ls, g)) <= maxW) return { fs, lines: two };
  }
  return { fs: min, lines: tgGreedy(s, min, ls, maxW, g) };
}

/**
 * 卡宽上限(安全区):横版左锚右缘 ≤ x700、右锚左缘 ≥ x1220;竖版左右各留 48。
 * 左锚从左边缩放(hud.css),右锚从右边缩放(根元素行内 transformOrigin),把 scale/offsetX 一起算进去。
 * 横版人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:拉大就真变大,拖开卡宽锁住只平移;
 * 出画(离边 48)按真实 scale / offsetX 算。
 */
function tgMaxWidth(position: string, vertical: boolean, ox: number, s: number) {
  const stageW = vertical ? 1080 : 1920;
  const fx = vertical ? ox : 0;
  const fs = vertical ? s : 1; // 人脸线按默认大小算
  if (position === "left") return Math.min(((vertical ? stageW - 48 : 700) - 120 - fx) / fs, (stageW - 48 - 120 - ox) / s);
  // 右锚点:右缘固定 = SW−120+ox,左缘 = 右缘 − W·s(放大只往左长)
  if (position === "right") return Math.min((stageW - 120 + fx - (vertical ? 48 : 1220)) / fs, (stageW - 120 + ox - 48) / s);
  return (stageW - 96 - 2 * Math.abs(ox)) / s;
}

/** 参考作品的趋势图标:折线逐段描出,箭头最后弹出 */
function TgTrend({ w, h, color, draw, head, down }: { w: number; h: number; color: string; draw: number; head: number; down?: boolean }) {
  const LL = 81.1; // 折线 4,42 → 24,24 → 38,33 → 66,8 的总长
  const HL = 32; // 箭头 50,8 → 66,8 → 66,24
  return (
    <svg
      viewBox="0 0 74 50" width={w} height={h} fill="none" stroke={color} strokeWidth={5}
      strokeLinecap="round" strokeLinejoin="round" style={{ display: "block", transform: down ? "scaleY(-1)" : undefined }}
    >
      <polyline points="4,42 24,24 38,33 66,8" strokeDasharray={LL} strokeDashoffset={(LL * (1 - draw)).toFixed(2)} />
      <path d="M50,8 L66,8 L66,24" strokeDasharray={HL} strokeDashoffset={(HL * (1 - tgClamp(head))).toFixed(2)} />
    </svg>
  );
}

function TierGatePlate({ params, playToken }: EffectProps<TierGateParams>) {
  const bare = usePlateBare(); // 新动效·无底板:不画深色底板,脊线/档位描边槽/命中色块都保留,灰字提亮
  const { position, kicker, kickerZh, tiers, times, hit, value, valueLabel, accent } = params;
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点(times/pulse)秒数不动,动作本身按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";

  const end = (params as { __end?: number }).__end;
  // 有 __end 才退场:最后 0.5s 各元素错峰淡出上移、底板向左收拢(参考作品 5.5s 起、5.98s 收完)
  const dur = typeof end === "number" ? Math.max(0, end - (params.__start ?? 0)) : Infinity;
  const t = Math.min(tRaw, dur);
  const OUT = dur - 0.5 / spd; // 退场加快后仍恰好在结束时刻退完
  const Pg = (a: number, o: number, d: number) => tgProg(t, a + o / spd, d / spd); // 卡点 a 之后 o 秒起、d 秒做完(1 倍速写)
  const ex = (delay: number) => {
    if (!Number.isFinite(OUT)) return 0;
    const x = tgProg(t, OUT + delay / spd, 0.32 / spd);
    return x * x;
  };

  // ── 内容(和原卡同一套解析) ──
  const rows = (tiers ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((line) => {
      const [gate = "", zh = "", icon = ""] = line.split("|").map((s) => s.trim());
      return { gate, zh, icon };
    });
  const at = (times ?? "").split("|").map((s) => Number(s.trim())).filter((v) => Number.isFinite(v));
  const shownAt = (i: number) => (at.length ? (at[i] ?? at[at.length - 1] ?? 0) : i * 0.9);
  const hitRaw = Math.round(hit ?? 0);
  const hitIdx = hitRaw > rows.length ? rows.length - 1 : hitRaw - 1;
  // 强调脉冲:times 比档位多写的那一个秒数(参考作品 2.85s 那一下「再确认」);没写就不脉冲
  const pulseAt = hitIdx >= 0 && at.length > rows.length ? at[rows.length] : NaN;
  const T0 = shownAt(0); // 大数字和第一档同拍出现(参考作品都是 0.15s)

  // ── 卡宽(安全区) ──
  const extra = params as { scale?: number; __scale?: number };
  const cardScale = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const W = Math.round(tgClamp(tgMaxWidth(position, vertical, params.offsetX ?? 0, cardScale) * 0.98, 380, TG_W));

  // ── 眉题:英文等宽小字 + 主色描边胶囊;放不下先换行再缩,不小于 18px ──
  const eyeAvail = W - 44 - 32;
  const pillW = kickerZh ? tgTextW(kickerZh, 20, 0, (c) => (tgIsCn(c) ? 1 : 0.58)) + 24 : 0;
  let kFit = { fs: 22, lines: kicker ? [kicker] : [] };
  let pillInline = true;
  if (kicker) {
    const sameRow = eyeAvail - (kickerZh ? pillW + 16 : 0);
    if (tgTextW(kicker, 18, 0.22, tgMonoGlyph) <= sameRow) {
      kFit = tgFit(kicker, sameRow, 22, 18, 18, 0.22, tgMonoGlyph);
    } else {
      kFit = tgFit(kicker, eyeAvail, 22, 18, 18, 0.22, tgMonoGlyph);
      pillInline = !kickerZh;
    }
  }
  const kLineH = kFit.fs * 1.3;
  const hasEye = Boolean(kicker || kickerZh);
  const eyeH = !hasEye ? 0
    : pillInline ? Math.max(kFit.lines.length * kLineH, kickerZh ? 32 : 0)
    : kFit.lines.length * kLineH + 10 + 32;

  // ── 大数字:末尾 1-2 个汉字当单位缩小降级(「2~3 条」→「2~3」+「条」);只缩不折,太长才两行 ──
  const vm = /^(.*?[^\s\u2E80-\uFFFF].*?)\s*([\u2E80-\uFFFF]{1,2})$/.exec((value ?? "").trim());
  const numStr = vm ? vm[1].trim() : (value ?? "").trim();
  const unit = vm ? vm[2] : "";
  const bigAvail = W - 80;
  const unitFsOf = (fs: number) => Math.max(30, Math.round(fs * 0.4));
  const unitW = (fs: number) => (unit ? (14 * fs) / 136 + tgTextW(unit, unitFsOf(fs), 0, tgNumGlyph) : 0);
  let big = { fs: 44, lines: [numStr] };
  if (numStr) {
    let done = false;
    for (let fs = 136; fs >= 72 && !done; fs--)
      if (tgTextW(numStr, fs, -0.02, tgNumGlyph) + unitW(fs) <= bigAvail) {
        big = { fs, lines: [numStr] };
        done = true;
      }
    if (!done) {
      const f = tgFit(numStr, bigAvail - unitW(72), 72, 72, 44, -0.02, tgNumGlyph);
      big = f;
    }
  }
  const bigLineH = big.fs * 1.1;
  const bigTop = hasEye ? 38 + eyeH + 14 : 44;
  const bigH = numStr ? big.lines.length * bigLineH : 0;
  const lab = valueLabel && numStr ? tgFit(valueLabel, W - 88, 22, 20, 18, 0, (c) => (tgIsCn(c) ? 1 : 0.56)) : null;
  const labTop = bigTop + bigH + 2;
  const labH = lab ? lab.lines.length * lab.fs * 1.3 : 0;
  const ruleTop = numStr ? labTop + labH + 14 : hasEye ? 38 + eyeH + 20 : 30;

  // ── 档位行:命中那档 96 高、其余 80 高;先整行一起微缩,再让中文标签换行,最后再缩 ──
  const RW = W - 64;
  const rowsL = rows.map((r, i) => {
    const isHit = i === hitIdx;
    const gm = /^([>≥<≤]=?)\s*(.*)$/.exec(r.gate);
    const pre = gm ? gm[1] : "";
    const main = gm ? gm[2] : r.gate;
    const baseH = isHit ? 96 : 80;
    const pctBase = isHit ? 50 : 42;
    const tagBase = isHit ? 34 : 30;
    const iw = isHit ? 74 : 60;
    const ih = isHit ? 50 : 40;
    const avail = RW - 48 - (r.icon ? iw + 16 : 0);
    const pctW = (fs: number) => (pre ? tgTextW(pre, fs, 0, tgNumGlyph) + 6 : 0) + tgTextW(main, fs, -0.01, tgNumGlyph);
    const tagW = (fs: number) => (r.zh ? 22 + tgTextW(r.zh, fs, 0, (c) => (tgIsCn(c) ? 1 : 0.56)) : 0);
    let pctFs = pctBase;
    let tag = { fs: tagBase, lines: r.zh ? [r.zh] : [] };
    let ok = false;
    for (let k = 1; k >= 0.72 && !ok; k -= 0.02) {
      const pf = Math.round(pctBase * k);
      const tf = Math.max(30, Math.round(tagBase * k));
      if (pctW(pf) + tagW(tf) <= avail) {
        pctFs = pf;
        tag = { fs: tf, lines: r.zh ? [r.zh] : [] };
        ok = true;
      }
    }
    // 同一行放不下:先试中文标签两行;还不行就把标签挪到阈值下面整行排(最多两行),都不行再缩
    let stack = false;
    if (!ok) {
      pctFs = Math.round(pctBase * 0.72);
      while (pctFs > 30 && pctW(pctFs) > avail) pctFs--;
      const tagFs0 = Math.max(30, Math.round(tagBase * 0.72));
      const side = r.zh ? tgFit(r.zh, avail - pctW(pctFs) - 22, tagFs0, tagFs0, 30, 0, (c) => (tgIsCn(c) ? 1 : 0.56)) : tag;
      if (!r.zh || (side.lines.length <= 2 && avail - pctW(pctFs) - 22 >= 2 * side.fs)) tag = side;
      else {
        stack = true;
        tag = tgFit(r.zh, avail, tagFs0, tagFs0, 30, 0, (c) => (tgIsCn(c) ? 1 : 0.56));
      }
    }
    const h = stack
      ? Math.max(baseH, pctFs + 10 + tag.lines.length * tag.fs * 1.15 + 32)
      : Math.max(baseH, tag.lines.length * tag.fs * 1.15 + 36);
    return { ...r, isHit, pre, main, h, pctFs, tag, iw, ih, stack };
  });
  const rowsTop = ruleTop + 22;
  const rowTop: number[] = [];
  rowsL.reduce((y, r) => (rowTop.push(y), y + r.h + 14), rowsTop);
  const H = rows.length ? rowTop[rows.length - 1] + rowsL[rows.length - 1].h + 32 : ruleTop + 32;

  // 纵向不出画:按锚点算出卡的上下沿(含 scale、offsetY),顶出画面就整体往下挪,底下出画就往上挪(上沿优先)
  const stageH = vertical ? 1920 : 1080;
  const vHalf = vertical && (params as { vTier?: string }).vTier === "half"; // 竖版 half 档从顶部 96 挂
  const oy = params.offsetY ?? 0;
  const midY = vHalf ? 96 + H / 2 + oy : stageH / 2 + oy;
  const topY = midY - (H * cardScale) / 2;
  const botY = midY + (H * cardScale) / 2;
  // 整张比画面还高(档位很多 + scale 大)才整体缩到放得下,从上沿缩
  const fitK = Math.min(1, (stageH - 48) / (H * cardScale));
  let shiftY = 0;
  if (fitK < 1) shiftY = 24 - topY;
  else {
    if (botY > stageH - 24) shiftY = stageH - 24 - botY;
    if (topY + shiftY < 24) shiftY = 24 - topY;
  }
  shiftY /= cardScale;

  // ── 逐帧状态 ──
  const breath = Math.sin(t * spd * 1.6) * 0.5 + 0.5;
  const pIn = tgOutExpo(Pg(0, 0, 0.55));
  const pOut = ex(0.12);
  const sp = tgOutCubic(Pg(0, 0.05, 0.5));
  const cnP = tgSpring(Pg(0, 0.25, 0.6));
  const kChars = kFit.lines.map((l) => Array.from(l));
  const kStep = 0.018;
  let kIdx = 0;
  const numChars = big.lines.map((l) => Array.from(l));
  const nNum = numChars.reduce((a, l) => a + l.length, 0);
  const nStep = nNum > 1 ? Math.min(0.07, 0.5 / (nNum - 1)) : 0.07;
  let nIdx = 0;
  const uP = tgSpring(Pg(T0, 0.21, 0.7));
  const rl = tgOutExpo(Pg(T0, 0.05, 0.7));

  const renderIcon = (icon: string, color: string, iw: number, ih: number, draw: number, head: number) => {
    const name = icon.trim().toLowerCase();
    if (name === "trend-up" || name === "trend-down")
      return <TgTrend w={iw} h={ih} color={color} draw={draw} head={head} down={name === "trend-down"} />;
    const inner: ReactNode = hasVecIcon(icon) ? <VecIcon name={icon} size={ih} /> : <b style={{ font: `700 ${Math.round(ih * 0.8)}px/1 ${TG_CN}` }}>{icon}</b>;
    return (
      <span
        style={{
          display: "inline-flex", alignItems: "center", justifyContent: "center", width: iw, height: ih, color,
          clipPath: `inset(0 ${((1 - draw) * 100).toFixed(2)}% 0 0)`,
          transform: `scale(${(0.7 + 0.3 * head).toFixed(4)})`,
        }}
      >
        {inner}
      </span>
    );
  };

  return (
    <div
      className={`hud tgtx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的错峰淡出负责,不叠两层
      // 右锚点从右边缘缩放(纵向保持中心),拉大往左长;换卡居中时交给 hud.css 的中心缩放
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, transformOrigin: position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? "right center" : undefined }}
    >
      <div data-fx-role="group" style={{ position: "relative", width: W, height: H, color: "#fff", transformOrigin: "0 0", transform: shiftY || fitK < 1 ? `translateY(${shiftY.toFixed(1)}px) scale(${fitK.toFixed(4)})` : undefined, filter: bare ? BARE_SHADOW : undefined }}>
        {/* 底板:从左侧拉开,极轻呼吸靠下面的辉光 */}
        <div
          style={{
            position: "absolute", inset: 0, borderRadius: 22, display: bare ? "none" : undefined,
            background: "linear-gradient(160deg, rgba(30,22,17,0.82), rgba(18,13,10,0.76))",
            boxShadow: "0 24px 60px rgba(0,0,0,0.28), inset 0 0 0 1px rgba(255,255,255,0.08)",
            opacity: pIn * (1 - pOut),
            transformOrigin: "0 50%",
            transform: `scaleX(${(0.6 + 0.4 * pIn - 0.25 * pOut).toFixed(4)})`,
          }}
        />
        {/* 主色脊线贯穿左侧 */}
        <div
          style={{
            position: "absolute", left: 0, top: 30, width: 5, height: H - 60, borderRadius: "0 4px 4px 0",
            background: "var(--hud-acc)", transformOrigin: "50% 0",
            opacity: 1 - ex(0.14), transform: `scaleY(${(sp * (1 - ex(0.14))).toFixed(4)})`,
          }}
        />

        {/* 眉题:英文逐字从下浮起;中文小注胶囊弹簧放大 */}
        {hasEye && (
          <div style={{ position: "absolute", left: 44, top: 38, width: W - 76 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: pillInline ? "nowrap" : "wrap" }}>
              {kChars.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  {kChars.map((line, li) => (
                    <div
                      key={li}
                      style={{
                        font: `600 ${kFit.fs}px/1 ${TG_MONO}`, letterSpacing: "0.22em", color: bare ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.62)",
                        whiteSpace: "nowrap", height: kLineH, display: "flex", alignItems: "center",
                      }}
                    >
                      {line.map((c, ci) => {
                        const i = kIdx++;
                        const p = tgOutCubic(Pg(0, 0.02 + i * kStep, 0.35));
                        const e = ex(0);
                        return (
                          <span key={ci} style={{ display: "inline-block", opacity: p * (1 - e), transform: `translateY(${((1 - p) * 14 - e * 10).toFixed(2)}px)` }}>
                            {c === " " ? "\u00a0" : c}
                          </span>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
              {kickerZh && (
                <div
                  style={{
                    font: `600 20px/1 ${TG_CN}`, color: "var(--hud-acc)", padding: "6px 12px", borderRadius: 999,
                    boxShadow: "inset 0 0 0 1.5px color-mix(in srgb, var(--hud-acc) 70%, transparent)", whiteSpace: "nowrap",
                    marginTop: pillInline ? 0 : 10, flexBasis: pillInline ? undefined : "auto",
                    opacity: Pg(0, 0.25, 0.2) * (1 - ex(0.02)),
                    transform: `scale(${(0.6 + 0.4 * cnP).toFixed(4)}) translateX(${(-ex(0.02) * 20).toFixed(2)}px)`,
                    transformOrigin: pillInline ? "50% 50%" : "0 50%",
                  }}
                >
                  {kickerZh}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 大数字:逐字弹簧弹起,停留时微漂浮;单位缩小降级 */}
        {numStr && (
          <div style={{ position: "absolute", left: 40, top: bigTop }}>
            {numChars.map((line, li) => {
              const last = li === numChars.length - 1;
              return (
                <div key={li} style={{ height: bigLineH, display: "flex", alignItems: "baseline" }}>
                  <div style={{ font: `800 ${big.fs}px/1.1 ${TG_NUM}`, letterSpacing: "-0.02em", display: "flex", whiteSpace: "pre" }}>
                    {line.map((c, ci) => {
                      const i = nIdx++;
                      const a = T0 + (i * nStep) / spd;
                      const s = tgSpring(tgProg(t, a, 0.75 / spd));
                      const o = tgProg(t, a, 0.12 / spd);
                      const e = ex(Math.min(0.04 + i * 0.02, 0.12));
                      const drift = Math.sin(t * spd * 1.3 + i * 0.9) * 1.6 * Pg(T0, 1.05, 0.8);
                      const sym = !/[0-9A-Za-z\u2E80-\uFFFF]/.test(c);
                      return (
                        <span
                          key={ci}
                          style={{
                            display: "inline-block", opacity: o * (1 - e),
                            transform: `translateY(${((1 - s) * 70 + drift - e * 16).toFixed(2)}px) scale(${(0.9 + 0.1 * s).toFixed(4)})`,
                            color: sym ? `rgba(255,255,255,${(0.55 + 0.45 * Pg(T0, 0.25, 0.4)).toFixed(3)})` : undefined,
                          }}
                        >
                          {c}
                        </span>
                      );
                    })}
                  </div>
                  {last && unit && (
                    <div
                      style={{
                        font: `700 ${unitFsOf(big.fs)}px/1 ${TG_CN}`, marginLeft: (14 * big.fs) / 136, display: "inline-block",
                        opacity: Pg(T0, 0.21, 0.15) * (1 - ex(0.1)),
                        transform: `translateY(${((1 - uP) * 40 - ex(0.1) * 16).toFixed(2)}px)`,
                      }}
                    >
                      {unit}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {lab && (
          <div
            style={{
              position: "absolute", left: 44, top: labTop, width: W - 88, font: `600 ${lab.fs}px/1.3 ${TG_CN}`,
              color: bare ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.62)",
              opacity: Pg(T0, 0.3, 0.3) * (1 - ex(0.1)),
              transform: `translateY(${((1 - tgOutCubic(Pg(T0, 0.3, 0.4))) * 12 - ex(0.1) * 16).toFixed(2)}px)`,
            }}
          >
            {lab.lines.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
          </div>
        )}

        {/* 分隔细线 */}
        <div
          style={{
            position: "absolute", left: 44, top: ruleTop, width: W - 88, height: 1, background: "rgba(255,255,255,0.14)",
            transformOrigin: "0 50%", opacity: 1 - ex(0.08), transform: `scaleX(${(rl * (1 - ex(0.08))).toFixed(4)})`,
          }}
        />

        {/* 档位行:先以白描边空槽出现;命中那档主色从左往右扫满、文字由白变深墨,回弹+外扩环+高光扫过,之后辉光呼吸 */}
        {rowsL.map((r, i) => {
          const Ti = shownAt(i);
          const rowIn = tgOutCubic(Pg(Ti, 0, 0.4));
          const rOut = ex(Math.min(0.06 + i * 0.02, 0.12));
          const draw = tgOutCubic(Pg(Ti, 0.4, 0.55));
          const headP = tgSpring(Pg(Ti, 0.8, 0.6));
          const passed = hitIdx >= 0 && i < hitIdx;
          if (!r.isHit) {
            const dim = bare ? (passed ? 0.9 : 0.66) : passed ? 0.74 : 0.42;
            return (
              <div
                key={i}
                style={{
                  position: "absolute", left: 32, top: rowTop[i], width: RW, height: r.h, transformOrigin: "30% 50%",
                  opacity: rowIn * (1 - rOut),
                  transform: `translateX(${((1 - rowIn) * -40 - rOut * 40).toFixed(2)}px) scale(${(1 - 0.02 * (1 - rowIn)).toFixed(4)})`,
                }}
              >
                <div
                  style={{
                    position: "absolute", inset: 0, borderRadius: 16, display: "flex", alignItems: "center", padding: "0 22px 0 26px",
                    boxShadow: `inset 0 0 0 1.5px rgba(255,255,255,${passed ? 0.22 : 0.14})`, color: `rgba(255,255,255,${dim})`,
                  }}
                >
                  <TgRowText r={r} />
                  {r.icon && (
                    <div style={{ marginLeft: "auto", paddingLeft: 16, flex: "none" }}>
                      {renderIcon(r.icon, `rgba(255,255,255,${dim})`, r.iw, r.ih, draw, headP)}
                    </div>
                  )}
                </div>
              </div>
            );
          }
          const fill = tgInOut(Pg(Ti, 0.2, 0.55));
          const hitS = tgSpring(Pg(Ti, 0.67, 0.7));
          const hitKick = (1 - hitS) * (fill >= 1 ? 1 : 0);
          const P = Number.isFinite(pulseAt) ? tgPulse(t, pulseAt, 0.75 / spd) : 0;
          const sc = 1 + 0.05 * Math.max(0, -hitKick) + 0.06 * P - 0.02 * (1 - rowIn);
          const glowBase = Pg(Ti, 0.65, 0.4) * (0.45 + 0.2 * breath);
          const ringAt = (a: number, o: number) => {
            const x = Pg(a, o, 0.7);
            return x > 0 && x < 1 ? x : -1;
          };
          const r1 = ringAt(Ti, 0.75);
          const r2 = Number.isFinite(pulseAt) ? ringAt(pulseAt, 0) : -1;
          const rr = r2 >= 0 ? r2 : r1;
          const ringE = tgOutCubic(Math.max(0, rr));
          const ringBig = r2 >= 0 ? 1.4 : 1;
          const sheenX = (a: number, o: number, d: number) => {
            const x = Pg(a, o, d);
            return x > 0 && x < 1 ? -120 + tgInOut(x) * (RW + 204) : -999;
          };
          let sx = Number.isFinite(pulseAt) ? sheenX(pulseAt, -0.03, 0.6) : -999;
          if (sx < -900) sx = sheenX(Ti, 0.6, 0.6);
          const layer = (color: string, ink: boolean) => (
            <div
              style={{
                position: "absolute", inset: 0, borderRadius: 16, display: "flex", alignItems: "center", padding: "0 22px 0 26px",
                color,
                ...(ink
                  ? {
                      background: "linear-gradient(100deg, var(--hud-acc) 0%, color-mix(in srgb, var(--hud-acc) 70%, #ffd27a) 100%)",
                      clipPath: `inset(0 ${((1 - fill) * 100).toFixed(3)}% 0 0 round 16px)`,
                    }
                  : { boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,0.22)", opacity: 1 - fill * 0.9 }),
              }}
            >
              <TgRowText r={r} tagScale={1 + 0.08 * P} />
              {r.icon && (
                <div style={{ marginLeft: "auto", paddingLeft: 16, flex: "none", transform: `translate(${(P * 6).toFixed(2)}px, ${(-P * 8).toFixed(2)}px)` }}>
                  {renderIcon(r.icon, color, r.iw, r.ih, draw, headP)}
                </div>
              )}
            </div>
          );
          return (
            <div
              key={i}
              style={{
                position: "absolute", left: 32, top: rowTop[i], width: RW, height: r.h, transformOrigin: "30% 50%",
                opacity: rowIn * (1 - rOut),
                transform: `translateX(${((1 - rowIn) * -40 - rOut * 40).toFixed(2)}px) scale(${sc.toFixed(4)})`,
              }}
            >
              <div
                style={{
                  position: "absolute", inset: -2, borderRadius: 18,
                  boxShadow: "0 0 40px 6px color-mix(in srgb, var(--hud-acc) 55%, transparent)",
                  opacity: tgClamp(glowBase + P * 0.8) * (1 - rOut),
                }}
              />
              <div
                style={{
                  position: "absolute", inset: 0, borderRadius: 16, boxShadow: "0 0 0 3px var(--hud-acc)",
                  opacity: rr >= 0 ? (1 - rr) * 0.9 : 0,
                  transform: rr >= 0 ? `scale(${(1 + 0.08 * ringE * ringBig).toFixed(4)}, ${(1 + 0.32 * ringE * ringBig).toFixed(4)})` : undefined,
                }}
              />
              {layer("#fff", false)}
              {layer(TG_INK, true)}
              <div style={{ position: "absolute", inset: 0, borderRadius: 16, overflow: "hidden" }}>
                <b
                  style={{
                    position: "absolute", top: -20, width: 90, height: r.h + 44, left: sx,
                    background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.55), rgba(255,255,255,0))",
                    transform: "skewX(-20deg)", opacity: sx < -900 ? 0 : 0.8,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** 档位行文字:「>」前缀降级 + 阈值粗体 + 中文标签(可两行) */
function TgRowText({
  r,
  tagScale = 1,
}: {
  r: { pre: string; main: string; pctFs: number; tag: { fs: number; lines: string[] }; stack?: boolean };
  tagScale?: number;
}) {
  if (r.stack)
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 0 }}>
        <div style={{ font: `800 ${r.pctFs}px/1 ${TG_NUM}`, letterSpacing: "-0.01em", whiteSpace: "nowrap" }}>
          {r.pre && <i style={{ fontStyle: "normal", fontWeight: 600, opacity: 0.75, marginRight: 6 }}>{r.pre}</i>}
          {r.main}
        </div>
        <div style={{ font: `700 ${r.tag.fs}px/1.15 ${TG_CN}`, transformOrigin: "0 50%", transform: `scale(${tagScale.toFixed(4)})` }}>
          {r.tag.lines.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
        </div>
      </div>
    );
  return (
    <>
      <div style={{ font: `800 ${r.pctFs}px/1 ${TG_NUM}`, letterSpacing: "-0.01em", whiteSpace: "nowrap", flex: "none" }}>
        {r.pre && <i style={{ fontStyle: "normal", fontWeight: 600, opacity: 0.75, marginRight: 6 }}>{r.pre}</i>}
        {r.main}
      </div>
      {r.tag.lines.length > 0 && (
        <div style={{ marginLeft: 22, font: `700 ${r.tag.fs}px/1.15 ${TG_CN}`, display: "inline-block", transform: `scale(${tagScale.toFixed(4)})` }}>
          {r.tag.lines.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
        </div>
      )}
    </>
  );
}

/** 醒目 · 垫底板时整张换成照搬参考作品的版本;关着时走原版,DOM 一点不变 */
function TierGate(props: EffectProps<TierGateParams>) {
  return useEmph() === "plate" ? <TierGatePlate {...props} /> : <TierGateBase {...props} />;
}

export const tierGateDef: EffectDef<TierGateParams> = {
  id: "tier-gate",
  vTier: "full",

  name: "TierGate",
  description: "阈值梯队 · 达标等级逐档点亮,命中那档整条上色",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    kicker: "EN KICKER",
    kickerZh: "眉题中文写这里",
    tiers: "> 阈值一|这一档叫什么|\n> 阈值二|再高一档|\n> 阈值三|最高那档|check",
    times: "0.2|1.4|2.6",
    hit: 3,
    value: "00%",
    valueLabel: "当前值小注",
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
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "kicker", label: "眉题(英文等宽)", type: "text" },
    { key: "kickerZh", label: "眉题中文小注", type: "text" },
    { key: "tiers", label: "档位(一行一档:阈值|中文标签|图标名)", type: "textarea", rows: 4 },
    { key: "times", label: "每档点亮秒(| 分隔,踩台词开口)", type: "text" },
    { key: "hit", label: "达到第几档(0 = 都没到)", type: "range", min: 0, max: 6, step: 1 },
    { key: "value", label: "左侧当前值大字(可空)", type: "text" },
    { key: "valueLabel", label: "大字下的小注", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
  ],
  Component: TierGate,
};

import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { useLayoutEffect, useRef, useState } from "react";
import { BARE_SHADOW, useEmph, usePlateBare, EMPH_CONTROL } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { useStageRatio } from "../../stage";
import { motionControl, withMotion } from "./motion";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface StrokeTitleParams {
  theme: "dark" | "light";
  position: "top" | "center" | "left" | "right" | "bottom";
  /** 前缀小标签(黄底黑字小牌,如 "太像模版?"),可空 */
  tag: string;
  /** 标题,| 分隔 = 多行逐行弹入;*词* = 换强调色 */
  text: string;
  /** 主填色(综艺风格下生效) */
  fill: "yellow" | "cream" | "white";
  /** 外观:综艺花字(黑描边硬投影) / HUD(细字重、竖色条、无描边) —— 动画完全一样 */
  look: "variety" | "hud";
  /** 动法:pop 放大弹入(原版) / slam 砸落 / bounce 逐字弹 / wipe 色块刷出;缺省 = pop */
  motion?: StrokeMotion;
  /** *词* 的强调色 */
  accent: string;
  /** 字号 */
  size: number;
  /** 多行时每行弹入间隔(卡点用) */
  stepMs: number;
  offsetX?: number;
  offsetY?: number;
}

type StrokeMotion = "pop" | "slam" | "bounce" | "wipe";

const FILL_VAR: Record<string, string> = {
  yellow: "#ffd83d",
  cream: "#f7edd2",
  white: "#ffffff",
};

/** 逐字弹用:把一段字拆成逐字 span,带全行序号 --ci 和左右微歪 --rot */
function splitChars(text: string, counter: { n: number }) {
  return Array.from(text).map((ch) => {
    const i = counter.n++;
    return (
      <span
        className="stk-ch"
        key={i}
        style={{ ["--ci" as string]: i, ["--rot" as string]: i % 2 ? "7deg" : "-6deg" }}
      >
        {ch === " " ? "\u00a0" : ch}
      </span>
    );
  });
}

/** *词* → 强调色段 */
function renderLine(line: string, motion: StrokeMotion) {
  const counter = { n: 0 };
  const body = (t: string) => (motion === "bounce" ? splitChars(t, counter) : t);
  return line.split(/(\*[^*]+\*)/).map((seg, i) =>
    seg.startsWith("*") && seg.endsWith("*") ? (
      <em className="stk-key" key={i}>
        {body(seg.slice(1, -1))}
      </em>
    ) : (
      <span key={i}>{body(seg)}</span>
    ),
  );
}

/**
 * 综艺花字标题:粗字 + 黑描边 + 硬投影,短视频"花字"的标准件。
 * 前缀小标签抛出问题,大字给结论;多行按 stepMs 逐行砸出,
 * 想做"文字压人后面",在剪映里复制一层人物智能抠像盖上即可。
 */
function StrokeTitleClassic({ params, playToken }: EffectProps<StrokeTitleParams>) {
  const motion = params.motion ?? "pop";
  const { position, tag, text, fill, accent, size, stepMs } = params;
  const look = params.look === "hud" ? "hud" : "variety";
  const entered = useEnter(playToken);
  const lines = text
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div
      className={`hud stk stk--${look} stk-m-${motion} hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ["--stk-fill" as string]: FILL_VAR[fill] ?? FILL_VAR.yellow,
        ["--stk-size" as string]: `${size}px`,
        ...offsetVars(params),
      }}
    >
      <div data-fx-role="group" className="stk-col">
        {tag && <div data-fx-role="label" className="stk-tag" data-small-text="tag">{tag}</div>}
        {lines.map((line, i) => (
          <div
            data-fx-role="label" className="stk-line"
            key={i}
            style={{
              transitionDelay: `${120 + i * stepMs}ms`,
              ["--d" as string]: `${120 + i * stepMs}ms`,
            }}
          >
            {renderLine(line, motion)}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ───────── 垫底板版:逐帧照搬参考作品 board.html 的 renderAt(t) ─────────
   每行(| 分隔)压在一块近黑色板上:板从左抽出 → 字逐个放大带模糊砸下 → 落地描边冲击波 + 横向反冲,
   第二行起落地时整块往下一顿;重点词被手绘圈圈住,圈合上时词弹一下;停留时整块呼吸、标签方块明灭、
   每行一次斜向高光;退场先收圈,再从最后一行往前、最后标签,逐个从右往左擦回去。
   全部画面是卡片秒数 t 的纯函数(导出逐帧确定);只用行内样式,不吃 hud.css 的 .stk-* 规则。 */
const stClamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const stProg = (t: number, a: number, b: number) => Number.isFinite(a) ? stClamp((t - a) / (b - a)) : 0;
const stLerp = (a: number, b: number, p: number) => a + (b - a) * p;
const stOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const stOutExpo = (p: number) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p));
const stInCubic = (p: number) => p * p * p;
const stInOutCubic = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const stOutBack = (p: number, s = 2.2) => 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2);
/** 衰减冲击:t0 前为 0,之后阻尼振荡 */
const stKick = (t: number, t0: number, amp: number, freq = 22, damp = 9) => {
  const d = t - t0;
  if (d < 0) return 0;
  return amp * Math.exp(-damp * d) * Math.sin(freq * d);
};

/* ── 安全区排版:块宽不越过人脸线(横版左/右锚点)、不出画(居中类锚点 / 竖版);每行先换行(最多两行)再缩字号 ──
   字宽用估算(不靠测量),估算偏差靠 ST_SAFE 留余量。 */
const ST_SAFE = 0.96;
const stIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const stIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 一个字的估算宽度(em,800 粗):全角 1,拉丁大写/数字 0.68,小写 0.58,空格 0.28(参考作品的空格宽),其他 0.42 */
function stCharEm(c: string) {
  if (stIsWide(c)) return 1;
  if (c === " ") return 0.28;
  if (/[A-Z0-9]/.test(c)) return 0.68;
  if (/[a-z]/.test(c)) return 0.58;
  return 0.42;
}
const ST_LS = 0.02; // 字距 .02em
const ST_KEY_GAP = 0.22; // 重点词前空 .22em(参考作品 .key margin-left)

/** 块(缩放前 CSS 像素)最大宽:按画幅、锚点、卡片缩放、水平偏移推算。
 *  横版人脸线只按默认位置(offsetX=0)、默认大小(scale=1)算:手动拖开块宽锁住只平移,拉大就真的变大;
 *  出画(离边 48)按真实 scale / offsetX 算 */
function stMaxWidth(vertical: boolean, position: string, scale: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  const s = Math.max(0.2, scale);
  const edge = 120; // .hud-anchor 左右锚点离边 120px
  if (position === "left") {
    // 缩放原点在左边:右边缘 = 120 + ox + W·s
    return Math.min(vertical ? Infinity : 700 - edge, (SW - 48 - edge - ox) / s);
  }
  if (position === "right") {
    // 新动效缩放原点在右边:右边缘固定 = SW−120+ox,左边缘 = 右边缘 − W·s
    return Math.min(vertical ? Infinity : SW - edge - 1220, (SW - edge + ox - 48) / s);
  }
  // 顶部 / 居中 / 底部:水平居中,整块不出画、左右各留 48
  return (SW - 96 - 2 * Math.abs(ox)) / s;
}

type StChar = { c: string; key: number }; // key = 本行重点词段序号,-1 = 普通字
const stW = (chars: StChar[], i: number) =>
  stCharEm(chars[i].c) + ST_LS + (chars[i].key >= 0 && i > 0 && chars[i - 1].key !== chars[i].key ? ST_KEY_GAP : 0);

/** 拆行:能一行就一行;否则在最均衡、且尽量不拆重点词/英文词的地方断成两行 */
function stBreak(chars: StChar[]) {
  const w = chars.map((_, i) => stW(chars, i));
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; maxW: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < chars.length; i++) {
    acc += w[i - 1];
    const a = chars[i - 1];
    const b = chars[i];
    if (stIsWord(a.c) && stIsWord(b.c)) continue; // 英文单词不拆
    if (/[，。、！？：；,.!?:;）)」』》]/.test(b.c)) continue; // 标点不放行首
    const maxW = Math.max(acc, total - acc);
    const inKey = a.key >= 0 && a.key === b.key;
    const cost = maxW * (inKey ? 1.25 : 1) * (b.c === " " || a.c === " " ? 0.98 : 1);
    if (!best || cost < best.cost) best = { at: i, maxW, cost };
  }
  return { total, two: best };
}
/** 兜底:最小字号仍放不下两行时,按宽度贪心折成更多行(宁可多一行也不出画) */
function stGreedy(chars: StChar[], maxEm: number) {
  const run = (lim: number) => {
    const cuts: number[] = [];
    let acc = 0;
    chars.forEach((_, i) => {
      const cw = stW(chars, i);
      if (i > 0 && acc + cw > lim) {
        cuts.push(i);
        acc = 0;
      }
      acc += cw;
    });
    return cuts;
  };
  // 先按「均分到最少行数」的宽度折,免得最后一行只剩一两个字;折出来行数变多就退回按最大宽折
  const total = chars.reduce((a, _, i) => a + stW(chars, i), 0);
  const lines = Math.ceil(total / maxEm);
  const even = run(Math.min(maxEm, (total / lines) * 1.06));
  return even.length + 1 <= lines ? even : run(maxEm);
}
/** 定一行的字号和断点:差一点放不下(缩到 85% 内)先微缩,免得把短标题拆成两行;再不行拆两行;两行到 44px 还放不下才折更多行 */
function stFit(chars: StChar[], F0: number, avail: number) {
  const brk = stBreak(chars);
  const FMIN = Math.min(44, F0);
  for (let F = F0; F >= Math.max(FMIN, F0 * 0.85); F -= 1) if (brk.total * F <= avail) return { F, cuts: [] as number[] };
  for (let F = F0; F >= FMIN; F -= 1) {
    if (brk.total * F <= avail) return { F, cuts: [] as number[] };
    if (brk.two && brk.two.maxW * F <= avail) return { F, cuts: [brk.two.at] };
  }
  if (brk.two && brk.two.maxW * FMIN <= avail) return { F: FMIN, cuts: [brk.two.at] };
  return { F: FMIN, cuts: stGreedy(chars, avail / FMIN) };
}
function stParse(line: string): StChar[] {
  const out: StChar[] = [];
  let k = 0;
  line
    .split(/(\*[^*]+\*)/)
    .filter(Boolean)
    .forEach((seg) => {
      const isKey = seg.startsWith("*") && seg.endsWith("*") && seg.length > 2;
      const key = isKey ? k++ : -1;
      Array.from(isKey ? seg.slice(1, -1) : seg).forEach((c) => out.push({ c, key }));
    });
  return out;
}

type StBox = { x: number; y: number; w: number; h: number };

function StrokeTitlePlate({ params, playToken }: EffectProps<StrokeTitleParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉每行和标签的深色板、板上高光扫过,记号色竖条/冲击框/圈都保留
  const { position, tag, text, fill, accent, size, stepMs } = params;
  const t = useCardElapsed(params as { __t?: number; __start?: number }, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点(每行开始秒数)不动,每个动作本身按它加快
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => stProg(t, a + o / spd, a + (o + d) / spd);
  // 弹抖:从 t0 起按 1 倍速的流逝秒数算,再整体加快
  const kick = (t0: number, amp: number, freq = 22, damp = 9) => stKick(t0 + (t - t0) * spd, t0, amp, freq, damp);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const p2 = params as { __start?: number; __end?: number; scale?: number; __scale?: number };
  const END = typeof p2.__end === "number" ? p2.__end - (p2.__start ?? 0) : Infinity;
  const sig = FILL_VAR[fill] ?? FILL_VAR.yellow; // 板的记号色(竖条、标签、冲击波),参考作品的黄
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.blue; // 重点词 + 圈
  const step = Math.max(0, stepMs) / 1000;

  // ── 尺寸:参考作品第一行 78px 对应 size=72(醒目字大一档),后面几行 64/78;边距、标签同比例 ──
  const F1 = (size * 78) / 72;
  const F2 = (F1 * 64) / 78;
  const k = F1 / 78;
  const cardScale = (Number(p2.scale) || 1) * (Number(p2.__scale) || 1);
  const maxW = stMaxWidth(vertical, position, cardScale, params.offsetX ?? 0) * ST_SAFE;
  const PAD_L = 28 * k;
  const PAD_R = 30 * k;
  const avail = maxW - PAD_L - PAD_R;

  const srcRows = text
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
  let prevF = Infinity;
  const rows = srcRows.map((row, i) => {
    const chars = stParse(row);
    const fit = stFit(chars, Math.min(i === 0 ? F1 : F2, prevF), avail);
    prevF = fit.F;
    const t0 = 0.12 + i * step;
    const wipe = i === 0 ? 0.28 : 0.24;
    const stagger = i === 0 ? 0.042 : 0.036;
    // 退场:最后一行先走,越靠前的行越晚(每行差 0.06s);第一行 0.24s、其余 0.22s(参考作品 3.48–3.70 / 3.54–3.78,END=3.8)
    const exitA = END - (0.26 + i * 0.06) / spd;
    const exitB = exitA + (i === 0 ? 0.24 : 0.22) / spd;
    return { chars, ...fit, t0, wipe, stagger, exitA, exitB, landT: t0 + wipe / spd };
  });

  // 标签:等宽小字,第一个词用记号色加粗;放不下先缩(不小于 18)再换行
  const tagWords = tag.trim();
  const sp = tagWords.indexOf(" ");
  const tagHead = sp > 0 ? tagWords.slice(0, sp) : tagWords;
  const tagRest = sp > 0 ? tagWords.slice(sp) : "";
  const tagEm = Array.from(tagWords).reduce((w, c) => w + (stIsWide(c) ? 1 : 0.62) + 0.18, 0);
  const tagFixed = (12 + 10 + 12 + 16) * k;
  const tagF0 = 20 * k;
  const tagF = Math.max(Math.min(18, tagF0), Math.min(tagF0, (maxW - tagFixed) / Math.max(1, tagEm)));
  const tagWrap = tagEm * tagF + tagFixed > maxW;

  // ── 重点词的手绘圈:要量重点词的实际位置(参考作品同样是读排版后画一次) ──
  const keyRefs = useRef<Record<string, HTMLElement | null>>({});
  const [boxes, setBoxes] = useState<Record<string, StBox>>({});
  useLayoutEffect(() => {
    const next: Record<string, StBox> = {};
    for (const [id, el] of Object.entries(keyRefs.current)) {
      if (el) next[id] = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
    }
    if (JSON.stringify(next) !== JSON.stringify(boxes)) setBoxes(next);
  });
  keyRefs.current = {};

  // 整块:慢呼吸 + 每行落地往下一顿(第一行 4px、之后 6px)
  const drift = 2.5 * Math.sin(((t * spd) / 3.2) * Math.PI * 2);
  const impact = rows.reduce((a, r, i) => a + kick(r.landT, i === 0 ? 4 : 6, 26, 10), 0);

  // 标签:从左擦开,退场擦回
  const pt = stOutExpo(P(0, 0, 0.32));
  const pte = stInCubic(stProg(t, END - 0.22 / spd, END));
  const dotOp = 0.65 + 0.35 * Math.cos((t * spd * Math.PI * 2) / 1.1);

  const renderRow = (r: (typeof rows)[number], i: number) => {
    const { chars, F, cuts, t0, wipe, stagger, exitA, exitB, landT } = r;
    const rr = F / 78; // 圈、位移等像素量按本行字号比例
    const pw = stOutExpo(P(t0, 0, wipe));
    const ps = stInOutCubic(stProg(t, landT + 0.35 / spd, landT + 0.95 / spd));
    const pr = stProg(t, landT - 0.02 / spd, landT + 0.38 / spd);
    const ringOp = pr > 0 && pr < 1 ? 0.85 * (1 - stOutCubic(pr)) : 0;
    const shakeX = kick(landT, 7, 30, 11);
    const pe = stInCubic(stProg(t, exitA, exitB));
    const pad = 70;
    // 圈:落地 0.4s 后开始画(参考作品 0.78–1.30),退场前 0.08s 收回;圈合上时重点词弹一下
    const pc = stInOutCubic(P(t0, 0.68, 0.52));
    const pcOut = stProg(t, exitA - 0.08 / spd, exitA + 0.08 / spd);
    const shown = pc * (1 - pcOut);
    const pop = 1 + Math.max(0, kick(t0 + 1.12 / spd, 0.05, 18, 8));

    // 逐字:放大 1.9 倍带模糊砸下、回弹落定(序号跨换行接着数,空格不占序号)
    let ci = 0;
    const ch = (c: string, j: number) => {
      if (c === " ") return <span key={j} style={{ display: "inline-block", width: "0.28em" }} />;
      const a = t0 + (0.05 + ci++ * stagger) / spd;
      const p = stProg(t, a, a + 0.3 / spd);
      const s = p <= 0 ? 1.9 : stLerp(1.9, 1, stOutBack(p, 1.8));
      const y = -26 * k * (1 - stOutCubic(p));
      const blur = 9 * k * Math.pow(1 - p, 2);
      return (
        <span
          key={j}
          style={{
            display: "inline-block",
            transformOrigin: "50% 70%",
            opacity: +stClamp(p * 3.5).toFixed(3),
            transform: `translateY(${y.toFixed(2)}px) scale(${s.toFixed(4)})`,
            filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none",
          }}
        >
          {c}
        </span>
      );
    };
    const all = [0, ...cuts, chars.length];
    const keyIds: string[] = [];
    const lines = all.slice(0, -1).map((from, li) => {
      const to = all[li + 1];
      const pieces: { key: number; from: number; to: number }[] = [];
      for (let j = from; j < to; j++) {
        const last = pieces[pieces.length - 1];
        if (last && last.key === chars[j].key) last.to = j + 1;
        else pieces.push({ key: chars[j].key, from: j, to: j + 1 });
      }
      return (
        <div key={li}>
          {pieces.map((pc2, pi) => {
            const els = [];
            for (let j = pc2.from; j < pc2.to; j++) els.push(ch(chars[j].c, j));
            if (pc2.key < 0) return els;
            const id = `${i}-${pc2.from}`;
            keyIds.push(id);
            return (
              <span
                key={`k${pc2.from}`}
                ref={(el) => {
                  keyRefs.current[id] = el;
                }}
                style={{
                  display: "inline-block",
                  color: acc,
                  marginLeft: pi > 0 ? `${ST_KEY_GAP}em` : 0,
                  transform: `scale(${pop.toFixed(4)})`,
                }}
              >
                {els}
              </span>
            );
          })}
        </div>
      );
    });

    // 手绘圈:圆角矩形近似(超椭圆),笔画略向外螺旋、首尾错开,固定抖动(逐帧确定)
    const circles = keyIds.map((id) => {
      const b = boxes[id];
      if (!b) return null;
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2 + 2 * rr;
      const rx = b.w / 2 + 20 * rr;
      const ry = b.h / 2 + 12 * rr;
      const se = (v: number, m: number) => Math.sign(v) * Math.pow(Math.abs(v), 2 / m);
      const pts: string[] = [];
      const a0 = -1.15;
      const sweep = Math.PI * 2 + 0.6;
      const N = 64;
      for (let q = 0; q <= N; q++) {
        const u = q / N;
        const ang = a0 + sweep * u;
        const wob = 1 + 0.035 * Math.sin(u * 9.1 + 0.7) + 0.02 * Math.sin(u * 23.3);
        const grow = 1 + 0.06 * u;
        const x = cx + se(Math.cos(ang), 3.2) * rx * wob * grow;
        const y = cy + se(Math.sin(ang), 3.2) * ry * wob * grow - 5 * rr * u + 3 * rr * Math.cos(ang);
        pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      return (
        <svg key={id} width={1} height={1} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
          <path
            d={`M${pts.join(" L")}`}
            pathLength={1}
            fill="none"
            stroke={acc}
            strokeWidth={6 * k}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="1 1"
            strokeDashoffset={(1 - shown).toFixed(4)}
            opacity={shown > 0.002 ? 1 : 0}
          />
        </svg>
      );
    });

    return (
      <div key={i} style={{ display: "flex", marginBottom: 14 * k }}>
        <div
          style={{
            position: "relative",
            padding: `${12 * k}px ${PAD_R}px ${18 * k}px ${PAD_L}px`,
            // 退场:从右往左擦掉(右侧裁切 −70px → 100%),同时往左带 24px
            clipPath: `inset(${-pad}px calc(${(-pad * (1 - pe)).toFixed(1)}px + ${(pe * 100).toFixed(2)}%) ${-pad}px ${-pad}px)`,
            transform: `translateX(${(shakeX - 24 * pe).toFixed(2)}px)`,
            visibility: t < t0 || t >= exitB ? "hidden" : "visible",
            filter: bare ? BARE_SHADOW : undefined,
          }}
        >
          <div
            style={{
              position: "absolute", inset: 0, background: bare ? undefined : "rgba(14,13,12,.93)", transformOrigin: "0 50%",
              overflow: "hidden", boxShadow: bare ? undefined : "0 18px 40px rgba(0,0,0,.28)", transform: `scaleX(${pw.toFixed(4)})`,
            }}
          >
            <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 8 * k, background: sig }} />
            <div
              style={{
                position: "absolute", top: "-20%", bottom: "-20%", width: 140 * k,
                left: `calc(${(-180 * k).toFixed(1)}px + ${ps.toFixed(4)} * (100% + ${(220 * k).toFixed(1)}px))`,
                transform: "skewX(-18deg)",
                background: "linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.16) 50%, rgba(255,255,255,0) 100%)",
                opacity: !bare && ps > 0 && ps < 1 ? 1 : 0,
              }}
            />
          </div>
          <div
            style={{
              position: "absolute", inset: 0, border: `2px solid ${sig}`, pointerEvents: "none", transformOrigin: "0 50%",
              opacity: +ringOp.toFixed(3),
              transform: `scale(${stLerp(1, 1.07, stOutCubic(pr)).toFixed(4)}, ${stLerp(1, 1.35, stOutCubic(pr)).toFixed(4)})`,
            }}
          />
          <div style={{ position: "relative", whiteSpace: "nowrap", color: "#fff", fontWeight: 800, letterSpacing: "0.02em", fontSize: F, lineHeight: 1.12 }}>
            {lines}
            {circles}
          </div>
        </div>
      </div>
    );
  };

  return (
    // 有终点时退场由自己收(逐行擦回),行内 opacity:1 盖掉 hud.css 通用的 [data-outro] .hud 淡出,免得叠两层
    // 右锚点从右边缘放大(右缘固定往左长);换卡居中时交给 CSS 的中心缩放
    <div className={`hud hud-anchor hud-anchor--${position}`} style={{ ...offsetVars(params), ...(Number.isFinite(END) ? { opacity: 1 } : null), ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}>
      <div
        style={{
          display: "flex", flexDirection: "column", alignItems: "flex-start",
          fontFamily: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
          transform: `translateY(${(drift + impact).toFixed(2)}px)`,
        }}
      >
        {tagWords && (
          <div style={{ display: "flex", marginBottom: 14 * k }}>
            <div
              style={{
                position: "relative", display: "inline-flex", alignItems: "center", gap: 12 * k,
                minHeight: 40 * k, padding: `${tagWrap ? 6 * k : 0}px ${16 * k}px ${tagWrap ? 6 * k : 0}px ${12 * k}px`, marginBottom: 18 * k,
                maxWidth: maxW, boxSizing: "border-box",
                background: bare ? undefined : "rgba(14,13,12,.92)", color: "#fff", filter: bare ? BARE_SHADOW : undefined,
                fontFamily: '"SF Mono", Menlo, "PingFang SC", monospace', fontWeight: 600, fontSize: tagF, lineHeight: 1.2,
                letterSpacing: "0.18em", whiteSpace: tagWrap ? "normal" : "nowrap",
                clipPath: `inset(0 ${((1 - pt) * 100 + pte * 100).toFixed(2)}% 0 0)`,
                transform: `translateX(${(-16 * (1 - pt) - 16 * pte).toFixed(2)}px)`,
                visibility: t >= END ? "hidden" : "visible",
              }}
            >
              <span style={{ width: 10 * k, height: 10 * k, background: sig, flex: "none", opacity: +dotOp.toFixed(3) }} />
              <span>
                <b style={{ color: sig, fontWeight: 700 }}>{tagHead}</b>
                {tagRest}
              </span>
            </div>
          </div>
        )}
        {rows.map(renderRow)}
      </div>
    </div>
  );
}

/** 醒目=垫底板时换成 StrokeTitlePlate(逐帧动画版);其余情况原卡原样 */
function StrokeTitle(props: EffectProps<StrokeTitleParams>) {
  return useEmph() === "plate" ? <StrokeTitlePlate {...props} /> : <StrokeTitleClassic {...props} />;
}

export const strokeTitleDef: EffectDef<StrokeTitleParams> = {
  id: "stroke-title",
  name: "StrokeTitle",
  description: "大标题逐行砸出 · 4 种动法(弹入/砸落/逐字弹/色块刷出) × 综艺花字 / HUD 两种外观",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "top",
    tag: "小标签",
    text: "大标题*变色词*",
    fill: "yellow",
    look: "variety",
    motion: "pop",
    accent: "blue",
    size: 96,
    stepMs: 900,
    ...OFFSET_DEFAULTS,
  },
  controls: [
    EMPH_CONTROL,
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "顶部留白", value: "top" },
        { label: "居中", value: "center" },
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
        { label: "底部", value: "bottom" },
      ],
    },
    {
      key: "look",
      label: "外观(动画不变)",
      type: "select",
      options: [
        { label: "综艺花字(黑描边+硬投影)", value: "variety" },
        { label: "HUD(细字重+竖色条,配 HUD 卡)", value: "hud" },
      ],
    },
    motionControl([
      { label: "放大弹入(原版)", value: "pop" },
      { label: "砸落 · 掉下来压扁回弹+冲击线", value: "slam" },
      { label: "逐字弹 · 字一个个蹦起,重点词最后到", value: "bounce" },
      { label: "色块刷出 · 色块扫过露字+荧光笔", value: "wipe" },
    ]),
    { key: "tag", label: "前缀小标签(可空)", type: "text" },
    { key: "text", label: "标题(| 换行,*词* 强调色)", type: "text" },
    {
      key: "fill",
      label: "主填色",
      type: "select",
      options: [
        { label: "综艺黄", value: "yellow" },
        { label: "奶油白", value: "cream" },
        { label: "纯白", value: "white" },
      ],
    },
    { key: "accent", label: "强调色(*词*)", type: "select", options: ACCENT_OPTIONS },
    { key: "size", label: "字号", type: "range", min: 48, max: 170, step: 2, unit: "px" },
    { key: "stepMs", label: "每行间隔(卡点用)", type: "range", min: 200, max: 6000, step: 100, unit: "ms" },
    ...OFFSET_CONTROLS,
  ],
  Component: withMotion(StrokeTitle, "pop"),
};

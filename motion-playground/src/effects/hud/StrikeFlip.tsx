import type { EffectDef, EffectProps } from "../types";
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
} from "./accent";
import { motionControl, withMotion } from "./motion";
import { useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { BARE_SHADOW, useEmph, usePlateBare, EMPH_CONTROL } from "../styles/emph";
import { useStageRatio } from "../../stage";

export interface StrikeFlipParams {
  theme: "dark" | "light";
  position: "center" | "top" | "bottom" | "left" | "right";
  aText: string; // 常识/错误认知(第 1 条)
  aText2?: string; // 第 2 条被划掉的话(可空)
  aText3?: string; // 第 3 条被划掉的话(可空)
  bText: string; // 反转真相(重锤)
  /** 重锤放图(如自家 logo);填了就用图,bText 退为它的替代文字 */
  bImg?: string;
  /** 图的宽度(px) */
  bImgW?: number;
  strikeAtMs: number; // 第 1 条何时划线否定(没填 strikeTimes 时用)
  strikeStepMs?: number; // 多条时,相邻两条划线的间隔(没填 strikeTimes 时用)
  /** 每条**出现**秒(| 分隔,相对卡片 start,踩台词开口)。留空 = 老行为:进场后依次冒出来 */
  times?: string;
  /** 每条**划掉**秒(| 分隔)。留空 = 用 strikeAtMs + strikeStepMs 均匀推 */
  strikeTimes?: string;
  /** 真相砸下的秒。0 / 留空 = 老行为:最后一条划完 0.62s 后 */
  bAt?: number;
  /** 动法:line 红线划掉(原版) / scribble 乱涂抹掉 / push 真相顶上来 / slam 真相砸下来;缺省 = line */
  motion?: "line" | "scribble" | "push" | "slam";
  accent: string;
  offsetX?: number;
  offsetY?: number;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
  __t?: number;
  __start?: number;
}

/** "1.2|3.4|5" → [1.2, 3.4, 5];空串 → [] */
function secList(v?: string): number[] {
  return (v ?? "")
    .split("|")
    .map((x) => Number(x.trim()))
    .filter((x) => Number.isFinite(x));
}

/**
 * 反转打脸卡:1-3 句常识先立住 → 红线逐条划掉 → B 句重锤砸下。
 * 完美匹配"不是A,也不是B——而是C"这类认知反转文案。
 */
function StrikeFlip({ params, playToken }: EffectProps<StrikeFlipParams>) {
  // 醒目 · 垫底板:整张换成「错 → 对」双板,动法逐拍照搬隔离 Opus 的一次性作品(见 StrikeFlipPlate)
  if (useEmph() === "plate") return <StrikeFlipPlate params={params} playToken={playToken} />;
  return <StrikeFlipClassic params={params} playToken={playToken} />;
}

function StrikeFlipClassic({ params, playToken }: EffectProps<StrikeFlipParams>) {
  const { position, aText, aText2, aText3, bText, strikeAtMs, strikeStepMs, accent } = params;
  // 时间轴时间(秒):导出和预览逐帧锁死,不看挂载时刻
  const elapsed = useCardElapsed(params, playToken) * 1000;
  const lines = [aText, aText2, aText3].filter((t): t is string => Boolean(t && t.trim()));
  const step = strikeStepMs ?? 1400;

  // 出现时刻:填了 times 就逐条踩开口,否则回到老行为(进场后依次冒出来)
  const showAt = secList(params.times);
  const upAt = (i: number) => (showAt.length ? (showAt[i] ?? showAt[showAt.length - 1] ?? 0) * 1000 : 200 + i * 300);
  // 划线时刻:填了 strikeTimes 就逐条踩点,否则按 strikeAtMs + i*step 均匀推
  const cutAt = secList(params.strikeTimes);
  const strikeAt = (i: number) =>
    cutAt.length ? (cutAt[i] ?? cutAt[cutAt.length - 1] ?? 0) * 1000 : strikeAtMs + i * step;
  const lastStrike = strikeAt(lines.length - 1);
  const showB = elapsed >= (params.bAt && params.bAt > 0 ? params.bAt * 1000 : lastStrike + 620);
  const motion = params.motion ?? "line";

  return (
    <div
      data-fx-role="group" className={`hud ${glassClass(params.glass)} sf sf-m-${motion} ${showB ? "show-b" : ""} hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      {lines.map((t, i) => (
        <div
          key={i}
          data-fx-role="label" className={`sf-a ${elapsed >= upAt(i) ? "is-up" : ""} ${
            elapsed >= strikeAt(i) ? "is-struck" : ""
          }`}
        >
          {t}
        </div>
      ))}
      <div data-fx-role="label" className="sf-b">
        {params.bImg?.trim() ? (
          <img
            className="sf-b-img"
            src={params.bImg.trim()}
            alt={bText}
            style={{ width: params.bImgW ?? 460 }}
          />
        ) : (
          bText
        )}
      </div>
    </div>
  );
}

/* ── 垫底板版:逐条照搬隔离 Opus 一次性作品(strike-flip board.html)的 renderAt,画面是 t 的纯函数 ── */
const sfClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const sfProg = (t: number, a: number, d: number) => Number.isFinite(a) ? sfClamp((t - a) / d, 0, 1) : 0;
const sfMix = (a: number, b: number, p: number) => a + (b - a) * p;
const sfOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const sfOutExpo = (p: number) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p));
const sfInCubic = (p: number) => p * p * p;
const sfInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
/** 阻尼弹簧:0 -> 1,带过冲后回稳(参考作品原式) */
function sfSpring(dt: number, freq: number, damp: number) {
  if (dt <= 0) return 0;
  return 1 - Math.exp(-damp * dt) * Math.cos(freq * dt);
}
/** 衰减抖动(参考作品原式) */
function sfShake(dt: number, amp: number, freq: number, decay: number) {
  if (dt <= 0) return 0;
  return amp * Math.exp(-decay * dt) * Math.sin(freq * dt);
}
const sfRgb = (a: number[], b: number[], p: number) =>
  "rgb(" + Math.round(sfMix(a[0], b[0], p)) + "," + Math.round(sfMix(a[1], b[1], p)) + "," + Math.round(sfMix(a[2], b[2], p)) + ")";

const SF_RED = "#ff4836";
const SF_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const SF_NUM_FONT = '"SF Pro Display", "Helvetica Neue", Arial, sans-serif';
const SF_WRONG_FS = 62; // 被划掉的话:参考作品 62px,下限 44
const SF_RIGHT_FS = 96; // 真相:参考作品 96px,数字 176px;下限 44
const SF_NUM_FS = 176;

/** 量字宽:浏览器里用 canvas 真量(导出同一个浏览器,逐帧确定),量不到时按 em 估 */
let sfCtx: CanvasRenderingContext2D | null | undefined;
function sfMeasure(s: string, fs: number, weight: number, family: string, ls: number) {
  if (sfCtx === undefined) sfCtx = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  const n = Array.from(s).length;
  if (sfCtx) {
    sfCtx.font = `${weight} ${fs}px ${family}`;
    return sfCtx.measureText(s).width + ls * n;
  }
  return Array.from(s).reduce((w, ch) => w + (/[⺀-￿]/.test(ch) ? 1 : ch === " " ? 0.3 : 0.58) * fs + ls, 0);
}

/** 排版单元:c 普通字 / dot 分隔点(参考作品灰色、左右各 10px) / num 放大的数字 */
type SfTok = { s: string; w: number; kind: "c" | "dot" | "num" };
const SF_PUNCT = /[，,、。.;；:：!！?？)）」』》〉"”'’…]/;
const SF_SOFT = /[\s，,、。;；:：!！?？—–-]/;
const SF_ALNUM = /[A-Za-z0-9]/;

/**
 * 断行 + 定字号(通用规矩):单行原字号 → 单行微缩到 0.9 → 两行(自然断开)从原字号往下缩 → 下限字号贪心折行兜底。
 * 断点:不拆英文单词/数字、行首不放标点和分隔点、放大的数字不和后面的字拆开;标点/空格/分隔点后断优先。
 */
function sfFit(toks: SfTok[], avail: number, kMin: number): { k: number; lines: SfTok[][] } {
  const trim = (ln: SfTok[]) => {
    let a = 0, b = ln.length;
    while (a < b && (ln[a].s === " " || ln[a].kind === "dot")) a++;
    while (b > a && (ln[b - 1].s === " " || ln[b - 1].kind === "dot")) b--;
    return ln.slice(a, b);
  };
  const width = (ln: SfTok[]) => ln.reduce((w, x) => w + x.w, 0);
  const full = trim(toks);
  const w1 = width(full);
  if (w1 * 0.9 <= avail || full.length < 2) return { k: Math.max(kMin, Math.min(1, avail / Math.max(w1, 1))), lines: [full] };
  const ok = (i: number) => {
    const a = full[i - 1], b = full[i];
    if (b.kind === "dot" ? false : SF_PUNCT.test(b.s)) return false;
    if (a.kind === "num") return false;
    if (a.kind === "c" && b.kind === "c" && SF_ALNUM.test(a.s) && SF_ALNUM.test(b.s)) return false;
    return true;
  };
  // 两行断点优先落在词边界上(Intl.Segmenter 按词切,不把「半年」拆开),「的/了」等助词不放行首;一个这样的断点都没有才退回逐字
  const inWord = new Set<number>();
  const Seg = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter;
  if (Seg) {
    let at = 0;
    for (const { segment } of new Seg("zh", { granularity: "word" }).segment(full.map((x) => x.s).join(""))) {
      const len = Array.from(segment).length;
      for (let j = at + 1; j < at + len; j++) inWord.add(j);
      at += len;
    }
  }
  const okWord = (i: number) => ok(i) && !inWord.has(i) && !/^[的了地得着过吗呢吧啊]$/.test(full[i].s);
  const anyWord = full.some((_, i) => i > 0 && okWord(i));
  let best = -1, bestW = Infinity, soft = -1, softW = Infinity;
  for (let i = 1; i < full.length; i++) {
    if (anyWord ? !okWord(i) : !ok(i)) continue;
    const m = Math.max(width(trim(full.slice(0, i))), width(trim(full.slice(i))));
    if (m < bestW) { best = i; bestW = m; }
    const a = full[i - 1];
    if ((a.kind === "dot" || SF_SOFT.test(a.s) || full[i].kind === "dot") && m < softW) { soft = i; softW = m; }
  }
  if (best < 0) return { k: Math.max(kMin, Math.min(1, avail / w1)), lines: [full] };
  if (soft >= 0 && softW <= bestW * 1.25) { best = soft; bestW = softW; }
  const k2 = Math.min(1, avail / bestW);
  if (k2 >= kMin) return { k: k2, lines: [trim(full.slice(0, best)), trim(full.slice(best))] };
  // 两行在下限字号还放不下:按下限字号贪心折行
  const lines: SfTok[][] = [];
  let cur: SfTok[] = [];
  let start = 0;
  full.forEach((x, i) => {
    if (cur.length && (width(cur) + x.w) * kMin > avail && ok(i)) {
      // 回退到这一行里最后一个标点/空格后再断(不拆词);找不到就在这里断
      let cut = i;
      for (let j = i - 1; j > start + 1; j--) {
        // 回退后这一行至少还占 60% 宽,不然宁可在这里断,免得剩下一截短行
        if (width(full.slice(start, j)) * kMin < avail * 0.6) break;
        if (ok(j) && (full[j - 1].kind === "dot" || SF_SOFT.test(full[j - 1].s))) { cut = j; break; }
      }
      lines.push(trim(full.slice(start, cut)));
      cur = full.slice(cut, i);
      start = cut;
    }
    cur.push(x);
  });
  if (cur.length) lines.push(trim(cur));
  return { k: kMin, lines: lines.filter((l) => l.length) };
}

/** 被划掉的话 → 排版单元(「·」照参考作品做成灰色分隔点,左右空格并进分隔点的留白) */
function sfWrongToks(s: string): SfTok[] {
  const out: SfTok[] = [];
  const parts = s.trim().split(/\s*[·•]\s*/);
  parts.forEach((p, pi) => {
    if (pi > 0) out.push({ s: "·", kind: "dot", w: sfMeasure("·", SF_WRONG_FS, 700, SF_FONT, 2) + 20 });
    Array.from(p).forEach((ch) => out.push({ s: ch, kind: "c", w: sfMeasure(ch, SF_WRONG_FS, 700, SF_FONT, 2) }));
  });
  return out;
}

/** 真相里第一个单独的 1–9(不是更大数字、小数的一部分) */
function sfFindDigit(chars: string[]) {
  for (let i = 0; i < chars.length; i++) {
    if (!/[1-9]/.test(chars[i])) continue;
    const prev = chars[i - 1] ?? "", next = chars[i + 1] ?? "";
    const prev2 = chars[i - 2] ?? "", next2 = chars[i + 2] ?? "";
    if (/[0-9]/.test(prev) || /[0-9]/.test(next)) continue;
    if (/[.,]/.test(prev) && /[0-9]/.test(prev2)) continue;
    if (/[.,]/.test(next) && /[0-9]/.test(next2)) continue;
    return i;
  }
  return -1;
}

/**
 * 卡片最大宽度(安全区):横版左锚右边缘 ≤ x700、右锚左边缘 ≥ x1220;居中类左右各留 48;
 * 竖版(1080 宽)不出画、左右各留 48。按锚点的缩放原点把 scale/offsetX 一起算进去(同 RuleCard)。
 * 居中/顶部/底部:横版整组挂到脸下方那条带里(见 StrikeFlipPlate 的落位),竖版照半让档挂在顶上。
 * 横版人脸线 / 脸下那条带宽只按默认位置(offsetX=0)算:手动拖开卡宽锁住,不再越拖越窄;拖开后只防出画(离边 48)。
 * 躲脸的几条也只按默认大小(scale=1)算:用户拉大就真的变大;出画那条用真实 scale / offset。
 */
function sfMaxWidth(position: string, vertical: boolean, ox: number, s: number) {
  const stageW = vertical ? 1080 : 1920;
  if (position === "left") {
    const frame = (stageW - 48 - 120 - ox) / s;
    return vertical ? frame : Math.min(700 - 120, frame);
  }
  if (position === "right") {
    // 新动效右锚点从右边缩放:右缘固定 = stageW-120+ox,左缘 = 右缘 − W·s
    const frame = (stageW - 120 + ox - 48) / s;
    return vertical ? frame : Math.min(stageW - 120 - 1220, frame);
  }
  // 横版居中类挂到脸下方(y712–1060),宽度不用躲脸
  const frame = stageW - 96 - 2 * Math.abs(ox);
  return vertical ? frame / s : Math.min(900, frame / s);
}

function StrikeFlipPlate({ params, playToken }: EffectProps<StrikeFlipParams>) {
  const bare = usePlateBare(); // 新动效·无底板:两块深色板和扫光去掉,左侧红/强调色竖条、划线、错字标签保留,灰字调亮
  const { position, aText, aText2, aText3, bText, strikeAtMs, strikeStepMs, accent } = params;
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const vertical = useStageRatio() === "v";
  const [imgRatio, setImgRatio] = useState(0);
  const acc = ACCENT_VAR[accent] ?? "#ffc531";

  // ---- 时刻(和原卡同一套算法:times / strikeTimes / bAt,空时退回老算法) ----
  const texts = [aText, aText2, aText3].filter((x): x is string => Boolean(x && x.trim()));
  const n = texts.length;
  const showAt = secList(params.times);
  const cutAt = secList(params.strikeTimes);
  const step = (strikeStepMs ?? 1400) / 1000;
  const upAt = (i: number) => (showAt.length ? (showAt[i] ?? showAt[showAt.length - 1] ?? 0) : 0.2 + i * 0.3);
  const strikeAt = (i: number) => (cutAt.length ? (cutAt[i] ?? cutAt[cutAt.length - 1] ?? 0) : strikeAtMs / 1000 + i * step);
  const T_SLAM = params.bAt && params.bAt > 0 ? params.bAt : (n ? strikeAt(n - 1) : 0) + 0.62;
  const end = (params as { __end?: number }).__end;
  const T_END = typeof end === "number" ? Math.max(0.3, end - (params.__start ?? 0) - 0.01) : Infinity;
  const T_OUT = T_END - 0.3 / spd;
  const t = Math.max(0, Math.min(T_END, tRaw));
  const T0 = n ? upAt(0) : T_SLAM;
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(o、d 按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => sfProg(t, a + o / spd, d / spd);
  // 卡点 a 之后、动作内部的流逝秒数(按 1 倍速计),给弹簧/抖动用
  const D = (a: number, o = 0) => (t - a) * spd - o;

  // ---- 版面:宽度受安全区限制;太长先换行再缩字号 ----
  const sc = Number((params as { scale?: number }).scale) || 1;
  const ox = params.offsetX ?? 0;
  // 错误板:横晃 14 + 进场弹簧过冲 ~14 → 扣 18;真相板:砸下时放大 1.08 → 除掉
  const span0 = sfMaxWidth(position, vertical, ox, sc);
  const maxW = Math.max(360, span0 / 1.08);

  // 被划掉的话:每条各自排(一条最多两行),字号取各条里最小的,整块统一
  const wrongAvail = Math.max(300, span0 - 18) - 80; // 左边条 6 + 内边距 34/40
  const wrongFits = texts.map((s) => sfFit(sfWrongToks(s), wrongAvail, 44 / SF_WRONG_FS));
  const kW = Math.min(1, ...wrongFits.map((f) => f.k));
  const wfs = SF_WRONG_FS * kW;
  const wLineH = wfs * 1.15;
  const wrongLines = wrongFits.map((f) => f.lines);
  const lineW = (ln: SfTok[], k: number) => ln.reduce((w, x) => w + x.w, 0) * k;
  const wrongTextW = Math.max(0, ...wrongLines.flat().map((ln) => lineW(ln, kW)));
  const wrongW = n ? wrongTextW + 80 : 0;
  const wrongLineCount = wrongLines.map((ls) => ls.length);
  const hWFull = n ? 24 + 34 + 10 + wrongLineCount.reduce((a, b) => a + b, 0) * wLineH + 30 : 0;

  // 真相:有图用图;否则找 1–9 的数字放大 + 配同样多的短杠,没有数字就整句 96px
  const img = params.bImg?.trim() ?? "";
  const rightAvail = maxW - 74; // 左边条 6 + 内边距 34/34
  let chars = Array.from((bText ?? "").trim());
  let di = img ? -1 : sfFindDigit(chars);
  if (di >= 0) {
    // 数字两侧的空格去掉:参考作品数字左右用固定留白(14/18px),再加空格就散了
    const pre = chars.slice(0, di).join("").replace(/\s+$/, "");
    const post = chars.slice(di + 1).join("").replace(/^\s+/, "");
    chars = [...Array.from(pre), chars[di], ...Array.from(post)];
    di = Array.from(pre).length;
  }
  const digit = di >= 0 ? Number(chars[di]) : 0;
  const rToks: SfTok[] = chars.map((ch, i) =>
    i === di
      ? { s: ch, kind: "num", w: sfMeasure(ch, SF_NUM_FS, 800, SF_NUM_FONT, 0) + 32 }
      : { s: ch, kind: "c", w: sfMeasure(ch, SF_RIGHT_FS, 800, SF_FONT, 2) },
  );
  const rFit = img ? { k: 1, lines: [] as SfTok[][] } : sfFit(rToks, rightAvail, 44 / SF_RIGHT_FS);
  const kR = rFit.k;
  const rowH = (ln: SfTok[]) => (ln.some((x) => x.kind === "num") ? SF_NUM_FS : SF_RIGHT_FS) * kR;
  const rowGap = SF_RIGHT_FS * kR * 0.15;
  const imgW = Math.min(params.bImgW ?? 460, rightAvail);
  const imgH = imgW * (imgRatio || 0.4);
  const textH = img ? imgH : rFit.lines.reduce((h, ln, i) => h + rowH(ln) + (i ? rowGap : 0), 0);
  const rightTextW = img ? imgW : Math.max(0, ...rFit.lines.map((ln) => lineW(ln, kR)));
  // 短杠:参考作品 84×10、间距 14;数字大时按可用宽度收窄
  const tickGap = 14 * Math.max(kR, 0.6);
  const tickW = digit ? Math.max(14, Math.min(84 * Math.max(kR, 0.6), (rightAvail - tickGap * (digit - 1)) / digit)) : 0;
  const ticksW = digit ? digit * tickW + (digit - 1) * tickGap : 0;
  const rightW = Math.max(rightTextW, ticksW, sfMeasure("正确答案", 22, 600, SF_FONT, 4)) + 74;
  const hR = 26 + 34 + 2 + textH + (digit ? 22 + 40 : 0) + 34;

  // 纵向:错误板最后缩到 0.8 停在顶上(以左中为原点缩,视觉顶边 = y + 0.1h),真相板在它下面 32px
  const WRONG_Y1 = -hWFull * 0.1;
  const RIGHT_Y = n ? hWFull * 0.9 + 32 : 0;
  const H = RIGHT_Y + hR;
  const WRONG_Y0 = Math.max(0, (H - hWFull) / 2 - 30);
  const W = Math.max(wrongW, rightW);
  const right = position === "right";
  const center = position === "center" || position === "top" || position === "bottom";
  // 横版居中/顶部/底部:画面中间是人脸,整组挂到脸下方 y712–1060(底边贴 1060);
  // 竖版底部会压到下沉的人像,也照半让档挂到顶上 y96
  const below = center && !vertical;
  const anchorFix: CSSProperties = below
    ? ({ top: "auto", bottom: 20, ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 100%" } as CSSProperties)
    : vertical && position === "bottom"
      ? ({ top: 96, bottom: "auto", ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 0" } as CSSProperties)
      : {};
  // 高度兜底:横版整屏 / 脸下方那条带、竖版半让区(y96–700)放不下就整组缩小
  // 躲脸的那条(脸下带 / 半让线)按默认大小算,出画那条用真实 scale
  const faceH = vertical ? 700 - 96 - 16 : below ? 1060 - 712 : Infinity;
  const frameH = vertical ? 1920 - 96 - 48 : below ? 1060 - 48 : 1080 - 80;
  const maxH = Math.min(faceH, frameH / sc);
  const fit = Math.min(1, maxH / H);
  const dir = right ? -1 : 1; // 右侧锚点:进出场方向镜像
  const originX = right ? "100%" : center ? "50%" : "0";
  const alignStyle = (w: number): CSSProperties =>
    right ? { right: 0 } : center ? { left: (W - w) / 2 } : { left: 0 };

  /* ---------- 整体收场 ---------- */
  const pOut = sfInCubic(sfProg(t, T_OUT, T_END - T_OUT));
  const wrapOpacity = 1 - pOut;
  const wrapX = -70 * pOut * dir;

  /* ---------- 错误做法:进场 ---------- */
  const pIn = P(T0, 0, 0.55);
  const sIn = sfSpring(D(T0), 13, 7);
  const reveal = sfOutExpo(pIn);
  const S0 = n ? strikeAt(0) : Infinity;
  // 划掉瞬间:卡片被撞一下(每条划线各撞一次)
  let hitX = 0, hitR = 0, hitS = 1;
  for (let i = 0; i < n; i++) {
    const dS = D(strikeAt(i));
    hitX += sfShake(dS, 14, 58, 9);
    hitR += sfShake(dS, 0.9, 50, 10);
    if (dS > 0) hitS *= 1 - 0.035 * Math.exp(-14 * dS) * Math.max(0, Math.cos(dS * 30));
  }
  // 被推上去、缩小、变暗
  const dU = D(T_SLAM);
  const pUp = sfInOut(P(T_SLAM, -0.3, 0.38));
  const upKick = sfShake(dU, -10, 34, 8);
  const wy = sfMix(WRONG_Y0, WRONG_Y1, pUp) + upKick;
  const ws = sfMix(1, 0.8, pUp) * hitS;
  const wFade = sfMix(1, 0.78, pUp);
  const wBorder = sfRgb([107, 107, 112], [255, 72, 54], sfOutCubic(P(S0, 0, 0.15)) * (1 - 0.5 * pUp));
  // 后面几条:到点从下面浮上来,板子跟着往下长
  let hWNow = 24 + 34 + 10 + 30;
  texts.forEach((_, i) => {
    const g = i === 0 ? 1 : sfOutCubic(P(upAt(i), 0, 0.35));
    hWNow += wrongLineCount[i] * wLineH * g;
  });
  // 标签翻牌:常见说法 -> ✕ 错
  const fe = sfInOut(P(S0, 0.04, 0.26));
  const f2 = sfSpring(D(S0, 0.17), 22, 9);

  /* ---------- 正确答案:砸出来 ---------- */
  const rVisible = t >= T_SLAM - 0.02 / spd;
  const sp = sfSpring(dU, 16, 6.5);
  const panelScale = dU > 0 ? sfMix(1.08, 1, sp) : 1.08;
  const drop = dU > 0 ? sfMix(-24, 0, sp) : -24;
  const rOpacity = P(T_SLAM, 0, 0.08);
  // 数字:最后一个落地,更重;之后轻轻呼吸
  const d4 = D(T_SLAM, 0.06);
  const s4 = sfSpring(d4, 18, 6);
  const breathe = dU > 0.9 ? 1 + 0.025 * Math.sin(((dU - 0.9) * Math.PI * 2) / 1.7) : 1;
  const a1 = sfOutCubic(P(T_SLAM, 0, 0.22));
  const a2 = sfOutCubic(P(T_SLAM, 0.1, 0.25));
  // 冲击波:从数字(或图)扩散
  const dr = P(T_SLAM, 0.08, 0.6);
  // 一道高光扫过
  const pSheen = sfInOut(P(T_SLAM, 1.0, 0.9));

  // 冲击波圆心:数字中心(含真相板此刻的下落和缩放,和参考作品读 getBoundingClientRect 一致)
  let ringC: [number, number] | null = null;
  const rLeft = right ? W - rightW : center ? (W - rightW) / 2 : 0;
  const textTop = RIGHT_Y + 26 + 34 + 2;
  if (img) ringC = [rLeft + 6 + 34 + imgW / 2, textTop + imgH / 2];
  else if (digit) {
    let y = textTop;
    rFit.lines.forEach((ln, li) => {
      if (li) y += rowGap;
      let x = rLeft + 6 + 34;
      ln.forEach((tk) => {
        if (tk.kind === "num") {
          // 参考作品读的是数字此刻的包围盒(含放大 1.9 → 1 和下落),变换原点 50% 75%
          const h = SF_NUM_FS * kR, S4 = sfMix(1.9, 1, s4) * breathe;
          ringC = [x + 14 * kR + (tk.w * kR - 32 * kR) / 2, y + 0.75 * h * (1 - S4) + sfMix(-70, 0, s4) + 0.55 * h * S4];
        }
        x += tk.w * kR;
      });
      y += rowH(ln);
    });
  }
  if (ringC) {
    const ox0 = right ? rLeft + rightW : center ? rLeft + rightW / 2 : rLeft;
    const cy0 = RIGHT_Y + hR / 2;
    ringC = [ox0 + ((ringC as [number, number])[0] - ox0) * panelScale, cy0 + ((ringC as [number, number])[1] - cy0) * panelScale + drop];
  }

  const tag: CSSProperties = { position: "absolute", left: 0, top: 0, lineHeight: "34px", whiteSpace: "nowrap", transformOrigin: "50% 50%", backfaceVisibility: "hidden" };

  // 真相文字:数字前的字从左滑入、数字后的从右滑入,数字最后砸下
  let seenNum = false;
  const rightRows: ReactNode[] = rFit.lines.map((ln, li) => {
    const segs: ReactNode[] = [];
    let buf = "", bufAfter = seenNum;
    const flush = (key: string) => {
      if (!buf) return;
      const p = bufAfter ? a2 : a1;
      segs.push(
        <span key={key} style={{ fontSize: SF_RIGHT_FS * kR, display: "inline-block", whiteSpace: "pre", opacity: p, transform: `translateX(${(bufAfter ? 30 : -24) * (1 - p)}px)` }}>
          {buf}
        </span>,
      );
      buf = "";
    };
    ln.forEach((tk, i) => {
      if (tk.kind === "num") {
        flush(`a${i}`);
        seenNum = true;
        bufAfter = true;
        segs.push(
          <span key={`n${i}`} style={{
            fontSize: SF_NUM_FS * kR, color: acc, display: "inline-block", margin: `0 ${18 * kR}px 0 ${14 * kR}px`,
            fontFamily: SF_NUM_FONT, fontWeight: 800, transformOrigin: "50% 75%", letterSpacing: 0,
            textShadow: `0 0 40px color-mix(in srgb, ${acc} 35%, transparent)`,
            transform: `translateY(${sfMix(-70, 0, s4)}px) scale(${sfMix(1.9, 1, s4) * breathe})`,
            opacity: d4 > 0 ? P(T_SLAM, 0.06, 0.06) : 0,
          }}>{tk.s}</span>,
        );
      } else buf += tk.s;
    });
    flush("z");
    return (
      <div key={li} style={{ display: "flex", alignItems: "baseline", height: rowH(ln), marginTop: li ? rowGap : 0, whiteSpace: "nowrap" }}>
        {segs}
      </div>
    );
  });

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由下面照搬的滑出淡出负责,不叠两层
      // 右锚点从右边缘放大(右缘固定往左长);换卡居中时交给 CSS 的中心缩放
      style={{ ...offsetVars(params), ...anchorFix, opacity: 1, ...(right && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}
    >
      {/* 外框按最终版面占位,锚点不会随动画漂 */}
      <div style={{ position: "relative", width: W * fit, height: H * fit }}>
        <div
          data-fx-role="group"
          style={{
            position: "absolute", left: 0, top: 0, width: W, height: H,
            transform: `scale(${fit}) translateX(${wrapX}px)`, transformOrigin: "0 0", opacity: wrapOpacity, filter: bare ? BARE_SHADOW : undefined,
            fontFamily: SF_FONT, WebkitFontSmoothing: "antialiased",
          }}
        >
          {n > 0 && (
            <div
              style={{
                position: "absolute", top: wy, ...alignStyle(wrongW), height: hWNow, boxSizing: "border-box",
                padding: "24px 40px 30px 34px", borderLeft: `6px solid ${wBorder}`,
                background: bare ? undefined : "rgba(16, 16, 19, 0.86)", borderRadius: 6, boxShadow: bare ? undefined : "0 18px 50px rgba(0,0,0,0.35)",
                transformOrigin: `${originX} 50%`,
                opacity: Math.min(1, pIn * 3) * wFade,
                transform: `translateX(${(sfMix(-80, 0, sIn) + hitX) * dir}px) rotate(${hitR * dir}deg) scale(${ws})`,
                clipPath: right
                  ? `inset(-40px -20px -40px ${(1 - reveal) * 100}%)`
                  : `inset(-40px ${(1 - reveal) * 100}% -40px -20px)`,
              }}
            >
              <div style={{ position: "relative", height: 34, fontSize: 22, fontWeight: 600, letterSpacing: 4 }}>
                <span style={{ ...tag, color: bare ? "#e2e2e6" : "#a9a9b0", transform: `rotateX(${fe * 90}deg)`, opacity: fe < 0.5 ? 1 : 0 }}>常见说法</span>
                <span style={{
                  ...tag, left: -2, color: "#fff", background: SF_RED, padding: "0 12px", borderRadius: 3,
                  transform: `rotateX(${(1 - f2) * -90}deg) scale(${sfMix(1.25, 1, sfClamp(f2, 0, 1.2))})`,
                  opacity: D(S0, 0.17) >= 0 ? 1 : 0,
                }}>✕ 错</span>
              </div>
              <div data-fx-role="label" style={{ marginTop: 10 }}>
                {texts.map((_, i) => {
                  const sAt = strikeAt(i);
                  const first = i === 0;
                  const rise = first ? sfOutCubic(P(upAt(0), 0.12, 0.5)) : sfOutCubic(P(upAt(i), 0, 0.5));
                  const op = first ? 1 : sfOutCubic(P(upAt(i), 0, 0.25));
                  const pGrey = sfOutCubic(P(sAt, 0.12, 0.45));
                  return (
                    <div key={i} style={{ transform: `translateY(${18 * (1 - rise)}px)`, opacity: op, color: sfRgb([244, 244, 242], bare ? [205, 205, 210] : [150, 150, 156], pGrey) }}>
                      {wrongLines[i].map((ln, li) => {
                        const pStrike = sfOutExpo(P(sAt, li * 0.14, 0.2));
                        return (
                          <div key={li} style={{ position: "relative", width: lineW(ln, kW), height: wLineH, fontSize: wfs, fontWeight: 700, lineHeight: 1.15, whiteSpace: "pre", letterSpacing: 2 }}>
                            {ln.map((tk, j) =>
                              tk.kind === "dot" ? (
                                <span key={j} style={{ color: bare ? "#d4d4d8" : "#77777d", padding: "0 10px" }}>·</span>
                              ) : (
                                tk.s
                              ),
                            )}
                            <div style={{
                              position: "absolute", left: -14, right: -14, top: "54%", height: 9 * Math.max(kW, 0.8), marginTop: -4,
                              background: SF_RED, borderRadius: 5, transformOrigin: "0 50%", boxShadow: "0 0 18px rgba(255,72,54,0.55)",
                              transform: `rotate(-2.5deg) scaleX(${pStrike})`, opacity: pStrike > 0 ? 1 : 0,
                            }} />
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div
            style={{
              position: "absolute", top: RIGHT_Y, ...alignStyle(rightW), width: rightW, height: hR, boxSizing: "border-box",
              padding: "26px 34px 34px 34px", borderLeft: `6px solid ${acc}`, overflow: "hidden",
              background: bare ? undefined : "rgba(16, 16, 19, 0.86)", borderRadius: 6, boxShadow: bare ? undefined : "0 18px 50px rgba(0,0,0,0.35)",
              transformOrigin: `${originX} 50%`, visibility: rVisible ? "visible" : "hidden", opacity: rOpacity,
              transform: `translateY(${drop}px) scale(${panelScale})`, color: "#fff",
            }}
          >
            <div style={{
              position: "absolute", top: "-20%", bottom: "-20%", width: 120, left: 0, pointerEvents: "none", display: bare ? "none" : undefined,
              background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.13), rgba(255,255,255,0))",
              transform: `translateX(${sfMix(-200, rightW + 160, pSheen)}px) skewX(-18deg)`,
              opacity: pSheen > 0 && pSheen < 1 ? 1 : 0,
            }} />
            <div style={{ position: "relative", height: 34, fontSize: 22, fontWeight: 600, letterSpacing: 4 }}>
              <span style={{ ...tag, color: acc }}>正确答案</span>
            </div>
            <div data-fx-role="label" style={{ position: "relative", marginTop: 2, fontWeight: 800, letterSpacing: 2, lineHeight: 1, color: "#fff" }}>
              {img ? (
                <img
                  className="sf-b-img"
                  src={img}
                  alt={bText}
                  onLoad={(e) => {
                    const el = e.currentTarget;
                    if (el.naturalWidth) setImgRatio(el.naturalHeight / el.naturalWidth);
                  }}
                  style={{
                    display: "block", width: imgW,
                    transform: `translateY(${sfMix(-70, 0, s4) * 0.4}px) scale(${sfMix(1.25, 1, s4) * breathe})`,
                    opacity: d4 > 0 ? P(T_SLAM, 0.06, 0.06) : 0,
                  }}
                />
              ) : (
                rightRows
              )}
            </div>
            {digit > 0 && (
              <div style={{ display: "flex", gap: tickGap, marginTop: 22, height: 40, alignItems: "flex-end" }}>
                {Array.from({ length: digit }, (_, i) => {
                  const dI = D(T_SLAM, 0.42 + i * 0.12);
                  const sI = sfSpring(dI, 20, 8);
                  return (
                    <i key={i} style={{
                      display: "block", width: tickW, height: 10, background: acc, borderRadius: 2, transformOrigin: "0 50%",
                      transform: `scaleX(${Math.max(0, sI)})`, opacity: dI > 0 ? 1 : 0,
                    }} />
                  );
                })}
              </div>
            )}
          </div>

          {ringC && (
            <div style={{
              position: "absolute", left: ringC[0], top: ringC[1], width: 200, height: 200, borderRadius: "50%",
              border: `${sfMix(10, 1, dr)}px solid ${acc}`, margin: "-100px 0 0 -100px", pointerEvents: "none",
              transform: `scale(${sfMix(0.3, 1.9, sfOutCubic(dr))})`, opacity: dr > 0 && dr < 1 ? 0.9 * (1 - dr) : 0,
            }} />
          )}
        </div>
      </div>
    </div>
  );
}

export const strikeFlipDef: EffectDef<StrikeFlipParams> = {
  id: "strike-flip",
  vTier: "half",
  name: "StrikeFlip",
  description: "反转打脸卡 · 划掉常识,砸出真相",
  tags: ["逐条落位", "生长描画"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    aText: "旧认知 = 理所当然",
    aText2: "",
    aText3: "",
    bText: "划掉它,砸出反转",
    bImg: "",
    bImgW: 460,
    strikeAtMs: 1400,
    strikeStepMs: 1400,
    times: "",
    strikeTimes: "",
    bAt: 0,
    motion: "line",
    accent: "blue",
    ...GLASS_DEFAULTS,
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
        { label: "居中", value: "center" },
        { label: "顶部", value: "top" },
        { label: "底部", value: "bottom" },
        { label: "左列(左对齐)", value: "left" },
        { label: "右列(右对齐)", value: "right" },
      ],
    },
    { key: "aText", label: "被划掉的话 1(常识)", type: "text" },
    { key: "aText2", label: "被划掉的话 2(可空)", type: "text" },
    { key: "aText3", label: "被划掉的话 3(可空)", type: "text" },
    { key: "bText", label: "砸出的真相", type: "text" },
    { key: "bImg", label: "真相放图(如自家 logo;填了就用图)", type: "text" },
    { key: "bImgW", label: "图宽", type: "range", min: 160, max: 1200, step: 20, unit: "px" },
    { key: "times", label: "每条出现秒(| 分隔,踩台词开口;空 = 依次冒出)", type: "text" },
    { key: "strikeTimes", label: "每条划掉秒(| 分隔;空 = 按下面两个均匀推)", type: "text" },
    { key: "bAt", label: "真相砸下秒(0 = 最后一条划完 0.62s 后)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "strikeAtMs", label: "第 1 条何时划线(没填 strikeTimes 时用)", type: "range", min: 600, max: 8000, step: 100, unit: "ms" },
    { key: "strikeStepMs", label: "逐条划线间隔(没填 strikeTimes 时用)", type: "range", min: 400, max: 4000, step: 100, unit: "ms" },
    { key: "accent", label: "真相颜色", type: "select", options: ACCENT_OPTIONS },
    motionControl([
      { label: "红线划掉(原版)", value: "line" },
      { label: "乱涂抹掉 · 红色锯齿涂过去,旧话淡成背景", value: "scribble" },
      { label: "真相顶上来 · 旧话被往上挤小,真相从下面弹上来", value: "push" },
      { label: "真相砸下来 · 真相从大到小砸下,旧话被震一下", value: "slam" },
    ]),
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
  ],
  Component: withMotion(StrikeFlip, "line"),
};

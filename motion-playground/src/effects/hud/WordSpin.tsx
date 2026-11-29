import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useElapsed } from "../useAnimation";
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

export interface WordSpinParams {
  theme: "dark" | "light";
  position: "center" | "top" | "bottom";
  prefix: string;
  words: string; // 轮换词,| 分隔
  suffix: string;
  spinMs: number; // 每个词停留
  loop: boolean;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
}

/** Apple 发布会式词槽:固定句式,槽位垂直翻滚换词 */
function WordSpin(props: EffectProps<WordSpinParams>) {
  // 醒目 · 垫底板:整张换成「老虎机词槽板」,动法逐拍照搬隔离 Opus 的一次性作品(见 WordSpinPlate)。
  // 只在开了垫底板时走这里,关着时下面的原版 DOM 一点不变
  if (useEmph() === "plate") return <WordSpinPlate {...props} />;
  return <WordSpinOrig {...props} />;
}

function WordSpinOrig({ params, playToken }: EffectProps<WordSpinParams>) {
  const { position, prefix, words, suffix, spinMs, loop, accent } = params;
  const elapsed = useElapsed(playToken, 120000);
  const list = words.split("|").map((s) => s.trim()).filter(Boolean);
  const raw = Math.floor(Math.max(0, elapsed - 400) / spinMs);
  const idx = loop ? raw % list.length : Math.min(raw, list.length - 1);

  return (
    <div
      data-fx-role="group" className={`hud ${glassClass(params.glass)} ws hud-anchor hud-anchor--${position}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      <span className="ws-static">{prefix}</span>
      <span className="ws-slot">
        <span className="ws-reel" style={{ transform: `translateY(-${idx * 1.32}em)` }}>
          {list.map((w, i) => (
            <span data-fx-role="label" className="ws-word" key={i}>{w}</span>
          ))}
        </span>
      </span>
      <span className="ws-static">{suffix}</span>
    </div>
  );
}

/* ───────── 醒目 · 垫底板:老虎机词槽板(逐拍照搬隔离 Opus 原作 word-spin/board.html 的 renderAt) ───────── */

const wsClamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const wsEaseOut = (x: number) => 1 - Math.pow(1 - wsClamp(x, 0, 1), 3);
const wsEaseIn = (x: number) => Math.pow(wsClamp(x, 0, 1), 3);
const wsEaseInOut = (x: number) => {
  x = wsClamp(x, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const f2 = (n: number) => +n.toFixed(2);
const f3 = (n: number) => +n.toFixed(3);

// 带预备动作的阻尼弹簧:先往回缩一点,再弹过头落定(老虎机的「咔哒」感)
const WS_W0 = 2 * Math.PI * 3.1;
const WS_Z = 0.58;
const WS_WD = WS_W0 * Math.sqrt(1 - WS_Z * WS_Z);
const WS_ANT = 0.08;
const WS_PRE = 0.09;
function wsStep(t: number, t0: number) {
  if (t < t0 - WS_PRE) return 0;
  if (t < t0) return -WS_ANT * Math.sin((Math.PI / 2) * wsEaseInOut((t - t0 + WS_PRE) / WS_PRE));
  const tau = t - t0;
  const s = 1 - Math.exp(-WS_Z * WS_W0 * tau) * (Math.cos(WS_WD * tau) + ((WS_Z * WS_W0) / WS_WD) * Math.sin(WS_WD * tau));
  return -WS_ANT + (1 + WS_ANT) * s;
}

/* 排版量尺:估字宽(中日韩/全角 1em,大写 0.68,数字 0.6,空格 0.3,其余 0.56),只用来定断行/字号 */
const wsGlyph = (ch: string) =>
  /[⺀-￿]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : /[0-9]/.test(ch) ? 0.6 : ch === " " ? 0.3 : 0.56;
const wsTextW = (s: string, fs: number, lsPx: number) => Array.from(s).reduce((w, ch) => w + wsGlyph(ch) * fs + lsPx, 0);
const wsIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const WS_NO_HEAD = /[,.!?;:、,。!?;:」』)】》%…·]/;
/** 一分为二:不拆英文词、标点不放行首,挑两行最均衡的断点 */
function wsSplit2(s: string): [string, string] | null {
  const cs = Array.from(s);
  let best: [string, string] | null = null;
  let bestW = Infinity;
  for (let i = 1; i < cs.length; i++) {
    if (wsIsWord(cs[i - 1]) && wsIsWord(cs[i])) continue;
    if (WS_NO_HEAD.test(cs[i])) continue;
    const a = cs.slice(0, i).join("").trimEnd();
    const b = cs.slice(i).join("").trimStart();
    if (!a || !b) continue;
    const w = Math.max(wsTextW(a, 1, 0), wsTextW(b, 1, 0));
    if (w < bestW) (bestW = w), (best = [a, b]);
  }
  return best;
}
/** 定字号和断行:单行原字号 → 单行微缩到 oneLineMin → 两行(从原字号往下缩到 min) → min 字号贪心多行兜底 */
function wsFit(s: string, maxW: number, base: number, oneLineMin: number, min: number, lsPx: number) {
  for (let fs = base; fs >= oneLineMin; fs--) if (wsTextW(s, fs, lsPx) <= maxW) return { fs, lines: [s] };
  const two = wsSplit2(s);
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(wsTextW(two[0], fs, lsPx), wsTextW(two[1], fs, lsPx)) <= maxW) return { fs, lines: two as string[] };
  // 兜底按「词」贪心折行:英文词整个搬到下一行(单个词比一行还宽才拆字母),标点不放行首
  const toks = s.match(/[A-Za-z0-9]+|\s+|./gu) ?? [];
  const lines: string[] = [];
  let cur = "";
  const push = () => {
    if (cur.trim()) lines.push(cur.trim());
    cur = "";
  };
  toks.forEach((tk) => {
    if (cur && wsTextW((cur + tk).trimEnd(), min, lsPx) > maxW && !WS_NO_HEAD.test(tk)) {
      push();
      if (/^\s+$/.test(tk)) return;
    }
    if (wsTextW(tk, min, lsPx) > maxW) {
      Array.from(tk).forEach((ch) => {
        if (cur && wsTextW(cur + ch, min, lsPx) > maxW) push();
        cur += ch;
      });
    } else cur += tk;
  });
  push();
  return { fs: min, lines };
}

/**
 * 板子(缩放前)最大宽:横版不越过人脸线(左锚右边缘 ≤ x700、右锚左边缘 ≥ x1220),
 * 居中/顶部压在脸的高度上时限宽;竖版左右各留 48 不出画。按锚点缩放原点把 scale/offsetX 算进去。
 * 横版人脸线只按默认位置(offsetX=0)算:手动拖开就锁住卡宽只平移,拖动后只防出画(离边 48)。
 */
function wsMaxWidth(vertical: boolean, position: string, s: number, ox: number) {
  s = Math.max(0.2, s);
  if (vertical) return wsWidthWithin(1080, position, s, ox, false);
  // 横版居中已整块挪到人脸下方(y≥712),不再按人脸限宽
  // 人脸线只按默认大小(scale=1)、默认位置算:用户拉大就真的变大;按真实大小/偏移只防出画
  return Math.min(wsWidthWithin(1920, position, 1, 0, position !== "center"), wsWidthWithin(1920, position, s, ox, false));
}

/** face=true 时按人脸线限宽,false 时只按离画面边 48 不出画 */
function wsWidthWithin(SW: number, position: string, s: number, ox: number, face: boolean) {
  const M = 48;
  const FACE = 700;
  if (position === "left" || position === "top-left") {
    const limitX = face ? FACE : SW - M;
    return (limitX - 120 - ox) / s;
  }
  if (position === "right" || position === "top-right") {
    // 右锚点:根元素 transformOrigin 在右边,右缘固定 = SW−120+ox,左缘 = 右缘 − W·s(放大只往左长)
    const limitX = face ? SW - FACE : M;
    return (SW - 120 + ox - limitX) / s;
  }
  const cx = SW / 2 + ox;
  let half = Math.min(cx - M, SW - M - cx);
  if (face && position !== "bottom") {
    if (cx <= FACE) half = Math.min(half, FACE - cx);
    else if (cx >= SW - FACE) half = Math.min(half, cx - (SW - FACE));
    else half = Math.min(half, 500);
  }
  return Math.max(200, (2 * half) / s);
}

const WS_PAD = 34; // 左右内边距(参考作品 PAD_L/PAD_R)
const WS_WORD_FS = 76;
const WS_WORD_LS = 1;
const WS_PRE_FS = 30;
const WS_SUF_FS = 40;
const WS_SAFE = 0.96; // 进场展开会弹过头到 1.04,留出这点余量

/** 前缀里的英文/数字词加粗纯白(参考作品 <b>ChatCut</b>能读懂) */
function wsRich(line: string) {
  return line.split(/([A-Za-z0-9][A-Za-z0-9 .\-_]*[A-Za-z0-9]|[A-Za-z0-9])/).map((seg, i) =>
    i % 2 === 1 ? (
      <b key={i} style={{ fontWeight: 700, color: "#fff" }}>{seg}</b>
    ) : (
      seg
    ),
  );
}

function WordSpinPlate({ params, playToken }: EffectProps<WordSpinParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板,左侧色条/刻度/词槽是内容保留
  const { position, prefix, words, suffix, accent, loop } = params;
  const t = useCardElapsed(params as { __t?: number; __start?: number }, playToken);
  const spd = usePlateSpeed(); // 动画速度:换词时刻(spinMs 排程)秒数不动,每次换词/进场/退场动作本身按它加快
  const te = t * spd; // 卡内时间(按 1 倍速计),给进场这类从 0 起的动作
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.orange;
  const accA = (a: number) => `color-mix(in srgb, ${acc} ${f2(wsClamp(a, 0, 1) * 100)}%, transparent)`;
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number };
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const dur = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const finite = Number.isFinite(dur);
  const spin = Math.max(0.2, (Number(params.spinMs) || 900) / 1000);

  const list = words.split("|").map((w) => w.trim()).filter(Boolean);
  if (!list.length) list.push(" ");
  const n = list.length;
  const pre = (prefix ?? "").trim();
  const suf = (suffix ?? "").trim();

  /* ── 版面:先换行再缩,最宽不越安全区 ── */
  // 锁住版式(默认):词槽宽和断行按没拖动时算,拖到哪样子都不变;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const fitMaxW = wsMaxWidth(vertical, position, cardScale, params.offsetX ?? 0) * WS_SAFE;
  const Wmax = Math.max(260, params.reflowOnDrag ? fitMaxW : wsMaxWidth(vertical, position, cardScale, 0) * WS_SAFE);
  const content = Wmax - 2 * WS_PAD;
  const ticksW = 10 * n + 18 + 6 * (n - 1); // 当前那格 10→28
  // 后缀:放在词槽同一行、跟在词后面;同一行挤不下(词的位置少于一半)就落到词槽下面一行
  const sufInlineW = suf ? wsTextW(suf, WS_SUF_FS, 0) + 14 : 0;
  let sufInline = !!suf && content - sufInlineW >= content * 0.5;
  let wordMaxW = sufInline ? content - sufInlineW : content;
  let fits = list.map((w) => wsFit(w, wordMaxW, WS_WORD_FS, 64, 44, WS_WORD_LS));
  if (sufInline && fits.some((f) => f.lines.length > 1)) {
    sufInline = false;
    wordMaxW = content;
    fits = list.map((w) => wsFit(w, wordMaxW, WS_WORD_FS, 64, 44, WS_WORD_LS));
  }
  const sufFit = suf && !sufInline ? wsFit(suf, content, WS_PRE_FS, 28, 22, 0) : null;
  const sufFs = sufInline ? Math.min(WS_SUF_FS, Math.round(Math.min(...fits.map((f) => f.fs)) * 0.53)) : WS_SUF_FS;

  // 前缀:先试和右上刻度同一行;要折行时让出整行宽,刻度挪到前缀上方的留白里
  let preFit = pre ? wsFit(pre, Math.max(120, content - 28 - ticksW), WS_PRE_FS, 28, 22, 0.5) : { fs: WS_PRE_FS, lines: [] as string[] };
  const preWide = preFit.lines.length > 1;
  if (preWide) preFit = wsFit(pre, content, WS_PRE_FS, 28, 22, 0.5);
  const ticksTop = preWide ? 12 : 45;
  const preLH = (preFit.fs * 40) / 30;
  const preW = pre ? Math.max(...preFit.lines.map((l) => wsTextW(l, preFit.fs, 0.5))) : 0;
  const preRows = Math.max(1, preFit.lines.length);

  const rows = fits.map((f) => {
    const multi = f.lines.length > 1;
    const lh = multi ? f.fs * 1.12 : (f.fs * 100) / 76;
    const h = multi ? f.lines.length * lh + f.fs * 0.3 : lh;
    const lastW = wsTextW(f.lines[f.lines.length - 1], f.fs, WS_WORD_LS);
    const maxW = Math.max(...f.lines.map((l) => wsTextW(l, f.fs, WS_WORD_LS)));
    return { ...f, multi, lh, h, lastW, maxW };
  });
  const LINE = Math.max(...rows.map((r) => r.h)); // 词槽窗口高 = 滚轮一格
  const winTop = 28 + preRows * preLH + 8;
  const sufBelowH = sufFit ? sufFit.lines.length * sufFit.fs * 1.3 + 4 : 0;
  const plateH = winTop + LINE + 20 + sufBelowH;
  const sufW = sufInline ? wsTextW(suf, sufFs, 0) + 14 : 0;
  const sufBelowW = sufFit ? Math.max(...sufFit.lines.map((l) => wsTextW(l, sufFit.fs, 0))) : 0;
  // 内容区不窄于 200:词和前缀都只有一两个字时板子别缩成一个小方块
  const plateW = rows.map((r) => WS_PAD + Math.max(Math.min(200, content), r.maxW + sufW, preWide ? Math.max(preW, ticksW) : preW + 28 + ticksW, sufBelowW) + WS_PAD);
  const boxW = Math.max(...plateW);
  // 锁住版式时拖到边上不重排,整张卡等比缩小
  const fitX = lockFit(params.reflowOnDrag, fitMaxW, wsMaxWidth(vertical, position, cardScale, 0) * WS_SAFE, boxW);

  /* ── 时间表(参考作品 STEPS = 0.10 进场 / 每 spinMs 换词 / 结束前 0.34s 词滚出) ── */
  const exitAt = finite ? dur - 0.34 / spd : Infinity;
  const changes: number[] = [];
  if (n > 1) {
    const horizon = finite ? exitAt - 0.6 : t + 2;
    for (let k = 1; k * spin <= horizon; k++) {
      if (!loop && k > n - 1) break;
      changes.push(k * spin);
    }
  }
  const settle = [0.1 / spd, ...changes]; // 每一拍落定一个词(第 i 拍 = 第 i 个虚拟词)
  const steps = finite ? [...settle, exitAt] : settle;
  const E = settle.length; // 虚拟词 0..E-1 会露面;E 及以后是滚出后的空槽
  const reel = (tt: number) => steps.reduce((p, t0) => p + wsStep(t0 + (tt - t0) * spd, t0), -1);
  const wordOf = (j: number) => ((j % n) + n) % n;

  const p = reel(t);
  const dt = 1 / 120;
  const v = (reel(t + dt) - reel(t - dt)) / (2 * dt); // 速度,做竖向拖影
  const pc = wsClamp(p, -0.12, E - 1 + 0.12);

  // 底板宽度跟随当前词(允许轻微外推,让底板跟着弹簧一起晃)
  const wAt = (x: number) => {
    if (n === 1) return plateW[0];
    const i = loop ? Math.max(0, Math.floor(x)) : wsClamp(Math.floor(x), 0, n - 2);
    const f = x - i;
    const a = plateW[wordOf(i)];
    const b = plateW[wordOf(i + 1)];
    return a + (b - a) * f;
  };
  const lastWAt = (x: number) => {
    if (n === 1) return rows[0].lastW;
    const i = loop ? Math.max(0, Math.floor(x)) : wsClamp(Math.floor(x), 0, n - 2);
    const f = x - i;
    const a = rows[wordOf(i)].lastW;
    const b = rows[wordOf(i + 1)].lastW;
    return a + (b - a) * f;
  };

  // 底板:左侧锚定;进场从左展开(阻尼弹出),收走往左收
  let open = 1 - Math.exp(-9 * Math.max(0, te)) * Math.cos(7 * Math.max(0, te));
  open = t <= 0 ? 0 : wsClamp(open, 0, 1.04);
  const close = finite ? wsEaseIn(((t - (dur - 0.28 / spd)) * spd) / 0.26) : 0;
  const w = wAt(pc);
  const plateOp = wsClamp(te / 0.12, 0, 1) * (1 - close) * (1 - close);
  const plateY = (1 - wsEaseOut(te / 0.45)) * 18 + close * 10;

  // 左侧色条:先长出来,每次换词落定闪一下
  let flash = 0;
  for (const t0 of changes) {
    const a = (t - t0) * spd - 0.08;
    if (a > 0) flash = Math.max(flash, Math.exp(-a * 9));
  }

  // 固定前缀 / 刻度:进场上浮淡入,结束前淡出
  const pin = wsEaseOut((te - 0.08) / 0.4);
  const pinOut = finite ? 1 - wsEaseIn(((t - (dur - 0.38 / spd)) * spd) / 0.2) : 1;

  // 进度刻度:当前词那格变长变亮,跟着滚轮连续变化(循环时首尾相接)
  const pt = Math.max(p, -0.12);
  const ptc = Math.min(pt, E - 1 + 0.12);
  const ticks: { x: number; w: number; bg: string }[] = [];
  let tx = 0;
  for (let i = 0; i < n; i++) {
    let d = Math.abs(ptc - i);
    if (loop && ptc >= 0) {
      const m = ((ptc % n) + n) % n;
      const dd = Math.abs(m - i);
      d = Math.min(dd, n - dd);
    }
    const act = wsClamp(1 - d, 0, 1);
    const tw = 10 + 18 * act;
    ticks.push({
      x: tx,
      w: tw,
      bg:
        act > 0.01
          ? `rgba(255,${Math.round(248 - 63 * act)},${Math.round(236 - 180 * act)},${f3(0.22 + 0.78 * act)})`
          : "rgba(255,248,236,0.22)",
    });
    tx += tw + 6;
  }

  // 词槽滚轮:位置 = (序号 − p) × 行高;速度越大拖影越长
  const speed = Math.abs(v);
  const dir = v >= 0 ? 1 : -1;
  const smear = Math.min((28 * LINE) / 100, (speed * LINE) / 60 / 3);
  const core = wsClamp(1 - speed * 0.045, 0.45, 1);
  const shadow =
    smear > 0.6
      ? [1, 2, 3, 4].map((g) => `0 ${f2(dir * smear * g)}px 0 ${accA(0.32 / g)}`).join(",")
      : "none";
  const reelEls: { j: number; y: number }[] = [];
  for (let j = Math.floor(p) - 1; j <= Math.floor(p) + 2; j++) {
    if (j < 0 || j >= E) continue;
    const y = (j - p) * LINE;
    if (Math.abs(y) > LINE * 1.3) continue;
    reelEls.push({ j, y });
  }

  // 下划线:词落定后从左画出,换词前先收回
  let cur = -1;
  for (let s = 0; s < settle.length; s++) if (t >= settle[s]) cur = s;
  let u = 0;
  let ulW = 0;
  let ulTop = 0;
  if (cur >= 0) {
    const tl = settle[cur];
    const next = cur + 1 < steps.length ? steps[cur + 1] : Infinity;
    u = wsEaseOut(((t - tl) * spd - 0.16) / 0.38) * (1 - wsEaseIn(((t - next) * spd + WS_PRE + 0.1) / 0.12));
    const r = rows[wordOf(cur)];
    ulW = r.lastW;
    ulTop = winTop + (r.h - r.lines.length * r.lh) / 2 + (LINE - r.h) / 2 + (r.lines.length - 0.5) * r.lh + 0.585 * r.fs;
  }
  u = wsClamp(u, 0, 1);

  // 后缀(同一行):跟在当前词后面,随滚轮在两个词宽之间滑
  const r0 = rows[0];
  const sufX = WS_PAD + lastWAt(pc) + 14;
  const sufTop = winTop + LINE / 2 + 0.44 * r0.fs - sufFs * 0.94;
  const textOp = f3(pin * pinOut);

  // 横版居中会压脸:整块挪到人脸下方,上缘挂在 y=712(锚点改成顶挂、绕上缘中点缩放),offset 照常叠加;
  // 脸下方那条带(712~1040)放不下时最后才整块缩小
  const below = !vertical && position === "center";
  // 脸下方那条带只按默认大小算;用户拉大后按真实大小只防出画:往下长出画就整块上移,上下都放不下才缩
  const sReal = Math.max(0.2, cardScale);
  const fitK1 = Math.min(1, (1080 - 40 - 712) / plateH);
  const fitK = below ? Math.min(fitK1, (1080 - 96) / (plateH * sReal)) : 1;
  const oyB = params.offsetY ?? 0;
  const belowTop = 712 - Math.max(0, 712 + oyB + plateH * sReal * fitK - Math.max(1080 - 48, 712 + oyB + plateH * fitK1));
  const anchorFix = below
    ? ({ top: belowTop, bottom: "auto", ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 0" } as CSSProperties)
    : null;

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场由下面照搬的「词滚出 + 底板向左收走」负责,不叠两层
      // 右侧类锚点(面板无此选项,参数覆盖才会走到)从右边缘缩放,纵向保持中心;换卡居中时交给 hud.css
      style={{ ["--hud-acc" as string]: acc, ...offsetVars(params), ...anchorFix, ...(finite ? { opacity: 1 } : null), transformOrigin: ((position as string) === "right" || (position as string) === "top-right") && (params as { centerOnStage?: boolean }).centerOnStage !== true ? "right center" : anchorFix?.transformOrigin }}
    >
      {/* 外框按最宽那个词占位:底板左侧锚定、宽度在框里弹性伸缩,锚点不随词长漂 */}
      <div style={{ position: "relative", width: Math.ceil(boxW) * fitX, height: Math.ceil(plateH) * fitX }}>
      <div style={{ transformOrigin: "0 0", transform: fitX < 1 ? `scale(${fitX.toFixed(4)})` : undefined }}>
      <div style={{ position: "relative", width: Math.ceil(boxW), height: Math.ceil(plateH), ...(fitK < 1 ? { transform: `scale(${fitK.toFixed(4)})`, transformOrigin: "50% 0" } : null) }}>
        <div
          data-fx-role="group"
          style={{
            position: "absolute", left: 0, top: 0, height: plateH, width: f2(w * open * (1 - close * 0.35)),
            boxSizing: "border-box", borderRadius: 20, overflow: "hidden",
            background: bare ? undefined : "linear-gradient(160deg, rgba(30,27,23,0.90), rgba(14,13,12,0.88))",
            boxShadow: bare ? undefined : "0 18px 50px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.07)",
            filter: bare ? BARE_SHADOW : undefined,
            opacity: f3(plateOp),
            transform: `translateY(${f2(plateY)}px)`,
            clipPath: `inset(0 ${f2(close * 100)}% 0 0 round 20px)`,
            fontFamily: 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)',
            textShadow: "none",
          }}
        >
          {/* 左侧色条 */}
          <div
            style={{
              position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: acc, transformOrigin: "50% 0",
              transform: `scaleY(${f3(wsEaseOut(te / 0.35))})`,
              filter: `brightness(${f3(1 + flash * 0.6)})`,
              boxShadow: `0 0 ${f2(flash * 18)}px ${accA(flash * 0.8)}`,
            }}
          />
          {/* 固定前缀 */}
          {pre && (
            <div
              style={{
                position: "absolute", left: WS_PAD, top: 28, fontSize: preFit.fs, fontWeight: 500, letterSpacing: 0.5,
                lineHeight: `${f2(preLH)}px`, whiteSpace: "nowrap", color: bare ? "rgba(255,248,236,0.9)" : "rgba(255,248,236,0.78)",
                opacity: textOp, transform: `translateY(${f2((1 - pin) * 14)}px)`,
              }}
            >
              {preFit.lines.map((l, i) => (
                <div key={i}>{wsRich(l)}</div>
              ))}
            </div>
          )}
          {/* 进度刻度(右上,跟着底板右边走) */}
          <div style={{ position: "absolute", top: ticksTop, right: 30, height: 6, width: f2(tx), opacity: textOp }}>
            {ticks.map((k, i) => (
              <div key={i} style={{ position: "absolute", top: 0, height: 6, borderRadius: 3, left: f2(k.x), width: f2(k.w), background: k.bg }} />
            ))}
          </div>
          {/* 词槽窗口:上下渐隐遮罩 */}
          <div
            style={{
              position: "absolute", left: WS_PAD, right: 0, top: f2(winTop), height: f2(LINE), overflow: "hidden",
              WebkitMaskImage: "linear-gradient(to bottom, transparent 0, #000 18%, #000 82%, transparent 100%)",
              maskImage: "linear-gradient(to bottom, transparent 0, #000 18%, #000 82%, transparent 100%)",
            }}
          >
            {reelEls.map(({ j, y }) => {
              const r = rows[wordOf(j)];
              return (
                <div
                  key={j}
                  data-fx-role="label"
                  style={{
                    position: "absolute", left: 0, top: 0, height: f2(LINE), display: "flex", flexDirection: "column", justifyContent: "center",
                    fontSize: r.fs, fontWeight: 700, letterSpacing: WS_WORD_LS, whiteSpace: "nowrap", lineHeight: `${f2(r.lh)}px`,
                    transform: `translateY(${f2(y)}px)`, color: accA(core), textShadow: shadow,
                  }}
                >
                  {r.lines.map((l, i) => (
                    <div key={i}>{l}</div>
                  ))}
                </div>
              );
            })}
          </div>
          {/* 后缀 */}
          {suf && sufInline && (
            <div
              style={{
                position: "absolute", left: f2(sufX), top: f2(sufTop), fontSize: sufFs, lineHeight: `${sufFs}px`, fontWeight: 600,
                whiteSpace: "nowrap", color: bare ? "rgba(255,248,236,0.9)" : "rgba(255,248,236,0.78)", opacity: textOp,
              }}
            >
              {wsRich(suf)}
            </div>
          )}
          {sufFit && (
            <div
              style={{
                position: "absolute", left: WS_PAD, top: f2(winTop + LINE + 10), fontSize: sufFit.fs, lineHeight: 1.3, fontWeight: 500,
                whiteSpace: "nowrap", color: bare ? "rgba(255,248,236,0.9)" : "rgba(255,248,236,0.78)", opacity: textOp,
              }}
            >
              {sufFit.lines.map((l, i) => (
                <div key={i}>{wsRich(l)}</div>
              ))}
            </div>
          )}
          {/* 下划线 */}
          <div
            style={{
              position: "absolute", left: WS_PAD, top: f2(ulTop), height: 4, borderRadius: 2, background: acc, transformOrigin: "0 50%",
              width: f2(ulW), transform: `scaleX(${f3(u)})`, opacity: f3(wsClamp(u * 1.5, 0, 0.9)),
            }}
          />
        </div>
      </div>
      </div>
      </div>
    </div>
  );
}

export const wordSpinDef: EffectDef<WordSpinParams> = {
  id: "word-spin",
  vTier: "half",
  name: "WordSpin",
  description: "词槽轮换 · 固定句式垂直翻滚换词",
  tags: ["翻转轮换"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    prefix: "一句话轮换",
    words: "多种能力|多个场景|一串亮点|不同人群",
    suffix: "",
    spinMs: 900,
    loop: true,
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
        { label: "居中", value: "center" },
        { label: "顶部", value: "top" },
        { label: "底部", value: "bottom" },
      ],
    },
    { key: "prefix", label: "句式前半", type: "text" },
    { key: "words", label: "轮换词(| 分隔)", type: "text" },
    { key: "suffix", label: "句式后半(可空)", type: "text" },
    { key: "spinMs", label: "每词停留", type: "range", min: 400, max: 2400, step: 100, unit: "ms" },
    { key: "loop", label: "循环播放", type: "toggle" },
    { key: "accent", label: "槽位颜色", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: WordSpin,
};

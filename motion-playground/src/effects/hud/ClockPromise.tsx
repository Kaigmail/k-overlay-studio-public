import type { EffectDef, EffectProps } from "../types";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { VecIcon, hasVecIcon } from "./vecIcons";
import { ACCENT_OPTIONS, ACCENT_VAR, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, THEME_OPTIONS } from "./accent";
import { clamp01, easeOut, secList, spring } from "./libraryKinetic";

export interface ClockPromiseParams {
  theme: "dark" | "light";
  position: "top" | "center";
  /** 秒表旁的大数字(如 2) */
  num: string;
  /** 数字后的单位(如 分钟) */
  unit: string;
  /** 第二行的一句(如 给你讲明白) */
  line: string;
  /** 最后砸下的主角词(如产品名) */
  word: string;
  /** 卡点(相对本卡 start,秒):秒表+数字 | 第二行 | 主角词 */
  times: string;
  /** 新动效:数字左边的图标。stopwatch = 秒表(默认);填图标库名字换图标;留空不显示 */
  icon?: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
}

const px = (v: number) => `${v.toFixed(1)}px`;

/**
 * 限时讲明白:秒表弹出、指针扫一圈、数字从下滚上来 →「给你讲明白」滑入 →
 * 主角词大写从大砸到位、下划线扫过。全部按时间轴逐帧算,预览和导出一致。
 */
function ClockPromiseClassic({ params, playToken }: EffectProps<ClockPromiseParams>) {
  const { position, num, unit, line, word, accent } = params;
  const t = useCardElapsed(params, playToken);
  const [numAt = 0.1, lineAt = 0.7, wordAt = 1.4] = secList(params.times);
  const A = t - numAt;
  const L = t - lineAt;
  const W = t - wordAt;
  const pop = spring(A, 12, 18);
  // 指针 0.9s 扫一整圈,进度弧跟着填满,之后停在 12 点
  const sweep = easeOut(clamp01(A / 0.9));
  const ang = sweep * 360;
  const r = 38;
  const arc = 2 * Math.PI * r;
  const numP = spring(A - 0.12, 11, 16);
  const wordS = W >= 0 ? 1 + 1.3 * Math.exp(-9 * W) : 0;
  const under = easeOut(clamp01((W - 0.15) / 0.35));

  return (
    <div
      data-fx-role="group"
      className={`hud ckp hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="ckp-top" style={{ opacity: clamp01(A / 0.12) }}>
        <span className="ckp-watch" style={{ transform: `scale(${pop.toFixed(3)}) rotate(${(A < 0.9 ? Math.sin(A * 30) * 6 * (1 - sweep) : 0).toFixed(1)}deg)` }}>
          <svg viewBox="0 0 100 100" width="120" height="120" aria-hidden>
            <rect x="44" y="4" width="12" height="10" rx="3" fill="currentColor" />
            <rect x="74" y="14" width="10" height="8" rx="2" fill="currentColor" transform="rotate(40 79 18)" />
            <circle cx="50" cy="56" r={r + 6} fill="none" stroke="currentColor" strokeWidth="6" />
            <circle
              cx="50"
              cy="56"
              r={r}
              fill="none"
              stroke="var(--hud-acc)"
              strokeWidth="10"
              strokeDasharray={`${(arc * sweep).toFixed(2)} ${arc.toFixed(2)}`}
              transform="rotate(-90 50 56)"
            />
            <line x1="50" y1="56" x2="50" y2="26" stroke="currentColor" strokeWidth="5" strokeLinecap="round" transform={`rotate(${ang.toFixed(1)} 50 56)`} />
            <circle cx="50" cy="56" r="5" fill="currentColor" />
          </svg>
        </span>
        <span className="ckp-num" style={{ transform: `translateY(${px((1 - numP) * 60)})`, opacity: clamp01((A - 0.12) / 0.15) }}>
          {num}
        </span>
        <span data-fx-role="label" className="ckp-unit" style={{ opacity: clamp01((A - 0.25) / 0.2) }}>
          {unit}
        </span>
      </div>
      {line && L >= 0 && (
        <div data-fx-role="label" className="ckp-line" style={{ opacity: clamp01(L / 0.15), transform: `translateX(${px((1 - spring(L, 12, 16)) * -50)})` }}>
          {line}
        </div>
      )}
      {word && W >= 0 && (
        <div className="ckp-wordwrap">
          <span className="ckp-word" style={{ transform: `scale(${wordS.toFixed(3)})`, opacity: clamp01(W / 0.08) }}>
            {word}
          </span>
          <i className="ckp-under" style={{ transform: `scaleX(${under.toFixed(3)})` }} />
        </div>
      )}
    </div>
  );
}

/* ── 新动效版「限时讲明白」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   深色底板从左上角弹开、高度跟着内容一行行长出来 → 秒表按钮按下、指针一格格跳、橙色进度环走满一圈
   → 数字滚轮从 N+3 滚到 N 过冲落定,单位滑入 →「第二行」逐字上浮去模糊
   → 主角词逐字砸下压扁回弹,整卡轻震、底部光晕亮起、下划线扫过
   → 最后 0.4s 自下而上逐层淡出,底板向上收起。全部画面是 t 的纯函数;只用行内样式 / SVG 属性 */
const CK = {
  W: 384, // 参考作品卡宽
  maxW: 560, // 居中/顶部锚点压在画面中间,内容再长也不放更宽(先换行再缩字)
  numFs: 138, numRow: 148, numL: 126,
  unitFs: 40, lineFs: 40, wordFs: 132,
  OUTLEN: 0.4,
};
const CK_MARGIN = 48;
const CK_LOW_TOP = 712; // 横版居中压脸:卡挪到人脸下方,上沿 y712
const CK_LOW_ROOM = 1080 - 40 - CK_LOW_TOP; // 底边离画面底 ≥ 40
const CK_SAFE = 0.96; // 字宽是估算的,留一点余量
const ckClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const ckProg = (t: number, s: number, d: number) => ckClamp((t - s) / d, 0, 1);
const ckEaseOut = (p: number) => 1 - Math.pow(1 - p, 3);
const ckEaseIn = (p: number) => p * p * p;
const ckEaseInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
/** 阻尼弹簧:0→1,带过冲(参考作品原式) */
const ckSpring = (t: number, freq: number, damp: number) => (t <= 0 ? 0 : 1 - Math.exp(-damp * t) * Math.cos(freq * t));

/* ── 排版:先换行(最多两行,自然断开)再缩字号 ── */
const ckWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const ckWordCh = (c: string) => /[A-Za-z0-9]/.test(c);
/** 估算字宽(em)。heavy=粗黑体大写更宽 */
const ckEm = (c: string, heavy = false) =>
  ckWide(c) ? 1 : c === " " ? 0.3 : /[A-Z]/.test(c) ? (heavy ? 0.74 : 0.68) : /[0-9]/.test(c) ? 0.62 : /[a-z]/.test(c) ? (heavy ? 0.6 : 0.56) : 0.4;
const ckW = (cs: string[], fs: number, ls: number, heavy = false) => cs.reduce((w, c) => w + ckEm(c, heavy) * fs + ls, 0);
const ckTrim = (cs: string[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
/** 断两行:不拆英文单词、行首不放标点,挑两行最均衡的位置 */
function ckSplit2(cs: string[], heavy: boolean): [string[], string[]] | null {
  const w = cs.map((c) => ckEm(c, heavy));
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    if (ckWordCh(cs[i - 1]) && ckWordCh(cs[i])) continue;
    if (/[，。、！？：；,.!?:;）)」』》]/.test(cs[i])) continue;
    const cost = Math.max(acc, total - acc) * (cs[i - 1] === " " || cs[i] === " " ? 0.97 : 1);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  return best ? [ckTrim(cs.slice(0, best.at)), ckTrim(cs.slice(best.at))] : null;
}
/** 下限字号两行还放不下时按宽度贪心折行(英文单词整个挪行) */
function ckGreedy(cs: string[], fs: number, ls: number, maxW: number, heavy: boolean) {
  const units: string[][] = [];
  cs.forEach((c, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && ckWordCh(cs[i - 1]) && ckWordCh(c)) last.push(c);
    else units.push([c]);
  });
  const lines: string[][] = [];
  let cur: string[] = [];
  units.forEach((u) => {
    if (cur.length && ckW([...cur, ...u], fs, ls, heavy) > maxW) {
      lines.push(ckTrim(cur));
      cur = u[0] === " " ? [] : [...u];
    } else cur.push(...u);
  });
  if (cur.length) lines.push(ckTrim(cur));
  return lines.filter((l) => l.length);
}
/** 单行原字号 → 单行缩到 oneMin → 两行(原字号往下缩到 min) → min 字号多行兜底;ls 是每字额外像素(随字号缩放) */
function ckFit(text: string, maxW: number, base: number, oneMin: number, min: number, lsPx: number, heavy = false) {
  const cs = ckTrim(Array.from(text));
  if (!cs.length) return null;
  const ls = (fs: number) => (lsPx * fs) / base;
  for (let fs = base; fs >= oneMin; fs--) if (ckW(cs, fs, ls(fs), heavy) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? ckSplit2(cs, heavy) : null;
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(ckW(two[0], fs, ls(fs), heavy), ckW(two[1], fs, ls(fs), heavy)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: ckGreedy(cs, min, ls(min), maxW, heavy) };
}

/** 数字滚轮的格子:整数 N → N+3, N+2, N+1, N, N−1(滚到 N 停,过冲时露出下一格);不是整数就从空格滚上来 */
function ckReel(num: string): string[] {
  const s = num.trim();
  if (/^\d{1,4}$/.test(s)) {
    const n = Number(s);
    const pad = (k: number) => String(k).padStart(s.length, "0");
    return [pad(n + 3), pad(n + 2), pad(n + 1), s, n > 0 ? pad(n - 1) : ""];
  }
  return ["", "", "", s, ""];
}

/** 卡(缩放前)最大宽:居中类锚点按 CK.maxW 封顶(不越长越宽、不越拖越窄);拖动后只防出画(离画面边 48) */
function ckMaxWidth(vertical: boolean, scale: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  const s = Math.max(0.2, scale);
  // 缩放原点在卡中心:半宽·s + |中心偏移| ≤ SW/2 − 48
  const edgeW = (SW - 2 * CK_MARGIN - 2 * Math.abs(ox)) / s;
  return Math.min(CK.maxW, edgeW);
}

function ClockPromisePlate({ params, playToken }: EffectProps<ClockPromiseParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板和底部橙色光晕,左竖条、秒表、下划线照留
  const { position, num, unit, line, word, accent } = params;
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:三拍卡点(times)秒数不动,卡点之后的动作按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.4s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const OUT = DUR - CK.OUTLEN / spd;
  const t = Math.max(0, Math.min(DUR, tRaw));
  const [numAt = 0.1, lineAt = 0.7, wordAt = 1.4] = secList(params.times);
  const a = (t - numAt) * spd; // 底板 / 秒表 / 数字都以第一拍为 0 点(参考作品的 t)
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.orange;
  // 通用化:左侧图标由参数决定 —— 秒表(默认,原样)/ 图标库里的图标(套同一圈进度环)/ 留空不显示,数字左移补位
  const iconName = (typeof params.icon === "string" ? params.icon : "stopwatch").trim();
  const iconKind: "watch" | "vec" | "text" | null = !iconName
    ? null
    : iconName.toLowerCase() === "stopwatch"
      ? "watch"
      : hasVecIcon(iconName)
        ? "vec"
        : "text";
  const numL = iconKind ? CK.numL : 32;

  // ── 排版:先算自然宽,定卡宽,再在卡宽内换行/缩字 ──
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const maxW = ckMaxWidth(vertical, cardScale, params.offsetX ?? 0) * CK_SAFE;
  const numCs = Array.from((num ?? "").trim());
  const numW0 = Math.max(96, ckW(numCs, CK.numFs, -4));
  const unitW0 = ckW(Array.from(unit ?? ""), CK.unitFs, 2);
  const lineW0 = ckW(Array.from(line ?? ""), CK.lineFs, 3);
  const wordW0 = ckW(Array.from(word ?? ""), CK.wordFs, 6, true);
  const need = Math.max(CK.W, numL + numW0 + 2 + unitW0 + 30, 32 + lineW0 + 32, 26 + wordW0 + 32);
  const W = Math.round(Math.max(300, Math.min(need, maxW)));
  // 大数字:放不下就缩(≥88);单位:先换行再缩(≥30)
  const numFs = Math.max(88, Math.min(CK.numFs, Math.floor((CK.numFs * (W - numL - 30 - 70)) / numW0)));
  const z = numFs / CK.numFs;
  const rowH = CK.numRow * z;
  const numW = Math.max(96 * z, ckW(numCs, numFs, -4 * z));
  const unitX = numL + numW + 2;
  const unitFit = ckFit(unit ?? "", W - unitX - 26, CK.unitFs, 34, 30, 2);
  const unitLH = unitFit ? unitFit.fs * 1.3 : 0;
  const numTop = 6 + (CK.numRow - rowH) / 2;
  const unitTop = numTop + 100 * z - (unitFit ? unitFit.fs * 0.8 + ((unitFit.lines.length - 1) * unitLH) / 2 : 0);
  const lineFit = ckFit(line ?? "", W - 64, CK.lineFs, 34, 30, 3);
  const lineLH = lineFit ? lineFit.fs * 1.4 : 0;
  const lineTop = 162;
  const wordLay = (base: number, gap: number) => {
    const wordFit = ckFit(word ?? "", W - 58, base, 88, 44, 6, true);
    const zw = wordFit ? wordFit.fs / CK.wordFs : 1;
    const wordLH = wordFit ? wordFit.fs * (140 / 132) : 0;
    const jevTop = lineFit ? lineTop + lineFit.lines.length * lineLH + gap : 158;
    const barTop = wordFit ? jevTop + (wordFit.lines.length - 1) * wordLH + 132 * zw : 0;
    const HF = wordFit ? barTop + 30 : lineFit ? jevTop - 4 : 168;
    return { wordFit, zw, wordLH, jevTop, barTop, HF };
  };
  // 横版居中会压脸:默认位置时整块挪到人脸下方(上沿 712、离底 ≥40);放不下先压主角词字号(≥88)和行距,再整体缩小。
  // 人脸下方这块空间只按默认大小(scale=1)算:用户拉大就真变大,底边快出画时由 lowGuard 往上推(盖脸是用户自己选的)
  const low = !vertical && position === "center";
  let wl = wordLay(CK.wordFs, 12);
  if (low) for (let b = CK.wordFs - 4; wl.HF > CK_LOW_ROOM && b >= 88; b -= 4) wl = wordLay(b, 4);
  const { wordFit, zw, wordLH, jevTop, barTop, HF } = wl;
  const wordLastW = wordFit ? ckW(wordFit.lines[wordFit.lines.length - 1], wordFit.fs, 6 * zw, true) : 0;
  const barW = Math.min(W - 64, Math.max(300 * zw, wordLastW));
  const H1 = 168;
  const H2 = lineFit ? jevTop - 4 : H1;
  const lowZ = low ? Math.min(1, CK_LOW_ROOM / HF, (1080 - 48) / (HF * cardScale)) : 1; // 后一项:按真实 scale 整块高也放不进画面才缩
  // 拖动后只防出画(上下离边 24):上沿 = 712 + offsetY
  const lowTop = CK_LOW_TOP + (params.offsetY ?? 0);
  const lowVis = HF * lowZ * cardScale;
  const lowGuard = !low ? 0 : lowTop < 24 ? 24 - lowTop : lowTop + lowVis > 1080 - 24 ? 1080 - 24 - (lowTop + lowVis) : 0;

  // ── 收场 ──
  const out = fin ? ckEaseIn(ckProg(t, OUT, CK.OUTLEN / spd)) : 0;
  const outSoft = fin ? ckEaseInOut(ckProg(t, OUT, CK.OUTLEN / spd)) : 0;
  const fo = (d: number) => (fin ? 1 - ckEaseInOut(ckProg(t, OUT + d / spd, 0.2 / spd)) : 1); // 自下而上逐层淡掉

  // ── 底板:从左上角弹开;高度跟着内容长(一行 → 两行 → 落点),不出现空黑框 ──
  const pin = ckSpring(a, 18, 9);
  const sx = 0.6 + 0.4 * pin;
  const sy = 0.85 + 0.15 * pin;
  const cardOp = ckClamp(a / 0.12, 0, 1) * (1 - out);
  let Hc = H1 + (H2 - H1) * ckSpring((t - lineAt) * spd + 0.04, 16, 10) + (HF - H2) * ckSpring((t - wordAt) * spd + 0.02, 15, 8);
  Hc = Hc * (1 - 0.65 * out);
  const clip = `inset(0 0 ${Math.max(0, HF - Hc).toFixed(1)}px 0 round 22px)`;
  const edgeK = ckEaseOut(ckProg(a, 0.05, 0.4)) * (1 - out);

  // ── 秒表:按钮按下 + 进度环走一圈 + 指针一格一格跳 ──
  const wIn = ckSpring(a - 0.06, 16, 8);
  const wa = Math.max(0, a - 0.06);
  const wiggle = Math.exp(-6 * wa) * Math.sin(22 * wa) * 10;
  const press = a > 0.18 && a < 0.42 ? Math.sin((Math.PI * (a - 0.18)) / 0.24) : 0;
  const ring = ckEaseInOut(ckProg(a, 0.2, 1.85));
  const tick = Math.floor(ckClamp(a - 0.2, 0, 10) * 8) / 8;
  const tickFrac = ckClamp((a - 0.2) * 8 - Math.floor((a - 0.2) * 8), 0, 1);
  const ang = a < 0.2 ? 0 : tick * 180 + 22.5 * ckEaseOut(ckClamp(tickFrac * 4, 0, 1));
  const ARC = 213.6;

  // ── 大数字滚轮 + 单位 ──
  const reel = ckReel(num ?? "");
  const roll = ckSpring(a - 0.08, 14, 7.5);
  const uP = ckSpring(a - 0.32, 15, 9);

  // ── 主角词落点:整卡轻震 + 光晕 + 下划线 ──
  const hT = (t - wordAt) * spd - 0.1;
  const hit = wordFit && hT > 0 ? Math.exp(-14 * hT) * Math.sin(40 * hT) : 0;
  const g = wordFit && t > wordAt ? ckClamp(((t - wordAt) * spd) / 0.15, 0, 1) : 0;
  const glowOp = g * (0.6 + 0.4 * Math.exp(-4 * Math.max(0, (t - wordAt) * spd - 0.15)));
  const bp = ckEaseOut(ckProg(t, wordAt + 0.16 / spd, 0.32 / spd));
  const lift = -16 * outSoft;
  // 逐字间隔照参考(0.045 / 0.05);字多时把整串压在 0.4s 内走完,不拖到下一拍
  const nLine = lineFit ? lineFit.lines.reduce((n, l) => n + l.length, 0) : 0;
  const nWord = wordFit ? wordFit.lines.reduce((n, l) => n + l.length, 0) : 0;
  const lineStag = Math.min(0.045, 0.4 / Math.max(1, nLine - 1));
  const wordStag = Math.min(0.05, 0.4 / Math.max(1, nWord - 1));

  const abs = { position: "absolute" as const };
  let li = 0;
  let wi = 0;
  return (
    <div
      data-fx-role="group"
      className={`hud hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{
        ["--hud-acc" as string]: acc, ...offsetVars(params), opacity: 1,
        ...(low ? { top: CK_LOW_TOP, bottom: "auto", ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 0" } : {}),
      }}
    >
      <div style={low ? { width: W * lowZ, height: HF * lowZ, flex: "none", transform: lowGuard ? `translateY(${(lowGuard / cardScale).toFixed(2)}px)` : undefined } : { display: "contents" }}>
      <div
        style={{
          position: "relative", width: W, height: HF, flex: "none", transformOrigin: "0% 0%", opacity: cardOp,
          transform: `${lowZ < 1 ? `scale(${lowZ.toFixed(4)}) ` : ""}translate(${(24 * outSoft).toFixed(2)}px,${(-30 * outSoft).toFixed(2)}px) scale(${(sx * (1 - 0.08 * outSoft)).toFixed(4)},${(sy * (1 - 0.08 * outSoft)).toFixed(4)})`,
          fontFamily: 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)',
        }}
      >
        {!bare && (
          <>
            <div
              style={{
                ...abs, inset: 0, borderRadius: 22, clipPath: clip, transform: `translateY(${(3 * hit).toFixed(2)}px)`,
                background: "linear-gradient(160deg, rgba(30,28,30,.92) 0%, rgba(12,12,14,.94) 100%)",
                boxShadow: "0 18px 50px rgba(0,0,0,.35), inset 0 0 0 1px rgba(255,255,255,.06)",
              }}
            />
            <div
              style={{
                ...abs, inset: 0, borderRadius: 22, pointerEvents: "none", clipPath: clip, opacity: glowOp,
                background: `radial-gradient(260px 160px at 70% ${Math.min(88, ((barTop + 4) / HF) * 100).toFixed(1)}%, color-mix(in srgb, ${acc} 28%, transparent), transparent 70%)`,
              }}
            />
          </>
        )}
        <div
          style={{
            ...abs, left: 0, top: 22, width: 5, height: Math.max(0, Hc - 44), borderRadius: 3, background: acc,
            transformOrigin: "50% 0%", transform: `scaleY(${edgeK.toFixed(4)})`,
          }}
        />
        <div style={{ ...abs, inset: 0, filter: bare ? BARE_SHADOW : undefined }}>
          {/* 秒表(或参数给的图标) */}
          {iconKind && <svg
            viewBox="0 0 84 96"
            width={84}
            height={96}
            aria-hidden
            style={{
              ...abs, left: 30, top: 34 + lift, overflow: "visible", transformOrigin: "42px 54px",
              opacity: ckClamp((a - 0.04) / 0.12, 0, 1), transform: `scale(${(0.4 + 0.6 * wIn).toFixed(4)}) rotate(${wiggle.toFixed(2)}deg)`,
            }}
          >
            {iconKind === "watch" && (
              <>
                <g transform={`translate(0,${(4 * press).toFixed(2)})`}>
                  <rect x="34" y="2" width="16" height="9" rx="3" fill={acc} />
                  <rect x="39" y="10" width="6" height="7" fill={acc} />
                </g>
                <rect x="68" y="20" width="9" height="6" rx="2" transform="rotate(45 72 23)" fill="rgba(255,255,255,.55)" />
              </>
            )}
            <circle cx="42" cy="54" r="34" fill="none" stroke={bare ? "rgba(255,255,255,.3)" : "rgba(255,255,255,.18)"} strokeWidth="6" />
            <circle
              cx="42" cy="54" r="34" fill="none" stroke={acc} strokeWidth="6" strokeLinecap="round"
              strokeDasharray={ARC} strokeDashoffset={(ARC * (1 - ring)).toFixed(2)} transform="rotate(-90 42 54)"
            />
            {iconKind === "watch" ? (
              <>
                <line x1="42" y1="54" x2="42" y2="30" stroke="#fff" strokeWidth="5" strokeLinecap="round" transform={`rotate(${ang.toFixed(2)} 42 54)`} />
                <circle cx="42" cy="54" r="5" fill="#fff" />
              </>
            ) : iconKind === "vec" ? (
              // 图标库图标:放在环心,按下那一拍往下点一下(对应秒表按钮)
              <g transform={`translate(22,${(34 + 3 * press).toFixed(2)}) scale(${40 / 24})`} style={{ color: "#fff" }}>
                <VecIcon name={iconName} size={24} />
              </g>
            ) : (
              <text x="42" y={(54 + 3 * press).toFixed(2)} textAnchor="middle" dominantBaseline="central" fontSize={Array.from(iconName).length > 1 ? 22 : 34} fontWeight={800} fill="#fff">
                {Array.from(iconName).slice(0, 2).join("")}
              </text>
            )}
          </svg>}
          {/* 大数字滚轮 */}
          <div style={{ ...abs, left: numL, top: numTop + lift, width: numW + 8, height: rowH, overflow: "hidden" }}>
            <div
              style={{
                ...abs, left: 0, top: 0, width: numW + 8, fontSize: numFs, lineHeight: `${rowH}px`, fontWeight: 800, color: "#fff",
                letterSpacing: -4 * z, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap",
                transform: `translateY(${(-rowH * 3 * roll).toFixed(2)}px)`, opacity: ckClamp((a - 0.08) / 0.1, 0, 1),
              }}
            >
              {reel.map((d, i) => (
                <div key={i} style={{ height: rowH }}>
                  {d || " "}
                </div>
              ))}
            </div>
          </div>
          {unitFit && (
            <div
              data-fx-role="label"
              style={{
                ...abs, left: unitX, top: unitTop + lift, fontSize: unitFit.fs, lineHeight: `${unitLH}px`, fontWeight: 600, color: acc,
                letterSpacing: 2, whiteSpace: "nowrap", opacity: ckClamp((a - 0.32) / 0.15, 0, 1) * fo(0.1),
                transform: `translateX(${(-18 * (1 - uP)).toFixed(2)}px)`,
              }}
            >
              {unitFit.lines.map((l, k) => (
                <div key={k}>{l.join("")}</div>
              ))}
            </div>
          )}
          {/* 第二行:逐字上浮 + 去模糊 */}
          {lineFit && (
            <div
              data-fx-role="label"
              style={{
                ...abs, left: 32, top: lineTop + lift, fontSize: lineFit.fs, lineHeight: `${lineLH}px`, fontWeight: 600,
                color: "rgba(255,255,255,.92)", letterSpacing: (3 * lineFit.fs) / CK.lineFs, whiteSpace: "nowrap", opacity: fo(0.05),
              }}
            >
              {lineFit.lines.map((l, k) => (
                <div key={k}>
                  {l.map((c, ci) => {
                    const ti = (t - lineAt) * spd - li++ * lineStag;
                    const p = ckSpring(ti, 17, 10);
                    const bl = 6 * (1 - ckClamp(ti / 0.16, 0, 1));
                    return (
                      <span
                        key={ci}
                        style={{
                          display: "inline-block", whiteSpace: "pre", opacity: ckClamp(ti / 0.12, 0, 1),
                          transform: `translateY(${(26 * (1 - p)).toFixed(2)}px)`, filter: bl > 0.01 ? `blur(${bl.toFixed(2)}px)` : undefined,
                        }}
                      >
                        {c}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
          {/* 主角词:逐字砸下,落地压扁回弹 */}
          {wordFit && (
            <div style={{ ...abs, left: 26, top: jevTop + lift * 0.6, opacity: fo(0) }}>
              <div
                style={{
                  fontSize: wordFit.fs, lineHeight: `${wordLH}px`, fontWeight: 900, color: acc, letterSpacing: 6 * zw, whiteSpace: "nowrap",
                  fontFamily: '"Helvetica Neue", var(--hud-font, "PingFang SC"), Arial, sans-serif',
                }}
              >
                {wordFit.lines.map((l, k) => (
                  <div key={k}>
                    {l.map((c, ci) => {
                      const tk = (t - wordAt) * spd - wi++ * wordStag;
                      const pk = ckSpring(tk, 20, 8);
                      const squash = tk > 0 ? Math.exp(-9 * tk) * Math.sin(20 * tk) : 0;
                      return (
                        <span
                          key={ci}
                          style={{
                            display: "inline-block", whiteSpace: "pre", transformOrigin: "50% 90%", opacity: ckClamp(tk / 0.06, 0, 1),
                            transform: `translateY(${(-70 * zw * (1 - pk)).toFixed(2)}px) scale(${(1 + 0.12 * squash).toFixed(3)},${(1 - 0.14 * squash).toFixed(3)})`,
                          }}
                        >
                          {c}
                        </span>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* 下划线扫过 */}
          {wordFit && (
            <div
              style={{
                ...abs, left: 32, top: barTop, height: 8 * Math.max(0.6, zw), width: barW, borderRadius: 4, background: acc,
                transformOrigin: "0% 50%", transform: `scaleX(${(bp * (1 - out)).toFixed(4)})`, opacity: bp > 0 ? fo(0) : 0,
              }}
            />
          )}
        </div>
      </div>
      </div>
    </div>
  );
}

function ClockPromise(props: EffectProps<ClockPromiseParams>) {
  return useEmph() === "plate" ? <ClockPromisePlate {...props} /> : <ClockPromiseClassic {...props} />;
}

export const clockPromiseDef: EffectDef<ClockPromiseParams> = {
  id: "clock-promise",
  addedAt: "2026-09-30",
  vTier: "still",

  name: "ClockPromise",
  description: "限时讲明白 · 秒表扫一圈、数字滚上来,一句话滑入,主角词大写砸下",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    num: "2",
    unit: "分钟",
    line: "带你看懂",
    word: "主角",
    times: "0.1|0.7|1.4",
    icon: "stopwatch",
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
        { label: "顶部", value: "top" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "num", label: "大数字", type: "text" },
    { key: "unit", label: "单位", type: "text" },
    { key: "line", label: "第二行的一句", type: "text" },
    { key: "word", label: "主角词(砸下来那个)", type: "text" },
    { key: "times", label: "卡点秒:秒表|第二行|主角词(| 分隔)", type: "text" },
    { key: "icon", label: "精修版 · 数字左边的图标(stopwatch=秒表;可填 check、rocket、target 等图标名或一个字/emoji;留空不显示)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: ClockPromise,
};

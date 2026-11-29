import type { EffectDef, EffectProps } from "../types";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { ACCENT_OPTIONS, ACCENT_SWATCH, ACCENT_VAR, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, REFLOW_CONTROL, THEME_OPTIONS, lockFit } from "./accent";
import { clamp01, easeOut, hash, secList, spring } from "./libraryKinetic";

export interface SlamQuoteParams {
  theme: "dark" | "light";
  position: "center" | "top" | "bottom";
  /** 一行一句,词用 | 分;*重词* 放大砸下带刀光,~划掉词~ 到点被红线划掉,^发光词^ 逐字亮起 */
  lines: string;
  /** 每个词出现的秒(相对卡片 start,按词的先后 | 分隔;不够的往后顺延 0.35s) */
  times: string;
  /** 划掉词被划掉的秒(0 = 出现后 0.5s) */
  strikeAt: number;
  /** 讲到下一行时,前面的行压暗 */
  dimPast: boolean;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新分行;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  __start?: number;
}

type Word = { text: string; kind: "plain" | "heavy" | "strike" | "shine"; at: number; line: number };

function parse(lines: string, times: number[]): Word[] {
  const out: Word[] = [];
  lines
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .forEach((line, li) => {
      for (const raw of line.split("|").map((w) => w.trim()).filter(Boolean)) {
        const m = raw.match(/^([*~^])(.+)\1$/);
        const kind = !m ? "plain" : m[1] === "*" ? "heavy" : m[1] === "~" ? "strike" : "shine";
        const i = out.length;
        const at = times[i] ?? (i ? out[i - 1].at + 0.35 : 0);
        out.push({ text: m ? m[2] : raw, kind, at, line: li });
      }
    });
  return out;
}

const px = (v: number) => `${v.toFixed(1)}px`;

/** 一个词:按自己的类型进场 */
function WordEl({ w, t, strikeAt }: { w: Word; t: number; strikeAt: number }) {
  const T = t - w.at;
  if (T < 0) return <span className={`slq-w is-${w.kind}`} style={{ opacity: 0 }}>{w.text}</span>;

  if (w.kind === "heavy") {
    // 从 2.4 倍砸下来,一道刀光横着划过去
    const s = 1 + 1.4 * Math.exp(-11 * T);
    const cut = easeOut(clamp01(T / 0.18));
    return (
      <span className="slq-w is-heavy" style={{ transform: `scale(${s.toFixed(3)})`, opacity: clamp01(T / 0.06) }}>
        {w.text}
        {T < 0.45 && (
          <i className="slq-slash" style={{ transform: `rotate(-14deg) scaleX(${cut.toFixed(3)})`, opacity: 1 - clamp01((T - 0.2) / 0.25) }} />
        )}
      </span>
    );
  }

  const inK = spring(T, 12, 16);
  const base = { opacity: clamp01(T / 0.12), transform: `translateY(${px((1 - inK) * 40)})` };

  if (w.kind === "strike") {
    const S = t - strikeAt;
    const cut = easeOut(clamp01(S / 0.2));
    const shake = S >= 0 && S < 0.35 ? Math.sin(S * 70) * 8 * (1 - S / 0.35) : 0;
    return (
      <span className="slq-w is-strike" style={{ ...base, transform: `${base.transform} translateX(${px(shake)})` }}>
        {w.text}
        {S >= 0 && <i className="slq-cut" style={{ width: "112%", transform: `rotate(-4deg) scaleX(${cut.toFixed(3)})` }} />}
      </span>
    );
  }

  if (w.kind === "shine") {
    // 逐字亮起,字齐了下划线扫过、迸几颗星
    const chars = [...w.text];
    const per = 0.07;
    const done = T - chars.length * per;
    const under = easeOut(clamp01(done / 0.35));
    return (
      <span className="slq-w is-shine">
        {chars.map((c, i) => {
          const k = T - i * per;
          return (
            <span
              key={i}
              className="slq-ch"
              style={{
                opacity: clamp01(k / 0.1),
                transform: `translateY(${px((1 - spring(Math.max(0, k), 14, 18)) * 30)})`,
                textShadow: k >= 0 && k < 0.4 ? `0 0 ${(24 * (1 - k / 0.4)).toFixed(1)}px #fff` : undefined,
              }}
            >
              {c}
            </span>
          );
        })}
        <i className="slq-under" style={{ transform: `scaleX(${under.toFixed(3)})` }} />
        {done >= 0 &&
          done < 0.7 &&
          [0, 1, 2, 3].map((i) => {
            const k = done / 0.7;
            return (
              <i
                key={i}
                className="slq-spark"
                style={{
                  left: `${(15 + 70 * hash(i + 5)).toFixed(1)}%`,
                  top: `${(i % 2 ? -10 : 105).toFixed(0)}%`,
                  opacity: 1 - k,
                  transform: `translateY(${px((i % 2 ? -1 : 1) * 40 * easeOut(k))}) scale(${(0.6 + Math.sin(k * Math.PI)).toFixed(3)})`,
                }}
              />
            );
          })}
      </span>
    );
  }

  return <span className="slq-w" style={base}>{w.text}</span>;
}

/**
 * 金句重锤:逐词进场的金句排版。重词放大砸下带刀光、划掉词被红线一笔划掉并抖一下、
 * 发光词逐字亮起并扫下划线。讲到下一行时前面的行压暗。按时间轴逐帧算,预览和导出一致。
 */
function SlamQuoteClassic({ params, playToken }: EffectProps<SlamQuoteParams>) {
  const { position, lines, dimPast, accent } = params;
  const t = useCardElapsed(params, playToken);
  const words = parse(lines ?? "", secList(params.times));
  const strikeW = words.find((w) => w.kind === "strike");
  const strikeAt = Number(params.strikeAt) || (strikeW ? strikeW.at + 0.5 : Infinity);
  const nLines = words.reduce((m, w) => Math.max(m, w.line + 1), 0);
  // 当前讲到第几行:最后一个已出现的词所在行
  const cur = words.filter((w) => t >= w.at).reduce((m, w) => Math.max(m, w.line), -1);

  return (
    <div
      data-fx-role="group"
      className={`hud slq hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      {Array.from({ length: nLines }, (_, li) => (
        <div key={li} className="slq-line" style={{ opacity: dimPast && cur > li ? 0.45 : 1 }}>
          {words.filter((w) => w.line === li).map((w, i) => (
            <WordEl key={i} w={w} t={t} strikeAt={strikeAt} />
          ))}
        </div>
      ))}
    </div>
  );
}

/* ── 垫底板版「金句重锤」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   深色圆角底板贴画面下沿,随内容实时伸缩;当前行全亮在最下面,旧行缩到 0.46 倍、压暗、轻微虚化往上叠成回声。
   *重词* 从 2.1 倍带模糊砸下,落地压扁回弹 + 冲击环 + 闪光,整块板震一下、顶部强调条变宽;
   ~划掉词~ 被一笔斜线从左划到右、变灰抖一下;^发光词^ 先暗字出现再逐字点亮带光晕,光带扫过,之后呼吸;
   普通词上浮 + 去模糊。最后 0.5s 整块下沉、虚化、淡出。全部是 t 的纯函数,只用行内样式。 */
const SQ = {
  FS: 72, LH: 92 / 72, // 当前行字号 / 行高
  SMALL: 0.46, GAP: 8, PADX: 64, PADY: 30, MINW: 360,
  ONE_MIN: 60, MIN: 44, // 单行最多缩到 60,两行还放不下最小 44
  OUTLEN: 0.5,
  STEP: 0.07, // 发光词逐字点亮间隔
};
const SQ_SAFE = 0.96; // 字宽是估算的,留一点余量
const SQ_EDGE = 48; // 离画面边至少留的距离
const SQ_FACE_BOTTOM = 712; // 横版人脸区下沿约 y700,底板顶不越过这条线

const sqClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const sqLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const sqEaseOut = (x: number) => 1 - Math.pow(1 - sqClamp(x, 0, 1), 3);
const sqEaseInOut = (x: number) => {
  x = sqClamp(x, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
/** 阻尼弹簧 0→1,带一点过冲(参考作品原式:w 频率、d 阻尼) */
const sqSpring = (dt: number, w: number, d: number) => (dt <= 0 ? 0 : 1 - Math.exp(-d * dt) * Math.cos(w * dt));
const sqSmooth = (dt: number, dur: number) => (dt <= 0 ? 0 : sqEaseOut(dt / dur));
const n2 = (v: number) => +v.toFixed(2);

type RGB = [number, number, number];
const sqRgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${+a.toFixed(3)})`;
const sqMix = (c: RGB, d: RGB, k: number): RGB => [0, 1, 2].map((i) => Math.round(c[i] + (d[i] - c[i]) * k)) as RGB;
/** 强调色一族:没选色时照参考作品的橙(#ff8a2a / #ffb35c / #ff6a1a / 点亮金),其他色按同样的明暗关系推 */
function sqPalette(accent: string) {
  if (!accent) {
    return { hot: [255, 138, 42] as RGB, hi: [255, 179, 92] as RGB, lo: [255, 106, 26] as RGB, lit: [255, 196, 120] as RGB, glow: [255, 140, 40] as RGB, deep: [255, 110, 20] as RGB, flash: [255, 150, 60] as RGB, sh: [255, 130, 30] as RGB, plate: [255, 128, 32] as RGB };
  }
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#f0a24f";
  const n = parseInt(hex.slice(1), 16);
  const b: RGB = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const W: RGB = [255, 255, 255];
  const K: RGB = [0, 0, 0];
  return { hot: b, hi: sqMix(b, W, 0.3), lo: sqMix(b, K, 0.1), lit: sqMix(b, W, 0.4), glow: b, deep: sqMix(b, K, 0.15), flash: sqMix(b, W, 0.1), sh: b, plate: b };
}

/* ── 排版:一行太长先在词与词之间断成两行,再缩字号;最小 44 ── */
type SqCh = { c: string; wi: number; ci: number; key: boolean; hot: boolean; first: boolean; last: boolean };
const sqIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const sqIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 估算字宽(em,含 0.03em 字距):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,其余 0.4;重词两侧各 0.08em 外边距 */
const sqEm = (ch: SqCh) =>
  (sqIsWide(ch.c) ? 1 : ch.c === " " ? 0.3 : /[A-Z0-9]/.test(ch.c) ? 0.66 : /[a-z]/.test(ch.c) ? 0.56 : 0.4) + 0.03 + (ch.hot ? (ch.first ? 0.08 : 0) + (ch.last ? 0.08 : 0) : 0);
const sqW = (cs: SqCh[], fs: number) => cs.reduce((w, ch) => w + sqEm(ch) * fs, 0);
const sqTrim = (cs: SqCh[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a].c === " ") a++;
  while (b > a && cs[b - 1].c === " ") b--;
  return cs.slice(a, b);
};
const SQ_PUNCT = /[，。、！？：；,.!?:;）)」』》…]/;
/** 断成两行:优先在词与词之间断、不拆英文单词、行首不放标点、尽量不拆重点词,挑两行最均衡的位置 */
function sqSplit2(cs: SqCh[]): [SqCh[], SqCh[]] | null {
  const w = cs.map(sqEm);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    if (a.wi === b.wi && sqIsWord(a.c) && sqIsWord(b.c)) continue;
    if (SQ_PUNCT.test(b.c)) continue;
    const cost = Math.max(acc, total - acc) * (a.wi !== b.wi ? 0.85 : a.key ? 1.3 : 1.12);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  return best ? [sqTrim(cs.slice(0, best.at)), sqTrim(cs.slice(best.at))] : null;
}
/** 兜底:最小字号两行还放不下,按宽度贪心折成多行(英文单词整个挪到下一行) */
function sqGreedy(cs: SqCh[], fs: number, maxW: number) {
  const rows: SqCh[][] = [];
  let cur: SqCh[] = [];
  let i = 0;
  while (i < cs.length) {
    let j = i + 1;
    if (sqIsWord(cs[i].c)) while (j < cs.length && cs[j].wi === cs[i].wi && sqIsWord(cs[j].c)) j++;
    const unit = cs.slice(i, j);
    if (cur.length && sqW([...cur, ...unit], fs) > maxW && !SQ_PUNCT.test(unit[0].c)) {
      rows.push(sqTrim(cur));
      cur = unit[0].c === " " ? [] : [...unit];
    } else cur.push(...unit);
    i = j;
  }
  if (cur.length) rows.push(sqTrim(cur));
  return rows.filter((r) => r.length);
}
function sqFit(cs: SqCh[], maxW: number) {
  for (let fs = SQ.FS; fs >= SQ.ONE_MIN; fs--) if (sqW(cs, fs) <= maxW) return { fs, rows: [cs] };
  const two = cs.length >= 2 ? sqSplit2(cs) : null;
  if (two) for (let fs = SQ.FS; fs >= SQ.MIN; fs--) if (Math.max(sqW(two[0], fs), sqW(two[1], fs)) <= maxW) return { fs, rows: two };
  return { fs: SQ.MIN, rows: sqGreedy(cs, SQ.MIN, maxW) };
}
/** 一行字 → 按词归组的片段(一个词被折到两行时拆成两段,逐字点亮按词内序号算) */
type SqSeg = { wi: number; ci0: number; text: string };
function sqSegs(row: SqCh[]): SqSeg[] {
  const out: SqSeg[] = [];
  row.forEach((ch) => {
    const last = out[out.length - 1];
    if (last && last.wi === ch.wi) last.text += ch.c;
    else out.push({ wi: ch.wi, ci0: ch.ci, text: ch.c });
  });
  return out;
}

function SlamQuotePlate({ params, playToken }: EffectProps<SlamQuoteParams>) {
  const bare = usePlateBare(); // 新动效·无底板:不画深色底板(底色、描边、投影)和底板下沿暖光,字靠投影托住,旧行/划掉词调亮
  const { position, lines, dimPast, accent } = params;
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string };
  const t0 = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const OUT = DUR - SQ.OUTLEN / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  // 卡点 a 之后、动作内部的流逝秒数(按 1 倍速计);o 为动作内先后间隔
  const D = (a: number, o = 0) => (t - a) * spd - o;
  const pal = sqPalette(accent);

  const words = parse(lines ?? "", secList(params.times));
  const nLines = words.reduce((m, w) => Math.max(m, w.line + 1), 0);
  // 「划掉的时刻」只管第一个划掉词(且不早于它出现);后面再有划掉词,各自出现后 0.5s 划
  const firstStrike = words.find((w) => w.kind === "strike");
  const strikeOf = (w: Word) => (w === firstStrike && Number(params.strikeAt) > 0 ? Math.max(Number(params.strikeAt), w.at) : w.at + 0.5);

  // ── 安全区:横版贴画面下沿(底板顶不越过下巴线 y≈712);竖版半让放在上半屏人像上方,不让时贴下方 ──
  const SW = vertical ? 1080 : 1920;
  const sc = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const isTop = position === "top";
  const vHalf = vertical && (extra.vTier ?? "still") === "half";
  const bottomCss = vertical ? (vHalf ? 1920 - 676 : 320) : 52; // 底板下沿离画面底
  // 下巴线 / 竖版人像上下的让位带只按默认大小算(拉大就真的变大,盖脸是用户自己选的),另按真实大小防出画(上下各留 24)
  const availH = Math.min(vertical ? (vHalf ? 676 - 96 : 300) : 1080 - 52 - SQ_FACE_BOTTOM, ((vertical ? 1920 : 1080) - 48) / sc);
  // 卡宽:人脸 / 安全边按默认位置算,拖开只防出画(居中卡离两边 48px),卡宽锁住
  // 锁住版式(默认):分行按没拖动时算,拖到哪样子都不变;打开 reflowOnDrag 才按离边剩多宽重新分行
  const ox = params.offsetX ?? 0;
  const capW = (SW - 2 * (vertical ? SQ_EDGE : 120)) / sc;
  const edgeW = (2 * (SW / 2 - SQ_EDGE - (params.reflowOnDrag ? Math.abs(ox) : 0))) / sc;
  const boxMaxW = Math.max(SQ.MINW, Math.min(capW, edgeW));
  const textMax = (boxMaxW - SQ.PADX * 2) * SQ_SAFE;

  const lineWords = Array.from({ length: nLines }, (_, li) => words.map((w, wi) => ({ w, wi })).filter((x) => x.w.line === li));
  const lay = lineWords.map((lw) => {
    const cs: SqCh[] = [];
    lw.forEach(({ w, wi }) => {
      const chars = Array.from(w.text);
      chars.forEach((c, ci) => cs.push({ c, wi, ci, key: w.kind !== "plain", hot: w.kind === "heavy", first: ci === 0, last: ci === chars.length - 1 }));
    });
    const f = sqFit(cs, textMax);
    const rowH = f.fs * SQ.LH;
    return { fs: f.fs, rowH, rows: f.rows.map(sqSegs), w: Math.max(0, ...f.rows.map((r) => sqW(r, f.fs))), h: f.rows.length * rowH };
  });
  const lineStart = lineWords.map((lw) => (lw.length ? lw[0].w.at : 0));
  const SMALL = dimPast ? SQ.SMALL : 1;
  const maxBlock = Math.max(0, ...lay.map((l) => l.h));
  // 行数太多叠不下:只留最近 K 行(至少留一行回声),更早的行收起淡掉;还放不下才整体缩小
  let K = Math.max(1, nLines);
  while (K > Math.min(2, nLines) && SQ.PADY * 2 + maxBlock + (K - 1) * (maxBlock * SMALL + SQ.GAP) > availH) K--;
  const Hbox = SQ.PADY * 2 + maxBlock + (K - 1) * (maxBlock * SMALL + SQ.GAP);
  const fitH = Hbox > availH ? availH / Hbox : 1;
  const Wbox = Math.max(SQ.MINW, Math.max(0, ...lay.map((l) => l.w)) + SQ.PADX * 2);
  // 锁住版式时,拖到边上不重排,改成整张卡等比缩小,左右离画面边至少留 SQ_EDGE
  const roomW = 2 * (SW / 2 - SQ_EDGE - Math.abs(ox));
  const fitX = lockFit(params.reflowOnDrag, roomW, 2 * (SW / 2 - SQ_EDGE), Wbox * fitH * sc);
  const fitZ = fitH * fitX;
  // 不出画:锚点按盒子中心缩放,放大后贴底的卡会往下凸出画面;按真实大小和位置算出看得见的那段,出画才挪回来(上下各留 24)
  const stageH = vertical ? 1920 : 1080;
  const oy = params.offsetY ?? 0;
  const Y0 = isTop ? (vertical ? 96 : 40) : stageH - bottomCss - Hbox; // 盒子顶(未缩放)
  const vis0 = isTop ? Y0 : Y0 + Hbox * (1 - fitZ);
  const vis1 = isTop ? Y0 + Hbox * fitZ : Y0 + Hbox;
  const cy = Y0 + Hbox / 2;
  const sTop = cy + oy + (vis0 - cy) * sc;
  const sBot = cy + oy + (vis1 - cy) * sc;
  const shiftY = sTop < 24 ? 24 - sTop : sBot > stageH - 24 ? stageH - 24 - sBot : 0;

  // ── 退场 + 重锤震动 ──
  const out = fin ? sqEaseInOut((t - OUT) / (DUR - OUT)) : 0;
  let shakeX = 0;
  let shakeY = 0;
  let glowBoost = 0;
  words.forEach((w) => {
    if (w.kind !== "heavy") return;
    const dt = D(w.at, 0.09);
    if (dt > 0 && dt < 0.6) {
      const a = Math.exp(-9 * dt);
      shakeY += 9 * a * Math.sin(dt * 70);
      shakeX += 3 * a * Math.sin(dt * 53 + 1);
      glowBoost += a;
    }
  });

  // 每行:出现度 p、焦点度 a → 缩放与高度
  let seen = 0;
  const info = lay.map((l, i) => {
    const gone = i + K < nLines ? sqSmooth(D(lineStart[i + K]), 0.28) : 0;
    const p = sqSmooth(D(lineStart[i]), 0.28) * (1 - gone);
    const on = sqSpring(D(lineStart[i]), 16, 9);
    const off = i + 1 < nLines ? sqSpring(D(lineStart[i + 1]), 14, 10) : 0;
    const a = sqClamp(on - off, 0, 1.08);
    const s = sqLerp(SMALL, 1, a);
    const gap = p * SQ.GAP * Math.min(1, seen);
    seen += p;
    return { p, a, s, gone, h: p * l.h * s, gap };
  });
  let contentH = 0;
  let maxW = 0;
  info.forEach((o, i) => {
    contentH += o.h + o.gap;
    maxW = Math.max(maxW, lay[i].w * o.s * Math.min(1, o.p * 1.4));
  });
  const plateW = Math.max(SQ.MINW, maxW + SQ.PADX * 2);
  const plateH = contentH + SQ.PADY * 2;
  const intro = sqSpring(t * spd, 18, 11);
  const plateTop = isTop ? 0 : Hbox - plateH;
  const dy = out * 36;
  const blur = out * 10;
  const op = (1 - out) * sqClamp((t * spd) / 0.12, 0, 1);
  const breathe = 0.55 + 0.15 * Math.sin(t * spd * 3.2);
  let glowLine = 0;
  words.forEach((w) => {
    if (w.kind === "shine") glowLine = Math.max(glowLine, (info[w.line]?.p ?? 0) * sqSmooth(D(w.at), 0.6));
  });
  const plateGlow = sqClamp(breathe * (0.35 + glowLine * 0.9) + glowBoost * 0.8, 0, 1);
  const dimFloor = bare ? 0.62 : 0.38;
  const strikeGray = bare ? 0.6 : 0.45;

  const renderSeg = (seg: SqSeg, fs: number, key: number) => {
    const w = words[seg.wi];
    const k = fs / SQ.FS; // 位移按字号缩放
    const dt = D(w.at);
    if (dt < 0) {
      return (
        <span key={key} style={{ display: "inline-block", position: "relative", opacity: 0, margin: w.kind === "heavy" ? "0 0.08em" : undefined }}>
          {seg.text}
        </span>
      );
    }
    if (w.kind === "heavy") {
      // 砸下来:从放大 + 上方压到原位,带过冲和压扁
      const kk = sqSmooth(dt, 0.1);
      const scl = dt < 0.09 ? sqLerp(2.1, 1, sqEaseInOut(dt / 0.09)) : 1 - 0.14 * Math.exp(-11 * (dt - 0.09)) * Math.cos(30 * (dt - 0.09));
      const sy = dt < 0.09 ? scl : 1 - 0.22 * Math.exp(-12 * (dt - 0.09)) * Math.cos(26 * (dt - 0.09));
      const ty = dt < 0.09 ? sqLerp(-40, 0, sqEaseInOut(dt / 0.09)) : 0;
      const hd = dt - 0.09;
      const hp = sqClamp(hd / 0.45, 0, 1);
      const ed = Math.exp(-5 * Math.max(0, hd));
      return (
        <span
          key={key}
          style={{
            display: "inline-block", position: "relative", margin: "0 0.08em", color: sqRgba(pal.hot, 1), opacity: n2(kk * 1000) / 1000,
            transform: `translateY(${n2(ty * k)}px) scale(${(scl * (2 - sy) * 0.5 + scl * 0.5).toFixed(4)},${sy.toFixed(4)})`,
            transformOrigin: "50% 85%",
            filter: dt < 0.09 ? `blur(${n2((1 - dt / 0.09) * 6 * k)}px)` : undefined,
            textShadow: `0 0 ${n2((8 + 30 * ed) * k)}px ${sqRgba(pal.sh, 0.35 + 0.5 * ed)}`,
          }}
        >
          <span
            style={{
              position: "absolute", left: "50%", top: "50%", width: "3.611em", height: "1.667em", margin: "-0.833em 0 0 -1.806em", pointerEvents: "none",
              background: `radial-gradient(ellipse at center, ${sqRgba(pal.flash, 0.75)}, ${sqRgba(pal.flash, 0)} 70%)`,
              opacity: hd > 0 ? +Math.exp(-6 * hd).toFixed(4) : 0,
              transform: `scale(${sqLerp(0.6, 1.4, sqEaseOut(hd / 0.3)).toFixed(4)})`,
            }}
          />
          {seg.text}
          <span
            style={{
              position: "absolute", left: "50%", top: "50%", width: "2.5em", height: "2.5em", margin: "-1.25em 0 0 -1.25em", borderRadius: "50%", pointerEvents: "none",
              border: `${n2(sqLerp(6, 1, hp) * k)}px solid ${sqRgba(pal.hot, 1)}`, boxSizing: "border-box",
              opacity: hd > 0 ? +((1 - hp) * 0.9).toFixed(4) : 0,
              transform: `scale(${sqLerp(0.5, 2.0, sqEaseOut(hp)).toFixed(4)},${sqLerp(0.25, 0.9, sqEaseOut(hp)).toFixed(4)})`,
            }}
          />
        </span>
      );
    }
    // 普通词(划掉词、发光词也先这样进场):上浮 + 去模糊
    const e = sqSmooth(dt, 0.22);
    let tf = `translateY(${n2((1 - e) * 22 * k)}px)`;
    let color = "#fff";
    let strikeEl = null;
    if (w.kind === "strike") {
      const sd = D(strikeOf(w));
      const sp = sqEaseOut(sd / 0.18);
      if (sd > 0) color = `rgba(255,255,255,${sqLerp(1, strikeGray, sp).toFixed(3)})`;
      if (sd > 0 && sd < 0.25) tf += ` translateX(${n2(Math.sin(sd * 60) * 4 * (1 - sd / 0.25) * k)}px)`;
      strikeEl = (
        <span
          style={{
            position: "absolute", left: "-6%", width: "112%", top: "50%", height: `${n2(7 * k)}px`, marginTop: -1, borderRadius: 4,
            background: sqRgba(pal.hot, 1), transformOrigin: "0 50%", boxShadow: `0 0 ${n2(12 * k)}px ${sqRgba(pal.deep, 0.6)}`,
            transform: `rotate(-5deg) scaleX(${(sd > 0 ? sp : 0).toFixed(4)})`, opacity: sd > 0 ? 1 : 0,
          }}
        />
      );
    }
    let body: React.ReactNode = seg.text;
    let bar = null;
    if (w.kind === "shine") {
      // 逐字亮起:先以暗字出现,再一字一字点亮,点亮后持续呼吸
      const n = Array.from(w.text).length;
      body = Array.from(seg.text).map((c, j0) => {
        const j = seg.ci0 + j0;
        const cd = D(w.at, j * SQ.STEP);
        const lit = sqSmooth(cd, 0.2);
        const pop = cd > 0 ? 1 + 0.18 * Math.exp(-10 * cd) * Math.sin(Math.min(cd * 18, Math.PI)) : 1;
        const br = 0.85 + 0.15 * Math.sin(t * spd * 5 - j * 0.6);
        const col: RGB = [Math.round(sqLerp(110, pal.lit[0], lit)), Math.round(sqLerp(92, pal.lit[1], lit)), Math.round(sqLerp(80, pal.lit[2], lit))];
        return (
          <span
            key={j0}
            style={{
              display: "inline-block", color: sqRgba(col, 1),
              textShadow: lit > 0 ? `0 0 ${n2(sqLerp(0, 26, lit) * br * k)}px ${sqRgba(pal.glow, lit)}, 0 0 ${n2(sqLerp(0, 48, lit) * br * k)}px ${sqRgba(pal.deep, 0.5 * lit)}` : undefined,
              transform: `translateY(${n2(-6 * (pop - 1) * 3 * k)}px) scale(${pop.toFixed(4)})`,
            }}
          >
            {c}
          </span>
        );
      });
      const barP = sqEaseOut(D(w.at) / (SQ.STEP * n + 0.2));
      bar = (
        <span
          style={{
            position: "absolute", left: 0, bottom: n2(8 * k), height: n2(5 * k), borderRadius: 3, width: `${(barP * 100).toFixed(2)}%`,
            background: `linear-gradient(90deg, ${sqRgba(pal.glow, 0)}, ${sqRgba(pal.hi, 1)} 30%, ${sqRgba(pal.hot, 1)} 70%, ${sqRgba(pal.glow, 0)})`,
            boxShadow: `0 0 ${n2(16 * k)}px ${sqRgba(pal.glow, 0.8)}`, opacity: +(barP * (0.8 + 0.2 * Math.sin(t * spd * 4))).toFixed(4),
          }}
        />
      );
    }
    return (
      <span
        key={key}
        style={{ display: "inline-block", position: "relative", opacity: +e.toFixed(4), transform: tf, color, filter: e < 0.999 ? `blur(${n2((1 - e) * 8 * k)}px)` : undefined }}
      >
        {body}
        {bar}
        {strikeEl}
      </span>
    );
  };

  let y = plateTop + SQ.PADY;
  return (
    <div
      className={`hud hud-anchor hud-anchor--${position}`}
      // 横版一律贴画面下沿(顶部锚点贴上沿),不压脸;opacity:1 盖掉编辑台通用的末尾淡出,退场由照搬的下沉淡出负责
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ["--anchor-tf" as string]: "translateX(-50%)",
        left: "50%", right: "auto", ...(isTop ? { top: vertical ? 96 : 40, bottom: "auto" } : { top: "auto", bottom: bottomCss }),
        opacity: 1,
      }}
    >
      <div
        data-fx-role="group"
        style={{
          position: "relative", width: Wbox, height: Hbox,
          fontFamily: 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)',
          transformOrigin: isTop ? "50% 0" : "50% 100%",
          transform: fitZ < 1 || shiftY ? `${shiftY ? `translateY(${(shiftY / sc).toFixed(2)}px) ` : ""}scale(${fitZ.toFixed(4)})` : undefined,
        }}
      >
        <div
          style={{
            position: "absolute", left: Wbox / 2, top: n2(plateTop), width: n2(plateW), height: n2(plateH), borderRadius: 26, overflow: "hidden",
            background: bare ? undefined : "linear-gradient(180deg, rgba(24,19,16,0.86) 0%, rgba(11,9,8,0.92) 100%)",
            boxShadow: bare ? undefined : "0 24px 60px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.07)",
            border: bare ? undefined : "1px solid rgba(255,255,255,0.06)", boxSizing: "border-box",
            transform: `translate(${n2(-plateW / 2 + shakeX)}px,${n2(shakeY + dy)}px) scale(${sqLerp(0.9, 1, sqClamp(intro, 0, 1.1)).toFixed(4)})`,
            opacity: +op.toFixed(4), filter: blur > 0.01 ? `blur(${n2(blur)}px)` : undefined,
          }}
        >
          {!bare && (
            <div
              style={{
                position: "absolute", left: 0, right: 0, bottom: -60, height: 160, opacity: +plateGlow.toFixed(4),
                background: `radial-gradient(ellipse at 50% 100%, ${sqRgba(pal.plate, 0.35)}, ${sqRgba(pal.plate, 0)} 70%)`,
              }}
            />
          )}
          <div
            style={{
              position: "absolute", top: 0, left: "50%", height: 4, borderRadius: "0 0 4px 4px", width: n2(60 + 40 * glowBoost), transform: "translateX(-50%)",
              background: `linear-gradient(90deg, ${sqRgba(pal.lo, 1)}, ${sqRgba(pal.hi, 1)})`,
            }}
          />
        </div>
        {lay.map((l, i) => {
          const o = info[i];
          y += o.gap;
          const top = y + (1 - o.p) * 24;
          y += o.h;
          const ac = sqClamp(o.a, 0, 1);
          const dim = dimPast ? sqLerp(dimFloor, 1, ac) : 1;
          const lb = blur + (dimPast && o.p > 0 ? (1 - ac) * 0.6 : 0);
          const filters = [lb > 0.05 ? `blur(${n2(lb)}px)` : "", bare ? BARE_SHADOW : ""].filter(Boolean).join(" ");
          return (
            <div
              key={i}
              style={{
                position: "absolute", left: Wbox / 2, top: n2(top), whiteSpace: "nowrap", textAlign: "center",
                fontSize: l.fs, lineHeight: `${n2(l.rowH)}px`, fontWeight: 800, color: "#fff", letterSpacing: "0.03em",
                transformOrigin: "50% 0",
                transform: `translate(-50%,0) translate(${n2(shakeX)}px,${n2(shakeY + dy)}px) scale(${o.s.toFixed(4)})`,
                opacity: o.p > 0 ? +(dim * op * (1 - o.gone)).toFixed(4) : 0,
                filter: filters || undefined,
              }}
            >
              {l.rows.map((row, ri) => (
                <div key={ri} style={{ height: n2(l.rowH) }}>
                  {row.map((seg, si) => renderSeg(seg, l.fs, si))}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** 醒目=垫底板 / 新动效·无底板时换成 SlamQuotePlate(逐帧动画版);其余情况原卡原样 */
function SlamQuote(props: EffectProps<SlamQuoteParams>) {
  return useEmph() === "plate" ? <SlamQuotePlate {...props} /> : <SlamQuoteClassic {...props} />;
}


export const slamQuoteDef: EffectDef<SlamQuoteParams> = {
  id: "slam-quote",
  addedAt: "2026-09-30",
  vTier: "still",

  name: "SlamQuote",
  description: "金句重锤 · 逐词进场,*重词*砸下带刀光、~划掉词~一笔划掉、^发光词^逐字亮起",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    lines: "不是|~更努力~\n而是|*选对方向*\n把力气|^用在刀刃上^",
    times: "0|0.4|1.2|1.6|2.6|3.0",
    strikeAt: 0,
    dimPast: true,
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
        { label: "居中", value: "center" },
        { label: "顶部", value: "top" },
        { label: "底部", value: "bottom" },
      ],
    },
    { key: "lines", label: "金句(一行一句,词用 | 分;*重词* ~划掉~ ^发光^)", type: "textarea" },
    { key: "times", label: "每个词出现秒(按先后 | 分隔)", type: "text" },
    { key: "strikeAt", label: "划掉的时刻(0 = 出现后 0.5s)", type: "range", min: 0, max: 20, step: 0.02, unit: "s" },
    { key: "dimPast", label: "讲到下一行时压暗前面", type: "toggle" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: SlamQuote,
};

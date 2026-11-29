import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useElapsed } from "../useAnimation";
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
} from "./accent";

export interface KaraokeLineParams {
  theme: "dark" | "light";
  position: "bottom" | "top" | "center";
  words: string; // 词块用 | 分隔
  wordMs: number; // 每个词的点亮时长
  wordTimes?: string; // 可选：每词开始点亮的秒数，用 | 分隔
  accent: string;
  offsetX?: number;
  offsetY?: number;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
  kLayout?: "last" | "flow"; // 精修版:末块放大做落点 / 整句等大
  kHit?: string; // 精修版:末块里收尾变色的字,留空 = 整块
}

function KaraokeLineClassic({ params, playToken }: EffectProps<KaraokeLineParams>) {
  const { position, words, wordMs, accent } = params;
  const elapsed = useElapsed(playToken, 30000);
  const list = words.split("|").map((s) => s.trim()).filter(Boolean);
  // 当前点亮到第几个词(全部说完后整句保持 ink)
  const customTimes = (params.wordTimes ?? "").split("|").map(part => Number(part.trim()));
  const hasCustomTimes = Boolean(params.wordTimes?.trim()) && customTimes.length === list.length &&
    customTimes.every((value, i) => Number.isFinite(value) && value >= 0 && (i === 0 || value >= customTimes[i - 1]));
  const now = hasCustomTimes ? customTimes.filter(value => elapsed >= value * 1000).length - 1
    : Math.floor((elapsed - 300) / wordMs);

  return (
    <div
      className={`hud ${glassClass(params.glass)} kl hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      <div data-fx-role="label" className="kl-line">
        {list.map((w, i) => {
          const cls = i < now ? "is-past" : i === now ? "is-now" : "";
          return (
            <span className={`kl-w ${cls}`} key={i}>
              {w}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/* ── 精修版「跟读字幕」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   底板从左滑入(横向弹簧)+ 竖线画下 → 整行浅色预告 → 每个字念到时点亮(变实色 + 一次轻弹),荧光笔色块跟着字往右推;
   正在说的词抬起放大、色块占字高 58%,说完回落、色块收成底线 → 末块快开口前底板向下长出 → 末块收尾变色做落点;
   有 __end 时最后 0.5s 逐字上飘模糊淡出、底板随后收起。全部画面是 t 的纯函数,只用行内样式 */
const KL = {
  padT: 34, padR: 54, padB: 40, padL: 58,
  lead: { fs: 70, ls: 2, w: 600, min: 30 }, // 前面几块(原作第一行)
  big: { fs: 118, ls: 4, w: 800, min: 44 }, // 末块落点(原作第二行)
  flow: { fs: 84, ls: 3, w: 700, min: 30 }, // 整句等大
  lh: 1.12, bigGap: 6, OUT: 0.5, CHAR: 0.145,
};
const KL_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const KL_M = 48; // 离画面边至少留的边
const KL_SAFE = 0.96; // 字宽是估算的,留一点余量

const kClamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const kProg = (t: number, a: number, b: number) => (b <= a ? (t >= b ? 1 : 0) : kClamp((t - a) / (b - a), 0, 1));
const kOut = (x: number) => 1 - Math.pow(1 - x, 3);
const kInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const kIn = (x: number) => x * x * x;
/** 阻尼弹簧:0 → 1,带一次轻微过冲(原样照搬) */
const kSpring = (dt: number, w: number, z: number) => (dt <= 0 ? 0 : 1 - Math.exp(-z * w * dt) * Math.cos(w * Math.sqrt(1 - z * z) * dt));
const kMix = (a: number, b: number, k: number) => a + (b - a) * k;
/** 估算字宽(em):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,其余 0.4 */
const kEm = (c: string) => ((c.codePointAt(0) ?? 0) >= 0x2e80 ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const kIsWord = (c: string) => /[A-Za-z0-9]/.test(c);

type KRole = typeof KL.lead;
type KSeg = { b: number; from: number; to: number };
const kSegW = (cs: string[], from: number, to: number, fs: number, ls: number) => {
  let w = 0;
  for (let i = from; i < to; i++) w += kEm(cs[i]) * fs + ls;
  return w;
};
/** 把若干词块排成行:优先在词块之间断;一块整行都放不下才在块内断(不拆英文单词、行首不放标点) */
function kLay(blocks: string[][], ids: number[], fs: number, ls: number, gap: number, maxW: number) {
  const lines: KSeg[][] = [];
  let cur: KSeg[] = [];
  let curW = 0;
  for (const b of ids) {
    const cs = blocks[b];
    const w = kSegW(cs, 0, cs.length, fs, ls);
    const lead = cur.length ? gap : 0;
    if (curW + lead + w <= maxW) {
      cur.push({ b, from: 0, to: cs.length });
      curW += lead + w;
      continue;
    }
    if (cur.length) lines.push(cur);
    cur = [];
    curW = 0;
    let from = 0;
    while (from < cs.length) {
      let to = from;
      let acc = 0;
      while (to < cs.length && acc + kEm(cs[to]) * fs + ls <= maxW) acc += kEm(cs[to++]) * fs + ls;
      if (to >= cs.length) {
        cur = [{ b, from, to }];
        curW = acc;
        break;
      }
      let at = to;
      while (at > from + 1 && ((kIsWord(cs[at - 1]) && kIsWord(cs[at])) || /[，。、！？：；,.!?:;）)」』》]/.test(cs[at]))) at--;
      if (at <= from) at = Math.max(from + 1, to);
      lines.push([{ b, from, to: at }]);
      from = at;
    }
  }
  if (cur.length) lines.push(cur);
  const width = (l: KSeg[]) => l.reduce((w, s, i) => w + (i ? gap : 0) + kSegW(blocks[s.b], s.from, s.to, fs, ls), 0);
  return { lines, w: Math.max(0, ...lines.map(width)) };
}
/** 定字号:原字号排得进两行就不缩(先换行),两行放不下才往下缩,到下限后多行兜底 */
function kFit(blocks: string[][], ids: number[], role: KRole, maxW: number) {
  const gapOf = (fs: number) => Math.max(16, fs * 0.25);
  for (let fs = role.fs; fs >= role.min; fs -= 2) {
    const ls = (role.ls * fs) / role.fs;
    const r = kLay(blocks, ids, fs, ls, gapOf(fs), maxW);
    if (r.lines.length <= 2) return { ...r, fs, ls, gap: gapOf(fs) };
  }
  const fs = role.min;
  const ls = (role.ls * fs) / role.fs;
  return { ...kLay(blocks, ids, fs, ls, gapOf(fs), maxW), fs, ls, gap: gapOf(fs) };
}
const kRgb = (accent: string): [number, number, number] => {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#f0a24f";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const kLight = (c: number[], k: number) => c.map((v) => Math.round(v + (255 - v) * k));
const kRgba = (c: number[], a: number) => `rgba(${c.map(Math.round).join(",")},${a})`;

function KaraokeLinePlate({ params, playToken }: EffectProps<KaraokeLineParams>) {
  const bare = usePlateBare(); // 新动效·无底板:不画暖白/深色底板(底色、投影、内描边);竖线、荧光笔色块照留,字改白色加投影,预告灰字调亮
  const { position, words, wordMs, accent } = params;
  const t0 = useCardElapsed(params as KaraokeLineParams & { __start?: number; __t?: number }, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string; centerOnStage?: boolean };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const spd = usePlateSpeed(); // 动画速度:逐词时间(starts / 逐字)和起止秒数不动,点亮/弹跳/入退场等动作按它加快
  const OUT = DUR - KL.OUT / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  // 以 a 为起点、o0~o1 秒(按 1 倍速写)的进度;弹簧用 KS(a, 起点偏移, 频率, 阻尼)
  const KP = (a: number, o0: number, o1: number) => kProg(t, a + o0 / spd, a + o1 / spd);
  const KS = (a: number, o: number, w: number, z: number) => kSpring((t - a) * spd - o, w, z);

  // ── 词块与时间:每块开始点亮 = 逐词时间(有效时)或 0.3s + i × 每词时长;块内逐字按口播节奏(约 0.145s/字)推进 ──
  const list = String(words ?? "").split("|").map((s) => s.trim()).filter(Boolean);
  if (!list.length) list.push(" ");
  const blocks = list.map((w) => Array.from(w));
  const nB = blocks.length;
  const per = Math.max(0.05, (Number(wordMs) || 420) / 1000);
  const custom = String(params.wordTimes ?? "").split("|").map((p) => Number(p.trim()));
  const useCustom = Boolean(params.wordTimes?.trim()) && custom.length === nB &&
    custom.every((v, i) => Number.isFinite(v) && v >= 0 && (i === 0 || v >= custom[i - 1]));
  const starts = blocks.map((_, i) => (useCustom ? custom[i] : 0.3 + i * per));
  const timing = blocks.map((cs, i) => {
    const D = i < nB - 1 ? starts[i + 1] - starts[i] : per;
    const step = Math.min(KL.CHAR, Math.max(0.02, (D * 0.85) / cs.length));
    const chars = cs.map((_, j) => starts[i] + j * step);
    return { start: starts[i], chars, end: chars[chars.length - 1] + Math.min(0.19, step * 1.3) };
  });
  // 收尾变色:末块里「收尾变色的字」那几个字;没填或没找到 = 末块整块
  const hitStr = String(params.kHit ?? "").trim();
  const lastStr = list[nB - 1];
  const hitAt = hitStr ? lastStr.indexOf(hitStr) : -1;
  const hitFrom = hitAt >= 0 ? Array.from(lastStr.slice(0, hitAt)).length : 0;
  const hitTo = hitAt >= 0 ? hitFrom + Array.from(hitStr).length : blocks[nB - 1].length;

  // ── 版面:躲脸只按默认大小、默认位置(scale=1、offset=0)算;不出画按真实 scale / offset ──
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const onStage = extra.centerOnStage === true; // 「换卡居中」交给 hud.css 的中心缩放
  const pos = onStage ? "center" : position;
  const vHalf = vertical && !onStage && extra.vTier === "half"; // 竖版半让档:卡从 y96 往下挂,人在 y700 以下
  const maxW = Math.min(vertical ? SW - 2 * KL_M : 1440, (SW - 2 * KL_M) / s);
  const avail = (maxW - KL.padL - KL.padR) * KL_SAFE;
  const flow = params.kLayout === "flow";
  const leadIds = flow ? blocks.map((_, i) => i) : blocks.slice(0, -1).map((_, i) => i);
  const bigIds = flow ? [] : [nB - 1];
  const leadRole = flow ? KL.flow : KL.lead;
  const leadFit = leadIds.length ? kFit(blocks, leadIds, leadRole, avail) : null;
  const bigFit = bigIds.length ? kFit(blocks, bigIds, KL.big, avail) : null;
  const leadH = leadFit ? leadFit.lines.length * leadFit.fs * KL.lh : 0;
  const bigH = bigFit ? bigFit.lines.length * bigFit.fs * KL.lh : 0;
  const W = Math.round(KL.padL + KL.padR + Math.max(leadFit?.w ?? 0, bigFit?.w ?? 0) / KL_SAFE);
  const H = Math.round(KL.padT + leadH + (bigFit ? (leadFit ? KL.bigGap : 0) + bigH : 0) + KL.padB);
  // 躲脸(scale=1、offset=0):横版底部锚点卡顶不高过 y700;竖版半让档 y96–700。放不下就整体缩小
  const faceZ = !vertical && pos === "bottom" ? Math.min(1, (SH - 120 - 700) / H) : vHalf ? Math.min(1, (700 - 96) / H) : 1;
  const frameZ = Math.min(1, (SH - 2 * KL_M) / (H * faceZ * s));
  const z = faceZ * frameZ;
  const Wb = W * z;
  const Hb = H * z;
  // 不出画:按真实 scale / offset 算出屏幕上的框,快出画就整块挪回来(宽度锁住,只平移)
  const left = SW / 2 + ox - (Wb * s) / 2;
  const right = left + Wb * s;
  const top = vHalf ? 96 + oy : pos === "bottom" ? SH - 120 + oy - Hb * s : pos === "top" ? 110 + oy : SH / 2 + oy - (Hb * s) / 2;
  const bottom = top + Hb * s;
  const shiftX = left < KL_M ? KL_M - left : right > SW - KL_M ? SW - KL_M - right : 0;
  const shiftY = top < KL_M ? KL_M - top : bottom > SH - KL_M ? SH - KL_M - bottom : 0;
  // 底部锚点从下沿放大、顶部/半让档从上沿放大(拉大不往画外冒);居中保持中心
  const anchorFix: CSSProperties = onStage
    ? {}
    : vHalf
      ? { transformOrigin: "50% 0", top: 96, bottom: "auto" }
      : pos === "bottom"
        ? { transformOrigin: "50% 100%" }
        : pos === "top"
          ? { transformOrigin: "50% 0" }
          : {};

  // ── 配色:亮底 = 原作暖白底板 + 墨色字;暗底 / 无底板 = 白字。没选色时照原作的琥珀 → 砖橙 ──
  const acc = kRgb(accent);
  const orange = !accent; // 没选色时用原作配色
  const light = params.theme === "light" && !bare;
  const INK = light ? [29, 26, 22] : [244, 241, 236];
  const HIT = light ? (orange ? [190, 58, 12] : acc.map((v) => v * 0.72)) : orange ? [255, 182, 39] : kLight(acc, 0.3);
  const markBg = light
    ? orange ? "linear-gradient(90deg, rgba(255,182,39,0.92), rgba(255,140,60,0.88))" : `linear-gradient(90deg, ${kRgba(kLight(acc, 0.3), 0.9)}, ${kRgba(acc, 0.85)})`
    : orange ? "linear-gradient(90deg, rgba(255,182,39,0.62), rgba(255,140,60,0.58))" : `linear-gradient(90deg, ${kRgba(acc, 0.62)}, ${kRgba(acc, 0.5)})`;
  const spineBg = orange ? "linear-gradient(#ffb627, #ff7a3d)" : `linear-gradient(${kRgba(kLight(acc, 0.25), 1)}, ${kRgba(acc, 1)})`;
  const prevA = light ? 0.2 : bare ? 0.4 : 0.26;

  // ── 整卡(照搬) ──
  const exitK = fin ? kIn(kProg(t, OUT, DUR)) : 0;
  const inK = kOut(KP(0, 0, 0.38));
  const sB = starts[nB - 1];
  const grow = bigFit && leadFit ? kInOut(KP(sB, -0.5, -0.12)) : 1;
  const plateScale = kMix(0.86, 1, KS(0, 0, 16, 0.62));
  const plateOp = inK * (fin ? 1 - kProg(t, OUT + 0.12 / spd, DUR) : 1);
  const spineK = kOut(KP(0, 0.08, 0.42)) * (fin ? 1 - kInOut(kProg(t, OUT, DUR - 0.08 / spd)) : 1);
  const markOp = fin ? 1 - KP(OUT, 0, 0.28) : 1;
  const leadPrev = kOut(KP(starts[0], -0.25, 0));
  const totalChars = blocks.reduce((a, cs) => a + cs.length, 0);
  const exStep = Math.min(0.022, 0.2 / Math.max(1, totalChars - 1));
  const gIdx: number[] = [];
  blocks.reduce((a, cs) => (gIdx.push(a), a + cs.length), 0);

  const renderLines = (fit: NonNullable<typeof leadFit>, role: KRole, isBig: boolean) =>
    fit.lines.map((line, li) => (
      <div key={li} style={{ position: "relative", display: "block", whiteSpace: "nowrap", lineHeight: KL.lh, fontSize: fit.fs, fontWeight: role.w, letterSpacing: fit.ls }}>
        {line.map((seg, si) => {
          const w = timing[seg.b];
          const cs = blocks[seg.b];
          const n = cs.length;
          const k = fit.fs / role.fs;
          const preview = isBig ? kOut(KP(w.start, -0.4, -0.05)) : leadPrev;
          // 当前词:抬起放大;念完回落但保持点亮
          const lift = KS(w.start, -0.04, 18, 0.5) - KS(w.end, 0.06, 14, 0.75);
          // 荧光笔:随字推进;当前词高 58%,念完收成 20% 的底线
          let lastLit = 0;
          for (let i = 0; i < n; i++) if (t >= w.chars[i]) lastLit = i + 1;
          let within = 0;
          if (t >= w.start) {
            const a = w.chars[Math.min(lastLit - 1, n - 1)];
            const b = lastLit < n ? w.chars[lastLit] : w.end;
            within = kClamp((lastLit - 1 + kOut(kProg(t, a, b))) / n, 0, 1);
          }
          const segK = kClamp((within * n - seg.from) / (seg.to - seg.from), 0, 1);
          const mh = kMix(0.58, 0.2, kInOut(KP(w.end, -0.02, 0.26)));
          const isLast = seg.b === nB - 1;
          const hitK = kOut(KP(w.end, -0.05, 0.3));
          return (
            <span
              key={si}
              style={{
                position: "relative", display: "inline-block", marginLeft: si ? fit.gap : 0, transformOrigin: "0% 80%",
                transform: `translateY(${(-6 * k * lift).toFixed(2)}px) scale(${(1 + 0.045 * lift).toFixed(4)})`,
              }}
            >
              <span
                style={{
                  position: "absolute", left: -8 * k, right: -8 * k, bottom: "0.08em", height: `${mh.toFixed(3)}em`, borderRadius: "0.14em",
                  background: markBg, transformOrigin: "0% 50%", transform: `scaleX(${segK.toFixed(4)})`, opacity: markOp, zIndex: 0,
                }}
              />
              {cs.slice(seg.from, seg.to).map((c, jj) => {
                const j = seg.from + jj;
                const ct = w.chars[j];
                const lit = kOut(KP(ct, -0.02, 0.14));
                const pop = KS(ct, -0.02, 26, 0.38); // 被念到的瞬间轻弹
                const bump = lit > 0 ? pop - lit : 0;
                const alpha = kMix(prevA * preview, 1, lit);
                const hk = isLast && j >= hitFrom && j < hitTo ? hitK : 0;
                const col = INK.map((v, ci) => Math.round(kMix(v, HIT[ci], hk)));
                // 退场:逐字向上收、模糊、淡出
                const g = gIdx[seg.b] + j;
                const ex = fin ? kIn(KP(OUT, g * exStep, 0.3 + g * exStep)) : 0;
                const y = (kMix(14 * (1 - preview), 0, lit) + (1 - lit) * 4 - 22 * ex - 10 * bump) * k;
                return (
                  <span
                    key={jj}
                    style={{
                      position: "relative", display: "inline-block", zIndex: 1, whiteSpace: "pre",
                      opacity: +(alpha * (1 - ex)).toFixed(3), color: `rgb(${col.join(",")})`,
                      transform: `translateY(${y.toFixed(2)}px) scale(${(1 + 0.1 * bump).toFixed(4)})`,
                      filter: ex > 0 ? `blur(${(6 * ex).toFixed(2)}px)` : undefined,
                    }}
                  >
                    {c}
                  </span>
                );
              })}
            </span>
          );
        })}
      </div>
    ));

  return (
    <div
      className={`hud klx hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...anchorFix }}
    >
      {/* 外框按缩放后的整卡占位(含末块长出后的高度),锚点不随动画漂;内容从框顶往下长 */}
      <div style={{ position: "relative", width: Wb, height: Hb, flex: "none" }}>
        <div
          style={{
            position: "absolute", left: 0, top: 0, width: W, transformOrigin: "0 0",
            transform: `translate(${(shiftX / s).toFixed(2)}px, ${(shiftY / s).toFixed(2)}px) scale(${z.toFixed(4)})`,
          }}
        >
          <div
            data-fx-role="group"
            style={{
              position: "relative", boxSizing: "border-box", width: W, padding: `${KL.padT}px ${KL.padR}px ${KL.padB}px ${KL.padL}px`,
              fontFamily: KL_FONT, WebkitFontSmoothing: "antialiased",
              transform: `translate(${(kMix(-24, 0, inK) - 30 * exitK).toFixed(2)}px, ${(-10 * exitK).toFixed(2)}px)`,
              filter: bare ? BARE_SHADOW : undefined,
            }}
          >
            {!bare && (
              <div
                style={{
                  position: "absolute", inset: 0, borderRadius: 28, transformOrigin: "0% 50%",
                  background: light
                    ? "linear-gradient(135deg, rgba(255,253,248,0.90), rgba(252,246,234,0.84))"
                    : "linear-gradient(135deg, rgba(28,28,33,0.90), rgba(16,16,20,0.84))",
                  boxShadow: light
                    ? "0 24px 60px rgba(70,48,18,0.18), 0 2px 8px rgba(70,48,18,0.10), inset 0 0 0 1.5px rgba(255,255,255,0.75)"
                    : "0 24px 60px rgba(0,0,0,0.32), 0 2px 8px rgba(0,0,0,0.2), inset 0 0 0 1.5px rgba(255,255,255,0.07)",
                  opacity: +plateOp.toFixed(3),
                  transform: `scaleX(${(plateScale * kMix(1, 0.92, exitK)).toFixed(4)})`,
                }}
              />
            )}
            <div
              style={{
                position: "absolute", left: 0, top: 30, bottom: 30, width: 7, borderRadius: 4, background: spineBg,
                transformOrigin: "50% 0%", transform: `scaleY(${spineK.toFixed(4)})`,
              }}
            />
            <div data-fx-role="label">
              {leadFit && renderLines(leadFit, leadRole, false)}
              {bigFit && (
                <div
                  style={{
                    height: +(bigH * grow).toFixed(2), marginTop: leadFit ? +(KL.bigGap * grow).toFixed(2) : 0,
                    overflow: grow < 1 ? "hidden" : "visible",
                  }}
                >
                  {renderLines(bigFit, KL.big, true)}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function KaraokeLine(props: EffectProps<KaraokeLineParams>) {
  return useEmph() === "plate" ? <KaraokeLinePlate {...props} /> : <KaraokeLineClassic {...props} />;
}

export const karaokeLineDef: EffectDef<KaraokeLineParams> = {
  id: "karaoke-line",
  name: "KaraokeLine",
  description: "跟读高亮句 · 说到哪个词点亮哪个",
  tags: ["扫过点亮"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "bottom",
    words: "关键的话|逐词点亮|让观众|跟着你|读完|这一句",
    wordMs: 420,
    wordTimes: "",
    accent: "blue",
    kLayout: "last",
    kHit: "",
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
        { label: "底部", value: "bottom" },
        { label: "顶部", value: "top" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "words", label: "词块(| 分隔,跟语速对齐)", type: "text" },
    { key: "wordMs", label: "每词时长", type: "range", min: 150, max: 1000, step: 10, unit: "ms" },
    { key: "wordTimes", label: "逐词开始时间（距本卡开始）", type: "text" },
    { key: "accent", label: "点亮颜色", type: "select", options: ACCENT_OPTIONS },
    {
      key: "kLayout",
      label: "版式(精修版)",
      type: "select",
      options: [
        { label: "末块放大做落点", value: "last" },
        { label: "整句等大", value: "flow" },
      ],
    },
    { key: "kHit", label: "收尾变色的字(精修版,留空=末块整块)", type: "text" },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
  ],
  Component: KaraokeLine,
};

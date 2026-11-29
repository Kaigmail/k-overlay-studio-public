import type { EffectDef, EffectProps } from "../types";
import { useElapsed } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { useStageRatio } from "../../stage";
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

export interface DecryptTextParams {
  theme: "dark" | "light";
  position: "center" | "top" | "bottom" | "left" | "right";
  kicker: string;
  text: string; // *关键词* 高亮
  lockMs: number; // 每个字符锁定间隔
  accent: string;
  offsetX?: number;
  offsetY?: number;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
}

const CHARSET = "!<>-_\\/[]{}—=+*^?#01";

/** 确定性乱码:同一(字符位, 时刻)每次渲染结果一致,导出稳定 */
function scrambleChar(i: number, tick: number) {
  return CHARSET[(i * 31 + tick * 17) % CHARSET.length];
}

/** React Bits「Decrypted Text」风格:乱码逐字解密(科技款) */
function DecryptTextClassic({ params, playToken }: EffectProps<DecryptTextParams>) {
  const { position, kicker, text, lockMs, accent } = params;
  const elapsed = useElapsed(playToken, 30000);
  const tick = Math.floor(elapsed / 55); // 乱码翻动频率

  // 解析 *关键词*:标记每个字符是否属于关键词
  const chars: { c: string; key: boolean }[] = [];
  text.split(/(\*[^*]+\*)/).forEach((seg) => {
    const isKey = seg.startsWith("*") && seg.endsWith("*");
    for (const c of isKey ? seg.slice(1, -1) : seg) chars.push({ c, key: isKey });
  });

  const lockedCount = Math.max(0, Math.floor((elapsed - 350) / lockMs));

  return (
    <div
      data-fx-role="group" className={`hud ${glassClass(params.glass)} dt hud-anchor hud-anchor--${position}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      {kicker && <div className="dt-kicker" data-small-text="kicker">{kicker}</div>}
      <div data-fx-role="label" className="dt-line">
        {chars.map((ch, i) => {
          const locked = i < lockedCount;
          if (ch.c === " " || ch.c === "　") return <span key={i}> </span>;
          return (
            <span
              className={`dt-ch ${locked ? "is-locked" : "is-scramble"} ${ch.key ? "dt-key" : ""}`}
              key={i}
            >
              {locked ? ch.c : scrambleChar(i, tick)}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/* ══════════ 醒目=垫底板:逐拍移植「解密揭晓」参考作品 ══════════
   深墨底板从左展开 + 四角标收拢;乱码 24 次/秒换字,逐字解出(强调色块从上往下擦掉 + 0.86→1 回弹);
   顶部状态 + 百分比 + 底部进度条同步走满;解完一道淡光扫过;退场先重新加密再从右往左收。
   画面全是 t 的纯函数(乱码用 (字序号, 帧号) 哈希),导出逐帧确定。 */
// 宽字乱码池:符号 + 片假名,再混进这句话自己的字(见 DecryptTextPlate),不带任何具体话题的词
const DT_POOL_BASE = Array.from("░▒#%&@$Δ∑Ω◇◆╳※01アイウエオカキクケコサシスセソ");
const DT_POOL_NARROW = Array.from("#%&@$Δ∑Ω01<>/=+?");
const DT_PAPER = "#F8F4EA";
const DT_INK = "rgba(14,16,20,0.86)";
const DT_MONO = '"SF Mono", Menlo, "PingFang SC", monospace';
const DT_LOCK0 = 0.22;
const DT_OUT = 0.3;
const DT_FACE_X = 700;
const DT_MARGIN = 48;
const DT_SAFE = 0.96;

function dtHash(a: number, b: number) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const dtClamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const dtSeg = (t: number, a: number, b: number) => dtClamp((t - a) / (b - a));
const dtOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const dtOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const dtInCubic = (x: number) => x * x * x;
const dtOutBack = (x: number) => {
  const s = 1.9;
  x -= 1;
  return x * x * ((s + 1) * x + s) + 1;
};

const dtIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const dtIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 字格宽(em):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,其他 0.4 */
function dtCellEm(c: string) {
  if (dtIsWide(c)) return 1;
  if (c === " " || c === "\u3000") return 0.3;
  if (/[A-Z0-9]/.test(c)) return 0.66;
  if (/[a-z]/.test(c)) return 0.56;
  return 0.4;
}
const DT_GAP_EM = 4 / 68; // 字格间距(参考 68px 字 + 4px 间距)
/** mono 小字宽(em):拉丁 0.62、全角 1,外加字距 */
const dtMonoEm = (s: string, ls: number) => Array.from(s).reduce((w, c) => w + (dtIsWide(c) ? 1 : 0.62) + ls, 0);

/** 卡片(缩放前)最大宽:横版不越过人脸线、竖版左右留 48 不出画;按锚点缩放原点把 scale/offsetX 算进去。
 *  横版人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:用户拉大/拖开就是自己选的,卡按比例真变大、锁宽只平移;
 *  不出画按真实 scale、offsetX 算(离画面边 DT_MARGIN) */
function dtMaxWidth(vertical: boolean, position: string, s: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  s = Math.max(0.2, s);
  if (position === "left" || position === "right") {
    const frame = dtWidthWithin(SW, position, s, ox, DT_MARGIN);
    if (vertical) return frame;
    const face = SW - DT_FACE_X; // 左锚右缘不过 x700,右锚左缘不过 x1220(两边都离画面边 1220)
    return Math.min(dtWidthWithin(SW, position, 1, 0, face), frame);
  }
  // 居中 / 顶部 / 底部:缩放原点在中心
  const frameHalf = (cx: number) => Math.min(cx - DT_MARGIN, SW - DT_MARGIN - cx);
  let w = (2 * frameHalf(SW / 2 + ox)) / s;
  if (!vertical && position !== "bottom") {
    // 和人脸同一高度:整张挪到脸左边/右边时不越过人脸线;压在脸上挪不开就限宽(只能靠缩小)
    const cx = SW / 2; // 只按默认位置、默认大小算
    let faceHalf = frameHalf(cx);
    if (cx <= DT_FACE_X) faceHalf = Math.min(faceHalf, DT_FACE_X - cx);
    else if (cx >= SW - DT_FACE_X) faceHalf = Math.min(faceHalf, cx - (SW - DT_FACE_X));
    else faceHalf = Math.min(faceHalf, 500);
    w = Math.min(w, 2 * faceHalf);
  }
  return Math.max(160, w);
}

/** 左/右锚点:卡的远端边不越过离画面边 limit 的那条线时,允许的最大宽。
 *  左锚从左边缩放、右锚从右边缩放(卡根 transformOrigin right),近端边固定,只往里长 */
function dtWidthWithin(SW: number, position: string, s: number, ox: number, limit: number) {
  const edge = 120;
  if (position === "left") return (SW - limit - edge - ox) / s;
  return (SW - edge + ox - limit) / s;
}

type DtChar = { c: string; key: number }; // key = 重点词段序号,-1 = 普通字
/** 字格后的间距(em):英文单词内部不加,免得字母散开 */
const dtGapEm = (a: string, b: string | undefined) => (b && dtIsWord(a) && dtIsWord(b) ? 0 : DT_GAP_EM);
const dtLineEm = (chars: DtChar[]) =>
  chars.reduce((w, ch, i) => w + dtCellEm(ch.c) + (i < chars.length - 1 ? dtGapEm(ch.c, chars[i + 1].c) : 0), 0);
/** 两行断点:最均衡、不拆英文词、标点不放行首,尽量不拆重点词 */
function dtBreak2(chars: DtChar[]) {
  let best: { at: number; maxW: number; cost: number } | null = null;
  for (let i = 1; i < chars.length; i++) {
    const a = chars[i - 1];
    const b = chars[i];
    if (dtIsWord(a.c) && dtIsWord(b.c)) continue;
    if (/[，。、！？：；,.!?:;）)」』》]/.test(b.c)) continue;
    const maxW = Math.max(dtLineEm(dtTrim(chars.slice(0, i))), dtLineEm(dtTrim(chars.slice(i))));
    const inKey = a.key >= 0 && a.key === b.key;
    const cost = maxW * (inKey ? 1.5 : 1);
    if (!best || cost < best.cost) best = { at: i, maxW, cost };
  }
  return best;
}
/** 行首行尾的空格不占位 */
function dtTrim(line: DtChar[]) {
  let a = 0;
  let b = line.length;
  while (a < b && line[a].c.trim() === "") a++;
  while (b > a && line[b - 1].c.trim() === "") b--;
  return line.slice(a, b);
}
/** 兜底:最小字号两行仍放不下时按宽度贪心折行(宁可多一行也不出画) */
function dtGreedy(chars: DtChar[], maxEm: number) {
  const cuts: number[] = [];
  let acc = 0;
  chars.forEach((ch, i) => {
    const w = dtCellEm(ch.c) + dtGapEm(ch.c, chars[i + 1]?.c);
    if (i > 0 && acc + dtCellEm(ch.c) > maxEm) {
      cuts.push(i);
      acc = 0;
    }
    acc += w;
  });
  return cuts;
}

function DecryptTextPlate({ params, playToken }: EffectProps<DecryptTextParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉正文深底、状态行两个深色小胶囊和解完后的扫光,角标、进度条、强调色块照留
  const { position, kicker, text, lockMs, accent } = params;
  const tp = params as DecryptTextParams & { __t?: number; __start?: number; __end?: number };
  const t = useCardElapsed(tp, playToken);
  const spd = usePlateSpeed(); // 动画速度:lockMs 逐字解出时刻是卡点不动,其余动作(展开/闪色/扫光/退场)加快
  const ts = t * spd; // 卡内动作时间(仅给没有卡点的入场/乱码刷新/呼吸用)
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const dur = typeof tp.__end === "number" ? tp.__end - (tp.__start ?? 0) : null;
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.blue;
  const extra = params as { scale?: number; __scale?: number };
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const maxW = dtMaxWidth(vertical, position, cardScale, params.offsetX ?? 0) * DT_SAFE;

  // ── 拆字(*关键词* 用强调色) ──
  const chars: DtChar[] = [];
  let kSeg = 0;
  (text || "").split(/(\*[^*]+\*)/).filter(Boolean).forEach((sg) => {
    const isKey = sg.startsWith("*") && sg.endsWith("*") && sg.length > 2;
    const key = isKey ? kSeg++ : -1;
    Array.from(isKey ? sg.slice(1, -1) : sg).forEach((c) => chars.push({ c, key }));
  });
  const N = chars.length;
  // 乱码池 = 通用符号 + 本句里的全角字(去重),换什么主题乱码都像「这句话被打乱」
  const widePool = [...DT_POOL_BASE, ...new Set(chars.map((ch) => ch.c).filter((c) => dtIsWide(c) && !/[，。、！？：；（）「」『』《》]/.test(c)))];

  // ── 排版:一行原字号 → 一行微缩(88%) → 两行(缩到 44) → 44 号贪心多行 ──
  const PAD_L = 34;
  const PAD_R = 34 + 8; // 参考作品底板 580 宽、字列 572,右侧多出 8
  const availText = maxW - PAD_L - PAD_R;
  const F0 = 68;
  const FMIN = 44;
  const oneEm = dtLineEm(dtTrim(chars));
  const two = dtBreak2(chars);
  let F = FMIN;
  let cuts: number[] | null = null;
  for (let f = F0; f >= F0 * 0.88 && !cuts; f--) if (oneEm * f <= availText) { F = f; cuts = []; }
  for (let f = F0; f >= FMIN && !cuts; f--) {
    if (oneEm * f <= availText) { F = f; cuts = []; }
    else if (two && two.maxW * f <= availText) { F = f; cuts = [two.at]; }
  }
  if (!cuts) cuts = dtGreedy(chars, availText / FMIN);
  const bounds = [0, ...cuts, N];
  const lines = bounds.slice(0, -1).map((a, li) => {
    const idx = Array.from({ length: bounds[li + 1] - a }, (_, j) => a + j);
    // 行首/行尾空格不画
    while (idx.length && chars[idx[0]].c.trim() === "") idx.shift();
    while (idx.length && chars[idx[idx.length - 1]].c.trim() === "") idx.pop();
    return idx;
  });
  const textW = Math.max(0, ...lines.map((ln) => dtLineEm(ln.map((i) => chars[i])) * F));

  // ── 顶部状态行:小字 18,kicker 有值时替换状态字 ──
  const META_F = 18;
  const META_LS = 0.12;
  const tagDoing = kicker || "DECRYPTING";
  const tagDone = kicker || "DECRYPTED · 已解密";
  const tagW = Math.max(dtMonoEm(tagDoing, META_LS), dtMonoEm(tagDone, META_LS)) * META_F + 20;
  const pctW = dtMonoEm("100%", META_LS) * META_F + 20;
  const metaW = 4 + 10 + 10 + tagW + 16 + pctW + 4;
  const W = Math.min(Math.max(textW + PAD_L + PAD_R, metaW), Math.max(maxW, textW + PAD_L + PAD_R));
  const tagMax = W - (4 + 10 + 10 + 16 + pctW + 4);

  // ── 节拍:每字解出间隔 = lockMs(字多时整句压在 1.6s 内解完) ──
  const lockable = chars.map((ch) => ch.c.trim() !== "");
  const lockOrder: number[] = [];
  let nLock = 0;
  chars.forEach((_, i) => lockOrder.push(lockable[i] ? nLock++ : -1));
  const STEP = Math.min(Math.max(0.02, (lockMs || 90) / 1000), nLock > 1 ? 1.6 / (nLock - 1) : 1);
  const doneT = DT_LOCK0 + Math.max(0, nLock - 1) * STEP;
  const tick = Math.floor(ts * 24); // 乱码 24 次/秒换字

  // 进场:底板从左向右展开;退场:先重新加密 0.06s 再从右向左收起
  const exit0 = dur == null ? Infinity : dur - DT_OUT / spd;
  const open = dtOutExpo(dtSeg(ts, 0, 0.32));
  const ex = dur == null ? 0 : dtSeg(t, exit0, dur);
  const close = dur == null ? 0 : dtInCubic(dtSeg(t, exit0 + 0.06 / spd, dur));
  const reveal = open * (1 - close);
  const shiftX = (1 - open) * -24 + close * -16;
  const gone = dur != null && t >= dur;

  // 角标:入场从外向内收拢,停留时轻微呼吸
  const brIn = dtOutBack(dtSeg(ts, 0.08, 0.42));
  const breathe = Math.sin(ts * 2.4) * 1.5 * dtSeg(t, doneT + 0.12 / spd, doneT + 0.52 / spd);
  const brOff = (1 - brIn) * 22 + breathe;
  const brOp = dtClamp(brIn * 1.2);

  // 逐字解码
  let locked = 0;
  const cell = (i: number, next: number | undefined) => {
    const ch = chars[i];
    const mr = F * dtGapEm(ch.c, next == null ? undefined : chars[next].c);
    const em = dtCellEm(ch.c);
    const cw = em * F;
    const base = { position: "relative" as const, width: cw, height: F * (84 / 68), flex: "none" as const };
    if (!lockable[i]) return <div key={i} style={{ ...base, marginRight: mr }} />;
    const o = lockOrder[i];
    const lockT = DT_LOCK0 + o * STEP;
    const appear = Math.min(0.04 + o * 0.025, lockT - 0.02); // 乱码先陆续出现
    const reScramble = ex > 0 && dtHash(i, 99) < 0.4 + ex * 2; // 退场时重新加密
    let g = "";
    let color = DT_PAPER;
    let op = 1;
    let sc = 1;
    let y = 0;
    let flash = 0;
    let keyK = -1;
    if (t < appear) g = "";
    else if (t < lockT || reScramble) {
      const pool = em < 0.9 ? DT_POOL_NARROW : widePool;
      g = pool[Math.floor(dtHash(i + 1, tick + i * 7) * pool.length)];
      const paper = dtHash(i, tick) < 0.22;
      color = paper ? DT_PAPER : acc;
      op = (0.55 + 0.45 * dtHash(i * 3, tick)) * (paper ? 1 : 0.55); // 强调色乱码 = 0.55 透明的强调色
      y = (dtHash(i * 5, tick) - 0.5) * 6;
      sc = 0.86;
    } else {
      locked++;
      g = ch.c;
      const k = dtSeg(t, lockT, lockT + 0.28 / spd);
      sc = 0.86 + 0.14 * dtOutBack(k);
      color = DT_PAPER;
      flash = 1 - dtOutCubic(dtSeg(t, lockT, lockT + 0.22 / spd));
      // 重点词:解出时先米白压在强调色块上(同参考),色块擦掉的同时淡成强调色
      if (ch.key >= 0) keyK = 1 - flash;
    }
    return (
      <div key={i} style={{ ...base, display: "flex", alignItems: "center", justifyContent: "center", marginRight: mr }}>
        {/* 解出瞬间:强调色块从上往下擦掉(垫在字后面,字压在色块上) */}
        <span
          style={{
            position: "absolute", left: -2, right: -2, top: F * (6 / 68), bottom: F * (6 / 68), background: acc,
            opacity: flash > 0 ? 1 : 0, clipPath: `inset(${((1 - flash) * 100).toFixed(2)}% 0 0 0)`,
          }}
        />
        <span
          style={{
            position: "relative", display: "block", fontSize: F, fontWeight: 600, lineHeight: 1, color, opacity: +op.toFixed(3),
            transformOrigin: "50% 60%", transform: `translateY(${y.toFixed(2)}px) scale(${sc.toFixed(4)})`, whiteSpace: "pre",
          }}
        >
          {g}
          {keyK >= 0 && <span style={{ position: "absolute", left: 0, top: 0, color: acc, opacity: +keyK.toFixed(3) }}>{g}</span>}
        </span>
      </div>
    );
  };
  const lineEls = lines.map((ln, li) => (
    <div key={li} style={{ display: "flex", position: "relative" }}>
      {ln.map((i, j) => cell(i, ln[j + 1]))}
    </div>
  ));

  // 进度:解码时走满;退场重新加密时按还解着的字数回落,状态字同步改回「解密中」
  const prog = dtClamp(dtSeg(t, 0.12, doneT + 0.02));
  const exiting = ex > 0;
  const p = exiting ? Math.round((locked / Math.max(1, nLock)) * 100) : Math.round(prog * 100);
  const pctText = (p >= 100 ? "100" : String(p).padStart(3, "0")) + "%";
  const done = t >= doneT && !(exiting && locked < nLock);
  const barOp = 1 - 0.5 * dtSeg(t, doneT + 0.42 / spd, doneT + 0.92 / spd);

  // 解完后一道淡光扫过整句
  const sw = dtOutCubic(dtSeg(t, doneT + 0.12 / spd, doneT + 0.72 / spd));
  const sweepLeft = -160 + sw * (W + 180);

  const brackets = [0, 1, 2, 3].map((i) => {
    const sx = i === 0 || i === 2 ? -1 : 1;
    const sy = i < 2 ? -1 : 1;
    return (
      <span
        key={i}
        style={{
          position: "absolute", width: 18, height: 18, boxSizing: "border-box",
          ...(sx < 0 ? { left: -6, borderLeft: `3px solid ${acc}` } : { right: -6, borderRight: `3px solid ${acc}` }),
          ...(sy < 0 ? { top: -6, borderTop: `3px solid ${acc}` } : { bottom: -6, borderBottom: `3px solid ${acc}` }),
          transform: `translate(${(sx * brOff).toFixed(2)}px, ${(sy * brOff).toFixed(2)}px)`, opacity: +brOp.toFixed(3),
        }}
      />
    );
  });

  return (
    // 有终点时退场自己收(重新加密 + 从右往左收),行内 opacity:1 盖掉 hud.css 通用的 [data-outro] .hud 淡出
    // 右锚从右边缘缩放:拉大只往左长,右缘不出画(换卡居中时交给 CSS 的中心缩放)
    <div
      className={`hud hud-anchor hud-anchor--${position}`}
      style={{
        ...offsetVars(params), ...(dur != null ? { opacity: 1 } : null),
        ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "right center" } : null),
      }}
    >
      <div
        style={{
          position: "relative", width: W,
          fontFamily: 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)',
          transform: `translateX(${shiftX.toFixed(2)}px)`, opacity: gone ? 0 : 1,
          filter: bare ? BARE_SHADOW : undefined,
        }}
      >
        <div
          style={{
            display: "flex", alignItems: "flex-start", justifyContent: "space-between", minHeight: 30, padding: "0 4px",
            fontSize: META_F, lineHeight: 1.3, letterSpacing: `${META_LS}em`, color: DT_PAPER, fontFamily: DT_MONO,
            clipPath: `inset(0 ${((1 - reveal) * 100).toFixed(3)}% 0 0)`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
            <span style={{ width: 10, height: 10, flex: "none", background: acc, opacity: done ? 1 : tick % 4 < 2 ? 1 : 0.25 }} />
            <span style={{ background: bare ? undefined : DT_INK, padding: "3px 10px", color: done ? acc : DT_PAPER, maxWidth: tagMax, boxSizing: "border-box" }}>
              {done ? tagDone : tagDoing}
            </span>
          </div>
          <span style={{ background: bare ? undefined : DT_INK, padding: "3px 10px", color: acc, flex: "none", whiteSpace: "nowrap" }}>{pctText}</span>
        </div>
        <div
          style={{
            position: "relative", marginTop: 10, background: bare ? undefined : DT_INK, padding: `30px ${PAD_R}px 34px ${PAD_L}px`, boxSizing: "border-box",
            clipPath: `inset(-10px ${((1 - reveal) * 100).toFixed(3)}% -10px -10px)`,
          }}
        >
          <div
            style={{
              position: "absolute", top: 0, bottom: 0, width: 140, left: sweepLeft, pointerEvents: "none",
              background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,236,190,0.16), rgba(255,255,255,0))",
              opacity: !bare && sw > 0 && sw < 1 ? 1 : 0,
            }}
          />
          <div style={{ position: "relative" }}>{lineEls}</div>
          <div style={{ position: "absolute", left: 34, right: 34, bottom: 18, height: 3, background: "rgba(255,255,255,0.10)" }}>
            <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(prog * 100).toFixed(2)}%`, background: acc, opacity: +barOp.toFixed(3) }} />
          </div>
          {brackets}
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板时换成 DecryptTextPlate(逐帧动画版);其余情况原卡原样 */
function DecryptText(props: EffectProps<DecryptTextParams>) {
  return useEmph() === "plate" ? <DecryptTextPlate {...props} /> : <DecryptTextClassic {...props} />;
}

export const decryptTextDef: EffectDef<DecryptTextParams> = {
  id: "decrypt-text",
  name: "DecryptText",
  description: "解密文字 · 乱码逐字解密成真文字",
  tags: ["故障噪点", "逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    kicker: "REVEAL",
    text: "科技感揭晓:*乱码里解出答案*",
    lockMs: 90,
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
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
      ],
    },
    { key: "kicker", label: "小标签(可空)", type: "text" },
    { key: "text", label: "文字(*关键词* 高亮)", type: "text" },
    { key: "lockMs", label: "解密速度(每字)", type: "range", min: 30, max: 300, step: 10, unit: "ms" },
    { key: "accent", label: "关键词颜色", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
  ],
  Component: DecryptText,
};

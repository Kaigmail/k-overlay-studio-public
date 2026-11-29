import type { CSSProperties, ReactNode } from "react";
import type { EffectProps } from "../types";
import { BARE_SHADOW, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo, isVideoSrc } from "./MediaImg";
import { hasVecIcon, VecIcon } from "./vecIcons";
import { ACCENT_SWATCH, ACCENT_VAR, lockFit, offsetVars } from "./accent";
import type { InfoBoardParams } from "./InfoBoard";

/*
 * 信息板 · 精修版(醒目开「垫底板 / 新动效·无底板」时走)。
 * 逐拍照搬隔离 Opus 原作 board.html 的 renderAt:板子从左擦开、随讲述往下长(已出现的行不挪位),
 * 左侧细导轨上一根发光指示条缓动滑到当前行并伸缩成该行高度,讲过的行压暗降饱和,
 * 标题逐字上浮 + 强调行回弹放大 + 荧光笔扫底,配图逐行打字,对勾描边画出落定轻弹,
 * 警示三角落地晃动后持续发脉冲环。退场:各行自下而上和板子一起收走(原作是字先淡没、空板再停一瞬,这里改成同步收)。
 * 每行画什么全按 rows 的类型和字段走,配图/图标来自参数,不写死任何一期的内容。
 */

type RGB = [number, number, number];
type TChar = { c: string; key: boolean };
type Fit = { fs: number; lines: TChar[][] };
interface Row {
  type: string;
  a: string;
  b: string;
  c: string;
  size?: number;
}

const B = { W: 600, minW: 360, padL: 64, padR: 36, padT: 36, padB: 34, gap: 26, radius: 22, OUTLEN: 0.5 };
const FACE_X = 700; // 横版人脸左缘约 720,左锚点卡右缘不越过(右锚点对称 1220)
const V_MARGIN = 48; // 不出画:离画面边至少 48px
const SAFE = 0.96; // 字宽是估算的,留一点余量
const INK = "#F4F1EA";
const GREEN: RGB = [61, 220, 132];
const RED: RGB = [255, 95, 87];
const AMBER: RGB = [255, 194, 74];
const MONO = '"SF Mono", Menlo, Consolas, monospace';
const FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';

/* ── 原作的工具函数(原样搬) ── */
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// 先比端点:没有 __end 时退场时刻是 Infinity,直接相除会出 NaN
const prog = (t: number, s: number, d: number) => (t <= s ? 0 : t >= s + d ? 1 : (t - s) / d);
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const backOut = (x: number) => {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mixRgb = (a: RGB, b: RGB, x: number): RGB => [0, 1, 2].map((i) => Math.round(lerp(a[i], b[i], x))) as RGB;

function accRgb(accent?: string): RGB {
  // 预设取色盘近似色,自定义色直接用
  const a = accent ?? "orange";
  const hex = /^#[0-9a-fA-F]{6}$/.test(a) ? a : ACCENT_SWATCH[a] ?? "#FF7A2F";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function parseRows(raw: string): Row[] {
  return (raw ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [typeRaw = "", a = "", b = "", c = ""] = l.split("|").map((s) => s.trim());
      const [type, sizeRaw] = typeRaw.split("@");
      const parsed = parseFloat(sizeRaw);
      const size = Number.isFinite(parsed) && parsed >= 0.5 && parsed <= 2.5 ? parsed : undefined;
      return { type: type.trim(), a, b, c, size };
    });
}

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限(同 TermCard) ── */
const isWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const isWord = (c: string) => /[A-Za-z0-9]/.test(c);
const em = (c: string) => (isWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const monoEm = () => 0.62;
type Measure = (c: string) => number;
const lineW = (cs: TChar[], m: Measure, fs: number, ls: number) => cs.reduce((w, ch) => w + (m(ch.c) + ls) * fs, 0);
const trim = (cs: TChar[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a].c === " ") a++;
  while (b > a && cs[b - 1].c === " ") b--;
  return cs.slice(a, b);
};
function split2(cs: TChar[], m: Measure): [TChar[], TChar[]] | null {
  const w = cs.map((ch) => m(ch.c));
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1].c;
    const b = cs[i].c;
    const cost = Math.max(acc, total - acc) * (cs[i - 1].key && cs[i].key ? 1.25 : 1) * (a === " " || b === " " ? 0.97 : 1) * (cs[i - 1].key !== cs[i].key ? 0.8 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (isWord(a) && isWord(b)) continue;
    if (/[，。、！？：；,.!?:;）)」』》·]/.test(b)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  if (!pick) return null;
  return [trim(cs.slice(0, pick.at)), trim(cs.slice(pick.at))];
}
function greedy(cs: TChar[], m: Measure, fs: number, ls: number, maxW: number) {
  const units: TChar[][] = [];
  cs.forEach((ch, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && ((isWord(cs[i - 1].c) && isWord(ch.c)) || (cs[i - 1].key && ch.key))) last.push(ch);
    else units.push([ch]);
  });
  const lines: TChar[][] = [];
  let cur: TChar[] = [];
  const pushChar = (ch: TChar) => {
    if (cur.length && lineW([...cur, ch], m, fs, ls) > maxW) {
      lines.push(trim(cur));
      cur = ch.c === " " ? [] : [ch];
    } else cur.push(ch);
  };
  units.forEach((u) => {
    if (u.length > 1 && cur.length && lineW([...cur, ...u], m, fs, ls) > maxW && lineW(u, m, fs, ls) <= maxW) {
      lines.push(trim(cur));
      cur = [...u];
    } else u.forEach(pushChar);
  });
  if (cur.length) lines.push(trim(cur));
  return lines.filter((l) => l.length);
}
/** 单行原字号 → 单行缩到 oneMin → 两行(从原字号往下缩到 min) → min 字号多行兜底 */
function fit(cs: TChar[], maxW: number, base: number, oneMin: number, min: number, ls = 0, m: Measure = em): Fit {
  cs = trim(cs);
  if (!cs.length) return { fs: base, lines: [] };
  for (let fs = base; fs >= oneMin; fs--) if (lineW(cs, m, fs, ls) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? split2(cs, m) : null;
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(lineW(two[0], m, fs, ls), lineW(two[1], m, fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: greedy(cs, m, min, ls, maxW) };
}
/** *重点词* → 关键字标记 */
function charsOf(text: string): TChar[] {
  const out: TChar[] = [];
  (text ?? "").split(/(\*[^*]+\*)/).filter(Boolean).forEach((seg) => {
    const key = seg.length > 2 && seg.startsWith("*") && seg.endsWith("*");
    Array.from(key ? seg.slice(1, -1) : seg).forEach((c) => out.push({ c, key }));
  });
  return out;
}
const plain = (text: string) => charsOf(text).map((ch) => ({ c: ch.c, key: false }));
const textOf = (cs: TChar[]) => cs.map((ch) => ch.c).join("");

/** 把定好的行画出来;perChar 给逐字动画用(返回该字的样式,k 是全段字序) */
function Lines(props: {
  f: Fit;
  lh: number;
  color: string;
  keyColor?: string;
  weight?: number;
  ls?: number;
  mono?: boolean;
  perChar?: (k: number) => CSSProperties;
}) {
  const { f, lh, color, keyColor, weight, ls, mono, perChar } = props;
  let k = 0;
  return (
    <>
      {f.lines.map((line, li) => (
        <div key={li} style={{ height: f.fs * lh, lineHeight: `${f.fs * lh}px`, fontSize: f.fs, whiteSpace: "pre", fontWeight: weight, letterSpacing: ls ? `${ls}em` : undefined, fontFamily: mono ? MONO : undefined, color }}>
          {perChar
            ? line.map((ch, ci) => (
                <span key={ci} style={{ display: "inline-block", color: ch.key && keyColor ? keyColor : undefined, ...perChar(k++) }}>
                  {ch.c === " " ? " " : ch.c}
                </span>
              ))
            : line.map((ch, ci) => (ch.key && keyColor ? <span key={ci} style={{ color: keyColor }}>{ch.c}</span> : ch.c))}
        </div>
      ))}
    </>
  );
}
const linesH = (f: Fit, lh: number) => f.lines.length * f.fs * lh;

/** 卡(缩放前)的最大宽:躲脸只按默认大小、默认位置算;不出画按真实 scale / offsetX 算(照 TermCard) */
function maxWidth(vertical: boolean, position: string, scale: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  const s = Math.max(0.2, scale);
  if (position === "center") return (SW - 2 * V_MARGIN) / s; // 居中是用户自己挑的,只防出画
  const face = vertical ? V_MARGIN : SW - FACE_X;
  return Math.min(widthWithin(SW, position, vertical ? s : 1, 0, face), widthWithin(SW, position, s, ox, V_MARGIN));
}
function widthWithin(SW: number, position: string, s: number, ox: number, limit: number) {
  const edge = 120; // .hud-anchor 左右锚点离边 120px
  // 左锚点:缩放原点在左边,右缘 = 120 + ox + W·s;右锚点:根元素从右缘缩放,左缘 = SW−120+ox − W·s
  return position !== "right" ? (SW - limit - edge - ox) / s : (SW - edge + ox - limit) / s;
}

/* ── 原作配图占位:代码窗口骨架(无图时画,不带任何字;固定的伪随机宽度表) ── */
const CODE_PALETTE = ["#C792EA", "#82AAFF", "#C3E88D", "#F78C6C", "#89DDFF", "#5C6370"];
const CODE_SPEC: [number, number][][] = [
  [[0, 40], [1, 70], [5, 90]],
  [[5, 18], [2, 110], [4, 40]],
  [[5, 18], [5, 18], [3, 60], [1, 80]],
  [[5, 18], [5, 18], [2, 140]],
  [[5, 18], [4, 30], [0, 56]],
  [[1, 48], [3, 90], [2, 50]],
  [[5, 120]],
];
const CODE_TOTALS = CODE_SPEC.map((l) => l.reduce((a, [, w]) => a + w + 7, 0));

/** 每行渲染时拿到的上下文 */
interface DrawCtx {
  t: number;
  s: number; // 这行点亮时刻
  cur: boolean; // 是否当前行
  acc: RGB;
  pal: Pal;
}
interface Built {
  h: number;
  /** 行内容自己处理缩放(配图按 @倍数 改宽度),外层不再 zoom */
  ownSize?: boolean;
  draw: (c: DrawCtx) => ReactNode;
}

/** 从左擦入的一段内容(原作打勾行文字的进场:平移 + 透明 + 左→右揭开) */
const wipeIn = (t: number, s: number, d = 0.45, dx = -22): CSSProperties => {
  const p = easeOut(prog(t, s, d));
  return { opacity: p, transform: `translateX(${((1 - p) * dx).toFixed(2)}px)`, clipPath: `inset(0 ${((1 - p) * 100).toFixed(2)}% 0 0)` };
};
/** 字色 / 轨道色:深色是原作取值;浅色(底色选浅 或 玻璃底板选白,只在有底板时)换成白板深字 */
interface Pal {
  light: boolean;
  ink: string;
  sub: string;
  dim: string;
  dot: string; // 状态行里「·」分隔点
  track: string; // 进度条底槽、点阵空格
  tile: string; // 图标格底
  tileEdge: string;
  rail: string;
}
function palette(light: boolean, bare: boolean): Pal {
  if (light)
    return {
      light,
      ink: "#1C1B19",
      sub: "#4A4740",
      dim: "#7A766E",
      dot: "#8A857C",
      track: "rgba(0,0,0,0.09)",
      tile: "rgba(0,0,0,0.05)",
      tileEdge: "rgba(0,0,0,0.12)",
      rail: "rgba(0,0,0,0.12)",
    };
  return {
    light,
    ink: INK,
    sub: bare ? "rgba(244,241,234,0.88)" : "#CFCAC0",
    dim: bare ? "rgba(244,241,234,0.85)" : "#8C8A85",
    dot: bare ? "rgba(244,241,234,0.85)" : "#8F8B84",
    track: "rgba(255,255,255,0.10)",
    tile: "rgba(255,255,255,0.08)",
    tileEdge: "rgba(255,255,255,0.14)",
    rail: bare ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.10)",
  };
}

function numParts(raw: string) {
  const m = raw.match(/^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  const target = parseFloat(m[2].replace(/,/g, ""));
  const dec = m[2].includes(".") ? m[2].split(".")[1].length : 0;
  const comma = m[2].includes(",");
  return { pre: m[1], target, dec, comma, post: m[3] };
}
function countText(raw: string, k: number) {
  const n = numParts(raw);
  if (!n) return raw;
  const v = n.target * k;
  const body = n.comma ? v.toLocaleString("en-US", { minimumFractionDigits: n.dec, maximumFractionDigits: n.dec }) : v.toFixed(n.dec);
  return `${n.pre}${body}${n.post}`;
}

function buildRow(r: Row, IW: number, figNo: number, viz: boolean): Built {
  const tw = IW * SAFE; // 排字用的宽(估算余量)
  switch (r.type) {
    case "head": {
      // 眉题 = c(英文小字配短横线),主行 = a,强调行 = b(全行强调色、回弹放大 + 荧光笔扫底)
      const eb = r.c ? fit(plain(r.c), tw - 48, 17, 15, 14, 0.32, monoEm) : null;
      const main = r.a ? fit(charsOf(r.a), tw, 46, 40, 34, 0.01) : null;
      const accCs = plain(r.b);
      const acc = accCs.length ? fit(accCs, tw, 68, 52, 44, 0.04) : null;
      const ebH = eb ? eb.lines.length * 24 : 0;
      const mainTop = eb ? ebH + 14 : 0;
      const mainH = main ? linesH(main, 1.15) : 0;
      const accTop = mainTop + mainH + (main ? 4 : 0);
      const h = Math.round(accTop + (acc ? linesH(acc, 1.15) : 0) + 8);
      const nMain = main ? main.lines.reduce((a, l) => a + l.length, 0) : 0;
      const nAcc = acc ? acc.lines.reduce((a, l) => a + l.length, 0) : 0;
      const stepMain = Math.min(0.035, 0.9 / Math.max(1, nMain));
      const stepAcc = Math.min(0.08, 0.6 / Math.max(1, nAcc));
      return {
        h,
        draw: ({ pal, t, s, cur, acc: A }) => {
          const ep = easeOut(prog(t, s, 0.5));
          const bp = easeInOut(prog(t, s + 0.95, 0.55));
          const cur0 = cur ? 1 : 0;
          const glow = `0 0 ${(14 + 8 * Math.sin(t * 3) * cur0).toFixed(2)}px ${rgba(A, 0.25 + 0.15 * cur0)}`;
          return (
            <>
              {eb && (
                <div style={{ position: "absolute", left: 0, top: 0, display: "flex", alignItems: "flex-start", gap: 12, color: rgba(mixRgb(A, [255, 255, 255], 0.22), 1), fontWeight: 600, opacity: ep, transform: `translateX(${((1 - ep) * -20).toFixed(2)}px)` }}>
                  <i style={{ display: "block", height: 2, marginTop: 11, width: 36 * easeOut(prog(t, s, 0.7)), background: rgba(A, 1), flex: "none" }} />
                  <div>
                    <Lines f={eb} lh={24 / eb.fs} color="inherit" ls={0.32} mono />
                  </div>
                </div>
              )}
              {main && (
                <div style={{ position: "absolute", left: 0, top: mainTop, fontWeight: 600 }}>
                  <Lines
                    f={main}
                    lh={1.15}
                    color={pal.ink}
                    keyColor={rgba(A, 1)}
                    ls={0.01}
                    perChar={(k) => {
                      const p = easeOut(prog(t, s + 0.12 + k * stepMain, 0.45));
                      return { opacity: p, transform: `translateY(${((1 - p) * 26).toFixed(2)}px)` };
                    }}
                  />
                </div>
              )}
              {acc && (
                <div style={{ position: "absolute", left: 0, top: accTop, fontWeight: 800, textShadow: glow }}>
                  {acc.lines.map((line, li) => {
                    const lw = lineW(line, em, acc.fs, 0.04);
                    const bpl = li === 0 ? bp : easeInOut(prog(t, s + 0.95 + li * 0.2, 0.55));
                    return (
                      <div key={li} style={{ position: "relative", width: Math.min(IW, lw + 4), height: acc.fs * 1.15 }}>
                        <div style={{ position: "absolute", left: 0, bottom: 2 * (acc.fs / 68), height: 10 * (acc.fs / 68), borderRadius: 5, width: `${(bpl * 100).toFixed(2)}%`, background: rgba(A, 0.28) }} />
                        <div style={{ position: "relative" }}>
                          <Lines
                            f={{ fs: acc.fs, lines: [line] }}
                            lh={1.15}
                            color={rgba(A, 1)}
                            ls={0.04}
                            perChar={(k) => {
                              const kk = k + acc.lines.slice(0, li).reduce((a, l) => a + l.length, 0);
                              const p = prog(t, s + 0.55 + kk * stepAcc, 0.5);
                              const b = backOut(p);
                              return { opacity: clamp(p * 2), transform: `translateY(${((1 - b) * 40).toFixed(2)}px) scale(${lerp(0.7, 1, b).toFixed(4)})` };
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          );
        },
      };
    }
    case "img": {
      // 配图:a = 图/视频路径(空 = 代码窗口骨架占位,不带字) b = 图注;@倍数 改图宽
      const imgW = Math.round(Math.min(IW, 440 * (r.size ?? 1)));
      const imgH = Math.round((imgW * 186) / 330);
      const cap = r.b ? fit(charsOf(r.b), tw - 86, 22, 18, 18) : null;
      const h = Math.round(imgH + (cap ? 14 + linesH(cap, 1.35) : 0) + 4);
      const k = imgW / 330;
      const fig = `FIG.${String(figNo).padStart(2, "0")}`;
      return {
        h,
        ownSize: true,
        draw: ({ pal, t, s, acc: A }) => {
          const p = easeOut(prog(t, s, 0.6));
          const typeStart = s + 0.3;
          const perLine = 0.22;
          const lineP = CODE_SPEC.map((_, li) => clamp((t - typeStart - li * perLine) / perLine));
          let cx = 0;
          let cyLine = 0;
          lineP.forEach((lp, li) => {
            if (lp > 0) {
              cyLine = li;
              cx = CODE_TOTALS[li] * lp;
            }
          });
          const typing = t >= typeStart;
          const blink = Math.floor(t * 2.5) % 2 === 0 ? 1 : 0.15;
          const cp = easeOut(prog(t, s + 0.45, 0.5));
          return (
            <>
              <div
                style={{
                  position: "relative", width: imgW, height: imgH, borderRadius: 12, overflow: "hidden", background: "#0B0D12",
                  boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.12), 0 12px 30px rgba(0,0,0,0.4)",
                  transform: `translateY(${((1 - p) * 30).toFixed(2)}px) scale(${lerp(0.94, 1, p).toFixed(4)})`, opacity: p,
                  clipPath: `inset(0 0 ${((1 - p) * 100).toFixed(2)}% 0 round 12px)`,
                }}
              >
                {r.a ? (
                  isVideoSrc(r.a) ? (
                    <FxVideo src={r.a} loop style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  ) : (
                    <img src={r.a} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  )
                ) : (
                  // 没放图:代码窗口骨架逐行「打字」,打完光标闪烁(放了真图就不画假光标)
                  <div style={{ position: "absolute", left: 0, top: 0, width: 330, height: 186, transformOrigin: "0 0", transform: `scale(${k.toFixed(4)})` }}>
                    <div style={{ height: 26, background: "#171A21", display: "flex", alignItems: "center", gap: 7, paddingLeft: 12 }}>
                      {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
                        <b key={c} style={{ width: 9, height: 9, borderRadius: "50%", display: "block", background: c }} />
                      ))}
                    </div>
                    <div style={{ position: "absolute", left: 16, top: 40, right: 16 }}>
                      {CODE_SPEC.map((line, li) => (
                        <div key={li} style={{ height: 9, marginBottom: 9, display: "flex", gap: 7, clipPath: `inset(0 ${(100 - lineP[li] * 100).toFixed(2)}% 0 0)` }}>
                          {line.map(([c, w], si) => (
                            <span key={si} style={{ display: "block", height: 9, width: w, flex: "none", borderRadius: 4, background: CODE_PALETTE[c] }} />
                          ))}
                        </div>
                      ))}
                    </div>
                    <div style={{ position: "absolute", width: 3, height: 13, background: rgba(A, 1), left: 16 + Math.min(cx, 290), top: 40 + cyLine * 18 - 2, opacity: typing ? (lineP[CODE_SPEC.length - 1] >= 1 ? blink : 1) * p : 0 }} />
                  </div>
                )}
              </div>
              {cap && (
                <div style={{ marginTop: 14, display: "flex", alignItems: "flex-start", gap: 10, color: pal.sub, opacity: cp, transform: `translateX(${((1 - cp) * -16).toFixed(2)}px)` }}>
                  <span style={{ fontFamily: MONO, fontSize: 13, letterSpacing: "0.18em", color: pal.dim, borderLeft: `2px solid ${rgba(A, 1)}`, paddingLeft: 8, marginTop: (cap.fs * 1.35 - 16) / 2, flex: "none", lineHeight: "16px" }}>{fig}</span>
                  <div>
                    <Lines f={cap} lh={1.35} color="inherit" keyColor={rgba(A, 1)} />
                  </div>
                </div>
              )}
            </>
          );
        },
      };
    }
    case "check": {
      // 打勾行:b = x 时红叉,否则绿勾(圆圈和勾都用描边画出)
      const bad = r.b === "x" || r.b === "✗";
      const col = bad ? RED : GREEN;
      const f = fit(charsOf(r.a), tw - 58, 34, 30, 30);
      const h = Math.round(Math.max(60, linesH(f, 1.25)));
      return {
        h,
        draw: ({ pal, t, s, acc: A }) => {
          const cpc = easeOut(prog(t, s, 0.35));
          const cpk = easeOut(prog(t, s + 0.18, 0.3));
          const pop = prog(t, s + 0.3, 0.35);
          const sc = pop > 0 && pop < 1 ? 1 + 0.18 * Math.sin(pop * Math.PI) : 1;
          return (
            <div style={{ display: "flex", alignItems: "center", gap: 18, height: h }}>
              <svg width="40" height="40" viewBox="0 0 40 40" style={{ flex: "none", overflow: "visible", transform: `scale(${sc.toFixed(4)})` }}>
                <circle cx="20" cy="20" r="18" fill="none" stroke={rgba(col, 1)} strokeWidth="2.5" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - cpc} />
                <path d={bad ? "M13.5 13.5 L26.5 26.5 M26.5 13.5 L13.5 26.5" : "M11.5 20.5 L17.5 26.5 L29 14"} fill="none" stroke={rgba(col, 1)} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - cpk} />
              </svg>
              <div style={{ fontWeight: 600, ...wipeIn(t, s + 0.1) }}>
                <Lines f={f} lh={1.25} color={pal.ink} keyColor={rgba(A, 1)} />
              </div>
            </div>
          );
        },
      };
    }
    case "stat": {
      // 状态行:a = 带边框的英文小标签 b = 正文(· 分段) c = 图标名(左侧,可空);右侧警示三角固定(原卡状态行本来就带 ⚠)
      const tagW = r.a ? Array.from(r.a).length * 15 * (0.62 + 0.2) + 22 : 0;
      const ic = r.c && hasVecIcon(r.c) && r.c.trim().toLowerCase() !== "warn" ? r.c : "";
      const cs = plain(r.b).map((ch) => ({ c: ch.c, key: ch.c === "·" }));
      const avail = Math.max(120, IW - 36 - (r.a ? tagW + 16 : 0) - (ic ? 42 : 0) - 46 - 16);
      const f = fit(cs, avail, 25, 20, 20);
      const h = Math.round(Math.max(84, linesH(f, 1.3) + 28));
      return {
        h,
        draw: ({ pal, t, s }) => {
          const p = easeOut(prog(t, s, 0.5));
          const ap = backOut(prog(t, s + 0.1, 0.4));
          const tp = easeOut(prog(t, s + 0.25, 0.5));
          const wp = backOut(prog(t, s + 0.5, 0.45));
          const sh = prog(t, s + 0.8, 0.5);
          const shake = sh > 0 && sh < 1 ? Math.sin(sh * Math.PI * 6) * (1 - sh) * 9 : 0;
          const ph = ((((t - s - 1.0) % 1.3) + 1.3) % 1.3) / 1.3;
          const on = t > s + 1.0 ? 1 : 0;
          return (
            <div style={{ display: "flex", alignItems: "center", gap: 16, height: h, padding: "0 18px", borderRadius: 14, background: rgba(AMBER, 0.07), boxShadow: `inset 0 0 0 1px ${rgba(AMBER, 0.22)}`, transform: `translateX(${((1 - p) * -30).toFixed(2)}px)`, opacity: p }}>
              {ic && (
                <span style={{ color: rgba(AMBER, 1), display: "flex", flex: "none", opacity: clamp(prog(t, s + 0.1, 0.2)) }}>
                  <VecIcon name={ic} size={26} />
                </span>
              )}
              {r.a && (
                <span style={{ fontFamily: MONO, fontSize: 15, letterSpacing: "0.2em", fontWeight: 700, color: rgba(AMBER, 1), border: `1.5px solid ${rgba(AMBER, 1)}`, borderRadius: 6, padding: "5px 9px 5px 11px", flex: "none", whiteSpace: "nowrap", transform: `scale(${lerp(0.6, 1, ap).toFixed(4)})`, opacity: clamp(prog(t, s + 0.1, 0.2)) }}>{r.a}</span>
              )}
              <div style={{ flex: 1, fontWeight: 600, clipPath: `inset(0 ${((1 - tp) * 100).toFixed(2)}% 0 0)` }}>
                {/* 「·」分段:点压暗、两边留空 */}
                {f.lines.map((line, li) => (
                  <div key={li} style={{ fontSize: f.fs, height: f.fs * 1.3, lineHeight: `${f.fs * 1.3}px`, whiteSpace: "pre", color: pal.ink }}>
                    {line.map((ch, ci) => (ch.key ? <em key={ci} style={{ fontStyle: "normal", color: pal.dot, margin: "0 8px" }}>·</em> : ch.c))}
                  </div>
                ))}
              </div>
              <svg width="46" height="46" viewBox="0 0 46 46" style={{ flex: "none", overflow: "visible", opacity: clamp(prog(t, s + 0.5, 0.15)), transform: `scale(${lerp(0.3, 1, wp).toFixed(4)}) rotate(${shake.toFixed(3)}deg)`, transformOrigin: "23px 30px" }}>
                <circle cx="23" cy="25" r={20 + ph * 14} fill="none" stroke={rgba(AMBER, 1)} strokeWidth="2" opacity={on * (1 - ph) * 0.7} />
                <path d="M23 5 L42 39 L4 39 Z" fill={rgba(AMBER, 0.14)} stroke={rgba(AMBER, 1)} strokeWidth="3" strokeLinejoin="round" />
                <path d="M23 17 L23 28" stroke={rgba(AMBER, 1)} strokeWidth="3.6" strokeLinecap="round" />
                <circle cx="23" cy="33.5" r="2.2" fill={rgba(AMBER, 1)} opacity={on ? 0.6 + 0.4 * Math.cos(t * 6) : 1} />
              </svg>
            </div>
          );
        },
      };
    }
    case "kv":
    case "count":
    case "mult":
    case "vs":
    case "spark": {
      // 数字类:小字名目在上,大数字回弹落下并从 0 数上去,小注在下
      const up = r.b !== "down";
      const label = r.type === "kv" || r.type === "mult" || r.type === "spark" ? r.a : r.type === "vs" ? r.c : "";
      const num = r.type === "count" ? `${r.a}${r.b}${r.c}` : r.type === "vs" ? `${r.a} : ${r.b}` : r.type === "spark" ? `${up ? "↑" : "↓"} ${r.c}` : r.b;
      const note = r.type === "kv" ? r.c : "";
      const badge = r.type === "mult" ? r.c : "";
      const badgeW = badge ? Array.from(badge).length * 26 * 0.66 + 28 : 0;
      const lf = label ? fit(charsOf(label), tw, 22, 20, 18) : null;
      const nf = fit(plain(num), tw - (badge ? badgeW + 14 : 0), 60, 44, 44);
      const cf = note ? fit(charsOf(note), tw, 22, 18, 18) : null;
      const countable = r.type === "kv" || r.type === "count";
      // 数字配图:60 以内的整数,数字右边配同样多的小格,跟着计数逐个填满
      const np0 = r.type === "kv" ? numParts(r.b) : null;
      const cells = viz && np0 && Number.isInteger(np0.target) && np0.target > 0 && np0.target <= 60 ? np0.target : 0;
      const cols = cells ? Math.ceil(Math.sqrt(cells)) : 0;
      const gridH = cells ? Math.ceil(cells / cols) * 13 - 3 : 0;
      const h = Math.round((lf ? linesH(lf, 1.35) + 4 : 0) + Math.max(linesH(nf, 1.1), gridH) + (cf ? 4 + linesH(cf, 1.35) : 0));
      return {
        h,
        draw: ({ pal, t, s, acc: A }) => {
          const np = prog(t, s + 0.1, 0.5);
          const nb = backOut(np);
          const ck = easeOut(prog(t, s + 0.15, 0.9));
          const shown = countable ? nf.lines.map((l) => plain(countText(textOf(l), ck))) : nf.lines;
          const vsL = parseFloat(r.a);
          const vsR = parseFloat(r.b);
          const numColor = r.type === "spark" ? rgba(up ? GREEN : RED, 1) : pal.ink;
          return (
            <>
              {lf && (
                <div style={{ marginBottom: 4, ...wipeIn(t, s, 0.4, -16) }}>
                  <Lines f={lf} lh={1.35} color={pal.sub} keyColor={rgba(A, 1)} />
                </div>
              )}
              <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: clamp(np * 2), transform: `translateY(${((1 - nb) * 24).toFixed(2)}px)`, transformOrigin: "0 100%" }}>
                <div style={{ fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                  {r.type === "vs" ? (
                    <div style={{ fontSize: nf.fs, lineHeight: `${nf.fs * 1.1}px`, whiteSpace: "pre" }}>
                      <span style={{ color: rgba(vsL > vsR ? GREEN : vsL < vsR ? RED : AMBER, 1) }}>{r.a}</span>
                      <span style={{ color: pal.dim, margin: "0 0.2em" }}>:</span>
                      <span style={{ color: rgba(vsR > vsL ? GREEN : vsR < vsL ? RED : AMBER, 1) }}>{r.b}</span>
                    </div>
                  ) : (
                    <Lines f={{ fs: nf.fs, lines: shown }} lh={1.1} color={numColor} />
                  )}
                </div>
                {cells > 0 && (
                  <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 10px)`, gap: 3, flex: "none" }}>
                    {Array.from({ length: cells }, (_, ci) => {
                      const on = ck * cells > ci + 0.5;
                      return <i key={ci} style={{ display: "block", width: 10, height: 10, borderRadius: 2, background: on ? rgba(A, 1) : pal.track, boxShadow: on ? `0 0 6px ${rgba(A, 0.5)}` : undefined }} />;
                    })}
                  </div>
                )}
                {badge && (
                  <b style={{ flex: "none", fontSize: 26, fontWeight: 800, color: "#141414", background: rgba(A, 1), borderRadius: 999, padding: "2px 14px", transform: `scale(${lerp(0.5, 1, backOut(prog(t, s + 0.45, 0.4))).toFixed(4)})`, opacity: clamp(prog(t, s + 0.45, 0.15)) }}>{badge}</b>
                )}
              </div>
              {cf && (
                <div style={{ marginTop: 4, ...wipeIn(t, s + 0.4, 0.45, -16) }}>
                  <Lines f={cf} lh={1.35} color={pal.dim} keyColor={rgba(A, 1)} />
                </div>
              )}
            </>
          );
        },
      };
    }
    case "bar":
    case "ring":
    case "dots":
    case "compare": {
      // 比例类:名目 + 数值,下面一根进度条从左长出来(圆环 / 点阵在板里统一成进度条,意思不变)
      type Line = { label: string; val: string; pct: number; main: boolean };
      const lines: Line[] = [];
      let title = "";
      if (r.type === "compare") {
        const pa = r.a.match(/^(.*?)\s+([\d.]+)$/);
        const pb = r.b.match(/^(.*?)\s+([\d.]+)$/);
        const va = pa ? parseFloat(pa[2]) : 0;
        const vb = pb ? parseFloat(pb[2]) : 0;
        const max = Math.max(va, vb, 1);
        lines.push({ label: pa ? pa[1] : r.a, val: String(va), pct: va / max, main: true });
        lines.push({ label: pb ? pb[1] : r.b, val: String(vb), pct: vb / max, main: false });
        title = r.c;
      } else if (r.type === "dots") {
        const total = Math.max(1, Math.min(30, parseInt(r.b) || 10));
        const hot = Math.max(0, Math.min(total, parseInt(r.c) || 0));
        lines.push({ label: r.a, val: `${hot}/${total}`, pct: hot / total, main: true });
      } else {
        const pct = clamp((parseFloat(r.b) || 0) / 100);
        lines.push({ label: r.a, val: r.c || (r.type === "ring" ? `${Math.round(pct * 100)}%` : ""), pct, main: true });
      }
      const tf = title ? fit(charsOf(title), tw, 22, 18, 18) : null;
      const fits = lines.map((l) => fit(charsOf(l.label), tw - (l.val ? Array.from(l.val).length * 28 * 0.66 + 16 : 0), 28, 24, 22));
      const lineH = (i: number) => Math.max(28 * 1.3, linesH(fits[i], 1.3)) + 8 + 10;
      const h = Math.round((tf ? linesH(tf, 1.35) + 6 : 0) + lines.reduce((a, _, i) => a + lineH(i), 0) + (lines.length - 1) * 12);
      return {
        h,
        draw: ({ pal, t, s, acc: A }) => (
          <>
            {tf && (
              <div style={{ marginBottom: 6, ...wipeIn(t, s, 0.4, -16) }}>
                <Lines f={tf} lh={1.35} color={pal.dim} />
              </div>
            )}
            {lines.map((l, i) => {
              const ss = s + i * 0.15;
              const bp = easeOut(prog(t, ss + 0.15, 0.7));
              const col = l.main ? A : ([150, 150, 150] as RGB);
              return (
                <div key={i} style={{ marginTop: i ? 12 : 0 }}>
                  <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16, ...wipeIn(t, ss, 0.45, -16) }}>
                    <div style={{ fontWeight: 600 }}>
                      <Lines f={fits[i]} lh={1.3} color={pal.ink} keyColor={rgba(A, 1)} />
                    </div>
                    {l.val && <b style={{ fontSize: 28, lineHeight: `${28 * 1.3}px`, fontWeight: 800, color: rgba(l.main ? A : [200, 200, 200], 1), whiteSpace: "nowrap", opacity: clamp(prog(t, ss + 0.5, 0.3)) }}>{l.val}</b>}
                  </div>
                  <div style={{ marginTop: 8, height: 10, borderRadius: 5, background: pal.track, overflow: "hidden" }}>
                    <div style={{ height: "100%", borderRadius: 5, width: `${(l.pct * bp * 100).toFixed(2)}%`, background: rgba(col, 1), boxShadow: l.main ? `0 0 12px ${rgba(col, 0.6)}` : undefined }} />
                  </div>
                </div>
              );
            })}
          </>
        ),
      };
    }
    case "shift":
    case "strike": {
      // 前后对比:旧值出现 → 一笔划掉 → 箭头 → 新值回弹弹出
      const label = r.type === "shift" ? r.a : "";
      const from = r.type === "shift" ? r.b : r.a;
      const to = r.type === "shift" ? r.c : r.b;
      const lf = label ? fit(charsOf(label), tw, 22, 20, 18) : null;
      const ff = fit(plain(from), tw - 50, 30, 26, 26);
      const tf2 = fit(plain(to), tw - 50, 36, 32, 30);
      const inline = ff.lines.length === 1 && tf2.lines.length === 1 && lineW(ff.lines[0], em, ff.fs, 0) + 50 + lineW(tf2.lines[0], em, tf2.fs, 0) <= tw;
      const bodyH = inline ? Math.max(linesH(ff, 1.25), linesH(tf2, 1.25)) : linesH(ff, 1.25) + 6 + linesH(tf2, 1.25);
      const h = Math.round((lf ? linesH(lf, 1.35) + 4 : 0) + bodyH);
      return {
        h,
        draw: ({ pal, t, s, acc: A }) => {
          const sp = easeInOut(prog(t, s + 0.35, 0.35));
          const ap = easeOut(prog(t, s + 0.6, 0.3));
          const np = prog(t, s + 0.75, 0.45);
          const nb = backOut(np);
          const fromEl = (
            <div style={{ position: "relative", flex: "none", ...wipeIn(t, s, 0.4, -16) }}>
              <Lines f={ff} lh={1.25} color={pal.dim} />
              <i style={{ position: "absolute", left: -2, top: "52%", height: 3, borderRadius: 2, width: `${(sp * 102).toFixed(2)}%`, background: rgba(RED, 0.9) }} />
            </div>
          );
          const toEl = (
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <span style={{ fontSize: 30, color: rgba(A, 1), opacity: ap, transform: `translateX(${((1 - ap) * -12).toFixed(2)}px)` }}>→</span>
              <div style={{ fontWeight: 800, opacity: clamp(np * 2), transform: `scale(${lerp(0.7, 1, nb).toFixed(4)})`, transformOrigin: "0 60%" }}>
                <Lines f={tf2} lh={1.25} color={rgba(A, 1)} />
              </div>
            </div>
          );
          return (
            <>
              {lf && (
                <div style={{ marginBottom: 4, ...wipeIn(t, s, 0.4, -16) }}>
                  <Lines f={lf} lh={1.35} color={pal.sub} />
                </div>
              )}
              {inline ? (
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  {fromEl}
                  {toEl}
                </div>
              ) : (
                <>
                  {fromEl}
                  <div style={{ marginTop: 6 }}>{toEl}</div>
                </>
              )}
            </>
          );
        },
      };
    }
    case "stamp":
    case "seal": {
      // 定论:stamp 描边斜章砸下来;seal 实心条从左抹开
      const stamp = r.type === "stamp";
      const zf = fit(charsOf(r.a), tw - 48, stamp ? 40 : 34, 34, 30);
      const ef = r.b ? fit(plain(r.b), tw - 48, 15, 14, 14, 0.24, monoEm) : null;
      const h = Math.round(linesH(zf, 1.2) + (ef ? linesH(ef, 1.4) + 2 : 0) + 24 + (stamp ? 10 : 0));
      return {
        h,
        draw: ({ t, s, acc: A }) => {
          if (stamp) {
            const p = prog(t, s, 0.32);
            const k = easeOut(p);
            const sh = prog(t, s + 0.32, 0.4);
            const shake = sh > 0 && sh < 1 ? Math.sin(sh * Math.PI * 5) * (1 - sh) * 3 : 0;
            return (
              <div style={{ display: "inline-block", marginTop: 5, padding: "12px 22px", borderRadius: 10, border: `3px solid ${rgba(A, 1)}`, color: rgba(A, 1), boxShadow: `0 0 18px ${rgba(A, 0.35)}`, transform: `rotate(${(-4 + shake).toFixed(3)}deg) scale(${lerp(1.6, 1, k).toFixed(4)})`, transformOrigin: "30% 50%", opacity: clamp(p * 2.5) }}>
                <div style={{ fontWeight: 800 }}>
                  <Lines f={zf} lh={1.2} color="inherit" />
                </div>
                {ef && <Lines f={ef} lh={1.4} color="inherit" ls={0.24} mono />}
              </div>
            );
          }
          const p = easeInOut(prog(t, s, 0.5));
          return (
            <div style={{ display: "inline-block", padding: "12px 22px", borderRadius: 10, background: rgba(A, 1), color: "#141414", clipPath: `inset(0 ${((1 - p) * 100).toFixed(2)}% 0 0 round 10px)` }}>
              <div style={{ fontWeight: 800 }}>
                <Lines f={zf} lh={1.2} color="inherit" />
              </div>
              {ef && <Lines f={ef} lh={1.4} color="rgba(20,20,20,0.75)" ls={0.24} mono />}
            </div>
          );
        },
      };
    }
    case "pill": {
      const pills = [r.a, r.b, r.c].filter(Boolean);
      const ws = pills.map((p) => Array.from(p).reduce((a, c) => a + em(c) * 22, 0) + 32);
      let rowsN = 1;
      let x = 0;
      ws.forEach((w) => {
        if (x && x + w > IW) {
          rowsN++;
          x = 0;
        }
        x += w + 10;
      });
      const h = rowsN * 44 + (rowsN - 1) * 10;
      return {
        h,
        draw: ({ t, s, acc: A }) => (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {pills.map((p, i) => {
              const k = prog(t, s + i * 0.1, 0.4);
              return (
                <b key={i} style={{ height: 44, lineHeight: "44px", padding: "0 16px", borderRadius: 999, fontSize: 22, fontWeight: 800, color: "#141414", background: rgba(A, 1), whiteSpace: "nowrap", opacity: clamp(k * 2), transform: `scale(${lerp(0.6, 1, backOut(k)).toFixed(4)})` }}>{p}</b>
              );
            })}
          </div>
        ),
      };
    }
    case "icons":
    case "ent": {
      // 实体:图标名 / 图片路径驱动(icons 一排,ent 头像 + 名字 + 身份)
      if (r.type === "ent") {
        const nf = fit(charsOf(r.b), tw - 80, 30, 26, 24);
        const sf = r.c ? fit(charsOf(r.c), tw - 80, 20, 18, 18) : null;
        const h = Math.round(Math.max(64, linesH(nf, 1.25) + (sf ? linesH(sf, 1.35) : 0)));
        return {
          h,
          draw: ({ pal, t, s, acc: A }) => {
            const p = backOut(prog(t, s, 0.45));
            return (
              <div style={{ display: "flex", alignItems: "center", gap: 16, height: h }}>
                <div style={{ width: 64, height: 64, flex: "none", borderRadius: "50%", overflow: "hidden", boxShadow: `0 0 0 2px ${rgba(A, 1)}`, background: "#1B1D24", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, fontWeight: 800, color: rgba(A, 1), transform: `scale(${lerp(0.4, 1, p).toFixed(4)})`, opacity: clamp(prog(t, s, 0.15)) }}>
                  {r.a ? <img src={r.a} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : Array.from(r.b || "?")[0]}
                </div>
                <div style={wipeIn(t, s + 0.15)}>
                  <div style={{ fontWeight: 700 }}>
                    <Lines f={nf} lh={1.25} color={pal.ink} />
                  </div>
                  {sf && <Lines f={sf} lh={1.35} color={pal.sub} />}
                </div>
              </div>
            );
          },
        };
      }
      const items = r.a.split(",").map((x) => x.trim()).filter(Boolean).map((entry) => {
        const sp = entry.indexOf(" ");
        return sp > 0 ? { src: entry.slice(0, sp), label: entry.slice(sp + 1).trim() } : { src: entry, label: "" };
      });
      const labeled = items.some((it) => it.label);
      const per = Math.max(1, Math.floor((IW + 12) / (labeled ? 92 : 60)));
      const rowsN = Math.max(1, Math.ceil(items.length / per));
      const nf = r.b ? fit(charsOf(r.b), tw, 22, 18, 18) : null;
      const h = Math.round(rowsN * (48 + (labeled ? 26 : 0)) + (rowsN - 1) * 10 + (nf ? 8 + linesH(nf, 1.35) : 0));
      return {
        h,
        draw: ({ pal, t, s, acc: A }) => (
          <>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 12px" }}>
              {items.map((it, i) => {
                const k = prog(t, s + i * 0.08, 0.4);
                return (
                  <div key={i} style={{ width: labeled ? 80 : 48, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, opacity: clamp(k * 2), transform: `translateY(${((1 - backOut(k)) * 18).toFixed(2)}px)` }}>
                    <div style={{ width: 48, height: 48, borderRadius: 12, overflow: "hidden", background: pal.tile, boxShadow: `inset 0 0 0 1px ${pal.tileEdge}`, display: "flex", alignItems: "center", justifyContent: "center", color: rgba(A, 1) }}>
                      {hasVecIcon(it.src) ? <VecIcon name={it.src} size={28} /> : <img src={it.src} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />}
                    </div>
                    {it.label && <span style={{ fontSize: 18, lineHeight: "22px", color: pal.sub, whiteSpace: "nowrap" }}>{it.label}</span>}
                  </div>
                );
              })}
            </div>
            {nf && (
              <div style={{ marginTop: 8, ...wipeIn(t, s + 0.3, 0.45, -16) }}>
                <Lines f={nf} lh={1.35} color={pal.sub} />
              </div>
            )}
          </>
        ),
      };
    }
    default: {
      // 文字类(tag / note / chip / term / quote / formula / line / 其他):小字前缀 + 正文 + 小注,从左擦入
      let pre = "";
      let mainTxt = r.a;
      let sub = "";
      let icon = "";
      let base = 32;
      let mono = false;
      let bar = false;
      if (r.type === "tag") { base = 30; bar = true; }
      else if (r.type === "note") { base = 22; mono = true; }
      else if (r.type === "chip") { base = 28; icon = r.b; }
      else if (r.type === "term") { pre = r.a; mainTxt = r.b; sub = r.c; base = 40; }
      else if (r.type === "quote") { mainTxt = `“${r.a}`; sub = r.b; }
      else if (r.type === "formula") { icon = r.a; mainTxt = r.b; base = 30; }
      else if (r.type === "line") { mainTxt = r.a.split(";").map((x) => x.trim()).filter(Boolean).join(" → "); base = 26; }
      const hasIc = icon && hasVecIcon(icon);
      const indent = (hasIc ? 36 : 0) + (bar ? 18 : 0);
      const pf = pre ? fit(plain(pre), tw, 17, 15, 14, 0.2, monoEm) : null;
      const mf = fit(charsOf(mainTxt), tw - indent, base, Math.max(base - 6, mono ? 18 : 30), mono ? 18 : 30, 0, mono ? monoEm : em);
      const sf = sub ? fit(charsOf(sub), tw, 22, 18, 18) : null;
      const h = Math.round((pf ? linesH(pf, 1.4) + 4 : 0) + linesH(mf, 1.3) + (sf ? 6 + linesH(sf, 1.35) : 0));
      return {
        h,
        draw: ({ pal, t, s, acc: A }) => (
          <>
            {pf && (
              <div style={{ marginBottom: 4, opacity: easeOut(prog(t, s, 0.4)) }}>
                <Lines f={pf} lh={1.4} color={rgba(A, 1)} ls={0.2} mono />
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 0, ...wipeIn(t, s + 0.05) }}>
              {bar && <i style={{ display: "block", alignSelf: "stretch", width: 4, borderRadius: 2, background: rgba(A, 1), marginRight: 14, flex: "none" }} />}
              {hasIc && (
                <span style={{ color: rgba(A, 1), display: "flex", flex: "none", marginRight: 12 }}>
                  <VecIcon name={icon} size={24} />
                </span>
              )}
              <div style={{ fontWeight: mono ? 500 : 600 }}>
                <Lines f={mf} lh={1.3} color={mono ? pal.sub : pal.ink} keyColor={rgba(A, 1)} mono={mono} />
              </div>
            </div>
            {sf && (
              <div style={{ marginTop: 6, ...wipeIn(t, s + 0.35, 0.45, -16) }}>
                <Lines f={sf} lh={1.35} color={pal.dim} keyColor={rgba(A, 1)} />
              </div>
            )}
          </>
        ),
      };
    }
  }
}

export function InfoBoardPlate({ params, playToken }: EffectProps<InfoBoardParams>) {
  // 无底板:去掉深色毛玻璃板身、外投影、内描边和角落暖光;字层加投影,讲过的行少压暗一点。玻璃底板选「无」同此
  const bare = usePlateBare() || params.bg === "none";
  // 浅色:白玻璃板 + 深字。无底板时字直接压在画面上,深字看不清,仍用原作白字
  const light = !bare && (params.theme === "light" || params.bg === "light");
  const pal = palette(light, bare);
  const bold = params.bold === true; // 醒目:板子近乎实心、字大一档、讲过的行只轻微压暗
  // 气质:疏 = 字大行宽,密 = 字小行紧(整行按倍数缩放,板宽不变,字多了自动换行)
  const dz = (params.density === "loose" ? 1.15 : params.density === "dense" ? 0.86 : 1) * (bold ? 1.1 : 1);
  const gap = params.density === "loose" ? 34 : params.density === "dense" ? 18 : B.gap;
  // 底板透明度:默认 0.6 = 原作的 0.84 / 0.80
  const alphaK = (typeof params.bgAlpha === "number" ? params.bgAlpha : 0.6) / 0.6;
  const a1 = bold ? 0.96 : Math.min(1, 0.84 * alphaK);
  const a2 = bold ? 0.96 : Math.min(1, 0.8 * alphaK);
  const { position, accent } = params;
  const t0 = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:行点亮时刻(times)不动,每个动作本身按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as InfoBoardParams & { scale?: number; __scale?: number; vTier?: string; centerOnStage?: boolean };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof params.__end === "number" ? Math.max(0, params.__end - (params.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const OUT = DUR - B.OUTLEN / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  const P = (a: number, o: number, d: number) => prog(t, a + o / spd, d / spd);

  // ── 排版:先定板宽(安全区),再按内容逐行定高 ──
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  // 锁住版式(默认):板宽按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const limR = maxWidth(vertical, position, cardScale, params.offsetX ?? 0);
  const lim0 = maxWidth(vertical, position, cardScale, 0);
  const W = Math.round(Math.max(B.minW, Math.min(B.W, params.reflowOnDrag ? limR : lim0)));
  const fitX = lockFit(params.reflowOnDrag, limR, lim0, W);
  const IW = W - B.padL - B.padR;
  const list = parseRows(params.rows);
  const ts = (params.times ?? "").split("|").map((x) => parseFloat(x.trim()));
  const rowAt = (i: number) => (Number.isFinite(ts[i]) ? ts[i] : i * 2.5);
  let fig = 0;
  let y = B.padT;
  const rows = list.map((r, i) => {
    // 行级 @倍数:配图改宽度,其余整行缩放;气质 / 醒目的倍数叠在上面
    const z = r.type !== "img" ? (r.size ?? 1) * dz : 1;
    const rr = r.type === "img" && dz !== 1 ? { ...r, size: (r.size ?? 1) * dz } : r;
    const built = buildRow(rr, IW / z, r.type === "img" ? ++fig : 0, params.viz === true);
    const h = Math.round(built.h * (built.ownSize ? 1 : z));
    const row = { r, i, y, h, z: built.ownSize ? 1 : z, built, t: rowAt(i), next: Infinity };
    y += h + gap;
    return row;
  });
  rows.forEach((row, i) => (row.next = rows[i + 1] ? rows[i + 1].t : Infinity));
  const Hfull = Math.round(rows.length ? y - gap + B.padB : B.padT + 40 + B.padB);

  // 竖直方向不出画:板太高时先整体挪回画内,还放不下再整体缩小(照 TermCard)
  const sy = cardScale;
  const vTop = vertical && (extra.vTier ?? "full") === "half"; // 竖版半让档从顶部挂(top 96),其余锚点竖直居中
  const anchorCy = vTop ? 96 + (params.offsetY ?? 0) + Hfull / 2 : (vertical ? 960 : 540) + (params.offsetY ?? 0);
  const stageH = vertical ? 1920 : 1080;
  const room = stageH - 48;
  const fitZ = Math.min(Hfull * sy > room ? room / (Hfull * sy) : 1, fitX);
  const halfH = (Hfull * sy * fitZ) / 2;
  const shiftY = anchorCy - halfH < 24 ? 24 - (anchorCy - halfH) : anchorCy + halfH > stageH - 24 ? stageH - 24 - (anchorCy + halfH) : 0;

  // ── 强调色:转折行起换转折色(指示条跟着换) ──
  const accA = accRgb(accent);
  const turnIdx = params.turnAt && params.turnAt > 0 ? Math.round(params.turnAt) - 1 : -1;
  const accTurn = accRgb(params.turnAccent ?? "green");
  const accFor = (i: number) => (turnIdx >= 0 && i >= turnIdx ? accTurn : accA);

  // ── 板子:从左擦开,高度跟着讲述往下长;退场整板左移淡出、往上收 ──
  const out = fin ? easeInOut(prog(t, OUT, B.OUTLEN / spd)) : 0;
  let target = 0;
  rows.forEach((r) => {
    const p = easeOut(P(r.t, -0.05, 0.55));
    if (p <= 0) return;
    target = Math.max(target, lerp(r.y - gap, r.y + r.h, p));
  });
  const enter = easeOut(P(0, 0, 0.5));
  const minH = lerp(40, B.padT + 40, enter);
  const h = Math.max(minH, target + B.padB);
  // 随讲述长高:板子按当前高度在锚点上居中,上下一起长;默认是预留全高、从顶往下长(竖版半让档从顶部挂,不居中)
  const growY = params.grow && !vTop ? (Hfull - h) / 2 : 0;

  let latest = -1;
  rows.forEach((r, i) => {
    if (t >= r.t) latest = i;
  });

  // 指示条:跟当前行缓动滑过去并伸缩成该行高度,颜色走强调色
  let my = rows[0]?.y ?? B.padT;
  let mh = rows[0]?.h ?? 40;
  let mc = accFor(0);
  rows.forEach((r, i) => {
    if (i === 0) return;
    const p = easeInOut(P(r.t, -0.05, 0.45));
    my = lerp(my, r.y, p);
    mh = lerp(mh, r.h, p);
    mc = mixRgb(mc, accFor(i), p);
  });
  const mIn = easeOut(P(0, 0.1, 0.4));
  const railH = Math.max(0, h - B.padT - B.padB);
  const n = rows.length;
  const stagger = n > 1 ? Math.min(0.04, 0.15 / (n - 1)) : 0;

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      // 右锚点从右边缘缩放(纵向保持中心),拉大往左长、不往右冒出画
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, transformOrigin: position === "right" && extra.centerOnStage !== true ? "right center" : undefined }}
    >
      <div style={{ position: "relative", width: W, height: Hfull, transformOrigin: fitX < 1 ? `${position === "right" ? "100%" : position === "left" ? "0" : "50%"} 50%` : "0 50%", transform: shiftY || fitZ < 1 ? `translateY(${(shiftY / sy).toFixed(2)}px) scale(${fitZ.toFixed(4)})` : undefined }}>
        <div
          data-fx-role="group"
          style={{
            position: "absolute", left: 0, top: 0, width: W, transformOrigin: "0 0", fontFamily: FONT, color: pal.ink,
            transform: `translate(${(lerp(-24, 0, enter) - out * 70).toFixed(2)}px, ${growY.toFixed(2)}px) scaleY(${(1 - out * 0.12).toFixed(4)})`,
            opacity: 1 - out,
          }}
        >
          <div
            style={{
              position: "absolute", left: 0, top: 0, width: W, height: h, borderRadius: B.radius, overflow: "hidden",
              background: bare
                ? undefined
                : light
                  ? `linear-gradient(160deg, rgba(252,251,248,${a1.toFixed(3)}), rgba(238,236,231,${a2.toFixed(3)}))`
                  : `linear-gradient(160deg, rgba(24,26,33,${a1.toFixed(3)}), rgba(12,13,18,${a2.toFixed(3)}))`,
              boxShadow: bare
                ? undefined
                : light
                  ? "0 30px 70px rgba(0,0,0,0.22), inset 0 0 0 1px rgba(0,0,0,0.07)"
                  : "0 30px 70px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.09)",
              backdropFilter: bare ? undefined : "blur(18px)",
              WebkitBackdropFilter: bare ? undefined : "blur(18px)",
              clipPath: `inset(0 ${((1 - enter) * 100).toFixed(3)}% 0 0 round ${B.radius}px)`,
            }}
          >
            {!bare && (
              // 角落暖光缓慢漂移,纵向跟着指示条
              <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: `radial-gradient(420px 260px at ${(10 + 8 * Math.sin(t * spd * 0.6)).toFixed(2)}% ${lerp(0, 100, clamp((my + mh / 2) / Math.max(h, 1))).toFixed(2)}%, ${rgba(mc, 0.14)}, transparent 70%)` }} />
            )}
            <div style={{ position: "absolute", inset: 0, filter: bare ? BARE_SHADOW : undefined }}>
              <div style={{ position: "absolute", left: 34, top: B.padT, width: 2, height: railH, background: pal.rail }} />
              <div style={{ position: "absolute", left: 31, width: 8, borderRadius: 4, top: my + (mh * (1 - mIn)) / 2, height: mh * mIn, background: rgba(mc, 1), boxShadow: `0 0 18px ${rgba(mc, 0.75)}`, opacity: mIn * (0.88 + 0.12 * Math.cos(t * spd * 4.2)) }} />
              {rows.map((row) => {
                const { i } = row;
                const p = P(row.t, 0, 0.6);
                const dimP = easeOut(P(row.next, 0, 0.45));
                // 浅色板压暗太多会发白发灰,少压一点
                const dimTo = bold ? 0.85 : light ? (i === 0 ? 0.78 : 0.68) : i === 0 ? (bare ? 0.72 : 0.62) : bare ? 0.64 : 0.5;
                // 退场:自下而上依次先淡一半,其余跟板子一起收(原作字先淡没、空板再停一瞬,这里改成同步收,不留空板)
                const rowOut = fin ? easeOut(prog(t, OUT + (stagger * (n - 1 - i)) / spd, 0.3 / spd)) : 0;
                const op = (p > 0 ? 1 : 0) * lerp(1, dimTo, dimP) * (1 - 0.5 * rowOut);
                return (
                  <div
                    key={i}
                    style={{
                      position: "absolute", left: B.padL, top: row.y, width: IW, height: row.h,
                      opacity: op, filter: dimP > 0 ? `saturate(${lerp(1, 0.6, dimP).toFixed(3)})` : undefined,
                    }}
                  >
                    <div style={{ position: "relative", width: IW / row.z, height: row.h / row.z, zoom: row.z !== 1 ? row.z : undefined }}>
                      {op > 0 && row.built.draw({ t: row.t + (t - row.t) * spd, s: row.t, cur: i === latest, acc: accFor(i), pal })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

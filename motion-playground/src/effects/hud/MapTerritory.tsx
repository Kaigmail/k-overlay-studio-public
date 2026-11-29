import { useId } from "react";
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useEnter } from "../useAnimation";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_SWATCH,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface MapTerritoryParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  /** 六个时刻(距卡片 start 秒):地图标题|地图条目|疆域标题|疆域条目|箭头|gap填色,按 SRT 卡点填 */
  times: string;
  /** 条目逐个弹入的间隔 */
  itemStepMs: number;
  mapEn: string;
  mapZh: string;
  /** 「图标,文字」用 | 分隔 */
  mapItems: string;
  terrEn: string;
  terrZh: string;
  terrItems: string;
  gapZh: string;
  accent: string;
  /** (可选,仅新动效模式)右图挡在理想直线上的障碍:「标签|标签」或数字(只画几块不写字),最多 4 个;不填就不画 */
  obstacles?: string;
  /** (可选,仅新动效模式)落差高亮时贴在空隙旁的小标签;不填就不贴 */
  gapTag?: string;
  offsetX?: number;
  offsetY?: number;
}

interface Item {
  icon: string;
  text: string;
}

function parseItems(raw: string): Item[] {
  return raw
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((seg) => {
      const i = seg.indexOf(",");
      return i === -1
        ? { icon: "·", text: seg }
        : { icon: seg.slice(0, i).trim(), text: seg.slice(i + 1).trim() };
    });
}

/**
 * 地图与疆域:标题横杠 → 逐条列举 → 图像画出(每侧一套完整三段式)。
 * 左"地图"虚线直线,右"疆域"蜿蜒实线绕开障碍,最后橙色 your unknowns 箭头点题。
 * 外框黑玻璃,面板纸面白卡。
 */
function MapTerritoryClassic({ params, playToken }: EffectProps<MapTerritoryParams>) {
  const {
    position, times, itemStepMs, mapEn, mapZh, mapItems, terrEn, terrZh, terrItems, gapZh, accent,
  } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as any, playToken);
  const uid = useId();
  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const t = (i: number, fb: number) => (Number.isFinite(ts[i]) ? ts[i] : fb);
  const onMap = elapsed >= t(0, 0.3);
  const mapItemsAt = t(1, 1.2);
  const onTerr = elapsed >= t(2, 3.4);
  const terrItemsAt = t(3, 4.4);
  const onGap = elapsed >= t(4, 7.2);
  // 第四幕:直线与弯路之间的空隙填橙呼吸——"gap 就是未知点"纯图形呈现
  const onDiff = elapsed >= t(5, 9.4);
  const step = (itemStepMs ?? 1200) / 1000;

  const side = (
    cls: string,
    en: string,
    zh: string,
    items: Item[],
    itemsAt: number,
    paper: React.ReactNode,
  ) => (
    <div className={`mpt-side mpt-side--${cls}`}>
      {(en || zh) && (
        <div className="mpt-lock">
          {en && <div data-fx-role="label" className="mpt-lock-en" data-small-text="en">{en}</div>}
          <i className="mpt-rule" />
          {zh && <div data-fx-role="label" className="mpt-lock-zh">{zh}</div>}
        </div>
      )}
      {items.length > 0 && (
        <div className="mpt-items">
          {items.map((it, i) => (
            <div className={`mpt-item ${elapsed >= itemsAt + i * step ? "is-on" : ""}`} key={i}>
              <span className="mpt-item-ic">{it.icon}</span>
              <span>{it.text}</span>
            </div>
          ))}
        </div>
      )}
      {paper}
    </div>
  );

  // 纯图案模式:标题/条目全留空 → 只剩两张图 + 中间箭头,箭头对齐两图正中
  const minimal =
    !mapEn?.trim() && !mapZh?.trim() && !terrEn?.trim() && !terrZh?.trim() &&
    parseItems(mapItems).length === 0 && parseItems(terrItems).length === 0;

  return (
    <div
      className={`hud mpt hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""} ${
        onMap ? "on-map" : ""
      } ${onTerr ? "on-terr" : ""} ${onGap ? "on-gap" : ""} ${onDiff ? "on-diff" : ""} ${
        minimal ? "is-min" : ""
      }`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div data-fx-role="group" className="mpt-panel">
        {side(
          "map", mapEn, mapZh, parseItems(mapItems), mapItemsAt,
          <div className="mpt-paper">
            <svg viewBox="0 0 300 300" className="mpt-svg">
              <g stroke="#dedbd2" strokeWidth="1.5">
                <line x1="75" y1="10" x2="75" y2="290" />
                <line x1="150" y1="10" x2="150" y2="290" />
                <line x1="225" y1="10" x2="225" y2="290" />
                <line x1="10" y1="75" x2="290" y2="75" />
                <line x1="10" y1="150" x2="290" y2="150" />
                <line x1="10" y1="225" x2="290" y2="225" />
              </g>
              <polygon points="105,202 120,178 135,202" fill="none" stroke="#bcb8ac" strokeWidth="2.5" />
              <circle cx="188" cy="205" r="13" fill="none" stroke="#c8c4b8" strokeWidth="2.5" />
              <mask id={`${uid}-m`}>
                <path d="M55 245 L245 55" pathLength={100} stroke="#fff" strokeWidth="14" fill="none"
                  className="mpt-reveal mpt-reveal--map" />
              </mask>
              <path d="M55 245 L245 55" stroke="#22211d" strokeWidth="3.5" strokeLinecap="round"
                strokeDasharray="0.5 10" fill="none" mask={`url(#${uid}-m)`} />
              <circle cx="55" cy="245" r="8" className="mpt-dot" />
              <circle cx="245" cy="55" r="9" fill="none" stroke="#22211d" strokeWidth="3.5" className="mpt-end" />
            </svg>
          </div>,
        )}

        {/* 中:your unknowns 橙色虚线双箭头 */}
        <div className="mpt-gap">
          <svg viewBox="0 0 150 40" className="mpt-gap-svg">
            <line x1="18" y1="20" x2="132" y2="20" strokeDasharray="2 7" strokeLinecap="round" strokeWidth="3.5" className="mpt-gap-line" />
            <polyline points="26,10 12,20 26,30" fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="mpt-gap-line" />
            <polyline points="124,10 138,20 124,30" fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="mpt-gap-line" />
          </svg>
          <div className="mpt-gap-en">your unknowns</div>
          <div data-fx-role="label" className="mpt-gap-zh" data-small-text="gapZh">{gapZh}</div>
        </div>

        {side(
          "terr", terrEn, terrZh, parseItems(terrItems), terrItemsAt,
          <div className="mpt-paper mpt-paper--terr">
            <svg viewBox="0 0 300 300" className="mpt-svg">
              <g fill="none" stroke="#dcd8cb" strokeWidth="2" strokeLinecap="round">
                <path d="M30 45 q14 -8 28 0 q14 8 28 0" />
                <path d="M215 255 q14 -8 28 0" />
                <path d="M35 270 q14 -8 28 0 q14 8 28 0" />
              </g>
              <path d="M55 245 L245 55" stroke="#c9c5b8" strokeWidth="2.5" strokeDasharray="0.5 9"
                strokeLinecap="round" fill="none" className="mpt-ghost" />
              {/* gap 填色:理想直线与真实弯路之间的空隙 = 你的未知点 */}
              <path
                d="M55 245 L245 55 C238 68 232 79 222 90 C208 105 222 120 214 138 C205 160 190 138 172 148 C152 160 168 197 142 206 C118 214 118 189 92 196 C60 205 90 240 55 245 Z"
                className="mpt-diff" />
              <g className="mpt-diff-q" fontFamily="Georgia, serif" fontWeight="700">
                <text x="128" y="166" fontSize="26">?</text>
                <text x="196" y="112" fontSize="22">?</text>
              </g>
              <g className="mpt-obs">
                <circle cx="122" cy="102" r="14" fill="none" stroke="#8f8b80" strokeWidth="3" />
                <circle cx="142" cy="114" r="7" fill="none" stroke="#8f8b80" strokeWidth="3" />
                <text x="92" y="145" fontSize="30" fill="#a09c90" fontFamily="Georgia, serif">?</text>
                <polygon points="146,205 165,172 184,205" fill="#f7f4ec" stroke="#22211d" strokeWidth="3.5" />
                <path d="M196 190 q9 -12 18 0 q-9 12 -18 0" fill="none" stroke="#6d6a61" strokeWidth="3" />
                <text x="212" y="216" fontSize="34" fontWeight="700" className="mpt-obs-q" fontFamily="Georgia, serif">?</text>
              </g>
              <path
                d="M55 245 C90 240 60 205 92 196 C118 189 118 214 142 206 C168 197 152 160 172 148 C190 138 205 160 214 138 C222 120 208 105 222 90 C232 79 238 68 245 55"
                pathLength={100} strokeDasharray="101" fill="none" stroke="#22211d" strokeWidth="4"
                strokeLinecap="round" className="mpt-path" />
              <circle cx="55" cy="245" r="8" className="mpt-dot" />
              <circle cx="245" cy="55" r="9" fill="none" stroke="#22211d" strokeWidth="3.5" className="mpt-end" />
            </svg>
          </div>,
        )}
      </div>
    </div>
  );
}

/* ═══════════ 新动效(醒目 · 垫底板):照隔离 Opus「两栏对照 + 落差」原作逐拍移植 ═══════════
 * 表达机制:左栏「计划」= 起点到终点一笔直线、小人匀速往返;右栏「实际」= 同样的起终点,
 * 理想直线退成虚线,真实路线弯来绕去;最后两者之间围出的空隙铺上流动斜线、弹出问号 = 落差。
 * 内容全部来自参数:标题/条目/中间点题字;障碍块和空隙标签是可选参数,不填就不画。 */

const M_FACE_X = 700; // 横版人脸左缘约 720,左锚点卡右缘不过这条线(右锚点对称)
const M_V_MARGIN = 48; // 离画面边至少留的边
const M_SAFE = 0.96; // 字宽是估算的,留一点余量

const mClamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const mProg = (t: number, t0: number, d: number) => mClamp((t - t0) / d);
const mOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const mOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const mInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const mInCubic = (x: number) => x * x * x;
/** 原作的阻尼弹簧 0→1(带过冲) */
const mSpring = (t: number, t0: number, k = 1) => {
  const x = t - t0;
  if (x <= 0) return 0;
  return 1 - Math.exp((-7 * x) / k) * Math.cos((13 * x) / k);
};
const mLerp = (a: number, b: number, p: number) => a + (b - a) * p;

/* ── 排版:先换行(最多两行,自然断开)再缩字号 ── */
type MChar = { c: string };
const mIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const mIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const mEm = (c: string) => (mIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const mMono = () => 0.62;
type MMeasure = (c: string) => number;
const mLineW = (cs: MChar[], m: MMeasure, fs: number, ls: number) => cs.reduce((w, ch) => w + (m(ch.c) + ls) * fs, 0);
const mTrim = (cs: MChar[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a].c === " ") a++;
  while (b > a && cs[b - 1].c === " ") b--;
  return cs.slice(a, b);
};
const mChars = (s: string): MChar[] => mTrim(Array.from(s ?? "").map((c) => ({ c })));
const mStr = (cs: MChar[]) => cs.map((x) => x.c).join("");
/** 断成两行:不拆英文单词、行首不放标点,挑两行最均衡的位置 */
function mSplit2(cs: MChar[], m: MMeasure): [MChar[], MChar[]] | null {
  const w = cs.map((ch) => m(ch.c));
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1].c;
    const b = cs[i].c;
    const cost = Math.max(acc, total - acc) * (a === " " || b === " " ? 0.97 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (mIsWord(a) && mIsWord(b)) continue;
    if (/[，。、！？：；,.!?:;）)」』》]/.test(b)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  if (!pick) return null;
  return [mTrim(cs.slice(0, pick.at)), mTrim(cs.slice(pick.at))];
}
/** 兜底:按宽度贪心折行(英文单词整个挪到下一行,一行都放不下才硬拆) */
function mGreedy(cs: MChar[], m: MMeasure, fs: number, ls: number, maxW: number) {
  const units: MChar[][] = [];
  cs.forEach((ch, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && mIsWord(cs[i - 1].c) && mIsWord(ch.c)) last.push(ch);
    else units.push([ch]);
  });
  const lines: MChar[][] = [];
  let cur: MChar[] = [];
  const pushChar = (ch: MChar) => {
    if (cur.length && mLineW([...cur, ch], m, fs, ls) > maxW && !/[，。、！？：；,.!?:;）)」』》]/.test(ch.c)) {
      lines.push(mTrim(cur));
      cur = ch.c === " " ? [] : [ch];
    } else cur.push(ch);
  };
  units.forEach((u) => {
    if (u.length > 1 && cur.length && mLineW([...cur, ...u], m, fs, ls) > maxW && mLineW(u, m, fs, ls) <= maxW) {
      lines.push(mTrim(cur));
      cur = [...u];
    } else u.forEach(pushChar);
  });
  if (cur.length) lines.push(mTrim(cur));
  return lines.filter((l) => l.length);
}
/** 单行原字号 → 单行缩到 oneMin → 两行(从原字号缩到 min) → min 字号多行兜底 */
function mFit(cs: MChar[], m: MMeasure, maxW: number, base: number, oneMin: number, min: number, ls: number) {
  if (!cs.length) return { fs: base, lines: [] as string[] };
  for (let fs = base; fs >= oneMin; fs--) if (mLineW(cs, m, fs, ls) <= maxW) return { fs, lines: [mStr(cs)] };
  const two = cs.length >= 2 ? mSplit2(cs, m) : null;
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(mLineW(two[0], m, fs, ls), mLineW(two[1], m, fs, ls)) <= maxW) return { fs, lines: two.map(mStr) };
  return { fs: min, lines: mGreedy(cs, m, min, ls, maxW).map(mStr) };
}
/** 中间点题字:窄栏里按均衡宽度折成几行 */
function mBalanced(s: string, maxW: number, base: number, min: number) {
  const cs = mChars(s);
  if (!cs.length) return { fs: base, lines: [] as string[] };
  for (let fs = base; fs >= min; fs--) {
    const w = mLineW(cs, mEm, fs, 0);
    const n = Math.max(1, Math.ceil(w / maxW));
    const target = Math.min(maxW, w / n + fs * 0.9);
    const lines = mGreedy(cs, mEm, fs, 0, target);
    if (lines.length <= 4 || fs === min) return { fs, lines: lines.map(mStr) };
  }
  return { fs: min, lines: [s] };
}

/** 卡片(缩放前)最大宽:人脸线只按默认大小、默认位置(scale=1、offsetX=0)算,拉大就真的变大,拖开后卡宽锁住只平移;
 *  出画按真实 scale、offsetX 算 */
function mMaxWidth(vertical: boolean, position: string, scale: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  const s = Math.max(0.2, scale);
  if (position === "center") return (SW - 2 * M_V_MARGIN - 2 * Math.abs(ox)) / s; // 横版居中另行挪到人脸下方
  const face = vertical ? M_V_MARGIN : SW - M_FACE_X;
  return Math.min(mWidthWithin(SW, position, 1, 0, face), mWidthWithin(SW, position, s, ox, M_V_MARGIN));
}
function mWidthWithin(SW: number, position: string, s: number, ox: number, limit: number) {
  const edge = 120; // .hud-anchor 左右锚点离边 120px
  if (position !== "right") return (SW - limit - edge - ox) / s; // 左锚点从左缘缩放
  return (SW - edge + ox - limit) / s; // 右锚点从右缘缩放(右缘固定往左长)
}

/** 强调色:纸面上要压得住,预设色统一压深一档 */
function mAccRgb(accent: string): [number, number, number] {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#E0602A";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * 0.82)) as [number, number, number];
}
const mRgba = (c: number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/* ── 示意图几何(地图坐标 247×220,与原作一致) ── */
type Pt = [number, number];
const MW = 247;
const MH = 220;
const MS: Pt = [30, 190];
const ME: Pt = [217, 32];
const M_INK = "#2A2420";
const M_GRID = "#E1D7C6";
const M_FIELD = "#EFE7D8";

/** 解析障碍参数:「a|b」→ 带字;纯数字 → 只画几块;最多 4 个 */
function mObstacles(raw: unknown): string[] {
  if (raw == null) return [];
  const s = String(raw).trim();
  if (!s) return [];
  if (/^\d+$/.test(s)) return Array.from({ length: Math.min(4, parseInt(s, 10)) }, () => "");
  return s.split("|").map((x) => x.trim()).slice(0, 4);
}

/** 真实路线:沿理想直线左右交替鼓出 k 段(代替原作为这期画的那条绕池塘/石头的路);全是纯计算 */
function mRoute(k: number) {
  const dx = ME[0] - MS[0];
  const dy = ME[1] - MS[1];
  const L = Math.hypot(dx, dy);
  const n: Pt = [-dy / L, dx / L]; // 指向右下方的法线
  const A = k <= 2 ? 54 : k === 3 ? 40 : 32;
  const N = 160;
  const pts: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    // 鼓包幅度带一点不对称,看着是手画的路而不是正弦波
    const off = A * Math.sin(Math.PI * k * u) * (0.88 + 0.12 * Math.sin(Math.PI * u * 1.7 + 0.6));
    pts.push([MS[0] + dx * u + n[0] * off, MS[1] + dy * u + n[1] * off]);
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const d = "M" + pts.map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(" L");
  // 空隙 = 弯路 + 直线回到起点(原作同法);按穿过直线处切成几块,每块算形心放问号
  const side = (q: Pt) => (ME[0] - MS[0]) * (q[1] - MS[1]) - (ME[1] - MS[1]) * (q[0] - MS[0]);
  const proj = (q: Pt): Pt => {
    const u = ((q[0] - MS[0]) * dx + (q[1] - MS[1]) * dy) / (dx * dx + dy * dy);
    return [MS[0] + dx * u, MS[1] + dy * u];
  };
  const lobes: Pt[][] = [];
  let cur: Pt[] = [];
  for (let i = 1; i < pts.length; i++) {
    cur.push(pts[i]);
    const s0 = side(pts[i - 1]);
    const s1 = side(pts[i]);
    if ((s0 > 0 && s1 <= 0) || (s0 < 0 && s1 >= 0) || i === pts.length - 1) {
      lobes.push(cur);
      cur = [];
    }
  }
  const centers = lobes
    .map((ps) => {
      const poly = ps.concat([proj(ps[ps.length - 1]), proj(ps[0])]);
      let a = 0;
      let cx = 0;
      let cy = 0;
      for (let j = 0; j < poly.length; j++) {
        const p = poly[j];
        const q = poly[(j + 1) % poly.length];
        const c = p[0] * q[1] - q[0] * p[1];
        a += c;
        cx += (p[0] + q[0]) * c;
        cy += (p[1] + q[1]) * c;
      }
      a /= 2;
      return { x: cx / (6 * a), y: cy / (6 * a), area: Math.abs(a) };
    })
    .filter((c) => c.area > 300);
  const at = (q: number): Pt => {
    const target = cum[cum.length - 1] * mClamp(q);
    let i = 1;
    while (i < cum.length - 1 && cum[i] < target) i++;
    const seg = cum[i] - cum[i - 1] || 1;
    const f = (target - cum[i - 1]) / seg;
    return [mLerp(pts[i - 1][0], pts[i][0], f), mLerp(pts[i - 1][1], pts[i][1], f)];
  };
  // 第 j 段鼓包的正中在直线上的位置(障碍放这里,路线正好绕开它)
  const lobeMid = (j: number): Pt => [MS[0] + (dx * (j + 0.5)) / k, MS[1] + (dy * (j + 0.5)) / k];
  return { d, len: cum[cum.length - 1], at, centers, n, lobeMid };
}
const mLineAt = (q: number): Pt => [mLerp(MS[0], ME[0], q), mLerp(MS[1], ME[1], q)];

/** 条目图标:认识的名字照原作描线画出来,其余(emoji/字)原样放进图标格 */
function MIcon({ name, t, t0, acc }: { name: string; t: number; t0: number; acc: string }) {
  const key = name.trim().toLowerCase();
  const st = { fill: "none", stroke: acc, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const dash = (k: number, d: number, stagger: number) => {
    const q = mOutCubic(mProg(t, t0 + k * stagger, d));
    return { pathLength: 1, strokeDasharray: 1, strokeDashoffset: (1 - q).toFixed(4), opacity: q > 0 ? 1 : 0 };
  };
  const box: CSSProperties = { position: "absolute", left: 7, top: 7, width: 24, height: 24, overflow: "visible" };
  if (key === "doc" || key === "file") {
    const ds = ["M6,2.5 H14.5 L19,7 V21.5 H6 Z", "M14.5,2.5 V7 H19", "M9,11.5 H16", "M9,15 H16", "M9,18.5 H13"];
    return <svg viewBox="0 0 24 24" style={box}>{ds.map((d, k) => <path key={k} d={d} {...st} {...dash(k, 0.45, 0.07)} />)}</svg>;
  }
  if (key === "chart" || key === "bar") {
    const ds = ["M3,21 H21", "M6,21 V13", "M11,21 V8", "M16,21 V11", "M21,21 V4"];
    return <svg viewBox="0 0 24 24" style={box}>{ds.map((d, k) => <path key={k} d={d} {...st} {...dash(k, 0.4, 0.07)} />)}</svg>;
  }
  if (key === "aperture" || key === "camera") {
    const rot = mLerp(-90, 0, mOutExpo(mProg(t, t0, 1))) + Math.sin(t * 0.9) * 8;
    return (
      <svg viewBox="0 0 24 24" style={box}>
        <g transform="translate(12,12)">
          <circle cx={0} cy={0} r={10} {...st} {...dash(0, 0.45, 0.05)} />
          <g transform={`rotate(${rot.toFixed(2)})`}>
            {Array.from({ length: 6 }, (_, i) => {
              const a0 = (i * Math.PI) / 3;
              const a1 = a0 + Math.PI / 3;
              const p0 = [Math.cos(a0) * 10, Math.sin(a0) * 10];
              const p1 = [Math.cos(a1 + 0.55) * 4.2, Math.sin(a1 + 0.55) * 4.2];
              return <path key={i} d={`M${p0[0].toFixed(2)},${p0[1].toFixed(2)} L${p1[0].toFixed(2)},${p1[1].toFixed(2)}`} {...st} {...dash(i + 1, 0.45, 0.05)} />;
            })}
          </g>
        </g>
      </svg>
    );
  }
  if (key === "spin" || key === "rotate" || key === "loop") {
    const rot = mOutExpo(mProg(t, t0, 1.2)) * 180 + Math.max(0, t - (t0 + 1.2)) * 25;
    const ds = ["M-8.5,-3 A9,9 0 0 1 7,-5.6", "M2.5,-8.6 L7,-5.6 L4,-1.2", "M8.5,3 A9,9 0 0 1 -7,5.6", "M-2.5,8.6 L-7,5.6 L-4,1.2"];
    return (
      <svg viewBox="0 0 24 24" style={box}>
        <g transform="translate(12,12)"><g transform={`rotate(${rot.toFixed(2)})`}>{ds.map((d, k) => <path key={k} d={d} {...st} {...dash(k, 0.4, 0.06)} />)}</g></g>
      </svg>
    );
  }
  if (!name.trim() || name.trim() === "·") {
    return <span style={{ position: "absolute", left: 15, top: 15, width: 8, height: 8, borderRadius: 4, background: acc }} />;
  }
  return (
    <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, lineHeight: 1, color: acc, fontWeight: 800 }}>
      {Array.from(name.trim()).slice(0, 2).join("")}
    </span>
  );
}

/** 起点圆圈 + 终点小旗(旗子飘动、起点光晕呼吸) */
function MMarkers({ t, startAt, goalAt, haloPh, acc }: { t: number; startAt: number; goalAt: number; haloPh: number; acc: string }) {
  const s = mSpring(t, goalAt, 1);
  return (
    <>
      <g transform={`translate(${MS[0]},${MS[1]})`} opacity={mProg(t, startAt, 0.25)}>
        <circle cx={0} cy={0} r={11 + Math.sin(t * 3 + haloPh) * 1.6} fill={acc} opacity={0.18} />
        <circle cx={0} cy={0} r={6} fill="#FFF8F0" stroke={M_INK} strokeWidth={2.5} />
      </g>
      {t >= goalAt && (
        <g transform={`translate(${ME[0]},${ME[1]}) scale(${s.toFixed(4)})`}>
          <line x1={0} y1={0} x2={0} y2={-24} stroke={M_INK} strokeWidth={2.5} strokeLinecap="round" />
          <path d="M0,-24 L16,-19 L0,-13 Z" fill={acc} transform={`skewY(${(Math.sin(t * 4.2) * 6).toFixed(2)})`} />
          <ellipse cx={0} cy={0} rx={6} ry={2.4} fill={M_INK} opacity={0.25} />
        </g>
      )}
    </>
  );
}

/** 地图底:浅色地块 + 网格逐条亮起 + 边框(原作 mapIn) */
function MMapBase({ t, t0, clipId, placeholderFrom, tp }: { t: number; t0: number; clipId: string; placeholderFrom?: number; tp?: number }) {
  const p = mOutCubic(mProg(t, t0, 0.6));
  let frameO = mLerp(0.55, 1, p);
  if (placeholderFrom != null && t < t0) frameO = 0.55 * mProg(tp ?? t, placeholderFrom, 0.5); // 右图出场前只是一个淡虚线框
  const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  for (let x = 22; x < MW; x += 22) lines.push({ x1: x, y1: 0, x2: x, y2: MH });
  for (let y = 22; y < MH; y += 22) lines.push({ x1: 0, y1: y, x2: MW, y2: y });
  return (
    <>
      <defs>
        <clipPath id={clipId}><rect x={0} y={0} width={MW} height={MH} rx={14} /></clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x={0} y={0} width={MW} height={MH} fill={M_FIELD} opacity={p} />
        <g stroke={M_GRID} strokeWidth={1}>
          {lines.map((ln, k) => <line key={k} {...ln} opacity={mOutCubic(mProg(t, t0 + 0.1 + k * 0.025, 0.4))} />)}
        </g>
      </g>
      <rect x={0.75} y={0.75} width={MW - 1.5} height={MH - 1.5} rx={13.5} fill="none" stroke="#D3C6B1" strokeWidth={1.5}
        strokeDasharray={p >= 1 ? undefined : "5 5"} opacity={frameO} />
    </>
  );
}

const M_OBS_STYLE = [
  { fill: "#C9D6CF", stroke: "#9DB2A7" },
  { fill: "#D8CBB6", stroke: "#B3A288" },
];

function MapTerritoryPlate({ params, playToken }: EffectProps<MapTerritoryParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉米白纸卡(底色、投影、纸纹),两张示意图作为内容保留,字换成白字靠投影托住
  const { position: posIn, times, itemStepMs, mapEn, mapZh, mapItems, terrEn, terrZh, terrItems, gapZh, accent } = params;
  const t0 = useCardElapsed(params as MapTerritoryParams & { __start?: number }, playToken);
  const spd = usePlateSpeed(); // 动画速度:times / 条目间隔不动,每个动作本身按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  // 横版居中会压脸,挪到脸下方那条带(344px 高)整卡只剩约四成大 → 改落左侧安全区(同 ScaleSwap);竖版不变
  const position = !vertical && posIn === "center" ? "left" : posIn;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 整卡下沉缩小淡出(原作 10.6–11.1)
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const t = Math.max(0, Math.min(DUR, t0));
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const pg = (a: number, o: number, d: number) => mProg(t, a + o / spd, d / spd);
  // 卡点 a 之后按 1 倍速流逝的"换算时刻",给弹簧 / 呼吸 / 循环用
  const tw = (a: number) => a + (t - a) * spd;

  // 六个时刻:左题|左条目+直线|右题|右条目+弯路|中间箭头|落差高亮(原作 0.15|1.9|4.75|6.9|8.3|10.05)
  const ts = (times ?? "").split("|").map((s) => parseFloat(s.trim()));
  const tm = (i: number, fb: number) => (Number.isFinite(ts[i]) ? ts[i] : fb);
  const T0 = tm(0, 0.3);
  const T1 = tm(1, 1.2);
  const T2 = tm(2, 3.4);
  const T3 = tm(3, 4.4);
  const T4 = tm(4, 7.4);
  const T5 = tm(5, 9.4);
  const step = Math.max(0.2, (itemStepMs ?? 900) / 1000);

  const acc = mAccRgb(accent);
  const ACC = mRgba(acc, 1);
  const accLight = mRgba(acc.map((v) => Math.round(v + (255 - v) * 0.3)), 1);
  const ink = bare ? "#FFFFFF" : "#241E1A";
  const bodyInk = bare ? "#FFFFFF" : M_INK;
  const eyebrowC = bare ? accLight : ACC;

  // ── 排版:先定卡宽(安全区),再定两栏宽、各行字号和断行 ──
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const maxW = mMaxWidth(vertical, position, cardScale, params.offsetX ?? 0) * M_SAFE;
  const W = Math.round(Math.max(460, Math.min(650, maxW)));
  const PAD = 28;
  const MID = W >= 600 ? 100 : 86;
  const col = (W - 2 * PAD - MID) / 2;
  const xL = PAD;
  const xR = PAD + col + MID;
  const ms = col / MW; // 示意图缩放
  const mapH = MH * ms;

  const sides = [
    { en: mapEn, zh: mapZh, items: parseItems(mapItems), x: xL },
    { en: terrEn, zh: terrZh, items: parseItems(terrItems), x: xR },
  ].map((sd) => {
    const eb = mFit(mChars(sd.en), mMono, col - 32, 14, 12, 12, 0.22);
    const ti = mFit(mChars(sd.zh), mEm, col, 46, 44, 44, 0.02);
    const rows = sd.items.map((it) => {
      const f = mFit(mChars(it.text), mEm, col - 50, 26, 24, 22, 0.03);
      return { ...it, ...f, h: Math.max(40, f.lines.length * Math.round(f.fs * 1.3)) };
    });
    return { ...sd, eb, ti, rows };
  });
  const ebH = Math.max(16, ...sides.map((s) => s.eb.lines.length * 18));
  const titleTop = 30 + ebH + 4;
  const titleH = Math.max(0, ...sides.map((s) => (s.ti.lines.length ? s.ti.lines.length * Math.round(s.ti.fs * 1.26) + 2 : 0)));
  const mapTop = titleTop + (titleH || 0) + 12;
  const bTop = mapTop + mapH + 20;
  const colBH = sides.map((s) => s.rows.reduce((a, r) => a + r.h, 0) + Math.max(0, s.rows.length - 1) * 12);
  const anyRows = sides.some((s) => s.rows.length > 0);
  const H = Math.round(anyRows ? bTop + Math.max(...colBH) + 42 : mapTop + mapH + 34);

  // 中间点题字
  const gz = mBalanced(gapZh ?? "", MID - 6, 19, 18);
  const gzLH = Math.round(gz.fs * 1.26);
  const gzH = gz.lines.length * gzLH;
  const arrowTop = Math.max(0, Math.min(mapH / 2 - 14, mapH - gzH - 44));

  // ── 竖直方向:横版居中会压脸 → 挪到人脸下方并按需缩小(只按默认大小 scale=1 算,拉大就真的变大);其余只防出画(真实 scale) ──
  const sy = cardScale;
  const hs = H * sy;
  const stageH = vertical ? 1920 : 1080;
  const vTop = vertical && (extra.vTier ?? "still") === "half";
  let fitZ = Math.min(1, (stageH - 48) / hs);
  let baseShift = 0;
  if (!vertical && position === "center") {
    fitZ = Math.min(fitZ, (1056 - 712) / H);
    baseShift = 712 + (H * fitZ) / 2 - 540;
  }
  const anchorCy = (vTop ? 96 + H / 2 : stageH / 2) + (params.offsetY ?? 0) + baseShift;
  const halfH = (hs * fitZ) / 2;
  const frameShift = anchorCy - halfH < 24 ? 24 - (anchorCy - halfH) : anchorCy + halfH > stageH - 24 ? stageH - 24 - (anchorCy + halfH) : 0;
  const shiftY = baseShift + frameShift;
  const origin = position === "right" ? "100% 50%" : position === "center" ? "50% 50%" : "0 50%";

  // ── 整卡进退场(原作:左滑入+放大到位,停留时轻微呼吸;退场下沉缩小淡出) ──
  const pin = mOutExpo(pg(0, 0, 0.6));
  const pout = fin ? mInCubic(mProg(t, DUR - 0.5 / spd, 0.5 / spd)) : 0;
  const breathe = 1 + Math.sin(t * spd * 1.3) * 0.0025;
  const dirX = position === "right" ? 1 : -1;
  const panelO = pg(0, 0, 0.25) * (1 - pout);
  const panelTf = `translate(${(dirX * mLerp(40, 0, pin)).toFixed(2)}px,${(pout * 14).toFixed(2)}px) scale(${(mLerp(0.96, 1, pin) * mLerp(1, 0.965, pout) * breathe).toFixed(4)})`;

  // ── 落差高亮 ──
  const qr = mOutCubic(pg(T5, 0, 0.45));
  const dim = 1 - (bare ? 0.12 : 0.35) * qr; // 要点字稍微变淡,把视线让给空隙(无底板压在视频上,只淡一点)

  // ── 右图几何 ──
  const obs = mObstacles(params.obstacles);
  const k = Math.max(2, Math.min(4, obs.length || 2));
  const route = mRoute(k);
  const obsR = k <= 2 ? 15 : 12;
  const obsList = obs.map((label, j) => {
    const c = route.lobeMid(j);
    const sgn = j % 2 === 0 ? 1 : -1; // 这一段路线鼓向的那一侧
    const lfs = 18 / ms; // 标签字号折回卡片单位 18px
    const lo = obsR + 6 + lfs * 0.55;
    return { label, c, lx: c[0] - sgn * route.n[0] * lo, ly: c[1] - sgn * route.n[1] * lo + lfs * 0.35, lfs, shape: j % 4, sty: M_OBS_STYLE[j % 2] };
  });
  // 问号放每块空隙的形心,离障碍太近就推开(原作同法)
  const marks = route.centers.map((c) => {
    let x = c.x;
    let y = c.y;
    obsList.forEach((o) => {
      const dx = x - o.c[0];
      const dy = y - o.c[1];
      const dist = Math.sqrt(dx * dx + dy * dy);
      const need = obsR + 16;
      if (dist < need) {
        const f = (need - dist) / (dist || 1);
        x += dx * f;
        y += dy * f;
      }
    });
    return { x, y };
  });

  const svgBox = (x: number): CSSProperties => ({ position: "absolute", left: x, top: mapTop, width: col, height: mapH, overflow: "visible" });
  const walker = (pt: Pt, u: number) => (
    <circle cx={pt[0]} cy={pt[1]} r={4.5} fill="#FFF8F0" stroke={M_INK} strokeWidth={2} opacity={Math.min(1, u * 8, (1 - u) * 8)} />
  );

  // 左图:同一起终点一笔直线,画线时带光点,之后小人匀速往返
  const qL = mInOut(pg(T1, 0, 0.9));
  const wLu = t >= T1 + 1.2 / spd ? ((((t - T1) * spd - 1.2) % 2.4) / 2.4) : -1;
  // 右图:障碍弹出 → 理想直线退成虚线 → 弯路画出 → 小人时快时慢
  const qG2 = mOutCubic(pg(T3, -0.15, 0.5));
  const qW = mInOut(pg(T3, 0, 1.3));
  const wRu = t >= T3 + 1.5 / spd ? ((((t - T3) * spd - 1.5) % 3.2) / 3.2) : -1;
  const wRk = wRu >= 0 ? mClamp(wRu + 0.08 * Math.sin(wRu * Math.PI * 6)) : 0;

  // 中间双向箭头
  const pa = mOutExpo(pg(T4, 0, 0.6));
  const half = 40 * pa * (MID / 100);
  const pulse = t > T4 + 0.6 / spd ? Math.sin(((t - T4) * spd - 0.6) * 3.2) * 2.5 : 0;
  const sd = mSpring(tw(T4), T4, 0.9);
  const qz = mOutExpo(pg(T4, 0.2, 0.7));
  const arrowInk = bare ? "#FFFFFF" : M_INK;
  const ac = MID / 2;

  // 空隙标签
  const tag = (params.gapTag ?? "").trim();
  const tagFs = 18;
  const tagW = Math.min(col - 8, mLineW(mChars(tag), mEm, tagFs, 0.1) + 24);
  const tagX = xR + Math.min(152 * ms, col - tagW - 6);
  const tagY = mapTop + 172 * ms;
  const st = t < T5 + 0.3 / spd ? 0 : mSpring(tw(T5), T5 + 0.3, 1);

  const header = (s: (typeof sides)[number], at: number) => {
    const p = mOutExpo(pg(at, 0, 0.7));
    const q = mOutExpo(pg(at, 0.12, 0.8));
    return (
      <>
        {s.eb.lines.length > 0 && (
          <div
            style={{
              position: "absolute", left: s.x, top: 30, width: col + 40, display: "flex", alignItems: "flex-start", gap: 10,
              opacity: pg(at, 0, 0.35), transform: `translateX(${mLerp(-10, 0, p).toFixed(2)}px)`,
            }}
          >
            <i style={{ flex: "none", width: 22, height: 3, marginTop: 6.5, borderRadius: 2, background: eyebrowC, transformOrigin: "left center", transform: `scaleX(${mOutCubic(pg(at, 0.05, 0.5)).toFixed(4)})` }} />
            <span
              data-fx-role="label"
              style={{
                fontFamily: '"SF Mono", Menlo, Consolas, monospace', fontSize: s.eb.fs, lineHeight: "18px", fontWeight: 600,
                letterSpacing: `${mLerp(0.5, 0.22, p).toFixed(3)}em`, color: eyebrowC, whiteSpace: "nowrap",
              }}
            >
              {s.eb.lines.map((ln, i) => <div key={i}>{ln}</div>)}
            </span>
          </div>
        )}
        {s.ti.lines.length > 0 && (
          <div style={{ position: "absolute", left: s.x, top: titleTop, width: col + 20, height: titleH, overflow: "hidden" }}>
            <div
              data-fx-role="label"
              style={{
                position: "absolute", left: 0, top: 0, fontSize: s.ti.fs, lineHeight: `${Math.round(s.ti.fs * 1.26)}px`, fontWeight: 800,
                letterSpacing: "0.02em", color: ink, whiteSpace: "nowrap", transform: `translateY(${mLerp(titleH + 2, 0, q).toFixed(2)}px)`,
              }}
            >
              {s.ti.lines.map((ln, i) => <div key={i}>{ln}</div>)}
            </div>
          </div>
        )}
      </>
    );
  };

  const bullets = (s: (typeof sides)[number], at: number) => {
    let y = bTop;
    return s.rows.map((r, i) => {
      const b0 = at + i * step;
      const top = y;
      y += r.h + 12;
      const q = mOutExpo(pg(b0, 0, 0.7));
      const sc = t < b0 ? 0 : 0.4 + 0.6 * mSpring(tw(b0), b0, 1.1);
      return (
        <div
          key={i}
          style={{
            position: "absolute", left: s.x, top, width: col, height: r.h, display: "flex", alignItems: "center", gap: 12,
            opacity: pg(b0, 0, 0.3), transform: `translateX(${mLerp(-16, 0, q).toFixed(2)}px)`,
          }}
        >
          <div style={{ flex: "none", position: "relative", width: 38, height: 38, borderRadius: 11, background: bare ? "rgba(255,248,240,0.94)" : mRgba(acc, 0.16), transform: `scale(${sc.toFixed(4)})` }}>
            <MIcon name={r.icon} t={tw(b0)} t0={b0 + 0.1} acc={ACC} />
          </div>
          <div style={{ fontSize: r.fs, lineHeight: `${Math.round(r.fs * 1.3)}px`, fontWeight: 700, letterSpacing: "0.03em", color: bodyInk, opacity: dim, whiteSpace: "nowrap" }}>
            {r.lines.map((ln, j) => <div key={j}>{ln}</div>)}
          </div>
        </div>
      );
    });
  };

  const ptL = wLu >= 0 ? mLineAt(wLu) : null;
  const tipLp = qL > 0 && qL < 1 ? mLineAt(qL) : null;
  const tipRp = qW > 0 && qW < 1 ? route.at(qW) : null;
  const ptR = wRu >= 0 ? route.at(wRk) : null;

  return (
    <div
      className={`hud mptx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      // 右锚点从右边缘放大(右缘固定往左长);换卡居中时交给 CSS 的中心缩放
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}
    >
      <div style={{ width: W, height: H, transformOrigin: origin, transform: shiftY || fitZ < 1 ? `translateY(${(shiftY / sy).toFixed(2)}px) scale(${fitZ.toFixed(4)})` : undefined }}>
        <div
          data-fx-role="group"
          style={{
            position: "relative", width: W, height: H, transformOrigin: position === "right" ? "70% 50%" : "30% 50%",
            opacity: panelO, transform: panelTf,
            fontFamily: 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)',
          }}
        >
          {!bare && (
            <div
              style={{
                position: "absolute", inset: 0, borderRadius: 22, background: "#F7F2E8", overflow: "hidden",
                boxShadow: "0 2px 0 rgba(255,255,255,.7) inset, 0 24px 60px rgba(40,24,10,.28), 0 4px 14px rgba(40,24,10,.16)",
              }}
            >
              <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
                <defs>
                  <filter id={`${uid}-grain`} x="0" y="0" width="100%" height="100%">
                    <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves={2} seed={7} result="n" />
                    <feColorMatrix type="matrix" values="0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .15  0 0 0 .07 0" />
                  </filter>
                </defs>
                <rect width={W} height={H} filter={`url(#${uid}-grain)`} />
              </svg>
            </div>
          )}
          <div style={{ position: "absolute", inset: 0, filter: bare ? BARE_SHADOW : undefined }}>
            {/* 两栏标题之间的竖虚线分隔 */}
            <svg width={W} height={mapTop} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
              <line x1={W / 2} y1={34} x2={W / 2} y2={mapTop - 18} stroke={bare ? "rgba(255,255,255,0.55)" : "#DCD1BF"} strokeWidth={1.5} strokeDasharray="3 5" />
            </svg>

            {header(sides[0], T0)}
            {header(sides[1], T2)}

            {/* 左图:计划 = 一笔直线 */}
            <svg viewBox={`0 0 ${MW} ${MH}`} style={svgBox(xL)}>
              <MMapBase t={tw(T0)} t0={T0 + 0.3} clipId={`${uid}-cl`} />
              <path d={`M${MS} L${ME}`} pathLength={1} strokeDasharray={1} strokeDashoffset={(1 - qL).toFixed(4)} fill="none" stroke={ACC} strokeWidth={4} strokeLinecap="round" opacity={qL > 0 ? 1 : 0} />
              {tipLp && <circle cx={tipLp[0]} cy={tipLp[1]} r={5} fill={ACC} />}
              {ptL && walker(ptL, wLu)}
              <MMarkers t={tw(T1)} startAt={T1 - 0.3} goalAt={T1 + 0.85} haloPh={0} acc={ACC} />
            </svg>

            {/* 中间:双向箭头 + 点题字 */}
            <div style={{ position: "absolute", left: PAD + col, top: mapTop, width: MID, height: mapH }}>
              <svg width={MID} height={28} viewBox={`0 0 ${MID} 28`} style={{ position: "absolute", left: 0, top: arrowTop, overflow: "visible" }}>
                {pa > 0 && (
                  <>
                    <line x1={ac - half} y1={14} x2={ac + half} y2={14} stroke={arrowInk} strokeWidth={2.5} strokeLinecap="round" />
                    <path d="M8,-7 L0,0 L8,7" transform={`translate(${(ac - half - pulse).toFixed(2)},14)`} fill="none" stroke={arrowInk} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M-8,-7 L0,0 L-8,7" transform={`translate(${(ac + half + pulse).toFixed(2)},14)`} fill="none" stroke={arrowInk} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                  </>
                )}
                <circle cx={ac} cy={14} r={t < T4 ? 0 : 4 * sd} fill={bare ? accLight : ACC} />
              </svg>
              {gz.lines.length > 0 && (
                <div
                  data-fx-role="label"
                  style={{
                    position: "absolute", left: -6, width: MID + 12, top: arrowTop + 36, textAlign: "center", fontSize: gz.fs, lineHeight: `${gzLH}px`,
                    fontWeight: 800, color: ink, whiteSpace: "nowrap",
                    opacity: pg(T4, 0.2, 0.3), transform: `translateY(${mLerp(-8, 0, qz).toFixed(2)}px)`,
                  }}
                >
                  {gz.lines.map((ln, i) => <div key={i}>{ln}</div>)}
                </div>
              )}
            </div>

            {/* 右图:实际 = 理想直线退成虚线,真实路线绕来绕去;最后空隙铺斜线 = 落差 */}
            <svg viewBox={`0 0 ${MW} ${MH}`} style={svgBox(xR)}>
              <MMapBase t={tw(T2)} t0={T2 + 0.2} clipId={`${uid}-cr`} placeholderFrom={0.6} tp={t * spd} />
              <defs>
                <pattern id={`${uid}-hatch`} width={8} height={8} patternUnits="userSpaceOnUse" patternTransform={`translate(${(Math.max(0, t - T5) * spd * 10).toFixed(2)},0)`}>
                  <rect width={8} height={8} fill={ACC} opacity={0.14} />
                  <line x1={0} y1={8} x2={8} y2={0} stroke={ACC} strokeWidth={1.6} opacity={0.55} />
                  <line x1={-2} y1={2} x2={2} y2={-2} stroke={ACC} strokeWidth={1.6} opacity={0.55} />
                  <line x1={6} y1={10} x2={10} y2={6} stroke={ACC} strokeWidth={1.6} opacity={0.55} />
                </pattern>
                <mask id={`${uid}-gm`} maskUnits="userSpaceOnUse" x={0} y={0} width={MW} height={MH}>
                  <path d={`M${MS} L${ME}`} pathLength={1} strokeDasharray={1} strokeDashoffset={(1 - qG2).toFixed(4)} fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" opacity={qG2 > 0 ? 1 : 0} />
                </mask>
              </defs>
              <path d={`${route.d} Z`} fill={`url(#${uid}-hatch)`} stroke={ACC} strokeWidth={1.6} strokeDasharray="4 4" strokeLinejoin="round"
                strokeDashoffset={(-(t - T5) * spd * 14).toFixed(2)} opacity={qr} />
              {obsList.map((o, j) => {
                const b = T3 + (-0.55 + j * 0.12) / spd;
                if (t < b) return null;
                const s = mSpring(tw(T3), T3 - 0.55 + j * 0.12, 1);
                const r = obsR;
                const shape =
                  o.shape === 0 ? <rect x={-r} y={-r * 0.85} width={2 * r} height={1.7 * r} rx={r * 0.35} /> :
                  o.shape === 1 ? <polygon points={Array.from({ length: 6 }, (_, i) => `${(Math.cos((i * Math.PI) / 3 + Math.PI / 6) * r).toFixed(2)},${(Math.sin((i * Math.PI) / 3 + Math.PI / 6) * r).toFixed(2)}`).join(" ")} /> :
                  o.shape === 2 ? <circle cx={0} cy={0} r={r * 0.92} /> :
                  <polygon points={`0,${-r} ${r},0 0,${r} ${-r},0`} />;
                return (
                  <g key={j}>
                    <g transform={`translate(${o.c[0].toFixed(2)},${o.c[1].toFixed(2)}) scale(${s.toFixed(4)})`} fill={o.sty.fill} stroke={o.sty.stroke} strokeWidth={1.5} strokeLinejoin="round">
                      {shape}
                    </g>
                    {o.label && (
                      <text x={o.lx} y={o.ly} textAnchor="middle" fontSize={o.lfs} fontWeight={700} fill="#6F6458" opacity={mProg(t, b + 0.15 / spd, 0.3 / spd)}
                        fontFamily='"PingFang SC","Hiragino Sans GB",sans-serif'>
                        {o.label}
                      </text>
                    )}
                  </g>
                );
              })}
              <path d={`M${MS} L${ME}`} fill="none" stroke="#9C8E7E" strokeWidth={2.4} strokeDasharray="5 6" strokeLinecap="round" mask={`url(#${uid}-gm)`} opacity={qG2 > 0 ? 0.9 : 0} />
              <path d={route.d} pathLength={1} strokeDasharray={1} strokeDashoffset={(1 - qW).toFixed(4)} fill="none" stroke={ACC} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" opacity={qW > 0 ? 1 : 0} />
              {tipRp && <circle cx={tipRp[0]} cy={tipRp[1]} r={5} fill={ACC} />}
              {ptR && walker(ptR, wRu)}
              <MMarkers t={tw(T3)} startAt={T3 - 0.3} goalAt={T3 + 1.2} haloPh={1} acc={ACC} />
              {marks.map((m, j) => {
                const b = T5 + (0.15 + j * 0.14) / spd;
                if (t < b) return null;
                const s = mSpring(tw(T5), T5 + 0.15 + j * 0.14, 1);
                const bob = Math.sin((t - b) * spd * 3 + j) * 1.5;
                return (
                  <g key={j} transform={`translate(${m.x.toFixed(2)},${(m.y + bob).toFixed(2)}) scale(${s.toFixed(4)})`}>
                    <circle cx={0} cy={0} r={13} fill="#FFF8F0" stroke={ACC} strokeWidth={2} />
                    <text x={0} y={6.5} textAnchor="middle" fontSize={18} fontWeight={800} fill={ACC} fontFamily='"PingFang SC","Hiragino Sans GB",sans-serif'>?</text>
                  </g>
                );
              })}
            </svg>

            {tag && (
              <div
                style={{
                  position: "absolute", left: tagX, top: tagY, maxWidth: col - 8, height: 32, padding: "0 12px", borderRadius: 16, background: ACC, color: "#FFF8F0",
                  fontSize: tagFs, fontWeight: 800, lineHeight: "32px", letterSpacing: "0.1em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                  transformOrigin: "0% 50%", opacity: t < T5 + 0.3 ? 0 : 1, transform: `scale(${st.toFixed(4)})`, width: tagW, boxSizing: "border-box", textAlign: "center",
                }}
              >
                {tag}
              </div>
            )}

            {bullets(sides[0], T1)}
            {bullets(sides[1], T3)}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板时换成 MapTerritoryPlate(逐帧动画版);其余情况原卡原样 */
function MapTerritory(props: EffectProps<MapTerritoryParams>) {
  return useEmph() === "plate" ? <MapTerritoryPlate {...props} /> : <MapTerritoryClassic {...props} />;
}

export const mapTerritoryDef: EffectDef<MapTerritoryParams> = {
  id: "map-territory",
  vTier: "half",
  name: "MapTerritory",
  description: "地图与疆域 · 标题横杠+逐条列举+图像画出,unknowns 箭头点题",
  tags: ["生长描画", "逐条落位", "对撞并置"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    times: "0.3|1.2|3.4|4.4|7.4|9.4",
    itemStepMs: 1200,
    mapEn: "MAP",
    mapZh: "左面板 · 比喻/模型这一侧",
    mapItems: "💬,条目逐条弹入|⚡,图标+短词|📚,最多放三条",
    terrEn: "TERRITORY",
    terrZh: "右面板 · 现实这一侧",
    terrItems: "📁,同样三段式|🌍,标题先出条目后出|⛓️,图形最后画",
    gapZh: "两图间的 gap 点题",
    accent: "blue",
    obstacles: "",
    gapTag: "",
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
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
      ],
    },
    { key: "times", label: "六个时刻(图题|图条目|域题|域条目|箭头|gap填色,秒)", type: "text" },
    { key: "itemStepMs", label: "条目间隔(卡点用)", type: "range", min: 400, max: 3000, step: 100, unit: "ms" },
    { key: "mapEn", label: "左 · 英文标题", type: "text" },
    { key: "mapZh", label: "左 · 中文名", type: "text" },
    { key: "mapItems", label: "左 · 条目(图标,文字 | 分隔)", type: "text" },
    { key: "terrEn", label: "右 · 英文标题", type: "text" },
    { key: "terrZh", label: "右 · 中文名", type: "text" },
    { key: "terrItems", label: "右 · 条目(图标,文字 | 分隔)", type: "text" },
    { key: "gapZh", label: "箭头 · 中文点题", type: "text" },
    { key: "accent", label: "点缀色(箭头/起点)", type: "select", options: ACCENT_OPTIONS },
    { key: "obstacles", label: "障碍块(醒目精修版用:需求|人手|预算 或数字;空=不画)", type: "text" },
    { key: "gapTag", label: "落差标签(醒目精修版用;空=不显示)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: MapTerritory,
};

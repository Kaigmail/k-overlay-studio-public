import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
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
} from "./accent";

export interface DotCrowdParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  /** 标题「名目|大数字」,如 横店在册群演|13.4 万 */
  title: string;
  /** 点阵规模:总点数(每行 28 个自动换行) */
  dots?: number;
  /** 红条行「强调|小注|0-100」,如 超六成|月收入 <¥2,000|62 */
  sub1?: string;
  /** 黄字行「名目|大数字|单位」,如 每天有效通告 · 只有|700-800|个 */
  sub2?: string;
  /** 收尾巨型比率「比率|小注」,如 167:1|人 · 抢同一个岗位 */
  ratio?: string;
  /** 四段出现时刻(秒,| 分隔):点阵|红条|黄字|比率 */
  times: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
}

const COLS = 28;

/**
 * 点阵人群比("数人头"式):一个大数字先铺成一片点阵
 * (每个点=一群人,逐个亮起,规模感扑面而来),再压上一条红比例、
 * 一行黄数字,最后砸出巨型对比比率(如 167:1)收尾。
 * 适合"人多机会少"这类供需悬殊的论点。
 */
function DotCrowdClassic({ params, playToken }: EffectProps<DotCrowdParams>) {
  const { position, title, dots, sub1, sub2, ratio, times, accent } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as any, playToken);

  const [tName = "", tNum = ""] = title.split("|").map((s) => s.trim());
  const n = Math.max(COLS, Math.min(600, dots ?? 280));
  const [s1a = "", s1b = "", s1p = "60"] = (sub1 ?? "").split("|").map((s) => s.trim());
  const [s2a = "", s2b = "", s2c = ""] = (sub2 ?? "").split("|").map((s) => s.trim());
  const [rBig = "", rNote = ""] = (ratio ?? "").split("|").map((s) => s.trim());
  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const at = (i: number, fb: number) => (Number.isFinite(ts[i]) ? ts[i] : fb);

  const p0 = elapsed >= at(0, 0.3); // 标题 + 点阵
  const p1 = sub1 && elapsed >= at(1, 2.5); // 红条
  const p2 = sub2 && elapsed >= at(2, 5); // 黄字
  const p3 = ratio && elapsed >= at(3, 7.5); // 巨型比率

  const pct = Math.max(0, Math.min(100, parseFloat(s1p) || 0));

  return (
    <div
      data-fx-role="group" className={`hud dcw hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className={`dcw-title ${p0 ? "is-on" : ""}`}>
        <span data-fx-role="label" className="dcw-title-name">{tName}</span>
        <span data-fx-role="reading" className="dcw-title-num">{tNum}</span>
      </div>
      <div className="dcw-grid" style={{ width: COLS * 15 }}>
        {Array.from({ length: n }, (_, i) => (
          <i
            className={p0 ? "is-on" : ""}
            style={{ transitionDelay: `${(i % COLS) * 14 + Math.floor(i / COLS) * 90}ms` }}
            key={i}
          />
        ))}
      </div>
      {sub1 && (
        <div className={`dcw-sub1 ${p1 ? "is-on" : ""}`}>
          <span className="dcw-sub1-track">
            <i style={{ width: `${pct}%` }} />
          </span>
          <span data-fx-role="reading" className="dcw-sub1-em">{s1a}</span>
          <span data-fx-role="label" className="dcw-sub1-note">· {s1b}</span>
        </div>
      )}
      {sub2 && (
        <div className={`dcw-sub2 ${p2 ? "is-on" : ""}`}>
          <i />
          <span data-fx-role="label" className="dcw-sub2-label">{s2a}</span>
          <span data-fx-role="reading" className="dcw-sub2-num">{s2b}</span>
          {s2c && <span className="dcw-sub2-unit">{s2c}</span>}
        </div>
      )}
      {ratio && (
        <div className={`dcw-ratio ${p3 ? "is-on" : ""}`}>
          <span data-fx-role="reading" className="dcw-ratio-big">{rBig}</span>
          <span data-fx-role="label" className="dcw-ratio-note" data-small-text="rNote">{rNote}</span>
        </div>
      )}
    </div>
  );
}

/* ════════ 醒目 · 垫底板:照隔离 Opus 原作「点阵比例」逐拍移植 ════════
   面板从侧边滑入 → 标题升起、细线展开 → 点阵沿对角线波浪亮起(每点弹一下带暖色余光,
   大数字跟着数) → 红条:散落的若干点逐个变红、红条填到比例、计数同步,没错的点压暗 →
   标签行:实心标签弹出、说明从左擦出 → 收尾句带模糊从 1.55 倍砸到 1 倍,面板轻震、
   描边闪一下、红点同步脉冲 → 静止 → 最后 0.5 秒向外滑出淡出。所有画面是 t 的纯函数。 */

const DP = {
  W: 560, pad: 40,
  titleH: 64, numFs: 76, kickFs: 26,
  wrongFs: 34, noteFs: 22, chipFs: 22, rwFs: 28, punchFs: 60, punchLH: 62 / 60,
  OUTLEN: 0.5,
};
const DC_FACE_X = 700; // 横版人脸左缘约 720:左锚右缘不过这条线,右锚对称(左缘 ≥ 1220)
const DC_V_MARGIN = 48; // 离画面边至少留的距离
const DC_SAFE = 0.96;
const DC_LOW_TOP = 712; // 横版居中压脸:卡挪到人脸下方,上沿 y712
const DC_LOW_ROOM = 1080 - 40 - DC_LOW_TOP; // 底边离画面底 ≥ 40
const DC_LOW_W = 1100; // 脸下方那条带够宽:卡放宽,点阵摊成矮而宽的几行 // 字宽是估算的,留余量
const DC_RED: [number, number, number] = [255, 61, 51];
const DC_LIT: [number, number, number] = [236, 229, 220];
const DC_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const DC_NUM_FONT = '"SF Pro Display", "Helvetica Neue", "PingFang SC", sans-serif';

const dcClamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const dcProg = (t: number, s: number, d: number) => dcClamp((t - s) / d, 0, 1);
const dcOut = (x: number) => 1 - Math.pow(1 - x, 3);
const dcIn = (x: number) => x * x * x;
const dcInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const dcBack = (x: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
const dcLerp = (a: number, b: number, x: number) => a + (b - a) * x;
const dcMix = (c1: number[], c2: number[], x: number) =>
  `rgb(${Math.round(dcLerp(c1[0], c2[0], x))},${Math.round(dcLerp(c1[1], c2[1], x))},${Math.round(dcLerp(c1[2], c2[2], x))})`;
const dcRgba = (c: number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** 强调色 → rgb(逐帧插值用)。橙照原作用 #FF8A1F */
function dcAccentRgb(accent: string): [number, number, number] {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#FF8A1F";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限 ── */
type DChar = { c: string; k: number }; // k:这个字用哪种样式(0 正文 / 1 强调 / 2 次要)
const dcIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const dcIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 估算字宽(em):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,其余 0.4 */
const dcEm = (c: string) => (dcIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const dcChars = (s: string, k = 0): DChar[] => Array.from(s).map((c) => ({ c, k }));
const dcLineW = (cs: DChar[], fs: number, ls = 0, m: (ch: DChar) => number = (ch) => dcEm(ch.c)) =>
  cs.reduce((w, ch) => w + (m(ch) + ls) * fs, 0);
const dcTrim = (cs: DChar[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a].c === " ") a++;
  while (b > a && cs[b - 1].c === " ") b--;
  return cs.slice(a, b);
};
/** 断成两行:不拆英文单词、行首不放标点、尽量不拆强调词、优先在强调词边上断,挑两行最均衡的位置 */
function dcSplit2(cs: DChar[], m: (ch: DChar) => number): [DChar[], DChar[]] | null {
  const w = cs.map(m);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    const cost = Math.max(acc, total - acc) * (a.k === 1 && b.k === 1 ? 1.25 : 1) * (a.c === " " || b.c === " " ? 0.97 : 1) * (a.k !== b.k ? 0.85 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (dcIsWord(a.c) && dcIsWord(b.c)) continue;
    if (/[，。、！？：；,.!?:;）)」』》·]/.test(b.c)) continue;
    if (/[+＋×/→&]/.test(a.c)) continue; // 行尾不留连接符(「人力+」),把它带到下一行
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [dcTrim(cs.slice(0, pick.at)), dcTrim(cs.slice(pick.at))] : null;
}
/** 兜底:下限字号两行还放不下,按宽度贪心折行(英文单词整个挪到下一行) */
function dcGreedy(cs: DChar[], fs: number, ls: number, maxW: number, m: (ch: DChar) => number) {
  const lines: DChar[][] = [];
  let cur: DChar[] = [];
  let i = 0;
  while (i < cs.length) {
    let j = i + 1;
    while (j < cs.length && dcIsWord(cs[j - 1].c) && dcIsWord(cs[j].c)) j++;
    const unit = cs.slice(i, j);
    if (cur.length && dcLineW([...cur, ...unit], fs, ls, m) > maxW) {
      lines.push(dcTrim(cur));
      cur = unit[0].c === " " ? unit.slice(1) : unit;
    } else cur.push(...unit);
    i = j;
  }
  if (cur.length) lines.push(dcTrim(cur));
  return lines.filter((l) => l.length);
}
/** 定字号和断行:单行原字号 → 单行缩到 oneMin → 两行(从原字号往下缩到 min) → min 字号多行兜底 */
function dcFit(cs: DChar[], maxW: number, base: number, oneMin: number, min: number, ls = 0, m: (ch: DChar) => number = (ch) => dcEm(ch.c)) {
  if (!cs.length) return { fs: base, lines: [] as DChar[][] };
  for (let fs = base; fs >= oneMin; fs--) if (dcLineW(cs, fs, ls, m) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? dcSplit2(cs, m) : null;
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(dcLineW(two[0], fs, ls, m), dcLineW(two[1], fs, ls, m)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: dcGreedy(cs, min, ls, maxW, m) };
}
const dcMaxLineW = (lines: DChar[][], fs: number, ls = 0, m?: (ch: DChar) => number) => Math.max(0, ...lines.map((l) => dcLineW(l, fs, ls, m)));

/** 文案里第一个数字随进度从 0 数上去(保留小数位和千分位);没有数字就原样 */
function dcCount(text: string, frac: number) {
  const mm = text.match(/\d[\d,]*(?:\.\d+)?/);
  if (!mm || mm.index == null) return text;
  const raw = mm[0];
  const dec = raw.includes(".") ? raw.split(".")[1].length : 0;
  const v = parseFloat(raw.replace(/,/g, "")) * dcClamp(frac, 0, 1);
  let out = v.toFixed(dec);
  if (raw.includes(",")) out = Number(out).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  return text.slice(0, mm.index) + out + text.slice(mm.index + raw.length);
}

/** 收尾句里点亮的词:优先 *关键词*;没标就取最后一个转折词(直接/还是/不如/就是/才是/只有/换成)后面那 2-6 个字;
 *  再没有就点亮其中的数字/比率(如 167:1);都没有就不点亮 */
function dcPunchChars(s: string): DChar[] {
  if (/\*[^*]+\*/.test(s)) {
    const out: DChar[] = [];
    s.split(/(\*[^*]+\*)/).filter(Boolean).forEach((seg) => {
      const key = seg.length > 2 && seg.startsWith("*") && seg.endsWith("*");
      out.push(...dcChars(key ? seg.slice(1, -1) : seg, key ? 1 : 0));
    });
    return out;
  }
  const cs = dcChars(s);
  let end = cs.length;
  while (end > 0 && /[，。、！？：；,.!?:;\s…]/.test(cs[end - 1].c)) end--;
  const body = cs.slice(0, end).map((c) => c.c).join("");
  let at = -1;
  for (const w of ["直接", "还是", "不如", "就是", "才是", "只有", "换成"]) {
    const i = body.lastIndexOf(w);
    if (i >= 0 && i + w.length > at) at = i + w.length;
  }
  if (at > 0 && end - at >= 2 && end - at <= 6) {
    const pre = Array.from(body.slice(0, at)).length;
    for (let i = pre; i < end; i++) cs[i].k = 1;
    return cs;
  }
  const num = body.match(/\d[\d,.:：/]*\d|\d/);
  if (num && num.index != null) {
    const pre = Array.from(body.slice(0, num.index)).length;
    const len = Array.from(num[0]).length;
    for (let i = pre; i < pre + len; i++) cs[i].k = 1;
  }
  return cs;
}
/** 名目「主|·|副」:第一个 · 之前是正文,之后是次要色,中间的点用强调色 */
function dcKickerChars(s: string): DChar[] {
  const i = s.search(/[·・]/);
  if (i < 0) return dcChars(s);
  return [...dcTrim(dcChars(s.slice(0, i))), { c: "·", k: 1 }, ...dcTrim(dcChars(s.slice(i + 1), 2))];
}
/** 说明里的 + × / → 这类连接符用强调色(原作「人力+时间」的 +) */
const dcJoinChars = (s: string): DChar[] => dcChars(s).map((ch) => (/[+＋×/→&]/.test(ch.c) ? { ...ch, k: 1 } : ch));

/** 卡(缩放前)最大宽:横版左右锚点不越过人脸线,竖版/居中不出画。
 *  人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:用户拉大/拖开就是自己选的,卡按比例真变大、锁宽只平移;
 *  不出画按真实 scale、offsetX 算(离画面边 DC_V_MARGIN)。 */
function dcMaxWidth(vertical: boolean, position: string, s0: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  const s = Math.max(0.2, s0);
  if (position !== "left" && position !== "right") {
    // 居中:缩放原点在中心,左右不出画
    return Math.min((SW - 2 * DC_V_MARGIN) / s, (SW - 2 * DC_V_MARGIN - 2 * Math.abs(ox)) / s);
  }
  const face = vertical ? DC_V_MARGIN : SW - DC_FACE_X;
  return Math.min(dcWidthWithin(SW, position, vertical ? s : 1, 0, face), dcWidthWithin(SW, position, s, ox, DC_V_MARGIN));
}
/** 卡的远端边不越过离画面边 limit 的那条线时,允许的最大宽 */
function dcWidthWithin(SW: number, position: string, s: number, ox: number, limit: number) {
  if (position === "left") return (SW - limit - 120 - ox) / s; // 左锚 left:120,缩放原点在左边
  // 右锚 right:120,缩放原点在右边(卡根 transformOrigin right):左缘 = (SW−120+ox) − W·s
  return (SW - 120 + ox - limit) / s;
}

/** 原作的整数哈希:从 n 个点里固定挑出 k 个「散落」的点(不用随机数,同参数永远同一批) */
function dcWrongOrder(n: number, k: number) {
  const ord = new Array<number>(n).fill(-1);
  const picks = Array.from({ length: n }, (_, i) => {
    let h = (i * 2654435761) >>> 0;
    h ^= h >>> 15;
    h = (h * 2246822519) >>> 0;
    h ^= h >>> 13;
    return { i, h };
  })
    .sort((a, b) => a.h - b.h)
    .slice(0, k)
    .sort((a, b) => a.i - b.i);
  picks.forEach((o, j) => (ord[o.i] = j));
  return ord;
}

function DotCrowdPlate({ params, playToken }: EffectProps<DotCrowdParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色面板(底色/阴影/内描边)和砸落时的描边闪光;橙竖条、点阵、红条、标签照留,灰字调亮
  const { position, title, dots, sub1, sub2, ratio, times, accent } = params;
  const t0 = useCardElapsed(params as any, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const stageRatio = useStageRatio();
  const vertical = stageRatio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5 秒收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const T_OUT = DUR - DP.OUTLEN / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => dcProg(t, a + o / spd, d / spd);
  const acc = dcAccentRgb(accent);
  const accCss = dcRgba(acc, 1);
  const warm = acc.map((v) => v + (255 - v) * 0.25); // 点亮瞬间的暖色余光(原作 255,168,90)
  const mute = bare ? 0.9 : 0.52; // 次要字透明度

  const [tName = "", tNum = ""] = title.split("|").map((s) => s.trim());
  const n = Math.round(Math.max(4, Math.min(600, dots ?? 280)));
  const [s1a = "", s1b = "", s1p = "60"] = (sub1 ?? "").split("|").map((s) => s.trim());
  const [s2a = "", s2b = "", s2c = ""] = (sub2 ?? "").split("|").map((s) => s.trim());
  const [rBig = "", rNote = ""] = (ratio ?? "").split("|").map((s) => s.trim());
  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const at = (i: number, fb: number) => (Number.isFinite(ts[i]) ? ts[i] : fb);
  const T_IN = at(0, 0.3);
  const T_BAR = at(1, 2.5);
  const T_RW = at(2, 5);
  const T_PUNCH = at(3, 7.5);
  const hasBar = !!sub1 && (!!s1a || !!s1b);
  const hasRw = !!sub2 && (!!s2a || !!s2b || !!s2c);
  const hasPunch = !!rBig;
  const pctNum = parseFloat(s1p);
  const hasPct = hasBar && Number.isFinite(pctNum);
  const pct = hasPct ? dcClamp(pctNum, 0, 100) : 0;

  // ── 排版:先定卡宽(安全区),再定各行字号、断行,最后按高度余量定点阵列数 ──
  const s = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const ox = params.offsetX ?? 0;
  const maxW = dcMaxWidth(vertical, position, s, ox) * DC_SAFE;
  const vHalf = vertical && (extra.vTier ?? "still") === "half"; // 竖版半让档:卡从顶部 96 挂下,下面 y700 起是人
  // 横版居中会压脸:默认位置时整块挪到人脸下方(上沿 712、离底 ≥40);放不下先放宽卡、压间距和大字字号,点阵摊成矮行,再整体缩小
  const low = !vertical && position === "center";
  const G = low
    ? { pad: 26, rule: 12, bar: 16, rw: 12, punch: 12, punch0: 18, bot: 30, numFs: 64, titleH: 56, punchFs: 52 }
    : { pad: DP.pad, rule: 20, bar: 28, rw: 20, punch: 18, punch0: 28, bot: 44, numFs: DP.numFs, titleH: DP.titleH, punchFs: DP.punchFs };
  const W = Math.round(Math.max(320, Math.min(vHalf ? 984 : low ? DC_LOW_W : DP.W, maxW)));
  const avail = W - G.pad * 2;

  // 标题行:名目 + 右侧大数字
  // 大数字只排一行:放不下就缩,最小 44
  const numM = (ch: DChar) => (/\d/.test(ch.c) ? 0.6 : dcEm(ch.c));
  const numCs = dcChars(tNum);
  let numFs = G.numFs;
  while (numFs > 44 && dcLineW(numCs, numFs, -0.026, numM) > avail * 0.5) numFs--;
  const numW = tNum ? dcLineW(numCs, numFs, -0.026, numM) : 0;
  const kickM = (ch: DChar) => (ch.k === 1 && ch.c === "·" ? 0.4 + 16 / DP.kickFs : dcEm(ch.c));
  const kickFit = dcFit(dcKickerChars(tName), avail - numW - (tNum ? 20 : 0), DP.kickFs, 22, 18, 1 / 26, kickM);
  const kickLH = Math.round(kickFit.fs * 1.32);
  const numLH = Math.round(numFs * (64 / 76));
  const titleH = Math.max(G.titleH, kickFit.lines.length * kickLH + 8, numLH);

  // 红条行:强调字 + 小注 + 右侧百分比
  const pctW = hasPct ? dcLineW(dcChars(`${Math.round(pct)}%`), DP.noteFs) + 4 : 0;
  const wrongFit = dcFit(dcChars(s1a), avail - pctW - 12, DP.wrongFs, 30, 30);
  const wrongW = dcMaxLineW(wrongFit.lines, wrongFit.fs);
  const noteCs = dcChars(s1b);
  const noteInlineRoom = avail - (s1a ? wrongW + 14 : 0) - pctW - 12;
  const noteInline = !!s1b && wrongFit.lines.length === 1 && dcLineW(noteCs, DP.noteFs) <= noteInlineRoom;
  const noteFit = noteInline ? { fs: DP.noteFs, lines: [noteCs] } : dcFit(noteCs, avail - pctW - 12, DP.noteFs, 20, 18);
  const wrongLH = Math.round(wrongFit.fs * 1.18);
  const noteLH = Math.round(noteFit.fs * 1.3);
  const barTextH = (s1a ? wrongFit.lines.length * wrongLH : 0) + (!noteInline && s1b ? noteFit.lines.length * noteLH + (s1a ? 2 : 0) : 0);
  const trackTop = Math.max(50, barTextH + 10);
  const barH = trackTop + 14;

  // 标签行:实心标签 + 说明(连接符用强调色)+ 单位
  const chipFit = dcFit(dcChars(s2a), avail * 0.42, DP.chipFs, 18, 18);
  const chipW = s2a ? dcMaxLineW(chipFit.lines, chipFit.fs) + 28 : 0;
  const rwCs = [...dcJoinChars(s2b), ...(s2c ? [{ c: " ", k: 0 }, ...dcChars(s2c, 2)] : [])];
  const rwM = (ch: DChar) => (ch.k === 1 && !dcIsWide(ch.c) ? 0.4 + 12 / DP.rwFs : dcEm(ch.c));
  const rwFit = dcFit(dcTrim(rwCs), avail - chipW - (s2a ? 16 : 0), DP.rwFs, 24, 22, 0, rwM);
  const rwLH = Math.round(rwFit.fs * 1.3);
  const chipH = chipFit.lines.length * Math.round(chipFit.fs * 1.3) + 10;
  const rwH = Math.max(44, rwFit.lines.length * rwLH, chipH);

  // 收尾句:大字砸落,点亮关键词
  const punchFit = dcFit(dcPunchChars(rBig), avail, G.punchFs, Math.min(52, G.punchFs), 44, 0, (ch) => dcEm(ch.c) * 1.04);
  const punchLH = Math.round(punchFit.fs * DP.punchLH);
  const punchH = punchFit.lines.length * punchLH;
  const pNoteFit = dcFit(dcChars(rNote), avail, DP.noteFs, 20, 18);
  const pNoteH = rNote ? 10 + pNoteFit.lines.length * Math.round(pNoteFit.fs * 1.35) : 0;

  const nonGridH =
    G.pad + titleH + G.rule + 1 + G.rule + (hasBar ? G.bar + barH : 0) + (hasRw ? G.rw + rwH : 0) + (hasPunch ? (hasRw || hasBar ? G.punch : G.punch0) + punchH + pNoteH : 0) + G.bot;
  // 高度预算:不出画(上下各 24);竖版半让档还不能压到 y700 起的人像(人像线只按默认大小、offsetY=0 算,拉大就真变大)
  const stageH = vertical ? 1920 : 1080;
  let maxH = (stageH - 48) / Math.max(0.2, s);
  if (vHalf) {
    maxH = Math.min(maxH, 700 - 16 - 96);
    if (s > 1) maxH = Math.min(maxH, (2 * (96 - 24)) / (s - 1));
  }
  // 点阵列数:从接近正方开始加列,直到高度放得下(列越少格子越大,原作 100 点 = 10×10、格 48)
  const gridBudget = maxH - nonGridH;
  let cols = Math.max(1, Math.ceil(Math.sqrt(n)));
  const cellOf = (c: number) => Math.min(48, avail / c);
  if (low) {
    // 脸下方:格子不小于 26,行数尽量少,再把列数摊匀(最后一行不落单)
    const rowsLow = Math.ceil(n / Math.max(1, Math.floor(avail / 26)));
    cols = Math.ceil(n / rowsLow);
  } else while (cols < n && Math.ceil(n / cols) * cellOf(cols) > gridBudget) cols++;
  // 被高度挤得加了列时,往后再看几列,挑最后一行不落单(整除或至少半行)的,免得底下孤零零剩一两个点
  if (!low && cols > Math.ceil(Math.sqrt(n)) && n % cols !== 0 && n % cols < cols / 2) {
    for (let c = cols + 1; c <= Math.min(n, cols + 4); c++) if (n % c === 0 || n % c >= c / 2) { cols = c; break; }
  }
  const cell = cellOf(cols);
  const rows = Math.ceil(n / cols);
  const gridH = rows * cell;
  const dotD = cell * 0.625;
  const dotM = (cell - dotD) / 2;
  const H = Math.round(nonGridH + gridH);

  // 竖直方向不出画:太高先整体挪回画内,还放不下再整体缩小
  const oy = params.offsetY ?? 0;
  const anchorCy = vHalf ? 96 + oy + H / 2 : stageH / 2 + oy;
  // 脸下方那条带(low)只按默认大小算;不出画(上下离边 24)按真实 scale 算
  const faceZ = low && H > DC_LOW_ROOM ? DC_LOW_ROOM / H : 1;
  const fitZ = Math.min(faceZ, H * s * faceZ > stageH - 48 ? (stageH - 48) / (H * s) : 1);
  const halfH = (H * s * fitZ) / 2;
  // 横版居中:上沿挂在 712(+offsetY),从上沿往下缩;拖动后只防出画(上下离边 24)
  const lowTop = DC_LOW_TOP + oy;
  const shiftY = low
    ? lowTop < 24 ? 24 - lowTop : lowTop + 2 * halfH > stageH - 24 ? stageH - 24 - (lowTop + 2 * halfH) : 0
    : anchorCy - halfH < 24 ? 24 - (anchorCy - halfH) : anchorCy + halfH > stageH - 24 ? stageH - 24 - (anchorCy + halfH) : 0;

  // ── 竖向位置 ──
  const yTitle = G.pad;
  const yRule = yTitle + titleH + G.rule;
  const yGrid = yRule + 1 + G.rule;
  const yBar = yGrid + gridH + G.bar;
  const yRw = (hasBar ? yBar + barH : yGrid + gridH) + G.rw;
  const yPunch = (hasRw ? yRw + rwH : hasBar ? yBar + barH : yGrid + gridH) + (hasRw || hasBar ? G.punch : G.punch0);

  // ── 面板进 / 出 / 砸落轻震(左锚的卡从左侧进出,开口竖条放右边朝向人) ──
  const dir = position === "left" ? -1 : 1;
  const fin = Number.isFinite(DUR);
  const pin = dcOut(P(0, 0, 0.45));
  const pout = fin ? dcIn(dcProg(t, T_OUT, DP.OUTLEN / spd)) : 0;
  const sk = hasPunch ? P(T_PUNCH, 0.12, 0.45) : 0;
  const shake = sk > 0 && sk < 1 ? Math.sin(sk * Math.PI * 5) * 9 * Math.pow(1 - sk, 2) : 0;
  const edgeK = dcOut(P(0, 0.2, 0.4));

  // ── 标题 + 计数 ──
  const ti = dcOut(P(T_IN, 0, 0.45));
  const ruleK = dcInOut(P(T_IN, 0.1, 0.7));
  const diag = Math.max(1, rows - 1 + cols - 1);
  const stepD = 0.045 * Math.min(1, 18 / diag); // 波浪总时长对齐原作(10×10 = 18 步)
  const stepC = 0.004 * Math.min(1, 9 / Math.max(1, cols - 1));
  const lightAt = (r: number, c: number) => T_IN + (0.12 + (r + c) * stepD + c * stepC) / spd;
  const wrongTotal = hasBar && hasPct ? Math.round((n * pct) / 100) : 0;
  const order = dcWrongOrder(n, wrongTotal);
  const stepW = 0.017 * Math.min(1, 30 / Math.max(1, wrongTotal));
  const wrongAt = (k: number) => T_BAR + (0.05 + k * stepW) / spd;
  let litCount = 0;
  let wc = 0;
  let lastAt = 0; // 最后一个点亮起的时刻(大数字在这一拍弹一下)
  const dotEls = Array.from({ length: n }, (_, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const st = lightAt(r, c);
    const p = P(st, 0, 0.32);
    if (t >= st + 0.06 / spd) litCount++;
    if (st > lastAt) lastAt = st;
    let sc = p <= 0 ? 0.35 : dcBack(p);
    let w = 0;
    const wo = order[i];
    if (wo >= 0) {
      if (t >= wrongAt(wo) + 0.04 / spd) wc++;
      const wp = P(wrongAt(wo), 0, 0.28);
      w = dcOut(wp);
      sc *= 1 + Math.sin(wp * Math.PI) * 0.32;
      const sp = hasPunch ? P(T_PUNCH, 0.12, 0.5) : 0; // 砸落时红点同步脉冲一次
      sc *= 1 + Math.sin(sp * Math.PI) * 0.18;
    }
    const dim = wo >= 0 || !wrongTotal ? 0 : dcOut(P(T_BAR, 0.2, 0.6)) * 0.32; // 没错的点压暗,让红色先被读到
    const k = cell / 48;
    const style =
      p <= 0
        ? { background: "transparent", boxShadow: `inset 0 0 0 ${Math.max(1, 1.5 * k).toFixed(2)}px rgba(255,255,255,${bare ? 0.22 : 0.1})`, transform: "scale(1)" }
        : {
            background: wo >= 0 && w > 0 ? dcMix(DC_LIT, DC_RED, w) : dcMix(DC_LIT, warm, (1 - p) * 0.8),
            boxShadow: w > 0 ? `0 0 ${(16 * w * k).toFixed(1)}px rgba(255,61,51,${(0.55 * w).toFixed(3)})` : "none",
            transform: `scale(${sc.toFixed(4)})`,
          };
    return (
      <div
        key={i}
        style={{
          position: "absolute", left: c * cell + dotM, top: r * cell + dotM, width: dotD, height: dotD,
          borderRadius: "50%", boxSizing: "border-box", opacity: +(1 - dim).toFixed(3), ...style,
        }}
      />
    );
  });
  const litFrac = litCount / n;
  const bp = dcOut(P(T_IN, 0, 0.3));
  const done = P(lastAt, 0.06, 0.3);
  const bigScale = 1 + Math.sin(done * Math.PI) * 0.12;

  // ── 红条 ──
  const bi = dcOut(P(T_BAR, 0, 0.4));
  const wFrac = wrongTotal ? wc / wrongTotal : dcInOut(P(T_BAR, 0.05, 0.55));
  const fillP = dcInOut(P(T_BAR, 0.05, 0.55));

  // ── 标签行 ──
  const ri = P(T_RW, 0, 0.5);
  const rwOp = dcOut(P(T_RW, 0, 0.25));
  const chipS = ri > 0 ? dcBack(P(T_RW, 0, 0.35)) : 0.6;

  // ── 收尾句砸落 ──
  const pp = P(T_PUNCH, 0, 0.16);
  const ps = pp < 1 ? dcLerp(1.55, 1, dcIn(pp)) : 1 - Math.sin(P(T_PUNCH, 0.16, 0.22) * Math.PI) * 0.035;
  const pOp = pp > 0 ? Math.min(1, pp * 3) : 0;
  const pBlur = pp > 0 && pp < 1 ? (1 - pp) * 6 : 0;
  const fl = hasPunch ? P(T_PUNCH, 0.14, 0.5) : 0;
  const flash = fl > 0 && fl < 1 ? (1 - dcOut(fl)) * 0.9 : 0;
  const pNoteOp = dcOut(P(T_PUNCH, 0.3, 0.4));

  const ink = "#F3EEE8";
  const muteCss = `rgba(243,238,232,${mute})`;
  const kickColor = (k: number) => (k === 1 ? accCss : k === 2 ? muteCss : ink);
  const kickWeight = (k: number) => (k === 2 ? 500 : 600);
  const lineOf = (cs: DChar[], color: (k: number) => string, weight?: (k: number) => number, pad?: (ch: DChar) => string | undefined) => {
    const segs: { k: number; s: string; c0: DChar }[] = [];
    cs.forEach((ch) => {
      const last = segs[segs.length - 1];
      if (last && last.k === ch.k && !pad?.(ch) && !pad?.(last.c0)) last.s += ch.c;
      else segs.push({ k: ch.k, s: ch.c, c0: ch });
    });
    return segs.map((g, j) => (
      <span key={j} style={{ color: color(g.k), fontWeight: weight?.(g.k), padding: pad?.(g.c0) }}>
        {g.s}
      </span>
    ));
  };
  const rx = G.pad;

  return (
    <div
      className={`hud dcx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1,
        ...(low ? { top: DC_LOW_TOP, bottom: "auto", ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 0" } : {}),
        // 右锚从右边缘缩放:拉大只往左长,右缘不出画(换卡居中时交给 CSS 的中心缩放)
        ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "right center" } : null),
      }}
    >
      <div
        style={{
          width: W, height: H, transformOrigin: position === "left" ? "0 50%" : low ? "50% 0" : "50% 50%",
          transform: shiftY || fitZ < 1 ? `translateY(${(shiftY / s).toFixed(2)}px) scale(${fitZ.toFixed(4)})` : undefined,
        }}
      >
        <div
          data-fx-role="group"
          style={{
            position: "relative", width: W, height: H, boxSizing: "border-box", borderRadius: 22,
            fontFamily: DC_FONT, color: ink, WebkitFontSmoothing: "antialiased",
            background: bare ? undefined : "linear-gradient(180deg, rgba(22,20,19,.90), rgba(12,11,11,.92))",
            boxShadow: bare ? undefined : "0 30px 80px rgba(0,0,0,.45), inset 0 0 0 1px rgba(255,255,255,.07)",
            filter: bare ? BARE_SHADOW : undefined,
            opacity: +(pin * (1 - pout)).toFixed(4),
            transformOrigin: "50% 50%",
            transform: `translate(${(dir * ((1 - pin) * 60 + pout * 50)).toFixed(2)}px,${shake.toFixed(2)}px) scale(${(0.97 + 0.03 * pin - 0.02 * pout).toFixed(4)})`,
          }}
        >
          {/* 开口竖条:朝向人的那一侧 */}
          <div
            style={{
              position: "absolute", [dir > 0 ? "left" : "right"]: 0, top: yTitle, width: 4, height: titleH,
              borderRadius: dir > 0 ? "0 3px 3px 0" : "3px 0 0 3px", background: accCss,
              transform: `scaleY(${edgeK.toFixed(4)})`,
            }}
          />
          {!bare && (
            <div style={{ position: "absolute", inset: 0, borderRadius: 22, pointerEvents: "none", boxShadow: `inset 0 0 0 2px ${accCss}`, opacity: +flash.toFixed(4) }} />
          )}
          {/* 标题行 */}
          <div style={{ position: "absolute", left: rx, right: rx, top: yTitle, height: titleH, display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 20 }}>
            <div
              data-fx-role="label"
              style={{
                fontSize: kickFit.fs, lineHeight: `${kickLH}px`, letterSpacing: 1, paddingBottom: 8, whiteSpace: "nowrap",
                opacity: +ti.toFixed(4), transform: `translateY(${((1 - ti) * 18).toFixed(2)}px)`,
              }}
            >
              {kickFit.lines.map((l, j) => (
                <div key={j}>{lineOf(l, kickColor, kickWeight, (ch) => (ch.k === 1 && ch.c === "·" ? "0 8px" : undefined))}</div>
              ))}
            </div>
            {tNum && (
              <div
                data-fx-role="reading"
                style={{
                  fontFamily: DC_NUM_FONT, fontSize: numFs, fontWeight: 800, lineHeight: `${numLH}px`, color: accCss,
                  fontVariantNumeric: "tabular-nums", letterSpacing: -2 * (numFs / 76), whiteSpace: "nowrap", textAlign: "right",
                  opacity: +bp.toFixed(4), transform: `scale(${bigScale.toFixed(4)})`, transformOrigin: "50% 50%",
                }}
              >
                {dcCount(tNum, litFrac)}
              </div>
            )}
          </div>
          <div style={{ position: "absolute", left: rx, right: rx, top: yRule, height: 1, background: `rgba(255,255,255,${bare ? 0.3 : 0.12})`, transformOrigin: "0 50%", transform: `scaleX(${ruleK.toFixed(4)})` }} />
          {/* 点阵 */}
          <div style={{ position: "absolute", left: rx, top: yGrid, width: cols * cell, height: gridH }}>{dotEls}</div>
          {/* 红条 */}
          {hasBar && (
            <div style={{ position: "absolute", left: rx, right: rx, top: yBar, height: barH, opacity: +bi.toFixed(4) }}>
              <div style={{ display: "flex", alignItems: "flex-start", transform: `translateX(${((1 - bi) * -24).toFixed(2)}px)` }}>
                <div style={{ flex: "1 1 auto", minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "baseline", whiteSpace: "nowrap" }}>
                    {s1a && (
                      <span data-fx-role="reading" style={{ fontSize: wrongFit.fs, lineHeight: `${wrongLH}px`, fontWeight: 800, color: dcRgba(DC_RED, 1), fontVariantNumeric: "tabular-nums" }}>
                        {wrongFit.lines.length > 1 ? wrongFit.lines.map((l, j) => <div key={j}>{dcCount(l.map((c) => c.c).join(""), wFrac)}</div>) : dcCount(s1a, wFrac)}
                      </span>
                    )}
                    {noteInline && (
                      <span data-fx-role="label" style={{ fontSize: DP.noteFs, color: muteCss, marginLeft: s1a ? 14 : 0, fontWeight: 500 }}>{s1b}</span>
                    )}
                  </div>
                  {!noteInline && s1b && (
                    <div data-fx-role="label" style={{ fontSize: noteFit.fs, lineHeight: `${noteLH}px`, color: muteCss, fontWeight: 500, marginTop: s1a ? 2 : 0, whiteSpace: "nowrap" }}>
                      {noteFit.lines.map((l, j) => <div key={j}>{l.map((c) => c.c).join("")}</div>)}
                    </div>
                  )}
                </div>
                {hasPct && (
                  <span style={{ flex: "none", marginLeft: 12, fontSize: DP.noteFs, lineHeight: `${wrongLH}px`, fontWeight: 700, color: dcRgba(DC_RED, 1), fontVariantNumeric: "tabular-nums" }}>
                    {Math.round(pct * wFrac)}%
                  </span>
                )}
              </div>
              {hasPct && (
                <div style={{ position: "absolute", left: 0, right: 0, top: trackTop, height: 10, borderRadius: 5, background: `rgba(255,255,255,${bare ? 0.2 : 0.09})`, overflow: "hidden" }}>
                  <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(pct * fillP).toFixed(3)}%`, borderRadius: 5, background: "linear-gradient(90deg, #FF5A2E, #FF3D33)", boxShadow: "0 0 14px rgba(255,61,51,.6)" }} />
                </div>
              )}
            </div>
          )}
          {/* 标签行 */}
          {hasRw && (
            <div
              style={{
                position: "absolute", left: rx, right: rx, top: yRw, height: rwH, display: "flex", alignItems: "center",
                opacity: +rwOp.toFixed(4), clipPath: `inset(-10px ${(100 - dcOut(ri) * 100).toFixed(2)}% -10px 0)`,
              }}
            >
              {s2a && (
                <span
                  data-fx-role="label"
                  style={{
                    flex: "none", fontSize: chipFit.fs, lineHeight: `${Math.round(chipFit.fs * 1.3)}px`, fontWeight: 700, color: "#160E07", background: accCss,
                    padding: "5px 14px", borderRadius: 8, whiteSpace: "nowrap", transform: `scale(${chipS.toFixed(4)})`,
                  }}
                >
                  {chipFit.lines.map((l, j) => <div key={j}>{l.map((c) => c.c).join("")}</div>)}
                </span>
              )}
              <span data-fx-role="reading" style={{ fontSize: rwFit.fs, lineHeight: `${rwLH}px`, fontWeight: 600, marginLeft: s2a ? 16 : 0, whiteSpace: "nowrap" }}>
                {rwFit.lines.map((l, j) => (
                  <div key={j}>{lineOf(l, kickColor, (k) => (k === 2 ? 500 : 600), (ch) => (ch.k === 1 && !dcIsWide(ch.c) ? "0 6px" : undefined))}</div>
                ))}
              </span>
            </div>
          )}
          {/* 收尾句 */}
          {hasPunch && (
            <div style={{ position: "absolute", left: rx, right: rx, top: yPunch }}>
              <div
                data-fx-role="reading"
                style={{
                  fontSize: punchFit.fs, lineHeight: `${punchLH}px`, fontWeight: 900, whiteSpace: "nowrap", transformOrigin: "50% 55%",
                  opacity: +pOp.toFixed(4), transform: `scale(${ps.toFixed(4)})`, filter: pBlur ? `blur(${pBlur.toFixed(2)}px)` : undefined,
                }}
              >
                {punchFit.lines.map((l, j) => (
                  <div key={j}>{lineOf(l, (k) => (k === 1 ? accCss : ink))}</div>
                ))}
              </div>
              {rNote && (
                <div data-fx-role="label" data-small-text="rNote" style={{ marginTop: 10, fontSize: pNoteFit.fs, lineHeight: `${Math.round(pNoteFit.fs * 1.35)}px`, color: muteCss, fontWeight: 500, whiteSpace: "nowrap", opacity: +pNoteOp.toFixed(4) }}>
                  {pNoteFit.lines.map((l, j) => <div key={j}>{l.map((c) => c.c).join("")}</div>)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板/新动效·无底板时换成 DotCrowdPlate(逐帧动画版);其余情况原卡原样 */
function DotCrowd(props: EffectProps<DotCrowdParams>) {
  return useEmph() === "plate" ? <DotCrowdPlate {...props} /> : <DotCrowdClassic {...props} />;
}

export const dotCrowdDef: EffectDef<DotCrowdParams> = {
  id: "dot-crowd",
  vTier: "half",
  name: "DotCrowd",
  description: "点阵人群比 · 大数字铺成点阵,红条黄字递进,巨型比率收尾",
  tags: ["扫过点亮", "生长描画"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    title: "总量的名目|10 万+",
    dots: 280,
    sub1: "红条写占比|小注跟在后面|62",
    sub2: "黄字行的名目 · 只有|三五百|个",
    ratio: "100:1|巨型比率 · 一锤收尾",
    times: "0.3|2.5|5|7.5",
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
        { label: "左侧", value: "left" },
        { label: "居中", value: "center" },
        { label: "右侧", value: "right" },
      ],
    },
    { key: "title", label: "标题(名目|大数字)", type: "text" },
    { key: "dots", label: "点阵总点数", type: "range", min: 56, max: 600, step: 1 },
    { key: "sub1", label: "红条行(强调|小注|0-100 比例)", type: "text" },
    { key: "sub2", label: "黄字行(名目|大数字|单位)", type: "text" },
    { key: "ratio", label: "收尾比率(比率|小注),留空 = 不要", type: "text" },
    { key: "times", label: "四段出现秒数:点阵|红条|黄字|比率", type: "text" },
    { key: "accent", label: "强调色(红条/比率)", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: DotCrowd,
};

import { useId } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio, stageSize } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { ACCENT_OPTIONS, ACCENT_SWATCH, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "./accent";

export interface FocusTakeoverParams {
  /** 右侧菜单项,| 分隔(自动编号 01 02 03…) */
  items: string;
  /** 大标题两行「上行|下行」,`*词*` 变黄斜体放大 */
  title: string;
  /** 右下角竖排英文水印 */
  en?: string;
  /** 左侧大编号 */
  num?: string;
  /** 圆窗直径(px) */
  ring?: number;
  /** 圆窗中心相对画布中心的偏移(px) */
  ringX?: number;
  ringY?: number;
  /** 菜单逐项点亮间隔 */
  stepMs?: number;
  /** 强调色(精修版):gold = 原作金黄 */
  accent?: string;
  /** 大编号下方小字(精修版),空 = 不要 */
  numLabel?: string;
  /** 取景装饰(精修版):REC 时码 / FOCUS MODE / LOCKED ON */
  deco?: boolean;
  offsetX?: number;
  offsetY?: number;
}

function renderRich(s: string) {
  return s.split(/(\*[^*]+\*)/).map((p, i) =>
    p.startsWith("*") && p.endsWith("*") ? <em key={i}>{p.slice(1, -1)}</em> : p,
  );
}

/**
 * 黑屏聚焦仪表盘:整个画面压黑,只留一个黄色十字准星圆窗露出人物,
 * 右侧菜单逐项点亮(自动编号),下方砸两行大标题——
 * "接下来讲这几件事"的全屏接管时刻(章节总起/悬念揭晓)。
 * 圆窗是透明的:导出盖在原片上,窗里自然就是你的脸;
 * 预览时拖 ringX/ringY 让圆窗套住自己。独占全屏,不与其他卡同屏。
 */
function FocusTakeoverClassic({ params, playToken }: EffectProps<FocusTakeoverParams>) {
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as any, playToken);
  const { items, title, en, num, ring, ringX, ringY, stepMs } = params;
  const list = items
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5);
  const [t1 = "", t2 = ""] = title.split("|").map((s) => s.trim());
  // 圆窗直径吃缩放(滚轮/缩放滑杆 → --hud-scale);黑幕始终满屏不缩
  const d = `calc(${ring ?? 460}px * var(--hud-scale, 1))`;
  const r = `calc(${(ring ?? 460) / 2}px * var(--hud-scale, 1))`;
  // 位置微调(画布拖拽/滑杆)挪的是圆窗+准星,黑幕始终满屏(不能露边)
  const cx = `calc(50% + ${ringX ?? 0}px + var(--hud-ox, 0px))`;
  const cy = `calc(42% + ${ringY ?? 0}px + var(--hud-oy, 0px))`;
  const step = (stepMs ?? 700) / 1000;

  return (
    <div data-fx-surface="bare" className={`hud fto ${entered ? "is-in" : ""}`} style={offsetVars(params)}>
      {/* 黑幕:圆窗处挖空(透明),盖回原片就露脸 */}
      <div
        className="fto-shade"
        style={{
          WebkitMaskImage: `radial-gradient(circle ${r} at ${cx} ${cy}, transparent 98%, #000 100%)`,
          maskImage: `radial-gradient(circle ${r} at ${cx} ${cy}, transparent 98%, #000 100%)`,
        }}
      />
      {/* 黄色准星圆环 + 十字刻度 */}
      <div className="fto-ring" style={{ left: cx, top: cy, width: d, height: d }}>
        <i className="fto-tick fto-tick--t" />
        <i className="fto-tick fto-tick--b" />
        <i className="fto-tick fto-tick--l" />
        <i className="fto-tick fto-tick--r" />
      </div>
      {/* 右侧菜单:逐项点亮 */}
      <div className="fto-menu">
        {list.map((it, i) => (
          <div data-fx-role="group" className={`fto-item ${elapsed >= 0.6 + i * step ? "is-on" : ""}`} key={i}>
            <span data-fx-role="label" className="fto-item-name">{it}</span>
            <span className="fto-item-no">{String(i + 1).padStart(2, "0")}</span>
            <i />
          </div>
        ))}
      </div>
      {/* 左侧大编号 + 装饰条 */}
      {num && (
        <div className="fto-num">
          {num}
          <i />
          <i />
        </div>
      )}
      {/* 大标题两行 */}
      <div data-fx-role="group" className="fto-title">
        {t1 && <div className="fto-t1">{renderRich(t1)}</div>}
        {t2 && <div className="fto-t2">{renderRich(t2)}</div>}
      </div>
      {en && <div className="fto-en" data-small-text="en">{en}</div>}
      {/* 四角括号 */}
      <i className="fto-cor fto-cor--tl" />
      <i className="fto-cor fto-cor--tr" />
      <i className="fto-cor fto-cor--bl" />
      <i className="fto-cor fto-cor--br" />
    </div>
  );
}

/* ================= 精修版(醒目开时):隔离 Opus「黑屏聚焦」原作逐拍移植 ================= */

// —— 原作的缓动 / 弹簧,原样搬 ——
/** 进度:先比端点,没有结束时间(退场时刻 = Infinity)时不会算出 NaN */
const fkP = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const fkOut = (x: number) => 1 - Math.pow(1 - x, 3);
const fkExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const fkInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const fkBack = (x: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
const fkSpring = (x: number, f: number, d: number) => (x <= 0 ? 0 : 1 - Math.exp(-d * x) * Math.cos(f * x));

/** 强调色 → rgb;gold = 原作金黄 #F5C518 */
function fkAccRgb(accent?: string): [number, number, number] {
  const hex = !accent || accent === "gold" ? "#F5C518" : /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#F5C518";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const fkRgba = (c: [number, number, number], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${+a.toFixed(3)})`;

// —— 排版估算:按字宽(em)断行、缩字号 ——
const FK_CJK = /[⺀-鿿豈-﫿＀-￯　-〿]/;
const FK_CLOSE = /^[,.!?;:、，。！？；：）)」』》”’%]$/;
function fkCharW(c: string) {
  if (/\s/.test(c)) return 0.3;
  if (FK_CJK.test(c)) return 1;
  if (/[A-Z]/.test(c)) return 0.7;
  if (/[0-9]/.test(c)) return 0.6;
  if (/[a-z]/.test(c)) return 0.56;
  return 0.4;
}
interface FkTok { s: string; em: boolean; w: number; sp: boolean }
/** `*词*` 标出强调;返回可断行的小块(英文单词不拆、收尾标点跟前字) */
function fkTokens(src: string, emR: number, ls: number): FkTok[] {
  const out: FkTok[] = [];
  src.split(/(\*[^*]+\*)/).forEach((part) => {
    if (!part) return;
    const em = part.length > 2 && part.startsWith("*") && part.endsWith("*");
    const txt = em ? part.slice(1, -1) : part;
    const k = em ? emR : 1;
    let firstEm = em;
    for (const m of txt.match(/[A-Za-z0-9'’\-_.]+|\s+|./gu) ?? []) {
      const w = Array.from(m).reduce((a, c) => a + (fkCharW(c) + ls) * k, 0) + (firstEm ? 0.12 * k : 0);
      firstEm = false;
      const sp = /^\s+$/.test(m);
      const prev = out[out.length - 1];
      // 强调词前后的空格不要(强调词自带 0.12em 间距)
      if (sp && (em || (prev && prev.em))) continue;
      if (em && prev && prev.sp && !prev.em) out.pop();
      if (prev && !sp && FK_CLOSE.test(m) && prev.em === em) {
        prev.s += m;
        prev.w += w;
      } else out.push({ s: sp ? " " : m, em, w: sp ? 0.3 * k : w, sp });
    }
  });
  return out;
}
const fkLineW = (l: FkTok[]) => {
  let a = 0;
  let b = l.length;
  while (a < b && l[a].sp) a++;
  while (b > a && l[b - 1].sp) b--;
  return l.slice(a, b).reduce((x, t) => x + t.w, 0);
};
function fkWrap(toks: FkTok[], maxW: number): FkTok[][] {
  const lines: FkTok[][] = [[]];
  for (const tk of toks) {
    const cur = lines[lines.length - 1];
    if (cur.length && fkLineW([...cur, tk]) > maxW && !tk.sp) lines.push([tk]);
    else if (!(tk.sp && !cur.length)) cur.push(tk);
  }
  return lines.filter((l) => l.length);
}
/** 两行时找最平衡的断点(两行差不多长) */
function fkTwo(toks: FkTok[], maxW: number): FkTok[][] | null {
  let best: FkTok[][] | null = null;
  let bw = Infinity;
  for (let i = 1; i < toks.length; i++) {
    if (toks[i].sp && i < toks.length - 1) continue;
    const a = toks.slice(0, i);
    const b = toks.slice(i);
    const w = Math.max(fkLineW(a), fkLineW(b));
    if (w <= maxW && w < bw && fkLineW(b) > 0) {
      bw = w;
      best = [a, b];
    }
  }
  return best;
}
/** 太长先换行(最多两行),两行还放不下才缩字号,不小于 fsMin */
function fkFit(src: string, fsMax: number, fsMin: number, width: number, emR = 1, ls = 0) {
  const toks = fkTokens(src, emR, ls);
  const total = fkLineW(toks);
  if (total * fsMax <= width) return { fs: fsMax, lines: [toks] };
  for (let fs = fsMax; fs >= fsMin; fs -= 1) {
    const two = fkTwo(toks, width / fs);
    if (two) return { fs, lines: two };
  }
  return { fs: fsMin, lines: fkWrap(toks, width / fsMin) };
}
/** 一行里按强调与否分段 */
function fkRuns(line: FkTok[]) {
  const runs: { s: string; em: boolean; w: number }[] = [];
  let a = 0;
  let b = line.length;
  while (a < b && line[a].sp) a++;
  while (b > a && line[b - 1].sp) b--;
  for (const tk of line.slice(a, b)) {
    const r = runs[runs.length - 1];
    if (r && r.em === tk.em) {
      r.s += tk.s;
      r.w += tk.w;
    } else runs.push({ s: tk.s, em: tk.em, w: tk.w });
  }
  return runs;
}
const fkStrW = (s: string, ls = 0) => Array.from(s).reduce((a, c) => a + fkCharW(c) + ls, 0);

const FK_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const FK_MONO = '"SF Mono", Menlo, Consolas, monospace';
const FK_NUMF = '"Helvetica Neue", "PingFang SC", sans-serif';
const FK_EMR = 128 / 92; // 强调词比上行大一号(原作 92 → 128)
const FK_CHECK = "M6 15 L13 22 L25 8";

function FocusTakeoverPlate({ params, playToken }: EffectProps<FocusTakeoverParams>) {
  // 无底板:不画全屏黑幕(连同黑幕上的暖光晕、网格),准星/文字保留,文字靠投影托住、次要字调亮
  const bare = usePlateBare();
  const uid = useId().replace(/:/g, "");
  const extra = params as FocusTakeoverParams & { scale?: number; __scale?: number; __start?: number; __end?: number; __t?: number };
  const t0 = useCardElapsed(extra, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,每个动作本身加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const SW = stageSize(ratio).w;
  const SH = vertical ? 1920 : 1080;
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const OUT = DUR - 0.5 / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  const ts = t * spd; // 以卡片起点为卡点的动作用它
  const acc = fkAccRgb(params.accent);
  const deco = params.deco !== false;

  const list = (params.items ?? "").split("|").map((x) => x.trim()).filter(Boolean).slice(0, 5);
  const n = list.length;
  const [t1src = "", t2src = ""] = (params.title ?? "").split("|").map((x) => x.trim());
  const num = (params.num ?? "").trim();
  const numLabel = (params.numLabel ?? "").trim();
  const en = (params.en ?? "").trim();
  const step = Math.max(0.05, (params.stepMs ?? 700) / 1000);
  const LIT = list.map((_, i) => 0.6 + i * step); // 原作 0.6 / 1.3 / 2.0
  // 标题在最后一项点亮后 0.45s 砸下(原作 2.45);有结束时间时至少留 1.2s 停留
  let TT = 0.6 + Math.max(0, n - 1) * step + 0.45;
  if (Number.isFinite(OUT)) TT = Math.max(0.9, Math.min(TT, DUR - 0.5 - 1.2));

  // —— 几何:圆窗(ring/ringX/ringY + 拖动偏移),文字区贴着圆窗排 ——
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1)); // 卡片大小:放大文字块
  const R0 = Math.max(60, (params.ring ?? 460) / 2);
  const q = R0 / 230; // 原作圆窗半径 230,准星/间距按它等比
  const cxD = SW / 2 + (params.ringX ?? 0); // 默认位置(不含拖动)
  const cyD = SH * 0.42 + (params.ringY ?? 0);
  const cx = cxD + ox;
  const cy = cyD + oy;
  const RMAX = Math.hypot(Math.max(cx, SW - cx), Math.max(cy, SH - cy)) + 10; // 光圈张满 = 盖住整屏
  const mX = vertical ? 72 : 150;

  // 版面:宽度只按默认位置/默认大小定(拖动、放大不变窄),出画才收
  let numBox: { x: number; y: number; w: number; origin: string; anchorY: "center" | "bottom"; side: number };
  let menuBox: { x: number; y: number; w: number; origin: string; anchorY: "center" | "top"; maxH: number };
  const titleTopRel = 333 * q;
  // 标题
  const tW0 = vertical ? SW - 96 : SW - 300;
  const tWframe = (2 * Math.max(60, Math.min(cx - 48, SW - 48 - cx))) / s;
  const tW = Math.max(240, Math.min(tW0, tWframe));
  const f1 = fkFit(t1src, 92, 44, tW, FK_EMR, 0.04);
  const f2 = fkFit(t2src, 52, 30, tW - 2 * 98, 1, 0.32);
  const hasEm1 = f1.lines.some((l) => l.some((k) => k.em));
  const lh1 = f1.fs * (hasEm1 ? FK_EMR : 1) * 1.1;
  const t1H = t1src ? f1.lines.length * lh1 : 0;
  const t2H = t2src ? 4 + f2.lines.length * f2.fs * 1.4 : 0;
  const tH = t1H + t2H;
  const titleTopAbs = cy + titleTopRel;
  const tRoom = SH - 24 - titleTopAbs;
  const zT = tH * s > tRoom && tH > 0 ? Math.max(0.35, tRoom / (tH * s)) : 1;
  const titleBottomAbs = titleTopAbs + tH * s * zT;

  if (!vertical) {
    // 圆窗被拖/挪到一侧、菜单那边放不下(<360)而另一边更宽时,编号和菜单左右互换
    const roomR = SW - 48 - (cx + 330 * q);
    const roomL = cx - 330 * q - 48;
    const swap = roomR < 360 * s && roomL > roomR;
    const cxDs = swap ? SW - cxD : cxD; // 镜像后的默认圆心
    const cxs = swap ? SW - cx : cx;
    const nRight = cxs - 380 * q;
    const nW = Math.min(430, cxDs - 380 * q - mX, (nRight - 48) / s);
    const mLeft = cxs + 330 * q;
    const mW = Math.min(520, SW - 110 - (cxDs + 330 * q), (SW - 48 - mLeft) / s);
    numBox = swap
      ? { x: cx + 380 * q, y: cy, w: Math.max(0, nW), origin: "0 50%", anchorY: "center", side: 1 }
      : { x: nRight, y: cy, w: Math.max(0, nW), origin: "100% 50%", anchorY: "center", side: -1 };
    menuBox = swap
      ? { x: cx - 330 * q - Math.max(0, mW), y: cy, w: Math.max(0, mW), origin: "100% 50%", anchorY: "center", maxH: (2 * Math.min(cy - 140, 320 * q)) / s }
      : { x: mLeft, y: cy, w: Math.max(0, mW), origin: "0 50%", anchorY: "center", maxH: (2 * Math.min(cy - 140, 320 * q)) / s };
  } else {
    // 竖版:编号在圆窗上方,菜单排在标题下面
    numBox = { x: mX, y: cy - 330 * q - 20, w: Math.min(SW - 2 * mX, (SW - 48 - mX) / s), origin: "0 100%", anchorY: "bottom", side: 1 };
    const mTop = titleBottomAbs + 36;
    menuBox = { x: mX, y: mTop, w: Math.min(SW - mX - 150, (SW - 48 - mX) / s), origin: "0 0", anchorY: "top", maxH: (SH - 90 - mTop) / s };
  }

  // 大编号:字号按宽(竖版还按高)收
  const numFs0 = num ? Math.min(300, (numBox.w - 4) / Math.max(0.5, fkStrW(num, -0.04))) : 0;
  const numMaxH = vertical ? (numBox.y - 190) / s - 158 : Infinity;
  const numFs = Math.max(44, Math.min(numFs0, numMaxH / 0.82));
  const bw = num ? Math.min(numBox.w, Math.max(160, numFs * fkStrW(num, -0.04) + 8)) : 0;
  const lab2Fs = numLabel ? Math.max(18, Math.min(28, (bw - 4) / Math.max(1, fkStrW(numLabel, 0.08)))) : 0;
  const showNum = !!num && numBox.w >= 100;
  const numDir = numBox.anchorY === "center" && numBox.side > 0 ? 1 : -1; // 从外侧滑入、往外侧退

  // 菜单每项:字先换行再缩
  const txtW = Math.max(80, menuBox.w - 198);
  const itemFits = list.map((it) => fkFit(it, 40, 30, txtW));
  const itemHsFull = itemFits.map((f) => Math.max(96, f.lines.length * f.fs * 1.2 + 30));
  const menuHFull = 48 + itemHsFull.reduce((a, h) => a + h + 14, 0);
  // 放不下时先把每项压扁(行高贴字),还放不下再整体缩
  const compact = menuHFull > menuBox.maxH;
  const itemHs = compact ? itemFits.map((f) => Math.max(64, f.lines.length * f.fs * 1.2 + 20)) : itemHsFull;
  const itemGap = compact ? 8 : 14;
  const menuH = 48 + itemHs.reduce((a, h) => a + h + itemGap, 0);
  const zM = menuH > menuBox.maxH && menuH > 0 ? Math.max(0.55, menuBox.maxH / menuH) : 1;

  // —— 时间轴(原作 renderAt 逐条搬)——
  const exit = fkInOut(fkP(t, OUT, DUR));
  const keep = 1 - fkOut(fkP(t, OUT, OUT + 0.3 / spd));

  // 黑幕:光圈从全屏收拢到圆窗(过冲回弹),退场时再张开
  const xi = fkP(ts, 0, 0.7);
  const irisIn = 1 + 1.8 * Math.pow(xi - 1, 3) + 0.8 * Math.pow(xi - 1, 2);
  let r = RMAX + (R0 - RMAX) * irisIn;
  r = r + (RMAX - r) * fkInOut(fkP(t, OUT, DUR));
  const curtainOp = 0.95 * fkOut(fkP(ts, 0, 0.35)) * (1 - exit);
  const breathe = 0.75 + 0.25 * Math.sin(ts * 2.6);
  const haloOp = breathe * fkP(ts, 0.5, 1.0);

  // 准星:跟着光圈收紧,落定时“咔”一下锁定
  const rs = r / R0;
  const lockA = fkP(ts, 0.25, 0.6);
  const rot = -40 * (1 - fkOut(fkP(ts, 0.2, 0.95))) + ts * 6;
  const retOp = fkOut(lockA) * keep;
  const flash = Math.max(0, 1 - Math.abs(ts - 0.72) / 0.18);
  const cIn = fkBack(fkP(ts, 0.45, 0.8));
  const crossOp = fkP(ts, 0.45, 0.6);
  const sqA = fkOut(fkP(ts, 0.6, 1.0));
  const SQ = 330 - 30 * sqA;
  const tagA = fkOut(fkP(ts, 0.75, 1.0));
  const tagOp = tagA * keep * (ts < 1.2 ? (Math.floor(ts * 14) % 2 ? 1 : 0.35) : 1);

  // 四角括号:从中心外推到边缘
  const cA = fkExpo(fkP(ts, 0.1, 0.7));
  // 顶部 HUD + 时码
  const hA = fkOut(fkP(ts, 0.3, 0.7)) * keep;
  const recDot = Math.floor(ts * 2) % 2 ? 0.25 : 1;
  const fr = Math.floor(t * 30);
  const ss = Math.floor(fr / 30);
  const ff = fr % 30;
  const tc = `REC  00:00:${ss < 10 ? "0" : ""}${ss}:${ff < 10 ? "0" : ""}${ff}`;

  // 大编号
  const nA = fkOut(fkP(ts, 0.35, 0.85));
  const fillW = fkInOut(fkP(ts, 0.7, 1.3));
  const barK = fkExpo(fkP(ts, 0.55, 1.0));
  const bar2K = fkExpo(fkP(ts, 0.7, 1.2));
  const labOp = fkP(ts, 0.5, 0.8);
  const lab2Op = fkP(ts, 0.9, 1.2);
  const lab2Y = 12 * (1 - fkOut(fkP(ts, 0.9, 1.2)));

  // 菜单:先暗着排好,再逐项点亮
  const mA = fkOut(fkP(ts, 0.3, 0.6));
  let cur = -1;
  for (let i = 0; i < n; i++) if (t >= LIT[i]) cur = i;
  // 标题:以 TT 为卡点,tl 是换算成原作时间轴的标题时间(原作 2.45 对应 TT)
  const tl = 2.45 + (t - TT) * spd;

  // 标题砸下
  const s1 = fkP(tl, 2.45, 2.9);
  const sc1 = s1 <= 0 ? 0 : 1 + 0.6 * Math.exp(-7 * s1) * Math.cos(9 * s1) * (1 - s1);
  const big = s1 <= 0 ? 1.8 : sc1 + 0.8 * (1 - fkExpo(s1));
  const t1Op = fkOut(fkP(tl, 2.45, 2.6)) * keep;
  const hit = fkP(tl, 2.6, 2.95);
  const shake = hit > 0 && hit < 1 ? Math.sin(hit * 40) * 10 * (1 - hit) : 0;
  const s2 = fkOut(fkP(tl, 2.95, 3.4));
  const emP = fkSpring(fkP(tl, 2.75, 3.4) * 0.65, 10, 6);
  const emScale = emP <= 0 ? 1.6 : 1.6 - 0.6 * emP;
  const emRot = -4 * (1 - fkP(tl, 2.75, 3.1));
  const dashK = fkExpo(fkP(tl, 3.1, 3.6));
  // 水印
  const wA = fkOut(fkP(ts, 0.8, 1.6));

  // 无底板时次要字调亮
  const dim = (a: number) => (bare ? Math.max(a, 0.88) : a);
  const txtShadow: CSSProperties = bare ? { filter: BARE_SHADOW } : {};
  const enFs = en ? Math.max(18, Math.min(88, (SH - 90 - 200) / Math.max(1, fkStrW(en, 0.18)))) : 0;

  const bgTint = `rgb(${Math.round(8 + acc[0] * 0.06)},${Math.round(8 + acc[1] * 0.06)},${Math.round(9 + acc[2] * 0.03)})`;
  const gridLines: ReactNode[] = [];
  if (!bare) {
    for (let x = 0; x <= SW; x += 80) gridLines.push(<line key={`x${x}`} x1={x} y1={0} x2={x} y2={SH} />);
    for (let y = 0; y <= SH; y += 80) gridLines.push(<line key={`y${y}`} x1={0} y1={y} x2={SW} y2={y} />);
  }
  const accHex = fkRgba(acc, 1);
  const ticks: ReactNode[] = [];
  for (let k = 0; k < 72; k++) {
    if (k % 18 === 0) continue;
    const a = (k * 5 * Math.PI) / 180;
    const r2 = k % 6 === 0 ? 284 : 277;
    ticks.push(<line key={k} x1={270 * Math.cos(a)} y1={270 * Math.sin(a)} x2={r2 * Math.cos(a)} y2={r2 * Math.sin(a)} />);
  }
  const arcs = [0, 1, 2, 3].map((i) => {
    const a0 = ((i * 90 + 18) * Math.PI) / 180;
    const a1 = ((i * 90 + 72) * Math.PI) / 180;
    return <path key={i} d={`M${250 * Math.cos(a0)} ${250 * Math.sin(a0)} A250 250 0 0 1 ${250 * Math.cos(a1)} ${250 * Math.sin(a1)}`} />;
  });
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const o = 80 * (1 - cIn);
  const CM = 60;
  const CL = 70;
  const corners = [[CM, CM, 1, 1], [SW - CM, CM, -1, 1], [CM, SH - CM, 1, -1], [SW - CM, SH - CM, -1, -1]];

  const blockBase: CSSProperties = { position: "absolute", fontFamily: FK_FONT, color: "#fff", whiteSpace: "nowrap" };
  const numBlockH = 31 + 26 + numFs * 0.82 + 22 + 8 + 10 + 2 + (numLabel ? 20 + lab2Fs * 1.4 : 0);
  const mono: CSSProperties = { fontFamily: FK_MONO, letterSpacing: "0.12em" };

  return (
    <div
      data-fx-surface="bare"
      className="hud is-in"
      // opacity:1 盖掉编辑台末尾通用淡出,退场完全由照搬的光圈张开负责
      style={{ ...offsetVars(params), position: "absolute", inset: 0, opacity: 1, pointerEvents: "none", overflow: "hidden" }}
    >
      <svg width={SW} height={SH} viewBox={`0 0 ${SW} ${SH}`} style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", overflow: "visible" }}>
        <defs>
          <mask id={`fkh${uid}`} maskUnits="userSpaceOnUse" x={0} y={0} width={SW} height={SH}>
            <rect x={0} y={0} width={SW} height={SH} fill="#fff" />
            <circle cx={cx} cy={cy} r={r} fill="#000" />
          </mask>
          <radialGradient id={`fkd${uid}`} cx={cx} cy={cy} r={1150 * (SW / 1920 + SH / 1080) / 2} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={bgTint} />
            <stop offset=".45" stopColor="#0c0c0d" />
            <stop offset="1" stopColor="#050506" />
          </radialGradient>
          <radialGradient id={`fkg${uid}`} cx={cx} cy={cy} r={420 * q} gradientUnits="userSpaceOnUse">
            <stop offset=".5" stopColor={accHex} stopOpacity=".22" />
            <stop offset="1" stopColor={accHex} stopOpacity="0" />
          </radialGradient>
        </defs>
        {!bare && (
          <g mask={`url(#fkh${uid})`} opacity={curtainOp}>
            <rect width={SW} height={SH} fill={`url(#fkd${uid})`} />
            <circle cx={cx} cy={cy} r={420 * q} fill={`url(#fkg${uid})`} opacity={haloOp} />
            <g stroke="rgba(255,255,255,.045)" strokeWidth={1}>{gridLines}</g>
          </g>
        )}
        {/* 四角取景括号 */}
        <g fill="none" stroke="rgba(255,255,255,.7)" strokeWidth={3} style={txtShadow}>
          {corners.map((c, i) => (
            <path
              key={i}
              d={`M${c[0]} ${c[1] + c[3] * CL} L${c[0]} ${c[1]} L${c[0] + c[2] * CL} ${c[1]}`}
              transform={`translate(${(SW / 2 - c[0]) * (1 - cA) * 0.18} ${(SH / 2 - c[1]) * (1 - cA) * 0.18})`}
              opacity={cA * keep}
            />
          ))}
        </g>
        {/* 准星圆环 */}
        <g transform={`translate(${cx} ${cy}) scale(${(rs * q).toFixed(4)})`} opacity={retOp} style={txtShadow}>
          <circle r={236} fill="none" stroke={accHex} strokeWidth={5 + 6 * flash} />
          <circle r={262} fill="none" stroke={accHex} strokeWidth={1.5} strokeOpacity={0.55} strokeDasharray="2 10" transform={`rotate(${(t * 10).toFixed(3)})`} />
          <g fill="none" stroke={accHex} strokeWidth={3} strokeLinecap="round" transform={`rotate(${rot.toFixed(3)})`}>{arcs}</g>
          <g stroke={accHex} strokeWidth={5} strokeLinecap="square">
            {DIRS.map((d, i) => (
              <line key={i} x1={d[0] * (226 + o)} y1={d[1] * (226 + o)} x2={d[0] * (300 + o)} y2={d[1] * (300 + o)} opacity={crossOp} />
            ))}
            <g stroke={accHex} strokeWidth={2} strokeOpacity={0.7} transform={`rotate(${(-t * 4).toFixed(3)})`}>{ticks}</g>
          </g>
          <g fill="none" stroke="#fff" strokeWidth={2.5} strokeOpacity={0.85}>
            {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => {
              const x = a * SQ;
              const y = b * SQ;
              return <path key={i} d={`M${x} ${y - b * 46} L${x} ${y} L${x - a * 46} ${y}`} opacity={sqA} />;
            })}
          </g>
        </g>
        {deco && (
          <g transform={`translate(${cx + 120 * q + 20 * (1 - tagA)} ${cy - 259 * q})`} opacity={tagOp}>
            <rect x={0} y={0} width={150} height={30} fill={accHex} />
            <text x={75} y={21} textAnchor="middle" fontSize={16} fontWeight={700} fill="#111" fontFamily="SF Mono,Menlo,monospace" letterSpacing={3}>
              LOCKED ON
            </text>
          </g>
        )}
      </svg>

      {deco && (
        <>
          <div style={{ ...blockBase, ...mono, ...txtShadow, left: mX, top: 120, fontSize: 18, color: `rgba(255,255,255,${dim(0.55)})`, opacity: hA }}>
            <span style={{ display: "inline-block", width: 12, height: 12, borderRadius: "50%", background: "#ff3b30", marginRight: 12, verticalAlign: -1, opacity: recDot }} />
            {num ? `FOCUS MODE · CH.${num}` : "FOCUS MODE"}
          </div>
          <div style={{ ...blockBase, ...mono, ...txtShadow, right: mX, top: 120, fontSize: 18, color: `rgba(255,255,255,${dim(0.55)})`, opacity: hA, whiteSpace: "pre" }}>{tc}</div>
        </>
      )}

      {/* 大编号 + 装饰条 */}
      {showNum && (
        <div
          style={{
            ...blockBase,
            ...txtShadow,
            left: numBox.side < 0 ? numBox.x - bw : numBox.x,
            top: numBox.anchorY === "center" ? numBox.y - numBlockH / 2 : numBox.y - numBlockH,
            width: bw,
            transformOrigin: numBox.origin,
            transform: `translateX(${(numDir * (60 * (1 - nA) + 40 * exit)).toFixed(2)}px) scale(${s})`,
            opacity: nA * keep,
          }}
        >
          <div style={{ ...mono, fontSize: 22, color: `rgba(255,255,255,${dim(0.62)})`, opacity: labOp, lineHeight: 1.4 }}>CHAPTER</div>
          <div
            style={{
              position: "relative", marginTop: 26, fontSize: numFs, fontWeight: 800, lineHeight: 0.82, letterSpacing: "-0.04em",
              fontFamily: FK_NUMF, color: "transparent", WebkitTextStroke: `3px ${accHex}`,
            }}
          >
            {num}
            <span style={{ position: "absolute", left: 0, top: 0, color: accHex, WebkitTextStroke: 0, overflow: "hidden", whiteSpace: "nowrap", width: `${(fillW * 100).toFixed(2)}%` }}>{num}</span>
          </div>
          <div style={{ height: 8, background: accHex, marginTop: 22, transformOrigin: "left center", transform: `scaleX(${barK})` }} />
          <div style={{ height: 2, background: `rgba(255,255,255,${bare ? 0.6 : 0.35})`, marginTop: 10, transformOrigin: "left center", transform: `scaleX(${bar2K})` }} />
          {numLabel && (
            <div style={{ fontSize: lab2Fs, fontWeight: 600, marginTop: 20, letterSpacing: "0.08em", lineHeight: 1.4, opacity: lab2Op, transform: `translateY(${lab2Y.toFixed(2)}px)` }}>
              {numLabel}
            </div>
          )}
        </div>
      )}

      {/* 菜单:逐项点亮 */}
      {n > 0 && menuBox.w > 0 && (
        <div
          style={{
            ...blockBase,
            left: menuBox.x,
            top: menuBox.anchorY === "center" ? menuBox.y - menuH / 2 : menuBox.y,
            width: menuBox.w,
            transformOrigin: menuBox.origin,
            transform: `translateX(${(menuBox.x < cx ? -40 * exit : 40 * exit).toFixed(2)}px) scale(${(s * zM).toFixed(4)})`,
            opacity: keep,
          }}
        >
          <div style={{ ...mono, ...txtShadow, fontSize: 20, lineHeight: 1.3, color: `rgba(255,255,255,${dim(0.55)})`, marginBottom: 22, opacity: mA }}>
            {`TO-DO / ${n} ${n === 1 ? "STEP" : "STEPS"}`}
          </div>
          {list.map((_, i) => {
            const appear = fkOut(fkP(ts, 0.3 + i * 0.08, 0.65 + i * 0.08));
            const lit = fkP(t, LIT[i], LIT[i] + 0.28 / spd);
            const litE = fkOut(lit);
            const pop = Math.max(0, 1 - Math.abs((t - LIT[i]) * spd - 0.12) / 0.2);
            const active = i === cur && tl < 2.9;
            const base = 0.28 + 0.72 * litE;
            const bgA = litE * (active ? 1 : 0.45);
            const ok = 32 * (1 - fkOut(fkP(t, LIT[i] + 0.15 / spd, LIT[i] + 0.45 / spd)));
            const fit = itemFits[i];
            return (
              <div
                key={i}
                style={{
                  position: "relative", height: itemHs[i], display: "flex", alignItems: "center", paddingLeft: 34, marginBottom: itemGap,
                  opacity: appear, transform: `translateX(${(50 * (1 - appear) - 14 * pop).toFixed(2)}px)`,
                }}
              >
                {/* 点亮底:强调色渐变是内容(当前项),无底板也保留 */}
                <div style={{ position: "absolute", inset: 0, background: `linear-gradient(90deg, ${fkRgba(acc, 0.22)}, ${fkRgba(acc, 0)} 85%)`, transformOrigin: "left center", opacity: bgA, transform: `scaleX(${fkExpo(lit)})` }} />
                <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, background: accHex, transformOrigin: "center top", transform: `scaleY(${fkExpo(lit)})`, opacity: litE > 0 ? 1 : 0 }} />
                <span style={{ ...mono, ...txtShadow, position: "relative", fontSize: 24, width: 66, flex: "none", color: litE > 0.01 ? fkRgba(acc, 0.35 + 0.65 * litE) : `rgba(255,255,255,${bare ? 0.5 : 0.28})` }}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span style={{ ...txtShadow, position: "relative", fontSize: fit.fs, fontWeight: 700, lineHeight: 1.2, color: `rgba(255,255,255,${(bare ? Math.max(base, 0.5) : base).toFixed(3)})` }}>
                  {fit.lines.map((l, j) => (
                    <div key={j}>{fkRuns(l).map((rn) => rn.s).join("")}</div>
                  ))}
                </span>
                <svg viewBox="0 0 30 30" style={{ position: "absolute", right: 56, top: "50%", width: 30, height: 30, marginTop: -15 }}>
                  <path d={FK_CHECK} fill="none" stroke={accHex} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={32} strokeDashoffset={ok} />
                </svg>
              </div>
            );
          })}
        </div>
      )}

      {/* 下方大标题:砸下来 */}
      {(t1src || t2src) && (
        <div
          style={{
            ...blockBase, ...txtShadow, left: cx - tW / 2, width: tW, top: titleTopAbs, textAlign: "center",
            transformOrigin: "50% 0", transform: `translate(${shake.toFixed(2)}px, ${(40 * exit).toFixed(2)}px) scale(${(s * zT).toFixed(4)})`,
          }}
        >
          {t1src && (
            <div style={{ display: "inline-block", fontSize: f1.fs, fontWeight: 800, letterSpacing: "0.04em", lineHeight: 1.1, opacity: t1Op, transform: `scale(${big.toFixed(4)})` }}>
              {f1.lines.map((l, j) => {
                const runs = fkRuns(l);
                return (
                  <div key={j}>
                    {runs.map((rn, k) =>
                      rn.em ? (
                        <span
                          key={k}
                          style={{
                            position: "relative", display: "inline-block", color: accHex, fontSize: f1.fs * FK_EMR, marginLeft: k > 0 ? "0.12em" : 0,
                            // 强调词以左下角为基准放大;后面还有字时按放大量往右让位,砸下时不盖住后面的字
                            marginRight: k < runs.length - 1 ? `calc(0.12em + ${(rn.w * f1.fs * (emScale - 1) * 0.9).toFixed(2)}px)` : 0,
                            transformOrigin: "10% 85%", transform: `scale(${emScale.toFixed(4)}) rotate(${emRot.toFixed(2)}deg)`,
                          }}
                        >
                          {rn.s}
                          <span style={{ position: "absolute", left: "4%", right: "4%", bottom: 6, height: 12, background: accHex, opacity: 0.28 }} />
                        </span>
                      ) : (
                        <span key={k}>{rn.s}</span>
                      ),
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {t2src && (
            <div style={{ marginTop: 4 }}>
              <div style={{ display: "inline-block", fontSize: f2.fs, fontWeight: 600, lineHeight: 1.4, letterSpacing: `${(0.32 + 0.4 * (1 - s2)).toFixed(3)}em`, color: "rgba(255,255,255,.88)", opacity: s2 * keep }}>
                {f2.lines.map((l, j) => (
                  <div key={j}>
                    {j === 0 && <span style={{ display: "inline-block", width: 70, height: 3, background: accHex, verticalAlign: "middle", marginRight: 28, transform: `scaleX(${dashK})` }} />}
                    {fkRuns(l).map((rn, k) => (
                      <span key={k} style={rn.em ? { color: accHex } : undefined}>{rn.s}</span>
                    ))}
                    {j === f2.lines.length - 1 && <span style={{ display: "inline-block", width: 70, height: 3, background: accHex, verticalAlign: "middle", transform: `scaleX(${dashK})` }} />}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 竖排水印 */}
      {en && (
        <div
          data-small-text="en"
          style={{
            ...blockBase, right: 52, bottom: 90, writingMode: "vertical-rl", fontSize: enFs, fontWeight: 800, letterSpacing: "0.18em",
            fontFamily: '"Helvetica Neue", sans-serif', color: "transparent", WebkitTextStroke: `1.5px rgba(255,255,255,${bare ? 0.4 : 0.22})`,
            opacity: wA * keep, transform: `translateY(${(60 * (1 - wA)).toFixed(2)}px)`,
          }}
        >
          {en}
        </div>
      )}
    </div>
  );
}

function FocusTakeover(props: EffectProps<FocusTakeoverParams>) {
  return useEmph() === "plate" ? <FocusTakeoverPlate {...props} /> : <FocusTakeoverClassic {...props} />;
}

export const focusTakeoverDef: EffectDef<FocusTakeoverParams> = {
  id: "focus-takeover",
  name: "FocusTakeover",
  description: "黑屏聚焦仪表盘 · 全屏压黑只留准星圆窗,菜单逐项点亮",
  tags: ["玻璃虚化", "取景重构", "逐条落位"],
  selfPosition: true,
  defaults: {
    items: "菜单一|菜单二|菜单三",
    title: "大标题在这 *变黄词*|第二行小一号",
    en: "EDIT",
    num: "01",
    ring: 460,
    ringX: 0,
    ringY: 0,
    stepMs: 700,
    accent: "blue",
    numLabel: "本期路线",
    deco: true,
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "items", label: "右侧菜单(| 分隔,自动编号)", type: "text" },
    { key: "title", label: "大标题(上行|下行,*词* 变黄)", type: "text" },
    { key: "num", label: "左侧大编号(空 = 不要)", type: "text" },
    { key: "en", label: "右下竖排英文(空 = 不要)", type: "text" },
    { key: "ring", label: "圆窗直径", type: "range", min: 260, max: 760, step: 10, unit: "px" },
    { key: "ringX", label: "圆窗左右(套住自己的脸)", type: "range", min: -600, max: 600, step: 5, unit: "px" },
    { key: "ringY", label: "圆窗上下", type: "range", min: -300, max: 300, step: 5, unit: "px" },
    { key: "stepMs", label: "菜单逐项间隔(卡点用)", type: "range", min: 200, max: 3000, step: 50, unit: "ms" },
    { key: "accent", label: "强调色(精修版)", type: "select", options: [{ label: "原作金黄", value: "gold" }, ...ACCENT_OPTIONS] },
    { key: "numLabel", label: "编号下方小字(精修版,空 = 不要)", type: "text" },
    { key: "deco", label: "取景装饰 REC/时码/LOCKED ON(精修版)", type: "toggle" },
    ...OFFSET_CONTROLS,
  ],
  Component: FocusTakeover,
};

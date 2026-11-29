import type { EffectDef, EffectProps } from "../types";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import { ACCENT_OPTIONS, ACCENT_SWATCH, ACCENT_VAR, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, THEME_OPTIONS, REFLOW_CONTROL, lockFit } from "./accent";
import { clamp01, easeOut, secList, spring } from "./libraryKinetic";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";

export interface TaskRouterParams {
  theme: "dark" | "light";
  position: "center" | "left";
  /** 顶上任务口的一句 */
  title: string;
  /** 快判断的小任务(| 分隔,循环着一串飞进左边) */
  quick: string;
  /** 生成类的大任务(| 分隔,一张张慢慢飘进右边) */
  gen: string;
  aName: string;
  aSub: string;
  aIcon: string;
  bName: string;
  bSub: string;
  bIcon: string;
  /** 新动效:左格计数上面的小字(空=只显示数字) */
  aTag?: string;
  /** 新动效:右格计数上面的小字(空=只显示数字) */
  bTag?: string;
  /** 新动效:右格每块的进度字「进行中|完成」(空=不显示) */
  bProgress?: string;
  /** 卡点(相对本卡 start,秒):小任务开飞|左格亮起|大任务 1|大任务 2|…|右格亮起(最后一个) */
  times: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  __start?: number;
}

/** 画布内坐标:任务口在上中,两个格子在下左/下右 */
const W = 940;
const SRC = { x: W / 2, y: 110 };
const BIN_Y = 470;
const BIN_A = { x: 235, y: BIN_Y };
const BIN_B = { x: W - 235, y: BIN_Y };
/** 小任务:每 0.2s 发一张,0.45s 飞到 */
const QUICK_GAP = 0.2;
const QUICK_FLY = 0.45;
/** 大任务:1.6s 慢慢飘过去 */
const GEN_FLY = 1.6;

/** 抛物线:从任务口出发,弧顶抬高 h,落进格子 */
function arc(from: { x: number; y: number }, to: { x: number; y: number }, k: number, h: number) {
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k - Math.sin(Math.PI * k) * h };
}

/**
 * 任务分流:顶上一个任务口,快判断的小任务一串串嗖嗖飞进左格(主角),
 * 生成类的大任务一张张慢慢飘进右格(大模型)。两个格子念到时亮起,左格计数一路跳。
 * 全部按时间轴逐帧算,预览和导出同一时间点画面一致。
 */
function TaskRouterClassic({ params, playToken }: EffectProps<TaskRouterParams>) {
  const { position, title, quick, gen, aName, aSub, aIcon, bName, bSub, bIcon, accent } = params;
  const t = useCardElapsed(params, playToken);
  const quickList = quick.split("|").map((s) => s.trim()).filter(Boolean);
  const genList = gen.split("|").map((s) => s.trim()).filter(Boolean);
  const ts = secList(params.times);
  const quickAt = ts[0] ?? 0.5;
  const aAt = ts[1] ?? quickAt + 1.5;
  const genAts = genList.map((_, i) => ts[2 + i] ?? aAt + 1.5 + i);
  const bAt = ts[2 + genList.length] ?? (genAts[genAts.length - 1] ?? aAt) + 2;
  // 小任务一直发到第一张大任务出现为止
  const quickStop = genAts[0] ?? Infinity;

  const quickN = t < quickAt ? 0 : Math.floor((Math.min(t, quickStop) - quickAt) / QUICK_GAP) + 1;
  const landed = t < quickAt ? 0 : Math.max(0, Math.floor((Math.min(t, quickStop + QUICK_FLY) - quickAt - QUICK_FLY) / QUICK_GAP) + 1);
  const genLanded = genAts.filter((g) => t >= g + GEN_FLY).length;

  return (
    <div
      data-fx-role="group"
      className={`hud trt hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="trt-stage" style={{ width: W, opacity: clamp01(t / 0.2) }}>
        {/* 任务口 */}
        <div className="trt-src" style={{ left: SRC.x, top: SRC.y }}>
          <VecIcon name="layers" size={40} />
          <span data-fx-role="label">{title}</span>
        </div>

        {/* 两个格子 */}
        {[
          { lit: t - aAt, pos: BIN_A, name: aName, sub: aSub, icon: aIcon, cls: "is-a", badge: landed > 0 ? `×${landed}` : "" },
          { lit: t - bAt, pos: BIN_B, name: bName, sub: bSub, icon: bIcon, cls: "is-b", badge: genLanded > 0 ? `×${genLanded}` : "" },
        ].map((b) => (
          <div
            key={b.cls}
            className={`trt-bin ${b.cls} ${b.lit >= 0 ? "is-lit" : ""}`}
            // 念到时弹一下
            style={{ left: b.pos.x, top: b.pos.y, transform: `translate(-50%, 0) scale(${(b.lit >= 0 && b.lit < 0.5 ? 1 + 0.1 * Math.sin((b.lit / 0.5) * Math.PI) : 1).toFixed(3)})` }}
          >
            <span className="trt-binic"><VecIcon name={b.icon} size={56} /></span>
            <span data-fx-role="label" className="trt-binname">{b.name}</span>
            <span data-fx-role="label" className="trt-binsub" style={{ opacity: clamp01(b.lit / 0.3) }}>{b.sub}</span>
            {b.badge && <b className="trt-badge">{b.badge}</b>}
          </div>
        ))}

        {/* 快判断小任务:一串串嗖嗖飞进左格 */}
        {Array.from({ length: quickN }, (_, i) => {
          const k = (t - (quickAt + i * QUICK_GAP)) / QUICK_FLY;
          if (k >= 1 || k < 0) return null;
          const e = easeOut(k);
          const p = arc(SRC, { x: BIN_A.x, y: BIN_A.y + 40 }, e, 70);
          return (
            <span
              key={`q${i}`}
              className="trt-chip is-quick"
              style={{ left: p.x, top: p.y, opacity: k > 0.85 ? (1 - k) / 0.15 : 1, transform: `translate(-50%, -50%) scale(${(1 - 0.35 * e).toFixed(3)})` }}
            >
              {quickList[i % quickList.length]}
            </span>
          );
        })}

        {/* 生成类大任务:一张张慢慢飘进右格,边飘边冒「…」 */}
        {genList.map((label, i) => {
          const k = (t - genAts[i]) / GEN_FLY;
          if (k < 0 || k >= 1) return null;
          // 前 1/4 在任务口弹出来停一下,后 3/4 慢慢飘过去
          const e = clamp01((k - 0.25) / 0.75);
          const p = arc({ x: SRC.x, y: SRC.y + 90 }, { x: BIN_B.x, y: BIN_B.y + 40 }, easeOut(e), 60);
          const pop = spring(k * GEN_FLY, 12, 16);
          const dots = ".".repeat(1 + (Math.floor(k * GEN_FLY * 5) % 3));
          return (
            <span
              key={`g${i}`}
              className="trt-chip is-gen"
              style={{ left: p.x, top: p.y, opacity: k > 0.88 ? (1 - k) / 0.12 : 1, transform: `translate(-50%, -50%) scale(${(pop * (1 - 0.3 * e)).toFixed(3)})` }}
            >
              <VecIcon name="pen" size={30} />
              {label}
              <i className="trt-dots">{dots}</i>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/* ── 垫底板版「任务分流」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   标题胶囊回弹落下 → 两个格子从两侧滑进 → 发射点呼吸;小任务每 0.4s 一条横甩进左格,新的压最上面、
   旧的往下挤、超过 4 条淡出,计数一路跳,左格图标每接一单闪一下;大任务抬起再沉下的弧线慢慢落进右格,
   落地格子往下一沉,进度条 + 进度字(bProgress,默认「生成中…」→「✓ 完成」);两格依次点亮(橙边 + 外发光 + 一圈散开的光环),
   右格亮时左格退到 40%;最后 0.5s 两格往两侧退、标题上走一起淡出。
   居中:标题在头顶、两格分在脸两侧(竖版并排挂在顶部);左列:标题 + 两格竖着摞在左侧。
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css */
const RT = {
  CW: 540, // 参考作品格子宽
  CH: 400, // 格子最小高
  GAP: 0.4, FLY: 0.34, // 左:每 0.4s 一条,飞 0.34s
  R_FLY: 0.95, R_FILL: 1.9, // 右:飞 0.95s,生成 1.9s
  OUTLEN: 0.5,
  TITLE_TOP: 40,
};
const R_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const R_MARGIN = 48; // 离画面边至少留的边
const R_FACE_HALF = 260; // 横版人脸约 720–1200:两格内侧边离中线至少 260(左格右缘 ≤ 700)
const R_FACE_X = 700; // 左列卡右缘不越过人脸线

const rClamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const rLerp = (a: number, b: number, p: number) => a + (b - a) * p;
const rProg = (t: number, t0: number, d: number) => rClamp((t - t0) / d);
const rEaseOut = (p: number) => 1 - Math.pow(1 - p, 3);
const rEaseInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const rEaseBack = (p: number) => {
  const c = 1.6;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};
const rSmooth = (p: number) => {
  const q = rClamp(p);
  return q * q * (3 - 2 * q);
};
const rBez = (a: number, c: number, b: number, p: number) => (1 - p) * (1 - p) * a + 2 * (1 - p) * p * c + p * p * b;
/** 衰减振动:t0 之后的一下「震」 */
const rThud = (t: number, t0: number, freq: number, decay: number) => (t < t0 ? 0 : Math.sin((t - t0) * freq) * Math.exp(-(t - t0) * decay));
const rFlash = (t: number, t0: number, decay: number) => (t < t0 ? 0 : Math.exp(-(t - t0) * decay));

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限 ── */
const rIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const rIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 估算字宽(em):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,其余 0.4 */
const rEm = (c: string) => (rIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const rW = (s: string, fs: number, ls = 0) => Array.from(s).reduce((w, c) => w + rEm(c) * fs + ls, 0);
function rSplit2(s: string): [string, string] | null {
  const cs = Array.from(s);
  const w = cs.map(rEm);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    if (rIsWord(a) && rIsWord(b)) continue;
    if (/[，。、！？：；,.!?:;）)」』》·…]/.test(b)) continue;
    const cost = Math.max(acc, total - acc) * (a === " " || b === " " ? 0.97 : 1);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  return best ? [cs.slice(0, best.at).join("").trim(), cs.slice(best.at).join("").trim()] : null;
}
function rGreedy(s: string, fs: number, ls: number, maxW: number) {
  const lines: string[] = [];
  let cur = "";
  const cs = Array.from(s);
  cs.forEach((c, i) => {
    if (cur && rW(cur + c, fs, ls) > maxW && !(rIsWord(cs[i - 1] ?? "") && rIsWord(c) && rW(cur, fs, ls) < maxW * 0.5)) {
      lines.push(cur.trim());
      cur = c === " " ? "" : c;
    } else cur += c;
  });
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}
type RFit = { fs: number; lines: string[] };
/** 单行原字号 → 单行缩到 oneMin → 两行(从原字号往下缩到 min) → min 字号多行兜底 */
function rFit(s: string, maxW: number, base: number, oneMin: number, min: number, ls = 0): RFit {
  if (!s) return { fs: base, lines: [] };
  for (let fs = base; fs >= oneMin; fs--) if (rW(s, fs, ls) <= maxW) return { fs, lines: [s] };
  const two = rSplit2(s);
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(rW(two[0], fs, ls), rW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: rGreedy(s, min, ls, maxW) };
}

/** 强调色 → rgb(插值用) */
function rAccRgb(accent: string): [number, number, number] {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#FF7A1A";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** 图标:矢量图标库里有的名字画线稿;不认识的短内容(emoji、一两个字)原样显示;其余不显示 */
function RIcon({ name, color, size }: { name: string; color: string; size: number }) {
  const n = name?.trim() ?? "";
  if (hasVecIcon(n))
    return (
      <span style={{ display: "flex", color }}>
        <VecIcon name={n} size={size} />
      </span>
    );
  if (!n || Array.from(n).length > 2) return null;
  return <span style={{ fontSize: Math.round(size * 0.78), lineHeight: 1, fontWeight: 800, color }}>{n}</span>;
}

const rLines = (f: RFit, lh: number) => f.lines.map((l, i) => <div key={i} style={{ height: lh, whiteSpace: "nowrap" }}>{l}</div>);

/** 一个格子的排版(名字 / 小注 / 计数位),高度随内容长 */
function rHead(name: string, sub: string, cw: number) {
  const textW = cw - 56 - 68 - 18 - 96; // 左右边 28·2、图标 68、间距 18、右侧计数位
  const nm = rFit(name, textW, 42, 34, 30, 1);
  const sb = rFit(sub, textW, 22, 18, 18, 1);
  const nmLH = Math.round(nm.fs * 1.1);
  const sbLH = Math.round(sb.fs * 1.36);
  const headH = Math.max(72, nm.lines.length * nmLH + 2 + sb.lines.length * sbLH);
  return { nm, sb, nmLH, sbLH, headH, divY: 26 + headH + 22, listY: 26 + headH + 42 };
}

type RLayout = {
  RW: number; RH: number; // 根盒子尺寸(居中 = 整个画面;左列 = 内容外框)
  TX: number; TY: number; titleAlign: "center" | "left";
  A: { x: number; y: number; w: number; h: number };
  B: { x: number; y: number; w: number; h: number };
  outA: number; outB: number; // 退场时两格往哪边退
  zoom: number; zoomOx: number; zoomOy: number; // 内容超出安全带时整体缩小(极少发生)
  shiftX: number; shiftY: number; // 拖到画外时往回挪
};

function TaskRouterPlate({ params, playToken }: EffectProps<TaskRouterParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉格子深色卡身/中性描边/投影、标题深色胶囊;点亮橙边、光环、任务条、进度条保留
  const { position, title, quick, gen, aName, aSub, aIcon, bName, bSub, bIcon, accent } = params;
  const extra = params as TaskRouterParams & { __end?: number; scale?: number; __scale?: number; vTier?: string };
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点(times)和发任务的间隔(GAP)不动,飞行/落地/生成/点亮/收场等动作本身按它加快
  const FLY = RT.FLY / spd, R_FLY = RT.R_FLY / spd, R_FILL = RT.R_FILL / spd, OUTLEN = RT.OUTLEN / spd;
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (params.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const OUT = DUR - OUTLEN;
  const t = Math.max(0, Math.min(DUR, tRaw));
  const tl = t * spd; // 进场动作的卡内时间(无卡点,以卡片起点为锚)
  const Th = (t0: number, f: number, d: number) => rThud(t, t0, f * spd, d * spd);
  const Fl = (t0: number, d: number) => rFlash(t, t0, d * spd);
  const acc = rAccRgb(accent);
  const accA = (a: number) => `rgba(${acc[0]},${acc[1]},${acc[2]},${a})`;
  const mixWA = (k: number) => `rgb(${[0, 1, 2].map((i) => Math.round(rLerp(255, acc[i], k))).join(",")})`;

  // ── 时间表(参考作品写死的秒数换成 times 参数) ──
  const quickList = quick.split("|").map((s) => s.trim()).filter(Boolean);
  const genList = gen.split("|").map((s) => s.trim()).filter(Boolean);
  const ts = secList(params.times);
  const quickAt = ts[0] ?? 0.5;
  const HL_L = ts[1] ?? quickAt + 1.5;
  const genAts = genList.map((_, i) => ts[2 + i] ?? HL_L + 1.5 + i);
  const HL_R = ts[2 + genList.length] ?? (genAts[genAts.length - 1] ?? HL_L) + 2;
  // 左:一直连发到收场前;没有结束时间就一直发
  const maxN = !quickList.length ? 0 : fin ? Math.max(0, Math.floor((OUT - 0.05 - FLY - quickAt) / RT.GAP) + 1) : Infinity;
  const launched = t < quickAt ? 0 : Math.min(maxN, Math.floor((t - quickAt) / RT.GAP) + 1);
  const qT0 = (i: number) => quickAt + i * RT.GAP;

  // ── 排版 ──
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const stack = position === "left" && !vertical; // 横版左列:两格竖着摞
  // 躲脸只按默认位置、默认大小(offset=0、scale=1)算:用户拉大就真的变大,拖开也不变窄;
  // 出画按真实 scale / offset 算。居中两格:拉大后先把中间的空(原来让脸的)收窄,格子保持原宽,收到底才收格宽
  const inner = vertical ? 12 : Math.max(24, Math.min(Math.max(324, R_FACE_HALF), (SW / 2 - R_MARGIN) / s - RT.CW));
  let CW: number;
  if (stack) {
    // 左锚点 x=120,缩放原点在左边
    // 锁住版式(默认):格宽按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
    CW = Math.min(R_FACE_X - 120, (SW - R_MARGIN - 120 - (params.reflowOnDrag ? ox : 0)) / s) * 0.96;
  } else {
    CW = (SW / 2 - R_MARGIN) / s - inner;
  }
  CW = Math.round(Math.max(300, Math.min(RT.CW, CW)));
  const HA = rHead(aName, aSub, CW);
  const HB = rHead(bName, bSub, CW);
  const listY = Math.max(HA.listY, HB.listY);
  // 左:小任务条
  const chipMax = CW - 56 - 42 - 8;
  const chipFit = (label: string) => rFit(label, chipMax, 25, 24, 18);
  const chipH = (f: RFit) => (f.lines.length <= 1 ? 46 : Math.round(f.lines.length * f.fs * 1.3 + 16));
  const chipFits = quickList.map(chipFit);
  const chipPitches = chipFits.map((f) => chipH(f) + 10);
  const needL = listY + [...chipPitches].sort((a, b) => b - a).slice(0, 4).reduce((a, b) => a + b, 0) + 26;
  // 右:大任务块
  const blockW = CW - 56;
  const blockFits = genList.map((g) => rFit(g, blockW - 44 - 112, 32, 30, 30, 2));
  const blockHs = blockFits.map((f) => (f.lines.length <= 1 ? 70 : Math.round(f.lines.length * f.fs * 1.2 + 22)));
  const slotYs: number[] = [];
  blockHs.reduce((y, h) => (slotYs.push(y), y + h + 14), 0);
  const needR = listY + (slotYs.length ? slotYs[slotYs.length - 1] + blockHs[blockHs.length - 1] : 0) + 22;
  const cardH = Math.max(RT.CH, needL, needR);

  // 标题胶囊
  const titleMax = stack ? CW : vertical ? SW - 2 * R_MARGIN : 1100;
  const tf = rFit(title, titleMax - 76, 40, 34, 30, 2);
  const tLH = Math.round(tf.fs * 1.25);
  const TH = tf.lines.length <= 1 ? 76 : tf.lines.length * tLH + 26;
  const tW = Math.max(...tf.lines.map((l) => rW(l, tf.fs, 2)), 0) + 76;

  const L: RLayout = (() => {
    if (stack) {
      const aY = TH + 52;
      const bY = aY + cardH + 28;
      const RH = bY + cardH;
      const room = SH - 2 * R_MARGIN;
      const zoom = Math.min(RH * s > room ? room / (RH * s) : 1, lockFit(params.reflowOnDrag, (SW - R_MARGIN - 120 - ox) / s, (SW - R_MARGIN - 120) / s, CW));
      // 竖直方向:根盒子以 y540 为中心;拖出画就挪回
      const half = (RH * s * zoom) / 2;
      const cy = SH / 2 + oy;
      const shiftY = cy - half < 24 ? 24 - (cy - half) : cy + half > SH - 24 ? SH - 24 - (cy + half) : 0;
      return { RW: CW, RH, TX: Math.min(tW, CW) / 2, TY: 0, titleAlign: "left", A: { x: 0, y: aY, w: CW, h: cardH }, B: { x: 0, y: bY, w: CW, h: cardH }, outA: -1, outB: -1, zoom, zoomOx: 0, zoomOy: RH / 2, shiftX: 0, shiftY: shiftY / s };
    }
    const TY = RT.TITLE_TOP;
    const cy = TY + TH + 52;
    const A = { x: SW / 2 - inner - CW, y: cy, w: CW, h: cardH };
    const B = { x: SW / 2 + inner, y: cy, w: CW, h: cardH };
    // 内容太高:横版两格在脸两侧可以往下长到画面底;竖版只用顶部那一段(半让档整体还要往下挪 96)
    const limit = vertical ? ((extra.vTier ?? "still") === "half" ? 600 : 700) : SH - R_MARGIN;
    // 出画:放大后整块高度也不能超过画面(按真实 scale)
    const zoom = Math.min(1, (limit - TY) / (cy + cardH - TY), (SH - 36) / (s * (cy + cardH - TY)));
    // 拖动只防出画:两格外缘离画面边至少 48(按缩放后的屏幕位置算)
    const leftEdge = SW / 2 + ox + s * (A.x - SW / 2);
    const rightEdge = SW / 2 + ox + s * (B.x + CW - SW / 2);
    const shiftX = leftEdge < R_MARGIN ? (R_MARGIN - leftEdge) / s : rightEdge > SW - R_MARGIN ? (SW - R_MARGIN - rightEdge) / s : 0;
    // 竖版半让档从顶上 96 挂,hud.css 让它从上沿缩放:y 屏幕 = 96 + oy + s·y;其余从根盒子中心(y = SH/2)缩放
    const halfV = vertical && (extra.vTier ?? "still") === "half";
    const toScreenY = (y: number) => (halfV ? 96 + oy + s * y : SH / 2 + oy + s * (y - SH / 2));
    const top = toScreenY(TY);
    const bot = toScreenY(TY + (cy + cardH - TY) * zoom);
    const shiftY = top < 12 ? (12 - top) / s : bot > SH - 24 ? (SH - 24 - bot) / s : 0;
    return { RW: SW, RH: SH, TX: SW / 2, TY, titleAlign: "center", A, B, outA: -1, outB: 1, zoom, zoomOx: SW / 2, zoomOy: TY, shiftX, shiftY };
  })();
  // 竖版「左列」和居中是同一套整幅排法:直接挂居中锚点,缩放原点才和上面按画面中线算的防出画对得上
  // (原来挂左锚点再往回挪 120,拉大时从左缘往右长,右边冒出画)
  const anchorPos = vertical && position === "left" ? "center" : position;
  const SPAWN = { x: L.TX, y: L.TY + TH + 12 };

  // ── 渲染(照搬 renderAt) ──
  const out = fin ? rEaseInOut(rProg(t, OUT, OUTLEN)) : 0; // 收场 0→1

  // 标题
  const ti = rEaseBack(rProg(tl, 0, 0.6));
  const tiO = rProg(tl, 0, 0.35);

  // 最近几条小任务(更早的早已挤出去淡掉了)
  const firstQ = Math.max(0, launched - 8);
  const qIdx: number[] = [];
  for (let i = firstQ; i < launched; i++) qIdx.push(i);
  const landedQ = launched === 0 ? 0 : Math.min(launched, Math.max(0, Math.floor((t - quickAt - FLY) / RT.GAP) + 1));

  // 发射点:每次派出任务时闪一下,平时缓慢呼吸
  let em = 0;
  for (const i of qIdx) em = Math.max(em, Fl(qT0(i), 9) * 0.8);
  for (const g of genAts) em = Math.max(em, Fl(g, 3));
  const breathe = 0.5 + 0.5 * Math.sin(tl * 2.4);
  const emOp = rProg(tl, 0.4, 0.4) * (1 - out) * (0.45 + 0.2 * breathe + 0.35 * em);

  // 格子入场 / 落地时的轻微「受力」
  const inL = rEaseOut(rProg(tl, 0.2, 0.7));
  const inR = rEaseOut(rProg(tl, 0.35, 0.7));
  let jL = 0;
  let jR = 0;
  for (let i = Math.max(0, landedQ - 12); i < landedQ; i++) jL += Th(qT0(i) + FLY, 40, 14) * 1.6;
  for (const g of genAts) jR += Th(g + R_FLY, 22, 6) * 7;

  // 点亮:左先亮,右亮起时左退到 40%,焦点移过去
  const litL = rSmooth(rProg(t, HL_L, 0.3 / spd)) * rLerp(1, 0.4, rSmooth(rProg(t, HL_R, 0.4 / spd)));
  const litR = rSmooth(rProg(t, HL_R, 0.3 / spd));

  // 图标:左格每接一单闪一下;右格慢慢呼吸
  let bz = 0;
  for (let i = Math.max(0, landedQ - 4); i < landedQ; i++) bz = Math.max(bz, Fl(qT0(i) + FLY, 10));
  const iconLS = 1 + 0.12 * bz + 0.08 * Th(HL_L, 18, 5);
  const iconRS = 1 + 0.03 * Math.sin(tl * 1.6) + 0.1 * Th(HL_R, 14, 4);
  const countR = genAts.filter((g) => t >= g + R_FLY).length;
  const idleLOp = quickList.length ? 1 - rProg(t, quickAt, 0.15 / spd) : 1;
  const idleROp = genAts.length ? 1 - rProg(t, genAts[0], 0.25 / spd) : 1;

  const dim = (a: number, b: number) => (bare ? b : a); // 无底板时次要白字调亮
  // 计数小字 / 进度字:默认是原作的字,换主题时改参数;留空就不显示
  const aTag = (params.aTag ?? "已分派").trim();
  const bTag = (params.bTag ?? "已接手").trim();
  const [progWork = "", progDone = ""] = (params.bProgress ?? "生成中|完成").split("|").map((x) => x.trim());
  // 小字太长时缩一点(计数位宽 96,进度位宽约 108),不小于 18
  const tagFs = (s: string) => Math.max(18, Math.min(22, Math.floor((96 / Math.max(1, rW(s, 22))) * 22)));
  const stFs = Math.max(18, Math.min(20, Math.floor((108 / Math.max(1, rW(progWork + "···", 20), rW("✓ " + progDone, 20))) * 20)));

  const card = (side: "a" | "b") => {
    const isA = side === "a";
    const R = isA ? L.A : L.B;
    const H = isA ? HA : HB;
    const lit = isA ? litL : litR;
    const ringT = isA ? HL_L : HL_R;
    const inK = isA ? inL : inR;
    const dx = (isA ? rLerp(L.outA * 70, 0, inK) : rLerp(L.outB * 70, 0, inK)) + (isA ? L.outA : L.outB) * 60 * out;
    const jy = isA ? jL : jR;
    const op = rProg(tl, isA ? 0.2 : 0.35, 0.4) * (1 - out);
    const rp = rProg(t, ringT, 0.8 / spd);
    return (
      <div
        key={side}
        data-fx-role="group"
        style={{
          position: "absolute", left: R.x, top: R.y, width: R.w, height: R.h, borderRadius: 24, boxSizing: "border-box",
          background: bare ? undefined : "linear-gradient(160deg, rgba(30,30,35,0.92), rgba(11,11,13,0.9))",
          border: `2px solid ${lit > 0.01 ? accA(rLerp(bare ? 0 : 0.12, 0.95, lit)) : bare ? "rgba(255,255,255,0)" : "rgba(255,255,255,0.12)"}`,
          boxShadow: bare ? undefined : `0 18px 50px rgba(0,0,0,0.4), 0 0 ${Math.round(56 * lit)}px ${accA(0.5 * lit)}`,
          filter: bare ? BARE_SHADOW : undefined,
          opacity: op, transform: `translate(${dx.toFixed(2)}px, ${jy.toFixed(2)}px)`,
        }}
      >
        <div style={{ position: "absolute", left: 28, top: 26, right: 28, height: H.headH, display: "flex", alignItems: "center" }}>
          <div
            style={{
              width: 68, height: 68, borderRadius: 18, flex: "none", display: "flex", alignItems: "center", justifyContent: "center",
              background: accA(rLerp(0.14, 0.3, lit)), transform: `scale(${(isA ? iconLS : iconRS).toFixed(4)})`,
            }}
          >
            <RIcon name={isA ? aIcon : bIcon} size={42} color={isA ? mixWA(1 - 0.7 * bz) : accA(1)} />
          </div>
          <div style={{ marginLeft: 18, flex: 1, minWidth: 0 }}>
            <div data-fx-role="label" style={{ fontSize: H.nm.fs, fontWeight: 800, lineHeight: `${H.nmLH}px`, letterSpacing: 1, color: mixWA(lit) }}>
              {rLines(H.nm, H.nmLH)}
            </div>
            {H.sb.lines.length > 0 && (
              <div data-small-text="sub" style={{ fontSize: H.sb.fs, lineHeight: `${H.sbLH}px`, marginTop: 2, letterSpacing: 1, color: `rgba(255,255,255,${dim(0.62, 0.88)})` }}>
                {rLines(H.sb, H.sbLH)}
              </div>
            )}
          </div>
          <div style={{ fontSize: 22, color: `rgba(255,255,255,${dim(0.55, 0.85)})`, textAlign: "right", whiteSpace: "nowrap", maxWidth: 96 }}>
            {(isA ? aTag : bTag) && <div style={{ fontSize: tagFs(isA ? aTag : bTag) }}>{isA ? aTag : bTag}</div>}
            <b style={{ display: "block", fontSize: 40, lineHeight: "44px", color: "#fff", fontVariantNumeric: "tabular-nums", fontWeight: 800 }}>
              {isA ? landedQ : countR}
            </b>
          </div>
        </div>
        <div style={{ position: "absolute", left: 28, right: 28, top: H.divY, height: 1, background: `rgba(255,255,255,${dim(0.1, 0.3)})` }} />
        <div style={{ position: "absolute", left: 28, top: H.divY + 30, fontSize: 22, letterSpacing: 2, color: `rgba(255,255,255,${dim(0.35, 0.7)})`, opacity: isA ? idleLOp : idleROp }}>
          等待任务…
        </div>
        {/* 点亮时一圈向外散开的光环 */}
        <div
          style={{
            position: "absolute", left: -2, top: -2, right: -2, bottom: -2, borderRadius: 24, border: `3px solid ${accA(1)}`, pointerEvents: "none",
            opacity: rp > 0 && rp < 1 ? (1 - rp) * 0.9 : 0, transform: `scale(${(1 + 0.06 * rEaseOut(rp)).toFixed(4)})`,
          }}
        />
      </div>
    );
  };

  // 左:快而密。新的落在最上面,旧的往下挤,超过 4 条淡出
  const baseL = { x: L.A.x + 28, y: L.A.y + listY };
  const chips = qIdx.map((i) => {
    const f = chipFits[i % quickList.length];
    const h = chipH(f);
    const t0 = qT0(i);
    const land = t0 + FLY;
    const common = {
      position: "absolute" as const, left: 0, top: 0, height: h, padding: "0 20px 0 18px", boxSizing: "border-box" as const,
      display: "flex", flexDirection: "column" as const, justifyContent: "center", whiteSpace: "nowrap" as const,
      fontSize: f.fs, lineHeight: `${Math.round(f.fs * 1.3)}px`, fontWeight: 600, borderRadius: 12, color: "#fff",
      borderLeft: `4px solid ${accA(1)}`, filter: bare ? BARE_SHADOW : undefined,
    };
    const body = f.lines.map((l, li) => <span key={li}>{l}</span>);
    if (t < t0) return null;
    if (t < land) {
      const p = rEaseOut(rProg(t, t0, FLY));
      const cw = Math.max(...f.lines.map((l) => rW(l, f.fs)), 0) + 42;
      const sx = SPAWN.x - cw / 2;
      const sy = SPAWN.y - 20;
      const x = rBez(sx, sx + (baseL.x - sx) * 0.41, baseL.x, p);
      const y = rBez(sy, baseL.y + 32, baseL.y, p);
      return (
        <div key={`q${i}`} data-fx-role="label" style={{ ...common, background: accA(0.55), opacity: rClamp(p * 4), transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${rLerp(0.6, 1, p).toFixed(4)})` }}>
          {body}
        </div>
      );
    }
    let k = 0;
    let push = 0;
    for (let j = i + 1; j < launched; j++) {
      const sj = rSmooth((t - (qT0(j) + 0.08 / spd)) / (0.18 / spd));
      k += sj;
      push += sj * chipPitches[j % quickList.length];
    }
    const fl = Fl(land, 7);
    const bg = `rgba(${Math.round(rLerp(255, acc[0], fl))},${Math.round(rLerp(255, acc[1], fl))},${Math.round(rLerp(255, acc[2], fl))},${(0.08 + 0.42 * fl).toFixed(4)})`;
    const op = (1 - rClamp(k - 3)) * rProg(tl, 0.2, 0.4) * (1 - out);
    if (op <= 0) return null;
    return (
      <div key={`q${i}`} data-fx-role="label" style={{ ...common, background: bg, opacity: op, transform: `translate(${(baseL.x + L.outA * 60 * out + 6 * fl).toFixed(2)}px, ${(baseL.y + push + jL).toFixed(2)}px)` }}>
        {body}
      </div>
    );
  });

  // 右:慢而重。弧线慢慢飞进去,落下有一记「沉」,然后慢慢生成
  const baseR = { x: L.B.x + 28, y: L.B.y + listY };
  const blocks = genList.map((_, i) => {
    const t0 = genAts[i];
    const land = t0 + R_FLY;
    const f = blockFits[i];
    const bh = blockHs[i];
    const tx = baseR.x;
    const ty = baseR.y + slotYs[i];
    if (t < t0) return null;
    let op: number;
    let tf: string;
    let barK = 0;
    let barOp = 1;
    let st = "";
    let stColor = `rgba(255,255,255,${dim(0.55, 0.85)})`;
    if (t < land) {
      const p = rEaseInOut(rProg(t, t0, R_FLY));
      const x = rBez(SPAWN.x - blockW / 2, tx, tx, p);
      const y = rBez(SPAWN.y - 20, SPAWN.y - 88, ty, p);
      op = rClamp(p * 3);
      tf = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${rLerp(0.7, 1.06, p).toFixed(4)})`;
    } else {
      const squash = Th(land, 26, 7);
      const fp = rEaseInOut(rProg(t, land + 0.15 / spd, R_FILL));
      barK = fp;
      barOp = fp >= 1 ? rLerp(1, 0.35, rProg(t, land + 0.15 / spd + R_FILL, 0.4 / spd)) : 1;
      st = fp < 1 ? (progWork ? progWork + "·".repeat(1 + (Math.floor((t - land) * spd * 3) % 3)) : "") : progDone ? "✓ " + progDone : "";
      if (fp >= 1) stColor = accA(1);
      op = 1 - out;
      tf = `translate(${(tx + L.outB * 60 * out).toFixed(2)}px, ${(ty + jR).toFixed(2)}px) scale(${(1 + 0.05 * squash).toFixed(4)}, ${(1 - 0.06 * squash).toFixed(4)})`;
    }
    const lh = Math.round(f.fs * 1.2);
    return (
      <div
        key={`g${i}`}
        data-fx-role="label"
        style={{
          position: "absolute", left: 0, top: 0, width: blockW, height: bh, boxSizing: "border-box", padding: "0 22px",
          display: "flex", alignItems: "center", justifyContent: "space-between", borderRadius: 14, overflow: "hidden",
          background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.14)", color: "#fff",
          filter: bare ? BARE_SHADOW : undefined, opacity: op, transform: tf,
        }}
      >
        <span style={{ fontSize: f.fs, lineHeight: `${lh}px`, fontWeight: 800, letterSpacing: 2 }}>{rLines(f, lh)}</span>
        <span style={{ fontSize: stFs, color: stColor, whiteSpace: "nowrap", letterSpacing: 1 }}>{st}</span>
        <div style={{ position: "absolute", left: 0, bottom: 0, height: 4, width: "100%", background: accA(1), transformOrigin: "0 50%", transform: `scaleX(${barK.toFixed(4)})`, opacity: barOp }} />
      </div>
    );
  });

  const qMark = /[?？]$/.test(tf.lines[tf.lines.length - 1] ?? "");
  return (
    <div
      className={`hud trx hud-anchor hud-anchor--${anchorPos} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1 }}
    >
      <div style={{ position: "relative", width: L.RW, height: L.RH, fontFamily: R_FONT, color: "#fff", WebkitFontSmoothing: "antialiased", pointerEvents: "none" }}>
        <div
          style={{
            position: "absolute", left: 0, top: 0, width: L.RW, height: L.RH,
            transformOrigin: `${L.zoomOx}px ${L.zoomOy}px`,
            transform: `translate(${L.shiftX.toFixed(2)}px, ${L.shiftY.toFixed(2)}px) scale(${L.zoom.toFixed(4)})`,
          }}
        >
          {/* 标题胶囊:回弹落下;问号用强调色 */}
          <div
            data-fx-role="label"
            style={{
              position: "absolute", left: L.titleAlign === "center" ? L.TX : 0, top: L.TY, height: TH, padding: "0 38px", boxSizing: "border-box",
              display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", whiteSpace: "nowrap",
              fontSize: tf.fs, lineHeight: `${tLH}px`, fontWeight: 700, letterSpacing: 2,
              background: bare ? undefined : "rgba(14,14,17,0.9)", border: bare ? undefined : "1px solid rgba(255,255,255,0.12)",
              borderRadius: 38, boxShadow: bare ? undefined : "0 10px 30px rgba(0,0,0,0.35)", filter: bare ? BARE_SHADOW : undefined,
              opacity: tiO * (1 - out),
              transform: `translate(${L.titleAlign === "center" ? "-50%" : "0px"}, ${(rLerp(-30, 0, ti) - 24 * out).toFixed(2)}px)`,
            }}
          >
            {tf.lines.map((l, li) => {
              const last = li === tf.lines.length - 1 && qMark;
              return (
                <div key={li}>
                  {last ? l.slice(0, -1) : l}
                  {last && <span style={{ color: accA(1), fontWeight: 800 }}>{l.slice(-1)}</span>}
                </div>
              );
            })}
          </div>
          {/* 发射点 */}
          <div
            style={{
              position: "absolute", left: SPAWN.x - 7, top: SPAWN.y - 10, width: 14, height: 14, borderRadius: "50%",
              background: accA(1), boxShadow: `0 0 18px ${accA(1)}`, opacity: emOp, transform: `scale(${(0.8 + 0.6 * em).toFixed(4)})`,
            }}
          />
          {card("a")}
          {card("b")}
          {chips}
          {blocks}
        </div>
      </div>
    </div>
  );
}

function TaskRouter(props: EffectProps<TaskRouterParams>) {
  return useEmph() === "plate" ? <TaskRouterPlate {...props} /> : <TaskRouterClassic {...props} />;
}

export const taskRouterDef: EffectDef<TaskRouterParams> = {
  id: "task-router",
  addedAt: "2026-09-30",
  vTier: "still",

  name: "TaskRouter",
  description: "任务分流 · 快判断小任务一串串飞进左格,生成类大任务慢慢飘进右格,各归其位",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    title: "该交给谁?",
    quick: "是不是垃圾?|归哪一类?|要不要转人工?",
    gen: "写一篇稿|做个方案",
    aName: "小模型",
    aSub: "快判断 · 秒出结果",
    aIcon: "bolt",
    bName: "大模型",
    bSub: "慢慢想 · 生成内容",
    bIcon: "brain",
    aTag: "已分派",
    bTag: "已接手",
    bProgress: "生成中|完成",
    times: "0.5|1.8|3.2|4.2|6.2",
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
        { label: "左列", value: "left" },
      ],
    },
    { key: "title", label: "任务口的一句", type: "text" },
    { key: "quick", label: "快判断小任务(| 分隔,循环飞进左格)", type: "text" },
    { key: "gen", label: "生成类大任务(| 分隔,逐张飘进右格)", type: "text" },
    { key: "aName", label: "左格名字", type: "text" },
    { key: "aSub", label: "左格小注", type: "text" },
    { key: "aIcon", label: "左格图标(矢量名)", type: "text" },
    { key: "bName", label: "右格名字", type: "text" },
    { key: "bSub", label: "右格小注", type: "text" },
    { key: "bIcon", label: "右格图标(矢量名)", type: "text" },
    { key: "aTag", label: "左格计数上的小字(精修版,空=只显示数字)", type: "text" },
    { key: "bTag", label: "右格计数上的小字(精修版,空=只显示数字)", type: "text" },
    { key: "bProgress", label: "右格进度字:进行中|完成(精修版,空=不显示)", type: "text" },
    { key: "times", label: "卡点秒:小任务开飞|左格亮|大任务1|大任务2|…|右格亮(| 分隔)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: TaskRouter,
};

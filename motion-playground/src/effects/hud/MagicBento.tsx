import type { CSSProperties, ReactElement } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useElapsed, useEnter } from "../useAnimation";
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
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface MagicBentoParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  cells: string; // "标签,标题,描述|..." 第一格自动加大
  spotMs: number; // 高亮巡游节奏
  accent: string;
  /** 精修版:左上眉题,留空不显示(连同「01 / 05」计数) */
  eyebrow?: string;
  /** 精修版:每格右上角图标名,| 分隔按格轮用;none = 不放 */
  icons?: string;
  /** 精修版:第一格底部示意图 */
  bigArt?: "blocks" | "bars" | "none";
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

const STAGGER = 130;

/** React Bits「Magic Bento」风格:便当格卡片墙,高亮框逐格巡游(替代鼠标 spotlight) */
function MagicBentoClassic({ params, playToken }: EffectProps<MagicBentoParams>) {
  const { position, cells, spotMs, accent } = params;
  const entered = useEnter(playToken);
  const elapsed = useElapsed(playToken, 120000);
  const list = cells.split("|").map((c) => {
    const [tag, title, desc] = c.split(",");
    return { tag: (tag ?? "").trim(), title: (title ?? "").trim(), desc: (desc ?? "").trim() };
  });
  const n = list.length;
  const enterDone = 400 + n * STAGGER;
  const spot = n === 0 || elapsed < enterDone ? -1 : Math.floor((elapsed - enterDone) / spotMs) % n;

  return (
    <div
      className={`hud mb hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="mb-grid">
        {list.map((cell, i) => (
          <div
            data-fx-role="group" className={`mb-cell ${i === 0 ? "is-big" : ""} ${i === spot ? "is-spot" : ""}`}
            key={i}
            style={{ transitionDelay: entered && elapsed < enterDone ? `${i * STAGGER}ms` : "0ms" }}
          >
            <div className="mb-tag">{cell.tag}</div>
            <div data-fx-role="item" className="mb-title">{cell.title}</div>
            {cell.desc && <div data-fx-role="item" className="mb-desc">{cell.desc}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── 垫底板版「功能全景格子墙」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   眉题滑入、细线展开 → 各格按顺序弹簧上浮 + 模糊转清晰,标签 / 标题 / 描述依次上浮,图标描线;
   1.0s 起发光框在格子间滑行(快起缓停、途中略收窄、两颗光点绕框),被讲到的格变亮色、上浮、标签反白、
   图标弹一下、底部进度条按巡游节奏走满、扫光掠过,其余格退暗;第一格的示意图在它被讲到时「散块归位 + 扫描线」。
   巡游完从最后一格向外扩散一圈光波,所有格保持微亮;最后 0.5s 反向错开下沉淡出。
   构图:居中 = 参考作品的围脸 bento(大格在左、第二格在胸前、其余拼在右侧,脸那一圈空着);
   左侧 / 右侧 = 大格在上、其余两列拼在下面,守在人脸线外;竖版同左右的拼法。
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css */
const MB_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const MB_MONO = '"SF Mono", "Menlo", "Consolas", monospace';
const MB_OUT = 0.5; // 最后 0.5s 收走(参考 7.5→8.0)
const MB_SAFE = 0.95; // 字宽是估算的,留一点余量
const MB_MAX = 8; // 最多排 8 格(居中:大格 + 胸前 + 右侧 3 行×2)
/** 居中构图的设计框:参考作品各块外包围 x60–1860 / y446–1030 */
const MB_SPREAD = { w: 1800, h: 584, cy: 738 };
const MB_COL_W = 580; // 左右侧一列:120 → 700(人脸线)
const MB_GAP = 20;
const MB_EB = 54; // 眉题行占高(40 + 14)

const mbProg = (t: number, a: number, d: number) => (t <= a ? 0 : t >= a + d ? 1 : (t - a) / d); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const mbClamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const mbLerp = (a: number, b: number, p: number) => a + (b - a) * p;
const mbOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const mbInCubic = (p: number) => p * p * p;
const mbInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const mbOutBack = (p: number) => {
  const c = 1.5;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};
const mbSpring = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-7 * x) * Math.cos(11 * x)); // x 秒
const f3 = (n: number) => Math.round(n * 1000) / 1000;

/* ── 长内容排版:先换行(最多两行、自然断开),两行还放不下再缩字号,有下限 ── */
const mbIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const mbIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const mbEm = (c: string) =>
  mbIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z]/.test(c) ? 0.68 : /[0-9]/.test(c) ? 0.6 : /[a-z]/.test(c) ? 0.56 : 0.4;
const mbW = (cs: string[], fs: number, ls = 0) => cs.reduce((w, c) => w + (mbEm(c) + ls) * fs, 0);
const mbTrim = (cs: string[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
const MB_NO_HEAD = /[，。、！？：；,.!?:;）)」』》”’·…]/; // 不放行首
function mbSplit2(cs: string[]): [string[], string[]] | null {
  const w = cs.map(mbEm);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    if (mbIsWord(cs[i - 1]) && mbIsWord(cs[i])) continue;
    if (MB_NO_HEAD.test(cs[i])) continue;
    const cost = Math.max(acc, total - acc) * (cs[i - 1] === " " || cs[i] === " " ? 0.97 : 1);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  return best ? [mbTrim(cs.slice(0, best.at)), mbTrim(cs.slice(best.at))] : null;
}
function mbGreedy(cs: string[], fs: number, maxW: number) {
  const lines: string[][] = [];
  let cur: string[] = [];
  cs.forEach((c) => {
    if (cur.length && mbW([...cur, c], fs) > maxW) {
      lines.push(mbTrim(cur));
      cur = c === " " ? [] : [c];
    } else cur.push(c);
  });
  if (cur.length) lines.push(mbTrim(cur));
  return lines.filter((l) => l.length).map((l) => l.join(""));
}
type MbFit = { fs: number; lines: string[] };
/** 单行原字号 → 单行微缩到 oneMin → 两行(从原字号往下缩到 min) → min 字号多行兜底 */
function mbFit(s: string, maxW: number, base: number, oneMin: number, min: number): MbFit {
  const cs = mbTrim(Array.from(s));
  if (!cs.length) return { fs: base, lines: [] };
  maxW *= MB_SAFE;
  for (let fs = base; fs >= oneMin; fs--) if (mbW(cs, fs) <= maxW) return { fs, lines: [cs.join("")] };
  const two = cs.length >= 2 ? mbSplit2(cs) : null;
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(mbW(two[0], fs), mbW(two[1], fs)) <= maxW) return { fs, lines: two.map((l) => l.join("")) };
  for (let fs = oneMin - 1; fs >= min; fs--) if (mbW(cs, fs) <= maxW) return { fs, lines: [cs.join("")] };
  return { fs: min, lines: mbGreedy(cs, min, maxW) };
}

/* ── 通用图标(48 格,描线) ── */
type MbPart = { k: "path"; d: string } | { k: "circle"; cx: number; cy: number; r: number } | { k: "rect"; x: number; y: number; w: number; h: number; rx: number };
const P = (d: string): MbPart => ({ k: "path", d });
const C = (cx: number, cy: number, r: number): MbPart => ({ k: "circle", cx, cy, r });
const R = (x: number, y: number, w: number, h: number, rx: number): MbPart => ({ k: "rect", x, y, w, h, rx });
const MB_ICONS: Record<string, MbPart[]> = {
  star: [P("M24 5 L29.5 17.5 L43 18.5 L32.5 27.5 L36 41 L24 33.5 L12 41 L15.5 27.5 L5 18.5 L18.5 17.5 Z")],
  bolt: [P("M27 4 L10 27 H23 L20 44 L38 20 H25 Z")],
  layers: [P("M24 6 L42 15 L24 24 L6 15 Z"), P("M6 24 L24 33 L42 24"), P("M6 33 L24 42 L42 33")],
  target: [C(24, 24, 18), C(24, 24, 10), C(24, 24, 2.5)],
  chart: [P("M6 42 H42"), P("M12 36 V24"), P("M21 36 V14"), P("M30 36 V20"), P("M39 36 V8")],
  check: [C(24, 24, 19), P("M15 24.5 L21.5 31 L33 18")],
  clock: [C(24, 24, 19), P("M24 13 V24 L31 29")],
  heart: [P("M24 41 C10 31 5 23 5 16 A9.5 9.5 0 0 1 24 12 A9.5 9.5 0 0 1 43 16 C43 23 38 31 24 41 Z")],
  grid: [R(6, 6, 15, 15, 3), R(27, 6, 15, 15, 3), R(6, 27, 15, 15, 3), R(27, 27, 15, 15, 3)],
  spark: [P("M24 5 V15"), P("M24 33 V43"), P("M5 24 H15"), P("M33 24 H43"), P("M11 11 L17 17"), P("M31 31 L37 37"), P("M37 11 L31 17"), P("M17 31 L11 37")],
};
const MB_ICON_DEFAULT = "star|bolt|layers|target|chart";

/** 示意图散块:宽度 / 散开时的位置和角度(参考作品原样,按格宽等比) */
const MB_CLIPS = [
  { w: 88, c: 1, sx: 20, sy: -26, sr: -14 },
  { w: 60, c: 0, sx: 300, sy: 30, sr: 10 },
  { w: 112, c: 2, sx: 140, sy: -34, sr: 7 },
  { w: 72, c: 0, sx: 440, sy: 24, sr: -9 },
  { w: 96, c: 1, sx: 230, sy: 36, sr: 13 },
  { w: 64, c: 2, sx: 470, sy: -30, sr: -6 },
];
const MB_BARS = [0.34, 0.52, 0.44, 0.7, 0.6, 0.95]; // 柱子长高:目标高度比例

type Rgb = [number, number, number];
const rgba = (c: Rgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${f3(a)})`;
const hex = (c: Rgb) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const mix = (a: Rgb, b: Rgb, p: number): Rgb => [mbLerp(a[0], b[0], p), mbLerp(a[1], b[1], p), mbLerp(a[2], b[2], p)];
/** 强调色 → 主色 A / 亮色 C / 深色 D;数据蓝就用参考作品的原色 */
function mbPalette(accent: string) {
  if (accent === "blue" || !accent) return { A: [79, 139, 255] as Rgb, C: [111, 227, 255] as Rgb, D: [26, 58, 170] as Rgb, soft: [169, 200, 255] as Rgb };
  const h = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#5fa0fa";
  const n = parseInt(h.slice(1), 16);
  const A: Rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return { A, C: mix(A, [255, 255, 255], 0.45), D: mix(A, [10, 14, 40], 0.5), soft: mix(A, [255, 255, 255], 0.6) };
}

type MbCell = { tag: string; title: string; desc: string };
type Rect = { x: number; y: number; w: number; h: number };
type CellL = { tag: string; title: MbFit; desc: MbFit; titleTop: number; descTop: number; isz: number; art: boolean; big: boolean; tLH: number; dLH: number };

/** 一格内的排版:字放不下先缩到下限;第一格示意图要有地方才画 */
function mbCellLayout(c: MbCell, r: Rect, big: boolean, hasIcon: boolean, artWanted: boolean): CellL {
  const inner = r.w - 62;
  const isz = big ? (r.w >= 480 ? 64 : 52) : r.w >= 260 ? 44 : 36;
  const tagTop = 30;
  const tagH = c.tag ? 31 : 0;
  const titleW = inner - (hasIcon && big ? isz + 8 : hasIcon && !c.tag ? isz + 8 : 0);
  const tb = big ? 76 : r.w > 400 ? 46 : 42;
  const db = big ? 30 : r.w > 400 ? 24 : 21;
  const tMin = big ? 44 : 30;
  const dMin = big ? 22 : 18;
  const room = r.h - 34; // 底部进度条那一截不放字
  let out!: CellL;
  for (let k = 1; k >= 0.5; k -= 0.05) {
    const tbk = Math.max(tMin, Math.round(tb * k));
    const dbk = Math.max(dMin, Math.round(db * k));
    const title = mbFit(c.title, titleW, tbk, Math.max(tMin, Math.round(tbk * 0.9)), tMin);
    const desc = mbFit(c.desc, inner, dbk, Math.max(dMin, Math.round(dbk * 0.9)), dMin);
    const tLH = Math.round(title.fs * 1.15);
    const dLH = Math.round(desc.fs * 1.4);
    const titleTop = tagTop + tagH + (c.tag ? Math.round(18 * Math.min(1, k + 0.2)) : 0);
    const descTop = titleTop + title.lines.length * tLH + (desc.lines.length ? 12 : 0);
    const bottom = descTop + desc.lines.length * dLH;
    out = { tag: c.tag, title, desc, titleTop, descTop, isz, art: false, big, tLH, dLH };
    if (bottom <= room) {
      out.art = big && artWanted && r.h - 176 - 8 >= bottom;
      break;
    }
  }
  return out;
}

/** 右侧 / 下方的格子:两列拼,奇数时最后一格占满一行 */
function mbGrid(k: number, x: number, y: number, w: number, h: number, rowsH?: number): Rect[] {
  const out: Rect[] = [];
  if (k <= 0) return out;
  const rows: number[] = [];
  for (let i = 0; i < Math.floor(k / 2); i++) rows.push(2);
  if (k % 2) rows.push(1);
  const rh = rowsH ?? (h - MB_GAP * (rows.length - 1)) / rows.length;
  rows.forEach((cnt, ri) => {
    const ry = y + ri * (rh + MB_GAP);
    if (cnt === 1) out.push({ x, y: ry, w, h: rh });
    else {
      const cw = (w - MB_GAP) / 2;
      out.push({ x, y: ry, w: cw, h: rh }, { x: x + cw + MB_GAP, y: ry, w: cw, h: rh });
    }
  });
  return out;
}

/** 一列的拼法(左右侧 / 竖版):眉题 → 大格占满宽 → 其余两列 */
function mbColumn(n: number, W: number, eb: boolean, bigH: number, rowH: number, maxH: number) {
  const k = n - 1;
  const rows = Math.ceil(k / 2);
  const top = eb ? MB_EB : 0;
  const need = (bh: number, rh: number) => top + bh + (rows ? MB_GAP + rows * rh + (rows - 1) * MB_GAP : 0);
  let bh = bigH;
  let rh = rowH;
  if (need(bh, rh) > maxH) {
    // 先压小格行高到 150,再压大格到 240,还不够交给整体缩小
    rh = Math.max(150, rows ? (maxH - top - bh - MB_GAP - (rows - 1) * MB_GAP) / rows : rh);
    if (need(bh, rh) > maxH) bh = Math.max(240, maxH - (need(bh, rh) - bh));
  }
  const rects: Rect[] = [{ x: 0, y: top, w: W, h: bh }];
  rects.push(...mbGrid(k, 0, top + bh + MB_GAP, W, 0, rh));
  return { rects, H: need(bh, rh) };
}

function MagicBentoPlate({ params, playToken }: EffectProps<MagicBentoParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉格子的深色底、网格纹、底板辉光、描边和深色投影;强调亮色、发光框、标签、图标、进度条、示意图是内容保留
  const { position, cells, spotMs, accent } = params;
  const eyebrow = (params.eyebrow ?? "").trim();
  const iconList = (params.icons ?? MB_ICON_DEFAULT).split(/[|,，]/).map((x) => x.trim().toLowerCase());
  const bigArt = params.bigArt ?? "blocks";
  const tp = params as MagicBentoParams & { __start?: number; __end?: number; scale?: number; __scale?: number; vTier?: string; centerOnStage?: boolean };
  const tRaw = useCardElapsed(tp, playToken);
  const ratio: string = useStageRatio();
  const vertical = ratio === "v";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(tRaw, D));
  const spd = usePlateSpeed(); // 动画速度:巡游节奏(spotMs)和卡点秒数不动,每个动作本身按它加快
  const tE = t * spd; // 以 0 为起点的加速时间
  const tAt = (a: number) => a + (t - a) * spd; // 以时刻 a 为起点的加速时间(退场用真实 t)
  const EXIT0 = D - MB_OUT / spd;

  const list: MbCell[] = cells
    .split("|")
    .map((c) => {
      const [tag, title, ...desc] = c.split(/[,，]/);
      return { tag: (tag ?? "").trim(), title: (title ?? "").trim(), desc: desc.join(",").trim() };
    })
    .filter((c) => c.tag || c.title || c.desc)
    .slice(0, MB_MAX);
  const N = Math.max(1, list.length);
  if (!list.length) list.push({ tag: "", title: "", desc: "" });
  const iconOf = (i: number) => {
    if (!iconList.length) return null;
    const name = iconList[i % iconList.length];
    return MB_ICONS[name] ?? null;
  };

  // ── 构图 ──
  const s = Math.max(0.2, (Number(tp.scale) || 1) * (Number(tp.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const hasEb = !!eyebrow;
  let Wg!: number;
  let Hg!: number;
  let fz = 1;
  let rects!: Rect[];
  let ebX = 0;
  let ebY = 0;
  const rootStyle: CSSProperties = {};
  let anchor = position;

  if (vertical) {
    // 竖版:大格在上、其余两列。宽只受「不出画」约束,按大小算、不按拖动算
    const W = Math.round(Math.min(984, 984 / s));
    const tier = tp.vTier;
    const [top, bottom] = tier === "half" ? [96, 900] : tier === "full" ? [96, 1300] : [1150, 1872];
    const col = mbColumn(N, W, hasEb, 300, 200, bottom - top);
    rects = col.rects;
    Wg = W;
    Hg = col.H;
    fz = Math.min(1, (bottom - top) / Hg, (1920 - 96) / (Hg * s));
    anchor = "center";
    const h = Hg * fz;
    Object.assign(rootStyle, {
      top: tier === "half" || tier === "full" ? top : bottom - h,
      ["--anchor-tf" as string]: "translateX(-50%)",
      transformOrigin: tier === "half" || tier === "full" ? "50% 0" : "50% 100%",
    });
  } else if (position === "center") {
    // 居中:参考作品的围脸 bento。躲脸按默认大小算;拉大时先把左右往里收,还放不下才整体缩
    const wMax = (1920 - 96) / s;
    const hMax = (1080 - 96) / s;
    Wg = Math.min(MB_SPREAD.w, wMax);
    Hg = MB_SPREAD.h;
    fz = Math.min(1, hMax / Hg);
    const kx = Wg / MB_SPREAD.w;
    const X = (x: number, w: number): [number, number] => [x * kx, w * kx];
    const L = X(0, 640);
    const M = X(660, 480);
    const RR = X(1160, 640);
    rects = [{ x: L[0], y: MB_EB, w: L[1], h: 530 }];
    if (N >= 2) rects.push({ x: M[0], y: 304, w: M[1], h: 280 });
    const k = N - 2;
    if (k === 1) rects.push({ x: RR[0], y: 304, w: RR[1], h: 280 });
    else if (k === 2) rects.push({ x: RR[0], y: MB_EB, w: RR[1], h: 255 }, { x: RR[0], y: MB_EB + 275, w: RR[1], h: 255 }); // 两格上下叠,不拉成两根细高条
    else if (k >= 3) rects.push(...mbGrid(k, RR[0], MB_EB, RR[1], 530));
    // 整组中心默认在 y738(参考作品的位置);拉大时往上挪,不顶出下沿
    const halfH = (Hg * fz * s) / 2;
    rootStyle.top = Math.max(48 + halfH, Math.min(MB_SPREAD.cy, 1032 - halfH));
  } else {
    // 左侧 / 右侧:大格在上、其余两列。人脸线只按默认大小、默认位置算;出画按真实大小和偏移算(离画面边 48)
    const outAt = (x: number) => (position === "right" ? (1920 - 120 + x - 48) / s : (1920 - 48 - 120 - x) / s);
    // 锁住版式(默认):格子宽按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
    const outW = params.reflowOnDrag ? outAt(ox) : outAt(0);
    const W = Math.round(Math.max(360, Math.min(MB_COL_W, outW)));
    const col = mbColumn(N, W, hasEb, 300, 210, 1080 - 96);
    rects = col.rects;
    Wg = W;
    Hg = col.H;
    fz = Math.min(1, (1080 - 96) / Hg, (1080 - 96) / (Hg * s), lockFit(params.reflowOnDrag, outAt(ox), outAt(0), W));
    const halfH = (Hg * fz * s) / 2;
    const cy = 540 + oy;
    const shift = cy - halfH < 48 ? 48 - (cy - halfH) : cy + halfH > 1032 ? 1032 - (cy + halfH) : 0;
    rootStyle.top = 540 + shift / s;
    if (position === "right" && tp.centerOnStage !== true) rootStyle.transformOrigin = "right center";
  }
  ebX = rects[0].x;
  ebY = rects[0].y - MB_EB;
  const layouts = list.map((c, i) => mbCellLayout(c, rects[i], i === 0, !!iconOf(i), bigArt !== "none"));

  // ── 时间轴(照搬 renderAt) ──
  const T_APPEAR = Math.min(0.12, 0.84 / Math.max(1, N - 1));
  const D_APPEAR = 0.5;
  const TOUR0 = 1.0;
  const STEP = Math.max(0.3, (Number(spotMs) || 1100) / 1000);
  const TOUR_END = TOUR0 + STEP * N;
  const xStep = Math.min(0.04, 0.16 / Math.max(1, N - 1));
  const pal = mbPalette(accent);
  const curK = mbClamp(Math.floor((t - TOUR0) / STEP), 0, N - 1);
  const tourOn = t >= TOUR0 && t < TOUR_END + 0.35 ? 1 : 0;

  const activeAmt = (i: number) => {
    const st = TOUR0 + STEP * i;
    const e = st + STEP;
    const up = mbOutCubic(mbProg(tAt(st), st, 0.28));
    const down = i === N - 1 ? mbInOut(mbProg(tAt(TOUR_END), TOUR_END, 0.35)) : mbInOut(mbProg(tAt(e), e, 0.3));
    return up * (1 - down);
  };
  // 结尾全景:光波从最后被讲到的那格向外扩散(参考 order = [2,1,1,1,0],这里按离它的距离算)
  const ctr = (r: Rect) => [r.x + r.w / 2, r.y + r.h / 2];
  const lastC = ctr(rects[N - 1]);
  const dists = rects.slice(0, N).map((r) => Math.hypot(ctr(r)[0] - lastC[0], ctr(r)[1] - lastC[1]));
  const maxD = Math.max(1, ...dists);
  const order = dists.map((d) => (d / maxD) * 2);
  const finaleAmt = (i: number) => {
    const st = TOUR_END + order[i] * 0.12;
    const pulse = mbProg(tAt(TOUR_END), st, 0.25) * (1 - mbProg(tAt(TOUR_END), st + 0.25, 0.45));
    return { pulse: mbOutCubic(pulse), hold: mbOutCubic(mbProg(tAt(TOUR_END), st, 0.4)), st };
  };

  const textLayer: CSSProperties = bare ? { filter: BARE_SHADOW } : {};

  // ── 眉题 ──
  const eb = mbOutCubic(mbProg(tE, 0.05, 0.45));
  const ebx = 1 - mbInCubic(mbProg(t, EXIT0 + 0.2 / spd, 0.28 / spd));
  const pad2 = (v: number) => String(v).padStart(2, "0");
  const ebFit = mbFit(eyebrow, Math.max(120, rects[0].w - 300), 26, 22, 20);
  const eyebrowNode = hasEb && (
    <div
      style={{
        position: "absolute", left: ebX, top: ebY, height: 40, display: "flex", alignItems: "center", gap: 14, whiteSpace: "nowrap",
        opacity: f3(eb * ebx), transform: `translateX(${f3((1 - eb) * -30)}px)`, ...textLayer,
      }}
    >
      <span style={{ width: 10, height: 10, borderRadius: "50%", background: hex(pal.C), boxShadow: `0 0 12px ${hex(pal.C)}`, flex: "none" }} />
      <span style={{ fontSize: ebFit.fs, fontWeight: 600, letterSpacing: 2, color: "#fff", textShadow: "0 2px 10px rgba(0,10,40,.8)" }}>{ebFit.lines.join("")}</span>
      <span
        style={{
          height: 2, width: 120, flex: "none", background: `linear-gradient(90deg,${rgba(pal.C, 0.9)},${rgba(pal.C, 0)})`,
          transformOrigin: "left center", transform: `scaleX(${f3(mbOutCubic(mbProg(tE, 0.25, 0.6)))})`,
        }}
      />
      <span style={{ fontFamily: MB_MONO, fontSize: 20, letterSpacing: 2, color: bare ? "#DCE8FF" : "#BFD6FF", textShadow: "0 2px 8px rgba(0,10,40,.8)" }}>
        <b style={{ color: "#fff", fontWeight: 700 }}>{pad2(t < TOUR0 ? 1 : t >= TOUR_END ? N : curK + 1)}</b> / {pad2(N)}
      </span>
    </div>
  );

  // ── 各格 ──
  const cellNode = (_c: MbCell, i: number) => {
    const r = rects[i];
    const L = layouts[i];
    const big = i === 0;
    const icon = iconOf(i);
    const t0 = T_APPEAR * i;
    const lt = tE - t0;
    const ap = mbProg(tE, t0, D_APPEAR);
    let op = mbOutCubic(mbClamp(lt / 0.3, 0, 1));
    const sp = mbSpring(lt);
    let y = (1 - sp) * 60;
    let sc = mbLerp(0.9, 1, sp);
    let blur = (1 - mbOutCubic(ap)) * 14;
    // 退场:反向错开下沉淡出
    const xe = mbInCubic(mbProg(t, EXIT0 + ((N - 1 - i) * xStep) / spd, 0.32 / spd));
    op *= 1 - xe;
    y += xe * 36;
    sc *= 1 - xe * 0.05;
    blur += xe * 10;

    const a = activeAmt(i);
    const fin = finaleAmt(i);
    const lit = Math.max(a, fin.hold * 0.32 + fin.pulse * 0.5);
    const dim = tourOn * (1 - a) * (bare ? 0.15 : 0.3) * (1 - fin.hold); // 其它格在巡游时稍微退后
    y -= a * 8;
    sc *= 1 + a * 0.022;

    const shadow = bare
      ? "none"
      : `0 ${f3(18 + a * 14)}px ${f3(40 + a * 30)}px rgba(0,8,30,${f3(0.45 + a * 0.15)})` +
        (lit > 0.01 ? `, 0 0 ${f3(50 * lit)}px ${rgba(pal.A, 0.45 * lit)}` : "");
    const bx = r.w * (0.5 + 0.32 * Math.cos(tE * 0.9 + i * 1.7));
    const by = r.h * (0.45 + 0.3 * Math.sin(tE * 1.15 + i * 2.3));
    const cp = mbOutCubic(mbProg(tE, t0 + 0.15, 0.45));
    const cp2 = mbOutCubic(mbProg(tE, t0 + 0.22, 0.45));
    const cp3 = mbOutCubic(mbProg(tE, t0 + 0.3, 0.45));
    const ip = mbInOut(mbProg(tE, t0 + 0.25, 0.6));
    const aStart = TOUR0 + STEP * i;
    const bounce = tAt(aStart) > aStart ? Math.exp(-6 * (tAt(aStart) - aStart)) * Math.sin((tAt(aStart) - aStart) * 18) : 0;
    const pr = mbClamp((t - aStart) / STEP, 0, 1);
    const sh = mbProg(tAt(aStart), aStart + 0.05, 0.75);
    const shOn = sh > 0 && sh < 1;
    const ghostFs = big ? (r.h >= 400 ? 260 : 200) : r.h >= 220 ? 170 : 130;
    const descA = bare ? 0.92 : 0.86;
    const strokeCol = a > 0.5 ? "#FFFFFF" : hex(mix(pal.C, [255, 255, 255], 0.55));

    // 第一格示意图:散块从散乱归位 / 柱子长高,再走一道扫描线
    let art: ReactElement | null = null;
    if (big && L.art) {
      const reelW = r.w - 64;
      const k = Math.min(1.2, reelW / 576);
      const rIn = mbOutCubic(mbProg(tE, 0.35, 0.5));
      const cols = [pal.A, pal.C, pal.soft];
      let x0 = 0;
      const gap = 8 * k;
      const parts: ReactElement[] = [];
      if (bigArt === "bars") {
        const bw = (reelW - gap * 5) / 6;
        MB_BARS.forEach((hh, m) => {
          const sp2 = mbClamp(mbSpring(tAt(aStart) - (aStart + 0.1) - m * 0.06), -0.2, 1.25);
          const hNow = 96 * hh * mbLerp(0.3, 1, Math.max(0, sp2));
          const col = cols[m % 3];
          parts.push(
            <div
              key={m}
              style={{
                position: "absolute", left: x0, bottom: 12, width: bw, height: f3(hNow), borderRadius: 9,
                background: `linear-gradient(180deg,${hex(col)},${rgba(col, 0.67)})`, boxShadow: bare ? "none" : "0 4px 14px rgba(0,10,40,.45)",
                opacity: f3(rIn * (1 - dim) * mbLerp(0.75, 1, mbClamp(sp2, 0, 1))),
              }}
            />,
          );
          x0 += bw + gap;
        });
      } else {
        MB_CLIPS.forEach((cl, m) => {
          const w = cl.w * k;
          const sp2 = mbClamp(mbSpring(tAt(aStart) - (aStart + 0.1) - m * 0.06), -0.2, 1.25);
          const wob = Math.sin(tE * 2.2 + m * 1.3) * 4 * (1 - mbClamp(sp2, 0, 1));
          const tx = mbLerp(cl.sx * k, x0, sp2);
          const ty = mbLerp(cl.sy + wob, 0, sp2);
          const rr = mbLerp(cl.sr, 0, sp2);
          const col = cols[cl.c];
          parts.push(
            <div
              key={m}
              style={{
                position: "absolute", left: 0, top: 34, width: w, height: 50, borderRadius: 9,
                background: `linear-gradient(180deg,${hex(col)},${rgba(col, 0.67)})`, boxShadow: bare ? "none" : "0 4px 14px rgba(0,10,40,.45)",
                transform: `translate(${f3(tx)}px,${f3(ty)}px) rotate(${f3(rr)}deg)`,
                opacity: f3(rIn * (1 - dim) * mbLerp(0.75, 1, mbClamp(sp2, 0, 1))),
              }}
            />,
          );
          x0 += w + gap;
        });
      }
      const hp = mbClamp((tAt(aStart) - (aStart + 0.55)) / 0.9, 0, 1);
      const headOp = mbProg(tAt(aStart), aStart + 0.45, 0.15) * rIn * (1 - xe);
      art = (
        <div style={{ position: "absolute", left: 32, right: 32, bottom: 56, height: 120 }}>
          {bigArt !== "bars" && <div style={{ position: "absolute", left: 0, right: 0, top: 58, height: 2, background: "rgba(150,190,255,.22)" }} />}
          {bigArt === "bars" && <div style={{ position: "absolute", left: 0, right: 0, bottom: 10, height: 2, background: "rgba(150,190,255,.22)" }} />}
          {parts}
          <div
            style={{
              position: "absolute", left: 0, top: 12, width: 3, height: 96, background: "#fff", borderRadius: 2, boxShadow: `0 0 10px ${hex(pal.C)}`,
              opacity: f3(headOp), transform: `translateX(${f3(mbLerp(0, x0 - gap, mbInOut(hp)))}px)`,
            }}
          />
        </div>
      );
    }

    return (
      <div
        key={i}
        data-fx-role="group"
        style={{
          position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h, borderRadius: 26, overflow: "hidden", pointerEvents: "auto",
          opacity: f3(op), transform: `translateY(${f3(y)}px) scale(${f3(sc)})`, filter: blur > 0.05 ? `blur(${f3(blur)}px)` : "none",
          boxShadow: shadow, zIndex: a > 0.01 ? 3 : 1,
        }}
      >
        {!bare && <div style={{ position: "absolute", inset: 0, background: "linear-gradient(150deg,rgba(14,26,58,.86),rgba(7,13,32,.88))" }} />}
        <div
          style={{
            position: "absolute", inset: 0, opacity: f3(lit * (bare ? 0.8 : 1)),
            background: `linear-gradient(140deg,${rgba(pal.A, 0.92)} 0%,${rgba(pal.D, 0.9)} 55%,${rgba(mix(pal.D, [10, 22, 70], 0.6), 0.92)} 100%)`,
          }}
        />
        {!bare && (
          <div
            style={{
              position: "absolute", inset: 0, opacity: 0.22,
              backgroundImage: "linear-gradient(rgba(150,190,255,.18) 1px,transparent 1px),linear-gradient(90deg,rgba(150,190,255,.18) 1px,transparent 1px)",
              backgroundSize: "32px 32px",
            }}
          />
        )}
        {!bare && (
          <div
            style={{
              position: "absolute", width: 520, height: 520, margin: "-260px 0 0 -260px", borderRadius: "50%", left: f3(bx), top: f3(by),
              background: `radial-gradient(circle,${rgba(pal.C, 0.55)} 0%,${rgba(pal.A, 0.18)} 40%,${rgba(pal.A, 0)} 70%)`, opacity: f3((0.18 + 0.55 * lit) * op),
            }}
          />
        )}
        <div
          style={{
            position: "absolute", right: 22, bottom: big ? -40 : -Math.round(ghostFs * 0.36), fontFamily: MB_MONO, fontSize: ghostFs, fontWeight: 800, lineHeight: 1,
            color: "transparent", WebkitTextStroke: `2px rgba(190,220,255,${f3(0.1 + 0.1 * lit)})`, letterSpacing: -6,
            transform: `translate(${f3(-a * 14)}px,${f3(-a * 10)}px)`,
          }}
        >
          {pad2(i + 1)}
        </div>
        <div
          style={{
            position: "absolute", top: "-20%", bottom: "-20%", width: "38%",
            background: "linear-gradient(100deg,rgba(255,255,255,0) 0%,rgba(255,255,255,.22) 50%,rgba(255,255,255,0) 100%)",
            opacity: f3(shOn ? Math.sin(sh * Math.PI) : fin.pulse * 0.6),
            left: `${f3(mbLerp(-45, 120, shOn ? mbInOut(sh) : mbProg(tAt(TOUR_END), fin.st, 0.6)))}%`,
          }}
        />
        <div style={{ position: "absolute", inset: 0, ...textLayer }}>
          {icon && (
            <svg
              width={L.isz} height={L.isz} viewBox="0 0 48 48" fill="none" stroke={strokeCol} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"
              style={{
                position: "absolute", top: 24, right: 26, opacity: f3(0.75 + 0.25 * a),
                transform: `translateY(${f3(-bounce * 7)}px) rotate(${f3(bounce * 6)}deg) scale(${f3(1 + a * 0.08)})`,
              }}
            >
              {icon.map((pt, j) => {
                const pj = mbClamp(ip * 1.4 - j * 0.12, 0, 1);
                const common = { pathLength: 1, strokeDasharray: 1, strokeDashoffset: f3(1 - pj) };
                return pt.k === "path" ? (
                  <path key={j} {...common} d={pt.d} />
                ) : pt.k === "circle" ? (
                  <circle key={j} {...common} cx={pt.cx} cy={pt.cy} r={pt.r} />
                ) : (
                  <rect key={j} {...common} x={pt.x} y={pt.y} width={pt.w} height={pt.h} rx={pt.rx} />
                );
              })}
            </svg>
          )}
          {L.tag && (
            <span
              style={{
                position: "absolute", left: 32, top: 30, fontFamily: MB_MONO, fontSize: 17, fontWeight: 700, letterSpacing: 3, padding: "6px 13px", borderRadius: 999,
                lineHeight: "17px", whiteSpace: "nowrap", maxWidth: r.w - 64 - (icon ? L.isz : 0), overflow: "hidden", boxSizing: "border-box",
                color: a > 0.5 ? hex(pal.D) : hex(mix(pal.A, [255, 255, 255], 0.5)),
                background: rgba(mix(pal.A, [255, 255, 255], a), mbLerp(bare ? 0.3 : 0.14, 0.95, a)),
                border: `1px solid ${rgba(mix(pal.A, [255, 255, 255], 0.25), 0.35)}`,
                opacity: f3(cp * (1 - dim)), transform: `translateY(${f3((1 - cp) * 14)}px)`,
              }}
            >
              {L.tag}
            </span>
          )}
          <div
            data-fx-role="item"
            style={{
              position: "absolute", left: 32, right: 30, top: L.titleTop, fontSize: L.title.fs, lineHeight: `${L.tLH}px`, fontWeight: 700, letterSpacing: 1,
              color: "#fff", whiteSpace: "nowrap", textShadow: bare ? undefined : "0 2px 14px rgba(0,8,30,.55)",
              opacity: f3(cp2 * (1 - dim)), transform: `translateY(${f3((1 - cp2) * 20)}px)`,
            }}
          >
            {L.title.lines.map((ln, j) => <div key={j}>{ln}</div>)}
          </div>
          {L.desc.lines.length > 0 && (
            <div
              data-fx-role="item"
              style={{
                position: "absolute", left: 32, right: 30, top: L.descTop, fontSize: L.desc.fs, lineHeight: `${L.dLH}px`, letterSpacing: 0.5, whiteSpace: "nowrap",
                color: `rgba(${Math.round(mbLerp(220, 245, a))},${Math.round(mbLerp(232, 250, a))},255,${f3(descA + (1 - descA) * a)})`,
                opacity: f3(cp3 * (1 - dim)), transform: `translateY(${f3((1 - cp3) * 16)}px)`,
              }}
            >
              {L.desc.lines.map((ln, j) => <div key={j}>{ln}</div>)}
            </div>
          )}
        </div>
        {art}
        {!bare && (
          <div
            style={{
              position: "absolute", inset: 0, borderRadius: 26, boxSizing: "border-box",
              border: `1.5px solid rgba(${Math.round(mbLerp(130, 190, lit))},${Math.round(mbLerp(175, 235, lit))},255,${f3(0.28 + 0.5 * lit)})`,
            }}
          />
        )}
        <div
          style={{
            position: "absolute", left: 32, right: 32, bottom: 20, height: 4, borderRadius: 2, background: "rgba(150,190,255,.14)", overflow: "hidden",
            opacity: f3(mbClamp(a * 1.5, 0, 1) * op),
          }}
        >
          <i
            style={{
              position: "absolute", left: 0, top: 0, bottom: 0, width: `${(pr * 100).toFixed(2)}%`, borderRadius: 2,
              background: `linear-gradient(90deg,${hex(pal.C)},#fff)`, boxShadow: `0 0 10px ${hex(pal.C)}`,
            }}
          />
        </div>
      </div>
    );
  };

  // ── 巡游框:在格子之间滑行 ──
  const frameNode = (() => {
    const fIn = mbOutBack(mbProg(tAt(TOUR0), TOUR0 - 0.05, 0.4));
    const fOut = mbInOut(mbProg(tAt(TOUR_END), TOUR_END, 0.35));
    const fo = mbProg(tAt(TOUR0), TOUR0 - 0.05, 0.25) * (1 - fOut);
    if (fo <= 0.001) return null;
    const k = curK;
    const rB = rects[k];
    const local = (t - (TOUR0 + STEP * k)) * spd;
    let rr = { x: rB.x, y: rB.y, w: rB.w, h: rB.h, moving: 0 };
    if (k > 0 && local < 0.42) {
      const u = mbClamp(local / 0.42, 0, 1);
      const p = 1 - Math.pow(1 - u, 4);
      const q = 1 - Math.pow(1 - u, 3);
      const rA = rects[k - 1];
      let w = mbLerp(rA.w, rB.w, q);
      let h = mbLerp(rA.h, rB.h, q);
      const squash = Math.sin(q * Math.PI) * 0.06; // 途中略微收窄,像被「吸」过去
      w *= 1 - squash;
      h *= 1 - squash;
      const cx = mbLerp(rA.x + rA.w / 2, rB.x + rB.w / 2, p);
      const cy = mbLerp(rA.y + rA.h / 2, rB.y + rB.h / 2, p);
      rr = { x: cx - w / 2, y: cy - h / 2, w, h, moving: 1 - q };
    }
    const grow = (1 - fIn) * 24 + fOut * 18; // 进场从外向内收,退场向外散
    const am = activeAmt(k);
    const lift = 8 * am;
    const scl = 1 + 0.022 * am;
    const pad = 7;
    const w = rr.w * scl + pad * 2 + grow * 2;
    const h = rr.h * scl + pad * 2 + grow * 2;
    const cx = rr.x + rr.w / 2;
    const cy = rr.y + rr.h / 2 - lift;
    const per = 2 * (w + h);
    const C2 = pal.C;
    return (
      <div
        style={{
          position: "absolute", left: f3(cx - w / 2), top: f3(cy - h / 2), width: f3(w), height: f3(h), borderRadius: 30, pointerEvents: "none", zIndex: 5,
          boxSizing: "border-box", opacity: f3(fo), border: `3px solid ${rgba(mix(C2, [255, 255, 255], 0.35), 0.95)}`,
          boxShadow: `0 0 0 1px ${rgba(C2, 0.35)}, 0 0 28px ${rgba(C2, 0.55)}, 0 0 70px ${rgba(pal.A, 0.45)}, inset 0 0 24px ${rgba(C2, 0.25)}`,
        }}
      >
        {[0, 1].map((si) => {
          const d = (((tE * 520 + (si * per) / 2) % per) + per) % per;
          let px: number;
          let py: number;
          if (d < w) [px, py] = [d, 0];
          else if (d < w + h) [px, py] = [w, d - w];
          else if (d < 2 * w + h) [px, py] = [w - (d - w - h), h];
          else [px, py] = [0, h - (d - 2 * w - h)];
          return (
            <span
              key={si}
              style={{
                position: "absolute", width: 14, height: 14, margin: "-7px 0 0 -7px", borderRadius: "50%", background: "#fff",
                boxShadow: `0 0 12px 4px ${rgba(C2, 0.9)}, 0 0 30px 8px ${rgba(pal.A, 0.6)}`,
                left: f3(px - 1.5), top: f3(py - 1.5), opacity: f3(mbClamp(0.5 + 0.5 * rr.moving + 0.3 * Math.sin(tE * 5 + si), 0, 1)),
              }}
            />
          );
        })}
      </div>
    );
  })();

  return (
    <div
      className={`hud mbx hud-anchor hud-anchor--${anchor} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责。
      // 根元素 = 各格的外包围(拖动整组平移);透明空白处不接鼠标,只有各格能点中
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
        ...rootStyle,
        width: Wg * fz,
        height: Hg * fz,
        opacity: 1,
        pointerEvents: "none",
      }}
    >
      <div style={{ position: "relative", width: Wg, height: Hg, fontFamily: MB_FONT, color: "#fff", transformOrigin: "0 0", transform: fz < 1 ? `scale(${fz.toFixed(4)})` : undefined }}>
        {eyebrowNode}
        {list.map(cellNode)}
        {frameNode}
      </div>
    </div>
  );
}

/** 外壳:开了「醒目 · 垫底板」(或精修·无底板)走照搬版,否则原卡一点不变 */
function MagicBento(props: EffectProps<MagicBentoParams>) {
  return useEmph() === "plate" ? <MagicBentoPlate {...props} /> : <MagicBentoClassic {...props} />;
}

export const magicBentoDef: EffectDef<MagicBentoParams> = {
  id: "magic-bento",
  vTier: "half",
  name: "MagicBento",
  description: "便当格卡片墙 · 高亮逐格巡游",
  tags: ["扫过点亮", "逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    cells:
      "CORE,主打亮点,第一格最大,放最重要的|02,亮点二,一句话说明|03,亮点三,一句话说明|04,亮点四,一句话说明|05,亮点五,高亮会挨个巡游",
    spotMs: 1100,
    accent: "blue",
    eyebrow: "全部亮点",
    icons: MB_ICON_DEFAULT,
    bigArt: "blocks",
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
    { key: "cells", label: "格子(标签,标题,描述 用 | 分隔;第1格自动加大)", type: "text" },
    { key: "spotMs", label: "巡游节奏", type: "range", min: 500, max: 3000, step: 100, unit: "ms" },
    { key: "accent", label: "高亮颜色", type: "select", options: ACCENT_OPTIONS },
    { key: "eyebrow", label: "眉题(精修版,可空)", type: "text" },
    { key: "icons", label: "格子图标(精修版,| 分隔按格轮用:star/bolt/layers/target/chart/check/clock/heart/grid/spark/none)", type: "text" },
    {
      key: "bigArt",
      label: "大格示意图(精修版)",
      type: "select",
      options: [
        { label: "散块归位", value: "blocks" },
        { label: "柱子长高", value: "bars" },
        { label: "无", value: "none" },
      ],
    },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: MagicBento,
};

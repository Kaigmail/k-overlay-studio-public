import { useState } from "react";
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo, isVideoSrc, MediaImg } from "./MediaImg";
import { imgRetry } from "./imgRetry";
import { ACCENT_OPTIONS, ACCENT_SWATCH, ACCENT_VAR, THEME_OPTIONS, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, REFLOW_CONTROL, lockFit } from "./accent";

/** 图片槽位上限:改这一个数,参数、控件、布局全跟着走 */
export const PWL_SLOTS = 10;

export interface ProofWallParams {
  theme: "dark" | "light";
  /** 墙贴在哪半边;另半边留给人 */
  side: "left" | "right";
  /** 最多 10 张:网友夸赞截图、复刻成果截图……(图或短视频都行) */
  img1: string;
  img2: string;
  img3: string;
  img4: string;
  img5: string;
  img6: string;
  img7: string;
  img8: string;
  img9: string;
  img10: string;
  /** 每张弹出的秒数(距卡片 start,| 分隔);留空 = 按「弹出间隔」匀速噔噔噔 */
  times: string;
  /** 第一张比卡片 start 晚多久弹(秒) */
  firstAt: number;
  /** 弹出间隔(ms);times 填了就不看这个 */
  stepMs: number;
  /** 墙占屏幕多宽(%);50 = 正好半屏 */
  width: number;
  /** 每张的歪斜幅度(度),0 = 摆正 */
  tilt: number;
  /** 截图怎么塞进格子:cover 填满(细长图会被裁) · contain 完整显示(留边) */
  fit: "cover" | "contain";
  /** 角标(空 = 不显示) */
  tag: string;
  /** 右下角计数:填了就显示「+N」滚上去 */
  countZh: string;
  /** 底部字幕安全区(%画面高) */
  safeBottom: number;
  /** 垫一层暗底(压在亮画面上时要开) */
  bg: "dark" | "none";
  accent: string;
  /** 整墙缩放:面板通用的「卡片大小」滑杆 / 画布上滚轮,都改它 */
  scale?: number;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  __t?: number;
  __start?: number;
}

/**
 * 一张图在 12×12 网格里占哪块:[列起, 行起, 跨列, 跨行]。
 * 按张数换布局,张数越多铺得越满;12 等分能整除 2/3/4 列,横竖都排得开。
 */
const LAYOUTS: Record<number, [number, number, number, number][]> = {
  1: [[1, 1, 12, 12]],
  2: [[1, 1, 12, 6], [1, 7, 12, 6]],
  3: [[1, 1, 12, 6], [1, 7, 6, 6], [7, 7, 6, 6]],
  4: [[1, 1, 6, 6], [7, 1, 6, 6], [1, 7, 6, 6], [7, 7, 6, 6]],
  5: [[1, 1, 8, 6], [9, 1, 4, 6], [1, 7, 4, 6], [5, 7, 4, 6], [9, 7, 4, 6]],
  6: [[1, 1, 6, 4], [7, 1, 6, 4], [1, 5, 6, 4], [7, 5, 6, 4], [1, 9, 6, 4], [7, 9, 6, 4]],
  // 7 = 2 + 2 + 3
  7: [[1, 1, 6, 4], [7, 1, 6, 4], [1, 5, 6, 4], [7, 5, 6, 4], [1, 9, 4, 4], [5, 9, 4, 4], [9, 9, 4, 4]],
  // 8 = 2 + 3 + 3
  8: [[1, 1, 6, 4], [7, 1, 6, 4], [1, 5, 4, 4], [5, 5, 4, 4], [9, 5, 4, 4], [1, 9, 4, 4], [5, 9, 4, 4], [9, 9, 4, 4]],
  // 9 = 3 × 3
  9: [[1, 1, 4, 4], [5, 1, 4, 4], [9, 1, 4, 4], [1, 5, 4, 4], [5, 5, 4, 4], [9, 5, 4, 4], [1, 9, 4, 4], [5, 9, 4, 4], [9, 9, 4, 4]],
  // 10 = 3 + 3 + 2 + 2(后两行放宽格子,横构图的截图落这儿最好看)
  10: [
    [1, 1, 4, 3], [5, 1, 4, 3], [9, 1, 4, 3],
    [1, 4, 4, 3], [5, 4, 4, 3], [9, 4, 4, 3],
    [1, 7, 6, 3], [7, 7, 6, 3],
    [1, 10, 6, 3], [7, 10, 6, 3],
  ],
};

/** 定死的歪斜序列:每张歪的方向不一样,才像"随手贴上去的",但每次渲染都一样(导出可复现) */
const SKEW = [-1, 1.4, -1.8, 0.9, 1.7, -1.2, 1.1, -1.5, 0.7, -0.8];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** 弹出曲线:0.38s 冲到位,中途冲过头一点点,就是那个"噔"的手感 */
function pop(age: number) {
  if (age <= 0) return { k: 0, o: 0 };
  const p = clamp01(age / 0.38);
  const e = 1 - Math.pow(1 - p, 3);
  return { k: e + Math.sin(p * Math.PI) * 0.11, o: clamp01(age / 0.16) };
}

function parseTimes(raw: string, n: number, firstAt: number, stepMs: number): number[] {
  const list = (raw ?? "")
    .split(/[|,，\s]+/)
    .map((x) => Number(x))
    .filter((x) => Number.isFinite(x));
  const step = Math.max(stepMs ?? 260, 60) / 1000;
  return Array.from({ length: n }, (_, i) =>
    Number.isFinite(list[i]) ? list[i] : (firstAt ?? 0) + i * step,
  );
}

/**
 * 截图墙:网友截图一张接一张"噔噔噔"弹出来,弹完拼满半边屏,人在另半边继续说。
 * 和 proof-shot 的区别是**累积**——proof-shot 是翻页,前一张会被换掉;
 * 这张是一张压一张地堆,讲完整面墙都还在,观众看到的是"这么多人"。
 * 用途:好评/私信/复刻成果的社会证明。图少就铺大块,图多就铺满格。
 */
function ProofWallClassic({ params, playToken }: EffectProps<ProofWallParams>) {
  const { side, times, firstAt, stepMs, width, tilt, fit, tag, countZh, safeBottom, bg, accent } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params, playToken);

  const imgs = Array.from({ length: PWL_SLOTS }, (_, i) => (params as any)[`img${i + 1}`])
    .map((s: string) => (s ?? "").trim())
    .filter(Boolean)
    .slice(0, PWL_SLOTS);
  const n = Math.max(imgs.length, 1);
  const cells = LAYOUTS[n] ?? LAYOUTS[PWL_SLOTS];
  const at = parseTimes(times, n, firstAt, stepMs);
  const shown = imgs.length ? at.filter((t) => elapsed >= t).length : 0;

  return (
    <div
      className={`hud pwl pwl--${side} pwl--${fit === "contain" ? "contain" : "cover"} ${entered ? "is-in" : ""}`}
      style={{
        ...offsetVars(params),
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ["--pwl-w" as string]: `${width}%`,
        ["--pwl-safe" as string]: `${safeBottom}%`,
      }}
    >
      {/* 暗底贴着画面边缘不动:整墙缩放/挪位时,压底的渐变不该跟着歪 */}
      {bg === "dark" && <div data-fx-role="decoration" className="pwl-bg" />}
      {/* 墙本体(图 + 角标 + 计数)整体吃「位置微调」和「整体大小」 */}
      <div className="pwl-body">
        <div className="pwl-grid">
          {(imgs.length ? imgs : [""]).map((src, i) => {
            const [c, r, cs, rs] = cells[i] ?? [1, 1, 12, 12];
            const { k, o } = pop(elapsed - at[i]);
            const deg = (SKEW[i % SKEW.length] * (tilt ?? 0)) / 2;
            const isNew = i === shown - 1;
            return (
              <div
                key={i}
                data-fx-role="frame" className={`pwl-cell ${isNew ? "is-new" : ""}`}
                style={{
                  gridColumn: `${c} / span ${cs}`,
                  gridRow: `${r} / span ${rs}`,
                  opacity: o,
                  transform: `translateY(${((1 - Math.min(k, 1)) * 26).toFixed(2)}px) scale(${(0.62 + k * 0.38).toFixed(4)}) rotate(${(deg * Math.min(k, 1)).toFixed(2)}deg)`,
                }}
              >
                {src ? (
                  <MediaImg src={src} className="pwl-img" tStart={params.__start} />
                ) : (
                  <div className="pwl-empty">网友截图(右栏上传,最多 {PWL_SLOTS} 张)</div>
                )}
              </div>
            );
          })}
        </div>
        {tag && <span data-fx-role="label" className="pwl-tag" data-small-text="tag">{tag}</span>}
        {countZh && shown > 0 && (
          <span className="pwl-count">
            <b>{shown}</b>
            {countZh}
          </span>
        )}
      </div>
    </div>
  );
}

// ─────────────── 精修版(醒目:垫底板 / 新动效·无底板)───────────────
// 逐拍照搬参考作品:三列错落瀑布、从中间向四周散开弹出(弹簧回弹 + 从外侧甩进来的旋转)、
// 落地紫光边一闪、每落一张墙上已有的卡被「挤」一下、停留各卡不同相位漂浮、计数同步跳、倒序向外滑出。
// 截图本身不改:按真实比例排(contain 完整显示),只做相框、进退场、编号、停留小动作。

type PwRGB = [number, number, number];
const pwProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const pwCl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const pwOut = (x: number) => 1 - Math.pow(1 - x, 3);
const pwIn = (x: number) => x * x * x;
/** 带回弹的弹簧(参考作品原样) */
const pwSpring = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-7.5 * x) * Math.cos(13 * x));
const f4 = (v: number) => v.toFixed(4);
function pwAcc(accent: string): PwRGB {
  // 引用紫照参考作品用 #a878ff
  const hex = accent === "violet" ? "#a878ff" : /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#a878ff";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const pwMix = (c: PwRGB, to: PwRGB, k: number): PwRGB => c.map((v, i) => Math.round(v + (to[i] - v) * k)) as PwRGB;
const pwRgba = (c: PwRGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const PW_WHITE: PwRGB = [255, 255, 255];
const PW_INK: PwRGB = [10, 8, 14];

const PW_FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
const PW_MONO = '"SF Mono",Menlo,monospace';
const PW_PAD = 8; // 相框边
const PW_CAP = 26; // 相框底部编号条
const PW_GAP = 18; // 卡与卡之间的缝(互不遮挡)
const PW_STAGGER = [0, 22, 8, 16]; // 各列起点错落(参考作品三列 118 / 140 / 126)
const PW_ROTS = [-3.2, 2.4, -1.6, 2.8, -2.2, 1.8, -2.6, 3.0, -1.4, 2.0]; // tilt=2 时就是参考作品的歪斜
const PW_FACE_L = 690; // 横版左墙右缘不过人脸线(默认大小、默认位置)
const PW_FACE_R = 1230; // 横版右墙左缘
const PW_EDGE = 48; // 离画面边
const PW_EMPTY = [1.3, 0.62, 1.0, 0.75, 1.4, 0.6]; // 没传图时的占位比例(编辑台卡库预览)

/** 估字宽:中文按字号,西文按 0.56 字号 */
function pwTextW(s: string, fs: number, ls: number) {
  let w = 0;
  for (const ch of s) w += (/[\x20-\x7e]/.test(ch) ? 0.56 * fs : fs) + ls;
  return w;
}

type PwCard = { x: number; y: number; w: number; h: number; fw: number; fh: number; cx: number; cy: number };

/** 瀑布流:试 1~maxCols 列,图按真实比例(夹在 0.3~2)往最矮的那列落;高放不下就等比缩图(编号条不缩),
 *  取图最宽的那种列数。图少铺大块,图多铺满格,横竖混排都不裁不叠 */
function pwLayout(ratios: number[], X0: number, W: number, Y0: number, H: number, maxCols: number): PwCard[] {
  const rs = ratios.map((r) => pwCl(r, 0.3, 2));
  let best: PwCard[] = [];
  let bestEff = -1;
  for (let c = 1; c <= Math.min(rs.length, maxCols); c++) {
    const slotW = (W - (c - 1) * PW_GAP) / c;
    const iw0 = slotW - 2 * PW_PAD - 2;
    if (iw0 < 40) break;
    const colsH = new Array<number>(c).fill(0);
    const cnt = new Array<number>(c).fill(0);
    const img = new Array<number>(c).fill(0);
    const colOf = rs.map((r) => {
      let k = 0;
      for (let j = 1; j < c; j++) if (colsH[j] < colsH[k] - 0.5) k = j;
      colsH[k] += iw0 * r + PW_PAD + PW_CAP + 2 + PW_GAP;
      cnt[k]++;
      img[k] += iw0 * r;
      return k;
    });
    let f = 1;
    for (let j = 0; j < c; j++) {
      if (!cnt[j]) continue;
      const room = H - (c > 1 ? PW_STAGGER[j % 4] : 0) - cnt[j] * (PW_PAD + PW_CAP + 2) - (cnt[j] - 1) * PW_GAP;
      f = Math.min(f, room / img[j]);
    }
    f = Math.max(f, 0.05);
    const eff = iw0 * f;
    if (eff <= bestEff + 0.5) continue; // 一样大时少分列
    bestEff = eff;
    const ys = Array.from({ length: c }, (_, j) => Y0 + (c > 1 ? PW_STAGGER[j % 4] : 0));
    best = rs.map((r, i) => {
      const col = colOf[i];
      const w = iw0 * f;
      const h = w * r;
      const fw = w + 2 * PW_PAD + 2;
      const fh = h + PW_PAD + PW_CAP + 2;
      const x = X0 + col * (slotW + PW_GAP) + (slotW - fw) / 2;
      const y = ys[col];
      ys[col] += fh + PW_GAP;
      return { x, y, w, h, fw, fh, cx: x + fw / 2, cy: y + fh / 2 };
    });
  }
  return best;
}

/** 弹出顺序:离墙中心最近的先弹,之后每次挑离上一张最远的——从中间向四周散开,像评论越刷越多 */
function pwOrder(cards: PwCard[]): number[] {
  if (!cards.length) return [];
  const mx = cards.reduce((a, c) => a + c.cx, 0) / cards.length;
  const my = cards.reduce((a, c) => a + c.cy, 0) / cards.length;
  const d2 = (a: { cx: number; cy: number }, b: { cx: number; cy: number }) => (a.cx - b.cx) ** 2 + (a.cy - b.cy) ** 2;
  const left = cards.map((_, i) => i);
  let first = 0;
  left.forEach((i) => { if (d2(cards[i], { cx: mx, cy: my }) < d2(cards[first], { cx: mx, cy: my }) - 1) first = i; });
  const out = [first];
  left.splice(left.indexOf(first), 1);
  while (left.length) {
    const last = cards[out[out.length - 1]];
    let k = 0;
    for (let j = 1; j < left.length; j++) if (d2(cards[left[j]], last) > d2(cards[left[k]], last) + 1) k = j;
    out.push(left[k]);
    left.splice(k, 1);
  }
  return out;
}

function ProofWallPlate({ params, playToken }: EffectProps<ProofWallParams>) {
  // 新动效·无底板:去掉压画面的暗纱、角标深色胶囊和投影、相框的深色底和投影;
  // 截图、强调色描边、落地光边、编号、角标圆点保留,字和相框加投影托住
  const bare = usePlateBare();
  const { side, times, firstAt, stepMs, width, tilt, fit, tag, countZh, safeBottom, bg, accent } = params;
  const tp = params as ProofWallParams & { __end?: number; __scale?: number; vTier?: string };
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点(times/firstAt/stepMs)秒数不动,卡点之后的动作按它加快
  const ratio: string = useStageRatio();
  const vertical = ratio === "v";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(tRaw, D));
  const ts = t * spd; // 从卡片开头算起的动作时间(1 倍速秒)
  const OUT = D - 0.5 / spd;
  const right = side === "right";
  const dir = right ? 1 : -1; // 进场从外侧甩进、退场往外侧滑走
  const acc = pwAcc(accent);
  const accL = pwMix(acc, PW_WHITE, 0.45);
  const accG = pwMix(acc, PW_WHITE, 0.15);
  const plateBg = pwMix(PW_INK, acc, 0.06);

  // 截图真实比例:图读到 naturalWidth 再排(读到前按 4:3);视频按 16:9
  const [dims, setDims] = useState<Record<string, number>>({});
  const readDim = (src: string, im: HTMLImageElement | null) => {
    if (!im || !im.complete || !im.naturalWidth || !im.naturalHeight) return;
    const r = im.naturalHeight / im.naturalWidth;
    if (dims[src] !== r) setDims((d) => (d[src] === r ? d : { ...d, [src]: r }));
  };
  const imgs = Array.from({ length: PWL_SLOTS }, (_, i) => (params as any)[`img${i + 1}`])
    .map((s: string) => (s ?? "").trim())
    .filter(Boolean)
    .slice(0, PWL_SLOTS) as string[];
  const empty = imgs.length === 0;
  const ratios = empty ? PW_EMPTY : imgs.map((src) => (isVideoSrc(src) ? 9 / 16 : dims[src] ?? 0.75));
  const N = ratios.length;

  // ── 构图:躲脸只按默认大小、默认位置算;出画按真实 scale / offset 算(离画面边 48) ──
  const s = Math.max(0.2, (Number(params.scale) || 1) * (Number(tp.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const headTop = vertical ? 96 : 44;
  const wPct = pwCl((Number(width) || 50) / 100, 0.2, 0.8);
  let X0: number;
  let X1: number;
  // 锁住版式(默认):墙宽高按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽/多高重新排
  const reflow = !!params.reflowOnDrag;
  const oxL = reflow ? ox : 0;
  // 拖动后能放下的墙宽(只看出画)
  const roomW = !right ? (SW - PW_EDGE - ox - PW_EDGE) / s : (SW - PW_EDGE + ox - PW_EDGE) / s;
  const roomW0 = (SW - 2 * PW_EDGE) / s;
  if (!right) {
    X0 = PW_EDGE;
    X1 = vertical ? SW - PW_EDGE : Math.min(SW * wPct, PW_FACE_L);
    X1 = Math.min(X1, X0 + (SW - PW_EDGE - oxL - X0) / s); // 缩放原点在墙左上角,右缘 = X0 + ox + W·s
  } else {
    X1 = SW - PW_EDGE;
    X0 = vertical ? PW_EDGE : Math.max(SW * (1 - wPct), PW_FACE_R);
    X0 = Math.max(X0, X1 - (X1 + oxL - PW_EDGE) / s); // 右墙从右缘放大,左缘 = X1 + ox − W·s
  }
  const W = Math.max(120, X1 - X0);
  if (right) X0 = X1 - W;
  else X1 = X0 + W;

  // 角标「中文 · EN」拆两段排;太长先换行(最多两行)再缩字
  const tagRaw = (tag ?? "").trim();
  const cut = tagRaw.search(/\s*[·・]\s*/);
  const zh = cut > 0 ? tagRaw.slice(0, cut).trim() : tagRaw;
  const en = cut > 0 ? tagRaw.slice(cut).replace(/^\s*[·・]\s*/, "").trim() : "";
  const countLab = (countZh ?? "").trim();
  const hasCount = countLab !== "" && !empty;
  const countW = hasCount ? 132 + pwTextW(countLab, 14, 0) : 0;
  const tagAvail = Math.max(160, W - (hasCount ? countW + 32 : 0));
  const zhW = pwTextW(zh, 22, 1);
  const enW = en ? pwTextW(en, 15, 2.5) : 0;
  const tagW1 = 14 + 10 + 12 + zhW + (en ? 12 + 10 + 12 + enW : 0) + 18 + 2;
  const tagOne = tagW1 <= tagAvail;
  const txtAvail = tagAvail - 14 - 10 - 12 - 18 - 2;
  let zhFs = 22;
  let zhLines = 1;
  if (!tagOne && zhW > txtAvail) {
    zhLines = 2;
    if (zhW > txtAvail * 2 * 0.92) zhFs = Math.max(18, (22 * txtAvail * 2 * 0.92) / zhW);
  }
  const enLines = !tagOne && en ? (enW > txtAvail ? 2 : 1) : 1;
  const tagH = !zhW ? 0 : tagOne ? 44 : 20 + zhLines * zhFs * 1.3 + (en ? 4 + enLines * 15 * 1.45 : 0);
  const headH = Math.max(tagH, hasCount ? 44 : 0);
  const Y0 = headTop + (headH > 0 ? headH + 30 : 30);
  let Ybot = vertical ? ((tp.vTier ?? "still") === "full" ? SH * (1 - (safeBottom ?? 12) / 100) : 900) : SH * (1 - (safeBottom ?? 12) / 100);
  const YbotAt = (y: number) => Math.min(Ybot, headTop + (SH - PW_EDGE - y - headTop) / s); // 从上沿往下长,底边不出画
  const YbotR = YbotAt(oy);
  Ybot = reflow ? YbotR : YbotAt(0);
  const H = Math.max(120, Ybot - Y0);
  const fitX = Math.min(lockFit(reflow, roomW, roomW0, W), lockFit(reflow, YbotR - headTop, Ybot - headTop, Ybot - headTop));

  const cards = pwLayout(ratios, X0, W, Y0, H, vertical ? 4 : 3 + (N >= 10 ? 1 : 0));
  const order = pwOrder(cards);
  const at = parseTimes(times, N, firstAt, stepMs);
  const rank = new Array<number>(N).fill(0);
  order.forEach((ci, n) => { rank[ci] = n; });
  const t0 = rank.map((n) => at[n]); // 第 n 个弹出的那张,用第 n 个弹出时刻
  const midX = (X0 + X1) / 2;

  // 底纱
  const vIn = pwOut(pwCl(ts / 0.35));
  const vOut = 1 - pwOut(pwProg(t, D - 0.32 / spd, D - 0.02 / spd));
  // 角标 / 计数
  const tA = pwCl(ts / 0.18);
  const tOut = pwIn(pwProg(t, D - 0.28 / spd, D - 0.02 / spd));
  const sp = pwSpring(ts * 1.6);
  const tagTf = `translateX(${(dir * (40 * (1 - pwCl(sp)) + 60 * tOut)).toFixed(2)}px) scale(${f4(0.92 + 0.08 * pwCl(sp, 0, 1.2))})`;
  const landed = empty ? 0 : t0.filter((a) => t >= a + 0.06 / spd).length;
  const cIn = pwOut(pwCl((ts - 0.1) / 0.3));
  // 每张新卡落地,已在墙上的卡被轻轻「挤」一下
  let bump = 0;
  t0.forEach((a) => {
    const d = (t - a) * spd - 0.1;
    if (d > 0 && d < 0.5) bump += Math.exp(-d * 14) * Math.sin(d * 30);
  });

  const textShadow: CSSProperties = bare ? { filter: BARE_SHADOW } : {};
  const pad2 = (v: number) => String(v).padStart(2, "0");
  const origin = `${right ? X1 : X0}px ${headTop}px`;

  return (
    <div
      className="hud pwl-plate"
      // opacity:1 盖掉编辑台通用的末尾淡出,退场由照搬的倒序滑出负责
      style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", opacity: 1, fontFamily: PW_FONT, ...offsetVars(params), ["--hud-acc" as string]: ACCENT_VAR[accent] }}
    >
      {/* 暗纱贴着画面边缘不动(整墙缩放/挪位时不跟着歪),到脸前已完全透明 */}
      {bg === "dark" && !bare && (
        <div
          data-fx-role="decoration"
          style={{
            position: "absolute",
            ...(vertical
              ? { left: 0, top: 0, width: SW, height: Math.min(SH, Ybot + 220) }
              : { top: 0, height: SH, width: Math.min(SW, (right ? SW - X0 : X1) + 210), ...(right ? { right: 0 } : { left: 0 }) }),
            opacity: f4(vIn * vOut),
            background: `linear-gradient(${vertical ? 180 : right ? 270 : 90}deg, ${pwRgba(plateBg, 0.62)} 0%, ${pwRgba(plateBg, 0.5)} 45%, ${pwRgba(plateBg, 0.18)} 68%, ${pwRgba(plateBg, 0)} 80%)`,
          }}
        />
      )}
      {/* 墙本体:吃「位置微调」和「卡片大小」,从墙的上沿贴边那角放大 */}
      <div style={{ position: "absolute", inset: 0, transformOrigin: origin, transform: `translate(var(--hud-ox, 0px), var(--hud-oy, 0px)) scale(var(--hud-scale, 1))${fitX < 1 ? ` scale(${fitX.toFixed(4)})` : ""}` }}>
        {(zh || hasCount) && (
          <div style={{ position: "absolute", top: headTop, left: X0, width: W, display: "flex", alignItems: "flex-start", gap: 32, flexDirection: right ? "row-reverse" : "row" }}>
            {zh && (
              <div
                data-fx-role="label"
                data-small-text="tag"
                style={{
                  display: "flex", alignItems: tagOne ? "center" : "flex-start", gap: 12, flex: "none",
                  height: tagOne ? 44 : undefined, maxWidth: tagAvail, boxSizing: "border-box",
                  padding: tagOne ? "0 18px 0 14px" : "10px 18px 10px 14px",
                  borderRadius: 10,
                  background: bare ? undefined : pwRgba(pwMix(PW_INK, acc, 0.08)),
                  border: bare ? "1px solid transparent" : `1px solid ${pwRgba(acc, 0.45)}`,
                  boxShadow: bare ? undefined : "0 8px 24px rgba(0,0,0,0.35)",
                  transformOrigin: right ? "right center" : "left center",
                  opacity: f4(tA * (1 - tOut)),
                  transform: tagTf,
                  whiteSpace: tagOne ? "nowrap" : "normal",
                  ...textShadow,
                }}
              >
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: pwRgba(acc), boxShadow: `0 0 12px ${pwRgba(acc)}`, flex: "none", marginTop: tagOne ? 0 : zhFs * 0.65 - 5 }} />
                <span style={{ display: "flex", flexDirection: tagOne ? "row" : "column", alignItems: tagOne ? "center" : "flex-start", gap: tagOne ? 12 : 4, minWidth: 0 }}>
                  <span style={{ color: "#fff", fontSize: zhFs, fontWeight: 700, letterSpacing: 1, lineHeight: 1.3, lineBreak: "strict", overflowWrap: "normal" }}>{zh}</span>
                  {en && tagOne && <span style={{ color: pwRgba(acc), fontSize: 20, fontWeight: 700 }}>·</span>}
                  {en && (
                    <span style={{ color: pwRgba(accL), fontSize: 15, fontWeight: 600, letterSpacing: 2.5, lineHeight: 1.45, fontFamily: '"Helvetica Neue",Arial,sans-serif' }}>{en}</span>
                  )}
                </span>
              </div>
            )}
            {hasCount && (
              <div
                style={{
                  height: 44, display: "flex", alignItems: "baseline", gap: 6, whiteSpace: "nowrap", flex: "none",
                  opacity: f4(cIn * (1 - tOut)),
                  transform: `translateX(${(dir * (20 * (1 - cIn) + 50 * tOut)).toFixed(2)}px)`,
                  ...textShadow,
                }}
              >
                <span style={{ fontFamily: PW_MONO, fontSize: 34, fontWeight: 700, color: "#fff", lineHeight: "44px", fontVariantNumeric: "tabular-nums" }}>{pad2(landed)}</span>
                <span style={{ fontFamily: PW_MONO, fontSize: 18, color: pwRgba(pwMix(acc, PW_WHITE, bare ? 0.7 : 0.55)) }}>/ {pad2(N)}</span>
                <span style={{ fontSize: 14, color: pwRgba(pwMix(acc, PW_WHITE, bare ? 0.8 : 0.62)), marginLeft: 4 }}>{countLab}</span>
              </div>
            )}
          </div>
        )}
        {cards.map((c, i) => {
          const n = rank[i];
          const d = (t - t0[i]) * spd; // 卡点之后的流逝秒数(1 倍速计)
          if (d <= 0) return null;
          const sv = pwSpring(d * 1.9);
          const cs = c.cx < midX ? -1 : 1;
          const rot = (PW_ROTS[i % PW_ROTS.length] * (Number(tilt) || 0)) / 2;
          let sc = 0.55 + 0.45 * sv;
          let ry = rot + (1 - sv) * 9 * cs;
          let ty = (1 - sv) * 46;
          let tx = (1 - sv) * -18 * cs;
          let op = pwCl(d / 0.08);
          // 停留:轻微呼吸漂浮(各卡相位不同)
          const settle = pwCl((d - 0.45) / 0.3);
          ty += Math.sin(ts * 2.3 + i * 1.7) * 2.2 * settle;
          ry += Math.sin(ts * 1.7 + i) * 0.35 * settle;
          if (d > 0.35) sc += bump * 0.008;
          // 退场:按落地倒序逐张往外侧下方滑出
          const xo = pwIn(pwProg(t, OUT + ((N - 1 - n) * 0.022) / spd, OUT + ((N - 1 - n) * 0.022 + 0.3) / spd));
          if (xo > 0) {
            op *= 1 - xo;
            ty += xo * 60;
            tx += dir * xo * 90;
            sc *= 1 - 0.12 * xo;
            ry += dir * xo * 6;
          }
          // 落地光边一闪
          const g = d < 0.05 ? 0 : Math.exp(-(d - 0.05) * 6.5) * (1 - xo);
          const src = imgs[i];
          const media: CSSProperties = { position: "absolute", left: 0, top: 0, width: "100%", height: "100%", objectFit: fit === "cover" ? "cover" : "contain", display: "block" };
          return (
            <div
              key={i}
              data-fx-role="frame"
              style={{
                position: "absolute", left: c.x, top: c.y, width: c.fw, height: c.fh, boxSizing: "border-box",
                padding: `${PW_PAD}px ${PW_PAD}px 0 ${PW_PAD}px`, borderRadius: 10,
                background: bare ? undefined : pwRgba(plateBg),
                border: `1px solid ${pwRgba(acc, bare ? 0.6 : 0.38)}`,
                boxShadow: bare ? undefined : "0 14px 34px rgba(0,0,0,0.45)",
                filter: bare ? BARE_SHADOW : undefined,
                transformOrigin: "50% 50%", zIndex: 10 + n, pointerEvents: "auto",
                opacity: f4(op),
                transform: `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) rotate(${ry.toFixed(3)}deg) scale(${f4(sc)})`,
              }}
            >
              <div style={{ position: "relative", width: c.w, height: c.h, overflow: "hidden", borderRadius: 5, background: empty ? "#e9e8ef" : "rgba(8,6,12,0.85)" }}>
                {empty ? (
                  <div style={{ position: "absolute", inset: "12% 10%", display: "flex", flexDirection: "column", gap: "9%" }}>
                    {[0.62, 0.9, 0.74, 0.84].map((w, j) => (
                      <div key={j} style={{ height: 8, width: `${w * 100}%`, borderRadius: 4, background: j === 0 ? pwRgba(acc, 0.55) : "rgba(20,16,30,0.14)" }} />
                    ))}
                  </div>
                ) : isVideoSrc(src) ? (
                  <FxVideo src={src} tStart={params.__start} loop style={media} />
                ) : (
                  <img src={src} alt="" style={media} ref={(el) => readDim(src, el)} onLoad={(e) => readDim(src, e.currentTarget)} onError={imgRetry(src)} />
                )}
              </div>
              <div style={{ height: PW_CAP, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 2px" }}>
                <span style={{ width: 14, height: 3, borderRadius: 2, background: pwRgba(acc, 0.7) }} />
                <b style={{ color: pwRgba(bare ? accL : acc), fontFamily: PW_MONO, fontWeight: 700, fontSize: 12 }}>#{pad2(n + 1)}</b>
              </div>
              <div
                style={{
                  position: "absolute", inset: -2, borderRadius: 11, border: `2px solid ${pwRgba(accG)}`, pointerEvents: "none",
                  boxShadow: `0 0 26px ${pwRgba(acc)}, inset 0 0 18px ${pwRgba(acc, 0.5)}`,
                  opacity: f4(g),
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ProofWall(props: EffectProps<ProofWallParams>) {
  return useEmph() === "plate" ? <ProofWallPlate {...props} /> : <ProofWallClassic {...props} />;
}

export const proofWallDef: EffectDef<ProofWallParams> = {
  id: "proof-wall",
  name: "ProofWall",
  description: "截图墙 · 网友截图一张张弹出来,越堆越多,拼满半边屏",
  tags: ["堆叠累积", "滚动计数"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    side: "left",
    img1: "",
    img2: "",
    img3: "",
    img4: "",
    img5: "",
    img6: "",
    img7: "",
    img8: "",
    img9: "",
    img10: "",
    times: "",
    firstAt: 0.15,
    stepMs: 260,
    width: 50,
    tilt: 2,
    fit: "cover",
    tag: "网友反馈 · FEEDBACK",
    countZh: " 条好评",
    safeBottom: 12,
    bg: "dark",
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "side",
      label: "贴哪半边",
      type: "select",
      options: [
        { label: "左半屏", value: "left" },
        { label: "右半屏", value: "right" },
      ],
    },
    { key: "img1", label: "截图 1", type: "text" },
    { key: "img2", label: "截图 2", type: "text" },
    { key: "img3", label: "截图 3", type: "text" },
    { key: "img4", label: "截图 4", type: "text" },
    { key: "img5", label: "截图 5", type: "text" },
    { key: "img6", label: "截图 6", type: "text" },
    { key: "img7", label: "截图 7", type: "text" },
    { key: "img8", label: "截图 8", type: "text" },
    { key: "img9", label: "截图 9", type: "text" },
    { key: "img10", label: "截图 10", type: "text" },
    { key: "times", label: "每张弹出秒(| 分隔;留空 = 匀速)", type: "text" },
    { key: "firstAt", label: "第一张晚多久弹", type: "range", min: 0, max: 4, step: 0.05, unit: "s" },
    { key: "stepMs", label: "弹出间隔(times 填了就无效)", type: "range", min: 80, max: 900, step: 20, unit: "ms" },
    { key: "width", label: "墙占屏宽", type: "range", min: 34, max: 62, step: 1, unit: "%" },
    { key: "tilt", label: "歪斜幅度", type: "range", min: 0, max: 8, step: 0.5, unit: "°" },
    {
      key: "fit",
      label: "截图怎么塞进格子",
      type: "select",
      options: [
        { label: "填满(细长图会被裁)", value: "cover" },
        { label: "完整显示(留边)", value: "contain" },
      ],
    },
    { key: "tag", label: "角标(空 = 不显示)", type: "text" },
    { key: "countZh", label: "计数后缀(空 = 不显示 +N)", type: "text" },
    { key: "safeBottom", label: "底部字幕安全区", type: "range", min: 0, max: 26, step: 1, unit: "%" },
    {
      key: "bg",
      label: "暗底",
      type: "select",
      options: [
        { label: "垫一层暗底", value: "dark" },
        { label: "不垫", value: "none" },
      ],
    },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: ProofWall,
};

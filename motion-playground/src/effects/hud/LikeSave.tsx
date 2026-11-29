import type { EffectDef, EffectProps } from "../types";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { ACCENT_OPTIONS, ACCENT_SWATCH, ACCENT_VAR, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, THEME_OPTIONS, REFLOW_CONTROL } from "./accent";
import { clamp01, easeOut, hash, secList, spring } from "./libraryKinetic";
import { hasVecIcon, VecIcon } from "./vecIcons";

export interface LikeSaveParams {
  theme: "dark" | "light";
  position: "left" | "center";
  likeLabel: string;
  saveLabel: string;
  /** 卡点(相对本卡 start,秒):点赞 | 收藏 */
  times: string;
  accent: string;
  /** 新动效:第一颗图标(heart/star 或矢量图标名;其他字原样显示,如 emoji) */
  likeIcon?: string;
  /** 新动效:第二颗图标;和「第二颗下的字」都留空就只出一颗 */
  saveIcon?: string;
  /** 新动效:点中后飘起的小字(留空不飘) */
  bumpText?: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  __start?: number;
}

const HEART = "M12 21s-7.6-4.7-9.7-9.3C.8 8.3 3 4.4 6.7 4.4c2.1 0 3.6 1.1 4.5 2.6.9-1.5 2.4-2.6 4.5-2.6 3.7 0 5.9 3.9 4.4 7.3C19.6 16.3 12 21 12 21z";
const STAR = "M12 2.6l2.9 6.1 6.7.8-4.9 4.6 1.3 6.6L12 17.4l-6 3.3 1.3-6.6-4.9-4.6 6.7-.8z";
const BITS = 10;
const px = (v: number) => `${v.toFixed(1)}px`;

/** 一颗按钮:念到时图标一压一弹、填上颜色、迸碎片、飘出 +1 */
function Btn({ t, at, path, fill, label }: { t: number; at: number; path: string; fill: string; label: string }) {
  const T = t - at;
  const on = T >= 0;
  // 点下前轻轻一缩(蓄力),点下后回弹过冲
  const s = on ? 1 + 0.32 * Math.exp(-7 * T) * Math.cos(18 * T) : T > -0.1 ? 0.9 : 1;
  const ring = on ? easeOut(clamp01(T / 0.5)) : 0;
  return (
    <span className="lks-btn">
      <span className="lks-disc" style={{ transform: `scale(${s.toFixed(3)})` }}>
        <svg viewBox="0 0 24 24" width="84" height="84" aria-hidden>
          <path d={path} fill={on ? fill : "none"} stroke={on ? fill : "currentColor"} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      </span>
      {on && T < 0.6 && (
        <>
          <i className="lks-ring" style={{ borderColor: fill, opacity: 1 - ring, transform: `scale(${(0.8 + ring * 0.9).toFixed(3)})` }} />
          <span className="lks-fx" aria-hidden>
            {Array.from({ length: BITS }, (_, m) => {
              const th = (m / BITS) * Math.PI * 2 + hash(m + 3) * 0.5;
              const v = 150 + hash(m + 11) * 120;
              return (
                <i
                  key={m}
                  className="lks-bit"
                  style={{ background: fill, opacity: 1 - T / 0.6, transform: `translate(${px(Math.cos(th) * v * T)}, ${px(Math.sin(th) * v * T)})` }}
                />
              );
            })}
          </span>
        </>
      )}
      {on && T < 1.1 && (
        <b className="lks-plus" style={{ color: fill, opacity: clamp01(1 - (T - 0.6) / 0.5), transform: `translateY(${px(-70 * easeOut(clamp01(T / 0.8)))})` }}>
          +1
        </b>
      )}
      <span data-fx-role="label" className="lks-label">{label}</span>
    </span>
  );
}

/**
 * 点赞收藏:两颗圆钮滑进来,念到「点赞」心形变红弹一下,念到「收藏」星星变黄弹一下,
 * 各自迸碎片、飘 +1。全部按时间轴逐帧算,预览和导出同一时间点画面一致。
 */
function LikeSaveClassic({ params, playToken }: EffectProps<LikeSaveParams>) {
  const { position, likeLabel, saveLabel, accent } = params;
  const t = useCardElapsed(params, playToken);
  const [likeAt = 0.4, saveAt = 0.9] = secList(params.times);
  const inP = spring(t, 11, 16);
  return (
    <div
      data-fx-role="group"
      className={`hud lks hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="lks-row" style={{ opacity: clamp01(t / 0.15), transform: `translateY(${px((1 - inP) * 60)})` }}>
        <Btn t={t} at={likeAt} path={HEART} fill="#ff3b5c" label={likeLabel} />
        <Btn t={t} at={saveAt} path={STAR} fill="#ffc53d" label={saveLabel} />
      </div>
    </div>
  );
}

/* ════════ 醒目=垫底板:逐拍照搬参考作品(深色圆角底板 + 手指依次点中两颗圆钮) ════════
   版面全按参考作品的 1x 尺寸写,整体放大 LK_U 倍(字大一档)。 */
const LK_U = 1.25;
const LK_FACE_X = 700; // 横版人脸左缘约 720:左锚卡右缘不越过,右锚对称(左缘 ≥ 1220)
const LK_V_MARGIN = 48; // 竖版 / 拖动后离画面边至少留的边
const LK_SAFE = 0.96; // 字宽是估算的,留一点余量
const LK_PAD = 40; // 底板左右内边距(参考作品 1x)
const LK_GAP = 52; // 两颗按钮之间
const LK_BTN = 120; // 圆钮直径
const LK_FS = 27; // 标签字号(1x)
const LK_FS_MIN = 30 / LK_U; // 放大后不小于 30px
const LK_HEART = "M12 20.6s-7.3-4.5-9.4-9C1.2 8.3 3.2 4.6 6.8 4.6c2 0 3.5 1 5.2 2.9 1.7-1.9 3.2-2.9 5.2-2.9 3.6 0 5.6 3.7 4.2 7-2.1 4.5-9.4 9-9.4 9z";
const LK_STAR = "M12 2.8l2.85 5.95 6.55.85-4.8 4.55 1.25 6.5L12 17.45 6.15 20.65l1.25-6.5L2.6 9.6l6.55-.85z";

// ---------- 参考作品的数学工具(原样搬) ----------
const lkClamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lkSeg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : lkClamp((t - a) / (b - a), 0, 1)); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const lkOut = (x: number) => 1 - Math.pow(1 - x, 3);
const lkIn = (x: number) => x * x * x;
const lkInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lkBack = (x: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
const lkLerp = (a: number, b: number, k: number) => a + (b - a) * k;
type LkRgba = [number, number, number, number];
const lkMix = (c1: LkRgba, c2: LkRgba, k: number) =>
  `rgba(${Math.round(lkLerp(c1[0], c2[0], k))},${Math.round(lkLerp(c1[1], c2[1], k))},${Math.round(lkLerp(c1[2], c2[2], k))},${lkLerp(c1[3], c2[3], k).toFixed(3)})`;
type LkRgb = [number, number, number];
const lkRgba = (c: LkRgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const lkHex = (h: string): LkRgb => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lkTint = (c: LkRgb, k: number): LkRgb => c.map((v) => Math.round(v + (255 - v) * k)) as LkRgb;

/** 强调色的几档:没选色时照参考作品原值,其他色按同样的明暗关系推 */
function lkPalette(accent: string) {
  if (!(/^#[0-9a-fA-F]{6}$/.test(accent) || ACCENT_SWATCH[accent])) {
    return { base: lkHex("#ff8a2e"), light: lkHex("#ffb062"), deep: lkHex("#f2641a"), spark: lkHex("#ffa24d"), label: [255, 160, 82] as LkRgb, edge: [255, 170, 100] as LkRgb };
  }
  const base = lkHex(/^#/.test(accent) ? accent : ACCENT_SWATCH[accent]);
  return { base, light: lkTint(base, 0.32), deep: base.map((v, i) => Math.round(v * [0.95, 0.73, 0.57][i])) as LkRgb, spark: lkTint(base, 0.15), label: lkTint(base, 0.2), edge: lkTint(base, 0.3) };
}

// ---------- 标签排版:太长先断成两行,还放不下再缩字号 ----------
const LK_NO_HEAD = /^[，。、！？：；,.!?:;)）」』”’》]/;
const lkCharW = (c: string) => (/[\u2E80-\uFFEF]/.test(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : 0.56);
const lkLS = (fs: number) => (4 * fs) / LK_FS; // 字距随字号走
function lkLineW(line: string, fs: number) {
  const cs = Array.from(line);
  return cs.reduce((w, c) => w + lkCharW(c) * fs, 0) + cs.length * lkLS(fs);
}
/** 断开点:英文单词/数字连在一起不拆,其余逐字可断 */
function lkTokens(text: string) {
  return text.match(/[A-Za-z0-9'’\-+.%]+|\s+|./gu) ?? [];
}
/** 一个标签的两种排法:一行;最均衡的两行(行首不放标点,同样宽时前一行多放) */
function lkLabelOptions(text: string, fs: number) {
  const one = text.trim();
  const opts: { lines: string[]; w: number }[] = [{ lines: [one], w: lkLineW(one, fs) }];
  const tk = lkTokens(one);
  let best: { lines: string[]; w: number } | null = null;
  for (let k = 1; k < tk.length; k++) {
    const a = tk.slice(0, k).join("").trim();
    const b = tk.slice(k).join("").trim();
    if (!a || !b || LK_NO_HEAD.test(b)) continue;
    const w = Math.max(lkLineW(a, fs), lkLineW(b, fs));
    if (!best || w <= best.w) best = { lines: [a, b], w };
  }
  if (best && best.w < opts[0].w) opts.push(best);
  return opts;
}
/** 一个或两个标签一起排:先换行、再缩字号;返回字号、各自的行、各列宽(列宽 ≥ 圆钮) */
function lkLayout(labels: string[], avail: number) {
  const col = (w: number) => Math.max(LK_BTN, Math.ceil(w) + 4);
  let last: { fs: number; lines: string[][]; cols: number[] } | null = null;
  for (let fs = LK_FS; fs >= LK_FS_MIN - 0.01; fs -= 0.5) {
    const opts = labels.map((l) => lkLabelOptions(l, fs));
    let combos: { pick: { lines: string[]; w: number }[]; n: number; sum: number }[] = [{ pick: [], n: 0, sum: 0 }];
    for (const os of opts) combos = combos.flatMap((c) => os.map((o) => ({ pick: [...c.pick, o], n: c.n + o.lines.length, sum: c.sum + col(o.w) })));
    combos.sort((x, y) => x.n - y.n || x.sum - y.sum);
    const ok = combos.find((c) => c.sum <= avail);
    const pick = ok ?? combos.reduce((m, c) => (c.sum < m.sum ? c : m));
    last = { fs, lines: pick.pick.map((o) => o.lines), cols: pick.pick.map((o) => col(o.w)) };
    if (ok) return last;
  }
  return last!; // 极端长:最小字号、两行,外面再整体缩小
}

/** 卡(放大前、缩放前)最大宽。人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:拉大就真的变大、拖开就锁住卡宽只平移;
 *  出画按真实 scale、offsetX 算 */
function lkMaxW(vertical: boolean, position: string, s: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  if (position !== "left" && position !== "right") return (SW - 2 * LK_V_MARGIN - 2 * Math.abs(ox)) / Math.max(0.2, s);
  const face = vertical ? LK_V_MARGIN : SW - LK_FACE_X;
  return Math.min(lkWidthWithin(SW, position, 1, 0, face), lkWidthWithin(SW, position, s, ox, LK_V_MARGIN));
}
/** 卡的远端边不越过离画面边 limit 的那条线时允许的最大宽(.hud-anchor 左右锚点离边 120px) */
function lkWidthWithin(SW: number, position: string, scale: number, ox: number, limit: number) {
  const edge = 120;
  const s = Math.max(0.2, scale);
  if (position !== "right") return (SW - limit - edge - ox) / s; // 左锚:缩放原点在左边
  return (SW - edge + ox - limit) / s; // 右锚:缩放原点在右边(右缘固定往左长)
}

/** 圆钮里的图标:heart / star 空心→实心(原作做法);矢量图标名用线稿;其他字原样显示 */
function lkGlyph(name: string, f: number) {
  const key = name.toLowerCase();
  const path = key === "heart" ? LK_HEART : key === "star" ? LK_STAR : "";
  if (path) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden width={58} height={58} style={{ overflow: "visible" }}>
        <path d={path} fill="none" stroke="#fff" strokeWidth="1.7" strokeLinejoin="round" opacity={(1 - f).toFixed(3)} />
        <path d={path} fill="#fff" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" opacity={f.toFixed(3)} />
      </svg>
    );
  }
  if (hasVecIcon(name)) return <VecIcon name={name} size={58} />;
  return <span style={{ fontSize: 46, fontWeight: 800, whiteSpace: "nowrap" }}>{name}</span>;
}

function LikeSavePlate({ params, playToken }: EffectProps<LikeSaveParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板(渐变底、投影、描边、顶部暖光),圆钮/光晕/字留着,靠投影托字
  const { position, likeLabel, saveLabel, accent } = params;
  const t0 = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const EXIT = fin ? DUR - 0.5 / spd : Infinity;
  const t = Math.max(0, Math.min(fin ? DUR : Infinity, t0));
  const [likeAt = 0.4, saveAt = 0.9] = secList(params.times);
  // 以锚点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => lkSeg(t, a + o / spd, a + (o + d) / spd);
  // 锚点 a 之后动作内部的流逝秒数(按 1 倍速计)
  const D = (a: number) => (t - a) * spd;
  const pal = lkPalette(accent);
  // 图标:heart / star 用原作的形状,其他矢量名查图标库,再不认识就原样当字显示;第二颗的图标和字都空就只出一颗
  const icon1 = (params.likeIcon ?? "heart").trim() || "heart";
  const icon2 = (params.saveIcon ?? "star").trim();
  const two = Boolean(icon2 || (saveLabel ?? "").trim());
  const bump = params.bumpText ?? "+1";

  // ── 排版 ──
  const s = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  // 锁住版式(默认):按钮排版按没拖动时的宽算,拖到哪样子都不变,出画只靠下面整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const fitMaxW = (lkMaxW(vertical, position, s, params.offsetX ?? 0) * LK_SAFE) / LK_U;
  const maxW = params.reflowOnDrag ? fitMaxW : (lkMaxW(vertical, position, s, 0) * LK_SAFE) / LK_U;
  const nB = two ? 2 : 1;
  const lay = lkLayout(two ? [likeLabel || "", saveLabel || ""] : [likeLabel || ""], Math.max(nB * LK_BTN, maxW - 2 * LK_PAD - (nB - 1) * LK_GAP));
  const LH = lay.fs * 1.35;
  const nL = Math.max(...lay.lines.map((l) => (l.join("") ? l.length : 0)));
  const W = LK_PAD * 2 + (nB - 1) * LK_GAP + lay.cols.reduce((a, b) => a + b, 0);
  const H = Math.round(Math.max(236, 168 + nL * LH + 32));
  const fitZ = W > fitMaxW ? Math.max(60, fitMaxW) / W : 1; // 极端长内容或拖到边上才整体缩小
  const Z = LK_U * fitZ;
  const colX = [LK_PAD, LK_PAD + lay.cols[0] + LK_GAP];
  const BTN = [
    { key: "like", label: lay.lines[0], T: likeAt, x: colX[0] + (lay.cols[0] - LK_BTN) / 2, cx: colX[0], cw: lay.cols[0], icon: icon1 },
    ...(two ? [{ key: "save", label: lay.lines[1], T: saveAt, x: colX[1] + (lay.cols[1] - LK_BTN) / 2, cx: colX[1], cw: lay.cols[1], icon: icon2 }] : []),
  ];
  const lastAt = two ? saveAt : likeAt; // 最后一下点中的时刻(只有一颗时手指点完就滑走)

  // 竖直落位:横版居中会压脸 → 默认位置时整块挪到人脸下方(y≥712);再防出画(用真实偏移)
  const stageH = vertical ? 1920 : 1080;
  const Hs = H * Z * s;
  const vTop = vertical && (extra.vTier ?? "still") === "half"; // 竖版半让档从顶部挂(top 96)
  const oy = params.offsetY ?? 0;
  const cy0 = vTop ? 96 + Hs / 2 : stageH / 2;
  const H1 = H * Z; // 躲脸只按默认大小(scale=1)算,拉大就围绕原中心真的变大
  const faceShift = !vertical && position === "center" ? Math.max(0, 712 - (stageH / 2 - H1 / 2)) : 0;
  const top = cy0 - Hs / 2 + faceShift + oy;
  const guard = top < 24 ? 24 - top : top + Hs > stageH - 24 ? stageH - 24 - (top + Hs) : 0;
  const shiftY = faceShift + guard;

  // ── 底板 ──
  const inK = P(0, 0, 0.16);
  const outK = fin ? lkInOut(P(EXIT, 0, 0.46)) : 0;
  const ps = lkLerp(0.9, 1, lkBack(inK)) * lkLerp(1, 0.94, outK);
  const lit = 0.35 + (two ? 0.3 : 0.65) * lkOut(P(likeAt, 0, 0.3)) + (two ? 0.35 * lkOut(P(saveAt, 0, 0.3)) : 0);
  const glowOp = lit * (0.9 + 0.1 * Math.sin((t * spd * 2 * Math.PI) / 2.2));
  const labelDim: LkRgba = [255, 255, 255, bare ? 0.9 : 0.62];

  // ── 手指:停在点赞上按下 → 划弧滑到收藏按下 → 滑出 ──
  const c0 = { x: BTN[0].x + 60 + 34, y: 34 + 60 + 38 };
  const c1 = two ? { x: BTN[1].x + 60 + 34, y: 34 + 60 + 38 } : c0;
  const span = Math.max(0.05, saveAt - likeAt);
  const m = two ? lkInOut(lkSeg(t, likeAt + Math.min(0.12, span * 0.3) / spd, saveAt - Math.min(0.08, span * 0.2) / spd)) : 0;
  let tx = lkLerp(c0.x, c1.x, m);
  let ty = lkLerp(c0.y, c1.y, m) - Math.sin(Math.PI * m) * 22;
  const tapVis = P(likeAt, -0.14, 0.08) * (1 - P(lastAt, 0.2, 0.2));
  const drift = P(lastAt, 0.14, 0.26);
  tx += drift * 26;
  ty += drift * 30;
  const dip = (T: number) => {
    const u = D(T);
    return u < 0 ? lkInOut(lkSeg(u, -0.06, 0)) : Math.exp(-14 * u);
  };
  const tapPress = two ? Math.max(dip(likeAt), dip(saveAt)) : dip(likeAt);
  const rr = two ? Math.max(P(likeAt, 0, 0.3) * (t < saveAt - 0.1 / spd ? 1 : 0), P(saveAt, 0, 0.3)) : P(likeAt, 0, 0.3);
  const ringOn = (t >= likeAt && t < likeAt + 0.3 / spd) || (two && t >= saveAt && t < saveAt + 0.3 / spd);

  return (
    <div
      className={`hud lks hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      // 右锚点从右边缘放大(右缘固定往左长);换卡居中时交给 CSS 的中心缩放
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...((position as string) === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}
    >
      <div style={{ width: W * Z, height: H * Z, transform: shiftY ? `translateY(${(shiftY / s).toFixed(2)}px)` : undefined }}>
        <div
          data-fx-role="group"
          style={{
            position: "relative", width: W, height: H, transformOrigin: "0 0", transform: `scale(${Z.toFixed(4)})`,
            fontFamily: 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)',
          }}
        >
          <div
            style={{
              position: "absolute", left: 0, top: 0, width: W, height: H, borderRadius: 32, boxSizing: "border-box", transformOrigin: "30% 50%",
              background: bare ? undefined : "linear-gradient(160deg, rgba(38,33,29,0.92), rgba(17,15,13,0.92))",
              boxShadow: bare ? undefined : "0 18px 48px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.08)",
              border: bare ? undefined : "1px solid rgba(255,255,255,0.07)",
              filter: bare ? BARE_SHADOW : undefined,
              opacity: lkOut(inK) * (1 - outK),
              transform: `translateY(${(lkLerp(-14, 0, lkOut(inK)) - 18 * outK).toFixed(2)}px) scale(${ps.toFixed(4)})`,
            }}
          >
            {!bare && (
              <div
                style={{
                  position: "absolute", inset: 0, borderRadius: 32, pointerEvents: "none", opacity: glowOp,
                  background: `radial-gradient(120% 90% at 30% 0%, ${lkRgba(pal.base, 0.2)}, ${lkRgba(pal.base, 0)} 60%)`,
                }}
              />
            )}
            {BTN.map((b, idx) => {
              const u = D(b.T);
              // 按下压扁 + 阻尼弹簧回弹
              const press = u < 0 ? 1 - 0.12 * lkInOut(lkSeg(u, -0.07, 0)) : 1 - 0.12 * Math.exp(-7 * u) * Math.cos(17 * u);
              // 错开弹出 / 依次缩小上飘
              const bIn = lkBack(P(0, 0.02 + idx * 0.04, 0.13));
              const bOut = fin ? lkIn(P(EXIT, idx * 0.05, 0.3)) : 0;
              // 点完后的生命力:心形双拍心跳 / 星星轻摆
              const life = P(b.T, 0.6, 0.4) * (fin ? 1 - P(EXIT, -0.1, 0.2) : 1);
              const ph = (u * 2 * Math.PI) / 1.4;
              const beat =
                idx === 0
                  ? 1 + 0.045 * life * Math.pow(Math.max(0, Math.sin(ph)), 6) + 0.025 * life * Math.pow(Math.max(0, Math.sin(ph - 0.7)), 6)
                  : 1;
              const sway = idx === 1 ? 5 * life * Math.sin(ph * 0.8) : 0;
              const sc = press * lkLerp(0.4, 1, bIn) * lkLerp(1, 0.6, bOut);
              // 橙色从中心铺满
              const f = u < 0 ? 0 : lkOut(lkSeg(u, 0, 0.22));
              // 图标空心 → 实心并冲一下
              const pop = u < 0 ? 0 : lkSeg(u, 0.02, 0.34);
              const popS = u < 0 ? 1 : 1 + 0.32 * Math.sin(Math.PI * Math.min(1, pop)) * (1 - pop * 0.5);
              // 光环扩散
              const r = u < 0 ? 0 : lkSeg(u, 0.03, 0.55);
              // 火花
              const sp = u < 0 ? 0 : lkSeg(u, 0.04, 0.5);
              // 光晕:点中一闪,之后缓慢呼吸
              const flash = u < 0 ? 0 : Math.exp(-5 * u) * lkSeg(u, 0, 0.05);
              const breath = life * (0.28 + 0.14 * Math.sin(ph));
              // 标签
              const lIn = P(0, 0.06 + idx * 0.04, 0.12);
              const lY = lkLerp(8, 0, lkOut(P(0, 0.06 + idx * 0.04, 0.14))) - bOut * 8;
              // +1 飘起
              const pk = u < 0 ? 0 : lkSeg(u, 0.08, 0.9);
              const ring = "50%";
              return (
                <div key={b.key}>
                  <div
                    style={{
                      position: "absolute", left: b.x, top: 34, width: LK_BTN, height: LK_BTN,
                      opacity: P(0, 0.02 + idx * 0.04, 0.08) * (1 - bOut),
                      transform: `translateY(${(bOut * -10).toFixed(2)}px) scale(${sc.toFixed(4)})`,
                    }}
                  >
                    <div
                      style={{
                        position: "absolute", left: ring, top: ring, width: 120, height: 120, margin: "-60px 0 0 -60px", borderRadius: "50%",
                        background: `radial-gradient(circle, ${lkRgba(pal.base, 0.55)}, ${lkRgba(pal.base, 0)} 68%)`,
                        opacity: (flash + breath) * (1 - bOut),
                        transform: `scale(${(1.25 + 0.35 * flash + 0.06 * Math.sin(ph) * life).toFixed(4)})`,
                      }}
                    />
                    <div
                      style={{
                        position: "absolute", left: ring, top: ring, width: 120, height: 120, margin: "-60px 0 0 -60px", borderRadius: "50%",
                        boxSizing: "border-box", borderStyle: "solid", borderColor: lkRgba(pal.base, 1), borderWidth: lkLerp(5, 1, r),
                        opacity: r > 0 && r < 1 ? (1 - lkOut(r)) * 0.95 : 0,
                        transform: `scale(${lkLerp(1.0, 1.55, lkOut(r)).toFixed(4)})`,
                      }}
                    />
                    {Array.from({ length: 8 }, (_, i) => {
                      const a = i * 45 + (idx === 1 ? 22.5 : 0);
                      const d = lkLerp(62, 104 + (i % 2) * 14, lkOut(sp));
                      const len = sp <= 0 || sp >= 1 ? 0 : Math.sin(Math.PI * Math.min(1, sp * 1.4)) * (i % 2 ? 0.7 : 1);
                      return (
                        <div
                          key={i}
                          style={{
                            position: "absolute", left: ring, top: ring, width: 5, height: 16, margin: "-8px 0 0 -2.5px", borderRadius: 3,
                            background: lkRgba(pal.spark, 1), opacity: sp > 0 && sp < 1 ? 1 - lkIn(sp) : 0,
                            transform: `rotate(${a}deg) translateY(${(-d).toFixed(2)}px) scaleY(${Math.max(0.01, len).toFixed(3)})`,
                          }}
                        />
                      );
                    })}
                    <div
                      style={{
                        position: "absolute", inset: 0, borderRadius: "50%", overflow: "hidden", boxSizing: "border-box",
                        background: "rgba(255,255,255,0.07)", border: "2px solid", borderColor: lkMix([255, 255, 255, 0.22], [...pal.edge, 0], f),
                      }}
                    >
                      <div
                        style={{
                          position: "absolute", left: ring, top: ring, width: 124, height: 124, margin: "-62px 0 0 -62px", borderRadius: "50%",
                          background: `radial-gradient(circle at 35% 30%, ${lkRgba(pal.light, 1)}, ${lkRgba(pal.base, 1)} 55%, ${lkRgba(pal.deep, 1)})`,
                          transform: `scale(${f.toFixed(4)})`,
                        }}
                      />
                    </div>
                    <div
                      style={{
                        position: "absolute", left: ring, top: ring, width: 58, height: 58, margin: "-29px 0 0 -29px", color: "#fff",
                        display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1,
                        transform: `scale(${(popS * beat).toFixed(4)}) rotate(${sway.toFixed(2)}deg)`,
                      }}
                    >
                      {lkGlyph(b.icon, f)}
                    </div>
                  </div>
                  <div
                    data-fx-role="label"
                    style={{
                      position: "absolute", left: b.cx, top: 168, width: b.cw, textAlign: "center",
                      fontSize: lay.fs, lineHeight: `${LH.toFixed(2)}px`, fontWeight: 600,
                      letterSpacing: lkLS(lay.fs), textIndent: lkLS(lay.fs),
                      color: lkMix(labelDim, [...pal.label, 1], f), opacity: lIn * (1 - bOut), transform: `translateY(${lY.toFixed(2)}px)`,
                    }}
                  >
                    {b.label.map((ln, k) => (
                      <div key={k} style={{ whiteSpace: "nowrap" }}>{ln}</div>
                    ))}
                  </div>
                  {bump && <div
                    style={{
                      position: "absolute", left: b.x + 108, top: 30 - 26 * lkOut(pk), fontSize: 22, whiteSpace: "nowrap", fontWeight: 700, letterSpacing: 1,
                      color: lkRgba(pal.light, 1), opacity: pk > 0 && pk < 1 ? Math.min(1, pk * 6) * (1 - lkIn(lkSeg(pk, 0.5, 1))) : 0,
                      transform: `scale(${lkLerp(0.6, 1, lkBack(lkSeg(pk, 0, 0.3))).toFixed(3)})`,
                    }}
                  >
                    {bump}
                  </div>}
                </div>
              );
            })}
          </div>
          {/* 手指点:不随底板缩放,在卡的坐标系里走 */}
          <div
            style={{
              position: "absolute", left: tx, top: ty, width: 44, height: 44, margin: "-22px 0 0 -22px", borderRadius: "50%", boxSizing: "border-box",
              border: "2px solid rgba(255,255,255,0.9)", opacity: ringOn ? (1 - rr) * 0.9 * tapVis : 0,
              transform: `scale(${lkLerp(0.8, 2.0, lkOut(rr)).toFixed(4)})`,
            }}
          />
          <div
            style={{
              position: "absolute", left: tx, top: ty, width: 44, height: 44, margin: "-22px 0 0 -22px", borderRadius: "50%",
              background: "rgba(255,255,255,0.92)", boxShadow: "0 4px 14px rgba(0,0,0,0.35)",
              opacity: tapVis * 0.95, transform: `scale(${(1 - 0.25 * tapPress).toFixed(4)})`,
            }}
          />
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板时换成 LikeSavePlate(逐帧动画版);其余情况原卡原样 */
function LikeSave(props: EffectProps<LikeSaveParams>) {
  return useEmph() === "plate" ? <LikeSavePlate {...props} /> : <LikeSaveClassic {...props} />;
}

export const likeSaveDef: EffectDef<LikeSaveParams> = {
  id: "like-save",
  addedAt: "2026-09-30",
  vTier: "still",

  name: "LikeSave",
  description: "点赞收藏 · 心形和星星两颗圆钮,念到时一压一弹变色、迸碎片、飘 +1",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    likeLabel: "点赞",
    saveLabel: "收藏",
    times: "0.4|0.9",
    accent: "blue",
    likeIcon: "heart",
    saveIcon: "star",
    bumpText: "+1",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "左列", value: "left" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "likeLabel", label: "心形下的字", type: "text" },
    { key: "saveLabel", label: "星星下的字", type: "text" },
    { key: "times", label: "卡点秒:点赞|收藏(| 分隔)", type: "text" },
    { key: "likeIcon", label: "精修版·第一颗图标(heart/star/矢量名/emoji)", type: "text" },
    { key: "saveIcon", label: "精修版·第二颗图标(和第二颗的字都空=只出一颗)", type: "text" },
    { key: "bumpText", label: "精修版·点中飘起的字(空=不飘)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: LikeSave,
};

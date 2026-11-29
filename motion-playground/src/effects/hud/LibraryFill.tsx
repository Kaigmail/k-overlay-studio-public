import { Children, cloneElement, type CSSProperties, type ReactElement, type ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import { ACCENT_OPTIONS, ACCENT_SWATCH, ACCENT_VAR, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, THEME_OPTIONS } from "./accent";
import { clamp01, easeOut, secList, spring } from "./libraryKinetic";

export interface LibraryFillParams {
  theme: "dark" | "light";
  position: "left" | "center";
  /** 库的名字 */
  title: string;
  /** 飞进来的卡:「图标名 标签」,| 分隔,按格子顺序填 */
  items: string;
  /** 每行几格 */
  cols: number;
  /** 卡点(相对本卡 start,秒):第一张落格 | 最后一张落格(中间越攒越快) */
  times: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
}

const CELL = 150;
const GAP = 16;
const FLY = 0.3;
const px = (v: number) => `${v.toFixed(1)}px`;

/**
 * 攒成库:一个空的卡片格子库,卡片一张张从右边飞进空位,越攒越快,
 * 右上角计数跟着跳,填满后整库亮一下。讲「一张一张攒成你自己的库」。
 * 全部按时间轴逐帧算,预览和导出同一时间点画面一致。
 */
function LibraryFillClassic({ params, playToken }: EffectProps<LibraryFillParams>) {
  const { position, title, accent } = params;
  const t = useCardElapsed(params, playToken);
  const cols = Math.max(1, Math.round(params.cols || 3));
  const items = (params.items || "").split("|").map((s) => s.trim()).filter(Boolean).map((s) => {
    const [head, ...rest] = s.split(" ");
    return hasVecIcon(head) ? { icon: head, label: rest.join(" ") } : { icon: "", label: s };
  });
  const n = items.length;
  const rows = Math.ceil(n / cols);
  const [firstAt = 0.4, lastAt = 3.2] = secList(params.times);
  // 越攒越快:落格时刻按 p^0.6 分布(前面疏、后面密)
  const landAt = (i: number) => (n <= 1 ? firstAt : firstAt + (lastAt - firstAt) * Math.pow(i / (n - 1), 0.6));
  const count = items.filter((_, i) => t >= landAt(i)).length;
  const full = t - lastAt;
  const gridW = cols * CELL + (cols - 1) * GAP;
  const gridH = rows * CELL + (rows - 1) * GAP;
  const panelIn = spring(t, 11, 16);

  return (
    <div
      data-fx-role="group"
      className={`hud lbf hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div
        className="lbf-panel"
        style={{
          opacity: clamp01(t / 0.15),
          transform: `translateX(${px((1 - panelIn) * -80)}) scale(${full >= 0 ? (1 + 0.04 * Math.exp(-7 * full) * Math.cos(18 * full)).toFixed(3) : "1"})`,
          boxShadow: full >= 0 ? `0 0 ${px(30 + 30 * Math.exp(-2 * full))} color-mix(in srgb, var(--hud-acc) 45%, transparent)` : undefined,
        }}
      >
        <div className="lbf-head">
          <span data-fx-role="label" className="lbf-title">{title}</span>
          <span data-fx-role="reading" className="lbf-count">
            <b>{count}</b> / {n}
          </span>
        </div>
        <div className="lbf-grid" style={{ width: gridW, height: gridH }}>
          {items.map((it, i) => {
            const x = (i % cols) * (CELL + GAP);
            const y = Math.floor(i / cols) * (CELL + GAP);
            const F = t - (landAt(i) - FLY);
            const L = t - landAt(i);
            const p = easeOut(clamp01(F / FLY));
            return (
              <div key={i}>
                <i className="lbf-empty" style={{ left: px(x), top: px(y), width: CELL, height: CELL }} />
                {F >= 0 && (
                  <div
                    data-fx-role="item"
                    className={`lbf-card ${L >= 0 ? "is-in" : ""}`}
                    style={{
                      left: px(x),
                      top: px(y),
                      width: CELL,
                      height: CELL,
                      transform: `translate(${px((1 - p) * (gridW - x + 260))}, ${px((1 - p) * -80)}) rotate(${((1 - p) * 24).toFixed(1)}deg) scale(${L >= 0 ? (1 + 0.1 * Math.exp(-9 * L) * Math.cos(22 * L)).toFixed(3) : "1"})`,
                    }}
                  >
                    {it.icon && <VecIcon name={it.icon} size={44} />}
                    <span className="lbf-card-label">{it.label}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ───────────── 新动效(醒目=垫底板 / 无底板):照搬隔离原作「我的效果库」的 renderAt ─────────────
   原作:深炭圆角板 + 标题圆点 + 「00 / 09」计数 + 进度条;先摆虚线空槽,每张卡从右上方落进槽里带回弹,
   落定琥珀描边闪一下、图标逐笔画出、标签浮起,之后图标轻呼吸;计数逐张跳、进度条连续长;
   最后一张到位时整板扫过一道暖光、圆点亮一下;收尾卡片倒序下沉淡出,面板向左滑出。
   通用化:库名、格子内容(图标名 + 标签)、条数、列数、卡点全走参数;计数位数跟条数走;没有任何话题专属图形。 */
const LF_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const LF_MONO = '"SF Mono", Menlo, "IBM Plex Mono", ui-monospace, monospace';
const LF_TW = 150; // 原作格宽
const LF_TH = 128; // 原作格高
const LF_GX = 16;
const LF_GY = 14;
const LF_PX = 24; // 面板左右内边距
const LF_PT = 26;
const LF_PB = 28; // 3×3 时面板高 = 原作 560
const LF_DUR = 0.45; // 一张卡落格时长
const LF_ICON = 48;
const LF_EXIT = 0.5;
const LF_FACE_W = 1920 - 120 - 1220; // 横版左锚点:卡宽不越过人脸线 x700(按默认大小、默认位置算)
const LF_MARGIN = 48; // 出画底线:离画面边 48
const LF_LOW_TOP = 712; // 横版居中压脸:整块挪到人脸下方,上沿 y712
const LF_LOW_ROOM = 1080 - 40 - LF_LOW_TOP;
const LF_LOW_W = 1144;

type LfRgb = [number, number, number];
const lfCl = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lfProg = (t: number, a: number, d: number) => lfCl((t - a) / d);
const lfOut = (p: number) => 1 - Math.pow(1 - p, 3);
const lfIn = (p: number) => p * p * p;
const lfInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
/** 原作的阻尼弹簧:0→1 带一点回弹 */
const lfSpring = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-6.5 * p) * Math.cos(10.5 * p));
const f2 = (x: number) => x.toFixed(2);
const f4 = (x: number) => x.toFixed(4);

/** 强调色:跟色板走;进度条渐变两端由强调色往深/浅各推一点 */
function lfAccent(accent: string): LfRgb {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#FFC24A";
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
const lfRgba = (c: LfRgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const lfMix = (c: LfRgb, d: LfRgb, k: number): LfRgb => [0, 1, 2].map((i) => Math.round(c[i] + (d[i] - c[i]) * k)) as LfRgb;

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限 ── */
const lfIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const lfIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const lfEm = (c: string) => (lfIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const lfLineW = (cs: string[], fs: number, ls: number) => cs.reduce((w, c) => w + lfEm(c) * fs + ls, 0);
const lfTrim = (cs: string[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
function lfSplit2(cs: string[]): [string[], string[]] | null {
  const w = cs.map(lfEm);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    const cost = Math.max(acc, total - acc) * (a === " " || b === " " || /[，。、！？：；·,.!?:;+]/.test(a) ? 0.9 : 1) * (/[的地得]/.test(a) ? 0.72 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (lfIsWord(a) && lfIsWord(b)) continue;
    const nb = cs.slice(i).find((c) => c !== " ") ?? "";
    if (/[，。、！？：；·,.!?:;）)」』》]/.test(nb)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [lfTrim(cs.slice(0, pick.at)), lfTrim(cs.slice(pick.at))] : null;
}
/** 字号与断行:单行 max→oneMin → 两行 max→min → 下限字号两行(超出部分省略) */
function lfFit(text: string, maxW: number, max: number, oneMin: number, min: number, ls: number) {
  const cs = lfTrim(Array.from(text ?? ""));
  if (!cs.length) return { fs: max, lines: [] as string[] };
  for (let fs = max; fs >= oneMin; fs--) if (lfLineW(cs, fs, ls) <= maxW) return { fs, lines: [cs.join("")] };
  const two = cs.length >= 2 ? lfSplit2(cs) : null;
  if (two) {
    for (let fs = max; fs >= min; fs--)
      if (Math.max(lfLineW(two[0], fs, ls), lfLineW(two[1], fs, ls)) <= maxW) return { fs, lines: two.map((l) => l.join("")) };
  }
  // 兜底:下限字号两行还放不下,按宽度贪心折多行(英文单词整个挪到下一行)
  const lines: string[][] = [[]];
  cs.forEach((c, i) => {
    const cur = lines[lines.length - 1];
    if (cur.length && lfLineW([...cur, c], min, ls) > maxW && !/[，。、！？：；,.!?:;）)」』》]/.test(c)) {
      let k = cur.length;
      if (lfIsWord(c) && i > 0 && lfIsWord(cs[i - 1])) while (k > 0 && lfIsWord(cur[k - 1])) k--;
      if (k === 0) k = cur.length;
      lines.push(lfTrim(cur.splice(k)));
    }
    lines[lines.length - 1].push(c);
  });
  return { fs: min, lines: lines.map((l) => lfTrim(l).join("")).filter(Boolean) };
}

/** 版面:格子尺寸、标题/标签断行、面板宽高,全部由参数和可用宽度算出 */
function lfLayout(items: { icon: string; label: string }[], title: string, cols: number, maxW: number) {
  const n = items.length;
  const rows = Math.max(1, Math.ceil(n / cols));
  // 先收格宽(最窄 96),再交给整体缩小
  const TW = Math.round(Math.max(96, Math.min(LF_TW, (maxW - 2 * LF_PX - (cols - 1) * LF_GX) / cols)));
  const labels = items.map((it) => lfFit(it.label, TW - 16, 26, 22, 18, 2));
  const lh = (f: ReturnType<typeof lfFit>) => f.lines.length * Math.round(f.fs * 1.2);
  const labelH = Math.max(0, ...labels.map(lh));
  const TH = Math.max(LF_TH, LF_ICON + 10 + labelH + 38);
  const gridW = cols * TW + (cols - 1) * LF_GX;
  const gridH = rows * TH + (rows - 1) * LF_GY;
  const W = gridW + 2 * LF_PX;
  const digits = Math.max(2, String(n).length);
  const countW = Math.ceil((2 * digits + 3) * (0.6 * 28 + 1));
  const tf = lfFit(title, W - 2 * LF_PX - 28 - countW - 16, 40, 34, 30, 2);
  const headH = Math.max(52, tf.lines.length * Math.round(tf.fs * 1.25));
  const gridTop = LF_PT + headH + 14 + 6 + 22;
  const H = gridTop + gridH + LF_PB;
  return { n, rows, TW, TH, labels, gridW, gridH, W, H, digits, tf, headH, gridTop };
}

function LibraryFillPlate({ params, playToken }: EffectProps<LibraryFillParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深炭面板(底色/描边/投影)和板上扫过的暖光;空槽、浅色格子、图标、进度条、圆点照留,灰字调亮,字靠投影托住
  const { position, accent } = params;
  const t0 = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:times 卡点和 STEP 排程不动,每张的落格/画图标/呼吸/退场按它加快
  const LD = LF_DUR / spd;
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string; centerOnStage?: boolean };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const TOTAL = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const OUT = TOTAL - LF_EXIT / spd;
  const t = Math.max(0, Math.min(TOTAL, t0));
  const acc = lfAccent(accent);
  const accHi = lfMix(acc, [255, 255, 255], 0.35);
  const accLo = lfMix(acc, [255, 120, 0], 0.25);

  const items = String(params.items ?? "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [head, ...rest] = s.split(" ");
      return hasVecIcon(head) ? { icon: head, label: rest.join(" ").trim() } : { icon: "", label: s };
    });
  const title = String(params.title ?? "").trim();

  // ── 版面尺寸:躲脸约束只按默认大小、默认位置(scale=1、offset=0)算;不出画按真实 scale / offset 算 ──
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const onStage = extra.centerOnStage === true; // 「换卡居中」交给 hud.css 的中心缩放
  const side = onStage || position === "center" ? "center" : "left";
  const low = !vertical && !onStage && side === "center"; // 横版居中会压脸:整块挪到人脸下方,格子排成扁长两行
  const vHalf = vertical && !onStage && extra.vTier === "half"; // 竖版半让档:卡从 y96 往下挂,只能用到 y700
  const frameW = side === "left" ? (SW - LF_MARGIN - 120 - ox) / s : (SW - 2 * LF_MARGIN - 2 * Math.abs(ox)) / s;
  const faceW = vertical ? Infinity : low ? LF_LOW_W : side === "center" ? Infinity : LF_FACE_W;
  const maxW = Math.min(faceW, frameW);
  const nAll = items.length;
  const lowRows = nAll <= 5 ? 1 : nAll <= 16 ? 2 : 3;
  const cols = low ? Math.max(1, Math.ceil(nAll / lowRows)) : Math.max(1, Math.min(Math.max(1, nAll), Math.round(params.cols || 3))); // 条数比列数少:按条数排一行
  const L = lfLayout(items, title, cols, maxW);
  const { n, W, H } = L;
  const frameH = vHalf || low ? (SH - 2 * LF_MARGIN) / s : (SH - 2 * LF_MARGIN - 2 * Math.abs(oy)) / s;
  // 高度上限:竖版半让区 y96–700、横版脸下方那条带都按 scale=1 算(躲脸);不出画按真实 scale / offset
  const maxH = Math.min(vHalf ? 700 - 96 : low ? LF_LOW_ROOM : Infinity, frameH);
  const fit = Math.min(1, maxH / H, maxW / W);
  // 竖版半让档 / 横版脸下方:从上沿往下放大;放大后快出下边时整块上移(scale=1 时恒为 96 / 712)
  const vTopHalf = Math.round(Math.min(96, SH - LF_MARGIN - H * fit * s));
  const vTopLow = Math.round(Math.max(LF_MARGIN - oy, Math.min(LF_LOW_TOP, SH - LF_MARGIN - oy - H * fit * s)));
  const anchorFix: CSSProperties = onStage
    ? {}
    : low
      ? { top: vTopLow, bottom: "auto", ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 0" }
      : vHalf
        ? { transformOrigin: side === "center" ? "50% 0" : "0 0", top: vTopHalf }
        : {};

  // ── 卡点:第一张开始落 | 最后一张落定(原作 0.5 / 3.85,中间等距) ──
  const tl = secList(params.times);
  const FILL_START = Number.isFinite(tl[0]) ? tl[0] : 0.4;
  const FILL_END = Number.isFinite(tl[1]) ? Math.max(tl[1], FILL_START + LF_DUR) : FILL_START + 2.8;
  const STEP = n > 1 ? Math.max(0.05, (FILL_END - LF_DUR - FILL_START) / (n - 1)) : 0;
  const startOf = (i: number) => FILL_START + i * STEP;
  const lastLand = startOf(Math.max(0, n - 1)) + LD;
  const outStg = Math.min(0.025, 0.2 / Math.max(1, n - 1)) / spd;

  // ── 面板进出(照搬) ──
  const pin = lfSpring(lfProg(t, 0, 0.6 / spd));
  const pout = lfIn(lfProg(t, OUT + 0.18 / spd, 0.32 / spd));
  const panelOp = lfProg(t, 0, 0.25 / spd) * (1 - pout);
  const panelTf = `translate(${f2(-60 * (1 - pin) - 70 * pout)}px,${f2(24 * (1 - pin))}px) scale(${f4(0.96 + 0.04 * pin - 0.04 * pout)})`;

  // ── 计数 + 进度条 ──
  let filled = 0;
  let lastS = FILL_START;
  let cont = 0;
  for (let j = 0; j < n; j++) {
    const at = startOf(j) + LD * 0.55;
    if (t >= at) {
      filled++;
      lastS = at;
    }
    cont += lfInOut(lfProg(t, startOf(j) + 0.1 / spd, 0.4 / spd));
  }
  const bump = filled > 0 ? Math.sin(lfProg(t, lastS, 0.25 / spd) * Math.PI) * (filled === n ? 0.35 : 0.18) : 0;
  const pad = (v: number) => String(v).padStart(L.digits, "0");
  // ── 攒满:暖光扫过整板、圆点亮一下 ──
  const cp = lfInOut(lfProg(t, lastLand - 0.05 / spd, 0.6 / spd));
  const g = Math.sin(lfProg(t, lastLand - 0.05 / spd, 0.5 / spd) * Math.PI);

  const abs = { position: "absolute" as const };
  const textShadow = bare ? BARE_SHADOW : undefined;

  return (
    <div
      data-fx-role="group"
      className={`hud lbf hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...anchorFix }}
    >
      {/* 外框按缩放后的版面占位,锚点不随动画漂 */}
      <div style={{ position: "relative", width: W * fit, height: H * fit, flex: "none" }}>
        <div style={{ ...abs, left: 0, top: 0, width: W, height: H, transformOrigin: "0 0", transform: fit < 1 ? `scale(${f4(fit)})` : undefined }}>
          <div
            style={{
              ...abs, inset: 0, borderRadius: 28, boxSizing: "border-box", fontFamily: LF_FONT, color: "#fff", WebkitFontSmoothing: "antialiased",
              background: bare ? undefined : "linear-gradient(160deg, rgba(30,28,26,0.86), rgba(16,15,14,0.90))",
              border: bare ? undefined : "1px solid rgba(255,255,255,0.12)",
              boxShadow: bare ? undefined : "0 24px 60px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.08)",
              overflow: bare ? "visible" : "hidden", transformOrigin: "0% 100%", opacity: f4(panelOp), transform: panelTf,
            }}
          >
            {!bare && (
              <div
                style={{
                  ...abs, top: "-40%", left: 0, width: 140, height: "180%", pointerEvents: "none",
                  background: `linear-gradient(90deg, ${lfRgba(accHi, 0)}, ${lfRgba(accHi, 0.16)}, ${lfRgba(accHi, 0)})`,
                  opacity: cp > 0 && cp < 1 ? 1 : 0, transform: `translateX(${f2(-200 + (W + 330) * cp)}px) rotate(18deg)`,
                }}
              />
            )}
            {/* 顶栏:圆点 + 库名,右边「已攒 / 总数」 */}
            <div
              data-fx-role="label"
              style={{ ...abs, left: LF_PX, right: LF_PX, top: LF_PT, height: L.headH, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, filter: textShadow }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
                <i
                  style={{
                    flex: "none", width: 14, height: 14, borderRadius: "50%", background: lfRgba(acc, 1),
                    transform: `scale(${f4(1 + 0.5 * g)})`, boxShadow: `0 0 ${(14 + 20 * g).toFixed(1)}px ${lfRgba(acc, +(0.7 + 0.3 * g).toFixed(3))}`,
                  }}
                />
                {L.tf.lines.length > 0 && (
                  <span style={{ fontSize: L.tf.fs, fontWeight: 700, letterSpacing: 2, lineHeight: 1.25, whiteSpace: "pre" }}>{L.tf.lines.join("\n")}</span>
                )}
              </div>
              <span data-fx-role="reading" style={{ flex: "none", fontFamily: LF_MONO, fontSize: 28, fontWeight: 600, letterSpacing: 1, color: `rgba(255,255,255,${bare ? 0.88 : 0.55})`, whiteSpace: "pre" }}>
                <b style={{ display: "inline-block", color: lfRgba(acc, 1), fontWeight: 700, transform: `scale(${f4(1 + bump)})` }}>{pad(filled)}</b> / {pad(n)}
              </span>
            </div>
            {/* 进度条:跟着落格连续长 */}
            <div style={{ ...abs, left: LF_PX, right: LF_PX, top: LF_PT + L.headH + 14, height: 6, borderRadius: 3, background: `rgba(255,255,255,${bare ? 0.22 : 0.1})`, overflow: "hidden" }}>
              <i
                style={{
                  display: "block", height: "100%", borderRadius: 3, width: `${(n ? (cont / n) * 100 : 0).toFixed(3)}%`,
                  background: `linear-gradient(90deg, ${lfRgba(accLo, 1)}, ${lfRgba(accHi, 1)})`,
                }}
              />
            </div>
            {/* 格子库:虚线空槽 + 一张张落进来的格子 */}
            <div style={{ ...abs, left: LF_PX, top: L.gridTop, width: L.gridW, height: L.gridH }}>
              {items.map((it, i) => {
                const x = (i % cols) * (L.TW + LF_GX);
                const y = Math.floor(i / cols) * (L.TH + LF_GY);
                const st = startOf(i);
                const p = lfProg(t, st, LD);
                const sp = lfSpring(p);
                // 从格子右上方落进槽里
                let ty = -46 * (1 - sp);
                const tx = 18 * (1 - sp);
                const rot = 6 * (1 - sp);
                let sc = 1.18 - 0.18 * sp;
                // 退场:倒序下沉淡出
                const xo = lfIn(lfProg(t, OUT + (n - 1 - i) * outStg, 0.26 / spd));
                ty += 22 * xo;
                sc -= 0.12 * xo;
                // 落定闪光:描边圈外扩淡出,格子边框变暖
                const lp = lfProg(t, st + LD * 0.45, 0.5 / spd);
                const flash = lp > 0 && lp < 1 ? Math.pow(1 - lp, 2) : 0;
                const dp = lfInOut(lfProg(t, st + 0.12 / spd, 0.5 / spd)); // 图标逐笔画出
                const la = lfOut(lfProg(t, st + 0.18 / spd, 0.3 / spd)); // 标签浮起
                const br = t > st + LD ? Math.sin((t - st) * spd * 2.4 + i) * 0.03 * lfProg(t, st + LD, 0.4 / spd) : 0; // 落定后轻呼吸
                const slotOp = 1 - lfProg(t, st + 0.2 / spd, 0.25 / spd);
                const lab = L.labels[i];
                let dotK = 0;
                const svgEl = it.icon ? (VecIcon({ name: it.icon, size: LF_ICON }) as ReactElement<{ children?: ReactNode }> | null) : null;
                const parts = svgEl
                  ? Children.map(svgEl.props.children, (child) => {
                      const el = child as ReactElement<Record<string, unknown>>;
                      const filledPart = el.props.fill != null && el.props.fill !== "none";
                      if (filledPart) return cloneElement(el, { opacity: +lfProg(t, st + (0.45 + dotK++ * 0.06) / spd, 0.12 / spd).toFixed(4) });
                      return cloneElement(el, { pathLength: 1, strokeDasharray: "1", strokeDashoffset: +(1 - dp).toFixed(4) });
                    })
                  : null;
                return (
                  <div key={i}>
                    {slotOp > 0 && (
                      <i
                        style={{
                          ...abs, left: x, top: y, width: L.TW, height: L.TH, borderRadius: 18, boxSizing: "border-box",
                          border: `2px dashed rgba(255,255,255,${bare ? 0.34 : 0.14})`, opacity: f4(slotOp),
                        }}
                      />
                    )}
                    <div
                      data-fx-role="item"
                      style={{
                        ...abs, left: x, top: y, width: L.TW, height: L.TH, borderRadius: 18, boxSizing: "border-box",
                        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10,
                        background: "linear-gradient(180deg, rgba(255,255,255,0.10), rgba(255,255,255,0.05))",
                        border: `1.5px solid ${lfRgba(acc, +(0.14 + 0.5 * flash).toFixed(3))}`,
                        boxShadow: flash > 0 ? `0 0 ${(30 * flash).toFixed(1)}px ${lfRgba(acc, +(0.35 * flash).toFixed(3))}` : undefined,
                        opacity: f4(lfCl(p * 3) * (1 - xo)),
                        transform: `translate(${f2(tx)}px,${f2(ty)}px) rotate(${f2(rot)}deg) scale(${f4(sc)})`,
                      }}
                    >
                      {parts && (
                        <svg
                          viewBox="0 0 24 24" width={LF_ICON} height={LF_ICON} overflow="visible"
                          style={{ flex: "none", color: lfRgba(acc, 1), transform: `scale(${f4(1 + br)})`, filter: bare ? "drop-shadow(0 1px 2px rgba(0,0,0,0.8))" : undefined }}
                        >
                          {parts}
                        </svg>
                      )}
                      {lab.lines.length > 0 && (
                        <span
                          style={{
                            fontSize: lab.fs, fontWeight: 600, letterSpacing: 2, lineHeight: 1.2, textAlign: "center", whiteSpace: "pre", color: "#fff",
                            opacity: f4(la), transform: `translateY(${f2(8 * (1 - la))}px)`, filter: textShadow,
                          }}
                        >
                          {lab.lines.join("\n")}
                        </span>
                      )}
                      <i
                        style={{
                          ...abs, inset: -2, borderRadius: 19, border: `2.5px solid ${lfRgba(acc, 1)}`, pointerEvents: "none",
                          opacity: f4(flash * 0.9), transform: `scale(${f4(1 + 0.1 * lfOut(lp))})`,
                        }}
                      />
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

/** 醒目=垫底板/无底板时换成 LibraryFillPlate(逐帧动画版);其余情况原卡原样 */
function LibraryFill(props: EffectProps<LibraryFillParams>) {
  return useEmph() === "plate" ? <LibraryFillPlate {...props} /> : <LibraryFillClassic {...props} />;
}

export const libraryFillDef: EffectDef<LibraryFillParams> = {
  id: "library-fill",
  addedAt: "2026-09-30",
  vTier: "half",

  name: "LibraryFill",
  description: "攒成库 · 空格子库里卡片一张张飞进来越攒越快,计数跳满后整库亮起",
  tags: ["堆叠累积"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    title: "我的收藏",
    items: "sparkle 条目一|film 条目二|layers 条目三|palette 条目四|wand 条目五|timer 条目六",
    cols: 3,
    times: "0.4|3.2",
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
        { label: "左列", value: "left" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "title", label: "库的名字", type: "text" },
    { key: "items", label: "卡片(「图标名 标签」,| 分隔)", type: "text" },
    { key: "cols", label: "每行几格", type: "range", min: 2, max: 5, step: 1 },
    { key: "times", label: "卡点秒:第一张|最后一张(| 分隔)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: LibraryFill,
};

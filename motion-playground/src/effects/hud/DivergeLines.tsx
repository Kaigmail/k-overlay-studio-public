import type { CSSProperties } from "react";
import { useContext, useId } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter, useProgress } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { StageRatioContext } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { VecIcon } from "./vecIcons";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface DivergeLinesParams {
  theme: "dark" | "light";
  position: "left" | "right" | "center";
  /** split 一升一降(默认)/ gap 同起点一快一慢,红虚线量出差距 */
  mode?: "split" | "gap";
  /** gap 模式:差距标注文字(红,虚线旁),如 "效率差距 Δ" */
  gapLabel?: string;
  /** 顶部 EN 等宽 kicker(可空) */
  kicker: string;
  /** kicker 中文小注(可空) */
  kickerZh: string;
  /** 升线(绿)标签,如 "用户量" */
  aLabel: string;
  /** 降线(红)标签,如 "算力供给" */
  bLabel: string;
  /** 升线颜色(默认达成绿) */
  aColor?: string;
  /** 降线颜色(默认否定红) */
  bColor?: string;
  /** 两线画出时长(卡点用) */
  drawMs: number;
  /** 黑玻璃底板:dark / none */
  bg: "dark" | "none";
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
}

/**
 * 双线分叉图("用户量↑ / 算力供给↓"式):两个量从同一起点反向走——
 * 绿线上扬、红线下坠,同步画出,端点圆点亮起后标签带趋势箭头浮现。
 * 讲矛盾/失衡/此消彼长的时刻,一张图代替一段话。
 */
/** 三次贝塞尔取点:里程碑亮点要落在曲线上 */
function bez(t: number, p0: number, p1: number, p2: number, p3: number) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

function DivergeLinesBase({ params, playToken }: EffectProps<DivergeLinesParams>) {
  const { position, kicker, kickerZh, aLabel, bLabel, aColor, bColor, drawMs, bg } = params;
  const gap = params.mode === "gap";
  const entered = useEnter(playToken);
  const draw = useProgress(Math.max(400, drawMs), playToken);
  const lineVars = {
    "--djv-a": ACCENT_VAR[aColor ?? ""] ?? "#46d07c",
    "--djv-b": ACCENT_VAR[bColor ?? ""] ?? "#ef5350",
  } as CSSProperties;

  const W = 520;
  const H = 260;
  const sx = 42;
  const ex = W - 120;
  const labelOn = draw > 0.82;

  if (gap) {
    // 差距模式(参考片"效率差距 Δ"式):同起点都在涨,A 指数上扬发光、B 几乎平走,
    // 终点红虚线把差距竖着量出来。里程碑亮点随画出进度逐个点亮。
    const sy0 = H - 36;
    const aY = 30;
    const bY = sy0 - 40;
    // A:先缓后陡(指数感);B:浅浅上坡
    const aP = { p1x: W * 0.46, p1y: sy0 - 8, p2x: W * 0.6, p2y: H * 0.52, p3y: aY };
    const lineA = `M ${sx} ${sy0} C ${aP.p1x} ${aP.p1y}, ${aP.p2x} ${aP.p2y}, ${ex} ${aP.p3y}`;
    const lineB = `M ${sx} ${sy0} C ${W * 0.42} ${sy0 - 4}, ${W * 0.66} ${sy0 - 20}, ${ex} ${bY}`;
    // 里程碑点(沿 A 线):画出进度扫过才亮
    const miles = [0.5, 0.78].map((t) => ({
      t,
      x: bez(t, sx, aP.p1x, aP.p2x, ex),
      y: bez(t, sy0, aP.p1y, aP.p2y, aP.p3y),
    }));
    return (
      <div
        className={`hud djv djv--gap hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
        style={{ ["--hud-acc" as string]: ACCENT_VAR[params.accent], ...lineVars, ...offsetVars(params) }}
      >
        <div data-fx-role="group" className={`djv-box ${bg === "none" ? "is-bare" : ""}`}>
          {(kicker || kickerZh) && (
            <div className="djv-head">
              {kicker && (
                <div className="djv-kicker">
                  <i />
                  <span data-small-text="kicker">{kicker}</span>
                </div>
              )}
              {kickerZh && <div data-fx-role="label" className="djv-kicker-zh" data-small-text="kickerZh">{kickerZh}</div>}
            </div>
          )}
          <div className="djv-plot">
            <svg width={W} height={H} style={{ overflow: "visible" }}>
              <path data-fx-role="trace" className="djv-line djv-line--b djv-line--flat" d={lineB} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
              <path data-fx-role="trace" className="djv-line djv-line--a djv-line--glow" d={lineA} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
              <circle className="djv-start" cx={sx} cy={sy0} r={7} />
              {miles.map((m) => (
                <circle key={m.t} className={`djv-mile ${draw > m.t ? "is-on" : ""}`} cx={m.x} cy={m.y} r={6} />
              ))}
              <circle data-fx-role="pigment" className="djv-dot djv-dot--a" cx={ex} cy={aY} r={8} opacity={labelOn ? 1 : 0} />
              <line
                className={`djv-gapline ${labelOn ? "is-on" : ""}`}
                x1={ex} y1={aY + 14} x2={ex} y2={bY - 8}
              />
            </svg>
            <div data-fx-role="label" className={`djv-tag djv-tag--a ${labelOn ? "is-on" : ""}`} style={{ left: ex + 16, top: aY }}>
              <span data-small-text="aLabel">{aLabel}</span>
              <VecIcon name="trend-up" size={22} />
            </div>
            <div data-fx-role="label" className={`djv-tag djv-tag--flat ${labelOn ? "is-on" : ""}`} style={{ left: ex + 16, top: bY }}>
              <span data-small-text="bLabel">{bLabel}</span>
            </div>
            {params.gapLabel && (
              <div className={`djv-gaplabel ${labelOn ? "is-on" : ""}`} style={{ left: ex + 16, top: (aY + bY) / 2 }} data-small-text="gapLabel">
                {params.gapLabel}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const sy = H / 2;
  // 先平走一小段再分叉:与参考片的"起初一样,后来拉开"叙事一致
  const lineA = `M ${sx} ${sy} C ${W * 0.34} ${sy}, ${W * 0.5} ${sy - 60}, ${ex} ${sy - 88}`;
  const lineB = `M ${sx} ${sy} C ${W * 0.34} ${sy}, ${W * 0.5} ${sy + 62}, ${ex} ${sy + 96}`;

  return (
    <div
      className={`hud djv hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[params.accent], ...lineVars, ...offsetVars(params) }}
    >
      <div data-fx-role="group" className={`djv-box ${bg === "none" ? "is-bare" : ""}`}>
        {(kicker || kickerZh) && (
          <div className="djv-head">
            {kicker && (
              <div className="djv-kicker">
                <i />
                <span data-small-text="kicker">{kicker}</span>
              </div>
            )}
            {kickerZh && <div data-fx-role="label" className="djv-kicker-zh" data-small-text="kickerZh">{kickerZh}</div>}
          </div>
        )}
        <div className="djv-plot">
          <svg width={W} height={H} style={{ overflow: "visible" }}>
            <path data-fx-role="trace" className="djv-line djv-line--a" d={lineA} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
            <path data-fx-role="trace" className="djv-line djv-line--b" d={lineB} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
            <circle className="djv-start" cx={sx} cy={sy} r={7} />
            <circle data-fx-role="pigment" className="djv-dot djv-dot--a" cx={ex} cy={sy - 88} r={8} opacity={labelOn ? 1 : 0} />
            <circle data-fx-role="pigment" className="djv-dot djv-dot--b" cx={ex} cy={sy + 96} r={8} opacity={labelOn ? 1 : 0} />
          </svg>
          <div data-fx-role="label" className={`djv-tag djv-tag--a ${labelOn ? "is-on" : ""}`} style={{ left: ex + 16, top: sy - 88 }}>
            <span data-small-text="aLabel">{aLabel}</span>
            <VecIcon name="trend-up" size={22} />
          </div>
          <div data-fx-role="label" className={`djv-tag djv-tag--b ${labelOn ? "is-on" : ""}`} style={{ left: ex + 16, top: sy + 96 }}>
            <span data-small-text="bLabel">{bLabel}</span>
            <VecIcon name="trend-down" size={22} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** 外壳:醒目=垫底板时走 DivergePlate,否则原卡(两边各自完整,hooks 数量不随开关变) */
function DivergeLines(props: EffectProps<DivergeLinesParams>) {
  return useEmph() === "plate" ? <DivergePlate {...props} /> : <DivergeLinesBase {...props} />;
}

/* ── 垫底板版:逐条照搬隔离 Opus 一次性作品(diverge-lines board.html)的 renderAt,画面是 t 的纯函数 ── */
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const eOut = (x: number) => 1 - Math.pow(1 - x, 3);
const eInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eBack = (x: number) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** 参考作品配色:绿 #5BE38F,标签字是同色提亮 ~21%;其余预设色取色盘、同一手法 */
const PLATE_HEX: Record<string, string> = {
  green: "#5BE38F", orange: "#F0A24F", alert: "#FF5A4D", blue: "#5FA0FA",
  teal: "#45C6CF", violet: "#8F86EA", lav: "#B9B2EE", pink: "#F87BAC",
};
const PLATE_LABEL: Record<string, string> = { green: "#7CF0A6" };
const hexOf = (k: string | undefined, fb: string) => (k && /^#[0-9a-fA-F]{6}$/.test(k) ? k : PLATE_HEX[k ?? ""] ?? fb);
const lighten = (hex: string, p: number) =>
  "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.substr(i, 2), 16) + (255 - parseInt(hex.substr(i, 2), 16)) * p).toString(16).padStart(2, "0")).join("");
const labelOf = (k: string | undefined, line: string) => PLATE_LABEL[k ?? ""] ?? lighten(line, 0.21);

const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, monospace';
let measureCtx: CanvasRenderingContext2D | null | undefined;
/** 量字宽(含字距);拿不到 canvas 时按中文 1em / 半角 0.58em 估 */
function textW(s: string, fs: number, weight: number, ls: number, family = FONT) {
  if (measureCtx === undefined) measureCtx = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
  const chars = Array.from(s);
  let w: number;
  if (measureCtx) {
    measureCtx.font = `${weight} ${fs}px ${family}`;
    w = measureCtx.measureText(s).width;
  } else w = sum(chars.map((c) => (/[\u0000-ÿ]/.test(c) ? 0.58 : 1) * fs));
  return w + chars.length * ls * fs;
}
/** 切成不可拆的块:按词切(Intl.Segmenter,中文不把「理解」拆开),拿不到就英文单词一块、其余逐字;行首不放的标点粘到前一块 */
function tokens(s: string) {
  const out: string[] = [];
  const Seg = (Intl as { Segmenter?: new (l: string, o: { granularity: "word" }) => { segment(x: string): Iterable<{ segment: string }> } }).Segmenter;
  const parts = Seg ? Array.from(new Seg("zh", { granularity: "word" }).segment(s), (x) => x.segment) : s.match(/[A-Za-z0-9][A-Za-z0-9'’.\-%]*|\s+|./gu) ?? [];
  for (const m of parts) {
    if (out.length && /^[，,、。.;；:：!！?？)）」』”%]$/.test(m)) out[out.length - 1] += m;
    else out.push(m);
  }
  return out;
}
/** 一行放得下就一行;放不下断成两行(优先标点/空格后、否则最均衡);两行还放不下再缩字号到 fsMin */
function wrap2(s: string, fs0: number, fsMin: number, avail: number, weight: number, ls: number, family = FONT) {
  const w = (x: string, fs: number) => textW(x.trim(), fs, weight, ls, family);
  if (w(s, fs0) <= avail) return { fs: fs0, lines: [s.trim()] };
  const tk = tokens(s);
  let best = -1, bestW = Infinity;
  for (let k = 1; k < tk.length; k++) {
    const m = Math.max(w(tk.slice(0, k).join(""), fs0), w(tk.slice(k).join(""), fs0));
    if (m < bestW) { best = k; bestW = m; }
  }
  if (best < 0) return { fs: Math.max(fsMin, (fs0 * avail) / w(s, fs0)), lines: [s.trim()] };
  for (let k = 1; k < tk.length; k++) {
    if (!/[，,、。;；:：!！?？·\s]$/.test(tk[k - 1])) continue;
    const m = Math.max(w(tk.slice(0, k).join(""), fs0), w(tk.slice(k).join(""), fs0));
    if (m <= Math.max(avail, bestW) && m < bestW * 1.25) { best = k; bestW = m; break; }
  }
  const lines = [tk.slice(0, best).join("").trim(), tk.slice(best).join("").trim()];
  return { fs: Math.max(fsMin, Math.min(fs0, (fs0 * avail) / bestW)), lines };
}

const N = 90;
function DivergePlate({ params, playToken }: EffectProps<DivergeLinesParams>) {
  const bare = usePlateBare(); // 新动效·无底板:只去掉深色底板,两条线、网格、标签、眉题色条照留
  const { position, kicker, kickerZh, aLabel, bLabel, accent } = params;
  const gapMode = params.mode === "gap";
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:这张没有卡点,动作用卡内时间 t = 真实秒 × spd;退场仍对齐真实结束时刻
  const t = tRaw * spd;
  const ratio = useContext(StageRatioContext);
  const vertical = ratio === "v";
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const span = (params as { __end?: number }).__end;
  const T_END = span == null ? Infinity : span - (params.__start ?? 0);
  const T_EX = T_END * spd - 0.5; // 卡内时间下的退场起点:真实结束时刻 t 恰好走到 T_END × spd
  const drawS = Math.max(0.4, (params.drawMs ?? 1800) / 1000);
  const DE = 0.35 + drawS; // 参考作品 2.15:两线画完,后面所有节拍都挂在这一拍上

  const gC = hexOf(params.aColor, PLATE_HEX.green);
  const oC = gapMode ? "#ffffff" : hexOf(params.bColor, PLATE_HEX.alert);
  const gL = labelOf(params.aColor, gC);
  const oL = gapMode ? (bare ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.62)") : labelOf(params.bColor, oC);
  const RED = "#FF5A4D";

  // ── 安全区:横版左锚点卡从 x=120 起、右缘 ≤ 700;右锚点对称 → 可用 580;竖版画布 1080 两侧留 48
  const sc0 = Math.max(0.2, Number((params as { scale?: number }).scale) || 1);
  const oxs = params.offsetX ?? 0;
  const ox = Math.abs(oxs);
  const span0 = vertical ? (position === "center" ? 984 : 912) : 580;
  // 横版人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:用户拉大/拖开就是自己选的,卡按比例真变大、锁宽只平移;
  // 不出画按真实 scale、offsetX 算(离画面边 48)
  const edgeW = position === "center" ? 1920 - 96 - 2 * ox : 1920 - 120 - 48 - (position === "right" ? -oxs : oxs);
  const maxW = Math.max(300, vertical ? (span0 - ox) / sc0 - 12 : Math.min(span0 - 12, edgeW / sc0 - 12));

  // ── 眉题:参考作品是「中文小注」一行 26px 逐字浮现;EN kicker 用同手法在上方补一行等宽小字(20px:整体适配缩放后屏幕上仍 ≥18)
  //    眉题按 600 版宽断行,不撑宽卡片(撑宽会让整张卡等比缩小、图表跟着变小)
  const eyeRaw = (kickerZh ?? "").replace(/\s*·\s*/g, "·").trim();
  const enRaw = (kicker ?? "").trim();
  // ── 标签:参考作品 29px 粗体 + 30px 箭头,紧贴端点右侧
  const ARW = 38; // 箭头 30px + 间距 8
  const LROOM = 274; // 参考作品版宽 600 下给标签留的宽度(放得下 7 个字)
  const lay = (s: string, arrow: boolean) => wrap2(s, 29, 27, LROOM - (arrow ? ARW : 0), 700, 0.03);
  const la0 = lay(aLabel ?? "", true);
  const lb0 = lay(bLabel ?? "", !gapMode);
  const lw = (l: { fs: number; lines: string[] }, arrow: boolean) =>
    Math.max(0, ...l.lines.map((x) => textW(x, l.fs, 700, 0.03))) + (arrow && l.lines.join("") ? ARW : 0);
  const gapTxt = gapMode ? (params.gapLabel ?? "").trim() : "";
  const gapFs = 24;
  const X0 = 52, X1 = 300;
  const labX = X1 + 26;
  let W = Math.max(600, labX + Math.max(lw(la0, true), lw(lb0, !gapMode), gapTxt ? textW(gapTxt, gapFs, 800, 0.06, MONO) : 0) + 36);
  const eye = eyeRaw ? wrap2(eyeRaw, 26, 20, W - 100, 500, 0.12) : null;
  const en = enRaw ? wrap2(enRaw.toUpperCase(), 20, 20, W - 100, 600, 0.16, MONO) : null;
  if (eye) W = Math.max(W, 100 + Math.max(...eye.lines.map((x) => textW(x, eye.fs, 500, 0.12))));
  if (en) W = Math.max(W, 100 + Math.max(...en.lines.map((x) => textW(x, en.fs, 600, 0.16, MONO))));
  // 卡太宽:整体等比缩到安全宽(参考作品短内容在 scale 1.35 时也走这里,屏幕尺寸≈参考作品 600px)
  const k = Math.min(1, maxW / W);

  // ── 纵向:眉题行数决定图表下移量;没有眉题时整张卡收短
  const enH = en ? en.lines.length * 26 + 8 : 0;
  const eyeH = eye ? 26 + (eye.lines.length - 1) * Math.round(eye.fs * 1.35) : 0;
  const dy = !en && !eye ? -56 : enH + (eye ? eyeH - 26 : -26);
  const Y0 = (gapMode ? 352 : 262) + dy, TOP = 118 + dy, BOT = 376 + dy;
  const BY = Y0 - 76; // gap 模式慢线终点
  const H = 430 + dy;
  const gY = (u: number) => Y0 - (Y0 - TOP) * (Math.pow(u, 1.7) * 0.82 + u * 0.18); // 先缓后陡
  const oY = gapMode
    ? (u: number) => Y0 - (Y0 - BY) * (u * 0.8 + u * u * 0.2) // 浅浅上坡(被拉开的一方)
    : (u: number) => Y0 + (BOT - Y0) * (1 - Math.exp(-3.2 * u)) / (1 - Math.exp(-3.2)); // 先陡后平
  const pts = (f: (u: number) => number, p: number) => {
    const out: [number, number][] = [];
    const n = Math.max(1, Math.ceil(N * p));
    for (let i = 0; i <= n; i++) { const u = Math.min(p, i / N); out.push([X0 + (X1 - X0) * u, f(u)]); }
    return out;
  };
  const d = (ps: [number, number][]) => ps.map((q, i) => (i ? "L" : "M") + q[0].toFixed(2) + " " + q[1].toFixed(2)).join(" ");

  // exit(最后 0.5s:淡出 + 左移 + 轻微虚化)
  const ex = Number.isFinite(T_END) ? eInOut(prog(t, T_EX, T_END * spd)) : 0;
  const pin = eOut(prog(t, 0, 0.5));
  const cardOp = tRaw > T_END ? 0 : pin * (1 - ex);

  // 眉题逐字 0.1–0.75(kicker 与中文连成一串依次浮现)
  const eyeChars: { c: string; li: number; en: boolean }[] = [];
  en?.lines.forEach((ln, li) => Array.from(ln).forEach((c) => eyeChars.push({ c, li, en: true })));
  eye?.lines.forEach((ln, li) => Array.from(ln).forEach((c) => eyeChars.push({ c, li, en: false })));
  const ep = prog(t, 0.1, 0.75);
  const nCh = eyeChars.length;
  const charK = (i: number) => eOut(clamp(ep * nCh - i * 0.55));
  const barS = eOut(prog(t, 0.05, 0.4));

  // grid + baseline
  const gp = eOut(prog(t, 0.2, 0.7));
  const baseX2 = X0 + (X1 + 60 - X0) * gp;
  // origin
  const op = prog(t, 0.25, 0.5);
  const rp = prog(t, 0.3, 1.0);
  // lines draw 0.35 → DE
  const p = eInOut(prog(t, 0.35, DE));
  const G = pts(gY, p), O = pts(oY, p);
  const show = p > 0.0005;
  const xe = X0 + (X1 - X0) * p;
  const gT = G[G.length - 1], oT = O[O.length - 1];
  // endpoints light up DE → DE+0.4, then breathe(1.6s 周期)
  const lp = prog(t, DE, DE + 0.4), lit = eBack(lp);
  const breathe = lp >= 1 ? 0.5 + 0.5 * Math.sin(((t - DE - 0.4) * Math.PI * 2) / 1.6) : 0;
  const tipR = show ? 4 + 3 * lit + breathe * 0.8 : 0;
  const drawing = show && p < 1 ? 0.6 : 0;
  const haloOp = Math.max(drawing, lp > 0 ? (0.35 + 0.25 * breathe) * Math.min(1, lit) : 0);
  const rr = prog(t, DE, DE + 0.8);
  // labels
  const la = eOut(prog(t, DE + 0.15, DE + 0.65)), lb = eOut(prog(t, DE + 0.27, DE + 0.77));
  const nud = lp >= 1 ? Math.sin(((t - DE - 0.4) * Math.PI * 2) / 1.6) : 0;
  // gap 模式补:慢线上的里程碑亮点(画到才弹亮)+ 端点间红虚线从上往下量 + 差距标注
  const miles = gapMode ? [0.5, 0.78].map((u) => ({ u, x: X0 + (X1 - X0) * u, y: gY(u), s: eBack(prog(p, u, u + 0.12)) })) : [];
  const gapP = eOut(prog(t, DE + 0.2, DE + 0.7));
  const gapLb = eOut(prog(t, DE + 0.5, DE + 0.95));

  const ends: [string, [number, number], string][] = [["g", gT, gC], ["o", oT, oC]];
  const labelBlock = (
    l: { fs: number; lines: string[] }, col: string, arrow: string | null, cy: number, a: number, dirY: number, nudY: number,
  ) => {
    if (!l.lines.join("")) return null;
    const lh = Math.round(l.fs * 1.25);
    const h = lh * l.lines.length;
    return (
      <div data-fx-role="label" style={{
        position: "absolute", left: labX, top: cy - h / 2, display: "flex", alignItems: "center", gap: 8,
        color: col, fontWeight: 700, fontSize: l.fs, letterSpacing: "0.03em", lineHeight: `${lh}px`, whiteSpace: "nowrap",
        opacity: a, transform: `translate(${((1 - a) * -18).toFixed(1)}px,${((1 - a) * dirY).toFixed(1)}px)`,
      }}>
        {arrow && <span style={{ fontSize: 30, lineHeight: 1, display: "inline-block", transform: `translateY(${nudY.toFixed(2)}px)` }}>{arrow}</span>}
        <span>{l.lines.map((x, i) => <div key={i}>{x}</div>)}</span>
      </div>
    );
  };

  return (
    // 有终点时退场由自己收,行内 opacity:1 盖掉 hud.css 通用的 [data-outro] .hud 淡出
    // 右锚点从右边缘放大(右缘固定往左长,上面 edgeW 的不出画算法就是按这个算的);换卡居中时交给 CSS 的中心缩放
    <div className={`hud hud-anchor hud-anchor--${position}`} style={{ ...offsetVars(params), ...(Number.isFinite(T_END) ? { opacity: 1 } : null), ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}>
      <div style={{ width: W * k, height: H * k, position: "relative", flex: "none" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: `scale(${k})`, transformOrigin: "0 0" }}>
          <div data-fx-role="group" style={{
            position: "absolute", inset: 0, transformOrigin: "0% 50%", fontFamily: FONT, WebkitFontSmoothing: "antialiased",
            opacity: cardOp,
            transform: `translate(${((1 - pin) * -28 - ex * 36).toFixed(2)}px,${(ex * 10).toFixed(2)}px) scale(${(0.97 + 0.03 * pin - 0.02 * ex).toFixed(4)})`,
            filter: [bare ? BARE_SHADOW : "", ex > 0 ? `blur(${(ex * 6).toFixed(2)}px)` : ""].join(" ").trim() || "none",
          }}>
            <div style={{
              position: "absolute", inset: 0, borderRadius: 28, display: bare ? "none" : undefined,
              background: "linear-gradient(160deg,rgba(22,26,32,.84),rgba(12,14,18,.80))",
              boxShadow: "0 24px 60px rgba(0,0,0,.28),inset 0 0 0 1px rgba(255,255,255,.08)",
            }} />
            {(en || eye) && (
              <div style={{ position: "absolute", left: 40, top: 34, display: "flex", alignItems: "flex-start", gap: 14 }}>
                <span style={{
                  width: 6, height: enH + eyeH, borderRadius: 3, flex: "none",
                  background: `linear-gradient(${gC},${oC})`, transform: `scaleY(${barS.toFixed(3)})`,
                }} />
                <div>
                  {[en, eye].map((blk, bi) => blk && blk.lines.map((_, li) => (
                    <div key={`${bi}-${li}`} style={bi === 0 ? {
                      fontFamily: MONO, fontSize: blk.fs, fontWeight: 600, letterSpacing: "0.16em", lineHeight: "26px",
                      color: ACCENT_VAR[accent] ?? "#ffffff", whiteSpace: "nowrap", marginBottom: li === blk.lines.length - 1 ? 8 : 0,
                    } : {
                      fontSize: blk.fs, fontWeight: 500, letterSpacing: "0.12em", whiteSpace: "nowrap",
                      lineHeight: li === 0 ? "26px" : `${Math.round(blk.fs * 1.35)}px`, color: "rgba(255,255,255,.86)",
                    }}>
                      {eyeChars.map((ch, i) => {
                        if (ch.en !== (bi === 0) || ch.li !== li) return null;
                        const kk = charK(i);
                        const dot = ch.c === "·";
                        return (
                          <span key={i} style={{
                            display: "inline-block", opacity: Number(kk.toFixed(3)), transform: `translateY(${((1 - kk) * 12).toFixed(1)}px)`,
                            ...(dot ? { color: "rgba(255,255,255,.4)", margin: "0 .45em" } : null),
                          }}>{ch.c === " " ? " " : ch.c}</span>
                        );
                      })}
                    </div>
                  )))}
                </div>
              </div>
            )}
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
              <defs>
                <linearGradient id={`gF${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={gC} stopOpacity=".34" />
                  <stop offset="1" stopColor={gC} stopOpacity="0" />
                </linearGradient>
                <linearGradient id={`oF${uid}`} x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0" stopColor={oC} stopOpacity=".26" />
                  <stop offset="1" stopColor={oC} stopOpacity="0" />
                </linearGradient>
                <filter id={`gl${uid}`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
              </defs>
              <g>
                {Array.from({ length: 7 }, (_, i) => {
                  const x = X0 + ((X1 - X0) * i) / 6;
                  return <line key={i} x1={x} x2={x} y1={TOP - 10} y2={BOT + 10} stroke="rgba(255,255,255,.10)" strokeWidth={1.5} strokeDasharray="2 7" opacity={clamp(gp * 1.6 - i * 0.1)} />;
                })}
                <line x1={X0} y1={Y0} x2={baseX2} y2={Y0} stroke="rgba(255,255,255,.22)" strokeWidth={1.5} />
              </g>
              {show && <>
                <path d={d(G) + ` L${xe.toFixed(2)} ${Y0} L${X0} ${Y0} Z`} fill={`url(#gF${uid})`} />
                {!gapMode && <path d={d(O) + ` L${xe.toFixed(2)} ${Y0} L${X0} ${Y0} Z`} fill={`url(#oF${uid})`} />}
                <path d={d(G)} fill="none" stroke={gC} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" filter={`url(#gl${uid})`} opacity={0.55} />
                {!gapMode && <path d={d(O)} fill="none" stroke={oC} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" filter={`url(#gl${uid})`} opacity={0.5} />}
                <path data-fx-role="trace" d={d(G)} fill="none" stroke={gC} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
                <path data-fx-role="trace" d={d(O)} fill="none" stroke={oC} strokeOpacity={gapMode ? 0.42 : 1} strokeWidth={gapMode ? 3.5 : 5} strokeLinecap="round" strokeLinejoin="round" />
              </>}
              {miles.map((m) => m.s > 0 && (
                <circle key={m.u} cx={m.x} cy={m.y} r={6 * m.s} fill="#fff" />
              ))}
              {gapMode && gapP > 0 && (
                <line x1={X1} y1={gT[1] + 16} x2={X1} y2={gT[1] + 16 + (oT[1] - 10 - gT[1] - 16) * gapP}
                  stroke={RED} strokeWidth={3} strokeDasharray="8 8" opacity={Math.min(1, gapP * 2)} />
              )}
              <circle cx={X0} cy={Y0} r={(7 * eBack(op)).toFixed(2)} fill="#fff" opacity={op > 0 ? 1 : 0} />
              <circle cx={X0} cy={Y0} r={(7 + rp * 26).toFixed(2)} fill="none" stroke="#fff" strokeWidth={2} opacity={rp > 0 ? (1 - rp) * 0.8 : 0} />
              {ends.map(([key, q, c]) => (
                <g key={key} data-fx-role="pigment">
                  <circle cx={q[0]} cy={q[1]} r={8 + rr * 30} fill="none" stroke={c} strokeWidth={2.5} opacity={rr > 0 && rr < 1 ? (1 - rr) * 0.9 : 0} />
                  <circle cx={q[0]} cy={q[1]} r={14 + 10 * lit + breathe * 4} fill={c} filter={`url(#gl${uid})`} opacity={haloOp} />
                  <circle cx={q[0]} cy={q[1]} r={Math.max(0, tipR)} fill={c} opacity={show ? 1 : 0} />
                  <circle cx={q[0]} cy={q[1]} r={Math.max(0, 3 * lit)} fill="#fff" opacity={lp > 0 ? 1 : 0} />
                </g>
              ))}
            </svg>
            {labelBlock(la0, gL, "↑", TOP, la, 10, -2 - 2 * Math.max(0, nud))}
            {labelBlock(lb0, oL, gapMode ? null : "↓", gapMode ? BY : BOT, lb, -10, 2 + 2 * Math.max(0, nud))}
            {gapTxt && (
              <div style={{
                position: "absolute", left: labX, top: (TOP + BY) / 2 - gapFs * 0.65, fontFamily: MONO, fontSize: gapFs, fontWeight: 800,
                letterSpacing: "0.06em", color: RED, whiteSpace: "nowrap", lineHeight: 1.3,
                opacity: gapLb, transform: `translateX(${((1 - gapLb) * -18).toFixed(1)}px)`,
              }}>{gapTxt}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export const divergeLinesDef: EffectDef<DivergeLinesParams> = {
  id: "diverge-lines",
  name: "DivergeLines",
  description: "双线分叉图 · 一升一降此消彼长;gap 模式一快一慢,红虚线量差距",
  tags: ["生长描画", "对撞并置"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    mode: "split",
    gapLabel: "",
    kicker: "",
    kickerZh: "",
    aLabel: "升的量写这",
    bLabel: "降的量写这",
    aColor: "green",
    bColor: "alert",
    drawMs: 1600,
    bg: "dark",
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
    {
      key: "mode",
      label: "图形模式",
      type: "select",
      options: [
        { label: "分叉(一升一降)", value: "split" },
        { label: "差距(一快一慢+红虚线)", value: "gap" },
      ],
    },
    { key: "gapLabel", label: "差距标注(gap 模式,如 效率差距 Δ)", type: "text" },
    { key: "kicker", label: "EN 眉题(可空)", type: "text" },
    { key: "kickerZh", label: "中文小注(可空)", type: "text" },
    { key: "aLabel", label: "升线标签(自带↗)", type: "text" },
    { key: "bLabel", label: "降线标签(自带↘)", type: "text" },
    { key: "aColor", label: "升线颜色", type: "select", options: ACCENT_OPTIONS },
    { key: "bColor", label: "降线颜色", type: "select", options: ACCENT_OPTIONS },
    { key: "drawMs", label: "画出时长(卡点用)", type: "range", min: 400, max: 6000, step: 100, unit: "ms" },
    {
      key: "bg",
      label: "底板",
      type: "select",
      options: [
        { label: "黑玻璃", value: "dark" },
        { label: "无底板", value: "none" },
      ],
    },
    { key: "accent", label: "点缀色(眉题)", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: DivergeLines,
};

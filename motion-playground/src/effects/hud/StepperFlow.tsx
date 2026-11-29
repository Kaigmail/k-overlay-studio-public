import { Fragment } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useStageRatio } from "../../stage";
import type { EffectDef, EffectProps } from "../types";
import { useElapsed } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  GLASS_CONTROLS,
  GLASS_DEFAULTS,
  glassClass,
  glassVars,
} from "./accent";

export interface StepperFlowParams {
  theme: "dark" | "light";
  position: "center" | "top" | "bottom";
  steps: string; // 步骤名,| 分隔
  stepMs: number;
  loop: boolean;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
}

/** React Bits「Stepper」风格:编号圆点 + 连线注水,自动逐步推进 */
function StepperFlowOrig({ params, playToken }: EffectProps<StepperFlowParams>) {
  const { position, steps, stepMs, loop, accent } = params;
  const elapsed = useElapsed(playToken, 120000);
  const list = steps.split("|").map((s) => s.trim()).filter(Boolean);
  const n = list.length;
  const raw = Math.floor(Math.max(0, elapsed - 400) / stepMs);
  const act = n === 0 ? 0 : loop ? raw % n : Math.min(raw, n - 1);

  return (
    <div
      className={`hud ${glassClass(params.glass)} sp hud-anchor hud-anchor--${position}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      <div className="sp-row">
        {list.map((label, i) => (
          <Fragment key={i}>
            {i > 0 && (
              <div data-fx-role="connector" className={`sp-link ${i <= act ? "is-done" : ""}`}>
                <div className="sp-link-fill" />
              </div>
            )}
            <div data-fx-role="item" className={`sp-node ${i < act ? "is-done" : ""} ${i === act ? "is-act" : ""}`}>
              <div data-fx-role="icon" className="sp-dot">{i < act ? "✓" : i + 1}</div>
              <div className="sp-lb" data-small-text="label">{label}</div>
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

export const stepperFlowDef: EffectDef<StepperFlowParams> = {
  id: "stepper-flow",
  name: "StepperFlow",
  description: "步骤指示 · 编号圆点自动推进",
  tags: ["扫过点亮", "生长描画"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    steps: "第一步|第二步|第三步|完成",
    stepMs: 1400,
    loop: false,
    accent: "blue",
    ...GLASS_DEFAULTS,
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
        { label: "顶部", value: "top" },
        { label: "底部", value: "bottom" },
      ],
    },
    { key: "steps", label: "步骤(| 分隔)", type: "text" },
    { key: "stepMs", label: "每步时长", type: "range", min: 600, max: 4000, step: 100, unit: "ms" },
    { key: "loop", label: "循环播放", type: "toggle" },
    { key: "accent", label: "推进颜色", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
  ],
  Component: StepperFlow,
};

/** 外壳:醒目 · 垫底板时换成竖排「流程板」(StepperFlowPlate),否则走原卡,原卡 DOM 一点不变 */
function StepperFlow(props: EffectProps<StepperFlowParams>) {
  return useEmph() === "plate" ? <StepperFlowPlate {...props} /> : <StepperFlowOrig {...props} />;
}

/* ── 垫底板版「流程板」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css。
   参考作品写死的三步/时刻换成卡片参数:第 i 步在 0.4 + i·stepMs 秒开始进行;不循环(loop 在这里忽略)。
   坐标都是卡内坐标(参考作品的卡在 x88 y120,这里减掉了) */
const SP_W = 600; // 卡宽(参考作品)
const SP_MAXW = 760; // 长步骤名优先加宽到这里,再换行
const SP_MINW = 480; // 安全区再窄就整体缩小
const SP_ROW0 = 94; // 第一行文字顶
const SP_GAP = 68; // 行距 = 文字块高 + 68(单行 56 → 124)
const SP_CX = 64; // 圆点中心 x
const SP_LBL_X = 124; // 步骤名左边
const SP_ICON_W = 120;
const SP_ICON_R = 28; // 小示意右边距
const SP_NOM_H = 450; // 三步时的卡高:居中锚点按这个高度占位,步数多了往下长,不往上顶
const SP_EXIT = 0.5; // 最后 0.5s 收走
const SP_FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
const SP_CN = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];

const sClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
// 先比端点再除:没有 __end 时退场时刻是 Infinity,直接除会得 NaN,整串 transform 失效、部件全堆到左上角
const sProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const sLerp = (a: number, b: number, p: number) => a + (b - a) * p;
const sOut = (p: number) => 1 - Math.pow(1 - p, 3);
const sInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const sIn = (p: number) => p * p * p;
const sBack = (p: number) => {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};
/** 阻尼弹簧 0→1,约 0.6s 稳住 */
const sSpring = (p: number) => (p <= 0 ? 0 : 1 - Math.exp(-9 * p) * Math.cos(13 * p));
const sSpringT = (t: number, t0: number) => (t <= t0 ? 0 : sSpring(((t - t0) / 0.9) * 1.35));
const sMix = (acc: string, pct: number, to = "transparent") =>
  `color-mix(in srgb, ${acc} ${sClamp(pct, 0, 100).toFixed(1)}%, ${to})`;

/* ── 排字:先换行(最多两行,自然断开)再缩字号;只用来决定断行/字号,不求精确 ── */
const sGlyph = (ch: string) => (/[\u2E80-\uFFFF]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : 0.56);
const sTextW = (s: string, fs: number, ls: number) => Array.from(s).reduce((w, ch) => w + sGlyph(ch) * fs + ls, 0);
const sPunct = /[，。、；：！？,.;:!?）)」』”’》%…—·]/;
const sWord = /[A-Za-z0-9]/;
/** 一分为二:不拆英文单词/数字、第二行不以标点开头;优先在空格断,其次挑两行最均匀的位置 */
function sSplit2(s: string): [string, string] | null {
  const cs = Array.from(s);
  let best: [string, string] | null = null;
  let bestScore = Infinity;
  for (let i = 1; i < cs.length; i++) {
    if (sWord.test(cs[i - 1]) && sWord.test(cs[i])) continue;
    if (sPunct.test(cs[i])) continue;
    const a = cs.slice(0, i).join("").trimEnd();
    const b = cs.slice(i).join("").trimStart();
    if (!a || !b) continue;
    const wa = sTextW(a, 1, 0);
    const wb = sTextW(b, 1, 0);
    const score = Math.max(wa, wb) - (cs[i - 1] === " " || cs[i] === " " ? 0.6 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = [a, b];
    }
  }
  return best;
}
function sFit(s: string, maxW: number, base: number, oneLineMin: number, min: number, ls: number) {
  for (let fs = base; fs >= oneLineMin; fs--) if (sTextW(s, fs, ls) <= maxW) return { fs, lines: [s] };
  const two = sSplit2(s);
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(sTextW(two[0], fs, ls), sTextW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: two ?? [s] };
}

type IconKind = "shrink" | "keys" | "pip" | "fill";
/** 每步右侧的小示意:按步骤名里的「动作词」选同义的通用图形,不认话题词(换任何主题都不会误配):
    移到/挪到/移入/归位/小窗 → 小块沿弧线移进角落;节点/打点/标记/里程碑/时间轴 → 播放头扫过依次点亮几个节点;
    缩小/收缩/压缩/精简/裁 → 画框缩小;其余不画(10-10 起;「进度灌满」横条用户嫌太抽象) */
function iconKind(label: string): IconKind {
  if (/移到|挪到|移入|归位|画中画|小窗|pip|move/i.test(label)) return "pip";
  if (/节点|打点|标记|里程碑|时间轴|关键帧|milestone|key/i.test(label)) return "keys";
  if (/缩小|收缩|压缩|精简|裁|scale|resize|crop|shrink/i.test(label)) return "shrink";
  return "fill";
}

const SP_DIM = "rgba(255,255,255,.55)";
const sQ = (a: number, b: number, c: number, p: number) => (1 - p) * (1 - p) * a + 2 * (1 - p) * p * b + p * p * c;

function StepIcon({ kind, t, s, on }: { kind: IconKind; t: number; s: number; on: boolean }) {
  const acc = "var(--hud-acc)";
  let body: ReactNode = null;
  if (kind === "shrink") {
    // 内框 100% → 58%
    const k = sInOut(sProg(t, s + 0.15, s + 0.8));
    const w = sLerp(112, 66, k);
    const h = sLerp(64, 38, k);
    const r = { x: 60 - w / 2, y: 36 - h / 2, width: w, height: h, rx: 6 };
    body = (
      <>
        <rect x={4} y={4} width={112} height={64} rx={8} fill="none" stroke="rgba(255,255,255,.35)" strokeWidth={2.5} strokeDasharray="6 5" />
        <rect {...r} style={{ fill: "none", stroke: on ? acc : SP_DIM, strokeWidth: 3 }} />
        <rect {...r} style={{ fill: on ? sMix(acc, 22) : "rgba(255,255,255,.08)" }} />
      </>
    );
  } else if (kind === "keys") {
    // 播放头扫过,三个关键帧依次弹出
    const ph = sInOut(sProg(t, s + 0.1, s + 0.75));
    const hx = sLerp(10, 108, ph);
    body = (
      <>
        <line x1={6} y1={46} x2={114} y2={46} stroke="rgba(255,255,255,.35)" strokeWidth={2.5} strokeLinecap="round" />
        <line
          x1={hx} x2={hx} y1={14} y2={62} strokeWidth={2.5} strokeLinecap="round"
          stroke={on ? "#FFFFFF" : "rgba(255,255,255,0)"}
          opacity={on ? 1 - sProg(t, s + 0.75, s + 1.0) : 0}
        />
        {[22, 60, 98].map((x) => {
          const at = s + 0.1 + ((x - 10) / 98) * 0.65;
          const pp = sProg(t, at - 0.02, at + 0.3);
          const sc = pp > 0 ? sSpring(pp * 1.2) : 0.55;
          return (
            <path
              key={x} d="M0 -11 L11 0 L0 11 L-11 0 Z"
              transform={`translate(${x},46) scale(${sc.toFixed(4)})`}
              style={{ fill: pp > 0 ? acc : "rgba(255,255,255,.25)" }}
            />
          );
        })}
      </>
    );
  } else if (kind === "pip") {
    // 小窗沿弧线飞进右上角,之后轻轻漂浮
    const k = sInOut(sProg(t, s + 0.15, s + 0.95));
    const px = sQ(40, 46, 70, k);
    const py = sQ(24, 2, 12, k);
    const drift = t > s + 0.95 ? Math.sin((t - (s + 0.95)) * 2.2) * 1.6 : 0;
    let trail = "";
    if (k > 0) for (let j = 0; j <= 14; j++) {
      const p = (k * j) / 14;
      trail += (j ? "L" : "M") + (sQ(40, 46, 70, p) + 20).toFixed(1) + " " + (sQ(24, 2, 12, p) + 12).toFixed(1);
    }
    body = (
      <>
        <rect x={4} y={4} width={112} height={64} rx={8} fill="rgba(255,255,255,.06)" stroke="rgba(255,255,255,.35)" strokeWidth={2.5} />
        <path
          d={trail || "M0 0"} fill="none" strokeWidth={2.5} strokeLinecap="round" strokeDasharray="3 6"
          style={{ stroke: acc }} strokeOpacity={0.6 * (1 - sProg(t, s + 1.2, s + 2.0))}
        />
        <rect x={px} y={py + drift} width={40} height={24} rx={4} style={{ fill: on ? acc : "rgba(255,255,255,.3)" }} />
      </>
    );
  } else {
    // 通用:同一套手法(虚线框 + 琥珀色动作),进度条灌满后落一个关键点
    const k = sInOut(sProg(t, s + 0.15, s + 0.8));
    const pp = sProg(t, s + 0.78, s + 1.08);
    const sc = pp > 0 ? sSpring(pp * 1.2) : 0;
    body = (
      <>
        <rect x={4} y={4} width={112} height={64} rx={8} fill="none" stroke="rgba(255,255,255,.35)" strokeWidth={2.5} strokeDasharray="6 5" />
        <rect x={14} y={30} width={74} height={12} rx={6} fill="rgba(255,255,255,.12)" />
        <rect x={14} y={30} width={Math.max(0.001, 74 * k)} height={12} rx={6} style={{ fill: on ? acc : "rgba(255,255,255,.3)" }} />
        <path d="M0 -11 L11 0 L0 11 L-11 0 Z" transform={`translate(100,36) scale(${sc.toFixed(4)})`} style={{ fill: acc }} />
      </>
    );
  }
  return (
    <svg width={120} height={72} viewBox="0 0 120 72" style={{ display: "block", overflow: "visible" }}>
      {body}
    </svg>
  );
}

function StepperFlowPlate({ params, playToken }: EffectProps<StepperFlowParams>) {
  const bare = usePlateBare(); // 新动效·无底板:不画深色底板,高亮条/竖线/圆点/图标都保留,灰字提亮
  const { position, steps, stepMs, accent } = params;
  const tRaw = useCardElapsed(params as { __t?: number; __start?: number }, playToken);
  const spd = usePlateSpeed(); // 动画速度:每一步的卡点(0.4 + i×stepMs)不动,动作本身加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const end = (params as { __end?: number }).__end;
  const start = (params as { __start?: number }).__start ?? 0;
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const dur = typeof end === "number" ? Math.max(0, end - start) : Infinity;
  const t = Math.min(tRaw, dur);
  const EXIT = dur - SP_EXIT / spd;
  // 以 a 为起点的动作:o~e 秒(按 1 倍速写)做完,自动除以速度
  const P = (a: number, o: number, e: number) => sProg(t, a + o / spd, a + e / spd);
  const list = steps.split("|").map((x) => x.trim()).filter(Boolean);
  const n = list.length;
  const starts = list.map((_, i) => 0.4 + (i * stepMs) / 1000);

  /* ── 安全区:最大宽度 + 放不下就整体缩小 ── */
  const s = Number((params as { scale?: number }).scale) || 1;
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const stageW = vertical ? 1080 : 1920;
  const stageH = vertical ? 1920 : 1080;
  const cxA = stageW / 2 + ox; // 三种锚点都是水平居中,缩放原点在中线上
  const screenMax = (2 * Math.min(cxA - 48, stageW - 48 - cxA)) / s;
  // 躲脸只按默认大小、默认位置(scale=1、offset=0)算:三种锚点默认都在正中间,让不开脸,
  // 所以只剩不出画这条(真实 scale / offset)。用户拉大就真的变大,拖开也不变窄
  const maxW = screenMax;
  const lblMaxFor = (W: number) => W - SP_LBL_X - SP_ICON_W - SP_ICON_R - 44; // 44 = 进行中右挪 8 + 放大 4%(约 18) + 间距 18
  const fitAll = (W: number) => list.map((l) => sFit(l, lblMaxFor(W), 44, 40, 30, 1));
  let W = Math.min(SP_W, Math.max(SP_MINW, maxW));
  let fits = fitAll(W);
  if (fits.some((f) => f.lines.length > 1 || f.fs < 44)) {
    // 有步骤名放不下一行:安全区允许的话先加宽,再换行
    const need = Math.max(...list.map((l) => sTextW(l, 44, 1))) + SP_LBL_X + SP_ICON_W + SP_ICON_R + 44;
    const W2 = Math.max(W, Math.min(SP_MAXW, maxW, need));
    if (W2 > W) {
      W = W2;
      fits = fitAll(W);
    }
  }
  let k = maxW < SP_MINW ? maxW / SP_MINW : 1;

  /* ── 每行的几何:文字块高 bh,圆点中心 c ── */
  const rows = fits.map((f) => {
    const lh = f.lines.length > 1 ? Math.round(f.fs * 1.18) : 56;
    const bh = Math.max(56, f.lines.length * lh);
    return { ...f, lh, bh };
  });
  const rowY: number[] = [];
  rows.reduce((y, r) => (rowY.push(y), y + r.bh + SP_GAP), SP_ROW0);
  const cY = rows.map((r, i) => rowY[i] + r.bh / 2);
  const last = n - 1;
  const H = n ? rowY[last] + rows[last].bh + 52 : 202;
  const boxH = position === "bottom" ? H : Math.min(H, SP_NOM_H);
  // 竖下来太高:按锚点算出卡的上缘,底边不出画(留 40)
  const topOf = (kk: number) => {
    if (vertical && position !== "bottom") return 96 + oy; // 竖版半让:从顶上 96 挂
    if (position === "top") return 110 + oy;
    if (position === "bottom") return stageH - 120 + oy - H * kk * s;
    return stageH / 2 + oy - (boxH * kk * s) / 2;
  };
  for (let i = 0; i < 20 && k > 0.6; i++) {
    const bottom = topOf(k) + H * k * s;
    if (bottom <= stageH - 40 && topOf(k) >= 40) break;
    k = Math.max(0.6, k - 0.02);
  }

  /* ── 全局进退场 ── */
  const enter = sOut(P(0, 0, 0.45));
  const exitP = sIn(sProg(t, EXIT, dur - 0.02));
  const cardScaleX = sLerp(0.86, 1, sBack(P(0, 0, 0.5))) * (1 - 0.12 * exitP);
  const hp = sOut(P(0, 0.1, 0.5));
  const hx = sIn(sProg(t, EXIT, EXIT + 0.3 / spd));
  const cnt = starts.filter((x) => t >= x).length;

  const st = (i: number) => {
    const a = P(starts[i], 0, 0.35);
    const nxt = i < last ? starts[i + 1] : Infinity;
    const d = Number.isFinite(nxt) ? P(nxt, 0, 0.32) : 0;
    return { a, d, s: starts[i] };
  };

  // 竖线:从第一颗圆点下缘到最后一颗上缘;每进一步,光点把上一段灌满
  const r0 = n ? cY[0] + 30 : 0;
  const r2 = n ? cY[last] - 30 : 0;
  const railEnter = sOut(P(0, 0.15, 0.6));
  const railExit = sIn(sProg(t, EXIT + 0.05 / spd, EXIT + 0.35 / spd));
  let fillPx = 0;
  let sparkOp = 0;
  for (let i = 1; i < n; i++) {
    const f = sInOut(P(starts[i], -0.05, 0.3));
    fillPx += f * (cY[i] - cY[i - 1]);
    if (f > 0 && f < 1) sparkOp = Math.sin(Math.PI * f);
  }
  const fTop = n ? cY[0] : 0;

  // 高亮条:弹簧从上一步滑到下一步(高度跟着行高走)
  const hlTop = (i: number) => cY[i] - rows[i].bh / 2 - 26;
  const hlH = (i: number) => rows[i].bh + 52;
  let hlY = n ? hlTop(0) : 0;
  let hlHt = n ? hlH(0) : 0;
  for (let i = 1; i < n; i++) {
    const m = sSpringT(starts[i] + (t - starts[i]) * spd, starts[i]);
    hlY += m * (hlTop(i) - hlTop(i - 1));
    hlHt += m * (hlH(i) - hlH(i - 1));
  }
  const hlIn = n ? sOut(P(starts[0], 0, 0.35)) : 0;

  const abs: CSSProperties = { position: "absolute", left: 0, top: 0 };
  const acc = "var(--hud-acc)";

  return (
    <div
      className={`hud spx hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由下面照搬的滑出淡出负责
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent] ?? ACCENT_VAR.orange, ...offsetVars(params), opacity: 1,
        // 缩放原点和 topOf 的挂法对齐:从上沿挂的(竖版半让、顶部)往下长,底部往上长,不顶出画面(scale=1 时不影响画面)
        transformOrigin: position === "bottom" ? "50% 100%" : vertical || position === "top" ? "50% 0" : undefined,
      }}
    >
      <div style={{ position: "relative", width: W * k, height: boxH * k }}>
        <div
          style={{
            ...abs, width: W, height: H, transformOrigin: "0 0", transform: `scale(${k})`,
            fontFamily: SP_FONT, WebkitFontSmoothing: "antialiased", color: "#fff", filter: bare ? BARE_SHADOW : undefined,
          }}
        >
          {/* 底板:横向弹开 + 从左滑入;退场左滑收窄淡出 */}
          <div
            data-fx-role="group"
            style={{
              ...abs, width: W, height: H, borderRadius: 28, display: bare ? "none" : undefined,
              background: "linear-gradient(160deg, rgba(28,26,30,.88), rgba(14,13,16,.84))",
              boxShadow: "0 24px 60px rgba(0,0,0,.28), inset 0 0 0 1.5px rgba(255,255,255,.08)",
              transformOrigin: "0 50%",
              opacity: enter * (1 - exitP),
              transform: `translateX(${(sLerp(-40, 0, enter) - 30 * exitP).toFixed(2)}px) scaleX(${cardScaleX.toFixed(4)})`,
            }}
          />
          {/* 头:流程 · N 步 + 右上 n / N 计数 */}
          <div
            style={{
              ...abs, left: 48, top: 30, width: W - 90, height: 40, display: "flex", alignItems: "center",
              justifyContent: "space-between", color: acc, fontSize: 24, fontWeight: 600, letterSpacing: 4, whiteSpace: "nowrap",
              opacity: hp * (1 - hx),
              transform: `translateY(${sLerp(10, 0, hp).toFixed(2)}px) translateX(${(-24 * hx).toFixed(2)}px)`,
            }}
          >
            <span>流程 · {n <= 10 ? `${SP_CN[n]}步` : `${n} 步`}</span>
            <span style={{ color: bare ? "rgba(255,255,255,.88)" : "rgba(255,255,255,.55)", fontVariantNumeric: "tabular-nums", letterSpacing: 1 }}>
              <b style={{ color: "#fff", fontWeight: 700 }}>{cnt}</b> / {n}
            </span>
          </div>
          {/* 高亮条 */}
          {n > 0 && (
            <div
              style={{
                ...abs, left: 24, width: W - 48, height: hlHt, borderRadius: 20,
                background: `linear-gradient(90deg, ${sMix(acc, 22)}, ${sMix(acc, 5)})`,
                boxShadow: `inset 3px 0 0 ${acc}`,
                transformOrigin: "0 50%",
                opacity: hlIn * (1 - sIn(sProg(t, EXIT, EXIT + 0.25 / spd))),
                transform: `translateY(${hlY.toFixed(2)}px) scaleX(${sLerp(0.92, 1, hlIn).toFixed(4)})`,
              }}
            />
          )}
          {/* 竖线底 + 灌满 + 光点 */}
          {n > 1 && (
            <>
              <div
                style={{
                  ...abs, left: SP_CX - 2, top: r0, width: 4, height: r2 - r0, borderRadius: 2,
                  background: "rgba(255,255,255,.14)", transformOrigin: "50% 0",
                  transform: `scaleY(${(railEnter * (1 - railExit)).toFixed(4)})`, opacity: 1 - railExit,
                }}
              />
              <div
                style={{
                  ...abs, left: SP_CX - 2, top: fTop, width: 4, height: Math.max(0.001, fillPx), borderRadius: 2,
                  background: `linear-gradient(${sMix(acc, 55, "white")}, ${acc})`, opacity: 1 - railExit,
                }}
              />
              <div
                style={{
                  ...abs, width: 18, height: 18, borderRadius: "50%", background: sMix(acc, 30, "white"),
                  boxShadow: `0 0 18px 6px ${sMix(acc, 75)}`,
                  opacity: sparkOp * (1 - railExit),
                  transform: `translate(${SP_CX - 9}px, ${(fTop + fillPx - 9).toFixed(2)}px)`,
                }}
              />
            </>
          )}
          {/* 各步 */}
          {list.map((label, i) => {
            const S = st(i);
            const inP = sOut(P(0, 0.18 + i * 0.09, 0.58 + i * 0.09));
            const oo = 0.04 * (last - i); // 退场自下而上错开
            const outP = sIn(sProg(t, EXIT + oo / spd, EXIT + (0.32 + oo) / spd));
            const vis = inP * (1 - outP);
            const dx = sLerp(-26, 0, inP) - 40 * outP;
            const cy = cY[i];
            const live = S.a > 0 && S.d < 1;
            const pop = S.a > 0 ? 1 + 0.18 * Math.sin(Math.PI * P(S.s, 0, 0.3)) : 1;
            const dpop = S.d > 0 ? 1 + 0.16 * Math.sin(Math.PI * S.d) : 1;
            // 变成进行中时一次性外扩光圈;最后一步之后保持慢呼吸
            const rp = P(S.s, 0, 0.7);
            let ringOp = rp > 0 && rp < 1 ? (1 - rp) * 0.9 : 0;
            let ringSc = 1 + rp * 0.9;
            if (i === last && t > S.s + 0.7 / spd) {
              const ph = (((t - S.s) * spd - 0.7) / 1.4) % 1;
              ringOp = (1 - ph) * 0.45;
              ringSc = 1 + ph * 0.7;
            }
            const lo = bare ? 0.75 : 0.5; // 未开始的步骤名:无底板时别太淡
            const lblOp = S.a > 0 ? sLerp(lo, 1, S.a) - 0.18 * S.d : lo;
            const lblScale = 1 + 0.04 * S.a * (1 - S.d);
            const row = rows[i];
            const dotTf = `translate(${(SP_CX - 28 + dx).toFixed(2)}px, ${(cy - 28).toFixed(2)}px)`;
            return (
              <Fragment key={i}>
                <div
                  style={{
                    ...abs, width: 56, height: 56, borderRadius: "50%", boxSizing: "border-box", border: `2px solid ${acc}`,
                    opacity: ringOp * vis, transform: `${dotTf} scale(${ringSc.toFixed(4)})`,
                  }}
                />
                <div
                  data-fx-role="icon"
                  style={{
                    ...abs, width: 56, height: 56, borderRadius: "50%", boxSizing: "border-box",
                    display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, fontWeight: 700,
                    background: "rgb(34,31,36)",
                    border: `2.5px solid ${S.a > 0 ? acc : "rgba(255,255,255,.32)"}`,
                    boxShadow: S.a > 0 ? `0 0 ${(22 * S.a * (1 - 0.5 * S.d)).toFixed(2)}px ${sMix(acc, 55 * S.a)}` : "none",
                    opacity: vis,
                    transform: `${dotTf} scale(${(pop * dpop * sLerp(0.6, 1, inP)).toFixed(4)})`,
                  }}
                >
                  {/* 完成:琥珀实心 + 画勾 */}
                  <div style={{ position: "absolute", inset: -2.5, borderRadius: "50%", background: acc, opacity: S.d }} />
                  <span
                    style={{
                      position: "relative", color: S.a > 0 ? sMix(acc, 60, "white") : "rgba(255,255,255,.5)",
                      opacity: 1 - sProg(S.d, 0, 0.4),
                    }}
                  >
                    {i + 1}
                  </span>
                  <svg width={56} height={56} style={{ position: "absolute", left: -2.5, top: -2.5 }}>
                    <path
                      d="M17 29 L25 37 L40 20" fill="none" stroke="#1a1410" strokeWidth={5}
                      strokeLinecap="round" strokeLinejoin="round" strokeDasharray="40"
                      strokeDashoffset={40 * (1 - sOut(sProg(S.d, 0.25, 1)))}
                    />
                  </svg>
                </div>
                <div
                  data-fx-role="item"
                  style={{
                    ...abs, fontSize: row.fs, fontWeight: 700, letterSpacing: 1, lineHeight: `${row.lh}px`,
                    whiteSpace: "nowrap", textShadow: "0 2px 10px rgba(0,0,0,.35)",
                    color: live ? "#FFFFFF" : S.d > 0 ? "#F3EADB" : "#FFFFFF",
                    opacity: vis * lblOp, transformOrigin: "0 50%",
                    transform: `translate(${(SP_LBL_X + dx + 8 * S.a * (1 - S.d)).toFixed(2)}px, ${(cy - (row.lines.length * row.lh) / 2).toFixed(2)}px) scale(${lblScale.toFixed(4)})`,
                  }}
                >
                  {row.lines.map((ln, j) => (
                    <div key={j}>{ln}</div>
                  ))}
                </div>
                {/* 步骤名对不上动作词时(兜底的「进度灌满」横条)不画:用户 10-10 说看不懂、太抽象 */}
                {iconKind(label) !== "fill" && <div
                  style={{
                    ...abs, width: SP_ICON_W, height: 72,
                    opacity: vis * (S.a > 0 ? sLerp(0.45, 1, S.a) - 0.15 * S.d : 0.4),
                    transform: `translate(${(W - SP_ICON_W - SP_ICON_R + dx).toFixed(2)}px, ${(cy - 36).toFixed(2)}px)`,
                  }}
                >
                  <StepIcon kind={iconKind(label)} t={S.s + (t - S.s) * spd} s={S.s} on={S.a > 0} />
                </div>}
              </Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}

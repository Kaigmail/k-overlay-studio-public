import { useId, useMemo } from "react";
import { useStageRatio } from "../../stage";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface FormulaPillParams {
  theme: "dark" | "light";
  position: "left" | "right" | "bottom" | "center";
  /** 左侧小图标(矢量图标名,如 people/bolt/target;空=不显示) */
  icon: string;
  /** 公式文本,用 = 和 → 分节,如 "邀请好友 = 额度重置 → 需求被点燃" */
  text: string;
  /** 结果节(→ 之后)颜色,默认达成绿 */
  resAccent?: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

interface Seg {
  op: string | null;
  text: string;
}

/** 按 = 和 → 切成节,操作符单独渲染 */
function parseFormula(raw: string): Seg[] {
  const segs: Seg[] = [];
  let buf = "";
  let op: string | null = null;
  for (const ch of raw) {
    if (ch === "=" || ch === "→") {
      segs.push({ op, text: buf.trim() });
      buf = "";
      op = ch;
    } else {
      buf += ch;
    }
  }
  segs.push({ op, text: buf.trim() });
  return segs.filter((s) => s.text || s.op);
}

/**
 * 公式药丸(图表脚注式):图标 + A = B → C 一行讲完一个机制。
 * 自动配色:首节白、中间节跟点缀色、→ 后的结果节绿——"因果链"看颜色就懂。
 * 钉在图表/证据块下方,块讲完一起退场。
 */
function FormulaPillClassic({ params, playToken }: EffectProps<FormulaPillParams>) {
  const { position, icon, text, resAccent, accent } = params;
  const entered = useEnter(playToken);
  const segs = parseFormula(text);
  const lastArrow = segs.map((s) => s.op).lastIndexOf("→");

  return (
    <div
      className={`hud fpl hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ["--fpl-c" as string]: ACCENT_VAR[resAccent ?? ""] ?? "#46d07c",
        ...offsetVars(params),
      }}
    >
      <div data-fx-role="group" className="fpl-pill">
        {icon && hasVecIcon(icon) && (
          <span data-fx-role="icon" className="fpl-icon">
            <VecIcon name={icon} size={21} />
          </span>
        )}
        {segs.map((s, i) => (
          <span key={i} className="fpl-seg">
            {s.op && <em data-fx-role="connector" className="fpl-op">{s.op}</em>}
            <b className={i === 0 ? "fpl-a" : lastArrow >= 0 && i >= lastArrow ? "fpl-c" : "fpl-b"}>
              {s.text}
            </b>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ── 垫底板版「公式药丸」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css。
   排版先按参考作品原尺寸(字 35px)算,再整体乘 r = 字号/35。默认字号 22 = 原卡字号,
   所以开关垫底板卡片大小不跳;参考作品那一版相当于 scale 1.6。 */
const X_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const X_F0 = 22; // 默认字号(缩放前)
const X_H = 84; // 单行药丸高(参考尺寸)
const X_PITCH = 64; // 换行后的行距
const X_INK = "#F7F4EE";
/** 参考作品的绿;其余点缀色照主题令牌 */
const X_COLOR: Record<string, string> = { green: "#5BE08A" };
const xColor = (k: string | undefined, fb: string) => X_COLOR[k ?? ""] ?? ACCENT_VAR[k ?? ""] ?? fb;
const X_BOLT = "M33.5 11 L19 33 H29 L26 49 L41.5 26 H31.5 Z";

const xClamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const xProg = (t: number, a: number, d: number) => xClamp((t - a) / d);
const xLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const xOutCubic = (k: number) => 1 - Math.pow(1 - k, 3);
const xInCubic = (k: number) => k * k * k;
const xOutExpo = (k: number) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k));
/** 欠阻尼弹簧:t<0 为 0,之后趋近 1,带一次轻微过冲(原样照搬) */
function xSpring(t: number, freq = 9, damp = 0.55) {
  if (t <= 0) return 0;
  const w = freq;
  const z = damp;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
}

/* 量字宽:canvas 按参考字体量,量不到(无 DOM)就按字形估 */
let xCtx: CanvasRenderingContext2D | null | undefined;
function xMeasure(s: string, fs: number, weight: number) {
  if (xCtx === undefined) xCtx = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
  if (xCtx) {
    xCtx.font = `${weight} ${fs}px ${X_FONT}`;
    return xCtx.measureText(s).width;
  }
  return Array.from(s).reduce((w, ch) => w + (/[⺀-￿]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : 0.56) * fs, 0);
}
/** 参考尺寸下一段字的宽:35px 粗体 + 每字 1px 字距 */
const xTextW = (cs: string[]) => xMeasure(cs.join(""), 35, 700) + cs.length;
const X_EQ_W = () => xMeasure("=", 32, 400);

type XKind = "a" | "b" | "c";
interface XUnit {
  op: string | null;
  kind: XKind;
  chars: string[];
}
interface XPiece {
  seg: number;
  from: number; // 这一截在本节里的起始字序号
  chars: string[];
  op: string | null; // 只有一节的第一截带操作符
  kind: XKind;
  line: number;
  opX: number; // 操作符左边(= 字 / 箭头 svg)
  x: number; // 字左边
  w: number; // 字宽
}

/** 按断点(全局字序号:在这个字前换行)排版,返回各截位置和每行宽(参考尺寸) */
function xLayout(units: XUnit[], breaks: number[], hasIcon: boolean) {
  const startX = hasIcon ? 12 + 60 + 18 : 30;
  const pieces: XPiece[] = [];
  const lineW: number[] = [];
  let line = 0;
  let x = startX;
  let g = 0;
  const bset = new Set(breaks);
  units.forEach((u, si) => {
    let from = 0;
    while (from < u.chars.length || (from === 0 && u.chars.length === 0)) {
      // 找这一截的终点:下一个断点或节尾
      let to = u.chars.length;
      for (let k = from + 1; k < u.chars.length; k++) if (bset.has(g + k)) { to = k; break; }
      if (from === 0 && bset.has(g) && x > startX) {
        lineW.push(x + 30);
        line++;
        x = startX;
      }
      if (from > 0) {
        lineW.push(x + 30);
        line++;
        x = startX;
      }
      const op = from === 0 ? u.op : null;
      let opX = x;
      if (op === "→") {
        opX = x + 8;
        x += 8 + 60 + 4;
      } else if (op) {
        opX = x + 10;
        x += 10 + X_EQ_W() + 10;
      }
      const cs = u.chars.slice(from, to);
      const w = xTextW(cs);
      const chipM = u.kind === "a" ? 0 : 12;
      const tx = x + chipM;
      pieces.push({ seg: si, from, chars: cs, op, kind: u.kind, line, opX, x: tx, w });
      x = tx + w + chipM;
      if (u.chars.length === 0) break;
      from = to;
    }
    g += u.chars.length;
  });
  lineW.push(x + 30);
  return { pieces, lineW, width: Math.max(...lineW) };
}

/** 能不能在全局字序号 k 前断开:英文单词不拆、标点不放行首 */
function xCanBreak(flat: string[], k: number) {
  const a = flat[k - 1];
  const b = flat[k];
  if (!a || !b) return false;
  if (/[A-Za-z0-9]/.test(a) && /[A-Za-z0-9]/.test(b)) return false;
  return !/[，。、！？：；,.!?:;）)」』》]/.test(b);
}

/** 定字号和断行:单行原字号 → 单行微缩 → 两行(从原字号往下缩) → 下限字号贪心多行 */
function xFit(units: XUnit[], hasIcon: boolean, maxW: number, floor: number) {
  const flat = units.flatMap((u) => u.chars);
  const segStart = new Set<number>();
  units.reduce((g, u) => (segStart.add(g), g + u.chars.length), 0);
  const one = xLayout(units, [], hasIcon);
  for (let F = X_F0; F >= X_F0 * 0.9; F -= 0.5) if ((one.width * F) / 35 <= maxW) return { F, breaks: [] as number[] };
  // 两行:挑最均衡的断点;节和节之间断(操作符带到下一行)不罚,节内断罚一点
  let best: { k: number; w: number; cost: number } | null = null;
  for (let k = 1; k < flat.length; k++) {
    const atSeg = segStart.has(k);
    if (!atSeg && !xCanBreak(flat, k)) continue;
    const w = xLayout(units, [k], hasIcon).width;
    const cost = w * (atSeg ? 1 : 1.25);
    if (!best || cost < best.cost) best = { k, w, cost };
  }
  if (best) for (let F = X_F0; F >= floor; F -= 0.5) if ((best.w * F) / 35 <= maxW) return { F, breaks: [best.k] };
  // 兜底:下限字号按宽度贪心折成多行(宁可多一行也不出画)
  const lim = (maxW * 35) / floor;
  const ok = (k: number) => segStart.has(k) || xCanBreak(flat, k);
  const breaks: number[] = [];
  let cur = 0;
  for (let guard = 0; guard < flat.length; guard++) {
    const lw = xLayout(units, breaks, hasIcon).lineW;
    if (lw[lw.length - 1] <= lim) break;
    let pick = -1;
    let pickSeg = -1; // 放得下的最远「节与节之间」断点:优先在这里断,不拆词
    for (let b = cur + 1; b < flat.length; b++) {
      if (!ok(b)) continue;
      if (xLayout(units, [...breaks, b], hasIcon).lineW[breaks.length] <= lim) {
        pick = b;
        if (segStart.has(b)) pickSeg = b;
      } else if (pick < 0) pick = b; // 一个字都放不下时也至少往前走
      else break;
    }
    if (pickSeg > cur && pickSeg - cur >= (pick - cur) * 0.6) pick = pickSeg;
    if (pick < 0) break;
    breaks.push(pick);
    cur = pick;
  }
  return { F: floor, breaks };
}

/** 卡片最大宽(缩放前):横版不越过人脸线,竖版左右各留 48 不出画;把 scale 和 offsetX 算进去。
 *  人脸线只按默认位置(offsetX=0)、默认大小(scale=1)算(拉大就真的变大):手动拖开就锁住卡宽只平移,拖动后只防出画(离边 48)。 */
function xMaxWidth(vertical: boolean, position: string, s: number, ox: number) {
  if (vertical) return xWidthWithin(1080, position, s, ox, 48);
  return Math.min(xWidthWithin(1920, position, 1, 0, 1220), xWidthWithin(1920, position, s, ox, 48));
}

/** 卡的远端边不越过离画面边 lim 的那条线时,允许的最大宽 */
function xWidthWithin(SW: number, position: string, s: number, ox: number, lim: number) {
  const M = 48;
  const edge = 120;
  if (position === "left") return (SW - lim - edge - ox) / s;
  if (position === "right") {
    // 垫底板版把右锚点的缩放原点改在右边(见下方 transformOrigin):左边缘 = (SW−120+ox) − W·s
    return (SW - edge + ox - lim) / s;
  }
  return (SW - 2 * M - 2 * Math.abs(ox)) / s;
}

function FormulaPillPlate({ params, playToken }: EffectProps<FormulaPillParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色药丸底(连扫光),圆章和彩色小药丸是内容保留
  const { position, icon, text, resAccent, accent } = params;
  const extra = params as FormulaPillParams & { scale?: number; __scale?: number; __start?: number; __end?: number; __t?: number };
  const spd = usePlateSpeed(); // 动画速度:没有卡点参数,整套时间表用「卡内时间 × 速度」走,退场仍对齐真实结束时刻
  const t = useCardElapsed(extra, playToken) * spd;
  const uid = useId().replace(/:/g, "");
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const acc = xColor(accent, "#FF8A3D");
  const res = X_COLOR[resAccent ?? "green"] ?? ACCENT_VAR[resAccent ?? ""] ?? "#46d07c";
  const iconName = (icon ?? "").trim().toLowerCase();
  const hasIcon = Boolean(iconName) && hasVecIcon(iconName);

  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  // 锁住版式(默认):断行按没拖动时的宽算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const limR = xMaxWidth(vertical, position, s, params.offsetX ?? 0) * 0.97;
  const lim0 = xMaxWidth(vertical, position, s, 0) * 0.97;
  const maxW = params.reflowOnDrag ? limR : lim0;

  // ── 排版(只随内容/可用宽变,和时间无关) ──
  const lay = useMemo(() => {
    const segs = parseFormula(text);
    const lastArrow = segs.map((sg) => sg.op).lastIndexOf("→");
    const units: XUnit[] = segs.map((sg, i) => ({
      op: sg.op,
      kind: i === 0 ? "a" : lastArrow >= 0 && i >= lastArrow ? "c" : "b",
      chars: Array.from(sg.text),
    }));
    // 正文渲染后不小于 30px(默认字号本身更小时不再往下缩,只换行)
    const floor = Math.min(X_F0, 30 / s);
    const fit = xFit(units, hasIcon, maxW, floor);
    return { units, F: fit.F, ...xLayout(units, fit.breaks, hasIcon) };
  }, [text, hasIcon, maxW, s]);
  const { units, pieces, lineW } = lay;
  const r = lay.F / 35;
  const nLines = lineW.length;
  const fullW = lay.width;
  const fullH = X_H + (nLines - 1) * X_PITCH;
  const cy = (line: number) => 42 + line * X_PITCH;

  // ── 时间表:参考作品 0.22/0.56/1.04s 三节落位;节多了按同样间隔往后排,太长就整体压缩 ──
  const nSeg = units.length;
  const stg = units.map((u) => Math.min(0.035, 0.45 / Math.max(1, u.chars.length)));
  const gaps = units.map((u, i) => (i === 0 ? 0 : (u.op === "→" ? 0.48 : 0.34) + Math.max(0, units[i - 1].chars.length - 6) * stg[i - 1] * 0.5));
  const gapSum = gaps.reduce((a, b) => a + b, 0);
  const end = extra.__end;
  const dur = typeof end === "number" ? Math.max(0, end - (extra.__start ?? 0)) * spd : Infinity;
  const budget = Math.max(0.82, Math.min(1.8, (Number.isFinite(dur) ? dur : 99) * 0.32));
  const gk = gapSum > budget ? budget / gapSum : 1;
  const segT: number[] = [];
  gaps.reduce((acc0, gp, i) => (segT[i] = acc0 + gp * gk), 0.22);
  const opT = units.map((u, i) => (u.op === "→" ? segT[i] - 0.12 * gk : segT[i] - 0.08 * gk));
  const charT0 = (si: number) => (si === 0 ? segT[0] : segT[si] + 0.06);
  const lastT = segT[nSeg - 1] ?? 0.22;
  const settle = lastT + 0.41; // 参考作品 1.45s 全部定格
  const out = dur - 0.5;
  const pulses: number[] = [];
  for (let p = settle + 0.95; p < Math.min(out - 0.5, t + 1); p += 1.2) pulses.push(p);

  // ── 退场:out→end 从右往左收回,再整体缩走 ──
  const ko = xProg(t, out, 0.5);
  const kOutCollapse = xInCubic(xProg(t, out, 0.32));
  const kOutVanish = xInCubic(xProg(t, out + 0.22, 0.28));

  // ── 药丸外框:先是一颗圆点,每节内容出现时弹性伸长一次(换行就往下长一行) ──
  const grow0 = xSpring(t, 11, 0.7);
  let w = 84;
  let h = X_H;
  let edgeW = 84;
  let seenLine = 0;
  pieces.forEach((pc) => {
    const at =
      pc.from > 0
        ? charT0(pc.seg) + pc.from * stg[pc.seg] - 0.1
        : pc.op === "→"
          ? opT[pc.seg] - 0.02
          : segT[pc.seg] - 0.04;
    const gk2 = xSpring(t - at, 10, 0.72);
    const isLast = pc === pieces[pieces.length - 1];
    const target = isLast ? fullW : Math.max(edgeW, pc.x + pc.w + 30);
    w += (target - edgeW) * gk2;
    edgeW = target;
    if (pc.line > seenLine) {
      h += X_PITCH * gk2;
      seenLine = pc.line;
    }
  });
  w = xLerp(w, 84, kOutCollapse);
  h = xLerp(h, X_H, kOutCollapse);
  const clipR = Math.max(0, fullW - w) * r;
  const clipB = Math.max(0, fullH - h) * r;
  const sc = xLerp(0.2, 1, grow0) * xLerp(1, 0.6, kOutVanish);

  // ── 闪电圆章:弹入 + 一次放电闪光;光环入场扩散一次,停留期按节拍「充电」 ──
  const ki = xSpring(t - 0.08, 12, 0.45);
  const flash = Math.exp(-Math.pow((t - 0.3) / 0.08, 2));
  const haloK = xProg(t, 0.2, 0.6);
  let haloA = haloK > 0 && haloK < 1 ? (1 - haloK) * 0.9 : 0;
  let haloS = 0.8 + xOutCubic(haloK) * 0.6;
  for (const p of pulses) {
    const hk = xProg(t, p, 0.9);
    if (hk > 0 && hk < 1) {
      haloA = Math.max(haloA, (1 - hk) * 0.55);
      haloS = 0.85 + xOutCubic(hk) * 0.55;
    }
  }
  const breathOn = xProg(t, settle - 0.05, 0.4);
  const breath = 0.5 + 0.5 * Math.sin((t - settle - 0.05) * 2.2);
  let nudge = 0;
  for (const p of pulses) {
    const nk = xProg(t, p, 0.6);
    if (nk > 0 && nk < 1) nudge += Math.sin(nk * Math.PI) * 5;
  }
  const ks = xProg(t, settle + 0.1, 0.9);
  const rowOp = 1 - xInCubic(xProg(t, out, 0.3));
  const px = (n: number) => +(n * r).toFixed(2);
  const fitX = lockFit(params.reflowOnDrag, limR, lim0, px(fullW));

  return (
    <div
      className={`hud fplx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场由下面照搬的收回缩走负责
      // 右锚点从右边缩放:放大不往画外凸,可用宽只受人脸线限制;换卡居中时交给 CSS 的中心缩放
      style={{ ["--hud-acc" as string]: acc, ...offsetVars(params), opacity: 1, ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "right center" } : {}) }}
    >
      <div style={{ position: "relative", width: px(fullW), height: px(fullH), zoom: fitX < 1 ? fitX : undefined }}>
        <div
          data-fx-role="group"
          style={{
            position: "absolute", left: 0, top: 0, width: px(fullW), height: px(fullH),
            fontFamily: X_FONT, transformOrigin: `${px(42)}px ${px(42)}px`,
            transform: `scale(${sc.toFixed(4)})`, opacity: +(xClamp(grow0 * 3) * (1 - kOutVanish)).toFixed(4),
          }}
        >
          <div style={{ position: "absolute", inset: 0, filter: `drop-shadow(0 ${px(10)}px ${px(22)}px rgba(0,0,0,0.35))`, display: bare ? "none" : undefined }}>
            <div
              style={{
                position: "absolute", inset: 0, borderRadius: px(42), overflow: "hidden",
                background: "linear-gradient(180deg, rgba(34,32,30,0.92) 0%, rgba(18,17,16,0.92) 100%)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14), inset 0 0 0 1px rgba(255,255,255,0.07)",
                clipPath: `inset(0 ${clipR.toFixed(2)}px ${clipB.toFixed(2)}px 0 round ${px(42)}px)`,
              }}
            >
              {/* 停留期:一道光扫过药丸 */}
              <div
                style={{
                  position: "absolute", top: px(-20), bottom: px(-20), left: 0, width: px(160),
                  background: "linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.10) 50%, rgba(255,255,255,0) 100%)",
                  opacity: ks > 0 && ks < 1 ? 1 : 0,
                  transform: `translateX(${px(xLerp(-200, fullW + 40, xInCubic(ks) * 0.4 + ks * 0.6))}px) skewX(-18deg)`,
                }}
              />
            </div>
          </div>
          <div
            style={{
              position: "absolute", inset: 0, opacity: +rowOp.toFixed(4), filter: bare ? BARE_SHADOW : undefined,
              clipPath: `inset(${px(-20)}px ${clipR.toFixed(2)}px ${clipB > 0 ? clipB.toFixed(2) : px(-20)}px 0)`,
            }}
          >
            {hasIcon && (
              <div
                data-fx-role="icon"
                style={{
                  position: "absolute", left: px(12), top: px(12), width: px(60), height: px(60),
                  transform: `scale(${ki.toFixed(4)}) rotate(${((1 - ki) * -40).toFixed(2)}deg)`,
                }}
              >
                <div
                  style={{
                    position: "absolute", inset: px(-10), borderRadius: "50%", border: `${px(2)}px solid ${acc}`,
                    opacity: +(haloA * (1 - ko)).toFixed(4), transform: `scale(${haloS.toFixed(4)})`,
                  }}
                />
                {/* 圆章呼吸光:颜色跟点缀色,亮度用透明度算 */}
                <div
                  style={{
                    position: "absolute", inset: 0, borderRadius: "50%",
                    boxShadow: `0 0 ${px(10 + breath * 10 * breathOn)}px ${acc}`,
                    opacity: +(0.35 + 0.25 * breath * breathOn).toFixed(4),
                  }}
                />
                <div
                  style={{
                    position: "absolute", inset: 0, borderRadius: "50%",
                    background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0) 55%), radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 58%, rgba(0,0,0,0.16) 100%), ${acc}`,
                    boxShadow: "0 0 0 1px rgba(255,255,255,0.18) inset",
                  }}
                />
                <div
                  style={{
                    position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff",
                    filter: `drop-shadow(0 0 ${px(2 + flash * 10)}px rgba(255,240,200,${(0.5 + flash * 0.5).toFixed(3)}))`,
                  }}
                >
                  {iconName === "bolt" ? (
                    <svg width={px(60)} height={px(60)} viewBox="0 0 60 60" style={{ position: "absolute", left: 0, top: 0 }}>
                      <path d={X_BOLT} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="1.5" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <VecIcon name={iconName} size={px(34)} />
                  )}
                </div>
              </div>
            )}
            {pieces.map((pc, pi) => {
              const y = cy(pc.line);
              const t0 = charT0(pc.seg) + pc.from * stg[pc.seg];
              const chipT = pc.from === 0 ? segT[pc.seg] : t0 - 0.06;
              const color = pc.kind === "a" ? X_INK : pc.kind === "b" ? acc : res;
              const kc = xOutExpo(xProg(t, chipT, 0.42));
              const pop = pc.kind === "c" ? Math.exp(-Math.pow((t - (segT[pc.seg] + 0.38)) / 0.12, 2)) : 0;
              const oT = opT[pc.seg];
              const kl = xOutCubic(xProg(t, oT, 0.24));
              const kh = xSpring(t - (oT + 0.14), 13, 0.55);
              const ke = xSpring(t - oT, 14, 0.6);
              return (
                <div key={pi}>
                  {pc.op === "→" && (
                    <svg
                      data-fx-role="connector"
                      width={px(64)} height={px(40)} viewBox="0 0 64 40"
                      style={{ position: "absolute", left: px(pc.opX), top: px(y - 20), overflow: "visible" }}
                    >
                      <defs>
                        <linearGradient id={`${uid}a${pi}`} gradientUnits="userSpaceOnUse" x1="4" x2="56" y1="20" y2="20">
                          <stop offset="0" style={{ stopColor: pc.seg > 0 && units[pc.seg - 1].kind === "c" ? res : acc }} />
                          <stop offset="1" style={{ stopColor: res }} />
                        </linearGradient>
                      </defs>
                      <path
                        d="M4 20 H54" stroke={`url(#${uid}a${pi})`} strokeWidth="4" strokeLinecap="round" fill="none"
                        strokeDasharray="50" strokeDashoffset={(50 * (1 - kl)).toFixed(2)} opacity={kl > 0 ? 1 : 0}
                      />
                      <path
                        d="M44 10 L56 20 L44 30" style={{ stroke: res }} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none"
                        opacity={xClamp((t - oT - 0.14) / 0.08).toFixed(3)}
                        transform={`translate(${((1 - kh) * -14 + nudge).toFixed(2)} 0)`}
                      />
                    </svg>
                  )}
                  {pc.op && pc.op !== "→" && (
                    <span
                      data-fx-role="connector"
                      style={{
                        position: "absolute", left: px(pc.opX), top: px(y - 16), fontSize: px(32), lineHeight: 1,
                        color: bare ? "rgba(247,244,238,0.88)" : "rgba(247,244,238,0.55)", fontWeight: 400, whiteSpace: "nowrap",
                        opacity: +xClamp((t - oT) / 0.12).toFixed(3), transform: `scaleX(${ke.toFixed(4)})`,
                      }}
                    >
                      {pc.op}
                    </span>
                  )}
                  {pc.kind !== "a" && (
                    <div
                      style={{
                        position: "absolute", left: px(pc.x - 12), top: px(y - 26.5), width: px(pc.w + 24), height: px(53),
                        transformOrigin: "left center", transform: `scaleX(${kc.toFixed(4)})`, opacity: kc > 0 ? 1 : 0,
                      }}
                    >
                      <div style={{ position: "absolute", inset: 0, borderRadius: px(14), background: color, opacity: +((pc.kind === "c" ? 0.14 + pop * 0.16 : 0.16)).toFixed(4) }} />
                      <div style={{ position: "absolute", inset: 0, borderRadius: px(14), boxShadow: `inset 0 0 0 ${px(1.5)}px ${color}`, opacity: pc.kind === "c" ? 0.4 : 0.45 }} />
                    </div>
                  )}
                  <span
                    data-fx-role="item"
                    style={{
                      position: "absolute", left: px(pc.x), top: px(y - 17.5), fontSize: px(35), lineHeight: 1,
                      letterSpacing: px(1), fontWeight: 700, color, whiteSpace: "nowrap",
                    }}
                  >
                    {pc.chars.map((c, i) => {
                      const ts = t0 + i * stg[pc.seg];
                      const k = xSpring(t - ts, 14, 0.62);
                      const o = xClamp((t - ts) / 0.12);
                      return (
                        <span
                          key={i}
                          style={{
                            display: "inline-block", whiteSpace: "pre", opacity: +o.toFixed(4),
                            transform: `translateY(${px((1 - k) * 22)}px)`,
                            filter: o < 1 ? `blur(${px((1 - o) * 4)}px)` : undefined,
                          }}
                        >
                          {c}
                        </span>
                      );
                    })}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 醒目 · 垫底板时整张换成 FormulaPillPlate;关着时走原版,DOM 一点不变 */
function FormulaPill(props: EffectProps<FormulaPillParams>) {
  return useEmph() === "plate" ? <FormulaPillPlate {...props} /> : <FormulaPillClassic {...props} />;
}

export const formulaPillDef: EffectDef<FormulaPillParams> = {
  id: "formula-pill",
  name: "FormulaPill",
  description: "公式药丸 · 图标 + A = B → C,一行讲完一个机制",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "bottom",
    icon: "people",
    text: "起因写这 = 机制写这 → 结果写这",
    resAccent: "green",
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
        { label: "底部", value: "bottom" },
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "icon", label: "小图标(矢量名:people/bolt/target…,空=无)", type: "text" },
    { key: "text", label: "公式(用 = 和 → 分节,自动配色)", type: "text" },
    { key: "accent", label: "中间节颜色", type: "select", options: ACCENT_OPTIONS },
    { key: "resAccent", label: "结果节颜色(→ 之后)", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: FormulaPill,
};

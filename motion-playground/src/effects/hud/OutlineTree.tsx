import { useId, type CSSProperties, type ReactNode } from "react";
import { useStageRatio } from "../../stage";
import type { EffectDef, EffectProps } from "../types";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useElapsed, useEnter } from "../useAnimation";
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
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface OutlineTreeParams {
  theme: "dark" | "light";
  position: "left" | "right";
  root: string;
  kids: string; // 子项 | 分隔,*关键词* 高亮
  stepMs: number; // 每个子项间隔
  /** 新动效下父卡上方的小标题,留空不显示 */
  eyebrow?: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
}

function renderKid(text: string) {
  return text.split(/(\*[^*]+\*)/).map((seg, i) =>
    seg.startsWith("*") && seg.endsWith("*") ? (
      <span className="ot-key" key={i}>{seg.slice(1, -1)}</span>
    ) : (
      <span key={i}>{seg}</span>
    ),
  );
}

/** 总-分结构树:父级立住 → L 型连接线画出 → 子项缩进滑入 */
function OutlineTreeClassic({ params, playToken }: EffectProps<OutlineTreeParams>) {
  const { position, root, kids, stepMs, accent } = params;
  const entered = useEnter(playToken);
  const elapsed = useElapsed(playToken, 30000);
  const list = kids.split("|").map((s) => s.trim()).filter(Boolean);
  // 第 i 个子项在 600 + i*stepMs 后开始画线
  const liveCount = Math.max(0, Math.floor((elapsed - 600) / stepMs) + 1);

  return (
    <div
      data-fx-role="group" className={`hud ${glassClass(params.glass)} ot hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      <div data-fx-role="item" className="ot-root">{root}</div>
      <div className="ot-kids">
        {list.map((kid, i) => (
          <div className={`ot-kid ${i < liveCount ? "is-on" : ""}`} key={i}>
            <span data-fx-role="connector" className="ot-elbow" />
            <span data-fx-role="item" className="ot-kid-text">{renderKid(kid)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ===================== 醒目 · 垫底板:总分结构 =====================
 * 动法逐拍照搬隔离 Opus 的一次性作品(board.html 的 renderAt),改成 React 行内样式:
 * 「总」卡弹簧滑入、标题逐字上浮(数字用强调色)、底部进度条擦满后被 n-1 道刻度切成 n 份 →
 * 主干跟着最新子项往下长、光点沿主干滑到新节点 → 圆角分支描出、节点弹出、「分」卡弹簧滑入(右侧小格标出第几份)→
 * *关键词* 在子项落定后马克笔刷出、弹一下,整张子卡慢呼吸发光 → 全部出齐后光点沿主干缓慢循环 →
 * 最后 0.5s 子卡自下而上、主干、父卡最后,侧移 + 模糊 + 淡出。
 * 坐标系 = 参考作品底板内像素(父卡 620 宽,原点 = 父卡左上角);安全区放不下时整体按 k 等比缩。 */
const OT_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const OT_PW = 620; // 父卡宽
const OT_TX = 38; // 主干 x(参考 110 - 72)
const OT_CX = 78; // 子卡左缘(参考 150 - 72)
const OT_CW = 500; // 子卡宽
const OT_INK = "#F6F3EC";
const OT_PLATE_BG = "linear-gradient(180deg, rgba(22,24,30,0.80), rgba(14,15,20,0.78))";
const OT_PLATE_SH = "0 18px 40px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.06)";

const otClamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const otProg = (t: number, a: number, d: number) => otClamp((t - a) / d);
const otOut = (x: number) => 1 - Math.pow(1 - x, 3);
const otIn = (x: number) => x * x * x;
const otInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** 阻尼弹簧 0→1,带轻微回弹(参考原式) */
const otSpring = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(9.5 * x));
const f4 = (v: number) => v.toFixed(4);
/** 强调色按百分比透明 / 提亮(百分比是 JS 里算好的数字) */
const otAcc = (pct: number) => `color-mix(in srgb, var(--hud-acc) ${otClamp(pct, 0, 100).toFixed(1)}%, transparent)`;
const otAccLight = (pct: number) => `color-mix(in srgb, var(--hud-acc) ${pct}%, #FFFFFF)`;

/* 字宽估算 + 断行 */
const otEm = (c: string) =>
  (c.codePointAt(0) ?? 0) >= 0x2e80 ? 1 : /[A-Z]/.test(c) ? 0.68 : /[0-9]/.test(c) ? 0.6 : /[a-z]/.test(c) ? 0.55 : c === " " ? 0.3 : 0.4;
const otW = (s: string, fs: number, ls = 0) => Array.from(s).reduce((w, c) => w + otEm(c) * fs + ls, 0);
/** c:0 普通 / 1 数字(强调色) / 2 关键词(整块不拆) / 3 间隔点「·」 */
type OtTok = { s: string; c: number };
const OT_NO_HEAD = /^[，,、。.;；:：!！?？)）」』%·]/;
const OT_BREAK_AFTER = /[，,、。;；:：!！?？]$/;
/** 贪心断行:超宽时优先断在最近 6 个字内的标点后(前一行至少 6 成宽);否则断在当前字前,行首不放标点 */
function otWrap(toks: OtTok[], maxW: number, tw: (tk: OtTok) => number): OtTok[][] {
  const lines: OtTok[][] = [];
  let cur: OtTok[] = [];
  let w = 0;
  const sum = (a: OtTok[]) => a.reduce((x, tk) => x + tw(tk), 0);
  for (const tk of toks) {
    const kw = tw(tk);
    if (cur.length && tk.s !== " " && w + kw > maxW) {
      let cut = cur.length;
      for (let i = cur.length - 1; i > Math.max(0, cur.length - 6); i--) {
        if (OT_BREAK_AFTER.test(cur[i - 1].s) && sum(cur.slice(0, i)) >= maxW * 0.6) {
          cut = i;
          break;
        }
      }
      if (cut === cur.length && OT_NO_HEAD.test(tk.s) && cut > 1) cut--;
      lines.push(cur.slice(0, cut));
      cur = cur.slice(cut);
      while (cur.length && cur[0].s === " ") cur.shift();
      w = sum(cur);
    }
    if (!cur.length && tk.s === " ") continue;
    cur.push(tk);
    w += kw;
  }
  while (cur.length && cur[cur.length - 1].s === " ") cur.pop();
  if (cur.length) lines.push(cur);
  return lines;
}
/** 两行时把断点挪到中间附近,免得第二行只剩一两个字 */
function otBalance(toks: OtTok[], maxW: number, w: (tk: OtTok) => number): OtTok[][] {
  const lines = otWrap(toks, maxW, w);
  if (lines.length !== 2) return lines;
  const total = toks.reduce((a, tk) => a + w(tk), 0);
  for (let mw = Math.ceil(total / 2); mw < maxW; mw += 4) {
    const l = otWrap(toks, mw, w);
    if (l.length === 2) return l;
  }
  return lines;
}
/** 先换行(最多两行)再缩字号;缩到下限还放不下就按下限多行 */
function otFit(toks: OtTok[], maxW: number, base: number, min: number, tw: (tk: OtTok, fs: number) => number) {
  for (let fs = Math.max(base, min); fs >= min; fs -= 0.5) {
    const lines = otBalance(toks, maxW, (tk) => tw(tk, fs));
    if (lines.length <= 2) return { fs, lines };
  }
  return { fs: min, lines: otBalance(toks, maxW, (tk) => tw(tk, min)) };
}
/** 父级:数字/英文单词整块,数字用强调色 */
const otRootToks = (s: string): OtTok[] =>
  (s.match(/\d+(?:\.\d+)?|[A-Za-z]+|./gu) ?? []).map((x) => ({ s: x, c: /^\d/.test(x) ? 1 : 0 }));
/** 子项:*关键词* 整块(过长才拆字);「·」做成间隔点(去掉两侧空格) */
function otKidToks(s: string): OtTok[] {
  const out: OtTok[] = [];
  s.split(/(\*[^*]+\*)/).forEach((seg) => {
    if (!seg) return;
    if (seg.startsWith("*") && seg.endsWith("*") && seg.length > 2) {
      const k = seg.slice(1, -1);
      if (Array.from(k).length <= 8) out.push({ s: k, c: 2 });
      else Array.from(k).forEach((ch) => out.push({ s: ch, c: 2 }));
      return;
    }
    seg
      .replace(/\s*·\s*/g, "·")
      .match(/\d+|[A-Za-z]+|./gu)
      ?.forEach((x) => out.push({ s: x, c: x === "·" ? 3 : 0 }));
  });
  return out;
}

/** 安全区里卡片最大宽度:左锚右缘 ≤ x700;右锚左缘 ≥ x1220;竖版左右各留 48。
 *  横版人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:拉大就真的变大,手动拖开卡宽锁住,不再越拖越窄;
 *  出画(离边 48)按真实 scale、offsetX 算 */
function otMaxWidth(position: string, vertical: boolean, ox: number, s: number) {
  const stageW = vertical ? 1080 : 1920;
  if (position === "left") {
    const frame = (stageW - 48 - 120 - ox) / s;
    return vertical ? frame : Math.min(700 - 120, frame);
  }
  // 右锚点从右边缘缩放(根元素 transformOrigin right):右缘固定 SW−120+ox,左缘 = 右缘 − W·s,只防左缘出画
  const frame = (stageW - 120 + ox - 48) / s;
  return vertical ? frame : Math.min(stageW - 120 - 1220, frame);
}

function OutlineTreePlate({ params, playToken }: EffectProps<OutlineTreeParams>) {
  const bare = usePlateBare(); // 新动效·无底板:父卡/子卡的深色卡身、描边、投影(含关键词卡的呼吸辉光)去掉;主干、编号块、进度条、小格保留
  const { position, root, kids, stepMs, accent } = params;
  const gid = useId().replace(/:/g, "");
  const tRaw = useCardElapsed(params as any, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const P = params as unknown as { __start?: number; __end?: number; scale?: number; vTier?: string };
  const dur = typeof P.__end === "number" ? Math.max(0, P.__end - (P.__start ?? 0)) : Infinity;
  const t = Math.max(0, tRaw);
  const spd = usePlateSpeed(); // 动画速度:子项出场时刻(stepMs 排程)不动,每个动作本身按它加快
  const ta = t * spd; // 以卡起点为锚的动作(父卡、标题字、进度条)用的「按 1 倍速计的流逝秒数」
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const PA = (a: number, o: number, d: number) => otProg(t, a + o / spd, d / spd);
  const OUT = dur - 0.5 / spd; // 参考:4.6 结束、4.1 起收;退场按速度缩短,仍恰好在结束时刻前收完
  const dirX = position === "left" ? 1 : -1; // 参考从左滑入;右侧镜像
  const cardScale = Number(P.scale) || 1;
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;

  const list = (kids ?? "").split("|").map((s) => s.trim()).filter(Boolean);
  const n = list.length;
  const step = Math.max(0.1, (Number(stepMs) || 400) / 1000);
  const START = list.map((_, i) => 0.6 + i * step); // 参考 [0.6, 1.0, 1.4, 1.8, 2.2]
  const rootToks = otRootToks((root ?? "").trim());
  const eyebrow = (params.eyebrow ?? "总 · 拆解").trim();
  const kidToks = list.map(otKidToks);
  const hasKey = kidToks.map((tk) => tk.some((x) => x.c === 2));

  // ---- 版面(父卡内坐标),k = 整体缩放 ----
  // 锁住版式(默认):版面缩放和字号下限按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽/多高重新排
  const reflow = !!params.reflowOnDrag;
  const limR = otMaxWidth(position, vertical, ox, cardScale);
  const lim0 = otMaxWidth(position, vertical, 0, cardScale);
  const maxW = reflow ? limR : lim0;
  const kW = Math.min(1, maxW / OT_PW);
  const vHalf = vertical && (P.vTier ?? "still") === "half";
  // 竖版半让线只按默认大小、默认位置(scale=1、offsetY=0)算,拉大真的变大、往下拖不再越拖越小,只防出画(离底 40)
  const maxHAt = (y: number) => vHalf
    ? Math.min(700 - 12 - 96, (2 * (1920 - 40 - 96 - Math.max(0, y))) / (1 + cardScale))
    : (2 * ((vertical ? 960 : 540) - 40 - Math.abs(y))) / cardScale;
  const maxHR = maxHAt(oy);
  const maxH0 = maxHAt(0);
  const maxH = reflow ? maxHR : maxH0;
  const segOn = n <= 12; // 右侧小格:条数太多就不画
  const lay = (k: number, floors: boolean) => {
    const kk = k * cardScale; // 屏幕上实际像素 = 版面像素 × kk
    const fl = (base: number, min: number) => (floors ? Math.max(base, min / kk) : base);
    const EF = fl(15, 18); // 眉题
    const TF0 = fl(38, 44); // 父级标题
    // 标题:先试参考的 0.02em 字距,一行放不下先收掉字距,再换行
    const titleW = OT_PW - 26 - 14;
    let tls = 0.02;
    let tf = otFit(rootToks, titleW, TF0, TF0, (tk, fs) => otW(tk.s, fs, fs * tls));
    if (tf.lines.length > 1) {
      tls = 0;
      tf = otFit(rootToks, titleW, TF0, TF0, (tk, fs) => otW(tk.s, fs));
    }
    const TLH = tf.fs * 1.3;
    // 小标题:默认 0.32em 字距;太长先收字距,再缩字号(屏上不小于 18)
    let els = 0.32;
    let ef = EF;
    if (eyebrow && otW(eyebrow, ef, ef * els) > titleW) {
      els = 0.08;
      ef = Math.max(fl(10, 18), Math.min(EF, titleW / Math.max(0.01, otW(eyebrow, 1, els))));
    }
    const titleTop = eyebrow ? 20 + EF * 1.4 + 6 : 20;
    const PH = titleTop + Math.max(1, tf.lines.length) * TLH + 28; // 参考 124
    const LF = fl(28, 30); // 子项正文
    const HF = (LF * 31) / 28; // 关键词
    const IF = fl(15, 18); // 序号
    const IB = (IF * 28) / 15; // 序号方块
    const SW = segOn ? Math.max(5, Math.min(16, (96 - 4 * (n - 1)) / Math.max(1, n))) : 0;
    const segW = segOn ? SW * n + 4 * (n - 1) : 0;
    const textW = OT_CW - 16 - IB - 14 - (segOn ? segW + 12 : 0) - 18;
    const tw = (tk: OtTok, fs: number) =>
      tk.c === 2 ? otW(tk.s, (fs * 31) / 28) * 1.06 + 8 : tk.c === 3 ? fs * 0.4 + 20 : otW(tk.s, fs) * 1.03;
    const kf = kidToks.map((tk) => otFit(tk, textW, LF, LF, tw));
    const KLH = LF * 1.36;
    const rowH = kf.map((f) => (f.lines.length <= 1 ? Math.max(54, LF * 1.93) : f.lines.length * KLH + 18));
    const rowTop: number[] = [];
    let y = PH + 32;
    rowH.forEach((h) => {
      rowTop.push(y);
      y += h + 12;
    });
    const H = n ? y - 12 : PH;
    return { EF, ef, els, tf, tls, TLH, titleTop, PH, LF, HF, IF, IB, SW, kf, KLH, rowH, rowTop, H };
  };
  // 找放得下的最大 k(字号下限随 k 变,从大往小扫);带下限怎么都放不下,才让字号跟着整体缩
  let k = kW;
  let L = lay(k, true);
  if (L.H * k > maxH) {
    let found = false;
    for (let kk = kW - 0.01; kk >= 0.4; kk -= 0.01) {
      const l = lay(kk, true);
      if (l.H * kk <= maxH) {
        k = kk;
        L = l;
        found = true;
        break;
      }
    }
    if (!found) {
      L = lay(1, false);
      k = Math.min(kW, maxH / L.H);
    }
  }
  const PH = L.PH;
  // 屏幕上的版面宽高 = PW·k / H·k,拖动后放不下就整体缩
  const fitX = Math.min(lockFit(reflow, limR, lim0, OT_PW * k), lockFit(reflow, maxHR, maxH0, L.H * k));
  const rowY = (i: number) => L.rowTop[i] + L.rowH[i] / 2; // 分支接入点

  // ---- 退场:子卡自下而上,主干、父卡最后(参考 exitAmt) ----
  const eStep = n > 5 ? 0.25 / n : 0.05;
  const exitAmt = (order: number) => (Number.isFinite(dur) ? otIn(otProg(t, OUT + (order * eStep) / spd, 0.25 / spd)) : 0);

  if (t >= dur) {
    return <div className={`hud otp hud-anchor hud-anchor--${position}`} style={{ ...offsetVars(params), opacity: 1 }} />;
  }

  // ---- 父卡 ----
  const pIn = otProg(ta, 0, 0.45);
  const pOut = exitAmt(n);
  const ps = otSpring(pIn);
  const fill = otInOut(otProg(ta, 0.2, 0.45));

  // ---- 主干跟着最新子项往下长;退场时从上往下缩回 ----
  let reach = PH;
  START.forEach((s, i) => {
    const g = otOut(PA(s, -0.18, 0.22));
    const target = rowY(i) - 14;
    const prev = i === 0 ? PH : rowY(i - 1) - 14;
    if (g > 0) reach = prev + (target - prev) * g;
  });
  const trunkOut = exitAmt(n - 0.5);
  const topY = PH + (reach - PH) * trunkOut;

  // ---- 光点:沿主干滑到每个新节点,出齐后缓慢循环 ----
  let sy: number | null = null;
  let so = 0;
  START.forEach((s, i) => {
    const kp = PA(s, -0.2, 0.26);
    if (kp > 0 && kp < 1) {
      const from = i === 0 ? PH : rowY(i - 1);
      sy = from + (rowY(i) - from) * otInOut(kp);
      so = Math.sin(Math.PI * kp);
    }
  });
  if (sy === null && n > 0 && (t - START[n - 1]) * spd > 0.3 && t < OUT) {
    const cyc = (((t - START[n - 1]) * spd - 0.3) % 1.4) / 1.4;
    sy = PH + (rowY(n - 1) - PH) * otInOut(cyc);
    so = 0.7 * Math.sin(Math.PI * cyc);
  }

  const abs = (s: CSSProperties): CSSProperties => ({ position: "absolute", ...s });
  const plate = (extra: CSSProperties): CSSProperties => ({
    position: "absolute",
    boxSizing: "border-box",
    borderRadius: 14,
    background: OT_PLATE_BG,
    border: "1px solid rgba(255,255,255,0.10)",
    boxShadow: OT_PLATE_SH,
    color: OT_INK,
    transformOrigin: "0 50%",
    ...extra,
    ...(bare ? { background: undefined, borderColor: "transparent", boxShadow: undefined } : null),
  });

  // 父级标题逐字上浮
  let ci = 0;
  const titleLines = L.tf.lines.map((ln, li) => (
    <div key={li} style={{ height: L.TLH, lineHeight: `${L.TLH}px`, whiteSpace: "nowrap" }}>
      {ln.map((tk, ti) => {
        const c = otOut(otProg(ta, 0.06 + ci++ * 0.018, 0.32));
        return (
          <span
            key={ti}
            style={{ display: "inline-block", whiteSpace: "pre", opacity: f4(c), transform: `translateY(${((1 - c) * 18).toFixed(2)}px)`, color: tk.c === 1 ? "var(--hud-acc)" : undefined }}
          >
            {tk.s}
          </span>
        );
      })}
    </div>
  ));

  // 子项一行:连续同类字并成一段;关键词段带马克笔 + 弹一下
  const renderKidLine = (ln: OtTok[], i: number, hb: number, popS: number): ReactNode[] => {
    const runs: OtTok[] = [];
    ln.forEach((tk) => {
      const last = runs[runs.length - 1];
      if (last && last.c === tk.c && tk.c !== 3) last.s += tk.s;
      else runs.push({ ...tk });
    });
    return runs.map((ru, ri) =>
      ru.c === 2 ? (
        <span
          key={ri}
          style={{ position: "relative", display: "inline-block", color: otAccLight(70), fontWeight: 800, fontSize: L.HF, transformOrigin: "50% 70%", transform: `scale(${f4(popS)})`, zIndex: 0 }}
        >
          <i style={{ position: "absolute", left: -4, right: -4, bottom: 2, height: 12, borderRadius: 3, background: otAcc(38), transformOrigin: "0 50%", transform: `scaleX(${f4(hb)})`, zIndex: -1 }} />
          {ru.s}
        </span>
      ) : ru.c === 3 ? (
        <span key={ri} style={{ color: bare ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.45)", margin: "0 10px" }}>
          ·
        </span>
      ) : (
        <span key={`${i}-${ri}`} style={{ whiteSpace: "pre" }}>
          {ru.s}
        </span>
      ),
    );
  };

  const PW = OT_PW;
  const H = L.H;
  return (
    <div
      className={`hud otp hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出,退场由照搬的分层收走负责
      // 右锚点从右边缘缩放(纵向保持中心),拉大往左长,不往右冒出画;居中挪位时交给 hud.css
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, transformOrigin: position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? "right center" : undefined }}
    >
      <div data-fx-role="group" style={{ position: "relative", width: PW * k, height: H * k, flex: "none", zoom: fitX < 1 ? fitX : undefined }}>
        <div
          style={{ position: "absolute", left: 0, top: 0, width: PW, height: H, transformOrigin: "0 0", transform: `scale(${f4(k)})`, fontFamily: OT_FONT, color: OT_INK, WebkitFontSmoothing: "antialiased", textAlign: "left", filter: bare ? BARE_SHADOW : undefined }}
        >
          {/* 主干 + 分支 + 节点 + 光点 */}
          <svg width={PW} height={H} viewBox={`0 0 ${PW} ${H}`} style={abs({ left: 0, top: 0, overflow: "visible" })} aria-hidden>
            <defs>
              <radialGradient id={`otp-pulse-${gid}`}>
                <stop offset="0" style={{ stopColor: otAccLight(20) }} />
                <stop offset="0.4" style={{ stopColor: "var(--hud-acc)", stopOpacity: 0.8 }} />
                <stop offset="1" style={{ stopColor: "var(--hud-acc)", stopOpacity: 0 }} />
              </radialGradient>
            </defs>
            <path
              data-fx-role="connector"
              d={`M ${OT_TX} ${topY.toFixed(2)} L ${OT_TX} ${Math.max(topY, reach).toFixed(2)}`}
              fill="none"
              style={{ stroke: "var(--hud-acc)" }}
              strokeOpacity={0.85}
              strokeWidth={2.5}
              strokeLinecap="round"
              opacity={f4(1 - trunkOut)}
            />
            {list.map((_, i) => {
              const y = rowY(i);
              const b = otOut(PA(START[i], -0.04, 0.2));
              const out = exitAmt(n - 1 - i);
              const nb = otSpring(PA(START[i], 0.12, 0.3));
              return (
                <g key={i}>
                  <path
                    data-fx-role="connector"
                    d={`M ${OT_TX} ${y - 14} Q ${OT_TX} ${y} ${OT_TX + 14} ${y} L ${OT_CX - 6} ${y}`}
                    pathLength={1}
                    fill="none"
                    style={{ stroke: "var(--hud-acc)" }}
                    strokeOpacity={0.85}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeDasharray="1 1"
                    strokeDashoffset={f4(1 - b)}
                    opacity={f4((b > 0 ? 1 : 0) * (1 - out))}
                  />
                  <circle cx={OT_CX - 6} cy={y} r={Math.max(0, 4.5 * nb * (1 - out)).toFixed(3)} style={{ fill: "var(--hud-acc)" }} />
                </g>
              );
            })}
            {sy !== null && <circle cx={OT_TX} cy={(sy as number).toFixed(2)} r={9} fill={`url(#otp-pulse-${gid})`} opacity={f4(so)} />}
          </svg>

          {/* 总:父卡 */}
          <div
            data-fx-role="item"
            style={plate({
              left: 0,
              top: 0,
              width: PW,
              height: PH,
              padding: "20px 14px 0 26px",
              opacity: f4(otOut(otClamp(pIn * 2)) * (1 - pOut)),
              transform: `translateX(${(dirX * ((1 - ps) * -40 - pOut * 30)).toFixed(2)}px) scale(${f4(0.96 + 0.04 * ps)})`,
              filter: pOut > 0 ? `blur(${(pOut * 6).toFixed(2)}px)` : "none",
            })}
          >
            {eyebrow && (
              <div data-small-text="eyebrow" style={{ fontSize: L.ef, height: L.EF * 1.4, lineHeight: `${L.EF * 1.4}px`, letterSpacing: `${L.els}em`, color: otAcc(90), fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden" }}>
                {eyebrow}
              </div>
            )}
            <div data-fx-role="label" style={{ marginTop: eyebrow ? 6 : 0, fontSize: L.tf.fs, fontWeight: 700, letterSpacing: `${L.tls}em` }}>
              {titleLines}
            </div>
            <div style={abs({ left: 26, right: 26, bottom: 14, height: 6, borderRadius: 3, background: "rgba(255,255,255,0.10)", overflow: "hidden" })}>
              <div style={abs({ left: 0, top: 0, bottom: 0, width: "100%", background: `linear-gradient(90deg, var(--hud-acc), ${otAccLight(55)})`, transformOrigin: "0 50%", transform: `scaleX(${f4(fill)})` })} />
              {n > 1 &&
                list.slice(1).map((_, j) => (
                  <div
                    key={j}
                    style={abs({ top: -3, left: `${(((j + 1) * 100) / n).toFixed(3)}%`, width: 2, height: 12, background: "rgba(14,15,20,0.95)", transform: `scaleY(${f4(otSpring(otProg(ta, 0.45 + j * 0.04, 0.3)))})` })}
                  />
                ))}
            </div>
          </div>

          {/* 分:子卡 */}
          {list.map((_, i) => {
            const s = START[i];
            const out = exitAmt(n - 1 - i);
            const a = PA(s, 0.06, 0.5);
            const sp = otSpring(a);
            const key = hasKey[i];
            // 关键词:马克笔刷出 + 弹一下 + 停留期慢呼吸发光
            const e0 = (t - s) * spd - 0.32; // 关键词刷出点之后按 1 倍速计的流逝秒数
            const hb = otInOut(PA(s, 0.32, 0.32));
            const pop = PA(s, 0.37, 0.5);
            const popS = 1 + 0.14 * Math.sin(Math.PI * otClamp(pop)) * (1 - pop * 0.6);
            const breath = 0.5 + 0.5 * Math.sin((e0 * 2 * Math.PI) / 1.6);
            const glowOn = otClamp((e0 - 0.4) / 0.4) * (1 - out);
            const shadow = key
              ? `0 18px 40px rgba(0,0,0,0.28), 0 0 ${(14 + 14 * breath).toFixed(1)}px ${otAcc(28 * glowOn * (0.5 + 0.5 * breath))}, inset 0 1px 0 rgba(255,255,255,0.06)`
              : OT_PLATE_SH;
            return (
              <div
                key={i}
                data-fx-role="item"
                style={plate({
                  left: OT_CX,
                  top: L.rowTop[i],
                  width: OT_CW,
                  height: L.rowH[i],
                  display: "flex",
                  alignItems: "center",
                  padding: "0 18px 0 16px",
                  borderColor: key ? otAcc(55) : "rgba(255,255,255,0.10)",
                  boxShadow: shadow,
                  opacity: f4(otOut(otClamp(a * 2.2)) * (1 - out)),
                  transform: `translateX(${(dirX * ((1 - sp) * -28 - out * 36)).toFixed(2)}px) scaleX(${f4(0.94 + 0.06 * sp)})`,
                  filter: out > 0 ? `blur(${(out * 5).toFixed(2)}px)` : "none",
                })}
              >
                <div
                  data-small-text="index"
                  style={{ fontSize: L.IF, fontWeight: 700, color: "#16171C", background: key ? "var(--hud-acc)" : OT_INK, borderRadius: 6, width: L.IB, height: L.IB, display: "flex", alignItems: "center", justifyContent: "center", marginRight: 14, flex: "none" }}
                >
                  {i + 1}
                </div>
                <div data-fx-role="label" style={{ fontSize: L.LF, fontWeight: 600, position: "relative", zIndex: 0, minWidth: 0 }}>
                  {L.kf[i].lines.map((ln, li) => (
                    <div key={li} style={{ whiteSpace: "nowrap", lineHeight: `${L.KLH}px` }}>
                      {renderKidLine(ln, i, hb, popS)}
                    </div>
                  ))}
                </div>
                {segOn && (
                  <div style={{ marginLeft: "auto", paddingLeft: 12, display: "flex", gap: 4, flex: "none" }}>
                    {list.map((__, j) => (
                      <b key={j} style={{ display: "block", width: L.SW, height: 6, borderRadius: 2, background: j === i ? "var(--hud-acc)" : "rgba(255,255,255,0.14)" }} />
                    ))}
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

function OutlineTree(props: EffectProps<OutlineTreeParams>) {
  // 醒目 · 垫底板:整张换成参考作品的「总分结构」板(见 OutlineTreePlate);关着时原版 DOM 一点不变
  return useEmph() === "plate" ? <OutlineTreePlate {...props} /> : <OutlineTreeClassic {...props} />;
}

export const outlineTreeDef: EffectDef<OutlineTreeParams> = {
  id: "outline-tree",
  name: "OutlineTree",
  description: "结构树 · 连接线画出,子项逐层展开",
  tags: ["生长描画", "逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    root: "总-分结构放这里",
    kids: "原因 A:每条*逐级展开*|原因 B:关键词可以*高亮*|原因 C:讲一条,长一条",
    stepMs: 900,
    eyebrow: "总 · 拆解",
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
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
      ],
    },
    { key: "root", label: "总(父级)", type: "text" },
    { key: "kids", label: "分(子项,| 分隔,*关键词*)", type: "text" },
    { key: "stepMs", label: "子项间隔", type: "range", min: 400, max: 2000, step: 100, unit: "ms" },
    { key: "eyebrow", label: "父卡小标题(精修版用,可空)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: OutlineTree,
};

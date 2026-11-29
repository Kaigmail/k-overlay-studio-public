import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { cloneElement, Children, useContext, useId } from "react";
import type { ReactElement, ReactNode } from "react";
import { BARE_SHADOW, EMPH_CONTROL, useEmph, usePlateBare } from "../styles/emph";
import { StageRatioContext } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import { TryFirst } from "./TryFirst";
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
import { motionControl, withMotion } from "./motion";

export interface IconVetoParams {
  /** 竖版让位档(只在 9:16 生效):这张卡新拖进来默认半让 */
  vTier?: "still" | "half" | "full";
  theme: "dark" | "light";
  position: "left" | "right" | "top-left" | "top-right" | "center";
  /** 概念图标(矢量名:train/rocket/clock…) */
  icon: string;
  /** 概念文字,如 "末班车?" */
  text: string;
  /** 打叉时刻(距卡片 start 的秒数,卡点:否定句开口那一刻) */
  vetoAt: number;
  /** 新动效模式下打叉时弹出的红色角标字(留空不显示),如「不是」「别信」「误区」 */
  vetoTag?: string;
  mode?: "veto" | "try-first";
  pressAt?: number;
  /** 打叉动法(只对概念打叉模式):draw 描出✗(原版) / shake 摇头驳回 / stamp 盖章 / collapse 泄气塌下;缺省 = draw */
  motion?: "draw" | "shake" | "stamp" | "collapse";
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
  __t?: number;
  __start?: number;
}

/**
 * 图标打叉卡(图形化否定,"末班车?✗"式):
 * 图标徽章 + 概念文字先立起来,到 vetoAt 一个红✗划过整体、概念压暗——
 * 破除迷思/"你以为的X"时刻,比划掉文字高级,一眼懂不用读。
 */
function IconVeto({ params, playToken }: EffectProps<IconVetoParams>) {
  const emph = useEmph();
  if (params.mode === 'try-first') return <TryFirst params={params} playToken={playToken}/>;
  return emph === "plate" ? <VetoPlate params={params} playToken={playToken}/> : <VetoMark params={params} playToken={playToken}/>;
}

/* ── 垫底板版:逐条照搬隔离 Opus 一次性作品(icon-veto board.html)的 renderAt,画面是 t 的纯函数 ── */
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const outCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const outQuart = (p: number) => 1 - Math.pow(1 - p, 4);
const inCubic = (p: number) => p * p * p;
const inOutCubic = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
/** 阻尼弹簧:dt 秒后从 0 走向 1 */
function spring(dt: number, freq = 2.2, zeta = 0.55) {
  if (dt <= 0) return 0;
  const w = 2 * Math.PI * freq, wd = w * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w * dt) * (Math.cos(wd * dt) + ((zeta * w) / wd) * Math.sin(wd * dt));
}
/** 阻尼振动:冲击后的抖动,从 0 开始、衰减回 0 */
function shake(dt: number, freq: number, decay: number) {
  if (dt <= 0) return 0;
  return Math.sin(2 * Math.PI * freq * dt) * Math.exp(-decay * dt);
}
const mixHex = (a: string, b: string, p: number) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.substr(i, 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.substr(i, 2), 16));
  return "rgb(" + pa.map((v, i) => Math.round(lerp(v, pb[i], p))).join(",") + ")";
};
const RED = "#ff4d3d";
const INK = "#f5f1ea";
const ICON_PX = 128; // 矢量图标在 r=72 圆环里的边长
const FS = 88;
const FS_MIN = 48;
/** 逐字排版的字宽:中文 96/88 em(参考作品 88px 字、96 间距),半角按 0.58em */
const advOf = (ch: string, fs: number) => (/[\u0000-\u00ff]/.test(ch) ? fs * 0.58 : (fs * 96) / 88);
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const BREAK_AFTER = /[，,、。.;；:：!！?？\s]/;
/**
 * 文字排版:一行放得下就一行(短内容和参考作品完全一样);
 * 放不下先断成两行(优先在标点/空格后断,否则取两行最均衡的位置),还放不下再缩字号,最小 48。
 */
function layoutText(chars: string[], avail: number) {
  const w88 = chars.map((c) => advOf(c, FS));
  if (chars.length < 2 || sum(w88) <= avail) {
    const fs = chars.length < 2 ? FS : Math.max(FS_MIN, Math.min(FS, (FS * avail) / sum(w88)));
    return { fs, lines: [chars.map((_, i) => i)] };
  }
  let best = 1, bestW = Infinity;
  for (let k = 1; k < chars.length; k++) {
    const m = Math.max(sum(w88.slice(0, k)), sum(w88.slice(k)));
    if (m < bestW) { best = k; bestW = m; }
  }
  // 标点/空格后断:只要不比最均衡的断法宽出太多(且仍放得下)就用它
  for (let k = 1; k < chars.length; k++) {
    if (!BREAK_AFTER.test(chars[k - 1])) continue;
    const m = Math.max(sum(w88.slice(0, k)), sum(w88.slice(k)));
    if (m <= Math.max(avail, bestW * 1.25) && m < bestW * 1.25) { best = k; bestW = m; break; }
  }
  const fs = Math.max(FS_MIN, Math.min(FS, (FS * avail) / bestW));
  const idx = chars.map((_, i) => i);
  return { fs, lines: [idx.slice(0, best), idx.slice(best)] };
}

function VetoPlate({ params, playToken }: EffectProps<IconVetoParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色卡身和描边,图标/红叉/删除线/红角标保留,否定后的灰字调亮
  const { position, icon, text, accent } = params;
  const t = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:打叉时刻 vetoAt 不动,其余动作按它加快
  const ratio = useContext(StageRatioContext);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const T_VETO = Math.max(params.vetoAt ?? 1, 0.1);
  const span = (params as { __end?: number }).__end;
  const T_END = span == null ? Infinity : span - (params.__start ?? 0);
  const T_OUT = T_END - 0.3 / spd;

  // 安全区:卡(含右上角「不是」角标外伸 ~30px、否定时横晃 ~14px)不越人脸线 / 不出竖版画面
  //   横版:左锚点卡从 x=120 起,右缘 ≤ 700;右锚点对称,左缘 ≥ 1220 → 可用 580
  //   竖版:画布 1080,锚点离边 120,另一侧留 48 → 可用 912;居中卡两侧各留 48 → 984
  //   外层还会乘 scale(整期缩放拿不到,只按单卡 scale 算)、加 offsetX,按最坏情况扣掉
  //   横版人脸线只按默认位置(offsetX=0)算:手动拖开卡宽锁住,不再越拖越窄;拖开后只防出画(另一侧离边 48 → 1752)
  const sc0 = Math.max(1, Number((params as { scale?: number }).scale) || 1);
  //   人脸线(580)只按默认大小(scale=1)算:用户拉大就真的变大;出画按真实 scale / offset 算
  const spanAt = (ox: number) => ratio === "v" ? ((position === "center" ? 984 : 912) - ox) / sc0 : Math.min(580, (1752 - ox) / sc0);
  // 锁住版式(默认):断行和字号按没拖动时的宽算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const limR = spanAt(Math.abs(params.offsetX ?? 0)) - 30 - 14;
  const lim0 = spanAt(0) - 30 - 14;
  const maxW = Math.max(300, params.reflowOnDrag ? limR : lim0);

  // 版面:字决定卡宽(参考作品 4 字 → 440);太长先换行、再缩字号
  const chars = Array.from(text ?? "");
  const { fs, lines } = layoutText(chars, maxW - 56);
  const advs = chars.map((c) => advOf(c, fs));
  const lineW = lines.map((ln) => sum(ln.map((i) => advs[i])));
  const textW = Math.max(...lineW, 0);
  const W = Math.min(Math.max(440, textW + 56), Math.max(maxW, textW + 56));
  const cx = W / 2;
  // 行基线:首行和参考作品一样落在 338(按字号等比),第二行下移 1.15 行高,卡高跟着长
  const base0 = 250 + fs;
  const lineGap = fs * 1.15;
  const baseOf = (li: number) => base0 + li * lineGap;
  const H = baseOf(lines.length - 1) + 82;
  const fitX = lockFit(params.reflowOnDrag, limR, lim0, W);
  const lineOf: number[] = [];
  const centers: number[] = [];
  lines.forEach((ln, li) => {
    let xx = cx - lineW[li] / 2;
    ln.forEach((i) => { lineOf[i] = li; centers[i] = xx + advs[i] / 2; xx += advs[i]; });
  });

  const visible = t <= T_END;
  // 以卡点(或卡片起点 0)a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => prog(t, a + o / spd, a + (o + d) / spd);
  // 卡点 a 之后、按 1 倍速计的流逝秒数,给弹簧/抖动/呼吸用
  const D = (a: number, o = 0) => (t - a) * spd - o;
  const dv = D(T_VETO);

  // 进场:卡片从左侧弹入
  const sIn = spring(D(0), 1.9, 0.62);
  const fadeIn = outCubic(P(0, 0, 0.22));
  let x = lerp(-70, 0, sIn), y = 0, rot = lerp(-3, 0, sIn), sc = lerp(0.94, 1, sIn);
  // 等待期:轻微呼吸
  y += Math.sin(D(0, 0.6) * 2.4) * 2.2 * P(0, 0.6, 0.4);
  // 否定:前 0.08s 微微后缩蓄力,然后被撞歪、阻尼回正
  const antic = P(T_VETO, -0.08, 0.08) * (dv < 0 ? 1 : 0);
  sc *= 1 - 0.015 * antic;
  x += shake(dv, 7.5, 6.5) * 14;
  rot += shake(dv - 0.01, 6.0, 5.5) * 1.6;
  // 退场:最后 0.3s 向左滑走淡出
  const pOut = Number.isFinite(T_END) ? prog(t, T_OUT, T_END) : 0;
  const eo = inCubic(pOut);
  x -= 90 * eo;
  sc *= 1 - 0.04 * eo;
  const alpha = visible ? fadeIn * (1 - outCubic(pOut)) : 0;

  // 图标绘制:圆环 → 图标笔画 → 实心点落下
  const ringP = outQuart(P(0, 0.08, 0.54));
  const strokeP = inOutCubic(P(0, 0.32, 0.4));
  const dotS = spring(D(0, 0.7), 3.2, 0.42);
  // 图标左右轻晃(疑问感),否定后停住
  const wob = Math.sin(D(0, 0.8) * 3.1) * 5 * P(0, 0.8, 0.3) * (1 - P(T_VETO, 0, 0.15));
  // 被击中:先压扁再回弹
  const iconSc = 1 - 0.1 * (dv > 0 ? shake(dv, 4.2, 7) : 0);
  // 否定后变灰
  const dimCol = mixHex(INK, bare ? "#d6d2cc" : "#8d8983", outCubic(P(T_VETO, 0.05, 0.35)));
  const textCol = mixHex(INK, bare ? "#dcd8d2" : "#9a958e", outCubic(P(T_VETO, 0.1, 0.35)));
  // 叉两笔、冲击波、删除线、「不是」角标
  const x1P = outCubic(P(T_VETO, 0, 0.12));
  const x2P = outCubic(P(T_VETO, 0.08, 0.12));
  const pw = P(T_VETO, 0.02, 0.48);
  // 删除线:一行一道;两行时第二道接着第一道划(总长和参考作品同为 0.24s 一道)
  const strikeP = lines.map((_, li) => inOutCubic(P(T_VETO, 0.06 + li * 0.14, 0.24)));
  const cs = spring(D(T_VETO, 0.04), 3.0, 0.45);
  // 角标字跟参数走(最多 6 字);胶囊右缘固定在参考作品的位置,字多往左长
  const tag = Array.from((params.vetoTag ?? "不是").trim()).slice(0, 6);
  const tagW = Math.max(124, sum(tag.map((c) => advOf(c, 34) + 2)) + 52);

  const dash = (p: number) => ({
    pathLength: 1, strokeDasharray: "1 1", strokeDashoffset: 1 - p, opacity: p > 0.001 ? 1 : 0,
  });

  // 矢量图标:拆开 VecIcon 的笔画,描边逐笔画出来、实心部分(点)弹簧落下
  const k = ICON_PX / 24;
  let glyph;
  if (hasVecIcon(icon)) {
    const svgEl = VecIcon({ name: icon, size: ICON_PX }) as ReactElement<{ children?: ReactNode }>;
    const parts = Children.map(svgEl.props.children, (child) => {
      const el = child as ReactElement<Record<string, unknown>>;
      const filled = el.props.fill != null && el.props.fill !== "none";
      if (!filled) return cloneElement(el, { strokeWidth: 2.5, ...dash(strokeP) });
      const ccx = Number(el.props.cx ?? 12), ccy = Number(el.props.cy ?? 12);
      const s = clamp(dotS * 1.4, 0, 1.2);
      return cloneElement(el, {
        opacity: D(0) > 0.7 ? 1 : 0,
        transform: `translate(${ccx} ${ccy + lerp(-26, 0, dotS) / k}) scale(${s}) translate(${-ccx} ${-ccy})`,
      });
    });
    glyph = (
      <svg x={-ICON_PX / 2} y={-ICON_PX / 2} width={ICON_PX} height={ICON_PX} viewBox="0 0 24 24" overflow="visible">
        {parts}
      </svg>
    );
  } else {
    glyph = (
      <foreignObject x={-ICON_PX / 2} y={-ICON_PX / 2} width={ICON_PX} height={ICON_PX} opacity={strokeP}>
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 64, lineHeight: 1 }}>
          <b>{icon}</b>
        </div>
      </foreignObject>
    );
  }

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position}`}
      // 右 / 右上锚点从右边缘放大(右缘固定往左长,上面 span0 的出画算法就是按这个算的);换卡居中时交给 CSS 的中心缩放
      style={{ ...offsetVars(params), ...((position === "right" || position === "top-right") && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}
    >
      <svg width={W * fitX} height={H * fitX} viewBox={`0 0 ${W} ${H}`} overflow="visible" style={{ display: "block", overflow: "visible", filter: bare ? BARE_SHADOW : undefined }}>
        <defs>
          <linearGradient id={`ivp-fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#23252c" />
            <stop offset="1" stopColor="#15161b" />
          </linearGradient>
          <filter id={`ivp-shadow-${uid}`} x="-30%" y="-30%" width="160%" height="170%">
            <feDropShadow dx="0" dy="18" stdDeviation="22" floodColor="#000" floodOpacity="0.35" />
          </filter>
          <filter id={`ivp-glow-${uid}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <g opacity={alpha}>
          <g transform={`translate(${x} ${y}) translate(${cx} ${H / 2}) rotate(${rot}) scale(${sc}) translate(${-cx} ${-H / 2})`}>
            {!bare && <rect width={W} height={H} rx="30" fill={`url(#ivp-fill-${uid})`} fillOpacity="0.9" filter={`url(#ivp-shadow-${uid})`} />}
            {!bare && <rect x="0.75" y="0.75" width={W - 1.5} height={H - 1.5} rx="29.25" fill="none" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1.5" />}

            <g transform={`translate(${cx} 140)`}>
              <circle r={lerp(72, 140, outCubic(pw))} fill="none" stroke={RED} strokeWidth={lerp(5, 1, pw)} opacity={pw > 0 && pw < 1 ? 0.7 * (1 - pw) : 0} />
              <g data-fx-role="icon" transform={`scale(${iconSc})`}>
                <circle r="72" fill={ACCENT_VAR[accent] ?? "#ffffff"} fillOpacity="0.07" />
                <circle r="72" fill="none" stroke={dimCol} strokeWidth="7" strokeLinecap="round" transform="rotate(-90)" {...dash(ringP)} />
                <g transform={`rotate(${wob} 0 10)`} style={{ color: dimCol }}>{glyph}</g>
              </g>
              <g filter={`url(#ivp-glow-${uid})`}>
                <path d="M -66 -66 L 66 66" stroke={RED} strokeWidth="14" strokeLinecap="round" fill="none" {...dash(x1P)} />
                <path d="M 66 -66 L -66 66" stroke={RED} strokeWidth="14" strokeLinecap="round" fill="none" {...dash(x2P)} />
              </g>
            </g>

            <g data-fx-role="item">
              {chars.map((c, i) => {
                const st = 0.16 + i * 0.07;
                const s = spring(D(0, st), 2.4, 0.6);
                const cy = (lerp(36, 0, s) + shake(dv - 0.03 - i * 0.035, 5, 8) * 7) * (fs / FS);
                return (
                  <text key={i} x={centers[i]} y={baseOf(lineOf[i])} fontSize={fs} fontWeight="700" textAnchor="middle" fill={textCol}
                    transform={`translate(0 ${cy})`} opacity={clamp(D(0, st) / 0.18)}>
                    {c}
                  </text>
                );
              })}
            </g>
            {lines.map((_, li) => {
              const lx = cx - lineW[li] / 2, b = baseOf(li), k2 = fs / FS;
              return (
                <path key={li} d={`M ${lx - 4} ${b - 4 * k2} L ${lx + lineW[li] + 4} ${b - 64 * k2}`} stroke={RED} strokeWidth={9 * Math.max(k2, 0.75)}
                  strokeLinecap="round" fill="none" {...dash(strikeP[li])} />
              );
            })}

            {tag.length > 0 && (
              <g transform={`translate(${W + 30 - tagW / 2} -6)`} opacity={D(T_VETO) > 0.04 ? 1 : 0}>
                <g transform={`rotate(${lerp(-22, -7, cs)}) scale(${clamp(cs, 0, 1.3)})`}>
                  <rect x={-tagW / 2} y="-30" width={tagW} height="60" rx="30" fill={RED} />
                  <text x="0" y="12" fontSize="34" fontWeight="700" textAnchor="middle" fill="#ffffff" letterSpacing="2">{tag.join("")}</text>
                </g>
              </g>
            )}
          </g>
        </g>
      </svg>
    </div>
  );
}

function VetoMark({ params, playToken }: EffectProps<IconVetoParams>) {
  const { position, icon, text, vetoAt, accent } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params, playToken);
  const vetoed = elapsed >= Math.max(vetoAt ?? 1, 0.1);
  const motion = params.motion ?? "draw";

  return (
    <div
      className={`hud ${glassClass(params.glass)} ivt ivt-m-${motion} hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""} ${vetoed ? "is-vetoed" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      <div className="ivt-body">
        <span data-fx-role="icon" className="ivt-badge">
          {hasVecIcon(icon) ? <VecIcon name={icon} size={30} /> : <b>{icon}</b>}
        </span>
        <span data-fx-role="item" className="ivt-text">{text}</span>
        <svg className="ivt-cross" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path className="ivt-x1" d="M8 10 92 90" />
          <path className="ivt-x2" d="M92 10 8 90" />
        </svg>
      </div>
    </div>
  );
}

export const iconVetoDef: EffectDef<IconVetoParams> = {
  id: "icon-veto",
  vTier: "half",
  name: "IconVeto",
  description: "图标打叉 · 概念立起来,红✗划过图形化否定",
  tags: ["生长描画"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    vTier: "half", // 竖版默认半让:这张卡挂在画面中间,不让就压脸
    icon: "train",
    text: "被否定的概念?",
    vetoAt: 1.2,
    vetoTag: "不是",
    motion: "draw",
    accent: "blue",
    ...GLASS_DEFAULTS,
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "mode", label: "动作模式", type: "select", options: [{label:"概念打叉",value:"veto"},{label:"有疑问也能开始",value:"try-first"}] },
    { key: "pressAt", label: "点击开始(距卡片起点)", type: "range", min: 0, max: 15, step: 0.01, unit: "s" },
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
        { label: "左上", value: "top-left" },
        { label: "右上", value: "top-right" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "icon", label: "概念图标(矢量名:train/rocket/clock…)", type: "text" },
    { key: "text", label: "概念文字", type: "text" },
    { key: "vetoAt", label: "打叉时刻(否定句开口那一刻,卡点)", type: "range", min: 0.1, max: 15, step: 0.1, unit: "s" },
    { key: "vetoTag", label: "打叉时的红角标字(精修版用,留空不显示)", type: "text" },
    { key: "accent", label: "图标徽章色(✗固定红)", type: "select", options: ACCENT_OPTIONS },
    EMPH_CONTROL,
    motionControl([
      { label: "描出✗(原版)", value: "draw" },
      { label: "摇头驳回 · 整块左右摇几下,概念变暗", value: "shake" },
      { label: "盖章 · ✗像印章一样砸下来", value: "stamp" },
      { label: "泄气 · ✗划完整块歪下去、褪成灰", value: "collapse" },
    ]),
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: withMotion(IconVeto, "draw"),
};

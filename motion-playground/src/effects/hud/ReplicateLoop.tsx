import { useId } from "react";
import type { ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageSize } from "../../stage";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface ReplicateLoopParams {
  theme: "dark" | "light";
  position: "left" | "right" | "center";
  /** 眉题(EN · 中文) */
  kicker: string;
  /** 三站传送带,一行一站:「中文 | 图标名」 */
  stops: string;
  /** 每站点亮秒数(距卡片 start,| 分隔;对着台词填) */
  stopsAt: string;
  /** 库的格子总数 */
  cells: number;
  /** 起手已经亮着的格子数(= 你现在的库) */
  filled: number;
  /** 复刻出来的那张卡飞进库的秒数(库 +1 就在这一刻) */
  intoAt: number;
  /** 库标题 */
  libZh: string;
  libEn: string;
  /** 底部小注(可空) */
  note: string;
  /** 小注出现秒数 */
  noteAt: number;
  /** 新动效:库里已有格子的图标(图标名或 emoji;空 = 几种抽象小图形轮着用) */
  cellIcon?: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
}

interface Stop {
  zh: string;
  icon: string;
}

function parseStops(raw: string): Stop[] {
  return (raw ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 4)
    .map((l) => {
      const [zh = "", icon = ""] = l.split("|").map((x) => x.trim());
      return { zh, icon };
    });
}

/* ── 垫底板版「复刻入库」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   全部画面是 t 的纯函数;整块画在一张 SVG 里(坐标系 = 参考作品的面板坐标),只用 SVG 属性 / 行内样式,不依赖 hud.css。
   参考作品写死的 3 站 / 12 格 / 9 格 / 3.5s 入库,换成卡片参数 stops / stopsAt / cells / filled / intoAt / note / noteAt */
const RP_MONO = '"SF Mono", Menlo, Consolas, monospace';
const RP_ACC = "var(--hud-acc)";
const RP_DARK = "#1e150c";
const RP_CREAM = "rgba(255,236,205,0.88)";

const rClamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const rProg = (t: number, a: number, b: number) => (b <= a ? (t >= b ? 1 : 0) : rClamp((t - a) / (b - a)));
const rLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const eOut3 = (x: number) => 1 - Math.pow(1 - x, 3);
const eIn3 = (x: number) => x * x * x;
const eInOut3 = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const eOutBack = (x: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const rBump = (x: number) => (x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x) * (1 - x) * 1.5);
const rPulse = (x: number, d: number) => (x <= 0 || x >= d ? 0 : Math.sin((Math.PI * x) / d));
const f2 = (v: number) => v.toFixed(2);
const f3 = (v: number) => v.toFixed(3);

/** 两段弧形箭头(参考作品的「复刻」图标) */
function rArcArrow(a0: number, a1: number, r: number) {
  const p = (a: number) => {
    const rad = (a * Math.PI) / 180;
    return [r * Math.cos(rad), r * Math.sin(rad)];
  };
  const s0 = p(a0);
  const s1 = p(a1);
  const rad = (a1 * Math.PI) / 180;
  const tx = -Math.sin(rad);
  const ty = Math.cos(rad);
  const nx = Math.cos(rad);
  const ny = Math.sin(rad);
  const h = 5.2;
  const b1 = [s1[0] - tx * h + nx * h * 0.75, s1[1] - ty * h + ny * h * 0.75];
  const b2 = [s1[0] - tx * h - nx * h * 0.75, s1[1] - ty * h - ny * h * 0.75];
  return `M ${f2(s0[0])} ${f2(s0[1])} A ${r} ${r} 0 0 1 ${f2(s1[0])} ${f2(s1[1])} M ${f2(b1[0])} ${f2(b1[1])} L ${f2(s1[0])} ${f2(s1[1])} L ${f2(b2[0])} ${f2(b2[1])}`;
}

/** 库里已有格子的小图形(参考作品 glyph 0–8 轮着用),9 = 复刻出来的那张(深色双箭头) */
function RpGlyph({ type }: { type: number }) {
  const a = { fill: "none", stroke: RP_CREAM, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (type) {
    case 0:
      return (
        <>
          <circle cx={0} cy={0} r={10} {...a} />
          <circle cx={0} cy={0} r={2.6} fill={RP_CREAM} />
        </>
      );
    case 1:
      return <path d="M -10 8 L -10 0 M -3.5 8 L -3.5 -8 M 3 8 L 3 -3 M 9.5 8 L 9.5 -10" {...a} />;
    case 2:
      return <path d="M -14 0 C -9 -10 -5 -10 0 0 S 9 10 14 0" {...a} />;
    case 3:
      return (
        <>
          {[-1, 0, 1].map((k) => (
            <circle key={k} cx={k * 9} cy={0} r={k === 0 ? 4 : 2.8} fill={RP_CREAM} />
          ))}
        </>
      );
    case 4:
      return <path d="M -6 -9 L 9 0 L -6 9 Z" {...a} />;
    case 5:
      return <path d="M 0 -11 Q 1.5 -1.5 11 0 Q 1.5 1.5 0 11 Q -1.5 1.5 -11 0 Q -1.5 -1.5 0 -11 Z" {...a} />;
    case 6:
      return <path d="M -11 6 A 11 11 0 0 1 11 6 M -14 6 L 14 6" {...a} />;
    case 7:
      return (
        <>
          {[[-6, -6], [6, -6], [-6, 6], [6, 6]].map((p, j) => (
            <rect key={j} x={p[0] - 4.5} y={p[1] - 4.5} width={9} height={9} rx={2} {...a} fill={j === 3 ? RP_CREAM : "none"} />
          ))}
        </>
      );
    case 8:
      return (
        <text x={0} y={7} fontSize={20} fontWeight={600} textAnchor="middle" fill={RP_CREAM} fontFamily="Georgia, serif">
          Aa
        </text>
      );
    default: {
      const s = { fill: "none", stroke: RP_DARK, strokeWidth: 2.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
      return (
        <>
          <path d={rArcArrow(195, 335, 10)} {...s} />
          <path d={rArcArrow(15, 155, 10)} {...s} />
        </>
      );
    }
  }
}

/**
 * 格子/飞行卡里的一个图标:填了图标名画矢量线稿,填了别的当 emoji/字;没填用 fallback(抽象小图形)。
 * 坐标原点在格子中心,尺寸跟 RpGlyph 一样约 24px。
 */
function RpItemGlyph({ icon, color, fallback }: { icon: string; color: string; fallback: number }) {
  if (!icon) return <RpGlyph type={fallback} />;
  if (hasVecIcon(icon)) {
    return (
      <g transform="translate(-13,-13)" style={{ color }}>
        <VecIcon name={icon} size={26} />
      </g>
    );
  }
  return (
    <text x={0} y={8} fontSize={22} fontWeight={700} textAnchor="middle" fill={color} stroke="none">
      {icon}
    </text>
  );
}

/**
 * 站点图标 + 它自己的小动作。search / spin / folder 照搬参考作品(放大镜绕圈找、冒出一颗心 / 箭头转一整圈 / 文件夹打开再合上);
 * 其他内置图标名用编辑台的矢量图标,点亮时弹一下、讲这一站时轻轻呼吸;不是图标名就当文字/emoji 画。
 */
function RpStationIcon({ spd, icon, color, t, tl, td, act }: { spd: number; icon: string; color: string; t: number; tl: number; td: number; act: number }) {
  const lt = Math.max(0, Math.min(t, td) - tl) * spd; // 流逝秒数按速度加快
  const Q = (a: number, s: number, e: number) => rProg(t, a + s / spd, a + e / spd);
  if (icon === "search") {
    const hp = Math.max(0, eOutBack(Q(tl, 0.15, 0.5)));
    return (
      <g transform={`translate(${f2(2.6 * Math.sin(lt * 5.5) * act)},${f2(2 * Math.cos(lt * 5.5) * act)})`}>
        <circle cx={-4} cy={-4} r={10.5} />
        <line x1={3.8} y1={3.8} x2={12} y2={12} strokeWidth={3.2} />
        <path
          d="M -4 0.5 C -9 -3.5 -8.5 -8.5 -4 -6.5 C 0.5 -8.5 1 -3.5 -4 0.5 Z"
          stroke="none"
          fill={color}
          transform={`translate(-4,-3) scale(${f3(hp)}) translate(4,3)`}
        />
      </g>
    );
  }
  if (icon === "spin") {
    const spin = 360 * eOut3(Q(tl, 0, 0.9)) + 45 * lt;
    return (
      <g transform={`rotate(${f2(spin)})`}>
        <path d={rArcArrow(195, 335, 12)} />
        <path d={rArcArrow(15, 155, 12)} />
      </g>
    );
  }
  if (icon === "folder") {
    const open = Math.max(-0.05, eOutBack(Q(tl, 0, 0.3)) - eOut3(rProg(t, td - 0.35 / spd, td - 0.1 / spd)));
    return (
      <g>
        <path d="M -13 9 L -13 -9 L -4.5 -9 L -1.5 -5.5 L 13 -5.5 L 13 9 Z" />
        <path
          d="M -13 9 L -10.5 -1 L 15.5 -1 L 13 9 Z"
          transform={`translate(0,9) skewX(${f2(-16 * open)}) scale(1,${f3(1 - 0.32 * open)}) translate(0,-9)`}
        />
      </g>
    );
  }
  const sc = (1 + 0.16 * rBump(Q(tl, 0, 0.5))) * (1 + 0.05 * Math.sin(lt * 5) * act);
  if (hasVecIcon(icon)) {
    return (
      <g transform={`scale(${f3(sc)}) translate(-15,-15)`} style={{ color }}>
        <VecIcon name={icon} size={30} />
      </g>
    );
  }
  return (
    <text x={0} y={9} fontSize={26} textAnchor="middle" fill={color} stroke="none" transform={`scale(${f3(sc)})`}>
      {icon || "•"}
    </text>
  );
}

/* ── 长内容排版(通用规矩):先换行(最多两行、自然断开),两行还放不下再缩字号,有字号下限 ── */
/** 估一个字符占几个 em:中日韩/全角 1,大写 0.68,空格 0.3,其余 0.56(只用来决定断行/缩字号) */
const rGlyph = (ch: string) => (/[⺀-￿]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : 0.56);
/** SVG 文字宽(letter-spacing 是绝对 px,每个字后面都加) */
const rTextW = (s: string, fs: number, ls: number) => Array.from(s).reduce((w, ch) => w + rGlyph(ch) * fs + ls, 0);
const R_OPEN = "（(「《“‘[【";
const R_CLOSE = "，。、！？：；）)」》”’]】,.!?:;…·";
const rIsAN = (c: string) => /[A-Za-z0-9]/.test(c);
/** 断成两行:不拆英文单词/数字、行首不放标点、开括号不留行尾;有空格优先在空格断;挑两行最长那行最短的断点 */
function rSplit2(s: string, fs: number, ls: number): [string, string] | null {
  const cs = Array.from(s);
  let best: [string, string] | null = null;
  let bestW = Infinity;
  for (let i = 1; i < cs.length; i++) {
    const a = cs[i - 1];
    const b = cs[i];
    if (rIsAN(a) && rIsAN(b)) continue;
    if (R_CLOSE.includes(b) || R_OPEN.includes(a)) continue;
    const l1 = cs.slice(0, i).join("").trimEnd();
    const l2 = cs.slice(i).join("").trimStart();
    if (!l1 || !l2) continue;
    let w = Math.max(rTextW(l1, fs, ls), rTextW(l2, fs, ls));
    if (a === " " || b === " ") w -= fs * 0.6;
    if (w < bestW) {
      bestW = w;
      best = [l1, l2];
    }
  }
  return best;
}
/** 定字号和断行:单行原字号 → 单行微缩到 oneMin → 两行(从原字号缩到 min) → 两行再按比例压(最后兜底) */
function rFit(s: string, maxW: number, base: number, oneMin: number, min: number, ls: number) {
  for (let fs = base; fs >= oneMin; fs--) if (rTextW(s, fs, ls) <= maxW) return { fs, lines: [s] };
  for (let fs = base; fs >= min; fs--) {
    const two = rSplit2(s, fs, ls);
    if (two && Math.max(rTextW(two[0], fs, ls), rTextW(two[1], fs, ls)) <= maxW) return { fs, lines: two as string[] };
  }
  const two: string[] = rSplit2(s, min, ls) ?? [s];
  const w = Math.max(...two.map((l) => rTextW(l, min, ls)));
  return { fs: Math.max(min * 0.8, (min * maxW) / w), lines: two };
}

/** 琥珀块 = 强调色实底 + 一层白色斜向高光(代替参考作品 FFD487→F49A2C 的渐变,换强调色也成立) */
function RpAmber({ sheen, ...r }: { sheen: string; x: number; y: number; width: number; height: number; rx: number; transform?: string }) {
  return (
    <>
      <rect {...r} fill={RP_ACC} />
      <rect {...r} fill={`url(#${sheen})`} />
    </>
  );
}

function ReplicateLoopPlate({ params, t: tRaw }: { params: ReplicateLoopParams; t: number }) {
  const bare = usePlateBare(); // 新动效·无底板:不画深色面板、描边和背后暖光,站点/格子/计数都保留
  const { position, kicker, libZh, libEn, note, accent } = params;
  const uid = useId().replace(/:/g, "");
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const end = (params as { __end?: number }).__end;
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.3s 收走;没有就一直停着
  const dur = typeof end === "number" ? Math.max(0, end - (params.__start ?? 0)) : Infinity;
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const t = Math.max(0, Math.min(tRaw, dur));
  // 以锚点 a 为起点:s~e 秒(按 1 倍速写,自动除以速度)
  const Q = (a: number, s: number, e: number, tt: number = t) => rProg(tt, a + s / spd, a + e / spd);

  // ---------- 参数 → 时间轴(参考作品:点亮 0.1/1.6/2.6,入库 3.5,起飞 3.12,冒出 2.95) ----------
  const parsed = (params.stops ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 5)
    .map((l) => {
      const [zh = "", icon = ""] = l.split("|").map((x) => x.trim());
      return { zh, icon };
    });
  const list = parsed.length ? parsed : [{ zh: "", icon: "" }];
  const N = list.length;
  // 格子里的图标(空 = 抽象小图形);飞进库的那张 = 最后一站「产出」的东西,画最后一站的图标
  // (最后一站是 spin 或没填时用原作的双箭头),填了格子图标就统一成格子图标
  const cellIcon = (params.cellIcon ?? "").trim();
  const lastIcon = list[N - 1].icon.trim();
  const newIcon = cellIcon || (lastIcon === "spin" ? "" : lastIcon);
  // 飞行/落地的转圈:原作双箭头转半圈就对称;换成别的图标转一整圈,落定时是正的
  const SPIN = newIcon ? 360 : 180;
  const at = (params.stopsAt ?? "")
    .split("|")
    .map((x) => parseFloat(x.trim()))
    .filter((v) => Number.isFinite(v));
  const T_LAND = Number.isFinite(params.intoAt) ? params.intoAt : 6.5;
  const T_LIGHT: number[] = [];
  list.forEach((_, i) => T_LIGHT.push(Math.max(i ? T_LIGHT[i - 1] : 0.1, at[i] != null ? at[i] : 0.3 + i * 2.4)));
  // 讲过的一站变描边:下一站点亮那一刻;最后一站在入库那一刻
  const T_DONE = list.map((_, i) => (i < N - 1 ? T_LIGHT[i + 1] : Math.max(T_LIGHT[i] + 0.4, T_LAND)));
  const T_FLY0 = T_LAND - 0.38 / spd;
  const T_EMERGE = T_LAND - 0.55 / spd;
  const noteAt = Number.isFinite(params.noteAt) ? params.noteAt : T_LAND;
  const total = Math.max(4, Math.min(24, Math.round(params.cells ?? 12)));
  const base = Math.max(0, Math.min(total - 1, Math.round(params.filled ?? 9)));

  // ---------- 排版(参考作品坐标:面板 540 宽,站点圆心 x84 半径 34,站距 110,库 4 列) ----------
  // 竖版改成两栏:左栏站点、右栏库,不然整块太高,只能缩到看不清
  const side = vertical;
  // 眉题:「EN · 中文」拆成等宽英文 + 中文两段;略长整体微缩,再长就英文/中文各占一行(下面整体下移 kExt)
  const dot = (kicker ?? "").indexOf("·");
  const kEn = (dot >= 0 ? kicker.slice(0, dot) : kicker ?? "").trim();
  const kZhRaw = dot >= 0 ? kicker.slice(dot + 1).trim() : "";
  const kAvail = (side ? 1032 : 540) - 120;
  const kWEn = rTextW(kEn, 21, 4);
  const kWZh = kZhRaw ? rTextW(`· ${kZhRaw}`, 23, 1) + 6 : 0;
  const kTwo = !!kEn && !!kZhRaw && (kWEn + kWZh) * 0.85 > kAvail;
  const ks = kTwo
    ? Math.max(0.6, Math.min(1, kAvail / Math.max(1, kWEn)))
    : Math.max(0.6, Math.min(1, kAvail / Math.max(1, kWEn + kWZh)));
  const ks2 = kTwo ? Math.max(0.6, Math.min(1, kAvail / Math.max(1, rTextW(kZhRaw, 23, 1)))) : ks;
  const kZh = kZhRaw ? (kTwo ? kZhRaw : `· ${kZhRaw}`) : "";
  const kExt = kTwo ? 30 : 0;
  const R = 34;
  const CX = 84;
  const gap = N <= 3 ? 110 : 96;
  const labs = list.map((s) => {
    const f = rFit(s.zh, 318, 34, 31, 30, 1);
    const lh = f.fs * 1.18;
    return { ...f, lh, ext: ((f.lines.length - 1) * lh) / 2 };
  });
  const CY: number[] = [];
  // 站距:单行照参考作品;两行的站按文字块半高 + 22 撑开(不白加一整行高,省得整块被迫缩小)
  const half = (i: number) => Math.max(R, (labs[i].lines.length * labs[i].lh) / 2);
  labs.forEach((l, i) => CY.push(i === 0 ? 160 + kExt + l.ext : CY[i - 1] + Math.max(gap, half(i - 1) + half(i) + 22)));
  const lastY = CY[N - 1];
  const lastExt = labs[N - 1].ext;
  const deckX = side ? 492 : 0;
  const deckY = side ? 84 + kExt : lastY + lastExt + 72;
  const title = rFit(libZh ?? "", 300, 31, 29, 26, 2);
  const tlh = title.fs * 1.2;
  const extT = (title.lines.length - 1) * tlh;
  const enLs = rTextW(libEn ?? "", 15, 4) <= 300 ? 4 : 1.5;
  const enFs = Math.max(12, Math.min(15, (300 / Math.max(1, rTextW(libEn ?? "", 15, enLs))) * 15));
  const cols = total <= 16 ? 4 : 6;
  const rows = Math.ceil(total / cols);
  const GX = 14;
  const GY = 12;
  const TW = (444 - (cols - 1) * GX) / cols;
  const TH = cols === 4 ? 58 : 46;
  const gs = cols === 4 ? 1 : 0.78; // 6 列时格子里的小图形跟着缩
  const TY0 = 108 + extT;
  const gridBottom = TY0 + rows * TH + (rows - 1) * GY;
  const nf = note ? rFit(note, 406, 27, 25, 24, 3) : null;
  const nlh = nf ? nf.fs * 1.3 : 0;
  const deckBottom = nf ? gridBottom + 41 + (nf.lines.length - 1) * nlh + 51 : gridBottom + 46;
  const W = side ? 1032 : 540;
  const H = Math.max(side ? lastY + lastExt + R + 56 : 0, deckY + deckBottom);


  // ---------- 安全区:算上 scale / offsetX / offsetY,整块不压脸、不出画;放不下整体等比缩 ----------
  const s = Number((params as { scale?: number }).scale) || 1;
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = stage.w;
  const SH = stage.h;
  const faceL = vertical ? SW - 48 : SW / 2 - 260; // 左侧卡右边缘不越过(横版 x700)
  const faceR = vertical ? 48 : SW / 2 + 260; // 右侧卡左边缘不越过(横版 x1220)
  // 横版人脸线只按默认位置(offsetX/offsetY=0)算:手动拖开卡宽锁住只平移,拖动后只防出画(离边 48)
  const fx = vertical ? ox : 0;
  // 躲脸约束(横版人脸线、竖版人像线)只按默认大小(scale=1)算:拉大就真的变大;出画约束用真实 scale
  const sf = vertical ? s : 1;
  let maxW: number;
  if (position === "left") maxW = Math.min((faceL - 120 - fx) / sf, (SW - 48 - 120 - ox) / s); // 缩放原点在左边
  else if (position === "right") {
    // 从右边缘缩放(根元素 transformOrigin right):右边缘固定 SW−120+ox,左边缘 = 右边缘 − W·s
    maxW = Math.min((SW - 120 + fx - faceR) / sf, (SW - 120 + ox - 48) / s);
  } else maxW = (SW - 96 - 2 * Math.abs(ox)) / s;
  // 竖版半让:从 y96 往下挂,纵向以中心缩放;人像从 y700 起(人像线同样只按 offsetY=0 算,拖动后只防底边出画)
  const maxH = vertical
    ? Math.min(690 - 96, (2 * (SH - 24 - 96 - oy)) / (1 + s), s > 1 ? (2 * (96 + oy - 24)) / (s - 1) : Infinity)
    : (SH - 80 - 2 * Math.abs(oy)) / s;
  const k = Math.max(0.3, Math.min(1, maxW / W, maxH / H));

  // ---------- 新格子的位置 + 飞行路线(二次贝塞尔,弧线向外鼓) ----------
  const tileXY = (n: number) => {
    const col = n % cols;
    const row = Math.floor(n / cols);
    return [deckX + 48 + col * (TW + GX) + TW / 2, deckY + TY0 + row * (TH + GY) + TH / 2];
  };
  const P0 = [CX, lastY - 8];
  const P2 = tileXY(base);
  const P1 = side
    ? [(P0[0] + P2[0]) / 2, Math.max(40, Math.min(P0[1], P2[1]) - 140)]
    : [Math.min(W - 40, Math.max(P0[0], P2[0]) + 118), P0[1] + 0.28 * (P2[1] - P0[1])];
  const bez = (e: number) => {
    const u = 1 - e;
    return [u * u * P0[0] + 2 * u * e * P1[0] + e * e * P2[0], u * u * P0[1] + 2 * u * e * P1[1] + e * e * P2[1]];
  };
  const tokenPose = (tt: number) => {
    if (tt < T_FLY0) {
      const kk = eOut3(rProg(tt, T_EMERGE, T_FLY0));
      return { x: P0[0], y: rLerp(lastY + 4, P0[1] - 6, kk), s: rLerp(0.3, 1, kk), r: rLerp(-20, -8, kk), o: kk };
    }
    const e = eInOut3(rProg(tt, T_FLY0, T_LAND));
    const p = bez(e);
    return { x: p[0], y: p[1], s: rLerp(1, 0.9, e), r: rLerp(-8, SPIN, e), o: 1 };
  };

  // ---------- 进场 / 退场 ----------
  const enter = eOutExpo(Q(0, 0, 0.5));
  // 退场在 end 前 0.04s 收完(参考作品 4.5→4.8 左移淡出),卸载前最后一帧已经看不见,不闪
  const exit = Number.isFinite(dur) ? eIn3(rProg(t, dur - 0.04 - 0.3 / spd, dur - 0.04)) : 0;
  const wv = Math.max(1, W * enter);

  const eb = eOut3(Q(0, 0.08, 0.45));
  // 背后暖光跟着「当前那一站」走,入库时跟着飞进新格子
  let gy = CY[0];
  let gx = CX;
  for (let i = 1; i < N; i++) gy = rLerp(gy, CY[i], eInOut3(rProg(t, Math.max(T_LIGHT[i - 1], T_LIGHT[i] - 0.38 / spd), T_LIGHT[i])));
  const fl = eInOut3(rProg(t, T_FLY0, T_LAND));
  gx = rLerp(gx, P2[0], fl);
  gy = rLerp(gy, P2[1], fl);

  const dk = eOut3(Q(0, 0.3, 0.7));
  const roll = eOutBack(Q(T_LAND, 0, 0.32));
  const toWhite = Q(T_LAND, 0.4, 0.9);
  const pp = Q(T_LAND, 0.02, 0.3);
  const land = Q(T_LAND, -0.04, 0.04);
  const ft = eOut3(Q(noteAt, 0, 0.35));
  const pad = (v: number) => String(v).padStart(2, "0");
  const tileStep = Math.min(0.035, 0.42 / Math.max(1, total - 1));
  const id = (x: string) => `${uid}${x}`;
  const showTok = t >= T_EMERGE && t < T_LAND + 0.04 / spd;
  const tp = tokenPose(t);

  // 一个元素在「未讲 / 正在讲 / 讲过」三态之间换色:三层叠,各自透明度(不用 color-mix)
  const tri = (a: number, d: number, fn: (c: string, o: number) => ReactNode, cu: string, ca: string, cd: string) => {
    const ou = 1 - a;
    const oa = a * (1 - d);
    return (
      <>
        {ou > 0.001 && fn(cu, ou)}
        {oa > 0.001 && fn(ca, oa)}
        {d > 0.001 && fn(cd, d)}
      </>
    );
  };

  return (
    <div
      className={`hud rplx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由下面照搬的左移淡出负责,不叠两层
      // 右锚点从右边缘缩放(纵向保持中心),拉大往左长不往右冒出画;居中挪位时交给 hud.css
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, transformOrigin: position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? "right center" : undefined }}
    >
      <div data-fx-role="group" style={{ position: "relative", width: W * k, height: H * k }}>
        <svg
          width={W * k}
          height={H * k}
          viewBox={`0 0 ${W} ${H}`}
          style={{ position: "absolute", left: 0, top: 0, overflow: "visible", display: "block", filter: bare ? BARE_SHADOW : undefined }}
        >
          <defs>
            <linearGradient id={id("pl")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1d1915" stopOpacity="0.88" />
              <stop offset="1" stopColor="#110f0d" stopOpacity="0.86" />
            </linearGradient>
            <linearGradient id={id("sh")} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0.42" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <radialGradient id={id("gl")}>
              <stop offset="0" style={{ stopColor: RP_ACC }} stopOpacity="0.55" />
              <stop offset="1" style={{ stopColor: RP_ACC }} stopOpacity="0" />
            </radialGradient>
            <filter id={id("sd")} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="18" stdDeviation="22" floodColor="#000" floodOpacity="0.32" />
            </filter>
            <filter id={id("bl")} x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
            <clipPath id={id("cp")}>
              <rect x={0} y={0} width={f2(wv)} height={H} rx={22} />
            </clipPath>
            <clipPath id={id("cc")}>
              <rect x={deckX + 340} y={deckY + 26} width={104} height={58} />
            </clipPath>
          </defs>

          {/* 整块:0.5s 内从左展开 + 右移到位;最后左移淡出 */}
          <g transform={`translate(${f2(-28 * (1 - enter) - 44 * exit)},0)`} opacity={f3(Math.min(1, enter * 1.4) * (1 - exit))}>
            {!bare && <rect x={0} y={0} width={f2(wv)} height={H} rx={22} fill={`url(#${id("pl")})`} filter={`url(#${id("sd")})`} />}
            {!bare && <rect x={0.5} y={0.5} width={f2(Math.max(0, wv - 1))} height={H - 1} rx={21.5} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth={1} />}
            <g clipPath={`url(#${id("cp")})`}>
              {!bare && <circle cx={f2(gx)} cy={f2(gy)} r={170} fill={`url(#${id("gl")})`} opacity={f3(0.32 * eb * (0.85 + 0.15 * Math.sin(t * 4.2)))} />}

              {/* 眉题 */}
              {kicker && (
                <g transform={`translate(${f2(-14 * (1 - eb))},0)`} opacity={f3(eb)}>
                  <RpAmber sheen={id("sh")} x={48} y={48} width={10} height={10} rx={2} transform="rotate(45 53 53)" />
                  <text x={72} y={61} fontSize={21 * ks}>
                    <tspan fontFamily={RP_MONO} letterSpacing={4 * ks} fontWeight={600} fill={RP_ACC}>
                      {kEn}
                    </tspan>
                    {kZh && !kTwo && (
                      <tspan fill="rgba(255,255,255,0.86)" fontSize={23 * ks} letterSpacing={1} dx={6}>
                        {kZh}
                      </tspan>
                    )}
                  </text>
                  {kTwo && (
                    <text x={72} y={91} fontSize={23 * ks2} fill="rgba(255,255,255,0.86)" letterSpacing={1}>
                      {kZh}
                    </text>
                  )}
                </g>
              )}
              <rect x={48} y={84 + kExt} width={f2((W - 96) * eOut3(Q(0, 0.15, 0.7)))} height={1} fill="rgba(255,255,255,0.12)" />

              {/* 站与站之间的虚线:讲到下一站时注满,一颗光点沿线跑过去 */}
              {CY.slice(0, -1).map((cy, c) => {
                const y0 = cy + R + 7;
                const len = CY[c + 1] - R - 7 - y0;
                const p = eInOut3(rProg(t, Math.max(T_LIGHT[c] + 0.05 / spd, T_LIGHT[c + 1] - 0.45 / spd), T_LIGHT[c + 1]));
                const on = p > 0 && p < 1 ? 1 : 0;
                const dy = y0 + len * p;
                return (
                  <g key={c}>
                    <line x1={CX} y1={y0} x2={CX} y2={y0 + len} stroke="rgba(255,255,255,0.16)" strokeWidth={2} strokeDasharray="2 5" strokeLinecap="round" opacity={f3(eOut3(Q(0, 0.3 + c * 0.1, 0.7 + c * 0.1)))} />
                    <line x1={CX} y1={y0} x2={CX} y2={y0 + len} stroke={RP_ACC} strokeWidth={2.5} strokeLinecap="round" strokeDasharray={`${f2(len)} 999`} strokeDashoffset={f2(len * (1 - p))} opacity={p > 0 ? 1 : 0} />
                    <circle cx={CX} cy={f2(dy)} r={9} fill={RP_ACC} filter={`url(#${id("bl")})`} opacity={on * 0.9} />
                    <circle cx={CX} cy={f2(dy)} r={4} fill="#FFE2AE" opacity={on} />
                  </g>
                );
              })}

              {/* 站点:正在讲的实心发光,讲过的变描边 */}
              {list.map((st, i) => {
                const a = eOut3(Q(T_LIGHT[i], 0, 0.3));
                const d = eOut3(Q(T_DONE[i], 0, 0.35));
                const appear = eOut3(Q(0, 0.12 + i * 0.07, 0.5 + i * 0.07));
                const sc = (0.8 + 0.2 * appear) * (1 + 0.13 * rBump(Q(T_LIGHT[i], 0, 0.5)));
                const act = a * (1 - d);
                const rp = Q(T_LIGHT[i], 0, 0.7);
                const lab = labs[i];
                const lfill = rLerp(rLerp(0.4, 1, a), 0.8, d);
                return (
                  <g key={i}>
                    <g transform={`translate(${CX},${f2(CY[i])}) scale(${sc.toFixed(4)})`} opacity={f3(appear)}>
                      <circle r={R + 8} fill={RP_ACC} filter={`url(#${id("bl")})`} opacity={f3(act * (0.55 + 0.12 * Math.sin(t * spd * 6)))} />
                      <circle r={f2(R + 30 * eOut3(rp))} fill="none" stroke={RP_ACC} strokeWidth={2} opacity={f3(rp > 0 && rp < 1 ? 0.7 * (1 - rp) : 0)} />
                      <circle r={R} fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.18)" strokeWidth={2} />
                      <circle r={R} fill={RP_ACC} fillOpacity={f3(act + 0.13 * d)} stroke={RP_ACC} strokeOpacity={f3(act + 0.65 * d)} strokeWidth={2} />
                      {tri(a, d, (c: string, o: number) => (
                        <g key={c} fill="none" stroke={c} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" opacity={f3(o)}>
                          <RpStationIcon spd={spd} icon={st.icon} color={c} t={t} tl={T_LIGHT[i]} td={T_DONE[i]} act={act} />
                        </g>
                      ), "rgba(255,255,255,0.34)", RP_DARK, RP_ACC)}
                    </g>
                    <g opacity={f3(appear)} transform={`translate(${f2(10 * (1 - appear))},0)`}>
                      {lab.lines.map((line, j) => {
                        const yb = CY[i] + 0.35 * lab.fs + (j - (lab.lines.length - 1) / 2) * lab.lh;
                        const uw = eOut3(Q(T_LIGHT[i], 0.05 + j * 0.06, 0.45 + j * 0.06));
                        return (
                          <g key={j}>
                            <text x={138} y={f2(yb)} fontSize={f2(lab.fs)} fontWeight={600} letterSpacing={1} fill="#fff" fillOpacity={f3(lfill)}>
                              {line}
                            </text>
                            <rect x={138} y={f2(yb + 14 * (lab.fs / 34))} width={f2(rTextW(line, lab.fs, 1) * uw)} height={2.5} rx={1.25} fill={RP_ACC} opacity={f3(rLerp(1, 0.3, d) * (uw > 0 ? 1 : 0))} />
                          </g>
                        );
                      })}
                    </g>
                    <g opacity={f3(appear)} fontFamily={RP_MONO} fontSize={15} letterSpacing={2}>
                      <text x={492} y={f2(CY[i] + 8)} textAnchor="end" fill="#fff" opacity={f3(0.3 * (1 - a))}>
                        {pad(i + 1)}
                      </text>
                      <text x={492} y={f2(CY[i] + 8)} textAnchor="end" fill={RP_ACC} opacity={f3(a)}>
                        {pad(i + 1)}
                      </text>
                    </g>
                  </g>
                );
              })}

              {/* 库:标题 + 计数 09→10 */}
              {!side && <rect x={48} y={deckY} width={f2(444 * dk)} height={1} fill="rgba(255,255,255,0.12)" />}
              <g opacity={f3(dk)} transform={`translate(0,${f2(8 * (1 - dk))})`}>
                {title.lines.map((line, j) => (
                  <text key={j} data-fx-role="label" x={deckX + 48} y={f2(deckY + 56 + j * tlh)} fontSize={f2(title.fs)} fontWeight={600} fill="#fff" letterSpacing={2}>
                    {line}
                  </text>
                ))}
              </g>
              {libEn && (
                <text x={deckX + 50} y={f2(deckY + 83 + extT)} fontSize={f2(enFs)} fontFamily={RP_MONO} fill={RP_ACC} fillOpacity={0.85} letterSpacing={enLs} opacity={f3(0.9 * dk)}>
                  {libEn}
                </text>
              )}
              <g clipPath={`url(#${id("cc")})`} fontFamily={RP_MONO} fontSize={50} fontWeight={600} textAnchor="end">
                <text x={deckX + 440} y={deckY + 74} fill="#fff" transform={`translate(0,${f2(-56 * roll)})`} opacity={f3(dk * (1 - rClamp(roll)))}>
                  {pad(base)}
                </text>
                {t >= T_LAND && (
                  <g transform={`translate(0,${f2(56 * (1 - roll))})`}>
                    <text x={deckX + 440} y={deckY + 74} fill={RP_ACC} opacity={f3(1 - toWhite)}>
                      {pad(base + 1)}
                    </text>
                    <text x={deckX + 440} y={deckY + 74} fill="#fff" opacity={f3(toWhite)}>
                      {pad(base + 1)}
                    </text>
                  </g>
                )}
              </g>
              <text x={deckX + 446} y={deckY + 74} fontSize={22} fontFamily={RP_MONO} fill={bare ? "rgba(255,255,255,0.88)" : "rgba(255,255,255,0.45)"} opacity={f3(dk)}>
                /{total}
              </text>

              {/* 格子:已有的轻轻呼吸;新格子落地闪白、外扩一圈光,整库从落点泛起涟漪 */}
              {Array.from({ length: total }, (_, n) => {
                const [cx, cy] = tileXY(n);
                const ap = eOut3(Q(0, 0.38 + n * tileStep, 0.68 + n * tileStep));
                const lit = n < base;
                const isNew = n === base;
                const wave = rPulse((t - T_LAND) * spd - 0.04 - Math.hypot(cx - P2[0], cy - P2[1]) * 0.0022, 0.4);
                let sc2 = (0.82 + 0.18 * ap) * (1 + 0.05 * wave);
                if (isNew) sc2 *= 1 + 0.16 * rBump(Q(T_LAND, 0, 0.5));
                const box = { x: -TW / 2, y: -TH / 2, width: TW, height: TH, rx: 10 };
                const waiting = isNew && t < T_LAND ? 0.1 + 0.1 * rPulse((((t * spd - 0.8) % 0.9) + 0.9) % 0.9, 0.9) : 0;
                const fp = Q(T_LAND, 0, 0.3);
                const br = 1 + 0.06 * Math.sin(t * spd * 4.4 + n * 0.9) * ap;
                return (
                  <g key={n} data-fx-role="item" transform={`translate(${f2(cx)},${f2(cy)}) scale(${sc2.toFixed(4)})`} opacity={f3(ap)}>
                    {lit ? (
                      <>
                        <rect {...box} fill={RP_ACC} fillOpacity={f3(0.15 + 0.12 * wave)} stroke={RP_ACC} strokeOpacity={f3(0.42 + 0.4 * wave)} strokeWidth={1.5} />
                        <g transform={`scale(${(br * gs).toFixed(4)})`} opacity={f3(0.75 + 0.25 * wave)}>
                          <RpItemGlyph icon={cellIcon} color={RP_CREAM} fallback={n % 9} />
                        </g>
                      </>
                    ) : (
                      <rect {...box} fill="#fff" fillOpacity={f3(0.03 + waiting * 0.3)} stroke="#fff" strokeOpacity={f3(Math.min(1, 0.18 + waiting + 0.2 * wave))} strokeWidth={1.5} strokeDasharray="5 5" />
                    )}
                    {isNew && (
                      <>
                        <g opacity={f3(land)}>
                          <RpAmber sheen={id("sh")} {...box} />
                        </g>
                        <g opacity={f3(land)} transform={`rotate(${f2(SPIN * eOut3(Q(T_LAND, 0, 0.6)))}) scale(${gs})`}>
                          <RpItemGlyph icon={newIcon} color={RP_DARK} fallback={9} />
                        </g>
                        <rect {...box} fill="#fff" opacity={f3(fp > 0 ? 0.75 * (1 - eOut3(fp)) : 0)} />
                      </>
                    )}
                  </g>
                );
              })}
              {(() => {
                const rr = Q(T_LAND, 0, 0.6);
                const rs = 1 + 0.5 * eOut3(rr);
                return (
                  <rect
                    x={-TW / 2} y={-TH / 2} width={TW} height={TH} rx={10} fill="none" stroke={RP_ACC}
                    strokeWidth={f3(2 / rs)}
                    transform={`translate(${f2(P2[0])},${f2(P2[1])}) scale(${f3(rs)},${f3(1 + (rs - 1) * 1.6)})`}
                    opacity={f3(rr > 0 && rr < 1 ? 0.8 * (1 - rr) : 0)}
                  />
                );
              })()}

              {/* +1 */}
              <g
                transform={`translate(${deckX + 468},${f2(deckY + 18 - 16 * eOut3(Q(T_LAND, 0, 0.95)))}) scale(${f3(Math.max(0, eOutBack(pp)))})`}
                opacity={f3(pp > 0 ? 1 - Q(T_LAND, 0.65, 0.95) : 0)}
              >
                <RpAmber sheen={id("sh")} x={-24} y={-15} width={48} height={30} rx={15} />
                <text x={0} y={7} fontSize={19} fontWeight={700} textAnchor="middle" fill={RP_DARK} fontFamily={RP_MONO}>
                  +1
                </text>
              </g>

              {/* 底部小注 */}
              {nf && (
                <g opacity={f3(ft)} transform={`translate(0,${f2(12 * (1 - ft))})`}>
                  <RpAmber sheen={id("sh")} x={deckX + 48} y={deckY + gridBottom + 31} width={Number(f2(26 * eOut3(Q(noteAt, 0.08, 0.45))))} height={2.5} rx={1.25} />
                  {nf.lines.map((line, j) => (
                    <text key={j} data-fx-role="label" x={deckX + 86} y={f2(deckY + gridBottom + 41 + j * nlh)} fontSize={f2(nf.fs)} fontWeight={600} fill="rgba(255,255,255,0.92)" letterSpacing={3}>
                      {line}
                    </text>
                  ))}
                </g>
              )}

              {/* 复刻出来的那张:从最后一站冒出来,带拖影沿弧线飞进新格子 */}
              {[5, 4, 3, 2, 1].map((gk) => {
                const tt = t - (gk * 0.03) / spd;
                const inFlight = t > T_FLY0 && t < T_LAND + 0.02 / spd && tt > T_FLY0;
                const gp = tokenPose(tt);
                return (
                  <g key={gk} transform={`translate(${f2(gp.x)},${f2(gp.y)}) rotate(${f2(gp.r)}) scale(${f3(gp.s * (1 - gk * 0.1))})`} opacity={f3(inFlight ? 0.22 * (1 - gk / 6) : 0)}>
                    <rect x={-20} y={-20} width={40} height={40} rx={9} fill={RP_ACC} />
                  </g>
                );
              })}
              <g transform={`translate(${f2(tp.x)},${f2(tp.y)}) rotate(${f2(tp.r)}) scale(${f3(tp.s)})`} opacity={f3(showTok ? tp.o * (1 - land) : 0)}>
                <rect x={-24} y={-24} width={48} height={48} rx={14} fill={RP_ACC} filter={`url(#${id("bl")})`} opacity={0.6} />
                <RpAmber sheen={id("sh")} x={-20} y={-20} width={40} height={40} rx={9} />
                <g transform="scale(0.85)">
                  <RpItemGlyph icon={newIcon} color={RP_DARK} fallback={9} />
                </g>
              </g>
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
}

/**
 * 复刻入库:左边一条三站传送带(看到 → 扔给大模型 → 复刻出来),
 * 右边你的素材库网格;跑完一轮,复刻出的那张卡飞进库里,库亮起新的一格并弹 +1。
 *
 * 用途:讲"外面看到好东西 → 拿回来 → 库越攒越大"这类复利叙事。
 * 比逐条打勾的清单强的地方在于:**库变大这件事是演出来的,不是写出来的**。
 */
function ReplicateLoop({ params, playToken }: EffectProps<ReplicateLoopParams>) {
  const {
    position, kicker, stops, stopsAt, cells, filled,
    intoAt, libZh, libEn, note, noteAt, accent,
  } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params, playToken);
  const plate = useEmph() === "plate";
  // 醒目 · 垫底板:整张换成「复刻入库」深色竖板,动法逐拍照搬隔离 Opus 的一次性作品(见 ReplicateLoopPlate)。
  // 只在开了垫底板时走这里,关着时下面的原版 DOM 一点不变
  if (plate) return <ReplicateLoopPlate params={params} t={elapsed} />;
  const list = parseStops(stops);
  const at = (stopsAt ?? "")
    .split("|")
    .map((x) => parseFloat(x.trim()))
    .filter((v) => Number.isFinite(v));
  const stopAt = (i: number) => (at[i] != null ? at[i] : 0.3 + i * 2.4);
  const total = Math.max(4, Math.min(24, Math.round(cells ?? 12)));
  const base = Math.max(0, Math.min(total - 1, Math.round(filled ?? 9)));
  const landed = elapsed >= (intoAt ?? 6.5);
  const noteOn = note && elapsed >= (noteAt ?? 8);
  // 飞行阶段:落库前 0.55s 起飞,落库那一刻到位
  const flying = elapsed >= (intoAt ?? 6.5) - 0.55;
  // 飞行起点/终点(px,和 hud.css 里的尺寸对齐):
  // 起点 = 最后一站圆环的右外侧(别盖住那一站的图标);
  // 终点 = 库里"即将亮起的那一格"的中心,格子换位置飞行也跟着换
  const startX = Math.max(0, list.length - 1) * 200 + 100 + 46 - 17;
  const landX = (base % 6) * 74 + 32 - 17;
  const landY = 176 + Math.floor(base / 6) * 54 + 22 - 12;

  return (
    <div
      className={`hud rpl hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""} ${
        landed ? "is-landed" : ""
      } ${flying ? "is-flying" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ["--rpl-sx" as string]: `${startX}px`,
        ["--rpl-fx" as string]: `${landX}px`,
        ["--rpl-fy" as string]: `${landY}px`,
        ...offsetVars(params),
      }}
    >
      {kicker && (
        <div className="rpl-kick">
          <i />
          <span data-small-text="kicker">{kicker}</span>
        </div>
      )}

      {/* 传送带:三站横排,讲到哪一站哪一站点亮,站与站之间的线跟着注水 */}
      <div className="rpl-belt">
        {list.map((s, i) => {
          const on = elapsed >= stopAt(i);
          return (
            <span key={i} className={`rpl-stop ${on ? "is-on" : ""}`}>
              {i > 0 && <b className={`rpl-link ${on ? "is-on" : ""}`} />}
              <span className="rpl-node">
                {hasVecIcon(s.icon) ? <VecIcon name={s.icon} size={30} /> : <em>{s.icon}</em>}
              </span>
              <span data-fx-role="label" className="rpl-zh">{s.zh}</span>
            </span>
          );
        })}
        {/* 复刻出来的那张卡:从第三站起飞,落进右边的库 */}
        <span className="rpl-fly" />
      </div>

      {/* 你的库:落库那一刻多亮一格,并弹 +1 */}
      <div data-fx-role="group" className="rpl-lib">
        <div className="rpl-lib-head">
          <span data-fx-role="label" className="rpl-lib-zh">{libZh}</span>
          {libEn && <span className="rpl-lib-en">{libEn}</span>}
          <span className="rpl-plus">+1</span>
        </div>
        <div className="rpl-grid">
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              data-fx-role="item" className={`rpl-cell ${i < base ? "is-on" : ""} ${
                i === base && landed ? "is-new" : ""
              }`}
            />
          ))}
        </div>
      </div>

      {note && <div data-fx-role="label" className={`rpl-note ${noteOn ? "is-on" : ""}`} data-small-text="note">{note}</div>}
    </div>
  );
}

export const replicateLoopDef: EffectDef<ReplicateLoopParams> = {
  id: "replicate-loop",
  vTier: "half",
  name: "ReplicateLoop",
  description: "复刻入库 · 看到→扔给大模型→复刻出来,飞进素材库,库亮一格 +1",
  tags: ["聚散飞行"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    kicker: "REPLICATE · 这一段的眉题",
    stops: "第一步(换成你的话)|search\n第二步|brain\n第三步|spin",
    stopsAt: "0.1|2.6|5.1",
    cells: 12,
    filled: 9,
    intoAt: 6.5,
    libZh: "落进哪里(换成你的话)",
    libEn: "YOUR LIBRARY",
    note: "补一句小注(可空)",
    noteAt: 8.2,
    cellIcon: "",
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
        { label: "右侧", value: "right" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "kicker", label: "眉题(EN · 中文)", type: "text" },
    { key: "stops", label: "传送带三站(中文|图标名,一行一站)", type: "textarea", rows: 3 },
    { key: "stopsAt", label: "每站点亮秒(| 分隔,对着台词填)", type: "text" },
    { key: "libZh", label: "库标题(中文)", type: "text" },
    { key: "libEn", label: "库标题(EN)", type: "text" },
    { key: "cells", label: "库的格子总数", type: "range", min: 4, max: 24, step: 1, unit: "格" },
    { key: "filled", label: "起手已有几格(= 现在的库)", type: "range", min: 0, max: 23, step: 1, unit: "格" },
    { key: "intoAt", label: "飞进库的秒(库 +1 就在这一刻)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "note", label: "底部小注(可空)", type: "text" },
    { key: "noteAt", label: "小注出现秒", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "cellIcon", label: "库里格子的图标(精修版;图标名或 emoji,空=抽象小图形)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: ReplicateLoop,
};

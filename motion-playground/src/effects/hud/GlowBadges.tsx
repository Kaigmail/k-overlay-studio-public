import type { EffectDef, EffectProps } from "../types";
import { cloneElement, isValidElement, useId } from "react";
import type { ReactElement, ReactNode } from "react";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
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
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface GlowBadgesParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right" | "top";
  /** 玻璃底板:黑玻璃 / 白玻璃 */
  bg?: "dark" | "light" | "none";
  /** EN 眉题(带竖杠),如 "THE MAP · 地图篇" */
  kicker: string;
  /** 大标行:小 EN 前缀 / 大中文 / 淡 EN 后缀 */
  tPre: string;
  tZh: string;
  tEn: string;
  /** 圆徽:「标签,图标,名字,小注」用 | 分隔,2-4 个 */
  badges: string;
  /** 第一个圆徽出现秒数(距卡片 start,卡点用) */
  badgesAt: number;
  /** 圆徽退场秒数(距卡片 start):到点圆徽淡出、位置留着,标题不动,给下一张卡腾地方。0 = 不退 */
  badgesOutAt?: number;
  /** 圆徽这一排怎么摆:跟卡片走 / 强制左对齐(和上面的标题共线) */
  badgeAlign?: "auto" | "left" | "center";
  /** 圆徽这一排单独横移(px,不动标题) */
  badgeX?: number;
  /** 圆徽这一排单独纵移(px,不动标题) */
  badgeY?: number;
  /** 圆徽逐个间隔 */
  stepMs: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

interface Badge {
  label: string;
  icon: string;
  name: string;
  sub: string;
}

function parseBadges(raw: string): Badge[] {
  return raw
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4)
    .map((seg) => {
      const [label = "", icon = "", name = "", sub = ""] = seg.split(",").map((x) => x.trim());
      return { label, icon, name, sub };
    });
}

/**
 * 发光圆徽:EN 眉题(竖杠)+ 大标行 + 2-4 个发光圆图标徽章逐个点亮。
 * "WIDE / TELE"式的概念并列版式——标签在圆上方,名字和小注在下方。
 */
function GlowBadgesClassic({ params, playToken }: EffectProps<GlowBadgesParams>) {
  const { position, bg, kicker, tPre, tZh, tEn, badges, badgesAt, stepMs, accent } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as any, playToken);
  const list = parseBadges(badges);
  // 圆徽退场:0.35s 淡出 + 微缩,整排占位不收,标题和底板原地不动
  const outAt = Number(params.badgesOutAt) || 0;
  const outK = outAt > 0 ? Math.max(0, Math.min(1, (elapsed - outAt) / 0.35)) : 0;
  const step = (stepMs ?? 900) / 1000;

  return (
    <div
      className={`hud gbd hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      data-bg={bg ?? "dark"}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      {kicker && (
        <div className="gbd-kicker">
          <i />
          <span data-small-text="kicker">{kicker}</span>
        </div>
      )}
      {(tPre || tZh || tEn) && (
        <div className="gbd-title">
          {tPre && <span className="gbd-pre">{tPre}</span>}
          {/* | 或全角 ｜ 手动换行:「值不值得|三个维度」排成两行 */}
          {tZh && (
            <span className="gbd-zh">
              {tZh.split(/[|｜]/).map((line, i) => (
                <span key={i} style={{ display: "block" }}>{line}</span>
              ))}
            </span>
          )}
          {tEn && <span className="gbd-en">{tEn}</span>}
        </div>
      )}
      <div
        className={`gbd-row gbd-row--${params.badgeAlign ?? "auto"}`}
        style={{
          transform: `translate(${params.badgeX ?? 0}px, ${params.badgeY ?? 0}px) scale(${(1 - 0.08 * outK).toFixed(3)})`,
          opacity: 1 - outK,
        }}
      >
        {list.map((b, i) => (
          <div
            data-fx-role="item" className={`gbd-badge ${elapsed >= (badgesAt ?? 0.8) + i * step ? "is-on" : ""}`}
            key={i}
          >
            {b.label && <div className="gbd-lb">{b.label}</div>}
            <div data-fx-role="decoration" className="gbd-orb">
              {hasVecIcon(b.icon) ? <VecIcon name={b.icon} size={62} /> : <span>{b.icon}</span>}
            </div>
            {b.name && <div data-fx-role="label" className="gbd-name">{b.name}</div>}
            {b.sub && <div data-fx-role="label" className="gbd-sub">{b.sub}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ───────── 垫底板版:逐帧照搬参考作品 board.html 的 renderAt(t) ─────────
   深色玻璃底板从左展开 + 边框描线(渐变慢转)+ 走光;眉题短线拉出、字距收拢;大标逐字弹簧上浮去模糊,
   眉题里的中文(如「你说了算」)出现在大标里就高亮;EN 副题逐字解码;分隔线扫出。
   每颗圆徽到点:板子弹簧长高一级、竖轨往下填、徽章弹簧放大转正 + 两圈涟漪 + 图标描线 + 编号 + 名字从遮罩里推上来;
   讲到下一颗时上一颗压暗;停留时徽章呼吸、虚线环慢转、光点沿轨道往返。
   最后一颗之后 2.3s 汇总:再走一次光、全部回亮、各发一圈涟漪、高亮字再闪一下。
   退场(卡片最后 0.5s):各行自下而上错开往左滑走,板子向左收拢淡出。
   全部画面是卡片秒数 t 的纯函数;只用行内样式,不吃 hud.css 的 .gbd-* 规则。 */
const GB_W0 = 568; // 参考板宽
const GB_FACE_X = 700; // 横版人脸左缘约 720:左锚点右缘不越过这条线(右锚点对称 1220)
const GB_V_MARGIN = 48; // 竖版左右 / 上下至少留的边
const GB_H_MARGIN = 40; // 横版上下至少留的边
const GB_VHALF_TOP = 700; // 竖版半让:人像从这里往下(= hud.css 的 --vhalf-top)
const GB_OUT = 0.5; // 退场时长(参考 11.6→12.1)
const GB_SUMMARY = 2.3; // 最后一颗之后多久汇总(参考 6.0→8.3)
const GB_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const GB_MONO = '"SF Mono", "Menlo", "Consolas", monospace';
const GB_GLYPHS = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789/#*+";

const gbClamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const gbProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : gbClamp((t - a) / (b - a))); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const gbOut = (p: number) => 1 - Math.pow(1 - p, 3);
const gbInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const gbIn = (p: number) => p * p * p;
/** 欠阻尼弹簧:0→1,带一次小过冲(参考原式) */
const gbSpring = (dt: number, freq = 9, damp = 7) => (dt <= 0 ? 0 : 1 - Math.exp(-damp * dt) * Math.cos(freq * dt));
const gbLerp = (a: number, b: number, p: number) => a + (b - a) * p;
const gbHash = (i: number, j: number) => {
  const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const gbIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const gbIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 字宽估算(em,不含字距):全角 1,拉丁大写/数字 0.66,小写 0.56,空格 0.3,其他 0.4;等宽一律 0.62 */
const gbCharEm = (c: string, mono = false) =>
  mono ? (gbIsWide(c) ? 1 : 0.62) : gbIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4;
const gbTextW = (cs: string[], F: number, ls: number, mono = false) =>
  cs.reduce((a, c) => a + (gbCharEm(c, mono) + ls) * F, 0);

/** 断行:返回各行的字下标。能断的位置:字与字之间(不拆英文单词、标点不放行首、开括号不放行尾);
    断在空格上空格丢掉;avoid 里的下标对(重点词内部)尽量不断。先 1 行(差一点就微缩到 92%)→ 2 行 → 缩字号到 Fmin → 再多行。 */
function gbFit(
  cs: string[],
  maxW: number,
  F0: number,
  Fmin: number,
  ls: number,
  mono = false,
  avoid: (j: number) => boolean = () => false,
) {
  const all = cs.map((_, i) => i);
  if (!cs.length) return { F: F0, lines: [] as number[][] };
  const w = (F: number, idx: number[]) => gbTextW(idx.map((i) => cs[i]), F, ls, mono);
  const cuts: { j: number; next: number; pen: number }[] = [];
  for (let j = 1; j < cs.length; j++) {
    const a = cs[j - 1];
    const b = cs[j];
    if (gbIsWord(a) && gbIsWord(b)) continue;
    if (/[，。、！？：；,.!?:;）)」』》”’·]/.test(b)) continue;
    if (/[（(「『《“‘]/.test(a)) continue;
    if (b === " ") cuts.push({ j, next: j + 1, pen: 0 });
    else cuts.push({ j, next: j, pen: avoid(j) ? 1.5 : a === " " ? 0 : 0.05 });
  }
  const range = (s: number, e: number) => all.slice(s, e);
  const best2 = (F: number) => {
    let res: { lines: number[][]; score: number } | null = null;
    for (const c of cuts) {
      const l1 = range(0, c.j);
      const l2 = range(c.next, cs.length);
      if (!l2.length) continue;
      const m = Math.max(w(F, l1), w(F, l2));
      const score = m + c.pen * F;
      if (!res || score < res.score) res = { lines: [l1, l2], score };
    }
    return res && { lines: res.lines, max: Math.max(...res.lines.map((l) => w(F, l))) };
  };
  for (let F = F0; F >= F0 * 0.92; F -= 1) if (w(F, all) <= maxW) return { F, lines: [all] };
  for (let F = F0; F >= Fmin; F -= 1) {
    if (w(F, all) <= maxW) return { F, lines: [all] };
    const two = best2(F);
    if (two && two.max <= maxW) return { F, lines: two.lines };
  }
  // 兜底:最小字号贪心多行,宁可多一行也不出板
  const lines: number[][] = [];
  let cur: number[] = [];
  let lastCut = -1;
  for (let i = 0; i < cs.length; i++) {
    cur.push(i);
    if (cuts.some((c) => c.j === i)) lastCut = cur.length - 1;
    if (w(Fmin, cur) > maxW && cur.length > 1) {
      const k = lastCut > 0 ? lastCut : cur.length - 1;
      lines.push(cur.slice(0, k));
      cur = cur.slice(k).filter((x, n) => !(n === 0 && cs[x] === " "));
      lastCut = -1;
    }
  }
  if (cur.length) lines.push(cur);
  return { F: Fmin, lines };
}

/** 板子(缩放前 CSS 像素)最大宽:按画幅、锚点、缩放、水平偏移推算。
 *  横版人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:手动拖开就锁住卡宽只平移,拖动后只防出画(离边 GB_V_MARGIN)。 */
function gbMaxW(vertical: boolean, position: string, s: number, ox: number) {
  if (vertical) return gbWidthWithin(1080, position, s, ox, GB_V_MARGIN);
  // 人脸线只按默认大小(scale=1)算:用户拉大就真的变大;出画按真实 scale / offset 算
  return Math.min(gbWidthWithin(1920, position, 1, 0, 1920 - GB_FACE_X), gbWidthWithin(1920, position, s, ox, GB_V_MARGIN));
}

/** 板子远端边不越过离画面边 lim 的那条线时,允许的最大宽 */
function gbWidthWithin(SW: number, position: string, s: number, ox: number, lim: number) {
  const E = 120;
  if (position === "left") return (SW - lim - E - ox) / s; // 缩放原点在左边
  if (position === "right") {
    // 缩放原点在右边(右缘固定往左长):左缘 = (SW−120+ox) − W·s
    return (SW - E + ox - lim) / s;
  }
  return (SW - 2 * GB_V_MARGIN - 2 * Math.abs(ox)) / s; // 居中 / 顶部:左右不出画
}

/** 矢量图标逐笔描线:把 VecIcon 的笔画逐个加 pathLength=1 + dashoffset;实心小点改成淡入 */
function gbIconStrokes(name: string, size: number, p: number, gap: number): ReactNode {
  const svg = VecIcon({ name, size });
  if (!svg) return null;
  const kids = ([] as ReactNode[]).concat((svg.props as { children?: ReactNode }).children ?? []);
  return cloneElement(
    svg,
    { style: { overflow: "visible", display: "block" } },
    kids.map((k, j) => {
      if (!isValidElement(k)) return k;
      const el = k as ReactElement<Record<string, unknown>>;
      const pj = gbClamp(p * 1.25 - j * gap);
      if (el.props.fill === "currentColor") return cloneElement(el, { key: j, opacity: +pj.toFixed(3) });
      return cloneElement(el, {
        key: j,
        pathLength: 1,
        strokeWidth: 1.8,
        strokeDasharray: "1",
        strokeDashoffset: +(1 - pj).toFixed(4),
      });
    }),
  );
}

function GlowBadgesPlate({ params, playToken }: EffectProps<GlowBadgesParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色玻璃底、走光和描边框;圆徽是内容保留
  const { position, kicker, tPre, tZh, tEn, accent } = params;
  const t = useCardElapsed(params as { __t?: number; __start?: number }, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快;ts = 从卡片开头起按动作速度走的时间(进场/循环用)
  const ts = t * spd;
  const P = (a: number, o: number, d: number) => gbProg(t, a + o / spd, a + (o + d) / spd); // 卡点 a 之后 o 秒开始、d 秒做完(按 1 倍速写)
  const D = (a: number, o = 0) => (t - a) * spd - o; // 卡点之后动作内部的流逝秒数
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const gid = useId().replace(/:/g, "");
  const ext = params as { __start?: number; __end?: number; scale?: number; __scale?: number; vTier?: string };
  const DUR = typeof ext.__end === "number" ? ext.__end - (ext.__start ?? 0) : null;
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.orange;
  // 参考的琥珀色系 → 强调色:主色 #FFB547 = acc;浅 #FFC46B/#FFD08A;更浅 #FFE2B0;深 #FF7A3D
  const accA = (a: number) => `color-mix(in srgb, ${acc} ${(gbClamp(a) * 100).toFixed(1)}%, transparent)`;
  const accL = `color-mix(in srgb, ${acc} 72%, #fff)`;
  const accLL = `color-mix(in srgb, ${acc} 40%, #fff)`;
  const accD = `color-mix(in srgb, ${acc} 80%, #000)`;

  // ── 内容 ──
  const list = parseBadges(params.badges || "");
  const n = list.length;
  const step = (Number(params.stepMs) || 900) / 1000;
  const at0 = Number(params.badgesAt ?? 0.8) || 0;
  const T0 = list.map((_, k) => at0 + k * step);
  const outAt = Number(params.badgesOutAt) || 0;

  // ── 宽度与排版(板内坐标 = 参考 px) ──
  const s = Math.max(0.2, (Number(ext.scale) || 1) * (Number(ext.__scale) || 1));
  // 锁住版式(默认):板宽按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const limR = gbMaxW(vertical, position, s, params.offsetX ?? 0);
  const lim0 = gbMaxW(vertical, position, s, 0);
  const Wp = Math.round(gbClamp(params.reflowOnDrag ? limR : lim0, 360, GB_W0));
  const kickerCs = Array.from((kicker ?? "").trim());
  const kFit = gbFit(kickerCs, Wp - 96 - 50, 17, 17, 0.22, false);
  const kickerLines = kFit.lines.length;
  // 大标:眉题里「·」分出来的中文段,出现在大标里就高亮(参考:眉题「你说了算」→ 大标「所有动效你说了算」)
  const zhRaw = (tZh ?? "").trim();
  const zhParts = zhRaw.split(/[|｜]/).map((x) => x.trim()).filter(Boolean);
  const zhCs = Array.from(zhParts.join(""));
  const hl = new Set<number>();
  {
    const joined = zhParts.join("");
    for (const seg of (kicker ?? "").split(/\s*[·•|｜]\s*/)) {
      const k = seg.trim();
      if (!k || !/[⺀-￿]/.test(k)) continue;
      const at = joined.indexOf(k);
      if (at >= 0 && k.length < joined.length) for (let i = 0; i < Array.from(k).length; i++) hl.add(at + i);
    }
  }
  const preCs = Array.from((tPre ?? "").trim());
  const titleMax = Wp - 44 - 14;
  let titleF = 62;
  let titleLines: number[][];
  const preW = (F: number) => (preCs.length ? gbTextW(preCs, F * 0.4, 0.12, true) + F * 0.3 : 0);
  if (zhParts.length > 1) {
    // 用 | 手动换行:按用户给的行排,放不下才缩
    const idx: number[][] = [];
    let c = 0;
    for (const part of zhParts) {
      const len = Array.from(part).length;
      idx.push(Array.from({ length: len }, (_, i) => c + i));
      c += len;
    }
    titleLines = idx;
    while (
      titleF > 44 &&
      idx.some((l, li) => gbTextW(l.map((i) => zhCs[i]), titleF, 0.02) + (li === 0 ? preW(titleF) : 0) > titleMax)
    )
      titleF -= 1;
  } else {
    const fit = gbFit(zhCs, titleMax, 62, 44, 0.02, false, (j) => hl.has(j - 1) && hl.has(j));
    titleF = fit.F;
    titleLines = fit.lines;
    // 前缀占了第一行的宽:放不下就再缩
    while (titleF > 44 && titleLines.length && gbTextW(titleLines[0].map((i) => zhCs[i]), titleF, 0.02) + preW(titleF) > titleMax)
      titleF -= 1;
  }
  const subCs = Array.from((tEn ?? "").trim());
  let subLs = 0.32;
  while (subLs > 0.12 && gbTextW(subCs, 18, subLs, true) > Wp - 96) subLs -= 0.02;
  const subFit = gbFit(subCs, Wp - 96, 18, 18, subLs, true);
  const subLH = 24;

  // 纵向:眉题 46 / 大标 80 / 副题 166 / 分隔线 216 / 第一行 254(参考),其余按内容推
  const hasK = kickerCs.length > 0;
  const kickerTop = 46;
  const titleTop = hasK ? 80 + (kickerLines - 1) * 24 : 46;
  const titleLH = titleF * 1.2;
  const titleH = (zhCs.length || preCs.length ? Math.max(1, titleLines.length) : 0) * titleLH;
  const subTop = titleTop + titleH + 12;
  const subH = subFit.lines.length * subLH;
  const ruleTop = subFit.lines.length ? subTop + subH + 28 : titleTop + titleH + 24;
  const rowsTop = ruleTop + 38;

  // 每行:名字(40 → 最小 30,最多两行)+ 小注(22 → 最小 18)
  const lblMax = Wp - 48 - 104 - 24; // 名字区(参考 390)
  const rows = list.map((b) => {
    const nameCs = Array.from(b.name);
    const nf = gbFit(nameCs, lblMax, 40, 30, 0.03);
    const nLH = nf.F * 1.2;
    const nameH = nf.lines.length * nLH;
    const subCs2 = Array.from(b.sub);
    const sf = gbFit(subCs2, lblMax, 22, 18, 0.02);
    const sLH = sf.F * 1.36;
    const noteH = sf.lines.length * sLH;
    const h = Math.max(96, 34 + 2 + nameH + (noteH ? 6 + noteH : 0) + 10);
    return { b, nameCs, nf, nLH, nameH, subCs2, sf, sLH, noteH, h };
  });
  const rowTop: number[] = [];
  rows.forEach((_, k) => rowTop.push(k === 0 ? rowsTop : rowTop[k - 1] + rows[k - 1].h + 28));
  const centerY = rowTop.map((y) => y + 48);
  // 板子逐级高度:H[0] 只有表头,H[k] = 第 k 行底 + 46(最后一行 + 54)
  const Hs = [rowsTop + 8, ...rows.map((r, k) => rowTop[k] + r.h + (k === n - 1 ? 54 : 46))];
  const Hfin = Hs[Hs.length - 1];

  // 纵向不出画:可用高度 = 画面上下各留边(竖版半让档只用人像上方 0–700 的特效区);
  // 板子太高(条数多 + 每条两行)就整体等比缩到放得下,再按锚点推算上下缘,出画就往回挪
  const SH = vertical ? 1920 : 1080;
  const M = vertical ? GB_V_MARGIN : GB_H_MARGIN;
  const oy = params.offsetY ?? 0;
  const vHalf = vertical && (ext.vTier ?? "still") === "half";
  // 半让线只按默认大小、默认位置(scale=1、offsetY=0)算:用户拉大 / 拖开就照做;出画按真实 scale / offset 收
  const limTop = M;
  const limBot = SH - M;
  const limHalf = vHalf ? GB_VHALF_TOP - 12 : limBot;
  const kFitH = Math.min(1, (limBot - limTop) / (Hfin * s), (limHalf - limTop) / Hfin, lockFit(params.reflowOnDrag, limR, lim0, Wp));
  const boxH = Hfin * kFitH;
  const topAt = (sc: number, o: number) =>
    position === "top"
      ? 110 + o + (boxH * (1 - sc)) / 2
      : vHalf
        ? 96 + o + (boxH * (1 - sc)) / 2
        : SH / 2 + o - (boxH * sc) / 2;
  const clampDy = (top: number, hgt: number, lo: number, hi: number) =>
    top < lo ? lo - top : top + hgt > hi ? Math.max(lo - top, hi - (top + hgt)) : 0;
  const dy0 = clampDy(topAt(1, 0), boxH, limTop, limHalf); // 默认大小、位置下躲半让线 / 出画要挪的量(板内 px)
  const top1 = topAt(s, oy) + dy0 * s;
  const dy = dy0 + clampDy(top1, boxH * s, limTop, limBot) / s;

  // ── 时间线 ──
  const T_END = DUR ?? Infinity;
  const EXIT0 = T_END - GB_OUT / spd;
  if (DUR != null && t >= T_END) return null;
  const pIn = gbOut(gbProg(ts, 0, 0.55));
  const pOut = gbInOut(gbProg(t, EXIT0 + 0.15 / spd, T_END));
  const dir = position === "right" ? -1 : 1;
  const sx = gbLerp(0.86, 1, pIn) * gbLerp(1, 0.9, pOut);
  const plateX = (gbLerp(-40, 0, pIn) + gbLerp(0, -50, pOut)) * dir;
  const clip = (1 - pIn) * 100;
  // 板子随圆徽到来逐级长高(弹簧)
  let h = Hs[0];
  T0.forEach((t0, k) => {
    h += (Hs[k + 1] - Hs[k]) * gbSpring(D(t0, -0.15), 9, 7.5);
  });
  const edgeOff = 1 - gbInOut(gbProg(ts, 0.1, 1.1));
  const ang = -30 + ts * 14;
  // 汇总:最后一颗之后 2.3s(圆徽提前退场就不汇总)
  const TS = n ? T0[n - 1] + GB_SUMMARY : Infinity;
  const doSum = n > 0 && (outAt <= 0 || outAt > TS + 1) && TS + 1 < EXIT0;
  const sw1 = gbProg(ts, 0.35, 1.25);
  const sw2 = doSum ? P(TS, 0, 1) : 0;
  const sw = sw2 > 0 && sw2 < 1 ? sw2 : sw1;
  const summary = doSum ? P(TS, 0, 0.5) : 0;
  const hlPulse = doSum ? Math.exp(-Math.pow(D(TS, 0.4) / 0.35, 2)) : 0;

  // 眉题
  const eb = gbOut(gbProg(ts, 0.2, 0.75));
  // 副题解码
  const subText = (cs: number[], base: number) =>
    cs
      .map((i, q) => {
        const c = subCs[i];
        const ti = 0.75 + (base + q) * 0.028;
        if (ts < ti) return " ";
        if (c === " " || ts >= ti + 0.22) return c;
        return GB_GLYPHS[Math.floor(gbHash(i, Math.floor(ts * 30)) * GB_GLYPHS.length)];
      })
      .join("");

  // 竖轨:跟着圆徽推进往下填;光点沿已填部分往返
  const railLen = n > 1 ? centerY[n - 1] - centerY[0] : 0;
  let fillPx = 0;
  for (let k = 1; k < n; k++) {
    if (t >= T0[k] - 0.35 / spd)
      fillPx = gbLerp(centerY[k - 1] - centerY[0], centerY[k] - centerY[0], gbInOut(P(T0[k], -0.35, 0.4)));
  }
  const itemsOut = outAt > 0 ? Math.min(outAt, EXIT0) : EXIT0; // 圆徽退场起点
  const railOut = gbIn(gbProg(t, itemsOut, itemsOut + GB_OUT / spd));
  const railVis = n ? P(T0[0], 0, 0.4) * (1 - railOut) : 0;
  const ph = (ts * 0.55) % 2;
  const tri = ph < 1 ? ph : 2 - ph;
  const dotTop = gbInOut(tri) * fillPx - 4;

  let active = -1;
  T0.forEach((t0, k) => {
    if (t >= t0) active = k;
  });

  // 标题字:出场顺序按排好的行;EN 前缀的小字按半拍跟在前面
  const zhOrder = new Map<number, number>();
  titleLines.flat().forEach((i, q) => zhOrder.set(i, q));
  const zhBase = preCs.length * 0.5;
  const titleChar = (c: string, key: string, idx: number, isHl: boolean) => {
    const st = 0.3 + idx * 0.055;
    const dt = ts - st;
    const p = gbClamp(dt / 0.5);
    const sp = gbSpring(dt, 11, 8);
    const b = (1 - gbOut(p)) * 8;
    return (
      <span
        key={key}
        style={{
          display: "inline-block",
          whiteSpace: "pre",
          opacity: +gbOut(p).toFixed(3),
          transform: `translateY(${((1 - sp) * 38).toFixed(2)}px)`,
          filter: b > 0.05 ? `blur(${b.toFixed(2)}px)` : "none",
          ...(isHl
            ? { color: accL, textShadow: `0 0 ${(24 + 30 * hlPulse).toFixed(1)}px ${accA(0.5 + 0.4 * hlPulse)}` }
            : null),
        }}
      >
        {c}
      </span>
    );
  };

  const plateVisible = t > 0;
  const outerTf = `translateX(${plateX.toFixed(2)}px) scale(${sx.toFixed(4)})`;

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由下面照搬的收拢负责,不叠两层
      // 右锚点从右边缘放大(右缘固定往左长);换卡居中时交给 CSS 的中心缩放
      style={{ ["--hud-acc" as string]: acc, ...offsetVars(params), opacity: 1, ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}
    >
      <div
        data-fx-role="group"
        style={{
          position: "relative", width: Wp * kFitH, height: boxH, visibility: plateVisible ? "visible" : "hidden",
          fontFamily: GB_FONT, color: "#fff",
        }}
      >
        <div
          style={{
            position: "absolute", left: 0, top: 0, width: Wp, height: Hfin, transformOrigin: "0 0",
            transform: `translateY(${dy.toFixed(2)}px) scale(${kFitH.toFixed(4)})`,
          }}
        >
        <div
          style={{
            position: "absolute", left: 0, top: 0, width: Wp, height: +h.toFixed(2),
            transformOrigin: dir > 0 ? "0% 50%" : "100% 50%", transform: outerTf,
            opacity: +(pIn * (1 - pOut)).toFixed(4),
            clipPath: dir > 0 ? `inset(0 ${clip.toFixed(3)}% 0 0 round 28px)` : `inset(0 0 0 ${clip.toFixed(3)}% round 28px)`,
            filter: bare ? BARE_SHADOW : undefined,
          }}
        >
          {/* 底板:深色玻璃 + 左上角强调色微光 */}
          <div
            style={{
              position: "absolute", inset: 0, borderRadius: 28, display: bare ? "none" : undefined,
              background: `radial-gradient(120% 70% at 0% 0%, ${accA(0.16)}, transparent 60%), linear-gradient(160deg, rgba(22,20,28,0.86), rgba(10,10,16,0.82))`,
              boxShadow: "0 30px 80px rgba(0,0,0,0.35), 0 2px 0 rgba(255,255,255,0.06) inset",
            }}
          />
          {/* 走光:进场一次 + 汇总一次 */}
          <div style={{ position: "absolute", inset: 0, borderRadius: 28, overflow: "hidden", pointerEvents: "none", display: bare ? "none" : undefined }}>
            <i
              style={{
                position: "absolute", top: "-20%", width: 140, height: "140%",
                left: +gbLerp(-200, Wp + 132, gbInOut(sw)).toFixed(2),
                background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,240,220,0.16), rgba(255,255,255,0))",
                transform: "skewX(-18deg)", opacity: sw > 0 && sw < 1 ? 1 : 0,
              }}
            />
          </div>
          {/* 边框:描线 + 渐变缓慢旋转 */}
          <svg
            width={Wp} height={+h.toFixed(2)} viewBox={`0 0 ${Wp} ${h.toFixed(2)}`}
            style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none", display: bare ? "none" : undefined }}
          >
            <defs>
              <linearGradient
                id={`gbEdge${gid}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={Wp} y2={Hfin}
                gradientTransform={`rotate(${ang.toFixed(2)} ${Wp / 2} ${(h / 2).toFixed(1)})`}
              >
                <stop offset="0" style={{ stopColor: accL, stopOpacity: 0.95 }} />
                <stop offset="0.35" style={{ stopColor: accL, stopOpacity: 0.05 }} />
                <stop offset="0.7" style={{ stopColor: "#ffffff", stopOpacity: 0.12 }} />
                <stop offset="1" style={{ stopColor: accD, stopOpacity: 0.7 }} />
              </linearGradient>
            </defs>
            <rect
              x="0.75" y="0.75" width={Wp - 1.5} height={+(h - 1.5).toFixed(2)} rx="27.5" fill="none"
              stroke={`url(#gbEdge${gid})`} strokeWidth="1.5" pathLength={1} strokeDasharray="1"
              strokeDashoffset={+edgeOff.toFixed(4)}
            />
          </svg>

          {/* 眉题:短线拉出 + 字距收拢 */}
          {hasK && (
            <div
              style={{
                position: "absolute", left: 48, top: kickerTop, display: "flex", alignItems: "flex-start", gap: 14,
                fontSize: 17, fontWeight: 600, color: accL, whiteSpace: "nowrap",
              }}
            >
              <b
                style={{
                  display: "block", height: 2, width: 36, marginTop: 10, background: acc, borderRadius: 2,
                  transformOrigin: "0 50%", transform: `scaleX(${eb.toFixed(4)})`, boxShadow: `0 0 10px ${accA(0.9)}`,
                }}
              />
              <span style={{ opacity: +eb.toFixed(3), letterSpacing: `${gbLerp(0.6, 0.22, eb).toFixed(3)}em`, lineHeight: "24px" }}>
                {kFit.lines.map((ln, li) => (
                  <span key={li} style={{ display: "block" }}>{ln.map((i) => kickerCs[i]).join("").replace(/^[\s·•|｜]+|[\s·•|｜]+$/g, "")}</span>
                ))}
              </span>
            </div>
          )}
          {/* 大标:逐字弹簧上浮 + 去模糊;重点词高亮 */}
          {titleH > 0 && (
            <div
              style={{
                position: "absolute", left: 44, top: titleTop, fontSize: titleF, fontWeight: 800,
                letterSpacing: "0.02em", lineHeight: 1.2, whiteSpace: "nowrap",
              }}
            >
              {(titleLines.length ? titleLines : [[]]).map((ln, li) => (
                <div key={li} style={{ height: titleLH, display: "flex", alignItems: "baseline" }}>
                  {li === 0 && preCs.length > 0 && (
                    <span style={{ display: "inline-flex", marginRight: titleF * 0.3, fontFamily: GB_MONO, fontSize: titleF * 0.4, fontWeight: 700, letterSpacing: "0.12em", color: accL }}>
                      {preCs.map((c, i) => titleChar(c, `p${i}`, i * 0.5, false))}
                    </span>
                  )}
                  {ln.map((i) => titleChar(zhCs[i], `z${i}`, zhBase + (zhOrder.get(i) ?? 0), hl.has(i)))}
                </div>
              ))}
            </div>
          )}
          {/* EN 副题:逐字解码 */}
          {subFit.lines.length > 0 && (
            <div
              style={{
                position: "absolute", left: 48, top: subTop, fontFamily: GB_MONO, fontSize: 18, lineHeight: `${subLH}px`,
                letterSpacing: `${subLs.toFixed(2)}em`, color: bare ? "rgba(255,255,255,0.88)" : "rgba(255,255,255,0.55)", whiteSpace: "pre",
              }}
            >
              {(() => {
                let base = 0;
                return subFit.lines.map((ln, li) => {
                  const txt = subText(ln, base);
                  base += ln.length;
                  return <div key={li}>{txt}</div>;
                });
              })()}
            </div>
          )}
          {/* 分隔线 */}
          <div
            style={{
              position: "absolute", left: 48, top: ruleTop, width: Wp - 96, height: 1, background: "rgba(255,255,255,0.16)",
              transformOrigin: "0 50%", transform: `scaleX(${gbInOut(gbProg(ts, 0.9, 1.6)).toFixed(4)})`,
            }}
          />

          {/* 竖轨 */}
          {n > 1 && (
            <div
              style={{
                position: "absolute", left: 86, top: centerY[0], width: 2, height: railLen, borderRadius: 2,
                opacity: +railVis.toFixed(3),
              }}
            >
              <div
                style={{
                  position: "absolute", left: 0, top: 0, width: 2, height: +fillPx.toFixed(2), borderRadius: 2,
                  background: `linear-gradient(180deg, ${acc}, ${accD})`, boxShadow: `0 0 12px ${accA(0.9)}`,
                }}
              />
              <div
                style={{
                  position: "absolute", left: -3, top: +dotTop.toFixed(2), width: 8, height: 8, borderRadius: "50%",
                  background: accLL, boxShadow: `0 0 12px 3px ${accA(0.9)}`, opacity: fillPx > railLen * 0.02 ? 0.9 : 0,
                }}
              />
            </div>
          )}

          {/* 圆徽各行 */}
          {rows.map((r, k) => {
            const t0 = T0[k];
            const dt = D(t0);
            if (dt < 0) return null;
            const ex = gbIn(gbProg(t, itemsOut + ((n - 1 - k) * 0.06) / spd, itemsOut + ((n - 1 - k) * 0.06 + 0.3) / spd));
            const bs = gbSpring(dt, 10, 6.5);
            const isAct = k === active;
            let lvl = 1;
            if (!isAct) {
              const nxt = T0[k + 1] ?? 99;
              lvl = gbLerp(1, 0.35, gbOut(P(nxt, 0, 0.5)));
            }
            lvl = Math.max(lvl, summary);
            const breathe = 0.5 + 0.5 * Math.sin(dt * 2.6 + k);
            const pop = Math.exp(-dt * 2.2);
            const g = lvl * (0.55 + 0.25 * breathe) + pop * 0.9;
            const ripples = [0, 1].map((j) => {
              const rp = gbProg(dt, 0.05 + j * 0.18, 0.95 + j * 0.18);
              let sc = 1 + gbOut(rp) * 1.1;
              let op = rp > 0 && rp < 1 ? (1 - rp) * 0.8 : 0;
              if (j === 1 && doSum) {
                const rs = P(TS, 0.05 + k * 0.12, 0.8);
                if (rs > 0 && rs < 1) {
                  sc = 1 + gbOut(rs) * 0.9;
                  op = (1 - rs) * 0.6;
                }
              }
              return { sc, op };
            });
            const ip = gbInOut(gbProg(dt, 0.12, 0.8));
            const np = gbOut(gbProg(dt, 0.15, 0.5));
            const lp = gbSpring(dt - 0.2, 11, 8);
            const iconColor = lvl > 0.6 ? accL : `color-mix(in srgb, ${accL} 75%, transparent)`;
            const vec = hasVecIcon(r.b.icon);
            const nameBlockH = r.nameH + (r.noteH ? 6 + r.noteH : 0);
            const numText = r.b.label || String(k + 1).padStart(2, "0");
            return (
              <div
                key={k}
                data-fx-role="item"
                style={{
                  position: "absolute", left: 48, top: rowTop[k], width: Wp - 88, height: r.h,
                  opacity: +(1 - ex).toFixed(3), transform: `translateX(${(-30 * ex).toFixed(2)}px)`,
                }}
              >
                <div
                  data-fx-role="decoration"
                  style={{
                    position: "absolute", left: 0, top: 10, width: 76, height: 76,
                    transform: `scale(${(0.2 + 0.8 * bs).toFixed(4)}) rotate(${((1 - bs) * -40).toFixed(2)}deg)`,
                  }}
                >
                  {ripples.map((rp, j) => (
                    <div
                      key={j}
                      style={{
                        position: "absolute", left: 0, top: 0, width: 76, height: 76, boxSizing: "border-box",
                        borderRadius: "50%", border: `2px solid ${accL}`,
                        transform: `scale(${rp.sc.toFixed(4)})`, opacity: +rp.op.toFixed(3),
                      }}
                    />
                  ))}
                  {/* 外发光(呼吸 + 出现瞬间强闪) */}
                  <div
                    style={{
                      position: "absolute", inset: 0, borderRadius: "50%",
                      boxShadow: `0 0 ${(10 + 26 * g).toFixed(2)}px ${(2 + 6 * g).toFixed(2)}px ${accA(0.25 + 0.45 * Math.min(g, 1.2))}`,
                    }}
                  />
                  <div
                    style={{
                      position: "absolute", inset: 0, borderRadius: "50%", boxSizing: "border-box",
                      background: `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${acc} 30%, #1c1814), #120f0c 70%)`,
                      boxShadow: `inset 0 0 ${(8 + 10 * g).toFixed(2)}px ${accA(0.15 + 0.3 * lvl)}`,
                      border: `1.5px solid ${`color-mix(in srgb, ${accL} ${((0.35 + 0.6 * lvl) * 100).toFixed(1)}%, transparent)`}`,
                    }}
                  />
                  {/* 外圈虚线环:慢转,讲到这颗时明显 */}
                  <svg
                    viewBox="0 0 100 100" width={100} height={100}
                    style={{
                      position: "absolute", left: -12, top: -12, overflow: "visible",
                      transform: `rotate(${((ts * 24 + k * 40) % 360).toFixed(2)}deg) scale(${(0.85 + 0.15 * bs).toFixed(4)})`,
                      opacity: +(gbClamp(dt / 0.4) * (0.15 + 0.75 * lvl * (isAct || summary > 0 ? 1 : 0.5))).toFixed(3),
                    }}
                  >
                    <circle cx="50" cy="50" r="46" fill="none" stroke={acc} strokeWidth="1.2" strokeDasharray="3 7" strokeLinecap="round" />
                  </svg>
                  {/* 图标:逐笔描线 */}
                  <div
                    style={{
                      position: "absolute", left: 19, top: 19, width: 38, height: 38, color: iconColor,
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                  >
                    {vec ? (
                      gbIconStrokes(r.b.icon, 38, ip, 0.06)
                    ) : (
                      <span style={{ fontSize: 30, lineHeight: 1, opacity: +ip.toFixed(3), transform: `scale(${(0.6 + 0.4 * ip).toFixed(3)})` }}>
                        {r.b.icon}
                      </span>
                    )}
                  </div>
                </div>
                {/* 编号 + 短线 */}
                <div
                  style={{
                    position: "absolute", left: 104, top: 12, fontFamily: GB_MONO, fontSize: 15, letterSpacing: "0.28em",
                    color: acc, fontWeight: 700, whiteSpace: "nowrap", lineHeight: "18px",
                    opacity: +np.toFixed(3), transform: `translateY(${((1 - np) * 8).toFixed(2)}px)`,
                  }}
                >
                  {numText}
                  <em
                    style={{
                      fontStyle: "normal", display: "inline-block", height: 1, width: 28, background: accA(0.6),
                      verticalAlign: "middle", marginLeft: 10, transformOrigin: "0 50%",
                      transform: `scaleX(${gbOut(gbProg(dt, 0.3, 0.8)).toFixed(4)})`,
                    }}
                  />
                </div>
                {/* 名字 + 小注:遮罩里推上来 */}
                <div
                  data-fx-role="label"
                  style={{ position: "absolute", left: 100, top: 34, width: lblMax + 24, height: nameBlockH + 14, overflow: "hidden" }}
                >
                  <div
                    style={{
                      position: "absolute", left: 4, top: 2,
                      transform: `translateY(${((1 - lp) * (nameBlockH + 14)).toFixed(2)}px)`,
                    }}
                  >
                    {r.nf.lines.map((ln, li) => (
                      <div
                        key={li}
                        style={{
                          fontSize: r.nf.F, fontWeight: 700, letterSpacing: "0.03em", lineHeight: `${r.nLH}px`,
                          whiteSpace: "pre", color: `rgba(255,255,255,${gbLerp(0.72, 1, lvl).toFixed(3)})`,
                        }}
                      >
                        {ln.map((i) => r.nameCs[i]).join("")}
                      </div>
                    ))}
                    {r.noteH > 0 && (
                      <div style={{ marginTop: 6 }}>
                        {r.sf.lines.map((ln, li) => (
                          <div
                            key={li}
                            style={{
                              fontSize: r.sf.F, fontWeight: 500, letterSpacing: "0.02em", lineHeight: `${r.sLH}px`,
                              whiteSpace: "pre", color: `rgba(255,255,255,${(bare ? gbLerp(0.85, 0.92, lvl) : gbLerp(0.42, 0.62, lvl)).toFixed(3)})`,
                            }}
                          >
                            {ln.map((i) => r.subCs2[i]).join("")}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板时换成 GlowBadgesPlate(逐帧动画版);其余情况原卡原样 */
function GlowBadges(props: EffectProps<GlowBadgesParams>) {
  return useEmph() === "plate" ? <GlowBadgesPlate {...props} /> : <GlowBadgesClassic {...props} />;
}

export const glowBadgesDef: EffectDef<GlowBadgesParams> = {
  id: "glow-badges",
  vTier: "half",
  name: "GlowBadges",
  description: "发光圆徽 · 眉题+大标+发光圆图标逐个点亮",
  tags: ["光效发光", "逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    bg: "dark",
    kicker: "KICKER · 眉题写这",
    tPre: "PRE",
    tZh: "大标题写这里",
    tEn: "FAINT EN SUBTITLE",
    badges: "标签一,chat,圆徽的名字,小注写在下面|标签二,bolt,图标填矢量名,如 bolt 与 books|标签三,books,最多放四枚,按间隔逐个亮",
    badgesAt: 0.8,
    badgesOutAt: 0,
    badgeAlign: "auto",
    badgeX: 0,
    badgeY: 0,
    stepMs: 900,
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
        { label: "居中", value: "center" },
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
        { label: "顶部", value: "top" },
      ],
    },
    {
      key: "bg",
      label: "玻璃底板",
      type: "select",
      options: [
        { label: "黑玻璃", value: "dark" },
        { label: "白玻璃", value: "light" },
        { label: "无底板(字浮在画面上)", value: "none" },
      ],
    },
    { key: "kicker", label: "眉题(EN · 中文)", type: "text" },
    { key: "tPre", label: "大标 · EN 前缀", type: "text" },
    { key: "tZh", label: "大标 · 中文(| 换行)", type: "text" },
    { key: "tEn", label: "大标 · EN 后缀(淡)", type: "text" },
    { key: "badges", label: "圆徽(标签,图标,名字,小注 | 分隔)", type: "textarea", rows: 3 },
    { key: "badgesAt", label: "第一个圆徽出现秒数(卡点用)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "badgesOutAt", label: "圆徽退场秒数(0 = 不退,标题保留)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "stepMs", label: "圆徽逐个间隔(卡点用)", type: "range", min: 300, max: 4000, step: 100, unit: "ms" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: GlowBadges,
};

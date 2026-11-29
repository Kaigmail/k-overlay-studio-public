import { useId } from "react";
import type { ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useStageRatio } from "../../stage";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import { MediaImg } from "./MediaImg";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  REFLOW_CONTROL,
} from "./accent";

export interface IconSwarmParams {
  theme: "dark" | "light";
  /** 大标题(中文) */
  head: string;
  /** 标题后面的 EN 灰字(可空) */
  headEn: string;
  /** 一行一条:「文字 | 图标名或 /logos/x.svg」,最多 8 条;文字里 *词* 换强调色 */
  items: string;
  /** 第一条出现的时刻(秒,距卡片 start) */
  startAt: number;
  /** 逐条点亮间隔(ms,按 SRT 卡点) */
  stepMs: number;
  /** 排布:两侧分列(避开人物)/ 只在左列 */
  layout: "split" | "left";
  /** 底部结论行(可空) */
  foot: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

interface Item {
  text: string;
  icon: string;
}

function parseItems(raw: string): Item[] {
  return (raw ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 8)
    .map((l) => {
      const [text = "", icon = ""] = l.split("|").map((s) => s.trim());
      return { text, icon };
    });
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** 行内 *重点词* 上强调色 */
function mark(text: string) {
  return (text ?? "")
    .split(/(\*[^*]+\*)/)
    .filter(Boolean)
    .map((seg, i) =>
      seg.startsWith("*") && seg.endsWith("*") ? (
        <em data-fx-role="label" className="isw-kw" key={i}>
          {seg.slice(1, -1)}
        </em>
      ) : (
        <span key={i}>{seg}</span>
      ),
    );
}

function Chip({ it, p }: { it: Item; p: number }) {
  const isImg = it.icon.includes("/") || it.icon.includes(".");
  return (
    <div
      data-fx-role="item" className="isw-chip"
      style={{ opacity: p, transform: `translateY(${(1 - p) * 14}px)` }}
    >
      <span data-fx-role="icon" className="isw-ico">
        {isImg ? (
          <MediaImg src={it.icon} className="isw-img" />
        ) : hasVecIcon(it.icon) ? (
          <VecIcon name={it.icon} size={26} />
        ) : (
          <em>{it.icon}</em>
        )}
      </span>
      <b>{mark(it.text)}</b>
    </div>
  );
}

/**
 * 图标群:无底板的 icon + 词条,
 * 分列排在人物两侧逐条点亮,底部一行结论收口。
 * 每条一个语义精确的线稿图标 —— 一屏里元素形态不重样,又不压人脸。
 * 用途:并列列举"这些都行"、"这套逻辑适用于 A/B/C/D"。
 */
function IconSwarm(props: EffectProps<IconSwarmParams>) {
  // 醒目 · 垫底板:整张换成「动效包装清单」板,动法逐拍照搬隔离 Opus 的一次性作品(见 IconSwarmPlate)。
  // 关着时走下面的原版,DOM 一点不变
  return useEmph() === "plate" ? <IconSwarmPlate {...props} /> : <IconSwarmBare {...props} />;
}

function IconSwarmBare({ params, playToken }: EffectProps<IconSwarmParams>) {
  const elapsed = useCardElapsed(params as any, playToken);
  const { head, headEn, startAt, stepMs, layout, foot, accent } = params;
  const items = parseItems(params.items);
  const p = (i: number) => clamp01((elapsed - startAt - (i * stepMs) / 1000 + 0.3) / 0.45);
  const half = Math.ceil(items.length / 2);
  const cols =
    layout === "left" ? [items, []] : [items.slice(0, half), items.slice(half)];
  const footP = clamp01(
    (elapsed - startAt - ((items.length - 1) * stepMs) / 1000 - 0.4) / 0.5,
  );

  return (
    <div className="hud isw" data-layout={layout} style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}>
      {(head || headEn) && (
        <div className="isw-head" style={{ opacity: clamp01((elapsed - startAt + 0.4) / 0.5) }}>
          {head && <strong>{mark(head)}</strong>}
          {headEn && <i>{headEn}</i>}
        </div>
      )}
      <div className="isw-col isw-col--l">
        {cols[0].map((it, i) => (
          <Chip key={i} it={it} p={p(i)} />
        ))}
      </div>
      {cols[1].length > 0 && (
        <div className="isw-col isw-col--r">
          {cols[1].map((it, i) => (
            <Chip key={i} it={it} p={p(i + half)} />
          ))}
        </div>
      )}
      {foot && (
        <div data-fx-role="label" className="isw-foot" style={{ opacity: footP, transform: `translateY(${(1 - footP) * 12}px)` }}>
          <span className="isw-tick">✓</span>
          <b>{mark(foot)}</b>
        </div>
      )}
    </div>
  );
}

/* ════════ 醒目 · 垫底板:照隔离 Opus「动效包装清单」逐拍移植 ════════
   参考作品没有底板(黑字压浅窗帘);这里补一块深色底板(从左擦开 + 左侧强调竖条 + 右侧角标),字改浅色,
   其余动法照搬:眉标橙短横伸出 + 英文字距收拢去模糊;标题逐字弹簧下落去模糊;细横线画出;
   每条:图标旋转弹出 + 线条描边画出,文字逐字从左滑入,序号淡入,重点词下马克笔划底擦出;
   图标自己会动:文档的横线像字幕一样逐行点亮(卡点)、图表柱子弹起后呼吸 + 折线末端圆点跳、
   镜头光圈从闭合打开后「咔嚓」一下闪光;三个图标之间一条虚线随出场往下长。
   退场:最后 0.5 秒从下往上依次左移、模糊、淡出。所有画面都是 t 的纯函数。
   尺寸:参考像素(ref px)排版,外面乘 1/1.3 —— 卡片 scale=1.3、offset(240,90) 时与参考逐像素对齐。 */
const ISX_R = 1.3;
const ISX_ICON = 78; // 参考图标边长
const ISX_PAD_L = 40; // 板内左边距(参考内容 x=96,板左 56)
const ISX_PAD_R = 36;
const ISX_STRUCT = "#8fa4ff"; // 参考的钴蓝 #2a46d8 提亮,压在深板上看得清
const ISX_INK = "#f6f2ea";
const ISX_CN = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const ISX_MONO = '"SF Mono", Menlo, Consolas, monospace';
const ISX_SHADOW = "0 2px 10px rgba(0,0,0,.35)";

/* 工具函数:参考作品原样 */
const isxClamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const isxProg = (t: number, s: number, d: number) => isxClamp((t - s) / d);
const isxOut = (p: number) => 1 - Math.pow(1 - p, 3);
const isxOut5 = (p: number) => 1 - Math.pow(1 - p, 5);
const isxIn = (p: number) => p * p * p;
const isxInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const isxSpring = (t: number, k = 7, z = 0.42) => {
  if (t <= 0) return 0;
  const w = k * 2 * Math.PI * 0.16;
  return 1 - Math.exp(-z * w * t * 2.2) * Math.cos(w * Math.sqrt(1 - z * z) * t * 2.2);
};
const isxLerp = (a: number, b: number, p: number) => a + (b - a) * p;
const isxBlur = (b: number) => (b > 0.05 ? `blur(${b.toFixed(2)}px)` : "none");

/** 光圈叶片:内六边形半径 ri、转角 rot(参考原样) */
function isxAperture(ri: number, rot: number) {
  const R = 30;
  let d = "";
  const V = (k: number) => {
    const a = rot + (k * Math.PI) / 3;
    return [ri * Math.cos(a), ri * Math.sin(a)];
  };
  for (let k = 0; k < 6; k++) {
    const [x0, y0] = V(k);
    const [x1, y1] = V(k + 1);
    let dx = x1 - x0;
    let dy = y1 - y0;
    const L = Math.hypot(dx, dy) || 1;
    dx /= L;
    dy /= L;
    const b = x0 * dx + y0 * dy;
    const c = x0 * x0 + y0 * y0 - R * R;
    const s = -b + Math.sqrt(Math.max(0, b * b - c));
    d += `M${x0.toFixed(2)} ${y0.toFixed(2)} L${(x0 + dx * s).toFixed(2)} ${(y0 + dy * s).toFixed(2)} `;
  }
  return d;
}

/* ── 排版估算(ref px) ── */
type IsxCh = { ch: string; hot: boolean };
const isxGlyph = (ch: string, mono: boolean) =>
  /[⺀-￿]/.test(ch) ? 1 : mono ? 0.6 : /[A-Z0-9%]/.test(ch) ? 0.66 : ch === " " ? 0.3 : 0.56;
const isxW = (cs: IsxCh[], fs: number, ls: number, mono = false) =>
  cs.reduce((w, c) => w + (isxGlyph(c.ch, mono) + ls) * fs, 0);
const isxIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** *词* → 强调段 */
function isxChars(s: string): IsxCh[] {
  const out: IsxCh[] = [];
  let hot = false;
  for (const ch of Array.from((s ?? "").trim())) {
    if (ch === "*") hot = !hot;
    else out.push({ ch, hot });
  }
  return out;
}
/** 断成两行:最均衡处断;不拆英文单词、标点不放行首、尽量不拆强调段 */
function isxSplit2(cs: IsxCh[], ls: number, mono: boolean): [IsxCh[], IsxCh[]] | null {
  let best: { at: number; cost: number } | null = null;
  for (let i = 1; i < cs.length; i++) {
    if (isxIsWord(cs[i - 1].ch) && isxIsWord(cs[i].ch)) continue;
    if (/[，。、！？：；,.!?:;）)」』》·]/.test(cs[i].ch)) continue;
    const a = cs.slice(0, i);
    const b = cs.slice(cs[i].ch === " " ? i + 1 : i);
    const m = Math.max(isxW(a, 1, ls, mono), isxW(b, 1, ls, mono));
    // 优先断在虚词 / 标点 / 空格后面(「…的 | …」),少把一个词劈成两半
    const soft = /[的和与及、，,：:]/.test(cs[i - 1].ch) || cs[i].ch === " " || cs[i - 1].ch === " " ? 0.9 : 1;
    const cost = m * soft * (cs[i - 1].hot && cs[i].hot ? 1.25 : 1);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  if (!best) return null;
  const a = cs.slice(0, best.at);
  while (a.length && a[a.length - 1].ch === " ") a.pop();
  return [a, cs.slice(cs[best.at].ch === " " ? best.at + 1 : best.at)];
}
/** 先单行原字号(可微缩到 92%)→ 两行(从原字号往下缩)→ 下限字号 */
function isxFit(cs: IsxCh[], maxW: number, base: number, min: number, ls: number, mono = false) {
  if (!cs.length) return { fs: base, lines: [] as IsxCh[][] };
  if (isxW(cs, base, ls, mono) <= maxW) return { fs: base, lines: [cs] };
  for (let fs = base; fs > min && fs >= base * 0.92; fs--) if (isxW(cs, fs, ls, mono) <= maxW) return { fs, lines: [cs] };
  const two = isxSplit2(cs, ls, mono);
  if (!two) {
    for (let fs = base; fs >= min; fs--) if (isxW(cs, fs, ls, mono) <= maxW) return { fs, lines: [cs] };
    return { fs: min, lines: [cs] };
  }
  for (let fs = base; fs >= min; fs--)
    if (Math.max(isxW(two[0], fs, ls, mono), isxW(two[1], fs, ls, mono)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: two };
}
/** 马克笔划底:写了 *词* 就划它;没写就划开头的名词(参考:「字幕与卡点」划「字幕」两个字) */
function isxLabelChars(s: string): IsxCh[] {
  const cs = isxChars(s);
  if (cs.some((c) => c.hot) || !cs.length) return cs;
  let n = 0;
  if (isxIsWord(cs[0].ch)) while (n < cs.length && isxIsWord(cs[n].ch)) n++;
  else n = Math.min(2, cs.length);
  return cs.map((c, i) => ({ ...c, hot: i < n }));
}

type IsxRow = { item: Item; idx: number; y: number; h: number; fs: number; lines: IsxCh[][] };
type IsxPlate = {
  X: number; // 屏幕坐标:板左上
  Y: number;
  W: number; // ref px
  H: number;
  z: number; // 额外缩小(安全区实在放不下时)
  header: boolean;
  rows: IsxRow[];
  icon: number;
  textX: number;
  foot: { fs: number; lines: IsxCh[][]; y: number } | null;
  title: { fs: number; lines: IsxCh[][] } | null;
  kicker: { fs: number; lines: IsxCh[][] } | null;
  ruleY: number;
};

const isxIconKind = (icon: string) => {
  const n = icon.trim().toLowerCase();
  if (n === "doc") return "doc";
  if (n === "chart") return "chart";
  if (n === "aperture" || n === "camera" || n === "lens") return "lens";
  return "other";
};

function IconSwarmPlate({ params, playToken }: EffectProps<IconSwarmParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色板(连同板子的擦入),强调色竖条/角标/图标保留
  const { head, headEn, layout, foot, accent } = params;
  const t = useCardElapsed(params as unknown as { __t?: number; __start?: number }, playToken);
  const spd = usePlateSpeed(); // 动画速度:startAt / stepMs 的卡点秒数不动,每条词条的动作按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ext = params as unknown as { __start?: number; __end?: number; scale?: number; __scale?: number };
  const END = typeof ext.__end === "number" ? ext.__end - (ext.__start ?? 0) : Infinity;
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.orange;
  const items = parseItems(params.items);
  const n = items.length;

  // ── 时间线:参考 标题 0.4、词条 0.7/1.2/1.7;这里第一条 = startAt,间隔 = stepMs,标题提前 0.3 ──
  const startAt = Math.max(0, Number(params.startAt) || 0);
  const step = Math.max(0.05, (Number(params.stepMs) || 480) / 1000);
  const T0 = Math.max(0, startAt - 0.3);
  const itemT = (i: number) => startAt + i * step;
  const footT = itemT(Math.max(0, n - 1)) + 0.4;
  const OUT0 = END - 0.5 / spd;
  const hidden = t >= END;
  // 退场从下往上:结论行 → 词条(下到上)→ 标题;越多条每级间隔越短,保证 END 前收完
  const hasFoot = !!(foot ?? "").trim();
  const footOrder = 0;
  const itemOrder = (i: number) => (hasFoot ? 1 : 0) + (n - 1 - i);
  const headOrder = n + (hasFoot ? 1 : 0);
  const outStep = Math.min(0.06, 0.18 / Math.max(1, headOrder));
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => isxProg(t, a + o / spd, d / spd);
  const exitP = (order: number) =>
    hidden ? 1 : Number.isFinite(END) ? isxIn(isxProg(t, OUT0 + (order * outStep) / spd, 0.32 / spd)) : 0;

  // ── 屏幕几何:.isw 绕舞台中心 scale(s) 再平移 offset;板内 ref px 在屏幕上 = k 倍 ──
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const s = Math.max(0.2, (Number(ext.scale) || 1) * (Number(ext.__scale) || 1));
  const ox = Number(params.offsetX) || 0;
  const oy = Number(params.offsetY) || 0;
  const k = s / ISX_R;
  const toSX = (x: number) => SW / 2 + (x - SW / 2) * s + ox;
  const toSY = (y: number) => SH / 2 + (y - SH / 2) * s + oy;
  const fromSX = (X: number) => SW / 2 + (X - ox - SW / 2) / s;
  const fromSY = (Y: number) => SH / 2 + (Y - oy - SH / 2) / s;

  const headCs = isxChars(head ?? "");
  const kickCs = isxChars(headEn ?? "").map((c) => ({ ...c, hot: false }));
  const footCs = isxChars(foot ?? "");
  const split = layout === "split" && !vertical && n > 1;
  const half = Math.ceil(n / 2);
  const colItems = split ? [items.slice(0, half), items.slice(half)] : [items, []];

  /** 一块板在给定宽上限 / 高上限下排版;q = 词条区压缩系数 */
  const layoutPlate = (its: Item[], idx0: number, withHead: boolean, withFoot: boolean, Wmax: number, Hmax: number, alignTop?: number) => {
    let best: Omit<IsxPlate, "X" | "Y" | "z"> | null = null;
    for (let q = 1; q >= 0.6; q -= 0.04) {
      const CWmax = Wmax - ISX_PAD_L - ISX_PAD_R;
      const icon = Math.round(ISX_ICON * q);
      const textX = icon + 34 * q;
      let y = alignTop ?? 40;
      let title = null as IsxPlate["title"];
      let kicker = null as IsxPlate["kicker"];
      let ruleY = 0;
      const needs: number[] = [];
      let header = false;
      if (withHead && (headCs.length || kickCs.length)) {
        header = true;
        if (kickCs.length) {
          kicker = isxFit(kickCs, CWmax - 50, 19, 18, 0.34, true);
          if (kicker.lines.length > 1 || isxW(kickCs, kicker.fs, 0.34, true) > CWmax - 50)
            kicker = isxFit(kickCs, CWmax - 50, 19, 18, 0.12, true);
          needs.push(50 + Math.max(...kicker.lines.map((l) => isxW(l, kicker!.fs, kicker!.lines.length > 1 || kicker!.fs < 19 ? 0.12 : 0.34, true))));
        }
        const kExtra = kicker && kicker.lines.length > 1 ? kicker.fs * 1.3 : 0;
        if (headCs.length) {
          title = isxFit(headCs, CWmax, 52, 44, 0.02);
          needs.push(Math.max(...title.lines.map((l) => isxW(l, title!.fs, 0.02))));
          ruleY = 84 + kExtra + title.lines.length * title.fs * 1.1 + 21;
        } else ruleY = 70 + kExtra;
        y = ruleY + 118 * Math.max(0.5, q);
      }
      // 词条:同板统一字号
      const fits = its.map((it) => isxFit(isxLabelChars(it.text), CWmax - textX, Math.max(30, Math.round(46 * q)), 30, 0.03));
      const fsAll = Math.min(...fits.map((f) => f.fs), 46);
      const rows: IsxRow[] = its.map((it, i) => {
        const f = isxFit(isxLabelChars(it.text), CWmax - textX, fsAll, Math.min(fsAll, 30), 0.03);
        needs.push(textX + Math.max(0, ...f.lines.map((l) => isxW(l, f.fs, 0.03))));
        const h = Math.max(icon, icon / 3 + f.lines.length * f.fs * 1.1);
        const row = { item: it, idx: idx0 + i, y, h, fs: f.fs, lines: f.lines };
        y += h + 36 * q;
        return row;
      });
      let footL = null as IsxPlate["foot"];
      if (withFoot && footCs.length) {
        const f = isxFit(footCs, CWmax - 50, 36, 30, 0.02);
        y += 4;
        footL = { ...f, y };
        needs.push(50 + Math.max(...f.lines.map((l) => isxW(l, f.fs, 0.02))));
        y += Math.max(34, f.lines.length * f.fs * 1.15) + 36 * q;
      }
      const H = Math.round(y - 36 * q + 40);
      const W = Math.ceil(isxClamp(Math.max(0, ...needs) + ISX_PAD_L + ISX_PAD_R, Math.min(360, Wmax), Wmax));
      best = { W, H, header, rows, icon, textX, foot: footL, title, kicker, ruleY };
      if (H <= Hmax) break;
    }
    return best!;
  };

  const plates: IsxPlate[] = [];
  {
    // 左板:参考板左 x=56、顶 y=112(job 的 scale 1.3 / offset 240,90 下);换算回舞台坐标 = (80, 142)
    const X = isxClamp(toSX(80), 48, SW - 48 - 300 * k);
    const Y = Math.max(40, toSY(142));
    // 横版人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:用户拉大就真的变大,手动拖开板宽锁住不再越拖越窄;
    // 出画(离边 48)按真实 scale / offset 算。右侧角标外凸 10px,一起算进安全区
    const k1 = 1 / ISX_R;
    const X0 = isxClamp(80, 48, SW - 48 - 300 * k1);
    const avWAt = (Xp: number) => (vertical ? (SW - 48 - 12 * k - Xp) / k : Math.min((700 - 12 * k1 - X0) / k1, (SW - 48 - 12 * k - Xp) / k));
    // 锁住版式(默认):板宽、行距按没拖动时的位置算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽/多高重新排
    const reflow = !!params.reflowOnDrag;
    const XL = isxClamp(SW / 2 + (80 - SW / 2) * s, 48, SW - 48 - 300 * k); // 没拖动时的板左
    const YL = Math.max(40, SH / 2 + (142 - SH / 2) * s); // 没拖动时的板顶
    const avWR = avWAt(X);
    const avW = reflow ? avWR : avWAt(XL);
    const zW = isxClamp(avW / 360, 0.3, 1);
    const Wmax = avW / zW;
    // 竖版半让档:口播画面从 y700 往下,板子收在上半区;其他情况只管不出画
    const vHalf = vertical && (params as unknown as { vTier?: string }).vTier === "half";
    // 半让线同样只按默认大小、默认位置(scale=1、offsetY=0)算,拉大 / 拖开后只防出画
    const Y0 = Math.max(40, 142);
    const HmaxAt = (Yp: number) => (vHalf ? Math.min((684 - Y0) / k1, (SH - 40 - Yp) / k) : (SH - 40 - Yp) / k);
    const HmaxR = HmaxAt(Y);
    const Hmax = reflow ? HmaxR : HmaxAt(YL);
    const L = layoutPlate(colItems[0], 0, true, true, Wmax, Hmax / zW);
    const z = Math.min(zW, (Hmax / L.H) * 1, reflow ? 1 : Math.min(avWR / L.W, HmaxR / L.H));
    plates.push({ ...L, X, Y, z: Math.min(1, z) });
    if (colItems[1].length) {
      // 右板:贴右侧(脸线 x1220 以右、离右边 ≥48),词条和左板的第一条对齐
      const right = Math.min(SW - 48, toSX(SW - 80)) - 12 * k;
      const zl = plates[0].z;
      const Yr = Y + (L.rows[0]?.y ?? 40) * k * zl - 40 * k * zl;
      // 人脸线只按默认大小、默认位置算(同左板),拉大 / 拖开后只防出画
      const right0 = Math.min(SW - 48, SW - 80) - 12 * k1;
      const avRAt = (r: number) => Math.min((right0 - 1220) / k1, (r - 48) / k);
      const rightL = Math.min(SW - 48, SW / 2 + (SW - 80 - SW / 2) * s) - 12 * k; // 没拖动时的板右
      const YrL = YL + (L.rows[0]?.y ?? 40) * k * zl - 40 * k * zl;
      const avR = reflow ? avRAt(right) : avRAt(rightL);
      const zR = isxClamp(avR / 360, 0.3, 1);
      const R = layoutPlate(colItems[1], half, false, false, avR / zR, (SH - 40 - (reflow ? Yr : YrL)) / k / zR);
      const zr = Math.min(zR, (SH - 40 - Yr) / k / R.H, 1, reflow ? 1 : avRAt(right) / R.W);
      plates.push({ ...R, X: right - R.W * k * zr, Y: Yr, z: zr });
    }
  }

  // ── 画一块板 ──
  const renderPlate = (pl: IsxPlate, pi: number) => {
    const first = pl.rows[0];
    const pAnchor = pl.header ? T0 : itemT(first?.idx ?? 0);
    const pStart = Math.max(0, pAnchor - 0.35 / spd);
    const pOut = exitP(pl.header ? headOrder : itemOrder(first?.idx ?? 0));
    const pIn = isxOut5(isxProg(t, pStart, 0.55 / spd));
    const wipe = pIn * (1 - pOut);
    const railS = isxOut(isxProg(t, pStart, 0.4 / spd)) * (1 - pOut);
    const pc = isxOut(isxProg(t, pStart + 0.35 / spd, 0.4 / spd)) * (1 - pOut);
    const X0 = ISX_PAD_L;
    const I = pl.icon;
    const parts: ReactNode[] = [];

    // 眉标 + 标题 + 细横线
    if (pl.header) {
      const exT = exitP(headOrder);
      const outX = -50 * exT;
      const outO = 1 - exT;
      const outB = 10 * exT;
      const pb = isxOut5(P(T0, 0, 0.35));
      parts.push(
        <div key="kbar" style={{ position: "absolute", left: 0, top: 0, height: 4, width: 36 * pb, background: acc, borderRadius: 2, transform: `translate(${X0 + outX}px, 46px)`, opacity: (pb > 0 ? 1 : 0) * outO, filter: isxBlur(outB) }} />,
      );
      if (pl.kicker) {
        const kk = pl.kicker;
        const pk = isxOut(P(T0, 0.08, 0.6));
        const ls1 = kk.lines.length > 1 || kk.fs < 19 ? 0.12 : 0.34;
        parts.push(
          <div key="kick" data-fx-role="label" style={{ position: "absolute", left: 0, top: 0, fontFamily: ISX_MONO, fontSize: kk.fs, fontWeight: 600, color: ISX_STRUCT, whiteSpace: "nowrap", lineHeight: 1.3, letterSpacing: `${isxLerp(ls1 + 0.56, ls1, pk).toFixed(3)}em`, transform: `translate(${X0 + 50 + outX + (1 - pk) * -12}px, 35px)`, opacity: pk * outO, filter: isxBlur((1 - pk) * 6 + outB), marginTop: -4 }}>
            {kk.lines.map((l, li) => <div key={li}>{l.map((c) => c.ch).join("")}</div>)}
          </div>,
        );
      }
      const kExtra = pl.kicker && pl.kicker.lines.length > 1 ? pl.kicker.fs * 1.3 : 0;
      if (pl.title) {
        const tt = pl.title;
        let ci = 0;
        parts.push(
          <div key="title" data-fx-role="label" style={{ position: "absolute", left: 0, top: 0, fontFamily: ISX_CN, fontSize: tt.fs, fontWeight: 800, letterSpacing: "0.02em", lineHeight: 1.1, whiteSpace: "nowrap", color: ISX_INK, textShadow: ISX_SHADOW, transform: `translate(${X0 + outX}px, ${84 + kExtra}px)`, opacity: outO, filter: isxBlur(outB) }}>
            {tt.lines.map((l, li) => (
              <div key={li}>
                {l.map((c) => {
                  const so = 0.05 + ci++ * 0.032;
                  const sp = isxSpring((t - T0) * spd - so);
                  const p = P(T0, so, 0.28);
                  return (
                    <span key={ci} style={{ display: "inline-block", whiteSpace: "pre", color: c.hot ? acc : undefined, transform: `translate(0, ${((1 - sp) * 46).toFixed(2)}px) rotate(${((1 - sp) * 6).toFixed(2)}deg)`, opacity: +isxOut(p).toFixed(3), filter: isxBlur((1 - isxOut(P(T0, so, 0.4))) * 10) }}>
                      {c.ch}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>,
        );
      }
      const pr = isxInOut(P(T0, 0.25, 0.7));
      parts.push(
        <div key="rule" style={{ position: "absolute", left: 0, top: 0, height: 2, width: Math.min(540, pl.W - ISX_PAD_L - ISX_PAD_R) * pr, background: ISX_INK, transform: `translate(${X0 + outX * 1.2}px, ${pl.ruleY}px)`, opacity: (pr > 0 ? 0.6 : 0) * outO }} />,
      );
    }

    // 串起词条的虚线:随出场往下长
    if (pl.rows.length > 1) {
      const a = pl.rows[0];
      const b = pl.rows[pl.rows.length - 1];
      const spTop = a.y + I / 2 + 10;
      const spLen = Math.max(0, b.y - 10 - spTop);
      const t0 = itemT(a.idx) + 0.25;
      const spP = isxInOut(isxProg(t, t0, Math.max(0.3, itemT(b.idx) - itemT(a.idx) + 0.05)));
      const exS = exitP(0); // 参考:虚线最先收
      parts.push(
        <svg key="spine" width={4} height={spLen + 4} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transform: `translate(${X0 + I / 2 - 2 - 40 * exS}px, ${spTop}px)`, opacity: 0.55 * (1 - exS) }}>
          <line x1={2} y1={0} x2={2} y2={(spLen * spP).toFixed(2)} stroke={ISX_STRUCT} strokeWidth={2} strokeDasharray="2 8" strokeLinecap="round" />
        </svg>,
      );
    }

    // 词条
    pl.rows.forEach((row) => {
      const { item, idx } = row;
      const lt = (t - itemT(idx)) * spd; // 本条词条的动作时间(按 1 倍速计)
      const ex = exitP(itemOrder(idx));
      const live = Math.max(0, lt - 0.6);
      const kind = isxIconKind(item.icon);
      const sp = isxSpring(lt, 6.5, 0.38);
      const sc = lt <= 0 ? 0.001 : isxLerp(0.55, 1, sp);
      const dash = (p: number) => ({ pathLength: 1, strokeDasharray: "1 1", strokeDashoffset: (1 - isxClamp(p)).toFixed(4) });
      const sk = { fill: "none", stroke: ISX_STRUCT, strokeWidth: 3.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
      let glyph: ReactNode = null;
      if (kind === "doc") {
        const beatT = lt - 0.55;
        let beat: ReactNode = null;
        if (beatT > 0) {
          const st = Math.floor(beatT / 0.42) % 3;
          const ph = (beatT % 0.42) / 0.42;
          const w = (st === 2 ? 20 : 30) * isxOut5(isxClamp(ph * 3));
          beat = <rect x={-13} y={[-6, 4, 14][st] - 5} width={w.toFixed(2)} height={10} rx={3} style={{ fill: acc }} opacity={(0.85 * (1 - isxIn(isxClamp((ph - 0.6) / 0.4)))).toFixed(3)} />;
        }
        glyph = (
          <>
            <path d="M-20 -30 H9 L22 -17 V30 H-20 Z" {...sk} {...dash(isxOut(isxProg(lt, 0, 0.45)))} />
            <path d="M9 -30 V-17 H22" {...sk} {...dash(isxOut(isxProg(lt, 0.3, 0.2)))} />
            {beat}
            {[-6, 4, 14].map((y, j) => (
              <line key={j} x1={-11} y1={y} x2={j === 2 ? 3 : 13} y2={y} {...sk} {...dash(isxOut(isxProg(lt, 0.25 + j * 0.08, 0.25)))} />
            ))}
          </>
        );
      } else if (kind === "chart") {
        const dp = isxSpring(lt - 0.72, 7, 0.35);
        glyph = (
          <>
            <path d="M-26 -30 V26 H28" {...sk} {...dash(isxOut(isxProg(lt, 0, 0.35)))} />
            {[[-16, 14], [-3, 26], [10, 38]].map(([x, h0], j) => {
              const bp = isxSpring(lt - 0.18 - j * 0.07, 6, 0.4);
              const wob = 1 + 0.08 * Math.sin(live * 4.2 + j * 1.7) * isxClamp(live * 2);
              const h = Math.max(0, h0 * bp * wob);
              return <rect key={j} x={x - 4} y={(24 - h).toFixed(2)} width={8} height={h.toFixed(2)} rx={2} fill={ISX_STRUCT} opacity={lt > 0.18 + j * 0.07 ? 0.9 : 0} />;
            })}
            <path d="M-18 -2 L-4 -12 L8 -8 L24 -26" {...sk} strokeWidth={3} style={{ stroke: acc }} {...dash(isxInOut(isxProg(lt, 0.35, 0.4)))} />
            <circle cx={24} cy={-26} r={Math.max(0, 4.5 * dp + 0.8 * Math.sin(live * 6) * isxClamp(live * 3)).toFixed(2)} style={{ fill: acc }} />
          </>
        );
      } else if (kind === "lens") {
        const open = isxOut(isxProg(lt, 0.15, 0.5));
        const click = lt > 0.8 ? Math.exp(-(lt - 0.8) * 7) * Math.sin((lt - 0.8) * 18) : 0;
        const ri = isxClamp(isxLerp(2, 15, open) - 9 * Math.max(0, click), 1.5, 22);
        const rot = (1 - open) * -1.4 + 0.18 * Math.sin(live * 2.4) * isxClamp(live * 2);
        const fp = isxProg(lt, 0.8, 0.35);
        glyph = (
          <>
            <circle cx={0} cy={0} r={30} transform="rotate(-90)" {...sk} {...dash(isxOut(isxProg(lt, 0, 0.45)))} />
            <path d={isxAperture(ri, rot)} fill="none" stroke={ISX_STRUCT} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" opacity={isxOut(isxProg(lt, 0.12, 0.2)).toFixed(3)} />
            <circle cx={0} cy={0} r={(6 + 30 * isxOut(fp)).toFixed(2)} style={{ fill: acc }} opacity={(fp > 0 && fp < 1 ? 0.45 * (1 - fp) : 0).toFixed(3)} />
          </>
        );
      } else {
        // 参考没有的图标(其他图标名 / 图片):同样的弹出,描边画出改成圆形揭开,停留时轻摆 + 末端圆点跳(同图表的那一下)
        const dp = isxSpring(lt - 0.72, 7, 0.35);
        glyph = (
          <circle cx={24} cy={-24} r={Math.max(0, 4.5 * dp + 0.8 * Math.sin(live * 6) * isxClamp(live * 3)).toFixed(2)} style={{ fill: acc }} />
        );
      }
      const isImg = item.icon.includes("/") || item.icon.includes(".");
      const reveal = isxOut(isxProg(lt, 0, 0.45));
      const sway = 4 * Math.sin(live * 2.4) * isxClamp(live * 2);
      const pIdx = isxOut(isxProg(lt, 0.1, 0.35));
      const up = isxOut5(isxProg(lt, 0.32, 0.35));
      const LH = row.fs * 1.1;
      const labelTop = row.y + I / 3;
      let ci = 0;
      parts.push(
        <div key={`it${idx}`} data-fx-role="item" style={{ position: "absolute", left: 0, top: 0, transform: `translate(${-60 * ex}px, 0px)`, opacity: +(1 - ex).toFixed(3), filter: isxBlur(12 * ex) }}>
          <div data-fx-role="icon" style={{ position: "absolute", left: 0, top: 0, width: I, height: I, transform: `translate(${X0}px, ${row.y}px) scale(${sc.toFixed(4)}) rotate(${((1 - sp) * -14).toFixed(2)}deg)`, opacity: +isxOut(isxProg(lt, 0, 0.18)).toFixed(3) }}>
            <svg width={I} height={I} viewBox="-34 -34 68 68" style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
              <defs>
                <radialGradient id={`${uid}h${idx}`}>
                  <stop offset="0%" stopColor="#fffaf0" stopOpacity={0.14} />
                  <stop offset="100%" stopColor="#fffaf0" stopOpacity={0} />
                </radialGradient>
              </defs>
              <circle cx={0} cy={0} r={40} fill={`url(#${uid}h${idx})`} opacity={isxOut(isxProg(lt, 0, 0.3)).toFixed(3)} />
              {kind === "other" ? null : glyph}
            </svg>
            {kind === "other" && (
              <>
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: ISX_STRUCT, clipPath: `circle(${(reveal * 72).toFixed(2)}% at 50% 50%)`, transform: `rotate(${sway.toFixed(2)}deg)` }}>
                  {isImg ? (
                    <div style={{ width: 26, height: 26, transform: `scale(${((I * 0.66) / 26).toFixed(3)})` }}>
                      <MediaImg src={item.icon} className="isw-img" />
                    </div>
                  ) : hasVecIcon(item.icon) ? (
                    <VecIcon name={item.icon} size={Math.round(I * 0.78)} />
                  ) : (
                    <span style={{ fontSize: Math.round(I * 0.5), lineHeight: 1 }}>{item.icon}</span>
                  )}
                </div>
                <svg width={I} height={I} viewBox="-34 -34 68 68" style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
                  {glyph}
                </svg>
              </>
            )}
          </div>
          <div style={{ position: "absolute", left: 0, top: 0, fontFamily: ISX_MONO, fontSize: 18, fontWeight: 600, letterSpacing: "0.12em", color: ISX_STRUCT, lineHeight: 1, transform: `translate(${X0 + pl.textX + 2 + (1 - pIdx) * -10}px, ${row.y + 2 - 4}px)`, opacity: +(pIdx * 0.9).toFixed(3) }}>
            {String(idx + 1).padStart(2, "0")}
          </div>
          {/* 马克笔划底:压在字下面 */}
          {row.lines.map((l, li) => {
            const a = l.findIndex((c) => c.hot);
            if (a < 0) return null;
            let b = a;
            while (b < l.length && l[b].hot) b++;
            const x0 = isxW(l.slice(0, a), row.fs, 0.03);
            const w = isxW(l.slice(a, b), row.fs, 0.03) - row.fs * 0.03;
            return (
              <div key={`u${li}`} style={{ position: "absolute", left: 0, top: 0, height: Math.max(6, (row.fs * 10) / 46), width: (w * up).toFixed(2) + "px", background: acc, borderRadius: 2, transform: `translate(${X0 + pl.textX + 2 + x0}px, ${labelTop + li * LH + row.fs * 0.78 + (LH - row.fs) / 2}px)`, opacity: up > 0 ? 0.85 : 0 }} />
            );
          })}
          <div data-fx-role="label" style={{ position: "absolute", left: 0, top: 0, fontFamily: ISX_CN, fontSize: row.fs, fontWeight: 700, letterSpacing: "0.03em", lineHeight: `${LH}px`, whiteSpace: "nowrap", color: ISX_INK, textShadow: ISX_SHADOW, transform: `translate(${X0 + pl.textX}px, ${labelTop}px)` }}>
            {row.lines.map((l, li) => (
              <div key={li}>
                {l.map((c) => {
                  const st = 0.08 + ci++ * 0.035;
                  const csp = isxSpring(lt - st, 7, 0.45);
                  const p = isxProg(lt, st, 0.22);
                  return (
                    <span key={ci} style={{ display: "inline-block", whiteSpace: "pre", transform: `translate(${((1 - csp) * -26).toFixed(2)}px, ${((1 - csp) * 10).toFixed(2)}px)`, opacity: +isxOut(p).toFixed(3), filter: isxBlur((1 - isxOut(isxProg(lt, st, 0.32))) * 8) }}>
                      {c.ch}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </div>,
      );
    });

    // 底部结论行(参考没有;卡片有):对勾弹出 + 字逐字滑入,和词条同一套动法
    if (pl.foot) {
      const f = pl.foot;
      const lt = (t - footT) * spd;
      const ex = exitP(footOrder);
      const sp = isxSpring(lt, 6.5, 0.38);
      let ci = 0;
      parts.push(
        <div key="foot" data-fx-role="label" style={{ position: "absolute", left: 0, top: 0, transform: `translate(${-60 * ex}px, 0px)`, opacity: +(1 - ex).toFixed(3), filter: isxBlur(12 * ex) }}>
          <div style={{ position: "absolute", left: 0, top: 0, width: 34, height: 34, borderRadius: "50%", border: `2px solid ${acc}`, color: acc, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 900, fontFamily: ISX_CN, transform: `translate(${X0}px, ${f.y + (f.fs * 1.15 - 34) / 2}px) scale(${(lt <= 0 ? 0.001 : isxLerp(0.55, 1, sp)).toFixed(4)})`, opacity: +isxOut(isxProg(lt, 0, 0.18)).toFixed(3) }}>
            ✓
          </div>
          <div style={{ position: "absolute", left: 0, top: 0, fontFamily: ISX_CN, fontSize: f.fs, fontWeight: 700, letterSpacing: "0.02em", lineHeight: 1.15, whiteSpace: "nowrap", color: acc, textShadow: ISX_SHADOW, transform: `translate(${X0 + 50}px, ${f.y}px)` }}>
            {f.lines.map((l, li) => (
              <div key={li}>
                {l.map((c) => {
                  const st = 0.08 + ci++ * 0.035;
                  const csp = isxSpring(lt - st, 7, 0.45);
                  return (
                    <span key={ci} style={{ display: "inline-block", whiteSpace: "pre", color: c.hot ? ISX_INK : undefined, transform: `translate(${((1 - csp) * -26).toFixed(2)}px, ${((1 - csp) * 10).toFixed(2)}px)`, opacity: +isxOut(isxProg(lt, st, 0.22)).toFixed(3), filter: isxBlur((1 - isxOut(isxProg(lt, st, 0.32))) * 8) }}>
                      {c.ch}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </div>,
      );
    }

    return (
      <div
        key={pi}
        data-fx-role="group"
        style={{
          position: "absolute", left: fromSX(pl.X), top: fromSY(pl.Y), width: pl.W, height: pl.H,
          transformOrigin: "0 0", transform: `scale(${(pl.z / ISX_R).toFixed(5)})`,
          visibility: t < END ? "visible" : "hidden", filter: bare ? BARE_SHADOW : undefined,
          pointerEvents: "auto", // 根 .isw 整块点穿,板子本身要能被点中拖动
        }}
      >
        <div style={{ position: "absolute", inset: 0, transform: `translate(${(-46 * pOut).toFixed(2)}px, 0px)`, opacity: +(1 - pOut).toFixed(3) }}>
          <div
            style={{
              position: "absolute", inset: 0, borderRadius: 6, display: bare ? "none" : undefined,
              background: "linear-gradient(135deg, rgba(20,20,24,.86) 0%, rgba(26,24,22,.80) 60%, rgba(40,32,18,.78) 100%)",
              boxShadow: "0 24px 60px rgba(0,0,0,.28), inset 0 0 0 1px rgba(255,255,255,.07)",
              clipPath: `inset(0 ${(100 - wipe * 100).toFixed(2)}% 0 0 round 6px)`,
            }}
          />
          <div style={{ position: "absolute", left: 0, top: 0, width: 6, height: "100%", background: acc, borderRadius: "6px 0 0 6px", transformOrigin: "50% 0", transform: `scaleY(${railS.toFixed(4)})` }} />
          {[0, 1].map((b) => (
            <div
              key={b}
              style={{
                position: "absolute", right: -10, ...(b ? { bottom: -10 } : { top: -10 }), width: 16, height: 16,
                borderStyle: "solid", borderColor: acc, borderWidth: 0,
                ...(b ? { borderBottomWidth: 2, borderRightWidth: 2 } : { borderTopWidth: 2, borderRightWidth: 2 }),
                opacity: +(pc * 0.9).toFixed(3),
                transform: `translate(${((1 - pc) * -14).toFixed(2)}px, ${((1 - pc) * (b ? -14 : 14)).toFixed(2)}px)`,
              }}
            />
          ))}
        </div>
        {parts}
      </div>
    );
  };

  return (
    <div
      className="hud isw"
      data-layout={layout}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场由照搬的从下往上左移模糊淡出负责
      style={{ ["--hud-acc" as string]: acc, ...offsetVars(params), ...(Number.isFinite(END) ? { opacity: 1 } : null) }}
    >
      {plates.map(renderPlate)}
    </div>
  );
}

export const iconSwarmDef: EffectDef<IconSwarmParams> = {
  id: "icon-swarm",
  name: "IconSwarm",
  description: "图标群 · 无底板 icon 词条分列点亮",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    head: "",
    headEn: "",
    items: "",
    startAt: 0.3,
    stepMs: 420,
    layout: "split",
    foot: "",
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    { key: "head", label: "大标题(中文)", type: "text" },
    { key: "headEn", label: "标题 EN 灰字", type: "text" },
    { key: "items", label: "词条(一行一条:文字|图标名)", type: "textarea" },
    { key: "startAt", label: "起始时刻(s)", type: "range", min: 0, max: 12, step: 0.1, unit: "s" },
    { key: "stepMs", label: "逐条间隔", type: "range", min: 100, max: 1600, step: 20, unit: "ms" },
    {
      key: "layout",
      label: "排布",
      type: "select",
      options: [
        { label: "两侧分列(避开人物)", value: "split" },
        { label: "只在左列", value: "left" },
      ],
    },
    { key: "foot", label: "底部结论行", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: IconSwarm,
};

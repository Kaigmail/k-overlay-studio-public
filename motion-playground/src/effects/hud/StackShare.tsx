import type { CSSProperties, ReactNode } from "react";
import { useStageRatio } from "../../stage";
import type { EffectDef, EffectProps } from "../types";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useEnter } from "../useAnimation";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface StackShareParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  /** 顶部 EN 等宽 kicker */
  kicker: string;
  /** 标题,\n 分行,*星号包住*的段变强调色 */
  title: string;
  /** 分段:"占比 名称" 用 | 分隔,占比按总和归一化 */
  segs: string;
  /** 括号圈住前几段 */
  bracketN: number;
  bracketText: string;
  caption: string;
  /** 底部绿框批注,*星号*=绿色加粗 */
  note: string;
  /** 5 拍点亮秒数(距卡片开始,| 分隔):标题|条|括号|图例|批注 */
  times: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
}

const BEAT_FALLBACK = [0.3, 1.4, 3.2, 4.6, 6.2];

/**
 * 占比拆解(钱花哪了):一根堆叠条按占比分段依次铺开,
 * 括号圈出"大头"合计,图例点名各段,绿框批注给出下限/结论。
 */
function StackShareClassic({ params, playToken }: EffectProps<StackShareParams>) {
  const {
    position, kicker, title, segs, bracketN, bracketText,
    caption, note, times, accent,
  } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as any, playToken);

  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const on = (i: number) => elapsed >= (Number.isFinite(ts[i]) ? ts[i] : BEAT_FALLBACK[i]);

  const lines = title.split("\n").map((ln) =>
    ln.split("*").map((seg, i) => ({ seg, acc: i % 2 === 1 })),
  );

  const items = segs
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const sp = s.indexOf(" ");
      const pct = parseFloat(sp > 0 ? s.slice(0, sp) : s);
      return {
        pct: Number.isFinite(pct) ? pct : 0,
        label: sp > 0 ? s.slice(sp + 1).trim() : "",
      };
    });
  const total = items.reduce((a, b) => a + b.pct, 0) || 1;
  // 段色:强调色不透明度阶梯(95%→20%),换强调色/主题自动跟随
  const segAlpha = (i: number) =>
    Math.round(95 - (items.length <= 1 ? 0 : (i / (items.length - 1)) * 75));
  const segColor = (i: number) =>
    `color-mix(in srgb, var(--hud-acc) ${segAlpha(i)}%, transparent)`;
  const widths = items.map((it) => (it.pct / total) * 100);
  const bn = Math.max(0, Math.min(items.length, Math.round(bracketN)));
  const bracketW = widths.slice(0, bn).reduce((a, b) => a + b, 0);

  const noteSegs = note.split("*").map((seg, i) => ({ seg, acc: i % 2 === 1 }));

  return (
    <div
      className={`hud sst hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
      }}
    >
      <div className="sst-board">
        {kicker && (
          <div className="sst-kicker">
            <i />
            <span data-small-text="kicker">{kicker}</span>
          </div>
        )}
        <div data-fx-role="label" className={`sst-title ${on(0) ? "is-on" : ""}`}>
          {lines.map((lsegs, li) => (
            <div className="sst-title-line" key={li} style={{ transitionDelay: `${li * 160}ms` }}>
              {lsegs.map((s, si) =>
                s.acc ? <em key={si}>{s.seg}</em> : <span key={si}>{s.seg}</span>,
              )}
            </div>
          ))}
        </div>

        <div data-fx-role="group" className="sst-card">
          {bn > 0 && (
            <div className={`sst-bracket ${on(2) ? "is-on" : ""}`} style={{ width: `${bracketW}%` }}>
              <span className="sst-bracket-text">{bracketText}</span>
              <i className="sst-bracket-line" />
            </div>
          )}

          <div className={`sst-bar ${on(1) ? "is-on" : ""}`}>
            {items.map((it, i) => (
              <div
                data-fx-role="bar" className="sst-seg"
                key={i}
                style={{
                  width: `${widths[i]}%`,
                  background: segColor(i),
                  transitionDelay: `${i * 150}ms`,
                }}
              >
                {widths[i] >= 5 && (
                  <b
                    style={{
                      color: segAlpha(i) >= 60 ? "#fff" : "var(--hud-ink)",
                      transitionDelay: `${i * 150 + 340}ms`,
                    }}
                  >
                    {it.pct}%
                  </b>
                )}
              </div>
            ))}
          </div>

          <div className={`sst-legend ${on(3) ? "is-on" : ""}`}>
            {items.map((it, i) => (
              <span className="sst-key" key={i} style={{ transitionDelay: `${i * 110}ms` }}>
                <i style={{ background: segColor(i) }} />
                {it.label} {it.pct}%
              </span>
            ))}
          </div>
        </div>

        <div data-fx-role="label" className={`sst-caption ${on(3) ? "is-on" : ""}`} data-small-text="caption">{caption}</div>

        <div data-fx-role="label" className={`sst-note ${on(4) ? "is-on" : ""}`}>
          {noteSegs.map((s, si) =>
            s.acc ? <em key={si}>{s.seg}</em> : <span key={si}>{s.seg}</span>,
          )}
        </div>
      </div>
    </div>
  );
}

/* ===================== 醒目 · 垫底板:钱花哪了 =====================
 * 动法逐拍照搬隔离 Opus 的一次性作品(board.html 的 renderAt),改成 React 行内样式:
 * 深色底板从侧边滑入、强调色竖边从上往下长 → 眉题/标题逐行上浮,标题里 *强调* 在第 1 拍弹簧放大回落 +
 * 下划线擦出 + 慢呼吸辉光 → 第 2 拍占比条逐段从左长出、段内数字从 0 数上来(数字反向拉伸不变形),
 * 太窄的段在条下加小刻度标数;重点段落定后亮一圈光,最大的成本段里有一道光反复扫过(「反复读」)→
 * 第 3 拍括号从中间向两边描出,括号文字里的数字同步计数,被圈住的段闪亮一下 → 第 4 拍图例分隔线擦出、
 * 各行错开滑入 → 第 5 拍批注竖条/底色展开、逐字读入,强调数字读到时弹一下 → 最后 0.5s 自下而上分层收走。
 * 坐标系 = 参考作品底板内的像素(底板 636 宽);安全区放不下时整体按 k 等比缩,字号下限按缩放后实际像素算。 */
const SP_W = 636; // 底板宽
const SP_PL = 40; // 内容左边距
const SP_IW = 560; // 内容宽
const SP_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const SP_GRAYS = ["#5B6577", "#8E99AC", "#F4F2EE", "#C9CFD9", "#737E91", "#AEB6C4"];
const SP_LIGHT_INK = new Set(["#5B6577", "#737E91"]);

const spClamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const spProg = (t: number, s: number, d: number) => spClamp((t - s) / d);
const spOut = (p: number) => 1 - Math.pow(1 - p, 3);
const spOutQ = (p: number) => 1 - Math.pow(1 - p, 5);
const spInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
/** 阻尼弹簧 0→1(参考原式) */
const spSpring = (p: number, k = 14, z = 0.42) =>
  p <= 0 ? 0 : 1 - Math.exp(-z * k * p) * Math.cos(k * Math.sqrt(1 - z * z) * p);
const spLerp = (a: number, b: number, p: number) => a + (b - a) * p;
const f4 = (v: number) => v.toFixed(4);
/** 强调色按百分比透明(百分比是 JS 里算好的数字) */
const spAcc = (pct: number) => `color-mix(in srgb, var(--hud-acc) ${spClamp(pct, 0, 100).toFixed(1)}%, transparent)`;

/* 字宽估算 + 断行 */
const spEm = (c: string) =>
  (c.codePointAt(0) ?? 0) >= 0x2e80 ? 1 : /[A-Z]/.test(c) ? 0.68 : /[0-9]/.test(c) ? 0.6 : /[a-z]/.test(c) ? 0.55 : c === " " ? 0.3 : c === "%" ? 0.85 : 0.4;
const spW = (s: string, fs: number, ls = 0) => Array.from(s).reduce((w, c) => w + spEm(c) * fs + ls, 0);
/** c:0 普通 / 1 白色加粗 / 2 强调(整块,不拆) */
type SpTok = { s: string; c: number };
const SP_NO_HEAD = /^[，,、。.;；:：!！?？)）」』%]/;
const SP_BREAK_AFTER = /[，,、。;；:：!！?？]$/;
const spTokW = (tk: SpTok, fs: number, ls: number, bold: boolean) => spW(tk.s, fs, ls) * (bold || tk.c ? 1.04 : 1);
/** 贪心断行:超宽时优先断在最近 6 个字内的标点后(前一行至少占 6 成宽);否则断在当前字前,行首不放标点、不拆英文单词/数字 */
function spWrap(toks: SpTok[], maxW: number, fs: number, ls = 0, bold = false): SpTok[][] {
  const lines: SpTok[][] = [];
  let cur: SpTok[] = [];
  let w = 0;
  for (const tk of toks) {
    const tw = spTokW(tk, fs, ls, bold);
    if (cur.length && tk.s !== " " && w + tw > maxW) {
      let cut = cur.length;
      for (let i = cur.length - 1; i > Math.max(0, cur.length - 6); i--) {
        if (SP_BREAK_AFTER.test(cur[i - 1].s) && cur.slice(0, i).reduce((a, x) => a + spTokW(x, fs, ls, bold), 0) >= maxW * 0.6) {
          cut = i;
          break;
        }
      }
      if (cut === cur.length) {
        if (SP_NO_HEAD.test(tk.s) && cut > 1) cut--;
        const nextS = () => (cut < cur.length ? cur[cut].s : tk.s);
        while (cut > 1 && /[A-Za-z0-9.]$/.test(cur[cut - 1].s) && /^[A-Za-z0-9.%]/.test(nextS())) cut--;
        if (cut <= 1) cut = cur.length;
      }
      lines.push(cur.slice(0, cut));
      cur = cur.slice(cut);
      while (cur.length && cur[0].s === " ") cur.shift();
      w = cur.reduce((a, x) => a + spTokW(x, fs, ls, bold), 0);
    }
    if (!cur.length && tk.s === " ") continue;
    cur.push(tk);
    w += tw;
  }
  if (cur.length) lines.push(cur);
  return lines;
}
/** 先换行(最多 maxLines 行)再缩字号;缩到下限还放不下就按下限多行 */
function spFit(groups: SpTok[][], maxW: number, base: number, min: number, maxLines: number, ls = 0, bold = false) {
  const top = Math.max(base, min);
  for (let fs = top; fs >= min; fs -= 0.5) {
    const lines = groups.flatMap((g) => spWrap(g, maxW, fs, ls, bold));
    if (lines.length <= maxLines) return { fs, lines };
  }
  return { fs: min, lines: groups.flatMap((g) => spWrap(g, maxW, min, ls, bold)) };
}
const spChars = (s: string, c: number): SpTok[] => Array.from(s).map((ch) => ({ s: ch, c }));
/** *星号*解析:emph 段落成 c=emphC;短的整块(c=2)不拆 */
function spParse(s: string, emphC: (seg: string) => number, wholeMax: number): SpTok[] {
  const out: SpTok[] = [];
  s.split("*").forEach((seg, i) => {
    if (!seg) return;
    if (i % 2 === 0) out.push(...spChars(seg, 0));
    else {
      const c = emphC(seg);
      if (c === 2 && Array.from(seg).length <= wholeMax) out.push({ s: seg, c: 2 });
      else out.push(...spChars(seg, c));
    }
  });
  return out;
}
const spLineW = (ln: SpTok[], fs: number, ls = 0, bold = false) => ln.reduce((a, x) => a + spTokW(x, fs, ls, bold), 0);

/** 安全区里卡片最大宽度(同 RuleCard):左锚右缘 ≤ x700;右锚左缘 ≥ x1220;竖版左右各留 48。
 *  人脸线只按默认位置(offsetX=0)、默认大小(scale=1)算:手动拖开就锁住卡宽只平移,主动拉大就真的变大;
 *  只有防出画(离边 48)按真实 scale / offsetX 算。 */
function spMaxWidth(position: string, vertical: boolean, ox: number, s: number) {
  if (vertical) return spWidthWithin(1080, position, ox, s, 48);
  return Math.min(spWidthWithin(1920, position, 0, 1, 1220), spWidthWithin(1920, position, ox, s, 48));
}
/** 卡的远端边不越过离画面边 lim 的那条线时,允许的最大宽 */
function spWidthWithin(stageW: number, position: string, ox: number, s: number, lim: number) {
  if (position === "left") return (stageW - lim - 120 - ox) / s;
  if (position === "right") {
    // 右锚点新动效里从右边缩放:右缘固定 = stageW-120+ox,左缘 = 右缘 − W·s
    return (stageW - 120 + ox - lim) / s;
  }
  return (stageW - 96 - 2 * Math.abs(ox)) / s;
}

function StackSharePlate({ params, playToken }: EffectProps<StackShareParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板,强调色竖边/占比条/批注浅底是内容保留
  const { position, kicker, title, segs, bracketText, caption, note, times, accent } = params;
  const tRaw = useCardElapsed(params as any, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const P = params as unknown as { __start?: number; __end?: number; scale?: number; vTier?: string; centerOnStage?: boolean };
  const dur = typeof P.__end === "number" ? Math.max(0, P.__end - (P.__start ?? 0)) : Infinity;
  const t = Math.max(0, tRaw);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const tAt = (a: number) => a + (t - a) * spd; // 以卡点 a 为起点的加速时间(退场用真实 t)
  const OUT = dur - 0.5 / spd; // 参考:18.5 结束、18.0 起收
  const dirX = position === "left" ? -1 : 1; // 底板/行从哪一侧滑入(参考在右侧,左侧镜像)
  const cardScale = Number(P.scale) || 1;
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const maxW0 = spMaxWidth(position, vertical, ox, cardScale);
  // 竖版横向宽裕、纵向只有人像上方一截:把板子拉宽(标题/批注少折行、板子变矮),参考横版仍是 560
  const IW = vertical ? Math.round(spClamp(maxW0 - (SP_W - SP_IW), SP_IW, 820)) : SP_IW;
  const PW = IW + (SP_W - SP_IW);

  // ---- 5 拍:标题强调 | 条 | 括号 | 图例 | 批注 ----
  const ts = (times ?? "").split("|").map((s) => parseFloat(s.trim()));
  const beat = (i: number) => (Number.isFinite(ts[i]) ? Math.max(0, ts[i]) : BEAT_FALLBACK[i]);
  const [T0, B0, T2, T3, T4] = [0, 1, 2, 3, 4].map(beat);
  const H0 = Math.max(0, T0 - 0.3); // 眉题/标题在强调前 0.3s 先上(参考 0.0 → 0.3)

  // ---- 数据 ----
  const items = (segs ?? "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const sp = s.indexOf(" ");
      const raw = sp > 0 ? s.slice(0, sp) : s;
      // 数值前后贴着写的单位照原样显示(¥120 / 3h / 450千卡);没写单位 = 百分比
      const m = /^([^\d.-]*)(-?[\d,]*\.?\d+)(.*)$/.exec(raw);
      const num = m ? m[2].replace(/,/g, "") : raw;
      const pct = parseFloat(num);
      const dec = /\.(\d+)/.exec(num)?.[1].length ?? 0;
      const pre = m ? m[1] : "";
      const unit = m && (m[1] || m[3]) ? m[3] : "%";
      return { pct: Number.isFinite(pct) ? pct : 0, dec, pre, unit, label: sp > 0 ? s.slice(sp + 1).trim() : "" };
    });
  const n = items.length;
  const total = items.reduce((a, b) => a + b.pct, 0) || 1;
  const bn = Math.max(0, Math.min(n, Math.round(params.bracketN)));
  const pctText = (i: number, v = items[i].pct) => `${items[i].pre}${v.toFixed(items[i].dec)}${items[i].unit}`;
  // 重点段(参考里「真正拿到手的」那段用强调色):名称出现在标题里 → 数字出现在标题强调里 → 括号外第一段
  const titlePlain = (title ?? "").replace(/\*/g, "");
  let key = items.findIndex((it) => it.label && titlePlain.includes(it.label));
  if (key < 0) {
    const accs = ((title ?? "").match(/\*[^*]*\*/g) ?? []).join(" ");
    key = items.findIndex((it) => accs.includes(String(it.pct)));
  }
  if (key < 0) key = bn < n ? bn : 0;
  let gj = 0;
  const grays = items.map((_, i) => (i === key ? "" : SP_GRAYS[gj++ % SP_GRAYS.length]));
  const segBg = (i: number) => (i === key ? "var(--hud-acc)" : grays[i]);
  const segInk = (i: number) => (i === key ? "#0D1512" : SP_LIGHT_INK.has(grays[i]) ? "#F4F2EE" : "#12151B");
  // 最大的非重点段:「反复读」扫光放在这里(参考是 58.8% 那段)
  let scanSeg = -1;
  items.forEach((it, i) => {
    if (i !== key && (scanSeg < 0 || it.pct > items[scanSeg].pct)) scanSeg = i;
  });

  const segX: number[] = [];
  const segWd = items.map((it) => (IW * it.pct) / total);
  segWd.reduce((x, w, i) => ((segX[i] = x), x + w), 0);
  const bw = segWd.slice(0, bn).reduce((a, b) => a + b, 0);

  // 括号文字:最后一个数字拿出来计数(参考「合计 83.8%」从 0 数上来)
  const brRaw = (bracketText ?? "").trim();
  const brNums = [...brRaw.matchAll(/\d+(?:\.\d+)?%?/g)];
  const brM = brNums[brNums.length - 1];
  const brTok: SpTok[] = brM
    ? [...spChars(brRaw.slice(0, brM.index), 0), { s: brM[0], c: 2 }, ...spChars(brRaw.slice((brM.index ?? 0) + brM[0].length), 0)]
    : spChars(brRaw, 0);
  const brVal = brM ? parseFloat(brM[0]) : 0;
  const brDec = brM ? (/\.(\d+)/.exec(brM[0])?.[1].length ?? 0) : 0;
  const brSuffix = brM && brM[0].endsWith("%") ? "%" : "";

  const kick = (kicker ?? "").trim();
  const dot = kick.indexOf("·");
  const kickHead = dot > 0 ? kick.slice(0, dot).trim() : "";
  const kickRest = dot > 0 ? kick.slice(dot + 1).trim() : kick;
  const kickStr = kickHead ? `${kickHead} · ${kickRest}` : kickRest;

  const titleGroups = (title ?? "").split("\n").map((ln) => spParse(ln, () => 2, 8));
  const noteTok = spParse((note ?? "").trim(), (seg) => (/\d/.test(seg) && Array.from(seg).length <= 8 ? 2 : 1), 8);
  const cap = (caption ?? "").trim();

  // ---- 版面(底板内坐标),k = 整体缩放 ----
  const kW = Math.min(1, maxW0 / PW);
  const vHalf = vertical && (P.vTier ?? "still") === "half";
  // 纵向不出画:竖版半让只用人像上方 0–700 的特效区(卡从 y96 挂下来,缩放原点在中心)。
  // 半让线也只按默认大小、默认位置算(拉大/拖开是用户自己选的),另按真实大小和位置防底边出画
  const maxH = vHalf
    ? Math.min(700 - 12 - 96, (2 * (1920 - 48 - 96 - oy)) / (1 + cardScale))
    : (2 * ((vertical ? 960 : 540) - 40 - Math.abs(oy))) / cardScale;

  const lay = (k: number) => {
    const kk = k * cardScale; // 屏幕上实际像素 = 版面像素 × kk
    const fmin = (base: number, min: number) => Math.max(base, min / kk);
    // 眉题
    const EF = fmin(20, 18);
    let kls = 4;
    let kEF = EF;
    while (kickStr && spW(kickStr, kEF, kls) > IW && kls > 0) kls -= 1;
    while (kickStr && spW(kickStr, kEF, kls) > IW && kEF > 18 / kk) kEF -= 0.5;
    const kickLines = kickStr ? Math.max(1, Math.ceil(spW(kickStr, kEF, kls) / IW)) : 0;
    const titleTop = kickStr ? 40 + kEF * 2 + (kickLines - 1) * kEF * 1.4 : 40;
    // 标题:每行原样,放不下先拆两行再缩,下限 44
    const tf = spFit(titleGroups, IW, 54, 44 / kk, Math.max(2, titleGroups.length), 1, true);
    const TLH = (tf.fs * 66) / 54;
    const titleBot = titleTop + tf.lines.length * TLH;
    // 括号
    const BF = fmin(21, 18);
    const br = bn > 0 && brRaw ? spFit([brTok], IW, BF, 18 / kk, 2) : { fs: BF, lines: [] as SpTok[][] };
    const brTop = titleBot + 32;
    const brSvgTop = brTop + br.lines.length * br.fs * 1.4 + 9;
    const barTop = bn > 0 ? brSvgTop + 48 : titleBot + 50;
    // 条
    const NF = fmin(21, 18);
    const BH = Math.max(56, NF * 2.6);
    const inside = items.map((_, i) => segWd[i] >= spW(pctText(i), NF) * 1.04 + 20);
    const LF = fmin(19, 18);
    const below: { i: number; x: number; left: number; row: number }[] = [];
    const rowRight: number[] = [];
    items.forEach((_, i) => {
      if (inside[i]) return;
      const x = segX[i] + segWd[i] / 2;
      const lw = spW(pctText(i), LF) * 1.04;
      const left = spClamp(x - lw / 2, 0, IW - lw);
      let row = 0;
      while (rowRight[row] !== undefined && left < rowRight[row] + 8) row++;
      rowRight[row] = left + lw;
      below.push({ i, x, left, row });
    });
    const barBot = barTop + BH;
    const legRuleTop = rowRight.length ? barBot + 10 + rowRight.length * LF * 1.35 + 24 : barBot + 36;
    // 图例:统一字号,名称放不下先两行再缩;竖版板子拉宽后排两列(纵向省一半高度)
    const lcols = IW >= 760 && n >= 3 ? 2 : 1;
    const colW = lcols === 2 ? (IW - 40) / 2 : IW;
    const perCol = Math.ceil(n / lcols);
    const GF = fmin(23, 18);
    let gfs = GF;
    let names: SpTok[][][] = [];
    for (gfs = GF; gfs >= 18 / kk; gfs -= 0.5) {
      names = items.map((it, i) => spWrap(spChars(it.label, 0), colW - 34 - spW(pctText(i), gfs) * 1.04 - 16, gfs));
      if (names.every((l) => l.length <= 2)) break;
    }
    gfs = Math.max(gfs, 18 / kk);
    const rowLH = Math.max(44, gfs * 1.9);
    const rowTops: number[] = [];
    const rowHs: number[] = [];
    const rowXs: number[] = [];
    const colY = [legRuleTop + 16, legRuleTop + 16];
    names.forEach((l, i) => {
      const c = Math.floor(i / perCol);
      const h = l.length <= 1 ? rowLH : rowLH + (l.length - 1) * gfs * 1.35;
      rowTops.push(colY[c]);
      rowHs.push(h);
      rowXs.push(c * (colW + 40));
      colY[c] += h + 2;
    });
    const legEnd = n ? Math.max(...colY) - 2 : legRuleTop;
    // 条下说明(参考作品没有,卡片有:图例下一行小字)
    const CF = fmin(19, 18);
    const capFit = cap ? spFit([spChars(cap, 0)], IW, CF, 18 / kk, 2) : { fs: CF, lines: [] as SpTok[][] };
    const capTop = legEnd + 14;
    const capBot = cap ? capTop + capFit.lines.length * capFit.fs * 1.45 : legEnd;
    // 批注
    const NoteF = fmin(23, 18);
    const nf = noteTok.length ? spFit([noteTok], IW - 40, NoteF, 18 / kk, 2) : { fs: NoteF, lines: [] as SpTok[][] };
    const NLH = (nf.fs * 38) / 23;
    const noteTop = capBot + 24;
    const noteH = nf.lines.length ? 28 + nf.lines.length * NLH : 0;
    const H = noteH ? noteTop + noteH + 28 : capBot + 32;
    return { kEF, kls, titleTop, tf, TLH, br, brTop, brSvgTop, barTop, BH, NF, inside, LF, below, legRuleTop, gfs, names, rowLH, rowTops, rowHs, rowXs, colW, CF, capFit, capTop, nf, NLH, noteTop, noteH, H };
  };
  // 找放得下的最大 k(字号下限随 k 变,H·k 不单调,从大往小扫):H·k ≤ maxH;都放不下就取最矮的那档
  let k = kW;
  let L = lay(k);
  if (L.H * k > maxH) {
    let best = { k, L, h: L.H * k };
    for (let kk = kW - 0.01; kk >= 0.3; kk -= 0.01) {
      const l = lay(kk);
      if (l.H * kk <= maxH) {
        best = { k: kk, L: l, h: 0 };
        break;
      }
      if (l.H * kk < best.h) best = { k: kk, L: l, h: l.H * kk };
    }
    k = best.k;
    L = best.L;
  }

  // ---- 退场:自下而上分层(参考 exitP:组 i/8,越靠下越先走) ----
  const exitP = (i: number) => (Number.isFinite(dur) ? spInOut(spProg(t, OUT + ((7 - i) * 0.035) / spd, 0.3 / spd)) : 0);
  const fade = (s: number, d: number, dy: number, dx: number, e: number, a = s): CSSProperties => {
    const p = spOut(spProg(tAt(a), s, d));
    return { opacity: f4(p * (1 - e)), transform: `translate(${((1 - p) * dx).toFixed(2)}px,${((1 - p) * dy - e * 18).toFixed(2)}px)` };
  };
  const abs = (s: CSSProperties): CSSProperties => ({ position: "absolute", ...s });

  // 底板
  const pp = spOutQ(spProg(tAt(0), 0, 0.55));
  const pe = Number.isFinite(dur) ? spInOut(spProg(t, OUT + 0.12 / spd, 0.38 / spd)) : 0;
  const plateX = dirX * ((1 - pp) * 60 + pe * 30);
  const eg = spOutQ(spProg(tAt(0), 0.08, 0.6));

  // 标题强调:T0 弹簧放大回落 + 下划线 + 呼吸辉光
  const sp = spSpring(spProg(tAt(T0), T0, 1.2), 16, 0.38);
  const hlSc = tAt(T0) < T0 ? 1 : spLerp(1.45, 1, sp);
  const breathe = tAt(T0) > T0 + 1.1 ? 0.5 + 0.5 * Math.sin((tAt(T0) - T0 - 1.1) * 2.2) : 0;
  const hlGlow = tAt(T0) < T0 ? "none" : `0 0 ${(10 + 14 * breathe).toFixed(1)}px ${spAcc((0.25 + 0.2 * breathe) * 100)}`;
  const ul = spOut(spProg(tAt(T0), T0 + 0.12, 0.45));

  // 条
  const ex = exitP(3);
  const kp = spOut(spProg(tAt(B0), B0 + 1.0, 0.5));
  const flash = tAt(T2) > T2 + 0.3 ? Math.exp(-(tAt(T2) - T2 - 0.3) * 2.2) * spProg(tAt(T2), T2 + 0.3, 0.05) : 0;
  const t3 = spOut(spProg(tAt(B0), B0 + 0.75, 0.4));

  // 括号
  const bp = spInOut(spProg(tAt(T2), T2, 0.7));
  const bex = exitP(4);
  const bnP = spOut(spProg(tAt(T2), T2 + 0.25, 0.8));
  const bx0 = 1;
  const bx1 = Math.max(bx0 + 4, bw - 1);
  const bmid = (bx0 + bx1) / 2;
  const by = 22;
  const bdrop = 40;
  const r = Math.min(8, (bx1 - bx0) / 4);
  const brL = `M${bmid} ${by - 8} L${bmid - r} ${by} L${bx0 + r} ${by} Q${bx0} ${by} ${bx0} ${by + r} L${bx0} ${bdrop}`;
  const brR = `M${bmid} ${by - 8} L${bmid + r} ${by} L${bx1 - r} ${by} Q${bx1} ${by} ${bx1} ${by + r} L${bx1} ${bdrop}`;
  const brBlockW = Math.max(0, ...L.br.lines.map((ln) => spLineW(ln, L.br.fs)));
  const brLeft = spClamp(bmid - brBlockW / 2, 0, Math.max(0, IW - brBlockW));

  // 图例
  const lex = exitP(5);
  const lr = spOut(spProg(tAt(T3), T3, 0.6));

  // 批注
  const nex = exitP(7);
  const nb = spOutQ(spProg(tAt(T4), T4, 0.45));
  const nbg = spOutQ(spProg(tAt(T4), T4 + 0.08, 0.55));
  const cs = T4 + 0.12;
  const per = 0.022;

  if (t >= dur) {
    return <div className={`hud sstp hud-anchor hud-anchor--${position}`} style={{ ...offsetVars(params), opacity: 1 }} />;
  }

  // 标题行:强调块包成 inline-block 弹一下
  const renderLine = (ln: SpTok[], fs: number) => {
    const runs: { c: number; s: string }[] = [];
    ln.forEach((tk) => {
      const last = runs[runs.length - 1];
      if (last && last.c === tk.c) last.s += tk.s;
      else runs.push({ c: tk.c, s: tk.s });
    });
    return runs.map((ru, i) =>
      ru.c === 2 ? (
        <span
          key={i}
          style={{ display: "inline-block", position: "relative", color: "var(--hud-acc)", transformOrigin: "30% 70%", transform: `scale(${f4(hlSc)})`, textShadow: hlGlow }}
        >
          {ru.s}
          <span
            style={{ position: "absolute", left: 2, right: 2, bottom: (4 * fs) / 54, height: (8 * fs) / 54, borderRadius: 4, background: "var(--hud-acc)", opacity: 0.28, transformOrigin: "left center", transform: `scaleX(${f4(ul)})` }}
          />
        </span>
      ) : (
        <span key={i}>{ru.s}</span>
      ),
    );
  };

  // 批注逐字读入
  let ci = 0;
  const noteLines: ReactNode[] = L.nf.lines.map((ln, li) => (
    <div key={li} style={{ height: L.NLH, lineHeight: `${L.NLH}px`, whiteSpace: "nowrap" }}>
      {ln.map((tk, ti) => {
        const idx = ci++;
        const p = spOut(spProg(tAt(T4), cs + idx * per, 0.28));
        const op = f4(p * (1 - nex));
        const txt = tk.s === " " ? " " : tk.s;
        if (tk.c === 2) {
          // 强调数字:读到它时自己弹一下(参考 14%)
          const h = cs + idx * per;
          const s14 = spSpring(spProg(tAt(T4), h, 1.1), 16, 0.38);
          const g14 = tAt(T4) > h ? 0.5 + 0.5 * Math.sin((tAt(T4) - h) * 2.2) : 0;
          return (
            <span
              key={ti}
              style={{ display: "inline-block", color: "var(--hud-acc)", fontWeight: 800, opacity: op, transformOrigin: "30% 70%", transform: `scale(${f4(tAt(T4) < h ? 1 : spLerp(1.5, 1, s14))})`, textShadow: tAt(T4) < h ? "none" : `0 0 ${(8 + 10 * g14).toFixed(1)}px ${spAcc((0.2 + 0.2 * g14) * 100)}` }}
            >
              {txt}
            </span>
          );
        }
        return (
          <span
            key={ti}
            style={{ display: "inline-block", opacity: op, transform: `translateY(${((1 - p) * 10).toFixed(2)}px)`, ...(tk.c === 1 ? { color: "#fff", fontWeight: 800 } : null) }}
          >
            {txt}
          </span>
        );
      })}
    </div>
  ));

  const W = PW * k;
  return (
    <div
      className={`hud sstp hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出,退场由照搬的分层收走负责
      // 右锚点从右边缘放大(右缘固定往左长);换卡居中时交给 CSS 的中心缩放
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...(position === "right" && P.centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}
    >
      <div data-fx-role="group" style={{ position: "relative", width: W, height: L.H * k, flex: "none" }}>
        <div
          style={{ position: "absolute", left: 0, top: 0, width: PW, height: L.H, transformOrigin: "0 0", transform: `scale(${f4(k)})`, fontFamily: SP_FONT, color: "#F4F2EE", WebkitFontSmoothing: "antialiased", textAlign: "left", filter: bare ? BARE_SHADOW : undefined }}
        >
          {/* 底板 + 强调色竖边 */}
          <div
            style={abs({ left: 0, top: 0, width: PW, height: L.H, borderRadius: 22, background: bare ? undefined : "linear-gradient(160deg, rgba(22,24,30,0.90), rgba(12,13,17,0.88))", boxShadow: bare ? undefined : "0 30px 80px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.07)", opacity: f4(pp * (1 - pe)), transform: `translateX(${plateX.toFixed(2)}px)` })}
          />
          <div
            style={abs({ left: 0, top: 0, width: 3, height: L.H, borderRadius: 2, background: "var(--hud-acc)", opacity: f4(1 - pe), transformOrigin: "center top", transform: `translateX(${plateX.toFixed(2)}px) scaleY(${f4(eg)})` })}
          />

          <div style={abs({ left: SP_PL, top: 0, width: IW, height: L.H })}>
            {/* 眉题 */}
            {kickStr && (
              <div
                data-small-text="kicker"
                style={abs({ left: 0, top: 40, width: IW, fontSize: L.kEF, lineHeight: 1.4, letterSpacing: L.kls, fontWeight: 600, color: bare ? "rgba(244,242,238,0.88)" : "rgba(244,242,238,0.62)", ...fade(H0, 0.45, 0, 24 * dirX, exitP(0), T0) })}
              >
                {kickHead && <b style={{ color: "var(--hud-acc)", fontWeight: 700 }}>{kickHead}</b>}
                {kickHead ? ` · ${kickRest}` : kickRest}
              </div>
            )}

            {/* 标题 */}
            {L.tf.lines.map((ln, li) => (
              <div
                key={li}
                data-fx-role="label"
                style={abs({ left: 0, top: L.titleTop + li * L.TLH, fontSize: L.tf.fs, lineHeight: `${L.TLH}px`, fontWeight: 800, whiteSpace: "nowrap", letterSpacing: 1, ...fade(H0 + 0.08 * (li + 1), 0.5, 26, 0, exitP(Math.min(2, li + 1)), T0) })}
              >
                {renderLine(ln, L.tf.fs)}
              </div>
            ))}

            {/* 括号:从中间向两边描出 */}
            {bn > 0 && (
              <>
                {L.br.lines.length > 0 && (
                  <div
                    style={abs({ left: brLeft, top: L.brTop, width: brBlockW + 4, fontSize: L.br.fs, lineHeight: 1.4, fontWeight: 600, whiteSpace: "nowrap", textAlign: L.br.lines.length > 1 ? "center" : "left", color: "rgba(244,242,238,0.9)", ...fade(T2 + 0.25, 0.5, 12, 0, bex, T2) })}
                  >
                    {L.br.lines.map((ln, li) => (
                      <div key={li}>
                        {ln.map((tk, ti) =>
                          tk.c === 2 ? (
                            <b key={ti} style={{ color: "#fff", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                              {(brVal * bnP).toFixed(brDec) + brSuffix}
                            </b>
                          ) : (
                            <span key={ti}>{tk.s}</span>
                          ),
                        )}
                      </div>
                    ))}
                  </div>
                )}
                <svg width={IW} height={44} viewBox={`0 0 ${IW} 44`} style={abs({ left: 0, top: L.brSvgTop, overflow: "visible" })} aria-hidden>
                  {[brL, brR].map((d, i) => (
                    <path
                      key={i}
                      d={d}
                      pathLength={1}
                      fill="none"
                      stroke="rgba(244,242,238,0.75)"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="1 1"
                      strokeDashoffset={f4(1 - bp)}
                      opacity={f4((bp > 0 ? 1 : 0) * (1 - bex))}
                    />
                  ))}
                </svg>
              </>
            )}

            {/* 占比条:逐段长出,数字从 0 数上来 */}
            <div data-fx-role="group" style={abs({ left: 0, top: L.barTop, width: IW, height: L.BH, opacity: f4(1 - ex), transform: `translateY(${(-ex * 18).toFixed(2)}px)` })}>
              {items.map((it, i) => {
                const st = B0 + i * 0.2;
                const g = spOutQ(spProg(tAt(B0), st, 0.6));
                const np = spOut(spProg(tAt(B0), st + 0.15, 0.7));
                const rad = n === 1 ? "8px" : i === 0 ? "8px 0 0 8px" : i === n - 1 ? "0 8px 8px 0" : "0";
                const shadow = i === key ? `0 0 ${(18 * kp).toFixed(1)}px ${spAcc(45 * kp)}` : undefined;
                const cyc = ((tAt(B0) - B0 - 1.2) % 1.9) / 1.9;
                return (
                  <div
                    key={i}
                    data-fx-role="bar"
                    style={abs({ top: 0, left: segX[i], width: segWd[i], height: L.BH, overflow: "hidden", background: segBg(i), borderRadius: rad, transformOrigin: "left center", transform: `scaleX(${f4(g)})`, opacity: g > 0 ? 1 : 0, boxShadow: shadow, filter: i < bn ? `brightness(${(1 + 0.35 * flash).toFixed(3)})` : undefined })}
                  >
                    {i === scanSeg && tAt(B0) > B0 + 1.2 && (
                      <div
                        style={abs({ top: 0, height: L.BH, width: 90, left: -90 + cyc * (segWd[i] + 90), background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.22), rgba(255,255,255,0))" })}
                      />
                    )}
                    {L.inside[i] && (
                      <span
                        style={abs({ left: 12, top: 0, lineHeight: `${L.BH}px`, fontSize: L.NF, fontWeight: 700, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", color: segInk(i), opacity: f4(np), transformOrigin: "left center", transform: `scaleX(${f4(g > 0.001 ? 1 / g : 1)})` })}
                      >
                        {pctText(i, it.pct * np)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            {/* 太窄的段:条下小刻度 + 数字 */}
            {L.below.map((b) => (
              <div key={b.i}>
                <div
                  style={abs({ left: b.x - 1, top: L.barTop + L.BH + 2, width: 2, height: 12 + b.row * L.LF * 1.35, background: "rgba(244,242,238,0.6)", transformOrigin: "center top", opacity: f4(t3 * (1 - ex)), transform: `scaleY(${f4(t3)})` })}
                />
                <div
                  style={abs({ left: b.left, top: L.barTop + L.BH + 10 + b.row * L.LF * 1.35, fontSize: L.LF, fontWeight: 700, whiteSpace: "nowrap", color: "rgba(244,242,238,0.85)", fontVariantNumeric: "tabular-nums", ...fade(B0 + 0.8, 0.45, -8, 0, ex, B0) })}
                >
                  {pctText(b.i)}
                </div>
              </div>
            ))}

            {/* 图例 */}
            {n > 0 && (
              <div style={abs({ left: 0, top: L.legRuleTop, width: IW, height: 1, background: "rgba(255,255,255,0.12)", transformOrigin: "left center", transform: `scaleX(${f4(lr)})`, opacity: f4(1 - lex) })} />
            )}
            {items.map((_, i) => {
              const isKey = i === key;
              const col = isKey ? "var(--hud-acc)" : undefined;
              return (
                <div key={i} style={abs({ left: L.rowXs[i], top: L.rowTops[i], width: L.colW, height: L.rowHs[i], ...fade(T3 + 0.08 + i * 0.11, 0.5, 0, 26 * dirX, lex, T3) })}>
                  <div style={abs({ left: 0, top: (L.rowLH - 18) / 2, width: 18, height: 18, borderRadius: 5, background: segBg(i) })} />
                  <div style={abs({ left: 34, top: 0, fontSize: L.gfs, whiteSpace: "nowrap", color: col ?? "rgba(244,242,238,0.88)", fontWeight: isKey ? 800 : 400 })}>
                    {L.names[i].map((ln, li) => (
                      <div key={li} style={{ lineHeight: li === 0 ? `${L.rowLH}px` : `${L.gfs * 1.35}px` }}>
                        {ln.map((x) => x.s).join("")}
                      </div>
                    ))}
                  </div>
                  <div style={abs({ right: 0, top: 0, lineHeight: `${L.rowLH}px`, fontSize: L.gfs, fontWeight: isKey ? 800 : 700, color: col, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" })}>
                    {pctText(i)}
                  </div>
                </div>
              );
            })}

            {/* 条下说明(卡片参数,参考作品没有) */}
            {cap && (
              <div
                data-small-text="caption"
                style={abs({ left: 0, top: L.capTop, width: IW, fontSize: L.capFit.fs, lineHeight: 1.45, color: bare ? "rgba(244,242,238,0.88)" : "rgba(244,242,238,0.55)", ...fade(T3 + 0.5, 0.5, 8, 0, exitP(6), T3) })}
              >
                {L.capFit.lines.map((ln, li) => (
                  <div key={li} style={{ whiteSpace: "nowrap" }}>{ln.map((x) => x.s).join("")}</div>
                ))}
              </div>
            )}

            {/* 批注 */}
            {L.noteH > 0 && (
              <div style={abs({ left: 0, top: L.noteTop, width: IW, height: L.noteH, transform: `translateY(${(-nex * 18).toFixed(2)}px)` })}>
                <div style={abs({ left: 0, top: 0, width: IW, height: L.noteH, borderRadius: 12, background: spAcc(8), transformOrigin: "left center", transform: `scaleX(${f4(nbg)})`, opacity: f4(nbg * (1 - nex)) })} />
                <div style={abs({ left: 0, top: 0, width: 4, height: L.noteH, borderRadius: 2, background: "var(--hud-acc)", transformOrigin: "center top", transform: `scaleY(${f4(nb)})`, opacity: f4(1 - nex) })} />
                <div data-fx-role="label" style={abs({ left: 22, top: 14, width: IW - 40, fontSize: L.nf.fs, color: "rgba(244,242,238,0.86)" })}>
                  {noteLines}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
function StackShare(props: EffectProps<StackShareParams>) {
  // 醒目 · 垫底板:整张换成参考作品的「钱花哪了」板(见 StackSharePlate);关着时原版 DOM 一点不变
  return useEmph() === "plate" ? <StackSharePlate {...props} /> : <StackShareClassic {...props} />;
}

export const stackShareDef: EffectDef<StackShareParams> = {
  id: "stack-share",
  vTier: "half",
  name: "StackShare",
  description: "占比拆解 · 一根堆叠条看清钱花哪了",
  tags: ["堆叠累积", "生长描画"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    kicker: "SHARE · 眉题写英文",
    title: "最大的一块\n占了 *58.8%*",
    segs: "58.8 占比最大的一项|24.2 第二项|16.2 第三项|0.8 剩下的",
    bracketN: 2,
    bracketText: "前两项合计 83%",
    caption: "小注写口径:这组数字是怎么算出来的",
    note: "*还能再补一段:*这一行放更长的说明,星号包住的词会变成强调色。",
    times: "0.3|1.4|3.2|4.6|6.2",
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
      ],
    },
    { key: "kicker", label: "眉题(EN 等宽)", type: "text" },
    { key: "title", label: "标题(\\n 分行,*星号*=强调色)", type: "textarea", rows: 2 },
    { key: "segs", label: "分段(占比 名称,| 分隔)", type: "textarea", rows: 2 },
    { key: "bracketN", label: "括号圈前几段", type: "range", min: 0, max: 6, step: 1 },
    { key: "bracketText", label: "括号文字", type: "text" },
    { key: "caption", label: "条下说明", type: "text" },
    { key: "note", label: "绿框批注(*星号*=绿色加粗)", type: "textarea", rows: 3 },
    { key: "times", label: "5 拍秒数(标题|条|括号|图例|批注)", type: "text" },
    { key: "accent", label: "强调色(标题/分段条)", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: StackShare,
};

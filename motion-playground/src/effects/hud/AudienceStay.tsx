import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo, isVideoSrc } from "./MediaImg";
import { imgRetry } from "./imgRetry";
import { ACCENT_OPTIONS, ACCENT_SWATCH, ACCENT_VAR, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, THEME_OPTIONS } from "./accent";

export interface AudienceStayParams {
  theme: "dark" | "light";
  position: "left" | "center" | "right";
  /** 画框里干巴巴的那层(内容本身) */
  base: string;
  /** 加进来的那层(让人留下的东西) */
  add: string;
  /** 加进来那层的画面(图/视频,空 = 彩色图形占位) */
  addSrc: string;
  /** 留住时亮出的一句 */
  stayZh: string;
  /** 抽走后砸下的红章 */
  failZh: string;
  /** 观众人数 */
  viewers: number;
  /** 卡点秒(距卡片开始,| 分隔):只有干货观众走 | 加料观众回来 | 抽走全走光 */
  times: string;
  /** 新动效:观众席的示意图 people = 观众背影 / dot = 圆点 / grid = 方格 */
  figure?: "people" | "dot" | "grid";
  /** 新动效:顶栏左边的小标题(空 = 不显示) */
  topZh?: string;
  /** 新动效:计数前的字(空 = 只显示 N / n) */
  countZh?: string;
  /** 新动效:第一拍(流失)的说明小字(空 = 不显示) */
  leaveZh?: string;
  /** 新动效:第一拍的大字问句(空 = 不显示) */
  askZh?: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const easeBack = (p: number) => 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2);

/**
 * 留住观众:画框里只有干货时,底下的观众一个个划走;
 * 加料(B-roll)滑进来,观众一个个蹦回来坐住;料一抽走,全走光,红章砸下。
 * 「留住」和「划走」都是观众身上真的发生的动作。
 */
function AudienceStayClassic({ params, playToken }: EffectProps<AudienceStayParams>) {
  const { position, base, add, addSrc, stayZh, failZh, times, accent } = params;
  const entered = useEnter(playToken);
  const t = useCardElapsed(params, playToken);
  const n = Math.max(3, Math.min(8, Math.round(params.viewers || 6)));
  const ts = (times ?? "").split("|").map((s) => Number(s.trim()));
  const t1 = Number.isFinite(ts[0]) ? ts[0] : 0.2;
  const t2 = Number.isFinite(ts[1]) ? ts[1] : t1 + 2;
  const t3 = Number.isFinite(ts[2]) ? ts[2] : t2 + 2;

  const eIn = easeOut(clamp01((t - t1) / 0.4));
  const eAdd = easeOut(clamp01((t - t2) / 0.45)) * (1 - easeOut(clamp01((t - t3 - 0.1) / 0.35)));
  const eStay = easeBack(clamp01((t - t2 - 0.9) / 0.35)) * (1 - clamp01((t - t3) / 0.2));
  const eFail = easeBack(clamp01((t - t3 - 0.7) / 0.4));

  // 每个观众:只有干货时陆续划走(留一个),加料后蹦回来,抽走后全走
  const keep = 1;
  const people = Array.from({ length: n }, (_, i) => {
    const leaveOrder = n - 1 - i; // 从右往左走
    const left1 = i < keep ? 0 : easeOut(clamp01((t - t1 - 0.5 - leaveOrder * 0.2) / 0.45));
    const back = easeBack(clamp01((t - t2 - 0.25 - i * 0.09) / 0.35));
    const left3 = easeOut(clamp01((t - t3 - 0.15 - leaveOrder * 0.07) / 0.35));
    let present = t < t2 ? 1 - left1 : Math.max(1 - left1, back);
    let drift = t < t2 ? left1 : (1 - back) * left1;
    if (t >= t3) {
      present *= 1 - left3;
      drift = Math.max(drift, left3);
    }
    return { present: clamp01(present), drift, bob: Math.sin(t * 5 + i) * (t >= t2 && t < t3 ? 3 : 0) };
  });
  const count = Math.round(people.reduce((s, p) => s + p.present, 0));

  return (
    <div
      data-fx-role="group"
      className={`hud aust hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: eIn }}
    >
      <div className="aust-tags">
        <span className="aust-tag">{base}</span>
        {add && (
          <span className="aust-tag aust-tag--add" style={{ opacity: clamp01(eAdd * 1.4), transform: `scale(${0.6 + 0.4 * eAdd})` }}>
            + {add}
          </span>
        )}
      </div>

      <div className="aust-frame">
        {/* 干货层:灰色文字行,一直在 */}
        <div className="aust-dry">
          {[92, 78, 86, 64, 80, 58].map((w, i) => (
            <i key={i} style={{ width: `${w}%` }} />
          ))}
        </div>
        {/* 加料层:从右滑进来,抽走时往下落 */}
        <div
          className="aust-add"
          style={{ opacity: eAdd, transform: `translateX(${(1 - Math.min(1, eAdd * 1.2)) * 60}%)` }}
        >
          {addSrc ? (
            isVideoSrc(addSrc) ? (
              <FxVideo className="aust-media" src={addSrc} tStart={(params.__start ?? 0) + t2} loop />
            ) : (
              <img className="aust-media" src={addSrc} alt="" onError={imgRetry(addSrc)} />
            )
          ) : (
            <div className="aust-ph" />
          )}
        </div>
        {stayZh && (
          <span className="aust-stay" style={{ opacity: clamp01(eStay * 1.3), transform: `scale(${0.6 + 0.4 * eStay})` }}>
            ✓ {stayZh}
          </span>
        )}
        {failZh && (
          <span className="aust-fail" style={{ opacity: clamp01(eFail * 1.3), transform: `rotate(-8deg) scale(${1.6 - 0.6 * eFail})` }}>
            {failZh}
          </span>
        )}
      </div>

      {/* 观众席 */}
      <div className="aust-seats">
        {people.map((p, i) => (
          <span
            key={i}
            className="aust-p"
            style={{ opacity: p.present, transform: `translate(${p.drift * 60}px, ${-p.bob}px) rotate(${p.drift * 18}deg)` }}
          >
            <i className="aust-p-head" />
            <i className="aust-p-body" />
          </span>
        ))}
        <b className="aust-count">
          {count}
          <em>/{n}</em>
        </b>
      </div>
    </div>
  );
}

/* ── 垫底板版「留住观众」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   深色圆角底板从左侧淡入推开(0.3s)→ 标题小字「光有…？」浮起、观众按打乱的顺序起身离场
   (左半往左、右半往右,带起身弧线和倾斜),空座位轮廓变亮、「在看 N / n」实时减少 →
   第二拍:加料层从右往左刷进画框(视频/图片或会动的日落占位),观众依次弹回座位、计数转强调色,
   大字逐字从左划出(前半段强调色)→ 第三拍:加料层向上抽走,画框闪白 + 抖一下,原内容变灰,
   观众一下走光、计数变红,红章砸下(回弹)。停留时坐着的观众轻轻呼吸。
   有终点时最后 0.5 秒整体左移、略缩、淡出。全部画面是 t 的纯函数;只用行内样式,不依赖 hud.css */
const AS_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const AS_EXIT = 0.5;
const AS_BASE_W = 580; // 参考作品底板 584;左锚 x120 起,右缘不越过人脸线 x700
const AS_FACE_W = 1920 - 120 - 1220; // 横版左右锚点:卡宽不越过人脸线
const AS_MARGIN = 48; // 出画底线:离画面边 48
const AS_PAD = 32;
const AS_LOW_TOP = 712; // 横版居中压脸:整块挪到人脸下方,上沿 y712
const AS_LOW_ROOM = 1080 - 40 - AS_LOW_TOP; // 底边离画面底 ≥ 40
const AS_RED: AsRgb = [255, 90, 78]; // 结论红章(语义色,不随强调色)
const AS_TONES = ["#E9E4DA", "#D9D2C4", "#EDE8DF", "#D3CCBE", "#E4DED3", "#DAD3C6"];
const AS_REC = "● REC";
/** 问句默认值:等于它时跟着 base 走(「光有{base}？」),老工程不填也和改前一样 */
const AS_ASK_DEFAULT = "光有内容本身？";

type AsRgb = [number, number, number];
const asRgba = (c: AsRgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const asCl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const asProg = (t: number, a: number, d: number) => asCl((t - a) / d);
const asOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const asInCubic = (x: number) => x * x * x;
const asInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const asOutBack = (x: number) => {
  const c = 1.6;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
const af2 = (x: number) => +x.toFixed(2);
const af3 = (x: number) => +x.toFixed(3);

/** 强调色:跟色板走 */
function asAccent(accent: string): AsRgb {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#FFB547";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限 ── */
const asIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const asIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 估算字宽(em):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,其余 0.4 */
const asEm = (c: string) => (asIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const asLineW = (cs: string[], fs: number, ls: number) => cs.reduce((w, c) => w + asEm(c) * fs + ls, 0);
const asTrim = (cs: string[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
/** 断成两行:不拆英文单词、行首不放标点,挑两行最均衡的位置(空格、标点后优先) */
function asSplit2(cs: string[]): [string[], string[]] | null {
  const w = cs.map(asEm);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    // 空格/标点后、「的/地」后、虚词前优先断,少拆「扎实」「内容」这类词
    const cost =
      Math.max(acc, total - acc) *
      (a === " " || b === " " || /[，。、！？：；·,.!?:;+]/.test(a) ? 0.9 : 1) *
      (/[的地得]/.test(a) ? 0.72 : /[也是就都才还和与]/.test(b) ? 0.8 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (asIsWord(a) && asIsWord(b)) continue;
    const nb = cs.slice(i).find((c) => c !== " ") ?? "";
    if (/[，。、！？：；·,.!?:;）)」』》]/.test(nb)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [asTrim(cs.slice(0, pick.at)), asTrim(cs.slice(pick.at))] : null;
}
/** 兜底:下限字号两行还放不下,按宽度贪心折多行(英文单词整个挪到下一行) */
function asGreedy(cs: string[], fs: number, ls: number, maxW: number) {
  const units: string[][] = [];
  cs.forEach((c, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && asIsWord(cs[i - 1]) && asIsWord(c)) last.push(c);
    else units.push([c]);
  });
  const lines: string[][] = [];
  let cur: string[] = [];
  units.forEach((u) => {
    if (cur.length && asLineW([...cur, ...u], fs, ls) > maxW && (u.length > 1 ? asLineW(u, fs, ls) <= maxW : true)) {
      lines.push(asTrim(cur));
      cur = u[0] === " " ? [] : [...u];
    } else cur.push(...u);
  });
  if (cur.length) lines.push(asTrim(cur));
  return lines.filter((l) => l.length);
}
/** 字号与断行:单行 oneMax→oneMin → 两行 twoMax→min → min 字号多行兜底 */
function asFit(text: string, maxW: number, oneMax: number, oneMin: number, twoMax: number, min: number, ls: number) {
  const cs = asTrim(Array.from(text ?? ""));
  if (!cs.length) return { fs: oneMax, lines: [] as string[][] };
  for (let fs = oneMax; fs >= oneMin; fs--) if (asLineW(cs, fs, ls) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? asSplit2(cs) : null;
  if (two) for (let fs = twoMax; fs >= min; fs--) if (Math.max(asLineW(two[0], fs, ls), asLineW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: asGreedy(cs, min, ls, maxW) };
}
type AsFit = ReturnType<typeof asFit>;

/** 离场 / 回座顺序:6 人照参考作品;其他人数用固定的打乱顺序(纯函数,不用随机数) */
const AS_ORDERS: Record<string, number[]> = { leave: [2, 5, 0, 3, 1, 4], back: [0, 5, 2, 3, 1, 4], leave2: [3, 1, 4, 0, 5, 2] };
function asOrder(kind: "leave" | "back" | "leave2", n: number) {
  if (n === 6) return AS_ORDERS[kind];
  const seed = kind === "leave" ? 1.7 : kind === "back" ? 4.3 : 7.9;
  return Array.from({ length: n }, (_, i) => i).sort((a, b) => {
    const h = (i: number) => {
      const x = Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    return h(a) - h(b);
  });
}


/** 版面:stack = 参考作品的竖排(左右锚点 / 竖版);wide = 横版居中挪到脸下方时左右两栏 */
function asLayout(W: number, wide: boolean, n: number, txt: { base: string; tag: string; caps: string[]; h0: string; h1: string; h2: string }) {
  const IW = wide ? Math.round((W - 2 * AS_PAD - 40) / 2) : W - 2 * AS_PAD; // 一栏宽(参考作品 520)
  const FH = Math.round((IW * 292) / 520);
  const baseFit = asFit(txt.base, IW - 72, 64, 52, 52, 44, 4);
  const baseH = Math.max(1, baseFit.lines.length) * baseFit.fs * 1.4;
  const tagFit = asFit(txt.tag, IW - 36 - 28, 19, 18, 18, 18, 1);
  const capFits = txt.caps.map((c) => asFit(c, IW, 24, 20, 20, 18, 2));
  const capH = Math.max(34, ...capFits.map((f) => (f.lines.length > 1 ? f.lines.length * f.fs * 1.3 : 34)));
  const h0 = asFit(txt.h0, IW, 64, 52, 52, 44, 4);
  const h1 = asFit(txt.h1, IW, 80, 64, 60, 44, 6);
  const h2 = asFit(txt.h2, IW - 54 - 24, 76, 60, 60, 44, 6); // 章:内边距 44 + 描边 10 + 旋转余量
  const lh = (f: AsFit, one: number) => (f.lines.length > 1 ? f.fs * 1.2 : one);
  const h0LH = lh(h0, 96);
  const h1LH = lh(h1, 96);
  const h2LH = h2.lines.length > 1 ? h2.fs * 1.15 : 92;
  const headH = Math.max(96, h0.lines.length * h0LH, h1.lines.length * h1LH, h2.lines.length * h2LH + 8);
  const SP = IW / n;
  const k = Math.min(1, SP / (520 / 6)); // 人多时观众按座位间距缩小
  const rowH = 110 * k;
  // 参考作品坐标:hdr 26 / frame 84 / row +20 / cap +22 / head +8 / 底 24
  const hdr = { x: AS_PAD, y: 26, w: IW };
  const frame = { x: AS_PAD, y: 84, w: IW, h: FH };
  const colX = wide ? AS_PAD + IW + 40 : AS_PAD;
  const rowY = wide ? 26 : frame.y + FH + 20;
  const capY = rowY + rowH + 22;
  const headY = capY + capH + 8;
  const H = Math.round(Math.max(frame.y + FH + (wide ? 26 : 0), headY + headH + 24));
  return {
    IW, FH, H, baseFit, baseH, tagFit, capFits, capH, h0, h1, h2, h0LH, h1LH, h2LH, headH, SP, k, rowH,
    hdr, frame, row: { x: colX, y: rowY }, cap: { x: colX, y: capY }, head: { x: colX, y: headY },
  };
}

function AudienceStayPlate({ params, playToken }: EffectProps<AudienceStayParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板(底色/投影/内描边);画框、座位、观众、红章照留,灰字调亮
  const { position, base, add, addSrc, stayZh, failZh, times, accent } = params;
  const t0 = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string; centerOnStage?: boolean };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const EXIT = DUR - AS_EXIT / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => asProg(t, a + o / spd, d / spd);
  const acc = asAccent(accent);
  const n = Math.max(3, Math.min(8, Math.round(params.viewers || 6)));
  // 三个卡点(参考作品 0.15 / 1.9 / 4.1)
  const ts = (times ?? "").split("|").map((x) => Number(x.trim()));
  const t1 = Number.isFinite(ts[0]) ? ts[0] : 0.15;
  const t2 = Number.isFinite(ts[1]) ? ts[1] : t1 + 1.75;
  const t3 = Number.isFinite(ts[2]) ? ts[2] : t2 + 2.2;

  // ── 文案:全部来自参数(原作的「干货 / B-roll / 留住观众 / 没有意义」) ──
  const baseT = String(base ?? "").trim();
  const addT = String(add ?? "").trim();
  const askT = String(params.askZh ?? AS_ASK_DEFAULT).trim();
  const topT = String(params.topZh ?? "观众留存").trim();
  const cntT = String(params.countZh ?? "在看").trim();
  const figure = params.figure === "dot" || params.figure === "grid" ? params.figure : "people";
  const isVid = !!addSrc && isVideoSrc(addSrc); // 「● REC 时间码」只在加料真是视频时出现
  const txt = {
    base: baseT,
    tag: addT ? (baseT ? `${baseT} + ${addT}` : addT) : baseT,
    caps: [String(params.leaveZh ?? "观众一个个划走").trim(), addT ? (baseT ? `${baseT} + 一层 ${addT}` : `加上一层 ${addT}`) : "", addT ? `${addT} 一抽走` : ""],
    h0: askT === AS_ASK_DEFAULT ? (baseT ? `光有${baseT}？` : "") : askT,
    h1: String(stayZh ?? "").trim(),
    h2: String(failZh ?? "").trim(),
  };

  // ── 版面尺寸:躲脸约束只按默认大小、默认位置(scale=1、offset=0)算;不出画按真实 scale / offset 算 ──
  const s = Math.max(0.2, (Number((params as { scale?: number }).scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const onStage = extra.centerOnStage === true; // 「换卡居中」交给 hud.css 的中心缩放
  const side = onStage || position === "center" ? "center" : position === "right" ? "right" : "left";
  const low = !vertical && !onStage && side === "center"; // 横版居中会压脸:整块挪到人脸下方,改成左右两栏
  const vHalf = vertical && !onStage && extra.vTier === "half"; // 竖版半让档:卡从 y96 往下挂,只能用到 y700
  const frameW =
    side === "left" ? (SW - AS_MARGIN - 120 - ox) / s : side === "right" ? (SW - 120 + ox - AS_MARGIN) / s : (SW - 2 * AS_MARGIN - 2 * Math.abs(ox)) / s;
  const faceW = vertical || side === "center" ? Infinity : AS_FACE_W;
  const W = low ? 1144 : Math.round(Math.max(440, Math.min(AS_BASE_W, faceW, frameW)));
  const L = asLayout(W, low, n, txt);
  const H = L.H;
  // 高度上限:竖版半让区 y96–700、横版脸下方那条带都按 scale=1 算(躲脸);不出画按真实 scale / offset
  const frameH = vHalf || low ? (SH - 2 * AS_MARGIN) / s : (SH - 2 * AS_MARGIN - 2 * Math.abs(oy)) / s;
  const maxH = Math.min(vHalf ? 700 - 96 : low ? AS_LOW_ROOM : Infinity, frameH);
  const fit = Math.min(1, maxH / H, frameW / W);
  // 竖版半让档 / 横版脸下方:从上沿往下放大;放大后快出下边时整块上移(scale=1 时恒为 96 / 712)
  const topY = vHalf ? 96 : AS_LOW_TOP;
  const vTop = Math.round(Math.max(AS_MARGIN - oy, Math.min(topY, SH - AS_MARGIN - oy - H * fit * s)));
  const vTopHalf = Math.round(Math.min(96, SH - AS_MARGIN - H * fit * s));
  const anchorFix: CSSProperties = onStage
    ? {}
    : low
      ? { top: vTop, bottom: "auto", ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 0" }
      : side === "right"
        ? { transformOrigin: vHalf ? "100% 0" : "100% 50%", ...(vHalf ? { top: vTopHalf } : null) } // 右锚从右边缘缩放:拉大只往左长
        : vHalf
          ? { transformOrigin: side === "center" ? "50% 0" : "0 0", top: vTopHalf }
          : {};
  const dirX = side === "right" ? 1 : -1; // 进出场方向:靠哪边就从哪边进出

  // ── 整体进出场(照搬) ──
  const inP = asOutCubic(P(0, 0, 0.3));
  const exP = asInOut(asProg(t, EXIT, AS_EXIT / spd));
  const plateOp = inP * (1 - exP);
  const plateTf = `translateX(${af2(dirX * (36 * (1 - inP) + 60 * exP))}px) scale(${(0.97 + 0.03 * inP - 0.03 * exP).toFixed(4)})`;

  // ── 观众(照搬 personState) ──
  const lo = asOrder("leave", n);
  const ro = asOrder("back", n);
  const l2o = asOrder("leave2", n);
  const g1 = Math.min(0.2, Math.max(0.05, (t2 - t1 - 0.5) / Math.max(1, n - 1)));
  const gR = Math.min(0.09, 0.5 / Math.max(1, n - 1));
  const g2 = Math.min(0.065, 0.4 / Math.max(1, n - 1));
  const people = Array.from({ length: n }, (_, i) => {
    const dir = i < n / 2 ? -1 : 1;
    const L1 = t1 + (lo.indexOf(i) * g1) / spd;
    const R = t2 + (0.1 + ro.indexOf(i) * gR) / spd;
    const L2 = t3 + (0.08 + l2o.indexOf(i) * g2) / spd;
    let x = 0;
    let y = 0;
    let rot = 0;
    let op = 1;
    if (t < R) {
      const e = asInCubic(P(L1, 0, 0.42));
      x = dir * 70 * e;
      y = -14 * Math.sin(Math.PI * Math.min(e * 1.4, 1)) * 0.6 - 6 * e;
      rot = dir * 10 * e;
      op = 1 - e;
    } else if (t < L2) {
      const p = P(R, 0, 0.42);
      y = 34 * (1 - asOutBack(p));
      op = asCl(p * 2.2);
    } else {
      const e2 = asInCubic(P(L2, 0, 0.32));
      x = dir * 90 * e2;
      y = -8 * e2;
      rot = dir * 12 * e2;
      op = 1 - e2;
    }
    const breathe = Math.sin(t * spd * 2.4 + i * 1.3) * 1.6 * op; // 坐着时轻微起伏
    return { x, y: y + breathe, rot, op, present: op > 0.5 };
  });
  const count = people.filter((p) => p.present).length;
  const cntColor = count === 0 ? asRgba(AS_RED, 1) : count === n ? "#fff" : t > t2 && t < t3 ? asRgba(acc, 1) : "#fff";

  // ── 加料层:t2 从右侧刷入,t3 被向上抽走(照搬) ──
  const bin = asOutCubic(P(t2, 0, 0.5));
  const bout = asInCubic(P(t3, 0, 0.34));
  const lt = Math.max(0, t - t2);
  const tagOp = asCl(P(t2, 0.3, 0.25)) * (1 - asCl(P(t3, 0, 0.15)));
  const fr = Math.floor((lt * 30) % 30);
  const sec = Math.floor(lt);
  const tc = `${AS_REC} 00:${String(sec).padStart(2, "0")}:${String(fr).padStart(2, "0")}`;
  const fl = P(t3, 0, 0.25);
  const flash = fl > 0 && fl < 1 ? 0.35 * (1 - fl) : 0;
  const gone = asOutCubic(P(t3, 0.2, 0.5)); // 抽走后原内容变灰(没人看)
  const sh = P(t3, 0, 0.3);
  const shake = sh > 0 && sh < 1 ? Math.sin(sh * 40) * 5 * (1 - sh) : 0;
  const accHex = `#${acc.map((c) => c.toString(16).padStart(2, "0")).join("")}`;

  // ── 说明小字三段 + 大字三段(照搬) ──
  const caps = [
    asCl(P(t1, 0.05, 0.3)) * (1 - asCl(P(t2, 0, 0.2))),
    asCl(P(t2, 0.15, 0.3)) * (1 - asCl(P(t3, 0, 0.2))),
    asCl(P(t3, 0.15, 0.3)),
  ];
  const h0in = asOutCubic(P(t1, 0.2, 0.4));
  const h0out = asInCubic(P(t2, 0, 0.3));
  const h1in = asOutCubic(P(t2, 0.35, 0.45));
  const h1out = asInCubic(P(t3, 0, 0.28));
  const st = P(t3, 0.52, 0.36);
  const sb = asOutBack(st);

  const dim = (a: number, b: number) => `rgba(255,255,255,${bare ? b : a})`;
  const abs = { position: "absolute" as const };
  const nowrap = { whiteSpace: "pre" as const };
  // 大字前半段强调色(参考作品「留住」观众);含英文时整句强调
  const h1Chars = L.h1.lines.reduce((a, l) => a + l.length, 0);
  const h1Em = /[A-Za-z]/.test(txt.h1) ? h1Chars : Math.ceil(h1Chars / 2);
  let h1i = 0;
  const k = L.k;
  const fx = L.frame;

  return (
    <div
      className={`hud asx hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...anchorFix }}
    >
      {/* 外框按缩放后的版面占位,锚点不随动画漂 */}
      <div style={{ position: "relative", width: W * fit, height: H * fit, flex: "none" }}>
        <div style={{ ...abs, left: 0, top: 0, width: W, height: H, transformOrigin: "0 0", transform: fit < 1 ? `scale(${fit.toFixed(4)})` : undefined }}>
          <div
            data-fx-role="group"
            style={{
              ...abs, inset: 0, borderRadius: 28, fontFamily: AS_FONT, WebkitFontSmoothing: "antialiased", color: "#fff",
              background: bare ? undefined : "linear-gradient(160deg, rgba(24,26,34,0.90), rgba(12,13,18,0.88))",
              boxShadow: bare ? undefined : "0 30px 80px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.08)",
              transformOrigin: side === "right" ? "100% 50%" : "0 50%", opacity: af3(plateOp), transform: plateTf,
            }}
          >
            {/* 顶栏:左「观众留存」,右「在看 N / n」实时计数 */}
            <div
              data-fx-role="reading"
              style={{
                ...abs, left: L.hdr.x, top: L.hdr.y, width: L.hdr.w, height: 40, display: "flex", alignItems: "baseline", justifyContent: "space-between",
                color: dim(0.55, 0.88), fontSize: 21, letterSpacing: 2, whiteSpace: "nowrap", filter: bare ? BARE_SHADOW : undefined,
              }}
            >
              <span>
                {topT && (
                  <>
                    <i style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: asRgba(acc, 1), marginRight: 10, verticalAlign: 2 }} />
                    {topT}
                  </>
                )}
              </span>
              <span>
                {cntT ? `${cntT} ` : ""}<b style={{ color: cntColor, fontWeight: 600, fontSize: 30, fontVariantNumeric: "tabular-nums", letterSpacing: 0 }}>{count}</b> / {n}
              </span>
            </div>

            {/* 画框:浅色内容卡(本身就是内容,无底板时也保留) */}
            <div
              style={{
                ...abs, left: fx.x, top: fx.y, width: fx.w, height: fx.h, borderRadius: 16, overflow: "hidden", background: "#F2EEE6",
                boxShadow: "inset 0 0 0 2px rgba(255,255,255,0.12)", transform: `translateX(${af2(shake)}px)`,
              }}
            >
              {/* 原内容层:标题 + 文字行;抽走后变灰 */}
              <div style={{ ...abs, inset: 0, filter: `grayscale(${gone.toFixed(2)}) brightness(${(1 - 0.18 * gone).toFixed(3)})` }}>
                <div data-fx-role="label" style={{ ...abs, left: 36, top: 34, fontSize: L.baseFit.fs, lineHeight: 1.4, fontWeight: 800, color: "#1B1D24", letterSpacing: 4 }}>
                  {L.baseFit.lines.map((l, i) => (
                    <div key={i} style={nowrap}>{l.join("")}</div>
                  ))}
                </div>
                {[420, 448, 390, 436, 260].map((w, i) => {
                  const top = 34 + L.baseH + 18 + i * 28;
                  if (top + 12 > fx.h - 14) return null;
                  return <div key={i} style={{ ...abs, left: 36, top, width: (w / 520) * fx.w, height: 12, borderRadius: 6, background: "#CFC8BB" }} />;
                })}
              </div>
              {/* 加料层:从右往左刷入,抽走时向上飞出 */}
              <div
                style={{
                  ...abs, inset: 0, opacity: bin > 0 ? 1 : 0, clipPath: `inset(0 ${af2((1 - bin) * 100)}% 0 0)`,
                  transform: `translateY(${af2(-110 * bout)}%)`, background: "#222",
                }}
              >
                {addSrc ? (
                  isVideoSrc(addSrc) ? (
                    <FxVideo src={addSrc} tStart={(extra.__start ?? 0) + t2} loop style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  ) : (
                    <img src={addSrc} alt="" onError={imgRetry(addSrc)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  )
                ) : (
                  // 没给画面时:通用占位(强调色渐变 + 缓缓漂移的几何块),不画具体场景
                  <svg viewBox="0 0 520 292" width={fx.w} height={fx.h} preserveAspectRatio="xMidYMid slice" style={{ display: "block" }}>
                    <defs>
                      <linearGradient id="asx-ph" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor={accHex} />
                        <stop offset="1" stopColor={accHex} stopOpacity="0.55" />
                      </linearGradient>
                    </defs>
                    <rect width="520" height="292" fill="#2A2C36" />
                    <rect width="520" height="292" fill="url(#asx-ph)" />
                    <circle cx={af2(150 + Math.sin(lt * 0.9) * 18)} cy={af2(150 + Math.cos(lt * 1.1) * 10)} r="62" fill="#fff" opacity="0.22" />
                    <rect x={af2(270 + Math.cos(lt * 0.8) * 16)} y={af2(70 + Math.sin(lt * 1.2) * 10)} width="96" height="96" rx="18" fill="#fff" opacity="0.3"
                      transform={`rotate(${af2(12 + lt * 8)} ${af2(318 + Math.cos(lt * 0.8) * 16)} ${af2(118 + Math.sin(lt * 1.2) * 10)})`} />
                    <circle cx={af2(400 + Math.sin(lt * 1.3 + 1) * 12)} cy={af2(210 + Math.cos(lt) * 8)} r="30" fill="#fff" opacity="0.38" />
                    <path d={`M0 ${af2(250 + Math.sin(lt * 1.6) * 6)} Q130 ${af2(222 + Math.sin(lt * 1.6 + 1) * 8)} 260 ${af2(246 + Math.sin(lt * 1.6 + 2) * 6)} T520 ${af2(240 + Math.sin(lt * 1.6 + 3) * 8)} L520 292 L0 292 Z`} fill="#000" opacity="0.14" />
                  </svg>
                )}
              </div>
              {txt.tag && (
                <div
                  data-fx-role="label"
                  style={{
                    ...abs, left: 18, top: 16, maxWidth: fx.w - 36, padding: "6px 14px", borderRadius: L.tagFit.lines.length > 1 ? 14 : 999,
                    fontSize: L.tagFit.fs, lineHeight: 1.35, fontWeight: 600, color: "#fff", background: "rgba(0,0,0,0.45)", letterSpacing: 1, opacity: af3(tagOp),
                  }}
                >
                  {L.tagFit.lines.map((l, i) => (
                    <div key={i} style={nowrap}>{l.join("")}</div>
                  ))}
                </div>
              )}
              <div
                style={{
                  ...abs, display: isVid ? undefined : "none", right: 18, bottom: 14, fontSize: 18, color: "rgba(255,255,255,0.85)", fontVariantNumeric: "tabular-nums",
                  fontFamily: '"SF Mono", Menlo, monospace', whiteSpace: "nowrap", opacity: af3(tagOp),
                }}
              >
                {tc}
              </div>
              <div style={{ ...abs, inset: 0, background: "#fff", opacity: af3(flash) }} />
            </div>

            {/* 观众席:座位 + 背影 */}
            <div style={{ ...abs, left: L.row.x, top: L.row.y, width: L.IW, height: L.rowH }}>
              {people.map((p, i) => {
                const cx = L.SP * i + L.SP / 2;
                return (
                  <div key={i}>
                    {/* 空位轮廓:人走后更亮一点,让「空」被看见 */}
                    <div
                      style={{
                        ...abs, left: cx - 31 * k, top: (figure === "people" ? 58 : 30) * k, width: 62 * k, height: (figure === "people" ? 40 : 62) * k,
                        borderRadius: figure === "dot" ? "50%" : figure === "grid" ? 12 * k : `${12 * k}px ${12 * k}px ${6 * k}px ${6 * k}px`,
                        background: "rgba(255,255,255,0.07)", boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,0.10)",
                        opacity: af3(0.6 + 0.4 * (1 - p.op)),
                      }}
                    />
                    <svg
                      viewBox="0 0 70 100"
                      width={70 * k}
                      height={100 * k}
                      style={{ ...abs, left: cx - 35 * k, top: 0, opacity: af3(p.op), transform: `translate(${af2(p.x * k)}px,${af2(p.y * k)}px) rotate(${af2(p.rot)}deg)`, overflow: "visible" }}
                    >
                      {figure === "dot" ? (
                        <circle cx="35" cy="61" r="25" fill={AS_TONES[i % AS_TONES.length]} />
                      ) : figure === "grid" ? (
                        <rect x="10" y="36" width="50" height="50" rx="10" fill={AS_TONES[i % AS_TONES.length]} />
                      ) : (
                        <>
                          <path d="M8 100 C8 70 20 60 35 60 C50 60 62 70 62 100 Z" fill={AS_TONES[i % AS_TONES.length]} />
                          <circle cx="35" cy="38" r="19" fill="#5A5562" />
                          <path d="M16 40 C16 22 25 17 35 17 C45 17 54 22 54 40 C50 30 43 27 35 27 C27 27 20 30 16 40 Z" fill="#48444F" />
                        </>
                      )}
                    </svg>
                  </div>
                );
              })}
            </div>

            {/* 说明小字:观众划走 / 加了一层 / 一抽走 */}
            <div style={{ ...abs, left: L.cap.x, top: L.cap.y, width: L.IW, height: L.capH, filter: bare ? BARE_SHADOW : undefined }}>
              {L.capFits.map((f, ci) =>
                f.lines.length ? (
                  <div
                    key={ci}
                    style={{
                      ...abs, left: 0, top: 0, fontSize: f.fs, lineHeight: f.lines.length > 1 ? 1.3 : "34px", color: dim(0.6, 0.88), letterSpacing: 2,
                      opacity: af3(caps[ci]), transform: `translateY(${af2(8 * (1 - caps[ci]))}px)`,
                    }}
                  >
                    {f.lines.map((l, i) => (
                      <div key={i} style={nowrap}>{l.join("")}</div>
                    ))}
                  </div>
                ) : null,
              )}
            </div>

            {/* 大字:光有…？(弱)→ 留住(强调色)→ 红章 */}
            <div style={{ ...abs, left: L.head.x, top: L.head.y, width: L.IW, height: L.headH, filter: bare ? BARE_SHADOW : undefined }}>
              {L.h0.lines.length > 0 && (
                <div
                  style={{
                    ...abs, left: 0, top: 0, fontSize: L.h0.fs, lineHeight: `${L.h0LH}px`, fontWeight: 700, color: dim(0.5, 0.85), letterSpacing: 4,
                    opacity: af3(h0in * (1 - h0out)), transform: `translateY(${af2(10 * (1 - h0in) - 20 * h0out)}px)`, filter: h0out > 0 ? `blur(${af2(5 * h0out)}px)` : undefined,
                  }}
                >
                  {L.h0.lines.map((l, i) => (
                    <div key={i} style={nowrap}>{l.join("")}</div>
                  ))}
                </div>
              )}
              {L.h1.lines.length > 0 && (
                <div
                  data-fx-role="label"
                  style={{
                    ...abs, left: 0, top: 0, fontSize: L.h1.fs, lineHeight: `${L.h1LH}px`, fontWeight: 800, color: "#fff", letterSpacing: 6,
                    opacity: af3(h1in * (1 - h1out)), clipPath: `inset(0 ${af2((1 - h1in) * 100)}% 0 0)`,
                    transform: `translateY(${af2(-24 * h1out)}px)`, filter: h1out > 0 ? `blur(${af2(6 * h1out)}px)` : undefined,
                  }}
                >
                  {L.h1.lines.map((l, i) => (
                    <div key={i} style={nowrap}>
                      {l.map((c, j) => (
                        <span key={j} style={h1i++ < h1Em ? { color: asRgba(acc, 1) } : undefined}>
                          {c}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              )}
              {L.h2.lines.length > 0 && (
                <div
                  data-fx-role="label"
                  style={{
                    ...abs, left: 0, top: -2, padding: "0 22px", fontSize: L.h2.fs, lineHeight: `${L.h2LH}px`, fontWeight: 800, color: asRgba(AS_RED, 1),
                    letterSpacing: 6, border: `5px solid ${asRgba(AS_RED, 1)}`, borderRadius: 14, transformOrigin: "40% 50%",
                    opacity: af3(asCl(st * 3)), transform: `rotate(${af2(-4 * sb - 6 * (1 - sb))}deg) scale(${(1.6 - 0.6 * sb).toFixed(4)})`,
                  }}
                >
                  {L.h2.lines.map((l, i) => (
                    <div key={i} style={nowrap}>{l.join("")}</div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


/** 醒目=垫底板/无底板时换成 AudienceStayPlate(逐帧动画版);其余情况原卡原样 */
function AudienceStay(props: EffectProps<AudienceStayParams>) {
  return useEmph() === "plate" ? <AudienceStayPlate {...props} /> : <AudienceStayClassic {...props} />;
}

export const audienceStayDef: EffectDef<AudienceStayParams> = {
  id: "audience-stay",
  addedAt: "2026-09-30",
  vTier: "full",

  name: "AudienceStay",
  description: "留住观众 · 只有干货观众一个个划走,加料滑进来观众蹦回来,料一抽走全走光、红章砸下",
  tags: ["聚散飞行", "对撞并置"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    base: "内容本身",
    add: "加进来的",
    addSrc: "",
    stayZh: "留住了",
    failZh: "白搭",
    viewers: 6,
    times: "0.2|2.2|4.2",
    figure: "people",
    topZh: "观众留存",
    countZh: "在看",
    leaveZh: "观众一个个划走",
    askZh: AS_ASK_DEFAULT,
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
    { key: "base", label: "画框里原本的内容", type: "text" },
    { key: "add", label: "加进来的那层", type: "text" },
    { key: "addSrc", label: "加料画面(图/视频路径)", type: "text" },
    { key: "stayZh", label: "留住时亮出的一句", type: "text" },
    { key: "failZh", label: "抽走后的红章", type: "text" },
    { key: "viewers", label: "观众人数", type: "range", min: 3, max: 8, step: 1 },
    { key: "times", label: "卡点秒:观众划走|加料回来|抽走全走", type: "text" },
    {
      key: "figure",
      label: "示意图(精修版)",
      type: "select",
      options: [
        { label: "观众", value: "people" },
        { label: "圆点", value: "dot" },
        { label: "方格", value: "grid" },
      ],
    },
    { key: "topZh", label: "顶栏小标题(精修版)", type: "text" },
    { key: "countZh", label: "计数前的字(精修版)", type: "text" },
    { key: "leaveZh", label: "流失时的说明(精修版)", type: "text" },
    { key: "askZh", label: "流失时的问句(精修版,默认跟着内容走)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: AudienceStay,
};

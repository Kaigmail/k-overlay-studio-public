import { useContext, useId } from "react";
import { StageRatioContext, stageRatio } from "../../stage";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, EMPH_CONTROL, useEmph, usePlateBare } from "../styles/emph";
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

export interface RuleCardParams {
  /** 竖版让位档(只在 9:16 生效):这张卡新拖进来默认半让 */
  vTier?: "still" | "half" | "full";
  theme: "dark" | "light";
  position: "left" | "right" | "center" | "top-left";
  /** 大绿勾后面的主张(2-6 字的立场词) */
  text: string;
  /** EN 等宽小注 */
  subEn: string;
  /** 被划掉的禁区,| 分隔 */
  bans: string;
  /** 每个禁区标签弹入间隔(卡点用) */
  stepMs: number;
  /** 禁区下面放的小样本,| 分隔、和禁区一一对应:blob 蓝紫渐变色块 / text 流动渐变字 / cards 代码卡片堆;空 = 不放 */
  demos?: string;
  /** 每个禁区(连同样本)出现的秒,| 分隔,踩台词开口;空 = 按 stepMs 依次弹入。样本出现 1s 后变灰被划掉 */
  times?: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  __start?: number;
}

/**
 * 规则卡:大绿勾主张 + 一排划掉的红色禁区标签。
 * "我坚持 X,绝不 A/B/C" 的立场时刻——允许与禁止同屏对照。
 */
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (v: number) => 1 - Math.pow(1 - v, 3);

/** 被禁的「AI 味」小样本:先活生生演一下,1s 后变灰、红线划过 */
function BanDemo({ kind, since }: { kind: string; since: number }) {
  const pop = clamp01(since / 0.35);
  const veto = clamp01((since - 1) / 0.35);
  const live = Math.max(0, since);
  let body = null;
  if (kind === "blob") {
    body = (
      <div
        className="rlc-demo-blob"
        style={{
          backgroundImage: [
            `radial-gradient(70% 80% at ${(30 + Math.sin(live * 2.2) * 18).toFixed(1)}% ${(35 + Math.cos(live * 1.8) * 14).toFixed(1)}%, rgba(70, 120, 255, 0.95), transparent 70%)`,
            `radial-gradient(65% 75% at ${(72 + Math.cos(live * 2) * 16).toFixed(1)}% ${(66 + Math.sin(live * 1.6) * 14).toFixed(1)}%, rgba(165, 85, 255, 0.95), transparent 70%)`,
            "linear-gradient(150deg, #10143a, #1d0f3d)",
          ].join(","),
        }}
      />
    );
  } else if (kind === "text") {
    body = (
      <span className="rlc-demo-gtext" style={{ backgroundPosition: `${((live * 90) % 200).toFixed(1)}% 50%` }}>
        高级感
      </span>
    );
  } else if (kind === "cards") {
    const caretOn = Math.floor(live * 2.4) % 2 === 0;
    body = (
      <div className="rlc-demo-stack">
        {[0, 1, 2].map((n) => {
          const d = clamp01((live - n * 0.16) / 0.3);
          return (
            <div
              key={n}
              className="rlc-demo-card"
              style={{ opacity: d, transform: `translate(${n * 14}px, ${n * 12 - (1 - d) * 18}px)`, zIndex: n }}
            >
              <i style={{ width: "62%" }} />
              <i style={{ width: "40%" }} />
              {n === 2 && <b className="rlc-demo-caret" style={{ opacity: caretOn ? 1 : 0 }} />}
            </div>
          );
        })}
      </div>
    );
  }
  if (!body) return null;
  return (
    <div
      data-fx-role="item"
      className="rlc-demo"
      style={{ opacity: pop, transform: `translateY(${((1 - pop) * 14).toFixed(1)}px)` }}
    >
      <div
        className="rlc-demo-body"
        style={{ filter: veto > 0 ? `grayscale(${veto.toFixed(2)}) brightness(${(1 - 0.45 * veto).toFixed(2)})` : undefined }}
      >
        {body}
      </div>
      <i className="rlc-demo-slash" style={{ transform: `rotate(-24deg) scaleX(${veto.toFixed(3)})` }} />
    </div>
  );
}

/* ── 垫底板版「黑名单板」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css */
const P_W = 568; // 卡宽
const P_HEAD = 200; // 头部(标题 + 分割线)高
const P_ROW = 132; // 每条占的高
const P_BAN_DELAY = 0.5; // 出现后多久被否定
const P_OUT = 0.3; // 退场时长
const P_SLASH_LEN = Math.hypot(128, 78);
const P_MONO = '"SF Mono", Menlo, Consolas, monospace';

const pClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const pProg = (t: number, a: number, d: number) => pClamp((t - a) / d, 0, 1);
const pLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const outCubic = (k: number) => 1 - Math.pow(1 - k, 3);
const outQuint = (k: number) => 1 - Math.pow(1 - k, 5);
const inCubic = (k: number) => k * k * k;
const outBack = (k: number, s = 1.9) => {
  const c = k - 1;
  return 1 + (s + 1) * c * c * c + s * c * c;
};
const inOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
/** 阻尼震荡:印章砸下后的余震 */
const pShake = (dt: number, amp: number, freq: number, decay: number) =>
  dt <= 0 ? 0 : amp * Math.exp(-decay * dt) * Math.sin(dt * freq);
const pChars = (s: string) => Array.from(s).map((ch) => (ch === " " ? " " : ch));

/** 行首小示意(148×98):blob 蓝紫渐变按钮 / text 渐变 Aa / cards 四张卡依次落下叠起;
 *  其他值 = 通用样本(图片地址 / 图标名 / emoji 或短字) */
function PlateThumbArt({ kind, uid, t, t0, dim, spd }: { kind: string; uid: string; t: number; t0: number; dim: number; spd: number }) {
  const life = Math.max(0, t - t0) * spd; // 动画速度:示意图的循环动作按它加快
  const ks = outCubic(pProg(t, t0 + P_BAN_DELAY / spd, 0.2 / spd));
  let art = null;
  let defs = null;
  if (kind === "blob") {
    const ang = 30 + 25 * Math.sin(life * 2.2);
    defs = (
      <>
        <linearGradient id={`${uid}g`} x1="0" y1="0" x2="1" y2="1" gradientTransform={`rotate(${ang.toFixed(2)} 0.5 0.5)`}>
          <stop offset="0" stopColor="#3b6cff" />
          <stop offset="0.55" stopColor="#7b4dff" />
          <stop offset="1" stopColor="#c04dff" />
        </linearGradient>
        <radialGradient id={`${uid}h`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </>
    );
    art = (
      <>
        <rect x="0" y="0" width="148" height="98" fill={`url(#${uid}g)`} />
        <circle cx={(40 + 60 * (0.5 - 0.5 * Math.cos(life * 1.8))).toFixed(2)} cy="30" r="46" fill={`url(#${uid}h)`} />
        <rect x="40" y="58" width="68" height="20" rx="10" fill="rgba(255,255,255,0.92)" />
        <rect x="34" y="24" width="80" height="10" rx="5" fill="rgba(255,255,255,0.75)" />
      </>
    );
  } else if (kind === "text") {
    defs = (
      <linearGradient
        id={`${uid}g`}
        gradientUnits="userSpaceOnUse"
        x1="0" y1="0" x2="148" y2="0"
        gradientTransform={`translate(${(Math.sin(life * 2.4) * 40).toFixed(2)} 0)`}
      >
        <stop offset="0" stopColor="#ff5fa2" />
        <stop offset="0.5" stopColor="#8f6bff" />
        <stop offset="1" stopColor="#37c8ff" />
      </linearGradient>
    );
    art = (
      <text x="74" y="70" textAnchor="middle" fontSize="58" fontWeight="900" fontFamily="Helvetica Neue, Arial, sans-serif" fill={`url(#${uid}g)`} letterSpacing="-1">
        Aa
      </text>
    );
  } else if (kind === "cards") {
    const base = [[14, 10], [34, 22], [54, 34], [74, 46]];
    art = (
      <>
        {base.map(([bx, by], j) => {
          const pk = pProg(t, t0 + (0.06 + j * 0.08) / spd, 0.32 / spd);
          const y = by - (1 - outBack(pk, 1.5)) * 40;
          return (
            <g key={j} transform={`translate(${bx} ${y.toFixed(2)})`} opacity={pClamp(pk * 3, 0, 1).toFixed(3)}>
              <rect x="0" y="0" width="64" height="40" rx="7" fill="#3a3942" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
              <rect x="9" y="10" width="30" height="5" rx="2.5" fill="rgba(255,255,255,0.55)" />
              <rect x="9" y="22" width="44" height="4" rx="2" fill="rgba(255,255,255,0.25)" />
            </g>
          );
        })}
      </>
    );
  }
  // 通用样本(换任何话题都能用):不是 blob/text/cards 三个内置样本时,按填的内容画——
  // 图片地址出图,认得的图标名出线稿图标,其余当 emoji/短字;活着时轻轻浮动,被否定后同样变灰、被划掉
  const dimFilter = `grayscale(${(dim * 0.85).toFixed(3)}) brightness(${(1 - dim * 0.4).toFixed(3)})`;
  let generic = null;
  if (!art && kind) {
    const bob = Math.sin(life * 2.4) * 3 * (1 - dim);
    const isImg = /^(https?:|\/|\.|data:)|\.(png|jpe?g|webp|gif|svg)(\?|$)/i.test(kind);
    generic = (
      <div
        style={{
          position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
          color: "#fff", filter: dimFilter, transform: `translateY(${bob.toFixed(2)}px)`,
        }}
      >
        {isImg ? (
          <img src={kind} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : hasVecIcon(kind) ? (
          <VecIcon name={kind} size={56} />
        ) : (
          <span style={{ fontSize: Array.from(kind).length <= 1 ? 56 : Array.from(kind).length <= 2 ? 44 : 30, fontWeight: 800, lineHeight: 1, whiteSpace: "nowrap" }}>
            {Array.from(kind).slice(0, 4).join("")}
          </span>
        )}
      </div>
    );
  }
  if (!art && !generic) return null;
  return (
    <>
    {generic}
    <svg width="148" height="98" viewBox="0 0 148 98" style={{ position: "absolute", left: 0, top: 0 }}>
      {defs && <defs>{defs}</defs>}
      {art && <g style={{ filter: dimFilter }}>{art}</g>}
      {/* 红色斜杠划过示意图 */}
      <line
        x1="10" y1="88" x2="138" y2="10"
        stroke="var(--hud-acc)" strokeWidth="7" strokeLinecap="round"
        strokeDasharray={`${P_SLASH_LEN} ${P_SLASH_LEN}`}
        strokeDashoffset={(P_SLASH_LEN * (1 - ks)).toFixed(2)}
        opacity={ks > 0 ? 1 : 0}
      />
    </svg>
    </>
  );
}

/* ── 长内容排版(通用规矩):先换行(最多两行、从中间自然断开),两行还放不下再缩字号,有字号下限 ── */
/** 估一个字符占几个 em:中日韩/全角 1,大写 0.68,空格 0.3,其余 0.56(只用来决定断行/缩字号,不求精确) */
const pGlyph = (ch: string) => (/[\u2E80-\uFFFF]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : 0.56);
const pTextW = (s: string, fs: number, ls: number) => Array.from(s).reduce((w, ch) => w + (pGlyph(ch) + ls) * fs, 0);
/** 一分为二:有空格就挑离中点最近的空格断,没有就按宽度对半断 */
function pSplit2(s: string): [string, string] {
  const cs = Array.from(s);
  const total = cs.reduce((w, ch) => w + pGlyph(ch), 0);
  let acc = 0;
  let cut = 1;
  let bestSpace = -1;
  let bestD = Infinity;
  cs.forEach((ch, i) => {
    if (acc < total / 2) cut = i + 1;
    if (ch === " " && i > 0 && i < cs.length - 1 && Math.abs(acc - total / 2) < bestD) {
      bestD = Math.abs(acc - total / 2);
      bestSpace = i;
    }
    acc += pGlyph(ch);
  });
  if (bestSpace > 0) return [cs.slice(0, bestSpace).join(""), cs.slice(bestSpace + 1).join("")];
  cut = Math.max(1, Math.min(cs.length - 1, cut));
  return [cs.slice(0, cut).join(""), cs.slice(cut).join("")];
}
/** 两行在下限字号还放不下时的兜底:按宽度贪心折成多行 */
function pGreedy(s: string, fs: number, ls: number, maxW: number): string[] {
  const lines: string[] = [];
  let cur = "";
  Array.from(s).forEach((ch) => {
    if (cur && pTextW(cur + ch, fs, ls) > maxW) {
      lines.push(cur);
      cur = ch === " " ? "" : ch;
    } else cur += ch;
  });
  if (cur) lines.push(cur);
  return lines;
}
/**
 * 定字号和断行。base=正常字号;oneLineMin=单行最多缩到这里(只差一点的短内容别硬折一个字下来);
 * min=字号下限。顺序:单行原字号 → 单行微缩 → 两行(从原字号往下缩) → 下限字号多行兜底
 */
function pFit(s: string, maxW: number, base: number, oneLineMin: number, min: number, ls: number) {
  for (let fs = base; fs >= oneLineMin; fs--) if (pTextW(s, fs, ls) <= maxW) return { fs, lines: [s] };
  if (Array.from(s).length >= 2) {
    const two = pSplit2(s);
    for (let fs = base; fs >= min; fs--) if (Math.max(pTextW(two[0], fs, ls), pTextW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  }
  return { fs: min, lines: pGreedy(s, min, ls, maxW) };
}

/**
 * 卡片最大宽度(安全区):横版不越过人脸线(左锚右边缘 ≤ x700,右锚左边缘 ≥ x1220);
 * 竖版(1080 宽)不出画、左右各留 48px。按锚点的缩放原点把 scale/offsetX 一起算进去。
 * 全局缩放(整期的 fxScale)卡里拿不到,只算这张卡自己的 scale 参数。
 * 横版人脸线只按默认位置(offsetX=0)、默认大小(scale=1)算:手动拖开后卡宽锁住只平移,
 * 主动拉大就真的变大(盖脸是用户自己选的);只有防出画(离画面边 48)按真实 scale / offsetX 算。
 */
function pMaxWidth(position: string, ratio: string, ox: number, s: number) {
  const vert = ratio === "v";
  const stageW = vert ? 1080 : 1920;
  const lim = vert ? 48 : 0;
  const face = vert ? stageW - 48 : 700; // 左侧卡右边缘不越过
  const faceR = vert ? 48 : 1220; // 右侧卡左边缘不越过
  const ox0 = vert ? ox : 0; // 竖版那条本来就是防出画,照真实位置算
  const s0 = vert ? s : 1; // 同理:人脸线只按默认大小算
  if (position === "left" || position === "top-left") {
    // 锚点 left:120,缩放原点在左边:右边缘 = 120 + ox + W·s
    return Math.min((face - 120 - ox0) / s0, (stageW - 48 - 120 - ox) / s);
  }
  if (position === "right") {
    // 锚点 right:120,从右边缘缩放(根元素 transformOrigin right):左边缘 = (stageW−120+ox) − W·s
    return Math.min((stageW - 120 + ox0 - faceR) / s0, (stageW - 120 + ox - 48) / s);
  }
  // 居中:整张不出画,左右各留 48(横版也照这个)
  return (stageW - 2 * Math.max(48, lim) - 2 * Math.abs(ox)) / s;
}

function RuleCardPlate({
  params,
  t: tRaw,
  banList,
  demoList,
  showAt,
}: {
  params: RuleCardParams;
  t: number;
  banList: string[];
  demoList: string[];
  showAt: (i: number) => number;
}) {
  const { position, text, subEn, accent } = params;
  const bare = usePlateBare(); // 新动效·无底板:去掉深色卡身;强调竖条、示意图、删除线、叉号印章都是内容,保留
  const uid = useId().replace(/:/g, "");
  const end = (params as { __end?: number }).__end;
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.3s 收走;没有就一直停着
  const dur = typeof end === "number" ? Math.max(0, end - (params.__start ?? 0)) : Infinity;
  const t = Math.min(tRaw, dur);
  const spd = usePlateSpeed(); // 动画速度:times 卡点秒数不动,卡点之后的动作按它加快
  // 以 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => pProg(t, a + o / spd, d / spd);
  // 从 a 起算、动作内部流逝的秒数(按 1 倍速计)
  const el = (a: number, o = 0) => (t - a) * spd - o;
  const n = banList.length;
  const items = banList.map((_, i) => showAt(i));
  const hasDemo = demoList.some(Boolean);
  const labelLeft = hasDemo ? 180 : 0;
  const ratio = useContext(StageRatioContext) ?? stageRatio();
  const cardScale = Number((params as { scale?: number }).scale) || 1;
  // 卡宽:默认 568(参考作品);安全区放不下就收窄,但不窄于 420
  // 锁住版式(默认):卡宽按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const limR = pMaxWidth(position ?? "left", ratio, params.offsetX ?? 0, cardScale);
  const lim0 = pMaxWidth(position ?? "left", ratio, 0, cardScale);
  const W = Math.round(pClamp(params.reflowOnDrag ? limR : lim0, 420, P_W));
  const fitX = lockFit(params.reflowOnDrag, limR, lim0, W);

  // 标题:先换行再缩,不小于 48px;没有英文小注时标题和右上角计数同一高度,要让出计数的宽
  const title = pFit(text, W - 84 - (subEn ? 0 : 110), 68, 60, 48, 0.06);
  const titleLH = title.fs * 1.1;
  const headExtra = Math.max(0, title.lines.length * titleLH - 68 * 1.1);
  const headH = P_HEAD + headExtra;

  // 每条:先换行再缩,不小于 30px;行高按实际行数算
  const labelMaxW = W - 84 - labelLeft - 66; // 66 = 叉号 50 + 间距 16
  const rows = banList.map((b) => {
    const f = pFit(b, labelMaxW, 46, 40, 30, 0.04);
    const lh = f.fs * 1.12;
    const multi = f.lines.length > 1;
    const blockH = f.lines.length * lh;
    const rowH = multi ? Math.max(P_ROW, 18 + blockH + 30) : P_ROW;
    // 单行保持原位;多行时示意图和叉号对准文字块的中线
    const mid = multi ? 18 + blockH / 2 : 59;
    return { ...f, lh, multi, rowH, mid };
  });
  const rowTop: number[] = [];
  rows.reduce((y, r) => (rowTop.push(y), y + r.rowH), headH);

  // 整卡进场:从左向右展开 + 轻微右移到位;退场:向左滑出 + 淡出
  const cin = outQuint(P(0, 0, 0.55));
  // 退场在 end 前 0.04s 收完(参考作品 6.2s 收完、卡片 6.24s 卸载),卸载前最后一帧已经看不见,不闪
  const cout = Number.isFinite(dur) ? inCubic(pProg(t, dur - 0.04 - P_OUT / spd, P_OUT / spd)) : 0;
  const tx = pLerp(-40, 0, cin) - cout * 70;
  // 卡片高度随条目一条条长出来
  let h = headH;
  items.forEach((t0, i) => (h += rows[i].rowH * outQuint(P(t0, -0.05, 0.45))));
  const cardH = h + (h > headH ? 16 : 0);
  const fullH = headH + rows.reduce((a, r) => a + r.rowH, 0) + 16;

  // 计数:每条印章落下(否定开始 +0.12s)那一刻 +1,数字弹大再回落
  let nBanned = 0;
  let lastBan = -1;
  items.forEach((t0) => {
    if (t >= t0 + (P_BAN_DELAY + 0.12) / spd) {
      nBanned++;
      lastBan = t0 + (P_BAN_DELAY + 0.12) / spd;
    }
  });
  const cp = lastBan < 0 ? 0 : pClamp(1 - el(lastBan) / 0.3, 0, 1);

  return (
    <div
      className={`hud rlcx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由下面照搬的滑出淡出负责,不叠两层
      // 垫底板里「警示」用正红(照参考作品):主题的 --hud-alert 偏粉,压在深底板上不够狠
      // 右锚点从右边缘缩放(纵向保持中心),拉大往左长不往右冒出画;居中挪位时交给 hud.css
      style={{ ["--hud-acc" as string]: accent === "alert" ? "#ff3b30" : ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, transformOrigin: position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? "right center" : undefined }}
    >
      {/* 外框按最终高度占位,卡片从顶边往下长,锚点不会随生长上下漂 */}
      <div style={{ position: "relative", width: W, height: fullH, filter: bare ? BARE_SHADOW : undefined, zoom: fitX < 1 ? fitX : undefined }}>
        <div
          data-fx-role="group"
          style={{
            position: "absolute", left: 0, top: 0, width: W, height: cardH,
            borderRadius: 22, background: bare ? undefined : "rgba(17, 16, 20, 0.86)",
            boxShadow: bare ? undefined : "0 24px 60px rgba(0,0,0,0.35), inset 0 0 0 1.5px rgba(255,255,255,0.08)",
            overflow: "hidden", color: "#fff",
            opacity: 1 - cout,
            transform: `translateX(${tx.toFixed(2)}px)`,
            clipPath: `inset(0 ${((1 - cin) * 100).toFixed(3)}% 0 0 round 22px)`,
          }}
        >
          {/* 左侧强调竖条:从上往下长 */}
          <div
            style={{
              position: "absolute", left: 0, top: 0, width: 8, height: "100%", background: "var(--hud-acc)",
              transformOrigin: "top", transform: `scaleY(${outCubic(P(0, 0.05, 0.5)).toFixed(4)})`,
            }}
          />
          <div style={{ position: "absolute", left: 44, top: 36, right: 40, height: 120 + headExtra }}>
            {subEn && (
              <div style={{ fontFamily: P_MONO, fontSize: 20, letterSpacing: "0.42em", color: "var(--hud-acc)", fontWeight: 600, whiteSpace: "nowrap" }}>
                {/* 英文:逐字母淡入上浮 */}
                {pChars(subEn).map((ch, i) => {
                  const k = outCubic(P(0, 0.12 + i * 0.025, 0.35));
                  return (
                    <span key={i} style={{ display: "inline-block", opacity: k, transform: `translateY(${((1 - k) * 10).toFixed(2)}px)` }}>
                      {ch}
                    </span>
                  );
                })}
              </div>
            )}
            <div
              data-fx-role="label"
              style={{ marginTop: 8, fontSize: title.fs, fontWeight: 800, letterSpacing: "0.06em", lineHeight: 1.1, whiteSpace: "nowrap" }}
            >
              {/* 标题:逐字从下弹起(回弹);换行时字序接着往下数 */}
              {title.lines.map((line, li) => {
                const before = title.lines.slice(0, li).reduce((a, l) => a + Array.from(l).length, 0);
                return (
                  <div key={li}>
                    {pChars(line).map((ch, ci) => {
                      const p = P(0, 0.18 + (before + ci) * 0.07, 0.5);
                      return (
                        <span
                          key={ci}
                          style={{ display: "inline-block", opacity: pClamp(p * 2.5, 0, 1), transform: `translateY(${((1 - outBack(p, 1.6)) * 46).toFixed(2)}px)` }}
                        >
                          {ch}
                        </span>
                      );
                    })}
                  </div>
                );
              })}
            </div>
            <div
              style={{
                position: "absolute", right: 0, top: 4, fontFamily: P_MONO, fontSize: 22, color: `rgba(255,255,255,${bare ? 0.88 : 0.55})`,
                letterSpacing: "0.08em", opacity: outCubic(P(0, 0.4, 0.4)),
              }}
            >
              <b style={{ color: "var(--hud-acc)", fontWeight: 700, display: "inline-block", transform: `scale(${(1 + 0.45 * cp * cp).toFixed(3)})` }}>
                {nBanned}
              </b>{" "}
              / {n}
            </div>
          </div>
          {/* 分割线:从左往右划出 */}
          <div
            style={{
              position: "absolute", left: 44, right: 40, top: 172 + headExtra, height: 2, background: "rgba(255,255,255,0.14)",
              transformOrigin: "left", transform: `scaleX(${outQuint(P(0, 0.35, 0.7)).toFixed(4)})`,
            }}
          />
          {banList.map((_, i) => {
            const t0 = items[i];
            const tb = t0 + P_BAN_DELAY / spd; // 否定开始(出现后的间隔属于动作,随速度缩短)
            const pIn = P(t0, 0, 0.5);
            const kIn = outQuint(pIn);
            const sx = pShake(el(tb, 0.12), 7, 46, 7); // 印章落下那一刻这一行抖一下
            const dim = outCubic(P(tb, 0.08, 0.35));
            const kl = inOut(P(tb, 0.04, 0.24));
            const pb = P(tb, 0.02, 0.3);
            const kb = pb <= 0 ? 0 : pb < 0.33 ? pLerp(2.2, 0.88, outCubic(pb / 0.33)) : pLerp(0.88, 1, outBack((pb - 0.33) / 0.67, 2.2));
            const kind = demoList[i] ?? "";
            const r = rows[i];
            return (
              <div
                key={i}
                data-fx-role="item"
                style={{
                  position: "absolute", left: 44, right: 40, top: rowTop[i], height: r.rowH - 14,
                  opacity: pClamp(pIn * 2.2, 0, 1),
                  transform: `translateX(${((1 - kIn) * -36 + sx).toFixed(2)}px)`,
                }}
              >
                {hasDemo && kind && (
                  <div
                    style={{
                      position: "absolute", left: 0, top: r.mid - 49, width: 148, height: 98, borderRadius: 14, background: "#24232a",
                      overflow: "hidden", boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,0.08)",
                      transform: `scale(${pLerp(0.7, 1, outBack(P(t0, 0, 0.45), 1.4)).toFixed(4)})`,
                    }}
                  >
                    <PlateThumbArt kind={kind} uid={`${uid}r${i}`} t={t} t0={t0} dim={dim} spd={spd} />
                  </div>
                )}
                <div
                  style={{
                    position: "absolute", left: labelLeft + 2, top: -2, fontFamily: P_MONO, fontSize: 17, letterSpacing: "0.2em",
                    color: dim > 0 ? "var(--hud-acc)" : "#fff", opacity: bare ? 0.88 : dim > 0 ? 0.45 + 0.4 * dim : 0.45,
                  }}
                >
                  {String(i + 1).padStart(2, "0")}
                </div>
                <div
                  style={{
                    position: "absolute", left: labelLeft, top: 18 + (r.multi ? 0 : (46 - r.fs) * 0.6), fontSize: r.fs, fontWeight: 700,
                    letterSpacing: "0.04em", whiteSpace: "nowrap", lineHeight: r.multi ? `${r.lh}px` : undefined,
                  }}
                >
                  {r.lines.map((line, li) => {
                    // 每行各一道删除线,下一行紧跟上一行划(各错开 0.06s)
                    const k = li === 0 ? kl : inOut(P(tb, 0.04 + li * 0.06, 0.24));
                    return (
                      <div key={li} style={{ position: "relative", width: "fit-content" }}>
                        <span style={{ opacity: 1 - dim * (bare ? 0.12 : 0.5) }}>{line}</span>
                        {/* 文字删除线 */}
                        <div
                          style={{
                            position: "absolute", left: -6, right: -8, top: "52%", height: 6, borderRadius: 3, background: "var(--hud-acc)",
                            transformOrigin: "left", transform: `scaleX(${k.toFixed(4)})`,
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
                {/* 叉号印章:从 2.2 倍大旋着砸下,压过头再回弹 */}
                <div
                  style={{
                    position: "absolute", right: 0, top: r.mid - 25, width: 50, height: 50, borderRadius: "50%", background: "var(--hud-acc)",
                    boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
                    opacity: pClamp(pb * 4, 0, 1),
                    transform: `scale(${kb.toFixed(4)}) rotate(${((1 - outCubic(pb)) * -35).toFixed(2)}deg)`,
                  }}
                >
                  <svg width="50" height="50" viewBox="0 0 50 50" style={{ position: "absolute", left: 0, top: 0 }}>
                    <path d="M17 17 L33 33 M33 17 L17 33" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
                  </svg>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function RuleCard({ params, playToken }: EffectProps<RuleCardParams>) {
  const { position, text, subEn, bans, stepMs, accent } = params;
  const entered = useEnter(playToken);
  const t = useCardElapsed(params, playToken);
  const banList = bans.split("|").map((s) => s.trim()).filter(Boolean);
  const demoList = (params.demos ?? "").split("|").map((s) => s.trim());
  const at = (params.times ?? "").split("|").map((s) => parseFloat(s)).filter((n) => Number.isFinite(n));
  const showAt = (i: number) => (at.length === banList.length ? at[i] : 0.6 + (i * stepMs) / 1000);
  const hasDemo = demoList.some(Boolean);
  const plate = useEmph() === "plate";

  // 醒目 · 垫底板:整张换成「黑名单板」,动法逐拍照搬隔离 Opus 的一次性作品(见 RuleCardPlate)。
  // 只在开了垫底板时走这里,关着时下面的原版 DOM 一点不变
  if (plate) {
    return (
      <RuleCardPlate
        params={params}
        t={t}
        banList={banList}
        demoList={demoList}
        showAt={showAt}
      />
    );
  }

  return (
    <div
      className={`hud rlc hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div
        data-fx-role="group"
        className="rlc-box"
        style={{ transition: "none", opacity: clamp01(t / 0.55), transform: `translateY(${((1 - easeOut(clamp01(t / 0.65))) * 24).toFixed(1)}px)` }}
      >
        <div data-fx-role="item" className="rlc-main">
          <span className="rlc-check">✓</span>
          <span className="rlc-text">{text}</span>
        </div>
        {subEn && <div data-fx-role="item" className="rlc-sub" data-small-text="subEn">{subEn}</div>}
        {banList.length > 0 && (
          <div className="rlc-bans">
            {banList.map((b, i) => (
              <span
                data-fx-role="item" className="rlc-ban"
                key={i}
                style={{
                  transition: "none",
                  opacity: clamp01((t - showAt(i)) / 0.4),
                  transform: `translateY(${((1 - easeOut(clamp01((t - showAt(i)) / 0.45))) * 14).toFixed(1)}px)`,
                }}
              >
                <i>✗</i>
                <s>{b}</s>
              </span>
            ))}
          </div>
        )}
        {hasDemo && (
          <div className="rlc-demos">
            {banList.map((_, i) => (
              <BanDemo key={i} kind={demoList[i] ?? ""} since={t - showAt(i)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export const ruleCardDef: EffectDef<RuleCardParams> = {
  id: "rule-card",
  vTier: "half",
  name: "RuleCard",
  description: "规则卡 · 大绿勾主张 + 划掉的红色禁区",
  tags: ["对撞并置", "逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    vTier: "half", // 竖版默认半让:这张卡挂在画面中间,不让就压脸
    text: "绿勾写主张",
    subEn: "EN NOTE HERE",
    bans: "划掉项一|划掉项二|划掉项三",
    stepMs: 500,
    demos: "",
    times: "",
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
        { label: "左上", value: "top-left" },
      ],
    },
    { key: "text", label: "主张(2-6 字)", type: "text" },
    { key: "subEn", label: "英文小注", type: "text" },
    { key: "bans", label: "禁区(| 分隔)", type: "text" },
    { key: "stepMs", label: "禁区弹入间隔(卡点用)", type: "range", min: 200, max: 3000, step: 100, unit: "ms" },
    { key: "demos", label: "禁区小样本(| 分隔:blob 蓝紫渐变 / text 渐变字 / cards 卡片堆;精修版下也可填图标名/emoji/图片地址;空=不放)", type: "text" },
    { key: "times", label: "每个禁区出现的秒(| 分隔,踩台词开口;空=按间隔)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    EMPH_CONTROL,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: RuleCard,
};

import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, EMPH_CONTROL, useEmph, usePlateBare } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";
import { motionControl, withMotion } from "./motion";
import { useStageRatio } from "../../stage";

export interface SectionHeadParams {
  theme: "dark" | "light";
  position: "top-left" | "top-right" | "left" | "right";
  /** 章编号(空=段头模式;填 01/02 变章头大编号) */
  num?: string;
  /** mono 英文小标签(全大写,段意英译,如 POWERED DOWN / TRULY SCARCE) */
  en: string;
  /** 中文标题,*重点词* 用强调色点亮 */
  zh: string;
  /** 论点行(可空):标题下的一句话论点 */
  sub?: string;
  /** 论点行出现秒数(距卡片 start,0=跟标题一起) */
  subAt?: number;
  /** 来源行(可空):mono 小字出处,如 SOURCE · OPENAI 官方 · 2026.6 */
  src?: string;
  /** 尺寸:l=段头/章头,s=块级小标题(钉在证据块上方,块讲完一起退场) */
  size?: "l" | "s";
  /** 投影:none 无 · soft 柔和 · hard 硬投影 · outline 深色描边 */
  shadow?: "none" | "soft" | "hard" | "outline";
  /** 进场动法:rise 上浮(原版) / slide 从竖条后抽出 / focus 虚焦收拢 / punch 重点词弹;缺省 = rise */
  motion?: "rise" | "slide" | "focus" | "punch";
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 时间轴注入(编辑台/导出),subAt 卡点用 */
  __t?: number;
  __start?: number;
}

/** 行内 *重点词* 用强调色点亮 */
function renderMark(text: string) {
  return text
    .split(/(\*[^*]+\*)/)
    .filter(Boolean)
    .map((seg, i) =>
      seg.startsWith("*") && seg.endsWith("*") ? (
        <i className="shd-kw" key={i}>
          {seg.slice(1, -1)}
        </i>
      ) : (
        <span key={i}>{seg}</span>
      ),
    );
}

/**
 * 段头三件套(段落语法的地基):竖色条 + mono 英文小标签 + 中文标题,
 * 从段落第一句常驻到最后一句;可选论点行(晚点进场)和 mono 来源行。
 * 填 num 变"章头模式":大编号立在左侧(01 TOKEN COST 式)。
 * 编排规则:end = 段尾秒,讲过让位填 dimAt;段内其他卡与它同段同色。
 */
function SectionHeadClassic({ params, playToken }: EffectProps<SectionHeadParams>) {
  const { position, num, en, zh, sub, subAt, src, size, accent } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params, playToken);
  const subOn = elapsed >= (subAt ?? 0);
  const motion = params.motion ?? "rise";

  return (
    <div
      className={`hud shd shd-m-${motion} ${size === "s" ? "shd--s" : ""} hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div data-fx-role="group" className="shd-box">
        {num && <div className="shd-num">{num}</div>}
        <div className="shd-main">
          <div className="shd-row">
            <span className="shd-bar" />
            <span className="shd-en" data-small-text="en">{en}</span>
            {src && <span className="shd-src" data-small-text="src">{src}</span>}
          </div>
          <div data-fx-role="label" className="shd-zh">{renderMark(zh)}</div>
          {sub && <div className={`shd-sub ${subOn ? "is-on" : ""}`}>{renderMark(sub)}</div>}
        </div>
      </div>
    </div>
  );
}

/* ───────── 垫底板版:逐帧照搬参考作品 board.html 的 renderAt(t) ─────────
   全部画面是卡片秒数 t 的纯函数(导出逐帧确定);只用行内样式,不吃 hud.css 的 .shd-* 规则。 */
const PL_INK = "#F7F3EE";
const PL_OUT = 0.3; // 退场时长(s)
const PL_GLYPHS = "ABCDEFGHJKLMNPRSTVWXYZ#/+";
const plClamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const plProg = (t: number, s: number, d: number) => plClamp((t - s) / d, 0, 1);
const plOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const plOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const plInCubic = (x: number) => x * x * x;
const plInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** 0→1 阻尼弹簧,x 单位秒 */
function plSpring(x: number, k: number, z: number) {
  if (x <= 0) return 0;
  const d = z * k;
  const wd = k * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-d * x) * (Math.cos(wd * x) + (d / wd) * Math.sin(wd * x));
}
function plHash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** mono 字串逐字解码定格:每个字 st0+i*gap 开始乱码 0.22s 后落定 */
function plDecode(text: string, t: number, st0: number, gap: number, seed: number) {
  return Array.from(text).map((real, i) => {
    if (real === " ") return <span key={i} style={{ display: "inline-block" }}>{" "}</span>;
    const p = plProg(t, st0 + i * gap, 0.22);
    let ch = real;
    let op = 1;
    if (p <= 0) op = 0;
    else if (p < 1) {
      ch = PL_GLYPHS[Math.floor(plHash(seed + i * 17 + Math.floor(t * 30)) * PL_GLYPHS.length)];
      op = 0.35 + 0.65 * p;
    }
    return (
      <span key={i} style={{ display: "inline-block", opacity: op }}>
        {ch}
      </span>
    );
  });
}

/** 把 "*重点词*" 拆成段 */
function plSegments(text: string) {
  return text
    .split(/(\*[^*]+\*)/)
    .filter(Boolean)
    .map((seg) => (seg.startsWith("*") && seg.endsWith("*") ? { key: true, s: seg.slice(1, -1) } : { key: false, s: seg }));
}

/* ── 安全区排版:卡宽不越过人脸线(横版)/不出画(竖版);标题先换行(最多两行)再缩字号 ──
   字宽用估算(导出逐帧确定,不靠测量),估算偏差靠 PL_SAFE 留余量。 */
const PL_SAFE = 0.96;
const PL_FACE_X = 700; // 横版人脸左缘约 720,卡不越过这条线(右锚点对称)
const PL_V_MARGIN = 48; // 竖版左右至少留的边
const plIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const plIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 一个字的估算宽度(em):全角 1,拉丁大写/数字 0.66,小写 0.56,空格 0.3,其他 0.4 */
function plCharEm(c: string) {
  if (plIsWide(c)) return 1;
  if (c === " ") return 0.3;
  if (/[A-Z0-9]/.test(c)) return 0.66;
  if (/[a-z]/.test(c)) return 0.56;
  return 0.4;
}
const plTextEm = (s: string, spacing: number) => Array.from(s).reduce((w, c) => w + plCharEm(c) + spacing, 0);
/** mono 字串宽(em):每字 0.62 + 字距;中文等全角字按 1(标签/来源里写中文时不低估、不出画) */
const plMonoEm = (s: string, spacing: number) => Array.from(s).reduce((w, c) => w + (plIsWide(c) ? 1 : 0.62) + spacing, 0);

/** 卡片(缩放前 CSS 像素)最大宽:按画幅、锚点、卡片大小、水平偏移推算。
 *  横版人脸线只按默认位置(offsetX=0)、默认大小(scale=1)算:手动拖开卡宽锁住只平移,不再越拖越窄;
 *  主动拉大就真的变大(盖脸是用户自己选的);只有防出画(离边 PL_V_MARGIN)按真实 scale / offsetX 算。 */
function plMaxWidth(ratio: string, position: string, scale: number, ox: number) {
  const SW = ratio === "v" ? 1080 : 1920;
  const right = position.includes("right");
  const face = ratio === "v" ? PL_V_MARGIN : SW - PL_FACE_X; // 右锚点时卡左缘不过这条线(左锚点对称)
  const v = ratio === "v"; // 竖版那条本来就是防出画,照真实大小和位置算
  return Math.min(plWidthWithin(SW, right, v ? scale : 1, v ? ox : 0, face), plWidthWithin(SW, right, scale, ox, PL_V_MARGIN));
}

/** 卡的远端边不越过离画面边 limit 的那条线时,允许的最大宽 */
function plWidthWithin(SW: number, right: boolean, scale: number, ox: number, limit: number) {
  const edge = 120; // .hud-anchor 左右锚点离边 120px
  const s = Math.max(0.2, scale);
  if (!right) {
    // 左锚点:transform-origin 在左边,左缘 = 120 + ox,宽按 s 放大
    return (SW - limit - edge - ox) / s;
  }
  // 右锚点:新动效里 transform-origin 在右边,右缘固定 = SW-120+ox,左缘 = 右缘 − W·s
  return (SW - edge + ox - limit) / s;
}

type PlChar = { c: string; key: number }; // key = 重点词段序号,-1 = 普通字
/** 标题拆行:能一行就一行;否则在最均衡、且尽量不拆重点词/英文词的地方断成两行 */
function plBreakTitle(chars: PlChar[], spacing: number) {
  const w = chars.map((ch) => plCharEm(ch.c) + spacing);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; maxW: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < chars.length; i++) {
    acc += w[i - 1];
    const a = chars[i - 1];
    const b = chars[i];
    if (plIsWord(a.c) && plIsWord(b.c)) continue; // 英文单词不拆
    if (/[，。、！？：；,.!?:;）)」』》]/.test(b.c)) continue; // 标点不放行首
    const maxW = Math.max(acc, total - acc);
    const inKey = a.key >= 0 && a.key === b.key;
    const cost = maxW * (inKey ? 1.25 : 1) * (b.c === " " || a.c === " " ? 0.98 : 1);
    if (!best || cost < best.cost) best = { at: i, maxW, cost };
  }
  return { total, two: best };
}
/** 兜底:最小字号仍放不下两行时,按宽度贪心折成更多行(宁可多一行也不出画) */
function plGreedy(chars: PlChar[], spacing: number, maxEm: number) {
  const lines: number[] = [];
  let acc = 0;
  chars.forEach((ch, i) => {
    const cw = plCharEm(ch.c) + spacing;
    if (i > 0 && acc + cw > maxEm) {
      lines.push(i);
      acc = 0;
    }
    acc += cw;
  });
  return lines;
}

function SectionHeadPlate({ params, playToken }: EffectProps<SectionHeadParams>) {
  const bare = usePlateBare(); // 新动效·无底板:不画深色卡身和底部淡轨道,主色脊线/编号/重点词底条都保留,灰字提亮
  const { position, num, en, zh, sub, subAt, src, size, accent } = params;
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡内时间 t = 真实时间 × spd;论点行卡点 subAt 与退场仍按真实秒数
  const t = tRaw * spd;
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const end = (params as { __end?: number }).__end;
  const dur = typeof end === "number" ? end - (params.__start ?? 0) : null;
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.blue;
  const u = size === "s" ? 0.6 : 1; // 小号整体按比例缩
  const px = (n: number) => `${n * u}px`;

  // ── 排版:先算可用宽,再定标题行和字号 ──
  const extra = params as { scale?: number; __scale?: number };
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const maxW = plMaxWidth(vertical ? "v" : "h", position, cardScale, params.offsetX ?? 0) * PL_SAFE;
  const padX = 96 * u;
  const segs = plSegments(zh);
  const chars: PlChar[] = [];
  let kSeg = 0;
  segs.forEach((sg) => {
    const key = sg.key ? kSeg++ : -1;
    Array.from(sg.s).forEach((c) => chars.push({ c, key }));
  });
  const TS = 0.04; // 标题字距 0.02em + 遮罩内边距 0.02em
  const brk = plBreakTitle(chars, TS);
  const numEm = num ? plTextEm(num, 0) * 0.95 : 0;
  const F0 = 92 * u;
  const FMIN = Math.min(44, F0);
  const availAt = (F: number) => maxW - padX - (num ? numEm * F * (110 / 92) + 28 * u : 0);
  let titleF = FMIN;
  let breaks: number[] | null = null;
  // 只差一点放不下一行时(缩到 88% 以内能放下),微缩字号比把短标题拆成两行好看
  for (let F = F0; F >= F0 * 0.88 && !breaks; F -= 1) {
    if (brk.total * F <= availAt(F)) { titleF = F; breaks = []; }
  }
  for (let F = F0; F >= FMIN && !breaks; F -= 1) {
    const av = availAt(F);
    if (brk.total * F <= av) { titleF = F; breaks = []; break; }
    if (brk.two && brk.two.maxW * F <= av) { titleF = F; breaks = [brk.two.at]; break; }
  }
  if (!breaks) breaks = brk.two && brk.two.maxW * FMIN <= availAt(FMIN) ? [brk.two.at] : plGreedy(chars, TS, availAt(FMIN) / FMIN);
  const avail = availAt(titleF); // 文字列可用宽(px)
  const numF = titleF * (110 / 92);

  // 论点行:放不下先缩(不小于 18),再不行就换行
  const subEmW = sub ? plTextEm(sub.replace(/\*/g, ""), 0.02) : 0;
  const subF = sub ? Math.max(Math.min(18, 34 * u), Math.min(34 * u, avail / subEmW)) : 34 * u;
  const subWrap = sub ? subEmW * subF > avail : false;
  // 标签行:圆点 + EN + 细线(+ 来源);放不下时来源另起一行,细线缩短,EN 再缩字号
  const SRC_F = Math.max(18, 14 * u);
  const enEm = plMonoEm(en, 0.32);
  const srcEm = src ? plMonoEm(src, 0.14) : 0;
  const rowFixed = (10 + 18 + 18) * u;
  let ruleW = 120 * u;
  let enF = 20 * u;
  const srcInline = !!src && rowFixed + enEm * enF + ruleW + 18 * u + srcEm * SRC_F <= avail;
  if (rowFixed + enEm * enF + ruleW > avail) ruleW = 40 * u;
  if (rowFixed + enEm * enF + ruleW > avail) enF = Math.max(14, (avail - rowFixed - ruleW) / enEm);
  const srcWrap = !!src && !srcInline && srcEm * SRC_F > avail;

  // 退场:最后 0.3s 由右往左收、左滑、淡出
  const ex = dur == null ? 0 : plInCubic(plProg(t, dur * spd - PL_OUT, PL_OUT));
  // 卡片:左→右擦开 + 弹簧滑入 + 停留时慢呼吸浮动
  const wipeIn = plOutExpo(plProg(t, 0, 0.55));
  const rightCut = plClamp((1 - wipeIn) * 100 + ex * 100, 0, 100);
  const hold = t > 1.4 ? Math.sin(((t - 1.4) * Math.PI * 2) / 5.2) * 1.5 : 0;
  const slide = (1 - plSpring(t, 14, 0.72)) * -36 + ex * -60;
  // 竖色条先长出来
  const spine = plOutExpo(plProg(t, 0, 0.35));
  // 圆点弹出 + 循环扩散的环
  const dot = plSpring(t - 0.15, 18, 0.45);
  const cyc = ((((t - 1.2) % 2.4) + 2.4) % 2.4) / 2.4;
  const ringOp = t > 1.2 ? (1 - cyc) * 0.8 : 0;
  // 标签后的细线划出
  const rule = plOutExpo(plProg(t, 0.45, 0.6));

  // 标题:逐字从遮罩里弹簧升起(换行后序号接着数);重点词在全部字出发后晚半拍变色+弹一下,再划出底条
  const keyStart0 = 0.34 + Math.max(0, chars.length - 1) * 0.07 + 0.33;
  const maskStyle = {
    display: "inline-block",
    overflow: "hidden",
    verticalAlign: "bottom",
    padding: "0 0.01em 0.08em",
    marginBottom: "-0.08em",
    position: "relative" as const,
    zIndex: 1,
  };
  const riseChar = (c: string, ci: number, keyK: number | null) => {
    const k = plSpring(t - (0.34 + ci * 0.07), 16, 0.78);
    const shown = c === " " ? " " : c;
    return (
      <span key={ci} style={maskStyle}>
        <span style={{ display: "inline-block", position: "relative", transform: `translate(0,${((1 - k) * 105).toFixed(2)}%)` }}>
          {shown}
          {keyK != null && (
            <span style={{ position: "absolute", left: 0, top: 0, color: acc, opacity: keyK }}>{shown}</span>
          )}
        </span>
      </span>
    );
  };
  // 按行切,再把每行里连续的同类字并成一块(重点词跨行时两行各自一块,同一节奏)
  const cuts = [0, ...breaks, chars.length];
  const titleLines = cuts.slice(0, -1).map((from, li) => {
    const to = cuts[li + 1];
    const pieces: { key: number; from: number; to: number }[] = [];
    for (let i = from; i < to; i++) {
      const last = pieces[pieces.length - 1];
      if (last && last.key === chars[i].key) last.to = i + 1;
      else pieces.push({ key: chars[i].key, from: i, to: i + 1 });
    }
    return pieces.map((pc) => {
      const idx = Array.from({ length: pc.to - pc.from }, (_, j) => pc.from + j);
      if (pc.key < 0) return idx.map((i) => riseChar(chars[i].c, i, null));
      const ks = keyStart0 + pc.key * 0.12;
      const kc = plOutCubic(plProg(t, ks, 0.3));
      const sc = 1 + Math.sin(plProg(t, ks, 0.38) * Math.PI) * 0.06;
      const bar = plOutExpo(plProg(t, ks + 0.08, 0.5));
      const shS = ks + 0.85; // 底条走光:每 3.2s 扫一次
      const sh = ((((t - shS) % 3.2) + 3.2) % 3.2) / 3.2;
      const shP = t > shS ? plInOut(plClamp(sh / 0.35, 0, 1)) : 0;
      return (
        <span key={`k${pc.from}`} style={{ position: "relative", display: "inline-block", transform: `scale(${sc.toFixed(4)})`, transformOrigin: "left bottom" }}>
          <span
            style={{
              position: "absolute", left: "0.04em", right: "0.02em", bottom: "0.06em", height: "0.2em",
              background: acc, transformOrigin: "left center", zIndex: 0, borderRadius: 2, overflow: "hidden",
              transform: `scaleX(${bar.toFixed(4)})`, opacity: 0.28,
            }}
          >
            <span
              style={{
                position: "absolute", top: 0, bottom: 0, width: "40%", left: `${(-40 + shP * 140).toFixed(2)}%`,
                background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.55), rgba(255,255,255,0))",
                opacity: t > shS && sh < 0.35 ? 1 : 0,
              }}
            />
          </span>
          {idx.map((i) => riseChar(chars[i].c, i, kc))}
        </span>
      );
    });
  });

  // 章编号(可选):和标题同一套弹簧,略早一拍
  const numK = plSpring(t - 0.28, 16, 0.78);
  // 论点行(可选):标题落定后(或 subAt 卡点)整行从遮罩升起
  const subStart = Math.max((subAt ?? 0) * spd, keyStart0 + 0.2);
  const subK = plSpring(t - subStart, 16, 0.78);
  // 底部细线:参考作品里写了进度填充,但填充条没给宽度、成片里看不见,只剩这条淡轨道,照成片搬
  const progOp = plOutCubic(plProg(t, 0.8, 0.4));
  const srcEl = src && (
    <div
      style={{
        fontFamily: '"SF Mono", Menlo, Monaco, monospace', fontSize: SRC_F, fontWeight: 500, letterSpacing: "0.14em",
        color: bare ? "rgba(255,240,230,0.85)" : "rgba(255,240,230,0.5)", whiteSpace: srcWrap ? "normal" : "nowrap",
        ...(srcInline ? null : { marginTop: px(14), maxWidth: avail }),
      }}
    >
      {plDecode(src, t, 0.6, 0.02, 997)}
    </div>
  );

  return (
    // 有终点时退场由自己收(擦除+左滑+淡出),行内 opacity:1 盖掉 hud.css 通用的 [data-outro] .hud 淡出,免得叠两层提前变淡
    // 右侧锚点从右边缘放大(右缘固定往左长);换卡居中时交给 CSS 的中心缩放
    <div className={`hud hud-anchor hud-anchor--${position}`} style={{ ...offsetVars(params), ...(dur != null ? { opacity: 1 } : null), ...(position.includes("right") && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}>
      <div
        style={{
          position: "relative",
          fontFamily: 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)',
          clipPath: `inset(-40px ${rightCut}% -40px -40px)`,
          transform: `translate(${slide.toFixed(2)}px,${hold.toFixed(3)}px)`,
          opacity: 1 - ex,
          filter: bare ? BARE_SHADOW : undefined,
        }}
      >
        <div
          style={{
            position: "absolute", inset: 0, display: bare ? "none" : undefined,
            background: "linear-gradient(135deg, rgba(22,20,24,0.90) 0%, rgba(14,13,16,0.84) 100%)",
            border: "1px solid rgba(255,255,255,0.08)", borderRadius: 6,
            boxShadow: "0 18px 50px rgba(0,0,0,0.28), 0 2px 8px rgba(0,0,0,0.18)",
          }}
        />
        <div
          style={{
            position: "absolute", left: 0, top: 0, bottom: 0, width: px(6), background: acc,
            borderRadius: "6px 0 0 6px", transformOrigin: "center top", transform: `scaleY(${spine.toFixed(4)})`,
          }}
        />
        <div style={{ position: "relative", display: "flex", alignItems: "center", gap: px(28), padding: `${px(30)} ${px(52)} ${px(38)} ${px(44)}` }}>
          {num && (
            <div style={{ overflow: "hidden", paddingBottom: "0.04em", fontSize: numF, fontWeight: 800, lineHeight: 1, color: acc, fontVariantNumeric: "tabular-nums", flex: "none" }}>
              <div style={{ transform: `translate(0,${((1 - numK) * 105).toFixed(2)}%)` }}>{num}</div>
            </div>
          )}
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: px(18), height: Math.max(26 * u, SRC_F * 1.3) }}>
              <div style={{ position: "relative", width: px(10), height: px(10), borderRadius: "50%", background: acc, flex: "none", transform: `scale(${dot.toFixed(4)})` }}>
                <div
                  style={{
                    position: "absolute", left: "50%", top: "50%", width: px(10), height: px(10), margin: `${px(-6)} 0 0 ${px(-6)}`,
                    border: `1px solid ${acc}`, borderRadius: "50%",
                    transform: `scale(${(1 + cyc * 1.1).toFixed(3)})`, opacity: +ringOp.toFixed(3),
                  }}
                />
              </div>
              <div style={{ fontFamily: '"SF Mono", Menlo, Monaco, monospace', fontSize: enF, fontWeight: 600, letterSpacing: "0.32em", color: bare ? "rgba(255,240,230,0.9)" : "rgba(255,240,230,0.78)", whiteSpace: "nowrap" }}>
                {plDecode(en, t, 0.22, 0.035, 0)}
              </div>
              <div
                style={{
                  height: 1, width: ruleW, flex: "none", background: `linear-gradient(90deg, ${acc}, transparent)`, opacity: 0.9,
                  transformOrigin: "left center", transform: `scaleX(${rule.toFixed(4)})`,
                }}
              />
              {srcInline && srcEl}
            </div>
            <div style={{ position: "relative", marginTop: px(16), fontSize: titleF, lineHeight: 1.08, fontWeight: 700, color: PL_INK, letterSpacing: "0.02em", whiteSpace: "nowrap" }}>
              {titleLines.map((ln, li) => (
                <div key={li}>{ln}</div>
              ))}
            </div>
            {sub && (
              <div style={{ ...maskStyle, display: "block", marginTop: px(14), marginBottom: 0, maxWidth: avail }}>
                <div
                  style={{
                    fontSize: subF, fontWeight: 600, lineHeight: 1.3, letterSpacing: "0.02em", color: bare ? "rgba(247,243,238,0.9)" : "rgba(247,243,238,0.78)",
                    whiteSpace: subWrap ? "normal" : "nowrap", transform: `translate(0,${((1 - subK) * 105).toFixed(2)}%)`,
                  }}
                >
                  {plSegments(sub).map((sg, i) => (
                    <span key={i} style={sg.key ? { color: acc, fontWeight: 700 } : undefined}>{sg.s}</span>
                  ))}
                </div>
              </div>
            )}
            {!srcInline && srcEl}
          </div>
        </div>
        <div style={{ position: "absolute", left: px(44), right: px(52), bottom: px(18), height: px(2), background: "rgba(255,255,255,0.08)", opacity: bare ? 0 : progOp }} />
      </div>
    </div>
  );
}

/** 醒目=垫底板时换成 SectionHeadPlate(逐帧动画版);其余情况原卡原样 */
function SectionHead(props: EffectProps<SectionHeadParams>) {
  return useEmph() === "plate" ? <SectionHeadPlate {...props} /> : <SectionHeadClassic {...props} />;
}

export const sectionHeadDef: EffectDef<SectionHeadParams> = {
  id: "section-head",
  name: "SectionHead",
  description: "段头三件套 · 竖色条+EN标签+中文标题,段落常驻;填编号变章头",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "top-left",
    num: "",
    en: "EN MONO LABEL",
    zh: "段落标题 · *重点词*换色",
    sub: "",
    subAt: 0,
    src: "",
    size: "l",
    accent: "blue",
    shadow: "none",
    motion: "rise",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "左上", value: "top-left" },
        { label: "右上", value: "top-right" },
        { label: "左中", value: "left" },
        { label: "右中", value: "right" },
      ],
    },
    { key: "num", label: "章编号(空=段头;填 01/02 变章头大编号)", type: "text" },
    { key: "en", label: "英文小标签(全大写 mono,段意英译)", type: "text" },
    { key: "zh", label: "中文标题(*重点词*换色)", type: "text" },
    { key: "sub", label: "论点行(可空)", type: "text" },
    { key: "subAt", label: "论点行出现秒数(卡点用)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "src", label: "来源行(可空,SOURCE·出处·日期)", type: "text" },
    {
      key: "size",
      label: "尺寸",
      type: "select",
      options: [
        { label: "大 · 段头/章头", value: "l" },
        { label: "小 · 块级标题(钉在证据块上方)", value: "s" },
      ],
    },
    { key: "accent", label: "段落语义色", type: "select", options: ACCENT_OPTIONS },
    EMPH_CONTROL,
    motionControl([
      { label: "上浮(原版)", value: "rise" },
      { label: "抽出 · 标签和标题从竖条后面横着抽出来", value: "slide" },
      { label: "虚焦 · 标题从模糊、字距撑开收拢对焦", value: "focus" },
      { label: "重点词弹 · 标题先出,重点词放大弹一下再划线", value: "punch" },
    ]),
    ...OFFSET_CONTROLS,
  ],
  Component: withMotion(SectionHead, "rise"),
};

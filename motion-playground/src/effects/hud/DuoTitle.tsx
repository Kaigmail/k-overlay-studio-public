import { useId } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { useEmph, EMPH_CONTROL } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface DuoTitleParams {
  theme: "dark" | "light";
  position: "top-left" | "top-right" | "left" | "right";
  /** mono 英文小标(全大写,前面带一截 accentA 短横),如 COST VS STABILITY */
  en: string;
  /** 第一行标题:chip 模式=黑底彩字;ink 模式默认墨色,*词* 上 accentA 色 */
  line1: string;
  /** 第二行标题:chip 模式=彩底黑字;ink 模式默认墨色,*词* 上 accentB 色 */
  line2: string;
  /** 版式:chip=双色块(黑底彩字/彩底黑字) · ink=彩字(无色块,靠字色区分) */
  mode: "chip" | "ink";
  /** 主强调色(第一行/kicker 短横) */
  accentA: string;
  /** 副强调色(第二行/下划线) */
  accentB: string;
  /** 渐变:第二行色块用 A→B 双色渐变(参考片的渐变色块) */
  grad?: boolean;
  /** 色块形状:sharp 方角 · soft 圆角 · pill 药丸 · slant 斜切 */
  chipShape?: "sharp" | "soft" | "pill" | "slant";
  /** 色块外围的装饰虚线框:none 不要 · dash 横杠虚线 · dot 点点虚线 */
  chipDeco?: "none" | "dash" | "dot";
  /** 第一块的底色:ink 黑底 · paper 白底 · accent A色底 · none 无底(只有字) */
  chip1Bg?: "ink" | "paper" | "accent" | "none";
  /** 投影:none 无 · soft 柔和 · hard 硬投影 · outline 深色描边 */
  shadow?: "none" | "soft" | "hard" | "outline";
  /** 标题下的灰色小注(可空,*词* 上 accentA 色) */
  note?: string;
  /** 小注出现秒数(距卡片 start,0=跟标题一起) */
  noteAt?: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
}

/** 行内 *重点词* 换成强调色 */
function mark(text: string) {
  return (text ?? "")
    .split(/(\*[^*]+\*)/)
    .filter(Boolean)
    .map((seg, i) =>
      seg.startsWith("*") && seg.endsWith("*") ? (
        <i className="dtt-kw" key={i}>
          {seg.slice(1, -1)}
        </i>
      ) : (
        <span key={i}>{seg}</span>
      ),
    );
}

/**
 * 双色块标题(Levi 式开章标题):mono 英文小标 + 两行大标题 + 短线句点收尾。
 * chip 模式两行各占一个色块(第一行黑底彩字/第二行彩底黑字),一卡一对强调色,
 * 逐卡换色对让整片自动变色;ink 模式无色块,彩字更轻。
 */
function DuoTitleClassic({ params, playToken }: EffectProps<DuoTitleParams>) {
  const { position, en, line1, line2, mode, accentA, accentB, grad, note, noteAt } = params;
  const { chipShape, chipDeco, chip1Bg } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params, playToken);
  const noteOn = elapsed >= (noteAt ?? 0);
  // 渐变描边要唯一 id,同屏多张卡才不会互相串色
  const gid = `dtt-g-${useId().replace(/[:]/g, "")}`;

  return (
    <div
      className={`hud dtt dtt--${mode}${grad ? " dtt--grad" : ""} hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      data-shape={chipShape ?? "sharp"}
      data-deco={chipDeco ?? "none"}
      data-chip1={chip1Bg ?? "ink"}
      style={{
        ["--dtt-a" as string]: ACCENT_VAR[accentA] ?? "var(--hud-orange)",
        ["--dtt-b" as string]: ACCENT_VAR[accentB] ?? "var(--hud-teal)",
        ...offsetVars(params),
      }}
    >
      <div className="dtt-kick">
        <span data-fx-role="decoration" className="dtt-dash" />
        <span className="dtt-en" data-small-text="en">{en}</span>
      </div>
      <div className="dtt-l dtt-l1">
        <span data-fx-role="label" className="dtt-chip">{mark(line1)}</span>
      </div>
      <div className="dtt-l dtt-l2">
        <span data-fx-role="label" className="dtt-chip">{mark(line2)}</span>
      </div>
      {/* 收尾横线:一根横平的渐变直线,末端一枚空心圆环
          (刻意做成横平竖直,不用斜的装饰) */}
      <svg className="dtt-arc" viewBox="0 0 248 26" fill="none" aria-hidden>
        <defs>
          {/* 必须用 userSpaceOnUse:直线的包围盒高度为 0,默认的 objectBoundingBox
              会退化成一个空盒子,渐变直接画不出来(线会整根消失) */}
          <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1="3" y1="13" x2="212" y2="13">
            <stop offset="0" stopColor="var(--dtt-a)" stopOpacity="0.12" />
            <stop offset="0.55" stopColor="var(--dtt-a)" stopOpacity="0.85" />
            <stop offset="1" stopColor="var(--dtt-b)" stopOpacity="1" />
          </linearGradient>
        </defs>
        <path
          className="dtt-arc-p"
          d="M3 13 L 212 13"
          stroke={`url(#${gid})`}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle className="dtt-arc-r" cx="222" cy="13" r="5.2" stroke="var(--dtt-b)" strokeWidth="2" opacity="0.55" />
        <circle className="dtt-arc-d" cx="222" cy="13" r="2.1" fill="var(--dtt-b)" />
      </svg>
      {note && <div className={`dtt-note ${noteOn ? "is-on" : ""}`}>{mark(note)}</div>}
    </div>
  );
}

/* ───────── 醒目 · 垫底板:逐帧照搬隔离 Opus 参考作品 board.html 的 renderAt(t) ─────────
   画面:SO 小标(短横 + 字) + 两条色块(橙/绿),色块从左擦开、整条弹簧落位带一点斜,
   字逐个弹起,重点词后到:黑底条横向砸出、词变亮色并弹一下;最后一道走光;
   停留时整条慢慢浮动,重点词微微呼吸;退场向左收、字往下掉。
   参考作品里写死的内容/时刻换成参数:内容变长时先换行(一条拆成两条色块)再缩字号,
   卡宽不越过人脸线(横版)/不出画(竖版);各拍时刻按参考作品里「相对上一拍」的间隔推出来,
   参考内容正好落在原时刻。 */
const DP_INK = "#17120E";
const DP_F0 = 64; // 参考作品色块字号;色块高/内边距/重点词底条都按 字号/64 等比
const DP_FMIN = 44;
const DP_SAFE = 0.96;
const DP_FACE_X = 700; // 横版人脸左缘约 720,卡不越过这条线(右锚点对称)
const DP_V_MARGIN = 48; // 竖版左右至少留的边
const DP_OUT = 0.3; // 参考作品 T_END − T_OUT
const DP_INDENT = 42; // 第二行色块比第一行右缩(参考 b2.left − b1.left)
const DP_GAP = 14; // 色块之间、小标和色块之间的竖向间隔
/** 参考作品用的是更艳的绿;其余强调色用编辑台色板,重点词字色取同色提亮 */
const DP_VIVID: Record<string, { slab: string; word: string }> = {
  green: { slab: "#1FC27A", word: "#3BE394" },
};
function dpColors(key: string) {
  const v = DP_VIVID[key];
  if (v) return v;
  const c = ACCENT_VAR[key] ?? ACCENT_VAR.orange;
  return { slab: c, word: `color-mix(in srgb, ${c} 78%, white)` };
}

// ---- 参考作品的缓动/弹簧,原样搬 ----
const dpClamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const dpProg = (t: number, a: number, b: number) => Number.isFinite(a) ? dpClamp((t - a) / (b - a)) : 0;
const dpOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const dpOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const dpInCubic = (x: number) => x * x * x;
const dpInOutSine = (x: number) => -(Math.cos(Math.PI * x) - 1) / 2;
/** 阻尼弹簧 0→1,dt 秒 */
function dpSpring(dt: number, freq: number, damp: number) {
  if (dt <= 0) return 0;
  const w = 2 * Math.PI * freq;
  return 1 - Math.exp(-damp * w * dt) * Math.cos(w * Math.sqrt(1 - damp * damp) * dt);
}

// ---- 排版:字宽估算(导出逐帧确定,不靠测量),偏差靠 DP_SAFE 留余量 ----
type DpUnit = { sp: true } | { sp: false; c: string; kw: number };
const dpIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const dpIsLatin = (c: string) => /[A-Za-z0-9]/.test(c);
/** 色块字的宽(em):全角 1,拉丁大写 0.68,数字 0.6,小写 0.57,其他 0.34 */
function dpCharEm(c: string) {
  if (dpIsWide(c)) return 1;
  if (/[A-Z]/.test(c)) return 0.68;
  if (/[0-9]/.test(c)) return 0.6;
  if (/[a-z]/.test(c)) return 0.57;
  return 0.34;
}
/** "*重点词*" 拆成字/空格单元;中文和拉丁字母相邻时自动补一个空格(参考作品「交给 Jev」) */
function dpParse(text: string) {
  const units: DpUnit[] = [];
  let kwN = 0;
  (text ?? "")
    .split(/(\*[^*]+\*)/)
    .filter(Boolean)
    .forEach((seg) => {
      const isKw = seg.length > 2 && seg.startsWith("*") && seg.endsWith("*");
      const kw = isKw ? kwN++ : -1;
      Array.from(isKw ? seg.slice(1, -1) : seg).forEach((c) => {
        const prev = units[units.length - 1];
        if (/\s/.test(c)) {
          if (prev && !prev.sp) units.push({ sp: true });
          return;
        }
        if (prev && !prev.sp && ((dpIsWide(prev.c) && dpIsLatin(c)) || (dpIsLatin(prev.c) && dpIsWide(c)))) units.push({ sp: true });
        units.push({ sp: false, c, kw });
      });
    });
  while (units.length && units[units.length - 1].sp) units.pop();
  return units;
}
const dpTrim = (u: DpUnit[]) => {
  let a = 0;
  let b = u.length;
  while (a < b && u[a].sp) a++;
  while (b > a && u[b - 1].sp) b--;
  return u.slice(a, b);
};
/** 一条色块的宽(px):左右内边距 + 字 + 空格 + 每段重点词的底条内外边距 */
function dpRowW(u: DpUnit[], F: number) {
  const k = F / DP_F0;
  let w = 68 * k;
  let lastKw = -1;
  u.forEach((x) => {
    if (x.sp) {
      w += 18 * k;
      lastKw = -1;
      return;
    }
    w += dpCharEm(x.c) * F + (dpIsLatin(x.c) ? 0.5 : 0);
    if (x.kw >= 0 && x.kw !== lastKw) w += 48 * k;
    lastKw = x.kw;
  });
  return w;
}
/** 拆成两条:找最均衡、不拆英文单词、行首不放标点、尽量不拆重点词的断点 */
function dpBreak(u: DpUnit[]) {
  let best: { rows: DpUnit[][]; cost: number } | null = null;
  for (let i = 1; i < u.length; i++) {
    const a = u[i - 1];
    const b = u[i];
    if (!a.sp && !b.sp && dpIsLatin(a.c) && dpIsLatin(b.c)) continue;
    if (!b.sp && /[，。、！？：；,.!?:;）)」』》”]/.test(b.c)) continue;
    const rows = [dpTrim(u.slice(0, i)), dpTrim(u.slice(i))];
    if (!rows[0].length || !rows[1].length) continue;
    const inKw = !a.sp && !b.sp && a.kw >= 0 && a.kw === b.kw;
    const cost = Math.max(dpRowW(rows[0], DP_F0), dpRowW(rows[1], DP_F0)) * (inKw ? 1.25 : 1) * (a.sp || b.sp ? 0.98 : 1);
    if (!best || cost < best.cost) best = { rows, cost };
  }
  return best?.rows ?? null;
}
/** 兜底:最小字号仍放不下两条时按宽度贪心折成更多条(宁可多一条也不出画) */
function dpGreedy(u: DpUnit[], F: number, avail: number) {
  const rows: DpUnit[][] = [];
  let cur: DpUnit[] = [];
  u.forEach((x) => {
    if (cur.length && !x.sp && dpRowW(dpTrim([...cur, x]), F) > avail) {
      rows.push(dpTrim(cur));
      cur = [];
    }
    cur.push(x);
  });
  if (dpTrim(cur).length) rows.push(dpTrim(cur));
  return rows;
}
/** 卡片(缩放前 CSS 像素)最大宽:按画幅、锚点、卡片大小、水平偏移推算。
 *  横版人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:用户拉大/拖开就是自己选的,卡按比例真变大、锁宽只平移;
 *  不出画按真实 scale、offsetX 算(离边 DP_V_MARGIN) */
function dpMaxWidth(vertical: boolean, position: string, scale: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  const right = position.includes("right");
  if (vertical) return dpWidthWithin(SW, right, scale, ox, DP_V_MARGIN);
  return Math.min(dpWidthWithin(SW, right, 1, 0, SW - DP_FACE_X), dpWidthWithin(SW, right, scale, ox, DP_V_MARGIN));
}

/** 卡的远端边不越过离画面边 limit 的那条线时,允许的最大宽 */
function dpWidthWithin(SW: number, right: boolean, scale: number, ox: number, limit: number) {
  const edge = 120; // .hud-anchor 左右锚点离边 120px
  const s = Math.max(0.2, scale);
  if (!right) {
    // 左锚点:transform-origin 在左边,左缘 = 120 + ox,宽按 s 放大
    return (SW - limit - edge - ox) / s;
  }
  // 右锚点:新动效里从右边缘缩放(根元素 transformOrigin),右缘固定在 SW−120+ox,左缘 = 右缘 − W·s
  return (SW - edge + ox - limit) / s;
}

function DuoTitlePlate({ params, playToken }: EffectProps<DuoTitleParams>) {
  const { position, en, line1, line2, accentA, accentB, note, noteAt } = params;
  const t = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:进场/弹跳/走光按它加快;卡点 noteAt 和结束时刻不动
  const ts = t * spd; // 动作用的卡内时间(1 倍速秒)
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const end = (params as { __end?: number }).__end;
  const dur = typeof end === "number" ? end - (params.__start ?? 0) : null;
  const T_OUT = dur == null ? Infinity : dur - DP_OUT / spd;

  // ── 排版:先算可用宽,再定每行拆不拆、字号多大(两行同一字号) ──
  const extra = params as { scale?: number; __scale?: number };
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const maxW = dpMaxWidth(vertical, position, cardScale, params.offsetX ?? 0) * DP_SAFE;
  const lines = [line1, line2].map((s, li) => ({ li, units: dpParse(s) })).filter((l) => l.units.length);
  const indentAt = (li: number, F: number) => (li === 1 && lines.length > 1 ? DP_INDENT * (F / DP_F0) : 0);
  const fits = (u: DpUnit[], li: number, F: number) => dpRowW(u, F) + indentAt(li, F) <= maxW;
  const splits = lines.map((l) => dpBreak(l.units));
  let F = DP_FMIN;
  let rowsOf: DpUnit[][][] | null = null;
  // 只差一点放不下时(缩到 80% 以内,即 ≥51px),微缩字号比把一条拆成两条好看——
  // 参考内容在 scale 1 下就差这一点(参考作品自己右缘到了 x≈740,越过人脸线)
  for (let f = DP_F0; f >= DP_F0 * 0.8 && !rowsOf; f -= 1) {
    if (lines.every((l) => fits(l.units, l.li, f))) {
      F = f;
      rowsOf = lines.map((l) => [l.units]);
    }
  }
  for (let f = DP_F0; f >= DP_FMIN && !rowsOf; f -= 1) {
    const r = lines.map((l, i) => {
      if (fits(l.units, l.li, f)) return [l.units];
      const sp = splits[i];
      return sp && sp.every((row) => fits(row, l.li, f)) ? sp : null;
    });
    if (r.every(Boolean)) {
      F = f;
      rowsOf = r as DpUnit[][][];
    }
  }
  if (!rowsOf) {
    rowsOf = lines.map((l, i) => {
      if (fits(l.units, l.li, F)) return [l.units];
      const sp = splits[i];
      if (sp && sp.every((row) => fits(row, l.li, F))) return sp;
      return dpGreedy(l.units, F, maxW - indentAt(l.li, F));
    });
  }
  const k = F / DP_F0;

  // EN 小标:放不下先缩字号(不小于 18),再不行换行
  const enStr = (en ?? "").trim();
  const enLen = Array.from(enStr).length;
  const enW = (f: number) => 64 + enLen * (0.7 * f + (6 * f) / 30);
  const enF = enStr && enW(30) > maxW - 4 ? Math.max(18, ((maxW - 4 - 64) * 30) / (enLen * 27)) : 30;
  const enWrap = !!enStr && enW(enF) > maxW - 4;
  const enU = enF / 30;

  // ── 时刻:参考作品 L1 t0=0.12,L2 t0=0.62;字 t0+0.14+i·0.045;
  //    重点词 = 本行最后一个字出发 +0.24(第一行)/+0.315(第二行,且不早于上一行重点词 +0.44),同行每个 +0.2;
  //    走光 = 最后一个重点词 +0.25,每条 +0.2。拆成两条时第二条晚 0.32 ──
  type Strip = { units: DpUnit[]; li: number; t0: number; idx: number };
  const strips: Strip[] = [];
  const kwT: number[][] = [];
  let lastChar = 0;
  let lastKw = -Infinity;
  let lineT0 = 0.12;
  lines.forEach((l, i) => {
    const rows = rowsOf![i];
    if (i > 0) lineT0 += 0.5 + 0.32 * (rowsOf![i - 1].length - 1);
    let lc = lineT0;
    rows.forEach((u, r) => {
      const t0 = lineT0 + 0.32 * r;
      strips.push({ units: u, li: l.li, t0, idx: strips.length });
      const n = u.filter((x) => !x.sp).length;
      lc = t0 + 0.14 + Math.max(0, n - 1) * 0.045;
    });
    lastChar = Math.max(lastChar, lc);
    const nKw = l.units.reduce((m, x) => (x.sp ? m : Math.max(m, x.kw + 1)), 0);
    const first = i === 0 ? lc + 0.24 : Math.max(lc + 0.315, lastKw + 0.44);
    kwT[i] = Array.from({ length: nKw }, (_, j) => first + 0.2 * j);
    if (nKw) lastKw = kwT[i][nKw - 1];
  });
  const shineBase = Math.max(lastKw + 0.25, lastChar + 0.5);
  const nS = strips.length;

  // ── SO 小标:短横 outExpo 拉出,字从遮罩下弹起;停留浮动;退场短横收回、字往下沉 ──
  const bar = dpOutExpo(dpProg(ts, 0, 0.4));
  const tagOut = dpInCubic(dpProg(t, T_OUT, T_OUT + 0.18 / spd));
  const sIn = dpSpring(ts - 0.12, 2.0, 0.6);
  const tagFloat = Math.sin(ts * 1.35 + 0.6) * 1.6 * dpClamp((ts - 1) / 0.8);

  const renderStrip = (st: Strip) => {
    const { t0, units } = st;
    const col = dpColors(st.li === 0 ? accentA : accentB);
    const lineIdx = lines.findIndex((l) => l.li === st.li);
    const out0 = T_OUT + (0.03 + (nS > 1 ? (0.03 * st.idx) / (nS - 1) : 0)) / spd;
    // 色块从左擦开;退场向左收
    const pin = dpOutExpo(dpProg(ts, t0, t0 + 0.55));
    const pout = dpInCubic(dpProg(t, out0, out0 + 0.24 / spd));
    const clipR = Math.max((1 - pin) * 100, pout * 100);
    const edge = dpOutCubic(dpProg(ts, t0 + 0.05, t0 + 0.4));
    // 整条:弹簧横向落位 + 斜切回正,停留浮动,退场左滑
    const sx = (1 - dpSpring(ts - t0, 1.6, 0.55)) * -46;
    const idle = Math.sin((ts - t0) * 1.35 + 1.9 * st.idx) * 2.4 * dpClamp((ts - t0 - 0.9) / 0.8);
    const exX = -40 * pout;
    const skew = (1 - dpSpring(ts - t0, 1.4, 0.5)) * -8;
    // 一道走光
    const w = dpRowW(units, F);
    const sh = dpInOutSine(dpProg(ts, shineBase + 0.2 * st.idx, shineBase + 0.2 * st.idx + 0.7));

    let ci = 0;
    const ch = (c: string, key: number) => {
      const ct = t0 + 0.14 + ci++ * 0.045;
      const s = dpSpring(ts - ct, 2.1, 0.6);
      const a = dpClamp((ts - ct) / 0.16);
      const y = (1 - s) * 62 * k;
      const latin = dpIsLatin(c);
      return (
        <span
          key={key}
          style={{
            display: "inline-block",
            transform: `translateY(${(y + pout * 20 * k).toFixed(2)}px)`,
            opacity: +(a * (1 - dpClamp(pout * 1.6))).toFixed(3),
            ...(latin ? { fontFamily: '"Helvetica Neue", "PingFang SC", sans-serif', fontWeight: 800, letterSpacing: "0.5px" } : null),
          }}
        >
          {c}
        </span>
      );
    };
    // 连续同一个重点词并成一块(拆条时跨条的重点词两条各一块、同一拍)
    const pieces: { kw: number; items: { u: DpUnit; i: number }[] }[] = [];
    units.forEach((u, i) => {
      const kw = u.sp ? -1 : u.kw;
      const last = pieces[pieces.length - 1];
      if (last && kw >= 0 && last.kw === kw) last.items.push({ u, i });
      else pieces.push({ kw, items: [{ u, i }] });
    });
    const body = pieces.map((pc) => {
      if (pc.kw < 0) {
        const { u, i } = pc.items[0];
        return u.sp ? <span key={i} style={{ display: "inline-block", width: 18 * k }} /> : ch(u.c, i);
      }
      // 重点词:黑底条横向砸出,词先跟着变亮色,再弹一下(带过冲),停留时微微呼吸
      const kt = kwT[lineIdx][pc.kw];
      const b = dpOutExpo(dpProg(ts, kt, kt + 0.32));
      const pop = dpSpring(ts - kt - 0.06, 2.4, 0.38);
      const sc = ts < kt ? 1 : 0.86 + 0.14 * pop;
      const pulse = 1 + 0.025 * Math.sin((ts - kt) * 2.6) * dpClamp((ts - kt - 0.8) / 0.6);
      return (
        <span
          key={`k${pc.items[0].i}`}
          style={{ display: "inline-block", position: "relative", padding: `0 ${14 * k}px`, margin: `0 ${10 * k}px`, transform: `scale(${(sc * pulse).toFixed(4)})` }}
        >
          <span
            style={{
              position: "absolute", left: 0, right: 0, top: "50%", height: 76 * k, marginTop: -38 * k,
              background: DP_INK, borderRadius: 8 * k, transformOrigin: "left center", transform: `scaleX(${b.toFixed(4)})`,
            }}
          />
          <span style={{ position: "relative", display: "inline-block", color: b > 0.5 ? col.word : DP_INK }}>
            {pc.items.map(({ u, i }) => (u.sp ? null : ch(u.c, i)))}
          </span>
        </span>
      );
    });

    return (
      <div
        key={st.idx}
        style={{
          position: "relative",
          alignSelf: "flex-start",
          marginLeft: indentAt(st.li, F),
          marginTop: st.idx === 0 ? 0 : DP_GAP * k,
          transform: `translate(${(sx + exX).toFixed(2)}px,${idle.toFixed(2)}px) skewX(${skew.toFixed(3)}deg)`,
          opacity: ts < t0 ? 0 : 1,
        }}
      >
        <div
          style={{
            position: "absolute", inset: 0, borderRadius: 10 * k, overflow: "hidden", background: col.slab,
            boxShadow: "0 14px 34px rgba(30,18,6,.22), 0 3px 8px rgba(30,18,6,.16)",
            clipPath: `inset(0 ${clipR.toFixed(3)}% 0 0% round ${10 * k}px)`,
          }}
        >
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 10 * k, background: "rgba(23,18,14,.9)", transform: `scaleY(${edge.toFixed(4)})` }} />
          <div
            style={{
              position: "absolute", top: -20, bottom: -20, width: 120 * k,
              background: "linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.42) 50%, rgba(255,255,255,0) 100%)",
              transform: `translateX(${(-160 * k + sh * (w + 320 * k)).toFixed(1)}px) skewX(-18deg)`,
              opacity: sh > 0 && sh < 1 ? 1 : 0,
            }}
          />
        </div>
        <div
          style={{
            position: "relative", height: 98 * k, display: "flex", alignItems: "center", padding: `0 ${30 * k}px 0 ${38 * k}px`,
            whiteSpace: "nowrap", fontWeight: 800, fontSize: F, color: DP_INK, clipPath: `inset(0 ${clipR.toFixed(3)}% 0 0)`,
          }}
        >
          {body}
        </div>
      </div>
    );
  };

  // 小注(参考作品没有):标题都落定后(或 noteAt 卡点)整行从遮罩下弹起,退场和小标一起沉下去
  // noteAt 是卡点(真实秒数)不动;自动排程(标题落定后 +0.3)是 1 倍速秒,换算成真实秒
  const noteStart = Math.max(noteAt ?? 0, (Math.max(lastKw, lastChar) + 0.3) / spd);
  const nIn = dpSpring((t - noteStart) * spd, 2.1, 0.6);
  const noteCol = dpColors(accentA).slab;

  return (
    // 有终点时退场由自己收,行内 opacity:1 盖掉 hud.css 通用的 [data-outro] .hud 淡出,免得叠两层提前变淡
    <div className={`hud hud-anchor hud-anchor--${position}`} style={{ ...offsetVars(params), ...(dur != null ? { opacity: 1 } : null), ...(position.includes("right") && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "right center" } : null) }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", fontFamily: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif' }}>
        {enStr && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginLeft: 4, marginBottom: nS ? DP_GAP * k : 0, maxWidth: maxW - 4, transform: `translateY(${tagFloat.toFixed(2)}px)` }}>
            <div style={{ flex: "none", width: 52, height: 6, background: DP_INK, borderRadius: 3, transformOrigin: "left center", transform: `scaleX(${(bar * (1 - tagOut)).toFixed(4)})` }} />
            <div
              style={{
                font: `800 ${enF}px/${34 * enU}px "Helvetica Neue", "PingFang SC", sans-serif`, letterSpacing: 6 * enU, color: DP_INK,
                overflow: "hidden", minWidth: 0, ...(enWrap ? null : { height: 34 * enU, whiteSpace: "nowrap" }),
              }}
            >
              <span style={{ display: "inline-block", transform: `translateY(${((1 - sIn) * 32 * enU + tagOut * 32 * enU).toFixed(2)}px)` }}>{enStr}</span>
            </div>
          </div>
        )}
        {strips.map(renderStrip)}
        {note && (
          <div style={{ overflow: "hidden", marginTop: 18, marginLeft: 4, maxWidth: maxW - 4, paddingBottom: 4 }}>
            <div
              style={{
                fontSize: 30, fontWeight: 600, lineHeight: 1.35, color: "rgba(23,18,14,0.82)",
                transform: `translateY(${((1 - nIn) * 110 + tagOut * 110).toFixed(2)}%)`, opacity: +dpClamp(((t - noteStart) * spd) / 0.16).toFixed(3),
              }}
            >
              {(note ?? "").split(/(\*[^*]+\*)/).filter(Boolean).map((seg, i) =>
                seg.startsWith("*") && seg.endsWith("*") ? (
                  <span key={i} style={{ color: noteCol, fontWeight: 800 }}>{seg.slice(1, -1)}</span>
                ) : (
                  <span key={i}>{seg}</span>
                ),
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** 醒目=垫底板时换成 DuoTitlePlate(逐帧动画版);其余情况原卡原样 */
function DuoTitle(props: EffectProps<DuoTitleParams>) {
  return useEmph() === "plate" ? <DuoTitlePlate {...props} /> : <DuoTitleClassic {...props} />;
}

export const duoTitleDef: EffectDef<DuoTitleParams> = {
  id: "duo-title",
  vTier: "half",
  name: "DuoTitle",
  description: "双色块标题 · EN小标+两行色块大标题(黑底彩字/彩底黑字),一卡一对色",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "top-left",
    en: "EN SUBTITLE",
    line1: "第一行",
    line2: "第二行*变色*",
    mode: "chip",
    accentA: "orange",
    accentB: "green",
    grad: true,
    chipShape: "slant",
    chipDeco: "none",
    chip1Bg: "none",
    shadow: "none",
    note: "补充说明写这里,不填就不显示。",
    noteAt: 0.6,
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    EMPH_CONTROL,
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "左上", value: "top-left" },
        { label: "右上", value: "top-right" },
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
      ],
    },
    {
      key: "mode",
      label: "版式",
      type: "select",
      options: [
        { label: "双色块(黑底彩字/彩底黑字)", value: "chip" },
        { label: "彩字(无色块)", value: "ink" },
      ],
    },
    { key: "en", label: "EN 小标(全大写)", type: "text" },
    { key: "line1", label: "第一行(*词* 上 A 色)", type: "text" },
    { key: "line2", label: "第二行(*词* 上 B 色)", type: "text" },
    { key: "accentA", label: "A 色(第一行/短横)", type: "select", options: ACCENT_OPTIONS },
    { key: "accentB", label: "B 色(第二行/下划线)", type: "select", options: ACCENT_OPTIONS },
    { key: "grad", label: "第二行渐变色(A→B)", type: "toggle" },
    {
      key: "chip1Bg",
      label: "第一块底色",
      type: "select",
      options: [
        { label: "黑底 · A 色字", value: "ink" },
        { label: "白底 · 深色字", value: "paper" },
        { label: "A 色底 · 黑字", value: "accent" },
        { label: "无底 · 只有 A 色字", value: "none" },
      ],
    },
    {
      key: "chipShape",
      label: "色块形状",
      type: "select",
      options: [
        { label: "方角", value: "sharp" },
        { label: "圆角", value: "soft" },
        { label: "药丸", value: "pill" },
        { label: "斜切", value: "slant" },
      ],
    },
    {
      key: "chipDeco",
      label: "色块外围虚线框",
      type: "select",
      options: [
        { label: "不要", value: "none" },
        { label: "横杠虚线", value: "dash" },
        { label: "点点虚线", value: "dot" },
      ],
    },
    { key: "note", label: "小注(可空)", type: "textarea", rows: 2 },
    { key: "noteAt", label: "小注出现秒", type: "range", min: 0, max: 10, step: 0.1, unit: "s" },
    ...OFFSET_CONTROLS,
  ],
  Component: DuoTitle,
};

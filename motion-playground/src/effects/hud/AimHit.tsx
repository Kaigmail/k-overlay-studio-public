import type { EffectDef, EffectProps } from "../types";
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

export interface AimHitParams {
  theme: "dark" | "light";
  position: "left" | "center" | "right";
  /** 眉题(英文等宽) */
  kicker: string;
  /** 眉题中文小注 */
  kickerZh: string;
  /** 候选项,一行一条:文字|图标名 */
  items: string;
  /** 第一击命中的秒(卡点:那句话开口那一刻) */
  hitAt: number;
  /** 每一击的间隔 */
  stepMs: number;
  /** 结论巨字(可空) */
  punch: string;
  punchEn: string;
  /** 结论里要标强调色的那几个字(只有新动效用;空 = 照旧标前一半) */
  punchHi?: string;
  /** 巨字砸下的秒(卡点,一般对着最后一击) */
  punchAt: number;
  /** 精修版:行尾 01/02/03 编号和准星旁「SCAN 0156」读数(默认显示;关掉只在命中瞬间闪 HIT) */
  showNums?: boolean;
  /** 精修版:卡片宽度(px,0 = 自动按安全区撑满);行条太长压到人脸时调短 */
  boardW?: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  __t?: number;
  __start?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeInOut = (p: number) => p * p * (3 - 2 * p);
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);

/**
 * 指哪打哪:一排候选项(排版/颜色/字体/风格…),准星在它们之间滑过去,
 * 咔一下命中,那一项立刻从灰变亮、弹一下、荡开一圈命中波纹;
 * 全部命中后砸出结论巨字。
 * 演的是"你指哪儿它就变哪儿"这件事本身 —— 口播讲"你说了算 / 指哪打哪 /
 * 想改哪就改哪"时用,比把这句话打成字直观。
 */
function AimHitBase({ params, playToken }: EffectProps<AimHitParams>) {
  const { position, kicker, kickerZh, items, hitAt, stepMs, punch, punchEn, punchAt, accent } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params, playToken);

  const list = (items ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((line) => {
      const [zh = "", icon = ""] = line.split("|").map((s) => s.trim());
      return { zh, icon };
    });
  const n = Math.max(1, list.length);
  const step = Math.max(0.12, (stepMs || 800) / 1000);
  const t0 = hitAt ?? 0;

  // 准星停在第 i 项的时刻 = t0 + i*step;两击之间平滑滑过去
  const raw = (elapsed - t0) / step;
  const idx = Math.max(0, Math.min(n - 1, Math.floor(raw)));
  const frac = clamp01(raw - idx);
  const aimAt = elapsed < t0 ? -0.6 : Math.min(n - 1, idx + easeInOut(frac));
  // 每项中心的百分比位置
  const centerPct = (i: number) => ((i + 0.5) / n) * 100;
  const aimLeft = elapsed < t0 ? centerPct(0) - 100 / n : centerPct(aimAt);
  // 命中瞬间准星收一下
  const recoil = 1 - 0.22 * Math.exp(-Math.pow((frac - 0.02) * 9, 2));

  const punchE = punch ? easeOut(clamp01((elapsed - (punchAt ?? 0)) / 0.42)) : 0;

  return (
    <div
      className={`hud aim hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      {(kicker || kickerZh) && (
        <div className="aim-head" style={{ opacity: easeOut(clamp01(elapsed / 0.4)) }}>
          {kicker && <span className="aim-kick">{kicker}</span>}
          {kickerZh && <span className="aim-kick-zh">{kickerZh}</span>}
        </div>
      )}

      <div className="aim-track">
        {list.map((it, i) => {
          const hitT = t0 + i * step;
          const hit = elapsed >= hitT;
          const pop = hit ? easeOut(clamp01((elapsed - hitT) / 0.34)) : 0;
          const ring = hit ? clamp01((elapsed - hitT) / 0.55) : 0;
          return (
            <div key={i} className={`aim-cell ${hit ? "is-hit" : ""}`}>
              {hit && ring < 1 && (
                <span
                  className="aim-ring"
                  style={{ transform: `scale(${1 + ring * 1.3})`, opacity: 1 - ring }}
                />
              )}
              <span
                data-fx-role="group" className="aim-chip"
                style={{ transform: `scale(${1 + 0.11 * pop * (1 - pop) * 4})` }}
              >
                <span data-fx-role="icon" className="aim-ico">
                  {hasVecIcon(it.icon) ? <VecIcon name={it.icon} size={26} /> : <b>{it.icon}</b>}
                </span>
                <span data-fx-role="item" className="aim-zh">{it.zh}</span>
              </span>
            </div>
          );
        })}

        {/* 准星:十字 + 圆环,在候选项之间滑过去 */}
        <span
          className="aim-cursor"
          style={{ left: `${aimLeft}%`, transform: `translate(-50%, -50%) scale(${recoil})` }}
        >
          <svg viewBox="0 0 60 60" aria-hidden>
            <circle cx="30" cy="30" r="21" />
            <path d="M30 2v13M30 45v13M2 30h13M45 30h13" />
            <circle className="aim-cursor-dot" cx="30" cy="30" r="3.4" />
          </svg>
        </span>
      </div>

      {punch && (
        <div className="aim-punch" style={{ opacity: punchE, transform: `scale(${1.22 - 0.22 * punchE})` }}>
          <b>{punch}</b>
          {punchEn && <i>{punchEn}</i>}
        </div>
      )}
    </div>
  );
}

/* ── 垫底板版「指哪打哪」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   深色玻璃底板 + 一排候选行;橙色准星(四角括号 + 旋转虚线圈)从宽处收拢锁定第一项,
   逐项滑过去命中(括号回弹、图标点亮、光带横扫、冲击波 + 火花、HIT 闪字),
   最后放大框住结论巨字(带模糊从上方弹簧落下、下划线扫出、EN 逐字打出)。
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css */
const AP_W = 600; // 参考作品底板宽
const AP_MONO = '"SF Mono", Menlo, Consolas, monospace';
const apClamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const apLerp = (a: number, b: number, p: number) => a + (b - a) * p;
const apProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : apClamp((t - a) / (b - a))); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const eOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const eOutExpo = (p: number) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p));
const eInOutQuint = (p: number) => (p < 0.5 ? 16 * p ** 5 : 1 - Math.pow(-2 * p + 2, 5) / 2);
const eInCubic = (p: number) => p * p * p;
/** 阻尼弹簧 0→1(带过冲) */
const apSpring = (dt: number, k = 9, w = 20) => (dt <= 0 ? 0 : 1 - Math.exp(-k * dt) * Math.cos(w * dt));
/** 衰减的一下抖动(命中余震),从 0 开始 */
const apKick = (dt: number, k = 10, w = 26) => (dt <= 0 ? 0 : Math.exp(-k * dt) * Math.sin(w * dt));
/** 静态透明度混色(数字在 JS 里算好,不用 calc) */
const apMix = (c: string, a: number) => `color-mix(in srgb, ${c} ${(apClamp(a) * 100).toFixed(1)}%, transparent)`;

type ApRect = { x: number; y: number; w: number; h: number };
const apLerpRect = (a: ApRect, b: ApRect, p: number): ApRect => ({
  x: apLerp(a.x, b.x, p), y: apLerp(a.y, b.y, p), w: apLerp(a.w, b.w, p), h: apLerp(a.h, b.h, p),
});
function apBracket(r: ApRect, s: number, L: number) {
  const x0 = r.x - s, y0 = r.y - s, x1 = r.x + r.w + s, y1 = r.y + r.h + s;
  return `M${x0} ${y0 + L}V${y0}H${x0 + L}M${x1 - L} ${y0}H${x1}V${y0 + L}M${x1} ${y1 - L}V${y1}H${x1 - L}M${x0 + L} ${y1}H${x0}V${y1 - L}`;
}

/* 长内容排版:先换行(最多两行、自然断开),两行还放不下再缩字号,有下限 */
const apGlyph = (ch: string) => (/[\u2E80-\uFFFF]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : 0.56);
const apTextW = (s: string, fs: number, ls: number) => Array.from(s).reduce((w, ch) => w + (apGlyph(ch) + ls) * fs, 0);
const apMonoW = (s: string, fs: number, ls: number) => Array.from(s).length * (0.62 + ls) * fs;
const apIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 一分为二:挑最均衡、不拆英文单词、行首不放标点的断点 */
function apSplit2(s: string): [string, string] {
  const cs = Array.from(s);
  const w = cs.map(apGlyph);
  const total = w.reduce((a, b) => a + b, 0);
  let acc = 0;
  let best = -1;
  let bestCost = Infinity;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    if (apIsWord(cs[i - 1]) && apIsWord(cs[i])) continue;
    if (/[，。、！？：；,.!?:;）)」』》]/.test(cs[i])) continue;
    const cost = Math.max(acc, total - acc) * (cs[i] === " " || cs[i - 1] === " " ? 0.97 : 1);
    if (cost < bestCost) {
      bestCost = cost;
      best = i;
    }
  }
  if (best < 0) best = Math.max(1, Math.floor(cs.length / 2));
  return [cs.slice(0, best).join("").trim(), cs.slice(best).join("").trim()];
}
function apGreedy(s: string, fs: number, ls: number, maxW: number): string[] {
  const lines: string[] = [];
  let cur = "";
  Array.from(s).forEach((ch) => {
    if (cur && apTextW(cur + ch, fs, ls) > maxW) {
      lines.push(cur);
      cur = ch === " " ? "" : ch;
    } else cur += ch;
  });
  if (cur) lines.push(cur);
  return lines;
}
function apFit(s: string, maxW: number, base: number, oneLineMin: number, min: number, ls: number) {
  for (let fs = base; fs >= oneLineMin; fs--) if (apTextW(s, fs, ls) <= maxW) return { fs, lines: [s] };
  if (Array.from(s).length >= 2) {
    const two = apSplit2(s);
    for (let fs = base; fs >= min; fs--)
      if (Math.max(apTextW(two[0], fs, ls), apTextW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  }
  return { fs: min, lines: apGreedy(s, min, ls, maxW) };
}

/** 卡宽上限(安全区):横版左锚右缘 ≤ x700、右锚左缘 ≥ x1220;竖版左右各留 48。scale/offsetX 按锚点缩放原点算进去。
 *  人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:手动拖开或拉大后卡宽锁住,只平移/真放大,
 *  只防出画(离画面边 48,用真实 scale 和 offsetX) */
function apMaxWidth(position: string, vertical: boolean, ox: number, s: number) {
  const SW = vertical ? 1080 : 1920;
  if (position === "left" || position === "right") {
    if (vertical) return apWidthWithin(SW, position, ox, s, 48);
    return Math.min(apWidthWithin(SW, position, 0, 1, 1220), apWidthWithin(SW, position, ox, s, 48));
  }
  return (SW - 96 - 2 * Math.abs(ox)) / s;
}
/** 左/右锚点:远端边不越过离画面边 limit 的线时的最大宽 */
function apWidthWithin(SW: number, position: string, ox: number, s: number, limit: number) {
  if (position === "left") return (SW - limit - 120 - ox) / s; // 原点在左
  // 原点在右(右缘固定在 SW−120+ox):左缘 = (SW−120+ox) − W·s
  return (SW - 120 + ox - limit) / s;
}
/** 卡高上限:横版锚点竖直居中(y540);竖版半让档从 y96 往下挂、不压到 y700 的人像区。缩放原点都在竖直中线。
 *  竖版人像区那条只按默认大小、默认位置(scale=1、offsetY=0)算,手动往下拖/拉大不再越拖越扁,只防出画(离底 24) */
function apMaxHeight(vertical: boolean, oy: number, s: number) {
  if (vertical) {
    let h = Math.min(700 - 96, (2 * (1920 - 24 - 96 - oy)) / (1 + s));
    if (s > 1) h = Math.min(h, (2 * (96 + oy - 24)) / (s - 1));
    return h;
  }
  return (2 * Math.min(540 + oy - 24, 1056 - 540 - oy)) / s;
}

/** 命中时会「转开」的图标(照参考作品光圈叶片);其余图标命中时抖一下(照参考作品闪电) */
const AP_SPIN = new Set(["aperture", "gear", "settings", "sun", "refresh", "cycle", "loop"]);

function AimHitPlate({ params, playToken }: EffectProps<AimHitParams>) {
  const { position, kicker, kickerZh, items, hitAt, stepMs, punch, punchEn, punchAt, accent } = params;
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点(hits/H3)秒数不动,动作本身按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __end?: number };
  const s = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板;强调竖条、命中光带、图标、准星都是内容,保留
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走(参考作品 3.3s 起收、3.8s 收完)
  const dur = typeof extra.__end === "number" ? Math.max(0, extra.__end - (params.__start ?? 0)) : null;
  const t = dur === null ? tRaw : Math.min(tRaw, dur);
  // 强调色跟色板走
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.blue;
  const accText = acc;
  const accRead = acc;

  const list = (items ?? "")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((line) => {
      const [zh = "", icon = ""] = line.split("|").map((x) => x.trim());
      return { zh, icon };
    });
  const n = list.length;
  const step = Math.max(0.12, (stepMs || 800) / 1000);
  const showNums = params.showNums !== false;
  const hasPunch = Boolean(punch);

  // ── 排版 ──
  // 锁住版式(默认):宽和行距按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽/多高重新排
  const reflow = !!params.reflowOnDrag;
  const limR = apMaxWidth(position, vertical, ox, s);
  const lim0 = apMaxWidth(position, vertical, 0, s);
  const autoW = apClamp(reflow ? limR : lim0, 420, AP_W);
  const W = Math.round(Number(params.boardW) > 0 ? apClamp(Number(params.boardW), 320, autoW) : autoW);
  const inner = W - 72;
  // 眉题:EN + 中文同一行;放不下就中文挪到第二行(再放不下先折行、再缩到 18)
  const enW = kicker ? apMonoW(kicker, 17, 0.32) : 0;
  const zhOne = kickerZh ? apTextW(kickerZh, 21, 0.04) : 0;
  const headInline = !kicker || !kickerZh || enW + 16 + zhOne <= inner;
  const zhFit = kickerZh ? apFit(kickerZh, inner, 21, 19, 18, 0.04) : { fs: 21, lines: [] as string[] };
  const zhStack = !headInline || zhFit.lines.length > 1;
  const headExtra = zhStack ? zhFit.lines.length * 28 + (kicker ? 0 : -28) : 0;
  const hasHead = Boolean(kicker || kickerZh);
  const rowsTop0 = hasHead ? 82 + Math.max(0, headExtra) : 36;

  // 候选行 + 结论:行距从参考的 84 往下压,直到整卡塞进安全区高度(行字不小于 30)
  const punchFit = hasPunch ? apFit(punch, inner, 68, 60, 44, 0.04) : { fs: 68, lines: [] as string[] };
  const pLH = punchFit.fs * 1.1;
  const pB = punchFit.lines.length * pLH;
  // 结论 EN:放不下先收字距(0.42→0.12em),还放不下就折到第二行
  const enLen = Array.from(punchEn || "").length;
  const enLS = enLen ? apClamp(inner / (enLen * 18) - 0.62, 0.12, 0.42) : 0.42;
  const enLines = punchEn && apMonoW(punchEn, 18, enLS) > inner ? 2 : 1;
  const conclH = hasPunch ? pB + (punchEn ? 24 + 22 * enLines : 14) : 0;
  const build = (pitch: number) => {
    const rowH = pitch - 16;
    const fsBase = Math.max(30, Math.round((34 * rowH) / 68));
    const icon = Math.max(30, Math.min(48, rowH - 20));
    const labelMax = W - 48 - (12 + icon + 20) - 70;
    let y = rowsTop0;
    const rows = list.map((it) => {
      const f = apFit(it.zh, labelMax, fsBase, Math.max(30, fsBase - 3), 30, 0.04);
      const two = f.lines.length > 1;
      const lh = two ? f.fs * 1.15 : f.fs * 1.35;
      const h = Math.max(rowH, two ? f.lines.length * lh + 16 : 0);
      const r = { ...it, ...f, lh, h, top: y, isz: icon };
      y += h + 16;
      return r;
    });
    const rowsEnd = n ? y - 16 : rowsTop0 - 16;
    const divider = rowsEnd + 28;
    const conclTop = divider + 22;
    const H = hasPunch ? conclTop + conclH + 27 : rowsEnd + 28;
    return { rows, divider, conclTop, H };
  };
  const maxHR = apMaxHeight(vertical, oy, s);
  const maxH0 = apMaxHeight(vertical, 0, s);
  const maxH = reflow ? maxHR : maxH0;
  let L = build(84);
  for (let p = 82; p >= 58 && L.H > maxH; p -= 2) L = build(p);
  const { rows, divider, conclTop, H } = L;
  const fitX = Math.min(lockFit(reflow, limR, lim0, W), lockFit(reflow, maxHR, maxH0, H));

  // ── 时刻:第一击最早 0.22s(底板到位那一刻),之后按间隔;结论晚于最后一击 ──
  const hits: number[] = [];
  list.forEach((_, i) => hits.push(i === 0 ? Math.max(0.22, hitAt ?? 0) : Math.max((hitAt ?? 0) + i * step, hits[i - 1] + 0.15)));
  const H3 = hasPunch ? Math.max(punchAt ?? 0, n ? hits[n - 1] + 0.2 : 0.3) : Infinity;
  const OUT = dur === null ? Infinity : dur - 0.5 / spd;
  const pOut = (o1: number, o2: number) => (dur === null ? 0 : apProg(t, OUT + o1 / spd, OUT + o2 / spd)); // 退场:从 OUT 起 o1~o2 秒(1 倍速写),到 dur 恰好退完
  // 以 a 为起点、o1~o2 秒(1 倍速写)的进度;D = a 之后的流逝秒数(按 1 倍速计),给弹簧/抖动用
  const P = (a: number, o1: number, o2: number) => apProg(t, a + o1 / spd, a + o2 / spd);
  const D = (a: number, o = 0) => (t - a) * spd - o;
  const ts = t * spd; // 持续转动/呼吸的相位

  // ── 准星目标:每一行(锁图标),最后是结论 ──
  const punchW = hasPunch ? Math.max(...punchFit.lines.map((l) => apTextW(l, punchFit.fs, 0.04))) : 0;
  const cEnW = punchEn ? Math.min(inner, apMonoW(punchEn, 18, enLS)) : 0;
  const RC: ApRect = { x: 22, y: conclTop - 8, w: Math.min(W - 44, Math.max(punchW, cEnW) + 28), h: conclH + 11 };
  const iconC = (i: number) => ({ x: 24 + 12 + rows[i].isz / 2, y: rows[i].top + rows[i].h / 2 });
  type Stop = { rect: ApRect; focus: { x: number; y: number }; at: number; mv: number; sp: number; amp: number; k: number; w: number };
  const stops: Stop[] = rows.map((r, i) => ({
    rect: { x: 24, y: r.top, w: W - 48, h: r.h }, focus: iconC(i), at: hits[i], mv: 0.3 / spd, sp: 18, amp: 10, k: 10, w: 26,
  }));
  if (hasPunch) stops.push({ rect: RC, focus: { x: RC.x + RC.w / 2, y: RC.y + RC.h / 2 }, at: H3, mv: 0.35 / spd, sp: 22, amp: 12, k: 8, w: 22 });
  const mvOf = (k: number) => Math.min(stops[k].mv, (stops[k].at - stops[k - 1].at) * 0.9);
  let ki = 0;
  for (let k = 1; k < stops.length; k++) if (t >= stops[k].at - mvOf(k)) ki = k;
  let ret: { rect: ApRect; spread: number; focus: { x: number; y: number } } | null = null;
  if (stops.length) {
    const st = stops[ki];
    if (ki === 0) {
      // 从宽处、偏上收拢锁定
      const p = eOutCubic(P(st.at, -0.22, 0));
      const R = st.rect;
      ret = {
        rect: apLerpRect({ x: R.x - 40, y: R.y - 60, w: R.w + 80, h: R.h + 120 }, R, p),
        spread: st.amp * apKick(D(st.at), st.k, st.w),
        focus: st.focus,
      };
    } else {
      const pv = stops[ki - 1];
      const p = eInOutQuint(apProg(t, st.at - mvOf(ki), st.at));
      ret = {
        rect: apLerpRect(pv.rect, st.rect, p),
        spread: st.sp * Math.sin(Math.PI * p) + st.amp * apKick(D(st.at), st.k, st.w),
        focus: { x: apLerp(pv.focus.x, st.focus.x, p), y: apLerp(pv.focus.y, st.focus.y, p) },
      };
    }
    // 锁定后括号轻微呼吸
    if (t > stops[0].at) ret.spread += 1.6 * Math.sin(ts * 5.2);
  }
  const locked = stops.length > 0 && t >= stops[ki].at;

  // ── 底板 ──
  const out = pOut(0, 0.5);
  const pin = eOutCubic(P(0, 0, 0.32));
  const pExit = eInCubic(pOut(0.12, 0.5));
  const eb = eOutCubic(P(0, 0.02, 0.34));
  const ezh = eOutCubic(P(0, 0.1, 0.42));
  const focusDim = hasPunch ? 1 - 0.35 * eOutCubic(P(H3, -0.1, 0.3)) : 1;

  // ── 结论 ──
  const dc = D(H3);
  const drop = apSpring(dc, 8, 17);
  const cx1 = eInCubic(pOut(0, 0.3));
  const enN = punchEn ? Math.floor(apClamp(D(H3, 0.18) / 0.42) * Array.from(punchEn).length + 1e-6) : 0;
  const enChars = Array.from(punchEn || "");
  const enTxt = dc > 0.18 ? enChars.slice(0, enN).join("") + (enN < enChars.length && Math.floor(ts * 14) % 2 === 0 ? "_" : "") : "";
  // 强调色 + 下划线标在哪几个字:填了 punchHi 且在巨字里找得到 → 标那几个字;否则照参考作品标前一半
  const pChars = Array.from(punch || "");
  const hiChars = Array.from((params.punchHi ?? "").trim());
  const hiAt = hiChars.length ? pChars.join("").indexOf(hiChars.join("")) : -1;
  const hiFrom = hiAt >= 0 ? Array.from(pChars.join("").slice(0, hiAt)).length : 0;
  const hiTo = hiAt >= 0 ? hiFrom + hiChars.length : Math.floor(pChars.length / 2);
  // 每行每个字在原文里的序号(断行处会吞掉空格,按字对齐找回来)
  const pIdx: number[][] = (() => {
    let cur = 0;
    return punchFit.lines.map((l) =>
      Array.from(l).map((ch) => {
        while (cur < pChars.length && pChars[cur] !== ch) cur++;
        return cur++;
      }),
    );
  })();
  const isHl = (k: number) => k >= hiFrom && k < hiTo;
  // 下划线:落在强调字最多的那一行,从第一个强调字画到最后一个
  const hlBar = (() => {
    let best = { x: 0, w: 0 };
    punchFit.lines.forEach((l, li) => {
      const c = Array.from(l);
      const ks = pIdx[li].map((k, ci) => (isHl(k) ? ci : -1)).filter((ci) => ci >= 0);
      if (!ks.length) return;
      const x = apTextW(c.slice(0, ks[0]).join(""), punchFit.fs, 0.04);
      const w = apTextW(c.slice(ks[0], ks[ks.length - 1] + 1).join(""), punchFit.fs, 0.04);
      if (w > best.w) best = { x, w };
    });
    return best;
  })();

  // ── 准星 ──
  const rOut = eInCubic(pOut(0, 0.22));
  const rIn = apClamp(ts / 0.12);
  const ro = rIn * (1 - rOut);
  const bL = hasPunch ? apLerp(18, 26, P(H3, -0.35, 0)) : 18;
  const cvis = ro * (hasPunch ? 1 - eOutCubic(P(H3, 0, 0.25)) : 1);

  // ── 命中冲击波 + 火花 ──
  const burst = (cx: number, cy: number, dt: number, rMax: number, key: string) => {
    if (dt < 0 || dt > 0.55) return null;
    const p = eOutCubic(dt / 0.55);
    const r = apLerp(18, rMax, p);
    const o = 1 - p;
    return (
      <g key={key} opacity={o}>
        <circle cx={cx} cy={cy} r={r} fill="none" style={{ stroke: acc }} strokeWidth={3 * o + 0.5} />
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4 + Math.PI / 8;
          const r0 = apLerp(20, rMax * 0.9, p);
          const r1 = r0 + 14 * o;
          return (
            <line
              key={i} x1={cx + Math.cos(a) * r0} y1={cy + Math.sin(a) * r0} x2={cx + Math.cos(a) * r1} y2={cy + Math.sin(a) * r1}
              style={{ stroke: acc }} strokeWidth={2.5} strokeLinecap="round"
            />
          );
        })}
      </g>
    );
  };

  return (
    <div
      className={`hud aimx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的裁切收走负责
      // 右锚点从右边缘放大(右缘固定往左长);换卡居中时交给 CSS 的中心缩放
      style={{ ["--hud-acc" as string]: acc, ...offsetVars(params), opacity: 1, ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}
    >
      <div style={{ position: "relative", width: W, height: H, zoom: fitX < 1 ? fitX : undefined, fontFamily: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif', filter: bare ? BARE_SHADOW : undefined }}>
        {/* 底板:左滑淡入 + 0.96→1;退场从右往左裁切收走 */}
        <div
          data-fx-role="group"
          style={{
            position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "0 100%",
            opacity: pin * (1 - pExit),
            transform: `translateX(${((1 - pin) * -36 - pExit * 60).toFixed(2)}px) scale(${apLerp(0.96, 1, pin).toFixed(4)})`,
            clipPath: `inset(0 ${(pExit * 100).toFixed(2)}% 0 0 round 22px)`,
          }}
        >
          <div
            style={{
              position: "absolute", inset: 0, borderRadius: 22, display: bare ? "none" : undefined,
              background: "linear-gradient(160deg, rgba(28,22,18,0.84), rgba(14,12,11,0.80))",
              boxShadow: "0 24px 60px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.08)",
            }}
          />
          <div
            style={{
              position: "absolute", left: 0, top: 22, width: 4, borderRadius: 2, background: acc,
              boxShadow: `0 0 14px ${apMix(acc, 0.8)}`,
              height: apLerp(0, H - 44, eOutExpo(P(0, 0.05, 0.6))),
            }}
          />
          {hasHead && (
            <div
              style={{
                position: "absolute", left: 36, top: 30, display: "flex", whiteSpace: "nowrap",
                flexDirection: zhStack && kicker ? "column" : "row", alignItems: zhStack ? "flex-start" : "baseline",
                gap: zhStack ? 6 : 16, opacity: eb, transform: `translateY(${((1 - eb) * 10).toFixed(2)}px)`,
              }}
            >
              {kicker && (
                <span style={{ fontFamily: AP_MONO, fontSize: 17, fontWeight: 700, color: accText, letterSpacing: `${apLerp(0.6, 0.32, eb).toFixed(3)}em` }}>
                  {kicker}
                </span>
              )}
              {kickerZh && (
                <span style={{ fontSize: zhFit.fs, color: `rgba(255,255,255,${bare ? 0.9 : 0.78})`, letterSpacing: "0.04em", opacity: ezh, lineHeight: zhStack ? "28px" : undefined }}>
                  {zhStack ? zhFit.lines.map((l, i) => <div key={i}>{l}</div>) : kickerZh}
                </span>
              )}
            </div>
          )}

          {rows.map((r, i) => {
            const hit = hits[i];
            const dt = D(hit);
            const on = dt >= 0;
            const fillP = eOutExpo(P(hit, 0, 0.38));
            const enter = eOutCubic(P(0, 0.04 + i * 0.08, 0.36 + i * 0.08));
            const pop = 1 + 0.06 * apKick(dt, 9, 24);
            const lp = on ? apClamp(dt / 0.12) : 0;
            const g = Math.round(apLerp(bare ? 210 : 150, 255, lp)); // 无底板时未命中行别压得太灰
            const glow = on ? 0.55 + 0.25 * Math.sin(ts * 6 + i) : 0;
            const spin = AP_SPIN.has(r.icon.toLowerCase());
            const iconTf = spin
              ? `rotate(${((on ? 60 * apSpring(dt, 7, 16) : 0) + ts * 12).toFixed(2)}deg)`
              : `scale(${(on ? 1 + 0.25 * apKick(dt, 8, 30) : 1).toFixed(3)})`;
            const tag = on && dt < 0.5 && Math.floor(dt * 16) % 2 === 0 ? "HIT" : showNums ? String(i + 1).padStart(2, "0") : "";
            return (
              <div
                key={i}
                data-fx-role="item"
                style={{
                  position: "absolute", left: 24, top: r.top, width: W - 48, height: r.h, borderRadius: 14, overflow: "hidden",
                  opacity: enter, transformOrigin: `${12 + r.isz / 2}px 50%`,
                  transform: `translateX(${((1 - enter) * -24).toFixed(2)}px) scale(${pop.toFixed(4)})`,
                }}
              >
                {/* 命中光带:从左往右横扫,之后保持 */}
                <div
                  style={{
                    position: "absolute", inset: 0, transformOrigin: "0 50%", transform: `scaleX(${fillP.toFixed(4)})`,
                    background: `linear-gradient(90deg, ${apMix(acc, 0.3)}, ${apMix(acc, 0.06)})`,
                    opacity: on ? (0.75 + 0.25 * Math.exp(-4 * dt)) * focusDim : 0,
                  }}
                />
                <div
                  style={{
                    position: "absolute", left: 0, bottom: 0, height: 2, width: "100%", transformOrigin: "0 50%",
                    background: `linear-gradient(90deg, ${acc}, ${apMix(acc, 0)})`,
                    transform: `scaleX(${eOutExpo(P(hit, 0.04, 0.5)).toFixed(4)})`, opacity: focusDim,
                  }}
                />
                {/* 图标:未命中是描边圈,命中变实心强调色 */}
                <div
                  data-fx-role="icon"
                  style={{
                    position: "absolute", left: 12, top: (r.h - r.isz) / 2, width: r.isz, height: r.isz, borderRadius: "50%",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    background: on ? acc : "rgba(255,255,255,0.06)",
                    boxShadow: on
                      ? `0 0 ${(18 + 10 * Math.exp(-4 * dt)).toFixed(2)}px ${apMix(acc, glow * focusDim)}`
                      : "inset 0 0 0 1.5px rgba(255,255,255,0.28)",
                    color: on ? "#1a120c" : `rgba(255,255,255,${bare ? 0.88 : 0.55})`,
                  }}
                >
                  <div style={{ display: "flex", transform: iconTf }}>
                    {hasVecIcon(r.icon) ? (
                      <VecIcon name={r.icon} size={Math.round(r.isz * 0.6)} />
                    ) : (
                      <b style={{ fontSize: Math.round(r.isz * 0.45), lineHeight: 1 }}>{r.icon}</b>
                    )}
                  </div>
                </div>
                <div
                  style={{
                    position: "absolute", left: 12 + r.isz + 20, top: (r.h - r.lines.length * r.lh) / 2,
                    fontSize: r.fs, lineHeight: `${r.lh}px`, fontWeight: 700, letterSpacing: "0.04em", whiteSpace: "nowrap",
                    color: `rgba(${g},${g},${g},${(apLerp(bare ? 0.88 : 0.55, 1, lp) * (bare ? 0.88 + 0.12 * focusDim : 0.55 + 0.45 * focusDim)).toFixed(3)})`,
                    transform: `translateX(${on ? (4 * eOutCubic(apClamp(dt / 0.3))).toFixed(2) : 0}px)`,
                  }}
                >
                  {r.lines.map((l, li) => (
                    <div key={li}>{l}</div>
                  ))}
                </div>
                <div
                  style={{
                    position: "absolute", right: 20, top: r.h / 2 - 11, lineHeight: "22px", fontFamily: AP_MONO, fontSize: 15,
                    letterSpacing: "0.2em", fontWeight: 700, color: on ? acc : `rgba(255,255,255,${bare ? 0.85 : 0.3})`,
                  }}
                >
                  {tag}
                </div>
              </div>
            );
          })}

          {hasPunch && (
            <>
              <div
                style={{
                  position: "absolute", left: 36, top: divider, width: W - 72, height: 1, background: "rgba(255,255,255,0.16)",
                  transformOrigin: "0 50%", transform: `scaleX(${eOutExpo(P(H3, -0.3, 0.2)).toFixed(4)})`,
                }}
              />
              {/* 结论位提前放一行闪烁的等待提示 */}
              <div
                style={{
                  position: "absolute", left: 36, top: divider + 68, fontFamily: AP_MONO, fontSize: 16, letterSpacing: "0.3em",
                  color: `rgba(255,255,255,${bare ? 0.85 : 0.28})`, whiteSpace: "pre",
                  opacity: eOutCubic(P(0, 0.3, 0.6)) * (1 - P(H3, -0.2, 0)) * (0.7 + 0.3 * Math.sin(ts * 9)),
                }}
              >
                {"AWAITING  RESULT  — — —"}
              </div>
              <div
                data-fx-role="label"
                style={{
                  position: "absolute", left: 36, top: conclTop, whiteSpace: "nowrap",
                  opacity: 1 - cx1, transform: `translateX(${(-30 * cx1).toFixed(2)}px)`,
                }}
              >
                <div
                  style={{
                    fontSize: punchFit.fs, fontWeight: 800, color: "#fff", letterSpacing: "0.04em", lineHeight: `${pLH}px`,
                    textShadow: "0 4px 18px rgba(0,0,0,0.45)", transformOrigin: "0 100%",
                    opacity: apClamp(dc / 0.1),
                    transform: `translateY(${((1 - drop) * -46).toFixed(2)}px) scale(${apLerp(1.12, 1, apClamp(drop)).toFixed(4)})`,
                    filter: `blur(${(6 * (1 - apClamp(dc / 0.14))).toFixed(2)}px)`,
                  }}
                >
                  {(() => {
                    return punchFit.lines.map((l, li) => (
                      <div key={li}>
                        {Array.from(l).map((ch, ci) => {
                          const hl = isHl(pIdx[li][ci]);
                          return (
                            <span key={ci} style={hl ? { color: accText } : undefined}>
                              {ch}
                            </span>
                          );
                        })}
                      </div>
                    ));
                  })()}
                </div>
                {punchEn && (
                  <div
                    style={{
                      marginTop: 24, height: 22 * enLines, lineHeight: "22px", width: inner, whiteSpace: enLines > 1 ? "normal" : "nowrap",
                      fontFamily: AP_MONO, fontSize: 18, fontWeight: 700, letterSpacing: `${enLS.toFixed(3)}em`, color: accText,
                    }}
                  >
                    {enTxt}
                  </div>
                )}
                <div
                  style={{
                    position: "absolute", left: 2 + hlBar.x, top: pB + 9, height: 5, width: hlBar.w, borderRadius: 3, background: acc,
                    transformOrigin: "0 50%", opacity: dc > 0 ? 0.9 : 0,
                    transform: `scaleX(${eOutExpo(P(H3, 0.05, 0.45)).toFixed(4)})`,
                  }}
                />
              </div>
            </>
          )}
        </div>

        {/* 冲击波 / 火花 / 结论落地的横向冲击线 */}
        <svg
          width={W} height={H} viewBox={`0 0 ${W} ${H}`}
          style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none", opacity: 1 - out }}
        >
          {rows.map((_, i) => {
            const c = iconC(i);
            return burst(c.x, c.y, D(hits[i]), 74, `b${i}`);
          })}
          {hasPunch && dc >= 0 && dc < 0.5 && (() => {
            const p = eOutCubic(dc / 0.5);
            const y = conclTop + pLH - 1;
            return (
              <line x1={RC.x + 14} y1={y} x2={RC.x + 14 + apLerp(0, W - 40, p)} y2={y} style={{ stroke: accRead }} strokeWidth={2} opacity={1 - p} />
            );
          })()}
        </svg>

        {/* 准星:四角括号 + 旋转虚线圈 + 坐标读数 */}
        {ret && (
          <svg
            width={W} height={H} viewBox={`0 0 ${W} ${H}`}
            style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}
          >
            <path
              d={apBracket(ret.rect, ret.spread + 6 + rOut * -20, bL)}
              fill="none" strokeLinecap="square" strokeWidth={t > H3 ? 5 : 4} opacity={ro}
              style={{ stroke: acc, filter: `drop-shadow(0 0 6px ${apMix(acc, 0.65)})` }}
            />
            <g
              transform={`translate(${ret.focus.x.toFixed(2)} ${ret.focus.y.toFixed(2)}) rotate(${(ts * 50).toFixed(2)})`}
              opacity={cvis} fill="none" style={{ stroke: acc }}
            >
              <circle r={30} strokeWidth={1.5} strokeDasharray="6 8" opacity={0.9} />
              {[0, 1, 2, 3].map((k) => (
                <line key={k} x1={0} y1={-38} x2={0} y2={-30} strokeWidth={2.5} transform={`rotate(${k * 90})`} />
              ))}
            </g>
            <circle cx={ret.focus.x} cy={ret.focus.y} r={3} style={{ fill: acc }} opacity={cvis} />
            <text
              x={ret.rect.x + ret.rect.w + ret.spread + 6 - 160} y={ret.rect.y - ret.spread - 14}
              fontFamily={AP_MONO} fontSize={13} fontWeight={700} letterSpacing={2} style={{ fill: accRead }}
              opacity={showNums ? ro * 0.85 * (ts > 0.15 ? 1 : 0) : 0}
            >
              {`${locked ? "LOCK ●" : "SCAN"} ${String(Math.round(ret.focus.x + 96)).padStart(4, "0")}`}
            </text>
          </svg>
        )}
      </div>
    </div>
  );
}

/** 外壳:醒目 · 垫底板时整张换成 AimHitPlate(动法照搬隔离 Opus 原作);否则原卡一点不变 */
function AimHit(props: EffectProps<AimHitParams>) {
  return useEmph() === "plate" ? <AimHitPlate {...props} /> : <AimHitBase {...props} />;
}

export const aimHitDef: EffectDef<AimHitParams> = {
  id: "aim-hit",
  vTier: "half",

  name: "AimHit",
  description: "指哪打哪 · 准星逐个命中候选项,命中即点亮,末尾砸结论",
  tags: ["扫过点亮", "逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    kicker: "AIM · HIT",
    kickerZh: "准星逐个命中",
    items: "准星瞄准|target\n逐个命中|palette\n命中点亮|pen\n最后砸结论|brain",
    hitAt: 0.2,
    stepMs: 800,
    punch: "指哪打哪",
    punchEn: "POINT & HIT",
    punchHi: "",
    punchAt: 2.6,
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
    { key: "kicker", label: "眉题(英文等宽)", type: "text" },
    { key: "kickerZh", label: "眉题中文小注", type: "text" },
    { key: "items", label: "候选项(一行一条:文字|图标名)", type: "textarea", rows: 4 },
    { key: "hitAt", label: "第一击命中秒(卡点)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "stepMs", label: "每一击的间隔", type: "range", min: 200, max: 3000, step: 50, unit: "ms" },
    { key: "punch", label: "结论巨字(可空)", type: "text" },
    { key: "punchEn", label: "结论 EN 小字", type: "text" },
    { key: "punchHi", label: "结论里标强调色的字(精修版,空=标前一半)", type: "text" },
    { key: "punchAt", label: "巨字砸下秒(卡点)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "showNums", label: "行尾编号和扫描读数(精修版)", type: "toggle" },
    { key: "boardW", label: "卡片宽度(精修版,0=自动)", type: "range", min: 0, max: 900, step: 10, unit: "px" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: AimHit,
};

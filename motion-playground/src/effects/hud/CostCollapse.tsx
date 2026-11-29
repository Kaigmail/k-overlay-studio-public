import { useContext, useId, type ReactElement } from "react";
import { StageRatioContext, stageRatio } from "../../stage";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  GLASS_CONTROLS,
  GLASS_DEFAULTS,
  glassClass,
  glassVars,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface CostCollapseParams {
  theme: "dark" | "light";
  position: "left" | "right" | "center";
  /** 眉题(英文等宽) */
  kicker: string;
  /** 眉题中文小注 */
  kickerZh: string;
  /** 左组(表盘)名目 */
  aZh: string;
  aEn: string;
  /** 右组(币柱)名目 */
  bZh: string;
  bEn: string;
  /** 每组几件(表盘个数 = 币的个数) */
  count: number;
  /** 塌完还剩百分之几 */
  keepPct: number;
  /** 一起塌下去的秒(卡点:说到「大幅下降」那一刻) */
  dropAt: number;
  /** 结论巨字(可空) */
  punch: string;
  punchEn: string;
  /** 巨字砸下的秒 */
  punchAt: number;
  /** 新动效:左组每件的样子 dial = 秒表(指针在走)/ dot = 圆点 / square = 方块 */
  aShape?: "dial" | "dot" | "square";
  /** 新动效:右组叠起来的样子 coin = 硬币 / slab = 方砖 */
  bShape?: "coin" | "slab";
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

/** 一只小表盘:秒针一直在走,塌下去时整只缩掉 */
function ClockFace() {
  return (
    <svg className="ccl-clock" viewBox="0 0 40 40" aria-hidden>
      <circle className="ccl-dial" cx="20" cy="20" r="16" />
      <line className="ccl-hh" x1="20" y1="20" x2="20" y2="11" />
      <line className="ccl-mh" x1="20" y1="20" x2="27" y2="20" />
    </svg>
  );
}

/**
 * 成本坍缩卡:左边一堆小表盘(时间)、右边一柱小圆币(TOKEN),
 * 讲到「大幅下降」那一刻两组一起塌 —— 表盘哗地缩小消失,币柱矮下去一大截,
 * 各自留下降幅小注,最后砸出结论巨字。
 * 语义是「量级掉下来」,靠数量和高度演,不靠写百分数。
 */
function CostCollapseClassic({ params, playToken }: EffectProps<CostCollapseParams>) {
  const { position, kicker, kickerZh, aZh, aEn, bZh, bEn, count, keepPct, dropAt, punch, punchEn, punchAt, accent } =
    params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params, playToken);

  const n = Math.max(3, Math.min(48, Math.round(count || 18)));
  const keep = Math.max(1, Math.round((n * Math.max(2, Math.min(80, keepPct || 15))) / 100));
  const down = elapsed >= Math.max(dropAt ?? 1, 0.1);
  const punched = punch ? elapsed >= Math.max(punchAt ?? dropAt + 1, 0.1) : false;
  const cutPct = Math.round(((n - keep) / n) * 100);

  const cells = Array.from({ length: n }, (_, i) => i);
  /* 塌缩进度逐件由 elapsed 算(不用 CSS transition):
     transition 的相位在虚拟时钟下不受控,导出会和预览对不上 */
  const fall = (delay: number, dur = 0.64) => {
    const p = Math.max(0, Math.min(1, (elapsed - (dropAt ?? 1) - delay) / dur));
    return p * p * (3 - 2 * p); // smoothstep,两头缓
  };
  const cutE = fall(0.34, 0.42);
  const punchE = punch
    ? (() => {
        const p = Math.max(0, Math.min(1, (elapsed - Math.max(punchAt ?? 0, 0.1)) / 0.38));
        return 1 - Math.pow(1 - p, 3);
      })()
    : 0;

  return (
    <div
      data-fx-role="group" className={`hud ${glassClass(params.glass)} ccl hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""} ${down ? "is-down" : ""} ${punched ? "is-punched" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      {(kicker || kickerZh) && (
        <div className="ccl-head hud-fade">
          {kicker && <span className="ccl-kick">{kicker}</span>}
          {kickerZh && <span className="ccl-kick-zh">{kickerZh}</span>}
        </div>
      )}

      <div className="ccl-cols">
        {/* 时间:一堆表盘 */}
        <div className="ccl-col">
          <div className="ccl-grid">
            {cells.map((i) => {
              const e = fall(i * 0.026);
              const gone = i < n - keep;
              return (
                <span
                  key={i}
                  className="ccl-cell"
                  style={
                    gone
                      ? { opacity: 1 - e, transform: `scale(${1 - 0.88 * e}) translateY(${26 * e}px)` }
                      : { transform: `scale(${1 - 0.34 * e})` }
                  }
                >
                  <ClockFace />
                </span>
              );
            })}
          </div>
          <div className="ccl-foot">
            <b data-fx-role="label" className="ccl-name">{aZh}</b>
            {aEn && <span data-fx-role="label" className="ccl-en">{aEn}</span>}
            <span data-fx-role="reading" className="ccl-cut" style={{ opacity: cutE, transform: `translateY(${(1 - cutE) * 6}px)` }}>
              −{cutPct}%
            </span>
          </div>
        </div>

        {/* TOKEN:一柱小圆币 */}
        <div className="ccl-col ccl-col--stack">
          <div className="ccl-stack">
            {cells.map((i) => {
              const e = fall((n - i) * 0.022);
              const gone = i >= keep;
              return (
                <span
                  key={i}
                  className="ccl-coin"
                  style={
                    gone
                      ? {
                          opacity: 1 - e,
                          transform: `translateY(${-22 * e}px) scaleX(${1 - 0.65 * e})`,
                          marginTop: `${-17 * e}px`,
                        }
                      : undefined
                  }
                />
              );
            })}
          </div>
          <div className="ccl-foot">
            <b data-fx-role="label" className="ccl-name">{bZh}</b>
            {bEn && <span data-fx-role="label" className="ccl-en">{bEn}</span>}
            <span data-fx-role="reading" className="ccl-cut" style={{ opacity: cutE, transform: `translateY(${(1 - cutE) * 6}px)` }}>
              −{cutPct}%
            </span>
          </div>
        </div>
      </div>

      {punch && (
        <div data-fx-role="label" className="ccl-punch" style={{ opacity: punchE, transform: `scale(${1.28 - 0.28 * punchE})` }}>
          <b>{punch}</b>
          {punchEn && <i>{punchEn}</i>}
        </div>
      )}
    </div>
  );
}

/* ===================== 醒目 · 垫底板:成本坍缩板 =====================
 * 动法逐拍照搬隔离 Opus 的一次性作品(canvas 版 renderAt),改成 SVG + 行内样式:
 * 深色底板从左擦入 → 两组同一条地平线(左秒表格、右币柱)逐件弹入,秒表指针飞转、顶层币流光 →
 * dropAt 前 0.14s 微微膨胀蓄力 → 秒表从上往下逐行内爆成小火花、币柱下沉并甩飞几枚翻转 →
 * 落地整板轻震、剩下的件压扁回弹,原高度留橙色虚线,百分比从 100% 数到 keepPct →
 * punchAt 结论大字从 1.7 倍砸下(冲击条 + 下划线横扫 + 二次震动),分隔线先隐去 → 最后 0.4s 左移淡出。
 * 坐标系 = 参考作品底板内的局部像素(底板 640 宽);安全区放不下时整体按 k 等比缩。 */
const cc = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const cSeg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : cc((t - a) / (b - a))); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const cOut = (p: number) => 1 - Math.pow(1 - p, 3);
const cIn = (p: number) => p * p * p;
const cIO = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const cBack = (p: number, s = 1.9) => 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2);
const cHash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** 阻尼冲击:t0 时为 0,之后衰减振荡 */
const cRing = (t: number, t0: number, f = 26, k = 14) => (t < t0 ? 0 : Math.exp(-k * (t - t0)) * Math.sin(f * (t - t0)));
const f2 = (n: number) => n.toFixed(2);

/* 字宽估算 + 先换行再缩字号 */
const cGlyph = (ch: string) => (/[⺀-￿]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : 0.56);
const cTextW = (s: string, fs: number, ls = 0) => Array.from(s).reduce((w, ch) => w + cGlyph(ch) * fs + ls, 0);
const cMonoW = (s: string, fs: number, ls = 0) => Array.from(s).length * (fs * 0.6 + ls);
const NO_HEAD = /^[，,、。.;；:：!！?？)）」』%]/;
/** 一分为二:优先挑离中点最近的空格;中文按宽度对半,行首不放标点、不拆英文单词 */
function cSplit2(s: string): [string, string] {
  const cs = Array.from(s);
  const total = cs.reduce((w, ch) => w + cGlyph(ch), 0);
  let best = -1;
  let bestD = Infinity;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += cGlyph(cs[i - 1]);
    const prev = cs[i - 1];
    const cur = cs[i];
    if (NO_HEAD.test(cur)) continue;
    if (/[A-Za-z0-9]/.test(prev) && /[A-Za-z0-9]/.test(cur)) continue;
    const d = Math.abs(acc - total / 2) - (cur === " " || prev === " " ? 0.6 : 0);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (best < 0) best = Math.max(1, Math.floor(cs.length / 2));
  return [cs.slice(0, best).join("").trim(), cs.slice(best).join("").trim()];
}
/** 顺序:单行原字号 → 单行微缩 → 两行(从原字号往下缩) → 下限字号两行(仍放不下交给 textLength 压字距) */
function cFit(s: string, maxW: number, base: number, oneLineMin: number, min: number, ls = 0) {
  for (let fs = base; fs >= oneLineMin; fs--) if (cTextW(s, fs, ls) <= maxW) return { fs, lines: [s] };
  if (Array.from(s).length >= 2) {
    const two = cSplit2(s);
    for (let fs = base; fs >= min; fs--) if (Math.max(cTextW(two[0], fs, ls), cTextW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
    return { fs: min, lines: two };
  }
  return { fs: Math.max(min, oneLineMin), lines: [s] };
}
/** 安全区里卡片最大宽度(同 RuleCard):左锚右缘 ≤ x700;右锚左缘 ≥ x1220;竖版左右各留 48。
 *  躲脸只按默认大小、默认位置(scale=1、offsetX=0)算:用户拉大/拖开就是自己选的,卡按比例真变大、锁宽只平移;
 *  不出画按真实 scale、offsetX 算(离边 48)。返回 [躲脸宽, 不出画宽] */
function cMaxWidth(position: string, ratio: string, ox: number, s: number): [number, number] {
  const vert = ratio === "v";
  const stageW = vert ? 1080 : 1920;
  if (position !== "left" && position !== "right") return [Infinity, (stageW - 96 - 2 * Math.abs(ox)) / s];
  const face = vert ? Infinity : cWidthWithin(stageW, position, 1, 0, 1220);
  return [face, cWidthWithin(stageW, position, s, ox, 48)];
}
/** 卡的远端边不越过离画面边 limit 的那条线时,允许的最大宽(左锚缩放原点在左边,右锚在右边:近端边固定只往里长) */
function cWidthWithin(stageW: number, position: string, s: number, ox: number, limit: number) {
  if (position === "left") return (stageW - limit - 120 - ox) / s;
  return (stageW - 120 + ox - limit) / s;
}

const C_PW = 640; // 底板宽(参考作品)
const C_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const C_MONO = '"SF Mono", Menlo, Consolas, "PingFang SC", monospace';
const C_RX = 72;
const C_RY = 15;
const C_TH = 9;
const LC = 160; // 左组中心
const RC = 480; // 右组中心

function CostCollapsePlate({ params, playToken }: EffectProps<CostCollapseParams>) {
  const bare = usePlateBare(); // 新动效·无底板:不画深色底板和描边,橙色脊线/秒表/硬币/砸字都保留,灰字提亮
  const { position, accent } = params;
  const uid = useId().replace(/:/g, "");
  const tRaw = useCardElapsed(params, playToken);
  const end = (params as { __end?: number }).__end;
  const dur = typeof end === "number" ? Math.max(0, end - (params.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(tRaw, dur));
  const ratio = useContext(StageRatioContext) ?? stageRatio();
  const cardScale = Number((params as { scale?: number }).scale) || 1;
  // 锁住版式(默认):版面按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const [faceW, frameR] = cMaxWidth(position ?? "left", ratio, params.offsetX ?? 0, cardScale);
  const frame0 = cMaxWidth(position ?? "left", ratio, 0, cardScale)[1];
  const frameW = params.reflowOnDrag ? frameR : frame0;
  // 躲脸宽先夹在 540~640(字号下限);快出画才再往下收(整体等比缩小)
  const W = Math.round(Math.max(300, Math.min(cc(faceW, 540, C_PW), frameW)));
  const fitX = lockFit(params.reflowOnDrag, frameR, frame0, W);
  const k = W / C_PW; // 版面整体缩放;字号下限按缩放后实际像素算

  const OR = "var(--hud-acc)";
  const OR_L = "color-mix(in srgb, var(--hud-acc) 55%, white)";
  const OR_T = "color-mix(in srgb, var(--hud-acc) 30%, white)"; // 刻度/币内圈的浅色
  const OR_D = "color-mix(in srgb, var(--hud-acc) 72%, black)";
  const OR_M = "color-mix(in srgb, var(--hud-acc) 90%, black)";
  const OR_DD = "color-mix(in srgb, var(--hud-acc) 52%, black)";

  // ---- 卡点 ----
  const T_COLLAPSE = Math.max(0.1, params.dropAt ?? 1.3);
  const punch = (params.punch ?? "").trim();
  const T_SLAM = punch ? Math.max(0.1, params.punchAt ?? T_COLLAPSE + 0.6) : Infinity;
  const spd = usePlateSpeed();
  const T_EXIT = dur - 0.4 / spd;

  // ---- 图形(通用化:秒表/硬币是默认样子,换话题时可换成圆点/方块、方砖)----
  const aShape = params.aShape ?? "dial";
  const slab = params.bShape === "slab";
  // 动画速度:卡点秒数不动,各卡点之后的动作按它加快(tE/tC/tS = 以 0 / 塌下 / 砸下 为起点的加速时间,退场仍用真实时间)
  const tE = t * spd;
  const tAt = (a: number) => (Number.isFinite(a) ? a + (t - a) * spd : t);
  const tC = tAt(T_COLLAPSE);
  const tS = tAt(T_SLAM);

  // ---- 数量 ----
  const n = Math.max(3, Math.min(48, Math.round(params.count || 24)));
  const keepPct = Math.max(2, Math.min(80, params.keepPct || 15));
  const KEEP0 = Math.max(1, Math.min(n - 1, Math.round((n * keepPct) / 100)));

  // ---- 版面(纵向):眉题占一行 → 秒表/币柱 → 地平线 → 名目两行 ----
  const kick = (params.kicker ?? "").trim();
  const kickZh = (params.kickerZh ?? "").trim();
  const headH = kick || kickZh ? 50 : 0;
  const BASE = 414 + headH;
  const labMax = 296;
  const labA = cFit(params.aZh ?? "", labMax, 34, 32, Math.max(30, 30 / k));
  const labB = cFit(params.bZh ?? "", labMax, 34, 32, Math.max(30, 30 / k));
  const labLines = Math.max(labA.lines.length, labB.lines.length);
  const labFs = Math.min(labA.fs, labB.fs);
  const labLH = labFs * 1.18;
  const labExtra = (labLines - 1) * labLH;
  const H = 548 + headH + labExtra;

  // 秒表格:在 256×374 的格子里挑每行几只最大(参考 24 只 = 4×6、每只 54)
  let cols = 4;
  let D = 0;
  let best = -Infinity;
  for (const c of [4, 3, 5, 2, 6, 7, 8]) {
    const rows = Math.ceil(n / c);
    const d = Math.min(54, (256 + 10) / c - 10, (374 + 10) / rows - 10);
    // 顶行只剩零星一两只会很怪:按少 6px 记分,优先排得整齐的列数
    const rem = n % c;
    const score = d - (rem > 0 && rem / c < 0.5 ? 6 : 0);
    if (score > best + 0.01) {
      best = score;
      D = d;
      cols = c;
    }
  }
  const rows = Math.ceil(n / cols);
  const GAP = 10 * (D / 54);
  const ds = D / 54;
  const gridW = cols * D + (cols - 1) * GAP;
  const GX0 = LC - gridW / 2;
  const rowF = rows > 1 ? Math.min(1, 5 / (rows - 1)) : 1;
  // 币柱:24 枚每枚 13px,更多就压扁间距,总高不超过参考作品
  const STEP = Math.min(13, 299 / Math.max(1, n - 1));
  const coinF = Math.min(1, 23 / Math.max(1, n - 1));

  // ---- 结论大字 ----
  const pf = cFit(punch, 560, 104, 92, Math.max(44, 44 / k), 0);
  const pLH = pf.fs * 1.08;
  const pcx = 320;
  const blockUp = (pf.lines.length - 1) * pLH;
  const pcy0 = 230 + headH + ((pf.lines.length - 1) * pf.fs * 1.08) / 2; // 最后一行基线;两行时整体下移半行,别顶到底板上沿
  const punchEn = (params.punchEn ?? "").trim();
  // 结论大字避让留存图形:keepPct 高时剩下的秒表/币柱变高。先把大字往上挪(最多挪到眉题下),
  // 还压着就给留存高度封顶(少留几只;百分比读数照旧按 keepPct)。默认 15% 时两者都不触发。
  const survTop = (kp: number) =>
    Math.min(BASE - Math.ceil(kp / cols) * (D + GAP) + GAP, BASE - C_RY - 4 - (kp - 1) * STEP - C_RY);
  const pBot = (y: number) => y + (punchEn ? 56 : 22) + 16; // 下划线/英文小字底 + 留白
  const pcyMin = headH + 28 + blockUp + pf.fs * 0.8; // 字顶不顶到眉题/底板上沿
  const pcy = punch ? Math.max(Math.min(pcy0, pcy0 - (pBot(pcy0) - survTop(KEEP0))), Math.min(pcy0, pcyMin)) : pcy0;
  let KEEP = KEEP0;
  if (punch) while (KEEP > 1 && survTop(KEEP) < pBot(pcy)) KEEP--;

  // ---- 全局节拍 ----
  const enter = cOut(cSeg(tE, 0, 0.32));
  const exitP = Number.isFinite(dur) ? cIn(cSeg(t, T_EXIT, dur)) : 0;
  const cP = cSeg(tC, T_COLLAPSE, T_COLLAPSE + 0.42);
  const pre = Math.sin(Math.PI * cSeg(tC, T_COLLAPSE - 0.14, T_COLLAPSE + 0.04)); // 蓄力膨胀
  const landT = T_COLLAPSE + 0.42;
  const shY = cRing(tC, landT, 30, 16) * 5 + cRing(tS, T_SLAM + 0.1, 34, 13) * 8;
  const shX = cRing(tS, T_SLAM + 0.1, 41, 15) * 3;
  const pw = C_PW * (0.35 + 0.65 * enter);
  const cA = cSeg(tE, 0.06, 0.34);
  const visible = t < dur;

  // ---- 秒表 ----
  const dials: ReactElement[] = [];
  for (let j = 0; j < n; j++) {
    // j 从底行左边起数;rb = 从下往上第几行,r = 从上往下第几行
    const rb = Math.floor(j / cols);
    const inRow = Math.min(cols, n - rb * cols);
    const c = j % cols;
    const r = rows - 1 - rb;
    const rowX0 = LC - (inRow * D + (inRow - 1) * GAP) / 2;
    const x = rowX0 + c * (D + GAP) + D / 2;
    let y = BASE - rb * (D + GAP) - D / 2;
    const d0In = 0.04 + rb * 0.025 * rowF + c * 0.01;
    const inP = cOut(cSeg(tE, d0In, d0In + 0.26));
    const w1 = 5 + cHash(j) * 4; // 指针飞转:时间在烧
    const ang = cHash(j + 50) * 6.28 + w1 * Math.min(t, T_COLLAPSE) * spd + 0.8 * Math.max(0, tC - T_COLLAPSE);
    let s = (0.55 + 0.45 * cBack(inP, 2.2)) * (1 + 0.06 * pre);
    let a = inP * cA;
    if (j >= KEEP) {
      const d0 = T_COLLAPSE + r * 0.035 * rowF + c * 0.012;
      const p = cSeg(tC, d0, d0 + 0.3);
      s *= 1 - cIn(p) * 0.98;
      y += 70 * ds * cIn(p);
      a *= 1 - p * p;
      const sp = cSeg(tC, d0 + 0.26, d0 + 0.46);
      dials.push(
        <g key={`d${j}`}>
          {sp > 0 && sp < 1 && (
            <circle cx={f2(x)} cy={f2(y)} r={f2((3 + 18 * cOut(sp)) * ds)} fill="none" style={{ stroke: OR }} strokeWidth={1.5} opacity={f2((1 - sp) * 0.8 * cA)} />
          )}
          <Dial x={x} y={y} s={s * ds} a={a} ang={ang} hot={false} OR={OR} TICK={OR_T} shape={aShape} />
        </g>,
      );
    } else {
      // 幸存的:略缩一点,落地压扁回弹
      const kk = cIO(cP);
      s *= 1 - 0.12 * kk;
      const sq = cRing(tC, landT, 30, 12) * 0.12;
      dials.push(
        <g key={`d${j}`} transform={`translate(${f2(x)} ${f2(BASE)}) scale(${(1 + sq).toFixed(4)} ${(1 - sq).toFixed(4)}) translate(${f2(-x)} ${f2(-BASE)})`}>
          <Dial x={x} y={y + (D / 2) * 0.12 * kk} s={s * ds} a={a} ang={ang} hot={cP > 0.9} OR={OR} TICK={OR_T} shape={aShape} />
        </g>,
      );
    }
  }

  // ---- 币柱 ----
  const coins: ReactElement[] = [];
  for (let i = 0; i < n; i++) {
    const y0 = BASE - C_RY - 4 - i * STEP;
    const d0In = 0.03 + i * 0.012 * coinF;
    const inP = cOut(cSeg(tE, d0In, d0In + 0.19));
    let y = y0 - 26 * (1 - inP);
    let a = inP * cA;
    let flip = 1;
    let x = RC;
    const glint = ((tE * 0.9 + i * 0.045) % 1.6) / 1.6;
    let shine = i >= n - 4 && t < T_COLLAPSE ? glint * 1.6 - 0.3 : 0;
    // 甩飞的:从顶往下每隔 3 枚一枚,左右交替(参考 24 枚里甩 7 枚)
    const fromTop = n - 1 - i;
    const eject = i > KEEP && fromTop % 3 === 0 ? (Math.floor(fromTop / 3) % 2 === 0 ? -1 : 1) : 0;
    if (i >= KEEP) {
      const d0 = T_COLLAPSE + fromTop * 0.006 * coinF;
      const p = cSeg(tC, d0, d0 + 0.4);
      if (eject && p > 0) {
        const tt = tC - d0;
        x = RC + eject * (110 + 90 * cHash(i)) * tt * 1.6;
        y = y0 + (-320 * tt + 1700 * tt * tt);
        flip = Math.cos(tt * (14 + 6 * cHash(i + 9)));
        a *= 1 - cSeg(tt, 0.2, 0.5);
        shine = 0;
      } else {
        const yT = BASE - C_RY - 4 - (KEEP - 1) * STEP;
        y = y0 + (yT - y0) * cIn(p);
        a *= 1 - cSeg(p, 0.55, 1);
      }
    } else {
      const sq = cRing(tC, landT, 30, 12);
      y += sq * 3 * (i + 1);
      if (cP >= 1 && t < T_EXIT) shine = i === KEEP - 1 ? ((tC - landT) * 1.2) % 2 - 0.3 : 0;
    }
    if (a <= 0.01) continue;
    const ry = Math.abs(C_RY * flip);
    const sx = x - C_RX + shine * C_RX * 2;
    coins.push(
      <g key={`c${i}`} opacity={f2(a)}>
        {slab ? (
          <>
            {/* 方砖:顶面 + 侧面,和硬币同尺寸、同叠法 */}
            <rect x={f2(x - C_RX)} y={f2(y - ry)} width={C_RX * 2} height={f2(2 * ry + C_TH)} rx={5} fill={`url(#${uid}side)`} />
            <rect x={f2(x - C_RX)} y={f2(y - ry)} width={C_RX * 2} height={f2(2 * ry)} rx={5} fill={`url(#${uid}top)`} />
            <rect x={f2(x - C_RX * 0.72)} y={f2(y - ry * 0.5)} width={f2(C_RX * 1.44)} height={f2(ry)} rx={3} fill="none" style={{ stroke: OR_T }} strokeWidth={1.2} opacity={0.8} />
          </>
        ) : (
          <>
            <path
              d={`M${f2(x + C_RX)} ${f2(y + C_TH)} A${C_RX} ${f2(ry)} 0 0 1 ${f2(x - C_RX)} ${f2(y + C_TH)} L${f2(x - C_RX)} ${f2(y)} A${C_RX} ${f2(ry)} 0 0 0 ${f2(x + C_RX)} ${f2(y)} Z`}
              fill={`url(#${uid}side)`}
            />
            <ellipse cx={f2(x)} cy={f2(y)} rx={C_RX} ry={f2(ry)} fill={`url(#${uid}top)`} />
            <ellipse cx={f2(x)} cy={f2(y)} rx={f2(C_RX * 0.72)} ry={f2(ry * 0.72)} fill="none" style={{ stroke: OR_T }} strokeWidth={1.2} opacity={0.8} />
          </>
        )}
        {shine > 0 && (
          <>
            <clipPath id={`${uid}cl${i}`}>
              {slab ? <rect x={f2(x - C_RX)} y={f2(y - ry)} width={C_RX * 2} height={f2(2 * ry)} rx={5} /> : <ellipse cx={f2(x)} cy={f2(y)} rx={C_RX} ry={f2(ry)} />}
            </clipPath>
            <rect x={f2(sx - 26)} y={f2(y - 20)} width={52} height={40} fill={`url(#${uid}glint)`} clipPath={`url(#${uid}cl${i})`} />
          </>
        )}
      </g>,
    );
  }

  // ---- 名目 + 实时百分比 ----
  const pct = Math.round(100 - (100 - keepPct) * cIO(cP));
  const lab = cSeg(tE, 0.12, 0.36);
  const ly = BASE + 52 + 10 * (1 - cOut(lab));
  const enY = ly + labExtra + 34;
  const enFs = Math.max(18, 18 / k);
  const pctFs = Math.max(20, 18 / k);
  const pctCol = cP > 0 ? OR : bare ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.7)";
  const labelCol = (cx: number, fit: { fs: number; lines: string[] }, en: string, key: string) => {
    const enW = en ? cMonoW(en, enFs, 4) : 0;
    const pctW = cMonoW(`${pct}%`, pctFs, 1);
    // 参考:EN 右对齐在中线左 10、百分比左对齐在中线右 4;EN 太长就整行居中
    const fits = enW <= 140;
    const enRight = fits ? cx - 10 : cx - (enW + 14 + pctW) / 2 + enW;
    const pctLeft = !en ? cx - pctW / 2 : fits ? cx + 4 : enRight + 14;
    const lh = labFs * 1.18;
    return (
      <g key={key}>
        <text x={cx} y={f2(ly)} textAnchor="middle" fontSize={labFs} fontWeight={700} fill="#fff" data-fx-role="label">
          {fit.lines.map((ln, li) => (
            <tspan key={li} x={cx} dy={li === 0 ? 0 : f2(lh)}>
              {ln}
            </tspan>
          ))}
        </text>
        {en && (
          <text x={f2(enRight)} y={f2(enY)} textAnchor="end" fontSize={f2(enFs)} fontWeight={600} fontFamily={C_MONO} style={{ fill: OR_L, letterSpacing: "4px" }}
            {...(enW > 290 ? { textLength: 290, lengthAdjust: "spacingAndGlyphs" } : {})}>
            {en}
          </text>
        )}
        <text x={f2(pctLeft)} y={f2(enY + 1)} textAnchor="start" fontSize={f2(pctFs)} fontWeight={700} fontFamily={C_MONO} style={{ fill: pctCol, letterSpacing: "1px" }} data-fx-role="reading">
          {pct}%
        </text>
      </g>
    );
  };

  // ---- 结论大字(版位见上方避让) ----
  const sP = punch ? cSeg(tS, T_SLAM, T_SLAM + 0.24) : 0;
  const uw = Math.min(580, Math.max(...pf.lines.map((l) => cTextW(l, pf.fs)), 120));
  const sc = 1.7 - 0.7 * cBack(sP, 2.6);
  const fb = cSeg(tS, T_SLAM + 0.08, T_SLAM + 0.34);
  const u = cOut(cSeg(tS, T_SLAM + 0.14, T_SLAM + 0.42));
  const oy = pcy - 40 - blockUp / 2 - 34 * (1 - cOut(sP)); // 缩放原点(参考:基线上方 40)

  return (
    <div
      className={`hud cclx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出,退场由照搬的左移淡出负责
      // 右锚从右边缘缩放:拉大只往左长,右缘不出画(换卡居中时交给 CSS 的中心缩放)
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1,
        ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "right center" } : null),
      }}
    >
      <div data-fx-role="group" style={{ position: "relative", width: W, height: Math.round(H * k), zoom: fitX < 1 ? fitX : undefined }}>
        {visible && (
          <svg
            width={W}
            height={Math.round(H * k)}
            viewBox={`0 0 ${C_PW} ${f2(H)}`}
            style={{ position: "absolute", left: 0, top: 0, overflow: "visible", filter: bare ? BARE_SHADOW : undefined }}
            aria-hidden
          >
            <defs>
              <linearGradient id={`${uid}side`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" style={{ stopColor: OR_D }} />
                <stop offset="0.45" style={{ stopColor: OR_M }} />
                <stop offset="1" style={{ stopColor: OR_DD }} />
              </linearGradient>
              <linearGradient id={`${uid}top`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" style={{ stopColor: OR_L }} />
                <stop offset="0.55" style={{ stopColor: OR }} />
                <stop offset="1" style={{ stopColor: OR_M }} />
              </linearGradient>
              <linearGradient id={`${uid}glint`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#fff" stopOpacity={0} />
                <stop offset="0.5" stopColor="#fff" stopOpacity={0.75} />
                <stop offset="1" stopColor="#fff" stopOpacity={0} />
              </linearGradient>
              <filter id={`${uid}sh`} x="-20%" y="-20%" width="140%" height="150%">
                <feDropShadow dx="0" dy="12" stdDeviation="20" floodColor="#000" floodOpacity="0.35" />
              </filter>
              <filter id={`${uid}glow`} x="-30%" y="-60%" width="160%" height="220%">
                <feDropShadow dx="0" dy="0" stdDeviation="13" style={{ floodColor: OR }} floodOpacity="0.55" />
              </filter>
              <clipPath id={`${uid}clip`}>
                <rect x={0} y={0} width={f2(pw)} height={f2(H)} rx={26} />
              </clipPath>
            </defs>

            <g transform={`translate(${f2(-70 * exitP + shX)} ${f2(shY)})`} opacity={f2(1 - exitP)}>
              {/* 底板:从左边擦入 */}
              <g opacity={f2(enter)}>
                {!bare && <rect x={0} y={0} width={f2(pw)} height={f2(H)} rx={26} fill="rgba(22,17,14,0.84)" filter={`url(#${uid}sh)`} />}
                {!bare && <rect x={0.5} y={0.5} width={f2(pw - 1)} height={f2(H - 1)} rx={26} fill="none" style={{ stroke: OR_L }} strokeOpacity={0.3} strokeWidth={1} />}
                <rect x={0} y={34} width={5} height={f2(H - 68)} rx={2.5} style={{ fill: OR }} />
              </g>

              <g clipPath={`url(#${uid}clip)`}>
                {/* 眉题(参考作品没有,卡片有:放在底板顶上一行) */}
                {headH > 0 && (
                  <g opacity={f2(lab)}>
                    <text x={30} y={f2(44 + 10 * (1 - cOut(lab)))} fontSize={f2(Math.max(18, 18 / k))} fontWeight={700} fontFamily={C_MONO} style={{ fill: OR_L, letterSpacing: "4px" }}
                      {...(cMonoW(kick, 18, 4) + cTextW(kickZh, 20) > 560 ? { textLength: 560, lengthAdjust: "spacingAndGlyphs" } : {})}>
                      {kick}
                      {kickZh && (
                        <tspan dx={kick ? 14 : 0} fontFamily={C_FONT} fontWeight={500} fontSize={f2(Math.max(20, 18 / k))} fill={bare ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.62)"} style={{ letterSpacing: "0px" }}>
                          {kickZh}
                        </tspan>
                      )}
                    </text>
                  </g>
                )}

                {/* 地平线 + 中间分隔线(砸字前隐去) */}
                <g opacity={f2(cA)}>
                  <rect x={30} y={BASE + 2} width={C_PW - 60} height={1.5} fill="rgba(255,255,255,0.18)" />
                  <rect x={320} y={headH + 40} width={1} height={f2(BASE - headH - 40)} fill="rgba(255,255,255,0.18)" opacity={f2(1 - cSeg(tS, T_SLAM - 0.1, T_SLAM + 0.05))} />
                </g>

                {/* 「之前」的高度:橙色虚线 */}
                {(() => {
                  const ghost = cOut(cSeg(tC, T_COLLAPSE + 0.12, T_COLLAPSE + 0.5));
                  // 大字被上移避让时虚线会穿过大字:砸下时淡掉(默认版位不触发)
                  const gFade = pcy < pcy0 ? 1 - cSeg(tS, T_SLAM - 0.1, T_SLAM + 0.15) : 1;
                  if (ghost <= 0 || gFade <= 0) return null;
                  const gy1 = BASE - rows * (D + GAP) + GAP;
                  const gy2 = BASE - C_RY - 4 - (n - 1) * STEP - C_RY;
                  return (
                    <g opacity={f2(ghost * 0.55 * gFade)} style={{ stroke: OR_L }} strokeWidth={1.5} strokeDasharray="6 7" fill="none">
                      <line x1={f2(GX0)} y1={f2(gy1)} x2={f2(GX0 + gridW * ghost)} y2={f2(gy1)} />
                      <line x1={RC - C_RX} y1={f2(gy2)} x2={f2(RC - C_RX + 2 * C_RX * ghost)} y2={f2(gy2)} />
                    </g>
                  );
                })()}

                {dials}
                {coins}

                <g opacity={f2(lab)} fontFamily={C_FONT}>
                  {labelCol(LC, labA, (params.aEn ?? "").trim(), "a")}
                  {labelCol(RC, labB, (params.bEn ?? "").trim(), "b")}
                </g>

                {/* 结论砸字 */}
                {sP > 0 && (
                  <g>
                    <g opacity={f2(cc(sP * 4))}>
                      <rect
                        x={f2(pcx - ((uw + 124) / 2) * cOut(fb))}
                        y={f2(pcy - 66 - blockUp)}
                        width={f2((uw + 124) * cOut(fb))}
                        height={f2(92 + blockUp)}
                        style={{ fill: OR }}
                        opacity={f2((1 - fb) * 0.55)}
                      />
                      <g transform={`translate(${pcx} ${f2(oy)}) scale(${sc.toFixed(4)}) translate(${-pcx} ${f2(-(pcy - 40 - blockUp / 2))})`}>
                        <text x={pcx} y={f2(pcy - blockUp)} textAnchor="middle" fontSize={pf.fs} fontWeight={900} fontFamily={C_FONT} style={{ fill: OR }} filter={`url(#${uid}glow)`} data-fx-role="label">
                          {pf.lines.map((ln, li) => (
                            <tspan key={li} x={pcx} dy={li === 0 ? 0 : f2(pLH)}>
                              {ln}
                            </tspan>
                          ))}
                        </text>
                      </g>
                    </g>
                    <g opacity={f2(u)}>
                      <rect x={f2(pcx - uw / 2)} y={pcy + 16} width={f2(uw * u)} height={5} style={{ fill: OR }} />
                      {punchEn && (
                        <text x={f2(pcx + uw / 2)} y={pcy + 50} textAnchor="end" fontSize={f2(Math.max(18, 18 / k))} fontWeight={700} fontFamily={C_MONO} fill="#fff" style={{ letterSpacing: "5px" }}>
                          {`↓ ${punchEn}`}
                        </text>
                      )}
                    </g>
                  </g>
                )}
              </g>
            </g>
          </svg>
        )}
      </div>
    </div>
  );
}

/** 一只秒表(参考作品 dial()):表冠 + 表盘 + 12 刻度 + 已走扇形 + 白指针 */
function Dial({ x, y, s, a, ang, hot, OR, TICK, shape = "dial" }: { x: number; y: number; s: number; a: number; ang: number; hot: boolean; OR: string; TICK: string; shape?: "dial" | "dot" | "square" }) {
  if (s <= 0.01 || a <= 0.01) return null;
  const R = 23 * s;
  // 通用图形:圆点/方块(同尺寸、同描边,不画表冠和指针)
  if (shape === "dot" || shape === "square") {
    const body =
      shape === "dot" ? (
        <circle cx={0} cy={0} r={f2(R)} style={{ fill: OR, stroke: OR }} fillOpacity={hot ? 0.55 : 0.35} strokeWidth={f2(2.6 * s)} />
      ) : (
        <rect x={f2(-R)} y={f2(-R)} width={f2(2 * R)} height={f2(2 * R)} rx={f2(6 * s)} style={{ fill: OR, stroke: OR }} fillOpacity={hot ? 0.55 : 0.35} strokeWidth={f2(2.6 * s)} />
      );
    return (
      <g transform={`translate(${f2(x)} ${f2(y)})`} opacity={f2(a)}>
        {body}
      </g>
    );
  }
  const w = R * 0.62;
  // canvas arc:扫过角 ≥ 2π 时画整圆
  const sweep = ang;
  let wedge: ReactElement;
  if (sweep >= Math.PI * 2 - 1e-4) wedge = <circle cx={0} cy={0} r={f2(w)} style={{ fill: OR }} opacity={0.35} />;
  else {
    const ex = Math.sin(sweep) * w;
    const ey = -Math.cos(sweep) * w;
    wedge = <path d={`M0 0 L0 ${f2(-w)} A${f2(w)} ${f2(w)} 0 ${sweep > Math.PI ? 1 : 0} 1 ${f2(ex)} ${f2(ey)} Z`} style={{ fill: OR }} opacity={0.35} />;
  }
  const ticks = [];
  for (let q = 0; q < 12; q++) {
    const an = (q * Math.PI) / 6;
    const r1 = R * (q % 3 ? 0.78 : 0.66);
    const r2 = R * 0.88;
    ticks.push(<line key={q} x1={f2(Math.cos(an) * r1)} y1={f2(Math.sin(an) * r1)} x2={f2(Math.cos(an) * r2)} y2={f2(Math.sin(an) * r2)} />);
  }
  return (
    <g transform={`translate(${f2(x)} ${f2(y)})`} opacity={f2(a)}>
      <rect x={f2(-3.5 * s)} y={f2(-R - 7 * s)} width={f2(7 * s)} height={f2(5 * s)} rx={f2(1.5 * s)} style={{ fill: OR }} />
      <circle cx={0} cy={0} r={f2(R)} style={{ fill: OR, stroke: OR }} fillOpacity={hot ? 0.22 : 0.1} strokeWidth={f2(2.6 * s)} />
      <g style={{ stroke: TICK }} strokeOpacity={0.75} strokeWidth={f2(1.4 * s)}>
        {ticks}
      </g>
      {wedge}
      <line x1={0} y1={0} x2={f2(Math.sin(ang) * R * 0.78)} y2={f2(-Math.cos(ang) * R * 0.78)} stroke="#fff" strokeWidth={f2(2.2 * s)} strokeLinecap="round" />
      <circle cx={0} cy={0} r={f2(2.6 * s)} fill="#fff" />
    </g>
  );
}


function CostCollapse(props: EffectProps<CostCollapseParams>) {
  // 醒目 · 垫底板:整张换成参考作品的「成本坍缩板」(见 CostCollapsePlate);关着时原版 DOM 一点不变
  return useEmph() === "plate" ? <CostCollapsePlate {...props} /> : <CostCollapseClassic {...props} />;
}

export const costCollapseDef: EffectDef<CostCollapseParams> = {
  id: "cost-collapse",
  vTier: "half",

  name: "CostCollapse",
  description: "成本坍缩 · 一堆表盘缩掉 + 一柱币矮下去,卡点一起塌",
  tags: ["塌缩收拢", "对撞并置"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    kicker: "COST DOWN",
    kickerZh: "眉题中文写这里",
    aZh: "左组名目",
    aEn: "LEFT",
    bZh: "右组名目",
    bEn: "RIGHT",
    count: 18,
    keepPct: 15,
    dropAt: 1.4,
    punch: "结论巨字",
    punchEn: "DOWN",
    punchAt: 3,
    aShape: "dial",
    bShape: "coin",
    accent: "blue",
    ...GLASS_DEFAULTS,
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
    { key: "kicker", label: "眉题(英文等宽)", type: "text" },
    { key: "kickerZh", label: "眉题中文小注", type: "text" },
    { key: "aZh", label: "左组(表盘)名目", type: "text" },
    { key: "aEn", label: "左组 EN 小字", type: "text" },
    { key: "bZh", label: "右组(币柱)名目", type: "text" },
    { key: "bEn", label: "右组 EN 小字", type: "text" },
    {
      key: "aShape",
      label: "左组图形(精修版)",
      type: "select",
      options: [
        { label: "秒表", value: "dial" },
        { label: "圆点", value: "dot" },
        { label: "方块", value: "square" },
      ],
    },
    {
      key: "bShape",
      label: "右组图形(精修版)",
      type: "select",
      options: [
        { label: "硬币", value: "coin" },
        { label: "方砖", value: "slab" },
      ],
    },
    { key: "count", label: "每组几件", type: "range", min: 3, max: 48, step: 1, unit: "件" },
    { key: "keepPct", label: "塌完还剩", type: "range", min: 2, max: 80, step: 1, unit: "%" },
    { key: "dropAt", label: "一起塌下去的秒(卡点)", type: "range", min: 0.1, max: 20, step: 0.1, unit: "s" },
    { key: "punch", label: "结论巨字(可空)", type: "text" },
    { key: "punchEn", label: "结论 EN 小字", type: "text" },
    { key: "punchAt", label: "巨字砸下的秒(卡点)", type: "range", min: 0.1, max: 20, step: 0.1, unit: "s" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: CostCollapse,
};

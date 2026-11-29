import type { EffectDef, EffectProps } from "../types";
import { useStageRatio } from "../../stage";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  GLASS_CONTROLS,
  GLASS_DEFAULTS,
  glassClass,
  glassVars,
} from "./accent";

export interface TimelineHParams {
  theme: "dark" | "light";
  position: "top" | "bottom" | "left" | "right";
  /** 方向:h = 横排(默认),v = 竖排(节点从上往下,适合放画面左右两侧) */
  dir?: "h" | "v";
  kicker: string;
  stops: string; // "日期,标题,副标|..."
  /** 每个节点点亮秒(| 分隔,相对卡片 start,踩台词开口)。留空 = 老行为:进场后依次立起 */
  times?: string;
  /** 讲过的节点压暗(常驻整章时用) */
  dimPast?: boolean;
  accent: string; // 进度线颜色
  /** 节点颜色:false = 四色轮换(默认),true = 全部统一成进度线那个颜色 */
  sameColor?: boolean;
  offsetX?: number;
  offsetY?: number;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
  __t?: number;
  __start?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);

const CYCLE = ["blue", "teal", "violet", "pink"];
const STAGGER = 260;

function TimelineHBase({ params, playToken }: EffectProps<TimelineHParams>) {
  const { position, kicker, stops, accent } = params;
  const dirV = params.dir === "v";
  // 统一色:整排节点用同一个强调色,不走四色轮换
  const nodeVar = (i: number) => (params.sameColor ? ACCENT_VAR[accent] : ACCENT_VAR[CYCLE[i % CYCLE.length]]);
  const entered = useEnter(playToken);
  // 时间轴时间(秒):节点/进度线都由它直算,导出和预览逐帧一致
  const elapsed = useCardElapsed(params, playToken);
  const list = stops.split("|").map((s) => {
    const [date, label, sub] = s.split(",");
    return {
      date: (date ?? "").trim(),
      label: (label ?? "").trim(),
      sub: (sub ?? "").trim(),
    };
  });

  const at = (params.times ?? "")
    .split("|")
    .map((x) => Number(x.trim()))
    .filter((x) => Number.isFinite(x));
  const cued = at.length > 0;
  // 第 i 个节点点亮的秒数:填了 times 就踩开口,否则回到老行为(进场后依次立起)
  const stopAt = (i: number) => (cued ? (at[i] ?? at[at.length - 1] ?? 0) : 0.2 + i * (STAGGER / 1000));
  const lit = (i: number) => easeOut(clamp01((elapsed - stopAt(i)) / 0.48));
  // 现在走到第几个节点(0 起);进度线长到它那一格,中间按时间插值,线是"跟着讲述往前爬"的
  const n = list.length;
  let cur = -1;
  for (let i = 0; i < n; i++) if (elapsed >= stopAt(i)) cur = i;
  let fill = 0;
  if (n > 1 && cur >= 0) {
    const base = cur / (n - 1);
    const next = cur + 1 < n ? stopAt(cur + 1) : null;
    const span = next != null ? (elapsed - stopAt(cur)) / Math.max(next - stopAt(cur), 0.001) : 0;
    fill = Math.min(1, base + clamp01(span) / (n - 1));
  }

  return (
    <div
      data-fx-role="group" className={`hud ${glassClass(params.glass)} th ${dirV ? "th--v" : ""} ${cued ? "is-cued" : ""} hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      {kicker && <div className="th-kicker hud-fade" data-small-text="kicker">{kicker}</div>}
      <div data-fx-role="connector" className="th-rail">
        <div
          data-fx-role="bar" className="th-rail-fill"
          style={cued ? { transform: `scaleX(${fill})` } : undefined}
        />
      </div>
      <div className="th-stops">
        {list.map((stop, i) => (
          <div
            data-fx-role="item" className="th-stop"
            key={i}
            style={
              cued
                ? {
                    ["--th-c" as string]: nodeVar(i),
                    // 竖排:这一格到下一个节点的那段线长到哪了(0~1)
                    ["--th-seg" as string]: clamp01(fill * (n - 1) - i),
                    // 讲过的节点只退半档,不再压到 0.45 —— 亮画面上半透明就是看不见
                    opacity: lit(i) * (params.dimPast && cur > i ? 0.72 : 1),
                    transform: dirV ? `translateX(${(1 - lit(i)) * -14}px)` : `translateY(${(1 - lit(i)) * 14}px)`,
                  }
                : {
                    ["--th-c" as string]: nodeVar(i),
                    transitionDelay: `${200 + i * STAGGER}ms`,
                    ["--th-seg-delay" as string]: `${200 + (i + 0.5) * STAGGER}ms`,
                  }
            }
          >
            <div data-fx-role="icon" className="th-dot" />
            <div className="th-date">{stop.date}</div>
            <div className="th-lb">{stop.label}</div>
            {stop.sub && <div className="th-sub">{stop.sub}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════
   醒目 · 垫底板:「四步流程」深色底板,动法逐拍照搬隔离 Opus 的一次性作品
   (底板中间横向展开 → 导轨画出 → 每到一步进度条弹簧冲到节点、节点弹出 + 冲击环、
    编号解码滚出、标题逐字上浮去模糊、副标稍后右滑 → 当前步发光呼吸、光扫底板 →
    讲完一阵全部回满亮度 → 节点从右往左收回、底板下沉淡出)。
   只用行内样式;画面全是 t 的纯函数,导出逐帧确定。
   ════════════════════════════════════════════════════════════════════ */
const hpClamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const hpProg = (t: number, a: number, d: number) => hpClamp((t - a) / d, 0, 1);
const hpOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const hpOutQuint = (p: number) => 1 - Math.pow(1 - p, 5);
const hpInCubic = (p: number) => p * p * p;
const hpOutBack = (p: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};
/** 阻尼弹簧:0→1 带一次轻微过冲 */
const hpSpring = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-7 * x) * Math.cos(11 * x));
/** 等宽「解码」编号:按时间确定性地滚动字符 */
function hpScramble(str: string, p: number, seed: number) {
  if (p >= 1) return str;
  const cs = Array.from(str);
  const keep = Math.floor(cs.length * p);
  return cs
    .map((c, i) => {
      if (i < keep || c === " ") return c;
      const k = Math.floor(p * 40 + i * 7 + seed * 13) % 10;
      return /[0-9]/.test(c) ? String(k) : String.fromCharCode(65 + ((k * 3 + i) % 26));
    })
    .join("");
}

/* ── 长内容排版:先换行(最多两行、从中间自然断开),两行还放不下再缩字号 ── */
const hpGlyph = (ch: string) => (/[\u2E80-\uFFFF]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : 0.56);
const hpTextW = (s: string, fs: number, ls: number) => Array.from(s).reduce((w, ch) => w + (hpGlyph(ch) + ls) * fs, 0);
const HP_NOHEAD = /^[,.!?;:，。！？；：、)）」』”’]/;
function hpSplit2(s: string): [string, string] {
  const cs = Array.from(s);
  const total = cs.reduce((w, ch) => w + hpGlyph(ch), 0);
  let best = -1;
  let bestD = Infinity;
  let acc = 0;
  // 候选断点:空格(去掉空格)或中文字之间;英文单词中间不断,行首不放标点
  cs.forEach((ch, i) => {
    acc += hpGlyph(ch);
    if (i >= cs.length - 1) return;
    const nx = cs[i + 1];
    const isSpace = nx === " ";
    const ascii = /[A-Za-z0-9]/;
    if (!isSpace && ascii.test(ch) && ascii.test(nx)) return;
    if (HP_NOHEAD.test(nx)) return;
    const d = Math.abs(acc - total / 2) - (isSpace ? 0.4 : 0);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  if (best < 0) best = Math.max(0, Math.floor(cs.length / 2) - 1);
  const a = cs.slice(0, best + 1).join("").trimEnd();
  const b = cs.slice(best + 1).join("").trimStart();
  return [a, b];
}
function hpGreedy(s: string, fs: number, ls: number, maxW: number): string[] {
  const lines: string[] = [];
  let cur = "";
  Array.from(s).forEach((ch) => {
    if (cur && hpTextW(cur + ch, fs, ls) > maxW) {
      lines.push(cur);
      cur = ch === " " ? "" : ch;
    } else cur += ch;
  });
  if (cur) lines.push(cur);
  return lines;
}
/** base=正常字号;oneLineMin=单行最多微缩到这里(只差一点的短词别硬折成两行);min=两行时的下限 */
function hpFit(s: string, maxW: number, base: number, oneLineMin: number, min: number, ls: number) {
  if (!s) return { fs: base, lines: [] as string[] };
  for (let fs = base; fs >= oneLineMin; fs--) if (hpTextW(s, fs, ls) <= maxW) return { fs, lines: [s] };
  if (Array.from(s).length >= 2) {
    const two = hpSplit2(s);
    for (let fs = base; fs >= min; fs--)
      if (Math.max(hpTextW(two[0], fs, ls), hpTextW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  }
  return { fs: min, lines: hpGreedy(s, min, ls, maxW).slice(0, 3) };
}

const HP_MONO = '"SF Mono", Menlo, Consolas, "PingFang SC", monospace';
const HP_X0 = 70; // 第一个节点的 x
const HP_GAP = 375; // 参考作品节点间距
const HP_TAIL = 229; // 最后一个节点右边留的宽(参考作品 1424 − 70 − 3×375)
const HP_TITLE = 40;
const HP_SUB = 22;
const HP_STEP = 18; // 参考作品 17,小字下限 18
const HP_OUT = 0.5; // 最后 0.5s 收走
const HPV_X0 = 56; // 竖排:节点那一列的 x
const HPV_TXT = 36; // 竖排:文字离节点圆心的距离
const HPV_ROWGAP = 30; // 竖排:行与行之间留的空

function TimelineHPlate({ params, playToken }: EffectProps<TimelineHParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板和光扫,导轨/进度条/节点是内容保留
  const { position, kicker, stops, accent } = params;
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:times 卡点秒数不动,节点点亮/进度/退场等动作按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const end = (params as { __end?: number }).__end;
  const dur = typeof end === "number" ? Math.max(0, end - (params.__start ?? 0)) : Infinity;
  const t = Math.min(tRaw, dur);
  // 退场在卡片卸载前 0.04s 收完,最后一帧已经看不见,不闪
  const OUT = Number.isFinite(dur) ? Math.max(0, dur - 0.04 - HP_OUT / spd) : Infinity;
  const P = (a: number, o: number, d: number) => hpProg(t, a + o / spd, d / spd);
  const El = (a: number, o = 0) => (t - a) * spd - o; // 卡点 a 之后动作内的流逝秒数(1 倍速计)

  const nodeVar = (i: number) => (params.sameColor ? ACCENT_VAR[accent] : ACCENT_VAR[CYCLE[i % CYCLE.length]]);
  const list = stops
    .split("|")
    .filter((s) => s.trim())
    .map((s) => {
      const [date, label, sub] = s.split(",");
      return { date: (date ?? "").trim(), label: (label ?? "").trim(), sub: (sub ?? "").trim() };
    });
  const n = Math.max(1, list.length);
  const at = (params.times ?? "")
    .split("|")
    .map((x) => Number(x.trim()))
    .filter((x) => x === x && Number.isFinite(x));
  const stopAt = (i: number) => (at.length > 0 ? (at[i] ?? at[at.length - 1] ?? 0) : 0.2 + i * (STAGGER / 1000));

  // ── 排版:安全区宽度 → 节点间距 → 每列文字(先换行再缩) ──
  // 按 1 倍大小排;「卡片大小」只做整体放大,不再反过来压排版 —— 拖多大就多大,出画面由用户自己调
  const dirV = params.dir === "v";
  const stageW = vertical ? 1080 : 1920;
  const stageH = vertical ? 1920 : 1080;
  // 不跟着左右位置变:拖动时排版和大小保持不动
  const maxW = stageW - 96;
  const need = list.map((d) =>
    Math.max(hpTextW(d.label, HP_TITLE, 0.02), hpTextW(d.sub, HP_SUB, 0), hpTextW(d.date, HP_STEP, 0.18)),
  );
  const needMid = Math.max(0, ...need.slice(0, -1));
  const needLast = need[need.length - 1] ?? 0;
  let x0 = HP_X0;
  let gap = n > 1 ? Math.max(HP_GAP, needMid + 35) : 0;
  let tail = Math.max(HP_TAIL, needLast + 40);
  let pad = 35; // 列与列之间留的空
  if (x0 + (n - 1) * gap + tail > maxW) {
    // 放不下:左边距和列间空收紧一点,最后一列只留够自己的宽,其余均分;再不够就让文字换行
    x0 = 48;
    pad = 16;
    tail = Math.min(tail, Math.max(140, needLast + 28));
    if (n > 1) gap = Math.max(150, Math.min(gap, (maxW - x0 - tail) / (n - 1)));
    tail = Math.max(140, Math.min(tail, maxW - x0 - (n - 1) * gap));
  }
  // 竖排:文字一律放节点右边,每行同宽
  const vTextMax = Math.max(240, Math.min(640, maxW - HPV_X0 - HPV_TXT - 48));
  const colW = (i: number) => (dirV ? vTextMax : i === n - 1 || n === 1 ? tail - (pad === 35 ? 30 : 24) : gap - pad);
  const cols = list.map((d, i) => {
    // 6 字以内的短标题(一个词)宁可单行微缩到 35 也不折行;更长的照规矩先换行
    const ti = hpFit(d.label, colW(i), HP_TITLE, Array.from(d.label).length <= 6 ? 35 : HP_TITLE, 34, 0.02);
    const su = hpFit(d.sub, colW(i), HP_SUB, 20, 20, 0);
    return { ...d, ti, su, chars: ti.lines.map((l) => Array.from(l)) };
  });
  const kH = kicker ? 38 : 0; // 小标题占的一行
  const railY = 52 + kH;
  const txtTop = 80 + kH;
  const textH = (c: (typeof cols)[number]) =>
    22 + 8 + c.ti.lines.length * c.ti.fs * 1.15 + (c.su.lines.length ? 6 + c.su.lines.length * c.su.fs * 1.27 : 0);
  const hH = Math.round(Math.max(196 + kH, txtTop + Math.max(0, ...cols.map(textH)) + 10));
  const railW = Math.max(1, (n - 1) * gap);
  // 竖排:每行从上往下叠,行高按自己的字算;节点圆心对齐日期那一行
  const rowTop: number[] = [];
  cols.reduce((y, c) => (rowTop.push(y), y + textH(c) + HPV_ROWGAP), 36 + kH);
  const cy = (k: number) => (rowTop[k] ?? 0) + 11;
  const vLineW = Math.max(
    0,
    ...cols.map((c) =>
      Math.max(
        hpTextW(c.date, HP_STEP, 0.18),
        ...c.ti.lines.map((l) => hpTextW(l, c.ti.fs, 0.02)),
        ...c.su.lines.map((l) => hpTextW(l, c.su.fs, 0)),
      ),
    ),
  );
  const X0 = dirV ? HPV_X0 : x0;
  const W = dirV ? Math.round(HPV_X0 + HPV_TXT + Math.min(vTextMax, vLineW) + 44) : Math.round(x0 + (n - 1) * gap + tail);
  // 节点全空时 cols 是空的:竖排给个最小高度,别去读不存在的那一行
  const H = dirV ? (cols.length ? Math.round(rowTop[n - 1] + textH(cols[n - 1]) + 34) : 120) : hH;
  const railLen = dirV ? Math.max(1, cy(n - 1) - cy(0)) : railW;
  // 节点太多、最窄间距也放不下:整张等比缩(只在极端条数时发生)
  const fitS = Math.min(1, maxW / W, dirV ? (stageH - 220) / H : 1);

  // —— 收场:整体下沉 + 淡出
  const o = hpOutCubic(hpProg(t, OUT, HP_OUT / spd));
  const oi = hpInCubic(hpProg(t, OUT, HP_OUT / spd));
  // —— 底板:从中间横向展开
  const pIn = hpOutQuint(P(0, 0, 0.42));
  const clip = `inset(${(8 * (1 - pIn)).toFixed(2)}px ${((1 - pIn) * 50).toFixed(3)}% round 28px)`;
  // —— 底板上缓慢扫过的一道光
  const sx = (El(0, 1.6) / 3.2) * (W + 476) - 300;
  // —— 导轨底线
  const rp = hpOutCubic(P(0, 0.05, 0.5));
  // —— 进度填充:每到一步弹到该节点(弹簧),最后停在末节点
  let target = 0;
  for (let i = 1; i < n; i++) target += hpSpring(El(stopAt(i)));
  const fp = hpClamp(target, 0, n - 1 + 0.08); // 走到第几个节点(可带小数,带一点弹簧过冲)
  const fx = fp * gap;
  // 竖排:行高不等,按相邻两个圆心插值
  const fyAt = (p: number) => {
    if (n < 2) return 0;
    const i = Math.min(n - 2, Math.floor(p));
    return cy(i) + (p - i) * (cy(i + 1) - cy(i)) - cy(0);
  };
  const fy = fyAt(fp);
  const firstMove = n > 1 ? stopAt(1) : Infinity;
  const breathe = 0.75 + 0.25 * Math.sin(El(0) * 5.2);
  // 当前节点
  let current = -1;
  for (let j = 0; j < n; j++) if (t >= stopAt(j)) current = j;
  // 讲完最后一步 1.1s 后全部回满亮度(参考作品 1.3s 讲完、2.4s 回满)
  const settle = hpOutCubic(P(stopAt(n - 1), 1.1, 0.6));
  const exStep = n > 1 ? Math.min(0.05, 0.15 / (n - 1)) : 0;
  const acc = ACCENT_VAR[accent];

  return (
    <div
      data-fx-role="group"
      className={`hud thp hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由下面照搬的下沉淡出负责
      style={{ ["--hud-acc" as string]: acc, ...offsetVars(params), opacity: 1 }}
    >
      <div style={{ position: "relative", width: W * fitS, height: H * fitS }}>
        <div
          style={{
            position: "absolute", left: 0, top: 0, width: W, height: H,
            transformOrigin: "0 0", transform: fitS < 1 ? `scale(${fitS.toFixed(4)})` : undefined,
          }}
        >
          <div
            style={{
              position: "absolute", inset: 0,
              transform: `translateY(${(oi * 36 + (1 - pIn) * 14).toFixed(2)}px) scale(${(1 - o * 0.03).toFixed(4)})`,
              opacity: 1 - oi,
              fontFamily: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
              filter: bare ? BARE_SHADOW : undefined,
            }}
          >
            {/* 底板 */}
            <div
              style={{
                position: "absolute", inset: 0, borderRadius: 28, display: bare ? "none" : undefined,
                background: "linear-gradient(180deg, rgba(18,20,28,0.86), rgba(10,11,16,0.9))",
                boxShadow: "0 24px 60px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.07)",
                boxSizing: "border-box",
                clipPath: clip, WebkitClipPath: clip,
                opacity: hpClamp(pIn * 1.4, 0, 1),
              }}
            />
            {/* 光扫 */}
            <div style={{ position: "absolute", inset: 0, borderRadius: 28, overflow: "hidden", pointerEvents: "none", display: bare ? "none" : undefined }}>
              <i
                style={{
                  position: "absolute", top: 0, bottom: 0, left: 0, width: 260,
                  background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.05), rgba(255,255,255,0))",
                  transform: `translateX(${sx.toFixed(2)}px) skewX(-18deg)`,
                  opacity: El(0) > 1.6 ? 1 : 0,
                }}
              />
            </div>
            {/* 小标题(参考作品没有;有就照编号的解码手法放在导轨上方) */}
            {kicker && (
              <div
                data-small-text="kicker"
                style={{
                  position: "absolute", left: X0 - 2, top: 26, right: 40,
                  fontFamily: HP_MONO, fontSize: HP_STEP, letterSpacing: "0.18em", fontWeight: 600,
                  color: bare ? "rgba(255,255,255,0.88)" : "rgba(255,255,255,0.62)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                  opacity: hpClamp(P(0, 0.08, 0.32) * 3, 0, 1),
                }}
              >
                {P(0, 0.08, 0.32) > 0 ? hpScramble(kicker, P(0, 0.08, 0.32), 7) : ""}
              </div>
            )}
            {/* 导轨 */}
            {n > 1 && (
              <>
                <div
                  data-fx-role="connector"
                  style={{
                    position: "absolute",
                    ...(dirV
                      ? { left: X0 - 1, top: cy(0), width: 2, height: railLen, transformOrigin: "center top", transform: `scaleY(${rp.toFixed(4)})` }
                      : { left: x0, top: railY, height: 2, width: railW, transformOrigin: "left center", transform: `scaleX(${rp.toFixed(4)})` }),
                    background: "rgba(255,255,255,0.12)",
                  }}
                />
                <div
                  data-fx-role="bar"
                  style={{
                    position: "absolute", borderRadius: 2,
                    ...(dirV
                      ? { left: X0 - 2, top: cy(0), width: 4, height: railLen, transformOrigin: "center top", transform: `scaleY(${(fy / railLen).toFixed(4)})` }
                      : { left: x0, top: railY - 1, height: 4, width: railW, transformOrigin: "left center", transform: `scaleX(${(fx / railW).toFixed(4)})` }),
                    background: `linear-gradient(${dirV ? 180 : 90}deg, color-mix(in srgb, var(--hud-acc) 72%, #fff), var(--hud-acc))`,
                    boxShadow: "0 0 14px color-mix(in srgb, var(--hud-acc) 65%, transparent)",
                    opacity: t < firstMove ? 0 : 1,
                  }}
                />
                <div
                  style={{
                    position: "absolute", top: dirV ? cy(0) + fy - 12 : railY - 11, left: dirV ? X0 : x0 + fx, width: 24, height: 24, marginLeft: -12, borderRadius: "50%",
                    background:
                      "radial-gradient(circle, color-mix(in srgb, var(--hud-acc) 30%, #fff) 0%, color-mix(in srgb, var(--hud-acc) 60%, transparent) 35%, transparent 70%)",
                    opacity: (t < firstMove ? 0 : 1) * breathe,
                    transform: `scale(${(0.9 + 0.35 * breathe).toFixed(4)})`,
                  }}
                />
              </>
            )}
            {/* 节点 */}
            {cols.map((c, k) => {
              const a = stopAt(k);
              const lt = El(a);
              const active = k === current;
              const col = nodeVar(k);
              const dp = hpOutBack(P(a, 0, 0.38));
              // 点亮瞬间的冲击环,当前节点再周期性脉动
              const r1 = P(a, 0, 0.7);
              let pulseP = 0;
              let pulseA = 0;
              if (r1 > 0 && r1 < 1) {
                pulseP = hpOutCubic(r1);
                pulseA = 1 - r1;
              } else if (active && lt > 0.7) {
                const ph = ((lt - 0.7) % 1.4) / 1.4;
                pulseP = hpOutCubic(ph);
                pulseA = 0.55 * (1 - ph);
              }
              const sp = P(a, 0.02, 0.32);
              const past = current > k;
              const keepDim = params.dimPast && past; // 讲过的压暗:常驻整章时不回满
              const st = keepDim ? 0 : settle;
              const bp = hpOutCubic(P(a, 0.2, 0.45));
              const dim = active ? 1 : keepDim ? 0.72 : 0.82 + 0.18 * st;
              const ex = hpOutCubic(hpProg(t, OUT + ((n - 1 - k) * exStep) / spd, 0.25 / spd));
              let ci = 0;
              return (
                <div
                  key={k}
                  data-fx-role="item"
                  style={{
                    position: "absolute",
                    ...(dirV
                      ? { top: rowTop[k], left: X0, width: HPV_TXT + colW(k) + 20, height: textH(c) }
                      : { top: kH, left: x0 + gap * k, width: colW(k) + 20, height: H - kH }),
                    transform: `translateY(${(ex * 8).toFixed(2)}px)`, opacity: 1 - ex,
                  }}
                >
                  <div
                    style={{
                      position: "absolute", left: -11, top: dirV ? 0 : 42, width: 22, height: 22, borderRadius: "50%", boxSizing: "border-box",
                      border: `2px solid ${col}`, transform: `scale(${(1 + pulseP * 2.4).toFixed(4)})`, opacity: pulseA,
                    }}
                  />
                  <div
                    data-fx-role="icon"
                    style={{
                      position: "absolute", left: -11, top: dirV ? 0 : 42, width: 22, height: 22, borderRadius: "50%", boxSizing: "border-box",
                      background: "#16181f",
                      border: `2px solid ${active ? col : `color-mix(in srgb, ${col} 55%, transparent)`}`,
                      boxShadow: active ? `0 0 18px color-mix(in srgb, ${col} 75%, transparent)` : "none",
                      transform: `scale(${dp.toFixed(4)})`, opacity: hpClamp(lt / 0.08, 0, 1),
                    }}
                  >
                    <div
                      style={{
                        position: "absolute", left: 4, top: 4, width: 10, height: 10, borderRadius: "50%", background: col,
                        transform: `scale(${(active ? 1 + 0.18 * Math.sin(El(0) * 6.3) : 0.7).toFixed(4)})`,
                      }}
                    />
                  </div>
                  <div style={{ position: "absolute", left: dirV ? HPV_TXT : -2, top: dirV ? 0 : 80, width: colW(k), opacity: dim }}>
                    <div
                      style={{
                        fontFamily: HP_MONO, fontSize: HP_STEP, letterSpacing: "0.18em", fontWeight: 600, color: col,
                        height: 22, lineHeight: "22px", whiteSpace: "nowrap", overflow: "hidden",
                        opacity: hpClamp(sp * 3, 0, 1) * (active ? 1 : 0.6),
                      }}
                    >
                      {sp > 0 ? hpScramble(c.date, sp, k) : ""}
                    </div>
                    <div
                      style={{
                        marginTop: 8, fontSize: c.ti.fs, lineHeight: `${(c.ti.fs * 1.15).toFixed(1)}px`, fontWeight: 700,
                        color: "#fff", letterSpacing: "0.02em", whiteSpace: "nowrap",
                      }}
                    >
                      {/* 标题:逐字上浮去模糊(换行后字序接着排) */}
                      {c.chars.map((line, li) => (
                        <div key={li}>
                          {line.map((ch, j) => {
                            const cp = hpOutCubic(P(a, 0.06 + ci++ * 0.045, 0.42));
                            return (
                              <span
                                key={j}
                                style={{
                                  display: "inline-block", whiteSpace: "pre",
                                  transform: `translateY(${((1 - cp) * 26).toFixed(2)}px)`, opacity: cp,
                                  filter: cp < 1 ? `blur(${((1 - cp) * 6).toFixed(2)}px)` : undefined,
                                }}
                              >
                                {ch}
                              </span>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                    {c.su.lines.length > 0 && (
                      <div
                        style={{
                          marginTop: 6, fontSize: c.su.fs, lineHeight: `${(c.su.fs * 1.27).toFixed(1)}px`,
                          color: bare ? "rgba(255,255,255,0.88)" : "rgba(255,255,255,0.66)", whiteSpace: "nowrap",
                          opacity: bp * (active ? 0.95 : 0.7 + 0.25 * st),
                          transform: `translateX(${((1 - bp) * -14).toFixed(2)}px)`,
                        }}
                      >
                        {c.su.lines.map((l, li) => (
                          <div key={li}>{l}</div>
                        ))}
                      </div>
                    )}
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

/** 外壳:开了「醒目 · 垫底板」走 TimelineHPlate,否则原版一点不变 */
function TimelineH(props: EffectProps<TimelineHParams>) {
  return useEmph() === "plate" ? <TimelineHPlate {...props} /> : <TimelineHBase {...props} />;
}

export const timelineHDef: EffectDef<TimelineHParams> = {
  id: "timeline-h",
  name: "TimelineH",
  description: "时间线(横/竖) · 进度线生长 + 节点逐个立起",
  tags: ["生长描画", "逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "top",
    dir: "h",
    kicker: "时间线 · 三天三件事",
    stops: "周一,事件一,一句副标|周二,事件二,一句副标|周三,事件三,一句副标",
    times: "",
    dimPast: false,
    accent: "blue",
    sameColor: false,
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
        { label: "顶部", value: "top" },
        { label: "底部", value: "bottom" },
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
      ],
    },
    {
      key: "dir",
      label: "方向(竖 = 节点从上往下,配左侧/右侧落位)",
      type: "select",
      options: [
        { label: "横", value: "h" },
        { label: "竖", value: "v" },
      ],
    },
    { key: "kicker", label: "小标题", type: "text" },
    { key: "stops", label: "节点(日期,标题,副标 用 | 分隔)", type: "text" },
    { key: "times", label: "每个节点点亮秒(| 分隔,踩台词开口;空 = 进场后依次立起)", type: "text" },
    { key: "dimPast", label: "讲过的节点压暗(常驻整章时开)", type: "toggle" },
    { key: "accent", label: "进度线颜色", type: "select", options: ACCENT_OPTIONS },
    { key: "sameColor", label: "节点统一成这个颜色(关 = 四色轮换)", type: "toggle" },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
  ],
  Component: TimelineH,
};

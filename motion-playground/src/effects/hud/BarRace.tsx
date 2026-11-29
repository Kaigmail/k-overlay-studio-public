import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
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

export interface BarRaceParams {
  theme: "dark" | "light";
  position: "left" | "right" | "center" | "top";
  /** 顶部 EN kicker,如 "VIRAL CHANCE · BY FREQUENCY" */
  kicker: string;
  /** kicker 中文小注 */
  kickerZh: string;
  /** 数据行,| 分隔,每行「标签 数值」,如 "1/周 12|5/周 48|75/天 96" */
  rows: string;
  /** 数值后缀 */
  unit: string;
  /** 每条开跑间隔(卡点用) */
  stepMs: number;
  /** 布局:h 横条赛跑 / v 竖柱(数值顶在柱头,标签在底,周活跃数式) */
  layout?: "h" | "v";
  /** 竖柱模式最高柱颜色(默认达成绿) */
  topAccent?: string;
  /** 结论盖章,如 "✓ 频率优先"(空 = 不盖章;条形跑完后弹出) */
  verdict: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
}

interface Row {
  label: string;
  value: number;
}

function parseRows(raw: string): Row[] {
  return raw
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((seg) => {
      const m = seg.match(/^(.*?)\s+([\d.]+)$/);
      return m
        ? { label: m[1].trim(), value: parseFloat(m[2]) }
        : { label: seg, value: 0 };
    });
}

/**
 * 条形赛跑卡:横向条形逐条开跑,最大值那条自动换橙色高亮 —
 * "一周 1 条 12% vs 一天 75 条 96%" 式的量级对比一眼见分晓。
 */
function BarRaceClassic({ params, playToken }: EffectProps<BarRaceParams>) {
  const { position, kicker, kickerZh, rows, unit, stepMs, verdict, accent, layout, topAccent } = params;
  const entered = useEnter(playToken);
  const parsed = parseRows(rows);
  const max = Math.max(...parsed.map((r) => r.value), 1);
  const vertical = layout === "v";

  return (
    <div
      className={`hud brc hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ["--brc-top" as string]: ACCENT_VAR[topAccent ?? ""] ?? "#46d07c",
        ...offsetVars(params),
      }}
    >
      <div data-fx-role="group" className="brc-box">
        {kicker && (
          <div className="brc-kicker">
            <i className="brc-bar" />
            <span data-small-text="kicker">{kicker}</span>
          </div>
        )}
        {kickerZh && <div data-fx-role="label" className="brc-kicker-zh" data-small-text="kickerZh">{kickerZh}</div>}
        {vertical ? (
          <div className="brc-cols">
            {parsed.map((r, i) => (
              <div className="brc-col" key={i}>
                <span
                  data-fx-role="reading" className={`brc-cval ${r.value === max ? "is-top" : ""}`}
                  style={{ transitionDelay: `${400 + i * stepMs + 450}ms` }}
                >
                  {r.value}
                  {unit}
                </span>
                <span className="brc-ctrack">
                  <i
                    data-fx-role="bar" className={`brc-cfill ${r.value === max ? "is-top" : ""}`}
                    style={{
                      height: entered ? `${(r.value / max) * 100}%` : "0%",
                      transitionDelay: `${400 + i * stepMs}ms`,
                    }}
                  />
                </span>
                <span data-fx-role="label" className="brc-clb">{r.label}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="brc-rows">
            {parsed.map((r, i) => (
              <div className="brc-row" key={i}>
                <span data-fx-role="label" className="brc-lb">{r.label}</span>
                <span className="brc-track">
                  <i
                    data-fx-role="bar" className={`brc-fill ${r.value === max ? "is-top" : ""}`}
                    style={{
                      width: entered ? `${(r.value / max) * 100}%` : "0%",
                      transitionDelay: `${400 + i * stepMs}ms`,
                    }}
                  />
                </span>
                <span
                  data-fx-role="reading" className={`brc-val ${r.value === max ? "is-top" : ""}`}
                  style={{ transitionDelay: `${400 + i * stepMs + 500}ms` }}
                >
                  {r.value}
                  {unit}
                </span>
              </div>
            ))}
          </div>
        )}
        {verdict && (
          <div
            data-fx-role="label" className="brc-verdict"
            style={{ transitionDelay: `${400 + parsed.length * stepMs + 900}ms` }}
          >
            {verdict}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── 垫底板版「两项数值对比板」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css。
   参考作品写死的两条(10% / 99%)换成 rows 参数:数值最大的那条当「主角」(大字 + 粗渐变条 + 发光 +
   冲击圈 + 扫光),其余是「配角」(小灰字 + 细灰条,主角落定后变暗)。
   第 i 条在 0.4 + i·stepMs 秒开跑(参考作品 0.4s / 1.0s = stepMs 600);结论胶囊在最后一条后 +0.9s
   (参考作品 2.5s),和原卡的出场节奏是同一套数。 */
const BR_W = 556; // 卡宽(参考作品)
const BR_PAD_X = 34;
const BR_PAD_Y = 30;
const BR_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const BR_MONO = '"SF Mono", Menlo, "JetBrains Mono", monospace';
const BR_SAFE = 0.96; // 字宽是估的,留点余量
const BR_FACE_X = 700; // 横版人脸左缘约 720,左侧卡右边缘不越过(右侧对称 1220)

const bClamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const bProg = (t: number, a: number, d: number) => bClamp((t - a) / d, 0, 1);
const bOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const bOutExpo = (p: number) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p));
const bInCubic = (p: number) => p * p * p;
/** 阻尼弹簧 0→1,轻微过冲后落定(原样照搬) */
function bSpring(t: number, freq: number, damp: number) {
  if (t <= 0) return 0;
  const w = 2 * Math.PI * freq;
  return 1 - Math.exp(-damp * w * t) * Math.cos(w * Math.sqrt(1 - damp * damp) * t);
}
const bLerp = (a: number, b: number, p: number) => a + (b - a) * p;

/* ── 长内容排版:先换行(最多两行、挑最均衡又不拆英文词/不让标点开头的断点),再缩字号,有下限 ── */
const bGlyph = (ch: string, mono: boolean) =>
  /[⺀-￿]/.test(ch) ? 1 : mono ? 0.6 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : 0.56;
const bTextW = (s: string, fs: number, ls: number, mono = false) =>
  Array.from(s).reduce((w, ch) => w + (bGlyph(ch, mono) + ls) * fs, 0);
const bIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
function bSplit2(s: string, mono: boolean): [string, string] | null {
  const cs = Array.from(s);
  const w = cs.map((c) => bGlyph(c, mono));
  const total = w.reduce((a, b) => a + b, 0);
  let acc = 0;
  let best = -1;
  let bestCost = Infinity;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    if (bIsWord(cs[i - 1]) && bIsWord(cs[i])) continue; // 英文词/数字不拆
    if (/[，。、！？：；,.!?:;）)」』》%]/.test(cs[i])) continue; // 标点不放行首
    const cost = Math.max(acc, total - acc) * (cs[i] === " " || cs[i - 1] === " " ? 0.97 : 1);
    if (cost < bestCost) {
      bestCost = cost;
      best = i;
    }
  }
  if (best < 0) return null;
  return [cs.slice(0, best).join("").trimEnd(), cs.slice(best).join("").trimStart()];
}
function bGreedy(s: string, fs: number, ls: number, maxW: number, mono: boolean) {
  const lines: string[] = [];
  let cur = "";
  Array.from(s).forEach((ch) => {
    if (cur && bTextW(cur + ch, fs, ls, mono) > maxW) {
      lines.push(cur.trimEnd());
      cur = ch === " " ? "" : ch;
    } else cur += ch;
  });
  if (cur) lines.push(cur);
  return lines;
}
/** 单行原字号 → 单行微缩到 oneLineMin → 两行(从原字号往下缩到 min) → 下限字号多行兜底 */
function bFit(s: string, maxW: number, base: number, oneLineMin: number, min: number, ls: number, mono = false) {
  for (let fs = base; fs >= oneLineMin; fs--) if (bTextW(s, fs, ls, mono) <= maxW) return { fs, lines: [s] };
  const two = bSplit2(s, mono);
  if (two) {
    for (let fs = base; fs >= min; fs--)
      if (Math.max(bTextW(two[0], fs, ls, mono), bTextW(two[1], fs, ls, mono)) <= maxW) return { fs, lines: two as string[] };
  }
  return { fs: min, lines: bGreedy(s, min, ls, maxW, mono) };
}

/** 卡宽上限(缩放前):横版不越过人脸线,竖版/越过画面中线的卡只管不出画(左右各留 48)。
 *  横版人脸线只按默认位置(offsetX=0)算:手动拖开后卡宽锁住只平移,只防出画 */
function bMaxW(position: string, vertical: boolean, ox: number, s: number) {
  const SW = vertical ? 1080 : 1920;
  if (position === "left") {
    // 左锚点 left:120,缩放原点在左边
    const L = 120 + ox;
    const L0 = vertical ? L : 120;
    // 人脸线只按默认大小(scale=1)算:拉大就真变大;出画按真实 scale
    const faceW = !vertical && L0 + 200 < BR_FACE_X ? BR_FACE_X - L0 : Infinity;
    return Math.min(faceW, (SW - 48 - L) / s);
  }
  if (position === "right") {
    // 右锚点 right:120,缩放原点在右边(右缘固定在 R):左缘 = R − W·s
    const R = SW - 120 + ox;
    const R0 = vertical ? R : SW - 120;
    const faceW = !vertical && R0 - 200 > SW - BR_FACE_X ? R0 - (SW - BR_FACE_X) : Infinity; // 人脸线只按 scale=1 算
    return Math.min(faceW, (R - 48) / s);
  }
  // 居中 / 顶部:水平居中,只管不出画
  return (SW - 96 - 2 * Math.abs(ox)) / s;
}

/** 眉题:箭头(-->、->、→、=>)用强调色加粗,和参考作品一样 */
function bKickerLine(line: string, acc: string) {
  return line.split(/(-+>|=>|→)/).map((part, i) =>
    i % 2 ? (
      <b key={i} style={{ color: acc, fontWeight: 600 }}>
        {part}
      </b>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

function BarRacePlate({ params, playToken }: EffectProps<BarRaceParams>) {
  const { position, kicker, kickerZh, rows, unit, stepMs, verdict, accent } = params;
  const bare = usePlateBare(); // 新动效·无底板:去掉深色卡身;顶部亮线、条形轨道、柱子、结论胶囊都是内容,保留
  const tRaw = useCardElapsed(params as BarRaceParams & { __start?: number }, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.blue;
  const extra = params as { __end?: number; __start?: number; scale?: number; __scale?: number; vTier?: string };
  // 有 __end 才退场:最后 0.5s 各元素错开上浮淡出;没有就一直停着
  const dur = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const t = Math.min(tRaw, dur);
  const OUT = dur - 0.5 / spd;
  const exitP = (delay: number) => (Number.isFinite(dur) ? bInCubic(bProg(t, OUT + delay / spd, 0.36 / spd)) : 0);
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => bProg(t, a + o / spd, d / spd);
  // 卡点 a 之后、动作内部的流逝秒数(按 1 倍速计),给弹簧/落定用
  const D = (a: number, o = 0) => (t - a) * spd - o;

  // ── 数据 ──
  const list = parseRows(rows);
  const n = list.length;
  const maxV = Math.max(...list.map((r) => r.value), 0);
  const hero = n ? list.findIndex((r) => r.value === maxV) : -1;
  // 单位是 % 且都不超过 100:条长就是数值本身(参考作品 10% / 99%);否则按最大值归一
  const pct = (v: number) => (unit.trim() === "%" && maxV <= 100 ? v : maxV > 0 ? (v / maxV) * 100 : 0);
  const step = (Number(stepMs) || 600) / 1000;
  const t0s = list.map((_, i) => 0.4 + i * step);
  const verdictText = (verdict ?? "").replace(/^\s*[✓✔√☑]\s*/, "").trim();
  const tv = 0.4 + n * step + 0.9;

  // ── 排版(全部估算,导出逐帧确定) ──
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const W = Math.round(bClamp(bMaxW(position, vertical, params.offsetX ?? 0, cardScale) * BR_SAFE, 420, BR_W));
  const innerW = W - BR_PAD_X * 2;
  const kick = kicker ? bFit(kicker.toUpperCase(), innerW, 15, 15, 15, 0.14, true) : null;
  const kickLH = 18;
  const note = kickerZh ? bFit(kickerZh, innerW, 25, 23, 20, 0.04) : null;
  const noteLH = note ? Math.round(note.fs * 1.36) : 0;
  let y = BR_PAD_Y;
  const kickTop = y;
  if (kick) y += kick.lines.length * kickLH;
  const noteTop = y + (kick ? 8 : 0);
  if (note) y = noteTop + note.lines.length * noteLH;
  const headExists = !!(kick || note);
  const rowL = list.map((r, i) => {
    const isHero = i === hero;
    const dec = (String(r.value).split(".")[1] ?? "").length;
    const valStr = r.value.toFixed(dec);
    // 数值:主角 84(单位 38),配角 44(单位 24);放不下先缩数值,主角不小于 44,配角不小于 30
    const vBase = isHero ? 84 : 44;
    const uRatio = isHero ? 38 / 84 : 24 / 44;
    const valW = (fs: number) => bTextW(valStr, fs, -0.02, true) + (unit ? bTextW(unit, fs * uRatio, 0, true) + 2 : 0);
    let vfs = vBase;
    while (vfs > (isHero ? 44 : 30) && valW(vfs) > innerW * 0.6) vfs--;
    const lab = bFit(r.label, innerW - valW(vfs) - 16, 22, 20, 18, 0.05);
    const labLH = Math.round(lab.fs * 1.3);
    const multi = lab.lines.length > 1;
    const headH = Math.max(vfs, multi ? lab.lines.length * labLH : 0);
    const trackH = isHero ? 16 : 8;
    const top = y + (i === 0 ? (headExists ? 26 : 0) : 22);
    y = top + headH + 12 + trackH;
    return { ...r, isHero, dec, vfs, ufs: Math.round(vfs * uRatio), lab, labLH, multi, headH, trackH, top };
  });
  const pill = verdictText ? bFit(verdictText, innerW - 70, 22, 20, 18, 0.03) : null;
  const pillLH = pill ? Math.round(pill.fs * 1.2) : 0;
  const pillH = pill ? Math.max(46, pill.lines.length * pillLH + 20) : 0;
  const pillTop = pill ? y + 26 : y;
  if (pill) y = pillTop + pillH;
  const H = y + BR_PAD_Y;

  // 太高放不进画面(条数很多 / 偏移过大)就整体等比缩一点,不出画
  const SH = vertical ? 1920 : 1080;
  const oy = params.offsetY ?? 0;
  const topAnchored = position === "top" || (vertical && extra.vTier === "half");
  const topY = (position === "top" ? 110 : 96) + oy;
  const cy = SH / 2 + oy;
  const availH = topAnchored ? SH - 24 - topY : 2 * Math.min(cy - 24, SH - 24 - cy);
  const fit = bClamp(availH / (H * cardScale), 0.55, 1);

  // 卡片落在画面哪半边:右半边照参考作品从右上角长出、往左滑入;左半边镜像
  const SW = vertical ? 1080 : 1920;
  const cardMidX =
    position === "left" ? 120 + (params.offsetX ?? 0) + (W * cardScale) / 2
    : position === "right" ? SW - 120 + (params.offsetX ?? 0) - (W * cardScale) / 2
    : SW / 2 + (params.offsetX ?? 0);
  const fromRight = cardMidX >= SW / 2;
  const dir = fromRight ? 1 : -1;

  // ---- 卡片进场(0s) ----
  const cIn = bSpring(D(0), 1.6, 0.72);
  const cOut = exitP(0.14);
  const cs = bLerp(0.92, 1, cIn) * bLerp(1, 0.96, cOut);
  const cardOp = bClamp(P(0, 0, 0.22) * (1 - cOut), 0, 1);
  // 卡片随每块内容到来往下长,不出现空板
  const hNote = (rowL[0]?.top ?? pillTop) - 4;
  let h = hNote;
  rowL.forEach((_, i) => {
    const target = i < n - 1 ? rowL[i + 1].top - 4 : pill ? pillTop - 2 : H - 26;
    h = bLerp(h, target, bSpring(D(t0s[i]), 1.5, 0.8));
  });
  if (pill) h = bLerp(h, H, bSpring(D(tv), 1.6, 0.75));
  h = Math.min(h, H) + 26;
  const clipB = Math.max(0, H - h);
  const toplineW = innerW * bOutExpo(P(0, 0.08, 0.7)) * (1 - cOut);

  // 眉题 + 中文小注
  const e1 = bOutCubic(P(0, 0.06, 0.4));
  const e2 = bOutCubic(P(0, 0.16, 0.45));
  const x0 = exitP(0);
  const eyeWipe = 100 - 100 * bOutCubic(P(0, 0.06, 0.55));

  // 主角数值落定 / 发光(以主角那条的开跑时刻 h0 为基准,参考作品 h0 = 1.0)
  const h0 = hero >= 0 ? t0s[hero] : 0;
  const land = D(h0, 1.08);
  const punch = land > 0 ? Math.exp(-land * 7) * Math.sin(land * 24) * 0.08 : 0;
  const pop = land > 0 ? 1 + Math.max(0, punch) + 0.06 * Math.exp(-land * 6) : 1;
  const breathe = land > 0 ? 0.5 + 0.5 * Math.sin(land * 2.6 - Math.PI / 2) : 0;
  const heroB = bOutExpo(P(h0, 0.08, 1.0));
  const glow = land > 0 ? 0.9 * Math.exp(-land * 3) + 0.35 * breathe : 0.15 * heroB;
  const rp = P(h0, 1.06, 0.6);
  const s1 = P(h0, 1.0, 0.7);
  const s2 = P(h0, 2.45, 0.8);
  const sheenP = s2 > 0 ? s2 : s1;
  const sheenOn = (s1 > 0 && s1 < 1) || (s2 > 0 && s2 < 1);
  const mix = (pctV: number) => `color-mix(in srgb, ${acc} ${bClamp(pctV, 0, 100).toFixed(1)}%, transparent)`;
  const accSoft = `color-mix(in srgb, ${acc} 62%, white)`; // 参考作品渐变的另一头(薄荷 → 青柠),换成强调色的浅一档

  // ---- 结论胶囊 ----
  const pIn = bSpring(D(tv), 2.2, 0.5);
  const x3 = exitP(0.12);
  const pillOp = bClamp(P(tv, 0, 0.12), 0, 1) * (1 - x3);
  const pillSc = t < tv ? 0.6 : bLerp(1.35, 1, pIn);
  const chk = 18 * (1 - bOutCubic(P(tv, 0.12, 0.32)));

  return (
    <div
      className={`hud brcx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的错开上浮淡出负责
      // 右锚点从右边缘放大(右缘固定往左长);换卡居中时交给 CSS 的中心缩放
      style={{ ["--hud-acc" as string]: acc, ...offsetVars(params), opacity: 1, ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}
    >
      {/* 外框按最终尺寸占位,卡片从顶边往下长,锚点不随生长漂 */}
      <div style={{ position: "relative", width: W * fit, height: H * fit, filter: bare ? BARE_SHADOW : undefined }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "0 0", transform: fit < 1 ? `scale(${fit.toFixed(4)})` : undefined }}>
          <div
            data-fx-role="group"
            style={{
              position: "absolute", left: 0, top: 0, width: W, height: H, borderRadius: 22,
              fontFamily: BR_FONT, color: "#fff", WebkitFontSmoothing: "antialiased",
              background: bare ? undefined : "linear-gradient(160deg, rgba(22,26,34,0.90), rgba(10,12,18,0.86))",
              boxShadow: bare ? undefined : "0 24px 60px rgba(0,0,0,0.38), inset 0 0 0 1px rgba(255,255,255,0.08)",
              transformOrigin: fromRight ? "100% 0%" : "0% 0%",
              opacity: cardOp,
              transform: `translate(${(dir * bLerp(36, 0, cIn)).toFixed(2)}px, ${(-18 * cOut).toFixed(2)}px) scale(${cs.toFixed(4)})`,
              clipPath: `inset(0 0 ${clipB.toFixed(2)}px 0 round 22px)`,
            }}
          >
            {/* 顶部亮线 */}
            <div
              style={{
                position: "absolute", left: BR_PAD_X, top: 0, height: 3, width: toplineW, borderRadius: "0 0 3px 3px",
                background: `linear-gradient(90deg, ${acc}, ${accSoft})`,
              }}
            />
            {kick && (
              <div
                style={{
                  position: "absolute", left: BR_PAD_X, top: kickTop, width: innerW, fontFamily: BR_MONO, fontSize: kick.fs,
                  lineHeight: `${kickLH}px`, letterSpacing: "0.14em", color: `rgba(255,255,255,${bare ? 0.88 : 0.62})`, whiteSpace: "nowrap",
                  opacity: e1 * (1 - x0),
                  transform: `translateY(${(bLerp(10, 0, e1) - 10 * x0).toFixed(2)}px)`,
                  clipPath: `inset(0 ${eyeWipe.toFixed(2)}% 0 0)`,
                }}
              >
                {kick.lines.map((l, i) => (
                  <div key={i}>{bKickerLine(l, acc)}</div>
                ))}
              </div>
            )}
            {note && (
              <div
                data-fx-role="label"
                style={{
                  position: "absolute", left: BR_PAD_X, top: noteTop, width: innerW, fontSize: note.fs, lineHeight: `${noteLH}px`,
                  fontWeight: 600, letterSpacing: "0.04em", color: "rgba(255,255,255,0.94)", whiteSpace: "nowrap",
                  opacity: e2 * (1 - x0),
                  transform: `translateY(${(bLerp(14, 0, e2) - 10 * x0).toFixed(2)}px)`,
                }}
              >
                {note.lines.map((l, i) => (
                  <span key={i} style={{ display: "block" }}>{l}</span>
                ))}
              </div>
            )}
            {rowL.map((r, i) => {
              const t0 = t0s[i];
              const a = bOutCubic(P(t0, 0, 0.4));
              const b = r.isHero ? heroB : bOutExpo(P(t0, 0.1, 0.7));
              const x = exitP(0.04 + 0.04 * (n > 1 ? i / (n - 1) : 1));
              // 主角落定后,配角退暗,视线只落在大数上
              const dim = r.isHero || hero < 0 ? 0 : bOutCubic(P(Math.max(h0, t0), 0.7, 0.5));
              const vIn = bSpring(D(t0), 1.8, 0.6);
              const shown = (r.value * b).toFixed(r.dec);
              return (
                <div
                  key={i}
                  data-fx-role="item"
                  style={{
                    position: "absolute", left: BR_PAD_X, top: r.top, width: innerW, height: r.headH + 12 + r.trackH,
                    opacity: a * bLerp(1, bare ? 0.88 : 0.62, dim) * (1 - x),
                    transform: `translateX(${bLerp(-18, 0, a).toFixed(2)}px) translateY(${(-10 * x).toFixed(2)}px)`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: r.multi ? "flex-end" : "baseline", justifyContent: "space-between", height: r.headH, gap: 16 }}>
                    <span
                      data-fx-role="label"
                      style={{
                        fontSize: r.lab.fs, lineHeight: r.multi ? `${r.labLH}px` : undefined, fontWeight: r.isHero ? 600 : 500,
                        letterSpacing: "0.05em", color: r.isHero ? "#fff" : `rgba(255,255,255,${bare ? 0.9 : 0.72})`, whiteSpace: "nowrap",
                        paddingBottom: r.multi ? Math.round(r.vfs * 0.08) : 0,
                      }}
                    >
                      {r.lab.lines.map((l, li) => (
                        <span key={li} style={{ display: "block" }}>{l}</span>
                      ))}
                    </span>
                    <span
                      data-fx-role="reading"
                      style={{
                        fontFamily: BR_MONO, fontSize: r.vfs, fontWeight: 700, lineHeight: 1, letterSpacing: "-0.02em",
                        fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", flex: "none",
                        color: r.isHero ? acc : `rgba(255,255,255,${bare ? 0.9 : 0.8})`,
                        ...(r.isHero
                          ? {
                              display: "inline-block", transformOrigin: "100% 80%",
                              transform: `scale(${(bLerp(0.7, 1, vIn) * pop).toFixed(4)})`,
                              textShadow: `0 0 ${(18 + 22 * glow).toFixed(2)}px ${mix((0.18 + 0.4 * glow) * 100)}`,
                            }
                          : {}),
                      }}
                    >
                      {shown}
                      {unit && <i style={{ fontStyle: "normal", fontWeight: 600, marginLeft: 2, fontSize: r.ufs }}>{unit}</i>}
                    </span>
                  </div>
                  <div
                    style={{
                      position: "relative", marginTop: 12, height: r.trackH, borderRadius: 999,
                      background: "rgba(255,255,255,0.08)", overflow: "hidden",
                    }}
                  >
                    <div
                      data-fx-role="bar"
                      style={{
                        position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 999, overflow: "hidden",
                        width: `${(pct(r.value) * b).toFixed(3)}%`,
                        background: r.isHero ? `linear-gradient(90deg, ${accSoft}, ${acc})` : "rgba(255,255,255,0.55)",
                        boxShadow: r.isHero ? `0 0 ${(10 + 16 * glow).toFixed(2)}px ${mix((0.2 + 0.35 * glow) * 100)}` : undefined,
                      }}
                    >
                      {r.isHero && (
                        <div
                          style={{
                            position: "absolute", top: 0, bottom: 0, width: 120,
                            left: bLerp(-130, innerW + 32, bOutCubic(sheenP)),
                            opacity: sheenOn ? 0.55 : 0,
                            background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.75), rgba(255,255,255,0))",
                          }}
                        />
                      )}
                    </div>
                  </div>
                  {/* 落定冲击圈 */}
                  {r.isHero && (
                    <div
                      style={{
                        position: "absolute", right: -6, top: -14 * (r.vfs / 84), width: 120 * (r.vfs / 84), height: 120 * (r.vfs / 84),
                        borderRadius: "50%", border: `2px solid ${acc}`, pointerEvents: "none",
                        opacity: rp > 0 && rp < 1 ? (1 - rp) * 0.8 : 0,
                        transform: `scale(${bLerp(0.5, 1.35, bOutCubic(rp)).toFixed(4)})`,
                      }}
                    />
                  )}
                </div>
              );
            })}
            {pill && (
              <div style={{ position: "absolute", left: BR_PAD_X, top: pillTop, height: pillH }}>
                <div
                  data-fx-role="label"
                  style={{
                    display: "inline-flex", alignItems: "center", gap: 10, height: pillH, padding: "0 20px 0 14px",
                    borderRadius: pill.lines.length > 1 ? 23 : 999, background: acc, color: "#10140A",
                    fontSize: pill.fs, fontWeight: 700, letterSpacing: "0.03em", lineHeight: `${pillLH}px`, whiteSpace: "nowrap",
                    transformOrigin: "0% 50%", opacity: pillOp,
                    transform: `scale(${pillSc.toFixed(4)}) translateY(${(-10 * x3).toFixed(2)}px)`,
                  }}
                >
                  <svg width="26" height="26" viewBox="0 0 26 26" style={{ display: "block", flex: "none" }}>
                    <circle cx="13" cy="13" r="12" fill="#10140A" />
                    <path
                      d="M7.5 13.5 L11.3 17.2 L18.8 9.4" fill="none" stroke={acc} strokeWidth="2.8"
                      strokeLinecap="round" strokeLinejoin="round" strokeDasharray="18" strokeDashoffset={chk.toFixed(3)}
                    />
                  </svg>
                  <span>
                    {pill.lines.map((l, i) => (
                      <span key={i} style={{ display: "block" }}>{l}</span>
                    ))}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 外壳:开了「醒目 · 垫底板」走照搬参考作品的版本,否则原卡一点不变 */
function BarRace(props: EffectProps<BarRaceParams>) {
  return useEmph() === "plate" ? <BarRacePlate {...props} /> : <BarRaceClassic {...props} />;
}

export const barRaceDef: EffectDef<BarRaceParams> = {
  id: "bar-race",
  name: "BarRace",
  description: "条形赛跑 · 逐条开跑,最大值自动橙色高亮",
  tags: ["生长描画", "逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    kicker: "EN KICKER · HERE",
    kickerZh: "对比什么写在这",
    rows: "条目一 12|条目二 48|条目三 96",
    unit: "%",
    stepMs: 600,
    layout: "h",
    topAccent: "green",
    verdict: "✓ 结论写在这",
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
        { label: "顶部", value: "top" },
      ],
    },
    {
      key: "layout",
      label: "布局",
      type: "select",
      options: [
        { label: "横条赛跑", value: "h" },
        { label: "竖柱(数值在柱头,气势足)", value: "v" },
      ],
    },
    { key: "topAccent", label: "最高柱颜色(竖柱模式)", type: "select", options: ACCENT_OPTIONS },
    { key: "kicker", label: "kicker(英文等宽)", type: "text" },
    { key: "kickerZh", label: "kicker 中文小注", type: "text" },
    { key: "rows", label: "数据行(标签 数值,| 分隔)", type: "text" },
    { key: "unit", label: "数值后缀(%/万)", type: "text" },
    { key: "stepMs", label: "每条开跑间隔(卡点用)", type: "range", min: 200, max: 3000, step: 100, unit: "ms" },
    { key: "verdict", label: "结论盖章(空 = 不盖)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: BarRace,
};

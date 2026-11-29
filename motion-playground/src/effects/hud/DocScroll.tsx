import { useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { imgRetry } from "./imgRetry";
import {
  ACCENT_OPTIONS,
  ACCENT_SWATCH,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface DocScrollParams {
  theme: "dark" | "light";
  position: "left" | "right" | "center";
  /** 窗口标题(来源归因),如 "《Finding your Unknowns》原文" */
  title: string;
  /** 标题字号(px) */
  titleSize?: number;
  /** 长截图(文章/合同/文档整页) */
  img1: string;
  /** 滚完全文用时 */
  scrollMs: number;
  /** 窗口中部高亮条(讲到哪句"划到哪句"的视觉替身) */
  highlight: boolean;
  accent: string;
  /** 精修版:标题栏标题上方的小字(空 = 不显示) */
  kicker?: string;
  /** 精修版:重点刷亮时机——滚动进度百分比,逗号分隔(滚到这时读线处那一行被刷亮;空 = 不刷) */
  hlAt?: string;
  /** 精修版:重点条高度(窗口内 px,对齐截图里一行字的高度) */
  hlH?: number;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __t?: number;
}

/**
 * 文档滚动卡:长截图在圆角窗口里缓缓滚动 + 中部高亮条。
 * "你的合同 = 你的原文"——引用文章/协议/长文档时,滚动的原件
 * 比静态截图有说服力得多。截图越长越好(整页导出)。
 */
function DocScrollClassic({ params, playToken }: EffectProps<DocScrollParams>) {
  const { position, title, img1, scrollMs, highlight, accent } = params;
  const entered = useEnter(playToken);
  const [dist, setDist] = useState(0);

  return (
    <div
      className={`hud dsc hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ["--dsc-ms" as string]: `${scrollMs}ms`,
        ["--dsc-dist" as string]: `${dist}px`,
        ["--dsc-title-size" as string]: `${params.titleSize ?? 16}px`,
        ...offsetVars(params),
      }}
    >
      <div data-fx-role="group" className="dsc-box">
        {title && <div className="dsc-title">{title}</div>}
        <div data-fx-role="frame" className="dsc-win">
          {img1 ? (
            <img
              src={img1}
              alt=""
              className="dsc-img"
              onLoad={(e) => {
                const im = e.currentTarget;
                const winH = im.parentElement?.clientHeight ?? 700;
                const shownH = (im.naturalHeight / im.naturalWidth) * (im.parentElement?.clientWidth ?? 680);
                setDist(Math.max(0, shownH - winH));
              }}
              onError={imgRetry(img1)}
            />
          ) : (
            <div className="dsc-empty">长截图(右栏上传,整页越长越好)</div>
          )}
          {highlight && <i className="dsc-hl" />}
        </div>
      </div>
    </div>
  );
}

// ── 精修版(醒目·垫底板 / 新动效·无底板):照参考作品「文档滚动」逐拍移植 ──
// 素材本身不改(不裁、不调色、不遮字),精修的是窗口外壳、进退场、读线高亮、侧轨/刻度/进度联动、停留呼吸。
type DsRGB = [number, number, number];
const DS_FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
const DS_W = 560; // 卡宽(参考作品原尺寸)
const DS_VIEW_W = 500;
const DS_VIEW_H = 672;
const DS_READ_Y = DS_VIEW_H * 0.36; // 阅读线:视窗上 1/3 稍下
const DS_FOOT = 46;
const DS_PAD = 18;
const DS_FACE_X = 1220; // 横版人脸线(右侧卡左缘不越过;左侧卡右缘 ≤ 700)
const dsClamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
// 进度先比端点:没有 __end 时退场时刻是 Infinity,直接相除会得 NaN
const dsProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const dsOut = (x: number) => 1 - Math.pow(1 - dsClamp(x), 3);
const dsInOut = (x: number) => { x = dsClamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const dsIn = (x: number) => { x = dsClamp(x); return x * x * x; };
const dsBack = (x: number) => { x = dsClamp(x); const c = 1.4; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const f3 = (x: number) => +x.toFixed(3);
function dsAcc(accent: string): DsRGB {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#ff7a1a";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const dsMix = (c: DsRGB, to: DsRGB, k: number): DsRGB => c.map((v, i) => Math.round(v + (to[i] - v) * k)) as DsRGB;
const dsRgba = (c: DsRGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// ── 标题排版:先换行(最多两行,自然断开)再缩字号,最小 18px ──
const DS_NO_HEAD = "，。、：；！？）」』》,.;:!?)]·…";
function dsCharW(ch: string) {
  if (/\s/.test(ch)) return 0.3;
  if (ch === "·") return 0.5;
  if (/[⺀-鿿豈-﫿＀-￯　-〿]/.test(ch)) return 1;
  if (/[A-Z0-9]/.test(ch)) return 0.62;
  return 0.54;
}
const dsTextW = (s: string, f: number) => [...s].reduce((w, ch) => w + (dsCharW(ch) + 0.02) * f, 0);
function dsTitleLayout(title: string, avail: number, f0: number) {
  const chars = [...title];
  if (dsTextW(title, f0) <= avail) return { lines: [title], f: f0 };
  let best: { lines: string[]; score: number } | null = null;
  for (let i = 1; i < chars.length; i++) {
    const a = chars[i - 1], b = chars[i];
    if (DS_NO_HEAD.includes(b)) continue; // 行首不放标点
    if (/[A-Za-z0-9]/.test(a) && /[A-Za-z0-9]/.test(b)) continue; // 不拆英文单词
    const l1 = chars.slice(0, i).join("").replace(/[\s·]+$/, ""), l2 = chars.slice(i).join("").replace(/^[\s·]+/, ""); // 断在分隔号处时不留孤立的「·」
    if (!l1 || !l2) continue;
    const natural = /[\s·，。、：；！？,;:!?]/.test(a) ? 0.75 : 1; // 优先在空格/分隔号/标点后断
    const score = Math.max(dsTextW(l1, f0), dsTextW(l2, f0)) * natural;
    if (!best || score < best.score) best = { lines: [l1, l2], score };
  }
  if (!best) return { lines: [title], f: Math.max(18, (f0 * avail) / dsTextW(title, f0)) };
  const w = Math.max(...best.lines.map((l) => dsTextW(l, f0)));
  return { lines: best.lines, f: w <= avail ? f0 : Math.max(18, (f0 * avail) / w) };
}
// 标题里的「·」染强调色(照参考作品)
const dsDots = (line: string, col: string): ReactNode[] =>
  line.split(/\s*·\s*/).flatMap((seg, i) => (i === 0 ? [seg] : [<em key={i} style={{ fontStyle: "normal", color: col, margin: "0 0.3em", fontWeight: 400 }}>·</em>, seg]));

// 截图平均亮度:浅底文档用正片叠底(只染底色),深底文档用滤色(提亮底色),两种都不压字。读不到像素按浅底处理
function dsIsDark(im: HTMLImageElement) {
  try {
    const c = document.createElement("canvas");
    c.width = 16;
    c.height = 64;
    const g = c.getContext("2d");
    if (!g) return false;
    g.drawImage(im, 0, 0, 16, 64);
    const d = g.getImageData(0, 0, 16, 64).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    return sum / (d.length / 4) < 110;
  } catch {
    return false;
  }
}

// 没上传长截图时的通用示意页:灰色段落线(不含任何具体话题)
const DS_PH_H = DS_VIEW_H * 3;
function DsPlaceholder() {
  const rows: ReactNode[] = [];
  let y = 34;
  let k = 0;
  while (y < DS_PH_H - 60) {
    const head = k % 5 === 0;
    const n = head ? 1 : 2 + (k % 3);
    for (let j = 0; j < n; j++) {
      const w = head ? 52 + ((k * 7) % 20) : j === n - 1 ? 40 + ((k * 13 + j * 7) % 40) : 88 + ((k + j) % 3) * 4;
      rows.push(<div key={`${k}-${j}`} style={{ position: "absolute", left: 34, top: y, width: `${w * 0.86}%`, height: head ? 16 : 10, borderRadius: 4, background: head ? "#3a3532" : "#d9d4cf" }} />);
      y += head ? 34 : 24;
    }
    y += 18;
    k++;
  }
  return <div style={{ position: "relative", width: DS_VIEW_W, height: DS_PH_H, background: "#fff" }}>{rows}</div>;
}

function DocScrollPlate({ params, playToken }: EffectProps<DocScrollParams>) {
  // 新动效·无底板:去掉深色窗壳(底色/投影/描边)、外圈辉光、视窗上下压暗渐隐;白色视窗(素材)、顶部强调线、游标、滚动条、重点徽章保留,字加投影
  const bare = usePlateBare();
  const { position, title, img1, scrollMs, highlight, accent } = params;
  const tp = params as DocScrollParams & { __end?: number; scale?: number; __scale?: number; vTier?: string; centerOnStage?: boolean };
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:滚动总时长(scrollMs)和重点时机是卡点不动,入退场/呼吸/刷出加快
  const ratio: string = useStageRatio();
  const vertical = ratio === "v";
  const [imgRatio, setImgRatio] = useState(0); // 长截图 高/宽
  const [imgDark, setImgDark] = useState(false); // 深色底的截图:正片叠底看不见,改用滤色提亮
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(D);
  const t = Math.max(0, Math.min(tRaw, D));

  const acc = dsAcc(accent);
  const accHi = dsMix(acc, [255, 255, 255], 0.35);
  const base: DsRGB = [16, 16, 16];
  const shellTop = dsMix(base, acc, 0.055);
  const shellBot = dsMix([12, 12, 12], acc, 0.03);
  const ink: DsRGB = [255, 243, 232];
  const kickCol = dsMix(acc, [170, 160, 150], 0.6);
  const footCol = dsMix(acc, [110, 104, 100], 0.65);

  // ── 标题栏排版 ──
  const marks = highlight
    ? (params.hlAt ?? "").split(/[,，\s]+/).map(Number).filter((v) => Number.isFinite(v) && v >= 0 && v <= 100).sort((a, b) => a - b).slice(0, 8).map((v) => v / 100)
    : [];
  const N = marks.length;
  const kicker = (params.kicker ?? "").trim();
  const ttl = (title ?? "").trim();
  const badgeW = N ? 24 + 15 + 14 * 2.2 + 14 * 0.62 * (`${N}/${N}`.length + 0.4) : 0;
  const titleAvail = DS_W - DS_PAD * 2 - 44 - 12 - (N ? badgeW + 12 : 0);
  const f0 = Math.max(21, Math.min(tp.titleSize ?? 16, 30));
  const TL = ttl ? dsTitleLayout(ttl, titleAvail, f0) : null;
  const kickH = kicker ? 14 : 0;
  const BAR = Math.max(58, 20 + kickH + (TL ? TL.lines.length * TL.f * 1.18 : 0));
  const VIEW_TOP = BAR + 14;
  const CH = VIEW_TOP + DS_VIEW_H + DS_FOOT;

  // ── 大小与安全区:躲脸按默认大小/位置算,不出画按真实大小/偏移算 ──
  const s = Math.max(0.2, (Number(tp.scale) || 1) * (Number(tp.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const vHalf = vertical && (tp.vTier ?? "still") === "half";
  const faceW = vertical ? Infinity : position === "center" ? Infinity : SW - 120 - DS_FACE_X; // 居中是用户主动要盖住画面中间,不躲脸
  const outW = position === "right" ? (SW - 120 + ox - 48) / s : position === "left" ? (SW - 48 - 120 - ox) / s : (SW - 96) / s;
  let Z = Math.min(1, faceW / DS_W, outW / DS_W, (SH - 96) / (CH * s));
  if (vHalf) Z = Math.min(Z, (900 - 96) / CH);
  const boxW = DS_W * Z;
  const boxH = CH * Z;
  const top0 = vHalf ? 96 + oy : SH / 2 + oy - (boxH * s) / 2;
  const bot0 = top0 + boxH * s;
  const shiftY = top0 < 24 ? 24 - top0 : bot0 > SH - 24 ? SH - 24 - bot0 : 0;

  // ── 整卡:0–0.6s 侧滑入带回弹;停留 ±2.5px 呼吸;最后 0.5s 下沉淡出 ──
  const m = position === "left" ? -1 : position === "right" ? 1 : 0;
  const inP = (t * spd) / 0.6;
  const kIn = dsBack(inP);
  const outP = fin ? dsProg(t, D - 0.5 / spd, D) : 0;
  const eOut = dsIn(outP);
  const tx = m * (1 - kIn) * 120;
  const tyIn = m === 0 ? (1 - kIn) * 60 : 0;
  const sc = (0.94 + 0.06 * dsOut(inP)) * (1 - 0.05 * eOut);
  const op = dsOut((t * spd) / 0.35) * (1 - dsInOut(outP));
  const bob = Math.sin(t * spd * 1.6) * 2.5 * dsClamp(inP);
  const lineK = dsOut((t * spd - 0.15) / 0.7);

  // ── 匀速滚动:0 → scrollMs 滚完全程 ──
  const docH = img1 ? (imgRatio > 0 ? DS_VIEW_W * imgRatio : DS_VIEW_H) : DS_PH_H;
  const maxScroll = Math.max(0, docH - DS_VIEW_H);
  const sDur = Math.max(0.5, scrollMs / 1000);
  const prog = dsProg(t, 0, sDur);
  const off = maxScroll * prog;
  const thumbH = Math.min(DS_VIEW_H, (DS_VIEW_H * DS_VIEW_H) / Math.max(docH, 1));
  const thumbTop = (DS_VIEW_H - thumbH) * prog;

  // ── 重点:滚到第 i 个时机时,读线处那一行从左往右刷出 ──
  const hlH = Math.max(12, tp.hlH ?? 28);
  const v = Math.max(maxScroll / sDur, 150); // 刷出速度跟滚动走,太慢时保底
  const tops = marks.map((p) => (maxScroll >= 1 ? DS_READ_Y - 5 + maxScroll * p : p * Math.max(0, docH - hlH)));
  let count = 0;
  let active = -1;
  let pulse = 0;
  const hl = marks.map((p, i) => {
    const pr = 0.5 + (v * spd * (t - p * sDur)) / 90;
    if (pr >= 0.5) { count++; active = i; pulse = Math.max(pulse, 1 - dsClamp((pr - 0.5) / 2.2)); }
    return dsOut(pr);
  });
  const glowOp = 0.75 + 0.25 * pulse + 0.05 * Math.sin(t * spd * 2.1);
  let mk: CSSProperties = { opacity: 0 };
  if (active >= 0) {
    const y = tops[active] - off;
    const top = dsClamp(y, -hlH, DS_VIEW_H);
    const vis = 1 - dsClamp((-y - hlH * 0.3) / 60);
    const grow = dsOut((DS_READ_Y + 40 - y) / 90);
    mk = { top: VIEW_TOP + dsClamp(top, 0, DS_VIEW_H - 8), height: Math.max(0, Math.min(hlH, DS_VIEW_H - dsClamp(top, 0, DS_VIEW_H)) * grow), opacity: f3(vis) };
  }

  const textLayer: CSSProperties = bare ? { filter: BARE_SHADOW } : {};
  const hlBg = `linear-gradient(90deg, ${dsRgba(dsMix(acc, [255, 255, 255], 0.1), 0.55)}, ${dsRgba(dsMix(acc, [255, 255, 255], 0.3), 0.42)})`;

  return (
    <div
      className={`hud dsc hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出,退场由照搬的下沉收走负责;右锚点从右边缘缩放,拉大往左长
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
        opacity: 1,
        transformOrigin: position === "right" && tp.centerOnStage !== true ? "right center" : undefined,
      }}
    >
      <div style={{ position: "relative", width: boxW, height: boxH, transform: shiftY ? `translateY(${(shiftY / s).toFixed(2)}px)` : undefined }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: DS_W, height: CH, transformOrigin: "0 0", transform: `scale(${Z.toFixed(4)})`, fontFamily: DS_FONT }}>
          <div
            data-fx-role="group"
            style={{
              position: "absolute", inset: 0, transformOrigin: m < 0 ? "0% 50%" : m > 0 ? "100% 50%" : "50% 50%",
              transform: `translate(${tx.toFixed(2)}px,${(tyIn + 40 * eOut + bob).toFixed(2)}px) scale(${sc.toFixed(4)})`,
              opacity: f3(op),
            }}
          >
            {!bare && (
              <div style={{ position: "absolute", inset: -28, borderRadius: 40, opacity: f3(glowOp), background: `radial-gradient(60% 50% at ${m < 0 ? 30 : 70}% 40%, ${dsRgba(acc, 0.3)}, ${dsRgba(acc, 0)} 70%)` }} />
            )}
            <div
              style={{
                position: "absolute", inset: 0, borderRadius: 20, overflow: "hidden",
                background: bare ? undefined : `linear-gradient(180deg, ${dsRgba(shellTop)} 0%, ${dsRgba(shellBot)} 100%)`,
                boxShadow: bare ? undefined : `0 30px 60px rgba(0,0,0,0.45), 0 0 0 1px ${dsRgba(dsMix(acc, [255, 255, 255], 0.2), 0.22)}, inset 0 1px 0 ${dsRgba(dsMix(acc, [255, 255, 255], 0.6), 0.1)}`,
              }}
            >
              <div style={{ position: "absolute", left: 0, top: 0, height: 2, width: "100%", transformOrigin: "0 50%", transform: `scaleX(${f3(lineK)})`, background: `linear-gradient(90deg, ${dsRgba(acc)}, ${dsRgba(accHi)} 60%, ${dsRgba(accHi, 0)})` }} />
              {/* 标题栏 */}
              <div style={{ position: "absolute", left: 0, top: 0, right: 0, height: BAR, display: "flex", alignItems: "center", padding: `0 ${DS_PAD}px`, gap: 12, boxSizing: "border-box", borderBottom: bare ? undefined : `1px solid ${dsRgba(dsMix(acc, [255, 255, 255], 0.2), 0.14)}` }}>
                <div style={{ display: "flex", gap: 7, flex: "none" }}>
                  {[0, 1, 2].map((i) => (
                    <i key={i} style={{ width: 10, height: 10, borderRadius: "50%", display: "block", background: i === 0 ? dsRgba(acc) : dsRgba(dsMix([40, 40, 40], acc, 0.1)) }} />
                  ))}
                </div>
                <div data-fx-role="label" style={{ display: "flex", flexDirection: "column", minWidth: 0, flex: "1 1 auto", ...textLayer }}>
                  {kicker && (
                    <small data-small-text="kicker" style={{ fontSize: 12, lineHeight: "14px", letterSpacing: "0.18em", color: bare ? "rgba(255,243,232,0.88)" : dsRgba(kickCol), fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{kicker}</small>
                  )}
                  {TL && (
                    <b style={{ fontSize: TL.f, lineHeight: 1.18, color: dsRgba(ink), fontWeight: 700, letterSpacing: "0.02em" }}>
                      {TL.lines.map((l, i) => (
                        <span key={i} style={{ display: "block", whiteSpace: "nowrap" }}>{dsDots(l, dsRgba(dsMix(acc, [255, 255, 255], 0.2)))}</span>
                      ))}
                    </b>
                  )}
                </div>
                {N > 0 && (
                  <div
                    style={{
                      marginLeft: "auto", flex: "none", display: "flex", alignItems: "center", gap: 8, height: 30, padding: "0 12px", borderRadius: 15, boxSizing: "border-box",
                      background: dsRgba(acc, bare ? 0.22 : 0.14), border: `1px solid ${dsRgba(dsMix(acc, [255, 255, 255], 0.1), 0.45)}`, color: dsRgba(dsMix(acc, [255, 255, 255], 0.4)),
                      fontSize: 14, fontWeight: 700, letterSpacing: "0.06em", whiteSpace: "nowrap",
                      boxShadow: `0 0 ${(18 * pulse).toFixed(1)}px ${dsRgba(acc, f3(0.7 * pulse))}`, transform: `scale(${(1 + 0.08 * pulse).toFixed(4)})`, ...textLayer,
                    }}
                  >
                    <span style={{ width: 7, height: 7, borderRadius: "50%", background: dsRgba(acc) }} />
                    重点 <span style={{ color: dsRgba(ink), fontVariantNumeric: "tabular-nums" }}>{count}/{N}</span>
                  </div>
                )}
              </div>
              {/* 视窗:长截图原样匀速上滚 */}
              <div data-fx-role="frame" style={{ position: "absolute", left: 30, top: VIEW_TOP, width: DS_VIEW_W, height: DS_VIEW_H, overflow: "hidden", borderRadius: 8, background: "#fff" }}>
                <div style={{ position: "absolute", left: 0, top: 0, width: DS_VIEW_W, transform: `translateY(${(-off).toFixed(2)}px)` }}>
                  {img1 ? (
                    <img
                      src={img1}
                      alt=""
                      style={{ display: "block", width: DS_VIEW_W, height: "auto" }}
                      onLoad={(e) => {
                        const im = e.currentTarget;
                        if (im.naturalWidth) setImgRatio(im.naturalHeight / im.naturalWidth);
                        setImgDark(dsIsDark(im));
                      }}
                      onError={imgRetry(img1)}
                    />
                  ) : (
                    <DsPlaceholder />
                  )}
                  {/* 高亮条:正片叠底,只染底色,字照样清楚 */}
                  {marks.map((_, i) => (
                    <div key={i} style={{ position: "absolute", left: 22, right: 22, top: tops[i] + 2, height: Math.max(4, hlH - 4), borderRadius: 4, transformOrigin: "0 50%", transform: `scaleX(${f3(hl[i])})`, opacity: hl[i] > 0 ? 1 : 0, background: hlBg, mixBlendMode: imgDark && img1 ? "screen" : "multiply", pointerEvents: "none" }} />
                  ))}
                </div>
                {!bare && (
                  <>
                    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 36, opacity: 0.55, background: `linear-gradient(${dsRgba(shellBot)}, ${dsRgba(shellBot, 0)})` }} />
                    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 36, opacity: 0.55, background: `linear-gradient(${dsRgba(shellBot, 0)}, ${dsRgba(shellBot)})` }} />
                  </>
                )}
              </div>
              {/* 侧轨:左侧游标跟住最新一条重点,右侧滚动条带重点刻度(都在框上,不压素材) */}
              {N > 0 && <div style={{ position: "absolute", left: 12, width: 4, borderRadius: 2, background: dsRgba(acc), boxShadow: `0 0 12px ${dsRgba(acc, 0.8)}`, ...mk }} />}
              <div style={{ position: "absolute", right: 11, top: VIEW_TOP, width: 3, height: DS_VIEW_H, borderRadius: 2, background: dsRgba(dsMix(acc, [255, 255, 255], 0.2), bare ? 0.3 : 0.14) }}>
                <div style={{ position: "absolute", left: 0, top: thumbTop, width: 3, height: thumbH, borderRadius: 2, background: dsRgba(dsMix(acc, [255, 255, 255], 0.2)) }} />
                {tops.map((y, i) => (
                  <div key={i} style={{ position: "absolute", left: -3, top: dsClamp(y / Math.max(docH, 1)) * DS_VIEW_H, width: 9, height: 2, borderRadius: 1, background: i < count ? dsRgba(acc) : dsRgba(dsMix([60, 60, 60], acc, 0.2)) }} />
                ))}
              </div>
              {/* 底栏:阅读进度 */}
              <div style={{ position: "absolute", left: 30, right: 30, bottom: 0, height: DS_FOOT, display: "flex", alignItems: "center", justifyContent: "flex-end", fontSize: 13, letterSpacing: "0.1em", color: bare ? "rgba(255,243,232,0.88)" : dsRgba(footCol), ...textLayer }}>
                <span>
                  阅读 <span style={{ color: dsRgba(dsMix(acc, [255, 255, 255], 0.4)), fontVariantNumeric: "tabular-nums", fontWeight: 700 }}>{Math.round(100 * prog)}%</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function DocScroll(props: EffectProps<DocScrollParams>) {
  return useEmph() === "plate" ? <DocScrollPlate {...props} /> : <DocScrollClassic {...props} />;
}

export const docScrollDef: EffectDef<DocScrollParams> = {
  id: "doc-scroll",
  vTier: "half",
  name: "DocScroll",
  description: "文档滚动 · 原文/合同在窗口里缓缓滚过 + 高亮条",
  tags: ["扫过点亮"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "right",
    title: "原文 · 来源归因写这里",
    titleSize: 16,
    img1: "",
    scrollMs: 8000,
    highlight: true,
    accent: "blue",
    kicker: "原文 · SOURCE",
    hlAt: "15,46,67",
    hlH: 28,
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
    { key: "title", label: "窗口标题(来源归因)", type: "text" },
    { key: "titleSize", label: "标题字号", type: "range", min: 12, max: 48, step: 1, unit: "px" },
    { key: "img1", label: "长截图", type: "text" },
    { key: "scrollMs", label: "滚完用时(≈卡片时长)", type: "range", min: 2000, max: 30000, step: 500, unit: "ms" },
    { key: "highlight", label: "中部高亮条", type: "toggle" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    { key: "kicker", label: "标题栏小字(精修版,空 = 不显示)", type: "text" },
    { key: "hlAt", label: "重点刷亮时机(精修版,滚动进度 %,逗号分隔,空 = 不刷)", type: "text" },
    { key: "hlH", label: "重点条高度(精修版,对齐一行字)", type: "range", min: 16, max: 120, step: 2, unit: "px" },
    ...OFFSET_CONTROLS,
  ],
  Component: DocScroll,
};

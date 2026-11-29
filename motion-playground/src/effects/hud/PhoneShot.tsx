import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo, isVideoSrc, MediaImg } from "./MediaImg";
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

export interface PhoneShotParams {
  theme: "dark" | "light";
  position: "left" | "right";
  /** 分类标签,如 "评论区" "私信 · 女装电商"(空 = 不显示) */
  tag: string;
  img1: string;
  img2: string;
  img3: string;
  /** 视频(填了就播视频,忽略图片;导出逐帧 seek) */
  videoSrc: string;
  /** 多图翻页间隔 */
  stepMs: number;
  /** 手机壳外发光 */
  glow: boolean;
  accent: string;
  /** 精修版:素材在屏幕里完整显示(contain,不裁切)还是铺满(cover) */
  fit?: "contain" | "cover";
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __t?: number;
}

/**
 * 手机壳证据卡:截图/视频装进手机壳,外发光 + 左上分类标签。
 * 引用评论、私信、聊天记录、自己往期视频的标准容器;
 * 多图会按 stepMs 自动翻页(循环),讲一个案例故事就靠它。
 */
function PhoneShotClassic({ params, playToken }: EffectProps<PhoneShotParams>) {
  const { position, tag, img1, img2, img3, videoSrc, stepMs, glow, accent } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params, playToken);
  const imgs = [img1, img2, img3].filter(Boolean);
  const idx = imgs.length > 1 ? Math.floor((elapsed * 1000) / Math.max(stepMs, 400)) % imgs.length : 0;
  // 翻页入场:idx 变化时下一帧翻类名,触发过渡(替代一次性关键帧动画)
  const imgIn = useEnter(idx);

  return (
    <div
      className={`hud phs hud-anchor hud-anchor--${position} ${glow ? "has-glow" : ""} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="phs-body">
        {tag && <span data-fx-role="label" className="phs-tag" data-small-text="tag">{tag}</span>}
        <div data-fx-role="frame" className="phs-frame">
          <i className="phs-island" />
          <div className="phs-screen">
            {videoSrc ? (
              <FxVideo src={videoSrc} tStart={params.__start ?? 0} />
            ) : imgs.length ? (
              <MediaImg key={idx} src={imgs[idx]} className={`phs-img ${imgIn ? "is-in" : ""}`} tStart={params.__start ?? 0} />
            ) : (
              <div className="phs-empty">截图/视频(右栏上传)</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── 精修版(醒目·垫底板 / 新动效·无底板):照参考作品「手机里的证据」逐拍移植 ──
// 素材是主角:屏幕里放用户的图片/视频;没有素材时才放一段不带话题的「录屏」版式占位。
type PsRGB = [number, number, number];
const PS_K = 0.95; // 参考作品手机整体缩放
const PS_PW = 440;
const PS_PH = 890;
const PS_SCR_W = 412;
const PS_SCR_H = 862;
const PS_BOT = 32; // 下方角标外伸
const PS_TAG_MAXW = 528; // 标签最宽:左探 58 → 右侧角标外缘
const PS_RED = "#ff5a1a"; // 录制灯红点(固定红,不跟强调色)
const PS_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const PS_EN_FONT = '"SF Pro Display", "Helvetica Neue", "PingFang SC", sans-serif';
// 进度函数先比端点:没有 __end 时退场时刻是 Infinity,直接相除会得 NaN
const psProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const psLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const psOut = (k: number) => 1 - Math.pow(1 - k, 3);
const psIn = (k: number) => k * k * k;
const psInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
// 阻尼弹簧:0→1,有一次轻微过冲
const psSpring = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 - Math.exp(-6.2 * k) * Math.cos(9.5 * k));
const f3 = (x: number) => x.toFixed(3);

/** 强调色 → rgb;跟色板走(转变黄=orange、转变橙=#ff7a1a 各出各的色) */
function psAcc(accent: string): PsRGB {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#ff7a1a";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const psMix = (c: PsRGB, to: PsRGB, k: number): PsRGB => c.map((v, i) => Math.round(v + (to[i] - v) * k)) as PsRGB;
const psRgba = (c: PsRGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** 粗量字宽(排版用,不求精确) */
function psTextW(s: string, fs: number, ls: number) {
  let w = 0;
  for (const c of Array.from(s)) {
    const code = c.codePointAt(0) ?? 0;
    const em = code > 0x2e80 ? 1 : /[A-Z]/.test(c) ? 0.7 : /[a-z0-9]/.test(c) ? 0.58 : c === " " ? 0.3 : 0.45;
    w += em * fs + ls;
  }
  return w;
}

/** 标签排版:「前缀 · 正文」拆成两段(前缀英文字距样式,正文大字);太长先让正文换两行,再缩字号(不小于 18px) */
function psTagLayout(tag: string) {
  const m = tag.match(/^(.+?)\s*[·•|｜]\s*(.+)$/);
  let en = m ? m[1].trim() : "";
  let zh = m ? m[2].trim() : tag.trim();
  if (en && psTextW(en, 20, 3) > PS_TAG_MAXW * 0.45) {
    zh = tag.trim();
    en = "";
  }
  const fixed = 8 + 16 + 10 + 12 + 22;
  const enW = (f: number) => (en ? psTextW(en, 20 * f, 3 * f) + 12 + 1.5 + 12 : 0);
  const zhW = (f: number) => psTextW(zh, 24 * f, 2 * f);
  let f = 1;
  let lines = 1;
  if (fixed + enW(1) + zhW(1) > PS_TAG_MAXW) {
    lines = 2;
    while (f > 0.75 && zhW(f) > 2 * 0.85 * (PS_TAG_MAXW - fixed - enW(f))) f -= 0.025;
    f = Math.max(0.75, f);
  }
  const zhAvail = PS_TAG_MAXW - fixed - enW(f);
  const w = lines === 1 ? fixed + enW(1) + zhW(1) : PS_TAG_MAXW;
  const h = lines === 1 ? 52 : Math.round(24 * f * 1.3 * 2 + 20);
  return { en, zh, f, lines, zhAvail, w, h };
}

/** 屏幕里的一张素材:视频走 FxVideo(导出逐帧对位),图片走 <img>(同 MediaImg,但能带行内样式) */
function PsMedia({ src, tStart, loop, style }: { src: string; tStart: number; loop?: boolean; style: CSSProperties }) {
  return isVideoSrc(src) ? (
    <FxVideo src={src} tStart={tStart} loop={loop} style={style} />
  ) : (
    <img src={src} alt="" onError={imgRetry(src)} style={style} />
  );
}

/** 没有素材时的通用占位:一段「正在播的手机录屏」版式块,不含任何具体话题的字 */
function PsPlaceholder({ t, acc }: { t: number; acc: PsRGB }) {
  const st = Math.max(0, t - 0.4); // 录屏时间
  const ink = (a: number) => `rgba(244,236,228,${a})`;
  const accL = psMix(acc, [255, 255, 255], 0.25);
  const accD = psMix(acc, [0, 0, 0], 0.62);
  const dark = "#1a0e05";
  const card: CSSProperties = { position: "absolute", left: 16, width: 380, borderRadius: 20, background: "#1a1613" };
  const bar = (w: number | string, h: number, c: string, extra?: CSSProperties): CSSProperties => ({ width: w, height: h, borderRadius: h / 2, background: c, ...extra });

  // 视频卡片小动画
  const vbarW = 100 * ((st * 0.11) % 1);
  const playOp = 1 - psOut(psProg(st, 0.2, 0.6));
  // 步骤依次点亮
  const stepAt = [0.8, 2.6, 4.9];
  // 「输入」:两行字条逐渐变长
  const p = psProg(st, 1.2, 3.6);
  const l1 = Math.min(1, p * 2) * 300;
  const l2 = Math.max(0, p * 2 - 1) * 210;
  const typing = st > 1.2 && st < 3.6;
  const caretOn = st < 4.0 && (typing || Math.floor(st * 2.2) % 2 === 0);
  // 点击按钮 + 进度
  const tapT = 4.0;
  const genK = psProg(st, tapT + 0.1, tapT + 1.3);
  const press = 1 - 0.05 * Math.max(0, 1 - Math.abs(st - tapT) / 0.15);
  // 内容上滑(像真人在刷)
  const scrollY = -psLerp(0, 110, psInOut(psProg(st, 3.4, 3.95))) - psLerp(0, 190, psInOut(psProg(st, 5.6, 6.3)));
  const GEN_Y = 470 + 92 + 21; // 按钮中心在滚动层里的 y
  const tapY = 110 + GEN_Y + scrollY;
  const tapK = psProg(st, tapT - 0.25, tapT + 0.45);
  const tapVis = tapK > 0 && tapK < 1;
  const tapScale = st < tapT ? psLerp(1.3, 0.85, psOut(psProg(st, tapT - 0.25, tapT))) : psLerp(0.85, 1.6, psOut(psProg(st, tapT, tapT + 0.45)));
  const tapOp = tapVis ? (st < tapT ? psOut(psProg(st, tapT - 0.25, tapT - 0.1)) : 1 - psProg(st, tapT, tapT + 0.45)) : 0;
  // 录屏进度条
  const recSec = 14 + st;
  const recK = Math.min(1, recSec / 62);
  const pad = (n: number) => (n < 10 ? "0" : "") + n;
  const resBg = [psMix(acc, [255, 255, 255], 0.3), acc, psMix(acc, [255, 255, 255], 0.5)];
  const resEnd = [psMix(acc, [0, 0, 0], 0.3), psMix(acc, [0, 0, 0], 0.55), psMix(acc, [0, 0, 0], 0.45)];

  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: PS_SCR_W, height: PS_SCR_H, color: "#f4ece4" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: "100%", height: 58, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 34px 0", boxSizing: "border-box", fontSize: 15, fontWeight: 600, zIndex: 5 }}>
        <span>9:41</span>
        <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
          5G
          <span style={{ width: 24, height: 12, border: "1.5px solid #f4ece4", borderRadius: 3, position: "relative", boxSizing: "border-box" }}>
            <span style={{ position: "absolute", left: 1, top: 1, width: 15, height: 7, background: "#f4ece4", borderRadius: 1 }} />
          </span>
        </span>
      </div>
      <div style={{ position: "absolute", left: 0, top: 58, width: "100%", height: 52, display: "flex", alignItems: "center", padding: "0 20px", boxSizing: "border-box", gap: 10, zIndex: 5, background: "#0d0b0a" }}>
        <span style={{ fontSize: 24, color: psRgba(accL), marginTop: -3 }}>‹</span>
        <span style={{ width: 30, height: 30, borderRadius: "50%", background: `linear-gradient(135deg, ${psRgba(accL)}, ${psRgba(psMix(acc, [0, 0, 0], 0.15))})` }} />
        <span style={bar(92, 12, ink(0.6))} />
        <span style={bar(48, 24, psRgba(acc), { marginLeft: "auto", borderRadius: 14 })} />
      </div>
      <div style={{ position: "absolute", left: 0, top: 110, width: "100%", bottom: 0, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: "100%", transform: `translateY(${scrollY.toFixed(2)}px)` }}>
          {/* 视频卡 */}
          <div style={{ ...card, top: 12, height: 276 }}>
            <div style={{ position: "absolute", left: 14, top: 14, width: 352, height: 198, borderRadius: 14, overflow: "hidden", background: `linear-gradient(135deg, ${psRgba(accL)} 0%, ${psRgba(acc)} 55%, ${psRgba(accD)} 100%)` }}>
              <div style={{ position: "absolute", width: 120, height: 120, borderRadius: "50%", background: "rgba(255,240,220,0.3)", right: -20, top: -30 }} />
              <div style={{ position: "absolute", left: "50%", top: "50%", width: 52, height: 52, margin: "-26px 0 0 -26px", borderRadius: "50%", background: "rgba(0,0,0,0.35)", opacity: f3(playOp) }}>
                <div style={{ position: "absolute", left: 21, top: 16, width: 0, height: 0, borderLeft: "16px solid #fff", borderTop: "10px solid transparent", borderBottom: "10px solid transparent" }} />
              </div>
              <div style={{ position: "absolute", left: 0, bottom: 0, height: 4, width: `${vbarW.toFixed(2)}%`, background: "#fff" }} />
            </div>
            <div style={{ position: "absolute", left: 16, top: 228, ...bar("62%", 16, ink(0.85)) }} />
            <div style={{ position: "absolute", left: 16, top: 254, ...bar("40%", 10, ink(0.32)) }} />
          </div>
          {/* 步骤 */}
          <div style={{ ...card, top: 300, height: 158 }}>
            {stepAt.map((at, i) => {
              const on = st >= at;
              const pulse = on ? Math.max(0, 1 - (st - at) / 0.45) : 0;
              return (
                <div key={i} style={{ position: "absolute", left: 18, right: 18, top: 4 + i * 50, height: 50, display: "flex", alignItems: "center", gap: 14, borderBottom: i < 2 ? "1px solid #2a231f" : undefined }}>
                  <div style={{ width: 28, height: 28, borderRadius: "50%", boxSizing: "border-box", border: `2px solid ${on ? psRgba(acc) : "#4a3e36"}`, background: on ? psRgba(acc) : "transparent", color: on ? dark : "#9b8e84", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, flex: "none", transform: `scale(${f3(1 + 0.25 * pulse)})`, boxShadow: `0 0 0 ${(8 * pulse).toFixed(1)}px ${psRgba(acc, +(0.35 * pulse).toFixed(3))}` }}>
                    {i + 1}
                  </div>
                  <div style={bar([210, 172, 192][i], 12, on ? ink(0.88) : ink(0.26))} />
                </div>
              );
            })}
          </div>
          {/* 输入框 + 按钮 */}
          <div style={{ ...card, top: 470, height: 148, borderRadius: 18, border: "1.5px solid #3a302a", boxSizing: "border-box" }}>
            <div style={{ position: "absolute", left: 14, top: 14, ...bar(40, 8, psRgba(accL)) }} />
            <div style={{ position: "absolute", left: 14, top: 38, display: "flex", alignItems: "center", gap: 2 }}>
              <div style={bar(l1, 10, ink(0.8))} />
              {caretOn && l2 <= 0 && <div style={{ width: 2, height: 18, background: psRgba(accL) }} />}
            </div>
            <div style={{ position: "absolute", left: 14, top: 60, display: "flex", alignItems: "center", gap: 2 }}>
              <div style={bar(l2, 10, ink(0.8))} />
              {caretOn && l2 > 0 && <div style={{ width: 2, height: 18, background: psRgba(accL) }} />}
            </div>
            <div style={{ position: "absolute", left: 14, top: 92, width: 349, height: 42, borderRadius: 12, background: psRgba(acc), overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", color: dark, fontWeight: 800, fontSize: 16, transform: `scale(${f3(press)})` }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(genK * 100).toFixed(2)}%`, background: "rgba(255,255,255,0.35)" }} />
              <span style={{ position: "relative" }}>
                {st < tapT + 0.1 ? <span style={{ display: "block", ...bar(64, 8, "rgba(26,14,5,0.7)") }} /> : genK < 1 ? `${Math.round(genK * 100)}%` : "✓"}
              </span>
            </div>
          </div>
          {/* 结果:三格依次弹出 */}
          {[0, 1, 2].map((j) => {
            const kr = psSpring(psProg(st, tapT + 1.3 + j * 0.14, tapT + 1.3 + j * 0.14 + 0.6));
            return (
              <div key={j} style={{ position: "absolute", top: 630, left: 16 + j * 129.3, width: 121.3, height: 150, borderRadius: 12, overflow: "hidden", background: `linear-gradient(160deg, ${psRgba(resBg[j])}, ${psRgba(resEnd[j])})`, transform: `translateY(${psLerp(30, 0, kr).toFixed(2)}px) scale(${f3(psLerp(0.85, 1, kr))})`, opacity: f3(Math.max(0, Math.min(1, kr * 1.4))) }}>
                <div style={{ position: "absolute", left: "50%", top: 53, width: 44, height: 44, marginLeft: -22, borderRadius: "50%", border: "3px solid rgba(255,245,235,0.7)", boxSizing: "border-box" }}>
                  <div style={{ position: "absolute", left: 14, top: 10, width: 0, height: 0, borderLeft: "14px solid rgba(255,245,235,0.8)", borderTop: "9px solid transparent", borderBottom: "9px solid transparent" }} />
                </div>
              </div>
            );
          })}
          {/* 互动行 + 评论条 */}
          <div style={{ position: "absolute", top: 794, left: 16, width: 380, display: "flex", gap: 10 }}>
            {["♥", "★", "✎"].map((ic) => (
              <div key={ic} style={{ flex: 1, height: 44, borderRadius: 12, background: "#1a1613", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: 13.5, color: psRgba(accL) }}>
                {ic}
                <span style={bar(36, 8, ink(0.4))} />
              </div>
            ))}
          </div>
          {[850, 908].map((y, i) => (
            <div key={y} style={{ ...card, top: y, height: 46, borderRadius: 14, display: "flex", alignItems: "center", gap: 10, padding: "0 14px", boxSizing: "border-box" }}>
              <span style={bar(56, 8, psRgba(accL))} />
              <span style={bar(i ? 150 : 200, 8, ink(0.4))} />
            </div>
          ))}
        </div>
      </div>
      {/* 手指触点(录屏常见的白色圆点) */}
      <div style={{ position: "absolute", left: 206, top: tapY, width: 64, height: 64, margin: "-32px 0 0 -32px", borderRadius: "50%", boxSizing: "border-box", border: "3px solid rgba(255,255,255,0.8)", background: "rgba(255,255,255,0.18)", zIndex: 15, transform: `scale(${f3(tapScale)})`, opacity: f3(tapOp) }} />
      {/* 录屏进度条 */}
      <div style={{ position: "absolute", left: 0, bottom: 0, width: "100%", height: 64, zIndex: 6, background: "linear-gradient(to top, rgba(0,0,0,0.85), rgba(0,0,0,0))" }}>
        <div style={{ position: "absolute", left: 24, right: 24, bottom: 30, height: 3, borderRadius: 2, background: "rgba(255,255,255,0.25)" }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 2, width: `${(recK * 100).toFixed(2)}%`, background: psRgba(accL) }} />
          <div style={{ position: "absolute", top: -5, left: `${(recK * 100).toFixed(2)}%`, width: 13, height: 13, marginLeft: -6, borderRadius: "50%", background: "#fff" }} />
        </div>
        <div style={{ position: "absolute", left: 24, bottom: 8, fontSize: 11.5, color: "rgba(255,255,255,0.75)", fontVariantNumeric: "tabular-nums" }}>
          {`00:${pad(Math.floor(recSec) % 60)} / 01:02`}
        </div>
      </div>
      <div style={{ position: "absolute", left: "50%", bottom: 8, width: 130, height: 5, marginLeft: -65, borderRadius: 3, background: "rgba(255,255,255,0.7)", zIndex: 7 }} />
    </div>
  );
}

function PhoneShotPlate({ params, playToken }: EffectProps<PhoneShotParams>) {
  // 新动效·无底板:去掉标签的深色底/投影/描边、手机外的投影和地面辉光;手机外框(相框)、取证角标、标签强调色竖条保留,标签字加投影
  const bare = usePlateBare();
  const { position, tag, img1, img2, img3, videoSrc, stepMs, glow, accent } = params;
  const tp = params as PhoneShotParams & { __end?: number; scale?: number; __scale?: number; vTier?: string; centerOnStage?: boolean };
  const tRaw = useCardElapsed(params, playToken);
  const ratio: string = useStageRatio();
  const vertical = ratio === "v";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(D);
  const t = Math.max(0, Math.min(tRaw, D)); // 真实秒:翻页卡点(stepMs)和退场对齐用
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,动作本身加快
  const ts = t * spd; // 动作用的卡内时间(1 倍速秒数)
  const DS = D * spd; // 结束时刻在卡内时间里的位置,退场按它倒推,保证真实结束时刻前退完
  const acc = psAcc(accent);
  const accB = psMix(acc, [255, 255, 255], 0.08); // 角标
  const accT = psMix(acc, [255, 255, 255], 0.22); // 标签前缀字
  const m = position === "right" ? 1 : -1; // 左侧落位时进场方向、倾斜镜像

  // ── 构图:手机尺寸固定(素材比例),放不下只整体缩小 ──
  const tagL = tag ? psTagLayout(tag) : null;
  const TOP = Math.max(PS_BOT, tagL ? 22 + tagL.h : 0);
  const BOXW = PS_PW;
  const BOXH = TOP + PS_PH + PS_BOT;
  const s = Math.max(0.2, (Number(tp.scale) || 1) * (Number(tp.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const tier = tp.vTier ?? "still";
  const vHalf = vertical && tier === "half";
  // 宽:只防出画(手机本身窄,默认就在人脸线外),按真实大小和偏移算
  const outW = position === "right" ? (SW - 120 + ox - 48) / (BOXW * PS_K * s) : (SW - 48 - 120 - ox) / (BOXW * PS_K * s);
  // 高:横版不出画;竖版半让档躲人(默认大小,挂在顶部 96 到 900 之间),另加不出画
  let fz = Math.min(1, outW, (SH - 96) / (BOXH * PS_K * s));
  if (vHalf) fz = Math.min(fz, (900 - 96) / (BOXH * PS_K));
  const Z = PS_K * fz;
  const boxW = BOXW * Z;
  const boxH = BOXH * Z;
  const top0 = vHalf ? 96 + oy : SH / 2 + oy - (boxH * s) / 2;
  const bot0 = top0 + boxH * s;
  const shiftY = top0 < 24 ? 24 - top0 : bot0 > SH - 24 ? SH - 24 - bot0 : 0;

  // ── 手机整体:进场 / 停留 / 收走(照搬 renderAt) ──
  const kIn = psSpring(psProg(ts, 0, 1.05));
  const kOut = fin ? psIn(psProg(ts, DS - 0.48, DS)) : 0;
  const fadeIn = psOut(psProg(ts, 0, 0.35));
  const holdEnd = fin ? Math.max(1.6, DS - 0.5) : 7.2;
  const hold = psProg(ts, 1.0, holdEnd);
  const floatY = Math.sin((ts - 1.0) * 1.25) * 6 * psProg(ts, 0.8, 1.6);
  const floatR = Math.sin((ts - 1.0) * 0.9) * 0.45 * psProg(ts, 0.8, 1.6);
  const push = 1 + 0.035 * psInOut(hold); // 停留期缓慢放大
  const tx = (m * (psLerp(300, 0, kIn) + 120 * kOut)) / PS_K;
  const ty = (psLerp(70, 0, kIn) + floatY + 260 * kOut) / PS_K;
  const rot = m * (psLerp(9, -3, kIn) + floatR + 6 * kOut);
  const sc = psLerp(0.88, 1, kIn) * push * (1 - 0.06 * kOut);
  const rigOp = fadeIn * (1 - kOut);
  const glowOp = 0.55 + 0.45 * psOut(psProg(ts, 0.4, 1.4)) + 0.08 * Math.sin(ts * 2.1);

  // 角标:从中心向四角「咬合」
  const kb = psOut(psProg(ts, 0.55, 1.05));
  const bOff = psLerp(40, 0, kb);
  const bOp = kb * (1 - (fin ? psOut(psProg(ts, DS - 0.6, DS - 0.35)) : 0));

  // 屏幕点亮 + 玻璃反光扫过
  const powerOp = 1 - psOut(psProg(ts, 0.35, 0.75));
  const sw = ts < 3 ? psProg(ts, 0.75, 1.65) : psProg(ts, 4.6, 5.5);
  const glassOn = sw > 0 && sw < 1;

  // 标签:蒙版从左往右揭开(带一道高光),收走时从左往右盖住;红点像录制灯呼吸
  const kT = psInOut(psProg(ts, 0.7, 1.25));
  const kTo = fin ? psIn(psProg(ts, DS - 0.6, DS - 0.32)) : 0;
  const tagX = psLerp(-26, 0, psOut(psProg(ts, 0.7, 1.35)));
  const wipeK = psProg(ts, 0.7, 1.25);
  const dotOp = 0.55 + 0.45 * (0.5 + 0.5 * Math.cos(ts * Math.PI * 1.6));

  // ── 素材:视频优先;多图按 stepMs 翻页(照原卡),翻页时新图淡入 + 轻微回缩 ──
  const imgs = [img1, img2, img3].filter(Boolean);
  const fit = params.fit === "cover" ? "cover" : "contain";
  const mStyle: CSSProperties = { position: "absolute", left: 0, top: 0, width: "100%", height: "100%", objectFit: fit, display: "block" };
  const tStart = params.__start ?? 0;
  let media: ReactNode = null;
  if (videoSrc) {
    media = <FxVideo src={videoSrc} tStart={tStart} style={mStyle} />;
  } else if (imgs.length) {
    const n = imgs.length;
    const step = Math.max(stepMs, 400) / 1000;
    const k = n > 1 ? Math.floor(t / step) : 0;
    const idx = k % n;
    const prev = (k - 1 + n) % n;
    const kf = k > 0 ? psOut(psProg((t - k * step) * spd, 0, 0.38)) : 1;
    const shown = kf < 1 && prev !== idx ? [prev, idx] : [idx];
    media = shown.map((i) => (
      <PsMedia
        key={i}
        src={imgs[i]}
        tStart={tStart}
        loop
        style={i === idx && kf < 1 ? { ...mStyle, opacity: f3(kf), transform: `scale(${f3(psLerp(1.05, 1, kf))})` } : mStyle}
      />
    ));
  }

  const ring = psRgba(psMix(acc, [255, 255, 255], 0.3), 0.35);
  const textLayer: CSSProperties = bare ? { filter: BARE_SHADOW } : {};
  const brk = (i: number): CSSProperties => {
    const sx = [1, -1, 1, -1][i];
    const sy = [1, 1, -1, -1][i];
    const L = i % 2 === 0;
    const T = i < 2;
    return {
      position: "absolute", width: 46, height: 46, boxSizing: "border-box",
      ...(L ? { left: -30, borderLeft: `3px solid ${psRgba(accB)}` } : { right: -30, borderRight: `3px solid ${psRgba(accB)}` }),
      ...(T ? { top: -30, borderTop: `3px solid ${psRgba(accB)}` } : { bottom: -30, borderBottom: `3px solid ${psRgba(accB)}` }),
      transform: `translate(${(sx * bOff).toFixed(2)}px,${(sy * bOff).toFixed(2)}px)`,
      opacity: f3(bOp),
    };
  };

  return (
    <div
      className={`hud phx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出,退场由照搬的收走动作负责;右锚点从右边缘缩放,拉大往左长
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
        opacity: 1,
        transformOrigin: position === "right" && tp.centerOnStage !== true ? "right center" : undefined,
      }}
    >
      <div style={{ position: "relative", width: boxW, height: boxH, transform: shiftY ? `translateY(${(shiftY / s).toFixed(2)}px)` : undefined }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: BOXW, height: BOXH, transformOrigin: "0 0", transform: `scale(${Z.toFixed(4)})`, fontFamily: PS_FONT }}>
          <div
            data-fx-role="group"
            style={{
              position: "absolute", left: 0, top: TOP, width: PS_PW, height: PS_PH, transformOrigin: "50% 60%",
              transform: `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) rotate(${rot.toFixed(3)}deg) scale(${sc.toFixed(4)})`,
              opacity: f3(rigOp),
            }}
          >
            {glow && !bare && (
              <div style={{ position: "absolute", left: -90, top: -60, width: 620, height: 1010, borderRadius: "50%", opacity: f3(glowOp), background: `radial-gradient(closest-side, ${psRgba(acc, 0.3)}, ${psRgba(acc, 0.1)} 55%, ${psRgba(acc, 0)} 100%)` }} />
            )}
            {[0, 1, 2, 3].map((i) => <div key={i} style={brk(i)} />)}
            <div
              data-fx-role="frame"
              style={{
                position: "absolute", left: 0, top: 0, width: PS_PW, height: PS_PH, borderRadius: 66,
                background: "linear-gradient(145deg,#3a3532 0%,#16130f 38%,#0c0a08 70%,#2b2622 100%)",
                boxShadow: `${bare ? "" : "0 40px 80px rgba(0,0,0,0.55), "}0 0 0 1.5px ${ring}, inset 0 0 0 2px rgba(255,255,255,0.06)`,
              }}
            >
              <div style={{ position: "absolute", right: -5, top: 210, width: 5, height: 96, borderRadius: "0 3px 3px 0", background: "#2a2521" }} />
              <div style={{ position: "absolute", left: -5, top: 180, width: 5, height: 60, borderRadius: "3px 0 0 3px", background: "#2a2521" }} />
              <div style={{ position: "absolute", left: 14, top: 14, width: PS_SCR_W, height: PS_SCR_H, borderRadius: 53, overflow: "hidden", background: "#0d0b0a" }}>
                {media ?? <PsPlaceholder t={ts} acc={acc} />}
                <div style={{ position: "absolute", left: "50%", top: 14, width: 118, height: 34, marginLeft: -59, borderRadius: 20, background: "#000", zIndex: 20 }} />
                <div style={{ position: "absolute", inset: 0, background: "#000", zIndex: 25, opacity: f3(powerOp) }} />
                <div
                  style={{
                    position: "absolute", inset: 0, borderRadius: 53, pointerEvents: "none", zIndex: 30, opacity: glassOn ? 1 : 0,
                    background: "linear-gradient(115deg, rgba(255,255,255,0) 40%, rgba(255,255,255,0.13) 48%, rgba(255,255,255,0) 56%)",
                    backgroundSize: "300% 100%", backgroundPosition: `${psLerp(110, -10, psInOut(sw)).toFixed(2)}% 0`,
                  }}
                />
              </div>
            </div>
            {tagL && (
              <div data-fx-role="label" data-small-text="tag" style={{ position: "absolute", left: -58, top: -22 - tagL.h, height: tagL.h, width: tagL.lines === 1 ? "max-content" : PS_TAG_MAXW, zIndex: 40, transform: `translateX(${tagX.toFixed(2)}px)` }}>
                <div
                  style={{
                    position: "relative", height: tagL.h, display: "flex", alignItems: "stretch", borderRadius: 10, overflow: "hidden",
                    background: bare ? undefined : "rgba(18,14,11,0.92)",
                    boxShadow: bare ? undefined : `0 10px 30px rgba(0,0,0,0.45), inset 0 0 0 1.5px ${psRgba(psMix(acc, [255, 255, 255], 0.08), 0.55)}`,
                    clipPath: `inset(0 ${((1 - kT) * 100).toFixed(2)}% 0 ${(kTo * 100).toFixed(2)}%)`,
                  }}
                >
                  <div style={{ width: 8, background: psRgba(acc), flex: "none" }} />
                  <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "0 22px 0 16px", ...textLayer }}>
                    <span style={{ width: 10, height: 10, borderRadius: "50%", background: PS_RED, boxShadow: `0 0 10px ${PS_RED}`, flex: "none", opacity: f3(dotOp) }} />
                    {tagL.en && (
                      <>
                        <span style={{ fontSize: 20 * tagL.f, fontWeight: 800, letterSpacing: 3 * tagL.f, color: psRgba(accT), fontFamily: PS_EN_FONT, whiteSpace: "nowrap", flex: "none" }}>{tagL.en}</span>
                        <span style={{ width: 1.5, height: 20 * tagL.f, background: psRgba(accT, 0.5), flex: "none" }} />
                      </>
                    )}
                    <span style={{ fontSize: 24 * tagL.f, fontWeight: 700, color: "#fff3e6", letterSpacing: 2 * tagL.f, lineHeight: 1.3, whiteSpace: tagL.lines === 1 ? "nowrap" : "normal", maxWidth: tagL.lines === 1 ? undefined : tagL.zhAvail, lineBreak: "strict", overflowWrap: "normal" }}>
                      {tagL.zh}
                    </span>
                  </div>
                  <div style={{ position: "absolute", top: 0, bottom: 0, width: 60, left: psLerp(-60, tagL.w + 20, wipeK), opacity: wipeK > 0 && wipeK < 1 ? 1 : 0, background: "linear-gradient(90deg, rgba(255,160,80,0), rgba(255,180,110,0.85), rgba(255,160,80,0))" }} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PhoneShot(props: EffectProps<PhoneShotParams>) {
  return useEmph() === "plate" ? <PhoneShotPlate {...props} /> : <PhoneShotClassic {...props} />;
}

export const phoneShotDef: EffectDef<PhoneShotParams> = {
  id: "phone-shot",
  vTier: "half",
  name: "PhoneShot",
  description: "手机壳证据 · 评论/私信/聊天装进手机,多图翻页",
  tags: ["翻转轮换"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "right",
    tag: "评论区 · 真实提问",
    img1: "",
    img2: "",
    img3: "",
    videoSrc: "",
    stepMs: 3500,
    glow: true,
    accent: "blue",
    fit: "contain",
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
      ],
    },
    { key: "tag", label: "分类标签(空 = 不显示)", type: "text" },
    { key: "img1", label: "截图 1", type: "text" },
    { key: "img2", label: "截图 2(可空,多图自动翻页)", type: "text" },
    { key: "img3", label: "截图 3(可空)", type: "text" },
    { key: "videoSrc", label: "视频(填了就播视频)", type: "text" },
    { key: "stepMs", label: "翻页间隔(卡点用)", type: "range", min: 1000, max: 8000, step: 100, unit: "ms" },
    { key: "glow", label: "手机外发光", type: "toggle" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    {
      key: "fit",
      label: "素材显示(精修版)",
      type: "select",
      options: [
        { label: "完整显示(不裁切)", value: "contain" },
        { label: "铺满屏幕", value: "cover" },
      ],
    },
    ...OFFSET_CONTROLS,
  ],
  Component: PhoneShot,
};

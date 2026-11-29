import { useLayoutEffect, useRef, useState } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { useEmph, EMPH_CONTROL } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { FxVideo, isVideoSrc } from "./MediaImg";
import { imgRetry } from "./imgRetry";
import { useStageRatio } from "../../stage";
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

export interface QuoteCiteParams {
  theme: "dark" | "light";
  position: "left" | "right";
  media: "none" | "image" | "video";
  quote: string;
  avatar: string; // 头像占位(一个字/emoji;传了 img1 时不用)
  img1: string; // 真头像图片(Twitter 头像等,右栏上传;优先于文字占位)
  author: string;
  source: string;
  accent: string;
  /** 新动效:出处栏右上角的小签(空 = 不显示) */
  tag?: string;
  /** 新动效:来源/头衔前面的强调色小字(空 = 不显示) */
  sourceLabel?: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

/* ══════════════ 醒目 · 垫底板:相纸引用卡 ══════════════
 * 动法逐拍照搬隔离 Opus 的一次性作品(引用卡 board.html 的 renderAt):
 * 整卡弹簧上弹并从 -7° 落到 -1.6° → 衬纸晚半拍转向另一边 → 截图从下往上揭开 + 推近 →
 * 引号章旋转弹出 → 色条长出、作者逐字上浮、出处随后 → 高光扫过截图 → 「引用」小标签滑入;
 * 停留期整卡极轻漂浮摆动、截图持续慢推;有 __end 时最后 0.3s 缩小、左上移、淡出并轻微模糊。
 *
 * 引用形态(按原卡参数的含义来分):
 *   - 有图/视频:img1 是引用的截图/录屏(media 选了图/视频,或没写引语时)→ 相框揭开
 *   - media 选了图/视频但没传 img1 → 深色占位框(🖼 / ▶)照样揭开
 *   - 有引语 quote:引语逐行从下往上揭开(和截图同一个手法);有图时排在图下面
 *   - 有引语、media=none、又传了 img1 → 照原卡含义,img1 是头像,放进出处栏的圆头像里
 *   - 没图也没引语 = 人物介绍:只剩出处栏(头像/色条 + 名字 + 身份),不放引号章和「引用」签
 */
const QF = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const Q_INK = "#1F1B16";
const Q_PAPER = "#FBF8F2";
const Q_W = 520; // 参考作品卡宽
const Q_PAD = 18;
const Q_OUT = 0.3;
const Q_REF_ASPECT = 484 / 498; // 参考作品相框比例(没读到图尺寸前先用它)

const qClamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const qProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : qClamp((t - a) / (b - a), 0, 1)); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const qLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const qEaseOut = (k: number) => 1 - Math.pow(1 - k, 3);
const qEaseIn = (k: number) => k * k * k;
const qEaseInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
/** 阻尼弹簧:0→1,带一次轻微过冲后落定(原样照搬) */
function qSpring(k: number, zeta: number, freq: number) {
  if (k <= 0) return 0;
  if (k >= 1) return 1;
  const w = freq * Math.PI * 2;
  const d = Math.sqrt(1 - zeta * zeta);
  const v = 1 - Math.exp(-zeta * w * k) * (Math.cos(w * d * k) + (zeta / d) * Math.sin(w * d * k));
  return qLerp(v, 1, qEaseIn(k)); // 末端强制收敛到 1
}

/* ── 排版:估宽 → 自然断行(不拆英文词、行首不放标点、不留孤字)→ 放不下再缩字号 ── */
const qGlyph = (ch: string) => (/[⺀-￿]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : 0.56);
const qTextW = (s: string, fs: number, ls: number) => Array.from(s).reduce((w, ch) => w + qGlyph(ch) * fs + ls, 0);
const Q_CLOSE = /^[，。、！？；：,.!?;:」』”’）)》〉】…—~～]/;
const Q_OPEN = /[「『“‘（(《〈【]$/;
const Q_CJK = /[⺀-￿]/;
function qWrap(text: string, fs: number, ls: number, maxW: number): string[] {
  const toks = text.trim().match(/[A-Za-z0-9][A-Za-z0-9'’\-_.%/]*|\s+|./gu) ?? [];
  const lines: string[] = [];
  let cur = "";
  const push = (l: string) => lines.push(l.trimEnd());
  for (const tok of toks) {
    if (/^\s+$/.test(tok)) {
      if (cur) cur += " ";
      continue;
    }
    if (!cur || qTextW(cur + tok, fs, ls) <= maxW) {
      cur += tok;
      continue;
    }
    if (Q_CLOSE.test(tok)) {
      // 行首不放标点:把上一行最后一个汉字带下来一起换行;带不了就让标点挂在行尾
      const cs = Array.from(cur.trimEnd());
      const last = cs[cs.length - 1];
      if (cs.length > 1 && Q_CJK.test(last) && !Q_CLOSE.test(last)) {
        push(cs.slice(0, -1).join(""));
        cur = last + tok;
      } else cur += tok;
      continue;
    }
    let line = cur.trimEnd();
    let carry = "";
    if (Q_OPEN.test(line) && Array.from(line).length > 1) {
      carry = line.slice(-1); // 行尾不留开引号
      line = line.slice(0, -1);
    }
    push(line);
    cur = carry + tok;
    // 单个英文长词一行都放不下:只好按字母拆
    while (qTextW(cur, fs, ls) > maxW && Array.from(cur).length > 1) {
      const cs = Array.from(cur);
      let n = cs.length - 1;
      while (n > 1 && qTextW(cs.slice(0, n).join(""), fs, ls) > maxW) n--;
      push(cs.slice(0, n).join(""));
      cur = cs.slice(n).join("");
    }
  }
  if (cur.trim()) push(cur);
  // 不留孤字:末行只剩一个字(或一字一标点)时,从上一行挪一个汉字下来
  if (lines.length >= 2) {
    const lastCs = Array.from(lines[lines.length - 1]).filter((c) => !Q_CLOSE.test(c));
    const prev = Array.from(lines[lines.length - 2]);
    const pl = prev[prev.length - 1];
    if (lastCs.length <= 1 && prev.length > 2 && Q_CJK.test(pl) && !Q_CLOSE.test(pl)) {
      lines[lines.length - 2] = prev.slice(0, -1).join("");
      lines[lines.length - 1] = pl + lines[lines.length - 1];
    }
  }
  return lines.length ? lines : [""];
}
/** 字号从 base 往下缩,直到行数 ≤ maxLines;下限字号还不行就在下限字号多行排 */
function qFit(text: string, maxW: number, base: number, min: number, maxLines: number, ls = 0) {
  for (let fs = base; fs >= min; fs--) {
    const lines = qWrap(text, fs, ls, maxW);
    if (lines.length <= maxLines) return { fs, lines };
  }
  return { fs: min, lines: qWrap(text, min, ls, maxW) };
}

/**
 * 卡宽上限(安全区):横版左锚右边缘 ≤ x700、右锚左边缘 ≥ x1220;竖版左右各留 48。
 * 把衬纸往右错开转出去的 ~46px、引号章往左探出去的 26px 一起算进去;scale / offsetX 按锚点缩放原点算。
 * 横版人脸线只按默认位置(offsetX=0)算:手动拖开就锁住卡宽只平移,拖动后只防出画(离边 48)。
 */
function qMaxW(position: string, vertical: boolean, s: number, ox: number) {
  if (vertical) return qWidthWithin(1080, position, s, ox, 48);
  // 人脸线也只按默认大小(scale=1)算:拉大就真的变大;出画约束用真实 scale / offset
  return Math.min(qWidthWithin(1920, position, 1, 0, 1220), qWidthWithin(1920, position, s, ox, 48));
}

/** 卡的远端边不越过离画面边 lim 的那条线时,允许的最大宽 */
function qWidthWithin(SW: number, position: string, s: number, ox: number, lim: number) {
  const EDGE = 120; // .hud-anchor 左右锚点离边 120px
  const UNDER = 46; // 衬纸右侧外凸
  const MARK = 26; // 引号章左侧外凸
  if (position !== "right") {
    // 左锚点:缩放原点在左边,右缘 = 120 + ox + (W + 衬纸)·s
    return (SW - lim - EDGE - ox) / s - UNDER;
  }
  // 右锚点:从右边缘缩放(根元素 transformOrigin right),盒子右缘固定 SW−120+ox;左缘 = 右缘 − (W + 章)·s
  return (SW - EDGE + ox - lim) / s - MARK;
}

function QuoteCitePlate({
  params,
  playToken,
}: {
  params: QuoteCiteParams;
  playToken: number;
}) {
  const { position, media, quote, avatar, img1, author, source, accent } = params;
  const tRaw = useCardElapsed(params as { __t?: number; __start?: number }, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number };
  const cardScale = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const end = extra.__end;
  // 有 __end 才退场:卡片时长 = __end − __start;没有就一直停着
  const dur = typeof end === "number" ? Math.max(0, end - (extra.__start ?? 0)) : Infinity;
  const T = Math.min(tRaw, dur);
  const spd = usePlateSpeed(); // 动画速度:本卡没有卡点参数,动作用 Ts(卡内时间×速度),退场仍按真实结束时刻收完
  const Ts = T * spd;

  // ── 引用形态 ──
  const q = (quote ?? "").trim();
  const src = (img1 ?? "").trim();
  const imgIsAvatar = !!q && media === "none" && !!src; // 原卡含义:有引语时 img1 是头像
  const mediaSrc = imgIsAvatar ? "" : src;
  const hasFrame = !!mediaSrc || media !== "none";
  const isVid = mediaSrc ? isVideoSrc(mediaSrc) : media === "video";
  const intro = !hasFrame && !q; // 人物介绍:只剩出处栏
  const av = (avatar ?? "").trim();
  const hasAvatar = imgIsAvatar || !!av;
  const au = (author ?? "").trim();
  const so = (source ?? "").trim();
  const hasMeta = !!(au || so || hasAvatar);
  const tagText = (params.tag ?? "引用").trim(); // 右上角小签,默认「引用」
  const srcLabel = (params.sourceLabel ?? "出处").trim(); // 来源前的小字,默认「出处」

  // 截图真实比例(读到前先用参考作品的相框比例)
  const imgRef = useRef<HTMLImageElement>(null);
  const [aspect, setAspect] = useState<number | null>(null);
  const readAspect = (im: HTMLImageElement | null) => {
    if (im && im.naturalWidth > 0 && im.naturalHeight > 0) setAspect(im.naturalWidth / im.naturalHeight);
  };
  useLayoutEffect(() => {
    setAspect(null);
    if (imgRef.current?.complete) readAspect(imgRef.current);
  }, [mediaSrc]);
  const frameAspect = !mediaSrc || isVid ? 16 / 9 : (aspect ?? Q_REF_ASPECT);

  // ── 尺寸:卡宽 → 引语 → 出处栏 → 相框吃剩下的高 ──
  // 锁住版式(默认):卡宽按没拖动时算,拖到哪样子都不变;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const ox = params.offsetX ?? 0;
  const reflow = !!params.reflowOnDrag;
  const W0 = Math.round(qClamp(qMaxW(position, vertical, cardScale, reflow ? ox : 0), 360, Q_W));
  // 卡片总高上限:横版垂直居中,上下各留 ~110(含阴影和漂浮);竖版半让从 y96 挂下来,不压到 y700 的人像区
  // (竖版人像线只按默认大小算,拉大不再压低高度上限;只防出画:离底 48)
  const Hcap = vertical ? Math.min(700 - 96 - 24, (1920 - 96 - 48) / cardScale) : 820 / cardScale;

  const layoutText = (inner: number) => {
    const quoteFit = q
      ? hasFrame
        ? qFit(q, inner - 12, 32, 30, 3)
        : qFit(q, inner - 12, 40, 30, 3)
      : null;
    const qLH = quoteFit ? Math.round(quoteFit.fs * 1.36) : 0;
    const quoteH = quoteFit ? (hasFrame ? 16 : 44) + quoteFit.lines.length * qLH + 2 : 0;
    // 出处栏:左边色条/头像,右边「引用」签(人物介绍不放签)
    const lead = hasAvatar ? 54 : 6;
    const tagW = intro || !tagText ? 0 : Math.round(qTextW(tagText, 15, 3) + 30) + 14;
    const textMax = inner - 12 - lead - 14 - tagW;
    const aFit = au ? qFit(au, textMax, 34, 30, 2, 2) : null;
    const labelW = srcLabel ? Math.round(qTextW(srcLabel, 22, 0)) + 2 + 8 : 0; // 来源前小字 + 右边距
    const sFit = so ? qFit(so, textMax - labelW, 22, 18, 2, 1) : null;
    const aH = aFit ? aFit.lines.length * aFit.fs * 1.08 : 0;
    const sH = sFit ? sFit.lines.length * Math.round(sFit.fs * 1.15) : 0;
    const rowH = Math.max(54, aH + (aFit && sFit ? 6 : 0) + sH);
    const metaH = hasMeta ? 18 + rowH + 20 : Q_PAD;
    const textW = Math.max(aFit ? qTextW(aFit.lines[0], aFit.fs, 2) : 0, sFit ? labelW + qTextW(sFit.lines[0], sFit.fs, 1) : 0);
    return { quoteFit, qLH, quoteH, lead, textMax, aFit, sFit, rowH, metaH, textW, labelW };
  };

  let cardW = W0;
  let L = layoutText(cardW - Q_PAD * 2);
  let FW = 0;
  let FH = 0;
  let tallCrop = false;
  if (hasFrame) {
    FW = cardW - Q_PAD * 2;
    FH = FW / frameAspect;
    const FHmax = Math.max(180, Hcap - Q_PAD - L.quoteH - L.metaH);
    if (FH > FHmax) {
      // 竖长截图:先把相框收窄保住比例(卡最窄 360),还太高就裁掉下面
      FH = FHmax;
      FW = Math.max(360 - Q_PAD * 2, Math.min(FW, FH * frameAspect));
      tallCrop = FW / FH > frameAspect + 0.01;
      cardW = FW + Q_PAD * 2;
      L = layoutText(FW);
    }
    if (FH < 160) FH = 160; // 横宽长条:最矮 160,左右裁
    FW = Math.round(FW);
    FH = Math.round(FH);
  } else if (intro) {
    cardW = Math.min(W0, Math.ceil(Q_PAD * 2 + 12 + L.lead + 14 + L.textW + 8));
  }
  // 锁住版式时拖到边上不重排,整张卡等比缩小,远端离画面边留 48
  const fitX = lockFit(reflow, qWidthWithin(vertical ? 1080 : 1920, position, cardScale, ox, 48), qWidthWithin(vertical ? 1080 : 1920, position, cardScale, 0, 48), cardW);
  // ══ 时间:照搬 renderAt ══
  const settleEnd = Number.isFinite(dur) ? Math.max(0.76, dur - Q_OUT) * spd : 3.0; // Ts 时间轴上的刻度
  const kbEnd = Number.isFinite(dur) ? Math.max(1.21, dur) * spd : 3.3;
  // 退场在 end 前 0.04s 收完,卸载前最后一帧已经看不见,不闪
  const exitK = Number.isFinite(dur) ? qEaseIn(qProg(T, dur - 0.04 - Q_OUT / spd, dur - 0.04)) : 0;

  // —— 进场:整卡从下方弹起,带转角落定 ——
  const sp = qSpring(qProg(Ts, 0, 0.75), 0.42, 1.25);
  const settle = qProg(Ts, 0.75, settleEnd); // 停留期
  // 停留期的「呼吸」:极轻的漂浮
  const floatY = Math.sin(Ts * 1.9) * 3 * settle;
  const floatR = Math.sin(Ts * 1.3 + 0.6) * 0.35 * settle;
  const y = qLerp(110, 0, sp) + floatY - exitK * 26;
  const x = -exitK * 40;
  const rot = qLerp(-7, -1.6, sp) + floatR + exitK * -2.5;
  const sc = qLerp(0.86, 1, sp) * qLerp(1, 0.94, exitK);
  const op = qEaseOut(qProg(Ts, 0, 0.22)) * (1 - exitK);
  const blur = exitK * 6;

  // —— 衬纸:比主卡晚一点,转向另一边,形成错位层次 ——
  const pU = qSpring(qProg(Ts, 0.08, 0.9), 0.5, 1.1);
  const uRot = qLerp(0, 5.2, pU) + Math.sin(Ts * 1.3 + 2.1) * 0.4 * settle;
  const uX = qLerp(0, 14, pU);
  const uY = qLerp(0, 10, pU);
  const uOp = qProg(Ts, 0.05, 0.3);

  // —— 截图:从下往上揭开 + 缓慢推近(Ken Burns) ——
  const pR = qEaseInOut(qProg(Ts, 0.12, 0.72));
  const kbIn = qEaseOut(qProg(Ts, 0.12, 1.2));
  const kb = qLerp(1.16, 1.0, kbIn) + 0.035 * qEaseInOut(qProg(Ts, 1.2, kbEnd));
  const kbY = qLerp(-14, 0, kbIn);
  // 一道高光扫过截图,「拿出来」的那一下
  const pS = qEaseInOut(qProg(Ts, 0.85, 1.55));

  // —— 引号章:弹出 ——
  const pM = qSpring(qProg(Ts, 0.35, 0.95), 0.38, 1.4);
  const mOp = qProg(Ts, 0.35, 0.45);

  // —— 出处信息:色条长出(或头像弹出),文字逐字上浮 ——
  const pB = qEaseOut(qProg(Ts, 0.42, 0.78));
  const pAv = qSpring(qProg(Ts, 0.42, 0.9), 0.42, 1.25);
  const kB = qEaseOut(qProg(Ts, 0.66, 0.96));
  const kT = qEaseOut(qProg(Ts, 0.9, 1.2));
  // 字多时把逐字间隔压短,最后一个字也在 ~1.2s 前后到位
  const aCount = L.aFit ? L.aFit.lines.join("").length : 0;
  const sCount = L.sFit ? L.sFit.lines.join("").length : 0;
  const aStep = Math.min(0.05, 0.6 / Math.max(1, aCount));
  const sStep = Math.min(0.03, 0.5 / Math.max(1, sCount));

  // —— 引语(参考作品没有,用截图同一个手法补):逐行从下往上揭开 + 轻推近 ——
  const q0 = hasFrame ? 0.4 : 0.12;
  const qStep = 0.08;

  const charSpans = (lines: string[], step: number, t0: number, dy: number, dur0: number) => {
    let n = 0;
    return lines.map((line, li) => (
      <div key={li} style={{ whiteSpace: "pre" }}>
        {Array.from(line).map((ch, ci) => {
          const i = n++;
          const k = qEaseOut(qProg(Ts, t0 + i * step, t0 + dur0 + i * step));
          return (
            <i
              key={ci}
              style={{
                display: "inline-block",
                fontStyle: "normal",
                opacity: +k.toFixed(3),
                transform: `translateY(${qLerp(dy, 0, k).toFixed(2)}px)`,
              }}
            >
              {ch}
            </i>
          );
        })}
      </div>
    ));
  };

  const mediaStyle = {
    position: "absolute" as const,
    left: 0,
    top: 0,
    width: "100%",
    height: "100%",
    objectFit: "cover" as const,
    objectPosition: tallCrop ? "50% 0%" : "50% 50%",
    transformOrigin: "62% 40%",
    transform: `scale(${kb.toFixed(4)}) translateY(${kbY.toFixed(2)}px)`,
  };

  const lead = hasAvatar ? (
    <div
      data-fx-role="icon"
      style={{
        flex: "none", width: 54, height: 54, borderRadius: "50%", overflow: "hidden",
        background: "var(--hud-acc)", color: Q_INK, display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 26, fontWeight: 700, lineHeight: 1,
        transform: `scale(${pAv.toFixed(4)})`, opacity: +qProg(Ts, 0.42, 0.5).toFixed(3),
        boxShadow: "0 0 0 2px rgba(31,27,22,0.08)",
      }}
    >
      {imgIsAvatar ? (
        <img src={src} alt="" onError={imgRetry(src)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : (
        av
      )}
    </div>
  ) : (
    <div
      style={{
        flex: "none", width: 6, alignSelf: "stretch", minHeight: 54, borderRadius: 3,
        background: "var(--hud-acc)", transformOrigin: "50% 100%", transform: `scaleY(${pB.toFixed(4)})`,
      }}
    />
  );

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由下面照搬的缩小模糊淡出负责,不叠两层
      // 右锚点从右边缘缩放(纵向保持中心),拉大往左长不往右冒出画;居中挪位时交给 hud.css
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent] ?? ACCENT_VAR.orange, ...offsetVars(params), opacity: 1, transformOrigin: position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? "right center" : undefined }}
    >
      <div style={{ transformOrigin: position === "right" ? "100% 50%" : "0 50%", transform: fitX < 1 ? `scale(${fitX.toFixed(4)})` : undefined }}>
      <div
        data-fx-role="group"
        style={{
          position: "relative", width: cardW, fontFamily: QF,
          transformOrigin: "30% 100%",
          opacity: +op.toFixed(4),
          transform: `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${rot.toFixed(3)}deg) scale(${sc.toFixed(4)})`,
          filter: blur > 0.01 ? `blur(${blur.toFixed(2)}px)` : "none",
        }}
      >
        {/* 底下那张错位的「衬纸」,制造层次 */}
        <div
          style={{
            position: "absolute", left: 0, top: 0, width: "100%", height: "100%", borderRadius: 22,
            background: "var(--hud-acc)", opacity: +uOp.toFixed(3),
            transform: `translate(${uX.toFixed(2)}px,${uY.toFixed(2)}px) rotate(${uRot.toFixed(3)}deg)`,
          }}
        />
        <div
          style={{
            position: "relative", width: cardW, boxSizing: "border-box", background: Q_PAPER, borderRadius: 22,
            padding: `${Q_PAD}px ${Q_PAD}px 0`,
            boxShadow:
              "0 2px 0 rgba(255,255,255,.6) inset, 0 30px 60px -18px rgba(20,16,10,.55), 0 10px 22px -10px rgba(20,16,10,.35)",
          }}
        >
          {hasFrame && (
            <div
              data-fx-role="frame"
              style={{
                position: "relative", width: FW, height: FH, margin: "0 auto", borderRadius: 12, overflow: "hidden",
                background: "#1d2a30",
                clipPath: `inset(${((1 - pR) * 100).toFixed(2)}% 0 0 0 round 12px)`,
                visibility: pR > 0.002 ? "visible" : "hidden",
              }}
            >
              {mediaSrc ? (
                isVid ? (
                  <FxVideo src={mediaSrc} tStart={extra.__start} loop style={mediaStyle} />
                ) : (
                  <img
                    ref={imgRef}
                    src={mediaSrc}
                    alt=""
                    onLoad={(e) => readAspect(e.currentTarget)}
                    onError={imgRetry(mediaSrc)}
                    style={mediaStyle}
                  />
                )
              ) : (
                <div
                  style={{
                    ...mediaStyle, display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: Math.round(FH * 0.32), color: "rgba(255,255,255,0.6)",
                  }}
                >
                  {media === "video" ? "▶" : "🖼"}
                </div>
              )}
              <div
                style={{
                  position: "absolute", top: "-20%", left: `${qLerp(-50, 130, pS).toFixed(2)}%`, width: "38%", height: "140%",
                  background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.28), rgba(255,255,255,0))",
                  transform: "skewX(-18deg)", mixBlendMode: "screen", pointerEvents: "none",
                  opacity: pS > 0 && pS < 1 ? 1 : 0,
                }}
              />
            </div>
          )}
          {L.quoteFit && (
            <div
              data-fx-role="excerpt"
              style={{
                padding: `${hasFrame ? 16 : 44}px 6px 2px`, color: Q_INK, fontSize: L.quoteFit.fs,
                lineHeight: `${L.qLH}px`, fontWeight: 600, letterSpacing: 0,
                transformOrigin: "0% 0%",
                transform: hasFrame ? undefined : `scale(${qLerp(1.04, 1, kbIn).toFixed(4)})`,
              }}
            >
              {L.quoteFit.lines.map((line, i) => {
                const k = qEaseInOut(qProg(Ts, q0 + i * qStep, q0 + 0.5 + i * qStep));
                return (
                  <div
                    key={i}
                    style={{
                      whiteSpace: "pre",
                      clipPath: `inset(${((1 - k) * 100).toFixed(2)}% -4% -12% -4%)`,
                      transform: `translateY(${qLerp(12, 0, qEaseOut(k)).toFixed(2)}px)`,
                      visibility: k > 0.002 ? "visible" : "hidden",
                    }}
                  >
                    {line}
                  </div>
                );
              })}
            </div>
          )}
          {hasMeta ? (
            <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 14, padding: "18px 6px 20px", overflow: "hidden" }}>
              {lead}
              {(L.aFit || L.sFit) && (
                <div style={{ display: "flex", flexDirection: "column", gap: L.aFit && L.sFit ? 6 : 0, minWidth: 0, maxWidth: L.textMax }}>
                  {L.aFit && (
                    <div
                      data-fx-role="label"
                      style={{ fontSize: L.aFit.fs, fontWeight: 700, color: Q_INK, letterSpacing: 2, lineHeight: 1.08 }}
                    >
                      {charSpans(L.aFit.lines, aStep, 0.5, 22, 0.35)}
                    </div>
                  )}
                  {L.sFit && (
                    <div
                      data-fx-role="label"
                      style={{ display: "flex", fontSize: L.sFit.fs, fontWeight: 500, color: "#6B6257", letterSpacing: 1, lineHeight: 1.15 }}
                    >
                      {srcLabel && (
                        <b
                          style={{
                            flex: "none", fontSize: 22, color: "var(--hud-acc)", fontWeight: 600, marginRight: 8,
                            filter: "brightness(0.78)", opacity: +kB.toFixed(3), whiteSpace: "nowrap",
                          }}
                        >
                          {srcLabel}
                        </b>
                      )}
                      <div>{charSpans(L.sFit.lines, sStep, 0.7, 14, 0.3)}</div>
                    </div>
                  )}
                </div>
              )}
              {!intro && tagText && (
                <div
                  style={{
                    marginLeft: "auto", alignSelf: "flex-start", marginTop: 4, flex: "none",
                    font: `600 15px/1 ${QF}`, letterSpacing: 3, color: "#8C8276",
                    border: "1.5px solid #D9D0C2", borderRadius: 999, padding: "7px 12px 7px 14px", whiteSpace: "nowrap",
                    opacity: +kT.toFixed(3), transform: `translateX(${qLerp(16, 0, kT).toFixed(2)}px)`,
                  }}
                >
                  {tagText}
                </div>
              )}
            </div>
          ) : (
            <div style={{ height: Q_PAD }} />
          )}
        </div>
        {/* 左上角引号章(人物介绍没有引用,不放) */}
        {!intro && (
          <div
            style={{
              position: "absolute", left: -26, top: -30, width: 72, height: 72, borderRadius: "50%",
              background: Q_INK, color: "var(--hud-acc)", font: '700 64px/1 Georgia, "Times New Roman", serif',
              textAlign: "center", boxShadow: "0 10px 20px -8px rgba(0,0,0,.5)",
              opacity: +mOp.toFixed(3), transform: `scale(${pM.toFixed(4)}) rotate(${qLerp(-40, 0, pM).toFixed(2)}deg)`,
            }}
          >
            <span style={{ display: "block", transform: "translateY(14px)" }}>&ldquo;</span>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}

function QuoteCite({ params, playToken }: EffectProps<QuoteCiteParams>) {
  const { theme, position, media, quote, avatar, img1, author, source, accent } = params;
  void theme;
  const entered = useEnter(playToken);
  // 醒目 · 垫底板:整张换成「相纸引用卡」,动法逐拍照搬隔离 Opus 的一次性作品(见 QuoteCitePlate)。
  // 只在开了垫底板时走这里,关着时下面的原版 DOM 一点不变
  if (useEmph() === "plate") return <QuoteCitePlate params={params} playToken={playToken} />;
  // 没有引用内容 = 人物介绍模式:只剩头像 + 名字 + 身份,整体放大一档
  const intro = !quote?.trim();

  return (
    <div
      className={`hud qc hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div data-fx-role="group" className={`qc-card hud-glass ${intro ? "qc-card--intro" : ""}`}>
        {media !== "none" && (
          <div data-fx-role="frame" className="qc-media">{media === "video" ? "▶" : "🖼"}</div>
        )}
        {!intro && (
          <>
            <div className="qc-mark">&ldquo;</div>
            <div data-fx-role="excerpt" className="qc-text">{quote}</div>
          </>
        )}
        <div className="qc-foot">
          {img1 ? (
            <img
              className="qc-avatar qc-avatar--img"
              src={img1}
              alt=""
              /* 刚上传完的文件偶发第一次请求落空:自动重试(与 proof-shot 一致) */
              onError={(e) => {
                const im = e.currentTarget;
                const n = Number(im.dataset.retry || 0);
                if (n < 3) {
                  im.dataset.retry = String(n + 1);
                  setTimeout(() => {
                    im.src = `${img1}${img1.includes("?") ? "&" : "?"}r=${n + 1}`;
                  }, 400);
                }
              }}
            />
          ) : (
            <div data-fx-role="icon" className="qc-avatar">{avatar}</div>
          )}
          <div className="qc-who">
            <span data-fx-role="label" className="qc-author" data-small-text="author">{author}</span>
            {source && <span data-fx-role="label" className="qc-source" data-small-text="source">{source}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

export const quoteCiteDef: EffectDef<QuoteCiteParams> = {
  id: "quote-cite",
  vTier: "half",
  name: "QuoteCite",
  description: "引用卡 · 引用他人话/图/视频 + 来源",
  tags: ["玻璃虚化"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "right",
    media: "none",
    quote: "引用谁的话,原文放这里。",
    avatar: "名",
    img1: "",
    author: "被引用的人",
    source: "身份头衔 · 内容出处",
    accent: "blue",
    tag: "引用",
    sourceLabel: "出处",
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
        { label: "右侧", value: "right" },
        { label: "左侧", value: "left" },
      ],
    },
    {
      key: "media",
      label: "配图/视频",
      type: "select",
      options: [
        { label: "只引用话", value: "none" },
        { label: "带图片占位", value: "image" },
        { label: "带视频占位", value: "video" },
      ],
    },
    { key: "quote", label: "引用的话(空 = 纯人物介绍)", type: "text" },
    { key: "img1", label: "头像图片(Twitter 头像等)", type: "text" },
    { key: "avatar", label: "头像占位(没传图时用,字/emoji)", type: "text" },
    { key: "author", label: "作者", type: "text" },
    { key: "source", label: "来源/头衔", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    { key: "tag", label: "右上角小签(精修版,空=不显示)", type: "text" },
    { key: "sourceLabel", label: "来源前的小字(精修版,空=不显示)", type: "text" },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: QuoteCite,
};

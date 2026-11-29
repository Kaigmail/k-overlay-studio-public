import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { MediaImg } from "./MediaImg";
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
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface CoverStackParams {
  theme: "dark" | "light";
  position: "left" | "right";
  /** 封面画幅:wide 横版缩略 / tall 竖版完整(3:4 封面用) */
  shape?: "wide" | "tall";
  img1: string;
  cap1: string;
  img2: string;
  cap2: string;
  stepMs: number;
  accent: string;
  /** 精修版:封面左下角播放键(视频封面开,文章/截图关) */
  playBtn?: boolean;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

const IS_EXPORT =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("export") === "1";

/**
 * 封面叠放卡:提到"前几期视频/某篇文章"时,封面缩略图从侧边滑入竖着叠放,
 * 人保持全屏。图片用右栏「选择图片」上传(存 public/demo/)。
 */
function CoverStackClassic({ params, playToken }: EffectProps<CoverStackParams>) {
  const { position, img1, cap1, img2, cap2, stepMs, accent } = params;
  const tall = params.shape === "tall";
  const entered = useEnter(playToken);
  const items = [
    { src: img1, cap: cap1 },
    { src: img2, cap: cap2 },
  ].filter((it) => it.src || it.cap);

  return (
    <div
      className={`hud cvs ${tall ? "cvs--tall" : ""} hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="cvs-col">
        {items.length === 0 && !IS_EXPORT && (
          <div data-fx-role="group" className="cvs-item">
            <div data-fx-role="frame" className="cvs-thumb cvs-thumb-empty">右栏「📁 选择图片」放封面</div>
          </div>
        )}
        {items.map((it, i) => (
          <div
            data-fx-role="group" className="cvs-item"
            key={i}
            style={{ transitionDelay: `${i * stepMs}ms` }}
          >
            <div data-fx-role="frame" className="cvs-thumb">
              {it.src ? (
                <MediaImg src={it.src} tStart={(params as any).__start} />
              ) : (
                <div className="cvs-thumb-empty">🖼</div>
              )}
            </div>
            {it.cap && (
              <div data-fx-role="label" className="cvs-cap">
                <span className="cvs-cap-bar" />
                {it.cap}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ================= 精修版(隔离 Opus 原作「往期封面」逐拍移植) ================= */

const CS_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const csClamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
/** 先比端点:没有结束时间时退场时刻是 Infinity,直接相除会得 NaN */
const csProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
/** 欠阻尼弹簧:0→1,轻微过冲后稳定(原样照搬) */
function csSpring(p: number, zeta: number, w: number) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  const wd = w * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w * p) * (Math.cos(wd * p) + ((zeta * w) / wd) * Math.sin(wd * p));
}
const csOut = (p: number) => 1 - Math.pow(1 - p, 3);
const csIn = (p: number) => p * p * p;
function csTextW(str: string, fs: number, ls = 0) {
  let w = 0;
  for (const c of Array.from(str)) {
    const code = c.codePointAt(0) ?? 0;
    const em = code > 0x2e80 ? 1 : /[A-Z]/.test(c) ? 0.68 : /[a-z0-9]/.test(c) ? 0.57 : c === " " ? 0.3 : 0.45;
    w += em * fs + ls;
  }
  return w;
}
const CS_OUT = 0.4; // 最后 0.4 秒收走
const CS_GHOST_ROT = 10; // 最外层旧封面展开角度
const CS_LABEL_GAP = 28; // 封面底 → 标注
const CS_GROUP_GAP = 48; // 两组之间(留出身后旧封面翘起的角)
const CS_LCHROME = 16 + 6 + 14 + 22; // 标注左内边距 + 色条 + 间距 + 右内边距

/** 无文字的封面骨架(没放图时的占位):渐变底 + 色签 + 标题条 + 人像剪影 */
function CoverSkeleton({ cw, ch, acc }: { cw: number; ch: number; acc: string }) {
  const ph = Math.min(260, ch * 0.58);
  const pw = (ph * 200) / 260;
  const bars = Math.min(236, cw - pw - 40);
  return (
    <>
      <div
        style={{
          position: "absolute", inset: 0,
          background: `radial-gradient(120% 80% at 80% 10%, ${acc} 0%, transparent 55%), radial-gradient(90% 70% at 10% 100%, #3B4CCA 0%, rgba(59,76,202,0) 60%), linear-gradient(170deg, #1d2030 0%, #0d0f15 100%)`,
        }}
      />
      <div style={{ position: "absolute", left: 26, top: 28, width: 64, height: 20, borderRadius: 10, background: acc }} />
      <div style={{ position: "absolute", left: 26, top: 66, width: bars, height: 22, borderRadius: 6, background: "rgba(255,255,255,.92)" }} />
      <div style={{ position: "absolute", left: 26, top: 98, width: bars * 0.72, height: 22, borderRadius: 6, background: "rgba(255,255,255,.92)" }} />
      <div style={{ position: "absolute", left: 26, top: 134, width: bars * 0.51, height: 14, borderRadius: 6, background: "rgba(255,255,255,.55)" }} />
      <svg style={{ position: "absolute", right: 18, bottom: -6, width: pw, height: ph }} viewBox="0 0 200 260">
        <defs>
          <linearGradient id="cs-pg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F3E6DA" stopOpacity=".95" />
            <stop offset="1" stopColor="#E9D3C2" stopOpacity=".85" />
          </linearGradient>
        </defs>
        <path d="M100 18c-40 0-62 30-62 70 0 22 6 46 4 70 22 6 94 6 116 0-2-24 4-48 4-70 0-40-22-70-62-70z" fill="#1a1414" opacity=".9" />
        <ellipse cx="100" cy="92" rx="38" ry="46" fill="url(#cs-pg)" />
        <path d="M14 260c4-56 40-86 86-86s82 30 86 86z" fill="url(#cs-pg)" />
      </svg>
    </>
  );
}

function CoverStackPlate({ params, playToken }: EffectProps<CoverStackParams>) {
  // 新动效·无底板:去掉标注的深色底板和它的投影,字加投影托住;封面、身后旧封面、色条都是内容,保留
  const bare = usePlateBare();
  const { position, img1, cap1, img2, cap2, stepMs, accent } = params;
  const tp = params as CoverStackParams & { __start?: number; __end?: number; scale?: number; __scale?: number; vTier?: string };
  const tRaw = useCardElapsed(params as any, playToken);
  const spd = usePlateSpeed(); // 动画速度:每张的起点(stepMs)和起止秒数不动,弹入/展开/退场各动作按它加快
  const ratio: string = useStageRatio();
  const vertical = ratio === "v";
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(tRaw, D));
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.orange;
  const light = params.theme === "light";
  const play = params.playBtn !== false;
  const isRight = position === "right";
  const sg = isRight ? -1 : 1; // 右侧落位:从右边滑入,身后旧封面往画面里展开

  const filled = [
    { src: img1, cap: cap1 },
    { src: img2, cap: cap2 },
  ].filter((it) => it.src || it.cap);
  const items = filled.length ? filled : [{ src: "", cap: "" }]; // 什么都没填:画一张无字骨架占位

  // ── 尺寸:横版不越过人脸线(按默认大小、默认位置算),拉大/拖开只防出画 ──
  const s = Math.max(0.2, (Number(tp.scale) || 1) * (Number(tp.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const within = (sc: number, o: number, limit: number) => (isRight ? SW - 120 + o - limit : SW - limit - 120 - o) / sc;
  // 锁住版式(默认):封面大小和标注断行按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽/多高重新排
  const reflow = !!params.reflowOnDrag;
  const limAt = (x: number) => Math.min(within(vertical ? s : 1, 0, vertical ? 48 : SW - 700), within(s, x, 48));
  const maxW = Math.max(240, reflow ? limAt(ox) : limAt(0));
  const tall = params.shape === "tall";
  const CW0 = tall ? 336 : 470;
  const CH0 = tall ? 448 : 264;
  // 身后旧封面绕底边中点转开 10°、再平移 26px:往外多占的宽 / 往上翘起的高
  const rad = (CS_GHOST_ROT * Math.PI) / 180;
  const spillX = (CW0 / 2) * Math.cos(rad) + CH0 * Math.sin(rad) + 26 - CW0 / 2;
  const spillY = (CW0 / 2) * Math.sin(rad) + CH0 * Math.cos(rad) + 14 - CH0;

  // 标注:一行放不下先换行(最多两行),两行还放不下再缩字号(不小于 18)
  const labels = items.map((it) => {
    const cap = (it.cap ?? "").trim();
    if (!cap) return null;
    const m = cap.match(/^(.+?)\s*[·•|｜]\s*(.+)$/);
    const a = m ? m[1] : cap;
    const b = m ? m[2] : "";
    const room = maxW - CS_LCHROME;
    let fs = 28;
    const w0 = csTextW(a + (b ? " · " + b : ""), fs, 1) + (b ? 20 : 0);
    if (w0 > room * 1.9) fs = Math.max(18, (fs * room * 1.9) / w0);
    const tw = csTextW(a + (b ? " · " + b : ""), fs, 1) + (b ? 20 : 0);
    const lines = tw > room ? 2 : 1;
    const textW = Math.ceil(lines > 1 ? room : Math.min(room, tw)) + 2;
    const h = lines > 1 ? Math.round(fs * 1.3 * 2 + 20) : 52;
    return { a, b, fs, lines, textW, w: textW + CS_LCHROME, h };
  });

  // 封面缩放 k:宽不越线(连身后翘出的部分),高不出画
  const vHalf = vertical && (tp.vTier ?? "still") === "half";
  const hAt = (y: number) => Math.min(vertical ? (SH - 96 - 48 - y) / s : (2 * (SH / 2 - 48 - Math.abs(y))) / s, vHalf ? 900 - 96 : Infinity);
  const Hmax = reflow ? hAt(oy) : hAt(0);
  const fixedH =
    labels.reduce((acc0, l) => acc0 + (l ? CS_LABEL_GAP + l.h : 0), 0) + (items.length - 1) * CS_GROUP_GAP;
  const k = Math.max(
    0.35,
    Math.min(1, maxW / (CW0 + spillX), (Hmax - fixedH) / (items.length * CH0 + spillY)),
  );
  const cw = CW0 * k;
  const ch = CH0 * k;
  const groups = items.map((_, i) => (labels[i] ? ch + CS_LABEL_GAP + labels[i]!.h : ch));
  const boxW = Math.ceil(Math.max(cw + spillX * k, ...labels.map((l) => (l ? l.w : 0))));
  const boxH = Math.ceil(spillY * k + groups.reduce((a, b) => a + b, 0) + (items.length - 1) * CS_GROUP_GAP);
  const fitX = Math.min(lockFit(reflow, limAt(ox), limAt(0), boxW), lockFit(reflow, hAt(oy), hAt(0), boxH));

  // ── 退场(整组共用):后面两张先收拢,整组加速滑回去并淡出 ──
  const OUT = CS_OUT / spd;
  const o = csProg(t, D - OUT, D);
  const oe = csIn(o);
  const fold = 1 - csOut(csProg(t, D - OUT, D - 0.15 / spd));
  const fadeOut = 1 - csIn(csProg(t, D - 0.25 / spd, D));

  let top = spillY * k;
  const nodes = items.map((it, i) => {
    const ti = (t - (i * (stepMs ?? 280)) / 1000) * spd; // 第二张按「每张间隔」晚进;乘 spd 后动作内部按 1 倍速写
    const gy = top;
    top += groups[i] + CS_GROUP_GAP;
    const lab = labels[i];
    // 主卡:从侧边带一点旋转弹入,停住后轻呼吸
    const sp = csSpring(csProg(ti, 0, 0.85), 0.55, 14);
    const x = sg * (-560 * (1 - sp) - 620 * oe);
    const rot = sg * (-9 * (1 - sp) - 4 * oe);
    const floatY = Math.sin(ti * 2.1) * 3 * (1 - o);
    const opa = csProg(ti, 0, 0.18) * fadeOut;
    // 身后两张旧封面:延迟展开成一叠,退场先收拢
    const f1 = csSpring(csProg(ti, 0.22, 1.1), 0.6, 12) * fold;
    const f2 = csSpring(csProg(ti, 0.32, 1.2), 0.6, 12) * fold;
    // 光泽扫过一次;播放键弹出 + 一圈波纹
    const shp = csOut(csProg(ti, 0.7, 1.45));
    const ps = csSpring(csProg(ti, 0.55, 1.2), 0.5, 13);
    const rp = csProg(ti, 1.0, 1.9);
    // 标注:底板展开 → 色条立起 → 文字上浮
    const lp = csOut(csProg(ti, 0.45, 0.95));
    const mp = csSpring(csProg(ti, 0.55, 1.05), 0.45, 15);
    const tpz = csOut(csProg(ti, 0.68, 1.1));
    const coverLeft = isRight ? boxW - cw : 0;
    const card = (extra: CSSProperties): CSSProperties => ({
      position: "absolute", left: 0, top: 0, width: CW0, height: CH0, borderRadius: 18, transformOrigin: "50% 100%", ...extra,
    });
    return (
      <div key={i} data-fx-role="group" style={{ position: "absolute", left: 0, top: gy, width: boxW, height: groups[i], opacity: opa }}>
        <div style={{ position: "absolute", left: coverLeft, top: 0, width: CW0, height: CH0, transform: `scale(${k.toFixed(4)})`, transformOrigin: "0 0" }}>
          <div
            style={card({
              background: "linear-gradient(160deg, #4a3a30, #2a2320)", border: "1px solid rgba(255,255,255,.12)", boxShadow: "0 18px 40px rgba(0,0,0,.28)",
              opacity: 0.7 * f2,
              transform: `translate(${(x + sg * 26 * f2).toFixed(2)}px,${(floatY * 0.3 - 14 * f2).toFixed(2)}px) rotate(${(rot + sg * 10 * f2).toFixed(3)}deg)`,
            })}
          />
          <div
            style={card({
              background: "linear-gradient(160deg, #3a3f4a, #23262d)", border: "1px solid rgba(255,255,255,.12)", boxShadow: "0 18px 40px rgba(0,0,0,.28)",
              opacity: 0.9 * f1,
              transform: `translate(${(x + sg * 14 * f1).toFixed(2)}px,${(floatY * 0.6 - 8 * f1).toFixed(2)}px) rotate(${(rot + sg * 5 * f1).toFixed(3)}deg)`,
            })}
          />
          <div
            data-fx-role="frame"
            style={card({
              overflow: "hidden", background: "#101217",
              boxShadow: "0 30px 60px rgba(0,0,0,.42), 0 0 0 1px rgba(255,255,255,.16) inset",
              transform: `translate(${x.toFixed(2)}px,${floatY.toFixed(2)}px) rotate(${rot.toFixed(3)}deg)`,
            })}
          >
            {it.src ? (
              <div className="cvs-thumb" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: "none", borderRadius: 0, background: "none", boxShadow: "none" }}>
                <MediaImg src={it.src} tStart={tp.__start} />
              </div>
            ) : (
              <CoverSkeleton cw={CW0} ch={CH0} acc={acc} />
            )}
            <div
              style={{
                position: "absolute", top: "-20%", left: -160 + (CW0 + 304) * shp, width: 120, height: "140%", transform: "rotate(18deg)",
                background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.28), rgba(255,255,255,0))",
                opacity: shp > 0 && shp < 1 ? 1 : 0,
              }}
            />
            {play && (
              <>
                <div
                  style={{
                    position: "absolute", left: 24, bottom: 24, width: 64, height: 64, borderRadius: "50%", border: "2px solid rgba(255,255,255,.8)",
                    transform: `scale(${(1 + 0.9 * csOut(rp)).toFixed(4)})`, opacity: rp > 0 ? (1 - rp) * 0.9 : 0,
                  }}
                />
                <div
                  style={{
                    position: "absolute", left: 24, bottom: 24, width: 64, height: 64, borderRadius: "50%",
                    background: "rgba(255,255,255,.18)", border: "1.5px solid rgba(255,255,255,.7)", backdropFilter: "blur(6px)",
                    transform: `scale(${ps.toFixed(4)})`, opacity: csClamp(ps),
                  }}
                >
                  <svg width="22" height="26" viewBox="0 0 26 30" style={{ position: "absolute", left: 23, top: 18 }}>
                    <path d="M2 2l22 13L2 28z" fill="#fff" />
                  </svg>
                </div>
              </>
            )}
          </div>
        </div>
        {lab && (
          <div
            data-fx-role="label"
            style={{
              position: "absolute", top: ch + CS_LABEL_GAP, ...(isRight ? { right: 0 } : { left: 0 }),
              width: 52 + (lab.w - 52) * lp, height: lab.h, borderRadius: 12, overflow: "hidden",
              ...(bare ? {} : { background: light ? "rgba(250,250,252,.9)" : "rgba(16,18,24,.82)", boxShadow: "0 10px 24px rgba(0,0,0,.25)" }),
              opacity: csProg(ti, 0.45, 0.6),
              transform: `translate(${(x * 0.6).toFixed(2)}px,${(floatY * 0.5).toFixed(2)}px)`,
            }}
          >
            <div style={{ position: "absolute", left: 16, top: 0, height: lab.h, display: "flex", alignItems: "center", width: lab.w - 16, filter: bare ? BARE_SHADOW : undefined }}>
              <div style={{ flex: "none", width: 6, height: lab.lines > 1 ? lab.h - 26 : 26, borderRadius: 3, background: acc, marginRight: 14, transform: `scaleY(${mp.toFixed(4)})` }} />
              <div
                style={{
                  width: lab.textW, fontSize: lab.fs, fontWeight: 600, lineHeight: 1.3, letterSpacing: 1,
                  color: light && !bare ? "#14161B" : "#fff", whiteSpace: lab.lines > 1 ? "normal" : "nowrap", lineBreak: "strict", overflowWrap: "normal",
                  transform: `translateY(${(18 * (1 - tpz)).toFixed(2)}px)`, opacity: tpz,
                }}
              >
                {lab.a}
                {lab.b && (
                  <>
                    <span style={{ color: acc, margin: "0 10px" }}>·</span>
                    <span style={{ fontWeight: 700, letterSpacing: 0.5 }}>{lab.b}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  });

  return (
    <div
      className={`hud cvs hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出,退场由照搬的收走动作负责;右侧锚点从右边缘缩放,拉大往左长
      style={{
        ["--hud-acc" as string]: acc,
        ...offsetVars(params),
        opacity: 1,
        transformOrigin: isRight ? "right center" : undefined,
      }}
    >
      <div style={{ position: "relative", width: boxW, height: boxH, fontFamily: CS_FONT, zoom: fitX < 1 ? fitX : undefined }}>{nodes}</div>
    </div>
  );
}

function CoverStack(props: EffectProps<CoverStackParams>) {
  return useEmph() === "plate" ? <CoverStackPlate {...props} /> : <CoverStackClassic {...props} />;
}

export const coverStackDef: EffectDef<CoverStackParams> = {
  id: "cover-stack",
  name: "CoverStack",
  description: "封面叠放 · 引用往期/文章,缩略图侧滑入",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    shape: "wide",
    img1: "",
    cap1: "往期视频 · 标注放这里",
    img2: "",
    cap2: "",
    stepMs: 280,
    accent: "blue",
    playBtn: true,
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
    {
      key: "shape",
      label: "封面画幅",
      type: "select",
      options: [
        { label: "横版缩略", value: "wide" },
        { label: "竖版完整(3:4)", value: "tall" },
      ],
    },
    { key: "img1", label: "封面图 1", type: "text" },
    { key: "cap1", label: "标注 1", type: "text" },
    { key: "img2", label: "封面图 2(可空)", type: "text" },
    { key: "cap2", label: "标注 2(可空)", type: "text" },
    { key: "stepMs", label: "每张间隔", type: "range", min: 100, max: 3000, step: 20, unit: "ms" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    { key: "playBtn", label: "封面播放键(精修版)", type: "toggle" },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: CoverStack,
};

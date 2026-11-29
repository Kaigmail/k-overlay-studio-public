import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { imgRetry } from "./imgRetry";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface ShotPopParams {
  theme: "dark" | "light";
  position: "left" | "right" | "center";
  /** 截图 / 录屏路径 */
  img1: string;
  /** 宽度(px) */
  w: number;
  /** 画幅(和素材对齐) */
  aspect: "16/9" | "16/10" | "3/2" | "4/3" | "1/1" | "9/16";
  /** 画面怎么塞进框 */
  fit: "contain" | "cover";
  /** 由小到大弹出的秒(卡点:说到它那一刻) */
  inAt: number;
  /** 由大到小收回的秒(卡点:下一句开口那一刻;0 = 不收,留到卡片结束) */
  outAt: number;
  /** 3D 倾斜 */
  tilt: number;
  /** 底部来源小注(可空) */
  caption: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** 回弹缓出:弹出时略微过冲一点点,像"啵"地一下 */
function easeOutBack(p: number) {
  const c = 1.70158;
  const q = p - 1;
  return 1 + (c + 1) * q * q * q + c * q * q;
}
/** 缓入:收回时先慢后快,像被吸走 */
const easeInCubic = (p: number) => p * p * p;

/**
 * 截图弹显:一张截图/录屏由小到大"啵"地弹出来停住,
 * 到指定卡点再由大到小收回去 —— 口播提到某个界面时把它亮一下就走,
 * 不占整段。进退场都由时间轴直算,导出和预览逐帧一致。
 */
function ShotPopClassic({ params, playToken }: EffectProps<ShotPopParams>) {
  const { position, img1, w, aspect, fit, inAt, outAt, tilt, caption, accent } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params, playToken);
  const src = img1?.trim();

  const eIn = easeOutBack(clamp01((elapsed - (inAt ?? 0)) / 0.5));
  const eOut = outAt && outAt > 0 ? easeInCubic(clamp01((elapsed - outAt) / 0.42)) : 0;
  const scale = (0.18 + 0.82 * eIn) * (1 - 0.82 * eOut);
  const opacity = clamp01(eIn) * (1 - eOut);

  const isVideo = /\.(mp4|webm|mov|m4v)$/i.test(src ?? "");

  return (
    <div
      className={`hud shp hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div
        data-fx-role="frame" className="shp-frame"
        style={{
          width: w,
          aspectRatio: aspect,
          opacity,
          transform: `scale(${scale}) perspective(1400px) rotateY(${-(tilt ?? 0)}deg)`,
        }}
      >
        {src ? (
          isVideo ? (
            <video src={src} muted playsInline autoPlay loop style={{ objectFit: fit }} />
          ) : (
            <img src={src} alt="" onError={imgRetry(src)} style={{ objectFit: fit }} />
          )
        ) : (
          <span className="shp-empty">传截图 / 录屏</span>
        )}
      </div>
      {caption && (
        <div data-fx-role="label" className="shp-cap" style={{ opacity }}>
          {caption}
        </div>
      )}
    </div>
  );
}

/* ================= 精修版(隔离 Opus 原作「截图弹显」逐拍移植) ================= */

const SP_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const spClamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
/** 先比端点:没有结束时间时收回时刻是 Infinity,直接相除会得 NaN */
const spProg = (t: number, s: number, d: number) => (t <= s ? 0 : t >= s + d ? 1 : (t - s) / d);
const spOut = (p: number) => 1 - Math.pow(1 - p, 3);
const spLerp = (a: number, b: number, p: number) => a + (b - a) * p;
/** 带一点过冲的弹簧:约 5% 过冲,0.5 秒内收敛(原样照搬) */
const spSpring = (p: number) => 1 - Math.exp(-6 * p) * Math.cos(2.2 * Math.PI * p);
function spTextW(str: string, fs: number, ls = 0) {
  let w = 0;
  for (const c of Array.from(str)) {
    const code = c.codePointAt(0) ?? 0;
    const em = code > 0x2e80 ? 1 : /[A-Z]/.test(c) ? 0.68 : /[a-z0-9]/.test(c) ? 0.57 : c === " " ? 0.3 : 0.45;
    w += em * fs + ls;
  }
  return w;
}
const SP_POP_D = 0.5;
const SP_OUT_D = 0.4;
const SP_CAP_GAP = 29; // 截图底 → 来源条(原作 282 − 253)
const SP_REF_W = 900; // 骨架按 900 宽排,再整体缩到实际宽
const SP_ASPECT: Record<string, number> = { "16/9": 16 / 9, "16/10": 1.6, "3/2": 1.5, "4/3": 4 / 3, "1/1": 1, "9/16": 9 / 16 };
const spMix = (c: string, pct: number) => `color-mix(in srgb, ${c} ${pct}%, transparent)`;

/** 没放截图时的网页骨架(不带任何字):顶栏三点+地址栏、导航、双行大标题、正文条、按钮、深色代码面板、四格卡。
 *  各块按原作时刻(相对弹出)依次长出;坐标是 900 宽下的,外层整体缩放 */
function ShotSkeleton({ h, acc, tp }: { h: number; acc: string; tp: number }) {
  const k = (dt: number) => spOut(spProg(tp, dt, 0.28));
  const grow = (dt: number, w: number, extra: CSSProperties): CSSProperties => {
    const e = k(dt);
    return { position: "absolute", borderRadius: 8, opacity: e, width: e * w, ...extra };
  };
  const rise = (dt: number, extra: CSSProperties): CSSProperties => {
    const e = k(dt);
    return { position: "absolute", opacity: e, transform: `translateY(${((1 - e) * 10).toFixed(2)}px)`, ...extra };
  };
  const pl = (top: number, width: number, bg: string) => (
    <div style={{ position: "absolute", left: 22, top, width, height: 8, borderRadius: 4, background: bg }} />
  );
  const navi = (left: number, width: number, bg = "#d9d3c8") => (
    <div style={{ position: "absolute", left, top: 7, width, height: 8, borderRadius: 4, background: bg }} />
  );
  return (
    <div style={{ position: "absolute", inset: 0, background: "#fbfaf7" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 46, background: "#efece6", borderBottom: "1px solid #e2ddd4" }}>
        {[["18", "#ff6159"], ["38", "#ffbd2e"], ["58", "#28c941"]].map(([l, c]) => (
          <div key={l} style={{ position: "absolute", top: 17, left: +l, width: 12, height: 12, borderRadius: "50%", background: c }} />
        ))}
        <div style={{ position: "absolute", left: 110, top: 11, width: 420, height: 24, borderRadius: 12, background: "#fff", border: "1px solid #e0dbd1" }}>
          <div style={{ position: "absolute", left: 14, top: 8, width: 160, height: 7, borderRadius: 4, background: "#d6d0c5" }} />
        </div>
      </div>
      <div style={rise(0.1, { left: 48, right: 48, top: 72, height: 22 })}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 22, height: 22, borderRadius: 6, background: acc }} />
        {navi(36, 70, "#1d1a17")}
        {navi(300, 56)}
        {navi(376, 56)}
        {navi(452, 56)}
        <div style={{ position: "absolute", right: 0, top: -3, width: 92, height: 28, borderRadius: 14, background: "#1d1a17" }} />
      </div>
      <div style={grow(0.18, 400, { left: 48, top: 140, height: 34, background: "#1d1a17" })} />
      <div style={grow(0.26, 300, { left: 48, top: 188, height: 34, background: acc })} />
      <div style={grow(0.34, 420, { left: 48, top: 246, height: 11, borderRadius: 6, background: "#ddd7cc" })} />
      <div style={grow(0.38, 380, { left: 48, top: 268, height: 11, borderRadius: 6, background: "#ddd7cc" })} />
      <div style={grow(0.42, 260, { left: 48, top: 290, height: 11, borderRadius: 6, background: "#ddd7cc" })} />
      <div style={rise(0.48, { left: 48, top: 330, width: 150, height: 42, borderRadius: 21, background: acc })} />
      <div style={rise(0.52, { left: 212, top: 330, width: 120, height: 42, borderRadius: 21, border: "2px solid #1d1a17", boxSizing: "border-box" })} />
      <div style={rise(0.28, { left: 520, top: 132, width: 332, height: 252, borderRadius: 14, background: "#1d1a17", overflow: "hidden" })}>
        {pl(24, 60, acc)}
        {pl(52, 220, "#4a443d")}
        {pl(72, 180, "#4a443d")}
        {pl(92, 240, "#4a443d")}
        {pl(124, 150, spMix(acc, 75))}
        {pl(144, 200, "#4a443d")}
        {pl(164, 120, "#4a443d")}
        {pl(196, 230, "#4a443d")}
        {pl(216, 170, "#4a443d")}
      </div>
      <div style={rise(0.56, { left: 48, top: Math.max(412, h - 94), width: 804, height: 70 })}>
        {[0, 206, 412, 618].map((l) => (
          <div key={l} style={{ position: "absolute", left: l, top: 0, width: 186, height: 70, borderRadius: 12, background: "#f0ece4", border: "1px solid #e6e0d5", boxSizing: "border-box" }}>
            <div style={{ position: "absolute", left: 16, top: 16, width: 26, height: 26, borderRadius: 8, background: spMix(acc, 32) }} />
            <div style={{ position: "absolute", left: 54, top: 22, width: 96, height: 8, borderRadius: 4, background: "#d6d0c5" }} />
            <div style={{ position: "absolute", left: 54, top: 38, width: 64, height: 7, borderRadius: 4, background: "#e3ddd2" }} />
          </div>
        ))}
      </div>
    </div>
  );
}

function ShotPopPlate({ params, playToken }: EffectProps<ShotPopParams>) {
  // 新动效·无底板:去掉来源条的深色半透明胶囊和它的投影,字加投影托住;截图卡、橙色描边/余波、SOURCE 色签都是内容,保留
  const bare = usePlateBare();
  const { position, img1, aspect, fit, inAt, outAt, tilt, caption, accent } = params;
  const tp = params as ShotPopParams & { __start?: number; __end?: number; scale?: number; __scale?: number; vTier?: string };
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:弹出(inAt)/收回(outAt)时刻不动,弹出、呼吸、收回这些动作本身加快
  const ratio: string = useStageRatio();
  const vertical = ratio === "v";
  const PD = SP_POP_D / spd;
  const OD = SP_OUT_D / spd;
  const D = typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(tRaw, D));
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.orange;
  const light = params.theme === "light";
  const isRight = position === "right";
  const sg = isRight ? -1 : 1; // 右侧落位:倾斜和吸走方向镜像
  const src = img1?.trim();
  const isVideo = /\.(mp4|webm|mov|m4v)$/i.test(src ?? "");

  // ── 时刻:弹出 = inAt;收回 = outAt(0 = 不收,有结束时间就赶在结束前收走) ──
  const POP = Math.max(0, Number(inAt) || 0);
  const outWanted = Number(outAt) > 0 ? Number(outAt) : Infinity;
  const OUT = Math.max(POP + PD, Math.min(outWanted, D - OD));
  const P = (a: number, o: number, d: number) => spProg(t, a + o / spd, d / spd);

  // ── 来源条:「标签·正文·正文」,第一段短就当色签;一行放不下先换两行,再缩字号(不小于 18) ──
  const capRaw = (caption ?? "").trim();
  const segs = capRaw ? capRaw.split(/\s*[·•|｜]\s*/).filter(Boolean) : [];
  const tag = segs.length > 1 && Array.from(segs[0]).length <= 8 ? segs[0] : "";
  const body = tag ? segs.slice(1) : segs;

  // ── 尺寸:左右落位不越过人脸线(按默认大小、默认位置算);居中落位按原作短暂盖脸;拖动位置自由,不限范围也不改大小 ──
  const s = Math.max(0.2, (Number(tp.scale) || 1) * (Number(tp.__scale) || 1));
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const oy = params.offsetY ?? 0;
  const within = (sc: number, o: number, limit: number) =>
    position === "center" ? (SW - 2 * limit - 2 * Math.abs(o)) / sc : (isRight ? SW - 120 + o - limit : SW - limit - 120 - o) / sc;
  const faceW = !vertical && position !== "center" ? within(1, 0, SW - 700) : Infinity;
  const maxW = Math.max(240, Math.min(faceW, within(s, 0, 48)));
  const ar = SP_ASPECT[aspect] ?? 16 / 9;
  const vHalf = vertical && (tp.vTier ?? "full") === "half";
  let Hmax = vHalf ? (SH - 96 - 48 - oy) / s : (SH - 96) / s;
  if (vHalf) Hmax = Math.min(Hmax, 900 - 96);

  const capFs0 = 20;
  const tagW = tag ? spTextW(tag, 15, 2) + 20 : 0;
  const capChrome = 8 + (tag ? tagW + 12 : 10) + 18;
  const bodyStr = body.join(" · ");
  const capFor = (W: number) => {
    if (!body.length && !tag) return null;
    const room = Math.max(60, W - capChrome);
    let fs = capFs0;
    const w0 = spTextW(bodyStr, fs, 1) + Math.max(0, body.length - 1) * 12;
    if (w0 > room * 1.9) fs = Math.max(18, (fs * room * 1.9) / w0);
    const tw = spTextW(bodyStr, fs, 1) + Math.max(0, body.length - 1) * 12;
    const lines = tw > room ? 2 : 1;
    const textW = Math.ceil(lines > 1 ? room : tw) + 2;
    const h = lines > 1 ? Math.round(fs * 1.35 * 2 + 16) : 40;
    return { fs, lines, textW, h, w: textW + capChrome };
  };
  let W = Math.min(Number(params.w) || SP_REF_W, maxW);
  const capBlock = (cw: number) => {
    const c = capFor(cw);
    return c ? SP_CAP_GAP + c.h : 0;
  };
  if (W / ar + capBlock(W) > Hmax) W = Math.max(160, (Hmax - capBlock(W)) * ar);
  W = Math.round(W);
  const H = Math.round(W / ar);
  const cap = capFor(W);
  const boxH = H + (cap ? SP_CAP_GAP + cap.h : 0);
  const k = W / SP_REF_W; // 骨架/扫光的缩放
  const refH = H / k;

  // —— 弹出 ——
  const p = P(POP, 0, SP_POP_D);
  let sc = spLerp(0.18, 1, spSpring(p));
  let op = spClamp(p / 0.18);
  const tl = Number.isFinite(Number(tilt)) ? Number(tilt) : 6;
  let rotY = sg * spLerp(-(tl + 16), -tl, spOut(p));
  const rotX = spLerp(10, 2, spOut(p));

  // —— 停住时的轻微呼吸(确定性的正弦) ——
  const h = Math.max(0, (t - POP) * spd - SP_POP_D);
  const settle = spClamp(h / 0.4);
  let fy = Math.sin((h * 2 * Math.PI) / 2.6) * 4 * settle;
  rotY += sg * Math.sin((h * 2 * Math.PI) / 3.2) * 0.8 * settle;

  // —— 收回:先轻轻前顶,再按 2.6 次方加速缩小、往下方带走、渐糊渐隐,像被吸走 ——
  const q = P(OUT, 0, SP_OUT_D);
  let tx = 0;
  let blur = 0;
  if (q > 0) {
    const e = q < 0.18 ? -0.025 * Math.sin((q / 0.18) * Math.PI) : Math.pow((q - 0.18) / 0.82, 2.6);
    const ep = Math.max(e, 0);
    sc *= spLerp(1, 0.04, e);
    tx = sg * spLerp(0, -60, ep);
    fy += spLerp(0, 40, ep);
    rotY = spLerp(rotY, sg * -30, ep);
    blur = ep * 5;
    op *= 1 - spClamp((q - 0.7) / 0.3);
  }
  const visible = t >= POP && t < OUT + OD;

  // 「啵」的一圈余波
  const r = P(POP, 0.12, 0.55);
  const ringOp = r > 0 && r < 1 && q === 0 ? 0.85 * (1 - r) : 0;
  // 一道扫光,确认「停住了」
  const sh = P(POP, 0.75, 0.7);
  // 来源条:晚一拍上,先一步撤
  const c = spOut(P(POP, 0.42, 0.3)) * (1 - spOut(P(OUT, 0, 0.16)));

  const rad = Math.max(10, Math.round(22 * k));
  const rot3 = `rotateY(${rotY.toFixed(3)}deg) rotateX(${rotX.toFixed(3)}deg)`;
  const capInk = light && !bare ? "#14161B" : "#fff";

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出,退场由照搬的吸走动作负责;右侧锚点从右边缘缩放,拉大往左长
      style={{
        ["--hud-acc" as string]: acc,
        ...offsetVars({ offsetX: params.offsetX, offsetY: oy }),
        opacity: 1,
        transformOrigin: isRight ? "right center" : undefined,
      }}
    >
      <div style={{ position: "relative", width: W, height: boxH, fontFamily: SP_FONT, visibility: visible ? "visible" : "hidden" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, perspective: 1700, transformStyle: "preserve-3d" }}>
          <div
            style={{
              position: "absolute", inset: 0, borderRadius: rad, border: `3px solid ${acc}`, boxSizing: "border-box",
              opacity: ringOp,
              transform: `translate3d(0,${fy.toFixed(2)}px,0) ${rot3} scale(${spLerp(1, 1.14, spOut(r)).toFixed(4)})`,
            }}
          />
          <div
            data-fx-role="frame"
            style={{
              position: "absolute", inset: 0, borderRadius: rad, overflow: "hidden",
              background: src ? "#0e0f13" : "#fbfaf7",
              boxShadow: `0 0 0 2px ${acc}, 0 0 0 7px ${spMix(acc, 18)}, 0 0 46px 6px ${spMix(acc, 42)}, 0 34px 70px rgba(20,10,0,.38)`,
              opacity: op,
              filter: blur > 0.01 ? `blur(${blur.toFixed(2)}px)` : undefined,
              transform: `translate3d(${tx.toFixed(2)}px,${fy.toFixed(2)}px,0) ${rot3} scale(${sc.toFixed(4)})`,
            }}
          >
            {src ? (
              isVideo ? (
                <video src={src} muted playsInline autoPlay loop style={{ width: "100%", height: "100%", display: "block", objectFit: fit }} />
              ) : (
                <img src={src} alt="" onError={imgRetry(src)} style={{ width: "100%", height: "100%", display: "block", objectFit: fit }} />
              )
            ) : (
              <div style={{ position: "absolute", left: 0, top: 0, width: SP_REF_W, height: refH, transform: `scale(${k.toFixed(4)})`, transformOrigin: "0 0" }}>
                <ShotSkeleton h={refH} acc={acc} tp={(t - POP) * spd} />
              </div>
            )}
            <div style={{ position: "absolute", left: 0, top: 0, width: SP_REF_W, height: refH, transform: `scale(${k.toFixed(4)})`, transformOrigin: "0 0", pointerEvents: "none" }}>
              <div
                style={{
                  position: "absolute", top: -40, left: spLerp(-260, 1000, spOut(sh)), width: 160, height: refH + 100,
                  background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.55), rgba(255,255,255,0))",
                  transform: "rotate(18deg)", opacity: sh > 0 && sh < 1 ? 1 : 0,
                }}
              />
            </div>
          </div>
        </div>
        {cap && (
          <div
            data-fx-role="label"
            style={{
              position: "absolute", top: H + SP_CAP_GAP, ...(isRight ? { right: 0 } : { left: 0 }),
              display: "flex", alignItems: "center", gap: 12, height: cap.h, padding: tag ? "0 18px 0 8px" : "0 18px 0 18px",
              borderRadius: cap.lines > 1 ? 16 : 20, boxSizing: "border-box",
              ...(bare
                ? { filter: BARE_SHADOW }
                : { background: light ? "rgba(250,250,252,.9)" : "rgba(18,14,10,.82)", boxShadow: "0 8px 24px rgba(0,0,0,.3)" }),
              color: capInk, opacity: c,
              transform: `translate3d(${tx.toFixed(2)}px,${(fy + (1 - c) * 14).toFixed(2)}px,0)`,
            }}
          >
            {tag && (
              <span
                style={{
                  flex: "none", height: 26, lineHeight: "26px", padding: "0 10px", borderRadius: 13, background: acc, color: "#1d1a17",
                  fontWeight: 700, fontSize: 15, letterSpacing: 2, fontFamily: '"SF Mono", Menlo, monospace', whiteSpace: "nowrap",
                }}
              >
                {tag}
              </span>
            )}
            <span
              style={{
                width: cap.textW, fontSize: cap.fs, letterSpacing: 1, lineHeight: 1.35,
                whiteSpace: cap.lines > 1 ? "normal" : "nowrap", lineBreak: "strict", overflowWrap: "normal",
              }}
            >
              {body.map((b, i) => (
                <span key={i}>
                  {i > 0 && <span style={{ color: acc, margin: "0 6px" }}>·</span>}
                  {b}
                </span>
              ))}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function ShotPop(props: EffectProps<ShotPopParams>) {
  return useEmph() === "plate" ? <ShotPopPlate {...props} /> : <ShotPopClassic {...props} />;
}

export const shotPopDef: EffectDef<ShotPopParams> = {
  id: "shot-pop",
  vTier: "full",

  name: "ShotPop",
  description: "截图弹显 · 由小到大弹出,到点再由大到小收回",
  tags: ["3D 浮屏", "塌缩收拢"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "right",
    img1: "",
    w: 900,
    aspect: "16/9",
    fit: "contain",
    inAt: 0.2,
    outAt: 0,
    tilt: 6,
    caption: "",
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
        { label: "右侧", value: "right" },
        { label: "左侧", value: "left" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "img1", label: "截图 / 录屏路径", type: "text" },
    { key: "w", label: "宽度", type: "range", min: 300, max: 1500, step: 20, unit: "px" },
    {
      key: "aspect",
      label: "画幅(和素材对齐)",
      type: "select",
      options: [
        { label: "16:9", value: "16/9" },
        { label: "16:10(Mac 全屏)", value: "16/10" },
        { label: "3:2", value: "3/2" },
        { label: "4:3", value: "4/3" },
        { label: "1:1 方", value: "1/1" },
        { label: "9:16 竖", value: "9/16" },
      ],
    },
    {
      key: "fit",
      label: "画面怎么塞进框",
      type: "select",
      options: [
        { label: "完整显示(留边,不裁)", value: "contain" },
        { label: "填满(会裁掉边上)", value: "cover" },
      ],
    },
    { key: "inAt", label: "弹出秒(卡点:说到它那一刻)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "outAt", label: "收回秒(卡点:下一句开口;0 = 不收)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "tilt", label: "3D 倾斜", type: "range", min: 0, max: 16, step: 1, unit: "°" },
    { key: "caption", label: "底部来源小注(可空)", type: "text" },
    { key: "accent", label: "强调色(描边/光晕)", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: ShotPop,
};

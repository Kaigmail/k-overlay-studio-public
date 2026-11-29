import type { EffectDef, EffectProps } from "../types";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { MediaImg } from "./MediaImg";
import { hasVecIcon, VecIcon } from "./vecIcons";
import { ACCENT_OPTIONS, ACCENT_VAR, THEME_OPTIONS } from "./accent";
import { stageSize, useStageRatio } from "../../stage";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";

export interface HandLiftParams {
  theme: "dark" | "light";
  /** 左手托起的图标:矢量图标名(aperture/code…)或图片路径(/logos/xxx.svg) */
  leftIcon: string;
  leftName: string;
  /** 名字下面的一行小注(可空) */
  leftNote: string;
  rightIcon: string;
  rightName: string;
  rightNote: string;
  /** 左/右各自升起的时刻(秒,距卡片 start;对齐你说到这个名字的那一刻) */
  leftAt: number;
  rightAt: number;
  /** 落位微调(px,相对画面中心):对准你手掌的位置 */
  leftX: number;
  leftY: number;
  rightX: number;
  rightY: number;
  /** 交换左右:一键把两块对调(不用重设坐标) */
  swap: boolean;
  /** 掌心托举光晕 */
  glow: boolean;
  /** 托起后的上下悬浮幅度(px,0 = 不浮) */
  float: number;
  accent: string;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** 托起手感:先冲上去再轻轻落稳(回弹),不是匀速升 */
const easeBack = (t: number) => {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

function Palm({
  icon,
  name,
  note,
  at,
  x,
  y,
  keyX,
  keyY,
  glow,
  float,
  elapsed,
}: {
  icon: string;
  name: string;
  note: string;
  at: number;
  x: number;
  y: number;
  /** 这块在画布上拖动时要改的参数名(编辑台按它直接写回) */
  keyX: string;
  keyY: string;
  glow: boolean;
  float: number;
  elapsed: number;
}) {
  if (!name && !icon) return null;
  const p = clamp01((elapsed - at) / 0.72);
  const e = p <= 0 ? 0 : p >= 1 ? 1 : easeBack(p);
  // 托稳之后才开始悬浮:呼吸幅度跟 float 走,导出用绝对时间算,逐帧一致
  const bob = p >= 1 && float ? Math.sin((elapsed - at - 0.72) * 1.7) * float : 0;
  const isImg = icon.includes("/") || icon.includes(".");

  return (
    <div
      className="hlf-palm"
      data-drag-x={keyX}
      data-drag-y={keyY}
      style={{
        left: `calc(50% + ${x}px)`,
        top: `calc(50% + ${y}px)`,
        opacity: clamp01(p * 1.6),
        transform: `translate(-50%, -50%) translateY(${(1 - e) * 96 + bob}px) scale(${0.78 + e * 0.22})`,
      }}
    >
      {glow && <div data-fx-role="decoration" className="hlf-glow" style={{ opacity: clamp01((p - 0.15) * 1.4) }} />}
      <div data-fx-role="group" className="hlf-card">
        <div data-fx-role="icon" className="hlf-ico">
          {isImg ? (
            <MediaImg src={icon} className="hlf-img" />
          ) : hasVecIcon(icon) ? (
            <VecIcon name={icon} size={62} />
          ) : (
            <span className="hlf-emoji">{icon}</span>
          )}
        </div>
        <div data-fx-role="label" className="hlf-txt">
          <b>{name}</b>
          {note && <i data-small-text="note">{note}</i>}
        </div>
      </div>
    </div>
  );
}

/**
 * 手托展示:两个 App/工具的图标 + 名字,分别从你左右手掌心"托"起来
 * (回弹升起 + 掌心光晕 + 托稳后轻轻悬浮)。
 * 用途:口播里"这个和这个我都试过了"、左右手各托一个的同步动画;
 * leftAt/rightAt 对齐你念到各自名字的时刻;两块在画布上可以各自拖动
 * (直接拖那一块就行,不用调滑块),「交换左右」一键对调两边内容。
 */
function HandLift({ params, playToken }: EffectProps<HandLiftParams>) {
  return useEmph() === "plate" ? (
    <HandLiftPlate params={params} playToken={playToken} />
  ) : (
    <HandLiftMark params={params} playToken={playToken} />
  );
}

function HandLiftMark({ params, playToken }: EffectProps<HandLiftParams>) {
  const elapsed = useCardElapsed(params as any, playToken);
  const { accent, glow, float, swap } = params;
  // 交换左右:只换内容和进场时刻,坐标仍归各自那一侧(拖过的位置不会跟着乱跑)
  const a = swap
    ? { icon: params.rightIcon, name: params.rightName, note: params.rightNote, at: params.rightAt }
    : { icon: params.leftIcon, name: params.leftName, note: params.leftNote, at: params.leftAt };
  const b = swap
    ? { icon: params.leftIcon, name: params.leftName, note: params.leftNote, at: params.leftAt }
    : { icon: params.rightIcon, name: params.rightName, note: params.rightNote, at: params.rightAt };

  // 竖版:两块改成上下排 —— 默认左右各偏 520px,在 1080 宽里左边那块会被推出画外。
  // 只在用户没调过坐标时接管(判断依据是还等于横版默认值),调过就听用户的。
  const V = useStageRatio() === "v";
  const untouched = params.leftX === -520 && params.rightX === 520;
  const P =
    V && untouched
      ? { lx: 0, ly: -300, rx: 0, ry: 300 }
      : { lx: params.leftX, ly: params.leftY, rx: params.rightX, ry: params.rightY };

  return (
    <div className="hud hlf" style={{ ["--hud-acc" as string]: ACCENT_VAR[accent] }}>
      <Palm
        {...a}
        x={P.lx}
        y={P.ly}
        keyX="leftX"
        keyY="leftY"
        glow={glow}
        float={float}
        elapsed={elapsed}
      />
      <Palm
        {...b}
        x={P.rx}
        y={P.ry}
        keyX="rightX"
        keyY="rightY"
        glow={glow}
        float={float}
        elapsed={elapsed}
      />
    </div>
  );
}

/* ============================================================
   醒目 · 垫底板:左右手托举(逐拍照搬参考作品 renderAt)
   托盘先亮 → 光柱一闪 → 阻尼弹簧把 logo 托起 → 名字晚一拍滑入;
   停留时浮动/轻摆/呼吸、光晕慢转、光点上升、每 3 秒一道高光;
   后到的一侧落位时,先到的一侧轻跳回应;最后 0.5 秒沉回托盘收走。
   ============================================================ */

const PL_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const PL_LIFT_H = 200; // 物体中心在托盘上方的高度
const PL_N_SPARK = 10;
const PL_EXIT = 0.5; // 参考作品 7.5–8.0 秒退场

const plClamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const plProg = (t: number, a: number, b: number) => plClamp((t - a) / (b - a), 0, 1);
const plEaseOut = (x: number) => 1 - Math.pow(1 - x, 3);
const plEaseInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** 阻尼弹簧:0 -> 1,带一次过冲 */
const plSpring = (x: number, k: number, z: number) => (x <= 0 ? 0 : 1 - Math.exp(-z * x) * Math.cos(k * x));
const plRand = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/* ---- 文字排版:先换行(最多两行)、再缩字号 ---- */
let plCtx: CanvasRenderingContext2D | null | undefined;
function plMeasure(text: string, fs: number, weight: number) {
  if (plCtx === undefined) {
    plCtx = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
  }
  if (!plCtx) {
    let w = 0;
    for (const c of text) w += /[\x00-\x7f]/.test(c) ? fs * 0.58 : fs;
    return w;
  }
  plCtx.font = `${weight} ${fs}px ${PL_FONT}`;
  return plCtx.measureText(text).width;
}
/** 断词:英文单词整块、中文逐字;标点粘在前一块上(行首不放标点) */
function plTokens(text: string) {
  const raw = text.match(/[A-Za-z0-9][A-Za-z0-9.+\-_'’&]*|\s+|./gu) ?? [];
  const out: string[] = [];
  for (const tk of raw) {
    if (out.length && /^[,.!?;:、，。！？；：）》」』”’)\]]$/.test(tk)) out[out.length - 1] += tk;
    else out.push(tk);
  }
  return out;
}
function plFit(text: string, fs0: number, fsMin: number, maxW: number, weight: number) {
  const one = plMeasure(text, fs0, weight);
  if (one <= maxW) return { fs: fs0, lines: [text] };
  const tks = plTokens(text);
  let best: string[] = [text];
  let bestW = one;
  for (let k = 1; k < tks.length; k++) {
    const a = tks.slice(0, k).join("").trim();
    const b = tks.slice(k).join("").trim();
    if (!a || !b) continue;
    const m = Math.max(plMeasure(a, fs0, weight), plMeasure(b, fs0, weight));
    if (m < bestW) {
      bestW = m;
      best = [a, b];
    }
  }
  const fs = bestW <= maxW ? fs0 : Math.max(fsMin, (fs0 * maxW) / bestW);
  return { fs, lines: best };
}

type PlItem = { icon: string; name: string; note: string; at: number };

function PlObj({
  it,
  idx,
  other,
  cx,
  baseY,
  maxW,
  keyX,
  keyY,
  t,
  tEnd,
  acc,
  glow,
  float,
}: {
  it: PlItem;
  idx: number;
  /** 另一侧的托起时刻(晚到时,本侧回应一下) */
  other: number | null;
  cx: number;
  baseY: number;
  maxW: number;
  keyX: string;
  keyY: string;
  t: number;
  tEnd: number;
  acc: string;
  glow: boolean;
  float: number;
}) {
  const bare = usePlateBare(); // 新动效·无底板:只去掉名字胶囊的深色底,logo 方块/光环/光柱都保留
  const spd = usePlateSpeed(); // 动画速度:卡点(it.at)秒数不动,之后的动作按它加快
  if (!it.name && !it.icon) return null;
  const L = (t - it.at) * spd; // 本对象的局部时间(按 1 倍速计)
  const ts = t * spd; // 循环动画用的时间
  const ph = idx * 1.7; // 两侧呼吸错相,不齐步
  const exitP = Number.isFinite(tEnd) ? plEaseInOut(plProg(t, tEnd - PL_EXIT / spd, tEnd - 0.02)) : 0;
  const visible = t - it.at > -0.05 / spd && t < tEnd;
  if (!visible) return null;

  // 名字 + 小注:先换行再缩字号(名字 ≥30px,小注 ≥18px)
  const nameFit = plFit(it.name, 40, 30, maxW - 52, 700);
  const noteFit = it.note ? plFit(it.note, 24, 18, maxW - 52, 500) : null;
  // 名字胶囊比参考作品的单行高时,把物体托得更高,别让胶囊盖住托盘光环
  const pillH =
    22 +
    (it.name ? nameFit.lines.length * nameFit.fs * (nameFit.lines.length > 1 ? 1.12 : 1) : 0) +
    (noteFit ? noteFit.lines.length * noteFit.fs * 1.2 + (it.name ? 6 : 0) : 0);
  const liftH = PL_LIFT_H + Math.max(0, pillH - 62);

  // 1. 托盘先亮(0~0.35s 光环从窄到宽展开)
  const ringIn = plEaseOut(plProg(L, 0, 0.35));
  const ringW = (0.3 + 0.7 * ringIn) * (1 - 0.6 * exitP);
  const ringA = ringIn * (1 - exitP);
  const ringPulse = 1 + 0.04 * Math.sin(ts * 2.2 + ph);

  // 2. 光柱:托起瞬间亮一下,之后留一层淡光
  const flash = Math.exp(-Math.pow((L - 0.35) / 0.18, 2));
  const beamA = (plClamp(L / 0.3, 0, 1) * 0.45 + flash * 0.55) * (1 - exitP);
  const beamS = 0.4 + 0.6 * plEaseOut(plProg(L, 0, 0.5)) + flash * 0.25;

  // 3. 物体被托起:弹簧上升 + 放大
  const up = plSpring(plProg(L, 0.15, 1.15), 9.5, 5.2);
  const sc = plSpring(plProg(L, 0.15, 1.05), 11, 6);
  const appear = plEaseOut(plProg(L, 0.15, 0.45));
  // 停留时的生命感:浮动 + 轻摆 + 呼吸(浮动幅度跟 float 参数走,参考作品 7px)
  const live = plEaseInOut(plProg(L, 0.9, 1.6));
  const bob = Math.sin(ts * 2.0 + ph) * float * live;
  const tilt = Math.sin(ts * 1.3 + ph + 1) * 2.2 * live;
  const breathe = 1 + 0.015 * Math.sin(ts * 2.0 + ph + 0.6) * live;
  // 另一侧到来时,已在场的这一侧轻轻跳一下
  let nod = 0;
  if (other != null && other > it.at) {
    const Ln = (t - other) * spd - 0.35;
    nod = Ln > 0 ? Math.exp(-Ln * 5) * Math.sin(Ln * 14) * 10 : 0;
  }
  // 退场:下沉回托盘并缩小
  const y = -liftH * up + bob - nod + liftH * 0.55 * exitP;
  const s = (0.55 + 0.45 * sc) * breathe * (1 - 0.45 * exitP);
  const haloA = 0.9 * live + flash * 0.6;
  const glowA = 0.6 + 0.4 * flash + 0.15 * Math.sin(ts * 2 + ph);

  // 高光扫过 logo:托起完成时扫一次,之后每 3 秒扫一次
  const sweepL = L - 0.55;
  const sw = sweepL < 0 ? -1 : sweepL < 3.0 ? sweepL : (sweepL - 3.0) % 3.0;
  const sx = sw < 0 ? -100 : plClamp(sw / 0.7, 0, 1) * 330 - 80;

  // 名字晚一拍跟上,从下方滑入
  const nIn = plEaseOut(plProg(L, 0.4, 0.8));

  // 4. 影子:物体越高影子越小越淡
  const height = -y;
  const shS = plClamp(1.15 - height / 400, 0.4, 1.2) * ringIn;
  const shA = plClamp(0.35 + 80 / Math.max(height, 60), 0, 1) * ringIn * (1 - exitP);


  const isImg = it.icon.includes("/") || it.icon.includes(".");
  const initial = Array.from((it.name || "?").trim())[0]?.toUpperCase() ?? "?";
  const grab = { pointerEvents: "auto" as const, cursor: "grab" };

  return (
    <div
      data-drag-x={keyX}
      data-drag-y={keyY}
      style={{ position: "absolute", left: `calc(50% + ${cx}px)`, top: `calc(50% + ${baseY}px)`, width: 0, height: 0, transform: "scale(var(--hud-scale, 1))" }}
    >
      {/* 上升光柱 */}
      <div
        data-fx-role="decoration"
        style={{
          position: "absolute", left: -110, top: -250, width: 220, height: 250,
          background: `linear-gradient(to top, ${acc}, transparent 85%)`,
          WebkitMaskImage: "radial-gradient(ellipse 50% 100% at 50% 100%, #000 40%, transparent 100%)",
          maskImage: "radial-gradient(ellipse 50% 100% at 50% 100%, #000 40%, transparent 100%)",
          transformOrigin: "50% 100%", transform: `scaleY(${beamS})`, opacity: beamA * 0.38,
        }}
      />
      {/* 落地影 */}
      <div
        style={{
          position: "absolute", left: -110, top: -18, width: 220, height: 36, borderRadius: "50%",
          background: "radial-gradient(ellipse at center, rgba(10,8,6,.45), rgba(10,8,6,0) 70%)",
          transform: `scale(${shS})`, opacity: shA,
        }}
      />
      {/* 掌心光环 + 虚线内环 */}
      <div
        data-fx-role="decoration"
        style={{
          position: "absolute", left: -125, top: -30, width: 250, height: 60, borderRadius: "50%",
          border: `2.5px solid ${acc}`, boxSizing: "border-box",
          boxShadow: `0 0 18px ${acc}, inset 0 0 14px ${acc}`,
          transform: `scale(${ringW * ringPulse},${ringW})`, opacity: ringA * 0.95,
        }}
      />
      <div
        data-fx-role="decoration"
        style={{
          position: "absolute", left: -90, top: -90, width: 180, height: 180, borderRadius: "50%",
          border: `1.5px dashed color-mix(in srgb, color-mix(in srgb, ${acc} 30%, white) 80%, transparent)`, boxSizing: "border-box",
          transform: `scale(${ringW}) scaleY(0.23) rotate(${ts * 20 + ph * 30}deg)`, opacity: ringA * 0.7,
        }}
      />
      {/* 托起的物体 */}
      <div
        data-fx-role="group"
        style={{
          position: "absolute", left: 0, top: 0,
          transform: `translate(0,${y}px) rotate(${tilt}deg) scale(${s})`, opacity: appear * (1 - exitP),
        }}
      >
        {glow && (
          <div
            data-fx-role="decoration"
            style={{
              position: "absolute", left: -130, top: -130, width: 260, height: 260, borderRadius: "50%",
              background: `radial-gradient(circle, ${acc}, transparent 65%)`,
              opacity: Math.max(0, glowA) * 0.42,
            }}
          />
        )}
        <div
          data-fx-role="decoration"
          style={{
            position: "absolute", left: -112, top: -112, width: 224, height: 224, borderRadius: "50%",
            background: `conic-gradient(from 0deg, transparent, ${acc} 18%, transparent 34%, rgba(255,240,210,0) 50%, rgba(255,240,210,.6) 66%, rgba(255,240,210,0) 82%)`,
            WebkitMaskImage: "radial-gradient(circle, transparent 104px, #000 105px, #000 108px, transparent 109px)",
            maskImage: "radial-gradient(circle, transparent 104px, #000 105px, #000 108px, transparent 109px)",
            transform: `rotate(${ts * 40 + ph * 50}deg)`, opacity: Math.min(1, haloA),
          }}
        />
        {/* logo 方形底板 */}
        <div
          data-fx-role="icon"
          style={{
            ...grab,
            position: "absolute", left: -74, top: -74, width: 148, height: 148, borderRadius: 36,
            background: "linear-gradient(160deg, #2a2622 0%, #141210 100%)",
            boxShadow: `0 22px 40px rgba(0,0,0,.42), 0 2px 0 rgba(255,255,255,.12) inset, 0 0 0 1.5px color-mix(in srgb, color-mix(in srgb, ${acc} 55%, white) 55%, transparent)`,
            overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center",
            color: acc,
          }}
        >
          {!it.icon ? (
            <div
              style={{
                width: 104, height: 104, borderRadius: "50%",
                background: `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${acc} 40%, white), ${acc} 55%, color-mix(in srgb, ${acc} 88%, black) 100%)`,
                boxShadow: `inset 0 -6px 12px color-mix(in srgb, color-mix(in srgb, ${acc} 45%, black) 35%, transparent), inset 0 4px 8px rgba(255,255,255,.5)`,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontFamily: PL_FONT, fontWeight: 800, fontSize: 60, color: "#1a120a", letterSpacing: -1,
              }}
            >
              {initial}
            </div>
          ) : isImg ? (
            // 原卡的图片类(60px)放大两倍 = 参考作品 120px 图片位
            <div style={{ width: 60, height: 60, transform: "scale(2)" }}>
              <MediaImg src={it.icon} className="hlf-img" />
            </div>
          ) : hasVecIcon(it.icon) ? (
            <div style={{ display: "flex", stroke: "currentColor", fill: "none", strokeWidth: 1.7 }}>
              <VecIcon name={it.icon} size={92} />
            </div>
          ) : (
            <span style={{ fontSize: 72, lineHeight: 1 }}>{it.icon}</span>
          )}
          <div
            style={{
              position: "absolute", left: "-60%", top: "-20%", width: "40%", height: "140%",
              background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.35), rgba(255,255,255,0))",
              transform: `translateX(${sx}px) rotate(18deg)`,
            }}
          />
        </div>
        {/* 名字胶囊(深色不透明底 + 白字) */}
        {(it.name || it.note) && (
          <div
            data-fx-role="label"
            style={{
              ...grab,
              position: "absolute", left: 0, top: 98,
              transform: `translateX(-50%) translateY(${14 * (1 - nIn)}px)`, opacity: nIn,
              padding: "10px 26px 12px", borderRadius: nameFit.lines.length > 1 || noteFit ? 28 : 999,
              background: bare ? undefined : "rgba(20,18,16,.86)",
              boxShadow: bare ? undefined : "0 10px 24px rgba(0,0,0,.35), 0 0 0 1px rgba(255,214,150,.35)",
              filter: bare ? BARE_SHADOW : undefined,
              fontFamily: PL_FONT, textAlign: "center", whiteSpace: "nowrap",
            }}
          >
            {it.name &&
              nameFit.lines.map((ln, i) => (
                <div
                  key={i}
                  style={{
                    color: "#fff7ea", fontWeight: 700, fontSize: nameFit.fs,
                    lineHeight: nameFit.lines.length > 1 ? 1.12 : 1, letterSpacing: 0.5,
                  }}
                >
                  {ln}
                </div>
              ))}
            {noteFit &&
              noteFit.lines.map((ln, i) => (
                <div
                  key={`n${i}`}
                  data-small-text="note"
                  style={{
                    color: bare ? "rgba(255,247,234,.9)" : "rgba(255,247,234,.72)", fontWeight: 500, fontSize: noteFit.fs, lineHeight: 1.2,
                    marginTop: i === 0 && it.name ? 6 : 0,
                  }}
                >
                  {ln}
                </div>
              ))}
          </div>
        )}
      </div>
      {/* 5. 上升的光点(循环,固定种子) */}
      {Array.from({ length: PL_N_SPARK }, (_, i) => {
        const r1 = plRand(idx * 50 + i), r2 = plRand(idx * 50 + i + 17), r3 = plRand(idx * 50 + i + 31);
        const speed = 0.35 + 0.3 * r2;
        const cyc = (((L * speed + r1) % 1) + 1) % 1;
        const px = (r3 - 0.5) * 200 + Math.sin(L * 1.5 + i) * 8;
        const py = -cyc * 300;
        const a = Math.sin(cyc * Math.PI) * plClamp(L / 0.6, 0, 1) * (1 - exitP) * (0.5 + 0.5 * r2);
        const sz = 0.5 + 0.8 * r1;
        return (
          <div
            key={`s${i}`}
            data-fx-role="decoration"
            style={{
              position: "absolute", left: 0, top: 0, width: 6, height: 6, borderRadius: "50%",
              background: `color-mix(in srgb, ${acc} 40%, white)`, boxShadow: `0 0 10px 2px ${acc}`,
              transform: `translate(${px - 3}px,${py - 3}px) scale(${sz})`, opacity: L > 0 ? a : 0,
            }}
          />
        );
      })}
    </div>
  );
}

function HandLiftPlate({ params, playToken }: EffectProps<HandLiftParams>) {
  const t = useCardElapsed(params as any, playToken);
  const { accent, glow, swap } = params;
  const float = Number.isFinite(Number(params.float)) ? Number(params.float) : 7;
  const acc = ACCENT_VAR[accent];
  const span = (params as { __end?: number }).__end;
  const tEnd = span == null ? Infinity : span - ((params as { __start?: number }).__start ?? 0);

  const L = { icon: params.leftIcon ?? "", name: params.leftName ?? "", note: params.leftNote ?? "", at: params.leftAt ?? 0 };
  const R = { icon: params.rightIcon ?? "", name: params.rightName ?? "", note: params.rightNote ?? "", at: params.rightAt ?? 0 };
  // 交换左右:只换内容和进场时刻,坐标仍归各自那一侧
  const a = swap ? R : L;
  const b = swap ? L : R;
  const hasA = !!(a.name || a.icon);
  const hasB = !!(b.name || b.icon);

  const ratio = useStageRatio();
  const V = ratio === "v";
  const W = stageSize(ratio).w;
  // 竖版且没调过坐标:两块并排收进上方特效区(半让时人像从 y=700 起),托盘落在 y≈560
  const untouched = params.leftX === -520 && params.rightX === 520;
  const P =
    V && untouched
      ? { lx: -270, ly: -580, rx: 270, ry: -580 }
      : { lx: params.leftX, ly: params.leftY, rx: params.rightX, ry: params.rightY };

  // 托盘中心 = 卡片落位点下方 180px(横版默认 → x 440/1480、托盘 y=760,和参考作品一致)
  // 竖版:托盘光环(半宽 125)整块收进画内,左右各留 ≥48px
  // 卡片大小:每块绕自己的托盘中心放大(两块各守一侧);躲脸只按默认大小算,出画 / 相撞按真实大小收
  const ext = params as { scale?: number; __scale?: number };
  const sc = Math.max(0.2, (Number(ext.scale) || 1) * (Number(ext.__scale) || 1));
  const keep = (x: number) => (V ? plClamp(x, -W / 2 + 48 + 125 * sc, W / 2 - 48 - 125 * sc) : x);
  const lcx = keep(P.lx);
  const rcx = keep(P.rx);
  // 名字胶囊最大宽:横版不越人脸线(左 ≤ x700 / 右 ≥ x1220),竖版不出画且两块不相撞
  // 横版人脸线只按默认落位(±520)算:手动拖开胶囊宽锁住只平移,拖动后只防出画
  const maxWOf = (cx: number) => {
    const ax = W / 2 + cx;
    const face = W / 2 - 260 - (W / 2 - 520); // 默认落位(托盘中心 ±520)离人脸线的距离
    let half: number;
    if (V) half = Math.min(ax - 48, W - 48 - ax, Math.abs(cx) - 12) / sc;
    else if (cx < 0) half = Math.min((ax - 48) / sc, face);
    else half = Math.min((W - 48 - ax) / sc, face);
    return Math.min(560, Math.max(300, half * 2));
  };

  return (
    <div
      className="hud"
      style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: 1, ["--hud-acc" as string]: acc }}
    >
      <PlObj
        it={a}
        idx={0}
        other={hasB ? b.at : null}
        cx={lcx}
        baseY={P.ly + 180}
        maxW={maxWOf(lcx)}
        keyX="leftX"
        keyY="leftY"
        t={t}
        tEnd={tEnd}
        acc={acc}
        glow={glow}
        float={float}
      />
      <PlObj
        it={b}
        idx={1}
        other={hasA ? a.at : null}
        cx={rcx}
        baseY={P.ry + 180}
        maxW={maxWOf(rcx)}
        keyX="rightX"
        keyY="rightY"
        t={t}
        tEnd={tEnd}
        acc={acc}
        glow={glow}
        float={float}
      />
    </div>
  );
}

export const handLiftDef: EffectDef<HandLiftParams> = {
  id: "hand-lift",
  name: "HandLift",
  description: "手托展示 · 左右手各托起一个图标+名字",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    leftIcon: "aperture",
    leftName: "LEFT",
    leftNote: "左手托这个",
    rightIcon: "code",
    rightName: "RIGHT",
    rightNote: "右手托这个",
    leftAt: 0.2,
    rightAt: 1.2,
    leftX: -520,
    leftY: 40,
    rightX: 520,
    rightY: 40,
    swap: false,
    glow: true,
    float: 7,
    accent: "blue",
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    { key: "leftIcon", label: "左·图标(矢量名或 /logos/x.svg)", type: "text" },
    { key: "leftName", label: "左·名字", type: "text" },
    { key: "leftNote", label: "左·小注", type: "text" },
    { key: "leftAt", label: "左·托起时刻(s)", type: "range", min: 0, max: 12, step: 0.1, unit: "s" },
    { key: "rightIcon", label: "右·图标(矢量名或 /logos/x.svg)", type: "text" },
    { key: "rightName", label: "右·名字", type: "text" },
    { key: "rightNote", label: "右·小注", type: "text" },
    { key: "rightAt", label: "右·托起时刻(s)", type: "range", min: 0, max: 12, step: 0.1, unit: "s" },
    { key: "swap", label: "交换左右两块", type: "toggle" },
    { key: "leftX", label: "左·横向(px)", type: "range", min: -900, max: 900, step: 10, unit: "px" },
    { key: "leftY", label: "左·纵向(px)", type: "range", min: -460, max: 460, step: 10, unit: "px" },
    { key: "rightX", label: "右·横向(px)", type: "range", min: -900, max: 900, step: 10, unit: "px" },
    { key: "rightY", label: "右·纵向(px)", type: "range", min: -460, max: 460, step: 10, unit: "px" },
    { key: "glow", label: "掌心光晕", type: "toggle" },
    { key: "float", label: "悬浮幅度(px)", type: "range", min: 0, max: 18, step: 1, unit: "px" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
  ],
  Component: HandLift,
};

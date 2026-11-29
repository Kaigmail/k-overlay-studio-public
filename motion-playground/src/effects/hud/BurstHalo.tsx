import { useId, type CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useElapsed, useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio, useStageSize } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface BurstHaloParams {
  theme: "dark" | "light";
  /** 爆点大字,如 "哈哈哈哈!"(空 = 只要光环) */
  text: string;
  /** 光环+放射线(关掉 = 只留仪表方块) */
  showRing?: boolean;
  /** 左上角仪表小卡 */
  showMeter: boolean;
  meterEn: string;
  meterZh: string;
  /** 仪表百分比(滚动计数到这里) */
  pct: number;
  accent: string;
  /** 仪表小卡的独立落位(相对它的默认位置):让它能和光环分开摆 */
  meterX?: number;
  meterY?: number;
  offsetX?: number;
  offsetY?: number;
  scale?: number;
  __scale?: number;
  __start?: number;
  __end?: number;
  __t?: number;
}

const SPOKES = Array.from({ length: 12 }, (_, i) => i * 30);

/**
 * 爆点光环:直接"碰"人物的效果——光环+放射线锚定在人物身上,
 * 配笑点/爆点/高能时刻。
 * 用法:卡片挂在爆点句上(2-3s),拖动卡片让光环套住人物上半身。
 */
function BurstHalo(props: EffectProps<BurstHaloParams>) {
  return useEmph() === "plate" ? <BurstHaloPlate {...props} /> : <BurstHaloClassic {...props} />;
}

function BurstHaloClassic({ params, playToken }: EffectProps<BurstHaloParams>) {
  const { text, showMeter, meterEn, meterZh, pct, accent } = params;
  const showRing = params.showRing ?? true;
  const entered = useEnter(playToken);

  // 仪表百分比滚动(600ms 后开始,1s 内到位);
  // useElapsed 吃倍速且在导出虚拟时间下走对拍
  const target = Number(pct) || 0;
  const ms = useElapsed(playToken, 1700);
  const p = Math.min(1, Math.max(0, (ms - 600) / 1000));
  const n = Math.round(target * (1 - Math.pow(1 - p, 3)));

  return (
    <div
      className={`hud bhl ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      {showRing && (
        <div className="bhl-core">
          <i className="bhl-ring bhl-r1" />
          <i className="bhl-ring bhl-r2" />
          {SPOKES.map((deg, i) => (
            <i
              className="bhl-spoke"
              key={deg}
              style={{
                transform: `rotate(${deg}deg) translateY(-330px)`,
                animationDelay: `${(i % 4) * 140}ms`,
              }}
            />
          ))}
        </div>
      )}
      {text && <div data-fx-role="label" className="bhl-text">{text}</div>}
      {showMeter && (
        <div
          className="bhl-meter"
          data-drag-x="meterX"
          data-drag-y="meterY"
          style={{
            left: -620 + (Number(params.meterX) || 0),
            top: -260 + (Number(params.meterY) || 0),
          }}
        >
          <div className="bhl-meter-en" data-small-text="meterEn">
            {meterEn}
            <i className="bhl-live">LIVE</i>
          </div>
          <div className="bhl-bars">
            {Array.from({ length: 14 }, (_, i) => (
              <i key={i} style={{ animationDelay: `${i * 90}ms` }} />
            ))}
          </div>
          <div className="bhl-meter-zh" data-small-text="meterZh">
            {meterZh}
            <b>{n}%</b>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================= 精修版(醒目开垫底板 / 精修·无底板时走) =================
 * 照参考作品逐拍搬:白热核心闪光 → 泛光 → 两道快慢错开的冲击波环 → 粗细两组放射线(头冲尾追)→ 46 颗火花(阻尼+下坠+闪烁);
 * 0.6s 后只留低透明度光环 + 慢转刻度环呼吸。光环用一个固定在人脸区域的羽化椭圆遮罩挖空,永远不挡脸。
 * 仪表卡固定在画面左下(竖版左上),弹簧入场、英文字距收拢、中文上浮、进度先冲后缓 + 色段同步点亮,到位时一道高光扫过。
 * 有 __end 时最后 0.5s 统一收场:光环缩小淡出,卡片左移+模糊淡出。所有画面是 t 的纯函数(确定性哈希)。 */
const bhClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
/** 进度:先比端点(没有结束时间时端点是 Infinity,直接相除会得 NaN) */
const bhProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const bhExpoOut = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const bhQuartOut = (x: number) => 1 - Math.pow(1 - x, 4);
const bhCubicOut = (x: number) => 1 - Math.pow(1 - x, 3);
const bhCubicIn = (x: number) => x * x * x;
const bhCubicInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const bhSpring = (x: number, k: number, w: number) => (x <= 0 ? 0 : 1 - Math.exp(-k * x) * Math.cos(w * x));
const bhLerp = (a: number, b: number, x: number) => a + (b - a) * x;
const bhHash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const f1 = (x: number) => x.toFixed(1);

interface BhRay { ang: number; len: number; w: number; delay: number; life: number }
function bhRays(count: number, seed: number, o: { len: number; w: number; delay: number; life: number; jitter: number; offset: number }): BhRay[] {
  return Array.from({ length: count }, (_, i) => ({
    ang: (i / count) * Math.PI * 2 + (bhHash(i + seed) - 0.5) * o.jitter + o.offset,
    len: o.len * (0.55 + 0.45 * bhHash(i * 3.1 + seed)),
    w: o.w * (0.6 + 0.4 * bhHash(i * 7.7 + seed)),
    delay: o.delay + bhHash(i * 5.3 + seed) * 0.08,
    life: o.life * (0.8 + 0.4 * bhHash(i * 2.9 + seed)),
  }));
}
/** 主线(细长、亮头)+ 副线(粗短、柔光) */
const BH_RAYS_A = bhRays(22, 1, { len: 460, w: 3.2, delay: 0.02, life: 0.95, jitter: 0.18, offset: 0 });
const BH_RAYS_B = bhRays(14, 9, { len: 300, w: 14, delay: 0.0, life: 0.8, jitter: 0.25, offset: 0.14 });
const BH_SPARKS = Array.from({ length: 46 }, (_, i) => ({
  white: bhHash(i * 4.4) > 0.6,
  ang: bhHash(i * 1.37) * Math.PI * 2,
  v: 380 + bhHash(i * 2.21) * 620,
  drag: 2.6 + bhHash(i * 3.3) * 1.6,
  size: 1.2 + bhHash(i * 6.1) * 2.6,
  delay: 0.03 + bhHash(i * 8.9) * 0.12,
  life: 0.9 + bhHash(i * 9.7) * 1.1,
  ph: bhHash(i * 11.3) * 6.28,
}));

/** 放射线:头部 expo-out 爆冲,尾部幂函数追上把线「吃掉」 */
function bhRay(r: BhRay, t: number) {
  const x = bhProg(t, r.delay, r.delay + r.life);
  if (x <= 0 || x >= 1) return null;
  const head = 70 + r.len * bhExpoOut(x);
  const tail = 50 + r.len * Math.pow(x, 1.6) * 0.98;
  const w = r.w * (1 - x * 0.7);
  const c = Math.cos(r.ang);
  const s = Math.sin(r.ang);
  const nx = -s;
  const ny = c;
  const hx = c * head, hy = s * head, tx = c * tail, ty = s * tail;
  const bx = c * (head - (head - tail) * 0.12), by = s * (head - (head - tail) * 0.12);
  return {
    d: `M${f1(tx)} ${f1(ty)}L${f1(bx + nx * w)} ${f1(by + ny * w)}L${f1(hx)} ${f1(hy)}L${f1(bx - nx * w)} ${f1(by - ny * w)}Z`,
    x1: f1(tx), y1: f1(ty), x2: f1(hx), y2: f1(hy),
    op: (1 - bhCubicIn(x)).toFixed(3),
  };
}

const BH_SEG = 30;
const BH_CJK = /[⺀-鿿豈-﫿＀-￯　-〿]/;
/** 估文字宽(px):中文/全角按 1 字宽,其余按 0.58 */
function bhTextW(str: string, fs: number, ls = 0) {
  let w = 0;
  for (const ch of str) w += (BH_CJK.test(ch) ? 1 : 0.58) * fs + ls * fs;
  return w;
}
/** 先换行(最多两行)再缩字号,不低于 min */
function bhFit(textW: number, avail: number, fs: number, min: number) {
  if (textW <= avail) return fs;
  if (textW <= avail * 2 * 0.9) return fs;
  return Math.max(min, (fs * avail * 2 * 0.9) / textW);
}

function BurstHaloPlate({ params, playToken }: EffectProps<BurstHaloParams>) {
  const t0 = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:无卡点,卡内动作按它加快;退场仍按真实结束时刻收完
  const bare = usePlateBare(); // 无底板:去掉仪表卡的深色卡身、内描边和投影,以及落定那道扫光(它扫的是卡身);光环/射线/火花是特效本身,色段、圆点是内容,都保留
  const V = useStageRatio() === "v";
  const uid = useId().replace(/:/g, "");
  const { w: W, h: H } = useStageSize();
  const showRing = params.showRing ?? true;
  const s = Math.max(0.2, (Number(params.scale) || 1) * (Number(params.__scale) || 1));
  const ox = Number(params.offsetX) || 0;
  const oy = Number(params.offsetY) || 0;
  const mx = Number(params.meterX) || 0;
  const my = Number(params.meterY) || 0;
  const target = bhClamp(Number(params.pct) || 0, 0, 100);
  const acc = ACCENT_VAR[params.accent] ?? ACCENT_VAR.orange;
  const mix = (p: number, other: string) => `color-mix(in srgb, ${acc} ${p}%, ${other})`;
  const deep = mix(82, "#000");
  const light = mix(62, "white");
  const pale = mix(14, "white");

  // 时间:有 __end 才退场,最后 0.5s 收走
  const tEnd = params.__end == null ? Infinity : Math.max(0, params.__end - (params.__start ?? 0));
  const tr = Math.min(t0, tEnd); // 真实时间(退场用)
  const t = tr * spd; // 动作时间
  const out = bhCubicInOut(bhProg(tr, tEnd - 0.5 / spd, tEnd));
  const keep = 1 - out;

  // 光环中心:和原卡同一个锚点(画面中心偏上 + 整卡偏移);人脸遮罩固定在画面人脸区,不跟着拖
  const CX = W / 2 + ox;
  const CY = H * 0.42 + oy;
  const face = V ? { x: 540, y: 850, rx: 260, ry: 340 } : { x: 960, y: 400, rx: 340, ry: 440 };

  // 核心闪光:前 0.06s 迅速亮起,随后退成余烬
  const coreR = t < 0.06 ? 60 * bhCubicOut(t / 0.06) : 60 * Math.exp(-(t - 0.06) * 6) + 8;
  const coreOp = (t < 0.06 ? 1 : 0.35 + 0.65 * Math.exp(-(t - 0.06) * 5)) * keep;
  // 泛光:爆开后回落到呼吸
  const bIn = bhExpoOut(bhProg(t, 0, 0.5));
  const breath = 1 + 0.035 * Math.sin(t * 4.2);
  const bloomR = Math.max(0, (bhLerp(0, 330, bIn) - 130 * bhCubicOut(bhProg(t, 0.35, 1.4))) * breath * bhLerp(1, 0.55, out));
  const bloomOp = (0.3 + 0.7 * Math.exp(-t * 2.6)) * keep;
  // 持续光环:冲出后带一点回弹落定
  const hIn = bhSpring(bhProg(t, 0.08, 1.2), 5.5, 9);
  const haloR = Math.max(0, 300 * hIn * breath * bhLerp(1, 0.8, out));
  const haloOp = (0.6 + 0.4 * Math.exp(-t * 2)) * keep;
  // 冲击波双环:外环快而薄,内环慢一拍
  const r1x = bhProg(t, 0, 0.9);
  const r2x = bhProg(t, 0.1, 1.2);
  // 细刻度环:落定后慢转
  const dIn = bhCubicOut(bhProg(t, 0.35, 1.1));

  // ---------- 仪表卡 ----------
  const cIn = bhProg(t, 0.22, 1.0);
  const cy = 46 * (1 - bhSpring(cIn, 6, 7.5));
  const cardOp = Math.min(1, cIn * 3.2) * (1 - out);
  const enX = bhCubicOut(bhProg(t, 0.32, 0.8));
  const zhX = bhCubicOut(bhProg(t, 0.38, 0.85));
  const gx = bhExpoOut(bhProg(t, 0.45, 1.7));
  const val = target * gx;
  const filled = (BH_SEG * val) / 100;
  const gl = bhProg(t, 1.55, 2.05);

  // 卡宽:内容决定(短内容 = 参考作品的 468),躲脸只按默认位置/大小算,出画按真实位置/大小算
  const PAD = 28;
  const numW = String(Math.round(target)).length * 44 + 26;
  const zhStr = String(params.meterZh ?? "");
  const enStr = String(params.meterEn ?? "");
  const zhW = bhTextW(zhStr, 50, 0.08);
  const left0 = V ? 64 : 96;
  const maxFace = V ? W - left0 - 48 : 700 - left0;
  const maxEdge = (W - 48 - (left0 + mx)) / s;
  const maxW = Math.max(300, Math.min(maxFace, maxEdge));
  const cardW = Math.min(maxW, Math.max(468, 2 * PAD + zhW + 24 + numW));
  const zhAvail = cardW - 2 * PAD - 24 - numW;
  const zf = bhFit(zhW, zhAvail, 50, 44);

  // 爆点大字(参考作品没有,卡片有):跟光环走,放在光环下方(人脸下沿之下);核心闪光后砸下。
  // 横版有仪表卡时,默认位置下字宽不越过 x≈712(仪表卡右缘的上限),免得和左下仪表卡叠;出画按真实位置/大小算
  const text = String(params.text ?? "").trim();
  const txIn = bhProg(t, 0.1, 0.95);
  const txFace = !V && params.showMeter ? 2 * (W / 2 - 712) : 1100;
  const txAvail = Math.min(txFace, (2 * Math.max(120, Math.min(CX - 48, W - 48 - CX))) / s);
  const txW = bhTextW(text, 72, 0.02);
  const tf = bhFit(txW, txAvail, 72, 44);
  const txBox = Math.min(txAvail, txW * (tf / 72) + 8);

  const exitBlur = out > 0 ? `blur(${(out * 6).toFixed(2)}px)` : "";
  const shadowF = bare ? BARE_SHADOW : "";
  const filt = [shadowF, exitBlur].filter(Boolean).join(" ") || "none";

  const ray = (r: BhRay, k: string, g: { tail: string; mid: string; head: string }) => {
    const R = bhRay(r, t);
    if (!R) return null;
    const id = `${uid}-${k}`;
    return (
      <g key={k}>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={R.x1} y1={R.y1} x2={R.x2} y2={R.y2}>
          <stop offset="0" style={{ stopColor: g.tail, stopOpacity: 0 }} />
          <stop offset="0.7" style={{ stopColor: g.mid, stopOpacity: 0.8 }} />
          <stop offset="1" style={{ stopColor: g.head, stopOpacity: 1 }} />
        </linearGradient>
        <path d={R.d} fill={`url(#${id})`} opacity={R.op} />
      </g>
    );
  };

  const cardStyle: CSSProperties = {
    position: "absolute",
    left: left0 + mx,
    ...(V ? { top: 220 + my } : { bottom: 96 - my }),
    width: cardW,
    boxSizing: "border-box",
    padding: `22px ${PAD}px 18px`,
    borderRadius: 18,
    background: bare ? undefined : `linear-gradient(160deg, ${mix(13, "rgba(16,11,8,0.92)")}, rgba(14,10,8,0.90))`,
    boxShadow: bare ? undefined : `0 0 0 1px ${mix(24, "transparent")} inset, 0 20px 50px rgba(0,0,0,0.45)`,
    fontFamily: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
    color: "#fff",
    overflow: "hidden",
    pointerEvents: "auto",
    transformOrigin: V ? "0 0" : "0 100%",
    opacity: cardOp.toFixed(3),
    transform: `translate(${(-36 * out).toFixed(1)}px,${(cy + 10 * out).toFixed(1)}px) scale(${(s * bhLerp(0.96, 1, bhCubicOut(cIn))).toFixed(4)})`,
    filter: filt,
  };

  return (
    <div
      className="hud"
      style={{ position: "absolute", left: 0, top: 0, width: W, height: H, pointerEvents: "none", zIndex: 30, opacity: 1 }}
    >
      {showRing && (
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <defs>
            {/* 人脸避让:羽化椭圆挖空,光环看起来在人物身后 */}
            <radialGradient
              id={`${uid}-hole`}
              cx={0}
              cy={0}
              r={1}
              gradientUnits="userSpaceOnUse"
              gradientTransform={`translate(${face.x} ${face.y}) scale(${face.rx} ${face.ry})`}
            >
              <stop offset="0" stopColor="#000" />
              <stop offset="0.8" stopColor="#000" />
              <stop offset="1" stopColor="#fff" />
            </radialGradient>
            <mask id={`${uid}-mask`} maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}>
              <rect width={W} height={H} fill="#fff" />
              <rect width={W} height={H} fill={`url(#${uid}-hole)`} />
            </mask>
            <radialGradient id={`${uid}-bloom`}>
              <stop offset="0" style={{ stopColor: pale, stopOpacity: 0.95 }} />
              <stop offset="0.18" style={{ stopColor: light, stopOpacity: 0.75 }} />
              <stop offset="0.5" style={{ stopColor: acc, stopOpacity: 0.28 }} />
              <stop offset="1" style={{ stopColor: deep, stopOpacity: 0 }} />
            </radialGradient>
            <radialGradient id={`${uid}-halo`}>
              <stop offset="0.55" style={{ stopColor: acc, stopOpacity: 0 }} />
              <stop offset="0.82" style={{ stopColor: mix(88, "white"), stopOpacity: 0.38 }} />
              <stop offset="0.9" style={{ stopColor: mix(45, "white"), stopOpacity: 0.55 }} />
              <stop offset="1" style={{ stopColor: acc, stopOpacity: 0 }} />
            </radialGradient>
            <filter id={`${uid}-soft`} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
            <filter id={`${uid}-glow`} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g mask={`url(#${uid}-mask)`}>
            <g transform={`translate(${f1(CX)} ${f1(CY)}) scale(${s.toFixed(4)})`}>
              <circle r={f1(bloomR)} fill={`url(#${uid}-bloom)`} opacity={bloomOp.toFixed(3)} />
              <circle r={f1(haloR)} fill={`url(#${uid}-halo)`} opacity={haloOp.toFixed(3)} />
              <g filter={`url(#${uid}-soft)`}>{BH_RAYS_B.map((r, i) => ray(r, `b${i}`, { tail: deep, mid: acc, head: light }))}</g>
              <g filter={`url(#${uid}-glow)`}>{BH_RAYS_A.map((r, i) => ray(r, `a${i}`, { tail: acc, mid: light, head: pale }))}</g>
              <circle
                r={f1(40 + 520 * bhExpoOut(r1x))}
                fill="none"
                style={{ stroke: mix(40, "white") }}
                strokeWidth={bhLerp(10, 0.5, bhQuartOut(r1x)).toFixed(2)}
                opacity={(r1x > 0 && r1x < 1 ? 1 - bhCubicIn(r1x) : 0).toFixed(3)}
              />
              <circle
                r={f1(30 + 380 * bhExpoOut(r2x))}
                fill="none"
                style={{ stroke: acc }}
                strokeWidth={bhLerp(18, 1, bhQuartOut(r2x)).toFixed(2)}
                opacity={(r2x > 0 && r2x < 1 ? 0.8 * (1 - r2x * r2x) : 0).toFixed(3)}
              />
              <g transform={`rotate(${((t * 14) % 360).toFixed(2)})`}>
                <circle
                  r={f1(bhLerp(180, 262, dIn) * bhLerp(1, 0.85, out))}
                  fill="none"
                  style={{ stroke: mix(70, "white") }}
                  strokeWidth={1.5}
                  strokeDasharray="2 14"
                  opacity={(0.7 * dIn * keep).toFixed(3)}
                />
              </g>
              <g filter={`url(#${uid}-glow)`}>
                {BH_SPARKS.map((sp, k) => {
                  const lt = t - sp.delay;
                  if (lt <= 0 || lt >= sp.life) return null;
                  const dist = (sp.v / sp.drag) * (1 - Math.exp(-sp.drag * lt)) + 40;
                  const lx = lt / sp.life;
                  const flick = 0.65 + 0.35 * Math.sin(lt * 38 + sp.ph);
                  return (
                    <circle
                      key={k}
                      cx={f1(Math.cos(sp.ang) * dist)}
                      cy={f1(Math.sin(sp.ang) * dist + 60 * lt * lt)}
                      r={(sp.size * (1 - lx * 0.6)).toFixed(2)}
                      style={{ fill: sp.white ? pale : light }}
                      opacity={((1 - bhCubicIn(lx)) * flick * keep).toFixed(3)}
                    />
                  );
                })}
              </g>
              <circle r={(coreR * keep).toFixed(2)} style={{ fill: mix(8, "white") }} filter={`url(#${uid}-soft)`} opacity={coreOp.toFixed(3)} />
            </g>
          </g>
          {/* 光环中心的拖动把手(透明):拖它改整卡偏移 */}
          <circle cx={f1(CX)} cy={f1(CY)} r={f1(90 * s)} fill="transparent" pointerEvents="all" style={{ cursor: "move" }} />
        </svg>
      )}

      {text && (
        <div
          data-fx-role="label"
          style={{
            position: "absolute",
            left: CX - txBox / 2,
            width: txBox,
            top: CY + (V ? 340 : 300) * s,
            transformOrigin: "50% 0",
            textAlign: "center",
            fontSize: tf,
            fontWeight: 800,
            lineHeight: 1.15,
            letterSpacing: "0.02em",
            lineBreak: "strict",
            color: "#fff",
            textShadow: `0 0 24px ${acc}, 0 2px 8px rgba(0,0,0,0.6)`,
            pointerEvents: "auto",
            opacity: (Math.min(1, txIn * 4) * keep).toFixed(3),
            transform: `scale(${(s * (1.5 - 0.5 * bhSpring(txIn, 6, 7.5)) * bhLerp(1, 0.9, out)).toFixed(4)})`,
            filter: filt,
          }}
        >
          {text}
        </div>
      )}

      {params.showMeter && (
        <div data-drag-x="meterX" data-drag-y="meterY" style={cardStyle}>
          {!bare && (
            <div
              style={{
                position: "absolute",
                top: -40,
                width: 90,
                height: 280,
                background: "linear-gradient(90deg, rgba(255,220,180,0), rgba(255,230,200,0.22), rgba(255,220,180,0))",
                transform: "rotate(18deg)",
                left: bhLerp(-160, cardW + 92, bhCubicInOut(gl)),
                opacity: gl > 0 && gl < 1 ? 1 : 0,
                pointerEvents: "none",
              }}
            />
          )}
          {enStr && (
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
              <span
                style={{
                  flex: "none",
                  width: 8,
                  height: 8,
                  marginTop: 7,
                  borderRadius: "50%",
                  background: acc,
                  boxShadow: `0 0 10px ${acc}`,
                }}
              />
              <span
                data-small-text="meterEn"
                style={{
                  fontFamily: '"SF Mono", Menlo, "Helvetica Neue", "PingFang SC", sans-serif',
                  fontSize: 18,
                  lineHeight: 1.2,
                  fontWeight: 600,
                  color: light,
                  whiteSpace: "normal",
                  overflowWrap: "break-word",
                  letterSpacing: `${bhLerp(0.8, 0.32, enX).toFixed(3)}em`,
                  opacity: enX.toFixed(3),
                }}
              >
                {enStr}
              </span>
            </div>
          )}
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 24, marginTop: 8, minHeight: 76 }}>
            <div
              data-small-text="meterZh"
              style={{
                minWidth: 0,
                fontSize: zf,
                fontWeight: 700,
                letterSpacing: "0.08em",
                lineHeight: 1.1,
                paddingBottom: 6,
                lineBreak: "strict",
                transform: `translateY(${(18 * (1 - zhX)).toFixed(1)}px)`,
                opacity: zhX.toFixed(3),
              }}
            >
              {zhStr}
            </div>
            <div
              style={{
                flex: "none",
                width: numW,
                textAlign: "right",
                fontFamily: '"SF Pro Display", "Helvetica Neue", Arial, sans-serif',
                fontVariantNumeric: "tabular-nums",
                fontSize: 76,
                fontWeight: 700,
                lineHeight: 1,
                letterSpacing: "-0.02em",
                color: mix(6, "white"),
                whiteSpace: "nowrap",
              }}
            >
              {Math.round(val)}
              <small style={{ fontSize: 32, fontWeight: 600, color: mix(85, "white"), marginLeft: 4, letterSpacing: 0 }}>%</small>
            </div>
          </div>
          <div style={{ position: "relative", marginTop: 16, height: 14, display: "flex", gap: 4 }}>
            {Array.from({ length: BH_SEG }, (_, i) => {
              const f = bhClamp(filled - i, 0, 1);
              const lead = f > 0 && filled - i < 1.6;
              const u = i / BH_SEG;
              return (
                <i
                  key={i}
                  style={{
                    flex: 1,
                    borderRadius: 2,
                    position: "relative",
                    background: bare ? "rgba(255,255,255,0.2)" : "rgba(255,255,255,0.10)",
                    boxShadow: lead ? `0 0 12px ${light}` : "none",
                  }}
                >
                  {f > 0 && (
                    <i
                      style={{
                        position: "absolute",
                        inset: 0,
                        borderRadius: 2,
                        background: `color-mix(in srgb, ${mix(85, "#000")} ${Math.round(100 * (1 - u))}%, ${mix(78, "white")})`,
                        opacity: (0.25 + 0.75 * f).toFixed(2),
                      }}
                    />
                  )}
                </i>
              );
            })}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: 7,
              fontFamily: '"SF Mono", Menlo, monospace',
              fontSize: 14,
              letterSpacing: "0.1em",
              color: mix(25, "white"),
              opacity: bare ? 0.88 : 0.5,
            }}
          >
            <span>0</span>
            <span>50</span>
            <span>100</span>
          </div>
        </div>
      )}
    </div>
  );
}

export const burstHaloDef: EffectDef<BurstHaloParams> = {
  id: "burst-halo",
  vTier: "half",
  name: "BurstHalo",
  description: "爆点光环 · 光环+放射线锚定人物,笑点必炸",
  tags: ["光效发光", "滚动计数"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    text: "笑点那句话",
    showRing: true,
    showMeter: true,
    meterEn: "PUNCH · DETECTED",
    meterZh: "爆发点已锁定",
    pct: 97,
    accent: "blue",
    meterX: 0,
    meterY: 0,
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    { key: "text", label: "爆点大字(空 = 只要光环)", type: "text" },
    { key: "showRing", label: "光环+放射线", type: "toggle" },
    { key: "showMeter", label: "爆点仪表小卡", type: "toggle" },
    { key: "meterEn", label: "仪表 kicker(英文)", type: "text" },
    { key: "meterZh", label: "仪表中文", type: "text" },
    { key: "pct", label: "锁定百分比", type: "range", min: 50, max: 100, step: 1, unit: "%" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    { key: "meterX", label: "仪表小卡 水平(也可直接拖它)", type: "range", min: -900, max: 900, step: 10, unit: "px" },
    { key: "meterY", label: "仪表小卡 垂直", type: "range", min: -700, max: 700, step: 10, unit: "px" },
    ...OFFSET_CONTROLS,
  ],
  Component: BurstHalo,
};

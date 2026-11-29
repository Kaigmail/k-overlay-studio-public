import { useId } from "react";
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
} from "./accent";

export interface WordFlankParams {
  /** 词块,| 分隔(1-4 块,依次落在 左→右→左下→右下) */
  words: string;
  /** 字色:gold 黄(参考款)/ accent 用点缀色 */
  tone?: "gold" | "accent";
  /** 逐块砸入间隔 */
  stepMs?: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 精修版:字背后一次性炸开的放射光 + 冲击环(full)/ 只要冲击环(ring)/ 不要(none) */
  burst?: "full" | "ring" | "none";
  /** 精修版:字旁弹出的闪烁星光 */
  stars?: boolean;
}

/** 四个夹脸槽位:人物在中间,词块一左一右(再往下错开) */
const SPOTS = [
  { x: "22%", y: "34%", r: -4 },
  { x: "78%", y: "36%", r: 4 },
  { x: "18%", y: "68%", r: 3 },
  { x: "82%", y: "70%", r: -3 },
];

/**
 * 巨字夹脸:一两个巨型大字一左一右"砸"在人物两侧
 * (如 字|幕、免|费),带果冻弹入和轻微歪斜——比 char-assemble 更闹、
 * 更综艺,适合点名关键词的搞笑/强调时刻。人物会被字压到时
 * 配剪映"智能抠像"把人叠回最上层。
 */
function WordFlankClassic({ params, playToken }: EffectProps<WordFlankParams>) {
  const entered = useEnter(playToken);
  const { words, tone, stepMs, accent } = params;
  const list = words
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);
  const step = stepMs ?? 320;

  return (
    <div
      className={`hud wfk ${entered ? "is-in" : ""} ${tone === "accent" ? "wfk--acc" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      {list.map((w, i) => (
        <div
          data-fx-role="label" className="wfk-word"
          key={i}
          style={{
            left: SPOTS[i].x,
            top: SPOTS[i].y,
            transitionDelay: `${i * step}ms`,
            ["--wfk-rot" as string]: `${SPOTS[i].r}deg`,
            ["--wfk-len" as string]: Array.from(w).length,
          }}
        >
          {w}
        </div>
      ))}
    </div>
  );
}

/* ================= 精修版:综艺巨字(逐帧动画,画面是 t 的纯函数) ================= */

const WF_EXIT = 0.4; // 最后 0.4 秒收走
const WF_YELLOW_TOP = "#FFF36B";
const WF_YELLOW = "#FFD60A";
const WF_YELLOW_BOT = "#FFC300";
const WF_ORANGE = "#FF8A00";
const WF_INK = "#1B1206";
const WF_MARGIN = 48; // 离画面边
/** 横版槽位:左 / 右 / 左下 / 右下,一高一低错落;默认位置全程不进人脸区 x720–1200、y80–700 */
const WF_SLOTS_H = [
  { cx: 370, cy: 400, tilt: -7, side: -1 },
  { cx: 1555, cy: 455, tilt: 6, side: 1 },
  { cx: 370, cy: 870, tilt: 4, side: -1 },
  { cx: 1555, cy: 900, tilt: -5, side: 1 },
];
/** 竖版:人物两侧只剩窄条,上排抬到头顶两侧(脸约在 y 600–1150),下排在胸前两侧 */
const WF_SLOTS_V = [
  { fx: 0.22, fy: 0.2, tilt: -7, side: -1 },
  { fx: 0.78, fy: 0.23, tilt: 6, side: 1 },
  { fx: 0.18, fy: 0.68, tilt: 4, side: -1 },
  { fx: 0.82, fy: 0.7, tilt: -5, side: 1 },
];
const WF_BOX_H = 560; // 横版每块排版宽(侧边空区约 600)
const WF_STARS: [number, number, number][] = [
  [-0.62, -0.58, 1],
  [0.6, -0.5, 0.7],
  [0.55, 0.62, 0.85],
];
const WF_STAR_D = "M0,-1 L0.22,-0.22 L1,0 L0.22,0.22 L0,1 L-0.22,0.22 L-1,0 L-0.22,-0.22 Z";

const wfClamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const wfLerp = (a: number, b: number, x: number) => a + (b - a) * x;
const wfOutCubic = (x: number) => 1 - Math.pow(1 - wfClamp(x), 3);
const wfInBack = (x: number) => {
  const v = wfClamp(x);
  const c = 1.6;
  return (c + 1) * v * v * v - c * v * v;
};
/** 阻尼弹簧:0→1,带过冲 */
const wfSpring = (x: number, freq: number, damp: number) => (x <= 0 ? 0 : 1 - Math.exp(-damp * x) * Math.cos(freq * x));

/** 字宽估算(单位 = 一个汉字宽):半角字母数字约 0.6,空格 0.3 */
function wfUnits(str: string) {
  let u = 0;
  for (const ch of Array.from(str)) u += ch === " " ? 0.3 : /[\x21-\x7e]/.test(ch) ? 0.6 : 1;
  return u;
}
/** 4 个字宽以内单行;再长断成两行:汉字逐字可断、英文单词不拆、行首不放标点,两行尽量等宽 */
function wfLines(text: string): string[] {
  const total = wfUnits(text);
  if (total <= 4) return [text];
  const tokens = text.match(/[A-Za-z0-9][A-Za-z0-9'’.\-]*|\s+|./gu) ?? [text];
  let best = -1;
  let bestD = Infinity;
  let acc = 0;
  for (let i = 1; i < tokens.length; i++) {
    acc += wfUnits(tokens[i - 1]);
    if (/^[\s,，。、!！?？;；:：)）」』》”’.…]/.test(tokens[i])) continue;
    if (/[(（「『《“‘]$/.test(tokens[i - 1])) continue;
    const d = Math.abs(acc - total / 2);
    if (d <= bestD) { // 等距时前一行多一个字(同原作 ceil(n/2))
      bestD = d;
      best = i;
    }
  }
  if (best < 0) return [text];
  return [tokens.slice(0, best).join("").trim(), tokens.slice(best).join("").trim()];
}
/** 字越多字号越小:最宽一行塞进 boxW;两行时封顶 250;整块高不超过 maxH;不小于 44 */
function wfLayout(text: string, boxW: number, maxH: number) {
  const lines = wfLines(text);
  const per = Math.max(1, ...lines.map(wfUnits));
  let size = Math.min(430, Math.floor(boxW / per));
  if (lines.length > 1) size = Math.min(size, 250);
  size = Math.min(size, maxH / (1 + 1.02 * (lines.length - 1)));
  size = Math.max(44, Math.floor(size));
  return { lines, size, lh: size * 1.02, per };
}

function WordFlankPlate({ params, playToken }: EffectProps<WordFlankParams>) {
  // 无底板:去掉垫在字后面的放射光条和冲击环;字本身(黑描边/立体层/投影)和星光保留,字加 BARE_SHADOW
  const bare = usePlateBare();
  const uid = useId().replace(/:/g, "");
  const extra = params as WordFlankParams & { scale?: number; __scale?: number; __start?: number; __end?: number; __t?: number };
  const t = useCardElapsed(extra, playToken);
  const spd = usePlateSpeed(); // 动画速度:每块的起点(stepMs)和起止秒数不动,入场/扫光/爆裂/星光/出场按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const dur = extra.__end != null && extra.__start != null ? extra.__end - extra.__start : Infinity;
  const step = (params.stepMs ?? 320) / 1000;
  const list = params.words
    .split("|")
    .map((w) => w.trim())
    .filter(Boolean)
    .slice(0, 4);
  // 字色:综艺黄(原作)/ 跟点缀色(渐变高光、立体层由点缀色调亮调暗)
  const acc = params.tone === "accent" ? ACCENT_VAR[params.accent] : null;
  const cTop = acc ? `color-mix(in srgb, ${acc} 50%, #fff)` : WF_YELLOW_TOP;
  const cMid = acc ?? WF_YELLOW;
  const cBot = acc ? `color-mix(in srgb, ${acc} 85%, #000)` : WF_YELLOW_BOT;
  const cExtr = acc ? `color-mix(in srgb, ${acc} 55%, #000)` : WF_ORANGE;
  const burst = bare ? "none" : (params.burst ?? "full");
  const showStars = params.stars !== false;

  return (
    <div
      className="hud is-in"
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        opacity: 1,
        ...offsetVars(params),
        transform: "translate(var(--hud-ox, 0px), var(--hud-oy, 0px))",
      }}
    >
      {list.map((text, i) => {
        const v = WF_SLOTS_V[i];
        const slot = vertical ? { cx: v.fx * SW, cy: v.fy * SH, tilt: v.tilt, side: v.side } : WF_SLOTS_H[i];
        // 排版宽/高:躲脸只按默认位置算(横版 560,竖版 = 槽位到画面边距离×2),拉大小按真实 scale 收住不出画;
        // 拖动不改字号只平移,平移到快出画(离画面边 48)时把这一块挡在边内(块从自己中心缩放)
        const baseBox = vertical ? 2 * (Math.min(slot.cx, SW - slot.cx) - WF_MARGIN) : WF_BOX_H;
        const boxW = Math.max(60, Math.min(baseBox, (2 * (Math.min(slot.cx, SW - slot.cx) - WF_MARGIN)) / s));
        const maxH = Math.max(60, (2 * (Math.min(slot.cy, SH - slot.cy) - WF_MARGIN)) / s);
        const L = wfLayout(text, boxW, maxH);
        const hw = (L.per * L.size * 0.5 + L.size * 0.09) * s;
        const hh = ((L.lh * (L.lines.length - 1) + L.size) * 0.5 + L.size * 0.09) * s;
        const keepIn = (c: number, h: number, S: number) => (S - 2 * WF_MARGIN < 2 * h ? S / 2 : wfClamp(c, WF_MARGIN + h, S - WF_MARGIN - h));
        const pushX = keepIn(slot.cx + ox, hw, SW) - (slot.cx + ox);
        const pushY = keepIn(slot.cy + oy, hh, SH) - (slot.cy + oy);
        const at = i * step;
        const lt = (t - at) * spd; // 自本块起点起的动作秒数(按 1 倍速计)
        const visible = t >= at && t < dur;

        // 入场:弹簧砸入 + 落地横向挤压 + 从反方向转正
        const sp = wfSpring(lt, 17, 7.5);
        const sc = wfLerp(0.15, 1, sp);
        const stretch = Math.exp(-6 * lt) * Math.sin(lt * 22) * 0.18;
        let sx = sc * (1 + stretch);
        let sy = sc * (1 - stretch);
        let rot = slot.tilt + (1 - wfOutCubic(lt / 0.5)) * (-slot.side * 18);
        const dy = (1 - sp) * -60;
        // 停留:呼吸 + 漂浮 + 轻摇,两块相位错开
        const breathe = 1 + 0.018 * Math.sin((t * spd + i * 0.7) * Math.PI * 2 * 0.9);
        const floatY = 6 * Math.sin((t * spd + i * 0.45) * Math.PI * 2 * 0.65);
        rot += 1.2 * Math.sin((t * spd + i) * Math.PI * 2 * 0.55);
        // 出场:两块错开 0.05s,向外侧甩出 + 缩小 + 旋转 + 淡出(没有结束时间就不退场)
        const exitStart = dur - (WF_EXIT - i * 0.05 + 0.05) / spd;
        let ex = 0;
        let exOp = 1;
        let exS = 1;
        if (t > exitStart) {
          const e = wfClamp(((t - exitStart) * spd) / (WF_EXIT - 0.05));
          exS = wfLerp(1, 0.35, wfOutCubic(e));
          sx *= exS;
          sy *= exS;
          ex = slot.side * 260 * wfInBack(e);
          rot += slot.side * 25 * e;
          exOp = 1 - Math.pow(e, 1.6);
        }
        const wy = dy + floatY;
        const wordOp = exOp * wfClamp(lt / 0.06);
        // 立体挤出层随入场"立起来"
        const depth = L.size * 0.035 * wfClamp(lt / 0.2);
        // 扫光:入场后 0.32s 划过一次,停留中段再划一次
        const sweep = (start: number, d: number) => {
          const p = (lt - start) / d;
          return p >= 0 && p <= 1 ? wfLerp(-1.2, 1.2, p) : null;
        };
        const swp = sweep(0.32, 0.45) ?? sweep(1.55, 0.55);
        const shineOff = (swp ?? 0) * boxW * 0.9;
        // 爆裂:放射楔形 + 冲击环从中心冲出后消散,半径封顶不伸进人脸区
        const bp = wfClamp(lt / 0.55);
        const bOp = bp < 1 ? (1 - bp) * (1 - bp) : 0;
        const R = L.size * 0.55;
        const MAXR = Math.min(300, boxW * 0.536);
        const inner = Math.min(MAXR * 0.7, R * wfLerp(0.35, 1.15, wfOutCubic(bp)));
        const outer = Math.min(MAXR / 1.12, R * wfLerp(0.6, 1.75, wfOutCubic(bp)));
        const rp = wfOutCubic(lt / 0.45);
        const totalH = L.lh * (L.lines.length - 1);
        const sw = Math.max(8, L.size * 0.045);
        const half = L.size * 0.5 * Math.max(1, L.per * 0.5);
        const fillId = `${uid}f${i}`;
        const shineId = `${uid}s${i}`;
        const textBase = { x: 0, textAnchor: "middle" as const, dominantBaseline: "central" as const, fontSize: L.size, fontWeight: 900 };

        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: slot.cx + pushX,
              top: slot.cy + pushY,
              width: 0,
              height: 0,
              transform: "scale(var(--hud-scale, 1))",
              opacity: visible ? 1 : 0,
            }}
          >
            <svg
              width={1}
              height={1}
              overflow="visible"
              style={{ position: "absolute", left: 0, top: 0, overflow: "visible", filter: bare ? BARE_SHADOW : undefined }}
              aria-hidden
            >
              <defs>
                <linearGradient id={fillId} x1={0} y1={0} x2={0} y2={1}>
                  <stop offset="0" style={{ stopColor: cTop }} />
                  <stop offset="0.55" style={{ stopColor: cMid }} />
                  <stop offset="1" style={{ stopColor: cBot }} />
                </linearGradient>
                <linearGradient id={shineId} gradientUnits="userSpaceOnUse" x1={shineOff - 300} y1={-260} x2={shineOff + 300} y2={260}>
                  <stop offset="0" stopColor="#fff" stopOpacity={0} />
                  <stop offset="0.42" stopColor="#fff" stopOpacity={0} />
                  <stop offset="0.5" stopColor="#fff" stopOpacity={0.85} />
                  <stop offset="0.58" stopColor="#fff" stopOpacity={0} />
                  <stop offset="1" stopColor="#fff" stopOpacity={0} />
                </linearGradient>
              </defs>
              {burst !== "none" && (
                <g transform={`rotate(${(slot.tilt * 2 + lt * 25).toFixed(2)})`} opacity={bOp * exOp}>
                  {burst === "full" &&
                    Array.from({ length: 12 }, (_, k) => {
                      const a = (k / 12) * Math.PI * 2;
                      const hw = k % 2 ? 0.05 : 0.085;
                      const len = k % 3 === 0 ? 1.12 : 1;
                      const pts = [
                        [Math.cos(a - hw * 0.4) * inner, Math.sin(a - hw * 0.4) * inner],
                        [Math.cos(a - hw) * outer * len, Math.sin(a - hw) * outer * len],
                        [Math.cos(a + hw) * outer * len, Math.sin(a + hw) * outer * len],
                        [Math.cos(a + hw * 0.4) * inner, Math.sin(a + hw * 0.4) * inner],
                      ]
                        .map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`)
                        .join(" ");
                      return <polygon key={k} points={pts} style={{ fill: k % 2 ? cMid : "#fff" }} stroke={WF_INK} strokeWidth={3} />;
                    })}
                  <circle r={Math.min(MAXR, R * wfLerp(0.5, 1.9, rp))} fill="none" style={{ stroke: cMid }} strokeWidth={wfLerp(16, 1, rp)} />
                </g>
              )}
              <g
                transform={`translate(${ex.toFixed(2)},${wy.toFixed(2)}) rotate(${rot.toFixed(3)}) scale(${(sx * breathe).toFixed(4)},${(sy * breathe).toFixed(4)})`}
                opacity={wordOp}
              >
                {L.lines.map((line, li) => {
                  const y = -totalH / 2 + li * L.lh;
                  return (
                    <g key={li}>
                      <text {...textBase} y={y} fill={WF_INK} stroke={WF_INK} strokeWidth={sw * 2.2} strokeLinejoin="round" opacity={0.55} transform={`translate(${(depth * 1.4).toFixed(2)},${(depth * 2.1).toFixed(2)})`}>
                        {line}
                      </text>
                      <text {...textBase} y={y} style={{ fill: cExtr }} stroke={WF_INK} strokeWidth={sw * 2} strokeLinejoin="round" transform={`translate(${(depth * 0.6).toFixed(2)},${depth.toFixed(2)})`}>
                        {line}
                      </text>
                      <text {...textBase} y={y} fill={`url(#${fillId})`} stroke={WF_INK} strokeWidth={sw * 2} strokeLinejoin="round" paintOrder="stroke">
                        {line}
                      </text>
                      <text {...textBase} y={y} fill={`url(#${shineId})`} opacity={swp == null ? 0 : 1}>
                        {line}
                      </text>
                    </g>
                  );
                })}
              </g>
              {showStars &&
                WF_STARS.map((p, k) => {
                  const d = lt - 0.12 - k * 0.07;
                  const a = wfSpring(d, 20, 8);
                  const tw = 0.75 + 0.25 * Math.sin(t * spd * 7 + k * 2.1);
                  const sz = Math.max(0, L.size * 0.11 * p[2] * a * tw * exS);
                  const px = ex + p[0] * half * 1.25 * exS;
                  const py = wy + p[1] * L.size * (L.lines.length * 0.55 + 0.25) * exS;
                  return (
                    <path
                      key={k}
                      d={WF_STAR_D}
                      fill="#fff"
                      stroke={WF_INK}
                      strokeWidth={0.09}
                      transform={`translate(${px.toFixed(2)},${py.toFixed(2)}) rotate(${(t * spd * 90 + k * 30).toFixed(2)}) scale(${sz.toFixed(4)})`}
                      opacity={d > 0 ? exOp * exOp : 0}
                    />
                  );
                })}
            </svg>
          </div>
        );
      })}
    </div>
  );
}

/** 醒目=垫底板 / 新动效·无底板时换成 WordFlankPlate(逐帧动画版);其余情况原卡原样 */
function WordFlank(props: EffectProps<WordFlankParams>) {
  return useEmph() === "plate" ? <WordFlankPlate {...props} /> : <WordFlankClassic {...props} />;
}

export const wordFlankDef: EffectDef<WordFlankParams> = {
  id: "word-flank",
  name: "WordFlank",
  description: "巨字夹脸 · 巨型大字一左一右砸在人物两侧(综艺感)",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    words: "大|字",
    tone: "gold",
    stepMs: 320,
    accent: "blue",
    burst: "full",
    stars: true,
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "words", label: "词块(| 分隔,1-4 块,落位 左→右→左下→右下;每块最多 8 字,字多自动缩小)", type: "text" },
    {
      key: "tone",
      label: "字色",
      type: "select",
      options: [
        { label: "综艺黄", value: "gold" },
        { label: "跟点缀色", value: "accent" },
      ],
    },
    { key: "stepMs", label: "逐块砸入间隔", type: "range", min: 0, max: 1500, step: 20, unit: "ms" },
    { key: "accent", label: "点缀色(字色选「跟点缀色」时生效)", type: "select", options: ACCENT_OPTIONS },
    {
      key: "burst",
      label: "背后爆裂(精修版)",
      type: "select",
      options: [
        { label: "放射光+冲击环", value: "full" },
        { label: "只要冲击环", value: "ring" },
        { label: "不要", value: "none" },
      ],
    },
    { key: "stars", label: "星光点缀(精修版)", type: "toggle" },
    ...OFFSET_CONTROLS,
  ],
  Component: WordFlank,
};

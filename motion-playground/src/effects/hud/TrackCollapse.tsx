import type { EffectDef, EffectProps } from "../types";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import { ACCENT_OPTIONS, ACCENT_SWATCH, ACCENT_VAR, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, THEME_OPTIONS } from "./accent";
import { clamp01, easeIn, easeOut, hash, secList, shake, spring } from "./libraryKinetic";

export interface TrackCollapseParams {
  theme: "dark" | "light";
  position: "left" | "center";
  /** 轨道名(| 分隔):手搓时要操心的那几件事 */
  tracks: string;
  /** 坍缩后那张卡上的字 */
  core: string;
  /** 卡上的矢量图标名(空 = 不显示) */
  coreIcon: string;
  /** 卡下面的小标 */
  coreTag: string;
  /** 落定金句(*关键词* 高亮,空 = 不显示) */
  line: string;
  /** 卡点(相对本卡 start,秒):挤压开始 | 收成一张卡 | 金句出现 */
  times: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
}

const DIAMONDS = 5;
const BITS = 18;
const LANE_W = 400;
const px = (v: number) => `${v.toFixed(1)}px`;

/**
 * 轨道坍缩:剪辑软件里一堆轨道 + 关键帧在忙(播放头来回扫、菱形逐个闪),
 * 到点被挤扁、关键帧迸飞,"啪"地收成一张发光的动效卡,落定后余震 + 呼吸,
 * 金句逐字亮起。讲「那一大堆手搓操作,说到底就是一个动效 / 一张卡」。
 * 全部按时间轴逐帧算,预览和导出同一时间点画面一致。
 */
function TrackCollapseClassic({ params, playToken }: EffectProps<TrackCollapseParams>) {
  const { position, core, coreIcon, coreTag, line, accent } = params;
  const t = useCardElapsed(params, playToken);
  const tracks = (params.tracks || "").split("|").map((s) => s.trim()).filter(Boolean);
  const n = Math.max(1, tracks.length);
  const [squeezeAt = 1.3, snapAt = 2.0, lineAt = 2.0] = secList(params.times);

  const S = t - squeezeAt; // 挤压之后
  const K = t - snapAt; // 收成卡之后
  const L = t - lineAt; // 金句之后
  const sq = easeIn(clamp01(S / Math.max(0.2, snapAt - squeezeAt)));

  // 面板进场 + 挤压时越抖越凶
  const enter = spring(t, 10, 14);
  const trem = S >= 0 && K < 0 ? shake(S, 2 + 10 * sq, 3, 0) : 0;
  const panelOp = K < 0 ? clamp01(t / 0.15) : 1 - clamp01(K / 0.08);
  const ROW_H = 58;
  const mid = ((n - 1) * ROW_H) / 2;
  // 播放头来回扫:挤压时越扫越快
  const sweep = (t * (1.6 + 5 * sq)) % 2;
  const head = sweep < 1 ? sweep : 2 - sweep;

  // 卡片落定
  const pop = K >= 0 ? spring(K, 11, 18) : 0;
  const breath = K > 0.6 ? 1 + 0.018 * Math.sin((K - 0.6) * 2.6) : 1;
  const cardShake = K >= 0 ? shake(K, 14, 5, 8) : 0;

  const lineParts = (line || "").split(/(\*[^*]+\*)/).filter(Boolean);
  let ci = 0;

  return (
    <div
      data-fx-role="group"
      className={`hud tcl hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="tcl-stage">
        {panelOp > 0 && (
          <div
            className="tcl-panel"
            style={{
              opacity: panelOp,
              transform: `translate(${px((1 - enter) * -120 + trem)}, ${px(shake(S, sq * 6, 7, 0))}) scale(${(1 - 0.35 * sq).toFixed(3)}, ${(1 - 0.72 * sq).toFixed(3)})`,
              boxShadow: sq > 0 ? `0 0 ${px(60 * sq)} color-mix(in srgb, var(--hud-acc) ${Math.round(50 * sq)}%, transparent)` : undefined,
            }}
          >
            <div className="tcl-bar">剪辑软件 · 一条条手搓</div>
            <div className="tcl-rows">
              {tracks.map((name, j) => {
                const e = t - 0.12 - j * 0.09;
                const rowIn = spring(Math.max(0, e), 12, 16);
                const y = (mid - j * ROW_H) * sq; // 往中线挤
                return (
                  <div
                    key={j}
                    className="tcl-row"
                    style={{ opacity: clamp01(e / 0.12), transform: `translate(${px((1 - rowIn) * -60)}, ${px(y)})` }}
                  >
                    <span data-fx-role="label" className="tcl-name" style={{ opacity: 1 - sq }}>{name}</span>
                    <span className="tcl-lane" style={{ width: LANE_W }}>
                      <span
                        className="tcl-clip"
                        style={{ left: px(10 + hash(j + 2) * 60), width: px(LANE_W * (0.55 + hash(j + 7) * 0.3)) }}
                      />
                      {Array.from({ length: DIAMONDS }, (_, m) => {
                        const x = 24 + (m + hash(j * 7 + m) * 0.6) * ((LANE_W - 60) / DIAMONDS);
                        const hit = Math.abs(head * LANE_W - x) < 26 && S < 0.4;
                        const flyK = S - m * 0.03 - j * 0.02;
                        if (flyK > 0.05) return null; // 挤压时迸飞,交给下面的碎屑
                        return (
                          <i
                            key={m}
                            data-fx-role="mark"
                            className={`tcl-kf ${hit ? "is-hit" : ""}`}
                            style={{ left: px(x), transform: `translate(-50%, -50%) rotate(45deg) scale(${hit ? 1.45 : 1})` }}
                          />
                        );
                      })}
                    </span>
                  </div>
                );
              })}
              {S < 0.9 && <span className="tcl-head" style={{ left: px(150 + head * LANE_W) }} />}
            </div>
          </div>
        )}

        {/* 关键帧碎屑:挤压开始迸出去,落进重力 */}
        {S >= 0 && K < 0.5 && (
          <div className="tcl-fx" aria-hidden>
            {Array.from({ length: BITS }, (_, m) => {
              const k = S - hash(m + 11) * 0.25;
              if (k < 0) return null;
              const th = hash(m + 3) * Math.PI * 2;
              const v = 260 + hash(m + 17) * 520;
              return (
                <i
                  key={m}
                  className="tcl-bit"
                  style={{
                    opacity: 1 - clamp01(k / 0.9),
                    transform: `translate(${px(Math.cos(th) * v * k)}, ${px(Math.sin(th) * v * k + 900 * k * k)}) rotate(${(45 + hash(m) * 540 * k).toFixed(1)}deg)`,
                  }}
                />
              );
            })}
          </div>
        )}

        {K >= 0 && (
          <>
            {K < 0.6 && (
              <i
                className="tcl-ring"
                style={{
                  width: px(80 + 520 * easeOut(clamp01(K / 0.6))),
                  height: px(80 + 520 * easeOut(clamp01(K / 0.6))),
                  opacity: 1 - clamp01(K / 0.6),
                  borderWidth: px(2 + 8 * (1 - clamp01(K / 0.6))),
                }}
              />
            )}
            <div
              data-fx-role="label"
              className="tcl-card"
              style={{
                transform: `translate(-50%, -50%) translate(${px(cardShake)}, 0) scale(${(Math.max(0.05, pop) * breath).toFixed(3)})`,
                boxShadow: `0 0 ${px(40 + 22 * Math.sin(K * 2.6))} color-mix(in srgb, var(--hud-acc) 55%, transparent), inset 0 0 0 3px var(--hud-acc)`,
              }}
            >
              {coreIcon && (
                <span className="tcl-card-icon" style={{ transform: `rotate(${(Math.sin(K * 3) * 10).toFixed(1)}deg)` }}>
                  <VecIcon name={coreIcon} size={54} />
                </span>
              )}
              <span className="tcl-card-text">{core}</span>
              {coreTag && <span className="tcl-card-tag" style={{ opacity: clamp01((K - 0.25) / 0.2) }}>{coreTag}</span>}
            </div>
          </>
        )}
      </div>

      {lineParts.length > 0 && L >= 0 && (
        <div className="tcl-line">
          {lineParts.map((part, i) => {
            const hot = part.startsWith("*") && part.endsWith("*");
            const chars = Array.from(hot ? part.slice(1, -1) : part);
            return (
              <span key={i} className={hot ? "tcl-hot" : undefined}>
                {chars.map((ch, j) => {
                  const e = L - (ci++) * 0.045;
                  const p = spring(Math.max(0, e), 12, 16);
                  return (
                    <span
                      key={j}
                      data-fx-role="label"
                      className="tcl-ch"
                      style={{ opacity: clamp01(e / 0.1), transform: `translateY(${px((1 - p) * 26)})` }}
                    >
                      {ch}
                    </span>
                  );
                })}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── 垫底板版「轨道坍缩」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   同一个容器贯穿全程:轨道面板(时间码 + 刻度 + 轨道错峰长出、播放头来回扫、关键帧被扫亮、片段微抖)
   → 挤压(纵向压扁、横向收拢,片段由灰变强调色,菱形逐个被吸向中心,汇成一条光芯)
   → 落点(短闪光,光条弹簧回弹撑开成卡;图标旋转弹入,标题由虚变实,小标字距收拢)→ 呼吸 + 小星点闪烁
   → 最后 0.4s 整体左移、微缩、模糊淡出。全部画面是 t 的纯函数;只用行内样式 / SVG 属性 */
const KC = {
  W0: 480, // 轨道面板宽
  WB: 300, HB: 104, // 挤压后的光条
  WC: 344, HC: 200, // 最终卡片(短内容时)
  laneX: 128, // 轨道起点(离面板左缘)
  rowY0: 58, rowGap: 60, rowH: 46,
  lblFs: 19,
  titleFs: 84, subFs: 18,
  lineFs: 52,
  OUTLEN: 0.4, // 最后 0.4 秒收走
};
const K_FACE_X = 700; // 横版人脸左缘约 720,左锚卡右缘不越过这条线
const K_V_MARGIN = 48; // 竖版左右 / 拖动后离画面边至少留的边
const K_SAFE = 0.96;
const K_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const K_MONO = '"SF Mono", Menlo, monospace';

/* 每条轨道的片段 [起点, 长度] 和关键帧位置(按轨道宽的比例):按轨道序号用哈希现排,
   条数任意都不重样;疏密照参考作品(2~3 段片段、4~8 个关键帧) */
function kTrack(r: number) {
  const h = (k: number) => kHash(r * 17.3 + k * 3.7 + 1);
  const nc = h(1) < 0.55 ? 3 : 2;
  const ws = Array.from({ length: nc }, (_, i) => 0.6 + h(2 + i));
  const a0 = h(6) * 0.1;
  const gap = 0.04;
  const span = 1 - a0 - (nc - 1) * gap - h(7) * 0.06;
  const sum = ws.reduce((a, b) => a + b, 0);
  let x = a0;
  const clips = ws.map((wv) => {
    const c = [x, (span * wv) / sum];
    x += c[1] + gap;
    return c;
  });
  const nk = 4 + Math.floor(h(8) * 5);
  const keys = Array.from({ length: nk }, (_, i) => kClamp((i + 0.5 + (h(10 + i) - 0.5) * 0.7) / nk, 0.06, 0.94));
  return { clips, keys };
}

// ---------- 工具(原样照搬) ----------
const kClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const kLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const kProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : kClamp((t - a) / (b - a), 0, 1)); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const kOutCubic = (k: number) => 1 - Math.pow(1 - k, 3);
const kInOutCubic = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const kInCubic = (k: number) => k * k * k;
const kOutBack = (k: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
};
const kSpring = (u: number, w: number, z: number) => (u <= 0 ? 0 : 1 - Math.exp(-z * u) * Math.cos(w * u));
const kHash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
type RGB = [number, number, number];
const kRgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${kClamp(a, 0, 1).toFixed(3)})`;
const kHex = (c: RGB) => `rgb(${c.map((v) => Math.round(v)).join(",")})`;

/** 强调色 → 基色 / 亮色 / 更亮 / 深色 / 光芯白;没选色时用参考作品的那套橙,其他按同样比例推出来 */
function kPalette(accent: string) {
  if (!accent) {
    return { base: [255, 128, 32] as RGB, light: [255, 176, 96] as RGB, deep: [255, 122, 26] as RGB, white: [255, 242, 224] as RGB, glow: [255, 150, 60] as RGB, sub: [255, 138, 43] as RGB };
  }
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#f0a24f";
  const n = parseInt(hex.slice(1), 16);
  const base: RGB = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const mix = (k: number): RGB => base.map((v) => Math.round(v + (255 - v) * k)) as RGB;
  return { base, light: mix(0.35), deep: base.map((v) => Math.round(v * 0.92)) as RGB, white: mix(0.88), glow: mix(0.2), sub: mix(0.08) };
}

/* ---------- 排版:先换行(最多两行,自然断开)再缩字号 ---------- */
type KChar = { c: string; key: boolean };
const kIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const kIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 估算字宽(em):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,其余 0.4 */
const kEm = (c: string) => (kIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const kLineW = (cs: KChar[], fs: number, ls: number) => cs.reduce((w, ch) => w + (kEm(ch.c) + ls) * fs, 0);
const kTrim = (cs: KChar[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a].c === " ") a++;
  while (b > a && cs[b - 1].c === " ") b--;
  return cs.slice(a, b);
};
const kChars = (s: string): KChar[] => Array.from(s).map((c) => ({ c, key: false }));
/** *关键词* → 带高亮标记的字 */
const kMarked = (s: string): KChar[] => {
  const out: KChar[] = [];
  s.split(/(\*[^*]+\*)/).filter(Boolean).forEach((seg) => {
    const key = seg.length > 2 && seg.startsWith("*") && seg.endsWith("*");
    Array.from(key ? seg.slice(1, -1) : seg).forEach((c) => out.push({ c, key }));
  });
  return out;
};
/** 断成两行:不拆英文单词、行首不放标点、尽量不拆关键词,挑两行最均衡的位置 */
function kSplit2(cs: KChar[]): [KChar[], KChar[]] | null {
  const w = cs.map((ch) => kEm(ch.c));
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1].c;
    const b = cs[i].c;
    const cost = Math.max(acc, total - acc) * (cs[i - 1].key && cs[i].key ? 1.25 : 1) * (a === " " || b === " " ? 0.97 : 1) * (cs[i - 1].key !== cs[i].key ? 0.8 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (kIsWord(a) && kIsWord(b)) continue;
    const nb = cs.slice(i).find((ch) => ch.c !== " ")?.c ?? b; // 断点后空格会被裁掉,看第一个实字
    if (/[，。、！？：；,.!?:;）)」』》·]/.test(nb)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  if (!pick) return null;
  return [kTrim(cs.slice(0, pick.at)), kTrim(cs.slice(pick.at))];
}
/** 兜底:下限字号两行还放不下,按宽度贪心折行(英文单词整个挪到下一行) */
function kGreedy(cs: KChar[], fs: number, ls: number, maxW: number) {
  const units: KChar[][] = [];
  cs.forEach((ch, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && kIsWord(cs[i - 1].c) && kIsWord(ch.c)) last.push(ch);
    else units.push([ch]);
  });
  const lines: KChar[][] = [];
  let cur: KChar[] = [];
  units.forEach((u) => {
    if (cur.length && kLineW([...cur, ...u], fs, ls) > maxW) {
      lines.push(kTrim(cur));
      cur = u[0].c === " " ? [] : [...u];
    } else cur.push(...u);
  });
  if (cur.length) lines.push(kTrim(cur));
  return lines.filter((l) => l.length);
}
/** 定字号和断行:单行原字号 → 单行缩到 oneMin → 两行(从原字号往下缩到 min) → min 字号多行兜底 */
function kFit(cs0: KChar[], maxW: number, base: number, oneMin: number, min: number, ls: number) {
  const cs = kTrim(cs0);
  for (let fs = base; fs >= oneMin; fs--) if (kLineW(cs, fs, ls) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? kSplit2(cs) : null;
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(kLineW(two[0], fs, ls), kLineW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: kGreedy(cs, min, ls, maxW) };
}

/** 整块(缩放前)允许的最大宽:横版左锚右缘不过人脸线,竖版 / 拖动后只防出画。
 *  人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:拉大就真变大,拖开宽度锁住只平移;出画按真实 scale 算 */
function kMaxWidth(vertical: boolean, position: string, s0: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  const s = Math.max(0.2, s0);
  if (position !== "left") return (SW - 2 * K_V_MARGIN - 2 * Math.abs(ox)) / s; // 居中:整块不出画
  const within = (o: number, limit: number, k = s) => (SW - limit - 120 - o) / k; // 左锚 left:120,缩放原点在左
  if (vertical) return within(ox, K_V_MARGIN);
  return Math.min(within(0, SW - K_FACE_X, 1), within(ox, K_V_MARGIN));
}

const TWINK_D = "M0-10 C1-3 3-1 10 0 C3 1 1 3 0 10 C-1 3 -3 1 -10 0 C-3-1 -1-3 0-10Z";
const TWINKS: [number, number, number][] = [[-40, -36, 0.0], [34, -34, 0.22], [-30, 30, 0.4]];

/** 照搬 place():左上角定位 + 宽高 + 透明度 + 附加变换 */
function kPlace(x: number, y: number, w: number | null, h: number | null, o: number, extra = ""): React.CSSProperties {
  return {
    position: "absolute", left: 0, top: 0,
    transform: `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)${extra}`,
    width: w == null ? undefined : Math.max(0, w),
    height: h == null ? undefined : Math.max(0, h),
    opacity: kClamp(o, 0, 1),
  };
}

function TrackCollapsePlate({ params, playToken }: EffectProps<TrackCollapseParams>) {
  // 新动效·无底板:去掉面板/卡身的深色底、投影和外辉光、白色内描边;轨道、片段、关键帧、播放头、光芯、卡的强调色描边照留,灰字调亮
  const bare = usePlateBare();
  const { position, core, coreIcon, coreTag, line, accent } = params;
  const t0 = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:times 三个卡点不动,各段动作本身按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string };
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const t = Math.max(0, Math.min(DUR, t0));
  const tt = t * spd; // 常驻循环(抖动/扫描/呼吸)的时钟
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度);kProg 用起止点
  const P = (a: number, o: number, d: number) => kProg(t, a + o / spd, a + (o + d) / spd);
  // 卡点 a 之后动作内部的流逝秒数(按 1 倍速计)
  const D = (a: number, o = 0) => (t - a) * spd - o;
  const pal = kPalette(accent);
  const ORANGE = pal.base;

  const names = (params.tracks || "").split("|").map((s) => s.trim()).filter(Boolean);
  const n = Math.max(1, names.length);
  // 轨道错峰:参考作品每条晚 0.07s;条数多时压缩间隔,保证都在挤压前长齐
  const step = n > 1 ? Math.min(0.07, 0.35 / (n - 1)) : 0.07;
  const [A0 = 1.3, B0 = 1.95, C0 = 1.95] = secList(params.times);
  const A = Math.max(0.3, A0); // 挤压开始
  const B = Math.max(A + 0.2, B0); // 收成卡
  const LT = Math.max(B + 0.3, C0); // 金句:卡和小标落定之后才出

  // ── 排版 ──
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const maxW = kMaxWidth(vertical, position, cardScale, params.offsetX ?? 0) * K_SAFE;
  const W0 = KC.W0;
  // 轨道名列:放得下就照参考 128 宽;长名字把列放宽(轨道变短),再长就两行、最后才缩字
  const lblLS = 0.02;
  const lblNeed = Math.max(...names.map((s) => kLineW(kChars(s), KC.lblFs, lblLS)), 0);
  const lblMax = 170;
  const laneX = Math.round(kClamp(22 + lblNeed + 16, KC.laneX, 22 + lblMax + 16));
  const lblFits = names.map((s) => kFit(kChars(s), lblMax, KC.lblFs, KC.lblFs, 18, lblLS));
  const LANE_W = W0 - laneX - 20;
  // 极长轨道名兜底折成三行以上时,行距跟着放大,字不叠到下一条轨道
  const lblExtra = Math.max(0, ...lblFits.map((f) => f.lines.length - 2)) * 21;
  const ROW_GAP = KC.rowGap + lblExtra;
  const ROW_H = KC.rowH + lblExtra;
  const H0 = KC.rowY0 + (n - 1) * ROW_GAP + ROW_H + 24;
  const CX = W0 / 2;
  const CY = H0 / 2;
  const L0 = 0;
  const T0 = 0;
  const LANE_X = L0 + laneX;
  const ROW_Y0 = T0 + KC.rowY0;

  // 卡片:图标 + 标题(太长先两行再缩),下面小标
  const hasIcon = !!(coreIcon && coreIcon.trim());
  const iconW = hasIcon ? 64 + 14 : 0;
  const titleLS = 0.08;
  const cardMax = Math.min(W0, maxW);
  const titleFit = kFit(kChars(core || ""), cardMax - 72 - iconW, KC.titleFs, 64, 44, titleLS);
  const tFs = titleFit.fs;
  const tLH = tFs * 1.05;
  const titleW = Math.max(...titleFit.lines.map((l) => kLineW(l, tFs, titleLS)), 0) - titleLS * tFs;
  const titleH = tFs + (titleFit.lines.length - 1) * tLH;
  const hasSub = !!(coreTag && coreTag.trim());
  const subFit = hasSub ? kFit(kChars(coreTag), cardMax - 48, KC.subFs, KC.subFs, 18, 0.28) : null;
  const subW = subFit ? Math.max(...subFit.lines.map((l) => kLineW(l, subFit.fs, 0.28))) - 0.28 * subFit.fs : 0;
  const subH = subFit ? subFit.lines.length * subFit.fs * 1.3 : 0;
  const groupW = iconW + titleW;
  const WC = Math.round(kClamp(Math.max(KC.WC, groupW + 88, subW + 60), KC.WC, Math.max(KC.WC, cardMax)));
  const blockH = titleH + (subFit ? 20 + subH : 0);
  const HC = Math.round(Math.max(KC.HC, blockH + 79));
  const titleTop = CY - blockH / 2;
  const groupL = CX - groupW / 2;
  const titleL = groupL + iconW;
  const sxC = groupL + 32; // 星花中心
  const syC = titleTop + titleH / 2;
  const subTop = titleTop + titleH + 20;

  // 金句(参考作品没有;有就照标题「由虚变实」的手法逐字出,放在卡下)
  const lineCs = kMarked((line || "").trim());
  const hasLine = kTrim(lineCs).length > 0;
  const lineMax = Math.min(maxW, 580);
  const lineFit = hasLine ? kFit(lineCs, lineMax, KC.lineFs, 40, 30, 0.02) : null;
  const lineLH = lineFit ? lineFit.fs * 1.25 : 0;
  const lineW = lineFit ? Math.max(...lineFit.lines.map((l) => kLineW(l, lineFit.fs, 0.02))) : 0;
  const lineTop = CY + HC / 2 + 30;
  const lineL = kClamp(CX - lineW / 2, Math.min(0, lineMax - lineW), Math.max(0, lineMax - lineW));

  // 整块尺寸 / 缩放:宽放不下、高出画时整体缩小
  const boxW = W0;
  const boxH = H0;
  const stageH = vertical ? 1920 : 1080;
  const fullH = Math.max(H0, lineFit ? lineTop + lineFit.lines.length * lineLH : 0);
  const zW = maxW < boxW ? maxW / boxW : 1;
  const zH = fullH * cardScale > stageH - 48 ? (stageH - 48) / (fullH * cardScale) : 1;
  // 横版居中:默认位置会正压在脸上,整块往下挪到人脸区(y≈700)以下;放不下再缩。拖动(offsetY)照常叠加
  // 人脸区只按默认大小(scale=1)算:拉大就真变大,下缘快出画时整块往上收(盖到脸是用户自己选的)
  const lowCenter = !vertical && position === "center";
  const zLow = lowCenter && fullH > 1080 - 24 - 712 ? (1080 - 24 - 712) / fullH : 1;
  const z = Math.min(zW, zH, zLow);
  const lowTop = Math.max(24, Math.min(712, 1080 - 24 - fullH * z * cardScale));
  const lowShift = lowCenter ? (lowTop - (540 - (boxH * z * cardScale) / 2)) / cardScale : 0;

  // ── 阶段量(照搬) ──
  const enter = kOutCubic(P(0, 0, 0.45));
  const sq = kInOutCubic(kProg(t, A, B)); // 挤压 0→1
  const u = D(B); // 卡片阶段时间(按 1 倍速计)
  const pop = t >= B ? kSpring(u, 15, 7) : 0; // 光条→卡片 弹开
  const ex = fin ? kInCubic(kProg(t, DUR - KC.OUTLEN / spd, DUR)) : 0; // 收走
  const busy = 1 - sq;

  const rootX = kLerp(-36, 0, enter) - 46 * ex;
  const rootS = 1 - 0.07 * ex;

  // shell:面板 → 光条 → 卡片
  let w: number, h: number, rad: number;
  if (t < B) {
    w = kLerp(W0, KC.WB, sq);
    h = kLerp(H0, KC.HB, sq);
    rad = kLerp(18, 28, sq);
  } else {
    w = kLerp(KC.WB, WC, pop);
    h = kLerp(KC.HB, HC, pop);
    rad = kLerp(28, 22, kClamp(pop, 0, 1));
  }
  const cardOn = t >= B ? kClamp(u / 0.25, 0, 1) : 0;
  const heat = Math.max(sq * sq, cardOn); // 越收越热
  const breathe = t >= B ? 0.5 + 0.5 * Math.sin(u * 6.5) : 0;
  const warm: RGB = ORANGE.map((v) => Math.round(v * 0.27)) as RGB;

  // 落点闪光
  const flash = t >= B - 0.15 / spd ? Math.exp(-Math.pow(D(B, 0.02) / 0.12, 2)) : 0;
  const gs = 200 + 260 * flash;

  // 轨道内容:相对中心坐标挤压
  const kx = 1 - 0.72 * sq;
  const ky = 1 - sq;
  const sx = (x: number) => CX + (x - CX) * kx;
  const sy = (y: number) => CY + (y - CY) * ky;
  const rowsAlpha = 1 - kProg(sq, 0.55, 0.92);
  const hdrAlpha = enter * (1 - kProg(sq, 0, 0.45));

  const frames = Math.floor(tt * 30) + 12 * 30 + 8;
  const ff = frames % 30;
  const ss = Math.floor(frames / 30) % 60;
  const tcText = `00:00:${ss < 10 ? "0" : ""}${ss}:${ff < 10 ? "0" : ""}${ff}`;

  const ph = 0.04 + 0.92 * (0.5 - 0.5 * Math.cos(Math.max(0, D(0, 0.35)) * 3.4));
  const phX = LANE_X + LANE_W * ph;

  const coreA = kProg(sq, 0.35, 0.9) * (1 - kClamp(u / 0.08, 0, 1));
  const cw2 = kLerp(120, 250, kProg(sq, 0.35, 1)) * (1 + 0.15 * flash);

  // 卡片内容
  const sIn = kOutBack(P(B, 0.02, 0.35));
  const sRot = kLerp(-120, 0, kOutCubic(P(B, 0.02, 0.43))) + (D(B) > 0.45 ? Math.sin((D(B) - 0.45) * 3) * 6 : 0);
  const sPulse = 1 + 0.06 * breathe;
  const tIn = P(B, 0.07, 0.34);
  const tS = kLerp(0.72, 1, kOutBack(tIn));
  const bIn = kOutCubic(P(B, 0.23, 0.32));

  const textFilter = bare ? BARE_SHADOW : undefined;
  const dimTc = bare ? 0.88 : 0.55;
  const tickA = bare ? 0.5 : 0.22;
  const laneBg = bare ? "rgba(255,255,255,.16)" : "rgba(255,255,255,.05)";

  let lineIdx = 0;
  return (
    <div
      data-fx-role="group"
      className={`hud hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1 }}
    >
      <div style={{ position: "relative", width: boxW * z, height: boxH * z, fontFamily: K_FONT, transform: lowShift ? `translateY(${lowShift.toFixed(2)}px)` : undefined }}>
        <div
          style={{
            position: "absolute", left: 0, top: 0, width: boxW, height: boxH,
            transformOrigin: "0 0", transform: z < 1 ? `scale(${z.toFixed(4)})` : undefined,
          }}
        >
          {/* 根:进场位移 + 收走(左移、微缩、模糊淡出) */}
          <div
            style={{
              position: "absolute", left: 0, top: 0, width: boxW, height: boxH,
              transformOrigin: `${CX}px ${CY}px`,
              transform: `translate(${rootX.toFixed(2)}px,0) scale(${rootS.toFixed(4)})`,
              opacity: enter * (1 - ex),
              filter: ex > 0 ? `blur(${(6 * ex).toFixed(2)}px)` : undefined,
            }}
          >
            {/* shell:面板 → 光条 → 卡片 */}
            <div
              style={{
                ...kPlace(CX - w / 2, CY - h / 2, w, h, 1),
                borderRadius: rad, overflow: "hidden",
                boxShadow: bare ? undefined : `0 24px 60px rgba(0,0,0,.45), 0 0 ${(20 + 34 * heat + 12 * breathe).toFixed(1)}px ${kRgba(ORANGE, 0.35 * heat + 0.12 * breathe * cardOn)}`,
              }}
            >
              <div
                style={{
                  position: "absolute", inset: 0, borderRadius: "inherit",
                  background: bare
                    ? undefined
                    : `radial-gradient(120% 140% at 30% 0%, ${kRgba(warm, 0.55 * heat)}, rgba(0,0,0,0) 60%),linear-gradient(160deg, rgba(24,21,19,.9), rgba(12,11,10,.92))`,
                  boxShadow: bare
                    ? `inset 0 0 0 2px ${kRgba(ORANGE, 0.75 * heat)}`
                    : `inset 0 0 0 1.5px ${kRgba(ORANGE, 0.12 + 0.6 * heat)},inset 0 1px 0 rgba(255,255,255,.08)`,
                }}
              />
            </div>

            {/* 落点闪光 */}
            {flash > 0.002 && (
              <div
                style={{
                  ...kPlace(CX - gs / 2, CY - gs / 2, gs, gs, 0.85 * flash),
                  borderRadius: "50%", mixBlendMode: "screen", zIndex: 2,
                  background: `radial-gradient(circle, ${kRgba(pal.glow, 0.55)}, ${kRgba(pal.deep, 0.15)} 45%, ${kRgba(pal.deep, 0)} 70%)`,
                }}
              />
            )}

            {/* 轨道内容层(不随 shell 裁切,挤压时汇聚) */}
            <div style={{ position: "absolute", left: 0, top: 0, width: boxW, height: boxH, filter: textFilter, zIndex: 1 }}>
              <div
                style={{
                  ...kPlace(sx(L0 + 22), sy(T0 + 16), null, null, hdrAlpha),
                  fontFamily: K_MONO, fontSize: 15, color: `rgba(255,255,255,${dimTc})`, letterSpacing: ".06em", whiteSpace: "nowrap",
                }}
              >
                {tcText}
              </div>
              {Array.from({ length: 18 }, (_, i) => {
                const x = LANE_X + i * (LANE_W / 17);
                const th = i % 4 === 0 ? 12 : 6;
                return <div key={`k${i}`} style={{ ...kPlace(sx(x), sy(T0 + 40 - th), 1, th * ky, hdrAlpha), background: `rgba(255,255,255,${tickA})` }} />;
              })}

              {names.map((_, r) => {
                const tr = kTrack(r);
                const rIn = kOutCubic(P(0, 0.08 + r * step, 0.4));
                const y = ROW_Y0 + r * ROW_GAP;
                const jitter = busy * Math.sin(tt * (7 + r * 1.7) + r * 2.1) * 3; // 忙乱的小抖动
                const lA = rIn * (1 - kProg(sq, 0, 0.25));
                const fit = lblFits[r];
                const lLH = fit.lines.length > 1 ? Math.round(fit.fs * 1.15) : 48;
                const lblH = fit.lines.length > 1 ? fit.lines.length * lLH : ROW_H + 2;
                const hot = kClamp(sq * 1.3, 0, 1);
                const baseC: RGB = [62 + (r % 4) * 4, 64, 72 - (r % 4) * 2];
                const col: RGB = [kLerp(baseC[0], ORANGE[0], hot), kLerp(baseC[1], ORANGE[1], hot), kLerp(baseC[2], ORANGE[2], hot)];
                const colS = col.map(Math.round) as RGB;
                return (
                  <div key={`r${r}`}>
                    {/* 标签:先淡出并左移 */}
                    <div
                      data-fx-role="label"
                      style={{
                        ...kPlace(L0 + 22 - 18 * (1 - rIn) - 30 * sq, sy(y - 1) + (ROW_H + 2 - lblH) / 2, null, null, lA),
                        color: "rgba(255,255,255,.92)", fontSize: fit.fs, fontWeight: 600, whiteSpace: "nowrap",
                        lineHeight: `${lLH}px`, letterSpacing: ".02em",
                      }}
                    >
                      {fit.lines.map((l, li) => (
                        <div key={li}>{l.map((ch) => ch.c).join("")}</div>
                      ))}
                    </div>
                    {/* 轨道底 */}
                    <div style={{ ...kPlace(sx(LANE_X), sy(y), LANE_W * kx, ROW_H * kLerp(1, 0.25, sq), rIn * rowsAlpha), borderRadius: 8, background: laneBg }} />
                    {/* 片段:从左长出,挤压时缩向中心,越来越热 */}
                    {tr.clips.map((c, ci) => {
                      const grow = kOutCubic(P(0, 0.15 + r * step + ci * 0.05, 0.45));
                      const x = LANE_X + LANE_W * c[0] + 2 + (ci === 1 ? jitter : 0);
                      const cw = (LANE_W * c[1] - 4) * grow;
                      return (
                        <div
                          key={`c${ci}`}
                          style={{
                            ...kPlace(sx(x), sy(y + 7), cw * kx, (ROW_H - 14) * kLerp(1, 0.3, sq), rIn * rowsAlpha),
                            borderRadius: 6,
                            background: `linear-gradient(180deg,${kRgba(colS, 0.95)},${kRgba(colS, 0.7)})`,
                            boxShadow: "inset 0 1px 0 rgba(255,255,255,.12)",
                          }}
                        />
                      );
                    })}
                    {/* 关键帧菱形:播放头经过时点亮;挤压时被吸向中心 */}
                    {tr.keys.map((k, ki) => {
                      const bx = LANE_X + LANE_W * k;
                      const by = y + ROW_H / 2;
                      const bob = busy * Math.sin(tt * 9 + ki * 1.3 + r) * 1.6;
                      const d = Math.abs(phX - bx);
                      const lit = D(0) > 0.35 ? kClamp(1 - d / 26, 0, 1) : 0;
                      const seen = kHash(r * 13 + ki) < 0.5 ? 0.25 : 0;
                      const del = kHash(r * 7 + ki * 3.1) * 0.35;
                      const pull = kInCubic(kClamp((sq - del) / (1 - del), 0, 1));
                      const x = kLerp(sx(bx), CX, pull);
                      const yy = kLerp(sy(by + bob), CY, pull);
                      const kIn = kOutBack(P(0, 0.25 + r * step * (6 / 7) + ki * 0.03, 0.3));
                      const sc = kIn * (1 + 0.45 * lit) * (1 - 0.6 * pull);
                      const a = Math.max(lit, seen, pull);
                      const on = a > 0.3;
                      return (
                        <div
                          key={`d${ki}`}
                          data-fx-role="mark"
                          style={{
                            ...kPlace(x, yy, 14, 14, kIn > 0 ? 1 - kProg(pull, 0.7, 1) : 0, ` rotate(${(pull * 180).toFixed(1)}deg) scale(${sc.toFixed(3)})`),
                            margin: "-7px 0 0 -7px", transformOrigin: "50% 50%",
                            filter: on ? `drop-shadow(0 0 ${(4 + 6 * a).toFixed(1)}px ${kRgba(ORANGE, 0.9)})` : undefined,
                          }}
                        >
                          <svg width="14" height="14" viewBox="0 0 14 14" style={{ display: "block" }}>
                            <rect x="3" y="3" width="8" height="8" transform="rotate(45 7 7)" rx="1.2" fill={on ? kHex(ORANGE) : "rgba(255,255,255,.85)"} />
                          </svg>
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* 播放头:忙乱阶段来回扫 */}
              <div
                style={{
                  ...kPlace(sx(phX) - 1, sy(T0 + 34), 2, (ROW_GAP * n - 4) * ky, enter * (1 - kProg(sq, 0, 0.5))),
                  background: kHex(ORANGE),
                }}
              >
                <div style={{ position: "absolute", left: -6, top: -2, width: 14, height: 12, background: kHex(ORANGE), clipPath: "polygon(0 0,100% 0,100% 55%,50% 100%,0 55%)" }} />
              </div>
            </div>

            {/* 光芯:挤压后半段在中心聚成一条亮线,弹开时散去 */}
            {coreA > 0 && (
              <div
                style={{
                  ...kPlace(CX - cw2 / 2, CY - 3, cw2, 6, coreA),
                  borderRadius: 4, zIndex: 2,
                  background: `linear-gradient(90deg, ${kRgba(ORANGE, 0)}, ${kHex(pal.light)} 30%, ${kHex(pal.white)} 50%, ${kHex(pal.light)} 70%, ${kRgba(ORANGE, 0)})`,
                  boxShadow: `0 0 18px ${kRgba(pal.glow, 0.9)}`,
                }}
              />
            )}

            {/* 卡片内容 */}
            {t >= B && (
              <div data-fx-role="label" style={{ position: "absolute", left: 0, top: 0, width: boxW, height: boxH, zIndex: 3, filter: textFilter }}>
                {hasIcon && (
                  <div
                    style={{
                      ...kPlace(sxC - 32, syC - 32, 64, 64, P(B, 0.02, 0.13), ` rotate(${sRot.toFixed(1)}deg) scale(${(sIn * sPulse).toFixed(3)})`),
                      filter: `drop-shadow(0 0 ${(10 + 8 * breathe).toFixed(1)}px ${kRgba(pal.glow, 0.85)})`,
                      color: kHex(pal.light), display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                  >
                    {/* 任意图标名统一走矢量图标(颜色 + 辉光跟强调色);不在图标库里的 emoji / 字照原样显示 */}
                    {hasVecIcon(coreIcon) ? <VecIcon name={coreIcon} size={56} /> : <span style={{ fontSize: 46, lineHeight: 1 }}>{coreIcon.trim()}</span>}
                  </div>
                )}
                {hasIcon &&
                  TWINKS.map((p, i) => {
                    const local = D(B, 0.1 + p[2]);
                    const tw = local > 0 ? Math.max(0, Math.sin(local * 5.2)) : 0;
                    return (
                      <div key={`tw${i}`} style={kPlace(sxC + p[0] - 10, syC + p[1] - 10, 20, 20, tw, ` scale(${(0.4 + 0.6 * tw).toFixed(3)}) rotate(${(local * 60).toFixed(1)}deg)`)}>
                        <svg width="20" height="20" viewBox="-10 -10 20 20" style={{ display: "block" }}>
                          <path d={TWINK_D} fill={kHex(pal.light)} />
                        </svg>
                      </div>
                    );
                  })}
                <div
                  style={{
                    ...kPlace(titleL, titleTop, null, null, kOutCubic(tIn), ` scale(${tS.toFixed(3)})`),
                    transformOrigin: "0 50%",
                    filter: tIn < 1 ? `blur(${(8 * (1 - kOutCubic(tIn))).toFixed(2)}px)` : undefined,
                    textShadow: `0 0 ${(14 + 10 * breathe).toFixed(1)}px ${kRgba(pal.glow, 0.35)}`,
                    color: "#fff", fontSize: tFs, fontWeight: 800, letterSpacing: ".08em", whiteSpace: "nowrap", lineHeight: `${tLH}px`,
                  }}
                >
                  {titleFit.lines.map((l, li) => (
                    <div key={li} style={{ height: li === titleFit.lines.length - 1 ? tFs : tLH, lineHeight: li === titleFit.lines.length - 1 ? 1 : `${tLH}px` }}>
                      {l.map((ch) => ch.c).join("")}
                    </div>
                  ))}
                </div>
                {subFit && (
                  <div
                    data-small-text="tag"
                    style={{
                      ...kPlace(CX - subW / 2 + 10 * (1 - bIn), subTop, null, null, bIn),
                      color: kHex(pal.sub), fontSize: subFit.fs, fontWeight: 600, whiteSpace: "nowrap",
                      letterSpacing: `${kLerp(0.5, 0.28, bIn).toFixed(3)}em`, lineHeight: 1.3,
                    }}
                  >
                    {subFit.lines.map((l, li) => (
                      <div key={li}>{l.map((ch) => ch.c).join("")}</div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 金句:卡下逐字由虚变实 */}
            {lineFit && t >= LT && (
              <div
                style={{
                  position: "absolute", left: lineL, top: lineTop, zIndex: 3, filter: textFilter,
                  fontSize: lineFit.fs, lineHeight: `${lineLH}px`, fontWeight: 800, color: "#fff", whiteSpace: "nowrap", letterSpacing: ".02em",
                }}
              >
                {lineFit.lines.map((l, li) => (
                  <div key={li} style={{ textAlign: lineW < lineMax ? "center" : "left", width: lineW }}>
                    {l.map((ch, ci) => {
                      const a = LT + (lineIdx++ * 0.045) / spd;
                      const p = kProg(t, a, a + 0.34 / spd);
                      return (
                        <span
                          key={ci}
                          data-fx-role="label"
                          style={{
                            display: "inline-block", whiteSpace: "pre",
                            opacity: kOutCubic(p),
                            transform: `translateY(${((1 - kOutCubic(p)) * 14).toFixed(2)}px) scale(${kLerp(0.72, 1, kOutBack(p)).toFixed(3)})`,
                            filter: p < 1 ? `blur(${(8 * (1 - kOutCubic(p))).toFixed(2)}px)` : undefined,
                            color: ch.key ? kHex(pal.light) : undefined,
                            textShadow: ch.key ? `0 0 14px ${kRgba(pal.glow, 0.45)}` : undefined,
                          }}
                        >
                          {ch.c}
                        </span>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function TrackCollapse(props: EffectProps<TrackCollapseParams>) {
  return useEmph() === "plate" ? <TrackCollapsePlate {...props} /> : <TrackCollapseClassic {...props} />;
}


export const trackCollapseDef: EffectDef<TrackCollapseParams> = {
  id: "track-collapse",
  addedAt: "2026-09-30",
  vTier: "half",

  name: "TrackCollapse",
  description: "轨道坍缩 · 剪辑轨道和关键帧忙成一团,被挤扁迸飞,啪地收成一张发光的动效卡",
  tags: ["塌缩收拢"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    tracks: "步骤一|步骤二|步骤三|步骤四",
    core: "一张卡",
    coreIcon: "sparkle",
    coreTag: "ALL IN ONE",
    line: "说到底，就是*一件事*",
    times: "1.3|2.0|1.3",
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
        { label: "左列", value: "left" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "tracks", label: "轨道名(| 分隔)", type: "text" },
    { key: "core", label: "收成的卡上写什么", type: "text" },
    { key: "coreIcon", label: "卡上图标(矢量名,空=无)", type: "text" },
    { key: "coreTag", label: "卡下小标", type: "text" },
    { key: "line", label: "落定金句(*关键词* 高亮)", type: "text" },
    { key: "times", label: "卡点秒:挤压开始|收成卡|金句出现(| 分隔)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: TrackCollapse,
};

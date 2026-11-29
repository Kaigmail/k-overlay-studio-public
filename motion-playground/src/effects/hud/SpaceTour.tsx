import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useElapsed } from "../useAnimation";
import { useStageRatio } from "../../stage";
import { useStageSize } from "../../stage";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_SWATCH,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

/*
 * 空间巡游:几张卡片各自带着位置和姿态散布在 3D 空间里,镜头逐站飞过去对齐,
 * 最后一站拉远看全貌。这是 impress.js 那类「空间演示」的通用套路
 * (2011 年起各种网页演示工具都在用),不是哪一家的签名。
 *
 * 核心一行:镜头变换 = 当前站姿态的逆。每站只写卡片自己的姿态(x/y/z/rx/ry/rz/s),
 * 镜头按 scale(1/s) rotateZ(-rz) rotateY(-ry) rotateX(-rx) translate3d(-x,-y,-z)
 * 取逆 —— 顺序和正变换严格相反,乱了单轴看不出、多轴复合站会歪。
 *
 * 全部位置由 useElapsed 派生:站与站之间对姿态分量做插值再取逆,
 * 中断在任何一帧都是合法姿态,两次导出逐帧一致。
 */

export interface SpaceTourParams {
  theme: "dark" | "light";
  label: string;
  t1: string;
  d1: string;
  t2: string;
  d2: string;
  t3: string;
  d3: string;
  t4: string;
  d4: string;
  holdMs: number;
  flyMs: number;
  swing: number;
  spin: boolean;
  zoomOut: number;
  cardW: number;
  loop: boolean;
  accent: string;
  offsetX?: number;
  offsetY?: number;
}

interface Pose {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  s: number;
}

const PERSPECTIVE = 1000; // 与最大 |z| 约 2:1,再深要同步加大,否则畸变
const DIM_FLOOR = 0.28;   // 离焦卡的不透明度底值:别低于 0.2,纯黑会丢空间感
const BLUR_PEAK = 3.5;
// 总览卡放大 3 倍多,离焦时是一片巨大的虚字压在第一站后面 —— 它单独压得更狠
const OVER_FLOOR = 0.12;
const OVER_BLUR = 6;
const ENTER_MS = 300;     // 整场淡入:时间轴上卡一到点就整幕硬切太生

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPose = (a: Pose, b: Pose, t: number): Pose => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  z: lerp(a.z, b.z, t),
  rx: lerp(a.rx, b.rx, t),
  ry: lerp(a.ry, b.ry, t),
  rz: lerp(a.rz, b.rz, t),
  s: lerp(a.s, b.s, t),
});

const HUES = ["blue", "violet", "green", "orange"];

function SpaceTourClassic({ params, playToken }: EffectProps<SpaceTourParams>) {
  const { label, holdMs, flyMs, swing, spin, zoomOut, cardW, loop, accent } = params;
  const ratio = useStageRatio();
  const vertical = ratio === "v";

  const u = cardW / 520; // 姿态表按 520 宽的卡标定,卡宽变了空间跟着放缩
  // 四站姿态:每站至少一个新的变换维度 —— 只挪 x/y 是平移幻灯片。
  // 横版横着铺,竖版竖着铺(1080 宽塞不下 900px 的横向位移)。
  const poses: Pose[] = vertical
    ? [
        { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 },
        { x: 70 * u, y: 640 * u, z: -220, rx: 0, ry: -swing, rz: 0, s: 1 },
        { x: -50 * u, y: 1240 * u, z: 120, rx: 0, ry: 0, rz: spin ? 90 : 0, s: 1 },
        { x: 0, y: 640 * u, z: -600, rx: 0, ry: 0, rz: 0, s: zoomOut },
      ]
    : [
        { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 },
        { x: 900 * u, y: -150 * u, z: -220, rx: 0, ry: -swing, rz: 0, s: 1 },
        { x: 380 * u, y: 520 * u, z: 120, rx: 0, ry: 0, rz: spin ? 90 : 0, s: 1 },
        { x: 480 * u, y: 170 * u, z: -600, rx: 0, ry: 0, rz: 0, s: zoomOut },
      ];
  const n = poses.length;

  // 时间轴:停 → 飞 → 停 → 飞 … 全由 elapsed 算,不用定时器
  const hold = Math.max(200, holdMs);
  const fly = Math.max(120, flyMs);
  const seg = hold + fly;
  const elapsed = useElapsed(playToken, 600000);
  const cycle = loop ? seg * n : seg * (n - 1) + hold;
  const t = loop ? elapsed % cycle : Math.min(elapsed, cycle);
  const idx = Math.min(n - 1, Math.floor(t / seg));
  const inSeg = t - idx * seg;
  const flyT = inSeg <= hold ? 0 : Math.min(1, (inSeg - hold) / fly);
  const eased = easeInOutCubic(flyT);
  const next = (idx + 1) % n;
  const cam = lerpPose(poses[idx], poses[next], eased);
  const af = idx + eased; // 累计飞行进度(连续),决定谁在焦点上

  const camTf = [
    `scale(${(1 / cam.s).toFixed(5)})`,
    `rotateZ(${(-cam.rz).toFixed(3)}deg)`,
    `rotateY(${(-cam.ry).toFixed(3)}deg)`,
    `rotateX(${(-cam.rx).toFixed(3)}deg)`,
    `translate3d(${(-cam.x).toFixed(2)}px, ${(-cam.y).toFixed(2)}px, ${(-cam.z).toFixed(2)}px)`,
  ].join(" ");

  const overviewAt = n - 1;
  // 总览站在场的程度:到了总览,全员点亮
  const over = Math.max(0, 1 - Math.abs(af - overviewAt));

  const cards = [
    { k: `${label} 01`, t: params.t1, d: params.d1 },
    { k: `${label} 02`, t: params.t2, d: params.d2 },
    { k: `${label} 03`, t: params.t3, d: params.d3 },
    { k: "OVERVIEW", t: params.t4, d: params.d4 },
  ];

  const enter = Math.min(1, elapsed / ENTER_MS);

  return (
    <div
      className="hud b3s hud-anchor hud-anchor--center"
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], opacity: enter.toFixed(3), ...offsetVars(params) }}
    >
      {/* 视口 = 整块画布并裁切:远处的卡投影会甩出画面很远(他的原样片靠画框边缘裁掉),
          叠在口播上不能让半透明大板子扫过人脸,所以按画布边裁 */}
      <div className="b3s-view" style={{ perspective: `${PERSPECTIVE}px` }}>
        <div className="b3s-cam" style={{ transform: camTf }}>
          {cards.map((c, i) => {
            const p = poses[i];
            const isOver = i === overviewAt;
            const w = isOver ? cardW * 1.55 : cardW;
            let d = Math.abs(af - i);
            if (loop) d = Math.min(d, n - d);
            const lit = Math.max(1 - d, over);
            const floor = isOver ? OVER_FLOOR : DIM_FLOOR;
            const alpha = floor + (1 - floor) * lit;
            const blur = (isOver ? OVER_BLUR : BLUR_PEAK) * (1 - lit);
            const style: CSSProperties = {
              width: w,
              ["--b3s-hue" as string]: i === 0 ? "var(--hud-acc)" : `var(--hud-${HUES[i]})`,
              // 先把卡的中心挪到镜头原点(最后一步执行),再套姿态:旋转绕卡自身中心,
              // 位移落在姿态点上 —— 少了这一步,卡会以左上角对齐,整体偏下半张卡的高度
              transform: [
                "translate(-50%, -50%)",
                `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, ${p.z.toFixed(2)}px)`,
                `rotateX(${p.rx}deg)`,
                `rotateY(${p.ry}deg)`,
                `rotateZ(${p.rz}deg)`,
                `scale(${p.s})`,
              ].join(" "),
              opacity: alpha.toFixed(4),
              filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none",
            };
            return (
              <div key={i} data-fx-role="frame" className={`b3s-card ${isOver ? "is-over" : ""}`} style={style}>
                <div className="b3s-k">{c.k}</div>
                <div data-fx-role="label" className="b3s-t">{c.t}</div>
                {c.d ? <div data-fx-role="label" className="b3s-d">{c.d}</div> : null}
                <div className="b3s-bar" />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ================================================================
 * 精修版(醒目 · 垫底板 / 无底板):隔离 Opus 原作「空间巡游」逐拍移植。
 * 真 3D(perspective 1600):卡片各有位置/偏航/翻滚,镜头 = 对准某张卡的反向变换,站间插值;
 * 飞行途中先拉远再推近 + 画面下沉;停站有极轻的偏航/上下呼吸;未聚焦卡压暗、虚化、降饱和;
 * 路线虚线随飞行逐段画出并流动;空间里散落十字标记做视差。
 * 站数跟参数走:t1~t3 留空的站跳过(1~3 站),t4 留空就不飞总览。
 * 避脸(移植时加):原作三段飞行各有 0.2s 左右卡片扫过额头/眼睛。这里给每段飞行单独排了「左右换边」
 * 「翻滚/偏航」的时段和下沉/拉远量(离场卡先从上下方出画再换边)——见 ST_LEG_*。
 * ================================================================ */

const ST_PERS = 1600;
const ST_D = Math.PI / 180;
const ST_FACE_X = 735; // 横版:聚焦卡内侧边不越过这条线(原作左站卡右缘 735)
const ST_EDGE = 48; // 离画面边至少留的边
const ST_CARD_W = 640; // 原作卡宽;卡片宽参数默认 520 对应它

type StVec = [number, number, number];
type StPose = { p: StVec; yaw: number; roll: number; sc: number };
type StCam = { p: StVec; yaw: number; roll: number; ox: number; oy: number; dist: number };
/** 一段飞行的路线:oa~ob 内换边(屏幕横向落点),ra~rb 内转完偏航/翻滚,sink 下沉峰值,arc 拉远峰值 */
type StLeg = { oa: number; ob: number; ra: number; rb: number; sink: number; arc: number };

/* 飞行路线(按原作世界坐标逐帧算人脸区 x770–1150 / y110–680 的覆盖率搜出来的,额头眼睛那块权重 ×3):
 * 原作 = { oa:0, ob:1, ra:0, rb:1, sink:210, arc:650 }(进总览 sink/arc 为 0),三段各有 0.2~0.3s 卡片扫过脸;
 * 改后:离场卡先从上/下方出画再换边,前两段不再扫脸;进总览那段改成先推近、再下沉,只剩约 0.05s 擦到下巴边。 */
const ST_LEG_STEP: StLeg[] = [
  { oa: 0.45, ob: 0.85, ra: 0.3, rb: 1, sink: 210, arc: 400 },
  { oa: 0.15, ob: 0.7, ra: 0, rb: 0.5, sink: 210, arc: 400 },
];
const ST_LEG_OV: StLeg = { oa: 0.2, ob: 0.55, ra: 0, rb: 0.4, sink: 300, arc: -600 };
/** 循环:从总览(或最后一站)飞回第一站,时段是飞总览那段倒过来 */
const ST_LEG_BACK: StLeg = { oa: 0.45, ob: 0.8, ra: 0.6, rb: 1, sink: 300, arc: -600 };
/* 竖版:人在下半屏,所有站都落在上半屏同一个点,站间横着飞,换站的翻滚放到后半段(离场卡已飞远) */
const ST_LEG_V: StLeg = { oa: 0, ob: 1, ra: 0.45, rb: 1, sink: -120, arc: 650 };
const ST_LEG_V_OV: StLeg = { oa: 0, ob: 1, ra: 0, rb: 1, sink: 0, arc: 0 };

const stClamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** 先比端点:没有 __end 时退场时刻是 Infinity,直接相除会得 NaN */
const stProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const stLerp = (a: number, b: number, u: number) => a + (b - a) * u;
const stIO = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const stOut = (u: number) => 1 - Math.pow(1 - u, 3);
const stBack = (u: number) => {
  const c = 1.5;
  return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2);
};
const stHash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/* ── 4×4 矩阵(只用来算竖版总览取景和大小上限;画面本身交给 CSS 3D) ── */
type StM = number[];
const stMul = (A: StM, B: StM) => {
  const C = new Array(16).fill(0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) C[i * 4 + j] += A[i * 4 + k] * B[k * 4 + j];
  return C;
};
const stT = (x: number, y: number, z: number): StM => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z, 0, 0, 0, 1];
const stRY = (a: number): StM => {
  const c = Math.cos(a * ST_D), s = Math.sin(a * ST_D);
  return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1];
};
const stRZ = (a: number): StM => {
  const c = Math.cos(a * ST_D), s = Math.sin(a * ST_D);
  return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
};
const stS = (s: number): StM => [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1];
const stWorldM = (c: StCam, cx: number, cy: number) =>
  stMul(stMul(stMul(stT(cx + c.ox, cy + c.oy, -c.dist), stRZ(-c.roll)), stRY(-c.yaw)), stT(-c.p[0], -c.p[1], -c.p[2]));
/** 一张卡四角投到屏幕上(在镜头后面就返回 null) */
function stQuad(W: StM, o: StPose, w: number, h: number, cx: number, cy: number) {
  const M = stMul(stMul(stMul(stMul(W, stT(o.p[0], o.p[1], o.p[2])), stRY(o.yaw)), stRZ(o.roll)), stS(o.sc));
  const out: [number, number][] = [];
  for (const [x, y] of [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]) {
    const X = M[0] * x + M[1] * y + M[3], Y = M[4] * x + M[5] * y + M[7], Z = M[8] * x + M[9] * y + M[11];
    if (Z >= ST_PERS - 1) return null;
    const k = ST_PERS / (ST_PERS - Z);
    out.push([cx + (X - cx) * k, cy + (Y - cy) * k]);
  }
  return out;
}
function stBox(W: StM, poses: StPose[], sizes: { w: number; h: number }[], cx: number, cy: number) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  let behind = false; // 有卡在镜头后面:取景不算数
  poses.forEach((o, i) => {
    const q = stQuad(W, o, sizes[i].w, sizes[i].h, cx, cy);
    if (!q) behind = true;
    q?.forEach(([x, y]) => {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    });
  });
  return { x0, x1, y0, y1, behind };
}

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限 ── */
const stEm = (c: string) =>
  (c.codePointAt(0) ?? 0) >= 0x2e80 ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4;
const stLineW = (cs: string[], fs: number, ls: number) => cs.reduce((w, c) => w + stEm(c) * fs + ls, 0);
const stTrim = (cs: string[]) => {
  let a = 0, b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
const stIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 两行最均衡的断点:不拆英文单词、行首不放标点 */
function stSplit2(cs: string[]): [string[], string[]] | null {
  const total = cs.reduce((w, c) => w + stEm(c), 0);
  let best: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += stEm(cs[i - 1]);
    if (stIsWord(cs[i - 1]) && stIsWord(cs[i])) continue;
    if (/[，。、！？：；,.!?:;）)」』》]/.test(cs[i])) continue;
    const cost = Math.max(acc, total - acc) * (cs[i - 1] === " " || cs[i] === " " ? 0.97 : 1);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  return best ? [stTrim(cs.slice(0, best.at)), stTrim(cs.slice(best.at))] : null;
}
/** 下限字号两行还放不下:按宽度贪心折行(英文单词整个挪到下一行) */
function stGreedy(cs: string[], fs: number, ls: number, maxW: number) {
  const lines: string[][] = [];
  let cur: string[] = [];
  let i = 0;
  while (i < cs.length) {
    let j = i + 1;
    while (j < cs.length && stIsWord(cs[j - 1]) && stIsWord(cs[j])) j++;
    const unit = cs.slice(i, j);
    if (cur.length && stLineW([...cur, ...unit], fs, ls) > maxW) {
      lines.push(stTrim(cur));
      cur = unit[0] === " " ? unit.slice(1) : unit;
    } else cur.push(...unit);
    i = j;
  }
  if (cur.length) lines.push(stTrim(cur));
  return lines.filter((l) => l.length);
}
/** 单行原字号 → 单行缩到 oneMin → 两行(从原字号往下缩到 min) → min 字号多行兜底 */
function stFit(text: string, maxW: number, base: number, oneMin: number, min: number, lsPx: number) {
  const cs = Array.from(text);
  const ls = (fs: number) => (lsPx * fs) / base;
  for (let fs = base; fs >= oneMin; fs--) if (stLineW(cs, fs, ls(fs)) <= maxW) return { fs, lines: [cs.join("")] };
  const two = cs.length >= 2 ? stSplit2(cs) : null;
  if (two)
    for (let fs = base; fs >= min; fs--)
      if (Math.max(stLineW(two[0], fs, ls(fs)), stLineW(two[1], fs, ls(fs))) <= maxW) return { fs, lines: two.map((l) => l.join("")) };
  return { fs: min, lines: stGreedy(cs, min, ls(min), maxW).map((l) => l.join("")) };
}

function stRgb(accent: string): [number, number, number] {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#7CF0C8";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** 3D 路线线段:两条十字交叉的虚线带,任何视角都不会侧成一条看不见的边 */
function stSegTf(a: StVec, b: StVec) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  const ya = Math.atan2(-dz, dx), za = Math.atan2(dy, Math.hypot(dx, dz));
  return { len, tf: `translate3d(${a[0]}px,${a[1]}px,${a[2]}px) rotateY(${ya}rad) rotateZ(${za}rad)` };
}

type StStop = { k: string; t: string; d: string; n: string; ov: boolean };
type StCardLayout = {
  w: number; h: number;
  title: { fs: number; lines: string[] }; titleTop: number;
  desc: { fs: number; lines: string[] } | null; barTop: number; descTop: number;
  kFs: number;
};

function stLayout(stop: StStop, w: number): StCardLayout {
  const inner = w - 50 - 40;
  const kFs = stFit(stop.k, inner - 24, 22, 18, 18, 0).fs;
  const title = stFit(stop.t || " ", inner, 92, 72, 44, 4);
  const titleTop = 96;
  const titleH = title.lines.length * title.fs * 1.1;
  const barTop = titleTop + titleH + 25;
  const desc = stop.d ? stFit(stop.d, w - 52 - 40, 31, 30, 30, 0) : null;
  const descTop = barTop + 32;
  const h = desc ? Math.max(360, descTop + desc.lines.length * desc.fs * 1.4 + 63) : Math.max(270, barTop + 6 + 60);
  return { w, h, title, titleTop, desc, barTop, descTop, kFs };
}

function SpaceTourPlate({ params, playToken }: EffectProps<SpaceTourParams>) {
  // 无底板:去掉步骤卡的深墨玻璃卡身、外投影、内描边和聚焦辉光;总览的强调色实心卡是内容,保留
  const bare = usePlateBare();
  const ratio = useStageRatio();
  const V = ratio === "v";
  const { w: SW, h: SH } = useStageSize();
  const ex = params as SpaceTourParams & { scale?: number; __start?: number; __end?: number; __t?: number };
  const t0 = useCardElapsed(ex, playToken);
  const spd = usePlateSpeed(); // 动画速度:到站时刻(卡点)不动,飞行本身和到站后的入场按它加快
  const DUR = typeof ex.__end === "number" ? Math.max(0, ex.__end - (ex.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(DUR, t0));
  const s = Math.max(0.2, Number(ex.scale) || 1);
  const ox0 = ex.offsetX ?? 0;
  const oy0 = ex.offsetY ?? 0;
  const light = params.theme === "light";
  const acc = stRgb(params.accent);
  const rgba = (a: number) => `rgba(${acc[0]},${acc[1]},${acc[2]},${a})`;
  const cx = SW / 2;
  const cy = SH / 2;

  // ---- 站:t1~t3 留空的跳过,t4 留空不飞总览 ----
  const raw = [
    [params.t1, params.d1],
    [params.t2, params.d2],
    [params.t3, params.d3],
  ];
  let stepIdx = raw.map((r, i) => (r[0]?.trim() ? i : -1)).filter((i) => i >= 0);
  if (!stepIdx.length) stepIdx = [0];
  const label = params.label ?? "";
  const stops: StStop[] = stepIdx.map((i, j) => ({
    k: `${label} ${String(j + 1).padStart(2, "0")}`.trim(),
    t: (raw[i][0] ?? "").trim(),
    d: (raw[i][1] ?? "").trim(),
    n: String(j + 1).padStart(2, "0"),
    ov: false,
  }));
  if (params.t4?.trim()) stops.push({ k: "OVERVIEW", t: params.t4.trim(), d: (params.d4 ?? "").trim(), n: "", ov: true });
  const N = stops.length;
  const ovIdx = stops[N - 1].ov ? N - 1 : -1;
  const nSteps = ovIdx >= 0 ? N - 1 : N;

  // ---- 卡宽:卡片宽参数按原作 640 标定;横版聚焦卡只能占人脸线外那一侧,竖版左右各留 48 ----
  const kw = (params.cardW || 520) / 520;
  const w = Math.min(ST_CARD_W * kw, V ? SW - ST_EDGE * 2 : ST_FACE_X - ST_EDGE);
  const lays = stops.map((st) => stLayout(st, w));

  // ---- 世界:原作四张卡的位置/朝向。第二站侧转 swing,第三站翻滚 90(spin) ----
  const swing = params.swing ?? 40;
  const roll3 = params.spin === false ? 0 : 90;
  const H_STEPS: StPose[] = [
    { p: [-1760, -690, 0], yaw: 14, roll: 0, sc: 1 },
    { p: [-1850, 1080, -500], yaw: -swing, roll: 0, sc: 1 },
    { p: [2000, 900, 200], yaw: -12, roll: roll3, sc: 1 },
  ];
  const V_STEPS: StPose[] = [
    { p: [-1760, -260, 0], yaw: 14, roll: 0, sc: 1 },
    { p: [0, 40, -500], yaw: -swing, roll: 0, sc: 1 },
    { p: [1900, -120, 200], yaw: -12, roll: roll3, sc: 1 },
  ];
  const poses: StPose[] = (V ? V_STEPS : H_STEPS).slice(0, nSteps);
  if (ovIdx >= 0) poses.push(V ? { p: [0, -1500, 900], yaw: 0, roll: 0, sc: 1.75 } : { p: [1500, -600, 900], yaw: 0, roll: 0, sc: 1.75 });

  // ---- 镜头站位:对齐某张卡,并把它放到脸的一侧(横版左右交替,竖版都在上半屏) ----
  const cams: StCam[] = poses.map((o, i) => {
    const L = lays[i];
    if (V) return { p: o.p, yaw: o.yaw, roll: o.roll, ox: 0, oy: Math.max(ST_EDGE + 72 + L.h / 2, 420) - cy, dist: 0 };
    const side = i % 2 === 0 ? -1 : 1;
    const ccx = Math.max(ST_EDGE + w / 2, Math.min(415, ST_FACE_X - w / 2));
    const oy = Math.min(150, SH - ST_EDGE - L.h / 2 - cy);
    return { p: o.p, yaw: o.yaw, roll: o.roll, ox: side * (cx - ccx), oy, dist: 0 };
  });
  const zoom = Math.max(1, params.zoomOut ?? 3.1);
  const sizes = lays.map((L) => ({ w: L.w, h: L.h }));
  if (ovIdx >= 0) {
    if (!V) {
      cams[ovIdx] = { p: [0, 160, 0], yaw: -10, roll: 0, ox: 0, oy: 0, dist: (3300 * (zoom - 1)) / 2.1 };
    } else {
      // 竖版总览:自动取景——整组上沿对到 y=120、左右居中(屏幕平移在镜头深处会被透视缩小,迭代几次),
      // 取最近的一档让整组宽不出画、下沿不过 y=560(人脸约从 y≈650 开始),再按拉远倍数微调
      const base: StCam = { p: [0, -500, 0], yaw: -10, roll: 0, ox: 0, oy: 0, dist: 0 };
      const align = (dist: number) => {
        let c: StCam = { ...base, dist };
        let b = stBox(stWorldM(c, cx, cy), poses, sizes, cx, cy);
        const kz = ST_PERS / (ST_PERS + dist);
        for (let k = 0; k < 4; k++) {
          c = { ...c, ox: c.ox + (cx - (b.x0 + b.x1) / 2) / kz, oy: c.oy + (120 - b.y0) / kz };
          b = stBox(stWorldM(c, cx, cy), poses, sizes, cx, cy);
        }
        return { c, b };
      };
      let dist = 1000;
      for (; dist < 12000; dist += 200) {
        const { b } = align(dist);
        if (!b.behind && b.x1 - b.x0 <= SW - ST_EDGE * 2 && b.y1 <= 560) break;
      }
      cams[ovIdx] = align(dist * (zoom / 3.1)).c;
    }
  }

  // ---- 时间表:停 hold → 飞 fly …;到站内容入场比到站早 0.3s(原作) ----
  const hold = Math.max(0.2, (params.holdMs ?? 1300) / 1000);
  const fly = Math.max(0.12, (params.flyMs ?? 960) / 1000);
  // 到站时刻是卡点,不动;飞行用时缩短,从「到站时刻 − 飞行用时/速度」起飞
  const legs: [number, number][] = [];
  const legEnds: number[] = [];
  for (let i = 0; i < N - 1; i++) {
    const end = hold + i * (hold + fly) + fly;
    legEnds.push(end);
    legs.push([end - fly / spd, end]);
  }
  const arrive = stops.map((_, i) => (i === 0 ? 0.15 : legEnds[i - 1] - (i === ovIdx ? 0.35 : 0.3)));
  // 循环:最后一站停够后再飞回第一站,镜头按一圈的时长取模反复走;卡上的文字入场只在第一圈播,之后保持
  const loop = params.loop === true && N > 1;
  if (loop) legs.push([N * (hold + fly) - fly / spd, N * (hold + fly)]);
  const cycle = N * (hold + fly);
  const tc = loop ? t % cycle : t;

  let from = 0, to = 0, u = 0;
  for (let i = 0; i < legs.length; i++) {
    const [a, b] = legs[i];
    if (tc >= b) {
      from = to = (i + 1) % N;
      u = 0;
    } else if (tc >= a) {
      from = i;
      to = (i + 1) % N;
      u = (tc - a) / (b - a);
      break;
    } else break;
  }
  const flying = from !== to;
  const LP: StLeg = !flying
    ? { oa: 0, ob: 1, ra: 0, rb: 1, sink: 0, arc: 0 }
    : to === 0
      ? V ? ST_LEG_V_OV : ST_LEG_BACK
      : V
        ? to === ovIdx ? ST_LEG_V_OV : ST_LEG_V
        : to === ovIdx ? ST_LEG_OV : ST_LEG_STEP[Math.min(to - 1, 1)];
  const A = cams[from], B = cams[to];
  const e = stIO(u);
  const eo = stIO(stProg(u, LP.oa, LP.ob));
  const er = stIO(stProg(u, LP.ra, LP.rb));
  const bell = flying ? Math.sin(Math.PI * u) : 0;
  const cam: StCam = {
    p: [0, 1, 2].map((k) => stLerp(A.p[k], B.p[k], e)) as StVec,
    yaw: stLerp(A.yaw, B.yaw, er),
    roll: stLerp(A.roll, B.roll, er),
    ox: stLerp(A.ox, B.ox, eo),
    oy: stLerp(A.oy, B.oy, e) + bell * LP.sink,
    dist: stLerp(A.dist, B.dist, e) + bell * LP.arc,
  };
  // 停站时的呼吸漂移(很轻,保持生命力)
  const br = 1 - bell;
  cam.yaw += Math.sin(t * spd * 1.1) * 1.2 * br;
  cam.p = [cam.p[0], cam.p[1] + Math.sin(t * spd * 0.9 + 1) * 6 * br, cam.p[2]];
  const worldTf =
    `translate3d(${(cx + cam.ox).toFixed(2)}px,${(cy + cam.oy).toFixed(2)}px,${(-cam.dist).toFixed(2)}px) ` +
    `rotateZ(${(-cam.roll).toFixed(3)}deg) rotateY(${(-cam.yaw).toFixed(3)}deg) ` +
    `translate3d(${(-cam.p[0]).toFixed(2)}px,${(-cam.p[1]).toFixed(2)}px,${(-cam.p[2]).toFixed(2)}px)`;

  // ---- 卡片大小:整幅画面以聚焦卡的外侧边为原点放大(横版左站从左缘、右站从右缘,竖版从上沿,总览从中心);
  //      躲脸只按 scale=1 算,拉大就真变大,只在快出画时收住 ----
  const anchorOf = (i: number) => {
    const c = cams[i];
    if (i === ovIdx) {
      const b = stBox(stWorldM(c, cx, cy), poses, sizes, cx, cy);
      const fit = Math.min((cx - ST_EDGE) / Math.max(1, cx - b.x0, b.x1 - cx), (cy - ST_EDGE) / Math.max(1, cy - b.y0, b.y1 - cy));
      return { x: cx, y: cy, fit };
    }
    const L = lays[i];
    const ccx = cx + c.ox, ccy = cy + c.oy;
    if (V) return { x: ccx, y: ccy - L.h / 2, fit: Math.min((SW - ST_EDGE * 2) / L.w, (SH - ST_EDGE - (ccy - L.h / 2)) / L.h) };
    const left = c.ox < 0;
    return { x: left ? ccx - L.w / 2 : ccx + L.w / 2, y: ccy, fit: Math.min((SW - ST_EDGE * 2) / L.w, Math.min(ccy - ST_EDGE, SH - ST_EDGE - ccy) / (L.h / 2)) };
  };
  const sOf = (fit: number) => (s <= 1 ? s : Math.max(1, Math.min(s, fit)));
  const aA = anchorOf(from), aB = anchorOf(to);
  const ax = stLerp(aA.x, aB.x, eo), ay = stLerp(aA.y, aB.y, e);
  const sE = stLerp(sOf(aA.fit), sOf(aB.fit), e);
  const screenTf = `translate(${ox0}px,${oy0}px) translate(${ax.toFixed(2)}px,${ay.toFixed(2)}px) scale(${sE.toFixed(5)}) translate(${(-ax).toFixed(2)}px,${(-ay).toFixed(2)}px)`;

  // ---- 每张卡的「被聚焦」程度:总览时全员 0.82,总览卡 1 ----
  const focusOf = (idx: number) => {
    const wAt = (st: number) => (st === ovIdx ? (idx === ovIdx ? 1 : 0.82) : idx === st ? 1 : 0);
    return stLerp(wAt(from), wAt(to), stClamp((u - 0.35) / 0.5));
  };

  // ---- 整体淡入 0.3s,有结束时间才在最后 0.5s 淡出(行内 opacity 盖掉编辑台末 0.3s 统一淡出) ----
  const fin = stClamp((t * spd) / 0.3);
  const fout = 1 - stProg(t, DUR - 0.5 / spd, DUR);
  const op = Math.min(fin, fout);

  // 散落的十字标记(决定性伪随机,做视差)
  const marks = Array.from({ length: 34 }, (_, i) => ({
    p: [(stHash(i) - 0.5) * 6400 + 200, (stHash(i + 50) - 0.5) * 3600 + 100, (stHash(i + 99) - 0.5) * 4200 - 600],
    ph: stHash(i + 7) * 6.28,
  }));

  const ink = light ? "#15171c" : "#fff";
  const descInk = light ? (bare ? "rgba(20,22,28,0.9)" : "rgba(20,22,28,0.8)") : bare ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.86)";
  const cardBg = light
    ? "linear-gradient(150deg, rgba(250,250,247,.94), rgba(234,234,228,.9))"
    : "linear-gradient(150deg, rgba(22,26,36,.92), rgba(10,12,18,.88))";
  const cardSh = light
    ? "0 30px 80px rgba(0,0,0,.25), inset 0 0 0 1.5px rgba(0,0,0,.08)"
    : "0 30px 80px rgba(0,0,0,.45), inset 0 0 0 1.5px rgba(255,255,255,.10)";
  const ovInk = "#0B1210";
  const lighten = (c: number) => Math.round(c * 0.86);
  const ovBg = `linear-gradient(150deg, ${rgba(0.96)}, rgba(${lighten(acc[0])},${lighten(acc[1])},${lighten(acc[2])},0.94))`;

  return (
    <div
      className="hud hud-anchor hud-anchor--center"
      style={{
        ...offsetVars(params),
        // 满屏 3D 场景:拖动和大小自己在场景里处理,不让锚点再平移/缩放整块画布(会露出裁切边)
        ["--hud-ox" as string]: "0px",
        ["--hud-oy" as string]: "0px",
        ["--hud-scale" as string]: 1,
        width: SW,
        height: SH,
        overflow: "hidden",
        opacity: op,
        pointerEvents: "none",
        fontFamily: '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif',
      }}
    >
      <div style={{ position: "absolute", inset: 0, transform: screenTf, transformOrigin: "0 0" }}>
        <div style={{ position: "absolute", inset: 0, perspective: `${ST_PERS}px`, perspectiveOrigin: `${cx}px ${cy}px` }}>
          <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transformStyle: "preserve-3d", transform: worldTf }}>
            {/* 路线虚线:随行程逐段画出 + 流动 */}
            {poses.slice(1).map((o, i) => {
              const sg = stSegTf(poses[i].p, o.p);
              const g = stProg(t, legs[i][0], legs[i][1]);
              return (
                <div key={`r${i}`} style={{ position: "absolute", left: 0, top: 0, transformStyle: "preserve-3d", transform: sg.tf }}>
                  {[0, 90].map((rx) => (
                    <div
                      key={rx}
                      style={{
                        position: "absolute", left: 0, top: -2, height: 4, width: sg.len, borderRadius: 2,
                        transformOrigin: "0 50%", transform: `rotateX(${rx}deg)`,
                        background: `repeating-linear-gradient(90deg, ${rgba(0.85)} 0 26px, transparent 26px 44px)`,
                        backgroundPosition: `${(t * spd * 60).toFixed(1)}px 0`,
                        clipPath: `inset(0 ${((1 - stIO(g)) * 100).toFixed(2)}% 0 0)`,
                        opacity: g > 0 ? 0.75 : 0,
                      }}
                    />
                  ))}
                </div>
              );
            })}
            {marks.map((m, i) => (
              <div key={`m${i}`} style={{ position: "absolute", left: 0, top: 0, transform: `translate3d(${m.p[0]}px,${m.p[1]}px,${m.p[2]}px)` }}>
                <div style={{ position: "absolute", left: -14, top: -14, width: 28, height: 28, opacity: 0.25 + 0.25 * Math.sin(t * spd * 1.6 + m.ph) }}>
                  <div style={{ position: "absolute", left: 13, top: 0, width: 2, height: 28, background: light ? "rgba(20,22,28,.45)" : "rgba(255,255,255,.55)" }} />
                  <div style={{ position: "absolute", left: 0, top: 13, width: 28, height: 2, background: light ? "rgba(20,22,28,.45)" : "rgba(255,255,255,.55)" }} />
                </div>
              </div>
            ))}
            {stops.map((st, i) => {
              const o = poses[i];
              const L = lays[i];
              const f = t < 0.05 && i !== 0 ? 0 : focusOf(i);
              const glow = i === ovIdx ? f : from === ovIdx && to === ovIdx ? 0 : f;
              // 到站时的内容入场
              const a = stClamp(((t - arrive[i]) * spd) / 0.7);
              const ea = stOut(a);
              const eb = stBack(stClamp(((t - arrive[i]) * spd - 0.12) / 0.6));
              const pre = t < arrive[i] ? 0 : 1;
              const lineIn = stClamp(((t - arrive[i]) * spd - 0.25) / 0.45);
              const lineX = (1 - stOut(stClamp(((t - arrive[i]) * spd - 0.25) / 0.5))) * -18;
              const ov = st.ov;
              const plain = bare && !ov;
              const fg = ov ? ovInk : ink;
              const kCol = ov ? ovInk : rgba(1);
              const filt = `brightness(${(0.42 + 0.58 * f).toFixed(3)}) blur(${((1 - f) * 3.2).toFixed(2)}px) saturate(${(0.5 + 0.5 * f).toFixed(3)})`;
              return (
                <div key={`c${i}`} style={{ position: "absolute", left: 0, top: 0, transformStyle: "preserve-3d", transform: `translate3d(${o.p[0]}px,${o.p[1]}px,${o.p[2]}px) rotateY(${o.yaw}deg) rotateZ(${o.roll}deg) scale(${o.sc})` }}>
                  <div
                    style={{
                      position: "absolute", left: -L.w / 2, top: -L.h / 2, width: L.w, height: L.h, borderRadius: 22,
                      background: ov ? ovBg : plain ? "transparent" : cardBg,
                      boxShadow: plain ? "none" : ov ? "0 30px 80px rgba(0,0,0,.35)" : cardSh,
                      color: fg, overflow: "hidden", backfaceVisibility: "hidden",
                      filter: plain ? `${filt} ${BARE_SHADOW}` : filt,
                    }}
                  >
                    {st.n ? (
                      <div style={{
                        position: "absolute", right: -14, bottom: -74, fontSize: 300, fontWeight: 800, lineHeight: 1, color: "transparent",
                        WebkitTextStroke: `2px ${rgba(0.22)}`, letterSpacing: -12, fontFamily: '"SF Pro Display","Helvetica Neue",Arial,sans-serif',
                        transform: `translateX(${((1 - ea) * 40 + Math.sin(t * spd * 0.8 + i) * 4).toFixed(2)}px)`,
                      }}>{st.n}</div>
                    ) : null}
                    <div style={{
                      position: "absolute", left: 52, top: 46, fontSize: L.kFs, fontWeight: 600, color: kCol, whiteSpace: "nowrap",
                      fontFamily: '"SF Mono",Menlo,monospace', display: "flex", alignItems: "center", gap: 14,
                      letterSpacing: `${(2 + (1 - ea) * 10).toFixed(2)}px`,
                    }}>
                      <i style={{ display: "block", width: 10, height: 10, borderRadius: "50%", background: kCol, boxShadow: ov ? "none" : `0 0 12px ${rgba(1)}` }} />
                      <span>{st.k}</span>
                    </div>
                    <div style={{
                      position: "absolute", left: 50, top: L.titleTop, fontSize: L.title.fs, fontWeight: 800, letterSpacing: (4 * L.title.fs) / 92,
                      lineHeight: 1.1, whiteSpace: "nowrap", transform: `translateY(${((1 - eb) * 26).toFixed(2)}px)`,
                    }}>
                      {L.title.lines.map((ln, j) => <div key={j}>{ln}</div>)}
                    </div>
                    <div style={{
                      position: "absolute", left: 52, top: L.barTop, width: 120, height: 6, borderRadius: 3, background: ov ? ovInk : rgba(1),
                      transformOrigin: "0 50%", transform: `scaleX(${pre ? ea.toFixed(4) : 0.25})`,
                    }} />
                    {L.desc ? (
                      <div style={{
                        position: "absolute", left: 52, top: L.descTop, right: 40, fontSize: L.desc.fs, fontWeight: 500, lineHeight: 1.4, whiteSpace: "nowrap",
                        color: ov ? "rgba(11,18,16,.82)" : descInk, opacity: 0.35 + 0.65 * lineIn, transform: `translateX(${lineX.toFixed(2)}px)`,
                      }}>
                        {L.desc.lines.map((ln, j) => <div key={j}>{ln}</div>)}
                      </div>
                    ) : null}
                    {plain ? null : (
                      <div style={{
                        position: "absolute", inset: 0, borderRadius: 22, pointerEvents: "none", opacity: glow,
                        boxShadow: ov ? `inset 0 0 0 2px rgba(255,255,255,.6), 0 0 60px ${rgba(0.5)}` : `inset 0 0 0 2px ${rgba(0.85)}, 0 0 46px ${rgba(0.35)}`,
                      }} />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function SpaceTour(props: EffectProps<SpaceTourParams>) {
  return useEmph() === "plate" ? <SpaceTourPlate {...props} /> : <SpaceTourClassic {...props} />;
}

export const spaceTourDef: EffectDef<SpaceTourParams> = {
  id: "space-tour",
  name: "SpaceTour",
  description: "空间巡游 · 三张卡散在 3D 空间里,镜头逐站飞过去对齐,末站拉远看全貌",
  tags: ["3D 浮屏", "推近定格"],
  selfPosition: true,
  vTier: "full",

  defaults: {
    theme: "dark",
    label: "STEP",
    t1: "先定位问题",
    d1: "一句话说清楚要解决什么",
    t2: "换个角度看",
    d2: "把同一件事转 40° 再看一遍",
    t3: "把框架转过来",
    d3: "整个画框立起来,这一站文案要短",
    t4: "三步连起来看",
    d4: "退远一点,整条路线一目了然",
    holdMs: 1300,
    flyMs: 960,
    swing: 40,
    spin: true,
    zoomOut: 3.1,
    cardW: 520,
    loop: false,
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    { key: "label", label: "站号前缀", type: "text" },
    { key: "t1", label: "第一站 · 标题", type: "text" },
    { key: "d1", label: "第一站 · 一句话(可空)", type: "text" },
    { key: "t2", label: "第二站 · 标题", type: "text" },
    { key: "d2", label: "第二站 · 一句话(可空)", type: "text" },
    { key: "t3", label: "第三站 · 标题(要短)", type: "text" },
    { key: "d3", label: "第三站 · 一句话(可空)", type: "text" },
    { key: "t4", label: "总览 · 标题", type: "text" },
    { key: "d4", label: "总览 · 一句话(可空)", type: "text" },
    { key: "holdMs", label: "每站停留", type: "range", min: 600, max: 4000, step: 100, unit: "ms" },
    { key: "flyMs", label: "飞行时长", type: "range", min: 400, max: 2000, step: 40, unit: "ms" },
    { key: "swing", label: "第二站侧转角", type: "range", min: 0, max: 70, step: 5, unit: "°" },
    { key: "spin", label: "第三站画框立起来", type: "toggle" },
    { key: "zoomOut", label: "总览拉远倍数", type: "range", min: 1.6, max: 4.5, step: 0.1, unit: "×" },
    { key: "cardW", label: "卡片宽", type: "range", min: 360, max: 720, step: 10, unit: "px" },
    { key: "loop", label: "循环(总览后飞回第一站)", type: "toggle" },
    { key: "accent", label: "第一站颜色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: SpaceTour,
};

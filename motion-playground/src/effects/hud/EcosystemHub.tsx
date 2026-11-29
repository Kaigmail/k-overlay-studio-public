import { useId, type CSSProperties, type ReactNode } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import {
  ACCENT_OPTIONS,
  ACCENT_SWATCH,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  REFLOW_CONTROL,
} from "./accent";

export interface EcosystemHubParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  hub: string;
  icons: string; // "图标,名称|..."
  accent: string; // hub 色
  hubSub?: string; // 精修版:中心球里的小字,留空不显示
  nodeMark?: "icon" | "num" | "dot"; // 精修版:节点圆片里放什么
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

const CYCLE = ["blue", "teal", "violet", "pink"];
const SIZE = 640;
const CENTER = SIZE / 2;
const ORBIT = 234;
const STAGGER = 150;

function EcosystemHubClassic({ params, playToken }: EffectProps<EcosystemHubParams>) {
  const { position, hub, icons, accent } = params;
  const entered = useEnter(playToken);
  const list = icons.split("|").map((c) => {
    const [ic, label] = c.split(",");
    return { ic: (ic ?? "").trim(), label: (label ?? "").trim() };
  });
  const n = list.length;

  const nodes = list.map((item, i) => {
    const ang = (-90 + i * (360 / n)) * (Math.PI / 180);
    const x = CENTER + ORBIT * Math.cos(ang);
    const y = CENTER + ORBIT * Math.sin(ang);
    const color = ACCENT_VAR[CYCLE[i % CYCLE.length]];
    const len = Math.hypot(x - CENTER, y - CENTER);
    return { ...item, x, y, color, len, delay: 200 + i * STAGGER };
  });

  return (
    <div
      className={`hud eh hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="eh-box" style={{ width: SIZE, height: SIZE }}>
        <svg className="eh-svg" viewBox={`0 0 ${SIZE} ${SIZE}`}>
          {nodes.map((nd, i) => (
            <line
              key={i}
              data-fx-role="trace" className="eh-line"
              x1={CENTER}
              y1={CENTER}
              x2={nd.x}
              y2={nd.y}
              style={{
                ["--len" as string]: nd.len,
                ["--eh-c" as string]: nd.color,
                transitionDelay: `${nd.delay}ms`,
              }}
            />
          ))}
        </svg>

        <div data-fx-role="item" className="eh-node" style={{ left: CENTER, top: CENTER }}>
          <div data-fx-role="item" className="eh-hub">
            <span className="eh-hub-mark">◆</span>
            <span className="eh-hub-lb">{hub}</span>
          </div>
        </div>

        {nodes.map((nd, i) => (
          <div
            data-fx-role="item" className="eh-node"
            key={i}
            style={{ left: nd.x, top: nd.y, transitionDelay: `${nd.delay}ms` }}
          >
            <div data-fx-role="icon" className="eh-icon" style={{ ["--eh-c" as string]: nd.color }}>
              <span className="ic">{nd.ic}</span>
              <span className="lb">{nd.label}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── 新动效(醒目=垫底板 / 无底板):逐拍照搬隔离参考作品「生态连接」的 renderAt ──
   中心球弹簧弹出(0s)→ 每 0.15s 从中心长出一根线(0.2s 起),线快到头时节点带过冲弹出、标签像抽屉一样展开;
   停留:虚线轨道慢转、每 1.25s 一圈涟漪、中心呼吸、节点各自漂浮、光点从节点流向中心(汇入);
   有终点时最后 0.5s 倒序收标签和节点、线缩回中心、中心回弹缩没、底板淡出。
   通用化:节点数量/名字/图标全走参数(图标名=矢量线稿,其余原样显示),中心小字、节点标记是精修版参数;
   横版居中会压脸 → 整块挪到人脸下方,节点改成扁椭圆排开。全部画面是 t 的纯函数,只用行内样式 */
const EH_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const EH_R = 228; // 节点半径(参考作品)
const EH_DISK = 62;
const EH_TAG_FS = 25;
const EH_TAG_MIN = 20;
const EH_TAG_MAXW = 230; // 标签一行最宽,超了先换行再缩字
const EH_HUB_D = 156;
const EH_HUB_DMAX = 196;
const EH_HUB_DMAX2 = 224; // 两行时球最大
const EH_PAD = 10; // 漂浮 ±3.2 + 余量
const EH_FACE_W = 1920 - 120 - 1220; // 横版左右锚点:卡宽不越过人脸线(左锚右缘 ≤ x700 / 右锚左缘 ≥ x1220)
const EH_MARGIN = 48; // 出画底线
const EH_LOW_TOP = 712; // 横版居中压脸:整块挪到人脸下方,上沿 y712
const EH_LOW_ROOM = 1080 - 40 - EH_LOW_TOP;
const EH_LOW_RX = 400; // 脸下方扁椭圆的横半径
const EH_T_IN0 = 0.2;
const EH_STAGGER = 0.15;
const EH_EXIT = 0.5;
const EH_MAX_NODES = 10;

const ehCl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ehEOut = (p: number) => 1 - Math.pow(1 - ehCl(p), 3);
const ehEIn = (p: number) => Math.pow(ehCl(p), 3);
const ehEInBack = (p: number) => {
  const q = ehCl(p);
  const s = 1.6;
  return q * q * ((s + 1) * q - s);
};
/** 阻尼弹簧(照搬):x 为经过的秒数,0→1 带一次过冲 */
function ehSpring(x: number, w = 16, z = 0.42) {
  if (x <= 0) return 0;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * x) * (Math.cos(wd * x) + ((z * w) / wd) * Math.sin(wd * x));
}
const f2 = (x: number) => +x.toFixed(2);
const f4 = (x: number) => +x.toFixed(4);

/* ── 字宽估算 + 自然换行(不拆英文单词、行首不放标点),最多两行 ── */
const ehCW = (c: string) =>
  /[⺀-鿿豈-﫿＀-￯　-〿]/.test(c) ? 1 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : c === " " ? 0.3 : c.codePointAt(0)! > 0x2000 ? 1.1 : 0.6;
const ehW = (txt: string, fs: number, ls: number) => Array.from(txt).reduce((a, c) => a + ehCW(c) * fs + ls, 0);
const EH_NO_HEAD = /^[，。、！？：；）」』,.!?:;)\]]/;
function ehTokens(txt: string): string[] {
  return txt.match(/[A-Za-z0-9.+\-_'&]+|\s+|./gu) ?? [];
}
/** 一行放得下就一行;否则找最均衡的两行断点;都放不下返回 null */
function ehWrap(txt: string, fs: number, ls: number, maxW: number): string[] | null {
  if (ehW(txt, fs, ls) <= maxW) return [txt];
  const tk = ehTokens(txt);
  let best: string[] | null = null;
  let bestW = Infinity;
  for (let k = 1; k < tk.length; k++) {
    const a = tk.slice(0, k).join("").trim();
    const b = tk.slice(k).join("").trim();
    if (!a || !b || EH_NO_HEAD.test(b)) continue;
    const w = Math.max(ehW(a, fs, ls), ehW(b, fs, ls));
    if (w <= maxW && w < bestW) {
      bestW = w;
      best = [a, b];
    }
  }
  return best;
}
/** 先换行,两行还放不下才缩字号;到下限仍放不下就按字硬拆两行 */
function ehFit(txt: string, fs0: number, fsMin: number, ls: number, maxW: number) {
  for (let fs = fs0; fs >= fsMin; fs--) {
    const lines = ehWrap(txt, fs, ls, maxW);
    if (lines) return { lines, fs, w: Math.max(...lines.map((l) => ehW(l, fs, ls))) };
  }
  const cs = Array.from(txt);
  const h = Math.ceil(cs.length / 2);
  const lines = [cs.slice(0, h).join(""), cs.slice(h).join("")].filter(Boolean);
  return { lines, fs: fsMin, w: Math.max(...lines.map((l) => ehW(l, fsMin, ls))) };
}

function ehFit1(txt: string, fs0: number, fsMin: number, ls: number, maxW: number) {
  for (let fs = fs0; fs >= fsMin; fs--) {
    const w = ehW(txt, fs, ls);
    if (w <= maxW) return { lines: [txt], fs, w };
  }
  return null;
}

/* ── 配色:没选色时用参考作品的琥珀原色;其余强调色按同样的明暗关系推出来 ── */
type Rgb = [number, number, number];
const ehMix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const ehCss = (c: Rgb, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const ehHex = (h: string): Rgb => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
function ehPalette(accent: string) {
  if (!accent) {
    return {
      light: "#FFD884", mid: "#FFB24A", dark: "#F2782E", ink: "#2A1606",
      glow: "rgba(242,120,46,.45)", inset: "rgba(140,50,0,.25)",
      line: "#FFC979", ring: "rgba(255,190,100,.85)", halo: "rgba(255,178,74,.12)",
      icon: "#FFE2B0", orbit: "#FFE2B0", ripple: "#FFB24A", spark: "#FFB24A", dot: "#FFF4DE",
    };
  }
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#f0a24f";
  const a = ehHex(hex);
  const W: Rgb = [255, 255, 255];
  const K: Rgb = [0, 0, 0];
  return {
    light: ehCss(ehMix(a, W, 0.45)), mid: ehCss(a), dark: ehCss(ehMix(a, K, 0.14)), ink: ehCss(ehMix(a, K, 0.86)),
    glow: ehCss(ehMix(a, K, 0.14), 0.45), inset: ehCss(ehMix(a, K, 0.55), 0.25),
    line: ehCss(ehMix(a, W, 0.3)), ring: ehCss(ehMix(a, W, 0.3), 0.85), halo: ehCss(a, 0.12),
    icon: ehCss(ehMix(a, W, 0.65)), orbit: ehCss(ehMix(a, W, 0.65)), ripple: ehCss(a), spark: ehCss(a), dot: ehCss(ehMix(a, W, 0.88)),
  };
}

type EhItem = { ic: string; label: string };
type EhNode = EhItem & {
  i: number; dx: number; dy: number; ux: number; uy: number; left: boolean;
  lines: string[]; fs: number; tagW: number; tagH: number; w: number; h: number;
};

/** 版面:以中心球为原点排出各节点,返回包围盒(rx/ry = 节点所在椭圆的横/纵半径;stack 时相等) */
function ehLayout(items: EhItem[], hubTxt: string, hubSub: string, rx: number, ry: number, tagMaxW = EH_TAG_MAXW) {
  // 中心球:一行放得下就一行(球按字变大,最多 196),否则两行,再不行缩字
  let hubFs = 38;
  let hubLines = [hubTxt];
  let D = EH_HUB_D;
  if (hubTxt) {
    const one = ehW(hubTxt, 38, 2);
    if (one <= 0.84 * EH_HUB_DMAX) {
      D = Math.max(EH_HUB_D, Math.min(EH_HUB_DMAX, one / 0.84));
    } else {
      const ft = ehFit(hubTxt, 38, 24, 2, 0.7 * EH_HUB_DMAX2);
      hubFs = ft.fs;
      hubLines = ft.lines;
      D = Math.max(EH_HUB_D, Math.min(EH_HUB_DMAX2, ft.w / 0.7));
    }
  }
  const subFs = hubSub ? Math.max(10, Math.min(14, (0.62 * D - 3 * Array.from(hubSub).length) / Math.max(0.5, ehW(hubSub, 1, 0)))) : 0;
  const n = items.length;
  const nodes: EhNode[] = items.map((it, i) => {
    const a = ((-90 + (i * 360) / n) * Math.PI) / 180;
    const dx = Math.cos(a) * rx;
    const dy = Math.sin(a) * ry;
    const len = Math.hypot(dx, dy) || 1;
    const left = Math.cos(a) < -0.2;
    // 节点多(≥7)时相邻节点挨得近,两行标签会撞到下一个圆片:先单行缩字,缩到下限才换行
    const one = n >= 7 && it.label ? ehFit1(it.label, EH_TAG_FS, EH_TAG_MIN + 2, 1, tagMaxW) : null;
    const ft = one ?? (it.label ? ehFit(it.label, EH_TAG_FS, EH_TAG_MIN, 1, tagMaxW) : null);
    const textW = ft ? Math.ceil(ft.w * 1.04) : 0;
    const tagW = ft ? 34 + 22 + textW : 0;
    const tagH = !ft ? 0 : ft.lines.length === 1 ? 50 : Math.round(ft.lines.length * ft.fs * 1.25 + 18);
    const w = ft ? EH_DISK - 22 + tagW : EH_DISK;
    const h = Math.max(EH_DISK, tagH);
    return { ...it, i, dx, dy, ux: dx / len, uy: dy / len, left, lines: ft?.lines ?? [], fs: ft?.fs ?? EH_TAG_FS, tagW, tagH, w, h };
  });
  let x0 = -D / 2, x1 = D / 2, y0 = -D / 2, y1 = D / 2;
  for (const nd of nodes) {
    const l = nd.left ? nd.dx + 31 - nd.w : nd.dx - 31;
    x0 = Math.min(x0, l);
    x1 = Math.max(x1, l + nd.w);
    y0 = Math.min(y0, nd.dy - nd.h / 2);
    y1 = Math.max(y1, nd.dy + nd.h / 2);
  }
  return { D, hubFs, hubLines, subFs, nodes, x0: x0 - EH_PAD, x1: x1 + EH_PAD, y0: y0 - EH_PAD, y1: y1 + EH_PAD, rx, ry };
}

function EhMark({ mark, ic, i, color, dotColor }: { mark: string; ic: string; i: number; color: string; dotColor: string }): ReactNode {
  if (mark === "num") return <span style={{ color, fontSize: 26, fontWeight: 800, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{i + 1}</span>;
  if (mark === "dot" || !ic) return <span style={{ width: 14, height: 14, borderRadius: "50%", background: dotColor, display: "block" }} />;
  if (hasVecIcon(ic)) {
    return (
      <span style={{ color, display: "flex" }}>
        <VecIcon name={ic} size={32} />
      </span>
    );
  }
  const len = Array.from(ic).length;
  return <span style={{ color, fontSize: len > 2 ? 18 : 28, fontWeight: 700, lineHeight: 1, whiteSpace: "nowrap" }}>{ic}</span>;
}

function EcosystemHubPlate({ params, playToken }: EffectProps<EcosystemHubParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉中心身后的深色圆形底板、节点圆片的深色底和投影、标签的深色胶囊;中心球/连线/描边圈/图标/光点照留,字靠投影托住
  const { position, hub, icons, accent } = params;
  const uid = useId().replace(/:/g, "");
  const t0 = useCardElapsed(params as EcosystemHubParams & { __start?: number; __t?: number }, playToken);
  const spd = usePlateSpeed(); // 动画速度:没有卡点参数,整套动作用「卡内时间 × 速度」走,退场仍对齐真实结束时刻
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string; centerOnStage?: boolean };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) * spd : Infinity; // 加速后的卡内时间轴上的结束点
  const fin = Number.isFinite(DUR);
  const OUT = DUR - EH_EXIT;
  const t = Math.max(0, Math.min(DUR, t0 * spd));
  const pal = ehPalette(accent);
  const mark = params.nodeMark === "num" || params.nodeMark === "dot" ? params.nodeMark : "icon";
  const hubSub = String(params.hubSub ?? "HUB").trim();
  const hubTxt = String(hub ?? "").trim();

  const items: EhItem[] = String(icons ?? "")
    .split("|")
    .map((c) => {
      const at = c.search(/[,，]/);
      return at < 0 ? { ic: "", label: c.trim() } : { ic: c.slice(0, at).trim(), label: c.slice(at + 1).trim() };
    })
    .filter((it) => it.ic || it.label)
    .slice(0, EH_MAX_NODES);
  const n = items.length;

  // ── 版面尺寸:躲脸约束只按默认大小、默认位置(scale=1、offset=0)算;不出画按真实 scale / offset 算 ──
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const onStage = extra.centerOnStage === true; // 「换卡居中」交给 hud.css 的中心缩放
  const side = onStage || position === "center" ? "center" : position === "right" ? "right" : "left";
  const low = !vertical && !onStage && side === "center"; // 横版居中会压脸:整块挪到人脸下方,节点排成扁椭圆
  const vHalf = vertical && !onStage && extra.vTier === "half"; // 竖版半让档:卡从 y96 往下挂,只能用到 y700
  // 左右锚点:卡往画面边外推 pull(最多推到离画面边 48,即锚点 120 − 48 = 72),给人脸线前多腾 72px;
  // 用户往边上拖时 pull 跟着收,卡停在离边 48 处(只防出画)
  const PULL = 120 - EH_MARGIN;
  const pullAt = (x: number) => (onStage || side === "center" ? 0 : Math.max(0, Math.min(PULL, (PULL + (side === "left" ? x : -x)) / s)));
  const pull = pullAt(ox);
  const frameAt = (x: number) =>
    side === "left" ? (SW - EH_MARGIN - 120 - x) / s + pullAt(x) : side === "right" ? (SW - 120 + x - EH_MARGIN) / s + pullAt(x) : (SW - 2 * EH_MARGIN - 2 * Math.abs(x)) / s;
  const frameW = frameAt(ox);
  const faceW = vertical || side === "center" ? Infinity : EH_FACE_W + PULL; // 躲脸按默认位置(pull 满 72)算
  // 锁住版式(默认):半径/标签宽按没拖动时算,拖到哪样子都不变,出画只靠 fitOf 整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const maxW = Math.min(faceW, params.reflowOnDrag ? frameW : frameAt(0));
  const frameH = vHalf || low ? (SH - 2 * EH_MARGIN) / s : (SH - 2 * EH_MARGIN - 2 * Math.abs(oy)) / s;
  // 高度上限:竖版半让区 y96–700、横版脸下方那条带都按 scale=1 算(躲脸);不出画按真实 scale / offset
  const maxH = Math.min(vHalf ? 700 - 96 : low ? EH_LOW_ROOM : Infinity, frameH);
  const boxW = (q: ReturnType<typeof ehLayout>) => (side === "center" ? 2 * Math.max(-q.x0, q.x1) : q.x1 - q.x0);
  const fitOf = (q: ReturnType<typeof ehLayout>) => Math.min(1, maxH / (q.y1 - q.y0), maxW / boxW(q), frameW / boxW(q));
  // 太宽时:先把横半径压扁成椭圆(纵半径不动),再一起收半径(线最短也留 ~60px),还放不下才整体缩小;
  // 整体缩小后标签字要 ≥18:不够就收窄标签(多换一行)重排
  const solve = (tagMaxW: number) => {
    let q = ehLayout(items, hubTxt, hubSub, low ? EH_LOW_RX : EH_R, low ? 0 : EH_R, tagMaxW);
    if (low) q = ehLayout(items, hubTxt, hubSub, EH_LOW_RX, q.D / 2 + 57, tagMaxW);
    const rMin = q.D / 2 + 31 + 64;
    if (low) {
      for (let r = EH_LOW_RX - 4; boxW(q) > maxW && r >= 2 * rMin; r -= 4) q = ehLayout(items, hubTxt, hubSub, r, q.D / 2 + 57, tagMaxW);
      return q;
    }
    let rx = EH_R;
    let ry = EH_R;
    while (boxW(q) > maxW && rx - 4 >= Math.max(rMin, EH_R * 0.7)) q = ehLayout(items, hubTxt, hubSub, (rx -= 4), ry, tagMaxW);
    while (boxW(q) > maxW && rx - 4 >= rMin) q = ehLayout(items, hubTxt, hubSub, (rx -= 4), (ry = Math.max(rx, ry - 4)), tagMaxW);
    return q;
  };
  const minFs = (q: ReturnType<typeof ehLayout>) => Math.min(EH_TAG_FS, ...q.nodes.filter((nd) => nd.tagW > 0).map((nd) => nd.fs));
  let L = solve(EH_TAG_MAXW);
  for (let tw = EH_TAG_MAXW - 30; minFs(L) * fitOf(L) < 18 && tw >= 110; tw -= 30) L = solve(tw);
  const W = Math.round(boxW(L));
  const H = Math.round(L.y1 - L.y0);
  const hx = side === "center" ? W / 2 : -L.x0;
  const hy = -L.y0;
  const fit = fitOf(L);
  // 竖版半让档 / 横版脸下方:从上沿往下放大;放大后快出下边时整块上移(scale=1 时恒为 96 / 712)
  const vTopHalf = Math.round(Math.min(96, SH - EH_MARGIN - H * fit * s));
  const vTopLow = Math.round(Math.max(EH_MARGIN - oy, Math.min(EH_LOW_TOP, SH - EH_MARGIN - oy - H * fit * s)));
  const anchorFix: CSSProperties = onStage
    ? {}
    : low
      ? { top: vTopLow, bottom: "auto", ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 0" }
      : side === "right"
        ? { transformOrigin: vHalf ? "100% 0" : "100% 50%", ...(vHalf ? { top: vTopHalf } : null) } // 右锚从右边缘缩放:拉大只往左长
        : vHalf
          ? { transformOrigin: side === "center" ? "50% 0" : "0 0", top: vTopHalf }
          : {};

  // ── 时间轴(照搬 renderAt) ──
  const HUB_R = L.D / 2;
  const plateIn = ehEOut(t / 0.45);
  const plateOut = fin ? 1 - ehEIn(ehCl((t - (DUR - 0.3)) / 0.3)) : 1;
  const hubIn = ehSpring(t, 15, 0.45);
  const hubOut = fin ? ehEInBack(ehCl((t - (DUR - 0.28)) / 0.28)) : 0;
  const breathe = 1 + 0.025 * Math.sin((t - 0.6) * 2.6) * ehCl((t - 0.5) / 0.4);
  const hs = Math.max(0, hubIn * breathe * (1 - hubOut));
  const hubOp = ehCl(t / 0.12) * (fin ? 1 - ehCl((t - (DUR - 0.1)) / 0.1) : 1);
  const orbIn = ehEOut((t - 0.15) / 0.5) * (fin ? 1 - ehEIn(ehCl((t - (OUT + 0.05)) / 0.35)) : 1);
  const rp = t < 0.35 ? -1 : ((t - 0.35) % 1.25) / 1.25;
  const rippleOn = rp >= 0 && !(fin && t > OUT);
  const rippleAdd = 120 * Math.min(1, L.ry / EH_R);
  // 底板:参考作品是 760 的圆(半径 = 节点半径 × 380/228),脸下方扁椭圆时跟着变扁
  const plRx = (L.rx * 380) / EH_R;
  const plRy = (L.ry * 380) / EH_R;

  const nodes = L.nodes.map((nd) => {
    const n0 = EH_T_IN0 + EH_STAGGER * nd.i;
    const lineP = ehEOut((t - n0) / 0.32); // 连线从中心长出
    const popT = t - (n0 + 0.2); // 线快到头时节点弹出
    const pop = ehSpring(popT, 17, 0.4);
    const tagP = ehEOut((t - (n0 + 0.32)) / 0.35); // 标签展开
    // 退场:倒序,先收标签与节点,再把线收回中心
    const oT = OUT + (n - 1 - nd.i) * 0.045;
    const nOut = fin ? ehCl((t - oT) / 0.24) : 0;
    const lOut = fin ? ehEIn(ehCl((t - oT - 0.08) / 0.24)) : 0;
    // 轻微漂浮
    const live = ehCl((t - n0 - 0.4) / 0.6);
    const fx = Math.sin(t * 1.3 + nd.i * 1.7) * 3.2 * live;
    const fy = Math.cos(t * 1.1 + nd.i * 2.3) * 3.2 * live;
    // 弹出时从中心方向滑过来一点
    const slide = (1 - ehEOut(popT / 0.4)) * 26;
    const x = hx + nd.dx + fx - nd.ux * slide;
    const y = hy + nd.dy + fy - nd.uy * slide;
    const sc = Math.max(0, pop) * (1 - ehEInBack(nOut));
    const op = (popT > 0 ? ehCl(popT / 0.08) : 0) * (1 - ehCl((nOut - 0.7) / 0.3));
    const tp = tagP * (1 - ehEIn(nOut * 1.6));
    // 连线:起点在中心边缘,终点跟着节点
    const sx = hx + nd.ux * (HUB_R + 4);
    const sy = hy + nd.uy * (HUB_R + 4);
    const len = lineP * (1 - lOut);
    // 光点:节点 → 中心,汇入
    const flowOn = ehCl((t - n0 - 0.55) / 0.3) * (fin ? 1 - ehCl((t - OUT) / 0.15) : 1);
    let ph = ((t - n0) * 0.85 + nd.i * 0.23) % 1;
    if (ph < 0) ph += 1;
    const fade = Math.sin(ph * Math.PI) * flowOn;
    return {
      nd, x, y, sc, op, tp, sx, sy, len,
      ex: sx + (x - sx) * len, ey: sy + (y - sy) * len,
      px: x + (sx - x) * ph, py: y + (sy - y) * ph, fade,
    };
  });

  return (
    <div
      className={`hud ehx hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...anchorFix }}
    >
      {/* 外框按缩放后的版面占位,锚点不随动画漂 */}
      <div style={{ position: "relative", width: W * fit, height: H * fit, flex: "none", marginLeft: side === "left" ? -pull : undefined, marginRight: side === "right" ? -pull : undefined }}>
        <div
          data-fx-role="group"
          style={{
            position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "0 0",
            transform: fit < 1 ? `scale(${f4(fit)})` : undefined, fontFamily: EH_FONT, WebkitFontSmoothing: "antialiased",
          }}
        >
          {!bare && (
            <div
              style={{
                position: "absolute", left: f2(hx - plRx), top: f2(hy - plRy), width: f2(2 * plRx), height: f2(2 * plRy), borderRadius: "50%", pointerEvents: "none",
                background: "radial-gradient(ellipse, rgba(12,13,18,.62) 0%, rgba(12,13,18,.48) 45%, rgba(12,13,18,0) 70%)",
                opacity: f4(plateIn * plateOut), transform: `scale(${f4(0.85 + 0.15 * plateIn)})`,
              }}
            />
          )}
          <svg
            width={W}
            height={H}
            viewBox={`0 0 ${W} ${H}`}
            style={{ position: "absolute", left: 0, top: 0, overflow: "visible", filter: bare ? "drop-shadow(0 1px 2px rgba(0,0,0,0.55))" : undefined }}
          >
            <defs>
              <filter id={`ehg${uid}`} x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>
            {rippleOn && (
              <circle cx={f2(hx)} cy={f2(hy)} r={f2(HUB_R + ehEOut(rp) * rippleAdd)} fill="none" stroke={pal.ripple} strokeWidth={2} opacity={f4(0.55 * (1 - rp))} />
            )}
            <circle
              cx={f2(hx)} cy={f2(hy)} r={f2(HUB_R + 14 + 6 * (1 - orbIn))} fill="none" stroke={pal.orbit} strokeWidth={1.5} strokeDasharray="3 9" strokeLinecap="round"
              opacity={f4(0.75 * orbIn)} transform={`rotate(${f2(t * 28)} ${f2(hx)} ${f2(hy)})`}
            />
            {nodes.map((q) => (
              <line key={`l${q.nd.i}`} x1={f2(q.sx)} y1={f2(q.sy)} x2={f2(q.ex)} y2={f2(q.ey)} stroke={pal.line} strokeWidth={2.2} strokeLinecap="round" opacity={q.len > 0.001 ? 0.85 : 0} />
            ))}
            {nodes.map((q) => (
              <g key={`s${q.nd.i}`}>
                <circle cx={f2(q.px)} cy={f2(q.py)} r={7} fill={pal.spark} filter={`url(#ehg${uid})`} opacity={f4(q.fade * 0.8)} />
                <circle cx={f2(q.px)} cy={f2(q.py)} r={3.2} fill={pal.dot} opacity={f4(q.fade)} />
              </g>
            ))}
          </svg>

          {nodes.map((q) => {
            const nd = q.nd;
            const tagClip = nd.left
              ? `inset(0 0 0 ${f2((1 - q.tp) * 100)}% round 25px 0 0 25px)`
              : `inset(0 ${f2((1 - q.tp) * 100)}% 0 0 round 0 25px 25px 0)`;
            return (
              <div
                key={`n${nd.i}`}
                data-fx-role="item"
                style={{
                  position: "absolute", left: f2(nd.left ? q.x - nd.w + 31 : q.x - 31), top: f2(q.y - nd.h / 2), height: nd.h,
                  display: "flex", alignItems: "center", flexDirection: nd.left ? "row-reverse" : "row",
                  transformOrigin: `${nd.left ? nd.w - 31 : 31}px ${nd.h / 2}px`, transform: `scale(${f4(q.sc)})`, opacity: f4(q.op),
                  filter: bare ? BARE_SHADOW : undefined,
                }}
              >
                <div
                  data-fx-role="icon"
                  style={{
                    width: EH_DISK, height: EH_DISK, boxSizing: "border-box", borderRadius: "50%", flex: "none", position: "relative", zIndex: 2,
                    background: bare ? undefined : "#17181F", border: `${bare ? 2.5 : 2}px solid ${bare ? pal.line : pal.ring}`,
                    boxShadow: bare ? undefined : `0 6px 22px rgba(0,0,0,.35), 0 0 0 6px ${pal.halo}`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}
                >
                  <span style={{ display: "flex", filter: bare ? "drop-shadow(0 1px 2px rgba(0,0,0,.9))" : undefined }}>
                    <EhMark mark={mark} ic={nd.ic} i={nd.i} color={pal.icon} dotColor={pal.ring} />
                  </span>
                </div>
                {nd.tagW > 0 && (
                  <div
                    style={{
                      width: nd.tagW, height: nd.tagH, boxSizing: "border-box", flex: "none", position: "relative", zIndex: 1,
                      marginLeft: nd.left ? 0 : -22, marginRight: nd.left ? -22 : 0,
                      padding: nd.left ? "0 34px 0 22px" : "0 22px 0 34px", borderRadius: nd.left ? "25px 0 0 25px" : "0 25px 25px 0",
                      background: bare ? undefined : "rgba(20,21,28,.86)", boxShadow: bare ? undefined : "0 6px 20px rgba(0,0,0,.28)",
                      display: "flex", flexDirection: "column", justifyContent: "center", alignItems: nd.left ? "flex-end" : "flex-start",
                      color: "#fff", fontSize: nd.fs, fontWeight: bare ? 700 : 600,
                      textShadow: bare ? "0 1px 2px rgba(0,0,0,.9), 0 0 10px rgba(0,0,0,.55)" : undefined, // 无底板:字全不透明 + 贴字硬影 letterSpacing: 1, lineHeight: 1.25, whiteSpace: "nowrap",
                      clipPath: tagClip, opacity: f4(ehCl(q.tp * 1.5)),
                    }}
                  >
                    {nd.lines.map((ln, k) => (
                      <span key={k}>{ln}</span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* 中心:弹出 → 呼吸 → 最后收走 */}
          <div
            data-fx-role="item"
            style={{
              position: "absolute", left: f2(hx - HUB_R), top: f2(hy - HUB_R), width: L.D, height: L.D, borderRadius: "50%",
              background: `radial-gradient(circle at 35% 30%, ${pal.light} 0%, ${pal.mid} 45%, ${pal.dark} 100%)`,
              boxShadow: `0 10px 40px ${pal.glow}, inset 0 -6px 14px ${pal.inset}, inset 0 4px 10px rgba(255,255,255,.45)`,
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: pal.ink,
              transform: `scale(${f4(hs)})`, opacity: f4(hubOp),
            }}
          >
            {hubTxt &&
              L.hubLines.map((ln, k) => (
                <b key={k} style={{ fontSize: L.hubFs, fontWeight: 800, letterSpacing: 2, lineHeight: L.hubLines.length > 1 ? 1.12 : 1, whiteSpace: "nowrap" }}>
                  {ln}
                </b>
              ))}
            {hubSub && (
              <i style={{ fontStyle: "normal", fontSize: f2(L.subFs), fontWeight: 600, letterSpacing: 3, opacity: 0.7, marginTop: hubTxt ? 8 : 0, whiteSpace: "nowrap" }}>
                {hubSub}
              </i>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板/无底板时换成 EcosystemHubPlate(逐帧动画版);其余情况原卡原样 */
function EcosystemHub(props: EffectProps<EcosystemHubParams>) {
  return useEmph() === "plate" ? <EcosystemHubPlate {...props} /> : <EcosystemHubClassic {...props} />;
}

export const ecosystemHubDef: EffectDef<EcosystemHubParams> = {
  id: "ecosystem-hub",
  vTier: "full",
  name: "EcosystemHub",
  description: "生态连接图 · 外部工具连线接入中心",
  tags: ["生长描画", "逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    hub: "中心",
    icons: "🔗,工具一|✉,工具二|📄,工具三|◎,工具四|▲,工具五|✱,工具六",
    accent: "blue",
    hubSub: "HUB",
    nodeMark: "icon",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "居中", value: "center" },
        { label: "右侧", value: "right" },
        { label: "左侧", value: "left" },
      ],
    },
    { key: "hub", label: "中心名称", type: "text" },
    { key: "icons", label: "外部工具(图标,名称 用 | 分隔)", type: "text" },
    { key: "accent", label: "中心色", type: "select", options: ACCENT_OPTIONS },
    { key: "hubSub", label: "中心小字(精修版)", type: "text" },
    {
      key: "nodeMark",
      label: "节点标记(精修版)",
      type: "select",
      options: [
        { label: "图标", value: "icon" },
        { label: "序号", value: "num" },
        { label: "圆点", value: "dot" },
      ],
    },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: EcosystemHub,
};

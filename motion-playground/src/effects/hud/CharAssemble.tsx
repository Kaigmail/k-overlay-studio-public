import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { useEmph, EMPH_CONTROL, BARE_SHADOW, usePlateBare } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { useStageRatio } from "../../stage";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  GLASS_CONTROLS,
  GLASS_DEFAULTS,
  glassClass,
  glassVars,
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface CharAssembleParams {
  theme: "dark" | "light";
  position: "center" | "top" | "bottom";
  lead: string; // 引导小字(可空)
  word: string; // 聚拢的关键词;夹 *词* 的那几个字换成第二个颜色
  /** 大字开始聚拢的时刻(相对本卡 start,秒;0 = 进场就拼)——卡口播稿用 */
  wordAt?: number;
  accent: string;
  /** *词* 的颜色:ink = 跟主题的墨色(暗片白/亮片深),其余同强调色 */
  hotAccent?: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
}

/** 拆成「字 + 是不是 *词* 里的」:一句里挑一个词换色,对比才立得住 */
function markChars(word: string) {
  const out: { ch: string; hot: boolean }[] = [];
  for (const seg of (word ?? "").split(/(\*[^*]+\*)/)) {
    if (!seg) continue;
    const hot = seg.startsWith("*") && seg.endsWith("*") && seg.length > 2;
    for (const ch of Array.from(hot ? seg.slice(1, -1) : seg)) out.push({ ch, hot });
  }
  return out;
}

/** 确定性伪随机:同一索引每次散开位置一致(不会闪变) */
function scatter(i: number) {
  const dx = Math.sin(i * 12.9898) * 260;
  const dy = Math.cos(i * 78.233) * 180 - 60;
  const rot = Math.sin(i * 43.7) * 24;
  return { dx, dy, rot };
}

/* ════════ 醒目 · 垫底板:照隔离 Opus「关键词爆点 · 减少自由度」逐拍移植 ════════
   每个字切成上中下 3 片,先各自漂浮旋转,再按「锁旋转 → 锁水平 → 锁垂直」逐级约束,
   在 wordAt(关键词说出口那一刻)正好全部归位;同一刻四角约束框卡死、左上计数归零、
   暖光一闪、下划线划出。所有画面都是 t 的纯函数。
   尺寸:参考作品是在 scale=1.55 的这条真实 job 上做的(字 116px、板 800×196),
   所以板内一律用参考像素(ref px)排,再乘 1/1.55 —— 卡片 scale=1.55 时与参考逐像素一致,
   其他 scale 等比缩放。 */
const CAP_REF_SCALE = 1.55;
const CAP_F = 116; // 参考字号
const CAP_CH_H = 130; // 字格高 = 行高
const CAP_LINE = 150; // 两行时行距
const CAP_CH_TOP = 46;
const CAP_SLICES: [number, number][] = [[0, 35], [34, 68], [67, 100]];
const CAP_EDGE_GAP = 48; // 离画面边至少留的边
const capClamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const capProg = (t: number, a: number, b: number) => Number.isFinite(a) ? capClamp((t - a) / (b - a), 0, 1) : 0;
const capEaseOut = (p: number) => 1 - Math.pow(1 - p, 3);
const capEaseIn = (p: number) => p * p * p;
const capEaseInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
/** 确定性伪随机(参考作品原样) */
const capRnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** 阻尼弹簧:t<0 为 0(参考作品原样) */
const capSpring = (t: number, f: number, d: number) => (t < 0 ? 0 : Math.exp(-d * t) * Math.sin(2 * Math.PI * f * t));
const capIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 字格宽(ref px):全角 120,拉丁按字形估算 */
function capCellW(c: string) {
  if ((c.codePointAt(0) ?? 0) >= 0x2e80) return 120;
  if (c === " ") return 36;
  if (/[A-Z0-9]/.test(c)) return 80;
  if (/[a-z]/.test(c)) return 68;
  return 50;
}
/** 相邻两格的间距:中文 14(参考作品),拉丁字母之间收紧成 2 */
const capGap = (a: string, b: string) => (capIsWord(a) && capIsWord(b) ? 2 : 14);
function capLineW(cs: string[]) {
  return cs.reduce((w, c, i) => w + capCellW(c) + (i > 0 ? capGap(cs[i - 1], c) : 0), 0);
}
/** 断成两行:最均衡处断;不拆英文单词、标点不放行首、尽量不拆 *词* */
function capBreakTwo(chars: { ch: string; hot: boolean }[]) {
  let best: { at: number; cost: number } | null = null;
  const cs = chars.map((c) => c.ch);
  for (let i = 1; i < chars.length; i++) {
    if (capIsWord(cs[i - 1]) && capIsWord(cs[i])) continue;
    if (/[，。、！？：；,.!?:;）)」』》]/.test(cs[i])) continue;
    const m = Math.max(capLineW(cs.slice(0, i)), capLineW(cs.slice(i)));
    const inHot = chars[i - 1].hot && chars[i].hot;
    const cost = m * (inHot ? 1.25 : 1);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  return best ? best.at : Math.ceil(chars.length / 2);
}

function CharAssemblePlate({ params, playToken }: EffectProps<CharAssembleParams>) {
  const { position, lead, word, accent, hotAccent } = params;
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板和撞击时板上的辉光;左侧色条、四角框、下划线都是内容,保留
  const t = useCardElapsed(params as unknown as { __t?: number; __start?: number }, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const ext = params as unknown as { __start?: number; __end?: number; scale?: number; __scale?: number };
  const END = typeof ext.__end === "number" ? ext.__end - (ext.__start ?? 0) : Infinity;
  const spd = usePlateSpeed(); // 动画速度:wordAt 落定时刻(HIT)不动,入场/聚拢/撞击/退场按速度加快
  const OUT = END - 0.3 / spd;
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.orange;
  // 关键词那一刻:wordAt 给了就在那一刻落定(最早 1.2s,留够聚拢的戏);没给按 1.2s(参考作品 2.4s,用户 10-10 嫌前面太慢)
  const wordAt = Number(params.wordAt) || 0;
  const HIT = wordAt > 0 ? Math.max(1.2, wordAt) : 1.2;
  // 参考时间轴 → 本卡:比 2.4 早就整段等比压缩;比 2.4 晚,入场照旧、锁定三拍整体后移贴住 HIT(中间多漂一会儿)
  const k = Math.min(1, HIT / 2.4);
  const tA = (x: number) => (x * k) / spd; // 入场类
  const tB = (x: number) => HIT - ((2.4 - x) * k) / spd; // 距 HIT 的提前量按速度缩短 // 锁定类

  // ── 内容:*词* = 强调段(强调色 + 下划线),其余白字;没标 *词* 就整词强调 ──
  const marked = markChars(word);
  const anyHot = marked.some((c) => c.hot);
  const chars = marked.map((c) => ({ ch: c.ch, hot: anyHot ? c.hot : true }));
  const n = chars.length;
  const hotCol =
    !anyHot || !hotAccent || hotAccent === "ink" ? acc : ACCENT_VAR[hotAccent] ?? acc;
  const metaLabel = lead || (anyHot ? marked.filter((c) => c.hot).map((c) => c.ch).join("") : "");

  // ── 安全区排版(渲染像素):先一行,放不下换两行,再不行缩字号(大字 ≥44px、小字 ≥18px) ──
  const s = Math.max(0.2, (Number(ext.scale) || 1) * (Number(ext.__scale) || 1));
  const R0 = s / CAP_REF_SCALE; // ref px → 画面像素(f=1 时)
  const SW = vertical ? 1080 : 1920;
  const ox = Math.abs(params.offsetX ?? 0);
  // 锁住版式(默认):断行和字号按没拖动时的宽算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const availWR = SW - 2 * (CAP_EDGE_GAP + ox);
  const availW0 = SW - 2 * CAP_EDGE_GAP;
  const availW = params.reflowOnDrag ? availWR : availW0;
  // 竖版:半让档特效区 y 96–680;横版:脸下方 y 712–1060(居中/底部),顶部只能挂在额头以上 y 36–232
  const band: [number, number] = vertical ? [96, 680] : position === "top" ? [36, 232] : [712, 1060];
  const availH = band[1] - band[0];
  // 躲脸那条带只按默认大小(scale=1)排:拉大就真变大(盖到脸是用户自己选的);出画(上下左右)按真实 scale 收
  const R1 = 1 / CAP_REF_SCALE;
  const frame: [number, number] = vertical ? [48, 1920 - 48] : [24, band[1]];
  const metaRef = Math.max(20, 18 / R0); // 计数小字不小于 18px
  const chTop = Math.max(CAP_CH_TOP, 18 + metaRef + 8);
  const plateH = (lines: number) => chTop + CAP_CH_H + 20 + (lines - 1) * CAP_LINE;
  const plateW = (ws: number[]) => Math.max(800, Math.max(...ws) + 144);
  const fitOf = (ws: number[]) =>
    Math.min(1, availW / ((plateW(ws) + 28) * R0), availH / ((plateH(ws.length) + 28) * R1), (frame[1] - frame[0]) / ((plateH(ws.length) + 28) * R0));
  const cs = chars.map((c) => c.ch);
  let breaks: number[] = [];
  let f = fitOf([capLineW(cs)]);
  if (f < 1 && n > 1) {
    const at = capBreakTwo(chars);
    const f2 = fitOf([capLineW(cs.slice(0, at)), capLineW(cs.slice(at))]);
    if (f2 > f) { f = f2; breaks = [at]; }
  }
  const fMin = 44 / (CAP_F * R0);
  if (f < fMin) {
    // 兜底:最小字号仍放不下 → 按宽度贪心折成更多行(宁可多一行也不出画)
    f = Math.min(1, fMin);
    const maxLine = availW / (f * R0) - 28 - 144;
    breaks = [];
    let w = 0;
    cs.forEach((c, i) => {
      const add = capCellW(c) + (i > 0 && w > 0 ? capGap(cs[i - 1], c) : 0);
      if (i > 0 && w + add > maxLine) { breaks.push(i); w = capCellW(c); } else w += add;
    });
  }
  const cuts = [0, ...breaks, n];
  const lineIdx = cuts.slice(0, -1).map((a, li) => Array.from({ length: cuts[li + 1] - a }, (_, j) => a + j));
  const lineWs = lineIdx.map((ix) => capLineW(ix.map((i) => cs[i])));
  const W = plateW(lineWs);
  const H = plateH(lineIdx.length);
  f *= lockFit(params.reflowOnDrag, availWR, availW0, (W + 28) * f * R0);
  const z = f / CAP_REF_SCALE; // 板内 ref px → 卡片(缩放前)像素
  const Rr = z * s; // ref px → 画面像素
  // 每个字的格子位置(ref px,相对底板)
  const cell: { x: number; y: number; w: number; line: number }[] = [];
  lineIdx.forEach((ix, li) => {
    let x = (W - lineWs[li]) / 2 + 20; // 略右移,给左侧色条留呼吸(参考作品)
    ix.forEach((i, j) => {
      if (j > 0) x += capGap(cs[ix[j - 1]], cs[i]);
      cell[i] = { x, y: chTop + li * CAP_LINE, w: capCellW(cs[i]), line: li };
      x += capCellW(cs[i]);
    });
  });
  // 下划线:每行每段连续的强调字各一条
  const uls: { x: number; y: number; w: number }[] = [];
  lineIdx.forEach((ix) => {
    let run: number[] = [];
    const flush = () => {
      if (run.length) {
        const a = cell[run[0]], b = cell[run[run.length - 1]];
        uls.push({ x: a.x + 6, y: a.y + 135, w: b.x + b.w - a.x - 12 });
      }
      run = [];
    };
    ix.forEach((i) => (chars[i].hot ? run.push(i) : flush()));
    flush();
  });
  // 落位(画面像素):横版居中 = 参考作品的板顶 748(板底 944 不动,长高了往上长,碰到脸下界再往下)
  const Hr = H * Rr, pad = 14 * Rr;
  let top: number;
  if (vertical) {
    top = position === "top" ? band[0] + pad : position === "bottom" ? band[1] - pad - Hr : (band[0] + band[1] - Hr) / 2;
  } else if (position === "top") top = band[0] + pad;
  else top = Math.max(band[0] + pad, (position === "bottom" ? 1000 : 944) - Hr);
  // 拉大后快出画:整块挪回画内(这时可以越过躲脸那条线)
  top = Math.max(frame[0] + pad, Math.min(top, frame[1] - pad - Hr));
  // 四角框起始张开量(参考 150):别让它从画面外飞进来(左右、上方各至少留 16px)
  const sideRoom = (SW - W * Rr) / 2 - ox - pad - 16;
  const topRoom = top - pad - 16;
  // 横竖分开限:竖版两侧贴边时横向收紧量变小,纵向照参考(150×0.55)
  const bOpenX = Math.max(0, Math.min(150, sideRoom / Rr));
  const bOpenY = Math.max(0, Math.min(150 * 0.55, topRoom / Rr));

  const visible = t > 0 && t < END;
  // 错峰:参考作品 5 个字 0.07s / 0.06s 一档,字多时总错峰封顶在参考作品的量
  const stStep = n > 1 ? Math.min(0.07, 0.28 / (n - 1)) : 0;
  const apStep = n > 1 ? Math.min(0.06, 0.24 / (n - 1)) : 0;
  const puStep = n > 1 ? Math.min(0.08, 0.32 / (n - 1)) : 0;

  // ── 底板入场 0–0.4:从中线横向展开 ──
  const pIn = capEaseOut(capProg(t, tA(0), tA(0.4)));
  const half = (1 - pIn) * 50;
  const edgeK = capEaseOut(capProg(t, tA(0.25), tA(0.55)));
  const metaOp = capProg(t, tA(0.3), tA(0.6));

  // ── 碎片:自由漂浮 → 依次锁定 旋转 / X / Y ──
  let locks = 0;
  const slices = chars.map((c, i) => {
    const st = i * stStep;
    const lr = capEaseIn(capProg(t, tB(0.9 + st), tB(1.75 + st * 0.5))); // 先锁旋转
    const lx = capEaseIn(capProg(t, tB(1.35 + st), tB(2.15 + st * 0.3))); // 再锁水平
    const ly = capEaseIn(capProg(t, tB(1.7 + st), HIT)); // 最后锁垂直,全部在 HIT 归位
    locks += lr + lx + ly;
    const appear = capEaseOut(capProg(t, tA(0.15 + i * apStep), tA(0.9 + i * apStep)));
    const locked = t >= HIT;
    const punch = capSpring((t - HIT) * spd, 2.2, 7) * (1 - i * puStep); // HIT 撞击后的弹簧回弹
    const fill = locked ? 1 : 0.35 + 0.45 * ly;
    const cl = cell[i];
    return (
      <div key={i} style={{ position: "absolute", left: cl.x, top: cl.y, width: cl.w, height: CAP_CH_H }}>
        {CAP_SLICES.map(([a, b], j) => {
          const kk = i * 10 + j;
          const ax = (capRnd(kk) - 0.5) * 220, ay = (capRnd(kk + 3.3) - 0.5) * 120, ar = (capRnd(kk + 7.7) - 0.5) * 70;
          const fx = 0.35 + capRnd(kk + 1.1) * 0.5, fy = 0.3 + capRnd(kk + 2.2) * 0.5, fr = 0.25 + capRnd(kk + 4.4) * 0.4;
          const ph = capRnd(kk + 9.9) * 6.283;
          const dx = ax * Math.sin(t * spd * fx * 6.283 + ph) * (1 - lx) + ax * 0.5 * (1 - appear);
          let dy = ay * Math.cos(t * spd * fy * 6.283 + ph * 1.3) * (1 - ly) + (j - 1) * 40 * (1 - appear);
          const dr = ar * Math.sin(t * spd * fr * 6.283 + ph * 0.7) * (1 - lr);
          dy += punch * (j - 1) * 7; // 回弹:各切片沿竖向轻微错开再合拢
          const sc = 1 + punch * 0.06;
          return (
            <div
              key={j}
              style={{
                position: "absolute", left: 0, top: 0, width: cl.w, height: CAP_CH_H,
                fontSize: CAP_F, lineHeight: `${CAP_CH_H}px`, textAlign: "center", fontWeight: 600,
                whiteSpace: "pre",
                clipPath: `inset(${a}% 0 ${100 - b}% 0)`,
                transform: `translate(${dx.toFixed(2)}px,${dy.toFixed(2)}px) rotate(${dr.toFixed(2)}deg) scale(${sc.toFixed(4)})`,
                // 未锁定时的半透明填充:颜色不动,把 fill 乘进不透明度(纯数字)
                color: c.hot ? hotCol : "#FFFFFF",
                opacity: +(appear * fill).toFixed(4),
              }}
            >
              {c.ch}
            </div>
          );
        })}
      </div>
    );
  });
  // 自由度计数 6 → 0(与锁定进度绑定,HIT 正好归零)
  const dof = t >= HIT ? 0 : Math.min(6, Math.ceil(6 * (1 - locks / Math.max(1, n * 3))));

  // ── 四角约束框:从远处收紧,HIT 卡死 ──
  const bp = capEaseIn(capProg(t, tA(0.35), HIT));
  const bSnap = Math.max(0, capSpring((t - HIT) * spd, 2.2, 7)) * -8;
  const bx = (1 - bp) * bOpenX + bSnap;
  const by = (1 - bp) * bOpenY + bSnap * 0.55;
  const bA = capProg(t, tA(0.35), tA(0.8)) * (t >= HIT ? 1 : 0.55 + 0.45 * bp);
  const BS = 34;
  const ix = -14, iy = -14, iw = W + 28, ih = H + 28;
  const brPos: [number, number][] = [
    [ix - bx, iy - by], [ix + iw - BS + bx, iy - by],
    [ix - bx, iy + ih - BS + by], [ix + iw - BS + bx, iy + ih - BS + by],
  ];
  const brBorders = [
    { borderTopWidth: 4, borderLeftWidth: 4 }, { borderTopWidth: 4, borderRightWidth: 4 },
    { borderBottomWidth: 4, borderLeftWidth: 4 }, { borderBottomWidth: 4, borderRightWidth: 4 },
  ];

  // ── 撞击闪光 + 下划线 ──
  const flash = t >= HIT ? Math.max(0, 1 - ((t - HIT) * spd) / 0.5) : 0;
  const ulK = capEaseOut(capProg(t, HIT, HIT + 0.35 / spd));

  // ── 收尾(最后 0.3s):整体下沉 + 自上而下擦除 + 淡出;停留时轻微呼吸 ──
  const po = capEaseInOut(capProg(t, OUT, END));
  const hold = t >= HIT && t < OUT ? Math.sin((t - HIT) * spd * 2.6) * 1.5 : 0;
  // 参考作品擦除线从板顶上方 58px 起、走 300px(= 板高 196 + 104),板长高了按比例走
  const wipe = po > 0 ? `inset(${(-58 + po * (H + 104)).toFixed(1)}px -400px -400px -400px)` : "none";

  return (
    // 行内 opacity:1 盖掉 hud.css 通用的 [data-outro] .hud 淡出(退场自己收);落位改成按安全区算的 top
    <div
      className={`hud hud-anchor hud-anchor--${position}`}
      style={{
        ...offsetVars(params),
        ...(Number.isFinite(END) ? { opacity: 1 } : null),
        left: "50%", right: "auto", bottom: "auto", top: `${top.toFixed(1)}px`,
        ["--anchor-tf" as string]: "translateX(-50%)",
        transformOrigin: "50% 0",
        filter: "none", // 底板自带投影;卡片 shadow 参数(hard 的 5px 实影)叠上去会多一圈黑边,参考作品没有
      }}
    >
      <div style={{ position: "relative", width: W * z, height: H * z, visibility: visible ? "visible" : "hidden", filter: bare ? BARE_SHADOW : undefined }}>
        <div
          style={{
            position: "absolute", left: 0, top: 0, width: W, height: H,
            transformOrigin: "0 0",
            transform: `scale(${z.toFixed(5)}) translateY(${(po * 26 + hold).toFixed(2)}px)`,
            opacity: 1 - po,
            clipPath: wipe,
            fontFamily: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
          }}
        >
          <div
            style={{
              position: "absolute", left: 0, top: 0, width: W, height: H,
              background: bare ? undefined : "linear-gradient(180deg, rgba(20,22,30,0.90), rgba(12,13,19,0.92))",
              borderRadius: 6,
              boxShadow: bare ? undefined : "0 18px 50px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.06)",
              clipPath: `inset(0 ${half}% 0 ${half}% round 6px)`,
              opacity: 0.2 + 0.8 * pIn,
            }}
          >
            <div
              style={{
                position: "absolute", inset: 0, borderRadius: 6, opacity: bare ? 0 : +(flash * 0.3).toFixed(4),
                background: `radial-gradient(ellipse at 50% 55%, ${acc}, transparent 65%)`,
              }}
            />
            <div
              style={{
                position: "absolute", left: 0, top: 0, width: 6, height: "100%", background: acc,
                borderRadius: "6px 0 0 6px", transformOrigin: "50% 0", transform: `scaleY(${edgeK.toFixed(4)})`,
              }}
            />
            <div
              style={{
                position: "absolute", left: 34, top: 18, opacity: metaOp, whiteSpace: "nowrap",
                font: `600 ${metaRef.toFixed(1)}px/1 "SF Mono", Menlo, monospace`, letterSpacing: "0.18em",
                color: `rgba(255,255,255,${bare ? 0.88 : 0.55})`,
              }}
            >
              {metaLabel ? `${metaLabel} ` : ""}
              <b style={{ fontWeight: 600, display: "inline-block", minWidth: "1.4em", color: dof === 0 ? acc : "rgba(255,255,255,0.85)" }}>
                {dof}
              </b>
            </div>
            <div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: 6 }}>{slices}</div>
            {uls.map((u, i) => (
              <div
                key={i}
                style={{
                  position: "absolute", left: u.x, top: u.y, width: u.w, height: 5, background: acc,
                  transformOrigin: "0 50%", transform: `scaleX(${ulK.toFixed(4)})`,
                }}
              />
            ))}
          </div>
          {brPos.map(([x, y], i) => (
            <div
              key={i}
              style={{
                position: "absolute", left: +x.toFixed(2), top: +y.toFixed(2), width: BS, height: BS,
                borderColor: acc, borderStyle: "solid", borderWidth: 0, ...brBorders[i],
                opacity: +bA.toFixed(4), boxSizing: "border-box",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板时换成 CharAssemblePlate(逐帧动画版);其余情况原卡原样 */
function CharAssemble(props: EffectProps<CharAssembleParams>) {
  return useEmph() === "plate" ? <CharAssemblePlate {...props} /> : <CharAssembleClassic {...props} />;
}

/** 关键词的字从四散飞聚成词;wordAt 让大字等到口播开口那一刻才聚拢 */
function CharAssembleClassic({ params, playToken }: EffectProps<CharAssembleParams>) {
  const { position, lead, word, accent, hotAccent } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as unknown as { __t?: number; __start?: number }, playToken);
  const wordOn = elapsed >= (params.wordAt ?? 0);
  const chars = markChars(word);
  const hotVar =
    !hotAccent || hotAccent === "ink" ? "var(--hud-ink)" : ACCENT_VAR[hotAccent] ?? "var(--hud-ink)";

  return (
    <div
      data-fx-role="group" className={`hud ${glassClass(params.glass)} ca hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""} ${wordOn ? "is-word" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ["--ca-hot" as string]: hotVar,
        ...offsetVars(params),
        ...glassVars(params.glassAlpha),
      }}
    >
      {lead && <div className="ca-lead">{lead}</div>}
      <div data-fx-role="label" className="ca-word">
        {chars.map(({ ch, hot }, i) => {
          const s = scatter(i);
          return (
            <span
              className={`ca-ch ${hot ? "is-hot" : ""}`}
              key={i}
              style={{
                ["--ca-dx" as string]: `${s.dx}px`,
                ["--ca-dy" as string]: `${s.dy}px`,
                ["--ca-rot" as string]: `${s.rot}deg`,
                transitionDelay: `${200 + i * 90}ms`,
              }}
            >
              {ch}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export const charAssembleDef: EffectDef<CharAssembleParams> = {
  id: "char-assemble",
  name: "CharAssemble",
  description: "字符聚拢 · 关键词的字四散飞聚",
  tags: ["聚散飞行"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    lead: "重磅关键词,聚拢出场",
    word: "一锤定音",
    wordAt: 0,
    accent: "blue",
    hotAccent: "ink",
    ...GLASS_DEFAULTS,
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
        { label: "居中", value: "center" },
        { label: "顶部", value: "top" },
        { label: "底部", value: "bottom" },
      ],
    },
    { key: "lead", label: "引导小字(可空)", type: "text" },
    { key: "word", label: "聚拢关键词", type: "text" },
    { key: "wordAt", label: "大字聚拢时刻(相对卡start,卡口播用)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "accent", label: "关键词颜色", type: "select", options: ACCENT_OPTIONS },
    {
      key: "hotAccent",
      label: "*词* 的颜色(一句里挑一个词换色)",
      type: "select",
      options: [{ label: "墨色(暗片白 / 亮片深)", value: "ink" }, ...ACCENT_OPTIONS],
    },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: CharAssemble,
};

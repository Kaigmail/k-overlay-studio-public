import type { EffectDef, EffectProps } from "../types";
import { useElapsed } from "../useAnimation";
import { useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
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

export interface CardSwapParams {
  theme: "dark" | "light";
  position: "right" | "left" | "center";
  cards: string; // "标签,标题,描述|..."
  swapMs: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
}

/** 堆叠位形态:0=最前,依次向右后方退 */
function stackStyle(pos: number, n: number) {
  const back = Math.min(pos, 3);
  return {
    transform: `translate(${back * 34}px, ${-back * 26}px) scale(${1 - back * 0.06})`,
    opacity: pos >= 3 ? 0 : 1,
    zIndex: n - pos,
  };
}

/** React Bits「Card Swap」风格:堆叠卡片定时把最前一张换到最后 */
function CardSwapClassic({ params, playToken }: EffectProps<CardSwapParams>) {
  const { position, cards, swapMs, accent } = params;
  const elapsed = useElapsed(playToken, 120000);
  const list = cards.split("|").map((c) => {
    const [tag, title, desc] = c.split(",");
    return { tag: (tag ?? "").trim(), title: (title ?? "").trim(), desc: (desc ?? "").trim() };
  });
  const n = list.length;
  const order = n === 0 ? 0 : Math.floor(Math.max(0, elapsed - 500) / swapMs) % n;

  return (
    <div
      className={`hud cs hud-anchor hud-anchor--${position}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="cs-box">
        {list.map((card, i) => {
          const pos = (i - order + n) % n;
          return (
            <div
              data-fx-role="group" className="cs-card"
              key={i}
              style={{ ...stackStyle(pos, n), ["--cs-c" as string]: ACCENT_VAR[accent] }}
            >
              <div className="cs-tag">{card.tag}</div>
              <div data-fx-role="item" className="cs-title">{pos === 0 ? card.title : null}</div>
              <div data-fx-role="item" className="cs-desc">{pos === 0 ? card.desc : null}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── 垫底板版「卡片轮换」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   真叠在一起的牌堆:后排卡往外上方错开露出一条边;前卡先弹上来,标签→标题逐字弹起→描述小块从左排出;
   到换面时刻,前卡沿弧线掀起、过半交换层级、塞回最后,后一张前进放大到位并逐字出内容;
   整叠轻微浮动、底部进度线跟着当前卡的讲解时间走;最后 0.5s 整叠淡出并向外滑,后排先走。
   全部画面是 t 的纯函数;只用行内样式,不依赖 hud.css */
const CS_MONO = '"SF Mono", Menlo, "PingFang SC", monospace';
const CS_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const CS = {
  W: 520, // 参考作品卡宽
  padL: 40, padR: 36, padT: 30, headH: 30, titleGap: 26, descGap: 26, padB: 46,
  titleFs: 54, titleLH: 64 / 54, titleLS: 0.02,
  chipFs: 24, chipH: 40 / 24, chipPad: 14, rowGap: 10, dotGap: 25, // 小块之间:10 + 圆点 5 + 10
  tagFs: 16,
  T_FIRST: 0.5, SWAP_DUR: 0.9, EXIT: 0.5,
  backX: 26, backY: -40, backS: 0.07, backR: 1.6, // 每退一层的错开量
  VIS: 2, // 最多露出两层后排
};
const CS_FACE_X = 700; // 横版人脸左缘约 720,左锚点卡不越过这条线(右锚点对称)
const CS_V_MARGIN = 48;
const CS_SAFE = 0.96;

const csClamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const csLerp = (a: number, b: number, p: number) => a + (b - a) * p;
const csProg = (t: number, t0: number, d: number) => csClamp((t - t0) / d);
const csOut = (p: number) => 1 - Math.pow(1 - p, 3);
const csInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const csIn = (p: number) => p * p * p;
/** 阻尼弹簧:0→1,轻微过冲后稳定 */
const csSpring = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-6.5 * p) * Math.cos(9.5 * p));

/* ── 排版估算:先换行(最多两行,自然断开)再缩字号 ── */
const csIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const csIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 估算字宽(em):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,其余 0.4 */
const csEm = (c: string) => (csIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const csLineW = (cs: string[], fs: number, ls: number, m = csEm) => cs.reduce((w, c) => w + (m(c) + ls) * fs, 0);
const csTrim = (cs: string[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
/** 断成两行:不拆英文单词、行首不放标点,挑两行最均衡的位置 */
function csSplit2(cs: string[]): [string[], string[]] | null {
  const w = cs.map(csEm);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const cost = Math.max(acc, total - acc) * (cs[i - 1] === " " || cs[i] === " " ? 0.97 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (csIsWord(cs[i - 1]) && csIsWord(cs[i])) continue;
    if (/[，。、！？：；,.!?:;）)」』》·]/.test(cs[i])) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [csTrim(cs.slice(0, pick.at)), csTrim(cs.slice(pick.at))] : null;
}
/** 兜底:按宽度贪心折成多行(英文单词整个挪到下一行,一行都放不下才硬拆) */
function csGreedy(cs: string[], fs: number, ls: number, maxW: number) {
  const units: string[][] = [];
  cs.forEach((c, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && csIsWord(cs[i - 1]) && csIsWord(c)) last.push(c);
    else units.push([c]);
  });
  const lines: string[][] = [];
  let cur: string[] = [];
  units.forEach((u) => {
    if (cur.length && csLineW([...cur, ...u], fs, ls) > maxW && (u.length === 1 || csLineW(u, fs, ls) <= maxW)) {
      lines.push(csTrim(cur));
      cur = u[0] === " " ? [] : [...u];
    } else u.forEach((c) => {
      if (cur.length && csLineW([...cur, c], fs, ls) > maxW) {
        lines.push(csTrim(cur));
        cur = c === " " ? [] : [c];
      } else cur.push(c);
    });
  });
  if (cur.length) lines.push(csTrim(cur));
  return lines.filter((l) => l.length);
}
/** 标题定字号和断行:单行原字号 → 单行缩到 46 → 两行(从原字号往下缩到 44) → 44 多行兜底 */
function csFitTitle(cs: string[], maxW: number) {
  const { titleFs: base, titleLS: ls } = CS;
  for (let fs = base; fs >= 46; fs--) if (csLineW(cs, fs, ls) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? csSplit2(cs) : null;
  if (two) for (let fs = base; fs >= 44; fs--) if (Math.max(csLineW(two[0], fs, ls), csLineW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: 44, lines: csGreedy(cs, 44, ls, maxW) };
}

/** 描述按「·」拆成小块,自左向右排,放不下换行;一块本身太长就折成几块。返回每行里的小块 */
type CsChip = { s: string; dot: boolean };
function csChipRows(words: string[], fs: number, maxW: number) {
  const chipW = (s: string) => csLineW(Array.from(s), fs, 0) + CS.chipPad * 2 + 2;
  const pieces: CsChip[] = [];
  words.forEach((w, k) => {
    if (chipW(w) <= maxW) pieces.push({ s: w, dot: k > 0 });
    else csGreedy(Array.from(w), fs, 0, maxW - CS.chipPad * 2 - 2).forEach((l, j) => pieces.push({ s: l.join(""), dot: k > 0 && j === 0 }));
  });
  const rows: CsChip[][] = [];
  let cur: CsChip[] = [];
  let curW = 0;
  pieces.forEach((pc) => {
    const w = chipW(pc.s);
    if (cur.length && curW + CS.dotGap + w > maxW) {
      rows.push(cur);
      cur = [];
      curW = 0;
    }
    curW += (cur.length ? CS.dotGap : 0) + w;
    cur.push(pc);
  });
  if (cur.length) rows.push(cur);
  return rows;
}
/** 描述定字号:原字号一行 → 两行内缩到 20 → 18 字号照排 */
function csFitDesc(desc: string, maxW: number) {
  const words = desc.split(/\s*[·•]\s*/).map((w) => w.trim()).filter(Boolean);
  if (!words.length) return { fs: CS.chipFs, rows: [] as CsChip[][] };
  const one = csChipRows(words, CS.chipFs, maxW);
  if (one.length <= 1) return { fs: CS.chipFs, rows: one };
  for (let fs = CS.chipFs; fs >= 20; fs--) {
    const rows = csChipRows(words, fs, maxW);
    if (rows.length <= 2) return { fs, rows };
  }
  return { fs: 18, rows: csChipRows(words, 18, maxW) };
}

/** 牌堆(缩放前)最大宽:横版不越过人脸线,竖版不出画。人脸线只按默认大小、默认位置(scale=1、offsetX=0)算,
 *  手动拖开后卡宽锁住只平移、拉大就真变大;拖动/拉大后只防出画(离画面边 48px,用真实 scale 和 offsetX)。 */
function csMaxWidth(vertical: boolean, position: string, scale: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  if (position === "center") return (SW - 2 * CS_V_MARGIN) / Math.max(0.2, scale); // 横版居中挪到人脸下方,只防出画
  const face = vertical ? CS_V_MARGIN : SW - CS_FACE_X;
  return Math.min(csWidthWithin(SW, position, vertical ? scale : 1, 0, face), csWidthWithin(SW, position, scale, ox, CS_V_MARGIN));
}
function csWidthWithin(SW: number, position: string, scale: number, ox: number, limit: number) {
  const edge = 120; // .hud-anchor 左右锚点离边 120px
  const s = Math.max(0.2, scale);
  if (position !== "right") return (SW - limit - edge - ox) / s; // 左锚点从左边缩放
  return (SW - edge + ox - limit) / s; // 右锚点从右边缩放:右缘固定在 SW−120+ox,左缘 = 右缘 − W·s
}

/** 强调色 → rgb。米白卡上用压深一档的色(蓝色照参考作品 #2F5BEA),深色卡上用原色 */
function csAccent(accent: string, light: boolean): [number, number, number] {
  if (light && accent === "blue") return [47, 91, 234];
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#5fa0fa";
  const n = parseInt(hex.slice(1), 16);
  const c: [number, number, number] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return light ? (c.map((v) => Math.round(v * 0.78)) as [number, number, number]) : c;
}
const csRgba = (c: [number, number, number], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

function CardSwapPlate({ params, playToken }: EffectProps<CardSwapParams>) {
  // 新动效·无底板:卡片本身是内容(米白实底)保留,去掉的是卡片下方托着它浮起来的投影
  const bare = usePlateBare();
  const { position, cards, swapMs, accent } = params;
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; __t?: number; vTier?: string };
  const t0 = useCardElapsed(extra, playToken);
  const spd = usePlateSpeed(); // 动画速度:换面时刻(swapMs)和排程不动,每个动作(进场/换面/出字/退场)按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const OUT = DUR - CS.EXIT / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  // 以锚点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => csProg(t, a + o / spd, d / spd);
  const light = params.theme === "light";
  const acc = csAccent(accent, light);
  const accDeep: [number, number, number] = light ? (acc.map((v) => Math.round(v * 0.85)) as [number, number, number]) : acc;
  const pal = light
    ? { bg: "#F8F4EC", shade: "#E9E2D4", border: "rgba(40,60,110,0.10)", wash: "rgba(255,255,255,0.75)", title: "#151B2E",
        chipBg: "#fff", chipBorder: "rgba(40,60,110,0.12)", chipInk: "#2A3350", idx: "rgba(30,40,70,0.38)", sh: "22,36,84", shK: 1 }
    : { bg: "#1B1F2A", shade: "#0B0D13", border: "rgba(255,255,255,0.10)", wash: "rgba(255,255,255,0.07)", title: "#fff",
        chipBg: "rgba(255,255,255,0.08)", chipBorder: "rgba(255,255,255,0.14)", chipInk: "rgba(255,255,255,0.88)", idx: "rgba(255,255,255,0.45)", sh: "0,0,0", shK: 2 };

  const list = cards.split("|").map((c) => {
    const [tag, title, ...desc] = c.split(",");
    return { tag: (tag ?? "").trim(), title: (title ?? "").trim(), desc: desc.join(",").trim() };
  }).filter((c) => c.tag || c.title || c.desc);
  const n = list.length;
  const dv = Math.min(Math.max(0, n - 1), CS.VIS); // 露出的后排层数
  const dir = position === "right" ? -1 : 1; // 右锚点镜像:后排往左错开、换面往右掀,始终背离人脸

  // ── 排版:先定卡宽(安全区),再定各卡字号和断行;一叠卡统一大小(取最高那张) ──
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const extraX = CS.backX * dv;
  const maxW = csMaxWidth(vertical, position, cardScale, params.offsetX ?? 0) * CS_SAFE - extraX;
  const W = Math.round(Math.max(320, Math.min(CS.W, maxW)));
  const avail = W - CS.padL - CS.padR;
  const lay = list.map((c) => {
    const title = c.title ? csFitTitle(Array.from(c.title), avail) : { fs: CS.titleFs, lines: [] as string[][] };
    const desc = csFitDesc(c.desc, avail);
    const tLH = Math.round(title.fs * CS.titleLH);
    const dH = Math.round(desc.fs * CS.chipH);
    const h = CS.padT + CS.headH + (title.lines.length ? CS.titleGap + title.lines.length * tLH : 0)
      + (desc.rows.length ? CS.descGap + desc.rows.length * dH + (desc.rows.length - 1) * CS.rowGap : 0) + CS.padB;
    return { title, desc, tLH, dH, h };
  });
  const H = Math.max(CS.padT + CS.headH + CS.titleGap + 64 + CS.descGap + 40 + CS.padB, ...lay.map((l) => l.h));
  const extraY = Math.max(0, Math.round((-CS.backY - H * CS.backS) * dv)) + 4;
  const CW = W + extraX;
  const CH = H + extraY;

  // 竖直方向:横版居中锚点整叠挪到人脸下方;其余卡太高时先挪回画内,还放不下再整体缩小
  const sy = cardScale;
  const stageH = vertical ? 1920 : 1080;
  const oy = params.offsetY ?? 0;
  const vTop = vertical && (extra.vTier ?? "still") === "half"; // 竖版半让档从顶部挂(top 96)
  const anchorCy = vTop ? 96 + oy + CH / 2 : (vertical ? 960 : 540) + oy;
  const below = !vertical && position === "center";
  // 脸下方那条带(704~1044)只按默认大小(scale=1)排:拉大就真变大,快出画(真实 scale/offset)先挪回画内再缩小
  const room = stageH - 48;
  const fitZ = Math.min(1, below ? (1080 - 36 - 704) / CH : 1, room / (CH * sy));
  const halfH = (CH * sy * fitZ) / 2;
  const bCy = Math.max(24 + halfH, Math.min(1080 - 36 - halfH, 704 + oy + halfH));
  const shiftY = below
    ? bCy - anchorCy
    : anchorCy - halfH < 24 ? 24 - (anchorCy - halfH) : anchorCy + halfH > stageH - 24 ? stageH - 24 - (anchorCy + halfH) : 0;

  // ── 换面排程:第一张 0.5s 上前台,之后每隔 swapMs 换一次;离收走不够一次完整换面就不再换 ──
  const swapS = Math.max(1.2, (Number(swapMs) || 2400) / 1000);
  const maxSwaps = n < 2 ? 0 : fin ? Math.max(0, Math.floor((OUT - CS.SWAP_DUR / spd - CS.T_FIRST) / swapS)) : Infinity;
  const m = Math.min(maxSwaps, Math.max(0, Math.floor((t - CS.T_FIRST) / swapS)));
  const swapAt = (k: number) => CS.T_FIRST + k * swapS;
  const swapP = m > 0 ? P(swapAt(m), 0, CS.SWAP_DUR) : 0;
  const sw = csInOut(swapP);
  const arc = Math.sin(Math.PI * swapP); // 交换时的抬起弧线
  const exitBack = fin ? csIn(P(OUT, 0, 0.32)) : 0;
  const exitFront = fin ? csIn(P(OUT, 0.08, 0.4)) : 0;
  const stackOp = fin ? 1 - csIn(P(OUT, 0, CS.EXIT)) : 1; // 整叠一起淡出,免得前卡半透明时透出后卡
  const breathe = Math.sin(t * spd * 1.25) * 3; // 呼吸层:整叠轻微浮动
  // 当前这张前台卡的讲解时段(进度线)
  const spanStart = m === 0 ? 1.0 : swapAt(m) + 0.5;
  const spanEnd = m + 1 <= maxSwaps ? swapAt(m + 1) : fin ? OUT : spanStart + swapS;

  const pose = (d: number) => {
    const k = Math.min(d, CS.VIS);
    return { x: CS.backX * k * dir, y: CS.backY * k, s: 1 - CS.backS * k, r: CS.backR * k * dir, shade: k === 0 ? 0 : 1 + 0.3 * (k - 1) };
  };
  const visOf = (d: number) => csClamp(CS.VIS + 1 - d);
  const mod = (x: number) => ((x % n) + n) % n;

  return (
    <div
      className={`hud csx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      // 右锚点从右边缘放大(右缘固定往左长);换卡居中时交给 CSS 的中心缩放
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}
    >
      <div style={{ width: CW, height: CH, transformOrigin: "50% 50%", transform: shiftY || fitZ < 1 ? `translateY(${(shiftY / sy).toFixed(2)}px) scale(${fitZ.toFixed(4)})` : undefined }}>
        <div style={{ position: "relative", width: CW, height: CH, opacity: stackOp, fontFamily: CS_FONT }}>
          {list.map((c, i) => {
            const L = lay[i];
            const before = m > 0 ? mod(i - (m - 1)) : i;
            const after = mod(i - m);
            const leaving = m > 0 && before === 0;
            const arriving = m > 0 && after === 0;
            const pa = pose(before);
            const pb = pose(after);
            const p = { x: csLerp(pa.x, pb.x, sw), y: csLerp(pa.y, pb.y, sw), s: csLerp(pa.s, pb.s, sw), r: csLerp(pa.r, pb.r, sw), shade: csLerp(pa.shade, pb.shade, sw) };
            const dNow = csLerp(Math.min(before, CS.VIS + 1), Math.min(after, CS.VIS + 1), sw);
            if (leaving) {
              // 向外上方掀起,再塞到最后
              p.x += arc * -70 * dir;
              p.y += arc * -46;
              p.r += arc * -5 * dir;
            }
            if (arriving) p.y += arc * 10; // 前进时先略沉,再弹到位
            const vis = leaving ? csLerp(1, visOf(after), csProg(swapP, 0.5, 0.5)) : csLerp(visOf(before), visOf(after), sw);
            const front = 1 - Math.min(1, dNow); // 1 = 在前台
            // 进场:第一张从下方弹上来;后排的依次从内侧探出来
            let ex = 0;
            let ey = 0;
            let er = 0;
            let es = 1;
            let eo = 1;
            if (i === 0) {
              const inQ = csSpring(P(CS.T_FIRST, 0, 0.75));
              ey = (1 - inQ) * 70;
              er = (1 - inQ) * -3 * dir;
              es = 0.96 + 0.04 * inQ;
              eo = csOut(P(CS.T_FIRST, 0, 0.3));
            } else {
              const st = 1.15 + (Math.min(i, CS.VIS) - 1) * 0.12;
              const peekQ = csSpring(P(st, 0, 0.7));
              ey = (1 - peekQ) * 30;
              ex = (1 - peekQ) * -20 * dir;
              eo = csOut(P(st, 0, 0.4));
            }
            const exitK = after === 0 ? exitFront : exitBack; // 收走:后排先走,前台后走
            const x = p.x + ex - exitK * 160 * dir;
            const y = p.y + ey + breathe * (1 - 0.4 * Math.min(1, dNow));
            const z = leaving ? (swapP < 0.48 ? n + 1 : 0) : n - (swapP < 0.48 ? before : after);
            // 阴影随层级走:前台卡浮得更高(无底板时不画)
            const lift = arc * 0.5;
            const blur = 18 + 26 * front + 20 * lift;
            const dy = 8 + 14 * front + 10 * lift;
            const sa = (0.1 + 0.1 * front) * pal.shK;
            // 内容:第一次轮到前台时才逐拍出字(之前在后排只露标签);讲过的卡退到后排仍保留内容
            const firstFront = i === 0 ? 0.6 : i <= maxSwaps ? swapAt(i) + 0.25 : Infinity;
            const shown = t >= firstFront;
            const rt = shown ? firstFront : Infinity;
            const hp = i === 0 ? csOut(P(0.6, 0, 0.35)) : 1;
            const barK = shown ? csOut(P(rt, 0, 0.5)) : 0;
            const fillK = after === 0 ? csProg(t, spanStart, Math.max(0.01, spanEnd - spanStart)) : leaving ? 1 : 0;
            const idxTxt = String(i + 1).padStart(2, "0");
            const totTxt = String(n).padStart(2, "0");
            const idxW = (idxTxt.length + 3 + totTxt.length) * (0.62 + 0.12) * CS.tagFs;
            let chipIdx = 0;
            return (
              <div
                key={i}
                data-fx-role="group"
                style={{
                  position: "absolute", left: dir === 1 ? 0 : extraX, top: extraY, width: W, height: H, borderRadius: 22,
                  background: pal.bg, border: `1px solid ${pal.border}`, overflow: "hidden", boxSizing: "border-box",
                  transformOrigin: dir === 1 ? "30% 100%" : "70% 100%",
                  transform: `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${(p.r + er).toFixed(3)}deg) scale(${(p.s * es).toFixed(4)})`,
                  opacity: eo * vis, zIndex: z,
                  boxShadow: bare ? undefined : `0 ${dy.toFixed(1)}px ${blur.toFixed(1)}px rgba(${pal.sh},${sa.toFixed(3)}), 0 2px 4px rgba(${pal.sh},${(0.06 * pal.shK).toFixed(3)})`,
                }}
              >
                <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: `linear-gradient(160deg, ${pal.wash} 0%, rgba(255,255,255,0) 45%)` }} />
                {/* 左侧竖色条:轮到它讲时从上往下画出 */}
                <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, background: csRgba(acc, 1), transformOrigin: "50% 0", transform: `scaleY(${barK.toFixed(4)})` }} />
                {/* 标签 + 编号 */}
                <div
                  style={{
                    position: "absolute", left: CS.padL, right: CS.padR, top: CS.padT, height: CS.headH, display: "flex", alignItems: "center",
                    opacity: hp, transform: `translateY(${((1 - hp) * 10).toFixed(2)}px)`,
                  }}
                >
                  {c.tag && (
                    <span
                      data-small-text="tag"
                      style={{
                        display: "inline-flex", alignItems: "center", height: 30, padding: "0 14px 0 12px", borderRadius: 15, minWidth: 0,
                        maxWidth: avail - idxW - 16, background: csRgba(acc, light ? 0.1 : 0.16), color: csRgba(accDeep, 1),
                        fontSize: CS.tagFs, fontWeight: 700, letterSpacing: "0.18em", fontFamily: CS_MONO, whiteSpace: "nowrap", boxSizing: "border-box",
                      }}
                    >
                      <i style={{ flex: "none", display: "inline-block", width: 7, height: 7, borderRadius: "50%", background: csRgba(acc, 1), marginRight: 10 }} />
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{c.tag}</span>
                    </span>
                  )}
                  <span style={{ marginLeft: "auto", flex: "none", fontFamily: CS_MONO, fontSize: CS.tagFs, color: pal.idx, letterSpacing: "0.12em", whiteSpace: "nowrap" }}>
                    <b style={{ color: csRgba(acc, 1), fontWeight: 700 }}>{idxTxt}</b> / {totTxt}
                  </span>
                </div>
                {/* 标题:逐字弹上来;换行时字序接着往下数 */}
                {L.title.lines.length > 0 && (
                  <div
                    data-fx-role="item"
                    style={{
                      position: "absolute", left: CS.padL, top: CS.padT + CS.headH + CS.titleGap, fontSize: L.title.fs, lineHeight: `${L.tLH}px`,
                      fontWeight: 800, color: pal.title, letterSpacing: `${CS.titleLS}em`, whiteSpace: "nowrap",
                    }}
                  >
                    {(() => {
                      let titleIdx = 0;
                      return L.title.lines.map((line, li) => (
                        <div key={li} style={{ height: L.tLH }}>
                          {line.map((ch, k) => {
                            const a = rt + (0.12 + titleIdx++ * 0.045) / spd;
                            const q = csSpring(csProg(t, a, 0.5 / spd));
                            return (
                              <span key={k} style={{ display: "inline-block", whiteSpace: "pre", opacity: shown ? csOut(csProg(t, a, 0.25 / spd)) : 0, transform: `translateY(${((1 - q) * 26).toFixed(2)}px)` }}>
                                {ch}
                              </span>
                            );
                          })}
                        </div>
                      ));
                    })()}
                  </div>
                )}
                {/* 描述:拆成小块从左往右排出 */}
                {L.desc.rows.length > 0 && (
                  <div
                    data-fx-role="item"
                    style={{ position: "absolute", left: CS.padL, top: CS.padT + CS.headH + (L.title.lines.length ? CS.titleGap + L.title.lines.length * L.tLH : 0) + CS.descGap }}
                  >
                    {L.desc.rows.map((row, ri) => (
                      <div key={ri} style={{ display: "flex", alignItems: "center", gap: 10, whiteSpace: "nowrap", marginTop: ri ? CS.rowGap : 0 }}>
                        {row.map((pc, k) => {
                          const els = [];
                          if (pc.dot && k > 0) {
                            const a = rt + (0.42 + chipIdx++ * 0.06) / spd;
                            els.push(
                              <span key={`d${k}`} style={{ display: "inline-block", width: 5, height: 5, borderRadius: "50%", background: csRgba(acc, 1), opacity: (shown ? csOut(csProg(t, a, 0.25 / spd)) : 0) * 0.55, transform: `translateX(${((1 - csSpring(csProg(t, a, 0.45 / spd))) * -14).toFixed(2)}px)` }} />,
                            );
                          } else if (k > 0) {
                            els.push(<span key={`d${k}`} style={{ display: "inline-block", width: 5, height: 5 }} />);
                          }
                          const a = rt + (0.42 + chipIdx++ * 0.06) / spd;
                          els.push(
                            <span
                              key={`c${k}`}
                              style={{
                                display: "inline-block", height: L.dH, lineHeight: `${L.dH}px`, padding: `0 ${CS.chipPad}px`, borderRadius: 10,
                                background: pal.chipBg, border: `1px solid ${pal.chipBorder}`, color: pal.chipInk, fontSize: L.desc.fs, fontWeight: 500,
                                opacity: shown ? csOut(csProg(t, a, 0.25 / spd)) : 0, transform: `translateX(${((1 - csSpring(csProg(t, a, 0.45 / spd))) * -14).toFixed(2)}px)`,
                              }}
                            >
                              {pc.s}
                            </span>,
                          );
                          return els;
                        })}
                      </div>
                    ))}
                  </div>
                )}
                {/* 底部进度线:跟着这张卡在前台的讲解时间走 */}
                <div style={{ position: "absolute", left: CS.padL, right: CS.padR, bottom: 0, height: 4, borderRadius: "2px 2px 0 0", overflow: "hidden", background: csRgba(acc, 0.1), opacity: front }}>
                  <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "100%", background: csRgba(acc, 1), transformOrigin: "0 50%", transform: `scaleX(${fillK.toFixed(4)})` }} />
                </div>
                {/* 后排压暗 */}
                <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: pal.shade, opacity: p.shade * 0.55 }} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板时换成 CardSwapPlate(逐帧动画版);其余情况原卡原样 */
function CardSwap(props: EffectProps<CardSwapParams>) {
  return useEmph() === "plate" ? <CardSwapPlate {...props} /> : <CardSwapClassic {...props} />;
}

export const cardSwapDef: EffectDef<CardSwapParams> = {
  id: "card-swap",
  vTier: "half",
  name: "CardSwap",
  description: "卡片轮换 · 堆叠卡定时换面",
  tags: ["环绕循环"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "right",
    cards:
      "01 · 要点,标题放这里,轮到它就滑到最前面|02 · 要点,第二张卡,堆叠着轮流上前|03 · 要点,第三张卡,切换节奏跟着讲述走",
    swapMs: 2400,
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
    { key: "cards", label: "卡片(标签,标题,描述 用 | 分隔)", type: "text" },
    { key: "swapMs", label: "换面间隔", type: "range", min: 1200, max: 6000, step: 200, unit: "ms" },
    { key: "accent", label: "标签颜色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: CardSwap,
};

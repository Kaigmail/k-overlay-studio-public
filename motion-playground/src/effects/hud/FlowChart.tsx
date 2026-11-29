import { Fragment, useId } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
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

export interface FlowChartParams {
  stepMs?: number;
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  title: string;
  nodes: string; // 用 | 分隔各节点
  branches?: string; // 一行一条:来源|条件|目标
  accent: string;
  offsetX?: number;
  offsetY?: number;
}

const STAGGER = 300;

function FlowChartClassic({ params, playToken }: EffectProps<FlowChartParams>) {
  const { position, title, nodes, accent } = params;
  const entered = useEnter(playToken);
  const list = nodes.split("|").map((s) => s.trim()).filter(Boolean);
  const branches = String(params.branches ?? "").split(/\r?\n/).flatMap(line => {
    const [from, condition, to] = line.split("|").map(part => part?.trim());
    return from && condition && to ? [{from,condition,to}] : [];
  });

  return (
    <div
      className={`hud fc hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      {title && <div className="fc-kicker hud-fade">{title}</div>}
      {list.map((node, i) => (
        <Fragment key={i}>
          {i > 0 && (
            <div
              data-fx-role="connector" className="fc-link"
              style={{ transitionDelay: `${(i - 1) * (params.stepMs ?? STAGGER) + 170}ms` }}
            />
          )}
          <div data-fx-role="item" className="fc-node" style={{ transitionDelay: `${i * (params.stepMs ?? STAGGER)}ms` }}>
            {node}
          </div>
          {branches.filter(branch => branch.from === node).map((branch,index)=><div className="fc-branch" key={`${node}-${index}`}
            style={{transitionDelay:`${i * (params.stepMs ?? STAGGER) + 200}ms`}}>
            <span>↘ {branch.condition}</span><b>→ {branch.to}</b>
          </div>)}
        </Fragment>
      ))}
    </div>
  );
}

/* ── 垫底板版「流程图」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   深色面板从上往下展开 + 轻微位移进场 → 眉题左滑淡入、主标题遮罩上浮、分隔线画出
   → 每一步:连线在节点前 0.6s 由发光光点画下来、箭头落位 → 节点回弹弹出、卡片高亮、步骤名遮罩右滑浮出
   → 当前步骤描边圆 + 呼吸光晕,讲过的变实心圆、文字压暗 → 最后一道光沿轨道扫过全部节点,末步也点亮成完成
   → 最后 0.5s 面板外移、模糊、淡出收走。
   通用化:步骤数/文字/分支全来自参数;原作给第 3、4 步写死的扫描光带和声波,改成按步骤名语义触发
   (含「扫/查/检」类 → 扫描光带,含「讲/说/听」类 → 声波),对不上的步骤只用通用高亮。
   横版居中时改成横排一条流程,放在人脸下方。全部画面是 t 的纯函数;只用行内样式 / SVG 属性 */
const FP = {
  W: 530, // 参考作品面板宽
  R: 27, // 节点圆半径
  cardX: 30, discDx: 52, textDx: 102, textPadR: 24,
  cardMinH: 96, colGap: 28, rowGap: 64,
  labelFs: 40, labelLH: 50, labelTop: 30, labelBot: 18,
  titleFs: 46, titleLH: 60, kickFs: 18, kickLH: 26,
  brFs: 22, brLH: 30,
  waveW: 72,
  OUTLEN: 0.5,
};
const F_MONO = '"SF Mono", Menlo, Consolas, monospace';
const F_FACE_X = 700; // 横版人脸左缘约 720,卡不越过这条线(右锚点对称)
const F_MARGIN = 48; // 离画面边至少留的边
const F_SCAN = /扫|查|检|审|核|scan|check|review|audit/i;
const F_WAVE = /讲|说|听|聊|念|播|声|音|talk|speak|voice|audio|say|listen/i;

const fClamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const fProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : fClamp((t - a) / (b - a))); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const fOut = (x: number) => 1 - Math.pow(1 - x, 3);
const fInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const fBack = (x: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const fLerp = (a: number, b: number, x: number) => a + (b - a) * x;

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限 ── */
const fIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const fIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 估算字宽(em):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,其余 0.4 */
const fEm = (c: string) => (fIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const fEmMono = (c: string) => (fIsWide(c) ? 1 : 0.62);
type FMeasure = (c: string) => number;
const fW = (s: string, fs: number, ls = 0, m: FMeasure = fEm) => Array.from(s).reduce((w, c) => w + (m(c) + ls) * fs, 0);
function fSplit2(s: string, m: FMeasure): [string, string] | null {
  const cs = Array.from(s);
  const w = cs.map(m);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    if (fIsWord(a) && fIsWord(b)) continue;
    if (/[，。、！？：；,.!?:;）)」』》·…]/.test(b)) continue;
    const cost = Math.max(acc, total - acc) * (a === " " || b === " " ? 0.97 : 1);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  return best ? [cs.slice(0, best.at).join("").trim(), cs.slice(best.at).join("").trim()] : null;
}
function fGreedy(s: string, fs: number, ls: number, maxW: number, m: FMeasure) {
  const lines: string[] = [];
  let cur = "";
  const cs = Array.from(s);
  cs.forEach((c, i) => {
    if (cur && fW(cur + c, fs, ls, m) > maxW && !(fIsWord(cs[i - 1] ?? "") && fIsWord(c) && fW(cur, fs, ls, m) < maxW * 0.5)) {
      lines.push(cur.trim());
      cur = c === " " ? "" : c;
    } else cur += c;
  });
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}
type FFit = { fs: number; lines: string[]; w: number };
/** 单行原字号 → 单行缩到 oneMin → 两行(从原字号往下缩到 min) → min 字号多行兜底;ls 是字距(em) */
function fFit(s: string, maxW: number, base: number, oneMin: number, min: number, ls = 0, m: FMeasure = fEm): FFit {
  const done = (fs: number, lines: string[]) => ({ fs, lines, w: Math.max(0, ...lines.map((l) => fW(l, fs, ls, m))) });
  if (!s) return { fs: base, lines: [], w: 0 };
  for (let fs = base; fs >= oneMin; fs--) if (fW(s, fs, ls, m) <= maxW) return done(fs, [s]);
  const two = fSplit2(s, m);
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(fW(two[0], fs, ls, m), fW(two[1], fs, ls, m)) <= maxW) return done(fs, two);
  return done(min, fGreedy(s, min, ls, maxW, m));
}

/** 卡的远端边不越过离画面边 limit 的那条线时,允许的最大宽(照 TermCard) */
function fWidthWithin(SW: number, position: string, scale: number, ox: number, limit: number) {
  const edge = 120; // .hud-anchor 左右锚点离边 120px
  const s = Math.max(0.2, scale);
  if (position !== "right") return (SW - limit - edge - ox) / s; // 左锚点:缩放原点在左边
  // 右锚点:新动效里从右边缘缩放(根元素 transformOrigin),右缘固定在 SW−120+ox,左缘 = 右缘 − W·s
  return (SW - edge + ox - limit) / s;
}

/** 强调色 → rgb(插值用)。宝石青照参考作品用 #2EE6C5 */
function fAccRgb(accent: string): [number, number, number] {
  const hex = accent === "teal" ? "#2EE6C5" : /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#2EE6C5";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

type FBranch = { from: string; condition: string; to: string };
type FHead = { kick: FFit | null; title: FFit | null; kickTop: number; titleTop: number; ruleTop: number; h: number; w: number };
/** 标题:「眉题 · 主标题」拆成等宽小字眉题 + 大字主标题;不带分隔就只有主标题 */
function fHead(title: string, avail: number): FHead {
  const raw = (title ?? "").trim();
  if (!raw) return { kick: null, title: null, kickTop: 0, titleTop: 0, ruleTop: 0, h: 0, w: 0 };
  const m = raw.match(/^(.+?)\s*[·|｜•]\s*(.+)$/);
  const kickS = m ? m[1].trim() : "";
  const titleS = m ? m[2].trim() : raw;
  const kick = kickS ? fFit(kickS, avail - 20, FP.kickFs, 18, 18, 0.22, fEmMono) : null;
  const tt = fFit(titleS, avail, FP.titleFs, 44, 44, 0.04);
  const kickTop = 0;
  const titleTop = kick ? kick.lines.length * FP.kickLH + 6 : 0;
  const ruleTop = titleTop + tt.lines.length * Math.round(tt.fs * 1.3) + 16;
  return { kick, title: tt, kickTop, titleTop, ruleTop, h: ruleTop + 1, w: Math.max(kick ? kick.w + 20 : 0, tt.w) };
}

type FNode = {
  label: string; fit: FFit; scan: boolean; wave: boolean;
  br: { cond: string; to: string; fit: FFit }[];
  x: number; y: number; w: number; h: number; // 卡片
  cx: number; cy: number; // 节点圆心
};

function FlowChartPlate({ params, playToken }: EffectProps<FlowChartParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色面板(底色/描边/投影)和角落辉光;节点圆、轨道、当前步高亮、扫描带、声波保留
  const { position, title, nodes, accent } = params;
  const extra = params as FlowChartParams & { __start?: number; __end?: number; scale?: number; __scale?: number; vTier?: string };
  const t0 = useCardElapsed(params as FlowChartParams & { __start?: number; __t?: number }, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const OUT = DUR - FP.OUTLEN / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => fProg(t, a + o / spd, a + (o + d) / spd);
  // 卡点 a 之后、动作内部的流逝秒数(按 1 倍速计)
  const D = (a: number, o = 0) => (t - a) * spd - o;
  const acc = fAccRgb(accent);
  const A = (a: number) => `rgba(${acc[0]},${acc[1]},${acc[2]},${a})`;
  const ACC = A(1);
  const dim = (a: number, b: number) => (bare ? b : a); // 无底板时压暗的次要字调亮

  const list = nodes.split("|").map((s) => s.trim()).filter(Boolean);
  const branches: FBranch[] = String(params.branches ?? "").split(/\r?\n/).flatMap((line) => {
    const [from, condition, to] = line.split("|").map((part) => part?.trim());
    return from && condition && to ? [{ from, condition, to }] : [];
  });
  const N = list.length;

  // ── 时间表:参考作品 0.15 / 1.9 / 3.8 / 5.7 = 第 i 步在 i × stepMs(首步 0.15) ──
  const step = Math.max(0.1, (params.stepMs ?? 300) / 1000);
  const T: number[] = [];
  list.forEach((_, i) => T.push(i === 0 ? 0.15 : Math.max(T[i - 1] + 0.1, i * step)));
  const lastT = T[N - 1] ?? 0;
  // 最后一道光:参考作品末步后 0.85s 起扫 0.8s,扫到 0.6s 时末步点亮成完成;收场前一定扫完
  const sweepDur = Math.max(0.8, 0.2 * N);
  const sweepAt = fin ? Math.max(lastT + 0.3, Math.min(lastT + 0.85, OUT - sweepDur / spd - 0.25 / spd)) : lastT + 0.85;
  const lastDone = sweepAt + (sweepDur * 0.75) / spd;

  // ── 排版 ──
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const row = !vertical && position === "center"; // 横版居中:横排一条流程,放到人脸下方
  const R = FP.R;
  // 竖排步数多 / 字长、面板超高时先压紧间距(cz 0→1:卡间距、行距、卡内上下留白、标题下留白),压到底还放不下才整体缩小
  let cz = 0;
  const czL = (a: number, b: number) => Math.round(fLerp(a, b, cz));
  let LH = FP.labelLH;
  let labelTop = FP.labelTop;
  let stepTop = 10;
  const nodeBr = (label: string) => branches.filter((b) => b.from === label);
  const cardHOf = (fit: FFit, brN: number) => Math.max(czL(FP.cardMinH, 76), labelTop + fit.lines.length * LH + (brN ? 4 + brN * FP.brLH : 0) + czL(FP.labelBot, 10));
  const vTop = vertical && (extra.vTier ?? "full") === "half"; // 竖版半让档从顶部挂(top 96)

  let W: number;
  let H = 0;
  let head: FHead;
  let headX = 46;
  let headY = 44;
  let ruleW: number;
  const ns: FNode[] = [];
  if (!row) {
    // 竖排:面板宽按安全区算(人脸线按默认位置,拖动只防出画),内容长时竖版可以加宽
    let maxW: number;
    if (vertical) maxW = position === "center" ? (SW - 2 * F_MARGIN - 2 * Math.abs(ox)) / s : fWidthWithin(SW, position, s, ox, F_MARGIN);
    // 人脸线只按默认大小、默认位置(scale=1、offset=0)算:用户拉大就真的变大;出画按真实 scale / offset
    else maxW = Math.min(fWidthWithin(SW, position, 1, 0, position === "right" ? SW - F_FACE_X : F_FACE_X), fWidthWithin(SW, position, s, ox, F_MARGIN));
    maxW *= 0.96;
    const need = Math.max(
      FP.W,
      ...list.map((l) => FP.cardX * 2 + FP.textDx + FP.textPadR + fW(l, FP.labelFs, 0.02) + (F_WAVE.test(l) ? FP.waveW : 0)),
    );
    W = Math.round(Math.max(320, Math.min(maxW, need)));
    head = fHead(title, W - 92);
    ruleW = W - 92;
    const cw = W - FP.cardX * 2;
    // 竖版半让线(600 高)只按默认大小算,出画按真实 scale
    const availH = vTop ? Math.min(600, (SH - 96 - 24) / s) : (SH - 48) / s;
    for (const c of [0, 0.25, 0.5, 0.75, 1]) {
      cz = c;
      LH = czL(FP.labelLH, 44);
      labelTop = czL(FP.labelTop, 24);
      stepTop = czL(10, 5);
      headY = czL(44, 30);
      ns.length = 0;
      let y = head.h ? headY + head.h + czL(39, 22) : czL(40, 24);
      list.forEach((label) => {
        const wave = F_WAVE.test(label);
        const avail = cw - FP.textDx - FP.textPadR - (wave ? FP.waveW : 0);
        const fit = fFit(label, avail, FP.labelFs, 34, 30, 0.02);
        const br = nodeBr(label).map((b) => ({ cond: b.condition, to: b.to, fit: fFit(`↘ ${b.condition} → ${b.to}`, cw - FP.textDx - FP.textPadR, FP.brFs, 18, 18) }));
        const h = cardHOf(fit, br.reduce((n, b) => n + b.fit.lines.length, 0));
        ns.push({ label, fit, scan: F_SCAN.test(label), wave, br, x: FP.cardX, y, w: cw, h, cx: FP.cardX + FP.discDx, cy: y + h / 2 });
        y += h + czL(FP.colGap, 8);
      });
      H = Math.round(y - czL(FP.colGap, 8) + czL(40, 24));
      if (H <= availH) break;
    }
  } else {
    // 横排:左边标题块,右边各步骤卡一字排开,卡间是向右的箭头连线
    const maxRow = (SW - 2 * F_MARGIN) / s;
    head = fHead(title, 380);
    ruleW = Math.max(head.w, 120);
    const headW = head.h ? ruleW + 40 : 0;
    const fixed = 2 * FP.cardX + headW + (N - 1) * FP.rowGap + N * (FP.textDx + FP.textPadR) + list.filter((l) => F_WAVE.test(l)).length * FP.waveW;
    const room = Math.max(120 * N, maxRow - fixed);
    let fs1 = 0;
    for (let fs = FP.labelFs; fs >= 30 && !fs1; fs--) if (list.reduce((w, l) => w + fW(l, fs, 0.02), 0) <= room) fs1 = fs;
    // 放不下一行:短的保持一行(34px),长的给到「30px 两行」的宽度,不折成三行以上;总宽超了再整体缩小
    const two30 = (l: string) => {
      const sp = fSplit2(l, fEm);
      return sp ? Math.max(fW(sp[0], 30, 0.02), fW(sp[1], 30, 0.02)) : fW(l, 30, 0.02);
    };
    const fits = list.map((l) => (fs1 ? fFit(l, Infinity, fs1, fs1, fs1, 0.02) : fFit(l, Math.max(room / N, two30(l), fW(l, 34, 0.02) <= (2 * room) / N ? fW(l, 34, 0.02) : 0), FP.labelFs, 34, 30, 0.02)));
    const brs = list.map((l, i) => nodeBr(l).map((b) => ({ cond: b.condition, to: b.to, fit: fFit(`↘ ${b.condition} → ${b.to}`, Math.max(fits[i].w, 220), FP.brFs, 18, 18) })));
    const ch = Math.max(...list.map((_, i) => cardHOf(fits[i], brs[i].reduce((n, b) => n + b.fit.lines.length, 0))));
    H = Math.round(Math.max(head.h + 2 * 36, ch + 2 * 34));
    headY = Math.round((H - head.h) / 2);
    let x = FP.cardX + headW;
    list.forEach((label, i) => {
      const wave = F_WAVE.test(label);
      const w = FP.textDx + Math.max(fits[i].w, ...brs[i].map((b) => b.fit.w)) + FP.textPadR + (wave ? FP.waveW : 0);
      const y = Math.round((H - ch) / 2);
      ns.push({ label, fit: fits[i], scan: F_SCAN.test(label), wave, br: brs[i], x, y, w, h: ch, cx: x + FP.discDx, cy: y + ch / 2 });
      x += w + FP.rowGap;
    });
    W = Math.round(x - FP.rowGap + FP.cardX);
    headX = 46;
  }

  // ── 放进画面:太大整体缩小;拖出画往回挪;横排默认贴在人脸下方 ──
  let fitZ = 1;
  let shiftX = 0;
  let shiftY = 0;
  if (row) {
    // 人脸下方那条高度只按默认大小算(拉大可以往上盖);出画按真实 scale
    fitZ = Math.min(1, (SW - 2 * F_MARGIN) / (W * s), (SH - 700 - 24 - 24) / H, (SH - 48) / (H * s));
    const halfH = (H * s * fitZ) / 2;
    const want = SH - 48 - halfH; // 默认放到人脸(y 700)以下、离底边 48
    let cy = want + oy;
    cy = cy - halfH < 24 ? 24 + halfH : cy + halfH > SH - 24 ? SH - 24 - halfH : cy;
    shiftY = cy - (SH / 2 + oy);
    const halfW = (W * s * fitZ) / 2;
    const cx = SW / 2 + ox;
    shiftX = cx - halfW < F_MARGIN ? F_MARGIN - (cx - halfW) : cx + halfW > SW - F_MARGIN ? SW - F_MARGIN - (cx + halfW) : 0;
  } else {
    const top0 = vTop ? 96 : 24;
    const bottom = vTop ? 696 : SH - 24;
    fitZ = vTop ? Math.min(1, (bottom - top0) / H, (SH - 96 - 24) / (H * s)) : Math.min(1, (bottom - top0) / (H * s)); // 半让线只按默认大小算
    const halfH = (H * s * fitZ) / 2;
    if (vTop) {
      // 半让档从 top 96 挂,但锚点按中心缩放:拉大小时卡顶会往上冒 H(s−1)/2,先挪回 96 再防出画
      const top = 96 + oy - (H * (s - 1)) / 2;
      let sy = 96 + oy - top;
      if (top + sy + 2 * halfH > SH - 24) sy = SH - 24 - 2 * halfH - top;
      if (top + sy < 24) sy = 24 - top;
      shiftY = sy;
    } else {
      const cy = SH / 2 + oy;
      shiftY = cy - halfH < 24 ? 24 - (cy - halfH) : cy + halfH > SH - 24 ? SH - 24 - (cy + halfH) : 0;
    }
  }
  const origin = `${position === "right" && !row ? "100%" : position === "left" && !row ? "0%" : "50%"} ${vTop ? "0%" : "50%"}`;

  // ── 渲染(照搬 renderAt) ──
  const out = fin ? fInOut(fProg(t, OUT, DUR)) : 0;
  const dirX = position === "left" ? -1 : 1; // 左侧卡往左收(参考作品在右侧,往右收)
  const pin = fOut(P(0, 0, 0.55));
  const reveal = fLerp(100, 0, pin);
  const k = fOut(P(0, 0.1, 0.5));
  const ti = fOut(P(0, 0.2, 0.55));
  const ruleK = fInOut(P(0, 0.35, 0.65));
  const sweep = P(sweepAt, 0, sweepDur);
  const reached = T.filter((x) => t >= x).length;
  const pitch = ns.length > 1 ? (row ? ns[1].cx - ns[0].cx : ns[1].cy - ns[0].cy) : 124;
  const glowA = Math.sin(t * spd * 0.7) * 30 + (row ? reached * pitch * 0.48 : 0);
  const glowB = Math.cos(t * spd * 0.55) * 20 + (row ? 0 : reached * pitch * 0.48);
  const trackK = fOut(P(0, 0.4, 0.6));
  const filterId = `fc-soft-${uid}`;

  const blur = out > 0 ? `blur(${(out * 6).toFixed(2)}px)` : "";
  const panelFilter = [bare ? BARE_SHADOW : "", blur].filter(Boolean).join(" ") || undefined;

  return (
    <div
      className={`hud fcx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      // 右锚点横向从右边缘放大(纵向仍按中心,半让档的上移补偿照旧成立);「换卡居中」交给 hud.css
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...(position === "right" && (extra as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "right center" } : null) }}
    >
      <div
        style={{
          width: W, height: H, transformOrigin: origin,
          transform: shiftX || shiftY || fitZ < 1 ? `translate(${(shiftX / s).toFixed(2)}px, ${(shiftY / s).toFixed(2)}px) scale(${fitZ.toFixed(4)})` : undefined,
        }}
      >
        <div
          data-fx-role="group"
          style={{
            position: "relative", width: W, height: H, borderRadius: 28, overflow: "hidden", boxSizing: "border-box",
            fontFamily: 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)',
            background: bare ? undefined : "linear-gradient(160deg, rgba(16,24,27,0.90), rgba(8,12,14,0.92))",
            border: bare ? undefined : `1px solid ${A(0.16)}`,
            boxShadow: bare ? undefined : "0 30px 80px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.06)",
            clipPath: `inset(0 0 ${reveal.toFixed(2)}% 0 round 28px)`,
            opacity: Math.min(1, pin * 2) * (1 - out),
            transform: `translate(${(dirX * fLerp(36, 0, pin) + dirX * out * 48).toFixed(2)}px, ${fLerp(18, 0, pin).toFixed(2)}px) scale(${(1 - out * 0.03).toFixed(4)})`,
            filter: panelFilter,
          }}
        >
          {!bare && (
            <div
              style={{
                position: "absolute", left: -120, top: -160, width: 420, height: 420, borderRadius: "50%",
                background: `radial-gradient(circle, ${A(0.2)}, ${A(0)} 70%)`,
                transform: `translate(${glowA.toFixed(2)}px, ${glowB.toFixed(2)}px)`,
              }}
            />
          )}
          {/* 标题块:眉题左滑淡入、主标题遮罩上浮、分隔线画出 */}
          {head.kick && (
            <div
              style={{
                position: "absolute", left: headX, top: headY + head.kickTop, fontFamily: F_MONO, fontSize: head.kick.fs, lineHeight: `${FP.kickLH}px`,
                letterSpacing: "0.22em", color: ACC, fontWeight: 600, whiteSpace: "nowrap",
                opacity: k, transform: `translateX(${fLerp(-16, 0, k).toFixed(2)}px)`,
              }}
            >
              {head.kick.lines.map((l, i) => (
                <div key={i}>
                  {i === 0 && (
                    <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: ACC, marginRight: 12, verticalAlign: 2, boxShadow: `0 0 10px ${ACC}` }} />
                  )}
                  {i > 0 && <span style={{ display: "inline-block", width: 20 }} />}
                  {l}
                </div>
              ))}
            </div>
          )}
          {head.title && (
            <div
              style={{
                position: "absolute", left: headX, top: headY + head.titleTop, fontSize: head.title.fs, lineHeight: `${Math.round(head.title.fs * 1.3)}px`,
                fontWeight: 700, color: "#F4FBF9", letterSpacing: "0.04em", whiteSpace: "nowrap",
                opacity: ti, transform: `translateY(${fLerp(22, 0, ti).toFixed(2)}px)`, clipPath: `inset(0 0 ${fLerp(100, 0, ti).toFixed(2)}% 0)`,
              }}
            >
              {head.title.lines.map((l, i) => <div key={i}>{l}</div>)}
            </div>
          )}
          {head.h > 0 && (
            <div
              style={{
                position: "absolute", left: headX, top: headY + head.ruleTop, width: ruleW, height: 1,
                background: `linear-gradient(90deg, ${A(0.7)}, ${A(0.05)})`, transformOrigin: "left center", transform: `scaleX(${ruleK.toFixed(4)})`,
              }}
            />
          )}

          {/* 步骤卡 + 文字 */}
          {ns.map((n, i) => {
            const nextT = i < N - 1 ? T[i + 1] : lastDone;
            const st = T[i];
            const isActive = t >= st && t < nextT;
            const doneK = fOut(P(nextT, 0, 0.35));
            const actK = fOut(P(st, 0.05, 0.35)) * (1 - doneK);
            const tk = fOut(P(st, 0.08, 0.52));
            const sk = fOut(P(st, 0.2, 0.4));
            const bk = fOut(P(st, 0.35, 0.45));
            const textX = n.x + FP.textDx;
            const local = D(st, 0.35);
            const ph = (((local % 1.25) + 1.25) % 1.25) / 1.25;
            const scanOn = n.scan && local > 0 && isActive ? 1 : 0;
            const wk = fOut(P(st, 0.4, 0.4));
            const last = n.fit.lines[n.fit.lines.length - 1] ?? "";
            const waveX = Math.min(textX + fW(last, n.fit.fs, 0.02) + 26, n.x + n.w - FP.textPadR - 49);
            const waveCy = n.y + labelTop + (n.fit.lines.length - 1) * LH + LH / 2 + 2;
            return (
              <Fragment key={i}>
                <div
                  data-fx-role="item"
                  style={{
                    position: "absolute", left: n.x, top: n.y, width: n.w, height: n.h, borderRadius: 18, overflow: "hidden", boxSizing: "border-box",
                    border: `1px solid ${A(+(0.42 * actK).toFixed(3))}`, background: A(+(0.1 * actK).toFixed(3)),
                  }}
                >
                  {n.scan && (
                    <div
                      style={{
                        position: "absolute", top: 0, width: 90, height: "100%",
                        background: `linear-gradient(90deg, ${A(0)}, ${A(0.22)}, ${A(0)})`,
                        left: fLerp(-100, n.w + 10, fInOut(ph)), opacity: scanOn * actK * Math.sin(ph * Math.PI),
                      }}
                    />
                  )}
                </div>
                <div
                  style={{
                    position: "absolute", left: textX, top: n.y + stepTop, fontFamily: F_MONO, fontSize: 15, lineHeight: "18px", letterSpacing: "0.2em",
                    color: ACC, fontWeight: 600, whiteSpace: "nowrap",
                    opacity: sk * (dim(0.9, 0.95) - dim(0.4, 0.1) * doneK), transform: `translateX(${fLerp(14, 0, sk).toFixed(2)}px)`,
                  }}
                >
                  STEP {String(i + 1).padStart(2, "0")}
                </div>
                <div
                  data-fx-role="label"
                  style={{
                    position: "absolute", left: textX, top: n.y + labelTop, fontSize: n.fit.fs, lineHeight: `${LH}px`, fontWeight: 700,
                    color: "#F4FBF9", whiteSpace: "nowrap", letterSpacing: "0.02em",
                    opacity: tk * (1 - dim(0.28, 0.1) * doneK), transform: `translateX(${fLerp(28, 0, tk).toFixed(2)}px)`,
                    clipPath: `inset(0 ${fLerp(100, 0, tk).toFixed(2)}% 0 0)`,
                  }}
                >
                  {n.fit.lines.map((l, li) => <div key={li}>{l}</div>)}
                </div>
                {n.br.length > 0 && (
                  <div
                    style={{
                      position: "absolute", left: textX, top: n.y + labelTop + n.fit.lines.length * LH + 4, whiteSpace: "nowrap",
                      opacity: bk * (1 - dim(0.28, 0.1) * doneK), transform: `translateY(${fLerp(8, 0, bk).toFixed(2)}px)`,
                    }}
                  >
                    {n.br.map((b, bi) =>
                      b.fit.lines.map((l, li) => {
                        const at = l.indexOf("→");
                        return (
                          <div key={`${bi}-${li}`} style={{ fontSize: b.fit.fs, lineHeight: `${FP.brLH}px`, fontWeight: 500, color: `rgba(255,255,255,${dim(0.7, 0.9)})` }}>
                            {at >= 0 ? (
                              <>
                                {l.slice(0, at)}
                                <b style={{ color: ACC, fontWeight: 600 }}>{l.slice(at)}</b>
                              </>
                            ) : (
                              l
                            )}
                          </div>
                        );
                      }),
                    )}
                  </div>
                )}
                {n.wave && (
                  <div style={{ position: "absolute", left: waveX, top: waveCy - 20, height: 40, display: "flex", alignItems: "center", gap: 6, opacity: wk }}>
                    {[0, 1, 2, 3, 4].map((j) => {
                      const h = 8 + 26 * Math.abs(Math.sin(t * spd * 5.2 + j * 1.1) * Math.sin(t * spd * 2.3 + j * 0.7 + 1.3));
                      return (
                        <i
                          key={j}
                          style={{ display: "block", width: 5, borderRadius: 3, background: ACC, height: fLerp(4, h, wk), opacity: 0.55 + 0.45 * Math.abs(Math.sin(t * spd * 3 + j)) }}
                        />
                      );
                    })}
                  </div>
                )}
              </Fragment>
            );
          })}

          {/* 轨道 / 连线 / 节点圆 */}
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
            <defs>
              <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>
            <g data-fx-role="connector">
              {ns.map((n, i) => {
                if (i === 0) return null;
                const p = ns[i - 1];
                const gap = T[i] - T[i - 1];
                const len = fClamp(gap * 0.8, 0.1, 0.56); // 连线画多久(按 1 倍速),终点仍卡在 b
                const b = T[i] - Math.min(0.06, gap * 0.1);
                // 竖排:上一节点圆下沿 → 下一节点圆上沿;横排:上一张卡右缘 → 下一张卡左缘
                const x1 = row ? p.x + p.w + 8 : n.cx;
                const y1 = row ? n.cy : p.cy + R + 8;
                const x2 = row ? n.x - 10 : n.cx;
                const y2 = row ? n.cy : n.cy - R - 10;
                const d = fInOut(P(b, -len, len));
                const x = fLerp(x1, x2, d);
                const y = fLerp(y1, y2, d);
                const tip = d > 0 && d < 1 ? 1 : 0;
                const hk = fOut(P(b, -0.12, 0.22));
                const sp = fClamp(sweep * N - (i - 1) - 0.5);
                const flash = Math.sin(sp * Math.PI);
                const hx = row ? x2 + fLerp(-6, 0, hk) : x2;
                const hy = row ? y2 : y2 + fLerp(-6, 0, hk);
                return (
                  <g key={i}>
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={`rgba(255,255,255,${dim(0.1, 0.3)})`} strokeWidth={2} strokeDasharray="2 6" opacity={trackK} />
                    <line x1={x1} y1={y1} x2={x} y2={y} stroke={ACC} strokeWidth={3 + flash * 2} strokeLinecap="round" opacity={d > 0 ? 1 : 0} />
                    <path
                      d="M -7 -8 L 0 0 L 7 -8" fill="none" stroke={ACC} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"
                      opacity={hk} transform={`translate(${hx.toFixed(2)},${hy.toFixed(2)})${row ? " rotate(-90)" : ""}`}
                    />
                    <circle cx={x} cy={y} r={5} fill="#CFFFF4" opacity={tip} />
                    <circle cx={x} cy={y} r={12} fill={ACC} opacity={tip * 0.9} filter={`url(#${filterId})`} />
                  </g>
                );
              })}
            </g>
            <g>
              {ns.map((n, i) => {
                const st = T[i];
                const nextT = i < N - 1 ? T[i + 1] : lastDone;
                const appear = P(st, 0, 0.5);
                const pop = appear > 0 ? fBack(appear) : 0;
                const doneK = fOut(P(nextT, 0, 0.35));
                const actK = fOut(P(st, 0.05, 0.35)) * (1 - doneK);
                const pulse = 0.5 + 0.5 * Math.sin((D(st) * Math.PI * 2) / 1.4);
                const sweepHit = Math.sin(fClamp(sweep * N - i) * Math.PI);
                const filled = doneK > 0.5;
                return (
                  <g key={i} transform={`translate(${n.cx},${n.cy}) scale(${(0.4 + 0.6 * pop).toFixed(4)})`} opacity={Math.min(1, appear * 2.5)}>
                    <circle r={R + 8 + actK * pulse * 5 + sweepHit * 6} fill="none" stroke={ACC} strokeWidth={2} opacity={actK * (0.25 + 0.45 * pulse) + sweepHit * 0.6} />
                    <circle r={R} fill={ACC} opacity={actK * 0.35 + doneK * 0.25 + sweepHit * 0.5} filter={`url(#${filterId})`} />
                    <circle r={R} fill={filled ? ACC : "#0E1618"} fillOpacity={filled ? fLerp(0, 1, (doneK - 0.5) * 2) : 1} stroke={ACC} strokeWidth={2.5} />
                    <text textAnchor="middle" y={7} fontFamily={F_MONO} fontSize={20} fontWeight={700} fill={filled ? "#06201B" : ACC}>
                      {String(i + 1).padStart(2, "0")}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板 / 新动效·无底板时换成 FlowChartPlate(逐帧动画版);其余情况原卡原样 */
function FlowChart(props: EffectProps<FlowChartParams>) {
  return useEmph() === "plate" ? <FlowChartPlate {...props} /> : <FlowChartClassic {...props} />;
}

export const flowChartDef: EffectDef<FlowChartParams> = {
  id: "flow-chart",
  vTier: "full",
  name: "FlowChart",
  description: "自绘流程图 · 节点弹出 + 连线自绘",
  tags: ["生长描画", "逐条落位"],
  selfPosition: true,
  defaults: {
    stepMs: 300,
    theme: "dark",
    position: "right",
    title: "流程链条",
    nodes: "起点|关键动作|下一步|拿到结果",
    branches: "",
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "stepMs", label: "每条间隔(卡点用)", type: "range", min: 100, max: 8000, step: 100, unit: "ms" },
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "右侧", value: "right" },
        { label: "居中", value: "center" },
        { label: "左侧", value: "left" },
      ],
    },
    { key: "title", label: "小标题", type: "text" },
    { key: "nodes", label: "节点(用 | 分隔)", type: "text" },
    { key: "branches", label: "分支（一行：来源|条件|目标）", type: "textarea", rows: 3 },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: FlowChart,
};

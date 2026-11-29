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
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface ConvergeParams {
  theme: "dark" | "light";
  core: string;
  nodes: string; // 用 | 分隔的能力/词
  line: string; // 收尾金句,*关键词* 高亮
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

const CYCLE = ["blue", "teal", "violet", "pink"];
const BOX_W = 700;
const BOX_H = 430;

/** 收尾汇聚:散落的词从四周飞向中心核,金句落定 */
function ConvergeClassic({ params, playToken }: EffectProps<ConvergeParams>) {
  const { core, nodes, line, accent } = params;
  const entered = useEnter(playToken);
  const list = nodes.split("|").map((s) => s.trim()).filter(Boolean);
  const n = list.length;

  const items = list.map((label, i) => {
    const ang = (-90 + i * (360 / n)) * (Math.PI / 180);
    // 起点:远离中心(在框外);终点:围着核一圈
    const x1 = 50 + 62 * Math.cos(ang);
    const y1 = 50 + 78 * Math.sin(ang);
    const x2 = 50 + 33 * Math.cos(ang);
    const y2 = 50 + 40 * Math.sin(ang);
    return { label, x1, y1, x2, y2, color: ACCENT_VAR[CYCLE[i % CYCLE.length]], delay: i * 130 };
  });

  const lineParts = line.split(/(\*[^*]+\*)/).map((seg, i) =>
    seg.startsWith("*") && seg.endsWith("*") ? (
      <span className="cv-key" key={i}>{seg.slice(1, -1)}</span>
    ) : (
      <span key={i}>{seg}</span>
    ),
  );

  return (
    <div
      className={`hud cv hud-anchor hud-anchor--center ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="cv-box" style={{ width: BOX_W, height: BOX_H }}>
        {items.map((it, i) => (
          <div
            data-fx-role="item" className="cv-node"
            key={i}
            style={{
              ["--x1" as string]: `${it.x1}%`,
              ["--y1" as string]: `${it.y1}%`,
              ["--x2" as string]: `${it.x2}%`,
              ["--y2" as string]: `${it.y2}%`,
              ["--cv-c" as string]: it.color,
              transitionDelay: `${it.delay}ms`,
            }}
          >
            {it.label}
          </div>
        ))}
        <div data-fx-role="item" className="cv-core">{core}</div>
      </div>
      {line && (
        <div data-fx-role="connector" className="cv-line hud-fade" style={{ transitionDelay: `${n * 130 + 500}ms` }}>
          {lineParts}
        </div>
      )}
    </div>
  );
}

/* ── 垫底板版「汇聚收尾」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   米白卡片弹入 → 核心胶囊弹出 → 各词卡从卡外四角沿弧线飞入(倾斜回正 + 轻微回弹,0.13s 错峰)
   → 每到一个:描边闪粉、连线画出、光点送进核心、核心被「撞」一下 → 收齐后粉色光环扩散
   → 1s 后金句落下,关键词逐块落定并被强调色色块从左往右刷亮反白 → 停留:词卡漂浮、核心呼吸、光点循环送入
   → 最后 0.5s 词卡向中心收拢、整卡上移缩小淡出。
   通用化:原作的眉题「琐碎的事 · 交出去」是那期话题写死的字,去掉;词卡数量、长短、核心词、金句全由参数决定。
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css */
const CV = {
  W: 560, // 参考作品卡宽
  PAD: 36, padT: 36, padB: 30,
  chipH: 58, chipFs: 30, chipLs: 2, numFs: 14,
  coreH: 76, coreFs: 40, coreLs: 3,
  rowDY: 38, // 词卡下沿到核心上沿的距离(原来 13,太挤、连线被盖,推开)
  rowGap: 16,
  pitch2: 340, // 两列时词卡中心间距(原作 260,往外推)
  chipGap: 24,
  quoteGap: 34,
  q1Fs: 30, q1LH: 1.35, q2Fs: 38, q2Gap: 12, q2RowGap: 10,
  TRAVEL: 0.78, GAP: 0.13, OUTLEN: 0.5,
  MARGIN: 48, // 离画面边至少留的边
};
const CV_LOW_TOP = 712; // 横版压脸:卡挪到人脸下方,上沿 y712
const CV_LOW_ROOM = 1080 - 40 - CV_LOW_TOP; // 底边离画面底 ≥ 40
/** 挪到人脸下方放不下时的紧凑版:只压间距和金句高亮字号(正文不低于 30),动法不变 */
const CV_TIGHT = { ...CV, padT: 24, padB: 22, rowDY: 24, rowGap: 10, quoteGap: 18, q2Fs: 32, q2Gap: 6, q2RowGap: 6 };
const CV_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const CV_MONO = '"SF Mono", Menlo, monospace';
const INK = "#2A2320";

const cvClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const cvSeg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : cvClamp((t - a) / (b - a), 0, 1)); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const cvLerp = (a: number, b: number, p: number) => a + (b - a) * p;
const cvOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const cvOutQuint = (p: number) => 1 - Math.pow(1 - p, 5);
const cvInCubic = (p: number) => p * p * p;
const cvOutBack = (p: number) => { const c = 1.6; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
/** 阻尼弹簧:0→1,带一次轻微回弹 */
const cvSpring = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-6.5 * p) * Math.cos(10.5 * p));
/** 一次性脉冲:触发后 0→1→0 */
const cvPulse = (t: number, at: number, len: number) => { const p = (t - at) / len; return p <= 0 || p >= 1 ? 0 : Math.sin(Math.PI * p) * (1 - p); };
const cvBez = (a: number, c: number, b: number, p: number) => { const q = 1 - p; return q * q * a + 2 * q * p * c + p * p * b; };

/* ── 量字宽(估算):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,其余 0.4 ── */
const cvWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const cvIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const cvEm = (c: string) => (cvWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const cvW = (s: string, fs: number, ls: number) => Array.from(s).reduce((w, c) => w + cvEm(c) * fs + ls, 0);
/** 断成两行:不拆英文单词、行首不放标点,挑两行最均衡的位置 */
function cvSplit2(s: string): [string, string] | null {
  const cs = Array.from(s);
  const w = cs.map(cvEm);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    if (cvIsWord(cs[i - 1]) && cvIsWord(cs[i])) continue;
    if (/[，。、！？：；,.!?:;）)」』》·]/.test(cs[i])) continue;
    const cost = Math.max(acc, total - acc) * (cs[i - 1] === " " || cs[i] === " " ? 0.97 : 1);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  if (!best) return null;
  return [cs.slice(0, best.at).join("").trim(), cs.slice(best.at).join("").trim()];
}
/** 按宽度贪心折行(兜底) */
function cvGreedy(s: string, fs: number, ls: number, maxW: number) {
  const lines: string[] = [];
  let cur = "";
  for (const c of Array.from(s)) {
    if (cur && cvW(cur + c, fs, ls) > maxW && !(cvIsWord(c) && cvIsWord(cur.slice(-1)) && cvW(c, fs, ls) < maxW * 0.3)) {
      lines.push(cur.trim());
      cur = c === " " ? "" : c;
    } else cur += c;
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}
/** 先单行缩到 oneMin,再两行(从原字号缩到 min),最后 min 多行兜底 */
function cvFit(s: string, maxW: number, base: number, oneMin: number, min: number, ls: number) {
  for (let fs = base; fs >= oneMin; fs--) if (cvW(s, fs, ls) <= maxW) return { fs, lines: [s] };
  const two = Array.from(s).length >= 2 ? cvSplit2(s) : null;
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(cvW(two[0], fs, ls), cvW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: cvGreedy(s, min, ls, maxW) };
}

/** 强调色 → rgb。亮粉照参考作品用 #FF2E88 */
function cvAccentRgb(accent: string): [number, number, number] {
  const hex = accent === "pink" ? "#FF2E88" : /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#FF2E88";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const cvRgba = (c: [number, number, number], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** 核心词里要点亮的部分:优先 *标记*;没标就点亮末尾的英文/数字词组(「交给 AI」的 AI);都没有就不点亮 */
function cvCoreParts(core: string): { s: string; key: boolean }[] {
  if (/\*[^*]+\*/.test(core))
    return core.split(/(\*[^*]+\*)/).filter(Boolean).map((sg) => (sg.length > 2 && sg.startsWith("*") && sg.endsWith("*") ? { s: sg.slice(1, -1), key: true } : { s: sg, key: false }));
  const m = core.match(/^(.*?[^\x00-\x7F])\s*([A-Za-z0-9][A-Za-z0-9.+\- ]*)$/); // 中文后面跟的英文词组(可含空格)
  if (m) return [{ s: m[1], key: false }, { s: m[2], key: true }];
  return [{ s: core, key: false }];
}

/** 金句拆成:前半句(压低一档) + 高亮块序列(块之间放间隔点或原句里的连接字) */
type QItem = { kind: "hl"; s: string } | { kind: "sep"; s: string };
function cvQuote(line: string): { lead: string; items: QItem[] } {
  const segs = line.split(/(\*[^*]+\*)/).filter(Boolean);
  const isKey = (sg: string) => sg.length > 2 && sg.startsWith("*") && sg.endsWith("*");
  const first = segs.findIndex(isKey);
  if (first < 0) return { lead: line.trim(), items: [] };
  const lead = segs.slice(0, first).join("").trim();
  const items: QItem[] = [];
  const last = segs.length - 1 - [...segs].reverse().findIndex(isKey);
  segs.slice(first, last + 1).forEach((sg) => {
    if (isKey(sg)) {
      sg.slice(1, -1).split(/\s*[·・、|/]\s*/).map((x) => x.trim()).filter(Boolean).forEach((b) => {
        if (items.length && items[items.length - 1].kind === "hl") items.push({ kind: "sep", s: "·" });
        items.push({ kind: "hl", s: b });
      });
    } else {
      const txt = sg.trim();
      if (items.length && items[items.length - 1].kind === "sep") items.pop();
      items.push({ kind: "sep", s: txt || "·" });
    }
  });
  // 最后一个高亮后面的字:只是标点就丢掉,否则接在后面当连接字
  const tail = segs.slice(last + 1).join("").trim();
  if (tail && !/^[，。、！？：；,.!?:;…\s]+$/.test(tail)) items.push({ kind: "sep", s: tail });
  return { lead, items };
}

/** 原作四个词各自的飞入路线(相对落点的起点 / 控制点 / 初始倾斜),按落点在核心的哪个象限取用 */
const CV_PATHS = {
  tl: { from: [-190, -106], c1: [-120, 34], rot: -14 },
  tr: { from: [110, -152], c1: [150, -56], rot: 12 },
  bl: { from: [-180, 84], c1: [-150, -36], rot: 10 },
  br: { from: [130, 54], c1: [150, -56], rot: -12 },
} as const;

function ConvergePlate({ params, playToken }: EffectProps<ConvergeParams>) {
  // 新动效·无底板:只去掉米白卡身(底色、投影、描边);白色词卡、深色核心胶囊、连线光点都是内容,保留
  const bare = usePlateBare();
  const { core, nodes, line, accent } = params;
  const extra = params as ConvergeParams & { __t?: number; __start?: number; __end?: number; scale?: number; __scale?: number; vTier?: string };
  const t0 = useCardElapsed(extra, playToken);
  const spd = usePlateSpeed(); // 动画速度:无卡点参数,卡内动作整体按它加快;退场仍在结束时刻前退完
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const OUT = DUR - CV.OUTLEN / spd;
  const tReal = Math.max(0, Math.min(DUR, t0));
  const t = tReal * spd; // 动作用的卡内时间(1 倍速秒);退场用 tReal
  const acc = cvAccentRgb(accent);
  const ACC = cvRgba(acc, 1);
  const accLight = cvRgba(acc.map((v) => Math.round(v + (255 - v) * 0.12)) as [number, number, number], 1);

  // ── 卡宽上限:居中锚点,左右都不出画(离边 48);按真实偏移算 ──
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  // 锁住版式(默认):卡宽和断行按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const limAt = (x: number) => (SW - 2 * CV.MARGIN - 2 * Math.abs(x)) / s;
  const maxW = Math.max(320, params.reflowOnDrag ? limAt(ox) : limAt(0));
  const words = nodes.split("|").map((x) => x.trim()).filter(Boolean);
  const N = words.length;
  const quote = cvQuote(line ?? "");
  const coreParts = cvCoreParts(core);
  const coreText = coreParts.map((p) => p.s).join("");

  const layout = (C: typeof CV) => {
    // ── 先按内容要的宽度定卡宽,再在卡宽里排 ──
    const numW = 2 * C.numFs * 0.62 + 1;
    const chipNat = (w: string) => 16 + numW + 10 + cvW(w, C.chipFs, C.chipLs) + 22;
    const maxChipNat = N ? Math.max(...words.map(chipNat)) : 0;
    const perRow2 = Math.ceil(N / 2);
    const rowNeed = perRow2 <= 1 ? C.pitch2 + maxChipNat : perRow2 === 2 ? C.pitch2 + maxChipNat : perRow2 * maxChipNat + (perRow2 - 1) * C.chipGap;
    const coreNat = 60 + cvW(coreText, C.coreFs, C.coreLs) + 6;
    const q1Nat = cvW(quote.lead, C.q1Fs, 3);
    const q2Nat = quote.items.reduce((w, it) => w + (it.kind === "hl" ? cvW(it.s, C.q2Fs, 3) + 28 : cvW(it.s, 30, 0) + 8) + 4, 0);
    const need = Math.max(rowNeed, coreNat, q1Nat, q2Nat) + C.PAD * 2;
    const W = Math.round(Math.min(maxW, Math.max(C.W, need)));
    const avail = W - C.PAD * 2;

    // 核心胶囊:单行 40 → 缩到 30 → 两行
    const coreFit = cvFit(coreText, avail - 60, C.coreFs, 30, 30, C.coreLs);
    const coreW = Math.min(avail, Math.max(...coreFit.lines.map((l) => cvW(l, coreFit.fs, C.coreLs))) + 60 + 6);
    const coreH = coreFit.lines.length === 1 ? C.coreH : Math.round(coreFit.lines.length * coreFit.fs * 1.2 + 26);
    // 核心词里哪些字点亮(按字序标记,换行后照样对得上)
    const coreKey: boolean[] = [];
    coreParts.forEach((p) => Array.from(p.s).forEach(() => coreKey.push(p.key)));

    // 词卡行:上下各一行;一行放不下就上下各两行
    const rowsAB = (() => {
      const cap2 = Math.max(1, Math.floor((avail + C.chipGap) / (Math.min(maxChipNat, avail) + C.chipGap)));
      return Math.ceil(N / 2) <= cap2 ? 1 : 2; // 上方 / 下方各几行
    })();
    const perRow = Math.max(1, Math.ceil(N / (rowsAB * 2)));
    const chipMaxW = Math.max(120, (avail - (perRow - 1) * C.chipGap) / perRow);
    const chips = words.map((w, i) => {
      const tw = chipMaxW - (16 + numW + 10 + 22);
      const fit = cvFit(w, tw, C.chipFs, 30, 30, C.chipLs); // 正文不小于 30:放不下就换两行
      const lw = Math.max(...fit.lines.map((l) => cvW(l, fit.fs, C.chipLs)));
      const cw = Math.ceil(Math.min(chipMaxW, 16 + numW + 10 + lw + 22) + 2);
      const ch = fit.lines.length === 1 ? C.chipH : Math.round(fit.lines.length * fit.fs * 1.2 + 20);
      return { w, i, fit, cw, ch, row: Math.floor(i / perRow) };
    });
    const nRows = N ? chips[N - 1].row + 1 : 0;
    const above = Math.ceil(nRows / 2); // 前一半行在核心上方
    const rowH = Array.from({ length: nRows }, (_, r) => Math.max(...chips.filter((c) => c.row === r).map((c) => c.ch)));
    // 竖直排布:上方各行 → 核心 → 下方各行 → 金句
    let cur = C.padT;
    const rowY: number[] = [];
    for (let r = 0; r < above; r++) { rowY[r] = cur + rowH[r] / 2; cur += rowH[r] + (r < above - 1 ? C.rowGap : 0); }
    const coreY = (above ? cur + C.rowDY : cur) + coreH / 2;
    cur = coreY + coreH / 2;
    for (let r = above; r < nRows; r++) { cur += r === above ? C.rowDY : C.rowGap; rowY[r] = cur + rowH[r] / 2; cur += rowH[r]; }
    const coreX = W / 2;
    chips.forEach((c) => {
      const inRow = chips.filter((x) => x.row === c.row);
      const k = inRow.length;
      const j = inRow.indexOf(c);
      const mw = Math.max(...inRow.map((x) => x.cw));
      const pitch = k === 2 ? Math.max(Math.min(C.pitch2, avail - mw), mw + C.chipGap) : mw + C.chipGap;
      // 一行只有一张时斜着放(上方偏左、下方偏右),和原作四角的读法一致
      const x = k === 1 ? coreX + (c.row < above ? -1 : 1) * Math.min(C.pitch2 / 2, (avail - c.cw) / 2) : coreX + (j - (k - 1) / 2) * pitch;
      Object.assign(c, { x, y: rowY[c.row] });
    });
    const placed = chips as (typeof chips[number] & { x: number; y: number })[];

    // 金句排版:前半句 30(最多两行,再缩不下 30);高亮块 38 → 30,块按宽度折行,单块太长就拆成两块
    const q1Fit = quote.lead ? cvFit(quote.lead, avail, C.q1Fs, 30, 30, 3) : null;
    let q2Fs = C.q2Fs;
    const itemW = (it: QItem, fs: number) => (it.kind === "hl" ? cvW(it.s, fs, 3) + 28 : cvW(it.s, 30 * (fs / CV.q2Fs), 0) + 8);
    const q2Total = (fs: number) => quote.items.reduce((w, it) => w + itemW(it, fs) + 4, -4);
    while (q2Fs > 30 && q2Total(q2Fs) > avail) q2Fs--;
    const q2Items: QItem[] = [];
    quote.items.forEach((it) => {
      if (it.kind === "hl" && itemW(it, q2Fs) > avail) {
        const parts = cvSplit2(it.s) ?? [it.s, ""];
        parts.filter(Boolean).forEach((p) => q2Items.push({ kind: "hl", s: p }));
      } else q2Items.push(it);
    });
    const q2Rows: QItem[][] = [];
    q2Items.forEach((it) => {
      const row = q2Rows[q2Rows.length - 1];
      const rw = row ? row.reduce((w, x) => w + itemW(x, q2Fs) + 4, 0) : 0;
      if (!row || (rw + itemW(it, q2Fs) > avail && row.length)) {
        if (it.kind === "sep" && row) { row.push(it); return; } // 连接点留在行尾,不放行首
        q2Rows.push([it]);
      } else row.push(it);
    });
    // 行尾的间隔点去掉
    q2Rows.forEach((r) => { while (r.length > 1 && r[r.length - 1].kind === "sep" && r[r.length - 1].s === "·") r.pop(); });
    const q1LH = q1Fit ? q1Fit.fs * C.q1LH : 0;
    const blockH = Math.round(q2Fs * 1.4 + 8);
    const quoteTop = cur + C.quoteGap;
    const qH = (q1Fit ? q1Fit.lines.length * q1LH : 0) + (q2Rows.length ? (q1Fit ? C.q2Gap : 0) + q2Rows.length * blockH + (q2Rows.length - 1) * C.q2RowGap : 0);
    const H = Math.round((quote.lead || q2Rows.length ? quoteTop + qH : cur) + C.padB);
    return { W, coreFit, coreW, coreH, coreKey, placed, coreX, coreY, q1Fit, q2Fs, q2Rows, q1LH, blockH, quoteTop, H, C };
  };
  // 横版:这张卡固定居中,默认位置会压脸 → 整块挪到人脸下方(上沿 712、离底 ≥40);放不下先压间距和金句字号,再整体缩小
  const low = !vertical;
  // 人脸下方这块空间只按默认大小(scale=1)算:用户拉大就真变大,底边快出画时由 shiftY 往上推(盖脸是用户自己选的)
  let lay = layout(CV);
  if (low && lay.H > CV_LOW_ROOM) lay = layout(CV_TIGHT);
  const { W, coreFit, coreW, coreH, coreKey, placed, coreX, coreY, q1Fit, q2Fs, q2Rows, q1LH, blockH, quoteTop, H, C } = lay;

  // ── 不出画:竖直方向先整体挪回画内,还放不下再缩;横向太宽也缩(内容极长时) ──
  const vTop = vertical && (extra.vTier ?? "still") === "half"; // 竖版半让档从顶部挂(top 96)
  const anchorCy = vTop ? 96 + oy + H / 2 : SH / 2 + oy;
  const fitZ = Math.min(
    low ? Math.min(1, CV_LOW_ROOM / H, (SH - 48) / (H * s)) : Math.min(1, (SH - 48) / (H * s)), // 出画项按真实 scale
    lockFit(params.reflowOnDrag, limAt(ox), limAt(0), W),
  );
  const halfH = (H * s * fitZ) / 2;
  // 横版:上沿挂在 712(+offsetY),从上沿往下缩;拖动后只防出画(上下离边 24)
  const lowTop = CV_LOW_TOP + oy;
  const shiftY = low
    ? lowTop < 24 ? 24 - lowTop : lowTop + 2 * halfH > SH - 24 ? SH - 24 - (lowTop + 2 * halfH) : 0
    : anchorCy - halfH < 24 ? 24 - (anchorCy - halfH) : anchorCy + halfH > SH - 24 ? SH - 24 - (anchorCy + halfH) : 0;

  // ── 时间轴(照搬 renderAt) ──
  const LAST = N ? (N - 1) * CV.GAP + CV.TRAVEL : 0.5; // 汇聚完成
  const Q = LAST + 1.0; // 收尾金句
  const out = fin ? cvOutCubic(cvSeg(tReal, OUT, DUR)) : 0;
  const outIn = fin ? cvInCubic(cvSeg(tReal, OUT, DUR)) : 0;

  const cin = cvSeg(t, 0, 0.42);
  const cs = cvLerp(0.92, 1, cvSpring(cin)) - 0.05 * out;
  const cardOp = cvOutCubic(cin) * (1 - outIn);

  const coreIn = cvSpring(cvSeg(t, 0.12, 0.62));
  let hit = 0;
  placed.forEach((_, i) => { hit += cvPulse(t, i * CV.GAP + CV.TRAVEL + 0.32, 0.4); });
  const breathe = t > Q ? 0.012 * Math.sin((t - Q) * 2.4) : 0;
  const coreS = 0.6 + 0.4 * coreIn + 0.07 * hit + breathe;

  const rp = cvSeg(t, LAST + 0.3, LAST + 1.0);
  const re = cvOutCubic(rp);
  const rw = coreW + 90 * re;
  const rh = coreH + 90 * re;

  // 连线端点:从词卡边到核心边(沿两中心连线,和矩形求交)
  const edgeD = (ux: number, uy: number, hw: number, hh: number) => Math.min(Math.abs(ux) > 1e-6 ? hw / Math.abs(ux) : Infinity, Math.abs(uy) > 1e-6 ? hh / Math.abs(uy) : Infinity);
  const links = placed.map((c) => {
    const dx = coreX - c.x;
    const dy = coreY - c.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const da = edgeD(ux, uy, c.cw / 2, c.ch / 2) + 4;
    const db = edgeD(ux, uy, coreW / 2 - 6, coreH / 2) + 4;
    const a = { x: c.x + ux * da, y: c.y + uy * da };
    const b = { x: coreX - ux * db, y: coreY - uy * db };
    return { a, b, len: da + db < len ? Math.hypot(b.x - a.x, b.y - a.y) : 0 }; // 两块挨太近就不画线
  });

  const bareInk = (dark: string) => (bare ? "#FFFFFF" : dark);
  let coreIdx = 0;

  return (
    <div
      className="hud cvx hud-anchor hud-anchor--center is-in"
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1,
        ...(low ? { top: CV_LOW_TOP, bottom: "auto", ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 0" } : {}),
      }}
    >
      <div style={{ width: W, height: H, transformOrigin: low ? "50% 0" : "50% 50%", transform: shiftY || fitZ < 1 ? `translateY(${(shiftY / s).toFixed(2)}px) scale(${fitZ.toFixed(4)})` : undefined }}>
        <div
          data-fx-role="group"
          style={{
            position: "relative", width: W, height: H, fontFamily: CV_FONT, transformOrigin: "30% 40%",
            opacity: cardOp,
            transform: `translate(${(-18 * (1 - cvOutCubic(cin))).toFixed(2)}px, ${(-24 * out).toFixed(2)}px) scale(${cs.toFixed(4)})`,
            filter: bare ? BARE_SHADOW : undefined,
          }}
        >
          {!bare && (
            <div
              style={{
                position: "absolute", inset: 0, borderRadius: 28,
                background: "linear-gradient(160deg, #FFFCF6 0%, #F7F0E4 100%)",
                boxShadow: "0 1px 0 rgba(255,255,255,.9) inset, 0 0 0 1px rgba(60,40,30,.06), 0 24px 60px -18px rgba(60,35,20,.35), 0 6px 16px -6px rgba(60,35,20,.18)",
              }}
            />
          )}
          {/* 连线 + 交付光点 */}
          <svg viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, width: W, height: H, overflow: "visible" }}>
            {placed.map((c, i) => {
              const L = links[i];
              const arrive = i * CV.GAP + CV.TRAVEL;
              const lp = cvOutCubic(cvSeg(t, arrive + 0.02, arrive + 0.3));
              const lineOp = (lp > 0 ? 0.85 - 0.5 * cvSeg(t, arrive + 0.4, arrive + 1.0) : 0) * (1 - outIn);
              let dp = -1;
              const first = cvSeg(t, arrive + 0.05, arrive + 0.35);
              if (first > 0 && first < 1) dp = first;
              else if (t > Q + 0.6) {
                const cyc = (t - Q - 0.6 + i * 0.55) % 2.2;
                if (cyc < 0.5) dp = cyc / 0.5;
              }
              const de = dp >= 0 ? dp * dp * (3 - 2 * dp) : 0;
              if (L.len < 6) return null;
              return (
                <g key={c.i}>
                  <line
                    x1={L.a.x.toFixed(2)} y1={L.a.y.toFixed(2)} x2={L.b.x.toFixed(2)} y2={L.b.y.toFixed(2)}
                    stroke={ACC} strokeWidth={2} strokeLinecap="round"
                    strokeDasharray={`${L.len.toFixed(2)} ${L.len.toFixed(2)}`}
                    strokeDashoffset={(L.len * (1 - lp)).toFixed(2)}
                    opacity={lineOp.toFixed(4)}
                  />
                  <circle
                    r={5} fill={ACC}
                    cx={cvLerp(L.a.x, L.b.x, de).toFixed(2)} cy={cvLerp(L.a.y, L.b.y, de).toFixed(2)}
                    opacity={dp >= 0 ? (Math.sin(Math.PI * dp) * (1 - outIn)).toFixed(4) : 0}
                  />
                </g>
              );
            })}
          </svg>
          {/* 词卡:沿弧线从卡外四角飞向核心周围 */}
          {placed.map((c) => {
            const i = c.i;
            const start = i * CV.GAP;
            const arrive = start + CV.TRAVEL;
            const quad = (c.y < coreY ? "t" : "b") + (c.x < coreX - 1 ? "l" : c.x > coreX + 1 ? "r" : i % 2 ? "r" : "l");
            const P = CV_PATHS[quad as keyof typeof CV_PATHS];
            const p = cvSeg(t, start, arrive);
            const e = cvOutQuint(p);
            let x = cvBez(c.x + P.from[0], c.x + P.c1[0], c.x, e);
            let y = cvBez(c.y + P.from[1], c.y + P.c1[1], c.y, e);
            const rot = P.rot * (1 - cvOutBack(p));
            const sc = cvLerp(0.72, 1, cvOutBack(p));
            if (t > arrive) {
              const k = cvSeg(t, arrive, arrive + 0.6);
              x += k * 2.2 * Math.sin((t - arrive) * 1.7 + i * 1.6);
              y += k * 3.0 * Math.sin((t - arrive) * 2.1 + i * 2.3);
            }
            x = cvLerp(x, coreX, 0.35 * outIn);
            y = cvLerp(y, coreY, 0.35 * outIn);
            const flash = cvPulse(t, arrive - 0.04, 0.5);
            return (
              <div
                key={i}
                data-fx-role="item"
                style={{
                  position: "absolute", left: 0, top: 0, width: c.cw, height: c.ch, boxSizing: "border-box",
                  padding: "0 22px 0 16px", display: "flex", alignItems: "center", gap: 10, borderRadius: 16,
                  background: "#FFFFFF",
                  border: `1.5px solid ${flash > 0.02 ? cvRgba(acc, Math.min(1, 0.25 + flash * 1.6)) : "rgba(40,30,28,.12)"}`,
                  boxShadow: "0 8px 20px -10px rgba(60,35,20,.35)", whiteSpace: "nowrap",
                  opacity: cvSeg(t, start, start + 0.3) * (1 - outIn),
                  transform: `translate(${(x - c.cw / 2).toFixed(2)}px, ${(y - c.ch / 2).toFixed(2)}px) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`,
                }}
              >
                <span data-small-text="num" style={{ fontSize: CV.numFs, fontWeight: 700, color: ACC, fontFamily: CV_MONO, letterSpacing: 0.5, flex: "none" }}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span style={{ fontSize: c.fit.fs, fontWeight: 600, color: INK, letterSpacing: CV.chipLs, lineHeight: 1.2 }}>
                  {c.fit.lines.map((l, li) => <div key={li}>{l}</div>)}
                </span>
              </div>
            );
          })}
          {/* 汇聚完成时的扩散环 */}
          <div
            style={{
              position: "absolute", left: 0, top: 0, width: rw, height: rh, borderRadius: rh / 2, boxSizing: "border-box",
              border: `2px solid ${ACC}`, pointerEvents: "none",
              transform: `translate(${(coreX - rw / 2).toFixed(2)}px, ${(coreY - rh / 2).toFixed(2)}px)`,
              opacity: rp > 0 && rp < 1 ? 0.7 * (1 - rp) : 0,
            }}
          />
          {/* 核心胶囊:弹出 + 每个词交付时被撞一下 + 持续呼吸 */}
          <div
            data-fx-role="label"
            style={{
              position: "absolute", left: 0, top: 0, width: coreW, height: coreH, boxSizing: "border-box",
              padding: "0 30px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
              borderRadius: 38, background: "#231D1B", boxShadow: "0 14px 30px -10px rgba(35,20,15,.55)", whiteSpace: "nowrap",
              opacity: cvClamp(coreIn * 1.4, 0, 1),
              transform: `translate(${(coreX - coreW / 2).toFixed(2)}px, ${(coreY - coreH / 2).toFixed(2)}px) scale(${coreS.toFixed(4)})`,
            }}
          >
            {coreFit.lines.map((l, li) => (
              <div key={li} style={{ fontSize: coreFit.fs, fontWeight: 800, color: "#FFF8F0", letterSpacing: CV.coreLs, lineHeight: 1.2 }}>
                {Array.from(l).map((ch, ci) => {
                  // 跳过换行时被 trim 掉的空格,保持字序对齐
                  while (coreIdx < coreKey.length && Array.from(coreText)[coreIdx] !== ch) coreIdx++;
                  const key = coreKey[coreIdx];
                  const keyStart = key && ci > 0 && !coreKey[coreIdx - 1]; // 照原作:点亮部分前留 6px
                  coreIdx++;
                  return key ? (
                    <span key={ci} style={{ color: accLight, fontWeight: 900, letterSpacing: 1, marginLeft: keyStart ? 6 : 0 }}>{ch}</span>
                  ) : (
                    <span key={ci} style={{ whiteSpace: "pre" }}>{ch}</span>
                  );
                })}
              </div>
            ))}
          </div>
          {/* 收尾金句 */}
          {(q1Fit || q2Rows.length > 0) && (
            <div style={{ position: "absolute", left: 0, top: quoteTop, width: W, textAlign: "center" }}>
              {q1Fit && (
                <div
                  style={{
                    fontSize: q1Fit.fs, lineHeight: `${q1LH}px`, fontWeight: 600, color: bareInk("#3A302C"), letterSpacing: 3,
                    opacity: cvOutCubic(cvSeg(t, Q, Q + 0.45)) * (1 - outIn),
                    transform: `translateY(${((1 - cvSpring(cvSeg(t, Q, Q + 0.45))) * -26 + out * -6).toFixed(2)}px)`,
                  }}
                >
                  {q1Fit.lines.map((l, li) => <div key={li}>{l}</div>)}
                </div>
              )}
              {(() => {
                let hi = 0;
                let si = 0;
                return q2Rows.map((row, ri) => (
                  <div
                    key={ri}
                    style={{
                      marginTop: ri === 0 ? (q1Fit ? C.q2Gap : 0) : C.q2RowGap, height: blockH,
                      display: "flex", justifyContent: "center", alignItems: "center", gap: 4,
                    }}
                  >
                    {row.map((it, k) => {
                      if (it.kind === "sep") {
                        const a = Q + 0.4 + si++ * 0.16;
                        return (
                          <span key={k} style={{ fontSize: Math.round(30 * (q2Fs / CV.q2Fs)), fontWeight: 800, color: bare ? "rgba(255,255,255,0.88)" : "#B0A398", padding: "0 2px", whiteSpace: "nowrap", opacity: cvSeg(t, a, a + 0.25) * (1 - outIn) }}>
                            {it.s}
                          </span>
                        );
                      }
                      const a = Q + 0.28 + hi++ * 0.16;
                      const p = cvSeg(t, a, a + 0.5);
                      const sw = cvOutCubic(cvSeg(t, a + 0.05, a + 0.4));
                      return (
                        <span
                          key={k}
                          data-fx-role="excerpt"
                          style={{
                            position: "relative", display: "inline-block", padding: "4px 14px", fontSize: q2Fs, fontWeight: 800,
                            letterSpacing: 3, whiteSpace: "nowrap", lineHeight: 1.4,
                            opacity: cvSeg(t, a, a + 0.18) * (1 - outIn),
                            transform: `translateY(${((1 - cvSpring(p)) * -34).toFixed(2)}px) scale(${(1 + 0.06 * cvPulse(t, a + 0.3, 0.35)).toFixed(4)})`,
                          }}
                        >
                          <span style={{ position: "absolute", inset: 0, borderRadius: 10, background: ACC, transformOrigin: "0 50%", transform: `scaleX(${sw.toFixed(4)})` }} />
                          <span style={{ position: "relative", color: sw > 0.55 ? "#FFFFFF" : bareInk(INK) }}>{it.s}</span>
                        </span>
                      );
                    })}
                  </div>
                ));
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板 / 新动效·无底板时换成 ConvergePlate(逐帧动画版);其余情况原卡原样 */
function Converge(props: EffectProps<ConvergeParams>) {
  return useEmph() === "plate" ? <ConvergePlate {...props} /> : <ConvergeClassic {...props} />;
}

export const convergeDef: EffectDef<ConvergeParams> = {
  id: "converge",
  vTier: "half",
  name: "Converge",
  description: "汇聚结尾 · 能力飞向中心 + 金句落定",
  tags: ["聚散飞行"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    core: "结论",
    nodes: "观点|案例|数据|铺垫|情绪|悬念",
    line: "整期内容,*汇成这一句*。",
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    { key: "core", label: "中心", type: "text" },
    { key: "nodes", label: "汇聚的词(用 | 分隔)", type: "text" },
    { key: "line", label: "收尾金句(*关键词* 高亮)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: Converge,
};

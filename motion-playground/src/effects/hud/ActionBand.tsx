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
  THEME_OPTIONS,
} from "./accent";

export interface ActionBandParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  /** 顶部 EN 等宽 kicker */
  kicker: string;
  /** 标题,\n 分行,*星号包住*的段变强调色 */
  title: string;
  /** 徽标前缀,自动编号成 "动作 1 / 动作 2 ..." */
  badge: string;
  /** 动作卡:"标题~正文" 用 | 分隔,正文里 *星号*=加粗 */
  cards: string;
  /** 分级色带:"文字 宽度 颜色" 用 | 分隔,宽度按总和归一化,颜色可用 var(--hud-*) 令牌 */
  band: string;
  bandCaption: string;
  /** 底注,*星号*=加粗 */
  foot: string;
  /** 5 拍点亮秒数(距卡片开始,| 分隔):标题|卡组|色带|色带说明|底注 */
  times: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
}

const BEAT_FALLBACK = [0.3, 1.2, 3.6, 5.0, 6.2];

function boldSegs(s: string) {
  return s.split("*").map((seg, i) => ({ seg, acc: i % 2 === 1 }));
}

/**
 * 动作卡组(校准动作):编号白卡横排逐张进场,
 * 下方红绿灯分级色带逐段铺开,底注收"看到颜色就动手"。
 */
function ActionBandClassic({ params, playToken }: EffectProps<ActionBandParams>) {
  const {
    position, kicker, title, badge, cards, band, bandCaption, foot,
    times, accent,
  } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as any, playToken);

  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const on = (i: number) => elapsed >= (Number.isFinite(ts[i]) ? ts[i] : BEAT_FALLBACK[i]);

  const lines = title.split("\n").map((ln) =>
    ln.split("*").map((seg, i) => ({ seg, acc: i % 2 === 1 })),
  );

  const cardList = cards
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [head, ...rest] = s.split("~");
      return { head: head.trim(), body: boldSegs(rest.join("~").trim()) };
    });

  const bandSegs = band
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const tokens = s.split(/\s+/);
      let color = "#888";
      let w = 1;
      const last = tokens[tokens.length - 1];
      if (tokens.length >= 2 && (last.startsWith("#") || last.startsWith("var("))) {
        color = tokens.pop() as string;
      }
      if (tokens.length >= 2 && Number.isFinite(parseFloat(tokens[tokens.length - 1]))) {
        w = parseFloat(tokens.pop() as string);
      }
      return { label: tokens.join(" "), w, color };
    });
  const totalW = bandSegs.reduce((a, b) => a + b.w, 0) || 1;

  const footSegs = boldSegs(foot);

  return (
    <div
      className={`hud acb hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
      }}
    >
      <div className="acb-board">
        {kicker && (
          <div className="acb-kicker">
            <i />
            <span data-small-text="kicker">{kicker}</span>
          </div>
        )}
        <div data-fx-role="label" className={`acb-title ${on(0) ? "is-on" : ""}`}>
          {lines.map((lsegs, li) => (
            <div data-fx-role="label" className="acb-title-line" key={li} style={{ transitionDelay: `${li * 160}ms` }}>
              {lsegs.map((s, si) =>
                s.acc ? <em key={si}>{s.seg}</em> : <span key={si}>{s.seg}</span>,
              )}
            </div>
          ))}
        </div>

        <div className={`acb-cards ${on(1) ? "is-on" : ""}`}>
          {cardList.map((c, i) => (
            <div data-fx-role="group" className="acb-card" key={i} style={{ transitionDelay: `${i * 180}ms` }}>
              <span className="acb-badge">
                {badge} <b>{i + 1}</b>
              </span>
              <div data-fx-role="warning" className="acb-head">{c.head}</div>
              <div data-fx-role="warning" className="acb-body">
                {c.body.map((s, si) =>
                  s.acc ? <strong key={si}>{s.seg}</strong> : <span key={si}>{s.seg}</span>,
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="acb-bandcard">
          <div className={`acb-band ${on(2) ? "is-on" : ""}`}>
            {bandSegs.map((seg, i) => (
              <div
                className="acb-seg"
                key={i}
                style={{
                  width: `${(seg.w / totalW) * 100}%`,
                  background: seg.color,
                  transitionDelay: `${i * 200}ms`,
                }}
              >
                <span style={{ transitionDelay: `${i * 200 + 280}ms` }}>{seg.label}</span>
              </div>
            ))}
          </div>
          <div data-fx-role="label" className={`acb-bandcaption ${on(3) ? "is-on" : ""}`} data-small-text="bandCaption">{bandCaption}</div>
        </div>

        <div data-fx-role="label" className={`acb-foot ${on(4) ? "is-on" : ""}`}>
          {footSegs.map((s, si) =>
            s.acc ? <strong key={si}>{s.seg}</strong> : <span key={si}>{s.seg}</span>,
          )}
        </div>
      </div>
    </div>
  );
}

/* ── 垫底板版「校准动作板」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   全部画面是 t 的纯函数;只用行内样式,不依赖 hud.css */
const AP_W = 640; // 底板宽(参考作品)
const AP_INK = "#F4F1EA";
const AP_MUTED = "rgba(244,241,234,0.78)";
const AP_MONO = '"SF Mono", Menlo, Consolas, monospace';
const AP_NUM = '"SF Pro Display", "Helvetica Neue", "PingFang SC", sans-serif';
const AP_GAP = 6; // 色带段间距

const apClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const apP = (t: number, a: number, d: number) => apClamp((t - a) / d, 0, 1);
const apLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const apOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const apOutQuint = (x: number) => 1 - Math.pow(1 - x, 5);
const apInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** 阻尼弹簧 0→1(编号弹入的回弹) */
const apSpring = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-6 * x) * Math.cos(9 * x));

/* ── 量字宽(只用来断行/缩字号,不求精确) ── */
const apGlyph = (ch: string) => (/[⺀-￿]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : 0.56);
const apTextW = (s: string, fs: number, ls = 0) => Array.from(s).reduce((w, ch) => w + (apGlyph(ch) + ls) * fs, 0);
/** 行首不放的标点 */
const AP_NO_HEAD = /^[，。、：:；;）)！？!?》」』,.%]/;

/** 一分为二:有空格挑离中点最近的空格,没有按宽度对半;不让标点落到行首 */
function apSplit2(s: string): [string, string] {
  const cs = Array.from(s);
  const total = cs.reduce((w, ch) => w + apGlyph(ch), 0);
  let acc = 0;
  let cut = 1;
  let bestSpace = -1;
  let bestD = Infinity;
  cs.forEach((ch, i) => {
    if (acc < total / 2) cut = i + 1;
    if (ch === " " && i > 0 && i < cs.length - 1 && Math.abs(acc - total / 2) < bestD) {
      bestD = Math.abs(acc - total / 2);
      bestSpace = i;
    }
    acc += apGlyph(ch);
  });
  if (bestSpace > 0) return [cs.slice(0, bestSpace).join(""), cs.slice(bestSpace + 1).join("")];
  cut = Math.max(1, Math.min(cs.length - 1, cut));
  // 不拆英文单词/数字
  while (cut > 1 && /[A-Za-z0-9]/.test(cs[cut - 1]) && /[A-Za-z0-9]/.test(cs[cut])) cut--;
  while (cut < cs.length - 1 && AP_NO_HEAD.test(cs[cut])) cut++;
  return [cs.slice(0, cut).join(""), cs.slice(cut).join("")];
}
function apGreedy(s: string, fs: number, ls: number, maxW: number): string[] {
  const lines: string[] = [];
  let cur = "";
  Array.from(s).forEach((ch) => {
    if (cur && apTextW(cur + ch, fs, ls) > maxW && !AP_NO_HEAD.test(ch)) {
      lines.push(cur);
      cur = ch === " " ? "" : ch;
    } else cur += ch;
  });
  if (cur) lines.push(cur);
  return lines;
}
/** 单行原字号 → 单行微缩 → 两行(往下缩) → 下限字号多行兜底 */
function apFit(s: string, maxW: number, base: number, oneLineMin: number, min: number, ls = 0) {
  for (let fs = base; fs >= oneLineMin; fs--) if (apTextW(s, fs, ls) <= maxW) return { fs, lines: [s] };
  if (Array.from(s).length >= 2) {
    const two = apSplit2(s);
    for (let fs = base; fs >= min; fs--) if (Math.max(apTextW(two[0], fs, ls), apTextW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  }
  return { fs: min, lines: apGreedy(s, min, ls, maxW) };
}

/** 卡片最大宽度(安全区):横版不越过人脸线;竖版不出画、左右各留 48。
 *  横版人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:拉大小就真的变大,手动拖开卡宽锁住;
 *  不出画(离边 48)按真实 scale / offsetX 算 */
function apMaxWidth(position: string, vertical: boolean, ox: number, s: number) {
  const stageW = vertical ? 1080 : 1920;
  if (position === "left") {
    const frame = (stageW - 48 - 120 - ox) / s; // 左锚 left:120,左边缩放
    return vertical ? frame : Math.min(700 - 120, frame);
  }
  if (position === "right") {
    const frame = (stageW - 120 + ox - 48) / s; // 右锚 right:120,从右边缩放(右缘固定)
    return vertical ? frame : Math.min(stageW - 120 - 1220, frame);
  }
  return (stageW - 96 - 2 * Math.abs(ox)) / s; // 居中:不出画
}

/* ── 动作卡正文:拆成「短句」,按短句断行(参考作品就是在「。」「·」处换行) ── */
type ApSeg = { s: string; acc: number; strong?: boolean }; // acc = 强调段编号(-1 = 普通)
type ApRun = { s: string; kind: "txt" | "acc" | "pill" | "dim" | "strong" | "band" | "dots"; color?: string; colors?: string[]; acc?: number; whole?: boolean };
type ApEmph =
  | { kind: "arrow"; head: string; a: number; aStr: string; bStr: string; tail: string; b: number }
  | { kind: "prev"; from: number; bStr: string; unit: string; b: number }
  | { kind: "plain" };

const AP_NUM_RE = "[-+−]?\\d+(?:\\.\\d+)?";
const apNum = (s: string) => parseFloat(s.replace("−", "-"));
const apDec = (s: string) => (s.includes(".") ? s.split(".")[1].length : 0);
/** 数到一半的数字:≥10 取整,<10 按原数的小数位(参考作品 fmtWan 的写法) */
function apFmt(v: number, d: number) {
  if (Math.abs(v) >= 10) return String(Math.round(v));
  const k = Math.pow(10, Math.max(1, d));
  return String(Math.round(v * k) / k);
}

/** 强调段的动法:「A → B」边数边缩小进度条;前文有「X →」就从 X 数到 B;其余只划下划线弹一下 */
function apEmphKind(text: string, before: string): ApEmph {
  const m = new RegExp(`^(.*?)(${AP_NUM_RE})(\\S*?)\\s*(?:→|->|=>)\\s*(${AP_NUM_RE})(.*)$`).exec(text);
  if (m) return { kind: "arrow", head: m[1] + m[2] + m[3], a: apNum(m[2]), aStr: m[2], bStr: m[4], tail: m[5], b: apNum(m[4]) };
  const n = new RegExp(`^(${AP_NUM_RE})(.*)$`).exec(text);
  const pv = new RegExp(`(${AP_NUM_RE})\\S*\\s*(?:→|->|=>)\\s*$`).exec(before);
  if (n && pv) return { kind: "prev", from: apNum(pv[1]), bStr: n[1], unit: n[2], b: apNum(n[1]) };
  return { kind: "plain" };
}

const AP_SEP = /(\s*[。；;]\s*|\s+[·・]\s+)/;

function apRunW(r: ApRun, fs: number) {
  if (r.kind === "pill") return apTextW(r.s, 20) * 1.05 + 18;
  if (r.kind === "dots") return (r.colors?.length ?? 0) * 18 + 6;
  return apTextW(r.s, fs);
}

/** 普通段再拆:小写英文命令 → 等宽小药丸;色带档名(绿/黄/红)→ 该档颜色;「=」变淡 */
function apRuns(seg: ApSeg, bandNames: { name: string; color: string }[], accText: string[]): ApRun[] {
  if (seg.acc >= 0) return [{ s: seg.s, kind: "acc", acc: seg.acc, whole: seg.s === accText[seg.acc] }];
  const base: ApRun["kind"] = seg.strong ? "strong" : "txt";
  const names = bandNames.filter((b) => b.name && Array.from(b.name).length <= 2);
  const nameAlt = names.map((b) => b.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  // 各档名连写(如「绿黄红」):前面补一排对应颜色的小圆点(参考作品「● ● ● 绿黄红分级」)
  const seqAll = names.length > 1 ? names.map((b) => b.name).join("") : "";
  const seqEsc = seqAll.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(${seqEsc ? seqEsc + "|" : ""}\\b[a-z][a-z0-9_\\-]*\\b|=${nameAlt ? "|" + nameAlt : ""})`, "g");
  const out: ApRun[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(seg.s))) {
    if (m.index > last) out.push({ s: seg.s.slice(last, m.index), kind: base });
    const tok = m[0];
    if (seqAll && tok === seqAll) {
      out.push({ s: "", kind: "dots", colors: names.map((b) => b.color) });
      out.push({ s: tok, kind: base });
    } else if (tok === "=") out.push({ s: tok, kind: "dim" });
    else if (/^[a-z]/.test(tok)) out.push({ s: tok, kind: "pill" });
    else out.push({ s: tok, kind: "band", color: names.find((b) => b.name === tok)?.color });
    last = m.index + tok.length;
  }
  if (last < seg.s.length) out.push({ s: seg.s.slice(last), kind: base });
  return out;
}

/** 正文排版:先按短句分行(行数最少、最长行最短),两行放不下再从 23px 缩到 20px;单句太长按字折 */
function apLayoutBody(body: string, colW: number, bandNames: { name: string; color: string }[]) {
  // 1) 拆强调段
  const atoms = body.split("*").map((s, i) => ({ s, acc: i % 2 === 1 }));
  const accText: string[] = [];
  const accBefore: string[] = [];
  let plainSoFar = "";
  const flat: ApSeg[] = [];
  atoms.forEach((a) => {
    if (!a.s) return;
    if (a.acc) {
      accText.push(a.s);
      accBefore.push(plainSoFar);
      flat.push({ s: a.s, acc: accText.length - 1 });
    } else flat.push({ s: a.s, acc: -1 });
    plainSoFar += a.s;
  });
  // 2) 在强调段以外的分隔符处拆短句;「=」之后的半句加粗
  type Phrase = { segs: ApSeg[]; sep: string };
  const phrases: Phrase[] = [{ segs: [], sep: "" }];
  flat.forEach((sg) => {
    if (sg.acc >= 0) {
      phrases[phrases.length - 1].segs.push(sg);
      return;
    }
    sg.s.split(AP_SEP).forEach((piece, k) => {
      if (k % 2 === 1) {
        phrases[phrases.length - 1].sep = /[·・]/.test(piece) ? " · " : piece.trim();
        phrases.push({ segs: [], sep: "" });
      } else if (piece) phrases[phrases.length - 1].segs.push({ s: piece, acc: -1 });
    });
  });
  phrases.forEach((ph) => {
    let after = false;
    const segs: ApSeg[] = [];
    ph.segs.forEach((sg) => {
      if (sg.acc >= 0) return void segs.push(sg);
      if (after) return void segs.push({ ...sg, strong: true });
      const i = sg.s.indexOf("=");
      if (i < 0) return void segs.push(sg);
      segs.push({ s: sg.s.slice(0, i + 1), acc: -1 });
      if (i + 1 < sg.s.length) segs.push({ s: sg.s.slice(i + 1), acc: -1, strong: true });
      after = true;
    });
    ph.segs = segs;
  });
  const phs = phrases.filter((p) => p.segs.some((s) => s.s.trim()));
  if (!phs.length) return { fs: 23, lines: [] as ApRun[][], accText, accBefore };

  const toRuns = (segs: ApSeg[]) => segs.flatMap((sg) => apRuns(sg, bandNames, accText));
  const runsW = (rs: ApRun[], fs: number) => rs.reduce((w, r) => w + apRunW(r, fs), 0);

  const attempt = (fs: number) => {
    // 3) 单句比栏宽还长:按字(英文按词)贪心折成几块
    type Piece = { runs: ApRun[]; w: number; sep: string };
    const pieces: Piece[] = [];
    phs.forEach((ph) => {
      const runs = toRuns(ph.segs);
      const w = runsW(runs, fs);
      if (w <= colW) return void pieces.push({ runs, w, sep: ph.sep });
      // 拆成最小单位
      const units: ApRun[] = [];
      runs.forEach((r) => {
        if (r.kind === "pill" || r.kind === "dots") return void units.push(r);
        (r.s.match(/[A-Za-z0-9.%+\-−]+|./gu) ?? []).forEach((u) => units.push({ ...r, s: u, whole: false }));
      });
      let cur: ApRun[] = [];
      let cw = 0;
      units.forEach((u) => {
        const uw = apRunW(u, fs);
        if (cur.length && cw + uw > colW && !AP_NO_HEAD.test(u.s)) {
          pieces.push({ runs: cur, w: cw, sep: "" });
          cur = [];
          cw = 0;
          if (u.s === " ") return;
        }
        cur.push(u);
        cw += uw;
      });
      if (cur.length) pieces.push({ runs: cur, w: cw, sep: ph.sep });
    });
    // 4) 在块之间断行:行数最少,其次最长行最短(块数少,直接枚举)
    const n = pieces.length;
    const sepW = (i: number) => apTextW(pieces[i].sep, fs);
    let best: number[] | null = null;
    let bestKey = [Infinity, Infinity, Infinity, Infinity];
    const lim = Math.min(n - 1, 12);
    for (let mask = 0; mask < 1 << lim; mask++) {
      const breaks: number[] = [];
      for (let i = 0; i < n - 1; i++) if (i >= lim || mask & (1 << i)) breaks.push(i);
      let w = 0;
      let maxW = 0;
      let ok = true;
      for (let i = 0; i < n; i++) {
        w += pieces[i].w;
        if (breaks.includes(i) || i === n - 1) {
          if (w > colW + 0.5) ok = false;
          maxW = Math.max(maxW, w);
          w = 0;
        } else w += sepW(i);
      }
      if (!ok) continue;
      // 先求不超两行;两行以内优先在句号处断(参考作品「新话题 = 新窗口 / 别让…」),再求行少、最长行短
      const lines = breaks.length + 1;
      const keptStops = pieces.filter((pc, i) => i < n - 1 && /[。；;]/.test(pc.sep) && !breaks.includes(i)).length;
      const key = [lines > 2 ? lines : 0, keptStops, lines, maxW];
      const better = key.findIndex((v, q) => v !== bestKey[q]);
      if (better >= 0 && key[better] < bestKey[better]) {
        bestKey = key;
        best = breaks;
      }
    }
    if (!best) best = pieces.map((_, i) => i).slice(0, -1);
    const lines: ApRun[][] = [[]];
    pieces.forEach((pc, i) => {
      lines[lines.length - 1].push(...pc.runs);
      if (i === n - 1) return;
      if (best!.includes(i)) lines.push([]);
      else if (pc.sep) lines[lines.length - 1].push({ s: pc.sep === " · " ? " · " : pc.sep, kind: "txt" });
    });
    return lines;
  };
  for (let fs = 23; fs >= 20; fs--) {
    const lines = attempt(fs);
    if (lines.length <= 2 || fs === 20) return { fs, lines, accText, accBefore };
  }
  return { fs: 20, lines: attempt(20), accText, accBefore };
}

/** 断好的行在原文里从第几个字开始(断行处吞掉的空格/换行跳过),用来把强调色/加粗映射回每一行 */
function apLineStarts(plain: string[], lines: string[]) {
  let cur = 0;
  return lines.map((l) => {
    const first = Array.from(l)[0];
    while (cur < plain.length && (plain[cur] === "\n" || (plain[cur] === " " && first !== " "))) cur++;
    const at = cur;
    cur += Array.from(l).length;
    return at;
  });
}

type ApCard = {
  head: { fs: number; lines: string[] };
  body: ReturnType<typeof apLayoutBody>;
  emph: ApEmph[];
  mini: number; // 有「A → B」时进度条要缩到的比例;-1 = 不放
  miniFrom: number;
  descTop: number;
  descStep: number;
  miniTop: number;
  h: number;
};

function ActionBandPlate({ params, playToken }: EffectProps<ActionBandParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板和扫光,动作卡浅底/色带/编号保留,灰字调亮
  const { position: posIn, kicker, title, badge, cards, band, bandCaption, foot, times, accent } = params;
  const tRaw = useCardElapsed(params as any, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  // 横版居中会压脸:新动效自动落到左侧安全区,排法同 position=left(拖动照常叠加);竖版不变
  const position = !vertical && posIn === "center" ? "left" : posIn;
  const end = (params as { __end?: number }).__end;
  const dur = typeof end === "number" ? Math.max(0, end - ((params as { __start?: number }).__start ?? 0)) : Infinity;
  const t = Math.min(tRaw, dur);
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.blue;

  // ── 时刻:5 拍 = 眉题|卡组|色带|色带说明|底注 ──
  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const beat = (i: number) => (Number.isFinite(ts[i]) ? ts[i] : BEAT_FALLBACK[i]);
  const T = { eyebrow: beat(0), title: beat(0) + 0.15, cards: beat(1), band: beat(2), cap: beat(3), foot: beat(4), exit: dur - 0.5 / spd };
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => apP(t, a + o / spd, d / spd);

  // ── 宽度:参考作品 640;安全区放不下就收窄,不窄于 520 ──
  const extra = params as { scale?: number; __scale?: number };
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const W = Math.round(apClamp(apMaxWidth(position, vertical, params.offsetX ?? 0, cardScale), 520, AP_W));
  const innerW = W - 88; // 标题线 / 色带宽(参考作品 552)
  const CW = W - 48; // 动作卡宽
  const colX = 112;
  const colW = CW - colX - 20;

  // ── 色带 ──
  const bandSegs = band
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const tokens = s.split(/\s+/);
      let color = "#888";
      let w = 1;
      const last = tokens[tokens.length - 1];
      if (tokens.length >= 2 && (last.startsWith("#") || last.startsWith("var("))) color = tokens.pop() as string;
      if (tokens.length >= 2 && Number.isFinite(parseFloat(tokens[tokens.length - 1]))) w = parseFloat(tokens.pop() as string);
      const label = tokens.join(" ");
      const k = label.search(/\s*[·・]\s*/);
      const name = k > 0 ? label.slice(0, k).trim() : "";
      const text = k > 0 ? label.slice(k).replace(/^\s*[·・]\s*/, "") : label;
      return { name, text, w, color };
    });
  const totalW = bandSegs.reduce((a, b) => a + b.w, 0) || 1;
  let cum = 0;
  const segGeo = bandSegs.map((sg, i) => {
    const n = bandSegs.length;
    const x = (cum / totalW) * innerW + (i > 0 ? AP_GAP / 2 : 0);
    const w = (sg.w / totalW) * innerW - (i > 0 ? AP_GAP / 2 : 0) - (i < n - 1 ? AP_GAP / 2 : 0);
    cum += sg.w;
    // 标签可用宽:到下一段起点(最后一段到色带尽头);放不下先换两行再缩
    const room = i < n - 1 ? w + AP_GAP - 4 : innerW - x;
    const fit = apFit(sg.text, room, 22, 21, 18);
    return { x, w, fit, lh: 30 };
  });
  const bandNames = bandSegs.map((b) => ({ name: b.name, color: b.color }));

  // ── 标题:先换行再缩,不小于 44 ──
  const titleChars: { c: string; acc: boolean }[] = [];
  title.split("*").forEach((s, i) => Array.from(s).forEach((c) => titleChars.push({ c, acc: i % 2 === 1 })));
  const titlePlain = titleChars.map((c) => c.c).join("");
  let titleFs = 52;
  let titleLines: string[];
  if (titlePlain.includes("\n")) {
    titleLines = titlePlain.split("\n");
    while (titleFs > 44 && titleLines.some((l) => apTextW(l, titleFs, 0.04) > innerW + 4)) titleFs--;
  } else {
    const f = apFit(titlePlain, innerW + 4, 52, 48, 44, 0.04);
    titleFs = f.fs;
    titleLines = f.lines;
  }
  const titleLH = Math.round(titleFs * 1.2);
  const tExtra = Math.max(0, titleLines.length - 1) * titleLH;
  const titleStarts = apLineStarts(titleChars.map((c) => c.c), titleLines);

  // ── 眉题:放不下先收字距再缩字号 ──
  let ebFs = 17;
  let ebLs = 0.28;
  const ebW = () => apTextW(kicker, ebFs, ebLs) + 20;
  while (ebLs > 0.08 && ebW() > innerW) ebLs -= 0.02;
  while (ebFs > 14 && ebW() > innerW) ebFs--;

  // ── 动作卡 ──
  const cardList = cards
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [head, ...rest] = s.split("~");
      return { head: head.trim(), body: rest.join("~").trim() };
    });
  const nCards = cardList.length;
  const compact = cardList.length > 3; // 卡多时不再垫到 150 高,按内容收紧
  const geo: ApCard[] = cardList.map((c) => {
    const head = apFit(c.head, colW, 34, 32, 30);
    const body = apLayoutBody(c.body, colW, bandNames);
    const emph = body.accText.map((s, i) => apEmphKind(s, body.accBefore[i]));
    const ar = emph.find((e) => e.kind === "arrow") as Extract<ApEmph, { kind: "arrow" }> | undefined;
    let mini = -1;
    let miniFrom = 1;
    if (ar && ar.a > 0 && ar.b >= 0) {
      if (ar.b <= ar.a) mini = ar.b / ar.a;
      else {
        mini = 1;
        miniFrom = ar.a / ar.b;
      }
    }
    const headB = 20 + head.lines.length * Math.round(head.fs * 1.2);
    const hasMini = mini >= 0;
    const descTop = headB + (hasMini ? 1 : 9);
    const descStep = hasMini ? 34 : 36;
    const nL = body.lines.length;
    const lastTop = descTop + Math.max(0, nL - 1) * descStep;
    const miniTop = (nL ? lastTop : descTop - descStep) + 40;
    const bottom = hasMini ? miniTop + 5 : nL ? lastTop + 32 : headB;
    return { head, body, emph, mini, miniFrom, descTop, descStep, miniTop, h: Math.max(compact ? 0 : 150, Math.round(bottom + (compact ? 16 : 12))) };
  });
  const span = T.band - T.cards;
  const step = nCards > 1 ? apClamp((span - 0.9) / (nCards - 1), 0.3, 1.7) : 0;
  const cardT = cardList.map((_, i) => T.cards + i * step);
  const cardTop: number[] = [];
  let cy = 150 + tExtra;
  geo.forEach((g) => {
    cardTop.push(cy);
    cy += g.h + 14;
  });
  const hasBand = bandSegs.length > 0;
  const bandTop = nCards ? cy + 12 : 150 + tExtra + 10;
  const labTop = bandTop + 34;
  const labH = segGeo.reduce((m, g, i) => Math.max(m, (bandSegs[i].name ? 30 : 0) + g.fit.lines.length * g.lh), 0);
  let yy = hasBand ? labTop + labH : nCards ? cy - 14 : 132 + tExtra;
  const cap = bandCaption.trim() ? apFit(bandCaption.trim(), innerW, 20, 19, 18) : null;
  const capTop = yy + 14;
  if (cap) yy = capTop + cap.lines.length * 28;
  const footChars: { c: string; b: boolean }[] = [];
  foot.trim().split("*").forEach((s, i) => Array.from(s).forEach((c) => footChars.push({ c, b: i % 2 === 1 })));
  const footPlain = footChars.map((c) => c.c).join("");
  const footFit = footPlain.trim() ? apFit(footPlain, innerW, 22, 21, 20) : null;
  const footStarts = footFit ? apLineStarts(footChars.map((c) => c.c), footFit.lines) : [];
  const footTop = yy + 16;
  if (footFit) yy = footTop + footFit.lines.length * 32;
  const fullH = Math.round(yy + 30);

  // ── 太高就整体缩(不低于 0.82),横版上下各留 40 ──
  // 竖版半让:卡挂在 y96,人像从 y700 起(hud.css --vhalf-top),尽量收在这段里;横版上下各留 40
  // 竖版人像线只按默认大小算(拉大小就真的变大);不出画按真实大小算,下限按屏幕上的字算(拉大后可多缩些)
  const kFace = vertical ? apClamp((700 - 96 - 20) / fullH, 0.82, 1) : 1;
  const kFrame = apClamp((vertical ? 1920 - 48 : 1000) / (fullH * cardScale), 0.82 / Math.max(1, cardScale), 1);
  const k = Math.min(kFace, kFrame);

  // ── 安全区兜底:收窄到下限还会压脸 / 出画时,把整块推回安全区(拖拽在安全区内照常生效) ──
  // 横版人脸线只按默认大小、默认位置算(拉大 / 拖开后不再被推回人脸线外),之后只防出画(真实大小和偏移)
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const Wv = W * k;
  const Hv = fullH * k;
  const stageW = vertical ? 1080 : 1920;
  let shiftX = 0;
  let shiftY = 0;
  if (position === "right" || position === "left") {
    const fx = vertical ? ox : 0;
    const sF = vertical ? cardScale : 1; // 竖版这段本来就是出画约束,用真实大小
    const visL = position === "right" ? stageW - 120 + fx - Wv * sF : 120 + fx; // 右锚从右边缩放
    const visR = visL + Wv * sF;
    const minL = vertical ? 48 : position === "right" ? 1220 : 48;
    const maxR = vertical ? stageW - 48 : position === "left" ? 700 : stageW - 40;
    if (visL < minL) shiftX = minL - visL;
    else if (visR > maxR) shiftX = Math.max(minL - visL, maxR - visR);
    if (!vertical) {
      // 出画底线:按真实大小和偏移,左右各留 48
      const l = (position === "right" ? stageW - 120 - Wv * cardScale : 120) + shiftX + ox;
      const rr = l + Wv * cardScale;
      if (l < 48) shiftX += 48 - l;
      else if (rr > stageW - 48) shiftX += Math.max(48 - l, stageW - 48 - rr);
    }
  }
  if (!vertical) {
    // 横版纵向居中挂:上下各留 40 不出画
    const top = 540 + oy - (Hv * cardScale) / 2;
    const bot = top + Hv * cardScale;
    if (top < 40) shiftY = 40 - top;
    else if (bot > 1040) shiftY = 1040 - bot;
  } else {
    // 竖版纵向:中心缩放,拉大会往上探出;按真实大小和偏移挪回画内(上下各留 24,同 TermCard)
    const vTop = ((params as { vTier?: string }).vTier ?? "still") === "half"; // 半让档从顶部挂(top 96),其余竖直居中
    const cy = vTop ? 96 + oy + Hv / 2 : 960 + oy;
    const half = (Hv * cardScale) / 2;
    if (cy - half < 24) shiftY = 24 - (cy - half);
    else if (cy + half > 1896) shiftY = 1896 - (cy + half);
  }

  // ── 退场:最后 0.5 秒向右淡出 ──
  const ex = Number.isFinite(dur) ? apInOut(P(T.exit, 0, 0.45)) : 0;
  const vis = t >= T.eyebrow - 0.001;

  // ── 底板跟着内容长高 ──
  const targets: { at: number; to: number }[] = geo.map((g, i) => ({ at: cardT[i], to: cardTop[i] + g.h + 22 }));
  if (hasBand) targets.push({ at: T.band, to: labTop + labH + 30 });
  if (cap) targets.push({ at: T.cap, to: capTop + cap.lines.length * 28 + 30 });
  if (footFit) targets.push({ at: T.foot, to: fullH });
  let h = 156 + tExtra;
  let prev = h;
  targets.forEach((g) => {
    h += (g.to - prev) * apOutQuint(P(g.at, -0.1, 0.6));
    prev = g.to;
  });
  const pin = apOutCubic(P(T.eyebrow, 0, 0.5));
  // 慢扫光:每 5 秒一次
  const sp = ((((t * spd - 1.2) % 5) + 5) % 5) / 1.6;
  const sheenX = sp <= 1 ? apLerp(-200, W + 40, apInOut(sp)) : -300;

  // ── 眉题 + 标题 ──
  const eb = apOutCubic(P(T.eyebrow, 0, 0.45));
  const ru = apOutCubic(P(T.title, 0.2, 0.7));

  // ── 当前讲到的卡:最后一张已出场的;色带出来后都退后 ──
  let activeIdx = -1;
  cardT.forEach((tc, i) => {
    if (t >= tc) activeIdx = i;
  });
  if (hasBand && t >= T.band) activeIdx = -1;

  // ── 色带 ──
  const tb = T.band;
  const mk = P(tb, 1.6, 2.4);
  const mx = apInOut(mk) * innerW;
  const settled = t >= tb + 1.4 / spd;
  const nSeg = bandSegs.length;

  return (
    <div
      className={`hud acbx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由下面照搬的向右淡出负责
      // 右锚点从右边缘放大(右缘固定往左长);换卡居中时交给 CSS 的中心缩放
      style={{ ["--hud-acc" as string]: acc, ...offsetVars(params), opacity: 1, ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}
    >
      {/* 外框按最终高度占位,底板从顶边往下长,锚点不会随生长上下漂 */}
      <div style={{ position: "relative", width: Wv, height: Hv, transform: shiftX || shiftY ? `translate(${(shiftX / cardScale).toFixed(2)}px, ${(shiftY / cardScale).toFixed(2)}px)` : undefined }}>
        <div
          data-fx-role="group"
          style={{
            position: "absolute", left: 0, top: 0, width: W, height: fullH, color: AP_INK,
            transformOrigin: "0 0", transform: `scale(${k})`,
          }}
        >
          <div
            style={{
              position: "absolute", inset: 0, opacity: vis ? 1 - ex : 0, filter: bare ? BARE_SHADOW : undefined,
              transformOrigin: "100% 50%", transform: `translateX(${(ex * 40).toFixed(2)}px) scale(${(1 - 0.03 * ex).toFixed(4)})`,
            }}
          >
            {/* 底板 */}
            <div
              style={{
                position: "absolute", left: 0, top: 0, width: W, height: h, borderRadius: 26, overflow: "hidden",
                background: bare ? undefined : "linear-gradient(160deg, rgba(24,26,31,0.86), rgba(12,13,16,0.82))",
                boxShadow: bare ? undefined : "0 24px 60px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.07)",
                opacity: pin, transform: `translateX(${((1 - pin) * 30).toFixed(2)}px)`,
              }}
            >
              <div
                style={{
                  position: "absolute", top: 0, left: sheenX, width: 180, height: "100%", transform: "skewX(-18deg)", display: bare ? "none" : undefined,
                  background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.05), rgba(255,255,255,0))",
                }}
              />
            </div>

            {/* 眉题:字距从宽收拢 */}
            {kicker && (
              <div
                data-small-text="kicker"
                style={{
                  position: "absolute", left: 44, top: 34, fontSize: ebFs, fontWeight: 600, color: acc, whiteSpace: "nowrap",
                  letterSpacing: `${apLerp(ebLs + 0.32, ebLs, eb).toFixed(4)}em`, opacity: eb,
                }}
              >
                <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: acc, marginRight: 12, verticalAlign: 2 }} />
                {kicker}
              </div>
            )}

            {/* 标题:每行从遮罩底下升上来 */}
            {titleLines.map((line, li) => {
              const ti = apOutQuint(P(T.title, li * 0.12, 0.6));
              const chars = titleChars.slice(titleStarts[li], titleStarts[li] + Array.from(line).length);
              return (
                <div key={li} style={{ position: "absolute", left: 0, top: 56 + li * titleLH, width: W, height: titleLH + 8, overflow: "hidden" }}>
                  <div
                    data-fx-role="label"
                    style={{
                      position: "absolute", left: 42, top: 2, fontSize: titleFs, fontWeight: 800, letterSpacing: "0.04em", whiteSpace: "nowrap",
                      lineHeight: `${titleLH}px`, opacity: ti, transform: `translateY(${((1 - ti) * (titleLH + 8)).toFixed(2)}px)`,
                    }}
                  >
                    {chars.map((c, ci) => (
                      <span key={ci} style={c.acc ? { color: acc } : undefined}>{c.c}</span>
                    ))}
                  </div>
                </div>
              );
            })}
            <div style={{ position: "absolute", left: 44, top: 132 + tExtra, height: 2, width: innerW * ru, background: "rgba(255,255,255,0.14)" }} />

            {/* 动作卡 */}
            {geo.map((g, ci) => {
              const tc = cardT[ci];
              const a = P(tc, 0, 0.7);
              const e = apOutQuint(a);
              const nr = apSpring(P(tc, 0.1, 1.0) * 1.2);
              const isAct = ci === activeIdx;
              const breath = isAct ? 0.75 + 0.25 * Math.sin((t - tc) * spd * 3.2) : 0.35;
              const ha = apOutCubic(P(tc, 0.1, 0.5));
              const num = String(ci + 1);
              const numFs = num.length > 1 ? 46 : 56;
              return (
                <div
                  key={ci}
                  data-fx-role="group"
                  style={{
                    position: "absolute", left: 24, top: cardTop[ci], width: CW, height: g.h, borderRadius: 18,
                    opacity: apClamp(a * 2.2, 0, 1), transform: `translateX(${((1 - e) * 56).toFixed(2)}px)`,
                  }}
                >
                  <div style={{ position: "absolute", inset: 0, borderRadius: 18, background: isAct ? "rgba(255,255,255,0.075)" : "rgba(255,255,255,0.04)" }} />
                  {/* 左侧竖线:画出来;讲到的这张在呼吸 */}
                  <div
                    style={{
                      position: "absolute", left: 0, top: 18, width: 4, borderRadius: 2, background: acc,
                      height: (g.h - 36) * apOutCubic(P(tc, 0.15, 0.6)), opacity: breath,
                    }}
                  />
                  {badge && (
                    <div style={{ position: "absolute", left: 26, top: 24, maxWidth: 80, fontSize: 15, letterSpacing: "0.18em", color: bare ? "rgba(244,241,234,0.88)" : "rgba(244,241,234,0.55)", whiteSpace: "nowrap", overflow: "hidden" }}>
                      {badge}
                    </div>
                  )}
                  {/* 编号从下往上弹入(带回弹) */}
                  <div style={{ position: "absolute", left: 24, top: 44, height: 60, width: 72, overflow: "hidden" }}>
                    <span
                      style={{
                        position: "absolute", left: 0, top: 0, fontSize: numFs, lineHeight: "60px", fontWeight: 800, color: acc, fontFamily: AP_NUM,
                        transform: `translateY(${((1 - nr) * 60).toFixed(2)}px)`,
                      }}
                    >
                      {num}
                    </span>
                  </div>
                  <div
                    data-fx-role="warning"
                    style={{
                      position: "absolute", left: colX, top: 20, fontSize: g.head.fs, fontWeight: 700, whiteSpace: "nowrap",
                      lineHeight: `${Math.round(g.head.fs * 1.2)}px`, opacity: ha, transform: `translateX(${((1 - ha) * 20).toFixed(2)}px)`,
                    }}
                  >
                    {g.head.lines.map((l, li) => (
                      <div key={li}>{l}</div>
                    ))}
                  </div>
                  {g.body.lines.map((line, j) => {
                    const da = apOutCubic(P(tc, 0.3 + j * 0.18, 0.5));
                    return (
                      <div
                        key={j}
                        data-fx-role="warning"
                        style={{
                          position: "absolute", left: colX, top: g.descTop + j * g.descStep, fontSize: g.body.fs, color: bare ? "rgba(244,241,234,0.92)" : AP_MUTED,
                          whiteSpace: "nowrap", lineHeight: "32px", opacity: da, transform: `translateY(${((1 - da) * 10).toFixed(2)}px)`,
                        }}
                      >
                        {line.map((r, ri) => {
                          if (r.kind === "pill")
                            return (
                              <span key={ri} style={{ display: "inline-block", padding: "0 9px", borderRadius: 7, background: "rgba(255,255,255,0.1)", fontFamily: AP_MONO, fontSize: 20, color: AP_INK, lineHeight: "30px" }}>
                                {r.s}
                              </span>
                            );
                          if (r.kind === "dots")
                            return (
                              <span key={ri} style={{ marginRight: 6 }}>
                                {(r.colors ?? []).map((c, di) => (
                                  <span key={di} style={{ display: "inline-block", width: 12, height: 12, borderRadius: "50%", margin: "0 3px", verticalAlign: 1, background: c }} />
                                ))}
                              </span>
                            );
                          if (r.kind === "dim") return <span key={ri} style={{ color: bare ? "rgba(244,241,234,0.85)" : "rgba(244,241,234,0.45)" }}>{r.s}</span>;
                          if (r.kind === "strong") return <b key={ri} style={{ color: AP_INK }}>{r.s}</b>;
                          if (r.kind === "band") return <span key={ri} style={{ color: r.color }}>{r.s}</span>;
                          if (r.kind === "txt") return <span key={ri}>{r.s}</span>;
                          // 强调:会动的数字 + 下划线 + 弹一下
                          const em: ApEmph = r.whole ? g.emph[r.acc ?? 0] ?? { kind: "plain" } : { kind: "plain" };
                          let text = r.s;
                          let ulOff = 0.6;
                          let popS = 1;
                          if (em.kind === "prev") {
                            const cnt = apInOut(P(tc, 0.6, 0.8));
                            text = cnt >= 1 ? r.s : apFmt(apLerp(em.from, em.b, cnt), apDec(em.bStr)) + em.unit;
                            ulOff = 1.4;
                          } else if (em.kind === "arrow") {
                            const shr = apInOut(P(tc, 0.8, 1.0));
                            text = shr >= 1 ? r.s : `${em.head} → ${apFmt(apLerp(em.a, em.b, shr), Math.max(apDec(em.aStr), apDec(em.bStr)))}${em.tail}`;
                            ulOff = 1.8;
                          }
                          const pop = P(tc, ulOff, 0.5);
                          if (pop > 0 && pop < 1)
                            popS = em.kind === "arrow" ? 1 + 0.12 * Math.sin(Math.PI * pop) : 1 + 0.18 * Math.sin(Math.PI * pop) * (1 - pop * 0.3);
                          return (
                            <span key={ri} style={{ position: "relative", display: "inline-block", color: acc, fontWeight: 800, transformOrigin: "0% 70%", transform: `scale(${popS.toFixed(4)})` }}>
                              {text}
                              <span style={{ position: "absolute", left: 0, bottom: -3, height: 3, borderRadius: 2, background: acc, width: `${(100 * apOutCubic(P(tc, ulOff, 0.45))).toFixed(2)}%` }} />
                            </span>
                          );
                        })}
                      </div>
                    );
                  })}
                  {/* 「A → B」下方小进度条:边数边缩到 B/A */}
                  {g.mini >= 0 && (
                    <div
                      style={{
                        position: "absolute", left: colX, top: g.miniTop, width: colW - 20, height: 5, borderRadius: 4, overflow: "hidden",
                        background: "rgba(255,255,255,0.08)", opacity: apOutCubic(P(tc, 0.4, 0.3)),
                      }}
                    >
                      <div
                        style={{
                          position: "absolute", left: 0, top: 0, height: 5, borderRadius: 4, background: acc,
                          width: (colW - 20) * apLerp(g.miniFrom, g.mini, apInOut(P(tc, 0.8, 1.0))) * apOutCubic(P(tc, 0.4, 0.4)),
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}

            {/* 三档条:依次长出,白指针扫过,最后一档持续脉动 */}
            {hasBand && (
              <>
                {bandSegs.map((sg, s) => {
                  const gg = segGeo[s];
                  const g = apOutQuint(P(tb, 0.15 + s * 0.32, 0.6));
                  const isLast = s === nSeg - 1 && nSeg > 1;
                  const wave = Math.sin((t - tb) * spd * 4.0);
                  return (
                    <div
                      key={s}
                      style={{
                        position: "absolute", left: 44 + gg.x, top: bandTop, width: gg.w * g, height: 20, borderRadius: 6, overflow: "hidden",
                        opacity: g > 0 ? 1 : 0,
                        boxShadow: isLast && settled ? `0 0 ${(10 + 8 * wave).toFixed(2)}px color-mix(in srgb, ${sg.color} 55%, transparent)` : "none",
                      }}
                    >
                      <i style={{ position: "absolute", inset: 0, borderRadius: 6, background: sg.color, opacity: isLast && settled ? 0.82 + 0.18 * wave : 1 }} />
                    </div>
                  );
                })}
                <div
                  style={{
                    position: "absolute", left: 44 + mx - 2, top: bandTop - 14, width: 4, height: 48, borderRadius: 2, background: "#fff",
                    boxShadow: "0 0 14px rgba(255,255,255,0.8)", opacity: mk > 0 && mk < 1 ? Math.min(1, mk * 8, (1 - mk) * 8) : 0,
                  }}
                />
                {bandSegs.map((sg, s) => {
                  const gg = segGeo[s];
                  const la = apOutCubic(P(tb, 0.45 + s * 0.32, 0.5));
                  const inZone = mk > 0 && mk < 1 && mx >= gg.x && mx <= gg.x + gg.w + AP_GAP;
                  return (
                    <div
                      key={s}
                      data-fx-role="label"
                      style={{
                        position: "absolute", left: 44 + gg.x, top: labTop, fontSize: gg.fit.fs, fontWeight: 600, whiteSpace: "nowrap", lineHeight: "30px",
                        color: sg.color, opacity: la, transform: `translateY(${((1 - la) * 12).toFixed(2)}px)`, textShadow: inZone ? "0 0 16px currentColor" : "none",
                      }}
                    >
                      {sg.name && (
                        <b style={{ display: "block", fontSize: 16, letterSpacing: "0.16em", opacity: 0.85, fontWeight: 800 }}>
                          <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: "currentColor", marginRight: 8, verticalAlign: 2 }} />
                          {sg.name}
                        </b>
                      )}
                      {gg.fit.lines.map((l, li) => (
                        <div key={li}>{l}</div>
                      ))}
                    </div>
                  );
                })}
              </>
            )}

            {/* 色带说明 / 底注(参考作品没有;照正文的淡入上浮补上) */}
            {cap &&
              (() => {
                const ca = apOutCubic(P(T.cap, 0, 0.5));
                return (
                  <div
                    data-fx-role="label"
                    data-small-text="bandCaption"
                    style={{
                      position: "absolute", left: 44, top: capTop, fontSize: cap.fs, lineHeight: "28px", color: bare ? "rgba(244,241,234,0.88)" : "rgba(244,241,234,0.6)", whiteSpace: "nowrap",
                      opacity: ca, transform: `translateY(${((1 - ca) * 10).toFixed(2)}px)`,
                    }}
                  >
                    {cap.lines.map((l, li) => (
                      <div key={li}>{l}</div>
                    ))}
                  </div>
                );
              })()}
            {footFit &&
              (() => {
                const fa = apOutCubic(P(T.foot, 0, 0.5));
                return (
                  <div
                    data-fx-role="label"
                    style={{
                      position: "absolute", left: 44, top: footTop, fontSize: footFit.fs, lineHeight: "32px", color: bare ? "rgba(244,241,234,0.92)" : AP_MUTED, whiteSpace: "nowrap",
                      opacity: fa, transform: `translateY(${((1 - fa) * 10).toFixed(2)}px)`,
                    }}
                  >
                    {footFit.lines.map((l, li) => {
                      const chars = footChars.slice(footStarts[li], footStarts[li] + Array.from(l).length);
                      return (
                        <div key={li}>
                          {chars.map((c, i) => (c.b ? <b key={i} style={{ color: AP_INK, fontWeight: 800 }}>{c.c}</b> : <span key={i}>{c.c}</span>))}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板时换成 ActionBandPlate(逐帧动画版);其余情况原卡原样 */
function ActionBand(props: EffectProps<ActionBandParams>) {
  return useEmph() === "plate" ? <ActionBandPlate {...props} /> : <ActionBandClassic {...props} />;
}

export const actionBandDef: EffectDef<ActionBandParams> = {
  id: "action-band",
  vTier: "half",
  name: "ActionBand",
  description: "动作卡组 · 编号白卡×N + 红绿灯分级色带",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    kicker: "ACTION · 眉题写英文",
    title: "该怎么做",
    badge: "动作",
    cards:
      "第一件事~用「~」隔开:前面是卡片标题,后面是说明|第二件事~一张卡一个动作,讲到哪张亮哪张|第三件事~最多放三到四张",
    band: "绿 · 安全 50 var(--hud-green)|黄 · 注意 25 var(--hud-orange)|红 · 危险 25 var(--hud-alert)",
    bandCaption:
      "色带小注:说明这三档是怎么划分的",
    foot: "脚注:一句话给出行动指令,*重点词加星号*",
    times: "0.3|1.2|3.6|5.0|6.2",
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
        { label: "居中", value: "center" },
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
      ],
    },
    { key: "kicker", label: "眉题(EN 等宽)", type: "text" },
    { key: "title", label: "标题(\\n 分行,*星号*=强调色)", type: "textarea", rows: 2 },
    { key: "badge", label: "徽标前缀(自动编号)", type: "text" },
    { key: "cards", label: "动作卡(标题~正文,| 分隔,*星号*=加粗)", type: "textarea", rows: 4 },
    { key: "band", label: "色带(文字 宽度 颜色,| 分隔,可用 var(--hud-*))", type: "textarea", rows: 2 },
    { key: "bandCaption", label: "色带说明", type: "text" },
    { key: "foot", label: "底注(*星号*=加粗)", type: "text" },
    { key: "times", label: "5 拍秒数(标题|卡组|色带|说明|底注)", type: "text" },
    { key: "accent", label: "强调色(眉题/徽标)", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: ActionBand,
};

import { useId } from "react";
import type { CSSProperties, ReactElement } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, THEME_OPTIONS, REFLOW_CONTROL, lockFit } from "./accent";

export interface ProjectWindowParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  title: string;
  files: string; // "文件名,动作|..."
  /** 精修版:每行文件名下的说明小字,| 分隔按行对应;留空不显示 */
  notes?: string;
  /** 精修版:标题栏下的路径行;留空不显示 */
  path?: string;
  /** 精修版:全部做完时页脚翻出的字(前面自动加 ✓);留空就不翻,只亮绿边 */
  doneText?: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

// 动作 → 语义色(你的家族色)
const ACTION_COLOR: Record<string, string> = {
  新建: "var(--hud-teal)",
  新增: "var(--hud-teal)",
  修改: "var(--hud-blue)",
  整理: "var(--hud-violet)",
  删除: "var(--hud-alert)",
};
const STAGGER = 200;

function ProjectWindowClassic({ params, playToken }: EffectProps<ProjectWindowParams>) {
  const { position, title, files } = params;
  const entered = useEnter(playToken);
  const rows = files.split("|").map((f) => {
    const [name, action] = f.split(",");
    return { name: (name ?? "").trim(), action: (action ?? "").trim() };
  });

  return (
    <div
      className={`hud pw hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={offsetVars(params)}
    >
      <div data-fx-role="frame" className="pw-win">
        <div className="pw-bar">
          <span className="pw-dot r" />
          <span className="pw-dot y" />
          <span className="pw-dot g" />
          <span data-fx-role="label" className="pw-title">{title}</span>
        </div>
        <div className="pw-body">
          {rows.map((row, i) => (
            <div className="pw-row" key={i} style={{ transitionDelay: `${i * STAGGER}ms` }}>
              <span className="pw-fic">{"{}"}</span>
              <span data-fx-role="label" className="pw-name">{row.name}</span>
              {row.action && (
                <span
                  className="pw-chip"
                  style={{ ["--pw-c" as string]: ACTION_COLOR[row.action] ?? "var(--hud-muted)" }}
                >
                  {row.action}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── 垫底板版「项目窗口」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   深色毛玻璃窗口从下往上展开 + 回弹放大,标题逐字打出(光标闪)、路径行淡入;
   文件行每隔一拍滑入:文件图标弹簧弹入、动作标签像盖章一样落下并放出同色光圈,标签里的小图标各自动
   (新建=加号旋入、修改=铅笔晃动画线、整理=三条线由乱变齐、删除=减号 + 文件名划线变暗);
   最新一行带同色高亮和左侧色条,下一行进来时让位;页脚进度条随每行推进,计数 n / N,
   全部做完翻成「✓ 完成提示」、边框转绿色呼吸光、窗口扫过一道流光;最后 0.5s 窗口往外侧挪、缩小淡出。
   构图:左 / 右 = 参考作品的单列窗口,守在人脸线外;居中 = 人脸下方一块宽窗口,文件行排两列;竖版单列。
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css */
const PW_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const PW_MONO = '"SF Mono", "Menlo", "PingFang SC", monospace';
const PW_OUT = 0.5; // 最后 0.5s 收走(参考 11.0→11.5)
const PW_SAFE = 0.95; // 字宽是估算的,留一点余量
const PW_MAX = 8;
const PW_W0 = 516; // 参考作品窗口宽
const PW_FACE_W = 580; // 左右侧:120 → 700(人脸线)
const PW_BAR = 62;
const PW_FOOT = 54;
const PW_T0 = 1.5; // 第一行进场
const PW_GAP = 1.5; // 行间隔(参考);卡片太短时自动收紧

type Rgb = [number, number, number];
type PwAct = { c: string; rgb: Rgb; glyph: "plus" | "pen" | "sort" | "minus" | "dot" };
const PW_ACTIONS: Record<string, PwAct> = {
  新建: { c: "#3DDC97", rgb: [61, 220, 151], glyph: "plus" },
  新增: { c: "#3DDC97", rgb: [61, 220, 151], glyph: "plus" },
  修改: { c: "#F5B841", rgb: [245, 184, 65], glyph: "pen" },
  整理: { c: "#6CB8FF", rgb: [108, 184, 255], glyph: "sort" },
  删除: { c: "#FF6B6B", rgb: [255, 107, 107], glyph: "minus" },
};
const PW_OTHER: PwAct = { c: "#B9C3D6", rgb: [185, 195, 214], glyph: "dot" }; // 四种以外的动作:中性灰 + 圆点
const PW_VIDEO_EXT = /^(mov|mp4|m4v|avi|mkv|webm|flv|wmv)$/i;

const pwProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a)); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const pwLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const oCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const oQuint = (x: number) => 1 - Math.pow(1 - x, 5);
const iCubic = (x: number) => x * x * x;
const oBack = (x: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
const pwSpring = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(10 * x));
const f3 = (n: number) => Math.round(n * 1000) / 1000;
const rgba = (c: Rgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${f3(a)})`;

/* ── 长内容排版:先换行(最多两行、自然断开),两行还放不下再缩字号,有下限 ── */
const pwIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const pwIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const pwEm = (c: string) =>
  pwIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z]/.test(c) ? 0.68 : /[0-9]/.test(c) ? 0.6 : /[a-z]/.test(c) ? 0.56 : 0.4;
const pwW = (cs: string[], fs: number, ls = 0) => cs.reduce((w, c) => w + (pwEm(c) * fs + ls), 0);
const pwTrim = (cs: string[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
const PW_NO_HEAD = /[，。、！？：；,.!?:;）)」』》”’·…]/; // 不放行首
function pwSplit2(cs: string[]): [string[], string[]] | null {
  const w = cs.map(pwEm);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    if (pwIsWord(cs[i - 1]) && pwIsWord(cs[i])) continue;
    if (PW_NO_HEAD.test(cs[i])) continue;
    const cost = Math.max(acc, total - acc) * (cs[i - 1] === " " || cs[i] === " " || cs[i - 1] === "/" || cs[i - 1] === "." ? 0.97 : 1);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  return best ? [pwTrim(cs.slice(0, best.at)), pwTrim(cs.slice(best.at))] : null;
}
function pwGreedy(cs: string[], fs: number, maxW: number, ls: number) {
  const lines: string[][] = [];
  let cur: string[] = [];
  cs.forEach((c) => {
    if (cur.length && pwW([...cur, c], fs, ls) > maxW) {
      // 不拆英文单词 / 扩展名:往回找到单词开头再断(整行都是一个词时才硬断)
      let at = cur.length;
      if (pwIsWord(c)) while (at > 0 && pwIsWord(cur[at - 1])) at--;
      if (at === 0) at = cur.length;
      lines.push(pwTrim(cur.slice(0, at)));
      cur = [...cur.slice(at), ...(c === " " ? [] : [c])];
    } else cur.push(c);
  });
  if (cur.length) lines.push(pwTrim(cur));
  return lines.filter((l) => l.length).map((l) => l.join(""));
}
type PwFit = { fs: number; lines: string[] };
/** 单行原字号 → 单行微缩到 oneMin → 两行(从原字号往下缩到 min) → min 字号多行兜底 */
function pwFit(s: string, maxW: number, base: number, oneMin: number, min: number, ls = 0): PwFit {
  const cs = pwTrim(Array.from(s));
  if (!cs.length) return { fs: base, lines: [] };
  maxW *= PW_SAFE;
  for (let fs = base; fs >= oneMin; fs--) if (pwW(cs, fs, ls) <= maxW) return { fs, lines: [cs.join("")] };
  const two = cs.length >= 2 ? pwSplit2(cs) : null;
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(pwW(two[0], fs, ls), pwW(two[1], fs, ls)) <= maxW) return { fs, lines: two.map((l) => l.join("")) };
  for (let fs = oneMin - 1; fs >= min; fs--) if (pwW(cs, fs, ls) <= maxW) return { fs, lines: [cs.join("")] };
  return { fs: min, lines: pwGreedy(cs, min, maxW, ls) };
}

/** 文件图标:按文件名认类型(视频扩展名 = 紫色播放块;以 / 或「文件夹 / 目录」结尾 = 文件夹;其余 = 文档,有扩展名就标在角上) */
type PwKind = { k: "video" } | { k: "folder" } | { k: "doc"; ext: string };
function pwKind(name: string): PwKind {
  const nm = name.trim();
  if (/[/\\]$|文件夹$|目录$|folder$/i.test(nm)) return { k: "folder" };
  const m = /\.([A-Za-z0-9]{1,6})$/.exec(nm);
  if (!m) return { k: "doc", ext: "" };
  if (PW_VIDEO_EXT.test(m[1])) return { k: "video" };
  return { k: "doc", ext: m[1].slice(0, 4).toUpperCase() };
}
function pwFileIcon(kind: PwKind, id: string): ReactElement {
  if (kind.k === "video")
    return (
      <svg viewBox="0 0 46 46" width={46} height={46} style={{ display: "block" }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8E7BFF" />
            <stop offset="1" stopColor="#4E3FCF" />
          </linearGradient>
        </defs>
        <rect x={3} y={5} width={40} height={36} rx={9} fill={`url(#${id})`} />
        <rect x={3} y={5} width={40} height={36} rx={9} fill="none" stroke="rgba(255,255,255,.25)" />
        <g fill="rgba(255,255,255,.35)">
          <rect x={7} y={9} width={4} height={4} rx={1} />
          <rect x={7} y={33} width={4} height={4} rx={1} />
          <rect x={35} y={9} width={4} height={4} rx={1} />
          <rect x={35} y={33} width={4} height={4} rx={1} />
        </g>
        <path d="M19 16 L30 23 L19 30 Z" fill="#fff" />
      </svg>
    );
  const folderD = "M4 12 a5 5 0 0 1 5-5 h9 l5 5 h14 a5 5 0 0 1 5 5 v18 a5 5 0 0 1-5 5 H9 a5 5 0 0 1-5-5 Z";
  if (kind.k === "folder")
    return (
      <svg viewBox="0 0 46 46" width={46} height={46} style={{ display: "block" }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFD27A" />
            <stop offset="1" stopColor="#E69A2E" />
          </linearGradient>
        </defs>
        <path d={folderD} fill={`url(#${id})`} />
        <path d="M4 18 h38" stroke="rgba(120,60,0,.25)" strokeWidth={1.5} />
        <path d={folderD} fill="none" stroke="rgba(255,255,255,.3)" />
      </svg>
    );
  const extFs = kind.ext.length <= 2 ? 8 : kind.ext.length === 3 ? 7 : 6;
  return (
    <svg viewBox="0 0 46 46" width={46} height={46} style={{ display: "block" }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E9EEF7" />
          <stop offset="1" stopColor="#AEB8CC" />
        </linearGradient>
      </defs>
      <path d="M9 3 h19 l11 11 v25 a4 4 0 0 1-4 4 H9 a4 4 0 0 1-4-4 V7 a4 4 0 0 1 4-4 Z" fill={`url(#${id})`} />
      <path d="M28 3 v8 a3 3 0 0 0 3 3 h8" fill="#C8D0DF" />
      <g stroke="#5A6680" strokeWidth={2.2} strokeLinecap="round">
        <path d="M12 22 h16" />
        <path d="M12 28 h20" />
        <path d="M12 34 h12" />
      </g>
      {kind.ext && (
        <text x={12} y={17} fontSize={extFs} fontWeight={700} fill="#3DA877" fontFamily="Menlo,monospace">
          {kind.ext}
        </text>
      )}
    </svg>
  );
}

/** 动作小图标:每种带一个会动的部件。ga = 动作进度 0→1,live = 之后的呼吸时间 */
function pwGlyph(A: PwAct, ga: number, live: number): ReactElement {
  const c = A.c;
  let body: ReactElement;
  if (A.glyph === "plus" || A.glyph === "dot") {
    const tf = `rotate(${f3(pwLerp(-90, 0, pwSpring(ga)))}) scale(${f3(1 + 0.06 * Math.sin(live * 3) * (live > 0 ? 1 : 0))})`;
    body =
      A.glyph === "plus" ? (
        <g transform={tf}>
          <path d="M0 -7 V7 M-7 0 H7" stroke={c} strokeWidth={3} strokeLinecap="round" />
        </g>
      ) : (
        <g transform={`scale(${f3(pwSpring(ga) * (1 + 0.08 * Math.sin(live * 3) * (live > 0 ? 1 : 0)))})`}>
          <circle cx={0} cy={0} r={4.5} fill={c} />
        </g>
      );
  } else if (A.glyph === "pen") {
    const wob = Math.sin(ga * Math.PI * 3) * (1 - ga);
    body = (
      <>
        <g transform={`translate(${f3(wob * 2.5)},${f3(-Math.abs(wob) * 1.5)}) rotate(${f3(wob * 12)})`}>
          <path d="M-6 6 L-5 2 L4 -7 L7 -4 L-2 5 Z" fill={c} />
        </g>
        <path d="M0 9 H16" transform="translate(-8,0)" stroke={c} strokeWidth={2} strokeLinecap="round" opacity={0.6} strokeDasharray={`${f3(16 * oCubic(ga))} 20`} />
      </>
    );
  } else if (A.glyph === "sort") {
    // 三条长短不一的线,先乱后齐
    const s = oBack(ga);
    body = (
      <g stroke={c} strokeWidth={2.6} strokeLinecap="round">
        <path d="M-7 -6 H7" transform={`translate(${f3(pwLerp(4, 0, s))},0)`} />
        <path d="M-7 0 H4" transform={`translate(${f3(pwLerp(-5, 0, s))},0)`} />
        <path d="M-7 6 H1" transform={`translate(${f3(pwLerp(6, 0, s))},0)`} />
      </g>
    );
  } else {
    body = <path d="M-7 0 H7" stroke={c} strokeWidth={3} strokeLinecap="round" />;
  }
  return (
    <svg viewBox="-10 -10 20 20" width={20} height={20} style={{ display: "block", overflow: "visible", flex: "none" }}>
      {body}
    </svg>
  );
}

type PwRow = { name: string; act: string; note: string; A: PwAct; kind: PwKind };
type PwRowL = { name: PwFit; note: PwFit; tagW: number; x: number; y: number; w: number; h: number };
const PW_TAG_FS = 20;
const pwTagW = (act: string) => 10 + 20 + 7 + pwW(Array.from(act), PW_TAG_FS, 1) / PW_SAFE + 14;
const PW_ROW_FIX = 24 + 46 + 16 + 16; // 行内左右内边距 + 图标 + 两个间距

/** 一行的排版:文件名 28px 先换两行、再缩到 24;说明 17px 两行 */
function pwRowLayout(r: PwRow, w: number) {
  const tagW = r.act ? pwTagW(r.act) : 0;
  const txtW = Math.max(80, w - PW_ROW_FIX - (r.act ? tagW : -16));
  const name = pwFit(r.name, txtW, 28, 28, 24);
  const note = pwFit(r.note, txtW, 17, 17, 17, 0.3);
  const content = name.lines.length * Math.round(name.fs * 1.2) + (note.lines.length ? 4 + note.lines.length * 24 : 0);
  const h = Math.max(note.lines.length ? 84 : 76, content + 24);
  return { name, note, tagW, h };
}
/** 一行在不换行时需要的宽(用来定窗口宽) */
const pwRowNeed = (r: PwRow) =>
  PW_ROW_FIX + (r.act ? pwTagW(r.act) : -16) + Math.max(pwW(Array.from(r.name), 28) / PW_SAFE, pwW(Array.from(r.note), 17, 0.3) / PW_SAFE);

function ProjectWindowPlate({ params, playToken }: EffectProps<ProjectWindowParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉窗口深色底、投影、描边 / 呼吸边框、标题栏和页脚的底色与分隔线、流光;红黄绿点、文件图标、动作标签、行高亮色条、进度条是内容保留
  const { position, title, files } = params;
  const path = (params.path ?? "").trim();
  const doneText = (params.doneText ?? "").trim();
  const noteList = (params.notes ?? "").split("|").map((x) => x.trim());
  const tp = params as ProjectWindowParams & { __start?: number; __end?: number; scale?: number; __scale?: number; vTier?: string; centerOnStage?: boolean };
  const tRaw = useCardElapsed(tp, playToken);
  const ratio: string = useStageRatio();
  const vertical = ratio === "v";
  const gid = useId().replace(/[^A-Za-z0-9_-]/g, "");
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  // 动画速度:本卡没有卡点参数,整套编排用「卡内时间」= 真实时间 × 速度;D 也换成卡内时长,
  // 这样行间隔照样为「做完后留 ≥1s」自动收紧,退场(PW_OUT 是卡内秒数)正好在结束时刻前走完
  const spd = usePlateSpeed();
  const D = (typeof tp.__end === "number" ? Math.max(0, tp.__end - (tp.__start ?? 0)) : Infinity) * spd;
  const t = Math.max(0, Math.min(tRaw * spd, D));

  const rows: PwRow[] = files
    .split("|")
    .map((f, i) => {
      const [name, act] = f.split(/[,，]/);
      const nm = (name ?? "").trim();
      const a = (act ?? "").trim();
      return { name: nm, act: a, note: noteList[i] ?? "", A: PW_ACTIONS[a] ?? PW_OTHER, kind: pwKind(nm) };
    })
    .filter((r) => r.name || r.act)
    .slice(0, PW_MAX);
  if (!rows.length) rows.push({ name: "", act: "", note: "", A: PW_OTHER, kind: { k: "doc", ext: "" } });
  const N = rows.length;

  // ── 构图 ──
  const s = Math.max(0.2, (Number(tp.scale) || 1) * (Number(tp.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const twoCol = !vertical && position === "center" && N >= 3;
  const need = Math.max(...rows.map(pwRowNeed));
  const titleNeed = 22 * 2 + 52 + 16 + 8 + pwW(Array.from(title), 25, 0.5) / PW_SAFE;
  let W: number;
  let rowW: number;
  // 锁住版式(默认):左右侧窗口宽按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const outAt = (x: number) => (position === "right" ? (1920 - 120 + x - 48) / s : position === "left" ? (1920 - 48 - 120 - x) / s : (1920 - 96) / s);
  let lockX = 1;
  if (vertical) {
    // 竖版:单列。宽只受「不出画」约束,按大小算、不按拖动算
    W = Math.round(Math.max(Math.min(640, 984 / s), Math.min(Math.max(need + 24, titleNeed), 984 / s)));
    rowW = W - 24;
  } else if (twoCol) {
    // 居中:人脸下方一块宽窗口,文件行排两列
    rowW = Math.round(Math.max(492, Math.min(560, need)));
    W = Math.min(2 * rowW + 36, (1920 - 96) / s);
    rowW = Math.floor((W - 36) / 2);
  } else {
    // 左侧 / 右侧(及居中只有 1~2 行):人脸线只按默认大小、默认位置算;出画按真实大小和偏移算(离画面边 48)
    const outW = params.reflowOnDrag ? outAt(ox) : outAt(0);
    W = Math.round(Math.max(360, Math.min(Math.max(PW_W0, need + 24, titleNeed), PW_FACE_W, outW)));
    rowW = W - 24;
    lockX = lockFit(params.reflowOnDrag, outAt(ox), outAt(0), W);
  }
  // 标题:25px,放不下先换两行再缩到 20
  const titleFit = pwFit(title, W - 22 * 2 - 52 - 16 - 8, 25, 25, 20, 0.5);
  const barH = PW_BAR + Math.max(0, titleFit.lines.length - 1) * Math.round(titleFit.fs * 1.25);
  const pathFit = pwFit(path, W - 48, 16, 16, 16, 0.5);
  const pathH = pathFit.lines.length ? 12 + pathFit.lines.length * 22 + 6 : 6;
  const listTop = barH + pathH + 4;
  const rowLs = rows.map((r) => pwRowLayout(r, rowW));
  const layouts: PwRowL[] = [];
  let listH = 0;
  if (twoCol) {
    const half = Math.ceil(N / 2);
    let y = 0;
    for (let k = 0; k < half; k++) {
      const a = rowLs[k];
      const b = rowLs[k + half];
      const h = Math.max(a.h, b ? b.h : 0);
      layouts[k] = { ...a, x: 12, y, w: rowW, h };
      if (b) layouts[k + half] = { ...b, x: 24 + rowW, y, w: rowW, h };
      y += h;
    }
    listH = y;
  } else {
    let y = 0;
    rowLs.forEach((L, i) => {
      layouts[i] = { ...L, x: 12, y, w: rowW, h: L.h };
      y += L.h;
    });
    listH = y;
  }
  const H = Math.round(listTop + listH + 10 + PW_FOOT);

  let fz = 1;
  let anchor = position;
  const rootStyle: CSSProperties = {};
  if (vertical) {
    const tier = tp.vTier;
    // 人不让位:放在下半屏衣服区;半让 / 全让:挂在顶部特效区
    const [top, bottom] = tier === "half" ? [96, 900] : tier === "full" ? [96, 1300] : [1150, 1872];
    fz = Math.min(1, (bottom - top) / H, (1920 - 96) / (H * s));
    anchor = "center";
    Object.assign(rootStyle, {
      top: tier === "half" || tier === "full" ? top : bottom - H * fz,
      ["--anchor-tf" as string]: "translateX(-50%)",
      transformOrigin: tier === "half" || tier === "full" ? "50% 0" : "50% 100%",
    });
  } else if (position === "center") {
    // 居中:躲脸按默认大小算(脸下沿 y712 → 底边 y1032),压不下就整体缩;拉大只防出画
    fz = Math.min(1, 320 / H, (1080 - 96) / (H * s));
    const halfH = (H * fz * s) / 2;
    rootStyle.top = 1032 - halfH;
  } else {
    fz = Math.min(1, (1080 - 96) / (H * s), lockX);
    const halfH = (H * fz * s) / 2;
    const cy = 540 + oy;
    const shift = cy - halfH < 48 ? 48 - (cy - halfH) : cy + halfH > 1032 ? 1032 - (cy + halfH) : 0;
    rootStyle.top = 540 + shift / s;
    if (position === "right" && tp.centerOnStage !== true) rootStyle.transformOrigin = "right center";
  }

  // ── 时间轴(照搬 renderAt;行间隔在卡片太短时自动收紧,保证做完后还有 ≥1s 停留) ──
  const gap = Number.isFinite(D) && N > 1 ? Math.max(0.35, Math.min(PW_GAP, (D - PW_OUT - PW_T0 - 1.1 - 1.0) / (N - 1))) : PW_GAP;
  const rowT = (i: number) => PW_T0 + gap * i;
  const DONE = rowT(N - 1) + 1.1; // 参考:3 行时 5.6s
  const EX0 = D - PW_OUT;
  const outSide = position === "right" ? 1 : -1; // 退场往外侧挪(参考在左侧,往左)

  // 窗口进出
  const e = oQuint(pwProg(t, 0, 0.6));
  const xo = iCubic(pwProg(t, EX0, D));
  const winOp = e * (1 - oCubic(pwProg(t, EX0, D)));
  const winSc = pwLerp(0.93, 1, oBack(pwProg(t, 0, 0.6))) - 0.05 * xo;
  const clip = pwLerp(70, 0, oCubic(pwProg(t, 0.05, 0.65)));

  // 呼吸边框:处理时偏亮,完成后转绿色微光
  const done = oCubic(pwProg(t, DONE, DONE + 0.6));
  const br = 0.1 + 0.04 * Math.sin(t * 2.2);
  const ringCol = `rgba(${Math.round(pwLerp(255, 61, done))},${Math.round(pwLerp(255, 220, done))},${Math.round(pwLerp(255, 151, done))},${f3(br + 0.18 * done * (0.6 + 0.4 * Math.sin(t * 2.2)))})`;
  // 流光:完成那一刻扫一遍
  const sw = pwProg(t, DONE + 0.1, DONE + 1.0);
  const sheenOp = sw > 0 && sw < 1 ? Math.sin(sw * Math.PI) : 0;

  // 标题打字
  const tChars = titleFit.lines.map((l) => Array.from(l));
  const tTotal = tChars.reduce((a, l) => a + l.length, 0);
  const nShown = Math.round(tTotal * oCubic(pwProg(t, 0.25, 1.05)));
  const typing = t >= 0.25 && t < 1.1;
  const caretOn = typing ? 1 : Math.floor((t - 1.1) / 0.55) % 2 === 0 && t < PW_T0 ? 1 : 0;
  const pathOp = oCubic(pwProg(t, 0.6, 1.1));

  let count = 0;
  let prog = 0;
  rows.forEach((_r, i) => {
    if (t >= rowT(i) + 0.3) count++;
    prog += oCubic(pwProg(t, rowT(i) + 0.3, rowT(i) + 0.9));
  });
  const statOp = oCubic(pwProg(t, 0.7, 1.2));
  const statDone = t >= DONE && !!doneText;
  const statK = oBack(pwProg(t, DONE, DONE + 0.4));

  const textLayer: CSSProperties = bare ? { filter: BARE_SHADOW } : {};
  const dimA = (a: number, b: number) => (bare ? b : a); // 故意压暗的次要字:无底板时调亮

  // 标题(逐字显示,「—」压暗)
  let left = nShown;
  let caretLine = 0;
  const titleLines = tChars.map((cs, li) => {
    const k = Math.max(0, Math.min(cs.length, left));
    left -= k;
    if (k > 0) caretLine = li; // 光标跟在最后一个已打出的字后面
    return cs.slice(0, k);
  });

  const rowNode = (r: PwRow, i: number) => {
    const L = layouts[i];
    const ti = rowT(i);
    const k = oQuint(pwProg(t, ti, ti + 0.55));
    const ki = pwSpring(pwProg(t, ti + 0.05, ti + 0.9));
    const metaOp = oCubic(pwProg(t, ti + 0.35, ti + 0.8));
    const nextT = rowT(i + 1);
    const act = pwProg(t, ti, ti + 0.3) * (1 - 0.75 * pwProg(t, nextT, nextT + 0.5)) * (1 - 0.6 * done);
    const flash = Math.exp(-Math.max(0, t - ti - 0.25) * 2.2) * pwProg(t, ti, ti + 0.25);
    const ts = ti + 0.38;
    const kt = pwProg(t, ts, ts + 0.45);
    const tagOp = oCubic(pwProg(t, ts, ts + 0.15));
    const tagSc = kt <= 0 ? 1.35 : pwLerp(1.35, 1, oBack(kt));
    const pg = pwProg(t, ts + 0.12, ts + 0.9);
    const ga = pwProg(t, ts + 0.15, ts + 0.95);
    const live = Math.max(0, t - (ts + 1));
    const del = r.A.glyph === "minus";
    const strikeW = del ? 100 * oCubic(ga) : 0;
    const txtOp = del ? pwLerp(1, 0.5, oCubic(ga)) : 1;
    const nLH = Math.round(L.name.fs * 1.2);
    return (
      <div
        key={i}
        data-fx-role="item"
        style={{
          position: "absolute", left: L.x, top: L.y, width: L.w, height: L.h, display: "flex", alignItems: "center", gap: 16, padding: "0 12px",
          boxSizing: "border-box", borderRadius: 14, opacity: f3(k), transform: `translateX(${f3(pwLerp(-28, 0, k))}px)`,
        }}
      >
        <div
          style={{
            position: "absolute", inset: 0, borderRadius: 14,
            background: `linear-gradient(90deg, ${rgba(r.A.rgb, 0.1 * act + 0.12 * flash)} 0%, rgba(255,255,255,${f3(0.035 * act)}) 70%, rgba(255,255,255,0) 100%)`,
          }}
        />
        <div
          style={{
            position: "absolute", left: 0, top: 16, bottom: 16, width: 4, borderRadius: 2, background: r.A.c,
            opacity: f3(act * 0.9), transform: `scaleY(${f3(oBack(pwProg(t, ti + 0.1, ti + 0.5)))})`,
          }}
        />
        <div style={{ position: "relative", width: 46, height: 46, flex: "none", transform: `scale(${f3(pwLerp(0.4, 1, ki))}) rotate(${f3(pwLerp(-14, 0, ki))}deg)` }}>
          {pwFileIcon(r.kind, `${gid}f${i}`)}
        </div>
        <div style={{ position: "relative", flex: 1, minWidth: 0, opacity: f3(txtOp), ...textLayer }}>
          {L.name.lines.map((ln, li) => (
            <div key={li} style={{ lineHeight: `${nLH}px`, height: nLH }}>
              <span style={{ position: "relative", display: "inline-block", color: "#F4F6FA", fontSize: L.name.fs, fontWeight: 600, whiteSpace: "nowrap" }}>
                {ln}
                {del && (
                  <span style={{ position: "absolute", left: 0, top: "55%", height: 3, borderRadius: 2, width: `${f3(strikeW)}%`, background: r.A.c }} />
                )}
              </span>
            </div>
          ))}
          {L.note.lines.length > 0 && (
            <div style={{ marginTop: 4, opacity: f3(metaOp) }}>
              {L.note.lines.map((ln, li) => (
                <div key={li} style={{ color: `rgba(225,230,240,${dimA(0.56, 0.88)})`, fontSize: L.note.fs, lineHeight: "24px", whiteSpace: "nowrap", letterSpacing: 0.3 }}>
                  {ln}
                </div>
              ))}
            </div>
          )}
        </div>
        {r.act && (
          <div
            style={{
              position: "relative", flex: "none", height: 38, padding: "0 14px 0 10px", borderRadius: 19, display: "flex", alignItems: "center", gap: 7,
              fontSize: PW_TAG_FS, fontWeight: 700, letterSpacing: 1, whiteSpace: "nowrap", transformOrigin: "100% 50%", boxSizing: "border-box",
              color: r.A.c, background: rgba(r.A.rgb, 0.14), boxShadow: `inset 0 0 0 1.5px ${rgba(r.A.rgb, 0.55)}`,
              opacity: f3(tagOp), transform: `scale(${f3(tagSc)})`,
            }}
          >
            {pwGlyph(r.A, ga, live)}
            <span>{r.act}</span>
            <div
              style={{
                position: "absolute", inset: 0, borderRadius: 19, pointerEvents: "none",
                boxShadow: `0 0 0 ${f3(pwLerp(0, 12, oCubic(pg)))}px ${rgba(r.A.rgb, pg > 0 && pg < 1 ? 0.45 * (1 - pg) : 0)}`,
              }}
            />
          </div>
        )}
      </div>
    );
  };

  const sep = "1px solid rgba(255,255,255,0.07)";
  return (
    <div
      className={`hud pwx hud-anchor hud-anchor--${anchor} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责;右锚点从右边缘缩放
      style={{ ...offsetVars(params), ...rootStyle, width: W * fz, height: H * fz, opacity: 1 }}
    >
      <div style={{ position: "relative", width: W, height: H, fontFamily: PW_FONT, transformOrigin: "0 0", transform: fz < 1 ? `scale(${fz.toFixed(4)})` : undefined }}>
        <div
          data-fx-role="frame"
          style={{
            position: "absolute", inset: 0, borderRadius: 20, overflow: "hidden",
            background: bare ? undefined : "linear-gradient(160deg, rgba(28,31,40,0.94) 0%, rgba(15,17,23,0.95) 100%)",
            boxShadow: bare ? undefined : "0 30px 70px rgba(0,0,0,0.45), 0 6px 18px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.08)",
            transformOrigin: position === "right" && !vertical ? "80% 0%" : "20% 0%",
            opacity: f3(winOp),
            transform: `translate(${f3(40 * outSide * xo)}px,${f3(pwLerp(26, 0, e))}px) scale(${f3(winSc)})`,
            clipPath: `inset(0 0 ${f3(clip)}% 0 round 20px)`,
          }}
        >
          {/* 标题栏 */}
          <div
            style={{
              position: "absolute", left: 0, top: 0, width: W, height: barH, display: "flex", alignItems: "center", padding: "0 22px", gap: 16, boxSizing: "border-box",
              borderBottom: bare ? undefined : sep, background: bare ? undefined : "rgba(255,255,255,0.025)",
            }}
          >
            <div style={{ display: "flex", gap: 8, flex: "none" }}>
              {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
                <i key={c} style={{ width: 12, height: 12, borderRadius: "50%", display: "block", background: c }} />
              ))}
            </div>
            <div style={{ color: "#EEF0F5", fontSize: titleFit.fs, fontWeight: 600, letterSpacing: 0.5, whiteSpace: "nowrap", lineHeight: `${Math.round(titleFit.fs * 1.25)}px`, ...textLayer }}>
              {titleLines.map((ln, li) => {
                const showCaret = li === caretLine;
                return (
                  <div key={li} style={{ minHeight: Math.round(titleFit.fs * 1.25) }}>
                    {ln.map((c, ci) =>
                      c === "—" ? (
                        <span key={ci} style={{ color: `rgba(238,240,245,${dimA(0.38, 0.7)})`, fontWeight: 400, margin: "0 4px" }}>
                          —
                        </span>
                      ) : (
                        c
                      ),
                    )}
                    {showCaret && (
                      <span style={{ display: "inline-block", width: 2, height: Math.round(titleFit.fs * 0.96), background: "#9FD3FF", verticalAlign: -4, marginLeft: 3, opacity: caretOn }} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          {/* 路径行 */}
          {pathFit.lines.length > 0 && (
            <div
              style={{
                position: "absolute", left: 0, top: barH, width: W, padding: "12px 24px 6px", boxSizing: "border-box",
                color: `rgba(230,234,242,${dimA(0.42, 0.85)})`, fontSize: pathFit.fs, lineHeight: "22px", letterSpacing: 0.5, fontFamily: PW_MONO,
                whiteSpace: "nowrap", opacity: f3(pathOp), ...textLayer,
              }}
            >
              {pathFit.lines.map((ln, li) => (
                <div key={li}>{ln}</div>
              ))}
            </div>
          )}
          {/* 文件行 */}
          <div style={{ position: "absolute", left: 0, top: listTop, width: W, height: listH }}>{rows.map(rowNode)}</div>
          {/* 页脚:进度条 + 计数 / 完成 */}
          <div
            style={{
              position: "absolute", left: 0, top: H - PW_FOOT, width: W, height: PW_FOOT, display: "flex", alignItems: "center", gap: 14, padding: "0 24px", boxSizing: "border-box",
              borderTop: bare ? undefined : sep, background: bare ? undefined : "rgba(0,0,0,0.18)",
            }}
          >
            <div style={{ flex: 1, height: 6, borderRadius: 3, background: bare ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.08)", overflow: "hidden" }}>
              <b style={{ display: "block", height: "100%", width: `${f3((100 * prog) / N)}%`, borderRadius: 3, background: "linear-gradient(90deg,#6CB8FF,#F5B841,#3DDC97)" }} />
            </div>
            <div
              style={{
                color: `rgba(235,238,245,${dimA(0.75, 0.9)})`, fontSize: 18, whiteSpace: "nowrap", minWidth: 118, textAlign: "right",
                opacity: f3(statOp), transform: statDone ? `scale(${f3(pwLerp(0.8, 1, statK))})` : undefined, ...textLayer,
              }}
            >
              {statDone ? (
                <>
                  <span style={{ color: "#3DDC97", fontWeight: 700 }}>✓ {doneText}</span> · {N} 项
                </>
              ) : (
                <>
                  变更 {count} / {N}
                </>
              )}
            </div>
          </div>
          {!bare && (
            <div
              style={{
                position: "absolute", top: 0, bottom: 0, left: 0, width: 160, pointerEvents: "none", opacity: f3(sheenOp),
                transform: `translateX(${f3(pwLerp(-200, W + 44, oCubic(sw)))}px)`,
                background: "linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.07) 50%, rgba(255,255,255,0) 100%)",
              }}
            />
          )}
          {!bare && <div style={{ position: "absolute", inset: 0, borderRadius: 20, pointerEvents: "none", border: `1px solid ${ringCol}` }} />}
        </div>
      </div>
    </div>
  );
}

/** 外壳:开了「醒目 · 垫底板」(或精修·无底板)走照搬版,否则原卡一点不变 */
function ProjectWindow(props: EffectProps<ProjectWindowParams>) {
  return useEmph() === "plate" ? <ProjectWindowPlate {...props} /> : <ProjectWindowClassic {...props} />;
}

export const projectWindowDef: EffectDef<ProjectWindowParams> = {
  id: "project-window",
  vTier: "full",
  name: "ProjectWindow",
  description: "项目窗口 · 文件行逐条掉入 + 动作标签",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    title: "项目窗口 — 文件变更",
    files: "新建的文件.md,新建|改过的文件.js,修改|整理的文件.css,整理|删掉的文件.txt,删除",
    notes: "",
    path: "~/项目",
    doneText: "已保存",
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
    { key: "title", label: "窗口标题", type: "text" },
    { key: "files", label: "文件(文件名,动作 用 | 分隔;动作:新建/修改/整理/删除)", type: "text" },
    { key: "notes", label: "每行说明小字(精修版,| 分隔按行对应,可空)", type: "text" },
    { key: "path", label: "路径行(精修版,可空)", type: "text" },
    { key: "doneText", label: "完成提示(精修版,可空)", type: "text" },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: ProjectWindow,
};

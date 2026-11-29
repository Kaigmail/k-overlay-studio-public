import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { effectiveTier } from "../../stage";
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

export interface QuadMapParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  /** 四行,每行「EN标题|EN斜体小注|中文名|中文一句话」 */
  cells: string;
  /** 每格开画时刻(距卡片 start 的秒数),| 分隔,按 SRT 卡点填 */
  times: string;
  /** 讲解运镜:每格"缩到左边开讲"的时刻(秒,| 分隔;留空 = 不运镜)。
      到点整图滑向左侧,右边弹出黑玻璃讲解框;下一格开画时自动回中。 */
  dockTimes?: string;
  /** 讲解条目:一行一格,格内条目用 | 分隔(与 dockTimes 配套) */
  notes?: string;
  /** 讲解条目逐条间隔 */
  noteStepMs?: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
}

interface Cell {
  en: string;
  sub: string;
  zh: string;
  desc: string;
}

function parseCells(raw: string): Cell[] {
  return raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 4)
    .map((l) => {
      const [en = "", sub = "", zh = "", desc = ""] = l.split("|").map((s) => s.trim());
      return { en, sub, zh, desc };
    });
}

/* 四个手绘感图标:文档 / 虚线问号框 / 眼睛 / 波浪+问号 */
function CellIcon({ idx }: { idx: number }) {
  if (idx === 0) {
    return (
      <svg viewBox="0 0 64 64" className="qmp-ic">
        <rect x="14" y="8" width="36" height="48" rx="6" fill="none" stroke="currentColor" strokeWidth="3" />
        <line x1="22" y1="22" x2="42" y2="22" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <line x1="22" y1="31" x2="42" y2="31" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".75" />
        <line x1="22" y1="40" x2="42" y2="40" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".55" />
        <line x1="22" y1="48" x2="34" y2="48" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".4" />
      </svg>
    );
  }
  if (idx === 1) {
    return (
      <svg viewBox="0 0 64 64" className="qmp-ic">
        <rect x="12" y="10" width="40" height="44" rx="4" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="7 6" />
        <text x="32" y="42" textAnchor="middle" fontSize="28" fontWeight="700" fill="currentColor" fontFamily="Georgia, serif">?</text>
      </svg>
    );
  }
  if (idx === 2) {
    return (
      <svg viewBox="0 0 64 64" className="qmp-ic">
        <path d="M6 32 Q32 10 58 32 Q32 54 6 32 Z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="32" cy="32" r="9" fill="none" stroke="currentColor" strokeWidth="3" />
        <circle cx="32" cy="32" r="3.6" className="qmp-ic-acc" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className="qmp-ic">
      <path d="M8 22 q6 -7 12 0 q6 7 12 0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      <path d="M8 34 q6 -7 12 0 q6 7 12 0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".6" />
      <path d="M8 46 q6 -7 12 0 q6 7 12 0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".4" />
      <text x="48" y="46" textAnchor="middle" fontSize="34" fontWeight="700" className="qmp-ic-acc-t" fontFamily="Georgia, serif">?</text>
    </svg>
  );
}

/**
 * 四象限认知图:纸面质感的四宫格 —
 * 每格按 times 卡点依次"描边画出"(边框先描一圈,内容随后浮现),
 * 第四格(未知的未知)自动黑底反白。
 */
function QuadMapClassic({ params, playToken }: EffectProps<QuadMapParams>) {
  const { position, cells, times, dockTimes, notes, noteStepMs, accent } = params;
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as any, playToken);
  const list = parseCells(cells);
  const ts = times.split("|").map((s) => parseFloat(s.trim()));

  // 讲解运镜:第 i 格从 dockT[i] 起缩左开讲,到下一格开画时刻(ts[i+1])自动回中
  const dockT = (dockTimes ?? "").split("|").map((s) => parseFloat(s.trim()));
  const noteRows = (notes ?? "")
    .split("\n")
    .map((l) => l.split("|").map((s) => s.trim()).filter(Boolean));
  const step = (noteStepMs ?? 2400) / 1000;
  let dockIdx = -1;
  for (let i = 0; i < list.length; i++) {
    const from = dockT[i];
    if (!Number.isFinite(from) || !(noteRows[i]?.length > 0)) continue;
    const until = Number.isFinite(ts[i + 1]) ? ts[i + 1] : Infinity;
    if (elapsed >= from && elapsed < until) dockIdx = i;
  }
  const noteCell = dockIdx >= 0 ? list[dockIdx] : null;

  return (
    <div
      className={`hud qmp hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""} ${
        dockIdx >= 0 ? "is-dock" : ""
      }`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      {/* 讲解框:整图缩左后,右侧黑玻璃逐条弹讲解 */}
      {noteCell && (
        <div className="qmp-note" key={dockIdx}>
          <div className="qmp-note-en">{noteCell.en}</div>
          <div data-fx-role="label" className="qmp-note-zh">{noteCell.zh}</div>
          {(noteRows[dockIdx] ?? []).map((pt, j) => (
            <div
              className={`qmp-note-pt ${elapsed >= dockT[dockIdx] + 0.5 + j * step ? "is-on" : ""}`}
              key={j}
            >
              <i />
              <span>{pt}</span>
            </div>
          ))}
        </div>
      )}
      <div className="qmp-move">
      <div data-fx-role="group" className="qmp-panel">
        {list.map((c, i) => {
          const on = elapsed >= (Number.isFinite(ts[i]) ? ts[i] : i * 2.5);
          return (
            <div className={`qmp-cell ${i === 3 ? "qmp-cell--dark" : ""} ${on ? "is-on" : ""}`} key={i}>
              {/* 边框描画层:pathLength 归一,stroke 从 0 描到整圈 */}
              <svg className="qmp-draw" preserveAspectRatio="none" viewBox="0 0 100 100">
                <rect x="1" y="1.4" width="98" height="97.2" rx="5" ry="7" pathLength={100} />
              </svg>
              <div className="qmp-body">
                <div className="qmp-en">{c.en}</div>
                <div data-fx-role="label" className="qmp-sub">{c.sub}</div>
                <div className="qmp-row">
                  <CellIcon idx={i} />
                  <div className="qmp-txt">
                    <div data-fx-role="label" className="qmp-zh">{c.zh}</div>
                    <div data-fx-role="label" className="qmp-desc">{c.desc}</div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      </div>
    </div>
  );
}

/* ================= 醒目 · 垫底板:照隔离 Opus 原作逐拍移植的新动效 =================
   米白纸卡上先摆出 N 个虚线占位格 → 到点逐格描边画满、图标逐笔画出、文字分层上浮;
   到 dockTimes 整图缩到侧边让位,另一侧弹讲解框逐条冒要点;下一格开画前回中;
   末格墨色从右下角晕开 + 强调色呼吸光晕。所有画面都是 t 的纯函数。
   通用化:原作的轴标签、「盲区」标签、四个专题图标都不写死;图标换成「这一格在格阵里的位置」。 */

const qcl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const qlin = (t: number, a: number, d: number) => qcl((t - a) / d);
const qeio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2); // easeInOutCubic
const qeo = (x: number) => 1 - Math.pow(1 - x, 3); // easeOutCubic
const qback = (x: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
}; // easeOutBack
const qmix = (a: number, b: number, p: number) => a + (b - a) * p;
const fadeUp = (p: number, dy = 22) => ({ opacity: p, transform: `translateY(${((1 - p) * dy).toFixed(2)}px)` });

const Q_CN = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
const Q_EN = 'Georgia,"Times New Roman",serif';
const Q_M = 48; // 离画面边
const Q_FACE_L = 700; // 横版人脸线(左)
const Q_FACE_R = 1220; // 横版人脸线(右)

/* ---- 换行:不拆英文单词、行首不放标点;按字宽估算(中文 1em) ---- */
const isCJK = (c: string) => /[⺀-鿿豈-﫿＀-￯　-〿]/.test(c);
const NO_HEAD = /^[，。、！？：；,.!?:;）)」』”’》…%]/;
function charW(c: string, serif: boolean) {
  if (isCJK(c)) return 1;
  if (c === " " || c === " ") return serif ? 0.26 : 0.3;
  if (/[A-Z]/.test(c)) return serif ? 0.7 : 0.66;
  if (/[a-z0-9]/.test(c)) return serif ? 0.52 : 0.56;
  return 0.42;
}
/** 中文之间的空格 = 原作的半字空白(<i>),换行也优先在这里断 */
const cjkGap = (s: string) => s.replace(/(?<=[⺀-鿿]) +(?=[⺀-鿿])/g, " ");
function tokenize(s: string): string[] {
  const out: string[] = [];
  let i = 0;
  const cs = Array.from(s);
  while (i < cs.length) {
    const c = cs[i];
    if (c === " " || c === " ") { out.push(c); i++; continue; }
    if (isCJK(c) && !NO_HEAD.test(c)) { out.push(c); i++; continue; }
    if (NO_HEAD.test(c)) { if (out.length && out[out.length - 1] !== " ") out[out.length - 1] += c; else out.push(c); i++; continue; }
    let w = "";
    while (i < cs.length && cs[i] !== " " && cs[i] !== " " && !isCJK(cs[i])) { w += cs[i]; i++; }
    out.push(w);
  }
  return out;
}
const wordW = (w: string, serif: boolean) => Array.from(w).reduce((a, c) => a + charW(c, serif), 0);
function wrapLines(s: string, maxEm: number, serif: boolean): { lines: string[]; widest: number } {
  const toks = tokenize(s);
  const lines: string[] = [];
  let cur = "", cw = 0, widest = 0;
  for (const tk of toks) {
    const w = wordW(tk, serif);
    const sp = tk === " " || tk === " ";
    if (cw + w > maxEm && cur.trim()) {
      lines.push(cur.trim()); widest = Math.max(widest, cw);
      cur = sp ? "" : tk; cw = sp ? 0 : w;
    } else { cur += tk; cw += w; }
  }
  if (cur.trim()) { lines.push(cur.trim()); widest = Math.max(widest, cw); }
  return { lines: lines.length ? lines : [""], widest };
}
/** 先换行(最多 maxLines 行),放不下再缩字号,不小于 minPx */
function fitText(s: string, px: number, maxW0: number, minPx: number, serif = false, maxLines = 2, ls = 0) {
  const maxW = maxW0 / (1 + ls) - 2; // 字距(letter-spacing,em)按比例扣掉,再留 2px 余量
  let f = px;
  for (;;) {
    const r = wrapLines(s, maxW / f, serif);
    if ((r.lines.length <= maxLines && r.widest * f <= maxW) || f <= minPx) return { px: f, lines: r.lines };
    f = Math.max(minPx, f - 2);
  }
}
const Lines = ({ lines }: { lines: string[] }) => (
  <>
    {lines.map((l, i) => (
      <span key={i} style={{ display: "block", whiteSpace: "pre" }}>{l}</span>
    ))}
  </>
);

function qAccentRgb(accent: string): [number, number, number] {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#E8622A";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const qRgba = (c: [number, number, number], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** 通用图标:这一格在格阵里的位置(小格阵逐笔描出,自己那格填强调色、轻轻呼吸) */
function QuadIcon({ idx, cols, rows, u, t, stroke, acc }: { idx: number; cols: number; rows: number; u: number; t: number; stroke: string; acc: string }) {
  const sz = cols === 1 && rows === 1 ? 34 : 23;
  const gap = 6;
  const w = cols * sz + (cols - 1) * gap, h = rows * sz + (rows - 1) * gap;
  const x0 = (64 - w) / 2, y0 = (64 - h) / 2;
  const fillP = qlin(u, 0.8, 0.3);
  const pop = qback(qlin(u, 0.8, 0.5));
  const breathe = 0.78 + 0.22 * Math.sin(t * 2.2);
  return (
    <svg viewBox="0 0 64 64" style={{ position: "absolute", left: 44, top: 40, width: 84, height: 84, overflow: "visible", opacity: qlin(u, 0.15, 0.3) }}>
      {Array.from({ length: cols * rows }, (_, k) => {
        const cx = x0 + (k % cols) * (sz + gap), cy = y0 + Math.floor(k / cols) * (sz + gap);
        const p = qeio(qlin(u, 0.2 + k * 0.1, 0.7));
        const me = k === idx;
        return (
          <g key={k}>
            {me && (
              <rect x={cx} y={cy} width={sz} height={sz} rx={5} fill={acc} stroke="none"
                opacity={fillP * breathe}
                style={{ transformOrigin: `${cx + sz / 2}px ${cy + sz / 2}px`, transform: `scale(${pop.toFixed(4)})` }} />
            )}
            <rect x={cx} y={cy} width={sz} height={sz} rx={5} pathLength={1} fill="none"
              stroke={me ? acc : stroke} strokeWidth={3.2} strokeLinejoin="round"
              strokeDasharray="1 1" strokeDashoffset={1 - p} />
          </g>
        );
      })}
    </svg>
  );
}

function QuadMapPlate({ params, playToken }: EffectProps<QuadMapParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉整张图的米白纸卡底和讲解框的纸底/墨底及投影;格子本身(内容)保留
  const { position, cells, times, dockTimes, notes, noteStepMs, accent } = params;
  const t = Math.max(0, useCardElapsed(params as QuadMapParams & { __start?: number; __t?: number }, playToken));
  const spd = usePlateSpeed(); // 动画速度:times / dockTimes / noteStepMs 的秒数不动,各卡点之后的动作/退场按它加快
  const P = (a: number, o: number, d: number) => qlin(t, a + o / spd, d / spd);
  const El = (a: number, o = 0) => (t - a) * spd - o; // 卡点 a 之后动作内的流逝秒数(1 倍速计)
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const vHalf = vertical && effectiveTier() === "half";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number };
  const userScale = Number(extra.scale) || 1;
  const cardScale = Math.max(0.2, userScale * (Number(extra.__scale) || 1));
  // 有 __end 才退场:最后 0.5s 收走;没有就一直停着
  const END = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const gOut = 1 - qeio(qlin(t, END - 0.5 / spd, 0.5 / spd));
  const ox = params.offsetX ?? 0, oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920, SH = vertical ? 1920 : 1080;
  const mirror = position === "right"; // 右侧:图缩到右边、讲解框在左边
  const light = params.theme !== "dark";
  const accRgb = qAccentRgb(accent);
  const ACC = qRgba(accRgb, 1);

  // 调色:原作米白纸 + 墨黑;dark 底色照同一套关系反过来
  const C = light
    ? { paper: "#F6F0E4", cell: "#FBF7EF", ink: "#1E1A16", ink2: "#5C5348", mute: "#9A8F80", line: "#D9CDB8", night: "#1D1915" }
    : { paper: "#1F1B17", cell: "#2A251F", ink: "#F3ECE0", ink2: "#B8AC9A", mute: "#8A8072", line: "#4A4137", night: "#0B0A08" };
  const D4 = { ink: "#F7EFE2", ink2: "#B8AC9A", rule: "#3B342C" };

  const list = parseCells(cells);
  const n = Math.max(1, list.length);
  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const startOf = (i: number) => (Number.isFinite(ts[i]) ? ts[i] : i * 2.5);
  const nextStart = (i: number) => (i < list.length - 1 ? startOf(i + 1) : Infinity);
  const dockT = (dockTimes ?? "").split("|").map((s) => parseFloat(s.trim()));
  const noteRows = (notes ?? "").split("\n").map((l) => l.split("|").map((s) => s.trim()).filter(Boolean));
  const step = (noteStepMs ?? 2400) / 1000;
  const docks = list.map((_, i) => (Number.isFinite(dockT[i]) && (noteRows[i]?.length ?? 0) > 0 ? dockT[i] : NaN));

  // ---- 几何(原作 1560×900 去掉轴标签后收紧留白) ----
  const cols = n === 1 ? 1 : 2, rows = n <= 2 ? 1 : 2;
  // 竖版:图的宽度被画面卡死(缩到约 0.64),格子加高 50px 用满上半屏的高度,给放大的一句话留位置
  const GX = 50, GY = 50, GAP = 20, CW = 695, CH = vertical ? 422 : 372;
  const GW = cols * CW + (cols - 1) * GAP, GH = rows * CH + (rows - 1) * GAP;
  const MW = GX * 2 + GW, MH = GY * 2 + GH;
  const cpos = (i: number) => ({ x: GX + (i % cols) * (CW + GAP), y: GY + Math.floor(i / cols) * (CH + GAP) });
  const darkIdx = n >= 2 ? n - 1 : -1; // 末格:墨色晕开、强调色光晕

  // 居中态(按设计会盖住人像)/ 让位态(横版:图在人脸线外侧,讲解框在另一侧;竖版:上半屏左右并排)
  const regionTop = vertical ? 60 : 0, regionH = vertical ? 620 : SH;
  // 卡片大小:躲脸/上半屏这些约束只按默认大小算,再乘用户拉的大小;出画(离边 48)按真实大小收住
  const fitW = (SW - 2 * Q_M) / MW, fitH = (SH - 2 * Q_M) / MH;
  const sC = Math.min(cardScale * Math.min(1, fitW, (vertical ? regionH : SH - 2 * Q_M) / MH), fitW, fitH);
  const xC = (SW - MW * sC) / 2, yC = vertical ? regionTop + (regionH - MH * sC) / 2 : (SH - MH * sC) / 2;
  // 竖版让位态不再左右并排(并排时图只剩 0.28 倍,格子字 17px 看不清):图原地淡出,讲解框占满宽度;框里有小格指示当前是第几格
  const dockW = vertical ? 0 : Math.min(600, Q_FACE_L - Q_M);
  const sL = vertical ? sC : Math.min(cardScale * Math.min(dockW / MW, fitH), fitW, fitH);
  const xL = vertical ? xC : mirror ? SW - Q_M - MW * sL : Q_M;
  const yL = vertical ? yC : (SH - MH * sL) / 2;
  const BW = vertical ? SW - 2 * Q_M : Math.min(560, SW - Q_M - Q_FACE_R);
  const boxX = vertical ? Q_M : mirror ? Q_M : SW - Q_M - BW;
  const boxCY = vertical ? regionTop + regionH / 2 : SH / 2;
  const boxMaxH = vertical ? regionH : SH - 2 * Q_M;

  // 拖动只平移(宽度锁住),只防出画:元素的最终位置留在离画面边 48px 以内
  const clampX = (x: number, w: number) => (w > SW - 2 * Q_M ? x : qcl(x + ox, Q_M, SW - Q_M - w) - ox);
  const clampY = (y: number, h: number) => (h > SH - 2 * Q_M ? y : qcl(y + oy, Q_M, SH - Q_M - h) - oy);

  // 当前活跃格、左移程度 L
  let active = -1;
  list.forEach((_, i) => { if (t >= startOf(i)) active = i; });
  let L = 0;
  list.forEach((_, i) => {
    const sh = docks[i];
    if (!Number.isFinite(sh) || t < sh || t >= nextStart(i)) return;
    const up = qeio(P(sh, 0, 0.8));
    const dn = i < list.length - 1 ? 1 - qeio(P(nextStart(i), -0.8, 0.8)) : 1;
    L = Math.max(L, Math.min(up, dn));
  });

  // 整图入场 + 位置
  const enter = qeo(P(0, 0.15, 0.9));
  const sBase = qmix(sC, sL, L);
  const breathe = Math.sin(El(0) * 0.9) * 3 * (1 - L);
  const s = sBase * qmix(0.94, 1, enter) * qmix(0.97, 1, gOut);
  const xB = clampX(qmix(xC, xL, L), MW * sBase);
  const yB = clampY(qmix(yC, yL, L), MH * sBase);
  const mx = xB + (1 - s / sBase) * MW * sBase / 2;
  const my = yB + (1 - enter) * 30 + breathe;

  // 把锚点框对齐到画面左上角(卡片缩放 / 锚点位置都抵掉),里面按画面像素排
  const Wp = SW / cardScale, Hp = SH / cardScale;
  const anchorX = position === "left" ? 120 : position === "right" ? SW / 2 - 120 - Wp / 2 : 0;
  const anchorY = vHalf ? 96 + Hp / 2 - SH / 2 : 0;

  // ---- 每格文字排版(先换行再缩,超出格高再整体收) ----
  const cellLay = list.map((c) => {
    const en = fitText(c.en, 42, CW - 150 - 110, 30, true);
    const note = fitText(c.sub, 26, CW - 150 - 46, 18, true, 1); // 小注只占一行,格高留给中文
    const zh = fitText(c.zh, 58, CW - 92, 44, false, 2, 0.04);
    // 竖版图缩到约 0.64 倍:一句话放大到 40(下限 38),屏幕上不小于 24px
    const say = vertical ? fitText(cjkGap(c.desc), 40, CW - 92, 38, false, 2, 0.03) : fitText(cjkGap(c.desc), 31, CW - 92, 30, false, 2, 0.03);
    const enY = 44, noteY = enY + en.lines.length * en.px * 1.15 + 8;
    const ruleY = Math.max(168, noteY + (c.sub ? note.lines.length * note.px * 1.3 : 0) + 36);
    const zhY = ruleY + 28, sayY = zhY + zh.lines.length * zh.px * 1.15 + 19;
    const bottom = sayY + (c.desc ? say.lines.length * say.px * 1.38 : 0);
    // 超出格高:只把下半块(中文名 + 一句话)以左上角为原点收小,标题区和图标不动
    const k = Math.min(1, (CH - 26 - zhY) / Math.max(1, bottom - zhY));
    return { en, note, zh, say, enY, noteY, ruleY, zhY, sayY, k };
  });

  // ---- 讲解框排版 ----
  const bIn = BW - 92;
  const boxLay = list.map((c, i) => {
    const pts = (noteRows[i] ?? []).map((p) => fitText(cjkGap(p), 34, bIn - 58, 30, false, 2, 0.02));
    const bEn = fitText(c.en, 34, bIn, 18, true);
    const bZh = fitText(c.zh, 56, bIn, 44, false, 2, 0.04);
    const h = 40 + 36 + 22 + (c.en ? bEn.lines.length * bEn.px * 1.3 : 0) + 4 + bZh.lines.length * bZh.px * 1.2 + 37
      + pts.reduce((a, p) => a + 22 + p.lines.length * p.px * 1.38, 0) + 44;
    const k1 = Math.min(1, boxMaxH / h); // 默认大小下的缩放(竖版上半屏线)
    return { pts, bEn, bZh, h, k1, k: Math.min(cardScale * k1, (SW - 2 * Q_M) / BW, (SH - 2 * Q_M) / h) };
  });

  const boxInk = bare ? "#FFFFFF" : C.ink, boxInk2 = bare ? "rgba(255,255,255,0.88)" : C.ink2;

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, width: Wp, height: Hp, pointerEvents: "none", textShadow: "none" }}
    >
      <div style={{ position: "absolute", left: -anchorX / cardScale, top: -anchorY / cardScale, width: SW, height: SH, transformOrigin: "0 0", transform: `scale(${(1 / cardScale).toFixed(5)})`, fontFamily: Q_CN, color: C.ink }}>
        {/* 整张图 */}
        <div
          style={{
            position: "absolute", left: 0, top: 0, width: MW, height: MH, transformOrigin: "0 0",
            transform: `translate(${mx.toFixed(2)}px,${my.toFixed(2)}px) scale(${s.toFixed(5)})`,
            opacity: enter * gOut * (vertical ? 1 - L : 1), pointerEvents: "auto", filter: bare ? BARE_SHADOW : undefined,
          }}
        >
          {!bare && (
            <div style={{ position: "absolute", inset: 0, background: C.paper, borderRadius: 30,
              boxShadow: light ? "0 30px 80px rgba(40,25,10,.28),0 4px 14px rgba(40,25,10,.14),inset 0 0 0 1px rgba(255,255,255,.6)" : "0 30px 80px rgba(0,0,0,.4),inset 0 0 0 1px rgba(255,255,255,.06)" }} />
          )}
          {/* 轴线 */}
          {cols === 2 && (
            <div style={{ position: "absolute", background: C.line, left: GX + CW + GAP / 2 - 1, top: GY - 30, width: 2, height: GH + 40,
              transformOrigin: "50% 0", transform: `scaleY(${qeio(P(0, 0.4, 0.9)).toFixed(4)})` }} />
          )}
          {rows === 2 && (
            <div style={{ position: "absolute", background: C.line, left: GX - 30, top: GY + CH + GAP / 2 - 1, height: 2, width: GW + 40,
              transformOrigin: "0 50%", transform: `scaleX(${qeio(P(0, 0.5, 0.9)).toFixed(4)})` }} />
          )}
          {list.map((c, i) => {
            const p = cpos(i), u = El(startOf(i)), lay = cellLay[i];
            const d4 = i === darkIdx;
            const isAct = i === active;
            const sp = qeo(P(0, 0.6 + i * 0.1, 0.5));
            const pin = qback(qlin(u, 0, 0.6));
            const dim = isAct ? 1 : qmix(1, bare ? 0.72 : 0.5, qeio(P(nextStart(i), 0, 0.6))); // 无底板时讲过的格少压一点,压在画面上还读得清
            const fr = qeio(qlin(u, 0.05, 0.9));
            const pulse = d4 ? (Math.sin(El(0) * 2.6) * 0.5 + 0.5) * qlin(u, 1.2, 0.6) : 0;
            const ink = d4 ? D4.ink : C.ink, ink2 = d4 ? D4.ink2 : C.ink2;
            return (
              <div key={i}>
                {/* 占位格 */}
                <div style={{ position: "absolute", left: p.x, top: p.y, width: CW, height: CH, border: `2px dashed ${C.line}`, borderRadius: 22,
                  boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: Q_EN, fontSize: 64, color: C.line,
                  opacity: sp * (1 - qlin(u, 0, 0.35)) }}>
                  {String(i + 1).padStart(2, "0")}
                </div>
                {/* 格子本体 */}
                <div style={{ position: "absolute", left: p.x, top: p.y, width: CW, height: CH, borderRadius: 22, boxSizing: "border-box",
                  background: C.cell, overflow: "hidden", transformOrigin: "50% 50%",
                  opacity: qlin(u, 0, 0.25) * dim, transform: `scale(${qmix(0.92, 1, pin).toFixed(4)})`,
                  boxShadow: d4 ? `0 0 0 ${(2 + pulse * 7).toFixed(2)}px ${qRgba(accRgb, 0.35 - pulse * 0.22)},0 18px 50px rgba(30,15,5,.35)` : undefined }}>
                  {d4 && (
                    <div style={{ position: "absolute", inset: 0, background: C.night, clipPath: `circle(${(qeio(qlin(u, 0, 0.75)) * 160).toFixed(2)}% at 100% 100%)` }} />
                  )}
                  <svg width={CW} height={CH} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: isAct ? 1 : qmix(1, 0, P(nextStart(i), 0, 0.6)) }}>
                    <rect x={1.5} y={1.5} width={CW - 3} height={CH - 3} rx={21} pathLength={1} fill="none" stroke={ACC} strokeWidth={3}
                      strokeDasharray="1 1" strokeDashoffset={1 - fr} />
                  </svg>
                  <div style={{ position: "absolute", inset: 0 }}>
                    <QuadIcon idx={i} cols={cols} rows={rows} u={u} t={t} stroke={d4 ? ACC : C.ink} acc={ACC} />
                    <div style={{ position: "absolute", right: 44, top: 34, fontFamily: Q_EN, fontSize: 30, letterSpacing: "0.06em", color: d4 ? ACC : C.mute, ...fadeUp(qeo(qlin(u, 0.2, 0.5)), 10) }}>
                      {String(i + 1).padStart(2, "0")}
                    </div>
                    <div style={{ position: "absolute", left: 0, top: 0, width: CW }}>
                      <div style={{ position: "absolute", left: 150, top: lay.enY, fontFamily: Q_EN, fontSize: lay.en.px, lineHeight: 1.15, color: ink, whiteSpace: "nowrap", ...fadeUp(qeo(qlin(u, 0.35, 0.55))) }}>
                        <Lines lines={lay.en.lines} />
                      </div>
                      {c.sub && (
                        <div style={{ position: "absolute", left: 150, top: lay.noteY, fontFamily: Q_EN, fontStyle: "italic", fontSize: lay.note.px, lineHeight: 1.3, color: ink2, whiteSpace: "nowrap", ...fadeUp(qeo(qlin(u, 0.5, 0.55))) }}>
                          <Lines lines={lay.note.lines} />
                        </div>
                      )}
                      <div style={{ position: "absolute", left: 46, top: lay.ruleY, height: 2, width: CW - 92, background: d4 ? D4.rule : C.line, transformOrigin: "0 50%", transform: `scaleX(${qeio(qlin(u, 0.55, 0.7)).toFixed(4)})` }} />
                      <div style={{ position: "absolute", left: 0, top: 0, width: CW, height: CH, transformOrigin: `46px ${lay.zhY}px`, transform: lay.k < 1 ? `scale(${lay.k.toFixed(4)})` : undefined }}>
                      <div style={{ position: "absolute", left: 46, top: lay.zhY, fontSize: lay.zh.px, lineHeight: 1.15, fontWeight: 600, letterSpacing: "0.04em", color: ink, whiteSpace: "nowrap", ...fadeUp(qeo(qlin(u, 0.65, 0.6)), 28) }}>
                        <Lines lines={lay.zh.lines} />
                      </div>
                      {c.desc && (
                        <div style={{ position: "absolute", left: 46, top: lay.sayY, fontSize: lay.say.px, lineHeight: 1.38, letterSpacing: "0.03em", color: ink2, whiteSpace: "pre", ...fadeUp(qeo(qlin(u, 0.85, 0.6))) }}>
                          <Lines lines={lay.say.lines} />
                        </div>
                      )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 讲解框 */}
        {list.map((c, i) => {
          const sh = docks[i];
          if (!Number.isFinite(sh)) return null;
          const inP = qeo(P(sh, 0.15, 0.65));
          const outP = i < list.length - 1 ? qeio(P(nextStart(i), -0.75, 0.5)) : 0;
          const v = Math.min(inP, 1 - outP) * gOut;
          if (v <= 0.001) return null;
          const lay = boxLay[i], d4 = i === darkIdx;
          const lu = El(sh);
          const pts = noteRows[i] ?? [];
          const last = pts.reduce((a, _, k) => (t >= sh + 0.5 / spd + k * step ? k : a), -1);
          const dir = mirror ? -1 : 1;
          const hB = lay.h * lay.k;
          const bx = clampX(vertical ? boxX + (BW * (lay.k1 - lay.k)) / 2 : boxX, BW * lay.k); // 竖版缩小时以默认框为中心
          const by = clampY(boxCY - hB / 2, hB) + hB / 2;
          const ink = d4 && !bare ? D4.ink : boxInk, ink2 = d4 && !bare ? D4.ink2 : boxInk2;
          const miniLine = bare ? "rgba(255,255,255,0.6)" : d4 ? "#4A4137" : C.line;
          return (
            <div key={i} style={{ position: "absolute", left: bx, top: by, width: BW, transformOrigin: mirror ? "0 0" : "0 0",
              transform: `translate(${(((1 - inP) * 90 + outP * 40) * dir).toFixed(2)}px,-50%) scale(${(qmix(0.96, 1, v) * lay.k).toFixed(4)})`,
              opacity: v, pointerEvents: "auto" }}>
              <div style={{ boxSizing: "border-box", padding: "40px 46px 44px", borderRadius: 28, color: ink,
                background: bare ? undefined : d4 ? C.night : C.paper,
                boxShadow: bare ? undefined : "0 26px 70px rgba(40,25,10,.28),0 3px 12px rgba(40,25,10,.14)",
                filter: bare ? BARE_SHADOW : undefined }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 22, height: 36 }}>
                  <div style={{ fontFamily: Q_EN, fontSize: 26, color: ACC, letterSpacing: "0.08em" }}>
                    {String(i + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols},16px)`, gap: 4 }}>
                    {Array.from({ length: cols * rows }, (_, k) => (
                      <span key={k} style={{ width: 16, height: 16, borderRadius: 4, boxSizing: "border-box", border: `2px solid ${k === i ? ACC : miniLine}`, background: k === i ? ACC : undefined, opacity: k < n ? 1 : 0.4 }} />
                    ))}
                  </div>
                </div>
                {c.en && (
                  <div style={{ fontFamily: Q_EN, fontSize: lay.bEn.px, lineHeight: 1.3, fontStyle: "italic", color: ink2, ...fadeUp(qeo(qlin(lu, 0.25, 0.5)), 14) }}>
                    <Lines lines={lay.bEn.lines} />
                  </div>
                )}
                <div style={{ fontSize: lay.bZh.px, lineHeight: 1.2, fontWeight: 600, letterSpacing: "0.04em", marginTop: 4, ...fadeUp(qeo(qlin(lu, 0.35, 0.5)), 18) }}>
                  <Lines lines={lay.bZh.lines} />
                </div>
                <div style={{ height: 3, background: ACC, margin: "24px 0 10px", transformOrigin: "0 50%", borderRadius: 2, transform: `scaleX(${qeio(qlin(lu, 0.4, 0.6)).toFixed(4)})` }} />
                {pts.map((_, k) => {
                  const p = qlin(t, sh + 0.5 / spd + k * step, 0.5 / spd);
                  const pl = lay.pts[k];
                  return (
                    <div key={k} style={{ display: "flex", alignItems: "flex-start", marginTop: 22, fontSize: pl.px, lineHeight: 1.38, letterSpacing: "0.02em",
                      opacity: qeo(p) * (k === last ? 1 : (bare ? 0.85 : 0.62) + (1 - (bare ? 0.85 : 0.62)) * (k > last ? 1 : 0)),
                      transform: `translateX(${((1 - qeo(p)) * 34 * dir).toFixed(2)}px)` }}>
                      <div style={{ flex: "0 0 40px", height: 40, margin: `${(pl.px * 1.38 - 40) / 2}px 18px 0 0`, borderRadius: "50%", background: ACC, color: "#fff",
                        fontFamily: Q_EN, fontSize: 24, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${qback(p).toFixed(4)})` }}>
                        {k + 1}
                      </div>
                      <div style={{ flex: 1, whiteSpace: "pre" }}>
                        <Lines lines={pl.lines} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** 醒目=垫底板 / 新动效·无底板时换成 QuadMapPlate(逐帧动画版);其余情况原卡原样 */
function QuadMap(props: EffectProps<QuadMapParams>) {
  return useEmph() === "plate" ? <QuadMapPlate {...props} /> : <QuadMapClassic {...props} />;
}

export const quadMapDef: EffectDef<QuadMapParams> = {
  id: "quad-map",
  vTier: "half",
  name: "QuadMap",
  description: "四象限图 · 纸面四宫格按卡点依次描边画出(末格黑底)",
  tags: ["生长描画", "逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    cells:
      "CELL ONE|italic side note|第一格中文名|每格按卡点描边画出\n" +
      "CELL TWO|draws on your cue|第二格中文名|讲到哪格 哪格出现\n" +
      "CELL THREE|icons are built in|第三格中文名|四个手绘图标自动配\n" +
      "CELL FOUR|auto dark|第四格中文名|末格自动黑底反白",
    times: "0.3|2.6|4.9|7.2",
    dockTimes: "",
    notes: "",
    noteStepMs: 2400,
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
    { key: "cells", label: "四格(一行一格:EN标题|EN小注|中文名|一句话)", type: "textarea", rows: 4 },
    { key: "times", label: "每格开画秒数(距卡片开始,| 分隔,卡点用)", type: "text" },
    { key: "dockTimes", label: "每格缩左开讲秒数(| 分隔,空 = 不运镜)", type: "text" },
    { key: "notes", label: "讲解条目(一行一格,格内 | 分隔)", type: "textarea", rows: 4 },
    { key: "noteStepMs", label: "讲解逐条间隔(卡点用)", type: "range", min: 500, max: 6000, step: 100, unit: "ms" },
    { key: "accent", label: "点缀色(瞳孔/问号)", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: QuadMap,
};

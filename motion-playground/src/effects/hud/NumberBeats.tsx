import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useElapsed } from "../useAnimation";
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
  GLASS_CONTROLS,
  GLASS_DEFAULTS,
  glassClass,
  glassVars,
} from "./accent";

export interface NumberBeatsParams {
  theme: "dark" | "light";
  position: "left" | "right" | "center";
  points: string; // "标题,一句话|标题,一句话"
  holdMs: number; // 每点停留
  loop: boolean;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
}

/** 巨大幽灵数字 01→02→03 切换,分点讲述 */
function NumberBeatsClassic({ params, playToken }: EffectProps<NumberBeatsParams>) {
  const { position, points, holdMs, loop, accent } = params;
  const elapsed = useElapsed(playToken, 120000);
  const list = points.split("|").map((p) => {
    const [title, sub] = p.split(",");
    return { title: (title ?? "").trim(), sub: (sub ?? "").trim() };
  });
  const raw = Math.floor(elapsed / holdMs);
  const idx = loop ? raw % list.length : Math.min(raw, list.length - 1);
  // 兜底:参数异常/挂载瞬间竞态时不崩,退回第一点
  const cur = list[idx] ?? list[0] ?? { title: "", sub: "" };

  return (
    <div
      className={`hud ${glassClass(params.glass)} nb is-live hud-anchor hud-anchor--${position}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
      // key 变化 → 文字重新触发滑入
      key={`beat-${idx}-${playToken}`}
    >
      <div data-fx-role="reading" className="nb-num-box">
        <div className="nb-num is-on">{String(idx + 1).padStart(2, "0")}</div>
      </div>
      <div data-fx-role="group" className="nb-texts">
        <div data-fx-role="label" className="nb-title">{cur.title}</div>
        <div className="nb-rule" />
        {cur.sub && <div data-fx-role="label" className="nb-sub">{cur.sub}</div>}
      </div>
    </div>
  );
}

/* ── 垫底板版「大数字分点」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   一张深色卡贯穿全程,只换里面的内容:序号像里程表一样滚到下一位(带回弹),橙色描边影子慢半拍跟着滚,
   整体轻微上下浮动 + 左上角暖光缓慢游走;顶部刻度条当前格拉长点亮、右上「02 / 03」;
   强调线每点重新划出;标题逐字从遮罩下升起、旧标题逐字上飘让位;说明从右滑入、左侧竖线点题;
   底部细线走这一点讲了多久。0 秒划开展开,有终点时最后 0.5 秒向右收走。
   切换时刻 = holdMs(参考作品 2.6 秒一点);loop 打开时讲完最后一点回到第一点(序号倒滚回 01)。
   全部画面是 t 的纯函数;只用行内样式,不依赖 hud.css */
const NB_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const NB_EXIT = 0.5; // 最后 0.5 秒收走
const NB_SAFE = 0.96; // 字宽是估算的,留一点余量
const NB_FACE_W = 1920 - 120 - 1220; // 横版左右锚点:卡宽不越过人脸线(左锚右缘 ≤ x700 / 右锚左缘 ≥ x1220)
const NB_BAND_W = 900; // 横版居中:挂到脸下方(y712–1060)的版宽
const NB_MARGIN = 48; // 出画底线:离画面边 48

const nbCl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const nbOCubic = (x: number) => 1 - Math.pow(1 - nbCl(x), 3);
const nbOQuart = (x: number) => 1 - Math.pow(1 - nbCl(x), 4);
const nbICubic = (x: number) => Math.pow(nbCl(x), 3);
const nbIOCubic = (x: number) => {
  x = nbCl(x);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const nbOBack = (x: number) => {
  x = nbCl(x);
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const nbLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const nbPad = (n: number) => (n < 10 ? "0" : "") + n;
const f2 = (x: number) => +x.toFixed(2);
const f4 = (x: number) => +x.toFixed(4);

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限 ── */
const nbIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const nbIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 估算字宽(em):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,其余 0.4 */
const nbEm = (c: string) => (nbIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const nbLineW = (cs: string[], fs: number, ls: number) => cs.reduce((w, c) => w + nbEm(c) * fs + ls, 0);
const nbTrim = (cs: string[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
/** 断成两行:不拆英文单词、行首不放标点,挑两行最均衡的位置(空格、标点后优先) */
function nbSplit2(cs: string[]): [string[], string[]] | null {
  const w = cs.map(nbEm);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    const cost = Math.max(acc, total - acc) * (a === " " || b === " " || /[，。、！？：；,.!?:;]/.test(a) ? 0.9 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (nbIsWord(a) && nbIsWord(b)) continue;
    if (/[，。、！？：；,.!?:;）)」』》]/.test(b)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [nbTrim(cs.slice(0, pick.at)), nbTrim(cs.slice(pick.at))] : null;
}
/** 兜底:下限字号两行还放不下,按宽度贪心折多行(英文单词整个挪到下一行,一行都放不下才硬拆) */
function nbGreedy(cs: string[], fs: number, ls: number, maxW: number) {
  const units: string[][] = [];
  cs.forEach((c, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && nbIsWord(cs[i - 1]) && nbIsWord(c)) last.push(c);
    else units.push([c]);
  });
  const lines: string[][] = [];
  let cur: string[] = [];
  units.forEach((u) => {
    if (cur.length && nbLineW([...cur, ...u], fs, ls) > maxW && (u.length > 1 ? nbLineW(u, fs, ls) <= maxW : true)) {
      lines.push(nbTrim(cur));
      cur = u[0] === " " ? [] : [...u];
    } else cur.push(...u);
  });
  if (cur.length) lines.push(nbTrim(cur));
  return lines.filter((l) => l.length);
}
/** 字号与断行:单行 oneMax→oneMin → 两行 twoMax→min → min 字号多行兜底 */
function nbFit(text: string, maxW: number, oneMax: number, oneMin: number, twoMax: number, min: number, ls: number) {
  const cs = nbTrim(Array.from(text));
  if (!cs.length) return { fs: oneMax, lines: [] as string[][] };
  for (let fs = oneMax; fs >= oneMin; fs--) if (nbLineW(cs, fs, ls) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? nbSplit2(cs) : null;
  if (two) for (let fs = twoMax; fs >= min; fs--) if (Math.max(nbLineW(two[0], fs, ls), nbLineW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: nbGreedy(cs, min, ls, maxW) };
}
type NbFit = ReturnType<typeof nbFit>;

/** 强调色 → rgb(每帧插值用)。跟色板走 */
function nbAccentRgb(accent: string): [number, number, number] {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#FF7A45";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const nbRgba = (c: [number, number, number], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** 两种版式:stack = 参考作品的竖排(序号在上、字在下);wide = 横版居中挂脸下方时的横排(序号在左、字在右) */
function nbLayout(list: { title: string; sub: string }[], wide: boolean, W: number, numFs: number) {
  const k = numFs / 236;
  const padL = wide ? 40 : 48;
  const padR = wide ? 40 : 44;
  const padT = wide ? 30 : 40;
  const ticksY = padT;
  const countTop = wide ? 22 : 30;
  const numY = padT + 6 + (wide ? 10 : 8);
  const rowH = 250 * k;
  const numW = 0.6 * numFs * 2 + 12 * k;
  const textX = wide ? padL + numW + 28 : padL;
  const textW = W - textX - padR;
  const titles: NbFit[] = list.map((p) => nbFit(p.title, textW * NB_SAFE, 72, 52, 60, 44, 1));
  const descs: NbFit[] = list.map((p) => nbFit(p.sub, textW * NB_SAFE, 32, 32, 32, 30, 0));
  const titleH = Math.max(0, ...titles.map((f) => f.lines.length * f.fs * 1.26));
  const descH = Math.max(0, ...descs.map((f) => f.lines.length * f.fs * 1.45));
  const descGap = wide ? 12 : 16;
  const textH = 4 + (wide ? 20 : 26) + titleH + (descH > 0 ? descGap + descH : 0);
  const ruleY = wide ? numY + Math.max(10, (rowH - textH) / 2) : numY + rowH + 14;
  const titleY = ruleY + 4 + (wide ? 20 : 26);
  const descY = titleY + titleH + descGap;
  const bottom = wide ? Math.max(numY + rowH, ruleY + textH) : titleY + titleH + (descH > 0 ? descGap + descH : 0);
  const timerY = bottom + (wide ? 22 : 30);
  const H = Math.round(timerY + 2 + (wide ? 30 : 40));
  return { padL, padR, ticksY, countTop, numX: padL - 8 * k, numY, rowH, k, textX, textW, titles, descs, ruleY, titleY, titleH, descY, descH, timerY, H };
}

function NumberBeatsPlate({ params, playToken }: EffectProps<NumberBeatsParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色卡身(底色/描边/投影)和左上角暖光,刻度、序号、强调线照留,灰字调亮
  const { position, points, holdMs, loop, accent } = params;
  const t0 = useCardElapsed(params as NumberBeatsParams & { __start?: number; __t?: number }, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string; centerOnStage?: boolean };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const spd = usePlateSpeed(); // 动画速度:每拍起点(holdMs 排程)秒数不动,每个动作本身按它加快
  const OUT = DUR - NB_EXIT / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  const te = t * spd; // 整卡进场/呼吸这类按卡内时间走的动作
  const acc = nbAccentRgb(accent);

  // 要点:「标题,一句话」用 | 分隔;说明里再出现的逗号照留
  const list = String(points ?? "")
    .split("|")
    .map((p) => {
      const [title, ...rest] = p.split(",");
      return { title: (title ?? "").trim(), sub: rest.join(",").trim() };
    })
    .filter((p, i, a) => p.title || p.sub || (i === 0 && a.length === 1));
  if (!list.length) list.push({ title: "", sub: "" });
  const N = list.length;
  const hold = Math.max(0.4, (Number(holdMs) || 2600) / 1000);

  // ── 版面尺寸:躲脸约束只按默认大小、默认位置(scale=1、offset=0)算;不出画按真实 scale / offset 算 ──
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const onStage = extra.centerOnStage === true; // 「换卡居中」交给 hud.css 的中心缩放
  const side = !onStage && (position === "left" || position === "right") ? position : "center";
  const wide = !vertical && side === "center" && !onStage; // 横版居中:挂到脸下方,改横排
  const vHalf = vertical && extra.vTier === "half"; // 竖版半让档:卡从 y96 往下挂(hud.css),只能用到 y700
  const frameW =
    side === "left" ? (SW - NB_MARGIN - 120 - ox) / s : side === "right" ? (SW - 120 + ox - NB_MARGIN) / s : (SW - 2 * NB_MARGIN - 2 * Math.abs(ox)) / s;
  const faceW = vertical || onStage ? Infinity : side === "center" ? NB_BAND_W : NB_FACE_W;
  const maxW = Math.min(faceW, frameW);
  let W: number;
  if (wide) {
    // 横排宽度跟着内容走:最长的标题(单行 72)/说明(32)摆得下就行
    const k0 = 168 / 236;
    const textX0 = 40 + 0.6 * 168 * 2 + 12 * k0 + 28;
    const nat = Math.max(320, ...list.map((p) => Math.max(nbLineW(Array.from(p.title), 72, 1), nbLineW(Array.from(p.sub), 32, 0)) / NB_SAFE));
    W = Math.round(Math.max(560, Math.min(textX0 + nat + 40, maxW)));
  } else W = Math.round(Math.max(360, Math.min(560, maxW)));
  // 高度上限:横版整屏 / 脸下方那条带(y712–1060) / 竖版半让区(y96–700);躲脸按 scale=1,出画按真实 scale
  const faceH = wide ? 1060 - 712 : vHalf ? 700 - 96 : Infinity;
  const frameH = wide
    ? (1060 - NB_MARGIN) / s
    : vHalf
      ? (1920 - NB_MARGIN - 96 - oy) / s
      : ((vertical ? 1920 : 1080) - 2 * NB_MARGIN - 2 * Math.abs(oy)) / s;
  const maxH = Math.min(faceH, frameH);
  // 放不下先把序号(装饰性的大字)往小压,再整卡等比缩小
  const numBase = wide ? 168 : 236;
  const numMin = wide ? 120 : 150;
  let numFs = numBase;
  let L = nbLayout(list, wide, W, numFs);
  while (L.H > maxH && numFs > numMin) {
    numFs = Math.max(numMin, numFs - 8);
    L = nbLayout(list, wide, W, numFs);
  }
  const H = L.H;
  const fit = Math.min(1, maxH / H, frameW / W);
  // 脸下方那档放大放不下时整块上移(scale=1 时恒为 712)
  const belowTop = Math.round(Math.min(712, 1060 - H * fit * s));
  const anchorFix: CSSProperties = wide
    ? ({ top: belowTop, bottom: "auto", ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 0" } as CSSProperties)
    : side === "right"
      ? { transformOrigin: vHalf ? "100% 0" : "100% 50%" } // 右锚从右边缘缩放:拉大只往左长;竖版半让档从上沿往下长
      : vHalf
        ? { transformOrigin: side === "left" ? "0 0" : "50% 0" }
        : {};

  // ── 时间:第 k 拍从 k·holdMs 开始;不循环时停在最后一点 ──
  const kRaw = Math.floor(t / hold);
  const k = loop ? kRaw : Math.min(kRaw, N - 1);
  const segStart = k * hold;
  let segEnd = !loop && k === N - 1 ? (fin ? OUT : segStart + hold) : (k + 1) * hold;
  if (fin) segEnd = Math.min(segEnd, OUT);
  if (segEnd <= segStart + 0.01) segEnd = segStart + hold;
  const cur = k % N;
  const prev = k > 0 ? (k - 1) % N : -1;
  const u = (t - segStart) * spd; // 本拍起点之后的动作秒数(按 1 倍速计)

  // 整卡进场 / 退场:clip 划开 + 位移;退场向右收走
  const eIn = nbOQuart(te / 0.6);
  const eOut = fin ? nbIOCubic(((t - OUT) * spd) / NB_EXIT) : 0;
  const cL = Math.max((1 - eIn) * 100, eOut * 100);
  // 慢呼吸的暖光
  const glowTf = `translate(${f2(Math.sin(te * 0.9) * 18)}px,${f2(Math.cos(te * 0.7) * 14)}px) scale(${f4(1 + Math.sin(te * 1.3) * 0.06)})`;

  // 序号滚轮:上一个数 → 下一个数,带一点回弹;描边影子慢半拍
  let v: number;
  let vg: number;
  if (k === 0) {
    v = nbLerp(0, 1, nbOBack((te - 0.05) / 0.7));
    vg = nbLerp(0, 1, nbOBack((te - 0.15) / 0.75));
  } else {
    const from = prev + 1;
    v = nbLerp(from, cur + 1, nbOBack(u / 0.6));
    vg = nbLerp(from, cur + 1, nbOBack((u - 0.09) / 0.65));
  }
  const bob = Math.sin(te * 1.7) * 3;
  const MAXV = N + 1;
  const numFsK = numFs;
  const DIGIT_H = 230 * L.k;

  // 强调线:每点重新划出
  const ruleK = nbOCubic((u - (k === 0 ? 0.3 : 0.1)) / 0.5);
  // 底部计时细线:这一点讲了多久
  const segP = nbCl((t - segStart) / (segEnd - segStart));

  const digitCol = (val: number, tens: boolean, dy: number) => (
    <div style={{ display: "flex", flexDirection: "column", transform: `translateY(${f2(-(tens ? Math.floor(val / 10 + 1e-6) : val) * DIGIT_H + dy)}px)` }}>
      {Array.from({ length: MAXV + 1 }, (_, n) => (
        <span key={n} style={{ display: "block", height: DIGIT_H, width: "0.6em", textAlign: "center" }}>
          {tens ? Math.floor(n / 10) % 10 : n % 10}
        </span>
      ))}
    </div>
  );
  const numStyle: CSSProperties = {
    position: "absolute", left: 0, top: 0, display: "flex", height: L.rowH, paddingTop: 10 * L.k, boxSizing: "border-box",
    fontSize: numFsK, lineHeight: `${DIGIT_H}px`, fontWeight: 800, letterSpacing: -10 * L.k, fontVariantNumeric: "tabular-nums",
  };

  // 标题 & 说明:当前点进场,上一点(切换后 0.6s 内)出场
  const slot = (i: number, out: boolean) => {
    const T = L.titles[i];
    const D = L.descs[i];
    const ui = k === 0 ? te - 0.22 : u - 0.14; // 进场之后的动作秒数
    if (!out && ui < -0.001) return null;
    if (out && u >= 0.6) return null;
    const nc = T.lines.reduce((a, l) => a + l.length, 0);
    let ci = 0;
    let dOp: number;
    let dx: number;
    let hl: number;
    if (out) {
      const dq = nbICubic(u / 0.24);
      dOp = 1 - dq;
      dx = -dq * 24;
      hl = 1 - nbICubic(u / 0.2);
    } else {
      const dp = nbOCubic((ui - 0.18 - nc * 0.03) / 0.5);
      dOp = dp;
      dx = (1 - dp) * 28;
      hl = nbOCubic((ui - 0.1) / 0.4);
    }
    return (
      <div key={out ? "out" : "in"}>
        <div
          data-fx-role="label"
          style={{
            position: "absolute", left: L.textX, top: L.titleY, width: L.textW, fontSize: T.fs, lineHeight: 1.18,
            fontWeight: 700, letterSpacing: 1, color: "#fff", whiteSpace: "nowrap",
          }}
        >
          {T.lines.map((line, li) => (
            <div key={li} style={{ height: T.fs * 1.26 }}>
              {line.map((c, j) => {
                const n = ci++;
                let y: number;
                let op: number;
                if (out) {
                  const q = nbICubic((u - n * 0.02) / 0.26);
                  y = -q * 110;
                  op = 1 - q;
                } else {
                  const p = nbOCubic((ui - n * 0.045) / 0.5);
                  y = (1 - p) * 110;
                  op = p;
                }
                return (
                  <span key={j} style={{ display: "inline-block", overflow: "hidden", paddingBottom: "0.08em", verticalAlign: "top" }}>
                    <span style={{ display: "inline-block", whiteSpace: "pre", transform: `translateY(${f2(y)}%)`, opacity: f4(op) }}>{c}</span>
                  </span>
                );
              })}
            </div>
          ))}
        </div>
        {D.lines.length > 0 && (
          <div
            data-fx-role="excerpt"
            style={{
              position: "absolute", left: L.textX, top: L.descY, width: L.textW, fontSize: D.fs, lineHeight: 1.45, fontWeight: 400,
              color: `rgba(255,255,255,${bare ? 0.9 : 0.8})`, whiteSpace: "nowrap", opacity: f4(dOp), transform: `translateX(${f2(dx)}px)`,
            }}
          >
            <span
              style={{
                position: "absolute", left: -16, top: D.fs * 0.2, width: 3, height: D.fs * 1.05, borderRadius: 2,
                background: nbRgba(acc, 0.9), transformOrigin: "50% 50%", transform: `scaleY(${f4(hl)})`,
              }}
            />
            {D.lines.map((line, li) => (
              <div key={li} style={{ whiteSpace: "pre" }}>{line.join("")}</div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className={`hud nbx hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...anchorFix }}
    >
      {/* 外框按缩放后的版面占位,锚点不随动画漂 */}
      <div style={{ position: "relative", width: W * fit, height: H * fit, flex: "none" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "0 0", transform: fit < 1 ? `scale(${f4(fit)})` : undefined }}>
          <div
            data-fx-role="group"
            style={{
              position: "absolute", inset: 0, color: "#fff", fontFamily: NB_FONT, WebkitFontSmoothing: "antialiased",
              clipPath: cL > 0.01 ? `inset(-100px -100px -100px ${f2(cL)}%)` : "none",
              transform: `translateX(${f2((1 - eIn) * 50 + eOut * 70)}px)`,
              opacity: f4(1 - eOut * 0.6),
            }}
          >
            {!bare && (
              <div
                style={{
                  position: "absolute", inset: 0, borderRadius: 30, overflow: "hidden", boxSizing: "border-box",
                  background: "linear-gradient(160deg, rgba(28,30,38,0.80) 0%, rgba(12,13,18,0.74) 100%)",
                  border: "1px solid rgba(255,255,255,0.10)",
                  boxShadow: "0 24px 60px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.08)",
                }}
              >
                <div
                  style={{
                    position: "absolute", left: -40, top: -60, width: 420, height: 420, borderRadius: "50%", pointerEvents: "none",
                    background: `radial-gradient(circle, ${nbRgba(acc, 0.3)} 0%, ${nbRgba(acc, 0)} 65%)`, transform: glowTf,
                  }}
                />
              </div>
            )}
            <div style={{ position: "absolute", inset: 0, filter: bare ? BARE_SHADOW : undefined }}>
              {/* 刻度条:当前那格拉长并点亮 */}
              <div style={{ position: "absolute", left: L.padL, top: L.ticksY, height: 6, display: "flex", gap: 8, alignItems: "center" }}>
                {list.map((_, i) => {
                  const on = i === cur ? nbOCubic(u / 0.5) : 0;
                  const was = i === prev && prev !== cur ? 1 - nbOCubic(u / 0.5) : 0;
                  const a = Math.max(on, was);
                  const col = a > 0.01 ? `rgb(${[0, 1, 2].map((c) => Math.round(nbLerp(255, acc[c], a))).join(",")})` : "#fff";
                  return (
                    <div
                      key={i}
                      style={{
                        height: 4, borderRadius: 2, width: f2(nbLerp(22, 60, a)), background: col,
                        opacity: f4(i < cur ? nbLerp(0.55, 1, was) : i === cur ? nbLerp(0.25, 1, on) : 0.22),
                      }}
                    />
                  );
                })}
              </div>
              <div
                style={{
                  position: "absolute", right: L.padR, top: L.countTop, fontSize: 22, letterSpacing: 2, fontWeight: 500,
                  color: `rgba(255,255,255,${bare ? 0.88 : 0.5})`, fontVariantNumeric: "tabular-nums", lineHeight: 1.2, whiteSpace: "nowrap",
                }}
              >
                {nbPad(cur + 1)} / {nbPad(N)}
              </div>
              {/* 序号:白色实心 + 强调色描边影子错位慢半拍 */}
              <div data-fx-role="reading" style={{ position: "absolute", left: L.numX, top: L.numY, width: W - L.numX, height: L.rowH, overflow: "hidden" }}>
                <div
                  style={{
                    ...numStyle, color: "transparent", WebkitTextStroke: `2px ${nbRgba(acc, 0.9)}`,
                    transform: `translateX(${f2((12 + Math.sin(te * 1.1) * 2) * L.k)}px)`,
                  }}
                >
                  {digitCol(vg, true, bob + 10 * L.k)}
                  {digitCol(vg, false, bob + 10 * L.k)}
                </div>
                <div style={{ ...numStyle, color: "#fff", textShadow: "0 8px 30px rgba(0,0,0,0.25)" }}>
                  {digitCol(v, true, bob)}
                  {digitCol(v, false, bob)}
                </div>
              </div>
              <div
                style={{
                  position: "absolute", left: L.textX, top: L.ruleY, width: 88, height: 4, borderRadius: 2, background: nbRgba(acc, 1),
                  transformOrigin: "left center", transform: `scaleX(${f4(ruleK)})`, boxShadow: `0 0 18px ${nbRgba(acc, 0.7)}`,
                }}
              />
              {prev >= 0 && slot(prev, true)}
              {slot(cur, false)}
              <div
                style={{
                  position: "absolute", left: L.padL, top: L.timerY, width: W - L.padL - L.padR, height: 2, borderRadius: 1,
                  background: "rgba(255,255,255,0.14)", overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%", width: "100%", transformOrigin: "left center", transform: `scaleX(${f4(segP)})`,
                    background: `linear-gradient(90deg, ${nbRgba(acc, 0.4)}, ${nbRgba(acc, 1)})`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板/无底板时换成 NumberBeatsPlate(逐帧动画版);其余情况原卡原样 */
function NumberBeats(props: EffectProps<NumberBeatsParams>) {
  return useEmph() === "plate" ? <NumberBeatsPlate {...props} /> : <NumberBeatsClassic {...props} />;
}

export const numberBeatsDef: EffectDef<NumberBeatsParams> = {
  id: "number-beats",
  name: "NumberBeats",
  description: "大数字分点 · 幽灵数字切换讲要点",
  tags: ["翻转轮换"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "right",
    points:
      "第一点,大数字滚出编号,短句跟上|第二点,每一条卡在你开口的瞬间|第三点,三条讲完正好收束",
    holdMs: 2600,
    loop: false,
    accent: "blue",
    ...GLASS_DEFAULTS,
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
    { key: "points", label: "要点(标题,一句话 用 | 分隔)", type: "text" },
    { key: "holdMs", label: "每点停留", type: "range", min: 1200, max: 6000, step: 200, unit: "ms" },
    { key: "loop", label: "循环播放", type: "toggle" },
    { key: "accent", label: "数字颜色", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
  ],
  Component: NumberBeats,
};

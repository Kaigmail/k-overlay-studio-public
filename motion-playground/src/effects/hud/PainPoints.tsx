import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_SWATCH,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface PainPointsParams {
  stepMs?: number;
  theme: "dark" | "light";
  position: "left" | "right";
  kicker: string; // 共鸣设问 / 小标签
  pains: string; // 痛点,用 | 分隔
  result: string; // 扎心后果
  mark: string; // ✕ 标记色
  resAccent: string; // 后果强调色
  offsetX?: number;
  offsetY?: number;
}

const STAGGER = 180;

function PainPointsClassic({ params, playToken }: EffectProps<PainPointsParams>) {
  const { theme, position, kicker, pains, result, mark, resAccent } = params;
  void theme;
  const entered = useEnter(playToken);
  const list = pains.split("|").map((p) => p.trim()).filter(Boolean);
  const dx = position === "right" ? "22px" : "-22px";

  return (
    <div
      data-fx-role="group" className={`hud pn hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{
        ["--pn-mark" as string]: ACCENT_VAR[mark],
        ["--pn-res" as string]: ACCENT_VAR[resAccent],
        ["--pn-dx" as string]: dx,
        ...offsetVars(params),
      }}
    >
      {kicker && <div className="pn-kicker hud-fade" data-small-text="kicker">{kicker}</div>}

      {list.map((pain, i) => (
        <div data-fx-role="item" className="pn-item" key={i} style={{ transitionDelay: `${i * (params.stepMs ?? STAGGER)}ms` }}>
          <span className="pn-x">✕</span>
          <span>{pain}</span>
        </div>
      ))}

      {result && (
        <>
          <div className="pn-rule" style={{ transitionDelay: `${list.length * (params.stepMs ?? STAGGER)}ms` }} />
          <div
            data-fx-role="item" className="pn-result"
            style={{ transitionDelay: `${list.length * (params.stepMs ?? STAGGER) + 120}ms` }}
          >
            <span data-fx-role="connector" className="pn-arrow">→</span>
            {result}
          </div>
        </>
      )}
    </div>
  );
}

/* ── 垫底板版「痛点清单」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   深色面板弹入,高度跟着每条痛点「长」出来,左侧色条同步延伸 → 设问逐字带模糊浮起、问号单独弹入轻摆
   → 每条痛点:先描圆圈再两笔划出 ✕(弹性旋转回弹)、字逐字浮起;新的一条进来时上一条退成灰白,
   当前这条的 ✕ 呼吸发光;右上计数 1/N 跳一下 → 分隔线划开、箭头描出、后果句重点词放大落位 + 淡色底条。
   有 __end 时最后 0.4s 模糊淡出收走。全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css。
   通用化:标题、痛点(条数不限)、后果句全来自参数;「空格前」= 弱读的引子,「空格后」= 重读的主体。 */
const PP = {
  W: 560, // 参考作品面板宽
  padL: 44, padR: 44,
  titleTop: 34, titleFs: 32, titleLH: 45,
  rowY0: 112, rowH: 64, rowGap: 18, markS: 44, markGap: 22, rowFs: 44,
  arrowW: 70, leadFs: 32, leadLH: 50, hitFs: 56, resH: 80,
  OUTLEN: 0.4, // brief:最后 0.4 秒收走
};
const P_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const P_FACE_X = 700; // 横版人脸左缘约 720,卡不越过这条线(右锚点对称)
const P_V_MARGIN = 48; // 竖版左右 / 拖动后离画面边至少留的边
const P_SAFE = 0.96; // 字宽是估算的,留一点余量

const pClamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
/** 参考作品的 prog(t, 起点, 时长) */
const pProg = (t: number, s: number, d: number) => pClamp((t - s) / d);
const pOut = (x: number) => 1 - Math.pow(1 - x, 3);
const pInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const pBack = (x: number) => { const c = 1.7, c3 = c + 1; return 1 + c3 * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
/** 阻尼弹簧 0→1 */
const pSpring = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(10 * x));
const pLerp = (a: number, b: number, k: number) => a + (b - a) * k;

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限(同 TermCard 的写法) ── */
type PChar = { c: string; key: boolean };
const pIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const pIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const P_PUNCT = /[，。、！？：；,.!?:;）)」』》]/;
/** 估算字宽(em):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,其余 0.4 */
const pEm = (c: string) => (pIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const pLineW = (cs: PChar[], fs: number, ls: number) => cs.reduce((w, ch) => w + (pEm(ch.c) + ls) * fs, 0);
const pTrim = (cs: PChar[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a].c === " ") a++;
  while (b > a && cs[b - 1].c === " ") b--;
  return cs.slice(a, b);
};
/** 断成两行:不拆英文单词、行首不放标点;引子/主体交界、空格、标点后面是最自然的断点;挑两行最均衡的位置 */
function pSplit2(cs: PChar[]): [PChar[], PChar[]] | null {
  const w = cs.map((ch) => pEm(ch.c));
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1].c;
    const b = cs[i].c;
    const cost = Math.max(acc, total - acc) * (a === " " || b === " " ? 0.97 : 1) * (cs[i - 1].key !== cs[i].key ? 0.8 : 1) * (P_PUNCT.test(a) ? 0.85 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (pIsWord(a) && pIsWord(b)) continue;
    if (P_PUNCT.test(b)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  if (!pick) return null;
  return [pTrim(cs.slice(0, pick.at)), pTrim(cs.slice(pick.at))];
}
/** 兜底:下限字号两行还放不下,按宽度贪心折成多行(英文单词整个挪到下一行,一行都放不下才硬拆) */
function pGreedy(cs: PChar[], fs: number, ls: number, maxW: number) {
  const units: PChar[][] = [];
  cs.forEach((ch, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && pIsWord(cs[i - 1].c) && pIsWord(ch.c)) last.push(ch);
    else units.push([ch]);
  });
  const lines: PChar[][] = [];
  let cur: PChar[] = [];
  const pushChar = (ch: PChar) => {
    if (cur.length && pLineW([...cur, ch], fs, ls) > maxW) {
      lines.push(pTrim(cur));
      cur = ch.c === " " ? [] : [ch];
    } else cur.push(ch);
  };
  units.forEach((u) => {
    if (u.length > 1 && cur.length && pLineW([...cur, ...u], fs, ls) > maxW && pLineW(u, fs, ls) <= maxW) {
      lines.push(pTrim(cur));
      cur = [...u];
    } else u.forEach(pushChar);
  });
  if (cur.length) lines.push(pTrim(cur));
  return lines.filter((l) => l.length);
}
/** 定字号和断行:单行原字号 → 两行(从原字号往下缩到 min) → min 字号多行兜底 */
function pFit(cs: PChar[], maxW: number, base: number, min: number, ls: number) {
  if (pLineW(cs, base, ls) <= maxW) return { fs: base, lines: [cs] };
  const two = cs.length >= 2 ? pSplit2(cs) : null;
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(pLineW(two[0], fs, ls), pLineW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: pGreedy(cs, min, ls, maxW) };
}
/** 单行放得下时的最大字号(base → min);放不下返回 null */
function pFitOne(cs: PChar[], maxW: number, base: number, min: number, ls: number) {
  for (let fs = base; fs >= min; fs--) if (pLineW(cs, fs, ls) <= maxW) return fs;
  return null;
}
/** 「引子 主体」:第一个空格前是弱读的引子(细一档、半透明),后面是重读的主体;没有空格就整句是主体 */
function pLeadMain(s: string): { lead: PChar[]; main: PChar[] } {
  const str = s.trim();
  const at = str.search(/\s/);
  if (at <= 0) return { lead: [], main: Array.from(str).map((c) => ({ c, key: true })) };
  return {
    lead: Array.from(str.slice(0, at)).map((c) => ({ c, key: false })),
    main: Array.from(str.slice(at).trim()).map((c) => ({ c, key: true })),
  };
}

/** 卡片(缩放前)最大宽:横版不越过人脸线,竖版不出画;人脸线只按默认位置(offsetX=0)算,拖开后卡宽锁住只防出画 */
function pMaxWidth(ratio: string, position: string, scale: number, ox: number) {
  const SW = ratio === "v" ? 1080 : 1920;
  const face = ratio === "v" ? P_V_MARGIN : SW - P_FACE_X;
  // 横版人脸线也只按默认大小(scale=1)算:拉大就真的变大;出画约束用真实 scale / offset
  return Math.min(pWidthWithin(SW, position, ratio === "v" ? scale : 1, 0, face), pWidthWithin(SW, position, scale, ox, P_V_MARGIN));
}
/** 卡的远端边不越过离画面边 limit 的那条线时,允许的最大宽 */
function pWidthWithin(SW: number, position: string, scale: number, ox: number, limit: number) {
  const edge = 120; // .hud-anchor 左右锚点离边 120px
  const s = Math.max(0.2, scale);
  if (position !== "right") return (SW - limit - edge - ox) / s; // 左锚点:缩放原点在左边
  // 右锚点:从右边缘缩放(根元素 transformOrigin right),右缘固定 SW−120+ox,左缘 = 右缘 − W·s
  return (SW - edge + ox - limit) / s;
}

/** 强调色 → rgb(逐帧插值用)。亮粉照参考作品用 #ff4fa3 */
function pRgb(accent: string): [number, number, number] {
  const hex = accent === "pink" ? "#ff4fa3" : /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#ff4fa3";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const pRgba = (c: [number, number, number], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** 参考作品的 revealChars:逐字带模糊浮起 */
function pCharStyle(t: number, start: number, dur: number, dy: number): CSSProperties {
  const p = pProg(t, start, dur);
  const e = pOut(p);
  return {
    display: "inline-block", whiteSpace: "pre", opacity: e,
    transform: `translateY(${((1 - e) * dy).toFixed(2)}px)`,
    filter: p < 1 ? `blur(${((1 - e) * 6).toFixed(2)}px)` : "none",
  };
}

function PainPointsPlate({ params, playToken }: EffectProps<PainPointsParams>) {
  // 新动效·无底板:去掉深色面板(底色、投影、描边)和角落的辉光;色条、✕、分隔线、后果底条是内容,保留
  const bare = usePlateBare();
  const { position, kicker, pains, result, mark, resAccent } = params;
  const t0 = useCardElapsed(params as PainPointsParams & { __start?: number; __t?: number }, playToken);
  const spd = usePlateSpeed(); // 动画速度:每条痛点出现的秒数(stepMs)不动,每个动作本身按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.4s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const t = Math.max(0, Math.min(DUR, t0));
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => pProg(t, a + o / spd, d / spd);
  const CS = (a: number, o: number, d: number, dy: number) => pCharStyle(t, a + o / spd, d / spd, dy);
  const mk = pRgb(mark);
  const rs = pRgb(resAccent);
  const ink = "#f6f3f7";

  // ── 宽度:安全区 ──
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const maxW = pMaxWidth(vertical ? "v" : "h", position, cardScale, params.offsetX ?? 0) * P_SAFE;
  const W = Math.round(Math.max(320, Math.min(PP.W, maxW)));
  const inner = W - PP.padL - PP.padR;

  // ── 时间:第 i 条在 i × 间隔 出现(第一条照原作 0.22s);三条出齐后分隔线,再 0.1s 后果句 ──
  const list = pains.split("|").map((p) => p.trim()).filter(Boolean);
  const n = list.length;
  const step = Math.max(0, (params.stepMs ?? 180) / 1000);
  const starts = list.map((_, i) => (i === 0 ? 0.22 : Math.max(i * step, 0.22 + i * 0.15)));
  const DIV_T = n ? Math.max(n * step, starts[n - 1] + 0.6) : 0.6;
  const RES_T = DIV_T + 0.1;
  const EXIT_T = DUR - PP.OUTLEN / spd;

  // ── 标题(设问):末尾问号单独弹入 ──
  const kick = (kicker ?? "").trim();
  const qm = /[?？]$/.test(kick) ? kick.slice(-1) : "";
  const titleCs: PChar[] = Array.from(qm ? kick.slice(0, -1) : kick).map((c) => ({ c, key: false }));
  const cntText = `${n} / ${n}`;
  const counterW = n ? cntText.length * 14 + 8 : 0;
  // 标题是一行小设问:先单行缩到 24px,还放不下才换行
  const titleAll: PChar[] = [...titleCs, ...(qm ? [{ c: qm, key: false }] : [])];
  const titleAvail = W - PP.padL - 36 - counterW - 20;
  const titleOne = pFitOne(titleAll, titleAvail, PP.titleFs, 24, 2 / PP.titleFs);
  const titleFit = titleOne ? { fs: titleOne, lines: [titleAll] } : pFit(titleAll, titleAvail, PP.titleFs, 24, 2 / PP.titleFs);
  const titleLines = titleCs.length || qm ? titleFit.lines.length : 1;
  const rowY0 = PP.rowY0 + (titleLines - 1) * PP.titleLH * (titleFit.fs / PP.titleFs);

  // ── 每条痛点 ──
  // 所有条目共用一个字号:每条要么一行放下,要么在「引子 / 主体」交界断成两行(不拆重点词);
  // 字号从 44 往下找到都放得下为止(不低于 30);30 还不行的那条才按普通规则断行
  const rowAvail = inner - PP.markS - PP.markGap;
  const rowLS = 1 / PP.rowFs;
  const parts = list.map((s) => {
    const { lead, main } = pLeadMain(s);
    return { lead, main, cs: lead.length ? [...lead, { c: " ", key: false }, ...main] : main };
  });
  const rowFitAt = (p: (typeof parts)[number], fs: number) =>
    pLineW(p.cs, fs, rowLS) <= rowAvail ? { fs, lines: [p.cs] }
      : p.lead.length && Math.max(pLineW(p.lead, fs, rowLS), pLineW(p.main, fs, rowLS)) <= rowAvail ? { fs, lines: [p.lead, p.main] }
      : null;
  let rowFs = PP.rowFs;
  while (rowFs > 30 && parts.some((p) => !rowFitAt(p, rowFs))) rowFs--;
  let y = rowY0;
  const rows = parts.map((p) => {
    const fit = rowFitAt(p, rowFs) ?? pFit(p.cs, rowAvail, 30, 30, rowLS);
    const lineH = fit.lines.length === 1 ? PP.rowH : Math.round(fit.fs * 1.3);
    const h = lineH * fit.lines.length;
    const top = y;
    y += h + PP.rowGap;
    return { fit, lineH, h, top, slot: h + PP.rowGap, markS: Math.round(PP.markS * Math.max(0.8, fit.fs / PP.rowFs)) };
  });
  const rowsEnd = y;
  const hBase = n ? rowY0 + rows[0].slot + 18 : rowY0;
  const preH = rowsEnd + 18;
  const DIV_Y = rowsEnd + 10;
  const RES_Y = DIV_Y + 22;

  // ── 后果句:一行放得下就照原作一行(箭头 + 引子 + 重点词);放不下就引子一行、重点词下一行 ──
  const res = pLeadMain(result ?? "");
  const hasRes = res.main.length > 0;
  const hitLS = 3 / PP.hitFs;
  const oneLine = PP.arrowW + (res.lead.length ? pLineW(res.lead, PP.leadFs, 0) + 14 : 0) + pLineW(res.main, PP.hitFs, hitLS) <= inner;
  const leadFit = res.lead.length ? (oneLine ? { fs: PP.leadFs, lines: [res.lead] } : pFit(res.lead, inner - PP.arrowW, PP.leadFs, 30, 0)) : null;
  // 重点词尽量不拆:单独一行先缩到 44px,还放不下才断行
  const hitOne = oneLine ? PP.hitFs : pFitOne(res.main, inner - PP.arrowW, PP.hitFs, 44, hitLS);
  const hitFit = hitOne ? { fs: hitOne, lines: [res.main] } : pFit(res.main, inner - PP.arrowW, PP.hitFs, 44, hitLS);
  const hitLH = Math.round(hitFit.fs * 1.25);
  const resH = oneLine ? PP.resH : (leadFit ? leadFit.lines.length * PP.leadLH : 0) + hitFit.lines.length * hitLH + 8;
  const firstLineH = oneLine ? PP.resH : leadFit ? PP.leadLH : hitLH;
  const H = Math.round(hasRes ? RES_Y + resH + 26 : preH);

  // 竖直方向不出画:卡太高时先整体挪回画内,还放不下再整体缩小
  const sy = cardScale;
  const vTop = vertical && (extra.vTier ?? "still") === "half"; // 竖版半让档从顶部挂(top 96),其余锚点竖直居中
  const anchorCy = vTop ? 96 + (params.offsetY ?? 0) + H / 2 : (vertical ? 960 : 540) + (params.offsetY ?? 0);
  const stageH = vertical ? 1920 : 1080;
  const room = stageH - 48;
  const fitZ = H * sy > room ? room / (H * sy) : 1;
  const halfH = (H * sy * fitZ) / 2;
  const shiftY = anchorCy - halfH < 24 ? 24 - (anchorCy - halfH) : anchorCy + halfH > stageH - 24 ? stageH - 24 - (anchorCy + halfH) : 0;

  // ── 面板:高度跟着每条痛点长出来 ──
  let h = hBase;
  for (let i = 1; i < n; i++) h += rows[i].slot * pInOut(P(starts[i], -0.05, 0.35));
  if (hasRes) h += (H - preH) * pInOut(P(DIV_T, -0.04, 0.35));

  const pin = P(0, 0, 0.45);
  const pout = fin ? pInOut(pProg(t, EXIT_T, PP.OUTLEN / spd)) : 0;
  const sIn = pSpring(pin);
  const op = pOut(P(0, 0, 0.25)) * (1 - pout);
  const tx = (1 - sIn) * 36 + pout * 48;
  const sc = pLerp(0.94, 1, sIn) - 0.03 * pout;
  const panelFilter = [bare ? BARE_SHADOW : "", pout > 0 ? `blur(${(pout * 6).toFixed(2)}px)` : ""].filter(Boolean).join(" ") || "none";

  // 呼吸辉光 + 色条
  const breath = 0.5 + 0.5 * Math.sin(t * spd * 2.2);
  const drift = Math.min(t * spd, 9) * 22; // 原作辉光一路往下漂;长卡封顶,免得漂出面板
  const railH = Math.max(0, h - 60) * pOut(P(0, 0.05, 0.6));

  // 标题:逐字浮起;问号在最后一个字之后弹入并轻摆
  const qStart = Math.max(0.36, 0.08 + titleCs.length * 0.035 + 0.035);
  const qp = P(0, qStart, 0.4);

  // 计数:当前第几条,换条时数字跳一下;后果句出来后退到一边
  let active = 1;
  starts.forEach((s, i) => { if (i > 0 && t >= s) active = i + 1; });
  let bump = 0;
  for (let k = 1; k < n; k++) { const bp = P(starts[k], 0, 0.3); if (bp > 0 && bp < 1) bump = Math.sin(bp * Math.PI); }
  const cntOp = P(0, 0.3, 0.3) * (1 - (hasRes ? pOut(P(DIV_T, 0, 0.2)) * 0.6 : 0));

  // 后果句(按原作正常节奏:箭头描出、引子浮起、重点词放大回弹落位、底条划出)
  const rp = P(RES_T, 0, 0.45);
  const shaft = pOut(P(RES_T, 0, 0.25));
  const head = pOut(P(RES_T, 0.12, 0.25));
  const hlK = pOut(P(RES_T, 0.2, 0.35));
  const dp = pInOut(P(DIV_T, 0, 0.4));
  const dimRgb = bare ? [214, 210, 218] : [170, 165, 175]; // 无底板时退场的灰白调亮,花画面上也读得清
  const leadInk = bare ? "rgba(246,243,247,0.9)" : "rgba(246,243,247,0.78)";

  let tIdx = 0;
  let leadIdx = 0;
  let hitIdx = 0;
  const hitScale = hitFit.fs / PP.hitFs;
  const renderHitLine = (line: PChar[], li: number) => (
    <span key={li} style={{ position: "relative", display: "inline-block", whiteSpace: "pre", fontSize: hitFit.fs, fontWeight: 800, color: pRgba(rs, 1), letterSpacing: `${(3 * hitScale).toFixed(2)}px`, lineHeight: `${oneLine ? PP.resH : hitLH}px` }}>
      <span
        style={{
          position: "absolute", left: -6, right: -6, bottom: (oneLine ? 18 : 6 + (hitLH - hitFit.fs) / 2 - 4) * 1, height: 16 * hitScale,
          background: pRgba(rs, 0.16), borderRadius: 4, transformOrigin: "0 50%", transform: `scaleX(${hlK.toFixed(4)})`,
        }}
      />
      {line.map((ch, ci) => {
        const j = hitIdx++;
        const hp = P(RES_T, 0.1 + j * 0.045, 0.35);
        return (
          <span
            key={ci}
            style={{
              position: "relative", display: "inline-block", whiteSpace: "pre", opacity: pOut(hp),
              transform: `translateY(${((1 - pBack(hp)) * 18 * hitScale).toFixed(2)}px) scale(${pLerp(1.35, 1, pOut(hp)).toFixed(3)})`,
            }}
          >
            {ch.c}
          </span>
        );
      })}
    </span>
  );
  const renderLeadLine = (line: PChar[], li: number) => (
    <span key={li} style={{ display: "inline-block", whiteSpace: "pre", fontSize: leadFit?.fs ?? PP.leadFs, fontWeight: 500, color: ink, marginRight: oneLine ? 14 : 0, lineHeight: `${oneLine ? PP.resH : PP.leadLH}px` }}>
      {line.map((ch, ci) => {
        const i = leadIdx++;
        return <span key={ci} style={CS(RES_T, i * 0.03, 0.3, 12)}>{ch.c}</span>;
      })}
    </span>
  );

  return (
    <div
      className={`hud pnx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      // 右锚点从右边缘缩放(纵向保持中心),拉大往左长不往右冒出画;居中挪位时交给 hud.css
      style={{ ...offsetVars(params), opacity: 1, transformOrigin: position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? "right center" : undefined }}
    >
      <div style={{ position: "relative", width: W, height: H, transformOrigin: "0 50%", transform: shiftY || fitZ < 1 ? `translateY(${(shiftY / sy).toFixed(2)}px) scale(${fitZ.toFixed(4)})` : undefined }}>
        <div
          data-fx-role="group"
          style={{
            position: "absolute", left: 0, top: 0, width: W, height: h, borderRadius: 22, overflow: "hidden",
            fontFamily: P_FONT, color: ink, textShadow: "none",
            background: bare ? undefined : "linear-gradient(160deg, rgba(28,22,32,0.90), rgba(12,10,16,0.92))",
            boxShadow: bare ? undefined : "0 24px 60px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.07)",
            transformOrigin: "0 0", opacity: op,
            transform: `translateX(${tx.toFixed(2)}px) scale(${sc.toFixed(4)})`,
            filter: panelFilter,
          }}
        >
          {!bare && (
            <div
              style={{
                position: "absolute", left: -120, top: -160, width: 420, height: 420, borderRadius: "50%", pointerEvents: "none",
                background: `radial-gradient(circle, ${pRgba(mk, 0.22)}, ${pRgba(mk, 0)} 70%)`,
                opacity: 0.65 + 0.35 * breath,
                transform: `translate(${(Math.sin(t * spd * 0.7) * 30).toFixed(2)}px,${(Math.cos(t * spd * 0.5) * 18 + drift).toFixed(2)}px)`,
              }}
            />
          )}
          <div style={{ position: "absolute", left: 0, top: 30, width: 5, height: railH, background: pRgba(mk, 1), borderRadius: "0 3px 3px 0" }} />

          {/* 设问标题 */}
          <div style={{ position: "absolute", left: PP.padL, top: PP.titleTop, fontSize: titleFit.fs, fontWeight: 600, letterSpacing: 2, lineHeight: `${(PP.titleLH * titleFit.fs) / PP.titleFs}px`, whiteSpace: "nowrap" }}>
            {titleFit.lines.map((line, li) => (
              <div key={li}>
                {line.map((ch, ci) => {
                  const isQ = !!qm && li === titleFit.lines.length - 1 && ci === line.length - 1;
                  if (isQ)
                    return (
                      <span
                        key={ci}
                        style={{
                          display: "inline-block", color: pRgba(mk, 1), opacity: pOut(qp),
                          transform: `translateY(${((1 - pBack(qp)) * -18).toFixed(2)}px) rotate(${((1 - pBack(qp)) * -25 + Math.sin(t * spd * 2.4) * 4 * qp).toFixed(2)}deg)`,
                        }}
                      >
                        {ch.c}
                      </span>
                    );
                  const i = tIdx++;
                  return <span key={ci} style={CS(0, 0.08 + i * 0.035, 0.32, 14)}>{ch.c}</span>;
                })}
              </div>
            ))}
          </div>

          {/* 计数 当前 / 总数 */}
          {n > 0 && (
            <div
              data-small-text="counter"
              style={{
                position: "absolute", right: 36, top: 42, fontSize: 20, fontWeight: 500, letterSpacing: 2, whiteSpace: "nowrap",
                color: bare ? "rgba(246,243,247,0.88)" : "rgba(246,243,247,0.55)", fontVariantNumeric: "tabular-nums", opacity: cntOp,
              }}
            >
              <b style={{ display: "inline-block", color: pRgba(mk, 1), fontWeight: 700, transform: `scale(${(1 + bump * 0.35).toFixed(3)})` }}>{active}</b> / {n}
            </div>
          )}

          {/* 痛点:✕ 先描圆圈再两笔划出,字逐字浮起;新的一条进来,上一条退成灰白 */}
          {rows.map((r, i) => {
            const s0 = starts[i];
            if (t < s0) return null;
            const ringP = pOut(P(s0, 0, 0.3));
            const l1 = pOut(P(s0, 0.06, 0.14));
            const l2 = pOut(P(s0, 0.16, 0.14));
            const pop = P(s0, 0, 0.45);
            const rowX = (1 - pOut(P(s0, 0, 0.5))) * 26;
            const next = i < n - 1 ? starts[i + 1] : hasRes ? DIV_T : Infinity;
            const dim = pInOut(P(next, 0, 0.35));
            const pulse = (1 - dim) * pOut(P(s0, 0.5, 0.3)) * (0.5 + 0.5 * Math.sin((t - s0) * spd * 4));
            const col = `rgb(${Math.round(pLerp(246, dimRgb[0], dim))},${Math.round(pLerp(243, dimRgb[1], dim))},${Math.round(pLerp(247, dimRgb[2], dim))})`;
            const fsK = r.fit.fs / PP.rowFs;
            let ci = 0;
            return (
              <div
                key={i}
                data-fx-role="item"
                style={{ position: "absolute", left: PP.padL, top: r.top, height: r.h, display: "flex", alignItems: "flex-start", whiteSpace: "nowrap", transform: `translateX(${rowX.toFixed(2)}px)` }}
              >
                <svg
                  viewBox="0 0 44 44"
                  width={r.markS}
                  height={r.markS}
                  style={{
                    flex: "none", marginRight: PP.markGap, marginTop: (r.lineH - r.markS) / 2, overflow: "visible",
                    transform: `scale(${(0.4 + 0.6 * pSpring(pop)).toFixed(3)}) rotate(${((1 - pOut(pop)) * -90).toFixed(2)}deg)`,
                    filter: `drop-shadow(0 0 ${(pulse * 10).toFixed(2)}px ${pRgba(mk, 0.75)})`, opacity: 1 - dim * 0.35,
                  }}
                >
                  <circle cx="22" cy="22" r="20" fill={pRgba(mk, 0.16)} />
                  <circle cx="22" cy="22" r="20" fill="none" stroke={pRgba(mk, 1)} strokeWidth="2" strokeDasharray="125.7" strokeDashoffset={(125.7 * (1 - ringP)).toFixed(2)} />
                  <path d="M14 14 L30 30" stroke={pRgba(mk, 1)} strokeWidth="4.5" strokeLinecap="round" strokeDasharray="22.7" strokeDashoffset={(22.7 * (1 - l1)).toFixed(2)} />
                  <path d="M30 14 L14 30" stroke={pRgba(mk, 1)} strokeWidth="4.5" strokeLinecap="round" strokeDasharray="22.7" strokeDashoffset={(22.7 * (1 - l2)).toFixed(2)} />
                </svg>
                <div style={{ fontSize: r.fit.fs, fontWeight: 600, letterSpacing: 1, color: col, lineHeight: `${r.lineH}px` }}>
                  {r.fit.lines.map((line, li) => (
                    <div key={li} style={{ height: r.lineH }}>
                      {line.map((ch, k) => {
                        const idx = ci++;
                        const st = CS(s0, 0.1 + idx * 0.04, 0.34, 22 * fsK);
                        return (
                          <span key={k} style={ch.key ? st : { ...st, fontWeight: 400, color: leadInk }}>
                            {ch.c}
                          </span>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {hasRes && (
            <>
              {/* 分隔线:从左向右划开 */}
              <div
                style={{
                  position: "absolute", left: PP.padL, top: DIV_Y, width: inner, height: 2, transformOrigin: "0 50%",
                  background: `linear-gradient(90deg, ${pRgba(rs, 1)}, ${pRgba(rs, 0.15)})`,
                  transform: `scaleX(${dp.toFixed(4)})`, opacity: dp > 0 ? 1 : 0,
                }}
              />
              {/* 后果句:箭头描出 → 引子浮起 → 重点词放大落位 + 淡色底条 */}
              {t >= RES_T && (
                <div data-fx-role="item" style={{ position: "absolute", left: PP.padL, top: RES_Y, width: inner, whiteSpace: "nowrap" }}>
                  <svg
                    data-fx-role="connector"
                    viewBox="0 0 52 36"
                    width={52}
                    height={36}
                    style={{ position: "absolute", left: 0, top: (firstLineH - 36) / 2, overflow: "visible", transform: `translateX(${((1 - pOut(rp)) * -20).toFixed(2)}px)` }}
                  >
                    <path d="M4 18 H44" stroke={pRgba(rs, 1)} strokeWidth="5" strokeLinecap="round" fill="none" strokeDasharray="40" strokeDashoffset={(40 * (1 - shaft)).toFixed(2)} />
                    <path d="M32 6 L46 18 L32 30" stroke={pRgba(rs, 1)} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray="37" strokeDashoffset={(37 * (1 - head)).toFixed(2)} />
                  </svg>
                  <div style={{ marginLeft: PP.arrowW }}>
                    {oneLine ? (
                      <div style={{ display: "flex", alignItems: "center", height: PP.resH }}>
                        {leadFit && renderLeadLine(leadFit.lines[0], 0)}
                        {renderHitLine(hitFit.lines[0], 0)}
                      </div>
                    ) : (
                      <>
                        {leadFit?.lines.map((line, li) => <div key={`l${li}`}>{renderLeadLine(line, li)}</div>)}
                        {hitFit.lines.map((line, li) => <div key={`h${li}`}>{renderHitLine(line, li)}</div>)}
                      </>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板 / 新动效·无底板时换成 PainPointsPlate(逐帧动画版);其余情况原卡原样 */
function PainPoints(props: EffectProps<PainPointsParams>) {
  return useEmph() === "plate" ? <PainPointsPlate {...props} /> : <PainPointsClassic {...props} />;
}

const MARK_OPTIONS = [
  { label: "警示红", value: "alert" },
  { label: "中性灰", value: "lav" },
  { label: "亮粉", value: "pink" },
];

export const painPointsDef: EffectDef<PainPointsParams> = {
  id: "pain-points",
  vTier: "half",
  name: "PainPoints",
  description: "痛点清单卡 · 问题逐条累积 + 扎心后果",
  tags: ["逐条落位", "堆叠累积"],
  selfPosition: true,
  defaults: {
    stepMs: 180,
    theme: "dark",
    position: "left",
    kicker: "你是不是也这样?",
    pains: "痛点一:一句话扎心|痛点二:层层递进|痛点三:推向那个后果",
    result: "后果,一句话砸实",
    mark: "alert",
    resAccent: "alert",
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
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
      ],
    },
    { key: "kicker", label: "共鸣设问 / 小标签", type: "text" },
    { key: "pains", label: "痛点(用 | 分隔)", type: "text" },
    { key: "result", label: "扎心后果", type: "text" },
    { key: "mark", label: "✕ 标记色", type: "select", options: MARK_OPTIONS },
    { key: "resAccent", label: "后果强调色", type: "select", options: MARK_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: PainPoints,
};

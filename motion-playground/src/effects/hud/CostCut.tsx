import type { EffectDef, EffectProps } from "../types";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import { relativeBars } from "../../overlay/chartData";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  GLASS_CONTROLS,
  GLASS_DEFAULTS,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  REFLOW_CONTROL,
} from "./accent";
import { useStageRatio } from "../../stage";

export interface CostCutParams {
  theme: "dark" | "light";
  position: "left" | "right" | "center";
  /** 眉题:mono EN + 中文小字(比什么的成本) */
  kicker: string;
  kickerZh: string;

  /** 旧做法:中文名 / EN 小标 / 条长(0-100) / 条尾小注 */
  oldZh: string;
  oldEn: string;
  oldPct: number;
  oldValue?: number;
  oldNote: string;
  /** 新做法:同上,条要明显短 */
  newZh: string;
  newEn: string;
  newPct: number;
  newValue?: number;
  autoData?: boolean;
  newNote: string;
  /** 新做法那行的图标(矢量名,可空) */
  newIcon: string;

  /** 压下来之后砸的结论巨字 + EN 小字(可空) */
  punch: string;
  punchEn: string;

  /** 三个节拍:旧条画出 / 新条画出 / 巨字砸下(秒,距卡片 start) */
  oldAt: number;
  newAt: number;
  punchAt: number;
  /** 两条之间的压缩箭头 */
  arrow: boolean;

  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * 成本压缩条:
 * 两条同起点的横条 —— 旧做法拉满、新做法只剩一小截,条画完后
 * 一个箭头把差距往下一压,最后砸出结论巨字。
 * 用途:"以前要 X,现在只要 Y"的成本/耗时/步骤对比 ——
 * 比两个方框对撞干净,而且长短差一眼就懂,不用读完两段字。
 */
function CostCutClassic({ params, playToken }: EffectProps<CostCutParams>) {
  const elapsed = useCardElapsed(params as any, playToken);
  const {
    position,
    kicker,
    kickerZh,
    oldZh,
    oldEn,
    oldPct,
    oldNote,
    newZh,
    newEn,
    newPct,
    newNote,
    newIcon,
    punch,
    punchEn,
    oldAt,
    newAt,
    punchAt,
    arrow,
    glass,
    glassAlpha,
    accent,
  } = params;

  const pOld = easeOut(clamp01((elapsed - oldAt) / 0.7));
  const pNew = easeOut(clamp01((elapsed - newAt) / 0.7));
  const pArrow = clamp01((elapsed - newAt - 0.5) / 0.5);
  const pPunch = clamp01((elapsed - punchAt) / 0.5);
  const headP = clamp01((elapsed - oldAt + 0.4) / 0.5);
  const [computedOld, computedNew] = relativeBars(Number(params.oldValue ?? 100), Number(params.newValue ?? 12));
  const oldWidth = params.autoData ? computedOld : oldPct;
  const newWidth = params.autoData ? computedNew : newPct;

  return (
    <div
      className={`hud cct hud-anchor hud-anchor--${position}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...(glass && glass !== "none"
          ? { ["--cct-glass-a" as string]: glassAlpha ?? 0.6 }
          : {}),
        ...offsetVars(params),
      }}
      data-glass={glass ?? "none"}
    >
      <div data-fx-role="group" className="cct-box">
        {(kicker || kickerZh) && (
          <div className="cct-kicker" style={{ opacity: headP }}>
            {kicker && <b data-small-text="kicker">{kicker}</b>}
            {kickerZh && <i data-small-text="kickerZh">{kickerZh}</i>}
          </div>
        )}

        <div className="cct-row is-old" style={{ opacity: clamp01(pOld * 2) }}>
          <div data-fx-role="label" className="cct-lb">
            <b>{oldZh}</b>
            {oldEn && <i>{oldEn}</i>}
          </div>
          <div className="cct-track">
            <span data-fx-role="bar" className="cct-fill" style={{ width: `${pOld * Math.max(0, Math.min(100, oldWidth))}%` }} />
          </div>
          {oldNote && <div data-fx-role="label" className="cct-note" data-small-text="oldNote">{oldNote}</div>}
        </div>

        {arrow && (
          <div className="cct-arrow" style={{ opacity: pArrow, transform: `translateY(${(1 - pArrow) * -10}px)` }}>
            <VecIcon name="arrow-down" size={26} />
          </div>
        )}

        <div className="cct-row is-new" style={{ opacity: clamp01(pNew * 2) }}>
          <div data-fx-role="label" className="cct-lb">
            {newIcon && hasVecIcon(newIcon) && (
              <span className="cct-ico">
                <VecIcon name={newIcon} size={22} />
              </span>
            )}
            <b>{newZh}</b>
            {newEn && <i>{newEn}</i>}
          </div>
          <div className="cct-track">
            <span data-fx-role="bar" className="cct-fill" style={{ width: `${pNew * Math.max(0, Math.min(100, newWidth))}%` }} />
          </div>
          {newNote && <div data-fx-role="label" className="cct-note" data-small-text="newNote">{newNote}</div>}
        </div>

        {(punch || punchEn) && (
          <div
            data-fx-role="reading" className="cct-punch"
            style={{ opacity: pPunch, transform: `scale(${0.86 + pPunch * 0.14})` }}
          >
            {punch && <strong>{punch}</strong>}
            {punchEn && <i>{punchEn}</i>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────────── 醒目=垫底板:逐帧照搬参考作品(成本压缩对比)的动法 ─────────────
   画面全是 t 的纯函数(导出逐帧确定)。参考坐标以底板左上角为原点:
   底板 620×600,内容左边距 48、右边距 32;旧条/新条/结论三个节拍跟 oldAt/newAt/punchAt 走。
   字宽用估算(不靠测量),偏差靠 CC_SAFE 留余量。 */
const CC_W = 620; // 参考作品底板宽
const CC_MIN_W = 440;
const CC_PAD_L = 48;
const CC_PAD_R = 32;
const CC_SAFE = 0.96;
const CC_OUT = 0.3; // 退场时长(参考 2.70→3.00)
const CC_FACE_X = 700; // 横版人脸左缘约 720:左锚卡右边缘不越过,右锚对称
const CC_V_MARGIN = 48; // 竖版左右至少留的边
const CC_OLD_A = "#FF7A4D"; // 旧做法的浪费:橙红(参考写死,和强调色拉开冷暖)
const CC_OLD_B = "#FF4A3D";
const CC_OLD_EN = "#FF7A5C";
const CC_INK = "#FFFFFF";
const CC_MONO = '"SF Mono", Menlo, Monaco, monospace';

const ccClamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ccProg = (t: number, start: number, dur: number) => ccClamp((t - start) / dur, 0, 1);
const ccOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const ccOutExpo = (p: number) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p));
const ccInCubic = (p: number) => p * p * p;
function ccOutBack(p: number, s = 1.7) {
  const q = p - 1;
  return 1 + (s + 1) * q * q * q + s * q * q;
}
/** 阻尼弹簧:0→1,带一次过冲(参考原样) */
function ccSpring(p: number, k = 9) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  return 1 - Math.exp(-k * p) * Math.cos(p * Math.PI * 2.2);
}

/** 一个字的估算宽度(em):全角 1,拉丁大写/数字 0.66,小写 0.56(粗体再宽 6%),空格 0.3,其他 0.4 */
function ccCharEm(c: string, heavy: boolean) {
  if ((c.codePointAt(0) ?? 0) >= 0x2e80) return 1;
  if (c === " ") return 0.3;
  const b = heavy ? 1.06 : 1;
  if (/[A-Z0-9]/.test(c)) return 0.66 * b;
  if (/[a-z]/.test(c)) return 0.56 * b;
  return 0.4 * b;
}
type CcCh = { c: string; k: boolean }; // k = 重点(强调色)
const ccChars = (s: string): CcCh[] => Array.from(s).map((c) => ({ c, k: false }));
const ccEmW = (chs: CcCh[], ls: number, heavy: boolean) => chs.reduce((w, ch) => w + ccCharEm(ch.c, heavy) + ls, 0);
const ccMonoW = (s: string, fs: number, lsPx: number) => Array.from(s).length * (0.62 * fs + lsPx);
const ccIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const ccTrim = (chs: CcCh[]) => {
  let a = 0;
  let b = chs.length;
  while (a < b && chs[a].c === " ") a++;
  while (b > a && chs[b - 1].c === " ") b--;
  return chs.slice(a, b);
};

/** 太长先换行(自然断开:不拆英文词、行首不放标点、尽量不拆重点词)再缩字号,最多两行;实在不行才多折 */
function ccFit(chs: CcCh[], maxW: number, base: number, min: number, ls: number, heavy = false) {
  const total = ccEmW(chs, ls, heavy);
  // 只差一点(缩到 88% 内能放下)就微缩,短内容不拆两行
  for (let F = base; F >= Math.max(min, base * 0.88); F--) if (total * F <= maxW) return { fs: F, lines: [chs] };
  let best: { at: number; em: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < chs.length; i++) {
    acc += ccCharEm(chs[i - 1].c, heavy) + ls;
    const a = chs[i - 1];
    const b = chs[i];
    if (ccIsWord(a.c) && ccIsWord(b.c)) continue;
    if (/[，。、！？：；,.!?:;）)」』》%]/.test(b.c)) continue;
    const em = Math.max(acc, total - acc);
    const cost = em * (a.k && b.k ? 1.25 : 1) * (a.c === " " || b.c === " " ? 0.98 : 1);
    if (!best || cost < best.cost) best = { at: i, em, cost };
  }
  for (let F = base; F >= min; F--) {
    if (total * F <= maxW) return { fs: F, lines: [chs] };
    if (best && best.em * F <= maxW) return { fs: F, lines: [ccTrim(chs.slice(0, best.at)), ccTrim(chs.slice(best.at))] };
  }
  // 兜底:最小字号按宽度贪心折行(宁可多一行也不出画)
  const lines: CcCh[][] = [[]];
  let w = 0;
  const maxEm = maxW / min;
  chs.forEach((ch) => {
    const cw = ccCharEm(ch.c, heavy) + ls;
    if (w + cw > maxEm && lines[lines.length - 1].length) {
      lines.push([]);
      w = 0;
    }
    lines[lines.length - 1].push(ch);
    w += cw;
  });
  return { fs: min, lines: lines.map(ccTrim) };
}
const ccLineEm = (lines: CcCh[][], ls: number, heavy = false) => Math.max(0, ...lines.map((l) => ccEmW(l, ls, heavy)));

/** 结论巨字的重点:有 *重点* 标记就用标记;没有就点亮最后一段英文/数字(参考里是 token) */
function ccPunchChars(s: string): CcCh[] {
  if (/\*[^*]+\*/.test(s)) {
    const out: CcCh[] = [];
    s.split(/(\*[^*]+\*)/).forEach((seg) => {
      const k = /^\*[^*]+\*$/.test(seg);
      Array.from(k ? seg.slice(1, -1) : seg).forEach((c) => out.push({ c, k }));
    });
    return out;
  }
  const chs = ccChars(s);
  const m = Array.from(s.matchAll(/[A-Za-z0-9][A-Za-z0-9%.×x+$¥]*/g)).pop();
  if (m && m.index != null && m[0].length >= 2 && m[0].length < Array.from(s).length) {
    const from = Array.from(s.slice(0, m.index)).length;
    const len = Array.from(m[0]).length;
    for (let i = from; i < from + len; i++) chs[i].k = true;
  }
  return chs;
}

/** 底板最大宽(缩放前 CSS 像素):按画幅、锚点、卡片大小、水平偏移推算。返回 [排版宽上限, 不出画宽]。
 *  横版人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:用户拉大/拖开就是自己选的,卡按比例真变大、锁宽只平移;
 *  不出画按真实 scale、offsetX 算(离画面边 CC_V_MARGIN)。 */
function ccMaxWidth(ratio: string, position: string, s0: number, ox: number): [number, number] {
  const SW = ratio === "v" ? 1080 : 1920;
  const s = Math.max(0.2, s0);
  if (position !== "left" && position !== "right") {
    // 居中:整张不出画,左右各留 48
    const w = (SW - 2 * CC_V_MARGIN - 2 * Math.abs(ox)) / s;
    return [w, w];
  }
  const frame = ccWidthWithin(SW, position, s, ox, CC_V_MARGIN);
  if (ratio === "v") return [frame, frame];
  const face = SW - CC_FACE_X; // 左锚右缘不过 x700,右锚左缘不过 x1220(两边都离画面边 1220)
  return [Math.min(ccWidthWithin(SW, position, 1, 0, face), frame), frame];
}

/** 卡的远端边不越过离画面边 limit 的那条线时,允许的最大宽 */
function ccWidthWithin(SW: number, position: string, s: number, ox: number, limit: number) {
  if (position === "left") {
    // 左锚点 left:120,缩放原点在左边:右边缘 = 120 + ox + W·s
    return (SW - limit - 120 - ox) / s;
  }
  // 右锚点 right:120,缩放原点在右边(卡根 transformOrigin right):左边缘 = (SW−120+ox) − W·s
  return (SW - 120 + ox - limit) / s;
}

function CostCutPlate({ params, playToken }: EffectProps<CostCutParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板和结论处的冲击光,左竖条、两根条照留,灰字调亮
  const {
    position, kicker, kickerZh, oldZh, oldEn, oldPct, oldNote, newZh, newEn, newPct, newNote, newIcon,
    punch, punchEn, oldAt, newAt, punchAt, arrow, accent,
  } = params;
  const tRaw = useCardElapsed(params as any, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点(oldAt/newAt/punchAt)秒数不动,动作本身按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const { __end: end, __start: start } = params as { __end?: number; __start?: number };
  const dur = typeof end === "number" ? Math.max(0, end - (start ?? 0)) : null;
  const t = dur == null ? tRaw : Math.min(tRaw, dur);
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.orange;
  const accSoft = (pct: number) => `color-mix(in srgb, ${acc} ${pct}%, transparent)`;
  const accLight = `color-mix(in srgb, ${acc} 55%, white)`;

  const [computedOld, computedNew] = relativeBars(Number(params.oldValue ?? 100), Number(params.newValue ?? 12));
  const oW = ccClamp((params.autoData ? computedOld : oldPct) / 100, 0, 1);
  const nW = ccClamp((params.autoData ? computedNew : newPct) / 100, 0, 1);

  // ── 排版:先定底板宽,再按内容自上而下排(全都有、字不长时 = 参考坐标) ──
  const extra = params as { scale?: number; __scale?: number };
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  // 锁住版式(默认):排版宽按没拖动时算,拖到哪样子都不变,出画只靠下面 fitZ 整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const [layoutR, frameW] = ccMaxWidth(vertical ? "v" : "h", position, cardScale, params.offsetX ?? 0);
  const layoutW = params.reflowOnDrag ? layoutR : ccMaxWidth(vertical ? "v" : "h", position, cardScale, 0)[0];
  const W = Math.round(ccClamp(layoutW * CC_SAFE, CC_MIN_W, CC_W));
  const X = CC_PAD_L;
  const TW = W - CC_PAD_L - CC_PAD_R; // 条轨宽(参考 540)

  let y = 42;
  // 眉题 EN:mono 20/字距 6,放不下先缩(≥18)再折行
  const kickN = Math.max(1, Array.from(kicker || "").length);
  const kickF = ccClamp((TW / kickN - 6) / 0.62, 18, 20);
  const kickWrap = !!kicker && ccMonoW(kicker, kickF, 6) > TW;
  const kickY = y;
  if (kicker) y += kickWrap ? 58 : 32;
  const kz = kickerZh ? ccFit(ccChars(kickerZh), TW, 24, 18, 0) : null;
  const kzY = y;
  if (kz) y += kz.lines.length * kz.fs * 1.25 + 28;
  else if (kicker) y += 26;

  // 一行做法:中文名(38,≥30) + EN 小标;并排放不下 EN 就另起一行
  const rowLayout = (zh: string, en: string, top: number) => {
    const enW = en ? ccMonoW(en, 15, 4) : 0;
    const f = ccFit(ccChars(zh), Math.max(TW * 0.6, TW - (en ? enW + 12 : 0)), 38, 30, 0.026, true);
    const lw = ccLineEm(f.lines, 0.026, true) * f.fs;
    const enBelow = !!en && lw + 12 + enW > TW;
    const lh = f.fs * 1.2;
    const trackY = top + f.lines.length * lh + 12 + (enBelow ? 22 : 0);
    return { f, lh, enW, enBelow, lastLineW: ccEmW(f.lines[f.lines.length - 1] ?? [], 0.026, true) * f.fs, top, trackY };
  };
  const oldRow = rowLayout(oldZh, oldEn, y);
  const oldNoteFit = oldNote ? ccFit(ccChars(oldNote), TW, 21, 18, 0) : null;
  const oldNoteY = oldRow.trackY + 40;
  y = oldNoteFit ? oldNoteY + oldNoteFit.lines.length * oldNoteFit.fs * 1.2 + 37 : oldRow.trackY + 62;
  const newRow = rowLayout(newZh, newEn, y);

  // 新条尾:图标(闪电)跟在条尾,小注跟在图标后;条太长挤不下就把小注放到条下面
  const iconOn = !!newIcon && (newIcon.trim().toLowerCase() === "bolt" || hasVecIcon(newIcon));
  const barEnd = X + TW * nW;
  const boltX = Math.min(barEnd + 12, W - 8 - 34);
  const nNoteFitInline = newNote ? ccFit(ccChars(newNote), 1e9, 21, 21, 0) : null;
  const nNoteX = iconOn ? boltX + 48 : barEnd + 14;
  const nNoteInline = !!newNote && nNoteX + (nNoteFitInline ? ccLineEm(nNoteFitInline.lines, 0) * 21 : 0) <= W - 12;
  const nNoteFit = newNote ? (nNoteInline ? nNoteFitInline : ccFit(ccChars(newNote), TW, 21, 18, 0)) : null;
  const nNoteY = nNoteInline ? newRow.trackY + 3 : newRow.trackY + 40;
  const afterNew = newNote && !nNoteInline && nNoteFit ? nNoteY + nNoteFit.lines.length * nNoteFit.fs * 1.2 + 40 : newRow.trackY + 90;

  // 结论巨字:76/900,先换行再缩(≥44)
  const pch = punch ? ccPunchChars(punch) : [];
  const pf = punch ? ccFit(pch, W - 44 - 24, 76, 44, 0.013, true) : null;
  const hasPunch = !!(punch || punchEn);
  const ruleY = afterNew;
  const bigY = ruleY + 18;
  const bigH = pf ? pf.lines.length * pf.fs * 1.15 : 0;
  const bigEnY = pf ? bigY + bigH + 9 : bigY;
  const H = Math.round(hasPunch ? (punchEn ? bigEnY + 20 + 26 : bigY + bigH + 30) : newRow.trackY + 30 + 46);
  // 排版宽已到下限还会出画(拉得很大/拖到边):整体等比缩小收住;横版高度也不出画(上下离边 24,锚点在 y540+offsetY)
  const fitZ = Math.min(
    1,
    frameW / W,
    vertical ? 1 : (1080 - 48 - 2 * Math.abs(params.offsetY ?? 0)) / (H * Math.max(0.2, cardScale)),
  );

  // ── 时间:参考作品的拍点平移到参数(旧条 oldAt、新条 newAt、结论 punchAt) ──
  const o0 = oldAt - 0.2 / spd; // o0/n0/p0 = 卡点往前的预备量,后面 P(o0, x, …) 的 x 按 1 倍速写
  const P = (a: number, o: number, d: number) => ccProg(t, a + o / spd, d / spd);
  const n0 = newAt - 1.2 / spd;
  const p0 = punchAt - 2.0 / spd;
  // 退场:最后 0.3s 各层错开向左推走
  const ex = (delay: number) => {
    if (dur == null) return 0;
    const p = ccProg(t, dur - (CC_OUT - delay) / spd, (0.24 - delay) / spd);
    return p * p;
  };
  const rise = (a: number, o: number, d = 0.28, dist = 18) => {
    const p = ccOutCubic(P(a, o, d));
    return { o: p, y: (1 - p) * dist };
  };

  // 底板横向展开 + 左竖条长出
  const pp = ccOutExpo(P(0, 0, 0.26));
  const pe = ex(0.04);
  const ep = ccOutExpo(P(0, 0, 0.18));

  // 眉题:逐字打出;中文抬起
  const e0 = ex(0);
  const eyeP = P(0, 0.04, Math.max(0.22, Math.min(0.5, Array.from(kicker || "").length * 0.022)));
  const kickArr = Array.from(kicker || "");
  const kickShown = kickArr.slice(0, Math.round(kickArr.length * eyeP)).join("");
  const kzR = rise(0, 0.1, 0.26);

  // 旧做法:一格一格「重抽」堆满(12 格对应 100%,格数跟 oldPct 走),新条出来后退为背景
  const e1 = ex(0.02);
  const oL = rise(o0, 0.16, 0.24);
  const oE = rise(o0, 0.22, 0.24);
  const dimOld = ccOutCubic(P(n0, 1.2, 0.3));
  const trackIn = ccOutCubic(P(o0, 0.18, 0.2));
  const steps = Math.max(1, Math.round(12 * oW));
  const raw = P(oldAt, 0, Math.max(0.1, (0.42 * steps) / 12));
  const s = raw * steps;
  const si = Math.floor(s);
  const sf = s - si;
  const stepped = raw >= 1 ? 1 : (si + ccOutExpo(ccClamp(sf * 1.6, 0, 1))) / steps;
  const jit = raw > 0 && raw < 1 ? Math.sin(s * Math.PI * 2) * 2.2 : 0;
  const on = ccOutCubic(P(o0, 0.56, 0.24));
  const cellW = TW / 12;

  // 新做法:旧长度的虚影被一把压缩到新长度,实条弹簧落定 + 白闪,图标弹出带持续呼吸光晕
  const e2 = ex(0.03);
  const nL = rise(n0, 1.02, 0.24);
  const nE = rise(n0, 1.08, 0.24);
  const nTrack = ccOutCubic(P(n0, 1.04, 0.2));
  const gIn = ccOutCubic(P(n0, 1.08, 0.12));
  const gC = ccOutExpo(P(newAt, 0, 0.26));
  const gW = TW * (oW - (oW - nW) * gC);
  const gOp = gIn * (1 - ccOutCubic(P(n0, 1.4, 0.2)));
  const nFillW = Math.max(0, TW * nW * ccSpring(P(n0, 1.3, 0.42), 7));
  const fl = P(n0, 1.32, 0.22);
  const flashOp = fl > 0 && fl < 1 ? (1 - fl) * 0.85 : 0;
  const bT = n0 + 1.38 / spd;
  const bP = ccProg(t, bT, 0.34 / spd);
  const bS = bP <= 0 ? 0 : ccOutBack(bP, 2.6);
  const wob = bP > 0 ? Math.sin((t - bT) * spd * 22) * 12 * Math.exp(-(t - bT) * spd * 6) : 0;
  const glow = bP > 0 ? 6 + 6 * (0.5 + 0.5 * Math.sin((t - bT) * spd * 9)) : 0;
  const nn = ccOutCubic(P(n0, 1.5, 0.24));

  // 结论:细线划出,巨字从上方带轻微放大砸下,落地压扁回弹,底板一震,琥珀冲击光扩散
  const e3 = ex(0.06);
  const rP = ccOutExpo(P(p0, 1.86, 0.3));
  const hP = P(punchAt, 0, 0.12);
  const landed = t >= punchAt + 0.12 / spd;
  let sq = 0;
  if (landed) {
    const q = P(punchAt, 0.12, 0.28);
    sq = Math.exp(-q * 5) * Math.cos(q * Math.PI * 3);
  }
  const fallY = (1 - ccInCubic(hP)) * -70;
  const bigS = landed ? 1 : 1.1 - 0.1 * ccInCubic(hP);
  const bigOp = (hP > 0 ? Math.min(1, hP * 3) : 0) * (1 - e3);
  const im = P(punchAt, 0.1, 0.4);
  const imOp = (im > 0 && im < 1 ? Math.pow(1 - im, 2) : 0) * (1 - e3);
  let shake = 0;
  if (hasPunch && t >= punchAt + 0.12 / spd && t < punchAt + 0.42 / spd) {
    const k = (t - punchAt - 0.12 / spd) / (0.3 / spd);
    shake = Math.sin(k * Math.PI * 5) * 7 * (1 - k);
  }
  const be = ccOutCubic(P(punchAt, 0.18, 0.24));

  const f4 = (n: number) => n.toFixed(4);
  const f2 = (n: number) => n.toFixed(2);
  const abs = { position: "absolute" as const };
  const lineEls = (lines: CcCh[][], keyColor?: string) =>
    lines.map((ln, i) => (
      <div key={i}>
        {ln.map((ch, j) => (
          <span key={j} style={ch.k && keyColor ? { color: keyColor } : undefined}>{ch.c}</span>
        ))}
      </div>
    ));

  const labelRow = (
    r: ReturnType<typeof rowLayout>,
    zh: string,
    en: string,
    enColor: string,
    L: { o: number; y: number },
    E: { o: number; y: number },
    dimMul: number,
    exP: number,
    exDist: number,
  ) => (
    <>
      {zh && (
        <div
          style={{
            ...abs, left: X, top: r.top, fontSize: r.f.fs, lineHeight: `${r.lh}px`, fontWeight: 800, letterSpacing: 1, whiteSpace: "nowrap",
            color: CC_INK, opacity: +(L.o * dimMul * (1 - exP)).toFixed(4),
            transform: `translate(${f2(-exP * exDist)}px,${f2(L.y)}px)`,
          }}
        >
          {lineEls(r.f.lines)}
        </div>
      )}
      {en && (
        <div
          style={{
            ...abs,
            left: r.enBelow || !zh ? X : X + r.lastLineW + 12,
            top: r.enBelow ? r.trackY - 12 - 22 : r.top + (r.f.lines.length - 1) * r.lh + r.lh * 0.5 - 5,
            fontFamily: CC_MONO, fontSize: 15, lineHeight: "20px", fontWeight: 700, letterSpacing: 4, whiteSpace: "nowrap", color: enColor,
            opacity: +(E.o * dimMul * (1 - exP)).toFixed(4),
            transform: `translate(${f2(-exP * exDist)}px,${f2(E.y)}px)`,
          }}
        >
          {en}
        </div>
      )}
    </>
  );

  return (
    // 有终点时退场由自己收(错开左推+淡出),行内 opacity:1 盖掉 hud.css 通用的 [data-outro] .hud 淡出
    <div
      className={`hud hud-anchor hud-anchor--${position}`}
      // 右锚从右边缘缩放:拉大只往左长,右缘不出画(换卡居中时交给 CSS 的中心缩放)
      style={{
        ["--hud-acc" as string]: acc, ...offsetVars(params), ...(dur != null ? { opacity: 1 } : null),
        ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "right center" } : null),
      }}
    >
      <div
        style={{
          position: "relative", width: W, height: H, color: CC_INK, flex: "none",
          fontFamily: 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)',
          WebkitFontSmoothing: "antialiased", filter: bare ? BARE_SHADOW : undefined,
          transform: `translate(${f2(shake * 0.4)}px,${f2(shake)}px)${fitZ < 1 ? ` scale(${f4(fitZ)})` : ""}`,
          transformOrigin: fitZ < 1 ? (position === "right" ? "100% 50%" : position === "left" ? "0% 50%" : "50% 50%") : undefined,
        }}
      >
        {/* 底板:深色半透明玻璃,横向展开 */}
        <div
          style={{
            ...abs, left: 0, top: 0, width: W, height: H, borderRadius: 22,
            background: bare ? undefined : "linear-gradient(160deg, rgba(22,20,18,0.86) 0%, rgba(12,11,10,0.80) 100%)",
            boxShadow: bare ? undefined : "0 30px 80px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.07)",
            transformOrigin: "0 50%", opacity: +(Math.min(1, pp * 1.2) * (1 - pe)).toFixed(4),
            transform: `translateX(${f2(-pe * 120)}px) scaleX(${f4(0.2 + 0.8 * pp)})`,
          }}
        />
        <div
          style={{
            ...abs, left: 0, top: 0, width: 5, height: H, borderRadius: 3, background: acc, transformOrigin: "50% 0",
            opacity: +(1 - pe).toFixed(4), transform: `translateX(${f2(-pe * 120)}px) scaleY(${f4(ep)})`,
          }}
        />

        {kicker && (
          <div
            style={{
              ...abs, left: X, top: kickY, maxWidth: TW, fontFamily: CC_MONO, fontSize: kickF, lineHeight: "26px", fontWeight: 700,
              letterSpacing: 6, color: acc, whiteSpace: kickWrap ? "normal" : "nowrap",
              opacity: (eyeP > 0 ? 1 : 0) * (1 - e0), transform: `translateX(${f2(-e0 * 160)}px)`,
            }}
          >
            {kickShown || " "}
          </div>
        )}
        {kz && (
          <div
            style={{
              ...abs, left: X, top: kzY, fontSize: kz.fs, lineHeight: 1.25, whiteSpace: "nowrap", color: bare ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.72)",
              opacity: +(kzR.o * (1 - e0)).toFixed(4), transform: `translate(${f2(-e0 * 160)}px,${f2(kzR.y)}px)`,
            }}
          >
            {lineEls(kz.lines)}
          </div>
        )}

        {/* 旧做法 */}
        {labelRow(oldRow, oldZh, oldEn, CC_OLD_EN, oL, oE, 1 - 0.4 * dimOld, e1, 180)}
        <div
          style={{
            ...abs, left: X, top: oldRow.trackY, width: TW, height: 30, borderRadius: 6, background: "rgba(255,255,255,0.08)", overflow: "hidden",
            opacity: +(trackIn * (1 - e1)).toFixed(4), transform: `translateX(${f2(-e1 * 180)}px)`,
          }}
        >
          <div
            style={{
              ...abs, left: 0, top: 0, height: "100%", borderRadius: 6, width: stepped * TW * oW,
              background: `repeating-linear-gradient(90deg, rgba(0,0,0,0) 0 ${f2(cellW - 4)}px, rgba(20,10,8,0.55) ${f2(cellW - 4)}px ${f2(cellW)}px), linear-gradient(90deg, ${CC_OLD_A}, ${CC_OLD_B})`,
              transform: `translateY(${f2(jit)}px)`,
              filter: `saturate(${f4(1 - 0.55 * dimOld)}) brightness(${f4(1 - 0.25 * dimOld)})`,
            }}
          />
        </div>
        {oldNoteFit && (
          <div
            style={{
              ...abs, left: X + TW, top: oldNoteY, fontSize: oldNoteFit.fs, lineHeight: 1.2, whiteSpace: "nowrap", textAlign: "right",
              color: bare ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.78)", opacity: +(on * (1 - 0.35 * dimOld) * (1 - e1)).toFixed(4),
              transform: `translate(-100%,${f2((1 - on) * 10)}px) translateX(${f2(-e1 * 180)}px)`,
            }}
          >
            {lineEls(oldNoteFit.lines)}
          </div>
        )}

        {/* 新做法 */}
        {labelRow(newRow, newZh, newEn, acc, nL, nE, 1, e2, 180)}
        {arrow && (
          <div
            style={{
              ...abs, left: X, top: newRow.trackY, width: gW, height: 30, borderRadius: 6, border: `2px dashed ${accSoft(70)}`, boxSizing: "border-box",
              opacity: +(gOp * (1 - e2)).toFixed(4), transform: `translateX(${f2(-e2 * 180)}px)`,
            }}
          />
        )}
        <div
          style={{
            ...abs, left: X, top: newRow.trackY, width: TW, height: 30, borderRadius: 6, background: "rgba(255,255,255,0.05)", overflow: "hidden",
            opacity: +(nTrack * (1 - e2)).toFixed(4), transform: `translateX(${f2(-e2 * 180)}px)`,
          }}
        >
          <div
            style={{
              ...abs, left: 0, top: 0, height: "100%", borderRadius: 6, width: nFillW,
              background: `linear-gradient(90deg, ${accLight}, ${acc})`, boxShadow: `0 0 24px ${accSoft(55)}`,
            }}
          />
        </div>
        <div
          style={{
            ...abs, left: X, top: newRow.trackY, width: TW * nW, height: 30, borderRadius: 6, background: "#fff",
            opacity: +(flashOp * (1 - e2)).toFixed(4), transform: `translateX(${f2(-e2 * 180)}px)`,
          }}
        />
        {iconOn && (
          <div
            style={{
              ...abs, left: boltX, top: newRow.trackY - 7, width: 34, height: 44, color: acc,
              opacity: +(Math.min(1, bP * 3) * (1 - e2)).toFixed(4),
              transform: `translateX(${f2(-e2 * 180)}px) rotate(${f2(wob)}deg) scale(${f4(bS)})`,
              filter: `drop-shadow(0 0 ${f2(glow)}px ${accSoft(90)})`,
            }}
          >
            {newIcon.trim().toLowerCase() === "bolt" ? (
              <svg width="34" height="44" viewBox="0 0 34 44" style={{ display: "block" }}>
                <path d="M20 1 L3 25 H15 L12 43 L31 16 H19 Z" fill={acc} stroke={accLight} strokeWidth="1.5" strokeLinejoin="round" />
              </svg>
            ) : (
              <div style={{ paddingTop: 5 }}>
                <VecIcon name={newIcon} size={34} />
              </div>
            )}
          </div>
        )}
        {nNoteFit && (
          <div
            style={{
              ...abs, left: nNoteInline ? nNoteX : X, top: nNoteY, fontSize: nNoteFit.fs, lineHeight: 1.2, whiteSpace: "nowrap",
              color: accLight, fontWeight: 600, opacity: +(nn * (1 - e2)).toFixed(4),
              transform: `translateX(${f2((1 - nn) * -14 - e2 * 180)}px)`,
            }}
          >
            {lineEls(nNoteFit.lines)}
          </div>
        )}

        {/* 结论 */}
        {hasPunch && (
          <>
            <div
              style={{
                ...abs, left: X, top: ruleY, width: TW, height: 2, background: "rgba(255,255,255,0.14)", transformOrigin: "0 50%",
                opacity: +(rP * (1 - e3)).toFixed(4), transform: `scaleX(${f4(rP)}) translateX(${f2(-e3 * 200)}px)`,
              }}
            />
            <div
              style={{
                ...abs, left: 0, top: ruleY, width: W, height: H - ruleY, borderRadius: "0 0 22px 22px",
                background: `radial-gradient(ellipse at 30% 50%, ${accSoft(45)}, transparent 70%)`, opacity: bare ? 0 : +imOp.toFixed(4),
              }}
            />
            {pf && (
              <div
                style={{
                  ...abs, left: 44, top: bigY, fontSize: pf.fs, fontWeight: 900, lineHeight: 1.15, letterSpacing: 1, whiteSpace: "nowrap",
                  transformOrigin: "0 100%", opacity: +bigOp.toFixed(4),
                  transform: `translate(${f2(-e3 * 220)}px,${f2(fallY)}px) scale(${f4(bigS * (1 + sq * 0.06))},${f4(bigS * (1 - sq * 0.1))})`,
                }}
              >
                {lineEls(pf.lines, acc)}
              </div>
            )}
            {punchEn && (
              <div
                style={{
                  ...abs, left: 50, top: bigEnY, maxWidth: TW, fontFamily: CC_MONO, fontSize: 16, lineHeight: "20px", fontWeight: 700,
                  whiteSpace: "nowrap", overflow: "hidden", color: bare ? "rgba(255,255,255,0.88)" : "rgba(255,255,255,0.6)",
                  letterSpacing: `${f2(4 + (1 - be) * 10)}px`, opacity: +(be * (1 - e3)).toFixed(4),
                  transform: `translate(${f2((1 - be) * -12 - e3 * 220)}px,0)`,
                }}
              >
                {punchEn}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** 醒目=垫底板时换成 CostCutPlate(逐帧动画版);其余情况原卡原样 */
function CostCut(props: EffectProps<CostCutParams>) {
  return useEmph() === "plate" ? <CostCutPlate {...props} /> : <CostCutClassic {...props} />;
}

export const costCutDef: EffectDef<CostCutParams> = {
  id: "cost-cut",
  vTier: "half",
  name: "CostCut",
  description: "成本压缩条 · 两条对比压到最短 + 结论巨字",
  tags: ["对撞并置", "生长描画"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    kicker: "OLD VS NEW",
    kickerZh: "比什么的成本 · 写这",
    oldZh: "旧做法",
    oldEn: "OLD WAY",
    oldPct: 100,
    oldValue: 100,
    oldNote: "很贵",
    newZh: "新做法",
    newEn: "NEW WAY",
    newPct: 12,
    newValue: 12,
    autoData: true,
    newNote: "很便宜",
    newIcon: "bolt",
    punch: "压到最低",
    punchEn: "MIN",
    oldAt: 0.3,
    newAt: 2.2,
    punchAt: 4.2,
    arrow: true,
    ...GLASS_DEFAULTS,
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    { key: "kicker", label: "眉题(EN)", type: "text" },
    { key: "kickerZh", label: "眉题中文", type: "text" },
    { key: "oldZh", label: "旧做法·中文", type: "text" },
    { key: "oldEn", label: "旧做法·EN", type: "text" },
    { key: "autoData", label: "按真实数值计算条长", type: "toggle" },
    { key: "oldValue", label: "旧做法·真实数值", type: "range", min: 0, max: 1000, step: 1 },
    { key: "oldPct", label: "旧做法·条长", type: "range", min: 10, max: 100, step: 1, unit: "%" },
    { key: "oldNote", label: "旧做法·条尾小注", type: "text" },
    { key: "newZh", label: "新做法·中文", type: "text" },
    { key: "newEn", label: "新做法·EN", type: "text" },
    { key: "newValue", label: "新做法·真实数值", type: "range", min: 0, max: 1000, step: 1 },
    { key: "newPct", label: "新做法·条长", type: "range", min: 2, max: 100, step: 1, unit: "%" },
    { key: "newNote", label: "新做法·条尾小注", type: "text" },
    { key: "newIcon", label: "新做法·图标(矢量名)", type: "text" },
    { key: "punch", label: "结论巨字", type: "text" },
    { key: "punchEn", label: "结论 EN 小字", type: "text" },
    { key: "oldAt", label: "旧条画出(s)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "newAt", label: "新条画出(s)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "punchAt", label: "巨字砸下(s)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "arrow", label: "两条之间的压缩箭头", type: "toggle" },
    ...GLASS_CONTROLS,
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: CostCut,
};

import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useElapsed } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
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
} from "./accent";

export interface KineticWordsParams {
  theme: "dark" | "light";
  position: "center" | "top" | "bottom";
  chunks: string; // 词块用 | 分隔,*关键词* 高亮
  holdMs: number; // 每块节奏(2026 趋势:600-900ms,慢而笃定)
  dimPast: boolean; // 已说过的块是否降调
  accent: string;
  offsetX?: number;
  offsetY?: number;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
}

/** *关键词* → 强调色 */
function renderChunk(text: string) {
  return text.split(/(\*[^*]+\*)/).map((seg, i) =>
    seg.startsWith("*") && seg.endsWith("*") ? (
      <span className="kw-key" key={i}>{seg.slice(1, -1)}</span>
    ) : (
      <span key={i}>{seg}</span>
    ),
  );
}

function KineticWordsClassic({ params, playToken }: EffectProps<KineticWordsParams>) {
  const { position, chunks, holdMs, dimPast, accent } = params;
  const elapsed = useElapsed(playToken, 20000);
  const list = chunks.split("|").map((s) => s.trim()).filter(Boolean);
  // 第 i 块在 400 + i*holdMs 时亮起
  const shown = Math.min(list.length, Math.max(0, Math.floor((elapsed - 200) / holdMs) + 1));

  return (
    <div
      data-fx-role="group" className={`hud ${glassClass(params.glass)} kw hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      {list.map((chunk, i) => {
        const on = i < shown;
        const isPast = dimPast && on && i < shown - 1;
        return (
          <div data-fx-role="label" className={`kw-chunk ${on ? "is-on" : ""} ${isPast ? "is-past" : ""}`} key={i}>
            {renderChunk(chunk)}
          </div>
        );
      })}
    </div>
  );
}

/* ───────── 垫底板版:逐帧照搬参考作品 board.html 的 renderAt(t) ─────────
   全部画面是卡片秒数 t 的纯函数(导出逐帧确定);只用行内样式,不吃 hud.css 的 .kw-* 规则。
   词块 = 近黑实底圆角板;从 1.5 倍、模糊、偏上方砸下,阻尼弹簧回弹;落地整组震一下、每个字依次下沉回弹、
   一道光痕横扫;左侧强调色竖线随每块落下逐段生长;新块落下时旧块字压暗去饱和、略缩左让;
   *关键词* 反白成强调色底块并扫一道高光;数字点强调色;最后一块字号最大并拉出下划线;退场自下而上向右上滑出。 */
const KP_PLATE = "rgba(14,14,17,0.90)";
const KP_CJK = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const KP_LATIN = '"SF Pro Display", "Helvetica Neue", "PingFang SC", sans-serif';
const KP_LAND = 0.11; // 从出现到「落地」的时间
const KP_FMIN = 0.58; // 字号最多缩到 58%:最后一块 76→44、带关键词块正文 52→30
const kpClamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const kpLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const kpOutCubic = (k: number) => 1 - Math.pow(1 - kpClamp(k, 0, 1), 3);
const kpInCubic = (k: number) => Math.pow(kpClamp(k, 0, 1), 3);
const kpInOut = (k: number) => {
  k = kpClamp(k, 0, 1);
  return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
};
/** 阻尼弹簧:0→1,带过冲 */
function kpSpring(u: number, zeta: number, w: number) {
  if (u <= 0) return 0;
  const wd = w * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w * u) * (Math.cos(wd * u) + ((zeta * w) / wd) * Math.sin(wd * u));
}
/** 衰减震荡(冲击震屏/字级余震) */
const kpRing = (u: number, amp: number, freq: number, decay: number) =>
  u < 0 ? 0 : amp * Math.exp(-decay * u) * Math.sin(u * freq * Math.PI * 2);

/* ── 字宽:用 canvas 量(系统字体,结果确定);没有 canvas 时按字符类别估 ── */
let kpCtx: CanvasRenderingContext2D | null | undefined;
const kpWidthCache = new Map<string, number>();
function kpMeasure(s: string, weight: number, family: string, size: number) {
  const key = `${weight}|${family}|${s}`;
  let em = kpWidthCache.get(key);
  if (em == null) {
    if (kpCtx === undefined) kpCtx = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
    if (kpCtx) {
      kpCtx.font = `${weight} 100px ${family}`;
      em = kpCtx.measureText(s).width / 100;
    } else {
      em = Array.from(s).reduce((w, c) => w + ((c.codePointAt(0) ?? 0) >= 0x2e80 ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : 0.56), 0);
    }
    kpWidthCache.set(key, em);
  }
  return em * size;
}

/** 一个字;key = 所属 *关键词* 色块的序号(-1 = 普通字)。同一色块在同一行里的字合成一个色块画 */
type KpUnit = { c: string; num: boolean; key: number };
const kpIsWord = (u: KpUnit) => /[A-Za-z0-9]/.test(u.c);
const kpIsPunct = (u: KpUnit) => /[，。、！？：；,.!?:;）)」』》]/.test(u.c);
const kpIsWide = (u?: KpUnit) => !!u && (u.c.codePointAt(0) ?? 0) >= 0x2e80;
/** "0 基础小白" / "提升 *Vibe Coding*" → 逐字单元 */
function kpUnits(text: string): KpUnit[] {
  const out: KpUnit[] = [];
  let k = 0;
  text.split(/(\*[^*]+\*)/).filter(Boolean).forEach((seg) => {
    if (seg.length > 2 && seg.startsWith("*") && seg.endsWith("*")) {
      const key = k++;
      Array.from(seg.slice(1, -1)).forEach((c) => out.push({ c, num: false, key }));
    } else Array.from(seg).forEach((c) => out.push({ c, num: /[0-9]/.test(c), key: -1 }));
  });
  // 数字和中文之间、关键词色块外侧的空格去掉:参考作品里这里是固定小间距(数字后 6px、色块前 18px),不是一整个空格
  return out.filter((u, i) => {
    if (u.key >= 0 || u.c !== " ") return true;
    const a = out[i - 1];
    const b = out[i + 1];
    if ((a && a.key >= 0) || (b && b.key >= 0)) return false;
    return !((a?.num && kpIsWide(b)) || (b?.num && kpIsWide(a)));
  });
}
/** 一行切成要画的块:同一色块的连续字并成一个 chip,其余一字一块 */
type KpPiece = { from: number; to: number; key: number };
function kpPieces(units: KpUnit[], from: number, to: number): KpPiece[] {
  const out: KpPiece[] = [];
  for (let i = from; i < to; i++) {
    const last = out[out.length - 1];
    if (units[i].key >= 0 && last && last.key === units[i].key) last.to = i + 1;
    else out.push({ from: i, to: i + 1, key: units[i].key });
  }
  // 行首行尾的空格不画
  return out.filter((pc, j) => !(pc.key < 0 && units[pc.from].c === " " && (j === 0 || pc.to === to)));
}

/** 三种块样式(参考作品 b1/b2/b3):普通块 64、带关键词块 52+色块 66、最后一块 76+下划线;f = 整体字号系数 */
function kpSpec(hasChip: boolean, isLast: boolean, f: number) {
  const base = hasChip
    ? { font: 52, lh: 92, pad: [8, 10, isLast ? 20 : 8, 24] }
    : isLast
      ? { font: 76, lh: 92, pad: [10, 26, 20, 24] }
      : { font: 64, lh: 80, pad: [10, 26, 14, 24] };
  return {
    font: base.font * f,
    lh: base.lh * f,
    pad: base.pad.map((p) => p * f),
    chipFont: 66 * f,
    chipLh: 84 * f,
    chipPadX: 18 * f,
    chipPadB: 4 * f,
    chipGap: 18 * f,
    numGap: 6 * f,
    ls: 1 * f,
  };
}
type KpSpec = ReturnType<typeof kpSpec>;

const kpChipText = (units: KpUnit[], pc: KpPiece) => units.slice(pc.from, pc.to).map((u) => u.c).join("").trim();
function kpPieceW(units: KpUnit[], pc: KpPiece, sp: KpSpec, lineStart: boolean) {
  if (pc.key >= 0) {
    const txt = kpChipText(units, pc);
    return kpMeasure(txt, 900, KP_LATIN, sp.chipFont) - 0.5 * Array.from(txt).length + 2 * sp.chipPadX + (lineStart ? 0 : sp.chipGap);
  }
  const u = units[pc.from];
  if (u.num) {
    const [gl, gr] = kpNumGaps(units, pc.from, sp);
    return kpMeasure(u.c, 900, KP_LATIN, sp.font) + sp.ls + gl + gr;
  }
  return kpMeasure(u.c, 800, KP_CJK, sp.font) + sp.ls;
}
/** 数字和紧挨着的中文之间留 6px(参考作品「0」后的 margin);[左, 右] */
function kpNumGaps(units: KpUnit[], i: number, sp: KpSpec): [number, number] {
  const pv = units[i - 1];
  const nx = units[i + 1];
  return [pv && pv.key < 0 && kpIsWide(pv) ? sp.numGap : 0, nx && nx.key < 0 && kpIsWide(nx) ? sp.numGap : 0];
}
const kpLineW = (units: KpUnit[], from: number, to: number, sp: KpSpec) =>
  kpPieces(units, from, to).reduce((w, pc, j) => w + kpPieceW(units, pc, sp, j === 0), 0);
/** 一块的断行:能一行就一行;否则在最均衡、且不拆英文词、行首不放标点、尽量不拆色块、优先在标点/空格后断的地方断成两行 */
function kpBreak(units: KpUnit[], sp: KpSpec, maxInner: number, allowTwo: boolean, greedy: boolean): number[] | null {
  const n = units.length;
  if (kpLineW(units, 0, n, sp) <= maxInner) return [];
  if (!allowTwo && !greedy) return null;
  const okAt = (at: number) => !(kpIsWord(units[at - 1]) && kpIsWord(units[at])) && !kpIsPunct(units[at]);
  if (greedy) {
    const cuts: number[] = [];
    let from = 0;
    let lastOk = -1;
    for (let i = 1; i < n; i++) {
      if (okAt(i)) lastOk = i;
      if (kpLineW(units, from, i + 1, sp) > maxInner) {
        const at = lastOk > from ? lastOk : i; // 退回最近一个能断的地方,实在没有才硬断
        cuts.push(at);
        from = at;
        lastOk = -1;
      }
    }
    return cuts;
  }
  let best: { at: number; cost: number } | null = null;
  for (let at = 1; at < n; at++) {
    if (!okAt(at)) continue;
    const w = Math.max(kpLineW(units, 0, at, sp), kpLineW(units, at, n, sp));
    if (w > maxInner) continue;
    const a = units[at - 1];
    const inKey = a.key >= 0 && a.key === units[at].key;
    const soft = kpIsPunct(a) || a.c === " " || units[at].c === " ";
    const cost = w * (inKey ? 1.25 : 1) * (soft ? 0.9 : 1);
    if (!best || cost < best.cost) best = { at, cost };
  }
  return best ? [best.at] : null;
}

const KP_RAIL_X = 22; // 词块离竖线的距离
function kpLayout(list: string[], f: number, maxPlateW: number, mode: "one" | "two" | "greedy") {
  const n = list.length;
  const gap = 20 * f;
  let top = 0;
  let W = 0;
  const blocks = [];
  for (let i = 0; i < n; i++) {
    const units = kpUnits(list[i]);
    const sp = kpSpec(units.some((u) => u.key >= 0), i === n - 1, f);
    const inner = maxPlateW - sp.pad[1] - sp.pad[3];
    const cuts = kpBreak(units, sp, inner, mode !== "one", mode === "greedy");
    if (!cuts) return null;
    const bounds = [0, ...cuts, units.length];
    const lines = bounds.slice(0, -1).map((a, li) => ({ from: a, to: bounds[li + 1] }));
    const lineWs = lines.map((l) => kpLineW(units, l.from, l.to, sp));
    const plateW = sp.pad[3] + Math.max(...lineWs) + sp.pad[1];
    const plateH = sp.pad[0] + lines.length * sp.lh + sp.pad[2];
    if (mode !== "greedy" && plateW > maxPlateW + 0.5) return null;
    // 字级余震按「画出来的第几块」排先后(色块算一个字)
    const order: number[] = [];
    let seq = 0;
    lines.forEach((l) => kpPieces(units, l.from, l.to).forEach((pc) => { order[pc.from] = seq++; }));
    blocks.push({ units, sp, lines, plateW, plateH, top, order });
    W = Math.max(W, KP_RAIL_X + plateW);
    top += plateH + (i < n - 1 ? gap : 0);
  }
  return { blocks, W: W + 4, H: top };
}

function KineticWordsPlate({ params, playToken }: EffectProps<KineticWordsParams>) {
  const { position, chunks, holdMs, dimPast, accent } = params;
  const bare = usePlateBare(); // 新动效·无底板:去掉每块词的深色底和投影;竖线、关键词色块、下划线都是内容,保留
  const tp = params as KineticWordsParams & { __t?: number; __start?: number; __end?: number };
  const tRaw = useCardElapsed(tp, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点(holdMs 排程)秒数不动,每块的动作本身按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const end = tp.__end;
  const dur = typeof end === "number" ? Math.max(0, end - (tp.__start ?? 0)) : null;
  const t = dur == null ? tRaw : Math.min(tRaw, dur);
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.blue;
  const list0 = chunks.split("|").map((s) => s.trim()).filter(Boolean);
  const list = list0.length ? list0 : [" "];
  const n = list.length;
  const hold = Math.max(0.1, (Number(holdMs) || 750) / 1000);
  const starts = list.map((_, i) => i * hold);
  // 每块砸下的力度:越往后越重,最后一块最重
  const kick = list.map((_, i) => (i === n - 1 ? 1.5 : Math.min(1.35, 1 + 0.15 * i)));

  // ── 安全区:卡片水平居中于 cx(三种落位都是),按 scale 绕中心放大 ──
  const extra = params as { scale?: number; __scale?: number; vTier?: string };
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const cx = SW / 2 + ox;
  // 人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:拉大就真的变大,手动拖开后卡宽锁住只平移;
  // 再按真实 scale、真实位置防出画(离画面边 48)
  const cx0 = SW / 2;
  let half = Math.min(cx0 - 48, SW - 48 - cx0);
  let overFace = false;
  if (!vertical) {
    if (cx0 - 1220 >= 160) half = Math.min(cx0 - 1220, SW - 48 - cx0); // 放在人脸右侧:左缘不越过 x=1220
    else if (700 - cx0 >= 160) half = Math.min(700 - cx0, cx0 - 48); // 放在人脸左侧:右缘不越过 x=700
    else overFace = true;
  }
  const frameHalf = Math.min(cx - 48, SW - 48 - cx) / s;
  const maxW = Math.max(240, 2 * Math.min(half, frameHalf)) * 0.99; // 字宽是 canvas 实测的,只留 1% 余量
  const vHalf = vertical && (extra.vTier ?? "still") === "half";
  // 横版居中会压脸:整块挪到人脸下方,上缘挂在 y=712(锚点改成顶挂、绕上缘中点缩放);
  // 能不能放下只按默认位置(offsetY=0)判,拖开就照拖,只防出画
  const below = !vertical && position === "center";
  // 竖直方向:算出这张卡缩放后的上下缘;超出可用范围时整块往里挪(shiftV,屏幕像素),挪了还放不下才算不合格。
  // 躲脸(脸下方 712 / 半让线 690 / 脸下 710)只按默认大小、默认位置(scale=1、offsetY=0)算;出画按真实 scale、offsetY 算
  const vRect = (H: number) => {
    if (below) {
      const topE = 712 + oy;
      const botE = topE + H * s;
      const shift = topE < 40 ? 40 - topE : botE > SH - 40 ? SH - 40 - botE : 0;
      return { fits: 712 + H <= SH - 48 && H * s <= SH - 88, shift }; // 比 40 多留 8:落地震屏和呼吸会往下晃几像素
    }
    const top0At = (y: number) => (position === "top" ? 110 + y : position === "bottom" ? SH - 120 + y - H : vHalf ? 96 + y : SH / 2 + y - H / 2);
    const m = vertical ? 48 : 40;
    let lo = m;
    let hi = SH - m;
    if (vHalf && position !== "bottom") hi = 690; // 竖版半让:不压到下半屏的人
    if (overFace && position === "bottom") lo = 710; // 横版底部压在脸下方:上缘不越过 y=710
    const top0 = top0At(0);
    const faceShift = top0 < lo ? lo - top0 : top0 + H > hi ? hi - (top0 + H) : 0;
    const cy = top0At(oy) + H / 2 + faceShift;
    const topE = cy - (H * s) / 2;
    const botE = cy + (H * s) / 2;
    const frameShift = topE < m ? m - topE : botE > SH - m ? SH - m - botE : 0;
    return { fits: H <= hi - lo && H * s <= SH - 2 * m, shift: faceShift + frameShift };
  };
  const fitsV = (H: number) => vRect(H).fits;
  type KpL = NonNullable<ReturnType<typeof kpLayout>>;
  let lay: KpL | null = null;
  // 差得不多时(缩到 80% 以内能放下)整块微缩比拆行好看:词块都是短语,「提升 / Vibe Coding」拆两行很难看;再不行先拆两行、再缩字号;最后兜底按宽贪心折行
  for (let f = 1; f >= 0.8 - 1e-6 && !lay; f -= 0.01) {
    const L = kpLayout(list, f, maxW - KP_RAIL_X - 4, "one");
    if (L && fitsV(L.H)) lay = L;
  }
  for (let f = 1; f >= KP_FMIN - 1e-6 && !lay; f -= 0.01) {
    const L = kpLayout(list, f, maxW - KP_RAIL_X - 4, "two");
    if (L && fitsV(L.H)) lay = L;
  }
  // 最小字号还放不下:宽度上尽量用均衡的两行,两行也放不下才贪心多折几行(宁可多一行也不出画)
  if (!lay) lay = kpLayout(list, KP_FMIN, maxW - KP_RAIL_X - 4, "two") ?? (kpLayout(list, KP_FMIN, maxW - KP_RAIL_X - 4, "greedy") as KpL);
  const { blocks, W, H } = lay;
  // 脸下方那条带(712~1040)最小字号也放不下:最后才整块缩小
  const fitK = below ? Math.min(1, (SH - 48 - 712) / H, (SH - 88) / (H * s)) : 1;
  const shiftV = below ? vRect(H * fitK).shift / s : vRect(H).shift / s; // 卡内坐标(锚点外层已经乘过 scale)
  const anchorFix = below
    ? ({ top: 712, bottom: "auto", ["--anchor-tf" as string]: "translateX(-50%)", transformOrigin: "50% 0" } as CSSProperties)
    : null;
  const railEnd = blocks.map((b, i) => b.top + b.plateH + (i === n - 1 ? 2 : 0));

  // 退场:自下而上依次向右上滑出(每块 0.2s,错开 0.05s),竖线同时收走
  const outLen = Math.max(0.3, 0.2 + 0.05 * (n - 1)) / spd;
  const out0 = dur == null ? Infinity : dur - outLen;
  const out = dur == null ? 0 : kpClamp((t - out0) / outLen, 0, 1);

  // 整体震屏:所有落地冲击叠加;呼吸:极轻漂浮
  let sx = 0;
  let sy = 0;
  let rot = 0;
  for (let i = 0; i < n; i++) {
    const u = (t - starts[i]) * spd - KP_LAND;
    sy += kpRing(u, 7 * kick[i], 9, 11);
    sx += kpRing(u, -3 * kick[i], 7, 12);
    rot += kpRing(u, 0.35 * kick[i], 6, 10);
  }
  const breathe = Math.sin(t * spd * 2.1) * 1.6;

  // 竖线随词块生长
  let railH = 0;
  for (let i = 0; i < n; i++) {
    const ru = (t - starts[i]) * spd - 0.04;
    const g = kpOutCubic(ru / 0.32);
    if (ru > 0) railH = kpLerp(i === 0 ? 0 : railEnd[i - 1], railEnd[i], g);
  }

  return (
    // 有终点时退场由自己收,行内 opacity:1 盖掉 hud.css 通用的 [data-outro] .hud 淡出,免得叠两层提前变淡
    <div className={`hud hud-anchor hud-anchor--${position}`} style={{ ...offsetVars(params), ...anchorFix, ...(dur != null ? { opacity: 1 } : null) }}>
      <div
        style={{
          position: "relative", width: W, height: H, fontFamily: KP_CJK, WebkitFontSmoothing: "antialiased", filter: bare ? BARE_SHADOW : undefined,
          transform: `translate(${sx.toFixed(2)}px,${(sy + breathe + shiftV).toFixed(2)}px) rotate(${rot.toFixed(3)}deg)${fitK < 1 ? ` scale(${fitK.toFixed(4)})` : ""}`,
          ...(fitK < 1 ? { transformOrigin: "50% 0" } : null),
        }}
      >
        <div
          style={{
            position: "absolute", left: 0, top: 0, width: 6, height: railH, background: acc, borderRadius: 3,
            boxShadow: `0 0 18px color-mix(in srgb, ${acc} 45%, transparent)`, transformOrigin: "top",
            opacity: +(1 - kpInCubic(out)).toFixed(3), transform: `scaleY(${(1 - kpInCubic(out)).toFixed(3)})`,
          }}
        />
        {blocks.map((b, i) => {
          const u = (t - starts[i]) * spd; // 卡点之后的动作秒数(按 1 倍速计)
          if (u < 0) return null;
          const { sp, units } = b;
          // 砸入:从 1.5 倍大、模糊、偏上方,猛落到 1 倍并弹一下
          const k = kpSpring(u, 0.42, 7.5);
          const sc = kpLerp(1.5 + 0.12 * (kick[i] - 1), 1, k);
          const yIn = kpLerp(-30, 0, k);
          const blur = Math.max(0, 14 * (1 - kpOutCubic(u / KP_LAND)));
          let op = kpOutCubic(u / 0.07);
          // 被下一块顶上来之后:变暗、略缩、往左让一点
          const dim = dimPast && i < n - 1 ? kpInOut(((t - starts[i + 1]) * spd - 0.02) / 0.3) : 0;
          const ds = kpLerp(1, 0.94, dim);
          const dx = kpLerp(0, -6, dim);
          // 收尾:自下而上依次向右上滑出
          const oe = dur == null ? 0 : kpInCubic(((t - out0) * spd - (n - 1 - i) * 0.05) / 0.2);
          op *= 1 - oe;
          const oxx = kpLerp(0, 90, oe);
          const oyy = kpLerp(0, -24, oe);
          // 冲击光痕
          const fu = u - KP_LAND + 0.02;
          const fk = fu / 0.32;
          const flashOn = fu > 0 && fu < 0.32;
          // 关键词色块:落地后一道高光扫过
          const su = (u - 0.32) / 0.55;
          const chOp = +kpLerp(1, bare ? 0.88 : 0.4, dim).toFixed(3); // 无底板时前面的块只退到 0.88,压亮画面也看得清
          const chFilter = dim > 0 ? `saturate(${kpLerp(1, 0.3, dim).toFixed(3)})` : "none";
          // 字级余震:落地后每个字依次轻轻下沉再回弹(色块算一个字)
          const chTf = (ci: number) => {
            const cu = u - KP_LAND - ci * 0.028;
            const cy = kpRing(cu, 5 * kick[i], 3.2, 9);
            const csk = kpRing(cu, -2.2, 2.6, 8);
            return `translateY(${cy.toFixed(2)}px) scaleY(${(1 - csk / 60).toFixed(4)})`;
          };
          return (
            <div
              key={i}
              style={{
                position: "absolute", left: KP_RAIL_X, top: b.top, transformOrigin: "0% 50%",
                opacity: +op.toFixed(3), filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none",
                transform: `translate(${(dx + oxx).toFixed(2)}px,${(yIn + oyy).toFixed(2)}px) scale(${(sc * ds).toFixed(4)})`,
              }}
            >
              <div
                style={{
                  position: "relative", overflow: "hidden", display: "inline-flex", flexDirection: "column", alignItems: "flex-start",
                  padding: sp.pad.map((p) => `${p}px`).join(" "), background: bare ? undefined : KP_PLATE, borderRadius: 12,
                  boxShadow: bare ? undefined : `0 ${kpLerp(14, 22, 1 - k).toFixed(1)}px ${kpLerp(34, 60, 1 - k).toFixed(1)}px rgba(0,0,0,${kpLerp(0.38, 0.2, dim).toFixed(3)}), inset 0 0 0 1px rgba(255,255,255,.07)`,
                  color: "#fff", fontWeight: 800, letterSpacing: sp.ls, whiteSpace: "nowrap", fontSize: sp.font, lineHeight: `${sp.lh}px`,
                }}
              >
                {b.lines.map((ln, li) => (
                  <div key={li} style={{ display: "flex", alignItems: "center", height: sp.lh }}>
                    {kpPieces(units, ln.from, ln.to).map((pc, j) => {
                      const ci = pc.from;
                      const base = { display: "inline-block", transform: chTf(b.order[ci]), opacity: chOp, filter: chFilter } as const;
                      if (pc.key >= 0) {
                        return (
                          <span
                            key={ci}
                            style={{
                              ...base, position: "relative", overflow: "hidden", background: acc, color: "#121214",
                              fontFamily: KP_LATIN, fontWeight: 900, fontSize: sp.chipFont, lineHeight: `${sp.chipLh}px`,
                              padding: `0 ${sp.chipPadX}px ${sp.chipPadB}px`, marginLeft: j === 0 ? 0 : sp.chipGap,
                              borderRadius: 8, letterSpacing: -0.5,
                            }}
                          >
                            {kpChipText(units, pc)}
                            <i
                              style={{
                                position: "absolute", top: -20, bottom: -20, width: 70, left: 0,
                                background: "linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.75) 50%, rgba(255,255,255,0) 100%)",
                                transform: `translateX(${kpLerp(-120, kpPieceW(units, pc, sp, true) + 60, kpInOut(su)).toFixed(1)}px) skewX(-18deg)`,
                                opacity: su > 0 && su < 1 ? 1 : 0,
                              }}
                            />
                          </span>
                        );
                      }
                      const un = units[ci];
                      if (un.c === " ") return <span key={ci} style={{ ...base, whiteSpace: "pre" }}> </span>;
                      if (un.num) {
                        return (
                          <span key={ci} style={{ ...base, color: acc, fontFamily: KP_LATIN, fontWeight: 900, marginLeft: kpNumGaps(units, ci, sp)[0], marginRight: kpNumGaps(units, ci, sp)[1] }}>
                            {un.c}
                          </span>
                        );
                      }
                      return <span key={ci} style={base}>{un.c}</span>;
                    })}
                  </div>
                ))}
                {i === n - 1 && (
                  // 收束句:下划线拉出
                  <i
                    style={{
                      position: "absolute", left: sp.pad[3], right: sp.pad[1], bottom: 12 * (sp.font / 76), height: 7 * (sp.font / 76),
                      background: acc, borderRadius: 4, transformOrigin: "left center",
                      transform: `scaleX(${kpOutCubic((u - 0.16) / 0.38).toFixed(4)})`,
                    }}
                  />
                )}
              </div>
              <div
                style={{
                  position: "absolute", left: 0, top: "50%", height: 3, marginTop: -1.5, width: "100%", pointerEvents: "none",
                  background: `linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.45), rgba(255,255,255,0)), linear-gradient(90deg, transparent, ${acc}, transparent)`,
                  transformOrigin: "0 50%",
                  opacity: flashOn ? +((1 - fk) * 0.9).toFixed(3) : 0,
                  transform: flashOn ? `translateX(${kpLerp(-40, 260, kpOutCubic(fk)).toFixed(1)}px) scaleX(${kpLerp(0.4, 1.1, kpOutCubic(fk)).toFixed(3)})` : "none",
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** 醒目=垫底板时换成 KineticWordsPlate(逐帧动画版);其余情况原卡原样 */
function KineticWords(props: EffectProps<KineticWordsParams>) {
  return useEmph() === "plate" ? <KineticWordsPlate {...props} /> : <KineticWordsClassic {...props} />;
}

export const kineticWordsDef: EffectDef<KineticWordsParams> = {
  id: "kinetic-words",
  vTier: "half",
  name: "KineticWords",
  description: "逐词大字钩子 · 词块按节奏砸出",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    chunks: "开场三秒|一句设问|把观众|*钉在屏幕上*",
    holdMs: 750,
    dimPast: true,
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
        { label: "居中", value: "center" },
        { label: "顶部", value: "top" },
        { label: "底部", value: "bottom" },
      ],
    },
    { key: "chunks", label: "词块(| 分隔,*关键词* 高亮)", type: "text" },
    { key: "holdMs", label: "每块节奏", type: "range", min: 300, max: 1500, step: 50, unit: "ms" },
    { key: "dimPast", label: "旧块降调", type: "toggle" },
    { key: "accent", label: "关键词颜色", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
  ],
  Component: KineticWords,
};

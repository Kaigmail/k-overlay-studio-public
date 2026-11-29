import type { EffectDef, EffectProps } from "../types";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { VecIcon } from "./vecIcons";
import { ACCENT_OPTIONS, ACCENT_VAR, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, THEME_OPTIONS, REFLOW_CONTROL } from "./accent";
import { clamp01, easeOut, hash, secList, spring } from "./libraryKinetic";

export interface FollowCtaParams {
  theme: "dark" | "light";
  position: "left" | "center";
  /** 头像图路径(空 = 用名字首字) */
  avatar: string;
  name: string;
  sub: string;
  btn: string;
  btnDone: string;
  /** 点完后弹出的一句(*关键词* 高亮,空 = 不显示) */
  line: string;
  /** 卡点(相对本卡 start,秒):点下关注 | 金句出现 */
  times: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  __start?: number;
}

const BITS = 12;
const px = (v: number) => `${v.toFixed(1)}px`;

/**
 * 点个关注:头像名片滑进来,鼠标指针移到「+ 关注」上点下去,
 * 按钮一压一弹变成「✓ 已关注」、迸出小碎片,下面弹出一句收尾。
 * 全部按时间轴逐帧算,预览和导出同一时间点画面一致。
 */
function FollowCtaClassic({ params, playToken }: EffectProps<FollowCtaParams>) {
  const { position, avatar, name, sub, btn, btnDone, line, accent } = params;
  const t = useCardElapsed(params, playToken);
  const [clickAt = 1.2, lineAt = 2.0] = secList(params.times);
  const inP = spring(t, 11, 16);
  const C = t - clickAt;
  const done = C >= 0;
  // 指针:点击前 0.6s 从右下角滑到按钮上,点下时一缩,点完移开
  const move = easeOut(clamp01((t - (clickAt - 0.6)) / 0.5));
  const away = done ? easeOut(clamp01((C - 0.25) / 0.4)) : 0;
  const press = done && C < 0.12 ? 0.8 : 1;
  const btnScale = done ? 1 + 0.12 * Math.exp(-9 * C) * Math.cos(22 * C) : C > -0.08 ? 0.92 : 1;
  const Lk = t - lineAt;
  const lineParts = (line || "").split(/(\*[^*]+\*)/).filter(Boolean);

  return (
    <div
      data-fx-role="group"
      className={`hud fct hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div
        className="fct-card"
        style={{ opacity: clamp01(t / 0.15), transform: `translateX(${px((1 - inP) * -90)})` }}
      >
        <span className="fct-avatar">
          {avatar ? <img src={avatar} alt="" /> : <b>{name.slice(0, 1)}</b>}
        </span>
        <span className="fct-text">
          <span data-fx-role="label" className="fct-name">{name}</span>
          {sub && <span data-fx-role="label" className="fct-sub">{sub}</span>}
        </span>
        <span className="fct-btnwrap">
          <span
            data-fx-role="label"
            className={`fct-btn ${done ? "is-done" : ""}`}
            style={{ transform: `scale(${btnScale.toFixed(3)})` }}
          >
            {done ? <VecIcon name="check" size={26} /> : <b>+</b>}
            {done ? btnDone : btn}
          </span>
          {done && C < 0.6 && (
            <span className="fct-fx" aria-hidden>
              {Array.from({ length: BITS }, (_, m) => {
                const th = (m / BITS) * Math.PI * 2 + hash(m) * 0.4;
                const v = 160 + hash(m + 7) * 140;
                return (
                  <i
                    key={m}
                    className="fct-bit"
                    style={{ opacity: 1 - C / 0.6, transform: `translate(${px(Math.cos(th) * v * C)}, ${px(Math.sin(th) * v * C)})` }}
                  />
                );
              })}
            </span>
          )}
          {t > clickAt - 0.6 && away < 1 && (
            <span
              className="fct-cursor"
              style={{
                transform: `translate(${px(140 * (1 - move) + 60 * away)}, ${px(120 * (1 - move) + 90 * away)}) scale(${press})`,
                opacity: 1 - away,
              }}
            >
              <svg viewBox="0 0 24 24" width="44" height="44" aria-hidden>
                <path d="M4 2 L4 19 L8.5 15 L11.5 22 L14.5 20.7 L11.6 14 L18 14 Z" fill="#fff" stroke="#111" strokeWidth="1.4" strokeLinejoin="round" />
              </svg>
            </span>
          )}
        </span>
      </div>

      {lineParts.length > 0 && Lk >= 0 && (
        <div className="fct-line" style={{ opacity: clamp01(Lk / 0.15), transform: `translateY(${px((1 - spring(Lk, 12, 16)) * 30)})` }}>
          {lineParts.map((part, i) =>
            part.startsWith("*") && part.endsWith("*") ? (
              <span key={i} className="tcl-hot">{part.slice(1, -1)}</span>
            ) : (
              <span key={i}>{part}</span>
            ),
          )}
        </div>
      )}
    </div>
  );
}

/* ───────────── 醒目 · 垫底板:「点个关注」名片,动法逐拍照搬隔离 Opus 的一次性作品 ───────────── */

// 参考作品的纯函数工具,原样搬
const fClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const fProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : fClamp((t - a) / (b - a), 0, 1)); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const fLerp = (a: number, b: number, p: number) => a + (b - a) * p;
const fOut = (p: number) => 1 - Math.pow(1 - p, 3);
const fIn = (p: number) => p * p * p;
const fInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
/** 阻尼弹簧:0→1,带一次过冲 */
const fSpring = (dt: number, freq: number, damp: number) => (dt <= 0 ? 0 : 1 - Math.exp(-damp * dt) * Math.cos(freq * dt));

const F_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const F_MIN_W = 660; // 参考作品名片宽(短内容就是这个样子)
const F_MAX_W = 900; // 长内容最多铺到这么宽,再长就换行
const F_GAP = 16; // 名片和收尾句之间
const F_SPARK_COLORS = ["#ffb23d", "#ff8a3d", "#ffd76a", "#f2702e"];
const F_SPARKS = Array.from({ length: 10 }, (_, i) => ({
  ang: (i / 10) * Math.PI * 2 + (i % 2 ? 0.18 : -0.1),
  dist: i % 2 ? 62 : 84,
  size: i % 3 === 0 ? 1.2 : 0.8,
}));
const F_CHECK_LEN = 26;

/* 排版估宽(只用来决定断行/缩字号):中日韩/全角 1em,大写 0.68,空格 0.3,其余 0.56 */
const fGlyph = (ch: string) => (/[⺀-￿]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : 0.56);
const fTextW = (s: string, fs: number, lsPx: number) => Array.from(s).reduce((w, ch) => w + fGlyph(ch) * fs + lsPx, 0);
const F_PUNCT = /[，。、；：！？,.;:!?）)」』”’》%]/;
const F_LATIN = /[A-Za-z0-9]/;

/** 一段文字最多两行:先原字号一行 → 原字号起两行往下缩 → 下限字号贪心折行 */
function fFit(s: string, maxW: number, base: number, min: number, lsEm: number) {
  if (fTextW(s, base, lsEm * base) <= maxW) return { fs: base, lines: [s] };
  const cs = Array.from(s);
  let best: [string, string] | null = null;
  let bestD = Infinity;
  const total = fTextW(s, 1, 0);
  for (let i = 1; i < cs.length; i++) {
    if (F_PUNCT.test(cs[i])) continue; // 行首不放标点
    if (F_LATIN.test(cs[i - 1]) && F_LATIN.test(cs[i])) continue; // 不拆英文单词
    const a = cs.slice(0, i).join("").trimEnd();
    const b = cs.slice(i).join("").trimStart();
    if (!a || !b) continue;
    // 标点/空格后面断最自然:两行都放得下原字号时优先在那儿断
    const fitsBase = Math.max(fTextW(a, base, lsEm * base), fTextW(b, base, lsEm * base)) <= maxW;
    const d = Math.abs(fTextW(a, 1, 0) - total / 2) - (fitsBase && (cs[i - 1] === " " || F_PUNCT.test(cs[i - 1])) ? total * 0.25 : 0);
    if (d < bestD) (bestD = d), (best = [a, b]);
  }
  if (best) {
    for (let fs = base; fs >= min; fs--)
      if (Math.max(fTextW(best[0], fs, lsEm * fs), fTextW(best[1], fs, lsEm * fs)) <= maxW) return { fs, lines: best };
  }
  const lines: string[] = [];
  let cur = "";
  cs.forEach((ch) => {
    if (cur && fTextW(cur + ch, min, lsEm * min) > maxW) (lines.push(cur), (cur = ch === " " ? "" : ch));
    else cur += ch;
  });
  if (cur) lines.push(cur);
  return { fs: min, lines };
}

/** 安全区下整块最大宽(未乘 scale 前):横版左锚不过 x700、右锚不过 x1220;居中和竖版左右各留 48 */
function fMaxWidth(position: string, vertical: boolean, ox: number, s: number) {
  const SW = vertical ? 1080 : 1920;
  // 人脸线只按默认位置(offsetX=0)、默认大小(scale=1)算:拉大/拖开就真的变大或平移;出画按真实 scale/offset
  if (position === "left") {
    const frame = (SW - 48 - 120 - ox) / s;
    return vertical ? frame : Math.min(700 - 120, frame);
  }
  if (position === "right") {
    const frame = (SW - 120 + ox - 48) / s; // 右锚从右边缘缩放(右缘固定往左长),只防左缘出画
    return vertical ? frame : Math.min(SW - 120 - 1220, frame);
  }
  return (SW - 96 - 2 * Math.abs(ox)) / s;
}

type FUnit = { text: string; key: boolean; w: number };

function FollowCtaPlate({ params, playToken }: EffectProps<FollowCtaParams>) {
  const bare = usePlateBare(); // 新动效·无底板:名片本身是内容保留,只去掉收尾句的深色胶囊
  const { position, avatar, name, sub, btn, btnDone, line, accent } = params;
  const t = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点(times)秒数不动,卡点之后的动作按它加快
  const ta = t * spd; // 以卡起点为锚的动作用的「按 1 倍速计的流逝秒数」
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const [T_CLICK = 1.2, T_TAG = 2.0] = secList(params.times);
  const end = (params as { __end?: number }).__end;
  // 有 __end 才退场(参考作品:收尾句提前 0.5s 压扁上收,名片最后 0.42s 上移模糊淡出,结束那一刻全清空)
  const T_END = typeof end === "number" ? Math.max(0, end - (params.__start ?? 0)) : Infinity;
  const isRef = !accent;
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.orange;
  // 没选色时用参考作品原配色;别的强调色按同样的明暗关系从强调色派生
  const accGrad = isRef
    ? "linear-gradient(140deg,#ffcf5a 0%,#ff9a3d 55%,#e8622c 100%)"
    : `linear-gradient(140deg, color-mix(in srgb, ${acc} 55%, #fff) 0%, ${acc} 55%, color-mix(in srgb, ${acc} 75%, #000) 100%)`;
  const chipGrad = isRef
    ? "linear-gradient(135deg,#ffd76a,#ff9a3d 70%,#f2702e)"
    : `linear-gradient(135deg, color-mix(in srgb, ${acc} 55%, #fff), ${acc} 70%, color-mix(in srgb, ${acc} 80%, #000))`;
  const accLine = isRef ? "#ff9a3d" : acc;
  const accCheck = isRef ? "#e8862c" : acc;
  const accGlow = isRef ? "#ffc25a" : acc;
  const sparkColors = isRef ? F_SPARK_COLORS : [acc, acc, `color-mix(in srgb, ${acc} 55%, #fff)`, acc];

  // ── 排版:安全区 → 名片宽 → 名字/介绍/收尾句换行或缩字号 ──
  const extra = params as { scale?: number };
  const cardScale = Math.max(0.2, Number(extra.scale) || 1);
  // 锁住版式(默认):排版按没拖动时的安全区算,拖到哪样子都不变,出画只靠下面整块等比缩;
  // 打开 reflowOnDrag 才按拖动后剩多宽重新排
  const ox = params.offsetX ?? 0;
  const fitW = fMaxWidth(position, vertical, ox, cardScale) * 0.97;
  const safeW = params.reflowOnDrag ? fitW : fMaxWidth(position, vertical, 0, cardScale) * 0.97;
  // 安全区窄(左/右锚点)时名片先收窄(不窄于 420),不整体缩小,免得小字缩到看不清
  const avail = Math.max(420, Math.min(F_MAX_W, safeW));
  const btnW = Math.round(Math.max(132, fTextW(btn, 23, 2) + 44, 24 + 6 + fTextW(btnDone, 23, 2) + 40));
  const nameW0 = fTextW(name, 31, 1);
  const bioW0 = sub ? fTextW(sub, 20, 0.5) : 0;
  const cardW = Math.round(fClamp(110 + Math.max(nameW0, bioW0) + 24 + btnW + 20, Math.min(F_MIN_W, avail), avail));
  const textW = cardW - 110 - 24 - btnW - 20;
  const nm = fFit(name, textW, 31, 26, 1 / 31);
  const bi = sub ? fFit(sub, textW, 20, 18, 0.5 / 20) : { fs: 20, lines: [] as string[] };
  const nameLH = nm.fs * 1.2;
  const bioTop = 20 + nm.lines.length * nameLH + 5;
  const bioLH = bi.fs * 1.25;
  const cardH = Math.round(Math.max(108, (sub ? bioTop + bi.lines.length * bioLH : 20 + nm.lines.length * nameLH) + 22));

  // 收尾句:*重点词* 做成实心标签(整块算一个字),其余逐字
  const units: FUnit[] = [];
  (line || "").split(/(\*[^*]+\*)/).filter(Boolean).forEach((part) => {
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) units.push({ text: part.slice(1, -1), key: true, w: 0 });
    else Array.from(part).forEach((c) => units.push({ text: c, key: false, w: 0 }));
  });
  const unitW = (u: FUnit, fs: number) =>
    u.key ? fTextW(u.text, fs * 1.05, 1) + 28 + 20 : fTextW(u.text, fs, 2);
  const tagMax = avail;
  const rowW = (us: FUnit[], fs: number) => us.reduce((a, u) => a + unitW(u, fs), 0) + 68;
  let tagFs = 40;
  let tagRows: number[][] = [units.map((_, i) => i)];
  if (units.length && rowW(units, 40) > tagMax) {
    // 先换行:在最均衡、不拆英文词、行首不是标点的地方断成两行;两行还放不下再缩(不小于 30)
    let bestAt = -1;
    let bestD = Infinity;
    const tot = rowW(units, 40);
    let acc0 = 68;
    for (let i = 1; i < units.length; i++) {
      acc0 += unitW(units[i - 1], 40);
      const u = units[i];
      const prev = units[i - 1];
      if (!u.key && F_PUNCT.test(u.text)) continue;
      if (!u.key && !prev.key && F_LATIN.test(u.text) && F_LATIN.test(prev.text)) continue;
      // 标点后面断最自然:两行都放得下原字号时优先在那儿断
      const fitsBase = Math.max(rowW(units.slice(0, i), 40), rowW(units.slice(i), 40)) <= tagMax;
      const d = Math.abs(acc0 - 34 - (tot - 68) / 2) - (fitsBase && !prev.key && F_PUNCT.test(prev.text) ? (tot - 68) * 0.25 : 0);
      if (d < bestD) (bestD = d), (bestAt = i);
    }
    if (bestAt > 0) {
      const r0 = units.slice(0, bestAt);
      const r1 = units.slice(bestAt);
      while (tagFs > 30 && Math.max(rowW(r0, tagFs), rowW(r1, tagFs)) > tagMax) tagFs--;
      tagRows = [r0.map((_, i) => i), r1.map((_, i) => i + bestAt)];
    } else {
      while (tagFs > 30 && rowW(units, tagFs) > tagMax) tagFs--;
    }
  }
  const tagRowH = Math.max(52, tagFs * 1.3);
  const tagH = units.length ? (tagRows.length === 1 ? 70 : tagRows.length * tagRowH + 18) : 0;
  const tagW = units.length ? Math.min(tagMax, Math.max(...tagRows.map((r) => rowW(r.map((i) => units[i]), tagFs)))) : 0;
  const boxW = Math.max(cardW, tagW);
  const boxH = cardH + (units.length ? F_GAP + tagH : 0);
  // 安全区连最窄的名片都放不下时,整块等比缩小
  const k = Math.min(1, Math.max(60, fitW) / boxW);
  // 占位高度按参考作品的一行版算:内容换行变高时只往下长,居中锚点不会把名片顶出画面上沿
  const baseH = Math.min(boxH, 108 + (units.length ? F_GAP + 70 : 0));
  const pos: string = position; // 参数只有左/居中,但拖成别的锚点(右)时也照样排
  const align = pos === "left" ? "flex-start" : pos === "right" ? "flex-end" : "center";
  const originX = pos === "left" ? "0%" : pos === "right" ? "100%" : "50%";
  const centered = (params as { centerOnStage?: boolean }).centerOnStage === true; // 换卡居中时缩放原点交给 CSS

  // ===== 名片进场:弹簧从上方落下;退场:end 前 0.42s 起向上收走 =====
  const cIn = fSpring(ta, 15, 9);
  const cOp = fOut(fProg(ta, 0, 0.16));
  const cOut = Number.isFinite(T_END) ? fIn(fProg(t, T_END - 0.42 / spd, T_END)) : 0;
  const cy = fLerp(-70, 0, cIn) - 90 * cOut;
  const cs = fLerp(0.86, 1, cIn) - 0.08 * cOut;
  // 内部元素错落跟进
  const aIn = fSpring(ta - 0.04, 18, 10);
  const breath = ta > 0.4 ? Math.sin((ta - 0.4) * 2.6) * 0.02 : 0;
  const nIn = fOut(fProg(ta, 0.06, 0.3));
  const bIn = fOut(fProg(ta, 0.1, 0.36));

  // ===== 按钮:T_CLICK 被点(按下缩到 0.88 → 回弹) =====
  const C = (t - T_CLICK) * spd; // 点下之后按 1 倍速计的流逝秒数
  const press = C < 0 ? 0 : C < 0.06 ? fOut(fProg(C, 0, 0.06)) : 0;
  const rel = fSpring(C - 0.06, 26, 11);
  const bs = C < 0.06 ? 1 - 0.12 * press : fLerp(0.88, 1, rel);
  const m = fInOut(fProg(C, 0.04, 0.25)); // 深墨 → 暖米
  const btnBg = `rgb(${Math.round(fLerp(29, 255, m))},${Math.round(fLerp(26, 240, m))},${Math.round(fLerp(22, 214, m))})`;
  const t1Op = 1 - fOut(fProg(C, 0.03, 0.13));
  const t1Y = -14 * fOut(fProg(C, 0.03, 0.15));
  const t2 = fOut(fProg(C, 0.11, 0.27));
  const chk = F_CHECK_LEN * (1 - fOut(fProg(C, 0.15, 0.35)));
  const rp = fProg(C, 0, 0.45);
  const rippleS = fLerp(0.15, 1, fOut(rp));
  const rippleOp = rp > 0 && rp < 1 ? 0.85 * (1 - fIn(rp)) : 0;
  const sp = fProg(C, 0.02, 0.5);
  const sh = fInOut(fProg(C, 0.25, 0.9)); // 点完后光泽扫过名片

  // ===== 收尾句:T_TAG 弹出;end 前 0.5s 压扁上收 =====
  const TG = (t - T_TAG) * spd; // 金句出现之后按 1 倍速计的流逝秒数
  const tagIn = fSpring(TG, 16, 9);
  const tagOp = fOut(fProg(TG, 0, 0.14));
  const tOut = Number.isFinite(T_END) ? fIn(fProg(t, T_END - 0.5 / spd, T_END - 0.14 / spd)) : 0;
  const ty = fLerp(-26, 0, tagIn) - 30 * tOut;
  const tsx = fLerp(0.6, 1, tagIn) * (1 - 0.15 * tOut);
  const tsy = fLerp(0.6, 1, tagIn) * (1 - 0.3 * tOut);

  const renderUnit = (i: number) => {
    const u = units[i];
    const st = 0.06 + i * 0.035; // 相对金句出现的起点(1 倍速秒)
    const p = fSpring(TG - st, 20, 10);
    const o = fOut(fProg(TG, st, st + 0.1));
    if (!u.key) {
      return (
        <span key={i} style={{ display: "inline-block", fontSize: tagFs, fontWeight: 800, color: "#fffaf0", letterSpacing: 2, opacity: o, transform: `translateY(${fLerp(22, 0, p).toFixed(2)}px)` }}>
          {u.text === " " ? " " : u.text}
        </span>
      );
    }
    // 重点词:落定后放大一拍 + 光圈外扩,之后轻呼吸
    const pop = fProg(TG, st + 0.18, st + 0.5);
    const popS = pop > 0 && pop < 1 ? Math.sin(pop * Math.PI) * 0.22 : 0;
    const aiBreath = TG > st + 0.5 ? Math.sin((TG - st - 0.5) * 4.2) * 0.03 : 0;
    const gp = fProg(TG, st + 0.22, st + 0.75);
    const chipFs = tagFs * 1.05;
    return (
      <span
        key={i}
        style={{
          position: "relative", display: "inline-block", margin: "0 10px", padding: "0 14px",
          height: chipFs * 1.24, lineHeight: `${(chipFs * 1.24).toFixed(1)}px`, borderRadius: 14,
          fontSize: chipFs, fontWeight: 900, color: "#2a1606", letterSpacing: 1, background: chipGrad, whiteSpace: "nowrap",
          opacity: o,
          transform: `translateY(${fLerp(22, 0, p).toFixed(2)}px) scale(${(1 + popS + aiBreath).toFixed(4)}) rotate(${(-3 * Math.sin(pop * Math.PI)).toFixed(2)}deg)`,
        }}
      >
        {u.text}
        <span
          style={{
            position: "absolute", inset: -6, borderRadius: 18, border: `2px solid ${accGlow}`,
            opacity: gp > 0 && gp < 1 ? 1 - gp : 0, transform: `scale(${(1 + gp * 0.22).toFixed(3)})`,
          }}
        />
      </span>
    );
  };

  return (
    <div
      data-fx-role="group"
      className={`hud fctp hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由下面照搬的上移模糊淡出负责
      // 竖版(底部锚点以外)从上沿缩放:拉大只往下长,不顶出画面上沿;scale=1 时缩放原点不影响画面
      style={{ ["--hud-acc" as string]: acc, ...offsetVars(params), opacity: 1, ...(vertical && !String(position).includes("bottom") ? { transformOrigin: `${String(position).includes("left") ? "0" : pos === "right" && !centered ? "100%" : "50%"} 0` } : pos === "right" && !centered ? { transformOrigin: "100% 50%" } : null) }}
    >
      {/* 外框按固定尺寸占位,锚点不随动画/换行漂 */}
      <div style={{ position: "relative", width: boxW * k, height: baseH * k, fontFamily: F_FONT }}>
        <div
          style={{
            position: "absolute", left: 0, top: 0, width: boxW, height: boxH,
            transform: k < 1 ? `scale(${k.toFixed(4)})` : undefined, transformOrigin: "0 0",
            display: "flex", flexDirection: "column", alignItems: align,
          }}
        >
          {/* ---------- 名片 ---------- */}
          <div
            style={{
              position: "relative", flex: "none", width: cardW, height: cardH, borderRadius: 28, overflow: "hidden",
              background: "linear-gradient(180deg, rgba(255,252,246,0.97), rgba(250,245,236,0.95))",
              boxShadow: "0 18px 40px rgba(60,40,10,0.22), 0 2px 6px rgba(60,40,10,0.12), inset 0 0 0 1px rgba(255,255,255,0.9)",
              transformOrigin: `${originX} 0%`,
              opacity: cOp * (1 - cOut),
              transform: `translateY(${cy.toFixed(2)}px) scale(${cs.toFixed(4)})`,
              filter: cOut > 0 ? `blur(${(cOut * 6).toFixed(2)}px)` : "none",
            }}
          >
            <div
              style={{
                position: "absolute", top: -20, left: 0, width: 140, height: cardH + 52, pointerEvents: "none",
                background: "linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.75) 50%, rgba(255,255,255,0) 100%)",
                transform: `translateX(${fLerp(-200, cardW + 160, sh).toFixed(1)}px) skewX(-18deg)`,
                opacity: sh > 0 && sh < 1 ? 1 : 0,
              }}
            />
            <div
              style={{
                position: "absolute", left: 18, top: (cardH - 72) / 2, width: 72, height: 72, borderRadius: 20, overflow: "hidden",
                background: accGrad,
                boxShadow: `inset 0 0 0 2px rgba(255,255,255,0.55), 0 4px 10px ${isRef ? "rgba(232,98,44,0.3)" : "rgba(0,0,0,0.18)"}`,
                display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 36, fontWeight: 800,
                transform: `scale(${fLerp(0.5, 1, aIn).toFixed(4)}) rotate(${fLerp(-12, 0, aIn).toFixed(2)}deg) scale(${(1 + breath).toFixed(4)})`,
              }}
            >
              {avatar ? (
                <img src={avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              ) : (
                <span style={{ textShadow: "0 2px 4px rgba(120,40,0,0.3)" }}>{name.slice(0, 1)}</span>
              )}
              {avatar && <span style={{ position: "absolute", inset: 0, borderRadius: 20, boxShadow: "inset 0 0 0 2px rgba(255,255,255,0.55)" }} />}
            </div>
            <div
              data-fx-role="label"
              style={{
                // 没有介绍时名字在名片里竖向居中
                position: "absolute", left: 110, top: sub ? 20 : (cardH - nm.lines.length * nameLH) / 2, width: textW, fontSize: nm.fs, lineHeight: `${nameLH}px`, fontWeight: 800,
                color: "#1d1a16", letterSpacing: 1, whiteSpace: "nowrap",
                opacity: nIn, transform: `translateX(${fLerp(-16, 0, nIn).toFixed(2)}px)`,
              }}
            >
              {nm.lines.map((l, i) => <div key={i}>{l}</div>)}
            </div>
            {sub && (
              <div
                data-fx-role="label"
                style={{
                  position: "absolute", left: 111, top: bioTop, width: textW, fontSize: bi.fs, lineHeight: `${bioLH}px`, fontWeight: 500,
                  color: "#7a6f62", letterSpacing: 0.5, whiteSpace: "nowrap",
                  opacity: bIn, transform: `translateX(${fLerp(-16, 0, bIn).toFixed(2)}px)`,
                }}
              >
                {bi.lines.map((l, i) => <div key={i}>{l}</div>)}
              </div>
            )}
            {/* 按钮 */}
            <div
              data-fx-role="label"
              style={{ position: "absolute", right: 20, top: (cardH - 52) / 2, width: btnW, height: 52, borderRadius: 26, transform: `scale(${bs.toFixed(4)})` }}
            >
              <div style={{ position: "absolute", inset: 0, borderRadius: 26, background: btnBg }} />
              <div style={{ position: "absolute", inset: 0, borderRadius: 26, border: `2px solid ${accCheck}`, opacity: 0.55 * m }} />
              <div
                style={{
                  position: "absolute", left: "50%", top: "50%", width: 180, height: 180, margin: "-90px 0 0 -90px", borderRadius: "50%",
                  border: `2px solid ${accLine}`,
                  background: isRef
                    ? "radial-gradient(circle, rgba(255,170,70,0.28) 0%, rgba(255,170,70,0) 65%)"
                    : `radial-gradient(circle, color-mix(in srgb, ${acc} 28%, transparent) 0%, transparent 65%)`,
                  opacity: rippleOp, transform: `scale(${rippleS.toFixed(3)})`,
                }}
              />
              {F_SPARKS.map((o, i) => {
                const d = fOut(sp) * o.dist;
                return (
                  <div
                    key={i}
                    style={{
                      position: "absolute", left: "50%", top: "50%", width: 8, height: 8, margin: "-4px 0 0 -4px", borderRadius: "50%",
                      background: sparkColors[i % 4], opacity: sp > 0 && sp < 1 ? 1 - fIn(sp) : 0,
                      transform: `translate(${(Math.cos(o.ang) * d * 1.25).toFixed(2)}px,${(Math.sin(o.ang) * d * 0.75).toFixed(2)}px) scale(${(o.size * (1 - 0.6 * sp)).toFixed(3)})`,
                    }}
                  />
                );
              })}
              <div
                style={{
                  position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 23, fontWeight: 800, letterSpacing: 2, color: "#fff", whiteSpace: "nowrap",
                  opacity: t1Op, transform: `translateY(${t1Y.toFixed(2)}px)`,
                }}
              >
                {btn}
              </div>
              <div
                style={{
                  position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                  fontSize: 23, fontWeight: 800, letterSpacing: 2, color: "#8a6a2e", whiteSpace: "nowrap",
                  opacity: t2, transform: `translateY(${fLerp(14, 0, t2).toFixed(2)}px)`,
                }}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
                  <path
                    d="M4 12.5 L10 18 L20 6" fill="none" stroke={accCheck} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round"
                    strokeDasharray={F_CHECK_LEN} strokeDashoffset={chk.toFixed(2)}
                  />
                </svg>
                <span>{btnDone}</span>
              </div>
            </div>
          </div>

          {/* ---------- 收尾句 ---------- */}
          {units.length > 0 && (
            <div
              data-fx-role="label"
              style={{
                flex: "none", marginTop: F_GAP, minHeight: tagH, maxWidth: tagMax, borderRadius: 35, padding: tagRows.length > 1 ? "9px 34px" : "0 34px",
                background: bare ? undefined : "rgba(26,22,18,0.86)", boxShadow: bare ? undefined : "0 14px 34px rgba(0,0,0,0.25)",
                display: "flex", flexDirection: "column", justifyContent: "center", alignItems: align, whiteSpace: "nowrap",
                transformOrigin: `${originX} 0%`,
                opacity: tagOp * (1 - tOut),
                transform: `translateY(${ty.toFixed(2)}px) scale(${tsx.toFixed(4)},${tsy.toFixed(4)})`,
                filter: [bare ? BARE_SHADOW : "", tOut > 0 ? `blur(${(tOut * 5).toFixed(2)}px)` : ""].join(" ").trim() || "none",
              }}
            >
              {tagRows.map((r, ri) => (
                <div key={ri} style={{ display: "flex", alignItems: "center", height: tagRows.length > 1 ? tagRowH : 70 }}>
                  {r.map(renderUnit)}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板时换成 FollowCtaPlate(逐帧照搬参考作品);其余情况原卡原样 */
function FollowCta(props: EffectProps<FollowCtaParams>) {
  return useEmph() === "plate" ? <FollowCtaPlate {...props} /> : <FollowCtaClassic {...props} />;
}

export const followCtaDef: EffectDef<FollowCtaParams> = {
  id: "follow-cta",
  addedAt: "2026-09-30",
  vTier: "half",

  name: "FollowCta",
  description: "点个关注 · 头像名片滑入,指针点下「+ 关注」变成「✓ 已关注」,弹出一句收尾",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    avatar: "",
    name: "账号名",
    sub: "一句话介绍",
    btn: "关注",
    btnDone: "已关注",
    line: "下期*见*",
    times: "1.2|2.0",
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
        { label: "左列", value: "left" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "avatar", label: "头像图路径(空=用名字首字)", type: "text" },
    { key: "name", label: "名字", type: "text" },
    { key: "sub", label: "一句话介绍", type: "text" },
    { key: "btn", label: "按钮文字", type: "text" },
    { key: "btnDone", label: "点完变成", type: "text" },
    { key: "line", label: "点完弹出的一句(*关键词* 高亮)", type: "text" },
    { key: "times", label: "卡点秒:点关注|金句(| 分隔)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: FollowCta,
};

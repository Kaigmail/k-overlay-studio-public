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

export interface RollingLettersParams {
  theme: "dark" | "light";
  position: "center" | "top" | "bottom";
  /** | 换行,*关键词* 高亮 */
  text: string;
  /** 字从哪边滚进来 */
  from: "bottom" | "top";
  /** 错峰从哪开始 */
  staggerFrom: "center" | "start" | "end";
  /** 相邻两个字的间隔 */
  staggerMs: number;
  /** 单个字滚到位的时长 */
  rollMs: number;
  /** 开始滚的时间 */
  delayMs: number;
  /** 字号 */
  size: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
}

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

type Ch = { ch: string; key: boolean; idx: number };

/** 拆成行 → 字,*关键词* 里的字打上高亮标记;idx 是全句里的序号,用来排错峰 */
function splitText(text: string): Ch[][] {
  let idx = 0;
  return text
    .split("|")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) =>
      line
        .split(/(\*[^*]+\*)/)
        .filter(Boolean)
        .flatMap((seg) => {
          const key = seg.length > 2 && seg.startsWith("*") && seg.endsWith("*");
          return Array.from(key ? seg.slice(1, -1) : seg).map((ch) => ({ ch, key, idx: idx++ }));
        }),
    );
}

/**
 * 字母滚动:每个字躲在自己的遮罩里,从下方(或上方)滚进来落位,
 * 默认从中间往两边错开。位置全部由时间算出,导出逐帧可复现。
 */
function RollingLettersClassic({ params, playToken }: EffectProps<RollingLettersParams>) {
  const { position, text, from, staggerFrom, staggerMs, rollMs, delayMs, size, accent } = params;
  const lines = splitText(text);
  const total = lines.reduce((n, l) => n + l.length, 0);
  const mid = (total - 1) / 2;
  const rank = (i: number) =>
    staggerFrom === "start" ? i : staggerFrom === "end" ? total - 1 - i : Math.floor(Math.abs(i - mid));
  const maxRank = total > 0 ? Math.max(...Array.from({ length: total }, (_, i) => rank(i))) : 0;
  const ms = useElapsed(playToken, delayMs + maxRank * staggerMs + rollMs + 50);
  const dir = from === "bottom" ? 1 : -1;

  return (
    <div
      className={`hud ${glassClass(params.glass)} rl hud-anchor hud-anchor--${position}`}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
        ...glassVars(params.glassAlpha),
      }}
    >
      <div data-fx-role="label" className="rl-block" style={{ "--rl-size": `${size}px` } as CSSProperties}>
        {lines.map((line, li) => (
          <div className="rl-line" key={li}>
            {line.map(({ ch, key, idx }) => {
              const t = clamp01((ms - delayMs - rank(idx) * staggerMs) / Math.max(1, rollMs));
              const y = (1 - easeOutQuart(t)) * dir * 110;
              return (
                <span className="rl-mask" key={idx}>
                  <span
                    className={`rl-ch ${key ? "is-key" : ""}`}
                    style={{ transform: `translateY(${y}%)` }}
                  >
                    {ch === " " ? " " : ch}
                  </span>
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ───────── 醒目 · 垫底板:照隔离 Opus 原作逐拍移植(深色圆角底板 + 每个字绕 X 轴翻滚落位) ─────────
 * 原作写死「杀鸡焉用牛刀」6 个字、「焉用」先落;这里通用化:字数任意,每行中间的字先落、往两边一圈圈错开
 * (错峰起点参数仍可改成从头/从尾),*关键词* 用强调色并在落地后从中间抽出强调条。 */
const RP = {
  REF: 118, // 原作字号;所有尺寸按 fs / REF 等比
  CELL_H: 140, // 每个字的格高
  PAD_X: 50, // 字行离底板左右
  PAD_Y: 15, // 字格离底板上下
  MIN_FS: 44,
  OUT: 0.3, // 原作 1.26→1.56 收场
  RING: 0.11, // 相邻两圈的错开
  ROLL: 0.58, // 单字弹簧时长
  ROW_GAP: 0.08, // 多行时下一行晚一点
};
const rpClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const rpProg = (t: number, a: number, d: number) => rpClamp((t - a) / d, 0, 1);
const rpOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const rpInCubic = (p: number) => p * p * p;
const rpOutExpo = (p: number) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p));
/** 阻尼弹簧:0→1,轻微过冲后稳住(原式) */
const rpSpring = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-6 * p) * Math.cos(9.5 * p));
const n2 = (v: number) => +v.toFixed(2);

type RGB = [number, number, number];
/** 强调色取色板;没选色时用原作 #FF7A1A */
function rpAccent(accent: string): RGB {
  const hex = !accent ? "#FF7A1A" : /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#FF7A1A";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rpRgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/* ── 排版:字宽估算(em),原作每个汉字占 150/118 格宽;一行放不下先在自然处断成两行,再缩字号 ── */
const rpIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const rpEm = (c: string) =>
  (c.codePointAt(0) ?? 0) >= 0x2e80
    ? 150 / RP.REF
    : c === " "
      ? 0.3
      : /[MWmw]/.test(c)
        ? 0.94
        : /[Iiljtfr]/.test(c)
          ? 0.4
          : /[A-Z0-9]/.test(c)
            ? 0.74
            : /[a-z]/.test(c)
              ? 0.62
              : 0.5;
const rpW = (cs: Ch[], fs: number) => cs.reduce((w, x) => w + rpEm(x.ch) * fs, 0);
const rpTrim = (cs: Ch[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a].ch === " ") a++;
  while (b > a && cs[b - 1].ch === " ") b--;
  return cs.slice(a, b);
};
const RP_PUNCT = /[，。、！？：；,.!?:;）)」』》…]/;
/** 断成两行:不拆英文单词、行首不放标点、尽量不拆关键词、优先在空格处,挑两行最均衡的位置 */
function rpSplit2(cs: Ch[]): [Ch[], Ch[]] | null {
  const w = cs.map((x) => rpEm(x.ch));
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1].ch;
    const b = cs[i].ch;
    if (rpIsWord(a) && rpIsWord(b)) continue;
    if (RP_PUNCT.test(b)) continue;
    const cost = Math.max(acc, total - acc) * (a === " " || b === " " ? 0.85 : cs[i - 1].key && cs[i].key ? 2 : 1);
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  if (!best) return null;
  const r: [Ch[], Ch[]] = [rpTrim(cs.slice(0, best.at)), rpTrim(cs.slice(best.at))];
  return r[0].length && r[1].length ? r : null;
}
/** 兜底:最小字号两行还放不下,按宽度贪心折行(英文单词整个挪下去) */
function rpGreedy(cs: Ch[], fs: number, maxW: number): Ch[][] {
  const rows: Ch[][] = [];
  let cur: Ch[] = [];
  let i = 0;
  while (i < cs.length) {
    let j = i + 1;
    if (rpIsWord(cs[i].ch)) while (j < cs.length && rpIsWord(cs[j].ch)) j++;
    const unit = cs.slice(i, j);
    if (cur.length && rpW([...cur, ...unit], fs) > maxW && !RP_PUNCT.test(unit[0].ch)) {
      rows.push(rpTrim(cur));
      cur = unit[0].ch === " " ? [] : [...unit];
    } else cur.push(...unit);
    i = j;
  }
  if (cur.length) rows.push(rpTrim(cur));
  return rows.filter((r) => r.length);
}
const rpH = (fs: number, n: number) => ((RP.PAD_Y * 2 + n * RP.CELL_H) * fs) / RP.REF;
/** 从参数字号往下试:每行能一行放下就一行,放不下拆两行;宽、高都放得下就定 */
function rpFit(lines: Ch[][], size: number, maxW: number, maxH: number): { fs: number; rows: Ch[][] } {
  const splits = lines.map((l) => (l.length >= 2 ? rpSplit2(l) : null));
  for (let fs = Math.max(RP.MIN_FS, Math.round(size)); fs >= RP.MIN_FS; fs--) {
    const avail = maxW - (2 * RP.PAD_X * fs) / RP.REF;
    const rows: Ch[][] = [];
    let ok = true;
    lines.forEach((l, i) => {
      const sp = splits[i];
      if (rpW(l, fs) <= avail) rows.push(l);
      else if (sp && Math.max(rpW(sp[0], fs), rpW(sp[1], fs)) <= avail) rows.push(sp[0], sp[1]);
      else ok = false;
    });
    if (ok && rpH(fs, rows.length) <= maxH) return { fs, rows };
  }
  const fs = RP.MIN_FS;
  const avail = maxW - (2 * RP.PAD_X * fs) / RP.REF;
  return { fs, rows: lines.flatMap((l) => rpGreedy(l, fs, avail)) };
}

function RollingLettersPlate({ params, playToken }: EffectProps<RollingLettersParams>) {
  const bare = usePlateBare(); // 新动效·无底板:不画深色底板(渐变底色、投影、内描边);两端强调刻线、强调条和字保留,字靠投影托住
  const { position, text, from, staggerFrom, delayMs, size, accent } = params;
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; __t?: number; vTier?: string };
  const t0 = useCardElapsed(extra, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.3s 照原作收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const spd = usePlateSpeed(); // 动画速度:卡点(开始滚的时间、结束时刻)不动,只加快各动作本身
  const T_OUT = DUR - RP.OUT / spd;
  const t = Math.max(0, Math.min(DUR, t0));
  const T_IN = Math.max(0, (Number(delayMs) || 0) / 1000); // 原作 0.06s 起;用卡的「开始滚的时间」
  const acc = rpAccent(accent);
  const dir = from === "top" ? -1 : 1; // 原作从下方翻上来;选「上方」就整套镜像

  // ── 安全区:横版贴顶(原作 y36 起,下沿不过 y300 = 眼睛以上)或贴底(上沿不过下巴线 y712);竖版半让放在人像上方 96–676 ──
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const sc = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const isBottom = position === "bottom"; // 居中会正好压在脸上,和顶部一样贴顶(原作的构图)
  const vHalf = vertical && (extra.vTier ?? "still") === "half";
  const topCss = vertical ? 96 : 36;
  const bottomCss = vertical ? (vHalf ? SH - 676 : 320) : 52;
  const bandH = isBottom ? (vertical ? (vHalf ? 580 : 360) : SH - bottomCss - 712) : vertical ? (vHalf ? 580 : 420) : 300 - topCss;
  // 躲脸带(眼睛线/下巴线/半让线)只按默认大小算:拉大就真的变大,盖脸是用户自己选的;另按真实大小防上下出画
  const maxH = Math.min(bandH, (SH - (vertical ? 48 : 36) - 24) / sc);
  const maxW = ((SW - 2 * (vertical ? 48 : 120)) / sc) * 0.97; // 宽度只按默认位置算,拖开锁宽只平移

  const fit = rpFit(splitText(text ?? ""), size, maxW, maxH);
  const fs = fit.fs;
  const k = fs / RP.REF;
  const rows = fit.rows;
  const rowW = rows.map((r) => rpW(r, fs));
  const W = Math.max(0, ...rowW) + 2 * RP.PAD_X * k;
  const H = rpH(fs, rows.length);
  const fitZ = Math.min(1, maxH / H, maxW / W);

  // 拖开只防出画(左右离边 48px,上不高过原作 y36):整体挪回来,不改宽
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const vw = W * sc * fitZ;
  const vh = H * sc * fitZ;
  const vl = SW / 2 + ox - vw / 2;
  const dx = vl < 48 ? 48 - vl : vl + vw > SW - 48 ? SW - 48 - (vl + vw) : 0;
  const vt = isBottom ? SH - bottomCss + oy - vh : topCss + oy;
  const topMin = vertical ? 48 : 36;
  const dy = vt < topMin ? topMin - vt : vt + vh > SH - 24 ? SH - 24 - (vt + vh) : 0;

  // ── 底板:先从中线横向撑开,收场时晚一步向中线合拢 ──
  const outP = fin ? rpInCubic(rpProg(t, T_OUT + 0.06 / spd, (RP.OUT - 0.06) / spd)) : 0;
  const pIn = rpOutExpo(rpProg(t, T_IN, 0.36 / spd));
  const sx = (0.12 + 0.88 * pIn) * (1 - 0.9 * outP);
  const sy = (0.55 + 0.45 * rpOutCubic(rpProg(t, T_IN, 0.24 / spd))) * (1 - 0.25 * outP);
  const breathe = 1 + 0.012 * rpOutCubic(rpProg(t, T_IN + 0.84 / spd, 0.36 / spd)); // 落定后极轻的放大,静止段不死
  const plateOp = Math.min(1, rpProg(t, T_IN, 0.12 / spd)) * (1 - outP);
  const edgeP = rpOutCubic(rpProg(t, T_IN + 0.72 / spd, 0.22 / spd)); // 落定后两端亮起强调刻线

  // ── 每行的圈:中间的字是第 0 圈,往两边一圈圈错开 ──
  const ringOf = (n: number, i: number) => {
    const mid = (n - 1) / 2;
    return staggerFrom === "start" ? i : staggerFrom === "end" ? n - 1 - i : Math.max(0, Math.round(Math.abs(i - mid) - 0.5));
  };
  const rowMax = rows.map((r) => Math.max(0, ...r.map((_, i) => ringOf(r.length, i))));
  const maxRing = Math.max(0, ...rowMax);
  const ringStep = RP.RING * Math.min(1, 3 / (maxRing + 1)); // 字多时压紧,整句仍约 1 秒落定
  const outStep = 0.05 * Math.min(1, 2 / Math.max(1, maxRing));
  const startOf = (ri: number, ring: number) => T_IN + (0.1 + ri * RP.ROW_GAP + ring * ringStep) / spd;
  const bOut = fin ? rpInCubic(rpProg(t, T_OUT, 0.2 / spd)) : 0;

  const white = "#F6F3EE";
  const shadow = `0 ${n2(4 * k)}px ${n2(14 * k)}px rgba(0,0,0,0.45)`;
  const accShadow = `0 0 ${n2(22 * k)}px ${rpRgba(acc, 0.35)}, ${shadow}`;

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position}`}
      // 横版贴顶/贴底居中,不压脸;opacity:1 盖掉编辑台通用的末尾淡出,退场由照搬的翻走 + 合拢负责
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...offsetVars(params),
        ["--anchor-tf" as string]: "translateX(-50%)",
        left: "50%", right: "auto",
        ...(isBottom ? { top: "auto", bottom: bottomCss } : { top: topCss, bottom: "auto" }),
        transformOrigin: isBottom ? "50% 100%" : "50% 0",
        opacity: 1,
      }}
    >
      <div
        style={{
          position: "relative", width: n2(W), height: n2(H),
          fontFamily: 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)',
          transformOrigin: isBottom ? "50% 100%" : "50% 0",
          transform: dx || dy || fitZ < 1 ? `translate(${n2(dx / sc)}px,${n2(dy / sc)}px) scale(${fitZ.toFixed(4)})` : undefined,
        }}
      >
        <div
          style={{
            position: "absolute", inset: 0, borderRadius: n2(22 * k), transformOrigin: "50% 50%",
            background: bare ? undefined : "linear-gradient(180deg, rgba(22,22,26,0.90), rgba(10,10,12,0.86))",
            boxShadow: bare ? undefined : `0 ${n2(18 * k)}px ${n2(50 * k)}px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.08)`,
            transform: `scale(${(sx * breathe).toFixed(4)},${(sy * breathe).toFixed(4)})`,
            opacity: +plateOp.toFixed(3),
          }}
        >
          {[0, 1].map((e) => (
            <div
              key={e}
              style={{
                position: "absolute", top: "50%", [e ? "right" : "left"]: n2(22 * k), width: n2(4 * k), height: n2(56 * k),
                marginTop: n2(-28 * k), borderRadius: n2(2 * k), background: rpRgba(acc, 1), transform: `scaleY(${edgeP.toFixed(3)})`,
              }}
            />
          ))}
        </div>
        <div data-fx-role="label" style={{ position: "absolute", inset: 0, filter: bare ? BARE_SHADOW : undefined }}>
          {rows.map((row, ri) => {
            const n = row.length;
            const mid = (n - 1) / 2;
            const left = (W - rowW[ri]) / 2;
            const top = RP.PAD_Y * k + ri * RP.CELL_H * k;
            // 关键词强调条:一段连续关键词一条,该段最先落的字落地后从段中间抽开(原作 0.42s = 第 0 圈起翻 + 0.26)
            const bars: { x: number; w: number; at: number }[] = [];
            let x = 0;
            row.forEach((c, i) => {
              const cw = rpEm(c.ch) * fs;
              const at = startOf(ri, ringOf(n, i));
              const last = bars[bars.length - 1];
              if (c.key && c.ch !== " ") {
                if (last && i > 0 && row[i - 1].key && row[i - 1].ch !== " ") {
                  last.w = x + cw - last.x;
                  last.at = Math.min(last.at, at);
                } else bars.push({ x, w: cw, at });
              }
              x += cw;
            });
            return (
              <div key={ri}>
                <div
                  style={{
                    position: "absolute", left: n2(left), top: n2(top), width: n2(rowW[ri]), height: n2(RP.CELL_H * k),
                    display: "flex", perspective: n2(700 * k),
                  }}
                >
                  {row.map((c, i) => {
                    const ring = ringOf(n, i);
                    const side = i < mid ? -1 : i > mid ? 1 : 0;
                    const start = startOf(ri, ring);
                    const p = rpProg(t, start, RP.ROLL / spd);
                    const s = rpSpring(p);
                    const fade = rpOutCubic(rpProg(t, start, 0.16 / spd));
                    let rot = -88 * (1 - s) * dir; // 从下方翻上来
                    let ty = 46 * k * (1 - s) * dir;
                    const tx = side * 26 * k * (1 - rpOutCubic(p)) * (ring + 0.5) / (rowMax[ri] + 0.5); // 外圈带一点向外散的余势
                    const scl = 0.86 + 0.14 * s;
                    // 收场:外圈先走,继续往上翻出去
                    const po = fin ? rpInCubic(rpProg(t, T_OUT + ((maxRing - ring) * outStep) / spd, 0.16 / spd)) : 0;
                    rot += 75 * po * dir;
                    ty -= 34 * k * po * dir;
                    const op = fade * (1 - po);
                    return (
                      <div
                        key={c.idx}
                        style={{
                          flex: "none", width: n2(rpEm(c.ch) * fs), height: n2(RP.CELL_H * k), lineHeight: `${n2(RP.CELL_H * k)}px`,
                          textAlign: "center", fontSize: fs, fontWeight: 800, whiteSpace: "pre",
                          color: c.key ? rpRgba(acc, 1) : white, textShadow: c.key ? accShadow : shadow,
                          transformOrigin: "50% 60%", backfaceVisibility: "hidden",
                          opacity: +op.toFixed(3),
                          transform: `translate3d(${n2(tx)}px,${n2(ty)}px,0) rotateX(${n2(rot)}deg) scale(${(scl * breathe).toFixed(4)})`,
                        }}
                      >
                        {c.ch}
                      </div>
                    );
                  })}
                </div>
                {bars.map((b, bi) => {
                  const bIn = rpOutExpo(rpProg(t, b.at + 0.26 / spd, 0.34 / spd));
                  return (
                    <div
                      key={bi}
                      style={{
                        position: "absolute", left: n2(left + b.x + 20 * k), top: n2(top + 135 * k), width: n2(Math.max(8 * k, b.w - 40 * k)),
                        height: n2(6 * k), borderRadius: n2(3 * k), background: rpRgba(acc, 1), transformOrigin: "50% 50%",
                        transform: `scaleX(${(bIn * (1 - bOut)).toFixed(4)})`, opacity: (bIn > 0 ? 1 : 0) * (1 - bOut),
                      }}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板 / 新动效·无底板时换成 RollingLettersPlate(逐帧动画版);其余情况原卡原样 */
function RollingLetters(props: EffectProps<RollingLettersParams>) {
  return useEmph() === "plate" ? <RollingLettersPlate {...props} /> : <RollingLettersClassic {...props} />;
}

export const rollingLettersDef: EffectDef<RollingLettersParams> = {
  id: "rolling-letters",
  name: "RollingLetters",
  description: "字母滚动 · 每个字从遮罩下滚上来,从中间往两边错开落位",
  tags: ["逐条落位"],
  selfPosition: true,
  vTier: "half",

  defaults: {
    theme: "dark",
    position: "center",
    text: "一个字|*一个字*滚上来",
    from: "bottom",
    staggerFrom: "center",
    staggerMs: 60,
    rollMs: 700,
    delayMs: 150,
    size: 120,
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
    { key: "text", label: "文字(| 换行,*关键词*)", type: "text" },
    {
      key: "from",
      label: "从哪边滚进来",
      type: "select",
      options: [
        { label: "下方", value: "bottom" },
        { label: "上方", value: "top" },
      ],
    },
    {
      key: "staggerFrom",
      label: "错峰起点",
      type: "select",
      options: [
        { label: "中间往两边", value: "center" },
        { label: "从头到尾", value: "start" },
        { label: "从尾到头", value: "end" },
      ],
    },
    { key: "staggerMs", label: "每个字间隔", type: "range", min: 20, max: 200, step: 5, unit: "ms" },
    { key: "rollMs", label: "单字滚动时长", type: "range", min: 250, max: 1600, step: 50, unit: "ms" },
    { key: "delayMs", label: "开始滚的时间", type: "range", min: 0, max: 3000, step: 50, unit: "ms" },
    { key: "size", label: "字号", type: "range", min: 48, max: 220, step: 4, unit: "px" },
    { key: "accent", label: "关键词颜色", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
  ],
  Component: RollingLetters,
};

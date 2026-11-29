import { useLayoutEffect, useRef, useState } from "react";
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
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface TrueFocusParams {
  theme: "dark" | "light";
  position: "center" | "top" | "bottom";
  words: string; // | 分词，开启换行后 / 手动换行
  lineBreaks?: boolean;
  focusMs: number; // 每词聚焦时长
  loop: boolean;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
  glass?: "none" | "dark" | "light";
  glassAlpha?: number;
}

/** React Bits「True Focus」风格:四角对焦框逐词跳跃,其余虚化 */
function TrueFocusClassic({ params, playToken }: EffectProps<TrueFocusParams>) {
  const { position, words, focusMs, loop, accent } = params;
  const elapsed = useElapsed(playToken, 120000);
  // 默认整行展示；只有用户输入 / 才另起一行。| 仍用于逐词聚焦。
  let wordIndex = 0;
  const rows = (params.lineBreaks ? words.split("/") : [words]).map((line) =>
    line.split("|").map((word) => word.trim()).filter(Boolean).map((word) => ({ word, index: wordIndex++ })),
  ).filter((line) => line.length);
  const list = rows.flat();
  const raw = Math.floor(Math.max(0, elapsed - 250) / focusMs);
  const idx = list.length === 0 ? 0 : loop ? raw % list.length : Math.min(raw, list.length - 1);

  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [frame, setFrame] = useState({ left: 0, top: 0, width: 0, height: 0 });

  // 量取当前聚焦词的位置,驱动对焦框滑动(offsetLeft 不受画布缩放影响)
  useLayoutEffect(() => {
    const el = wordRefs.current[idx];
    if (!el) return;
    setFrame({
      left: el.offsetLeft,
      top: el.offsetTop,
      width: el.offsetWidth,
      height: el.offsetHeight,
    });
  }, [idx, words, playToken]);

  return (
    <div
      className={`hud ${glassClass(params.glass)} tf ${params.lineBreaks ? "tf-multiline" : ""} hud-anchor hud-anchor--${position}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      <div className="tf-box">
        {rows.map((row, lineIndex) => <div data-fx-role="label" className="tf-line" key={lineIndex}>
          {row.map(({ word, index: i }) => (
            <span
              className={`tf-w ${i === idx ? "is-focus" : ""}`}
              ref={(el) => {
                wordRefs.current[i] = el;
              }}
              key={i}
            >
              {word}
            </span>
          ))}
        </div>)}
        <div
          className="tf-frame"
          style={{
            left: frame.left - 10,
            top: frame.top - 6,
            width: frame.width + 20,
            height: frame.height + 12,
          }}
        >
          <span className="tf-c tl" />
          <span className="tf-c tr" />
          <span className="tf-c bl" />
          <span className="tf-c br" />
        </div>
      </div>
    </div>
  );
}

/* ───────── 醒目 · 垫底板:照隔离 Opus 原作「焦点扫词」逐拍移植 ─────────
   原作 1920 画布上字 112px;这里按缩放前 56px 排(卡片 scale 2 时正好还原),装饰件全部按字号等比。
   每段在 0.25s + i×每词聚焦 时对焦;四角取景框用欠阻尼弹簧在段间滑动变宽窄;
   当前段清晰放大带主色光晕,其余模糊变暗;最后一段对焦 0.3s 后由米白转主色停住;有终点时最后 0.4s 下沉+模糊+淡出。 */
const TFP_FIRST = 0.25;
const TFP_OUT = 0.4;
const TFP_F0 = 56;
const TFP_GAP = 64 / 112; // 段间距(em)
const TFP_LS = 2 / 112; // 字距(em)
const TFP_PLATE_X = 85 / 56; // 底板左右各多出 42.5(按字号 56 计)
const TFP_SAFE = 0.94; // 字宽是估算,留余量
const TFP_CREAM = "#FFF6EC";
const tfpClamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const tfpLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const tfpOut = (k: number) => 1 - Math.pow(1 - tfpClamp(k, 0, 1), 3);
const tfpIn = (k: number) => Math.pow(tfpClamp(k, 0, 1), 3);
/** 欠阻尼弹簧:0→1,带一次轻微过冲(原作原样) */
const tfpSpring = (dt: number) => (dt <= 0 ? 0 : 1 - Math.exp(-12 * dt) * Math.cos(14 * dt));
/** 一个字的估算宽度(em) */
function tfpCharEm(c: string) {
  if ((c.codePointAt(0) ?? 0) >= 0x2e80) return 1;
  if (c === " ") return 0.3;
  if (/[A-Z0-9]/.test(c)) return 0.68;
  if (/[a-z]/.test(c)) return 0.58;
  return 0.4;
}
const tfpWordEm = (w: string) => Array.from(w).reduce((a, c) => a + tfpCharEm(c) + TFP_LS, 0);
const tfpRowEm = (ws: number[]) => ws.reduce((a, b) => a + b, 0) + Math.max(0, ws.length - 1) * TFP_GAP;
/** 按宽贪心分行(以段为单位,段内不拆) */
function tfpGreedy(ids: number[], em: number[], maxEm: number) {
  const rows: number[][] = [];
  let cur: number[] = [];
  ids.forEach((id) => {
    if (cur.length && tfpRowEm([...cur, id].map((j) => em[j])) > maxEm) {
      rows.push(cur);
      cur = [];
    }
    cur.push(id);
  });
  if (cur.length) rows.push(cur);
  return rows;
}

/** 卡片(缩放前)最大宽:三种落位都水平居中,按画幅、偏移、缩放推算,只管不出画。
    (原先横版拖到人脸一侧会再收窄到不越过人脸线,越拖越窄;人脸线改成只按默认位置算,
    默认居中时本来就不触发,所以手动拖开后卡宽锁住只平移) */
function tfpMaxWidth(vertical: boolean, scale: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  if (vertical) return tfpWidthWithin(SW, scale, ox, 48);
  // 横版安全边(离边 120)只按默认大小、默认位置算:用户拉大就真的变大;按真实大小/偏移只防出画(离边 48)
  return Math.min(tfpWidthWithin(SW, 1, 0, 120), tfpWidthWithin(SW, scale, ox, 48));
}
function tfpWidthWithin(SW: number, scale: number, ox: number, margin: number) {
  const s = Math.max(0.2, scale);
  const cx = SW / 2 + ox;
  const half = Math.min(cx - margin, SW - margin - cx);
  return ((2 * Math.max(80, half)) / s) * TFP_SAFE;
}

function TrueFocusPlate({ params, playToken }: EffectProps<TrueFocusParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色底板和对焦框下的强调色晕,四角对焦框照留;没对焦的字压暗得少一点
  const { position, words, focusMs, loop, accent } = params;
  const tp = params as TrueFocusParams & { __t?: number; __start?: number; __end?: number };
  const t = useCardElapsed(tp, playToken);
  const spd = usePlateSpeed(); // 动画速度:对焦节拍(focusMs)和起止秒数不动,每个动作本身按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const dur = typeof tp.__end === "number" ? tp.__end - (tp.__start ?? 0) : null;
  const acc = ACCENT_VAR[accent] ?? ACCENT_VAR.orange;

  // ── 分段 ──
  const userRows = (params.lineBreaks ? words.split("/") : [words])
    .map((line) => line.split("|").map((w) => w.trim()).filter(Boolean))
    .filter((r) => r.length);
  const list = userRows.flat();
  const n = list.length;
  const em = list.map(tfpWordEm);
  let id = 0;
  const userIds = userRows.map((r) => r.map(() => id++));

  // ── 排版:先换行(最多两行)再缩字号;字号与装饰件一起按 F/56 缩 ──
  const extra = params as { scale?: number; __scale?: number };
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  // 锁住版式(默认):断行和字号按没拖动时的宽算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const limR = tfpMaxWidth(vertical, cardScale, params.offsetX ?? 0);
  const lim0 = tfpMaxWidth(vertical, cardScale, 0);
  const maxW = params.reflowOnDrag ? limR : lim0;
  const FMIN = Math.min(TFP_F0, 44 / cardScale);
  const fits = (rows: number[][], F: number) => Math.max(...rows.map((r) => tfpRowEm(r.map((j) => em[j])))) * F + TFP_PLATE_X * F <= maxW;
  let rows: number[][] | null = null;
  let F = TFP_F0;
  if (params.lineBreaks) {
    for (F = TFP_F0; F >= FMIN; F -= 1) if (fits(userIds, F)) { rows = userIds; break; }
    if (!rows) {
      F = FMIN;
      rows = userIds.flatMap((r) => tfpGreedy(r, em, maxW / F - TFP_PLATE_X));
    }
  } else {
    const all = userIds.flat();
    // 两行候选:找最均衡的断点
    let two: number[][] | null = null;
    let bestW = Infinity;
    for (let i = 1; i < all.length; i++) {
      const cand = [all.slice(0, i), all.slice(i)];
      const w = Math.max(...cand.map((r) => tfpRowEm(r.map((j) => em[j]))));
      if (w < bestW) { bestW = w; two = cand; }
    }
    // 只差一点放不下一行时(缩到 88% 以内),微缩比拆成两行好看
    for (F = TFP_F0; F >= TFP_F0 * 0.88 && !rows; F -= 1) if (fits([all], F)) rows = [all];
    if (!rows) {
      for (F = TFP_F0; F >= FMIN; F -= 1) {
        if (fits([all], F)) { rows = [all]; break; }
        if (two && fits(two, F)) { rows = two; break; }
      }
    }
    if (!rows) {
      F = FMIN;
      rows = tfpGreedy(all, em, maxW / F - TFP_PLATE_X);
    }
  }
  if (!rows.length) rows = [[]];
  // 单段本身比可用宽还长:再缩到放得下为止(宁可小一点也不出画)
  const widest = Math.max(0, ...rows.map((r) => tfpRowEm(r.map((j) => em[j]))));
  if (widest > 0 && (widest + TFP_PLATE_X) * F > maxW) F = Math.max(12, maxW / (widest + TFP_PLATE_X));
  const u = F / TFP_F0;
  const fitX = lockFit(params.reflowOnDrag, limR, lim0, (Math.max(0, ...rows.map((r) => tfpRowEm(r.map((j) => em[j])))) + TFP_PLATE_X) * F);

  // ── 对焦时间轴 ──
  const step = Math.max(0.05, (focusMs || 850) / 1000);
  const K = loop && n > 1 ? Infinity : n; // 对焦次数
  const at = (k: number) => TFP_FIRST + k * step;
  const kc = n === 0 || t < TFP_FIRST ? -1 : Math.min(K - 1, Math.floor((t - TFP_FIRST) / step));
  const wordOf = (k: number) => ((k % n) + n) % n;
  const focusOf = (i: number) => {
    let f = 0;
    for (const k of [kc, kc - 1]) {
      if (k < 0 || wordOf(k) !== i) continue;
      let g = tfpClamp(((t - at(k)) * spd) / 0.18, 0, 1);
      if (k + 1 < K) g *= 1 - tfpClamp(((t - at(k + 1)) * spd) / 0.18, 0, 1);
      f = Math.max(f, g);
    }
    return f;
  };

  // ── 量每段位置(offsetLeft 不受缩放影响;布局静态,结果确定) ──
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [R, setR] = useState<{ x: number; y: number; w: number; h: number }[]>([]);
  const layoutKey = `${rows.map((r) => r.join(",")).join("/")}|${list.join("|")}|${F}`;
  useLayoutEffect(() => {
    setR(list.map((_, i) => {
      const el = wordRefs.current[i];
      return el ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : { x: 0, y: 0, w: 0, h: 0 };
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey, playToken]);

  // ── 入场 0~0.3 / 有终点时最后 0.4 秒收走 ──
  const inK = tfpOut((t * spd) / 0.3);
  const outK = dur == null ? 0 : tfpIn((t - (dur - TFP_OUT / spd)) * spd / TFP_OUT);
  const vis = inK * (1 - outK);
  const plateK = tfpLerp(0.86, 1, tfpOut((t * spd) / 0.35));

  // 对焦框:第一次从放大 1.6 倍收紧进来,之后在段间弹簧滑动
  let fr: { x: number; y: number; w: number; h: number } | null = null;
  if (R.length === n && n > 0) {
    const cur = kc < 0 ? 0 : wordOf(kc);
    const rect = R[cur];
    const k = kc < 0 ? 0 : tfpSpring((t - at(kc)) * spd);
    if (kc < 1) {
      const s = tfpLerp(1.6, 1, k);
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      fr = { x: cx - (rect.w * s) / 2, y: cy - (rect.h * s) / 2, w: rect.w * s, h: rect.h * s };
    } else {
      const from = R[wordOf(kc - 1)];
      fr = { x: tfpLerp(from.x, rect.x, k), y: tfpLerp(from.y, rect.y, k), w: tfpLerp(from.w, rect.w, k), h: tfpLerp(from.h, rect.h, k) };
    }
  }
  const pre = tfpClamp(((t - TFP_FIRST) * spd + 0.05) / 0.12, 0, 1);
  const PADX = 13 * u;
  const PADY = 11 * u;
  const CS = 17 * u;
  const BW = 3.5 * u;
  const corner = (key: string, x: number, y: number, sides: [boolean, boolean, boolean, boolean], radius: string) => (
    <div
      key={key}
      style={{
        position: "absolute", left: x, top: y, width: CS, height: CS, boxSizing: "border-box", opacity: pre,
        borderStyle: "solid", borderColor: acc, borderRadius: radius,
        borderTopWidth: sides[0] ? BW : 0, borderRightWidth: sides[1] ? BW : 0,
        borderBottomWidth: sides[2] ? BW : 0, borderLeftWidth: sides[3] ? BW : 0,
      }}
    />
  );
  const r3 = 3 * u;
  const lastWord = n - 1;
  const landAt = K === n ? at(lastWord) + 0.3 / spd : Infinity; // 循环时没有落点

  return (
    // 有终点时退场由自己收,行内 opacity:1 盖掉 hud.css 通用的 [data-outro] .hud 淡出
    <div className={`hud hud-anchor hud-anchor--${position}`} style={{ ...offsetVars(params), ...(dur != null ? { opacity: 1 } : null) }}>
      <div
        style={{
          position: "relative", zoom: fitX < 1 ? fitX : undefined,
          padding: `${21 * u}px ${42.5 * u}px`,
          fontFamily: 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)',
          opacity: vis,
          transform: `translateY(${((1 - inK) * 15 + outK * 12) * u}px) scale(${tfpLerp(0.96, 1, inK) - outK * 0.03})`,
          filter: [bare ? BARE_SHADOW : "", outK > 0 ? `blur(${(outK * 5 * u).toFixed(2)}px)` : ""].join(" ").trim() || "none",
        }}
      >
        <div
          style={{
            position: "absolute", top: 0, bottom: 0, left: `${((1 - plateK) / 2) * 100}%`, width: `${plateK * 100}%`, display: bare ? "none" : undefined,
            borderRadius: 18 * u,
            background: "linear-gradient(180deg, rgba(22,18,15,0.80), rgba(12,10,9,0.86))",
            boxShadow: `0 ${12 * u}px ${30 * u}px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.08)`,
          }}
        />
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 16 * u }}>
          {fr && (
            <div
              style={{
                position: "absolute", left: fr.x - PADX - 20 * u, top: fr.y - PADY - 15 * u,
                width: fr.w + 2 * PADX + 40 * u, height: fr.h + 2 * PADY + 30 * u, borderRadius: 14 * u, opacity: bare ? 0 : pre,
                background: `radial-gradient(closest-side, color-mix(in srgb, ${acc} 30%, transparent), transparent)`,
              }}
            />
          )}
          {rows.map((row, ri) => (
            <div
              key={ri}
              data-fx-role="label"
              style={{ display: "flex", gap: TFP_GAP * F, whiteSpace: "nowrap", fontSize: F, fontWeight: 800, lineHeight: 1, letterSpacing: TFP_LS * F }}
            >
              {row.map((i) => {
                const f = focusOf(i);
                const appear = tfpOut((t * spd - i * 0.06) / 0.3);
                const land = i === lastWord ? tfpOut(((t - landAt) * spd) / 0.35) : 0;
                return (
                  <span
                    key={i}
                    ref={(el) => {
                      wordRefs.current[i] = el;
                    }}
                    style={{
                      position: "relative",
                      display: "inline-block",
                      color: land > 0 ? `color-mix(in srgb, ${acc} ${(land * 100).toFixed(1)}%, ${TFP_CREAM})` : TFP_CREAM,
                      filter: `blur(${(tfpLerp(6, 0, f) * u * 0.5).toFixed(2)}px)`,
                      opacity: +(tfpLerp(bare ? 0.5 : 0.32, 1, f) * appear).toFixed(4),
                      transform: `translateY(${((1 - appear) * 9 * u).toFixed(2)}px) scale(${tfpLerp(0.94, 1.04, f).toFixed(4)})`,
                      textShadow: f > 0.5 ? `0 0 ${(12 * f * u).toFixed(2)}px color-mix(in srgb, ${acc} ${(35 * f).toFixed(1)}%, transparent)` : "none",
                    }}
                  >
                    {list[i]}
                  </span>
                );
              })}
            </div>
          ))}
          {fr && [
            corner("tl", fr.x - PADX, fr.y - PADY, [true, false, false, true], `${r3}px 0 0 0`),
            corner("tr", fr.x + fr.w + PADX - CS, fr.y - PADY, [true, true, false, false], `0 ${r3}px 0 0`),
            corner("bl", fr.x - PADX, fr.y + fr.h + PADY - CS, [false, false, true, true], `0 0 0 ${r3}px`),
            corner("br", fr.x + fr.w + PADX - CS, fr.y + fr.h + PADY - CS, [false, true, true, false], `0 0 ${r3}px 0`),
          ]}
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板时换成 TrueFocusPlate(逐帧动画版);其余情况原卡原样 */
function TrueFocus(props: EffectProps<TrueFocusParams>) {
  return useEmph() === "plate" ? <TrueFocusPlate {...props} /> : <TrueFocusClassic {...props} />;
}

export const trueFocusDef: EffectDef<TrueFocusParams> = {
  id: "true-focus",
  name: "TrueFocus",
  description: "焦点扫词 · 对焦框逐词跳,其余虚化",
  tags: ["扫过点亮", "玻璃虚化"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    words: "逐词|咀嚼|强调",
    lineBreaks: false,
    focusMs: 900,
    loop: true,
    accent: "blue",
    ...GLASS_DEFAULTS,
    ...OFFSET_DEFAULTS,
  },
  controls: [
    {key:"lineBreaks",label:"使用 / 手动换行",type:"toggle"},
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
    { key: "words", label: "词块（| 只分词不换行；/ 才换行）", type: "text" },
    { key: "focusMs", label: "每词聚焦", type: "range", min: 300, max: 2500, step: 50, unit: "ms" },
    { key: "loop", label: "循环播放", type: "toggle" },
    { key: "accent", label: "对焦框颜色", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: TrueFocus,
};

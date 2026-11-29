import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { stageSize, useStageRatio } from "../../stage";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  REFLOW_CONTROL,
  lockFit,
} from "./accent";

export interface WinLoseParams {
  theme: "dark" | "light";
  position: "left" | "right" | "center";
  winName: string;
  /** 胜者中文小注(选它的理由) */
  winNote: string;
  winTag: string;
  loseName: string;
  loseNote: string;
  loseTag: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

/**
 * 胜负对比卡:视觉层级直接编码作者观点 —
 * 胜者大而亮(绿框 + ✓ WINNER 章),败者小而暗(NOT YET 章)。
 * 用在"我选了 A 没选 B"的取舍时刻,让观众一眼读出结论。
 */
function WinLoseClassic({ params, playToken }: EffectProps<WinLoseParams>) {
  const { position, winName, winNote, winTag, loseName, loseNote, loseTag, accent } = params;
  const entered = useEnter(playToken);

  return (
    <div
      className={`hud wnl hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div data-fx-role="group" className="wnl-box">
        <div data-fx-role="warning" className="wnl-win">
          <span className="wnl-win-tag" data-small-text="winTag">✓ {winTag}</span>
          <div className="wnl-name">{winName}</div>
          {winNote && <div className="wnl-note" data-small-text="winNote">{winNote}</div>}
        </div>
        <div data-fx-role="warning" className="wnl-lose">
          <span className="wnl-lose-tag" data-small-text="loseTag">{loseTag}</span>
          <div className="wnl-name">{loseName}</div>
          {loseNote && <div className="wnl-note" data-small-text="loseNote">{loseNote}</div>}
        </div>
      </div>
    </div>
  );
}

/* ── 垫底板版「取舍对比」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   上面一张大卡 = 选中项(画圈、填色、打勾、弹一下,之后慢慢呼吸 + 一道微光扫过);
   下面一张小卡 = 舍弃项(删除线划过、字抖一下、叉号画出、整卡变暗缩小下沉)。
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css */
const WL_W = 520; // 参考作品卡宽
const WL_GAP = 20; // 两张卡的间距
const WL_DECIDE = 0.85; // 「决定」那一拍
const WL_CORAL = "#FF6B5A"; // 舍弃用的珊瑚红(删除线、叉号),不跟强调色走
const WL_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const WL_MONO = '"SF Mono", Menlo, monospace';

const wlClamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const wlSeg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : wlClamp((t - a) / (b - a))); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const wlOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const wlInCubic = (x: number) => x * x * x;
const wlInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const wlBack = (x: number) => {
  const c = 1.7;
  const c3 = c + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
const wlLerp = (a: number, b: number, p: number) => a + (b - a) * p;

/* ── 长内容排版:先换行(最多两行、自然断开),两行还放不下再缩字号,有下限 ── */
/** 估一个字符占几个 em(只用来定断行/字号,不求精确);mono 字体西文统一 0.62 */
const wlGlyph = (ch: string, mono: boolean) =>
  /[⺀-￿]/.test(ch) ? 1 : ch === " " ? (mono ? 0.62 : 0.3) : mono ? 0.62 : /[A-Z]/.test(ch) ? 0.68 : 0.56;
const wlTextW = (s: string, fs: number, ls: number, mono = false) =>
  Array.from(s).reduce((w, ch) => w + (wlGlyph(ch, mono) + ls) * fs, 0);
const WL_NO_HEAD = /[，。、！？：；,.!?:;）)」』》”’·…]/; // 不放行首
/** 一分为二:不拆英文单词/数字、行首不放标点,在两行最均衡的地方断;有空格优先断空格 */
function wlSplit2(s: string, mono: boolean): [string, string] | null {
  const cs = Array.from(s);
  const w = cs.map((ch) => wlGlyph(ch, mono));
  const total = w.reduce((a, b) => a + b, 0);
  let best = -1;
  let bestCost = Infinity;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    if (/[A-Za-z0-9]/.test(a) && /[A-Za-z0-9]/.test(b)) continue;
    if (WL_NO_HEAD.test(b)) continue;
    const cost = Math.max(acc, total - acc) * (a === " " || b === " " ? 0.97 : 1);
    if (cost < bestCost) {
      bestCost = cost;
      best = i;
    }
  }
  if (best < 0) return null;
  return [cs.slice(0, best).join("").trim(), cs.slice(best).join("").trim()];
}
/** 下限字号两行还放不下:按宽度贪心折成多行(宁可多一行也不出画) */
function wlGreedy(s: string, fs: number, ls: number, maxW: number, mono: boolean) {
  const lines: string[] = [];
  let cur = "";
  Array.from(s).forEach((ch) => {
    if (cur && wlTextW(cur + ch, fs, ls, mono) > maxW) {
      lines.push(cur.trim());
      cur = ch === " " ? "" : ch;
    } else cur += ch;
  });
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}
/** 定字号和断行:单行原字号 → 单行微缩到 oneLineMin → 两行(从原字号往下缩到 min) → min 字号多行兜底 */
function wlFit(s: string, maxW: number, base: number, oneLineMin: number, min: number, ls: number, mono = false) {
  for (let fs = base; fs >= oneLineMin; fs--) if (wlTextW(s, fs, ls, mono) <= maxW) return { fs, lines: [s] };
  const two = wlSplit2(s, mono);
  if (two) {
    for (let fs = base; fs >= min; fs--)
      if (Math.max(wlTextW(two[0], fs, ls, mono), wlTextW(two[1], fs, ls, mono)) <= maxW) return { fs, lines: two };
  }
  for (let fs = oneLineMin - 1; fs >= min; fs--) if (wlTextW(s, fs, ls, mono) <= maxW) return { fs, lines: [s] };
  return { fs: min, lines: wlGreedy(s, min, ls, maxW, mono) };
}

/**
 * 卡片(缩放前)最大宽:横版不越过人脸线(左锚右边缘 ≤ 画面中线 −260,右锚左边缘 ≥ 中线 +260);
 * 竖版不出画、左右各留 48。scale / offsetX 按锚点的缩放原点算进去。
 * 横版人脸线只按默认位置(offsetX=0)算:手动拖开卡宽锁住只平移,拖动后只防出画(离边 48)。
 */
function wlMaxWidth(SW: number, vertical: boolean, position: string, s: number, ox: number) {
  const edge = 120; // .hud-anchor 左右锚点离边 120px
  const fx = vertical ? ox : 0;
  // 横版人脸线也只按默认大小(scale=1)算:用户拉大就真的变大(盖脸是自己选的);出画那条按真实大小
  const sf = vertical ? s : 1;
  if (position === "left") {
    // 左锚点:缩放原点在左边,右缘 = 120 + ox + W·s
    const limitX = vertical ? SW - 48 : SW / 2 - 260;
    return Math.min((limitX - edge - fx) / sf, (SW - 48 - edge - ox) / s);
  }
  if (position === "right") {
    // 右锚点:根元素 transformOrigin 在右边,右缘固定 = SW−120+ox,左缘 = 右缘 − W·s(放大只往左长)
    const limitX = vertical ? 48 : SW / 2 + 260;
    return Math.min((SW - edge + fx - limitX) / sf, (SW - edge + ox - 48) / s);
  }
  // 居中:整张不出画,左右各留 48
  return (SW - 96 - 2 * Math.abs(ox)) / s;
}

function WinLosePlate({ params, playToken }: EffectProps<WinLoseParams>) {
  const bare = usePlateBare(); // 新动效·无底板:两块的深色底、舍弃项灰描边、选中项内发光和扫光都去掉;主色竖条/边框/勾叉章/删除线保留,灰字提亮
  const { position, winName, winNote, winTag, loseName, loseNote, loseTag, accent } = params;
  const tp = params as WinLoseParams & { __t?: number; __start?: number; __end?: number };
  const tRaw = useCardElapsed(tp, playToken);
  const ratio: string = useStageRatio();
  const SW = stageSize(ratio).w;
  const vertical = ratio === "v";
  const end = tp.__end;
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走(舍弃项先退、选中项随后);没有就一直停着
  const D = typeof end === "number" ? Math.max(0, end - (tp.__start ?? 0)) : Infinity;
  const spd = usePlateSpeed(); // 动画速度:决定那一拍(dT)和卡片起止秒数不动,动作本身按它加快
  const t = Math.min(tRaw, D);
  const OUT = D - 0.5 / spd;
  // 以 a 为起点、o0~o1 秒(按 1 倍速写)的进度段
  const G = (a: number, o0: number, o1: number) => wlSeg(t, a + o0 / spd, a + o1 / spd);

  // ── 排版:卡宽默认 520(参考作品),内容长就加宽到安全区为止,再不够就换行、缩字号 ──
  const extra = params as { scale?: number; __scale?: number };
  const cardScale = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  // 锁住版式(默认):卡宽按没拖动时算,拖到哪样子都不变;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const fitMaxW = wlMaxWidth(SW, vertical, position, cardScale, params.offsetX ?? 0) * 0.98;
  const maxW = Math.max(380, params.reflowOnDrag ? fitMaxW : wlMaxWidth(SW, vertical, position, cardScale, 0) * 0.98);
  const need = Math.max(
    WL_W,
    wlTextW(winName, 66, 0.02) + 182, // 名称左 38 + 右侧打勾章 96 + 边距 34 + 间隔 14
    wlTextW(loseName, 46, 0.02) + 152, // 名称左 38 + 叉号章 58 + 边距 40 + 间隔 16
    wlTextW(winTag, 20, 0.22, true) + 190,
    wlTextW(loseTag, 20, 0.22, true) + 160,
    wlTextW(winNote, 28, 0) + 190,
    wlTextW(loseNote, 24, 0) + 160,
  );
  const W = Math.round(Math.min(need, maxW));
  // 锁住版式时拖到边上不重排,整张卡等比缩小
  const fitX = lockFit(params.reflowOnDrag, fitMaxW, wlMaxWidth(SW, vertical, position, cardScale, 0) * 0.98, W);

  // 章留空就不显示,名称顶上去
  const wTag = winTag.trim() ? wlFit(winTag, W - 190, 20, 20, 18, 0.22, true) : { fs: 20, lines: [] as string[] };
  const wName = wlFit(winName, W - 182, 66, 60, 44, 0.02);
  const wNote = winNote ? wlFit(winNote, W - 190, 28, 26, 18, 0) : null;
  const lTag = loseTag.trim() ? wlFit(loseTag, W - 160, 20, 20, 18, 0.22, true) : { fs: 20, lines: [] as string[] };
  const lName = wlFit(loseName, W - 152, 46, 42, 30, 0.02);
  const lNote = loseNote ? wlFit(loseNote, W - 160, 24, 22, 18, 0) : null;

  const blockH = (f: { fs: number; lines: string[] }, lh: number) => (f.lines.length === 1 ? f.fs : f.lines.length * f.fs * lh);
  // 选中卡:标签 34 → 名称 66 → 小注 150 → 高 212(参考作品)
  const wTagTop = 34;
  const wNameTop = wTag.lines.length ? wTagTop + wTag.lines.length * wTag.fs * 1.2 - 4 + 12 : wTagTop;
  const wNameH = blockH(wName, 1.08);
  const wNoteTop = wNameTop + wNameH + 18;
  const winH = Math.round(wNote ? wNoteTop + wNote.lines.length * wNote.fs * 1.3 + 26 : wNameTop + wNameH + 34);
  // 舍弃卡:标签 28 → 名称 56 → 小注 110 → 高 150
  const lTagTop = 28;
  const lNameTop = lTag.lines.length ? lTagTop + lTag.lines.length * lTag.fs * 1.2 - 4 + 8 : lTagTop;
  const lNameH = blockH(lName, 1.08);
  const lNoteTop = lNameTop + lNameH + 8;
  const loseH = Math.round(lNote ? lNoteTop + lNote.lines.length * lNote.fs * 1.3 + 9 : lNameTop + lNameH + 28);
  const loseTop = winH + WL_GAP;

  // ---- entrance ----
  const ew = wlOutCubic(G(0, 0, 0.55));
  const el = wlOutCubic(G(0, 0.12, 0.67));
  // ---- decision moment ----
  const dT = WL_DECIDE;
  const dw = G(dT, 0, 0.9); // 选中卡弹一下再稳住
  const dl = wlInOut(G(dT, 0, 0.45)); // 舍弃卡退后
  // ---- exit ----
  const xl = Number.isFinite(D) ? wlInCubic(wlSeg(t, OUT, OUT + 0.38 / spd)) : 0;
  const xw = Number.isFinite(D) ? wlInCubic(wlSeg(t, OUT + 0.08 / spd, D)) : 0;

  // 选中卡
  const wScale = dw > 0 ? 1 + 0.035 * Math.exp(-5 * dw) * Math.sin(dw * 10) : 1;
  const breathe = (t - dT) * spd > 0.9 ? Math.sin(((t - dT) * spd - 0.9) * 2.2) * 0.5 + 0.5 : 0;
  const wx = wlLerp(-60, 0, ew) - 90 * xw;
  const glow = wlOutCubic(G(dT, 0, 0.4));
  const barK = wlOutCubic(G(dT, 0, 0.35));
  const ringK = wlOutCubic(G(dT, 0, 0.4));
  const fillR = 38 * Math.max(0, wlBack(G(dT, 0.25, 0.6)));
  const checkK = wlOutCubic(G(dT, 0.4, 0.7));
  const sh = wlInOut(G(0, 2.3, 3.3)); // 微光扫一次
  // 文字错开上浮
  const rise = (a: number) => {
    const p = wlOutCubic(G(0, a, a + 0.45));
    return { opacity: p, ty: (1 - p) * 14 };
  };

  // 舍弃卡
  const lx = wlLerp(-60, 0, el) - 70 * xl;
  const ly = 8 * dl;
  const shake = G(dT, 0.35, 0.7);
  const sx = shake > 0 && shake < 1 ? Math.sin(shake * Math.PI * 5) * 4 * (1 - shake) : 0;
  const x1 = wlOutCubic(G(dT, 0.15, 0.35));
  const x2 = wlOutCubic(G(dT, 0.28, 0.48));

  const textBlock = (
    f: { fs: number; lines: string[] },
    lh: number,
    a: number,
    style: CSSProperties,
    shiftX = 0,
    strike?: (li: number) => number,
  ) => {
    const r = rise(a);
    const multi = f.lines.length > 1;
    return (
      <div
        style={{
          position: "absolute",
          whiteSpace: "nowrap",
          fontSize: f.fs,
          lineHeight: multi ? `${(f.fs * lh).toFixed(2)}px` : 1,
          opacity: r.opacity,
          transform: `translateY(${r.ty.toFixed(2)}px) translateX(${shiftX.toFixed(2)}px)`,
          ...style,
        }}
      >
        {f.lines.map((line, li) => (
          <div key={li} style={{ position: "relative", width: "fit-content" }}>
            {line}
            {strike && (
              // 删除线:每行一道,下一行紧跟上一行划(错开 0.06s);略微倾斜 -2°
              <div
                style={{
                  position: "absolute", left: -8, right: -8, height: 5, borderRadius: 3, background: WL_CORAL,
                  top: (multi ? (f.fs * lh - f.fs) / 2 : 0) + f.fs * 0.52 - 2.5,
                  transformOrigin: "0 50%", transform: `scaleX(${strike(li).toFixed(4)}) rotate(-2deg)`,
                }}
              />
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div
      className={`hud wnlx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由下面照搬的动作负责,不叠两层
      // 右锚点从右边缘缩放(纵向保持中心),拉大往左长;换卡居中时交给 hud.css 的中心缩放
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, transformOrigin: position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? "right center" : undefined }}
    >
      <div style={{ position: "relative", width: W * fitX, height: (loseTop + loseH) * fitX }}>
      <div style={{ position: "relative", width: W, height: loseTop + loseH, fontFamily: WL_FONT, color: "#fff", transformOrigin: "0 0", transform: fitX < 1 ? `scale(${fitX.toFixed(4)})` : undefined }}>
        {/* ── 选中项 ── */}
        <div
          data-fx-role="warning"
          style={{
            position: "absolute", left: 0, top: 0, width: W, height: winH, borderRadius: 22, overflow: "hidden",
            boxSizing: "border-box",
            opacity: ew * (1 - xw),
            transformOrigin: "0% 50%",
            transform: `translateX(${wx.toFixed(2)}px) scale(${wScale.toFixed(4)})`,
            clipPath: `inset(0 ${((1 - ew) * 100).toFixed(2)}% 0 0 round 22px)`,
            filter: bare ? BARE_SHADOW : undefined,
          }}
        >
          {!bare && <div style={{ position: "absolute", inset: 0, borderRadius: 22, background: "linear-gradient(135deg, rgba(22,22,20,.86), rgba(34,30,22,.82))" }} />}
          {/* 边框:决定那一拍亮起强调色 */}
          <div style={{ position: "absolute", inset: 0, borderRadius: 22, boxSizing: "border-box", border: "1.5px solid var(--hud-acc)", opacity: glow * 0.55 }} />
          {/* 呼吸光:参考作品的外发光被自身裁切吃掉了,这里改成内发光,留住「慢慢呼吸」 */}
          <div
            style={{
              position: "absolute", inset: 0, borderRadius: 22,
              boxShadow: `inset 0 0 ${(18 + 14 * breathe).toFixed(1)}px var(--hud-acc)`,
              opacity: bare ? 0 : glow * (0.18 + 0.12 * breathe),
            }}
          />
          <div
            style={{
              position: "absolute", top: 0, bottom: 0, width: 160, left: wlLerp(-180, W + 40, sh),
              background: "linear-gradient(100deg, transparent, var(--hud-acc), transparent)",
              opacity: !bare && sh > 0 && sh < 1 ? 0.16 : 0,
            }}
          />
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 8, background: "var(--hud-acc)", transformOrigin: "50% 100%", transform: `scaleY(${barK.toFixed(4)})` }} />
          {textBlock(wTag, 1.2, 0.15, { left: 40, top: wTagTop, fontFamily: WL_MONO, fontWeight: 600, letterSpacing: "0.22em", color: "var(--hud-acc)" })}
          {textBlock(wName, 1.08, 0.22, { left: 38, top: wNameTop, fontWeight: 800, letterSpacing: "0.02em", color: "#fff" })}
          {wNote && textBlock(wNote, 1.3, 0.34, { left: 40, top: wNoteTop, fontWeight: 500, color: bare ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.78)" })}
          <svg width="96" height="96" viewBox="0 0 96 96" style={{ position: "absolute", right: 34, top: "50%", marginTop: -48 }}>
            <circle
              cx="48" cy="48" r="42" fill="none" stroke="var(--hud-acc)" strokeWidth="5" strokeLinecap="round" transform="rotate(-90 48 48)"
              strokeDasharray="264" strokeDashoffset={(264 * (1 - ringK)).toFixed(2)}
            />
            <circle cx="48" cy="48" r={fillR.toFixed(2)} fill="var(--hud-acc)" />
            <path
              d="M29 49 L43 62 L67 35" fill="none" stroke="#1a1712" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"
              strokeDasharray="60" strokeDashoffset={(60 * (1 - checkK)).toFixed(2)}
            />
          </svg>
        </div>

        {/* ── 舍弃项 ── */}
        <div
          data-fx-role="warning"
          style={{
            position: "absolute", left: 0, top: loseTop, width: W, height: loseH, borderRadius: 22, overflow: "hidden",
            boxSizing: "border-box",
            opacity: el * (1 - xl) * wlLerp(1, 0.72, dl),
            transformOrigin: "0% 0%",
            transform: `translate(${lx.toFixed(2)}px, ${ly.toFixed(2)}px) scale(${wlLerp(1, 0.94, dl).toFixed(4)})`,
            clipPath: `inset(0 ${((1 - el) * 100).toFixed(2)}% 0 0 round 22px)`,
            filter: [bare ? BARE_SHADOW : "", `saturate(${wlLerp(1, 0.4, dl).toFixed(3)})`].join(" ").trim(),
          }}
        >
          {!bare && <div style={{ position: "absolute", inset: 0, borderRadius: 22, boxSizing: "border-box", background: "rgba(18,18,20,.72)", border: "1.5px solid rgba(255,255,255,.08)" }} />}
          {textBlock(lTag, 1.2, 0.27, { left: 40, top: lTagTop, fontFamily: WL_MONO, fontWeight: 600, letterSpacing: "0.22em", color: bare ? "rgba(255,255,255,.88)" : "rgba(255,255,255,.55)" })}
          {textBlock(
            lName, 1.08, 0.34,
            { left: 38, top: lNameTop, fontWeight: 800, letterSpacing: "0.02em", color: `rgba(255,255,255,${wlLerp(0.9, 0.62, dl).toFixed(3)})` },
            sx,
            (li) => wlOutCubic(G(dT, 0.05 + li * 0.06, 0.4 + li * 0.06)),
          )}
          {lNote && textBlock(lNote, 1.3, 0.46, { left: 40, top: lNoteTop, fontWeight: 500, color: bare ? "rgba(255,255,255,.88)" : "rgba(255,255,255,.55)" })}
          <svg width="58" height="58" viewBox="0 0 58 58" style={{ position: "absolute", right: 40, top: "50%", marginTop: -29 }}>
            <circle cx="29" cy="29" r="26" fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="3" />
            <path d="M20 20 L38 38" stroke={WL_CORAL} strokeWidth="5" strokeLinecap="round" strokeDasharray="26" strokeDashoffset={(26 * (1 - x1)).toFixed(2)} />
            <path d="M38 20 L20 38" stroke={WL_CORAL} strokeWidth="5" strokeLinecap="round" strokeDasharray="26" strokeDashoffset={(26 * (1 - x2)).toFixed(2)} />
          </svg>
        </div>
      </div>
      </div>
    </div>
  );
}

/** 外壳:开了「醒目 · 垫底板」走照搬版,否则原卡一点不变 */
function WinLose(props: EffectProps<WinLoseParams>) {
  return useEmph() === "plate" ? <WinLosePlate {...props} /> : <WinLoseClassic {...props} />;
}

export const winLoseDef: EffectDef<WinLoseParams> = {
  id: "win-lose",
  name: "WinLose",
  description: "胜负对比 · 胜者亮败者暗,层级即观点",
  tags: ["对撞并置"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    winName: "胜者写这里",
    winNote: "选它的理由 · 小注一行",
    winTag: "WINNER",
    loseName: "败者写这里",
    loseNote: "没选它的原因 · 小注一行",
    loseTag: "NOT YET",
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
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "winName", label: "胜者名称", type: "text" },
    { key: "winNote", label: "胜者小注", type: "text" },
    { key: "winTag", label: "胜者章(WINNER)", type: "text" },
    { key: "loseName", label: "败者名称", type: "text" },
    { key: "loseNote", label: "败者小注", type: "text" },
    { key: "loseTag", label: "败者章(NOT YET)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: WinLose,
};

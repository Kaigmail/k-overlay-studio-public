import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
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
  REFLOW_CONTROL,
} from "./accent";

export interface SteerHintParams {
  theme: "dark" | "light";
  position: "left" | "right";
  head: string;
  lead: string;
  points: string; // 用 | 分隔
  accent: string;
  tagZh?: string; // 精修版:标题上方的小眉标,留空不显示
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

const STAGGER = 170;

function SteerHintClassic({ params, playToken }: EffectProps<SteerHintParams>) {
  const { position, head, lead, points, accent } = params;
  const entered = useEnter(playToken);
  const list = points.split("|").map((s) => s.trim()).filter(Boolean);

  return (
    <div
      className={`hud sh hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div data-fx-role="group" className="sh-card">
        <div data-fx-role="warning" className="sh-head">
          <span className="sh-ic">✦</span>
          {head}
        </div>
        <div className="sh-body">
          {lead && <div data-fx-role="item" className="sh-lead">{lead}</div>}
          {list.map((p, i) => (
            <div
              data-fx-role="item" className="sh-point"
              key={i}
              style={{ transitionDelay: `${240 + i * STAGGER}ms` }}
            >
              <span className="sh-check">✓</span>
              <span>{p}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============ 新动效(醒目=垫底板/无底板):SteerHintPlate ============
   逐拍照搬参考作品「操作提示」:卡片弹簧从侧边滑入 + 从靠边那侧揭开 → 强调色竖条长出、眉标滑入 →
   标题逐字弹起(末尾问号/叹号染强调色、停留时轻摆)→ 引导语逐字淡入 → 分隔线拉开 →
   要点依次滑入,勾选框「空框 → 填色弹一下 → 画勾」,再拉一道荧光下划线。
   停留:卡片呼吸浮动、竖条明暗、3.3 秒再扫一次高光。有终点时最后 0.5 秒要点先错位滑走、卡片随后收走。
   全部画面是 t 的纯函数;只用行内样式,不依赖 hud.css */
const SP_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const SP_EXIT = 0.5;
const SP_BASE_W = 456; // 参考作品卡宽;内容短时保持这个样子
const SP_FACE_W = 1920 - 120 - 1220; // 横版左右锚点:卡宽不越过人脸线(580)
const SP_MARGIN = 48; // 出画底线:离画面边 48
const SP_PAD = { t: 30, r: 34, b: 32, l: 38 };
const SP_VHALF_H = 700 - 96; // 竖版半让区 y96–700
const SP_BOX = 40; // 勾选框
const SP_BOX_GAP = 18;

const spCl = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const spProg = (t: number, a: number, d: number) => spCl((t - a) / d);
const spOut = (x: number) => 1 - Math.pow(1 - x, 3);
const spIn = (x: number) => x * x * x;
const spInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** 阻尼弹簧 0→1(照搬) */
const spSpring = (x: number, k = 9, z = 0.55) => (x <= 0 ? 0 : 1 - Math.exp(-z * k * x) * Math.cos(k * Math.sqrt(1 - z * z) * x));
const spLerp = (a: number, b: number, x: number) => a + (b - a) * x;
const f2 = (x: number) => +x.toFixed(2);
const f3 = (x: number) => +x.toFixed(3);
const f4 = (x: number) => +x.toFixed(4);

type SpRgb = [number, number, number];
function spAccent(accent: string): SpRgb {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#5fa0fa";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const spRgba = (c: SpRgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限 ── */
const spIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const spIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const spEm = (c: string) => (spIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const spLineW = (cs: string[], fs: number, ls: number) => cs.reduce((w, c) => w + spEm(c) * fs + ls, 0);
const spTrim = (cs: string[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
const SP_PUNCT_HEAD = /[，。、！？：；·,.!?:;）)」』》]/;
/** 断成两行:不拆英文单词、行首不放标点,挑两行最均衡的位置(空格、标点后优先) */
function spSplit2(cs: string[]): [string[], string[]] | null {
  const w = cs.map(spEm);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    const cost =
      Math.max(acc, total - acc) *
      (a === " " || b === " " || /[，。、！？：；·,.!?:;+]/.test(a) ? 0.9 : 1) *
      (/[的地得]/.test(a) ? 0.72 : /[也是就都才还和与]/.test(b) ? 0.8 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (spIsWord(a) && spIsWord(b)) continue;
    const nb = cs.slice(i).find((c) => c !== " ") ?? "";
    if (SP_PUNCT_HEAD.test(nb)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [spTrim(cs.slice(0, pick.at)), spTrim(cs.slice(pick.at))] : null;
}
/** 兜底:下限字号两行还放不下,按宽度贪心折多行(英文单词整个挪到下一行) */
function spGreedy(cs: string[], fs: number, ls: number, maxW: number) {
  const units: string[][] = [];
  cs.forEach((c, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && spIsWord(cs[i - 1]) && spIsWord(c)) last.push(c);
    else units.push([c]);
  });
  const lines: string[][] = [];
  let cur: string[] = [];
  units.forEach((u) => {
    if (cur.length && spLineW([...cur, ...u], fs, ls) > maxW && !SP_PUNCT_HEAD.test(u[0])) {
      lines.push(spTrim(cur));
      cur = u[0] === " " ? [] : [...u];
    } else cur.push(...u);
  });
  if (cur.length) lines.push(spTrim(cur));
  return lines.filter((l) => l.length);
}
/** 字号与断行:单行 oneMax→oneMin → 两行 twoMax→min → min 字号多行兜底 */
function spFit(text: string, maxW: number, oneMax: number, oneMin: number, twoMax: number, min: number, ls: number) {
  const cs = spTrim(Array.from(text ?? ""));
  if (!cs.length) return { fs: oneMax, lines: [] as string[][] };
  for (let fs = oneMax; fs >= oneMin; fs--) if (spLineW(cs, fs, ls) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? spSplit2(cs) : null;
  if (two) for (let fs = twoMax; fs >= min; fs--) if (Math.max(spLineW(two[0], fs, ls), spLineW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: spGreedy(cs, min, ls, maxW) };
}

function SteerHintPlate({ params, playToken }: EffectProps<SteerHintParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色卡身(底色/描边/投影)和卡面高光;强调竖条、勾选框、荧光下划线照留,灰字调亮
  const { position, head, lead, points, accent } = params;
  const t0 = useCardElapsed(params as { __t?: number; __start?: number }, playToken);
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string; centerOnStage?: boolean };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const spd = usePlateSpeed(); // 动画速度:无卡点,动作用卡内时间 ts(=真实时间×速度);退场点按结束时刻反推,仍恰好在结束时刻退完
  const t = Math.max(0, Math.min(DUR, t0));
  const ts = t * spd;
  const OUT = DUR * spd - SP_EXIT; // ts 时间轴上的退场起点
  const acc = spAccent(accent);
  const accHex = `#${acc.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
  // 勾的颜色:强调色够亮用深色勾(参考作品黄底深勾),偏暗用白勾
  const lum = (0.299 * acc[0] + 0.587 * acc[1] + 0.114 * acc[2]) / 255;
  const tickColor = lum > 0.62 ? "#17151d" : "#ffffff";

  const headT = String(head ?? "").trim();
  const leadT = String(lead ?? "").trim();
  const tagT = String(params.tagZh ?? "").trim();
  const list = String(points ?? "").split("|").map((x) => x.trim()).filter(Boolean);
  const n = list.length;

  // ── 版面尺寸:躲脸约束只按默认大小、默认位置(scale=1、offset=0)算;不出画按真实 scale / offset 算 ──
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const onStage = extra.centerOnStage === true; // 「换卡居中」交给 hud.css 的中心缩放
  const side = onStage ? "center" : position === "left" ? "left" : "right";
  const vHalf = vertical && !onStage && (extra.vTier ?? "still") === "half"; // 竖版半让档:卡从 y96 往下挂,只能用到 y700
  // 右锚从右边缘缩放:右缘固定在 SW−120+ox,左缘 = 右缘 − W·s;左锚从左边缘缩放
  const frameW =
    side === "left" ? (SW - 120 - ox - SP_MARGIN) / s : side === "right" ? (SW - 120 + ox - SP_MARGIN) / s : (SW - 2 * SP_MARGIN - 2 * Math.abs(ox)) / s;
  // 锁住版式(默认):排版宽按没拖动时算,拖到哪样子都不变,出画只靠下面 fit 整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const frameL = params.reflowOnDrag
    ? frameW
    : side === "left" ? (SW - 120 - SP_MARGIN) / s : side === "right" ? (SW - 120 - SP_MARGIN) / s : (SW - 2 * SP_MARGIN) / s;
  // 横版(含换卡居中)卡宽封顶 580;竖版上半区不碰脸,长内容可以往宽里排,只受出画约束
  const faceW = vertical ? Infinity : SP_FACE_W;
  const tagW = tagT ? spLineW(Array.from(tagT), 19, 4) + 19 : 0;
  const natW =
    Math.max(
      tagW,
      spLineW(Array.from(headT), 58, 2) + 8,
      spLineW(Array.from(leadT), 30, 0),
      ...list.map((p) => spLineW(Array.from(p), 36, 0) + SP_BOX + SP_BOX_GAP + 8),
    ) +
    SP_PAD.l +
    SP_PAD.r;
  const W = Math.round(Math.max(360, Math.min(Math.max(SP_BASE_W, natW), faceW, frameL)));
  const CW = W - SP_PAD.l - SP_PAD.r;

  const TF = spFit(headT, CW - 8, 58, 50, 52, 44, 2);
  const LF = spFit(leadT, CW, 30, 30, 30, 30, 0);
  const IF = list.map((p) => spFit(p, CW - SP_BOX - SP_BOX_GAP - 8, 36, 32, 34, 30, 0));
  const tagH = tagT ? 36 : 0; // 26 行高 + 10 间距
  const titleLH = Math.round(TF.fs * 1.15);
  const titleH = TF.lines.length * titleLH;
  const leadLH = Math.round(LF.fs * 1.35);
  const leadH = LF.lines.length ? 12 + LF.lines.length * leadLH : 0;
  const itemFs = IF.length ? Math.min(...IF.map((f) => f.fs)) : 36; // 各条统一字号
  const itemLH = Math.round(itemFs * 1.25);
  const itemHs = IF.map((f) => Math.max(64, f.lines.length * itemLH + 14));
  const divH = n ? 24 + 1 + 22 : 0;
  const itemsH = itemHs.reduce((a, b) => a + b, 0) + Math.max(0, n - 1) * 10;
  const H = SP_PAD.t + tagH + titleH + leadH + divH + itemsH + SP_PAD.b;
  const railH = Math.max(40, SP_PAD.t + tagH + titleH + 15 - 28); // 参考作品:竖条盖住眉标 + 标题(默认 120)

  // 高度上限:竖版半让区按 scale=1 算(躲脸);不出画按真实 scale / offset
  const frameH = vHalf ? (SH - 2 * SP_MARGIN) / s : (SH - 2 * SP_MARGIN - 2 * Math.abs(oy)) / s;
  const maxH = Math.min(vHalf ? SP_VHALF_H : Infinity, frameH);
  const fit = Math.min(1, maxH / H, frameW / W);
  // 竖版半让档:从上沿往下放大;放大后快出下边时整块上移(scale=1 时恒为 96)
  const vTopHalf = Math.round(Math.min(96, SH - SP_MARGIN - H * fit * s));
  const anchorFix: CSSProperties = onStage
    ? {}
    : side === "right"
      ? { transformOrigin: vHalf ? "100% 0" : "100% 50%", ...(vHalf ? { top: vTopHalf } : null) } // 右锚从右边缘缩放:拉大只往左长
      : vHalf
        ? { transformOrigin: "0 0", top: vTopHalf }
        : {};
  const dirX = side === "left" ? -1 : 1; // 进出场方向:靠哪边就从哪边进出

  // ── 卡片:弹簧滑入 + 从靠边那侧揭开(照搬) ──
  const out = spIn(spProg(ts, OUT, SP_EXIT));
  const cs = spSpring(ts / 0.9, 10, 0.6);
  const cx = dirX * (spLerp(140, 0, cs) + out * 170);
  const sc = spLerp(0.94, 1, spCl(cs, 0, 1.2)) - out * 0.04;
  const reveal = spOut(spProg(ts, 0, 0.5));
  const breathe = Math.sin(ts * 2.2) * 2.2 * spProg(ts, 1.0, 0.6) * (1 - out);
  const cardOp = spCl(ts / 0.25) * (1 - out);
  const clip = (1 - reveal) * 100;
  // 强调竖条长出 → 明暗起伏
  const rp = spOut(spProg(ts, 0.15, 0.5));
  const railOp = 0.75 + 0.25 * Math.sin(ts * 3.0) * spProg(ts, 1, 0.5);
  // 高光:进场扫一次,停留 3.3s 再扫一次
  const sw1 = spProg(ts, 0.45, 0.9);
  const sw2 = spProg(ts, 3.3, 1.1);
  const sw = sw2 > 0 ? sw2 : sw1;
  const sheenX = spLerp(-160, W + 64, spInOut(sw));
  const sheenOn = sw > 0 && sw < 1;
  // 眉标
  const tg = spOut(spProg(ts, 0.2, 0.4));
  // 标题逐字:字数多时压缩间隔,整句 0.6s 内弹完
  const tChars = TF.lines.reduce((a, l) => a + l.length, 0);
  const tStep = Math.min(0.06, 0.6 / Math.max(1, tChars - 1));
  const lChars = LF.lines.reduce((a, l) => a + l.length, 0);
  const lStep = Math.min(0.035, 0.7 / Math.max(1, lChars - 1));
  const divP = spOut(spProg(ts, 0.95, 0.5));
  // 要点依次出现(参考 1.35 / 2.25);条多或时长短时压缩间隔,保证退场前都勾完
  const room = Number.isFinite(OUT) ? OUT - 1.35 - 1.2 : Infinity;
  const gap = n > 1 ? Math.min(0.9, Math.max(0.3, room / (n - 1))) : 0;
  const exStep = n > 1 ? Math.min(0.06, 0.24 / (n - 1)) : 0;

  const abs = { position: "absolute" as const };
  const inkDim = (a: number, b: number) => `rgba(255,255,255,${bare ? b : a})`;
  let ti = 0;
  let li = 0;

  return (
    <div
      className={`hud shx hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...anchorFix }}
    >
      {/* 外框按缩放后的版面占位,锚点不随动画漂 */}
      <div style={{ position: "relative", width: W * fit, height: H * fit, flex: "none" }}>
        <div style={{ ...abs, left: 0, top: 0, width: W, height: H, transformOrigin: "0 0", transform: fit < 1 ? `scale(${f4(fit)})` : undefined }}>
          <div
            data-fx-role="group"
            style={{
              ...abs, inset: 0, borderRadius: 22, fontFamily: SP_FONT, WebkitFontSmoothing: "antialiased", color: "#fff",
              visibility: t < DUR ? "visible" : "hidden",
              background: bare ? undefined : "linear-gradient(160deg, rgba(24,22,30,0.84), rgba(14,13,20,0.78))",
              border: bare ? undefined : "1px solid rgba(255,255,255,0.12)",
              boxShadow: bare ? undefined : "0 24px 60px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.08)",
              transformOrigin: dirX > 0 ? "100% 50%" : "0 50%",
              opacity: f3(cardOp),
              transform: `translate(${f2(cx)}px,${f2(breathe)}px) scale(${f4(sc)})`,
              clipPath: dirX > 0 ? `inset(0 0 0 ${f2(clip)}% round 22px)` : `inset(0 ${f2(clip)}% 0 0 round 22px)`,
            }}
          >
            {!bare && (
              <div style={{ ...abs, inset: 0, borderRadius: 22, overflow: "hidden", pointerEvents: "none" }}>
                <i
                  style={{
                    ...abs, top: "-20%", left: f2(sheenX), width: 120, height: "140%", opacity: sheenOn ? 1 : 0, transform: "rotate(18deg)",
                    background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.10), rgba(255,255,255,0))",
                  }}
                />
              </div>
            )}
            <div
              style={{
                ...abs, left: 0, top: 28, width: 5, height: f2(rp * railH), borderRadius: "0 4px 4px 0", opacity: f3(railOp),
                background: `linear-gradient(${accHex}, ${spRgba([Math.round(acc[0] * 0.78), Math.round(acc[1] * 0.78), Math.round(acc[2] * 0.78)], 1)})`,
              }}
            />
            <div
              style={{
                ...abs, left: SP_PAD.l, top: SP_PAD.t, width: CW,
                filter: bare ? BARE_SHADOW : undefined,
              }}
            >
              {tagT && (
                <div
                  data-fx-role="label"
                  style={{
                    height: 26, marginBottom: 10, display: "flex", alignItems: "center", gap: 10, fontSize: 19, lineHeight: "26px", letterSpacing: 4,
                    color: accHex, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden",
                    opacity: f3(tg), transform: `translateX(${f2((1 - tg) * -14)}px)`,
                  }}
                >
                  <b style={{ width: 9, height: 9, borderRadius: "50%", background: accHex, display: "inline-block", flex: "none" }} />
                  <span>{tagT}</span>
                </div>
              )}
              <div data-fx-role="warning" style={{ fontSize: TF.fs, fontWeight: 800, lineHeight: `${titleLH}px`, letterSpacing: 2, whiteSpace: "pre" }}>
                {TF.lines.map((line, r) => (
                  <div key={r} style={{ height: titleLH }}>
                    {line.map((c, k) => {
                      const a = 0.28 + ti++ * tStep;
                      const p = spSpring((ts - a) / 0.55, 11, 0.5);
                      const o = spCl((ts - a) / 0.15);
                      const q = /[?？!！]/.test(c); // 问号/叹号:染强调色,停留时轻摆
                      const wob = q ? Math.sin((ts - 1.2) * 5) * 6 * spProg(ts, 1.2, 0.3) * (1 - out) : 0;
                      return (
                        <span
                          key={k}
                          style={{
                            display: "inline-block", color: q ? accHex : undefined, opacity: f3(o),
                            transform: `translateY(${f2((1 - p) * 34)}px) rotate(${f2(wob)}deg)`,
                          }}
                        >
                          {c}
                        </span>
                      );
                    })}
                  </div>
                ))}
              </div>
              {LF.lines.length > 0 && (
                <div data-fx-role="item" style={{ marginTop: 12, fontSize: LF.fs, lineHeight: `${leadLH}px`, color: inkDim(0.82, 0.92), fontWeight: 500, whiteSpace: "pre" }}>
                  {LF.lines.map((line, r) => (
                    <div key={r} style={{ height: leadLH }}>
                      {line.map((c, k) => {
                        const lp = spOut(spProg(ts, 0.7 + li++ * lStep, 0.3));
                        return (
                          <span key={k} style={{ display: "inline-block", opacity: f3(lp), transform: `translateY(${f2((1 - lp) * 10)}px)` }}>
                            {c}
                          </span>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
              {n > 0 && (
                <div
                  style={{
                    height: 1, margin: "24px 0 22px", background: inkDim(0.16, 0.4), transformOrigin: "0 50%", transform: `scaleX(${f4(divP)})`,
                  }}
                />
              )}
              {IF.map((f, k) => {
                const s0 = 1.35 + k * gap;
                const ip = spSpring((ts - s0) / 0.6, 10, 0.55);
                const io = spCl((ts - s0) / 0.18);
                const fill = spSpring((ts - s0 - 0.38) / 0.4, 12, 0.45);
                const tick = spOut(spProg(ts, s0 + 0.45, 0.32));
                const pop = 1 + 0.18 * Math.sin(Math.PI * spProg(ts, s0 + 0.4, 0.35));
                const ex = spIn(spProg(ts, OUT + k * exStep, 0.3));
                const op = ex > 0 ? io * (1 - ex) : io;
                const tx = ex > 0 ? dirX * ex * 50 : dirX * (1 - ip) * 40;
                const nl = f.lines.length;
                return (
                  <div
                    key={k}
                    data-fx-role="item"
                    style={{
                      display: "flex", alignItems: "center", gap: SP_BOX_GAP, height: itemHs[k], marginTop: k ? 10 : 0,
                      fontSize: itemFs, fontWeight: 700, opacity: f3(op), transform: `translateX(${f2(tx)}px)`,
                    }}
                  >
                    <div style={{ position: "relative", width: SP_BOX, height: SP_BOX, flex: "none", transform: `scale(${f4(pop)})` }}>
                      <svg viewBox="0 0 40 40" width={SP_BOX} height={SP_BOX} style={{ ...abs, inset: 0, overflow: "visible" }}>
                        <rect x="1.5" y="1.5" width="37" height="37" rx="9" fill={accHex} transform={`translate(20 20) scale(${f4(spCl(fill, 0, 1.25))}) translate(-20 -20)`} />
                        <rect x="1.5" y="1.5" width="37" height="37" rx="9" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="3" opacity={f3(1 - spCl(fill))} />
                        <path
                          d="M10 21 L17.5 28 L30.5 13" fill="none" stroke={tickColor} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"
                          pathLength={1} strokeDasharray="1 1" strokeDashoffset={f4(1 - tick)}
                        />
                      </svg>
                    </div>
                    <div style={{ position: "relative", whiteSpace: "pre", lineHeight: `${itemLH}px` }}>
                      {f.lines.map((line, r) => {
                        // 荧光下划线:勾完后一行接一行拉过去
                        const hl = spInOut(spProg(ts, s0 + 0.6 + (r * 0.45) / nl, 0.45 / nl));
                        return (
                          <div key={r} style={{ position: "relative", width: "fit-content" }}>
                            <u
                              style={{
                                ...abs, left: 0, bottom: nl > 1 ? 2 : -4, height: 10, width: "100%", textDecoration: "none", borderRadius: 3,
                                background: spRgba(acc, 0.32), transformOrigin: "0 50%", transform: `scaleX(${f4(hl)})`,
                              }}
                            />
                            <span style={{ position: "relative" }}>{line.join("")}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板/无底板时换成 SteerHintPlate(逐帧动画版);其余情况原卡原样 */
function SteerHint(props: EffectProps<SteerHintParams>) {
  return useEmph() === "plate" ? <SteerHintPlate {...props} /> : <SteerHintClassic {...props} />;
}

export const steerHintDef: EffectDef<SteerHintParams> = {
  id: "steer-hint",
  vTier: "half",
  name: "SteerHint",
  description: "引导提示卡 · 标题条 + 要点逐条滑入",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "right",
    head: "操作提示",
    lead: "教观众做一件事:标题条 + 一句引导 + 勾选要点。",
    points: "第一步这样做|第二步跟上|做完就打勾",
    accent: "blue",
    tagZh: "跟着做",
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
      ],
    },
    { key: "head", label: "标题条", type: "text" },
    { key: "lead", label: "引导语(可空)", type: "text" },
    { key: "points", label: "要点(用 | 分隔)", type: "text" },
    { key: "accent", label: "标题条颜色", type: "select", options: ACCENT_OPTIONS },
    { key: "tagZh", label: "眉标小字(精修版,可空)", type: "text" },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: SteerHint,
};

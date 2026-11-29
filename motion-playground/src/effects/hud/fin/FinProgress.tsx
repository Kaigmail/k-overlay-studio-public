import type { EffectDef, EffectProps } from "../../types";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { FIN_SHADOW, FIN_STYLE_DEFAULTS, cl, eCam, f2, finCurrent, finFit, finRows, finStyleControls, finTextW, mix, prog, useLinKit, type FinKit } from "./kit";

export interface FinProgressParams {
  /** 章节名,开始秒(从卡片开始算) */
  items: string;
  label: string;
  current: string;
  offsetX?: number;
  offsetY?: number;
  [key: string]: unknown;
}

interface Ch { text: string; at: number; a: number; b: number }
interface Ctx { kit: FinKit; chs: Ch[]; cur: number; u: number; p: number; x: number; y: number; w: number; label: string; draw: number; hide: number }

const prev2 = (i: number) => String(i + 1).padStart(2, "0");

/** 版式一 · 细线:整条线按章断开,走过的金色,当前这段一个亮点在走;章名骑在亮点上方,换章时滑过去 */
function Thread({ kit, chs, cur, u, p, x, y, w, label, draw, hide }: Ctx) {
  const gap = 8;
  const size = kit.item(kit.V ? 32 : 30);
  const name = chs[cur]?.text ?? "";
  const nw = finTextW(name, size, 0.06);
  const tip = x + p * w;
  const anchor = x + (chs[cur]?.a ?? 0) * w;
  const nameX = Math.max(x, Math.min(x + w - nw, anchor));
  const above = !kit.V;
  return (
    <>
      {chs.map((c, i) => {
        const left = x + c.a * w + (i ? gap / 2 : 0), width = (c.b - c.a) * w - (i ? gap / 2 : 0) - (i < chs.length - 1 ? gap / 2 : 0);
        const fill = cl((p - c.a) / Math.max(1e-4, c.b - c.a));
        const on = i === cur;
        return (
          <div key={i} style={{ position: "absolute", left, top: y - (on ? 1.5 : 1), width: width * draw, height: on ? 4 : 2, background: "rgba(245,240,228,.5)", boxShadow: "0 1px 6px rgba(0,0,0,.55)" }}>
            <div style={{ width: `${f2(fill * 100)}%`, height: "100%", background: on ? kit.hi : kit.line, boxShadow: on ? `0 0 10px ${kit.hi}` : "none" }} />
          </div>
        );
      })}
      <div style={{ position: "absolute", left: tip - 5, top: y - 5, width: 10, height: 10, borderRadius: 10, background: kit.ink, boxShadow: `0 0 12px ${kit.hi},0 0 3px #fff`, opacity: f2(draw) }} />
      <div style={{ position: "absolute", left: nameX, top: above ? y - size - 14 : y + 12, font: `${kit.zhWeight} ${size}px/1.2 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink, whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(u * (1 - hide)), transform: `translateY(${f2((1 - u) * (above ? 8 : -8))}px)` }}>
        {name}{label && <span style={{ marginLeft: 14, font: `500 ${Math.round(size * 0.68)}px ${kit.num}`, letterSpacing: ".2em", color: kit.line, textTransform: "uppercase" }}>{label}</span>}
      </div>
    </>
  );
}

/** 版式二 · 标尺:一排刻度铺满,章节开头是长刻度带编号;金色指针走过去,编号和章名放在最靠边的角落 */
function Ruler({ kit, chs, cur, u, p, x, y, w, label, draw, hide }: Ctx) {
  const n = 96;
  const size = kit.item(kit.V ? 32 : 30);
  const name = chs[cur]?.text ?? "";
  const ticks = Array.from({ length: n + 1 }, (_, i) => i / n);
  const up = kit.V ? 1 : -1;
  const textY = kit.V ? y + 22 : y - 22 - size * 1.2 - 10;
  return (
    <>
      <svg width={w + 20} height={60} style={{ position: "absolute", left: x - 10, top: y - 30, overflow: "visible", pointerEvents: "none" }}>
        <g transform="translate(10 30)">
          {ticks.map((f, i) => {
            if (f > draw) return null;
            const past = f <= p;
            return <line key={i} x1={f * w} x2={f * w} y1={0} y2={up * -10} style={{ stroke: past ? kit.line : "rgba(245,240,228,.7)", strokeWidth: 1.5 }} />;
          })}
          {chs.map((c, i) => c.a <= draw && (
            <g key={i}>
              <line x1={c.a * w} x2={c.a * w} y1={0} y2={up * -24} style={{ stroke: i === cur ? kit.hi : kit.ink, strokeWidth: 2 }} />
              <text x={c.a * w + 7} y={kit.V ? -7 : 16} style={{ font: `500 ${kit.item(19)}px ${kit.num}`, fill: i === cur ? kit.hi : "rgba(245,240,228,.6)", letterSpacing: ".06em" }}>{prev2(i)}</text>
            </g>
          ))}
          <polygon points={`${p * w - 7},${kit.V ? -19 : 19} ${p * w + 7},${kit.V ? -19 : 19} ${p * w},${kit.V ? -7 : 7}`} transform={kit.V ? "" : ""} style={{ fill: kit.hi, opacity: draw }} />
        </g>
      </svg>
      <div style={{ position: "absolute", left: x, top: textY, display: "flex", alignItems: "baseline", gap: 14, whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(u * (1 - hide)), transform: `translateX(${f2((1 - u) * -14)}px)` }}>
        <span style={{ font: `${kit.numWeight} ${Math.round(size * 1.3)}px ${kit.num}`, color: kit.hi }}>{prev2(cur)}</span>
        <span style={{ font: `${kit.zhWeight} ${size}px ${kit.sans}`, letterSpacing: ".06em", color: kit.ink }}>{name}</span>
        {label && <span style={{ font: `500 ${Math.round(size * 0.66)}px ${kit.num}`, letterSpacing: ".2em", color: kit.line, textTransform: "uppercase" }}>{label}</span>}
      </div>
    </>
  );
}

/** 版式三 · 目录条:所有章名都写在线上,当前亮,其余暗但都在;金色下划线滑过去并填满。放不下就只留当前章的全名 */
function Rail({ kit, chs, cur, u, p, x, y, w, draw, hide }: Ctx) {
  const size0 = kit.item(kit.V ? 30 : 28);
  const total = chs.reduce((s, c) => s + finTextW(c.text, size0, 0.04), 0);
  const fits = total + (chs.length - 1) * 36 <= w;
  const size = fits ? size0 : Math.max(Math.round(size0 * 0.78), finFit(chs.map((c) => c.text).join(""), size0, w - (chs.length - 1) * 30, 0.04));
  const cellW = chs.map((c) => finTextW(c.text, size, 0.04) + 30);
  const sum = cellW.reduce((a, b) => a + b, 0);
  const scale = sum > w ? w / sum : 1;
  const lefts = cellW.reduce<number[]>((acc, _c, i) => { acc.push(i ? acc[i - 1] + cellW[i - 1] * scale : 0); return acc; }, []);
  const tx = mix(lefts[Math.max(0, cur - 1)] ?? 0, lefts[cur] ?? 0, u);
  const tw = mix(cellW[Math.max(0, cur - 1)] ?? 0, cellW[cur] ?? 0, u) * scale;
  const c = chs[cur];
  const fill = c ? cl((p - c.a) / Math.max(1e-4, c.b - c.a)) : 0;
  const top = y - size - 16;
  return (
    <>
      <div style={{ position: "absolute", left: x, top: y, width: w * draw, height: 2, background: "rgba(245,240,228,.5)" }} />
      <div style={{ position: "absolute", left: x + tx, top: y - 1, width: tw, height: 3, background: `${kit.line}55` }}>
        <div style={{ width: `${f2(fill * 100)}%`, height: "100%", background: kit.line, boxShadow: `0 0 10px ${kit.line}` }} />
      </div>
      <div style={{ position: "absolute", left: x, top, width: w, height: size * 1.25, opacity: f2(draw * (1 - hide)) }}>
        {chs.map((ch, i) => {
          const on = i === cur;
          return <div key={i} style={{ position: "absolute", left: lefts[i], width: cellW[i] * scale, overflow: "hidden", textOverflow: "clip", font: `${on ? kit.zhWeight : 400} ${size}px/1.25 ${kit.sans}`, letterSpacing: ".04em", color: kit.ink, opacity: f2(on ? mix(0.66, 1, u) : 0.66), whiteSpace: "nowrap", textShadow: FIN_SHADOW }}>{ch.text}</div>;
        })}
      </div>
    </>
  );
}

const LAYOUTS = ["thread", "ruler", "rail"] as const;

/** 底部极细章节线:从左划出来,走到哪章哪章亮;退场时线收回去 */
function FinProgress({ params, playToken }: EffectProps<FinProgressParams>) {
  const kit = useLinKit(params, playToken);
  const { t, D, V, W, H } = kit;
  const raw = finRows(params.items).map((r, i) => ({ text: r.parts[0] ?? "", at: Number(r.parts[1]) || (i === 0 ? 0 : i * 6) })).sort((a, b) => a.at - b.at).slice(0, 24);
  const total = Number.isFinite(D) ? Math.max(D, (raw[raw.length - 1]?.at ?? 0) + 1) : (raw[raw.length - 1]?.at ?? 0) + 6;
  const chs: Ch[] = raw.map((c, i) => ({ ...c, a: c.at / total, b: (raw[i + 1]?.at ?? total) / total }));
  const fixed = finCurrent(params.current, chs.length);
  let cur = 0;
  if (fixed >= 0) cur = fixed;
  else chs.forEach((c, i) => { if (t >= c.at) cur = i; });
  const u = fixed >= 0 || cur === 0 ? 1 : eCam(prog(t, chs[cur]?.at ?? 0, 0.55));
  const p = fixed >= 0 ? (chs[cur]?.b ?? 1) : cl(t / total);
  const out = kit.out(0.5);
  const draw = eCam(prog(t, 0.05, 0.8)) * (1 - out);
  const hide = eCam(cl(out * 2));
  const x = V ? 64 : 56;
  const w = W - x * 2;
  const y = V ? 1580 : H - 28;
  const ctx: Ctx = { kit, chs, cur, u: u * cl((t - 0.25) / 0.4), p, x, y, w, label: String(params.label ?? ""), draw, hide };
  const layout = kit.layout(LAYOUTS);
  return (
    <div className="hud fin-free" style={{ width: W, height: H, pointerEvents: "none", ...offsetVars(params) }}>
      <div className="fin-drag" data-drag-x="offsetX" data-drag-y="offsetY" data-fx-role="label" style={{ left: 0, top: y - 44, width: W, height: 88 }} />
      <div className="fin-scrim" style={{ left: 0, width: W, top: y - 130, height: V ? 260 : H - y + 130, opacity: f2(draw), transform: `translate(${-kit.ox}px,${-kit.oy}px)`, background: V ? "linear-gradient(transparent,rgba(5,6,9,.34) 45%,rgba(5,6,9,.34) 60%,transparent)" : "linear-gradient(transparent,rgba(5,6,9,.5))" }} />
      {layout === "thread" && <Thread {...ctx} />}
      {layout === "ruler" && <Ruler {...ctx} />}
      {layout === "rail" && <Rail {...ctx} />}
    </div>
  );
}

export const finProgressDef: EffectDef<FinProgressParams> = {
  id: "fin-progress",
  hideControls: ["material",  "panelShape",  "titleSize",  "seed",  "colorA",  "colorB"],
  addedAt: "2026-11-01",
  name: "FinProgress",
  description: "常驻章节进度 · 贴着画面底边的极细线:细线(按章断开,章名骑在线上)、标尺(一排刻度加指针)、目录条(所有章名都在线上)三种版式,当前章亮",
  tags: ["生长描画"],
  fn: "persistent",
  // 贴底的线不让,字幕躲它
  holdZone: (_p, ratio) => (ratio === "v" ? { x: 0, y: 1530, w: 1080, h: 110 } : { x: 0, y: 980, w: ratio === "4:3" ? 1440 : 1920, h: 100 }),
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { items: "第一章,0|第二章,5|第三章,10", label: "", current: "", ...FIN_STYLE_DEFAULTS, ...OFFSET_DEFAULTS },
  controls: [
    { key: "items", label: "章节(章节名,开始秒;行用 | 或换行隔开)", type: "textarea", rows: 4 },
    { key: "label", label: "英文小字(可空,目录条版不显示)", type: "text" },
    { key: "current", label: "固定第几章(从 1 数,留空按时间走)", type: "text" },
    ...finStyleControls([{ label: "细线", value: "thread" }, { label: "标尺", value: "ruler" }, { label: "目录条", value: "rail" }]),
    ...OFFSET_CONTROLS,
  ],
  Component: FinProgress,
};

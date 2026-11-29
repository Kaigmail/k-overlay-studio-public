import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eCam, eOut, f2, finFit, finFitBox, finFitLines, finPipAt, finStyleControls, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinCoverParams {
  line1: string;
  line2: string;
  label: string;
  note: string;
  camSrc?: string;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; line1: string; line2: string; label: string; note: string; out: number }

const LAYOUTS = ["macro", "tiles", "horizon"] as const;

/** 小字组:小英文、副标题、一句话。巨字之外的信息都走这里 */
function Info({ kit, label, line2, note, w, t0, out, style }: { kit: FinKit; label: string; line2: string; note: string; w: number; t0: number; out: number; style: CSSProperties }) {
  const { t } = kit;
  const k = (d: number) => eOut(prog(t, t0 + d, 0.6)) * (1 - out);
  const sub = finFitLines(line2, kit.item(kit.V ? 66 : 58), w, 0.08, 2);
  const nt = finFitLines(note, kit.item(kit.V ? 36 : 32), w, 0.06, 2);
  return (
    <div style={{ position: "absolute", width: w, ...style }}>
      {label && <div style={{ font: `500 ${finFit(label, kit.item(kit.V ? 30 : 26), w, 0.32)}px/1.5 ${kit.num}`, letterSpacing: ".32em", color: kit.line, textTransform: "uppercase", whiteSpace: "nowrap", opacity: f2(k(0)) }}>{label}</div>}
      {line2 && sub.lines.map((l, i) => <div key={i} style={{ font: `400 ${sub.px}px/1.36 ${kit.sans}`, letterSpacing: ".08em", color: kit.ink, whiteSpace: "nowrap", marginTop: i ? 0 : label ? 14 : 0, opacity: f2(k(0.12)), transform: `translateY(${f2((1 - k(0.12)) * 18)}px)` }}>{l}</div>)}
      {note && nt.lines.map((l, i) => <div key={i} style={{ font: `400 ${nt.px}px/1.6 ${kit.sans}`, letterSpacing: ".06em", color: "rgba(245,240,228,.62)", whiteSpace: "nowrap", marginTop: i ? 0 : 16, opacity: f2(k(0.24)) }}>{l}</div>)}
    </div>
  );
}

/** 巨字一层。fill 决定实心还是描边 */
const glyph = (kit: FinKit, px: number, spacing: number, lh: number, hollow = false): CSSProperties => ({
  font: `${Math.max(kit.zhWeight, 600)} ${px}px/${lh} ${kit.sans}`, letterSpacing: `${spacing}em`, whiteSpace: "nowrap",
  ...(hollow
    ? { color: "transparent", WebkitTextStroke: `1.5px ${kit.hi}` }
    : { background: `linear-gradient(180deg,${kit.ink} 58%,${kit.line})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }),
});

/** 版式一 · 特写拉远:从一个字的笔画贴脸开始,镜头退到全貌,巨字撑满上半屏;退场穿过字面 */
function Macro({ kit, line1, line2, label, note, out }: Ctx) {
  const { t, V, W } = kit;
  const mx = V ? 50 : 76;
  const box = finFitBox(line1, kit.title(V ? 300 : 340), W - mx * 2, V ? 640 : 420, 0.02, 1.12);
  const lh = box.px * 1.12;
  const top = V ? 590 : 170 + (420 - box.lines.length * lh) / 2;
  const blockH = box.lines.length * lh;
  const row = kit.r("row", 0, 0.999) * box.lines.length | 0;
  const col = Array.from(box.lines[row]).length;
  const fx = (kit.r("fx", 0.15, 0.85) * col + 0.5) * box.px * 1.02 + mx;
  const fy = top + (row + 0.5) * lh;
  const u = eCam(prog(t, 0.2, 1.9));
  const k = mix(V ? 3.6 : 4.6, 1, u) * (1 + 0.02 * cl(t / 12)) + out * 0.9;
  const tiltY = mix(kit.r("tilt", -16, 16), 0, u) + kit.sway("ty", 0.5);
  const ghost = 1 + (1 - u) * 0.1;
  const a = cl((t - 0.1) / 0.3) * (1 - cl((out - 0.25) / 0.6));
  const rule = eCam(prog(t, 1.5, 0.9)) * (1 - out);
  const ruleY = top + blockH + (V ? 44 : 30);
  return (
    <>
      <div style={{ position: "absolute", inset: 0, perspective: 1800, opacity: f2(a), filter: out > 0.02 ? `blur(${f2(out * 16)}px)` : undefined }}>
        <div style={{ position: "absolute", inset: 0, transformOrigin: `${f2(fx)}px ${f2(fy)}px`, transform: `rotateY(${f2(tiltY)}deg) scale(${k.toFixed(3)})` }}>
          <div data-audit="skip" aria-hidden style={{ position: "absolute", left: mx + 10, top: top + 8, opacity: 0.32, transformOrigin: `${f2(fx - mx)}px ${f2(fy - top)}px`, transform: `scale(${ghost.toFixed(3)})` }}>
            {box.lines.map((l, i) => <div key={i} style={glyph(kit, box.px, 0.02, 1.12, true)}>{l}</div>)}
          </div>
          <div style={{ position: "absolute", left: mx, top }}>
            {box.lines.map((l, i) => <div key={i} style={glyph(kit, box.px, 0.02, 1.12)}>{l}</div>)}
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", left: mx, top: ruleY, width: (W - mx * 2) * rule, height: 2, background: kit.line, boxShadow: `0 0 12px ${kit.line}66` }} />
      <Info kit={kit} label={label} line2={line2} note={note} w={V ? W - mx * 2 : 1380} t0={1.65} out={out} style={{ left: mx, top: ruleY + 24 }} />
    </>
  );
}

/** 排田字格:格数按能放下的最大字号挑 */
function gridOf(n: number, bw: number, bh: number) {
  let best = { cols: 1, rows: n, s: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const s = Math.min(bw / cols, bh / rows);
    if (s > best.s) best = { cols, rows, s };
  }
  return best;
}

/** 版式二 · 田字格海报:每个字占一格,镜头贴着首格滑向全貌,字按顺序从格底升起,有一格是主色实心 */
function Tiles({ kit, line1, line2, label, note, out }: Ctx) {
  const { t, V, W } = kit;
  const all = Array.from(line1.replace(/\s/g, ""));
  const chars = all.length > 36 ? [...all.slice(0, 35), "…"] : all;
  const n = Math.max(1, chars.length);
  const bx = V ? 60 : 80, by = V ? 570 : 90, bw = V ? W - 120 : 1300, bh = V ? 980 : 900;
  const g = gridOf(n, bw, bh);
  const s = Math.min(g.s, V ? 480 : 440);
  const gw = g.cols * s, gh = g.rows * s;
  const u = eCam(prog(t, 0.2, 1.8));
    const cx = bx + s / 2, cy = by + s / 2;
  const focusX = mix(cx, bx + gw / 2, u), focusY = mix(cy, by + gh / 2, u);
  const k = mix(Math.max(1.4, 1000 / s), 1, u);
  const dx = bx + gw / 2 - focusX * k;
  const dy = by + gh / 2 - focusY * k;
  const accent = Math.floor(kit.r("accent", 0, 0.999) * n);
  const lit = (i: number) => eOut(prog(t, 0.3 + (i * 0.75) / Math.max(1, n - 1) * Math.min(1, n / 6), 0.6));
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, transformOrigin: "0 0", transform: `translate(${f2(dx)}px,${f2(dy)}px) scale(${k.toFixed(3)})` }}>
        {chars.map((c, i) => {
          const col = i % g.cols, row = Math.floor(i / g.cols);
          const lift = lit(i);
          const gone = eCam(cl((out - (i / n) * 0.45) / 0.55));
          const on = i === accent;
          return (
            <div key={i} style={{ position: "absolute", left: bx + col * s, top: by + row * s, width: s, height: s, boxSizing: "border-box", overflow: "hidden", opacity: f2(cl(t / 0.3) * (1 - gone)), borderRight: `1px solid ${kit.line}55`, borderBottom: `1px solid ${kit.line}55`, ...(col === 0 ? { borderLeft: `1px solid ${kit.line}55` } : {}), ...(row === 0 ? { borderTop: `1px solid ${kit.line}55` } : {}), background: on ? `linear-gradient(140deg,${kit.a},${kit.b})` : "rgba(8,9,13,.55)" }}>
              <svg width={s} height={s} style={{ position: "absolute", left: 0, top: 0, opacity: 0.16 }}>
                <line x1={s / 2} y1={0} x2={s / 2} y2={s} stroke={kit.line} strokeDasharray="5 9" />
                <line x1={0} y1={s / 2} x2={s} y2={s / 2} stroke={kit.line} strokeDasharray="5 9" />
              </svg>
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", font: `${Math.max(kit.zhWeight, 600)} ${f2(s * 0.74)}px/1 ${kit.sans}`, color: kit.ink, transform: `translateY(${f2((1 - lift) * s + gone * -s * 0.2)}px)` }}>{c}</div>
            </div>
          );
        })}
        {Array.from({ length: g.cols * g.rows - n }, (_, i) => {
          const col = (n + i) % g.cols, row = g.rows - 1;
          return <div key={i} style={{ position: "absolute", left: bx + col * s, top: by + row * s, width: s, height: s, boxSizing: "border-box", borderRight: `1px solid ${kit.line}55`, borderBottom: `1px solid ${kit.line}55`, opacity: f2(cl((t - 0.8) / 0.5) * (1 - out)), background: `repeating-linear-gradient(135deg,${kit.line}26 0 1px,transparent 1px 13px)` }} />;
        })}
      </div>
      <Info kit={kit} label={label} line2={line2} note={note} w={V ? 620 : Math.max(340, 1710 - gw)} t0={1.7} out={out} style={V ? { left: 60, top: 200 } : { left: bx + gw + 50, top: by }} />
    </>
  );
}

/** 版式三 · 地平线:字从金色地平线后面升起,下面是倒影和往远处退的地面;退场沉回去 */
function Horizon({ kit, line1, line2, label, note, out }: Ctx) {
  const { t, V, W, H } = kit;
  const mx = V ? 50 : 76;
  const hy = V ? 1190 : 616;
  const room = V ? 590 : 500;
  const box = finFitBox(line1, kit.title(V ? 280 : 300), W - mx * 2, room, 0.03, 1.14);
  const blockH = box.lines.length * box.px * 1.14;
  const rise = eCam(prog(t, 0.45, 1.25)) * (1 - eCam(cl(out / 0.8)));
  const dolly = mix(1.42, 1, eCam(prog(t, 0.05, 2))) + 0.015 * cl(t / 12);
  const lineU = eCam(prog(t, 0.2, 0.9)) * (1 - cl((out - 0.7) / 0.3));
  const gridShift = 90 * (1 - Math.pow(1 - cl(t / 3.2), 3)) + t * 2;
  const glow = rise * (0.72 + 0.1 * Math.sin(t * 0.8));
  const textRow = (mirror: boolean) => (
    <div style={{ position: "absolute", left: mx, width: W - mx, ...(mirror ? { top: 0 } : { bottom: 0 }), transform: `${mirror ? "scaleY(-1) " : ""}translateY(${f2((1 - rise) * (blockH + 30))}px)`, transformOrigin: mirror ? `0 ${f2(blockH / 2)}px` : undefined }}>
      {box.lines.map((l, i) => <div key={i} style={glyph(kit, box.px, 0.03, 1.14)}>{l}</div>)}
    </div>
  );
  return (
    <>
      <div style={{ position: "absolute", inset: 0, transformOrigin: `${W / 2}px ${hy}px`, transform: `scale(${dolly.toFixed(3)})` }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: hy - 620, height: 620, opacity: f2(glow), background: `radial-gradient(ellipse 62% 100% at ${f2(kit.r("sun", 28, 72))}% 100%,${kit.hi}55,${kit.a}55 42%,transparent 74%)` }} />
        <div style={{ position: "absolute", left: -W, right: -W, top: hy, height: H, perspective: 700, perspectiveOrigin: "50% 0", overflow: "hidden", opacity: f2(lineU) }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 1500, transformOrigin: "50% 0", transform: "rotateX(76deg)", backgroundImage: `linear-gradient(${kit.line}66 2px,transparent 2px),linear-gradient(90deg,${kit.line}55 2px,transparent 1.5px)`, backgroundSize: "120px 120px", backgroundPosition: `50% ${f2(gridShift)}px`, maskImage: "linear-gradient(to bottom,transparent,#000 12%,#000 60%,transparent)", WebkitMaskImage: "linear-gradient(to bottom,transparent,#000 12%,#000 60%,transparent)" }} />
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: hy - room - 40, height: room + 40, overflow: "hidden" }}>{textRow(false)}</div>
        <div data-audit="skip" aria-hidden style={{ position: "absolute", left: 0, right: 0, top: hy + 4, height: blockH, overflow: "hidden", opacity: 0.3, filter: "blur(3px)", maskImage: "linear-gradient(to bottom,#000,transparent 110px)", WebkitMaskImage: "linear-gradient(to bottom,#000,transparent 110px)" }}>{textRow(true)}</div>
        <div style={{ position: "absolute", left: W / 2 - (W / 2) * lineU, top: hy - 1, width: W * lineU, height: 2.5, background: `linear-gradient(90deg,transparent,${kit.line} 12%,${kit.line} 88%,transparent)`, boxShadow: `0 0 18px ${kit.line}aa` }} />
      </div>
      <Info kit={kit} label={label} line2={line2} note={note} w={V ? W - mx * 2 : 1320} t0={1.55} out={out} style={{ left: mx, top: hy + (V ? 140 : 124) }} />
    </>
  );
}

function FinCover({ params, playToken }: EffectProps<FinCoverParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const out = kit.out(1.05);
  const ctx: Ctx = { kit, line1: String(params.line1 || ""), line2: String(params.line2 || ""), label: String(params.label || ""), note: String(params.note || ""), out };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(1)}>
        {layout === "macro" && <Macro {...ctx} />}
        {layout === "tiles" && <Tiles {...ctx} />}
        {layout === "horizon" && <Horizon {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finCoverDef: EffectDef<FinCoverParams> = {
  id: "fin-cover",
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinCover",
  description: "全屏巨字开场 · 特写拉远、田字格海报、地平线三种版式,巨字压满画面,镜头退出全貌;人缩成小头像",
  tags: ["推近定格", "取景重构"],
  fn: "opening-title",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  pipAt: finPipAt("right"),
  defaults: { line1: "看懂现金流", line2: "", label: "", note: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { line2: "一家公司真正赚了多少钱", label: "Episode" },
  controls: [
    { key: "line1", label: "主标题", type: "text" },
    { key: "line2", label: "副标题(可空)", type: "text" },
    { key: "label", label: "英文小字(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "特写拉远", value: "macro" }, { label: "田字格海报", value: "tiles" }, { label: "地平线", value: "horizon" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinCover,
};

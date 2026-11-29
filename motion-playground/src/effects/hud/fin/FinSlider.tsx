import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eCam, eOut, f2, finFit, finFitLines, finPipAt, finStyleControls, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinSliderParams {
  nameA: string;
  nameB: string;
  title: string;
  pointsA: string;
  pointsB: string;
  valueA: string;
  valueB: string;
  verdict: string;
  camSrc?: string;
  [key: string]: unknown;
}

interface Side { name: string; value: string; points: string[] }
interface Ctx { kit: FinKit; A: Side; B: Side; title: string; verdict: string; out: number }

const LAYOUTS = ["wipe", "slash", "toggle"] as const;
const pts = (s: unknown) => String(s ?? "").split(/\n|[|｜]/).map((x) => x.trim()).filter(Boolean);

/** 中线走法:停在 A → 扫到 B → 回到中间停住。按卡长缩放 */
function sweep(t: number, D: number) {
  const L = Number.isFinite(D) ? D : 8;
  const a1 = Math.min(1.2, L * 0.15), a2 = a1 + Math.min(1.1, L * 0.14);
  const a3 = a2 + Math.min(0.35, L * 0.05), a4 = a3 + Math.min(0.8, L * 0.1);
  return { toB: eCam(prog(t, a1, a2 - a1)), settle: eCam(prog(t, a3, a4 - a3)), settled: a4 };
}

/** 一面的内容:名字、大值、要点。ink 决定深底还是亮底 */
function Face({ kit, s, w, h, ink, accent, align = "left" }: { kit: FinKit; s: Side; w: number; h: number; ink: string; accent: string; align?: "left" | "right" }) {
  const namePx = finFit(s.name, kit.title(kit.V ? 84 : 96), w, 0.1);
  const valPx = s.value ? finFit(s.value, kit.title(kit.V ? 140 : 170), w, 0.01) : 0;
  const used = namePx * 1.3 + (s.value ? valPx * 1.14 : 0) + 20;
  const room = Math.max(0, h - used);
  const n = s.points.length;
  const raw = n ? Math.min(kit.item(kit.V ? 50 : 56), (room / n) * 0.66) : 0;
  const fits = s.points.map((p) => finFit(p, raw, w - 30, 0.04));
  return (
    <div style={{ width: w, textAlign: align, whiteSpace: "nowrap" }}>
      <div style={{ font: `${Math.max(kit.zhWeight, 600)} ${namePx}px/1.3 ${kit.sans}`, letterSpacing: ".1em", color: ink }}>{s.name}</div>
      {s.value && <div style={{ font: `${Math.max(kit.numWeight, 500)} ${valPx}px/1.14 ${kit.num}`, color: accent }}>{s.value}</div>}
      <div style={{ marginTop: 20 }}>
        {s.points.map((p, i) => <div key={i} style={{ font: `400 ${f2(fits[i])}px/${f2(Math.min(room / Math.max(1, n), fits[i] * 1.6))}px ${kit.sans}`, letterSpacing: ".04em", color: ink, opacity: 0.86 }}>{p}</div>)}
      </div>
    </div>
  );
}

function Top({ kit, title, a, x, y, w }: { kit: FinKit; title: string; a: number; x: number; y: number; w: number }) {
  if (!title) return null;
  const f = finFitLines(title, kit.title(kit.V ? 62 : 62), w, 0.14, kit.V ? 2 : 1);
  return <div style={{ position: "absolute", left: x, top: y, width: w, opacity: f2(a) }}>{f.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${f.px}px/1.26 ${kit.sans}`, letterSpacing: ".14em", color: kit.ink, whiteSpace: "nowrap" }}>{l}</div>)}</div>;
}
function Verdict({ kit, text, a, x, y, w, ink = kit.hi }: { kit: FinKit; text: string; a: number; x: number; y: number; w: number; ink?: string }) {
  if (!text) return null;
  const f = finFitLines(text, kit.item(kit.V ? 58 : 58), w, 0.08, kit.V ? 2 : 1);
  return <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: "center", opacity: f2(a) }}>{f.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${f.px}px/1.3 ${kit.sans}`, letterSpacing: ".08em", color: ink, whiteSpace: "nowrap" }}>{l}</div>)}</div>;
}

/** 版式一 · 划开:同一块倾斜面板,暗面和亮面叠在一起,金线滑过就换一面,最后停在中间两面各占一半。退场时金线把面板整块带走 */
function Wipe({ kit, A, B, title, verdict, out }: Ctx) {
  const { t, V, W, D } = kit;
  const x0 = V ? 44 : 90, w = V ? W - 88 : 1420;
  const y0 = V ? 510 : title ? 140 : 90;
  const h = V ? (verdict ? 900 : 1010) : (verdict ? 780 : 890) - (title ? 30 : 0);
  const { toB, settle, settled } = sweep(t, D);
  const leave = eCam(cl(out / 0.9));
  const r = mix(mix(1, 0, toB), 0.5, settle);
  const lineX = leave > 0 ? mix(r, 1.03, leave) : r;
  const k = leave; // 退场:线往右走,左边的面被带走
  const half = w / 2 - 60;
  const contentH = h - 100;
  const A0 = (w - half) / 2, A1 = 40;
  const B0 = (w - half) / 2, B1 = w / 2 + 20;
  const ax = mix(A0, A1, settle), bx = mix(B0, B1, settle);
  const enter = eCam(prog(t, 0, 0.7));
  return (
    <>
      <Top kit={kit} title={title} a={eOut(prog(t, 0.15, 0.6)) * (1 - cl(out / 0.4))} x={V ? 44 : x0} y={V ? 270 : 60} w={V ? 680 : w} />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: kit.H, perspective: 2200, perspectiveOrigin: `${x0 + w / 2}px ${y0 + h / 2}px` }}>
        <div style={{ position: "absolute", left: x0, top: y0, width: w, height: h, transform: `rotateY(${f2((1 - enter) * 22 + (V ? -3 : -6) + kit.sway("ry", 0.8))}deg) rotateX(${f2(V ? 3 : 4)}deg)`, boxShadow: "0 50px 110px rgba(0,0,0,.65)", clipPath: `inset(-60px -60px -60px ${f2(k * lineX * 100)}%)` }}>
          <div style={{ position: "absolute", inset: 0, background: `linear-gradient(150deg,${kit.a},#0d0e13 78%)`, border: "1px solid rgba(245,240,228,.2)", boxSizing: "border-box", clipPath: `inset(0 ${f2((1 - lineX) * 100)}% 0 0)` }}>
            <div style={{ position: "absolute", left: ax, top: 50 }}><Face kit={kit} s={A} w={half} h={contentH} ink={kit.ink} accent={kit.hi} /></div>
          </div>
          <div style={{ position: "absolute", inset: 0, background: kit.line, clipPath: `inset(0 0 0 ${f2(lineX * 100)}%)` }}>
            <div style={{ position: "absolute", left: bx, top: 50 }}><Face kit={kit} s={B} w={half} h={contentH} ink="#0b0c11" accent="#0b0c11" /></div>
          </div>
          <div style={{ position: "absolute", left: `${f2(lineX * 100)}%`, top: -46, bottom: -46, width: 4, marginLeft: -2, background: kit.ink, boxShadow: `0 0 26px ${kit.ink}` }}>
            <div style={{ position: "absolute", left: -22, top: "50%", marginTop: -22, width: 48, height: 44, borderRadius: 22, background: kit.ink, boxShadow: "0 8px 24px rgba(0,0,0,.6)" }}>
              <svg width={48} height={44}><path d="M18 14 L10 22 L18 30 M30 14 L38 22 L30 30" fill="none" stroke="#0b0c11" strokeWidth={3} /></svg>
            </div>
          </div>
        </div>
      </div>
      <Verdict kit={kit} text={verdict} a={eOut(prog(t, settled + 0.1, 0.6)) * (1 - cl(out / 0.4))} x={x0} y={y0 + h + (V ? 40 : 34)} w={w} />
    </>
  );
}

/** 版式二 · 斜切整屏:没有面板,一条斜线把整个屏幕切成两种颜色,来回一次停住。退场时斜线继续扫出画面,把亮面全部收走 */
function Slash({ kit, A, B, title, verdict, out }: Ctx) {
  const { t, V, W, H, D } = kit;
  const { toB, settle, settled } = sweep(t, D);
  const leave = eCam(cl(out / 0.9));
  // 斜线位置 r:0 = 全是 B,1 = 全是 A。退场再走到全是 A 那头
  const r0 = mix(mix(1, 0, toB), 0.5, settle);
  const r = mix(r0, 1.12, leave);
  const slant = V ? 280 : 300;
  const span = V ? H : W;
  const main = r * (span + slant * 2) - slant;
  const clipB = V
    ? `polygon(0 ${f2(main + slant)}px,100% ${f2(main - slant)}px,100% 100%,0 100%)`
    : `polygon(${f2(main + slant)}px 0,100% 0,100% 100%,${f2(main - slant)}px 100%)`;
  const line = V
    ? { x1: 0, y1: main + slant, x2: W, y2: main - slant }
    : { x1: main + slant, y1: 0, x2: main - slant, y2: H };
  const cw = V ? 740 : 640;
  const ah = V ? 490 : 720, bh = V ? 480 : 590;
  const textA = 1 - cl(leave / 0.5);
  const verdictA = eOut(prog(t, settled + 0.1, 0.6)) * (1 - cl(out / 0.4));
  const pa = V ? { left: 66, top: 480 } : { left: 90, top: title ? 210 : 130 };
  const pb = V ? { left: W - cw - 66, top: 985 } : { left: 1215, top: 110 } /* 斜边在这一块最左到 1210,长数字不被切 */;
  const hasV = !!verdict;
  return (
    <>
      <div style={{ position: "absolute", left: pa.left, top: pa.top, opacity: f2(textA * (1 - toB * (1 - settle))) }}><Face kit={kit} s={A} w={cw} h={ah} ink={kit.ink} accent={kit.hi} /></div>
      <Top kit={kit} title={title} a={eOut(prog(t, 0.15, 0.6)) * (1 - cl(out / 0.4))} x={V ? 66 : 90} y={V ? 270 : 60} w={V ? 680 : 700} />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, clipPath: clipB, background: kit.line }}>
        <div style={{ position: "absolute", left: pb.left, top: pb.top, opacity: f2(textA) }}><Face kit={kit} s={B} w={cw} h={bh} ink="#0b0c11" accent="#0b0c11" align="right" /></div>
        {hasV && <Verdict kit={kit} text={verdict} a={verdictA} x={V ? 66 : 880} y={V ? 1490 : 700} w={V ? 948 : 640} ink="#0b0c11" />}
      </div>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
        <line {...line} stroke={kit.ink} strokeWidth={5} style={{ filter: `drop-shadow(0 0 14px ${kit.ink})` }} />
      </svg>
    </>
  );
}

/** 版式三 · 逐行拨动:每一行一个小开关,旋钮从 A 拨到 B,拨过去 A 暗 B 亮;总开关在头上。退场时一行行轨道收回中点 */
function Toggle({ kit, A, B, title, verdict, out }: Ctx) {
  const { t, V, W, D } = kit;
  const x0 = V ? 50 : 100, w = V ? W - 100 : 1400;
  const rows: [string, string][] = Array.from({ length: Math.max(A.points.length, B.points.length, 0) }, (_, i) => [A.points[i] ?? "", B.points[i] ?? ""]);
  if (A.value || B.value) rows.unshift([A.value, B.value]);
  const n = Math.max(1, rows.length);
  const L = Number.isFinite(D) ? D : 8;
  const headY = V ? 560 : (title ? 150 : 70);
  const namePx = Math.min(finFit(A.name, kit.title(V ? 72 : 96), w * 0.38, 0.08), finFit(B.name, kit.title(V ? 72 : 96), w * 0.38, 0.08));
  const trackH = V ? 22 : 24;
  const headH = namePx * 1.5 + 44;
  const bottom = V ? 1540 : 1020;
  const vH = verdict ? (V ? 110 : 90) : 0;
  const top = headY + headH;
  const rowH = Math.min(V ? 180 : 170, (bottom - top - vH) / n);
  const when = (i: number) => Math.min(1.2 + i * 0.5, 0.15 * L + (i * (0.42 * L)) / n);
  const last = when(n - 1) + 0.6;
  const master = eCam(prog(t, 0.6, 0.5)) * 0.5 + eCam(prog(t, last, 0.5)) * 0.5;
  const leave = (i: number) => eCam(cl((out - (i / n) * 0.4) / 0.6));
  const mid = x0 + w / 2;
  const trackW = V ? 110 : 170;
  const cellW = (w - trackW) / 2 - 30;
  return (
    <>
      <Top kit={kit} title={title} a={eOut(prog(t, 0.15, 0.6)) * (1 - cl(out / 0.4))} x={x0} y={V ? 270 : 56} w={V ? 680 : w} />
      <div style={{ position: "absolute", left: x0, top: headY, width: w, height: namePx * 1.5, opacity: f2(eOut(prog(t, 0.1, 0.5)) * (1 - cl(out / 0.5))) }}>
        <div style={{ position: "absolute", right: w / 2 + trackW / 2 + 30, top: 0, whiteSpace: "nowrap", font: `${Math.max(kit.zhWeight, 600)} ${namePx}px/1.5 ${kit.sans}`, letterSpacing: ".08em", color: kit.ink, opacity: f2(1 - 0.55 * master) }}>{A.name}</div>
        <div style={{ position: "absolute", left: w / 2 + trackW / 2 + 30, top: 0, whiteSpace: "nowrap", font: `${Math.max(kit.zhWeight, 600)} ${namePx}px/1.5 ${kit.sans}`, letterSpacing: ".08em", color: kit.hi, opacity: f2(0.45 + 0.55 * master) }}>{B.name}</div>
        <div style={{ position: "absolute", left: w / 2 - trackW / 2, top: namePx * 0.75 - 26, width: trackW, height: 52, borderRadius: 26, background: `linear-gradient(90deg,#1c1d24,${kit.a})`, boxShadow: `inset 0 0 0 1.5px ${kit.line}` }}>
          <div style={{ position: "absolute", left: 6 + (trackW - 52) * master, top: 6, width: 40, height: 40, borderRadius: "50%", background: kit.line, boxShadow: `0 0 22px ${kit.line}` }} />
        </div>
      </div>
      {rows.map(([a, b], i) => {
        const y = top + i * rowH;
        const flip = eCam(prog(t, when(i), 0.5));
        const inA = eOut(prog(t, 0.3 + i * 0.09, 0.5));
        const lv = leave(i);
        const isVal = (A.value || B.value) && i === 0;
        const base = Math.min(kit.item(isVal ? (V ? 96 : 140) : V ? 46 : 58), rowH * 0.62);
        const sa = finFit(a, base, cellW, 0.03), sb = finFit(b, base, cellW, 0.03);
        const tw = trackW * (1 - lv);
        return (
          <div key={i} style={{ position: "absolute", left: x0, top: y, width: w, height: rowH, opacity: f2(inA), whiteSpace: "nowrap" }}>
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 1, background: "rgba(245,240,228,.14)", transform: `scaleX(${f2(1 - lv)})` }} />
            <div style={{ position: "absolute", right: w / 2 + trackW / 2 + 30, top: 0, height: rowH, display: "flex", alignItems: "center", font: `${isVal ? kit.numWeight : 400} ${f2(sa)}px ${isVal ? kit.num : kit.sans}`, color: kit.ink, opacity: f2((1 - 0.6 * flip) * (1 - lv)), transform: `translateX(${f2(lv * (trackW / 2))}px)` }}>{a}</div>
            <div style={{ position: "absolute", left: w / 2 + trackW / 2 + 30, top: 0, height: rowH, display: "flex", alignItems: "center", font: `${isVal ? Math.max(kit.numWeight, 500) : 500} ${f2(sb)}px ${isVal ? kit.num : kit.sans}`, color: flip > 0.5 ? kit.hi : kit.ink, opacity: f2((0.3 + 0.7 * flip) * (1 - lv)), transform: `translateX(${f2(-lv * (trackW / 2))}px)` }}>{b}</div>
            <div style={{ position: "absolute", left: w / 2 - tw / 2, top: rowH / 2 - trackH / 2, width: tw, height: trackH, borderRadius: trackH, background: `linear-gradient(90deg,${kit.line} ${f2(flip * 100)}%,rgba(245,240,228,.18) ${f2(flip * 100)}%)` }}>
              {lv < 0.9 && <div style={{ position: "absolute", left: mix(-6, tw - trackH - 6, flip), top: -6, width: trackH + 12, height: trackH + 12, borderRadius: "50%", background: kit.ink, boxShadow: `0 0 ${f2(8 + Math.sin(flip * Math.PI) * 30)}px ${kit.line}` }} />}
            </div>
          </div>
        );
      })}
      {rows.length === 0 && <div style={{ position: "absolute", left: mid - 1, top, width: 2, height: bottom - top - vH, background: `linear-gradient(${kit.line},transparent)`, opacity: f2(cl(t / 0.5) * (1 - cl(out / 0.5))) }} />}
      <Verdict kit={kit} text={verdict} a={eOut(prog(t, last + 0.15, 0.6)) * (1 - cl(out / 0.4))} x={x0} y={top + n * rowH + 14} w={w} />
    </>
  );
}

function FinSlider({ params, playToken }: EffectProps<FinSliderParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const side = (k: "A" | "B"): Side => ({ name: String(params[`name${k}`] ?? ""), value: String(params[`value${k}`] || ""), points: pts(params[`points${k}`]) });
  const ctx: Ctx = { kit, A: side("A"), B: side("B"), title: String(params.title || ""), verdict: String(params.verdict || ""), out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(1)}>
        {layout === "wipe" && <Wipe {...ctx} />}
        {layout === "slash" && <Slash {...ctx} />}
        {layout === "toggle" && <Toggle {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finSliderDef: EffectDef<FinSliderParams> = {
  id: "fin-slider",
  hideControls: ["panelShape",  "colorB"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinSlider",
  description: "中线滑过切换两种状态 · 划开、斜切整屏、逐行拨动三种版式;人缩成小头像",
  tags: ["扫过点亮", "对撞并置"],
  fn: "versus",
  selfPosition: true,
  selfExit: true,
  vTier: "still",

  pipAt: finPipAt("right"),
  defaults: { nameA: "自己干", nameB: "找外包", title: "", pointsA: "", pointsB: "", valueA: "", valueB: "", verdict: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { title: "到底怎么选", pointsA: "成本高|可控|能积累", pointsB: "省事|质量看运气|花了没积累", valueA: "36万", valueB: "12万", verdict: "核心环节自己干" },
  controls: [
    { key: "nameA", label: "左边名字", type: "text" },
    { key: "nameB", label: "右边名字", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "pointsA", label: "左边要点,用 | 隔开(可空)", type: "textarea", rows: 3 },
    { key: "pointsB", label: "右边要点,用 | 隔开(可空)", type: "textarea", rows: 3 },
    { key: "valueA", label: "左边数值(可空)", type: "text" },
    { key: "valueB", label: "右边数值(可空)", type: "text" },
    { key: "verdict", label: "结论(可空)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "划开", value: "wipe" }, { label: "斜切整屏", value: "slash" }, { label: "逐行拨动", value: "toggle" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinSlider,
};

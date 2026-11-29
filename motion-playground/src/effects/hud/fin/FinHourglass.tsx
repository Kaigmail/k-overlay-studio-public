import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_SHADOW, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eBack, eCam, eOut, f2, finFit, finFitLines, finPipAt, finRows, finStyleControls, finWhen, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinHourglassParams {
  items: string;
  title: string;
  note: string;
  camSrc?: string;
  [key: string]: unknown;
}

interface Point { name: string; desc: string }
interface Node extends Point { i: number; x: number; y: number; up: boolean; w: number }
interface Ctx { kit: FinKit; nodes: Node[]; title: string; note: string; when: number[]; cx: number; cy: number; lastAt: number; out: number }

const LAYOUTS = ["waist", "comb", "arcs"] as const;

/** 上下分两组,先上后下;列表再长也都排上 */
function place(points: Point[], at: (i: number, row: number, count: number, up: boolean) => { x: number; y: number; w: number }): Node[] {
  const top = Math.ceil(points.length / 2);
  return points.map((p, i) => {
    const up = i < top;
    const row = up ? i : i - top;
    const count = up ? top : points.length - top;
    return { ...p, i, up, ...at(i, row, count, up) };
  });
}

function Label({ kit, n, a, big, gapY, align = "center" }: { kit: FinKit; n: Node; a: number; big: number; gapY: number; align?: "center" | "left" | "right" }) {
  const px = finFit(n.name, big, n.w, 0.05);
  const dp = n.desc ? finFit(n.desc, Math.min(kit.item(kit.V ? 40 : 42), big * 0.62), n.w, 0.03) : 0;
  return (
    <div style={{ position: "absolute", left: align === "center" ? n.x - n.w / 2 : align === "right" ? n.x - n.w : n.x, width: n.w, top: n.up ? undefined : n.y + gapY, bottom: n.up ? kit.H - n.y + gapY : undefined, textAlign: align, whiteSpace: "nowrap", opacity: f2(a), transform: `translateY(${f2((1 - a) * (n.up ? 16 : -16))}px)`, textShadow: FIN_SHADOW }}>
      <div style={{ font: `${Math.max(kit.zhWeight, 600)} ${f2(px)}px/1.26 ${kit.sans}`, letterSpacing: ".05em", color: kit.ink }}>{n.name}</div>
      {n.desc && <div style={{ font: `400 ${f2(dp)}px/1.42 ${kit.sans}`, letterSpacing: ".03em", color: "rgba(245,240,228,.76)" }}>{n.desc}</div>}
    </div>
  );
}

function Dot({ kit, n, on, d, scale = 1, a = 1 }: { kit: FinKit; n: Node; on: number; d: number; scale?: number; a?: number }) {
  const lit = cl(on);
  return (
    <div style={{ position: "absolute", left: n.x - d / 2, top: n.y - d / 2, width: d, height: d, borderRadius: "50%", boxSizing: "border-box", border: `2px solid ${lit > 0 ? kit.line : "rgba(245,240,228,.36)"}`, background: lit > 0 ? `radial-gradient(circle at 40% 34%,#fff,${kit.hi} 44%,${kit.a})` : "rgba(12,13,18,.8)", boxShadow: lit > 0 ? `0 0 ${f2(26 * lit)}px ${kit.hi}aa` : "none", opacity: f2(a), transform: `scale(${f2((lit > 0 ? 0.7 + 0.3 * on : 1) * scale)})` }} />
  );
}

/** 中枢:title 写在里面,一圈进度跟着要点一点点走满 */
function Hub({ kit, title, cx, cy, r, done, scale = 1, a = 1 }: { kit: FinKit; title: string; cx: number; cy: number; r: number; done: number; scale?: number; a?: number }) {
  const f = title ? finFitLines(title, kit.title(kit.V ? 64 : 62), r * 1.58, 0.06, 2) : null;
  const C = 2 * Math.PI * (r + 12);
  return (
    <div style={{ position: "absolute", left: cx - r, top: cy - r, width: r * 2, height: r * 2, opacity: f2(a), transform: `scale(${f2(scale)})` }}>
      <svg width={r * 2} height={r * 2} style={{ position: "absolute", overflow: "visible", transform: "rotate(-90deg)" }}>
        <circle cx={r} cy={r} r={r + 12} fill="none" stroke="rgba(245,240,228,.2)" strokeWidth={2} />
        <circle cx={r} cy={r} r={r + 12} fill="none" stroke={kit.line} strokeWidth={4} strokeDasharray={`${f2(C * done)} ${f2(C)}`} style={{ filter: `drop-shadow(0 0 8px ${kit.line})` }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: `radial-gradient(circle at 40% 30%,${kit.a},${kit.b} 68%,#0b0c11)`, boxShadow: `inset 0 2px 0 rgba(255,255,255,.2),0 0 ${f2(30 + 40 * done)}px ${kit.a}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        {f && f.lines.map((l, i) => <div key={i} style={{ font: `${Math.max(kit.zhWeight, 700)} ${f.px}px/1.2 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink, whiteSpace: "nowrap" }}>{l}</div>)}
      </div>
    </div>
  );
}

const NoteLine = ({ kit, note, a, x, y, w, align = "left" }: { kit: FinKit; note: string; a: number; x: number; y: number; w: number; align?: "left" | "center" }) => note ? (
  <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align, whiteSpace: "nowrap", opacity: f2(a), font: `400 ${f2(finFit(note, kit.item(kit.V ? 40 : 38), w, 0.08))}px/1.4 ${kit.sans}`, letterSpacing: ".08em", color: "rgba(245,240,228,.8)", textShadow: FIN_SHADOW }}>{note}</div>
) : null;

/** 版式一 · 沙漏:上下两组圆点,细线全收进中间的腰,光点沿线往中枢淌。一开始空圈就在,念一条亮一个;退场所有点沿线被吸进腰里,中枢收成一个光点 */
function Waist({ kit, nodes, title, note, when, cx, cy, out }: Ctx) {
  const { t, V, W, H } = kit;
  const suck = eCam(cl(out / 0.9));
  const r = title ? (V ? 150 : 124) : V ? 72 : 60;
  const d = V ? 90 : 92;
  const done = nodes.reduce((s, n) => s + eCam(prog(t, when[n.i], 0.5)), 0) / nodes.length;
  const curve = (n: Node) => `M ${n.x} ${n.y} C ${n.x} ${mix(n.y, cy, 0.62)} ${mix(cx, n.x, 0.12)} ${mix(cy, n.y, 0.22)} ${cx} ${cy}`;
  const hubK = 1 - cl((suck - 0.7) / 0.3);
  return (
    <>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, opacity: f2(cl(t / 0.5)) }}>
        {nodes.map((n) => {
          const on = prog(t, when[n.i], 0.4);
          return (
            <g key={n.i}>
              <path d={curve(n)} fill="none" stroke={on > 0 ? kit.line : "rgba(245,240,228,.22)"} strokeWidth={on > 0 ? 2 : 1.4} opacity={f2(1 - suck)} />
              {on > 0 && suck < 1 && <path d={curve(n)} pathLength={100} fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" strokeDasharray="1.2 11" strokeDashoffset={f2(-t * 16 - n.i * 3)} opacity={f2(0.9 * (1 - suck))} style={{ filter: `drop-shadow(0 0 5px ${kit.hi})` }} />}
            </g>
          );
        })}
      </svg>
      {nodes.map((n) => {
        const on = eBack(prog(t, when[n.i], 0.45));
        const u = eCam(cl((suck - (n.i / nodes.length) * 0.35) / 0.65));
        const moved: Node = { ...n, x: mix(n.x, cx, u * u), y: mix(n.y, cy, u) };
        return <div key={n.i}><Dot kit={kit} n={moved} on={on} d={d} scale={1 - u * 0.7} a={u >= 1 ? 0 : 1} /><Label kit={kit} n={n} a={eOut(prog(t, when[n.i] + 0.08, 0.5)) * (1 - cl(suck * 2.4))} big={kit.item(V ? 76 : 88)} gapY={d / 2 + 14} /></div>;
      })}
      <Hub kit={kit} title={title} cx={cx} cy={cy} r={r} done={done} scale={eBack(prog(t, 0.05, 0.7)) * hubK} a={hubK > 0.02 ? 1 : 0} />
      {suck > 0.72 && suck < 1 && <div style={{ position: "absolute", left: cx - 6, top: cy - 6, width: 12, height: 12, borderRadius: "50%", background: "#fff", boxShadow: `0 0 60px 26px ${kit.line}` }} />}
      <NoteLine kit={kit} note={note} a={cl((t - 0.5) / 0.5) * (1 - cl(out / 0.4))} x={V ? 56 : cx + r + 34} y={V ? 500 : cy - 26} w={V ? 640 : 1420 - cx - r - 34} />
    </>
  );
}

/** 版式二 · 梳子:一条横贯画面的厚带是中枢,要点像梳齿笔直上下长出去;带上有光扫过。退场时齿收回带子,带子再从两头合拢成一条线 */
function Comb({ kit, nodes, title, note, when, cy, out }: Ctx) {
  const { t, V, W, H } = kit;
  const x0 = V ? 44 : 90, w = V ? 992 : 1340;
  const bandH = V ? 170 : 150;
  const toothLen = V ? 170 : 130;
  const back = eCam(cl(out / 0.55));
  const shut = eCam(cl((out - 0.5) / 0.5));
  const open = eCam(prog(t, 0, 0.75));
  const f = title ? finFitLines(title, kit.title(V ? 84 : 82), w - 100, 0.1, 1) : null;
  const sheen = nodes.reduce((best, n) => (t >= when[n.i] ? when[n.i] : best), -9);
  const sweep = prog(t, sheen, 0.8);
  return (
    <>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        {nodes.map((n) => {
          const k = eCam(prog(t, when[n.i] - 0.1, 0.5)) * (1 - back);
          const from = n.up ? cy - bandH / 2 : cy + bandH / 2;
          return (
            <g key={n.i}>
              <line x1={n.x} x2={n.x} y1={from} y2={n.y} stroke="rgba(245,240,228,.2)" strokeWidth={1.5} opacity={f2((1 - back) * open)} />
              <line x1={n.x} x2={n.x} y1={from} y2={mix(from, n.y, k)} stroke={kit.line} strokeWidth={3} style={{ filter: `drop-shadow(0 0 6px ${kit.line})` }} />
            </g>
          );
        })}
      </svg>
      <div style={{ position: "absolute", left: x0 + (w / 2) * shut, top: cy - (bandH / 2) * (1 - shut), width: w * (1 - shut) * open + 0, height: Math.max(2, bandH * (1 - shut)), overflow: "hidden", ...kit.panel(1), transformOrigin: "0 50%" }}>
        {sweep > 0 && sweep < 1 && <div className="fin-sheen" style={{ transform: `translateX(${f2((sweep * 2 - 1) * 100)}%)` }} />}
        {f && <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: bandH, display: "flex", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap", font: `${Math.max(kit.zhWeight, 700)} ${f.px}px ${kit.sans}`, letterSpacing: ".1em", color: kit.ink, opacity: f2(cl((t - 0.45) / 0.4) * (1 - cl(out / 0.5))) }}>{f.lines[0]}</div>}
      </div>
      {nodes.map((n) => {
        const on = eBack(prog(t, when[n.i] + 0.25, 0.4));
        const a = eOut(prog(t, when[n.i] + 0.25, 0.45)) * (1 - cl(back * 2));
        const from = n.up ? n.y + toothLen * back : n.y - toothLen * back;
        return <div key={n.i}><Dot kit={kit} n={{ ...n, y: from }} on={on} d={V ? 34 : 34} a={(1 - back) * cl(open)} /><Label kit={kit} n={n} a={a} big={kit.item(V ? 78 : 88)} gapY={26} /></div>;
      })}
      <NoteLine kit={kit} note={note} a={cl((t - 0.5) / 0.5) * (1 - cl(out / 0.4))} x={x0} y={V ? 500 : 26} w={V ? 640 : w} />
    </>
  );
}

/** 版式三 · 双弧:中枢外两段半圆弧,要点钉在弧上,弧线慢慢转。念一条,弧上的那颗钉子亮起并伸出一根短线;退场两段弧朝相反方向转开、散出画外 */
function Arcs({ kit, nodes, title, note, when, cx, cy, out }: Ctx) {
  const { t, V, W, H } = kit;
  const rx = V ? 380 : 470, ry = V ? 400 : 300;
  const r = title ? (V ? 170 : 130) : V ? 72 : 60;
  const leave = eCam(cl(out / 0.9));
  const done = nodes.reduce((s, n) => s + eCam(prog(t, when[n.i], 0.5)), 0) / nodes.length;
  const draw = eCam(prog(t, 0, 1));
  const arc = (up: boolean) => {
    const y = up ? -1 : 1;
    return `M ${f2(cx - rx)} ${f2(cy)} A ${rx} ${ry} 0 0 ${up ? 1 : 0} ${f2(cx + rx)} ${f2(cy)}` + (y ? "" : "");
  };
  const ticks = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2 + t * 0.05;
    return { x1: cx + Math.cos(a) * (rx + 18), y1: cy + Math.sin(a) * (ry + 18), x2: cx + Math.cos(a) * (rx + (i % 4 ? 28 : 40)), y2: cy + Math.sin(a) * (ry + (i % 4 ? 28 : 40)), key: i };
  });
  return (
    <>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {[true, false].map((up) => (
          <g key={String(up)} style={{ transformOrigin: `${cx}px ${cy}px`, transform: `rotate(${f2(leave * (up ? 42 : -42))}deg) scale(${f2(1 + leave * 0.9)})` }} opacity={f2(1 - leave)}>
            <path d={arc(up)} pathLength={1} fill="none" stroke={kit.line} strokeWidth={2.5} strokeDasharray={`${f2(draw)} 2`} />
          </g>
        ))}
        {ticks.map((k) => <line key={k.key} x1={k.x1} y1={k.y1} x2={k.x2} y2={k.y2} stroke="rgba(245,240,228,.26)" strokeWidth={1.4} opacity={f2(cl((t - 0.3) / 0.6) * (1 - leave))} />)}
      </svg>
      {nodes.map((n) => {
        const on = eBack(prog(t, when[n.i], 0.45));
        const sgn = n.up ? 1 : -1;
        const ang = leave * sgn * 0.74;
        const dx = n.x - cx, dy = n.y - cy;
        const k = 1 + leave * 0.9;
        const moved: Node = { ...n, x: cx + (dx * Math.cos(ang) - dy * Math.sin(ang)) * k, y: cy + (dx * Math.sin(ang) + dy * Math.cos(ang)) * k };
        return <div key={n.i}><Dot kit={kit} n={moved} on={on} d={V ? 44 : 42} a={(1 - leave) * cl((t - 0.2 - n.i * 0.05) / 0.4)} /><Label kit={kit} n={n} a={eOut(prog(t, when[n.i] + 0.08, 0.5)) * (1 - cl(leave * 2.2))} big={kit.item(V ? 66 : 72)} gapY={V ? 34 : 30} align={Math.abs(n.x - cx) < 6 ? "center" : n.x < cx ? "right" : "left"} /></div>;
      })}
      <Hub kit={kit} title={title} cx={cx} cy={cy} r={r} done={done} scale={eBack(prog(t, 0.05, 0.7)) * (1 - leave * 0.5)} a={1 - cl(leave * 1.4)} />
      <NoteLine kit={kit} note={note} a={cl((t - 0.5) / 0.5) * (1 - cl(out / 0.4))} x={V ? 56 : 90} y={V ? 500 : 26} w={V ? 640 : 1340} />
    </>
  );
}

function FinHourglass({ params, playToken }: EffectProps<FinHourglassParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const { V } = kit;
  const pts: Point[] = finRows(params.items).map((r) => ({ name: r.parts[0] ?? "", desc: r.parts.slice(1).join(",") }));
  if (!pts.length) pts.push({ name: "", desc: "" });
  const L = Number.isFinite(kit.D) ? kit.D : 9;
  const when = finWhen("", pts.length, L - 0.9, 0.9, 1.35);
  const cx = V ? 540 : 760, cy = V ? 1060 : 520;
  const span = V ? 980 : 1320;
  const rowed = (dy: number) => (_i: number, row: number, count: number, up: boolean) => {
    const cell = span / Math.max(1, count);
    return { x: cx - span / 2 + (row + 0.5) * cell, y: cy + (up ? -dy : dy), w: cell - 18 };
  };
  const nodes = layout === "arcs"
    ? place(pts, (_i, row, count, up) => {
      const rx = V ? 380 : 470, ry = V ? 400 : 300;
      const lo = V ? 0.25 : 0.16, hi = V ? 0.75 : 0.84;
      const u = count > 1 ? lo + ((hi - lo) * row) / (count - 1) : 0.5;
      const a = Math.PI * (up ? 1 + u : 1 - u);
      const x = cx + Math.cos(a) * rx;
      return { x, y: cy + Math.sin(a) * ry, w: Math.abs(x - cx) < 6 ? (V ? 460 : 560) : x < cx ? x - 50 : (V ? 1040 : 1440) - x };
    })
    : place(pts, rowed(layout === "waist" ? (V ? 280 : 280) : V ? 255 : 205));
  const ctx: Ctx = { kit, nodes, title: String(params.title || ""), note: String(params.note || ""), when, cx, cy, lastAt: when[pts.length - 1], out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(1)}>
        {layout === "waist" && <Waist {...ctx} />}
        {layout === "comb" && <Comb {...ctx} />}
        {layout === "arcs" && <Arcs {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finHourglassDef: EffectDef<FinHourglassParams> = {
  id: "fin-hourglass",
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinHourglass",
  description: "两组圆点夹中枢 · 沙漏、梳子、双弧三种版式,一张图陪整段,空位先在,念一条亮一条;人缩成小头像",
  tags: ["逐条落位", "塌缩收拢"],
  fn: "points",
  selfPosition: true,
  selfExit: true,
  vTier: "still",

  pipAt: finPipAt("right"),
  defaults: { items: "便宜|快|稳|省心", title: "", note: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { title: "为什么选它", note: "四条都占,才算护城河" },
  controls: [
    { key: "items", label: "要点,每行一个:要点,说明(说明可空)。前一半在上,后一半在下", type: "textarea", rows: 5 },
    { key: "title", label: "中枢(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "沙漏", value: "waist" }, { label: "梳子", value: "comb" }, { label: "双弧", value: "arcs" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinHourglass,
};

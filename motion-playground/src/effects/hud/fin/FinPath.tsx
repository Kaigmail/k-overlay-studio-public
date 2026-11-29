import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_SHADOW, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eBack, eCam, eOut, f2, finCurrent, finFit, finFitLines, finPipAt, finPos, finRows, finStyleControls, finWhen, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinPathParams {
  items: string;
  title: string;
  note: string;
  current: string;
  camSrc?: string;
  [key: string]: unknown;
}

interface Step { name: string; desc: string }
interface Ctx { kit: FinKit; steps: Step[]; title: string; note: string; when: number[]; pos: number; lastAt: number; out: number }

const LAYOUTS = ["plane", "metro", "stairs"] as const;

function Head({ kit, title, note, x, y, w, a, noteY }: { kit: FinKit; title: string; note: string; x: number; y: number; w: number; a: number; noteY?: number }) {
  const tp = title ? finFitLines(title, kit.title(kit.V ? 62 : 62), w, 0.14, kit.V ? 2 : 1) : null;
  const n = note ? finFitLines(note, kit.item(kit.V ? 36 : 34), w, 0.08, 1) : null;
  return (
    <>
      {tp && <div style={{ position: "absolute", left: x, top: y, width: w, opacity: f2(a), textShadow: FIN_SHADOW }}>{tp.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${tp.px}px/1.26 ${kit.sans}`, letterSpacing: ".14em", color: kit.ink, whiteSpace: "nowrap" }}>{l}</div>)}</div>}
      {n && <div style={{ position: "absolute", left: x, top: noteY ?? y + (tp ? tp.lines.length * tp.px * 1.26 + 8 : 0), width: w, whiteSpace: "nowrap", opacity: f2(a), font: `400 ${n.px}px/1.4 ${kit.sans}`, letterSpacing: ".08em", color: "rgba(245,240,228,.76)", textShadow: FIN_SHADOW }}>{n.lines[0]}</div>}
    </>
  );
}

function StepText({ kit, s, w, big, align = "left", on = 1 }: { kit: FinKit; s: Step; w: number; big: number; align?: "left" | "center"; on?: number }) {
  const px = finFit(s.name, big, w, 0.06);
  const dp = s.desc ? finFit(s.desc, Math.max(20, Math.min(kit.item(kit.V ? 48 : 46), big * 0.56)), w, 0.04) : 0;
  return (
    <div style={{ width: w, textAlign: align, whiteSpace: "nowrap", textShadow: FIN_SHADOW }}>
      <div style={{ font: `${Math.max(kit.zhWeight, 600)} ${f2(px)}px/1.24 ${kit.sans}`, letterSpacing: ".06em", color: on > 0.5 ? kit.ink : "rgba(245,240,228,.6)" }}>{s.name}</div>
      {s.desc && <div style={{ font: `400 ${f2(dp)}px/1.4 ${kit.sans}`, letterSpacing: ".04em", color: on > 0.5 ? "rgba(245,240,228,.8)" : "rgba(245,240,228,.45)" }}>{s.desc}</div>}
    </div>
  );
}

/** 版式一 · 倾斜平面:地面倒下去,光路在上面蛇行,节点处立着牌子。镜头跟笔头走,走完拉远看全程;退场牌子一块块倒下,光路从头熄灭 */
function Plane({ kit, steps, title, note, pos, lastAt, out }: Ctx) {
  const { t, V, W, H } = kit;
  const n = steps.length;
  const amp = V ? 210 : 420, gap = V ? 640 : 560;
  const X = (i: number) => (n === 1 ? 0 : (i % 2 ? 1 : -1) * amp * (i === 0 ? 0.6 : 1));
  const Y = (i: number) => -i * gap;
  const d = steps.map((_, i) => {
    if (i === 0) return `M ${X(0)} ${Y(0)}`;
    const my = (Y(i - 1) + Y(i)) / 2;
    return `C ${X(i - 1)} ${my} ${X(i)} ${my} ${X(i)} ${Y(i)}`;
  }).join(" ");
  const ov = eCam(prog(t, lastAt + 0.65, 1));
  const fi = Math.min(n - 1, Math.floor(pos)), u = pos - fi;
  const hx = fi + 1 < n ? mix(X(fi), X(fi + 1), u) : X(fi), hy = mix(Y(fi), Y(Math.min(n - 1, fi + 1)), u);
  const rx = mix(58, 50, ov) - (1 - eCam(prog(t, 0, 0.9))) * 24;
  const cx = V ? W / 2 : 760, cy = V ? 1290 : 760;
  const zoom = mix(0, -(n - 1) * ((V ? 110 : 150) + Math.max(0, n - 3) * (V ? 60 : 130)), ov);
  const panX = mix(-hx * 0.55, 0, ov), panY = mix(-hy, V ? 200 : 60 - Math.max(0, n - 3) * 170, ov);
  const leave = cl(out / 0.9);
  const lit = Math.max(0, n - 1 === 0 ? 1 : pos / (n - 1));
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, perspective: V ? 1500 : 1400, perspectiveOrigin: `${cx}px ${V ? 760 : 240}px` }}>
        <div className="fin-plane" style={{ left: cx, top: cy, transform: `rotateX(${f2(rx)}deg) translate3d(${f2(panX)}px,${f2(panY)}px,${f2(zoom)}px)` }}>
          <div style={{ position: "absolute", left: -2400, top: -5600, width: 4800, height: 7200, opacity: f2(0.9 * cl(t / 0.6) * (1 - eCam(leave))), backgroundImage: `linear-gradient(rgba(245,240,228,.09) 2px,transparent 2px),linear-gradient(90deg,rgba(245,240,228,.09) 2px,transparent 2px)`, backgroundSize: "160px 160px" }} />
          <svg width={2} height={2} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
            <path d={d} fill="none" stroke="rgba(245,240,228,.22)" strokeWidth={8} opacity={f2(1 - eCam(leave))} />
            <path d={d} pathLength={1} fill="none" stroke={kit.hi} strokeWidth={13} strokeLinecap="round" strokeDasharray={`${f2(lit)} 2`} strokeDashoffset={f2(-lit * eCam(leave))} style={{ filter: `drop-shadow(0 0 16px ${kit.hi})` }} />
          </svg>
          {steps.map((s, i) => {
            const on = pos > i - 0.15 ? 1 : 0;
            const near = Math.max(1 - Math.abs(pos - i), ov);
            const fall = eCam(cl((leave - (i / n) * 0.45) / 0.55));
            const rise = eBack(prog(pos, i - 0.45, 0.45));
            const w = V ? 620 : 620;
            const behind = i < pos - 1.1 ? cl((ov - 0.8) / 0.2) : 1; // 走过去的牌子在画面下方,拉远到位才露出来
            const a = (0.4 + 0.6 * Math.max(on * near, on * 0.55)) * (1 - cl(fall * 1.4)) * behind;
            return (
              <div key={i} style={{ position: "absolute", left: X(i), top: Y(i), width: 0, height: 0, transformStyle: "preserve-3d" }}>
                <div style={{ position: "absolute", left: -32, top: -32, width: 64, height: 64, borderRadius: "50%", boxSizing: "border-box", border: `5px solid ${on ? kit.line : "rgba(245,240,228,.36)"}`, background: on ? kit.hi : "#101218", boxShadow: on ? `0 0 44px ${kit.hi}` : "none", opacity: f2(1 - fall) }} />
                <div data-audit-skip={near < 0.5 ? "" : undefined} style={{ position: "absolute", left: X(i) < 0 ? 0 : X(i) > 0 ? -w : -w / 2, bottom: 12, width: w, transformOrigin: "50% 100%", transform: `rotateX(${f2(-rx + fall * 88 + (1 - rise) * 80)}deg)`, opacity: f2(a * cl(rise)) }}>
                  <StepText kit={kit} s={s} w={w} big={kit.item(V ? 124 : 124)} align={X(i) === 0 ? "center" : "left"} on={on} />
                  <div style={{ width: 3, height: 44, background: kit.line, marginLeft: X(i) < 0 ? 0 : X(i) > 0 ? w - 3 : w / 2, opacity: 0.7 }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <Head kit={kit} title={title} note={note} x={V ? 56 : 90} y={V ? 280 : 56} w={V ? 640 : 1300} a={eOut(prog(t, 0.15, 0.6)) * (1 - cl(out / 0.4))} />
    </>
  );
}

/** 版式二 · 线路图:没有透视,像地铁图一样走 45 度折线,小车沿线开,到站大圈亮起;退场站点从起点依次收掉,线跟着缩回终点 */
function Metro({ kit, steps, title, note, when, pos, out }: Ctx) {
  const { t, V, W, H } = kit;
  const n = steps.length;
  const P = steps.map((_, i) => {
    const f = n === 1 ? 0.5 : i / (n - 1);
    const off = (i % 2 ? 1 : -1) * (V ? 120 : 110) * (kit.r("metro") > 0.5 ? 1 : -1);
    return V ? { x: 210 + off, y: 690 + f * 760 } : { x: 170 + f * 1060, y: 500 + off };
  });
  const seg = P.flatMap((p, i) => {
    if (i === 0) return [p];
    const a = P[i - 1];
    const jog = Math.min(Math.abs(p.x - a.x), Math.abs(p.y - a.y));
    if (V) { const sy = Math.sign(p.y - a.y); return [{ x: a.x, y: p.y - sy * jog }, p]; }
    const sx = Math.sign(p.x - a.x);
    return [{ x: p.x - sx * jog, y: a.y }, p];
  });
  const lens: number[] = [0];
  for (let i = 1; i < seg.length; i++) lens.push(lens[i - 1] + Math.hypot(seg[i].x - seg[i - 1].x, seg[i].y - seg[i - 1].y));
  const total = lens[lens.length - 1] || 1;
  const nodeLen = (i: number) => (i === 0 ? 0 : lens[i * 2]);
  const f = Math.min(n - 1, Math.floor(pos)), u = pos - f;
  const headLen = f + 1 < n ? mix(nodeLen(f), nodeLen(f + 1), u) : nodeLen(f);
  const at = (len: number) => {
    let i = 1;
    while (i < lens.length - 1 && lens[i] < len) i++;
    const v = lens[i] > lens[i - 1] ? cl((len - lens[i - 1]) / (lens[i] - lens[i - 1])) : 0;
    return seg.length > 1 ? { x: mix(seg[i - 1].x, seg[i].x, v), y: mix(seg[i - 1].y, seg[i].y, v) } : seg[0];
  };
  const d = seg.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" ");
  const leave = cl(out / 0.9);
  const draw = eCam(prog(t, 0, 0.8));
  const car = at(headLen);
  const tailLen = eCam(leave) * total;
  const k = 1 / total;
  return (
    <>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, opacity: f2(0.5 * cl(t / 0.6) * (1 - eCam(leave))) }}>
        {Array.from({ length: 9 }, (_, i) => <line key={i} x1={-200 + i * 300} y1={H} x2={-200 + i * 300 + H} y2={0} stroke="rgba(245,240,228,.05)" strokeWidth={22} />)}
      </svg>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={d} pathLength={1} fill="none" stroke="rgba(245,240,228,.2)" strokeWidth={14} strokeLinejoin="round" strokeDasharray={`${f2(draw * (1 - eCam(leave)))} 2`} strokeDashoffset={f2(-eCam(leave))} />
        <path d={d} pathLength={1} fill="none" stroke={kit.hi} strokeWidth={14} strokeLinejoin="round" strokeDasharray={`${f2(Math.max(0, headLen - tailLen) * k)} 2`} strokeDashoffset={f2(-Math.min(headLen, tailLen) * k)} style={{ filter: `drop-shadow(0 0 12px ${kit.hi})` }} />
        {leave < 0.8 && <circle cx={car.x} cy={car.y} r={13} fill="#fff" style={{ filter: `drop-shadow(0 0 18px ${kit.hi})` }} />}
      </svg>
      {steps.map((s, i) => {
        const p = P[i];
        const arrive = eBack(prog(t, when[i], 0.5));
        const lit = pos > i - 0.08;
        const cur = Math.round(pos) === i;
        const gone = eCam(cl((leave - (i / n) * 0.5) / 0.5));
        const size = cur ? 76 : 52;
        const cellW = V ? 620 : Math.min(600, 1240 / Math.max(1, n) + (n <= 3 ? 80 : 40));
        const below = V ? true : p.y < 500 ? false : true;
        const left = V ? p.x + 70 : Math.max(60, Math.min(1440 - cellW, p.x - cellW / 2));
        const off = !lit ? 0.42 : cur ? 1 : 0.72;
        return (
          <div key={i}>
            <div style={{ position: "absolute", left: p.x - size / 2, top: p.y - size / 2, width: size, height: size, borderRadius: "50%", boxSizing: "border-box", background: lit ? (cur ? kit.line : "#0b0c11") : "#0b0c11", border: `7px solid ${lit ? kit.hi : "rgba(245,240,228,.4)"}`, boxShadow: cur ? `0 0 40px ${kit.hi}` : "none", transform: `scale(${f2(mix(1, cl(arrive) * 0.25 + 0.75, lit ? 1 : 0) * (1 - gone))})` }} />
            <div style={{ position: "absolute", left, top: V ? p.y - 44 : below ? p.y + 54 : p.y - 54 - (V ? 0 : 140), height: V ? undefined : 140, display: "flex", flexDirection: "column", justifyContent: V ? "flex-start" : below ? "flex-start" : "flex-end", opacity: f2(off * cl(prog(t, 0.2 + i * 0.1, 0.4)) * (1 - gone)), transform: `translateY(${f2(gone * 30)}px)` }}>
              <StepText kit={kit} s={s} w={cellW} big={kit.item(V ? 86 : n <= 3 ? 90 : 62)} align={V ? "left" : "center"} on={lit ? 1 : 0} />
            </div>
          </div>
        );
      })}
      <Head kit={kit} title={title} note={note} x={V ? 56 : 90} y={V ? 280 : 60} w={V ? 640 : 1340} a={eOut(prog(t, 0.15, 0.6)) * (1 - cl(out / 0.4))} noteY={V ? 1500 : 940} />
    </>
  );
}

/** 版式三 · 悬空台阶:一级级石阶往右上走,光线沿台阶面爬,踩到哪级哪级亮并抬起;退场从最高一级开始往下掉 */
function Stairs({ kit, steps, title, note, when, pos, out }: Ctx) {
  const { t, V, H, W } = kit;
  const n = steps.length;
  const x0 = V ? 44 : 100, span = V ? 990 : 1320, yb = V ? 1420 : 880, yt = V ? 800 : 300;
  const ux = span / Math.max(1, n) * 0.86, gapX = span / Math.max(1, n);
  const rise = n > 1 ? (yb - yt) / (n - 1) : 0;
  const vx = -Math.min(34, ux * 0.14), vy = Math.min(58, ux * 0.2);
  const thick = Math.max(26, Math.min(58, rise * 0.34 || 58));
  const leave = cl(out / 0.95);
  const pts = steps.map((_, i) => ({ x: x0 + i * gapX + 34 + vx / 2 + ux / 2, y: yb - i * rise + vy / 2 }));
  const fi = Math.min(n - 1, Math.floor(pos));
  const fall = (i: number) => eCam(cl((leave - ((n - 1 - i) / n) * 0.5) / 0.5));
  const lift = (i: number) => (Math.round(pos) === i ? 14 * eOut(prog(t, when[i], 0.45)) : 0);
  const shift = (i: number) => fall(i) * (H - pts[i].y + 200) - lift(i);
  return (
    <>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <linearGradient id="fin-path-top" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor={kit.hi} /><stop offset="1" stopColor={kit.a} /></linearGradient>
          <linearGradient id="fin-path-side" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={kit.b} /><stop offset="1" stopColor="#0a0b10" /></linearGradient>
        </defs>
        {steps.map((_, i) => {
          const x = x0 + i * gapX + 34, y = yb - i * rise + shift(i);
          const appear = eCam(prog(t, 0.05 + i * 0.09, 0.55));
          const lit = pos > i - 0.12;
          const a = `${f2(x)},${f2(y)}`, b = `${f2(x + ux)},${f2(y)}`, c = `${f2(x + ux + vx)},${f2(y + vy)}`, e = `${f2(x + vx)},${f2(y + vy)}`;
          const c2 = `${f2(x + ux + vx)},${f2(y + vy + thick)}`, e2 = `${f2(x + vx)},${f2(y + vy + thick)}`;
          return (
            <g key={i} opacity={f2(appear * (1 - cl(fall(i) * 1.6)))} transform={`translate(0,${f2((1 - appear) * 80)})`}>
              <polygon points={`${e} ${c} ${c2} ${e2}`} fill="url(#fin-path-side)" stroke="rgba(245,240,228,.2)" />
              <polygon points={`${a} ${b} ${c} ${e}`} fill={lit ? "url(#fin-path-top)" : "#20222b"} stroke={lit ? kit.line : "rgba(245,240,228,.3)"} strokeWidth={lit ? 2 : 1} style={lit ? { filter: `drop-shadow(0 0 16px ${kit.hi}88)` } : undefined} />
            </g>
          );
        })}
        {leave <= 0 && n > 1 && (() => {
          // 走台阶:在这一级面上走完,再上一级,不从字上斜穿过去
          const u = pos - fi;
          const walk = (i: number) => ({ a: { x: pts[i].x - ux * 0.36, y: pts[i].y - lift(i) }, b: { x: pts[i].x + ux * 0.36, y: pts[i].y - lift(i) } });
          const seq: string[] = [];
          for (let i = 0; i <= fi; i++) { const w = walk(i); seq.push(`${f2(w.a.x)},${f2(w.a.y)}`, `${f2(w.b.x)},${f2(w.b.y)}`); }
          if (fi + 1 < n && u > 0) { const w = walk(fi), nx = walk(fi + 1); const v = cl(u * 2), v2 = cl(u * 2 - 1); seq.push(`${f2(mix(w.b.x, nx.a.x, v))},${f2(mix(w.b.y, nx.a.y, v))}`); if (v2 > 0) seq.push(`${f2(mix(nx.a.x, nx.b.x, v2))},${f2(nx.a.y)}`); }
          return <polyline points={seq.join(" ")} fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 10px ${kit.hi})` }} />;
        })()}
      </svg>
      {steps.map((s, i) => {
        const x = x0 + i * gapX + 34, y = yb - i * rise + shift(i);
        const lit = pos > i - 0.12;
        const w = gapX - 12;
        const a = cl(prog(t, 0.3 + i * 0.09, 0.4)) * (1 - cl(fall(i) * 2));
        return (
          <div key={i} style={{ position: "absolute", left: x + 2, bottom: H - y + 12, opacity: f2((lit ? (Math.round(pos) === i ? 1 : 0.76) : 0.42) * a) }}>
            <StepText kit={kit} s={s} w={w} big={Math.min(kit.item(V ? 76 : 92), Math.max(26, (rise || 140) * 0.48))} on={lit ? 1 : 0} />
          </div>
        );
      })}
      <Head kit={kit} title={title} note={note} x={V ? 56 : 90} y={V ? 280 : 60} w={V ? 640 : 1000} a={eOut(prog(t, 0.15, 0.6)) * (1 - cl(out / 0.4))} noteY={V ? 1500 : 975} />
    </>
  );
}

function FinPath({ params, playToken }: EffectProps<FinPathParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const steps: Step[] = finRows(params.items).map((r) => ({ name: r.parts[0] ?? "", desc: r.parts.slice(1).join(",") }));
  if (!steps.length) steps.push({ name: "", desc: "" });
  const L = Number.isFinite(kit.D) ? kit.D : 9;
  const cur = finCurrent(params.current, steps.length);
  const when = finWhen("", steps.length, L - 1.4, 0.9, 1.5);
  const stop = cur >= 0 ? cur : steps.length - 1;
  const pos = Math.min(stop, finPos(when, kit.t, 0.8));
  const ctx: Ctx = { kit, steps, title: String(params.title || ""), note: String(params.note || ""), when, pos, lastAt: cur >= 0 && steps.length > 4 ? Infinity : when[stop] /* 项多又定了当前步:镜头留在这一步,不拉远 */, out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(1)}>
        {layout === "plane" && <Plane {...ctx} />}
        {layout === "metro" && <Metro {...ctx} />}
        {layout === "stairs" && <Stairs {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finPathDef: EffectDef<FinPathParams> = {
  id: "fin-path",
  hideControls: ["panelShape"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinPath",
  description: "发光路径走步骤 · 倾斜平面、线路图、悬空台阶三种版式,光路走到哪一步哪一步亮;人缩成小头像",
  tags: ["生长描画", "3D 浮屏"],
  fn: "steps",
  selfPosition: true,
  selfExit: true,
  vTier: "still",

  pipAt: finPipAt("right"),
  defaults: { items: "找方向|做样品|放大", title: "", note: "", current: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { title: "三步走", note: "一步都别跳" },
  controls: [
    { key: "items", label: "步骤,每行一步:名字,说明(说明可空)", type: "textarea", rows: 4 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    { key: "current", label: "停在第几步(可空,从 1 数)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "倾斜平面", value: "plane" }, { label: "线路图", value: "metro" }, { label: "悬空台阶", value: "stairs" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinPath,
};

import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_SHADOW, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eCam, eOut, f2, finFit, finFitLines, finPipAt, finPos, finRows, finStyleControls, finWhen, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinRailParams {
  items: string;
  title: string;
  note: string;
  camSrc?: string;
  [key: string]: unknown;
}

interface Stop { time: string; event: string; desc: string }
interface Ctx { kit: FinKit; stops: Stop[]; title: string; note: string; when: number[]; pos: number; lastAt: number; out: number }

const LAYOUTS = ["track", "tunnel", "curve"] as const;

function Head({ kit, title, note, x, y, w, a }: { kit: FinKit; title: string; note: string; x: number; y: number; w: number; a: number }) {
  const tp = title ? finFitLines(title, kit.title(62), w, 0.14, kit.V ? 2 : 1) : null;
  const n = note ? finFit(note, kit.item(kit.V ? 40 : 38), w, 0.08) : 0;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: f2(a), textShadow: FIN_SHADOW, whiteSpace: "nowrap" }}>
      {tp && tp.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${tp.px}px/1.26 ${kit.sans}`, letterSpacing: ".14em", color: kit.ink }}>{l}</div>)}
      {note && <div style={{ font: `400 ${f2(n)}px/1.5 ${kit.sans}`, letterSpacing: ".08em", color: "rgba(245,240,228,.76)" }}>{note}</div>}
    </div>
  );
}

/** 底下一条小刻度,所有时间都列着:掠过去的节点不会就此消失 */
function Strip({ kit, stops, pos, x, y, w, a }: { kit: FinKit; stops: Stop[]; pos: number; x: number; y: number; w: number; a: number }) {
  const cell = w / stops.length;
  const lit = Math.min(stops.length - 1, Math.round(pos));
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: 60, opacity: f2(a) }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 8, height: 1, background: "rgba(245,240,228,.3)" }} />
      <div style={{ position: "absolute", left: 0, top: 7, height: 3, width: f2(cell * (pos + 0.5)), background: kit.line, boxShadow: `0 0 10px ${kit.line}` }} />
      {stops.map((s, i) => (
        <div key={i} style={{ position: "absolute", left: i * cell, top: 16, width: cell, textAlign: "center", whiteSpace: "nowrap", font: `${i === lit ? 600 : 400} ${f2(finFit(s.time, kit.item(34), cell - 10, 0.02))}px ${kit.num}`, color: i === lit ? kit.line : "rgba(245,240,228,.55)", textShadow: FIN_SHADOW }}>{s.time}</div>
      ))}
    </div>
  );
}

function Board({ kit, s, w, cur }: { kit: FinKit; s: Stop; w: number; cur: boolean }) {
  const inner = w - 56;
  const tp = finFit(s.time, kit.title(kit.V ? 96 : 104), inner, 0.01);
  const ev = finFitLines(s.event, kit.item(kit.V ? 58 : 70), inner, 0.05, 2);
  const dp = s.desc ? finFit(s.desc, kit.item(38), inner, 0.03) : 0;
  return (
    <div style={{ width: w, boxSizing: "border-box", padding: "20px 28px 24px", whiteSpace: "nowrap", ...kit.sheet(cur ? 1 : 0) }}>
      <div style={{ font: `${Math.max(kit.numWeight, 300)} ${tp}px/1.1 ${kit.num}`, color: kit.hi }}>{s.time}</div>
      {ev.lines.map((l, i) => <div key={i} style={{ font: `${Math.max(kit.zhWeight, 600)} ${ev.px}px/1.28 ${kit.sans}`, letterSpacing: ".05em", color: kit.ink }}>{l}</div>)}
      {s.desc && <div style={{ font: `400 ${f2(dp)}px/1.5 ${kit.sans}`, color: "rgba(245,240,228,.76)" }}>{s.desc}</div>}
    </div>
  );
}

/** 版式一 · 轨道:两根铁轨伸向远处,枕木往身后退,牌子立在两侧,到跟前停一下,再从身边掠过;退场时列车猛地加速冲出去 */
function Track({ kit, stops, title, note, pos, out }: Ctx) {
  const { t, V, W, H } = kit;
  const vx = V ? W / 2 : 760, vy = V ? 740 : 410;
  const gy = V ? 680 : 440;
  const gauge = V ? 330 : 500;
  const f = 1;
  const spacing = 2.6;
  const rush = Math.pow(cl(out / 0.9), 2.2) * 26;
  const cam = pos * spacing - 0.22 + kit.t * 0.012 + rush;
  const proj = (xw: number, z: number) => { const s = f / (f + Math.max(-0.92, z)); return { x: vx + xw * s, y: vy + gy * s, s }; };
  const railA = out < 0.9 ? 1 : 1 - (out - 0.9) / 0.1;
  const sleepers = Array.from({ length: 34 }, (_, i) => {
    const z = ((i * 0.5 - cam * 1) % 17 + 17) % 17 - 0.7;
    const a = proj(-gauge * 1.22, z), b = proj(gauge * 1.22, z);
    return { key: i, x1: a.x, y1: a.y, x2: b.x, y2: b.y, w: Math.max(1, a.s * 16), o: Math.min(0.5, a.s * 0.9) };
  });
  const boardW = V ? 520 : 680;
  const side = (i: number) => (i % 2 ? 1 : -1) * (kit.r("first") > 0.5 ? 1 : -1);
  const xw = V ? 268 : 335;
  return (
    <>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, opacity: f2(cl(t / 0.5) * railA) }}>
        <defs><linearGradient id="fin-rail-fade" x1="0" x2="0" y1={vy} y2={H} gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={kit.hi} stopOpacity="0" /><stop offset=".25" stopColor={kit.hi} stopOpacity=".8" /><stop offset="1" stopColor={kit.hi} /></linearGradient></defs>
        <circle cx={vx} cy={vy} r={f2(30 + cl(out) * 90)} fill="#fff" opacity={f2(0.16 + cl(out) * 0.7)} style={{ filter: `blur(${f2(26 + cl(out) * 30)}px)` }} />
        {sleepers.map((s) => <line key={s.key} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={kit.line} strokeOpacity={f2(s.o * 0.62)} strokeWidth={f2(s.w * 0.55)} />)}
        {[-1, 1].map((d) => { const a = proj(d * gauge, -0.82), b = proj(d * gauge, 40); return <line key={d} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="url(#fin-rail-fade)" strokeWidth={5} style={{ filter: `drop-shadow(0 0 7px ${kit.hi})` }} />; })}
      </svg>
      {stops.map((s, i) => {
        const z = i * spacing - cam;
        if (z > spacing * 2.6 || z < -0.75) return null;
        const p = proj(side(i) * xw, z);
        const nearA = z < 0 ? 1 - cl(-z / 0.55) : cl((spacing * 2.6 - z) / 1.2);
        const cur = Math.abs(z) < 0.9;
        return (
          <div key={i} data-audit-skip={cur ? undefined : ""} style={{ position: "absolute", left: p.x - boardW / 2, top: p.y, width: boardW, transformOrigin: "50% 0", transform: `translateY(-100%) scale(${f2(p.s)})`, opacity: f2(nearA), zIndex: 100 - i }}>
            <div style={{ transform: `rotateY(${f2(side(i) * 4)}deg)`, transformOrigin: "50% 100%" }}><Board kit={kit} s={s} w={boardW} cur={cur} /></div>
            <div style={{ position: "absolute", left: boardW / 2 - 2, bottom: -140, width: 4, height: 140, background: `linear-gradient(${kit.line},transparent)` }} />
          </div>
        );
      })}
      <Strip kit={kit} stops={stops} pos={pos} x={V ? 56 : 90} y={V ? 1470 : 990} w={V ? 968 : 1340} a={eOut(prog(t, 0.2, 0.5)) * (1 - cl(out / 0.35))} />
      <Head kit={kit} title={title} note={note} x={V ? 56 : 90} y={V ? 280 : 50} w={V ? 640 : 1340} a={eOut(prog(t, 0.15, 0.6)) * (1 - cl(out / 0.4))} />
    </>
  );
}

/** 版式二 · 隧道:一圈圈门框向你涌来,每个节点是一道门,时间写得巨大,穿过去就是下一个;退场所有门框收成一个光点 */
function Tunnel({ kit, stops, title, note, pos, out }: Ctx) {
  const { t, V, W, H } = kit;
  const cx = V ? W / 2 : 760, cy = V ? 1030 : 520;
  const pw = V ? 960 : 1240, ph = V ? 840 : 780;
  const close = eCam(cl(out / 0.9));
  const rings = Array.from({ length: 16 }, (_, i) => i * 0.34 - ((pos + t * 0.03) * 1) % 0.34 - 0.34).filter((z) => z < 5);
  const sc = (z: number) => (z >= 0 ? 1 / (1 + z * 1.05) : 1 - z * 3.4);
  const shape = kit.theme.panelShape === "round" || kit.theme.panelShape === "pill" ? 60 : kit.theme.panelShape === "sharp" ? 0 : 14;
  const lit = Math.min(stops.length - 1, Math.round(pos));
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: cx - 300, top: cy - 300, width: 600, height: 600, borderRadius: "50%", background: `radial-gradient(circle,${kit.hi}66,transparent 68%)`, opacity: f2(cl(t / 0.6)), transform: `scale(${f2(1 + close * 0.4)})` }} />
        {rings.map((z, i) => {
          const s = sc(z) * (1 - close);
          return <div key={i} style={{ position: "absolute", left: cx - pw / 2, top: cy - ph / 2, width: pw, height: ph, boxSizing: "border-box", borderRadius: shape, border: `${f2(Math.max(1, 3 * sc(z)))}px solid rgba(245,240,228,${f2(Math.min(0.42, 0.75 / (1 + Math.abs(z) * 1.2)) * cl(1.2 + z) * cl(t * 2))})`, transform: `scale(${f2(s)}) rotate(${f2(z * kit.r("twist", -1.4, 1.4))}deg)` }} />;
        })}
        {stops.map((s, i) => {
          const z = (i - pos) * 1.2;
          if (z > 1 || z < -0.6) return null;
          const k = sc(z) * (1 - close);
          const a = (z > 0 ? cl((0.8 - z) / 0.5) : 1 - cl(-z / 0.42)) * cl((t - 0.2) / 0.4);
          const big = finFit(s.time, kit.title(V ? 240 : 280), pw - 120, 0);
          const ev = finFitLines(s.event, kit.item(V ? 78 : 86), pw - 150, 0.05, 2);
          const dp = s.desc ? finFit(s.desc, kit.item(V ? 44 : 44), pw - 150, 0.03) : 0;
          return (
            <div key={i} data-audit-skip={Math.abs(z) < 0.45 ? undefined : ""} style={{ position: "absolute", left: cx - pw / 2, top: cy - ph / 2, width: pw, height: ph, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap", transform: `scale(${f2(k)})`, opacity: f2(a), filter: z < -0.02 ? `blur(${f2(-z * 16)}px)` : undefined }}>
              <div style={{ font: `${Math.max(kit.numWeight, 300)} ${big}px/1.05 ${kit.num}`, color: kit.ink, textShadow: `0 0 50px ${kit.hi}88` }}>{s.time}</div>
              <div style={{ width: 90, height: 3, background: kit.line, margin: "16px 0 18px" }} />
              {ev.lines.map((l, n) => <div key={n} style={{ font: `${Math.max(kit.zhWeight, 600)} ${ev.px}px/1.28 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink }}>{l}</div>)}
              {s.desc && <div style={{ font: `400 ${f2(dp)}px/1.6 ${kit.sans}`, color: "rgba(245,240,228,.78)" }}>{s.desc}</div>}
            </div>
          );
        })}
      </div>
      {close > 0.6 && <div style={{ position: "absolute", left: cx - 5, top: cy - 5, width: 10, height: 10, borderRadius: "50%", background: "#fff", boxShadow: `0 0 50px 22px ${kit.hi}`, opacity: f2(1 - cl((close - 0.85) / 0.15)) }} />}
      <Strip kit={kit} stops={stops} pos={lit + (pos - lit)} x={V ? 56 : 90} y={V ? 1470 : 990} w={V ? 968 : 1340} a={eOut(prog(t, 0.2, 0.5)) * (1 - cl(out / 0.35))} />
      <Head kit={kit} title={title} note={note} x={V ? 56 : 90} y={V ? 280 : 40} w={V ? 640 : 1340} a={eOut(prog(t, 0.15, 0.6)) * (1 - cl(out / 0.4))} />
    </>
  );
}

/** 版式三 · 弯轨俯视:从天上看一条 S 弯,镜头贴着车头走,走到底再拉高看全程;退场时轨道从起点收起 */
function Curve({ kit, stops, title, note, pos, lastAt, out }: Ctx) {
  const { t, V, W, H } = kit;
  const n = stops.length;
  const ov = eCam(prog(t, lastAt + 0.55, 1));
  const left = V ? 90 : 130, right = V ? 990 : 1370, topY = V ? 690 : 380, botY = V ? 1420 : 900;
  const sp = V ? 640 : 780;
  const amp = V ? 170 : 200;
  const ph = kit.r("phase", 0, Math.PI * 2);
  const world = (u: number) => V
    ? { x: Math.sin(u * 1.5 + ph) * amp, y: u * sp }
    : { x: u * sp, y: Math.sin(u * 1.5 + ph) * amp * 1.6 };
  const span = Math.max(1, n - 1);
  const k = mix(1, Math.min(1, (V ? botY - topY - 80 : right - left - 240) / (sp * span)), ov);
  const mid = world(span / 2);
  const head = world(pos);
  const fx = V ? W / 2 - 120 : 460, fy = V ? 1000 : 560;
  const focus = { x: mix(fx - head.x, (left + right) / 2 - mid.x * k, ov), y: mix(fy - head.y, (topY + botY) / 2 - mid.y * k, ov) };
  const scr = (u: number) => { const w = world(u); return { x: focus.x + w.x * k, y: focus.y + w.y * k }; };
  const N = 80;
  const lead = 1.4;
  const samples = Array.from({ length: N + 1 }, (_, i) => -0.2 + (i / N) * (span + 0.4 + lead * (1 - ov)));
  const d = samples.map((u, i) => { const p = scr(u); return `${i ? "L" : "M"} ${f2(p.x)} ${f2(p.y)}`; }).join(" ");
  const leave = cl(out / 0.9);
  const litN = Array.from({ length: Math.ceil(pos * 30) + 2 }, (_, i) => Math.min(pos, i / 30));
  const tail = eCam(leave) * pos;
  const litD = litN.filter((u) => u >= tail).map((u, i) => { const p = scr(u); return `${i ? "L" : "M"} ${f2(p.x)} ${f2(p.y)}`; }).join(" ");
  const carPos = scr(pos);
  return (
    <>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={d} fill="none" stroke="rgba(245,240,228,.24)" strokeWidth={26} strokeDasharray="3 26" opacity={f2(cl(t / 0.5) * (1 - eCam(leave)))} />
        <path d={d} fill="none" stroke="rgba(245,240,228,.26)" strokeWidth={3} opacity={f2(cl(t / 0.5) * (1 - eCam(leave)))} />
        {litD && <path d={litD} fill="none" stroke={kit.hi} strokeWidth={7} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 12px ${kit.hi})` }} />}
        {leave < 1 && <circle cx={carPos.x} cy={carPos.y} r={15} fill="#fff" style={{ filter: `drop-shadow(0 0 18px ${kit.hi})` }} />}
      </svg>
      {stops.map((s, i) => {
        const p = scr(i);
        const d2 = Math.abs(pos - i);
        const near = Math.max(0, 1 - d2);
        const lit = pos > i - 0.1;
        const out2 = eCam(cl((leave - (i / n) * 0.5) / 0.5));
        const overviewW = Math.min(V ? 760 : 360, ((V ? 900 : 1240) / Math.max(1, V ? 1 : n)));
        const w = mix(V ? 700 : 640, overviewW, ov);
        const room = V ? Math.min(w, W - p.x - 106) : w;
        const tp = finFit(s.time, mix(kit.title(V ? 96 : 110), kit.title(n > 4 ? 50 : 88), ov) * (0.5 + 0.5 * Math.max(near, ov)), room, 0.01);
        const ev = finFit(s.event, mix(kit.item(V ? 56 : 62), kit.item(n > 4 ? 32 : 56), ov) * (0.6 + 0.4 * Math.max(near, ov)), room, 0.05);
        const descA = near * (1 - ov);
        const dp = s.desc ? finFit(s.desc, kit.item(32), room, 0.03) : 0;
        const a = (lit ? Math.max(0.5, Math.max(near, ov)) : 0.32) * cl(prog(t, 0.2 + i * 0.06, 0.4)) * (1 - cl(out2 * 1.6));
        const below = !V && p.y >= (scr(i - 0.5).y + scr(i + 0.5).y) / 2;
        const lx = V ? p.x + 62 : p.x - 16;
        const ly = V ? p.y - 60 : below ? p.y + 44 : p.y - 44;
        const offscreen = lx > W - 40 || lx + w < 40 || ly < -80 || ly > H + 40;
        return (
          <div key={i}>
            <div style={{ position: "absolute", left: p.x - 19, top: p.y - 19, width: 38, height: 38, borderRadius: "50%", boxSizing: "border-box", background: lit ? kit.line : "#0d0e13", border: `4px solid ${lit ? "#fff" : "rgba(245,240,228,.45)"}`, boxShadow: lit ? `0 0 ${f2(14 + near * 30)}px ${kit.hi}` : "none", opacity: f2(1 - out2) }} />
            {!offscreen && (
              <div data-audit-skip={near > 0.5 || ov > 0.7 ? undefined : ""} style={{ position: "absolute", left: lx, top: ly, width: w, transform: V || below ? undefined : "translateY(-100%)", whiteSpace: "nowrap", opacity: f2(a), textShadow: FIN_SHADOW }}>
                <div style={{ font: `${Math.max(kit.numWeight, 300)} ${f2(tp)}px/1.12 ${kit.num}`, color: lit ? kit.hi : kit.ink }}>{s.time}</div>
                <div style={{ font: `${Math.max(kit.zhWeight, 600)} ${f2(ev)}px/1.3 ${kit.sans}`, letterSpacing: ".05em", color: kit.ink }}>{s.event}</div>
                {s.desc && descA > 0.05 && <div style={{ font: `400 ${f2(dp)}px/1.5 ${kit.sans}`, color: "rgba(245,240,228,.78)", opacity: f2(descA) }}>{s.desc}</div>}
              </div>
            )}
          </div>
        );
      })}
      <Head kit={kit} title={title} note={note} x={V ? 56 : 90} y={V ? 280 : 50} w={V ? 640 : 1340} a={eOut(prog(t, 0.15, 0.6)) * (1 - cl(out / 0.4))} />
    </>
  );
}

function FinRail({ params, playToken }: EffectProps<FinRailParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const stops: Stop[] = finRows(params.items).map((r) => ({ time: r.parts[0] ?? "", event: r.parts[1] ?? "", desc: r.parts.slice(2).join(",") }));
  if (!stops.length) stops.push({ time: "", event: "", desc: "" });
  const L = Number.isFinite(kit.D) ? kit.D : 9;
  const when = finWhen("", stops.length, L - 1.3, 0.8, 1.8);
  const ctx: Ctx = { kit, stops, title: String(params.title || ""), note: String(params.note || ""), when, pos: finPos(when, kit.t, 0.9), lastAt: when[stops.length - 1], out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(1)}>
        {layout === "track" && <Track {...ctx} />}
        {layout === "tunnel" && <Tunnel {...ctx} />}
        {layout === "curve" && <Curve {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finRailDef: EffectDef<FinRailParams> = {
  id: "fin-rail",
  hideControls: ["colorB"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinRail",
  description: "时间线轨道 · 轨道、隧道、弯轨俯视三种版式,镜头沿轨前进,节点从两侧掠过;人缩成小头像",
  tags: ["3D 浮屏", "逐条落位"],
  fn: "timeline",
  selfPosition: true,
  selfExit: true,
  vTier: "still",

  pipAt: finPipAt("right"),
  defaults: { items: "2019,创立|2021,融资|2023,上市", title: "", note: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { title: "走到今天", note: "只用了四年" },
  controls: [
    { key: "items", label: "节点,每行一个:时间,事件,说明(说明可空)", type: "textarea", rows: 4 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "轨道", value: "track" }, { label: "隧道", value: "tunnel" }, { label: "弯轨俯视", value: "curve" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinRail,
};

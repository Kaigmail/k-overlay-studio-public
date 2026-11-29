import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinOverlay, FinScrim, cl, eBack, eCam, eOut, f2, finCurrent, finDrag, finFit, finFitLines, finOverlayControls, finPos, finRows, finWhen, mix, prog, useLinKit, type FinKit, finCap,
} from "./kit";

export interface FinOrbitParams {
  /** 每行一项,逗号后可写小字 */
  items: string;
  title: string;
  label: string;
  note: string;
  current: string;
  times: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Row { name: string; sub: string }
interface Ctx { kit: FinKit; rows: Row[]; pos: number; cur: number; when: number[]; title: string; label: string; note: string; out: number }

/** 版式一 · 轨道:中心大圆外面一圈椭圆轨道,卫星绕着转;念到谁,整圈转到让它落在最前面,放大拉近 */
function Sats({ kit, rows, pos, cur, title, label, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const n = rows.length;
  const cx = z.x + z.w / 2 - (V ? 0 : 0);
  const cy = V ? z.y + 196 : z.y + z.h / 2 - 20;
  const Rx = V ? 340 : z.w / 2 - 62;
  const Ry = V ? 148 : Rx * 0.92;
  const D = V ? 140 : 168;
  const open = eCam(prog(t, 0.1, 0.95)) * (1 - eCam(cl(out * 1.5)));
  const spin = (1 - eCam(prog(t, 0, 1.2))) * 1.4 + 0.03 * Math.sin(t * 0.4 + kit.r("o", 0, 6));
  const cK = eBack(prog(t, 0.05, 0.6)) * (1 - eCam(cl(out * 2 - 1)));
  const sats = rows.map((r, i) => {
    const th = Math.PI / 2 + ((i - pos) / n) * Math.PI * 2 + spin;
    const depth = (Math.sin(th) + 1) / 2;
    return { r, i, x: cx + Math.cos(th) * Rx * open, y: cy + Math.sin(th) * Ry * open, depth };
  });
  const bubble = (s: (typeof sats)[number]) => {
    const on = s.i === cur;
    const base = V ? 92 : 104;
    const size = base * mix(0.72, on ? 1.5 : 1.05, s.depth);
    const fs = finFit(s.r.name, Math.round(size * 0.27), size - 14);
    return (
      <div key={s.i} data-fx-role="label" style={{ ...kit.panel(on ? 1 : 0), borderRadius: "50%", clipPath: "none", position: "absolute", left: s.x - size / 2, top: s.y - size / 2, width: size, height: size, boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap", font: `${on ? kit.zhWeight : 500} ${fs}px/1.2 ${kit.sans}`, color: kit.ink, boxShadow: on ? `0 0 26px ${kit.hi}66,0 16px 40px rgba(0,0,0,.6)` : "0 10px 26px rgba(0,0,0,.5)", opacity: f2(mix(0.58, 1, s.depth) * cl(open * 2)), zIndex: Math.round(s.depth * 10) + (s.depth > 0.5 ? 20 : 0) }}>
        {s.r.name}
      </div>
    );
  };
  const front = rows[cur];
  return (
    <>
      <FinScrim kit={kit} opacity={0.82 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: 0, top: 0, width: kit.W, height: kit.H }}>
        <svg width={kit.W} height={kit.H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", zIndex: 1 }}>
          <ellipse cx={cx} cy={cy} rx={Math.max(0, Rx * open)} ry={Math.max(0, Ry * open)} style={{ fill: "none", stroke: "rgba(245,240,228,.3)", strokeWidth: 1.5, strokeDasharray: "3 7" }} />
          {sats.map((s) => <line key={s.i} x1={cx} y1={cy} x2={s.x} y2={s.y} style={{ stroke: s.i === cur ? kit.line : "rgba(245,240,228,.26)", strokeWidth: s.i === cur ? 2 : 1 }} />)}
        </svg>
        {sats.map(bubble)}
        <div style={{ ...kit.sheet(1), borderRadius: "50%", clipPath: "none", position: "absolute", left: cx - (D * cK) / 2, top: cy - (D * cK) / 2, width: D * cK, height: D * cK, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", zIndex: 15, boxSizing: "border-box", whiteSpace: "nowrap", textAlign: "center" }}>
          <div style={{ font: `${kit.zhWeight} ${finFit(title, kit.title(V ? 36 : 40), D - 26, 0.04)}px/1.25 ${kit.sans}`, letterSpacing: ".04em", color: kit.ink, opacity: f2(cl(cK * 2 - 1)) }}>
            {title}
            {label && <div style={{ font: `500 ${kit.item(16)}px ${kit.num}`, letterSpacing: ".2em", color: kit.line, marginTop: 4, textTransform: "uppercase" }}>{label}</div>}
          </div>
        </div>
        {(front.sub || note) && <div style={{ position: "absolute", left: z.x, width: z.w, top: V ? cy + Ry + 74 : cy + Ry + 92, textAlign: "center", whiteSpace: "nowrap", font: `400 ${kit.item(26)}px/1.5 ${kit.sans}`, color: "rgba(245,240,228,.86)", textShadow: FIN_SHADOW, zIndex: 40, opacity: f2(cl((t - 1) / 0.4) * (1 - Math.abs(pos - cur) * 2) * (1 - out)) }}>{finFit(front.sub || note, kit.item(26), z.w) && (front.sub || note)}</div>}
      </div>
    </>
  );
}

/** 版式二 · 半圆放射:中心大圆一半藏在画面边外,细线像扇骨往人的方向张开,线头是要点;念到的那根变金,字往外推 */
function Fan({ kit, rows, pos, cur, title, label, note, when, out }: Ctx) {
  const { t, V, W, H, zone: z } = kit;
  const n = rows.length;
  const R = !V && z.dir < 0;
  const dir = R ? -1 : 1;
  const cx = R ? W : 0;
  const cy = V ? 1310 : H / 2 - 20;
  const Rc = V ? 150 : 180;
  const Ra = V ? 300 : 300;
  const spread = V ? 62 : 68;
  const dis = eBack(prog(t, 0.05, 0.7)) * (1 - eCam(cl(out * 2 - 1)));
  const items = rows.map((r, i) => {
    const deg = n > 1 ? -spread + (2 * spread * i) / (n - 1) : 0;
    const a = (deg * Math.PI) / 180;
    const inK = eOut(prog(t, 0.3 + i * 0.13, 0.65));
    const shut = eCam(cl(out * 1.6 - (n - 1 - i) * 0.08));
    const L = mix(Rc, Ra, inK * (1 - shut));
    return { r, i, a, inK, shut, x: cx + dir * Math.cos(a) * L, y: cy + Math.sin(a) * L };
  });
  const tw = (V ? W - 80 : z.x + z.w + 40) - Ra * Math.cos(0) - 30;
  return (
    <>
      <FinScrim kit={kit} opacity={0.82 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: 0, top: 0, width: W, height: H }}>
        <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {items.map((s) => {
            const on = s.i === cur;
            return <line key={s.i} x1={cx + dir * Math.cos(s.a) * Rc * dis} y1={cy + Math.sin(s.a) * Rc * dis} x2={s.x} y2={s.y} style={{ stroke: on ? kit.line : "rgba(245,240,228,.36)", strokeWidth: on ? 3 : 1.25, strokeOpacity: cl(s.inK * 2) * (1 - s.shut), filter: on ? `drop-shadow(0 0 6px ${kit.line})` : undefined }} />;
          })}
        </svg>
        <div style={{ position: "absolute", left: cx - Rc * dis, top: cy - Rc * dis, width: Rc * 2 * dis, height: Rc * 2 * dis, borderRadius: "50%", background: `radial-gradient(circle at ${R ? "30%" : "70%"} 40%,${kit.a},${kit.b} 80%)`, border: `2px solid ${kit.line}`, boxSizing: "border-box", boxShadow: `0 0 50px ${kit.a}aa` }}>
          <div style={{ position: "absolute", [R ? "right" : "left"]: Rc * dis + 8, width: Rc * dis - 18, top: "50%", transform: "translateY(-50%)", whiteSpace: "nowrap", textAlign: R ? "right" : "left", opacity: f2(cl(dis * 2 - 1)) }}>
            {finFitLines(title, kit.title(V ? 34 : 38), Math.max(40, Rc - 22), 0.04, 3).lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${finFitLines(title, kit.title(V ? 34 : 38), Math.max(40, Rc - 22), 0.04, 3).px}px/1.28 ${kit.sans}`, letterSpacing: ".04em", color: kit.ink }}>{l}</div>)}
            {label && <div style={{ font: `500 ${kit.item(15)}px ${kit.num}`, letterSpacing: ".2em", color: kit.line, marginTop: 4, textTransform: "uppercase" }}>{label}</div>}
          </div>
        </div>
        {items.map((s) => {
          const lit = 1 - cl(Math.abs(s.i - pos));
          const dot = mix(9, 20, lit);
          const push = lit * 18;
          return (
            <div key={s.i} data-fx-role="label" style={{ position: "absolute", left: s.x, top: s.y, opacity: f2(cl(s.inK * 2) * mix(0.68, 1, lit) * (1 - s.shut)) }}>
              <div style={{ position: "absolute", left: -dot / 2, top: -dot / 2, width: dot, height: dot, borderRadius: "50%", background: lit > 0.5 ? kit.hi : kit.ink, boxShadow: lit > 0.5 ? `0 0 16px ${kit.hi}` : undefined }} />
              <div style={{ position: "absolute", [R ? "right" : "left"]: 20 + push, top: 0, transform: "translateY(-50%)", whiteSpace: "nowrap", textAlign: R ? "right" : "left", textShadow: FIN_SHADOW }}>
                <div style={{ font: `${lit > 0.5 ? kit.zhWeight : 500} ${finFit(s.r.name, kit.item(lit > 0.5 ? (V ? 44 : 38) : V ? 34 : 30), tw)}px/1.25 ${kit.sans}`, color: kit.ink }}>{s.r.name}</div>
                {s.r.sub && <div style={{ font: `400 ${finFit(s.r.sub, kit.item(24), tw)}px/1.3 ${kit.sans}`, color: "rgba(245,240,228,.8)", opacity: f2(lit) }}>{s.r.sub}</div>}
              </div>
            </div>
          );
        })}
        {note && <div style={{ position: "absolute", [R ? "right" : "left"]: 72, top: V ? cy + Rc + 76 : cy + Ra + 40, whiteSpace: "nowrap", font: `400 ${kit.item(24)}px ${kit.sans}`, color: "rgba(245,240,228,.8)", textShadow: FIN_SHADOW, opacity: f2(cl((t - when[n - 1] - 0.4) / 0.4) * (1 - out)) }}>{note}</div>}
      </div>
    </>
  );
}

/** 版式三 · 星座连线:每一项一颗四角星,位置由随机码决定;一笔细线从上一颗走到这一颗,走到哪颗亮哪颗。没有圆也没有底板 */
function Stars({ kit, rows, pos, cur, title, label, note, when, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const n = rows.length;
  const head = title ? 62 : 0;
  const top = z.y + (V ? 0 : (z.h - Math.min(z.h, 620)) / 2);
  const h = V ? z.h - 20 : Math.min(z.h, 620);
  const stepY = (h - head - 40) / n;
  const pts = rows.map((_, i) => {
    const swing = i % 2 === 0 ? kit.r(`mx${i}`, 0.02, 0.16) : kit.r(`mx${i}`, V ? 0.42 : 0.22, V ? 0.56 : 0.3);
    return { x: z.dir > 0 ? z.x + swing * z.w + 16 : z.x + z.w - swing * z.w - 16, y: top + head + stepY * (i + 0.5) + kit.r(`my${i}`, -8, 8) };
  });
  const star = (s: number) => `M0 ${-s}Q${s * 0.12} ${-s * 0.12} ${s} 0Q${s * 0.12} ${s * 0.12} 0 ${s}Q${-s * 0.12} ${s * 0.12} ${-s} 0Q${-s * 0.12} ${-s * 0.12} 0 ${-s}Z`;
  return (
    <>
      <FinScrim kit={kit} opacity={0.84 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: 0, top: 0, width: kit.W, height: kit.H, textShadow: FIN_SHADOW }}>
        {title && <div style={{ position: "absolute", left: z.x, width: z.w, top, textAlign: z.align, whiteSpace: "nowrap", font: `${kit.zhWeight} ${kit.title(36)}px ${kit.sans}`, letterSpacing: ".14em", color: kit.ink, opacity: f2(cl((t - 0.1) / 0.4) * (1 - out)) }}>{title}{label && <span style={{ font: `500 ${kit.item(16)}px ${kit.num}`, letterSpacing: ".2em", color: kit.line, marginLeft: 16, textTransform: "uppercase" }}>{label}</span>}</div>}
        <svg width={kit.W} height={kit.H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {pts.slice(1).map((p, i) => {
            const a = pts[i];
            const g = eCam(prog(t, when[i + 1] - 0.45, 0.5)) * (1 - eCam(cl(out * 1.8 - (n - i) * 0.08)));
            return g > 0 && <line key={i} x1={a.x} y1={a.y} x2={mix(a.x, p.x, g)} y2={mix(a.y, p.y, g)} style={{ stroke: kit.line, strokeWidth: 1.5, strokeOpacity: 0.8 }} />;
          })}
          {pts.map((p, i) => {
            const k = eBack(prog(t, when[i], 0.45));
            const lit = 1 - cl(Math.abs(i - pos));
            const s = mix(13, 28, lit) * Math.max(0, k) * (1 - cl(out * 2 - (n - i) * 0.1));
            return s > 0.5 && <path key={i} d={star(s)} transform={`translate(${p.x} ${p.y}) rotate(${f2(lit * 20 * Math.sin(t * 0.8) + kit.r(`mr${i}`, -12, 12))})`} style={{ fill: lit > 0.4 ? kit.hi : kit.ink, filter: lit > 0.4 ? `drop-shadow(0 0 12px ${kit.hi})` : undefined, opacity: mix(0.72, 1, lit) }} />;
          })}
        </svg>
        {rows.map((r, i) => {
          const p = pts[i];
          const lit = 1 - cl(Math.abs(i - pos));
          const a = cl((t - when[i] - 0.1) / 0.35) * (1 - cl(out * 1.8 - (n - i) * 0.08));
          const room = z.dir > 0 ? z.x + z.w + 16 - p.x - 40 : p.x - z.x + 16 - 40;
          return (
            <div key={i} data-fx-role="label" style={{ position: "absolute", top: p.y, [z.dir > 0 ? "left" : "right"]: z.dir > 0 ? p.x + 40 : kit.W - p.x + 40, transform: "translateY(-50%)", whiteSpace: "nowrap", textAlign: z.align, opacity: f2(a * mix(0.62, 1, lit)) }}>
              <div style={{ font: `${i === cur ? kit.zhWeight : 500} ${finFit(r.name, kit.item(i === cur ? (V ? 52 : 50) : V ? 36 : 30), room)}px/1.25 ${kit.sans}`, color: kit.ink }}>{r.name}</div>
              {r.sub && <div style={{ font: `400 ${finFit(r.sub, kit.item(23), room)}px/1.3 ${kit.sans}`, color: "rgba(245,240,228,.8)", opacity: f2(lit) }}>{r.sub}</div>}
            </div>
          );
        })}
        {note && <div style={{ position: "absolute", left: z.x, width: z.w, top: top + h + 2, textAlign: z.align, whiteSpace: "nowrap", font: `400 ${kit.item(24)}px ${kit.sans}`, color: "rgba(245,240,228,.8)", opacity: f2(cl((t - when[n - 1] - 0.4) / 0.4) * (1 - out)) }}>{note}</div>}
      </div>
    </>
  );
}

const LAYOUTS = ["sats", "fan", "map"] as const;

/** 结构与目录:人留在画面里,关系图站在人的一侧,念到哪项哪项拉近 */
function FinOrbit({ params, playToken }: EffectProps<FinOrbitParams>) {
  const kit = useLinKit(params, playToken);
  const parsed: Row[] = finRows(params.items).map((r) => ({ name: r.parts[0] ?? "", sub: r.parts.slice(1).join(",") })).filter((r) => r.name);
  const capped = finCap(parsed, 7, (name) => ({ name, sub: "" }));
  const rows = capped.length ? capped : [{ name: "", sub: "" }];
  const when = finWhen(params.times, rows.length, kit.D, 0.8, 1.35);
  const fixed = finCurrent(params.current, rows.length);
  const pos = fixed >= 0 ? fixed : finPos(when, kit.t, 0.75);
  const ctx: Ctx = { kit, rows, pos, cur: Math.round(pos), when, title: String(params.title ?? ""), label: String(params.label ?? ""), note: String(params.note ?? ""), out: kit.out(0.65) };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "sats" && <Sats {...ctx} />}
      {layout === "fan" && <Fan {...ctx} />}
      {layout === "map" && <Stars {...ctx} />}
    </FinOverlay>
  );
}

export const finOrbitDef: EffectDef<FinOrbitParams> = {
  id: "fin-orbit",
  hideControls: ["panelShape"],
  addedAt: "2026-11-01",
  name: "FinOrbit",
  description: "结构与目录 · 叠在人一侧不压脸:轨道(卫星转到最前并拉近)、半圆放射(大圆藏在画面边外,扇骨张开)、星座连线(四角星一笔连下去)三种版式",
  tags: ["生长描画", "推近定格"],
  fn: "outline",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { items: "产品,好不好用|渠道,谁来卖|定价,赚多少|团队,谁来做", title: "", label: "", note: "", current: "", times: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { title: "四根支柱", label: "Core" },
  controls: [
    { key: "items", label: "各项(每行一项,逗号后可写小字;行用 | 或换行隔开)", type: "textarea", rows: 5 },
    { key: "title", label: "中心词", type: "text" },
    { key: "label", label: "中心小字(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    { key: "current", label: "停在第几项(留空按时间走)", type: "text" },
    { key: "times", label: "每项念到的秒数(可空,逗号隔开)", type: "text" },
    ...finOverlayControls([{ label: "轨道", value: "sats" }, { label: "半圆放射", value: "fan" }, { label: "星座连线", value: "map" }]),
  ],
  Component: FinOrbit,
};

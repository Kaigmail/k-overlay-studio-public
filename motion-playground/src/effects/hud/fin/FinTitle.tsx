import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinOverlay, FinScrim, cl, eBack, eCam, eOut, f2, finDrag, finFit, finFitLines, finOverlayControls, mix, prog, useLinKit, type FinKit,
} from "./kit";

export interface FinTitleParams {
  line1: string;
  line2: string;
  label: string;
  note: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; line1: string; line2: string; label: string; note: string; out: number }

/** 版式一 · 斜缝:一条斜金线从人的外侧扫过来,线走过的地方字才露出,字距一直在慢慢收;退场金线倒着扫回去 */
function Seam({ kit, line1, line2, label, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const { px, lines } = finFitLines(line1, kit.title(V ? 132 : 112), z.w - 30, 0.2, 2);
  const px2 = finFit(line2, kit.item(V ? 50 : 42), z.w - 30, 0.1);
  const lh = px * 1.22;
  const h = (label ? 58 : 0) + lines.length * lh + (line2 ? px2 * 1.7 : 0) + (note ? 50 : 0);
  const slant = h * 0.2;
  const span = z.w + slant + 40;
  const p = eCam(prog(t, 0.15, 1.15)) * (1 - out);
  const track = mix(0.2, 0.06, eOut(prog(t, 0.15, 3.2)));
  const x = p * span - slant - 20;
  const R = z.dir < 0;
  const mirror = (v: number) => (R ? z.w - v : v);
  const far = R ? z.w + 200 : -200;
  const clip = `polygon(${far}px -80px,${f2(mirror(x + slant))}px -80px,${f2(mirror(x - slant * 0.4))}px ${f2(h + 80)}px,${far}px ${f2(h + 80)}px)`;
  return (
    <>
      <FinScrim kit={kit} opacity={cl(t / 0.6) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: V ? z.y + 30 : z.y + (z.h - h) / 2, width: z.w, height: h, textAlign: z.align }}>
        <div style={{ position: "absolute", inset: 0, clipPath: clip, textShadow: FIN_SHADOW, whiteSpace: "nowrap" }}>
          {label && <div style={{ font: `500 ${kit.item(22)}px/58px ${kit.num}`, letterSpacing: ".3em", color: kit.line, textTransform: "uppercase" }}>{label}</div>}
          {lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${px}px/${f2(lh)}px ${kit.sans}`, letterSpacing: `${track.toFixed(3)}em`, color: kit.ink }}>{l}</div>)}
          {line2 && <div style={{ font: `400 ${px2}px/1.7 ${kit.sans}`, letterSpacing: ".1em", color: kit.ink, opacity: 0.86 }}>{line2}</div>}
          {note && <div style={{ font: `400 ${kit.item(24)}px/50px ${kit.sans}`, color: "rgba(245,240,228,.68)" }}>{note}</div>}
        </div>
        <svg width={z.w} height={h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: f2(cl(p * 12) * (out > 0.9 ? 0 : 1)) }}>
          <line x1={mirror(x + slant)} y1={-46} x2={mirror(x - slant * 0.4)} y2={h + 46} style={{ stroke: kit.line, strokeWidth: 2.5, filter: `drop-shadow(0 0 8px ${kit.line})` }} />
        </svg>
      </div>
    </>
  );
}

/** 版式二 · 竖排碑文:字一个个落进竖列,字间距从松收到紧;细金线隔开副标题。退场字从上往下依次飘走 */
function Column({ kit, line1, line2, label, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const chars = Array.from(line1);
  const H = V ? z.h - 20 : Math.min(z.h, 680);
  const px = Math.min(kit.title(V ? 104 : 124), Math.floor(H / (Math.max(1, chars.length) * 1.14)));
  const step = px * 1.14;
  const close = eCam(prog(t, 0.1, 1.6));
  const sub = Array.from(line2);
  const subPx = Math.min(kit.item(V ? 36 : 38), Math.floor(H / (Math.max(1, sub.length) * 1.3)));
  const rule = eCam(prog(t, 0.5, 0.9)) * (1 - out);
  const R = z.dir < 0;
  const pos = (v: number, w: number) => (R ? z.w - v - w : v);
  const colH = chars.length * step;
  const top = V ? z.y + 10 : z.y + (z.h - H) / 2;
  return (
    <>
      <FinScrim kit={kit} opacity={0.85 * cl(t / 0.6) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top, width: z.w, height: H, textShadow: FIN_SHADOW }}>
        {chars.map((c, i) => {
          const k = eOut(prog(t, 0.1 + i * 0.09, 0.8));
          const y = i * step * mix(1.34, 1, close) - mix(i * step * 0.34, 0, close) / 2;
          const leave = eCam(cl(out * 1.7 - i * 0.07));
          return <div key={i} style={{ position: "absolute", left: pos(0, px), top: y, width: px, textAlign: "center", font: `${kit.zhWeight} ${px}px/${f2(step)}px ${kit.sans}`, color: kit.ink, opacity: f2(k * (1 - leave)), transform: `translateY(${f2((1 - k) * -46 + leave * 60)}px)` }}>{c}</div>;
        })}
        <div style={{ position: "absolute", left: pos(px + 26, 2), top: 0, width: 2, height: colH * rule, background: kit.line }} />
        {sub.map((c, i) => <div key={i} style={{ position: "absolute", left: pos(px + 52, subPx), top: i * subPx * 1.3, width: subPx, textAlign: "center", font: `400 ${subPx}px/1.3 ${kit.sans}`, color: kit.ink, opacity: f2(cl((t - 0.9 - i * 0.04) / 0.35) * (1 - out)) }}>{c}</div>)}
        {(label || note) && (
          <div style={{ position: "absolute", left: pos(px + 52 + (sub.length ? subPx + 26 : 0), z.w), width: z.w, top: 0, textAlign: z.align, opacity: f2(cl((t - 1.4) / 0.5) * (1 - out)) }}>
            {label && <div style={{ font: `500 ${kit.item(20)}px/1.7 ${kit.num}`, letterSpacing: ".28em", color: kit.line, textTransform: "uppercase", whiteSpace: "nowrap" }}>{label}</div>}
            {note && <div style={{ font: `400 ${kit.item(24)}px/1.5 ${kit.sans}`, color: "rgba(245,240,228,.72)", whiteSpace: "nowrap", marginTop: 8 }}>{note}</div>}
          </div>
        )}
      </div>
    </>
  );
}

/** 版式三 · 取景框:四个角从外面收拢对焦,框里的字由虚变实;退场框张开、字再次失焦 */
function Finder({ kit, line1, line2, label, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const pad = 34;
  const { px, lines } = finFitLines(line1, kit.title(V ? 112 : 92), z.w - pad * 2, 0.06, 2);
  const px2 = finFit(line2, kit.item(V ? 40 : 34), z.w - pad * 2, 0.06);
  const lh = px * 1.24;
  const h = pad * 2 + (label ? 44 : 0) + lines.length * lh + (line2 ? px2 * 1.6 : 0) + (note ? 44 : 0);
  const k = eBack(prog(t, 0.1, 0.8));
  const hunt = Math.sin(cl((t - 0.1) / 1.1) * Math.PI * 2.5) * (1 - cl((t - 0.1) / 1.1)); // 对焦时来回找两下
  const blur = Math.max(0, 16 * (1 - eCam(prog(t, 0.25, 1.1))) + Math.abs(hunt) * 3) + out * 22;
  const gap = (1 - k) * 90 + out * 70;
  const arm = 44;
  const corner = (cx: 0 | 1, cy: 0 | 1) => {
    const X = cx ? z.w + gap : -gap;
    const Y = cy ? h + gap : -gap;
    return <path key={`${cx}${cy}`} d={`M${f2(X + (cx ? -arm : arm))} ${f2(Y)}L${f2(X)} ${f2(Y)}L${f2(X)} ${f2(Y + (cy ? -arm : arm))}`} fill="none" style={{ stroke: kit.line, strokeWidth: 3 }} />;
  };
  return (
    <>
      <FinScrim kit={kit} opacity={0.7 * cl(t / 0.6) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: V ? z.y + 30 : z.y + (z.h - h) / 2, width: z.w, height: h }}>
        <svg width={z.w} height={h} style={{ position: "absolute", overflow: "visible", opacity: f2(cl(t / 0.2) * (1 - out)) }}>
          {corner(0, 0)}{corner(1, 0)}{corner(0, 1)}{corner(1, 1)}
          <circle cx={z.w - 18} cy={18} r={6} style={{ fill: kit.hi, opacity: 0.5 + 0.5 * Math.sin(t * 5) }} />
        </svg>
        <div style={{ position: "absolute", inset: pad, textAlign: z.align, whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(cl((t - 0.15) / 0.4) * (1 - out)), filter: blur > 0.05 ? `blur(${f2(blur)}px)` : undefined, transform: `scale(${(1.05 - 0.05 * eOut(prog(t, 0.2, 1.2))).toFixed(3)})`, transformOrigin: `${z.align} 50%` }}>
          {label && <div style={{ font: `500 ${kit.item(20)}px/44px ${kit.num}`, letterSpacing: ".28em", color: kit.line, textTransform: "uppercase" }}>{label}</div>}
          {lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${px}px/${f2(lh)}px ${kit.sans}`, letterSpacing: ".06em", color: kit.ink }}>{l}</div>)}
          {line2 && <div style={{ font: `400 ${px2}px/1.6 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink, opacity: 0.86 }}>{line2}</div>}
          {note && <div style={{ font: `400 ${kit.item(24)}px/44px ${kit.sans}`, color: "rgba(245,240,228,.68)" }}>{note}</div>}
        </div>
      </div>
    </>
  );
}

const LAYOUTS = ["seam", "finder", "column"] as const;

/** 开头大标题:人留在画面里,标题站在人的一侧。斜缝、取景框、竖排碑文三种版式 */
function FinTitle({ params, playToken }: EffectProps<FinTitleParams>) {
  const kit = useLinKit(params, playToken);
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, line1: String(params.line1 ?? ""), line2: String(params.line2 ?? ""), label: String(params.label ?? ""), note: String(params.note ?? ""), out: kit.out(0.7) };
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "seam" && <Seam {...ctx} />}
      {layout === "finder" && <Finder {...ctx} />}
      {layout === "column" && <Column {...ctx} />}
    </FinOverlay>
  );
}

export const finTitleDef: EffectDef<FinTitleParams> = {
  id: "fin-title",
  hideControls: ["material",  "panelShape",  "seed",  "colorA",  "colorB"],
  addedAt: "2026-11-01",
  name: "FinTitle",
  description: "开头大标题 · 叠在人一侧不压脸:斜缝(斜金线扫过字才露出,字距慢收)、取景框(四角收拢对焦)、竖排碑文(字落进竖列)三种版式",
  tags: ["扫过点亮", "逐条落位"],
  fn: "opening-title",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { line1: "钱都去哪了", line2: "", label: "", note: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { line2: "利润到底从哪来", label: "Episode 12" },
  controls: [
    { key: "line1", label: "主标题", type: "text" },
    { key: "line2", label: "副标题(可空)", type: "text" },
    { key: "label", label: "小英文或期数(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    ...finOverlayControls([{ label: "斜缝", value: "seam" }, { label: "取景框", value: "finder" }, { label: "竖排碑文", value: "column" }]),
  ],
  Component: FinTitle,
};

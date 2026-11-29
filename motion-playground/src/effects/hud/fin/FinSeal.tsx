import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_LOW_H, FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinDim, FinOverlay, FinScrim, cl, eCam, eOut, f2, finDrag, finFitLines, finOverlayControls, finTextW, mix, prog, useLinKit, type FinKit,
} from "./kit";

export interface FinSealParams {
  text: string;
  note: string;
  stamp: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; text: string; note: string; stamp: string; out: number }

/** 版式一 · 合拢:画面下方两根长金线从远处向中间合拢,把一句话夹住,再微微推近;退场继续合到一条线,字被压没,线再收走 */
function Clamp({ kit, text, note, out }: Ctx) {
  const { t, V, W, H } = kit;
  const maxW = V ? W - 160 : W * 0.6;
  const { px, lines } = finFitLines(text, kit.title(V ? 70 : 78), maxW, 0.06, 2);
  const lh = px * 1.36;
  const tight = lines.length * lh + 40;
  const y0 = V ? 1270 : FIN_LOW_H - tight / 2 - (note ? 44 : 6);
  const k = eCam(prog(t, 0.1, 0.95));
  const crush = eCam(cl(out * 1.7));
  const gap = mix(tight + 260, tight, k) * (1 - crush);
  const lineW = 1 - eCam(cl(out * 2 - 1));
  const reveal = eOut(prog(t, 0.45, 0.6));
  const push = 1 + 0.045 * eCam(prog(t, 1.1, 6));
  return (
    <>
      <FinDim kit={kit}><div className="fin-scrim" style={{ left: 0, width: W, top: y0 - tight - 60, height: H - y0 + tight + 60, background: "linear-gradient(to top,rgba(5,6,9,.5) 56%,rgba(5,6,9,.26) 78%,transparent)", opacity: f2(cl(t / 0.5) * (1 - out)), transform: `translate(${-kit.ox}px,${-kit.oy}px)` }} /></FinDim>
      <div className="fin-drag" {...finDrag} style={{ left: 0, top: y0 - tight / 2, width: W, height: tight, transform: `scale(${push.toFixed(4)})` }}>
        {[-1, 1].map((s) => (
          <div key={s} style={{ position: "absolute", left: `${f2(50 - lineW * (V ? 44 : 37))}%`, width: `${f2(lineW * (V ? 88 : 74))}%`, top: tight / 2 + (s * gap) / 2 - 1, height: 2, background: `linear-gradient(90deg,transparent,${kit.line} 12%,${kit.line} 88%,transparent)`, boxShadow: `0 0 12px ${kit.line}66`, opacity: f2(cl(t / 0.3)) }} />
        ))}
        <div style={{ position: "absolute", left: 0, right: 0, top: (tight - gap) / 2, height: gap, overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: (gap - lines.length * lh) / 2, textAlign: "center", whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(reveal) }}>
            {lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${px}px/${f2(lh)}px ${kit.sans}`, letterSpacing: `${mix(0.2, 0.06, k).toFixed(3)}em`, color: kit.ink }}>{l}</div>)}
          </div>
        </div>
        {note && <div style={{ position: "absolute", left: 0, right: 0, top: tight + 12, textAlign: "center", whiteSpace: "nowrap", textShadow: FIN_SHADOW, font: `400 ${kit.item(24)}px ${kit.sans}`, letterSpacing: ".06em", color: "rgba(245,240,228,.76)", opacity: f2(cl((t - 1.3) / 0.4) * (1 - crush)) }}>{note}</div>}
      </div>
    </>
  );
}

/** 版式二 · 盖章:一方双线章框带着结论从上面砸下来,落定时冲出一圈细线;退场抬起变淡 */
function Stamp({ kit, text, note, stamp, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const pad = 36;
  const { px, lines } = finFitLines(text, kit.title(V ? 70 : 66), z.w - pad * 2 - 6, 0.04, 4);
  const lh = px * 1.34;
  const h = pad * 2 + (stamp ? 56 : 0) + lines.length * lh + (note ? 48 : 0);
  const w = Math.min(z.w, Math.max(...lines.map((l) => finTextW(l, px, 0.04)), finTextW(note, kit.item(24))) + pad * 2 + 10);
  const at = 0.25;
  const u = prog(t, at, 0.26);
  const fall = u * u * u;
  const scale = mix(1.7, 1, fall) + out * 0.14;
  const landed = t >= at + 0.26;
  const wave = prog(t, at + 0.26, 0.55);
  const tilt = kit.r("stamp-r", -3.2, -1.2) * z.dir;
  const nudge = landed ? Math.sin(prog(t, at + 0.26, 0.28) * Math.PI * 3) * (1 - prog(t, at + 0.26, 0.28)) * 5 : 0;
  const x = z.dir > 0 ? z.x : z.x + z.w - w;
  const frame = { position: "absolute" as const, inset: 0, border: `3px solid ${kit.line}`, outline: `1px solid ${kit.line}`, outlineOffset: -11 };
  return (
    <>
      <FinScrim kit={kit} opacity={0.6 * cl((t - at) / 0.3) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: x, top: V ? z.y + 30 : z.y + (z.h - h) / 2, width: w, height: h }}>
        {wave > 0 && wave < 1 && <div style={{ position: "absolute", inset: 0, border: `2px solid ${kit.line}`, opacity: f2((1 - wave) * 0.8), transform: `rotate(${f2(tilt)}deg) scale(${f2(1 + eOut(wave) * 0.22)})` }} />}
        <div style={{ position: "absolute", inset: 0, background: "rgba(8,9,13,.78)", opacity: f2(cl(u * 3) * (1 - out)), transform: `translateY(${f2(nudge)}px) rotate(${f2(tilt)}deg) scale(${f2(scale)})` }}>
          <div style={frame} />
          <div style={{ position: "absolute", inset: pad, whiteSpace: "nowrap", textAlign: z.align }}>
            {stamp && <div style={{ font: `${kit.zhWeight} ${kit.item(30)}px/56px ${kit.sans}`, letterSpacing: ".4em", color: kit.line }}>{stamp}</div>}
            {lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${px}px/${f2(lh)}px ${kit.sans}`, letterSpacing: ".04em", color: kit.ink }}>{l}</div>)}
            {note && <div style={{ font: `400 ${kit.item(24)}px/48px ${kit.sans}`, color: "rgba(245,240,228,.72)" }}>{note}</div>}
          </div>
        </div>
      </div>
    </>
  );
}

/** 版式三 · 方括号:一对大方括号从中线向两边撑开,字随之露出;退场再合上。比合拢版更窄,站在人一侧 */
function Bracket({ kit, text, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const inset = 52;
  const { px, lines } = finFitLines(text, kit.title(V ? 76 : 70), z.w - inset * 2, 0.05, 4);
  const boxW = Math.min(z.w, Math.max(...lines.map((l) => finTextW(l, px, 0.05)), finTextW(note, kit.item(24))) + inset * 2 + 8);
  const boxX = z.dir > 0 ? z.x : z.x + z.w - boxW;
  const lh = px * 1.36;
  const h = lines.length * lh + 70 + (note ? 46 : 0);
  const open = eCam(prog(t, 0.15, 0.95)) * (1 - eCam(cl(out * 1.5)));
  const half = (boxW / 2) * open;
  const brack = (s: -1 | 1) => {
    const x = boxW / 2 + s * half;
    return <path key={s} d={`M${f2(x - s * 30)} 0L${f2(x)} 0L${f2(x)} ${h}L${f2(x - s * 30)} ${h}`} fill="none" style={{ stroke: kit.line, strokeWidth: 3.5, filter: `drop-shadow(0 0 7px ${kit.line}88)` }} />;
  };
  return (
    <>
      <FinScrim kit={kit} opacity={0.8 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: boxX, top: V ? z.y + 30 : z.y + (z.h - h) / 2, width: boxW, height: h }}>
        <div style={{ position: "absolute", left: boxW / 2 - half, width: half * 2, top: 0, height: h, overflow: "hidden" }}>
          <div style={{ position: "absolute", left: half - boxW / 2 + inset, width: boxW - inset * 2, top: 35, whiteSpace: "nowrap", textShadow: FIN_SHADOW }}>
            {lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${px}px/${f2(lh)}px ${kit.sans}`, letterSpacing: ".05em", color: kit.ink }}>{l}</div>)}
            {note && <div style={{ font: `400 ${kit.item(24)}px/46px ${kit.sans}`, color: "rgba(245,240,228,.76)", opacity: f2(cl((t - 1.1) / 0.4)) }}>{note}</div>}
          </div>
        </div>
        <svg width={boxW} height={h} style={{ position: "absolute", overflow: "visible", opacity: f2(cl(t / 0.2) * (1 - cl(out * 3 - 2))) }}>{brack(-1)}{brack(1)}</svg>
      </div>
    </>
  );
}

const LAYOUTS = ["clamp", "stamp", "bracket"] as const;

/** 结论定调:不压脸。下方两线合拢、盖章、方括号撑开三种版式 */
function FinSeal({ params, playToken }: EffectProps<FinSealParams>) {
  const kit = useLinKit(params, playToken);
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, text: String(params.text ?? ""), note: String(params.note ?? ""), stamp: String(params.stamp ?? ""), out: kit.out(0.6) };
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "clamp" && <Clamp {...ctx} />}
      {layout === "stamp" && <Stamp {...ctx} />}
      {layout === "bracket" && <Bracket {...ctx} />}
    </FinOverlay>
  );
}

export const finSealDef: EffectDef<FinSealParams> = {
  id: "fin-seal",
  hideControls: ["material",  "panelShape",  "colorA",  "colorB",  "colorHi"],
  addedAt: "2026-11-01",
  name: "FinSeal",
  description: "结论定调 · 不压脸:下方两根金线合拢夹住一句话再推近、盖章砸下、方括号撑开三种版式",
  tags: ["塌缩收拢", "推近定格"],
  fn: "verdict",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { text: "贵不是问题,卖不动才是", note: "", stamp: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { stamp: "结论" },
  controls: [
    { key: "text", label: "结论", type: "text" },
    { key: "note", label: "补充小字(可空)", type: "text" },
    { key: "stamp", label: "章上的字(可空,盖章版式用)", type: "text" },
    ...finOverlayControls([{ label: "两线合拢", value: "clamp" }, { label: "盖章", value: "stamp" }, { label: "方括号", value: "bracket" }]),
  ],
  Component: FinSeal,
};

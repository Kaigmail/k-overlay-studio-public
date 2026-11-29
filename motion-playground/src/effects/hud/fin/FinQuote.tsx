import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinOverlay, FinScrim, cl, eCam, eOut, f2, finDrag, finEmph, finFit, finOverlayControls, finWrap, mix, prog, useLinKit, type FinKit, finCap,
} from "./kit";

export interface FinQuoteParams {
  text: string;
  emph: string;
  note: string;
  /** 念完这句要几秒,决定字亮起的快慢 */
  speakSec: number;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; text: string; emph: string; note: string; out: number; start: number; speak: number }

/** 版式一 · 暗字点亮:整段先以暗字摆好,念到哪亮到哪;强调词亮时换主色、微微放大 */
function Dimlit({ kit, text, emph, note, out, start, speak }: Ctx) {
  const { t, V, zone: z } = kit;
  const px = kit.title(V ? 72 : 62);
  const lines = finWrap(text, px, z.w, 0.04, emph);
  const marks = finEmph(lines.join(""), emph);
  const total = marks.length;
  const head = eCam(prog(t, start, speak)) * (total + 3);
  const lh = px * 1.42;
  const blockH = lines.length * lh;
  let idx = 0;
  return (
    <>
      <FinScrim kit={kit} opacity={cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: V ? z.y + 10 : z.y + (z.h - blockH) / 2, width: z.w, textAlign: z.align }}>
        {lines.map((line, n) => {
          const lift = eCam(cl(out * 1.6 - n * 0.1));
          return (
            <div key={n} style={{ font: `${kit.zhWeight} ${px}px/${lh}px ${kit.sans}`, letterSpacing: ".04em", whiteSpace: "nowrap", opacity: f2(cl(t / 0.45) * (1 - lift)), transform: `translateY(${f2(lift * -36)}px)` }}>
              {Array.from(line).map((c, i) => {
                const k = idx++;
                const lit = cl((head - k) / 3);
                const e = marks[k];
                return <span key={i} style={{ display: "inline-block", color: e && lit > 0.2 ? kit.hi : kit.ink, opacity: f2(mix(0.26, 1, lit)), transform: e ? `scale(${f2(1 + 0.08 * lit)})` : undefined, textShadow: e && lit > 0.2 ? `0 0 22px ${kit.hi}88,${FIN_SHADOW}` : FIN_SHADOW }}>{c}</span>;
              })}
            </div>
          );
        })}
        {note && <div style={{ font: `400 ${kit.item(26)}px ${kit.sans}`, letterSpacing: ".1em", color: kit.line, marginTop: 22, whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(cl((t - start - speak) / 0.5) * (1 - out)) }}>{note}</div>}
      </div>
    </>
  );
}

/** 版式二 · 拉页引语:一个大引号先落下,句子一行行从遮罩里升起,强调词下面划金线 */
function Pull({ kit, text, emph, note, out, start, speak }: Ctx) {
  const { t, V, zone: z } = kit;
  const px = kit.title(V ? 62 : 54);
  const lines = finWrap(text, px, z.w - 10, 0.02, emph);
  const marks = finEmph(lines.join(""), emph);
  const lh = px * 1.5;
  const q = eOut(prog(t, 0.1, 0.7));
  const each = speak / Math.max(1, lines.length);
  const blockH = lines.length * lh + 110;
  let idx = 0;
  return (
    <>
      <FinScrim kit={kit} opacity={0.8 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: V ? z.y : z.y + (z.h - blockH) / 2, width: z.w, textAlign: z.align, textShadow: FIN_SHADOW }}>
        <div style={{ font: `700 ${kit.title(170)}px/100px Georgia,"Songti SC",serif`, height: 100, color: kit.line, opacity: f2(q * (1 - out)), transform: `translateY(${f2((1 - q) * -50)}px)` }}>“</div>
        {lines.map((line, n) => {
          const at = start + n * each;
          const k = eCam(prog(t, at, 0.7));
          const close = eCam(cl(out * 1.6 - (lines.length - 1 - n) * 0.1));
          const chars = Array.from(line);
          const base = idx;
          idx += chars.length;
          return (
            <div key={n} style={{ height: lh, overflow: "hidden" }}>
              <div style={{ font: `${kit.zhWeight} ${px}px/${lh}px ${kit.sans}`, letterSpacing: ".02em", whiteSpace: "nowrap", color: kit.ink, transform: `translateY(${f2((1 - k - close) * 100)}%)` }}>
                {chars.map((c, i) => {
                  const e = marks[base + i];
                  if (!e) return <span key={i}>{c}</span>;
                  const u = eCam(prog(t, at + 0.35 + (i / chars.length) * each * 0.6, 0.3));
                  return <span key={i} style={{ color: u > 0.3 ? kit.hi : kit.ink, boxShadow: `inset 0 ${f2(-3 * u)}px 0 ${kit.line}` }}>{c}</span>;
                })}
              </div>
            </div>
          );
        })}
        {note && <div style={{ font: `500 ${kit.item(24)}px ${kit.num}`, letterSpacing: ".14em", color: kit.line, marginTop: 18, whiteSpace: "nowrap", opacity: f2(cl((t - start - speak) / 0.5) * (1 - out)) }}>— {note}</div>}
      </div>
    </>
  );
}

/** 版式三 · 分句长条:按标点切成几条错开的倾斜长条,逐条滑到前面,读过的退到后面压暗 */
function Strips({ kit, text, emph, note, out, start, speak }: Ctx) {
  const { t, V, zone: z } = kit;
  const clauses = (text.match(/[^,,。;;!!??、]+[,,。;;!!??、]*/g) ?? [text]).map((s) => s.trim()).filter(Boolean);
  const parts = finCap(clauses, 5, (_, rest) => rest.join(""));
  const each = speak / parts.length;
  const pos = parts.reduce((s, _, i) => s + (i ? eCam(prog(t, start + i * each - 0.1, 0.5)) : 0), 0);
  const rowH = Math.min(V ? 112 : 128, (z.h - 40) / parts.length - 14);
  const totalH = parts.length * (rowH + 14);
  return (
    <div className="fin-drag lin-3d" {...finDrag} style={{ left: z.x, top: V ? z.y + 20 : z.y + (z.h - totalH) / 2, width: z.w, height: totalH }}>
      <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `rotateY(${f2((V ? 0 : z.dir * 12) + kit.sway("str", 1))}deg) rotateZ(${f2(kit.r("str-z", -1.4, 1.4))}deg)` }}>
        {parts.map((p, i) => {
          const at = start + i * each;
          const k = eOut(prog(t, at - 0.2, 0.6));
          const lit = 1 - cl(Math.abs(i - pos));
          const leave = eCam(cl(out * 1.6 - i * 0.12));
          const inset = (i % 2 ? 1 : 0) * kit.r("str-in", 18, 46);
          const w = z.w - inset;
          const px = finFit(p, kit.title(V ? 58 : 44), w - 56, 0.03);
          const marks = finEmph(p, emph);
          return (
            <div key={i} data-fx-role="label" style={{
              ...kit.sheet(lit), position: "absolute", top: i * (rowH + 14), height: rowH, width: w, [z.dir > 0 ? "left" : "right"]: inset, boxSizing: "border-box", display: "flex", alignItems: "center", padding: "0 28px", whiteSpace: "nowrap",
              opacity: f2(cl(k * 2) * (i <= pos + 0.5 ? mix(0.5, 1, lit) : 0.5) * (1 - leave)),
              transform: `translateX(${f2(((1 - k) + leave) * -z.dir * (z.w * 0.8))}px) translateZ(${f2(lit * 44)}px)`,
            }}>
              <span style={{ font: `${kit.zhWeight} ${px}px ${kit.sans}`, letterSpacing: ".03em", color: kit.ink }}>
                {Array.from(p).map((c, n) => <span key={n} style={marks[n] ? { color: kit.hi } : undefined}>{c}</span>)}
              </span>
            </div>
          );
        })}
      </div>
      {note && <div style={{ position: "absolute", top: totalH + 8, [z.align]: 0, font: `400 ${kit.item(24)}px ${kit.sans}`, color: kit.line, whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(cl((t - start - speak) / 0.5) * (1 - out)) } as React.CSSProperties}>{note}</div>}
    </div>
  );
}

const LAYOUTS = ["dimlit", "pull", "strips"] as const;

/** 金句:人留在画面里,句子站在人的一侧,跟着念逐步亮起 */
function FinQuote({ params, playToken }: EffectProps<FinQuoteParams>) {
  const kit = useLinKit(params, playToken);
  const { D } = kit;
  const out = kit.out(0.6);
  const start = 0.45;
  const wanted = Math.max(0.5, Number(params.speakSec) || 3.5);
  const speak = Number.isFinite(D) ? Math.min(wanted, Math.max(0.6, D - start - 1)) : wanted;
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, text: String(params.text ?? ""), emph: String(params.emph ?? ""), note: String(params.note ?? ""), out, start, speak };
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "dimlit" && <Dimlit {...ctx} />}
      {layout === "pull" && <Pull {...ctx} />}
      {layout === "strips" && <Strips {...ctx} />}
    </FinOverlay>
  );
}

export const finQuoteDef: EffectDef<FinQuoteParams> = {
  id: "fin-quote",
  hideControls: ["colorB"],
  addedAt: "2026-11-01",
  name: "FinQuote",
  description: "金句 · 叠在人一侧不压脸:暗字随念点亮、拉页引语(一行行升起,强调词划金线)、分句长条(逐条滑到前面)三种版式",
  tags: ["扫过点亮", "逐条落位"],
  fn: "quote",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { text: "市场从不缺故事,缺的是看懂故事的耐心", emph: "", note: "", speakSec: 3.5, ...FIN_OVERLAY_DEFAULTS },
  demo: { emph: "耐心" },
  controls: [
    { key: "text", label: "金句", type: "textarea", rows: 3 },
    { key: "emph", label: "强调的词(可空,多个用逗号隔开)", type: "text" },
    { key: "note", label: "出处(可空)", type: "text" },
    { key: "speakSec", label: "念完要几秒", type: "range", min: 1, max: 15, step: 0.5, unit: "秒" },
    ...finOverlayControls([{ label: "暗字点亮", value: "dimlit" }, { label: "拉页引语", value: "pull" }, { label: "分句长条", value: "strips" }]),
  ],
  Component: FinQuote,
};

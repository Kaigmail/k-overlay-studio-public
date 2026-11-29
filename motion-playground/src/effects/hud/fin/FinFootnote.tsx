import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_LOW_H, FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinDim, FinOverlay, FinScrim, cl, eBack, eCam, eOut, f2, finDrag, finFit, finFitLines, finOverlayControls, finTextW, mix, prog, useLinKit, type FinKit,
} from "./kit";

export interface FinFootnoteParams {
  /** 底部释义 */
  text: string;
  /** 带上标的那个词 */
  title: string;
  note: string;
  /** 上标号 */
  no: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; word: string; text: string; note: string; no: string; out: number }

const INK2 = "rgba(245,240,228,.95)";
const finSup = (px: number) => Math.round(px * 0.5);

/** 词和它的上标:上标弹出后微微回弹,word 留空时只有上标 */
function Word({ kit, word, no, px, k, supAt }: { kit: FinKit; word: string; no: string; px: number; k: number; supAt: number }) {
  const s = eBack(prog(kit.t, supAt, 0.45));
  const sp = finSup(px);
  return (
    <div style={{ whiteSpace: "nowrap", opacity: f2(cl(k * 2)), transform: `translateY(${f2((1 - k) * 22)}px)` }}>
      <span style={{ font: `${kit.zhWeight} ${px}px/1.2 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink }}>{word}</span>
      {no.trim() && <span style={{ display: "inline-block", verticalAlign: "top", marginLeft: 8, marginTop: 2, width: sp, height: sp, borderRadius: sp, textAlign: "center", background: kit.line, font: `${kit.numWeight} ${Math.round(sp * 0.68)}px/${sp}px ${kit.num}`, color: "#0c0d11", textShadow: "none", transformOrigin: "0 100%", transform: `scale(${f2(Math.max(0, s))})`, boxShadow: `0 0 16px ${kit.line}99,0 3px 10px rgba(0,0,0,.5)` }}>{no}</span>}
    </div>
  );
}

/** 版式一 · 垂线:词在上,金线从上标垂直落下,线走到底,释义在小短线下出现。线走完之前下面是空的 */
function Drop({ kit, word, text, note, no, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const w = V ? 800 : z.w;
  const px = finFit(word, kit.title(V ? 84 : 72), w - 60, 0.06);
  const wordW = finTextW(word, px, 0.06);
  const sp = finSup(px);
  const x = z.dir > 0 ? wordW + 8 + sp / 2 : z.w - sp / 2;
  const yTop = px * 1.2;
  const fall = V ? 96 : 210;
  const body = finFitLines(text, kit.item(V ? 40 : 36), w - 20, 0, V ? 2 : 4);
  const lh = body.px * 1.55;
  const h = yTop + fall + 24 + body.lines.length * lh + (note ? 44 : 0);
  const drop = eCam(prog(t, 0.65, 0.65)) * (1 - eCam(cl(out * 2 - 1)));
  const top = V ? z.y : z.y + (z.h - h) / 2;
  const land = yTop + fall;
  const lx = Math.min(x, w - 2);
  return (
    <>
      <FinScrim kit={kit} opacity={0.72 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top, width: z.w, height: h, textShadow: FIN_SHADOW, textAlign: z.align }}>
        <Word kit={kit} word={word} no={no} px={px} k={eOut(prog(t, 0.05, 0.6)) * (1 - eCam(cl(out * 2)))} supAt={0.45} />
        <div style={{ position: "absolute", left: lx, top: yTop - 8, width: 2, height: (fall + 8) * drop, background: kit.line, boxShadow: `0 0 8px ${kit.line}88` }} />
        <div style={{ position: "absolute", left: lx - 3.5, top: yTop - 8 + (fall + 8) * drop - 4, width: 8, height: 8, borderRadius: 8, background: kit.line, opacity: f2(drop > 0.02 ? 1 : 0), boxShadow: `0 0 12px ${kit.line}` }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: land + 24, whiteSpace: "nowrap" }}>
          {body.lines.map((l, i) => {
            const k = eOut(prog(t, 1.15 + i * 0.1, 0.55)) * (1 - eCam(cl(out * 2)));
            return <div key={i} style={{ font: `400 ${body.px}px/${f2(lh)}px ${kit.sans}`, color: INK2, opacity: f2(k), transform: `translateY(${f2((1 - k) * 12)}px)` }}>{l}</div>;
          })}
          {note && <div style={{ font: `400 ${kit.item(23)}px/44px ${kit.sans}`, color: "rgba(245,240,228,.66)", opacity: f2(cl((t - 1.5) / 0.4) * (1 - out)) }}>{note}</div>}
        </div>
      </div>
    </>
  );
}

/** 版式二 · 页脚:词站在人的一侧,金线下行再折向画面另一头,铺成书页的脚注线,释义排在线下。人胸前以下才有东西 */
function Foot({ kit, word, text, note, no, out }: Ctx) {
  const { t, V, W, zone: z } = kit;
  const barW = V ? W - 128 : W * 0.62;
  const barX = V ? 64 : z.dir > 0 ? z.x : W - 72 - barW;
  const body = finFitLines(text, kit.item(V ? 38 : 34), barW - 10, 0, 2);
  const lh = body.px * 1.5;
  const bodyH = body.lines.length * lh + (note ? 40 : 0);
  const barY = V ? 1550 - bodyH - 18 : FIN_LOW_H - bodyH - 18;
  const px = finFit(word, kit.title(V ? 76 : 66), V ? 760 : z.w - 50, 0.06);
  const wordW = finTextW(word, px, 0.06);
  const sp = finSup(px);
  const wordY = V ? barY - px * 1.2 - 96 : barY - px * 1.2 - 180;
  const wordX = V ? 64 : z.x + (z.dir > 0 ? 0 : z.w - wordW - 8 - sp);
  const supX = wordX + wordW + 8 + sp / 2;
  const yStart = wordY + px * 1.2 - 6;
  const vH = barY - yStart;
  const hLen = z.dir > 0 || V ? barX + barW - supX : supX - barX; // 折后走的长度
  const total = vH + hLen;
  const p = eCam(prog(t, 0.65, 0.95)) * (1 - eCam(cl(out * 2 - 1)));
  const d = `M${f2(supX)} ${f2(yStart)}V${f2(barY)}${z.dir > 0 || V ? `H${f2(barX + barW)}` : `H${f2(barX)}`}`;
  // 另一半脚注线:折点到版心起点那段,短,晚一点长出来
  const back = cl((p * total - vH) / (hLen * 0.4));
  const backLen = Math.abs(supX - (z.dir > 0 || V ? barX : barX + barW));
  const fade = 1 - eCam(cl(out * 2));
  return (
    <>
      <FinDim kit={kit}><div className="fin-scrim" style={{ left: 0, width: W, top: wordY - 90, height: kit.H - wordY + 90, background: "linear-gradient(to top,rgba(5,6,9,.5) 50%,rgba(5,6,9,.26) 76%,transparent)", opacity: f2(cl(t / 0.5) * (1 - out)), transform: `translate(${-kit.ox}px,${-kit.oy}px)` }} /></FinDim>
      <div className="fin-drag" {...finDrag} style={{ left: 0, top: 0, width: 1, height: 1, textShadow: FIN_SHADOW }}>
        <div style={{ position: "absolute", left: wordX, top: wordY }}><Word kit={kit} word={word} no={no} px={px} k={eOut(prog(t, 0.05, 0.6)) * fade} supAt={0.45} /></div>
        <svg width={W} height={kit.H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
          <path d={d} fill="none" pathLength={1} style={{ stroke: kit.line, strokeWidth: 2, strokeDasharray: 1, strokeDashoffset: f2(1 - p), filter: `drop-shadow(0 0 5px ${kit.line}88)` }} />
          <rect x={z.dir > 0 || V ? supX - backLen * back : supX} y={barY - 1} width={backLen * back} height={2} style={{ fill: kit.line }} />
        </svg>
        <div style={{ position: "absolute", left: barX, top: barY + 16, width: barW, whiteSpace: "nowrap", opacity: f2(fade) }}>
          {body.lines.map((l, i) => {
            const k = eOut(prog(t, 1.35 + i * 0.1, 0.5));
            return <div key={i} style={{ height: lh, overflow: "hidden" }}><div style={{ font: `400 ${body.px}px/${f2(lh)}px ${kit.sans}`, color: INK2, transform: `translateY(${f2((1 - k) * 100)}%)` }}>{l}</div></div>;
          })}
          {note && <div style={{ font: `400 ${kit.item(23)}px/40px ${kit.sans}`, color: "rgba(245,240,228,.66)", opacity: f2(cl((t - 1.7) / 0.4)) }}>{note}</div>}
        </div>
      </div>
    </>
  );
}

/** 版式三 · 巨号收缩:一个空心大号数字先占住这块地方,接着缩成词旁的小上标,原地留下淡淡的影子;一条弧线从上标绕到释义 */
function Shrink({ kit, word, text, note, no, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const w = V ? 800 : z.w;
  const big = V ? 300 : 400;
  const px = finFit(word, kit.title(V ? 72 : 64), w - 90, 0.06);
  const wordW = finTextW(word, px, 0.06);
  const sp = finSup(px);
  const body = finFitLines(text, kit.item(V ? 40 : 36), w - 64, 0, V ? 3 : 5);
  const lh = body.px * 1.55;
  const gap = V ? 30 : 56;
  const h = px * 1.2 + gap + body.lines.length * lh + (note ? 44 : 0);
  const top = V ? z.y + 40 : z.y + (z.h - h) / 2;
  const u = eCam(prog(t, 0.5, 0.75));
  const pop = eBack(prog(t, 0.02, 0.5));
  const supX = wordW + 8 + sp / 2, supY = 2 + sp / 2;
  const gx = V ? w - big * 0.45 : w * 0.56, gy = h * 0.42; // 巨号的中心
  const fade = 1 - eCam(cl(out * 2));
  const arc = eCam(prog(t, 1.2, 0.6)) * (1 - eCam(cl(out * 2 - 1)));
  const ex = 26, ey = px * 1.2 + gap - 6;
  const rx = Math.min(w - 4, supX + sp / 2 + 36);
  return (
    <>
      <FinScrim kit={kit} opacity={0.72 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.dir > 0 ? z.x : z.x + z.w - w, top, width: w, height: h, textShadow: FIN_SHADOW }}>
        <div style={{ position: "absolute", left: gx, top: gy, transform: "translate(-50%,-50%)", font: `800 ${big}px/1 ${kit.num}`, color: "transparent", WebkitTextStroke: `2px ${kit.line}`, opacity: f2(mix(0.95, 0.42, u) * cl(pop) * fade), textShadow: "none", scale: f2(pop) }}>{no}</div>
        <div style={{ position: "absolute", left: 0, top: 0 }}><Word kit={kit} word={word} no={u > 0.92 ? no : " "} px={px} k={eOut(prog(t, 0.55, 0.6)) * fade} supAt={0.95} /></div>
        {u > 0.02 && u <= 0.92 && <div style={{ position: "absolute", left: mix(gx, supX, u), top: mix(gy, supY, u), transform: "translate(-50%,-50%)", font: `${kit.numWeight} ${f2(mix(big, sp, u))}px/1 ${kit.num}`, color: kit.line, opacity: f2(cl(u * 3)) }}>{no}</div>}
        <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
          <path d={`M${f2(supX + sp / 2)} ${f2(supY)}H${f2(rx - 14)}Q${f2(rx)} ${f2(supY)},${f2(rx)} ${f2(supY + 14)}V${f2(ey - 14)}Q${f2(rx)} ${f2(ey)},${f2(rx - 14)} ${f2(ey)}H${f2(ex - 26)}`} fill="none" pathLength={1} style={{ stroke: kit.line, strokeWidth: 2, strokeDasharray: 1, strokeDashoffset: f2(1 - arc) }} />
        </svg>
        <div style={{ position: "absolute", left: 0, top: px * 1.2 + gap + 8, whiteSpace: "nowrap" }}>
          {body.lines.map((l, i) => {
            const k = eOut(prog(t, 1.55 + i * 0.1, 0.5)) * fade;
            return <div key={i} style={{ font: `400 ${body.px}px/${f2(lh)}px ${kit.sans}`, color: INK2, opacity: f2(k), transform: `translateX(${f2((1 - k) * 18)}px)` }}>{l}</div>;
          })}
          {note && <div style={{ font: `400 ${kit.item(23)}px/44px ${kit.sans}`, color: "rgba(245,240,228,.66)", opacity: f2(cl((t - 1.9) / 0.4) * fade) }}>{note}</div>}
        </div>
      </div>
    </>
  );
}

const LAYOUTS = ["shrink", "foot", "drop"] as const;

/** 旁注:词旁一个小上标,细线把它连到释义 */
function FinFootnote({ params, playToken }: EffectProps<FinFootnoteParams>) {
  const kit = useLinKit(params, playToken);
  const ctx: Ctx = { kit, word: String(params.title ?? "").trim(), text: String(params.text ?? ""), note: String(params.note ?? ""), no: String(params.no ?? "").trim() || "1", out: kit.out(0.6) };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "drop" && <Drop {...ctx} />}
      {layout === "foot" && <Foot {...ctx} />}
      {layout === "shrink" && <Shrink {...ctx} />}
    </FinOverlay>
  );
}

export const finFootnoteDef: EffectDef<FinFootnoteParams> = {
  id: "fin-footnote",
  hideControls: ["material",  "panelShape",  "seed",  "colorA",  "colorB",  "colorHi"],
  addedAt: "2026-11-01",
  name: "FinFootnote",
  description: "术语与旁注 · 上标加细线连到释义,不压脸:巨号收缩(空心大数字缩成词旁上标,弧线绕到释义)、页脚(金线折成书页脚注线)、垂线(从上标垂直落到释义)三种版式",
  tags: ["生长描画", "逐条落位"],
  fn: "term",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { text: "只算买了就不退的那部分,退货和优惠券都扣掉", title: "", note: "", no: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { title: "净销售额", no: "1" },
  controls: [
    { key: "title", label: "带上标的词(可空)", type: "text" },
    { key: "text", label: "释义", type: "textarea", rows: 3 },
    { key: "no", label: "上标号(空时为 1)", type: "text" },
    { key: "note", label: "补充小字,比如出处(可空)", type: "text" },
    ...finOverlayControls([{ label: "巨号收缩", value: "shrink" }, { label: "页脚", value: "foot" }, { label: "垂线", value: "drop" }]),
  ],
  Component: FinFootnote,
};

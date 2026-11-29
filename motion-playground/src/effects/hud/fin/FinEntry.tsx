import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinDim, FinOverlay, FinScrim, cl, eBack, eCam, eOut, f2, finDrag, finFit, finFitLines, finOverlayControls, prog, useLinKit, type FinKit,
} from "./kit";

export interface FinEntryParams {
  /** 解释或那句旁注 */
  text: string;
  /** 术语 */
  title: string;
  /** 术语的英文小字 */
  en: string;
  note: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; term: string; en: string; text: string; note: string; out: number }

/** 只压一个角:术语牌很小,不值得压暗半边画面 */
function CornerShade({ kit, a }: { kit: FinKit; a: number }) {
  const { zone: z, H, V } = kit;
  if (V) return <FinScrim kit={kit} opacity={0.72 * a} />;
  const at = z.dir > 0 ? "0% 0%" : "100% 0%";
  return <FinDim kit={kit}><div className="fin-scrim" style={{ left: z.dir > 0 ? 0 : z.x - 170, top: 0, width: z.w + 242, height: H * 0.68, opacity: f2(a), transform: `translate(${-kit.ox}px,${-kit.oy}px)`, background: `radial-gradient(ellipse 100% 100% at ${at},rgba(5,6,9,.66) 38%,rgba(5,6,9,.3) 68%,transparent)` }} /></FinDim>;
}

/** 版式一 · 竖线词条:一根金线从上往下落,词条从线后面抽出来,像词典翻到这一条;退场缩回线后,线再收走 */
function Rule({ kit, term, en, text, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const w = V ? 800 : z.w - 30;
  const tp = finFit(term, kit.title(V ? 84 : 72), w, 0.08);
  const body = finFitLines(text, kit.item(V ? 38 : 32), w, 0.01, 4);
  const lh = body.px * 1.55;
  const h = tp * 1.3 + (en ? 40 : 0) + 34 + body.lines.length * lh + (note ? 48 : 0);
  const grow = eCam(prog(t, 0.05, 0.6)) * (1 - eCam(cl(out * 2 - 1)));
  const wipe = eOut(prog(t, 0.4, 0.75)) * (1 - eCam(cl(out * 2)));
  const left = z.dir > 0 ? 0 : z.w - 2;
  const rise = (d: number) => eOut(prog(t, d, 0.6));
  return (
    <div className="fin-drag" {...finDrag} style={{ left: z.x, top: z.y + (V ? 40 : 0), width: z.w, height: h, textShadow: FIN_SHADOW }}>
      <div style={{ position: "absolute", left, top: 0, width: 2, height: h * grow, background: kit.line, boxShadow: `0 0 10px ${kit.line}88` }} />
      <div style={{ position: "absolute", left: z.dir > 0 ? 30 : 0, width: z.w - 30, top: 0, height: h, overflow: "hidden" }}>
        <div style={{ whiteSpace: "nowrap", textAlign: z.align, transform: `translateX(${f2((1 - wipe) * -z.dir * 105)}%)` }}>
          <div style={{ font: `${kit.zhWeight} ${tp}px/1.3 ${kit.sans}`, letterSpacing: ".08em", color: kit.ink }}>{term}</div>
          {en && <div style={{ font: `500 ${kit.item(22)}px/40px ${kit.num}`, letterSpacing: ".26em", color: kit.line, textTransform: "uppercase" }}>{en}</div>}
          <div style={{ height: 34 }} />
          {body.lines.map((l, i) => <div key={i} style={{ font: `400 ${body.px}px/${f2(lh)}px ${kit.sans}`, color: "rgba(245,240,228,.92)", opacity: f2(rise(0.8 + i * 0.1)) }}>{l}</div>)}
          {note && <div style={{ font: `400 ${kit.item(24)}px/48px ${kit.sans}`, color: "rgba(245,240,228,.68)", opacity: f2(rise(1.2)) }}>{note}</div>}
        </div>
      </div>
    </div>
  );
}

/** 版式二 · 折角牌:金线从画面边缘伸过来,牌以线头为合页翻开,右上一个折角;退场合上,线退回边外 */
function Flap({ kit, term, en, text, note, out }: Ctx) {
  const { t, V, W, zone: z } = kit;
  const w = V ? 700 : Math.min(z.w - 34, 470);
  const pad = 34;
  const tp = finFit(term, kit.title(V ? 62 : 52), w - pad * 2 - 40, 0.05);
  const body = finFitLines(text, kit.item(V ? 34 : 29), w - pad * 2, 0, 4);
  const lh = body.px * 1.5;
  const h = 56 + tp * 1.25 + (en ? 30 : 0) + 18 + body.lines.length * lh + (note ? 40 : 0);
  const reach = eCam(prog(t, 0.05, 0.5)) * (1 - eCam(cl(out * 2 - 1)));
  const open = eBack(prog(t, 0.42, 0.8)) * (1 - eCam(cl(out * 2)));
  const hx = z.dir > 0 ? 0 : w; // 合页在靠画面边的一侧
  const edge = z.dir > 0 ? z.x : W - z.x - w;
  return (
    <div className="fin-drag lin-3d" {...finDrag} style={{ left: z.dir > 0 ? z.x + 34 : z.x + z.w - 34 - w, top: z.y + (V ? 64 : 12), width: w, height: h, perspectiveOrigin: z.dir > 0 ? "0% 50%" : "100% 50%" }}>
      <div style={{ position: "absolute", top: 40, height: 2, width: (edge + 34) * reach, [z.dir > 0 ? "right" : "left"]: w, background: kit.line, boxShadow: `0 0 10px ${kit.line}88` }} />
      <div style={{ position: "absolute", inset: 0, transformOrigin: `${hx}px 40px`, opacity: f2(cl(open * 6)), transform: `rotateY(${f2(z.dir * ((1 - open) * 88 + (V ? 0 : 7) + kit.sway("flap", 0.8)))}deg) rotateZ(${f2(kit.r("flap-z", -1.4, 1.4))}deg)` }}>
        <div data-fx-role="label" style={{ ...kit.sheet(1), position: "absolute", inset: 0, boxSizing: "border-box", padding: `28px ${pad}px`, whiteSpace: "nowrap", clipPath: "polygon(0 0,calc(100% - 44px) 0,100% 44px,100% 100%,0 100%)" }}>
          <div style={{ font: `${kit.zhWeight} ${tp}px/1.25 ${kit.sans}`, letterSpacing: ".05em", color: kit.ink }}>{term}</div>
          {en && <div style={{ font: `500 ${kit.item(18)}px/30px ${kit.num}`, letterSpacing: ".24em", color: kit.line, textTransform: "uppercase" }}>{en}</div>}
          <div style={{ height: 18 }} />
          {body.lines.map((l, i) => <div key={i} style={{ font: `400 ${body.px}px/${f2(lh)}px ${kit.sans}`, color: "rgba(245,240,228,.9)" }}>{l}</div>)}
          {note && <div style={{ font: `400 ${kit.item(22)}px/40px ${kit.sans}`, color: "rgba(245,240,228,.62)" }}>{note}</div>}
        </div>
        <div style={{ position: "absolute", right: 0, top: 0, width: 44, height: 44, background: `linear-gradient(225deg,transparent 50%,${kit.line} 50%)`, boxShadow: "-5px 6px 12px rgba(0,0,0,.45)" }} />
      </div>
    </div>
  );
}

/** 版式三 · 竖排条目:术语竖着立在画面边,一字一字升起;解释横写在旁边,像书页边的批注 */
function Column({ kit, term, en, text, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const chars = Array.from(term);
  const hMax = V ? 400 : 480;
  const cell = Math.min(kit.title(V ? 92 : 84), Math.floor(hMax / Math.max(1, chars.length)));
  const colW = cell + (en ? 40 : 0) + 26;
  const tw = V ? 800 - colW : z.w - colW;
  const body = finFitLines(text, kit.item(V ? 36 : 30), tw, 0, V ? 6 : 8);
  const lh = body.px * 1.6;
  const h = Math.max(chars.length * cell, body.lines.length * lh + (note ? 54 : 0));
  const fall = eCam(cl(out * 1.5));
  const gold = eCam(prog(t, 0.2 + chars.length * 0.08, 0.5)) * (1 - fall);
  const onRight = z.dir < 0;
  const x0 = onRight ? z.w - cell : 0;
  return (
    <div className="fin-drag" {...finDrag} style={{ left: z.x, top: z.y + (V ? 40 : 8), width: z.w, height: h, textShadow: FIN_SHADOW }}>
      {chars.map((c, i) => {
        const k = eBack(prog(t, 0.08 + i * 0.08, 0.55));
        return (
          <div key={i} style={{ position: "absolute", left: x0, top: i * cell, width: cell, height: cell, overflow: "hidden", textAlign: "center" }}>
            <div style={{ font: `${kit.zhWeight} ${f2(cell * 0.94)}px/${cell}px ${kit.sans}`, color: kit.ink, transform: `translateY(${f2((1 - k) * 100 + eCam(cl(out * 2 - (chars.length - i) * 0.1)) * 100)}%)` }}>{c}</div>
          </div>
        );
      })}
      {en && <div style={{ position: "absolute", top: 4, [onRight ? "right" : "left"]: cell + 8, writingMode: "vertical-rl", font: `500 ${kit.item(18)}px ${kit.num}`, letterSpacing: ".3em", color: kit.line, whiteSpace: "nowrap", textTransform: "uppercase", opacity: f2(gold) }}>{en}</div>}
      <div style={{ position: "absolute", top: 0, [onRight ? "right" : "left"]: colW - 2, width: 2, height: h * gold, background: kit.line, opacity: 0.8 }} />
      <div style={{ position: "absolute", top: 0, [onRight ? "right" : "left"]: colW + 22, whiteSpace: "nowrap", textAlign: z.align }}>
        {body.lines.map((l, i) => {
          const k = eOut(prog(t, 0.5 + chars.length * 0.08 + i * 0.1, 0.6));
          return <div key={i} style={{ font: `400 ${body.px}px/${f2(lh)}px ${kit.sans}`, color: "rgba(245,240,228,.93)", opacity: f2(k * (1 - fall)), transform: `translateX(${f2((1 - k) * -z.dir * 26)}px)` }}>{l}</div>;
        })}
        {note && <div style={{ font: `400 ${kit.item(24)}px/54px ${kit.sans}`, color: "rgba(245,240,228,.66)", opacity: f2(cl((t - 1.4) / 0.4) * (1 - fall)) }}>{note}</div>}
      </div>
    </div>
  );
}

const LAYOUTS = ["rule", "flap", "column"] as const;

/** 术语:小块词条贴在画面一角。没写术语时用一个「注」字领起 */
function FinEntry({ params, playToken }: EffectProps<FinEntryParams>) {
  const kit = useLinKit(params, playToken);
  const title = String(params.title ?? "").trim();
  const ctx: Ctx = { kit, term: title || "※", en: String(params.en ?? "").trim(), text: String(params.text ?? ""), note: String(params.note ?? ""), out: kit.out(0.6) };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinOverlay kit={kit} params={params}>
      <CornerShade kit={kit} a={cl(kit.t / 0.5) * (1 - ctx.out)} />
      {layout === "rule" && <Rule {...ctx} />}
      {layout === "flap" && <Flap {...ctx} />}
      {layout === "column" && <Column {...ctx} />}
    </FinOverlay>
  );
}

export const finEntryDef: EffectDef<FinEntryParams> = {
  id: "fin-entry",
  hideControls: ["colorB",  "colorHi"],
  addedAt: "2026-11-01",
  name: "FinEntry",
  description: "术语与旁注 · 贴在画面一角不压脸:竖线词条(词条从金线后抽出)、折角牌(金线伸来,牌以线头为合页翻开)、竖排条目(术语竖立一字字升起,解释横写在旁)三种版式",
  tags: ["扫过点亮", "逐条落位"],
  fn: "term",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { text: "卖出一件东西,扣掉成本后留下的钱占售价的比例", title: "", en: "", note: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { title: "毛利率" },
  controls: [
    { key: "title", label: "术语(可空,空时用「注」字领起)", type: "text" },
    { key: "en", label: "英文小字(可空)", type: "text" },
    { key: "text", label: "解释或旁注", type: "textarea", rows: 3 },
    { key: "note", label: "补充小字(可空)", type: "text" },
    ...finOverlayControls([{ label: "折角牌", value: "flap" }, { label: "竖线词条", value: "rule" }, { label: "竖排条目", value: "column" }]),
  ],
  Component: FinEntry,
};

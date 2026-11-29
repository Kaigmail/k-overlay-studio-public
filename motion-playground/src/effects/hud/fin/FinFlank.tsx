import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinDim, FinOverlay, cl, eCam, eOut, f2, finDrag, finFit, finOverlayControls, finRows, finTextW, prog, useLinKit, type FinKit,
} from "./kit";

export interface FinFlankParams {
  items: string;
  note: string;
  holdSec: number;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Slot { word: string; on: number; off: number; side: 0 | 1 }
interface Ctx { kit: FinKit; slots: Slot[]; words: string[]; note: string; out: number }

/** 两边压暗:只压左右(竖版压下半),中间的人不变暗 */
function Edges({ kit, opacity }: { kit: FinKit; opacity: number }) {
  const { W, H, V } = kit;
  const shift = `translate(${-kit.ox}px,${-kit.oy}px)`;
  if (V) return <FinDim kit={kit}><div className="fin-scrim" style={{ left: 0, width: W, top: 980, height: H - 980, background: "linear-gradient(to top,rgba(5,6,9,.5) 62%,rgba(5,6,9,.26) 82%,transparent)", opacity: f2(opacity), transform: shift }} /></FinDim>;
  return <FinDim kit={kit}><div className="fin-scrim" style={{ inset: 0, background: "linear-gradient(90deg,rgba(5,6,9,.66),rgba(5,6,9,.42) 20%,transparent 37%,transparent 63%,rgba(5,6,9,.42) 80%,rgba(5,6,9,.66))", opacity: f2(opacity), transform: shift }} /></FinDim>;
}

/** 版式一 · 夹人:两个大词分在人的两侧,从靠外的遮罩里抽向人;后面一层空心大字慢慢反向飘,有前后层差 */
function Sides({ kit, slots, note, out }: Ctx) {
  const { t, V, W } = kit;
  const boxW = V ? W - 130 : Math.round(W * 0.3);
  return (
    <>
      <Edges kit={kit} opacity={cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: 0, top: 0, width: V ? W : boxW + 70, height: V ? 1500 : kit.H }}>
        {slots.map((s, i) => {
          const px = finFit(s.word, kit.title(V ? 200 : 190), boxW, 0.02);
          const k = eOut(prog(t, s.on, 0.75)) * (1 - eCam(prog(t, s.off - 0.4, 0.4)));
          const seen = t >= s.on && t < s.off;
          if (!seen) return null;
          const onRight = s.side === 1;
          const x = V ? (onRight ? W - 64 - boxW : 64) : onRight ? W - 70 - boxW : 70;
          const y = V ? (onRight ? 1265 : 1020) : onRight ? kit.H * 0.54 : kit.H * 0.27;
          const h = px * 1.26;
          const dir = onRight ? 1 : -1;
          const drift = (t - s.on) * 9 * -dir;
          return (
            <div key={i} data-fx-role="label" style={{ position: "absolute", left: x, top: y, width: boxW, height: h, textAlign: onRight ? "right" : "left" }}>
              <div style={{ position: "absolute", [onRight ? "right" : "left"]: 0, top: -px * 0.34, whiteSpace: "nowrap", font: `${kit.zhWeight} ${finFit(s.word, Math.round(px * 1.5), boxW * 1.25)}px/1.2 ${kit.sans}`, color: "transparent", WebkitTextStroke: `1.5px ${kit.line}`, opacity: f2(0.42 * k), transform: `translateX(${f2(drift + (1 - k) * dir * 90)}px)` }}>{s.word}</div>
              <div style={{ position: "absolute", inset: "0 -30px", overflow: "hidden" }}>
                <div style={{ position: "absolute", [onRight ? "right" : "left"]: 30, whiteSpace: "nowrap", font: `${kit.zhWeight} ${px}px/${f2(h)}px ${kit.sans}`, letterSpacing: ".02em", color: kit.ink, textShadow: FIN_SHADOW, transform: `translateX(${f2((1 - k) * dir * 104)}%)` }}>{s.word}</div>
              </div>
            </div>
          );
        })}
        {note && <div style={{ position: "absolute", left: V ? 64 : 70, top: V ? 1490 : kit.H - 130, whiteSpace: "nowrap", textShadow: FIN_SHADOW, font: `400 ${kit.item(26)}px ${kit.sans}`, letterSpacing: ".06em", color: "rgba(245,240,228,.8)", opacity: f2(cl((t - 1) / 0.5) * (1 - out)) }}>{note}</div>}
      </div>
    </>
  );
}

/** 版式二 · 对开竖排:贴着画面两边各立一列竖字,左列从下往上升、右列从上往下落,细金线反向生长 */
function Columns({ kit, slots, note, out }: Ctx) {
  const { t, V, W, H } = kit;
  const top = V ? 1100 : 96;
  const span = V ? 450 : H - 192;
  return (
    <>
      <Edges kit={kit} opacity={0.85 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: 0, top, width: W, height: span, pointerEvents: "none" }}>
        {slots.map((s, i) => {
          if (t < s.on || t >= s.off) return null;
          const chars = Array.from(s.word);
          const px = Math.min(kit.title(V ? 124 : 170), Math.floor(span / (chars.length * 1.12)));
          const step = px * 1.12;
          const k = eCam(prog(t, s.on, 0.8));
          const leave = eCam(prog(t, s.off - 0.45, 0.45));
          const right = s.side === 1;
          const x = right ? W - 56 - px : 56;
          const y = right ? 0 : span - chars.length * step;
          const from = (right ? -1 : 1) * (chars.length * step + 30);
          const rule = k * (1 - leave);
          return (
            <div key={i}>
              <div style={{ position: "absolute", left: x, top: y, width: px, height: chars.length * step, overflow: "hidden", textShadow: FIN_SHADOW }}>
                <div style={{ transform: `translateY(${f2(from * (1 - k) - from * leave)}px)` }}>
                  {chars.map((c, n) => <div key={n} style={{ height: step, textAlign: "center", font: `${kit.zhWeight} ${px}px/${f2(step)}px ${kit.sans}`, color: kit.ink }}>{c}</div>)}
                </div>
              </div>
              <div style={{ position: "absolute", left: right ? x - 20 : x + px + 18, width: 2, background: kit.line, height: span * rule, [right ? "bottom" : "top"]: 0 }} />
            </div>
          );
        })}
        {note && <div style={{ position: "absolute", left: 0, right: 0, top: V ? span - 44 : span - 36, textAlign: "center", whiteSpace: "nowrap", textShadow: FIN_SHADOW, font: `400 ${kit.item(26)}px ${kit.sans}`, letterSpacing: ".06em", color: "rgba(245,240,228,.82)", opacity: f2(cl((t - 1) / 0.5) * (1 - out)) }}>{note}</div>}
      </div>
    </>
  );
}

/** 版式三 · 对向色带:两条倾斜色带从两边伸进来,词循环滚动、方向相反;尾端斜切,碰不到脸 */
function Tapes({ kit, words, out }: Ctx) {
  const { t, V, W, H } = kit;
  const px = kit.title(V ? 72 : 66);
  const bh = Math.round(px * 1.9);
  const bandW = V ? W * 0.9 : W * 0.31;
  const text = words.join("   /   ") + "   /   ";
  const unit = finTextW(text, px, 0.06);
  const bands = [
    { left: true, y: V ? 1150 : H * 0.7, speed: 62, at: 0.1 },
    { left: false, y: V ? 1330 : H * 0.2, speed: -62, at: 0.35 },
  ];
  return (
    <div className="fin-drag" {...finDrag} style={{ left: 0, top: 0, width: W, height: V ? 1500 : H, pointerEvents: "none" }}>
      {bands.map((b, i) => {
        const k = eCam(prog(t, b.at, 0.8)) * (1 - eCam(cl(out * 1.6 - i * 0.2)));
        const rot = kit.r(`tape-${i}`, -6.5, -4);
        const off = ((t * b.speed) % unit + unit) % unit;
        return (
          <div key={i} style={{ position: "absolute", top: b.y, [b.left ? "left" : "right"]: -40, width: (bandW + 40) * k, height: bh, overflow: "hidden", background: `linear-gradient(90deg,${kit.a},${kit.b})`, borderTop: `2px solid ${kit.line}`, borderBottom: `2px solid ${kit.line}`, boxShadow: "0 18px 40px rgba(0,0,0,.5)", transform: `rotate(${f2(rot)}deg)`, transformOrigin: b.left ? "0 50%" : "100% 50%", clipPath: b.left ? `polygon(0 0,100% 0,calc(100% - ${bh * 0.4}px) 100%,0 100%)` : `polygon(${bh * 0.4}px 0,100% 0,100% 100%,0 100%)` }}>
            <div style={{ position: "absolute", left: 0, top: 0, whiteSpace: "pre", font: `${kit.zhWeight} ${px}px/${bh - 4}px ${kit.sans}`, letterSpacing: ".06em", color: kit.ink, transform: `translateX(${f2(off - unit)}px)` }}>{text.repeat(Math.ceil((W * 2) / Math.max(1, unit)) + 2)}</div>
          </div>
        );
      })}
    </div>
  );
}

const LAYOUTS = ["sides", "columns", "tapes"] as const;

/** 关键词砸屏:大词分在人的两侧,中间留给人。夹人、对开竖排、对向色带三种版式 */
function FinFlank({ params, playToken }: EffectProps<FinFlankParams>) {
  const kit = useLinKit(params, playToken);
  const { D } = kit;
  const words = finRows(params.items).map((r) => r.parts[0]).filter(Boolean);
  const pairs = Math.max(1, Math.ceil(words.length / 2));
  const wanted = Math.max(1.2, Number(params.holdSec) || 3);
  const hold = Number.isFinite(D) ? Math.max(1.2, D / pairs) : wanted;
  const slots: Slot[] = words.map((word, i) => {
    const p = Math.floor(i / 2);
    const start = p * hold + 0.1 + (i % 2) * 0.28;
    return { word, on: start, off: (p + 1) * hold + (p === pairs - 1 ? 1 : 0), side: (i % 2) as 0 | 1 };
  });
  const out = kit.out(0.6);
  // 最后一组走全局退场:把结束点钉在卡尾,进度由各版式的 off 算
  const ctx: Ctx = { kit, slots: slots.map((s) => (s.off > (Number.isFinite(D) ? D : Infinity) ? { ...s, off: D } : Number.isFinite(D) ? s : { ...s, off: Infinity })), words, note: String(params.note ?? ""), out };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "sides" && <Sides {...ctx} />}
      {layout === "columns" && <Columns {...ctx} />}
      {layout === "tapes" && <Tapes {...ctx} />}
    </FinOverlay>
  );
}

export const finFlankDef: EffectDef<FinFlankParams> = {
  id: "fin-flank",
  addedAt: "2026-11-01",
  name: "FinFlank",
  description: "关键词砸屏 · 词分居人物两侧不压脸:夹人(遮罩抽出加空心后景层)、对开竖排(一升一落)、对向色带(倾斜循环滚动)三种版式",
  tags: ["对撞并置", "逐条落位"],
  fn: "keyword",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { items: "涨价|减配", note: "", holdSec: 3, ...FIN_OVERLAY_DEFAULTS },
  controls: [
    { key: "items", label: "关键词(每行一个,两个一组分在两侧)", type: "textarea", rows: 4 },
    { key: "note", label: "补充小字(可空,色带版式不显示)", type: "text" },
    { key: "holdSec", label: "每组停留(单卡预览用)", type: "range", min: 1.2, max: 8, step: 0.2, unit: "秒" },
    ...finOverlayControls([{ label: "夹人", value: "sides" }, { label: "对开竖排", value: "columns" }, { label: "对向色带", value: "tapes" }]),
  ],
  Component: FinFlank,
};

import type { EffectDef, EffectProps } from "../../types";
import { FinOverlay, cl, eCam, f2, finDrag, finStyleControls, mix, useLinKit } from "./kit";
import { SUB_CONTROLS, SUB_POS_CONTROLS, SUB_POS_DEFAULTS, SUB_LINES_DEFAULT, SubRows, layoutSub, subBand, subCursor, subCues, useSubLines, useSubZone, type FinSubParams } from "./subKit";

const LAYOUTS = ["plate", "band", "cut"] as const;
const SHAPE = { padX: 38, padY: 11 };

/** 深色细条托字,金线长度跟着句子长度伸缩;字一句句换,条和线不走,只变长短 */
function FinSubBar({ params, playToken }: EffectProps<FinSubParams>) {
  const lines = useSubLines(params);
  const kit = useLinKit(params, playToken, subCues(lines));
  const layout = kit.layout(LAYOUTS);
  const { idx, dt, seen, contPrev } = subCursor(lines, kit.t);
  const L = lines[idx];
  const z = useSubZone(kit, params, SHAPE, layout === "cut");
  if (!L || seen <= 0) return <FinOverlay kit={kit} params={params} fixed>{null}</FinOverlay>;
  const lay = layoutSub(kit, L, z.maxW);
  const before = contPrev ? layoutSub(kit, lines[idx - 1], z.maxW) : null;
  const u = eCam(cl(dt / (layout === "cut" ? 0.14 : 0.22))); // 斜切牌会裁字,要先长够
  const textW = before ? mix(before.w, lay.w, u) : lay.w;
  const barH = before ? mix(before.h, lay.h, u) : lay.h;
  const appear = contPrev ? 1 : eCam(cl(dt / 0.26));
  const textK = eCam(cl((dt - (contPrev ? 0.05 : 0)) / 0.16));
  const padX = kit.V ? 30 : 38, padY = 11;
  const w = textW + padX * 2, h = barH + padY * 2;
  const left = layout === "cut" ? z.edge - padX + 8 : z.cx - w / 2;
  const top = z.bottom - h + padY;
  const lineW = textW * appear;
  const text = (
    <div style={{ position: "absolute", left: padX, right: padX, bottom: padY, opacity: f2(textK), transform: `translateY(${f2((1 - textK) * 12)}px)` }}>
      <SubRows kit={kit} L={L} lay={lay} t={kit.t} align={layout === "cut" ? "left" : "center"} style={{ textShadow: "0 1px 3px rgba(0,0,0,.6)", position: "relative", marginLeft: layout === "cut" ? 0 : (textW - lay.w) / 2 }} />
    </div>
  );
  const dark = "rgba(9,10,14,.8)";
  return (
    <FinOverlay kit={kit} params={params} fixed opacity={z.fade}>
      {layout === "band" && (
        <div style={{ position: "absolute", left: z.stay ? 0 : z.cx - z.maxW / 2 - 60, width: z.stay ? kit.W : z.maxW + 120, top: top - 4, height: h + 8, background: `linear-gradient(90deg,transparent,${dark} 16%,${dark} 84%,transparent)`, opacity: f2(seen * appear), transform: `translate(${-kit.ox}px,0)` }} />
      )}
      <div className="fin-drag" {...finDrag} style={{
        left, top, width: w, height: h, opacity: f2(seen),
        ...(layout === "plate" ? { background: dark, borderRadius: 3, transform: `scaleX(${f2(0.94 + 0.06 * appear)})`, opacity: f2(seen * appear) } : {}),
        ...(layout === "cut" ? { ...kit.sheet(0), boxShadow: "none", border: "none", borderRadius: 0, clipPath: `polygon(0 0,100% 0,calc(100% - 16px) 100%,0 100%)`, width: w + 16, opacity: f2(seen * appear) } : {}),
      }}>
        {text}
        {layout === "plate" && <div style={{ position: "absolute", left: (w - lineW) / 2, bottom: 0, width: lineW, height: 2.5, background: kit.line, boxShadow: `0 0 10px ${kit.line}88` }} />}
        {layout === "band" && <div style={{ position: "absolute", left: (w - lineW) / 2, top: -4, width: lineW, height: 2, background: kit.line }} />}
        {layout === "cut" && <div style={{ position: "absolute", left: 0, top: 0, width: 4, height: `${f2(appear * 100)}%`, background: kit.line }} />}
      </div>
    </FinOverlay>
  );
}

export const finSubBarDef: EffectDef<FinSubParams> = {
  id: "fin-subbar",
  hideControls: ["panelShape",  "seed",  "colorB",  "colorHi"],
  addedAt: "2026-11-01",
  name: "FinSubBar",
  description: "字幕层 · 深色细条托字,金线跟着句子长度伸缩。短条、通栏、斜切牌三种版式",
  tags: ["扫过点亮"],
  fn: "caption",
  captionZone: subBand(SHAPE),
  selfPosition: true,
  vTier: "still",

  defaults: { lines: SUB_LINES_DEFAULT, charTimes: "", ...SUB_POS_DEFAULTS },
  controls: [
    ...SUB_CONTROLS,
    ...finStyleControls([{ label: "短条", value: "plate" }, { label: "通栏", value: "band" }, { label: "斜切牌", value: "cut" }]),
    ...SUB_POS_CONTROLS,
  ],
  Component: FinSubBar,
};

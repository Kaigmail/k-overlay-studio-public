import type { EffectDef, EffectProps } from "../../types";
import { FinOverlay, cl, eCam, f2, finDrag, mix, useLinKit } from "./kit";
import { SUB_CONTROLS, SUB_POS_CONTROLS, SUB_POS_DEFAULTS, SUB_LINES_DEFAULT, SubRows, layoutSub, subBand, subCursor, subStyleControls, subCues, useSubLines, useSubZone, type FinSubParams } from "./subKit";

const LAYOUTS = ["stack", "rail", "stair"] as const;
const SMALL = 0.62;
const DIM = 0.46;
const SHAPE = { stack: true };

/** 两句同屏:当前句亮、大,上一句缩小变暗退到上面。换句时整列往上走一格,最上面那句淡掉 */
function FinSubFocus({ params, playToken }: EffectProps<FinSubParams>) {
  const lines = useSubLines(params);
  const kit = useLinKit(params, playToken, subCues(lines));
  const layout = kit.layout(LAYOUTS);
  const { idx, dt, seen, contPrev } = subCursor(lines, kit.t, 1.2);
  const L = lines[idx];
  const z = useSubZone(kit, params, SHAPE, layout === "rail");
  if (!L || seen <= 0) return <FinOverlay kit={kit} params={params} fixed>{null}</FinOverlay>;
  const left = layout === "rail";
  const u = eCam(cl(dt / 0.36));
  const curLay = layoutSub(kit, L, z.maxW);
  const gap = kit.V ? 12 : 8;
  const stairX = layout === "stair" ? (kit.V ? 34 : 90) : 0;
  const rise = curLay.h + gap;
  // 第 n 格:0 当前,1 上一句,2 正在走掉的那句;换句途中每句都从 n-1 走到 n
  const slots = [0, 1, 2].flatMap((n) => {
    const i = idx - n;
    if (i < 0) return [];
    if (n >= 1 && !contPrev) return []; // 中间有空档:上一句已经淡出,不再拿回来
    const line = lines[i];
    const lay = layoutSub(kit, line, z.maxW);
    const from = Math.max(0, n - 1);
    const f = n === 0 ? u : mix(from, n, u);
    const big = n === 0 ? mix(SMALL * 0.9, 1, u) : n === 1 ? mix(1, SMALL, u) : SMALL;
    const up = f <= 1 ? f * rise : rise + (f - 1) * lay.h * SMALL;
    const alpha = n === 0 ? u : n === 1 ? mix(1, DIM, u) : DIM * (1 - u);
    const shift = stairX * (n === 0 ? -1 : n === 1 ? mix(-1, 1, u) : 1);
    return [{ n, line, lay, big, up: n === 0 ? (1 - u) * 26 * -1 : up, alpha, shift }];
  });
  const box = (lay: { w: number }) => (left ? z.edge : z.cx - lay.w / 2);
  return (
    <FinOverlay kit={kit} params={params} fixed opacity={z.fade}>
      {slots.slice().reverse().map(({ n, line, lay, big, up, alpha, shift }) => {
        const inner = (
          <div style={{ transform: `translate(${f2(shift)}px,${f2(-up)}px) scale(${big.toFixed(3)})`, transformOrigin: left ? "0 100%" : "50% 100%", opacity: f2(alpha * seen) }}>
            <SubRows kit={kit} L={line} lay={lay} t={kit.t} align={left ? "left" : "center"} lit={n === 0} color={n === 0 ? kit.ink : "#D9D5CB"} />
          </div>
        );
        return n === 0
          ? <div key={line.s} className="fin-drag" {...finDrag} style={{ left: box(lay), top: z.bottom - lay.h, width: lay.w, height: lay.h }}>{inner}</div>
          : <div key={line.s} style={{ position: "absolute", left: box(lay), top: z.bottom - lay.h, width: lay.w, height: lay.h, pointerEvents: "none" }}>{inner}</div>;
      })}
      {layout === "rail" && (
        <div style={{ position: "absolute", left: z.edge - 20, top: z.bottom - curLay.h - (contPrev ? rise * u * 0.72 : 0), width: 3, height: curLay.h + (contPrev ? rise * u * 0.72 : 0), background: `linear-gradient(to top,${kit.line},${kit.line}33)`, opacity: f2(seen * eCam(cl(dt / 0.2))) }} />
      )}
      {layout === "stair" && (
        <div style={{ position: "absolute", left: z.cx - (curLay.w * u) / 2, top: z.bottom - curLay.h - gap / 2 - 1, width: curLay.w * u, height: 1.5, background: kit.line, opacity: f2(seen * 0.9), boxShadow: "0 1px 5px rgba(0,0,0,.6)" }} />
      )}
    </FinOverlay>
  );
}

export const finSubFocusDef: EffectDef<FinSubParams> = {
  id: "fin-subfocus",
  hideControls: ["seed",  "colorHi"],
  addedAt: "2026-11-01",
  name: "FinSubFocus",
  description: "字幕层 · 两句同屏,上一句变暗上移,当前句亮起放大。居中、贴边金线、错位三种版式",
  tags: ["扫过点亮"],
  fn: "caption",
  captionZone: subBand(SHAPE),
  selfPosition: true,
  vTier: "still",

  defaults: { lines: SUB_LINES_DEFAULT, charTimes: "", ...SUB_POS_DEFAULTS },
  controls: [
    ...SUB_CONTROLS,
    ...subStyleControls([{ label: "居中", value: "stack" }, { label: "贴边金线", value: "rail" }, { label: "错位", value: "stair" }]),
    ...SUB_POS_CONTROLS,
  ],
  Component: FinSubFocus,
};

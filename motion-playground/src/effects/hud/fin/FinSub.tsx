import type { EffectDef, EffectProps } from "../../types";
import { FinOverlay, cl, eCam, f2, finDrag, prog, useLinKit, type FinKit } from "./kit";
import { SUB_CONTROLS, SUB_POS_CONTROLS, SUB_POS_DEFAULTS, SUB_LINES_DEFAULT, SubRows, layoutSub, subBand, subCursor, subStyleControls, subCues, useSubLines, useSubZone, type FinSubParams, type SubLine, type SubZone } from "./subKit";

const LAYOUTS = ["slant", "rise", "edge"] as const;
const SKEW = -9;

interface OneProps { kit: FinKit; z: SubZone; L: SubLine; t: number; layout: (typeof LAYOUTS)[number]; k: number; leave: number; alpha: number }

function One({ kit, z, L, t, layout, k, leave, alpha }: OneProps) {
  const lay = layoutSub(kit, L, z.maxW);
  const edge = layout === "edge";
  const left = edge ? z.edge : z.cx - lay.w / 2;
  const top = z.bottom - lay.h;
  const skew = layout === "rise" ? 0 : SKEW;
  // slant:从右边斜着滑进,上一句往左滑走;rise:遮罩里上推;edge:贴金线从线后伸出来
  const x = layout === "slant" ? (1 - k) * 46 - leave * 46 : edge ? (k - 1) * Math.min(90, lay.w * 0.2) : 0;
  const y = layout === "rise" ? (1 - k) * lay.h * 1.05 - leave * lay.h * 1.05 : 0;
  const clip = layout === "rise" ? `inset(-4px -40px 0 -40px)` : edge ? "inset(-40px -80px -40px 0)" : undefined;
  return (
    <div className="fin-drag" {...finDrag} style={{ left, top, width: lay.w, height: lay.h, clipPath: clip, opacity: f2((layout === "rise" ? 1 : k * (1 - leave)) * alpha) }}>
      <div style={{ transform: `translate(${f2(x)}px,${f2(y)}px) skewX(${skew}deg)`, transformOrigin: "50% 100%" }}>
        <SubRows kit={kit} L={L} lay={lay} t={t} align={edge ? "left" : "center"} />
      </div>
    </div>
  );
}

/** 白色粗斜体一行,重点词念到时换金色,逐句切换;没有底板 */
function FinSub({ params, playToken }: EffectProps<FinSubParams>) {
  const lines = useSubLines(params);
  const kit = useLinKit(params, playToken, subCues(lines));
  const layout = kit.layout(LAYOUTS);
  const { idx, dt, seen, contPrev } = subCursor(lines, kit.t);
  const L = lines[idx];
  const swap = 0.2;
  // 先让旧句走掉,新句再进,同一位置不叠字
  const k = eCam(cl((dt - 0.05) / (swap - 0.05)));
  const gone = eCam(cl(dt / 0.1));
  const prev = contPrev && dt < 0.1 ? lines[idx - 1] : null;
  const z = useSubZone(kit, params, undefined, layout === "edge");
  const lay = L ? layoutSub(kit, L, z.maxW) : null;
  const barIn = L ? eCam(prog(kit.t, L.s, 0.26)) : 0;
  return (
    <FinOverlay kit={kit} params={params} fixed opacity={z.fade}>
      {prev && <One kit={kit} z={z} L={prev} t={kit.t} layout={layout} k={1} leave={gone} alpha={1} />}
      {L && seen > 0 && <One kit={kit} z={z} L={L} t={kit.t} layout={layout} k={k} leave={0} alpha={seen} />}
      {L && lay && layout === "edge" && seen > 0 && (
        <div style={{ position: "absolute", left: z.edge - 18, top: z.bottom - lay.h + 4, width: 4, height: lay.h - 8, background: kit.line, boxShadow: "0 1px 8px rgba(0,0,0,.6)", opacity: f2(seen), transform: `scaleY(${f2(contPrev ? 1 : barIn)}) skewX(${SKEW}deg)`, transformOrigin: "50% 100%" }} />
      )}
    </FinOverlay>
  );
}

export const finSubDef: EffectDef<FinSubParams> = {
  id: "fin-sub",
  hideControls: ["seed",  "colorHi"],
  addedAt: "2026-11-01",
  name: "FinSub",
  description: "字幕层 · 白色粗斜体一行,重点词念到时换金色,逐句切换。斜切滑入、上推、贴边金线三种版式",
  tags: ["扫过点亮"],
  fn: "caption",
  captionZone: subBand(),
  selfPosition: true,
  vTier: "still",

  defaults: { lines: SUB_LINES_DEFAULT, charTimes: "", ...SUB_POS_DEFAULTS },
  controls: [
    ...SUB_CONTROLS,
    ...subStyleControls([{ label: "斜切滑入", value: "slant" }, { label: "遮罩上推", value: "rise" }, { label: "贴边金线", value: "edge" }]),
    ...SUB_POS_CONTROLS,
  ],
  Component: FinSub,
};

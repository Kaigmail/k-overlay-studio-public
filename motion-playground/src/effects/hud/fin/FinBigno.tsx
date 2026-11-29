import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinOverlay, FinScrim, cl, eBack, eCam, eOut, f2, finDrag, finFit, finOverlayControls, mix, prog, useLinKit, type FinKit,
} from "./kit";

export interface FinBignoParams {
  title: string;
  label: string;
  no: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; title: string; label: string; no: string; out: number }

/** 版式一 · 纵深:半透明巨号带几层残影从深处推到位,章名从数字背后滑出;退场继续往镜头冲过去 */
function Depth({ kit, title, label, no, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const px = finFit(no, kit.title(V ? 360 : 380), z.w - 20);
  const k = eOut(prog(t, 0.05, 1.15));
  const z0 = mix(-1500, 0, k) + 60 * cl(t / 8) + out * 620;
  const titlePx = finFit(title, kit.title(V ? 72 : 60), z.w, 0.12);
  const slide = eOut(prog(t, 0.75, 0.7)) * (1 - eCam(cl(out * 2.2)));
  const boxH = px * 1.02 + titlePx * 1.5 + 40;
  return (
    <>
      <FinScrim kit={kit} opacity={0.72 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: V ? z.y + 10 : z.y + (z.h - boxH) / 2, width: z.w, height: boxH, perspective: 1300, textAlign: z.align }}>
        <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `rotateY(${f2((V ? 6 : z.dir * 16) + kit.sway("no", 1.2))}deg)`, transformOrigin: `${z.align} 50%` }}>
          {[3, 2, 1, 0].map((n) => (
            <div key={n} style={{
              position: "absolute", left: 0, right: 0, top: 0, font: `700 ${px}px/1.02 ${kit.num}`, letterSpacing: "-.03em", whiteSpace: "nowrap",
              color: n ? "transparent" : "rgba(245,240,228,.2)", WebkitTextStroke: `${n ? 1 : 2}px ${n ? kit.line : "rgba(245,240,228,.72)"}`,
              opacity: f2(cl(t / 0.3) * (n ? 0.34 - n * 0.08 : 1) * (1 - out)),
              transform: `translateZ(${f2(z0 - n * (150 - 90 * k))}px)`,
            }}>{no}</div>
          ))}
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: px * 1.02 + 6, height: titlePx * 1.5 + 34, overflow: "hidden", textShadow: FIN_SHADOW, whiteSpace: "nowrap" }}>
          <div style={{ transform: `translateY(${f2((slide - 1) * 100)}%)` }}>
            <div style={{ font: `${kit.zhWeight} ${titlePx}px/1.5 ${kit.sans}`, letterSpacing: ".12em", color: kit.ink }}>{title}</div>
            {label && <div style={{ font: `500 ${kit.item(20)}px/34px ${kit.num}`, letterSpacing: ".3em", color: kit.line, textTransform: "uppercase" }}>{label}</div>}
          </div>
        </div>
      </div>
    </>
  );
}

/** 版式二 · 描边:金线沿字形描一遍,主色从下往上灌满;章名竖排靠在数字旁边(竖版横排)。退场颜色漏掉,只剩线再断开 */
function Trace({ kit, title, label, no, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const px = finFit(no, kit.title(V ? 330 : 300), z.w - (V ? 360 : 120));
  const w = Math.max(10, px * 0.62 * Array.from(no).length);
  const h = px * 0.95;
  const draw = eCam(prog(t, 0.1, 1.3)) * (1 - eCam(cl(out * 2 - 1)));
  const fill = eCam(prog(t, 0.9, 1.0)) * (1 - eCam(cl(out * 2)));
  const id = `fin-bigno-${kit.seed}`;
  const reveal = eOut(prog(t, 1.2, 0.7)) * (1 - eCam(cl(out * 2)));
  const R = z.dir < 0;
  const textStyle = { font: `700 ${px}px ${kit.num}` };
  const LEN = 2600;
  const titlePxV = finFit(title, kit.title(52), h - 30, 0.18);
  const titlePxH = finFit(title, kit.title(64), z.w - w - 60, 0.1);
  return (
    <>
      <FinScrim kit={kit} opacity={0.72 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: R ? z.x + z.w - w : z.x, top: V ? z.y + 30 : z.y + (z.h - h) / 2, width: w, height: h }}>
        <svg width={w} height={h} style={{ position: "absolute", overflow: "visible" }}>
          <defs>
            <clipPath id={id}><rect x={-20} y={h * (1 - fill) - 6} width={w + 40} height={h + 40} /></clipPath>
            <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={kit.hi} /><stop offset="1" stopColor={kit.a} /></linearGradient>
          </defs>
          <text x={0} y={h * 0.87} clipPath={`url(#${id})`} fill={`url(#${id}-g)`} style={textStyle}>{no}</text>
          <text x={0} y={h * 0.87} fill="none" strokeDasharray={`${f2(draw * LEN)} ${LEN}`} style={{ ...textStyle, stroke: kit.line, strokeWidth: 2.5 }}>{no}</text>
        </svg>
        <div style={V
          ? { position: "absolute", left: w + 34, top: h * 0.2, whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(reveal), transform: `translateX(${f2((1 - reveal) * -30)}px)` }
          : { position: "absolute", [R ? "right" : "left"]: w + 22, top: 8, height: h - 16, display: "flex", flexDirection: R ? "row" : "row-reverse", gap: 12, justifyContent: "flex-end", textShadow: FIN_SHADOW, opacity: f2(reveal), transform: `translateY(${f2((1 - reveal) * 30)}px)` }}>
          {V ? (
            <>
              <div style={{ font: `${kit.zhWeight} ${titlePxH}px/1.3 ${kit.sans}`, letterSpacing: ".1em", color: kit.ink }}>{title}</div>
              {label && <div style={{ font: `500 ${kit.item(20)}px/1.8 ${kit.num}`, letterSpacing: ".28em", color: kit.line, textTransform: "uppercase" }}>{label}</div>}
            </>
          ) : (
            <>
              {label && <div style={{ writingMode: "vertical-rl", font: `500 ${kit.item(18)}px ${kit.num}`, letterSpacing: ".26em", color: kit.line, textTransform: "uppercase", whiteSpace: "nowrap" }}>{label}</div>}
              <div style={{ writingMode: "vertical-rl", font: `${kit.zhWeight} ${titlePxV}px ${kit.sans}`, letterSpacing: ".18em", color: kit.ink, whiteSpace: "nowrap" }}>{title}</div>
            </>
          )}
        </div>
      </div>
    </>
  );
}

/** 版式三 · 横切:数字被切成几条,左右交错滑到一起拼合;章名在切缝下方顶出。退场再错开滑走 */
function Slice({ kit, title, label, no, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const N = 6;
  const px = finFit(no, kit.title(V ? 340 : 320), z.w - 10);
  const h = px * 1.0;
  const titlePx = finFit(title, kit.title(V ? 66 : 54), z.w, 0.1);
  const up = eBack(prog(t, 0.95, 0.6)) * (1 - eCam(cl(out * 2.2)));
  return (
    <>
      <FinScrim kit={kit} opacity={0.72 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: V ? z.y + 10 : z.y + (z.h - h - titlePx * 2) / 2, width: z.w, height: h + titlePx * 2, textAlign: z.align, textShadow: FIN_SHADOW }}>
        {Array.from({ length: N }, (_, i) => {
          const lag = kit.r(`slice-${i}`, 0, 0.22);
          const k = eCam(prog(t, 0.1 + lag, 0.85));
          const leave = eCam(cl(out * 1.5 - lag));
          const dx = ((1 - k) * (i % 2 ? 1 : -1) + leave * (i % 2 ? -1 : 1)) * 420;
          const a = (i / N) * 100, b = 100 - ((i + 1) / N) * 100;
          return (
            <div key={i} style={{ position: "absolute", left: 0, right: 0, top: 0, height: h, clipPath: `inset(${f2(a)}% -500px ${f2(b)}% -500px)`, transform: `translateX(${f2(dx)}px)`, opacity: f2(cl((t - 0.1 - lag) / 0.2) * (1 - leave)) }}>
              <div style={{ font: `800 ${px}px/${f2(h)}px ${kit.num}`, letterSpacing: "-.03em", whiteSpace: "nowrap", color: i === Math.floor(kit.r("slice-hi", 1, N - 1)) ? kit.line : kit.ink }}>{no}</div>
            </div>
          );
        })}
        <div style={{ position: "absolute", left: 0, right: 0, top: h + 4, overflow: "hidden", height: titlePx * 1.5 + 34, whiteSpace: "nowrap" }}>
          <div style={{ transform: `translateY(${f2((1 - up) * 105)}%)` }}>
            <div style={{ font: `${kit.zhWeight} ${titlePx}px/1.5 ${kit.sans}`, letterSpacing: ".1em", color: kit.ink }}>{title}</div>
            {label && <div style={{ font: `500 ${kit.item(20)}px/34px ${kit.num}`, letterSpacing: ".28em", color: kit.line, textTransform: "uppercase" }}>{label}</div>}
          </div>
        </div>
      </div>
    </>
  );
}

const LAYOUTS = ["depth", "trace", "slice"] as const;

/** 章节切换:人留在画面里,巨号章节数字立在人的一侧。纵深、描边、横切三种版式 */
function FinBigno({ params, playToken }: EffectProps<FinBignoParams>) {
  const kit = useLinKit(params, playToken);
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, title: String(params.title ?? ""), label: String(params.label ?? ""), no: String(params.no ?? "") || "01", out: kit.out(0.65) };
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "depth" && <Depth {...ctx} />}
      {layout === "trace" && <Trace {...ctx} />}
      {layout === "slice" && <Slice {...ctx} />}
    </FinOverlay>
  );
}

export const finBignoDef: EffectDef<FinBignoParams> = {
  id: "fin-bigno",
  hideControls: ["material",  "panelShape",  "colorB"],
  addedAt: "2026-11-01",
  name: "FinBigno",
  description: "章节切换 · 叠在人一侧不压脸:纵深(半透明巨号带残影推到位)、描边(金线描字再灌色)、横切(切条交错拼合)三种版式",
  tags: ["生长描画", "翻转轮换"],
  fn: "chapter",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { title: "利润从哪来", label: "", no: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { no: "02", label: "Chapter" },
  controls: [
    { key: "title", label: "章名", type: "text" },
    { key: "no", label: "章节号", type: "text" },
    { key: "label", label: "小英文(可空)", type: "text" },
    ...finOverlayControls([{ label: "纵深", value: "depth" }, { label: "描边", value: "trace" }, { label: "横切", value: "slice" }]),
  ],
  Component: FinBigno,
};

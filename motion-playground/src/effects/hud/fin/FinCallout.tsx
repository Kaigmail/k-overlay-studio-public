import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_POINTER_DEFAULTS, FIN_SHADOW, FinOverlay, cl, eBack, eCam, eOut, f2, finFitLines, finPointerControls, finTarget, finTextW, prog, useLinKit, type FinKit,
} from "./kit";

export interface FinCalloutParams {
  targetX: number;
  targetY: number;
  text: string;
  targetW: number;
  targetH: number;
  /** 说明下面的英文小字 */
  en: string;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; x: number; y: number; tw: number; th: number; text: string; en: string; dx: number; dy: number; out: number }

const handle = { "data-drag-x": "targetX", "data-drag-y": "targetY" } as const;
const labelH = { "data-drag-x": "labelDX", "data-drag-y": "labelDY", "data-fx-role": "label" } as const;

/** 沿一条折线画:走到哪算到哪,折点也算 */
function Lead({ kit, pts, p, w = 2 }: { kit: FinKit; pts: [number, number][]; p: number; w?: number }) {
  const d = pts.map(([a, b], i) => `${i ? "L" : "M"}${f2(a)} ${f2(b)}`).join("");
  return (
    <svg width={kit.W} height={kit.H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
      <path d={d} fill="none" pathLength={1} style={{ stroke: kit.line, strokeWidth: w + 0.5, strokeLinejoin: "miter", strokeDasharray: 1, strokeDashoffset: f2(1 - cl(p)), filter: `drop-shadow(0 0 6px ${kit.line}99)` }} />
    </svg>
  );
}

/** 目标上的点:一个实心点,外面一圈涟漪每隔一会儿荡一次 */
function Dot({ kit, x, y, a }: { kit: FinKit; x: number; y: number; a: number }) {
  const phase = ((kit.t * 0.55 + kit.r("dot", 0, 1)) % 1);
  return (
    <>
      <div style={{ position: "absolute", left: x - 7, top: y - 7, width: 14, height: 14, borderRadius: 14, background: kit.line, opacity: f2(a), transform: `scale(${f2(eBack(cl(a)))})`, boxShadow: `0 0 16px ${kit.line},0 2px 8px rgba(0,0,0,.6)` }} />
      <div style={{ position: "absolute", left: x - 34, top: y - 34, width: 68, height: 68, boxSizing: "border-box", borderRadius: 68, border: `1.5px solid ${kit.line}`, opacity: f2(a * (1 - phase) * 0.8), transform: `scale(${f2(0.25 + phase * 0.85)})` }} />
      <div className="fin-drag" {...handle} style={{ left: x - 34, top: y - 34, width: 68, height: 68, borderRadius: 68 }} />
    </>
  );
}

/** 文字往哪边写:优先朝画面外侧,外侧放不下就往里 */
function pickDir(kit: FinKit, x: number, need: number) {
  const out = x > kit.W / 2 ? 1 : -1;
  const room = out > 0 ? kit.W - x - 50 : x - 50;
  return room >= need ? out : -out;
}

/** 版式一 · 骑线:点亮目标,线斜着走出去再折平,说明就骑在折平的这段线上 */
function Ride({ kit, x, y, text, en, dx, dy, out }: Ctx) {
  const { t, H, V } = kit;
  // 横版目标在人右边时字也往外走:往里会压脸,放不下就折行缩小
  const rise = V ? 90 : 110;
  const outer = !V && x > kit.W * 0.6 ? kit.W - x - rise - 56 + dx : 0;
  const b = finFitLines(text, kit.title(V ? 54 : 50), V ? 560 : outer >= 170 ? Math.min(400, outer) : 400, 0.03, 2);
  const lh = b.px * 1.3;
  const textW = Math.max(120, ...b.lines.map((l) => finTextW(l, b.px, 0.03)));
  const dir = outer >= 170 ? 1 : pickDir(kit, x, 90 + textW);
  const up = V ? (y > 1450 ? -1 : 1) : y > H * 0.4 ? -1 : 1; // 竖版上面是脸,字往下走
  const fx = x + dir * rise + dx, fy = y + up * rise + dy;
  const ex = fx + dir * (textW + 16);
  const p = eCam(prog(t, 0.28, 0.85)) * (1 - eCam(cl(out * 2 - 1)));
  const k = eOut(prog(t, 0.8, 0.5)) * (1 - eCam(cl(out * 2)));
  const tx = dir > 0 ? fx + 8 : ex + 8;
  return (
    <>
      <Lead kit={kit} pts={[[x, y], [fx, fy], [ex, fy]]} p={p} />
      <Dot kit={kit} x={x} y={y} a={eOut(prog(t, 0.04, 0.3)) * (1 - eCam(cl(out * 2 - 1)))} />
      {text && (
        <div className="fin-drag" {...labelH} style={{ left: tx, top: fy - b.lines.length * lh - 8, width: textW + 10, height: b.lines.length * lh + 6, whiteSpace: "nowrap", overflow: "hidden", textAlign: dir > 0 ? "left" : "right", textShadow: FIN_SHADOW }}>
          <div style={{ transform: `translateY(${f2((1 - k) * 100)}%)` }}>
            {b.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${b.px}px/${f2(lh)}px ${kit.sans}`, letterSpacing: ".03em", color: kit.ink }}>{l}</div>)}
          </div>
        </div>
      )}
      {en && <div style={{ position: "absolute", left: tx, top: fy + 10, width: textW + 10, textAlign: dir > 0 ? "left" : "right", font: `500 ${kit.item(19)}px ${kit.num}`, letterSpacing: ".22em", color: kit.line, whiteSpace: "nowrap", textTransform: "uppercase", textShadow: FIN_SHADOW, opacity: f2(k) }}>{en}</div>}
    </>
  );
}

/** 版式二 · 框选:四边框把目标围住,从框角拉一根横线再折下去,吊着一块小牌 */
function Tag({ kit, x, y, tw, th, text, en, dx, dy, out }: Ctx) {
  const { t, V } = kit;
  const b = finFitLines(text, kit.title(V ? 44 : 40), V ? 520 : 380, 0.02, 2);
  const lh = b.px * 1.34;
  const textW = Math.max(100, ...b.lines.map((l) => finTextW(l, b.px, 0.02)));
  const pw = textW + 56, ph = b.lines.length * lh + (en ? 28 : 0) + 34;
  const dir = pickDir(kit, x, tw / 2 + 90); // 引线朝外折,牌往回吊在框下方,不朝人长
  const below = y + th / 2 + 60 + ph < (V ? 1550 : 925);
  const cx = x + dir * tw / 2, cy = y + (below ? 1 : -1) * th / 2; // 引线出发的框角
  const fx = cx + dir * 60 + dx;
  const fy = cy + dy;
  const ey = fy + (below ? 1 : -1) * 44;
  const draw = eCam(prog(t, 0.05, 0.6));
  const p = eCam(prog(t, 0.55, 0.5)) * (1 - eCam(cl(out * 2 - 1)));
  const open = eBack(prog(t, 0.95, 0.55)) * (1 - eCam(cl(out * 2)));
  const leave = eCam(cl(out * 2 - 1));
  const box = `M${f2(x - tw / 2)} ${f2(y - th / 2)}H${f2(x + tw / 2)}V${f2(y + th / 2)}H${f2(x - tw / 2)}Z`;
  return (
    <>
      <svg width={kit.W} height={kit.H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
        <path d={box} fill={`${kit.line}12`} pathLength={1} style={{ stroke: kit.line, strokeWidth: 2.5, strokeDasharray: 1, strokeDashoffset: f2(1 - draw + leave), filter: `drop-shadow(0 0 7px ${kit.line}aa)` }} />
      </svg>
      <div className="fin-drag" {...handle} style={{ left: x - tw / 2, top: y - th / 2, width: tw, height: th }} />
      <Lead kit={kit} pts={[[cx, cy], [fx, fy], [fx, ey]]} p={p} w={1.5} />
      {(text || en) && (
        <div className="fin-drag" {...labelH} style={{ left: dir > 0 ? fx - pw + 22 : fx - 22, top: below ? ey : ey - ph, width: pw, height: ph, opacity: f2(cl(open * 3)), transformOrigin: `${dir > 0 ? pw - 22 : 22}px ${below ? 0 : ph}px`, transform: `scaleY(${f2(Math.max(0, open))}) rotate(${f2(kit.sway("tag", 0.6) * dir)}deg)` }}>
          <div style={{ ...kit.panel(1), position: "absolute", inset: 0, boxSizing: "border-box", padding: "17px 28px", whiteSpace: "nowrap", textAlign: "left" }}>
            {b.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${b.px}px/${f2(lh)}px ${kit.sans}`, color: kit.ink }}>{l}</div>)}
            {en && <div style={{ font: `500 ${kit.item(15)}px/28px ${kit.num}`, letterSpacing: ".22em", color: kit.line, textTransform: "uppercase" }}>{en}</div>}
          </div>
        </div>
      )}
    </>
  );
}

/** 版式三 · 立旗:一根细杆从目标竖起来,杆顶折出一面旗,旗从杆边展开,微微飘 */
function Flag({ kit, x, y, text, en, dx, dy, out }: Ctx) {
  const { t, V } = kit;
  const b = finFitLines(text, kit.title(V ? 48 : 44), V ? 560 : 420, 0.03, 2);
  const lh = b.px * 1.28;
  const textW = text ? Math.max(90, ...b.lines.map((l) => finTextW(l, b.px, 0.03))) : 56;
  const fw = textW + 62, fh = text ? b.lines.length * lh + (en ? 26 : 0) + 30 : 40;
  const dir = pickDir(kit, x, fw + 20);
  const up = V ? y - 150 > 1160 + fh : y - 230 > 110; // 竖版杆子往上会戳到脸,放不下就往下
  const pole = (V ? 150 : 210) * (up ? -1 : 1);
  const topX = x + dx, topY = y + pole + dy;
  const grow = eCam(prog(t, 0.22, 0.6)) * (1 - eCam(cl(out * 2 - 1)));
  const open = eOut(prog(t, 0.72, 0.7)) * (1 - eCam(cl(out * 2)));
  const wave = kit.sway("flag", 1.3, 1.1);
  const fy = topY - (up ? 0 : fh);
  return (
    <>
      <Lead kit={kit} pts={[[x, y], [topX, topY]]} p={grow} />
      <Dot kit={kit} x={x} y={y} a={eOut(prog(t, 0.04, 0.3)) * (1 - eCam(cl(out * 2 - 1)))} />
      <div className="fin-drag" {...labelH} style={{ left: dir > 0 ? topX : topX - fw, top: fy, width: fw, height: fh, clipPath: dir > 0 ? `inset(-4px ${f2((1 - open) * 100)}% -4px 0)` : `inset(-4px 0 -4px ${f2((1 - open) * 100)}%)`, transformOrigin: dir > 0 ? "0 50%" : "100% 50%", transform: `skewY(${f2(wave * dir)}deg)` }}>
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(${dir > 0 ? 100 : 260}deg,${kit.a},${kit.b})`, borderLeft: dir > 0 ? `3px solid ${kit.line}` : "none", borderRight: dir > 0 ? "none" : `3px solid ${kit.line}`, boxShadow: "0 14px 34px rgba(0,0,0,.5)", clipPath: dir > 0 ? "polygon(0 0,100% 0,calc(100% - 20px) 100%,0 100%)" : "polygon(0 0,100% 0,100% 100%,20px 100%)" }} />
        {text && (
          <div style={{ position: "absolute", top: 15, [dir > 0 ? "left" : "right"]: 24, whiteSpace: "nowrap", textAlign: dir > 0 ? "left" : "right" }}>
            {b.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${b.px}px/${f2(lh)}px ${kit.sans}`, letterSpacing: ".03em", color: kit.ink }}>{l}</div>)}
            {en && <div style={{ font: `500 ${kit.item(15)}px/26px ${kit.num}`, letterSpacing: ".22em", color: kit.ink, opacity: 0.72, textTransform: "uppercase" }}>{en}</div>}
          </div>
        )}
      </div>
    </>
  );
}

const LAYOUTS = ["ride", "tag", "flag"] as const;

/** 指重点:金色引线从目标拉出,折一次写上说明。目标和说明都能拖 */
function FinCallout({ params, playToken }: EffectProps<FinCalloutParams>) {
  const kit = useLinKit(params, playToken);
  const { x, y } = finTarget(params, kit.W, kit.H);
  const ctx: Ctx = {
    kit, x, y,
    tw: Math.max(60, Number(params.targetW) || (kit.V ? 220 : 260)), th: Math.max(40, Number(params.targetH) || (kit.V ? 120 : 150)),
    text: String(params.text ?? ""), en: String(params.en ?? ""), dx: Number(params.labelDX) || 0, dy: Number(params.labelDY) || 0, out: kit.out(0.6),
  };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinOverlay kit={kit} params={{}}>
      {layout === "ride" && <Ride {...ctx} />}
      {layout === "tag" && <Tag {...ctx} />}
      {layout === "flag" && <Flag {...ctx} />}
    </FinOverlay>
  );
}

export const finCalloutDef: EffectDef<FinCalloutParams> = {
  id: "fin-callout",
  addedAt: "2026-11-01",
  name: "FinCallout",
  description: "指重点 · 金色引线不压脸:骑线(斜出折平,字骑在线上)、框选(框住目标,折线吊一块牌)、立旗(细杆竖起,杆顶展开一面旗)三种版式",
  tags: ["生长描画", "推近定格"],
  fn: "pointer",
  selfPosition: true,
  movable: false,
  vTier: "still",
  selfExit: true,

  defaults: { text: "", targetW: 0, targetH: 0, en: "", ...FIN_POINTER_DEFAULTS },
  controls: [
    { key: "text", label: "说明(可空)", type: "text" },
    { key: "en", label: "英文小字(可空)", type: "text" },
    { key: "targetW", label: "框选宽(0 = 自动,只有框选版式用)", type: "range", min: 0, max: 800, step: 2, unit: "px", presetRole: "style" },
    { key: "targetH", label: "框选高(0 = 自动,只有框选版式用)", type: "range", min: 0, max: 800, step: 2, unit: "px", presetRole: "style" },
    ...finPointerControls([{ label: "骑线", value: "ride" }, { label: "框选", value: "tag" }, { label: "立旗", value: "flag" }]),
  ],
  Component: FinCallout,
};

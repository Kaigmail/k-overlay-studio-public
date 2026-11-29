import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_POINTER_DEFAULTS, FIN_SHADOW, FinMedia, FinOverlay, FinSpot, cl, eBack, eCam, eOut, f2, finFitLines, finPointerControls, finTarget, finZone, mediaControl, mix, prog, useLinKit, type FinKit,
} from "./kit";

export interface FinLoupeParams {
  targetX: number;
  targetY: number;
  /** 说明 */
  text: string;
  targetW: number;
  targetH: number;
  /** 镜里放大的画面:填和底下同一张图或同一段视频,才是真放大 */
  img: string;
  zoom: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; x: number; y: number; r: number; text: string; img: string; zoom: number; start: number; out: number }

const handle = { "data-drag-x": "targetX", "data-drag-y": "targetY" } as const;
const labelH = { "data-drag-x": "labelDX", "data-drag-y": "labelDY", "data-fx-role": "label" } as const;

/** 镜片内容:按舞台比例铺一层素材,放大后让目标点落在镜片中心 */
function Glass({ kit, cx, cy, r, img, zoom, start, sx, sy }: { kit: FinKit; cx: number; cy: number; r: number; img: string; zoom: number; start: number; sx: number; sy: number }) {
  return (
    <div style={{ position: "absolute", left: cx - r, top: cy - r, width: r * 2, height: r * 2, borderRadius: r, overflow: "hidden", background: img ? "#0a0b0f" : `radial-gradient(circle at 34% 28%,rgba(255,255,255,.14),transparent 46%),radial-gradient(circle,transparent 62%,${kit.a}44)` }}>
      {img && (
        <div style={{ position: "absolute", left: r - sx * zoom, top: r - sy * zoom, width: kit.W * zoom, height: kit.H * zoom }}>
          <FinMedia kit={kit} src={img} start={start} w={kit.W * zoom} h={kit.H * zoom} />
        </div>
      )}
      <div style={{ position: "absolute", inset: 0, borderRadius: r, boxShadow: `inset 0 0 ${f2(r * 0.34)}px rgba(0,0,0,.6)`, background: "linear-gradient(140deg,rgba(255,255,255,.2),transparent 34%)" }} />
    </div>
  );
}

/** 刻度圈:外圈慢慢转,像相机对焦环 */
function Ticks({ kit, cx, cy, r, a }: { kit: FinKit; cx: number; cy: number; r: number; a: number }) {
  const rot = kit.t * 9 * (kit.r("tick-dir", 0, 1) > 0.5 ? 1 : -1);
  return (
    <svg width={r * 2 + 60} height={r * 2 + 60} style={{ position: "absolute", left: cx - r - 30, top: cy - r - 30, overflow: "visible", pointerEvents: "none", opacity: f2(a), transform: `rotate(${f2(rot)}deg)` }}>
      {Array.from({ length: 48 }, (_, i) => {
        const ang = (i / 48) * Math.PI * 2, r0 = r + 12, r1 = r + (i % 4 === 0 ? 24 : 17);
        const m = r + 30;
        return <line key={i} x1={f2(m + Math.cos(ang) * r0)} y1={f2(m + Math.sin(ang) * r0)} x2={f2(m + Math.cos(ang) * r1)} y2={f2(m + Math.sin(ang) * r1)} style={{ stroke: kit.line, strokeWidth: i % 4 === 0 ? 2 : 1, opacity: i % 4 === 0 ? 1 : 0.55 }} />;
      })}
    </svg>
  );
}

/** 说明字:在镜片下方,放不下就到上方,不出画面 */
function Label({ kit, cx, cy, r, text, a }: { kit: FinKit; cx: number; cy: number; r: number; text: string; a: number }) {
  if (!text) return null;
  const { W, V, ox, oy } = kit;
  const b = finFitLines(text, kit.item(V ? 46 : 42), Math.min(W - 100, 560), 0.02, 2);
  const lh = b.px * 1.4;
  const h = b.lines.length * lh;
  const floor = V ? 1550 : 925;
  const below = cy + r + 38 + h < floor;
  const top = (below ? cy + r + 38 : cy - r - 38 - h) + oy;
  const w = 600;
  const left = Math.max(40, Math.min(W - w - 40, cx - w / 2 + ox));
  return (
    <div className="fin-drag" {...labelH} style={{ left, top, width: w, height: h, textAlign: "center", whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(a), transform: `translateY(${f2((1 - a) * (below ? 14 : -14))}px)` }}>
      {b.lines.map((l, i) => <div key={i} style={{ font: `500 ${b.px}px/${f2(lh)}px ${kit.sans}`, letterSpacing: ".04em", color: kit.ink }}>{l}</div>)}
    </div>
  );
}

/** 版式一 · 推镜:镜片从人的外侧斜着推进来,落到目标上轻轻过冲,周围跟着暗下去 */
function Lens({ kit, x, y, r, text, img, zoom, start, out }: Ctx) {
  const { t, W, H } = kit;
  const k = eBack(prog(t, 0.08, 0.85));
  const leave = eCam(cl(out * 1.4));
  const away = x < W / 2 ? -1 : 1;
  const cx = x + away * ((1 - k) * 320 + leave * 200);
  const cy = y + (1 - k) * 170 - leave * 40;
  const s = mix(1.5, 1, k) * (1 - leave * 0.25);
  const a = cl((t - 0.05) / 0.3) * (1 - leave);
  return (
    <>
      <FinSpot x={x} y={y} r={r} W={W} H={H} opacity={eCam(prog(t, 0.25, 0.7)) * (1 - out)} />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: f2(a), transformOrigin: `${f2(cx)}px ${f2(cy)}px`, transform: `scale(${f2(s)})` }}>
        <Glass kit={kit} cx={cx} cy={cy} r={r} img={img} zoom={zoom} start={start} sx={x} sy={y} />
        <div style={{ position: "absolute", left: cx - r, top: cy - r, width: r * 2, height: r * 2, boxSizing: "border-box", borderRadius: r, border: `3px solid ${kit.line}`, boxShadow: `0 0 26px ${kit.line}55,0 18px 44px rgba(0,0,0,.6),inset 0 0 0 1px rgba(0,0,0,.5)` }} />
        <Ticks kit={kit} cx={cx} cy={cy} r={r} a={eOut(prog(t, 0.55, 0.5))} />
      </div>
      <div className="fin-drag" {...handle} style={{ left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r }} />
      <Label kit={kit} cx={x} cy={y} r={r + 24} text={text} a={eOut(prog(t, 0.85, 0.5)) * (1 - eCam(cl(out * 2)))} />
    </>
  );
}

/** 版式二 · 引出:目标上只留一个小圈,两条切线张开,把放大的内容引到人的一侧的大圆里 */
function Inset({ kit, x, y, r, text, img, zoom, start, out }: Ctx) {
  const { t, V, W } = kit;
  const z = finZone(x > W / 2 ? "right" : "left", W, kit.H);
  const small = Math.max(44, r * 0.46);
  const R = V ? 165 : 200;
  const ox = kit.ox, oy = kit.oy;
  const cx = (V ? (x > W / 2 ? 240 : W - 240) : z.x + z.w / 2) + ox;
  const wantY = V ? 1340 : y < 540 ? y + 320 : y - 320;
  const textRoom = text && img ? 70 : 0;
  const cy = (V ? wantY : Math.max(90 + R + (wantY < y ? textRoom : 0), Math.min(925 - R - (wantY > y ? textRoom : 0), wantY))) + oy;
  // 两圆外公切线
  const dx = cx - x, dy = cy - y, d = Math.max(1, Math.hypot(dx, dy));
  const base = Math.atan2(dy, dx), off = Math.acos(cl((small - R) / d + 1) - 1);
  const pts = [base + off, base - off].map((a) => ({ x0: x + Math.cos(a) * small, y0: y + Math.sin(a) * small, x1: cx + Math.cos(a) * R, y1: cy + Math.sin(a) * R }));
  const ring = eCam(prog(t, 0.05, 0.5));
  const lines = eCam(prog(t, 0.45, 0.55));
  const bloom = eBack(prog(t, 0.7, 0.75));
  const leave = eCam(cl(out * 1.4));
  const fade = 1 - leave;
  const b = text ? finFitLines(text, kit.item(img ? (V ? 42 : 38) : 46), img ? R * 2.6 : R * 1.56, 0.02, img ? 2 : 4) : null;
  const lh = b ? b.px * 1.38 : 0;
  return (
    <>
      <FinSpot x={x} y={y} r={small * 1.5} W={W} H={kit.H} opacity={0.75 * ring * (1 - out)} />
      <svg width={W} height={kit.H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none", opacity: f2(fade) }}>
        <circle cx={x} cy={y} r={small} fill="none" pathLength={1} transform={`rotate(-90 ${x} ${y})`} style={{ stroke: kit.line, strokeWidth: 2.5, strokeDasharray: 1, strokeDashoffset: f2(1 - ring), filter: `drop-shadow(0 0 7px ${kit.line})` }} />
        {pts.map((p, i) => <line key={i} x1={f2(p.x0)} y1={f2(p.y0)} x2={f2(mix(p.x0, p.x1, lines))} y2={f2(mix(p.y0, p.y1, lines))} style={{ stroke: kit.line, strokeWidth: 1.2, opacity: 0.85 }} />)}
      </svg>
      <div className="fin-drag" {...handle} style={{ left: x - small, top: y - small, width: small * 2, height: small * 2, borderRadius: small }} />
      <div className="fin-drag" {...labelH} style={{ left: cx - R, top: cy - R, width: R * 2, height: R * 2, opacity: f2(cl(bloom * 3) * fade), transformOrigin: "50% 50%", transform: `scale(${f2(Math.max(0, bloom) * (1 - leave * 0.12))})` }}>
        <Glass kit={kit} cx={R} cy={R} r={R} img={img} zoom={zoom * 1.5} start={start} sx={x} sy={y} />
        <div style={{ position: "absolute", inset: 0, borderRadius: R, border: `2.5px solid ${kit.line}`, boxShadow: "0 24px 60px rgba(0,0,0,.6)", ...(img ? {} : { background: `linear-gradient(160deg,${kit.a}cc,rgba(10,11,15,.94) 72%)` }) }} />
        {b && !img && (
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap" }}>
            {b.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${b.px}px/${f2(lh)}px ${kit.sans}`, letterSpacing: ".03em", color: kit.ink, opacity: f2(cl((t - 1.05 - i * 0.08) / 0.3)) }}>{l}</div>)}
          </div>
        )}
        {b && img && (
          <div style={{ position: "absolute", left: R - 300, width: 600, top: cy < y && !V ? -18 - (b.lines.length * lh) : R * 2 + 18, textAlign: "center", whiteSpace: "nowrap", textShadow: FIN_SHADOW }}>
            {b.lines.map((l, i) => <div key={i} style={{ font: `500 ${b.px}px/${f2(lh)}px ${kit.sans}`, color: kit.ink, opacity: f2(cl((t - 1.05 - i * 0.08) / 0.3)) }}>{l}</div>)}
          </div>
        )}
      </div>
    </>
  );
}

/** 版式三 · 对焦框:四个直角从大收拢到目标上,一道光扫过,框边读出坐标。框是长方形,贴着要指的东西 */
function Reticle({ kit, x, y, r, text, img, zoom, start, out }: Ctx) {
  const { t, W, H, V } = kit;
  const bw = Math.max(r * 2.3, 120);
  const bh = Math.max(r * 1.55, 90);
  const lock = eCam(prog(t, 0.05, 0.75));
  const leave = eCam(cl(out * 1.5));
  const sp = mix(2.1, 1, lock) + leave * 0.7; // 退场再张开
  const w = bw * sp, h = bh * sp;
  const a = cl((t - 0.02) / 0.25) * (1 - leave);
  const arm = 34;
  const scan = prog(t, 0.72, 0.8);
  const shown = eOut(prog(t, 0.8, 0.45)) * (1 - eCam(cl(out * 2)));
  const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const b = text ? finFitLines(text, kit.item(V ? 46 : 42), Math.min(W - 100, 560), 0.02, 2) : null;
  const lh = b ? b.px * 1.38 : 0;
  const totalH = b ? b.lines.length * lh : 0;
  const floor = V ? 1550 : 925;
  const below = y + bh / 2 + 56 + totalH < floor;
  const tw = Math.max(bw, 520);
  const lx = Math.max(40, Math.min(W - tw - 40, x - bw / 2));
  const ly = below ? y + bh / 2 + 30 : y - bh / 2 - 44 - totalH;
  return (
    <>
      <FinSpot x={x} y={y} r={Math.hypot(bw, bh) / 2} W={W} H={H} opacity={0.8 * eCam(prog(t, 0.3, 0.6)) * (1 - out)} />
      {img && (
        <div style={{ position: "absolute", left: x - bw / 2, top: y - bh / 2, width: bw, height: bh, overflow: "hidden", opacity: f2(eOut(prog(t, 0.72, 0.4)) * (1 - leave)) }}>
          <div style={{ position: "absolute", left: bw / 2 - x * zoom, top: bh / 2 - y * zoom, width: W * zoom, height: H * zoom }}>
            <FinMedia kit={kit} src={img} start={start} w={W * zoom} h={H * zoom} />
          </div>
        </div>
      )}
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none", opacity: f2(a) }}>
        {corners.map(([sx, sy], i) => {
          const cx = x + sx * w / 2, cy = y + sy * h / 2;
          return <path key={i} d={`M${f2(cx - sx * arm)} ${f2(cy)}H${f2(cx)}V${f2(cy - sy * arm)}`} fill="none" style={{ stroke: kit.line, strokeWidth: 3, filter: `drop-shadow(0 0 6px ${kit.line}aa)` }} />;
        })}
        {scan > 0 && scan < 1 && <rect x={x - bw / 2} y={y - bh / 2 + bh * eCam(scan) - 1} width={bw} height={2} style={{ fill: kit.hi, opacity: Math.sin(scan * Math.PI), filter: `drop-shadow(0 0 10px ${kit.hi})` }} />}
        <line x1={x - 9} y1={y} x2={x + 9} y2={y} style={{ stroke: kit.ink, strokeWidth: 1.2, opacity: img ? 0 : shown * 0.8 }} />
        <line x1={x} y1={y - 9} x2={x} y2={y + 9} style={{ stroke: kit.ink, strokeWidth: 1.2, opacity: img ? 0 : shown * 0.8 }} />
      </svg>
      <div className="fin-drag" {...handle} style={{ left: x - bw / 2, top: y - bh / 2, width: bw, height: bh }} />
      <div style={{ position: "absolute", left: x + bw / 2 - 240, width: 240, top: y - bh / 2 - 34, textAlign: "right", font: `500 ${kit.item(20)}px ${kit.num}`, letterSpacing: ".12em", color: kit.line, whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(shown) }}>{`${Math.round(x)} · ${Math.round(y)}`}</div>
      {b && (
        <div className="fin-drag" {...labelH} style={{ left: lx + kit.ox, top: ly + kit.oy, width: tw, height: totalH, whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(shown) }}>
          {b.lines.map((l, i) => <div key={i} style={{ height: lh, overflow: "hidden" }}><div style={{ font: `500 ${b.px}px/${f2(lh)}px ${kit.sans}`, letterSpacing: ".04em", color: kit.ink, transform: `translateY(${f2((1 - eOut(prog(t, 0.85 + i * 0.1, 0.5))) * 100)}%)` }}>{l}</div></div>)}
        </div>
      )}
    </>
  );
}

const LAYOUTS = ["lens", "reticle", "inset"] as const;

/** 指重点:圆镜推到目标,周围轻轻压暗。目标和说明都能拖 */
function FinLoupe({ params, playToken }: EffectProps<FinLoupeParams>) {
  const raw = useLinKit(params, playToken);
  const kit: FinKit = { ...raw, ox: Number(params.labelDX) || 0, oy: Number(params.labelDY) || 0 };
  const { x, y } = finTarget(params, kit.W, kit.H);
  const size = Math.max(Number(params.targetW) || 0, Number(params.targetH) || 0);
  const r = Math.max(60, Math.min(260, size ? size / 2 : kit.V ? 118 : 128));
  const ctx: Ctx = { kit, x, y, r, text: String(params.text ?? ""), img: String(params.img ?? ""), zoom: Math.max(1.1, Number(params.zoom) || 2), start: Number(params.__start) || 0, out: kit.out(0.6) };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinOverlay kit={kit} params={{}}>
      {layout === "lens" && <Lens {...ctx} />}
      {layout === "inset" && <Inset {...ctx} />}
      {layout === "reticle" && <Reticle {...ctx} />}
    </FinOverlay>
  );
}

export const finLoupeDef: EffectDef<FinLoupeParams> = {
  id: "fin-loupe",
  hideControls: ["material",  "panelShape",  "titleSize",  "colorB"],
  addedAt: "2026-11-01",
  name: "FinLoupe",
  description: "指重点 · 目标点周围轻压暗,不压脸:推镜(圆镜斜推到目标)、对焦框(四角收拢加扫光)、引出(小圈切线引到人一侧的大圆)三种版式;填 img 才真放大",
  tags: ["推近定格", "扫过点亮"],
  fn: "pointer",
  selfPosition: true,
  movable: false,
  vTier: "still",
  selfExit: true,

  defaults: { text: "", targetW: 0, targetH: 0, img: "", zoom: 2, ...FIN_POINTER_DEFAULTS },
  controls: [
    { key: "text", label: "说明(可空)", type: "text" },
    { key: "targetW", label: "目标宽(0 = 自动)", type: "range", min: 0, max: 800, step: 2, unit: "px", presetRole: "style" },
    { key: "targetH", label: "目标高(0 = 自动)", type: "range", min: 0, max: 800, step: 2, unit: "px", presetRole: "style" },
    mediaControl("img", "镜里放大的画面(和底下同一张图或同一段视频,可空)"),
    { key: "zoom", label: "放大倍数", type: "range", min: 1.2, max: 5, step: 0.1, presetRole: "style" },
    ...finPointerControls([{ label: "推镜", value: "lens" }, { label: "对焦框", value: "reticle" }, { label: "引出", value: "inset" }]),
  ],
  Component: FinLoupe,
};

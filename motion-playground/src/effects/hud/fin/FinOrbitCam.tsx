import type { EffectDef, EffectProps } from "../../types";
import { FIN_STYLE_DEFAULTS, FinBackdrop, cl, finCap, eCam, f2, finFit, finFitLines, finRows, finStyleControls, prog, resolveLinTheme, useLinKit, type FinKit } from "./kit";
import { FIN_CAM_DEFAULTS, FinCamVideo, camPos, camOff, camSize, lerpBox, finCamControls, finCamK, finCamShow, finCamSpeed, finClock, stageOf, type CamBox } from "./cam";

export interface FinOrbitCamParams {
  camSrc: string;
  side: string;
  size: number;
  note: string;
  title: string;
  /** 每换一角讲一条:一行一条 */
  items: string;
  /** 换角的秒数,逗号隔开;留空按卡长平分 */
  times: string;
  [key: string]: unknown;
}

const LAYOUTS = ["dial", "track", "reticle"] as const;
type Layout = (typeof LAYOUTS)[number];
const BIAS = ["stage", "editorial", "dense"];
const pickLayout = (p: Record<string, unknown>): Layout => (LAYOUTS as readonly string[]).includes(String(p.layout)) ? (p.layout as Layout) : LAYOUTS[BIAS.indexOf(resolveLinTheme(p).bias)];
const MOVE = 1.25;

const itemsOf = (p: Record<string, unknown>) => finCap(finRows(p.items).map((r) => r.parts[0] ?? ""), 6, (text) => text);
/** 什么时候换角:填了用填的,没填按条数在卡长里平分;短卡不换 */
function movesOf(p: Record<string, unknown>, total: number): number[] {
  const given = String(p.times ?? "").split(/[,，\s]+/).map(Number).filter((n) => Number.isFinite(n) && n > 0.9);
  const usable = (at: number) => !Number.isFinite(total) || at + MOVE < total - 1.8;
  if (given.length) return given.filter(usable);
  const n = Math.max(2, itemsOf(p).length);
  const span = Number.isFinite(total) ? total : n * 4;
  return Array.from({ length: n - 1 }, (_, i) => 1 + ((span - 1) * (i + 1)) / n).filter(usable);
}

/** 走到第几站(带小数)→ 窗的中心。两站之间是一段弧,控制点在另一个角上,来回不走同一条线 */
function ringAt(p: Record<string, unknown>, W: number, H: number, s: number) {
  const V = H > W, d = (V ? 350 : 390) * camSize(p);
  const { dx, dy } = camOff(p);
  const m = d / 2 + (V ? 60 : 70);
  const top = V ? 196 + d / 2 : m, low = V ? 1500 - d / 2 : H - m;
  const left = p.side !== "right";
  const A = { x: left ? m : W - m, y: low }, B = { x: left ? W - m : m, y: top };
  const i = Math.floor(s), u = s - i, odd = i % 2 === 1;
  const from = odd ? B : A, to = odd ? A : B;
  const c = odd ? { x: B.x, y: A.y } : { x: A.x, y: B.y };
  const q = (a: number, b: number, e: number) => (1 - u) * (1 - u) * a + 2 * (1 - u) * u * b + u * u * e;
  return { x: q(from.x, c.x, to.x) + dx, y: q(from.y, c.y, to.y) + dy, d, A, B };
}

const geom = (p: Record<string, unknown>, W: number, H: number, el: number, total: number) => {
  const moves = movesOf(p, total);
  const s = moves.reduce((sum, at) => sum + eCam(prog(el, at, MOVE)), 0);
  const c = ringAt(p, W, H, s);
  const dock: CamBox = { x: c.x - c.d / 2, y: c.y - c.d / 2, w: c.d, h: c.d, r: c.d / 2 };
  const k = finCamK(el, total);
  return { g: lerpBox(dock, W, H, k), k, s, c };
};

interface Ctx { kit: FinKit; c: ReturnType<typeof ringAt>; s: number; k: number; items: string[]; title: string; note: string; show: number; left: boolean }

/** 文字块:永远站在人对面,人换角它就轻轻让开 */
function Copy({ kit, c, s, items, title, note, show, left, size }: Ctx & { size: number }) {
  const { V, W, H } = kit;
  const i = Math.min(Math.max(0, items.length - 1), Math.round(s));
  const u = cl(1 - Math.abs(s - Math.round(s)) * 2.2);
  const lean = V ? 0 : ((c.x - W / 2) / (W / 2)) * -90;
  const maxW = V ? W - 130 : W * 0.56;
  const cur = items[i] ?? "";
  const fit = cur ? finFitLines(cur, kit.title(size), maxW, 0.05, 2) : null;
  const tsize = title ? finFit(title, kit.item(V ? 44 : 44), maxW, 0.14) : 0;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: V ? 770 : H * 0.5 - 150, textAlign: "center", opacity: f2(show), transform: `translateX(${f2(lean)}px)`, whiteSpace: "nowrap" }}>
      {title && <div style={{ font: `500 ${tsize}px ${kit.sans}`, letterSpacing: ".14em", color: kit.line, marginBottom: 22, opacity: f2(u) }}>{title}</div>}
      {fit && <div style={{ opacity: f2(u), transform: `translateY(${f2((1 - u) * (left ? 18 : -18))}px)` }}>{fit.lines.map((l, n) => <div key={n} style={{ font: `${kit.zhWeight} ${fit.px}px/1.24 ${kit.sans}`, letterSpacing: ".05em", color: kit.ink }}>{l}</div>)}</div>}
      {note && <div style={{ marginTop: 26, font: `400 ${finFit(note, kit.item(36), maxW, 0)}px ${kit.sans}`, color: "rgba(245,240,228,.66)", opacity: f2(u) }}>{note}</div>}
    </div>
  );
}

const ticks = (r: number, n: number, major: number, long: number) => {
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, l = i % major === 0 ? long : long * 0.42;
    d += `M${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}L${(Math.cos(a) * (r + l)).toFixed(1)} ${(Math.sin(a) * (r + l)).toFixed(1)}`;
  }
  return d;
};
const Svg = ({ c, W, H, children, opacity }: { c: { x: number; y: number }; W: number; H: number; opacity: number; children: React.ReactNode }) => (
  <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, zIndex: 8, opacity: f2(opacity), pointerEvents: "none", overflow: "visible" }}>
    <g transform={`translate(${f2(c.x)} ${f2(c.y)})`}>{children}</g>
  </svg>
);

/** 版式一 · 刻度盘:一圈刻度,人走多远它转多远;金色弧是这段讲了多久 */
function Dial(ctx: Ctx) {
  const { kit, c, s, show } = ctx;
  const { t, D, W, H } = kit;
  const R = c.d / 2;
  const span = Number.isFinite(D) ? D : 12;
  const circ = 2 * Math.PI * (R + 11);
  return (
    <>
      <Copy {...ctx} size={132} />
      <Svg c={c} W={W} H={H} opacity={show}>
        <circle r={R + 1} fill="none" style={{ stroke: kit.ink, strokeWidth: 2 }} />
        <g transform={`rotate(${f2(s * 180 + t * 5)})`}><path d={ticks(R + 22, 72, 6, 20)} fill="none" style={{ stroke: kit.line, strokeWidth: 1.5 }} /></g>
        <circle r={R + 11} fill="none" transform="rotate(-90)" strokeDasharray={`${f2(circ * cl(t / span))} ${f2(circ)}`} style={{ stroke: kit.hi, strokeWidth: 3 }} />
      </Svg>
    </>
  );
}

/** 版式二 · 轨道:整条弧线画在舞台上,走过的亮;一颗小星绕着窗转,每一站有个小刻点 */
function Track(ctx: Ctx) {
  const { kit, c, s, show } = ctx;
  const { t, W, H } = kit;
  const R = c.d / 2;
  const { A, B } = c;
  const sat = t * 0.9 + s * Math.PI;
  const up = `M${f2(A.x)} ${f2(A.y)}Q${f2(A.x)} ${f2(B.y)} ${f2(B.x)} ${f2(B.y)}`;
  const down = `M${f2(B.x)} ${f2(B.y)}Q${f2(B.x)} ${f2(A.y)} ${f2(A.x)} ${f2(A.y)}`;
  return (
    <>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, opacity: f2(show), overflow: "visible", pointerEvents: "none" }}>
        <path d={up} fill="none" strokeDasharray="2 12" strokeLinecap="round" style={{ stroke: kit.line, strokeWidth: 3, opacity: 0.9 }} />
        <path d={down} fill="none" strokeDasharray="2 12" strokeLinecap="round" style={{ stroke: "#F5F0E4", strokeWidth: 2.5, opacity: 0.4 }} />
        {[A, B].map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={R + 34} fill="none" style={{ stroke: "rgba(245,240,228,.34)", strokeWidth: 1 }} />)}
      </svg>
      <Copy {...ctx} size={124} />
      <Svg c={c} W={W} H={H} opacity={show}>
        <circle r={R + 1} fill="none" style={{ stroke: kit.ink, strokeWidth: 1.5 }} />
        <circle r={R + 15} fill="none" style={{ stroke: kit.line, strokeWidth: 1, opacity: 0.7 }} />
        <circle cx={Math.cos(sat) * (R + 15)} cy={Math.sin(sat) * (R + 15)} r={7} style={{ fill: kit.hi, filter: `drop-shadow(0 0 8px ${kit.hi})` }} />
      </Svg>
    </>
  );
}

/** 版式三 · 准星:十字细线贯穿整个舞台,跟着窗走;三段弧逆向转,旁边跳坐标和时码 */
function Reticle(ctx: Ctx) {
  const { kit, c, s, show, items } = ctx;
  const { t, W, H } = kit;
  const R = c.d / 2;
  const arc = (a0: number, a1: number, r: number) => `M${f2(Math.cos(a0) * r)} ${f2(Math.sin(a0) * r)}A${r} ${r} 0 0 1 ${f2(Math.cos(a1) * r)} ${f2(Math.sin(a1) * r)}`;
  const n = Math.max(2, items.length);
  const labelLeft = c.x > W / 2;
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: c.y, width: W, height: 1, background: `${kit.line}aa`, opacity: f2(show) }} />
      <div style={{ position: "absolute", top: 0, left: c.x, height: H, width: 1, background: `${kit.line}aa`, opacity: f2(show) }} />
      <Copy {...ctx} size={116} />
      <Svg c={c} W={W} H={H} opacity={show}>
        <circle r={R} fill="none" style={{ stroke: kit.ink, strokeWidth: 1.5 }} />
        <g transform={`rotate(${f2(-s * 240 - t * 9)})`}>
          {[0, 1, 2].map((i) => <path key={i} d={arc((i * 2 * Math.PI) / 3, (i * 2 * Math.PI) / 3 + 1.25, R + 16)} fill="none" style={{ stroke: kit.line, strokeWidth: 3 }} />)}
        </g>
      </Svg>
      <div style={{ position: "absolute", zIndex: 8, top: c.y - R - 62, [labelLeft ? "right" : "left"]: labelLeft ? W - c.x + 12 : c.x + 12, font: `500 ${kit.item(26)}px ${kit.num}`, letterSpacing: ".14em", color: kit.line, whiteSpace: "nowrap", opacity: f2(show) }}>
        {String(Math.min(n, Math.round(s) + 1)).padStart(2, "0")}/{String(n).padStart(2, "0")} · {finClock(t)}
      </div>
    </>
  );
}

/** 圆窗沿弧线换到另一角,文字让开,圈和刻度跟着转 */
function FinOrbitCam({ params, playToken }: EffectProps<FinOrbitCamParams>) {
  const kit = useLinKit(params, playToken, finCamSpeed(0.55));
  const { t, D, W, H } = kit;
  const total = Number.isFinite(D) ? D : Infinity;
  const { g, k, s, c } = geom(params, W, H, kit.rt, total);
  const layout = pickLayout(params);
  const list = itemsOf(params), note0 = String(params.note ?? "");
  // 只填 note 时它就是舞台上的大字
  const ctx: Ctx = { kit, c, s, k, items: list.length ? list : note0 ? [note0] : [], title: String(params.title ?? ""), note: list.length ? note0 : "", show: finCamShow(t, D, 0.55, kit.rt), left: params.side !== "right" };
  return (
    <FinBackdrop t={t + 10} D={Infinity} glow={kit.a} material={kit.material} seed={kit.seed}>
      {layout === "dial" && <Dial {...ctx} />}
      {layout === "track" && <Track {...ctx} />}
      {layout === "reticle" && <Reticle {...ctx} />}
      <FinCamVideo g={g} src={params.camSrc} k={k} pos={camPos(g, W, H)} />
    </FinBackdrop>
  );
}

export const finOrbitCamDef: EffectDef<FinOrbitCamParams> = {
  id: "fin-orbitcam",
  hideControls: ["panelShape",  "colorB"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinOrbitCam",
  description: "运镜 · 圆窗沿弧线换到另一角,文字让开:刻度盘(刻度跟着转)、轨道(整条弧线画在舞台上)、准星(十字线贯穿舞台)三种版式",
  tags: ["推近定格"],
  fn: "camera",
  selfPosition: true,
  vTier: "still",

  pipAt: (params, ratio, el, total) => {
    const { W, H } = stageOf(ratio);
    const { g } = geom(params, W, H, el, total);
    return { x: g.x, y: g.y, w: g.w, h: g.h, r: g.r, pos: camPos(g, W, H) };
  },
  defaults: {
    ...FIN_CAM_DEFAULTS,
    note: "",
    title: "",
    items: "",
    times: "",
    ...FIN_STYLE_DEFAULTS,
  },
  demo: { note: "这一段的重点" },
  controls: [
    ...finCamControls("圆窗大小"),
    { key: "title", label: "小标题(可空)", type: "text" },
    { key: "items", label: "每一站的话(行用 | 或换行隔开,可空)", type: "textarea", rows: 3 },
    { key: "note", label: "一句话(可空)", type: "text" },
    { key: "times", label: "换角的秒数(逗号隔开,留空按卡长平分)", type: "text" },
    ...finStyleControls([{ label: "刻度盘", value: "dial" }, { label: "轨道", value: "track" }, { label: "准星", value: "reticle" }]),
  ],
  Component: FinOrbitCam,
};

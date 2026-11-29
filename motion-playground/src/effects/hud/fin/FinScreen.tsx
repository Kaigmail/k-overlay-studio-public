import type { EffectDef, EffectProps } from "../../types";
import { FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinMedia, FinOverlay, FinScrim, cl, eBack, eCam, eOut, f2, finDrag, finFit, finOverlayControls, mediaControl, mix, prog, useLinKit, type FinKit } from "./kit";
import { finClock } from "./cam";

export interface FinScreenParams {
  img: string;
  line1: string;
  line2: string;
  note: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; img: string; start: number; line1: string; line2: string; note: string; out: number }

/** 屏幕和字的位置:横版贴人的一侧,竖版在胸前以下 */
function layoutOf(kit: FinKit, wide: number, vw: number) {
  const { V, zone: z, W } = kit;
  const w = V ? vw : wide;
  const h = Math.round(w * 0.5625);
  const x = V ? (W - w) / 2 : z.dir > 0 ? 40 : W - 40 - w;
  return { w, h, x };
}

function Words({ kit, line1, line2, note, x, y, w, seen, align }: { kit: FinKit; line1: string; line2: string; note: string; x: number; y: number; w: number; seen: number; align: "left" | "right" | "center" }) {
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align, whiteSpace: "nowrap", opacity: f2(seen), transform: `translateY(${f2((1 - seen) * 14)}px)`, textShadow: FIN_SHADOW }}>
      {line1 && <div style={{ font: `${kit.zhWeight} ${finFit(line1, kit.title(kit.V ? 44 : 52), w, 0.06)}px/1.3 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink }}>{line1}</div>}
      {line2 && <div style={{ font: `500 ${finFit(line2, kit.item(28), w, 0.08)}px/1.5 ${kit.num}`, letterSpacing: ".08em", color: kit.line }}>{line2}</div>}
      {note && <div style={{ marginTop: 4, font: `400 ${finFit(note, kit.item(kit.V ? 30 : 34), w, 0)}px/1.45 ${kit.sans}`, color: "rgba(245,240,228,.84)" }}>{note}</div>}
    </div>
  );
}

/** 版式一 · 浮屏:屏幕朝人的方向斜着,后面一团主色光跟着呼吸;屏幕飘进来,结束时往纵深退 */
function Float({ kit, img, start, line1, line2, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const { w, h, x } = layoutOf(kit, 590, 620);
  const top = V ? z.y + 8 : (kit.H - h) / 2 - 60;
  const inK = eBack(prog(t, 0.05, 0.95));
  const leave = eCam(cl(out * 1.2));
  const ang = z.dir * ((V ? 9 : 15) + kit.sway("float", 1.6, 0.5));
  const lift = kit.sway("float-y", 7, 0.42);
  const breath = 0.62 + 0.14 * Math.sin(t * 0.9);
  return (
    <>
      <FinScrim kit={kit} opacity={0.68 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag lin-3d" {...finDrag} style={{ left: x, top, width: w, height: h, perspectiveOrigin: z.dir > 0 ? "10% 50%" : "90% 50%" }}>
        <div style={{ position: "absolute", left: -Math.min(x, 110), right: -Math.min(kit.W - x - w, 110), top: -100, bottom: -100, background: `radial-gradient(ellipse at 50% 50%,${kit.hi}88,${kit.a}66 42%,transparent 70%)`, opacity: f2(breath * cl(inK * 1.5) * (1 - leave)), transform: `translateY(${f2(lift * 0.5)}px)` }} />
        <div style={{ position: "absolute", inset: 0, transform: `translate3d(${f2(-z.dir * (1 - inK) * 160)}px,${f2(lift)}px,${f2((1 - inK) * -300 - leave * 420)}px) rotateY(${f2(ang)}deg) rotateZ(${f2(z.dir * kit.r("float-z", -1.4, -0.4))}deg)`, opacity: f2(cl(inK * 3) * (1 - leave)), overflow: "hidden", borderRadius: 6, outline: "1px solid rgba(245,240,228,.55)", boxShadow: "0 36px 80px rgba(0,0,0,.7)" }}>
          <FinMedia kit={kit} src={img} start={start} w={w} h={h} />
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(115deg,rgba(255,255,255,.13),transparent 30%)" }} />
        </div>
      </div>
      <Words kit={kit} line1={line1} line2={line2} note={note} x={V ? z.x : z.dir > 0 ? 72 : kit.W - 72 - z.w} y={top + h + (V ? 14 : 44)} w={V ? z.w : z.w} seen={cl((t - 0.7) / 0.5) * (1 - leave)} align={V ? "center" : z.align} />
    </>
  );
}

/** 版式二 · 监视器:一块正的监视器,上沿是录制灯和时码,下沿一根金线走播放进度。没有倾斜,靠细节立住 */
function Monitor({ kit, img, start, line1, line2, note, out }: Ctx) {
  const { t, D, V, zone: z } = kit;
  const { w, h, x } = layoutOf(kit, 580, 620);
  const barH = 46, footH = 8;
  const top = V ? z.y + 2 : (kit.H - h) / 2 - 70;
  const open = eCam(prog(t, 0.06, 0.7)) * (1 - eCam(cl(out * 1.3)));
  const dur = Number.isFinite(D) ? D : 12;
  const played = cl(t / dur);
  return (
    <>
      <FinScrim kit={kit} opacity={0.7 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: x, top, width: w, height: h + barH + footH, opacity: f2(cl(open * 2.4)) }}>
        <div style={{ ...kit.sheet(1), position: "absolute", left: -1, right: -1, top: 0, height: barH, borderRadius: "4px 4px 0 0", display: "flex", alignItems: "center", gap: 12, padding: "0 16px", boxSizing: "border-box", font: `500 ${kit.item(22)}px ${kit.num}`, letterSpacing: ".18em", color: kit.ink, whiteSpace: "nowrap", transform: `translateY(${f2((1 - open) * (h / 2))}px)` }}>
          <span style={{ width: 11, height: 11, borderRadius: 11, background: kit.hi, opacity: Math.floor(t * 1.5) % 2 ? 0.3 : 1, boxShadow: `0 0 10px ${kit.hi}` }} />
          <span>▶</span>
          <span style={{ marginLeft: "auto", color: kit.line }}>{finClock(t)}</span>
        </div>
        <div style={{ position: "absolute", left: 0, top: barH, width: w, height: h, overflow: "hidden", clipPath: `inset(${f2((1 - open) * 50)}% 0)`, background: "#050608" }}>
          <FinMedia kit={kit} src={img} start={start} w={w} h={h} />
        </div>
        <div style={{ position: "absolute", left: -1, right: -1, top: barH + h, height: footH, background: "rgba(10,11,15,.92)", borderRadius: "0 0 4px 4px", transform: `translateY(${f2(-(1 - open) * (h / 2))}px)` }}>
          <div style={{ width: `${f2(played * 100)}%`, height: 3, background: kit.line, boxShadow: `0 0 10px ${kit.line}` }} />
        </div>
      </div>
      <Words kit={kit} line1={line1} line2={line2} note={note} x={V ? z.x : z.dir > 0 ? 72 : kit.W - 72 - z.w} y={top + h + barH + footH + (V ? 10 : 30)} w={z.w} seen={cl((t - 0.7) / 0.5) * cl(1 - out * 1.5)} align={V ? "center" : z.align} />
    </>
  );
}

/** 版式三 · 投影:一束光从画面外打过来,屏幕先是一条亮线再张开;光里有浮尘,字写在光的下缘 */
function Beam({ kit, img, start, line1, line2, note, out }: Ctx) {
  const { t, V, zone: z, W, H } = kit;
  const { w, h, x } = layoutOf(kit, 600, 640);
  const top = V ? z.y + 6 : (H - h) / 2 - 60;
  const ox = V ? -80 : z.dir > 0 ? -160 : W + 160;
  const oy = V ? H : H + 80;
  const near = V || z.dir > 0 ? x : x + w;
  const aim = eOut(prog(t, 0.02, 0.5)) * (1 - eCam(cl(out * 1.6 - 0.6)));
  const open = eCam(prog(t, 0.34, 0.65)) * (1 - eCam(cl(out * 1.6)));
  const midY = top + h / 2;
  const y0 = midY - (h / 2) * Math.max(0.02, open), y1 = midY + (h / 2) * Math.max(0.02, open);
  const far = V || z.dir > 0 ? x + w : x;
  const dust = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const u = ((t * kit.r(`d${i}s`, 0.04, 0.09) + kit.r(`d${i}`)) % 1);
    return { cx: mix(ox, near + (far - near) * 0.4, u), cy: mix(oy, midY + kit.r(`d${i}y`, -0.34, 0.34) * h, u), o: Math.sin(u * Math.PI) * 0.6 };
  });
  return (
    <>
      <FinScrim kit={kit} opacity={0.72 * cl(t / 0.5) * (1 - out)} />
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, opacity: f2(aim), pointerEvents: "none", overflow: "visible" }}>
        <defs>
          <linearGradient id={`fin-beam-${kit.seed}`} gradientUnits="userSpaceOnUse" x1={ox} y1={oy} x2={near} y2={midY}>
            <stop offset="0" stopColor={kit.hi} stopOpacity=".36" />
            <stop offset="1" stopColor={kit.hi} stopOpacity=".05" />
          </linearGradient>
        </defs>
        <polygon points={`${ox},${oy - 20} ${ox},${oy + 20} ${V ? far : near},${y1} ${V ? near : far},${y0}`} fill={`url(#fin-beam-${kit.seed})`} />
        {dust.map((d, i) => <circle key={i} cx={d.cx} cy={d.cy} r={1.6 + (i % 3)} fill={kit.ink} opacity={d.o} />)}
      </svg>
      <div className="fin-drag" {...finDrag} style={{ left: x, top, width: w, height: h }}>
        <div style={{ position: "absolute", inset: 0, overflow: "hidden", clipPath: `inset(${f2((1 - open) * 49.6)}% 0)`, boxShadow: `0 0 54px ${kit.hi}44`, outline: `1px solid ${kit.hi}88` }}>
          <FinMedia kit={kit} src={img} start={start} w={w} h={h} />
        </div>
        {open < 1 && <div style={{ position: "absolute", left: -12, right: -12, top: h / 2 - 1, height: 2, background: kit.ink, boxShadow: `0 0 18px ${kit.hi}`, opacity: f2(aim * cl((1 - open) * 8)) }} />}
      </div>
      <Words kit={kit} line1={line1} line2={line2} note={note} x={V ? z.x : z.dir > 0 ? 72 : W - 72 - z.w} y={top + h + (V ? 12 : 34)} w={z.w} seen={cl((t - 0.9) / 0.5) * cl(1 - out * 1.6)} align={V ? "center" : z.align} />
    </>
  );
}

const LAYOUTS = ["float", "monitor", "beam"] as const;

/** 放一段视频:人留在画面里,屏幕站在人的一侧 */
function FinScreen({ params, playToken }: EffectProps<FinScreenParams>) {
  const kit = useLinKit(params, playToken);
  const ctx: Ctx = { kit, img: String(params.img ?? ""), start: Number(params.__start) || 0, line1: String(params.line1 ?? ""), line2: String(params.line2 ?? ""), note: String(params.note ?? ""), out: kit.out(0.65) };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "float" && <Float {...ctx} />}
      {layout === "monitor" && <Monitor {...ctx} />}
      {layout === "beam" && <Beam {...ctx} />}
    </FinOverlay>
  );
}

export const finScreenDef: EffectDef<FinScreenParams> = {
  id: "fin-screen",
  hideControls: ["panelShape",  "colorB"],
  addedAt: "2026-11-01",
  name: "FinScreen",
  description: "放视频 · 叠在人一侧不压脸:浮屏(斜着,背后主色光晕)、监视器(录制灯、时码、进度线)、投影(光束打来,亮线张开成屏)三种版式",
  tags: ["3D 浮屏"],
  fn: "video",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { img: "", line1: "", line2: "", note: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { line1: "现场片段" },
  controls: [
    mediaControl("img", "视频或图"),
    { key: "line1", label: "标题(可空)", type: "text" },
    { key: "line2", label: "小字(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    ...finOverlayControls([{ label: "浮屏", value: "float" }, { label: "监视器", value: "monitor" }, { label: "投影", value: "beam" }]),
  ],
  Component: FinScreen,
};

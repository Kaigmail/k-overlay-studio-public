import type { EffectDef, EffectProps } from "../../types";
import { MediaImg } from "../MediaImg";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_SHADOW, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eCam, eOut, f2, finFit, finFitLines, finPipAt, finStyleControls, mediaControl, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinMacroParams {
  img: string;
  title: string;
  note: string;
  focusX: number;
  focusY: number;
  camSrc?: string;
  __start?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; img: string; start: number; title: string; note: string; fx: number; fy: number; out: number }

const LAYOUTS = ["slant", "scan", "pull"] as const;

/** 屏幕面。没填图就是一块空的玻璃:只有边光和细格,不画假界面 */
function Surface({ kit, img, start }: { kit: FinKit; img: string; start: number }) {
  if (img) return <><div className="fin-fitback"><MediaImg className="fin-cover" src={img} tStart={start} /></div><MediaImg className="fin-fit" src={img} tStart={start} /></>; // 手机竖图不裁,两边用同一张虚化垫底
  return (
    <div style={{ position: "absolute", inset: 0, background: `linear-gradient(145deg,${kit.a}66,#101218 46%,${kit.b}55)` }}>
      <div style={{ position: "absolute", inset: 0, backgroundImage: "linear-gradient(rgba(245,240,228,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(245,240,228,.07) 1px,transparent 1px)", backgroundSize: "6.25% 10%" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(115deg,transparent 32%,rgba(255,255,255,.1) 44%,transparent 54%)" }} />
    </div>
  );
}

function Caption({ kit, title, note, x, y, w, a, align = "left" }: { kit: FinKit; title: string; note: string; x: number; y: number; w: number; a: number; align?: "left" | "center" }) {
  if (!title && !note) return null;
  const f = title ? finFitLines(title, kit.title(kit.V ? 80 : 84), w, 0.1, kit.V ? 2 : 1) : null;
  const n = note ? finFit(note, kit.item(kit.V ? 42 : 42), w, 0.06) : 0;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align, whiteSpace: "nowrap", opacity: f2(a), transform: `translateY(${f2((1 - a) * 22)}px)`, textShadow: FIN_SHADOW }}>
      {f && f.lines.map((l, i) => <div key={i} style={{ font: `${Math.max(kit.zhWeight, 600)} ${f.px}px/1.28 ${kit.sans}`, letterSpacing: ".1em", color: kit.ink }}>{l}</div>)}
      {note && <div style={{ font: `400 ${f2(n)}px/1.5 ${kit.sans}`, letterSpacing: ".06em", color: "rgba(245,240,228,.8)" }}>{note}</div>}
    </div>
  );
}

const Brackets = ({ kit, x, y, w, h, a }: { kit: FinKit; x: number; y: number; w: number; h: number; a: number }) => (
  <svg width={w} height={h} style={{ position: "absolute", left: x, top: y, overflow: "visible", opacity: f2(a) }}>
    {[[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]].map(([px, py, dx, dy], i) => <path key={i} d={`M ${px + dx * 52} ${py} L ${px} ${py} L ${px} ${py + dy * 52}`} fill="none" stroke={kit.line} strokeWidth={3} />)}
  </svg>
);

/** 版式一 · 贴屏斜拍:截图倒向远处,只有一条焦平面是实的,前后都虚;焦平面慢慢往前走,镜头跟着漂。退场拉虚、整块滑走 */
function Slant({ kit, img, start, title, note, fx, fy, out }: Ctx) {
  const { t, V, W, H, D } = kit;
  const pw = V ? 1500 : 2100, ph = pw * 0.625;
  const cx = V ? W / 2 : 760, cy = V ? 1000 : 480;
  const L = Number.isFinite(D) ? D : 8;
  const drift = eCam(prog(t, 0, L));
  const leave = eCam(cl(out / 0.9));
  const inK = eCam(prog(t, 0, 0.9));
  const k = mix(1.5, 1.72, drift) * mix(0.82, 1, inK);
  const band = mix(0.34, 0.62, drift);
  const blur = (1 - inK) * 18 + leave * 30;
  const rz = kit.r("rz", -18, -11);
  const mask = `linear-gradient(180deg,transparent ${f2((band - 0.2) * 100)}%,#000 ${f2((band - 0.07) * 100)}%,#000 ${f2((band + 0.07) * 100)}%,transparent ${f2((band + 0.2) * 100)}%)`;
  const dx = (0.5 - fx) * pw * 0.9, dy = (0.5 - fy) * ph * 0.9 + mix(60, -60, drift);
  const plane = { position: "absolute" as const, left: -pw / 2 + dx, top: -ph / 2 + dy, width: pw, height: ph };
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, overflow: "hidden", perspective: V ? 1200 : 1300, perspectiveOrigin: `${cx}px ${cy - 240}px`, opacity: f2(inK * (1 - cl((leave - 0.65) / 0.35))) }}>
        <div className="fin-plane" style={{ left: cx, top: cy, transform: `translateY(${f2(leave * 340)}px) rotateX(${f2(54 + leave * 16)}deg) rotateZ(${f2(rz)}deg) scale(${f2(k)})` }}>
          <div style={{ ...plane, overflow: "hidden", filter: `blur(${f2(9 + blur)}px) brightness(.62)` }}><Surface kit={kit} img={img} start={start} /></div>
          <div style={{ ...plane, overflow: "hidden", maskImage: mask, WebkitMaskImage: mask, opacity: f2(1 - cl(leave * 1.6)), filter: blur > 0.4 ? `blur(${f2(blur)}px)` : undefined }}><Surface kit={kit} img={img} start={start} /></div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: V ? 700 : 280, background: "linear-gradient(180deg,rgba(5,6,9,.9),transparent)" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: V ? 680 : 380, background: "linear-gradient(0deg,rgba(5,6,9,.94) 34%,transparent)" }} />
      <Brackets kit={kit} x={cx - (V ? 370 : 500)} y={cy - (V ? 190 : 170)} w={V ? 740 : 1000} h={V ? 380 : 340} a={eOut(prog(t, 0.7, 0.5)) * (1 - cl(out / 0.4)) * 0.85} />
      <Caption kit={kit} title={title} note={note} x={V ? 56 : 90} y={V ? 1350 : 820} w={V ? 968 : 1340} a={eOut(prog(t, 0.8, 0.6)) * (1 - cl(out / 0.4))} />
    </>
  );
}

/** 版式二 · 扫描:整张图微微斜放、虚着,一道金线从左扫到右,线走过的那一条是实的;线回到重点停住,缝隙拉开。退场缝隙收成线,线扫出画面 */
function Scan({ kit, img, start, title, note, fx, out }: Ctx) {
  const { t, V, W, H, D } = kit;
  const pw = V ? 992 : 1320, ph = pw * 0.625;
  const x0 = V ? 44 : 90, y0 = V ? 650 : 70;
  const L = Number.isFinite(D) ? D : 8;
  const a1 = Math.min(0.6, L * 0.08), a2 = a1 + Math.min(1.8, L * 0.24), a3 = a2 + Math.min(0.8, L * 0.1);
  const go = eCam(prog(t, a1, a2 - a1)), back = eCam(prog(t, a2, a3 - a2));
  const shut = eCam(cl(out / 0.5)), away = eCam(cl((out - 0.45) / 0.55));
  const pos = mix(mix(0, 1, go), fx, back);
  const lineX = mix(pos, 1.06, away);
  const slit = mix(0.09, 0.42, back) * (1 - shut);
  const lf = cl(pos - slit / 2) * 100, rt = cl(1 - pos - slit / 2) * 100;
  const clip = `inset(0 ${f2(rt)}% 0 ${f2(lf)}%)`;
  const inK = eCam(prog(t, 0, 0.7));
  const dim = 1 - away;
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, perspective: 2200, perspectiveOrigin: `${x0 + pw / 2}px ${y0 + ph / 2}px` }}>
        <div style={{ position: "absolute", left: x0, top: y0, width: pw, height: ph, transformStyle: "preserve-3d", transform: `rotateY(${f2((1 - inK) * 26 + (V ? -3 : -7) + away * -20 + kit.sway("sc", 0.7))}deg) rotateX(${f2(V ? 3 : 4)}deg) translateZ(${f2(away * -240)}px)`, opacity: f2(inK * (1 - cl((away - 0.4) / 0.6))) }}>
          <div style={{ position: "absolute", inset: 0, overflow: "hidden", filter: "blur(10px) brightness(.5) saturate(.8)", outline: "1px solid rgba(245,240,228,.3)" }}><Surface kit={kit} img={img} start={start} /></div>
          <div style={{ position: "absolute", inset: 0, overflow: "hidden", clipPath: clip }}><Surface kit={kit} img={img} start={start} /></div>
          {dim > 0 && <div style={{ position: "absolute", left: `${f2(lf)}%`, width: `${f2(100 - lf - rt)}%`, top: -16, bottom: -16, boxSizing: "border-box", borderLeft: `3px solid ${kit.line}`, borderRight: `3px solid ${kit.line}`, boxShadow: `0 0 24px ${kit.line}88`, opacity: f2(dim * cl(t / 0.5)) }} />}
          {shut > 0 && <div style={{ position: "absolute", left: `${f2(lineX * 100)}%`, top: -40, bottom: -40, width: 4, marginLeft: -2, background: "#fff", boxShadow: `0 0 26px ${kit.line}`, opacity: f2(shut) }} />}
        </div>
      </div>
      <Caption kit={kit} title={title} note={note} x={V ? 56 : 90} y={V ? 1300 : 900} w={V ? 968 : 1340} a={eOut(prog(t, a2, 0.6)) * (1 - cl(out / 0.4))} />
    </>
  );
}

/** 版式三 · 拉远:开场贴得极近,只看见一小块;镜头一路往后退,才看到是斜放在桌上的一整张,下面还有一道倒影。退场再一头扎回去 */
function Pull({ kit, img, start, title, note, fx, fy, out }: Ctx) {
  const { t, V, W, H, D } = kit;
  const pw = V ? 1000 : 1200, ph = pw * 0.625;
  const cx = V ? W / 2 : 760, cy = V ? 930 : 420;
  const L = Number.isFinite(D) ? D : 8;
  const pull = eCam(prog(t, 0.1, Math.min(3, L * 0.38)));
  const dive = Math.pow(cl(out / 0.95), 2.4);
  const k = mix(4.6, 1, pull) * (1 + dive * 7);
  const blur = (1 - cl(pull * 1.6)) * 7 + dive * 26;
  const tilt = mix(0, V ? 6 : 10, pull) * (1 - dive);
  const ox = (0.5 - fx) * pw * (1 - pull), oy = (0.5 - fy) * ph * (1 - pull);
  const a = cl(t / 0.35) * (1 - cl((dive - 0.65) / 0.35));
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, overflow: "hidden", perspective: 2000, perspectiveOrigin: `${cx}px ${cy}px` }}>
        <div className="fin-plane" style={{ left: cx, top: cy, transform: `rotateX(${f2(tilt * 1.1)}deg) rotateY(${f2(-tilt)}deg) scale(${f2(k)}) translate(${f2(ox)}px,${f2(oy)}px)`, opacity: f2(a) }}>
          <div style={{ position: "absolute", left: -pw / 2, top: -ph / 2, width: pw, height: ph, overflow: "hidden", outline: `2px solid ${kit.line}`, boxShadow: "0 40px 90px rgba(0,0,0,.65)", filter: blur > 0.3 ? `blur(${f2(blur)}px)` : undefined }}><Surface kit={kit} img={img} start={start} /></div>
          <div style={{ position: "absolute", left: -pw / 2, top: ph / 2 + 10, width: pw, height: ph * 0.34, overflow: "hidden", opacity: f2(0.22 * pull), transform: "scaleY(-1)", filter: "blur(5px)", maskImage: "linear-gradient(0deg,#000,transparent 82%)", WebkitMaskImage: "linear-gradient(0deg,#000,transparent 82%)" }}><div style={{ position: "absolute", left: 0, bottom: 0, width: pw, height: ph }}><Surface kit={kit} img={img} start={start} /></div></div>
        </div>
      </div>
      <Caption kit={kit} title={title} note={note} x={V ? 56 : 90} y={V ? 1350 : 900} w={V ? 968 : 1340} a={eOut(prog(t, Math.min(3, L * 0.38), 0.6)) * (1 - cl(out / 0.35))} />
    </>
  );
}

function FinMacro({ params, playToken }: EffectProps<FinMacroParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const pct = (v: unknown, d: number) => { const n = Number(v); return cl((Number.isFinite(n) ? n : d) / 100); };
  const ctx: Ctx = { kit, img: String(params.img || ""), start: Number(params.__start) || 0, title: String(params.title || ""), note: String(params.note || ""), fx: pct(params.focusX, 50), fy: pct(params.focusY, 40), out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(kit.tail())}>
        {layout === "slant" && <Slant {...ctx} />}
        {layout === "scan" && <Scan {...ctx} />}
        {layout === "pull" && <Pull {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finMacroDef: EffectDef<FinMacroParams> = {
  id: "fin-macro",
  hideControls: ["panelShape",  "colorHi"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinMacro",
  description: "截图微距 · 贴屏斜拍、扫描、拉远三种版式,截图放大倾斜、前后虚化;没放图时是一块空玻璃,不画假界面;人缩成小头像",
  tags: ["推近定格", "玻璃虚化"],
  fn: "shot",
  selfPosition: true,
  selfExit: true,
  vTier: "still",

  pipAt: finPipAt("right"),
  defaults: { img: "", title: "", note: "", focusX: 50, focusY: 40, camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { title: "这一行才是重点", note: "来自公开资料" },
  controls: [
    mediaControl("img", "截图或视频"),
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    { key: "focusX", label: "重点在图上的水平位置", type: "range", min: 0, max: 100, step: 1, unit: "%", presetRole: "style" },
    { key: "focusY", label: "重点在图上的垂直位置", type: "range", min: 0, max: 100, step: 1, unit: "%", presetRole: "style" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "贴屏斜拍", value: "slant" }, { label: "扫描", value: "scan" }, { label: "拉远", value: "pull" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinMacro,
};

import type { EffectDef, EffectProps } from "../../types";
import { MediaImg } from "../MediaImg";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_SHADOW, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eCam, eOut, f2, finFit, finPipAt, finStyleControls, mediaControl, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinWallParams {
  img1: string; img2: string; img3: string; img4: string; img5: string; img6: string;
  title: string;
  note: string;
  count: string;
  focus: string;
  camSrc?: string;
  __start?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; list: string[]; focus: number; start: number; title: string; note: string; count: string; out: number }

const LAYOUTS = ["slide", "ring", "salon"] as const;

/** 这一格放什么:图够多就循环铺满;只有一两张时别的格留空框,不把同一张铺一墙 */
const cellImg = (list: string[], cell: number, fCell: number, focus: number) => {
  if (!list.length) return "";
  if (cell === fCell) return list[focus];
  if (list.length >= 3) return list[(focus + (cell - fCell) + list.length * 40) % list.length];
  const d = cell - fCell;
  return list.length === 2 && d === 1 ? list[(focus + 1) % 2] : "";
};

/** 一幅:有图放图;没图是空画框,只有细线和一点光,不画假图 */
function Frame({ kit, src, start, w, h, focus, lit = 1, x, y, extra }: { kit: FinKit; src: string; start: number; w: number; h: number; focus: number; lit?: number; x: number; y: number; extra?: string }) {
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, transform: extra, boxSizing: "border-box", overflow: "hidden", outline: `${focus > 0.5 ? 3 : 1}px solid ${focus > 0.5 ? kit.line : "rgba(245,240,228,.42)"}`, outlineOffset: focus > 0.5 ? 6 : 0, boxShadow: `0 26px 60px rgba(0,0,0,.6)${focus > 0.5 ? `,0 0 60px ${kit.line}44` : ""}`, background: `linear-gradient(150deg,${kit.a}4d,rgba(14,15,20,.8) 70%)`, filter: lit < 0.98 ? `brightness(${f2(lit)})` : undefined }}>
      {src && <><div className="fin-fitback"><MediaImg className="fin-cover" src={src} tStart={start} /></div><MediaImg className="fin-fit" src={src} tStart={start} /></>}
      {!src && <div style={{ position: "absolute", left: "10%", right: "10%", top: "12%", bottom: "12%", border: "1px solid rgba(245,240,228,.1)", background: `radial-gradient(ellipse at 50% 0,${kit.hi}1f,transparent 66%)` }} />}
    </div>
  );
}

function Head({ kit, title, note, count, a, x, y, w }: { kit: FinKit; title: string; note: string; count: string; a: number; x: number; y: number; w: number }) {
  if (!title && !note && !count) return null;
  const num = count.match(/^[\d.,]+/)?.[0] ?? "", unit = count.slice(num.length);
  const cw = count ? (kit.V ? 280 : 300) : 0;
  const tp = title ? finFit(title, kit.title(kit.V ? 72 : 78), w - cw, 0.1) : 0;
  const np = note ? finFit(note, kit.item(kit.V ? 40 : 40), w - cw, 0.06) : 0;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, display: "flex", alignItems: "flex-end", whiteSpace: "nowrap", opacity: f2(a), transform: `translateY(${f2((1 - a) * 20)}px)`, textShadow: FIN_SHADOW }}>
      {count && <div style={{ flex: `0 0 ${cw}px` }}><span style={{ font: `${kit.numWeight} ${f2(finFit(num, kit.title(kit.V ? 110 : 110), cw - 60, 0))}px/1 ${kit.num}`, color: kit.line }}>{num}</span><span style={{ font: `500 ${kit.item(32)}px ${kit.sans}`, color: kit.ink, marginLeft: 8 }}>{unit}</span></div>}
      <div>
        {title && <div style={{ font: `${Math.max(kit.zhWeight, 600)} ${f2(tp)}px/1.28 ${kit.sans}`, letterSpacing: ".1em", color: kit.ink }}>{title}</div>}
        {note && <div style={{ font: `400 ${f2(np)}px/1.5 ${kit.sans}`, letterSpacing: ".06em", color: "rgba(245,240,228,.8)" }}>{note}</div>}
      </div>
    </div>
  );
}

const Veil = ({ kit }: { kit: FinKit }) => <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: kit.V ? 700 : 400, background: "linear-gradient(0deg,rgba(5,6,9,.98) 52%,transparent)" }} />;

/** 版式一 · 斜墙:长长一面墙斜着朝里退,镜头沿墙滑,停在一幅,这幅朝你探出来。退场墙继续滑走,灯一路灭掉 */
function Slide({ kit, list, focus, start, title, note, count, out }: Ctx) {
  const { t, V, W, H, D } = kit;
  const rows = V ? 3 : 2;
  const cw = V ? 520 : 600, ch = V ? 340 : 390, gap = V ? 30 : 36;
  const cols = 9;
  const L = Number.isFinite(D) ? D : 8;
  const slide = eCam(prog(t, 0.1, Math.min(3.2, L * 0.42)));
  const push = eCam(prog(t, Math.min(2.6, L * 0.34), Math.min(1.6, L * 0.2)));
  const leave = Math.pow(cl(out / 0.95), 2);
  const fc = 5, fr = Math.floor(rows / 2);
  const fCell = fr * cols + fc;
  const fx = fc * (cw + gap) + cw / 2, fy = fr * (ch + gap) + ch / 2;
  const cx = V ? W / 2 : 720, cy = V ? 980 : 440;
  const camX = mix(fx - (V ? 1300 : 1900), fx, slide) + leave * 3400;
  const rot = mix(V ? 34 : 38, V ? 26 : 30, push);
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, overflow: "hidden", perspective: 1500, perspectiveOrigin: `${cx}px ${cy}px` }}>
        <div className="fin-plane" style={{ left: cx, top: cy, transform: `rotateY(${f2(rot)}deg) translate3d(${f2(-camX)}px,${f2(-fy)}px,${f2(mix(-200, 0, push))}px)` }}>
          {Array.from({ length: rows * cols }, (_, cell) => {
            const c = cell % cols, r = Math.floor(cell / cols);
            const isF = cell === fCell;
            const lit = isF ? 1 : mix(1, 0.34, push);
            const off = 1 - cl((leave * 9 - c * 0.25) / 2);
            const lift = isF ? push : 0;
            return <Frame key={cell} kit={kit} src={cellImg(list, cell, fCell, focus)} start={start} w={cw} h={ch} focus={lift} lit={lit * off} x={c * (cw + gap)} y={r * (ch + gap)} extra={`translateZ(${f2(lift * 340)}px) rotateY(${f2(-lift * rot)}deg) scale(${f2(1 + lift * 0.28)})`} />;
          })}
        </div>
      </div>
      <Veil kit={kit} />
      <Head kit={kit} title={title} note={note} count={count} a={eOut(prog(t, 0.5, 0.6)) * (1 - cl(out / 0.4))} x={V ? 56 : 90} y={V ? 1390 : 870} w={V ? 968 : 1340} />
    </>
  );
}

/** 版式二 · 环幕:人站在圆筒里,照片一圈围着你转,转到那一幅减速停住、往前一步。退场整圈猛地甩起来带虚,散掉 */
function Ring({ kit, list, focus, start, title, note, count, out }: Ctx) {
  const { t, V, W, H, D } = kit;
  const faces = 12, fFace = 0;
  const cw = V ? 620 : 640, ch = V ? 420 : 430;
  const R = (cw + 30) / (2 * Math.tan(Math.PI / faces));
  const L = Number.isFinite(D) ? D : 8;
  const turn = eCam(prog(t, 0, Math.min(3.4, L * 0.44)));
  const step = eCam(prog(t, Math.min(2.8, L * 0.36), Math.min(1.2, L * 0.16)));
  const spin = Math.pow(cl(out / 0.95), 2.2);
  const rot = mix(-150, 0, turn) + spin * 520;
  const cx = V ? W / 2 : 720, cy = V ? 980 : 440;
  const inK = eCam(prog(t, 0, 0.6));
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, overflow: "hidden", perspective: 1100, perspectiveOrigin: `${cx}px ${cy}px`, opacity: f2(inK * (1 - cl((spin - 0.6) / 0.4))), filter: spin > 0.03 ? `blur(${f2(spin * 16)}px)` : undefined }}>
        <div className="fin-plane" style={{ left: cx, top: cy, transform: `translateZ(${f2(R * 0.98)}px) rotateY(${f2(rot)}deg)` }}>
          {Array.from({ length: faces }, (_, i) => {
            const isF = i === fFace;
            const lift = isF ? step : 0;
            const lit = isF ? 1 : mix(0.95, 0.42, step);
            const dy = i % 2 ? 26 : -26;
            return <Frame key={i} kit={kit} src={cellImg(list, i, fFace, focus)} start={start} w={cw} h={ch} focus={lift} lit={lit} x={-cw / 2} y={-ch / 2 + dy * (1 - lift)} extra={`rotateY(${f2((i * 360) / faces)}deg) translateZ(${f2(-R + lift * 70)}px)`} />;
          })}
          <div style={{ position: "absolute", left: -R * 1.2, top: ch / 2 + 54, width: R * 2.4, height: R * 2.4, borderRadius: "50%", background: `radial-gradient(circle,${kit.a}55,transparent 66%)`, transform: `translateZ(${f2(-R * 1.2)}px) rotateX(90deg)`, transformOrigin: "50% 0" }} />
        </div>
      </div>
      <Veil kit={kit} />
      <Head kit={kit} title={title} note={note} count={count} a={eOut(prog(t, 0.6, 0.6)) * (1 - cl(out / 0.4))} x={V ? 56 : 90} y={V ? 1390 : 870} w={V ? 968 : 1340} />
    </>
  );
}

/** 版式三 · 沙龙挂法:一面墙大小错落挂满,每幅头上一盏灯。镜头先看全墙,再推到一幅;退场灯一盏盏灭,画框沉进黑里 */
function Salon({ kit, list, focus, start, title, note, count, out }: Ctx) {
  const { t, V, W, H, D } = kit;
  const u = V ? 1 : 1.18;
  const lay = [
    [-720, -420, 420, 300], [-260, -500, 300, 400], [80, -440, 560, 330], [680, -480, 300, 380],
    [-820, -60, 300, 400], [-470, -80, 380, 260], [-50, -70, 500, 360], [490, -60, 440, 300],
    [-520, 220, 460, 300], [-20, 330, 340, 240], [360, 280, 470, 280], [-880, 380, 300, 220],
  ].map(([x, y, w, h]) => ({ x: x * u, y: y * u, w: w * u, h: h * u }));
  const fCell = 6;
  const F = lay[fCell];
  const L = Number.isFinite(D) ? D : 8;
  const cx = V ? W / 2 : 720, cy = V ? 960 : 430;
  const wide = V ? 0.52 : 0.72;
  const zoomIn = V ? 1.72 : 1.6;
  const push = eCam(prog(t, Math.min(1.5, L * 0.2), Math.min(2, L * 0.27)));
  const k = mix(wide, zoomIn, push);
  const drift = (1 - push) * kit.sway("sal", 40);
  const offX = mix(drift, -(F.x + F.w / 2), push), offY = mix(0, -(F.y + F.h / 2), push);
  const leave = cl(out / 0.95);
  const a = eCam(prog(t, 0, 0.6));
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, overflow: "hidden", opacity: f2(a) }}>
        <div style={{ position: "absolute", left: cx, top: cy, width: 0, height: 0, transform: `scale(${f2(k * (1 - leave * 0.05))}) translate(${f2(offX)}px,${f2(offY)}px)` }}>
          {lay.map((f, i) => {
            const isF = i === fCell;
            const on = cl(prog(t, 0.08 + i * 0.07, 0.3));
            const off = cl((leave - ((isF ? lay.length : i) / (lay.length + 1)) * 0.75) / 0.2);
            const lamp = on * (1 - off) * (isF ? 1 : mix(1, 0.42, push));
            return (
              <div key={i}>
                <div style={{ position: "absolute", left: f.x - f.w * 0.15, top: f.y - f.h * 0.5, width: f.w * 1.3, height: f.h * 1.15, background: `radial-gradient(closest-side,rgba(255,244,214,${f2(0.24 * lamp)}),transparent)` }} />
                <Frame kit={kit} src={cellImg(list, i, fCell, focus)} start={start} w={f.w} h={f.h} focus={isF ? push : 0} lit={0.16 + 0.84 * lamp} x={f.x} y={f.y + off * 30} />
              </div>
            );
          })}
        </div>
      </div>
      <Veil kit={kit} />
      <Head kit={kit} title={title} note={note} count={count} a={eOut(prog(t, 0.6, 0.6)) * (1 - cl(out / 0.4))} x={V ? 56 : 90} y={V ? 1390 : 870} w={V ? 968 : 1340} />
    </>
  );
}

function FinWall({ params, playToken }: EffectProps<FinWallParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const list = [params.img1, params.img2, params.img3, params.img4, params.img5, params.img6].map((s) => String(s ?? "")).filter(Boolean);
  const raw = Math.round(Number(params.focus));
  const focus = String(params.focus ?? "").trim() && raw >= 1 && raw <= list.length ? raw - 1 : Math.floor((list.length - 1) / 2);
  const ctx: Ctx = { kit, list, focus: Math.max(0, focus), start: Number(params.__start) || 0, title: String(params.title || ""), note: String(params.note || ""), count: String(params.count || ""), out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(kit.tail())}>
        {layout === "slide" && <Slide {...ctx} />}
        {layout === "ring" && <Ring {...ctx} />}
        {layout === "salon" && <Salon {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finWallDef: EffectDef<FinWallParams> = {
  id: "fin-wall",
  hideControls: ["panelShape",  "colorB"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinWall",
  description: "3D 照片墙 · 斜墙、环幕、沙龙挂法三种版式,镜头滑过停在一张并拉近;没放图时是空画框,不画假图;人缩成小头像",
  tags: ["3D 浮屏", "推近定格"],
  fn: "gallery",
  selfPosition: true,
  selfExit: true,
  vTier: "still",

  pipAt: finPipAt("right"),
  defaults: { img1: "", img2: "", img3: "", img4: "", img5: "", img6: "", title: "", note: "", count: "", focus: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { title: "这些都是一个人做的", note: "看中间这张", count: "128件" },
  controls: [
    mediaControl("img1", "素材 1"), mediaControl("img2", "素材 2(可空)"), mediaControl("img3", "素材 3(可空)"),
    mediaControl("img4", "素材 4(可空)"), mediaControl("img5", "素材 5(可空)"), mediaControl("img6", "素材 6(可空)"),
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    { key: "count", label: "数量,如 128件(可空)", type: "text" },
    { key: "focus", label: "最后停在第几张(可空,从 1 数)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "斜墙", value: "slide" }, { label: "环幕", value: "ring" }, { label: "沙龙挂法", value: "salon" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinWall,
};

import type { EffectDef, EffectProps } from "../../types";
import { MediaImg } from "../MediaImg";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_SHADOW, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eBack, eCam, eOut, f2, finFit, finFitLines, finPipAt, finStyleControls, mediaControl, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinCineParams {
  img: string;
  line1: string;
  line2: string;
  note: string;
  camSrc?: string;
  __start?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; img: string; start: number; line1: string; line2: string; note: string; out: number }

const LAYOUTS = ["scope", "gate", "credit"] as const;

/** 画面。没填视频时只有一束放映的光在暗处慢慢走,不画假镜头 */
function Picture({ kit, img, start, push = 1 }: { kit: FinKit; img: string; start: number; push?: number }) {
  if (img) return <div style={{ position: "absolute", inset: 0, transform: `scale(${f2(push)})` }}><div className="fin-fitback"><MediaImg className="fin-cover" src={img} tStart={start} /></div><MediaImg className="fin-fit" src={img} tStart={start} /></div>;
  const x = 50 + kit.sway("beam", 16, 0.32);
  return <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse 60% 120% at ${f2(x)}% -10%,${kit.hi}3a,transparent 70%),linear-gradient(180deg,${kit.a}55,#0a0b10 78%)` }} />;
}

function Titles({ kit, line1, line2, a, w, big, small, align = "left", spacing = 0.1 }: { kit: FinKit; line1: string; line2: string; a: number; w: number; big: number; small: number; align?: "left" | "center"; spacing?: number }) {
  const f = line1 ? finFitLines(line1, big, w, spacing, kit.V ? 2 : 1) : null;
  const s = line2 ? finFit(line2, small, w, 0.08) : 0;
  return (
    <div style={{ width: w, textAlign: align, whiteSpace: "nowrap", opacity: f2(a), textShadow: FIN_SHADOW }}>
      {f && f.lines.map((l, i) => <div key={i} style={{ font: `${Math.max(kit.zhWeight, 600)} ${f.px}px/1.22 ${kit.sans}`, letterSpacing: `${spacing}em`, color: kit.ink }}>{l}</div>)}
      {line2 && <div style={{ font: `400 ${f2(s)}px/1.5 ${kit.sans}`, letterSpacing: ".08em", color: kit.line }}>{line2}</div>}
    </div>
  );
}

const Note = ({ kit, note, a, x, y, w, align = "left" }: { kit: FinKit; note: string; a: number; x: number; y: number; w: number; align?: "left" | "right" | "center" }) => note ? (
  <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align, whiteSpace: "nowrap", opacity: f2(a), font: `400 ${f2(finFit(note, kit.item(kit.V ? 38 : 32), w, 0.14))}px ${kit.sans}`, letterSpacing: ".14em", color: "rgba(245,240,228,.72)" }}>{note}</div>
) : null;

/** 版式一 · 宽银幕:整屏的画面,上下黑边压进来收成宽银幕,字压在下面的黑边里。退场两条黑边继续合拢,只剩一根金线再收掉 */
function Scope({ kit, img, start, line1, line2, note, out }: Ctx) {
  const { t, V, W, H } = kit;
  const bar = V ? 590 : 152;
  const lower = V ? 640 : 152;
  const close = eCam(prog(t, 0.15, 1));
  const shut = eCam(cl(out / 0.7)), line = 1 - cl((out - 0.7) / 0.3);
  const topH = mix(0, bar, close) + shut * (H / 2 - bar);
  const botH = mix(0, lower, close) + shut * (H / 2 - lower);
  const textA = eOut(prog(t, 0.85, 0.6)) * (1 - cl(out / 0.35));
  const push = mix(1.08, 1, eCam(prog(t, 0, 5)));
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: topH, width: W, height: Math.max(0, H - topH - botH), overflow: "hidden", opacity: f2(cl(t / 0.3)) }}><Picture kit={kit} img={img} start={start} push={push} /></div>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: topH, background: "#050609", borderBottom: close > 0.05 ? `1px solid ${kit.line}` : undefined }} />
      <div style={{ position: "absolute", left: 0, bottom: 0, width: W, height: botH, background: "#050609", borderTop: close > 0.05 ? `2px solid ${kit.line}` : undefined }} />
      {shut > 0.98 && line > 0 && <div style={{ position: "absolute", left: (W / 2) * (1 - line), top: H / 2 - 2, width: W * line, height: 4, background: kit.line, boxShadow: `0 0 30px ${kit.line}` }} />}
      <div style={{ position: "absolute", left: V ? 60 : 90, top: V ? H - lower + 54 : H - lower + 22 }}>
        <Titles kit={kit} line1={line1} line2={line2} a={textA} w={V ? 960 : 1340} big={kit.title(V ? 88 : 62)} small={kit.item(V ? 46 : 32)} />
      </div>
      <Note kit={kit} note={note} a={textA} x={V ? 60 : 90} y={V ? 500 : 56} w={V ? 640 : 1340} />
    </>
  );
}

/** 版式二 · 片门:胶片从上往下拉,齿孔跟着走,一格格停进片门,停稳时轻轻顿一下。退场卡格,胶片猛地往上抽走,只留一道白光 */
function Gate({ kit, img, start, line1, line2, note, out }: Ctx) {
  const { t, V, W, H, D } = kit;
  const w = V ? 1000 : 1320, h = V ? 560 : 660;
  const x0 = V ? 40 : 100, y0 = V ? 610 : 60;
  const strip = V ? 56 : 60;
  const fh = h + 16;
  const L = Number.isFinite(D) ? D : 8;
  const pull = 1 - eBack(prog(t, 0.1, Math.min(1.2, L * 0.16)));
  const jitter = t > 1.4 ? Math.sin(t * 19) * 0.8 : 0;
  const rush = Math.pow(cl(out / 0.9), 2.2);
  const shift = pull * fh * 2.4 + jitter - rush * fh * 3.2;
  const holeOff = ((shift % 54) + 54) % 54;
  const a = cl(t / 0.3);
  const glow = cl((rush - 0.4) / 0.4);
  const textA = eOut(prog(t, 1.1, 0.6)) * (1 - cl(out / 0.35));
  const holes = (side: "top" | "bottom") => (
    <div style={{ position: "absolute", [side]: 0, left: 0, width: w, height: strip, overflow: "hidden", background: "#07080b" } as React.CSSProperties}>
      {Array.from({ length: Math.ceil(w / 54) + 2 }, (_, i) => <div key={i} style={{ position: "absolute", left: i * 54 - holeOff + 10, top: strip * 0.27, width: 30, height: strip * 0.46, borderRadius: 5, background: "rgba(245,240,228,.72)" }} />)}
    </div>
  );
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, perspective: 2300, perspectiveOrigin: `${x0 + w / 2}px ${y0 + h / 2}px` }}>
        <div style={{ position: "absolute", left: x0, top: y0, width: w, height: h + strip * 2, transform: `rotateY(${f2(V ? -2 : -5)}deg) rotateX(${f2(V ? 2 : 3)}deg)`, opacity: f2(a), boxShadow: "0 44px 100px rgba(0,0,0,.7)" }}>
          <div style={{ position: "absolute", left: 0, top: strip, width: w, height: h, overflow: "hidden", background: "#050609" }}>
            {[-1, 0, 1, 2].map((n) => <div key={n} style={{ position: "absolute", left: 0, top: n * fh + shift - fh * 0, width: w, height: h, overflow: "hidden", filter: Math.abs(pull) + rush > 0.02 ? `blur(${f2((Math.abs(pull) + rush) * 7)}px)` : undefined }}><Picture kit={kit} img={img} start={start} /></div>)}
            <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: f2(glow) }} />
          </div>
          {holes("top")}
          {holes("bottom")}
        </div>
      </div>
      <div style={{ position: "absolute", left: V ? 60 : x0, top: y0 + h + strip * 2 + (V ? 44 : 18) }}>
        <Titles kit={kit} line1={line1} line2={line2} a={textA} w={V ? 960 : 1320} big={kit.title(V ? 84 : 62)} small={kit.item(V ? 44 : 30)} />
      </div>
      <Note kit={kit} note={note} a={textA} x={V ? 60 : x0} y={V ? 520 : 12} w={V ? 640 : 1320} />
    </>
  );
}

/** 版式三 · 片名:画面占上面一大块,下面整块黑底压一行特别大的片名,字距慢慢收紧。退场画面往上抽、字往下沉,中间金线再合上 */
function Credit({ kit, img, start, line1, line2, note, out }: Ctx) {
  const { t, V, W, H, D } = kit;
  const top = V ? 490 : 0;
  const picH = V ? 620 : 690;
  const seam = top + picH;
  const L = Number.isFinite(D) ? D : 8;
  const open = eCam(prog(t, 0.05, 0.9));
  const leave = eCam(cl(out / 0.9));
  const tighten = eCam(prog(t, 0.4, Math.min(3.5, L * 0.45)));
  const spacing = mix(0.34, 0.1, tighten);
  const curH = mix(H, picH, open);
  const textA = eOut(prog(t, 0.6, 0.6));
  const textW = V ? 960 : 1340;
  const f = line1 ? finFitLines(line1, kit.title(V ? 118 : 128), textW, 0.34, V ? 2 : 1) : null;
  const s = line2 ? finFit(line2, kit.item(V ? 46 : 40), textW, 0.08) : 0;
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: mix(0, top, open) - leave * (seam + 60), width: W, height: curH, overflow: "hidden", opacity: f2(cl(t / 0.3)) }}><Picture kit={kit} img={img} start={start} push={mix(1.06, 1, eCam(prog(t, 0, 5)))} /></div>
      <div style={{ position: "absolute", left: W / 2 - (W / 2) * open * (1 - leave), top: seam, width: W * open * (1 - leave), height: 3, background: kit.line, boxShadow: `0 0 14px ${kit.line}` }} />
      <div style={{ position: "absolute", left: V ? 60 : 90, top: seam + (V ? 46 : 36), whiteSpace: "nowrap", opacity: f2(textA * (1 - cl(leave * 1.4))), transform: `translateY(${f2(leave * 260)}px)`, textShadow: FIN_SHADOW }}>
        {f && f.lines.map((l, i) => <div key={i} style={{ font: `${Math.max(kit.zhWeight, 700)} ${f.px}px/1.2 ${kit.sans}`, letterSpacing: `${f2(spacing)}em`, color: kit.ink }}>{l}</div>)}
        {line2 && <div style={{ font: `400 ${f2(s)}px/1.5 ${kit.sans}`, letterSpacing: ".08em", color: kit.line, marginTop: 6 }}>{line2}</div>}
      </div>
      <Note kit={kit} note={note} a={textA * (1 - cl(out / 0.4))} x={V ? 60 : 90} y={V ? 400 : 1020} w={V ? 640 : 1340} />
    </>
  );
}

function FinCine({ params, playToken }: EffectProps<FinCineParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, img: String(params.img || ""), start: Number(params.__start) || 0, line1: String(params.line1 || ""), line2: String(params.line2 || ""), note: String(params.note || ""), out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(kit.tail())}>
        {layout === "scope" && <Scope {...ctx} />}
        {layout === "gate" && <Gate {...ctx} />}
        {layout === "credit" && <Credit {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finCineDef: EffectDef<FinCineParams> = {
  id: "fin-cine",
  hideControls: ["panelShape",  "colorB"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinCine",
  description: "电影感放视频 · 宽银幕、片门、片名三种版式,上下黑边合拢,字压在下面;没放视频时只有一束放映光;人缩成小头像",
  tags: ["取景重构", "推近定格"],
  fn: "video",
  selfPosition: true,
  selfExit: true,
  vTier: "still",

  pipAt: finPipAt("right"),
  defaults: { img: "", line1: "", line2: "", note: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { line1: "那天发生了什么", line2: "一段没剪过的画面", note: "素材来自公开资料" },
  controls: [
    mediaControl("img", "视频或图"),
    { key: "line1", label: "第一行(可空)", type: "text" },
    { key: "line2", label: "第二行(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "宽银幕", value: "scope" }, { label: "片门", value: "gate" }, { label: "片名", value: "credit" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinCine,
};

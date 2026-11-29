import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eBack, eCam, eOut, f2, finFit, finFitBox, finFitLines, finPipAt, finStyleControls, mediaControl, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";
import { MediaImg } from "../MediaImg";

export interface FinNextParams {
  title: string;
  name: string;
  note: string;
  img: string;
  camSrc?: string;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; title: string; name: string; note: string; img: string; out: number }

const LAYOUTS = ["tunnel", "dial", "reel"] as const;

const headline = (kit: FinKit, px: number): CSSProperties => ({ font: `${Math.max(kit.zhWeight, 600)} ${px}px/1.2 ${kit.sans}`, letterSpacing: ".05em", color: kit.ink, whiteSpace: "nowrap" });
const nameStyle = (kit: FinKit, px: number): CSSProperties => ({ font: `500 ${px}px/1.3 ${kit.sans}`, letterSpacing: ".22em", color: kit.line, whiteSpace: "nowrap" });

/** 频道标记:有头像放头像;没有就画一个放映三角,不写字,所以什么内容都对得上 */
function Mark({ kit, img, size, ring = true }: { kit: FinKit; img: string; size: number; ring?: boolean }) {
  return (
    <div style={{ position: "relative", width: size, height: size, borderRadius: "50%", overflow: "hidden", boxSizing: "border-box", border: ring ? `2px solid ${kit.line}` : "none", background: `linear-gradient(140deg,${kit.a},${kit.b})` }}>
      {img
        ? <MediaImg className="fin-cover" src={img} tStart={0} />
        : <svg viewBox="0 0 100 100" style={{ position: "absolute", inset: 0 }}><path d="M40 30 L72 50 L40 70 Z" fill={kit.ink} /></svg>}
    </div>
  );
}

const Note = ({ kit, note, w, a }: { kit: FinKit; note: string; w: number; a: number }) => {
  if (!note) return null;
  const n = finFitLines(note, kit.item(kit.V ? 40 : 36), w, 0.06, 2);
  return <div style={{ opacity: f2(a), marginTop: 22 }}>{n.lines.map((l, i) => <div key={i} style={{ font: `400 ${n.px}px/1.55 ${kit.sans}`, letterSpacing: ".06em", color: "rgba(245,240,228,.66)", whiteSpace: "nowrap" }}>{l}</div>)}</div>;
};

/** 版式一 · 纵深:一层层细框往里退,频道牌从最深处沿框推到面前,标题从牌后滑出;退场牌继续穿过镜头 */
function Tunnel({ kit, title, name, note, img, out }: Ctx) {
  const { t, V, W } = kit;
  const cx = V ? 330 : 400, cy = V ? 800 : 500;
  const push = eCam(prog(t, 0.2, 1.3));
  const plate = V ? 340 : 400;
  const k = mix(0.04, 1, push) + 0.02 * cl(t / 10) + out * 3.2;
  const frames = 9;
  const drift = (t * 0.09) % 1;
  const tx = V ? 60 : cx + plate * 0.5 + 70;
  const tw = V ? W - 120 : 1810 - tx;
  const box = finFitBox(title, kit.title(V ? 130 : 130), tw, V ? 400 : 400, 0.05, 1.2);
  const slide = eCam(prog(t, 1.25, 0.85));
  const gone = cl(out / 0.45);
  const textH = box.lines.length * box.px * 1.2;
  return (
    <>
      {Array.from({ length: frames }, (_, i) => {
        const d = ((i + drift) % frames) / frames; // 0 近 1 远
        const s = 2.6 * Math.pow(1 - d, 2.2) + 0.05;
        const a = cl(t / 0.5) * (1 - out) * (1 - d * 0.7) * cl(d * 8);
        const fw = (V ? 560 : 900) * s, fh = (V ? 760 : 560) * s;
        return <div key={i} style={{ position: "absolute", left: cx - fw / 2, top: cy - fh / 2, width: fw, height: fh, boxSizing: "border-box", border: `${i % 3 === 0 ? 2 : 1}px solid ${kit.line}`, opacity: f2(a) }} />;
      })}
      <div style={{ position: "absolute", left: cx - plate / 2, top: cy - plate / 2, width: plate, height: plate, zIndex: 3, transform: `scale(${k.toFixed(3)})`, opacity: f2(cl(t / 0.3) * (1 - cl((out - 0.5) / 0.4))), filter: `drop-shadow(0 30px 60px rgba(0,0,0,.7)) blur(${f2(out * 14 + (1 - push) * 3)}px)` }}>
        <div style={{ position: "absolute", inset: -22, borderRadius: "50%", border: `1px solid ${kit.line}88` }} />
        <div style={{ position: "absolute", inset: 0 }}><Mark kit={kit} img={img} size={plate} /></div>
      </div>
      <div style={{ position: "absolute", left: tx, top: V ? cy + plate / 2 + 70 : cy - (textH + 90) / 2, width: tw + 20, overflow: "hidden", padding: "6px 0", zIndex: 2 }}>
        <div style={{ transform: V ? `translateY(${f2((1 - slide) * -60)}px)` : `translateX(${f2((1 - slide) * -(tw * 0.5))}px)`, opacity: f2(slide * (1 - gone)) }}>
          {name && <div style={{ ...nameStyle(kit, finFit(name, kit.item(V ? 44 : 40), tw, 0.22)), marginBottom: 16 }}>{name}</div>}
          {box.lines.map((l, i) => <div key={i} style={headline(kit, box.px)}>{l}</div>)}
          <Note kit={kit} note={note} w={tw} a={eOut(prog(t, 1.8, 0.6))} />
        </div>
      </div>
    </>
  );
}

/** 版式二 · 放映盘:一个巨大的圆贴着画面边缘转,像胶片开场的倒计时盘,扫过一圈落定,标题在弧外 */
function Dial({ kit, title, name, note, img, out }: Ctx) {
  const { t, V, W, H } = kit;
  const R = V ? 620 : 640;
  const cx = V ? W / 2 : 60, cy = V ? H - 60 : H / 2;
  const sweep = eCam(prog(t, 0.2, 1.6));
  const ang = sweep * 360 + (t - 1.8 > 0 ? (t - 1.8) * 3 : 0);
  const ticks = 72;
  const tw = V ? W - 120 : 1810 - (cx + R + 60);
  const tx = V ? 60 : cx + R + 60;
  const box = finFitBox(title, kit.title(V ? 128 : 130), tw, V ? 360 : 460, 0.05, 1.2);
  const ty = V ? 590 : H / 2 - (box.lines.length * box.px * 1.2 + (name ? 60 : 0)) / 2 - 60;
  const a = eOut(prog(t, 1.2, 0.7)) * (1 - cl(out / 0.5));
  const shrink = 1 - 0.22 * eCam(cl(out / 0.9));
  const rot = (1 - eCam(prog(t, 0, 1.8))) * -40 + t * 1.2 - 70 * eCam(cl(out / 0.9));
  const markS = V ? 230 : 280;
  const mx = V ? cx : cx + R * 0.56, my = V ? cy - R * 0.56 : cy;
  return (
    <>
      <div style={{ position: "absolute", left: cx - R, top: cy - R, width: R * 2, height: R * 2, borderRadius: "50%", opacity: f2(cl(t / 0.4) * (1 - cl((out - 0.6) / 0.4))), transform: `scale(${shrink.toFixed(3)})`, transformOrigin: "50% 50%", background: `conic-gradient(from ${f2(ang - 90)}deg,transparent,${kit.b}26 45%,${kit.a}f0 99.7%,${kit.ink}cc 100%)`, boxShadow: `inset 0 0 0 2px ${kit.line}` }}>
        <div style={{ position: "absolute", inset: 0, transform: `rotate(${f2(rot)}deg)` }}>
          <svg width={R * 2} height={R * 2} style={{ position: "absolute", inset: 0 }}>
            {Array.from({ length: ticks }, (_, i) => { const th = (i / ticks) * Math.PI * 2; const r1 = R - 6, r2 = R - (i % 6 === 0 ? 44 : 20); return <line key={i} x1={R + Math.cos(th) * r1} y1={R + Math.sin(th) * r1} x2={R + Math.cos(th) * r2} y2={R + Math.sin(th) * r2} stroke={kit.line} strokeWidth={i % 6 === 0 ? 2 : 1} opacity={i % 6 === 0 ? 0.9 : 0.45} />; })}
            <circle cx={R} cy={R} r={R * 0.74} fill="none" stroke={kit.line} strokeOpacity=".3" />
            <circle cx={R} cy={R} r={R * 0.34} fill="none" stroke={kit.line} strokeOpacity=".3" />
          </svg>
        </div>
      </div>
      <div style={{ position: "absolute", left: mx - markS / 2, top: my - markS / 2, opacity: f2(eOut(prog(t, 0.95, 0.5)) * (1 - cl(out / 0.5))), transform: `scale(${f2(eBack(prog(t, 0.95, 0.6)))})` }}><Mark kit={kit} img={img} size={markS} /></div>
      <div style={{ position: "absolute", left: tx, top: ty, width: tw, opacity: f2(a), transform: `translateX(${f2((1 - a) * -30)}px)` }}>
        {name && <div style={{ ...nameStyle(kit, finFit(name, kit.item(V ? 44 : 40), tw, 0.22)), marginBottom: 18 }}>{name}</div>}
        {box.lines.map((l, i) => <div key={i} style={headline(kit, box.px)}>{l}</div>)}
        <Note kit={kit} note={note} w={tw} a={1} />
      </div>
    </>
  );
}

/** 版式三 · 片单:几张竖牌在空间里排开,整排往左走一格,下一张推到中间;旁边的牌只有灰条,不写假内容 */
function Reel({ kit, title, name, note, img, out }: Ctx) {
  const { t, V, W } = kit;
  const cw = V ? 760 : 680, ch = V ? 860 : 880;
  const cx = V ? W / 2 : 700, cy = V ? 1060 : 510;
  const step = eCam(prog(t, 0.45, 1.05));
  const push = eCam(cl(out / 0.9));
  const inner = cw - 120;
  const nt = note ? finFitLines(note, kit.item(V ? 40 : 36), inner, 0.06, 2) : null;
  const reserve = 130 + (name ? 70 : 0) + (nt ? nt.lines.length * nt.px * 1.55 + 40 : 0);
  const box = finFitBox(title, kit.title(V ? 118 : 112), inner, ch - reserve - 80, 0.05, 1.2);
  return (
    <div style={{ position: "absolute", inset: 0, perspective: 1500, perspectiveOrigin: `${cx}px ${cy}px` }}>
      {[-2, -1, 1, 2, 0].map((slot) => {
        const pos = slot + 1 - step; // 每张牌往左走一格;slot 0 是下一期
        const on = slot === 0;
        const ab = Math.abs(pos);
        const x = cx + pos * (cw * 0.92) - cw / 2;
        const z = -ab * 300 + (on ? -push * 500 : 0);
        const ry = cl(ab) * (pos < 0 ? 42 : -42);
        const focus = 1 - cl(ab);
        const a = cl(t / 0.35) * (1 - cl(out / 0.8));
        return (
          <div key={slot} style={{ position: "absolute", left: x, top: cy - ch / 2, width: cw, height: ch, boxSizing: "border-box", overflow: "hidden", transform: `translateZ(${f2(z)}px) rotateY(${f2(ry)}deg)`, opacity: f2(a * (0.55 + 0.45 * focus)), zIndex: on ? 5 : 1, border: `1.5px solid ${on && focus > 0.5 ? kit.line : "rgba(245,240,228,.25)"}`, background: on ? `linear-gradient(165deg,${kit.a},${kit.b} 58%,#0c0d13)` : `linear-gradient(165deg,${kit.b}cc,#0c0d13 72%)`, boxShadow: on ? `0 40px 90px rgba(0,0,0,.7)` : "none" }}>
            {on && img && <div style={{ position: "absolute", inset: 0, opacity: 0.32 }}><MediaImg className="fin-cover" src={img} tStart={0} /></div>}
            {on ? (
              <div style={{ position: "absolute", left: 60, right: 60, bottom: 62, opacity: f2(eOut(prog(t, 0.95, 0.6))) }}>
                {name && <div style={{ ...nameStyle(kit, finFit(name, kit.item(V ? 40 : 36), inner, 0.22)), marginBottom: 20 }}>{name}</div>}
                {box.lines.map((l, i) => <div key={i} style={headline(kit, box.px)}>{l}</div>)}
                <Note kit={kit} note={note} w={inner} a={eOut(prog(t, 1.3, 0.6))} />
              </div>
            ) : (
              [0, 1, 2].map((i) => <div key={i} style={{ position: "absolute", left: 60, bottom: 180 - i * 52, width: (cw - 120) * (1 - i * 0.24), height: i === 0 ? 34 : 18, background: "rgba(245,240,228,.16)" }} />)
            )}
            <div style={{ position: "absolute", left: 60, top: 60 }}><Mark kit={kit} img={on ? img : ""} size={on ? 112 : 84} ring={on} /></div>
          </div>
        );
      })}
    </div>
  );
}

function FinNext({ params, playToken }: EffectProps<FinNextParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, title: String(params.title || ""), name: String(params.name || ""), note: String(params.note || ""), img: String(params.img || ""), out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(1)}>
        {layout === "tunnel" && <Tunnel {...ctx} />}
        {layout === "dial" && <Dial {...ctx} />}
        {layout === "reel" && <Reel {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finNextDef: EffectDef<FinNextParams> = {
  id: "fin-next",
  hideControls: ["panelShape",  "colorHi"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinNext",
  description: "下一期预告 · 纵深推近、放映盘、片单三种版式,频道牌从深处推来,标题滑出;人缩成小头像",
  tags: ["推近定格", "环绕循环"],
  fn: "cta",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  pipAt: finPipAt("right"),
  defaults: { title: "下一期,聊聊怎么看财报", name: "", note: "", img: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { name: "财经小站", note: "关注一下,更新不迷路" },
  controls: [
    { key: "title", label: "号召语或下一期标题", type: "text" },
    { key: "name", label: "频道名(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    mediaControl("img", "频道头像(可空)"),
    CAM_CONTROL,
    ...finStyleControls([{ label: "纵深推近", value: "tunnel" }, { label: "放映盘", value: "dial" }, { label: "片单", value: "reel" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinNext,
};

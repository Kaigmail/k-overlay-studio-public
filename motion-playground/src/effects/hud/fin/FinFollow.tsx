import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { MediaImg } from "../MediaImg";
import {
  FIN_LOW_H, FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinDim, FinOverlay, cl, eBack, eCam, eOut, f2, finDrag, finFit, finOverlayControls, finTextW, mediaControl, prog, useLinKit, type FinKit,
} from "./kit";

export interface FinFollowParams {
  title: string;
  name: string;
  note: string;
  img: string;
  doneText: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; title: string; name: string; note: string; img: string; done: string; out: number }

function Avatar({ kit, img, name, size, style }: { kit: FinKit; img: string; name: string; size: number; style?: CSSProperties }) {
  return (
    <div style={{ position: "relative", width: size, height: size, borderRadius: size / 2, overflow: "hidden", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: `linear-gradient(150deg,${kit.a},${kit.b})`, font: `${kit.zhWeight} ${Math.round(size * 0.46)}px ${kit.sans}`, color: kit.ink, ...style }}>
      {img ? <MediaImg src={img} tStart={0} className="fin-cover" /> : Array.from(name)[0] ?? "+"}
    </div>
  );
}

/** 版式一 · 收拢:两根金线从两头沿着画面下方跑来,绕成按钮的外框;金色灌满,再被按下一次变「已关注」。人名和头像落在左边 */
function Converge({ kit, title, name, note, img, done, out }: Ctx) {
  const { t, V, W, H } = kit;
  const av = V ? 128 : 110;
  const namePx = finFit(name, kit.title(V ? 56 : 50), V ? 380 : 460, 0.06);
  const notePx = kit.item(V ? 26 : 24);
  const nameW = name ? Math.max(finTextW(name, namePx, 0.06), finTextW(note, notePx)) : 0;
  const btnPx = kit.title(V ? 44 : 42);
  const bw = Math.max(finTextW(title, btnPx, 0.12), finTextW(done, btnPx, 0.12) + btnPx * 1.1) + 76;
  const bh = V ? 100 : 92;
  const leftW = (name || img ? av + 22 : 0) + nameW;
  const gap = leftW ? 46 : 0;
  const total = leftW + gap + bw;
  const x0 = (W - total) / 2;
  const bx = leftW + gap, r = bh / 2, y0 = V ? 1330 : FIN_LOW_H - bh;
  const tail = (W - total) / 2 + 60;
  const top = `M${-tail} ${r}L${bx} ${r}A${r} ${r} 0 0 1 ${bx + r} 0L${bx + bw - r} 0A${r} ${r} 0 0 1 ${bx + bw} ${r}`;
  const bot = `M${total + tail} ${r}L${bx + bw} ${r}A${r} ${r} 0 0 1 ${bx + bw - r} ${bh}L${bx + r} ${bh}A${r} ${r} 0 0 1 ${bx} ${r}`;
  const arc = Math.PI * r / 2 + (bw - 2 * r) + Math.PI * r / 2;
  const lenTop = tail + bx + arc, lenBot = tail + total - bx - bw + arc;
  const run = eCam(prog(t, 0.1, 1.05));
  const seg = (len: number, straight: number) => {
    const b = run;
    const a = eCam(prog(t, 0.25, 1.0)) * (straight / len);
    return { strokeDasharray: `${(b - a).toFixed(4)} 3`, strokeDashoffset: (-a).toFixed(4) };
  };
  const fill = eOut(prog(t, 1.05, 0.4));
  const pressAt = 2.5;
  const press = done && Number.isFinite(kit.D) && kit.D > pressAt + 1.2 ? Math.sin(prog(t, pressAt, 0.3) * Math.PI) : 0;
  const isDone = !!done && press >= 0 && Number.isFinite(kit.D) && kit.D > pressAt + 1.2 && t > pressAt + 0.15;
  const leftAt = 1.05; // 等金线走过这段再落位,不然线会穿过名字
  const leftK = eOut(prog(t, leftAt, 0.7));
  const shut = eCam(cl(out * 1.6));
  return (
    <>
      <FinDim kit={kit}><div className="fin-scrim" style={{ left: 0, width: W, top: y0 - 170, height: H - y0 + 170, background: "linear-gradient(to top,rgba(5,6,9,.62) 40%,rgba(5,6,9,.3) 70%,transparent)", opacity: f2(cl(t / 0.5) * (1 - out)), transform: `translate(${-kit.ox}px,${-kit.oy}px)` }} /></FinDim>
      <div className="fin-drag" {...finDrag} style={{ left: x0, top: y0, width: total, height: bh }}>
        {leftW > 0 && (
          <div style={{ position: "absolute", left: 0, top: (bh - av) / 2, display: "flex", alignItems: "center", gap: 22, whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(cl((t - leftAt) / 0.3) * (1 - shut)), transform: `translateX(${f2((1 - leftK) * -40)}px)` }}>
            <Avatar kit={kit} img={img} name={name} size={av} style={{ boxShadow: `0 0 0 2px ${kit.line}`, transform: `scale(${f2(eBack(prog(t, leftAt, 0.55)))})` }} />
            {name && <div>
              <div style={{ font: `${kit.zhWeight} ${finFit(name, namePx, V ? 400 : 560, 0.06)}px/1.25 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink }}>{name}</div>
              {note && <div style={{ font: `400 ${finFit(note, notePx, V ? 400 : 560)}px/1.4 ${kit.sans}`, color: "rgba(245,240,228,.76)" }}>{note}</div>}
            </div>}
          </div>
        )}
        <svg width={total} height={bh} style={{ position: "absolute", overflow: "visible", opacity: f2(1 - shut) }}>
          <path d={top} pathLength={1} fill="none" style={{ stroke: kit.line, strokeWidth: 2.5, filter: `drop-shadow(0 0 6px ${kit.line})`, ...seg(lenTop, tail + bx) }} />
          <path d={bot} pathLength={1} fill="none" style={{ stroke: kit.line, strokeWidth: 2.5, filter: `drop-shadow(0 0 6px ${kit.line})`, ...seg(lenBot, tail + total - bx - bw) }} />
        </svg>
        <div style={{ position: "absolute", left: bx, top: 0, width: bw, height: bh, borderRadius: r, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, whiteSpace: "nowrap", background: isDone ? "rgba(8,9,13,.6)" : kit.line, color: isDone ? kit.line : "#10110f", font: `${kit.zhWeight} ${btnPx}px ${kit.sans}`, letterSpacing: ".12em", opacity: f2(fill * (1 - shut)), transform: `scale(${f2((0.86 + 0.14 * fill) * (1 - press * 0.07))})` }}>
          {isDone && <svg width={btnPx} height={btnPx} viewBox="0 0 24 24"><path d="M4 13l5 5 11-12" fill="none" style={{ stroke: kit.line, strokeWidth: 3 }} /></svg>}
          {isDone ? done : title}
        </div>
      </div>
    </>
  );
}

/** 版式二 · 翻牌:角落一张实体小牌立起,正面是频道名,停一下翻到背面露出号召;退场继续转走 */
function Flip({ kit, title, name, note, img, out }: Ctx) {
  const { t, V, W, zone: z } = kit;
  const w = V ? 660 : Math.min(z.w, 560), h = V ? 220 : 196;
  const hasFront = !!name;
  const inK = eBack(prog(t, 0.05, 0.75));
  const turn = hasFront ? eCam(prog(t, 2.0, 0.9)) : 1;
  const rot = (1 - inK) * -82 + turn * 180 + out * 90 + kit.sway("flip", 1.4);
  const x = V ? (W - w) / 2 : z.dir > 0 ? z.x : z.x + z.w - w;
  const y = V ? 1230 : FIN_LOW_H - h;
  // 透明度放在两面上:放父层会把 3D 压平,背面隐藏就失效了
  const face: CSSProperties = { ...kit.sheet(1), opacity: f2(cl(t / 0.2) * (1 - out)), position: "absolute", inset: 0, boxSizing: "border-box", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", display: "flex", alignItems: "center", overflow: "hidden", whiteSpace: "nowrap" };
  const titlePx = finFit(title, kit.title(V ? 62 : 52), w - 150, 0.08);
  return (
    <div className="fin-drag lin-3d" {...finDrag} style={{ left: x, top: y, width: w, height: h }}>
      <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `rotateY(${f2(rot)}deg) rotateZ(${f2(V ? 0 : -z.dir * 1.2)}deg)` }}>
        <div style={{ ...face, gap: 26, padding: "0 32px" }}>
          <Avatar kit={kit} img={img} name={name} size={h - 72} />
          <div>
            <div style={{ font: `${kit.zhWeight} ${finFit(name, kit.title(V ? 54 : 44), w - h - 30, 0.06)}px/1.3 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink }}>{name}</div>
            {note && <div style={{ font: `400 ${finFit(note, kit.item(24), w - h - 30)}px/1.5 ${kit.sans}`, color: "rgba(245,240,228,.76)" }}>{note}</div>}
          </div>
        </div>
        <div style={{ ...face, transform: "rotateY(180deg)", justifyContent: "space-between", padding: "0 34px", background: `linear-gradient(120deg,${kit.a},${kit.b})` }}>
          <div>
            <div style={{ font: `${kit.zhWeight} ${titlePx}px/1.3 ${kit.sans}`, letterSpacing: ".08em", color: kit.ink }}>{title}</div>
            {note && !hasFront && <div style={{ font: `400 ${finFit(note, kit.item(24), w - 90)}px/1.5 ${kit.sans}`, color: "rgba(245,240,228,.8)" }}>{note}</div>}
          </div>
          <svg width={64} height={64} viewBox="0 0 64 64" style={{ flexShrink: 0 }}>
            <circle cx={32} cy={32} r={30} fill="none" style={{ stroke: kit.line, strokeWidth: 2 }} />
            <path d="M32 18v28M18 32h28" fill="none" style={{ stroke: kit.ink, strokeWidth: 3.5, strokeLinecap: "round" }} />
          </svg>
        </div>
      </div>
    </div>
  );
}

/** 版式三 · 头像环:圆头像外的细环转一圈画完,加号弹出后转成勾;名字胶囊从头像背后抽出来 */
function Badge({ kit, title, name, note, img, done, out }: Ctx) {
  const { t, V, W, zone: z } = kit;
  const size = V ? 196 : 168;
  const R = size / 2 + 12;
  const draw = eCam(prog(t, 0.2, 1.0)) * (1 - eCam(cl(out * 2 - 1)));
  const pop = eBack(prog(t, 0.95, 0.5));
  const flip = done ? eCam(prog(t, 2.5, 0.45)) : 0;
  const px1 = finFit(name || title, kit.title(V ? 54 : 46), V ? 500 : 340, 0.06);
  const px2 = kit.item(V ? 30 : 26);
  const sub = name ? title : note;
  const capW = Math.max(finTextW(name || title, px1, 0.06), finTextW(sub, px2, 0.04)) + size / 2 + 26 + 44;
  const pull = eOut(prog(t, 0.8, 0.8)) * (1 - eCam(cl(out * 2)));
  const scale = eBack(prog(t, 0.05, 0.6)) * (1 - eCam(cl(out * 2 - 1)));
  const right = !V && z.dir < 0;
  const total = size + capW * 0.92;
  const x = V ? (W - total) / 2 : right ? z.x + z.w - size : z.x;
  const y = V ? 1240 : FIN_LOW_H - size;
  const capH = size * 0.68;
  return (
    <div className="fin-drag" {...finDrag} style={{ left: x, top: y, width: size, height: size }}>
      <div style={{ position: "absolute", top: (size - capH) / 2, height: capH, width: capW * pull, overflow: "hidden", [right ? "right" : "left"]: size / 2 }}>
        <div style={{ ...kit.sheet(1), boxShadow: "none", position: "absolute", top: 0, height: capH, width: capW, borderRadius: capH / 2, [right ? "right" : "left"]: 0, boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "center", whiteSpace: "nowrap", textAlign: z.align, [right ? "paddingRight" : "paddingLeft"]: size / 2 + 26, [right ? "paddingLeft" : "paddingRight"]: 30 }}>
          <div style={{ font: `${kit.zhWeight} ${px1}px/1.3 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink }}>{name || title}</div>
          {sub && <div style={{ font: `400 ${px2}px/1.4 ${kit.sans}`, letterSpacing: ".04em", color: kit.line }}>{sub}</div>}
        </div>
      </div>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${f2(scale)})`, opacity: f2(cl(t / 0.15)) }}>
        <Avatar kit={kit} img={img} name={name || title} size={size} style={{ position: "absolute" }} />
        <svg width={size} height={size} style={{ position: "absolute", overflow: "visible" }}>
          <circle cx={size / 2} cy={size / 2} r={R} pathLength={1} fill="none" transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ stroke: kit.line, strokeWidth: 3, strokeDasharray: `${draw.toFixed(4)} 2`, filter: `drop-shadow(0 0 6px ${kit.line})` }} />
          {pop > 0 && (
            <g transform={`translate(${size / 2} ${size / 2 + R}) scale(${f2(pop)}) rotate(${f2((1 - pop) * -120 + flip * 180)})`}>
              <circle r={25} style={{ fill: flip > 0.5 ? kit.line : kit.hi, stroke: "#0b0c10", strokeWidth: 3 }} />
              {flip > 0.5
                ? <path d="M-11 1l7 8 15-17" fill="none" transform="rotate(180)" style={{ stroke: "#10110f", strokeWidth: 4.5, strokeLinecap: "round" }} />
                : <path d="M0-12v24M-12 0h24" fill="none" style={{ stroke: "#10110f", strokeWidth: 4.5, strokeLinecap: "round" }} />}
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}

const LAYOUTS = ["converge", "flip", "badge"] as const;

/** 关注号召:放在画面下方,不压脸。金线收拢成按钮、实体小牌翻面、头像环加胶囊三种版式 */
function FinFollow({ params, playToken }: EffectProps<FinFollowParams>) {
  const kit = useLinKit(params, playToken);
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, title: String(params.title ?? ""), name: String(params.name ?? ""), note: String(params.note ?? ""), img: String(params.img ?? ""), done: /关注/.test(String(params.title ?? "")) ? String(params.doneText ?? "") : "", out: kit.out(0.6) };
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "converge" && <Converge {...ctx} />}
      {layout === "flip" && <Flip {...ctx} />}
      {layout === "badge" && <Badge {...ctx} />}
    </FinOverlay>
  );
}

export const finFollowDef: EffectDef<FinFollowParams> = {
  id: "fin-follow",
  addedAt: "2026-11-01",
  name: "FinFollow",
  description: "关注号召 · 画面下方不压脸:金线收拢成按钮再按下、实体小牌翻面露号召、头像环加胶囊三种版式",
  tags: ["生长描画", "翻转轮换"],
  fn: "cta",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { title: "点个关注", name: "", note: "", img: "", doneText: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { name: "财经小站", note: "每周一期,讲透一家公司", doneText: "已关注" },
  controls: [
    { key: "title", label: "号召语", type: "text" },
    { key: "name", label: "频道名(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    mediaControl("img", "头像(可空,留空显示首字)"),
    { key: "doneText", label: "按下后的字(可空,留空不变)", type: "text" },
    ...finOverlayControls([{ label: "金线收拢", value: "converge" }, { label: "翻牌", value: "flip" }, { label: "头像环", value: "badge" }]),
  ],
  Component: FinFollow,
};

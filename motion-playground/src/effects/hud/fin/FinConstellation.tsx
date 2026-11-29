import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinMedia, FinOverlay, FinScrim, cl, eBack, eCam, f2, finDrag, finFit, finOverlayControls, finPos, finWhen, finZone, mediaControl, mix, prog, useLinKit, type FinKit,
} from "./kit";

export interface FinConstellationParams {
  img1: string;
  img2: string;
  img3: string;
  img4: string;
  img5: string;
  img6: string;
  title: string;
  note: string;
  count: string;
  times: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; list: string[]; when: number[]; pos: number; start: number; title: string; note: string; count: string; out: number }

const Frame = ({ kit, lit }: { kit: FinKit; lit: number }) => <div style={{ position: "absolute", inset: 0, outline: `${f2(mix(1, 2.5, lit))}px solid ${lit > 0.5 ? kit.line : "rgba(245,240,228,.4)"}`, outlineOffset: -1, boxShadow: lit > 0.5 ? `inset 0 0 0 1px rgba(0,0,0,.3),0 0 20px ${kit.line}55` : "none", background: `rgba(5,6,9,${f2(0.5 * (1 - lit))})` }} />;

/** 标题和数量:大数字配小单位,数量是第一眼 */
function Head({ kit, title, count, note, x, y, w, a, align }: { kit: FinKit; title: string; count: string; note: string; x: number; y: number; w: number; a: number; align: "left" | "right" | "center" }) {
  if (!title && !count && !note) return null;
  const num = count.match(/^[\d.,]+/)?.[0] ?? "", unit = count.slice(num.length);
  const tp = title ? finFit(title, kit.title(kit.V ? 40 : 36), w - (count ? 190 : 0), 0.08) : 0;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align, whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(a) }}>
      {count && <span style={{ marginRight: title ? 18 : 0 }}><span style={{ font: `${kit.numWeight} ${kit.title(kit.V ? 66 : 58)}px ${kit.num}`, color: kit.line }}>{num}</span><span style={{ font: `500 ${kit.item(24)}px ${kit.sans}`, color: kit.ink, marginLeft: 5 }}>{unit}</span></span>}
      {title && <span style={{ font: `${kit.zhWeight} ${tp}px ${kit.sans}`, letterSpacing: ".08em", color: kit.ink }}>{title}</span>}
      {note && <div style={{ font: `400 ${finFit(note, kit.item(24), w, 0)}px/1.5 ${kit.sans}`, color: "rgba(245,240,228,.76)" }}>{note}</div>}
    </div>
  );
}

/** 版式一 · 双翼:素材分站人的两侧,前后错开,细线连成星座;念到的那张往前飞近放大,讲完退回原位 */
function Wings({ kit, list, pos, start, title, note, count, out }: Ctx) {
  const { t, V, W, H } = kit;
  const n = list.length;
  const zl = finZone("left", W, H), zr = finZone("right", W, H);
  // 每张的前后位置由随机码定,同一个数字永远一样
  const slot = (i: number) => {
    const onRight = i % 2 === 1;
    const row = Math.floor(i / 2);
    const rows = Math.ceil(n / 2);
    const d = kit.r(`d${i}`, 0.62, 1);
    if (V) {
      const bw = 190 * d, bh = 128 * d;
      const x = (onRight ? W - 40 - bw : 40) + (row % 2 ? (onRight ? -28 : 28) : 0);
      const y = 1205 + (row * 320) / Math.max(1, rows) + kit.r(`y${i}`, -14, 14);
      return { x, y, w: bw, h: bh, d };
    }
    const bw = 230 * d, bh = 150 * d;
    const z = onRight ? zr : zl;
    const span = z.h - 110;
    const y = z.y + 70 + (row + 0.5) * (span / rows) - bh / 2 + kit.r(`y${i}`, -22, 22);
    const x = onRight ? z.x + z.w - bw - kit.r(`x${i}`, 0, 120) : z.x + kit.r(`x${i}`, 0, 120);
    return { x, y, w: bw, h: bh, d };
  };
  const slots = list.map((_, i) => slot(i));
  const hero = (i: number) => {
    if (V) return { x: W / 2 - 230, y: 1205, w: 460, h: 300 };
    const z = i % 2 === 1 ? zr : zl;
    return { x: z.x, y: H / 2 - 190, w: z.w, h: 342 };
  };
  const inK = (i: number) => eCam(prog(t, 0.05 + i * 0.09, 0.8));
  const leave = eCam(cl(out * 1.3));
  // 星座线:同一侧相邻两张连起来
  const links = list.map((_, i) => i).filter((i) => i + 2 < n);
  const lp = eCam(prog(t, 0.5, 0.8)) * (1 - leave);
  const mid = (s: { x: number; y: number; w: number; h: number }) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 });
  const headY = V ? 1132 : 96;
  const zs = finZone("left", W, H);
  const order = list.map((_, i) => i).sort((a, b) => Math.abs(b - pos) - Math.abs(a - pos));
  return (
    <>
      <FinScrim kit={{ ...kit, zone: V ? zs : zl }} opacity={0.66 * cl(t / 0.5) * (1 - out)} />
      {!V && <FinScrim kit={{ ...kit, zone: zr }} opacity={0.66 * cl(t / 0.5) * (1 - out)} />}
      <div className="fin-drag" {...finDrag} style={{ left: 0, top: 0, width: 1, height: 1 }}>
        <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
          {links.map((i) => {
            const a = mid(slots[i]), b = mid(slots[i + 2]);
            return <line key={i} x1={f2(a.x)} y1={f2(a.y)} x2={f2(mix(a.x, b.x, lp))} y2={f2(mix(a.y, b.y, lp))} style={{ stroke: kit.line, strokeWidth: 1, opacity: 0.6 }} />;
          })}
        </svg>
        {order.map((i) => {
          const u = eCam(1 - cl(Math.abs(i - pos)));
          const s = slots[i], g = hero(i);
          const k = inK(i);
          const onRight = i % 2 === 1;
          const x = mix(s.x, g.x, u) + (1 - k) * (onRight ? 160 : -160) + leave * (onRight ? 200 : -200);
          const y = mix(s.y, g.y, u) + kit.sway(`f${i}`, 5 * (1 - u), 0.5);
          const w = mix(s.w, g.w, u), h = mix(s.h, g.h, u);
          return (
            <div key={i} data-fx-role="label" style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden", opacity: f2(cl(k * 2) * (1 - leave) * mix(0.55 + s.d * 0.35, 1, u)), boxShadow: `0 ${f2(10 + u * 26)}px ${f2(22 + u * 50)}px rgba(0,0,0,.6)` }}>
              <FinMedia kit={kit} src={list[i]} start={start} w={w} h={h} />
              <Frame kit={kit} lit={u} />
            </div>
          );
        })}
        <Head kit={kit} title={title} count={count} note={note} x={V ? 64 : zl.x} y={headY} w={V ? 860 : zl.w} a={cl((t - 0.2) / 0.4) * (1 - out)} align="left" />
      </div>
    </>
  );
}

/** 版式二 · 对流:两条轨,一条往上一条往下(竖版一条往左一条往右),素材不停流过;念到的那张放大浮出 */
function Rails({ kit, list, pos, start, title, note, count, out }: Ctx) {
  const { t, V, W, H } = kit;
  const n = list.length;
  const zl = finZone("left", W, H), zr = finZone("right", W, H);
  const cw = V ? 250 : 290, ch = V ? 150 : 190, gap = 20;
  const pitch = (V ? cw : ch) + gap;
  const reps = Math.max(n, V ? 5 : 6);
  const speed = 26;
  const leave = eCam(cl(out * 1.5));
  const inK = eCam(prog(t, 0.05, 0.8));
  const cur = Math.round(pos);
  const lanes = [0, 1];
  const fadeMask = V
    ? "linear-gradient(90deg,transparent,#000 10%,#000 90%,transparent)"
    : "linear-gradient(transparent,#000 12%,#000 88%,transparent)";
  const laneBox = (l: number) => V
    ? { left: 0, top: 1212 + l * (ch + 20), width: W, height: ch }
    : { left: l === 0 ? zl.x + 20 : zr.x + zr.w - cw - 20, top: 170, width: cw, height: 755 };
  const uAt = eCam(1 - cl(Math.abs(pos - cur) * 2)) * (1 - leave);
  const hero = list[cur % n];
  const hw = V ? 500 : 400, hh = V ? 300 : 262;
  const onRight = cur % 2 === 1;
  const hx = V ? (W - hw) / 2 : onRight ? zr.x + zr.w - hw : zl.x;
  const hy = V ? 1212 : 170 + (755 - hh) / 2;
  return (
    <>
      <FinScrim kit={{ ...kit, zone: zl }} opacity={0.62 * cl(t / 0.5) * (1 - out)} />
      {!V && <FinScrim kit={{ ...kit, zone: zr }} opacity={0.62 * cl(t / 0.5) * (1 - out)} />}
      <div className="fin-drag" {...finDrag} style={{ left: 0, top: 0, width: 1, height: 1 }}>
        {lanes.map((l) => {
          const dir = l === 0 ? 1 : -1;
          const shift = ((t * speed * dir) % (pitch * reps) + pitch * reps) % (pitch * reps);
          return (
            <div key={l} style={{ position: "absolute", ...laneBox(l), overflow: "hidden", maskImage: fadeMask, WebkitMaskImage: fadeMask, opacity: f2(cl(inK * 2) * (1 - leave)) }}>
              {Array.from({ length: reps }, (_, j) => {
                const p = ((j * pitch + shift) % (pitch * reps)) - pitch;
                const src = list[(j + l * 2) % n];
                const pos2 = V ? { left: p, top: 0 } : { left: 0, top: p };
                return (
                  <div key={j} style={{ position: "absolute", ...pos2, width: cw, height: ch, overflow: "hidden" }}>
                    <FinMedia kit={kit} src={src} start={start} w={cw} h={ch} />
                    <Frame kit={kit} lit={0} />
                  </div>
                );
              })}
            </div>
          );
        })}
        <div data-fx-role="label" style={{ position: "absolute", left: hx, top: hy, width: hw, height: hh, overflow: "hidden", opacity: f2(cl(uAt * 2)), transform: `scale(${f2(mix(0.82, 1, uAt))})`, boxShadow: "0 30px 70px rgba(0,0,0,.72)" }}>
          <FinMedia kit={kit} src={hero} start={start} w={hw} h={hh} />
          <Frame kit={kit} lit={1} />
        </div>
        <Head kit={kit} title={title} count={count} note={note} x={V ? 64 : zl.x} y={V ? 1132 : 84} w={V ? 860 : zl.w} a={cl((t - 0.3) / 0.4) * (1 - out)} align="left" />
      </div>
    </>
  );
}

/** 版式三 · 星图:人的一侧只有一片小亮点,一笔金线依次连过去;连到谁,谁就从亮点绽开成一张图,下一颗亮起时它收回成小缩略 */
function Chart({ kit, list, pos, start, title, note, count, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const n = list.length;
  const areaH = V ? 330 : z.h - 110;
  const top = V ? 76 : 86;
  const pts = list.map((_, i) => {
    const col = V ? (i + 0.5) / n : 0.16 + (i % 2) * 0.68;
    const row = V ? (i % 2 === 0 ? 0.16 : 0.84) : (i + 0.5) / n;
    return { x: col * z.w + kit.r(`sx${i}`, -18, 18), y: top + row * areaH + kit.r(`sy${i}`, -14, 14) };
  });
  const leave = eCam(cl(out * 1.3));
  const hw = V ? 460 : z.w - 40, hh = V ? 290 : 300;
  const seg = pts.slice(0, -1).map((a, i) => ({ a, b: pts[i + 1], p: cl(pos - i) }));
  return (
    <>
      <FinScrim kit={kit} opacity={0.76 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: z.y, width: z.w, height: z.h }}>
        <svg width={z.w} height={z.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none", opacity: f2(1 - leave) }}>
          {seg.map((s, i) => <line key={i} x1={f2(s.a.x)} y1={f2(s.a.y)} x2={f2(mix(s.a.x, s.b.x, s.p))} y2={f2(mix(s.a.y, s.b.y, s.p))} style={{ stroke: kit.line, strokeWidth: 1.5, filter: `drop-shadow(0 0 5px ${kit.line})` }} />)}
        </svg>
        {pts.map((p, i) => {
          const u = eCam(1 - cl(Math.abs(i - pos)));
          const seen = cl(pos - i + 1); // 这颗连到过没有
          const thumb = i < pos ? 1 : 0;
          const base = thumb ? (V ? 86 : 78) : 0;
          const inK = eBack(prog(t, 0.04 + i * 0.07, 0.45));
          const hx = V ? (z.w - hw) / 2 : (z.w - hw) / 2;
          const hy = V ? 74 : top + (areaH - hh) / 2;
          const w = mix(base, hw, u), h = mix(base * 0.68, hh, u);
          const x = mix(p.x - w / 2, hx, u), y = mix(p.y - h / 2, hy, u);
          return (
            <div key={i}>
              <div style={{ position: "absolute", left: p.x - 5, top: p.y - 5, width: 10, height: 10, borderRadius: 10, background: seen > 0.5 ? kit.line : "rgba(245,240,228,.8)", boxShadow: `0 0 ${f2(8 + seen * 12)}px ${kit.line}`, opacity: f2(cl(inK) * (1 - leave)), transform: `scale(${f2(Math.max(0, inK) * (0.8 + 0.25 * Math.sin(t * 2 + i)))})` }} />
              {w > 2 && (
                <div data-fx-role="label" style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden", zIndex: u > 0.5 ? 9 : 2, opacity: f2(cl(w / 30) * (1 - leave) * mix(0.8, 1, u)), boxShadow: `0 ${f2(u * 28)}px ${f2(u * 60)}px rgba(0,0,0,.7)` }}>
                  <FinMedia kit={kit} src={list[i]} start={start} w={w} h={h} />
                  <Frame kit={kit} lit={u} />
                </div>
              )}
            </div>
          );
        })}
        <Head kit={kit} title={title} count={count} note={note} x={0} y={0} w={z.w} a={cl((t - 0.2) / 0.4) * (1 - out)} align={z.align} />
      </div>
    </>
  );
}

const LAYOUTS = ["wings", "chart", "rails"] as const;

/** 放一堆作品:素材浮在人的周围,一张张飞近再退回。人始终在 */
function FinConstellation({ params, playToken }: EffectProps<FinConstellationParams>) {
  const kit = useLinKit(params, playToken);
  const filled = [params.img1, params.img2, params.img3, params.img4, params.img5, params.img6].map((s) => String(s ?? "")).filter(Boolean);
  const list = filled.length ? filled : ["", "", "", ""]; // 没素材时是空底,不画假图
  const when = finWhen(params.times, list.length, kit.D, 0.8, 1.5);
  const ctx: Ctx = { kit, list, when, pos: finPos(when, kit.t, 0.8), start: Number(params.__start) || 0, title: String(params.title ?? ""), note: String(params.note ?? ""), count: String(params.count ?? ""), out: kit.out(0.65) };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "wings" && <Wings {...ctx} />}
      {layout === "rails" && <Rails {...ctx} />}
      {layout === "chart" && <Chart {...ctx} />}
    </FinOverlay>
  );
}

export const finConstellationDef: EffectDef<FinConstellationParams> = {
  id: "fin-constellation",
  hideControls: ["material",  "panelShape",  "colorA",  "colorB",  "colorHi"],
  addedAt: "2026-11-01",
  name: "FinConstellation",
  description: "放一堆作品 · 素材浮在人的两侧不压脸:双翼(前后错开连成星座,念到的飞近)、星图(金线连到哪颗,哪颗绽开成图)、对流(两条轨反向流动,念到的浮出)三种版式",
  tags: ["3D 浮屏", "逐条落位"],
  fn: "gallery",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { img1: "", img2: "", img3: "", img4: "", img5: "", img6: "", title: "", note: "", count: "", times: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { title: "这一年做的东西" },
  controls: [
    mediaControl("img1", "素材 1"), mediaControl("img2", "素材 2(可空)"), mediaControl("img3", "素材 3(可空)"),
    mediaControl("img4", "素材 4(可空)"), mediaControl("img5", "素材 5(可空)"), mediaControl("img6", "素材 6(可空)"),
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "count", label: "数量,比如 128 件(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    { key: "times", label: "每张飞近的秒数(可空,逗号隔开)", type: "text" },
    ...finOverlayControls([{ label: "双翼", value: "wings" }, { label: "星图", value: "chart" }, { label: "对流", value: "rails" }]),
  ],
  Component: FinConstellation,
};

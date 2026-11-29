// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import { useState, type CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { NUM, ProField, SANS, SIDE_CONTROL, bandWash, cl, eInOut, eOut, f2, mediaControl, prog, proControls, proDefaults, proFit, proItems, proPalette, spotWash, titleFont, usePro, type ProCommon, type ProSide } from "./libraryKit";

export interface ProShelfParams extends ProCommon {
  side: ProSide;
  /** 约定内容:最多 6 份素材、标题、小字、数量 */
  img1: string; img2: string; img3: string; img4: string; img5: string; img6: string;
  title: string;
  note: string;
  count: string;
  /** 这张卡自己的:每件作品的名字(用 | 隔开);平移快慢 */
  items: string;
  speed: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["ledge", "column", "ring"] as const;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** 每份素材各自的比例,框跟着比例走 */
function useRatios() {
  const [map, setMap] = useState<Record<string, number>>({});
  const bind = (src: string) => {
    const read = (e: { target: EventTarget }) => {
      const el = e.target as HTMLImageElement & HTMLVideoElement;
      const w = el.naturalWidth || el.videoWidth, h = el.naturalHeight || el.videoHeight;
      if (w > 0 && h > 0 && Math.abs((map[src] ?? 0) - h / w) > 0.001) setMap((m) => ({ ...m, [src]: h / w }));
    };
    return { onLoadCapture: read, onLoadedMetadataCapture: read };
  };
  return { ratio: (src: string) => map[src] ?? 3 / 4, bind };
}

/**
 * 画廊:作品按各自的比例排开,缓慢平移,不裁。
 * 版式:立在下沿一条长架子上、朝远处退 / 贴在一边竖着往上走 / 绕着人转一圈,走到人身后就隐去。
 */
function ProShelf({ params, playToken }: EffectProps<ProShelfParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-shelf", LAYOUTS, playToken);
  // 这张卡的 speed 是自己的「平移快慢」,画布也把它乘进动画速度:再用换算后的时间就重复加速了,
  // 平移、转圈又是不停的匀速运动,卡点处停住等会断。所以整张按真实秒走,快慢只听「平移快慢」
  const { rt: t, look, carrier, layout, v, titleK, itemK } = k;
  const out = eInOut(k.exit(0.8));
  const c = proPalette(carrier, look);
  const font = titleFont(look);
  const side = params.side ?? "right";
  const right = side === "right";
  const sub = (px: number) => Math.round(px * itemK);
  const srcs = [params.img1, params.img2, params.img3, params.img4, params.img5, params.img6].filter(Boolean);
  const names = proItems(params.items, 8).map((r) => r.filter(Boolean).join(" "));
  const n = Math.max(srcs.length, names.length, srcs.length ? 1 : 5);
  const r = useRatios();
  // 不许比 1 慢:卡结束前要把每一件都走过一遍
  const speed = Math.max(1, Number(params.speed) || 1);
  const D = typeof params.__end === "number" ? Math.max(1, params.__end - (params.__start ?? 0)) : 10;
  const a = eInOut(prog(t, 0.05, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const items = Array.from({ length: n }, (_, i) => ({ src: srcs[i] ?? "", name: names[i] ?? "" }));
  const land = "1.8";
  const fy = (i: number) => eOut(prog(t, 0.35 + i * 0.09 + v.delay(i), 0.8));

  /** 一件作品:带细线框,素材从下往上揭。没放素材就是一个空的细线框 */
  const frame = (it: { src: string; name: string }, i: number, w: number, h: number, style: CSSProperties, namePx = 24) => {
    const e = fy(i);
    return (
      <div key={i} style={{ position: "absolute", width: w, height: h, ...style }}>
        <div {...(it.src ? r.bind(it.src) : {})} style={{ position: "absolute", inset: 0, overflow: "hidden", clipPath: `inset(${f2((1 - e) * 100)}% 0 0 0)`, boxShadow: it.src ? `0 24px 54px rgba(0,0,0,${f2(0.42 * e)})` : `inset 0 0 0 2px ${c.line}` }}>
          {it.src && <MediaImg className="pro-media" src={it.src} tStart={params.__start ?? 0} />}
        </div>
        {it.name && <div style={{ position: "absolute", left: 0, top: h + 12, width: Math.max(w, 150), font: `400 ${proFit(it.name, sub(namePx), Math.max(w, 150), 0.55)}px/1.3 ${SANS}`, color: c.ink, whiteSpace: "nowrap", opacity: f2(cl((e - 0.6) / 0.4)) }}>{it.name}</div>}
      </div>
    );
  };
  const head = (room: number, px: number, style: CSSProperties, vert = false) => (params.title || params.note || params.count) && (
    <div style={{ position: "absolute", opacity: f2(cl((t - 0.5) / 0.4) * (1 - out)), color: c.ink, ...(vert ? { writingMode: "vertical-rl" as const } : {}), ...style }}>
      {params.count && <div style={{ font: `400 ${proFit(params.count, Math.round(px * 1.25), room, 0.4)}px/1.1 ${NUM}`, fontVariantNumeric: "lining-nums", color: c.pop, whiteSpace: "nowrap", ...(vert ? { writingMode: "horizontal-tb" as const, marginLeft: 14 } : {}) }}>{params.count}</div>}
      {params.title && <div style={{ font: `600 ${proFit(params.title, Math.round(px * titleK), room, 0.45)}px/1.28 ${font}`, whiteSpace: "nowrap", letterSpacing: vert ? ".08em" : undefined }}>{params.title}</div>}
      {params.note && <div style={{ font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), room, 0.55)}px/1.5 ${SANS}`, color: c.sub, whiteSpace: "nowrap", ...(vert ? { marginRight: 10 } : { marginTop: 4 }) }}>{params.note}</div>}
    </div>
  );

  if (layout === "ring") {
    // 作品绕着人转:前面的低、大、清楚,转到两侧变小,走到身后就隐去,所以不压脸
    const cx = stage.w / 2, cy = vertical ? 470 : 640;
    const Rx = (vertical ? 400 : 730) * (1 - out * 0.5), Ry = (vertical ? 170 : 255) * (1 - out * 0.5);
    const baseH = vertical ? 320 : 270;
    const spin = (t * 0.12 * speed + eOut(prog(t, 0, 1.4)) * -0.9) * Math.PI * 2 * 0.5;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? "none" : vertical ? bandWash(c.wash, a, true) : spotWash(c.wash, a, 50, 92, 72, 40)} perspective={1600} origin="50% 50%">
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ inset: 0, cursor: "default", pointerEvents: "none" }}>
          {head(vertical ? 900 : 560, vertical ? 72 : 60, vertical ? { left: 90, top: 150 } : { left: 60, top: 70 })}
          {items.map((it, i) => {
            const th = spin + (i / n) * Math.PI * 2;
            const cos = Math.cos(th), sin = Math.sin(th);
            const depthK = (cos + 1) / 2;
            const s = lerp(0.52, 1, depthK);
            const h = baseH * s;
            const w = Math.min(h / r.ratio(it.src), (vertical ? 400 : 480) * s);
            const hh = w * r.ratio(it.src);
            const vis = cl((cos + 0.12) / 0.3) * cl((t - 0.3) / 0.4) * (1 - out);
            return frame(it, i, w, hh, { left: cx + Rx * sin - w / 2, top: cy + Ry * cos - hh / 2, opacity: f2(vis), zIndex: Math.round(depthK * 10), transform: `rotateY(${f2(-sin * 24)}deg)` }, 22);
          })}
        </div>
      </ProField>
    );
  }

  if (layout === "column") {
    // 贴在一边的一条竖带,作品一直往上走,上下边渐隐
    const colW = vertical ? 470 : 500;
    const x = vertical ? (right ? stage.w - colW - 50 : 50) : right ? stage.w - colW - 80 : 80;
    let y = 0;
    const gap = 42;
    const list = items.map((it) => {
      const h = Math.min(colW * r.ratio(it.src), vertical ? 620 : 700);
      const row = { y, h, w: h / r.ratio(it.src) };
      y += h + gap + (it.name ? 44 : 0);
      return row;
    });
    const span = vertical ? 730 : 1080;
    const travel = Math.max(0, y - gap - span * 0.72) + 80;
    const pan = lerp(span * 0.3, span * 0.3 - travel - span * 0.3, cl((t / Math.max(1, D * 0.85)) * speed)) - out * 500;
    const headX = vertical ? (right ? 70 : colW + 110) : right ? stage.w - colW - 80 - 130 : colW + 110;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? (vertical ? `linear-gradient(180deg,${c.solid} 0 ${f2(a * 46)}%,transparent ${f2(a * 46)}%)` : `linear-gradient(${right ? 270 : 90}deg,${c.solid} 0 ${f2(a * 35)}%,transparent ${f2(a * 35)}%)`) : vertical ? bandWash(c.wash, a, true) : spotWash(c.wash, a, right ? 88 : 12, 50, 26, 90)} perspective={1400} origin={right ? "90% 50%" : "10% 50%"}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: x, top: vertical ? 0 : 0, width: colW, height: vertical ? 880 : stage.h, overflow: "visible", transformOrigin: right ? "100% 50%" : "0% 50%", transform: `translateX(${f2((right ? 1 : -1) * out * 120)}px) rotateY(${f2(vertical ? sway : (right ? -1 : 1) * 12 + sway * 2)}deg)`, maskImage: "linear-gradient(180deg,transparent,#000 12%,#000 88%,transparent)", WebkitMaskImage: "linear-gradient(180deg,transparent,#000 12%,#000 88%,transparent)" }}>
          {items.map((it, i) => {
            // 走到画面边之前就淡掉,不被画面边切开
            const y1 = list[i].y + pan;
            const on = cl(Math.min(y1 + 20, span + 20 - y1 - list[i].h) / 120);
            return on > 0 ? frame(it, i, list[i].w, list[i].h, { left: (colW - list[i].w) * (right ? 1 : 0), top: y1, opacity: f2(on * (1 - out)) }, 26) : null;
          })}
        </div>
        {vertical
          ? head(460, 66, { left: headX, top: 190, width: 460 })
          : head(820, 70, { left: right ? headX - 10 : headX, top: 90, height: 860 }, true)}
      </ProField>
    );
  }

  // 默认:下沿一条长架子,作品立在架子上往远处退,整排缓慢横移
  const named = items.some((it) => it.name);
  const H = vertical ? 430 : named ? 256 : 280;
  const gap = vertical ? 44 : 34;
  let x = 0;
  const list = items.map((it) => {
    const w = Math.min(H / r.ratio(it.src), vertical ? 760 : 470);
    const row = { x, w, h: w * r.ratio(it.src) };
    x += w + gap;
    return row;
  });
  const track = x - gap;
  const view = stage.w - (vertical ? 140 : 120);
  const room = Math.max(track - view, 0) + (vertical ? 240 : 320);
  const prog01 = cl((t / Math.max(1, D * 0.85)) * speed);
  const pan = lerp(right ? -room : 0, right ? 0 : -room, prog01) + (right ? 1 : -1) * out * 500;
  const baseY = vertical ? 300 + H : named ? 950 : 980;
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? (vertical ? `linear-gradient(180deg,${c.solid} 0 ${f2(a * 46)}%,transparent ${f2(a * 46)}%)` : `linear-gradient(0deg,${c.solid} 0 ${f2(a * 32)}%,transparent ${f2(a * 32)}%)`) : bandWash(c.wash, a, vertical)} perspective={vertical ? 1700 : 1300} origin={right ? "85% 70%" : "15% 70%"}>
      {head(vertical ? 900 : 620, vertical ? 76 : 66, vertical ? { left: 70, top: 160 } : { [right ? "left" : "right"]: 60, top: 590, width: 620, textAlign: right ? "left" : "right" })}
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: vertical ? 70 : 60, width: view, top: baseY - H, height: H, transformOrigin: right ? "100% 100%" : "0% 100%", transform: `translateZ(${f2((1 - a) * -300 + (vertical ? 0 : 90))}px) rotateY(${f2(vertical ? sway * 1.5 : (right ? -1 : 1) * 11 + sway * 1.2)}deg)` }}>
        {items.map((it, i) => {
          // 走到画面边之前就淡掉,不被画面边切开
          const x1 = list[i].x + pan;
          const on = cl(Math.min(x1 + 40, view + 40 - x1 - list[i].w) / 90);
          return on > 0 ? frame(it, i, list[i].w, list[i].h, { left: x1, top: H - list[i].h, opacity: f2(on * (1 - out)) }, vertical ? 28 : 22) : null;
        })}
        <div style={{ position: "absolute", left: right ? -60 : 0, right: right ? 0 : -60, top: H + 4, height: Math.max(2, v.rule), background: c.pop, opacity: f2(0.8 * a), transformOrigin: right ? "100% 50%" : "0% 50%", transform: `scaleX(${f2(eOut(prog(t, 0.1, 1.1)))})` }} />
      </div>
    </ProField>
  );
}

export const proShelfDef: EffectDef<ProShelfParams> = {
  id: "pro-shelf",
  hideControls: ["material",  "shape"],
  fn: "gallery",
  addedAt: "2026-11-01",
  name: "ProShelf",
  description: "画廊 · 作品按各自比例立在下沿的长架子上,缓慢横移;也可贴边竖走,或绕着人转一圈",
  tags: ["3D 浮屏", "取景重构"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "过往案例", note: "示例，放上你自己的案例或楼盘图" },
  defaults: { side: "right", img1: "", img2: "", img3: "", img4: "", img5: "", img6: "", title: "", note: "", count: "", items: "", speed: 1, ...proDefaults("carrier"), ...OFFSET_DEFAULTS },
  controls: [
    ...proControls("carrier", [{ label: "下沿长架子", value: "ledge" }, { label: "贴边竖着走", value: "column" }, { label: "绕着人转", value: "ring" }]),
    { ...SIDE_CONTROL, label: "近的一头在哪边" },
    mediaControl("img1", "作品 1"), mediaControl("img2", "作品 2"), mediaControl("img3", "作品 3"),
    mediaControl("img4", "作品 4"), mediaControl("img5", "作品 5"), mediaControl("img6", "作品 6"),
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    { key: "count", label: "数量(可空,如 120+)", type: "text" },
    { key: "items", label: "每件的名字(用 | 隔开,可空)", type: "textarea", rows: 2 },
    { key: "speed", label: "平移快慢(1 = 卡结束前刚好走完)", type: "range", min: 1, max: 3, step: 0.1 },
    ...OFFSET_CONTROLS,
  ],
  Component: ProShelf,
};

// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  NUM, ProField, ProGrip, ProLabel, ProPlate, SANS, SIDE_CONTROL, bandWash, cl, eInOut, eOut, eSoft, f2, frameControls, frameDefaults, frameGeom, mediaControl, prog, proControls, proDefaults, proFit, proFitBox, proItems, proPalette, spotWash, titleFont, useMediaRatio, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProListingParams extends ProCommon {
  side: ProSide;
  /** 约定内容:素材、标题、小字 */
  img: string;
  title: string;
  note: string;
  /** 这张卡自己的:参数,名称,值 用 | 隔开;小标签 */
  items: string;
  tag: string;
  imgDX?: number; imgDY?: number; imgDW?: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["ell", "tower", "hero"] as const;

/**
 * 图加参数:素材占一侧,关键参数逐行对齐写出。素材框跟素材比例,没放素材时参数和标题占满,不留空位。
 * 版式:L 形(素材立在一角,参数沿下沿铺开,把人围在里面)/ 素材贴画面边、参数像百叶翻下 / 第一项放成大字压在素材角上。
 */
function ProListing({ params, playToken }: EffectProps<ProListingParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-listing", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eInOut(k.exit(0.8));
  const c = proPalette(carrier, look);
  const font = titleFont(look);
  const side = params.side ?? "left";
  const left = side === "left";
  const sub = (px: number) => Math.round(px * itemK);
  const has = !!params.img;
  const media = useMediaRatio(params.img);
  const m = frameGeom(params, "img", 600);
  const tall = (media.ratio ?? 0.6) > 1.05;
  const rows = proItems(params.items, 6).map(([a, ...r]) => (r.some(Boolean) ? { name: a, val: r.filter(Boolean).join("，") } : { name: "", val: a }));
  const a = eInOut(prog(t, 0.05, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const enter = eOut(prog(t, 0.2, 0.9)) * (1 - out);
  const rowAt = (i: number) => (has ? 0.9 : 0.5) + i * 0.2 + v.delay(i);
  const land = f2(rowAt(Math.max(0, rows.length - 1)) + 0.8);
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;

  /** 素材本身:外层带投影和揭开,里面的图从略大收到原大,看得出是一张实物在落位 */
  const shot = (w: number, h: number, style: CSSProperties, reveal: "up" | "side" = "up") => has && (
    <div {...media.bind} {...m.drag} className="pro-cover-media" style={{ width: w, height: h, boxShadow: `0 34px 80px rgba(0,0,0,${f2(0.42 * enter)})`, clipPath: reveal === "up" ? `inset(${f2((1 - enter) * 100)}% 0 0 0)` : left ? `inset(0 ${f2((1 - enter) * 100)}% 0 0)` : `inset(0 0 0 ${f2((1 - enter) * 100)}%)`, ...style }}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, transform: `scale(${f2(1.12 - 0.12 * eOut(prog(t, 0.2, 1.4)))})` }}><MediaImg className="pro-media" src={params.img} tStart={params.__start ?? 0} /></div>
      </div>
      <ProGrip p="img" />
    </div>
  );
  /** 一格参数:细线先划,名字和值跟着从线下揭出 */
  const cell = (r: { name: string; val: string }, i: number, w: number, px: number, style?: CSSProperties, bare = false) => {
    const e = eOut(prog(t, rowAt(i), 0.7)) * (1 - out);
    const fitted = proFit(r.val, Math.round(px * titleK), w - 40, 0.28);
    const wrap = fitted < 24 && r.val.length > 8; // 长说明缩到读不清时改两行
    const vp = wrap ? 22 : fitted;
    const np = proFit(r.name, sub(vertical ? 30 : 25), w - 12, 0.6);
    return (
      <div key={i} style={{ width: w, flex: "none", ...style }}>
        {!bare && <div style={{ height: v.rule, background: i === 0 ? c.pop : c.line, width: `${f2(e * 100)}%` }} />}
        {r.name && <div className="pro-mask-line" style={{ font: `400 ${np}px/1.5 ${SANS}`, color: c.sub, marginTop: 12 }}><div style={{ transform: `translateY(${f2((1 - e) * 104)}%)` }}>{r.name}</div></div>}
        <div className="pro-mask-line" style={{ font: `500 ${vp}px/1.3 ${font}`, fontVariantNumeric: "lining-nums", color: c.ink, marginTop: r.name ? 2 : 12, ...(wrap ? { whiteSpace: "normal" as const } : {}) }}><div style={{ transform: `translateY(${f2((1 - eOut(prog(t, rowAt(i) + 0.08, 0.7))) * 104 + out * 104)}%)` }}>{r.val}</div></div>
      </div>
    );
  };
  const head = (room: number, px: number, style?: CSSProperties) => (params.title || params.note || params.tag) && (
    <div style={{ opacity: f2(cl((t - 0.4) / 0.4) * (1 - out)), ...style }}>
      <ProLabel text={params.tag} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${sub(vertical ? 30 : 24)}px ${SANS}`} style={{ marginBottom: 10 }} />
      {params.title && <div style={{ font: `600 ${proFit(params.title, Math.round(px * titleK), room, 0.45)}px/1.28 ${font}`, color: c.ink, whiteSpace: "nowrap" }}>{params.title}</div>}
      {params.note && <div style={{ font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), room, 0.55)}px/1.5 ${SANS}`, color: c.sub, marginTop: 6, whiteSpace: "nowrap" }}>{params.note}</div>}
    </div>
  );
  const world = (style: CSSProperties, kids: ReactNode, drag = true) => (
    <div className="pro-world" {...(drag ? { "data-drag-x": "offsetX", "data-drag-y": "offsetY" } : {})} style={{ color: c.ink, ...style }}>{kids}</div>
  );

  if (vertical) {
    // 竖版:横图在上、参数两列在下;竖图靠一边,参数排在旁边。全部收在 y≈880 以内
    const edge = layout === "tower" ? 0 : 70;
    const top = layout === "tower" ? 0 : 170;
    const list = layout === "hero" ? rows.slice(1) : rows;
    const rowPx = list.length > 4 ? 34 : 44;
    // 图的高度由参数占多少倒推,保证全部收在 880 以内
    const textH = Math.ceil(list.length / 2) * (rowPx * 1.3 + 68) + (params.title || params.note || params.tag ? 110 : 0) + (layout === "hero" && rows[0] ? 130 : 0);
    const box = proFitBox(media.ratio, tall ? 420 : 940, tall ? 860 - top - 20 : Math.max(180, 880 - top - 34 - textH));
    const W = Math.round(box.w * m.k), H = Math.round(box.h * m.k);
    const wash = carrier === "plate" ? "none" : bandWash(c.wash, a, true);
    const lift = `translateY(${f2((1 - a) * -50 - out * 90)}px) translateZ(${f2((1 - a) * -280)}px) rotateY(${f2(sway * 1.2)}deg)`;
    if (has && tall) {
      const cx = left ? W + 110 : 70;
      const room = stage.w - W - 180;
      const two = list.length > 4;
      return (
        <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1600} origin="50% 25%">
          {shot(W, H, { left: (left ? edge : stage.w - W - edge) + m.dx, top: top + m.dy })}
          {world({ left: cx, width: room, top: 180, transform: lift }, <>
            {plate}
            {head(room, 62, { marginBottom: 26, position: "relative" })}
            {layout === "hero" && rows[0] && <div style={{ font: `400 ${proFit(rows[0].val, Math.round(118 * titleK), room * 0.9, 0.22)}px/1.15 ${NUM}`, fontVariantNumeric: "lining-nums", color: c.pop, marginBottom: 26, opacity: f2(enter), whiteSpace: "nowrap" }}>{rows[0].val}</div>}
            <div style={{ display: "flex", flexWrap: "wrap", columnGap: 20, rowGap: two ? 10 : 22 }}>{list.map((r, i) => cell(r, i + (layout === "hero" ? 1 : 0), two ? (room - 20) / 2 : room, two ? 38 : 56))}</div>
          </>)}
        </ProField>
      );
    }
    const y0 = has ? top + H + 34 : 180;
    const colW = 450;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1600} origin="50% 25%">
        {shot(W, H, { left: (layout === "tower" ? (left ? 0 : stage.w - W) : (stage.w - W) / 2) + m.dx, top: top + m.dy })}
        {world({ left: 70, width: stage.w - 140, top: y0, transform: lift }, <>
          {plate}
          {head(stage.w - 140, has ? 58 : 92, { marginBottom: 24, position: "relative" })}
          {layout === "hero" && rows[0]?.name && <div style={{ font: `500 ${proFit(rows[0].name, sub(46), 900, 0.6)}px/1.3 ${font}`, color: c.ink, opacity: f2(enter), whiteSpace: "nowrap", marginBottom: 6 }}>{rows[0].name}</div>}
          {layout === "hero" && rows[0] && <div style={{ font: `400 ${proFit(rows[0].val, Math.round((has ? 96 : 170) * titleK), 840, 0.22)}px/1.15 ${NUM}`, color: c.pop, fontVariantNumeric: "lining-nums", opacity: f2(enter), whiteSpace: "nowrap", marginBottom: has ? 16 : 34, ...(has ? {} : { paddingBottom: 26, borderBottom: `${Math.max(3, v.rule + 1)}px solid ${c.pop}` }) }}>{rows[0].val}</div>}
          <div style={{ display: "flex", flexWrap: "wrap", columnGap: 40, rowGap: has ? 12 : 26 }}>{list.map((r, i) => cell(r, i + (layout === "hero" ? 1 : 0), colW, has ? rowPx : list.length > 4 ? 46 : 54, undefined, layout === "hero" && !has))}</div>
        </>)}
      </ProField>
    );
  }

  if (layout === "tower") {
    // 素材贴着画面边和顶,下面的参数一条条像百叶翻下来
    const box = proFitBox(media.ratio, Math.round(640 * m.k), Math.round((tall ? 660 : 400) * m.k));
    const room = 600;
    const x = left ? 50 : stage.w - room - 50;
    const y = has ? box.h + 28 : 110;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? "none" : spotWash(c.wash, a, left ? 12 : 88, has ? 74 : 52, 34, has ? 44 : 74)} perspective={1500} origin={left ? "15% 50%" : "85% 50%"}>
        {shot(box.w, box.h, { left: (left ? 0 : stage.w - box.w) + m.dx, top: m.dy })}
        {world({ left: x, width: room, top: y, transform: `translateX(${f2((left ? -1 : 1) * out * 80)}px) rotateY(${f2(sway * 1.5)}deg)` }, <>
          {plate}
          {head(room, has ? 50 : 92, { marginBottom: 22, position: "relative" })}
          <div style={{ display: "flex", flexWrap: "wrap", columnGap: 24, rowGap: rows.length > 4 ? 8 : 16 }}>
            {rows.map((r, i) => {
              const e = eSoft(prog(t, rowAt(i), 0.7));
              const w = has && rows.length > 2 ? (room - 24) / 2 : room;
              return <div key={i} style={{ transformOrigin: "50% 0%", transform: `rotateX(${f2((1 - cl(e)) * -82)}deg)` }}>{cell(r, i, w, has ? (rows.length > 4 ? 36 : 44) : 64)}</div>;
            })}
          </div>
        </>)}
      </ProField>
    );
  }

  if (layout === "hero") {
    // 第一项放成大字,压在素材的内侧角上;其余在下面排开
    const box = proFitBox(media.ratio, Math.round(560 * m.k), Math.round((tall ? 560 : 400) * m.k));
    const x = left ? 60 : stage.w - box.w - 60;
    const first = rows[0];
    const room = 620;
    const hx = left ? 40 : stage.w - room - 40;
    const hy = has ? 70 + box.h - 58 : 330;
    const heroE = eSoft(prog(t, 0.75, 0.8));
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? "none" : spotWash(c.wash, a, left ? 14 : 86, 70, 34, 56)} perspective={1500} origin={left ? "15% 50%" : "85% 50%"}>
        {shot(box.w, box.h, { left: x + m.dx, top: 70 + m.dy, transform: `rotateY(${f2((left ? 8 : -8) + sway * 2)}deg)` })}
        {world({ left: hx, width: room, top: has ? hy : 150, transform: `translateZ(${f2(out * -300)}px) rotateY(${f2(sway * -1.5)}deg)`, textAlign: left ? "left" : "right" }, <>
          {plate}
          {!has && head(room, 74, { marginBottom: 30, position: "relative" })}
          {first?.name && <div style={{ font: `500 ${proFit(first.name, sub(40), room, 0.6)}px/1.35 ${font}`, color: c.ink, opacity: f2(cl((t - 0.7) / 0.3) * (1 - out)), whiteSpace: "nowrap", marginBottom: 4 }}>{first.name}</div>}
          {first && <div style={{ font: `400 ${proFit(first.val, Math.round((has ? 112 : 170) * titleK), room * 0.9, 0.22)}px/1.1 ${NUM}`, fontVariantNumeric: "lining-nums", color: c.pop, whiteSpace: "nowrap", opacity: f2(cl((t - 0.75) / 0.3) * (1 - out)), transform: `translateZ(${f2((1 - heroE) * -500 + 90)}px)`, textShadow: "0 10px 30px rgba(0,0,0,.35)" }}>{first.val}</div>}
          {has && head(room, 44, { marginTop: 10, position: "relative" })}
          <div style={{ display: "flex", flexWrap: "wrap", columnGap: 24, rowGap: 8, marginTop: 14, textAlign: "left" }}>{rows.slice(1).map((r, i) => cell(r, i + 1, (room - 24) / 2, rows.length > 4 ? 32 : 40, undefined, !has))}</div>
        </>)}
      </ProField>
    );
  }

  // 默认 L 形:素材立在一角,底边落在下沿那条参数带上,人站在 L 的怀里
  const beltTop = 762;
  const box = proFitBox(media.ratio, Math.round(590 * m.k), Math.round(650 * m.k));
  const beltW = stage.w - 112;
  const headW = params.title || params.note || params.tag ? (has ? 400 : 0) : 0;
  const cellW = Math.floor((beltW - headW - 28 * rows.length) / Math.max(1, rows.length));
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" || !(rows.length || params.title || params.note || params.tag) ? "none" : bandWash(c.wash, a, false)} perspective={1500} origin="50% 90%">
      {shot(box.w, box.h, { left: (left ? 56 : stage.w - box.w - 56) + m.dx, top: beltTop - 22 - box.h + m.dy, transformOrigin: "50% 100%", transform: `rotateX(${f2(-(1 - enter) * 26 - 3)}deg) rotateY(${f2((left ? 9 : -9) + sway * 2.2)}deg)` })}
      {!has && head(600, 118, { position: "absolute", left: left ? 56 : stage.w - 656, top: beltTop - 190, width: 600, textAlign: left ? "left" : "right", transform: `translateZ(${f2((1 - enter) * -400)}px)` })}
      {world({ left: 56, width: beltW, top: beltTop, transformOrigin: "50% 100%", transform: `translateY(${f2(out * 240)}px) rotateX(${f2(12 + sway * 1.1)}deg)` }, <>
        {plate}
        <div style={{ display: "flex", gap: 28, flexDirection: left ? "row" : "row-reverse", textAlign: "left", alignItems: "flex-start" }}>
          {headW > 0 && head(headW, 58, { width: headW, flex: "none", position: "relative" })}
          {rows.map((r, i) => cell(r, i, cellW, 64))}
        </div>
      </>)}
    </ProField>
  );
}

export const proListingDef: EffectDef<ProListingParams> = {
  id: "pro-listing",
  fn: "shot",
  addedAt: "2026-11-01",
  name: "ProListing",
  description: "图加参数 · 素材立在一角,参数沿下沿逐格写出,把人围在中间;也可贴边百叶、第一项放大",
  tags: ["逐条落位", "3D 浮屏", "取景重构"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "示例房源", note: "参数为示例，以实际资料为准", items: "户型,三室两厅|朝向,南北通透|面积,约 XX ㎡|楼层,中间楼层" },
  defaults: {
    side: "left",
    img: "",
    title: "",
    note: "",
    items: "",
    tag: "",
    ...frameDefaults("img"),
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "L 形,参数沿下沿铺开", value: "ell" }, { label: "贴边,参数百叶翻下", value: "tower" }, { label: "第一项放成大字", value: "hero" }]),
    { ...SIDE_CONTROL, label: "素材放哪边" },
    mediaControl("img", "素材(图片或视频)"),
    ...frameControls("img", "素材"),
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    { key: "tag", label: "小标签(可空)", type: "text" },
    { key: "items", label: "参数(名称,值 用 | 隔开,最多 6 项)", type: "textarea", rows: 3 },
    ...OFFSET_CONTROLS,
  ],
  Component: ProListing,
};

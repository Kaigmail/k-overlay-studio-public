// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  NUM, ProField, ProGrip, ProPlate, SANS, SIDE_CONTROL, bandWash, cl, eInOut, eOut, f2, frameControls, frameDefaults, frameGeom, mediaControl, prog, proControls, proDefaults, proFit, proFlow, proPalette, shapeCss, sideWash, titleFont, usePro,
  type ProCommon, type ProSide,
  proMergeList,
} from "./libraryKit";

export interface ProWipeParams extends ProCommon {
  side: ProSide;
  /** 约定内容:两边的名字、要点(| 隔开)、数值、标题、结论 */
  nameA: string;
  nameB: string;
  title: string;
  pointsA: string;
  pointsB: string;
  valueA: string;
  valueB: string;
  verdict: string;
  /** 这张卡自己的:两份素材(可空)、分界线最后停在哪(0 = 自动)、开始滑的秒数、滑几秒 */
  imgA: string;
  imgB: string;
  rest: number;
  wipeAt: number;
  wipeDur: number;
  winDX?: number; winDY?: number; winDW?: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["window", "strip", "door"] as const;
const list = (s: unknown) => String(s ?? "").split(/[|｜\n]/).map((x) => x.trim()).filter(Boolean);

/**
 * 前后对比:一扇窗里叠着两份内容,分界线缓慢滑过去。没放素材时两边的要点行行对齐,线走到哪,哪句话就换成新说法。
 * 版式:竖窗站在人一侧 / 宽条放在人胸前 / 前一份像门一样打开,露出后一份。
 */
function ProWipe({ params, playToken }: EffectProps<ProWipeParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-wipe", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const left = side === "left" && !vertical;
  const sub = (px: number) => Math.round(px * itemK);
  const hasImg = !!(params.imgA || params.imgB);
  const start = params.__start ?? 0;
  const D = typeof params.__end === "number" ? Math.max(1, params.__end - (params.__start ?? 0)) : 8;
  const inK = eOut(prog(t, 0.2, 0.75));
  const wipeAt = Number(params.wipeAt) > 0 ? Number(params.wipeAt) : 1.1 + v.delay(1);
  const wipeDur = Number(params.wipeDur) > 0 ? Number(params.wipeDur) : Math.max(2, Math.min(3.8, D * 0.42));
  // 文字没有停在一半的道理,默认走完;素材默认回到中间,两边都看得见
  const rest = Number(params.rest) > 0 ? Number(params.rest) / 100 : hasImg ? 0.5 : 0;
  const sweep = eInOut(prog(t, wipeAt, wipeDur));
  const back = rest > 0.12 ? eInOut(prog(t, wipeAt + wipeDur, 0.9)) : 0;
  const passed = rest > 0.12 ? 0.12 : rest;
  const settled = wipeAt + wipeDur + (back || rest > 0.12 ? 0.9 : 0);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const seam = 1 + (passed - 1) * sweep + (rest - passed) * back;
  const land = f2(settled);
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const m = frameGeom(params, "win", 600);

  const base = layout === "strip"
    ? (vertical ? { W: 900, H: 470, x: 90, y: 270 } : { W: 1700, H: 244, x: 110, y: 770 })
    : (vertical ? { W: 900, H: 590, x: 90, y: 250 } : { W: 590, H: 690, x: left ? 70 : stage.w - 590 - 70, y: 190 });
  // 只填了两个名字:窗口收矮,不留一大片空
  const bare = !hasImg && !params.pointsA && !params.pointsB && !params.valueA && !params.valueB;
  const W = Math.round(base.W * m.k), H = Math.round(base.H * m.k * (bare && layout !== "strip" ? 0.5 : 1));
  const x = base.x + m.dx, y = base.y + m.dy + (bare && layout !== "strip" && !vertical ? base.H * 0.25 : 0);

  const A = proMergeList(list(params.pointsA), 6), B = proMergeList(list(params.pointsB), 6);
  const slots = Math.max(A.length, B.length);
  const horizontalRows = layout === "strip" && !vertical;
  const pad = horizontalRows ? 32 : vertical ? 44 : 38;
  const hasValue = !!(params.valueA || params.valueB);
  const headH = (horizontalRows ? 58 : vertical ? 76 : 76) + (hasValue ? (horizontalRows ? 0 : vertical ? 96 : 92) : 0);
  const room = W - pad * 2;
  const faceA = { bg: `rgb(${c.wash})`, ink: c.ink, sub: c.sub, tag: c.pop };
  // 没素材时整块实色太亮,像贴上去的;有素材的后一份才用反色面
  const faceB = params.imgB
    ? { bg: c.ink, ink: `rgb(${c.wash})`, sub: `color-mix(in srgb,rgb(${c.wash}) 75%,${c.ink})`, tag: `rgb(${c.wash})` }
    : { bg: `color-mix(in srgb,${c.acc} 30%,rgb(${c.wash}))`, ink: c.ink, sub: c.sub, tag: c.pop };
  const faceFill = (bg: string): CSSProperties => (material === "sheer" ? { background: `color-mix(in srgb,${bg} 84%,transparent)` } : { background: bg });

  /** 一份内容。两份用同一套坐标,线滑过时字才是原地换掉 */
  const face = (name: string, value: string, pts: string[], img: string, f: typeof faceA, tagRight: boolean) => {
    const cellW = horizontalRows ? (room - (slots - 1) * 28) / Math.max(1, slots) : room;
    const slotH = horizontalRows ? H - headH - 24 : (H - headH - pad) / Math.max(1, slots);
    const px0 = (horizontalRows ? 42 : vertical ? 52 : 48) * itemK;
    // 两份所有行用同一个字号:按最长的一条缩到放得下,不然线滑过时字忽大忽小
    let px = px0;
    const fits = (size: number) => [...A, ...B].every((s) => proFlow(s, cellW, size, Math.max(1, Math.floor(slotH / (size * 1.32))), { strip: false, min: 1 }).lines.length * size * 1.32 <= slotH);
    while (px > px0 * 0.5 && !fits(px)) px *= 0.94;
    const lineMax = Math.max(1, Math.floor(slotH / (px * 1.32)));
    return (
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", ...faceFill(f.bg), color: f.ink }}>
        {img && <MediaImg className="pro-media" src={img} tStart={start} />}
        <div style={{ position: "absolute", top: horizontalRows ? 18 : pad - 6, [tagRight ? "right" : "left"]: pad, maxWidth: room * 0.48, ...(img ? { padding: ".2em .6em", background: f.bg } : {}), font: `500 ${proFit(name, sub(horizontalRows ? 30 : vertical ? 36 : 34), room * 0.46, 0.55)}px ${SANS}`, color: f.tag, whiteSpace: "nowrap" }}>{name}</div>
        {value && !img && <div style={{ position: "absolute", top: horizontalRows ? 8 : pad + (vertical ? 46 : 42), [tagRight ? "right" : "left"]: pad, font: `400 ${proFit(value, Math.round((horizontalRows ? 46 : vertical ? 84 : 76) * titleK), room * (horizontalRows ? 0.3 : 0.9), 0.5)}px/1 ${NUM}`, fontVariantNumeric: "lining-nums", whiteSpace: "nowrap", ...(horizontalRows ? { [tagRight ? "right" : "left"]: pad + room * 0.3 } : {}) }}>{value}</div>}
        {!img && pts.map((p, i) => {
          const fl = proFlow(p, cellW, px, lineMax, { strip: false, min: 1 });
          const box: CSSProperties = horizontalRows
            ? { left: pad + i * (cellW + 28), width: cellW, top: headH, height: slotH, alignItems: "flex-start" }
            : { left: pad, width: cellW, top: headH + i * slotH, height: slotH, alignItems: "center" };
          return (
            <div key={i} style={{ position: "absolute", display: "flex", ...box }}>
              <div style={{ font: `500 ${fl.px}px/1.32 ${titleFont(look)}`, color: f.ink }}>
                {fl.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
              </div>
              {!horizontalRows && i < slots - 1 && <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 1, background: `color-mix(in srgb,${f.ink} 22%,transparent)` }} />}
            </div>
          );
        })}
        {/* 只填了两个名字:名字本身就是内容 */}
        {!img && !pts.length && !value && (
          <div style={{ position: "absolute", left: pad, right: pad, top: 0, bottom: 0, display: "flex", alignItems: "center", font: `600 ${proFit(name, Math.round((horizontalRows ? 88 : vertical ? 110 : 88) * titleK), room, 0.45)}px/1.2 ${titleFont(look)}`, whiteSpace: "nowrap" }}>{name}</div>
        )}
      </div>
    );
  };

  const frameBox: CSSProperties = { position: "absolute", left: x, top: y, width: W, height: H };
  const titleNode = params.title && (
    <div style={{
      position: "absolute", left: x, width: W, top: y - (horizontalRows ? 62 : 62),
      font: `600 ${proFit(params.title, Math.round((vertical ? 50 : 40) * titleK), horizontalRows ? 480 : W, 0.5)}px/1.25 ${titleFont(look)}`,
      whiteSpace: "nowrap", textAlign: !vertical && !left && !horizontalRows ? "right" : "left", opacity: f2(inK * (1 - out)),
    }}>{params.title}</div>
  );
  const verdictNode = params.verdict && (
    <div style={{
      position: "absolute", left: x, width: W, top: y + H + 16, textAlign: !vertical && !left ? "right" : "left",
      ...(horizontalRows ? { top: y - 56, textAlign: "right" as const } : {}),
      font: `500 ${proFit(params.verdict, sub(vertical ? 34 : 28), horizontalRows ? 520 : W, 0.55)}px ${SANS}`, color: c.ink, whiteSpace: "nowrap", opacity: f2(cl((t - settled + 0.2) / 0.5) * (1 - out)),
    }}>{params.verdict}</div>
  );
  const plate = carrier === "plate" && (
    <div style={{ position: "absolute", left: x, top: y - (params.title ? 62 : 0), width: W, height: H + (params.title ? 62 : 0) + (params.verdict ? 54 : 0) }}>
      <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />
    </div>
  );
  const wash = carrier === "plate" ? "none" : layout === "strip" ? bandWash(c.wash, a * 0.75, vertical) : sideWash(carrier, c.wash, a * 0.75, left ? "left" : "right", vertical);
  const tiltY = vertical ? sway * 1 : (left ? 9 : -9) + sway * 2;
  const tiltX = layout === "strip" && !vertical ? 4 + sway * 0.8 : sway * 0.5;
  const worldT = `translateZ(${f2((1 - inK) * -260 + out * -300)}px) rotateY(${f2(layout === "strip" ? sway * 1.2 : tiltY)}deg) rotateX(${f2(tiltX)}deg)`;
  const worldO = `${x + W / 2}px ${y + H / 2}px`;

  if (layout === "door") {
    // 前一份绕外侧的边打开,没有分界线,边本身就是那条线。人一侧永远不被挡
    const hingeRight = !left && !vertical;
    const hingeX = hingeRight ? W : 0;
    const open = sweep;
    // 开过 90 度就翻到画面外侧,背面不显示:后一份完整露出,人这边始终不被挡
    const deg = open * 104 * (hingeRight ? 1 : -1);
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1500} origin={`${f2(x + hingeX)}px ${y + H / 2}px`}>
        {plate}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, transformOrigin: worldO, transform: worldT }}>
          {titleNode}
          <div {...m.drag} style={{ ...frameBox, transformStyle: "preserve-3d", opacity: f2(inK * (1 - out)), pointerEvents: "auto" }}>
            <div style={{ position: "absolute", inset: 0, overflow: "hidden", ...shapeCss(shape) }}>{face(params.nameB, params.valueB, B, params.imgB, faceB, false)}</div>
            <div style={{ position: "absolute", inset: 0, overflow: "hidden", ...shapeCss(shape), backfaceVisibility: "hidden", transformOrigin: `${hingeX}px 50%`, transform: `rotateY(${f2(deg)}deg)`, boxShadow: `0 30px 70px rgba(0,0,0,${f2(0.4 * open)})` }}>
              {face(params.nameA, params.valueA, A, params.imgA, faceA, false)}
              <div style={{ position: "absolute", inset: 0, background: `rgba(0,0,0,${f2(0.28 * open)})` }} />
            </div>
            <div style={{ position: "absolute", left: hingeX - 1.5, width: 3, top: -14, bottom: -14, background: c.pop, transformOrigin: "50% 0", transform: `scaleY(${f2(inK)})` }} />
            {hasImg && <ProGrip p="win" />}
          </div>
          {verdictNode}
        </div>
      </ProField>
    );
  }

  // 两份叠在一起,前一份按分界线裁掉。线两头各出一小截,像卡在窗框上滑
  const seamX = seam * W;
  const openH = (1 - inK) * 50;
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1500} origin={`${left ? 15 : 85}% 50%`}>
      {plate}
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, transformOrigin: worldO, transform: worldT }}>
        {titleNode}
        <div {...m.drag} style={{ ...frameBox, opacity: f2((1 - out) * cl(t / 0.25)), pointerEvents: "auto" }}>
          <div style={{ position: "absolute", inset: 0, overflow: "hidden", ...shapeCss(shape), clipPath: `inset(${f2(openH)}% 0 ${f2(openH)}% 0)`, boxShadow: "0 30px 70px rgba(0,0,0,.34)" }}>
            {face(params.nameB, params.valueB, B, params.imgB, faceB, true)}
            <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 ${f2((1 - seam) * 100)}% 0 0)` }}>
              {face(params.nameA, params.valueA, A, params.imgA, faceA, false)}
            </div>
          </div>
          <div style={{ position: "absolute", left: seamX - 1.5, width: 3, top: -16, bottom: -16, background: c.pop, opacity: f2(inK), transform: `translateZ(14px) scaleY(${f2(inK)})` }} />
          {hasImg && <ProGrip p="win" />}
        </div>
        {verdictNode}
      </div>
    </ProField>
  );
}

export const proWipeDef: EffectDef<ProWipeParams> = {
  id: "pro-wipe",
  fn: "versus",
  addedAt: "2026-11-01",
  name: "ProWipe",
  description: "前后对比 · 分界线缓慢滑过两份内容,放图放视频都行,没素材时要点行行原地换掉;可做竖窗、胸前宽条、开门",
  tags: ["生长描画", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { pointsA: "只写合理期限|违约责任没写|争议怎么解决没提", pointsB: "写明三十日内|违约金比例写清|约定解决争议的方式" },
  defaults: {
    side: "right",
    nameA: "修改前",
    nameB: "修改后",
    title: "",
    pointsA: "",
    pointsB: "",
    valueA: "",
    valueB: "",
    verdict: "",
    imgA: "",
    imgB: "",
    rest: 0,
    wipeAt: 0,
    wipeDur: 0,
    ...frameDefaults("win"),
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "竖窗", value: "window" }, { label: "胸前宽条", value: "strip" }, { label: "开门", value: "door" }]),
    SIDE_CONTROL,
    { key: "nameA", label: "前一份的名字", type: "text" },
    { key: "nameB", label: "后一份的名字", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "pointsA", label: "前一份的要点(用 | 隔开,最多 6 条)", type: "textarea", rows: 3 },
    { key: "pointsB", label: "后一份的要点(和上面一一对应)", type: "textarea", rows: 3 },
    { key: "valueA", label: "前一份的数值(可空)", type: "text" },
    { key: "valueB", label: "后一份的数值(可空)", type: "text" },
    { key: "verdict", label: "结论(可空,最后出现)", type: "text" },
    mediaControl("imgA", "前一份的图片或视频(可空)"),
    mediaControl("imgB", "后一份的图片或视频(可空)"),
    { key: "rest", label: "分界线最后停在哪(0 = 自动,放了素材停中间;开门版不用)", type: "range", min: 0, max: 100, step: 1, unit: "%" },
    { key: "wipeAt", label: "第几秒开始滑(0 = 自动)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "wipeDur", label: "滑几秒(0 = 自动)", type: "range", min: 0, max: 12, step: 0.1, unit: "s" },
    ...frameControls("win", "窗口"),
    ...OFFSET_CONTROLS,
  ],
  Component: ProWipe,
};

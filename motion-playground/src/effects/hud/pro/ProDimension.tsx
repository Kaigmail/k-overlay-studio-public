// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import { commonValues, parseCardNumber } from "../../cardNumber";
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { proTextW,
  NUM, ProField, ProLabel, ProPlate, SANS, SIDE_CONTROL, bandWash, cl, depth, eInOut, eOut, f2, mediaControl, prog, proControls, proDefaults, proItems, proPalette, sideWash, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProDimensionParams extends ProCommon {
  side: ProSide;
  /** 约定内容:画面上要标的地方(中心点、宽高,px,0 = 按版式自动);标注文字:每行 名称,尺寸 */
  targetX: number;
  targetY: number;
  targetW: number;
  targetH: number;
  text: string;
  /** 这张卡自己的:标题、小标题、底图 */
  title: string;
  label: string;
  note: string;
  img: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["room", "plan", "span"] as const;

type P2 = { x: number; y: number };

/** 拆「名称,尺寸」。尺寸里的数字会跟着标注线一起长 */
const parseDims = (s: string) => proItems(s.replace(/(\d),(\d{3})(?!\d)/g, "$1$2"), 3).map((row) => {
  const [a, b] = row;
  const value = b ?? a;
  const m = String(value).match(/-?\d+(\.\d+)?/);
  return { name: b === undefined ? "" : a, text: String(value), num: m ? Number(m[0]) : 0, has: !!m, dec: m?.[1] ? m[1].length - 1 : 0, pre: m ? String(value).slice(0, m.index) : "", post: m ? String(value).slice((m.index ?? 0) + m[0].length) : "" };
});
const dimText = (d: ReturnType<typeof parseDims>[number], e: number) => (d.has ? `${d.pre}${(d.num * e).toFixed(d.dec)}${d.post}` : d.text);

/**
 * 尺寸标注。标注线都从中点向两端展开,端头是建筑图的斜杠,数字跟着线长。
 * 三种图形:线框房间(按填的尺寸定比例,视角缓慢转动)/ 平铺在素材或画面上的两道标注 / 一道横跨画面的长标注。
 */
const DEMO_TEXT = "开间,3.6 米|进深,5.2 米|层高,2.9 米";

function ProDimension({ params, playToken }: EffectProps<ProDimensionParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-dimension", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const sub = (px: number) => Math.round(px * itemK);
  const title = params.title || "";
  const noteText = params.note || "";
  const dims = parseDims(params.text);
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 16 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const when = [1.3, 1.9, 2.5].map((x, i) => x + v.delay(i));
  const land = f2(when[Math.max(0, dims.length - 1)] + 0.8);
  const left = side === "left" && !vertical;
  const washSide = carrier === "plate" ? "none" : sideWash(carrier, c.wash, a, left ? "left" : "right", vertical);
  /** 这张卡是整幅舞台,底板单独摆在内容那块地方 */
  const plateAt = (box: CSSProperties) => carrier === "plate" && <div style={{ position: "absolute", ...box }}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>;
  const clampTo = (val: number, fallback: number, max: number) => (Number(val) > 0 ? Math.min(Number(val), max) : fallback);
  const autoX = vertical ? 540 : left ? 330 : 1600;
  const tx = clampTo(params.targetX, autoX, stage.w);
  const ty = clampTo(params.targetY, vertical ? (layout === "plan" ? 650 : 510) : 520, stage.h);
  const seg = (p: P2, q: P2, color: string, w: number, e = 1, key?: string | number) => (
    <line key={key} x1={p.x + (q.x - p.x) * (1 - e) * 0.5} y1={p.y + (q.y - p.y) * (1 - e) * 0.5} x2={q.x - (q.x - p.x) * (1 - e) * 0.5} y2={q.y - (q.y - p.y) * (1 - e) * 0.5} stroke={color} strokeWidth={w} />
  );
  /** 一道标注:线从中点向两端,端头斜杠,落定后才露;字在中点,带底色断开线 */
  const dimLine = (p: P2, q: P2, at: number, stroke: number, key: number) => {
    const e = eOut(prog(t, at, 0.8));
    if (e <= 0) return null;
    const end = cl((t - at - 0.45) / 0.25);
    const tick = (m: P2) => <line x1={m.x - 9} y1={m.y + 9} x2={m.x + 9} y2={m.y - 9} stroke={c.ink} strokeWidth={stroke + 0.5} opacity={f2(end)} />;
    return <g key={key}>{seg(p, q, c.ink, stroke, e)}{tick(p)}{tick(q)}</g>;
  };
  const tag = (d: ReturnType<typeof parseDims>[number], at: number, m: P2, px: number, center = true) => {
    const e = eOut(prog(t, at, 0.8));
    if (e <= 0) return null;
    return (
      <div style={{ position: "absolute", left: center ? Math.min(m.x, stage.w - 30 - proTextW(d.name || d.text, sub(px * 0.62)) / 2) : Math.min(m.x, stage.w - 30 - proTextW(d.name || d.text, sub(px * 0.62))), top: m.y, transform: center ? "translate(-50%,-50%)" : "translate(0,-50%)", whiteSpace: "nowrap", textAlign: "center", opacity: f2(cl((t - at) / 0.3) * (1 - out)), padding: "0 .4em" }}>
        {d.name && <div style={{ font: `400 ${sub(px * 0.62)}px/1.2 ${SANS}`, color: c.sub, textShadow: `0 0 12px rgb(${c.wash}),0 0 4px rgb(${c.wash})` }}>{d.name}</div>}
        <div style={{ font: `400 ${sub(px)}px/1.1 ${NUM}`, color: c.pop, fontVariantNumeric: "lining-nums tabular-nums", textShadow: `0 0 12px rgb(${c.wash}),0 0 4px rgb(${c.wash})` }}>{dimText(d, e)}</div>
      </div>
    );
  };
  const head = (align: "left" | "right" | "center", px: number) => (
    <>
      <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${sub(vertical ? 30 : 24)}px ${SANS}`} style={{ marginBottom: 8, textAlign: align, ...depth(t, 0.3, 0, out) }} />
      {title && <div style={{ font: `600 ${Math.round(px * titleK)}px/${f2(1.25 * v.lead)} ${titleFont(look)}`, textAlign: align, ...depth(t, 0.4, 0, out) }}>{title}</div>}
    </>
  );
  const note = (align: "left" | "right" | "center") => noteText && (
    <div style={{ font: `400 ${sub(vertical ? 30 : 24)}px ${SANS}`, color: c.acc, textAlign: align, marginTop: 8, whiteSpace: "nowrap", ...depth(t, when[0] + 1, 0, out, 0.85) }}>{noteText}</div>
  );
  const align = left ? "left" : "right";
  const headBox = vertical ? { left: 90, right: 90, top: 170 } : left ? { left: 70, width: 520, top: 110 } : { right: 70, width: 520, top: 110 };
  const world = (cx: number, cy: number) => ({ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, pointerEvents: "none" as const, transformOrigin: `${cx}px ${cy}px`, transform: `translateZ(${f2(out * -300)}px)` });

  if (layout === "span") {
    // 一道长标注横跨画面,两端的引出线竖着立起来
    const W = clampTo(params.targetW, vertical ? 900 : 1500, stage.w);
    const y = Number(params.targetY) > 0 ? Math.min(Number(params.targetY), stage.h) : vertical ? 700 : 900;
    const cx = Number(params.targetX) > 0 ? Math.min(Number(params.targetX), stage.w) : stage.w / 2;
    const p = { x: cx - W / 2, y };
    const q = { x: cx + W / 2, y };
    const rise = (vertical ? 170 : 70) * eOut(prog(t, 0.3, 0.7));
    const d = dims[0] ?? { name: "", text: "", num: 0, has: false, dec: 0, pre: "", post: "" };
    const rest = dims.slice(1);
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? "none" : bandWash(c.wash, a, vertical)} perspective={1400} origin={vertical ? "50% 30%" : "50% 80%"}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ ...world(cx, y), transform: `translateZ(${f2(out * -280)}px) rotateX(${f2(sway * 2)}deg) rotateY(${f2(sway * 3)}deg)` }}>
          {plateAt(vertical ? { left: 60, right: 60, top: 180, height: 640 } : { left: cx - W / 2 - 20, width: W + 40, top: y - 80, height: 180 })}
          <div style={{ position: "absolute", pointerEvents: "auto", ...(vertical ? { left: 90, right: 90, top: 170 } : { left: cx - W / 2, top: y + 50 }) }}>{head("left", vertical ? 62 : 36)}{note("left")}</div>
          <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: f2(1 - out) }}>
            {seg({ x: p.x, y: y - rise }, { x: p.x, y: y + 16 }, c.acc, 1.5)}
            {seg({ x: q.x, y: y - rise }, { x: q.x, y: y + 16 }, c.acc, 1.5)}
            {dimLine(p, q, 0.7, 2.5, 0)}
          </svg>
          {tag(d, 0.7, { x: cx, y }, vertical ? 88 : 70)}
          {rest.map((r, i) => (
            <div key={i} style={{ position: "absolute", top: y + (vertical ? 80 : 56), left: i ? Math.min(cx + 40, stage.w - 30 - 11 * sub(vertical ? 30 : 28)) : cx - 40, transform: i ? undefined : "translateX(-100%)", whiteSpace: "nowrap", font: `400 ${sub(vertical ? 30 : 28)}px ${SANS}`, color: c.sub, opacity: f2(cl((t - when[i + 1]) / 0.3) * (1 - out)) }}>{r.name} {dimText(r, eOut(prog(t, when[i + 1], 0.7)))}</div>
          ))}
        </div>
      </ProField>
    );
  }

  if (layout === "plan") {
    // 平铺在素材或画面上:四角定位,上边和侧边各一道标注。默认没素材时是一块细线框面
    const W = clampTo(params.targetW, vertical ? 720 : 480, stage.w);
    const H = clampTo(params.targetH, vertical ? 340 : 400, stage.h);
    const x0 = tx - W / 2;
    const y0 = ty - H / 2;
    const reveal = eInOut(prog(t, 0.4, 0.8));
    const off = vertical ? 50 : 42;
    const dimSide = left ? 1 : -1; // 侧边那道在靠人的另一侧,不贴脸
    const sx = left ? x0 + W + off : x0 - off;
    const d0 = dims[0];
    const d1 = dims[1];
    const corner = (x: number, y: number, dx: number, dy: number, key: number) => <path key={key} d={`M ${x + dx * 26} ${y} L ${x} ${y} L ${x} ${y + dy * 26}`} fill="none" stroke={c.ink} strokeWidth={2.5} opacity={f2(cl((t - 0.3) / 0.3))} />;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={washSide} perspective={1300} origin={`${tx}px ${ty}px`}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ ...world(tx, ty), transform: `translateZ(${f2(out * -300)}px) rotateX(${f2(sway * 2.2)}deg) rotateY(${f2(sway * 3.2 + (vertical ? 0 : left ? 7 : -7))}deg)` }}>
          {plateAt(vertical ? { left: 60, right: 60, top: 180, height: 640 } : left ? { left: 60, width: 660, top: 110, height: 830 } : { right: 60, width: 660, top: 110, height: 830 })}
          <div style={{ position: "absolute", pointerEvents: "auto", ...headBox }}>{head(vertical ? "left" : align, vertical ? 62 : 44)}</div>
          <div style={{ position: "absolute", left: x0, top: y0, width: W, height: H, overflow: "hidden", background: params.img ? "none" : `rgba(${c.wash},.42)`, clipPath: `inset(0 ${f2((1 - reveal) * 100)}% 0 0)`, opacity: f2(1 - out) }}>
            {params.img && <MediaImg className="pro-media" src={params.img} tStart={params.__start ?? 0} />}
          </div>
          <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: f2(1 - out) }}>
            {!params.img && [1, 2].map((g) => seg({ x: x0, y: y0 + (g * H) / 3 }, { x: x0 + W, y: y0 + (g * H) / 3 }, c.line, 1, reveal, `h${g}`))}
            {!params.img && [1, 2, 3].map((g) => seg({ x: x0 + (g * W) / 4, y: y0 }, { x: x0 + (g * W) / 4, y: y0 + H }, c.line, 1, reveal, `v${g}`))}
            {corner(x0, y0, 1, 1, 0)}{corner(x0 + W, y0, -1, 1, 1)}{corner(x0, y0 + H, 1, -1, 2)}{corner(x0 + W, y0 + H, -1, -1, 3)}
            {d0 && seg({ x: x0, y: y0 - off - 12 }, { x: x0, y: y0 - 8 }, c.acc, 1.5, cl((t - when[0]) / 0.3))}
            {d0 && seg({ x: x0 + W, y: y0 - off - 12 }, { x: x0 + W, y: y0 - 8 }, c.acc, 1.5, cl((t - when[0]) / 0.3))}
            {d0 && dimLine({ x: x0, y: y0 - off }, { x: x0 + W, y: y0 - off }, when[0], 2, 0)}
            {d1 && seg({ x: sx + dimSide * 12, y: y0 }, { x: x0 + (left ? W + 8 : -8), y: y0 }, c.acc, 1.5, cl((t - when[1]) / 0.3))}
            {d1 && seg({ x: sx + dimSide * 12, y: y0 + H }, { x: x0 + (left ? W + 8 : -8), y: y0 + H }, c.acc, 1.5, cl((t - when[1]) / 0.3))}
            {d1 && dimLine({ x: sx, y: y0 }, { x: sx, y: y0 + H }, when[1], 2, 1)}
          </svg>
          {d0 && tag(d0, when[0], { x: tx, y: y0 - off }, vertical ? 64 : 50)}
          {d1 && tag(d1, when[1], { x: sx, y: ty }, vertical ? 64 : 50)}
          <div style={{ position: "absolute", pointerEvents: "auto", left: x0, width: W, top: y0 + H + 16 }}>
            {dims[2] && <div style={{ font: `400 ${sub(vertical ? 30 : 26)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(cl((t - when[2]) / 0.3) * (1 - out)) }}>{dims[2].name} {dimText(dims[2], eOut(prog(t, when[2], 0.7)))}</div>}
            {note("left")}
          </div>
        </div>
      </ProField>
    );
  }

  // 默认:一间线框房间,自己算投影,所以字始终是正的。比例按填的尺寸来,底面先画,墙后立
  // 尺寸单位不一样、换算不了时不按比例画(宁可给默认比例,不画错)
  const nums = commonValues(dims.map((d) => parseCardNumber(d.text))).map((n) => (n != null && n > 0 ? n : 0));
  const dW = nums[0] || 4;
  const dD = nums[1] || dW * 0.8;
  const dH = nums[2] || Math.min(dW, dD) * 0.72;
  const biggest = Math.max(dW, dD, dH);
  const unit = ((vertical ? 500 : 410) * (Number(params.targetW) > 0 ? Number(params.targetW) / 480 : 1)) / biggest;
  const yaw = ((-36 + eOut(prog(t, 0, 1.6)) * 8 + sway * 7) * Math.PI) / 180;
  const pitch = ((30 + sway * 1.5) * Math.PI) / 180;
  const focal = 1500;
  const rW = (dW * unit) / 2;
  const rD = (dD * unit) / 2;
  const rH = dH * unit;
  const P = (x: number, y: number, z: number): P2 => {
    const X = x * Math.cos(yaw) - z * Math.sin(yaw);
    const Z0 = x * Math.sin(yaw) + z * Math.cos(yaw);
    const Yc = y - rH * 0.42;
    const Y = Yc * Math.cos(pitch) - Z0 * Math.sin(pitch);
    const Z = Yc * Math.sin(pitch) + Z0 * Math.cos(pitch);
    const s = focal / (focal + Z);
    return { x: tx + X * s, y: ty - Y * s };
  };
  const floor = eOut(prog(t, 0.35, 0.8));
  const up = eOut(prog(t, 0.85, 0.8));
  const roofOn = cl((t - 1.35) / 0.4);
  const corners: [number, number][] = [[-rW, rD], [rW, rD], [rW, -rD], [-rW, -rD]];
  const gridN = 4;
  const gapOut = (vertical ? 64 : 46) / 1;
  const d0 = dims[0];
  const d1 = dims[1];
  const d2 = dims[2];
  // 标注贴在外面:开间在前沿,进深在右沿(靠人一侧换到左沿),层高在最外的立柱
  const dpSide = left ? 1 : -1;
  const w0 = P(-rW, 0, rD + gapOut);
  const w1 = P(rW, 0, rD + gapOut);
  const dp0 = P(dpSide * (rW + gapOut), 0, rD);
  const dp1 = P(dpSide * (rW + gapOut), 0, -rD);
  const hx = -dpSide;
  const h0 = P(hx * (rW + gapOut * 0.8), 0, rD);
  const h1 = P(hx * (rW + gapOut * 0.8), rH * up, rD);
  const mid = (a1: P2, b1: P2): P2 => ({ x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 });
  const px = vertical ? 58 : 44;
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={washSide} perspective={1400}>
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={world(tx, ty)}>
        {plateAt(vertical ? { left: 60, right: 60, top: 180, height: 640 } : left ? { left: 40, width: 640, top: 130, height: 830 } : { right: 40, width: 640, top: 130, height: 830 })}
        <div style={{ position: "absolute", pointerEvents: "auto", ...headBox }}>{head(vertical ? "left" : align, vertical ? 62 : 44)}</div>
        <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: f2(1 - out) }}>
          <polygon points={corners.map(([x, z]) => { const p = P(x, 0, z); return `${p.x},${p.y}`; }).join(" ")} fill={c.acc} opacity={f2(0.12 * floor)} />
          {/* 底面格子:先长出来,给房间一个地面 */}
          {Array.from({ length: gridN - 1 }, (_, g) => {
            const f = ((g + 1) / gridN) * 2 - 1;
            return <g key={g}>{seg(P(-rW, 0, f * rD), P(rW, 0, f * rD), c.line, 1, floor)}{seg(P(f * rW, 0, -rD), P(f * rW, 0, rD), c.line, 1, floor)}</g>;
          })}
          {corners.map(([x, z], i) => {
            const [nx, nz] = corners[(i + 1) % 4];
            return <g key={i}>
              {seg(P(x, 0, z), P(nx, 0, nz), c.ink, 2.5, floor)}
              {up > 0 && <line x1={P(x, 0, z).x} y1={P(x, 0, z).y} x2={P(x, rH * up, z).x} y2={P(x, rH * up, z).y} stroke={i < 2 ? c.sub : c.line} strokeWidth={1.5} />}
              {roofOn > 0 && <line x1={P(x, rH, z).x} y1={P(x, rH, z).y} x2={P(nx, rH, nz).x} y2={P(nx, rH, nz).y} stroke={c.line} strokeWidth={1.5} opacity={f2(roofOn)} />}
            </g>;
          })}
          {d0 && dimLine(w0, w1, when[0], 2, 0)}
          {d1 && dimLine(dp0, dp1, when[1], 2, 1)}
          {d2 && dimLine(h0, h1, when[2], 2, 2)}
        </svg>
        {d0 && tag(d0, when[0], { x: mid(w0, w1).x, y: mid(w0, w1).y + (vertical ? 46 : 38) }, px)}
        {d1 && tag(d1, when[1], { x: mid(dp0, dp1).x + (left ? 1 : -1) * (vertical ? 0 : 0), y: mid(dp0, dp1).y + (vertical ? 46 : 38) }, px)}
        {d2 && tag(d2, when[2], mid(h0, h1), px)}
        <div style={{ position: "absolute", pointerEvents: "auto", ...(vertical ? { left: 90, right: 90, top: 800 } : left ? { left: 70, width: 520, top: 880 } : { right: 70, width: 520, top: 880 }) }}>{note(vertical ? "left" : align)}</div>
      </div>
    </ProField>
  );
}

export const proDimensionDef: EffectDef<ProDimensionParams> = {
  id: "pro-dimension",
  fn: "pointer",
  addedAt: "2026-11-01",
  name: "ProDimension",
  description: "尺寸标注 · 线框房间按尺寸定比例,视角缓慢转动,标注线从中点向两端展开;也可平铺在素材上,或一道横跨画面的长标注",
  tags: ["生长描画", "滚动计数", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { text: DEMO_TEXT, title: "这间房有多大", note: "示例尺寸，请换成你的真实数据" },
  defaults: {
    side: "left",
    targetX: 0,
    targetY: 0,
    targetW: 0,
    targetH: 0,
    text: "",
    title: "",
    label: "",
    note: "",
    img: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "线框房间", value: "room" }, { label: "平铺在素材上", value: "plan" }, { label: "横跨画面的长标注", value: "span" }]),
    SIDE_CONTROL,
    { key: "text", label: "标注(名称,尺寸 用 | 隔开,最多 3 道)", type: "textarea", rows: 3 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "note", label: "提示小字(可空)", type: "text" },
    mediaControl("img", "底图(平铺版式用,可空)"),
    { key: "targetX", label: "标在哪里 · 横向(0 = 自动)", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    { key: "targetY", label: "标在哪里 · 纵向(0 = 自动)", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    { key: "targetW", label: "标注宽度(0 = 自动)", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    { key: "targetH", label: "标注高度(0 = 自动)", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProDimension,
};

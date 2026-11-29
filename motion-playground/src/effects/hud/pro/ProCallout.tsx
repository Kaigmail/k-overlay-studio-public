// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProField, ProPlate, SANS, SIDE_CONTROL, cl, eIn, eInOut, eOut, eSoft, f2, frameControls, frameDefaults, frameGeom, prog, proControls, proDefaults, proFlow, proPalette, proTextW, spotWash, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProCalloutParams extends ProCommon {
  side: ProSide;
  /** 约定内容:画面上要指的地方(中心点、宽高,px,留空 = 按版式自动);说明:第一行大字,| 后面是小字 */
  targetX: number;
  targetY: number;
  targetW: number;
  targetH: number;
  text: string;
  offsetX?: number;
  offsetY?: number;
  dotDX?: number; dotDY?: number; dotDW?: number;
  textDX?: number; textDY?: number; textDW?: number;
}

const LAYOUTS = ["elbow", "frame", "spot"] as const;
const num = (x: unknown) => Number(x) || 0;

/**
 * 细线引注:引线从要指的地方拉出,折一次,说明从线上升起来。指的点钉死不动,说明块缓慢漂,所以线一直在微微变角度。
 * 版式:一个点 / 四个角框出一块 / 整屏压暗只留一个圆。
 */
function ProCallout({ params, playToken }: EffectProps<ProCalloutParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-callout", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.7));
  const retract = eInOut(k.exit(0.6));
  const c = proPalette(carrier, look);
  const font = titleFont(look);
  const sideWant = (params.side ?? "right") === "right";
  const dot = frameGeom(params, "dot", 400);
  const tg = frameGeom(params, "text", 400);
  const W = stage.w;
  const autoX = vertical ? 340 : sideWant ? 1010 : 910;
  // 没人下沉时默认点在胸口下方、说明往下走;人下沉时上半屏是空的,点在头顶那块
  const tier = (params as { vTier?: string }).vTier;
  const sunk = vertical && !!tier && tier !== "still";
  const autoY = vertical ? (sunk ? 780 : 1200) : 870;
  const tx = (num(params.targetX) || autoX) + dot.dx;
  const ty = (num(params.targetY) || autoY) + dot.dy;
  const bw = num(params.targetW) || (layout === "frame" ? (vertical ? 420 : 420) : 0);
  const bh = num(params.targetH) || (layout === "frame" ? (vertical ? 240 : 220) : 0);
  const spotR = (num(params.targetW) || (vertical ? 240 : 280)) / 2;

  // 说明放哪边:照选的边,贴边放不下就翻过去
  let toRight = vertical ? tx < W / 2 : sideWant;
  if (toRight && W - tx < 520) toRight = false;
  if (!toRight && tx < 520) toRight = true;
  // 横版点在人两侧时,说明留在同一侧,不翻到脸上
  const sideZone = vertical ? 0 : tx > 1250 ? 1 : tx < 670 ? -1 : 0;
  if (sideZone) toRight = sideZone > 0;
  const dir = toRight ? 1 : -1;
  // 说明默认往上走;往上正好进脸就往下(没写目标时不压脸,写了目标也一样)
  const core = vertical ? (sunk ? { y0: 915, y1: 1500 } : { y0: 420, y1: 1120 }) : { y0: 150, y1: 760 };
  const inFaceBand = (y: number) => y > core.y0 - 60 && y < core.y1;
  const riseGuess = vertical ? 150 : layout === "elbow" ? 210 : 170;
  // 横版说明往旁边走,落点已在脸外就不算压脸
  const coreX = vertical ? true : toRight ? tx + riseGuess * 1.3 < 1240 : tx - riseGuess * 1.3 > 680;
  const faceHit = coreX && inFaceBand(ty - riseGuess);
  const up = ty > (vertical ? 420 : 340) && !faceHit;
  const edgeX = layout === "frame" ? bw / 2 : layout === "spot" ? spotR * 0.72 : 0;
  const edgeY = layout === "frame" ? bh / 2 : layout === "spot" ? spotR * 0.72 : 0;
  const startX = tx + dir * edgeX;
  const startY = ty + (up ? -1 : 1) * edgeY;
  const rise = riseGuess;
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const drift = Math.cos((t / 11 + v.phase) * Math.PI * 2) * v.swayK;
  const ex = (sideZone > 0 ? 1290 : sideZone < 0 ? 630 : startX + dir * rise * (vertical ? 0.8 : 1.3)) + tg.dx + sway * 7;
  // 往下还在脸上时,一直走到脸下面
  const ey = (faceHit ? Math.min(stage.h - (vertical ? 240 : 340), Math.max(startY + rise, core.y1 + 20)) : startY + (up ? -1 : 1) * rise) + tg.dy + drift * 5;
  const room = Math.max(240, Math.min(vertical ? 620 : 600, toRight ? W - 60 - ex : ex - 60));

  const parts = String(params.text ?? "").split(/[|｜\n]/).map((s) => s.trim()).filter(Boolean);
  const head = proFlow(parts[0] ?? "", room - Math.round((vertical ? 66 : 60) * titleK), Math.round((vertical ? 66 : 60) * titleK), vertical ? 4 : 3, { strip: false, min: 0.55 });
  const rest = proFlow(parts.slice(1).join(" "), room - Math.round((vertical ? 36 : 32) * itemK), Math.round((vertical ? 36 : 32) * itemK), 4, { strip: false, min: 0.6 });
  const textW = Math.max(180, ...head.lines.map((l) => proTextW(l, head.px)), ...rest.lines.map((l) => proTextW(l, rest.px)));
  const runW = parts.length ? Math.min(room, textW + 16) : 120;
  const endX = ex + dir * runW;
  const path = `M ${f2(startX)} ${f2(startY)} L ${f2(ex)} ${f2(ey)} H ${f2(endX)}`;

  const d = v.delay(1);
  const pin = eSoft(prog(t, 0.08 + d, 0.5));
  const lineAt = 0.4 + d;
  const textAt = 0.95 + d;
  const draw = eInOut(prog(t, lineAt, 0.65)) * (1 - retract);
  const ripple = prog(t, 0.45 + d, 0.8);
  const dim = eInOut(prog(t, 0.05, 0.6)) * (1 - out);
  const close = eIn(k.exit(0.5));
  const headH = head.lines.length * head.px * 1.28;
  const restH = rest.lines.length * rest.px * 1.5;
  const textX = toRight ? ex + 4 : ex - runW + 4;
  const washX = ((textX + runW / 2) / W) * 100;
  const washY = ((ey + (up ? -headH / 2 : (headH + restH) / 2)) / stage.h) * 100;
  const wash = carrier === "plate" ? "none"
    : !parts.length && layout !== "spot" ? "none"
    : layout === "spot"
      ? `radial-gradient(circle ${f2(spotR)}px at ${f2(tx)}px ${f2(ty)}px,rgba(${c.wash},0) 92%,rgba(${c.wash},${f2(0.58 * dim)}) 100%)`
      : spotWash(c.wash, dim * 0.9, washX, washY, (runW / W) * 100 * 0.78 + 3, ((headH + restH) / stage.h) * 100 * 1.0 + 8);
  const mask = (l: string, i: number, px: number, ww: string, ff: string, color: string, at: number, lead: number, fromBelow: boolean) => {
    const e = eOut(prog(t, at + i * 0.1, 0.55));
    return (
      <div key={i} className="pro-mask-line" style={{ font: `${ww} ${px}px/${lead} ${ff}`, color, textAlign: toRight ? "left" : "right" }}>
        <div style={{ transform: `translateY(${f2((1 - e) * (fromBelow ? 104 : -104) + retract * (fromBelow ? 104 : -104))}%)` }}>{l}</div>
      </div>
    );
  };
  const plateBox: CSSProperties = { position: "absolute", transformStyle: "preserve-3d", left: textX + 26, width: runW - 52, top: (up ? ey - headH : ey + 8) + 22, height: headH + restH - 26 };
  const ticks = () => {
    const open = eOut(prog(t, 0.1 + d, 0.6)) * (1 - close);
    const L = Math.min(bw, bh) * 0.24;
    const hx = (bw / 2) * open, hy = (bh / 2) * open;
    const seg = (sx: 1 | -1, sy: 1 | -1) => `M ${f2(tx + sx * hx - sx * L)} ${f2(ty + sy * hy)} H ${f2(tx + sx * hx)} V ${f2(ty + sy * hy - sy * L)}`;
    return <path d={[seg(-1, -1), seg(1, -1), seg(-1, 1), seg(1, 1)].join(" ")} fill="none" stroke={c.pop} strokeWidth={Math.max(2.5, v.rule + 1)} opacity={f2(cl(t / 0.2))} />;
  };
  return (
    <ProField vars={offsetVars(params)} land={f2(textAt + 0.7)} fill={c.wash} wash="none" perspective={1500} origin={`${f2((ex / W) * 100)}% ${f2((ey / stage.h) * 100)}%`}>
      {/* 托底算的是说明的位置,放在里层才跟着让位一起走,不会留一团暗在原地 */}
      {wash !== "none" && <div style={{ position: "absolute", inset: 0, pointerEvents: "none", backgroundImage: wash }} />}
      {carrier === "plate" && parts.length > 0 && <div style={plateBox}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>}
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: W, height: stage.h, color: c.ink, transformStyle: "preserve-3d" }}>
        <svg width={W} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
          <path d={path} fill="none" stroke={c.pop} strokeWidth={Math.max(2, v.rule)} pathLength={1} strokeDasharray={`${f2(draw)} 1`} />
          {layout === "elbow" && (
            <g opacity={f2(cl(t / 0.15) * (1 - close))}>
              <circle cx={tx} cy={ty} r={f2(46 * eOut(ripple))} fill="none" stroke={c.acc} strokeWidth={1.5} opacity={f2((1 - ripple) * 0.9)} />
              <circle cx={tx} cy={ty} r={f2(19 * pin)} fill="none" stroke={c.pop} strokeWidth={2.5} />
              <circle cx={tx} cy={ty} r={f2(7 * pin)} fill={c.pop} />
            </g>
          )}
          {layout === "frame" && ticks()}
          {layout === "spot" && <circle cx={tx} cy={ty} r={f2(spotR * eOut(prog(t, 0.05 + d, 0.6)))} fill="none" stroke={c.pop} strokeWidth={2} opacity={f2(1 - close)} />}
        </svg>
        {/* 点本身能拖:留空的 target 从 0 起拖会跳,所以拖的是偏移量 */}
        <div {...dot.drag} title="拖动指示的位置" style={{ position: "absolute", left: tx - 34, top: ty - 34, width: 68, height: 68, cursor: "grab", pointerEvents: "auto" }} />
        <div {...tg.drag} title="拖动说明" style={{ position: "absolute", left: textX, width: runW, top: up ? ey - headH - 4 : ey + 8, transformStyle: "preserve-3d", cursor: "grab", pointerEvents: "auto", transformOrigin: `${toRight ? 0 : 100}% 100%`, transform: `rotateY(${f2(vertical ? 0 : dir * -6 + sway * 2)}deg) translateZ(${f2((1 - eOut(prog(t, textAt, 0.7))) * -160)}px)` }}>
          {head.lines.map((l, i) => mask(l, i, head.px, "600", font, c.ink, textAt, 1.28, true))}
          <div style={{ height: 12 }} />
          {rest.lines.map((l, i) => mask(l, i, rest.px, "400", SANS, c.sub, textAt + 0.3, 1.5, false))}
        </div>
      </div>
    </ProField>
  );
}

export const proCalloutDef: EffectDef<ProCalloutParams> = {
  id: "pro-callout",
  hideControls: ["dotDW",  "textDW"],
  fn: "pointer",
  addedAt: "2026-11-01",
  name: "ProCallout",
  description: "细线引注 · 引线从要指的地方拉出,折一次,说明从线上升起来;可做一个点、四角框出一块、压暗只留一个圆",
  tags: ["生长描画"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { text: "看这里|这里写一句说明" },
  defaults: {
    side: "right",
    targetX: 0,
    targetY: 0,
    targetW: 0,
    targetH: 0,
    text: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
    ...frameDefaults("dot", "text"),
  },
  controls: [
    ...proControls("carrier", [{ label: "指一个点", value: "elbow" }, { label: "四角框出一块", value: "frame" }, { label: "压暗只留一个圆", value: "spot" }]),
    SIDE_CONTROL,
    { key: "text", label: "说明(第一行大字,用 | 隔开后面是小字)", type: "textarea", rows: 3 },
    { key: "targetX", label: "指哪里 · 横向(0 = 自动)", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    { key: "targetY", label: "指哪里 · 纵向(0 = 自动)", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    { key: "targetW", label: "框或圆的宽度(0 = 自动)", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    { key: "targetH", label: "框的高度(0 = 自动)", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    ...frameControls("dot", "指示点"),
    ...frameControls("text", "说明"),
    ...OFFSET_CONTROLS,
  ],
  Component: ProCallout,
};

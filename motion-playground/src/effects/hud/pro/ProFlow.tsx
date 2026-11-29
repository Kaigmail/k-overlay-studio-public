// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProField, ProLabel, ProPlate, ProSpace, SANS, SIDE_CONTROL, bandWash, cl, depth, eInOut, eOut, f2, prog, proControls, proDefaults, proEvenPx, proItems, proPalette, proSpaceWidth, sideWash, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProFlowParams extends ProCommon {
  side: ProSide;
  /** 约定内容:问题(留空用第一项)、路线(名称,说明)、走哪条(从 1 数)、小字 */
  title: string;
  items: string;
  current: number;
  note: string;
  /** 这张卡自己的:小标题、第几秒做选择(念到时才走) */
  label: string;
  chooseAt: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["fork", "floor", "rail"] as const;

type P = [number, number];
/** 三次贝塞尔上取点:小圆点沿线走用 */
const bez = (a: P, b: P, c: P, d: P, u: number): P => {
  const m = 1 - u;
  const f = (i: 0 | 1) => m * m * m * a[i] + 3 * m * m * u * b[i] + 3 * m * u * u * c[i] + u * u * u * d[i];
  return [f(0), f(1)];
};
const curve = (a: P, d: P, horizontal: boolean): [P, P, P, P] =>
  horizontal
    ? [a, [(a[0] + d[0]) / 2, a[1]], [(a[0] + d[0]) / 2, d[1]], d]
    : [a, [a[0], (a[1] + d[1]) / 2], [d[0], (a[1] + d[1]) / 2], d];
const dPath = (q: [P, P, P, P]) => `M ${q[0].join(" ")} C ${q[1].join(" ")} ${q[2].join(" ")} ${q[3].join(" ")}`;

/**
 * 分支判断:一个小圆点沿主线走到岔口,停一下,选一条走过去;没走的路淡下去、往后退。
 * 版式:向下分叉 / 铺在地上伸向远处、镜头跟着走 / 一根竖轨(竖版)或横向分流(横版)的通栏。
 */
function ProFlow({ params, playToken }: EffectProps<ProFlowParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-flow", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout: picked, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const hasTitle = !!(params.title ?? "").trim();
  const raw = proItems(params.items, hasTitle ? 3 : 4);
  const question = (params.title ?? "").trim() || raw[0]?.[0] || "";
  const listed = (hasTitle ? raw : raw.slice(1)).map(([name, ...rest]) => ({ name, desc: rest.join("，") }));
  const ways = listed.length ? listed : [{ name: "", desc: "" }]; // 只有问题时也有一条线走下去
  const layout = picked === "fork" && ways.length > 3 ? "floor" : picked; // 地面分叉放不下 4 路以上,退回逐路排开的版式
  const n = ways.length;
  const pick = Math.min(n - 1, Math.max(0, Math.round(Number(params.current) || 1) - 1));
  const sub = (px: number) => Math.round(px * itemK);
  const stemAt = 0.7 + v.delay(1);
  const atFork = stemAt + 0.55;
  const choose = Math.max(atFork + 0.25, Number(params.chooseAt) || atFork + 0.7);
  const branchK = eOut(prog(t, atFork - 0.05, 0.6)); // 岔路都先画出来
  const walk = eInOut(prog(t, choose, 0.8));
  const settled = eInOut(prog(t, choose + 0.25, 0.7));
  const land = f2(choose + 0.8);
  const front = carrier === "plate" ? 60 : 0;
  const a = eInOut(prog(t, 0.05, 0.8)) * (1 - out);
  const questionNode = (px: number) => (
    <div style={{ font: `600 ${Math.round(px * titleK)}px/${f2(1.25 * v.lead)} ${titleFont(look)}`, whiteSpace: "pre-line", ...depth(t, 0.3, front + 20, out) }}>{question}</div>
  );
  const label = <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${sub(vertical ? 30 : 24)}px ${SANS}`} style={{ marginBottom: 10, ...depth(t, 0.2, front, out) }} />;
  const noteNode = params.note && (
    <div style={{ font: `400 ${sub(layout === "floor" ? (vertical ? 42 : 36) : vertical ? 30 : 24)}px ${SANS}`, color: c.acc, marginTop: 22, ...depth(t, choose + 0.8, front, out, 0.85) }}>{params.note}</div>
  );
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;
  const stemPos = eInOut(prog(t, stemAt, 0.55));

  /** 线和小圆点:J 是岔口,stem 是主线,paths 是每条岔路 */
  const lines = (W: number, H: number, stem: [P, P, P, P], paths: [P, P, P, P][], z = 0, stemFade = 1) => {
    const dot = walk > 0 ? bez(...paths[pick], walk) : bez(...stem, stemPos);
    // 走到岔口前轻轻顿一下:圆点在岔口胀一点,表示在犹豫
    const r = 9 + 3 * Math.sin(cl((t - atFork) / Math.max(0.2, choose - atFork)) * Math.PI);
    return (
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transform: `translateZ(${z}px)`, opacity: f2(1 - out) }}>
        <path d={dPath(stem)} opacity={f2(stemFade)} fill="none" stroke={c.ink} strokeWidth={2.5} pathLength={1} strokeDasharray={`${f2(stemPos)} 1`} />
        {paths.map((q, i) => (
          <g key={i} opacity={f2(i === pick ? 1 : 1 - settled * 0.78)}>
            <path d={dPath(q)} fill="none" stroke={c.line} strokeWidth={2} pathLength={1} strokeDasharray={`${f2(branchK)} 1`} />
            {i === pick && <path d={dPath(q)} fill="none" stroke={c.pop} strokeWidth={5} pathLength={1} strokeDasharray={`${f2(walk)} 1`} />}
          </g>
        ))}
        {stemPos > 0 && <circle cx={dot[0]} cy={dot[1]} r={r} fill={walk >= 1 ? c.pop : c.ink} />}
      </svg>
    );
  };
  /** 一个去处:没选中的退后变淡,选中的往前 */
  const wayText = (w: { name: string; desc: string }, i: number, at: number, nameFont: number, descFont: number, align: "left" | "center" = "left", boxW = 360) => (
    <div style={{ textAlign: align, ...depth(t, at + i * 0.12, front + (i === pick ? settled * 50 : -settled * (carrier === "plate" ? 50 : 110)), out, i === pick ? 1 : 1 - settled * 0.72) }}>
      <div style={{ font: `600 ${proEvenPx(w.name, boxW, Math.round(nameFont * titleK), 2, 0.4)}px/1.25 ${titleFont(look)}`, color: i === pick && settled > 0.5 ? c.pop : c.sub }}>{w.name}</div>
      {w.desc && <div style={{ font: `400 ${proEvenPx(w.desc, boxW, sub(descFont), 3, 0.5)}px/1.35 ${SANS}`, color: c.sub, marginTop: 6 }}>{w.desc}</div>}
    </div>
  );

  if (layout === "floor") {
    // 路线铺在一块往后倒的地面上,字立在路的尽头。选定后整块地面朝观众挪,像顺着那条路走过去
    const tiltX = vertical ? 56 : 60;
    const W = vertical ? 900 : 620;
    const H = vertical ? 1000 : 1180;
    const start: P = [W / 2, H - (vertical ? 170 : 240)];
    const J: P = [W / 2, H - (vertical ? 400 : 520)];
    const ends = ways.map((_, i): P => [n === 1 ? W / 2 : W * (0.1 + (0.8 * i) / (n - 1)), vertical ? 180 : 170]);
    const stem = curve(start, J, false);
    const paths = ends.map((e) => curve(J, e, false));
    const travel = walk * (vertical ? 240 : 430);
    const shift = (W / 2 - ends[pick][0]) * walk * 0.7;
    const stand = (x: number, y: number, node: ReactNode, w = 460, hang = false) => (
      <div style={{ position: "absolute", left: x - w / 2, top: y, width: w, height: 0, transformStyle: "preserve-3d" }}>
        <div style={{ position: "absolute", left: 0, right: 0, ...(hang ? { top: 0, transformOrigin: "50% 0%" } : { bottom: 0, transformOrigin: "50% 100%" }), transform: `rotateX(${-tiltX}deg)`, transformStyle: "preserve-3d" }}>{node}</div>
      </div>
    );
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={sideWash(carrier === "plate" ? "scrim" : carrier, c.wash, a, side, vertical)} perspective={1100} origin={vertical ? "50% 22%" : side === "left" ? "17% 30%" : "83% 30%"}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ width: W, height: H, color: c.ink, ...(vertical ? { left: (stage.w - W) / 2, top: -220 } : { [side]: 40, bottom: 30 }), transformOrigin: "50% 100%", transform: `translateZ(${f2((1 - a) * -300)}px) rotateX(${tiltX}deg)` }}>
          <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `translate(${f2(shift)}px,${f2(travel)}px)` }}>
            {/* 几根很淡的横线:只为让人看出这是一块地面,走过去时它们会往回退 */}
            {[0.1, 0.24, 0.38, 0.52, 0.66, 0.8].map((y) => <div key={y} style={{ position: "absolute", left: 0, right: 0, top: `${y * 100}%`, height: 2, background: c.line, opacity: f2(0.55 * eOut(prog(t, 0.3 + y * 0.5, 0.6)) * (1 - out)) }} />)}
            {lines(W, H, stem, paths, 1, 1 - walk)}
            {stand(start[0], start[1] + 14, <div style={{ textAlign: "center", opacity: f2(1 - walk) }}>{questionNode(vertical ? 62 : 56)}{label}</div>, W, true)}
            {ways.map((w, i) => stand(ends[i][0], ends[i][1] - 18, <div style={{ opacity: f2(i === pick ? 1 : 1 - walk) }}>{wayText(w, i, atFork + 0.1, vertical ? 84 : 78, vertical ? 44 : 40, "center", (n > 2 ? 320 : 460) - 20)}{i === pick && noteNode}</div>, n > 2 ? 320 : 460))}
          </div>
        </div>
      </ProField>
    );
  }

  if (layout === "rail") {
    // 通栏分流:横版从左到右,问题在左;竖版是一根竖轨,岔路向右伸出
    if (vertical) {
      const W = stage.w - 200, step = n > 2 ? 140 : 190, H = 130 + n * step;
      const J: P = [24, 80];
      const ends = ways.map((_, i): P => [130, 180 + i * step]);
      const stem = curve([24, 0], J, false);
      const paths = ends.map((e) => curve(J, e, false));
      return (
        <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={land}>
          {plate}{label}<div style={{ marginBottom: 24, transformStyle: "preserve-3d" }}>{questionNode(66)}</div>
          <div style={{ position: "relative", width: W, height: H, transformStyle: "preserve-3d" }}>
            {lines(W, H, stem, paths, front)}
            {ways.map((w, i) => (
              <div key={i} style={{ position: "absolute", left: 164, top: ends[i][1] - 44, right: 0, transformStyle: "preserve-3d" }}>{wayText(w, i, atFork + 0.1, 66, 38)}</div>
            ))}
          </div>
          {noteNode}
        </ProSpace>
      );
    }
    const W = stage.w - 220, H = n > 2 ? 330 : 270;
    const Qw = Math.min(600, W * 0.36);
    const J: P = [Qw + 150, H / 2];
    const ends = ways.map((_, i): P => [Qw + 340, n === 1 ? H / 2 : 30 + ((H - 60) * i) / (n - 1)]);
    const stem = curve([Qw + 10, H / 2], J, true);
    const paths = ends.map((e) => curve(J, e, true));
    const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? "none" : bandWash(c.wash, a, false)} perspective={1600} origin="50% 85%">
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 110, width: W, height: H, bottom: 80 - v.nudge, color: c.ink, transformOrigin: "50% 100%", transform: `translateY(${f2((1 - a) * 60)}px) rotateX(${f2(8 + sway)}deg) rotateY(${f2(sway * 1.4)}deg)` }}>
          {plate}
          <div style={{ position: "absolute", left: 0, width: Qw, top: 0, height: H, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-end", textAlign: "right", transformStyle: "preserve-3d" }}>{label}{questionNode(60)}</div>
          {lines(W, H, stem, paths, front)}
          {ways.map((w, i) => (
            <div key={i} style={{ position: "absolute", left: ends[i][0] + 26, top: ends[i][1], transform: "translateY(-50%)", transformStyle: "preserve-3d", whiteSpace: "nowrap", right: 0 }}>{wayText(w, i, atFork + 0.1, 56, 32)}</div>
          ))}
        </div>
      </ProField>
    );
  }

  const W = proSpaceWidth(carrier, stage.w, vertical);
  const H = vertical ? 300 : 230;
  const J: P = [W / 2, vertical ? 70 : 60];
  const ends = ways.map((_, i): P => [n === 1 ? W / 2 : (W * (i + 0.5)) / n, H]);
  const stem = curve([W / 2, 0], J, false);
  const paths = ends.map((e) => curve(J, e, false));
  return (
    <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={land}>
      {plate}
      {label}
      <div style={{ textAlign: "center", marginBottom: 20, transformStyle: "preserve-3d" }}>{questionNode(vertical ? 72 : 60)}</div>
      <div style={{ position: "relative", height: H, transformStyle: "preserve-3d" }}>{lines(W, H, stem, paths, front)}</div>
      <div style={{ display: "flex", marginTop: 22, transformStyle: "preserve-3d" }}>
        {ways.map((w, i) => (
          <div key={i} style={{ width: `${100 / n}%`, padding: "0 10px", boxSizing: "border-box", transformStyle: "preserve-3d" }}>{wayText(w, i, atFork + 0.1, vertical ? 62 : n > 2 ? 38 : 50, vertical ? 36 : 28, "center", W / n - 24)}</div>
        ))}
      </div>
      {noteNode}
    </ProSpace>
  );
}

export const proFlowDef: EffectDef<ProFlowParams> = {
  id: "pro-flow",
  fn: "steps",
  addedAt: "2026-11-01",
  name: "ProFlow",
  description: "分支判断 · 小圆点走到岔口停一下再选一条,没走的路淡下去;也可铺在地上伸向远处,或做成通栏",
  tags: ["生长描画", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "对方违约了怎么办" },
  defaults: {
    side: "left",
    title: "",
    items: "先协商,保留聊天记录|直接起诉,准备好证据",
    current: 1,
    note: "",
    label: "",
    chooseAt: 0,
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "向下分叉", value: "fork" }, { label: "铺在地上伸向远处", value: "floor" }, { label: "通栏分流", value: "rail" }]),
    SIDE_CONTROL,
    { key: "title", label: "问题(留空用第一行)", type: "text" },
    { key: "items", label: "路线(名称,说明 用 | 隔开,最多 3 条)", type: "textarea", rows: 3 },
    { key: "current", label: "走第几条", type: "range", min: 1, max: 3, step: 1 },
    { key: "chooseAt", label: "第几秒做选择(0 = 自动)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "note", label: "提示小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProFlow,
};

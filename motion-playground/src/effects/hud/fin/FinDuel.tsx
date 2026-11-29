import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_LOW_H, FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinDim, FinOverlay, cl, eCam, eOut, f2, finDrag, finFit, finFitLines, finOverlayControls, mix, prog, useLinKit, type FinKit, finCap,
} from "./kit";
import { compareCardNumbers } from "../../cardNumber";

export interface FinDuelParams {
  nameA: string;
  nameB: string;
  title: string;
  pointsA: string;
  pointsB: string;
  valueA: string;
  valueB: string;
  verdict: string;
  /** 约定外:赢家,留空看数值大小 */
  winner: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Side { name: string; points: string[]; value: string; win: boolean; lose: boolean }
interface Ctx { kit: FinKit; A: Side; B: Side; title: string; verdict: string; lift: number; liftAt: number; out: number; pw: number; xL: number; xR: number }

const split = (s: unknown) => String(s ?? "").split(/\n|[|｜]/).map((x) => x.trim()).filter(Boolean);
const capText = (list: string[], max: number) => finCap(list, max, (text) => text);

/** 人在中间,只压两边 */
function Edges({ kit, opacity }: { kit: FinKit; opacity: number }) {
  const { W, H, V } = kit;
  const st: CSSProperties = V
    ? { left: 0, width: W, top: 1130, height: H - 1130, background: "linear-gradient(to top,rgba(5,6,9,.5) 62%,rgba(5,6,9,.26) 82%,transparent)" }
    : { inset: 0, background: "linear-gradient(90deg,rgba(5,6,9,.62),rgba(5,6,9,.4) 20%,transparent 35%,transparent 65%,rgba(5,6,9,.4) 80%,rgba(5,6,9,.62))" };
  return <FinDim kit={kit}><div className="fin-scrim" style={{ ...st, opacity: f2(opacity), transform: `translate(${-kit.ox}px,${-kit.oy}px)` }} /></FinDim>;
}

/** 竖版可拖块只框住内容那一段,同屏让位按实际大小算,不会把整屏当成一块缩得看不清。里面的坐标还是整屏的 */
function Band({ kit, top, bottom, children }: { kit: FinKit; top: number; bottom: number; children: ReactNode }) {
  const { V, W, H } = kit;
  const y = V ? top : 0;
  return (
    <div className="fin-drag" {...finDrag} style={{ left: 0, top: y, width: W, height: V ? bottom - top : H }}>
      <div style={{ position: "absolute", left: 0, top: -y, width: W, height: H }}>{children}</div>
    </div>
  );
}

function Verdict({ kit, text, at, out, y }: { kit: FinKit; text: string; at: number; out: number; y: number }) {
  if (!text) return null;
  const { t, W, V } = kit;
  const k = eOut(prog(t, at, 0.6));
  const { px, lines } = finFitLines(text, kit.title(V ? 44 : 40), V ? W - 160 : W * 0.34, 0.06, 2);
  return (
    <div style={{ position: "absolute", left: 0, width: W, top: y - lines.length * px * 1.3, textAlign: "center", whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(cl((t - at) / 0.3) * (1 - out)), transform: `translateY(${f2((1 - k) * 22)}px)` }}>
      {lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${px}px/${f2(px * 1.3)}px ${kit.sans}`, letterSpacing: ".06em", color: kit.ink }}>{l}</div>)}
    </div>
  );
}

/** 版式一 · 对立面板:两块面板分在人的两边,都朝人的方向斜着,像两扇开着的门;赢的一边抬起变亮,输的压暗后退 */
function Doors({ kit, A, B, title, verdict, lift, liftAt, out, pw, xL, xR }: Ctx) {
  const { t, V, H, W } = kit;
  const padY = V ? 26 : 34;
  // 面板高度跟内容走,不留一大片空底
  const need = (s: Side) => padY * 2 + (V ? 74 : 82) + 28 + (s.value ? (V ? 100 : 112) : 0) + s.points.reduce((sum, p) => sum + 10 + finFitLines(p, kit.item(28), pw - padY * 2, 0, 2).lines.length * 38, 0);
  const h = Math.min(V ? 430 : 640, Math.max(need(A), need(B)));
  const y = V ? 1270 : (H - h) / 2 - 30; // 竖版大脸裁切:张嘴时下唇到 1207
  const one = (s: Side, x: number, dir: 1 | -1, at: number) => {
    const k = eOut(prog(t, at, 0.8));
    const u = lift * (s.win ? 1 : s.lose ? -1 : 0);
    const shut = eCam(cl(out * 1.5));
    const pad = V ? 26 : 34;
    return (
      <div key={dir} className="lin-3d" style={{ position: "absolute", left: x, top: y, width: pw, height: h, perspectiveOrigin: dir > 0 ? "100% 50%" : "0 50%" }}>
        <div data-fx-role="label" style={{
          ...kit.sheet(u > 0 ? 1 : 0), position: "absolute", inset: 0, boxSizing: "border-box", padding: pad, overflow: "hidden", transformOrigin: dir > 0 ? "0 50%" : "100% 50%",
          opacity: f2(cl((t - at) / 0.3) * mix(1, 0.78, cl(-u)) * (1 - out)),
          transform: `translateX(${f2((1 - k) * -dir * 140)}px) translateY(${f2(-u * 26)}px) translateZ(${f2(u * (V ? 14 : 46))}px) rotateY(${f2(dir * mix(V ? 18 : 40, V ? 3.5 : 15, k) + dir * shut * 40 + kit.sway(`d${dir}`, 0.8))}deg) rotateX(${f2(V ? 3 : 2)}deg)`,
        }}>
          <div style={{ font: `${kit.zhWeight} ${finFit(s.name, kit.title(V ? 44 : 50), pw - pad * 2, 0.08)}px/1.3 ${kit.sans}`, letterSpacing: ".08em", color: kit.ink, whiteSpace: "nowrap" }}>{s.name}</div>
          <div style={{ height: 2, width: `${f2(eCam(prog(t, at + 0.2, 0.6)) * 100)}%`, background: u > 0 ? kit.line : "rgba(245,240,228,.3)", margin: "12px 0 14px" }} />
          {s.value && <div style={{ font: `${kit.numWeight} ${finFit(s.value, kit.title(V ? 84 : 96), pw - pad * 2)}px/1.15 ${kit.num}`, color: u > 0 ? kit.hi : kit.ink, whiteSpace: "nowrap", opacity: f2(cl((t - at - 0.3) / 0.4)), textShadow: u > 0 ? `0 0 ${f2(u * 20)}px ${kit.hi}88` : undefined }}>{s.value}</div>}
          {s.points.map((p, i) => {
            const pa = cl((t - at - 0.45 - i * 0.28) / 0.35);
            const { px, lines } = finFitLines(p, kit.item(V ? 28 : 28), pw - pad * 2, 0, 2);
            return <div key={i} style={{ marginTop: 10, font: `400 ${px}px/1.36 ${kit.sans}`, color: "rgba(245,240,228,.86)", opacity: f2(pa), transform: `translateX(${f2((1 - pa) * 14)}px)`, whiteSpace: "nowrap" }}>{lines.map((l, j) => <div key={j}>{l}</div>)}</div>;
          })}
        </div>
      </div>
    );
  };
  return (
    <>
      <Edges kit={kit} opacity={0.86 * cl(t / 0.5) * (1 - out)} />
      <Band kit={kit} top={y - 56} bottom={y + h + 90}>
        {title && <div style={{ position: "absolute", left: 0, width: W, top: V ? y - 56 : y - 74, textAlign: V ? "center" : "left", paddingLeft: V ? 0 : xL, font: `${kit.zhWeight} ${kit.title(32)}px/48px ${kit.sans}`, letterSpacing: ".16em", color: kit.ink, whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(cl((t - 0.1) / 0.4) * (1 - out)) }}>{title}</div>}
        {one(A, xL, 1, 0.15)}
        {one(B, xR, -1, 0.45)}
        <Verdict kit={kit} text={verdict} at={liftAt + 0.2} out={out} y={V ? y + h + 80 : FIN_LOW_H} />
      </Band>
    </>
  );
}

/** 版式二 · 天平:一根金色横梁,中间让开人(只画两臂)。两边的名字和数字站在梁上,念完后横梁朝赢家一侧翘起,整组跟着动 */
function Beam({ kit, A, B, title, verdict, lift, liftAt, out, pw, xL, xR }: Ctx) {
  const { t, V, W } = kit;
  const by = V ? 1450 : 590; // 竖版:线上的字最高到 by-225,不碰下唇
  const L = V ? W - 120 : W - 2 * xL;
  const grow = eCam(prog(t, 0.05, 0.85)) * (1 - eCam(cl(out * 2 - 1)));
  const sign = A.win ? 1 : B.win ? -1 : 0;
  const deg = sign * lift * (V ? 3.4 : 3) * (1 - eCam(cl(out * 1.6))) + kit.sway("beam", 0.18);
  const dy = Math.sin((deg * Math.PI) / 180) * (L / 2) * 0.86;
  const group = (s: Side, x: number, align: "left" | "right", y: number, at: number) => {
    const k = eOut(prog(t, at, 0.7));
    const lose = s.lose ? lift : 0;
    const win = s.win ? lift : 0;
    return (
      <div key={align} style={{ position: "absolute", left: x, width: pw, top: by, textAlign: align, whiteSpace: "nowrap", textShadow: FIN_SHADOW, transform: `translateY(${f2(y)}px)`, opacity: f2(cl((t - at) / 0.3) * mix(1, 0.6, lose) * (1 - out)) }}>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 14, transform: `translateY(${f2((1 - k) * 30)}px)` }}>
          <div style={{ font: `${kit.zhWeight} ${finFit(s.name, kit.title(V ? 44 : 46), pw, 0.08)}px/1.25 ${kit.sans}`, letterSpacing: ".08em", color: kit.ink }}>{s.name}</div>
          {s.value && <div style={{ font: `${kit.numWeight} ${finFit(s.value, kit.title(V ? 104 : 118), pw)}px/1.1 ${kit.num}`, color: win > 0.5 ? kit.hi : kit.ink }}>{s.value}</div>}
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 16 }}>
          {capText(s.points, 3).map((p, i) => <div key={i} style={{ font: `400 ${finFit(p, kit.item(V ? 28 : 28), pw)}px/44px ${kit.sans}`, color: "rgba(245,240,228,.86)", opacity: f2(cl((t - at - 0.4 - i * 0.26) / 0.35)) }}>{p}</div>)}
        </div>
      </div>
    );
  };
  return (
    <>
      <Edges kit={kit} opacity={0.82 * cl(t / 0.5) * (1 - out)} />
      <Band kit={kit} top={by - 225} bottom={1730}>
        {title && <div style={{ position: "absolute", left: 0, width: W, top: V ? by - 70 : 150, paddingLeft: V ? 0 : xL, textAlign: V ? "center" : "left", font: `${kit.zhWeight} ${kit.title(32)}px ${kit.sans}`, letterSpacing: ".16em", color: kit.ink, whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(cl((t - 0.1) / 0.4) * (1 - out)) }}>{title}</div>}
        <div style={{
          position: "absolute", left: (W - L) / 2, width: L, top: by - 1.5, height: 3, background: V ? kit.line : `linear-gradient(90deg,${kit.line} 0,${kit.line} 22%,transparent 31%,transparent 69%,${kit.line} 78%,${kit.line})`,
          boxShadow: `0 0 12px ${kit.line}55`, transform: `rotate(${f2(deg)}deg) scaleX(${f2(grow)})`,
        }} />
        {V && <div style={{ position: "absolute", left: W / 2 - 10, top: by - 10, width: 20, height: 20, background: kit.line, transform: `rotate(45deg) scale(${f2(grow)})` }} />}
        {group(A, xL, "left", -dy, 0.25)}
        {group(B, xR, "right", dy, 0.5)}
        <Verdict kit={kit} text={verdict} at={liftAt + 0.2} out={out} y={V ? 1720 : FIN_LOW_H} />
      </Band>
    </>
  );
}

/** 版式三 · 镜像对读:两列字以中线为轴对称,一左一右交替念,念到的那行亮、有细线从中线方向伸出;最后比分落在底部 */
function Mirror({ kit, A, B, title, verdict, lift, liftAt, out, pw, xL, xR }: Ctx) {
  const { t, V, W, H } = kit;
  const nRows = Math.max(A.points.length, B.points.length);
  const seq = (col: number, i: number) => 0.7 + (i * 2 + col) * 0.42;
  const live = Math.floor((t - 0.7) / 0.42);
  const rowH = V ? 62 : 76;
  const headH = V ? 72 : 96;
  const hasVal = A.value || B.value;
  const blockH = headH + nRows * rowH + (hasVal ? (V ? 104 : 130) : 0);
  const y = V ? 1265 : (H - blockH) / 2 - 20;
  const col = (s: Side, x: number, c: 0 | 1): ReactNode => {
    // 横版贴外侧,那边压暗最重、离人也远;竖版贴中线
    const inner = (c === 0) === V ? "right" : "left";
    const k = eOut(prog(t, 0.1 + c * 0.2, 0.7));
    return (
      <div key={c} style={{ position: "absolute", left: x, width: pw, top: y, height: blockH, textAlign: inner, whiteSpace: "nowrap", textShadow: FIN_SHADOW }}>
        <div style={{ font: `${kit.zhWeight} ${finFit(s.name, kit.title(V ? 46 : 56), pw, 0.1)}px/${headH - 16}px ${kit.sans}`, letterSpacing: ".1em", color: kit.ink, opacity: f2(cl((t - 0.1 - c * 0.2) / 0.3) * (1 - out)), transform: `translateX(${f2((1 - k) * (c === 0 ? -40 : 40))}px) scale(${f2(1 + (s.win ? lift * 0.08 : 0))})`, transformOrigin: inner === "right" ? "100% 50%" : "0 50%" }}>{s.name}</div>
        <div style={{ position: "absolute", top: headH - 12, height: 2, width: `${f2(eCam(prog(t, 0.2, 0.7)) * (1 - out) * 100)}%`, [inner]: 0, background: s.win ? `linear-gradient(90deg,${kit.line},${kit.line})` : "rgba(245,240,228,.4)" } as CSSProperties} />
        {s.points.map((p, i) => {
          const at = seq(c, i);
          const on = live === i * 2 + c;
          const seen = cl((t - at) / 0.3);
          return <div key={i} style={{ position: "absolute", top: headH + i * rowH, height: rowH, left: 0, right: 0, font: `${on ? kit.zhWeight : 400} ${finFit(p, kit.item(V ? 32 : 32), pw - 6)}px/${rowH}px ${kit.sans}`, color: kit.ink, opacity: f2(seen * (on ? 1 : t > seq(1, nRows - 1) + 0.42 ? 0.86 : 0.56) * (1 - cl(out * 1.5 - i * 0.1))), transform: `translateY(${f2((1 - seen) * 14)}px)` }}>{p}</div>;
        })}
        {hasVal && <div style={{ position: "absolute", top: headH + nRows * rowH + 8, left: 0, right: 0, font: `${kit.numWeight} ${finFit(s.value || " ", kit.title(V ? 92 : 112), pw)}px/1.1 ${kit.num}`, color: s.win ? kit.hi : kit.ink, opacity: f2(cl((t - liftAt + 0.5) / 0.4) * (s.lose ? mix(1, 0.56, lift) : 1) * (1 - out)), textShadow: s.win ? `0 0 ${f2(lift * 24)}px ${kit.hi}77,${FIN_SHADOW}` : FIN_SHADOW }}>{s.value}</div>}
      </div>
    );
  };
  const axis = eCam(prog(t, 0.05, 0.7)) * (1 - eCam(cl(out * 2 - 1)));
  return (
    <>
      <Edges kit={kit} opacity={0.86 * cl(t / 0.5) * (1 - out)} />
      <Band kit={kit} top={y - 56} bottom={1740}>
        {title && <div style={{ position: "absolute", left: 0, width: W, top: y - 56, textAlign: V ? "center" : "left", paddingLeft: V ? 0 : xL, font: `${kit.zhWeight} ${kit.title(V ? 28 : 28)}px ${kit.sans}`, letterSpacing: ".22em", color: kit.line, whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(cl((t - 0.1) / 0.4) * (1 - out)) }}>{title}</div>}
        {V && <div style={{ position: "absolute", left: W / 2 - 1, width: 2, top: y, height: blockH * axis, background: kit.line, boxShadow: `0 0 10px ${kit.line}66` }} />}
        {col(A, xL, 0)}
        {col(B, xR, 1)}
        <Verdict kit={kit} text={verdict} at={liftAt + 0.2} out={out} y={V ? 1730 : FIN_LOW_H} />
      </Band>
    </>
  );
}

const LAYOUTS = ["doors", "beam", "mirror"] as const;

/** 两边对比:人站中间,两边各站一方,赢的一边抬起 */
function FinDuel({ params, playToken }: EffectProps<FinDuelParams>) {
  const kit = useLinKit(params, playToken);
  const { V, W, D } = kit;
  const cmp = compareCardNumbers(params.valueA, params.valueB);
  const picked = String(params.winner ?? "");
  const win = picked === "A" || picked === "B" ? picked : cmp && cmp.a !== cmp.b ? (cmp.a > cmp.b ? "A" : "B") : "";
  const A: Side = { name: String(params.nameA ?? ""), points: capText(split(params.pointsA), 4), value: String(params.valueA ?? ""), win: win === "A", lose: win === "B" };
  const B: Side = { name: String(params.nameB ?? ""), points: capText(split(params.pointsB), 4), value: String(params.valueB ?? ""), win: win === "B", lose: win === "A" };
  const n = Math.max(A.points.length, B.points.length);
  const want = 1.2 + n * 0.7;
  const liftAt = Number.isFinite(D) ? Math.min(want, Math.max(0.8, D - 2.2)) : want;
  const pw = V ? (W - 64 * 2 - 44) / 2 : Math.round(W * 0.275);
  const ctx: Ctx = { kit, A, B, title: String(params.title ?? ""), verdict: String(params.verdict ?? ""), lift: eCam(prog(kit.t, liftAt, 0.7)), liftAt, out: kit.out(0.65), pw, xL: V ? 64 : 72, xR: V ? W - 64 - pw : W - 72 - pw };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "doors" && <Doors {...ctx} />}
      {layout === "beam" && <Beam {...ctx} />}
      {layout === "mirror" && <Mirror {...ctx} />}
    </FinOverlay>
  );
}

export const finDuelDef: EffectDef<FinDuelParams> = {
  id: "fin-duel",
  hideControls: ["side",  "colorB"],
  addedAt: "2026-11-01",
  name: "FinDuel",
  description: "两边对比 · 人站中间不压脸:对立面板(两扇门朝人,赢的抬起)、天平(两臂横梁朝赢家翘)、镜像对读(两列交替念)三种版式",
  tags: ["逐条落位", "推近定格"],
  fn: "versus",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { nameA: "自建", nameB: "外包", title: "", pointsA: "", pointsB: "", valueA: "", valueB: "", verdict: "", winner: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { title: "怎么选", pointsA: "前期投入大|长期成本低", pointsB: "上线快|越用越贵", valueA: "62", valueB: "38" },
  controls: [
    { key: "nameA", label: "左边名字", type: "text" },
    { key: "nameB", label: "右边名字", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "pointsA", label: "左边要点(行用 | 隔开,可空)", type: "textarea", rows: 3 },
    { key: "pointsB", label: "右边要点(行用 | 隔开,可空)", type: "textarea", rows: 3 },
    { key: "valueA", label: "左边数值(可空)", type: "text" },
    { key: "valueB", label: "右边数值(可空)", type: "text" },
    { key: "verdict", label: "结论(可空)", type: "text" },
    { key: "winner", label: "赢家", type: "select", options: [{ label: "自动(数值大的)", value: "" }, { label: "左边", value: "A" }, { label: "右边", value: "B" }] },
    ...finOverlayControls([{ label: "对立面板", value: "doors" }, { label: "天平", value: "beam" }, { label: "镜像对读", value: "mirror" }]),
  ],
  Component: FinDuel,
};

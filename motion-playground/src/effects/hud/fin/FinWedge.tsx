import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eCam, eOut, f2, finFit, finFitLines, finPipAt, finShares, finStyleControls, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinWedgeParams {
  items: string;
  title: string;
  note: string;
  /** 方块上的大字(约定外),留空取标题或第一项的第一个字 */
  letter: string;
  camSrc?: string;
  [key: string]: unknown;
}

interface Part { name: string; pct: number; text: string; rest?: boolean }
interface Ctx { kit: FinKit; parts: Part[]; title: string; note: string; letter: string; out: number }

const LAYOUTS = ["block", "band", "shear"] as const;

/** 比例合起来超过 100 就按比例收,标的字也跟着算;不足 100 剩下的是没标字的本体 */
function partsOf(src: unknown): Part[] {
  const { rows, rest } = finShares(src);
  const list = rows.map((r) => ({ name: r.name, pct: r.pct, text: r.text }));
  return rest ? [...list, { name: "", pct: rest, text: "", rest: true }] : list;
}

const when = (i: number, n: number, D: number) => {
  const room = Number.isFinite(D) ? Math.max(1.4, D - 3.4) : 3;
  return 0.9 + (i * Math.min(0.6, room / Math.max(1, n)));
};

/** 右边或下边一排图例:大比例 + 名称,细线连回被切的那块 */
function Legend({ kit, parts, x, y, w, rowH, a, leave }: { kit: FinKit; parts: Part[]; x: number; y: (i: number) => number; w: number; rowH: number; a: (i: number) => number; leave: number }) {
  return (
    <>
      {parts.map((p, i) => {
        const pctPx = Math.min(kit.item(kit.V ? 88 : 110), rowH * 0.74);
        const pw = pctPx * 2.7;
        const size = finFit(p.name, Math.min(kit.item(kit.V ? 54 : 56), rowH * 0.5), w - pw - 14, 0.06);
        return (
          <div key={i} style={{ position: "absolute", left: x + leave * 80, top: y(i), width: w, height: rowH, display: "flex", alignItems: "center", gap: 14, whiteSpace: "nowrap", opacity: f2(a(i) * (1 - leave)) }}>
            <div style={{ flex: "none", width: pw, font: `${Math.max(kit.numWeight, 500)} ${f2(pctPx)}px ${kit.num}`, color: i === 0 ? kit.hi : kit.ink }}>{p.text}</div>
            <div style={{ font: `${kit.zhWeight} ${f2(size)}px ${kit.sans}`, letterSpacing: ".06em", color: kit.ink }}>{p.name}</div>
          </div>
        );
      })}
    </>
  );
}

function Head({ kit, title, note, x, y, w, a, lines = 2 }: { kit: FinKit; title: string; note: string; x: number; y: number; w: number; a: number; lines?: number }) {
  if (!title && !note) return null;
  const tf = title ? finFitLines(title, kit.title(kit.V ? 64 : 72), w, 0.1, lines) : null;
  const nf = note ? finFitLines(note, kit.item(kit.V ? 42 : 40), w, 0.08, Math.min(2, lines)) : null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: f2(a) }}>
      {tf && tf.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${tf.px}px/1.28 ${kit.sans}`, letterSpacing: ".1em", color: kit.ink, whiteSpace: "nowrap" }}>{l}</div>)}
      {nf && nf.lines.map((l, i) => <div key={i} style={{ font: `400 ${nf.px}px/1.5 ${kit.sans}`, letterSpacing: ".08em", color: "rgba(245,240,228,.7)", whiteSpace: "nowrap", marginTop: i ? 0 : 8 }}>{l}</div>)}
    </div>
  );
}

const shadeOf = (kit: FinKit, i: number, p: Part) => p.rest ? "#1b1c23" : i === 0 ? kit.line : i % 2 ? kit.a : kit.b;
const inkOf = (kit: FinKit, i: number, p: Part) => (!p.rest && i === 0 ? "#0b0c11" : kit.ink);

/** 方形周长上走 u(0~1),从上边中点顺时针。从中心连到周长,扇面面积正好和走过的周长成正比 */
function perim(u: number, S: number): [number, number] {
  const d = (((u % 1) + 1) % 1) * 4 * S;
  const off = (d + S / 2) % (4 * S);
  const side = Math.floor(off / S), e = off - side * S;
  return side === 0 ? [e, 0] : side === 1 ? [S, e] : side === 2 ? [S - e, S] : [0, S - e];
}

/** 版式一 · 楔块:一整块大字方块,角楔从中心切开;每块带着自己那部分字滑出去。退场时各块合回去,整块翻倒 */
function Block({ kit, parts, title, note, letter, out }: Ctx) {
  const { t, V, D } = kit;
  const S = V ? 700 : 790;
  const x0 = V ? 190 : 90, y0 = V ? 500 : 145;
  const n = parts.length;
  const stand = eCam(prog(t, 0, 0.7));
  const close = eCam(cl(out / 0.55));
  const fall = eCam(cl((out - 0.45) / 0.55));
  let acc = 0;
  const shapes = parts.map((p) => { const from = acc / 100; acc += p.pct; return { from, to: acc / 100 }; });
  const tilt = (1 - stand) * -30 + kit.sway("tl", 1.2);
  const lx = V ? 66 : 960, lw = V ? 950 : 560;
  const named = parts.filter((p) => !p.rest);
  const hasHead = !!(title || note);
  const headH = hasHead ? (V ? 0 : 290) : 0;
  const rowH = Math.min(V ? 80 : 130, ((V ? 330 : 780 - headH) / Math.max(1, named.length)));
  const ly = V ? y0 + S + 34 : (hasHead ? y0 + headH : y0 + (S - rowH * named.length) / 2);
  return (
    <>
      <div style={{ position: "absolute", left: x0, top: y0, width: S, height: S, perspective: 1600, opacity: f2(1 - cl((fall - 0.6) / 0.4)) }}>
        <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transformOrigin: "50% 100%", transform: `rotateX(${f2(fall * -92)}deg) rotateY(${f2(tilt)}deg) scale(${f2(mix(0.86, 1, stand))})` }}>
          {parts.map((p, i) => {
            const { from, to } = shapes[i];
            const pts: [number, number][] = [[S / 2, S / 2], perim(from, S)];
            for (let c = 0; c < 4; c++) { const u = (c + 0.5) / 4; if (u > from && u < to) pts.push(perim(u, S)); }
            pts.push(perim(to >= 1 ? 0.99999 : to, S));
            const mid = (from + to) / 2;
            const [mx, my] = perim(mid, S);
            const len = Math.hypot(mx - S / 2, my - S / 2) || 1;
            const cut = eCam(prog(t, when(i, n, D), 0.6)) * (1 - close);
            const push = p.rest ? 0 : mix(30, 62, cl((p.pct) / 50)) * cut;
            const pad = Math.round(S * 0.92);
            return (
              <div key={i} style={{ position: "absolute", left: 0, top: 0, width: S, height: S, clipPath: `polygon(${pts.map(([x, y]) => `${f2(x)}px ${f2(y)}px`).join(",")})`, background: `linear-gradient(135deg,${shadeOf(kit, i, p)},${shadeOf(kit, i, p)}cc)`, transform: `translate(${f2(((mx - S / 2) / len) * push)}px,${f2(((my - S / 2) / len) * push)}px) translateZ(${f2(cut * (p.rest ? 0 : 40))}px)`, overflow: "hidden" }}>
                <div data-audit-skip="" style={{ position: "absolute", left: 0, top: 0, width: S, height: S, display: "flex", alignItems: "center", justifyContent: "center", font: `900 ${pad}px/1 ${kit.num === undefined ? "" : kit.sans}`, color: inkOf(kit, i, p), opacity: p.rest ? 0.34 : 0.9 }}>{letter}</div>
              </div>
            );
          })}
        </div>
      </div>
      <Head kit={kit} title={title} note={note} x={V ? 66 : 960} y={V ? 240 : y0} w={V ? 650 : 560} a={eOut(prog(t, 0.3, 0.6)) * (1 - close)} />
      <Legend kit={kit} parts={named} x={lx} y={(i) => ly + i * rowH} w={lw} rowH={rowH} a={(i) => eOut(prog(t, when(i, n, D) + 0.25, 0.5))} leave={close} />
    </>
  );
}

/** 版式二 · 斜切长条:贯穿整屏一条色带,被几道斜刀切开,一块块错开;退场时从左到右一块块抽走 */
function Band({ kit, parts, title, note, out }: Ctx) {
  const { t, V, W, D } = kit;
  const n = parts.length;
  const L = V ? 1000 : 1440; // 主方向总长
  const T = V ? 860 : 570; // 另一方向厚度
  const skew = V ? 70 : 90;
  const g = 10;
  const x0 = V ? (W - T) / 2 : 90, y0 = V ? 520 : 290;
  let acc = 0;
  return (
    <>
      <Head kit={kit} title={title} note={note} x={V ? 66 : 90} y={V ? 240 : 60} w={V ? 650 : 1400} lines={V ? 2 : 1} a={eOut(prog(t, 0.3, 0.6)) * (1 - cl(out / 0.4))} />
      {parts.map((p, i) => {
        const len = (p.pct / 100) * (L - g * (n - 1));
        const a0 = acc;
        acc += len + g;
        const at = when(i, n, D) - 0.5;
        const inU = eCam(prog(t, at, 0.7));
        const exitU = eCam(cl((out - (i / n) * 0.5) / 0.5));
        const slip = (i % 2 ? 1 : -1) * (p.rest ? 0 : V ? 26 : 34) * inU;
        const off = (1 - inU) * (V ? W + 200 : 400) + exitU * (V ? W + 400 : -2200);
        const fill = shadeOf(kit, i, p), ink = inkOf(kit, i, p);
        const body = len + skew;
        const clip = V
          ? `polygon(0 ${skew}px,100% 0,100% calc(100% - ${skew}px),0 100%)`
          : `polygon(${skew}px 0,100% 0,calc(100% - ${skew}px) 100%,0 100%)`;
        const pos = V
          ? { left: x0 + slip + off, top: y0 + a0 - skew / 2, width: T, height: body }
          : { left: x0 + a0 - skew / 2, top: y0 + slip * 1.6 + (i % 2 ? 1 : -1) * (1 - inU) * 520, width: body, height: T };
        const pxN = p.rest ? 0 : Math.min(kit.item(V ? 130 : 150), V ? Math.max(30, len * 0.5) : Math.max(26, (len - 16) / 2.5));
        const nameSize = p.name ? (V ? finFit(p.name, kit.item(58), T - 380, 0.06) : Math.min(kit.item(64), (T - pxN - 90) / Math.max(1, Array.from(p.name).length) / 1.08, Math.max(26, len * 0.4))) : 0;
        return (
          <div key={i} style={{ position: "absolute", ...pos, clipPath: clip, background: `linear-gradient(${V ? 100 : 170}deg,${fill},${fill}c9)`, opacity: f2(cl(inU * 3) * (1 - cl((exitU - 0.8) / 0.2))) }}>
            {!p.rest && (V ? (
              <div style={{ position: "absolute", left: 40, right: 40, top: 0, bottom: 0, display: "flex", alignItems: "center", gap: 24, whiteSpace: "nowrap" }}>
                <span style={{ flex: "none", font: `${Math.max(kit.numWeight, 500)} ${f2(pxN)}px ${kit.num}`, color: ink }}>{p.text}</span>
                <span style={{ font: `${kit.zhWeight} ${f2(Math.min(nameSize, Math.max(24, len * 0.5)))}px ${kit.sans}`, letterSpacing: ".06em", color: ink }}>{p.name}</span>
              </div>
            ) : (
              <>
                <div style={{ position: "absolute", left: skew * 0.82, width: len, top: 30, textAlign: "center", font: `${Math.max(kit.numWeight, 500)} ${f2(pxN)}px ${kit.num}`, color: ink, whiteSpace: "nowrap" }}>{p.text}</div>
                <div style={{ position: "absolute", left: skew * 0.18, width: len, bottom: 30, display: "flex", justifyContent: "center" }}>
                  <span style={{ writingMode: len < 300 ? "vertical-rl" : undefined, font: `${kit.zhWeight} ${f2(len < 300 ? nameSize : finFit(p.name, kit.item(64), len - 40, 0.08))}px/1.1 ${kit.sans}`, letterSpacing: ".08em", color: ink, whiteSpace: "nowrap" }}>{p.name}</span>
                </div>
              </>
            ))}
          </div>
        );
      })}
    </>
  );
}

/** 版式三 · 错层立柱:一根立柱被斜刀切成几段,各段沿刀口滑开;右边图例对齐。退场时自上而下滑落出画 */
function Shear({ kit, parts, title, note, letter, out }: Ctx) {
  const { t, V, W, H, D } = kit;
  const n = parts.length;
  const cw = V ? 440 : 560;
  const y0 = V ? 500 : 90, TH = V ? 1040 : 900;
  const x0 = V ? 60 : 130;
  const skew = V ? 60 : 70;
  let acc = 0;
  const lx = x0 + cw + (V ? 60 : 110);
  const lw = (V ? W - 40 : 1530) - lx;
  const named = parts.filter((p) => !p.rest);
  const headH = (title ? (V ? 0 : 200) : 0) + (note && !title ? 90 : 0);
  const rowH = Math.min(V ? 150 : 150, (TH - headH) / Math.max(1, named.length));
  const lyTop = y0 + headH + (TH - headH - rowH * named.length) / 2;
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H }}>
        {parts.map((p, i) => {
          const h = (p.pct / 100) * TH;
          const a0 = acc;
          acc += h;
          const rise = eCam(prog(t, 0.05 + (n - i) * 0.05, 0.65));
          const cut = eCam(prog(t, when(i, n, D), 0.6));
          const drop = eCam(cl((out - (i / n) * 0.4) / 0.6));
          const fill = shadeOf(kit, i, p);
          const slip = p.rest ? 0 : (i % 2 ? 1 : -1) * cut * 26 + cut * 26;
          const dy = (1 - rise) * (H - y0) + drop * (H - y0 + 200);
          return (
            <div key={i} style={{ position: "absolute", left: x0 + slip, top: y0 + a0 + dy - skew / 2, width: cw, height: h + skew, clipPath: `polygon(0 ${i === 0 ? skew / 2 : skew}px,100% ${i === 0 ? skew / 2 : 0}px,100% calc(100% - ${i === n - 1 ? skew / 2 : skew}px),0 ${i === n - 1 ? "calc(100% - " + skew / 2 + "px)" : "100%"})`, background: `linear-gradient(90deg,${fill},${fill}b5 72%,${fill}e0)`, boxShadow: "inset 0 0 0 1px rgba(245,240,228,.1)", overflow: "hidden" }}>
              <div data-audit-skip="" style={{ position: "absolute", left: 0, top: -a0 + skew / 2, width: cw, height: TH, display: "flex", alignItems: "center", justifyContent: "center", font: `900 ${f2(Math.min(cw * 0.96, TH * 0.9))}px/1 ${kit.sans}`, color: inkOf(kit, i, p), opacity: p.rest ? 0.3 : 0.7 }}>{letter}</div>
            </div>
          );
        })}
      </div>
      <Head kit={kit} title={title} note={note} x={V ? 60 : lx} y={V ? 250 : y0} w={V ? 660 : lw} a={eOut(prog(t, 0.3, 0.6)) * (1 - cl(out / 0.4))} />
      <Legend kit={kit} parts={named} x={lx} y={(i) => lyTop + i * rowH} w={lw} rowH={rowH} a={(i) => eOut(prog(t, when(i, n, D) + 0.25, 0.5))} leave={cl(out / 0.5)} />
    </>
  );
}

function FinWedge({ params, playToken }: EffectProps<FinWedgeParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const parts = partsOf(params.items);
  // 有读不出数的项时面积是 0,长条和斜切放不下它的字,退回带图例的切块
  const layout = parts.some((p) => !p.rest && p.pct === 0) ? "block" : kit.layout(LAYOUTS);
  const title = String(params.title || "");
  const letter = Array.from(String(params.letter || title || parts[0]?.name || " "))[0];
  const ctx: Ctx = { kit, parts, title, note: String(params.note || ""), letter, out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(1)}>
        {layout === "block" && <Block {...ctx} />}
        {layout === "band" && <Band {...ctx} />}
        {layout === "shear" && <Shear {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finWedgeDef: EffectDef<FinWedgeParams> = {
  id: "fin-wedge",
  hideControls: ["panelShape"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinWedge",
  description: "切开的大块讲占比 · 楔块、斜切长条、错层立柱三种版式,切下的部分面积就是比例;人缩成小头像",
  tags: ["翻转轮换", "聚散飞行"],
  fn: "share",
  selfPosition: true,
  selfExit: true,
  vTier: "still",

  pipAt: finPipAt("right"),
  defaults: { items: "头部,62|腰部,28|尾部,10", title: "", note: "", letter: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { title: "利润都被谁拿走了" },
  controls: [
    { key: "items", label: "名称,百分比,每行一项(只讲一个比例就写一行)", type: "textarea", rows: 4 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    { key: "letter", label: "方块上的大字(可空,默认取标题第一个字)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "楔块", value: "block" }, { label: "斜切长条", value: "band" }, { label: "错层立柱", value: "shear" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinWedge,
};

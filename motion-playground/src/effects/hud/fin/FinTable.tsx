import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eCam, eOut, f2, finFit, finFitLines, finHash, finPipAt, finNumRows, finStyleControls, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinTableParams {
  items: string;
  title: string;
  unit: string;
  note: string;
  camSrc?: string;
  [key: string]: unknown;
}

interface Row { name: string; value: string; own: boolean; v: number; rank: number; lead: boolean }
interface Ctx { kit: FinKit; rows: Row[]; title: string; unit: string; note: string; pos: (i: number) => { p: number; u: number }; lift: number; out: number; done: number }

const LAYOUTS = ["board", "ruled", "tiles"] as const;

function rowsOf(src: unknown): Row[] {
  const list = finNumRows(src).map((r) => ({ name: r.label, value: r.raw, own: !!(r.num?.unit || r.num?.percent), v: r.v ?? Number.NaN })).filter((r) => r.name || r.value);
  const order = list.map((r, i) => ({ r, i })).sort((a, b) => (Number.isFinite(b.r.v) ? b.r.v : -Infinity) - (Number.isFinite(a.r.v) ? a.r.v : -Infinity) || a.i - b.i);
  // 能比的不足两行、或第一名并列时,谁都不算第一
  const known = list.filter((r) => Number.isFinite(r.v));
  const clear = list.length === 1 || (known.length >= 2 && known.filter((r) => r.v === order[0].r.v).length === 1);
  return list.map((r, i) => { const rank = order.findIndex((o) => o.i === i); return { ...r, rank, lead: clear && rank === 0 }; });
}

/** 开场次序:用填的次序;已经排好了就按随机码打乱一次,不然没得换 */
function startOrder(rows: Row[], seed: number): number[] {
  const given = rows.map((_, i) => i);
  if (rows.length < 2 || !rows.some((r) => r.lead) || rows.some((r, i) => r.rank !== i)) return given;
  return [...given].sort((a, b) => finHash(seed, `sh${a}`) - finHash(seed, `sh${b}`)).reduce((acc, x) => [...acc, x], [] as number[]);
}

/** 把开场次序一步步冒泡到正确名次,算出每行此刻的位置 p 和正在换位的进度 u */
function swapper(rows: Row[], seed: number, from: number, span: number) {
  const order0 = startOrder(rows, seed);
  // 打乱后仍碰巧排好时,强制换一下头两名
  const order = order0.every((r, i) => rows[r].rank === i) && order0.length > 1 && rows.some((r) => r.lead) ? [order0[1], order0[0], ...order0.slice(2)] : order0;
  const steps: { a: number; b: number; at: number }[] = [];
  const cur = [...order];
  const raw: [number, number][] = [];
  for (let i = 0; i < cur.length; i++) for (let k = 0; k + 1 < cur.length - i; k++) {
    if (rows[cur[k]].rank > rows[cur[k + 1]].rank) { raw.push([cur[k], cur[k + 1]]); [cur[k], cur[k + 1]] = [cur[k + 1], cur[k]]; }
  }
  const gap = raw.length ? span / raw.length : 0;
  raw.forEach(([a, b], i) => steps.push({ a, b, at: from + i * gap }));
  const dur = Math.min(0.55, gap * 1.7 || 0.5);
  const end = raw.length ? from + span + dur : from;
  return {
    end,
    pos: (t: number) => (i: number) => {
      let p = order.indexOf(i);
      let u = 0;
      for (const s of steps) {
        const e = eCam(prog(t, s.at, dur));
        if (s.a === i) { p += e; if (e > 0 && e < 1) u = Math.max(u, Math.sin(e * Math.PI)); }
        if (s.b === i) { p -= e; if (e > 0 && e < 1) u = Math.max(u, -Math.sin(e * Math.PI)); }
      }
      return { p, u };
    },
  };
}

function Head({ kit, title, note, x, y, w, a, align = "left" }: { kit: FinKit; title: string; note: string; x: number; y: number; w: number; a: number; align?: "left" | "center" }) {
  if (!title && !note) return null;
  const tf = title ? finFitLines(title, kit.title(kit.V ? 66 : 66), w, 0.12, kit.V ? 2 : 1) : null;
  const nf = note ? finFitLines(note, kit.item(kit.V ? 40 : 38), w, 0.08, 1) : null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align, opacity: f2(a) }}>
      {tf && tf.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${tf.px}px/1.25 ${kit.sans}`, letterSpacing: ".12em", color: kit.ink, whiteSpace: "nowrap" }}>{l}</div>)}
      {nf && nf.lines.map((l, i) => <div key={i} style={{ font: `400 ${nf.px}px/1.5 ${kit.sans}`, letterSpacing: ".08em", color: "rgba(245,240,228,.7)", whiteSpace: "nowrap" }}>{l}</div>)}
    </div>
  );
}
const NN = (n: number) => String(n + 1).padStart(2, "0");

/** 版式一 · 倾斜榜单:名次号钉在左边不动,行在倾斜的板上滑动换位,换位时抬起从上面越过;第一名升出板面。退场时自下而上一行行向后倒下 */
function Board({ kit, rows, title, unit, note, pos, lift, out }: Ctx) {
  const { t, V, W, H } = kit;
  const n = rows.length;
  const x0 = V ? 66 : 110, w = V ? 948 : 1370;
  const hasHead = !!(title || note);
  const top = V ? (hasHead ? 560 : 540) : (hasHead ? 230 : 110);
  const areaH = V ? 960 : (hasHead ? 780 : 860);
  const rowH = Math.min(V ? 210 : 190, areaH / Math.max(1, n));
  const px = Math.min(kit.item(V ? 80 : 88), rowH * 0.52);
  const ease = eCam(prog(t, 0, 0.8));
  return (
    <>
      <Head kit={kit} title={title} note={note} x={x0} y={V ? 250 : 60} w={V ? 650 : w} a={eOut(prog(t, 0.2, 0.6)) * (1 - cl(out / 0.4))} />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, perspective: 1800, perspectiveOrigin: `${x0 + w / 2}px ${top + areaH / 2}px` }}>
        <div style={{ position: "absolute", left: x0, top, width: w, height: rowH * n, transformStyle: "preserve-3d", transformOrigin: "50% 50%", transform: `rotateX(${f2(mix(26, V ? 7 : 9, ease))}deg) rotateY(${f2(mix(-20, V ? -5 : -9, ease) + kit.sway("ry", 0.6))}deg)` }}>
          {rows.map((_, s) => <div key={`s${s}`} style={{ position: "absolute", left: 0, width: rowH * 1.05, top: s * rowH, height: rowH - 8, display: "flex", alignItems: "center", font: `${Math.max(kit.numWeight, 500)} ${f2(px * 1.15)}px ${kit.num}`, color: s === 0 ? kit.hi : "rgba(245,240,228,.5)", opacity: f2(ease * (1 - cl(out / 0.5))) }}>{NN(s)}</div>)}
          {rows.map((r, i) => {
            const { p, u } = pos(i);
            const first = r.lead ? lift : 0;
            const backOrder = (n - 1 - r.rank) / Math.max(1, n);
            const fall = eCam(cl((out - backOrder * 0.5) / 0.5));
            const rowA = eOut(prog(t, 0.15 + i * 0.05, 0.5));
            const nameW = w - rowH * 1.15 - 340;
            const val = r.own || !r.value ? r.value : `${r.value}${unit}`;
            const vp = finFit(val, px, 320, 0.02);
            return (
              <div key={i} style={{ position: "absolute", left: rowH * 1.1, right: 0, top: p * rowH, height: rowH - 8, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 30px", whiteSpace: "nowrap", transformOrigin: "50% 100%", transform: `translateX(${f2(u * 34)}px) translateZ(${f2(Math.abs(u) * 40 * (u > 0 ? 1 : -0.4) + first * 70)}px) rotateX(${f2(fall * -94)}deg) scale(${f2(1 + first * 0.03)})`, opacity: f2(rowA * (1 - cl((fall - 0.6) / 0.4))), ...kit.sheet(first), background: first > 0.1 ? `linear-gradient(100deg,${kit.a},${kit.b})` : "linear-gradient(100deg,rgba(32,34,42,.92),rgba(14,15,20,.92))", zIndex: Math.round(Math.abs(u) * 10) + (r.lead ? 5 : 0) }}>
                <div style={{ font: `${kit.zhWeight} ${f2(finFit(r.name, px, nameW, 0.06))}px ${kit.sans}`, letterSpacing: ".06em", color: kit.ink }}>{r.name}</div>
                <div style={{ font: `${Math.max(kit.numWeight, 500)} ${f2(vp)}px ${kit.num}`, color: r.lead ? kit.hi : kit.ink }}>{val}</div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

/** 版式二 · 细线榜:没有底板,只有细线和大字。排好后第一行撑开成整屏最大的字,其他行被挤小。退场时线收回去,字跟着被线抹掉 */
function Ruled({ kit, rows, title, unit, note, pos, lift, out }: Ctx) {
  const { t, V, W } = kit;
  const n = rows.length;
  const x0 = V ? 66 : 110, w = V ? 948 : 1400;
  const hasHead = !!(title || note);
  const top = V ? 500 : hasHead ? 215 : 70;
  const areaH = V ? 1040 : hasHead ? 805 : 950;
  const big = Math.min(V ? 380 : 380, areaH * 0.46);
  const base = (areaH - big * lift) / Math.max(1, n - lift);
  const heightOf = (p: number) => base + Math.max(0, 1 - p) * (big - base) * lift;
  const yOf = (p: number) => {
    let y = 0;
    const k = Math.floor(p);
    for (let i = 0; i < k; i++) y += heightOf(i);
    return y + (p - k) * heightOf(k);
  };
  const lineOut = eCam(cl(out / 0.8));
  return (
    <>
      <Head kit={kit} title={title} note={note} x={x0} y={V ? 250 : 56} w={V ? 650 : w} a={eOut(prog(t, 0.2, 0.6)) * (1 - cl(out / 0.4))} />
      <div style={{ position: "absolute", left: x0, top, width: w, height: areaH, overflow: "hidden", clipPath: `inset(-20px ${f2(lineOut * 100)}% -20px 0)` }}>
        {rows.map((_, s) => {
          const grow = eCam(prog(t, 0.1 + s * 0.07, 0.7));
          return <div key={s} style={{ position: "absolute", left: 0, top: yOf(s), width: `${f2(grow * 100)}%`, height: s === 0 ? 3 : 1, background: s === 0 ? kit.line : "rgba(245,240,228,.3)" }} />;
        })}
        {rows.map((r, i) => {
          const { p, u } = pos(i);
          const h = heightOf(p);
          const first = r.lead ? lift : 0;
          const size = Math.min(kit.item(V ? 70 : 72), base * 0.5) + first * (big * (V ? 0.32 : 0.46) - Math.min(kit.item(V ? 70 : 72), base * 0.5));
          const val = r.own || !r.value ? r.value : `${r.value}${unit}`;
          const vw = V ? 350 : 460;
          const nameW = w - vw - (V ? 90 : 120);
          const a = eOut(prog(t, 0.25 + i * 0.06, 0.5));
          const vp = finFit(val, size * (first > 0.5 ? 1.15 : 1), vw, 0.02);
          return (
            <div key={i} style={{ position: "absolute", left: 0, right: 0, top: yOf(p), height: h, display: "flex", alignItems: "center", whiteSpace: "nowrap", transform: `translateX(${f2(u * 70)}px)`, opacity: f2(a) }}>
              <div style={{ flex: "none", width: V ? 90 : 120, font: `${kit.numWeight} ${f2(Math.min(44, base * 0.36))}px ${kit.num}`, color: first > 0.5 ? kit.hi : "rgba(245,240,228,.55)" }}>{NN(Math.round(p))}</div>
              <div style={{ flex: "1 1 0", minWidth: 0, font: `${Math.max(kit.zhWeight, first > 0.3 ? 700 : 500)} ${f2(finFit(r.name, size, nameW, 0.04))}px ${kit.sans}`, letterSpacing: ".04em", color: kit.ink }}>{r.name}</div>
              <div style={{ flex: "none", width: vw, textAlign: "right", font: `${Math.max(kit.numWeight, 400)} ${f2(vp)}px ${kit.num}`, color: first > 0.3 ? kit.hi : kit.ink }}>{val}</div>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: x0 + w * (1 - lineOut) - 2, top: top - 20, width: 3, height: areaH + 40, background: kit.line, boxShadow: `0 0 18px ${kit.line}`, opacity: f2(lineOut > 0 && lineOut < 1 ? 1 : 0) }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 0 }} />
    </>
  );
}

/** 版式三 · 竖牌:一排竖牌并肩站,换位时从对方头上跳过去;第一名抬高、换成实面。退场时一张张沉到地面以下 */
function Tiles({ kit, rows, title, unit, note, pos, lift, out }: Ctx) {
  const { t, V, H, W } = kit;
  const n = rows.length;
  const x0 = V ? 50 : 100, AW = V ? W - 100 : 1400;
  const gap = V ? 12 : 16;
  const tw = (AW - gap * (n - 1)) / Math.max(1, n);
  const hasHead = !!(title || note);
  const top = V ? 620 : hasHead ? 330 : 200;
  const th = V ? 860 : hasHead ? 630 : 740;
  const floor = top + th;
  return (
    <>
      <Head kit={kit} title={title} note={note} x={V ? 50 : x0} y={V ? 250 : 56} w={V ? 660 : AW} a={eOut(prog(t, 0.2, 0.6)) * (1 - cl(out / 0.4))} />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: floor + 3, overflow: "hidden" }}>
        {rows.map((r, i) => {
          const { p, u } = pos(i);
          const first = r.lead ? lift : 0;
          const rise = eCam(prog(t, 0.05 + i * 0.06, 0.6));
          const sink = eCam(cl((out - (i / Math.max(1, n)) * 0.45) / 0.55));
          const hop = u > 0 ? -u * 130 : 0;
          const dy = (1 - rise) * (th + 60) + sink * (th + 200 + first * 110) + hop - first * (V ? 90 : 110);
          const chars = Array.from(r.name);
          const numPx = Math.min(tw * 0.42, kit.item(V ? 60 : 72));
          const val = r.own || !r.value ? r.value : `${r.value}${unit}`;
          const vp = finFit(val, Math.min(tw * 0.3, kit.item(V ? 66 : 84)), tw - 16, 0.02);
          const inner = th - numPx * 1.5 - vp * 1.5 - 44;
          const namePx = Math.min(kit.item(V ? 110 : 140), tw * 0.55, inner / Math.max(1, chars.length) / 1.1);
          const fill = first > 0.05;
          const ink = fill ? "#0b0c11" : kit.ink;
          return (
            <div key={i} style={{ position: "absolute", left: x0 + p * (tw + gap), top: top + dy, width: tw, height: th + 130, boxSizing: "border-box", background: fill ? `${kit.line}` : `linear-gradient(180deg,${kit.a}aa,#111218 80%)`, borderTop: `2px solid ${kit.line}`, boxShadow: "0 24px 50px rgba(0,0,0,.55)", zIndex: u > 0 ? 9 : 1, whiteSpace: "nowrap" }}>
              <div style={{ position: "absolute", left: 0, right: 0, top: 14, textAlign: "center", font: `${Math.max(kit.numWeight, 500)} ${f2(numPx)}px ${kit.num}`, color: ink, opacity: fill ? 0.9 : 0.6 }}>{NN(Math.round(p))}</div>
              <div style={{ position: "absolute", left: 0, right: 0, top: 22 + numPx * 1.4, height: inner, display: "flex", justifyContent: "center", alignItems: "flex-start" }}><span style={{ writingMode: "vertical-rl", font: `${kit.zhWeight} ${f2(namePx)}px/1.1 ${kit.sans}`, letterSpacing: ".08em", color: ink }}>{r.name}</span></div>
              <div style={{ position: "absolute", left: 0, right: 0, top: th - vp * 1.5 - 8, textAlign: "center", font: `${Math.max(kit.numWeight, 500)} ${f2(vp)}px ${kit.num}`, color: ink }}>{val}</div>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: x0 - 30, top: floor, width: AW + 60, height: 3, background: kit.line, boxShadow: `0 0 14px ${kit.line}88`, opacity: f2(cl(t / 0.4) * (1 - cl((out - 0.6) / 0.4))) }} />
      <div style={{ height: H, width: 0 }} />
    </>
  );
}

function FinTable({ params, playToken }: EffectProps<FinTableParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const rows = rowsOf(params.items);
  const span = Number.isFinite(kit.D) ? Math.min(2.4, Math.max(0.8, kit.D * 0.3)) : 2.4;
  const sw = swapper(rows, kit.seed, 0.95, span);
  const ctx: Ctx = {
    kit, rows, title: String(params.title || ""), unit: String(params.unit || ""), note: String(params.note || ""),
    pos: sw.pos(kit.t), lift: eCam(prog(kit.t, sw.end + 0.05, 0.7)), out: kit.out(1.05), done: sw.end,
  };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(1)}>
        {layout === "board" && <Board {...ctx} />}
        {layout === "ruled" && <Ruled {...ctx} />}
        {layout === "tiles" && <Tiles {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finTableDef: EffectDef<FinTableParams> = {
  id: "fin-table",
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinTable",
  description: "榜单换位 · 倾斜榜单、细线榜、竖牌三种版式,行平滑换到正确名次,第一名抬起;人缩成小头像",
  tags: ["逐条落位", "翻转轮换"],
  fn: "rank",
  selfPosition: true,
  selfExit: true,
  vTier: "still",

  pipAt: finPipAt("right"),
  defaults: { items: "甲,120|乙,340|丙,90|丁,210", title: "", unit: "", note: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { title: "谁赚得最多", unit: "亿" },
  controls: [
    { key: "items", label: "名称,数值,每行一项(填的次序就是开场次序)", type: "textarea", rows: 5 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "倾斜榜单", value: "board" }, { label: "细线榜", value: "ruled" }, { label: "竖牌", value: "tiles" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinTable,
};

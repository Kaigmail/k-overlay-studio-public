import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eCam, eOut, f2, finEmph, finFitBox, finFitLines, finPipAt, finPipCornerBy, finStyleControls, finTextW, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinSpotParams {
  text: string;
  emph: string;
  note: string;
  camSrc?: string;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; text: string; emph: string; note: string; out: number }

const LAYOUTS = ["beam", "lamp", "slit"] as const;
const CORNERS = { slit: "bl" } as const;

/** 光走完整句要多久:字多走得久,短卡自动压缩 */
const walkDur = (n: number, D: number) => Math.min(1.8 + n * 0.07, 4.2, Number.isFinite(D) ? Math.max(1, D - 2.4) : 99);

const noteLines = (kit: FinKit, note: string, w: number) => finFitLines(note, kit.item(kit.V ? 38 : 32), w, 0.08, 2);

/** 把一行字按强调分段上色 */
function Runs({ line, marks, base, hi }: { line: string; marks: boolean[]; base: CSSProperties; hi: CSSProperties }) {
  return <>{Array.from(line).map((c, i) => <span key={i} style={marks[i] ? hi : base}>{c}</span>)}</>;
}

/** 版式一 · 扫光:一束斜光从左扫到右,光过之处字才显形,强调词留下主色的余辉;退场光倒着扫回去 */
function Beam({ kit, text, emph, note, out }: Ctx) {
  const { t, V, W, H, D } = kit;
  const bw = V ? 930 : 1400;
  const cx = V ? W / 2 : 860;
  const top = V ? 590 : 110;
  const box = finFitBox(text, kit.title(V ? 150 : 176), bw, V ? 790 : 540, 0.08, 1.36);
  const lh = box.px * 1.36;
  const blockH = box.lines.length * lh;
  const y0 = top + ((V ? 790 : 540) - blockH) / 2;
  const n = Array.from(text).length;
  const go = eCam(prog(t, 0.5, walkDur(n, D)));
  const back = eCam(cl(out / 0.85));
  const slant = 0.36 * H;
  const x = mix(-slant - 260, W + 260, go) - back * (W + slant + 500);
  const edge = `linear-gradient(103deg,#000 ${f2(x - 40)}px,transparent ${f2(x + 90)}px)`;
  const marks = finEmph(text, emph);
  let idx = 0;
  const after = cl((t - 0.9 - walkDur(n, D)) / 0.8);
  const nt = noteLines(kit, note, bw);
  const beamOn = cl(go * 30) * (1 - cl((go - 0.96) / 0.04)) + (out > 0 ? cl(out * 12) * (1 - cl((out - 0.86) / 0.14)) : 0);
  return (
    <>
      <div style={{ position: "absolute", inset: 0, opacity: f2(beamOn), background: `linear-gradient(103deg,transparent ${f2(x - 300)}px,${kit.hi}30 ${f2(x - 30)}px,${kit.ink}66 ${f2(x)}px,${kit.hi}22 ${f2(x + 40)}px,transparent ${f2(x + 130)}px)`, maskImage: "linear-gradient(to bottom,#000 30%,rgba(0,0,0,.35))", WebkitMaskImage: "linear-gradient(to bottom,#000 30%,rgba(0,0,0,.35))" }} />
      <div style={{ position: "absolute", inset: 0, opacity: f2(after * 0.5 * (1 - out)), background: `radial-gradient(ellipse 52% 46% at ${f2((cx / W) * 100)}% ${f2(((y0 + blockH / 2) / H) * 100)}%,${kit.a}aa,transparent)` }} />
      <div style={{ position: "absolute", inset: 0, maskImage: edge, WebkitMaskImage: edge }}>
        {box.lines.map((l, i) => {
          const len = Array.from(l).length;
          const m = marks.slice(idx, idx + len);
          idx += len;
          return (
            <div key={i} style={{ position: "absolute", left: cx - bw / 2 - 40, width: bw + 80, top: y0 + i * lh, textAlign: "center", whiteSpace: "nowrap", font: `${Math.max(kit.zhWeight, 600)} ${box.px}px/${lh}px ${kit.sans}`, letterSpacing: ".08em" }}>
              <Runs line={l} marks={m} base={{ color: kit.ink }} hi={{ color: kit.hi, textShadow: `0 0 ${f2(34 * after)}px ${kit.hi}aa` }} />
            </div>
          );
        })}
      </div>
      {note && <div style={{ position: "absolute", left: cx - bw / 2, width: bw, top: Math.min(y0 + blockH + 34, V ? 1480 : 700), textAlign: "center", opacity: f2(after * (1 - cl(out / 0.5))) }}>{nt.lines.map((l, i) => <div key={i} style={{ font: `400 ${nt.px}px/1.55 ${kit.sans}`, letterSpacing: ".08em", color: "rgba(245,240,228,.68)", whiteSpace: "nowrap" }}>{l}</div>)}</div>}
    </>
  );
}

/** 版式二 · 手电:一圈光贴着墙一个字一个字走,走过的字留下暗影,最后停在强调词上慢慢亮开 */
function Lamp({ kit, text, emph, note, out }: Ctx) {
  const { t, V, W, D } = kit;
  const x0 = V ? 66 : 96, y0 = V ? 590 : 110;
  const bw = V ? 950 : 1370, bh = V ? 800 : 700;
  const sp = 0.05;
  const box = finFitBox(text, kit.title(V ? 156 : 186), bw, bh, sp, 1.3);
  const lh = box.px * 1.3;
  const marks = finEmph(text, emph);
  const cells: { c: string; x: number; y: number; hi: boolean }[] = [];
  let k = 0;
  box.lines.forEach((l, row) => {
    let x = 0;
    for (const c of Array.from(l)) {
      const w = finTextW(c, box.px, sp);
      cells.push({ c, x: x0 + x + w / 2, y: y0 + row * lh + lh / 2, hi: marks[k++] });
      x += w;
    }
  });
  const n = cells.length || 1;
  const dur = walkDur(n, D);
  const pos = cl(prog(t, 0.55, dur)) * (n - 1);
  const i = Math.min(n - 2, Math.floor(pos));
  const a = cells[Math.max(0, i)] ?? { x: x0, y: y0 };
  const b = cells[Math.max(0, i) + 1] ?? a;
  const u = eCam(pos - Math.max(0, i));
  const firstHi = cells.findIndex((c) => c.hi);
  const lastHi = cells.reduce((s, c, q) => (c.hi ? q : s), -1);
  const rest = firstHi >= 0 ? { x: (cells[firstHi].x + cells[lastHi].x) / 2, y: (cells[firstHi].y + cells[lastHi].y) / 2 } : { x: x0 + bw * 0.42, y: y0 + (box.lines.length * lh) / 2 };
  const settle = eCam(prog(t, 0.55 + dur, 0.8));
  const lx = mix(mix(a.x, b.x, u), rest.x, settle) + kit.sway("lx", 7, 1.3);
  const ly = mix(mix(a.y, b.y, u), rest.y, settle) + kit.sway("ly", 6, 1.1);
  const R = (box.px * 1.25 + 20) * (1 + settle * 0.7);
  const nt = noteLines(kit, note, bw);
  const blockH = box.lines.length * lh;
  const lampOn = eOut(prog(t, 0.3, 0.4)) * (1 - cl(out / 0.7));
  return (
    <>
      <div style={{ position: "absolute", inset: 0, opacity: f2(lampOn), background: `radial-gradient(circle ${f2(R * 2.1)}px at ${f2(lx)}px ${f2(ly)}px,${kit.ink}26,${kit.hi}1c 48%,transparent)` }} />
      <div style={{ position: "absolute", inset: 0, opacity: f2(lampOn * 0.7), background: `radial-gradient(circle ${f2(R)}px at ${f2(lx)}px ${f2(ly)}px,${kit.ink}1f 90%,transparent)` }} />
      {cells.map((c, q) => {
        const d = Math.hypot(c.x - lx, c.y - ly);
        const inLight = 1 - cl((d - R * 0.55) / (R * 0.75));
        const left = q <= pos + 1 ? cl((pos + 1 - q) / 3) : 0;
        const trail = (c.hi ? 0.62 + 0.38 * settle : 0.62) * left;
        const op = Math.max(trail, inLight * lampOn) * (1 - cl((out - (c.x / W) * 0.3) / 0.6));
        return (
          <span key={q} style={{ position: "absolute", left: c.x - box.px, top: c.y - lh / 2, width: box.px * 2, textAlign: "center", font: `${Math.max(kit.zhWeight, 600)} ${box.px}px/${lh}px ${kit.sans}`, color: c.hi && settle > 0 ? kit.hi : kit.ink, opacity: f2(op), textShadow: c.hi ? `0 0 ${f2(30 * settle)}px ${kit.hi}88` : undefined }}>{c.c}</span>
        );
      })}
      {note && <div style={{ position: "absolute", left: x0, top: Math.min(y0 + blockH + 30, V ? 1460 : 830), width: bw, opacity: f2(settle * (1 - cl(out / 0.5))) }}>{nt.lines.map((l, q) => <div key={q} style={{ font: `400 ${nt.px}px/1.55 ${kit.sans}`, letterSpacing: ".08em", color: "rgba(245,240,228,.68)", whiteSpace: "nowrap" }}>{l}</div>)}</div>}
    </>
  );
}

/** 排竖排:字号取放得下的最大值。返回每列的字 */
function columns(text: string, base: number, maxH: number, maxW: number, gap = 1.42) {
  const chars = Array.from(text);
  const clauses = (text.match(/[^,，;；。!！?？]+[,，;；。!！?？]*/g) ?? []).map((c) => Array.from(c));
  const lay = (per: number) => {
    // 句子能按标点分列就按标点分,词不会被拆到两列
    if (clauses.length > 1 && clauses.every((c) => c.length <= per)) return clauses;
    const cols: string[][] = [];
    for (let i = 0; i < chars.length; i += per) cols.push(chars.slice(i, i + per));
    // 标点不落列首:推回上一列尾
    for (let i = 1; i < cols.length; i++) while (cols[i].length && /^[,，。.、;；:：!！?？)）”’]/.test(cols[i][0])) cols[i - 1].push(cols[i].shift() as string);
    return cols;
  };
  const longest = Math.max(0, ...clauses.map((c) => c.length));
  const byClause = Math.min(base, maxH / (longest * 1.12), maxW / (clauses.length * gap));
  if (clauses.length > 1 && byClause >= base * 0.55) return { px: Math.floor(byClause), cols: clauses, colW: Math.floor(byClause) * gap };
  let px = base;
  for (; px > 24; px = Math.floor(px * 0.95)) {
    const per = Math.floor(maxH / (px * 1.12));
    if (per >= 1 && lay(per).length * px * gap <= maxW) break;
  }
  return { px, cols: lay(Math.max(1, Math.floor(maxH / (px * 1.12)))), colW: px * gap };
}

/** 版式三 · 门缝:一道竖着的亮缝从右往左一列列走,竖排的字被它一列列照出来;落定后缝收成一根金线立在句尾 */
function Slit({ kit, text, emph, note, out }: Ctx) {
  const { t, V, D } = kit;
  const top = V ? 590 : 96, maxH = V ? 900 : 880;
  const noteRoom = note ? (V ? 110 : 130) : 0;
  const { px, cols, colW } = columns(text, kit.title(V ? 150 : 170), maxH, (V ? 950 : 1370) - noteRoom);
  const n = cols.length || 1;
  const right = Math.min(V ? 1020 : 1810, (V ? 540 : 1120) + (n * colW + noteRoom) / 2);
  const dur = walkDur(Array.from(text).length, D);
  const pos = cl(prog(t, 0.5, dur)) * n;
  const slitX = right - pos * colW - 8;
  const marks = finEmph(cols.flat().join(""), emph);
  const openU = eOut(prog(t, 0.25, 0.5));
  const done = eCam(prog(t, 0.5 + dur, 0.7));
  const coreW = mix(mix(3, 26, openU), 2, done);
  const gone = eCam(cl(out / 0.85));
  let idx = 0;
  const leftEnd = right - n * colW;
  const nt = finFitLines(note, kit.item(V ? 34 : 30), maxH * 0.86, 0.08, 2);
  return (
    <>
      <div style={{ position: "absolute", left: slitX - coreW / 2 - 300, top: top - 56, width: coreW + 600, height: maxH + 112, opacity: f2(openU * (1 - gone) * mix(1, 0.75, done)), background: `linear-gradient(90deg,transparent,${kit.hi}1c 44%,${kit.ink}cc 49.5%,${kit.ink} 50%,${kit.ink}cc 50.5%,${kit.hi}1c 56%,transparent)`, maskImage: "linear-gradient(to bottom,transparent,#000 8%,#000 92%,transparent)", WebkitMaskImage: "linear-gradient(to bottom,transparent,#000 8%,#000 92%,transparent)" }} />
      {cols.map((col, c) => {
        const x = right - (c + 1) * colW;
        const lit = cl(pos - c);
        const m = marks.slice(idx, idx + col.length);
        idx += col.length;
        const leave = eCam(cl((out - (c / n) * 0.4) / 0.6));
        return (
          <div key={c} style={{ position: "absolute", left: x, top, width: colW, height: maxH, writingMode: "vertical-rl", display: "flex", alignItems: "center", font: `${Math.max(kit.zhWeight, 600)} ${px}px/1.12 ${kit.sans}`, opacity: f2(eOut(lit) * (1 - leave)), transform: `translateX(${f2((1 - eOut(lit)) * 26 - leave * 30)}px)` }}>
            <span style={{ whiteSpace: "nowrap" }}>
              <Runs line={col.join("")} marks={m} base={{ color: kit.ink }} hi={{ color: kit.hi, textShadow: `0 0 26px ${kit.hi}88` }} />
            </span>
          </div>
        );
      })}
      {note && (
        <div style={{ position: "absolute", left: leftEnd - noteRoom, top, width: noteRoom, height: maxH, writingMode: "vertical-rl", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 10, opacity: f2(done * (1 - cl(out / 0.5))) }}>
          {nt.lines.map((l, i) => <span key={i} style={{ font: `400 ${nt.px}px/1.5 ${kit.sans}`, letterSpacing: ".12em", color: "rgba(245,240,228,.68)", whiteSpace: "nowrap" }}>{l}</span>)}
        </div>
      )}
    </>
  );
}

function FinSpot({ params, playToken }: EffectProps<FinSpotParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, text: String(params.text || ""), emph: String(params.emph || ""), note: String(params.note || ""), out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(1)}>
        {layout === "beam" && <Beam {...ctx} />}
        {layout === "lamp" && <Lamp {...ctx} />}
        {layout === "slit" && <Slit {...ctx} />}
      </div>
      <FinPip kit={kit} params={finPipCornerBy(params, LAYOUTS, CORNERS, kit.V)} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finSpotDef: EffectDef<FinSpotParams> = {
  id: "fin-spot",
  hideControls: ["colorB"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinSpot",
  description: "全屏压暗的金句 · 扫光、手电、门缝三种版式,光过之处字才显形,强调词留下余辉;人缩成小头像",
  tags: ["扫过点亮", "光效发光"],
  fn: "quote",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  pipAt: (params, ratio, el, total) => finPipAt("right")(finPipCornerBy(params, LAYOUTS, CORNERS, ratio === "v"), ratio, el, total),
  defaults: { text: "利润是观点,现金才是事实", emph: "", note: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { emph: "现金" },
  controls: [
    { key: "text", label: "这句话", type: "textarea", rows: 3 },
    { key: "emph", label: "要强调的词(可空,多个用逗号隔开)", type: "text" },
    { key: "note", label: "出处或一句话(可空)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "扫光", value: "beam" }, { label: "手电", value: "lamp" }, { label: "门缝", value: "slit" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinSpot,
};

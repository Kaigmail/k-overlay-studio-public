import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_SHADOW, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eBack, eCam, eOut, f2, finFit, finFitLines, finPipAt, finRows, finStyleControls, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinMatrixParams {
  items: string;
  title: string;
  note: string;
  cols: string;
  marks: string;
  camSrc?: string;
  [key: string]: unknown;
}

type Cell = { kind: "yes" } | { kind: "no" } | { kind: "text"; text: string };
interface Ctx { kit: FinKit; rows: string[]; cols: string[]; cells: Cell[][]; title: string; note: string; at: (r: number, c: number) => number; lastAt: number; best: number; out: number }

const LAYOUTS = ["board", "lamps", "slabs"] as const;

const parseCell = (raw: string | undefined): Cell => {
  const s = (raw ?? "").trim();
  if (!s || /^(1|y|yes|true|是|有|对|✓|√|\+)$/i.test(s)) return { kind: "yes" };
  if (/^(0|n|no|false|否|无|没有|×|x|✗|-)$/i.test(s)) return { kind: "no" };
  return { kind: "text", text: s };
};

function Tick({ size, k, color }: { size: number; k: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" style={{ overflow: "visible", transform: `scale(${f2(cl(k) * 0.25 + 0.75 + (k > 1 ? (k - 1) * 0.9 : 0))})` }}>
      <path d="M6 22 L16 32 L35 8" pathLength={1} fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${f2(cl(k))} 2`} style={{ filter: `drop-shadow(0 0 8px ${color})` }} />
    </svg>
  );
}
function Cross({ size, k }: { size: number; k: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" style={{ opacity: f2(cl(k) * 0.5) }}>
      <path d="M12 12 L28 28 M28 12 L12 28" fill="none" stroke="rgba(245,240,228,.8)" strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}
function CellMark({ cell, kit, size, k, w, color }: { cell: Cell; kit: FinKit; size: number; k: number; w: number; color: string }) {
  if (cell.kind === "yes") return <Tick size={size} k={k} color={color} />;
  if (cell.kind === "no") return <Cross size={size} k={k} />;
  return <div style={{ font: `500 ${f2(finFit(cell.text, size * 0.86, w - 10, 0.02))}px ${kit.sans}`, color: kit.ink, whiteSpace: "nowrap", opacity: f2(cl(k)) }}>{cell.text}</div>;
}

/** 行名:长了先折两行再缩,不缩成一条细线 */
function RowName({ kit, text, base, w, rowH }: { kit: FinKit; text: string; base: number; w: number; rowH: number }) {
  const f = finFitLines(text, Math.min(base, rowH * 0.58), w, 0.04, rowH > 90 ? 2 : 1);
  const px = Math.min(f.px, rowH / (f.lines.length * 1.24));
  return <div>{f.lines.map((l, i) => <div key={i} style={{ font: `500 ${f2(px)}px/1.24 ${kit.sans}`, letterSpacing: ".04em", color: kit.ink, whiteSpace: "nowrap" }}>{l}</div>)}</div>;
}

function Foot({ kit, title, note, a, x, titleY, noteY, w }: { kit: FinKit; title: string; note: string; a: number; x: number; titleY: number; noteY: number; w: number }) {
  const tp = title ? finFitLines(title, kit.title(62), w, 0.14, kit.V ? 2 : 1) : null;
  const n = note ? finFit(note, kit.item(kit.V ? 40 : 38), w, 0.08) : 0;
  return (
    <>
      {tp && <div style={{ position: "absolute", left: x, top: titleY, opacity: f2(a) }}>{tp.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${tp.px}px/1.26 ${kit.sans}`, letterSpacing: ".14em", color: kit.ink, whiteSpace: "nowrap", textShadow: FIN_SHADOW }}>{l}</div>)}</div>}
      {note && <div style={{ position: "absolute", left: x, top: noteY, whiteSpace: "nowrap", opacity: f2(a), font: `400 ${f2(n)}px/1.4 ${kit.sans}`, letterSpacing: ".08em", color: "rgba(245,240,228,.76)", textShadow: FIN_SHADOW }}>{note}</div>}
    </>
  );
}

const geom = (kit: FinKit, title: string, note: string) => {
  const { V } = kit;
  return {
    x0: V ? 44 : 90, w: V ? 992 : 1340,
    top: V ? 610 : title ? 150 : 70,
    bottom: V ? (note ? 1470 : 1530) : note ? 950 : 1030,
    titleY: V ? 280 : 56, noteY: V ? 1482 : 968,
  };
};

/** 版式一 · 钉住表头:倾斜的表,表头一直在;一道竖光逐列扫,勾号跟着弹。扫完赢的一列留亮;退场从最后一行开始一行行翻上去收进表头 */
function Board({ kit, rows, cols, cells, title, note, at, lastAt, best, out }: Ctx) {
  const { t, V, W, H } = kit;
  const g = geom(kit, title, note);
  const nameW = g.w * (cols.length > 1 ? 0.36 : 0.76);
  const colW = (g.w - nameW) / cols.length;
  const headH = cols.some(Boolean) ? (V ? 110 : 110) : 18;
  const rowH = Math.min(V ? 240 : 250, (g.bottom - g.top - headH) / rows.length);
  const inK = eCam(prog(t, 0, 0.75));
  const leave = cl(out / 0.9);
  const sweep = cols.findIndex((_, c) => t < at(rows.length - 1, c) + 0.3);
  const curCol = sweep < 0 ? (best >= 0 ? best : cols.length - 1) : sweep;
  const beamA = (sweep < 0 ? (best >= 0 ? 0.55 * eCam(prog(t, lastAt + 0.2, 0.5)) : 0) : cl((t - 0.5) / 0.4)) * (1 - cl(leave * 2));
  const beamX = nameW + curCol * colW;
  const bodyH = rowH * rows.length;
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, perspective: 2100, perspectiveOrigin: `${g.x0 + g.w / 2}px ${g.top + bodyH / 2}px` }}>
        <div style={{ position: "absolute", left: g.x0, top: g.top, width: g.w, height: headH + bodyH, transformStyle: "preserve-3d", transform: `rotateX(${f2((1 - inK) * -20 + (V ? 3 : 5))}deg) rotateY(${f2(V ? -2 : -5 + kit.sway("by", 0.5))}deg)`, opacity: f2(inK) }}>
          <div style={{ position: "absolute", left: beamX, top: -16, width: colW, height: headH + bodyH * (1 - eCam(leave)) + 32, background: `linear-gradient(${kit.hi}3a,${kit.hi}12)`, borderLeft: `1px solid ${kit.hi}88`, borderRight: `1px solid ${kit.hi}88`, opacity: f2(beamA) }} />
          <div style={{ position: "absolute", left: 0, top: 0, width: g.w, height: headH, borderBottom: `3px solid ${kit.line}` }}>
            {cols.map((c, j) => c && <div key={j} style={{ position: "absolute", left: nameW + j * colW, top: 0, width: colW, height: headH, display: "flex", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap", font: `${Math.max(kit.zhWeight, 600)} ${f2(finFit(c, kit.title(V ? 50 : 62), colW - 16, 0.04))}px ${kit.sans}`, color: j === curCol ? kit.hi : kit.ink, letterSpacing: ".04em" }}>{c}</div>)}
          </div>
          {rows.map((r, i) => {
            const shut = eCam(cl((leave - ((rows.length - 1 - i) / rows.length) * 0.65) / 0.35));
            const k = eOut(prog(t, 0.2 + i * 0.08, 0.5));
            return (
              <div key={i} style={{ position: "absolute", left: 0, top: headH + i * rowH, width: g.w, height: rowH, borderBottom: "1px solid rgba(245,240,228,.16)", transformOrigin: "50% 0", transform: `rotateX(${f2(shut * -90)}deg)`, opacity: f2(k * (1 - shut)) }}>
                <div style={{ position: "absolute", left: 16, top: 0, height: rowH, display: "flex", alignItems: "center", }}><RowName kit={kit} text={r} base={kit.item(V ? 58 : 72)} w={nameW - 28} rowH={rowH} /></div>
                {cols.map((_, j) => {
                  const pop = eBack(prog(t, at(i, j), 0.42));
                  return <div key={j} style={{ position: "absolute", left: nameW + j * colW, top: 0, width: colW, height: rowH, display: "flex", alignItems: "center", justifyContent: "center" }}>{pop > 0 && <CellMark cell={cells[i][j]} kit={kit} size={Math.min(rowH * 0.5, 92)} k={pop} w={colW} color={j === best && sweep < 0 ? kit.line : kit.hi} />}</div>;
                })}
              </div>
            );
          })}
        </div>
      </div>
      <Foot kit={kit} title={title} note={note} a={eOut(prog(t, 0.15, 0.6)) * (1 - cl(out / 0.4))} x={g.x0 + (V ? 12 : 0)} titleY={g.titleY} noteY={g.noteY} w={V ? 640 : g.w} />
    </>
  );
}

/** 版式二 · 灯阵:没有表格线,就是一排排灯。勾 = 灯亮,叉 = 灯灭,每行尾巴是这行亮了几盏的大数字;退场灯沿对角线一波灭掉 */
function Lamps({ kit, rows, cols, cells, title, note, at, out }: Ctx) {
  const { t, V } = kit;
  const g = geom(kit, title, note);
  const hasHead = cols.some(Boolean);
  const nameW = g.w * (cols.length > 1 ? 0.34 : 0.68);
  const scoreW = V ? 96 : 130;
  const colW = (g.w - nameW - scoreW) / cols.length;
  const headH = hasHead ? (V ? 110 : 110) : 10;
  const rowH = Math.min(V ? 240 : 250, (g.bottom - g.top - headH) / rows.length);
  const d = Math.min(rowH * 0.62, colW * 0.72, 150);
  const leave = cl(out / 0.95);
  const span = rows.length + cols.length;
  return (
    <>
      {hasHead && cols.map((c, j) => c && (
        <div key={j} style={{ position: "absolute", left: g.x0 + nameW + j * colW, top: g.top, width: colW, height: headH - 10, display: "flex", alignItems: "flex-end", justifyContent: "center", whiteSpace: "nowrap", opacity: f2(cl((t - 0.2 - j * 0.08) / 0.4) * (1 - cl(leave * 2))), font: `${Math.max(kit.zhWeight, 600)} ${f2(finFit(c, kit.title(V ? 46 : 58), colW - 12, 0.04))}px ${kit.sans}`, color: kit.line, letterSpacing: ".04em" }}>{c}</div>
      ))}
      {rows.map((r, i) => {
        const y = g.top + headH + i * rowH;
        const score = cells[i].reduce((s, c, j) => s + (c.kind === "yes" && t >= at(i, j) ? 1 : 0), 0);
        const a = eOut(prog(t, 0.15 + i * 0.08, 0.5)) * (1 - cl((leave - 0.45) / 0.45));
        return (
          <div key={i}>
            <div style={{ position: "absolute", left: g.x0, top: y, width: nameW - 20, height: rowH, display: "flex", alignItems: "center", justifyContent: "flex-end", textAlign: "right", opacity: f2(a), transform: `translateX(${f2((1 - a) * -30)}px)`, textShadow: FIN_SHADOW }}><RowName kit={kit} text={r} base={kit.item(V ? 56 : 70)} w={nameW - 24} rowH={rowH} /></div>
            {cols.map((_, j) => {
              const cell = cells[i][j];
              const on = eBack(prog(t, at(i, j), 0.4));
              const off = eCam(cl((leave - ((i + j) / span) * 0.6) / 0.3));
              const lit = cell.kind !== "no" && on > 0;
              const glow = lit ? (1 - off) * (0.82 + 0.18 * Math.sin(t * 2.2 + i + j * 2)) : 0;
              return (
                <div key={j} style={{ position: "absolute", left: g.x0 + nameW + j * colW + (colW - d) / 2, top: y + (rowH - d) / 2, width: d, height: d, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "50%", boxSizing: "border-box", border: `2px solid rgba(245,240,228,${f2(0.26 * (1 - cl(leave * 1.4)))})`, background: `radial-gradient(circle at 42% 36%,#fff,${kit.hi} 42%,${kit.a})`, backgroundClip: "padding-box", boxShadow: `0 0 ${f2(36 * glow)}px ${kit.hi}${glow > 0.1 ? "bb" : "00"}`, backgroundSize: "100%", backgroundBlendMode: "normal", transform: `scale(${f2(lit ? cl(on) * 0.3 + 0.7 + Math.max(0, on - 1) : 1)})` }}>
                  <div style={{ position: "absolute", inset: -1, borderRadius: "50%", background: "#11131a", opacity: f2(1 - glow) }} />
                  {cell.kind === "text" && on > 0 && <div style={{ position: "relative", font: `600 ${f2(finFit(cell.text, d * 0.42, d * 0.86, 0))}px ${kit.sans}`, color: glow > 0.5 ? "#0b0c11" : kit.ink, whiteSpace: "nowrap" }}>{cell.text}</div>}
                </div>
              );
            })}
            {cols.length > 1 && cells[i].every((c) => c.kind !== "text") && <div style={{ position: "absolute", left: g.x0 + g.w - scoreW, top: y, width: scoreW, height: rowH, display: "flex", alignItems: "center", justifyContent: "flex-end", opacity: f2(a), font: `${kit.numWeight} ${f2(Math.min(rowH * 0.66, V ? 90 : 130))}px ${kit.num}`, color: kit.hi }}>{score}</div>}
          </div>
        );
      })}
      <Foot kit={kit} title={title} note={note} a={eOut(prog(t, 0.15, 0.6)) * (1 - cl(out / 0.4))} x={g.x0 + (V ? 12 : 0)} titleY={g.titleY} noteY={g.noteY} w={V ? 640 : g.w} />
    </>
  );
}

/** 版式三 · 立板:每列是一块站着的厚板,扇形排开,勾号落在板上;最后赢的那块往前站、镶金边。退场所有板依次向后倒下 */
function Slabs({ kit, rows, cols, cells, title, note, at, lastAt, best, out }: Ctx) {
  const { t, V, W, H } = kit;
  const g = geom(kit, title, note);
  const nameW = g.w * (cols.length > 1 ? 0.3 : 0.7);
  const gap = V ? 14 : 22;
  const slabW = (g.w - nameW - gap * (cols.length - 1)) / cols.length;
  const hasHead = cols.some(Boolean);
  const headH = hasHead ? (V ? 104 : 110) : 20;
  const bodyH = g.bottom - g.top - headH;
  const rowH = Math.min(V ? 240 : 250, bodyH / rows.length);
  const rowsTop = g.top + headH;
  const slabH = headH + rowH * rows.length + 22;
  const leave = cl(out / 0.95);
  const mid = (cols.length - 1) / 2;
  const win = eCam(prog(t, lastAt + 0.3, 0.6));
  return (
    <>
      {rows.map((r, i) => {
        const a = eOut(prog(t, 0.2 + i * 0.08, 0.5)) * (1 - cl(leave * 1.8));
        return <div key={i} style={{ position: "absolute", left: g.x0, top: rowsTop + i * rowH, width: nameW - 24, height: rowH, display: "flex", alignItems: "center", opacity: f2(a), textShadow: FIN_SHADOW }}><RowName kit={kit} text={r} base={kit.item(V ? 54 : 70)} w={nameW - 28} rowH={rowH} /></div>;
      })}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, perspective: 1900, perspectiveOrigin: `${g.x0 + nameW + (g.w - nameW) / 2}px ${g.top + slabH / 2}px` }}>
        {cols.map((c, j) => {
          const appear = eBack(prog(t, 0.1 + j * 0.14, 0.7));
          const fall = eCam(cl((leave - (j / cols.length) * 0.4) / 0.6));
          const isBest = j === best;
          const z = isBest ? 90 * win : 0;
          return (
            <div key={j} style={{ position: "absolute", left: g.x0 + nameW + j * (slabW + gap), top: g.top, width: slabW, height: slabH, boxSizing: "border-box", overflow: "hidden", ...kit.sheet(isBest && win > 0.5 ? 1 : 0), ...(isBest && win > 0.5 ? { boxShadow: `0 0 44px ${kit.line}66,0 34px 70px rgba(0,0,0,.6)`, borderColor: kit.line } : {}), transformOrigin: "50% 100%", transform: `translateZ(${f2(z)}px) rotateY(${f2((j - mid) * -(V ? 5 : 7))}deg) rotateX(${f2((1 - cl(appear)) * -70 + fall * -86)}deg)`, opacity: f2(cl(appear * 2) * (1 - cl((fall - 0.7) / 0.3))) }}>
              {c && <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: headH, display: "flex", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap", font: `${Math.max(kit.zhWeight, 600)} ${f2(finFit(c, kit.title(V ? 46 : 58), slabW - 18, 0.04))}px ${kit.sans}`, color: isBest && win > 0.5 ? kit.line : kit.ink, borderBottom: "1px solid rgba(245,240,228,.22)" }}>{c}</div>}
              {rows.map((_, i) => {
                const pop = eBack(prog(t, at(i, j), 0.42));
                return <div key={i} style={{ position: "absolute", left: 0, right: 0, top: headH + i * rowH, height: rowH, display: "flex", alignItems: "center", justifyContent: "center" }}>{pop > 0 && <CellMark cell={cells[i][j]} kit={kit} size={Math.min(rowH * 0.5, slabW * 0.5, 92)} k={pop} w={slabW} color={isBest && win > 0.5 ? kit.line : kit.hi} />}</div>;
              })}
            </div>
          );
        })}
      </div>
      <Foot kit={kit} title={title} note={note} a={eOut(prog(t, 0.15, 0.6)) * (1 - cl(out / 0.4))} x={g.x0 + (V ? 12 : 0)} titleY={g.titleY} noteY={g.noteY} w={V ? 640 : g.w} />
    </>
  );
}

function FinMatrix({ params, playToken }: EffectProps<FinMatrixParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const rows = finRows(params.items).map((r) => r.parts.join(",")).filter(Boolean);
  if (!rows.length) rows.push("");
  const marks = String(params.marks ?? "").split(/\n|[|｜]/).map((l) => l.split(/[,，]/));
  const named = String(params.cols ?? "").split(/\n|[|｜,，]/).map((s) => s.trim()).filter(Boolean);
  const nCols = Math.max(1, named.length, ...marks.map((m) => (m.join("").trim() ? m.length : 0)));
  const cols = Array.from({ length: nCols }, (_, j) => named[j] ?? "");
  const cells = rows.map((_, i) => cols.map((__, j) => parseCell(marks[i]?.[j])));
  const L = Number.isFinite(kit.D) ? kit.D : 9;
  const colStep = Math.min(1.5, (L - 3) / nCols);
  const rowStep = Math.min(0.14, colStep * 0.7 / Math.max(1, rows.length));
  const at = (r: number, c: number) => 0.9 + c * colStep + r * rowStep;
  const score = cols.map((_, j) => cells.reduce((s, row) => s + (row[j].kind === "yes" ? 1 : 0), 0));
  const top = Math.max(...score);
  // 格子里写了别的字就比不了,不硬画赢家;打平也不画
  const comparable = cells.every((row) => row.every((c) => c.kind !== "text"));
  const best = comparable && nCols > 1 && score.filter((v) => v === top).length === 1 ? score.indexOf(top) : -1;
  const ctx: Ctx = { kit, rows, cols, cells, title: String(params.title || ""), note: String(params.note || ""), at, lastAt: at(rows.length - 1, nCols - 1), best, out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(kit.tail())}>
        {layout === "board" && <Board {...ctx} />}
        {layout === "lamps" && <Lamps {...ctx} />}
        {layout === "slabs" && <Slabs {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finMatrixDef: EffectDef<FinMatrixParams> = {
  id: "fin-matrix",
  hideControls: ["colorB"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinMatrix",
  description: "对比矩阵 · 钉住表头、灯阵、立板三种版式,表头不动,勾号按列逐个弹出,勾最多的一列留亮;人缩成小头像",
  tags: ["逐条落位", "扫过点亮"],
  fn: "checklist",
  selfPosition: true,
  selfExit: true,
  vTier: "still",

  pipAt: finPipAt("right"),
  defaults: { items: "现金流为正|客户不集中|负债可控", title: "", note: "", cols: "", marks: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { title: "三家放一起看", note: "少一件都别投", cols: "甲公司|乙公司|丙公司", marks: "1,1,0|1,0,1|1,0,0" },
  controls: [
    { key: "items", label: "检查项,每行一条(也可用 | 隔开)", type: "textarea", rows: 4 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    { key: "cols", label: "列名,用 | 隔开(可空,不填就一列勾到底)", type: "text" },
    { key: "marks", label: "每行的格子,用 | 分行、逗号分列:1 打勾,0 打叉,别的字照写(可空)", type: "textarea", rows: 3 },
    CAM_CONTROL,
    ...finStyleControls([{ label: "钉住表头", value: "board" }, { label: "灯阵", value: "lamps" }, { label: "立板", value: "slabs" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinMatrix,
};

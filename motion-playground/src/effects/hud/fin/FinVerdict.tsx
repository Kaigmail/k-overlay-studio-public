import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eCam, eOut, f2, finFit, finFitBox, finFitLines, finPipAt, finRows, finStyleControls, finWhen, prog, useLinKit, finPipSpeed, type FinKit, finCap,
} from "./kit";

export interface FinVerdictParams {
  text: string;
  note: string;
  /** 依据,一行一条(约定外)。留空时只有线,不写字 */
  items: string;
  camSrc?: string;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; text: string; note: string; basis: string[]; out: number }

const LAYOUTS = ["funnel", "axis", "lintel"] as const;
const DEMO_TEXT = "现金流好,才算真的好";
const DEMO_BASIS = "利润年年在涨|回款从不拖欠|负债都还得起";

/** 依据出现的时刻:短卡自动压缩,结论留够时间 */
const whenOf = (n: number, D: number) => finWhen("", n, Number.isFinite(D) ? Math.max(3, D - 1.6) : 9, 0.45, 0.5);

function NoteText({ kit, note, w, a, align = "left" }: { kit: FinKit; note: string; w: number; a: number; align?: "left" | "center" }) {
  if (!note) return null;
  const n = finFitLines(note, kit.item(kit.V ? 38 : 34), w, 0.06, 2);
  return <div style={{ opacity: f2(a), textAlign: align, marginTop: 26 }}>{n.lines.map((l, i) => <div key={i} style={{ font: `400 ${n.px}px/1.5 ${kit.sans}`, letterSpacing: ".06em", color: "rgba(245,240,228,.7)", whiteSpace: "nowrap" }}>{l}</div>)}</div>;
}

/** 版式一 · 汇流:几条依据各拉一根金线,弯到一起汇成一根粗线,冲进结论;依据随后变暗 */
function Funnel({ kit, text, note, basis, out }: Ctx) {
  const { t, V, W, D } = kit;
  const rows = basis.length ? finCap(basis, 7, (text) => text) : Array.from({ length: 4 }, () => "");
  const n = rows.length;
  const when = whenOf(n, D);
  const px = kit.item(V ? 58 : 56);
  const rowGap = V ? Math.min(104, 430 / Math.max(1, n)) : Math.min(130, 780 / Math.max(1, n));
  const x0 = V ? 66 : 96;
  const textW = V ? 700 : 590;
  const top = V ? 570 : Math.max(90, 450 - (n * rowGap) / 2);
  const rowY = (i: number) => top + rowGap / 2 + i * rowGap;
  const jx = V ? 900 : 830, jy = V ? top + n * rowGap + 90 : 450;
  const lastDone = when[n - 1] + 0.75;
  const flood = eCam(prog(t, lastDone, 0.55));
  const vx = V ? 66 : jx + 70;
  const vw = V ? 950 : 1820 - vx;
  const box = finFitBox(text, kit.title(V ? 150 : 150), vw, V ? Math.min(560, 1520 - jy - 90) : note ? 400 : 560, 0.05, 1.26);
  const blockH = box.lines.length * box.px * 1.26;
  const vy = V ? jy + 64 : Math.max(90, jy - (blockH + (note ? 110 : 0)) / 2);
  const reveal = eCam(prog(t, lastDone + 0.25, 0.8));
  const leave = eCam(cl(out / 0.85));
  const dimRows = 1 - 0.55 * reveal;
  return (
    <>
      <svg width={W} height={kit.H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: f2(1 - cl((leave - 0.5) / 0.5)) }}>
        {rows.map((r, i) => {
          const y = rowY(i);
          const sx = r ? x0 + Math.min(textW, finFit(r, px, textW, 0.06) === px ? r.length * px * 1.06 : textW) + 22 : x0 + i * 40;
          const d = V
            ? `M ${f2(sx)} ${f2(y)} C ${f2(jx)} ${f2(y)}, ${f2(jx)} ${f2(y + 40)}, ${f2(jx)} ${f2(jy)}`
            : `M ${f2(sx)} ${f2(y)} C ${f2(sx + 180)} ${f2(y)}, ${f2(jx - 150)} ${f2(jy)}, ${f2(jx)} ${f2(jy)}`;
          const p = eCam(prog(t, when[i] + 0.1, 0.85)) * (1 - leave);
          return <path key={i} d={d} pathLength={1} fill="none" stroke={kit.line} strokeWidth={2} strokeOpacity={0.85 - 0.3 * reveal} strokeDasharray={`${f2(p)} 1`} />;
        })}
        {V
          ? <line x1={jx} y1={jy} x2={jx - (jx - 66) * flood} y2={jy} stroke={kit.line} strokeWidth={5} style={{ filter: `drop-shadow(0 0 10px ${kit.line})` }} />
          : <line x1={jx} y1={jy - (blockH / 2 + 10) * flood} x2={jx} y2={jy + (blockH / 2 + 10) * flood} stroke={kit.line} strokeWidth={5} style={{ filter: `drop-shadow(0 0 10px ${kit.line})` }} />}
        {flood > 0 && flood < 1 && <circle cx={jx} cy={jy} r={8 + 30 * flood} fill="none" stroke={kit.hi} strokeOpacity={1 - flood} />}
      </svg>
      {rows.map((r, i) => {
        const a = eOut(prog(t, when[i], 0.5)) * (1 - cl((leave - (i / n) * 0.4) / 0.5));
        const size = finFit(r, px, textW, 0.06);
        return r ? (
          <div key={i} style={{ position: "absolute", left: x0, top: rowY(i) - size * 0.75, font: `400 ${size}px/1.5 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink, whiteSpace: "nowrap", opacity: f2(a * dimRows), transform: `translateX(${f2((1 - a) * -22)}px)` }}>{r}</div>
        ) : (
          <div key={i} style={{ position: "absolute", left: x0 + i * 40 - 5, top: rowY(i) - 5, width: 10, height: 10, borderRadius: "50%", background: kit.line, opacity: f2(a) }} />
        );
      })}
      <div style={{ position: "absolute", left: vx, top: vy, width: vw + 30, clipPath: V ? `inset(0 -30px ${f2((1 - reveal) * 100)}% -30px)` : `inset(-20px ${f2((1 - reveal) * 100)}% -200px 0)`, transform: `translateX(${f2(leave * 40)}px)`, opacity: f2(1 - leave) }}>
        {box.lines.map((l, i) => <div key={i} style={{ font: `${Math.max(kit.zhWeight, 600)} ${box.px}px/1.26 ${kit.sans}`, letterSpacing: ".05em", color: kit.ink, whiteSpace: "nowrap" }}>{l}</div>)}
        <NoteText kit={kit} note={note} w={vw} a={eOut(prog(t, lastDone + 0.8, 0.6))} />
      </div>
    </>
  );
}

/** 版式二 · 收束:依据从上下两边压向一条中线,压扁消失,结论从中线里撑开;两根金线上下护着它 */
function Axis({ kit, text, note, basis, out }: Ctx) {
  const { t, V, W, D } = kit;
  const rows = finCap(basis, 6, (text) => text);
  const n = rows.length;
  const cx = V ? W / 2 : 800, cy = V ? 1040 : 450;
  const bw = V ? 950 : 1320;
  const when = n ? whenOf(n, D) : [];
  const gather = n ? when[n - 1] + 0.65 : 0.5;
  const crush = eCam(prog(t, gather, 0.55));
  const open = eCam(prog(t, gather + 0.42, 0.8));
  const leave = eCam(cl(out / 0.85));
  const box = finFitBox(text, kit.title(V ? 156 : 180), bw, V ? 620 : 400, 0.06, 1.26);
  const blockH = box.lines.length * box.px * 1.26;
  const half = (blockH / 2 + 26) * open * (1 - leave);
  const lineW = W * eCam(prog(t, 0.1, 0.7)) * (1 - cl((leave - 0.6) / 0.4));
  const px = kit.item(V ? 60 : 62);
  const a2 = eOut(prog(t, gather + 0.95, 0.6)) * (1 - cl(leave / 0.5));
  return (
    <>
      {rows.map((r, i) => {
        const up = i % 2 === 0;
        const rank = Math.floor(i / 2);
        const dist = (V ? 130 : 92) + rank * (V ? 130 : 96);
        const a = eOut(prog(t, when[i], 0.45));
        const y = cy + (up ? -1 : 1) * dist * (1 - crush) + (up ? -1 : 1) * (1 - a) * 30;
        const size = finFit(r, px, bw, 0.08);
        return <div key={i} style={{ position: "absolute", left: cx - bw / 2, width: bw, top: y - size * 0.7, textAlign: "center", font: `400 ${size}px/1.4 ${kit.sans}`, letterSpacing: ".08em", color: kit.ink, whiteSpace: "nowrap", opacity: f2(a * (1 - cl(crush * 1.3))), transform: `scaleY(${f2(1 - crush * 0.9)})` }}>{r}</div>;
      })}
      {n === 0 && Array.from({ length: 4 }, (_, i) => {
        const up = i % 2 === 0;
        const y = cy + (up ? -1 : 1) * (120 + (i >> 1) * 80) * (1 - crush);
        return <div key={i} style={{ position: "absolute", left: cx - bw * 0.3, width: bw * 0.6, top: y, height: 1, background: kit.line, opacity: f2(cl(t / 0.4) * (1 - crush) * 0.6) }} />;
      })}
      <div style={{ position: "absolute", left: cx - lineW / 2, top: cy - half - 1, width: lineW, height: 2.5, background: `linear-gradient(90deg,transparent,${kit.line} 16%,${kit.line} 84%,transparent)`, boxShadow: `0 0 16px ${kit.line}88` }} />
      <div style={{ position: "absolute", left: cx - lineW / 2, top: cy + half - 1, width: lineW, height: 2.5, background: `linear-gradient(90deg,transparent,${kit.line} 16%,${kit.line} 84%,transparent)`, boxShadow: `0 0 16px ${kit.line}88` }} />
      <div style={{ position: "absolute", left: cx - bw / 2 - 40, width: bw + 80, top: cy - half, height: half * 2, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: half - blockH / 2, textAlign: "center" }}>
          {box.lines.map((l, i) => <div key={i} style={{ font: `${Math.max(kit.zhWeight, 600)} ${box.px}px/1.26 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink, whiteSpace: "nowrap" }}>{l}</div>)}
        </div>
      </div>
      {note && <div style={{ position: "absolute", left: cx - bw / 2, width: bw, top: cy + blockH / 2 + 34 }}><NoteText kit={kit} note={note} w={bw} a={a2} align="center" /></div>}
    </>
  );
}

/** 版式三 · 立柱:依据是柱子,从地面升起、向中线靠拢;结论是一根横梁,落下来压住,整个结构震一下 */
function Lintel({ kit, text, note, basis, out }: Ctx) {
  const { t, V, D } = kit;
  const rows = basis.length ? finCap(basis, 5, (text) => text) : ["", "", ""];
  const n = rows.length;
  const X0 = V ? 66 : 120, AW = V ? 948 : 1300;
  const beamY = V ? 610 : 120;
  const beamH = V ? 320 : 300;
  const floor = V ? 1520 : 950;
  const colTop = beamY + beamH;
  const colH = floor - colTop;
  const when = whenOf(n, D);
  const lastUp = when[n - 1] + 0.6;
  const close = eCam(prog(t, lastUp - 0.1, 0.55));
  const dropAt = lastUp + 0.35;
  const dropU = prog(t, dropAt, 0.42);
  const drop = dropU * dropU;
  const hit = t >= dropAt + 0.42 ? Math.exp(-(t - dropAt - 0.42) * 9) * Math.sin((t - dropAt - 0.42) * 46) : 0;
  const leave = eCam(cl(out / 0.9));
  const cw = Math.min(V ? 210 : 250, ((AW - 30 * (n - 1)) / n) * 0.8);
  const slot = n > 1 ? (AW - cw) / (n - 1) : 0;
  const box = finFitBox(text, kit.title(V ? 140 : 150), AW - 90, beamH - 50, 0.05, 1.22);
  const blockH = box.lines.length * box.px * 1.22;
  const cx = X0 + AW / 2;
  return (
    <div style={{ position: "absolute", inset: 0, transform: `translateY(${f2(hit * 9)}px)` }}>
      <div style={{ position: "absolute", left: X0 - 60, width: AW + 120, top: floor, height: 3, background: kit.line, boxShadow: `0 0 16px ${kit.line}88`, opacity: f2(cl(t / 0.4) * (1 - cl((leave - 0.6) / 0.4))) }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: colTop - 40, height: colH + 40, overflow: "hidden" }}>
        {rows.map((r, i) => {
          const rise = eCam(prog(t, when[i], 0.6)) * (1 - eCam(cl((leave - (i / n) * 0.2) / 0.7)));
          const fin = n > 1 ? X0 + i * slot : cx - cw / 2;
          const spread = (i - (n - 1) / 2) * (V ? 16 : 44);
          const x = fin + spread * (1 - close);
          const chars = Array.from(r);
          const size = Math.min(kit.item(V ? 60 : 62), (colH - 60) / Math.max(1, chars.length) / 1.1, cw * 0.56);
          return (
            <div key={i} style={{ position: "absolute", left: x, top: 40, width: cw, height: colH, boxSizing: "border-box", transform: `translateY(${f2((1 - rise) * colH)}px)`, background: `linear-gradient(90deg,#0b0c11,${kit.a}aa 34%,${kit.a}66 62%,#0a0b0f)`, borderLeft: `1px solid ${kit.line}66`, borderRight: `1px solid ${kit.line}66` }}>
              <div style={{ position: "absolute", inset: 0, backgroundImage: `linear-gradient(90deg,rgba(0,0,0,.28) 2px,transparent 2px)`, backgroundSize: `${f2(cw / 6)}px 100%` }} />
              {r && <div style={{ position: "absolute", inset: 0, writingMode: "vertical-rl", display: "flex", alignItems: "center", justifyContent: "center", font: `500 ${f2(size)}px/1.1 ${kit.sans}`, color: kit.ink, whiteSpace: "nowrap", letterSpacing: ".1em" }}>{r}</div>}
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: X0 - 40, width: AW + 80, top: beamY - (1 - drop) * (beamY + beamH + 60) - leave * (beamY + beamH + 60), height: beamH, boxSizing: "border-box", overflow: "hidden", ...kit.sheet(1), background: `linear-gradient(170deg,${kit.a}88,#0c0d12 78%)`, borderRadius: 2, boxShadow: `0 28px 60px rgba(0,0,0,.7),inset 0 1px 0 ${kit.line}` }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: (beamH - blockH) / 2, textAlign: "center" }}>
          {box.lines.map((l, i) => <div key={i} style={{ font: `${Math.max(kit.zhWeight, 600)} ${box.px}px/1.22 ${kit.sans}`, letterSpacing: ".05em", color: kit.ink, whiteSpace: "nowrap" }}>{l}</div>)}
        </div>
      </div>
      {note && <div style={{ position: "absolute", left: X0, top: floor + 8, width: AW }}><NoteText kit={kit} note={note} w={AW} a={eOut(prog(t, dropAt + 0.5, 0.6)) * (1 - cl(leave / 0.5))} align="center" /></div>}
    </div>
  );
}

function FinVerdict({ params, playToken }: EffectProps<FinVerdictParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const text = String(params.text || "");
  const raw = String(params.items || "") || (text === DEMO_TEXT ? DEMO_BASIS : "");
  const ctx: Ctx = { kit, text, note: String(params.note || ""), basis: finRows(raw).map((r) => r.parts[0]).filter(Boolean), out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(1)}>
        {layout === "funnel" && <Funnel {...ctx} />}
        {layout === "axis" && <Axis {...ctx} />}
        {layout === "lintel" && <Lintel {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finVerdictDef: EffectDef<FinVerdictParams> = {
  id: "fin-verdict",
  hideControls: ["panelShape",  "colorB"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinVerdict",
  description: "几条依据收成一句结论 · 汇流、收束、立柱三种版式,依据向中线汇聚,结论撑开或压下;人缩成小头像",
  tags: ["塌缩收拢", "生长描画"],
  fn: "verdict",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  pipAt: finPipAt("right"),
  defaults: { text: DEMO_TEXT, note: "", items: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  controls: [
    { key: "text", label: "结论", type: "textarea", rows: 2 },
    { key: "note", label: "一句话(可空)", type: "text" },
    { key: "items", label: "依据,一行一条,用 | 或换行隔开(可空,留空只有线)", type: "textarea", rows: 4 },
    CAM_CONTROL,
    ...finStyleControls([{ label: "汇流", value: "funnel" }, { label: "收束", value: "axis" }, { label: "立柱", value: "lintel" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinVerdict,
};

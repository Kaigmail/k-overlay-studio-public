import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eCam, eOut, f2, finFit, finFitLines, finHash, finPipAt, finStyleControls, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinFlipboardParams {
  value: string;
  unit: string;
  label: string;
  note: string;
  camSrc?: string;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; value: string; unit: string; label: string; note: string; out: number }

const LAYOUTS = ["board", "pixels", "corridor"] as const;

/** 一位字的翻动序列:数字从前面几位转过来,其他字只从空牌翻一下 */
function seqOf(ch: string, seed: number, i: number): string[] {
  if (!/\d/.test(ch)) return [" ", ch];
  const n = 5 + Math.floor(finHash(seed, `flap${i}`) * 5);
  const end = Number(ch);
  return [" ", ...Array.from({ length: n + 1 }, (_, k) => String((end - n + k + 20) % 10))];
}

/** 一块翻牌:上半片翻下来盖住下半片。两个阶段各用一片,永远不露出镜像的字 */
function Flap({ kit, ch, i, at, w, h, px, font, step = 0.085, back = -1, hot = false }: { kit: FinKit; ch: string; i: number; at: number; w: number; h: number; px: number; font?: string; step?: number; back?: number; hot?: boolean }) {
  const seq = seqOf(ch, kit.seed, i);
  const s0 = (kit.t - at) / step;
  // 退场:从最后一个字翻回空牌
  const b = back >= 0 ? cl((kit.t - back) / 0.14) : 0;
  const cells = b > 0 ? [ch, " "] : seq;
  const s = b > 0 ? b : Math.max(0, Math.min(seq.length - 1, s0));
  const k = Math.min(cells.length - 2, Math.floor(s));
  const u = s >= cells.length - 1 ? 1 : s - k;
  const cur = cells[Math.max(0, k)], next = cells[Math.max(0, k) + 1];
  const settled = s0 - seq.length + 1;
  const flash = b === 0 && settled >= 0 ? Math.exp(-settled * step * 5) : 0;
  const color = hot ? kit.hi : kit.ink;
  const face = (c: string, half: "top" | "bottom", extra?: CSSProperties) => (
    <div data-audit-skip="" style={{ position: "absolute", left: 0, width: w, height: h / 2, top: half === "top" ? 0 : h / 2, overflow: "hidden", background: half === "top" ? "linear-gradient(180deg,#2b2d35,#1b1c22)" : "linear-gradient(180deg,#15161b,#20222a)", borderRadius: half === "top" ? "5px 5px 0 0" : "0 0 5px 5px", ...extra }}>
      <div style={{ position: "absolute", left: 0, width: w, height: h, top: half === "top" ? 0 : -h / 2, display: "flex", alignItems: "center", justifyContent: "center", font: font ?? `${Math.max(kit.numWeight, 500)} ${px}px ${kit.num}`, color, whiteSpace: "nowrap", textShadow: flash > 0.02 ? `0 0 ${f2(flash * 40)}px ${kit.hi}` : undefined }}>{c}</div>
    </div>
  );
  return (
    <div data-audit-box={ch} style={{ position: "relative", width: w, height: h, flex: "none", perspective: h * 3.2, boxShadow: `0 14px 30px rgba(0,0,0,.55),0 0 0 1px ${flash > 0.02 ? kit.line : "rgba(245,240,228,.14)"}`, borderRadius: 5 }}>
      {face(next, "top")}
      {face(u >= 1 ? next : cur, "bottom")}
      {u < 0.5 && face(cur, "top", { transformOrigin: "50% 100%", transform: `rotateX(${f2(-u * 180)}deg)`, filter: `brightness(${f2(1 - u)})` })}
      {u >= 0.5 && u < 1 && face(next, "bottom", { transformOrigin: "50% 0", transform: `rotateX(${f2((1 - u) * 180)}deg)`, filter: `brightness(${f2(u)})` })}
      <div style={{ position: "absolute", left: 0, right: 0, top: h / 2 - 1, height: 2, background: "#05060a" }} />
    </div>
  );
}

const Label = ({ kit, text, a, left, top, w, align = "left", px }: { kit: FinKit; text: string; a: number; left: number; top: number; w: number; align?: "left" | "center" | "right"; px?: number }) => {
  if (!text) return null;
  const n = finFitLines(text, px ?? kit.title(kit.V ? 66 : 68), w, 0.16, 2);
  return <div style={{ position: "absolute", left, top, width: w, textAlign: align, opacity: f2(a) }}>{n.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${n.px}px/1.3 ${kit.sans}`, letterSpacing: ".16em", color: kit.ink, whiteSpace: "nowrap" }}>{l}</div>)}</div>;
};
const Note = ({ kit, text, a, left, top, w, align = "left" }: { kit: FinKit; text: string; a: number; left: number; top: number; w: number; align?: "left" | "center" | "right" }) => {
  if (!text) return null;
  const n = finFitLines(text, kit.item(kit.V ? 44 : 42), w, 0.08, 2);
  return <div style={{ position: "absolute", left, top, width: w, textAlign: align, opacity: f2(a) }}>{n.lines.map((l, i) => <div key={i} style={{ font: `400 ${n.px}px/1.5 ${kit.sans}`, letterSpacing: ".08em", color: "rgba(245,240,228,.72)", whiteSpace: "nowrap" }}>{l}</div>)}</div>;
};

const settleTime = (chars: string[], gap: number, step = 0.085) => 0.5 + chars.length * gap + 10 * step;

/** 版式一 · 倾斜大屏:一整面站台牌,上下几排空牌暗着,中间一排逐位翻到位;退场时逐位翻回空牌,屏往后退 */
function Board({ kit, value, unit, label, note }: Ctx) {
  const { t, V, W, D } = kit;
  const chars = Array.from(value);
  const unitChars = Array.from(unit);
  const n = chars.length + unitChars.length * 0.55;
  const area = V ? 900 : 1300;
  const gap = V ? 8 : 12;
  const w = Math.min(V ? 210 : 260, (area - gap * (chars.length + unitChars.length)) / Math.max(1, n));
  const h = w * 1.5;
  const uw = w * 0.55, uh = uw * 1.5;
  const cols = Math.ceil(area / (V ? 58 : 64));
  const ghostW = area / cols - 6, ghostH = ghostW * 1.45;
  const exitAt = Number.isFinite(D) ? D - 1.05 : Infinity;
  const tilt = eCam(prog(t, 0, 0.9));
  const leave = kit.out(0.8);
  const rows = V ? 3 : 2;
  const totalW = chars.length * (w + gap) + unitChars.length * (uw + gap) - gap;
  const end = settleTime(chars, 0.16);
  const cx = V ? W / 2 : 800, cy = V ? 1000 : 530;
  const ghosts = (key: string) => (
    <div key={key} style={{ display: "flex", gap: 6, justifyContent: "center", opacity: f2(0.72 * eOut(prog(t, 0.05, 0.5))) }}>
      {Array.from({ length: cols }, (_, k) => <div key={k} style={{ width: ghostW, height: ghostH, flex: "none", borderRadius: 3, background: "linear-gradient(180deg,#1c1d23 49%,#050609 49%,#050609 51%,#15161b 51%)", boxShadow: "0 0 0 1px rgba(245,240,228,.07)" }} />)}
    </div>
  );
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: kit.H, perspective: 1900, perspectiveOrigin: `${cx}px ${cy}px` }}>
      <div style={{ position: "absolute", left: cx, top: cy, transformStyle: "preserve-3d", transform: `rotateY(${f2((1 - tilt) * 26 - (V ? 8 : 15) + kit.sway("ry", 1))}deg) rotateX(${f2(6 + kit.sway("rx", 0.6))}deg) translateZ(${f2(-leave * 620)}px)`, opacity: f2(1 - cl((leave - 0.55) / 0.45)) }}>
        <div style={{ position: "absolute", left: 0, top: 0, transform: "translate(-50%,-50%)", display: "flex", flexDirection: "column", gap: 10, alignItems: "center", width: area + 60, padding: 30, ...kit.sheet(1), borderRadius: 4 }}>
          {Array.from({ length: rows }, (_, k) => ghosts(`u${k}`))}
          <div style={{ display: "flex", gap, alignItems: "flex-end", width: totalW, margin: "14px 0" }}>
            {chars.map((c, i) => <Flap key={i} kit={kit} ch={c} i={i} at={0.5 + i * 0.16} w={w} h={h} px={h * 0.72} back={exitAt + i * 0.04} />)}
            {unitChars.map((c, i) => <Flap key={`u${i}`} kit={kit} ch={c} i={100 + i} at={end + i * 0.1} w={uw} h={uh} px={uh * 0.6} font={`${kit.zhWeight} ${f2(uh * 0.6)}px ${kit.sans}`} back={exitAt} hot />)}
          </div>
          {Array.from({ length: rows }, (_, k) => ghosts(`d${k}`))}
        </div>
      </div>
      <div style={{ opacity: f2(1 - cl(leave / 0.45)) }}>
        <Label kit={kit} text={label} a={eOut(prog(t, end, 0.6))} left={V ? 66 : 100} top={V ? 520 : 34} w={V ? 660 : 1400} />
        <Note kit={kit} text={note} a={eOut(prog(t, end + 0.35, 0.6))} left={V ? 66 : 100} top={V ? 1430 : 972} w={V ? 948 : 1400} />
      </div>
    </div>
  );
}

const GLYPH: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"], "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"], "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"], "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"], "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"], "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ".": ["0", "0", "0", "0", "0", "0", "1"], ",": ["00", "00", "00", "00", "00", "01", "10"], "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"], "-": ["0000", "0000", "0000", "1111", "0000", "0000", "0000"],
};
export const pixelFits = (value: string) => value !== "" && Array.from(value).every((c) => GLYPH[c]);

/** 版式二 · 翻牌墙:满屏小牌全是暗面,数字由一片片小牌翻亮拼出来;退场时整面墙从左到右翻回去 */
function Pixels({ kit, value, unit, label, note, out }: Ctx) {
  const { t, V, W, H, D } = kit;
  const chars = Array.from(value);
  const bitsW = chars.reduce((s, c) => s + GLYPH[c][0].length + 1, -1);
  const areaW = V ? W - 120 : W - 220;
  let scale = 3;
  let cell = 44;
  while (scale > 1 && bitsW * scale * (V ? 22 : 24) > areaW) scale--;
  cell = Math.min(V ? 44 : 48, Math.max(16, areaW / (bitsW * scale)));
  const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);
  const lit = new Set<string>();
  const gw = bitsW * scale, gh = 7 * scale;
  const c0 = Math.floor((cols - gw) / 2), r0 = Math.floor((V ? 1000 : 425) / cell - gh / 2);
  let cursor = 0;
  for (const c of chars) {
    const g = GLYPH[c];
    g.forEach((row, ry) => Array.from(row).forEach((bit, rx) => {
      if (bit === "1") for (let a = 0; a < scale; a++) for (let b = 0; b < scale; b++) lit.add(`${c0 + cursor + rx * scale + a},${r0 + ry * scale + b}`);
    }));
    cursor += (g[0].length + 1) * scale;
  }
  const exitAt = Number.isFinite(D) ? D - 1.05 : Infinity;
  const inSweep = 1.5;
  const rects = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const on = lit.has(`${x},${y}`);
    const jit = finHash(kit.seed, `c${x}.${y}`);
    const at = 0.25 + (x / cols) * inSweep + jit * 0.28;
    const u = prog(t, at, 0.2);
    const bk = prog(t, exitAt + (x / cols) * 0.7 + jit * 0.08, 0.18);
    const face = u < 0.5 ? 0 : 1;
    const sq = Math.abs(Math.cos(u * Math.PI)) * Math.abs(Math.cos(bk * Math.PI));
    const size = cell - 3;
    const fill = bk >= 0.5 ? "#101116" : on && face ? kit.hi : face ? (jit > 0.9 ? "#24262f" : "#191a21") : "#101116";
    rects.push(<rect key={`${x}.${y}`} x={x * cell + 1.5} y={y * cell + 1.5 + (size * (1 - sq)) / 2} width={size} height={Math.max(0.5, size * sq)} rx={2} fill={fill} />);
  }
  const textY = (r0 + gh) * cell + 24;
  const end = 0.25 + inSweep + 0.5;
  const leave = cl(out / 0.5);
  const plate = (children: React.ReactNode) => <div style={{ position: "absolute", left: V ? 56 : 92, top: textY, width: V ? 968 : 1420, padding: "20px 30px 24px", boxSizing: "border-box", background: "rgba(8,9,13,.9)", borderLeft: `3px solid ${kit.line}`, opacity: f2(eOut(prog(t, end, 0.6)) * (1 - leave)), transform: `translateX(${f2(leave * -60)}px)`, minHeight: 90 }}>{children}</div>;
  const unitPx = finFit(unit, kit.title(V ? 96 : 96), V ? 700 : 1200, 0.1);
  const labelFit = label ? finFitLines(label, kit.title(V ? 56 : 54), V ? 900 : 1340, 0.14, 2) : null;
  const noteFit = note ? finFitLines(note, kit.item(V ? 42 : 38), V ? 900 : 1340, 0.08, 2) : null;
  return (
    <>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>{rects}</svg>
      {(unit || label || note) && plate(<>
        {unit && <div style={{ font: `${kit.zhWeight} ${unitPx}px/1.15 ${kit.sans}`, letterSpacing: ".1em", color: kit.hi, whiteSpace: "nowrap" }}>{unit}</div>}
        {labelFit && labelFit.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${labelFit.px}px/1.35 ${kit.sans}`, letterSpacing: ".14em", color: kit.ink, whiteSpace: "nowrap" }}>{l}</div>)}
        {noteFit && noteFit.lines.map((l, i) => <div key={i} style={{ font: `400 ${noteFit.px}px/1.5 ${kit.sans}`, letterSpacing: ".08em", color: "rgba(245,240,228,.72)", whiteSpace: "nowrap" }}>{l}</div>)}
      </>)}
    </>
  );
}

/** 版式三 · 走廊:一排牌沿墙伸向纵深,近大远小,翻动从近处传到远处;退场时镜头沿着墙冲过去 */
function Corridor({ kit, value, unit, label, note }: Ctx) {
  const { t, V, W, D } = kit;
  const chars = [...Array.from(value)];
  const unitChars = Array.from(unit);
  const len = V ? 1120 : 1720;
  const gap = 14;
  const n = chars.length + unitChars.length * 0.6;
  const w = Math.min(V ? 230 : 330, (len - gap * (chars.length + unitChars.length)) / Math.max(1, n));
  const h = w * 1.5;
  const exitAt = Number.isFinite(D) ? D - 1.05 : Infinity;
  const leave = kit.out(0.8);
  const enter = eCam(prog(t, 0, 1.1));
  const x0 = V ? 28 : 50, cy = V ? 1000 : 480;
  const end = settleTime(chars, 0.13);
  const wallH = h + (V ? 420 : 340);
  const uw = w * 0.6, uh = uw * 1.5;
  const planeW = chars.length * (w + gap) + unitChars.length * (uw + gap);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: kit.H, perspective: V ? 1050 : 1500, perspectiveOrigin: `${V ? W * 0.72 : W * 0.7}px ${cy}px`, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: x0, top: cy, transformStyle: "preserve-3d", transformOrigin: "0 0", transform: `translateX(${f2(-leave * (planeW + 400))}px) translateZ(${f2((1 - enter) * -500 + leave * 500)}px) rotateY(${f2(V ? 30 : 36)}deg)` }}>
        <div style={{ position: "absolute", left: -240, top: -wallH / 2, width: len + 900, height: wallH, background: `linear-gradient(90deg,${kit.a}aa,${kit.b}55 45%,transparent 88%)`, borderTop: `2px solid ${kit.line}`, borderBottom: `2px solid ${kit.line}`, opacity: f2(enter) }} />
        <div style={{ position: "absolute", left: 0, top: -h / 2, display: "flex", gap, alignItems: "flex-end", width: planeW }}>
          {chars.map((c, i) => <Flap key={i} kit={kit} ch={c} i={i} at={0.55 + i * 0.13} w={w} h={h} px={h * 0.74} back={exitAt} />)}
          {unitChars.map((c, i) => <Flap key={`u${i}`} kit={kit} ch={c} i={100 + i} at={end + i * 0.08} w={uw} h={uh} px={uh * 0.6} font={`${kit.zhWeight} ${f2(uh * 0.6)}px ${kit.sans}`} back={exitAt} hot />)}
        </div>
      </div>
      <div style={{ opacity: f2(1 - cl(leave / 0.4)), transform: `translateX(${f2(-leave * 120)}px)` }}>
        <Label kit={kit} text={label} a={eOut(prog(t, end, 0.6))} left={V ? 66 : 100} top={V ? 500 : 66} w={V ? 660 : 1400} />
        <Note kit={kit} text={note} a={eOut(prog(t, end + 0.35, 0.6))} left={V ? 66 : 100} top={V ? 1450 : 960} w={V ? 948 : 1400} />
      </div>
    </div>
  );
}

function FinFlipboard({ params, playToken }: EffectProps<FinFlipboardParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const pick = kit.layout(LAYOUTS);
  const value = String(params.value ?? "");
  // 翻牌墙只有数字和常用符号的点阵;写了别的字就退回倾斜大屏,不丢字
  const layout = pick === "pixels" && !pixelFits(value) ? "board" : pick;
  const ctx: Ctx = { kit, value, unit: String(params.unit || ""), label: String(params.label || ""), note: String(params.note || ""), out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(kit.tail())}>
        {layout === "board" && <Board {...ctx} />}
        {layout === "pixels" && <Pixels {...ctx} />}
        {layout === "corridor" && <Corridor {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finFlipboardDef: EffectDef<FinFlipboardParams> = {
  id: "fin-flipboard",
  hideControls: ["panelShape"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinFlipboard",
  description: "翻牌屏数字 · 倾斜大屏、翻牌墙、走廊三种版式,每一位依次翻动停住;人缩成小头像",
  tags: ["滚动计数", "翻转轮换"],
  fn: "metric",
  selfPosition: true,
  selfExit: true,
  vTier: "still",

  pipAt: finPipAt("right"),
  defaults: { value: "92.4", unit: "", label: "", note: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { unit: "亿", label: "全年净利润" },
  controls: [
    { key: "value", label: "数字", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "label", label: "这是什么数(可空)", type: "text" },
    { key: "note", label: "来源或一句话(可空)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "倾斜大屏", value: "board" }, { label: "翻牌墙(只认数字和 . , % + -)", value: "pixels" }, { label: "走廊", value: "corridor" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinFlipboard,
};

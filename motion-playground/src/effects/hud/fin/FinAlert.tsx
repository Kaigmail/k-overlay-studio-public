import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_SHADOW, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eBack, eCam, eOut, f2, finFitLines, finPipAt, finRows, finStyleControls, finWhen, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinAlertParams {
  items: string;
  text: string;
  note: string;
  camSrc?: string;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; items: string[]; text: string; note: string; when: number[]; textAt: number; level: number; out: number }

const LAYOUTS = ["tide", "monitor", "crack"] as const;
const RED = "#E5383B";

/** 一行字放进 w × pitch:先折两行,还放不下就缩 */
function fitRow(s: string, base: number, w: number, pitch: number) {
  const f = finFitLines(s, Math.min(base, pitch * 0.74), w, 0.04, pitch > base * 1.9 ? 2 : 1);
  const px = Math.min(f.px, pitch / (f.lines.length * 1.24));
  return { px, lines: f.lines };
}

function Rows({ kit, lines, px, color, weight = 600 }: { kit: FinKit; lines: string[]; px: number; color: string; weight?: number }) {
  return <>{lines.map((l, i) => <div key={i} style={{ font: `${weight} ${f2(px)}px/1.24 ${kit.sans}`, letterSpacing: ".04em", color, whiteSpace: "nowrap" }}>{l}</div>)}</>;
}

function Note({ kit, note, a, x, y, w }: { kit: FinKit; note: string; a: number; x: number; y: number; w: number }) {
  if (!note) return null;
  const f = finFitLines(note, kit.item(kit.V ? 40 : 36), w, 0.08, 1);
  return <div style={{ position: "absolute", left: x, top: y, width: w, opacity: f2(a), whiteSpace: "nowrap", font: `400 ${f.px}px/1.4 ${kit.sans}`, letterSpacing: ".08em", color: "rgba(245,240,228,.8)", textShadow: FIN_SHADOW }}>{f.lines[0]}</div>;
}

/** 版式一 · 涨潮:一开始干干净净,每念一条红就涨一截,字从水面浮上来;退场时潮水退下去,把字一起带走 */
function Tide({ kit, items, text, note, when, textAt, level, out }: Ctx) {
  const { t, V, W, H } = kit;
  const drain = eCam(cl(out / 0.9));
  const lv = level * (1 - drain);
  const surface = H - lv * (V ? 1460 : 960);
  const x0 = V ? 70 : 120, w = V ? 930 : 1240;
  const top = V ? 610 : 90;
  const bottom = text ? (V ? 1200 : 760) : V ? 1500 : 1000;
  const pitch = Math.min((bottom - top) / items.length, V ? 210 : 230);
  const wave = (ph: number, amp: number) => {
    const pts = Array.from({ length: 25 }, (_, i) => `${f2((i * W) / 24)},${f2(surface + amp * Math.sin(i * 0.6 + t * 1.5 + ph + kit.seed))}`);
    return `M 0 ${H} L ${pts.join(" L ")} L ${W} ${H} Z`;
  };
  const after = text ? eCam(prog(t, textAt, 0.6)) : 0;
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: RED, opacity: f2(lv * 0.16) }} />
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs><linearGradient id="fin-alert-tide" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={RED} stopOpacity=".62" /><stop offset=".55" stopColor="#7c1016" stopOpacity=".72" /><stop offset="1" stopColor="#3a0609" stopOpacity=".9" /></linearGradient></defs>
        <path d={wave(1.2, 16)} fill={RED} opacity=".22" />
        <path d={wave(0, 11)} fill="url(#fin-alert-tide)" />
      </svg>
      {items.map((s, i) => {
        const k = eOut(prog(t, when[i], 0.75));
        if (k <= 0) return null;
        const f = fitRow(s, kit.item(V ? 92 : 116), w, pitch);
        const y = top + i * pitch;
        const fresh = 1 - cl((t - when[i] - 0.6) / 0.9);
        const sink = eCam(cl((drain - (i / items.length) * 0.35) / 0.65));
        return (
          <div key={i} style={{ position: "absolute", left: x0, top: y, height: pitch, display: "flex", flexDirection: "column", justifyContent: "center", opacity: f2(k * (1 - after * 0.22) * (1 - cl(sink * 1.3))), transform: `translateY(${f2((1 - k) * 150 + sink * 320)}px)`, filter: k < 0.98 ? `blur(${f2((1 - k) * 10)}px)` : undefined, textShadow: FIN_SHADOW }}>
            <Rows kit={kit} lines={f.lines} px={f.px} color={fresh > 0 ? "#fff" : "rgba(255,236,232,.94)"} />
          </div>
        );
      })}
      {text && (() => {
        const f = finFitLines(text, kit.title(V ? 92 : 96), V ? 930 : 1240, 0.08, 2);
        const k = eBack(prog(t, textAt, 0.7));
        return (
          <div style={{ position: "absolute", left: x0, top: V ? 1250 : 800, opacity: f2(cl(k * 2) * (1 - cl(out / 0.45))), transform: `translateY(${f2((1 - k) * 60)}px)` }}>
            <div style={{ width: mix(0, V ? 300 : 420, eCam(prog(t, textAt, 0.5))), height: 3, background: kit.line, marginBottom: 16 }} />
            {f.lines.map((l, i) => <div key={i} style={{ font: `${Math.max(kit.zhWeight, 700)} ${f.px}px/1.2 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink, whiteSpace: "nowrap", textShadow: FIN_SHADOW }}>{l}</div>)}
          </div>
        );
      })()}
      <Note kit={kit} note={note} a={cl((t - 0.4) / 0.5) * (1 - cl(out / 0.4))} x={V ? 70 : 120} y={V ? 500 : 36} w={V ? 600 : 1240} />
    </>
  );
}

/** 版式二 · 告警屏:倾斜的监视屏,心电线本来平稳,一条痛点亮一盏红灯,线越跳越乱;退场像断电,屏幕塌成一条亮线 */
function Monitor({ kit, items, text, note, when, textAt, level, out }: Ctx) {
  const { t, V, W } = kit;
  const x0 = V ? 44 : 90, w = V ? 992 : 1340, y0 = V ? 610 : 70, h = V ? 920 : 930;
  const bannerH = text ? (V ? 190 : 150) : 0;
  const graphH = V ? 150 : 170;
  const noteH = note ? 56 : 0;
  const rowsH = h - graphH - bannerH - noteH - 60;
  const pitch = Math.min(rowsH / items.length, V ? 170 : 170);
  const collapseY = eCam(cl(out / 0.55)), collapseX = eCam(cl((out - 0.5) / 0.5));
  const graphW = w - 80;
  const line = Array.from({ length: 121 }, (_, i) => {
    const x = (i / 120) * graphW;
    const ph = i * 0.42 - t * 6;
    const spike = Math.pow(Math.max(0, Math.sin(ph * 0.5 + kit.r("spike", 0, 6))), 16) * (20 + level * 62);
    const jitter = level * 22 * Math.sin(ph * 2.3 + kit.seed) * Math.sin(ph * 0.71);
    return `${f2(x)},${f2(graphH / 2 - spike * (i % 2 ? 1 : -0.4) - jitter)}`;
  }).join(" ");
  const lineColor = level > 0.05 ? RED : kit.hi;
  const pulse = level * (0.55 + 0.25 * Math.sin(t * 4.6));
  const inK = eCam(prog(t, 0, 0.7));
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse at 45% 50%,transparent 34%,${RED}aa 110%)`, opacity: f2(pulse * (1 - collapseY)) }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: kit.H, perspective: 2100, perspectiveOrigin: `${x0 + w / 2}px ${y0 + h / 2}px` }}>
        <div style={{ position: "absolute", left: x0, top: y0, width: w, height: h, boxSizing: "border-box", overflow: "hidden", ...kit.sheet(1), border: `1.5px solid ${mix(0, 1, level) > 0.3 ? RED : kit.line}`, transform: `rotateY(${f2((1 - inK) * 24 + (V ? -2.5 : -5) + kit.sway("my", 0.6))}deg) rotateX(${f2(V ? 2 : 3)}deg) scale(${f2(mix(1, 0, collapseX))},${f2(mix(1, 0.004, collapseY))})`, opacity: f2(inK) }}>
          <svg width={graphW} height={graphH} style={{ position: "absolute", left: 40, top: 26, overflow: "hidden" }}>
            {[0.25, 0.5, 0.75].map((y) => <line key={y} x1={0} x2={graphW} y1={graphH * y} y2={graphH * y} stroke="rgba(245,240,228,.1)" />)}
            <polyline points={line} fill="none" stroke={lineColor} strokeWidth={3} style={{ filter: `drop-shadow(0 0 7px ${lineColor})` }} />
          </svg>
          {items.map((s, i) => {
            const on = eBack(prog(t, when[i], 0.5));
            const a = cl(prog(t, 0.4 + i * 0.1, 0.4));
            const lamp = prog(t, when[i], 0.25);
            const f = fitRow(s, kit.item(V ? 74 : 86), w - 160, pitch);
            const size = Math.min(34, pitch * 0.42);
            return (
              <div key={i} style={{ position: "absolute", left: 40, right: 40, top: graphH + 44 + i * pitch, height: pitch, display: "flex", alignItems: "center", gap: 34, borderTop: "1px solid rgba(245,240,228,.12)", opacity: f2(a) }}>
                <div style={{ flex: `0 0 ${size}px`, height: size, borderRadius: "50%", boxSizing: "border-box", background: lamp > 0 ? RED : "transparent", border: `2px solid ${lamp > 0 ? RED : "rgba(245,240,228,.3)"}`, boxShadow: lamp > 0 ? `0 0 ${f2(10 + 22 * Math.abs(Math.sin(t * 3 + i)))}px ${RED}` : "none", transform: `scale(${f2(mix(1, on, lamp > 0 ? 1 : 0))})` }} />
                <div style={{ opacity: f2(lamp > 0 ? 1 : 0.22), transform: `translateX(${f2((1 - cl(on)) * 26)}px)` }}><Rows kit={kit} lines={f.lines} px={f.px} color={kit.ink} /></div>
              </div>
            );
          })}
          {note && <div style={{ position: "absolute", left: 40, right: 40, top: h - bannerH - noteH - 8, opacity: f2(cl((t - 0.6) / 0.5)) }}><Rows kit={kit} lines={finFitLines(note, kit.item(32), w - 80, 0.06, 1).lines} px={finFitLines(note, kit.item(32), w - 80, 0.06, 1).px} color="rgba(245,240,228,.7)" weight={400} /></div>}
          {text && (() => {
            const f = finFitLines(text, kit.title(V ? 76 : 70), w - 90, 0.06, V ? 2 : 1);
            const k = eCam(prog(t, textAt, 0.5));
            return (
              <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: bannerH, background: RED, display: "flex", flexDirection: "column", justifyContent: "center", paddingLeft: 40, boxSizing: "border-box", clipPath: `inset(0 ${f2((1 - k) * 100)}% 0 0)` }}>
                {f.lines.map((l, i) => <div key={i} style={{ font: `${Math.max(kit.zhWeight, 700)} ${f.px}px/1.2 ${kit.sans}`, letterSpacing: ".05em", color: "#fff", whiteSpace: "nowrap" }}>{l}</div>)}
              </div>
            );
          })()}
        </div>
      </div>
      {collapseY > 0.6 && collapseX < 1 && <div style={{ position: "absolute", left: x0 + (w / 2) * collapseX, top: y0 + h / 2 - 2, width: w * (1 - collapseX), height: 4, background: "#fff", boxShadow: `0 0 30px #fff,0 0 70px ${RED}` }} />}
    </>
  );
}

/** 版式三 · 裂纹:一块完好的黑玻璃,念一条就撞出一片裂纹,红光从缝里渗出来;退场时玻璃沿斜线裂成两半,上下分开 */
function Crack({ kit, items, text, note, when, textAt, level, out }: Ctx) {
  const { t, V, W, H } = kit;
  const x0 = V ? 60 : 110, w = V ? 950 : 1290;
  const top = V ? 620 : 90;
  const bottom = text ? (V ? 1260 : 770) : V ? 1510 : 990;
  const pitch = (bottom - top) / items.length;
  const split = eCam(cl(out / 0.85));
  const cut = kit.r("cut", 0.35, 0.6) * H;
  const glass = (
    <>
      <div style={{ position: "absolute", left: V ? 24 : 40, top: V ? 500 : 30, right: V ? 24 : 300, bottom: V ? 280 : 30, background: "linear-gradient(135deg,rgba(255,255,255,.075),rgba(255,255,255,.012) 38%,rgba(255,255,255,.05) 62%,rgba(255,255,255,.01))", border: "1px solid rgba(245,240,228,.22)", boxShadow: "0 40px 90px rgba(0,0,0,.6)" }} />
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse at 40% 50%,${RED}66,transparent 72%)`, opacity: f2(level) }} />
      {items.map((s, i) => {
        const hit = prog(t, when[i], 0.5);
        if (hit <= 0) return null;
        const f = fitRow(s, kit.item(V ? 84 : 108), w - 150, pitch);
        const y = top + i * pitch + pitch / 2;
        const ix = x0 + 40 + kit.r(`ix${i}`, 0, 24);
        const rays = Array.from({ length: 7 }, (_, r) => {
          const ang = (r / 7) * Math.PI * 2 + kit.r(`a${i}${r}`, -0.3, 0.3);
          let px = 0, py = 0;
          let d = `M 0 0`;
          for (let s2 = 0; s2 < 3; s2++) {
            const len = kit.r(`l${i}${r}${s2}`, 40, 110) * (r === 0 ? 2.4 : 1);
            const bend = ang + kit.r(`b${i}${r}${s2}`, -0.5, 0.5);
            px += Math.cos(bend) * len; py += Math.sin(bend) * len * 0.7;
            d += ` L ${f2(px)} ${f2(py)}`;
          }
          return d;
        });
        const draw = eOut(hit);
        const k = eOut(prog(t, when[i] + 0.1, 0.5));
        return (
          <div key={i}>
            <svg width={2} height={2} style={{ position: "absolute", left: ix, top: y, overflow: "visible" }}>
              <circle r={f2(8 + 60 * (1 - cl(hit * 2.4)))} fill="none" stroke="#fff" opacity={f2(1 - cl(hit * 2.4))} />
              {rays.map((d, r) => <path key={r} d={d} pathLength={1} fill="none" stroke={r % 2 ? RED : "#ffd9d2"} strokeWidth={r === 0 ? 2.6 : 1.5} strokeDasharray={`${f2(draw)} 1`} style={{ filter: `drop-shadow(0 0 7px ${RED})` }} />)}
              <circle r={5} fill="#fff" style={{ filter: `drop-shadow(0 0 10px ${RED})` }} />
            </svg>
            <div style={{ position: "absolute", left: ix + 70, top: y - pitch / 2, height: pitch, display: "flex", flexDirection: "column", justifyContent: "center", opacity: f2(k), transform: `translateX(${f2((1 - k) * 34)}px)`, textShadow: FIN_SHADOW }}>
              <Rows kit={kit} lines={f.lines} px={f.px} color={kit.ink} />
            </div>
          </div>
        );
      })}
      {text && (() => {
        const f = finFitLines(text, kit.title(V ? 90 : 88), w - 60, 0.08, V ? 2 : 1);
        const k = eOut(prog(t, textAt, 0.6));
        return (
          <div style={{ position: "absolute", left: x0 + 40, top: V ? 1300 : 810, opacity: f2(k), transform: `translateY(${f2((1 - k) * 30)}px)` }}>
            {f.lines.map((l, i) => <div key={i} style={{ font: `${Math.max(kit.zhWeight, 700)} ${f.px}px/1.22 ${kit.sans}`, letterSpacing: ".06em", color: kit.line, whiteSpace: "nowrap", textShadow: FIN_SHADOW }}>{l}</div>)}
          </div>
        );
      })()}
      <Note kit={kit} note={note} a={cl((t - 0.4) / 0.5)} x={x0 + 40} y={V ? 530 : 44} w={V ? 560 : w - 80} />
    </>
  );
  if (split <= 0) return glass;
  const up = `polygon(0 0,100% 0,100% ${f2(cut - 90)}px,62% ${f2(cut + 30)}px,38% ${f2(cut - 40)}px,0 ${f2(cut + 70)}px)`;
  const down = `polygon(0 ${f2(cut + 70)}px,38% ${f2(cut - 40)}px,62% ${f2(cut + 30)}px,100% ${f2(cut - 90)}px,100% 100%,0 100%)`;
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, clipPath: up, transform: `translate(${f2(-split * 40)}px,${f2(-split * 620)}px) rotate(${f2(-split * 5)}deg)` }}>{glass}</div>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, clipPath: down, transform: `translate(${f2(split * 40)}px,${f2(split * 760)}px) rotate(${f2(split * 4)}deg)` }}>{glass}</div>
    </>
  );
}

function FinAlert({ params, playToken }: EffectProps<FinAlertParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const items = finRows(params.items).map((r) => r.parts.join(",")).filter(Boolean);
  if (!items.length) items.push("");
  const text = String(params.text || "");
  const L = Number.isFinite(kit.D) ? kit.D : 9;
  const when = finWhen("", items.length, L - (text ? 2 : 0.6), 1, 1.35);
  const textAt = Math.min(when[items.length - 1] + 0.95, L - 2.2);
  const level = when.reduce((s, w) => s + eCam(prog(kit.t, w - 0.1, 0.9)), 0) / items.length;
  const ctx: Ctx = { kit, items, text, note: String(params.note || ""), when, textAt, level, out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(1)}>
        {layout === "tide" && <Tide {...ctx} />}
        {layout === "monitor" && <Monitor {...ctx} />}
        {layout === "crack" && <Crack {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finAlertDef: EffectDef<FinAlertParams> = {
  id: "fin-alert",
  hideControls: ["colorB"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinAlert",
  description: "痛点压红 · 涨潮、告警屏、裂纹三种版式,整洁的画面一条条变红,痛点逐条浮上来;人缩成小头像",
  tags: ["逐条落位", "光效发光"],
  fn: "flip",
  selfPosition: true,
  selfExit: true,
  vTier: "still",

  pipAt: finPipAt("right"),
  defaults: { items: "现金流越来越紧|客户开始压价|团队接连离职", text: "", note: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { text: "问题不在市场,在模式", note: "这三件事是同时来的" },
  controls: [
    { key: "items", label: "痛点,每行一条(也可用 | 隔开)", type: "textarea", rows: 4 },
    { key: "text", label: "最后那句话(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "涨潮", value: "tide" }, { label: "告警屏", value: "monitor" }, { label: "裂纹", value: "crack" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinAlert,
};

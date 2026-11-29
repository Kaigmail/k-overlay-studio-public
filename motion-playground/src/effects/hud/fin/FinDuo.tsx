import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FinDim, FinOverlay, FinScrim, cl, eBack, eCam, f2, finCurrent, finDrag, finFit, finOverlayControls, finPos, finRows, finWhen, mix, prog, useLinKit, type FinKit, finCap,
} from "./kit";

export interface FinDuoParams {
  /** 步骤,说明,英文(后两段可空)。行用 | 或换行隔开 */
  items: string;
  title: string;
  note: string;
  /** 固定停在第几步(从 1 数,留空按时间走) */
  current: string;
  times: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Step { name: string; desc: string; en: string }
interface Ctx { kit: FinKit; steps: Step[]; when: number[]; pos: number; out: number; title: string; note: string }

const Foot = ({ kit, text, a, style }: { kit: FinKit; text: string; a: number; style: React.CSSProperties }) =>
  text ? <div style={{ position: "absolute", font: `400 ${kit.item(26)}px ${kit.sans}`, letterSpacing: ".08em", color: "rgba(245,240,228,.78)", whiteSpace: "nowrap", textShadow: "0 2px 16px rgba(0,0,0,.8)", opacity: f2(a), ...style }}>{text}</div> : null;

/** 版式一 · 人前双卡:任何时候只有两张在人胸前。第二张亮起,第一张退后;步骤多时整排往左走 */
function Pair({ kit, steps, when, pos, out, title, note }: Ctx) {
  const { t, V, W } = kit;
  const n = steps.length;
  const w = V ? 400 : 440, h = V ? 340 : 250, gap = 96;
  const win = Math.max(0, Math.min(n - 2, pos - 1));
  // 第二张没来时,第一张站在正中;第二张来时一起让开
  const lone = n > 1 ? (1 - eCam(prog(t, when[1] - 0.25, 0.6))) * ((w + gap) / 2) : 0;
  const shownW = Math.min(n, 2) * w + (Math.min(n, 2) - 1) * gap;
  const top = V ? 1290 : 762; // 真人上量过:下巴最低到竖版 1340 附近的不算,横版 755;标题在竖版卡上方 64
  return (
    <div className="fin-drag lin-3d" {...finDrag} style={{ left: (W - shownW) / 2, top, width: shownW, height: h }}>
      {title && <div style={{ position: "absolute", ...(V ? { left: 0, right: 0, top: -64, textAlign: "center" as const } : { right: shownW + 28, width: 380, top: 8, textAlign: "right" as const }) /* 横版放上面会压到嘴 */, font: `${kit.zhWeight} ${kit.title(36)}px ${kit.sans}`, letterSpacing: ".2em", color: kit.ink, opacity: f2(cl((t - 0.3) / 0.4) * (1 - out)) }}>{title}</div>}
      <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `rotateX(${f2(4 + kit.sway("duo", 1.2))}deg)` }}>
        {steps.map((s, i) => {
          const x = (i - win) * (w + gap) + lone;
          const vis = cl(1.4 - Math.abs(i - win - 0.5));
          const k = eBack(prog(t, when[i], 0.6));
          const lit = 1 - cl(Math.abs(i - pos));
          const a = cl((t - when[i]) / 0.25) * vis * (1 - out);
          return (
            <div key={i} data-fx-role="label" style={{
              ...kit.sheet(lit), position: "absolute", left: x, top: 0, width: w, height: h, boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap",
              opacity: f2(a * mix(0.55, 1, lit)), transform: `translateY(${f2((1 - k) * 70 + out * 40)}px) translateZ(${f2(lit * 40)}px)`, backdropFilter: "blur(14px)",
            }}>
              <div style={{ font: `500 ${kit.item(20)}px ${kit.num}`, letterSpacing: ".26em", color: kit.line, textTransform: "uppercase" }}>{s.en || String(i + 1).padStart(2, "0")}</div>
              <div style={{ font: `${kit.zhWeight} ${kit.title(finFit(s.name, 112, w - 60, 0.02))}px ${kit.sans}`, color: kit.ink, margin: "14px 0", letterSpacing: ".02em" }}>{s.name}</div>
              {s.desc && <div style={{ font: `400 ${kit.item(finFit(s.desc, 28, w - 50))}px ${kit.sans}`, color: "rgba(245,240,228,.76)" }}>{s.desc}</div>}
            </div>
          );
        })}
        {steps.slice(1).map((_, i) => {
          const g = eCam(prog(t, when[i + 1] - 0.2, 0.55));
          const x = (i - win) * (w + gap) + w + 14 + lone;
          return (
            <svg key={i} width={gap - 28} height={40} style={{ position: "absolute", left: x, top: h / 2 - 20, overflow: "visible", opacity: f2(cl(1 - Math.abs(i - win) * 1.6) * (1 - out)) }}>
              <line x1={0} x2={(gap - 40) * g} y1={20} y2={20} style={{ stroke: kit.line, strokeWidth: 2.5 }} />
              {g > 0.9 && <path d={`M${gap - 50} 10L${gap - 36} 20L${gap - 50} 30`} fill="none" style={{ stroke: kit.line, strokeWidth: 2.5 }} />}
            </svg>
          );
        })}
      </div>
      <Foot kit={kit} text={note} a={cl((t - 1.2) / 0.5) * (1 - out)} style={V ? { left: 0, right: 0, textAlign: "center", top: h + 26 } : { right: shownW + 28, width: 380, textAlign: "right", top: title ? 66 : 8 }} />
    </div>
  );
}

/** 版式二 · 金线轨:不要卡片。人胸前以下一条金线,光点沿线走,走到哪一步,那一步的大字才立起来 */
function Rail({ kit, steps, when, pos, out, title, note }: Ctx) {
  const { t, V, W, H } = kit;
  const n = steps.length;
  const left = V ? 70 : 140, width = W - left * 2;
  const y = V ? 1390 : H - 190;
  const X = (i: number) => (n > 1 ? ((i + 0.5) / n) * width : width / 2);
  const grow = eCam(prog(t, 0.2, 0.9)) * (1 - out);
  const collapse = out;
  const slot = width / n;
  return (
    <div className="fin-drag" {...finDrag} style={{ left, top: y, width, height: 2 }}>
      {title && <div style={{ position: "absolute", left: 0, top: V ? -240 : -224, font: `${kit.zhWeight} ${kit.item(26)}px ${kit.sans}`, letterSpacing: ".16em", color: kit.line, textShadow: "0 2px 14px rgba(0,0,0,.8)", opacity: f2(cl((t - 0.4) / 0.4) * (1 - out)) }}>{title}</div>}
      <div style={{ position: "absolute", left: 0, top: 0, width: width * grow, height: 2, background: kit.line, boxShadow: "0 1px 10px rgba(0,0,0,.6)" }} />
      <div style={{ position: "absolute", left: X(pos) - 8, top: -7, width: 16, height: 16, borderRadius: 8, background: "#fff", boxShadow: `0 0 18px ${kit.hi},0 0 4px ${kit.hi}`, opacity: f2(cl((t - 0.6) / 0.3) * (1 - collapse)) }} />
      {steps.map((s, i) => {
        const k = eCam(prog(t, when[i], 0.65));
        const lit = 1 - cl(Math.abs(i - pos));
        const fall = eCam(cl(out * 1.6 - (n - 1 - i) * 0.12));
        const size = kit.title(finFit(s.name, V ? 112 : 124, slot - 24, 0.02));
        return (
          <div key={i} data-fx-role="label" style={{ position: "absolute", left: X(i) - slot / 2, width: slot, top: -170, height: 340, textAlign: "center", whiteSpace: "nowrap", opacity: f2(mix(0.42, 1, lit) * cl(k * 3)), textShadow: "0 3px 24px rgba(0,0,0,.85)" }}>
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 176, overflow: "hidden", height: size * 1.25 }}>
              <div style={{ font: `${kit.zhWeight} ${size}px/1.25 ${kit.sans}`, color: kit.ink, transform: `translateY(${f2((1 - k + fall) * 100)}%) scale(${f2(mix(0.86, 1, lit))})`, transformOrigin: "50% 100%" }}>{s.name}</div>
            </div>
            <div style={{ position: "absolute", left: 0, right: 0, top: 186, overflow: "hidden" }}>
              <div style={{ font: `400 ${kit.item(finFit(s.desc || "", 28, slot - 24))}px ${kit.sans}`, color: "rgba(245,240,228,.82)", transform: `translateY(${f2((-1 + k - fall) * 100)}%)` }}>{s.desc}</div>
            </div>
            <div style={{ position: "absolute", left: "50%", top: 164, width: 12, height: 12, marginLeft: -6, background: lit > 0.5 ? kit.hi : kit.line, transform: `rotate(45deg) scale(${f2(k)})` }} />
          </div>
        );
      })}
      <Foot kit={kit} text={note} a={cl((t - 1.5) / 0.5) * (1 - out)} style={{ right: 0, top: V ? 90 : 62 }} />
    </div>
  );
}

/** 版式三 · 错层阶梯:人的一侧,卡片一级级错开往下落,金色折线把上一级接到下一级 */
function Ladder({ kit, steps, when, pos, out, title, note }: Ctx) {
  const { t, V, zone: z } = kit;
  const shown = finCap(steps, 4, (name) => ({ name, desc: "", en: "" }));
  const n = shown.length;
  const headH = title ? 58 : 0;
  const gapY = 24;
  const rowH = Math.min(V ? 122 : 170, (z.h - headH - gapY * (n - 1)) / n);
  const top = z.y + (z.h - headH - n * rowH - gapY * (n - 1)) / 2;
  const w = z.w - (n - 1) * (V ? 56 : 34);
  const stepX = n > 1 ? (z.w - w) / (n - 1) : 0;
  const X = (i: number) => (z.dir > 0 ? i * stepX : z.w - w - i * stepX);
  return (
    <>
      <FinScrim kit={kit} opacity={cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag lin-3d" {...finDrag} style={{ left: z.x, top, width: z.w, height: z.h }}>
        {title && <div style={{ position: "absolute", top: 0, [z.align]: 0, font: `${kit.zhWeight} ${kit.title(32)}px ${kit.sans}`, letterSpacing: ".14em", color: kit.ink, opacity: f2(cl((t - 0.3) / 0.4) * (1 - out)) } as React.CSSProperties}>{title}</div>}
        <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `rotateY(${f2((V ? 0 : z.dir * 11) + kit.sway("lad", 1))}deg)` }}>
          {shown.map((s, i) => {
            const y = headH + i * (rowH + gapY);
            const k = eBack(prog(t, when[i], 0.55));
            const lit = 1 - cl(Math.abs(i - pos));
            const drop = eCam(cl(out * 1.5 - i * 0.14));
            const nameW = finFit(s.name, kit.title(62), w - 130, 0.02);
            return (
              <div key={i} data-fx-role="label" style={{
                ...kit.sheet(lit), position: "absolute", left: X(i), top: y, width: w, height: rowH, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 24, padding: "0 28px", whiteSpace: "nowrap", overflow: "hidden",
                opacity: f2(cl((t - when[i]) / 0.2) * mix(0.52, 1, lit) * (1 - drop)), transform: `translateY(${f2((1 - k) * -60 + drop * 90)}px) translateZ(${f2(lit * 34)}px)`,
              }}>
                <span style={{ font: `${kit.numWeight} ${kit.title(38)}px ${kit.num}`, color: kit.line }}>{i + 1}</span>
                <span style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                  <span style={{ font: `${kit.zhWeight} ${s.desc ? Math.min(nameW, 50) : nameW}px/1.15 ${kit.sans}`, color: kit.ink }}>{s.name}</span>
                  {s.desc && <span style={{ font: `400 ${kit.item(finFit(s.desc, 26, w - 130))}px ${kit.sans}`, color: "rgba(245,240,228,.72)" }}>{s.desc}</span>}
                </span>
              </div>
            );
          })}
          <svg width={z.w} height={z.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
            {steps.slice(1, n).map((_, i) => {
              const g = eCam(prog(t, when[i + 1] - 0.25, 0.4));
              const ax = X(i) + w * (z.dir > 0 ? 0.05 : 0.95), ay = headH + i * (rowH + gapY) + rowH;
              const by = ay + gapY;
              return <g key={i} opacity={f2(g * (1 - out))}><line x1={ax} x2={ax} y1={ay} y2={ay + gapY * g} style={{ stroke: kit.line, strokeWidth: 3 }} /><circle cx={ax} cy={by} r={4} style={{ fill: kit.line }} /></g>;
            })}
          </svg>
        </div>
        <Foot kit={kit} text={note} a={cl((t - 1.5) / 0.5) * (1 - out)} style={{ top: headH + n * (rowH + gapY) + 6, [z.align]: 0 }} />
      </div>
    </>
  );
}

const LAYOUTS = ["pair", "rail", "ladder"] as const;

/** 步骤:人留在画面里。人前双卡、金线轨、错层阶梯三种完全不同的摆法 */
function FinDuo({ params, playToken }: EffectProps<FinDuoParams>) {
  const kit = useLinKit(params, playToken);
  const { t, D, W, H } = kit;
  const steps: Step[] = finCap(finRows(params.items).filter((r) => r.parts[0]).map((r) => ({ name: r.parts[0], desc: r.parts[1] ?? "", en: r.parts[2] ?? "" })), 6, (name) => ({ name, desc: "", en: "" }));
  const when = finWhen(params.times, steps.length, D, 0.3, 1.6);
  const fixed = finCurrent(params.current, steps.length);
  const pos = fixed >= 0 ? fixed : finPos(when, t);
  const out = kit.out(0.55);
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, steps, when: fixed >= 0 ? when.map((w, i) => (i <= fixed ? w : Infinity)) : when, pos, out, title: String(params.title ?? ""), note: String(params.note ?? "") };
  const dim = eCam(prog(t, 0.05, 0.6)) * (1 - out);
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "pair" && <FinDim kit={kit}><div className="fin-scrim" style={{ left: 0, top: 0, width: W, height: H, transform: `translate(${-kit.ox}px,${-kit.oy}px)`, background: `linear-gradient(to top,rgba(6,7,10,${f2(dim * 0.56)}) 18%,rgba(6,7,10,${f2(dim * 0.3)}) 30%,rgba(6,7,10,${f2(dim * 0.1)}) 42%)` }} /></FinDim>}
      {layout === "pair" && <Pair {...ctx} />}
      {layout === "rail" && <Rail {...ctx} />}
      {layout === "ladder" && <Ladder {...ctx} />}
    </FinOverlay>
  );
}

export const finDuoDef: EffectDef<FinDuoParams> = {
  id: "fin-duo",
  hideControls: ["colorB"],
  addedAt: "2026-11-01",
  name: "FinDuo",
  description: "步骤 · 人留在画面里:人前双卡(人压暗,第二张亮时第一张退后)、金线轨(光点走到哪步大字立起)、错层阶梯三种版式",
  tags: ["逐条落位"],
  fn: "steps",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: {
    items: "找,先找到目标|买,再拿下控制权",
    title: "",
    note: "",
    current: "",
    times: "",
    ...FIN_OVERLAY_DEFAULTS,
  },
  controls: [
    { key: "items", label: "步骤(步骤,说明,英文;后两段可空,行用 | 或换行隔开)", type: "textarea", rows: 4 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    { key: "current", label: "固定第几步(从 1 数,留空按时间走)", type: "text" },
    { key: "times", label: "每步出现的秒(逗号分隔,可空)", type: "text" },
    ...finOverlayControls([{ label: "人前双卡", value: "pair" }, { label: "金线轨", value: "rail" }, { label: "错层阶梯", value: "ladder" }]),
  ],
  Component: FinDuo,
};

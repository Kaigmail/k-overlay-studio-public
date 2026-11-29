import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinOverlay, FinScrim, cl, eBack, eCam, eOut, f2, finDrag, finFit, finOverlayControls, finPos, finRows, finWhen, mix, prog, useLinKit, type FinKit, finCap,
} from "./kit";

export interface FinTickParams {
  /** 每行一条,行用 | 或换行隔开 */
  items: string;
  title: string;
  note: string;
  times: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; items: string[]; when: number[]; pos: number; out: number; title: string; note: string }

/** 勾号一笔画出:手工随机码让每个勾的落笔略有不同 */
function Check({ kit, k, size, i, color }: { kit: FinKit; k: number; size: number; i: number; color: string }) {
  const a = kit.r(`c${i}a`, -2, 2), b = kit.r(`c${i}b`, -2, 2);
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" style={{ overflow: "visible", flexShrink: 0 }}>
      <path d={`M${6 + a} ${21 + b}L${16 - b} ${31 + a}L${35 + b} ${8 - a}`} pathLength={1} fill="none" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: color, strokeWidth: 5, strokeDasharray: 1, strokeDashoffset: f2(1 - k), filter: `drop-shadow(0 0 6px ${color}88)` }} />
    </svg>
  );
}

/** 版式一 · 倾斜清单:一块纵深里的板,镜头跟着当前行上移,打勾那行浮起来 */
function Tilted({ kit, items, when, pos, out, title, note }: Ctx) {
  const { t, V, zone: z } = kit;
  const n = items.length;
  const head = title ? 84 : 26;
  // 竖版不许板子往上走,否则盖到嘴:行高收到放得下
  const rowH = V ? Math.min(kit.item(104), (z.h - head - (note ? 58 : 18)) / n) : kit.item(118);
  const boardH = head + n * rowH + (note ? 58 : 18);
  const room = Math.max(0, boardH - z.h);
  const follow = n > 1 ? (pos / (n - 1)) * room : 0;
  const inK = eOut(prog(t, 0.05, 0.75));
  const clipH = Math.min(boardH, z.h);
  return (
    <div className="fin-drag lin-3d" {...finDrag} style={{ left: z.x, top: V ? z.y : z.y + (z.h - clipH) / 2, width: z.w, height: clipH }}>
      <div style={{
        ...kit.sheet(0.2), position: "absolute", left: 0, top: 0, width: z.w, height: boardH, boxSizing: "border-box", transformStyle: "preserve-3d", opacity: f2(cl(t / 0.3) * (1 - out)),
        transform: `translateX(${f2((1 - inK) * -z.dir * 160 - out * z.dir * 140)}px) translateY(${f2(-follow)}px) rotateY(${f2((V ? 0 : z.dir * mix(34, kit.r("tick-y", 12, 18), inK)) + kit.sway("tick", 1.2))}deg) rotateX(${f2(V ? 3 : kit.r("tick-x", 3, 6))}deg)`,
      }}>
        {title && <div style={{ position: "absolute", left: 34, top: 24, font: `${kit.zhWeight} ${kit.title(36)}px ${kit.sans}`, letterSpacing: ".14em", color: kit.ink, whiteSpace: "nowrap" }}>{title}</div>}
        {items.map((it, i) => {
          const k = eCam(prog(t, when[i], 0.45));
          const lit = 1 - cl(Math.abs(i - pos));
          return (
            <div key={i} className="fin-row" data-fx-role="label" style={{ top: head + i * rowH, height: rowH, padding: "0 34px", gap: 24, borderTop: "1px solid rgba(245,240,228,.14)", background: lit > 0.5 ? `linear-gradient(90deg,${kit.a}66,transparent)` : undefined, transform: `translateZ(${f2(lit * 34)}px)`, opacity: f2(mix(k > 0 ? 0.62 : 0.34, 1, lit)) }}>
              <div style={{ width: 46, height: 46, boxSizing: "border-box", border: `1.5px solid ${k > 0 ? kit.line : "rgba(245,240,228,.4)"}`, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Check kit={kit} k={k} size={38} i={i} color={kit.hi} /></div>
              <span style={{ font: `${kit.zhWeight} ${finFit(it, kit.item(V ? 46 : 42), z.w - 150, 0.03)}px ${kit.sans}`, letterSpacing: ".03em", color: kit.ink }}>{it}</span>
            </div>
          );
        })}
        {note && <div style={{ position: "absolute", left: 34, bottom: 16, font: `400 ${kit.item(24)}px ${kit.sans}`, color: kit.line, whiteSpace: "nowrap", opacity: f2(cl((t - when[n - 1] - 0.5) / 0.4)) }}>{note}</div>}
      </div>
    </div>
  );
}

/** 版式二 · 大勾行距:没有底板。序号被一笔大勾盖掉,金线从勾的尾巴跑到行尾,做完的行变小变暗 */
function Margin({ kit, items, when, pos, out, title, note }: Ctx) {
  const { t, V, zone: z } = kit;
  const n = items.length;
  const titleH = title ? 70 : 0;
  const rowH = Math.min(kit.item(V ? 100 : 128), (z.h - titleH) / n);
  const blockH = titleH + n * rowH;
  const rightSide = z.dir < 0;
  return (
    <>
      <FinScrim kit={kit} opacity={0.82 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: V ? z.y : z.y + (z.h - blockH) / 2, width: z.w, height: blockH, textShadow: FIN_SHADOW }}>
        {title && <div style={{ font: `500 ${kit.title(26)}px ${kit.sans}`, letterSpacing: ".22em", color: kit.line, whiteSpace: "nowrap", textAlign: z.align, opacity: f2(cl((t - 0.2) / 0.4) * (1 - out)) }}>{title}</div>}
        {items.map((it, i) => {
          const k = eCam(prog(t, when[i], 0.45));
          const run = eCam(prog(t, when[i] + 0.3, 0.6));
          const lit = 1 - cl(Math.abs(i - pos));
          const done = i < pos ? cl(pos - i) : 0;
          const a = cl((t - 0.2 - i * 0.1) / 0.35);
          const leave = eCam(cl(out * 1.6 - i * 0.1));
          const px = finFit(it, kit.item(V ? 58 : 50), z.w - 90, 0.03);
          return (
            <div key={i} className="fin-row" data-fx-role="label" style={{
              top: titleH + i * rowH, height: rowH, gap: 22, flexDirection: rightSide ? "row-reverse" : "row",
              opacity: f2(a * mix(k > 0 ? 0.6 : 0.42, 1, lit) * (1 - leave)), transform: `translateX(${f2(((1 - a) + leave) * -z.dir * 50)}px)`,
            }}>
              <div style={{ position: "relative", width: 62, height: 62, flexShrink: 0 }}>
                <span style={{ position: "absolute", inset: 0, font: `${kit.numWeight} ${kit.title(34)}px/62px ${kit.num}`, color: kit.ink, textAlign: "center", opacity: f2(1 - k) }}>{String(i + 1).padStart(2, "0")}</span>
                <div style={{ position: "absolute", inset: 0 }}><Check kit={kit} k={k} size={62} i={i} color={kit.line} /></div>
              </div>
              <span style={{ font: `${kit.zhWeight} ${px}px ${kit.sans}`, letterSpacing: ".03em", color: kit.ink, transform: `scale(${f2(1 - done * 0.14)})`, transformOrigin: rightSide ? "100% 50%" : "0 50%" }}>{it}</span>
              <div style={{ position: "absolute", bottom: 4, height: 1.5, background: kit.line, width: `${f2(run * 100)}%`, [rightSide ? "right" : "left"]: 0, opacity: 0.8 }} />
            </div>
          );
        })}
        {note && <div style={{ position: "absolute", top: blockH + 14, [z.align]: 0, font: `400 ${kit.item(24)}px ${kit.sans}`, color: "rgba(245,240,228,.8)", whiteSpace: "nowrap", opacity: f2(cl((t - when[n - 1] - 0.5) / 0.4) * (1 - out)) } as React.CSSProperties}>{note}</div>}
      </div>
    </>
  );
}

/** 版式三 · 计数牌:顶上「已完成 2/4」和分段进度条;下面每行是一条牌子,打勾时主色从左灌满,整块弹一下 */
function Meter({ kit, items, when, pos, out, title, note }: Ctx) {
  const { t, V, zone: z } = kit;
  const n = items.length;
  const count = when.filter((w) => t >= w).length;
  const headH = 118;
  const gap = 12;
  const rowH = Math.min(kit.item(V ? 74 : 88), (z.h - headH - (note ? 40 : 0)) / n - gap);
  const blockH = headH + n * (rowH + gap);
  return (
    <div className="fin-drag" {...finDrag} style={{ left: z.x, top: V ? z.y : z.y + (z.h - blockH) / 2, width: z.w, height: blockH }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 14, justifyContent: "space-between", whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(cl((t - 0.1) / 0.3) * (1 - out)) }}>
        <span style={{ font: `${kit.zhWeight} ${kit.title(34)}px ${kit.sans}`, letterSpacing: ".1em", color: kit.ink }}>{title}</span>
        <span style={{ font: `${kit.numWeight} ${kit.title(64)}px ${kit.num}`, color: kit.ink, fontVariantNumeric: "tabular-nums" }}>{count}<span style={{ fontSize: "50%", color: kit.line }}> / {n}</span></span>
      </div>
      <div style={{ display: "flex", gap: 6, position: "absolute", left: 0, right: 0, top: 88, opacity: f2(1 - out) }}>
        {items.map((_, i) => {
          const k = eCam(prog(t, when[i], 0.45));
          return <div key={i} style={{ flex: 1, height: 6, background: "rgba(245,240,228,.22)", overflow: "hidden" }}><div style={{ width: `${f2(k * 100)}%`, height: "100%", background: kit.hi, boxShadow: `0 0 10px ${kit.hi}` }} /></div>;
        })}
      </div>
      {items.map((it, i) => {
        const k = eCam(prog(t, when[i], 0.45));
        const pop = k > 0 ? 1 + 0.035 * Math.sin(cl((t - when[i]) / 0.4) * Math.PI) : 1;
        const a = eBack(prog(t, 0.2 + i * 0.09, 0.5));
        const lit = 1 - cl(Math.abs(i - pos));
        const leave = eCam(cl(out * 1.7 - (n - 1 - i) * 0.1));
        return (
          <div key={i} data-fx-role="label" style={{
            ...kit.sheet(lit), position: "absolute", left: 0, right: 0, top: headH + i * (rowH + gap), height: rowH, boxSizing: "border-box", display: "flex", alignItems: "center", padding: "0 24px", overflow: "hidden", whiteSpace: "nowrap",
            opacity: f2(cl(a) * mix(k > 0 ? 0.82 : 0.68, 1, lit) * (1 - leave)), transform: `translateY(${f2((1 - a) * 28 + leave * 50)}px) scale(${f2(pop)})`,
          }}>
            <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${f2(k * 100)}%`, background: `linear-gradient(90deg,${kit.a},${kit.b})` }} />
            <span style={{ position: "relative", flex: 1, font: `${kit.zhWeight} ${finFit(it, kit.item(38), z.w - 110, 0.02)}px ${kit.sans}`, color: kit.ink, letterSpacing: ".02em" }}>{it}</span>
            <span style={{ position: "relative" }}><Check kit={kit} k={k} size={36} i={i} color={kit.ink} /></span>
          </div>
        );
      })}
      {note && <div style={{ position: "absolute", left: 0, top: blockH + 4, font: `400 ${kit.item(24)}px ${kit.sans}`, color: "rgba(245,240,228,.8)", whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(cl((t - when[n - 1] - 0.5) / 0.4) * (1 - out)) }}>{note}</div>}
    </div>
  );
}

const LAYOUTS = ["tilted", "margin", "meter"] as const;

/** 清单打勾:人留在画面里,清单站在人的一侧,念到一条勾一条 */
function FinTick({ params, playToken }: EffectProps<FinTickParams>) {
  const kit = useLinKit(params, playToken);
  const items = finCap(finRows(params.items).map((r) => r.parts.join(",")).filter(Boolean), 8, (text) => text);
  const when = finWhen(params.times, items.length, kit.D, 0.9, 1.3);
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, items, when, pos: finPos(when, kit.t), out: kit.out(0.6), title: String(params.title ?? ""), note: String(params.note ?? "") };
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "tilted" && <Tilted {...ctx} />}
      {layout === "margin" && <Margin {...ctx} />}
      {layout === "meter" && <Meter {...ctx} />}
    </FinOverlay>
  );
}

export const finTickDef: EffectDef<FinTickParams> = {
  id: "fin-tick",
  addedAt: "2026-11-01",
  name: "FinTick",
  description: "清单打勾 · 叠在人一侧不压脸:倾斜清单(镜头跟当前行)、大勾行距(无底板,大勾盖掉序号)、计数牌(进度条加灌色)三种版式",
  tags: ["生长描画", "逐条落位"],
  fn: "checklist",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { items: "现金流为正|负债可控|护城河还在|估值不贵", title: "", note: "", times: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { title: "买入前四问" },
  controls: [
    { key: "items", label: "清单(行用 | 或换行隔开)", type: "textarea", rows: 5 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    { key: "times", label: "每条打勾的秒(逗号分隔,可空)", type: "text" },
    ...finOverlayControls([{ label: "倾斜清单", value: "tilted" }, { label: "大勾行距", value: "margin" }, { label: "计数牌", value: "meter" }]),
  ],
  Component: FinTick,
};

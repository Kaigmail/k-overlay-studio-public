import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_LOW_H, FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinDim, FinOverlay, FinScrim, cl, eBack, eCam, eOut, f2, finDrag, finFit, finFitLines, finOverlayControls, finPos, finRows, finTextW, finWhen, mix, prog, useLinKit, type FinKit } from "./kit";

export interface FinStrikeParams {
  /** 旧说法或痛点,行用 | 或换行隔开 */
  items: string;
  /** 新说法 */
  text: string;
  note: string;
  times: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; items: string[]; text: string; note: string; when: number[]; out: number }

/** 一笔划掉:略带手抖,抖法由随机码决定 */
function Slash({ kit, w, k, i, h = 12 }: { kit: FinKit; w: number; k: number; i: number; h?: number }) {
  const a = kit.r(`s${i}a`, -h, h), b = kit.r(`s${i}b`, -h, h), c = kit.r(`s${i}c`, -3, 3);
  return (
    <svg width={w + 24} height={40} style={{ position: "absolute", left: -12, top: "50%", marginTop: -20, overflow: "visible", pointerEvents: "none" }}>
      <path d={`M0 ${20 + c}C${w * 0.3} ${20 + a},${w * 0.66} ${20 + b},${w + 24} ${20 - c}`} pathLength={1} fill="none" strokeLinecap="round" style={{ stroke: kit.hi, strokeWidth: 5, strokeDasharray: 1, strokeDashoffset: f2(1 - k), filter: `drop-shadow(0 0 7px ${kit.hi}aa)` }} />
    </svg>
  );
}

/** 版式一 · 倒下立起:下方一条。旧话被划掉,以底边为轴向后倒进画面深处;新话从镜头这边立起来,金线托住 */
function Fall({ kit, items, text, note, when, out }: Ctx) {
  const { t, V, W, H } = kit;
  const n = items.length;
  const maxW = V ? W - 150 : W * 0.56;
  const y = V ? 1445 : FIN_LOW_H - 80 - (note ? 40 : 0);
  const solo = !text; // 只有一句旧话:划掉就是结尾,它留在原地,金线托住,退场才倒下
  const newAt = solo ? Infinity : when[n];
  const { px, lines } = finFitLines(solo ? items[0] : text, kit.title(V ? 88 : 80), maxW, 0.05, 2);
  const lh = px * 1.3;
  const rise = eBack(prog(t, newAt, 0.7));
  const endAt = solo ? when[0] + 0.5 : newAt + 0.35;
  const ul = eCam(prog(t, endAt, 0.6)) * (1 - eCam(cl(out * 2 - 1)));
  const lineW = Math.max(...lines.map((l) => finTextW(l, px, 0.05)), 120);
  const lean = eCam(cl(out * 1.6));
  return (
    <>
      <FinDim kit={kit}><div className="fin-scrim" style={{ left: 0, width: W, top: y - 220, height: H - y + 220, background: "linear-gradient(to top,rgba(5,6,9,.48) 60%,rgba(5,6,9,.24) 80%,transparent)", opacity: f2(cl(t / 0.5) * (1 - out)), transform: `translate(${-kit.ox}px,${-kit.oy}px)` }} /></FinDim>
      <div className="fin-drag lin-3d" {...finDrag} style={{ left: 0, top: y - 100, width: W, height: 100, perspectiveOrigin: "50% 40%" }}>
        {items.map((it, i) => {
          const op = finFit(it, solo ? px : kit.title(V ? 62 : 56), maxW, 0.03);
          const w = finTextW(it, op, 0.03);
          const appear = cl((t - when[i] + 0.1) / 0.25);
          const strike = eCam(prog(t, when[i] + 0.4, 0.42));
          const nextAt = i + 1 < n ? when[i + 1] : newAt;
          const down = solo ? eCam(cl(out * 1.3)) : eCam(prog(t, nextAt - 0.22, 0.6));
          if (appear <= 0 || down >= 1) return null;
          return (
            <div key={i} style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 100, display: "flex", justifyContent: "center", alignItems: "flex-end", transformOrigin: "50% 100%", opacity: f2(appear * (1 - down * down)), transform: `translateZ(${f2(-down * 240)}px) rotateX(${f2(-down * 82)}deg)` }}>
              <span style={{ position: "relative", font: `${kit.zhWeight} ${op}px/1.3 ${kit.sans}`, letterSpacing: ".03em", whiteSpace: "nowrap", color: `rgba(245,240,228,${f2(mix(1, 0.62, strike))})`, textShadow: FIN_SHADOW }}>
                {it}
                <Slash kit={kit} w={w} k={strike} i={i} />
              </span>
            </div>
          );
        })}
        {t >= newAt && (
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, textAlign: "center", whiteSpace: "nowrap", transformOrigin: "50% 100%", opacity: f2(cl((t - newAt) / 0.2) * (1 - out)), transform: `translateZ(${f2((1 - rise) * 180 + lean * 120)}px) rotateX(${f2((1 - rise) * 72 + lean * 60)}deg)`, textShadow: FIN_SHADOW }}>
            {lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${px}px/${f2(lh)}px ${kit.sans}`, letterSpacing: ".05em", color: kit.ink }}>{l}</div>)}
          </div>
        )}
        <div style={{ position: "absolute", left: (W - lineW * ul) / 2, width: lineW * ul, top: 108, height: 3, background: kit.line, boxShadow: `0 0 12px ${kit.line}88` }} />
        {note && <div style={{ position: "absolute", left: 0, right: 0, top: 120, textAlign: "center", whiteSpace: "nowrap", font: `400 ${kit.item(26)}px ${kit.sans}`, color: "rgba(245,240,228,.8)", textShadow: FIN_SHADOW, opacity: f2(cl((t - endAt - 0.35) / 0.4) * (1 - out)) }}>{note}</div>}
      </div>
    </>
  );
}

/** 版式二 · 划账本:人的一侧一列旧话,逐条划掉、缩小变暗;一根金线从列尾往下落,接住下面放大的新话 */
function Ledger({ kit, items, text, note, when, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const n = items.length;
  const solo = !text; // 只有一句旧话:把它放大当主角,不留下面接新话的空位
  const newAt = solo ? when[0] + 0.5 : when[n];
  const rowH = solo ? kit.title(V ? 104 : 96) : kit.item(V ? 64 : 76);
  const { px, lines } = finFitLines(text, kit.title(V ? 82 : 66), z.w, 0.04, V ? 2 : 3);
  const lh = px * 1.3;
  const dropH = solo ? 0 : V ? 36 : 56;
  const blockH = n * rowH + dropH + (solo ? 0 : lines.length * lh) + (note ? 44 : 0);
  const drop = eCam(prog(t, newAt - 0.3, 0.45)) * (1 - eCam(cl(out * 2 - 1)));
  const lx = z.dir > 0 ? 2 : z.w - 2;
  return (
    <>
      <FinScrim kit={kit} opacity={0.82 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: V ? z.y : z.y + (z.h - blockH) / 2, width: z.w, height: blockH, textShadow: FIN_SHADOW, textAlign: z.align }}>
        {items.map((it, i) => {
          const op = finFit(it, solo ? kit.title(V ? 76 : 62) : kit.item(V ? 46 : 42), z.w - 30, 0.02);
          const w = finTextW(it, op, 0.02);
          const a = cl((t - when[i] + 0.15) / 0.3);
          const strike = eCam(prog(t, when[i] + 0.35, 0.4));
          const leave = eCam(cl(out * 1.5 - i * 0.1));
          return (
            <div key={i} style={{ position: "absolute", left: 0, right: 0, top: i * rowH, height: rowH, lineHeight: `${rowH}px`, opacity: f2(a * mix(1, solo ? 0.86 : 0.56, strike) * (1 - leave)), transform: `translateX(${f2((1 - a) * -z.dir * 30)}px) scale(${f2(mix(1, solo ? 1 : 0.9, strike))})`, transformOrigin: z.dir > 0 ? "0 50%" : "100% 50%" }}>
              <span style={{ position: "relative", font: `500 ${op}px ${kit.sans}`, color: kit.ink, whiteSpace: "nowrap", display: "inline-block" }}>{it}<Slash kit={kit} w={w} k={strike} i={i} h={6} /></span>
            </div>
          );
        })}
        {!solo && <div style={{ position: "absolute", left: lx - 1, width: 2, top: n * rowH, height: dropH * drop, background: kit.line, boxShadow: `0 0 8px ${kit.line}` }} />}
        {!solo && <div style={{ position: "absolute", left: 0, right: 0, top: n * rowH + dropH, height: lines.length * lh, overflow: "hidden" }}>
          {lines.map((l, i) => {
            const k = eOut(prog(t, newAt + i * 0.14, 0.65));
            return <div key={i} style={{ font: `${kit.zhWeight} ${px}px/${f2(lh)}px ${kit.sans}`, letterSpacing: ".04em", color: kit.ink, whiteSpace: "nowrap", transform: `translateY(${f2((1 - k) * 110 + eCam(cl(out * 1.3)) * -110)}%)` }}>{l}</div>;
          })}
        </div>}
        {note && <div style={{ position: "absolute", left: 0, right: 0, top: blockH - 40, font: `400 ${kit.item(24)}px ${kit.sans}`, color: "rgba(245,240,228,.8)", whiteSpace: "nowrap", opacity: f2(cl((t - newAt - 0.6) / 0.4) * (1 - out)) }}>{note}</div>}
      </div>
    </>
  );
}

/** 版式三 · 翻面牌:一块小牌站在人的一侧,旧话在正面,划掉后整块绕横轴翻过来,背面写着下一句;最后一面是新话,主色 */
function Plate({ kit, items, text, note, when, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const faces = text ? [...items, text] : items; // 没有新说法:不多翻一个空面
  const pos = finPos(when.slice(0, faces.length), t, 0.65);
  const i0 = Math.min(faces.length - 1, Math.floor(pos));
  const frac = pos - i0;
  const exit = eCam(cl(out * 1.3));
  const ang = (frac * 180) + exit * 90;
  const idx = ang < 90 || i0 + 1 >= faces.length ? i0 : i0 + 1;
  const rot = ang < 90 ? ang : idx === i0 ? ang : ang - 180;
  const isNew = !!text && idx === faces.length - 1;
  const w = V ? 800 : z.w;
  const hBox = V ? 270 : 270;
  const pad = 40;
  const { px, lines } = finFitLines(faces[idx], kit.title(isNew ? (V ? 76 : 62) : (V ? 62 : 52)), w - pad * 2, 0.04, 3);
  const lh = px * 1.32;
  const strike = isNew ? 0 : eCam(prog(t, when[idx] + 0.3, 0.4));
  const inK = eOut(prog(t, 0.05, 0.7));
  const top = V ? z.y + 30 : z.y + (z.h - hBox) / 2;
  return (
    <>
      <FinScrim kit={kit} opacity={0.72 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag lin-3d" {...finDrag} style={{ left: z.x, top, width: w, height: hBox }}>
        <div style={{ position: "absolute", inset: 0, transform: `translateX(${f2((1 - inK) * -z.dir * 120)}px) rotateY(${f2(V ? 0 : z.dir * kit.r("p-y", 8, 14))}deg) rotateX(${f2(rot)}deg)`, opacity: f2(cl(t / 0.25)) }}>
          <div data-fx-role="label" style={{ ...(isNew ? kit.panel(1) : kit.sheet(0)), position: "absolute", inset: 0, boxSizing: "border-box", display: "flex", alignItems: "center", padding: `0 ${pad}px` }}>
            <div style={{ whiteSpace: "nowrap", textAlign: "left" }}>
              {lines.map((l, j) => (
                <div key={j} style={{ position: "relative", width: "fit-content", font: `${kit.zhWeight} ${px}px/${f2(lh)}px ${kit.sans}`, letterSpacing: ".04em", color: isNew ? kit.ink : `rgba(245,240,228,${f2(mix(1, 0.6, strike))})` }}>
                  {l}
                  {!isNew && <Slash kit={kit} w={finTextW(l, px, 0.04)} k={cl(strike * lines.length - j)} i={idx * 10 + j} h={5} />}
                </div>
              ))}
            </div>
          </div>
        </div>
        {note && <div style={{ position: "absolute", left: 0, right: 0, top: hBox + 16, textAlign: z.align, font: `400 ${kit.item(26)}px ${kit.sans}`, color: "rgba(245,240,228,.84)", whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(cl((t - when[faces.length - 1] - 0.5) / 0.4) * (1 - out)) }}>{note}</div>}
      </div>
    </>
  );
}

const LAYOUTS = ["fall", "ledger", "plate"] as const;

/** 反转:旧说法被划掉,新说法接上。不压脸 */
function FinStrike({ params, playToken }: EffectProps<FinStrikeParams>) {
  const kit = useLinKit(params, playToken);
  const items = finRows(params.items).map((r) => r.parts.join(",")).filter(Boolean);
  const text = String(params.text ?? "");
  const safe = items.length ? items : [""];
  // 新说法留空:多句时最后一句旧话当结尾;只有一句时 last 为空,各版式让这句划掉后留下来
  const olds = text || safe.length < 2 ? safe : safe.slice(0, -1);
  const max = text ? 4 : 3;
  const list = olds.slice(0, max);
  // 放不下的不当一句旧话来划,记在脚注里
  const note = [String(params.note ?? ""), olds.length > max ? `另有 ${olds.length - max} 条` : ""].filter(Boolean).join(" · ");
  const last = text || (safe.length > 1 ? safe[safe.length - 1] : "");
  const when = finWhen(params.times, list.length + 1, kit.D, 0.25, 1.35);
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, items: list, text: last, note, when, out: kit.out(0.6) };
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "fall" && <Fall {...ctx} />}
      {layout === "ledger" && <Ledger {...ctx} />}
      {layout === "plate" && <Plate {...ctx} />}
    </FinOverlay>
  );
}

export const finStrikeDef: EffectDef<FinStrikeParams> = {
  id: "fin-strike",
  addedAt: "2026-11-01",
  name: "FinStrike",
  description: "反转与痛点 · 不压脸:倒下立起(旧话划掉向后倒,新话从前方立起)、划账本(逐条划掉,金线接住新话)、翻面牌(整块绕横轴翻面)三种版式",
  tags: ["扫过点亮", "翻转轮换"],
  fn: "flip",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { items: "涨价一定卖不动", text: "", note: "", times: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { text: "卖不动的是没人要的东西" },
  controls: [
    { key: "items", label: "旧说法(行用 | 或换行隔开)", type: "textarea", rows: 3 },
    { key: "text", label: "新说法", type: "text" },
    { key: "note", label: "补充小字(可空)", type: "text" },
    { key: "times", label: "每句开始的秒,最后一个是新说法(可空)", type: "text" },
    ...finOverlayControls([{ label: "倒下立起", value: "fall" }, { label: "划账本", value: "ledger" }, { label: "翻面牌", value: "plate" }]),
  ],
  Component: FinStrike,
};

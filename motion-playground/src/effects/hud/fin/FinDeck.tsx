import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinOverlay, FinScrim, cl, eBack, eCam, f2, finDrag, finFit, finFitLines, finOverlayControls, finPos, finRows, finWhen, mix, prog, useLinKit, type FinKit, finCap,
} from "./kit";

export interface FinDeckParams {
  /** 要点,说明 */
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

interface Row { head: string; desc: string }
interface Ctx { kit: FinKit; rows: Row[]; when: number[]; pos: number; title: string; note: string; out: number }

function CardBody({ kit, r, i, w, big }: { kit: FinKit; r: Row; i: number; w: number; big: number }) {
  const inner = w - 64;
  const hd = finFitLines(r.head, kit.title(big), inner, 0.03, 2);
  const ds = r.desc ? finFitLines(r.desc, kit.item(Math.max(28, big * 0.6)), inner, 0, 3) : null;
  return (
    <div style={{ position: "absolute", inset: 0, padding: "26px 32px", boxSizing: "border-box", whiteSpace: "nowrap" }}>
      <div style={{ font: `${kit.numWeight} ${kit.title(30)}px ${kit.num}`, letterSpacing: ".1em", color: kit.line }}>{String(i + 1).padStart(2, "0")}</div>
      <div style={{ marginTop: 10 }}>{hd.lines.map((l, j) => <div key={j} style={{ font: `${kit.zhWeight} ${hd.px}px/1.28 ${kit.sans}`, letterSpacing: ".03em", color: kit.ink }}>{l}</div>)}</div>
      {ds && <div style={{ marginTop: 12 }}>{ds.lines.map((l, j) => <div key={j} style={{ font: `400 ${ds.px}px/1.42 ${kit.sans}`, color: "rgba(245,240,228,.84)" }}>{l}</div>)}</div>}
    </div>
  );
}

const Foot = ({ kit, text, top, a, align }: { kit: FinKit; text: string; top: number; a: number; align: "left" | "right" }) =>
  text ? <div style={{ position: "absolute", left: 0, right: 0, top, textAlign: align, whiteSpace: "nowrap", font: `400 ${kit.item(24)}px ${kit.sans}`, color: "rgba(245,240,228,.84)", textShadow: FIN_SHADOW, opacity: f2(a) }}>{text}</div> : null;
const Head = ({ kit, text, top, a, align }: { kit: FinKit; text: string; top: number; a: number; align: "left" | "right" }) =>
  text ? <div style={{ position: "absolute", left: 0, right: 0, top, textAlign: align, whiteSpace: "nowrap", font: `${kit.zhWeight} ${kit.title(32)}px ${kit.sans}`, letterSpacing: ".16em", color: kit.ink, textShadow: FIN_SHADOW, opacity: f2(a) }}>{text}</div> : null;

/** 版式一 · 纵深一摞:几张牌往画面深处排开;换一张时,最前面的先往外划一道弧,再绕到队尾,后面的整体往前递一格 */
function Depth({ kit, rows, when, pos, title, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const n = rows.length;
  const w = V ? 600 : z.w - 120;
  const h = V ? 270 : 300;
  const stepZ = 130, stepX = V ? 112 : 70, stepY = V ? -22 : -30; // 退后一格会缩小,横移要比缩掉的多,后面的牌才露得出来
  const x0 = z.dir > 0 ? 0 : z.w - w;
  const top = V ? 80 : (z.h - h) / 2 + 30;
  const inK = eCam(prog(t, 0.05, 0.9));
  const leave = eCam(cl(out * 1.3));
  return (
    <>
      <FinScrim kit={kit} opacity={0.78 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag lin-3d" {...finDrag} style={{ left: z.x, top: z.y, width: z.w, height: z.h, perspectiveOrigin: z.dir > 0 ? "30% 50%" : "70% 50%" }}>
        <Head kit={kit} text={title} top={V ? 0 : top - 110} a={cl((t - 0.1) / 0.4) * (1 - out)} align={z.align} />
        <div style={{ position: "absolute", left: x0, top, width: w, height: h, transformStyle: "preserve-3d", transform: `rotateY(${f2((V ? 8 : 16) * z.dir + kit.sway("deck", 1))}deg) rotateX(${f2(kit.r("dk-x", 2, 5))}deg)` }}>
          {rows.map((r, i) => {
            const rank = ((i - pos) % n + n) % n;
            const wrap = rank > n - 1 ? n - rank : 0; // 正在从最前绕到队尾:0 → 1
            const depth = wrap > 0 ? mix(0, n - 1, wrap) : rank;
            const arc = Math.sin(wrap * Math.PI);
            const dealt = 1 - eCam(prog(t, 0.05 + (n - 1 - i) * 0.08, 0.7));
            const lit = 1 - cl(rank > n - 1 ? n - rank : rank);
            const x = depth * stepX * z.dir - arc * z.dir * (w * 0.62) - leave * z.dir * 160;
            const y = depth * stepY + dealt * 90;
            return (
              <div key={i} data-fx-role="label" style={{ ...kit.sheet(lit), background: lit > 0.5 ? `linear-gradient(160deg,${kit.a},rgba(10,11,15,.97) 70%)` : "linear-gradient(160deg,#2a2d36,#14151b)", position: "absolute", inset: 0, overflow: "hidden", opacity: f2(cl(1 - dealt) * mix(0.72, 1, lit) * (1 - leave) * inK), transform: `translate3d(${f2(x)}px,${f2(y)}px,${f2(-depth * stepZ + lit * 30)}px)` }}>
                <CardBody kit={kit} r={r} i={i} w={w} big={V ? 50 : 44} />
              </div>
            );
          })}
        </div>
        <Foot kit={kit} text={note} top={V ? top + h + 16 : top + h + 28} a={cl((t - when[n - 1] - 0.4) / 0.4) * (1 - out)} align={z.align} />
      </div>
    </>
  );
}

/** 版式二 · 手牌扇面:牌以下方一点为轴展开成扇形,念到的那张转正抬高,其余压暗靠两边;退场收拢成一摞再落下 */
function Hand({ kit, rows, when, pos, title, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const n = rows.length;
  const w = V ? 430 : 310;
  const h = V ? 320 : 400;
  const spread = (V ? 16 : 10) * eCam(prog(t, 0.15, 0.9)) * (1 - eCam(cl(out * 1.6)));
  const drop = eCam(cl(out * 2 - 1));
  const cx = V ? z.w / 2 : z.w / 2 - z.dir * 8;
  const top = V ? 76 : (z.h - h) / 2 + 40;
  const pivot = V ? 200 : 190;
  return (
    <>
      <FinScrim kit={kit} opacity={0.78 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: z.y, width: z.w, height: z.h }}>
        <Head kit={kit} text={title} top={V ? 0 : top - 74} a={cl((t - 0.1) / 0.4) * (1 - out)} align={z.align} />
        {rows.map((r, i) => {
          const d = i - pos;
          const lit = 1 - cl(Math.abs(d));
          const ang = d * spread + (V ? 0 : z.dir * 3 * (1 - lit));
          return (
            <div key={i} data-fx-role="label" style={{ ...kit.sheet(lit), background: lit > 0.5 ? `linear-gradient(155deg,${kit.a},rgba(10,11,15,.97) 74%)` : "linear-gradient(155deg,#1c1e25,#0d0e13)", position: "absolute", left: cx - w / 2, top, width: w, height: h, overflow: "hidden", transformOrigin: `50% ${h + pivot}px`, zIndex: 50 - Math.round(Math.abs(d) * 10), opacity: f2(cl((t - 0.05 - i * 0.05) / 0.25) * mix(Math.abs(d) > 2.4 ? 0 : 0.6, 1, lit) * (1 - drop)), transform: `translateY(${f2(-lit * 26 + drop * 120 + (1 - eCam(prog(t, 0.05 + i * 0.05, 0.6))) * 80)}px) rotate(${f2(ang)}deg)` }}>
              <CardBody kit={kit} r={r} i={i} w={w} big={V ? 46 : 40} />
            </div>
          );
        })}
        <Foot kit={kit} text={note} top={top + h + (V ? 12 : 28)} a={cl((t - when[n - 1] - 0.4) / 0.4) * (1 - out)} align={z.align} />
      </div>
    </>
  );
}

/** 版式三 · 书脊:一排竖着的书脊,念到的那本抽开变宽露出内容,别的挤到两边还看得见;退场一本本落下去 */
function Shelf({ kit, rows, when, pos, title, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const n = rows.length;
  const gap = 6;
  const spine = V ? 92 : 62;
  const h = V ? 350 : Math.min(z.h - 170, 450);
  const open = z.w - (n - 1) * (spine + gap);
  const top = V ? (title ? 56 : 12) : (z.h - h) / 2;
  let x = 0;
  return (
    <>
      <FinScrim kit={kit} opacity={0.78 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: z.y, width: z.w, height: z.h }}>
        <Head kit={kit} text={title} top={V ? 0 : top - 58} a={cl((t - 0.1) / 0.4) * (1 - out)} align={z.align} />
        {rows.map((r, i) => {
          const u = eCam(1 - cl(Math.abs(i - pos)));
          const w = mix(spine, open, u);
          const left = x;
          x += w + gap;
          const rise = eBack(prog(t, 0.05 + i * 0.09, 0.6));
          const fall = eCam(cl(out * 1.7 - i * 0.1));
          const px = finFit(r.head, kit.title(V ? 36 : 30), h - 90, 0.08);
          const hd = finFitLines(r.head, kit.title(V ? 52 : 40), open - 58, 0.03, 2);
          const ds = r.desc ? finFitLines(r.desc, kit.item(V ? 30 : 27), open - 58, 0, 4) : null;
          return (
            <div key={i} data-fx-role="label" style={{ ...kit.sheet(u), background: u > 0.5 ? `linear-gradient(170deg,${kit.a},rgba(10,11,15,.96) 72%)` : "linear-gradient(170deg,#23252c,#101116)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.1)", borderRadius: Math.min(8, Number(kit.sheet(u).borderRadius) || 0), position: "absolute", left, top, width: w, height: h, overflow: "hidden", opacity: f2(cl((t - 0.05 - i * 0.09) / 0.2) * mix(0.82, 1, u) * (1 - fall)), transform: `translateY(${f2((1 - rise) * 70 + fall * 110)}px)` }}>
              <div style={{ position: "absolute", left: 0, top: 0, width: spine, bottom: 0, display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 20, opacity: f2(1 - u) }}>
                <div style={{ font: `${kit.numWeight} ${kit.item(22)}px ${kit.num}`, color: kit.line, marginBottom: 12 }}>{String(i + 1).padStart(2, "0")}</div>
                <div style={{ writingMode: "vertical-rl", font: `500 ${px}px ${kit.sans}`, letterSpacing: ".08em", color: kit.ink, whiteSpace: "nowrap" }}>{r.head}</div>
              </div>
              <div style={{ position: "absolute", left: 30, top: 26, width: open - 58, whiteSpace: "nowrap", opacity: f2(cl((u - 0.55) / 0.35)), transform: `translateX(${f2((1 - u) * 26)}px)` }}>
                <div style={{ font: `${kit.numWeight} ${kit.title(30)}px ${kit.num}`, letterSpacing: ".1em", color: kit.line, marginBottom: 12 }}>{String(i + 1).padStart(2, "0")}</div>
                {hd.lines.map((l, j) => <div key={j} style={{ font: `${kit.zhWeight} ${hd.px}px/1.28 ${kit.sans}`, letterSpacing: ".03em", color: kit.ink }}>{l}</div>)}
                <div style={{ height: 2, background: kit.line, margin: "14px 0", width: `${f2(u * 40)}%` }} />
                {ds && ds.lines.map((l, j) => <div key={j} style={{ font: `400 ${ds.px}px/1.45 ${kit.sans}`, color: "rgba(245,240,228,.86)" }}>{l}</div>)}
              </div>
            </div>
          );
        })}
        <Foot kit={kit} text={note} top={top + h + 12} a={cl((t - when[n - 1] - 0.4) / 0.4) * (1 - out)} align={z.align} />
      </div>
    </>
  );
}

const LAYOUTS = ["depth", "hand", "shelf"] as const;

/** 多要点并列:人留在画面里,牌站在人的一侧,一次只亮一张 */
function FinDeck({ params, playToken }: EffectProps<FinDeckParams>) {
  const kit = useLinKit(params, playToken);
  const parsed: Row[] = finRows(params.items).map((r) => ({ head: r.parts[0] ?? "", desc: r.parts.slice(1).join(",") })).filter((r) => r.head);
  const capped = finCap(parsed, 6, (head) => ({ head, desc: "" }));
  const rows = capped.length ? capped : [{ head: "", desc: "" }];
  const when = finWhen(params.times, rows.length, kit.D, 0.9, 1.7);
  const ctx: Ctx = { kit, rows, when, pos: finPos(when, kit.t, 0.8), title: String(params.title ?? ""), note: String(params.note ?? ""), out: kit.out(0.65) };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "depth" && <Depth {...ctx} />}
      {layout === "hand" && <Hand {...ctx} />}
      {layout === "shelf" && <Shelf {...ctx} />}
    </FinOverlay>
  );
}

export const finDeckDef: EffectDef<FinDeckParams> = {
  id: "fin-deck",
  hideControls: ["colorB",  "colorHi"],
  addedAt: "2026-11-01",
  name: "FinDeck",
  description: "多要点并列 · 叠在人一侧不压脸:纵深一摞(最前的划弧绕到队尾)、手牌扇面(念到的转正抬高)、书脊(念到的抽开变宽)三种版式",
  tags: ["逐条落位", "翻转轮换"],
  fn: "points",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { items: "先算账,毛利不到三成别开始|再试点,一个城市跑通再复制|后放量,数据稳了才加预算", title: "", note: "", times: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { title: "三步走法" },
  controls: [
    { key: "items", label: "要点(要点,说明;行用 | 或换行隔开)", type: "textarea", rows: 5 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    { key: "times", label: "每张念到的秒数(可空,逗号隔开)", type: "text" },
    ...finOverlayControls([{ label: "纵深一摞", value: "depth" }, { label: "手牌扇面", value: "hand" }, { label: "书脊", value: "shelf" }]),
  ],
  Component: FinDeck,
};

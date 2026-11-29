import type { EffectDef, EffectProps } from "../../types";
import { MediaImg } from "../MediaImg";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_STYLE_DEFAULTS, FinBackdrop, FinHeading, FinPip,
  cl, eBack, eCam, f2, finPipAt, finJoinThousands, finRows, finStyleControls, finWhen, mediaControl, mix, prog, useLinKit, finPipSpeed, type FinKit, finWipe, finKeepEnds,
} from "./kit";
import { commonValues, parseCardNumber } from "../../cardNumber";

export interface FinLedgerParams {
  /** 标签,数值;可附更多段落:标签,数值,单位,数值,单位。行用 | 或换行隔开 */
  items: string;
  title: string;
  unit: string;
  note: string;
  titleEn: string;
  times: string;
  img: string;
  backdrop: string;
  camSrc?: string;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Row { label: string; values: { v: string; unit: string }[]; n: number }

function parseRows(src: unknown, unit: string): Row[] {
  const list = finKeepEnds(finRows(src).filter((r) => r.parts[0]).map((r) => finJoinThousands(r.parts)), 8);
  const nums = commonValues(list.map((p) => parseCardNumber(p[1])));
  return list.map((p, i) => {
    const own = (s: string) => { const n = parseCardNumber(s); return !!(n?.unit || n?.percent); };
    const values = [
      p[1] ? { v: p[1], unit: own(p[1]) ? "" : p[2] ?? unit } : null,
      p[3] ? { v: p[3], unit: own(p[3]) ? "" : p[4] ?? "" } : null,
    ].filter(Boolean) as { v: string; unit: string }[];
    return { label: p[0], values, n: nums[i] ?? 0 };
  });
}

interface Ctx { kit: FinKit; rows: Row[]; when: number[]; pos: number; img: string; sway: number }

/** 素材框:倾斜的证据图,三种版式放的位置不同 */
function Exhibit({ kit, img, box, tiltY, tiltZ }: { kit: FinKit; img: string; box: { left: number; top: number; width: number; height: number }; tiltY: number; tiltZ: number }) {
  if (!img) return null;
  const k = eBack(prog(kit.t, 0.8, 0.8));
  return (
    <div className="fin-exhibit" style={{ ...box, borderColor: kit.line, opacity: f2(cl((kit.t - 0.8) / 0.3)), transform: `rotateY(${f2(tiltY)}deg) rotateZ(${f2(tiltZ)}deg) translateZ(${f2((1 - k) * -400 + 60)}px)` }}>
      <MediaImg src={img} tStart={0} />
    </div>
  );
}

/** 版式一 · 滚动账本:当前轮固定在视线高度、巨大,旧轮变暗虚化退到上方 */
function Roll({ kit, rows, when, pos, img, sway }: Ctx) {
  const { t, V, W, H } = kit;
  const stepY = kit.item(V ? 230 : 250);
  const anchorY = V ? H * 0.56 : H * 0.6;
  const planeW = V ? 900 : img ? 980 : 1300;
  const planeX = V ? 70 : img ? 110 : 390;
  return (
    <>
      <div className="fin-plane" style={{ left: planeX, top: anchorY, transform: `rotateY(${f2(V ? 0 : kit.r("roll-y", 7, 14) + sway)}deg) rotateX(${f2(V ? 0 : kit.r("roll-x", 2, 6))}deg)` }}>
        <div className="fin-rail" style={{ left: 119, top: -anchorY - 200, height: H + 500, background: `${kit.line}55` }} />
        {rows.map((r, i) => {
          const d = i - pos;
          const a = cl((t - (when[i] - 0.1)) / 0.35);
          const near = 1 - cl(Math.abs(d));
          const blur = Math.min(3, Math.abs(d) * 1.6);
          return (
            <div
              key={i} className="fin-ledger-row" data-fx-role="label"
              style={{
                width: planeW, top: d * stepY - stepY * 0.5, height: stepY * 0.9,
                opacity: f2(a * mix(0.3, 1, near) * cl(1.75 + d)),
                filter: blur > 0.2 ? `blur(${f2(blur)}px)` : undefined,
                transform: `translateZ(${f2(near * 70 + (1 - eBack(prog(t, when[i] - 0.1, 0.65))) * -240)}px)`,
                transformOrigin: "0 50%",
              }}
            >
              <div className="fin-chip" style={{ minWidth: 240, textAlign: "center", font: `${kit.zhWeight} ${kit.item(36)}px ${kit.sans}`, color: near > 0.5 ? "#101114" : kit.ink, background: near > 0.5 ? kit.line : "#14151b", borderColor: kit.line }}>{r.label}</div>
              {r.values.map((x, k) => (
                <div key={k} style={{ display: "flex", alignItems: "baseline", gap: 10, marginLeft: k ? (V ? 8 : 48) : 0 }}>
                  <span style={{ font: `${kit.numWeight} ${kit.title(V ? (r.values.length > 1 ? 118 : 150) : 190)}px ${kit.num}`, letterSpacing: "-.02em", color: kit.ink, fontVariantNumeric: "tabular-nums" }}>{x.v}</span>
                  {x.unit && <span style={{ font: `500 ${kit.item(V ? 30 : 42)}px ${kit.sans}`, color: kit.line }}>{x.unit}</span>}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <Exhibit kit={kit} img={img} box={V ? { left: 180, top: H * 0.66, width: 720, height: 460 } : { left: W - 700, top: 210, width: 600, height: 700 }} tiltY={V ? 0 : -13 - sway} tiltZ={V ? -1 : kit.r("ex-z", -2, 2)} />
    </>
  );
}

/** 版式二 · 明细表:所有轮次摊在一张倾斜的表上,当前行亮,带一根和数值成比例的细条 */
function Sheet({ kit, rows, when, pos, img, sway }: Ctx) {
  const { t, V, H } = kit;
  const rowH = kit.item(rows.length <= 4 ? (V ? 170 : 165) : V ? 112 : 104);
  const w = V ? 940 : img ? 980 : 1340;
  const left = V ? 70 : img ? 820 : 400;
  const top = (V ? H * 0.55 : H * 0.54) - (rows.length * rowH) / 2;
  const maxN = Math.max(1, ...rows.map((r) => Math.abs(r.n)));
  const rule = eCam(prog(t, 0.45, 0.8));
  return (
    <>
      <div className="fin-plane" style={{ left, top, transform: `rotateY(${f2(V ? 0 : (img ? -1 : 1) * kit.r("sh-y", 6, 12) + sway)}deg) rotateX(${f2(V ? 2 : kit.r("sh-x", 3, 7))}deg)` }}>
        <div style={{ position: "absolute", left: 0, top: -2, width: w * rule, height: 2, background: kit.line }} />
        {rows.map((r, i) => {
          const a = cl((t - (when[i] - 0.15)) / 0.3);
          const near = 1 - cl(Math.abs(i - pos));
          const past = i < pos ? 0.55 : 0.8;
          const bar = eCam(prog(t, when[i], 0.8)) * (Math.abs(r.n) / maxN);
          return (
            <div key={i} className="fin-sheet-row" data-fx-role="label" style={{ top: i * rowH, width: w, height: rowH, opacity: f2(a * mix(past, 1, near)), borderBottom: "1px solid rgba(245,240,228,.16)", transform: `translateX(${f2((1 - a) * -30)}px) translateZ(${f2(near * 30)}px)`, background: near > 0.5 ? `linear-gradient(90deg,${kit.a}88,transparent)` : undefined }}>
              <div style={{ width: V ? 270 : 300, paddingLeft: 20, font: `${kit.zhWeight} ${kit.item(42)}px ${kit.sans}`, color: kit.ink, letterSpacing: ".06em" }}>{r.label}</div>
              <div style={{ flex: 1, height: 3, background: "rgba(245,240,228,.1)", marginRight: 26, position: "relative" }}>
                <div style={{ position: "absolute", left: 0, top: 0, height: 3, width: `${f2(bar * 100)}%`, background: near > 0.5 ? kit.hi : kit.line, boxShadow: near > 0.5 ? `0 0 10px ${kit.hi}` : undefined }} />
              </div>
              {r.values.map((x, k) => (
                <div key={k} style={{ marginRight: 20, display: "flex", alignItems: "baseline", gap: 6 }}>
                  <span style={{ font: `${kit.numWeight} ${kit.title(V ? 84 : 96)}px ${kit.num}`, color: kit.ink, fontVariantNumeric: "tabular-nums" }}>{x.v}</span>
                  {x.unit && <span style={{ font: `500 ${kit.item(24)}px ${kit.sans}`, color: kit.line }}>{x.unit}</span>}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <Exhibit kit={kit} img={img} box={V ? { left: 200, top: 1340, width: 680, height: 400 } : { left: 110, top: 260, width: 620, height: 640 }} tiltY={V ? 0 : 12 + sway} tiltZ={V ? 1 : kit.r("ex-z", -2, 2)} />
    </>
  );
}

/** 版式三 · 台阶:每轮一根立柱,按数值从地面长高,金线连起柱顶,镜头横着往右走 */
function Stairs({ kit, rows, when, pos, img, sway }: Ctx) {
  const { t, V, W, H } = kit;
  const n = rows.length;
  const colW = kit.item(V ? 250 : 300);
  const gap = V ? 34 : 56;
  const maxH = V ? 620 : 520;
  const nums = rows.map((r) => r.n);
  const lo = Math.min(...nums, 0);
  const hi = Math.max(...nums, 1);
  const hOf = (v: number) => 130 + ((v - lo) / (hi - lo || 1)) * (maxH - 130);
  const totalW = n * colW + (n - 1) * gap;
  const view = V ? W - 120 : img ? W * 0.6 : W - 530; // 横版左下角是小头像,让开
  const panK = totalW > view ? (n > 1 ? pos / (n - 1) : 0) : 0.5;
  const panX = totalW > view ? mix(0, view - totalW, panK) : (view - totalW) / 2;
  const baseY = V ? H * 0.74 : H * 0.84;
  const left = V ? 60 : img ? 80 : 400;
  const tops = rows.map((r, i) => ({ x: i * (colW + gap) + colW / 2, y: -hOf(r.n) * eCam(prog(t, when[i] - 0.1, 0.8)) }));
  const shown = rows.map((_, i) => t >= when[i] - 0.1);
  const line = tops.filter((_, i) => shown[i]).map((p, i) => `${i ? "L" : "M"}${f2(p.x)} ${f2(p.y)}`).join("");
  return (
    <>
      <div className="fin-plane" style={{ left, top: baseY, transform: `rotateY(${f2(V ? 0 : kit.r("st-y", -11, -5) + sway)}deg) rotateX(${f2(V ? 0 : kit.r("st-x", 3, 8))}deg) translateX(${f2(panX)}px)` }}>
        <div style={{ position: "absolute", left: -500, width: totalW + 1000, top: 0, height: 2, background: kit.line, opacity: 0.6 }} />
        {rows.map((r, i) => {
          const near = 1 - cl(Math.abs(i - pos));
          const h = -tops[i].y;
          return (
            <div key={i} className="fin-stair" style={{ ...kit.panel(near), clipPath: "none", left: i * (colW + gap), width: colW, top: -h, height: h, opacity: f2(cl((t - (when[i] - 0.1)) / 0.25) * mix(0.5, 1, near)), filter: `saturate(${f2(0.5 + near * 0.5)})`, paddingBottom: 18 }}>
              <div style={{ font: `${kit.zhWeight} ${kit.item(30)}px ${kit.sans}`, color: kit.ink, letterSpacing: ".06em" }}>{r.label}</div>
            </div>
          );
        })}
        <svg className="fin-tree-lines" width={10} height={10} style={{ left: 0, top: 0 }}>
          {line && <path d={line} fill="none" style={{ stroke: kit.hi, strokeWidth: 3, filter: `drop-shadow(0 0 7px ${kit.hi})` }} />}
          {tops.map((p, i) => shown[i] && <circle key={i} cx={p.x} cy={p.y} r={7} style={{ fill: i === Math.round(pos) ? "#fff" : kit.line }} />)}
        </svg>
        {rows.map((r, i) => {
          const near = 1 - cl(Math.abs(i - pos));
          const x = r.values[0];
          return x ? (
            <div key={i} className="fin-chart-text" data-fx-role="label" style={{ left: tops[i].x, top: tops[i].y - kit.title(V ? 104 : 124), transform: `translateX(-50%) scale(${f2(0.8 + near * 0.2)})`, opacity: f2(cl((t - when[i]) / 0.3) * mix(0.55, 1, near)) }}>
              <span style={{ font: `${kit.numWeight} ${kit.title(V ? 78 : 92)}px ${kit.num}`, color: kit.ink, fontVariantNumeric: "tabular-nums" }}>{x.v}</span>
              {x.unit && <span style={{ font: `500 ${kit.item(24)}px ${kit.sans}`, color: kit.line, marginLeft: 6 }}>{x.unit}</span>}
            </div>
          ) : null;
        })}
      </div>
      <Exhibit kit={kit} img={img} box={V ? { left: 240, top: 480, width: 600, height: 300 } : { left: W - 620, top: 170, width: 520, height: 620 }} tiltY={V ? 0 : -14 - sway} tiltZ={kit.r("ex-z", -2, 2)} />
    </>
  );
}

const LAYOUTS = ["roll", "sheet", "stairs"] as const;

/** 趋势与累计:一轮轮推进,当前轮最亮,旧轮压暗但都还在;可配一张证据图,人缩成小头像 */
function FinLedger({ params, playToken }: EffectProps<FinLedgerParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const { t, D, V, W } = kit;
  const rows = parseRows(params.items, String(params.unit ?? ""));
  const when = finWhen(params.times, rows.length, D, 1.2, 2.2);
  const out = Number.isFinite(D) ? cl((t - (D - 0.6)) / 0.5) : 0;
  const pos = when.reduce((sum, w, i) => sum + (i === 0 ? 0 : eCam(prog(t, w - 0.1, 0.8))), 0);
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, rows, when, pos, img: String(params.img ?? ""), sway: kit.sway("ledger", 1.5) };
  const leftHead = layout !== "roll";
  const note = String(params.note ?? "");
  return (
    <FinBackdrop t={t} D={D} image={params.backdrop} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={{ ...kit.lens(cl((t - 0.3) / 0.4)), ...finWipe(out, layout === "stairs" ? "sink" : "up") }}>
        <div style={leftHead ? { position: "absolute", left: V ? 70 : 110, top: V ? 500 : 70, maxWidth: V ? 900 : 1400, zIndex: 2 } : { position: "absolute", left: 0, right: 0, top: V ? 510 : 70, zIndex: 2 }}>
          <FinHeading t={t} at={0.5} out={0} zh={String(params.title ?? "")} en={String(params.titleEn ?? "")} size={kit.title(V ? 56 : 54)} kit={kit} align={leftHead ? "left" : "center"} />
        </div>
        {layout === "roll" && <Roll {...ctx} />}
        {layout === "sheet" && <Sheet {...ctx} />}
        {layout === "stairs" && <Stairs {...ctx} />}
      </div>
      {note && (
        <div className="fin-note" style={{ top: V ? 1440 : 1000, padding: V ? "0 90px" : "0 420px", font: `400 ${kit.item(V ? 30 : 26)}px ${kit.sans}`, letterSpacing: ".1em", maxWidth: W, opacity: f2(cl((t - 1.6) / 0.5) * (1 - out)) }}>
          {note}
        </div>
      )}
      <FinPip kit={kit} params={params} side="left" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finLedgerDef: EffectDef<FinLedgerParams> = {
  id: "fin-ledger",
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinLedger",
  description: "轮次账本 · 一轮轮推进的数字,有滚动账本、明细表、台阶三种版式,当前轮最亮;可配倾斜的证据图,人缩成小头像",
  tags: ["3D 浮屏", "逐条落位"],
  fn: "trend",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  pipAt: finPipAt("left"),
  defaults: {
    items: "第一轮,19|第二轮,22|第三轮,25",
    title: "",
    unit: "",
    note: "",
    titleEn: "",
    times: "",
    img: "",
    backdrop: "",
    camSrc: "",
    ...FIN_STYLE_DEFAULTS,
    ...FIN_CONTENT_DEFAULTS,
    ...FIN_PIP_DEFAULTS,
  },
  demo: { title: "每一轮的条件", unit: "元" },
  controls: [
    { key: "items", label: "每一轮(标签,数值;可再加:单位,数值,单位。行用 | 或换行隔开)", type: "textarea", rows: 5 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "note", label: "底部一句话(可空)", type: "text" },
    { key: "titleEn", label: "英文小字(可空)", type: "text" },
    { key: "times", label: "每轮出现的秒(逗号分隔,可空)", type: "text" },
    mediaControl("img", "证据图(可空)"),
    mediaControl("backdrop", "背景照片(可空,会压暗虚化)"),
    CAM_CONTROL,
    ...finStyleControls([{ label: "滚动账本", value: "roll" }, { label: "明细表", value: "sheet" }, { label: "台阶", value: "stairs" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinLedger,
};

import type { EffectDef, EffectProps } from "../../types";
import { MediaImg } from "../MediaImg";
import {
  FIN_LOW_H, FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinOverlay, cl, eBack, eCam, eOut, f2, finDrag, finFit, finOverlayControls, finTextW, mediaControl, prog, useLinKit, type FinKit,
} from "./kit";

export interface FinPlateParams {
  name: string;
  role: string;
  org: string;
  img: string;
  nameEn: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; name: string; role: string; org: string; img: string; en: string; out: number; x: number; y: number; right: boolean }

/** 版式一 · 金线名牌:没有底板。金线从边上射出,名字从线上升起,头衔从线下垂出,光点停在线头 */
function Thread({ kit, name, role, org, en, out, x, y: y0, right }: Ctx) {
  const { t, V } = kit;
  const y = V ? y0 : y0 - 105; // 线下还垂着头衔,横版整体抬起,不碰字幕
  const nameMax = V ? 760 : 720;
  const px = finFit(name, kit.title(V ? 104 : 92), nameMax, 0.06);
  const sub = [role, org].filter(Boolean).join("  ·  ");
  const subPx = finFit(sub, kit.item(V ? 36 : 32), V ? 880 : 840, 0.04);
  const w = Math.min(V ? 900 : 860, Math.max(finTextW(name, px, 0.06), finTextW(sub, subPx, 0.04), finTextW(en, 22, 0.3)) + 120);
  const g = eCam(prog(t, 0.05, 0.75)) * (1 - eCam(cl(out * 2 - 1)));
  const up = eOut(prog(t, 0.4, 0.7)) * (1 - eCam(cl(out * 2)));
  const down = eOut(prog(t, 0.7, 0.7)) * (1 - eCam(cl(out * 2)));
  const left = right ? x - w : x;
  const textSide = right ? { right: 0, textAlign: "right" as const } : { left: 0 };
  return (
    <div className="fin-drag" {...finDrag} style={{ left, top: y, width: w, height: 2, textShadow: FIN_SHADOW }}>
      <div style={{ position: "absolute", bottom: 8, overflow: "hidden", height: px * 1.3, width: w, ...textSide }}>
        <div style={{ font: `${kit.zhWeight} ${px}px/1.3 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink, whiteSpace: "nowrap", transform: `translateY(${f2((1 - up) * 104)}%)` }}>{name}</div>
      </div>
      <div style={{ position: "absolute", top: 0, height: 2, background: kit.line, boxShadow: "0 1px 10px rgba(0,0,0,.6)", width: `${f2(g * 100)}%`, ...(right ? { right: 0 } : { left: 0 }) }} />
      {g > 0.02 && g < 1 && <div style={{ position: "absolute", top: -5, width: 12, height: 12, borderRadius: 6, background: "#fff", boxShadow: `0 0 16px ${kit.hi}`, ...(right ? { right: `${f2(g * 100)}%` } : { left: `${f2(g * 100)}%` }) }} />}
      <div style={{ position: "absolute", top: 10, overflow: "hidden", width: w, height: subPx * 1.5 + 34, ...textSide }}>
        <div style={{ transform: `translateY(${f2((down - 1) * 100)}%)` }}>
          {sub && <div style={{ font: `500 ${subPx}px/1.5 ${kit.sans}`, letterSpacing: ".04em", color: kit.ink, whiteSpace: "nowrap" }}>{sub}</div>}
          {en && <div style={{ font: `500 ${kit.item(20)}px/34px ${kit.num}`, letterSpacing: ".3em", color: kit.line, textTransform: "uppercase", whiteSpace: "nowrap" }}>{en}</div>}
        </div>
      </div>
    </div>
  );
}

/** 版式二 · 落地牌:一块实体牌绕底边从后往前立起,左边方形肖像或首字,退场再向后倒下 */
function Slab({ kit, name, role, org, img, en, out, x, y, right }: Ctx) {
  const { t, V } = kit;
  const h = V ? 190 : 170;
  const nameMax = V ? 560 : 520;
  const px = finFit(name, kit.title(V ? 72 : 64), nameMax, 0.05);
  const sub = [role, org].filter(Boolean).join(" · ");
  const subPx = finFit(sub, kit.item(28), nameMax);
  const w = h + 56 + Math.max(finTextW(name, px, 0.05), finTextW(sub, subPx, 0)) + 30;
  const k = eBack(prog(t, 0.1, 0.75));
  const rx = (1 - k) * -82 + out * -88;
  return (
    <div className="fin-drag lin-3d" {...finDrag} style={{ left: right ? x - w : x, top: y - h, width: w, height: h }}>
      <div style={{ ...kit.sheet(1), position: "absolute", inset: 0, display: "flex", alignItems: "center", boxSizing: "border-box", overflow: "hidden", transformOrigin: "50% 100%", opacity: f2(cl(t / 0.2) * (1 - out)), transform: `rotateX(${f2(rx)}deg)` }}>
        <div style={{ width: h, height: "100%", flexShrink: 0, position: "relative", overflow: "hidden", background: `linear-gradient(150deg,${kit.a},${kit.b})`, display: "flex", alignItems: "center", justifyContent: "center", font: `${kit.zhWeight} ${h * 0.52}px ${kit.sans}`, color: kit.ink }}>
          {img ? <MediaImg src={img} tStart={0} className="fin-cover" /> : Array.from(name)[0]}
        </div>
        <div style={{ width: 2, alignSelf: "stretch", background: kit.line }} />
        <div style={{ padding: "0 28px", whiteSpace: "nowrap", opacity: f2(cl((t - 0.5) / 0.4)), transform: `translateX(${f2((1 - eOut(prog(t, 0.5, 0.6))) * -24)}px)` }}>
          <div style={{ font: `${kit.zhWeight} ${px}px/1.25 ${kit.sans}`, letterSpacing: ".05em", color: kit.ink }}>{name}</div>
          {sub && <div style={{ font: `400 ${subPx}px/1.4 ${kit.sans}`, color: "rgba(245,240,228,.8)", marginTop: 4 }}>{sub}</div>}
          {en && <div style={{ font: `500 ${kit.item(18)}px ${kit.num}`, letterSpacing: ".26em", color: kit.line, textTransform: "uppercase", marginTop: 6 }}>{en}</div>}
        </div>
      </div>
    </div>
  );
}

/** 版式三 · 档案格:上下两根细线从中间向两头张开,姓名、头衔、机构各占一格,一格格翻上来 */
function Cells({ kit, name, role, org, en, out, x, y, right }: Ctx) {
  const { t, V } = kit;
  const cells = [{ k: en, v: name, big: true }, { k: "", v: role, big: false }, { k: "", v: org, big: false }].filter((c) => c.v);
  const cap = kit.item(18);
  const sizes = cells.map((c) => finFit(c.v, c.big ? kit.title(V ? 64 : 60) : kit.item(V ? 34 : 36), V ? (c.big ? 340 : 240) : (c.big ? 360 : 300), 0.03));
  const widths = cells.map((c, i) => Math.max(finTextW(c.v, sizes[i], 0.03), finTextW(c.k, cap, 0.2)) + 52);
  const w = widths.reduce((a, b) => a + b, 0);
  const h = V ? 130 : 136;
  const open = eCam(prog(t, 0.05, 0.6)) * (1 - eCam(cl(out * 2 - 1)));
  let cx = 0;
  return (
    <div className="fin-drag lin-3d" {...finDrag} style={{ left: right ? x - w : x, top: y - h, width: w, height: h, textShadow: FIN_SHADOW }}>
      {[0, h].map((yy) => <div key={yy} style={{ position: "absolute", left: `${f2(50 - open * 50)}%`, width: `${f2(open * 100)}%`, top: yy, height: 1.5, background: kit.line }} />)}
      {cells.map((c, i) => {
        const left = cx;
        cx += widths[i];
        const k = eBack(prog(t, 0.35 + i * 0.2, 0.55));
        const shut = eCam(cl(out * 2 - i * 0.2));
        return (
          <div key={i} data-fx-role="label" style={{ position: "absolute", left, top: 0, width: widths[i], height: h, boxSizing: "border-box", padding: "14px 26px 0", whiteSpace: "nowrap", borderLeft: i ? "1px solid rgba(245,240,228,.3)" : undefined, background: "rgba(8,9,13,.66)", opacity: f2(cl((t - 0.35 - i * 0.2) / 0.15) * (1 - shut)), transformOrigin: "50% 100%", transform: `rotateX(${f2((1 - k) * -75 + shut * 75)}deg)` }}>
            {c.k && <div style={{ font: `500 ${cap}px ${kit.num}`, letterSpacing: ".24em", color: kit.line, textTransform: "uppercase" }}>{c.k}</div>}
            <div style={{ font: `${c.big ? kit.zhWeight : 500} ${sizes[i]}px/${h - 52}px ${kit.sans}`, color: kit.ink, letterSpacing: ".03em" }}>{c.v}</div>
          </div>
        );
      })}
    </div>
  );
}

const LAYOUTS = ["thread", "slab", "cells"] as const;

/** 人名与身份:放在画面下方,不压脸。金线名牌、落地牌、档案格三种版式 */
function FinPlate({ params, playToken }: EffectProps<FinPlateParams>) {
  const kit = useLinKit(params, playToken);
  const { V, W } = kit;
  const right = !V && params.side === "right";
  const ctx: Ctx = {
    kit, name: String(params.name ?? ""), role: String(params.role ?? ""), org: String(params.org ?? ""), img: String(params.img ?? ""), en: String(params.nameEn ?? ""),
    out: kit.out(0.55), x: right ? W - 96 : V ? 64 : 96, y: V ? 1400 : FIN_LOW_H, right,
  };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "thread" && <Thread {...ctx} />}
      {layout === "slab" && <Slab {...ctx} />}
      {layout === "cells" && <Cells {...ctx} />}
    </FinOverlay>
  );
}

export const finPlateDef: EffectDef<FinPlateParams> = {
  id: "fin-plate",
  hideControls: ["seed"],
  addedAt: "2026-11-01",
  name: "FinPlate",
  description: "人名与身份 · 画面下方不压脸:金线名牌(线上升名字、线下垂头衔)、落地牌(绕底边立起,带肖像或首字)、档案格(逐格翻上来)三种版式",
  tags: ["扫过点亮", "逐条落位"],
  fn: "person",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { name: "陈知远", role: "", org: "", img: "", nameEn: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { role: "首席分析师", org: "某研究所" },
  controls: [
    { key: "name", label: "名字", type: "text" },
    { key: "role", label: "头衔(可空)", type: "text" },
    { key: "org", label: "机构(可空)", type: "text" },
    { key: "nameEn", label: "英文小字(可空)", type: "text" },
    mediaControl("img", "肖像(可空,落地牌版式用;留空显示首字)"),
    ...finOverlayControls([{ label: "金线名牌", value: "thread" }, { label: "落地牌", value: "slab" }, { label: "档案格", value: "cells" }]),
  ],
  Component: FinPlate,
};

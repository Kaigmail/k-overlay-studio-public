import type { EffectDef, EffectProps } from "../../types";
import { FIN_INK, FIN_STYLE_DEFAULTS, FinBackdrop, cl, finCap, resolveLinTheme, eCam, f2, finCurrent, finFit, finFitLines, finPos, finRows, finStyleControls, finWhen, mix, prog, useLinKit, type FinKit } from "./kit";
import { FIN_CAM_DEFAULTS, FIN_CAM_MS, FinBrackets, FinCamVideo, camPos, camOff, camSize, clampBox, lerpBox, finCamControls, finCamK, finCamShow, finCamSpeed, finClock, stageOf, type CamBox } from "./cam";

export interface FinPipCamParams {
  camSrc: string;
  side: string;
  size: number;
  note: string;
  title: string;
  label: string;
  /** 资料区一行一条:要点,说明 */
  items: string;
  current: string;
  times: string;
  [key: string]: unknown;
}

const LAYOUTS = ["dossier", "edition", "wire"] as const;
type Layout = (typeof LAYOUTS)[number];

/** 三个版式的窗各不相同:站在中线的竖窗 / 从底边长出来的高窗 / 贴顶贴边的宽窗 */
function dockBox(p: Record<string, unknown>, layout: Layout, W: number, H: number): CamBox {
  const V = H > W, s = camSize(p), left = p.side !== "right";
  const { dx, dy } = camOff(p);
  let b: CamBox;
  if (layout === "edition") {
    const w = (V ? 952 : 590) * s, h = (V ? 620 : 930) * s;
    b = { x: left ? (V ? 64 : 110) : W - (V ? 64 : 110) - w, y: V ? 1500 - h : H - h, w, h, r: 0 };
  } else if (layout === "wire") {
    const w = V ? W * Math.min(1, s) : 1240 * s, h = (V ? 608 : 698) * s;
    b = { x: left ? 0 : W - w, y: V ? 196 : 0, w, h, r: 0 };
  } else {
    const w = (V ? 700 : 600) * s, h = (V ? 700 : 750) * s;
    b = { x: left ? (V ? 72 : 130) : W - (V ? 72 : 130) - w, y: V ? 236 : (H - h) / 2, w, h, r: 3 };
  }
  return clampBox({ ...b, x: b.x + dx, y: b.y + dy }, W, H);
}

interface Row { name: string; text: string }
interface Ctx { kit: FinKit; g: CamBox; dock: CamBox; rows: Row[]; pos: number; title: string; label: string; note: string; left: boolean; show: (at: number) => number }

/** 版式一 · 档案窗:金边窗不动,外面还有一圈细框随讲解左右微斜;资料是一列带编号的行,念到的亮 */
function Dossier({ kit, g, dock, rows, pos, title, label, note, left, show }: Ctx) {
  const { t, V, W } = kit;
  const seen = show(0.55);
  const wave = Math.abs((pos % 2) - 1);
  const tilt = mix(1.5, -1.5, wave) * (left ? 1 : -1) + kit.sway("frame", 0.25);
  const x = V ? 72 : left ? dock.x + dock.w + 96 : 110;
  const w = V ? W - 144 : (left ? W - x - 110 : dock.x - 96 - x);
  const tp = title ? finFitLines(title, kit.title(V ? 72 : 76), w, 0.08, 2) : null;
  const rowH = V ? 112 : 132;
  const blockH = (label ? 44 : 0) + (tp ? tp.lines.length * tp.px * 1.24 : 0) + 72 + rows.length * rowH + (note ? 56 : 0);
  const y = V ? dock.y + dock.h + 72 : Math.max(90, (kit.H - blockH) / 2);
  const ruled = eCam(prog(t, 0.75, 0.8)) * seen;
  return (
    <>
      <div style={{ position: "absolute", left: dock.x, top: dock.y, width: dock.w, height: dock.h, zIndex: 8, pointerEvents: "none", opacity: f2(seen) }}>
        <div style={{ position: "absolute", inset: -20, border: `1px solid ${kit.line}`, opacity: 0.62, transform: `rotate(${f2(tilt)}deg)` }} />
      </div>
      <div style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, zIndex: 8, boxSizing: "border-box", border: `2px solid ${kit.line}`, opacity: f2(cl(seen * 2)), boxShadow: "0 28px 80px rgba(0,0,0,.6)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", left: dock.x, top: dock.y + dock.h + 28, width: dock.w, zIndex: 8, font: `500 ${kit.item(22)}px ${kit.num}`, letterSpacing: ".24em", color: kit.line, opacity: f2(seen), whiteSpace: "nowrap", display: V ? "none" : "block" }}>{finClock(t)}</div>
      <div style={{ position: "absolute", left: x, top: y, width: w, opacity: f2(seen), transform: `translateX(${f2((1 - seen) * (left ? 44 : -44))}px)` }}>
        {label && <div style={{ font: `500 ${kit.title(24)}px ${kit.num}`, letterSpacing: ".3em", color: kit.line, textTransform: "uppercase", marginBottom: 18, whiteSpace: "nowrap" }}>{label}</div>}
        {tp && tp.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${tp.px}px/1.24 ${kit.sans}`, letterSpacing: ".08em", color: kit.ink, whiteSpace: "nowrap" }}>{l}</div>)}
        <div style={{ height: 1, width: "100%", margin: rows.length || note ? "30px 0 12px" : "28px 0 0", background: kit.line, transformOrigin: left ? "0 50%" : "100% 50%", transform: `scaleX(${f2(ruled)})` }} />
        {rows.map((r, i) => {
          const on = cl(1 - Math.abs(i - pos)), seenRow = eCam(prog(t, 1.1 + i * 0.16, 0.5)) ;
          return (
            <div key={i} className="fin-row" style={{ position: "relative", height: rowH, gap: 24, opacity: f2(seenRow * mix(0.36, 1, on)), borderBottom: "1px solid rgba(245,240,228,.13)", transform: `translateX(${f2((1 - seenRow) * 26 + on * 8)}px)` }}>
              <div style={{ width: 78, font: `${kit.numWeight} ${kit.item(44)}px ${kit.num}`, color: on > 0.5 ? kit.hi : FIN_INK }}>{String(i + 1).padStart(2, "0")}</div>
              <div style={{ minWidth: 0 }}>
                <div style={{ font: `${kit.zhWeight} ${finFit(r.name, kit.item(V ? 44 : 46), w - 110, 0.04)}px/1.25 ${kit.sans}`, letterSpacing: ".04em", color: kit.ink }}>{r.name}</div>
                {r.text && <div style={{ font: `400 ${finFit(r.text, kit.item(V ? 30 : 30), w - 110, 0)}px/1.4 ${kit.sans}`, color: "rgba(245,240,228,.68)" }}>{r.text}</div>}
              </div>
            </div>
          );
        })}
        {note && <div style={{ marginTop: 22, font: `400 ${finFit(note, kit.item(28), w, 0)}px ${kit.sans}`, color: "rgba(245,240,228,.66)", whiteSpace: "nowrap", opacity: f2(cl((t - 2) / 0.5)) }}>{note}</div>}
      </div>
    </>
  );
}

/** 版式二 · 刊头:人从底边长出来,大标题占满人对面;只留当前这一条,大编号带着它换 */
function Edition({ kit, g, dock, rows, pos, title, label, note, left, show }: Ctx) {
  const { t, V, W } = kit;
  const seen = show(0.45);
  const i = Math.min(rows.length - 1, Math.round(pos));
  const u = rows.length ? cl(1 - Math.abs(pos - i) * 2) : 0;
  const cur = rows[i];
  const textX = V ? 64 : left ? dock.x + dock.w + 90 : 110;
  const textW = V ? W - 128 : (left ? W - textX - 110 : dock.x - 90 - textX);
  const big = title ? finFitLines(title, kit.title(V ? 148 : 172), textW, 0.02, 2) : null;
  const inY = (1 - seen) * 40;
  const align = V ? "left" : left ? "right" : "left";
  return (
    <>
      <div style={{ position: "absolute", left: textX, width: textW, top: V ? 226 : 96, textAlign: align, opacity: f2(seen), transform: `translateY(${f2(inY)}px)`, whiteSpace: "nowrap" }}>
        {label && <div style={{ font: `500 ${kit.title(24)}px ${kit.num}`, letterSpacing: ".34em", color: kit.line, textTransform: "uppercase", marginBottom: 16 }}>{label}</div>}
        {big && big.lines.map((l, n) => <div key={n} style={{ font: `${kit.zhWeight} ${big.px}px/1.12 ${kit.sans}`, letterSpacing: ".02em", color: FIN_INK }}>{l}</div>)}
      </div>
      {V && <div style={{ position: "absolute", left: 0, top: g.y + g.h, width: W, height: 2, zIndex: 8, background: kit.line, opacity: f2(seen), transformOrigin: "0 50%", transform: `scaleX(${f2(eCam(prog(t, 0.5, 0.9)))})` }} />}
      {!V && <div style={{ position: "absolute", left: left ? g.x + g.w : g.x - 2, top: g.y, width: 2, height: g.h, zIndex: 8, background: kit.line, opacity: f2(seen), transformOrigin: "50% 100%", transform: `scaleY(${f2(eCam(prog(t, 0.55, 0.8)))})`, boxShadow: `0 0 16px ${kit.line}66`, pointerEvents: "none" }} />}
      {(cur || note) && (
        <div style={{ position: "absolute", left: textX, width: textW, ...(V ? { bottom: kit.H - dock.y + 34 } : { bottom: 96 }), textAlign: align, opacity: f2(seen), whiteSpace: "nowrap" }}>
          {rows.length > 1 && <div style={{ font: `${kit.numWeight} ${kit.title(V ? 92 : 108)}px/1 ${kit.num}`, color: kit.hi }}>{String(i + 1).padStart(2, "0")}<span style={{ font: `400 ${kit.item(30)}px ${kit.num}`, color: "rgba(245,240,228,.55)", marginLeft: 12 }}>/ {String(rows.length).padStart(2, "0")}</span></div>}
          {cur && <div style={{ marginTop: 16, opacity: f2(u), transform: `translateY(${f2((1 - u) * 14)}px)` }}>
            <div style={{ font: `${kit.zhWeight} ${finFit(cur.name, kit.item(68), textW, 0.04)}px/1.25 ${kit.sans}`, letterSpacing: ".04em", color: kit.ink }}>{cur.name}</div>
            {cur.text && <div style={{ font: `400 ${finFit(cur.text, kit.item(36), textW, 0)}px/1.5 ${kit.sans}`, color: "rgba(245,240,228,.78)" }}>{cur.text}</div>}
          </div>}
          {note && !V && <div style={{ marginTop: 24, paddingTop: 16, borderTop: "1px solid rgba(245,240,228,.24)", font: `400 ${finFit(note, kit.item(28), textW, 0)}px ${kit.sans}`, color: "rgba(245,240,228,.64)" }}>{note}</div>}
        </div>
      )}
      {V && note && <div style={{ position: "absolute", left: 64, right: 64, top: g.y + g.h + 18, font: `400 ${finFit(note, kit.item(28), W - 128, 0)}px ${kit.sans}`, color: "rgba(245,240,228,.68)", textAlign: left ? "left" : "right", whiteSpace: "nowrap", opacity: f2(seen) }}>{note}</div>}
    </>
  );
}

/** 版式三 · 电讯:宽窗贴着画面边,旁边是对齐的一张窄表,底下一条走字,有时码在跳 */
function Wire({ kit, g, dock, rows, pos, title, label, note, left, show }: Ctx) {
  const { t, V, W } = kit;
  const seen = show(0.5);
  const x = V ? 64 : left ? dock.x + dock.w + 66 : 72;
  const w = V ? W - 128 : (left ? W - x - 72 : dock.x - 66 - x);
  const y = V ? dock.y + dock.h + 40 : 72;
  const rowH = V ? 104 : 118;
  const stripY = V ? 1440 : dock.y + dock.h + 28;
  const stripX = V ? 64 : left ? 72 : dock.x;
  const stripW = V ? W - 128 : dock.w - 72;
  const tsize = title ? finFit(title, kit.title(V ? 62 : 58), w, 0.06) : 0;
  const i = Math.min(rows.length - 1, Math.round(pos));
  const u = rows.length ? cl(1 - Math.abs(pos - i) * 2) : 0;
  const cur = rows[i];
  const tick = note ? `${note}　／　`.repeat(8) : "";
  const roll = (t * 46) % Math.max(1, (Array.from(note).length + 3) * kit.item(28));
  return (
    <>
      <FinBrackets g={{ ...g, x: g.x, y: g.y }} kit={kit} opacity={seen} gap={-14} />
      <div style={{ position: "absolute", left: g.x + 26, top: g.y + 24, zIndex: 8, display: "flex", alignItems: "center", gap: 10, font: `500 ${kit.item(19)}px ${kit.num}`, letterSpacing: ".18em", color: FIN_INK, textShadow: "0 1px 8px rgba(0,0,0,.7)", opacity: f2(seen), whiteSpace: "nowrap" }}>
        <span style={{ width: 11, height: 11, borderRadius: 11, background: kit.hi, opacity: Math.floor(t * 1.5) % 2 ? 0.35 : 1 }} />{finClock(t)}
      </div>
      <div style={{ position: "absolute", left: x, top: y, width: w, opacity: f2(seen) }}>
        {label && <div style={{ font: `500 ${kit.title(22)}px ${kit.num}`, letterSpacing: ".28em", color: kit.line, textTransform: "uppercase", marginBottom: 12, whiteSpace: "nowrap" }}>{label}</div>}
        {title && <div style={{ font: `${kit.zhWeight} ${tsize}px/1.25 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink, whiteSpace: "nowrap", paddingBottom: 18, borderBottom: `2px solid ${kit.line}` }}>{title}</div>}
        {rows.map((r, i) => {
          const on = cl(1 - Math.abs(i - pos));
          const nameW = r.text ? w * 0.4 : w;
          return (
            <div key={i} className="fin-row" style={{ position: "relative", height: rowH, justifyContent: "space-between", gap: 16, borderBottom: "1px solid rgba(245,240,228,.14)", background: `linear-gradient(90deg,${kit.a}${on > 0.5 ? "88" : "00"},transparent)`, padding: "0 8px", opacity: f2(eCam(prog(t, 1 + i * 0.1, 0.4)) * mix(0.5, 1, on)) }}>
              <div style={{ font: `${on > 0.5 ? kit.zhWeight : 400} ${finFit(r.name, kit.item(V ? 40 : 36), nameW, 0)}px ${kit.sans}`, color: kit.ink }}>{r.name}</div>
              {r.text && <div style={{ font: `400 ${finFit(r.text, kit.item(V ? 32 : 28), w * 0.54, 0)}px ${kit.num}`, color: on > 0.5 ? kit.hi : "rgba(245,240,228,.72)" }}>{r.text}</div>}
            </div>
          );
        })}
      </div>
      {!V && cur && (
        <div style={{ position: "absolute", left: stripX, width: stripW, top: dock.y + dock.h + (note ? 104 : 40), height: 110, display: "flex", alignItems: "baseline", gap: 26, whiteSpace: "nowrap", opacity: f2(seen * u), transform: `translateY(${f2((1 - u) * 14)}px)` }}>
          <span style={{ font: `${kit.zhWeight} ${finFit(cur.name, kit.item(70), stripW * 0.5, 0.04)}px ${kit.sans}`, letterSpacing: ".04em", color: kit.ink }}>{cur.name}</span>
          {cur.text && <span style={{ font: `400 ${finFit(cur.text, kit.item(38), stripW * 0.46, 0)}px ${kit.sans}`, color: kit.hi }}>{cur.text}</span>}
        </div>
      )}
      {note && (
        <div style={{ position: "absolute", left: stripX, top: stripY, width: stripW, height: 56, overflow: "hidden", borderTop: `1px solid ${kit.line}`, borderBottom: "1px solid rgba(245,240,228,.2)", opacity: f2(seen) }}>
          <div style={{ position: "absolute", left: -roll, top: 0, font: `400 ${kit.item(28)}px/56px ${kit.sans}`, color: "rgba(245,240,228,.82)", whiteSpace: "nowrap" }}>{tick}</div>
        </div>
      )}
    </>
  );
}

const geom = (p: Record<string, unknown>, layout: Layout, W: number, H: number, el: number, total: number) => {
  const k = finCamK(el, total);
  return { ...lerpBox(dockBox(p, layout, W, H), W, H, k), k };
};
/** pipAt 拿不到版式倾向之外的东西,配方也要算,所以和卡片共用 pickLayout */

const BIAS = ["stage", "editorial", "dense"];
const pickLayout = (p: Record<string, unknown>): Layout => (LAYOUTS as readonly string[]).includes(String(p.layout)) ? (p.layout as Layout) : LAYOUTS[BIAS.indexOf(resolveLinTheme(p).bias)];

/** 人缩成带金边的窗,旁边留出资料区。三个版式的窗形和资料排法都不同 */
function FinPipCam({ params, playToken }: EffectProps<FinPipCamParams>) {
  const kit = useLinKit(params, playToken, finCamSpeed(FIN_CAM_MS / 1000));
  const { t, D, W, H } = kit;
  const layout = pickLayout(params);
  const total = Number.isFinite(D) ? D : Infinity;
  const { k, ...g } = geom(params, layout, W, H, kit.rt, total);
  const dock = dockBox(params, layout, W, H);
  const rows: Row[] = finCap(finRows(params.items).map((r) => ({ name: r.parts[0] ?? "", text: r.parts.slice(1).join(",") })), 6, (name) => ({ name, text: "" }));
  const when = finWhen(params.times, rows.length, D, 1.4, 2.4);
  const fixed = finCurrent(params.current, rows.length);
  const pos = fixed >= 0 ? fixed : finPos(when, t);
  // 只填约定内容时:没有标题和资料,这句话就当大字,不留一行小字在空舞台上
  const note0 = String(params.note ?? ""), title0 = String(params.title ?? "");
  const lone = !title0 && !rows.length;
  const ctx: Ctx = { kit, g, dock, rows, pos, title: lone ? note0 : title0, label: String(params.label ?? ""), note: lone ? "" : note0, left: params.side !== "right", show: (at) => finCamShow(t, D, at, kit.rt) };
  return (
    <FinBackdrop t={t + 10} D={Infinity} glow={kit.a} material={kit.material} seed={kit.seed}>
      {layout === "dossier" && <Dossier {...ctx} />}
      {layout === "edition" && <Edition {...ctx} />}
      {layout === "wire" && <Wire {...ctx} />}
      <FinCamVideo g={g} src={params.camSrc} k={k} pos={camPos(g, W, H)} />
    </FinBackdrop>
  );
}

export const finPipCamDef: EffectDef<FinPipCamParams> = {
  id: "fin-pip",
  hideControls: ["panelShape",  "colorB"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinPip",
  description: "运镜 · 人缩成带金边的窗,旁边留资料区:档案窗(外框随讲解微斜)、刊头(人从底边长出,大标题压在身后)、电讯(宽窗贴边,窄表加走字)三种版式",
  tags: ["推近定格"],
  fn: "camera",
  selfPosition: true,
  vTier: "still",

  pipAt: (params, ratio, el, total) => {
    const { W, H } = stageOf(ratio);
    const { x, y, w, h, r } = geom(params, pickLayout(params), W, H, el, total);
    return { x, y, w, h, r, pos: camPos({ x, y, w, h }, W, H) };
  },
  defaults: {
    ...FIN_CAM_DEFAULTS,
    note: "",
    title: "",
    label: "",
    items: "",
    current: "",
    times: "",
    ...FIN_STYLE_DEFAULTS,
  },
  demo: { note: "这一段的重点" },
  controls: [
    ...finCamControls("窗的大小"),
    { key: "title", label: "资料区标题(可空)", type: "text" },
    { key: "label", label: "英文小字(可空)", type: "text" },
    { key: "items", label: "资料(要点,说明;行用 | 或换行隔开,可空)", type: "textarea", rows: 4 },
    { key: "note", label: "一句话(可空)", type: "text" },
    { key: "current", label: "固定第几条(从 1 数,留空按时间走)", type: "text" },
    { key: "times", label: "每条亮起的秒数(逗号隔开,可空)", type: "text" },
    ...finStyleControls([{ label: "档案窗", value: "dossier" }, { label: "刊头", value: "edition" }, { label: "电讯", value: "wire" }]),
  ],
  Component: FinPipCam,
};

import type { EffectDef, EffectProps } from "../../types";
import { FIN_SHADOW, FIN_STYLE_DEFAULTS, FinBackdrop, FinMedia, cl, eCam, f2, finFit, finStyleControls, mediaControl, mix, prog, resolveLinTheme, useLinKit, type FinKit } from "./kit";
import { FinCamVideo, camPos, finCamK, finCamShow, finCamSpeed, stageOf, type CamBox } from "./cam";

export interface FinSplitCamParams {
  camSrc: string;
  side: string;
  note: string;
  title: string;
  img: string;
  /** 人占多少(%) */
  split: number;
  /** 讲到后面改成多少(%),0 = 不变 */
  splitTo: number;
  /** 第几秒改,0 = 卡的一半 */
  splitAt: number;
  __start?: number;
  [key: string]: unknown;
}

const LAYOUTS = ["push", "slant", "gauge"] as const;
type Layout = (typeof LAYOUTS)[number];
const BIAS = ["stage", "editorial", "dense"];
const pickLayout = (p: Record<string, unknown>): Layout => (LAYOUTS as readonly string[]).includes(String(p.layout)) ? (p.layout as Layout) : LAYOUTS[BIAS.indexOf(resolveLinTheme(p).bias)];
const TILT = 6, TILT_V = 3;
const INSET = 34, GUTTER = 14;

/** 人占的比例,随时间变 */
function ratioAt(p: Record<string, unknown>, el: number, total: number) {
  const clampR = (v: number) => Math.max(25, Math.min(75, v)) / 100;
  const a = clampR(Number(p.split) || 50);
  const toN = Number(p.splitTo) || 0;
  if (!toN) return a;
  const at = Number(p.splitAt) || (Number.isFinite(total) ? total * 0.5 : 5);
  const roomy = !Number.isFinite(total) || at + 0.9 < total - 1.9;
  return roomy ? mix(a, clampR(toN), eCam(prog(el, at, 0.9))) : a;
}

/** 窗和中线。斜线版的斜边走遮罩:窗比一半多出一截,遮罩从斜线切开;满屏时切口在画外 */
function geom(p: Record<string, unknown>, layout: Layout, W: number, H: number, el: number, total: number) {
  const V = H > W, left = p.side !== "right" || V;
  const k = finCamK(el, total), f = ratioAt(p, el, total);
  const main = V ? H : W;
  const edge = main * f; // 中线到「人那一头」的距离
  const inset = layout === "gauge" ? INSET : 0;
  const slack = layout === "slant" ? (V ? W * Math.tan((TILT_V * Math.PI) / 180) : H * Math.tan((TILT * Math.PI) / 180)) / 2 + 2 : 0;
  const len = mix(main, edge + slack - inset - (inset ? GUTTER : 0), k);
  const start = left ? inset * k : main - len - inset * k;
  const cross0 = inset * k, crossLen = (V ? W : H) - 2 * cross0;
  const b: CamBox = V
    ? { x: cross0, y: start, w: crossLen, h: len, r: 10 * (inset ? k : 0) }
    : { x: start, y: cross0, w: len, h: crossLen, r: 10 * (inset ? k : 0) };
  if (layout === "slant" && k > 0) {
    const ang = V ? 180 - TILT_V * k : left ? 90 + TILT * k : 270 + TILT * k;
    const rad = (ang * Math.PI) / 180, sin = Math.sin(rad), cos = Math.cos(rad);
    const L = Math.abs(b.w * sin) + Math.abs(b.h * cos);
    const m = mix(-(slack + 200), slack, k); // 切口离窗边多远;负数 = 切口在窗外,什么也切不掉
    const off = len / 2 - m; // 切口离窗中心多远
    const stop = L / 2 + off;
    b.mask = `linear-gradient(${ang.toFixed(2)}deg,#000 ${(stop - 0.6).toFixed(1)}px,transparent ${(stop + 0.6).toFixed(1)}px)`;
  }
  const line = left ? edge * k + main * (1 - k) + 40 * (1 - k) : main - edge * k - 40 * (1 - k);
  return { g: b, k, f, line, left };
}

interface Ctx { kit: FinKit; f: number; line: number; left: boolean; k: number; img: string; start: number; title: string; note: string; show: number; g: CamBox }

/** 素材区这一块的范围 */
const matBox = ({ kit, f, left, k }: Ctx, inset = 0, slack = 0) => {
  const { W, H, V } = kit;
  const main = V ? H : W, cross = V ? W : H;
  const rest = main * (1 - f) + slack - inset - (inset ? GUTTER : 0);
  const pos = left ? main - rest - inset : inset;
  const slide = (1 - k) * (left ? rest * 0.25 : -rest * 0.25);
  return V ? { x: inset, y: pos + slide, w: cross - 2 * inset, h: rest } : { x: pos + slide, y: inset, w: rest, h: cross - 2 * inset };
};

/** 素材上的字:压在素材下沿,靠中线那边对齐 */
function Tag({ kit, title, note, show, box, align }: { kit: FinKit; title: string; note: string; show: number; box: { x: number; y: number; w: number; h: number }; align: "left" | "right" }) {
  if (!title && !note) return null;
  const maxW = box.w - 112;
  return (
    <>
      <div style={{ position: "absolute", left: box.x, top: box.y + box.h - (kit.V ? 600 : 420), width: box.w, height: kit.V ? 600 : 420, background: "linear-gradient(to top,rgba(5,6,9,.76),transparent)", opacity: f2(show), pointerEvents: "none" }} />
      <div style={{ position: "absolute", left: box.x + 56, width: maxW, bottom: kit.V ? kit.H - Math.min(box.y + box.h, 1500) + 24 : 170, textAlign: align, opacity: f2(show), transform: `translateY(${f2((1 - show) * 22)}px)`, whiteSpace: "nowrap", textShadow: FIN_SHADOW }}>
        {title && <div style={{ font: `${kit.zhWeight} ${finFit(title, kit.title(68), maxW, 0.08)}px/1.3 ${kit.sans}`, letterSpacing: ".08em", color: kit.ink }}>{title}</div>}
        {note && <div style={{ marginTop: 8, font: `400 ${finFit(note, kit.item(36), maxW, 0)}px ${kit.sans}`, color: "rgba(245,240,228,.82)" }}>{note}</div>}
      </div>
    </>
  );
}

const slowZoom = (t: number) => 1 + 0.08 * cl(t / 14);

/** 版式一 · 推线:金线从画外把人推到一边,线上有光;素材比线慢半拍滑进来 */
function Push(ctx: Ctx) {
  const { kit, line, img, start, title, note, show, left } = ctx;
  const { t, V, W, H } = kit;
  const box = matBox(ctx);
  const st = V
    ? { left: 0, top: line - 2, width: W, height: 4 }
    : { top: 0, left: line - 2, height: H, width: 4 };
  return (
    <>
      <div style={{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, overflow: "hidden" }}><FinMedia kit={kit} src={img} start={start} w={box.w} h={box.h} k={slowZoom(t)} /></div>
      <Tag kit={kit} title={title} note={note} show={show} box={box} align={V || left ? "left" : "right"} />
      <div style={{ position: "absolute", ...st, zIndex: 8, background: kit.line, boxShadow: `0 0 26px ${kit.line},0 0 4px #fff` }} />
    </>
  );
}

/** 版式二 · 斜切:分界线斜着,两侧不再是规矩的两块;线外再贴一条细线,素材压暗一点 */
function Slant(ctx: Ctx) {
  const { kit, line, img, start, title, note, show, left, k } = ctx;
  const { t, V, W, H } = kit;
  const slack = (V ? W * Math.tan((TILT_V * Math.PI) / 180) : H * Math.tan((TILT * Math.PI) / 180)) / 2 + 4;
  const box = matBox(ctx, 0, slack);
  const seg = (off: number, w: number, o: number) => V
    ? { left: -60, top: line - w / 2 + off, width: W + 120, height: w, opacity: o, transform: `rotate(${f2(-TILT_V * k)}deg)` }
    : { top: -80, left: line - w / 2 + off, height: H + 160, width: w, opacity: o, transform: `rotate(${f2(TILT * k)}deg)` };
  const away = left ? 18 : -18;
  return (
    <>
      <div style={{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, overflow: "hidden" }}><FinMedia kit={kit} src={img} start={start} w={box.w} h={box.h} k={slowZoom(t)} /></div>
      <Tag kit={kit} title={title} note={note} show={show} box={V || left ? box : { ...box, w: box.w - slack * 2 }} align="right" />
      <div style={{ position: "absolute", ...seg(0, 5, 1), zIndex: 8, background: kit.line, boxShadow: `0 0 18px ${kit.line}aa` }} />
      <div style={{ position: "absolute", ...seg(away, 1.5, f2(show) as unknown as number), zIndex: 8, background: kit.line }} />
    </>
  );
}

/** 版式三 · 调比例:人和素材是两块留缝的圆角板,缝里一个金色旋钮,上面的读数跟着比例变 */
function Gauge(ctx: Ctx) {
  const { kit, f, line, img, start, title, note, show, left, g } = ctx;
  const { t, V, W, H } = kit;
  const box = matBox(ctx, INSET);
  const pa = Math.round(f * 100), pb = 100 - pa;
  const cx = V ? W / 2 : line, cy = V ? line : H / 2;
  const adj = left ? -GUTTER / 2 : GUTTER / 2;
  const knob = { x: V ? cx : cx + adj, y: V ? cy + adj : cy };
  return (
    <>
      <div style={{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, overflow: "hidden", borderRadius: 10, outline: "1px solid rgba(245,240,228,.26)", opacity: f2(cl(show * 1.6)) }}><FinMedia kit={kit} src={img} start={start} w={box.w} h={box.h} k={slowZoom(t)} /></div>
      <Tag kit={kit} title={title} note={note} show={show} box={box} align={V || left ? "left" : "right"} />
      <div style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, zIndex: 8, borderRadius: g.r, boxSizing: "border-box", border: "1px solid rgba(245,240,228,.3)", pointerEvents: "none", opacity: f2(show) }} />
      <div style={{ position: "absolute", zIndex: 8, left: knob.x - 80, top: knob.y - 36, width: 160, height: 72, borderRadius: 36, background: `linear-gradient(180deg,${kit.line},#9a8355)`, boxShadow: "0 10px 26px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.55)", display: "flex", alignItems: "center", justifyContent: "center", font: `600 ${kit.item(32)}px ${kit.num}`, letterSpacing: ".02em", color: "#17120a", whiteSpace: "nowrap", opacity: f2(show), transform: `scale(${f2(mix(0.7, 1, show))})` }}>
        {left ? pa : pb}<span style={{ opacity: 0.45, margin: "0 7px" }}>/</span>{left ? pb : pa}
      </div>
    </>
  );
}

/** 人和素材分屏,金色中线把人推开;比例讲到一半可以再变 */
function FinSplitCam({ params, playToken }: EffectProps<FinSplitCamParams>) {
  const kit = useLinKit(params, playToken, finCamSpeed(0.5));
  const { t, D, W, H } = kit;
  const total = Number.isFinite(D) ? D : Infinity;
  const layout = pickLayout(params);
  const { g, k, f, line, left } = geom(params, layout, W, H, kit.rt, total);
  const ctx: Ctx = { kit, f, line, left, k, g, img: String(params.img ?? ""), start: Number(params.__start) || 0, title: String(params.title ?? ""), note: String(params.note ?? ""), show: finCamShow(t, D, 0.5, kit.rt) };
  return (
    <FinBackdrop t={t + 10} D={Infinity} glow={kit.a} material={kit.material} seed={kit.seed}>
      {layout === "push" && <Push {...ctx} />}
      {layout === "slant" && <Slant {...ctx} />}
      {layout === "gauge" && <Gauge {...ctx} />}
      <FinCamVideo g={g} src={params.camSrc} k={k} drag={false} pos={camPos(g, W, H)} />
    </FinBackdrop>
  );
}

export const finSplitCamDef: EffectDef<FinSplitCamParams> = {
  id: "fin-splitcam",
  hideControls: ["panelShape",  "colorB",  "colorHi"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinSplitCam",
  description: "运镜 · 人和素材分屏,比例可变:推线(金线把人推开)、斜切(分界线是斜的)、调比例(两块留缝的板,旋钮上有读数)三种版式",
  tags: ["推近定格"],
  fn: "camera",
  selfPosition: true,
  vTier: "still",

  pipAt: (params, ratio, el, total) => {
    const { W, H } = stageOf(ratio);
    const { g } = geom(params, pickLayout(params), W, H, el, total);
    return { x: g.x, y: g.y, w: g.w, h: g.h, r: g.r, mask: g.mask, pos: camPos(g, W, H) };
  },
  defaults: { camSrc: "", side: "left", note: "", title: "", img: "", split: 50, splitTo: 38, splitAt: 0, ...FIN_STYLE_DEFAULTS },
  demo: { note: "素材说明" },
  controls: [
    { key: "camSrc", label: "口播视频(留空导出用全局口播)", type: "text" },
    mediaControl("img", "素材(图或视频)"),
    { key: "title", label: "素材上的标题(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    { key: "side", label: "人放在哪一侧(只影响横版,竖版人在上)", type: "select", presetRole: "style", options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }] },
    { key: "split", label: "人占多少", type: "range", min: 25, max: 75, step: 1, unit: "%", presetRole: "style" },
    { key: "splitTo", label: "讲到后面改成多少(0 = 不变)", type: "range", min: 0, max: 75, step: 1, unit: "%", presetRole: "style" },
    { key: "splitAt", label: "第几秒改(0 = 卡的一半)", type: "range", min: 0, max: 60, step: 0.5, unit: "秒", presetRole: "timing" },
    ...finStyleControls([{ label: "推线", value: "push" }, { label: "斜切", value: "slant" }, { label: "调比例", value: "gauge" }]),
  ],
  Component: FinSplitCam,
};

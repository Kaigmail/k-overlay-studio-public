import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinMedia, FinOverlay, FinScrim, cl, eBack, eCam, eOut, f2, finDrag, finFit, finFitLines, finOverlayControls, mediaControl, mix, prog, useLinKit, type FinKit,
} from "./kit";

export interface FinExhibitParams {
  img: string;
  title: string;
  note: string;
  /** 要放大的地方,百分比 */
  zoomX: number;
  zoomY: number;
  zoomK: number;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; img: string; start: number; title: string; note: string; fx: number; fy: number; k: number; out: number }

/** 版式一 · 证物:照片斜放在人的一侧,金框先圈住局部,放大的那块从金框处飞到照片一角,两根细线还连着 */
function Pin({ kit, img, start, title, note, fx, fy, k, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const w = V ? 520 : z.w - 40;
  const h = Math.round(w * (V ? 0.62 : 0.66));
  const tile = V ? 300 : Math.round(w * 0.56);
  const tileH = Math.round(tile * 0.72);
  const titleH = title ? (V ? 0 : 66) : 0;
  const totalH = titleH + h + tileH * 0.42 + (note ? 50 : 0);
  const top = V ? z.y + (title ? 84 : 20) : z.y + Math.max(0, (z.h - totalH) / 2) + titleH;
  const left = V ? 0 : z.dir > 0 ? 0 : z.w - w;
  const inK = eBack(prog(t, 0.04, 0.85));
  const leave = eCam(cl(out * 1.3));
  // 金框大小:放大几倍,框就是块的几分之一
  const fw = tile / k, fh = tileH / k;
  const box = { x: Math.max(0, Math.min(w - fw, fx * w - fw / 2)), y: Math.max(0, Math.min(h - fh, fy * h - fh / 2)) };
  const ring = eCam(prog(t, 0.72, 0.45));
  const fly = eBack(prog(t, 1.05, 0.8));
  // 放大块落在照片靠人的一侧下角,不朝画面外长
  const tx = V ? w + 30 - 0 : z.dir > 0 ? w - tile + 26 : -26;
  const ty = V ? h - tileH + 8 : h - tileH * 0.58;
  const curX = mix(box.x, tx, fly), curY = mix(box.y, ty, fly);
  const curW = mix(fw, tile, cl(fly)), curH = mix(fh, tileH, cl(fly));
  const fade = 1 - leave;
  const ang = z.dir * (V ? 5 : 12);
  return (
    <>
      <FinScrim kit={kit} opacity={0.76 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag lin-3d" {...finDrag} style={{ left: z.x, top, width: z.w, height: h + tileH * 0.42, perspectiveOrigin: z.dir > 0 ? "20% 50%" : "80% 50%" }}>
        {title && <div style={{ position: "absolute", left: 0, right: 0, top: V ? -58 : -66, textAlign: z.align, whiteSpace: "nowrap", font: `${kit.zhWeight} ${finFit(title, kit.title(V ? 42 : 40), z.w, 0.1)}px ${kit.sans}`, letterSpacing: ".1em", color: kit.ink, textShadow: FIN_SHADOW, opacity: f2(cl((t - 0.3) / 0.4) * fade) }}>{title}</div>}
        <div style={{ position: "absolute", left, top: 0, width: w, height: h, transformStyle: "preserve-3d", opacity: f2(cl(inK * 3) * fade), transform: `translate3d(${f2(-z.dir * leave * 120)}px,${f2((1 - inK) * 90)}px,${f2((1 - inK) * -260)}px) rotateY(${f2(ang + kit.sway("ex", 1))}deg) rotateZ(${f2(kit.r("ex-z", -2.2, -0.8) * z.dir)}deg)` }}>
          <div style={{ position: "absolute", inset: 0, overflow: "hidden", boxSizing: "border-box", outline: "2px solid rgba(245,240,228,.86)", boxShadow: "0 34px 74px rgba(0,0,0,.65)" }}>
            <FinMedia kit={kit} src={img} start={start} w={w} h={h} />
            <div style={{ position: "absolute", inset: 0, background: `rgba(5,6,9,${f2(0.34 * eCam(prog(t, 0.75, 0.5)))})` }} />
          </div>
          <div style={{ position: "absolute", left: box.x, top: box.y, width: fw, height: fh, boxSizing: "border-box", border: `2px solid ${kit.line}`, opacity: f2(ring), boxShadow: `0 0 14px ${kit.line}88`, transform: `scale(${f2(mix(1.8, 1, ring))})` }} />
          {fly > 0 && (
            <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
              <line x1={box.x} y1={box.y + fh} x2={curX} y2={curY + curH} style={{ stroke: kit.line, strokeWidth: 1, opacity: 0.8 }} />
              <line x1={box.x + fw} y1={box.y} x2={curX + curW} y2={curY} style={{ stroke: kit.line, strokeWidth: 1, opacity: 0.8 }} />
            </svg>
          )}
          {fly > 0 && (
            <div data-fx-role="label" style={{ position: "absolute", left: curX, top: curY, width: curW, height: curH, overflow: "hidden", outline: `3px solid ${kit.line}`, boxShadow: `0 26px 54px rgba(0,0,0,.72),0 0 22px ${kit.line}44`, transform: "translateZ(50px)" }}>
              <div style={{ position: "absolute", left: 0, top: 0, width: tile, height: tileH, transformOrigin: "0 0", transform: `scale(${f2(curW / tile)})` }}>
                <div style={{ position: "absolute", left: -box.x * k, top: -box.y * k, width: w * k, height: h * k }}><FinMedia kit={kit} src={img} start={start} w={w * k} h={h * k} /></div>
              </div>
            </div>
          )}
        </div>
        {note && <div style={{ position: "absolute", left: 0, right: V ? "auto" : 0, width: V ? 860 : "auto", top: h + (V ? 16 : tileH * 0.42 + 22), textAlign: V ? "left" : z.align, whiteSpace: "nowrap", font: `400 ${finFit(note, kit.item(30), z.w, 0)}px ${kit.sans}`, color: "rgba(245,240,228,.86)", textShadow: FIN_SHADOW, opacity: f2(cl((t - 1.7) / 0.4) * fade) }}>{note}</div>}
      </div>
    </>
  );
}

/** 版式二 · 贴近:窗口不动,里面的照片被推近,金框撑满窗口;角上留一张小图告诉你现在看的是哪块 */
function Push({ kit, img, start, title, note, fx, fy, k, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const w = V ? 800 : z.w;
  const h = V ? 290 : Math.round(w * 0.74);
  const blockH = h + (title || note ? 96 : 0);
  const top = V ? z.y + 36 : z.y + (z.h - blockH) / 2;
  const open = eCam(prog(t, 0.04, 0.7)) * (1 - eCam(cl(out * 1.5)));
  const ring = eCam(prog(t, 0.75, 0.4));
  const push = eCam(prog(t, 1.15, 1.1));
  const cur = mix(1, k, push);
  // 让放大中心慢慢走到窗口中间
  const px = fx * w * cur, py = fy * h * cur;
  const lx = Math.min(0, Math.max(w - w * cur, w / 2 - px));
  const ly = Math.min(0, Math.max(h - h * cur, h / 2 - py));
  const fw = w / k, fh = h / k;
  const bx = Math.max(0, Math.min(w - fw, fx * w - fw / 2)), by = Math.max(0, Math.min(h - fh, fy * h - fh / 2));
  const mini = V ? 170 : 130;
  const fade = 1 - eCam(cl(out * 1.4));
  return (
    <>
      <FinScrim kit={kit} opacity={0.74 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.dir > 0 ? z.x : z.x + z.w - w, top, width: w, height: blockH }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, overflow: "hidden", clipPath: `inset(${f2((1 - open) * 50)}% 0)`, outline: "1px solid rgba(245,240,228,.3)", boxShadow: "0 30px 70px rgba(0,0,0,.6)", transformOrigin: z.dir > 0 ? "0 50%" : "100% 50%", transform: `perspective(1500px) rotateY(${f2(z.dir * ((V ? 3 : 7) + kit.sway("push", 0.8)))}deg)` }}>
          <div style={{ position: "absolute", left: lx, top: ly, width: w * cur, height: h * cur }}>
            <FinMedia kit={kit} src={img} start={start} w={w * cur} h={h * cur} />
            <div style={{ position: "absolute", left: bx * cur, top: by * cur, width: fw * cur, height: fh * cur, boxSizing: "border-box", border: `${f2(mix(2.5, 4, push))}px solid ${kit.line}`, opacity: f2(ring), boxShadow: `inset 0 0 0 1px rgba(0,0,0,.3),0 0 16px ${kit.line}77` }} />
          </div>
          <div style={{ position: "absolute", [z.dir > 0 ? "right" : "left"]: 14, bottom: 14, width: mini, height: mini * h / w, overflow: "hidden", outline: "1px solid rgba(245,240,228,.7)", opacity: f2(eOut(prog(t, 1.5, 0.5))), boxShadow: "0 8px 22px rgba(0,0,0,.6)" }}>
            <FinMedia kit={kit} src={img} start={start} w={mini} h={mini * h / w} />
            <div style={{ position: "absolute", left: bx / w * mini, top: by / h * (mini * h / w), width: fw / w * mini, height: fh / h * (mini * h / w), boxSizing: "border-box", border: `1.5px solid ${kit.line}` }} />
          </div>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: h + 18, textAlign: z.align, whiteSpace: "nowrap", textShadow: FIN_SHADOW, opacity: f2(cl((t - 0.7) / 0.4) * fade) }}>
          {title && <div style={{ font: `${kit.zhWeight} ${finFit(title, kit.title(V ? 38 : 40), w, 0.06)}px/1.3 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink }}>{title}</div>}
          {note && <div style={{ font: `400 ${finFit(note, kit.item(V ? 28 : 30), w, 0)}px/1.5 ${kit.sans}`, color: "rgba(245,240,228,.8)" }}>{note}</div>}
        </div>
      </div>
    </>
  );
}

/** 版式三 · 档案夹:一只带页签的夹子站着,照片从夹子里往上抽出来,一半还露在夹子里;夹子正面写标题,局部放大贴在正面 */
function Folder({ kit, img, start, title, note, fx, fy, k, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const w = V ? 860 : z.w;
  const photoW = V ? 520 : w - 66;
  const photoH = Math.round(photoW * (V ? 0.58 : 0.62));
  const frontH = V ? 190 : 170;
  const stick = V ? 230 : photoH * 0.72; // 抽出来多高
  const totalH = stick + frontH + 40;
  const top = V ? z.y - 14 : z.y + (z.h - totalH) / 2;
  const pull = eBack(prog(t, 0.55, 0.9)) * (1 - eCam(cl(out * 1.8)));
  const inK = eOut(prog(t, 0.05, 0.6));
  const leave = eCam(cl(out * 2 - 1));
  const y0 = stick + 40;
  const tileW = V ? 260 : 170, tileH = V ? 150 : 110;
  const tileIn = eBack(prog(t, 1.25, 0.6));
  const tileK = k * 1.4;
  const tp = title ? finFitLines(title, kit.title(V ? 44 : 36), V ? w - tileW - 110 : w - tileW - 90, 0.04, 2) : null;
  return (
    <>
      <FinScrim kit={kit} opacity={0.76 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.dir > 0 ? z.x : z.x + z.w - w, top, width: w, height: totalH, opacity: f2(cl(inK * 2) * (1 - leave)), transform: `translateY(${f2((1 - inK) * 70 + leave * 90)}px) rotate(${f2(z.dir * (V ? 0 : -1.2))}deg)` }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: y0 - 22, height: frontH + 22, background: "linear-gradient(180deg,#191b21,#0e0f13)", borderRadius: 4 }} />
        <div style={{ position: "absolute", left: z.dir > 0 ? 18 : w - 162, top: y0 - 58, width: 144, height: 38, background: "linear-gradient(180deg,#22242c,#191b21)", clipPath: "polygon(10% 0,90% 0,100% 100%,0 100%)", textAlign: "center", font: `500 ${kit.item(15)}px/38px ${kit.num}`, letterSpacing: ".24em", color: kit.line }}></div>
        <div style={{ position: "absolute", left: (w - photoW) / 2, top: y0 - stick * pull, width: photoW, height: photoH, overflow: "hidden", outline: "2px solid rgba(245,240,228,.88)", boxShadow: "0 -8px 34px rgba(0,0,0,.5)", clipPath: `inset(-4px -4px ${f2(Math.max(0, photoH - stick * pull))}px -4px)` }}>
          <FinMedia kit={kit} src={img} start={start} w={photoW} h={photoH} />
        </div>
        <div data-fx-role="label" style={{ ...kit.sheet(1), position: "absolute", left: 0, right: 0, top: y0, height: frontH, borderRadius: 4, boxSizing: "border-box", padding: V ? "26px 32px" : "22px 26px", whiteSpace: "nowrap", textAlign: "left" }}>
          {tp && tp.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${tp.px}px/1.28 ${kit.sans}`, letterSpacing: ".04em", color: kit.ink }}>{l}</div>)}
          {note && <div style={{ marginTop: 10, font: `400 ${finFit(note, kit.item(V ? 26 : 22), V ? w - tileW - 110 : w - tileW - 90, 0)}px ${kit.sans}`, color: "rgba(245,240,228,.76)" }}>{note}</div>}
        </div>
        <div style={{ position: "absolute", right: V ? 28 : 18, top: y0 + (frontH - tileH) / 2 - 16, width: tileW, height: tileH, overflow: "hidden", outline: `2.5px solid ${kit.line}`, boxShadow: `0 16px 34px rgba(0,0,0,.6),0 0 16px ${kit.line}33`, opacity: f2(cl(tileIn * 3)), transform: `scale(${f2(Math.max(0, tileIn))}) rotate(${f2(kit.r("tile-z", 1.5, 3.5))}deg)` }}>
          <FinMedia kit={kit} src={img} start={start} w={tileW} h={tileH} k={tileK} fx={fx} fy={fy} />
        </div>
      </div>
    </>
  );
}

const LAYOUTS = ["pin", "push", "folder"] as const;

/** 放一张截图:人留在画面里,证据站在人的一侧,局部放大讲重点 */
function FinExhibit({ params, playToken }: EffectProps<FinExhibitParams>) {
  const kit = useLinKit(params, playToken);
  const pct = (v: unknown, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) / 100 : d; };
  const ctx: Ctx = { kit, img: String(params.img ?? ""), start: Number(params.__start) || 0, title: String(params.title ?? ""), note: String(params.note ?? ""), fx: pct(params.zoomX, 0.6), fy: pct(params.zoomY, 0.4), k: Math.max(1.3, Number(params.zoomK) || 2.4), out: kit.out(0.65) };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "pin" && <Pin {...ctx} />}
      {layout === "push" && <Push {...ctx} />}
      {layout === "folder" && <Folder {...ctx} />}
    </FinOverlay>
  );
}

export const finExhibitDef: EffectDef<FinExhibitParams> = {
  id: "fin-exhibit",
  hideControls: ["panelShape",  "colorB",  "colorHi"],
  addedAt: "2026-11-01",
  name: "FinExhibit",
  description: "放一张截图 · 叠在人一侧不压脸:证物(斜放的照片,局部从金框飞到一角)、贴近(窗口不动,照片推近,角上留小图)、档案夹(照片从夹子里抽出)三种版式",
  tags: ["3D 浮屏", "推近定格"],
  fn: "shot",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { img: "", title: "", note: "", zoomX: 60, zoomY: 40, zoomK: 2.4, ...FIN_OVERLAY_DEFAULTS },
  demo: { title: "财报第 12 页" },
  controls: [
    mediaControl("img", "截图或视频"),
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    { key: "zoomX", label: "放大位置 · 左右", type: "range", min: 0, max: 100, step: 1, unit: "%", presetRole: "style" },
    { key: "zoomY", label: "放大位置 · 上下", type: "range", min: 0, max: 100, step: 1, unit: "%", presetRole: "style" },
    { key: "zoomK", label: "放大倍数", type: "range", min: 1.3, max: 5, step: 0.1, presetRole: "style" },
    ...finOverlayControls([{ label: "证物", value: "pin" }, { label: "贴近", value: "push" }, { label: "档案夹", value: "folder" }]),
  ],
  Component: FinExhibit,
};

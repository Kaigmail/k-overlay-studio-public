import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, cl, clampCx, eBack, eIn, eOut, Eyes, f2, layoutIn, layoutText, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls,
  moveDefaults, prog, ring, textUnits, tokens, unitsOf, useLook, useZyClock, type ZyLookParams, ZyStage,
  sizeOf,
} from "./kit";

export interface ZyChapterTagParams extends ZyLookParams {
  title: string;
  /** 牌子下面再吊一个小牌 */
  label: string;
  /** 两根绳吊横牌 / 一根绳吊异形徽章 / 横杆挂竖幅 */
  layout: "board" | "badge" | "banner";
  side: "left" | "right";
  titleSize: number;
  /** 绳长 */
  ropeLen: number;
  /** 荡多大(度) */
  swing: number;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

/** 看不见的吊点在画面上方多远:越远荡得越慢越沉 */
const PIVOT_UP = 300;
const LAND = 0.42;

/** 节目牌摆荡:牌子挂在面条上从顶上荡下来,人不动,荡几下停在一角,换段时先往下一沉、再被猛地拽走 */
function ZyChapterTag({ params, playToken }: EffectProps<ZyChapterTagParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const title = (params.title ?? "").trim();
  if (!title) return null;
  const label = (params.label ?? "").trim();
  const leave = leaveOf(0.5);

  const vertical = stage.h > stage.w;
  const layout = params.layout ?? "board";
  const dirOut = params.side === "right" ? 1 : -1;
  const mx = (x: number) => (dirOut > 0 ? stage.w - x : x);
  const base = sizeOf(96, params.titleSize);

  // 三种牌子的尺寸:都按字算,字长先缩字再换行
  let bw: number, bh: number, fs: number, lines: string[];
  if (layout === "banner") {
    const chars = title.replace(/\|/g, "");
    const n = tokens(chars).filter((w) => w.trim()).reduce((m, w) => m + Math.max(1, unitsOf(w)), 0);
    const maxH = vertical ? 860 : 700;
    fs = Math.max(40, Math.min(base, (maxH - 120) / (n * 1.06)));
    lines = [chars];
    bw = fs * 1.7;
    bh = n * fs * 1.06 + fs * 1.5;
  } else {
    const maxW = layout === "badge" ? (vertical ? 380 : 380) : vertical ? 560 : 500;
    // 竖版牌子挂在头顶那条带里,不进脸:按带子高度压字
    const l = vertical ? layoutIn(title, base, maxW * 1.19, layout === "badge" ? 108 : 132, 1.16) : layoutText(title, base, maxW * 1.19);
    fs = l.fs;
    lines = l.lines.map((ws) => ws.join(""));
    const widest = Math.max(...l.lines.map((ws) => textUnits(ws)));
    const textH = lines.length * fs * 1.16;
    if (layout === "badge") {
      bw = bh = Math.max(widest * fs * 1.5, textH * 1.75, fs * 3);
    } else {
      bw = widest * fs + fs * 1.2;
      bh = textH + fs * 0.76;
    }
  }

  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const margin = (layout === "banner" ? (vertical ? 60 : 110) : vertical ? 60 : 80) + look.jit(0) * 16;
  const px = mx(margin + bw / 2) + dx;
  const ropeL = (Number(params.ropeLen) || 110) + look.jit(1) * 14;
  const R = PIVOT_UP + ropeL;

  // 摆:第一下从外侧荡进来,越荡越小,最后留一点点喘气,长卡也不死
  const A = (Number(params.swing) || 15) * (1 + look.jit(2) * 0.2);
  const om = 4.3 + look.jit(3) * 0.5;
  const dec = 1.15;
  const swingAt = (s: number) => dirOut * A * Math.exp(-s * dec) * Math.cos(om * s) + Math.sin(s * 1.25) * 0.5;
  const leaveKick = eIn(prog(leave, 0.3, 1)) * 16 * -dirOut;
  const th = swingAt(t) + leaveKick;
  const vel = (swingAt(t) - swingAt(t - 1 / 30)) * 30;
  const rad = (th * Math.PI) / 180;

  // 竖直方向:落下来拉紧绳子、弹一下;退场先沉一下,再被拽走
  const fall = 1 - eBack(prog(t, 0, LAND));
  const dip = Math.sin(prog(leave, 0, 0.3) * Math.PI) * 30;
  const yank = eIn(prog(leave, 0.24, 1));
  const away = ropeL + bh + 340;
  const bob = ring(t - LAND, 9, 4.5) * 12;
  const lift = fall * away + yank * away - dip - bob;
  const ax = px + Math.sin(rad) * R;
  const ay = -PIVOT_UP + Math.cos(rad) * R + dy - lift;

  const rot = layout === "board" ? th * 0.42 : layout === "banner" ? th * 0.72 : th * 1.15;
  const rotR = (rot * Math.PI) / 180;
  const skew = layout === "banner" ? cl(vel / 70) * 7 : 0;
  const onBoard = (x: number, y: number) => ({ x: ax + x * Math.cos(rotR) - y * Math.sin(rotR), y: ay + x * Math.sin(rotR) + y * Math.cos(rotR) });
  const bendX = -vel * 0.5;

  // 绳子:吊点在画面外不动,牌子荡时绳子跟着歪,还会甩出一点弯
  const rope = (topX: number, end: { x: number; y: number }) =>
    `M${f2(topX)} -50C${f2(topX + bendX)} ${f2(end.y * 0.35)} ${f2(end.x + bendX * 0.6)} ${f2(end.y * 0.65)} ${f2(end.x)} ${f2(end.y)}`;
  const hx = layout === "board" ? bw * 0.31 : layout === "banner" ? bw * 0.72 : 0;
  const hookL = onBoard(-hx, layout === "badge" ? 6 : 8);
  const hookR = onBoard(hx, layout === "badge" ? 6 : 8);

  // 小牌比大牌慢半拍,荡得更大
  const labelTh = dirOut * A * 1.7 * Math.exp(-t * dec) * Math.cos(om * t - 0.95) + rot * 0.3;
  const labelR = (labelTh * Math.PI) / 180;
  const labelFs = Math.max(34, fs * 0.5);
  // 竖版小牌不吊在大牌底下(那样正好进脸),自己一根绳吊在大牌旁边
  const labelW = (textUnits(label) + 1.4) * labelFs;
  const besideSign = px < stage.w / 2 ? 1 : -1;
  const labelBesideX = clampCx(ax + besideSign * (bw / 2 + 26 + labelW / 2), labelW, stage.w);
  const labelHung = vertical || layout === "banner";
  const labelAnchor = labelHung ? { x: labelBesideX, y: -20 } : onBoard(layout === "badge" ? 0 : (dirOut > 0 ? 1 : -1) * bw * 0.22, bh - 4);
  const labelLen = labelHung ? ay + 60 : 44;
  const labelEnd = { x: labelAnchor.x + Math.sin(labelR) * (labelHung ? 40 : labelLen), y: labelAnchor.y + Math.cos(labelR) * labelLen };

  // 眼睛跟着荡的方向滚,停下来看人,要被拽走时往上看
  const toPerson = -dirOut;
  const still = eOut(prog(t, 1.7, 2.3));
  const gx = cl(Math.abs(vel) / 60) * Math.sign(vel) * 0.17 * (1 - still) + toPerson * 0.16 * still;
  const gy = leave > 0.02 ? -0.17 : 0.06;
  const lid = Math.max(blinkAt(t, 2.2, 2.4), leave > 0.02 ? 0 : 0.24);
  const eyeFs = Math.max(26, fs * 0.46);

  const [bg, ink] = layout === "board" ? [look.panel, look.panelInk] : look.tile(layout === "badge" ? 0 : 1);
  const swallow = fs * 0.42;

  return (
    <ZyStage look={look} lands={f2(LAND)}>
      <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
        {layout === "badge" ? (
          <path className="zy-noodle" d={rope(px, hookL)} />
        ) : (
          <>
            <path className="zy-noodle" d={rope(px - hx, hookL)} />
            <path className="zy-noodle" d={rope(px + hx, hookR)} />
          </>
        )}
        {label && <path className="zy-noodle" style={{ strokeWidth: 8 }} d={`M${f2(labelAnchor.x)} ${f2(labelAnchor.y)}L${f2(labelEnd.x)} ${f2(labelEnd.y)}`} />}
      </svg>

      {layout === "board" && (
        <>
        <div
          className="zy-ct-under"
          style={{ left: ax, top: ay + fs * 0.2, width: bw, height: bh, background: look.tile(2)[0], borderRadius: fs * 0.3, transformOrigin: "50% 0", transform: `translateX(-50%) rotate(${f2(rot - 2.4 * look.tilt + look.jit(5) * 1.5)}deg)` }}
        />
        <div
          className="zy-panel zy-big"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{
            left: ax, top: ay, width: bw, height: bh, fontSize: fs, background: bg, color: ink, borderRadius: fs * 0.3, boxSizing: "border-box",
            transformOrigin: "50% 0", transform: `translateX(-50%) rotate(${f2(rot)}deg)`,
          }}
        >
          {lines.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
          <span className="zy-ct-nail" style={{ left: `calc(50% - ${f2(hx)}px)`, background: look.line }} />
          <span className="zy-ct-nail" style={{ left: `calc(50% + ${f2(hx)}px)`, background: look.line }} />
          {params.showEyes && (
            <span className="zy-ct-eyes" style={{ fontSize: eyeFs, left: "50%", translate: "-50% 0", top: -eyeFs * 1.02 }}>
              <Eyes lid={lid} gx={gx} gy={gy} />
            </span>
          )}
        </div>
        </>
      )}

      {layout === "badge" && (
        <div
          className="zy-text"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{ left: ax, top: ay, width: bw, height: bh, fontSize: fs, alignItems: "center", justifyContent: "center", transformOrigin: "50% 0", transform: `translateX(-50%) rotate(${f2(rot)}deg)` }}
        >
          <svg className="zy-arrow zy-mat" viewBox="0 0 100 100" aria-hidden><MatShape d={look.shape(1)} fill={bg} look={look} viewScale={bw / 100} glossK={0.45} /></svg>
          <span className="zy-ct-ring" style={{ background: look.line }} />
          {lines.map((l, i) => <div key={i} className="zy-big" style={{ position: "relative", color: ink, whiteSpace: "nowrap", lineHeight: 1.16 }}>{l}</div>)}
          {params.showEyes && (
            <span className="zy-ct-eyes" style={{ fontSize: eyeFs * 0.9, left: "50%", translate: "-50% 0", top: bh * 0.12 }}>
              <Eyes lid={lid} gx={gx} gy={gy} />
            </span>
          )}
        </div>
      )}

      {layout === "banner" && (
        <div
          className="zy-text"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{ left: ax, top: ay, width: bw, height: bh, fontSize: fs, alignItems: "center", transformOrigin: "50% 0", transform: `translateX(-50%) rotate(${f2(rot)}deg) skewX(${f2(skew)}deg)` }}
        >
          <svg className="zy-arrow zy-mat" viewBox={`0 0 ${f2(bw)} ${f2(bh)}`} aria-hidden>
            <MatShape d={`M0 0H${f2(bw)}V${f2(bh)}L${f2(bw / 2)} ${f2(bh - swallow)}L0 ${f2(bh)}Z`} fill={bg} look={look} />
          </svg>
          <span className="zy-ct-rod" style={{ width: bw * 1.7, height: fs * 0.3, left: bw * -0.35, top: fs * -0.12, background: look.line }} />
          <div className="zy-big" style={{ position: "relative", color: ink, writingMode: "vertical-rl", paddingTop: fs * 0.42, lineHeight: 1, letterSpacing: "0.06em", whiteSpace: "nowrap" }}>{lines[0]}</div>
          {params.showEyes && (
            <span className="zy-ct-eyes" style={{ fontSize: Math.min(eyeFs, bw * 0.3), left: "50%", translate: "-50% 0", bottom: swallow + fs * 0.1 }}>
              <Eyes lid={lid} gx={gx} gy={gy} />
            </span>
          )}
        </div>
      )}

      {label && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", left: labelEnd.x, top: labelEnd.y, fontSize: labelFs, margin: 0, padding: "0.26em 0.66em",
            transformOrigin: "50% 0", transform: `translateX(-50%) rotate(${f2(labelTh)}deg)`,
          }}
        >
          {label}
        </div>
      )}
    </ZyStage>
  );
}

export const zyChapterTagDef: EffectDef<ZyChapterTagParams> = {
  id: "zy-chapter-tag",
  addedAt: "2026-11-01",
  name: "ZyChapterTag",
  description: "节目牌摆荡 · 章节牌挂在面条上从顶上荡下来,人不动,荡几下停在一角,换段时被猛地拽走",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "chapter",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    title: "下一段",
    label: "",
    layout: "board",
    side: "left",
    titleSize: 100,
    ropeLen: 110,
    swing: 15,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyChapterTagParams,
  controls: [
    { key: "title", label: "章节名(| 换行)", type: "text" },
    { key: "label", label: "下面吊的小牌(第几段,空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "挂什么", type: "select",
      options: [{ label: "两根绳吊横牌", value: "board" }, { label: "一根绳吊异形徽章", value: "badge" }, { label: "横杆挂竖幅", value: "banner" }],
    },
    {
      key: "side", label: "停在哪个角", type: "select",
      options: [{ label: "左上", value: "left" }, { label: "右上", value: "right" }],
    },
    { key: "titleSize", label: "字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "ropeLen", label: "绳长", type: "range", min: 30, max: 400, step: 5, unit: "px" },
    { key: "swing", label: "荡多大", type: "range", min: 4, max: 30, step: 1, unit: "°" },
    { key: "showEyes", label: "眼睛", type: "toggle" },
    ...moveControls("text", "牌子"),
  ],
  Component: ZyChapterTag,
};

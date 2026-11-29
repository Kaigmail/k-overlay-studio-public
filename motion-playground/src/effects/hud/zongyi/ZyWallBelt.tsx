import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eInOut, eOut, Eyes, f2, fitTag, frameControls, frameDefaults, frameGeom, Grip, INK, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MediaEmpty, mediaControl, moveControls, moveDefaults, prog, ring, safeZone,
  sizeControl, sizeOf, useLook, useZyClock, ZyClip, type ZyLookParams, ZyStage, ZyWindow,
} from "./kit";
import { FIT_OPTIONS } from "./kit";

export interface ZyWallBeltParams extends ZyLookParams {
  img1: string; img2: string; img3: string; img4: string; img5: string; img6: string;
  title: string;
  note: string;
  /** 一共几件,0 = 素材有几张就几件 */
  count: number;
  titleSize: number;
  /** 贴底直带 / 人一侧竖着走(竖版是下巴下一条斜带) / 回转寿司环 */
  layout: "floor" | "side" | "loop";
  side: "left" | "right";
  /** 每件停多久(秒)。卡太短放不下时自动变快,保证每件都走到中间 */
  dwell: number;
  /** 停下时放大多少(%) */
  zoom: number;
  fit: "auto" | "cover" | "contain";
  eyes: boolean;
  textDX: number; textDY: number;
  beltDX: number; beltDY: number; beltDW: number;
  __start?: number;
  __end?: number;
}

type Pos = { x: number; y: number; a: number };

/** 传送带:贴底一条带子,作品站在上面走,走到中间整条带子刹车,这一件放大亮相,再接着走。滚轮和带面的标记都跟着带子的位移动 */
function ZyWallBelt({ params, playToken }: EffectProps<ZyWallBeltParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const leave = leaveOf(0.5);
  const sz = safeZone(stage);
  const vertical = sz.vertical;
  const layout = params.layout ?? "floor";
  const right = params.side !== "left";
  const media = [params.img1, params.img2, params.img3, params.img4, params.img5, params.img6].map((s) => (s ?? "").trim()).filter(Boolean);
  const wanted = Math.round(Number(params.count) || 0);
  const n = Math.max(1, Math.min(12, wanted > 0 ? wanted : media.length || 6));
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();
  const zoomK = (Number(params.zoom) || 100) / 100;

  // ── 带子的路径:s 从入口走到出口。stop 是刹车点。P(s) 给位置和朝向,N 是作品站的那一侧(朝外的法线)
  const bandH = vertical ? 42 : 36;
  let L: number, stopS: number, closed = false;
  let P: (s: number) => Pos;
  let itemW: number, itemH: number, bigH: number, spacing: number;
  let bigPos: { x: number; y: number } = { x: 0, y: 0 };
  let onBelt = true; // 站在带子上(否则是压在带子中线上,寿司环)
  let d = "";
  if (layout === "loop") {
    closed = true; onBelt = false;
    const y0 = vertical ? sz.band.bottom.y0 + 32 : 742;
    const y1 = vertical ? sz.band.bottom.y1 - 22 : stage.h - 72;
    const x0 = vertical ? 84 : 300, x1 = stage.w - x0;
    const r = (y1 - y0) / 2;
    const straight = x1 - x0 - 2 * r;
    const arc = Math.PI * r;
    L = 2 * straight + 2 * arc;
    const cyTop = y0, cyBot = y1;
    P = (sv) => {
      const s = ((sv % L) + L) % L;
      if (s < straight) return { x: x1 - r - s, y: cyTop, a: 0 };
      if (s < straight + arc) { const th = (s - straight) / r; return { x: x0 + r - Math.sin(th) * r, y: y0 + r - Math.cos(th) * r, a: (-th * 180) / Math.PI }; }
      if (s < 2 * straight + arc) return { x: x0 + r + (s - straight - arc), y: cyBot, a: 0 };
      const th = (s - 2 * straight - arc) / r;
      return { x: x1 - r + Math.sin(th) * r, y: y1 - r + Math.cos(th) * r, a: (-th * 180) / Math.PI + 180 };
    };
    stopS = straight / 2;
    d = `M${x0 + r} ${y0}H${x1 - r}A${r} ${r} 0 0 1 ${x1 - r} ${y1}H${x0 + r}A${r} ${r} 0 0 1 ${x0 + r} ${y0}Z`;
    itemH = Math.min(r * 0.95, vertical ? 160 : 118);
    itemW = itemH * 1.12;
    bigH = (y1 - y0) * (vertical ? 0.92 : 1.02);
    bigPos = { x: stage.w / 2, y: (y0 + y1) / 2 };
    const fitCount = Math.max(n, Math.floor(L / (itemW * 1.5)));
    const slots = Math.max(n, Math.min(12, Math.floor(fitCount / n) * n));
    spacing = L / slots;
    if (spacing < itemW * 1.12) { itemW = spacing * 0.88; itemH = itemW / 1.12; }
  } else if (layout === "side") {
    if (vertical) {
      // 竖版:下巴下面一条斜带
      const dir = right ? 1 : -1;
      const ax = stage.w / 2 + dir * 660, ay = 1330, bx = stage.w / 2 - dir * 660, by = 1730;
      L = Math.hypot(bx - ax, by - ay);
      const ang = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
      const a = dir > 0 ? ang + 180 : ang;
      P = (s) => ({ x: lerp(ax, bx, s / L), y: lerp(ay, by, s / L), a });
      stopS = L / 2;
      d = `M${ax} ${ay}L${bx} ${by}`;
      itemH = 210; itemW = 240; bigH = 400;
      const mid = P(stopS);
      bigPos = { x: mid.x, y: mid.y - bigH / 2 - bandH / 2 };
      spacing = 330;
    } else {
      // 横版:贴人一侧竖着从上往下走
      const X = right ? stage.w - 42 : 42;
      L = stage.h + 240;
      P = (s) => ({ x: X, y: s - 120, a: 0 });
      stopS = L / 2;
      d = `M${X} -120V${stage.h + 120}`;
      itemH = 160; itemW = 190; bigH = 400;
      bigPos = { x: X + (right ? -1 : 1) * (bigH * 0.6 + 34), y: stage.h / 2 };
      spacing = 270;
    }
  } else {
    const y = vertical ? 1606 : 1012;
    const dir = right ? -1 : 1;
    const a = dir > 0 ? -120 : stage.w + 120;
    L = stage.w + 240;
    P = (s) => ({ x: a + dir * s, y, a: 0 });
    stopS = L / 2;
    d = `M-120 ${y}H${stage.w + 120}`;
    itemH = vertical ? 230 : 170; itemW = itemH * 1.14;
    const faceBottom = sz.face.y1 + 14;
    bigH = y - bandH / 2 - faceBottom;
    bigPos = { x: stage.w / 2, y: y - bandH / 2 - bigH / 2 };
    spacing = vertical ? 340 : 280;
  }
  bigH *= Math.min(1.15, zoomK);
  if (layout === "floor" || (layout === "side" && vertical)) bigPos = { x: bigPos.x, y: bigPos.y + (1 - Math.min(1.15, zoomK)) * bigH * 0.5 };
  const bigW = bigH * 1.14;
  const isSideH = layout === "side" && !vertical;

  // ── 带子的位移:一格走一个间距,刹车时带回弹。卡太短时压缩节拍,保证每件都走到过刹车点
  const intro = 0.3;
  const moveWant = 0.46;
  const cycleWant = moveWant + Math.max(0.1, Number(params.dwell) || 0.7);
  const avail = Number.isFinite(D) ? Math.max(0.5, D - intro - 0.5) : Infinity;
  const cycle = Math.max(0.3, Math.min(cycleWant, avail / n));
  const move = Math.min(moveWant, cycle * 0.46);
  const tt = Math.max(0, t - intro);
  const c = Math.floor(tt / cycle);
  const phase = tt - c * cycle;
  const eased = phase < move ? eInOut(phase / move) : 1;
  const stopTau = phase - move;
  const rock = stopTau > 0 ? ring(stopTau, 20, 7) : 0;
  const rush = eIn(prog(leave, 0, 0.8));
  const S = (c - 1 + eased + rock * 0.018) * spacing + rush * spacing * 3.6;
  const entryP = eOut(prog(t, 0, 0.34));
  const outP = eIn(prog(leave, 0.3, 0.96));
  const hideV = isSideH ? { x: (right ? 1 : -1) * 640, y: 0 } : { x: 0, y: stage.h - (vertical ? 1050 : 690) + 60 };
  const groupX = hideV.x * (1 - entryP + outP);
  const groupY = hideV.y * (1 - entryP + outP);

  // ── 拖动和缩放
  const ig = frameGeom(params, "belt", 1000);
  const eyeLid = Math.max(0.1, blinkAt(t, 1, 2.5));

  // ── 哪几件在场
  type Row = { key: number; item: number; s: number; d: number };
  const rows: Row[] = [];
  if (closed) {
    const slots = Math.round(L / spacing);
    for (let j = 0; j < slots; j++) {
      const dSteps = (((S / spacing - j) % slots) + slots + slots / 2) % slots - slots / 2;
      rows.push({ key: j, item: j % n, s: stopS + dSteps * spacing, d: dSteps });
    }
  } else {
    const k0 = Math.floor((S + stopS - L) / spacing) - 1;
    const k1 = Math.ceil((S + stopS) / spacing) + 1;
    for (let k = k0; k <= k1; k++) {
      const s = stopS + S - k * spacing;
      rows.push({ key: k, item: ((k % n) + n) % n, s, d: (S - k * spacing) / spacing });
    }
  }

  // ── 滚轮:沿带子每隔一段一个,位移带动转
  const rollR = bandH * 0.3;
  const rollGap = closed ? L / Math.round(L / 150) : 150;
  const rollCount = Math.round(L / rollGap);
  const rollAng = (S / rollR) * (180 / Math.PI);
  const dash = `${bandH * 0.5} ${rollGap * 0.5 - bandH * 0.5}`;

  // ── 字
  const want = sizeOf(58, params.titleSize) * (vertical ? 1.12 : 1);
  const textRoom = vertical ? stage.w - 120 : isSideH ? sz.side.right.x1 - sz.side.right.x0 - 90 : 560;
  const tagT = fitTag(title, textRoom, want, 26);
  const tagN = fitTag(note, textRoom, want * 0.56, 20);
  const wideW = Math.max(tagT.w, tagN.w);
  let labelX: number, labelY: number;
  if (vertical) { labelX = (stage.w - wideW) / 2; labelY = sz.band.top.y0 + 10; }
  else if (isSideH) { labelX = right ? sz.side.right.x1 - 90 - wideW : sz.side.left.x0 + 90; labelY = 40; }
  else if (layout === "loop") { labelX = 56; labelY = 716 - tagT.h - tagN.h; }
  else { labelX = right ? 60 : stage.w - 60 - wideW; labelY = 800 - tagT.h - tagN.h; }
  const textIn = eBack(prog(t, 0.18, 0.42)) * (1 - eIn(prog(leave, 0, 0.34)));
  const [tBg, tFg] = look.tile(1);
  const [nBg, nFg] = look.tileNot(tBg, 3);
  const tx = Number(params.textDX) || 0, ty = Number(params.textDY) || 0;
  const showAll = leave < 1;

  return (
    <ZyStage look={look} lands={f2(intro + move)}>
      <ZyClip look={look}>
        {showAll && (
          <div style={{ position: "absolute", inset: 0, transformOrigin: "50% 100%", transform: `translate(${ig.dx}px,${ig.dy}px) scale(${f2(ig.k)})` }}>
            <div style={{ position: "absolute", inset: 0, transform: `translate(${f2(groupX)}px,${f2(groupY)}px)` }}>
              <svg className="zy-arrow zy-mat" style={{ pointerEvents: "none" }} aria-hidden>
                <path d={d} fill="none" stroke={look.panel} strokeWidth={bandH + 10} strokeLinecap="round" />
                <path d={d} fill="none" stroke={INK} strokeWidth={bandH} strokeLinecap="round" />
                <path d={d} fill="none" stroke={look.line} strokeWidth={bandH * 0.18} strokeDasharray={dash} strokeDashoffset={f2(-S)} />
                {Array.from({ length: rollCount }, (_, i) => {
                  const p = P(i * rollGap);
                  return (
                    <g key={i} transform={`translate(${f2(p.x)} ${f2(p.y)}) rotate(${f2(rollAng * (right ? -1 : 1))})`}>
                      <circle r={rollR} fill={look.panel} />
                      <rect x={-rollR * 0.14} y={-rollR} width={rollR * 0.28} height={rollR * 2} fill={look.panelInk} />
                    </g>
                  );
                })}
              </svg>
              {rows.map((r) => {
                const near = Math.abs(r.d);
                const big = 1 - eInOut(Math.min(1, near * 2.1));
                const p = P(r.s);
                if (!closed && (r.s < -itemW * 2 || r.s > L + itemW * 2)) return null;
                const h = lerp(itemH, bigH, big), w = lerp(itemW, bigW, big);
                const standY = isSideH ? 0 : onBelt ? -bandH / 2 - h / 2 + 8 : 0;
                const standX = isSideH ? (right ? -1 : 1) * (bandH / 2 + w / 2 - 4) : 0;
                const baseX = p.x + standX, baseY = p.y + standY;
                const pull = closed || isSideH || (layout === "side" && vertical) ? big : 0;
                const cx = lerp(baseX, bigPos.x, pull), cy = lerp(baseY, bigPos.y, pull);
                const rot = (p.a && !closed ? p.a : 0) * (1 - big) + ([-3, 2.4, -1.6, 3.2, -2.4, 1.8][r.item % 6] * look.tilt + look.jit(r.item, 3) * 4) * (1 - big * 0.7) + rock * 3 * (near < 0.6 ? 0.4 : 1);
                const scale = 1 / (bigW / w);
                const src = media.length ? media[r.item % media.length] : "";
                const [bg] = look.tile(r.item);
                const D2 = look.shape(r.item);
                const showEyes = params.eyes !== false && src && big > 0.9;
                return (
                  <div
                    key={r.key} className="zy-wt-item" data-drag-x="beltDX" data-drag-y="beltDY"
                    style={{ left: cx - bigW / 2, top: cy - bigH / 2, width: bigW, height: bigH, zIndex: big > 0.3 ? 5 : 2, transformOrigin: "50% 50%", transform: `rotate(${f2(rot)}deg) scale(${f2(scale * (1 + rock * 0.03 * big))},${f2((h / bigH) * (1 - rock * 0.03 * big))})` }}
                  >
                    <ZyWindow
                      d={D2} w={bigW} h={bigH} fill={bg} look={look} src={src} tStart={params.__start ?? 0} fit={params.fit} inset={0.045}
                      empty={<MediaEmpty size={bigH * 0.15} lid={eyeLid} gx={right ? -0.14 : 0.14} />}
                    />
                    {showEyes && <Eyes lid={eyeLid} gx={0} gy={0.2} style={{ position: "absolute", left: "50%", top: -bigH * 0.07, fontSize: bigH * 0.075, marginLeft: -bigH * 0.09 }} />}
                  </div>
                );
              })}
            </div>
            <div style={{ position: "absolute", left: bigPos.x + bigW / 2, top: bigPos.y + bigH / 2, width: 1, height: 1, opacity: t > 0.6 ? 1 : 0, zIndex: 6 }}><Grip p="belt" /></div>
          </div>
        )}
        {title && (
          <div className="zy-ss-tag zy-big zy-surface" data-drag-x="textDX" data-drag-y="textDY" style={{ left: labelX + tx, top: labelY + ty, zIndex: 7, fontSize: tagT.fs, background: tBg, color: tFg, pointerEvents: "auto", cursor: "move", opacity: textIn > 0 ? 1 : 0, transform: `rotate(${f2(-1.6 * look.tilt + look.jit(9) * 2)}deg) scale(${f2(Math.max(0, textIn))})` }}>{tagT.lines.map((l, j) => <span key={j} style={{ display: "block" }}>{l}</span>)}</div>
        )}
        {note && (
          <div className="zy-ss-tag zy-big zy-surface" data-drag-x="textDX" data-drag-y="textDY" style={{ left: labelX + tx + tagT.fs * 0.4, top: labelY + ty + tagT.h, zIndex: 7, fontSize: tagN.fs, background: nBg, color: nFg, pointerEvents: "auto", cursor: "move", opacity: textIn > 0 ? 1 : 0, transform: `rotate(${f2(1.4 * look.tilt + look.jit(10) * 2)}deg) scale(${f2(Math.max(0, textIn))})` }}>{tagN.lines.map((l, j) => <span key={j} style={{ display: "block" }}>{l}</span>)}</div>
        )}
      </ZyClip>
    </ZyStage>
  );
}

export const zyWallBeltDef: EffectDef<ZyWallBeltParams> = {
  id: "zy-wall-belt",
  addedAt: "2026-11-01",
  name: "ZyWallBelt",
  description: "传送带 · 贴底一条传送带,作品一件件站在上面走,走到中间整条带子刹车,这一件放大亮相,再接着走;也能做成回转寿司环",
  tags: ["环绕循环"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "gallery",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    img1: "", img2: "", img3: "", img4: "", img5: "", img6: "",
    title: "",
    note: "",
    count: 0,
    titleSize: 100,
    layout: "floor",
    side: "right",
    dwell: 0.7,
    zoom: 100,
    fit: "auto",
    eyes: true,
    ...moveDefaults("text"),
    ...frameDefaults("belt"),
  } as ZyWallBeltParams,
  controls: [
    mediaControl("img1", "作品 1"),
    mediaControl("img2", "作品 2"),
    mediaControl("img3", "作品 3"),
    mediaControl("img4", "作品 4"),
    mediaControl("img5", "作品 5"),
    mediaControl("img6", "作品 6"),
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    { key: "count", label: "几件(0 = 素材有几张就几件)", type: "range", min: 0, max: 12, step: 1, unit: "" },
    sizeControl("titleSize", "字号"),
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "贴底直带", value: "floor" }, { label: "人一侧竖着走(竖版是斜带)", value: "side" }, { label: "回转寿司环", value: "loop" }],
    },
    { key: "side", label: "从哪边来", type: "select", options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }] },
    { key: "dwell", label: "每件停多久(卡短时自动变快,每件都会走到中间)", type: "range", min: 0.1, max: 3, step: 0.05, unit: "s" },
    { key: "zoom", label: "停下时放多大", type: "range", min: 60, max: 115, step: 1, unit: "%" },
    { key: "fit", label: "素材怎么放", type: "select", options: FIT_OPTIONS },
    { key: "eyes", label: "放大时顶上的眼睛", type: "toggle" },
    ...frameControls("belt", "整条带子"),
    ...moveControls("text", "标题和小字"),
  ],
  Component: ZyWallBelt,
};

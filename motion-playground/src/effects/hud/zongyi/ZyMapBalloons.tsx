import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eOut, Eyes, f2, fitFs, fitLines, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, parseRows, polar, prog, ring, rrect, safeZone, sizeControl, sizeOf, superEllipse, textUnits, useLook, useZyClock,
  ZyClip, type Pt, type ZyLookParams, ZyStage, foldRows } from "./kit";

export interface ZyMapBalloonsParams extends ZyLookParams {
  /** 每行一项,| 隔开,超过 7 个的并进最后一个 */
  items: string;
  /** 中心词,写在牵线的块上 */
  title: string;
  label: string;
  note: string;
  /** 突出第几个,从 1 数,0 = 不突出 */
  current: number;
  /** 人一侧一把 / 块在下巴下面、气球分到人两边 / 贴底一排 */
  layout: "bunch" | "flank" | "row";
  side: "left" | "right";
  titleSize: number;
  itemSize: number;
  /** 每个隔几秒,0 = 按卡长自动 */
  stepGap: number;
  /** 飘得多厉害 */
  float: number;
  /** 退场时撒手飞走 */
  letGo: boolean;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

/** 几种气球外形:都比普通气球胖一点,字放得下 */
const egg = (a: number) => {
  // 上圆下尖一点的蛋形
  return 0.92 - Math.sin(a) * 0.06;
};
const BALLOONS = [
  polar(egg),
  polar((a) => 0.82 + 0.16 * Math.pow(Math.abs(Math.cos((a * 5) / 2)), 0.7)),
  "M4 52A46 46 0 0 1 96 52V70Q96 92 74 92H26Q4 92 4 70Z",
  polar((a) => superEllipse(3.4)(a) * 0.94),
  polar((a) => 0.9 + 0.08 * Math.cos(a * 9)),
];

/** 一把气球:中心块牵着几根面条,分支是一个个吹起来的异形气球,越吹块越被提起来,退场一撒手全飞走 */
function ZyMapBalloons({ params, playToken }: EffectProps<ZyMapBalloonsParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const rows = foldRows(parseRows(params.items).filter((r) => r[0]), 7).map((r) => r[0]);
  if (!rows.length) return null;
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const layout = params.layout ?? "bunch";
  const onRight = params.side !== "left";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const n = rows.length;
  const title = (params.title ?? "").trim();
  const label = (params.label ?? "").trim();
  const note = (params.note ?? "").trim();
  const showEyes = params.showEyes !== false;
  const floatK = Number(params.float) ?? 1;
  const cur = Math.round(Number(params.current) || 0) - 1;
  const titleK = sizeOf(1, params.titleSize);
  const itemK = sizeOf(1, params.itemSize);
  const col = onRight ? safe.side.right : safe.side.left;
  const colCx = (col.x0 + col.x1) / 2;
  const colW = col.x1 - col.x0;

  // 块的位置
  const hubFs = (vertical ? 58 : 54) * titleK;
  const hubText = title;
  const hubW = hubText ? Math.max(200, textUnits(hubText) * hubFs + hubFs * 1.6 + (showEyes ? hubFs * 1.5 : 0)) : 210;
  const hubH = (vertical ? 118 : layout === "row" ? 92 : 112) * Math.max(1, Math.min(1.4, titleK));
  const hubAt: Pt = layout === "bunch"
    ? (vertical ? { x: 540, y: 1600 } : { x: colCx, y: 985 })
    : layout === "flank"
      ? (vertical ? { x: 540, y: 1600 } : { x: 960, y: 980 })
      : (vertical ? { x: 540, y: 1610 } : { x: 960, y: 1016 });
  const hubMaxW = layout === "bunch" && !vertical ? colW : 860;
  const hubScale = Math.min(1, hubMaxW / hubW);

  // 每个气球的落点
  type Slot = { x: number; y: number; d: number };
  const slots: Slot[] = [];
  const clampX = (x: number, r: number) => Math.max(r + 14, Math.min(stage.w - r - 14, x));
  if (layout === "bunch") {
    if (vertical) {
      const top = safe.band.bottom.y0 + 8, bot = 1480;
      const rowsN = n > 4 ? 2 : 1;
      const perTop = rowsN === 2 ? Math.ceil(n / 2) : n;
      const d = Math.min(rowsN === 2 ? (bot - top) / 2 : bot - top, 900 / perTop, 340) * 0.96;
      rows.forEach((_, i) => {
        const inTop = i < perTop;
        const count = inTop ? perTop : n - perTop;
        const idx = inTop ? i : i - perTop;
        const y = rowsN === 2 ? (inTop ? top + d / 2 : top + d * 1.5) : top + d / 2 + (i % 2 ? 40 : 0);
        slots.push({ x: 540 + (idx - (count - 1) / 2) * (900 / Math.max(count, inTop ? perTop : count + 1)), y, d });
      });
    } else {
      const top = 66, bot = 780;
      const perRow = n <= 3 ? 1 : n <= 5 ? 2 : 3;
      const rowsN = Math.ceil(n / perRow);
      const d = Math.min((bot - top) / rowsN, colW / perRow, 380) * 0.98;
      rows.forEach((_, i) => {
        const r = Math.floor(i / perRow);
        const c = i % perRow;
        const inRow = Math.min(perRow, n - r * perRow);
        slots.push({ x: colCx + (c - (inRow - 1) / 2) * (colW / perRow), y: top + (r + 0.5) * ((bot - top) / rowsN), d });
      });
    }
  } else if (layout === "flank") {
    if (vertical) {
      // 头顶一排 + 下巴下两边
      const topN = Math.min(n, 4);
      const d = Math.min(180, 960 / topN);
      rows.forEach((_, i) => {
        if (i < topN) slots.push({ x: 60 + (960 / topN) * (i + 0.5), y: safe.band.top.y0 + 90, d });
        else {
          const k = i - topN;
          slots.push({ x: k % 2 ? 860 : 220, y: 1230 + Math.floor(k / 2) * 190, d: 180 });
        }
      });
    } else {
      const leftN = Math.ceil(n / 2);
      const rightN = n - leftN;
      rows.forEach((_, i) => {
        const left = i < leftN;
        const c = left ? safe.side.left : safe.side.right;
        const count = left ? leftN : rightN;
        const k = left ? i : i - leftN;
        const rowH = 760 / Math.max(count, 1);
        const d = Math.min(rowH * 0.92, (c.x1 - c.x0) * 0.72, 300);
        const stag = (k % 2 ? 1 : -1) * Math.min(60, (c.x1 - c.x0 - d) / 2);
        slots.push({ x: (c.x0 + c.x1) / 2 + stag, y: 90 + rowH * (k + 0.5), d });
      });
    }
  } else {
    const m = vertical ? 50 : 60;
    if (vertical) {
      const perRow = Math.ceil(n / (n > 4 ? 2 : 1));
      const cw = (stage.w - m * 2) / perRow;
      const d = Math.min(cw * 0.96, 230);
      rows.forEach((_, i) => {
        const r = Math.floor(i / perRow);
        const c = i % perRow;
        const inRow = Math.min(perRow, n - r * perRow);
        slots.push({ x: 540 + (c - (inRow - 1) / 2) * cw, y: (n > 4 ? 1190 + r * (d + 6) : 1290) + (c % 2 ? 26 : -10), d });
      });
    } else {
      // 人两边的可以往上抬,人身前的压在胸口以下:整排成一个笑脸弧
      const cw = (stage.w - m * 2) / n;
      rows.forEach((_, i) => {
        const x = m + cw * (i + 0.5);
        const clear = x < safe.face.x0 - cw * 0.3 || x > safe.face.x1 + cw * 0.3;
        const d = Math.min(cw * 0.94, clear ? 240 : 190);
        const edge = Math.abs(i - (n - 1) / 2) / Math.max(1, (n - 1) / 2);
        slots.push({ x, y: clear ? 800 - edge * 170 : 812 + (i % 2 ? 8 : -2), d });
      });
    }
  }

  // 时间
  const manual = Number(params.stepGap) || 0;
  const gap = manual > 0 ? manual : Math.max(0.3, Math.min(1.3, Number.isFinite(D) ? (D * 0.66 - 0.8) / n : 0.5));
  const blowAt = (i: number) => 0.56 + i * gap;
  const blowDur = 0.5;
  const lands = rows.map((_, i) => f2(blowAt(i) + blowDur)).join(",");
  const allDone = blowAt(n - 1) + blowDur + 0.2;
  const hubIn = eBack(prog(t, 0.02, 0.34));
  const leaveDur = 0.85;
  const leave = leaveOf(leaveDur);
  const letGo = params.letGo !== false;
  const out = eIn(leaveOf(0.4));

  // 块被越提越高:每多一个气球提一截
  const lift = rows.reduce((m, _, i) => m + eOut(prog(t, blowAt(i), blowAt(i) + blowDur)) * (vertical ? 3.4 : 3), 0);
  const bob = rows.reduce((m, _, i) => {
    const tau = t - (blowAt(i) + blowDur);
    return m + (tau > 0 ? Math.exp(-tau * 5) * Math.sin(tau * 16) * 8 : 0);
  }, 0);
  const hubFall = letGo ? eIn(prog(leave, 0.06, 0.6)) * (vertical ? 500 : 340) : 0;
  const hubOut = letGo ? 0 : out;
  const hx = hubAt.x;
  const hy = hubAt.y - lift + bob + hubFall;
  const hubTopY = hy - (hubH * hubScale) / 2;
  const lid = Math.max(0.07, blinkAt(t, 1, 2.3));
  // 块的眼睛瞟着正在吹的那个
  const blowing = rows.findIndex((_, i) => t >= blowAt(i) && t < blowAt(i) + blowDur);
  const watch = blowing >= 0 ? slots[blowing] : slots[Math.max(0, cur)];
  const wa = Math.atan2(watch.y - hy, watch.x - hx);

  const flyOff = (i: number) => (letGo ? eIn(prog(leave, 0.0 + (i % 3) * 0.05, 1)) * (stage.h + 400) : 0);
  const pos = (i: number) => {
    const s = slots[i];
    const k = eOut(prog(t, blowAt(i), blowAt(i) + blowDur));
    const fl = Math.max(0, floatK);
    const sx = Math.sin(t * 1.15 + i * 1.7 + look.jit(i, 2) * 2) * 11 * fl;
    const sy = Math.cos(t * 1.5 + i * 2.1 + look.jit(i, 3) * 2) * 9 * fl;
    const r = s.d / 2;
    const x = lerp(hx, clampX(s.x, r), k) + sx * k + (flyOff(i) > 0 ? Math.sin(flyOff(i) / 170 + i) * 40 : 0);
    const y = lerp(hubTopY, s.y, k) + sy * k - flyOff(i);
    return { x, y, k, rock: sx * 0.32 };
  };

  // 线走法:从气球尾巴到块。flank 要绕开人脸
  const stringOf = (i: number) => {
    const p = pos(i);
    const d = slots[i].d * (i === cur ? 1.1 : 1);
    const tail = { x: p.x, y: p.y + d * 0.47 * eBack(prog(t, blowAt(i), blowAt(i) + blowDur)) + 8 };
    const anchor = { x: hx + ((i - (n - 1) / 2) / Math.max(1, n)) * hubW * hubScale * 0.5, y: hubTopY + 8 };
    if (letGo && leave > 0.06) {
      // 撒手:线头跟着往上飘,甩成一条尾巴
      const free = eOut(prog(leave, 0.04, 0.4));
      const end = { x: lerp(anchor.x, tail.x + Math.sin(leave * 9 + i) * 30, free), y: lerp(anchor.y, tail.y + 170, free) };
      return `M${f2(tail.x)} ${f2(tail.y)}C${f2(tail.x + 26)} ${f2(tail.y + 60)} ${f2(end.x - 26)} ${f2(end.y - 60)} ${f2(end.x)} ${f2(end.y)}`;
    }
    const sway = Math.sin(t * 1.3 + i) * 12;
    if (layout === "flank" && !vertical) {
      const out = tail.x < stage.w / 2 ? -1 : 1;
      return `M${f2(tail.x)} ${f2(tail.y)}C${f2(tail.x + sway)} ${f2(tail.y + 120)} ${f2(hx + out * 480)} ${f2(Math.max(tail.y + 200, 800))} ${f2(anchor.x)} ${f2(anchor.y)}`;
    }
    if (layout === "flank" && vertical && tail.y < 800) {
      const side = tail.x < 540 ? 1 : -1;
      const ex = side > 0 ? 60 : stage.w - 60;
      return `M${f2(tail.x)} ${f2(tail.y)}C${f2(tail.x)} ${f2(tail.y + 160)} ${f2(ex)} ${f2(tail.y + 60)} ${f2(ex)} ${f2(700)}S${f2(ex)} ${f2(1400)} ${f2(anchor.x)} ${f2(anchor.y)}`;
    }
    const midY = lerp(tail.y, anchor.y, 0.55);
    return `M${f2(tail.x)} ${f2(tail.y)}C${f2(tail.x + sway)} ${f2(midY)} ${f2(anchor.x)} ${f2(lerp(tail.y, anchor.y, 0.5))} ${f2(anchor.x)} ${f2(anchor.y)}`;
  };

  const [hubBg, hubFg] = [look.panel, look.panelInk];
  const hubShape = rrect(-hubW / 2, -hubH / 2, hubW, hubH, hubH * 0.32);
  const noteIn = eBack(prog(t, allDone, allDone + 0.26));
  const labelIn = eBack(prog(t, 0.2, 0.46));
  const labelFs = (vertical ? 34 : 30) * itemK;
  const noteFs = (vertical ? 32 : 28) * itemK;
  const hubMoved = letGo ? 1 : 1 - hubOut;

  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translate(${f2(dx)}px,${f2(dy)}px)` }}>
          {/* 线 */}
          <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden style={{ left: 0, top: 0, width: stage.w, height: stage.h, zIndex: 1, opacity: 1 - hubOut }}>
            {rows.map((_, i) => (t >= blowAt(i) ? <path key={i} className="zy-noodle" d={stringOf(i)} style={{ strokeWidth: vertical ? 8 : 8 }} /> : null))}
          </svg>
          {/* 气球 */}
          {rows.map((text, i) => {
            if (t < blowAt(i)) return null;
            const p = pos(i);
            const tau = t - (blowAt(i) + blowDur);
            const grow = eBack(prog(t, blowAt(i), blowAt(i) + blowDur));
            const wobX = tau > 0 ? ring(tau, 16, 5) * 0.09 : 0;
            const emphasis = i === cur ? 1.1 + Math.sin(t * 4.2) * 0.018 : 1;
            const d = slots[i].d * emphasis;
            const shape = BALLOONS[(i + Math.abs(Math.round(look.seed))) % BALLOONS.length];
            const [bg, fg] = look.tile(i);
            const rot = p.rock + (i % 2 ? 1 : -1) * 3 * look.tilt + look.jit(i, 5) * 5;
            const fit = fitLines(text, d * 0.72, d * 0.62, Math.min(d * 0.26, 56 * itemK * (vertical ? 1.14 : 1)), 20, 3);
            return (
              <div key={i} style={{ position: "absolute", left: p.x, top: p.y, width: 0, height: 0, zIndex: i === cur ? 4 : 2, transform: `rotate(${f2(rot)}deg) scale(${f2(grow * (1 + wobX) * (1 - hubOut))},${f2(grow * (1 - wobX) * (1 - hubOut))})` }}>
                <svg className="zy-mat" viewBox="0 0 100 100" aria-hidden style={{ position: "absolute", left: -d / 2, top: -d / 2, width: d, height: d, overflow: "visible" }}>
                  <path d="M50 92L44 103H56Z" fill={bg} stroke={bg} strokeWidth={4} strokeLinejoin="round" />
                  <MatShape d={shape} fill={bg} look={look} viewScale={d / 100} />
                  <path d="M24 34Q30 18 46 15" fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={5} strokeLinecap="round" />
                </svg>
                <div className="zy-big" data-drag-x="textDX" data-drag-y="textDY" style={{ position: "absolute", left: -d / 2, top: -d / 2, width: d, height: d, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: fg, fontSize: fit.fs, lineHeight: 1.14, pointerEvents: "auto", cursor: "move", transform: `rotate(${f2(-rot * 0.7)}deg)` }}>
                  {fit.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
                </div>
                {i === cur && showEyes && <Eyes lid={lid} gy={0.12} style={{ position: "absolute", left: 0, top: -d * 0.46, translate: "-50% -50%", fontSize: d * 0.13 }} />}
              </div>
            );
          })}
          {/* 块 */}
          <div style={{ position: "absolute", left: hx, top: hy, width: 0, height: 0, zIndex: 5, transform: `scale(${f2(hubIn * hubScale * hubMoved)}) rotate(${f2(-1.6 * look.tilt + look.jit(7) * 2 + Math.sin(t * 1.3) * 0.6 + (letGo ? prog(leave, 0.06, 0.6) * 10 : 0))}deg)` }}>
            <svg className="zy-mat" width="1" height="1" aria-hidden style={{ position: "absolute", overflow: "visible" }}>
              <MatShape d={hubShape} fill={hubBg} look={look} viewScale={1} />
            </svg>
            <div className="zy-big" data-drag-x="textDX" data-drag-y="textDY" style={{ position: "absolute", left: -hubW / 2, top: -hubH / 2, width: hubW, height: hubH, display: "flex", alignItems: "center", justifyContent: "center", gap: "0.34em", color: hubFg, fontSize: hubFs, whiteSpace: "nowrap", pointerEvents: "auto", cursor: "move" }}>
              {showEyes && <Eyes lid={lid} gx={Math.cos(wa) * 0.14} gy={Math.sin(wa) * 0.14} style={{ fontSize: hubText ? hubFs * 0.5 : hubH * 0.32, flex: "none" }} />}
              {hubText}
            </div>
          </div>
        </div>
      </ZyClip>
      {label && labelIn > 0 && (
        <div className="zy-crew" style={{ position: "absolute", margin: 0, left: (layout === "row" && !vertical ? 340 : hx) + dx, top: (layout === "row" && !vertical ? 610 : hy - hubH * 0.5 * hubScale - labelFs * 1.7) + dy, fontSize: fitFs(label, colW, labelFs, 22, 1.2), padding: "0.2em 0.6em", translate: "-50% 0", zIndex: 7, transform: `rotate(${f2(-1.6 * look.tilt)}deg) scale(${f2(labelIn * (1 - out))})` }}>
          {label}
        </div>
      )}
      {note && noteIn > 0 && (
        <div className="zy-crew" style={{ position: "absolute", margin: 0, left: (layout === "row" && !vertical ? stage.w - 340 : hx) + dx, top: (layout === "row" && !vertical ? 610 : Math.min(stage.h - noteFs * 1.7, hy + hubH * 0.5 * hubScale + 6)) + dy, fontSize: fitFs(note, colW, noteFs, 22, 1.2), padding: "0.2em 0.56em", translate: "-50% 0", zIndex: 7, transform: `rotate(${f2(1.4 * look.tilt + look.jit(10) * 2)}deg) scale(${f2(noteIn * (1 - out))})` }}>
          {note}
        </div>
      )}
    </ZyStage>
  );
}

export const zyMapBalloonsDef: EffectDef<ZyMapBalloonsParams> = {
  id: "zy-map-balloons",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyMapBalloons",
  description: "一把气球 · 中心块牵着几根面条,分支一个个吹成异形气球,越吹块越被提起来,退场一撒手全部飞走;可以在人一侧一把、分到人两边,或贴底一排",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "outline",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "选题|内容|发布|复盘",
    title: "",
    label: "",
    note: "",
    current: 0,
    layout: "bunch",
    side: "right",
    titleSize: 100,
    itemSize: 100,
    stepGap: 0,
    float: 1,
    letGo: true,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyMapBalloonsParams,
  controls: [
    { key: "items", label: "分支(| 隔开,超过 7 个的并进最后一个)", type: "text" },
    { key: "title", label: "中心词,写在块上(空 = 只有眼睛)", type: "text" },
    { key: "label", label: "小标签(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    { key: "current", label: "突出第几个(0 = 不突出)", type: "range", min: 0, max: 7, step: 1, unit: "" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "怎么摆", type: "select",
      options: [{ label: "人一侧一把", value: "bunch" }, { label: "分到人两边", value: "flank" }, { label: "贴底一排", value: "row" }],
    },
    {
      key: "side", label: "一把放哪边", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    sizeControl("titleSize", "中心词字号"),
    sizeControl("itemSize", "气球字号"),
    { key: "stepGap", label: "每个隔几秒(0 = 按卡长自动)", type: "range", min: 0, max: 4, step: 0.1, unit: "秒" },
    { key: "float", label: "飘得多厉害", type: "range", min: 0, max: 2.5, step: 0.1, unit: "倍" },
    { key: "letGo", label: "退场撒手飞走(关掉 = 缩没)", type: "toggle" },
    { key: "showEyes", label: "节目组的眼睛", type: "toggle" },
    ...moveControls("text", "整块"),
  ],
  Component: ZyMapBalloons,
};

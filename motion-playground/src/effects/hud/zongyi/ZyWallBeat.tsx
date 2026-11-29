import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, f2, fitFs, frameControls, frameDefaults, frameGeom, Grip, LOOK_CONTROLS, LOOK_DEFAULTS, MediaEmpty, mediaControl, moveControls, moveDefaults,
  prog, ring, safeZone, sizeControl, sizeOf, textUnits, useLook, useZyClock, ZyClip, type Pt, type ZyLookParams, ZyStage, ZyWindow,
} from "./kit";
import { FIT_OPTIONS } from "./kit";

export interface ZyWallBeatParams extends ZyLookParams {
  img1: string; img2: string; img3: string; img4: string; img5: string; img6: string;
  title: string;
  note: string;
  /** 一共几扇窗,0 = 素材有几张就几扇;比素材多时素材轮着用 */
  count: number;
  titleSize: number;
  /** 排满人的一侧 / 立在底边高低错落 / 绕在人的两边 */
  layout: "side" | "floor" | "around";
  side: "left" | "right";
  /** 跳进来的间隔(秒) */
  gap: number;
  fit: "auto" | "cover" | "contain";
  textDX: number; textDY: number;
  wallDX: number; wallDY: number; wallDW: number;
  __start?: number;
  __end?: number;
}

type Slot = { x: number; y: number; w: number; h: number; from: Pt };

/** 形状墙:作品装进不同形状的窗,一扇接一扇跳进来,落地压扁,把先到的几扇震一下,排满人的一侧 */
function ZyWallBeat({ params, playToken }: EffectProps<ZyWallBeatParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const leave = leaveOf(0.34);
  const sz = safeZone(stage);
  const vertical = sz.vertical;
  const layout = params.layout ?? "side";
  const right = params.side !== "left";
  const media = [params.img1, params.img2, params.img3, params.img4, params.img5, params.img6].map((s) => (s ?? "").trim()).filter(Boolean);
  const wanted = Math.round(Number(params.count) || 0);
  const n = Math.max(1, Math.min(12, wanted > 0 ? wanted : media.length || 6));
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();

  const titleWant = sizeOf(58, params.titleSize) * (vertical ? 1.12 : 1);
  const textRoom = vertical ? stage.w - 120 : layout === "floor" ? 900 : 540;
  const titleFs = title ? fitFs(title, textRoom, titleWant, 26, 1.1) : 0;
  const noteFs = note ? fitFs(note, textRoom, titleWant * 0.6, 20, 1.1) : 0;
  const textH = (title ? titleFs * 1.7 : 0) + (note ? noteFs * 1.8 : 0);

  // ── 每扇窗的落位
  const slots: Slot[] = [];
  const jx = (i: number, a: number) => look.jit(i, 5) * a;
  const jy = (i: number, a: number) => look.jit(i, 6) * a;
  if (layout === "around") {
    // 绕在人的两边:横版左右两列,竖版头顶一排加下巴下面几排
    if (vertical) {
      const top = Math.min(n, 3);
      const bottom = n - top;
      const cols = Math.max(1, Math.min(4, bottom <= 3 ? bottom : Math.ceil(bottom / 2)));
      const rows = Math.ceil(bottom / Math.max(cols, 1));
      const topY0 = sz.band.top.y0, topH = sz.band.top.y1 - sz.band.top.y0;
      for (let i = 0; i < top; i++) {
        const w = Math.min(topH * 1.1, (stage.w - 120) / top - 16);
        const x = 60 + ((stage.w - 120) / top) * (i + 0.5) - w / 2;
        slots.push({ x: x + jx(i, 14), y: topY0 + (i % 2) * 10 + jy(i, 8), w, h: topH, from: { x: 0, y: -(topY0 + topH + 80) } });
      }
      const y0 = sz.band.bottom.y0 + textH;
      const room = sz.band.bottom.y1 - y0;
      for (let i = 0; i < bottom; i++) {
        const col = i % cols, row = Math.floor(i / cols);
        const cw = (stage.w - 120) / cols;
        const ch = room / Math.max(rows, 1);
        const w = Math.min(cw - 14, ch * 1.1), h = Math.min(ch - 12, w * 1.05);
        slots.push({ x: 60 + cw * (col + 0.5) - w / 2 + jx(i + 3, 12), y: y0 + ch * (row + 0.5) - h / 2 + jy(i + 3, 8), w, h, from: { x: 0, y: stage.h - y0 + 200 } });
      }
    } else {
      const leftN = Math.ceil(n / 2), rightN = n - leftN;
      const y0 = 50, y1 = stage.h - 50;
      const put = (count: number, x0: number, x1: number, offset: number, outDir: number) => {
        if (!count) return;
        const cols = count > 3 ? 2 : 1;
        const rows = Math.ceil(count / cols);
        const cw = (x1 - x0) / cols, ch = (y1 - y0) / rows;
        for (let i = 0; i < count; i++) {
          const col = i % cols, row = Math.floor(i / cols);
          const w = Math.min(cw - 12, ch * 1.08 - 12), h = Math.min(ch - 14, w * 1.08);
          const idx = offset + i;
          slots.push({ x: x0 + cw * (col + 0.5) - w / 2 + jx(idx, 14), y: y0 + ch * (row + 0.5) - h / 2 + jy(idx, 10) + (idx % 2 ? 10 : -10), w, h, from: { x: outDir * (w + 500), y: -60 } });
        }
      };
      put(leftN, sz.side.left.x0, sz.side.left.x1, 0, -1);
      put(rightN, sz.side.right.x0, sz.side.right.x1, leftN, 1);
    }
  } else if (layout === "floor") {
    // 立在底边:高低错落,像一排房子
    const y1 = vertical ? sz.band.bottom.y1 : stage.h + 18;
    const y0 = vertical ? sz.band.bottom.y0 + textH : sz.band.bottom.y0 + textH * 0.2;
    const rows = vertical && n > 4 ? 2 : 1;
    const perRow = Math.ceil(n / rows);
    const span = stage.w - (vertical ? 100 : 120);
    const rowH = (y1 - y0) / rows;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const inRow = row === rows - 1 ? n - perRow * (rows - 1) : perRow;
      const cw = span / inRow;
      const tall = [1, 0.74, 0.9, 0.66, 0.96, 0.8][i % 6];
      const w = Math.min(cw - 12, rowH * 1.1);
      const h = Math.max(120, rowH * tall - (rows > 1 ? 10 : 0));
      const yBase = y0 + rowH * (row + 1);
      const x0 = (stage.w - span) / 2;
      slots.push({ x: x0 + cw * (col + 0.5) - w / 2 + jx(i, 8), y: yBase - h, w, h, from: { x: 0, y: stage.h - (yBase - h) + 80 } });
    }
  } else if (vertical) {
    const cols = n <= 3 ? n : n <= 6 ? 3 : 4;
    const rows = Math.ceil(n / cols);
    const y0 = sz.band.bottom.y0 + textH;
    const room = sz.band.bottom.y1 - y0;
    const cw = (stage.w - 110) / cols, ch = room / rows;
    for (let i = 0; i < n; i++) {
      const col = i % cols, row = Math.floor(i / cols);
      const w = Math.min(cw - 12, ch * 1.2), h = Math.min(ch - 12, w * 1.1);
      const fromLeft = right ? 1 : -1;
      slots.push({ x: 55 + cw * (col + 0.5) - w / 2 + jx(i, 10), y: y0 + ch * (row + 0.5) - h / 2 + (col % 2 ? 12 : -8) + jy(i, 8), w, h, from: { x: fromLeft * 700, y: 200 } });
    }
  } else {
    const cols = n <= 2 ? 1 : n <= 8 ? 2 : 3;
    const rows = Math.ceil(n / cols);
    const { x0, x1 } = right ? sz.side.right : sz.side.left;
    const y0 = 48 + textH;
    const y1 = stage.h - 44;
    const cw = (x1 - x0) / cols, ch = (y1 - y0) / rows;
    const out = right ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const col = i % cols, row = Math.floor(i / cols);
      const w = Math.min(cw - 12, ch * 1.16 - 10), h = Math.min(ch - 14, w * 1.1);
      // 第二列错半格,不站成表格
      const shift = cols > 1 && col % 2 ? Math.min(ch * 0.16, 40) : 0;
      slots.push({ x: x0 + cw * (col + 0.5) - w / 2 + jx(i, 10), y: y0 + ch * (row + 0.5) - h / 2 + shift + jy(i, 10), w, h, from: { x: out * (stage.w - x0 + 300) * 0.5, y: -40 } });
    }
  }

  // ── 时间
  const gap = Math.max(0.06, Math.min(0.6, Number(params.gap) || 0.2));
  const flight = 0.3;
  const land = slots.map((_, i) => 0.04 + i * gap + flight);
  const lastLand = land[land.length - 1] ?? flight;

  // ── 拖动和大小:整面墙一起
  const bbox = slots.reduce((b, s) => ({ x0: Math.min(b.x0, s.x), y0: Math.min(b.y0, s.y), x1: Math.max(b.x1, s.x + s.w), y1: Math.max(b.y1, s.y + s.h) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
  const ig = frameGeom(params, "wall", Math.max(1, bbox.x1 - bbox.x0));
  const origin = `${f2(bbox.x0)}px ${f2(bbox.y0)}px`;
  const tx = Number(params.textDX) || 0;
  const ty = Number(params.textDY) || 0;

  const outAt = (i: number) => eIn(prog(leave, (i / Math.max(n, 1)) * 0.45, 1));
  const lid = Math.max(0.12, blinkAt(t, lastLand + 0.6, 2.3));

  const titleW = (textUnits(title) + 1) * titleFs;
  const noteW = (textUnits(note) + 1) * noteFs;
  let labelX: number, labelY: number;
  if (vertical) {
    labelX = 60;
    labelY = sz.band.bottom.y0 + 2;
  } else if (layout === "side") {
    const { x0, x1 } = right ? sz.side.right : sz.side.left;
    labelX = right ? x1 - Math.max(titleW, noteW) : x0;
    labelY = 34;
  } else if (layout === "floor") {
    labelX = 64;
    labelY = sz.band.bottom.y0 - textH * 0.9;
  } else {
    labelX = (stage.w - Math.max(titleW, noteW)) / 2;
    labelY = stage.h - textH - 40;
  }
  const textIn = eBack(prog(t, 0.0, 0.24)) * (1 - eIn(leave));
  const [tBg, tFg] = look.tile(1);
  const [nBg, nFg] = look.tileNot(tBg, 3);

  return (
    <ZyStage look={look} lands={f2(lastLand)}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transformOrigin: origin, transform: `translate(${ig.dx}px,${ig.dy}px) scale(${f2(ig.k)})` }}>
          {slots.map((s, i) => {
            const at = land[i] - flight;
            const p = prog(t, at, land[i]);
            const tau = t - land[i];
            // 后面每落一扇,先到的都被震一下,离得越近越狠
            let shake = 0;
            for (let j = i + 1; j < slots.length; j++) {
              const d = t - land[j];
              if (d <= 0) continue;
              const dist = Math.hypot(slots[j].x - s.x, slots[j].y - s.y);
              shake += Math.exp(-d * 9) * Math.sin(d * 28) * Math.max(0, 1 - dist / 620);
            }
            const squash = (tau > 0 ? ring(tau, 22, 9) * 0.2 : -(1 - p) * 0.1) + shake * 0.04;
            const x = s.from.x * (1 - p);
            const y = s.from.y * (1 - p) - Math.sin(p * Math.PI) * (70 + s.h * 0.34);
            const rest = ([-3.5, 3, -2, 4, -3, 2.5][i % 6] * look.tilt) + look.jit(i, 3) * 4;
            const k = 1 - outAt(i);
            const [bg] = look.tile(i);
            const d = look.shape(i);
            const src = media.length ? media[i % media.length] : "";
            return (
              <div
                key={i}
                className="zy-wb-slot"
                data-drag-x="wallDX"
                data-drag-y="wallDY"
                style={{
                  left: s.x, top: s.y, width: s.w, height: s.h, opacity: t >= at && k > 0 ? 1 : 0, transformOrigin: "50% 100%",
                  transform: `translate(${f2(x)}px,${f2(y)}px) rotate(${f2(rest + shake * 4 + (1 - p) * (i % 2 ? 24 : -24))}deg) scale(${f2(k * (1 + squash))},${f2(k * (1 - squash))})`,
                }}
              >
                <ZyWindow
                  d={d} w={s.w} h={s.h} fill={bg} look={look} src={src} tStart={(params.__start ?? 0) + at} fit={params.fit} inset={0.045}
                  empty={<MediaEmpty size={Math.min(s.w, s.h) * 0.14} lid={lid} gx={right ? -0.14 : 0.14} />}
                />
              </div>
            );
          })}
          {slots.length > 0 && (
            <div style={{ position: "absolute", left: bbox.x1 - 8, top: bbox.y1 - 8, width: 1, height: 1, opacity: t > lastLand ? 1 : 0 }}>
              <Grip p="wall" />
            </div>
          )}
        </div>
        {title && (
          <div
            className="zy-ss-tag zy-big zy-surface"
            data-drag-x="textDX"
            data-drag-y="textDY"
            style={{ left: labelX + tx, top: labelY + ty, fontSize: titleFs, background: tBg, color: tFg, pointerEvents: "auto", cursor: "move", opacity: textIn > 0 ? 1 : 0, transform: `rotate(${f2(-1.6 * look.tilt + look.jit(9) * 2)}deg) scale(${f2(textIn)})` }}
          >
            {title}
          </div>
        )}
        {note && (
          <div
            className="zy-ss-tag zy-big zy-surface"
            data-drag-x="textDX"
            data-drag-y="textDY"
            style={{ left: labelX + tx + (title ? titleFs * 0.5 : 0), top: labelY + ty + (title ? titleFs * 1.56 : 0), fontSize: noteFs, background: nBg, color: nFg, pointerEvents: "auto", cursor: "move", opacity: textIn > 0 ? 1 : 0, transform: `rotate(${f2(1.4 * look.tilt + look.jit(10) * 2)}deg) scale(${f2(textIn)})` }}
          >
            {note}
          </div>
        )}
      </ZyClip>
    </ZyStage>
  );
}

export const zyWallBeatDef: EffectDef<ZyWallBeatParams> = {
  id: "zy-wall-beat",
  addedAt: "2026-11-01",
  name: "ZyWallBeat",
  description: "形状墙 · 作品装进拱门、花瓣、圆等不同形状的窗,一扇接一扇跳进来,落地压扁并把先到的震一下,排满人的一侧",
  tags: ["逐条落位"],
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
    layout: "side",
    side: "right",
    gap: 0.2,
    fit: "auto",
    ...moveDefaults("text"),
    ...frameDefaults("wall"),
  } as ZyWallBeatParams,
  controls: [
    mediaControl("img1", "作品 1"),
    mediaControl("img2", "作品 2"),
    mediaControl("img3", "作品 3"),
    mediaControl("img4", "作品 4"),
    mediaControl("img5", "作品 5"),
    mediaControl("img6", "作品 6"),
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    { key: "count", label: "几扇窗(0 = 素材有几张就几扇)", type: "range", min: 0, max: 12, step: 1, unit: "" },
    sizeControl("titleSize", "字号"),
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "排满人的一侧", value: "side" }, { label: "立在底边高低错落", value: "floor" }, { label: "绕在人的两边", value: "around" }],
    },
    { key: "side", label: "放在哪边", type: "select", options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }] },
    { key: "gap", label: "跳进来的间隔", type: "range", min: 0.06, max: 0.6, step: 0.01, unit: "s" },
    { key: "fit", label: "素材怎么放", type: "select", options: FIT_OPTIONS },
    ...frameControls("wall", "整面墙"),
    ...moveControls("text", "标题和小字"),
  ],
  Component: ZyWallBeat,
};

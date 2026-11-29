import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eOut, Eyes, f2, fitFs, wrapStyle, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, parseRows, petalR, polar, prog, ring, safeZone, superEllipse, textUnits, useLook, useZyClock,
  ZyClip, type ZyLookParams, ZyStage,
  sizeOf, foldRows } from "./kit";

export interface ZyCheckPopParams extends ZyLookParams {
  /** 每条一项,| 隔开,超过 7 条的并进最后一条 */
  items: string;
  title: string;
  note: string;
  /** 人一侧的清单 / 贴底长出一排花 / 人两边散开 */
  layout: "list" | "garden" | "scatter";
  side: "left" | "right";
  titleSize: number;
  /** 每条隔几秒,0 = 按卡长自动 */
  stepGap: number;
  /** 炸出来的样子 */
  bloomShape: "flower" | "daisy" | "burst";
  /** 炸多猛:碎片飞多远 */
  power: number;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const BOX = superEllipse(4);
/** 方块变成花:同一圈点的半径从方块慢慢变到花瓣 */
const morph = (petal: (a: number) => number, k: number) => polar((a) => lerp(BOX(a), petal(a), k));

/** 打勾爆破:勾一画完,方块炸开变成一朵花瓣形,碎片四散,勾留在花心里 */
function ZyCheckPop({ params, playToken }: EffectProps<ZyCheckPopParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const rows = foldRows(parseRows(params.items).filter((r) => r[0]), 7).map((r) => r[0]);
  if (!rows.length) return null;
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const layout = params.layout ?? "list";
  const onRight = params.side !== "left";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const n = rows.length;
  const fs0 = sizeOf(72, params.titleSize) * (vertical ? 1.12 : 1);
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();
  const col = onRight ? safe.side.right : safe.side.left;
  // 标题最多两行:再长就缩字;标题和小字占多高,清单就让多少
  const headRoom = vertical ? stage.w - 120 : col.x1 - col.x0;
  const titleFs = Math.max(32, Math.min(fs0 * 0.86, (headRoom * 1.8) / Math.max(1, textUnits(title))));
  const noteFs = Math.max(26, fs0 * 0.56);
  const titleH = !title ? 0 : Math.ceil((textUnits(title) * titleFs) / (headRoom - titleFs)) * titleFs * 1.2 + titleFs * 0.5;
  const noteH = !note ? 0 : Math.ceil((textUnits(note) * noteFs + noteFs * 3.4) / (headRoom - noteFs)) * noteFs * 1.2 + noteFs * 0.5;

  // 每条:方块中心 + 大小 + 字放哪
  type It = { x: number; y: number; s: number; fs: number; lx: number; ly: number; dir: "right" | "below"; stem?: number; room: number };
  const its: It[] = [];
  if (layout === "garden") {
    const m = vertical ? 60 : 70;
    const cw = (stage.w - m * 2) / n;
    const groundY = vertical ? 1668 : stage.h;
    const baseY = vertical ? 1430 : 815;
    rows.forEach((text, i) => {
      const s = Math.min(vertical ? 180 : 130, cw * 0.62);
      const x = m + cw * (i + 0.5) + look.jit(i, 2) * 8;
      const y = baseY + ((i % 2 ? 1 : -1) * (vertical ? 34 : 24)) * (0.4 + Math.max(0, look.tilt) * 0.6);
      const fs = fitFs(text, cw - 10, fs0 * 0.76, 26, 0.7);
      its.push({ x, y, s, fs, lx: x, ly: y + s * 0.74, dir: "below", stem: groundY, room: cw - 6 });
    });
  } else if (layout === "scatter") {
    const rowsN = Math.ceil(n / 2);
    rows.forEach((text, i) => {
      const left = i % 2 === 0;
      const r = Math.floor(i / 2);
      const c = left ? safe.side.left : safe.side.right;
      const y0 = vertical ? (title ? 1200 : 1130) : 190;
      const y1 = vertical ? 1590 - (rowsN > 2 ? 0 : 70) : 880;
      const spacing = rowsN > 1 ? (y1 - y0) / (rowsN - 1) : 500;
      const s = Math.min(vertical ? 140 : 130, spacing * 0.46);
      const y = rowsN > 1 ? lerp(y0, y1, r / (rowsN - 1)) : lerp(y0, y1, 0.4);
      const x = vertical ? (left ? 280 : 800) : (c.x0 + c.x1) / 2 + (r % 2 ? 1 : -1) * 70 * (left ? 1 : -1);
      const room = vertical ? 470 : c.x1 - c.x0 - 20;
      const fs = Math.min(spacing * 0.24, fitFs(text, room, fs0, 26, 1));
      its.push({ x: x + look.jit(i, 2) * 16, y: y + look.jit(i, 3) * 12, s, fs, lx: x, ly: y + s * 0.72, dir: "below", room });
    });
  } else {
    const x0 = vertical ? 80 : col.x0;
    const room = vertical ? stage.w - 160 : col.x1 - col.x0;
    const top = vertical ? safe.band.bottom.y0 + (title ? titleH + 10 : 20) + (note ? noteH : params.showEyes !== false ? 60 : 0) : title ? 60 + titleH : 110;
    const bottom = vertical ? 1660 : 1030 - noteH;
    const rowH = Math.min(fs0 * 2.1, (bottom - top) / n);
    const s = Math.min(rowH * 0.86, fs0 * 1.7);
    const y0 = vertical ? top : (top + bottom) / 2 - (rowH * n) / 2;
    rows.forEach((text, i) => {
      const fs = Math.min(rowH * 0.56, fitFs(text, room - s - 40, fs0, 26, 0.9));
      const y = y0 + rowH * (i + 0.5);
      const x = x0 + s / 2 + (i % 2 ? 10 : 0) * Math.max(0, look.tilt);
      its.push({ x, y, s, fs, lx: x + s * 0.7, ly: y, dir: "right", room: room - s - 20 });
    });
  }

  // 时间
  const manual = Number(params.stepGap) || 0;
  const gap = manual > 0 ? manual : Math.max(0.36, Math.min(1.8, Number.isFinite(D) ? (D * 0.7 - 0.7) / n : 0.56));
  const boom = (i: number) => 0.68 + i * gap;
  const lands = rows.map((_, i) => f2(boom(i))).join(",");
  const out = eIn(leaveOf(0.3));
  const allDone = boom(n - 1) + 0.4;
  const power = Number(params.power) || 1;
  const bloomShape = params.bloomShape ?? "flower";
  const petalOf = (i: number) => {
    const rot = look.jit(i, 4) * 0.4;
    if (bloomShape === "burst") return petalR(10 + (i % 3) * 2, 0.16, rot);
    if (bloomShape === "daisy") return petalR(9 + (i % 2), 0.3, rot);
    return petalR(5 + ((i + Math.abs(Math.round(look.seed))) % 3), 0.28, rot);
  };
  const offBox = "#ffffff";
  const showEyes = params.showEyes !== false;
  const lid = Math.max(0.1, blinkAt(t, allDone + 0.4, 2.1));
  const titleIn = eBack(prog(t, 0.04, 0.3));
  const noteIn = eBack(prog(t, allDone, allDone + 0.26));
  const gardenH = layout === "garden" && !vertical;
  const leftMid = (safe.side.left.x0 + safe.side.left.x1) / 2;
  const titleX = gardenH ? leftMid : layout === "list" && !vertical ? (col.x0 + col.x1) / 2 : stage.w / 2;
  const titleY = vertical ? safe.band.bottom.y0 : gardenH ? 500 : layout === "scatter" ? 30 : Math.max(40, its[0].y - its[0].s * 0.5 - titleH - 6);
  const scatterTitleX = layout === "scatter" && !vertical ? leftMid : titleX;
  const noteX = layout === "scatter" && !vertical ? (safe.side.right.x0 + safe.side.right.x1) / 2 : titleX;
  const noteY = layout === "scatter" && !vertical ? 30 : layout === "list" && !vertical ? Math.min(stage.h - noteH - 8, its[n - 1].y + its[n - 1].s * 0.66) : titleY + (title ? titleH : 0);
  const groundShake = rows.reduce((m, _, i) => m + (t > boom(i) ? Math.exp(-(t - boom(i)) * 13) * Math.sin((t - boom(i)) * 50) * 5 : 0), 0);

  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translate(${f2(dx)}px,${f2(dy + groundShake)}px)` }}>
          {its.map((it, i) => {
            const inAt = 0.06 + i * 0.05;
            const e = eBack(prog(t, inAt, inAt + 0.24));
            if (e <= 0) return null;
            const T = boom(i);
            const tau = t - T;
            const done = tau >= 0;
            const k = done ? eOut(prog(tau, 0, 0.2)) : 0;
            const [bg, fg] = look.tile(i);
            const drawn = prog(t, T - 0.17, T - 0.01);
            const pop = done ? 1 + Math.exp(-tau * 7) * Math.cos(tau * 16) * 0.5 + k * 0.22 : 1 - eIn(prog(t, T - 0.12, T)) * 0.14;
            const spin = done ? (1 - eOut(prog(tau, 0, 0.5))) * (i % 2 ? -160 : 160) : 0;
            const rest = (i % 2 ? 1 : -1) * 3 * look.tilt + look.jit(i, 5) * 4;
            const S = it.s;
            const d = done ? morph(petalOf(i), k) : polar(BOX);
            const boxInk = done ? fg : "#111014";
            const stemGrow = it.stem !== undefined ? eOut(prog(tau, 0, 0.3)) * S * 0.5 : 0;
            const cy = it.y - stemGrow;
            const sway = done && it.stem !== undefined ? Math.sin(t * 2.6 + i) * 3 * eOut(prog(tau, 0.2, 0.7)) : 0;
            const pill = it.fs;
            const lw = Math.min(it.room, (textUnits(rows[i]) + 0.9) * pill);
            // 超限并进来的那条太长时折行,不出画
            const lrows = Math.ceil((textUnits(rows[i]) * pill) / Math.max(40, lw - pill * 0.9));
            const lh = lrows * pill * 1.14 + pill * 0.34;
            return (
              <div key={i} style={{ position: "absolute", left: 0, top: 0, opacity: 1 - (out > 0.98 ? 1 : 0) }}>
                {it.stem !== undefined && (
                  <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden style={{ left: 0, top: 0, width: stage.w, height: stage.h, opacity: e > 0.02 ? 1 : 0 }}>
                    <path className="zy-noodle" d={`M${f2(it.x)} ${f2(it.stem + 20)}C${f2(it.x)} ${f2(lerp(it.stem, cy, 0.6))} ${f2(it.x + sway * 4)} ${f2(lerp(it.stem, cy, 0.8))} ${f2(it.x + sway * 6)} ${f2(lerp(it.stem, cy, Math.min(e, 1)))}`} style={{ strokeWidth: Math.max(9, S * 0.1) }} />
                  </svg>
                )}
                {/* 碎片 */}
                {done && tau < 0.6 && Array.from({ length: 10 }, (_, j) => {
                  const a = (j / 10) * Math.PI * 2 + look.jit(i + j, 7) * 0.5 + i;
                  const q = eOut(prog(tau, 0, 0.6));
                  const r = S * (0.5 + q * (0.9 + (j % 3) * 0.3)) * power;
                  const sz = (S * 0.16 + (j % 2) * S * 0.06) * (1 - q);
                  return <i key={j} style={{ position: "absolute", display: "block", left: it.x + sway * 6 + r * Math.cos(a) - sz / 2, top: cy + r * Math.sin(a) + q * q * 30 - sz / 2, width: sz, height: sz, borderRadius: j % 2 ? "50%" : "28%", background: look.tile(i + j + 1)[0], transform: `rotate(${f2(q * 180)}deg)`, zIndex: 1 }} />;
                })}
                {/* 文字 */}
                <div
                  className="zy-panel zy-surface zy-big"
                  data-drag-x="textDX"
                  data-drag-y="textDY"
                  style={{
                    left: it.dir === "right" ? it.lx : it.lx - lw / 2, top: it.dir === "right" ? it.ly - lh / 2 : it.ly, width: lw, height: lh, lineHeight: 1.14, fontSize: pill, background: done ? look.tile(i + 2)[0] : "#ffffff", color: done ? look.tile(i + 2)[1] : "#111014", borderRadius: pill * 0.3, whiteSpace: "normal", zIndex: 2,
                    transformOrigin: it.dir === "right" ? "0 50%" : "50% 0", transform: `rotate(${f2((i % 2 ? -1 : 1) * 1.1 * look.tilt + look.jit(i, 8) * 1.5)}deg) scale(${f2(e * (1 - out) * (1 + (done ? ring(tau - 0.03, 22, 10) * 0.08 : 0)))})`,
                  }}
                >
                  {rows[i]}
                </div>
                {/* 方块 → 花 */}
                <div style={{ position: "absolute", left: it.x + sway * 6, top: cy, width: 0, height: 0, zIndex: 3, transform: `rotate(${f2(rest)}deg) scale(${f2(e * pop * (1 - out))})` }}>
                  <svg className="zy-mat" viewBox="0 0 100 100" aria-hidden style={{ position: "absolute", left: -S / 2, top: -S / 2, width: S, height: S, overflow: "visible", transform: `rotate(${f2(spin)}deg)` }}>
                    <MatShape d={d} fill={done ? bg : offBox} look={look} viewScale={S / 100} />
                    {!done && <path d={polar((a) => BOX(a) * 0.82)} fill="none" stroke="#111014" strokeOpacity={0.16} strokeWidth={5} />}
                  </svg>
                  <svg viewBox="0 0 100 100" aria-hidden style={{ position: "absolute", left: -S / 2, top: -S / 2, width: S, height: S, overflow: "visible" }}>
                    <path
                      d="M27 52L44 69L75 33"
                      fill="none"
                      stroke={boxInk}
                      strokeWidth={13}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      pathLength={1}
                      strokeDasharray="1 1"
                      strokeDashoffset={f2(1 - drawn)}
                      style={{ opacity: drawn > 0 ? 1 : 0 }}
                    />
                  </svg>
                </div>
              </div>
            );
          })}
        </div>
      </ZyClip>
      {title && (
        <div
          className="zy-crew"
          style={{ position: "absolute", margin: 0, left: scatterTitleX + dx, top: titleY + dy, fontSize: titleFs, padding: "0.24em 0.62em", ...wrapStyle(vertical ? stage.w - 120 : col.x1 - col.x0), translate: "-50% 0", opacity: titleIn > 0 ? 1 : 0, zIndex: 6, transform: `rotate(${f2(-1.4 * look.tilt + look.jit(9) * 2)}deg) scale(${f2(titleIn * (1 - out))})` }}
        >
          {title}
        </div>
      )}
      {(note || showEyes) && noteIn > 0 && (
        <div
          className="zy-crew"
          style={{ position: "absolute", margin: 0, left: noteX + dx, top: noteY + dy, fontSize: noteFs, ...wrapStyle(headRoom), padding: note ? "0.22em 0.56em 0.22em 0.3em" : "0.2em 0.3em", translate: "-50% 0", zIndex: 6, transform: `rotate(${f2(1.4 * look.tilt + look.jit(10) * 2)}deg) scale(${f2(noteIn * (1 - out))})` }}
        >
          {showEyes && <Eyes lid={lid} gx={0.1} gy={0.08} />}
          {note}
        </div>
      )}
    </ZyStage>
  );
}

export const zyCheckPopDef: EffectDef<ZyCheckPopParams> = {
  id: "zy-check-pop",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyCheckPop",
  description: "打勾爆破 · 勾一画完,方块炸开变成一朵花瓣形,碎片四散,勾留在花心;可以排清单、贴底长成一排花或散在人两边",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "checklist",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "看一遍|改一遍|再试一遍|发出去",
    title: "",
    note: "",
    layout: "list",
    side: "right",
    titleSize: 100,
    stepGap: 0,
    bloomShape: "flower",
    power: 1,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyCheckPopParams,
  controls: [
    { key: "items", label: "清单(| 隔开,超过 7 条的并进最后一条)", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "怎么排", type: "select",
      options: [{ label: "人一侧的清单", value: "list" }, { label: "贴底长成一排花", value: "garden" }, { label: "散在人两边", value: "scatter" }],
    },
    {
      key: "side", label: "清单放哪边", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    { key: "titleSize", label: "字号(放不下会缩)", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "stepGap", label: "每条隔几秒(0 = 按卡长自动)", type: "range", min: 0, max: 4, step: 0.1, unit: "秒" },
    {
      key: "bloomShape", label: "炸出来的样子", type: "select",
      options: [{ label: "五六瓣的花", value: "flower" }, { label: "细瓣小雏菊", value: "daisy" }, { label: "爆炸星", value: "burst" }],
    },
    { key: "power", label: "碎片飞多远", type: "range", min: 0.4, max: 2, step: 0.1, unit: "倍" },
    { key: "showEyes", label: "全勾完冒出的眼睛", type: "toggle" },
    ...moveControls("text", "整块"),
  ],
  Component: ZyCheckPop,
};

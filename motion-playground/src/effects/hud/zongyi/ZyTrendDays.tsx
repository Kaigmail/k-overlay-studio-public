import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eOut, Eyes, f2, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, wrapStyle, MatShape, moveControls, moveDefaults, parseTrend, pickLabels, prog, ring, safeZone, SHAPES, textUnits, useLook, useZyClock,
  ZyClip, type ZyLookParams, ZyStage,
  sizeOf,
} from "./kit";

export interface ZyTrendDaysParams extends ZyLookParams {
  items: string;
  title: string;
  unit: string;
  note: string;
  /** 日历板 / 一格格往上长的花园 / 贴底一长条 */
  layout: "board" | "garden" | "strip";
  side: "left" | "right";
  titleSize: number;
  /** 每行(每根)几格 */
  columns: number;
  /** 亮完全部要几秒 */
  fill: number;
  /** 格子大小的上限 */
  cellSize: number;
  showTotal: boolean;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

type Cell = { x: number; y: number; lit: boolean; k: number; row: number; order: number };

/** 打卡长形状:格子一格格亮,亮的时候变成不同的小形状,一双眼睛跟着蹦到最新那格 */
function ZyTrendDays({ params, playToken }: EffectProps<ZyTrendDaysParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const parsed = parseTrend(params.items);
  if (!parsed.length) return null;
  // 数读不出或单位对不上就别比高低:每项亮一样多,原文跟在标签后面
  const equal = !parsed[0].cmp;
  const data = parsed.map((d) => ({ ...d, v: equal ? 3 : d.v, label: equal ? [d.label, d.raw].filter(Boolean).join(" ") : d.label }));
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const layout = params.layout ?? "board";
  const onRight = params.side !== "left";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const fs = sizeOf(46, params.titleSize) * (vertical ? 1.15 : 1);
  const title = (params.title ?? "").trim();
  const unit = (params.unit ?? "").trim();
  const note = (params.note ?? "").trim();
  const cols = Math.max(2, Math.round(Number(params.columns) || 7));
  const cap = Number(params.cellSize) || 96;
  const hi = Math.max(...data.map((d) => d.v), 1);
  // 每一项亮几格。数值比一行格数大就按比例折算
  const litOf = (v: number) => Math.max(0, Math.round(hi > cols ? (v / hi) * cols : v));
  // 项目太多就不分行了:一项一格,数值决定形状大小
  const dense = layout !== "garden" && data.length > 8;
  // 总数用写的数直接加;单位不一样(3 天和 30 小时)加起来没意义,就不显示总数
  const sameUnit = !equal && parsed.every((d) => d.num && d.num.unit === parsed[0].num!.unit && d.num.percent === parsed[0].num!.percent);
  const total = sameUnit ? parsed.reduce((n, d) => n + d.num!.value, 0) : 0;
  const totalText = Number.isInteger(total) ? total : Number(total.toFixed(1));
  const totalUnit = sameUnit && (parsed[0].num!.unit || parsed[0].num!.percent) ? (parsed[0].num!.percent ? "%" : parsed[0].num!.unit) : unit;
  const showTotal = params.showTotal !== false && sameUnit;

  const labelFs = fs * 0.62;
  const labelW = dense ? 0 : Math.max(...data.map((d) => textUnits(d.label))) * labelFs;
  const col = onRight ? safe.side.right : safe.side.left;
  const cells: Cell[] = [];
  let S = cap;
  let box = { x: 0, y: 0, w: 0, h: 0 };
  let headH = 0;
  const rowsN = dense ? Math.ceil(data.length / cols) : data.length;
  let colW = Infinity;
  const labelsAt: { i: number; x: number; y: number; align: "right" | "center" }[] = [];

  if (layout === "garden") {
    const area = vertical ? { x0: 70, x1: stage.w - 70, y0: safe.band.bottom.y0 + 80, y1: 1620 } : { x0: col.x0, x1: col.x1, y0: 170, y1: 960 };
    const w = (area.x1 - area.x0) / data.length;
    colW = w;
    S = Math.min(cap * 1.1, w * 0.88, (area.y1 - area.y0) / cols);
    data.forEach((d, c) => {
      const cx = area.x0 + w * (c + 0.5) + dx;
      const lit = litOf(d.v);
      for (let r = 0; r < Math.max(lit, 1); r++) {
        cells.push({ x: cx + look.jit(c * 9 + r, 1) * S * 0.08, y: area.y1 + dy - S * (r + 0.5), lit: r < lit, k: r === lit - 1 ? 1.14 : 1, row: c, order: 0 });
      }
      labelsAt.push({ i: c, x: cx, y: area.y1 + dy + 22, align: "center" });
    });
    box = { x: area.x0 + dx, y: area.y0 + dy, w: area.x1 - area.x0, h: area.y1 - area.y0 };
  } else if (layout === "strip") {
    const allCount = dense ? data.length : data.reduce((n) => n + cols, 0);
    const X0 = (vertical ? 70 : 64) + dx;
    const W = stage.w - (vertical ? 140 : 128);
    const rowsWanted = vertical ? Math.max(1, Math.ceil(allCount / 8)) : Math.max(1, Math.ceil(allCount / 26));
    const perRow = Math.ceil(allCount / rowsWanted);
    S = Math.min(cap, W / perRow, (vertical ? 500 : 230) / rowsWanted);
    const yBase = (vertical ? 1610 : 1030) + dy;
    let idx = 0;
    const place = (lit: boolean, k: number, row: number) => {
      const r = Math.floor(idx / perRow);
      const c = idx % perRow;
      cells.push({ x: X0 + S * (c + 0.5), y: yBase - S * (rowsWanted - r - 0.5), lit, k, row, order: 0 });
      idx++;
    };
    if (dense) data.forEach((d, i) => place(d.v > 0, lerp(0.66, 1, d.v / hi), i));
    else data.forEach((d, i) => {
      const lit = litOf(d.v);
      for (let c = 0; c < cols; c++) place(c < lit, 1, i);
    });
    box = { x: X0, y: yBase - S * rowsWanted, w: S * perRow, h: S * rowsWanted };
  } else {
    const W = vertical ? 960 : col.x1 - col.x0;
    const pad = vertical ? 40 : 32;
    const lab = labelW > 0 ? labelW + labelFs * 0.5 : 0;
    const maxH = vertical ? 480 : 660;
    headH = title || showTotal ? fs * 1.9 : fs * 0.5;
    S = Math.min(cap, (W - pad * 2 - lab) / cols, (maxH - headH - pad) / rowsN);
    const H = headH + S * rowsN + pad;
    const left = (vertical ? (stage.w - W) / 2 : col.x0) + dx;
    const top = (vertical ? Math.max(safe.band.bottom.y0 + 20, 1630 - H) : Math.max(70, 520 - H / 2)) + dy;
    box = { x: left, y: top, w: W, h: H };
    const gridW = S * cols;
    const startX = left + (W - gridW - lab) / 2 + lab;
    const startY = top + headH;
    if (dense) {
      data.forEach((d, i) => cells.push({ x: startX + S * ((i % cols) + 0.5), y: startY + S * (Math.floor(i / cols) + 0.5), lit: d.v > 0, k: lerp(0.66, 1, d.v / hi), row: i, order: 0 }));
    } else {
      data.forEach((d, r) => {
        const lit = litOf(d.v);
        for (let c = 0; c < cols; c++) cells.push({ x: startX + S * (c + 0.5), y: startY + S * (r + 0.5), lit: c < lit, k: 1, row: r, order: 0 });
        labelsAt.push({ i: r, x: startX - labelFs * 0.5, y: startY + S * (r + 0.5) - labelFs * 0.56, align: "right" });
      });
    }
  }

  // 只有亮的格子排时间,越到后面越快
  const lit = cells.filter((c) => c.lit);
  lit.forEach((c, i) => (c.order = i));
  const fillDur = Math.max(0.3, Number(params.fill) || 1.9);
  const begin = layout === "board" ? 0.42 : 0.26;
  const lightAt = (i: number) => begin + Math.pow(i / Math.max(lit.length, 1), 0.82) * fillDur;
  const doneAt = lit.length ? lightAt(lit.length - 1) + 0.1 : begin;
  const out = eIn(leaveOf(0.32));
  const boardIn = eBack(prog(t, 0, 0.32));
  const onBoard = layout === "board";
  const panelBg = look.panel;
  const blank = onBoard ? `color-mix(in srgb, ${look.panelInk} 16%, ${panelBg})` : "rgba(255,255,255,0.3)";
  const baseIn = onBoard ? 1 : eOut(prog(t, 0.02, 0.24));
  const shapes = cells.map((c, i) => {
    const appear = onBoard ? prog(t, 0.14 + i * 0.006, 0.34 + i * 0.006) : prog(t, 0.04 + i * 0.008, 0.2 + i * 0.008);
    const shrink = eIn(prog(out, (1 - i / Math.max(cells.length, 1)) * 0.4, 1));
    const rest = (c.order % 2 ? 4 : -4) * look.tilt + look.jit(i, 4) * 9;
    const at = c.lit ? lightAt(c.order) : Infinity;
    const tau = t - at;
    // 下一格亮的时候,这一格跟着晃一下
    const nudge = c.lit && c.order + 1 < lit.length ? ring(t - lightAt(c.order + 1), 22, 13) * 8 : 0;
    const ghostK = eOut(appear) * (tau > 0 ? 1 - eOut(prog(tau, 0, 0.1)) : 1) * (1 - shrink);
    const p = tau > 0 ? prog(tau, 0, 0.22) : 0;
    const pop = eBack(p);
    const sq = tau > 0 ? ring(tau, 26, 10) * 0.16 : 0;
    const scale = (S * 0.92 * c.k) / 100;
    const [bg] = onBoard ? look.tileNot(panelBg, c.order * 2 + c.row) : look.tile(c.order * 2 + c.row);
    return (
      <g key={i} transform={`translate(${f2(c.x)} ${f2(c.y)})`}>
        {ghostK > 0.01 && (
          <g transform={`scale(${f2((S * 0.8 * ghostK) / 100)}) translate(-50 -50)`}>
            <path d={SHAPES.squircle} fill={blank} />
          </g>
        )}
        {pop > 0 && (
          <g transform={`rotate(${f2(rest + nudge + (1 - p) * 70)}) scale(${f2(scale * pop * (1 + sq) * (1 - shrink))},${f2(scale * pop * (1 - sq) * (1 - shrink))}) translate(-50 -50)`}>
            <MatShape d={look.shape(c.order + c.row)} fill={bg} look={look} viewScale={scale} dotPx={8} />
          </g>
        )}
      </g>
    );
  });

  // 眼睛:蹦到最新亮的那格
  const litNow = lit.reduce((n, _, i) => (t >= lightAt(i) ? i + 1 : n), 0);
  const curI = Math.max(0, litNow - 1);
  const cur = lit[curI];
  const prev = lit[Math.max(0, curI - 1)];
  const eyesAtOn = cur && params.showEyes !== false && litNow > 0;
  const hopP = cur ? prog(t, lightAt(curI), lightAt(curI) + 0.12) : 1;
  const eyeSize = S * 0.22;
  const eyeX = cur ? lerp(prev.x, cur.x, eOut(hopP)) : 0;
  const eyeY = cur ? lerp(prev.y, cur.y, eOut(hopP)) - Math.sin(hopP * Math.PI) * S * 0.4 : 0;

  const count = Math.round(total * (lit.length ? litNow / lit.length : 1));
  const shown = t >= doneAt ? totalText : count;
  const totalFs = onBoard ? fs * 1.28 : fs * 1.5;
  const totalIn = eBack(prog(t, onBoard ? 0.26 : doneAt - 0.5, onBoard ? 0.46 : doneAt - 0.28));
  const thud = t > doneAt ? ring(t - doneAt, 24, 8) * 0.14 : 0;
  const titleSize0 = fs * 0.86;
  const [totalBg, totalFg] = onBoard ? look.tileNot(panelBg, 1) : look.tile(1);
  const noteIn = eBack(prog(t, doneAt + 0.1, doneAt + 0.34));
  const titleIn = eBack(prog(t, 0.12, 0.34));
  const totalW = textUnits(`${totalText}${totalUnit}`) * totalFs + totalFs * 0.8;

  const labels = !dense && labelsAt.map(({ i, x, y, align }) => {
    const label = data[i].label;
    if (!label) return null;
    const labIn = eBack(prog(t, 0.2 + i * 0.03, 0.38 + i * 0.03));
    // 花园里每根的标签只有一列宽,放不下就缩小,不和邻居叠在一起
    const lf = align === "center" ? Math.max(18, Math.min(labelFs, (colW - 4) / (textUnits(label) + 1.1))) : labelFs;
    return (
      <div
        key={i}
        className={onBoard ? "zy-big" : "zy-crew"}
        style={{
          position: "absolute", margin: 0, top: y, fontSize: lf, whiteSpace: "nowrap", lineHeight: 1.12,
          color: onBoard ? look.panelInk : undefined, padding: onBoard ? 0 : "0.18em 0.5em",
          ...(align === "right" ? { right: stage.w - x } : { left: x }),
          translate: align === "center" ? "-50% 0" : undefined,
          transform: `scale(${f2(labIn * (1 - out))})`, transformOrigin: align === "right" ? "100% 50%" : "50% 0",
        }}
      >
        {label}
      </div>
    );
  });

  // 长条版的标签贴在每项格子下面:放不下隔着显示,第一个、最后一个、现在亮到的一定有
  const stripLabels = (() => {
    if (layout !== "strip") return null;
    const f = Math.max(22, Math.min(32, S * 0.3)) * (vertical ? 1.14 : 1);
    const lastLit = lit.filter((_, o) => t >= lightAt(o)).length - 1;
    const curCell = cells.find((c) => c.lit && c.order === lastLit);
    const cur = curCell ? curCell.row : 0;
    const groups = data.map((d, i) => {
      const own = cells.filter((c) => c.row === i);
      const first = own[0];
      const sameRow = own.filter((c) => c.y === first?.y);
      if (!first || !d.label) return null;
      return { i, x: (sameRow[0].x + sameRow[sameRow.length - 1].x) / 2, y: first.y + S / 2 + 4, w: (textUnits(d.label) + 1.1) * f, row: Math.round(first.y) };
    }).filter((g): g is NonNullable<typeof g> => !!g);
    const xs = pickLabels(groups, [0, data.length - 1, cur], stage.w);
    return groups.map((g) => {
      const x = xs.get(g.i);
      if (x === undefined) return null;
      const labIn = eBack(prog(t, 0.2 + g.i * 0.02, 0.38 + g.i * 0.02));
      const isCur = g.i === cur && t < doneAt;
      return (
        <div key={g.i} className="zy-crew" style={{ position: "absolute", margin: 0, left: x, top: g.y, translate: "-50% 0", fontSize: f, whiteSpace: "nowrap", lineHeight: 1.12, padding: "0.18em 0.5em", zIndex: isCur ? 3 : 2, transform: `scale(${f2(labIn * (1 - out))})` }}>
          {data[g.i].label}
        </div>
      );
    });
  })();

  // 总数牌放哪:板上在右上角,花园和长条在上方一角
  const outerTop = layout === "garden"
    ? Math.min(...cells.map((c) => c.y)) - S * 0.5 - totalFs * 1.4 - 16
    : box.y - totalFs * 1.34 - 16;
  // 标题和总数排一行放不下时,标题单独放到上面,折行,不和总数叠
  const headRoom = box.w - (showTotal ? totalW : 0) - 70;
  const titleFits = textUnits(title) * titleSize0 <= headRoom;
  const titleSize = titleFits ? titleSize0 : Math.max(30, titleSize0 * 0.8);
  const titleOut: CSSProperties = titleFits ? {} : { ...wrapStyle(Math.min(stage.w - 80, Math.max(box.w, 420))), left: Math.max(40, Math.min(box.x, stage.w - 40 - Math.max(box.w, 420))), top: "auto", bottom: stage.h - (onBoard ? box.y : outerTop) + 10, padding: "0.26em 0.66em", color: undefined, zIndex: 4 };
  const totalPos = onBoard
    ? { left: box.x + box.w - totalW - 22, top: box.y + (headH - totalFs * 1.3) / 2 }
    : { left: onRight || layout === "strip" ? box.x + box.w - totalW : box.x, top: outerTop };
  const headTitle = onBoard
    ? { left: box.x + 26, top: box.y + (headH - titleSize * 1.5) / 2 }
    : { left: layout === "strip" || !onRight ? box.x : box.x, top: outerTop + (totalFs * 1.34 - titleSize * 1.5) / 2 - (layout !== "strip" && showTotal && box.w < totalW + textUnits(title) * titleSize + 60 ? totalFs * 1.3 : 0) };

  return (
    <ZyStage look={look} lands={f2(doneAt)}>
      <ZyClip look={look}>
        {onBoard && (
          <div
            className="zy-panel zy-surface"
            data-drag-x="textDX"
            data-drag-y="textDY"
            style={{
              left: box.x, top: box.y, width: box.w, height: box.h, background: panelBg, borderRadius: 34, transformOrigin: "50% 100%", opacity: boardIn > 0 ? 1 : 0,
              transform: `translateY(${f2(out * stage.h)}px) rotate(${f2(-1 * look.tilt + look.jit(0, 7) * 1.6)}deg) scale(${f2(boardIn)})`,
            }}
          >
            {[0.2, 0.8].map((f) => (
              <span key={f} className="zy-td-ring" style={{ left: `${f * 100}%`, background: look.line }} />
            ))}
          </div>
        )}
        <svg
          className="zy-arrow zy-mat"
          viewBox={`0 0 ${stage.w} ${stage.h}`}
          aria-hidden
          style={{
            opacity: baseIn > 0 ? 1 : 0,
            transformOrigin: `${f2(box.x + box.w / 2)}px ${f2(box.y + box.h)}px`,
            transform: onBoard ? `translateY(${f2(out * stage.h)}px) rotate(${f2(-1 * look.tilt + look.jit(0, 7) * 1.6)}deg) scale(${f2(boardIn)})` : undefined,
          }}
        >
          {layout === "garden" && (
            <path
              d={`M${f2(box.x)} ${f2(box.y + box.h + 6)}H${f2(lerp(box.x, box.x + box.w, eOut(prog(t, 0.02, 0.3))))}`}
              stroke={look.panel} strokeWidth={14} strokeLinecap="round" fill="none" opacity={1 - out}
            />
          )}
          {shapes}
        </svg>
        <div
          style={{
            position: "absolute", inset: 0,
            transformOrigin: `${f2(box.x + box.w / 2)}px ${f2(box.y + box.h)}px`,
            transform: onBoard ? `translateY(${f2(out * stage.h)}px) rotate(${f2(-1 * look.tilt + look.jit(0, 7) * 1.6)}deg) scale(${f2(boardIn)})` : undefined,
          }}
        >
          {labels}
          {stripLabels}
          {eyesAtOn && (
            <span className="zy-ns-eyes" style={{ left: eyeX - eyeSize * 1.21, top: eyeY - eyeSize * 0.58, opacity: 1 - out }}>
              <Eyes lid={Math.max(t > doneAt ? 0.1 : 0, blinkAt(t, doneAt + 0.6, 2.2))} gx={0.12} gy={t > doneAt ? -0.1 : 0.05} style={{ fontSize: eyeSize }} />
            </span>
          )}
          {showTotal && (
            <div
              className="zy-panel zy-surface zy-big"
              data-drag-x="textDX"
              data-drag-y="textDY"
              style={{
                left: totalPos.left, top: totalPos.top, width: totalW, height: totalFs * 1.34, fontSize: totalFs, background: totalBg, color: totalFg, borderRadius: totalFs * 0.3, whiteSpace: "nowrap",
                opacity: totalIn > 0 ? 1 : 0, zIndex: 3,
                transform: `rotate(${f2(2.5 * look.tilt + look.jit(1, 7) * 3)}deg) scale(${f2((totalIn + thud) * (1 - out))},${f2((totalIn - thud) * (1 - out))})`,
              }}
            >
              {shown}{totalUnit}
            </div>
          )}
          {title && (
            <div
              className={onBoard && titleFits ? "zy-big" : "zy-crew"}
              style={{
                position: "absolute", margin: 0, left: headTitle.left, top: headTitle.top, fontSize: titleSize, whiteSpace: "nowrap", color: onBoard && titleFits ? look.panelInk : undefined,
                padding: onBoard ? 0 : "0.26em 0.66em", lineHeight: 1.3, ...titleOut, opacity: titleIn > 0 ? 1 : 0, transformOrigin: "0 50%",
                transform: `rotate(${f2(onBoard ? 0 : -1.5 * look.tilt)}deg) scale(${f2(titleIn * (1 - out))})`,
              }}
            >
              {title}
            </div>
          )}
          {note && (
            <div
              className="zy-crew"
              style={{
                position: "absolute", margin: 0, left: onBoard ? box.x + 26 : box.x, top: onBoard ? box.y + box.h - titleSize * 0.5 : (layout === "garden" ? box.y + box.h + labelFs * 2.2 : outerTop - titleSize * 1.5), fontSize: Math.max(28, titleSize * 0.76), padding: "0.26em 0.66em", ...wrapStyle(Math.min(stage.w - box.x - 40, 900)),
                opacity: noteIn > 0 ? 1 : 0, transformOrigin: "0 50%", zIndex: 3,
                transform: `rotate(${f2(1.6 * look.tilt + look.jit(2, 7) * 2)}deg) scale(${f2(noteIn * (1 - out))})`,
              }}
            >
              {note}
            </div>
          )}
        </div>
      </ZyClip>
    </ZyStage>
  );
}

export const zyTrendDaysDef: EffectDef<ZyTrendDaysParams> = {
  id: "zy-trend-days",
  addedAt: "2026-11-01",
  name: "ZyTrendDays",
  description: "打卡长形状 · 日历格一格格亮,亮的时候变成不同的小形状,一双眼睛跟着蹦到最新那格",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "trend",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "第一周,3|第二周,5|第三周,6|第四周,7",
    title: "",
    unit: "",
    note: "",
    layout: "board",
    side: "right",
    titleSize: 100,
    columns: 7,
    fill: 1.9,
    cellSize: 96,
    showTotal: true,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyTrendDaysParams,
  controls: [
    { key: "items", label: "内容(标签,亮几格。| 隔开;超过 8 项就一项一格)", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "unit", label: "总数的单位(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "长什么样", type: "select",
      options: [{ label: "一块日历板", value: "board" }, { label: "一根根往上长的花园", value: "garden" }, { label: "贴底一长条", value: "strip" }],
    },
    {
      key: "side", label: "放在哪边(长条版没有)", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    { key: "titleSize", label: "字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "columns", label: "每行几格(花园版是每根最高几格)", type: "range", min: 3, max: 14, step: 1, unit: "格" },
    { key: "fill", label: "亮完全部要几秒", type: "range", min: 0.5, max: 6, step: 0.1, unit: "s" },
    { key: "cellSize", label: "格子大小上限", type: "range", min: 40, max: 180, step: 1, unit: "px" },
    { key: "showTotal", label: "显示总数牌", type: "toggle" },
    { key: "showEyes", label: "蹦来蹦去的眼睛", type: "toggle" },
    ...moveControls("text", "整块"),
  ],
  Component: ZyTrendDays,
};

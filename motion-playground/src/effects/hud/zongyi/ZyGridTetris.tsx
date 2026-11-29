import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, Eyes, f2, fitLines, wrapStyle, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, parseRows, prand, prog, ring, safeZone, sizeControl, sizeOf, textUnits, useLook, useZyClock,
  type ZyLook, type ZyLookParams, ZyStage, foldRows } from "./kit";

export interface ZyGridTetrisParams extends ZyLookParams {
  /** 要点,说明(| 隔开,超过 9 条的并进最后一条) */
  items: string;
  title: string;
  note: string;
  /** 人一侧一口竖井 / 贴底一条横井 / 人两边各一口 */
  layout: "side" | "floor" | "both";
  side: "left" | "right";
  titleSize: number;
  itemSize: number;
  /** 格子多大(px),越小块的形状越碎 */
  cell: number;
  /** 一格格往下走 / 直接砸下来 */
  fall: "step" | "hard";
  /** 块上的格子线 */
  showCells: boolean;
  /** 最后一块补缺口的眼睛块 */
  showEyes: boolean;
  /** 落一块隔几秒,0 = 按卡长自动 */
  stepGap: number;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

type Rect = { x: number; y: number; w: number; h: number };
type Slot = { kind: "title" | "item" | "eyes"; point: string; sub: string; weight: number };
type Piece = Slot & { well: number; cells: [number, number][]; path: string; lines: string; box: Rect; bbox: Rect; cw: number; ch: number; bottom: number };

/** 按字数切矩形:长的方向先切,切口按字数分。grid 单位 */
function partition(r: Rect, list: number[], weightOf: (i: number) => number, pxW: number, pxH: number, out: Map<number, Rect>) {
  if (list.length === 1) { out.set(list[0], r); return; }
  const total = list.reduce((n, i) => n + weightOf(i), 0);
  let acc = 0, mid = 1;
  for (let k = 0; k < list.length - 1; k++) {
    acc += weightOf(list[k]);
    mid = k + 1;
    if (acc >= total / 2) break;
  }
  const a = list.slice(0, mid), b = list.slice(mid);
  const wa = a.reduce((n, i) => n + weightOf(i), 0);
  const can = (span: number) => span >= list.length * 2;
  // 字横着读,块偏宽才好排:高度够才横着切
  const stack = can(r.h) && (r.h * pxH >= r.w * pxW * 0.62 || !can(r.w));
  const span = stack ? r.h : r.w;
  const minUnit = can(span) ? 2 : 1;
  const cut = Math.max(a.length * minUnit, Math.min(span - b.length * minUnit, Math.round((span * wa) / total)));
  if (stack) {
    partition({ x: r.x, y: r.y, w: r.w, h: cut }, a, weightOf, pxW, pxH, out);
    partition({ x: r.x, y: r.y + cut, w: r.w, h: r.h - cut }, b, weightOf, pxW, pxH, out);
  } else {
    partition({ x: r.x, y: r.y, w: cut, h: r.h }, a, weightOf, pxW, pxH, out);
    partition({ x: r.x + cut, y: r.y, w: r.w - cut, h: r.h }, b, weightOf, pxW, pxH, out);
  }
}

/** 一组格子的外轮廓,拐角倒圆。px 单位,相对 bbox 左上 */
function outline(cells: [number, number][], cw: number, ch: number, ox: number, oy: number, radius: number) {
  const own = new Set(cells.map(([c, r]) => `${c},${r}`));
  const has = (c: number, r: number) => own.has(`${c},${r}`);
  const next = new Map<string, [number, number]>();
  const add = (x0: number, y0: number, x1: number, y1: number) => next.set(`${x0},${y0}`, [x1, y1]);
  cells.forEach(([c, r]) => {
    if (!has(c, r - 1)) add(c, r, c + 1, r);
    if (!has(c + 1, r)) add(c + 1, r, c + 1, r + 1);
    if (!has(c, r + 1)) add(c + 1, r + 1, c, r + 1);
    if (!has(c - 1, r)) add(c, r + 1, c, r);
  });
  const startKey = next.keys().next().value as string;
  const [sx, sy] = startKey.split(",").map(Number);
  const loop: [number, number][] = [[sx, sy]];
  let cur = next.get(startKey)!;
  while (!(cur[0] === sx && cur[1] === sy) && loop.length < 200) {
    loop.push(cur);
    cur = next.get(`${cur[0]},${cur[1]}`)!;
  }
  const n = loop.length;
  const corners = loop.filter((p, i) => {
    const a = loop[(i + n - 1) % n], b = loop[(i + 1) % n];
    return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1]));
  }).map(([x, y]) => ({ x: (x - ox) * cw, y: (y - oy) * ch }));
  const m = corners.length;
  return corners.map((v, i) => {
    const p = corners[(i + m - 1) % m], q = corners[(i + 1) % m];
    const dp = Math.hypot(p.x - v.x, p.y - v.y), dq = Math.hypot(q.x - v.x, q.y - v.y);
    const rr = Math.min(radius, dp / 2, dq / 2);
    const a = { x: v.x + ((p.x - v.x) / dp) * rr, y: v.y + ((p.y - v.y) / dp) * rr };
    const b = { x: v.x + ((q.x - v.x) / dq) * rr, y: v.y + ((q.y - v.y) / dq) * rr };
    return `${i ? "L" : "M"}${f2(a.x)} ${f2(a.y)}Q${f2(v.x)} ${f2(v.y)} ${f2(b.x)} ${f2(b.y)}`;
  }).join("") + "Z";
}

/** 把一口井切成互相咬合的块:先切矩形,相邻两块之间让一个角出去,块就成了 L、T、Z */
function packWell(well: number, px: Rect, cellPx: number, slots: Slot[], seed: number): Piece[] {
  const n = slots.length;
  // 块多的时候格子要够分:每块至少约 5 格
  const cell = Math.min(cellPx, Math.sqrt((px.w * px.h) / (n * 5)));
  const cols = Math.max(2, Math.round(px.w / cell));
  const rows = Math.max(2, Math.round(px.h / cell));
  const cw = px.w / cols, ch = px.h / rows;
  const rects = new Map<number, Rect>();
  const eyesAt = slots.findIndex((s) => s.kind === "eyes");
  const headAt = slots.findIndex((s) => s.kind === "title");
  const tall = px.h >= px.w * 0.9;
  const rest = slots.map((_, i) => i).filter((i) => i !== eyesAt && i !== headAt);
  let body: Rect = { x: 0, y: 0, w: cols, h: rows };
  if (eyesAt >= 0 || headAt >= 0) {
    // 头部:标题加眼睛块。没标题时第一条要点和眼睛并排
    const head = headAt >= 0 ? headAt : (rest.length > 1 ? rest.shift()! : -1);
    if (tall) {
      const bandH = Math.min(rows - 2 * Math.max(1, rest.length) > 0 ? 2 : 1, rows);
      const eyeW = eyesAt >= 0 ? (head >= 0 ? Math.min(2, cols - 1) : cols) : 0;
      if (eyesAt >= 0) rects.set(eyesAt, { x: cols - eyeW, y: 0, w: eyeW, h: bandH });
      if (head >= 0) rects.set(head, { x: 0, y: 0, w: cols - eyeW, h: bandH });
      body = { x: 0, y: bandH, w: cols, h: rows - bandH };
    } else {
      const bandW = Math.min(Math.max(3, Math.round(cols * 0.26)), cols - Math.max(1, rest.length));
      const eyeH = eyesAt >= 0 ? (head >= 0 ? Math.max(1, Math.round(rows * 0.34)) : rows) : 0;
      if (eyesAt >= 0) rects.set(eyesAt, { x: 0, y: 0, w: bandW, h: eyeH });
      if (head >= 0) rects.set(head, { x: 0, y: eyeH, w: bandW, h: rows - eyeH });
      body = { x: bandW, y: 0, w: cols - bandW, h: rows };
    }
  }
  if (rest.length) partition(body, rest, (i) => slots[i].weight, cw, ch, rects);

  // 每个格子归谁
  const owner = new Map<string, number>();
  rects.forEach((r, i) => {
    for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) owner.set(`${x},${y}`, i);
  });
  // 相邻的两块:让一个角出去,咬合起来
  const lost = new Set<number>();
  const give = (loser: number, gainer: number, c: number, r: number) => {
    const rect = rects.get(loser)!;
    if (lost.has(loser) || loser === eyesAt || gainer === eyesAt || rect.w * rect.h < 6 || rect.w < 2 || rect.h < 2) return false;
    if (owner.get(`${c},${r}`) !== loser) return false;
    owner.set(`${c},${r}`, gainer);
    lost.add(loser);
    return true;
  };
  let pair = 0;
  rects.forEach((a, i) => rects.forEach((b, j) => {
    if (i === j) return;
    const flip = prand(seed + 7, pair) > 0.5;
    if (a.y + a.h === b.y) {
      const o0 = Math.max(a.x, b.x), o1 = Math.min(a.x + a.w, b.x + b.w);
      if (o1 - o0 < 2) return;
      pair++;
      const corners: [number, number][] = [[b.x, b.y], [b.x + b.w - 1, b.y]];
      const pick = corners[flip ? 1 : 0];
      if (pick[0] >= o0 && pick[0] < o1 && give(j, i, pick[0], pick[1])) return;
      const other = corners[flip ? 0 : 1];
      if (other[0] >= o0 && other[0] < o1) give(j, i, other[0], other[1]);
    } else if (a.x + a.w === b.x) {
      const o0 = Math.max(a.y, b.y), o1 = Math.min(a.y + a.h, b.y + b.h);
      if (o1 - o0 < 2) return;
      pair++;
      const corners: [number, number][] = [[b.x, b.y + b.h - 1], [a.x + a.w - 1, a.y]];
      // 左块让右上角给右块,或右块让左下角给左块,两种都能从上往下落进去
      if (flip) { if (a.y >= o0 && !give(i, j, corners[1][0], corners[1][1])) give(j, i, corners[0][0], corners[0][1]); }
      else if (b.y + b.h - 1 < o1 && !give(j, i, corners[0][0], corners[0][1])) give(i, j, corners[1][0], corners[1][1]);
    }
  }));

  return slots.map((s, i) => {
    const cells = [...owner.entries()].filter(([, o]) => o === i).map(([k]) => k.split(",").map(Number) as [number, number]);
    const own = new Set(cells.map(([c, r]) => `${c},${r}`));
    const minC = Math.min(...cells.map((c) => c[0])), minR = Math.min(...cells.map((c) => c[1]));
    const maxC = Math.max(...cells.map((c) => c[0])), maxR = Math.max(...cells.map((c) => c[1]));
    // 块里最大的矩形放字
    let best = { c: minC, r: minR, w: 1, h: 1, score: 0 };
    for (let c = minC; c <= maxC; c++) for (let r = minR; r <= maxR; r++) {
      for (let w = 1; c + w - 1 <= maxC; w++) for (let h = 1; r + h - 1 <= maxR; h++) {
        let ok = true;
        for (let x = c; x < c + w && ok; x++) for (let y = r; y < r + h && ok; y++) ok = own.has(`${x},${y}`);
        if (!ok) continue;
        const pxw = w * cw, pxh = h * ch;
        const score = pxw * pxh * (pxw >= pxh * 0.8 ? 1.15 : pxw < pxh * 0.6 ? 0.55 : 1);
        if (score > best.score) best = { c, r, w, h, score };
      }
    }
    const lines = cells.flatMap(([c, r]) => [
      ...(own.has(`${c + 1},${r}`) ? [`M${f2((c + 1 - minC) * cw)} ${f2((r - minR) * ch)}V${f2((r + 1 - minR) * ch)}`] : []),
      ...(own.has(`${c},${r + 1}`) ? [`M${f2((c - minC) * cw)} ${f2((r + 1 - minR) * ch)}H${f2((c + 1 - minC) * cw)}`] : []),
    ]).join("");
    return {
      ...s, well, cells, cw, ch,
      path: outline(cells, cw, ch, minC, minR, Math.min(cw, ch) * 0.16),
      lines,
      box: { x: (best.c - minC) * cw, y: (best.r - minR) * ch, w: best.w * cw, h: best.h * ch },
      bbox: { x: px.x + minC * cw, y: px.y + minR * ch, w: (maxC - minC + 1) * cw, h: (maxR - minR + 1) * ch },
      bottom: maxR,
    };
  });
}

/** 落地顺序:下面先落,保证每一块都能直着落进自己的位置 */
function dropOrder(pieces: Piece[]) {
  const under = (x: Piece, y: Piece) => x.well === y.well && x.cells.some(([c, r]) => y.cells.some(([c2, r2]) => c === c2 && r > r2));
  const left = pieces.map((_, i) => i).filter((i) => pieces[i].kind !== "eyes");
  const order: number[] = [];
  let flip = 0;
  while (left.length) {
    const ready = left.filter((i) => !left.some((j) => j !== i && under(pieces[j], pieces[i])));
    const pool = ready.length ? ready : left;
    // 两口井轮着落
    const wells = pool.filter((i) => pieces[i].well === flip % 2);
    const from = wells.length ? wells : pool;
    const pick = from.reduce((b, i) => (pieces[i].bottom > pieces[b].bottom ? i : b), from[0]);
    order.push(pick);
    left.splice(left.indexOf(pick), 1);
    flip++;
  }
  pieces.forEach((p, i) => { if (p.kind === "eyes") order.push(i); });
  return order;
}

/** 相邻的块颜色不一样 */
function colorize(pieces: Piece[], look: ZyLook) {
  const touch = (a: Piece, b: Piece) => a.well === b.well && a.cells.some(([c, r]) => b.cells.some(([c2, r2]) => Math.abs(c - c2) + Math.abs(r - r2) === 1));
  const out: string[][] = [];
  pieces.forEach((p, i) => {
    const used = new Set<string>();
    pieces.forEach((q, j) => { if (j < i && touch(p, q)) used.add(out[j][0].toLowerCase()); });
    let pick = look.tile(i);
    for (let k = 0; k < 8 && used.has(pick[0].toLowerCase()); k++) pick = look.tile(i + k + 1);
    out.push(pick);
  });
  return out;
}

/**
 * 拼块落位:要点块切成互相咬合的 L、T、Z,一块接一块一格格落进人一侧的井里,严丝合缝。
 * 最后落下来的是眼睛块,正好补上缺口,一道光从上扫到下,像俄罗斯方块消行。
 */
function ZyGridTetris({ params, playToken }: EffectProps<ZyGridTetrisParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const rows = foldRows(parseRows(params.items).filter((r) => r[0]), 9);
  if (!rows.length) return null;
  const layout = params.layout ?? "side";
  const onRight = params.side !== "left";
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();
  const showEyes = params.showEyes !== false;
  const titleK = sizeOf(1, params.titleSize);
  const itemK = sizeOf(1, params.itemSize);
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const noteRoom = note ? 72 : 0;

  // 井:都在人脸安全区外面
  const col = onRight ? safe.side.right : safe.side.left;
  const wells: Rect[] = vertical
    ? layout === "both"
      ? [{ x: 60, y: 1080 + noteRoom, w: 462, h: 580 - noteRoom }, { x: 558, y: 1080 + noteRoom, w: 462, h: 580 - noteRoom }]
      : layout === "floor"
        ? [{ x: 60, y: 1260, w: 960, h: 400 }]
        : [{ x: 60, y: 1080 + noteRoom, w: 960, h: 580 - noteRoom }]
    : layout === "both"
      ? [{ x: safe.side.left.x0, y: 260 + noteRoom, w: safe.side.left.x1 - safe.side.left.x0, h: 780 - noteRoom }, { x: safe.side.right.x0, y: 260, w: safe.side.right.x1 - safe.side.right.x0, h: 780 }]
      : layout === "floor"
        ? [{ x: 64, y: 724, w: 1792, h: 316 }]
        : [{ x: col.x0, y: 40 + noteRoom, w: col.x1 - col.x0, h: 1000 - noteRoom }];

  // 条数少时井矮一点、坐在底上,不把两三个字撑成一整面墙
  if (!vertical && layout !== "floor") {
    const perWell = (rows.length + (title ? 1 : 0) + (showEyes ? 1 : 0)) / wells.length;
    wells.forEach((w) => {
      const h = Math.min(w.h, 170 + perWell * 190);
      w.y += w.h - h;
      w.h = h;
    });
  }

  const toSlot = (r: string[]): Slot => ({
    kind: "item", point: r[0], sub: r.slice(1).join(","),
    weight: 1 + Math.min(2.2, (textUnits(r[0]) + textUnits(r.slice(1).join("")) * 0.45) / 7),
  });
  const items = rows.map(toSlot);
  const titleSlot: Slot | null = title ? { kind: "title", point: title, sub: "", weight: 1.6 } : null;
  const eyesSlot: Slot | null = showEyes ? { kind: "eyes", point: "", sub: "", weight: 0.4 } : null;
  const cellPx = Number(params.cell) || 100;
  const seed = look.seed;
  const pieces: Piece[] = wells.length === 2
    ? [
        ...packWell(0, wells[0], cellPx, [...(titleSlot ? [titleSlot] : []), ...items.slice(0, Math.ceil(items.length / 2))], seed),
        ...packWell(1, wells[1], cellPx, [...(eyesSlot ? [eyesSlot] : []), ...items.slice(Math.ceil(items.length / 2))], seed + 3),
      ]
    : packWell(0, wells[0], cellPx, [...(titleSlot ? [titleSlot] : []), ...(eyesSlot ? [eyesSlot] : []), ...items], seed);
  const colors = colorize(pieces, look);
  const order = dropOrder(pieces);
  const rank = new Map(order.map((p, i) => [p, i]));

  // 时间:一块块落,落完留时间读
  const manual = Number(params.stepGap) || 0;
  const leaveDur = 0.5;
  const fallDur = 0.36;
  const auto = Number.isFinite(D) ? Math.max(0.14, Math.min(0.42, ((D - leaveDur - 0.9) * 0.6) / pieces.length)) : 0.3;
  const gap = manual > 0 ? manual : auto;
  const impactOf = (i: number) => 0.1 + rank.get(i)! * gap + fallDur;
  const lastImpact = 0.1 + (pieces.length - 1) * gap + fallDur;
  const leave = leaveOf(leaveDur);
  const stepFall = params.fall !== "hard";

  // 消行的光:从井顶扫到井底
  const sweep = prog(t, lastImpact + 0.04, lastImpact + 0.5);
  const lands = pieces.map((_, i) => f2(impactOf(i))).join(",");

  return (
    <ZyStage look={look} lands={lands}>
      {wells.map((w, wi) => (
        <div
          key={wi}
          className="zy-gt-well"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{ left: w.x + dx, top: w.y + dy, width: w.w, height: w.h }}
        >
          {pieces.map((p, i) => {
            if (p.well !== wi) return null;
            const impact = impactOf(i);
            const at = impact - fallDur;
            if (t < at) return null;
            const local = { x: p.bbox.x - w.x, y: p.bbox.y - w.y, w: p.bbox.w, h: p.bbox.h };
            const dist = local.y + local.h + 12;
            const fp = prog(t, at, impact);
            const steps = Math.max(3, Math.min(6, Math.round(dist / p.ch / 2)));
            const fallK = stepFall ? (fp >= 1 ? 1 : Math.floor(fp * steps) / steps) : eIn(fp);
            let y = -(1 - fallK) * dist;
            const tau = t - impact;
            const squash = tau > 0 ? ring(tau, 24, 11) * 0.09 : 0;
            // 后面落下来的块把它震一下
            for (let k = 0; k < pieces.length; k++) {
              const d = t - impactOf(k);
              if (k !== i && d > 0 && d < 0.7 && pieces[k].well === wi) y += ring(d, 26, 11) * 5 * Math.exp(-Math.abs(rank.get(k)! - rank.get(i)!) * 0.45);
            }
            const row = (p.bbox.y - w.y + p.bbox.h / 2) / w.h;
            const flash = Math.max(0, 1 - Math.abs(sweep * 1.5 - 0.25 - row * 1) * 3.2) * (sweep > 0 && sweep < 1 ? 1 : 0);
            const clearPop = 1 + flash * 0.035;
            // 退场:下面的块先掉
            const out = eIn(prog(leave, (1 - row) * 0.55, 1));
            y += out * (stage.h - p.bbox.y + 60);
            const [bg, fg] = colors[i];
            const box = p.box;
            const pad = Math.min(box.w, box.h) * 0.11 + 4;
            const inW = box.w - pad * 2, inH = box.h - pad * 2;
            const sub = p.sub;
            const pointH = sub ? inH * 0.4 : inH;
            const fit = p.kind === "eyes" ? null : fitLines(p.point, inW * 0.97, pointH, (p.kind === "title" ? 118 : 104) * titleK, 22, Math.min(3, Math.ceil(textUnits(p.point) / 3)));
            const subFit = sub ? fitLines(sub, inW * 0.97, inH * 0.54, 50 * itemK, 16, Math.min(6, Math.ceil(textUnits(sub) / 2))) : null;
            const eyeFs = Math.min(p.bbox.w / 2.9, p.bbox.h / 1.5);
            const glance = prog(t, impact + 0.1, impact + 0.3);
            return (
              <div
                key={i}
                className="zy-gt-piece"
                style={{
                  left: local.x, top: local.y, width: local.w, height: local.h, color: fg,
                  transform: `translateY(${f2(y)}px) scale(${f2((1 + squash) * clearPop)},${f2((1 - squash) * clearPop)})`,
                  transformOrigin: `50% 100%`,
                  zIndex: 10 + rank.get(i)!,
                }}
              >
                <svg className="zy-mat" width={local.w} height={local.h} viewBox={`0 0 ${f2(local.w)} ${f2(local.h)}`} aria-hidden>
                  <MatShape d={p.path} fill={bg} look={look} viewScale={1} />
                  {params.showCells !== false && <path d={p.lines} stroke="currentColor" strokeOpacity={0.13} strokeWidth={2} fill="none" />}
                  {flash > 0 && <path d={p.path} fill="#ffffff" fillOpacity={f2(flash * 0.8)} />}
                </svg>
                {p.kind === "eyes" ? (
                  <div className="zy-gt-box" style={{ left: 0, top: 0, width: local.w, height: local.h, alignItems: "center" }}>
                    <Eyes
                      lid={Math.max(0.3 * glance, 1 - glance, blinkAt(t, impact + 0.8, 1.7))}
                      gx={(wells.length === 2 ? -1 : onRight ? -1 : 1) * (vertical ? 0.1 : 0.26) * glance}
                      gy={(vertical ? -0.24 : -0.04) * glance}
                      style={{ fontSize: eyeFs }}
                    />
                  </div>
                ) : (
                  <div className="zy-gt-box" style={{ left: box.x + pad, top: box.y + pad, width: inW, height: inH }}>
                    <div className="zy-big" style={{ fontSize: fit!.fs, lineHeight: 1.12 }}>
                      {fit!.lines.map((l, li) => <div key={li} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
                    </div>
                    {subFit && (
                      <div className="zy-big" style={{ fontSize: subFit.fs, fontWeight: 700, lineHeight: 1.22, marginTop: "0.34em", opacity: 0.84 }}>
                        {subFit.lines.map((l, li) => <div key={li} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
      {note && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", left: wells[0].x + dx, bottom: stage.h - (wells[0].y + dy - 12), fontSize: 38, margin: 0, ...wrapStyle(Math.max(320, stage.w - wells[0].x - dx - 50)),
            padding: "0.28em 0.7em", transformOrigin: "0 100%",
            transform: `rotate(${f2(-2 + look.jit(0) * 2)}deg) scale(${f2((t < 0.1 ? 0 : eBack(prog(t, 0.1, 0.36))) * (1 - eIn(leave)))})`,
          }}
        >
          {note}
        </div>
      )}
    </ZyStage>
  );
}

export const zyGridTetrisDef: EffectDef<ZyGridTetrisParams> = {
  id: "zy-grid-tetris",
  // 这张卡的块是自己画的专属外形,通用「块的形状」和「歪斜程度」接不上,面板收起
  hideControls: ["shapeSet", "tilt"],
  addedAt: "2026-11-01",
  name: "ZyGridTetris",
  description: "拼块落位 · 叠加版,要点块切成互相咬合的异形,一格格落进人一侧的井里拼满,最后落下眼睛块补上缺口,一道光扫过;也能贴底或人两边各一口井",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "points",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "省时间,不用从头学|省钱,按需付费|好上手,照着做就行|能复用,下次直接套",
    title: "",
    note: "",
    layout: "side",
    side: "right",
    titleSize: 100,
    itemSize: 100,
    cell: 100,
    fall: "step",
    showCells: true,
    showEyes: true,
    stepGap: 0,
    ...moveDefaults("text"),
  } as ZyGridTetrisParams,
  controls: [
    { key: "items", label: "要点(要点,说明;| 隔开,超过 9 条的并进最后一条)", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "怎么摆", type: "select",
      options: [{ label: "人一侧一口井", value: "side" }, { label: "贴底一条横井", value: "floor" }, { label: "两口井分开摆", value: "both" }],
    },
    {
      key: "side", label: "放人的哪边", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    sizeControl("titleSize", "要点字号"),
    sizeControl("itemSize", "说明字号"),
    { key: "cell", label: "格子大小(越小块越碎)", type: "range", min: 60, max: 180, step: 2, unit: "px" },
    {
      key: "fall", label: "怎么落", type: "select",
      options: [{ label: "一格格往下走", value: "step" }, { label: "直接砸下来", value: "hard" }],
    },
    { key: "showCells", label: "块上的格子线", type: "toggle" },
    { key: "showEyes", label: "最后的眼睛块", type: "toggle" },
    { key: "stepGap", label: "落一块隔几秒(0 = 按卡长自动)", type: "range", min: 0, max: 1.5, step: 0.05, unit: "秒" },
    ...moveControls("text", "整块"),
  ],
  Component: ZyGridTetris,
};

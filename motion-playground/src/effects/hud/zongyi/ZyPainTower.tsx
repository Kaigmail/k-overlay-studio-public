import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eOut, Eyes, f2, fitFs, fitLines, clampCx, wrapStyle, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, moveControls, moveDefaults, parseRows, prog, ring, safeZone, textUnits, useLook, useZyClock,
  ZyClip, type ZyLookParams, ZyStage,
  sizeOf, foldRows } from "./kit";

export interface ZyPainTowerParams extends ZyLookParams {
  /** 痛点,| 隔开,超过 8 条的并进最后一条 */
  items: string;
  /** 塌了之后站出来的一句话(新说法) */
  text: string;
  note: string;
  /** 人一侧的高塔 / 人两边各一摞 / 贴底叠罗汉 */
  layout: "tower" | "twin" | "pyramid";
  side: "left" | "right";
  titleSize: number;
  /** 晃多厉害 */
  sway: number;
  /** 最后一块放上去要不要塌 */
  collapse: boolean;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

type Block = { text: string; i: number; stack: number; level: number; x: number; y: number; w: number; h: number; fs: number; rx: number; ry: number; rr: number };

/** 金字塔每层几块,从底往上:上窄下宽 */
function pyramidRows(n: number) {
  const rows: number[] = [];
  let left = n;
  for (let k = 1; left > 0; k++) {
    const take = left - k > 0 && left - k < k + 1 ? left : Math.min(k, left);
    rows.push(take);
    left -= take;
  }
  return rows.reverse();
}

/** 痛点叠罗汉:一块块放上去越垒越高越晃,放上最后一块,整摞塌成一地,字还看得清 */
function ZyPainTower({ params, playToken }: EffectProps<ZyPainTowerParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const pains = foldRows(parseRows(params.items).filter((r) => r[0]), 8).map((r) => r[0]);
  if (!pains.length) return null;
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const layout = params.layout ?? "tower";
  const onRight = params.side !== "left";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const fs0 = sizeOf(96, params.titleSize) * (vertical ? 1.1 : 1);
  const swayK = Number(params.sway) || 1;
  const n = pains.length;
  const floor = (vertical ? 1660 : 1046) + dy;
  const top = vertical ? safe.band.bottom.y0 + 10 : layout === "pyramid" ? safe.band.bottom.y0 : 56;
  const sideCol = onRight ? safe.side.right : safe.side.left;

  // 摆放:每一块算好塔里的位置和塌完之后在地上的位置
  const areas: { cx: number; room: number; ax: number; bx: number; ids: number[] }[] = [];
  if (layout === "twin") {
    const l = vertical ? { cx: 280, room: 480, ax: 40, bx: 530 } : { cx: (safe.side.left.x0 + safe.side.left.x1) / 2, room: safe.side.left.x1 - safe.side.left.x0, ax: 40, bx: 760 };
    const r = vertical ? { cx: 800, room: 480, ax: 550, bx: 1040 } : { cx: (safe.side.right.x0 + safe.side.right.x1) / 2, room: safe.side.right.x1 - safe.side.right.x0, ax: 1160, bx: 1880 };
    areas.push({ ...l, ids: [] }, { ...r, ids: [] });
    pains.forEach((_, i) => areas[i % 2].ids.push(i));
  } else if (layout === "pyramid") {
    areas.push({ cx: stage.w / 2, room: vertical ? 980 : 1240, ax: vertical ? 40 : 240, bx: vertical ? 1040 : 1680, ids: pains.map((_, i) => i) });
  } else {
    const c = vertical ? { cx: onRight ? 730 : 350, room: 620, ax: 40, bx: 1040 } : { cx: (sideCol.x0 + sideCol.x1) / 2, room: sideCol.x1 - sideCol.x0, ax: onRight ? 900 : 40, bx: onRight ? 1880 : 1020 };
    areas.push({ ...c, ids: pains.map((_, i) => i) });
  }

  const blocks: Block[] = [];
  areas.forEach((a, stack) => {
    const cx = a.cx + dx;
    if (layout === "pyramid") {
      const sizes = pyramidRows(n);
      const hAll = floor - top;
      const rowH = Math.min(fs0 * 1.5, hAll / sizes.length);
      let at = 0;
      sizes.forEach((count, level) => {
        const texts = pains.slice(at, at + count);
        const fsRow = Math.min(rowH / 1.5, ...texts.map((s) => fitFs(s, (a.room - 10 * count) / count, fs0, 26)));
        const ws = texts.map((s) => (textUnits(s) + 1) * fsRow);
        const total = ws.reduce((m, w) => m + w + 8, -8);
        let x = cx - total / 2;
        texts.forEach((text, j) => {
          blocks.push({ text, i: at + j, stack, level, x: x + ws[j] / 2, y: floor - rowH * (level + 0.5), w: ws[j], h: rowH - 6, fs: fsRow, rx: 0, ry: 0, rr: 0 });
          x += ws[j] + 8;
        });
        at += count;
      });
    } else {
      const m = a.ids.length;
      const rowH = Math.min(fs0 * 1.5, (floor - top) / Math.max(m, 1));
      a.ids.forEach((i, level) => {
        const text = pains[i];
        const fs = Math.min(rowH / 1.5, fitFs(text, a.room - 20, fs0, 26));
        const w = Math.max((textUnits(text) + 1) * fs, Math.min(a.room - 20, fs * 5) * [1, 0.82, 0.92, 0.76, 0.86, 0.7, 0.8, 0.66][level % 8]);
        const wob = ([-14, 18, -8, 22, -20, 10, -24, 16][level % 8] * (0.4 + Math.max(0, look.tilt) * 0.6) + look.jit(i, 2) * 16) * (level === 0 ? 0 : 1);
        blocks.push({ text, i, stack, level, x: cx + wob, y: floor - rowH * (level + 0.5), w, h: rowH - 4, fs, rx: 0, ry: 0, rr: 0 });
      });
    }
    // 地上的位置:从下往上铺,一层放不下就铺第二层,块之间匀开
    const own = blocks.filter((b) => b.stack === stack).sort((p, q) => p.i - q.i);
    const span = a.bx - a.ax;
    let layer = 0;
    let idx = 0;
    while (idx < own.length) {
      const row: Block[] = [];
      let used = 0;
      while (idx < own.length && (row.length === 0 || used + own[idx].w * 0.96 <= span)) {
        used += own[idx].w * 0.96;
        row.push(own[idx]);
        idx += 1;
      }
      const gap = row.length > 1 ? Math.min(46, (span - used) / (row.length - 1)) : 0;
      const whole = used + gap * (row.length - 1);
      let x = (a.ax + a.bx) / 2 + dx - whole / 2;
      row.forEach((b, j) => {
        const hh = b.h;
        b.rx = x + (b.w * 0.96) / 2 + look.jit(b.i, 4) * 8;
        b.ry = floor - hh / 2 - layer * hh * 0.94 - (layer ? 6 : 0);
        b.rr = ((j + layer) % 2 ? 1 : -1) * (layer ? 7 : 2.6) * (0.5 + Math.max(0, look.tilt) * 0.5) + look.jit(b.i, 5) * 5;
        x += b.w * 0.96 + gap;
      });
      layer += 1;
    }
  });
  const maxLevel = Math.max(1, ...blocks.map((b) => b.level));

  // 时间:放得完就行,长卡慢一点,好跟口播一条条念
  const gap = Math.max(0.26, Math.min(1.1, Number.isFinite(D) ? (D * 0.62 - 0.4) / n : 0.42));
  const landAt = (i: number) => 0.3 + i * gap;
  const lastLand = landAt(n - 1);
  const doCollapse = params.collapse !== false;
  const Tc = lastLand + 0.42;
  const fellAt = (b: Block) => Tc + (maxLevel - b.level) * 0.05 + look.jit(b.i, 7) * 0.02;
  const falling = doCollapse && t >= Tc;
  const out = eIn(leaveOf(0.3));

  // 晃:放上去的块越多越晃,每落一块猛一抖
  const landed = pains.reduce((m, _, i) => m + (t >= landAt(i) ? 1 : 0), 0);
  const amp = swayK * 74 * Math.pow(landed / n, 1.7);
  const swayBase = amp * Math.sin(t * 5.2 + look.jit(0) * 3);
  let jolt = 0;
  pains.forEach((_, i) => { jolt += ring(t - landAt(i), 17, 4.4) * (10 + i * 7) * swayK * (i % 2 ? 1 : -1); });
  const toppleDir = layout === "tower" ? (onRight ? 1 : -1) : 1;
  const lean = doCollapse ? eIn(prog(t, lastLand + 0.1, Tc)) * 90 * toppleDir : 0;
  const shear = (level: number) => Math.pow(level / maxLevel, 1.5) * (swayBase + jolt + lean);
  const firstHit = Tc + 0.3;
  const shake = doCollapse && t > firstHit ? Math.exp(-(t - firstHit) * 8) * Math.sin((t - firstHit) * 44) * 16 : 0;

  const topOf = (stack: number) => {
    let best = -1;
    blocks.forEach((b) => { if (b.stack === stack && t >= landAt(b.i)) best = Math.max(best, b.i); });
    return best;
  };
  const ridden = areas.map((_, s) => topOf(s));
  const showEyes = params.showEyes !== false;
  const line = (params.text ?? "").trim();
  const note = (params.note ?? "").trim();
  const rubbleTop = Math.min(...blocks.map((b) => b.ry - b.h / 2 - (showEyes ? b.fs * 0.42 : 0)));
  const lineAt = (doCollapse ? Tc + 0.72 : lastLand + 0.4);
  const lineRoom = rubbleTop - (vertical ? safe.band.bottom.y0 : safe.band.bottom.y0 - 20) - 14;
  // 横版两摞:一句话放两摞中间的空当
  const twinH = layout === "twin" && !vertical;
  // 横版一摞 / 金字塔:堆在人身体两侧或脚下,一句话放在堆上面的侧栏里(放在下巴以下的横条里会压到堆)
  const sideLine = !vertical && (layout === "tower" || layout === "pyramid");
  const sideRoom = layout === "tower" ? areas[0].room : sideCol.x1 - sideCol.x0;
  const lineBoxW = twinH ? 400 : sideLine ? sideRoom : vertical ? 900 : 880;
  const lineFs0 = !line ? 0 : twinH ? fitFs(line, 400, fs0, 34) : sideLine ? fitFs(line, sideRoom, fs0 * 1.1, 34) : Math.max(40, Math.min(fitFs(line, vertical ? 900 : 880, fs0 * 1.3, 40), lineRoom / 1.62));
  // 一行放不下就折行,不出画
  const lineFit = line ? fitLines(line, lineBoxW * 0.94, Math.max(120, (twinH ? 340 : sideLine ? rubbleTop - 110 : Math.max(lineRoom, 150))), Math.max(lineFs0, 40), 30, 6) : null;
  const lineFs = lineFit ? (textUnits(line) * lineFs0 <= lineBoxW * 0.94 ? lineFs0 : lineFit.fs) : 0;
  const lineRows = lineFit ? (textUnits(line) * lineFs0 <= lineBoxW * 0.94 ? [line] : lineFit.lines) : [];
  const lineW = lineRows.length ? (Math.max(...lineRows.map((l) => textUnits(l))) + 1) * lineFs : 0;
  const lineH = lineRows.length * lineFs * 1.14 + lineFs * 0.42;
  const lineTop = twinH ? floor - lineH - 30 : sideLine ? Math.max(note ? 150 : 40, rubbleTop - lineH - lineFs * 0.3) : Math.max(vertical ? safe.band.bottom.y0 : safe.band.bottom.y0 - 20, rubbleTop - lineH - lineFs * 0.3);
  const lineIn = eBack(prog(t, lineAt, lineAt + 0.28));
  const noteAt = lineAt + (line ? 0.16 : 0);
  const noteIn = eBack(prog(t, noteAt, noteAt + 0.26));
  const areaCx = (sideLine ? (layout === "tower" ? areas[0].cx : (sideCol.x0 + sideCol.x1) / 2) : (areas[0].ax + areas[areas.length - 1].bx) / 2) + dx;
  const lands = [...pains.map((_, i) => f2(landAt(i))), ...(doCollapse ? [f2(firstHit)] : [])].join(",");
  const fromAbove = layout !== "pyramid" && !vertical;

  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translateY(${f2(shake)}px)` }}>
          {[...blocks].sort((p, q) => p.i - q.i).map((b) => {
            const land = landAt(b.i);
            const enter = land - 0.24;
            if (t < enter) return null;
            const [bg, fg] = look.tile(b.i);
            const tauL = t - land;
            let x: number, y: number, rot: number, sq: number;
            if (!falling || t < fellAt(b)) {
              const sh = shear(b.level);
              const p = eIn(prog(t, enter, land));
              const edge = b.x < stage.w / 2 ? -b.w : stage.w + b.w;
              const baseRot = (b.i % 2 ? 1 : -1) * 1.1 * look.tilt + look.jit(b.i, 3) * 1.8 + (sh / Math.max(1, floor - b.y)) * 50;
              if (fromAbove) {
                x = b.x + sh;
                y = lerp(-b.h, b.y, p);
              } else {
                const ek = eOut(prog(t, enter, land));
                x = lerp(edge, b.x, ek) + sh;
                y = b.y - Math.sin(prog(t, enter, land) * Math.PI) * 140 * (land > t ? 1 : 0);
              }
              rot = baseRot;
              sq = tauL > 0 ? ring(tauL, 24, 9) * 0.2 : 0;
            } else {
              const dur = 0.28 + 0.2 * Math.sqrt(Math.max(0, b.ry - b.y) / 600);
              const s = fellAt(b);
              const k = prog(t, s, s + dur);
              const start = b.x + shear(b.level);
              x = lerp(start, b.rx, eOut(k));
              y = lerp(b.y, b.ry, k * k);
              const r0 = (shear(b.level) / Math.max(1, floor - b.y)) * 50;
              rot = lerp(r0, b.rr, k) + Math.sin(k * Math.PI) * toppleDir * (b.i % 2 ? -1 : 1) * (26 + look.jit(b.i, 8) * 16);
              const tauF = t - (s + dur);
              if (tauF > 0) y -= Math.abs(Math.sin(tauF * 12)) * Math.exp(-tauF * 7) * 22;
              sq = tauF > 0 ? ring(tauF, 26, 10) * 0.2 : 0;
            }
            const eyesHere = showEyes && ridden[b.stack] === b.i;
            const eyeFs = Math.max(24, b.fs * 0.42);
            const scared = !falling || t < fellAt(b) + 0.5;
            const lid = scared ? 0 : Math.max(0.2, blinkAt(t, Tc + 1.3, 2.3));
            const gazeX = scared ? Math.sign(swayBase + jolt + lean) * 0.13 : (b.rx < stage.w / 2 ? 0.16 : -0.16);
            return (
              <div key={b.i} style={{ position: "absolute", left: x, top: y + out * stage.h, width: 0, height: 0, zIndex: b.i + 1, transform: `rotate(${f2(rot)}deg) scale(${f2(1 + sq)},${f2(1 - sq)})` }}>
                <div
                  className="zy-panel zy-surface zy-big"
                  data-drag-x="textDX"
                  data-drag-y="textDY"
                  style={{ left: -b.w / 2, top: -b.h / 2, width: b.w, height: b.h, fontSize: b.fs, background: bg, color: fg, borderRadius: Math.min(b.fs * 0.3, b.h * 0.3), whiteSpace: "nowrap" }}
                >
                  {b.text}
                </div>
                {eyesHere && (
                  <span className="zy-ns-eyes" style={{ left: -eyeFs * 1.21, top: -b.h / 2 - eyeFs * 0.86 }}>
                    <Eyes lid={lid} gx={gazeX} gy={scared ? 0.14 : 0.04} style={{ fontSize: eyeFs }} />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </ZyClip>
      {line && lineIn > 0 && (
        <div
          className="zy-panel zy-surface zy-big"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{
            left: clampCx(areaCx, lineW, stage.w), top: lineTop, width: lineW, height: lineH, marginLeft: -lineW / 2, fontSize: lineFs, lineHeight: 1.14, background: look.panel, color: look.panelInk, borderRadius: lineFs * 0.3, whiteSpace: "nowrap", zIndex: 20,
            transform: `rotate(${f2(-1.8 * look.tilt + look.jit(9) * 2.5)}deg) scale(${f2(lineIn * (1 - out))})`,
          }}
        >
          {lineRows.map((l, li) => <div key={li}>{l}</div>)}
        </div>
      )}
      {note && noteIn > 0 && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", margin: 0, zIndex: 21, left: clampCx(areaCx, Math.min(textUnits(note) * Math.max(26, fs0 * 0.42) + 40, sideRoom), stage.w), top: line ? lineTop + (twinH || sideLine ? -Math.max(26, fs0 * 0.42) * (textUnits(note) * Math.max(26, fs0 * 0.42) > sideRoom ? 2.8 : 1.6) : lineH + 10) : Math.max(40, rubbleTop - 70), fontSize: Math.max(26, fs0 * 0.42), translate: "-50% 0", padding: "0.24em 0.62em", ...wrapStyle(vertical ? stage.w - 120 : sideRoom),
            transform: `rotate(${f2(1.5 * look.tilt + look.jit(10) * 2)}deg) scale(${f2(noteIn * (1 - out))})`,
          }}
        >
          {note}
        </div>
      )}
    </ZyStage>
  );
}

export const zyPainTowerDef: EffectDef<ZyPainTowerParams> = {
  id: "zy-pain-tower",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyPainTower",
  description: "痛点叠罗汉 · 痛点块一块块放上去越垒越高越晃,眼睛骑在最顶上发慌,最后一块放上去整摞塌成一地",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "flip",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "没时间|没灵感|没人看|没收入|想放弃",
    text: "",
    note: "",
    layout: "tower",
    side: "right",
    titleSize: 100,
    sway: 1,
    collapse: true,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyPainTowerParams,
  controls: [
    { key: "items", label: "痛点(| 隔开,超过 8 条的并进最后一条,先写的在最底下)", type: "text" },
    { key: "text", label: "塌了之后站出来的一句话(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "怎么叠", type: "select",
      options: [{ label: "人一侧一座高塔", value: "tower" }, { label: "人两边各一摞", value: "twin" }, { label: "贴底叠罗汉,上窄下宽", value: "pyramid" }],
    },
    {
      key: "side", label: "高塔放哪边", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    { key: "titleSize", label: "字号(放不下会缩)", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "sway", label: "晃多厉害", type: "range", min: 0.2, max: 2.5, step: 0.1, unit: "倍" },
    { key: "collapse", label: "最后一块放上去就塌", type: "toggle" },
    { key: "showEyes", label: "顶上的眼睛", type: "toggle" },
    ...moveControls("text", "整摞"),
  ],
  Component: ZyPainTower,
};

import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eInOut, eOut, Eyes, f2, fitFs, fitLines, fitTime, wrapStyle, INK, lerp, textUnits, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, parseRows, prog, ring, rrect, safeZone, sizeControl, sizeOf, useLook, useZyClock,
  ZyClip, type ZyLookParams, ZyStage, foldRows } from "./kit";

export interface ZyTimeTrainParams extends ZyLookParams {
  /** 时间,事件,说明。| 隔开,超过 6 节的并进最后一节 */
  items: string;
  title: string;
  note: string;
  /** 贴底整列 / 一个站台一次看一站 / 人一侧竖着爬 */
  layout: "rail" | "station" | "climb";
  side: "left" | "right";
  titleSize: number;
  itemSize: number;
  /** 每站隔几秒,0 = 按卡长自动 */
  stepGap: number;
  /** 进站晃多猛 */
  jolt: number;
  showSmoke: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const Wheel = ({ x, y, r, a, hub }: { x: number; y: number; r: number; a: number; hub: string }) => (
  <g transform={`translate(${f2(x)} ${f2(y)}) rotate(${f2(a)})`}>
    <circle r={r} fill={INK} />
    <circle r={r * 0.46} fill={hub} />
    <rect x={-r * 0.1} y={-r * 0.86} width={r * 0.2} height={r * 0.5} fill={hub} />
  </g>
);

const deFit = (s: string, room: number, h: number, max: number) => fitLines(s, room - max * 0.9, h, max, 20, 2);

/** 小火车进站:车头在前,每到一站多露出一节车厢,这节弹一下、站牌冒出来;刹车时整列一节节撞过去 */
function ZyTimeTrain({ params, playToken }: EffectProps<ZyTimeTrainParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const rows = foldRows(parseRows(params.items), 6).map((r) => ({ year: r[0] ?? "", event: r[1] ?? "", desc: r[2] ?? "" }));
  if (!rows.length) return null;
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const layout = params.layout ?? "rail";
  const onRight = params.side !== "left";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const n = rows.length;
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();
  const jolt = Number(params.jolt) || 1;
  const showSmoke = params.showSmoke !== false;
  const titleK = sizeOf(1, params.titleSize);
  const itemK = sizeOf(1, params.itemSize);

  // 时间:每站到站时刻
  const manual = Number(params.stepGap) || 0;
  const gap = manual > 0 ? manual : Math.max(0.6, Math.min(2, Number.isFinite(D) ? (D * 0.74 - 1.1) / Math.max(1, n - 1) : 0.9));
  const arriveAt = (k: number) => 1.0 + k * gap;
  const lands = rows.map((_, i) => f2(arriveAt(i))).join(",");
  const out = eIn(leaveOf(0.6));
  const mv = Math.min(0.6, gap * 0.72);
  /** 已经开过的站数(带小数,走在路上时是小数) */
  const stops = (() => {
    if (t < arriveAt(0)) return -1 + eOut(prog(t, 0, arriveAt(0)));
    let s = 0;
    for (let k = 1; k < n; k++) s += eInOut(prog(t, arriveAt(k) - mv, arriveAt(k)));
    return s;
  })();
  const arrived = rows.filter((_, i) => t >= arriveAt(i)).length;
  const curK = Math.max(0, arrived - 1);
  const allDone = arriveAt(n - 1) + 0.3;
  const lid = Math.max(0.06, blinkAt(t, 1.2, 2.1));

  const sideLayout = layout === "climb";
  const station = layout === "station";
  const col = onRight ? safe.side.right : safe.side.left;

  // ---- 竖着爬 ----
  if (sideLayout) {
    const top = vertical ? safe.band.bottom.y0 + 6 : title ? 96 : 40;
    const bot = vertical ? 1660 : 1050;
    const railX = vertical ? (onRight ? stage.w - 170 : 170) : onRight ? col.x0 + 92 : col.x1 - 92;
    const carW = vertical ? 200 : 170;
    const locoH = Math.min(150, (bot - top) * 0.2);
    const pitch = (bot - top - locoH) / n;
    const carH = pitch - 12;
    const yearMax = Math.min(carH * 0.52, 58 * titleK);
    const textSign = onRight === vertical ? -1 : 1; // 字朝人那边还是朝外:竖版朝里,横版朝外
    const fx = (railX + (textSign * carW) / 2 + textSign * 24);
    const room = vertical ? railX - carW / 2 - 24 - 50 : Math.max(200, (onRight ? stage.w - 50 - fx : fx - 50));
    const start = stops < 0 ? -stops * (bot - top + 300) : 0;
    const offs = (stops >= 0 ? (n - 1 - stops) * pitch : (n - 1) * pitch) + start + (vertical ? out * 900 : -out * (bot + 400));
    const railY0 = top - 10;
    const railIn = eOut(prog(t, 0, 0.45));
    const ties = Math.floor((bot - railY0) / 54);
    return (
      <ZyStage look={look} lands={lands}>
        <ZyClip look={look}>
          <div style={{ position: "absolute", inset: 0, transform: `translate(${f2(dx)}px,${f2(dy)}px)` }}>
            <svg className="zy-arrow" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden style={{ left: 0, top: 0, width: stage.w, height: stage.h, opacity: 1 - out }}>
              {Array.from({ length: ties }, (_, i) => {
                const y = bot - 54 * i;
                return prog(railIn, i / ties - 0.1, i / ties) > 0 ? <rect key={i} x={railX - carW * 0.62} y={y} width={carW * 1.24} height={13} rx={6} fill="var(--zy-line)" /> : null;
              })}
            </svg>
            {[...rows.map((_, i) => i)].reverse().map((i) => {
              const y0 = top + locoH + pitch * i + offs;
              const jog = ring(t - arriveAt(curK) - i * 0.03, 20, 7) * 8 * jolt;
              const hop = t > arriveAt(i) ? Math.abs(Math.sin((t - arriveAt(i)) * 12)) * Math.exp(-(t - arriveAt(i)) * 6) * 16 * jolt : 0;
              const [bg, fg] = look.tile(i);
              const yr = fitTime(rows[i].year, carW * 0.86, carH * 0.84, yearMax, 18, 3);
              const signIn = eBack(prog(t, arriveAt(i), arriveAt(i) + 0.26));
              const evMax = Math.min(pitch * 0.42, 50 * itemK * (vertical ? 1.2 : 1));
              const evFit = fitLines(rows[i].event || rows[i].year, room - evMax * 0.92, rows[i].desc ? pitch * 0.6 : pitch * 0.94, evMax, 22, 3);
              const ev = evFit.fs;
              return (
                <div key={i}>
                  <div className="zy-panel zy-surface zy-big" data-drag-x="textDX" data-drag-y="textDY" style={{ left: railX - carW / 2 + hop * (i % 2 ? 1 : -1) * 0.5, top: y0 + 6 + jog, width: carW, height: carH, background: bg, color: fg, borderRadius: 20, fontSize: yr.fs, lineHeight: 1.12, textAlign: "center", transform: `rotate(${f2(look.jit(i, 3) * 1.4)}deg)` }}>
                    {yr.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
                  </div>
                  {rows[i].event && signIn > 0 && (
                    <div className="zy-big" data-drag-x="textDX" data-drag-y="textDY" style={{ position: "absolute", pointerEvents: "auto", cursor: "move", left: textSign > 0 ? fx : undefined, right: textSign < 0 ? stage.w - fx : undefined, top: y0 + 6 + carH / 2 + jog, translate: "0 -50%", transformOrigin: textSign > 0 ? "0 50%" : "100% 50%", transform: `rotate(${f2(look.jit(i, 5) * 1.2)}deg) scale(${f2(signIn)})`, maxWidth: room, textAlign: textSign > 0 ? "left" : "right" }}>
                      <span style={{ display: "inline-block", padding: "0.16em 0.46em", borderRadius: "0.32em", background: "#fff", color: INK, fontSize: ev, lineHeight: 1.14 }}>{evFit.lines.map((l, j) => <span key={j} style={{ display: "block", whiteSpace: "nowrap" }}>{l}</span>)}</span>
                      {rows[i].desc && <div style={{ marginTop: "0.2em" }}><span style={{ display: "inline-block", padding: "0.12em 0.44em", borderRadius: "0.32em", background: INK, color: "#fff", fontSize: deFit(rows[i].desc, room, pitch * 0.34, ev * 0.62).fs, lineHeight: 1.14 }}>{deFit(rows[i].desc, room, pitch * 0.34, ev * 0.62).lines.map((l, j) => <span key={j} style={{ display: "block", whiteSpace: "nowrap" }}>{l}</span>)}</span></div>}
                    </div>
                  )}
                </div>
              );
            })}
            {/* 车头在最上 */}
            <div style={{ position: "absolute", left: railX - carW / 2, top: top + offs, width: carW, height: locoH - 2 }}>
              <svg className="zy-mat" width={carW} height={locoH} viewBox={`0 0 ${carW} ${locoH}`} aria-hidden style={{ position: "absolute", overflow: "visible" }}>
                <MatShape d={`M${carW * 0.14} ${locoH - 2}V${locoH * 0.34}A${carW * 0.36} ${locoH * 0.34} 0 0 1 ${carW * 0.86} ${locoH * 0.34}V${locoH - 2}Z`} fill={look.panel} look={look} viewScale={1} />
              </svg>
              <Eyes lid={lid} gy={-0.1} style={{ position: "absolute", left: "50%", top: locoH * 0.2, translate: "-50% 0", fontSize: locoH * 0.3 }} />
            </div>
          </div>
        </ZyClip>
        {(title || note) && (() => {
          // 标题小字和车头并排,落在字那一列
          const titleIn = eBack(prog(t, 0.08, 0.34));
          const noteIn = eBack(prog(t, allDone, allDone + 0.26));
          const ax = textSign > 0 ? { left: fx + dx } : { right: stage.w - fx - dx };
          const tf = fitFs(title, room, 46 * titleK, 26, 1.3);
          const nf = fitFs(note, room, 30 * itemK, 22, 1.2);
          const y0 = top + (title && note ? 2 : locoH * 0.2);
          return (
            <>
              {title && <div className="zy-crew" style={{ position: "absolute", margin: 0, ...ax, top: y0 + dy, fontSize: tf, padding: "0.22em 0.62em", ...wrapStyle(room), zIndex: 6, transformOrigin: textSign > 0 ? "0 50%" : "100% 50%", transform: `rotate(${f2(-1.4 * look.tilt + look.jit(9) * 2)}deg) scale(${f2(titleIn * (1 - out))})` }}>{title}</div>}
              {note && noteIn > 0 && <div className="zy-crew" style={{ position: "absolute", margin: 0, ...ax, top: y0 + (title ? tf * 1.6 * Math.ceil(textUnits(title) * tf / room) : 0) + dy, fontSize: nf, padding: "0.22em 0.56em", ...wrapStyle(room), zIndex: 6, transformOrigin: textSign > 0 ? "0 50%" : "100% 50%", transform: `rotate(${f2(1.4 * look.tilt + look.jit(10) * 2)}deg) scale(${f2(noteIn * (1 - out))})` }}>{note}</div>}
            </>
          );
        })()}
      </ZyStage>
    );
  }

  // ---- 贴底的车 ----
  const m = vertical ? 44 : 60;
  const railY = vertical ? 1652 : 1032;
  const carH = (vertical ? 150 : 142) * Math.min(1.2, Math.max(1, titleK * 0.9));
  const locoW = vertical ? 200 : 268;
  const avail = stage.w - m * 2 - locoW;
  const pitch = station ? (vertical ? 268 : 320) : Math.min(vertical ? 300 : 380, avail / n);
  const carW = pitch - 16;
  const wheelR = 23;
  const carTop = railY - wheelR * 1.7 - carH;
  const totalW = locoW + pitch * n;
  const x0 = station ? 0 : Math.max(m, (stage.w - totalW) / 2);
  // 站台位:车厢对着站牌停
  const boardX = station ? (vertical ? stage.w / 2 : onRight ? (col.x0 + col.x1) / 2 : (col.x0 + col.x1) / 2) : 0;
  const slotX = (i: number) => x0 + locoW + pitch * i + 8; // 第 i 节车厢左边(整列到位时)
  const travel = station
    ? (k: number) => boardX - carW / 2 - slotX(k)
    : (k: number) => (n - 1 - k) * pitch;
  const off0 = (() => {
    if (stops < 0) {
      // 从画外开到第一站
      const first = travel(0);
      return first + -stops * (stage.w + 200);
    }
    const a = Math.floor(stops);
    const b = Math.min(n - 1, a + 1);
    return lerp(travel(a), travel(b), stops - a);
  })();
  const off = off0 - out * (stage.w + totalW);
  const wheelA = -off * 1.6;
  const moving = stops < 0 || (arrived < n && t > arriveAt(curK) + gap - mv);
  const vibe = moving ? Math.sin(t * 46) * 1.6 : 0;
  // 刹车:从车头往后一节节撞
  const jogOf = (idx: number) => {
    let s = 0;
    rows.forEach((_, k) => {
      const tau = t - arriveAt(k) - idx * 0.035;
      if (tau > 0) s += Math.exp(-tau * 6.5) * Math.sin(tau * 20) * 11 * jolt;
    });
    return s;
  };
  const railIn = eOut(prog(t, 0, 0.42));
  const ties = Math.ceil(stage.w / 58);
  const smokes = showSmoke ? Array.from({ length: 6 }, (_, i) => {
    const period = moving ? 0.6 : 1.1;
    const phase = ((t + i * 0.2) % (period * 1.2)) / (period * 1.2);
    return { i, phase };
  }) : [];
  const locoX = x0 + off + jogOf(0);
  const yearMax = carH * 0.5 * Math.min(1.5, titleK);
  const eventFs = (vertical ? (n >= 5 ? 36 : 46) : 44) * itemK;

  // 贴车的小站牌:先量好,竖版放不下就隔一个抬高一层,高度让过下面那层
  const signW = vertical ? Math.min(pitch * 2 - 14, 420) : pitch - 10;
  const signs = rows.map((r) => {
    if (!r.event && !r.desc) return null;
    const long = textUnits(r.event) * 24 > (signW - 36) * 2;
    const ev = fitLines(r.event, signW - 36, eventFs * (long ? 4 : 2.5), eventFs, long ? 20 : 24, long ? 4 : 2);
    const de = r.desc ? fitLines(r.desc, signW - 36, eventFs * 3, eventFs * 0.66, 18, 5) : null;
    const unitsW = Math.max(...ev.lines.map((l) => textUnits(l) * ev.fs), ...(de ? de.lines.map((l) => textUnits(l) * de.fs) : [0]));
    const h = ev.fs * (ev.lines.length * 1.16 + 0.52) + (de ? de.fs * de.lines.length * 1.16 + ev.fs * 0.2 : 0);
    return { ev, de, w: Math.min(signW, unitsW + ev.fs * 1.1), h };
  });
  const stacked = vertical && signs.some((f) => f && f.w > pitch - 6);
  const lowH = Math.max(0, ...signs.filter((_, i) => i % 2 === 0).map((f) => (f ? f.h : 0)));

  // 站牌:站台版的大牌
  const cur = rows[curK];
  const flipT = t - arriveAt(curK);
  const flipK = arrived ? eBack(prog(flipT, 0, 0.24)) : 0;
  const boardW = station ? (vertical ? 860 : Math.min(col.x1 - col.x0, 560)) : 0;
  const boardH = station ? (vertical ? 330 : 280) : 0;
  const boardY = carTop - 48 - boardH;
  const boardIn = eBack(prog(t, 0.14, 0.46));
  const [boardBg, boardFg] = [look.panel, look.panelInk];
  const accent = look.tileNot(look.panel, curK);
  const yearFit = cur ? fitTime(cur.year, boardW * 0.76, boardH * 0.4, 92 * titleK * (vertical ? 1.1 : 1), 26, 2) : { lines: [] as string[], fs: 0 };
  const evFit = cur ? fitLines(cur.event, boardW - 60, boardH * 0.34, 56 * itemK * (vertical ? 1.1 : 1), 26, 2) : { lines: [], fs: 0 };

  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translate(${f2(dx)}px,${f2(dy)}px)` }}>
          {/* 铁轨 */}
          <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden style={{ left: 0, top: 0, width: stage.w, height: stage.h, opacity: 1 - out }}>
            {Array.from({ length: ties }, (_, i) => {
              const x = stage.w - i * 58 * railIn - 29;
              return <rect key={i} x={x - 8} y={railY - 2} width={16} height={26} rx={5} fill="var(--zy-line)" fillOpacity={0.7} />;
            })}
            <rect x={stage.w * (1 - railIn)} y={railY - 6} width={stage.w * railIn} height={12} rx={6} fill="var(--zy-line)" />
          </svg>
          {/* 站台版:大牌 */}
          {station && (
            <div style={{ position: "absolute", left: boardX - boardW / 2, top: boardY, width: boardW, height: boardH, transformOrigin: "50% 100%", transform: `scale(${f2(boardIn * (1 - out))}) rotate(${f2(ring(flipT, 18, 6) * 1.6 * jolt + look.jit(6) * 1.2)}deg)`, zIndex: 1 }}>
              {[0.2, 0.8].map((u) => <span key={u} style={{ position: "absolute", left: boardW * u - 7, top: boardH - 4, width: 14, height: 56, background: INK, borderRadius: 6 }} />)}
              <div className="zy-panel zy-surface zy-big" data-drag-x="textDX" data-drag-y="textDY" style={{ inset: 0, background: boardBg, color: boardFg, borderRadius: 30, padding: 24, gap: 8 }}>
                {title && <div style={{ fontSize: 34 * itemK, opacity: 0.86, whiteSpace: "nowrap" }}>{title}</div>}
                {cur && (
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, transformOrigin: "50% 50%", transform: `scaleY(${f2(Math.max(0, flipK))})` }}>
                    <span style={{ fontSize: yearFit.fs, padding: "0.04em 0.34em", borderRadius: "0.2em", background: accent[0], color: accent[1], lineHeight: 1.12, textAlign: "center" }}>{yearFit.lines.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</span>
                    {cur.event && <div style={{ fontSize: evFit.fs, lineHeight: 1.14 }}>{evFit.lines.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>}
                    {cur.desc && <div style={{ fontSize: Math.max(22, Math.min(evFit.fs * 0.6, fitFs(cur.desc, boardW - 70, 38, 22, 0.2))), opacity: 0.86, whiteSpace: "nowrap" }}>{cur.desc}</div>}
                  </div>
                )}
              </div>
            </div>
          )}
          {/* 车厢 */}
          {rows.map((r, i) => {
            const x = slotX(i) + off + jogOf(i + 1);
            if (x > stage.w + 60 || x + carW < -60) return null;
            const tau = t - arriveAt(i);
            const hop = tau > 0 ? Math.abs(Math.sin(tau * 11)) * Math.exp(-tau * 5) * 34 * jolt : 0;
            const sq = tau > 0 ? ring(tau, 24, 8) * 0.1 * jolt : 0;
            const [bg, fg] = look.tile(i);
            const yr = fitTime(r.year, carW * 0.84, carH * 0.74, yearMax, 18, 3);
            const hub = bg;
            return (
              <div key={i} style={{ position: "absolute", left: x, top: carTop - hop + vibe * (i % 2 ? 1 : -1), width: carW, height: carH + wheelR * 1.7, transformOrigin: "50% 100%", transform: `scale(${f2(1 + sq)},${f2(1 - sq)}) rotate(${f2(look.jit(i, 3) * 0.8 + (tau > 0 ? ring(tau, 16, 6) * 1.6 * jolt : 0))}deg)`, zIndex: 3 }}>
                <svg className="zy-mat" width={carW} height={carH + wheelR * 1.7} viewBox={`0 0 ${carW} ${carH + wheelR * 1.7}`} aria-hidden style={{ position: "absolute", overflow: "visible" }}>
                  <rect x={-20} y={carH * 0.62} width={22} height={11} fill={INK} rx={4} />
                  <Wheel x={carW * 0.22} y={carH + wheelR * 0.7} r={wheelR} a={wheelA} hub={hub} />
                  <Wheel x={carW * 0.78} y={carH + wheelR * 0.7} r={wheelR} a={wheelA} hub={hub} />
                  <MatShape d={rrect(0, 0, carW, carH, Math.min(26, carH * 0.2))} fill={bg} look={look} viewScale={1} />
                  <rect x={0} y={carH * 0.82} width={carW} height={carH * 0.08} fill={fg} fillOpacity={0.2} />
                </svg>
                <div className="zy-big" data-drag-x="textDX" data-drag-y="textDY" style={{ position: "absolute", left: 0, top: 0, width: carW, height: carH * 0.82, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", textAlign: "center", lineHeight: 1.1, color: fg, fontSize: yr.fs, pointerEvents: "auto", cursor: "move" }}>{yr.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>
              </div>
            );
          })}
          {/* 站牌:跟着车厢走 */}
          {!station && rows.map((_, i) => {
            const f = signs[i];
            if (!f) return null;
            const signIn = eBack(prog(t, arriveAt(i) + 0.04, arriveAt(i) + 0.3));
            if (signIn <= 0) return null;
            const stagger = stacked ? i % 2 : 0;
            const x = slotX(i) + off + jogOf(i + 1) + carW / 2;
            const finalX = slotX(i) + carW / 2;
            const shift = Math.max(f.w / 2 + 16 - finalX, Math.min(0, stage.w - 16 - f.w / 2 - finalX));
            const pole = 24 + stagger * (lowH + 10);
            return (
              <div key={i} style={{ position: "absolute", left: x, top: carTop - pole, width: 0, height: 0, transformOrigin: "0 0", transform: `scale(${f2(signIn)}) rotate(${f2((i % 2 ? 1 : -1) * 0.9 * look.tilt + look.jit(i, 5) * 1.5 + ring(t - arriveAt(i), 16, 5) * 3 * jolt)}deg)`, zIndex: stagger ? 1 : 2 }}>
                <span style={{ position: "absolute", left: -5, top: 0, width: 10, height: pole + 8, background: INK, borderRadius: 4 }} />
                <div className="zy-surface zy-big" data-drag-x="textDX" data-drag-y="textDY" style={{ position: "absolute", left: shift - f.w / 2, bottom: 0, width: f.w, display: "flex", flexDirection: "column", alignItems: "center", padding: "0.26em 0", borderRadius: "0.36em", background: "#fff", color: INK, fontSize: f.ev.fs, textAlign: "center", lineHeight: 1.16, pointerEvents: "auto", cursor: "move" }}>
                  {f.ev.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
                  {f.de && <div style={{ fontSize: f.de.fs, opacity: 0.66, marginTop: "0.2em", fontWeight: 700, lineHeight: 1.16 }}>{f.de.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>}
                </div>
              </div>
            );
          })}
          {/* 烟 */}
          {smokes.map(({ i, phase }) => {
            const size = (vertical ? 56 : 52) * (0.5 + phase * 1.1);
            const sx = locoX + locoW * 0.3 + phase * 70 + Math.sin(phase * 7 + i) * 10 + look.jit(i, 9) * 8;
            const sy = carTop - carH * 0.16 - phase * (vertical ? 140 : 100);
            if (sx < -60 || sx > stage.w + 60 || phase > 0.92) return null;
            return (
              <svg key={i} className="zy-mat" viewBox="0 0 100 100" aria-hidden style={{ position: "absolute", left: sx - size / 2, top: sy - size / 2, width: size, height: size, zIndex: 3, opacity: 1 - eIn(prog(phase, 0.66, 0.92)) }}>
                <MatShape d={look.shape(i)} fill="#ffffff" look={look} />
              </svg>
            );
          })}
          {/* 车头 */}
          <div style={{ position: "absolute", left: locoX, top: carTop - 44 + vibe, width: locoW, height: carH + 44 + wheelR * 1.7, zIndex: 4 }}>
            <svg className="zy-mat" width={locoW} height={carH + 44 + wheelR * 1.7} viewBox={`0 0 ${locoW} ${carH + 44 + wheelR * 1.7}`} aria-hidden style={{ position: "absolute", overflow: "visible" }}>
              {(() => {
                const H = carH + 44;
                const body = look.panel;
                const cab = look.tileNot(look.panel, 2)[0];
                return (
                  <>
                    <Wheel x={locoW * 0.28} y={H + wheelR * 0.7} r={wheelR * 1.1} a={wheelA} hub={body} />
                    <Wheel x={locoW * 0.72} y={H + wheelR * 0.7} r={wheelR * 1.1} a={wheelA} hub={body} />
                    <path d={`M${f2(-18)} ${f2(H + 6)}L${f2(locoW * 0.05)} ${f2(H - 28)}H${f2(locoW * 0.16)}V${f2(H + 6)}Z`} fill={INK} />
                    {/* 烟囱 */}
                    <MatShape d={rrect(locoW * 0.2, 0, locoW * 0.2, H * 0.34, 8)} fill={INK} look={look} viewScale={1} />
                    <MatShape d={rrect(locoW * 0.15, -4, locoW * 0.3, H * 0.1, 8)} fill={INK} look={look} viewScale={1} />
                    {/* 锅炉 */}
                    <MatShape d={rrect(0, H * 0.3, locoW * 0.72, H * 0.7, Math.min(H * 0.32, 44))} fill={body} look={look} viewScale={1} />
                    {/* 驾驶室 */}
                    <MatShape d={rrect(locoW * 0.6, H * 0.08, locoW * 0.4, H * 0.92, 18)} fill={cab} look={look} viewScale={1} />
                    <rect x={locoW * 0.68} y={H * 0.2} width={locoW * 0.24} height={H * 0.26} rx={8} fill="#fff" fillOpacity={0.86} />
                  </>
                );
              })()}
            </svg>
            <Eyes lid={lid} gx={-0.14} style={{ position: "absolute", left: locoW * 0.1, top: (carH + 44) * 0.44, fontSize: (carH + 44) * 0.18 }} />
          </div>
        </div>
      </ZyClip>
      {!station && <TrainChips title={title} note={note} look={look} x={stage.w / 2} topY={vertical ? safe.band.bottom.y0 : null} titleFs={46 * titleK} noteFs={30 * itemK} t={t} allDone={allDone} out={out} dx={dx} dy={dy} noteAt={null} stageW={stage.w} sideAnchor={!vertical} />}
      {station && note && <TrainChips title="" note={note} look={look} x={boardX} topY={boardY - 60} titleFs={0} noteFs={30 * itemK} t={t} allDone={allDone} out={out} dx={dx} dy={dy} noteAt={{ x: boardX, y: boardY - 60 }} stageW={stage.w} />}
    </ZyStage>
  );
}

/** 标题和小字两颗胶囊 */
function TrainChips({ title, note, look, x, topY, titleFs, noteFs, t, allDone, out, dx, dy, noteAt, stageW, sideAnchor }: {
  title: string; note: string; look: ReturnType<typeof useLook>; x: number; topY: number | null; titleFs: number; noteFs: number; t: number; allDone: number; out: number; dx: number; dy: number; noteAt: { x: number; y: number } | null; stageW: number; sideAnchor?: boolean;
}) {
  const titleIn = eBack(prog(t, 0.08, 0.34));
  const noteIn = eBack(prog(t, allDone, allDone + 0.26));
  // 横版贴底:标题放左肩,小字放右肩,都在人脸外
  const both = !!title && !!note;
  const longBoth = both && !sideAnchor && !noteAt && (textUnits(title) * titleFs > 440 || textUnits(note) * noteFs > 440);
  const titleX = sideAnchor ? 340 : both && !noteAt && !longBoth ? 300 : x;
  // 横版放得高一点,给车厢上的站牌留位置
  const titleTop = sideAnchor ? (textUnits(title) * titleFs > 560 ? 400 : 480) : topY ?? 0;
  const noteX = noteAt ? noteAt.x : sideAnchor ? stageW - 340 : both && !longBoth ? 780 : x;
  const noteTop = noteAt ? noteAt.y : sideAnchor ? (textUnits(note) * noteFs > 560 ? 400 : 480) : (topY ?? 0) + (longBoth ? Math.ceil((textUnits(title) * titleFs) / (stageW - 120)) * titleFs * 1.3 + 20 : both ? titleFs * 0.2 : 0);
  const wrap = wrapStyle(sideAnchor ? 576 : longBoth || !both ? stageW - 120 : 460);
  return (
    <>
      {title && (
        <div className="zy-crew" style={{ position: "absolute", margin: 0, left: titleX + dx, top: titleTop + dy, fontSize: titleFs, padding: "0.24em 0.62em", translate: "-50% 0", ...wrap, zIndex: 6, transform: `rotate(${f2(-1.4 * look.tilt + look.jit(9) * 2)}deg) scale(${f2(titleIn * (1 - out))})` }}>
          {title}
        </div>
      )}
      {note && noteIn > 0 && (
        <div className="zy-crew" style={{ position: "absolute", margin: 0, left: noteX + dx, top: noteTop + dy, fontSize: noteFs, padding: "0.22em 0.56em", translate: "-50% 0", ...wrap, zIndex: 6, transform: `rotate(${f2(1.4 * look.tilt + look.jit(10) * 2)}deg) scale(${f2(noteIn * (1 - out))})` }}>
          {note}
        </div>
      )}
    </>
  );
}

export const zyTimeTrainDef: EffectDef<ZyTimeTrainParams> = {
  id: "zy-time-train",
  addedAt: "2026-11-01",
  name: "ZyTimeTrain",
  description: "小火车进站 · 车厢写着年份,火车开进来每到一站多露一节,这节弹一下、站牌冒出来,走时整列开出画面;可以换成站台大牌一次看一站,或沿人一侧竖着爬",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "timeline",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "第一年,摸索|第二年,跑通|第三年,放大|今天,再出发",
    title: "",
    note: "",
    layout: "rail",
    side: "right",
    titleSize: 100,
    itemSize: 100,
    stepGap: 0,
    jolt: 1,
    showSmoke: true,
    ...moveDefaults("text"),
  } as ZyTimeTrainParams,
  controls: [
    { key: "items", label: "时间,事件,说明(| 隔开,超过 6 节的并进最后一节)", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "怎么开", type: "select",
      options: [{ label: "贴底整列进站", value: "rail" }, { label: "站台大牌,一次看一站", value: "station" }, { label: "沿人一侧竖着爬", value: "climb" }],
    },
    {
      key: "side", label: "站台 / 竖轨放哪边", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    sizeControl("titleSize", "年份字号"),
    sizeControl("itemSize", "站牌字号"),
    { key: "stepGap", label: "每站隔几秒(0 = 按卡长自动)", type: "range", min: 0, max: 4, step: 0.1, unit: "秒" },
    { key: "jolt", label: "进站晃多猛", type: "range", min: 0.2, max: 2.5, step: 0.1, unit: "倍" },
    { key: "showSmoke", label: "冒烟", type: "toggle" },
    ...moveControls("text", "整块"),
  ],
  Component: ZyTimeTrain,
};

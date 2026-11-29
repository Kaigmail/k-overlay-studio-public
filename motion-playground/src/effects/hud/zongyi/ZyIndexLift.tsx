import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eInOut, eOut, Eyes, f2, fitFs, fitLines, INK, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, parseRows, prog, ring, rrect, safeZone, sizeControl, sizeOf, textUnits, useLook, useZyClock,
  ZyClip, type ZyLookParams, ZyStage, foldRows, wrapStyle, clampCx } from "./kit";

export interface ZyIndexLiftParams extends ZyLookParams {
  /** 每层一章,| 隔开,超过 7 层的并进最后一层 */
  items: string;
  title: string;
  label: string;
  note: string;
  /** 现在到第几章,从 1 数,0 = 走到最后一章 */
  current: number;
  /** 人一侧的按钮面板 / 一条电梯井,轿厢上下跑 / 下巴下面一块老式指针盘 */
  layout: "panel" | "shaft" | "dial";
  side: "left" | "right";
  /** 灯往下走:第一章在最上面(默认电梯习惯:第一章在最下面,灯往上走) */
  goDown: boolean;
  titleSize: number;
  itemSize: number;
  /** 灯走一层几秒,0 = 按卡长自动 */
  stepGap: number;
  /** 到站的响字,空 = 只闪不写 */
  dingWord: string;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

/** 电梯楼层:章节是楼层按钮,灯一层层走,到当前章「叮」一下,按钮炸光、整块震一下 */
function ZyIndexLift({ params, playToken }: EffectProps<ZyIndexLiftParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const rows = foldRows(parseRows(params.items).filter((r) => r[0]), 7).map((r) => r[0]);
  if (!rows.length) return null;
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const layout = params.layout ?? "panel";
  const onRight = params.side !== "left";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const n = rows.length;
  const title = (params.title ?? "").trim();
  const label = (params.label ?? "").trim();
  const note = (params.note ?? "").trim();
  const showEyes = params.showEyes !== false;
  const goDown = params.goDown === true;
  const ding = (params.dingWord ?? "").trim();
  const titleK = sizeOf(1, params.titleSize);
  const itemK = sizeOf(1, params.itemSize);
  const col = onRight ? safe.side.right : safe.side.left;
  const curI = Math.max(0, Math.min(n - 1, (Math.round(Number(params.current) || 0) || n) - 1));

  // 时间:灯从第 1 章走到当前章
  const manual = Number(params.stepGap) || 0;
  const startAt = 0.62;
  const step = curI === 0 ? 0 : manual > 0 ? manual : Math.max(0.2, Math.min(0.72, Number.isFinite(D) ? (D * 0.5 - startAt) / curI : 0.4));
  const arrive = (i: number) => startAt + i * step;
  const dingAt = arrive(curI) + 0.08;
  const lands = f2(dingAt);
  const out = eIn(leaveOf(0.36));
  const inE = eBack(prog(t, 0.02, 0.34));
  const floorNow = (() => {
    let f = 0;
    for (let i = 1; i <= curI; i++) f += eInOut(prog(t, arrive(i) - step, arrive(i)));
    return f;
  })();
  const shown = Math.round(floorNow);
  const tau = t - dingAt;
  const dinged = tau >= 0;
  const shake = ring(tau, 26, 9) * 7;
  const lid = Math.max(0.07, blinkAt(t, dingAt + 0.5, 2.3));
  const noteIn = eBack(prog(t, dingAt + 0.2, dingAt + 0.46));
  const panel = look.panel;
  const panelInk = look.panelInk;
  const litTile = look.tileNot(panel, 0);
  const offFill = "#ffffff";

  /** 到站光圈 + 响字 */
  const Burst = ({ x, y, r, dir }: { x: number; y: number; r: number; dir: number }) => {
    if (!dinged || tau > 0.75) return null;
    const q = eOut(prog(tau, 0, 0.5));
    const fade = 1 - eIn(prog(tau, 0.4, 0.75));
    return (
      <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0, zIndex: 9 }}>
        <svg width="1" height="1" aria-hidden style={{ position: "absolute", overflow: "visible", opacity: fade }}>
          {Array.from({ length: 10 }, (_, k) => {
            const a = (k / 10) * Math.PI * 2 + look.jit(k, 6) * 0.3;
            const r0 = r * (1.1 + q * 0.5), r1 = r * (1.1 + q * 1.3);
            return <line key={k} x1={f2(Math.cos(a) * r0)} y1={f2(Math.sin(a) * r0)} x2={f2(Math.cos(a) * r1)} y2={f2(Math.sin(a) * r1)} className="zy-ray" />;
          })}
        </svg>
        {ding && (
          <div className="zy-big" style={{ position: "absolute", left: dir * (r * 1.3 + q * r * 0.4), top: -r * 1.4 - q * r * 0.6, translate: "-50% -50%", fontSize: r * 1.05, padding: "0.08em 0.3em", borderRadius: "0.3em", background: litTile[0], color: litTile[1], whiteSpace: "nowrap", opacity: fade, transform: `rotate(${f2(dir * 10 * look.tilt + look.jit(3) * 6)}deg) scale(${f2(eBack(prog(tau, 0, 0.2)))})` }}>
            {ding}
          </div>
        )}
      </div>
    );
  };

  // ---- 指针盘 ----
  if (layout === "dial") {
    const cx = stage.w / 2;
    const cy = vertical ? 1640 : 1046;
    const rx = vertical ? 470 : 860;
    const ry = vertical ? 480 : 300;
    const at = (u: number, k = 1) => ({ x: cx + Math.cos(lerp(Math.PI * 1.13, Math.PI * 1.87, u)) * rx * k, y: cy + Math.sin(lerp(Math.PI * 1.13, Math.PI * 1.87, u)) * ry * k });
    const u = n > 1 ? floorNow / (n - 1) : 0.5;
    const swing = dinged ? ring(tau, 18, 6) * 0.018 : 0;
    const tip = at(cl01(u + swing), 0.8);
    const R = Math.min(vertical ? 62 : 60, ((vertical ? 1000 : 1500) / n) * 0.3) * Math.max(0.8, Math.min(1.3, itemK));
    const arc = Array.from({ length: 49 }, (_, k) => { const p = at(k / 48, 1); return `${k ? "L" : "M"}${f2(p.x)} ${f2(p.y)}`; }).join("");
    const arcIn = eOut(prog(t, 0.04, 0.5));
    const pos = (i: number) => at(n > 1 ? i / (n - 1) : 0.5);
    // 名字放不下就隔一个放到弧外面,同一边的邻居隔了两站,宽度翻倍
    const below = Math.min(vertical ? 300 : 340, ((vertical ? 960 : 1720) / n) * 1.04);
    const tooLong = rows.some((s) => textUnits(s) > ((below - 28) * 2) / 30);
    const flip = (i: number) => tooLong && i % 2 === 1;
    const labelW = (i: number) => {
      if (!tooLong || n < 3) return below;
      const near = [i - 2, i + 2].filter((j) => j >= 0 && j < n).map((j) => Math.abs(pos(j).x - pos(i).x));
      return Math.max(below, Math.min(vertical ? 420 : 560, Math.min(...near) * 0.94));
    };
    return (
      <ZyStage look={look} lands={lands}>
        <ZyClip look={look}>
          <div style={{ position: "absolute", inset: 0, transform: `translate(${f2(dx)}px,${f2(dy + shake * 0.6 + out * 900)}px)` }}>
            <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden style={{ left: 0, top: 0, width: stage.w, height: stage.h }}>
              <path d={arc} fill="none" stroke="var(--zy-line)" strokeWidth={14} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={f2(1 - arcIn)} />
              <path className="zy-noodle" d={`M${f2(cx)} ${f2(cy)}L${f2(tip.x)} ${f2(tip.y)}`} style={{ stroke: INK, strokeWidth: 16, opacity: inE > 0.3 ? 1 : 0 }} />
              <circle cx={f2(tip.x)} cy={f2(tip.y)} r={15} fill={INK} style={{ opacity: inE > 0.3 ? 1 : 0 }} />
            </svg>
            {rows.map((text, i) => {
              const p = pos(i);
              const e = eBack(prog(t, 0.14 + i * 0.05, 0.38 + i * 0.05));
              if (e <= 0) return null;
              const lit = t >= arrive(i) && i <= curI;
              const isCur = i === curI && dinged;
              const [bg, fg] = lit ? look.tileNot(panel, i) : [offFill, INK];
              const pop = lit ? 1 + ring(t - arrive(i), 22, 9) * 0.22 : 1;
              const tw = labelW(i);
              const up = flip(i);
              const f = fitLines(text, tw - 28, up ? 130 : Math.min(tooLong ? 150 : 104, (vertical ? 1700 : 1064) - (p.y + R * 1.12)), (isCur ? 50 : 40) * itemK * (vertical ? 1.12 : 1), 22, tooLong ? 4 : 2);
              return (
                <div key={i}>
                  <div style={{ position: "absolute", left: p.x, top: p.y, width: 0, height: 0, zIndex: 4, transform: `scale(${f2(e * pop * (isCur ? 1.14 : 1))})` }}>
                    <svg className="zy-mat" viewBox="0 0 100 100" aria-hidden style={{ position: "absolute", left: -R, top: -R, width: R * 2, height: R * 2, overflow: "visible" }}>
                      <MatShape d={look.shape(i)} fill={bg} look={look} viewScale={(R * 2) / 100} />
                    </svg>
                    <div className="zy-big" style={{ position: "absolute", left: -R, top: -R, width: R * 2, height: R * 2, display: "flex", alignItems: "center", justifyContent: "center", color: fg, fontSize: R * 0.95 }}>{i + 1}</div>
                  </div>
                  <div className="zy-big" data-drag-x="textDX" data-drag-y="textDY" style={{ position: "absolute", left: clampText(p.x, tw, stage.w) - tw / 2, top: up ? Math.min(p.y - R * 1.12, Math.min(...[i - 1, i + 1].filter((j) => j >= 0 && j < n).map((j) => pos(j).y)) - R * 1.1) : p.y + R * 1.12, translate: up ? "0 -100%" : undefined, width: tw, textAlign: "center", color: isCur ? litTile[1] : "#ffffff", zIndex: 3, pointerEvents: "auto", cursor: "move", opacity: e > 0 ? 1 : 0, fontSize: f.fs, lineHeight: 1.14 }}>
                    <div style={{ display: "inline-block", padding: "0.16em 0.36em", borderRadius: "0.3em", background: isCur ? litTile[0] : INK }}>
                      {f.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
                    </div>
                  </div>
                </div>
              );
            })}
            {(() => { const p = pos(curI); return <Burst x={p.x} y={p.y} r={R} dir={p.x > cx ? -1 : 1} />; })()}
            {/* 转轴 */}
            <div style={{ position: "absolute", left: cx, top: cy, width: 0, height: 0, zIndex: 6, transform: `scale(${f2(inE)})` }}>
              <svg className="zy-mat" width="1" height="1" aria-hidden style={{ position: "absolute", overflow: "visible" }}>
                <MatShape d={rrect(-74, -54, 148, 108, 54)} fill={panel} look={look} viewScale={1} />
              </svg>
              {showEyes && <Eyes lid={lid} gx={Math.cos(Math.atan2(tip.y - cy, tip.x - cx)) * 0.15} gy={-0.1} style={{ position: "absolute", left: 0, top: -20, translate: "-50% -50%", fontSize: 44 }} />}
            </div>
          </div>
        </ZyClip>
        <LiftChips look={look} title={title} label={label} note={note} titleFs={(vertical ? 50 : 46) * titleK} labelFs={30 * itemK} noteFs={30 * itemK} t={t} noteIn={noteIn} out={out} dx={dx} dy={dy}
          titleAt={vertical ? { x: stage.w / 2, y: 1392 } : { x: 340, y: 620 }} labelAt={vertical ? { x: stage.w / 2, y: 1338 } : { x: 340, y: 560 }} noteAt={vertical ? { x: stage.w / 2, y: 1470 } : { x: stage.w - 340, y: 620 }} />
      </ZyStage>
    );
  }

  // ---- 竖排的两种:算每层的 y ----
  const top = vertical ? safe.band.bottom.y0 + 4 : 56;
  const bot = vertical ? 1664 : 1032;
  const headH = layout === "panel" ? (vertical ? 110 : 128) : title || label || note ? 74 : 0;
  const rowsTop = top + headH + (layout === "panel" ? 18 : 6);
  const rowsBot = bot - (layout === "panel" ? 22 : 0);
  const rowH = Math.min((rowsBot - rowsTop) / n, (layout === "shaft" ? (vertical ? 150 : 190) : vertical ? 118 : 124) * Math.max(0.9, itemK));
  const slotOf = (i: number) => (goDown ? i : n - 1 - i);
  const totalH = rowH * n;
  const y0 = layout === "panel" && !vertical ? Math.max(rowsTop, rowsBot - totalH) : rowsTop;
  const rowY = (i: number) => y0 + rowH * (slotOf(i) + 0.5);
  const floorY = (f: number) => lerp(rowY(0), n > 1 ? rowY(n - 1) : rowY(0), n > 1 ? f / (n - 1) : 0);

  if (layout === "shaft") {
    const shaftW = (vertical ? 180 : 190) * Math.max(0.8, Math.min(1.2, itemK));
    const shaftOuter = vertical ? (onRight ? stage.w - 50 : 50) : onRight ? stage.w - 50 : 50;
    const shaftX = onRight ? shaftOuter - shaftW : shaftOuter; // 井的左边
    const carH = Math.max(70, rowH - 12);
    const carW = shaftW - 30;
    const carX = shaftX + 15;
    const carY = floorY(floorNow) - carH / 2 + (dinged ? shake * 0.5 : 0);
    const door = dinged ? eInOut(prog(tau, 0.04, 0.34)) : 0;
    const doorClose = eInOut(leaveOf(0.5));
    const opened = door * (1 - doorClose);
    const inner = onRight ? shaftX - 18 : shaftX + shaftW + 18;
    const room = vertical ? stage.w - 50 - shaftW - 18 - 50 : Math.max(220, onRight ? inner - (stage.w - 50 - 620) : 620);
    const [carBg] = look.tileNot(panel, 2);
    const slide = (1 - inE) * (onRight ? 1 : -1) * 500 + out * (onRight ? 1 : -1) * 1150;
    return (
      <ZyStage look={look} lands={lands}>
        <ZyClip look={look}>
          <div style={{ position: "absolute", inset: 0, transform: `translate(${f2(dx + slide + shake * 0.3)}px,${f2(dy)}px)` }}>
            {/* 井 */}
            <div className="zy-surface" style={{ position: "absolute", left: shaftX, top: rowsTop - 6, width: shaftW, height: totalH + 12, background: panel, borderRadius: 26 }} />
            <svg className="zy-arrow" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden style={{ left: 0, top: 0, width: stage.w, height: stage.h, zIndex: 1 }}>
              <line x1={shaftX + shaftW / 2} y1={rowsTop - 6} x2={shaftX + shaftW / 2} y2={carY + 2} stroke={panelInk} strokeOpacity={0.5} strokeWidth={7} />
              {rows.map((_, i) => <rect key={i} x={shaftX + 6} y={rowY(i) + rowH / 2 - 2} width={shaftW - 12} height={4} fill={panelInk} fillOpacity={i === (goDown ? n - 1 : 0) ? 0 : 0.25} />)}
            </svg>
            {/* 轿厢 */}
            <div style={{ position: "absolute", left: carX, top: carY, width: carW, height: carH, overflow: "hidden", borderRadius: 16, background: INK, zIndex: 3 }}>
              <div style={{ position: "absolute", inset: 0, background: "#fff8d6", opacity: opened }} />
              {showEyes && <Eyes lid={lid} gx={(onRight ? -1 : 1) * 0.14} style={{ position: "absolute", left: "50%", top: "50%", translate: "-50% -50%", fontSize: Math.min(carH * 0.34, carW * 0.2) }} />}
              <div className="zy-surface" style={{ position: "absolute", left: 0, top: 0, width: carW / 2, height: carH, background: carBg, transform: `translateX(${f2(-opened * carW * 0.5)}px)` }} />
              <div className="zy-surface" style={{ position: "absolute", right: 0, top: 0, width: carW / 2, height: carH, background: carBg, transform: `translateX(${f2(opened * carW * 0.5)}px)` }} />
              <span style={{ position: "absolute", left: carW / 2 - 1.5, top: 0, width: 3, height: carH, background: INK, opacity: opened > 0.02 ? 0 : 0.4 }} />
            </div>
            {/* 楼层名 */}
            {rows.map((text, i) => {
              const e = eBack(prog(t, 0.12 + i * 0.05, 0.36 + i * 0.05));
              if (e <= 0) return null;
              const passed = floorNow >= i - 0.02;
              const isCur = i === curI && dinged;
              const fs = Math.min(rowH * 0.5, fitFs(text, room, (isCur ? 56 : 44) * itemK * (vertical ? 1.12 : 1), 24, 1.9));
              const [bg, fg] = isCur ? litTile : passed ? look.tileNot(panel, i + 1) : [offFill, INK];
              return (
                <div key={i} className="zy-big" data-drag-x="textDX" data-drag-y="textDY" style={{ position: "absolute", left: onRight ? undefined : inner, right: onRight ? stage.w - inner : undefined, top: rowY(i), translate: "0 -50%", display: "flex", alignItems: "center", gap: "0.3em", flexDirection: onRight ? "row-reverse" : "row", padding: "0.16em 0.5em", borderRadius: "0.36em", background: bg, color: fg, fontSize: fs, whiteSpace: "nowrap", zIndex: 4, pointerEvents: "auto", cursor: "move", transformOrigin: onRight ? "100% 50%" : "0 50%", transform: `rotate(${f2((i % 2 ? 1 : -1) * 0.8 * look.tilt + look.jit(i, 3) * 1.4)}deg) scale(${f2(e * (isCur ? 1 + ring(tau, 22, 8) * 0.14 : 1))})` }}>
                  <span style={{ opacity: 0.6, fontSize: "0.8em" }}>{i + 1}</span>
                  {text}
                </div>
              );
            })}
            <Burst x={carX + carW / 2} y={rowY(curI)} r={carH * 0.42} dir={onRight ? -1 : 1} />
            {title && <div className="zy-big" style={{ position: "absolute", left: clampCx(shaftX + shaftW / 2, Math.min(520, textUnits(title) * 40), stage.w), top: rowsTop - headH - 6, translate: "-50% 0", ...wrapStyle(520), padding: "0.16em 0.5em", borderRadius: "0.36em", background: INK, color: "#fff", fontSize: Math.min(44 * titleK, fitFs(title, vertical ? 340 : 400, 44 * titleK, 24, 1)), whiteSpace: "nowrap", zIndex: 5, transform: `rotate(${f2(-1.2 * look.tilt)}deg) scale(${f2(inE)})` }}>{title}</div>}
          </div>
        </ZyClip>
        <LiftChips look={look} title="" label={label} note={note} titleFs={0} labelFs={28 * itemK} noteFs={28 * itemK} t={t} noteIn={noteIn} out={out} dx={dx} dy={dy}
          titleAt={{ x: 0, y: 0 }} labelAt={{ x: onRight ? inner - (note ? 340 : 120) : inner + (note ? 340 : 120), y: rowsTop - 62 }} noteAt={{ x: onRight ? inner - 120 : inner + 120, y: rowsTop - 62 }} />
      </ZyStage>
    );
  }

  // ---- 按钮面板 ----
  const fsBase = 48 * itemK * (vertical ? 1.14 : 1);
  const btn = Math.min(rowH * 0.8, 92 * Math.max(0.8, itemK));
  const panelMaxW = vertical ? stage.w - 200 : col.x1 - col.x0;
  const textRoom = panelMaxW - btn - 78;
  const fsOf = (s: string, big: boolean) => Math.min(rowH * 0.5, fitFs(s, textRoom, big ? fsBase * 1.14 : fsBase, 24, 0.7));
  const longest = Math.max(...rows.map((s, i) => (textUnits(s) + 0.7) * fsOf(s, i === curI)));
  const panelW = Math.min(panelMaxW, Math.max(vertical ? 620 : 400, btn + longest + 78, title ? textUnits(title) * 46 * titleK + 310 : 0));
  const panelH = headH + 18 + totalH + 22;
  const panelTop = vertical ? top : Math.max(top, (top + bot) / 2 - panelH / 2);
  const panelLeft = vertical ? (stage.w - panelW) / 2 : onRight ? col.x1 - panelW : col.x0;
  const rowShift = panelTop + headH + 18 - y0;
  const rise = (1 - inE) * (onRight ? 1 : -1) * (vertical ? 0 : 640);
  const riseY = (vertical ? (1 - inE) * 720 : 0) + out * (vertical ? 900 : 0);
  const lightY = floorY(floorNow) + rowShift;
  const titleFit = title ? fitFs(title, panelW - (showEyes ? 290 : 190), 46 * titleK, 24, 0.2) : 0;
  const displayW = 116;
  const moving = t > startAt - 0.05 && t < arrive(curI);
  const arrowDir = goDown ? 180 : 0;
  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translate(${f2(dx + rise + shake * 0.5 + (vertical ? 0 : out * (onRight ? 1 : -1) * 800))}px,${f2(dy + riseY + shake * 0.3)}px)` }}>
          <div style={{ position: "absolute", left: panelLeft, top: panelTop, width: panelW, height: panelH, transform: `rotate(${f2(-0.8 * look.tilt + look.jit(1) * 1.2)}deg)`, transformOrigin: "50% 50%" }}>
            <svg className="zy-mat" width={panelW} height={panelH} viewBox={`0 0 ${panelW} ${panelH}`} aria-hidden style={{ position: "absolute", overflow: "visible" }}>
              <MatShape d={rrect(0, 0, panelW, panelH, 34)} fill={panel} look={look} viewScale={1} />
              <circle cx={16} cy={16} r={5} fill={panelInk} fillOpacity={0.35} />
              <circle cx={panelW - 16} cy={16} r={5} fill={panelInk} fillOpacity={0.35} />
              <circle cx={16} cy={panelH - 16} r={5} fill={panelInk} fillOpacity={0.35} />
              <circle cx={panelW - 16} cy={panelH - 16} r={5} fill={panelInk} fillOpacity={0.35} />
            </svg>
            {/* 顶上的楼层显示 */}
            <div style={{ position: "absolute", left: 22, top: 18, height: headH - 22, width: displayW, background: INK, borderRadius: 16, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, overflow: "hidden" }}>
              <svg viewBox="0 0 20 20" aria-hidden style={{ width: 22, height: 22, opacity: moving ? (Math.floor(t * 8) % 2 ? 1 : 0.35) : 0.35, transform: `rotate(${arrowDir}deg)` }}><path d="M10 3L18 16H2Z" fill="#ff5233" /></svg>
              <span className="zy-big" style={{ color: "#ff5233", fontSize: (headH - 22) * 0.62 }}>{shown + 1}</span>
            </div>
            <div className="zy-big" style={{ position: "absolute", left: 22 + displayW + 18, right: 22, top: 18, height: headH - 22, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, color: panelInk, fontSize: titleFit || 40, whiteSpace: "nowrap" }}>
              <span>{title}</span>
              {showEyes && <Eyes lid={lid} gx={0} gy={lightY > panelTop + panelH / 2 ? 0.14 : -0.06} style={{ fontSize: (headH - 22) * 0.36, flex: "none", marginLeft: "auto" }} />}
            </div>
          </div>
          {/* 楼层 */}
          {rows.map((text, i) => {
            const y = rowY(i) + rowShift;
            const e = eBack(prog(t, 0.16 + (goDown ? i : n - i) * 0.04, 0.4 + (goDown ? i : n - i) * 0.04));
            if (e <= 0) return null;
            const reached = i <= curI && t >= arrive(i) - 0.02;
            const isHere = i === shown && floorNow > -1 && t >= startAt - 0.1;
            const isCur = i === curI && dinged;
            const here = isHere && (t < dingAt || isCur);
            const [litBg, litFg] = litTile;
            const pressed = reached ? ring(t - arrive(i), 24, 10) * 0.16 : 0;
            const fs = fsOf(text, i === curI);
            const bx = panelLeft + 22 + btn / 2;
            return (
              <div key={i}>
                <div style={{ position: "absolute", left: bx, top: y, width: 0, height: 0, zIndex: 4, transform: `scale(${f2(e * (1 - pressed) * (isCur ? 1.1 : 1))})` }}>
                  <svg className="zy-mat" viewBox="0 0 100 100" aria-hidden style={{ position: "absolute", left: -btn / 2, top: -btn / 2, width: btn, height: btn, overflow: "visible" }}>
                    {here && <circle cx="50" cy="50" r="62" fill={litBg} fillOpacity={0.3} />}
                    <MatShape d={look.shape(i)} fill={here ? litBg : reached ? look.tileNot(panel, i + 2)[0] : offFill} look={look} viewScale={btn / 100} />
                    <circle cx="50" cy="50" r="38" fill="none" stroke={here ? litFg : reached ? look.tileNot(panel, i + 2)[1] : INK} strokeOpacity={0.3} strokeWidth={3.5} />
                  </svg>
                  <div className="zy-big" style={{ position: "absolute", left: -btn / 2, top: -btn / 2, width: btn, height: btn, display: "flex", alignItems: "center", justifyContent: "center", fontSize: btn * 0.46, color: here ? litFg : reached ? look.tileNot(panel, i + 2)[1] : INK }}>{i + 1}</div>
                </div>
                <div className="zy-big" data-drag-x="textDX" data-drag-y="textDY" style={{ position: "absolute", left: bx + btn / 2 + 18, top: y, translate: "0 -50%", color: isCur ? litFg : panelInk, background: isCur ? litBg : "transparent", padding: isCur ? "0.1em 0.36em" : "0.1em 0", marginLeft: isCur ? "-0.2em" : 0, borderRadius: "0.3em", fontSize: fs, whiteSpace: "nowrap", zIndex: 4, pointerEvents: "auto", cursor: "move", transformOrigin: "0 50%", transform: `scale(${f2(e * (isCur ? 1 + ring(tau, 22, 8) * 0.14 : 1))})` }}>
                  {text}
                </div>
              </div>
            );
          })}
          <Burst x={panelLeft + 22 + btn / 2} y={rowY(curI) + rowShift} r={btn * 0.5} dir={1} />
        </div>
      </ZyClip>
      <LiftChips look={look} title="" label={label} note={note} titleFs={0} labelFs={28 * itemK} noteFs={28 * itemK} t={t} noteIn={noteIn} out={out} dx={dx} dy={dy}
        titleAt={{ x: 0, y: 0 }} labelAt={{ x: panelLeft + panelW / 2, y: panelTop - 44 }} noteAt={{ x: panelLeft + panelW / 2, y: vertical ? panelTop + panelH - 28 : Math.min(stage.h - 56, panelTop + panelH - 10) }} />
    </ZyStage>
  );
}

const cl01 = (v: number) => Math.max(0, Math.min(1, v));
const clampText = (x: number, w: number, W: number) => Math.max(w / 2 + 12, Math.min(W - w / 2 - 12, x));

function LiftChips({ look, title, label, note, titleFs, labelFs, noteFs, t, noteIn, out, dx, dy, titleAt, labelAt, noteAt }: {
  look: ReturnType<typeof useLook>; title: string; label: string; note: string; titleFs: number; labelFs: number; noteFs: number; t: number; noteIn: number; out: number; dx: number; dy: number;
  titleAt: { x: number; y: number }; labelAt: { x: number; y: number }; noteAt: { x: number; y: number };
}) {
  const titleIn = eBack(prog(t, 0.08, 0.34));
  const chip = (text: string, at: { x: number; y: number }, fs: number, k: number, rot: number) => (
    <div className="zy-crew" style={{ position: "absolute", margin: 0, left: at.x + dx, top: at.y + dy, fontSize: fs, padding: "0.22em 0.6em", translate: "-50% 0", zIndex: 12, transform: `rotate(${f2(rot * look.tilt + look.jit(9) * 2)}deg) scale(${f2(k * (1 - out))})` }}>{text}</div>
  );
  return (
    <>
      {title && chip(title, titleAt, titleFs, titleIn, -1.4)}
      {label && chip(label, labelAt, labelFs, titleIn, -1.4)}
      {note && noteIn > 0 && chip(note, noteAt, noteFs, noteIn, 1.4)}
    </>
  );
}

export const zyIndexLiftDef: EffectDef<ZyIndexLiftParams> = {
  id: "zy-index-lift",
  addedAt: "2026-11-01",
  name: "ZyIndexLift",
  description: "电梯楼层 · 章节是楼层按钮,灯一层层走,到当前章叮一下、整块震一下;可以换成电梯井里轿厢上下跑开门探眼,或下巴下面一块老式指针盘",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "outline",
  selfExit: true,
  demo: { dingWord: "叮" },
  defaults: {
    ...LOOK_DEFAULTS,
    items: "为什么|怎么做|哪里容易错|下一步",
    title: "",
    label: "",
    note: "",
    current: 0,
    layout: "panel",
    side: "right",
    goDown: false,
    titleSize: 100,
    itemSize: 100,
    stepGap: 0,
    dingWord: "",
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyIndexLiftParams,
  controls: [
    { key: "items", label: "章节(| 隔开,超过 7 层的并进最后一层)", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "label", label: "小标签(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    { key: "current", label: "现在到第几章(0 = 走到最后)", type: "range", min: 0, max: 7, step: 1, unit: "" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "长什么样", type: "select",
      options: [{ label: "人一侧的按钮面板", value: "panel" }, { label: "电梯井,轿厢上下跑", value: "shaft" }, { label: "下巴下面的老式指针盘", value: "dial" }],
    },
    {
      key: "side", label: "面板 / 电梯井放哪边", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    { key: "goDown", label: "第一章放最上面,灯往下走", type: "toggle" },
    sizeControl("titleSize", "标题字号"),
    sizeControl("itemSize", "楼层字号"),
    { key: "stepGap", label: "灯走一层几秒(0 = 按卡长自动)", type: "range", min: 0, max: 2, step: 0.1, unit: "秒" },
    { key: "dingWord", label: "到站的响字(空 = 只闪不写)", type: "text" },
    { key: "showEyes", label: "节目组的眼睛", type: "toggle" },
    ...moveControls("text", "整块"),
  ],
  Component: ZyIndexLift,
};

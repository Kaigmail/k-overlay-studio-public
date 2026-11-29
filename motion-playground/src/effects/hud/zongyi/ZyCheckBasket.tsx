import { useId } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eOut, Eyes, f2, fitFs, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, parseRows, prog, ring, rrect, safeZone, sizeControl, sizeOf, textUnits, useLook, useZyClock,
  ZyClip, type ZyLookParams, ZyStage, foldRows } from "./kit";

export interface ZyCheckBasketParams extends ZyLookParams {
  /** 每条一项,| 隔开,超过 7 条的并进最后一条 */
  items: string;
  title: string;
  note: string;
  /** 人一侧的篮子 / 投进篮筐落成一摞 / 贴底的长购物车 */
  layout: "basket" | "hoop" | "cart";
  side: "left" | "right";
  titleSize: number;
  /** 每条隔几秒,0 = 按卡长自动 */
  stepGap: number;
  /** 接住时晃多猛 */
  sway: number;
  showEyes: boolean;
  showCount: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

/** 篮身的编织纹 + 外形:front 是从上宽到下窄的梯形 */
function Weave({ w, h, inset, fill, ink, look }: { w: number; h: number; inset: number; fill: string; ink: string; look: ReturnType<typeof useLook> }) {
  const id = `zy-cb-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const r = Math.min(h * 0.2, 30);
  const front = `M0 0H${f2(w)}L${f2(w - inset)} ${f2(h - r)}Q${f2(w - inset - 3)} ${f2(h)} ${f2(w - inset - r)} ${f2(h)}H${f2(inset + r)}Q${f2(inset + 3)} ${f2(h)} ${f2(inset)} ${f2(h - r)}Z`;
  const cell = Math.max(30, h / 4);
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  return (
    <>
      <defs><clipPath id={id}><path d={front} /></clipPath></defs>
      <MatShape d={front} fill={fill} look={look} viewScale={1} />
      <g clipPath={`url(#${id})`}>
        {Array.from({ length: rows * cols }, (_, k) => {
          const c = k % cols, ro = Math.floor(k / cols);
          return (c + ro) % 2 ? <rect key={k} x={c * cell} y={ro * cell} width={cell} height={cell} fill={ink} fillOpacity={0.13} /> : null;
        })}
      </g>
    </>
  );
}

/** 丢进篮子:条目块一个个抛进来堆在篮口,字一直看得清;篮子每接一个就晃一下,篮身上的眼睛盯着飞来的那块 */
function ZyCheckBasket({ params, playToken }: EffectProps<ZyCheckBasketParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const rows = foldRows(parseRows(params.items).filter((r) => r[0]), 7).map((r) => r[0]);
  if (!rows.length) return null;
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const layout = params.layout ?? "basket";
  const onRight = params.side !== "left";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const n = rows.length;
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();
  const showEyes = params.showEyes !== false;
  const showCount = params.showCount !== false;
  const sway = Number(params.sway) || 1;
  const fs0 = sizeOf(66, params.titleSize) * (vertical ? 1.16 : 1);
  const col = onRight ? safe.side.right : safe.side.left;
  const colCx = (col.x0 + col.x1) / 2;
  const colW = col.x1 - col.x0;
  const bottom = vertical ? 1660 : 1040;
  const topLimit = vertical ? safe.band.bottom.y0 + 8 : 50;
  const noteFs = Math.max(26, fs0 * 0.56);
  const noteRoom = note ? noteFs * 1.9 : 0;

  // 容器几何:cx 是篮子中心
  const cx = layout === "cart" ? stage.w / 2 : vertical ? 540 + (onRight ? 40 : -40) * (layout === "basket" ? 1 : 0) : colCx;
  const pill = (text: string, fs: number) => (textUnits(text) + 2.05) * fs;
  // 购物车:先排好几排,车身按最宽那排定长,字少车也短
  const cartMax = stage.w - (vertical ? 150 : 300);
  let cartFs = 0;
  let cartLines: number[][] = [];
  if (layout === "cart") {
    const room = cartMax - 70;
    cartFs = Math.min(fs0 * 0.92, ...rows.map((s) => fitFs(s, room, fs0, 26, 2.05)));
    const place = () => {
      const lines: number[][] = [[]];
      let acc = 0;
      rows.forEach((s, i) => {
        const w = pill(s, cartFs) + 14;
        if (acc + w > room && lines[lines.length - 1].length) { lines.push([]); acc = 0; }
        lines[lines.length - 1].push(i);
        acc += w;
      });
      return lines;
    };
    cartLines = place();
    // 不往上顶到脸:横版到胸口,竖版到下巴
    const cartRoom = (bottom - 26 * 1.6 - (vertical ? 170 : 150)) - (vertical ? topLimit : 650) - noteRoom;
    while (cartLines.length * cartFs * 1.62 > cartRoom && cartFs > 26) { cartFs -= 2; cartLines = place(); }
  }
  const cartRowW = cartLines.length ? Math.max(...cartLines.map((ln) => ln.reduce((a, i) => a + pill(rows[i], cartFs) + 14, -14))) : 0;
  const bw = layout === "cart" ? Math.min(cartMax, Math.max(vertical ? 760 : 860, cartRowW + 130)) : vertical ? 640 : Math.min(colW * 0.9, 500);
  const bh = layout === "cart" ? (vertical ? 170 : 150) : vertical ? 180 : 210;
  const wheel = layout === "cart" ? 26 : 0;
  const baseY = bottom - wheel * 1.6; // 篮底
  const rimY = baseY - bh;

  // 每条落定的位置
  type It = { x: number; y: number; w: number; h: number; fs: number; rot: number };
  const its: It[] = [];
  const restRot = (i: number) => (i % 2 ? 1 : -1) * 2.2 * look.tilt + look.jit(i, 4) * 3;
  if (layout === "cart") {
    const fs = cartFs;
    const rh = fs * 1.62;
    cartLines.forEach((ln, li) => {
      const total = ln.reduce((a, i) => a + pill(rows[i], fs) + 14, -14);
      let x = cx - total / 2;
      ln.forEach((i) => {
        const w = pill(rows[i], fs);
        its[i] = { x: x + w / 2 + look.jit(i, 2) * 6, y: rimY - rh * li - fs * 0.74 - 6 + look.jit(i, 3) * 4, w, h: fs * 1.48, fs, rot: restRot(i) };
        x += w + 14;
      });
    });
  } else {
    const hoopRoom = vertical ? 200 : 260;
    const stackBottom = layout === "hoop" ? bottom - 6 : rimY - 8;
    const stackTop = (layout === "hoop" ? topLimit + hoopRoom : topLimit) + noteRoom;
    const rh = Math.min(fs0 * 1.72, (stackBottom - stackTop) / n);
    const room = layout === "hoop" ? (vertical ? 800 : colW) : bw * 1.12;
    rows.forEach((text, i) => {
      const fs = Math.min(rh * 0.62, fitFs(text, room, fs0, 24, 2.05));
      const off = ((i % 2 ? 1 : -1) * bw * 0.05 + look.jit(i, 2) * bw * 0.05) * (0.4 + Math.max(0, look.tilt) * 0.6);
      its[i] = { x: cx + off, y: stackBottom - rh * (i + 0.5), w: pill(text, fs), h: Math.min(rh * 1.02, fs * 1.5), fs, rot: restRot(i) };
    });
  }

  // 时间
  const manual = Number(params.stepGap) || 0;
  const gap = manual > 0 ? manual : Math.max(0.38, Math.min(1.6, Number.isFinite(D) ? (D * 0.72 - 0.9) / n : 0.56));
  const dur = 0.5;
  const landAt = (i: number) => 0.85 + i * gap;
  const lands = rows.map((_, i) => f2(landAt(i))).join(",");
  const out = eIn(leaveOf(0.4));
  const allDone = landAt(n - 1) + 0.25;
  const inE = eBack(prog(t, 0.02, 0.36));

  // 容器的晃动
  let wob = 0, squash = 0, kick = 0;
  rows.forEach((_, i) => {
    const tau = t - landAt(i);
    if (tau > 0) {
      wob += Math.exp(-tau * 5) * Math.sin(tau * 15) * 5 * sway * (i % 2 ? 1 : -1);
      squash += ring(tau, 26, 12) * 0.07 * sway;
      kick += Math.exp(-tau * 9) * Math.sin(tau * 22) * 7 * sway;
    }
  });
  const flying = rows.findIndex((_, i) => t >= landAt(i) - dur && t < landAt(i));
  const lookAt = flying >= 0 ? (onRight ? 0.16 : -0.16) : 0;
  const lid = showEyes ? Math.max(0.08, blinkAt(t, 0.9, 1.7)) : 0;
  const count = rows.filter((_, i) => t >= landAt(i)).length;
  const countPop = count > 0 ? 1 + ring(t - landAt(count - 1), 24, 9) * 0.4 : 0;
  const noteIn = eBack(prog(t, allDone, allDone + 0.26));

  const inset = bw * (layout === "cart" ? 0.03 : 0.11);
  const panel = look.panel;
  const ink = look.panelInk;
  const rimFill = look.tileNot(panel, 0)[0];
  const faceTile = look.tileNot(panel, 1);
  const titleFs = Math.max(30, Math.min(fs0 * 0.66, bh * 0.3));
  const eyeEm = bh * (layout === "cart" ? 0.26 : 0.25);
  const pivotX = cx;
  const enterY = layout === "hoop" ? 0 : (1 - inE) * 340;
  const hoopX = cx;
  const hoopY = topLimit + (vertical ? 96 : 130);
  const hoopW = vertical ? 270 : 280;

  // 飞行:抛物线落位。篮筐版先飞到筐上,再穿过去往下掉
  const flight = (i: number, it: It) => {
    const T = landAt(i);
    const p = prog(t, T - dur, T);
    const spin = (i % 2 ? -1 : 1) * 320;
    const outerX = layout === "cart" ? (i % 2 ? stage.w + it.w : -it.w) : onRight ? stage.w + it.w * 0.6 : -it.w * 0.6;
    if (layout === "hoop") {
      const part = 0.58;
      if (p < part) {
        const q = p / part;
        return {
          x: lerp(outerX, hoopX, q),
          y: lerp(hoopY + 300, hoopY - 10, q) - Math.sin(q * Math.PI) * (vertical ? 20 : 170),
          rot: (1 - q) * spin, k: 0.32,
        };
      }
      const q = (p - part) / (1 - part);
      return { x: lerp(hoopX, it.x, q), y: lerp(hoopY - 10, it.y, q * q), rot: it.rot * q, k: lerp(0.32, 1, eOut(q)) };
    }
    const arc = Math.max(70, Math.min(vertical ? 200 : 300, it.y - topLimit - it.h));
    return {
      x: lerp(outerX, it.x, p),
      y: lerp(it.y - (layout === "cart" ? 90 : 60), it.y, p) - Math.sin(p * Math.PI) * arc,
      rot: it.rot + (1 - p) * spin,
      k: lerp(0.72, 1, p),
    };
  };
  const stackBump = (i: number) => {
    let b = 0;
    for (let j = i + 1; j < n; j++) {
      const d = t - landAt(j);
      if (d > 0) b += (Math.exp(-d * 11) * Math.sin(d * 26) * 7) / (j - i);
    }
    return b;
  };

  const noteY = Math.min(...its.map((it) => it.y)) - its[n - 1].h / 2 - noteFs * 1.75;
  const handleTop = rimY - Math.min(bh * 1.05, 210);
  const rocker = `translate(${f2(dx + (layout === "cart" ? (1 - inE) * (onRight ? 1 : -1) * 1400 + out * (onRight ? 1 : -1) * 1800 : 0))}px,${f2(dy + enterY + kick * 0.4 + (layout === "cart" ? 0 : out * 1100))}px)`;

  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: rocker }}>
          {/* 篮筐版:筐和网固定在上面 */}
          {layout === "hoop" && (() => {
            const netPull = rows.reduce((m, _, i) => m + (t > landAt(i) - dur * 0.42 ? Math.exp(-(t - (landAt(i) - dur * 0.42)) * 7) * Math.cos((t - (landAt(i) - dur * 0.42)) * 20) * 0.34 : 0), 0);
            const netH = (vertical ? 66 : 100) * (1 + netPull);
            const inOpen = inE;
            return (
              <div style={{ position: "absolute", left: hoopX, top: hoopY, width: 0, height: 0, transform: `scale(${f2(inOpen * (1 - out))}) rotate(${f2(wob * 0.25)}deg)`, zIndex: 2 }}>
                <svg className="zy-mat" width="1" height="1" style={{ position: "absolute", overflow: "visible" }} aria-hidden>
                  <MatShape d={rrect(-hoopW * 0.72, vertical ? -92 : -126, hoopW * 1.44, vertical ? 92 : 126, 22)} fill={panel} look={look} viewScale={1} />
                  <path d={`M${f2(-hoopW / 2)} 0L${f2(-hoopW * 0.3)} ${f2(netH)}L${f2(hoopW * 0.3)} ${f2(netH)}L${f2(hoopW / 2)} 0M${f2(-hoopW * 0.2)} 0L${f2(-hoopW * 0.12)} ${f2(netH)}M${f2(hoopW * 0.2)} 0L${f2(hoopW * 0.12)} ${f2(netH)}M${f2(-hoopW * 0.41)} ${f2(netH * 0.45)}L${f2(hoopW * 0.41)} ${f2(netH * 0.45)}`} fill="none" stroke="var(--zy-line)" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
                  <path d={rrect(-hoopW / 2 - 12, -9, hoopW + 24, 18, 9)} fill={rimFill} />
                </svg>
                <div className="zy-big" style={{ position: "absolute", left: -hoopW * 0.72, top: vertical ? -92 : -126, width: hoopW * 1.44, height: vertical ? 92 : 126, display: "flex", alignItems: "center", justifyContent: "center", gap: "0.3em", color: ink, fontSize: Math.min(titleFs, title ? fitFs(title, hoopW * (showEyes ? 0.95 : 1.3), titleFs, 24, 0.2) : titleFs), whiteSpace: "nowrap" }}>
                  {showEyes && <Eyes lid={lid} gx={lookAt} gy={0.1} style={{ fontSize: (vertical ? 92 : 126) * 0.3 }} />}
                  {title}
                </div>
              </div>
            );
          })()}
          <div style={{ position: "absolute", inset: 0, transformOrigin: `${f2(pivotX)}px ${f2(baseY)}px`, transform: layout === "hoop" ? undefined : `rotate(${f2(wob * (layout === "cart" ? 0.28 : 1))}deg) scale(${f2(1 + squash)},${f2(1 - squash)})` }}>
            {/* 提手:压在条目后面 */}
            {layout === "basket" && (
              <svg className="zy-arrow" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden style={{ left: 0, top: 0, width: stage.w, height: stage.h, zIndex: 1 }}>
                <path className="zy-noodle" d={`M${f2(cx - bw * 0.42)} ${f2(rimY + 16)}C${f2(cx - bw * 0.42)} ${f2(handleTop - 40)} ${f2(cx + bw * 0.42)} ${f2(handleTop - 40)} ${f2(cx + bw * 0.42)} ${f2(rimY + 16)}`} style={{ strokeWidth: 20 }} />
              </svg>
            )}
            {layout === "cart" && (
              <svg className="zy-arrow" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden style={{ left: 0, top: 0, width: stage.w, height: stage.h, zIndex: 1 }}>
                {(() => { const s = onRight ? 1 : -1; const e = cx + (s * bw) / 2; return <path className="zy-noodle" d={`M${f2(e - s * 14)} ${f2(rimY + 20)}C${f2(e + s * 30)} ${f2(rimY - 10)} ${f2(e + s * 22)} ${f2(rimY - 60)} ${f2(e + s * 62)} ${f2(rimY - 72)}`} style={{ strokeWidth: 20 }} />; })()}
              </svg>
            )}
            {/* 条目 */}
            {its.map((it, i) => {
              const T = landAt(i);
              if (t < T - dur) return null;
              const fl = t < T ? flight(i, it) : null;
              const tau = t - T;
              const x = fl ? fl.x : it.x;
              const y = fl ? fl.y : it.y + stackBump(i);
              const rot = fl ? fl.rot : it.rot;
              const k = fl ? fl.k : 1;
              const sq = !fl ? ring(tau, 24, 11) * 0.16 : 0;
              const [bg, fg] = look.tileNot(panel, i);
              const tick = eOut(prog(tau, 0.02, 0.2));
              const fs = it.fs;
              return (
                <div
                  key={i}
                  className="zy-panel zy-surface zy-big"
                  data-drag-x="textDX"
                  data-drag-y="textDY"
                  style={{ left: x - it.w / 2, top: y - it.h / 2, width: it.w, height: it.h, fontSize: fs, background: bg, color: fg, borderRadius: fs * 0.32, whiteSpace: "nowrap", flexDirection: "row", gap: fs * 0.28, zIndex: 3 + i, transform: `rotate(${f2(rot)}deg) scale(${f2(k * (1 - sq))},${f2(k * (1 + sq))})` }}
                >
                  <svg viewBox="0 0 100 100" aria-hidden style={{ width: fs * 0.92, height: fs * 0.92, flex: "none", overflow: "visible" }}>
                    <circle cx="50" cy="50" r="48" fill={fg} />
                    <path d="M26 52L44 70L76 32" fill="none" stroke={bg} strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={f2(1 - tick)} style={{ opacity: tick > 0 ? 1 : 0 }} />
                  </svg>
                  <span>{rows[i]}</span>
                </div>
              );
            })}
            {/* 篮身 */}
            {layout !== "hoop" && (
              <div style={{ position: "absolute", left: cx - bw / 2, top: rimY, width: bw, height: bh, zIndex: 20 }}>
                <svg className="zy-mat" width={bw} height={bh + wheel * 1.6} viewBox={`0 0 ${bw} ${bh + wheel * 1.6}`} aria-hidden style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
                  {wheel > 0 && [0.16, 0.84].map((u, w) => {
                    const wx = bw * u, wy = bh + wheel * 0.6;
                    const a = (onRight ? 1 : -1) * ((1 - inE) * -500 - t * 20);
                    return (
                      <g key={w} transform={`translate(${f2(wx)} ${f2(wy)}) rotate(${f2(a)})`}>
                        <circle r={wheel} fill={INK_WHEEL} />
                        <circle r={wheel * 0.42} fill={rimFill} />
                        <rect x={-3} y={-wheel * 0.8} width={6} height={wheel * 0.42} fill={rimFill} />
                      </g>
                    );
                  })}
                  <Weave w={bw} h={bh} inset={inset} fill={panel} ink={ink} look={look} />
                  <MatShape d={rrect(-14, -12, bw + 28, Math.max(30, bh * 0.2), 14)} fill={rimFill} look={look} viewScale={1} />
                </svg>
                <div style={{ position: "absolute", left: inset, right: inset, top: Math.max(18, bh * 0.1), bottom: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: bw * 0.03 }}>
                  {showEyes && <Eyes lid={lid} gx={lookAt} gy={flying >= 0 ? -0.12 : 0.1} style={{ fontSize: eyeEm, flex: "none" }} />}
                  {title && (
                    <div className="zy-big" style={{ padding: "0.14em 0.46em", borderRadius: "0.3em", background: faceTile[0], color: faceTile[1], whiteSpace: "nowrap", fontSize: fitFs(title, bw - inset * 2 - (showEyes ? eyeEm * 3.4 : 0) - 50, titleFs, 24, 1) }}>{title}</div>
                  )}
                </div>
              </div>
            )}
            {/* 计数牌 */}
            {showCount && count > 0 && (() => {
              const size = vertical ? 76 : 72;
              const bx = layout === "hoop" ? (onRight || vertical ? hoopX - hoopW * 0.72 - 16 : hoopX + hoopW * 0.72 + 16) : onRight ? cx - bw / 2 + 4 : cx + bw / 2 - 4;
              const by = layout === "hoop" ? hoopY - (vertical ? 46 : 63) : rimY + 2;
              const [bg, fg] = look.tileNot(panel, 3);
              return (
                <div className="zy-big zy-mat" style={{ position: "absolute", left: bx - size / 2, top: by - size / 2, width: size, height: size, borderRadius: "50%", background: bg, color: fg, fontSize: size * 0.54, display: "flex", alignItems: "center", justifyContent: "center", zIndex: 21, transform: `rotate(${f2(-8 * look.tilt)}deg) scale(${f2(countPop)})` }}>
                  {count}
                </div>
              );
            })()}
          </div>
        </div>
      </ZyClip>
      {note && noteIn > 0 && (
        <div
          className="zy-crew"
          style={{ position: "absolute", margin: 0, left: (layout === "cart" ? stage.w / 2 : cx) + dx, top: Math.max(topLimit, noteY) + dy, fontSize: noteFs, padding: "0.22em 0.56em", translate: "-50% 0", zIndex: 25, transform: `rotate(${f2(1.4 * look.tilt + look.jit(10) * 2)}deg) scale(${f2(noteIn * (1 - out))})` }}
        >
          {note}
        </div>
      )}
    </ZyStage>
  );
}
const INK_WHEEL = "#111014";

export const zyCheckBasketDef: EffectDef<ZyCheckBasketParams> = {
  id: "zy-check-basket",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyCheckBasket",
  description: "丢进篮子 · 条目块一个个抛进篮子堆在篮口,篮子每接一个晃一下,篮身的眼睛盯着飞来的那块;可以投篮筐落成一摞,或贴底装进长购物车",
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
    layout: "basket",
    side: "right",
    titleSize: 100,
    stepGap: 0,
    sway: 1,
    showEyes: true,
    showCount: true,
    ...moveDefaults("text"),
  } as ZyCheckBasketParams,
  controls: [
    { key: "items", label: "清单(| 隔开,超过 7 条的并进最后一条)", type: "text" },
    { key: "title", label: "标题,写在篮身上(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "怎么接", type: "select",
      options: [{ label: "人一侧的篮子", value: "basket" }, { label: "投进篮筐,落成一摞", value: "hoop" }, { label: "贴底的长购物车", value: "cart" }],
    },
    {
      key: "side", label: "放哪边", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    sizeControl("titleSize", "字号(放不下会缩)"),
    { key: "stepGap", label: "每条隔几秒(0 = 按卡长自动)", type: "range", min: 0, max: 4, step: 0.1, unit: "秒" },
    { key: "sway", label: "接住时晃多猛", type: "range", min: 0.2, max: 2.5, step: 0.1, unit: "倍" },
    { key: "showEyes", label: "节目组的眼睛", type: "toggle" },
    { key: "showCount", label: "接了几个的计数牌", type: "toggle" },
    ...moveControls("text", "整块"),
  ],
  Component: ZyCheckBasket,
};

import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { fitLines,
  blinkAt, eBack, eIn, eInOut, eOut, Eyes, f2, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, prog, ring, rrect, safeZone, textUnits, useLook, useZyClock, versusData,
  ZyClip, type ZyLookParams, ZyStage,
  sizeOf, wrapStyle, foldList, headSlots } from "./kit";

export interface ZyVsPushParams extends ZyLookParams {
  nameA: string;
  nameB: string;
  title: string;
  pointsA: string;
  pointsB: string;
  valueA: string;
  valueB: string;
  verdict: string;
  winner: "auto" | "a" | "b" | "tie";
  /** 贴底两块从两边顶 / 人一侧上下顶 / 两头带角的牛当面撞,输的被撞飞 */
  layout: "band" | "column" | "ram";
  side: "left" | "right";
  titleSize: number;
  itemSize: number;
  /** 顶几个回合 */
  rounds: number;
  /** 赢家最后占多少 */
  share: number;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const ROUND = 0.46;

/** 顶牛:两大块色块从两头撞到中线,你顶我我顶你,接触面被挤弯,一边发力赢,输的连字一起被压扁 */
function ZyVsPush({ params, playToken }: EffectProps<ZyVsPushParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const vs = versusData(params);
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const layout = params.layout ?? "band";
  const onRight = params.side !== "left";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const W = vs.winner;
  const tie = vs.tie; // 不分胜负:顶到中线停住,谁也不飞
  const LS = (1 - W) as 0 | 1;
  const winS = W === 0 ? 1 : -1; // 接触面最后往哪边走:A 赢就往 B 那头
  const rounds = Math.max(1, Math.round(Number(params.rounds) || 3));
  const title = (params.title ?? "").trim();
  const verdict = (params.verdict ?? "").trim();
  const fs = sizeOf(124, params.titleSize) * (vertical ? 1.08 : 1);
  const out = eIn(leaveOf(0.32));

  const hitAt = 0.34;
  const finalAt = hitAt + rounds * ROUND + 0.04;
  const settle = finalAt + 0.26;
  // 接触位置:-1 到 1,0 是中线。每回合换方向,摆幅越来越大,最后一下赢家发力
  const contact = (time: number) => {
    if (time < hitAt) return 0;
    const inRound = Math.min(rounds - 1, Math.floor((time - hitAt) / ROUND));
    const key = (r: number) => (r < 0 ? 0 : ((r % 2 === 0) === (rounds % 2 === 1) ? -winS : winS) * (0.1 + 0.1 * (r / Math.max(rounds - 1, 1))) * (1 + look.jit(r, 3) * 0.3));
    let v: number;
    if (time < finalAt) {
      const k = eInOut(prog(time, hitAt + inRound * ROUND, hitAt + (inRound + 1) * ROUND - 0.08));
      v = lerp(key(inRound - 1), key(inRound), k);
    } else {
      const share = Math.max(0.55, Math.min(0.88, (Number(params.share) || 72) / 100));
      const target = tie ? 0 : winS * (share * 2 - 1);
      const k = eOut(prog(time, finalAt, settle));
      v = lerp(key(rounds - 1), target, k) + (time > settle ? ring(time - settle, 16, 6) * 0.018 * (tie ? 0 : winS) : 0);
    }
    return v;
  };
  const c = contact(t);
  // 撞击点:每回合换向的时刻
  const bumps = Array.from({ length: rounds }, (_, r) => hitAt + r * ROUND).concat(settle);
  const lastBump = bumps.filter((b) => t >= b).pop();
  const tauBump = lastBump === undefined ? -1 : t - lastBump;
  const tremble = t > hitAt && t < settle ? Math.sin(t * 74) * 0.0035 : 0;
  const shakeP = tauBump >= 0 ? Math.exp(-tauBump * 12) * Math.sin(tauBump * 48) * (lastBump === settle ? 14 : 7) : 0;
  const lands = bumps.map(f2).join(",");
  const [bgA, fgA] = look.tile(1);
  const [bgB, fgB] = look.tileNot(bgA, 0);
  const colors = [[bgA, fgA], [bgB, fgB]];
  const titleSize = Math.max(32, fs * 0.46);
  const titleIn = eBack(prog(t, 0.08, 0.3));
  const heads = headSlots(stage, title, verdict, titleSize, Math.max(34, fs * 0.54));
  const verdictIn = eBack(prog(t, settle + 0.08, settle + 0.32));
  const verdictFs = Math.max(34, fs * 0.54);
  const [vBg, vFg] = look.tileNot(colors[W][0], 2);

  const availCross = vertical ? 520 : 600;
  const content = (i: 0 | 1, availW: number, availH: number) => {
    const s = vs.sides[i];
    // 压到极限(0.3 倍)还放不下的名字折行,不被切掉
    const nameUnits = textUnits(s.name || "一");
    const wrapName = layout === "band" && nameUnits * Math.min(fs, availH * 0.46) * 0.3 > availW * 0.95;
    const nameLines = wrapName ? fitLines(s.name, availW / 0.42, availH * 0.6, Math.min(fs, availH * 0.46), 22, 6) : null;
    const nameFs = nameLines ? nameLines.fs : Math.min(fs, availH * 0.46, layout === "column" ? (availCross * 0.56) / (nameUnits + 0.1) : Infinity);
    const valueFs = nameFs * 0.56;
    const ptFs = Math.max(24, nameFs * 0.34) * sizeOf(1, params.itemSize);
    // 超限并进来的那条很长,折行放;算宽度时只看前几条,不让它把整块压扁
    const needW = Math.max((nameLines ? Math.max(...nameLines.lines.map((l) => textUnits(l))) : nameUnits) * nameFs, s.raw ? textUnits(s.raw) * valueFs : 0, ...s.pts.slice(0, 3).map((p) => textUnits(p) * ptFs));
    // 挤不下的时候横着压扁,这是这张的笑点。压到极限再缩
    const sx = Math.max(0.3, Math.min(1, availW / Math.max(needW + nameFs * 0.3, 1)));
    const sy = layout === "column" ? Math.max(0.3, Math.min(1, availH / (nameFs * 1.2 + (s.raw ? valueFs * 1.1 : 0)))) : 1;
    // 要点放不下就缩字,并进最后一条的也要整段看得到
    const ptRoom = availH - nameFs * 1.2 * (nameLines ? nameLines.lines.length : 1) - (s.raw ? valueFs * 1.1 : 0);
    const ptWide = Math.max(180, (availW * 0.92) / sx);
    let ptFit = ptFs;
    const ptsAt = (f: number) => foldList(s.pts, Math.max(1, Math.floor(ptRoom / (f * 1.26))));
    const ptsH = (f: number) => ptsAt(f).reduce((n, p) => n + Math.ceil((textUnits(p) * f) / ptWide) * f * 1.26, 0);
    while (s.pts.length && ptFit > 18 && ptsH(ptFit) > ptRoom) ptFit *= 0.9;
    return (
      <div className="zy-big" style={{ color: colors[i][1], fontSize: nameFs, whiteSpace: "nowrap", textAlign: "center", lineHeight: 1.14, transform: `scale(${f2(sx)},${f2(sy)})` }}>
        {nameLines ? nameLines.lines.map((l, j) => <div key={j}>{l}</div>) : s.name}
        {s.raw && <div style={{ fontSize: valueFs, lineHeight: 1.1 }}>{s.raw}</div>}
        {ptRoom >= 18 * 1.26 && ptsAt(ptFit).map((p, k) => <div key={k} style={{ fontSize: ptFit, lineHeight: 1.26, whiteSpace: "normal", textAlign: "center", width: "max-content", maxWidth: ptWide, marginInline: "auto" }}>{p}</div>)}
      </div>
    );
  };
  const glare = (i: 0 | 1, x: number, y: number, size: number, gx: number, gy: number) => {
    if (params.showEyes === false) return null;
    const done = t > settle;
    const isW = i === W;
    const lid = done ? (isW ? 0.42 : Math.max(0.68, blinkAt(t, settle + 0.5, 1.7))) : Math.max(0.28, blinkAt(t, 0.6 + i * 0.5, 1.5));
    return (
      <span className="zy-ns-eyes" style={{ left: x - size * 1.21, top: y - size * 0.58, opacity: 1 - out, zIndex: 3 }}>
        <Eyes lid={lid} gx={done && !isW ? 0 : gx} gy={done && !isW ? 0.14 : gy} style={{ fontSize: size }} />
      </span>
    );
  };

  // 带角的牛:两块自由的色块当面撞,输的被撞飞
  if (layout === "ram") {
    const cy = (vertical ? 1370 : 880) + dy;
    const span = vertical ? 300 : 620;
    const midX = stage.w / 2 + dx;
    const boxes = vs.sides.map((s) => {
      const nameFs = Math.min(fs, (vertical ? 430 : 560) / (textUnits(s.name || "一") + 0.8));
      const w = Math.max(textUnits(s.name || "一") * nameFs + nameFs * 0.8, nameFs * 3);
      const h = nameFs * 2.1 + (s.raw ? nameFs * 0.6 : 0);
      return { nameFs, w, h };
    });
    const approach = eIn(prog(t, 0.02, hitAt));
    const cx = midX + (t < finalAt ? c : contact(finalAt - 0.001)) * span;
    const flyT = t - settle + 0.14;
    const flyK = prog(flyT, 0, 0.5);
    const pushOn = eOut(prog(t, finalAt, settle));
    const finalCx = lerp(cx, midX + (tie ? 0 : winS) * (vertical ? 80 : 260), pushOn);
    const px = lerp(winS * 0, 0, 0) + finalCx;
    const bodyOf = (i: 0 | 1) => {
      const sign = i === 0 ? -1 : 1;
      const b = boxes[i];
      const offX = sign * (stage.w / 2 + b.w);
      const restX = px + sign * (b.w / 2 + b.nameFs * 0.34);
      let x = lerp(midX + offX, restX, approach);
      let y = cy;
      let rot = (sign * 1.6 + look.jit(i, 4) * 2) * look.tilt;
      if (!tie && i === LS && flyK > 0) {
        const away = eIn(flyK);
        x += sign * away * (stage.w * 1.15);
        y -= Math.sin(flyK * Math.PI) * (vertical ? 120 : 170);
        rot += sign * flyK * 200;
      }
      return { x, y, rot };
    };
    const sq = (i: 0 | 1) => (tauBump >= 0 ? ring(tauBump, 22, 9) * 0.1 * (i === W ? 1 : 1.2) : 0);
    const rayK = tauBump >= 0 ? prog(tauBump, 0, 0.3) : 0;
    const rayOp = tauBump >= 0 && rayK < 1 ? 1 - eIn(rayK) : 0;
    return (
      <ZyStage look={look} lands={lands}>
        <ZyClip look={look}>
          <div style={{ position: "absolute", inset: 0, transform: `translateX(${f2(shakeP)}px)` }}>
            {([0, 1] as const).map((i) => {
              const b = boxes[i];
              const sign = i === 0 ? -1 : 1;
              const p = bodyOf(i);
              const body = rrect(0, 0, b.w, b.h, b.nameFs * 0.34);
              // 两只角朝对手
              const hornX = sign > 0 ? 6 : b.w - 6;
              const hl = b.nameFs * 0.5;
              const hx = -sign * hl;
              const hw = hl * 0.5;
              const horn = (yy: number, flip: number) => `M${f2(hornX)} ${f2(yy - hw)}Q${f2(hornX + hx)} ${f2(yy - hw * 0.4)} ${f2(hornX + hx * 1.15)} ${f2(yy + flip * hw * 1.4)}Q${f2(hornX + hx * 0.3)} ${f2(yy + hw * 0.5)} ${f2(hornX)} ${f2(yy + hw)}Z`;
              return (
                <div
                  key={i}
                  className="zy-big"
                  data-drag-x="textDX"
                  data-drag-y="textDY"
                  style={{
                    position: "absolute", left: p.x - b.w / 2, top: p.y - b.h / 2, width: b.w, height: b.h, pointerEvents: "auto", cursor: "move", color: colors[i][1], fontSize: b.nameFs, whiteSpace: "nowrap", lineHeight: 1.1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", zIndex: i === W ? 2 : 1,
                    visibility: !tie && i === LS && flyK >= 1 ? "hidden" : undefined,
                    transformOrigin: sign > 0 ? "0 50%" : "100% 50%",
                    transform: `rotate(${f2(p.rot)}deg) scale(${f2((1 - sq(i)) * (1 - out))},${f2((1 + sq(i)) * (1 - out))})`,
                  }}
                >
                  <svg className="zy-arrow zy-mat" viewBox={`0 0 ${f2(b.w)} ${f2(b.h)}`} aria-hidden>
                    <MatShape d={horn(b.h * 0.22, -1)} fill={look.line} look={look} viewScale={1} />
                    <MatShape d={horn(b.h * 0.78, 1)} fill={look.line} look={look} viewScale={1} />
                    <MatShape d={body} fill={colors[i][0]} look={look} viewScale={1} />
                  </svg>
                  <span style={{ position: "relative", marginTop: b.nameFs * 0.52 }}>{vs.sides[i].name}</span>
                  {vs.sides[i].raw && <span style={{ position: "relative", fontSize: b.nameFs * 0.56 }}>{vs.sides[i].raw}</span>}
                  {vs.sides[i].pts.length > 0 && (
                    <span className="zy-crew" style={{ position: "absolute", ...(sign < 0 ? { right: 0 } : { left: 0 }), ...(cy > stage.h / 2 ? { bottom: "100%" } : { top: "100%" }), margin: "0.3em 0", fontSize: 28, padding: "0.26em 0.6em", ...wrapStyle(Math.min(520, stage.w / 2 - (vertical ? 110 : 60))) }}>
                      {vs.sides[i].pts.join("、")}
                    </span>
                  )}
                  {params.showEyes !== false && (
                    <span className="zy-ns-eyes" style={{ top: b.nameFs * 0.18, left: "50%", marginLeft: -b.nameFs * 0.4 }}>
                      <Eyes lid={t > settle ? (i === W ? 0.4 : 0.1) : 0.26} gx={-sign * 0.16} gy={0.04} style={{ fontSize: b.nameFs * 0.33 }} />
                    </span>
                  )}
                </div>
              );
            })}
            <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
              {rayOp > 0 && [-2.4, -1.5, -0.8, 0.8, 1.5, 2.4].map((a, i) => {
                const r0 = 76 + eOut(rayK) * 56;
                const r1 = r0 + 40 * (1 - rayK);
                const th = -Math.PI / 2 + a + look.jit(i, 5) * 0.2;
                return <path key={i} className="zy-ray" style={{ opacity: f2(rayOp) }} d={`M${f2(px + r0 * Math.cos(th))} ${f2(cy + r0 * Math.sin(th))}L${f2(px + r1 * Math.cos(th))} ${f2(cy + r1 * Math.sin(th))}`} />;
              })}
            </svg>
          </div>
        </ZyClip>
        {title && (
          <div
            className="zy-crew"
            style={{ position: "absolute", margin: 0, left: midX + winS * (vertical ? 310 : 620), top: cy - Math.max(boxes[0].h, boxes[1].h) / 2 - titleSize * 2, fontSize: titleSize, padding: "0.26em 0.66em", translate: "-50% 0", ...heads.a, opacity: titleIn > 0 ? 1 : 0, transform: `rotate(${f2(-1.5 * look.tilt + look.jit(8) * 2)}deg) scale(${f2(titleIn * (1 - out))})` }}
          >
            {title}
          </div>
        )}
        {verdict && (
          <div
            className="zy-panel zy-surface zy-big"
            style={{ left: tie ? midX : bodyOf(W).x, top: cy - boxes[W].h / 2 - verdictFs * 1.7, fontSize: verdictFs, padding: "0.24em 0.6em", background: vBg, color: vFg, borderRadius: verdictFs * 0.3, whiteSpace: "nowrap", translate: "-50% 0", ...heads.b, opacity: verdictIn > 0 ? 1 : 0, zIndex: 3, transform: `rotate(${f2(2 * look.tilt + look.jit(10) * 3)}deg) scale(${f2(verdictIn * (1 - out))})` }}
          >
            {verdict}
          </div>
        )}
      </ZyStage>
    );
  }

  // 贴底(横着顶)和一侧(竖着顶)共用:沿着主轴画两块,接触面是一条被挤弯的线
  const column = layout === "column";
  const R = column
    ? vertical
      ? { x0: onRight ? 560 : -40, x1: onRight ? stage.w + 40 : 520, y0: safe.band.bottom.y0 + 16, y1: stage.h + 40 }
      : { x0: onRight ? safe.side.right.x0 : -40, x1: onRight ? stage.w + 40 : safe.side.left.x1, y0: -40, y1: stage.h + 40 }
    : { x0: -40, x1: stage.w + 40, y0: (vertical ? safe.band.bottom.y0 + 16 : safe.face.y1 + 44), y1: vertical ? 1660 : stage.h + 40 };
  const rect = { x0: R.x0 + dx, x1: R.x1 + dx, y0: R.y0 + dy, y1: R.y1 + dy };
  const axisY = column;
  const A0 = axisY ? rect.y0 : rect.x0;
  const A1 = axisY ? rect.y1 : rect.x1;
  const B0 = axisY ? rect.x0 : rect.y0;
  const B1 = axisY ? rect.x1 : rect.y1;
  const midA = (A0 + A1) / 2;
  const halfA = (A1 - A0) / 2;
  const enter = eIn(prog(t, 0.02, hitAt));
  const ca = midA + (c + tremble) * halfA;
  const tipA = lerp(A0 - 20, ca, enter);
  const tipB = lerp(A1 + 20, ca, enter);
  // 接触线的弯度:正在占上风的一方把线顶弯
  const dir = (contact(t + 0.05) - contact(t - 0.05)) * 10;
  const flex = t < hitAt ? 0 : (dir * (B1 - B0) * 0.34 + (tauBump >= 0 ? ring(tauBump, 20, 7) * 34 : 0) + (t > settle && !tie ? winS * 18 : 0));
  const midB = (B0 + B1) / 2;
  const pt = (a: number, b: number) => (axisY ? `${f2(b)} ${f2(a)}` : `${f2(a)} ${f2(b)}`);
  const shapeA = `M${pt(A0 - 50, B0)}L${pt(tipA, B0)}Q${pt(tipA + flex, midB)} ${pt(tipA, B1)}L${pt(A0 - 50, B1)}Z`;
  const shapeB = `M${pt(A1 + 50, B0)}L${pt(tipB, B0)}Q${pt(tipB + flex, midB)} ${pt(tipB, B1)}L${pt(A1 + 50, B1)}Z`;
  const clipA0 = Math.max(A0, 0);
  const clipA1 = Math.min(A1, axisY ? stage.h : stage.w);
  // 色块进场时先把字放在各自色块里
  const spanA = Math.max(0, tipA - clipA0);
  const spanB = Math.max(0, clipA1 - tipB);
  const boxOf = (i: 0 | 1) => {
    const a0 = i === 0 ? clipA0 : tipB;
    const a1 = i === 0 ? tipA : clipA1;
    const b0 = Math.max(B0, 0);
    const b1 = Math.min(B1, axisY ? stage.w : stage.h);
    return axisY
      ? { left: b0, top: a0, width: b1 - b0, height: Math.max(a1 - a0, 1) }
      : { left: a0, top: b0, width: Math.max(a1 - a0, 1), height: b1 - b0 };
  };
  const crossNow = Math.min(B1, axisY ? stage.w : stage.h) - Math.max(B0, 0);
  const eyeSize = Math.min(fs * 0.46, crossNow * (axisY ? 0.09 : 0.13));
  const eyeBand = axisY ? (Math.max(B0, 0) + Math.min(B1, stage.w)) / 2 + crossNow * 0.38 * (onRight ? -1 : 1) : Math.max(B0, 0) + eyeSize * 1.1;
  const verdictPos = axisY
    ? { left: midB, top: tie ? (tipA + tipB) / 2 + 28 : W === 0 ? Math.max(40, A0 + 60) : tipB + 28 }
    : { left: tie ? ca : W === 0 ? Math.max(verdictFs * 3, tipA * 0.62) : Math.min(stage.w - verdictFs * 3, tipB + (stage.w - tipB) * 0.4), top: rect.y0 - verdictFs * 1.3 };
  const gazeA = axisY ? { gx: 0, gy: 0.16 } : { gx: 0.16, gy: 0.02 };
  const gazeB = axisY ? { gx: 0, gy: -0.16 } : { gx: -0.16, gy: 0.02 };
  const rayK = tauBump >= 0 ? prog(tauBump, 0, 0.3) : 0;
  const rayOp = tauBump >= 0 && rayK < 1 ? 1 - eIn(rayK) : 0;
  const outShift = out * (axisY ? (onRight ? 800 : -800) : 0);
  const outDrop = axisY ? 0 : out * (stage.h - rect.y0 + 40);

  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translate(${f2((axisY ? 0 : shakeP) + outShift)}px,${f2((axisY ? shakeP : 0) + outDrop)}px)` }}>
          <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
            <MatShape d={shapeA} fill={bgA} look={look} viewScale={1} glossK={0.4} />
            <MatShape d={shapeB} fill={bgB} look={look} viewScale={1} glossK={0.4} />
            {rayOp > 0 && [-1, 1].flatMap((sd) => [-0.7, 0, 0.7].map((a, i) => {
              const base = sd > 0 ? 0 : Math.PI;
              const cross = axisY ? { x: B0 < 0 ? B1 : B0, y: ca } : { x: ca, y: B0 };
              const r0 = 26 + eOut(rayK) * 36;
              const r1 = r0 + 34 * (1 - rayK);
              const th = (axisY ? base + (sd > 0 ? 0 : 0) + (B0 < 0 ? 0 : Math.PI) * 0 : -Math.PI / 2) + a * sd + look.jit(i, 5) * 0.2;
              return <path key={`${sd}${i}`} className="zy-ray" style={{ opacity: f2(rayOp) }} d={`M${f2(cross.x + r0 * Math.cos(th))} ${f2(cross.y + r0 * Math.sin(th))}L${f2(cross.x + r1 * Math.cos(th))} ${f2(cross.y + r1 * Math.sin(th))}`} />;
            }))}
          </svg>
          {([0, 1] as const).map((i) => {
            const box = boxOf(i);
            const span = i === 0 ? spanA : spanB;
            const op = span > 20 ? 1 : 0;
            return (
              <div key={i} className="zy-panel" data-drag-x="textDX" data-drag-y="textDY" style={{ ...box, overflow: "hidden", opacity: op, paddingTop: axisY ? 0 : eyeSize * 1.6, boxSizing: "border-box" }}>
                {content(i, (axisY ? box.width : box.width) - fs * 0.3, (axisY ? box.height : box.height) - (axisY ? 0 : eyeSize * 1.6))}
              </div>
            );
          })}
          {enter > 0.6 && glare(0, axisY ? eyeBand : tipA - eyeSize * 2.2, axisY ? tipA - eyeSize * 1.3 : eyeBand, eyeSize, gazeA.gx, gazeA.gy)}
          {enter > 0.6 && glare(1, axisY ? eyeBand : tipB + eyeSize * 2.2, axisY ? tipB + eyeSize * 1.3 : eyeBand, eyeSize, gazeB.gx, gazeB.gy)}
        </div>
      </ZyClip>
      {title && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", margin: 0, fontSize: titleSize, padding: "0.26em 0.66em", opacity: titleIn > 0 ? 1 : 0, zIndex: 4,
            ...(axisY ? { left: (Math.max(B0, 0) + Math.min(B1, stage.w)) / 2, top: vertical ? rect.y0 - titleSize * 1.7 : W === 0 ? 60 : stage.h - titleSize * 2.4, translate: "-50% 0" } : { left: vertical ? 60 : 64, top: rect.y0 - titleSize * 1.8 }),
            ...heads.a,
            transform: `rotate(${f2(-1.5 * look.tilt + look.jit(8) * 2)}deg) scale(${f2(titleIn * (1 - out))})`,
          }}
        >
          {title}
        </div>
      )}
      {verdict && (
        <div
          className="zy-panel zy-surface zy-big"
          style={{
            ...verdictPos, fontSize: verdictFs, padding: "0.24em 0.6em", background: vBg, color: vFg, borderRadius: verdictFs * 0.3, whiteSpace: "nowrap", translate: "-50% 0", opacity: verdictIn > 0 ? 1 : 0, zIndex: 5,
            ...heads.b,
            transform: `rotate(${f2(-2.5 * look.tilt + look.jit(10) * 3)}deg) scale(${f2(verdictIn * (1 - out))})`,
          }}
        >
          {verdict}
        </div>
      )}
    </ZyStage>
  );
}

export const zyVsPushDef: EffectDef<ZyVsPushParams> = {
  id: "zy-vs-push",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyVsPush",
  description: "顶牛 · 两大块色块从两头撞到一起,接触面被顶弯,你推我我推你,赢的发力把对面连字一起压扁",
  tags: ["对撞并置"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "versus",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    nameA: "自己做",
    nameB: "交给 AI",
    title: "",
    pointsA: "",
    pointsB: "",
    valueA: "",
    valueB: "",
    verdict: "",
    winner: "auto",
    layout: "band",
    side: "right",
    titleSize: 100,
    itemSize: 100,
    rounds: 3,
    share: 78,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyVsPushParams,
  controls: [
    { key: "nameA", label: "左边(上面)叫什么", type: "text" },
    { key: "nameB", label: "右边(下面)叫什么", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "pointsA", label: "左边的要点(| 隔开,空 = 不要)", type: "text" },
    { key: "pointsB", label: "右边的要点(| 隔开,空 = 不要)", type: "text" },
    { key: "valueA", label: "左边的数值(空 = 不要)", type: "text" },
    { key: "valueB", label: "右边的数值(空 = 不要)", type: "text" },
    { key: "verdict", label: "结论(空 = 不要)", type: "text" },
    {
      key: "winner", label: "谁赢", type: "select",
      options: [{ label: "自动(数值大的,没数值看要点多少,都一样算不分胜负)", value: "auto" }, { label: "左边", value: "a" }, { label: "右边", value: "b" }, { label: "不分胜负", value: "tie" }],
    },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "长什么样", type: "select",
      options: [{ label: "贴底,两块从左右顶", value: "band" }, { label: "人一侧,两块上下顶", value: "column" }, { label: "两头带角的牛当面撞,输的飞出去", value: "ram" }],
    },
    {
      key: "side", label: "一侧版放哪边", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    { key: "titleSize", label: "字号(放不下会缩)", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "itemSize", label: "要点字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "rounds", label: "顶几个回合", type: "range", min: 1, max: 6, step: 1, unit: "回" },
    { key: "share", label: "赢家最后占多少", type: "range", min: 55, max: 88, step: 1, unit: "%" },
    { key: "showEyes", label: "互瞪的眼睛", type: "toggle" },
    ...moveControls("text", "整块"),
  ],
  Component: ZyVsPush,
};

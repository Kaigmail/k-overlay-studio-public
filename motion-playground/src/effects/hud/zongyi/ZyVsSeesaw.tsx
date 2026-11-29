import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eInOut, eOut, Eyes, f2, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, prog, ring, rrect, safeZone, textUnits, useLook, useZyClock, versusData,
  ZyClip, type ZyLookParams, ZyStage,
  sizeOf, headSlots } from "./kit";

export interface ZyVsSeesawParams extends ZyLookParams {
  nameA: string;
  nameB: string;
  title: string;
  pointsA: string;
  pointsB: string;
  valueA: string;
  valueB: string;
  verdict: string;
  /** 谁赢:auto = 数值大的,没数值看要点多少,都一样算 B */
  winner: "auto" | "a" | "b" | "tie";
  /** 贴底大跷跷板 / 人一侧的小跷跷板 / 人两边各吊一块的滑轮 */
  layout: "seesaw" | "side" | "pulley";
  side: "left" | "right";
  titleSize: number;
  itemSize: number;
  /** 轻的被抛多高 */
  toss: number;
  /** 赢的那块比输的大多少 */
  heavy: number;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

/** 跷跷板:轻的先落、板子微微歪;重的砸到另一头,板子猛翻,轻的被抛上天再摔回来 */
function ZyVsSeesaw({ params, playToken }: EffectProps<ZyVsSeesawParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const vs = versusData(params);
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const layout = params.layout ?? "seesaw";
  const pulley = layout === "pulley";
  const small = layout === "side";
  const onRight = params.side !== "left";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const title = (params.title ?? "").trim();
  const verdict = (params.verdict ?? "").trim();
  const W = vs.winner;
  const tie = vs.tie; // 不分胜负:板子不翻,两摞一起落下后平平地晃
  const LS = (1 - W) as 0 | 1;
  const sOf = (i: 0 | 1) => (i === 0 ? -1 : 1);
  const heavy = Math.max(1, Number(params.heavy) || 1.25);
  const fs0 = sizeOf(108, params.titleSize) * (vertical ? 1.05 : 1);

  // 场地
  const col = onRight ? safe.side.right : safe.side.left;
  const px = (pulley ? stage.w / 2 : vertical ? (small ? (onRight ? 710 : 370) : stage.w / 2) : small ? (col.x0 + col.x1) / 2 : stage.w / 2) + dx;
  const gy = (vertical ? 1640 : small ? 1000 : 1052) + dy;
  const L = vertical ? (small ? 320 : 490) : small ? 278 : 780;
  const ph = vertical ? (small ? 90 : 120) : small ? 92 : 112;
  const py = gy - ph;
  const thM = Math.asin(Math.min(0.95, (ph - 6) / L));

  // 字块的尺寸:放得下才行,赢的大一号
  const room = pulley ? (vertical ? 420 : 540) : Math.min(vertical ? 460 : 560, L - 60);
  const sizes = vs.sides.map((s, i) => {
    const k = (i === W && !tie ? heavy : 1) as number;
    const nameFs = Math.max(30, Math.min(fs0 * k, (room * (i === W || tie ? 1 : 0.9)) / (textUnits(s.name || "一") + 0.7)));
    const valueFs = nameFs * 0.62;
    const w = Math.max((textUnits(s.name || "一") + 0.7) * nameFs, s.raw ? (textUnits(s.raw) + 0.7) * valueFs : 0);
    const h = nameFs * 1.46 + (s.raw ? valueFs * 1.12 : 0);
    const pillFs = Math.max(24, nameFs * 0.42) * sizeOf(1, params.itemSize);
    const pills = s.pts.map((text) => ({ text, w: Math.min(room, (textUnits(text) + 1) * pillFs), h: pillFs * 1.5, fs: Math.min(pillFs, room / (textUnits(text) + 1)) }));
    const pillsH = pills.reduce((n, p) => n + p.h + 4, 0);
    return { nameFs, valueFs, w, h, pills, pillsH };
  });

  // 时间表:轻的先落,要点一条条落上去,然后重的整摞砸下来
  const loserPills = sizes[LS].pills.length;
  const fallDur = 0.24;
  const lLand = 0.5;
  const pillStep = 0.17;
  const pillsEnd = lLand + 0.28 + loserPills * pillStep;
  const wStart = pillsEnd + 0.16;
  const wLand = wStart + fallDur;
  const flight = 0.92;
  const launch = wLand + 0.05;
  const backLand = launch + flight;
  const verdictAt = backLand + 0.08;
  const lands = [lLand, wLand, backLand].map(f2).join(",");
  const out = eIn(leaveOf(0.34));
  const tossK = Math.max(0.2, Number(params.toss) || 1);
  const shake = t > wLand ? Math.exp(-(t - wLand) * 12) * Math.sin((t - wLand) * 44) * 14 : 0;

  const pillDrop = (who: 0 | 1, i: number) => {
    // 赢的那摞是一起下来的,不用一条条落
    if (who === W && !tie) return { y: 0, on: true };
    const at = lLand + 0.22 + i * pillStep;
    const p = prog(t, at - 0.12, at);
    return { y: -(1 - eIn(p)) * 240, on: t >= at - 0.12 };
  };
  const stackEl = (who: 0 | 1, style: CSSProperties, sq = 0, eyesLook = 0) => {
    const s = vs.sides[who];
    const z = sizes[who];
    const [bg, fg] = who === W && !tie ? look.tileNot(look.line, 2) : look.tileNot(look.line, 1);
    let up = z.h + 4;
    const showEyes = params.showEyes !== false && who === W && pulley;
    return (
      <div key={who} style={{ position: "absolute", width: 0, height: 0, ...style }}>
        <div
          className="zy-panel zy-surface zy-big"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{
            left: -z.w / 2, top: -z.h, width: z.w, height: z.h, background: bg, color: fg, fontSize: z.nameFs, borderRadius: z.nameFs * 0.3, whiteSpace: "nowrap", transformOrigin: "50% 100%",
            transform: `scale(${f2(1 + sq)},${f2(1 - sq)})`,
          }}
        >
          {s.name}
          {s.raw && <span style={{ fontSize: z.valueFs, lineHeight: 1.1 }}>{s.raw}</span>}
          {showEyes && (
            <span className="zy-ns-eyes" style={{ top: -z.nameFs * 0.42, left: "50%", marginLeft: -z.nameFs * 0.44 }}>
              <Eyes lid={Math.max(0.1, blinkAt(t, verdictAt + 0.5, 2.1))} gx={eyesLook} gy={0.1} style={{ fontSize: z.nameFs * 0.36 }} />
            </span>
          )}
        </div>
        {z.pills.map((pill, i) => {
          const d = pillDrop(who, i);
          const top = -up - pill.h;
          up += pill.h + 4;
          const [pb, pf] = look.tileNot(bg, i + who);
          return (
            <div
              key={i}
              className="zy-panel zy-surface zy-big"
              style={{
                left: -pill.w / 2 + look.jit(i, 6 + who) * 12, top: top + d.y, width: pill.w, height: pill.h, background: pb, color: pf, fontSize: pill.fs, borderRadius: pill.h * 0.3, whiteSpace: "nowrap",
                opacity: d.on ? 1 : 0,
                transform: `rotate(${f2((i % 2 ? 1.6 : -1.6) * look.tilt + look.jit(i, 9 + who) * 2)}deg)`,
              }}
            >
              {pill.text}
            </div>
          );
        })}
      </div>
    );
  };

  const titleSize = Math.max(32, fs0 * 0.56);
  const titleIn = eBack(prog(t, 0.1, 0.34));
  const verdictIn = eBack(prog(t, verdictAt, verdictAt + 0.26));
  const verdictFs = Math.max(34, fs0 * 0.66);
  const heads = headSlots(stage, title, verdict, titleSize, verdictFs);
  const [vBg, vFg] = look.tileNot(look.tileNot(look.line, 2)[0], 3);

  // 滑轮版
  if (pulley) {
    const xOf = (i: 0 | 1) => (vertical ? (i === 0 ? 74 : stage.w - 74) : i === 0 ? (safe.side.left.x0 + safe.side.left.x1) / 2 : (safe.side.right.x0 + safe.side.right.x1) / 2) + dx;
    const blockX = (i: 0 | 1) => (vertical ? xOf(i) + (i === 0 ? sizes[0].w / 2 - 30 : 30 - sizes[1].w / 2) : xOf(i));
    const mid = (vertical ? 1330 : 580) + dy;
    const low = (vertical ? 1640 : 1030) + dy;
    const high = (vertical ? 1240 : 490) + dy;
    const pillWait = lLand + 0.28 + (sizes[0].pills.length + sizes[1].pills.length) * pillStep;
    const slam = Math.max(pillWait, 1.15);
    const rel = t - slam;
    const hangIn = eBack(prog(t, 0.04, 0.42));
    const strain = t < slam ? Math.sin(t * 15) * 16 * eOut(prog(t, 0.5, slam)) * (1 - prog(t, slam - 0.1, slam)) : 0;
    const dropK = eIn(prog(rel, -0.02, 0.16));
    const bob = rel > 0.16 ? ring(rel - 0.16, 13, 3.4) * (vertical ? 34 : 60) : 0;
    const bottomOf = (i: 0 | 1) => {
      const start = tie ? mid : mid + (i === W ? strain : -strain);
      const target = tie ? mid : i === W ? low : high;
      const y = lerp(start, target, dropK);
      const shift = tie ? bob * 0.5 : i === W ? -Math.abs(bob) * 0.5 : bob;
      return y + shift;
    };
    const entryY = (i: 0 | 1) => lerp(-sizes[i].h - sizes[i].pillsH - 60, 0, hangIn) + (hangIn < 1 ? 0 : 0);
    const landed = rel > 0.16 ? ring(rel - 0.16, 26, 9) * 0.18 : 0;
    return (
      <ZyStage look={look} lands={f2(slam + 0.16)}>
        <ZyClip look={look}>
          <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
            {([0, 1] as const).map((i) => {
              const y = bottomOf(i) + (hangIn < 1 ? entryY(i) : 0) - out * 2100 - sizes[i].h - sizes[i].pillsH;
              return <path key={i} className="zy-noodle" d={`M${f2(xOf(i))} -30L${f2(xOf(i) + Math.sin(t * 2.3 + i) * 2)} ${f2(y)}`} />;
            })}
          </svg>
          {([0, 1] as const).map((i) => {
            const b = bottomOf(i);
            const x = blockX(i);
            return stackEl(i, {
              left: x, top: b + (hangIn < 1 ? entryY(i) : 0) - out * 2100,
              transform: `rotate(${f2(i === W || tie ? 0 : Math.sin(rel * 7) * Math.exp(-Math.max(rel, 0) * 2) * (rel > 0 ? 7 : 0) + look.jit(i, 3) * 2)}deg)`,
            }, i === W || tie ? landed : 0, 0);
          })}
        </ZyClip>
        {title && (
          <div
            className="zy-crew"
            style={{
              position: "absolute", margin: 0, left: vertical || pulley ? stage.w / 2 : xOf(0), top: vertical ? safe.band.top.y0 + 30 : 60, fontSize: titleSize, padding: "0.26em 0.66em", translate: "-50% 0", opacity: titleIn > 0 ? 1 : 0,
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
              left: vertical ? blockX(W) : xOf(W), top: low - sizes[W].h - sizes[W].pillsH - verdictFs * 1.7 - sizes[W].nameFs * 0.56, fontSize: verdictFs, padding: "0.26em 0.6em", background: vBg, color: vFg, borderRadius: verdictFs * 0.3, whiteSpace: "nowrap", translate: "-50% 0", ...heads.b, opacity: prog(t, slam + 0.34, slam + 0.35) > 0 ? 1 : 0,
              transform: `rotate(${f2(-3 * look.tilt + look.jit(10) * 3)}deg) scale(${f2(eBack(prog(t, slam + 0.34, slam + 0.6)) * (1 - out))})`,
            }}
          >
            {verdict}
          </div>
        )}
      </ZyStage>
    );
  }

  // 跷跷板版:板子的角度。负数 = 左边低
  const w = sOf(W);
  const tauL = t - lLand;
  let th = 0;
  if (t >= lLand) th = -w * thM * 0.5 * (1 - ring(tauL, 15, 5) * 0.55);
  for (let i = 0; i < loserPills; i++) {
    const at = lLand + 0.22 + i * pillStep;
    if (t >= at) th += -w * thM * (0.34 / Math.max(loserPills, 1)) * (1 - ring(t - at, 20, 9) * 0.7);
  }
  if (tie) th = t >= lLand ? ring(tauL, 15, 5) * thM * 0.1 : 0;
  const held = th;
  const tauW = t - wLand;
  if (!tie && tauW >= 0) {
    const flip = eOut(prog(tauW, 0, 0.1));
    const bounceBack = Math.abs(ring(tauW - 0.1, 17, 5.5)) * (tauW > 0.1 ? 0.2 : 0);
    const backJolt = t > backLand ? Math.abs(ring(t - backLand, 18, 7)) * 0.1 : 0;
    th = lerp(held, w * thM * (1 - bounceBack - backJolt), flip);
  }
  const onPlank = (d: number, theta = th) => ({ x: px + d * Math.cos(theta), y: py + d * Math.sin(theta) });
  const dOf = (i: 0 | 1) => sOf(i) * (L - sizes[i].w / 2 - 14);
  const degOf = (rad: number) => (rad * 180) / Math.PI;

  // 输的这摞
  const lossD = dOf(LS);
  let lossEl;
  {
    const appear = prog(t, lLand - fallDur, lLand);
    const tauSelf = t - lLand;
    const sqFirst = tauSelf > 0 && t < launch ? ring(tauSelf, 24, 9) * 0.2 : 0;
    const launchP = onPlank(lossD, lerp(-w * thM * 0.84, w * thM, 0.25));
    const finalTh = w * thM;
    const landP = onPlank(lossD, finalTh);
    let x: number, y: number, rot: number, sq = sqFirst;
    if (tie || t < launch) {
      const p = onPlank(lossD);
      x = p.x;
      y = p.y - (1 - eIn(appear)) * (vertical ? 480 : 900);
      rot = degOf(th);
    } else if (t < backLand) {
      const k = prog(t, launch, backLand);
      const maxUp = vertical ? Math.max(40, launchP.y - safe.band.bottom.y0 - sizes[LS].h - sizes[LS].pillsH) : (small ? 460 : 400);
      const arc = Math.min(maxUp, (vertical ? 300 : small ? 380 : 340) * tossK);
      x = lerp(launchP.x, landP.x, k);
      y = lerp(launchP.y, landP.y, k) - arc * 4 * k * (1 - k);
      rot = lerp(degOf(thM * -w * 0.5), degOf(finalTh), k) + eInOut(k) * 360 * -w;
      sq = -0.1 * Math.sin(k * Math.PI);
    } else {
      const p = onPlank(lossD);
      x = p.x;
      const hop = Math.abs(Math.sin((t - backLand) * 11)) * Math.exp(-(t - backLand) * 7) * 26;
      y = p.y - hop;
      rot = degOf(th);
      sq = ring(t - backLand, 24, 9) * 0.22;
    }
    lossEl = appear > 0 ? stackEl(LS, { left: x, top: y + out * 700, transform: `rotate(${f2(rot)}deg)`, zIndex: 3 }, sq) : null;
  }
  // 赢的这摞
  const winD = dOf(W);
  let winEl;
  {
    const appear = prog(t, wStart, wLand);
    const p = onPlank(winD);
    const drop = (1 - eIn(appear)) * (vertical ? Math.min(420, py - safe.band.bottom.y0) : 1000);
    const scaleIn = vertical ? lerp(0.5, 1, appear) : 1;
    const sq = tauW > 0 ? ring(tauW, 22, 7) * 0.26 : -0.08;
    winEl = appear > 0 ? stackEl(W, { left: p.x, top: p.y - drop + out * 700, transform: `rotate(${f2(degOf(th))}deg) scale(${f2(scaleIn)})`, zIndex: 4 }, sq) : null;
  }

  const plankIn = eBack(prog(t, 0.02, 0.3));
  const plankD = rrect(px - L * plankIn, py - 17, L * 2 * plankIn, 34, 17);
  const [pivotBg] = look.tileNot(look.line, 0);
  const triW = ph * 1.14;
  const pivotScale = eBack(prog(t, 0, 0.22));
  const sqPivot = tauW > 0 ? ring(tauW, 26, 10) * 0.2 : 0;
  const triPath = `M${f2(px)} ${f2(py - 4)}Q${f2(px + 10)} ${f2(py - 2)} ${f2(px + triW * 0.62)} ${f2(gy - 12)}Q${f2(px + triW * 0.7)} ${f2(gy)} ${f2(px + triW * 0.56)} ${f2(gy)}L${f2(px - triW * 0.56)} ${f2(gy)}Q${f2(px - triW * 0.7)} ${f2(gy)} ${f2(px - triW * 0.62)} ${f2(gy - 12)}Q${f2(px - 10)} ${f2(py - 2)} ${f2(px)} ${f2(py - 4)}Z`;
  const eyeFs = ph * 0.21;
  const gaze = th === 0 ? 0 : (th > 0 ? 1 : -1) * 0.16;
  const rayK = tauW > 0 ? prog(tauW, 0, 0.34) : 0;
  const rayOp = tauW > 0 && rayK < 1 ? 1 - eIn(rayK) : 0;
  const hit = onPlank(winD, w * thM);
  const winTopY = hit.y - sizes[W].h - sizes[W].pillsH;

  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translateY(${f2(shake)}px)` }}>
          <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden style={{ opacity: 1 - out }}>
            <g transform={`translate(${f2(px)} ${f2(gy)}) scale(${f2(pivotScale * (1 + sqPivot))},${f2(pivotScale * (1 - sqPivot))}) translate(${f2(-px)} ${f2(-gy)})`}>
              <MatShape d={triPath} fill={pivotBg} look={look} viewScale={1} />
            </g>
            <g transform={`translate(${f2(px)} ${f2(py)}) rotate(${f2(degOf(th))}) translate(${f2(-px)} ${f2(-py)})`}>
              <MatShape d={plankD} fill={look.line} look={look} viewScale={1} />
            </g>
            {rayOp > 0 && [-1.3, -0.65, 0, 0.65, 1.3].map((a, i) => {
              const r0 = sizes[W].w * 0.55 + eOut(rayK) * 60;
              const r1 = r0 + 44 * (1 - rayK);
              const ang = Math.PI / 2 + (w > 0 ? -1 : 1) * 1.9 + a + look.jit(i, 5) * 0.2;
              return <path key={i} className="zy-ray" style={{ opacity: f2(rayOp) }} d={`M${f2(hit.x + r0 * Math.cos(ang))} ${f2(hit.y - 20 + r0 * Math.sin(ang))}L${f2(hit.x + r1 * Math.cos(ang))} ${f2(hit.y - 20 + r1 * Math.sin(ang))}`} />;
            })}
          </svg>
          {params.showEyes !== false && pivotScale > 0.5 && (
            <span className="zy-ns-eyes" style={{ left: px - eyeFs * 1.21, top: gy - ph * 0.42 - eyeFs * 0.58, opacity: 1 - out }}>
              <Eyes lid={Math.max(0.1, blinkAt(t, 1.3, 2.1))} gx={gaze} gy={0.04} style={{ fontSize: eyeFs }} />
            </span>
          )}
          {lossEl}
          {winEl}
        </div>
      </ZyClip>
      {title && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", margin: 0, left: vertical && !small ? px - w * 250 : px, top: vertical ? safe.band.bottom.y0 : small ? 90 : safe.face.y1 + 24, fontSize: titleSize, padding: "0.26em 0.66em", translate: "-50% 0", opacity: titleIn > 0 ? 1 : 0, zIndex: 5,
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
            left: Math.max(verdictFs * (textUnits(verdict) + 1.2) * 0.5 + 24, Math.min(stage.w - verdictFs * (textUnits(verdict) + 1.2) * 0.5 - 24, hit.x)), top: winTopY - verdictFs * 1.7 - 12, fontSize: verdictFs, padding: "0.26em 0.6em", background: vBg, color: vFg, borderRadius: verdictFs * 0.3, whiteSpace: "nowrap", translate: "-50% 0", opacity: verdictIn > 0 ? 1 : 0, zIndex: 6,
            ...heads.b,
            transform: `rotate(${f2(-3 * look.tilt + look.jit(10) * 3)}deg) scale(${f2(verdictIn * (1 - out))})`,
          }}
        >
          {verdict}
        </div>
      )}
    </ZyStage>
  );
}

export const zyVsSeesawDef: EffectDef<ZyVsSeesawParams> = {
  id: "zy-vs-seesaw",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyVsSeesaw",
  description: "跷跷板 · 轻的先落,重的砸到另一头,板子猛翻把轻的抛上天再摔回来;也能换成人两边各吊一块的滑轮",
  tags: ["对撞并置"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "versus",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    nameA: "旧做法",
    nameB: "新做法",
    title: "",
    pointsA: "",
    pointsB: "",
    valueA: "",
    valueB: "",
    verdict: "",
    winner: "auto",
    layout: "seesaw",
    side: "right",
    titleSize: 100,
    itemSize: 100,
    toss: 1,
    heavy: 1.25,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyVsSeesawParams,
  controls: [
    { key: "nameA", label: "左边叫什么", type: "text" },
    { key: "nameB", label: "右边叫什么", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "pointsA", label: "左边的要点(| 隔开,空 = 不要)", type: "text" },
    { key: "pointsB", label: "右边的要点(| 隔开,空 = 不要)", type: "text" },
    { key: "valueA", label: "左边的数值(空 = 不要)", type: "text" },
    { key: "valueB", label: "右边的数值(空 = 不要)", type: "text" },
    { key: "verdict", label: "结论(空 = 不要)", type: "text" },
    {
      key: "winner", label: "哪边重", type: "select",
      options: [{ label: "自动(数值大的,没数值看要点多少,都一样算不分胜负)", value: "auto" }, { label: "左边", value: "a" }, { label: "右边", value: "b" }, { label: "不分胜负", value: "tie" }],
    },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "长什么样", type: "select",
      options: [{ label: "贴底大跷跷板", value: "seesaw" }, { label: "人一侧的小跷跷板", value: "side" }, { label: "人两边各吊一块的滑轮", value: "pulley" }],
    },
    {
      key: "side", label: "小跷跷板放哪边", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    { key: "titleSize", label: "字号(放不下会缩)", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "itemSize", label: "要点字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "toss", label: "轻的被抛多高", type: "range", min: 0.3, max: 1.6, step: 0.1, unit: "倍" },
    { key: "heavy", label: "重的那块大多少", type: "range", min: 1, max: 1.8, step: 0.05, unit: "倍" },
    { key: "showEyes", label: "支点上的眼睛", type: "toggle" },
    ...moveControls("text", "整块"),
  ],
  Component: ZyVsSeesaw,
};

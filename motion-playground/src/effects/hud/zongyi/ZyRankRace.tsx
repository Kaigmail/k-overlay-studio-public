import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { withUnit } from "../../cardNumber";
import {
  blinkAt, cl, eBack, eIn, eOut, Eyes, f2, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, moveControls, moveDefaults, prog, ring, textUnits, useLook, useZyClock,
  ZyClip, type ZyLookParams, ZyStage,
  sizeOf, foldRank, parseRankRows } from "./kit";

export interface ZyRankRaceParams extends ZyLookParams {
  items: string;
  title: string;
  unit: string;
  note: string;
  /** 分道 / 同一条跑道 / 斜坡上跑 */
  layout: "lanes" | "single" | "ramp";
  /** 跑向哪边 */
  side: "left" | "right";
  titleSize: number;
  /** 第几秒鸣枪 */
  startAt: number;
  /** 跑几秒 */
  raceDur: number;
  /** 你追我赶的程度 */
  drama: number;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

/** 字块赛跑:贴底的跑道,名字块长出两条面条腿赛跑,脚步跟着位移走不打滑,第一名撞断终点线 */
function ZyRankRace({ params, playToken }: EffectProps<ZyRankRaceParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const rows = foldRank(parseRankRows(params.items).map((r) => ({ ...r, v: Math.max(0, r.v) })), 5);
  if (!rows.length) return null;
  const n = rows.length;
  const title = (params.title ?? "").trim();
  const unit = (params.unit ?? "").trim();
  const note = (params.note ?? "").trim();
  const vertical = stage.h > stage.w;
  const layout = params.layout ?? "lanes";
  const single = layout === "single";
  const ramp = layout === "ramp";
  const toLeft = params.side === "left";
  const dir = toLeft ? -1 : 1;
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;

  const max = Math.max(...rows.map((r) => r.v), 0.0001);
  const winner = rows.reduce((b, r) => (r.v > rows[b].v ? r.i : b), 0);
  const margin = vertical ? 50 : 64;
  const L = ramp ? (vertical ? 860 : 900) : stage.w - margin * 2 - (vertical ? 20 : 60);
  const laneH = single ? (vertical ? 240 : 210) : Math.min(vertical ? 170 : 124, (vertical ? 560 : 330) / n);
  const groundY = (vertical ? 1640 : 1040) + dy;
  const rampIn = ramp ? (vertical ? 130 : 110) : 0;
  const X = (v: number) => (toLeft ? stage.w - margin - rampIn - v : margin + rampIn + v) + dx;
  const laneY = (i: number) => (single ? groundY : groundY - (n - 1 - i) * laneH);

  const longest = Math.max(...rows.map((r) => textUnits(r.name)), 2);
  const want = sizeOf(56, params.titleSize) * (vertical ? 1.18 : 1);
  const fs = Math.max(26, Math.min(want, laneH * 0.42, (L * 0.3) / (longest + 0.8)));
  const tileH = fs * 1.4;
  const legH = Math.max(26, Math.min(laneH - tileH - 8, fs * 0.92));
  const tileW = (i: number) => (textUnits(rows[i].name) + 0.8) * fs;

  const startAt = Math.max(0.5, Number(params.startAt) || 0.86);
  const raceDur = Math.max(0.6, Number(params.raceDur) || 2.1);
  const raceEnd = startAt + raceDur;
  const drama = Math.max(0, Number(params.drama) ?? 1);
  const seedOf = (i: number) => (look.seed ? look.jit(i, 11) * 2 : 0);

  // 位置只和时间有关;赛跑中段互相超,冲线时才分出谁第一
  const progAt = (i: number, s: number) => {
    const x = prog(s, startAt, raceEnd);
    const K = i === winner ? 1 : lerp(0.2, 0.96, rows[i].v / max);
    const e = 1 - Math.pow(1 - x, 1.5);
    const wob = Math.sin(x * Math.PI * 2 * 1.5 + i * 2.1 + seedOf(i)) * x * (1 - x) * 0.42 * drama;
    const lag = i === winner ? -0.14 * drama * Math.sin(x * Math.PI) : 0.05 * drama * Math.sin(x * Math.PI);
    return cl(K * (e + wob * 0.5 + lag));
  };
  const out = eIn(leaveOf(0.48));
  const runOut = 34;
  const posAt = (i: number, s: number) => {
    const w = tileW(i);
    const onTrack = progAt(i, s) * (L - w + (i === winner ? runOut : 0));
    return onTrack + out * (stage.w + w);
  };
  const lands = [f2(startAt), f2(raceEnd)].join(",");

  const trackIn = eOut(prog(t, 0, 0.42));
  const snapLead = L + 12;
  const winnerLead = posAt(winner, t) + tileW(winner);
  const snapS = (() => {
    // 第一名鼻尖过线的时刻,倒推出来用于撞线之后的动作
    for (let s = startAt; s <= raceEnd; s += 1 / 60) if (posAt(winner, s) + tileW(winner) >= snapLead) return s;
    return raceEnd;
  })();
  const tauSnap = t - snapS;
  const snapped = tauSnap >= 0;

  const topY = single ? groundY - laneH * 1.1 : laneY(0) - laneH * 0.96;
  const tapeTopY = topY - 8;
  const postX = X(L);

  const tiles = rows.map((row, i) => {
    const w = tileW(i);
    const dropAt = 0.14 + i * 0.09;
    const dropP = prog(t, dropAt, dropAt + 0.2);
    if (dropP <= 0) return null;
    const pos = posAt(i, t);
    const vel = (pos - posAt(i, t - 1 / 60)) * 60;
    const speedK = cl(Math.abs(vel) / 620);
    const phase = pos / (fs * 1.45);
    const ground = laneY(i);
    const [bg, fg] = single ? look.tile(i) : look.tileNot(look.panel, i);
    const legGrow = eBack(prog(t, dropAt + 0.26, dropAt + 0.5));
    const crouch = Math.sin(prog(t, startAt - 0.22, startAt) * Math.PI) * 0.4;
    const bob = Math.abs(Math.sin(phase * Math.PI)) * 9 * speedK;
    const lean = speedK * 9 + look.jit(i, 5) * 2 + (i % 2 ? 1.2 : -1.2) * look.tilt;
    // 同一条跑道上名次相邻的几块会挤在一起叠字:隔一名换一双长腿,把名字架高一层
    const rankOf = rows.filter((r) => r.v > row.v || (r.v === row.v && r.i < i)).length;
    const stilt = single && rankOf % 2 === 1 ? tileH * 1.12 : 0;
    const hipY = -(legH + stilt) * legGrow * (1 - crouch) - bob;
    const stride = fs * 0.72;
    const lift = legH * 0.72;
    const hipGap = Math.min(w * 0.22, fs * 0.5);
    const leg = (sign: number, off: number) => {
      const a = phase * Math.PI + off;
      const fx = sign * hipGap * 0.5 + stride * Math.cos(a) * speedK;
      const fy = -Math.max(0, Math.sin(a)) * lift * speedK;
      const hx = sign * hipGap * 0.5;
      const kx = (hx + fx) / 2 + fs * 0.26 * (0.3 + speedK);
      const ky = (hipY + fy) / 2 + Math.abs(fy) * 0.1;
      return (
        <g key={sign}>
          <path d={`M${f2(hx)} ${f2(hipY + 3)}Q${f2(kx)} ${f2(ky)} ${f2(fx)} ${f2(fy)}`} className="zy-noodle" style={{ strokeWidth: Math.max(9, fs * 0.2) }} />
          <path d={`M${f2(fx - 4)} ${f2(fy)}h${f2(fs * 0.34)}`} stroke="#111014" strokeWidth={Math.max(10, fs * 0.22)} strokeLinecap="round" />
        </g>
      );
    };
    const dropY = (1 - eOut(dropP)) * -260;
    const landSq = ring(t - (dropAt + 0.2), 24, 10) * 0.16 * (t > dropAt + 0.2 ? 1 : 0);
    const stopTau = t - raceEnd;
    const brakeHop = i === winner && snapped ? Math.abs(Math.sin(tauSnap * 9)) * Math.exp(-tauSnap * 3) * laneH * 0.55 : 0;
    const puffs = speedK > 0.2 ? [0.1, 0.2, 0.3].map((age, k) => {
      const back = posAt(i, t - age);
      return (
        <circle
          key={k}
          cx={f2((back - pos) * dir - fs * 0.2 * dir)}
          cy={f2(-age * 40 - 4)}
          r={f2(Math.max(0, (0.34 - age) * fs * 0.6 * speedK))}
          fill="#ffffff"
          fillOpacity={0.56 - age}
        />
      );
    }) : null;
    const tileX = X(pos + w / 2);
    const valShown = withUnit(row.raw, row.num, unit);
    const chipP = eBack(prog(stopTau, i === winner ? 0.02 : 0.1, i === winner ? 0.28 : 0.34));
    const chipSize = fs * (i === winner ? 0.82 : 0.68);
    const [chipBg, chipFg] = i === winner ? look.tileNot(bg, 1) : ["#111014", "#ffffff"];
    const behind = i === winner || pos + w + chipSize * 3 > L;
    const eyeSize = Math.max(18, fs * 0.34);
    return (
      <div key={i} className="zy-rr-runner" style={{ left: tileX, top: ground + dropY - brakeHop, zIndex: i === winner ? 6 : 5 - i }}>
        <svg className="zy-arrow zy-mat" width="1" height="1" style={{ inset: "auto", left: 0, top: 0, width: 1, height: 1 }} aria-hidden>
          <g transform={`scale(${dir} 1)`}>
            {puffs && <g transform="scale(1 1)">{puffs}</g>}
            {legGrow > 0 && <><g>{leg(-1, Math.PI)}</g><g>{leg(1, 0)}</g></>}
          </g>
        </svg>
        <div
          className="zy-panel zy-surface zy-big"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{
            left: -w / 2, top: hipY - tileH, width: w, height: tileH, fontSize: fs, background: bg, color: fg, borderRadius: fs * 0.36, whiteSpace: "nowrap", transformOrigin: "50% 100%",
            transform: `rotate(${f2(lean * dir)}deg) scale(${f2(1 + landSq)},${f2(1 - landSq + crouch * -0.1)})`,
          }}
        >
          {row.name}
          {i === winner && params.showEyes !== false && (
            <span className="zy-ns-eyes" style={{ top: -eyeSize * 1.0, left: "50%", marginLeft: -eyeSize * 1.2 }}>
              <Eyes lid={Math.max(0.12, blinkAt(t, raceEnd + 0.6, 2.2))} gx={0.15 * dir} gy={0} style={{ fontSize: eyeSize }} />
            </span>
          )}
        </div>
        {valShown && stopTau > 0 && (
          <span
            className="zy-panel zy-big zy-surface"
            style={{
              top: hipY - tileH / 2, fontSize: chipSize, padding: "0.18em 0.42em", borderRadius: "0.4em", background: chipBg, color: chipFg, whiteSpace: "nowrap",
              ...(behind === !toLeft ? { right: w / 2 + fs * 0.2 } : { left: w / 2 + fs * 0.2 }),
              transform: `translateY(-50%) scale(${f2(chipP * (1 - out))})`,
            }}
          >
            {valShown}
          </span>
        )}
      </div>
    );
  });

  // 跑道线、终点柱和终点线
  const laneList = single ? [0] : rows.map((_, i) => i);
  const trackEl = laneList.map((i) => {
    const y = laneY(i);
    const x0 = X(0);
    const x1 = X(L * trackIn);
    return <path key={i} d={`M${f2(x0)} ${f2(y + 6)}L${f2(x1)} ${f2(y + 6)}`} stroke={look.panel} strokeWidth={Math.max(9, fs * 0.2)} strokeLinecap="round" strokeOpacity={1 - out} />;
  });
  const postW = Math.max(22, fs * 0.42);
  const postTop = tapeTopY;
  const postH = groundY + 12 - postTop;
  const cell = postW / 2;
  const checker = Array.from({ length: Math.ceil(postH / cell) }, (_, r) => [0, 1].map((c) => (
    (r + c) % 2 === 0 ? <rect key={`${r}-${c}`} x={f2(postX - postW / 2 + c * cell)} y={f2(postTop + r * cell)} width={f2(cell)} height={f2(cell)} fill="#111014" /> : null
  )));
  const postIn = eBack(prog(t, 0.2, 0.5));
  const tapeY = laneY(single ? 0 : winner) - legH - tileH * 0.55;
  const tapeLead = X(winnerLead);
  const reachedTape = dir > 0 ? tapeLead > postX : tapeLead < postX;
  const tape = (() => {
    if (t < 0.5) return null;
    const stretch = Math.min(1, Math.abs(tapeLead - postX) / 40);
    if (!snapped) {
      const cx = reachedTape ? tapeLead : postX;
      return <path d={`M${f2(postX)} ${f2(postTop)}Q${f2(cx + (reachedTape ? (tapeLead - postX) * stretch : 0))} ${f2(tapeY)} ${f2(postX)} ${f2(groundY)}`} className="zy-noodle" style={{ strokeWidth: 10 }} />;
    }
    const back = eOut(prog(tauSnap, 0, 0.3));
    const whip = ring(tauSnap, 28, 6) * 60 * dir;
    const mid = (postTop + groundY) / 2;
    return (
      <>
        <path d={`M${f2(postX)} ${f2(postTop)}Q${f2(postX + whip)} ${f2(lerp(tapeY, postTop + 40, back))} ${f2(postX - dir * 40 * back + whip * 0.5)} ${f2(lerp(mid - 8, postTop + 80, back))}`} className="zy-noodle" style={{ strokeWidth: 10 }} />
        <path d={`M${f2(postX)} ${f2(groundY)}Q${f2(postX - whip)} ${f2(lerp(tapeY, groundY - 40, back))} ${f2(postX - dir * 40 * back - whip * 0.5)} ${f2(lerp(mid + 8, groundY - 60, back))}`} className="zy-noodle" style={{ strokeWidth: 10 }} />
      </>
    );
  })();

  const rayP = snapped ? prog(tauSnap, 0, 0.38) : 0;
  const rays = rayP > 0 && rayP < 1 ? Array.from({ length: 9 }, (_, i) => {
    const a = -Math.PI / 2 + ((i - 4) / 8) * Math.PI * 1.1 * dir;
    const r0 = fs * 1.5 + eOut(rayP) * 70;
    const r1 = r0 + 56 * (1 - rayP);
    return <path key={i} className="zy-ray" d={`M${f2(postX + r0 * Math.cos(a))} ${f2(tapeY + r0 * Math.sin(a))}L${f2(postX + r1 * Math.cos(a))} ${f2(tapeY + r1 * Math.sin(a))}`} />;
  }) : null;

  const rampDeg = ramp ? (vertical ? -14 : -15) * dir : 0;
  const pivotX = X(0);
  const titleSize = Math.max(30, fs * 0.72);
  const titleIn = eBack(prog(t, 0.08, 0.32));
  const noteIn = eBack(prog(t, raceEnd + 0.2, raceEnd + 0.44));
  const headY = (ramp ? groundY - L * Math.sin((15 * Math.PI) / 180) * 0.5 : topY - titleSize * 1.1);
  const crewEdge = toLeft ? { right: margin - dx } : { left: margin + dx };

  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transformOrigin: `${f2(pivotX)}px ${f2(groundY)}px`, transform: ramp ? `rotate(${rampDeg}deg)` : undefined }}>
          <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
            {trackEl}
            {postIn > 0 && out < 0.98 && (
              <g transform={`translate(0 ${f2(out * 400)})`} style={{ transformBox: "fill-box" }}>
                <rect x={f2(postX - postW / 2)} y={f2(postTop)} width={f2(postW)} height={f2(postH * postIn)} fill="#ffffff" />
                {postIn >= 1 && checker}
                {tape}
              </g>
            )}
            {rays}
          </svg>
          {tiles}
        </div>
      </ZyClip>
      {title && (
        <div
          className="zy-crew"
          style={{ position: "absolute", margin: 0, top: ramp ? groundY - titleSize * 2 : headY - titleSize * 1.4, fontSize: titleSize, padding: "0.26em 0.66em", ...(ramp ? (toLeft ? { left: margin } : { right: margin }) : crewEdge), opacity: titleIn > 0 ? 1 : 0, transform: `rotate(${f2(-1.2 * look.tilt + look.jit(8) * 2)}deg) scale(${f2(titleIn * (1 - out))})` }}
        >
          {title}
        </div>
      )}
      {note && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", margin: 0, fontSize: titleSize * 0.84, padding: "0.26em 0.66em",
            top: ramp ? groundY - titleSize * (title ? 3.5 : 2) : headY - titleSize * 1.32,
            ...(ramp ? (toLeft ? { left: margin } : { right: margin }) : title ? (toLeft ? { right: margin + (textUnits(title) + 1.8) * titleSize - dx } : { left: margin + (textUnits(title) + 1.8) * titleSize + dx }) : crewEdge),
            opacity: noteIn > 0 ? 1 : 0,
            transform: `rotate(${f2(1.2 * look.tilt + look.jit(9) * 2)}deg) scale(${f2(noteIn * (1 - out))})`,
          }}
        >
          {note}
        </div>
      )}
    </ZyStage>
  );
}

export const zyRankRaceDef: EffectDef<ZyRankRaceParams> = {
  id: "zy-rank-race",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyRankRace",
  description: "字块赛跑 · 贴底跑道,名字块长出面条腿赛跑,你追我赶,第一名撞断终点线,跑多远看数值",
  tags: ["对撞并置"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "rank",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "方案一,92|方案二,78|方案三,61",
    title: "",
    unit: "",
    note: "",
    layout: "lanes",
    side: "right",
    titleSize: 100,
    startAt: 0.86,
    raceDur: 2.1,
    drama: 1,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyRankRaceParams,
  controls: [
    { key: "items", label: "内容(名称,数值。| 隔开,超过 5 个的并进最后一个;跑多远看数值,最大的撞线)", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "unit", label: "单位(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "长什么样", type: "select",
      options: [{ label: "分道贴底", value: "lanes" }, { label: "同一条跑道,谁在前一眼看清", value: "single" }, { label: "角落里斜坡往上跑", value: "ramp" }],
    },
    {
      key: "side", label: "跑向哪边", type: "select",
      options: [{ label: "往右跑", value: "right" }, { label: "往左跑", value: "left" }],
    },
    { key: "titleSize", label: "名字字号(放不下会缩)", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "startAt", label: "第几秒起跑", type: "range", min: 0.5, max: 4, step: 0.05, unit: "s" },
    { key: "raceDur", label: "跑几秒", type: "range", min: 0.8, max: 6, step: 0.1, unit: "s" },
    { key: "drama", label: "你追我赶的程度", type: "range", min: 0, max: 2, step: 0.1, unit: "倍" },
    { key: "showEyes", label: "第一名头上的眼睛", type: "toggle" },
    ...moveControls("text", "跑道"),
  ],
  Component: ZyRankRace,
};

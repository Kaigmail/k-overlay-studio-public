import { useId, type ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, cl, eBack, eIn, eInOut, eOut, Eyes, f2, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, prand, prog, ring, safeZone,
  textUnits, wrapStyle, useLook, useZyClock, type ZyLookParams, ZyStage,
  sizeOf, parseShareRows,
} from "./kit";

export interface ZyShareTubeParams extends ZyLookParams {
  items: string;
  title: string;
  note: string;
  /** 一只异形瓶(多条就分层)/ 一排试管(每条一根)/ 贴边一根通天长管 */
  layout: "bottle" | "tubes" | "wall";
  /** 瓶子的外形 */
  vessel: "gourd" | "flask" | "jug";
  side: "left" | "right";
  titleSize: number;
  /** 灌多久 */
  pour: number;
  /** 水面晃多大 */
  slosh: number;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

/** 半宽(占瓶宽的比例),v 从瓶底 0 到瓶肩 1 */
const PROFILE: Record<string, (v: number) => number> = {
  gourd: (v) => 0.13 + 0.35 * Math.exp(-Math.pow((v - 0.28) / 0.25, 2)) + 0.18 * Math.exp(-Math.pow((v - 0.82) / 0.12, 2)),
  flask: (v) => lerp(0.5, 0.15, Math.pow(v, 0.85)),
  jug: (v) => (v < 0.66 ? 0.44 : lerp(0.44, 0.17, eInOut((v - 0.66) / 0.34))),
  tube: () => 0.5,
};
const CORNER = 0.05;
/** 瓶底圆一下:靠近 0 时半宽收进去 */
const hwAt = (kind: string, v: number, round = CORNER) => PROFILE[kind](v) * (v < round ? Math.sqrt(Math.max(0.001, 1 - Math.pow(1 - v / round, 2))) : 1);
const N_SAMPLES = 80;
/** 按容量算水位:瓶子哪儿粗,水面就涨得慢。刻度也因此不等距,这是真的 */
const volTable = (kind: string, round: number) => {
  const table = [0];
  for (let i = 1; i <= N_SAMPLES; i++) {
    const hw = hwAt(kind, (i - 0.5) / N_SAMPLES, round);
    table.push(table[i - 1] + hw);
  }
  return table.map((v) => v / table[N_SAMPLES]);
};
const levelAt = (table: number[], f: number) => {
  const x = cl(f);
  let i = 1;
  while (i < N_SAMPLES && table[i] < x) i++;
  return (i - 1 + (x - table[i - 1]) / Math.max(1e-6, table[i] - table[i - 1])) / N_SAMPLES;
};
const bodyPath = (kind: string, w: number, h: number, neckH: number, round: number) => {
  const pts: string[] = [];
  for (let i = 0; i <= N_SAMPLES; i++) {
    const v = i / N_SAMPLES;
    pts.push(`${f2(hwAt(kind, v, round) * w)} ${f2(-v * h)}`);
  }
  const hwTop = hwAt(kind, 1, round) * w;
  pts.push(`${f2(hwTop)} ${f2(-h - neckH)}`, `${f2(-hwTop)} ${f2(-h - neckH)}`);
  for (let i = N_SAMPLES; i >= 0; i--) {
    const v = i / N_SAMPLES;
    pts.push(`${f2(-hwAt(kind, v, round) * w)} ${f2(-v * h)}`);
  }
  return `M${pts.join("L")}Z`;
};

/** 灌到一半时显示几:小数位跟写的一样 */
const showAs = (raw: string, v: number) => v.toFixed((raw.split(".")[1] ?? "").length);

/** 灌水位:龙头打开,色水灌进异形瓶,水面晃着涨,涨到目标线那条线才停,数跟着往上跳 */
function ZyShareTube({ params, playToken }: EffectProps<ZyShareTubeParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const rows = parseShareRows(params.items, (params.layout ?? "bottle") === "tubes");
  if (!rows.length) return null;
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();
  const zone = safeZone(stage);
  const vertical = zone.vertical;
  const layout = params.layout ?? "bottle";
  const onRight = params.side === "right";
  const mirror = onRight ? -1 : 1;
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const pourDur = Math.max(0.5, Number(params.pour) || 1.5);
  const sloshK = Math.max(0, Number(params.slosh) ?? 1);
  const fs = sizeOf(92, params.titleSize) * (vertical ? 1.12 : 1);
  const out = eIn(leaveOf(0.34));
  const leaveTag = eIn(leaveOf(0.2));

  const dropIn = eBack(prog(t, 0, 0.28));
  const pourAt = 0.42;
  const fillEnd = pourAt + pourDur;
  const lands = [f2(0.28), f2(fillEnd)].join(",");
  const bodyTau = t - 0.28;
  const landSq = ring(bodyTau, 22, 9) * 0.06;

  type V = {
    key: number; x: number; base: number; w: number; h: number; neck: number; kind: string; round: number;
    layers: { color: string; frac: number; row: typeof rows[number]; from: number; to: number }[]; delay: number;
  };

  const tileCols = (i: number) => look.tileNot(look.panel, i);
  const vessels: V[] = [];
  const sum = rows.reduce((s, r) => s + r.value, 0);
  const norm = sum > 100 ? 100 / sum : 1;
  if (layout === "tubes") {
    // 超过 6 根的并进最后一根:数值相加,名字接起来,一个都不丢
    const tubeRows = rows.length <= 6 ? rows : [...rows.slice(0, 5), (() => {
      const rest = rows.slice(5);
      const value = rest.reduce((s, r) => s + r.value, 0);
      const shown = String(Math.round(value * 10) / 10);
      return { name: rest.map((r) => r.name).filter(Boolean).join("、"), value, shown, raw: shown, text: rest.every((r) => r.text !== undefined) ? rest.map((r) => r.text).filter(Boolean).join("、") : undefined };
    })()];
    const n = tubeRows.length;
    const usable = vertical ? 900 : 1000;
    const tw = Math.min(vertical ? 200 : 170, usable / n - 34);
    const span = n * (tw + 34);
    const leftX = (vertical ? (stage.w - span) / 2 : onRight ? stage.w - 60 - span : 60) + (tw + 34) / 2;
    const h = vertical ? 420 : 280;
    const base = vertical ? 1580 : 992;
    tubeRows.forEach((r, i) => {
      const delay = i * Math.min(0.26, 0.9 / n);
      vessels.push({
        key: i, x: leftX + i * (tw + 34), base, w: tw, h, neck: 30, kind: "tube", round: 0.14,
        layers: [{ color: tileCols(i)[0], frac: cl(r.value / 100), row: r, from: pourAt + delay, to: fillEnd + delay * 0.6 }], delay,
      });
    });
  } else {
    const wall = layout === "wall";
    const w = wall ? (vertical ? 92 : 148) : vertical ? 340 : 310;
    const h = wall ? (vertical ? 1280 : 900) : vertical ? 440 : 520;
    const base = wall ? (vertical ? 1660 : 1020) : vertical ? 1620 : 1000;
    const x = wall
      ? (onRight ? stage.w - (vertical ? 40 : 64) - w / 2 : (vertical ? 40 : 64) + w / 2)
      : vertical ? (onRight ? stage.w - 60 - w / 2 : 60 + w / 2) : onRight ? stage.w - 74 - w / 2 : 74 + w / 2;
    const kind = wall ? "tube" : (params.vessel ?? "gourd");
    let acc = 0;
    const totalF = Math.max(0.001, sum * norm);
    let at = pourAt;
    // 一只瓶里叠超过 5 层,标签就排不下了:多的并进最后一层,名字接起来,一个都不丢
    const fold = (src: typeof rows, cap: number) => src.length <= cap ? src : [...src.slice(0, cap - 1), (() => {
      const rest = src.slice(cap - 1);
      const value = rest.reduce((s, r) => s + r.value, 0);
      const shown = String(Math.round(value * 10) / 10);
      return { name: rest.map((r) => r.name).filter(Boolean).join("、"), value, shown, raw: shown, text: rest.every((r) => r.text !== undefined) ? rest.map((r) => r.text).filter(Boolean).join("、") : undefined };
    })()];
    const layers = fold(rows, 5).map((r, i) => {
      const frac = (r.value * norm) / 100;
      const span = pourDur * ((r.value * norm) / totalF);
      const layer = { color: tileCols(i)[0], frac: acc + frac, row: r, from: at, to: at + span };
      acc += frac;
      at += span;
      return layer;
    });
    vessels.push({ key: 0, x, base, w, h, neck: wall ? 20 : h * 0.1, kind, round: wall ? 0.06 : CORNER, layers, delay: 0 });
  }

  const tagEls: ReactNode[] = [];

  const vesselEl = (v: V) => {
    const table = volTable(v.kind, v.round);
    const top = v.layers[v.layers.length - 1];
    const levelY = (f: number) => -levelAt(table, f) * v.h;
    const clipId = `zy-st-${uid}-${v.key}`;
    const body = bodyPath(v.kind, v.w, v.h, v.neck, v.round);
    const inP = v.delay ? eBack(prog(t, v.delay * 0.5, v.delay * 0.5 + 0.28)) : dropIn;
    const sq = landSq;
    const tipOut = out * (stage.h - v.base + v.h + v.neck + 80);

    // 每层有自己的水位,倒完一层再倒下一层
    const prevF = (i: number) => (i ? v.layers[i - 1].frac : 0);
    const flow = (i: number) => {
      const l = v.layers[i];
      const p = prog(t, l.from, l.to);
      // 快到线时放慢,像拧紧龙头
      const k = p < 0.82 ? p * 1.08 : 0.8856 + (1 - Math.pow(1 - (p - 0.82) / 0.18, 2)) * 0.1144;
      return lerp(prevF(i), l.frac, cl(k));
    };
    const running = t >= v.layers[0].from && t < top.to;
    const tauEnd = t - top.to;
    const amp = (running ? 13 + look.jit(3) * 3 : 13 * Math.exp(-Math.max(0, tauEnd) * 2.6) * Math.cos(Math.max(0, tauEnd) * 8.5) + 2.2) * sloshK * Math.min(1, v.w / 160);
    const tiltWave = (running ? 0.03 : 0.08 * Math.exp(-Math.max(0, tauEnd) * 2.6) * Math.sin(Math.max(0, tauEnd) * 7)) * sloshK;
    const surf = (y: number, phase: number) => {
      const hw = v.w * 0.62;
      const pts: string[] = [];
      for (let i = 0; i <= 28; i++) {
        const x = -hw + (i / 28) * hw * 2;
        const wy = y + Math.sin(x / (v.w * 0.17) + t * 8 + phase) * amp + Math.sin(x / (v.w * 0.31) - t * 5 + phase) * amp * 0.5 + tiltWave * x;
        pts.push(`${f2(x)} ${f2(wy)}`);
      }
      return `M${f2(-hw)} 40L${pts.join("L")}L${f2(hw)} 40Z`;
    };

    const curTopY = levelY(flow(v.layers.length - 1));
    const hwTop = hwAt(v.kind, 1, v.round) * v.w;
    const streamW = Math.max(12, Math.min(hwTop * 0.74, v.w * 0.16));
    const faucetY = -v.h - v.neck;
    const faucetIn = eBack(prog(t, v.layers[0].from - 0.18, v.layers[0].from - 0.02));
    const faucetOff = eIn(prog(t, top.to + 0.24, top.to + 0.46));
    const stream0 = faucetY + (t > top.to ? eIn(prog(t, top.to, top.to + 0.22)) * (curTopY - faucetY) : 0);
    const curLayer = v.layers.find((l) => t < l.to) ?? top;
    const streamOn = t >= v.layers[0].from && t < top.to + 0.22;

    const seed = look.seed || 7;
    const bubbles = Array.from({ length: 7 }, (_, i) => {
      const speed = 90 + prand(seed, i, 51) * 100;
      const ph = prand(seed, i, 52);
      const span = Math.max(40, -curTopY);
      const y = -(((t * speed) / span + ph) % 1) * span;
      const x = (prand(seed, i, 53) - 0.5) * v.w * 0.5 + Math.sin(t * 4 + i) * 7;
      return <circle key={i} cx={f2(x)} cy={f2(y)} r={f2(Math.max(3, v.w * (0.014 + prand(seed, i, 54) * 0.018)))} fill="#ffffff" fillOpacity={running ? 0.42 : 0.42 * (1 - prog(t, top.to, top.to + 0.5))} />;
    });

    const ticks = [0.25, 0.5, 0.75].map((f) => {
      const y = levelY(f);
      const hw = hwAt(v.kind, levelAt(table, f), v.round) * v.w;
      return <path key={f} d={`M${f2(-hw + v.w * 0.04)} ${f2(y)}h${f2(Math.max(14, v.w * 0.09))}`} stroke={look.panelInk} strokeOpacity={0.55} strokeWidth={Math.max(3, v.w * 0.012)} strokeLinecap="round" />;
    });

    const single = v.layers.length === 1;
    const targetF = top.frac;
    const targetY = levelY(targetF);
    const targetHw = hwAt(v.kind, levelAt(table, targetF), v.round) * v.w;
    const lineIn = eOut(prog(t, pourAt - 0.2, pourAt));

    // 标签:单条跟着水面走,数往上跳;多条每层倒满时在层顶弹一个
    const tagSize = layout === "tubes" ? Math.min(fs * 0.62, v.w / 2.6) : (layout === "wall" ? fs * 0.92 : fs) * (v.layers.length > 1 ? 0.72 : 1);
    let prevTagY = Infinity;
    v.layers.forEach((l, i) => {
      const levelNow = flow(i);
      const reached = t >= l.from;
      if (!reached) return;
      const toward = onRight ? -1 : 1;
      const tagW = (textUnits(l.row.text !== undefined ? l.row.text : `${l.row.raw}%`) * 0.66 + 0.6) * tagSize;
      const myHw = hwAt(v.kind, levelAt(table, l.frac), v.round) * v.w;
      let y = v.base + levelY(levelNow);
      const tubes = layout === "tubes";
      const x = tubes ? v.x : v.x + toward * (Math.max(hwTop, myHw) + 26 + tagW / 2);
      if (layout === "wall" && vertical) y = Math.max(y, zone.face.y1 + tagSize);
      // 多层时标签不叠:名字胶囊也算高度,往上让
      if (i > 0) y = Math.min(y, prevTagY - tagSize * 2.05);
      prevTagY = y;
      // 试管的数当浮标漂在水面上,不挡龙头
      const tubesY = tubes ? Math.min(y, v.base - tagSize * 0.72) : y;
      const landTau = t - l.to;
      const pop = landTau > 0 ? ring(landTau, 22, 9) * 0.14 : 0;
      const [bg, fg] = look.tileNot(l.color, 2 + i);
      const shown = showAs(l.row.raw, l.row.value * (l.frac > prevF(i) ? cl((levelNow - prevF(i)) / (l.frac - prevF(i))) : 1));
      tagEls.push(
        <div
          key={`${v.key}-${i}`}
          className="zy-panel zy-big zy-surface"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{
            left: x + dx, top: tubesY + dy, width: tagW, height: tagSize * 1.22, marginLeft: -tagW / 2, marginTop: -tagSize * 0.61, fontSize: tagSize, background: bg, color: fg, borderRadius: tagSize * 0.28, whiteSpace: "nowrap",
            transform: `rotate(${f2((i % 2 ? 2 : -2) * look.tilt + look.jit(i, 5) * 3)}deg) scale(${f2((1 + pop) * eBack(prog(t, l.from - 0.02, l.from + 0.2)) * (1 - leaveTag))},${f2((1 - pop) * eBack(prog(t, l.from - 0.02, l.from + 0.2)) * (1 - leaveTag))})`,
          }}
        >
          {l.row.text !== undefined ? l.row.text : `${shown}%`}
          {l.row.name && (
            <span className="zy-crew" style={{ position: "absolute", left: "50%", ...(tubes ? {} : { bottom: "100%" }), translate: "-50% 0", margin: 0, fontSize: Math.min(Math.max(26, tagSize * (tubes ? 0.4 : 0.42)), tubes ? v.w * 1.1 / (textUnits(l.row.name) + 1.3) : 40), padding: "0.26em 0.6em", ...(tubes ? {} : wrapStyle(460)), ...(tubes ? { top: v.base - tubesY + tagSize * 0.61 + 10 } : { marginBottom: tagSize * 0.08 }) }}>
              {l.row.name}
            </span>
          )}
        </div>,
      );
    });

    const eyeSize = Math.max(14, Math.min(34, v.w * 0.11));
    const eyesOn = params.showEyes !== false && layout !== "tubes" && t >= v.layers[0].from + 0.08;

    return (
      <g key={v.key} transform={`translate(${f2(v.x + dx)} ${f2(v.base + dy + (1 - inP) * 260 + tipOut)}) rotate(${f2((-2 * mirror * look.tilt + look.jit(v.key, 6) * 2.4) * (layout === "wall" ? 0 : 1) + out * 26 * mirror)}) scale(${f2(1 + sq)},${f2(1 - sq)})`} opacity={inP > 0 ? 1 : 0}>
        <MatShape d={body} fill={look.panel} look={look} glossK={0.3} />
        <rect x={f2(-hwTop - v.w * 0.04)} y={f2(-v.h - v.neck - Math.max(12, v.w * 0.04))} width={f2(hwTop * 2 + v.w * 0.08)} height={f2(Math.max(16, v.w * 0.06))} rx={f2(Math.max(8, v.w * 0.03))} fill={look.panel} />
        <clipPath id={clipId}><path d={body} /></clipPath>
        <g clipPath={`url(#${clipId})`}>
          {[...v.layers].map((l, i) => ({ l, i })).reverse().map(({ l, i }) => (
            t >= l.from ? <path key={i} d={surf(levelY(flow(i)), i * 1.7)} fill={l.color} /> : null
          ))}
          {bubbles}
          {streamOn && <rect x={f2(-streamW / 2 + Math.sin(t * 16) * 1.6)} y={f2(stream0)} width={f2(streamW)} height={f2(Math.max(0, curTopY - stream0 + amp))} fill={curLayer.color} />}
          {ticks}
          <rect x={f2(-v.w * 0.3)} y={f2(-v.h * 0.82)} width={f2(Math.max(8, v.w * 0.05))} height={f2(v.h * 0.5)} rx={f2(Math.max(4, v.w * 0.025))} fill="#ffffff" fillOpacity={0.3} />
        </g>
        {single && targetF < 0.99 && (
          <path d={`M${f2(-targetHw - 10)} ${f2(targetY)}H${f2((targetHw + 10) * lineIn * 2 - targetHw - 10)}`} stroke={look.line} strokeWidth={Math.max(5, v.w * 0.018)} strokeLinecap="round" strokeDasharray={`${f2(v.w * 0.05)} ${f2(v.w * 0.05)}`} />
        )}
        {/* 龙头 */}
        {faucetIn > 0 && faucetOff < 1 && (
          <g transform={`translate(0 ${f2(faucetY - (1 - faucetIn) * 40 - faucetOff * 60)}) scale(${f2(1 - faucetOff)})`}>
            <rect x={f2(-streamW * 0.9)} y={f2(-Math.max(26, v.w * 0.1))} width={f2(streamW * 1.8)} height={f2(Math.max(26, v.w * 0.1))} rx={f2(Math.max(6, v.w * 0.02))} fill={look.line} />
            <rect x={f2(-streamW * 0.9)} y={f2(-Math.max(44, v.w * 0.17))} width={f2(Math.max(60, v.w * 0.3))} height={f2(Math.max(20, v.w * 0.08))} rx={f2(Math.max(10, v.w * 0.04))} fill={look.line} transform={`rotate(${f2(eInOut(prog(t, v.layers[0].from - 0.05, v.layers[0].from + 0.1)) * 18 * (1 - eOut(prog(t, top.to - 0.08, top.to + 0.1))))})`} />
          </g>
        )}
        {eyesOn && (
          <foreignObject x={f2(-eyeSize * 2.4)} y={f2(curTopY - eyeSize * 0.9 + Math.sin(t * 5 + 0.6) * amp * 0.6)} width={f2(eyeSize * 4.8)} height={f2(eyeSize * 2)} style={{ overflow: "visible", opacity: 1 - out }}>
            <div style={{ display: "flex", justifyContent: "center" }}>
              <Eyes lid={Math.max(0.1, blinkAt(t, fillEnd + 0.7, 2.5))} gx={mirror * 0.1} gy={-0.13 * (t < fillEnd ? 1 : 0) + 0.08} style={{ fontSize: eyeSize }} />
            </div>
          </foreignObject>
        )}
      </g>
    );
  };

  const anchor = vessels[0];
  const titleSize = Math.max(32, fs * 0.42);
  const noteSize = Math.max(30, fs * 0.36);
  const titleIn = eBack(prog(t, 0.1, 0.36));
  const noteIn = eBack(prog(t, fillEnd + 0.1, fillEnd + 0.36));
  const lastV = vessels[vessels.length - 1];
  const tubesL = anchor.x - anchor.w / 2;
  const tubesR = lastV.x + lastV.w / 2;
  const headY = anchor.base - anchor.h - anchor.neck - (layout === "tubes" ? 44 : 60);

  return (
    <ZyStage look={look} lands={lands}>
      <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
        {vessels.map(vesselEl)}
      </svg>
      {tagEls}
      {title && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", margin: 0, fontSize: titleSize, padding: "0.26em 0.66em", ...wrapStyle(vertical ? stage.w - 120 : 760), top: headY - titleSize * 1.5 + dy - (layout !== "tubes" && rows.length > 5 ? 96 : 0), ...(vertical && layout !== "tubes" && rows.length > 5 ? { top: 110 } : {}),
            ...(layout === "wall"
              ? (onRight ? { right: stage.w - anchor.x + anchor.w * 0.7 - dx, top: anchor.base - titleSize * 1.7 + dy } : { left: anchor.x + anchor.w * 0.7 + dx, top: anchor.base - titleSize * 1.7 + dy })
              : (onRight ? { right: stage.w - tubesR - dx } : { left: tubesL + dx })),
            opacity: titleIn > 0 ? 1 : 0,
            transform: `rotate(${f2(-1.5 * mirror * look.tilt + look.jit(8) * 2)}deg) scale(${f2(titleIn * (1 - leaveTag))})`,
          }}
        >
          {title}
        </div>
      )}
      {note && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", margin: 0, fontSize: noteSize, padding: "0.26em 0.66em", ...wrapStyle(vertical ? 400 : 720),
            ...(layout === "tubes"
              ? { top: headY - titleSize * 1.5 + dy - (title ? noteSize * 1.7 : 0), ...(onRight ? { right: stage.w - tubesR - dx } : { left: tubesL + dx }) }
              : (onRight ? { right: stage.w - anchor.x + anchor.w * 0.62 + (layout === "wall" ? 0 : 200) - dx, bottom: stage.h - anchor.base - dy + (layout === "wall" ? noteSize * 2 : 0) } : { left: anchor.x + anchor.w * 0.62 + (layout === "wall" ? 0 : 200) + dx, bottom: stage.h - anchor.base - dy + (layout === "wall" ? noteSize * 2 : 0) })),
            opacity: noteIn > 0 ? 1 : 0,
            transform: `rotate(${f2(1.5 * look.tilt + look.jit(9) * 2)}deg) scale(${f2(noteIn * (1 - leaveTag))})`,
          }}
        >
          {note}
        </div>
      )}
    </ZyStage>
  );
}

export const zyShareTubeDef: EffectDef<ZyShareTubeParams> = {
  id: "zy-share-tube",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyShareTube",
  description: "灌水位 · 龙头打开,色水灌进异形瓶,水面晃着涨,数跟着往上跳,涨到目标线才停,一双眼睛漂在水面上",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "share",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "付费用户,62",
    title: "",
    note: "",
    layout: "bottle",
    vessel: "gourd",
    side: "left",
    titleSize: 100,
    pour: 1.5,
    slosh: 1,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyShareTubeParams,
  controls: [
    { key: "items", label: "内容(名称,百分比。多条用 | 隔开:瓶子里分层,试管一条一根)", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "长什么样", type: "select",
      options: [{ label: "一只异形瓶", value: "bottle" }, { label: "一排试管,一条一根", value: "tubes" }, { label: "贴边一根通天长管", value: "wall" }],
    },
    {
      key: "vessel", label: "瓶子外形(异形瓶才管)", type: "select",
      options: [{ label: "葫芦", value: "gourd" }, { label: "锥形烧瓶", value: "flask" }, { label: "大肚牛奶瓶", value: "jug" }],
    },
    {
      key: "side", label: "放在哪边", type: "select",
      options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }],
    },
    { key: "titleSize", label: "百分比字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "pour", label: "灌几秒", type: "range", min: 0.5, max: 5, step: 0.1, unit: "s" },
    { key: "slosh", label: "水面晃多大", type: "range", min: 0, max: 2.5, step: 0.1, unit: "倍" },
    { key: "showEyes", label: "水面上的眼睛", type: "toggle" },
    ...moveControls("text", "瓶子"),
  ],
  Component: ZyShareTube,
};

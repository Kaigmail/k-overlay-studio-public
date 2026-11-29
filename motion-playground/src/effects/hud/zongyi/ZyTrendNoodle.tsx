import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { withUnit } from "../../cardNumber";
import {
  blinkAt, eBack, eIn, eOut, f2, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, parseTrend, pickLabels, prog, ring, safeZone, textUnits, useLook, useZyClock,
  ZyClip, type ZyLookParams, ZyStage,
  sizeOf,
} from "./kit";

export interface ZyTrendNoodleParams extends ZyLookParams {
  items: string;
  title: string;
  unit: string;
  note: string;
  /** 轨道从人脚下穿过 / 轨道只在人的一侧 / 整片山坡贴底 */
  layout: "floor" | "side" | "hill";
  side: "left" | "right";
  titleSize: number;
  /** 球跑完全程要几秒 */
  ride: number;
  lineWidth: number;
  ballSize: number;
  /** 半路打一个环 */
  loop: boolean;
  /** 轨道下面的支架 */
  posts: boolean;
  /** 到顶弹多高 */
  bounce: number;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

type P = { x: number; y: number };
const HOP = 0.62;

/** 三次样条穿过每个点,每段取 22 个采样点。球和线都走这份折线,所以球一定贴着线 */
function splineOf(pts: P[]) {
  const out: P[] = [];
  const at = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 22; k++) {
      const u = k / 22;
      const f = (a: number, b: number, c: number, d: number) =>
        b + 0.42 * u * (c - a) + u * u * (0.84 * a + (0.42 - 3) * b + (3 - 0.84) * c - 0.42 * d) + u * u * u * (-0.42 * a + (2 - 0.42) * b + (0.42 - 2) * c + 0.42 * d);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** 面条过山车:粗面条一路铺开,小球真按重力跑(下坡快、上坡慢),到最高点弹起来 */
function ZyTrendNoodle({ params, playToken }: EffectProps<ZyTrendNoodleParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const data = parseTrend(params.items);
  if (!data.length) return null;
  if (data.length === 1) data.unshift({ label: "", raw: "", num: null, cmp: data[0].cmp, v: data[0].v * 0.4 });
  const n = data.length;
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const layout = params.layout ?? "floor";
  const onRight = params.side !== "left";
  const hill = layout === "hill";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const fs = sizeOf(60, params.titleSize) * (vertical ? 1.12 : 1);
  const lw = Math.max(6, Number(params.lineWidth) || 30);
  const ballR = Math.max(16, (Number(params.ballSize) || 120) / 2);
  const title = (params.title ?? "").trim();
  const unit = (params.unit ?? "").trim();
  const note = (params.note ?? "").trim();

  // 铺在哪:x0~x1 是横向范围,base 是最低点,maxH 是最多能涨多高
  let x0: number, x1: number, base: number, floorY: number, maxH: number;
  const labelGap = fs * 1.12;
  if (layout === "side") {
    const col = vertical
      ? (onRight ? { x0: 480, x1: 1000 } : { x0: 80, x1: 600 })
      : (onRight ? { x0: safe.side.right.x0 + 30, x1: safe.side.right.x1 - 34 } : { x0: safe.side.left.x0 + 34, x1: safe.side.left.x1 - 30 });
    x0 = col.x0; x1 = col.x1;
    floorY = vertical ? 1640 - labelGap : 1040 - labelGap;
    base = floorY - 70;
    maxH = vertical ? base - safe.band.bottom.y0 - 130 : base - 370;
  } else {
    x0 = safe.side.left.x0 + (vertical ? 50 : 60); x1 = stage.w - safe.side.left.x0 - (vertical ? 50 : 76);
    floorY = hill ? stage.h : (vertical ? 1640 : 1040) - labelGap;
    base = hill ? (vertical ? 1600 : 950) : floorY - 62;
    maxH = vertical ? base - safe.band.bottom.y0 - 130 : base - 370;
  }
  x0 += dx; x1 += dx; base += dy; floorY += dy;
  const lo = Math.min(...data.map((d) => d.v));
  const hi = Math.max(...data.map((d) => d.v));
  const nv = data.map((d) => (hi > lo ? (d.v - lo) / (hi - lo) : 0.5));
  const xs = data.map((_, i) => lerp(x0, x1, i / (n - 1)));
  // 落在人身前的点不许涨到脸上:按这些点里最高的那个反推整体能涨多高
  if (!vertical && layout !== "side") {
    const limit = safe.face.y1 + fs * 2.3 + dy;
    const inFace = nv.filter((_, i) => xs[i] > safe.face.x0 - 80 && xs[i] < safe.face.x1 + 80);
    const top = Math.max(0, ...inFace);
    if (top > 0) maxH = Math.min(maxH, (base - limit) / top);
  }
  const anchors = xs.map((x, i) => ({ x, y: base - nv[i] * maxH + (i > 0 && i < n - 1 ? look.jit(i, 1) * 18 : 0) }));

  const pitchX = (x1 - x0) / Math.max(n - 1, 1);
  // 折线。要打环就在靠后的那段中间插一个圈
  const curve = splineOf(anchors);
  const wantLoop = params.loop !== false && !hill && n >= 3;
  let track = curve;
  let loopTop = Infinity;
  if (wantLoop) {
    const R = Math.min((x1 - x0) * (vertical || layout !== "side" ? 0.075 : 0.13), 112) * (1 + look.jit(7) * 0.12);
    // 环只打在两个到站点中间,不和数字撞;横版穿人脚下时要过了人才打
    const mids = xs.slice(1).map((x, i) => (x + xs[i]) / 2);
    const clear = !vertical && layout !== "side" ? mids.filter((m) => m > safe.face.x1 + R + 30 + dx) : mids;
    const wantX = lerp(x0, x1, vertical ? 0.55 : 0.46);
    const midX = (clear.length ? clear : mids).reduce((b, m) => (Math.abs(m - wantX) < Math.abs(b - wantX) ? m : b));
    const drift = Math.min(R * 1.3, pitchX * 0.6);
    const j = curve.reduce((b, p, i) => (Math.abs(p.x - (midX - drift / 2)) < Math.abs(curve[b].x - (midX - drift / 2)) ? i : b), 0);
    const k = curve.findIndex((p, i) => i > j && p.x >= curve[j].x + drift);
    if (j > 2 && k > j) {
      const loopPts: P[] = Array.from({ length: 56 }, (_, i) => {
        const a = (i / 56) * Math.PI * 2;
        const f = i / 56;
        return { x: curve[j].x + (curve[k].x - curve[j].x) * f + R * Math.sin(a), y: lerp(curve[j].y, curve[k].y, f) - R * (1 - Math.cos(a)) };
      });
      track = [...curve.slice(0, j), ...loopPts, ...curve.slice(k)];
      loopTop = Math.min(...loopPts.map((p) => p.y));
    }
  }

  // 真的按重力算每个采样点的到达时刻:越低越快
  const top = Math.min(...track.map((p) => p.y), loopTop) - 40;
  const arr: { s: number; at: number }[] = [{ s: 0, at: 0 }];
  for (let i = 1; i < track.length; i++) {
    const ds = Math.hypot(track[i].x - track[i - 1].x, track[i].y - track[i - 1].y);
    const speed = Math.sqrt(Math.max(1, track[i].y - top) + 90);
    arr.push({ s: arr[i - 1].s + ds, at: arr[i - 1].at + ds / speed });
  }
  const ride = Math.max(0.6, Number(params.ride) || 2.3);
  const scale = ride / Math.max(arr[arr.length - 1].at, 0.001);
  arr.forEach((a) => (a.at *= scale));
  const start = 0.22;
  const indexOfAnchor = (i: number) => {
    const p = anchors[i];
    return track.reduce((b, q, k) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(track[b].x - p.x, track[b].y - p.y) ? k : b), 0);
  };
  const stations = anchors.map((_, i) => indexOfAnchor(i));
  const peak = nv.indexOf(Math.max(...nv));
  const peakAt = start + arr[stations[peak]].at;
  // 过了最高点之后的时刻都往后推一段,留给弹起来
  const reach = (i: number) => start + arr[stations[i]].at + (i > peak ? HOP : 0);
  const rideClock = t < peakAt ? t - start : t < peakAt + HOP ? peakAt - start : t - start - HOP;
  const posAt = (time: number) => {
    if (time <= 0) return { s: 0, p: track[0], ang: Math.atan2(track[1].y - track[0].y, track[1].x - track[0].x) };
    let lo2 = 0, hi2 = arr.length - 1;
    if (time >= arr[hi2].at) {
      const a = track[hi2 - 1], b = track[hi2];
      return { s: arr[hi2].s, p: b, ang: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    while (hi2 - lo2 > 1) {
      const m = (lo2 + hi2) >> 1;
      if (arr[m].at <= time) lo2 = m; else hi2 = m;
    }
    const k = (time - arr[lo2].at) / Math.max(arr[hi2].at - arr[lo2].at, 1e-6);
    const a = track[lo2], b = track[hi2];
    return { s: lerp(arr[lo2].s, arr[hi2].s, k), p: { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) }, ang: Math.atan2(b.y - a.y, b.x - a.x) };
  };
  const totalS = arr[arr.length - 1].s;
  const ballNow = posAt(rideClock);
  // 线头领先球一小段:像球自己铺着轨道往前跑
  const headS = t < start ? 0 : Math.min(totalS, ballNow.s + (t > start ? 90 : 0));
  const leaveK = eIn(leaveOf(0.42));
  const tailS = leaveK * totalS;
  const sub = (a: number, b: number) => {
    const out: string[] = [];
    let prev: P | null = null;
    for (let i = 0; i < track.length; i++) {
      const s = arr[i].s;
      if (s >= a && s <= b) {
        out.push(`${(track[i].x).toFixed(1)} ${(track[i].y).toFixed(1)}`);
        prev = track[i];
      } else if (s > b) {
        const f = (b - arr[i - 1].s) / Math.max(s - arr[i - 1].s, 1e-6);
        if (prev && f > 0) out.push(`${lerp(track[i - 1].x, track[i].x, f).toFixed(1)} ${lerp(track[i - 1].y, track[i].y, f).toFixed(1)}`);
        break;
      }
    }
    return out.length > 1 ? `M${out.join("L")}` : "";
  };

  // 球:贴在线的法线上,到顶时跳起来
  const nx = Math.sin(ballNow.ang);
  const ny = -Math.cos(ballNow.ang);
  const hopK = prog(t, peakAt, peakAt + HOP);
  // 跳到最高正好顶到数字牌:牌的高度先算好,弹跳高度不许把牌顶出画面
  const peakSize = fs * 1.5;
  const peakH = peakSize * 1.42;
  const peakP = anchors[peak];
  const room = peakP.y - lw / 2 - ballR * 2 - peakH - (vertical ? safe.band.bottom.y0 : 30);
  const bounceH = Math.max(40, Math.min(room, (vertical ? 110 : 230) * Math.max(0.2, Number(params.bounce) || 1)));
  const apex = peakAt + HOP / 2;
  const bump = t > apex ? ring(t - apex, 22, 8) * 22 : 0;
  const hopY = hopK > 0 && hopK < 1 ? bounceH * 4 * hopK * (1 - hopK) : 0;
  const tauLand = t - (peakAt + HOP);
  const windup = t > peakAt - 0.08 && hopK === 0 ? prog(t, peakAt - 0.08, peakAt) : 0;
  const crouch = hopK > 0 && hopK < 0.12 ? 1 - hopK / 0.12 : windup;
  const inAir = hopK > 0.1 && hopK < 0.92;
  const sqAir = inAir ? 0.16 * Math.abs(1 - hopK * 2) : 0;
  const sqLand = tauLand > 0 ? ring(tauLand, 26, 8) * 0.26 : 0;
  const sq = crouch * 0.24 + sqLand - sqAir;
  const ballIn = eBack(prog(t, 0.02, 0.22));
  const ballOut = eIn(prog(leaveK, 0, 0.5));
  const bx = ballNow.p.x + nx * (ballR + lw / 2 - 2);
  const by = ballNow.p.y + ny * (ballR + lw / 2 - 2) - hopY;
  const [ballBg] = look.tileNot(look.line, 0);
  const rollDeg = (ballNow.s / ballR) * 57.3;
  const speedGaze = hopK > 0 && hopK < 1 ? -0.5 : 0;
  const gx = Math.cos(ballNow.ang) * ballR * 0.13;
  const gy = (Math.sin(ballNow.ang) + speedGaze) * ballR * 0.13;
  const lid = Math.max(tauLand > 0.15 ? 0.16 : 0, blinkAt(t, peakAt + 1.3, 2.3));

  // 到站标签:点太密就只留头尾和最高点
  const pitch = (x1 - x0) / Math.max(n - 1, 1);
  // 放不下就隔着显示,但第一个、最后一个、球现在到的那个一定有
  const curLabel = Math.max(0, data.map((_, i) => t >= reach(i) - 0.02).lastIndexOf(true));
  const labelBoxes = data.map((d, i) => ({ i, x: anchors[i].x, w: textUnits(d.label) * fs * 0.54 + fs * 0.594 })).filter((b) => data[b.i].label);
  const labelX = pickLabels(labelBoxes, [0, n - 1, curLabel, peak], stage.w);
  const valueW = Math.max(...data.map((d) => textUnits(withUnit(d.raw, d.num, unit)) * fs * 0.8 + fs * 0.9));
  const sparseValue = (i: number) => valueW + 10 < pitch || i === 0 || i === n - 1 || i === peak;
  const [peakBg, peakFg] = look.tileNot(look.line, 2);
  const chips = data.map((d, i) => {
    if (!sparseValue(i) || !d.raw) return null;
    const isPeak = i === peak;
    const at = isPeak ? apex - 0.05 : reach(i) - 0.04;
    const pop = prog(t, at, at + 0.22);
    if (pop <= 0) return null;
    const size = fs * (isPeak ? 1.5 : 0.8);
    const w = textUnits(withUnit(d.raw, d.num, unit)) * size + size * 0.72;
    const h = size * 1.42;
    const a = anchors[i];
    // 最高点的牌被球顶出来,球落地时它也跟着落下,坐回球头上
    const apexY = a.y - lw / 2 - ballR * 2 - bounceH - h + 4 - Math.abs(bump);
    const restY = a.y - lw / 2 - ballR * 2 - h - 8;
    // 球还要接着跑的话,等它走开,牌再落到轨道上
    const trackY = a.y - lw / 2 - h - 6;
    const settleK = i === n - 1 ? 0 : eOut(prog(t, peakAt + HOP + 0.12, peakAt + HOP + 0.32));
    const yy = isPeak ? lerp(lerp(apexY, restY, eIn(prog(t, apex + 0.08, peakAt + HOP + 0.04))), trackY, settleK) : a.y - h - lw;
    const left = Math.max(30, Math.min(stage.w - w - 30, a.x - w / 2));
    const [bg, fg] = isPeak ? [peakBg, peakFg] : look.tileNot(look.line, i + 1);
    return (
      <div
        key={i}
        className="zy-panel zy-surface zy-big"
        data-drag-x="textDX"
        data-drag-y="textDY"
        style={{
          left, top: yy, width: w, height: h, fontSize: size, background: bg, color: fg, borderRadius: size * 0.32, whiteSpace: "nowrap",
          transformOrigin: "50% 100%", zIndex: isPeak ? 4 : 2,
          transform: `rotate(${f2((isPeak ? -4 : i % 2 ? 3 : -3) * look.tilt + look.jit(i, 2) * 4)}deg) scale(${f2(eBack(pop) * (1 - leaveK))})`,
        }}
      >
        {withUnit(d.raw, d.num, unit)}
      </div>
    );
  });
  const labels = data.map((d, i) => {
    const shownX = labelX.get(i);
    if (shownX === undefined || !d.label) return null;
    const pop = eBack(prog(t, reach(i) - 0.02, reach(i) + 0.14));
    if (pop <= 0) return null;
    const a = anchors[i];
    const size = fs * 0.54;
    const w = textUnits(d.label) * size + size * 1.1;
    const left = Math.max(24, Math.min(stage.w - w - 24, shownX - w / 2));
    return (
      <div
        key={i}
        className="zy-crew"
        style={{
          position: "absolute", margin: 0, left, top: hill ? a.y + lw + 8 : floorY + 18, fontSize: size, padding: "0.18em 0.55em", width: w, boxSizing: "border-box", justifyContent: "center",
          transform: `scale(${f2(pop * (1 - leaveK))})`, zIndex: i === curLabel ? 3 : 2,
        }}
      >
        {d.label}
      </div>
    );
  });

  // 山坡:线走到哪,地就长到哪,底下贴满画面
  let hillPath = "";
  if (hill) {
    const lit = track.filter((_, i) => arr[i].s <= headS);
    const tail = lit.length ? lit[lit.length - 1] : track[0];
    const body = lit.map((p) => `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");
    const rightEnd = headS >= totalS - 1 ? `L${stage.w + 20} ${tail.y.toFixed(1)}L${stage.w + 20} ${stage.h + 20}` : `L${tail.x.toFixed(1)} ${stage.h + 20}`;
    hillPath = `M-20 ${stage.h + 20}L-20 ${track[0].y.toFixed(1)}${body}${rightEnd}Z`;
  }
  const hillDrop = leaveK * stage.h;

  const titleSize = fs * 0.86;
  const titleIn = eBack(prog(t, 0.06, 0.3));
  const noteIn = eBack(prog(t, peakAt + HOP + 0.1, peakAt + HOP + 0.34));
  // 标题放在离最高点远的那头,不和数字牌抢位置
  const titleLeft = peak >= (n - 1) / 2;
  const farChunk = anchors.filter((a) => (titleLeft ? a.x < x0 + (x1 - x0) * 0.4 : a.x > x0 + (x1 - x0) * 0.6)).map((a) => a.y);
  const headTop = Math.max(vertical ? safe.band.bottom.y0 : 40, Math.min(...farChunk, ...(wantLoop ? [loopTop - 20] : [])) - ballR - fs * 1.1 - titleSize * (note ? 2.9 : 1.7));
  const headSide = titleLeft ? { left: x0 - 8 } : { right: stage.w - x1 - 8 };
  const noteTop = headTop + (title ? titleSize * 1.7 : 0);
  const rayK = prog(tauLand, 0, 0.34);
  const rayOp = tauLand > 0 && rayK < 1 ? 1 - eIn(rayK) : 0;
  const landP = anchors[peak];

  return (
    <ZyStage look={look} lands={f2(peakAt + HOP)}>
      <ZyClip look={look}>
        <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
          {hill && hillPath && (
            <g transform={`translate(0 ${f2(hillDrop)})`}>
              <MatShape d={hillPath} fill={look.panel} look={look} viewScale={1} glossK={0.3} />
            </g>
          )}
          {!hill && params.posts !== false && leaveK < 0.98 && (
            <>
              <path
                d={`M${f2(x0 - 34)} ${f2(floorY)}H${f2(lerp(x0 - 34, x1 + 34, eOut(prog(t, 0.02, 0.4))))}`}
                stroke={look.panel} strokeWidth={18} strokeLinecap="round" fill="none" opacity={1 - leaveK}
              />
              {anchors.map((a, i) => {
                const k = eOut(prog(t, reach(i) - 0.12, reach(i) + 0.06)) * (1 - leaveK);
                if (k <= 0.02) return null;
                return <path key={i} d={`M${f2(a.x)} ${f2(floorY)}L${f2(a.x)} ${f2(lerp(floorY, a.y, k))}`} stroke={look.panel} strokeWidth={16} strokeLinecap="round" />;
              })}
            </>
          )}
          {headS > 1 && headS - tailS > 2 && <path className="zy-noodle" d={sub(tailS, headS)} style={{ strokeWidth: lw }} />}
          {rayOp > 0 && [-1.5, -0.9, -0.3, 0.3, 0.9, 1.5].map((a, i) => {
            const r0 = ballR * 1.3 + eOut(rayK) * 56;
            const r1 = r0 + 38 * (1 - rayK);
            const th = -Math.PI / 2 + a + look.jit(i, 5) * 0.2;
            return <path key={i} className="zy-ray" style={{ opacity: f2(rayOp) }} d={`M${f2(landP.x + r0 * Math.cos(th))} ${f2(landP.y - lw + r0 * Math.sin(th))}L${f2(landP.x + r1 * Math.cos(th))} ${f2(landP.y - lw + r1 * Math.sin(th))}`} />;
          })}
          {ballIn > 0 && (
            <g transform={`translate(${f2(bx)} ${f2(by)}) rotate(${f2((ballNow.ang * 180) / Math.PI)}) scale(${f2(ballR / 50 * ballIn * (1 - ballOut) * (1 + sq * 0.8))},${f2(ballR / 50 * ballIn * (1 - ballOut) * (1 - sq))})`}>
              <g transform={`rotate(${f2(rollDeg)})`}>
                <g transform="translate(-50 -50)"><MatShape d={look.shape(3)} fill={ballBg} look={look} viewScale={ballR / 50} /></g>
              </g>
              <g transform={`rotate(${f2((-ballNow.ang * 180) / Math.PI)})`}>
                {[-1, 1].map((e) => (
                  <g key={e} transform={`translate(${e * 21} -4)`}>
                    <circle r={19} fill="#fff" />
                    <circle cx={gx * 0.8} cy={gy * 0.8} r={9} fill="#111014" />
                    <path d={`M-20 -20H20V${f2(-20 + 40 * lid)}H-20Z`} fill="#111014" />
                  </g>
                ))}
              </g>
            </g>
          )}
        </svg>
        {labels}
        {chips}
      </ZyClip>
      {title && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", margin: 0, ...headSide, top: headTop, fontSize: titleSize, padding: "0.26em 0.66em",
            opacity: titleIn > 0 ? 1 : 0, transformOrigin: titleLeft ? "0 100%" : "100% 100%",
            transform: `rotate(${f2(-2 * look.tilt + look.jit(8) * 2)}deg) scale(${f2(titleIn * (1 - leaveK))})`,
          }}
        >
          {title}
        </div>
      )}
      {note && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", margin: 0, ...headSide, top: noteTop, fontSize: titleSize * 0.76, padding: "0.26em 0.66em",
            opacity: noteIn > 0 ? 1 : 0, transformOrigin: titleLeft ? "0 0" : "100% 0",
            transform: `rotate(${f2(1.5 * look.tilt + look.jit(9) * 2)}deg) scale(${f2(noteIn * (1 - leaveK))})`,
          }}
        >
          {note}
        </div>
      )}
    </ZyStage>
  );
}

export const zyTrendNoodleDef: EffectDef<ZyTrendNoodleParams> = {
  id: "zy-trend-noodle",
  addedAt: "2026-11-01",
  name: "ZyTrendNoodle",
  description: "面条过山车 · 粗面条铺出曲线,小球按重力一路跑(还能绕环),到最高点弹起来爆出数字",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "trend",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "一月,12|二月,18|三月,26|四月,41|五月,68|六月,100",
    title: "",
    unit: "",
    note: "",
    layout: "floor",
    side: "right",
    titleSize: 100,
    ride: 2.3,
    lineWidth: 30,
    ballSize: 120,
    loop: true,
    posts: true,
    bounce: 1,
    ...moveDefaults("text"),
  } as ZyTrendNoodleParams,
  controls: [
    { key: "items", label: "内容(标签,数值。| 隔开,按时间先后)", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "unit", label: "单位(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "长什么样", type: "select",
      options: [{ label: "轨道从人脚下穿过,右边冲高", value: "floor" }, { label: "轨道只在人的一侧", value: "side" }, { label: "贴底一整片山坡", value: "hill" }],
    },
    {
      key: "side", label: "一侧版放哪边", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    { key: "titleSize", label: "字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "ride", label: "球跑完全程要几秒", type: "range", min: 0.8, max: 6, step: 0.1, unit: "s" },
    { key: "lineWidth", label: "面条粗细", type: "range", min: 8, max: 44, step: 1, unit: "px" },
    { key: "ballSize", label: "球的大小", type: "range", min: 40, max: 180, step: 1, unit: "px" },
    { key: "bounce", label: "到顶弹多高", type: "range", min: 0.3, max: 2, step: 0.1, unit: "倍" },
    { key: "loop", label: "半路打一个环(山坡版没有)", type: "toggle" },
    { key: "posts", label: "轨道下面的支架", type: "toggle" },
    ...moveControls("text", "轨道"),
  ],
  Component: ZyTrendNoodle,
};

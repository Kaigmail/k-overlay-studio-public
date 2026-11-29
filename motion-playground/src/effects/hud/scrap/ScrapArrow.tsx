import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { camBoxOf, colorControl, eBack, eIn, emW, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, clipEm, KIT_CONTROLS, KIT_DEFAULTS, prog, resolveKit, ScrapBlock, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapArrowParams extends Record<string, unknown> {
  hand: ScrapHand;
  targetX: number;
  targetY: number;
  targetW: number;
  targetH: number;
  text: string;
  /** 版式:字当箭杆 / 马克笔大箭头(绕一个圈,字在纸条上) */
  layout: "sentence" | "marker";
  color: string;
  titleSize: number;
  at: number;
  __start?: number;
  __end?: number;
}

type P = [number, number];
const lim = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** 把一串点变成能按弧长取位置的路径 */
function track(pts: P[]) {
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = len[len.length - 1] || 1;
  const at = (s: number) => {
    const v = lim(s, 0, L);
    let i = 1;
    while (i < len.length - 1 && len[i] < v) i++;
    const u = (v - len[i - 1]) / (len[i] - len[i - 1] || 1);
    const [a, b] = [pts[i - 1], pts[i]];
    return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  };
  const seg = (a: number, b: number) => {
    const n = Math.max(2, Math.round((b - a) / 14));
    return Array.from({ length: n + 1 }, (_, i) => { const q = at(a + ((b - a) * i) / n); return `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`; }).join("");
  };
  return { L, at, seg };
}

/** 箭头标注:句子一个字一个字沿弧线飞出去,字本身就是箭杆,最后甩出箭头尖扎在目标上。没有纸 */
function ScrapArrow({ params, playToken }: EffectProps<ScrapArrowParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const marker = params.layout === "marker";
  const color = params.color || kit.penOnCard;
  const halo = "var(--skb-card)";
  const tw = Number(params.targetW) || 0, th = Number(params.targetH) || 0;
  const tx = lim(Number(params.targetX) || 0, 50, stage.w - 50), ty = lim(Number(params.targetY) || 0, 50, stage.h - 50);
  const text = String(params.text ?? "").trim();
  const towardR = tx > stage.w / 2;
  const down = ty < stage.h / 2;
  const seedK = kit.jit(1, 40);
  const stop = tw && th ? Math.min(tw, th) / 2 + 26 : 22;
  const fs0 = Math.round((v ? 58 : 54) * ((Number(params.titleSize) || 100) / 100));
  const cam = camBoxOf(params);
  // 路线的尾巴和控制点都收在画内,曲线就不会跑出去(贝塞尔不出控制点围成的范围),字和线尾都读得到
  const M = 64;
  const safe = (p: P): P => [lim(p[0], M, stage.w - M), lim(p[1], M, stage.h - M)];
  // 原来的路线:尾巴在远离画面中间的一侧,弧线从外圈绕过来,不从脸上过
  const out = v ? (towardR ? -1 : 1) : towardR ? 1 : -1;
  const lift = v ? (down ? -1 : 1) : down ? 1 : -1;
  const tail0: P = v
    ? [towardR ? 90 : stage.w - 90, lim(ty + (down ? 170 : -170), 70, stage.h - 70)]
    : [lim(tx + (towardR ? 330 : -330), 80, stage.w - 80), lim(ty + (down ? 430 : -430), 70, stage.h - 70)];
  const routes: { tail: P; c1: P; c2: P; own?: boolean }[] = [{
    tail: safe(tail0),
    c1: safe(v ? [tail0[0] - out * 170, tail0[1] + lift * 200 + seedK] : [tail0[0] + out * 170, tail0[1] - lift * 190 + seedK]),
    c2: safe(v ? [tx + out * 300, ty + lift * 170 - seedK] : [tx + out * 300, ty + lift * 110 - seedK]),
    own: true,
  }];
  // 备选:八个方向、两种距离、往两边弯。目标在角上或被取景框挡着时从这里挑
  for (let k = 0; k < 8; k++) for (const dist of [460, 820]) for (const bow of [-0.24, 0.24]) {
    const ang = (k * Math.PI) / 4 + 0.32;
    const tail = safe([tx + Math.cos(ang) * dist, ty + Math.sin(ang) * dist]);
    const dx = tx - tail[0], dy = ty - tail[1];
    routes.push({
      tail,
      c1: safe([tail[0] + dx * 0.3 - dy * bow, tail[1] + dy * 0.3 + dx * bow + seedK]),
      c2: safe([tail[0] + dx * 0.72 - dy * bow, tail[1] + dy * 0.72 + dx * bow - seedK]),
    });
  }
  const bez = (r: { tail: P; c1: P; c2: P }, end: P, u: number): P => {
    const m = 1 - u;
    return [m * m * m * r.tail[0] + 3 * m * m * u * r.c1[0] + 3 * m * u * u * r.c2[0] + u * u * u * end[0], m * m * m * r.tail[1] + 3 * m * m * u * r.c1[1] + 3 * m * u * u * r.c2[1] + u * u * u * end[1]];
  };
  const needLen = marker ? 420 : emW(text) * fs0 * 1.05 + 170;
  const face = v ? { x: 240, y: 300, w: 600, h: 800 } : { x: 620, y: 80, w: 680, h: 760 };
  const inRect = (p: P, r: { x: number; y: number; w: number; h: number }, pad: number) => p[0] > r.x - pad && p[0] < r.x + r.w + pad && p[1] > r.y - pad && p[1] < r.y + r.h + pad;
  // 挑一条:长度够放字、字不压取景框(取景框里就是人);没取景框时少走脸。尖可以在框里,字不行
  const costOf = (r: typeof routes[number]) => {
    let len = 0, prev = r.tail, overCam = 0, overFace = 0;
    for (let i = 1; i <= 40; i++) {
      const p = bez(r, [tx, ty], i / 40);
      len += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      prev = p;
      if (i < 34 && cam && inRect(p, cam, 44)) overCam++;
      if (i < 34 && !cam && inRect(p, face, 0)) overFace++;
    }
    // 字当箭杆时,太陡的路线字是竖着躺的,不好读
    const steep = !marker && text ? Math.max(0, Math.abs(r.tail[1] - ty) / (Math.hypot(r.tail[0] - tx, r.tail[1] - ty) || 1) - 0.85) * 300 : 0;
    const slipOver = marker && cam && inRect(r.tail, cam, 150) ? 12 : 0;
    return Math.max(0, needLen - len) * 0.6 + (overCam + slipOver) * 80 + overFace * 14 + steep + (r.own ? 0 : 40);
  };
  const route = routes.reduce((best, r) => (costOf(r) < costOf(best) ? r : best));
  const { tail, c1 } = route;
  const c2 = Math.hypot(route.c2[0] - tx, route.c2[1] - ty) > 60 ? route.c2 : c1;
  const dirLen = Math.hypot(tx - c2[0], ty - c2[1]) || 1;
  const tip: P = [tx - ((tx - c2[0]) / dirLen) * stop, ty - ((ty - c2[1]) / dirLen) * stop];
  const loopPts = (sign: number): P[] => Array.from({ length: 121 }, (_, i) => {
    const u = i / 120;
    const [x, y] = bez({ tail, c1, c2 }, tip, u);
    if (!marker) return [x, y];
    // 中段绕一个圈
    const q = prog(u, 0.34, 0.62);
    const phi = q * q * (3 - 2 * q) * Math.PI * 2;
    const r = 62;
    return [x + r * Math.sin(phi), y + sign * r * (1 - Math.cos(phi))];
  });
  // 圈往出画的方向绕就换一边,不把圈压扁
  const inFrame = (ps: P[]) => ps.every(([x, y]) => x >= 40 && x <= stage.w - 40 && y >= 40 && y <= stage.h - 40);
  const sign0 = -out * (v ? 1 : lift);
  const pts0 = loopPts(sign0);
  const pts: P[] = (inFrame(pts0) ? pts0 : loopPts(-sign0)).map(([x, y]) => [lim(x, 40, stage.w - 40), lim(y, 40, stage.h - 40)]);
  const path = track(pts);

  // 字排在箭杆上
  const room = path.L - 150;
  const fullEm = emW(text);
  const shown = !marker && fullEm ? clipEm(text, room / (26 * 1.05)) : "";
  const fs = shown ? lim(room / (emW(shown) * 1.05), 26, fs0) : 0;
  const chars = Array.from(shown);
  const adv = chars.map((c) => (c.charCodeAt(0) < 128 ? 0.56 : 1) * fs * 1.05);
  const textLen = adv.reduce((a, b) => a + b, 0);
  const s1 = path.L - 96, s0 = Math.max(30, s1 - textLen);
  const rev = tail[0] > tip[0]; // 路径从右往左走时,字要反着排才是正的
  let acc = 0;
  const finals = chars.map((_, i) => {
    const w = adv[i];
    const mid = rev ? s1 - acc - w / 2 : s0 + acc + w / 2;
    acc += w;
    return mid;
  });

  const at = Number(params.at) > 0 ? Number(params.at) : 0.1;
  const step = chars.length ? Math.min(0.05, 0.8 / chars.length) : 0;
  const fly = 0.34;
  const hit = marker ? at + 0.62 : at + chars.length * step + fly * 0.8;
  const E = hit + 0.8;
  const t = fitClock(clock.t, clock.D, E);
  const ex = Number.isFinite(clock.D) ? eIn(prog(clock.t, clock.D - 0.34, clock.D - 0.03)) : 0;
  const sOf = (sFinal: number, a: number) => {
    const s = sFinal * eOut(prog(t, a, a + fly));
    return s + (path.L - s) * ex; // 退场:所有字沿路线被吸进箭头尖
  };

  const headK = eBack(prog(t, hit - 0.06, hit + 0.16));
  const wig = t > hit + 0.4 ? Math.sin((t - hit) * 5.2) * 5 : 0;
  const tipPt = path.at(path.L);
  const headX = tipPt.x + Math.cos(tipPt.a) * wig, headY = tipPt.y + Math.sin(tipPt.a) * wig;
  const barb = 58;
  const headD = [0.72, -0.72].map((d) => `M${f2(headX - Math.cos(tipPt.a + d) * barb)} ${f2(headY - Math.sin(tipPt.a + d) * barb)}L${f2(headX)} ${f2(headY)}`);
  const ticks = [-0.95, 0, 0.95].map((d) => {
    const q = prog(t, hit + 0.02, hit + 0.34);
    const a = tipPt.a + d, r0 = stop * 0 + 18 + q * 22, r1 = r0 + 30 * (1 - q) ;
    return { d: `M${f2(tx - 0 + Math.cos(a + Math.PI) * -r0)} ${f2(ty + Math.sin(a + Math.PI) * -r0)}L${f2(tx + Math.cos(a) * r1)} ${f2(ty + Math.sin(a) * r1)}`, k: q > 0 && q < 1 ? 1 : 0 };
  });

  const slipFlow = marker && text ? flowRows([text], v ? 500 : 400, 150, (v ? 46 : 42) * ((Number(params.titleSize) || 100) / 100), 28, 1.25) : null;
  const slipRows = slipFlow?.blocks[0] ?? [];
  const slipW = slipFlow ? Math.min(v ? 560 : 460, Math.max(...slipRows.map(emW)) * slipFlow.fs * 1.08 + 50) : 0;
  const slipH = slipFlow ? slipRows.length * slipFlow.fs * 1.25 + 26 : 0;
  const slipX = lim(tail[0] - slipW / 2, 36, stage.w - slipW - 36);
  const slipY = lim(tail[1] + (tail[1] > ty ? 10 : -slipH - 10), 36, stage.h - slipH - 36);

  const xs = [...pts.map((p) => p[0]), tx, ...(slipFlow ? [slipX, slipX + slipW] : [])], ys = [...pts.map((p) => p[1]), ty, ...(slipFlow ? [slipY, slipY + slipH] : [])];
  const pad = 46;
  const bx = Math.min(...xs) - pad, by = Math.min(...ys) - pad;
  const bw = Math.max(...xs) + pad - bx, bh = Math.max(...ys) + pad - by;

  const lineK = marker ? eOut(prog(t, at, hit)) * (1 - ex) : prog(t, hit - 0.2, hit);
  const curlK = !marker && shown ? eOut(prog(t, at, at + 0.3)) * (1 - prog(ex, 0, 0.3)) : 0;
  const shaft = marker ? path.seg(0, path.L) : shown ? path.seg(s1 + 8, path.L) : path.seg(0, path.L);
  const shaftW = marker ? 15 : 9;
  const ringPad = 12;
  const ringK = tw && th ? eOut(prog(t, hit - 0.02, hit + 0.42)) * (1 - prog(ex, 0, 0.6)) : 0;
  const rx = tx - tw / 2 - ringPad, ry = ty - th / 2 - ringPad, rw = tw + ringPad * 2, rh = th + ringPad * 2;
  const ringD = `M${f2(rx + rw * 0.1)} ${f2(ry + 3)}C${f2(rx + rw * 0.5)} ${f2(ry - 7)} ${f2(rx + rw * 0.9)} ${f2(ry - 3)} ${f2(rx + rw + 2)} ${f2(ry + rh * 0.12)}C${f2(rx + rw + 8)} ${f2(ry + rh * 0.5)} ${f2(rx + rw + 4)} ${f2(ry + rh * 0.9)} ${f2(rx + rw - 8)} ${f2(ry + rh + 2)}C${f2(rx + rw * 0.5)} ${f2(ry + rh + 8)} ${f2(rx + rw * 0.1)} ${f2(ry + rh + 3)} ${f2(rx - 3)} ${f2(ry + rh * 0.86)}C${f2(rx - 7)} ${f2(ry + rh * 0.5)} ${f2(rx - 3)} ${f2(ry + rh * 0.14)} ${f2(rx + rw * 0.2)} ${f2(ry - 6)}`;
  const line = (d: string, k: number, w: number, c: string) => <Stroke k={k} d={d} style={{ fill: "none", stroke: c, strokeWidth: w, strokeLinecap: "round", strokeLinejoin: "round" }} />;

  return (
    <ScrapStage kit={kit} lands={f2(hit)} className="skb-arw" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={bx} y={by} w={bw} h={bh} avoid={false}>
        <div style={{ position: "absolute", left: -bx, top: -by }}>
          <svg width={stage.w} height={stage.h} viewBox={`0 0 ${stage.w} ${stage.h}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} aria-hidden={!shown}>
            {curlK > 0 && <>{line(path.seg(0, Math.max(10, s0 - 14)), curlK, 13, halo)}{line(path.seg(0, Math.max(10, s0 - 14)), curlK, 6, color)}</>}
            {line(shaft, lineK, shaftW + 8, halo)}
            {line(shaft, lineK, shaftW, color)}
            {ringK > 0 && <>{line(ringD, ringK, 13, halo)}{line(ringD, ringK, 7, color)}</>}
            {(["halo", "ink"] as const).map((pass) => (
              <g key={pass}>
                {chars.map((c, i) => {
                  const order = rev ? i : chars.length - 1 - i;
                  const a = at + order * step;
                  if (t < a) return null;
                  const q = path.at(sOf(finals[i], a));
                  const rot = (q.a * 180) / Math.PI + (rev ? 180 : 0) + kit.jit(i + 5, 3);
                  const op = 1 - prog(ex, 0.72, 1);
                  return (
                    <text key={i} className="skb-arw-ch" x={0} y={0} fontSize={fs} textAnchor="middle" dominantBaseline="central" opacity={f2(op)}
                      transform={`translate(${f2(q.x)} ${f2(q.y)}) rotate(${f2(rot)})`}
                      fill={pass === "ink" ? "var(--skb-card-ink)" : halo} stroke={pass === "ink" ? "none" : halo} strokeWidth={pass === "ink" ? 0 : Math.max(10, fs * 0.34)} strokeLinejoin="round">
                      {c}
                    </text>
                  );
                })}
              </g>
            ))}
            {headK > 0 && ex < 0.97 && (
              <g opacity={f2(1 - prog(ex, 0.8, 1))} transform={`translate(${f2(headX)} ${f2(headY)}) scale(${f2(headK)}) translate(${f2(-headX)} ${f2(-headY)})`}>
                {headD.map((d, i) => <g key={i}>{line(d, 1, marker ? 30 : 24, halo)}</g>)}
                {headD.map((d, i) => <g key={i}>{line(d, 1, marker ? 17 : 12, color)}</g>)}
              </g>
            )}
            {ticks.map((k, i) => k.k > 0 && <g key={i}>{line(k.d, 1, 6, color)}</g>)}
          </svg>
          {slipFlow && slipRows.length > 0 && (
            <div className="skb-slip" style={{ position: "absolute", left: slipX, top: slipY, fontSize: slipFlow.fs, opacity: t < at ? 0 : 1, clipPath: `inset(-20px ${f2(ex * 100)}% -20px 0)`, transform: `rotate(${f2(kit.rot(tail[0] < tx ? -2 : 2, 3))}deg)` }}>
              {slipRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={at + 0.3 + i * 0.16} step={0.03} rise={5} /></div>)}
            </div>
          )}
          <span className="skb-arw-spot" data-drag-x="targetX" data-drag-y="targetY" title="拖我改指向的地方" style={{ left: tx - 30, top: ty - 30 }} />
        </div>
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapArrowDef: EffectDef<ScrapArrowParams> = {
  id: "scrap-arrow",
  hideControls: ["kDisplay", "kTexture", "kEdge"],
  addedAt: "2026-11-01",
  name: "ScrapArrow",
  description: "箭头标注 · 句子沿弧线一个字一个字飞出去,字本身就是箭杆,箭头尖扎在要指的地方;也可换成绕一圈的马克笔大箭头",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",
  faceExempt: "指向卡:箭头尖要到用户指定的目标,目标在脸旁时躲不开",

  selfExit: true,
  fn: "pointer",
  demo: { text: "看这里,这才是重点" },
  defaults: { ...KIT_DEFAULTS, hand: "", targetX: 1380, targetY: 300, targetW: 0, targetH: 0, text: "", layout: "sentence", color: "", titleSize: 100, at: 0 },
  controls: [
    { key: "targetX", label: "指向 · 横坐标(可在画布上拖)", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    { key: "targetY", label: "指向 · 纵坐标", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    { key: "targetW", label: "圈住的宽(0 = 不圈)", type: "range", min: 0, max: 1200, step: 1, unit: "px" },
    { key: "targetH", label: "圈住的高(0 = 不圈)", type: "range", min: 0, max: 1200, step: 1, unit: "px" },
    { key: "text", label: "说明(可空,不填就只有箭头)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "字当箭杆", value: "sentence" }, { label: "马克笔大箭头", value: "marker" }] },
    colorControl("color", "箭头色(空 = 强调色)"),
    { key: "titleSize", label: "字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "at", label: "开始的秒(0 = 自动)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapArrow,
};

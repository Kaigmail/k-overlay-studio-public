import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { hasTimes, itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { eBack, eIn, emW, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, holdBelowChin, KIT_CONTROLS, KIT_DEFAULTS, listFields, listKeep, prog, resolveKit, ScrapBlock, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapMapParams extends Record<string, unknown> {
  hand: ScrapHand;
  items: string;
  title: string;
  note: string;
  /** 版式:竖着绕的一张图 / 横长一条(横版在下方) */
  layout: "winding" | "rail";
  /** 逐条秒数:念到哪一站,虚线走到哪一站 */
  times: string;
  position: "left" | "right";
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

type P = { x: number; y: number };
const cubic = (a: P, c1: P, c2: P, b: P, u: number): P => {
  const m = 1 - u;
  return { x: m * m * m * a.x + 3 * m * m * u * c1.x + 3 * m * u * u * c2.x + u * u * u * b.x, y: m * m * m * a.y + 3 * m * m * u * c1.y + 3 * m * u * u * c2.y + u * u * u * b.y };
};

/** 手绘路线图:折好的地图一折折拉开,露出等高线,虚线从第一站走起,念到一站插一面小旗,终点打红叉;退场地图折回去 */
function ScrapMap({ params, playToken }: EffectProps<ScrapMapParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const wide = v || (params.layout === "rail" && !params.__capBox); // 横版长条在字幕的位置上,同屏时退回竖着绕
  const right = !v && params.position !== "left";
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const rows = listKeep(params.items as string, 8).map((x) => { // 超过 8 站,最后一站写「其余 N 条」
    const f = listFields(x, 3);
    return f.length === 1 ? { time: "", event: f[0], desc: "" } : { time: f[0], event: f[1], desc: f[2] ?? "" };
  });
  const n = rows.length;
  if (!n) return <ScrapStage kit={kit}><></></ScrapStage>;
  const title = String(params.title ?? "").trim(), note = String(params.note ?? "").trim();
  const W = v ? 1000 : wide ? Math.min(1560, 360 * n + 200) : 560;
  const titleF = flowRows([title], wide && note ? W * 0.5 : W - 80, wide ? 84 : 100, (wide ? 36 : 42) * ts, 28, 1.2);
  const titleRows = title ? titleF.blocks[0] : [];
  const titleH = titleRows.length ? titleRows.length * titleF.fs * 1.2 + 16 : 0;
  const noteF = flowRows([note], wide ? W * 0.42 : W - 70, wide ? 40 : 86, 32 * is, 26, 1.22);
  const noteRows = note ? noteF.blocks[0] : [];
  const noteH = noteRows.length ? noteRows.length * noteF.fs * 1.22 + 20 : 0;

  const step = n <= 2 ? 240 : n === 3 ? 215 : n === 4 ? 180 : n === 5 ? 148 : n === 6 ? 124 : n === 7 ? 108 : 96;
  const H = v ? 420 + Math.max(0, titleH - 60) : wide ? 320 + Math.max(0, titleH - 60) : Math.min(860, titleH + n * step + noteH + 34);
  const mapY = wide ? Math.max(0, Math.max(titleH, noteH) - 8) : titleH ? titleH - 8 : 0; // 横长一条:标题和手写句都放在图上方,不占站点的字
  const mapH = H - mapY;
  const X = v || wide ? (stage.w - W) / 2 : right ? stage.w - W - 36 : 36;
  const Y = v ? 1296 : wide ? stage.h - H - 24 : Math.max(50, (stage.h - H) / 2 - 20);

  const midY = mapY + mapH * 0.54; // 字上面的多留一点:旗子占地方
  const gapX = n > 1 ? (W - 180) / (n - 1) : W;
  const rowStep = (mapH - noteH - 24) / n;
  const stops: P[] = rows.map((_, i) => (wide
    ? { x: n === 1 ? W / 2 : 90 + i * gapX, y: midY + (n === 1 ? 0 : i % 2 ? 14 : -14) }
    : { x: i % 2 ? W - 84 : 84, y: mapY + 12 + rowStep * (i + 0.5) }));
  const segs = stops.slice(1).map((b, i) => {
    const a = stops[i];
    const c1 = wide ? { x: a.x + gapX * 0.5, y: a.y + (i % 2 ? 46 : -46) } : { x: a.x, y: a.y + rowStep * 0.62 };
    const c2 = wide ? { x: b.x - gapX * 0.5, y: b.y + (i % 2 ? -46 : 46) } : { x: b.x, y: b.y - rowStep * 0.62 };
    return { a, b, c1, c2 };
  });
  // 字:时间、事件、说明一起算字号;竖着的图字放另一侧,横长的上下交替
  const labels = rows.map((r, i) => {
    const bw = wide ? (n === 1 ? W * 0.8 : Math.min(n <= 2 ? 620 : 2 * gapX - 40, W - 40)) : W - 84 - 62 - 40;
    const bh = wide ? (i % 2 ? mapH * 0.46 - 42 : mapH * 0.54 - 68) : rowStep - 14;
    // 横长一条放不下三行时,说明接在事件后面,不丢
    const tight = wide && bh < 100 && !!r.desc;
    const event = tight ? `${r.event} ${r.desc}` : r.event, desc = tight ? "" : r.desc;
    const texts = [r.time, event, desc].filter(Boolean);
    const f = flowRows(texts, bw, bh, (wide ? 34 : n <= 3 ? 46 : 38) * is, 26, 1.2);
    let k = 0;
    const blocks = [r.time, event, desc].map((x) => (x ? f.blocks[k++] : []));
    const lw = Math.min(bw, Math.max(...f.blocks.flat().map(emW)) * f.fs * 1.06 + 8);
    const lh = f.blocks.flat().length * f.fs * 1.2;
    const up = i % 2 === 0;
    const s = stops[i];
    const lx = wide ? Math.max(10, Math.min(W - lw - 10, s.x - lw / 2)) : i % 2 ? s.x - 62 - lw : s.x + 62;
    const ly = wide ? (up ? Math.max(mapY + 4, s.y - 52 - lh) : s.y + (i === n - 1 ? 44 : 22)) : s.y - lh / 2;
    return { fs: f.fs, time: blocks[0], event: blocks[1], desc: blocks[2], lx, ly, lw, align: wide ? "left" : i % 2 ? "right" : "left" } as const;
  });

  const gap = Math.min(0.62, 2.4 / n);
  const openEnd = 0.46;
  const timed = hasTimes(params.times);
  const ats = itemTimes(params.times, n, (i) => openEnd + 0.1 + i * gap);
  const doneAt = ats[n - 1] + 0.3;
  const t = timed ? clock.t : fitClock(clock.t, clock.D, doneAt + 0.6);
  const ex = Number.isFinite(clock.D) ? eIn(prog(clock.t, clock.D - 0.34, clock.D - 0.02)) : 0;
  const open = eOut(prog(t, 0, openEnd)) * (1 - ex);
  const walkOf = (i: number) => eOut(prog(t, ats[i + 1] - 0.4, ats[i + 1]));
  let walker: P | null = stops[0];
  const routeD = segs.map((s, i) => {
    const k = walkOf(i);
    if (k <= 0) return "";
    const pts = Array.from({ length: 25 }, (_, j) => cubic(s.a, s.c1, s.c2, s.b, (j / 24) * k));
    if (k < 1) walker = pts[24];
    else if (i === segs.length - 1) walker = null;
    else walker = s.b;
    return pts.map((q, j) => `${j ? "L" : "M"}${f2(q.x)} ${f2(q.y)}`).join("");
  }).join("");
  if (n === 1) walker = null;
  const folds = 4;

  // 等高线和一条河:跟随机码走,只是纸上的底纹。点连成平滑的闭合曲线
  const contour = (cx: number, cy: number, r: number, s: number) => {
    const N = 10;
    const pts = Array.from({ length: N }, (_, i) => {
      const a = (i / N) * Math.PI * 2;
      const q = r * (0.8 + kit.rnd(s + i) * 0.36);
      return { x: cx + Math.cos(a) * q * 1.5, y: cy + Math.sin(a) * q };
    });
    return `M${f2((pts[0].x + pts[N - 1].x) / 2)} ${f2((pts[0].y + pts[N - 1].y) / 2)}${pts.map((p, i) => { const q = pts[(i + 1) % N]; return `Q${f2(p.x)} ${f2(p.y)} ${f2((p.x + q.x) / 2)} ${f2((p.y + q.y) / 2)}`; }).join("")}Z`;
  };
  const hills = [[W * 0.3, mapY + mapH * 0.3], [W * 0.74, mapY + mapH * 0.7]];
  const river = wide ? `M0 ${f2(mapY + mapH * 0.82)}C${f2(W * 0.3)} ${f2(mapY + mapH * 0.62)} ${f2(W * 0.5)} ${f2(mapY + mapH * 1.02)} ${W} ${f2(mapY + mapH * 0.72)}` : `M${f2(W * 0.84)} ${mapY}C${f2(W * 0.5)} ${f2(mapY + mapH * 0.3)} ${f2(W * 1.02)} ${f2(mapY + mapH * 0.6)} ${f2(W * 0.3)} ${f2(mapY + mapH)}`;

  return (
    <ScrapStage kit={kit} lands={f2(doneAt)} itemLands={ats.map((a) => a + 0.22)} className="skb-map" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} ways={v ? [] : undefined}>
        <div style={{ position: "absolute", inset: 0, transformOrigin: "0 50%", transform: `scaleX(${f2(0.06 + 0.94 * open)})`, opacity: open <= 0 ? 0 : 1 }}>
          <div className="skb-map-paper" style={{ left: 0, top: mapY, width: W, height: mapH, boxShadow: "0 10px 26px rgba(20, 12, 4, .38)" }}>
            <svg width={W} height={mapH} viewBox={`0 ${mapY} ${W} ${mapH}`} style={{ position: "absolute", inset: 0 }} aria-hidden>
              <path d={river} fill="none" stroke={kit.accent3} strokeOpacity=".22" strokeWidth="26" strokeLinecap="round" />
              {hills.map(([cx, cy], i) => [1, 0.66, 0.34].map((r, j) => <path key={`${i}${j}`} d={contour(cx, cy, r * Math.min(mapH * 0.34, 130), i * 11 + j * 2)} fill="none" stroke="var(--skb-card-ink)" strokeOpacity=".2" strokeWidth="2.5" strokeLinejoin="round" />))}
            </svg>
            {Array.from({ length: folds }, (_, i) => (
              <i key={i} className="skb-map-fold" style={{ left: `${(i / folds) * 100}%`, width: `${100 / folds}%`, opacity: f2(0.42 + 0.58 * (1 - open)), background: `linear-gradient(90deg, rgba(0,0,0,${i % 2 ? 0.14 : 0.02}), rgba(0,0,0,${i % 2 ? 0.02 : 0.14}))` }} />
            ))}
          </div>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} aria-hidden>
            {routeD && <path d={routeD} fill="none" stroke={kit.penOnCard} strokeWidth="6" strokeLinecap="round" strokeDasharray="2 17" />}
            {stops.map((s, i) => {
              const k = prog(t, ats[i], ats[i] + 0.22);
              if (k <= 0) return null;
              const last = i === n - 1 && n > 1;
              if (last) {
                return <g key={i} transform={`translate(${f2(s.x)} ${f2(s.y)})`}>
                  <Stroke k={prog(k, 0, 0.5)} d="M-24 -24L24 24" style={{ fill: "none", stroke: kit.penOnCard, strokeWidth: 12, strokeLinecap: "round" }} />
                  <Stroke k={prog(k, 0.5, 1)} d="M24 -24L-24 24" style={{ fill: "none", stroke: kit.penOnCard, strokeWidth: 12, strokeLinecap: "round" }} />
                  <Stroke k={eOut(prog(t, ats[i] + 0.2, ats[i] + 0.5))} d="M-34 -12C-40 -38 -4 -48 22 -38S50 16 22 34C-4 46 -38 34 -38 6" style={{ fill: "none", stroke: "var(--skb-card-ink)", strokeWidth: 3.5, strokeLinecap: "round" }} />
                </g>;
              }
              const h = eBack(k);
              return <g key={i} transform={`translate(${f2(s.x)} ${f2(s.y)}) scale(${f2(h * (wide ? 0.8 : 1))})`}>
                <circle r="9" fill="var(--skb-card-ink)" />
                <path d="M0 0V-52" stroke="var(--skb-card-ink)" strokeWidth="4.5" strokeLinecap="round" />
                <path d="M0 -52L36 -41L0 -29Z" fill={kit.penOnCard} transform={`rotate(${f2(Math.sin(t * 5 + i) * 3)} 0 -40)`} />
              </g>;
            })}
            {walker && t > ats[0] && <g transform={`translate(${f2(walker.x)} ${f2(walker.y)})`}>
              <circle r="15" fill="var(--skb-card)" />
              <circle r="10" fill={kit.penOnCard} />
            </g>}
          </svg>
          {labels.map((l, i) => {
            const k = eOut(prog(t, ats[i] + 0.04, ats[i] + 0.36));
            return k > 0 ? (
              <div key={i} className="skb-map-label" style={{ left: l.lx - 8, top: l.ly - 3, width: l.lw + 16, padding: "3px 8px", boxSizing: "border-box", fontSize: l.fs, textAlign: l.align, clipPath: l.align === "right" ? `inset(-6px -6px -6px ${f2((1 - k) * 100)}%)` : `inset(-6px ${f2((1 - k) * 100)}% -6px -6px)` }}>
                {l.time.map((x, j) => <div key={`t${j}`} className="skb-map-time" style={{ color: kit.penOnCard }}>{x}</div>)}
                {l.event.map((x, j) => <div key={`e${j}`} className="skb-map-event">{x}</div>)}
                {l.desc.map((x, j) => <div key={`d${j}`} className="skb-map-desc">{x}</div>)}
              </div>
            ) : null;
          })}
        </div>
        {titleRows.length > 0 && <div className="skb-slip" style={{ position: "absolute", left: 18, top: 0, fontSize: titleF.fs, lineHeight: 1.2, padding: "4px 18px 6px", background: "var(--skb-card-ink)", color: "var(--skb-card)", opacity: t <= 0 ? 0 : 1, clipPath: `inset(-20px ${f2(ex * 100)}% -20px 0)` }}>
          {titleRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={0.02} step={0.02} rise={5} /></div>)}
        </div>}
        {noteRows.length > 0 && <div className="skb-slip" style={{ position: "absolute", right: 16, top: wide ? 0 : H - noteH - 8, fontSize: noteF.fs, lineHeight: 1.22, padding: "2px 14px 4px", background: "var(--skb-card-ink)", color: "var(--skb-card)", opacity: t < doneAt ? 0 : 1, clipPath: `inset(-20px ${f2(ex * 100)}% -20px 0)` }}>
          {noteRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={doneAt + i * 0.14} step={0.025} rise={4} /></div>)}
        </div>}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapMapDef: EffectDef<ScrapMapParams> = {
  id: "scrap-map",
  hideControls: ["kDisplay", "kTexture", "kEdge", "kTilt"],
  addedAt: "2026-11-02",
  name: "ScrapMap",
  description: "手绘路线图 · 折好的地图一折折拉开露出等高线,虚线走到哪站插哪面小旗,终点打红叉圈住,退场折回去;竖着绕、横长一条两版",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "timeline",
  demo: { title: "一路走到这里" },
  holdZone: holdBelowChin,
  defaults: { ...KIT_DEFAULTS, hand: "", items: "第一年,起步|第三年,转折|今天,到这里", title: "", note: "", layout: "winding", position: "right", ...TIMES_DEFAULTS, titleSize: 100, itemSize: 100 },
  controls: [
    { key: "items", label: "各站(时间,事件,说明;用 | 分开,最多 6 站,多的并进最后一站)", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "手写一句(可空,走到终点才出)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "竖着绕(竖版横长)", value: "winding" }, { label: "横长一条", value: "rail" }] },
    { key: "position", label: "放哪边(横版竖着绕)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    TIMES_CONTROL,
    { key: "titleSize", label: "标题大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "各站字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapMap,
};

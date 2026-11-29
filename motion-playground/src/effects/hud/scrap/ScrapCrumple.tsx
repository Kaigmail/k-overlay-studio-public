import { useMemo } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { eBack, eIn, eInOut, eOut, f2, flowRows, frameControls, HAND_CONTROL, holdBelowChin, HandText, KIT_CONTROLS, KIT_DEFAULTS, listItems, prog, resolveKit, rnd, ScrapBlock, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapCrumpleParams extends Record<string, unknown> {
  hand: ScrapHand;
  items: string;
  text: string;
  note: string;
  /** 版式:扔出画面 / 扔进纸篓 */
  layout: "toss" | "bin";
  position: "left" | "right";
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

type P = [number, number];
/** 三角网格。顶点共用,揉的时候三角形不散开 */
function buildMesh(W: number, H: number, sd: number, ballR: number) {
  const cols = W > H ? 9 : 6, rows = W > H ? 5 : 7;
  const id = (c: number, r: number) => r * (cols + 1) + c;
  const verts = Array.from({ length: (cols + 1) * (rows + 1) }, (_, i) => {
    const c = i % (cols + 1), r = Math.floor(i / (cols + 1));
    const edgeC = c === 0 || c === cols, edgeR = r === 0 || r === rows;
    const src: P = [(c / cols) * W + (edgeC ? 0 : (rnd(i + sd) - 0.5) * (W / cols) * 0.5), (r / rows) * H + (edgeR ? 0 : (rnd(i * 2.3 + sd) - 0.5) * (H / rows) * 0.5)];
    const dx = src[0] - W / 2, dy = src[1] - H / 2;
    const a = Math.atan2(dy, dx) + (rnd(i * 3.1 + sd) - 0.5) * 2.2;
    const q = ballR * (0.3 + rnd(i * 4.7 + sd) * 0.75);
    const dst: P = [W / 2 + Math.cos(a) * q, H / 2 + Math.sin(a) * q];
    // 从四周先往里收
    const far = Math.hypot(dx / (W / 2), dy / (H / 2)) / Math.SQRT2;
    return { src, dst, delay: (1 - far) * 0.4 };
  });
  const tris: [number, number, number][] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = id(c, r), b = id(c + 1, r), d = id(c, r + 1), e = id(c + 1, r + 1);
    if ((c + r) % 2) tris.push([a, b, d], [b, e, d]); else tris.push([a, b, e], [a, e, d]);
  }
  return { verts, tris };
}
/** 把源三角形变到目标三角形的仿射矩阵 */
function affine(s: P[], d: P[]) {
  const [x0, y0] = s[0], [x1, y1] = s[1], [x2, y2] = s[2];
  const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0) || 1e-6;
  const a = ((d[1][0] - d[0][0]) * (y2 - y0) - (d[2][0] - d[0][0]) * (y1 - y0)) / det;
  const c = ((d[2][0] - d[0][0]) * (x1 - x0) - (d[1][0] - d[0][0]) * (x2 - x0)) / det;
  const b = ((d[1][1] - d[0][1]) * (y2 - y0) - (d[2][1] - d[0][1]) * (y1 - y0)) / det;
  const e = ((d[2][1] - d[0][1]) * (x1 - x0) - (d[1][1] - d[0][1]) * (x2 - x0)) / det;
  return `matrix(${a.toFixed(4)},${b.toFixed(4)},${c.toFixed(4)},${e.toFixed(4)},${(d[0][0] - a * x0 - c * y0).toFixed(2)},${(d[0][1] - b * x0 - e * y0).toFixed(2)})`;
}
/** 纸团:一圈不规则的折面 */
function Ball({ R, paper, sd }: { R: number; paper: string; sd: number }) {
  const n = 11;
  const rim: P[] = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, q = R * (0.84 + rnd(i + sd) * 0.2); return [Math.cos(a) * q, Math.sin(a) * q]; });
  const core: P[] = Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2 + 0.3, q = R * (0.28 + rnd(i * 1.9 + sd) * 0.3); return [Math.cos(a) * q, Math.sin(a) * q]; });
  const pts = (l: P[]) => l.map(([x, y]) => `${f2(x)},${f2(y)}`).join(" ");
  const facets = rim.flatMap((p, i) => [[p, rim[(i + 1) % n], core[i]], [core[i], rim[(i + 1) % n], core[(i + 1) % n]]] as P[][]);
  return (
    <svg width={R * 2.4} height={R * 2.4} viewBox={`${-R * 1.2} ${-R * 1.2} ${R * 2.4} ${R * 2.4}`} style={{ display: "block", overflow: "visible", filter: "drop-shadow(0 10px 10px rgba(20,12,4,.45))" }} aria-hidden>
      <polygon points={pts(rim)} fill={paper} />
      {facets.map((f, i) => { const light = (f[0][0] + f[1][0] + f[2][0] - (f[0][1] + f[1][1] + f[2][1]) * 0.8) / (R * 3); const o = Math.abs(light) * 0.3 + rnd(i * 2.1 + sd) * 0.1; return <polygon key={i} points={pts(f)} fill={light > 0 ? "#fff" : "#2a1c0c"} opacity={f2(o)} stroke="rgba(60,44,24,.28)" strokeWidth="1" />; })}
      <polygon points={pts(core)} fill="#2a1c0c" opacity="0.12" />
    </svg>
  );
}

/**
 * 揉掉纸团:一张横线纸写满痛点,然后真的被揉起来——纸是一张共用顶点的三角网,四周先往里收,字跟着皱,折面明暗一块块冒出来。
 * 成团后甩一条抛物线飞出画面或砸进纸篓,原地写上新说法。
 */
function ScrapCrumple({ params, playToken }: EffectProps<ScrapCrumpleParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const bin = params.layout === "bin";
  const toRight = !v && params.position === "right";
  const items = listItems(String(params.items ?? ""), Infinity);
  const text = String(params.text ?? "").trim(), note = String(params.note ?? "").trim();
  const W = v ? 940 : 500, maxH = v ? 410 : 620;
  const ballR = v ? 96 : 104;
  const X = v ? (stage.w - W) / 2 : toRight ? stage.w - W - 56 : 56;
  const pad = 36;
  const lh = 1.34;
  // 写满这张纸:字往大了排,纸高跟着字走
  const flow = flowRows(items, W - pad * 2 - 10, maxH - pad * 2, (v ? 62 : 66) * is, 26, lh, 4);
  const rows = flow.blocks.flat();
  const H = Math.round(Math.min(maxH, Math.max(v ? 300 : 360, rows.length * flow.fs * lh + pad * 2 + 8)));
  const Y = v ? 1296 : Math.max(60, 450 - H / 2);
  const sd = kit.seed * 7.31 + 3;
  const mesh = useMemo(() => buildMesh(W, H, sd, ballR), [W, H, sd, ballR]);

  const finite = Number.isFinite(D);
  const writeEnd = 0.12 + rows.length * 0.16 + 0.2;
  // 没写新说法:这张纸是全部内容,留到快结束才揉;写了新说法才早点揉,把后半段让给它
  const hasNew = !!text || !!note;
  const crumpleAt = finite ? (hasNew ? Math.max(0.55, Math.min(Math.max(writeEnd + 0.35, D * 0.42), D - 1.25)) : Math.max(0.55, D - 1.5)) : 2.6;
  const speed = Math.min(1, (crumpleAt - 0.1) / writeEnd);
  const crDur = 0.56;
  const flyAt = crumpleAt + crDur + 0.06, flyDur = 0.56;
  const inK = eOut(prog(t, 0, 0.24));
  const raw = prog(t, crumpleAt, crumpleAt + crDur);
  const flying = prog(t, flyAt, flyAt + flyDur);
  const ex = finite ? prog(t, D - 0.32, D - 0.02) : 0;

  // 正文纸
  const sheet = (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, background: kit.sheet, backgroundImage: `repeating-linear-gradient(180deg, transparent 0, transparent ${f2(flow.fs * lh - 2)}px, color-mix(in srgb, ${kit.accent3} 28%, transparent) ${f2(flow.fs * lh - 2)}px, color-mix(in srgb, ${kit.accent3} 28%, transparent) ${f2(flow.fs * lh)}px)`, backgroundPosition: `0 ${pad}px`, color: kit.sheetInk }}>
      <div style={{ position: "absolute", left: pad + 10, top: pad, width: W - pad * 2 - 10, fontFamily: "var(--skb-hand)", fontWeight: 600, fontSize: flow.fs, lineHeight: lh }}>
        {rows.map((s, i) => <div key={i} style={{ whiteSpace: "nowrap" }}><HandText text={s} t={t * (1 / speed)} at={0.12 + i * 0.16} step={0.012} rise={4} /></div>)}
      </div>
      <div style={{ position: "absolute", left: 22, top: 0, bottom: 0, width: 3, background: kit.accent, opacity: 0.5 }} />
    </div>
  );

  const ballIn = prog(raw, 0.76, 1);
  // 飞行:toss 飞出画面;bin 落进纸篓,碰一下篓沿再进去
  const binW = v ? 150 : 170, binH = v ? 170 : 190;
  const binX = v ? W - binW - 10 : toRight ? 10 : W - binW - 10, binY = v ? H - binH : H + 44;
  const cx = W / 2, cy = H / 2;
  const outX = (v ? 1 : toRight ? 1 : -1) * (stage.w * 0.7);
  let bx = cx, by = cy, spin = 0, ballOn = raw >= 0.76, ballFront = true;
  if (flying > 0) {
    spin = flying * 620 * (toRight || v ? 1 : -1);
    if (bin) {
      const tx = binX + binW / 2, ty = binY + binH * 0.42;
      const fl = eInOut(Math.min(1, flying / 0.9));
      bx = cx + (tx - cx) * fl;
      by = cy + (ty - cy) * fl - Math.sin(fl * Math.PI) * (v ? 60 : 170);
      ballFront = flying < 0.72;
      ballOn = flying < 1;
    } else {
      bx = cx + outX * flying;
      by = cy - Math.sin(flying * Math.PI * 0.85) * (v ? 60 : 240) + eIn(flying) * 320;
      ballOn = flying < 1;
    }
  }
  // 新说法写在纸原来的位置,纸团一离手就开始
  const newAt = flyAt + 0.1;
  const noteW = bin && v ? W - binW - 60 : W - 60;
  const tf = flowRows([text], (bin && v ? W - binW - 70 : W - 90) - 44, Math.min(H * 0.64, bin && !v ? 340 : 400), (v ? 76 : 70) * ts, 30, 1.18);
  const tRows = text ? tf.blocks[0] : [];
  const tH = tRows.length * tf.fs * 1.18 + 40;
  const nf = flowRows([note], noteW - 40, 90, 34 * is, 26, 1.22);
  const nRows = note ? nf.blocks[0] : [];
  const newK = eBack(prog(t, newAt, newAt + 0.3));
  const noteAt = newAt + 0.34;
  // 退场呼应进场:新纸自己也被揉成一团,再照同样的方向甩走
  const reCr = eIn(prog(ex, 0, 0.5)), reFly = prog(ex, 0.42, 1);
  const binK = eBack(prog(t, flyAt - 0.3, flyAt)) * (1 - eIn(ex));
  const shake = bin && flying >= 0.86 ? Math.exp(-(t - flyAt - flyDur * 0.86) * 8) * Math.sin((t - flyAt) * 34) * 4 : 0;
  const peel = (i: number, n: number) => eIn(prog(ex, (i / Math.max(1, n)) * 0.3, 1));
  const blockH = bin && !v ? H + 44 + binH : H;

  return (
    <ScrapStage kit={kit} lands={f2(crumpleAt)} className="skb-crm" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={blockH} ways={v ? [] : undefined}>
        {bin && binK > 0 && (
          <svg width={binW} height={binH} style={{ position: "absolute", left: binX, top: binY, overflow: "visible", transformOrigin: "50% 100%", transform: `translateY(${f2((1 - binK) * 60)}px) rotate(${f2(shake)}deg) scale(${f2(Math.max(0, binK))})`, filter: "drop-shadow(0 8px 8px rgba(20,12,4,.45))" }} aria-hidden>
            <path d={`M4 14L${binW - 4} 14L${binW - 24} ${binH - 2}L24 ${binH - 2}Z`} fill={kit.accent3} />
            {[0.25, 0.5, 0.75].map((q) => <path key={q} d={`M${f2(4 + (binW - 8) * q)} 18L${f2(24 + (binW - 48) * q)} ${binH - 6}`} stroke={kit.on(kit.accent3)} strokeWidth="4" opacity="0.5" />)}
            <ellipse cx={binW / 2} cy="14" rx={binW / 2 - 2} ry="13" fill="#1d150b" stroke={kit.on(kit.accent3)} strokeWidth="5" />
          </svg>
        )}
        {raw <= 0 && t > 0 && <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: inK, transform: `translateY(${f2((1 - inK) * 40)}px) rotate(${f2(kit.rot(toRight ? 1 : -1, 1, 1.4))}deg)`, boxShadow: "0 12px 18px rgba(20,12,4,.42)" }}>{sheet}</div>}
        {raw > 0 && raw < 1 && (
          <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: `rotate(${f2(kit.rot(toRight ? 1 : -1, 1, 1.4) * (1 - raw))}deg)`, filter: "drop-shadow(0 10px 12px rgba(20,12,4,.4))" }}>
            {mesh.tris.map((tri, i) => {
              const at = tri.map((id) => {
                const m = mesh.verts[id];
                const k = eInOut(prog(raw, m.delay, Math.min(1, m.delay + 0.6)));
                return [m.src[0] + (m.dst[0] - m.src[0]) * k, m.src[1] + (m.dst[1] - m.src[1]) * k] as P;
              });
              const src = tri.map((id) => mesh.verts[id].src);
              // 三角形往外扩一点,不露缝
              const c = [(src[0][0] + src[1][0] + src[2][0]) / 3, (src[0][1] + src[1][1] + src[2][1]) / 3];
              const clip = src.map(([x, y]) => `${f2(x + (x - c[0]) * 0.03)}px ${f2(y + (y - c[1]) * 0.03)}px`).join(",");
              const shade = rnd(i * 1.37 + sd);
              return (
                <div key={i} style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "0 0", transform: affine(src, at), clipPath: `polygon(${clip})` }}>
                  {sheet}
                  <div style={{ position: "absolute", inset: 0, background: shade > 0.5 ? "#fff" : "#2a1c0c", opacity: f2(raw * (shade > 0.5 ? shade - 0.5 : 0.5 - shade) * 0.9) }} />
                </div>
              );
            })}
          </div>
        )}
        {tRows.length > 0 && newK > 0 && (
          <div style={{ position: "absolute", left: 20, top: bin && v ? 10 : Math.max(0, (H - tH) / 2 - (nRows.length ? 40 : 0)), width: bin && v ? W - binW - 60 : W - 40, opacity: reCr >= 1 ? 0 : 1, transform: `rotate(${f2(kit.rot(toRight ? 1.2 : -1.2, 2, 1.6) + reCr * 30)}deg) scale(${f2(Math.max(0.2, newK) * (1 - reCr * 0.8))})`, transformOrigin: "50% 50%" }}>
            {/* 落定时抽出一张新的横线纸，显示手写大字和红笔划线。 */}
            <div style={{ position: "relative", background: kit.sheet, backgroundImage: `repeating-linear-gradient(180deg, transparent 0, transparent ${f2(tf.fs * 1.18 - 2)}px, color-mix(in srgb, ${kit.accent3} 28%, transparent) ${f2(tf.fs * 1.18 - 2)}px, color-mix(in srgb, ${kit.accent3} 28%, transparent) ${f2(tf.fs * 1.18)}px)`, backgroundPosition: "0 20px", color: kit.sheetInk, padding: "20px 22px 26px", fontFamily: "var(--skb-hand)", fontWeight: 800, fontSize: tf.fs, lineHeight: 1.18, boxShadow: "0 10px 16px rgba(20,12,4,.42)", width: "fit-content", borderRadius: "var(--skb-r)" }}>
              {tRows.map((s, i) => <div key={i} style={{ whiteSpace: "nowrap", position: "relative" }}><HandText text={s} t={t} at={newAt + i * 0.1} step={0.02} rise={6} />{i === tRows.length - 1 && <svg style={{ position: "absolute", left: 0, bottom: -10, width: "100%", height: 16, overflow: "visible" }} viewBox="0 0 400 16" preserveAspectRatio="none" aria-hidden><Stroke k={eOut(prog(t, newAt + 0.3, newAt + 0.56))} d="M3 10c80-8 170 6 240 0s100-6 154 2" style={{ fill: "none", stroke: kit.penOnCard, strokeWidth: 7, strokeLinecap: "round", vectorEffect: "non-scaling-stroke" }} /></svg>}</div>)}
            </div>
          </div>
        )}
        {nRows.length > 0 && t >= noteAt && (
          <div className="skb-slip" style={{ position: "absolute", left: 24, top: tRows.length ? Math.max(0, (H - tH) / 2 - 40) + tH + 14 : H / 2 - 30, fontSize: nf.fs, opacity: 1 - peel(0, 1), transform: `rotate(${f2(kit.rot(0.8, 3, 1))}deg)` }}>
            {nRows.map((s, i) => <div key={i}><HandText text={s} t={t} at={noteAt + i * 0.1} step={0.02} rise={5} /></div>)}
          </div>
        )}
        {reCr > 0.5 && reFly < 1 && hasNew && (
          <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, zIndex: 6, transform: `translate(${f2(cx + outX * reFly)}px,${f2(cy - Math.sin(reFly * Math.PI * 0.85) * (v ? 60 : 200) + eIn(reFly) * 300)}px) rotate(${f2(reFly * 540 * (toRight || v ? 1 : -1))}deg) scale(${f2(0.6 + reCr * 0.2)})` }}>
            <div style={{ position: "absolute", transform: "translate(-50%,-50%)" }}><Ball R={ballR} paper={kit.sheet} sd={sd + 5} /></div>
          </div>
        )}
        {ballOn && ballIn > 0 && (
          <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, zIndex: ballFront ? 6 : 0, transform: `translate(${f2(bx)}px,${f2(by)}px) rotate(${f2(spin + (kit.seed ? kit.seed * 19 : 0))}deg) scale(${f2(0.86 + ballIn * 0.14)})`, opacity: f2(ballIn) }}>
            <div style={{ position: "absolute", transform: "translate(-50%,-50%)" }}><Ball R={ballR} paper={kit.sheet} sd={sd} /></div>
          </div>
        )}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapCrumpleDef: EffectDef<ScrapCrumpleParams> = {
  id: "scrap-crumple",
  hideControls: ["kDisplay", "kTexture", "kEdge"],
  addedAt: "2026-11-02",
  name: "ScrapCrumple",
  description: "揉掉纸团 · 痛点写满一张横线纸,整张真的被揉起来,字跟着皱,成团后甩出画面或砸进纸篓,原地写上新说法",
  tags: ["塌缩收拢"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "flip",
  holdZone: holdBelowChin,
  demo: { text: "选题决定一半", note: "从今天起别再这样" },
  defaults: { ...KIT_DEFAULTS, hand: "", items: "每天更新没人看|花三天剪一条|越努力越焦虑", text: "", note: "", layout: "toss", position: "left", titleSize: 100, itemSize: 100 },
  controls: [
    { key: "items", label: "痛点(用 | 分开)", type: "text" },
    { key: "text", label: "新说法(可空,纸团扔走后出现)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "扔出画面", value: "toss" }, { label: "扔进纸篓", value: "bin" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    { key: "titleSize", label: "新说法大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "痛点字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapCrumple,
};

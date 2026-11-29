import type { EffectDef, EffectProps } from "../../types";
import { stageSize, useStageRatio, type StageRatio } from "../../../stage";
import { cl, clipEm, eBack, f2, HAND_CONTROL, KIT_CONTROLS, KIT_DEFAULTS, prog, resolveKit, rnd, ScrapStage, tornLine, useScrapClock, type ScrapHand } from "./kit";
import { CAM_CARD_CONTROLS, CAM_CARD_DEFAULTS, camCardPip, CamLive, camMove, camPaperOpacity, type CamShape } from "./cam";

export interface ScrapCamTornParams extends Record<string, unknown> {
  hand: ScrapHand;
  camSrc: string;
  side: string;
  size: number;
  note: string;
  layout: "hole" | "tall" | "slit";
  __start?: number;
  __end?: number;
}

function tornBox(p: Record<string, unknown>, ratio: StageRatio): CamShape {
  const { w: SW, h: SH } = stageSize(ratio);
  const v = ratio === "v";
  const later = p.side === "right";
  const k = Math.max(0.5, Math.min(1.4, (Number(p.size) || 100) / 100));
  const dw = Number(p.camDW) || 0;
  const dx = Number(p.camDX) || 0, dy = Number(p.camDY) || 0;
  const rot = resolveKit(p).rot(later ? 1 : -1, 21, 1.4);
  if (p.layout === "slit") {
    // 一道横贯画面的撕口:宽度伸出画面,只看得到上下两道撕边
    const h = Math.round((v ? 820 : 520) * k); // 竖版素材铺满宽时脸有这么高,再窄就只剩眼到鼻
    return { x: -60 + dx, y: (v ? (later ? Math.max(210, 1560 - h) : 190) : later ? SH - h - 70 : 70) + dy, w: SW + 120, h, r: 0, rot: rot * 0.5 };
  }
  const tall = p.layout === "tall";
  const w = Math.max(280, Math.min(SW - 60, (tall ? (v ? 660 : 600) : v ? 880 : 860) * k + dw));
  const h = Math.round(w * (tall ? 1.36 : 0.86));
  const x = v ? (SW - w) / 2 : later ? SW - 80 - w : 80;
  const y = v ? (later ? Math.max(980, 1560 - h) : 210) : (SH - h) / 2;
  return { x: x + dx, y: y + dy, w, h, r: 0, rot };
}

const PAD = 34;
/** 洞的边:不规则八边形,每边是撕纸的锯齿。随机码换一个,洞就换一个样;形状不撕的配方也撕,这张卡就是撕出来的 */
function holePts(w: number, h: number, seed: number, edgeK: number, slit: boolean): [number, number][] {
  const s = 7 + seed * 7.31;
  const a = 5.5 * Math.max(0.6, edgeK);
  if (slit) {
    return [...tornLine(-40, PAD, w + 40, PAD, s, a, 11), ...tornLine(w + 40, h - PAD, -40, h - PAD, s + 3, a, 11)];
  }
  const cut = (i: number) => 26 + rnd(s + i * 2.1) * 64;
  const c = [
    [PAD + cut(0), PAD], [w - PAD - cut(1), PAD + rnd(s + 9) * 18], [w - PAD, PAD + cut(2)], [w - PAD - rnd(s + 10) * 18, h - PAD - cut(3)],
    [w - PAD - cut(4), h - PAD], [PAD + cut(5), h - PAD - rnd(s + 11) * 18], [PAD, h - PAD - cut(6)], [PAD + rnd(s + 12) * 18, PAD + cut(7)],
  ];
  return c.flatMap((q, i) => tornLine(q[0], q[1], c[(i + 1) % 8][0], c[(i + 1) % 8][1], s + i, a, 11).slice(1));
}
const baseOf = (p: Record<string, unknown>, ratio: StageRatio) => {
  const B = tornBox(p, ratio);
  const kit = resolveKit(p);
  return { B, pts: holePts(B.w, B.h, kit.seed, kit.edgeK, p.layout === "slit") };
};
/** 窗的形状:百分比写,窗从满屏收进来时一路跟着缩;刚开始往外撑,不露边 */
const holeClip = (p: Record<string, unknown>, ratio: StageRatio, k: number) => {
  if (k < 0.02) return undefined;
  const { B, pts } = baseOf(p, ratio);
  const out = 1 + (1 - cl((k - 0.4) / 0.42)) * 1.6; // k 到 0.82 正好贴回洞口,白茬这时才出现
  return `polygon(${pts.map(([x, y]) => `${f2(50 + (x / B.w - 0.5) * 100 * out)}% ${f2(50 + (y / B.h - 0.5) * 100 * out)}%`).join(",")})`;
};

/** 撕边窗口:纸被撕开一个洞,人在洞里。洞口一圈露出纸芯的白茬和纤维,几片撕开的纸瓣往外翻 */
function ScrapCamTorn({ params, playToken }: EffectProps<ScrapCamTornParams>) {
  const ratio = useStageRatio();
  const p = params as Record<string, unknown>;
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const { B, pts } = baseOf(p, ratio);
  const g = camMove(B, ratio, t, D);
  const clip = holeClip(p, ratio, g.k);
  const frame = cl((g.k - 0.82) / 0.12);
  const pop = eBack(prog(g.k, 0.7, 1));
  const cx = B.w / 2, cy = B.h / 2;
  const slit = params.layout === "slit";
  const sd = kit.seed * 7.31 + 3;
  const push = (x: number, y: number, d: number): [number, number] => {
    if (slit) return [x, y + (y < cy ? -d : d)];
    const l = Math.hypot(x - cx, y - cy) || 1;
    return [x + ((x - cx) / l) * d, y + ((y - cy) / l) * d];
  };
  const path = (a: [number, number][]) => `M${a.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
  const rim = pts.map(([x, y], i) => push(x, y, 11 + rnd(sd + i * 1.3) * 16 + 6 * Math.sin(i * 0.4 + sd)));
  const fibers = pts.filter((_, i) => rnd(sd + i * 6.1) < 0.42).map(([x, y], i) => {
    const [ax, ay] = push(x, y, 14 + rnd(sd + i * 4.1) * 8);
    const [bx, by] = push(x, y, 24 + rnd(sd + i * 2.7) * 26);
    return `M${ax.toFixed(1)} ${ay.toFixed(1)}L${(bx + (rnd(sd + i) - 0.5) * 12).toFixed(1)} ${(by + (rnd(sd + i + 5) - 0.5) * 12).toFixed(1)}`;
  }).join("");
  // 纸瓣:从洞边翻出去的三角,朝外;露的是纸背
  const flaps = (slit ? [0.08, 0.28, 0.66] : [0.1, 0.42, 0.68]).map((u, i) => {
    const n = pts.length;
    const a = Math.floor(((u + rnd(sd + i * 5.5) * 0.08) % 1) * n);
    const span = Math.max(3, Math.round(n * 0.075));
    const P = pts[a], Q = pts[(a + span) % n];
    const m: [number, number] = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2];
    const tip = push(m[0], m[1], (96 + rnd(sd + i * 8) * 60) * cl(pop));
    return path([P, tip, Q]);
  });
  const rimInk = `color-mix(in srgb, #f7f3ea 82%, #8a6a3a)`;
  const note = String(params.note ?? "").trim();
  const noteFs = 34;
  const later = params.side === "right";
  return (
    <ScrapStage kit={kit} lands="0.72" className="skb-ct" style={kit.sheetVars}>
      <div className="skb-paper" data-drag-x="camDX" data-drag-y="camDY" style={{ opacity: f2(camPaperOpacity(p, g.k)) }} />
      <CamLive p={p} g={g} clip={clip} B={B} ratio={ratio} />
      {frame > 0 && (
        <svg viewBox={`0 0 ${B.w} ${B.h}`} preserveAspectRatio="none" style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, overflow: "visible", zIndex: 6, opacity: f2(frame), transform: `rotate(${f2(g.rot)}deg)`, pointerEvents: "none" }} aria-hidden>
          {/* 纸的厚度压在人身上的影子,一半被白茬盖住 */}
          <path d={path(pts)} style={{ fill: "none", stroke: "rgba(20,12,4,.24)", strokeWidth: 12 }} />
          {flaps.map((d, i) => (
            <g key={i}>
              <path d={d} transform="translate(5 8)" style={{ fill: "rgba(20,12,4,.22)" }} />
              <path d={d} style={{ fill: `color-mix(in srgb, ${kit.paper} 72%, #000 ${i * 3 + 6}%)` }} />
            </g>
          ))}
          <path d={fibers} style={{ fill: "none", stroke: rimInk, strokeWidth: 1.4, opacity: 0.6 }} />
          {/* 纸芯比纸面稍暗一点,白纸上也看得出;外圈一道落影把它从纸上托起来 */}
          <path d={path(rim)} transform="translate(2 4)" style={{ fill: "none", stroke: "rgba(40,28,10,.22)", strokeWidth: 6 }} />
          <path d={`${path(rim)}${path(pts)}`} fillRule="evenodd" style={{ fill: rimInk }} />
          <path d={path(rim)} style={{ fill: "none", stroke: "rgba(40,28,10,.46)", strokeWidth: 2 }} />
        </svg>
      )}
      {note && frame > 0 && (
        <div className="skb-slip skb-ct-note" style={{ zIndex: 7, fontSize: noteFs, left: g.x + (later || slit ? Math.min(g.w - 560, 90) : Math.max(0, g.w - 500)), top: slit ? g.y + g.h - 44 : g.y + g.h - 92, maxWidth: 520, opacity: f2(prog(g.k, 0.86, 1)), transform: `rotate(${f2(kit.rot(-2.5, 24, 2.5))}deg)` }}>{clipEm(note, 480 / (noteFs * 1.06))}</div>
      )}
    </ScrapStage>
  );
}

export const scrapCamTornDef: EffectDef<ScrapCamTornParams> = {
  id: "scrap-camtorn",
  addedAt: "2026-11-01",
  name: "ScrapCamTorn",
  description: "撕边窗口 · 纸被撕开一个洞,人在洞里,洞口露纸芯白茬和纤维,几片纸瓣往外翻;横洞、竖洞、一道撕口三版",
  tags: ["取景重构"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  selfExit: true,
  fn: "camera",
  ...camCardPip(tornBox, holeClip),
  defaults: { ...KIT_DEFAULTS, hand: "", ...CAM_CARD_DEFAULTS, layout: "hole" },
  controls: [
    ...CAM_CARD_CONTROLS,
    { key: "layout", label: "版式", type: "select", options: [{ label: "横洞", value: "hole" }, { label: "竖洞", value: "tall" }, { label: "一道撕口", value: "slit" }] },
    HAND_CONTROL,
    ...KIT_CONTROLS,
  ],
  Component: ScrapCamTorn,
};

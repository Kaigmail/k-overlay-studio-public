import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { hitRect, stageFace, trailFlip, type AvoidScene, type CamSample } from "../../stageAvoid";
import { colorControl, eInOut, eOut, emW, eIn, f2, flowRows, frameControls, HAND_CONTROL, HandText, holdsOf, KIT_CONTROLS, KIT_DEFAULTS, prog, resolveKit, ScrapBlock, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapCircleParams extends Record<string, unknown> {
  hand: ScrapHand;
  targetX: number;
  targetY: number;
  targetW: number;
  targetH: number;
  text: string;
  /** 版式:红笔连绕两圈 / 校样云线一笔绕 */
  layout: "ring" | "cloud";
  color: string;
  at: number;
  titleSize: number;
  __start?: number;
  __end?: number;
}

const lim = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
type P = [number, number];

/** 绕两圈:半径有胖有瘦,第二圈故意没对齐第一圈,收笔甩出去一点 */
const ringPts = (cx: number, cy: number, a: number, b: number): P[] => {
  const N = 120;
  return Array.from({ length: N + 1 }, (_, i) => {
    const u = i / N;
    const th = -2.5 + u * Math.PI * 2 * 2.12;
    const k = 1 + 0.05 * Math.sin(th * 1.5 + 0.7) + u * 0.09;
    const flick = prog(u, 0.93, 1) * 0.16;
    return [cx + Math.cos(th) * a * (k + flick), cy + Math.sin(th) * b * (k + flick * 0.5)];
  });
};
/** 校样云线:一圈小圆弧,采样成点,笔尖才走得上去 */
const cloudPts = (cx: number, cy: number, a: number, b: number): P[] => {
  const n = Math.max(10, Math.round(((a + b) * 3.1) / 58));
  const pts: P[] = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 - 2.5, a1 = ((i + 1) / n) * Math.PI * 2 - 2.5;
    const p0: P = [cx + Math.cos(a0) * a, cy + Math.sin(a0) * b], p1: P = [cx + Math.cos(a1) * a, cy + Math.sin(a1) * b];
    const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2;
    const dx = mx - cx, dy = my - cy, q = Math.hypot(dx, dy) || 1;
    const bump = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * 0.55;
    for (let j = 0; j < 8; j++) {
      const u = j / 8;
      const lift = Math.sin(u * Math.PI) * bump;
      pts.push([p0[0] + (p1[0] - p0[0]) * u + (dx / q) * lift, p0[1] + (p1[1] - p0[1]) * u + (dy / q) * lift]);
    }
  }
  pts.push(pts[0]);
  return pts;
};
const toD = (pts: P[]) => pts.map((p, i) => `${i ? "L" : "M"}${f2(p[0])} ${f2(p[1])}`).join("");

/** 手绘圈重点:一支红笔真的在画面上走,连绕两圈,收笔甩出一撇牵出说明;退场笔迹倒着收回。指向类:谁来同屏,圈都留在目标,只挪字 */
function ScrapCircle({ params, playToken }: EffectProps<ScrapCircleParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const cloud = params.layout === "cloud";
  const color = params.color || kit.penOnCard;
  const tw = Number(params.targetW) > 0 ? Number(params.targetW) : 280;
  const th = Number(params.targetH) > 0 ? Number(params.targetH) : 180;
  const a = tw / 2 + 26, b = th / 2 + 22;
  const M = 44;
  const tx = lim(Number(params.targetX) || 0, Math.min(stage.w / 2, a + M), Math.max(stage.w / 2, stage.w - a - M));
  const ty = lim(Number(params.targetY) || 0, Math.min(stage.h / 2, b + M), Math.max(stage.h / 2, stage.h - b - M));
  const pts = cloud ? cloudPts(tx, ty, a, b) : ringPts(tx, ty, a, b);
  const d = toD(pts);
  const text = String(params.text ?? "").trim();

  const at = Number(params.at) > 0 ? Number(params.at) : 0.08;
  const dur = cloud ? 0.85 : 0.72;
  const hit = at + dur;
  const { t, D } = clock;
  const ex = Number.isFinite(D) ? eIn(prog(t, D - 0.34, D - 0.02)) : 0;
  const k0 = eInOut(prog(t, at, hit)) * (1 - ex);
  const penOn = t >= at && t < hit + 0.14 && ex === 0;
  const tipI = Math.min(pts.length - 1, Math.round(eInOut(prog(t, at, hit)) * (pts.length - 1)));
  const tip = pts[tipI];
  const penLift = prog(t, hit, hit + 0.14);

  // 字放哪:四个方向按序试,碰到脸、小窗、字幕、别的不让的块或圈本身就换。圈不动,只有字挪
  // 字条一定不压圈和目标:同样的字备几种宽窄,放得下才用,挑不压东西的那个
  const baseFs = 44 * ((Number(params.titleSize) || 100) / 100);
  const shapes = (v ? [[620, 118], [460, 170], [340, 240]] : [[430, 150], [320, 210], [240, 300]]).map(([W0, H0]) => {
    const f = flowRows([text], W0, H0, baseFs, 28, 1.25);
    const r = text ? f.blocks[0] : [];
    return { fs: f.fs, rows: r, cut: f.cut, w: r.length ? Math.max(...r.map(emW)) * f.fs * 1.08 + 50 : 0, h: r.length ? r.length * f.fs * 1.25 + 26 : 0 };
  });
  const ringBox = { x: tx - a * 1.2, y: ty - b * 1.2, w: a * 2.4, h: b * 2.4 };
  const G = 48;
  const cands = shapes.flatMap((s, si) => {
    const sw = s.w, sh = s.h;
    const place = (x: number, y: number) => ({ x: lim(x, 30, stage.w - sw - 30), y: lim(y, v ? 170 : 30, stage.h - sh - (v ? 200 : 30)), w: sw, h: sh, si });
    const outer = tx > stage.w / 2 ? ringBox.x + ringBox.w - sw : ringBox.x; // 上下放时贴着圈的外侧,离脸远
    const inner = tx > stage.w / 2 ? ringBox.x : ringBox.x + ringBox.w - sw;
    return [
      place(tx > stage.w / 2 ? tx + a * 1.2 + G : tx - a * 1.2 - G - sw, ty - sh / 2),
      place(outer, ty + b * 1.2 + G),
      place(outer, ty - b * 1.2 - G - sh),
      place(tx > stage.w / 2 ? tx - a * 1.2 - G - sw : tx + a * 1.2 + G, ty - sh / 2),
      place(inner, ty + b * 1.2 + G),
      place(inner, ty - b * 1.2 - G - sh),
    ];
  });
  const scene = params as AvoidScene;
  const holds = holdsOf(params);
  const pick = (s: CamSample | null) => {
    const face = s?.face ?? stageFace(stage);
    const band = s?.cap ?? scene.__capBox;
    const cost = (c: { x: number; y: number; w: number; h: number; si: number }) =>
      (hitRect(c, ringBox) ? 100 : 0) + (hitRect(c, face) ? 8 : 0) + (s && hitRect(c, s.box) ? 40 : 0) + (band && hitRect(c, band, 10) ? 2 : 0) + holds.filter((h) => hitRect(c, h)).length * 2 + c.si * 0.5;
    let best = 0;
    cands.forEach((c, i) => { if (cost(c) < cost(cands[best])) best = i; });
    return best;
  };
  const flip = trailFlip(scene.__camTrail, pick);
  const slip = cands[flip.v];
  const { rows, fs: slipFs, w: sw, h: sh } = shapes[slip.si];
  // 运镜窗盖住了目标:目标已经看不见,圈空转没有意义。圈和牵线收掉,只留字条
  const covered = trailFlip(scene.__camTrail, (s) => !!s && Math.max(0, Math.min(tx + tw / 2, s.box.x + s.box.w) - Math.max(tx - tw / 2, s.box.x)) * Math.max(0, Math.min(ty + th / 2, s.box.y + s.box.h) - Math.max(ty - th / 2, s.box.y)) > tw * th * 0.5);
  const ringOn = !covered.v ? covered.k : 0;
  const sx = slip.x + sw / 2, sy = slip.y + sh / 2;
  const dirX = sx - tx, dirY = sy - ty;
  const q = Math.hypot(dirX / a, dirY / b) || 1;
  const ox = tx + (dirX / q) * 1.14, oy = ty + (dirY / q) * 1.14; // 圈上离字最近的点
  const iy = lim(oy, slip.y - 6, slip.y + sh + 6);
  const inX = lim(sx, slip.x, slip.x + sw), inY = oy < slip.y ? slip.y - 2 : oy > slip.y + sh ? slip.y + sh + 2 : iy;
  const edgeX = ox < slip.x ? slip.x - 2 : ox > slip.x + sw ? slip.x + sw + 2 : inX;
  const linkD = `M${f2(ox)} ${f2(oy)}Q${f2((ox + edgeX) / 2 + (oy - inY) * 0.16)} ${f2((oy + inY) / 2 - (ox - edgeX) * 0.16)} ${f2(edgeX)} ${f2(inY)}`;
  const linkK = eOut(prog(t, hit - 0.02, hit + 0.2)) * (1 - prog(ex, 0, 0.5)) * flip.k * ringOn;
  const slipK = eOut(prog(t, hit + 0.1, hit + 0.34));
  const hover = !cloud && t > hit ? Math.sin((t - hit) * 2.4) * 0.006 : 0; // 停稳了线还略微呼吸
  const w = cloud ? 8 : 9;
  const line = (dd: string, kk: number, sw0: number, c: string) => <Stroke k={kk} d={dd} style={{ fill: "none", stroke: c, strokeWidth: sw0, strokeLinecap: "round", strokeLinejoin: "round" }} />;
  const bx = Math.min(ringBox.x, slip.x), by = Math.min(ringBox.y, slip.y);
  const bw = Math.max(ringBox.x + ringBox.w, slip.x + sw) - bx, bh = Math.max(ringBox.y + ringBox.h, slip.y + sh) - by;

  return (
    <ScrapStage kit={kit} lands={f2(hit)} className="skb-cir" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={bx} y={by} w={bw} h={bh} avoid={false}>
        <div style={{ position: "absolute", left: -bx, top: -by }}>
          <svg width={stage.w} height={stage.h} viewBox={`0 0 ${stage.w} ${stage.h}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transformOrigin: `${f2(tx)}px ${f2(ty)}px`, transform: `scale(${(1 + hover).toFixed(4)})` }} aria-hidden>
            {/* 圈住的地方压一层很淡的荧光,目标比周围亮一点,不只是一个圈 */}
            <ellipse cx={tx} cy={ty} rx={a * 0.96} ry={b * 0.96} fill={kit.marker(kit.sheet, kit.sheetInk)} opacity={f2(0.2 * prog(t, hit - 0.1, hit + 0.2) * (1 - ex) * ringOn)} style={{ mixBlendMode: "screen" }} />
            {line(d, k0 * ringOn, w + 7, "var(--skb-card)")}
            {line(d, k0 * ringOn, w, color)}
            {rows.length > 0 && <>{line(linkD, linkK, 11, "var(--skb-card)")}{line(linkD, linkK, 5, color)}</>}
            {penOn && (
              <g transform={`translate(${f2(tip[0])} ${f2(tip[1] - penLift * 40)}) rotate(-38) translate(0 ${f2(-penLift * 60)})`} opacity={f2(1 - penLift)}>
                <path d="M0 0L-13 -26H13Z" fill={color} stroke="var(--skb-card)" strokeWidth="3" strokeLinejoin="round" />
                <path d="M-14 -27H14L18 -150C18 -160 -18 -160 -18 -150Z" fill="var(--skb-ink)" stroke="var(--skb-card)" strokeWidth="3" strokeLinejoin="round" />
                <path d="M-15 -60H15" stroke={color} strokeWidth="8" />
              </g>
            )}
          </svg>
          {rows.length > 0 && slipK > 0 && (
            <div className="skb-slip" style={{ position: "absolute", left: slip.x, top: slip.y, fontSize: slipFs, opacity: f2(flip.k), clipPath: `inset(-20px ${f2(ex * 100)}% -20px 0)`, transformOrigin: "50% 50%", transform: `rotate(${f2(kit.rot(tx > slip.x ? -1.6 : 1.6, 3))}deg) scale(${f2(0.92 + 0.08 * flip.k)})` }}>
              {rows.map((r, i) => <div key={i}><HandText text={r} t={t} at={hit + 0.14 + i * 0.14} step={0.025} rise={5} /></div>)}
            </div>
          )}
          <span className="skb-arw-spot" data-drag-x="targetX" data-drag-y="targetY" title="拖我改圈的地方" style={{ left: tx - 30, top: ty - 30 }} />
        </div>
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapCircleDef: EffectDef<ScrapCircleParams> = {
  id: "scrap-circle",
  hideControls: ["kDisplay", "kTexture", "kEdge"],
  addedAt: "2026-11-02",
  name: "ScrapCircle",
  description: "手绘圈重点 · 一支红笔真的在画面上走,连绕两圈不对齐,收笔甩一撇牵出说明,退场笔迹倒着收回;也可换校样云线;和字幕、运镜同屏时圈留在目标,只挪字",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",
  faceExempt: "指向卡:圈要圈在用户指定的目标上",

  selfExit: true,
  fn: "pointer",
  demo: { text: "就是这一处" },
  defaults: { ...KIT_DEFAULTS, hand: "", targetX: 1560, targetY: 300, targetW: 0, targetH: 0, text: "", layout: "ring", color: "", at: 0, titleSize: 100 },
  controls: [
    { key: "targetX", label: "圈的中心 · 横坐标(可在画布上拖)", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    { key: "targetY", label: "圈的中心 · 纵坐标", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    { key: "targetW", label: "圈住的宽(0 = 默认)", type: "range", min: 0, max: 1600, step: 1, unit: "px" },
    { key: "targetH", label: "圈住的高(0 = 默认)", type: "range", min: 0, max: 1600, step: 1, unit: "px" },
    { key: "text", label: "说明(可空,不填就只有圈)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "红笔绕两圈", value: "ring" }, { label: "校样云线", value: "cloud" }] },
    colorControl("color", "笔色(空 = 强调色)"),
    { key: "titleSize", label: "说明字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "at", label: "开始的秒(0 = 自动)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapCircle,
};

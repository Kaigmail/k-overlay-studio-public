import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, dropTimes, eBack, eIn, eInOut, eOut, Eyes, f2, layoutText, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, moveControls, moveDefaults, petalR, prog, ring, safeZone, sizeControl, sizeOf, superEllipse, Tile, tileDrop, tileOut, useLook, useZyClock,
  ZyStage, type Pt, type ZyLookParams,
} from "./kit";

export interface ZyPointLassoParams extends ZyLookParams {
  targetX: number; targetY: number; targetW: number; targetH: number;
  text: string;
  /** 绳子从哪来:节目组牌子手里 / 画面边外 / 从顶上吊下来 */
  layout: "crew" | "edge" | "top";
  side: "left" | "right";
  loopShape: "ellipse" | "squircle" | "flower";
  /** 绕两圈 */
  doubleWrap: boolean;
  /** 糖果条纹 */
  stripes: boolean;
  ropeW: number;
  titleSize: number;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const DEF_T = { x: 1400, y: 420 };
const T_OPEN = 0.62, T_TIGHT = 0.84, T_DONE = 1.08;

function targetOf(p: ZyPointLassoParams, W: number, H: number) {
  const x = Number(p.targetX), y = Number(p.targetY);
  if (H > W && x === DEF_T.x && y === DEF_T.y) return { x: 540, y: 1400 };
  return { x: Math.max(0, Math.min(W, x)), y: Math.max(0, Math.min(H, y)) };
}

/**
 * 面条套圈:面条像套绳,绳圈压扁了在空中转着飞过去,落到重点上张开,
 * 猛一拽收紧圈住,绳结蹦一下、绳子绷直再晃。退场时松开收回去。
 */
function ZyPointLasso({ params, playToken }: EffectProps<ZyPointLassoParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const { w: W, h: H } = stage;
  const T = targetOf(params, W, H);
  const dflW = vertical && Number(params.targetW) === 440 ? 640 : Number(params.targetW) || 440;
  const tw = dflW;
  const th = Number(params.targetH) || 300;
  const onRight = params.side !== "left";
  const mx = (x: number) => (onRight ? x : W - x);
  const layout = params.layout ?? "crew";
  const text = (params.text ?? "").trim();
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const ropeW = Number(params.ropeW) || 26;

  const anchor: Pt = layout === "top"
    // 竖版从顶上吊下来会穿过人脸,改从底下甩上来
    ? { x: T.x + (onRight ? 170 : -170), y: vertical ? H + 40 : -40 }
    : layout === "edge"
      ? { x: mx(W + 40), y: vertical ? 1120 : 210 }
      : vertical ? { x: mx(910), y: 1700 } : { x: mx(1760), y: 960 };

  const leave = leaveOf(0.42);
  const backK = eInOut(leave);
  // 绳圈中心:沿弧线飞过去
  const fly = eOut(prog(t, 0.06, T_OPEN));
  const flyBack = 1 - backK;
  const goneK = 1 - eIn(prog(leave, 0.5, 1)); // 收回到牌子手里时缩没,结束时画面里不留绳圈
  const along = fly * flyBack;
  const arc = Math.sin(along * Math.PI) * (vertical ? 150 : 200);
  const center: Pt = { x: lerp(anchor.x, T.x, along), y: lerp(anchor.y, T.y, along) - arc };

  // 圈的大小:飞的时候压扁打转 → 落下张开 → 收紧
  const rx0 = (tw / 2) * 1.14, ry0 = (th / 2) * 1.14;
  const flyR = Math.max(rx0, ry0) * 0.72;
  const open = eOut(prog(t, T_OPEN - 0.1, T_TIGHT - 0.04));
  const tight = eOut(prog(t, T_TIGHT, T_DONE - 0.08));
  const tauT = t - T_DONE + 0.08;
  const bounce = ring(tauT, 26, 8) * 0.07;
  const looseBack = eOut(prog(leave, 0, 0.4));
  const rx = (lerp(flyR, rx0 * 1.34, open) * (1 - tight) + rx0 * tight) * (1 + bounce) * lerp(1, 1.24, looseBack) * lerp(0.4, 1, Math.min(1, along * 2 + 0.2)) * goneK;
  const ryOpen = lerp(flyR * 0.3, ry0 * 1.34, open);
  const ry = (ryOpen * (1 - tight) + ry0 * tight) * (1 - bounce * 0.7) * lerp(1, 1.24, looseBack) * lerp(0.4, 1, Math.min(1, along * 2 + 0.2)) * goneK;
  const spin = (1 - open) * t * 15;

  // 绳结:在圈朝向锚点的一边。飞的时候跟着圈转
  const anchorAng = Math.atan2((anchor.y - center.y) / Math.max(ry, 1), (anchor.x - center.x) / Math.max(rx, 1));
  const knotAng = anchorAng + spin * (1 - open);
  const shape = params.loopShape ?? "squircle";
  const rf = shape === "ellipse" ? () => 1 : shape === "flower" ? petalR(6, 0.1, look.jit(0) * 0.4) : superEllipse(3.4);
  const wob = (1 - tight) * 0.05 + Math.abs(ring(tauT, 22, 7)) * 0.04;
  const loopPts = (k: number, phase: number, ox = 0, oy = 0) => {
    const N = 96;
    const out: string[] = [];
    for (let i = 0; i <= N; i++) {
      const a = knotAng + (i / N) * Math.PI * 2;
      const r = rf(a) * k * (1 + wob * Math.sin(a * 3 + t * 14 + phase) + look.jit(1, 3) * 0.02 * Math.sin(a * 2));
      out.push(`${f2(center.x + ox + rx * r * Math.cos(a))} ${f2(center.y + oy + ry * r * Math.sin(a))}`);
    }
    return `M${out.join("L")}`;
  };
  const knotR = rf(knotAng);
  const knot: Pt = { x: center.x + rx * knotR * Math.cos(knotAng), y: center.y + ry * knotR * Math.sin(knotAng) };

  // 绳:飞的时候松垮,拽紧时绷直,之后慢慢垂一点、晃
  const span = Math.hypot(knot.x - anchor.x, knot.y - anchor.y);
  const tautK = tight * (1 - looseBack);
  const sagBase = lerp(span * 0.24, span * 0.08, tautK);
  const shake = ring(tauT, 30, 6) * 26 + (t > T_DONE ? Math.sin((t - T_DONE) * 2.6) * 7 : 0);
  const nx = -(knot.y - anchor.y) / (span || 1), ny = (knot.x - anchor.x) / (span || 1);
  const sagDir = ny >= 0 ? 1 : -1;
  const b1 = { x: lerp(anchor.x, knot.x, 0.33) + nx * (sagBase + shake) * sagDir, y: lerp(anchor.y, knot.y, 0.33) + ny * (sagBase + shake) * sagDir };
  const b2 = { x: lerp(anchor.x, knot.x, 0.72) + nx * (sagBase * 0.8 - shake) * sagDir, y: lerp(anchor.y, knot.y, 0.72) + ny * (sagBase * 0.8 - shake) * sagDir };
  const rope = `M${f2(anchor.x)} ${f2(anchor.y)}C${f2(b1.x)} ${f2(b1.y)} ${f2(b2.x)} ${f2(b2.y)} ${f2(knot.x)} ${f2(knot.y)}`;

  const started = t >= 0.06 && backK < 1;
  const loopD = loopPts(1, 0);
  const loop2 = params.doubleWrap ? loopPts(1.09, 1.7, look.jit(2, 3) * 6, 3) : "";
  const ropeWNow = ropeW * goneK;
  const strokeStyle = { strokeWidth: ropeWNow };
  const stripeColor = look.tile(2)[0] === look.line ? look.tile(1)[0] : look.tile(2)[0];
  const stripes = params.stripes !== false;
  const paths = [rope, loopD, ...(loop2 ? [loop2] : [])];

  // 收紧那一下:绳结蹦出几道光
  const hit = prog(t, T_DONE - 0.08, T_DONE + 0.24);
  const rays = hit > 0 && hit < 1 ? Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2 + look.jit(i, 4) * 0.3;
    const r0 = 22 + eOut(hit) * 30, r1 = r0 + 26 * (1 - hit);
    return `M${f2(knot.x + r0 * Math.cos(a))} ${f2(knot.y + r0 * Math.sin(a))}L${f2(knot.x + r1 * Math.cos(a))} ${f2(knot.y + r1 * Math.sin(a))}`;
  }) : [];
  const knotK = t < T_DONE - 0.12 ? 0.6 : 0.6 + 0.4 * eBack(prog(t, T_DONE - 0.12, T_DONE + 0.1));

  // 字块:圈外哪边空放哪边
  const rO = { x: rx0 * 1.04, y: ry0 * 1.04 };
  const { lines, fs } = layoutText(text, sizeOf(84, params.titleSize) * (vertical ? 1.05 : 1), vertical ? W - 140 : 620);
  const textH = lines.length * fs * 1.24;
  const textW = Math.max(...lines.map((l) => l.filter((w) => w.trim()).length), 1) * fs * 1.2;
  // 放绳子来的另一边,不和绳子叠;那边放不下才换边
  const roomBelow = H - (T.y + rO.y) - (vertical ? 260 : 40) >= textH + 30;
  const roomAbove = T.y - rO.y - textH - 30 >= (vertical && T.y > safe.face.y1 ? safe.face.y1 : 30);
  const putBelow = anchor.y < T.y ? roomBelow || !roomAbove : !roomAbove;
  const textX = Math.max(textW / 2 + 40, Math.min(W - textW / 2 - 40, T.x)) + dx;
  const textY = (putBelow ? T.y + rO.y + 30 + textH / 2 : T.y - rO.y - 30 - textH / 2) + dy;
  const count = lines.reduce((m, l) => m + l.filter((w) => w.trim()).length, 0);
  const { ats, impacts } = dropTimes(count, T_DONE - 0.02);

  // 牌子和眼睛
  const crewIn = prog(t, 0, 0.22);
  const follow = Math.hypot(center.x - anchor.x, center.y - anchor.y) || 1;
  const lid = Math.max(0.28, blinkAt(t, T_DONE + 0.6, 2.2), 1 - eOut(crewIn));
  const crewShake = ring(tauT, 26, 8) * 8;

  let idx = -1;
  return (
    <ZyStage look={look} lands={[T_DONE - 0.08, ...impacts].map(f2).join(",")}>
      <svg className="zy-arrow" viewBox={`0 0 ${W} ${H}`} aria-hidden>
        {started && paths.map((d, i) => (
          <g key={i}>
            <path className="zy-noodle" d={d} style={strokeStyle} />
            {stripes && <path d={d} fill="none" stroke={stripeColor} strokeWidth={ropeWNow} strokeDasharray={`${f2(ropeW * 0.9)} ${f2(ropeW * 1.5)}`} />}
          </g>
        ))}
        {started && <circle cx={knot.x} cy={knot.y} r={ropeWNow * 1.15 * knotK} fill={look.panel} />}
        {rays.map((d, i) => <path key={i} className="zy-ray" d={d} />)}
        <circle className="zy-tip" cx={T.x} cy={T.y} r={Math.min(tw, th) * 0.5} data-drag-x="targetX" data-drag-y="targetY" />
      </svg>
      <div style={{ position: "absolute", left: T.x + rO.x * 0.86, top: T.y + rO.y * 0.86, width: 0, height: 0 }}>
        <span className="zy-grip" data-drag-x="targetW" data-drag-y="targetH" title="拖我改大小" />
      </div>
      {layout === "crew" && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", left: anchor.x, top: anchor.y, fontSize: 62, margin: 0, padding: "0.26em 0.34em",
            transform: `translate(-50%,-50%) rotate(${f2((onRight ? -4 : 4) + crewShake + look.jit(5) * 3)}deg) scale(${f2(eBack(crewIn) * (1 - eIn(leave)))})`,
          }}
        >
          <Eyes lid={lid} gx={((center.x - anchor.x) / follow) * 0.26} gy={((center.y - anchor.y) / follow) * 0.26} />
        </div>
      )}
      {text && (
        <div
          className="zy-text"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{ left: textX, top: textY, fontSize: fs, alignItems: "center", transform: "translate(-50%,-50%)" }}
        >
          {lines.map((line, li) => (
            <div className="zy-line" key={li}>
              {line.map((w, j) => {
                if (!w.trim()) return <span key={j} className="zy-sp" />;
                idx += 1;
                const i = idx;
                return <Tile key={j} word={w} index={i} look={look} style={tileDrop({ t, i, at: ats[i], impacts, fs, out: tileOut(leave, i, count), tilt: look.tilt, seed: look.seed })} />;
              })}
            </div>
          ))}
        </div>
      )}
    </ZyStage>
  );
}

export const zyPointLassoDef: EffectDef<ZyPointLassoParams> = {
  id: "zy-point-lasso",
  addedAt: "2026-11-01",
  name: "ZyPointLasso",
  description: "面条套圈 · 面条像套绳,绳圈压扁了在空中转着飞过去,落到重点上张开,猛一拽收紧圈住,绳结蹦一下;绳子可以从牌子手里、画面边外或顶上来",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "pointer",
  selfExit: true,
  demo: { text: "就是这个" },
  defaults: {
    ...LOOK_DEFAULTS,
    targetX: DEF_T.x,
    targetY: DEF_T.y,
    targetW: 440,
    targetH: 300,
    text: "",
    layout: "crew",
    side: "right",
    loopShape: "squircle",
    doubleWrap: false,
    stripes: true,
    ropeW: 26,
    titleSize: 100,
    ...moveDefaults("text"),
  } as ZyPointLassoParams,
  controls: [
    { key: "text", label: "旁边的字(空 = 不要)", type: "text" },
    { key: "targetX", label: "重点 · 横向位置(也可直接拖)", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    { key: "targetY", label: "重点 · 纵向位置", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    { key: "targetW", label: "圈的宽(拖右下角也行)", type: "range", min: 80, max: 1400, step: 1, unit: "px" },
    { key: "targetH", label: "圈的高", type: "range", min: 80, max: 1400, step: 1, unit: "px" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "绳子从哪来", type: "select",
      options: [{ label: "节目组牌子手里", value: "crew" }, { label: "画面边外", value: "edge" }, { label: "从顶上吊下来(竖版从底下甩)", value: "top" }],
    },
    {
      key: "side", label: "从哪边甩", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    {
      key: "loopShape", label: "绳圈形状", type: "select",
      options: [{ label: "圆角方", value: "squircle" }, { label: "椭圆", value: "ellipse" }, { label: "花瓣", value: "flower" }],
    },
    { key: "doubleWrap", label: "绕两圈", type: "toggle" },
    { key: "stripes", label: "糖果条纹", type: "toggle" },
    { key: "ropeW", label: "绳子粗细", type: "range", min: 6, max: 34, step: 1, unit: "px" },
    sizeControl("titleSize", "字号"),
    ...moveControls("text", "字"),
  ],
  Component: ZyPointLasso,
};

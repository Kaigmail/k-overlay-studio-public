import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { AVATAR_CONTROLS, AVATAR_DEFAULTS, avatarGeom, ZyAvatar, type ZyAvatarParams } from "./avatar";
import {
  blinkAt, dropTimes, eBack, eIn, eOut, Eyes, f2, fitLines, INK, layoutText, lerp, LOOK_CONTROLS_FIXED, LOOK_DEFAULTS, MatShape, mediaControl, moveControls, moveDefaults, petalR, prog, ring, safeZone, sizeControl, sizeOf, superEllipse, Tile, tileDrop, tileOut, useLook, useZyClock,
  ZyStage, type ZyLookParams,
} from "./kit";
import { FIT_OPTIONS, resolveFit, useMediaRatio } from "./kit";

export interface ZyPointSpotParams extends ZyLookParams, ZyAvatarParams {
  targetX: number; targetY: number; targetW: number; targetH: number;
  text: string;
  /** 洞里放的素材。开小头像时人挪走了,洞里要有东西 */
  img: string;
  clip: number;
  /** 洞里的素材怎么放:自动 = 裁掉超过三成就完整显示 */
  fit: "auto" | "cover" | "contain";
  /** 眼睛和字在洞旁边 / 巨眼从画面边冒出来 / 洞外一圈爆炸星 */
  layout: "beside" | "giant" | "burst";
  holeShape: "flower" | "burst" | "circle" | "squircle";
  petals: number;
  /** 压暗多少 % */
  dim: number;
  dimColor: "ink" | "panel";
  titleSize: number;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const AVATAR_WIN = { at: 0.52, leave: 0.5 };
const DEF_T = { x: 1400, y: 420 };

/** 默认目标按横版写;竖版还是这个默认值时,挪到下半屏左边,让开右下角的小头像。其余情况只保证落在画布里 */
function targetOf(p: ZyPointSpotParams, W: number, H: number) {
  const x = Number(p.targetX), y = Number(p.targetY);
  if (H > W && x === DEF_T.x && y === DEF_T.y) return { x: 380, y: 1330 };
  return { x: Math.max(0, Math.min(W, x)), y: Math.max(0, Math.min(H, y)) };
}

/**
 * 异形聚光:整屏压暗,一个大洞从满屏收到重点上,花瓣形的边慢慢转,眼睛盯着它。
 * 开小头像时压暗层变不透明,人缩到角落,洞里放素材或字(背后的口播已经挪走了)。
 */
function ZyPointSpot({ params, playToken }: EffectProps<ZyPointSpotParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const ratio = useStageRatio();
  const { t, rt, D, leave: leaveOf } = useZyClock(params, playToken);
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const { w: W, h: H } = stage;
  const T = targetOf(params, W, H);
  const tw = Number(params.targetW) || 440;
  const th = Number(params.targetH) || 340;
  const avatarOn = params.avatarOn === true;
  const img = (params.img ?? "").trim();
  const mr = useMediaRatio(img);
  const text = (params.text ?? "").trim();
  const layout = params.layout ?? "beside";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;

  const leave = leaveOf(0.46);
  const shrink = eOut(prog(t, 0, 0.5));
  const openK = eIn(leave);
  const big = (Math.hypot(W, H) / Math.min(tw, th)) * 2.2;
  const settle = 1 + ring(t - 0.5, 18, 7) * 0.09;
  const s = lerp(big, 1, shrink) * settle * lerp(1, big, openK);
  const rot = (1 - shrink) * 1.3 + t * 0.14 * (1 + look.jit(0) * 0.5);
  const rx = (tw / 2) * 1.2 * s;
  const ry = (th / 2) * 1.2 * s;

  const n = Math.max(3, Math.round(Number(params.petals) || 7));
  const shape = params.holeShape ?? "flower";
  const rf = shape === "circle" ? () => 1
    : shape === "squircle" ? superEllipse(4)
    : shape === "burst" ? (a: number) => 0.84 + 0.16 * Math.sign(Math.cos(((a + rot) * n * 2) / 2)) * Math.pow(Math.abs(Math.cos(((a + rot) * n * 2) / 2)), 0.5)
    : petalR(n, 0.2, rot);
  const outlinePts = (k: number) => Array.from({ length: 180 }, (_, i) => {
    const a = (i / 180) * Math.PI * 2;
    const r = rf(a) * k;
    return `${f2(T.x + rx * r * Math.cos(a))} ${f2(T.y + ry * r * Math.sin(a))}`;
  });
  const hole = `M${outlinePts(1).join("L")}Z`;
  const maskD = `M0 0H${W}V${H}H0Z${hole}`;
  const dimBase = (Number(params.dim) || 82) / 100;
  const dimOp = (avatarOn ? lerp(dimBase, 1, prog(t, 0.2, 0.5)) : dimBase) * eOut(prog(t, 0, 0.2)) * (1 - openK);
  const dimFill = params.dimColor === "panel" ? look.panel : INK;

  // 洞里的东西:素材,或开小头像时的色块
  const fillK = prog(t, 0.3, 0.5) * (leave > 0 ? 0 : 1);
  const showFill = (img || avatarOn) && fillK > 0;
  const [fillBg, fillFg] = look.tileNot(dimFill, 0);
  const holeLocal = `M${Array.from({ length: 180 }, (_, i) => {
    const a = (i / 180) * Math.PI * 2;
    const r = rf(a);
    return `${f2(rx + rx * r * Math.cos(a))} ${f2(ry + ry * r * Math.sin(a))}`;
  }).join("L")}Z`;

  // 字进洞的情况:开小头像、没素材
  const textInHole = avatarOn && !img && !!text;
  const holeFit = textInHole ? fitLines(text, tw * 0.9, th * 0.8, 92 * sizeOf(1, params.titleSize), 26, 3) : null;

  // 爆炸星外圈
  const burstK = layout === "burst" ? eBack(prog(t, 0.42, 0.74)) * (1 - openK) : 0;
  const burstPts = Array.from({ length: 240 }, (_, i) => {
    const a = (i / 240) * Math.PI * 2;
    const spike = 1.3 + 0.16 * Math.sign(Math.cos((a - t * 0.5) * 12)) * Math.pow(Math.abs(Math.cos((a - t * 0.5) * 12)), 0.6);
    const r = lerp(1, spike, burstK);
    return `${f2(T.x + rx * r * Math.cos(a))} ${f2(T.y + ry * r * Math.sin(a))}`;
  });
  const burstD = `M${burstPts.join("L")}Z${hole}`;

  // 字块和眼睛放哪:看洞在画面哪边,哪边空放哪边
  const outsideText = text && !textInHole;
  const { lines, fs } = layoutText(outsideText ? text : "", sizeOf(92, params.titleSize) * (vertical ? 1.05 : 1), vertical ? W - 140 : 620);
  const lineUnits = lines.length;
  const textH = lineUnits * fs * 1.24;
  const holeR = { x: (tw / 2) * 1.2, y: (th / 2) * 1.2 };
  const room = {
    left: T.x - holeR.x, right: W - T.x - holeR.x,
    above: T.y - holeR.y, below: H - T.y - holeR.y,
  };
  const eyeFs = layout === "giant" ? (vertical ? W * 0.2 : W * 0.115) : vertical ? 92 : 104;
  const eyeW = eyeFs * 2.42, eyeH = eyeFs * 1.16;
  let eyeC: { x: number; y: number };
  let textC: { x: number; y: number };
  if (layout === "giant") {
    const fromBottom = T.y < H * 0.55;
    eyeC = { x: W / 2 + (T.x > W / 2 ? -W * 0.12 : W * 0.12), y: fromBottom ? H - eyeH * 0.32 - (vertical ? 200 : 0) : eyeH * 0.32 + (vertical ? 100 : 0) };
    const useBelow = room.below > room.above;
    textC = vertical
      ? { x: W / 2, y: useBelow ? T.y + holeR.y + textH / 2 + 50 : T.y - holeR.y - textH / 2 - 50 }
      : { x: T.x > W / 2 ? Math.max(350, T.x - holeR.x - 340) : Math.min(W - 350, T.x + holeR.x + 340), y: T.y };
  } else if (layout === "burst") {
    const useBelow = room.below > room.above;
    const rim = holeR.y * 1.46;
    textC = { x: Math.max(380, Math.min(W - 380, T.x)), y: useBelow ? T.y + rim + textH / 2 + 28 : T.y - rim - textH / 2 - 28 };
    eyeC = { x: T.x, y: useBelow ? T.y - rim - eyeH / 2 - 10 : T.y + rim + eyeH / 2 + 10 };
    if (eyeC.y < eyeH / 2 + 30) eyeC = { x: T.x > W / 2 ? T.x - holeR.x * 1.5 - eyeW / 2 : T.x + holeR.x * 1.5 + eyeW / 2, y: T.y };
    if (eyeC.y > H - eyeH) eyeC = { x: T.x > W / 2 ? T.x - holeR.x * 1.5 - eyeW / 2 : T.x + holeR.x * 1.5 + eyeW / 2, y: T.y };
  } else if (vertical) {
    const useBelow = room.below > room.above + 200;
    const gapY = holeR.y + 60;
    eyeC = { x: W / 2, y: useBelow ? T.y + gapY + eyeH / 2 : T.y - gapY - eyeH / 2 - (outsideText ? textH + 30 : 0) };
    textC = { x: W / 2, y: useBelow ? T.y + gapY + eyeH + 30 + textH / 2 : T.y - gapY - textH / 2 };
  } else {
    const useLeft = room.left > room.right;
    const cx = useLeft ? Math.max(350, T.x - holeR.x - 340) : Math.min(W - 350, T.x + holeR.x + 340);
    eyeC = { x: cx, y: T.y - (outsideText ? textH / 2 + 24 : 0) };
    textC = { x: cx, y: T.y + eyeH / 2 + 24 };
  }
  // 重点贴着画面边时,眼睛和字整体挪回画内(不能被画面切掉)
  if (layout !== "giant") {
    const top = Math.min(eyeC.y - eyeH / 2, outsideText ? textC.y - textH / 2 : Infinity);
    const bottom = Math.max(eyeC.y + eyeH / 2, outsideText ? textC.y + textH / 2 : -Infinity);
    const shiftY = bottom > H - 36 ? H - 36 - bottom : top < 36 ? 36 - top : 0;
    eyeC = { x: eyeC.x, y: eyeC.y + shiftY };
    textC = { x: textC.x, y: textC.y + shiftY };
  }
  eyeC = { x: eyeC.x + dx, y: eyeC.y + dy };
  textC = { x: textC.x + dx, y: textC.y + dy };

  const count = lines.reduce((m, l) => m + l.filter((w) => w.trim()).length, 0);
  const { ats, impacts, done } = dropTimes(count, 0.56);
  const eyeIn = prog(t, 0.34, 0.6);
  const gaze = Math.hypot(T.x - eyeC.x, T.y - eyeC.y) || 1;
  const eyeRise = layout === "giant" ? (1 - eOut(eyeIn)) * eyeH * 0.8 * (eyeC.y > H / 2 ? 1 : -1) : 0;
  const lid = Math.max(0.26, blinkAt(t, done + 0.5, 2.1), 1 - eOut(eyeIn));

  const lands = [0.5, ...impacts].map(f2).join(",");
  let idx = -1;
  return (
    <ZyStage look={look} fixed lands={lands}>
      {showFill && (
        <>
          <svg className="zy-arrow" viewBox={`0 0 ${W} ${H}`} aria-hidden>
            <path d={`M${outlinePts(1.02).join("L")}Z`} fill={fillBg} />
          </svg>
          {img && (
            <div className={`zy-ps-media${resolveFit(params.fit, mr.ratio, tw, th) === "contain" ? " zy-ps-media--contain" : ""}`} {...mr.bind} style={{ left: T.x - rx, top: T.y - ry, width: rx * 2, height: ry * 2, clipPath: `path("${holeLocal}")`, opacity: f2(fillK) }}>
              <MediaImg src={img} tStart={(params.__start ?? 0) + 0.3} clipStart={Number(params.clip) || 0} />
            </div>
          )}
          {holeFit && (
            <div className="zy-big" style={{ position: "absolute", left: T.x, top: T.y, fontSize: holeFit.fs, color: fillFg, textAlign: "center", transform: `translate(-50%,-50%) scale(${f2(eBack(prog(t, 0.42, 0.66)))})` }}>
              {holeFit.lines.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
            </div>
          )}
          {avatarOn && !img && !text && (
            <div style={{ position: "absolute", left: T.x, top: T.y, fontSize: Math.min(tw, th) * 0.24, transform: "translate(-50%,-50%)" }}>
              <Eyes lid={lid} gx={0.2} gy={0.1} />
            </div>
          )}
        </>
      )}
      <svg className="zy-arrow" viewBox={`0 0 ${W} ${H}`} aria-hidden style={{ fillRule: "evenodd" }}>
        <g opacity={f2(dimOp)}>
          <MatShape d={maskD} fill={dimFill} look={look} viewScale={1} glossK={0.2} />
        </g>
        {burstK > 0 && <MatShape d={burstD} fill={look.tileNot(dimFill, 1)[0]} look={look} viewScale={1} />}
        {openK < 1 && <path className="zy-noodle" d={hole} style={{ opacity: f2(prog(t, 0.08, 0.3) * (1 - openK)) }} />}
      </svg>
      {Number.isFinite(D) && <ZyAvatar params={params} look={look} t={rt} total={D} win={AVATAR_WIN} ratio={ratio} />}

      <svg className="zy-arrow" viewBox={`0 0 ${W} ${H}`} aria-hidden>
        <circle className="zy-tip" cx={T.x} cy={T.y} r={Math.min(tw, th) * 0.5} data-drag-x="targetX" data-drag-y="targetY" />
      </svg>
      <div style={{ position: "absolute", left: T.x + holeR.x * 0.82, top: T.y + holeR.y * 0.82, width: 0, height: 0 }}>
        <span className="zy-grip" data-drag-x="targetW" data-drag-y="targetH" title="拖我改大小" />
      </div>

      {eyeIn > 0 && (
        <div
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{
            position: "absolute", left: eyeC.x, top: eyeC.y, fontSize: eyeFs, pointerEvents: "auto", cursor: "move",
            transform: `translate(-50%,-50%) translateY(${f2(eyeRise)}px) scale(${f2((layout === "giant" ? 1 : eBack(eyeIn)) * (1 - eIn(leave)))})`,
          }}
        >
          <Eyes lid={lid} gx={((T.x - eyeC.x) / gaze) * 0.3} gy={((T.y - eyeC.y) / gaze) * 0.3} />
        </div>
      )}
      {outsideText && (
        <div
          className="zy-text"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{ left: textC.x, top: textC.y, fontSize: fs, alignItems: "center", transform: "translate(-50%,-50%)" }}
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

export const zyPointSpotDef: EffectDef<ZyPointSpotParams> = {
  id: "zy-point-spot",
  addedAt: "2026-11-01",
  name: "ZyPointSpot",
  description: "异形聚光 · 整屏压暗,花瓣形的洞从满屏收到重点上,边慢慢转,眼睛盯着它;可换巨眼或洞外爆炸星,开小头像时人缩到角落、洞里放素材或字",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",
  pipAt: (params, ratio, elapsed, total) => avatarGeom(params, {}, ratio, elapsed, total, AVATAR_WIN),

  fn: "pointer",
  selfExit: true,
  demo: { text: "看这里" },
  defaults: {
    ...LOOK_DEFAULTS,
    targetX: DEF_T.x,
    targetY: DEF_T.y,
    targetW: 440,
    targetH: 340,
    text: "",
    img: "",
    clip: 0,
    fit: "auto",
    layout: "beside",
    holeShape: "flower",
    petals: 7,
    dim: 82,
    dimColor: "ink",
    titleSize: 100,
    ...moveDefaults("text"),
    ...AVATAR_DEFAULTS,
  } as ZyPointSpotParams,
  controls: [
    { key: "text", label: "旁边的字(空 = 只有眼睛)", type: "text" },
    { key: "targetX", label: "重点 · 横向位置(也可直接拖)", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    { key: "targetY", label: "重点 · 纵向位置", type: "range", min: 0, max: 1920, step: 1, unit: "px" },
    { key: "targetW", label: "洞的宽(拖右下角也行)", type: "range", min: 120, max: 1400, step: 1, unit: "px" },
    { key: "targetH", label: "洞的高", type: "range", min: 120, max: 1400, step: 1, unit: "px" },
    { key: "fit", label: "洞里的图怎么放", type: "select", options: FIT_OPTIONS },
    ...LOOK_CONTROLS_FIXED,
    ...AVATAR_CONTROLS,
    {
      key: "layout", label: "怎么摆", type: "select",
      options: [{ label: "眼睛和字在洞旁边", value: "beside" }, { label: "巨眼从画面边冒出来", value: "giant" }, { label: "洞外一圈爆炸星", value: "burst" }],
    },
    {
      key: "holeShape", label: "洞的形状", type: "select",
      options: [{ label: "花瓣", value: "flower" }, { label: "锯齿", value: "burst" }, { label: "圆", value: "circle" }, { label: "圆角方", value: "squircle" }],
    },
    { key: "petals", label: "花瓣几瓣", type: "range", min: 3, max: 14, step: 1, unit: "" },
    { key: "dim", label: "压暗多少(开小头像时不透明)", type: "range", min: 30, max: 100, step: 1, unit: "%" },
    {
      key: "dimColor", label: "压暗的颜色", type: "select",
      options: [{ label: "墨黑", value: "ink" }, { label: "配色主色", value: "panel" }],
    },
    sizeControl("titleSize", "字号"),
    ...moveControls("text", "眼睛和字"),
    mediaControl("img", "洞里放的素材(开小头像时建议放)"),
    { key: "clip", label: "素材是视频时从第几秒播", type: "range", min: 0, max: 600, step: 0.1, unit: "s" },
  ],
  Component: ZyPointSpot,
};

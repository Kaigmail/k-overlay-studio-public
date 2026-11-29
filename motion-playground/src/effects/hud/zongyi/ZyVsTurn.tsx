import type { ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import {
  blinkAt, eBack, eIn, eOut, Eyes, f2, frameControls, frameDefaults, frameGeom, Grip, INK, LOOK_CONTROLS, LOOK_DEFAULTS, mediaControl, prog, ring, safeZone, SHAPES, textUnits, useLook, useZyClock, versusData,
  ZyClip, type ZyLookParams, ZyStage,
  sizeOf, foldList, FIT_OPTIONS, resolveFit, useMediaRatio, headSlots } from "./kit";

export interface ZyVsTurnParams extends ZyLookParams {
  nameA: string;
  nameB: string;
  title: string;
  pointsA: string;
  pointsB: string;
  valueA: string;
  valueB: string;
  verdict: string;
  /** 正面的图(之前) */
  img: string;
  /** 背面的图(之后) */
  img1: string;
  /** 素材怎么放:自动 = 裁掉超过三成就完整显示 */
  fit: "auto" | "cover" | "contain";
  /** 竖牌横翻 / 贴底长牌上下翻 / 百叶窗一条条翻 */
  layout: "card" | "band" | "slats";
  side: "left" | "right";
  titleSize: number;
  itemSize: number;
  /** 第一次翻的时刻 */
  flipAt: number;
  /** 来回翻几次(单数,最后停在背面) */
  flips: number;
  /** 百叶窗几条 */
  slats: number;
  showEyes: boolean;
  boardDX: number; boardDY: number; boardDW: number;
  __start?: number;
  __end?: number;
}

const FLIP = 0.3;
const FLIP_GAP = 1;

/** 前后翻面:一块大牌先往后蓄力,猛地整个翻过去落地一震。正面之前,背面之后 */
function ZyVsTurn({ params, playToken }: EffectProps<ZyVsTurnParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const vs = versusData(params);
  const mrs = [useMediaRatio(params.img), useMediaRatio(params.img1)];
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const layout = params.layout ?? "card";
  const onRight = params.side !== "left";
  const title = (params.title ?? "").trim();
  const verdict = (params.verdict ?? "").trim();
  const out = eIn(leaveOf(0.3));
  const col = onRight ? safe.side.right : safe.side.left;
  const fg = frameGeom(params, "board", 600);
  const base = layout === "band"
    ? vertical
      ? { w: 960, h: 500, cx: stage.w / 2, cy: 1350 }
      : { w: 1760, h: 300, cx: stage.w / 2, cy: 882 }
    : vertical
      ? { w: 880, h: 530, cx: stage.w / 2, cy: 1350 }
      : { w: col.x1 - col.x0, h: 700, cx: (col.x0 + col.x1) / 2, cy: 500 };
  const W = base.w * fg.k;
  const H = base.h * fg.k;
  const cx = base.cx + fg.dx;
  const cy = base.cy + fg.dy;
  const aroundX = layout === "band"; // 长牌绕横轴翻

  const flips = Math.max(1, Math.round(Number(params.flips) || 1) | 1);
  const first = Math.max(0.4, Number(params.flipAt) || 1.1);
  const times = Array.from({ length: flips }, (_, i) => first + i * FLIP_GAP);
  const lastLand = times[flips - 1] + FLIP;
  const stagger = 0.065;
  const n = layout === "slats" ? Math.max(2, Math.min(12, Math.round(Number(params.slats) || 5))) : 1;
  const angleAt = (delay: number) => {
    let deg = 0;
    for (const at of times) {
      const s = at + delay;
      const wind = prog(t, s - 0.2, s);
      const p = prog(t, s, s + FLIP);
      deg += p >= 1 ? 180 : p > 0 ? eOut(p) * 180 - 12 * (1 - p) : -12 * Math.sin((wind * Math.PI) / 2);
      if (p >= 1) deg += ring(t - (s + FLIP), 20, 7) * 10;
    }
    return deg;
  };
  const whichAt = (deg: number): 0 | 1 => (Math.cos((deg * Math.PI) / 180) >= 0 ? 0 : 1);
  const lands = times.map((s) => f2(s + FLIP + (n - 1) * stagger)).join(",");
  const lastImpact = times.filter((s) => t >= s + FLIP + (n - 1) * stagger).pop();
  const tauThud = lastImpact === undefined ? -1 : t - (lastImpact + FLIP + (n - 1) * stagger);
  const thud = tauThud >= 0 ? ring(tauThud, 24, 9) * 0.05 : 0;
  const shake = tauThud >= 0 ? Math.exp(-tauThud * 13) * Math.sin(tauThud * 46) * 10 : 0;
  const midFlip = times.some((s) => t >= s && t < s + FLIP + (n - 1) * stagger);
  const lift = midFlip ? 1.05 : 1;
  const inK = eBack(prog(t, 0.02, 0.34));

  const [bgA, fgA] = look.tile(4);
  const [bgB, fgB] = look.tileNot(bgA, 0);
  const faceColor = [[bgA, fgA], [bgB, fgB]];
  const media = [params.img, params.img1];
  const fitFs = (name: string, wide: number, high: number) => Math.min(sizeOf(170, params.titleSize) * (vertical ? 1.05 : 1) * fg.k, wide / (textUnits(name || "一") + 0.5), high);

  const face = (i: 0 | 1): ReactNode => {
    const s = vs.sides[i];
    const src = media[i];
    const lid = i === 0 ? 0.56 : Math.max(0.04, blinkAt(t, lastLand + 0.8, 2.3));
    const eyeSize = Math.min(W, H) * (H > W * 0.6 ? 0.09 : 0.16);
    const showEyes = params.showEyes !== false;
    const vert = H > W * 0.6;
    const nameFs = fitFs(s.name, W * (vert ? 0.82 : 0.62), H * (src ? 0.2 : vert ? 0.3 : s.raw || s.pts.length ? 0.34 : 0.5));
    const valueFs = nameFs * 0.8;
    const ptFs = Math.max(26, nameFs * 0.36) * sizeOf(1, params.itemSize);
    const eyes = showEyes && (
      <span style={{ display: "block", position: "relative", marginBottom: vert ? eyeSize * 0.5 : 0, marginRight: vert ? 0 : eyeSize * 0.6 }}>
        <Eyes lid={lid} gx={0} gy={i === 0 ? 0.14 : 0} style={{ fontSize: eyeSize }} />
      </span>
    );
    if (src) {
      return (
        <div className="zy-vt-face zy-surface" style={{ background: faceColor[i][0] }}>
          <div className={`zy-vt-media${resolveFit(params.fit, mrs[i].ratio, W, H) === "contain" ? " zy-vt-media--contain" : ""}`} {...mrs[i].bind}><MediaImg src={src} tStart={params.__start} /></div>
          {s.name && (
            <div className="zy-crew" style={{ position: "absolute", margin: 0, left: W * 0.04, bottom: H * 0.05, fontSize: nameFs * 0.7, padding: "0.26em 0.66em", background: faceColor[i][0], color: faceColor[i][1] }}>
              {s.name}
            </div>
          )}
        </div>
      );
    }
    return (
      <div className="zy-vt-face zy-surface zy-big" style={{ background: faceColor[i][0], color: faceColor[i][1], flexDirection: vert ? "column" : "row" }}>
        <svg className="zy-vt-deco" viewBox="0 0 100 100" aria-hidden style={{ width: Math.max(W, H) * (vert ? 1 : 0.8), height: Math.max(W, H) * (vert ? 1 : 0.8), marginLeft: -Math.max(W, H) * (vert ? 0.5 : 0.4), marginTop: -Math.max(W, H) * (vert ? 0.5 : 0.4), transform: `rotate(${f2((i === 0 ? -8 : 12) + look.jit(i, 4) * 24 + (i === 1 ? t * 7 : 0))}deg)` }}>
          <path d={i === 0 ? SHAPES.arch : SHAPES.burst} fill={`color-mix(in srgb, ${faceColor[i][1]} 11%, ${faceColor[i][0]})`} />
        </svg>
        {eyes}
        <div style={{ textAlign: "center", position: "relative" }}>
          <div style={{ fontSize: nameFs, lineHeight: 1.12, whiteSpace: "nowrap" }}>{s.name}</div>
          {s.raw && <div style={{ fontSize: valueFs, lineHeight: 1.14, whiteSpace: "nowrap" }}>{s.raw}</div>}
          {s.pts.length > 0 && (
            <div style={{ marginTop: ptFs * 0.4 }}>
              {foldList(s.pts, Math.floor((H * 0.92 - (verdict ? verdictFs * 1.44 : 0) - nameFs * 1.12 - (s.raw ? valueFs * 1.14 : 0) - ptFs * 0.4 - (showEyes && vert ? eyeSize * 1.5 : 0)) / (ptFs * 1.3))).map((p, k) => (
                <div key={k} style={{ fontSize: Math.min(ptFs, (W * 0.84) / (textUnits(p) + 0.3)), lineHeight: 1.3, whiteSpace: "nowrap" }}>{p}</div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const persp = Math.max(W, H) * 2.6;
  const single = (deg: number) => {
    const which = whichAt(deg);
    const shown = which === 0 ? deg : deg - 180;
    const axis = aroundX ? "rotateX" : "rotateY";
    const rad = (deg * Math.PI) / 180;
    const thick = Math.abs(Math.sin(rad)) * 30;
    return (
      <>
        {thick > 1 && (
          <div
            className="zy-vt-edge"
            style={aroundX
              ? { left: 0, right: 0, top: H / 2 - thick / 2, height: thick, background: INK }
              : { top: 0, bottom: 0, left: W / 2 - thick / 2, width: thick, background: INK }}
          />
        )}
        <div className="zy-vt-card" style={{ transform: `perspective(${f2(persp)}px) ${axis}(${f2(shown)}deg)` }}>
          {face(which)}
        </div>
      </>
    );
  };
  const slatEls = () => Array.from({ length: n }, (_, i) => {
    const deg = angleAt(i * stagger);
    const which = whichAt(deg);
    const shown = which === 0 ? deg : deg - 180;
    const w = W / n;
    return (
      <div key={i} className="zy-vt-slat" style={{ left: i * w - 0.5, width: w + 1, transform: `perspective(${f2(persp)}px) rotateY(${f2(shown)}deg)` }}>
        <div style={{ position: "absolute", left: -i * w, top: 0, width: W, height: H }}>{face(which)}</div>
      </div>
    );
  });

  const titleSize = Math.max(34, Math.min(64, sizeOf(170, params.titleSize) * 0.34));
  const titleIn = eBack(prog(t, 0.1, 0.34));
  const verdictIn = eBack(prog(t, lastLand + (n - 1) * stagger + 0.1, lastLand + (n - 1) * stagger + 0.36));
  const verdictFs = Math.max(36, titleSize * 1.1);
  // 牌子在人的一侧:标题、结论太长就都放另一侧上方
  const heads = headSlots(stage, title, verdict, titleSize, verdictFs, { limit: Math.min(W, 560), side: onRight ? "left" : "right" });
  const [vBg, vFg] = look.tileNot(bgB, 2);
  const rot = (onRight ? 1.4 : -1.4) * look.tilt + look.jit(1, 7) * 2;
  const rayK = tauThud >= 0 ? prog(tauThud, 0, 0.36) : 0;
  const rayOp = tauThud >= 0 && rayK < 1 ? 1 - eIn(rayK) : 0;
  const scale = inK * (1 - out);

  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translateY(${f2(shake)}px)` }}>
          <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
            {rayOp > 0 && Array.from({ length: 12 }, (_, i) => {
              const a = (i / 12) * Math.PI * 2 + look.jit(i, 5) * 0.2;
              const kx = W / 2 + 18 + eOut(rayK) * 46;
              const ky = H / 2 + 18 + eOut(rayK) * 46;
              const len = 44 * (1 - rayK);
              const px = cx + Math.cos(a) * kx;
              const py = cy + Math.sin(a) * ky;
              return <path key={i} className="zy-ray" style={{ opacity: f2(rayOp) }} d={`M${f2(px)} ${f2(py)}L${f2(px + Math.cos(a) * len)} ${f2(py + Math.sin(a) * len)}`} />;
            })}
          </svg>
          <div
            className="zy-vt"
            data-drag-x={fg.drag["data-drag-x"]}
            data-drag-y={fg.drag["data-drag-y"]}
            style={{
              left: cx - W / 2, top: cy - H / 2, width: W, height: H, opacity: inK > 0 ? 1 : 0,
              transform: `rotate(${f2(rot)}deg) scale(${f2(scale * lift * (1 + thud))},${f2(scale * lift * (1 - thud))})`,
            }}
          >
            {n > 1 ? slatEls() : single(angleAt(0))}
            <Grip p="board" />
          </div>
        </div>
      </ZyClip>
      {title && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", margin: 0, left: cx - W / 2 + 12, top: cy - H / 2 - titleSize * 1.5, fontSize: titleSize, padding: "0.26em 0.66em", opacity: titleIn > 0 ? 1 : 0, zIndex: 3, transformOrigin: "0 100%",
            ...heads.a,
            transform: `rotate(${f2(-2 * look.tilt + look.jit(8) * 2)}deg) scale(${f2(titleIn * (1 - out))})`,
          }}
        >
          {title}
        </div>
      )}
      {verdict && (
        <div
          className="zy-panel zy-surface zy-big"
          style={{
            left: Math.min(stage.w - 24 - (textUnits(verdict) + 1.2) * verdictFs / 2, cx + W * 0.2), top: cy + H / 2 - verdictFs * 0.72, fontSize: verdictFs, padding: "0.24em 0.6em", background: vBg, color: vFg, borderRadius: verdictFs * 0.3, whiteSpace: "nowrap", translate: "-50% 0", opacity: verdictIn > 0 ? 1 : 0, zIndex: 4,
            ...heads.b,
            transform: `rotate(${f2(-4 * look.tilt + look.jit(10) * 3)}deg) scale(${f2(verdictIn * (1 - out))})`,
          }}
        >
          {verdict}
        </div>
      )}
    </ZyStage>
  );
}

export const zyVsTurnDef: EffectDef<ZyVsTurnParams> = {
  id: "zy-vs-turn",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyVsTurn",
  description: "前后翻面 · 一块大牌蓄力猛翻,落地一震,正面之前、背面之后;也能换成百叶窗一条条翻,能放前后两张图",
  tags: ["翻转轮换"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "versus",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    nameA: "之前",
    nameB: "之后",
    title: "",
    pointsA: "",
    pointsB: "",
    valueA: "",
    valueB: "",
    verdict: "",
    img: "",
    img1: "",
    layout: "card",
    fit: "auto",
    side: "right",
    titleSize: 100,
    itemSize: 100,
    flipAt: 1.1,
    flips: 1,
    slats: 5,
    showEyes: true,
    ...frameDefaults("board"),
  } as ZyVsTurnParams,
  controls: [
    { key: "nameA", label: "正面叫什么", type: "text" },
    { key: "nameB", label: "背面叫什么", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "pointsA", label: "正面的要点(| 隔开,空 = 不要)", type: "text" },
    { key: "pointsB", label: "背面的要点(| 隔开,空 = 不要)", type: "text" },
    { key: "valueA", label: "正面的数值(空 = 不要)", type: "text" },
    { key: "valueB", label: "背面的数值(空 = 不要)", type: "text" },
    { key: "verdict", label: "结论(空 = 不要)", type: "text" },
    mediaControl("img", "正面的图或视频(空 = 只放字)"),
    mediaControl("img1", "背面的图或视频(空 = 只放字)"),
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "长什么样", type: "select",
      options: [{ label: "人一侧的竖牌,左右翻", value: "card" }, { label: "贴底长牌,上下翻", value: "band" }, { label: "百叶窗,一条条翻", value: "slats" }],
    },
    {
      key: "side", label: "放在哪边(长牌没有)", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    { key: "fit", label: "图怎么放", type: "select", options: FIT_OPTIONS },
    { key: "titleSize", label: "字号(放不下会缩)", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "itemSize", label: "要点字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "flipAt", label: "几秒时翻", type: "range", min: 0.4, max: 6, step: 0.1, unit: "s" },
    { key: "flips", label: "翻几次(单数,最后停在背面)", type: "range", min: 1, max: 5, step: 2, unit: "次" },
    { key: "slats", label: "百叶窗几条", type: "range", min: 2, max: 12, step: 1, unit: "条" },
    { key: "showEyes", label: "牌上的眼睛(有图时不显示)", type: "toggle" },
    ...frameControls("board", "牌"),
  ],
  Component: ZyVsTurn,
};

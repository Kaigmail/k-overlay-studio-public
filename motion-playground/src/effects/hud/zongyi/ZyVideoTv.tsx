import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import {
  blinkAt, eBack, eIn, eOut, f2, fitTag, frameControls, frameDefaults, frameGeom, Grip, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, MediaEmpty, mediaControl, moveControls, moveDefaults, prog, ring, rrect, safeZone,
  sizeControl, sizeOf, useLook, useZyClock, ZyClip, type ZyLook, type ZyLookParams, ZyStage,
} from "./kit";
import { FIT_OPTIONS, resolveFit, screenRatio, useMediaRatio } from "./kit";

export interface ZyVideoTvParams extends ZyLookParams {
  img: string;
  line1: string;
  line2: string;
  note: string;
  titleSize: number;
  /** 立在人一侧 / 缩在角落字放旁边 / 三台叠成电视墙 */
  layout: "stand" | "corner" | "stack";
  side: "left" | "right";
  /** 屏幕比例 */
  ratio: "auto" | "wide" | "classic" | "tall";
  fit: "auto" | "cover" | "contain";
  /** 天线晃多厉害(%) */
  sway: number;
  scan: boolean;
  /** 从素材第几秒开始放 */
  clip: number;
  textDX: number; textDY: number;
  imgDX: number; imgDY: number; imgDW: number;
  __start?: number;
  __end?: number;
}

const RATIO = { wide: 16 / 9, classic: 4 / 3, tall: 9 / 16 };

/** 一台电视:画面 W×H,bx/by 是机身左上角。at 是这台开始动的时刻,leave 是整卡退场进度 */
function TvSet(props: {
  bx: number; by: number; W: number; H: number; at: number; t: number; leave: number; look: ZyLook; colorIndex: number; src: string; tStart: number; clip: number; fit: string;
  sway: number; scan: boolean; rot: number; drag?: Record<string, string>; side: number;
}) {
  const { bx, by, W, H, at, t, leave, look, colorIndex, src, tStart, clip, fit, sway, scan, rot, drag, side } = props;
  const bez = Math.max(12, W * 0.05);
  const panel = Math.max(46, Math.min(W, H * 1.2) * 0.2);
  const BW = W + bez * 2, BH = H + bez + panel;
  const R = bez * 1.4;
  const legH = BH * 0.075;
  const aLen = Math.min(BW, BH) * 0.42;

  const local = t - at;
  const drop = eIn(prog(local, 0, 0.2));
  const tau = local - 0.2;
  const squash = tau > 0 ? ring(tau, 22, 8) * 0.13 : 0;
  const lineW = eOut(prog(local, 0.42, 0.56));
  const open = eOut(prog(local, 0.56, 0.78));
  const c1 = eIn(prog(leave, 0, 0.32));
  const c2 = prog(leave, 0.32, 0.46);
  const hf = open * (1 - c1);
  const wf = lineW * (1 - c2);
  const lineH = Math.max(4, H * 0.016);
  const showLine = lineW > 0 && hf < 0.97 && c2 < 1;
  const flash = (1 - prog(local, 0.56, 0.96)) * (open > 0 ? 1 : 0);
  const gone = eIn(prog(leave, 0.46, 0.96));
  const shown = local > 0 && gone < 1;

  const [bodyBg] = look.tile(colorIndex);
  const [legBg] = look.tileNot(bodyBg, colorIndex + 1);
  const [tipBg] = look.tileNot(bodyBg, colorIndex + 2);

  // 天线:根部一点,两根各自晃。落地时猛甩,之后一直小晃
  const rootX = BW / 2, rootY = 2;
  const antenna = (dir: number, phase: number, lenK: number) => {
    const a = dir * 24 + (Math.sin(t * 3.3 + phase) * 7 + ring(tau, 13, 2.6) * 26 * dir + ring(local - 0.42, 19, 5) * 9) * sway + look.jit(colorIndex, phase) * 8;
    const r = (a * Math.PI) / 180;
    const len = aLen * lenK;
    const tx = rootX + Math.sin(r) * len, ty = rootY - Math.cos(r) * len;
    const mx = rootX + Math.sin(r * 0.6) * len * 0.55, my = rootY - Math.cos(r * 0.6) * len * 0.55;
    return { d: `M${f2(rootX)} ${f2(rootY)}Q${f2(mx)} ${f2(my)} ${f2(tx)} ${f2(ty)}`, tx, ty };
  };
  const a1 = antenna(-1, 0, 1), a2 = antenna(1, 1.7, 0.86);
  const thick = Math.max(5, W * 0.016);

  // 开关:一对旋钮就是眼睛,看着上面的屏幕,偶尔瞟你
  const eyeD = panel * 0.74;
  const glanceP = (t + 1.4) % 3.7;
  const glance = glanceP < 0.65 ? Math.sin((glanceP / 0.65) * Math.PI) : 0;
  const lid = Math.max(0.1 + glance * 0.2, open > 0 ? 0 : 0.92 - prog(local, 0.3, 0.42) * 0.8, blinkAt(t, at + 1.6, 2.8), eOut(prog(leave, 0, 0.3)));
  const slats = Math.max(3, Math.floor(BW * 0.34 / (panel * 0.24)));

  return (
    <div
      className="zy-tv"
      {...drag}
      style={{
        left: bx, top: by, width: BW, height: BH, opacity: shown ? 1 : 0, transformOrigin: "50% 100%",
        transform: `translateY(${f2(-(1 - drop) * 110 + gone * 130)}px) rotate(${f2(rot + (1 - drop) * side * 7 + gone * side * -22)}deg) scale(${f2((local > 0 ? 0.5 + 0.5 * drop : 0) * (1 + squash) * (1 - gone))},${f2((local > 0 ? 0.5 + 0.5 * drop : 0) * (1 - squash) * (1 - gone))})`,
      }}
    >
      <svg width="1" height="1" aria-hidden>
        <g fill="none" strokeLinecap="round" stroke={bodyBg} strokeWidth={thick}>
          <path d={a1.d} />
          <path d={a2.d} />
        </g>
        <circle cx={a1.tx} cy={a1.ty} r={thick * 1.5} fill={tipBg} />
        <circle cx={a2.tx} cy={a2.ty} r={thick * 1.5} fill={tipBg} />
        <g className="zy-mat">
          <MatShape d={rrect(BW * 0.13, BH - 8, BW * 0.12, legH + 8, 8)} fill={legBg} look={look} />
          <MatShape d={rrect(BW * 0.75, BH - 8, BW * 0.12, legH + 8, 8)} fill={legBg} look={look} />
          <MatShape d={rrect(0, 0, BW, BH, R)} fill={bodyBg} look={look} viewScale={1} glossK={0.55} />
        </g>
      </svg>
      <div className="zy-tv-screen" style={{ left: bez, top: bez, width: W, height: H, borderRadius: R * 0.62 }}>
        <div style={{ position: "absolute", inset: 0, clipPath: `inset(${f2((1 - hf) * 50)}% ${f2((1 - wf) * 50)}%)` }}>
          <div className={`zy-tv-media${fit === "contain" ? " zy-tv-media--contain" : ""}`}>
            {src ? <MediaImg src={src} tStart={tStart} clipStart={clip} /> : <MediaEmpty size={Math.min(W, H) * 0.14} lid={Math.max(0.16, lid)} gx={side * 0.12} />}
          </div>
          {scan && <div className="zy-tv-scan" />}
          {flash > 0 && <div className="zy-tv-flash" style={{ opacity: flash }} />}
        </div>
        {showLine && (
          <div className="zy-tv-line" style={{ width: W * wf, height: lineH + (hf > 0 ? H * hf * 0.1 : 0), transform: "translate(-50%,-50%)", opacity: hf > 0.6 ? 1 - (hf - 0.6) / 0.37 : 1 }} />
        )}
      </div>
      {[0, 1].map((e) => (
        <span
          className="zy-eye" key={e}
          style={{ position: "absolute", left: bez + e * eyeD * 1.14, top: bez + H + (panel - eyeD) / 2 - bez * 0.08, fontSize: eyeD / 1.16 }}
        >
          <span className="zy-pupil" style={{ transform: `translate(${f2((1 - glance) * Math.sin(t * 1.1) * 0.1)}em,${f2((1 - glance) * -0.25)}em)` }} />
          <span className="zy-lid" style={{ transform: `scaleY(${f2(Math.min(1, lid))})` }} />
        </span>
      ))}
      {Array.from({ length: slats }, (_, i) => (
        <i key={i} className="zy-tv-slat" style={{ right: bez + i * panel * 0.24, top: bez + H + panel * 0.2 - bez * 0.08, width: panel * 0.1, height: panel * 0.6, background: "rgba(17,16,20,0.5)" }} />
      ))}
    </div>
  );
}

/** 小电视:扁平小电视砸下来,一对旋钮是眼睛,开机一条亮线撑开画面,天线一直在晃;退场关机缩成亮点,整台翻走 */
function ZyVideoTv({ params, playToken }: EffectProps<ZyVideoTvParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const leave = leaveOf(0.56);
  const sz = safeZone(stage);
  const vertical = sz.vertical;
  const layout = params.layout ?? "stand";
  const right = params.side !== "left";
  const side = right ? 1 : -1;
  const src = (params.img ?? "").trim();
  const mr = useMediaRatio(src);
  const ratio = screenRatio(params.ratio, RATIO, mr.ratio);
  const line1 = (params.line1 ?? "").trim();
  const line2 = (params.line2 ?? "").trim();
  const note = (params.note ?? "").trim();
  const sway = Math.max(0, Number(params.sway ?? 100)) / 100;
  const clip = Math.max(0, Number(params.clip) || 0);
  const cs = params.__start ?? 0;

  // ── 字
  const want = sizeOf(58, params.titleSize) * (vertical ? 1.12 : 1);
  const corner = layout === "corner";
  const sideBar = sz.side[right ? "right" : "left"];
  // 算屏幕能多大,字占的高度要先扣掉
  const textRoom = vertical ? (corner ? 440 : stage.w - 120) : corner ? 620 : sideBar.x1 - sideBar.x0;
  const tag1 = fitTag(line1, textRoom, want, 26);
  const tag2 = fitTag(line2, textRoom, want * 0.86, 24);
  const tag3 = fitTag(note, textRoom, want * 0.52, 20);
  const textH = tag1.h + tag2.h + tag3.h + 8;

  // ── 版式:机身比屏幕宽 11%,高度 = 屏幕 + 底部面板
  const area = vertical
    ? { x0: 60, x1: stage.w - 60, y0: sz.band.bottom.y0, y1: sz.band.bottom.y1 }
    : { x0: sideBar.x0, x1: sideBar.x1, y0: 40, y1: stage.h - 26 };
  const panelH = (H: number, W: number) => Math.max(46, Math.min(W, H * 1.2) * 0.2) + Math.max(12, W * 0.05) * 2;
  const antTop = (H: number, W: number) => Math.min(W * 1.1, H + panelH(H, W)) * (vertical ? 0.2 : 0.42);
  const sizeFor = (maxW: number, maxH: number) => {
    let W = maxW / 1.1;
    let H = W / ratio;
    if (H + panelH(H, W) + antTop(H, W) > maxH) {
      H = maxH / 1.5; W = H * ratio;
      for (let i = 0; i < 6; i++) { const over = H + panelH(H, W) + antTop(H, W) - maxH; H -= over * 0.8; W = H * ratio; }
    }
    return { W, H };
  };
  const sets: { bx: number; by: number; W: number; H: number; at: number; c: number; rot: number }[] = [];
  let textX = 0, textY = 0, textAlign: "left" | "right" | "center" = "center";
  const aw = area.x1 - area.x0, ah = area.y1 - area.y0;
  if (layout === "corner") {
    const maxW = vertical ? 460 : 470;
    const { W, H } = sizeFor(maxW, vertical ? ah - 30 : 520);
    const BW = W * 1.1, BH = H + panelH(H, W);
    const bottom = vertical ? area.y1 - 30 : stage.h - 56;
    const bx = right ? stage.w - (vertical ? 60 : 56) - BW : vertical ? 60 : 56;
    sets.push({ bx, by: bottom - BH, W, H, at: 0, c: 1, rot: side * 4 * look.tilt + look.jit(0) * 3 });
    textAlign = right ? "right" : "left";
    textX = right ? bx - 30 : bx + BW + 30;
    textY = bottom - textH - 10;
  } else if (layout === "stack") {
    const roomH = ah - textH - 10;
    const k = 0.5;
    // 上面一台大的,下面两台小的,高度一起算
    let { W, H } = sizeFor(aw * 0.84, roomH * 0.66);
    const smH = () => H * k + panelH(H * k, W * k);
    const total = () => H + panelH(H, W) + antTop(H, W) * 0.7 + smH() + 16;
    if (total() > roomH) { const f = roomH / total(); W *= f; H *= f; }
    const cx = (area.x0 + area.x1) / 2;
    const yBottom = area.y1 - textH - 6;
    const smW = W * k, smBW = smW * 1.1;
    const gap = Math.max(10, W * 0.06);
    const yS = yBottom - smH() - 8;
    sets.push({ bx: cx - smBW - gap / 2, by: yS, W: smW, H: H * k, at: 0, c: 2, rot: -2.5 * look.tilt + look.jit(1) * 2 });
    sets.push({ bx: cx + gap / 2, by: yS, W: smW, H: H * k, at: 0.14, c: 0, rot: 3 * look.tilt + look.jit(2) * 2 });
    sets.push({ bx: cx - (W * 1.1) / 2, by: yS - (H + panelH(H, W)) - 14, W, H, at: 0.3, c: 1, rot: look.jit(3) * 2 + -1 * look.tilt });
    textX = cx; textY = yBottom + 8;
  } else {
    const { W, H } = sizeFor(aw, ah - textH - 10);
    const BW = W * 1.1, BH = H + panelH(H, W);
    const yBottom = area.y1 - textH - 16;
    const cx = (area.x0 + area.x1) / 2;
    sets.push({ bx: cx - BW / 2, by: yBottom - BH, W, H, at: 0, c: 1, rot: side * -1.5 * look.tilt + look.jit(0) * 3 });
    textX = cx; textY = yBottom + 16;
  }
  const main = sets[sets.length - 1];
  const bb = sets.reduce((b, s) => ({ x0: Math.min(b.x0, s.bx), y0: Math.min(b.y0, s.by), x1: Math.max(b.x1, s.bx + s.W * 1.1), y1: Math.max(b.y1, s.by + s.H + panelH(s.H, s.W)) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
  const ig = frameGeom(params, "img", Math.max(1, bb.x1 - bb.x0));
  const tx = Number(params.textDX) || 0, ty = Number(params.textDY) || 0;

  // ── 字的动作:开机后一块块拍上来
  const on = main.at + 0.7;
  const pops = [line1, line2, note].map((_, i) => eBack(prog(t, on + i * 0.1, on + 0.24 + i * 0.1)) * (1 - eIn(prog(leave, 0, 0.36))));
  const rows = [
    { text: line1, tag: tag1, c: look.tileNot(look.tile(main.c)[0], 0), rot: -1.8 },
    { text: line2, tag: tag2, c: look.tileNot(look.tile(main.c)[0], 2), rot: 1.4 },
    { text: note, tag: tag3, c: look.tileNot(look.tile(main.c)[0], 3), rot: -0.8 },
  ];
  let y = textY;

  return (
    <ZyStage look={look} lands={f2(on)} bind={mr.bind}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transformOrigin: `${f2(bb.x0)}px ${f2(bb.y1)}px`, transform: `translate(${ig.dx}px,${ig.dy}px) scale(${f2(ig.k)})` }}>
          {sets.map((s, i) => (
            <TvSet
              key={i} bx={s.bx} by={s.by} W={s.W} H={s.H} at={s.at} t={t} leave={leave} look={look} colorIndex={s.c} src={src} tStart={cs + s.at + 0.42} clip={clip} fit={resolveFit(params.fit, mr.ratio, ratio, 1)} sway={sway}
              scan={params.scan === true} rot={s.rot} side={side} drag={ig.drag}
            />
          ))}
          <div style={{ position: "absolute", left: bb.x1 - 8, top: bb.y1 - 8, width: 1, height: 1, opacity: t > on ? 1 : 0 }}><Grip p="img" /></div>
        </div>
        {rows.map((r, i) => {
          if (!r.text) return null;
          const yy = y;
          y += r.tag.h;
          const w = r.tag.w;
          const left = textAlign === "center" ? textX - w / 2 : textAlign === "right" ? textX - w : textX;
          return (
            <div
              key={i} className="zy-ss-tag zy-big zy-surface" data-drag-x="textDX" data-drag-y="textDY"
              style={{ left: left + tx, top: yy + ty, fontSize: r.tag.fs, background: r.c[0], color: r.c[1], pointerEvents: "auto", cursor: "move", opacity: pops[i] > 0 ? 1 : 0, transform: `rotate(${f2(r.rot * look.tilt + look.jit(5 + i) * 2)}deg) scale(${f2(Math.max(0, pops[i]))})` }}
            >
              {r.tag.lines.map((l, j) => <span key={j} style={{ display: "block" }}>{l}</span>)}
            </div>
          );
        })}
      </ZyClip>
    </ZyStage>
  );
}

export const zyVideoTvDef: EffectDef<ZyVideoTvParams> = {
  id: "zy-video-tv",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyVideoTv",
  description: "小电视 · 扁平小电视砸在人旁边,一对旋钮是眼睛,开机一条亮线撑开画面放视频,天线一直在晃,退场关机缩成亮点",
  tags: ["3D 浮屏"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "video",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    img: "",
    line1: "",
    line2: "",
    note: "",
    titleSize: 100,
    layout: "stand",
    side: "right",
    ratio: "auto",
    fit: "auto",
    sway: 100,
    scan: false,
    clip: 0,
    ...moveDefaults("text"),
    ...frameDefaults("img"),
  } as ZyVideoTvParams,
  controls: [
    mediaControl("img", "视频(图片也行)"),
    { key: "line1", label: "第一行(空 = 不要)", type: "text" },
    { key: "line2", label: "第二行(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    sizeControl("titleSize", "字号"),
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "立在人一侧", value: "stand" }, { label: "缩在角落,字放旁边", value: "corner" }, { label: "三台叠成电视墙", value: "stack" }],
    },
    { key: "side", label: "放在哪边", type: "select", options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }] },
    { key: "ratio", label: "屏幕比例", type: "select", options: [{ label: "跟着素材", value: "auto" }, { label: "横屏 16:9", value: "wide" }, { label: "老电视 4:3", value: "classic" }, { label: "竖屏 9:16", value: "tall" }] },
    { key: "fit", label: "素材怎么放", type: "select", options: FIT_OPTIONS },
    { key: "sway", label: "天线晃多厉害", type: "range", min: 0, max: 250, step: 5, unit: "%" },
    { key: "scan", label: "扫描线", type: "toggle" },
    { key: "clip", label: "从素材第几秒开始放", type: "range", min: 0, max: 600, step: 0.5, unit: "s" },
    ...frameControls("img", "电视"),
    ...moveControls("text", "文字"),
  ],
  Component: ZyVideoTv,
};

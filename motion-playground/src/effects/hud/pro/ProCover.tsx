import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { AVATAR_CONTROLS, AVATAR_DEFAULTS, ProAvatar, ProGrip, ProLabel, SANS, cl, eInOut, eOut, f2, fillCss, frameControls, frameDefaults, frameGeom, mediaControl, prog, avatarLayout, proAvatarDef, proAvatarCues, landReal, proControls, proDefaults, proTone, titleFont, usePro, type AvatarAnchor, type ProAvatarParams, type ProCommon, proMergeList } from "./libraryKit";

export interface ProCoverParams extends ProCommon, ProAvatarParams {
  line1: string;
  line2: string;
  label: string;
  note: string;
  img: string;
  /** 大块放在前面(横版左、竖版上)还是后面 */
  order: "first" | "last";
  /** 大块占多少 */
  ratio: "wide" | "half";
  titleAt: "bottom" | "top";
  imgDX?: number; imgDY?: number; imgDW?: number;
  textDX?: number; textDY?: number; textDW?: number;
}

const LAYOUTS = ["split", "band", "center"] as const;

/** 人放在哪:两块版式放在小块中央,其余放在右下 */
const anchor: AvatarAnchor = (p, s, vertical) => {
  const layout = avatarLayout(p, LAYOUTS);
  if (layout === "band" || layout === "center") return { inAt: 1.1, leave: 0.85, cx: vertical ? (layout === "band" ? s.w - 270 : s.w / 2) : s.w - 300, cy: s.h - (vertical ? (layout === "band" ? 250 : 300) : 300) };
  const flip = p.order === "last";
  const main = (vertical ? s.h : s.w) * (p.ratio === "half" ? 0.52 : vertical ? 0.66 : 0.64);
  const mid = (flip ? (vertical ? s.h : s.w) - main : (vertical ? s.h : s.w) + main) / 2;
  return { inAt: 1.3, leave: 0.85, cx: vertical ? s.w / 2 : mid, cy: vertical ? mid : s.h / 2 };
};

/**
 * 全屏封面:先立起一根色柱,再向两边展开成两块颜色,大块占满标题。
 * 版式:左右两块 / 整屏加底部色带 / 整屏居中。退场时整张封面退回画面深处,露出人。
 */
function ProCover({ params, playToken }: EffectProps<ProCoverParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-cover", LAYOUTS, playToken, proAvatarCues(params, stage, vertical, anchor));
  const { t, look, tone, material, shape, layout, v, titleK, itemK } = k;
  const out = eInOut(k.exit(0.85));
  const c = proTone(tone, look);
  const fill = fillCss(material, c.bg, c.acc);
  const full = vertical ? stage.h : stage.w;
  const cross = vertical ? stage.w : stage.h;
  const flip = params.order === "last";
  const main = layout === "split" ? Math.round(full * (params.ratio === "half" ? 0.52 : vertical ? 0.66 : 0.64)) : full;
  const side = full - main;
  const seamAt = flip ? side : main;
  const rise = eOut(prog(t, 0, 0.5));
  const open = eInOut(prog(t, 0.42, 0.85));
  const mainLen = 7 + (main - 7) * open;
  const sideLen = 7 + (side - 7) * open;
  const mainStart = flip ? seamAt : seamAt - mainLen;
  const sideStart = flip ? seamAt - sideLen : seamAt;
  const box = (start: number, len: number) =>
    vertical ? { left: 0, width: cross, top: start, height: len } : { top: 0, height: cross, left: start, width: len };
  const inner = (shift: number, len: number) =>
    vertical ? { left: 0, top: shift, width: cross, height: len } : { top: 0, left: shift, height: cross, width: len };

  const lines = proMergeList((params.line1 ?? "").split("\n").map((s) => s.trim()).filter(Boolean), 4, " ");
  const maxLen = Math.max(1, ...lines.map((l) => l.length));
  const padX = vertical ? 90 : 100;
  const topPad = vertical && !flip ? 300 : vertical ? 90 : 120;
  const titleRoom = layout === "band" ? stage.h - (vertical ? 420 + 280 + 160 : 300 + 120 + 130) : layout === "center" ? (vertical ? 760 : 560) : (vertical ? main : cross) - topPad - 200;
  const size = Math.floor(titleK * Math.min(vertical ? 220 : 236, ((vertical || layout !== "split" ? stage.w : main) - padX * 2) / maxLen, titleRoom / (lines.length * 1.14)));
  const hold = Math.max(0, t - 1);
  const m = frameGeom(params, "img", vertical ? stage.w : side);
  const g = frameGeom(params, "text", 800);
  const riseClip = vertical ? `inset(0 ${f2((1 - rise) * 50)}% 0 ${f2((1 - rise) * 50)}%)` : `inset(${f2((1 - rise) * 50)}% 0 ${f2((1 - rise) * 50)}% 0)`;
  const line2Text = params.line2 ?? "";
  const subLen = Math.max(1, line2Text.length);
  const subSize = Math.floor(itemK * (vertical ? Math.min(76, (stage.w - 180) / subLen) : Math.min(76, 760 / (subLen * 1.14))));
  const swing = v.swayDir * v.swayK;

  const titleBlock = (align: CSSProperties["textAlign"] = "left") => (
    <div style={{ transform: `translateX(${f2(hold * -3 * swing)}px)`, textAlign: align }}>
      {lines.map((line, i) => (
        <div key={i} className="pro-mask-line" style={{ font: `600 ${size}px/${f2(1.14 * v.lead)} ${titleFont(look)}` }}>
          <div style={{ transform: `translateY(${f2((1 - eOut(prog(t, 0.72 + i * 0.1 + v.delay(1), 0.8))) * 112)}%)` }}>{line}</div>
        </div>
      ))}
    </div>
  );
  const label = <ProLabel text={params.label} shape={shape} color={c.pop} ink={c.bg} tracking={v.tracking + 0.06} font={`500 ${Math.round((vertical ? 40 : 34) * itemK)}px/1.4 ${SANS}`} style={{ opacity: f2(cl((t - 0.95) / 0.5)) }} />;
  const drag = { "data-drag-x": "textDX", "data-drag-y": "textDY" };
  const textMove = { transform: `translate(${g.dx}px,${g.dy}px) scale(${f2(g.k)})` };
  const outer: CSSProperties = {
    position: "absolute", inset: 0, clipPath: riseClip, opacity: f2(1 - out * out),
    transform: `translateZ(${f2(out * -1100)}px) rotateY(${f2(out * -16)}deg) rotateX(${f2(out * 4)}deg)`,
  };
  const avatar = <ProAvatar params={params} t={k.rt} color={layout === "split" ? c.sub2 : c.acc} anchor={anchor} />;
  const shell = (body: ReactNode) => (
    <div className="hud pro-stage" data-land={landReal("1.5")} style={{ width: stage.w, height: stage.h }}>
      <div className="pro-lens" style={{ perspective: 1800 }}><div style={outer}>{body}</div></div>
      {avatar}
    </div>
  );

  if (layout === "band") {
    const bandH = Math.round((vertical ? 420 : 300) * open);
    return shell(
      <>
        <div className="pro-block" style={{ left: 0, top: 0, width: stage.w, height: stage.h, ...fill, color: c.ink }}>
          <div {...drag} style={{ position: "absolute", left: padX, right: padX, top: vertical ? 280 : 120, pointerEvents: "auto", cursor: "grab", transformOrigin: "0 0", ...textMove }}>
            {label}
            <div style={{ marginTop: 40 }}>{titleBlock()}</div>
          </div>
        </div>
        <div className="pro-block" style={{ left: 0, bottom: 0, width: stage.w, height: bandH, background: c.bg2, color: c.ink2 }}>
          <div style={{ position: "absolute", left: padX, right: params.avatarOn ? (vertical ? 500 : 560) : vertical ? padX : 560, top: 44, opacity: f2(cl((t - 1.1) / 0.5)) }}>
            <div style={{ font: `500 ${Math.round((vertical ? 56 : 50) * itemK)}px/1.3 ${titleFont(look)}` }}>{params.line2}</div>
            <div style={{ font: `400 ${Math.round((vertical ? 38 : 30) * itemK)}px/1.5 ${SANS}`, color: c.sub2, marginTop: 14 }}>{params.note}</div>
          </div>
        </div>
      </>,
    );
  }
  if (layout === "center") {
    return shell(
      <div className="pro-block" style={{ left: 0, top: 0, width: stage.w, height: stage.h, ...fill, color: c.ink }}>
        <div {...drag} style={{ position: "absolute", left: padX, right: padX, top: "50%", marginTop: vertical ? (params.avatarOn ? -680 : -420) : -330 + v.nudge, display: "flex", flexDirection: "column", alignItems: "center", gap: 34, pointerEvents: "auto", cursor: "grab", ...textMove }}>
          {label}
          {titleBlock("center")}
          <div style={{ width: `${f2(eOut(prog(t, 1, 0.8)) * 26)}%`, height: v.rule, background: c.pop }} />
          {params.line2 && <div style={{ font: `400 ${Math.round((vertical ? 50 : 44) * itemK)}px/1.4 ${SANS}`, color: c.sub, opacity: f2(cl((t - 1.15) / 0.4)), textAlign: "center" }}>{params.line2}</div>}
          {params.note && <div style={{ font: `400 ${Math.round((vertical ? 36 : 30) * itemK)}px/1.4 ${SANS}`, letterSpacing: ".1em", color: c.acc, opacity: f2(cl((t - 1.3) / 0.4)), textAlign: "center" }}>{params.note}</div>}
        </div>
      </div>,
    );
  }

  const titleTop = params.titleAt === "top";
  // 形状落在两块的接缝:圆角和切角让缝不再是一条直线
  const seamShape: CSSProperties = shape === "square" ? {} : shape === "soft"
    ? (vertical ? (flip ? { borderTopLeftRadius: 72, borderTopRightRadius: 72 } : { borderBottomLeftRadius: 72, borderBottomRightRadius: 72 }) : flip ? { borderTopLeftRadius: 72, borderBottomLeftRadius: 72 } : { borderTopRightRadius: 72, borderBottomRightRadius: 72 })
    : { clipPath: vertical ? (flip ? "polygon(0 72px,72px 0,100% 0,100% 100%,0 100%)" : "polygon(0 0,100% 0,100% 100%,72px 100%,0 calc(100% - 72px))") : flip ? "polygon(72px 0,100% 0,100% 100%,0 100%,0 72px)" : "polygon(0 0,100% 0,100% calc(100% - 72px),calc(100% - 72px) 100%,0 100%)" };
  return shell(
    <>
      {/* 另一块:竖排副标题,或放图 */}
      <div className="pro-block" style={{ ...box(sideStart, sideLen), background: c.bg2, color: c.ink2 }}>
        <div style={{ position: "absolute", overflow: "hidden", ...inner((flip ? 0 : seamAt) - sideStart, side) }}>
          {params.img ? (
            <div className="pro-cover-media" {...m.drag} style={{ width: "100%", height: "100%", transform: `translate(${m.dx}px,${m.dy}px) scale(${f2(m.k * (1.06 - Math.min(hold, 12) * 0.004))})` }}>
              <MediaImg className="pro-media" src={params.img} tStart={params.__start ?? 0} />
              <ProGrip p="img" />
            </div>
          ) : params.avatarOn ? null : (
            <div style={{ position: "absolute", inset: 0, transform: vertical ? `translateX(${f2(hold * 2)}px)` : `translateY(${f2(hold * 2)}px)` }}>
              <div
                className="pro-mask-line"
                style={
                  vertical
                    ? { position: "absolute", left: 90, top: flip ? 200 : 96, font: `500 ${subSize}px/1.3 ${titleFont(look)}` }
                    : { position: "absolute", right: 150, top: 120, writingMode: "vertical-rl", font: `500 ${subSize}px/1.3 ${titleFont(look)}`, letterSpacing: ".14em" }
                }
              >
                <div style={{ transform: `translateY(${f2((1 - eOut(prog(t, 1, 0.8))) * -110)}%)` }}>{line2Text}</div>
              </div>
              <div
                style={{
                  position: "absolute", font: `400 ${Math.round((vertical ? 40 : 32) * itemK)}px/1.5 ${SANS}`, color: c.sub2, letterSpacing: ".08em", opacity: f2(cl((t - 1.35) / 0.4)),
                  ...(vertical ? { left: 90, bottom: flip ? 60 : 110 } : { right: 150, bottom: 110, textAlign: "right" as const }),
                }}
              >
                {params.note}
              </div>
            </div>
          )}
        </div>
      </div>
      {/* 大块:标题。压在另一块上面,接缝的形状才露得出来 */}
      <div className="pro-block" style={{ ...box(mainStart, mainLen), ...fill, ...seamShape, color: c.ink }}>
        <div style={{ position: "absolute", ...inner((flip ? seamAt : 0) - mainStart, main) }}>
          <div
            {...drag}
            style={{
              position: "absolute", left: padX, right: padX, top: topPad, bottom: vertical ? 90 : 120,
              display: "flex", flexDirection: "column", justifyContent: "space-between", pointerEvents: "auto", cursor: "grab", transformOrigin: "0 100%", ...textMove,
            }}
          >
            {titleTop ? titleBlock() : label}
            <div>
              {titleTop ? label : titleBlock()}
              {!titleTop && (params.img || params.avatarOn) && line2Text && <div style={{ font: `400 ${Math.round((vertical ? 40 : 34) * itemK)}px/1.4 ${SANS}`, color: c.sub, marginTop: 26, opacity: f2(cl((t - 1.2) / 0.4)) }}>{line2Text}</div>}
            </div>
          </div>
        </div>
      </div>
    </>,
  );
}

export const proCoverDef: EffectDef<ProCoverParams> = {
  id: "pro-cover",
  fn: "opening-title",
  addedAt: "2026-11-01",
  name: "ProCover",
  description: "全屏封面 · 一根色柱展开成两块颜色,大块占满标题,另一块竖排副标题或放图",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  selfExit: true,
  ...proAvatarDef(anchor),
  demo: { label: "栏目名称", line2: "这里写一句副标题", note: "你的名字" },
  defaults: {
    line1: "签字之前\n先看懂\n这三件事",
    line2: "",
    label: "",
    note: "",
    img: "",
    order: "first",
    ratio: "wide",
    titleAt: "bottom",
    ...proDefaults("tone"),
    ...frameDefaults("img", "text"),
    ...AVATAR_DEFAULTS,
  },
  controls: [
    ...proControls("tone", [{ label: "左右两块颜色", value: "split" }, { label: "整屏加底部色带", value: "band" }, { label: "整屏居中", value: "center" }]),
    { key: "order", label: "两块版式 · 大块在哪边", type: "select", options: [{ label: "左 / 上", value: "first" }, { label: "右 / 下", value: "last" }] },
    { key: "ratio", label: "两块版式 · 比例", type: "select", options: [{ label: "大块更大", value: "wide" }, { label: "接近对半", value: "half" }] },
    { key: "titleAt", label: "两块版式 · 标题靠哪", type: "select", options: [{ label: "靠下", value: "bottom" }, { label: "靠上", value: "top" }] },
    { key: "label", label: "小标题", type: "text" },
    { key: "line1", label: "大标题(手动换行,最多 4 行)", type: "textarea", rows: 3 },
    { key: "line2", label: "副标题", type: "text" },
    { key: "note", label: "署名小字", type: "text" },
    ...frameControls("text", "标题块"),
    mediaControl("img", "封面图(可空,放了就占另一块)"),
    ...frameControls("img", "封面图"),
    ...AVATAR_CONTROLS,
  ],
  Component: ProCover,
};

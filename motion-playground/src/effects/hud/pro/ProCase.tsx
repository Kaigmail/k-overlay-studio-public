import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import {
  AVATAR_CONTROLS, AVATAR_DEFAULTS, NUM, ProAvatar, ProLabel, SANS, avatarLayout, cl, eInOut, eOut, eSoft, f2, fillCss, frameControls, frameDefaults, frameGeom, prog, proAvatarDef, proAvatarCues, landReal, proControls, proDefaults, proEven, proEvenPx, proFit, proFitArea, proFlow, proItems, proNoTail, proTone, titleFont, usePro,
  type AvatarAnchor, type ProAvatarParams, type ProCommon,
} from "./libraryKit";

export interface ProCaseParams extends ProCommon, ProAvatarParams {
  /** 约定内容:每段 小标题,内容;标题、来源小字 */
  items: string;
  title: string;
  note: string;
  /** 这张卡自己的:每段几秒 */
  stepSec: number;
  textDX?: number; textDY?: number; textDW?: number;
}

const LAYOUTS = ["fold", "rows", "accordion"] as const;
const COVER_W = 470, COVER_H = 590;

/** 人放在哪:折页放在封面栏下半,横折放在右下,手风琴放在右下角 */
const anchor: AvatarAnchor = (p, s, vertical) => {
  const layout = avatarLayout(p, LAYOUTS);
  if (layout === "fold") return { inAt: 1, leave: 0.85, cx: vertical ? s.w - 255 : COVER_W / 2, cy: vertical ? 345 : s.h - 280 };
  if (layout === "rows") return { inAt: 1, leave: 0.85, cx: vertical ? s.w / 2 : s.w - 280, cy: vertical ? s.h - 330 : s.h - 280 };
  return { inAt: 1, leave: 0.85, cx: vertical ? s.w - 280 : s.w - 290, cy: vertical ? s.h - 340 : s.h - 280 };
};

/**
 * 三段展开:案情、争议、结果像折页依次打开。盖整屏,可接小头像。
 * 版式:封面栏加几扇绕边翻开的竖页 / 几条横幅一条接一条往下折开 / 手风琴,当前这段撑开,别的收成窄条。
 * 退场时页先合上,整张再收回接缝。
 */
function ProCase({ params, playToken }: EffectProps<ProCaseParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-case", LAYOUTS, playToken, proAvatarCues(params, stage, vertical, anchor));
  const { t, look, tone, material, shape, layout, v, titleK, itemK } = k;
  const out = eInOut(k.exit(0.85));
  const c = proTone(tone, look);
  const fill = fillCss(material, c.bg, c.acc);
  const font = titleFont(look);
  const sub = (px: number) => Math.round(px * itemK);
  const rows = proItems(params.items, 5).map(([name, ...rest]) => ({ name, desc: rest.filter(Boolean).join("，") }));
  const n = Math.max(1, rows.length);
  const D = typeof params.__end === "number" ? Math.max(1, params.__end - (params.__start ?? 0)) : Infinity;
  const gap = Number(params.stepSec) > 0 ? Number(params.stepSec) : Number.isFinite(D) ? Math.max(0.9, (D - 2.6) / n) : 1.8;
  const when = rows.map((_, i) => 1 + i * gap + v.delay(i));
  const g = frameGeom(params, "text", 800);
  const textMove: CSSProperties = { transform: `translate(${g.dx}px,${g.dy}px) scale(${f2(g.k)})`, transformOrigin: "0 0" };
  const hasAvatar = params.avatarOn === true;
  const avatar = <ProAvatar params={params} t={k.rt} color={layout === "fold" ? c.sub2 : c.acc} anchor={anchor} />;
  const open = eInOut(prog(t, 0, 0.85));
  const leafE = (i: number) => eSoft(prog(t, when[i], 0.85)) * (1 - out);
  const leafOn = (i: number) => cl((t - when[i]) / 0.12) * cl((1 - out) * 6);
  const current = rows.reduce((cur, _, i) => (t >= when[i] ? i : cur), 0);
  const shade = (e: number) => <div style={{ position: "absolute", inset: 0, background: "#000", opacity: f2((1 - cl(e)) * 0.4), pointerEvents: "none" }} />;
  const seam = layout === "fold" ? (vertical ? COVER_H : COVER_W) : vertical ? 0 : 0;
  const full = vertical ? stage.h : stage.w;
  const clip = (() => {
    const e = open * (1 - out);
    const a0 = f2((1 - e) * seam), b0 = f2((1 - e) * (full - seam));
    return vertical ? `inset(${a0}px 0 ${b0}px 0)` : `inset(0 ${b0}px 0 ${a0}px)`;
  })();
  const shell = (body: ReactNode) => (
    <div className="hud pro-stage" data-land={landReal(f2((when[n - 1] ?? 1) + 0.8))} style={{ width: stage.w, height: stage.h }}>
      <div className="pro-lens" style={{ perspective: 1800 }}>
        <div style={{ position: "absolute", inset: 0, clipPath: clip, perspective: 1600, perspectiveOrigin: "50% 50%", transform: `translateZ(${f2(out * -500)}px)`, ...fill, color: c.ink }}>{body}</div>
      </div>
      {avatar}
    </div>
  );
  const drag = { "data-drag-x": "textDX", "data-drag-y": "textDY" };
  const numNode = (i: number, px: number, style?: CSSProperties) => <div style={{ font: `400 ${px}px/1 ${NUM}`, fontVariantNumeric: "lining-nums", color: c.pop, ...style }}>{i + 1}</div>;
  const nameNode = (name: string, room: number, px: number, maxLines = 2) => {
    const fn = proNoTail(proFlow(name, room - Math.round(px * titleK), Math.round(px * titleK), maxLines, { strip: false, min: 0.45 }), name, room);
    return <div style={{ font: `600 ${fn.px}px/1.24 ${font}` }}>{fn.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>;
  };
  const descNode = (desc: string, room: number, maxH: number, px: number) => {
    if (!desc) return null;
    const p = proFitArea(desc, sub(px), room, maxH, 1.55, 0.5);
    const fd = proFlow(desc, room - p, p, Math.max(1, Math.floor(maxH / (p * 1.55))), { strip: false, min: 0.8 });
    const dl = proNoTail(fd, desc, room - fd.px).lines;
    return <div style={{ font: `400 ${fd.px}px/1.55 ${SANS}`, color: c.sub, marginTop: 16 }}>{dl.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>;
  };
  const noteNode = (room: number, color: string, style: CSSProperties) => params.note && (
    <div style={{ position: "absolute", font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), room, 0.5)}px/1.4 ${SANS}`, color, whiteSpace: "nowrap", opacity: f2(cl((t - 1.2) / 0.4)), ...style }}>{params.note}</div>
  );
  const titleLabel = (room: number, style: CSSProperties) => params.title && (
    <ProLabel text={params.title} shape={shape} color={c.acc} ink={c.bg} tracking={v.tracking} font={`500 ${proFit(params.title, Math.round((vertical ? 34 : 28) * titleK), room, 0.5)}px ${SANS}`} style={{ position: "absolute", opacity: f2(cl((t - 0.7) / 0.4)), ...style }} />
  );

  if (layout === "rows") {
    // 横幅:每条从上一条的下边折下来
    const top = params.title ? (vertical ? 270 : 130) : vertical ? 190 : 60;
    const bottom = vertical ? (hasAvatar ? stage.h - 590 : stage.h - 240) : stage.h - 60;
    const h = (bottom - top) / n;
    const padX = vertical ? 80 : 110;
    const room = stage.w - padX * 2 - (vertical ? 130 : hasAvatar ? 680 : 240);
    return shell(
      <>
        {titleLabel(stage.w - 200, { left: padX, top: vertical ? 180 : 54 })}
        {noteNode(stage.w - 2 * padX, c.sub, vertical ? { left: padX, top: bottom + 18 } : { right: padX, top: 56 })}
        {rows.map((r, i) => {
          const e = leafE(i);
          return (
            <div key={i} style={{ position: "absolute", left: 0, right: 0, top: top + i * h, height: h, opacity: f2(leafOn(i)), background: i % 2 ? `color-mix(in srgb,${c.bg} 90%,${c.ink})` : `color-mix(in srgb,${c.bg} 95%,${c.ink})`, boxShadow: `inset 0 2px 0 ${c.acc}`, transformOrigin: "50% 0%", transform: `rotateX(${f2((1 - e) * -88)}deg)`, overflow: "hidden" }}>
              {shade(e)}
              <div {...drag} style={{ position: "absolute", left: padX, top: 0, height: h, display: "flex", alignItems: "center", gap: vertical ? 36 : 56, pointerEvents: "auto", cursor: "grab", ...textMove }}>
                {numNode(i, Math.min(Math.round(h * 0.62), vertical ? 150 : 170), { minWidth: vertical ? 90 : 120 })}
                <div>
                  {nameNode(r.name, room, vertical ? 68 : 72)}
                  {descNode(r.desc, room, Math.max(50, h - (vertical ? 130 : 120)), vertical ? 40 : 42)}
                </div>
              </div>
            </div>
          );
        })}
      </>,
    );
  }

  if (layout === "accordion") {
    // 手风琴:当前这段撑开,其余收成窄条,窄条上竖着写小标题
    const strip = n > 1 ? (vertical ? 118 : 150) : 0;
    const bigLen = full - strip * (n - 1);
    let f = 0;
    for (let i = 1; i < n; i++) f += eInOut(prog(t, when[i] - 0.1, 0.7));
    const sizes = rows.map((_, i) => strip + (bigLen - strip) * cl(1 - Math.abs(i - f)));
    let pos = 0;
    const firstIn = eOut(prog(t, 0.8, 0.5));
    return shell(
      <>
        {rows.map((r, i) => {
          const len = sizes[i];
          const at = pos;
          pos += len;
          const on = cl(1 - Math.abs(i - f) * 1.8);
          const box: CSSProperties = vertical ? { left: 0, right: 0, top: at, height: len } : { top: 0, bottom: 0, left: at, width: len };
          const room = vertical ? stage.w - 180 : Math.min(bigLen - 200, hasAvatar ? 920 : 1180);
          const areaH = vertical ? (hasAvatar ? 640 : 880) : hasAvatar ? 400 : 560;
          return (
            <div key={i} style={{ position: "absolute", ...box, overflow: "hidden", background: i === Math.round(f) ? c.bg : `color-mix(in srgb,${c.bg} ${i % 2 ? 90 : 94}%,${c.ink})`, boxShadow: vertical ? `inset 0 2px 0 ${c.acc}` : `inset 2px 0 0 ${c.acc}` }}>
              {/* 收起时的窄条 */}
              <div style={{ position: "absolute", ...(vertical ? { left: 80, top: 0, height: strip, display: "flex", alignItems: "center", gap: 26 } : { left: 0, width: strip, top: 170, display: "flex", flexDirection: "column", alignItems: "center", gap: 26 }), opacity: f2((1 - on) * firstIn) }}>
                {numNode(i, vertical ? 56 : 62)}
                <div style={{ font: `500 ${vertical ? proFit(r.name, Math.round(38 * titleK), hasAvatar ? 440 : 780, 0.5) : proFit(r.name, Math.round(40 * titleK), 620, 0.45)}px/1.2 ${font}`, whiteSpace: "nowrap", ...(vertical ? {} : { writingMode: "vertical-rl", letterSpacing: ".08em" }) }}>{r.name}</div>
              </div>
              {/* 撑开时的正文 */}
              <div {...drag} style={{ position: "absolute", left: vertical ? 90 : 100, top: vertical ? (i === 0 ? 190 : 80) : 130, width: room, opacity: f2(on * firstIn), pointerEvents: "auto", cursor: "grab", ...textMove }}>
                {titleLabel(room, { position: "relative", marginBottom: 34 })}
                {numNode(i, vertical ? 240 : 270, { marginBottom: 26 })}
                {nameNode(r.name, room, vertical ? 110 : 120, 2)}
                {descNode(r.desc, room, areaH - 160, vertical ? 52 : 56)}
                {noteNode(room, c.sub, { position: "relative", marginTop: 26 })}
              </div>
            </div>
          );
        })}
      </>,
    );
  }

  // 默认:折页。封面栏固定,后面几扇页一扇接一扇绕边翻开
  const coverLen = vertical ? COVER_H : COVER_W;
  const leafLen = (full - coverLen) / n;
  const pad = vertical ? 80 : 44;
  const titleRoom = vertical ? (hasAvatar ? 430 : stage.w - 180) : COVER_W - 90;
  const tPx = proEvenPx(params.title || "", titleRoom, Math.round((vertical ? 84 : 76) * titleK), 4, 0.45);
  const tLines = params.title ? proEven(params.title, titleRoom, tPx) : [];
  return shell(
    <>
      <div style={{ position: "absolute", background: c.bg2, color: c.ink2, ...(vertical ? { left: 0, right: 0, top: 0, height: coverLen } : { left: 0, top: 0, bottom: 0, width: coverLen }) }}>
        <div {...drag} style={{ position: "absolute", left: vertical ? 90 : 50, top: vertical ? 200 : 90, width: titleRoom, pointerEvents: "auto", cursor: "grab", ...textMove }}>
          <div style={{ font: `600 ${tPx}px/1.22 ${font}` }}>
            {tLines.map((l, j) => <div key={j} className="pro-mask-line"><div style={{ transform: `translateY(${f2((1 - eOut(prog(t, 0.55 + j * 0.1, 0.6))) * 104)}%)` }}>{l}</div></div>)}
          </div>
          {params.note && <div style={{ font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), titleRoom, 0.5)}px/1.5 ${SANS}`, color: c.sub2, marginTop: 20, whiteSpace: "nowrap", opacity: f2(cl((t - 0.9) / 0.4)) }}>{params.note}</div>}
        </div>
        {!hasAvatar && (
          <div style={{ position: "absolute", ...(vertical ? { right: 80, bottom: 40 } : { left: 50, bottom: 70 }), font: `400 ${vertical ? 170 : 240}px/1 ${NUM}`, fontVariantNumeric: "lining-nums", color: c.sub2, opacity: f2(cl((t - 0.8) / 0.4)) }}>{current + 1}<span style={{ fontSize: ".3em", marginLeft: ".2em" }}>/ {n}</span></div>
        )}
      </div>
      {rows.map((r, i) => {
        const e = leafE(i);
        const at = coverLen + i * leafLen;
        const box: CSSProperties = vertical ? { left: 0, right: 0, top: at, height: leafLen } : { top: 0, bottom: 0, left: at, width: leafLen };
        const room = (vertical ? stage.w : leafLen) - pad * 2 - (vertical ? 130 : 0);
        const dim = i < current ? 0.72 : 1;
        return (
          <div key={i} style={{ position: "absolute", ...box, opacity: f2(leafOn(i)), background: i % 2 ? `color-mix(in srgb,${c.bg} 90%,${c.ink})` : `color-mix(in srgb,${c.bg} 96%,${c.ink})`, boxShadow: vertical ? `inset 0 2px 0 ${c.acc}` : `inset 2px 0 0 ${c.acc}`, transformOrigin: vertical ? "50% 0%" : "0% 50%", transform: vertical ? `rotateX(${f2((1 - e) * -88)}deg)` : `rotateY(${f2((1 - e) * 88)}deg)`, overflow: "hidden" }}>
            {shade(e)}
            {vertical ? (
              <div {...drag} style={{ position: "absolute", left: pad, top: 0, height: leafLen, display: "flex", alignItems: "center", gap: 36, opacity: f2(dim), pointerEvents: "auto", cursor: "grab", ...textMove }}>
                {numNode(i, Math.min(150, Math.round(leafLen * 0.5)), { minWidth: 90 })}
                <div>
                  {nameNode(r.name, room, 68)}
                  {descNode(r.desc, room, Math.max(50, leafLen - (r.name.length * 68 > room ? 200 : 130)), 42)}
                </div>
              </div>
            ) : (
              <div {...drag} style={{ position: "absolute", left: pad, top: 120, width: room, opacity: f2(dim), pointerEvents: "auto", cursor: "grab", ...textMove }}>
                {numNode(i, 230, { marginBottom: 70 })}
                {nameNode(r.name, room, Math.min(84, room / 3), 3)}
                {descNode(r.desc, room, 420, n > 3 ? 34 : 42)}
              </div>
            )}
          </div>
        );
      })}
    </>,
  );
}

export const proCaseDef: EffectDef<ProCaseParams> = {
  id: "pro-case",
  fn: "points",
  addedAt: "2026-11-01",
  name: "ProCase",
  description: "三段展开 · 案情、争议、结果像折页依次打开,盖整屏可接小头像;可做竖页翻开、横幅折下、手风琴",
  tags: ["逐条落位", "3D 浮屏"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  selfExit: true,
  ...proAvatarDef(anchor),
  demo: { title: "一个案例（示例）", note: "示例内容，请换成你的真实案例" },
  defaults: {
    items: "案情,一方没有按约定时间付款|争议,另一方能不能据此解除合同|结果,双方协商后继续履行",
    title: "",
    note: "",
    stepSec: 0,
    ...proDefaults("tone"),
    ...frameDefaults("text"),
    ...AVATAR_DEFAULTS,
  },
  controls: [
    ...proControls("tone", [{ label: "竖页依次翻开", value: "fold" }, { label: "横幅一条条折下", value: "rows" }, { label: "手风琴", value: "accordion" }]),
    { key: "items", label: "每段(小标题,内容 用 | 隔开,最多 5 段)", type: "textarea", rows: 4 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "来源小字(可空)", type: "text" },
    { key: "stepSec", label: "每段几秒(0 = 按卡长平均分)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    ...frameControls("text", "文字块"),
    ...AVATAR_CONTROLS,
  ],
  Component: ProCase,
};

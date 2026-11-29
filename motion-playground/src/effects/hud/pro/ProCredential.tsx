// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProField, ProGrip, ProPlate, SANS, SIDE_CONTROL, bandWash, cl, eInOut, eOut, eSoft, f2, frameControls, frameDefaults, frameGeom, mediaControl, prog, proControls, proDefaults, proEven, proEvenPx, proFit, proItems, proPalette, spotWash, titleFont, useMediaRatio, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProCredentialParams extends ProCommon {
  side: ProSide;
  /** 约定内容:姓名、头衔、机构、头像 */
  name: string;
  role: string;
  org: string;
  img: string;
  /** 这张卡自己的:资历,每行一条;每条几秒 */
  items: string;
  stepSec: number;
  imgDX?: number; imgDY?: number; imgDW?: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["lift", "page", "strip"] as const;

/**
 * 身份页:头像加资历逐行,像一页简介。不画证件样式。
 * 版式:姓名压在底下,资历一条条从姓名上方顶起来,像电梯往上走 / 一页纸绕边展开 / 通栏,姓名在头,资历一栏栏升起。
 */
function ProCredential({ params, playToken }: EffectProps<ProCredentialParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-credential", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const left = (params.side ?? "right") === "left" && !vertical;
  const sub = (px: number) => Math.round(px * itemK);
  const font = titleFont(look);
  const name = String(params.name ?? "");
  const under = [params.role, params.org].filter(Boolean).join("  ·  ");
  const rows = proItems(params.items, 6).map((r) => r.filter(Boolean).join("，"));
  const n = rows.length;
  const D = typeof params.__end === "number" ? Math.max(1, params.__end - (params.__start ?? 0)) : Infinity;
  const gap = Number(params.stepSec) > 0 ? Number(params.stepSec) : Number.isFinite(D) ? Math.min(1.1, Math.max(0.36, (D - 2.6) / Math.max(1, n))) : 0.55;
  const when = rows.map((_, i) => 1 + i * gap + v.delay(i));
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const media = useMediaRatio(params.img);
  const ig = frameGeom(params, "img", 240);
  const land = f2((when[n - 1] ?? 1) + 0.6);
  const plateAt = (box: CSSProperties) => carrier === "plate" && (
    <div style={{ position: "absolute", transformStyle: "preserve-3d", ...box }}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>
  );
  const photo = (w: number, maxH: number, at: number, style: CSSProperties) => {
    if (!params.img) return null;
    const h = Math.min(maxH, Math.round(w * (media.ratio ?? 1.25)));
    const e = eOut(prog(t, at, 0.7));
    return (
      <div {...ig.drag} {...media.bind} style={{ position: "absolute", width: w, height: h, overflow: "hidden", cursor: "grab", pointerEvents: "auto", opacity: f2(cl((t - at) / 0.25)), clipPath: `inset(${f2((1 - e) * 100)}% 0 0 0)`, transformOrigin: "0 0", transform: `translate(${ig.dx}px,${ig.dy}px) scale(${f2(ig.k)})`, ...style }}>
        <MediaImg className="pro-media" src={params.img} tStart={params.__start ?? 0} />
        <ProGrip p="img" />
      </div>
    );
  };

  if (layout === "page") {
    // 一页纸从靠边那条边翻开,停在微微斜的角度
    const W = vertical ? 920 : 570;
    const maxH = vertical ? 700 : 860;
    const x = vertical ? 80 : left ? 60 : stage.w - 60 - W;
    const pad = vertical ? 50 : 44;
    const room = W - pad * 2;
    const e = eSoft(prog(t, 0.1 + v.delay(0), 0.9));
    const hingeL = left || vertical;
    const rest = vertical ? 0 : hingeL ? 12 : -12;
    const ang = (1 - e) * (hingeL ? 82 : -82) + rest + sway * (vertical ? 0.4 : 1.6) + out * (hingeL ? 70 : -70);
    const paper = carrier === "fog" ? "rgba(255,255,255,.78)" : carrier === "plate" ? "transparent" : `color-mix(in srgb,${c.solid} 86%,transparent)`;
    const imgW = params.img ? (vertical ? 210 : 190) : 0;
    const nameRoom = room - (imgW ? imgW + 28 : 0);
    const nameLinesPx = proEvenPx(name, nameRoom, Math.round((vertical ? 92 : 80) * titleK), 2, 0.45);
    const nameLines = proEven(name, nameRoom, nameLinesPx);
    const headH = Math.max(imgW ? imgW * 1.25 : 0, nameLines.length * nameLinesPx * 1.22 + (under ? 60 : 0));
    const rowH = Math.min(vertical ? 88 : 84, (maxH - pad * 2 - headH - 36) / Math.max(1, n));
    // 纸的高度跟内容走,条数少时不留一大片空白
    const H = Math.min(maxH, pad * 2 + headH + 40 + n * rowH);
    const y = vertical ? 175 : Math.round((stage.h - H) / 2);
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" || carrier === "fog" ? "none" : vertical ? bandWash(c.wash, a * 0.5, true) : spotWash(c.wash, a * 0.5, hingeL ? 0 : 100, 50, 38, 80)} perspective={1500} origin={`${hingeL ? 10 : 90}% 50%`}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: x, top: y, width: W, height: H, color: c.ink, transformStyle: "preserve-3d", opacity: f2(cl((t - 0.1) / 0.2) * (1 - out)), transformOrigin: `${hingeL ? 0 : 100}% 50%`, transform: `rotateY(${f2(ang)}deg)` }}>
          {carrier === "plate" ? <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /> : <div style={{ position: "absolute", inset: 0, background: paper, boxShadow: `inset 0 0 0 1.5px ${c.line}, ${hingeL ? 18 : -18}px 26px 60px rgba(0,0,0,.3)` }} />}
          <div style={{ position: "absolute", left: pad, right: pad, top: pad, transform: "translateZ(14px)" }}>
            <div style={{ position: "relative", minHeight: headH, paddingLeft: imgW ? imgW + 28 : 0 }}>
              {photo(imgW, imgW * 1.25, 0.45, { left: 0, top: 0 })}
              {nameLines.map((l, i) => <div key={i} className="pro-mask-line" style={{ font: `600 ${nameLinesPx}px/1.22 ${font}` }}><div style={{ transform: `translateY(${f2((1 - eOut(prog(t, 0.45 + i * 0.1, 0.6))) * 104)}%)` }}>{l}</div></div>)}
              {under && <div style={{ font: `400 ${proFit(under, sub(vertical ? 34 : 28), nameRoom, 0.55)}px/1.6 ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(cl((t - 0.8) / 0.4)) }}>{under}</div>}
            </div>
            <div style={{ height: 2, background: c.pop, marginTop: 22, marginBottom: 14, width: `${f2(eOut(prog(t, 0.75, 0.6)) * 100)}%` }} />
            {rows.map((text, i) => {
              const r = eOut(prog(t, when[i], 0.5));
              return (
                <div key={i} style={{ height: rowH, display: "flex", alignItems: "center", borderBottom: `1.5px solid ${c.line}`, opacity: f2(cl((t - when[i]) / 0.2)), transform: `translateX(${f2((1 - r) * 40 * (hingeL ? -1 : 1))}px)` }}>
                  <span style={{ font: `400 ${proFit(text, sub(vertical ? 38 : 32), room, 0.5)}px ${SANS}`, whiteSpace: "nowrap" }}>{text}</span>
                </div>
              );
            })}
          </div>
        </div>
      </ProField>
    );
  }

  if (layout === "strip") {
    // 通栏:姓名在头,一根长线向外走,资历一栏栏从线下升起
    const x0 = vertical ? 90 : 110;
    const W = stage.w - x0 * 2;
    const imgW = params.img ? (vertical ? 190 : 150) : 0;
    const headW = vertical ? W - (imgW ? imgW + 24 : 0) : Math.min(520, 150 + name.length * 80);
    const namePx = proFit(name, Math.round((vertical ? 110 : 84) * titleK), headW - 20, 0.45);
    const top = vertical ? 200 : 770;
    const lineY = top + namePx * 1.24 + (under ? (vertical ? 56 : 44) : 6);
    const colsX = vertical ? x0 : x0 + (imgW ? imgW + 24 : 0) + headW + 40;
    const colsW = stage.w - colsX - x0;
    const colW = colsW / Math.max(1, n);
    const go = eInOut(prog(t, 0.5 + v.delay(1), 0.9));
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? "none" : bandWash(c.wash, a, vertical)} perspective={1600} origin={vertical ? "50% 20%" : "50% 80%"}>
        {plateAt(vertical ? { left: 60, right: 60, top: 170, height: 720 } : { left: 60, right: 60, top: 740, height: 300 })}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, transformStyle: "preserve-3d", transformOrigin: "50% 100%", opacity: f2(1 - out), transform: `translateY(${f2(out * (vertical ? -70 : 70))}px) rotateX(${f2(vertical ? 0 : 5 + sway)}deg) rotateY(${f2(sway * 0.8)}deg) translateZ(${f2((1 - a) * -180)}px)` }}>
          {photo(imgW, imgW * (vertical ? 1.2 : 1.4), 0.3, vertical ? { right: x0, top } : { left: x0, top: top - 6 })}
          <div style={{ position: "absolute", left: vertical ? x0 : x0 + (imgW ? imgW + 24 : 0), top, width: headW }}>
            <div className="pro-mask-line" style={{ font: `600 ${namePx}px/1.24 ${font}` }}><div style={{ transform: `translateY(${f2((1 - eOut(prog(t, 0.2, 0.6))) * 104)}%)` }}>{name}</div></div>
            {under && <div style={{ font: `400 ${proFit(under, sub(vertical ? 34 : 28), headW, 0.5)}px/1.5 ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(cl((t - 0.6) / 0.4)) }}>{under}</div>}
          </div>
          {vertical ? (
            <div style={{ position: "absolute", left: x0, width: W, top: lineY + (params.img ? Math.max(0, imgW * 1.2 - (lineY - top)) : 0) + 14 }}>
              <div style={{ height: 2, width: `${f2(go * 100)}%`, background: c.pop }} />
              {rows.map((text, i) => {
                const e = eOut(prog(t, when[i], 0.5));
                return <div key={i} className="pro-mask-line" style={{ font: `400 ${proFit(text, sub(38), W, 0.5)}px/1.75 ${SANS}`, borderBottom: `1.5px solid ${c.line}` }}><div style={{ transform: `translateY(${f2((1 - e) * 104)}%)` }}>{text}</div></div>;
              })}
            </div>
          ) : (
            <>
              <div style={{ position: "absolute", left: colsX, top: top + 4, width: 2, height: 0 }} />
              {rows.map((text, i) => {
                const e = eOut(prog(t, when[i], 0.55));
                const px = proEvenPx(text, colW - 34, sub(32), 4, 0.5);
                const ls = proEven(text, colW - 34, px);
                return (
                  <div key={i} style={{ position: "absolute", left: colsX + i * colW, width: colW, top: top + 4, height: 240, borderLeft: `2px solid ${c.line}`, paddingLeft: 18, boxSizing: "border-box", overflow: "hidden" }}>
                    <div style={{ font: `400 ${px}px/1.4 ${SANS}`, transform: `translateY(${f2((1 - e) * 240)}px)` }}>{ls.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </ProField>
    );
  }

  // 默认:电梯。姓名压在最下面,资历一条条从姓名上方顶起来,旧的被推上去、慢慢淡一点;边上一根轨道跟着长
  const room = vertical ? 800 : 540;
  const railX = vertical ? 70 : left ? 60 : stage.w - 60;
  const dirIn = vertical || left ? 1 : -1;
  const namePx = proFit(name, Math.round((vertical ? 128 : 112) * titleK), room, 0.42);
  const underPx = proFit(under, sub(vertical ? 36 : 30), room, 0.5);
  const bottom = vertical ? 870 : 985;
  const underH = under ? underPx * 1.6 : 0;
  const nameTop = bottom - underH - namePx * 1.22;
  const rowH = Math.round((vertical ? 76 : 70) * Math.max(1, itemK));
  const flown = rows.reduce((sum, _, i) => sum + eSoft(prog(t, when[i], 0.5)), 0);
  const base = nameTop - 16;
  const stackTop = base - flown * rowH;
  const nameIn = eOut(prog(t, 0.2 + v.delay(0), 0.7));
  const railIn = eOut(prog(t, 0.1, 0.7));
  const imgW = vertical ? 230 : 190;
  const imgMax = Math.max(120, stackTop - (vertical ? 180 : 90) - 18);
  const align: CSSProperties["textAlign"] = dirIn > 0 ? "left" : "right";
  const textPos: CSSProperties = dirIn > 0 ? { left: railX + 26 } : { right: stage.w - railX + 26 };
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? "none" : vertical ? bandWash(c.wash, a, true) : spotWash(c.wash, a, left ? 0 : 100, 72, 37, 72)} perspective={1400} origin={`${left || vertical ? 12 : 88}% 80%`}>
      {plateAt(vertical ? { left: 50, right: 50, top: 170, height: 720 } : left ? { left: 30, width: 640, top: 70, height: 960 } : { right: 30, width: 640, top: 70, height: 960 })}
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, transformStyle: "preserve-3d", opacity: f2(1 - out), transformOrigin: `${dirIn > 0 ? 0 : 100}% 80%`, transform: `rotateY(${f2((vertical ? 0 : dirIn > 0 ? 10 : -10) + sway * (vertical ? 0.6 : 1.8))}deg) translateY(${f2(out * 80)}px) translateZ(${f2(out * -260)}px)` }}>
        {/* 轨道:从底往上长到最上面那条 */}
        <div style={{ position: "absolute", left: railX - 1.5, width: 3, top: bottom - (bottom - stackTop + 10) * railIn, height: (bottom - stackTop + 10) * railIn, background: c.pop }} />
        {photo(imgW, imgMax, (when[n - 1] ?? 0.6) + 0.1, { ...textPos, top: stackTop - 18 - Math.min(imgMax, Math.round(imgW * (media.ratio ?? 1.25))) })}
        {rows.map((text, i) => {
          const arrive = eSoft(prog(t, when[i], 0.5));
          const later = rows.reduce((s, _, j) => (j > i ? s + eSoft(prog(t, when[j], 0.5)) : s), 0);
          const y = base - rowH * (arrive + later);
          const px = proFit(text, sub(vertical ? 42 : 36), room, 0.5);
          return (
            <div key={i} style={{ position: "absolute", ...textPos, width: room, top: y, height: rowH, display: "flex", alignItems: "center", justifyContent: dirIn > 0 ? "flex-start" : "flex-end", opacity: f2(cl((t - when[i]) / 0.18) * (1 - later * 0.09)) }}>
              <span style={{ font: `400 ${px}px ${SANS}`, whiteSpace: "nowrap" }}>{text}</span>
              <span style={{ position: "absolute", top: "50%", width: 16, height: 2, background: c.acc, ...(dirIn > 0 ? { left: -26 } : { right: -26 }) }} />
            </div>
          );
        })}
        {/* 姓名盖在升上去的条目起点上,条目是从它后面顶出来的 */}
        <div style={{ position: "absolute", ...textPos, width: room, top: nameTop, textAlign: align, transform: `translateZ(${f2((1 - nameIn) * -300 + 30)}px)`, opacity: f2(cl((t - 0.2) / 0.3)) }}>
          <div style={{ font: `600 ${namePx}px/1.22 ${font}`, whiteSpace: "nowrap" }}>{name}</div>
          {under && <div style={{ font: `400 ${underPx}px/1.6 ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(cl((t - 0.7) / 0.4)) }}>{under}</div>}
        </div>
      </div>
    </ProField>
  );
}

export const proCredentialDef: EffectDef<ProCredentialParams> = {
  id: "pro-credential",
  fn: "person",
  addedAt: "2026-11-01",
  name: "ProCredential",
  description: "身份页 · 头像加资历逐行,像一页简介;可做资历从姓名上方顶起、一页纸翻开、通栏一栏栏升起",
  tags: ["逐条落位", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { role: "执业律师", org: "某某律师事务所", items: "从业十年（示例）|专注合同与房产纠纷|某某协会成员（示例）" },
  defaults: {
    side: "right",
    name: "张明远",
    role: "",
    org: "",
    img: "",
    items: "",
    stepSec: 0,
    ...proDefaults("carrier"),
    ...frameDefaults("img"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "资历从姓名上方顶起", value: "lift" }, { label: "一页纸翻开", value: "page" }, { label: "通栏一栏栏升起", value: "strip" }]),
    SIDE_CONTROL,
    { key: "name", label: "姓名", type: "text" },
    { key: "role", label: "头衔(可空)", type: "text" },
    { key: "org", label: "机构(可空)", type: "text" },
    { key: "items", label: "资历(用 | 隔开,最多 6 条)", type: "textarea", rows: 4 },
    { key: "stepSec", label: "每条几秒(0 = 按卡长平均分)", type: "range", min: 0, max: 15, step: 0.1, unit: "s" },
    mediaControl("img", "头像(可空,不放就不留位置)"),
    ...frameControls("img", "头像"),
    ...OFFSET_CONTROLS,
  ],
  Component: ProCredential,
};

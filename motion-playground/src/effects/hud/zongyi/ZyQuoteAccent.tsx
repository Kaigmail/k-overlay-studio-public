import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  eBack, eIn, eOut, Eyes, f2, INK, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, prog, ring,
  textUnits, useLook, useZyClock, type ZyLookParams, ZyStage,
  sizeOf,
} from "./kit";

export interface ZyQuoteAccentParams extends ZyLookParams {
  /** 整句话 */
  text: string;
  /** 句子里要撑大的那个词,必须是原句里的字 */
  emph: string;
  /** 句子下面的小字 */
  note: string;
  /** 第几秒念到重音字 */
  accentAt: number;
  /** 撑大几倍 */
  accentScale: number;
  titleSize: number;
  /** 排版:同一行挤开 / 上下挤开 / 竖排 */
  layout: "inline" | "stack" | "column";
  place: "top" | "center" | "bottom";
  align: "left" | "center" | "right";
  /** 小字的底 */
  plate: "white" | "ink" | "color";
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const FLEX = { left: "flex-start", center: "center", right: "flex-end" };

/** 重音字膨胀:整句是一条小字,念到重音字时它猛地撑大变色,把两边的小字硬挤开,整条被顶歪 */
function ZyQuoteAccent({ params, playToken }: EffectProps<ZyQuoteAccentParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const leave = leaveOf(0.3);
  const text = (params.text ?? "").replace(/\|/g, "").trim();
  if (!text) return null;

  // 重音词不在句子里时,退回句子最后两个字
  const wanted = (params.emph ?? "").trim();
  const accent = wanted && text.includes(wanted) ? wanted : text.slice(-2);
  const cut = text.lastIndexOf(accent);
  const pre = text.slice(0, cut);
  const post = text.slice(cut + accent.length);

  const vertical = stage.h > stage.w;
  const A = Math.max(1.2, Number(params.accentScale) || 2.8);
  const base = sizeOf(72, params.titleSize) * (vertical ? 1.2 : 1);
  const maxW = stage.w - (vertical ? 90 : 160);
  const maxH = stage.h - (vertical ? 520 : 140);
  const preU = textUnits(pre), postU = textUnits(post), accU = textUnits(accent);
  const lineLong = (s: number) => preU + postU + accU * s + 2.4;
  let layout = params.layout ?? "inline";
  // 一行放不下、硬放字又太小:自动改成上下挤开
  if (layout === "inline" && maxW / lineLong(A) < 46) layout = "stack";
  const column = layout === "column";
  const fs = layout === "stack"
    ? Math.min(base, maxW / (Math.max(preU, postU, 1) + 1.2), maxW / (accU * A + 1))
    : Math.min(base, (column ? maxH : maxW) / lineLong(A));

  const at = Math.max(0.3, Number(params.accentAt) || 0.8);
  const tau = t - at;
  const lit = tau >= 0;
  const inS = eBack(prog(t, 0, 0.3));
  // 蓄力:先往里缩一下,再撑开(带过冲);退场前缩回去
  const dip = eIn(prog(t, at - 0.16, at)) * 0.16;
  const spring = lit ? 1 - Math.exp(-tau * 8.5) * Math.cos(tau * 15) : 0;
  const s = lit ? 1 + (A - 1) * spring * (1 - eOut(prog(leave, 0, 0.55)) * 0.75) : 1 - dip;
  const afs = fs * s;

  // 两边被挤开:撞的一下带压扁和回摆,落定后留一点歪
  const jolt = lit ? ring(tau, 18, 6.5) : 0;
  const shoved = lit ? eOut(prog(t, at, at + 0.2)) : 0;
  const lean = (shoved * 3.4 + jolt * 3) * look.tilt * (1 + look.jit(0) * 0.35);
  const squeeze = jolt * 0.16;
  const push = (lit ? Math.exp(-tau * 5) * Math.sin(tau * 18) : 0) * fs * (0.55 + look.jit(1) * 0.15) - dip * fs * 0.6;

  const [plateBg, plateFg] = params.plate === "ink"
    ? [INK, "#ffffff"]
    : params.plate === "color" ? look.tile(1) : ["#ffffff", INK];
  const [accBg, accFg] = look.tile(0);
  const out = eIn(prog(leave, 0.4, 1));
  const note = (params.note ?? "").trim();
  const noteIn = prog(t, at + 0.2, at + 0.46);

  const place = params.place ?? "bottom";
  // 三层加小字可能比预设的位置高,整块往里收,不出画
  const blockH = (layout === "stack" ? (pre ? fs * 1.6 : 0) + (post ? fs * 1.6 : 0) : 0) + fs * A * 1.36 + ((params.note ?? "").trim() ? fs * 1.1 : 0);
  const cy0 = place === "top" ? (vertical ? 420 : 170) : place === "center" ? stage.h / 2 : vertical ? 1500 : stage.h - 170;
  const cy = Math.max(blockH / 2 + 30, Math.min(stage.h - blockH / 2 - 30, cy0));
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const main = FLEX[params.align] ?? "center";
  // 竖排时对齐管左中右,上下永远居中
  const wrap = column
    ? { left: 50, right: 50, top: 0, bottom: 0, flexDirection: "row" as const, justifyContent: main, alignItems: "center" }
    : { left: 40, right: 40, top: cy, flexDirection: "row" as const, justifyContent: main, alignItems: "center", translate: "0 -50%" };

  const dirCol = layout === "stack" || column;
  const seg = (str: string, sign: number) => str && (
    <span
      className={`zy-qa-seg zy-qa-seg--${sign < 0 ? "pre" : "post"}${column ? " zy-qa-v" : ""}${layout === "stack" ? " zy-qa-round" : ""}`}
      style={{
        background: plateBg, color: plateFg, fontSize: fs,
        transformOrigin: dirCol ? (sign < 0 ? "50% 100%" : "50% 0%") : sign < 0 ? "100% 50%" : "0% 50%",
        transform: dirCol
          ? `translateY(${f2(sign * push)}px) rotate(${f2(sign * lean * (layout === "stack" ? 0.7 : 1))}deg) scale(${f2(1 + squeeze)},${f2(1 - squeeze)})`
          : `translateX(${f2(sign * push)}px) rotate(${f2(sign * lean)}deg) scale(${f2(1 - squeeze)},${f2(1 + squeeze)})`,
      }}
    >
      {str}
    </span>
  );

  const rays = lit ? prog(t, at + 0.02, at + 0.36) : 0;
  const rayOp = rays > 0 && rays < 1 ? 1 - eIn(rays) : 0;
  const pad = lit ? 0.14 + 0.2 * Math.min(1, spring) : 0.04;
  const blobW = accU * afs * (column ? 1.32 : 1) + afs * pad * 2 * (column ? 0 : 1);
  const blobH = column ? accU * afs + afs * pad * 2 : afs * 1.36;

  return (
    <ZyStage look={look} lands={f2(at)}>
      <div
        className="zy-qa"
        style={{ ...wrap, transform: `translate(${dx}px,${dy}px) scale(${f2(inS * (1 - out))})`, opacity: t > 0 ? 1 : 0 }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: main }}>
        <div className="zy-qa-run" data-drag-x="textDX" data-drag-y="textDY" style={{ flexDirection: dirCol ? "column" : "row", alignItems: layout === "stack" ? main : "center" }}>
          {seg(pre, -1)}
          <span
            className={`zy-qa-acc${column ? " zy-qa-v" : ""}`}
            style={{ width: blobW, height: blobH, fontSize: afs, color: lit ? accFg : plateFg, background: lit ? undefined : plateBg }}
          >
            {lit && (
              <svg className="zy-mat" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                <MatShape d={look.shape(0)} fill={accBg} look={look} viewScale={Math.max(blobW, blobH) / 100} dotPx={11} />
              </svg>
            )}
            {rayOp > 0 && (
              <svg className="zy-qa-rays" viewBox={`${-blobW / 2} ${-blobH / 2} ${blobW} ${blobH}`} aria-hidden>
                {Array.from({ length: 10 }, (_, i) => {
                  const a = (i / 10) * Math.PI * 2 + 0.3 + look.jit(i, 5) * 0.22;
                  const rx = blobW / 2 + 10 + eOut(rays) * 40;
                  const ry = blobH / 2 + 10 + eOut(rays) * 40;
                  const l = 1 + 0.22 * (1 - rays);
                  return <path key={i} className="zy-ray" style={{ opacity: f2(rayOp) }} d={`M${f2(rx * Math.cos(a))} ${f2(ry * Math.sin(a))}L${f2(rx * l * Math.cos(a))} ${f2(ry * l * Math.sin(a))}`} />;
                })}
              </svg>
            )}
            <span className="zy-qa-word">{accent}</span>
            {params.showEyes && lit && (
              <span
                className="zy-qa-eyes"
                style={{ fontSize: Math.max(26, afs * 0.24), transform: `rotate(${f2(-8 * look.tilt + look.jit(2) * 6)}deg) scale(${f2(eBack(prog(t, at + 0.14, at + 0.4)))})` }}
              >
                <Eyes lid={0.3} gx={0.16} gy={0.16} />
              </span>
            )}
          </span>
          {seg(post, 1)}
        </div>
        {note && (
          <div
            className="zy-crew"
            style={{ marginTop: fs * 0.3, fontSize: fs * 0.46, padding: "0.2em 0.62em", opacity: noteIn > 0 ? 1 : 0, transform: `rotate(${f2(-1.5 * look.tilt + look.jit(3) * 2.5)}deg) scale(${f2(eBack(noteIn))})` }}
          >
            {note}
          </div>
        )}
        </div>
      </div>
    </ZyStage>
  );
}

export const zyQuoteAccentDef: EffectDef<ZyQuoteAccentParams> = {
  id: "zy-quote-accent",
  addedAt: "2026-11-01",
  name: "ZyQuoteAccent",
  description: "重音字膨胀 · 整句小字,念到重音字时它撑大变色,把两边的字硬挤开,整条被顶歪",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "quote",
  selfExit: true,
  demo: { emph: "方向" },
  defaults: {
    ...LOOK_DEFAULTS,
    text: "不是不努力,是方向错了",
    emph: "",
    note: "",
    accentAt: 0.8,
    accentScale: 2.8,
    titleSize: 100,
    layout: "inline",
    place: "bottom",
    align: "center",
    plate: "white",
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyQuoteAccentParams,
  controls: [
    { key: "text", label: "整句话", type: "text" },
    { key: "emph", label: "撑大的词(要是句子里的字,空 = 最后两个字)", type: "text" },
    { key: "note", label: "下面的小字(空 = 不要)", type: "text" },
    { key: "accentAt", label: "第几秒念到它", type: "range", min: 0.3, max: 6, step: 0.05, unit: "s" },
    { key: "accentScale", label: "撑大几倍", type: "range", min: 1.4, max: 5, step: 0.1, unit: "" },
    ...LOOK_CONTROLS,
    { key: "titleSize", label: "字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    {
      key: "layout", label: "排版", type: "select",
      options: [{ label: "同一行,往两边挤", value: "inline" }, { label: "三层,往上下挤", value: "stack" }, { label: "竖排,贴一边", value: "column" }],
    },
    {
      key: "place", label: "放在哪(竖排时不管)", type: "select",
      options: [{ label: "上方", value: "top" }, { label: "居中", value: "center" }, { label: "下方", value: "bottom" }],
    },
    {
      key: "align", label: "对齐", type: "select",
      options: [{ label: "靠左", value: "left" }, { label: "居中", value: "center" }, { label: "靠右", value: "right" }],
    },
    {
      key: "plate", label: "小字的底", type: "select",
      options: [{ label: "白底", value: "white" }, { label: "黑底", value: "ink" }, { label: "彩底", value: "color" }],
    },
    { key: "showEyes", label: "趴在大字上的眼睛", type: "toggle" },
    ...moveControls("text", "句子"),
  ],
  Component: ZyQuoteAccent,
};

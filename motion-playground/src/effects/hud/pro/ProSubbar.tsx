// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { CAPTION_DEFAULTS, useCaptionCues, LINES_HELP, TIMES_HELP, capPlace, capZone, rowsWidth, type CapMetrics, spoken, useCaptionRows, useCaptionTrack, type CapRow, type ProCaptionParams } from "./caption";
import { ProField, cl, eOut, eSoft, f2, prog, proControls, proDefaults, proPalette, shapeCss, titleFont, usePro, type ProCommon } from "./libraryKit";

export interface ProSubbarParams extends ProCommon, ProCaptionParams {
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["dock", "center", "full"] as const;
const WEIGHT = 600, TRACK = 0.03, GOLD = 1.14;
const ALPHA = { matte: 0.8, sheer: 0.6, hairline: 0.44 } as const;
const metrics: CapMetrics = (p, ratio, layout) => {
  const vertical = ratio === "v";
  const size = Math.round((vertical ? 46 : 42) * ((Number(p.titleSize) || 100) / 100));
  const dock = layout === "dock";
  const padX = vertical ? 36 : 44;
  return { size, maxW: vertical ? (dock ? 790 : 760) : 1320, bottom: layout === "full" ? (vertical ? 1920 : 1080) : vertical ? 1456 : 1022, left: dock ? 0 : undefined, weight: WEIGHT, track: TRACK, gold: GOLD, lead: 1.4, padW: dock ? (vertical ? 44 : 64) + padX : padX * 2, padH: 26 };
};

/**
 * 底部字条:一条半透明色条从画面边上转出来,随句长伸缩(有一点弹性),字在条里上下换。
 * 念到哪,色条里就亮到哪。金句时条更实、强调线加粗,字变大。
 * 版式:贴左边伸出 / 居中伸缩 / 通栏贴底,进度走在上沿。
 */
function ProSubbar({ params, playToken }: EffectProps<ProSubbarParams>) {
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-subbar", LAYOUTS, playToken, useCaptionCues(params.lines, params.charTimes));
  const at = capPlace(params, ratio, LAYOUTS, metrics);
  const { t, look, carrier, material, shape, layout, v, titleK } = k;
  const c = proPalette(carrier, look);
  const font = titleFont(look);
  const size = Math.round((vertical ? 46 : 42) * titleK);
  const maxW = at.W;
  const tr = useCaptionTrack(params.lines, params.charTimes, t);
  const allRows = useCaptionRows(tr.list, size, font, WEIGHT, TRACK, maxW, GOLD);
  const { L, prev, contPrev, on, dt } = tr;
  if (!L || on <= 0.001) return <ProField vars={offsetVars(params)} land="0.5" fill={c.wash} wash="none"><div /></ProField>;

  const rows = allRows[tr.idx];
  const lh = (l: { gold: boolean }) => Math.round((l.gold ? size * GOLD : size) * 1.4);
  const dock = layout === "dock";
  // 通栏本来铺满整条;要挨着小窗排窄时,不能横移出一个缺口,收成和字一样宽
  const full = layout === "full" && !at.place.key.startsWith("beside");
  const padX = vertical ? 36 : 44, padY = 13;
  const x0 = vertical ? 44 : 64;
  const bottom = full ? stage.h : vertical ? 1456 : 1022;
  const open = contPrev ? 1 : eOut(prog(dt, 0, 0.5));
  const gone = 1 - on;
  const m = contPrev ? eSoft(prog(dt, 0, 0.42)) : 1;
  const textW = (rs?: CapRow[]) => rowsWidth(rs) + padX * 2;
  const heightOf = (i: number, l: { gold: boolean }) => (allRows[i]?.length ?? 1) * lh(l) + padY * 2;
  const curH = heightOf(tr.idx, L);
  const H = contPrev && prev ? heightOf(tr.idx - 1, prev) + (curH - heightOf(tr.idx - 1, prev)) * m : curH;
  const wantW = contPrev ? textW(allRows[tr.idx - 1]) + (textW(rows) - textW(allRows[tr.idx - 1])) * m : textW(rows);
  const barW = full ? stage.w : dock ? (x0 - padX + wantW) * open * on : wantW * open * on;
  const barL = full ? 0 : dock ? 0 : (stage.w - barW) / 2;
  const goldK = L.gold ? eOut(prog(dt, 0, 0.28)) : prev?.gold && contPrev ? 1 - eOut(prog(dt, 0, 0.28)) : 0;
  const alpha = ALPHA[material] ?? 0.8;
  const barBg = `rgba(${c.wash},${f2(alpha + (0.94 - alpha) * goldK)})`;
  const ink = c.ink;
  const done = spoken(L, t);
  const edges = material === "hairline" ? `inset 0 0 0 1.5px ${c.line}` : undefined;
  const shapeS: CSSProperties = dock && shape === "soft" ? { borderRadius: "0 12px 12px 0" } : full ? {} : shapeCss(shape, 12);

  /** 一句字。字走条里,条的 overflow 裁掉上下 */
  const text = (rs: CapRow[], l: { gold: boolean }, y: number, op: number, live: boolean) => {
    const rowH = lh(l);
    const sz = l.gold ? size * GOLD : size;
    return (
      <div style={{ position: "absolute", left: 0, right: 0, top: padY, transform: `translateY(${f2(y)}%)`, opacity: f2(op) }}>
        {rs.map((r, ri) => (
          <div key={ri} style={{ position: "relative", height: rowH, font: `${WEIGHT} ${sz}px/${rowH}px ${font}`, letterSpacing: `${TRACK}em`, whiteSpace: "nowrap" }}>
            <div style={{ position: "absolute", top: 0, left: dock ? x0 : stage.w / 2 - barL - r.w / 2 }}>
              {r.chars.map((ch) => {
                const said = live ? cl((t - ch.at) / 0.07) : 1;
                const kwOn = ch.kw >= 0 ? (live ? cl((t - (L.kwAt[ch.kw] ?? L.s)) / 0.12) : 1) : 0;
                return (
                  <span key={ch.i} style={{ display: "inline-block", opacity: f2(0.72 + 0.28 * said), color: kwOn > 0 && !l.gold ? `color-mix(in srgb,${c.pop} ${f2(kwOn * 100)}%,${ink})` : ink }}>
                    {ch.ch === " " ? " " : ch.ch}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  };
  // 转出来的方向:贴边版像门从边上转开,居中版从下沿翻起
  const hinge = dock ? `rotateY(${f2((1 - open) * 30 + gone * 18)}deg)` : full ? `translateY(${f2((1 - open + gone) * 100)}%)` : `rotateX(${f2((1 - open) * -62 - gone * 40)}deg)`;
  const swap = eOut(prog(dt, 0.04, 0.24));
  const leave = eOut(prog(dt, 0, 0.08));
  return (
    <ProField move={at.move} zIndex={9} vars={offsetVars(params)} land="0.5" fill={c.wash} wash="none" perspective={1400} origin={dock ? "0% 90%" : "50% 90%"}>
      <div
        className="pro-world"
        data-drag-x="offsetX"
        data-drag-y="offsetY"
        style={{ left: barL, top: bottom - H, width: barW, height: H, color: ink, transformOrigin: dock ? "0% 50%" : "50% 100%", transform: hinge, opacity: f2(full ? cl(on * 3) : 1) }}
      >
        <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: barBg, boxShadow: edges, ...shapeS }}>
        {!full && <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${f2(done * 100)}%`, background: `color-mix(in srgb,${c.ink} 9%,transparent)` }} />}
        {prev && contPrev && dt < 0.09 && text(allRows[tr.idx - 1], prev, -100 * leave, 1 - leave, false)}
        {text(rows, L, contPrev ? 100 * (1 - swap) : 0, contPrev ? swap : cl((dt - 0.12) / 0.25) * on, true)}
        {dock && <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 5 + 5 * goldK, background: c.pop }} />}
        {layout === "center" && goldK > 0 && <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: Math.max(2, v.rule), background: c.pop, transformOrigin: "50% 50%", transform: `scaleX(${f2(goldK)})` }} />}
        {full && <div style={{ position: "absolute", left: 0, top: 0, height: Math.max(2, v.rule) + 1 * goldK, width: `${f2(done * 100)}%`, background: c.pop }} />}
        </div>
      </div>
    </ProField>
  );
}

export const proSubbarDef: EffectDef<ProSubbarParams> = {
  id: "pro-subbar",
  hideControls: ["itemSize"],
  fn: "caption",
  addedAt: "2026-11-01",
  name: "ProSubbar",
  description: "底部字条 · 半透明色条从画面边上转出来,随句长伸缩,念到哪条里亮到哪",
  tags: ["扫过点亮"],
  selfPosition: true,
  captionZone: capZone(LAYOUTS, metrics),
  vTier: "still",

  defaults: { ...CAPTION_DEFAULTS, ...proDefaults("carrier"), ...OFFSET_DEFAULTS },
  controls: [
    ...proControls("carrier", [{ label: "贴左边伸出", value: "dock" }, { label: "居中伸缩", value: "center" }, { label: "通栏贴底", value: "full" }]),
    { key: "lines", label: "字幕(一行一条 起始秒|结束秒|文本)", type: "textarea", rows: 8, help: LINES_HELP },
    { key: "charTimes", label: "逐字时间(可选,一行对应一条字幕)", type: "textarea", rows: 4, help: TIMES_HELP },
    ...OFFSET_CONTROLS,
  ],
  Component: ProSubbar,
};

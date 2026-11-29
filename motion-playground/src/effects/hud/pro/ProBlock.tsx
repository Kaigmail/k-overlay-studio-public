// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  NUM, ProField, ProLabel, ProPlate, ProSpace, SANS, SIDE_CONTROL, bandWash, cl, depth, eInOut, eOut, f2, prog, proControls, proDefaults, proFit, proPalette, proSpaceWidth, sideWash, titleFont, usePro,
  type ProCommon, type ProSide, proNumbers, proNoNumber,
} from "./libraryKit";

export interface ProBlockParams extends ProCommon {
  side: ProSide;
  /** 约定内容:每行 名称,百分比;标题;来源小字 */
  items: string;
  title: string;
  note: string;
  /** 这张卡自己的:小标题、留在前面的是第几块(从 1 数) */
  label: string;
  focus: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["section", "slab", "floor"] as const;

/** 一排起点:至少隔 gap,顺延后超出 total 就从尾巴往回收 */
function spread(xs: number[], gap: number, total: number) {
  const out = [...xs];
  for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], out[i - 1] + gap);
  for (let i = out.length - 1, end = total - gap; i >= 0; i--, end -= gap) out[i] = Math.min(out[i], end);
  return out;
}

/**
 * 比例切分:一整块矩形先立好,切线一刀刀划下去,要讲的那块留在前面,其余退到后面变成空框。
 * 版式:一块石板竖着切 / 一栋楼的剖面横着切,其余块往外抽 / 一条长板躺在人身前。
 * 只写一行时,剩下的部分自动补一块不带名字的。
 */
function ProBlock({ params, playToken }: EffectProps<ProBlockParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-block", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const parsed = proNumbers(params.items, 5, { how: "sum" });
  const given = parsed.rows.filter((r) => r.known).map((r) => ({ name: r.name, pct: r.value })); // 读不出的不算进面积
  const note = proNoNumber(params.note, parsed.dropped);
  const sum0 = given.reduce((a, r) => a + r.pct, 0);
  // 标的字和画的面积同一个数:合计超过 100 时按比例折算,不足 100 留一块空的
  const rows = sum0 > 100 ? given.map((r) => ({ ...r, pct: Math.round((r.pct / sum0) * 1000) / 10 })) : given;
  if (rows.length && sum0 < 100) rows.push({ name: "", pct: 100 - sum0 });
  const sum = Math.max(1, rows.reduce((a, r) => a + r.pct, 0));
  let from = 0;
  const parts = rows.map((r) => { const s = { ...r, from: from / sum, len: r.pct / sum }; from += r.pct; return s; });
  const focus = Math.min(parts.length - 1, Math.max(0, Math.round(Number(params.focus) || 1) - 1));
  const sub = (px: number) => Math.round(px * itemK);
  const front = carrier === "plate" ? 60 : 0;
  const growAt = 0.3;
  const cutAt = 1.05 + v.delay(1);
  const backAt = cutAt + 0.25 * Math.max(1, parts.length - 1) + 0.25;
  const landed = backAt + 0.8;
  const grown = eOut(prog(t, growAt, 0.75));
  const back = eInOut(prog(t, backAt, 0.8));
  const cut = (i: number) => eInOut(prog(t, cutAt + i * 0.25, 0.4));
  const count = (p: { pct: number }) => {
    const e = eOut(prog(t, cutAt + 0.1, 1.1));
    const dec = String(p.pct).split(".")[1]?.length ?? 0;
    return (p.pct * e).toFixed(dec);
  };
  const pctNode = (p: { pct: number }, px: number, color: string) => (
    <span style={{ font: `400 ${px}px/1 ${NUM}`, fontVariantNumeric: "lining-nums tabular-nums", color, whiteSpace: "nowrap" }}>{count(p)}<span style={{ fontSize: "0.5em", marginLeft: "0.06em" }}>%</span></span>
  );
  const faceOf = (i: number): CSSProperties => {
    // 不铺满实色,否则像贴上去的色块:重点块是半透的面,其余退成空框
    const fill = i === focus ? 30 : 30 * (1 - back);
    return { background: `color-mix(in srgb,${c.acc} ${f2(fill)}%,transparent)`, boxShadow: `inset 0 0 0 ${i === focus ? 2.5 : 1.5}px ${c.acc}` };
  };
  const label = (room: number, px: number, style = {}) => (
    <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${proFit(params.label, sub(px), room, 0.6)}px ${SANS}`} style={{ marginBottom: 10, ...depth(t, 0.2, front, out), ...style }} />
  );
  const titleNode = (room: number, px: number, style = {}) => params.title && (
    <div style={{ font: `600 ${proFit(params.title, Math.round(px * titleK), room, 0.6)}px/1.25 ${titleFont(look)}`, whiteSpace: "nowrap", marginBottom: 20, ...depth(t, 0.3, front, out), ...style }}>{params.title}</div>
  );
  const noteNode = (px: number, room: number, style = {}) => note && (
    <div style={{ font: `400 ${proFit(note, sub(px), room, 0.6)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(cl((t - landed + 0.3) / 0.4) * (1 - out)), ...style }}>{note}</div>
  );
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;

  if (layout === "floor") {
    // 长板躺在身前:切开后非重点的块沉下去,名称和比例立在长板前沿上
    const a = eInOut(prog(t, 0.05, 0.8)) * (1 - out);
    const len = vertical ? 900 : 1640;
    const left = (stage.w - len) / 2;
    const hinge = vertical ? 800 : 990;
    const depthH = vertical ? 150 : 130;
    const textTop = hinge - (vertical ? 240 : 208);
    // 窄块的字占的宽比块本身大:往后顺延,放不下再整体往回收
    const floorCell = vertical ? 165 : 190;
    const floorX = spread(parts.map((p) => p.from * len), floorCell, len);
    return (
      <ProField vars={offsetVars(params)} land={f2(landed)} fill={c.wash} wash={carrier === "plate" ? "none" : bandWash(c.wash, a, vertical)} perspective={1300} origin={`50% ${vertical ? 40 : 62}%`}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transform: `translateY(${f2(out * 110)}px)` }}>
          {carrier === "plate" && <div style={{ position: "absolute", left, top: textTop - (vertical ? 130 : 96), width: len, height: hinge - textTop + (vertical ? 130 : 96) + 50, transformStyle: "preserve-3d" }}>{plate}</div>}
          <div style={{ position: "absolute", left, top: textTop - (vertical ? 130 : 96), width: vertical ? len : 520 }}>
            {label(vertical ? len : 520, vertical ? 32 : 26)}
            {titleNode(vertical ? len : 520, vertical ? 52 : 44, { marginBottom: 0 })}
          </div>
          <div style={{ position: "absolute", left, top: hinge - depthH, width: len, height: depthH, transformStyle: "preserve-3d", transformOrigin: "50% 100%", transform: `translateZ(${front}px) rotateX(62deg)` }}>
            {parts.map((p, i) => (
              <div key={i} style={{ position: "absolute", top: 0, height: "100%", left: p.from * len * grown, width: Math.max(0, p.len * len * grown - (i < parts.length - 1 ? 6 * cut(i) : 0)), ...faceOf(i), transform: i === focus ? "none" : `translateZ(${f2(back * -18)}px)` }} />
            ))}
          </div>
          {parts.map((p, i) => {
            const w = Math.max(p.len * len, floorCell);
            const small = w < (vertical ? 230 : 260);
            const hot = i === focus;
            return (
              <div key={i} style={{ position: "absolute", top: textTop, left: left + floorX[i], width: w, transform: `translateZ(${front}px)`, opacity: f2(cl((t - cutAt - 0.1 - i * 0.1) / 0.4) * (hot ? 1 : 0.5 + 0.5 * (1 - back * 0.25))) }}>
                {pctNode(p, Math.round((hot ? (vertical ? 96 : 84) : vertical ? 54 : 48) * titleK), hot ? c.pop : c.sub)}
                {/* 紧挨的窄块只有到下一块字之前的宽度,放不下就折行,不缩到下限以下也不压邻居 */}
                {p.name && <div style={{ font: `400 ${sub(vertical ? (small ? 30 : 36) : small ? 22 : 26)}px/1.25 ${SANS}`, color: c.sub, width: Math.min(w, (i < parts.length - 1 ? floorX[i + 1] : len) - floorX[i]) - 14, marginTop: 4 }}>{p.name}</div>}
              </div>
            );
          })}
          {noteNode(vertical ? 30 : 24, len, { position: "absolute", right: left, top: hinge + 26 })}
        </div>
      </ProField>
    );
  }

  if (layout === "section") {
    // 一栋楼的剖面站在画面边上,切开后非重点的层往外抽出去。竖版同样靠左站在人头上方
    const a = eInOut(prog(t, 0.05, 0.8)) * (1 - out);
    const H = vertical ? 620 : 760;
    const W = vertical ? 290 : 250;
    const right = !vertical && side === "right";
    const x = vertical ? 90 : right ? stage.w - W - 70 : 70;
    const y = vertical ? 225 : 180;
    const textRoom = vertical ? 900 - W - 80 : 300;
    const rowOf = (i: number) => (i === focus ? (vertical ? (parts.length > 4 ? 150 : 170) : 134) : vertical ? (parts.length > 4 ? 88 : 100) : 80);
    // 字的上沿:先对准各自那块,薄的块字会叠,就往下顺延
    const secY = (() => {
      const tops = parts.map((p, i) => y + (p.from + p.len / 2) * H - rowOf(i) / 2);
      for (let i = 1; i < tops.length; i++) tops[i] = Math.max(tops[i], tops[i - 1] + rowOf(i - 1));
      const over = tops.length ? tops[tops.length - 1] + rowOf(tops.length - 1) - (y + H) : 0;
      return over > 0 ? tops.map((n) => n - over) : tops;
    })();
    return (
      <ProField vars={offsetVars(params)} land={f2(landed)} fill={c.wash} wash={sideWash(carrier, c.wash, a, side, vertical)} perspective={1400} origin={right ? "90% 50%" : "10% 50%"}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformOrigin: right ? "100% 50%" : "0% 50%", transform: `rotateY(${f2(vertical ? 0 : (right ? -1 : 1) * 14)}deg) translateZ(${f2(out * -240)}px)` }}>
          {carrier === "plate" && <div style={{ position: "absolute", left: right ? x - textRoom - 26 : x, top: y - (vertical ? 84 : 92), width: W + textRoom + 26, height: H + (vertical ? 84 : 92) + (note ? 40 : 0), transformStyle: "preserve-3d" }}>{plate}</div>}
          <div style={{ position: "absolute", top: y - (vertical ? 84 : 92), ...(right ? { right: 70 } : { left: x }), textAlign: right ? "right" : "left" }}>
            {label(vertical ? 900 : 560, vertical ? 30 : 26, { marginBottom: 4 })}
            {titleNode(vertical ? 900 : 560, vertical ? 44 : 38, { marginBottom: 0 })}
          </div>
          {parts.map((p, i) => {
            const gap = i < parts.length - 1 ? 6 * cut(i) : 0;
            const hot = i === focus;
            const dir = right ? 1 : -1;
            const h = p.len * H;
            const pull = hot ? 0 : back * (vertical ? 0 : 34) * dir;
            const small = h < 92;
            return (
              <div key={i}>
                <div style={{ position: "absolute", left: x + pull, width: W, top: y + (p.from * H) * grown + H * (1 - grown), height: Math.max(0, h * grown - gap), ...faceOf(i), transform: `translateZ(${f2(front + (hot ? 0 : back * -110))}px)` }} />
                <div style={{ position: "absolute", top: secY[i], ...(right ? { right: stage.w - x + 26 } : { left: x + W + 26 }), width: textRoom, textAlign: right ? "right" : "left", transform: `translateZ(${front}px)`, opacity: f2(cl((t - cutAt - i * 0.15) / 0.4)) }}>
                  {pctNode(p, Math.round((hot ? (vertical ? 120 : 92) : small ? (vertical ? 50 : 42) : vertical ? 60 : 50) * titleK), hot ? c.pop : c.sub)}
                  {p.name && <div style={{ font: `400 ${proFit(p.name, sub(hot ? (vertical ? 32 : 26) : vertical ? 28 : 22), textRoom, 0.55)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", marginTop: 4 }}>{p.name}</div>}
                </div>
              </div>
            );
          })}
          {noteNode(vertical ? 30 : 24, vertical ? 900 : 560, { position: "absolute", top: y + H + 18, ...(right ? { right: 70 } : { left: x }) })}
        </div>
      </ProField>
    );
  }

  // 石板:竖着切开,重点块留在前面,字压在块上;太窄的块字写在板下面
  const width = proSpaceWidth(carrier, stage.w, vertical);
  const H = vertical ? 330 : 340;
  const belowH = 112;
  const narrow = width * 0.3;
  const thin = parts.flatMap((p, i) => (p.len * width < narrow ? [i] : []));
  const cell = thin.length > 1 ? width / thin.length : 170;
  return (
    <ProSpace t={t} out={out} carrier={carrier} side={side} vars={{ ...offsetVars(params) }} look={look} v={v} land={f2(landed)}>
      {plate}
      {label(width, vertical ? 30 : 26)}
      {titleNode(width, vertical ? 58 : 44)}
      <div style={{ position: "relative", height: H + belowH, transformStyle: "preserve-3d", transform: `translateZ(${front}px)` }}>
        {parts.map((p, i) => {
          const hot = i === focus;
          const w = p.len * width;
          const dir = i < focus ? -1 : 1;
          const gap = i < parts.length - 1 ? 6 * cut(i) : 0;
          const slide = hot ? 0 : back * dir * 26;
          const inside = w >= narrow;
          const opacity = cl((t - growAt) / 0.3) * (1 - out);
          return (
            <div key={i}>
              <div style={{
                position: "absolute", left: p.from * width * grown + slide, top: 0, height: H, width: Math.max(0, (w * grown - gap) * (1 - out)), overflow: "hidden", opacity: f2(opacity),
                ...faceOf(i), transform: `translateZ(${f2(hot ? 34 * back : -170 * back)}px) rotateY(${f2(hot ? 0 : dir * back * 10)}deg)`, transformOrigin: dir > 0 ? "0% 50%" : "100% 50%",
              }}>
                {inside && (
                  <div style={{ position: "absolute", left: 20, bottom: 18, right: 12, opacity: f2(cl((t - cutAt - i * 0.12) / 0.4)) }}>
                    {pctNode(p, Math.round((hot ? (vertical ? 118 : 96) : vertical ? 58 : 48) * titleK), hot ? c.pop : c.ink)}
                    {p.name && <div style={{ font: `400 ${proFit(p.name, sub(hot ? (vertical ? 40 : 26) : vertical ? 36 : 22), w - 34, 0.55)}px ${SANS}`, color: i === focus ? c.ink : c.sub, whiteSpace: "nowrap", marginTop: 6 }}>{p.name}</div>}
                  </div>
                )}
              </div>
              {!inside && (
                <div style={{ position: "absolute", top: H + 16, width: cell - 8, ...(thin.length > 1 ? { left: thin.indexOf(i) * cell } : { right: width - Math.min(width, (p.from + p.len) * width) }), textAlign: thin.length > 1 ? "left" : "right", opacity: f2(cl((t - cutAt - i * 0.12) / 0.4) * (1 - out)), transform: "translateZ(10px)" }}>
                  {pctNode(p, Math.round((hot ? 66 : vertical ? 48 : 42) * titleK), hot ? c.pop : c.sub)}
                  {p.name && <div style={{ font: `400 ${proFit(p.name, sub(vertical ? 38 : 24), cell - 10, 0.5)}px ${SANS}`, color: c.sub, whiteSpace: "nowrap", marginTop: 2, display: "block" }}>{p.name}</div>}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {noteNode(vertical ? 30 : 24, width, { marginTop: parts.some((p) => p.len * width < narrow) ? 4 : -belowH + 16, transform: `translateZ(${front}px)` })}
    </ProSpace>
  );
}

export const proBlockDef: EffectDef<ProBlockParams> = {
  id: "pro-block",
  fn: "share",
  addedAt: "2026-11-01",
  name: "ProBlock",
  description: "比例切分 · 一块矩形按比例切开,要讲的那块留在前面,其余退成空框;可做竖切石板、横切楼层剖面、躺地长板",
  tags: ["生长描画", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "得房率示例", note: "示例数据，请换成你的真实数字和来源" },
  defaults: {
    side: "left",
    items: "套内使用面积,78|公摊面积,22",
    title: "",
    note: "",
    label: "",
    focus: 1,
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "横切楼层剖面", value: "section" }, { label: "竖切石板", value: "slab" }, { label: "躺地长板", value: "floor" }]),
    SIDE_CONTROL,
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "items", label: "比例(名称,百分比 用 | 隔开,最多 5 项)", type: "textarea", rows: 3 },
    { key: "focus", label: "留在前面的是第几块", type: "range", min: 1, max: 5, step: 1 },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProBlock,
};

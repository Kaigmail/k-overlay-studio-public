// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { proFit,
  ProField, ProLabel, ProPlate, SANS, bandWash, cl, depth, eInOut, eOut, eSoft, f2, prog, proTextW, proControls, proDefaults, proItems, proPalette, titleFont, usePro,
  type ProCommon,
  proMergeList,
} from "./libraryKit";

export interface ProTreeParams extends ProCommon {
  /** 约定内容:每行一项,逗号后面是这一项的下一级;标题是树根;小标题、来源小字、当前第几项 */
  items: string;
  title: string;
  label: string;
  note: string;
  current: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["wings", "band", "floors"] as const;

/** 折线路径:只走横竖,像建筑图 */
const elbow = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");

/**
 * 层级结构:从根逐级长出,当前分支加深。
 * 三种图形:根在人胸前,枝干绕过人两侧,人站在结构中间 / 底部一行行摊开的横向提纲 / 一层层往上盖的楼板。
 */
function ProTree({ params, playToken }: EffectProps<ProTreeParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-tree", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const sub = (px: number) => Math.round(px * itemK);
  const parsed = proItems(params.items, params.title ? 6 : 7).map(([name, ...kids]) => ({ name, kids: proMergeList(kids.filter(Boolean), 4) }));
  // 没填根就拿第一项当根,不然根和第一枝是同一个词
  const rootText = params.title || parsed[0]?.name || "";
  const rows = params.title || parsed.length < 2 ? parsed : parsed.slice(1);
  const n = Math.max(1, rows.length);
  const cur = Math.min(n - 1, Math.max(0, Math.round(Number(params.current) || 1) - 1));
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const when = rows.map((_, i) => 0.8 + i * 0.36 + v.delay(i));
  const allAt = when[n - 1] + 0.7;
  const settled = eInOut(prog(t, allAt, 0.6));
  const land = f2(allAt + 0.5);
  const dim = (i: number) => (i === cur ? 1 : 1 - settled * 0.42);
  const stroke = (i: number) => (i === cur ? c.pop : c.acc);
  const wid = (i: number) => (i === cur ? 1.5 + settled * 2 : 1.5);
  const draw = (at: number, dur = 0.6) => {
    const e = eOut(prog(t, at, dur));
    return { pathLength: 1, strokeDasharray: 1, strokeDashoffset: f2(1 - e), opacity: e > 0 ? 1 : 0 };
  };
  const root = (px: number, align: "left" | "center") => (
    <>
      <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${sub(vertical ? 30 : 24)}px ${SANS}`} style={{ marginBottom: 8, textAlign: align, ...depth(t, 0.25, 0, out) }} />
      <div style={{ font: `600 ${proFit(rootText, Math.round(px * titleK), vertical ? 860 : layout === "floors" ? 500 : 400)}px/${f2(1.2 * v.lead)} ${titleFont(look)}`, textAlign: align, whiteSpace: "nowrap", ...depth(t, 0.35, 20, out) }}>{rootText}</div>
    </>
  );
  /** 这张卡是整幅舞台,底板单独摆在内容那块地方 */
  const plateAt = (box: CSSProperties) => carrier === "plate" && <div style={{ position: "absolute", ...box }}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>;
  const note = (align: "left" | "center") => params.note && (
    <div style={{ font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), vertical ? 860 : layout === "floors" ? 500 : 400)}px ${SANS}`, color: c.acc, textAlign: align, marginTop: 8, whiteSpace: "nowrap", ...depth(t, allAt, 0, out, 0.85) }}>{params.note}</div>
  );

  if (layout === "band") {
    // 名字和子项排一行,放不下就整行等比缩
    const rowK = (r: { name: string; kids: string[] }) => {
      const unit = vertical ? 28 : 26;
      const w = proTextW(r.name, sub(vertical ? 40 : 34)) + r.kids.reduce((a, kid) => a + proTextW(kid, sub(unit)) + 70, 0);
      return Math.max(0.5, Math.min(1, (stage.w - (vertical ? 240 : 340)) / Math.max(1, w)));
    };
    // 根在左,枝干一行一行向右摊开,下一级顺着同一行往右排
    const rowH = (vertical ? Math.min(100, 470 / n) : Math.min(72, 260 / n)) * Math.max(1, itemK);
    const spine = vertical ? 130 : 520;
    const top = vertical ? 370 : 800;
    const rootY = top + ((n - 1) * rowH) / 2;
    const textX = spine + 44;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? "none" : bandWash(c.wash, a, vertical)} perspective={1500} origin={vertical ? "50% 20%" : "50% 80%"}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, pointerEvents: "none", transformOrigin: `0 ${rootY}px`, transform: `translateZ(${f2(out * -280)}px) rotateY(${f2((vertical ? 0 : 3) + sway * 1.3)}deg)` }}>
          {plateAt(vertical ? { left: 60, right: 60, top: 180, height: 650 } : { left: 100, right: 100, top: 790, height: 240 })}
          <div style={{ position: "absolute", pointerEvents: "auto", left: vertical ? 90 : 110, ...(vertical ? { top: 180 } : { top: rootY - 46 }) }}>
            {root(vertical ? 66 : 54, "left")}
            {note("left")}
          </div>
          <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: f2(1 - out) }}>
            {vertical
              ? <path d={elbow([[spine, 330], [spine, top + (n - 1) * rowH]])} {...draw(0.5, 0.8)} fill="none" stroke={c.acc} strokeWidth={1.5} />
              : <path d={elbow([[spine - 20, rootY], [spine, rootY]])} {...draw(0.5, 0.3)} fill="none" stroke={c.acc} strokeWidth={1.5} />}
            {!vertical && <path d={elbow([[spine, rootY], [spine, top]])} {...draw(0.6, 0.5)} fill="none" stroke={c.acc} strokeWidth={1.5} />}
            {!vertical && <path d={elbow([[spine, rootY], [spine, top + (n - 1) * rowH]])} {...draw(0.6, 0.5)} fill="none" stroke={c.acc} strokeWidth={1.5} />}
            {rows.map((_, i) => <path key={i} d={elbow([[spine, top + i * rowH], [textX - 10, top + i * rowH]])} {...draw(when[i], 0.3)} fill="none" stroke={stroke(i)} strokeWidth={wid(i)} />)}
          </svg>
          {rows.map((r, i) => (
            <div key={i} style={{ position: "absolute", left: textX, top: top + i * rowH, height: 0, display: "flex", alignItems: "center", gap: vertical ? 22 : 36, whiteSpace: "nowrap", transform: `translateZ(${f2(i === cur ? 26 * settled : 0)}px)`, opacity: f2(cl((t - when[i]) / 0.25) * (1 - out) * dim(i)) }}>
              <span style={{ font: `${i === cur ? 600 : 500} ${f2(sub(vertical ? 40 : 34) * rowK(r))}px ${SANS}` }}>{r.name}</span>
              {r.kids.map((kid, j) => {
                const e = eOut(prog(t, when[i] + 0.25 + j * 0.12, 0.5));
                return <span key={j} style={{ font: `400 ${f2(sub(vertical ? 30 : 26) * rowK(r))}px ${SANS}`, color: c.sub, display: "inline-flex", alignItems: "center", gap: vertical ? 10 : 16, opacity: f2(e), transform: `translateX(${f2((1 - e) * -16)}px)` }}><span style={{ width: vertical ? 14 : 22, height: 1.5, background: c.line }} />{kid}</span>;
              })}
            </div>
          ))}
        </div>
      </ProField>
    );
  }

  if (layout === "floors") {
    // 楼板一层层往上盖。每层一块放倒的平行四边形,根在最下面;上层摆动幅度大,看得出高度
    const W = vertical ? 800 : 500;
    const skew = vertical ? 150 : 110;
    const depthH = vertical ? 80 : 70;
    const x0 = vertical ? 80 : stage.w - W - skew - 50;
    const hasKids = rows[cur]?.kids.length > 0;
    const floors = [
      { kind: "root" as const, y: vertical ? 730 : 830, at: 0.3 },
      { kind: "items" as const, y: vertical ? 500 : hasKids ? 560 : 500, at: 0.8 },
      ...(hasKids ? [{ kind: "kids" as const, y: vertical ? 270 : 290, at: when[n - 1] + 0.5 }] : []),
    ];
    const para = (x: number, y: number) => `${x + skew},${y - depthH} ${x + W + skew},${y - depthH} ${x + W},${y} ${x},${y}`;
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={vertical ? bandWash(c.wash, a, true) : `linear-gradient(270deg,rgba(${c.wash},${f2(0.9 * a)}) 0%,rgba(${c.wash},${f2(0.78 * a)}) 28%,rgba(${c.wash},0) 42%)`}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, pointerEvents: "none", transform: `translateZ(${f2(out * -280)}px)` }}>
          {floors.map((f, fi) => {
            const e = eSoft(prog(t, f.at, 0.8));
            const shift = sway * (fi + 0.5) * 7;
            const y = f.y + (1 - e) * 110;
            const op = cl((t - f.at) / 0.3) * (1 - out);
            const next = floors[fi + 1];
            const colE = next ? eOut(prog(t, next.at - 0.2, 0.8)) : 0;
            const ny = next ? f.y + (next.y - f.y) * colE : y;
            const nextShift = sway * (fi + 1.5) * 7;
            return (
              <div key={fi} style={{ position: "absolute", inset: 0, opacity: f2(op) }}>
                <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
                  <polygon points={para(x0 + shift, y)} fill={fi === 1 ? `rgba(${c.wash},.72)` : `rgba(${c.wash},.5)`} stroke={fi === 1 ? c.acc : c.line} strokeWidth={1.5} />
                  {/* 只留一根中柱:围成四根就成了盒子 */}
                  {next && <line x1={x0 + shift + skew / 2 + W / 2} y1={y - depthH} x2={x0 + skew / 2 + W / 2 + shift + (nextShift - shift) * colE} y2={ny} stroke={c.acc} strokeWidth={1.5} />}
                </svg>
                <div style={{ position: "absolute", left: x0 + shift + skew * 0.5, width: W, top: y - depthH / 2, height: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {f.kind === "root" && <div style={{ font: `600 ${Math.round((vertical ? 58 : 44) * titleK)}px ${titleFont(look)}`, whiteSpace: "nowrap" }}>{rootText}</div>}
                </div>
                {f.kind === "items" && (
                  <div style={{ position: "absolute", left: x0 + shift + skew * 0.5, width: W, top: y - depthH - (n > 3 ? 104 : 50), display: "flex", flexWrap: "wrap", justifyContent: "center", gap: `${vertical ? 8 : 6}px ${vertical ? 40 : 28}px` }}>
                    {rows.map((r, i) => (
                      <span key={i} style={{ font: `${i === cur ? 600 : 400} ${sub(vertical ? 38 : 30)}px/1.4 ${SANS}`, whiteSpace: "nowrap", color: i === cur ? c.pop : c.sub, borderBottom: `${i === cur ? 3 : 0}px solid ${c.pop}`, opacity: f2(cl((t - when[i]) / 0.3) * dim(i)) }}>{r.name}</span>
                    ))}
                  </div>
                )}
                {f.kind === "kids" && (
                  <div style={{ position: "absolute", left: x0 + shift + skew * 0.5, width: W, top: y - depthH - 50, display: "flex", justifyContent: "center", gap: vertical ? 34 : 22, whiteSpace: "nowrap" }}>
                    {rows[cur].kids.map((kid, j) => <span key={j} style={{ font: `400 ${sub(vertical ? 32 : 26)}px/1.4 ${SANS}`, color: c.sub, opacity: f2(cl((t - f.at - j * 0.12) / 0.3)) }}>{kid}</span>)}
                  </div>
                )}
              </div>
            );
          })}
          <div style={{ position: "absolute", pointerEvents: "auto", left: x0 + skew * 0.5, width: W, top: vertical ? 780 : 860 }}>
            <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${sub(vertical ? 30 : 24)}px ${SANS}`} style={{ textAlign: "center", ...depth(t, 0.3, 0, out) }} />
            {note("center")}
          </div>
        </div>
      </ProField>
    );
  }

  // 默认:横版根在人胸前,枝干贴着下沿走到人两侧再向上分出,人站在结构中间;竖版倒过来,从根垂下几列
  if (vertical) {
    const top = 400;
    const barY = 340;
    const cols = rows.map((_, i) => 90 + ((i + 0.5) * 900) / n);
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? "none" : bandWash(c.wash, a, true)} perspective={1500} origin="50% 20%">
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, pointerEvents: "none", transformOrigin: "50% 340px", transform: `translateZ(${f2(out * -280)}px) rotateY(${f2(sway * 1.2)}deg)` }}>
          {plateAt({ left: 60, right: 60, top: 180, height: 650 })}
          <div style={{ position: "absolute", pointerEvents: "auto", left: 90, right: 90, top: 170, textAlign: "center" }}>{root(72, "center")}</div>
          <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: f2(1 - out) }}>
            <path d={elbow([[540, 290], [540, barY]])} {...draw(0.5, 0.25)} fill="none" stroke={c.acc} strokeWidth={1.5} />
            {cols.map((x, i) => <path key={i} d={elbow([[540, barY], [x, barY], [x, top]])} {...draw(when[i] - 0.25, 0.5)} fill="none" stroke={stroke(i)} strokeWidth={wid(i)} />)}
          </svg>
          {rows.map((r, i) => (
            <div key={i} style={{ position: "absolute", left: cols[i] - 450 / n - 2, width: 900 / n, top: top + 10, textAlign: "center", transform: `translateZ(${f2(i === cur ? 30 * settled : 0)}px)`, opacity: f2(cl((t - when[i]) / 0.25) * (1 - out) * dim(i)) }}>
              <div style={{ font: `${i === cur ? 600 : 500} ${sub(n > 3 ? 30 : 40)}px/1.3 ${SANS}` }}>{r.name}</div>
              {r.kids.map((kid, j) => <div key={j} style={{ font: `400 ${sub(n > 3 ? 24 : 30)}px/1.35 ${SANS}`, color: c.sub, marginTop: 12, opacity: f2(eOut(prog(t, when[i] + 0.25 + j * 0.12, 0.5))) }}>{kid}</div>)}
            </div>
          ))}
          <div style={{ position: "absolute", pointerEvents: "auto", left: 90, right: 90, top: 800 }}>{note("center")}</div>
        </div>
      </ProField>
    );
  }

  // 横版:单数项多放右边。文字贴着人两侧的安全线内收
  const leftN = Math.floor(n / 2);
  const baseY = 926;
  const lx = 610;
  const rx = 1310;
  const sideRows = (count: number, idx: number) => 300 + (count > 1 ? (idx * 380) / (count - 1) : 190);
  const spot = rows.map((_, i) => {
    const isLeft = i < leftN;
    const idx = isLeft ? i : i - leftN;
    const count = isLeft ? leftN : n - leftN;
    return { isLeft, y: sideRows(count, idx) };
  });
  const wash = carrier === "plate" ? "none" : [
    `linear-gradient(0deg,rgba(${c.wash},${f2(0.9 * a)}) 0%,rgba(${c.wash},${f2(0.84 * a)}) 22%,rgba(${c.wash},0) 31%)`,
    `linear-gradient(90deg,rgba(${c.wash},${f2(0.86 * a)}) 0%,rgba(${c.wash},${f2(0.72 * a)}) 26%,rgba(${c.wash},0) 36%,rgba(${c.wash},0) 66%,rgba(${c.wash},${f2(0.72 * a)}) 74%,rgba(${c.wash},${f2(0.86 * a)}) 100%)`,
  ].join(",");
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1600} origin="50% 80%">
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, pointerEvents: "none", transformOrigin: `50% ${baseY}px`, transform: `translateZ(${f2(out * -280)}px) rotateY(${f2(sway * 1.3)}deg) rotateX(${f2(sway * 0.8)}deg)` }}>
        {plateAt({ left: 60, width: 480, top: 280, height: 520 })}
        {plateAt({ right: 60, width: 480, top: 280, height: 520 })}
        {plateAt({ left: 630, width: 660, top: 860, height: 120 })}
        <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: f2(1 - out) }}>
          {rows.map((_, i) => {
            const s = spot[i];
            const x = s.isLeft ? lx : rx;
            return <path key={i} d={elbow([[stage.w / 2 + (s.isLeft ? -180 : 180), baseY], [x, baseY], [x, s.y], [x + (s.isLeft ? -30 : 30), s.y]])} {...draw(when[i] - 0.35, 0.75)} fill="none" stroke={stroke(i)} strokeWidth={wid(i)} />;
          })}
        </svg>
        <div style={{ position: "absolute", pointerEvents: "auto", left: 0, right: 0, top: baseY - 46 - (params.label ? 40 : 0), textAlign: "center" }}>{root(70, "center")}{note("center")}</div>
        {rows.map((r, i) => {
          const s = spot[i];
          const edge = s.isLeft ? { right: stage.w - lx + 46 } : { left: rx + 46 };
          return (
            <div key={i} style={{ position: "absolute", ...edge, top: s.y, height: 0, textAlign: s.isLeft ? "right" : "left", transform: `translateZ(${f2(i === cur ? 40 * settled : 0)}px)`, opacity: f2(cl((t - when[i]) / 0.25) * (1 - out) * dim(i)) }}>
              <div style={{ transform: "translateY(-.72em)", fontSize: sub(40) }}>
                <div style={{ font: `${i === cur ? 600 : 500} ${sub(i === cur ? 52 : 42)}px/1.3 ${SANS}`, whiteSpace: "nowrap" }}>{r.name}</div>
                {r.kids.map((kid, j) => <div key={j} style={{ font: `400 ${sub(30)}px/1.45 ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(eOut(prog(t, when[i] + 0.3 + j * 0.12, 0.5))) }}>{kid}</div>)}
              </div>
            </div>
          );
        })}
      </div>
    </ProField>
  );
}

export const proTreeDef: EffectDef<ProTreeParams> = {
  id: "pro-tree",
  fn: "outline",
  addedAt: "2026-11-01",
  name: "ProTree",
  description: "层级结构 · 根在人胸前,枝干绕到人两侧逐级长出,当前分支加深;也可摊成底部横向提纲,或一层层往上盖的楼板",
  tags: ["生长描画", "逐条落位", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "整件事的结构" },
  defaults: {
    items: "第一部分,要点一,要点二|第二部分,要点一,要点二|第三部分,要点一|第四部分,要点一,要点二",
    title: "",
    label: "",
    note: "",
    current: 2,
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "枝干绕过人两侧", value: "wings" }, { label: "底部横向提纲", value: "band" }, { label: "往上盖的楼板", value: "floors" }]),
    { key: "title", label: "根(留空用第一项)", type: "text" },
    { key: "items", label: "分支(名称,下一级,下一级 用 | 隔开,最多 6 项)", type: "textarea", rows: 4 },
    { key: "current", label: "当前第几项", type: "range", min: 1, max: 6, step: 1 },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "note", label: "提示小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProTree,
};

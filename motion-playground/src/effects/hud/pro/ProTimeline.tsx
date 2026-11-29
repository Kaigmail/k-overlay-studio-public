// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { proFit,
  NUM, ProField, ProLabel, ProPlate, SANS, SIDE_CONTROL, bandWash, cl, depth, eInOut, eOut, f2, prog, proControls, proDefaults, proItems, proPalette, sideWash, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProTimelineParams extends ProCommon {
  side: ProSide;
  /** 约定内容:每行 时间,事件,说明;标题、来源小字 */
  items: string;
  title: string;
  note: string;
  /** 这张卡自己的:小标题、走到每个节点的秒 */
  label: string;
  times: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["rail", "tunnel", "dial"] as const;

/**
 * 时间线:节点不动,镜头动。三种走法:沿底部一条线横移,大字年份在后面慢半拍 /
 * 沿地上的线一路往里走,走过的节点从身边掠过 / 一只大表盘转动,节点转到顶上。
 */
function ProTimeline({ params, playToken }: EffectProps<ProTimelineParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-timeline", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const sub = (px: number) => Math.round(px * itemK);
  const rows = proItems(params.items, 8).map(([time, ev, desc]) => ({ time, ev: ev ?? "", desc: desc ?? "" }));
  const n = Math.max(1, rows.length);
  const end = typeof params.__end === "number" ? params.__end - (params.__start ?? 0) : 8;
  const given = (params.times ?? "").split(/[,，\s]+/).map(Number).filter((x) => Number.isFinite(x) && x > 0);
  // 没给时间就把卡长平分给每个节点,最后一个多停一会儿
  const beat = Math.max(0.9, Math.min(2.2, (end - 2.2) / Math.max(1, n)));
  const when = rows.map((_, i) => given[i] ?? (given.length ? given[given.length - 1] + beat * (i - given.length + 1) : 0.7 + i * beat + v.delay(1)));
  // 镜头在第几个节点,带小数。每一段前半程走,后半程停
  let cam = 0;
  for (let i = 1; i < n; i++) {
    const move = Math.min(0.9, (when[i] - when[i - 1]) * 0.7);
    cam += eInOut(prog(t, when[i] - move, move));
  }
  const reached = (i: number) => eOut(prog(t, when[i] - 0.05, 0.6));
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const land = f2((when[n - 1] ?? 0.7) + 0.6);
  const lab = <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${sub(vertical ? 30 : 24)}px ${SANS}`} style={{ marginBottom: 8, ...depth(t, 0.3, 0, out) }} />;
  const ttl = (px: number) => params.title && <div style={{ font: `600 ${proFit(params.title, Math.round(px * titleK), vertical ? 860 : 540)}px/${f2(1.25 * v.lead)} ${titleFont(look)}`, whiteSpace: "nowrap", ...depth(t, 0.4, 0, out) }}>{params.title}</div>;
  const note = (style?: CSSProperties) => params.note && <div style={{ font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), vertical ? 860 : 540)}px ${SANS}`, color: c.acc, whiteSpace: "nowrap", ...depth(t, (when[n - 1] ?? 1) + 0.2, 0, out, 0.85), ...style }}>{params.note}</div>;
  const mask = (e: number, right = false): CSSProperties => ({ clipPath: `inset(-20% ${right ? 0 : f2((1 - e) * 100)}% -20% ${right ? f2((1 - e) * 100) : 0}%)` });
  const washOf = (w: string) => (carrier === "plate" ? "none" : w);

  if (layout === "tunnel") {
    // 每个节点隔开一段深度,镜头沿 z 走。透视原点偏上,没到的节点沿地上的线缩向远处
    const left = side === "left" && !vertical;
    const gapZ = vertical ? 900 : 760;
    const boxW = vertical ? 880 : 520;
    const baseX = vertical ? 100 : left ? 70 : stage.w - boxW - 70;
    const baseY = vertical ? 560 : 610;
    const vp = { x: baseX + boxW * (left ? 0.72 : 0.28), y: vertical ? 300 : 300 };
    const railX = baseX + (left ? 0 : 0);
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={sideWash(carrier === "plate" ? "scrim" : carrier, c.wash, a, left ? "left" : "right", vertical)} perspective={900} origin={`${vp.x}px ${vp.y}px`}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, pointerEvents: "none", transformOrigin: `${vp.x}px ${vp.y}px`, transform: `translateZ(${f2(out * -400)}px) rotateY(${f2(sway * 2)}deg)` }}>
          <div style={{ position: "absolute", pointerEvents: "auto", left: baseX, width: boxW, top: vertical ? 170 : 130, textAlign: left || vertical ? "left" : "right" }}>{lab}{ttl(vertical ? 62 : 46)}</div>
          {/* 地上的线:从节点脚下一直伸到深处 */}
          <div style={{ position: "absolute", left: railX, top: baseY + 200, width: 2.5, height: gapZ * (n + 1), background: c.acc, transformOrigin: "50% 0", transform: "rotateX(-90deg)", opacity: f2(0.75 * cl((t - 0.2) / 0.5) * (1 - out)) }} />
          {rows.map((r, i) => {
            const z = (cam - i) * gapZ;
            if (z > 620 || z < -gapZ * 3.2) return null;
            const passing = cl(z / 420);
            const far = cl(-z / (gapZ * 3));
            const on = reached(i);
            const op = (1 - passing) * (1 - far * 0.75) * cl((t - 0.3 - i * 0.08) / 0.4) * (1 - out);
            const cur = Math.abs(cam - i) < 0.5;
            return (
              <div key={i} style={{ position: "absolute", left: baseX, top: baseY, width: boxW, transform: `translateZ(${f2(z)}px)`, opacity: f2(op), paddingLeft: 30, borderLeft: `2.5px solid ${cur ? c.pop : c.acc}` }}>
                <div style={{ font: `400 ${proFit(r.time, sub(vertical ? 104 : 84), boxW - 60, 0.4)}px/1.05 ${NUM}`, fontVariantNumeric: "lining-nums", whiteSpace: "nowrap", color: cur ? c.pop : c.sub }}>{r.time}</div>
                {/* 深处的节点只留时间,事件和说明到了才亮,不然透视里会和当前项相叠 */}
                <div style={{ opacity: f2(cl(1 - Math.abs(cam - i) * 1.6)) }}>
                  <div style={{ font: `500 ${proFit(r.ev, sub(vertical ? 44 : 34), vertical ? 760 : 480)}px/1.3 ${SANS}`, marginTop: 8, whiteSpace: "nowrap", ...mask(on) }}>{r.ev}</div>
                  {r.desc && <div style={{ font: `400 ${sub(vertical ? 30 : 24)}px/1.4 ${SANS}`, color: c.sub, marginTop: 6, ...mask(on) }}>{r.desc}</div>}
                </div>
              </div>
            );
          })}
          <div style={{ position: "absolute", pointerEvents: "auto", left: baseX, top: vertical ? 830 : 900 }}>{note()}</div>
        </div>
      </ProField>
    );
  }

  if (layout === "dial") {
    // 圆面本身就是托底;竖版从上往下垂,横版从下往上拱
    const R = vertical ? 1100 : 1560;
    const apex = vertical ? 850 : 800;
    const cx = stage.w / 2;
    const cy = vertical ? apex - R : apex + R;
    const step = vertical ? 30 : 22;
    const rise = eOut(prog(t, 0.05, 0.9)) * (1 - out);
    const rNow = R - (1 - rise) * ((vertical ? apex : stage.h - apex) + 20); // 进退场都整块沉到画面外
    const fill = `rgba(${c.wash},${carrier === "fog" ? 0.95 : 0.9})`;
    const wash = rise > 0 ? `radial-gradient(circle at ${cx}px ${cy}px,${fill} ${f2(rNow - 2)}px,transparent ${f2(rNow)}px)` : "none";
    const dir = vertical ? -1 : 1;
    // 节点的转角:0 = 正对最高点
    const turn = (i: number) => (i - cam) * step + sway * 0.5;
    const place = (deg: number, r: number) => {
      const rad = (deg * Math.PI) / 180;
      return { x: cx + Math.sin(rad) * r, y: cy - dir * Math.cos(rad) * r };
    };
    const inR = R - (vertical ? 56 : 44);
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={wash} perspective={1500}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, pointerEvents: "none", opacity: f2(1 - out) }}>
          <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
            <circle cx={cx} cy={cy} r={rNow - 18} fill="none" stroke={c.line} strokeWidth={1.5} />
            {Array.from({ length: 91 }, (_, g) => {
              const deg = (g - 45) * (step / 5) - (cam * step) % (step / 5) + sway * 0.5;
              const p0 = place(deg, rNow - 18);
              const p1 = place(deg, rNow - 26);
              return <line key={g} x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={c.line} strokeWidth={1} />;
            })}
          </svg>
          {/* 指针:钉在最高点不动,表盘从它下面转过去 */}
          <div style={{ position: "absolute", left: cx - 1.5, top: vertical ? apex - 42 : apex - 8, width: 3, height: 50, background: c.ink, opacity: f2(cl((t - 0.5) / 0.3)) }} />
          {rows.map((r, i) => {
            const deg = turn(i);
            if (Math.abs(deg) > 44) return null;
            const p = place(deg, vertical ? inR - 90 : inR);
            const cur = Math.abs(cam - i) < 0.5;
            const on = reached(i);
            const near = 1 - cl(Math.abs(deg) / step);
            return (
              <div key={i} style={{ position: "absolute", left: p.x, top: p.y, width: 0, height: 0, transform: `rotate(${f2(deg * dir)}deg)`, opacity: f2((0.3 + 0.7 * near) * cl((t - 0.4) / 0.4)) }}>
                <div style={{ position: "absolute", left: -360, width: 720, top: vertical ? -280 : 8, textAlign: "center" }}>
                  <div style={{ font: `400 ${sub(cur ? (vertical ? 92 : 68) : vertical ? 54 : 42)}px/1.05 ${NUM}`, fontVariantNumeric: "lining-nums", color: cur ? c.pop : c.sub }}>{r.time}</div>
                  <div style={{ font: `500 ${sub(vertical ? 42 : 32)}px/1.3 ${SANS}`, marginTop: 6, whiteSpace: "nowrap", opacity: f2(on * cl(1 - Math.abs(cam - i) * 1.6)) }}>{r.ev}</div>
                  {r.desc && <div style={{ font: `400 ${proFit(r.desc, sub(vertical ? 30 : 24), vertical ? 640 : 420)}px/1.35 ${SANS}`, color: c.sub, marginTop: 2, whiteSpace: "nowrap", opacity: f2(cur ? on : 0) }}>{r.desc}</div>}
                </div>
              </div>
            );
          })}
          {/* 横版的角上圆面盖不到,标题留在圆面中央的最下方 */}
          <div style={{ position: "absolute", pointerEvents: "auto", ...(vertical ? { left: 90, top: 150 } : { left: 0, right: 0, bottom: 22, textAlign: "center" }) }}>
            {vertical && lab}{ttl(vertical ? 58 : 30)}{vertical && note({ marginTop: 6 })}
          </div>
        </div>
      </ProField>
    );
  }

  // 默认:底部一条线向两头伸出画面,镜头沿线横移;后面的大字年份走得慢一半,看得出前后
  const gap = vertical ? 620 : 700;
  const focus = vertical ? 100 : 330;
  const railY = vertical ? 520 : 890;
  const shift = focus - cam * gap;
  const edgeFade = `linear-gradient(90deg,transparent 0,#000 ${vertical ? 40 : 80}px,#000 calc(100% - ${vertical ? 40 : 120}px),transparent 100%)`;
  const curRow = rows[Math.min(n - 1, Math.round(cam))];
  const ghostX = (vertical ? 60 : 660) - (cam - Math.round(cam)) * gap * 0.5;
  const span = (n - 1) * gap;
  const drawn = eOut(prog(t, 0.2, 1.0));
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={washOf(bandWash(c.wash, a, vertical))} perspective={1500} origin={vertical ? "50% 20%" : "50% 80%"}>
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, pointerEvents: "none", transformOrigin: `50% ${railY}px`, transform: `translateZ(${f2(out * -280)}px) rotateX(${f2(vertical ? 0 : 3 + sway)}deg) rotateY(${f2(sway * 1.2)}deg)` }}>
        {carrier === "plate" && <div style={{ position: "absolute", ...(vertical ? { left: 46, right: 46, top: 190, height: 590 } : { left: 46, right: 46, top: 800, height: 220 }) }}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>}
        {/* 裁切框比画面窄一点:整块微微转动时,线不会真的伸出画布 */}
        <div style={{ position: "absolute", left: 30, top: 0, width: stage.w - 60, height: stage.h, overflow: "hidden", maskImage: edgeFade, WebkitMaskImage: edgeFade }}>
          <div style={{ position: "absolute", left: -30, top: 0, width: stage.w, height: stage.h }}>
          {/* 后层大字:慢半拍,换节点时淡换 */}
          <div style={{ position: "absolute", left: ghostX, top: vertical ? railY - 420 : railY - 158, font: `400 ${vertical ? 300 : 210}px/1 ${NUM}`, fontVariantNumeric: "lining-nums", color: c.pop, opacity: f2(0.13 * (1 - 2 * Math.abs(cam - Math.round(cam))) * cl((t - 0.5) / 0.5) * (1 - out)), whiteSpace: "nowrap" }}>{curRow?.time}</div>
          <div style={{ position: "absolute", left: shift - stage.w, top: railY, width: (span + stage.w * 2) * drawn, height: 1.5, background: c.line, opacity: f2(1 - out) }} />
          <div style={{ position: "absolute", left: shift - stage.w, top: railY - 1, width: stage.w + cam * gap, height: 3, background: c.acc, opacity: f2(drawn * (1 - out)) }} />
          {/* 刻度跟着线走,横移时最显动感 */}
          {Array.from({ length: Math.max(0, (n + 3) * 7) }, (_, g) => {
            const x = shift - gap * 1.5 + (g * gap) / 7;
            if (x < -20 || x > stage.w + 20) return null;
            return <div key={g} style={{ position: "absolute", left: x, top: railY, width: 1, height: 10, background: c.line, opacity: f2(drawn * (1 - out)) }} />;
          })}
          {rows.map((r, i) => {
            const x = shift + i * gap;
            if (x < -gap || x > stage.w + 100) return null;
            const on = reached(i);
            const cur = Math.abs(cam - i) < 0.5;
            const dim = cur ? 1 : i < cam ? 0.5 : 0.75;
            return (
              <div key={i} style={{ position: "absolute", left: x, top: railY, opacity: f2(dim * (1 - out) * cl((t - 0.4) / 0.4)), width: gap - 60 }}>
                <div style={{ position: "absolute", left: -7, top: -7, width: 14, height: 14, borderRadius: "50%", background: i <= cam + 0.3 ? c.ink : "transparent", border: `2px solid ${i <= cam + 0.3 ? c.ink : c.acc}`, boxSizing: "border-box", transform: `scale(${f2(1 + 0.5 * on * (cur ? 1 : 0))})` }} />
                <div style={{ position: "absolute", left: 0, bottom: 18, font: `400 ${sub(cur ? (vertical ? 92 : 70) : vertical ? 60 : 48)}px/1 ${NUM}`, fontVariantNumeric: "lining-nums", whiteSpace: "nowrap", color: cur ? c.pop : c.sub }}>{r.time}</div>
                <div style={{ position: "absolute", left: 0, top: 20, ...mask(on) }}>
                  <div style={{ font: `500 ${sub(vertical ? 44 : 36)}px/1.3 ${SANS}`, whiteSpace: "nowrap" }}>{r.ev}</div>
                  {r.desc && <div style={{ font: `400 ${proFit(r.desc, sub(vertical ? 30 : 26), vertical ? 760 : 520)}px/1.4 ${SANS}`, color: c.sub, marginTop: 4, whiteSpace: "nowrap" }}>{r.desc}</div>}
                </div>
              </div>
            );
          })}
          </div>
        </div>
        <div style={{ position: "absolute", pointerEvents: "auto", ...(vertical ? { left: 100, top: 170 } : { right: 110, top: 780, textAlign: "right" }) }}>
          {lab}{ttl(vertical ? 62 : 34)}{note({ marginTop: 6 })}
        </div>
      </div>
    </ProField>
  );
}

export const proTimelineDef: EffectDef<ProTimelineParams> = {
  id: "pro-timeline",
  fn: "timeline",
  addedAt: "2026-11-01",
  name: "ProTimeline",
  description: "时间线 · 镜头沿底部的线横移,节点依次展开,大字时间在后层慢半拍;也可沿地上的线往里走,或转动大表盘",
  tags: ["推近定格", "逐条落位", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "事情是这样走的" },
  defaults: {
    side: "right",
    items: "第一阶段,先做这件事,这里写一句说明|第二阶段,接着做这件事,这里写一句说明|第三阶段,最后做这件事,这里写一句说明",
    title: "",
    note: "",
    label: "",
    times: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "沿底部的线横移", value: "rail" }, { label: "沿地上的线往里走", value: "tunnel" }, { label: "转动的大表盘", value: "dial" }]),
    SIDE_CONTROL,
    { key: "items", label: "节点(时间,事件,说明 用 | 隔开,说明可空,最多 8 个)", type: "textarea", rows: 4 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    { key: "times", label: "走到每个节点的秒(逗号分隔,可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProTimeline,
};

import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { listNumberRows, parseCardNumber } from "../../cardNumber";
import { commonValues } from "../../cardNumber";
import { clipEm, colorControl, eBack, eIn, holdBelowChin, emW, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, KIT_CONTROLS, KIT_DEFAULTS, polyCss, prog, resolveKit, ScrapBlock, ScrapStage, Stroke, tornLine, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapReceiptParams extends Record<string, unknown> {
  hand: ScrapHand;
  value: string;
  unit: string;
  label: string;
  note: string;
  /** 明细(名称,金额;用 | 分开),额外内容 */
  items: string;
  /** 版式:长票从底边吐出 / 撕下一截 */
  layout: "long" | "stub";
  position: "left" | "right";
  color: string;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

const MONO = 'Menlo,"PingFang SC","思源黑体",monospace';
/** 锯齿边:热敏纸被切刀切开的那种 */
const zig = (w: number, y: number, up: boolean, tooth = 18) => {
  const n = Math.round(w / tooth), pts: [number, number][] = [];
  for (let i = 0; i <= n * 2; i++) pts.push([(i / (n * 2)) * w, y + (i % 2 ? (up ? -9 : 9) : 0)]);
  return pts;
};
/** 条形码:一组固定的粗细,看着像真票 */
const Barcode = ({ w, h, kit }: { w: number; h: number; kit: { rnd: (n: number) => number } }) => {
  let x = 0, i = 0;
  const bars: { x: number; w: number }[] = [];
  while (x < w) { const bw = 2 + kit.rnd(i * 1.7) * 7; bars.push({ x, w: bw }); x += bw + 3 + kit.rnd(i * 2.9) * 5; i++; }
  return <svg width={w} height={h} style={{ display: "block" }} aria-hidden>{bars.filter((b) => b.x + b.w <= w).map((b, j) => <rect key={j} x={b.x} width={b.w} height={h} fill="currentColor" />)}</svg>;
};

/** 小票合计:票从画面底边一行行吐上来,先印的被顶到最高处,印到合计,红笔甩一个圈。退场一把抽回机器里 */
function ScrapReceipt({ params, playToken }: EffectProps<ScrapReceiptParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const stub = params.layout === "stub";
  const unit = String(params.unit ?? "").trim(), label = String(params.label ?? "").trim(), note = String(params.note ?? "").trim();
  const value = String(params.value ?? "").trim();
  const shown = `${value}${unit}`;
  const pen = String(params.color || kit.readable(kit.sheet, kit.accent, kit.sheetInk));
  const toRight = !v && params.position === "right";

  const W = stub ? (v ? 720 : 500) : v ? 470 : 440;
  const pad = 30, inW = W - pad * 2;
    const rowFs = Math.max(26, Math.min(30 * is, 30));
  const rowH = rowFs * 1.5;
  const hasRows = !!String(params.items ?? "").trim();
  // 撕下一截地方小:有明细时合计字小一号,留出明细的行。字宽只占 82%,红圈才有地方绕,不压字
  const vf = Math.max(30, Math.min((stub ? (hasRows ? 74 : 124) : 104) * ts, (inW * 0.82) / Math.max(1, emW(shown) * 1.04)));
  // 竖版长票不能顶到下巴:选填字压到一行,明细按剩下的高度放,放不下的并成「其余」
  const tight = v || stub;
  const lf = flowRows([label], inW, tight ? 40 : 72, 32 * is, 26, 1.2);
  const labelRows = label ? lf.blocks[0] : [];
  const nf = flowRows([note], inW, tight ? 36 : 100, 28 * is, 26, 1.25);
  const noteRows = note ? nf.blocks[0] : [];
  const fixedH = (stub ? 0 : 46) + 20 + (labelRows.length ? labelRows.length * lf.fs * 1.2 + 4 : 0) + vf * 1.46 + (noteRows.length ? noteRows.length * nf.fs * 1.25 + 8 : 0) + (stub ? 50 : 86) + 56;
  // 明细与合计不符时单列差额，保留输入的合计。
  const totalNum = parseCardNumber(value);
  const sumNums = commonValues(listNumberRows(params.items).map((r) => r.num));
  const sum = sumNums.length && sumNums.every((x) => x != null) ? sumNums.reduce<number>((a, b) => a + (b as number), 0) : null;
  const scale = totalNum && listNumberRows(params.items).every((r) => (r.num?.unit ?? "") === (totalNum.unit ?? "")) ? 1 : 0;
  const diff = sum != null && totalNum && scale ? Math.round((totalNum.value - sum) * 100) / 100 : 0;
  const diffRow = diff && Math.abs(diff) > Math.abs(totalNum!.value) * 0.001 ? { name: "差额", val: `${diff > 0 ? "+" : ""}${diff.toLocaleString("en-US")}` } : null;
  const room = Math.max(1, Math.floor(((stub ? (v ? 410 : 460) : v ? 610 : 900) - fixedH) / rowH) - (diffRow ? 1 : 0));
  const all = listNumberRows(params.items);
  const nums = commonValues(all.map((r) => r.num));
  const over = all.length > room;
  const keep = over ? all.slice(0, room - 1) : all;
  const restVal = over && nums.slice(room - 1).every((x) => x != null) ? nums.slice(room - 1).reduce<number>((a, b) => a + (b as number), 0) : null;
  const rows = [...keep.map((r) => ({ name: r.label, val: r.raw })), ...(over ? [{ name: `其余 ${all.length - room + 1} 项`, val: restVal == null ? "" : String(Math.round(restVal * 100) / 100) }] : []), ...(diffRow ? [diffRow] : [])];
  const valRows = emW(shown) * vf * 1.04 > inW ? [clipEm(shown, inW / vf / 1.04)] : [shown];

  // 一行行从上往下排:每一项是一次打印
  type Line = { key: string; h: number; el: React.ReactNode };
  const dash = <div style={{ height: 0, borderTop: "3px dashed currentColor", opacity: 0.55 }} />;
  const lines: Line[] = [];
  if (!stub) lines.push({ key: "top", h: 46, el: <div style={{ letterSpacing: 8, fontSize: 26, lineHeight: "40px", opacity: 0.55, whiteSpace: "nowrap", overflow: "hidden" }}>{"* ".repeat(Math.floor(inW / 48)).trim()}</div> });
  rows.forEach((r, i) => {
    const valW = emW(r.val) * rowFs * 1.02;
    lines.push({ key: `r${i}`, h: rowH, el: (
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: rowFs, lineHeight: `${rowH}px`, whiteSpace: "nowrap" }}>
        <span>{clipEm(r.name, (inW - valW - 12) / rowFs / 1.04)}</span><span>{r.val}</span>
      </div>
    ) });
  });
  if (rows.length) lines.push({ key: "d", h: 20, el: <div style={{ paddingTop: 8 }}>{dash}</div> });
  if (labelRows.length) lines.push({ key: "lb", h: labelRows.length * lf.fs * 1.2 + 4, el: <div style={{ fontSize: lf.fs, lineHeight: 1.2, whiteSpace: "nowrap", fontWeight: 700 }}>{labelRows.map((s, i) => <div key={i}>{s}</div>)}</div> });
  const totalH = vf * 1.46;
  lines.push({ key: "val", h: totalH, el: <div style={{ fontSize: vf, lineHeight: `${totalH}px`, fontWeight: 800, whiteSpace: "nowrap", textAlign: "center" }}>{valRows[0]}</div> });
  if (noteRows.length) lines.push({ key: "nt", h: noteRows.length * nf.fs * 1.25 + 8, el: <div style={{ fontSize: nf.fs, lineHeight: 1.25, paddingTop: 8, whiteSpace: "nowrap", textAlign: "center" }}>{noteRows.map((s, i) => <div key={i}>{s}</div>)}</div> });
  lines.push({ key: "bar", h: stub ? 50 : 86, el: <div style={{ paddingTop: 16 }}><Barcode w={inW} h={stub ? 30 : 56} kit={kit} /></div> });

  let acc = 0;
  const placed = lines.map((l) => { const y = acc; acc += l.h; return { ...l, y }; });
  const contentH = acc;
  const topPad = 26;
  const H = topPad + contentH + (stub ? 28 : 30);
  const edge = stage.h;
  const X = v ? (stub ? 60 : stage.w - W - 40) : toRight ? stage.w - W - (stub ? 56 : 90) : stub ? 56 : 90;
  const Y = stub ? (v ? 1296 : Math.min(560, 1000 - H)) : edge - H;
  const valLine = placed.find((l) => l.key === "val")!;

  const step = Math.min(0.2, 1.1 / lines.length);
  const printAt = lines.map((_, i) => 0.08 + i * step);
  const printed = printAt[printAt.length - 1] + 0.16;
  const circleAt = printed + 0.06;
  const done = circleAt + 0.5;
  const t = fitClock(clock.t, clock.D, done + 0.5);
  const ex = Number.isFinite(clock.D) ? prog(clock.t, clock.D - 0.32, clock.D - 0.02) : 0;

  // 长票:吐出的高度 = 已经印完的行。一行一下,带一点卡顿
  let rise = 0;
  placed.forEach((l, i) => { rise += l.h * eOut(prog(t, printAt[i], printAt[i] + step * 0.82)); });
  const longShift = (contentH - rise) + (H + 40) * eIn(ex);
  const stubK = eBack(prog(t, 0, 0.3));
  const shift = stub ? (1 - stubK) * 60 + eIn(ex) * (stage.h - Y + 80) : longShift;
  const rot = stub ? kit.rot(toRight ? 2 : -2, 1, 2) + eIn(ex) * (toRight ? 22 : -22) : kit.rot(toRight ? 0.9 : -0.9, 1, 1.2);
  const tilt = Math.sin(t * 2.1) * (stub ? 0 : 0.18);
  const clip = stub
    ? polyCss([...zig(W, 9, false), ...tornLine(W, H, 0, H, 7 + kit.seed, 3, 14)])
    : polyCss([...zig(W, 9, false), [W, H], [0, H]]);
  const circleK1 = prog(t, circleAt, circleAt + 0.3), circleK2 = prog(t, circleAt + 0.26, circleAt + 0.46);
  const cy = topPad + valLine.y + valLine.h / 2;
  // 圈是椭圆:要把字的四个角都包进去,半宽要比字宽的一半再多两成
  const tw = (Math.min(inW, emW(valRows[0]) * vf * 1.04) / 2) * 1.2 + 14, th = valLine.h / 2;
  const cx = W / 2;
  const ring1 = `M${f2(cx - tw * 0.2)} ${f2(cy - th)}C${f2(cx + tw * 0.8)} ${f2(cy - th * 1.2)} ${f2(cx + tw * 1.06)} ${f2(cy - th * 0.3)} ${f2(cx + tw)} ${f2(cy + th * 0.2)}C${f2(cx + tw * 0.9)} ${f2(cy + th * 1.1)} ${f2(cx - tw * 0.6)} ${f2(cy + th * 1.14)} ${f2(cx - tw)} ${f2(cy + th * 0.3)}C${f2(cx - tw * 1.12)} ${f2(cy - th * 0.7)} ${f2(cx - tw * 0.4)} ${f2(cy - th * 1.1)} ${f2(cx + tw * 0.14)} ${f2(cy - th * 1.04)}`;
  const ring2 = `M${f2(cx + tw * 0.14)} ${f2(cy - th * 1.04)}C${f2(cx + tw * 0.7)} ${f2(cy - th * 1.02)} ${f2(cx + tw * 1.02)} ${f2(cy - th * 0.46)} ${f2(cx + tw * 1.04)} ${f2(cy + th * 0.04)}`;

  return (
    <ScrapStage kit={kit} lands={f2(circleAt + 0.3)} className="skb-rcp" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={stub ? H : stage.h - Y} edge={stub ? undefined : "bottom"} ways={v || !stub ? [] : undefined} bleed={stub ? 30 : 0}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: t <= 0 ? 0 : 1, transformOrigin: "50% 100%", transform: `translateY(${f2(shift)}px) rotate(${f2(rot + tilt)}deg)`, filter: "drop-shadow(0 12px 14px rgba(20,12,4,.4))" }}>
          <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, background: kit.sheet, color: kit.sheetInk, fontFamily: MONO, clipPath: clip }}>
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(40,30,20,.13), transparent 70px, transparent 62%, rgba(40,30,20,.08))" }} />
            {placed.map((l, i) => (
              <div key={l.key} style={{ position: "absolute", left: pad, width: inW, top: topPad + l.y, height: l.h, opacity: prog(t, printAt[i], printAt[i] + 0.02) }}>{l.el}</div>
            ))}
          </div>
          <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} aria-hidden>
            <g fill="none" stroke={pen} strokeWidth="7" strokeLinecap="round">
              <Stroke k={circleK1} d={ring1} />
              <Stroke k={circleK2} d={ring2} />
            </g>
          </svg>
          {stub && <div style={{ position: "absolute", left: W / 2 - 80, top: -22, width: 160, height: 46, background: kit.tape, transform: `rotate(${f2(kit.rot(-3, 3, 3))}deg)` }} />}
        </div>
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapReceiptDef: EffectDef<ScrapReceiptParams> = {
  id: "scrap-receipt",
  hideControls: ["hand", "kDisplay", "kTexture", "kShape", "kEdge"],
  addedAt: "2026-11-02",
  name: "ScrapReceipt",
  description: "小票合计 · 热敏小票从画面底边一行行吐上来,印到合计,红笔甩一个圈,退场抽回去;也可撕下一截贴在角上",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "metric",
  holdZone: (p, ratio) => {
    if (p.layout === "stub") return holdBelowChin(p, ratio);
    const W = ratio === "v" ? 470 : 440;
    const H = ratio === "v" ? 620 : 800;
    const sh = ratio === "v" ? 1920 : 1080, sw = ratio === "v" ? 1080 : 1920;
    const x = ratio === "v" ? sw - W - 40 : p.position === "right" ? sw - W - 90 : 90;
    return { x, y: sh - H, w: W, h: H };
  },
  demo: { label: "这个月总共", unit: "元", note: "还没算上时间", items: "工具订阅,1,200|外包剪辑,3,000|素材,480" },
  defaults: { ...KIT_DEFAULTS, hand: "", value: "4,680", unit: "", label: "", note: "", items: "", layout: "long", position: "right", color: "", titleSize: 100, itemSize: 100 },
  controls: [
    { key: "value", label: "数字", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "label", label: "合计上面那行(可空)", type: "text" },
    { key: "note", label: "票尾一句(可空)", type: "text" },
    { key: "items", label: "明细(名称,金额;用 | 分开,可空;放不下的并成「其余」)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "长票从底边吐出", value: "long" }, { label: "撕下一截贴上", value: "stub" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    colorControl("color", "圈的颜色(空 = 跟随)"),
    { key: "titleSize", label: "数字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "小字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapReceipt,
};

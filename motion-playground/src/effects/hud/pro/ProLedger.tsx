import { parseCardNumber } from "../../cardNumber";
// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  NUM, ProBand, ProLabel, ProPlate, ProSpace, SANS, SIDE_CONTROL, depth, eOut, f2, prog, proControls, proDefaults, proPalette, titleFont, usePro,
  type ProCommon, type ProSide, proNumbers,
} from "./libraryKit";

export interface ProLedgerParams extends ProCommon {
  side: ProSide;
  /** 约定内容:总数(留空就把明细加起来)、单位、小标题、来源小字 */
  value: string;
  unit: string;
  label: string;
  note: string;
  /** 这张卡自己的:标题、明细(名称,金额|名称,金额)、总数的说明、每行出现的秒 */
  title: string;
  items: string;
  totalLabel: string;
  times: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["list", "hero", "strip"] as const;

const parseRows = (s: string) => proNumbers(s, 6, { how: "sum" });

/**
 * 逐行合计:一行行进场,合计跟着涨;最后一行落定时合计轻轻顶一下。
 * 版式:明细在上合计在下 / 大合计在上明细作注 / 通栏横排。只给总数时没有明细,总数自己滚上去。
 */
const DEMO_ITEMS = "第一项费用,30000|第二项费用,20000|第三项费用,8000";

/** value 留空时总数是明细加出来的。换到别的 metric 卡前算好,否则带过去的是空值,数字就丢了 */
function ledgerContentOut(p: Record<string, unknown>) {
  const given = String(p.value ?? "").trim();
  if (given) return p;
  const { rows, same } = parseRows(String(p.items ?? "").trim() || DEMO_ITEMS);
  if (!same) return p; // 单位不一样加不出总数
  const decimals = Math.max(0, ...rows.map((r) => r.dec));
  const sum = rows.reduce((a, r) => a + r.value, 0);
  return { ...p, value: sum.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) };
}

function ProLedger({ params, playToken }: EffectProps<ProLedgerParams>) {
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-ledger", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const { rows, same } = parseRows(params.items);
  const title = params.title || "";
  const given = (params.times ?? "").split(/[,，\s]+/).map(Number).filter((n) => Number.isFinite(n) && n > 0);
  const when = rows.map((_, i) => (given[i] ?? (given.length ? given[given.length - 1] + 0.6 * (i - given.length + 1) : 1 + i * 0.6)) + v.delay(i));
  const last = when[when.length - 1] ?? 0.9;
  const rawValue = String(params.value ?? "").trim();
  const numeric = (rawValue === "" && (same || !rows.length)) || /^[\d.,，]+$/.test(rawValue);
  const fixed = parseCardNumber(rawValue)?.value ?? 0;
  const decimals = rawValue ? (rawValue.split(".")[1]?.length ?? 0) : Math.max(0, ...rows.map((r) => r.dec));
  const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const grown = (i: number) => rows[i].value * eOut(prog(t, when[i], 0.6));
  const sum = rows.reduce((a, r) => a + r.value, 0);
  const final = rawValue ? fixed : sum;
  // 明细涨到哪,总数涨到哪;没明细就自己滚上去
  const share = sum > 0 ? rows.reduce((a, _, i) => a + grown(i), 0) / sum : eOut(prog(t, 0.5, 1.1));
  const totalText = numeric ? money(final * share) : rawValue;
  const finalText = numeric ? money(final) : rawValue;
  const bump = 1 + 0.05 * Math.sin(prog(t, last + 0.3, 0.5) * Math.PI);
  const front = carrier === "plate" ? 60 : 0;
  const sub = (px: number) => Math.round(px * itemK);
  const totalCaption = [params.totalLabel || (rows.length ? "合计" : ""), params.unit && `（${params.unit}）`].filter(Boolean).join("");
  const labelNode = (at: number) => (
    <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${sub(vertical ? 36 : 28)}px ${SANS}`} style={depth(t, at, front, out)} />
  );
  const lineFrom = carrier === "behind" && !vertical ? (side === "left" ? "0%" : "-75%") : "0%";
  const lineSpan = carrier === "behind" && !vertical ? 175 : 100;
  const rule = (at: number, h: number, color: string) => (
    <div style={{ height: h, background: color, opacity: f2(1 - out), marginLeft: side === "left" ? 0 : lineFrom, width: `${f2(lineSpan * eOut(prog(t, at, 0.8)))}%`, transform: `translateZ(${front}px)` }} />
  );
  const big = (base: number, room: number) => Math.min(base * titleK, Math.floor((room / Math.max(4, finalText.length)) * 1.9));
  const number = (px: number, align: "left" | "right" = side === "left" ? "left" : "right") => (
    <div style={{ font: `400 ${px}px/1.1 ${NUM}`, fontVariantNumeric: "lining-nums tabular-nums", color: c.pop, whiteSpace: "nowrap", transform: `scale(${f2(bump)})`, transformOrigin: align === "left" ? "0% 60%" : "100% 60%", textAlign: align }}>
      {totalText}
    </div>
  );
  const noteNode = params.note && (
    <div style={{ font: `400 ${sub(vertical ? 36 : 24)}px ${SANS}`, color: c.acc, marginTop: vertical ? 10 : 20, opacity: f2((vertical ? 1 : 0.8) * prog(t, last + 0.5, 0.5) * (1 - out)), transform: `translateZ(${front}px)` }}>{params.note}</div>
  );
  const titleNode = title && (
    <div style={{ font: `600 ${Math.round((vertical ? 68 : 58) * titleK)}px/${f2(1.25 * v.lead)} ${titleFont(look)}`, marginTop: 14, marginBottom: 30, ...depth(t, 0.45, front, out) }}>{title}</div>
  );
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;
  const row = (r: (typeof rows)[number], i: number, h: number, small = false) => (
    <div key={i}>
      <div className="pro-row" style={{ height: h - 1 }}>
        <span style={{ font: `400 ${sub((vertical ? 36 : 30) * (small ? 0.8 : 1))}px ${SANS}`, color: c.sub, ...depth(t, when[i], front, out) }}>{r.name}</span>
        <span style={{ font: `400 ${sub((vertical ? 44 : 38) * (small ? 0.8 : 1))}px ${NUM}`, fontVariantNumeric: "lining-nums tabular-nums", ...depth(t, when[i], front, out) }}>{rows[i].text(eOut(prog(t, when[i], 0.6)))}</span>
      </div>
      {rule(when[i] + 0.1, 1, i === rows.length - 1 ? c.acc : c.line)}
    </div>
  );

  if (layout === "strip") {
    return (
      <ProBand t={t} out={out} carrier={carrier} vars={offsetVars(params)} look={look} v={v} land={f2(last + 0.6)}>
        {plate}
        {labelNode(0.35)}
        {titleNode}
        {rule(0.7, v.rule, c.pop)}
        <div style={{ display: "flex", flexDirection: vertical ? "column" : "row", alignItems: vertical ? "stretch" : "flex-end", justifyContent: "space-between", gap: vertical ? 16 : 60, marginTop: vertical ? 18 : 30, transformStyle: "preserve-3d" }}>
          {rows.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${vertical ? 2 : Math.min(rows.length, 3)},minmax(0,1fr))`, columnGap: 44, rowGap: vertical ? 10 : 22, flex: 1, transformStyle: "preserve-3d" }}>
              {rows.map((r, i) => (
                <div key={i} style={{ whiteSpace: "nowrap", ...depth(t, when[i], front, out) }}>
                  <div style={{ font: `400 ${sub(vertical ? 32 : 26)}px ${SANS}`, color: c.sub }}>{r.name}</div>
                  <div style={{ font: `400 ${sub(vertical ? 50 : 46)}px ${NUM}`, fontVariantNumeric: "lining-nums tabular-nums", marginTop: 6 }}>{rows[i].text(eOut(prog(t, when[i], 0.6)))}</div>
                </div>
              ))}
            </div>
          )}
          <div style={{ flex: "none", ...depth(t, when[0] ?? 0.6, front + 40, out) }}>
            {totalCaption && <div style={{ font: `500 ${sub(vertical ? 36 : 26)}px ${SANS}`, color: c.acc, textAlign: vertical ? "left" : "right", marginBottom: 6 }}>{totalCaption}</div>}
            {number(big(vertical ? 120 : 128, vertical ? 880 : 620), vertical ? "left" : "right")}
          </div>
        </div>
        {noteNode}
      </ProBand>
    );
  }

  const hero = layout === "hero";
  // 竖版要在托底收尾(y≈800)之前收完,来源小字才不会落到淡的地方
  const rowH = (hero ? 62 : rows.length > 4 ? (vertical ? 58 : 72) : vertical ? 70 : 92) * itemK;
  const totalBlock = (
    <>
      {totalCaption && <div style={{ font: `500 ${sub(vertical ? 36 : 28)}px ${SANS}`, color: c.acc, marginTop: hero ? 10 : vertical ? 14 : 34, ...depth(t, when[0] ?? 0.6, front, out) }}>{totalCaption}</div>}
      <div className="pro-total-wrap" style={depth(t, when[0] ?? 0.6, front + (vertical ? 0 : 50), out)}>
        {number(hero ? big(vertical ? 220 : 190, vertical ? 880 : 560) : big(vertical ? 132 : 140, vertical ? 880 : 490))}
      </div>
    </>
  );
  return (
    <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={f2(last + 0.6)}>
      {plate}
      {labelNode(0.35)}
      {titleNode}
      {hero && totalBlock}
      {rule(0.7, v.rule, c.pop)}
      {rows.map((r, i) => row(r, i, rowH, hero))}
      {!hero && totalBlock}
      {noteNode}
    </ProSpace>
  );
}

export const proLedgerDef: EffectDef<ProLedgerParams> = {
  id: "pro-ledger",
  fn: "metric",
  contentOut: ledgerContentOut,
  addedAt: "2026-11-01",
  name: "ProLedger",
  description: "逐行合计 · 费用一行行从画面深处进场,合计跟着涨;无底板,文字站在空间里",
  tags: ["滚动计数", "逐条落位", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { label: "费用示例", unit: "元", note: "示例数据，请换成你的真实数字和来源", items: DEMO_ITEMS, title: "一笔费用怎么算" },
  defaults: {
    side: "right",
    value: "",
    unit: "",
    label: "",
    note: "",
    title: "",
    items: "",
    totalLabel: "",
    times: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "明细在上,合计压轴", value: "list" }, { label: "大合计在上,明细作注", value: "hero" }, { label: "通栏横排", value: "strip" }]),
    SIDE_CONTROL,
    { key: "label", label: "小标题", type: "text" },
    { key: "title", label: "标题", type: "text" },
    { key: "items", label: "明细(名称,金额 用 | 隔开,最多 6 项,可空)", type: "textarea", rows: 4 },
    { key: "value", label: "总数(留空 = 把明细加起来)", type: "text" },
    { key: "unit", label: "单位", type: "text" },
    { key: "totalLabel", label: "总数的说明", type: "text" },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    { key: "times", label: "每行出现的秒(逗号分隔,可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProLedger,
};

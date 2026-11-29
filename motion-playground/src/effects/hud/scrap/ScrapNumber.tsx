import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { colorControl, eIn, emW, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, KIT_CONTROLS, KIT_DEFAULTS, polyCss, prog, resolveKit, ScrapBlock, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapNumberParams extends Record<string, unknown> {
  hand: ScrapHand;
  value: string;
  unit: string;
  label: string;
  note: string;
  /** 版式:模切贴纸(直接写在画面上) / 账本纸 */
  layout: "sticker" | "ledger";
  position: "left" | "right";
  color: string;
  titleSize: number;
  itemSize: number;
  at: number;
  __start?: number;
  __end?: number;
}

/** 单笔数字:每个字符是几笔,每笔一条路径(一条路径多段时虚线动画会断),都在 100×140 的格子里 */
const GLYPHS: Record<string, { w: number; s: string[] }> = {
  "0": { w: 102, s: ["M58 14C30 12 14 44 14 74C14 106 30 128 52 126C76 124 90 94 88 62C86 34 74 14 50 16"] },
  "1": { w: 76, s: ["M18 36C28 30 36 22 42 12C40 50 40 90 42 128"] },
  "2": { w: 102, s: ["M16 42C20 20 40 10 58 14C80 18 86 42 72 62C58 82 34 104 14 126C40 122 66 122 90 124"] },
  "3": { w: 100, s: ["M20 24C36 8 72 8 78 32C82 52 62 64 44 66C70 64 90 78 86 102C82 128 40 134 16 114"] },
  "4": { w: 104, s: ["M62 12C50 40 30 66 12 88C38 86 66 84 92 84", "M68 46C66 72 66 100 68 130"] },
  "5": { w: 100, s: ["M80 14C60 14 42 14 28 16C26 34 24 50 22 66C38 54 62 52 76 68C92 88 82 120 52 126C36 128 22 122 14 110"] },
  "6": { w: 100, s: ["M72 14C44 24 20 56 16 88C14 114 30 128 50 126C74 124 86 102 78 84C68 66 40 66 20 88"] },
  "7": { w: 100, s: ["M12 18C38 14 64 14 90 16C72 50 52 88 42 130"] },
  "8": { w: 100, s: ["M70 26C58 8 26 10 24 34C22 56 78 68 82 96C84 122 52 132 32 122C10 110 18 82 44 66C66 52 80 42 70 26"] },
  "9": { w: 100, s: ["M78 40C72 14 32 8 22 34C14 58 50 72 78 40C80 72 76 102 62 130"] },
  ".": { w: 44, s: ["M20 118C24 114 28 120 24 124C20 127 16 122 20 118"] },
  ",": { w: 44, s: ["M26 114C28 124 24 134 14 140"] },
  "+": { w: 92, s: ["M14 72C36 70 58 70 80 70", "M46 40C46 60 46 80 46 102"] },
  "-": { w: 76, s: ["M12 72C30 70 46 70 64 70"] },
  "%": { w: 128, s: ["M36 14C20 14 14 30 18 42C22 56 42 54 46 40C50 26 46 14 36 14", "M100 14C76 50 50 90 28 128", "M92 86C76 86 70 102 74 114C78 128 98 126 102 112C106 98 102 86 92 86"] },
};

/** 手写大数字:马克笔一笔一笔真的写出来,先带出贴纸白边,再错一点套一层色,像模切下来的贴纸 */
function ScrapNumber({ params, playToken }: EffectProps<ScrapNumberParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const ledger = params.layout === "ledger";
  const right = !v && params.position === "right";
  const ts = (Number(params.titleSize) || 100) / 100;
  const is = (Number(params.itemSize) || 100) / 100;
  const color = params.color || kit.accent;
  const W = v ? 950 : 720;
  const pad = ledger ? 44 : 20;
  const inner = W - pad * 2;

  const chars = Array.from(String(params.value ?? "").trim());
  const advance = (c: string) => GLYPHS[c]?.w ?? (c.trim() ? (emW(c) >= 1 ? 140 : 88) : 40);
  const total = Math.max(60, chars.reduce((a, c) => a + advance(c), 0));

  const unit = (params.unit ?? "").trim();
  const unitBelow = emW(unit) > 3;
  const unitInline = !!unit && !unitBelow;
  const unitFs0 = Math.max(30, Math.round((v ? 96 : 84) * is));
  const unitW = unitInline ? emW(unit) * unitFs0 * 1.08 + 18 : 0;
  const scale = Math.min(((v ? 290 : 300) * ts) / 140, (inner - unitW - 30) / total);
  const numW = total * scale, numH = 150 * scale;

  const label = (params.label ?? "").trim();
  const labelFlow = flowRows([label], inner - 40, 110, 44 * is, 28, 1.2);
  const labelH = label ? labelFlow.blocks[0].length * labelFlow.fs * 1.2 + 34 : 0;
  const lowerText = [unitBelow ? unit : "", (params.note ?? "").trim()];
  const lower = flowRows(lowerText, inner - 44, v ? 170 : 190, 44 * is, 28, 1.25, 6);
  const lowerRows = [...lower.blocks[0], ...lower.blocks[1]];
  const lowerH = lowerRows.length ? lowerRows.length * lower.fs * 1.25 + (ledger ? 22 : 44) : 0;
  const H = labelH + numH + 26 + lowerH + (ledger ? 70 : 0);
  const X = v ? (stage.w - W) / 2 : right ? stage.w - W - 56 : 56;
  const Y = stage.h - H - (v ? 340 : 80);

  // 把每一笔排到时间上:笔数多就写快一点
  const strokeCount = chars.reduce((a, c) => a + (GLYPHS[c]?.s.length ?? 1), 0) || 1;
  const dt = Math.min(0.3, 1.15 / strokeCount);
  const at = Number(params.at) > 0 ? Number(params.at) : ledger ? 0.32 : 0.14;
  const doneAt = at + dt * strokeCount;
  const t = fitClock(clock.t, clock.D, doneAt + 0.9);
  // 退场:笔迹按写的倒序收回去,按真实时间算(t 可能被 fitClock 加快)
  const exitK = Number.isFinite(clock.D) ? prog(clock.t, clock.D - 0.34, clock.D - 0.04) : 0;
  const paperK = eOut(prog(t, 0, 0.26));
  const labelK = eOut(prog(t, 0.02, 0.24)) * (1 - prog(exitK, 0.55, 1));

  type Item = { d?: string; c?: string; x: number; a: number };
  const items: Item[] = [];
  { let x = 0, n = 0;
    chars.forEach((c) => {
      const g = GLYPHS[c];
      if (g) g.s.forEach((d) => { items.push({ d, x, a: at + n * dt }); n += 1; });
      else { if (c.trim()) items.push({ c, x, a: at + n * dt }); n += 1; }
      x += advance(c);
    });
  }
  const layer = (kind: "edge" | "shade" | "ink") => {
    const lag = kind === "shade" ? 0.1 : 0;
    const width = kind === "edge" ? 40 : 19;
    const col = kind === "edge" ? "var(--skb-card)" : kind === "shade" ? color : "var(--skb-card-ink)";
    return items.map((it, i) => {
      const back = (items.length - 1 - i) / Math.max(1, items.length);
      const k = prog(t, it.a + lag, it.a + lag + dt * 1.05) * (1 - prog(exitK, 0.15 + back * 0.6, 0.4 + back * 0.6));
      if (it.d) return <g key={i} transform={`translate(${it.x} 0)`}><Stroke k={k} d={it.d} style={{ fill: "none", stroke: col, strokeWidth: width, strokeLinecap: "round", strokeLinejoin: "round" }} /></g>;
      return <text key={i} x={it.x} y={122} fontSize={124} fill={col} stroke={kind === "edge" ? col : "none"} strokeWidth={kind === "edge" ? 34 : 0} strokeLinejoin="round" className="skb-num-glyph" opacity={k > 0 ? 1 : 0} style={{ clipPath: `inset(0 ${f2((1 - k) * 100)}% 0 0)` }}>{it.c}</text>;
    });
  };
  const uK = prog(t, doneAt + 0.1, doneAt + 0.34) * (1 - prog(exitK, 0, 0.2));
  const u2 = prog(t, doneAt + 0.22, doneAt + 0.42) * (1 - prog(exitK, 0, 0.15));
  const textOut = prog(exitK, 0, 0.25);
  const lowerAt = doneAt + 0.34;

  return (
    <ScrapStage kit={kit} lands={f2(doneAt)} className="skb-num" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H}>
        <div style={{ position: "absolute", inset: 0, transform: `rotate(${f2(kit.rot(right ? 1.2 : -1.2, 1))}deg)` }}>
          {ledger && (
            <div className="skb-num-ledgerwrap" style={{ width: W, height: H, opacity: t <= 0 ? 0 : 1, transform: `translateY(${f2((1 - paperK) * 90 + eIn(prog(exitK, 0.5, 1)) * (stage.h - Y + 120))}px)` }}>
              <div className="skb-num-ledger" style={{ clipPath: polyCss(kit.tornRect(W, H, 31, 5, 13)) }} />
            </div>
          )}
          <div style={{ position: "absolute", left: pad, top: ledger ? 34 : 0, width: inner }}>
            {label && (
              <div className="skb-num-label" style={{ fontSize: labelFlow.fs, opacity: t <= 0 ? 0 : 1, clipPath: `inset(-6px ${f2((1 - labelK) * 100)}% -6px -6px)`, transform: `rotate(${f2(kit.rot(-1.5, 2))}deg)` }}>
                {labelFlow.blocks[0].map((r, i) => <div key={i}>{r}</div>)}
              </div>
            )}
            <div style={{ position: "relative", marginTop: label ? 14 : 0, width: inner, height: numH + 26 }}>
              <svg width={numW + 60} height={numH + 46} viewBox={`${f2(-30 / scale)} ${f2(-14 / scale)} ${f2((numW + 60) / scale)} ${f2((numH + 46) / scale)}`} style={{ position: "absolute", left: -30, top: -14, overflow: "visible" }} aria-hidden>
                {!ledger && <g>{layer("edge")}</g>}
                <g transform="translate(8 7)">{layer("shade")}</g>
                <g>{layer("ink")}</g>
                <Stroke k={uK} d={`M2 ${f2(146)}C${f2(total * 0.3)} 138 ${f2(total * 0.7)} 150 ${f2(total)} 140`} style={{ fill: "none", stroke: color, strokeWidth: 8, strokeLinecap: "round" }} />
                <Stroke k={u2} d={`M${f2(total * 0.12)} 160C${f2(total * 0.4)} 152 ${f2(total * 0.7)} 162 ${f2(total * 0.92)} 154`} style={{ fill: "none", stroke: color, strokeWidth: 6, strokeLinecap: "round" }} />
              </svg>
              {unitInline && (
                <div className="skb-num-text" data-cut={ledger ? undefined : "1"} style={{ left: numW + 14, top: Math.max(0, numH - unitFs0 * 1.5), fontSize: unitFs0, opacity: t < doneAt || textOut >= 1 ? 0 : 1, clipPath: `inset(-40px ${f2(textOut * 100)}% -40px -40px)` }}>
                  <HandText text={unit} t={t} at={doneAt} step={0.05} rise={6} />
                </div>
              )}
            </div>
            {lowerRows.length > 0 && (
              <div className={ledger ? "skb-num-lower" : "skb-num-lower skb-slip"} style={{ fontSize: lower.fs, marginTop: 12, opacity: t < lowerAt || textOut >= 1 ? 0 : 1, clipPath: `inset(-20px ${f2(textOut * 100)}% -20px -20px)` }}>
                {lowerRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={lowerAt + i * 0.2} step={0.03} rise={5} /></div>)}
              </div>
            )}
          </div>
        </div>
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapNumberDef: EffectDef<ScrapNumberParams> = {
  id: "scrap-number",
  hideControls: ["kDisplay", "kTexture"],
  addedAt: "2026-11-01",
  name: "ScrapNumber",
  description: "手写大数字 · 马克笔一笔一笔写出大数字,带贴纸白边和错位套色,旁边注单位,讲一个关键数",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "metric",
  demo: { unit: "%", label: "这个数字" },
  defaults: { ...KIT_DEFAULTS, hand: "", value: "92.4", unit: "", label: "", note: "", layout: "sticker", position: "left", color: "", titleSize: 100, itemSize: 100, at: 0 },
  controls: [
    { key: "value", label: "数字", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "label", label: "小标签(可空)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "模切贴纸", value: "sticker" }, { label: "账本纸", value: "ledger" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    colorControl("color", "套色和下划线(空 = 强调色)"),
    { key: "titleSize", label: "数字大小", type: "range", min: 50, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "小字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "at", label: "开始写的秒(0 = 自动)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapNumber,
};

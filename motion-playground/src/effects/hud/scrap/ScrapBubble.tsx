import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { clipEm, eBack, eIn, emW, eOut, f2, flowRows, frameControls, HAND_CONTROL, HandText, holdBelowChin, KIT_CONTROLS, KIT_DEFAULTS, prog, resolveKit, ScrapBlock, ScrapStage, sideFlip, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapBubbleParams extends Record<string, unknown> {
  hand: ScrapHand;
  /** 说话的人。写了就是引语:尾巴伸出画外;空 = 普通旁注:一串小圆点 */
  title: string;
  text: string;
  note: string;
  /** 外形:圆气泡 / 云朵 / 爆炸 */
  layout: "round" | "cloud" | "burst";
  /** 尾巴伸向哪边,也是气泡贴哪边 */
  position: "left" | "right";
  at: number;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

/** 三种外形都是闭合路径,宽高按字算 */
function outline(kind: string, w: number, h: number, s: (i: number) => number) {
  if (kind === "cloud") {
    const r = Math.min(70, Math.max(44, Math.min(w, h) * 0.28));
    const nx = Math.max(2, Math.round((w - r * 2) / (r * 1.2))), ny = Math.max(1, Math.round((h - r * 2) / (r * 1.2)));
    const pts: [number, number][] = [];
    for (let i = 0; i <= nx; i++) pts.push([r + ((w - r * 2) * i) / nx, 6]);
    for (let i = 1; i <= ny; i++) pts.push([w - 6, r + ((h - r * 2) * i) / ny]);
    for (let i = nx; i >= 0; i--) pts.push([r + ((w - r * 2) * i) / nx, h - 6]);
    for (let i = ny - 1; i >= 1; i--) pts.push([6, r + ((h - r * 2) * i) / ny]);
    return `M${pts[0].map(f2).join(" ")}${pts.slice(1).concat([pts[0]]).map((p, i) => { const q = r * (0.7 + s(i) * 0.2); return `A${f2(q)} ${f2(q)} 0 0 1 ${f2(p[0])} ${f2(p[1])}`; }).join("")}Z`;
  }
  if (kind === "burst") {
    const N = Math.max(16, Math.round((w + h) / 60));
    const cx = w / 2, cy = h / 2;
    return `M${Array.from({ length: N * 2 }, (_, i) => {
      const a = (i / (N * 2)) * Math.PI * 2 - Math.PI / 2;
      const out = i % 2 === 0;
      const k = out ? 1 + (s(i) - 0.5) * 0.08 : 0.8;
      return `${f2(cx + Math.cos(a) * cx * k * 1.04)} ${f2(cy + Math.sin(a) * cy * k * 1.06)}`;
    }).join("L")}Z`;
  }
  const r = Math.min(h / 2, 90);
  return `M${f2(r)} 4C${f2(w * 0.36)} -3 ${f2(w * 0.68)} 6 ${f2(w - r)} 3C${f2(w - 12)} 6 ${f2(w + 2)} ${f2(h * 0.3)} ${f2(w - 2)} ${f2(h * 0.52)}C${f2(w + 2)} ${f2(h * 0.78)} ${f2(w - 18)} ${f2(h - 2)} ${f2(w - r)} ${f2(h - 3)}C${f2(w * 0.62)} ${f2(h + 3)} ${f2(w * 0.3)} ${f2(h - 5)} ${f2(r)} ${f2(h - 3)}C14 ${f2(h - 6)} -2 ${f2(h * 0.74)} 2 ${f2(h * 0.48)}C-1 ${f2(h * 0.24)} 16 4 ${f2(r)} 4Z`;
}

/** 手写气泡:笔描出气泡,再出字。写了说话人就是引语,尾巴一路伸出画外,说话的人不在画面里;不写就是旁注,带一串小圆点 */
function ScrapBubble({ params, playToken }: EffectProps<ScrapBubbleParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const text = String(params.text ?? "").trim(), who = String(params.title ?? "").trim(), note = String(params.note ?? "").trim();
  if (!text && !who) return <ScrapStage kit={kit}><></></ScrapStage>;
  const kind = params.layout === "cloud" || params.layout === "burst" ? params.layout : "round";
  const quote = !!who;
  const margin = v ? 104 : 110;
  const maxW = v ? 860 : 485;
  const insetX = kind === "round" ? 84 : kind === "cloud" ? 120 : 170, insetY = kind === "round" ? 72 : kind === "cloud" ? 92 : 130;
  const tagH = quote ? (v ? 50 : 64) : 0;
  const noteF = flowRows([note], v ? 760 : 490, v ? 40 : 84, 32 * is, 26, 1.22);
  const noteRows = note ? noteF.blocks[0] : [];
  const noteH = noteRows.length ? noteRows.length * noteF.fs * 1.22 + 22 : 0;
  const maxH = (v ? 260 : 490) - tagH * 0.6 - noteH;
  const f = flowRows([text], maxW - insetX, maxH - insetY, (v ? 46 : 54) * is, 26, 1.28);
  const rows = f.blocks[0];
  const textW = rows.length ? Math.max(...rows.map(emW)) * f.fs * 1.08 : 0;
  const bw = Math.min(maxW, Math.max(v ? 440 : 400, textW + insetX));
  const bh = Math.max(v ? 120 : 170, rows.length * f.fs * 1.28 + insetY);
  const W = bw, H = bh + tagH * 0.6 + noteH;
  const bodyY = tagH * 0.6;
  const Y = v ? 1296 : 104;
  // 引语的尾巴伸向画外:被运镜窗压住就换到另一边,说话的人换一边站
  const side = sideFlip(params, params.position !== "left", (r) => ({ x: r ? stage.w - W - margin : margin, y: Y, w: W, h: H }));
  const right = side.v;
  const X = right ? stage.w - W - margin : margin;

  const at = Number(params.at) > 0 ? Number(params.at) : 0.08;
  const { t } = clock;
  const exR = Number.isFinite(clock.D) ? prog(t, clock.D - 0.34, clock.D - 0.02) : 0;
  const d = outline(kind, bw, bh, (i) => kit.rnd(i * 2.1 + 3));
  const sign = right ? 1 : -1;
  const baseX = right ? bw - (kind === "burst" ? bw * 0.1 : 8) : kind === "burst" ? bw * 0.1 : 8;
  const baseY = bh * 0.56;
  const offX = right ? margin + 120 + (bw - baseX) : -(margin + 120) - baseX;

  // 记忆点:话是从画外递进来的。引语:尾巴先从画外甩进来,尖端鼓成一个气泡,字才印上去;退场被尾巴一把吸回画外,气泡跟着瘪掉。
  // 旁注:没有说话人,小圆点从下往上一颗颗冒,最后一颗鼓成气泡;退场气泡先破,圆点倒着收
  const tailIn = eOut(prog(t, at, at + 0.2));
  const puffAt = quote ? at + 0.14 : at + 0.3;
  const puff = prog(t, puffAt, puffAt + 0.34);
  const tau = Math.max(0, t - puffAt - 0.24);
  const wobble = Math.exp(-5.5 * tau) * Math.sin(tau * 19);
  const suck = eIn(exR);
  const inflate = eBack(puff) * (1 - (quote ? suck : eIn(prog(exR, 0, 0.6))));
  const sx = Math.max(0, inflate) * (1 + wobble * 0.05), sy = Math.max(0, inflate) * (1 - wobble * 0.07);
  const originX = quote ? baseX : right ? bw : 0;
  const textAt = puffAt + 0.2;
  const textOp = 1 - prog(exR, 0, 0.3);
  const hide = quote ? suck : 0;
  const bx = sign * hide * (bw + margin + 80);

  const tipX = baseX + offX, tipY = baseY + 70;
  const reach = (1 - tailIn) + suck; // 0 = 根部接到气泡,1 = 整根还在画外
  const rootX = baseX + offX * reach, rootY = baseY + 70 * reach;
  const tailD = `M${f2(rootX - sign * 34)} ${f2(rootY - 36)}Q${f2(rootX + (tipX - rootX) * 0.32)} ${f2(rootY + (tipY - rootY) * 0.32 - 14)} ${f2(tipX)} ${f2(tipY)}Q${f2(rootX + (tipX - rootX) * 0.28)} ${f2(rootY + (tipY - rootY) * 0.28 + 30)} ${f2(rootX - sign * 34)} ${f2(rootY + 40)}`;
  const dots = [2, 1, 0].map((i, seq) => ({
    x: baseX + sign * (24 + i * 34 + i * i * 3), y: bh * 0.76 + i * 22, r: 16 - i * 4,
    k: eBack(prog(t, at + seq * 0.09, at + seq * 0.09 + 0.2)) * (1 - eIn(prog(exR, 0.5 + (2 - seq) * 0.12, 0.72 + (2 - seq) * 0.12))),
  }));
  const tagK = eBack(prog(t, textAt, textAt + 0.24));
  const tagFs = Math.max(28, Math.min((v ? 36 : 42) * ts, (bw * 0.7) / Math.max(1, emW(who) * 1.06)));
  const whoShown = clipEm(who, (bw * 0.7) / (tagFs * 1.06));
  const markK = eBack(prog(t, puffAt + 0.16, puffAt + 0.4));
  const outK = prog(exR, 0, 0.6);
  const stroke = "var(--skb-card-ink)";

  return (
    <ScrapStage kit={kit} lands={f2(textAt + 0.3)} className="skb-bbl" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} edge={quote ? (right ? "right" : "left") : undefined} ways={v ? [] : undefined}>
        <div style={{ position: "absolute", left: 0, top: bodyY, width: bw, height: bh, transform: `translateX(${f2(sign * (1 - side.k) * (bw + margin + 80))}px)` }}>
          {quote && t >= at && exR < 1 && <svg width={bw} height={bh} viewBox={`0 0 ${bw} ${bh}`} style={{ position: "absolute", inset: 0, overflow: "visible" }} aria-hidden>
            <path d={tailD} fill="var(--skb-card)" stroke={stroke} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
          </svg>}
          {!quote && <svg width={bw} height={bh} viewBox={`0 0 ${bw} ${bh}`} style={{ position: "absolute", inset: 0, overflow: "visible" }} aria-hidden>
            {dots.map((x, i) => x.k > 0 && <circle key={i} cx={x.x} cy={x.y} r={x.r * x.k} fill="var(--skb-card)" stroke={stroke} strokeWidth="5" />)}
          </svg>}
          {inflate > 0 && <div style={{ position: "absolute", inset: 0, transformOrigin: `${f2(originX)}px ${f2(quote ? baseY : bh)}px`, transform: `translateX(${f2(bx)}px) rotate(${f2(kit.rot(right ? -1 : 1, 1, 1.2))}deg) scale(${f2(sx)},${f2(sy)})` }}>
            <svg width={bw} height={bh} viewBox={`0 0 ${bw} ${bh}`} style={{ position: "absolute", inset: 0, overflow: "visible" }} aria-hidden>
              <path d={d} fill="var(--skb-card)" stroke={stroke} strokeWidth="6" strokeLinejoin="round" style={{ filter: "drop-shadow(0 8px 12px rgba(20,12,4,.32))" }} />
              {quote && kind !== "burst" && <path d={`M${f2(baseX - sign * 18)} ${f2(baseY - 26)}L${f2(baseX - sign * 18)} ${f2(baseY + 30)}`} stroke="var(--skb-card)" strokeWidth="26" />}
            </svg>
            {quote && <div className="skb-bbl-mark" style={{ color: kit.penOnCard, fontSize: v ? 110 : 140, left: kind === "round" ? 4 : 14, top: v ? -56 : -70, opacity: markK > 0 ? 1 : 0, transformOrigin: "30% 60%", transform: `scale(${f2(Math.max(0, markK))}) rotate(${f2(kit.rot(-8, 6, 3))}deg)` }}>“</div>}
            <div className="skb-bbl-text" style={{ fontSize: f.fs, opacity: t < textAt ? 0 : textOp }}>
              {rows.map((r, i) => <div key={i}><HandText text={r} t={t} at={textAt + i * 0.16} step={0.02} rise={5} /></div>)}
            </div>
          </div>}
        </div>
        {quote && tagK > 0 && exR < 1 && (
          <div className="skb-bbl-tag" style={{ [right ? "right" : "left"]: 30, top: 0, height: tagH, fontSize: tagFs, background: kit.accent, color: kit.on(kit.accent), transform: `translateX(${f2(bx)}px) rotate(${f2(kit.rot(right ? 2.2 : -2.2, 4, 1.2))}deg) scale(${f2(tagK * side.k)})` }}>{whoShown}</div>
        )}
        {noteRows.length > 0 && (
          <div className="skb-slip" style={{ position: "absolute", [right ? "right" : "left"]: 14, top: bodyY + bh + 8, fontSize: noteF.fs, lineHeight: 1.22, padding: "4px 16px 6px", opacity: t < textAt + 0.3 ? 0 : side.k, clipPath: `inset(-20px ${f2(outK * 100)}% -20px 0)` }}>
            {noteRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={textAt + 0.32 + i * 0.14} step={0.025} rise={4} /></div>)}
          </div>
        )}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapBubbleDef: EffectDef<ScrapBubbleParams> = {
  id: "scrap-bubble",
  hideControls: ["kEdge", "kTexture"],
  addedAt: "2026-11-02",
  name: "ScrapBubble",
  description: "手写气泡 · 话从画外递进来:尾巴先甩进画面,尖端鼓成气泡,字才印上去,退场被尾巴吸回画外;不写说话人是旁注,小圆点一颗颗冒上来鼓成气泡;圆气泡、云朵、爆炸三种外形",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "term",
  demo: { title: "他说" },
  holdZone: holdBelowChin,
  defaults: { ...KIT_DEFAULTS, hand: "", title: "", text: "以后我们要花更多时间,理解它交出来的东西", note: "", layout: "round", position: "right", at: 0, titleSize: 100, itemSize: 100 },
  controls: [
    { key: "title", label: "说话人(写了就是引语,尾巴伸出画外;空 = 普通旁注)", type: "text" },
    { key: "text", label: "原话或旁注", type: "text" },
    { key: "note", label: "再补一句(可空)", type: "text" },
    { key: "layout", label: "外形", type: "select", options: [{ label: "圆气泡", value: "round" }, { label: "云朵", value: "cloud" }, { label: "爆炸", value: "burst" }] },
    { key: "position", label: "贴哪边,尾巴往哪边伸", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    { key: "at", label: "开始的秒(0 = 自动)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "titleSize", label: "说话人大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "原话字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapBubble,
};

import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { cl, clipEm, colorControl, eIn, emW, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, KIT_CONTROLS, KIT_DEFAULTS, polyCss, prog, resolveKit, ScrapBlock, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapNoteParams extends Record<string, unknown> {
  hand: ScrapHand;
  title: string;
  text: string;
  note: string;
  /** 版式:撕开看解释(上张术语,下张解释) / 索引小旗(术语一直露着) */
  layout: "peel" | "flag";
  position: "left" | "right";
  color: string;
  /** 第几秒撕掉上面那张,0 = 自动 */
  peelAt: number;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

/** 便利贴旁注:一叠便利贴拍在角上,上面写术语;撕掉这张,下面那张才是解释。没粘牢的下半截一直轻轻翘着 */
function ScrapNote({ params, playToken }: EffectProps<ScrapNoteParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const right = !v && params.position !== "left";
  const ts = (Number(params.titleSize) || 100) / 100;
  const is = (Number(params.itemSize) || 100) / 100;
  const title = (params.title ?? "").trim();
  const peelMode = params.layout !== "flag" && !!title;
  const flag = params.layout === "flag" && !!title;
  const color = params.color || kit.accent2;
  const on = kit.on(color);

  const S = v ? { w: 800, h: 450 } : { w: 540, h: 520 };
  const pad = 44, band = 34;
  const note = (params.note ?? "").trim();
  const textW = S.w - pad * 2;
  const noteFlow = flowRows([note], textW, 92, 34 * is, 26, 1.22);
  const noteH = note ? noteFlow.blocks[0].length * noteFlow.fs * 1.22 + 12 : 0;
  // 撕开后,术语还留在没撕干净的那截胶条上,人不会忘了这段在解释什么
  const stubH = peelMode ? 78 : 0;
  const stubFs = 44;
  const body = flowRows([params.text ?? ""], textW, S.h - band - pad - noteH - 30 - stubH, (v ? 92 : 86) * is, 30, 1.28);
  const head = flowRows([title], textW, S.h - band - pad * 2, (v ? 116 : 104) * ts, 40, 1.16);
  const flagFlow = flowRows([title], S.w - 90, 76, 46 * ts, 28, 1.2);
  const flagH = flag ? flagFlow.blocks[0].length * flagFlow.fs * 1.2 + 26 : 0;

  const lastW = Math.min(textW, emW(body.blocks[0][body.blocks[0].length - 1] ?? "") * body.fs);
  const landAt = 0.26;
  const peelAt = peelMode ? (Number(params.peelAt) > 0 ? Number(params.peelAt) : 1.15) : 0;
  const bodyAt = peelMode ? peelAt + 0.28 : landAt + 0.1;
  const bodyChars = Array.from(String(params.text ?? "")).length;
  const step = Math.min(0.05, 0.9 / Math.max(1, bodyChars));
  const noteAt = bodyAt + bodyChars * step + 0.12;
  const t = fitClock(clock.t, clock.D, noteAt + 0.5);
  const out = clock.exit(0.3); // 退场:整叠胶失效,像撕那一张一样卷着飞走

  const H = S.h + flagH * 0.6;
  const X = v ? (stage.w - S.w) / 2 : right ? stage.w - S.w - 72 : 72;
  const Y = stage.h - H - (v ? 340 : 90);
  const slap = eOut(prog(t, 0, landAt));
  const hitT = t - landAt;
  const hit = hitT > 0 ? Math.exp(-hitT * 12) * Math.cos(hitT * 36) : 0;
  const flutter = (i: number) => 2.4 + 1.8 * Math.sin(t * 1.6 + i * 1.3) + Math.max(0, hit) * 7;
  const rot = kit.rot(right ? 2.4 : -2.4, 1, 3);

  const peelK = peelMode ? prog(t, peelAt, peelAt + 0.52) : 0;
  const lift = eIn(cl(peelK * 1.6));
  const fly = eIn(prog(peelK, 0.35, 1));

  return (
    <ScrapStage kit={kit} lands={peelMode ? `${f2(landAt)},${f2(peelAt + 0.3)}` : f2(landAt)} className="skb-nt">
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={S.w} h={H} bleed={v ? 0 : 50}>
        <div style={{ position: "absolute", left: 0, top: flagH * 0.6, width: S.w, height: S.h, perspective: 1500, opacity: t <= 0 ? 0 : 1, transformOrigin: v ? "50% 0" : right ? "100% 0" : "0 0", transform: `translate(${f2((right ? 1 : -1) * out * 240)}px,${f2(v ? out * (stage.h - Y + 160) : -out * (Y + H + 160))}px) perspective(1500px) rotateX(${f2(out * 70)}deg) rotate(${f2(rot + (right ? 1 : -1) * out * 26)}deg) scale(${f2(v ? 1.7 - 0.7 * slap : 1.12 - 0.12 * slap)})` }}>
          {/* 叠在下面的几张,只露一点边 */}
          <i className="skb-nt-under" style={{ backgroundColor: kit.accent3, transform: `translate(16px,18px) rotate(${f2(kit.rot(3.2, 6, 1.4))}deg)` }} />
          <i className="skb-nt-under" style={{ backgroundColor: peelMode ? color : "var(--skb-card)", transform: `translate(8px,9px) rotate(${f2(kit.rot(1.6, 7, 1.4))}deg)` }} />
          {flag && (
            <div className="skb-nt-flag" style={{ left: 28, top: -flagH * 0.6, maxWidth: S.w - 56, fontSize: flagFlow.fs, background: kit.accent, color: kit.on(kit.accent), opacity: t < landAt ? 0 : 1, transform: `rotate(${f2(kit.rot(-1.6, 8, 1.5))}deg)` }}>
              {flagFlow.blocks[0].map((r, i) => <div key={i}>{r}</div>)}
            </div>
          )}
          <div className="skb-nt-sheet" style={{ backgroundColor: peelMode ? "var(--skb-card)" : color, color: peelMode ? "var(--skb-card-ink)" : on, transform: `rotateX(${f2(peelMode && peelK < 1 ? 1.2 : flutter(0))}deg)` }}>
            <i className="skb-nt-glue" />
            {peelMode && (
              <div className="skb-nt-stub" style={{ height: stubH, backgroundColor: color, color: on, fontSize: stubFs, paddingLeft: pad, clipPath: polyCss([[0, 0], [S.w, 0], ...kit.torn(S.w, stubH, 0, stubH, 17, 4, 12)]) }}>{clipEm(title, (S.w - pad * 2) / stubFs)}</div>
            )}
            <div className="skb-nt-body" style={{ left: pad, top: band + 16 + stubH * 0.72, width: textW }}>
              <div style={{ fontSize: body.fs, lineHeight: 1.28, opacity: t < bodyAt ? 0 : 1 }}>
                {body.blocks[0].map((r, i) => { const before = body.blocks[0].slice(0, i).join("").length; return <div key={i}><HandText text={r} t={t} at={bodyAt + before * step} step={step} rise={6} /></div>; })}
                <svg className="skb-nt-ul" width={lastW} height={18} aria-hidden>
                  <Stroke k={prog(t, noteAt - 0.1, noteAt + 0.14)} d={`M2 10C${f2(lastW * 0.3)} 4 ${f2(lastW * 0.7)} 15 ${f2(lastW - 2)} 7`} style={{ stroke: kit.readable(peelMode ? kit.card : color, kit.accent, peelMode ? kit.cardInk : on) }} />
                </svg>
              </div>
              {note && (
                <div className="skb-nt-small" style={{ fontSize: noteFlow.fs, marginTop: 12, opacity: t < noteAt ? 0 : 1 }}>
                  {noteFlow.blocks[0].map((r, i) => <div key={i}><HandText text={r} t={t} at={noteAt + i * 0.2} step={0.03} rise={4} /></div>)}
                </div>
              )}
            </div>
            <i className="skb-nt-curl" />
          </div>
          {peelMode && fly < 1 && (
            <div className="skb-nt-sheet" style={{ backgroundColor: color, color: on, transform: `translate(${f2((right ? 1 : -1) * fly * 420)}px,${f2(v ? fly * 700 : -fly * 820)}px) rotateX(${f2(flutter(1) + lift * (v ? 74 : 30))}deg) rotateZ(${f2((right ? 1 : -1) * (lift * 5 + fly * (v ? 26 : 12)))}deg)`, opacity: f2(1 - cl((fly - 0.7) / 0.3)) }}>
              <i className="skb-nt-glue" />
              <div className="skb-nt-head" style={{ left: pad, right: pad, top: band, bottom: pad, fontSize: head.fs }}>
                {head.blocks[0].map((r, i) => <div key={i}>{r}</div>)}
              </div>
              <i className="skb-nt-shade" style={{ opacity: f2(lift * 0.3) }} />
              <i className="skb-nt-curl" />
            </div>
          )}
        </div>
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapNoteDef: EffectDef<ScrapNoteParams> = {
  id: "scrap-note",
  hideControls: ["kTexture"],
  addedAt: "2026-11-01",
  name: "ScrapNote",
  description: "便利贴旁注 · 一叠便利贴拍在角上,上面写术语,撕掉这张下面才是解释,没粘牢的下半截轻轻翘着",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "term",
  demo: { title: "复利" },
  defaults: { ...KIT_DEFAULTS, hand: "", title: "", text: "每一轮的结果,都变成下一轮的本钱", note: "", layout: "peel", position: "right", color: "", peelAt: 0, titleSize: 100, itemSize: 100 },
  controls: [
    { key: "title", label: "术语(可空)", type: "text" },
    { key: "text", label: "解释或旁注", type: "text" },
    { key: "note", label: "再补一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "撕开看解释", value: "peel" }, { label: "索引小旗", value: "flag" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    colorControl("color", "便利贴颜色(空 = 跟随)"),
    { key: "peelAt", label: "第几秒撕开(0 = 自动)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "titleSize", label: "术语大小", type: "range", min: 50, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "解释大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapNote,
};

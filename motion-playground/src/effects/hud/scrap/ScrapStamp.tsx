import { useId } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { cl, colorControl, eIn, eOut, f2, flowRows, frameControls, HAND_CONTROL, HandText, KIT_CONTROLS, KIT_DEFAULTS, polyCss, prog, resolveKit, ScrapBlock, ScrapStage, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapStampParams extends Record<string, unknown> {
  hand: ScrapHand;
  text: string;
  note: string;
  /** 版式:长条印 / 圆章 */
  layout: "bar" | "seal";
  position: "left" | "right";
  color: string;
  titleSize: number;
  itemSize: number;
  /** 盖下去的秒 */
  at: number;
  __start?: number;
  __end?: number;
}

/** 橡皮印章:一块木头章从镜头前砸下来挡住纸,抬走才看到字。墨色不匀,还留一道盖歪的重影 */
function ScrapStamp({ params, playToken }: EffectProps<ScrapStampParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const fid = `skb-st-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const seal = params.layout === "seal";
  const right = !v && params.position !== "left";
  const ts = (Number(params.titleSize) || 100) / 100;
  const is = (Number(params.itemSize) || 100) / 100;
  // 盖在牛皮档案袋上,不是白纸:和荧光笔的书页、划字的校样一眼分开
  const folder = kit.cover;
  const color = kit.readable(folder, params.color || kit.accent, kit.on(folder));

  // 印面大小跟着字走:字短的时候是一小块,字长才撑开
  const maxW = v ? 880 : 640;
  const sW0 = seal ? (v ? 460 : 440) : maxW;
  const sH0 = seal ? sW0 : v ? 320 : 340;
  const textW = seal ? sW0 * 0.72 : sW0 - 76;
  const textH = seal ? sW0 * 0.6 : sH0 - 66;
  const { fs, blocks } = flowRows([params.text ?? ""], textW, textH, (seal ? 116 : v ? 140 : 136) * ts, 30, 1.16);
  const rows = blocks[0];
  const longest = rows.reduce((a, r) => Math.max(a, Array.from(r).length), 1);
  const sW = seal ? sW0 : Math.min(sW0, Math.max(300, longest * fs * 1.1 + 76));
  const sH = seal ? sW0 : Math.min(sH0, rows.length * fs * 1.16 + 66);

  const note = (params.note ?? "").trim();
  const pad = 46;
  const W = Math.max(sW + pad * 2, v ? 620 : 480);
  const noteFlow = flowRows([note], W - pad * 2 - 44, v ? 130 : 150, 44 * is, 28, 1.25);
  const noteH = note ? noteFlow.blocks[0].length * noteFlow.fs * 1.25 + 22 : 0;
  const tab = 36; // 档案袋的小耳朵
  const bodyH = sH + pad * 2 + tab;
  const H = bodyH + (note ? noteH - 16 : 0);
  const X = v ? (stage.w - W) / 2 : right ? stage.w - W - 70 : 70;
  const Y = stage.h - H - (v ? 340 : 96);
  const sx = (W - sW) / 2, sy = pad + tab;
  const tabW = Math.min(W * 0.36, 220);

  const at = Number(params.at) > 0 ? Number(params.at) : 0.44;
  const down = prog(t, at - 0.18, at);
  const lift = eOut(prog(t, at + 0.14, at + 0.46));
  const hitT = t - at;
  const hit = hitT > 0 ? Math.exp(-hitT * 13) * Math.cos(hitT * 42) : 0;
  const paperK = eOut(prog(t, 0, Math.max(0.1, at - 0.1)));
  const inked = t >= at;
  const dry = eOut(prog(t, at + 0.3, at + 1.1));
  const noteAt = at + 0.56;
  // 退场:档案袋被往上一提,再一把抽走
  const lift0 = Number.isFinite(D) ? eOut(prog(t, D - 0.34, D - 0.22)) : 0;
  const yank = Number.isFinite(D) ? eIn(prog(t, D - 0.24, D)) : 0;
  const rot = kit.rot(seal ? 9 : -5, 2, 5);
  const ghost = kit.seed ? kit.jit(4, 3) : 0;
  const face = (
    <>
      <div className="skb-st-frame" data-seal={seal ? "1" : undefined} style={{ borderColor: color }}>
        {seal && <i style={{ borderColor: color }} />}
      </div>
      <div className="skb-st-text" style={{ fontSize: fs, color }}>
        {rows.map((r, i) => <div key={i}>{r}</div>)}
      </div>
    </>
  );

  return (
    <ScrapStage kit={kit} lands={f2(at)} className="skb-st">
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
        <filter id={fid} x="-8%" y="-8%" width="116%" height="116%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.62" numOctaves="2" seed={3 + kit.seed} result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3.2 2.95" result="holes" />
          <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="2" seed={11 + kit.seed} result="blot" />
          <feColorMatrix in="blot" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 2.4 -0.12" result="patch" />
          <feComposite in="SourceGraphic" in2="holes" operator="in" result="a" />
          <feComposite in="a" in2="patch" operator="in" result="b" />
          <feDisplacementMap in="b" in2="grain" scale="2.5" />
        </filter>
      </svg>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} bleed={40}>
        <div style={{ position: "absolute", inset: 0, transform: `translate(${f2(hit * 3)}px,${f2(hit * 9 + (1 - paperK) * 120 - lift0 * 22 + yank * (stage.h - Y + 140))}px) rotate(${f2(kit.rot(right ? 1.4 : -1.4, 1) + hit * 0.7 + yank * (right ? 9 : -9))}deg)` }}>
          <div className="skb-st-paperwrap" style={{ width: W, height: bodyH, opacity: t <= 0 ? 0 : 1 }}>
            <div className="skb-st-paper" style={{ background: folder, clipPath: polyCss([[0, tab], [14, tab], [34, 0], [tabW, 0], [tabW + 26, tab], [W, tab], [W, bodyH], [0, bodyH]]) }}>
              <i className="skb-st-folderline" style={{ top: tab + 16 }} />
            </div>
          </div>
          {inked && (
            <div style={{ position: "absolute", left: sx, top: sy, width: sW, height: sH, transform: `rotate(${f2(rot)}deg)` }}>
              <div className="skb-st-ink" style={{ filter: `url(#${fid})`, opacity: f2(0.2), transform: `translate(${f2(7 + ghost)}px,${f2(-6)}px) rotate(1deg)` }}>{face}</div>
              <div className="skb-st-ink" style={{ filter: `url(#${fid})`, opacity: f2(1 - dry * 0.1) }}>{face}</div>
            </div>
          )}
          {note && (
            <div className="skb-slip" style={{ position: "absolute", left: pad, top: bodyH - 16, fontSize: noteFlow.fs, opacity: t < noteAt ? 0 : 1, transform: `rotate(${f2(kit.rot(right ? -1.6 : 1.6, 6))}deg)` }}>
              {noteFlow.blocks[0].map((r, i) => <div key={i}><HandText text={r} t={t} at={noteAt + i * 0.22} step={0.035} rise={5} /></div>)}
            </div>
          )}
        </div>
        {/* 木头章的背面。盖下去时迎面变小,抬走时往上飞出画面 */}
        {down > 0 && lift < 1 && (() => {
          const k = eIn(down);
          // 横版从靠画面外的那边放大、放得也小,举在半空时不进脸
          const scale = (v ? 1.3 - 0.3 * k : 1.12 - 0.12 * k) + lift * 0.06;
          const origin = v ? "50% 100%" : right ? "100% 50%" : "0% 50%";
          return (
            <>
              <div className="skb-st-cast" style={{ transformOrigin: origin, left: sx, top: sy, width: sW, height: sH, borderRadius: seal ? "50%" : 12, opacity: f2(cl(k) * (1 - lift) * 0.7), transform: `translate(${f2((1 - k) * 60 + lift * 50)}px,${f2((1 - k) * 90 + lift * 90)}px) rotate(${f2(rot)}deg) scale(${f2(scale)})`, filter: `blur(${f2(6 + (1 - k) * 22 + lift * 22)}px)` }} />
              <div className="skb-st-block" style={{ transformOrigin: origin, left: sx - 10, top: sy - 10, width: sW + 20, height: sH + 20, borderRadius: seal ? "50%" : 14, background: kit.cover, opacity: f2(cl(down * 3) * (1 - cl((lift - 0.6) / 0.4))), transform: `translateY(${f2((v ? stage.h - sy : -620) * lift)}px) rotate(${f2(rot + (1 - k) * (v ? 12 : 4) + lift * (v ? 9 : 4))}deg) scale(${f2(scale)})` }}>
                <i className="skb-st-grain" style={{ borderRadius: seal ? "50%" : 14 }} />
                <i className="skb-st-knob" style={{ background: kit.cover }} />
              </div>
            </>
          );
        })()}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapStampDef: EffectDef<ScrapStampParams> = {
  id: "scrap-stamp",
  hideControls: ["kTexture", "kEdge"],
  addedAt: "2026-11-01",
  name: "ScrapStamp",
  description: "橡皮印章 · 一块木头章砸在牛皮档案袋上,抬走才看到字,墨色不匀还留一道重影,下结论用",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "verdict",
  defaults: { ...KIT_DEFAULTS, hand: "", text: "就这么定了", note: "", layout: "bar", position: "right", color: "", titleSize: 100, itemSize: 100, at: 0 },
  controls: [
    { key: "text", label: "结论(印章上的字)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "长条印", value: "bar" }, { label: "圆章", value: "seal" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    colorControl("color", "印泥颜色(空 = 强调色)"),
    { key: "titleSize", label: "印章字大小", type: "range", min: 50, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "手写大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "at", label: "盖下去的秒(0 = 自动)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapStamp,
};

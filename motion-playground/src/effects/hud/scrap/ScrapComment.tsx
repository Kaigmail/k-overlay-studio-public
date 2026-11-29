import type { EffectDef, EffectProps } from "../../types";
import { CamAvoid } from "./kit";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { boxEm, clipEm, fitBox, mediaControl, eBack, eIn, emW, eOut, f2, fitClock, frameControls, frameDefaults, frameGeom, Grip, HAND_CONTROL, HandText, listItems, PAPER_CONTROL, polyCss, prog, ScrapStage, Stroke, tokens, useScrapClock, type ScrapHand, type ScrapPaper, colorControl, KIT_CONTROLS, KIT_DEFAULTS, resolveKit } from "./kit";

const DEF_TITLE = "你遇到过这种情况吗?";
export interface ScrapCommentParams extends Record<string, unknown> {
  paper: ScrapPaper;
  hand: ScrapHand;
  /** 版式:左边竖长告示 / 正中宽告示 / 右边竖长告示 */
  layout: "left" | "wide" | "right";
  /** 告示抬头 */
  name: string;
  img: string;
  /** 纸上手写的问题 */
  title: string;
  /** 下面一排可撕的小条,各项用 | 分开 */
  comments: string;
  /** 被撕走第几条,0 = 不撕 */
  likeIndex: number;
  note: string;
  /** 第几秒撕,0 = 写完自动 */
  tearAt: number;
  pen: string;
  promptSize: number;
  tabSize: number;
  __start?: number;
  __end?: number;
}

/** 留言条:图钉钉住的一张告示,下面剪成一排流苏小条,每条竖写一种回答,其中一条被撕走,等你来撕下一条 */
function ScrapComment({ params, playToken }: EffectProps<ScrapCommentParams>) {
  const stage = useStageSize();
  const kit = resolveKit(params, { paper: "butter" });
  const layout = params.layout || "left";
  const wide = layout === "wide";
  const v = stage.h > stage.w;
  const clock = useScrapClock(params, playToken);
  // 小条是额外内容:没填就是空白小条,等观众来写;不把抬头抄五遍,也不替观众编回答
  const filled = listItems(params.comments, 6);
  const tabs = filled.length ? filled : Array.from({ length: 5 }, () => "");
  const n = tabs.length;
  const W = v ? 1000 : wide ? 1000 : 660;
  const tabH = n ? (v ? 230 : wide ? 270 : 310) : 0;
  const bodyH = v ? 300 : wide ? 460 : 560;
  const H = bodyH + tabH;
  const boxX = v || wide ? (stage.w - W) / 2 : layout === "right" ? stage.w - W - 110 : 110;
  const boxY = v ? 1320 : (stage.h - H) / 2 + 6;
  const g = frameGeom(params, "msg", W);

  const promptAt = 0.34;
  const promptTok = tokens(params.title).length;
  const promptStep = Math.min(0.06, 0.8 / Math.max(1, promptTok));
  const cutsAt = promptAt + promptTok * promptStep + 0.1;
  const cutStep = 0.09;
  const tabTextAt = (i: number) => cutsAt + i * cutStep;
  const allIn = cutsAt + n * cutStep + 0.3;
  const tearIdx = Math.round(Number(params.likeIndex) || 0) - 1;
  const hasTear = tearIdx >= 0 && tearIdx < n;
  const tearAt = Number(params.tearAt) > 0 ? Number(params.tearAt) : allIn + 0.35;
  const t = fitClock(clock.t, clock.D, hasTear ? tearAt + 0.85 : allIn + 0.2);
  const finite = Number.isFinite(clock.D);
  const out = finite ? eIn(prog(clock.t, clock.D - 0.42, clock.D)) : 0;

  const inK = prog(t, 0, 0.24);
  const swing = t > 0.24 ? Math.exp(-(t - 0.24) * 2.6) * Math.sin((t - 0.24) * 8.5) * 3.2 : 0;
  // 撕下那一下纸被带得晃一晃
  const tug = hasTear && t > tearAt + 0.14 ? Math.exp(-(t - tearAt - 0.14) * 4) * Math.sin((t - tearAt - 0.14) * 11) * 1.4 : 0;
  const pad = v ? 64 : 54;
  const titleFs = Math.min(v ? 50 : 44, (W - pad * 2) / Math.max(1, emW(params.name)));
  const titleH = params.name ? titleFs * 1.7 : 0;
  const noteH = params.note ? (v ? 76 : 70) : 0;
  const ulW = Math.min(W - pad * 2, emW(params.name) * titleFs);
  const pTop = 96 + titleH;
  const pH = bodyH - pTop - noteH - 24;
  const imgW = params.img ? (v ? 200 : 170) : 0;
  const pW = W - pad * 2 - (imgW ? imgW + 24 : 0);
  const areaFs = Math.sqrt((pW * pH) / (Math.max(1, emW(params.title)) * 1.75));
  const promptFs = Math.round(Math.max(36, Math.min((v ? 104 : 86) * ((Number(params.promptSize) || 100) / 100), areaFs)));

  const tw = n ? W / n : W;
  const tabSize = (Number(params.tabSize) || 100) / 100;
  const noteFs = Math.min(v ? 44 : 38, (W - pad * 2) / Math.max(1, emW(params.note)));
  const cover = polyCss([...kit.torn(0, 0, W, 0, 3, 3, 16), ...kit.torn(W, 0, W, bodyH + 2, 4, 2, 18).slice(1), [0, bodyH + 2], ...kit.torn(0, bodyH + 2, 0, 0, 5, 2, 18).slice(1)]);
  const paper = kit.paper;
  const lands = [f2(0.24), ...(hasTear ? [f2(tearAt + 0.14)] : [])].join(",");

  return (
    <ScrapStage kit={kit} lands={lands} className="skb-msg" style={{ ["--skb-pen" as string]: params.pen || kit.accent }}>
      <CamAvoid params={params} stage={stage} box={{ x: boxX + g.dx, y: boxY + g.dy, w: W * g.k, h: H * g.k }}>
      <div className="skb-drag" {...g.drag} data-fx-role="frame" style={{
        position: "absolute", left: boxX, top: boxY, width: W, height: H, transformOrigin: "50% 0",
        opacity: t <= 0 ? 0 : 1,
        transform: `translate(${f2(g.dx + out * 60)}px,${f2(g.dy + (1 - eOut(inK)) * (v ? 90 : -90) + eIn(out) * (stage.h - boxY + 80))}px) scale(${f2(g.k)}) rotate(${f2(kit.rot(v ? 0.5 : -1.1, 1) + swing + tug + out * (wide ? 6 : 16))}deg)`,
      }}>
        <div className="skb-msg-sheet" style={{ width: W, height: bodyH + 2 }}>
          <div className="skb-msg-body" style={{ backgroundColor: paper, ...(kit.edgeK > 0 ? { clipPath: cover } : { borderRadius: "var(--skb-r) var(--skb-r) 0 0" }) }} />
        </div>
        {params.name && (
          <div className="skb-msg-title" style={{ left: pad, right: pad, top: 80, fontSize: titleFs, color: params.pen || kit.accent }}>
            <HandText text={params.name} t={t} at={0.22} step={0.03} rise={5} />
            <svg className="skb-msg-ul" viewBox={`0 0 ${f2(ulW)} 12`} style={{ width: ulW }} aria-hidden>
              <Stroke k={eOut(prog(t, 0.3, 0.6))} d={`M2 7c${f2(ulW * 0.3)} -6 ${f2(ulW * 0.6)} 4 ${f2(ulW - 4)} -1`} />
            </svg>
          </div>
        )}
        <div className="skb-msg-prompt" style={{ left: pad, width: pW, top: pTop + 10, height: pH, fontSize: promptFs }}>
          <div><HandText text={params.title} t={t} at={promptAt} step={promptStep} /></div>
        </div>
        {params.note && (
          <div className="skb-msg-note" style={{ left: pad, right: pad, top: bodyH - noteH + 2, fontSize: noteFs, opacity: f2(eOut(prog(t, allIn, allIn + 0.3))) }}>
            {params.note}
          </div>
        )}

        {tabs.map((text, i) => {
          const x = tw * i;
          const cut = eOut(prog(t, cutsAt + i * cutStep, cutsAt + i * cutStep + 0.22));
          const sway = Math.sin(t * 2.3 + i * 1.7) * 0.9 * cut;
          const torn = hasTear && i === tearIdx;
          const tearU = torn ? prog(t, tearAt, tearAt + 0.14) : 0; // 先被拽紧
          const flyU = torn ? prog(t, tearAt + 0.14, tearAt + 0.88) : 0;
          const flip = kit.rnd(i + 5) > 0.5 ? 1 : -1;
          const fx = flyU * flip * 90 + Math.sin(flyU * 7) * 46 * flyU;
          const fy = tearU * 22 + flyU * flyU * 1000 + flyU * 60;
          const fr = flyU * flip * 300 + tearU * flip * 4;
          const tH = tabH - 4;
          const iw = tw - 5;
          const em = emW(text);
          // 竖排小条:一列放不下就折成两三列,字不小到读不清;再放不下才截断
          const inner = tH - 40;
          const fs = fitBox(text, inner, iw - 18, (v ? 36 : 54) * tabSize, 26, 1.12);
          const shown = clipEm(text, boxEm(inner, iw - 18, fs, 1.12));
          void em;
          const poly = polyCss([...(flyU > 0 ? kit.torn(0, 8, iw, 8, i + 21, 5, 9) : [[0, 0], [iw, 0]] as [number, number][]), [iw, tH - kit.rnd(i) * 6], [0, tH - kit.rnd(i + 2) * 6]]);
          const textK = eOut(prog(t, tabTextAt(i) + 0.1, tabTextAt(i) + 0.32));
          return (
            <div key={i}>
              {torn && flyU > 0 && <div className="skb-msg-stub" style={{ left: x + 2.5, top: bodyH, width: iw, height: 10, backgroundColor: paper, clipPath: polyCss([[0, 0], [iw, 0], ...kit.torn(iw, 8, 0, 8, i + 21, 5, 9).slice(0)]) }} />}
              <div className="skb-msg-tab" style={{
                left: x + 2.5, top: bodyH, width: iw, height: tH, transformOrigin: "50% 0",
                opacity: flyU >= 1 ? 0 : 1,
                transform: `translate(${f2(fx)}px,${f2(fy)}px) rotate(${f2(sway + fr)}deg)`,
              }}>
                <div className="skb-msg-tabin" style={{ backgroundColor: paper, clipPath: poly }}>
                  <span style={{ fontSize: fs, height: inner, opacity: f2(textK) }}>{shown}</span>
                </div>
              </div>
            </div>
          );
        })}
        {/* 剪开之前是一整片:盖一块,按顺序从左往右剪开 */}
        {n > 0 && (
          <div className="skb-msg-uncut" style={{ left: Math.min(W, tw * n * prog(t, cutsAt, cutsAt + n * cutStep + 0.18)), top: bodyH, right: 0, height: tabH - 4, backgroundColor: paper, opacity: t < cutsAt + n * cutStep + 0.18 ? 1 : 0, clipPath: polyCss(kit.tornRect(W, tabH, 2, 0.01, 200)) }} />
        )}
        {n > 0 && (
          <svg className="skb-msg-perf" viewBox={`0 0 ${W} 4`} style={{ left: 0, top: bodyH - 2, width: W, height: 4 }} aria-hidden>
            <path d={`M6 2H${W - 6}`} />
          </svg>
        )}

        {params.img && (
          <div className="skb-msg-img" style={{ right: pad - 10, top: 84, width: imgW, height: imgW, transform: `rotate(${f2(kit.rot(4, 7))}deg)` }}>
            <MediaImg src={params.img} tStart={params.__start} />
          </div>
        )}
        <i className="skb-msg-pin" style={{ left: W / 2 - 26, top: 14, transform: `scale(${f2(eBack(prog(t, 0.14, 0.3)))})`, opacity: t < 0.14 ? 0 : 1 }} />
        <Grip p="msg" />
      </div>
      </CamAvoid>
    </ScrapStage>
  );
}

export const scrapCommentDef: EffectDef<ScrapCommentParams> = {
  id: "scrap-comment",
  hideControls: ["kDisplay", "kTexture"],
  addedAt: "2026-11-01",
  name: "ScrapComment",
  description: "留言条 · 图钉钉住一张告示,手写一个问题,下面剪成一排可撕的小条,每条一种回答(没填就留白),一条被撕走飘下去,讲「评论区聊聊」",
  tags: ["逐条落位", "聚散飞行"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "cta",
  demo: { name: "留言条", note: "评论区撕一条给我", comments: "遇到过|正在遇到|还没有|我有办法" },
  defaults: {
    ...KIT_DEFAULTS, paper: "", hand: "", layout: "left", name: "", title: DEF_TITLE,
    img: "", comments: "", likeIndex: 2, note: "",
    tearAt: 0, pen: "", promptSize: 100, tabSize: 100, ...frameDefaults("msg"),
  },
  controls: [
    { key: "name", label: "抬头(可空)", type: "text" },
    { key: "title", label: "手写的问题", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "左边竖长", value: "left" }, { label: "正中宽幅", value: "wide" }, { label: "右边竖长", value: "right" }] },
    mediaControl("img", "小照片(可空)"),
    { key: "comments", label: "可撕的小条(每条一种回答,可空)", type: "text", list: { max: 6 } },
    { key: "likeIndex", label: "撕走第几条(0 = 不撕)", type: "range", min: 0, max: 6, step: 1, unit: "" },
    { key: "tearAt", label: "第几秒撕(0 = 写完自动)", type: "range", min: 0, max: 60, step: 0.1, unit: "s" },
    { key: "note", label: "底部小字(可空)", type: "text" },
    colorControl("pen", "抬头和图钉颜色(空 = 强调色)"),
    { key: "promptSize", label: "问题大小", type: "range", min: 50, max: 140, step: 1, unit: "%" },
    { key: "tabSize", label: "小条字大小", type: "range", min: 50, max: 130, step: 1, unit: "%" },
    PAPER_CONTROL, HAND_CONTROL,
    ...frameControls("msg", "整组"),
    ...KIT_CONTROLS,
  ],
  Component: ScrapComment,
};

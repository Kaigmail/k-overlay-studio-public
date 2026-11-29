import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { eIn, eOut, f2, FIT_CONTROL, flowRows, frameControls, HAND_CONTROL, HandText, holdBelowChin, KIT_CONTROLS, KIT_DEFAULTS, mediaControl, MediaMock, prog, resolveKit, ScrapBlock, ScrapStage, useMediaRatio, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapPolaroidParams extends Record<string, unknown> {
  hand: ScrapHand;
  img: string;
  title: string;
  note: string;
  /** 版式:相纸甩着显影落下 / 相机从底边吐出来 */
  layout: "drop" | "eject";
  position: "left" | "right";
  fit: "contain" | "cover";
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

/** 单张相纸:相纸被甩着落下,乳白药膜一层层化开,图才慢慢显出来;也可从一台相机的出片口吐出来。框跟素材比例,手机竖图不裁 */
function ScrapPolaroid({ params, playToken }: EffectProps<ScrapPolaroidParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const eject = params.layout === "eject";
  const right = !v && params.position !== "left";
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const media = useMediaRatio(params.img);
  const contain = params.fit !== "cover";
  const has = !!params.img;
  const ratio = has && contain && media.ratio ? media.ratio : v ? 0.56 : 0.72;
  // 竖版手机竖图:往上多占一点,落在下巴旁边,不缩成一小条
  const maxW = v ? 560 : 470, maxH = (v ? (ratio > 1.2 ? 560 : 300) : 620) - (eject ? 40 : 0);
  const photoW = Math.round(Math.min(maxW, maxH / ratio)), photoH = Math.round(photoW * ratio);
  const title = String(params.title ?? "").trim(), note = String(params.note ?? "").trim();
  const border = v ? 14 : 22;
  const cardW = Math.max(v ? 220 : 320, photoW + border * 2);
  const titleF = flowRows([title], cardW - 34, v ? 40 : 88, (v ? 34 : 44) * ts, 26, 1.14);
  const titleRows = title ? titleF.blocks[0] : [];
  const foot = titleRows.length ? titleRows.length * titleF.fs * 1.14 + (v ? 12 : 26) : v ? 34 : 64;
  const cardH = border + photoH + foot;
  const noteW = v ? 980 - cardW - 40 : 500;
  const noteF = flowRows([note], noteW, v ? 180 : 96, 36 * is, 26, 1.22);
  const noteRows = note ? noteF.blocks[0] : [];
  const noteH = noteRows.length ? noteRows.length * noteF.fs * 1.22 + 26 : 0;
  const camH = eject ? 84 : 0;
  const W = v ? 980 : Math.max(cardW + 40, 540);
  const H = v ? 420 : cardH + camH + (noteH ? noteH + 10 : 0) + 20;
  const cardX = v ? (noteH ? 20 : (W - cardW) / 2) : (W - cardW) / 2;
  const cardY = v ? 420 - cardH - camH - 6 : 10;
  const X = v ? (stage.w - W) / 2 : right ? stage.w - W - 40 : 40;
  const Y = v ? 1296 : Math.max(40, (stage.h - H) / 2 - 30);

  const landEnd = eject ? 0.8 : 0.42;
  const devStart = eject ? 0.3 : 0.28, devEnd = devStart + 1.6;
  const ex = Number.isFinite(D) ? eIn(prog(t, D - 0.34, D - 0.02)) : 0;
  // 落下带甩动:像手捏着一角抖,越抖越小
  const drop = eOut(prog(t, 0, 0.42));
  const tau = Math.max(0, t - 0.3);
  const shake = !eject ? Math.exp(-2.1 * tau) * Math.sin(tau * 19) : 0;
  const rise = eOut(prog(t, 0.06, landEnd));
  const dev = prog(t, devStart, devEnd);
  // 药膜:乳白 → 带黄的半透明 → 没了;一直不是单纯淡入
  const milk = 1 - eOut(dev);
  const warm = Math.sin(Math.min(1, dev * 1.4) * Math.PI) * 0.34;
  const rest = kit.rot(right || v ? 2.4 : -2.4, 1, 2);
  const offY = eject ? (1 - rise) * (cardH + 8) + ex * (cardH + 8) : (v ? stage.h - Y + 100 : -(Y + H + 100)) * (1 - drop) + ex * (stage.h - Y + 200);
  const rot = eject ? kit.rot(0.6, 2, 0.8) : rest + shake * 9 + ex * (right ? 18 : -18);
  const clipBottom = eject ? cardY + cardH : 0;
  const noteK = eOut(prog(t, devEnd - 0.7, devEnd - 0.4));
  const slipOut = prog(ex, 0, 0.6);

  const card = (
    <div className="skb-pol-card" style={{ left: cardX, top: cardY, width: cardW, height: cardH, transformOrigin: "50% 8%", transform: `translateY(${f2(offY)}px) rotate(${f2(rot)}deg) translateX(${f2(shake * 16)}px)` }}>
      <div className="skb-pol-photo skb-media" {...media.bind} style={{ ["--skb-fit" as string]: contain ? "contain" : "cover", left: (cardW - photoW) / 2, top: border, width: photoW, height: photoH }}>
        {has ? <MediaImg src={params.img} tStart={params.__start} /> : <MediaMock />}
        {has && milk > 0.004 && <i className="skb-pol-film" style={{ opacity: f2(milk) }} />}
        {has && warm > 0.004 && <i className="skb-pol-warm" style={{ opacity: f2(warm) }} />}
      </div>
      {titleRows.length > 0 && <div className="skb-pol-title" style={{ top: border + photoH, height: foot, fontSize: titleF.fs }}>
        {titleRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={devStart + 0.5 + i * 0.16} step={0.03} rise={3} /></div>)}
      </div>}
    </div>
  );

  return (
    <ScrapStage kit={kit} lands={f2(eject ? landEnd : 0.42)} className="skb-pol">
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} ways={v ? [] : undefined}>
        {eject ? (
          <>
            <div style={{ position: "absolute", left: -40, right: -40, top: -Y - 40, height: Y + 40 + clipBottom, overflow: "hidden", pointerEvents: "none" }}>
              <div style={{ position: "absolute", left: 40, top: Y + 40, width: W, height: H }}>{card}</div>
            </div>
            <div className="skb-pol-cam" style={{ left: cardX + cardW / 2 - Math.max(cardW * 0.56, 150), top: clipBottom - 6, width: Math.max(cardW * 1.12, 300), height: camH, backgroundColor: kit.ink, transform: `translateY(${f2((1 - eOut(prog(t, 0, 0.22)) + ex) * 180)}px)` }}>
              <i className="skb-pol-slot" />
              <i className="skb-pol-lens" style={{ background: kit.accent }} />
            </div>
          </>
        ) : card}
        {noteRows.length > 0 && <div className="skb-slip" style={{ position: "absolute", left: v ? cardX + cardW + 24 : Math.max(0, (W - noteW) / 2), top: v ? cardY + (cardH - noteH) / 2 : cardY + cardH + camH + 10, fontSize: noteF.fs, lineHeight: 1.22, opacity: noteK > 0 ? 1 : 0, clipPath: `inset(-20px ${f2(slipOut * 100)}% -20px 0)` }}>
          {noteRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={devEnd - 0.65 + i * 0.14} step={0.025} rise={4} /></div>)}
        </div>}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapPolaroidDef: EffectDef<ScrapPolaroidParams> = {
  id: "scrap-polaroid",
  hideControls: ["kDisplay", "kTexture", "kEdge"],
  addedAt: "2026-11-02",
  name: "ScrapPolaroid",
  description: "单张相纸 · 相纸甩着落下,乳白药膜慢慢化开图才显出来;也可从相机出片口吐出来;框跟素材比例,手机竖图不裁;没素材只显示虚线占位",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "shot",
  demo: { title: "放一张截图", note: "就是这一张" },
  holdZone: holdBelowChin,
  defaults: { ...KIT_DEFAULTS, hand: "", img: "", title: "", note: "", layout: "drop", position: "right", fit: "contain", titleSize: 100, itemSize: 100 },
  controls: [
    mediaControl("img", "素材(图片或视频)"),
    { key: "title", label: "相纸下边写字(可空)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "甩着落下", value: "drop" }, { label: "相机吐出来", value: "eject" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    FIT_CONTROL,
    { key: "titleSize", label: "标题大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "手写大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapPolaroid,
};

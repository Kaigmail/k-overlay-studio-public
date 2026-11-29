import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { eBack, eIn, eOut, f2, FIT_CONTROL, flowRows, frameControls, HAND_CONTROL, HandText, KIT_CONTROLS, KIT_DEFAULTS, mediaControl, MediaMock, prog, resolveKit, ScrapBlock, ScrapStage, useMediaRatio, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapClipParams extends Record<string, unknown> {
  hand: ScrapHand;
  img: string;
  title: string;
  note: string;
  /** 版式:大回形针别在角上 / 长尾夹夹在正中,把手翻下来 */
  layout: "paperclip" | "binder";
  position: "left" | "right";
  /** 素材怎么放:完整显示,框跟素材比例 / 铺满框 */
  fit: "contain" | "cover";
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

/** 回形针的金属丝:外圈和内圈各一半,前半在素材上面、后半压在下面,才是真的别住 */
const WIRE_BACK = "M26 150V46C26 22 42 8 62 8S98 22 98 46V190";
const WIRE_FRONT = "M98 190C98 214 82 228 62 228S28 214 28 190V70C28 56 36 48 46 48S64 56 64 70V164";
const Wire = ({ d }: { d: string }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} stroke="rgba(25,20,12,.35)" strokeWidth="11" transform="translate(3 5)" />
    <path d={d} stroke="#6f7680" strokeWidth="10" />
    <path d={d} stroke="#c9ced4" strokeWidth="7" />
    <path d={d} stroke="#f7f8fa" strokeWidth="2.4" transform="translate(-1 -1)" />
  </g>
);

/** 回形针夹素材:超大一枚回形针别住一张素材和一张彩卡,整块挂在针上像钟摆一样晃着停下;纸只在素材背后露一条边 */
function ScrapClip({ params, playToken }: EffectProps<ScrapClipParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const binder = params.layout === "binder";
  const right = !v && params.position !== "left";
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  // 框跟素材比例,手机竖截图也看得全;高度到顶了就收窄
  const media = useMediaRatio(params.img);
  const contain = params.fit !== "cover";
  const baseW = (v ? 860 : 660) - 70;
  const ratio = contain && params.img && media.ratio ? media.ratio : v ? 0.56 : 0.6;
  const maxPhotoH = v ? 760 : 640;
  const photoW = Math.round(Math.min(baseW, maxPhotoH / ratio));
  const title = String(params.title ?? "").trim(), note = String(params.note ?? "").trim();
  // 没素材但有字:针别住一张写字的纸,不画假图。全空才显示「待放素材」
  const textOnly = !params.img && !!(title || note);
  const bigF = flowRows([title || note], photoW - (binder ? 80 : 180), 320, 76 * ts, 40, 1.22);
  const bigRows = textOnly ? bigF.blocks[0] : [];
  const photoH = textOnly ? Math.round(Math.max(190, bigRows.length * bigF.fs * 1.22 + 90)) : Math.round(photoW * ratio);
  const W = photoW + 70;
  const noteF = flowRows([note], photoW - 40, 112, 42 * is, 28, 1.22);
  const noteRows = note && (!textOnly || title) ? noteF.blocks[0] : [];
  const noteH = noteRows.length ? noteRows.length * noteF.fs * 1.22 + 24 : 0;
  const titleUnder = binder || photoW < 470; // 窄图顶上放不下标题,挪到图下面
  const titleF = flowRows([title], titleUnder ? photoW - 60 : photoW - 226, 92, 42 * ts, 28, 1.2);
  const titleRows = title && !textOnly ? titleF.blocks[0] : [];
  const titleH = titleRows.length ? titleRows.length * titleF.fs * 1.2 + 24 : 0;
  // 标题放顶上时整段都在素材上沿之外,几行都不会被图压住
  const top = titleUnder ? 92 : Math.max(92, titleH + 18);
  const H = top + photoH + 26 + (titleUnder ? titleH : 0) + noteH + 34;
  const X = v ? (stage.w - W) / 2 : right ? stage.w - W - 56 : 56;
  const Y = v ? Math.min(1120, stage.h - H - 260) : Math.max(40, stage.h - H - 90);

  const land = 0.36;
  const dropY = (v ? stage.h - Y + 80 : -(Y + H + 80)) * (1 - eOut(prog(t, 0, land)));
  const tau = Math.max(0, t - land);
  const A = kit.rot(binder ? 6.5 : 9, 2, 2);
  const swing = t < land ? A : A * Math.exp(-2.6 * tau) * Math.cos(8.2 * tau);
  const rest = binder ? kit.rot(-0.8, 3) : kit.rot(-2.2, 3);
  const ex = Number.isFinite(D) ? prog(t, D - 0.34, D - 0.02) : 0;
  const fall = eIn(prog(ex, 0.1, 1));
  const clipOut = eIn(prog(ex, 0.3, 1));
  const pivotX = binder ? W / 2 : 104, pivotY = top - 20;
  const handle = eBack(prog(t, land + 0.08, land + 0.34)); // 长尾夹的把手从竖着翻到趴下
  const titleK = eOut(prog(t, land + 0.24, land + 0.5));
  const backCol = kit.accent2;

  const titleEl = title ? (
<div className="skb-clp-title" style={titleUnder
                ? { left: 30, top: top + photoH + 8, width: photoW + 10, fontSize: titleF.fs, height: titleH, clipPath: `inset(0 ${f2((1 - titleK) * 100)}% 0 0)` }
                : { left: 206, top: top - 18 - titleH * 0.72, width: photoW - 190, fontSize: titleF.fs, height: titleH, clipPath: `inset(0 ${f2((1 - titleK) * 100)}% 0 0)` }}>
                {titleRows.map((r, i) => <div key={i}>{r}</div>)}
              </div>
  ) : null;

  return (
    <ScrapStage kit={kit} lands={f2(land)} className="skb-clp" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H}>
        <div style={{ position: "absolute", inset: 0, transform: `translateY(${f2(dropY)}px)` }}>
          <div style={{ position: "absolute", inset: 0, transformOrigin: `${pivotX}px ${pivotY}px`, transform: `translateY(${f2(fall * (stage.h - Y + 200))}px) rotate(${f2(swing + rest + fall * (right ? 16 : -16))}deg)` }}>
            {!binder && (
              <svg className="skb-clp-wire" width="183" height="348" viewBox="0 0 126 240" style={{ left: 14, top: top - 96 }} aria-hidden><Wire d={WIRE_BACK} /></svg>
            )}
            {!titleUnder && titleEl}
            <div className="skb-clp-back" style={{ left: 10, top: top + 16, width: photoW + 40, height: photoH + (titleUnder ? 30 + titleH : 30) + noteH, background: backCol, transform: `rotate(${f2(kit.rot(1.4, 4))}deg)` }}>
              {noteRows.length > 0 && <div className="skb-clp-note" style={{ fontSize: noteF.fs, color: kit.on(backCol), top: photoH + (titleUnder ? 22 + titleH : 22) }}>
                {noteRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={land + 0.3 + i * 0.16} step={0.025} rise={5} /></div>)}
              </div>}
            </div>
            <div className="skb-clp-photo skb-media" {...media.bind} style={{ ["--skb-fit" as string]: contain ? "contain" : "cover", left: 30, top, width: photoW, height: photoH }}>
              {params.img ? <MediaImg src={params.img} tStart={params.__start} /> : textOnly
                ? <div style={{ width: "100%", height: "100%", background: "var(--skb-card)", color: "var(--skb-card-ink)", display: "flex", flexDirection: "column", justifyContent: "center", padding: binder ? "0 40px" : "0 30px 0 150px", boxSizing: "border-box", fontFamily: "var(--skb-display)", fontWeight: 900, fontSize: bigF.fs, lineHeight: 1.22, opacity: t <= 0 ? 0 : 1 }}>{bigRows.map((r, i) => <div key={i}>{r}</div>)}</div>
                : <MediaMock />}
            </div>
            {titleUnder && titleEl}
          </div>
          <div style={{ position: "absolute", inset: 0, transform: `translateY(${f2(clipOut * (v ? stage.h - Y + 300 : -(Y + 300)))}px) rotate(${f2(clipOut * -28)}deg)`, transformOrigin: `${pivotX}px ${pivotY}px` }}>
            {binder ? (
              <svg className="skb-clp-wire" width="352" height="240" viewBox="-110 -80 220 150" style={{ left: W / 2 - 176, top: top - 118 }} aria-hidden>
                <g style={{ transformOrigin: "0 -10px", transform: `scaleY(${f2(1 - handle * 2)})` }} fill="none" stroke="#b9bec5" strokeWidth="7" strokeLinecap="round">
                  <path d="M-40 -8C-46 -40-36 -60 -22 -66" /><path d="M40 -8C46 -40 36 -60 22 -66" />
                  <path d="M-22 -66H22" />
                </g>
                <path d="M-70 -16 L70 -16 L82 36 L-82 36Z" fill="var(--skb-ink)" />
                <path d="M-70 -16 L70 -16 L74 -2 L-74 -2Z" fill="rgba(255,255,255,.26)" />
              </svg>
            ) : (
              <svg className="skb-clp-wire" width="183" height="348" viewBox="0 0 126 240" style={{ left: 14, top: top - 96 }} aria-hidden><Wire d={WIRE_FRONT} /></svg>
            )}
          </div>
        </div>
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapClipDef: EffectDef<ScrapClipParams> = {
  id: "scrap-clip",
  hideControls: ["kTexture", "kEdge"],
  addedAt: "2026-11-01",
  name: "ScrapClip",
  description: "回形针夹素材 · 超大回形针别住素材落下,整块挂在针上钟摆一样晃着停;也可换长尾夹,把手翻下来夹紧;没素材时只别一张字条",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "shot",
  demo: { title: "放一张截图", note: "就是这一页" },
  defaults: { ...KIT_DEFAULTS, hand: "", img: "", title: "", note: "", layout: "paperclip", position: "right", fit: "contain", titleSize: 100, itemSize: 100 },
  controls: [
    mediaControl("img", "素材(图片或视频)"),
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "大回形针", value: "paperclip" }, { label: "长尾夹", value: "binder" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    FIT_CONTROL,
    { key: "titleSize", label: "标题大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "手写大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapClip,
};

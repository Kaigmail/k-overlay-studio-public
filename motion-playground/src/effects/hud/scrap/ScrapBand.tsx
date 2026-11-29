import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { clipEm, eBack, eIn, emW, eOut, f2, flowRows, HAND_CONTROL, HandText, frameControls, frameDefaults, frameGeom, Grip, MediaMock, mediaControl, PAPER_CONTROL, polyCss, prog, ScrapStage, useScrapClock, type ScrapHand, type ScrapPaper, colorControl, KIT_CONTROLS, KIT_DEFAULTS, resolveKit, KitBox, PaperBg } from "./kit";
import { CAM_CONTROLS, CAM_DEFAULTS, camPip, ScrapCam, type CamSafe } from "./cam";

export interface ScrapBandParams extends Record<string, unknown> {
  paper: ScrapPaper;
  hand: ScrapHand;
  /** 版式:腰封压下方 / 竖腰封 / 腰封压顶 */
  layout: "sandwich" | "side" | "top";
  line1: string;
  line2: string;
  note: string;
  img: string;
  colorA: string;
  colorB: string;
  /** 大字大小(%) */
  bigSize: number;
  __start?: number;
  __end?: number;
}

type R = { x: number; y: number; w: number; h: number };
/** 素材(书)、腰封、手写句各在哪。竖腰封的字竖排 */
function geo(layout: string, v: boolean): { book: R; band: R; note: R } {
  if (v) {
    if (layout === "side") return { book: { x: 210, y: 180, w: 810, h: 1170 }, band: { x: 80, y: 150, w: 240, h: 1230 }, note: { x: 70, y: 1410, w: 540, h: 190 } };
    if (layout === "top") return { book: { x: 60, y: 300, w: 960, h: 1070 }, band: { x: 18, y: 180, w: 1044, h: 250 }, note: { x: 70, y: 1410, w: 540, h: 190 } };
    return { book: { x: 60, y: 180, w: 960, h: 1190 }, band: { x: 18, y: 1090, w: 1044, h: 260 }, note: { x: 70, y: 1410, w: 540, h: 190 } };
  }
  if (layout === "side") return { book: { x: 150, y: 130, w: 1160, h: 820 }, band: { x: 80, y: 84, w: 240, h: 912 }, note: { x: 1370, y: 640, w: 480, h: 320 } };
  if (layout === "top") return { book: { x: 90, y: 250, w: 1250, h: 760 }, band: { x: 44, y: 110, w: 1340, h: 230 }, note: { x: 1400, y: 640, w: 450, h: 320 } };
  return { book: { x: 90, y: 90, w: 1250, h: 830 }, band: { x: 44, y: 670, w: 1340, h: 240 }, note: { x: 1400, y: 640, w: 450, h: 320 } };
}
/** 小头像:素材和手写句都不占的那块空地 */
const SAFE: CamSafe = (p, ratio) => {
  const v = ratio === "v";
  const layout = String(p.layout || "sandwich");
  if (v) return { x: 620, y: geo(layout, true).note.y - 10, w: 420, h: 1610 - geo(layout, true).note.y };
  return { x: layout === "side" ? 1350 : 1400, y: 60, w: layout === "side" ? 520 : 470, h: 560 };
};

/** 腰封:素材像一本书放在桌上,一条印着大字的腰封从旁边抽过来勒住它,勒紧那一下书被压得一缩,两头折到书后面 */
function ScrapBand({ params, playToken }: EffectProps<ScrapBandParams>) {
  const stage = useStageSize();
  const kit = resolveKit(params);
  const layout = params.layout || "sandwich";
  const { t, D, exit } = useScrapClock(params, playToken);
  const v = stage.h > stage.w;
  const vert = layout === "side";
  const { book, band, note } = geo(layout, v);
  const noteText = (params.note ?? "").trim();
  // 文字全空:不留腰封,也不给手写句留地方,素材居中放大
  const l1 = (params.line1 ?? "").trim(), l2 = (params.line2 ?? "").trim();
  const hasBand = !!(l1 || l2);
  if (!noteText && params.camOn !== true) {
    if (v) book.h = hasBand ? book.h : 1400;
    else { book.x = (stage.w - book.w) / 2 + (layout === "side" ? 40 : 0); band.x = layout === "side" ? book.x - 70 : (stage.w - band.w) / 2; }
  }
  const sheet = eOut(prog(t, 0, 0.4));
  const out = exit(0.32);
  const bookK = eBack(prog(t, 0.18, 0.58));
  const pull = eOut(prog(t, 0.5, 0.92));
  const away = eIn(prog(t, (Number.isFinite(D) ? D : 1e9) - 0.55, (Number.isFinite(D) ? D : 1e9) - 0.2));
  const tight = t > 0.92 ? Math.exp(-(t - 0.92) * 6) * Math.cos((t - 0.92) * 22) : 0;
  const g = frameGeom(params, "win", book.w);
  const size = (Number(params.bigSize) || 100) / 100;
  const color = params.colorA || kit.accent;
  const ink = kit.on(color);
  // 一排放得下就一排读完,放不下才分两排。不再把字拆到四角
  const long = vert ? band.h - 90 : band.w - 110;
  const thick = (vert ? band.w : band.h) - 44;
  const oneEm = emW(l1) + (l2 ? 0.6 + emW(l2) : 0);
  const oneFs = Math.min(thick * 0.86 * size, long / Math.max(1, oneEm));
  const twoFs = Math.min((thick / 2 / 1.12) * size, long / Math.max(1, emW(l1), emW(l2)));
  const two = !!l2 && oneFs < twoFs;
  const fs = Math.max(40, two ? twoFs : oneFs);
  const maxEm = long / fs;
  const fold = 26;
  const poly = polyCss(kit.tornRect(vert ? band.w : band.w, band.h, 5, 1.5, 28));
  const moved = (1 - pull) * (vert ? -band.h - band.y - 80 : -band.w - band.x - 80) + away * (vert ? stage.h + 200 : stage.w + 200);
  const noteFlow = flowRows([noteText], note.w - 44, note.h - 24, v ? 66 : 60, 32, 1.25);
  return (
    <ScrapStage kit={kit} lands={hasBand ? "0.58,0.92" : "0.58"} className="skb-band" data={{ "data-layout": layout }}>
      <div className="skb-sheet" style={{ transform: `translateY(${f2((1 - sheet) * 104 - out * 104)}%)` }}>
        <PaperBg />
        <KitBox params={params}>
          <div className="skb-band-book skb-drag" {...g.drag} data-fx-role="frame" style={{ left: book.x, top: book.y, width: book.w, height: book.h, opacity: t < 0.18 ? 0 : 1, transform: `translate(${f2(g.dx)}px,${f2(g.dy)}px) rotate(${f2((1 - bookK) * -5 + kit.rot(-0.8, 2))}deg) scale(${f2(g.k * (0.86 + 0.14 * bookK) * (1 - tight * 0.012))})` }}>
            <div className="skb-band-clip">{params.img ? <MediaImg src={params.img} tStart={params.__start} /> : <MediaMock hue={32} />}</div>
            <i className="skb-band-spine" />
            <Grip p="win" />
          </div>
          {hasBand && <div className="skb-band-wrap" style={{ left: band.x, top: band.y, width: band.w, height: band.h, opacity: pull > 0 ? 1 : 0, transform: `${vert ? "translateY" : "translateX"}(${f2(moved)}px) rotate(${f2(kit.rot(vert ? 0.6 : -0.6, 4))}deg) scale${vert ? "X" : "Y"}(${f2(1 - tight * 0.04)})` }}>
            <div className="skb-band-paper" style={{ backgroundColor: color, color: ink, clipPath: poly, writingMode: vert ? "vertical-rl" : undefined, flexDirection: two ? "column" : "row", fontSize: fs, gap: two ? fs * 0.08 : fs * 0.6 }}>
              <span>{clipEm(l1, maxEm)}</span>
              {l2 && <span>{clipEm(l2, maxEm)}</span>}
            </div>
            <i className="skb-band-fold" data-at="a" style={vert ? { left: 0, right: 0, top: 0, height: fold } : { top: 0, bottom: 0, left: 0, width: fold }} />
            <i className="skb-band-fold" data-at="b" style={vert ? { left: 0, right: 0, bottom: 0, height: fold } : { top: 0, bottom: 0, right: 0, width: fold }} />
          </div>}
          {noteText && (
            <div className="skb-band-note skb-slip" style={{ left: note.x, top: note.y, maxWidth: note.w, fontSize: noteFlow.fs, opacity: t < 1 ? 0 : 1, transform: `rotate(${f2(kit.rot(-1.8, 6))}deg)` }}>
              {noteFlow.blocks[0].map((r, i) => <div key={i}><HandText text={r} t={t} at={1 + i * 0.2} step={0.035} /></div>)}
            </div>
          )}
        </KitBox>
      </div>
      <ScrapCam params={params} t={t} D={D} safe={SAFE} />
    </ScrapStage>
  );
}

export const scrapBandDef: EffectDef<ScrapBandParams> = {
  id: "scrap-band",
  addedAt: "2026-11-01",
  name: "ScrapBand",
  description: "腰封 · 素材像一本书,一条印着大字的腰封抽过来勒住它,放视频、放作品配一句话",
  tags: ["对撞并置"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  fn: "video",
  ...camPip(SAFE),
  demo: { line1: "科技", line2: "产物", note: "说到底还是工具" },
  defaults: { ...KIT_DEFAULTS, ...CAM_DEFAULTS, paper: "", hand: "", layout: "sandwich", line1: "", line2: "", note: "", img: "", colorA: "", colorB: "", bigSize: 100, ...frameDefaults("win") },
  controls: [
    PAPER_CONTROL, HAND_CONTROL,
    { key: "line1", label: "腰封大字", type: "text" },
    { key: "line2", label: "腰封大字接着(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "腰封压下方", value: "sandwich" }, { label: "竖腰封", value: "side" }, { label: "腰封压顶", value: "top" }] },
    { key: "note", label: "手写一句", type: "text" },
    mediaControl("img", "图片/视频"),
    ...frameControls("win", "素材"),
    { key: "bigSize", label: "大字大小", type: "range", min: 50, max: 160, step: 1, unit: "%" },
    colorControl("colorA", "腰封颜色(空 = 跟随)"),
    ...CAM_CONTROLS,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapBand,
};

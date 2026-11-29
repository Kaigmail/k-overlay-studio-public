import type { EffectDef, EffectProps } from "../../types";
import type { Kit } from "./kit";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { cl, clipEm, eBack, eInOut, emW, eOut, f2, fitBox, fitClock, frameControls, frameDefaults, frameGeom, Grip, HAND_CONTROL, HandText, listItems, MediaMock, mediaControl, PAPER_CONTROL, prog, ScrapStage, Stroke, tokens, Underline, useScrapClock, type ScrapHand, type ScrapPaper, colorControl, KIT_CONTROLS, KIT_DEFAULTS, resolveKit, KitBox, PaperBg } from "./kit";
import { CAM_CONTROLS, CAM_DEFAULTS, CamRoom, camPip, ScrapCam, type CamSafe } from "./cam";

export interface ScrapSpreadParams extends Record<string, unknown> {
  paper: ScrapPaper;
  hand: ScrapHand;
  /** 版式:手账落桌翻开 / 整屏对开,不要桌面和翻页 */
  layout: "book" | "flat";
  desk: string;
  cover: string;
  /** 封面标签 */
  title: string;
  nameA: string; titleA: string; pointsA: string; valueA: string; imgA: string;
  nameB: string; titleB: string; pointsB: string; valueB: string; imgB: string;
  showMedia: boolean;
  /** 左叉右勾;关掉两边都是圆点 */
  marks: boolean;
  /** 两页写完贴一句结论 */
  verdict: string;
  /** 右页第几秒开始写,0 = 左页写完自动 */
  rightAt: number;
  titleSize: number;
  pointSize: number;
  __start?: number;
  __end?: number;
}

const SAFE: CamSafe = (p, ratio) => {
  const flat = p.layout === "flat";
  if (ratio === "v") return flat
    ? { x: 760, y: 500, w: 310, h: 900, room: { dx: 20, dy: 307, k: 0.68 } }
    : { x: 720, y: 500, w: 345, h: 900, room: { dx: -20, dy: 190, k: 0.72 } };
  return flat
    ? { x: 1550, y: 290, w: 350, h: 500, room: { dx: 0, dy: 108, k: 0.8 } }
    : { x: 1385, y: 290, w: 520, h: 500, room: { dx: -60, dy: 108, k: 0.8 } };
};
const FLIP_AT = 0.5;
const FLIP_END = 1.3;
const LEFT_AT = 1.32;

/** 一页上的内容:页翻过来时是白的,落定后才一样样写上去 */
function Page({
  v, side, tag, title, points, value, img, at, t, params, verdict, kit, pw, ph, reserve,
}: {
  v: boolean; side: "l" | "r"; tag: string; title: string; points: string; value: string; img: string; at: number; t: number; params: ScrapSpreadParams; verdict: boolean; kit: Kit; pw: number; ph: number; reserve: number;
}) {
  const p = side === "l" ? "pl" : "pr";
  const media = mediaOn(params, img);
  const pts = listItems(points, 4);
  const g = frameGeom(params, p, v ? 400 : 620);
  const tagK = eBack(prog(t, at, at + 0.26));
  const mediaK = eBack(prog(t, at + 0.22, at + 0.62));
  const titleLen = tokens(title).length;
  // 这一页能写字的宽高:一长就先换行再缩字,字不出页、不压下一页
  const textW = v && media ? 438 : pw - 130;
  const base0 = ph - 92 - reserve - (tag ? 76 : 0);
  // 横版要点多又长时,素材让一点地方,字不小到读不清
  const titleEst = title ? Math.min(2, Math.ceil((emW(title) * 80) / textW)) * 80 * 1.18 + 40 : 0;
  const need = titleEst + (value ? 130 : 0) + pts.reduce((a, s) => a + Math.ceil((emW(s) * 44 * 1.06) / (textW - 48)), 0) * 44 * 1.34 + pts.length * 10 + 44;
  const mediaH = Math.max(190, Math.min(350, base0 - 40 - need));
  const textH = base0 - (!v && media ? mediaH + 40 : 0);
  const valueFs = value ? fitBox(value, textW, 150, (v ? 96 : 120), 54, 1.05) : 0;
  const titleBase = media ? (v ? 68 : 80) : v ? 92 : 104;
  const titleFs = title ? fitBox(title, textW, Math.min(textH * 0.42, 220), titleBase * ((Number(params.titleSize) || 100) / 100), 36, 1.18) : 0;
  const titleH = title ? Math.ceil((emW(title) * titleFs * 1.08) / textW) * titleFs * 1.18 + 40 : 0;
  const ptRoom = Math.max(60, textH - titleH - (value ? valueFs * 1.1 + 12 : 0) - 44);
  const ptBase = (media ? (v ? 40 : 54) : v ? 54 : 60) * ((Number(params.pointSize) || 100) / 100);
  const ptLines = (fs: number) => pts.reduce((a, s) => a + Math.ceil((emW(s) * fs * 1.06) / (textW - fs * 1.1)), 0);
  let ptFs = Math.round(ptBase);
  while (ptFs > 28 && ptLines(ptFs) * ptFs * 1.34 + pts.length * ptFs * 0.22 > ptRoom) ptFs -= 2;
  // 最小字号还放不下:每条截断到一样多的字
  const perPt = (Math.max(1, Math.floor(ptRoom / (ptFs * 1.34) / Math.max(1, pts.length))) * (textW - ptFs * 1.1)) / ptFs / 1.06;
  const ptAt = at + (media ? 0.6 : 0.34);
  return (
    <div className="skb-spr-content" data-media={media ? "1" : undefined} style={reserve ? { paddingBottom: reserve + 20 } : undefined}>
      <div className="skb-spr-text">
        {tag && (
          <div className="skb-spr-tag" data-side={side} style={{ opacity: f2(cl(tagK * 2)), transform: `rotate(${f2(kit.rot(side === "l" ? -2 : 2, 3))}deg) scaleX(${f2(0.6 + 0.4 * tagK)})` }}>
            {tag}
          </div>
        )}
        {value && <div className="skb-spr-value" style={{ fontSize: valueFs, opacity: f2(cl(tagK * 2)) }}>{value}</div>}
        {title && <div className="skb-spr-title" style={{ fontSize: titleFs }}>
          <HandText text={title} t={t} at={at + 0.1} step={0.042} />
          {side === "r" && <Underline k={eOut(prog(t, at + 0.2 + titleLen * 0.042, at + 0.55 + titleLen * 0.042))} />}
        </div>}
        {!v && media && <MediaBlock />}
        <div className="skb-spr-points" style={{ fontSize: ptFs }}>
          {pts.map((s, i) => {
            const a = ptAt + i * 0.34;
            const mk = prog(t, a - 0.06, a + 0.14);
            return (
              <div key={i} className="skb-spr-point">
                <svg className="skb-spr-mark" data-side={side} viewBox="0 0 40 40" style={{ width: ptFs * 0.72, height: ptFs * 0.72, marginTop: ptFs * 0.28 }} aria-hidden>
                  {!verdict && <circle cx="20" cy="20" r="6" style={{ opacity: mk > 0 ? 1 : 0 }} className="skb-spr-dot" />}
                  {verdict && side === "l" && (
                    <>
                      <Stroke k={prog(mk, 0, 0.55)} d="M8 8c8 8 16 17 24 25" />
                      <Stroke k={prog(mk, 0.5, 1)} d="M32 8C24 15 15 25 8 33" />
                    </>
                  )}
                  {verdict && side === "r" && <Stroke k={mk} d="M5 22c4 3 8 8 11 12 6-11 12-20 20-28" />}
                </svg>
                <span><HandText text={clipEm(s, perPt)} t={t} at={a + 0.04} step={0.022} /></span>
              </div>
            );
          })}
        </div>
      </div>
      {v && media && <MediaBlock />}
    </div>
  );

  function MediaBlock() {
    return (
      <div
        className="skb-spr-media skb-drag"
        {...g.drag}
        data-fx-role="frame"
        style={{ ...(!v ? { height: mediaH, width: (mediaH * 620) / 350 } : {}), opacity: t < at + 0.22 ? 0 : 1, transform: `translate(${f2(g.dx)}px,${f2(g.dy)}px) rotate(${f2(kit.rot(side === "l" ? -1.6 : 1.4, 4) + (1 - mediaK) * 6)}deg) scale(${f2((0.8 + 0.2 * mediaK) * g.k)})` }}
      >
        <i className="skb-tape" />
        <div className="skb-spr-clip">{img ? <MediaImg src={img} tStart={params.__start} /> : <MediaMock hue={side === "l" ? 212 : 28} />}</div>
        <Grip p={p} />
      </div>
    );
  }
}

const DEMO = { title: "两种做法", titleA: "什么都自己扛", pointsA: "事情全记在脑子里|一忙起来就漏|做完才发现错了", titleB: "交给流程去管", pointsB: "写下来,一眼看清|到点自动提醒|边做边能调整" };
/** 填了图才放;都没填时只有开箱示范给示意,换卡带内容过来不显示假图 */
const mediaOn = (p: ScrapSpreadParams, img: unknown) => !!p.showMedia && (!!img || (!p.imgA && !p.imgB && p.pointsA === DEMO.pointsA && p.pointsB === DEMO.pointsB));

/** 对开两页:手账合着落到桌上,翻开;左页写完写右页,一支箭头跨过书脊。竖版变上翻的速写本 */
function ScrapSpread({ params, playToken }: EffectProps<ScrapSpreadParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const flat = params.layout === "flat";
  const clock = useScrapClock(params, playToken);
  const nL = listItems(params.pointsA || "a|b|c", 4).length;
  const leftDur = (mediaOn(params, params.imgA) ? 0.6 : 0.34) + nL * 0.34 + 0.25;
  const rightAuto = LEFT_AT + leftDur;
  const rightAt = Number(params.rightAt) > 0 ? Number(params.rightAt) : rightAuto;
  const nR = listItems(params.pointsB || "a|b|c", 4).length;
  // 整屏对开没有翻书那一段,直接从写字开始
  const verdictAt = rightAt + (mediaOn(params, params.imgB) ? 0.6 : 0.34) + nR * 0.34 + 0.3;
  const hasVerdict = !!(params.verdict ?? "").trim();
  // 页标题没填时,名字本身就是标题
  const pagesOf = (name: string, title: string, points: string) => {
    const tt = (title ?? "").trim();
    return { tag: tt ? name : "", title: tt || name, points };
  };
  const pgA = pagesOf(params.nameA, params.titleA, params.pointsA);
  const pgB = pagesOf(params.nameB, params.titleB, params.pointsB);
  const verdictFs = hasVerdict ? fitBox(params.verdict, v ? 860 : 1300, 76, 54, 32, 1.2) : 0;
  // 结论贴纸占的地方先留出来:横版两页都留,竖版只有下面那页留
  const reserve = hasVerdict ? (v ? (flat ? 420 : 110) : 130) : 0;
  const t = fitClock(clock.t + (flat ? LEFT_AT - 0.3 : 0), clock.D + (flat ? LEFT_AT - 0.3 : 0), verdictAt + (hasVerdict ? 0.6 : 0.2));
  const sheet = eOut(prog(clock.t, 0, 0.3));
  const out = clock.exit(0.32);

  const G = flat ? (v ? { pw: 1080, ph: 960, x: 0, y: 0 } : { pw: 960, ph: 1080, x: 0, y: 0 }) : v ? { pw: 960, ph: 660, x: 60, y: 226 } : { pw: 830, ph: 900, x: 130, y: 90 };
  const A = { left: G.x, top: G.y, width: G.pw, height: G.ph };
  const B = v ? { left: G.x, top: G.y + G.ph, width: G.pw, height: G.ph } : { left: G.x + G.pw, top: G.y, width: G.pw, height: G.ph };
  const drop = flat ? 1 : eOut(prog(t, 0.05, 0.46));
  const flip = flat ? 1 : eInOut(prog(t, FLIP_AT, FLIP_END));
  const angle = flip * 180;
  const landed = flip >= 1;
  const backSide = angle > 90;
  const closed = 1 - flip;
  const bookDx = v ? 0 : (-G.pw / 2) * closed;
  const bookDy = (v ? (-G.ph / 2) * closed : 0) + (1 - drop) * 1500;
  const shade = Math.sin((angle * Math.PI) / 180);
  const leafT = v
    ? `perspective(3000px) rotateX(${f2(angle)}deg)`
    : `perspective(3000px) rotateY(${f2(-angle)}deg)`;
  const arrowK = eOut(prog(t, rightAt + 0.24, rightAt + 0.72));
  const headK = prog(arrowK, 0.78, 1);
  const lands = [f2(FLIP_END), f2(rightAt + 0.2)].join(",");

  return (
    <ScrapStage kit={kit} lands={lands} className="skb-spr" data={{ "data-layout": flat ? "flat" : "book" }} style={{ ["--skb-cover" as string]: params.cover || kit.accent }}>
      <div className="skb-sheet" style={{ transform: `translateY(${f2((1 - sheet) * 104 - out * 104)}%)`, background: params.desk || kit.desk }}>
        <KitBox params={params}><CamRoom params={params} safe={SAFE}>
        <div className="skb-spr-book" data-layout={v ? "v" : "h"} style={{ transform: `translate(${f2(bookDx)}px,${f2(bookDy)}px) rotate(${f2((1 - drop) * -7)}deg)` }}>
          <div hidden={flat} className="skb-spr-board" style={{ left: B.left - (v ? 12 : 0), top: B.top - (v ? 0 : 12), width: B.width + (v ? 24 : 12), height: B.height + (v ? 12 : 24) }} />
          {landed && <div hidden={flat} className="skb-spr-board" style={{ left: A.left - 12, top: A.top - 12, width: A.width + (v ? 24 : 12), height: A.height + (v ? 12 : 24) }} />}

          <div className="skb-spr-page" data-side="r" style={B}>
            <PaperBg />
            <div className="skb-spr-spine" />
            <Page v={v} side="r" tag={pgB.tag} title={pgB.title} points={pgB.points} value={params.valueB} img={params.imgB} pw={G.pw} ph={G.ph} reserve={reserve} at={rightAt} t={t} params={params} verdict={params.marks} kit={kit} />
            <div className="skb-spr-cast" style={{ opacity: f2(shade * 0.7) }} />
          </div>

          {landed && (
            <div className="skb-spr-page" data-side="l" style={A}>
              <PaperBg />
              <div className="skb-spr-spine" />
              <Page v={v} side="l" tag={pgA.tag} title={pgA.title} points={pgA.points} value={params.valueA} img={params.imgA} pw={G.pw} ph={G.ph} reserve={v ? 0 : reserve} at={LEFT_AT} t={t} params={params} verdict={params.marks} kit={kit} />
            </div>
          )}

          {!landed && (
            <div className="skb-spr-leaf" style={{ ...B, transform: leafT, transformOrigin: v ? "50% 0" : "0 50%" }}>
              {backSide ? (
                <div className="skb-spr-back"><PaperBg /></div>
              ) : (
                <div className="skb-spr-cover">
                  <i className="skb-spr-stitch" />
                  <div className="skb-spr-label">
                    <i className="skb-tape" />
                    {params.title}
                  </div>
                </div>
              )}
              <div className="skb-spr-leafshade" style={{ opacity: f2(shade * 0.32) }} />
            </div>
          )}

          {landed && (
            <svg className="skb-spr-arrow" style={v ? { left: 690, top: G.y + G.ph - 92, width: 150, height: 184 } : { left: 960 - 98, top: 468, width: 196, height: 130 }} viewBox={v ? "0 0 150 184" : "0 0 196 130"} aria-hidden>
              {v ? (
                <>
                  <Stroke k={arrowK} d="M40 8c52 14 74 74 50 158" />
                  <Stroke k={headK} d="M56 140c10 12 22 22 32 30 10-12 22-26 28-40" />
                </>
              ) : (
                <>
                  <Stroke k={arrowK} d="M8 92C50 30 118 20 180 70" />
                  <Stroke k={headK} d="M146 74c14 2 26 0 36-2-2-14-6-26-12-36" />
                </>
              )}
            </svg>
          )}
        </div>
        {hasVerdict && t >= verdictAt && (
          <div className="skb-spr-verdict" style={{ fontSize: verdictFs, maxWidth: v ? 920 : 1360, transform: `translateX(-50%) rotate(${f2(kit.rot(-2, 8))}deg) scale(${f2(eBack(prog(t, verdictAt, verdictAt + 0.3)))})`, bottom: v ? 390 : flat ? 36 : 106 }}>
            {params.verdict}
          </div>
        )}
        </CamRoom></KitBox>
      </div>
      <ScrapCam params={params} t={clock.t} D={clock.D} safe={SAFE} />
    </ScrapStage>
  );
}

export const scrapSpreadDef: EffectDef<ScrapSpreadParams> = {
  id: "scrap-spread",
  hideControls: ["kDisplay"],
  addedAt: "2026-11-01",
  name: "ScrapSpread",
  description: "对开两页 · 手账落到桌上翻开,左页写完写右页,箭头跨过书脊,做前后、两种做法的对比",
  tags: ["对撞并置", "翻转轮换"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  fn: "versus",
  ...camPip(SAFE),
  demo: DEMO,
  defaults: {
    ...KIT_DEFAULTS, ...CAM_DEFAULTS, camHome: "bl", camStyle: "sticker",
    paper: "", hand: "", layout: "book", desk: "", cover: "", title: "",
    nameA: "之前", titleA: "", pointsA: "", valueA: "", imgA: "",
    nameB: "之后", titleB: "", pointsB: "", valueB: "", imgB: "",
    showMedia: true, marks: true, verdict: "", rightAt: 0, titleSize: 100, pointSize: 100,
    ...frameDefaults("pl", "pr"),
  },
  controls: [
    PAPER_CONTROL, HAND_CONTROL,
    { key: "layout", label: "版式", type: "select", options: [{ label: "手账落桌翻开", value: "book" }, { label: "整屏对开", value: "flat" }] },
    colorControl("desk", "桌面颜色(空 = 跟随)"),
    colorControl("cover", "封面颜色(空 = 强调色)"),
    { key: "title", label: "封面标签", type: "text" },
    { key: "nameA", label: "左页 · 胶带小字", type: "text" },
    { key: "titleA", label: "左页 · 标题(空 = 名字当标题)", type: "text" },
    { key: "valueA", label: "左页 · 大数字(可空)", type: "text" },
    { key: "pointsA", label: "左页 · 要点", type: "text", list: { max: 4 } },
    mediaControl("imgA", "左页 · 图片/视频"),
    ...frameControls("pl", "左页素材"),
    { key: "nameB", label: "右页 · 胶带小字", type: "text" },
    { key: "titleB", label: "右页 · 标题(空 = 名字当标题)", type: "text" },
    { key: "valueB", label: "右页 · 大数字(可空)", type: "text" },
    { key: "pointsB", label: "右页 · 要点", type: "text", list: { max: 4 } },
    mediaControl("imgB", "右页 · 图片/视频"),
    ...frameControls("pr", "右页素材"),
    { key: "verdict", label: "结论(两页写完贴一句,可空)", type: "text" },
    { key: "showMedia", label: "放素材(关掉只留字)", type: "toggle" },
    { key: "marks", label: "左叉右勾(关掉是圆点)", type: "toggle" },
    { key: "rightAt", label: "右页第几秒开始写(0 = 自动)", type: "range", min: 0, max: 60, step: 0.1, unit: "s" },
    { key: "titleSize", label: "标题大小", type: "range", min: 50, max: 150, step: 1, unit: "%" },
    { key: "pointSize", label: "要点字大小", type: "range", min: 50, max: 150, step: 1, unit: "%" },
    ...CAM_CONTROLS,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapSpread,
};

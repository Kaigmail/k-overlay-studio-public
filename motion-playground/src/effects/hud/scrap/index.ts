import type { StyleSet } from "../../styleRecipe";
import type { EffectDef } from "../../types";
import { withDemo } from "../../cardDemo";
import { faceFit, type Rect } from "../../stageAvoid";
import { SCRAP_RECIPES } from "./recipes";
import { SCRAP_SPOT_ALTS, SCRAP_SPOTS } from "./spots";
import { scrapBoardDef } from "./ScrapBoard";
import { scrapWallDef } from "./ScrapWall";
import { scrapPunchDef } from "./ScrapPunch";
import { scrapGiantDef } from "./ScrapGiant";
import { scrapBandDef } from "./ScrapBand";
import { scrapChapterDef } from "./ScrapChapter";
import { scrapIndexDef } from "./ScrapIndex";
import { scrapSpreadDef } from "./ScrapSpread";
import { scrapTicketsDef } from "./ScrapTickets";
import { scrapChecklistDef } from "./ScrapChecklist";
import { scrapNotesDef } from "./ScrapNotes";
import { scrapTitleDef } from "./ScrapTitle";
import { scrapCutoutDef } from "./ScrapCutout";
import { scrapTearDef } from "./ScrapTear";
import { scrapFollowDef } from "./ScrapFollow";
import { scrapCommentDef } from "./ScrapComment";
import { scrapChapterStripDef } from "./ScrapChapterStrip";
import { scrapHighlightDef } from "./ScrapHighlight";
import { scrapStampDef } from "./ScrapStamp";
import { scrapTagDef } from "./ScrapTag";
import { scrapNumberDef } from "./ScrapNumber";
import { scrapStrikeDef } from "./ScrapStrike";
import { scrapNoteDef } from "./ScrapNote";
import { scrapNameDef } from "./ScrapName";
import { scrapArrowDef } from "./ScrapArrow";
import { scrapClipDef } from "./ScrapClip";
import { scrapFrameDef } from "./ScrapFrame";
import { scrapPieDef } from "./ScrapPie";
import { scrapBarsDef } from "./ScrapBars";
import { scrapLineDef } from "./ScrapLine";
import { scrapVersusDef } from "./ScrapVersus";
import { scrapFlowDef } from "./ScrapFlow";
import { scrapCornerDef } from "./ScrapCorner";
import { scrapTabsDef } from "./ScrapTabs";
import { scrapRulerDef } from "./ScrapRuler";
import { scrapCamPhotoDef } from "./ScrapCamPhoto";
import { scrapCamTornDef } from "./ScrapCamTorn";
import { scrapCamSplitDef } from "./ScrapCamSplit";
import { scrapSubHandDef } from "./ScrapSubHand";
import { scrapSubTapeDef } from "./ScrapSubTape";
import { scrapSubCutDef } from "./ScrapSubCut";
import { scrapStickerDef } from "./ScrapSticker";
import { scrapReceiptDef } from "./ScrapReceipt";
import { scrapProgressDef } from "./ScrapProgress";
import { scrapRankDef } from "./ScrapRank";
import { scrapCalendarDef } from "./ScrapCalendar";
import { scrapBeforeDef } from "./ScrapBefore";
import { scrapCrumpleDef } from "./ScrapCrumple";
import { scrapRelationDef } from "./ScrapRelation";
import { scrapRecipeDef } from "./ScrapRecipe";
import { scrapMapDef } from "./ScrapMap";
import { scrapTableDef } from "./ScrapTable";
import { scrapBubbleDef } from "./ScrapBubble";
import { scrapCircleDef } from "./ScrapCircle";
import { scrapBadgeDef } from "./ScrapBadge";
import { scrapPolaroidDef } from "./ScrapPolaroid";
import { scrapAlbumDef } from "./ScrapAlbum";

/** 卡画的时候会被 faceFit 挪开,落位表也要算上,否则同屏相撞查的是旧位置 */
function fittedSpot<F extends ((p: any, r: any) => Rect[]) | undefined>(at: F): F {
  if (!at) return at;
  return ((p: any, r: any) => at(p, r).map((b) => {
    if (r !== "h" && r !== "v") return b;
    const m = faceFit(p, r === "v" ? { w: 1080, h: 1920 } : { w: 1920, h: 1080 }, b);
    return { ...b, x: b.x * m.k + m.dx, y: b.y * m.k + m.dy, w: b.w * m.k, h: b.h * m.k };
  })) as F;
}

/** 手账拼贴风的唯一入口。registry.ts 只接这一个对象 */
export const scrapSet: StyleSet<EffectDef<any>> = {
  id: "scrap",
  title: "手账拼贴风 · Scrapbook",
  recipes: SCRAP_RECIPES,
  effects: [scrapBoardDef, scrapWallDef, scrapPunchDef, scrapGiantDef, scrapBandDef, scrapChapterDef, scrapIndexDef, scrapSpreadDef, scrapTicketsDef, scrapChecklistDef, scrapNotesDef, scrapTitleDef, scrapCutoutDef, scrapTearDef, scrapFollowDef, scrapCommentDef, scrapChapterStripDef, scrapHighlightDef, scrapStampDef, scrapTagDef, scrapNumberDef, scrapStrikeDef, scrapNoteDef, scrapNameDef, scrapArrowDef, scrapClipDef, scrapFrameDef, scrapPieDef, scrapBarsDef, scrapLineDef, scrapVersusDef, scrapFlowDef, scrapCornerDef, scrapTabsDef, scrapRulerDef, scrapCamPhotoDef, scrapCamTornDef, scrapCamSplitDef, scrapSubHandDef, scrapSubTapeDef, scrapSubCutDef, scrapStickerDef, scrapReceiptDef, scrapProgressDef, scrapRankDef, scrapCalendarDef, scrapBeforeDef, scrapCrumpleDef, scrapRelationDef, scrapRecipeDef, scrapMapDef, scrapTableDef, scrapBubbleDef, scrapCircleDef, scrapBadgeDef, scrapPolaroidDef, scrapAlbumDef].map((d) => withDemo<any>({ ...d, spotAt: fittedSpot(SCRAP_SPOTS[d.id]), spotAlt: fittedSpot(SCRAP_SPOT_ALTS[d.id]) })),
};

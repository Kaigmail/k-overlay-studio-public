import type { EffectDef } from "../../types";
import { stageSize } from "../../../stage";
import { zoneOf } from "./zones";
import type { StyleSet } from "../../styleRecipe";
import { withDemo } from "../../cardDemo";
import { CREW_RECIPES } from "../../crewTheme";
import { zyAsideDef } from "./ZyAside";
import { zyTitleStackDef } from "./ZyTitleStack";
import { zyTitleBulbsDef } from "./ZyTitleBulbs";
import { zyChapterBlinkDef } from "./ZyChapterBlink";
import { zyChapterRollDef } from "./ZyChapterRoll";
import { zyFollowHandDef } from "./ZyFollowHand";
import { zyCommentMicDef } from "./ZyCommentMic";
import { zyQuoteAccentDef } from "./ZyQuoteAccent";
import { zyQuotePressDef } from "./ZyQuotePress";
import { zyQuoteFlipDef } from "./ZyQuoteFlip";
import { zyVerdictGavelDef } from "./ZyVerdictGavel";
import { zyChapterTagDef } from "./ZyChapterTag";
import { zyVerdictSealDef } from "./ZyVerdictSeal";
import { zyWordFlankDef } from "./ZyWordFlank";
import { zyWordRainDef } from "./ZyWordRain";
import { zyNumSlotDef } from "./ZyNumSlot";
import { zyNumJellyDef } from "./ZyNumJelly";
import { zySharePizzaDef } from "./ZySharePizza";
import { zyShareTubeDef } from "./ZyShareTube";
import { zyRankPodiumDef } from "./ZyRankPodium";
import { zyRankRaceDef } from "./ZyRankRace";
import { zyTrendNoodleDef } from "./ZyTrendNoodle";
import { zyTrendDaysDef } from "./ZyTrendDays";
import { zyVsSeesawDef } from "./ZyVsSeesaw";
import { zyVsPushDef } from "./ZyVsPush";
import { zyVsTurnDef } from "./ZyVsTurn";
import { zyFlipKnockDef } from "./ZyFlipKnock";
import { zyPainTowerDef } from "./ZyPainTower";
import { zyStepsHopDef } from "./ZyStepsHop";
import { zyStepsPipeDef } from "./ZyStepsPipe";
import { zyCheckPopDef } from "./ZyCheckPop";
import { zyCheckBasketDef } from "./ZyCheckBasket";
import { zyTimeTrainDef } from "./ZyTimeTrain";
import { zyTimeBeadsDef } from "./ZyTimeBeads";
import { zyMapBalloonsDef } from "./ZyMapBalloons";
import { zyIndexLiftDef } from "./ZyIndexLift";
import { zyGridTetrisDef } from "./ZyGridTetris";
import { zyGridWheelDef } from "./ZyGridWheel";
import { zyTermPeekDef } from "./ZyTermPeek";
import { zyPointSpotDef } from "./ZyPointSpot";
import { zyPointLassoDef } from "./ZyPointLasso";
import { zyNameBounceDef } from "./ZyNameBounce";
import { zyNameTagDef } from "./ZyNameTag";
import { zyShotShapeDef } from "./ZyShotShape";
import { zyShotPeelDef } from "./ZyShotPeel";
import { zyWallBeatDef } from "./ZyWallBeat";
import { zyWallBeltDef } from "./ZyWallBelt";
import { zyVideoTvDef } from "./ZyVideoTv";
import { zyVideoWatchDef } from "./ZyVideoWatch";
import { zyCornerEyesDef } from "./ZyCornerEyes";
import { zyBarNoodleDef } from "./ZyBarNoodle";
import { zyBarRunnerDef } from "./ZyBarRunner";
import { zyCamTvDef } from "./ZyCamTv";
import { zyCamStickerDef } from "./ZyCamSticker";
import { zyCamCurtainDef } from "./ZyCamCurtain";
import { zyCapTilesDef } from "./ZyCapTiles";
import { zyCapDuetDef } from "./ZyCapDuet";
import { zyCapBallDef } from "./ZyCapBall";

/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
const withZones = (d: EffectDef<any>): EffectDef<any> => {
  if (d.fn === "camera" || d.fn === "caption" || d.fn === "persistent") return d;
  const blockZone = (p: Record<string, unknown>, ratio: "h" | "v" | "4:3") => zoneOf(d.id, p, ratio);
  if (d.fn !== "pointer") return { ...d, blockZone };
  // 指向类指着画面上的东西,不能整块挪:不让,字幕躲它。铺满整屏的(压暗找东西)不算
  return { ...d, holdZone: (p, ratio) => { const z = zoneOf(d.id, p, ratio); return z && z.w * z.h < stageSize(ratio).w * stageSize(ratio).h * 0.25 ? z : null; } };
};

/**
 * 节目组风格对外的唯一入口。新卡加进 effects,registry.ts 不用动。
 * 样式不能在这里 import:22 个脚本用 Node 读 registry,碰到 .css 直接崩(导出就是其中之一)。
 * style.css 在 App.tsx、ExportView.tsx 里紧跟 hud.css 引入。
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const zySet: StyleSet<EffectDef<any>> = {
  id: "zy",
  title: "节目组 · Crew",
  effects: [zyTitleStackDef, zyTitleBulbsDef, zyChapterBlinkDef, zyChapterRollDef, zyChapterTagDef, zyFollowHandDef, zyCommentMicDef, zyQuoteAccentDef, zyQuotePressDef, zyQuoteFlipDef, zyVerdictGavelDef, zyVerdictSealDef, zyWordFlankDef, zyWordRainDef, zyNumSlotDef, zyNumJellyDef, zySharePizzaDef, zyShareTubeDef, zyRankPodiumDef, zyRankRaceDef, zyTrendNoodleDef, zyTrendDaysDef, zyVsSeesawDef, zyVsPushDef, zyVsTurnDef, zyFlipKnockDef, zyPainTowerDef, zyStepsHopDef, zyStepsPipeDef, zyCheckPopDef, zyCheckBasketDef, zyTimeTrainDef, zyTimeBeadsDef, zyMapBalloonsDef, zyIndexLiftDef, zyGridTetrisDef, zyGridWheelDef, zyAsideDef, zyTermPeekDef, zyPointSpotDef, zyPointLassoDef, zyNameBounceDef, zyNameTagDef, zyShotShapeDef, zyShotPeelDef, zyWallBeatDef, zyWallBeltDef, zyVideoTvDef, zyVideoWatchDef, zyCornerEyesDef, zyBarNoodleDef, zyBarRunnerDef, zyCamTvDef, zyCamStickerDef, zyCamCurtainDef, zyCapTilesDef, zyCapDuetDef, zyCapBallDef].map((d) => withZones(withDemo<any>(d))),
  recipes: CREW_RECIPES,
};

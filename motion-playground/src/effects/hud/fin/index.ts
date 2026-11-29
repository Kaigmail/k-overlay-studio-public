import type { EffectDef } from "../../types";
import type { StyleSet } from "../../styleRecipe";
import { withDemo } from "../../cardDemo";
import { FIN_RECIPES } from "./theme";
import { finAlertDef } from "./FinAlert";
import { finPathDef } from "./FinPath";
import { finMatrixDef } from "./FinMatrix";
import { finRailDef } from "./FinRail";
import { finHourglassDef } from "./FinHourglass";
import { finStandeeDef } from "./FinStandee";
import { finMacroDef } from "./FinMacro";
import { finWallDef } from "./FinWall";
import { finCineDef } from "./FinCine";
import { finFocusDef } from "./FinFocus";
import { finFlipboardDef } from "./FinFlipboard";
import { finTickerDef } from "./FinTicker";
import { finWedgeDef } from "./FinWedge";
import { finTableDef } from "./FinTable";
import { finSliderDef } from "./FinSlider";
import { finCoverDef } from "./FinCover";
import { finChapterDef } from "./FinChapter";
import { finNextDef } from "./FinNext";
import { finSpotDef } from "./FinSpot";
import { finPageDef } from "./FinPage";
import { finVerdictDef } from "./FinVerdict";
import { finSubDef } from "./FinSub";
import { finSubBarDef } from "./FinSubBar";
import { finSubFocusDef } from "./FinSubFocus";
import { finPipCamDef } from "./FinPipCam";
import { finOrbitCamDef } from "./FinOrbitCam";
import { finSplitCamDef } from "./FinSplitCam";
import { finScreenDef } from "./FinScreen";
import { finProgressDef } from "./FinProgress";
import { finEntryDef } from "./FinEntry";
import { finFootnoteDef } from "./FinFootnote";
import { finLoupeDef } from "./FinLoupe";
import { finCalloutDef } from "./FinCallout";
import { finExhibitDef } from "./FinExhibit";
import { finConstellationDef } from "./FinConstellation";
import { finBarsDef } from "./FinBars";
import { finDuelDef } from "./FinDuel";
import { finStrikeDef } from "./FinStrike";
import { finDatesDef } from "./FinDates";
import { finOrbitDef } from "./FinOrbit";
import { finDeckDef } from "./FinDeck";
import { finBignoDef } from "./FinBigno";
import { finFlankDef } from "./FinFlank";
import { finFollowDef } from "./FinFollow";
import { finRingDef } from "./FinRing";
import { finSealDef } from "./FinSeal";
import { finTitleDef } from "./FinTitle";
import { finDuoDef } from "./FinDuo";
import { finFigureDef } from "./FinFigure";
import { finLedgerDef } from "./FinLedger";
import { finLineDef } from "./FinLine";
import { finPlateDef } from "./FinPlate";
import { finQuoteDef } from "./FinQuote";
import { finSparkDef } from "./FinSpark";
import { finTagDef } from "./FinTag";
import { finTickDef } from "./FinTick";
import { finTreeDef } from "./FinTree";

/**
 * 财经风对外的唯一入口。新卡加进 effects,registry.ts 不用动。
 * 样式不能在这里 import:22 个脚本用 Node 读 registry,碰到 .css 直接崩(导出就是其中之一)。
 * style.css 在 App.tsx、ExportView.tsx 里紧跟 hud.css 引入。
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const finSet: StyleSet<EffectDef<any>> = {
  id: "fin",
  title: "财经风",
  effects: [finTreeDef, finLedgerDef, finLineDef, finDuoDef, finTagDef, finFigureDef, finQuoteDef, finPlateDef, finTickDef, finSparkDef, finTitleDef, finBignoDef, finFollowDef, finSealDef, finFlankDef, finRingDef, finBarsDef, finDuelDef, finStrikeDef, finDatesDef, finOrbitDef, finDeckDef, finEntryDef, finFootnoteDef, finLoupeDef, finCalloutDef, finExhibitDef, finConstellationDef, finPipCamDef, finOrbitCamDef, finSplitCamDef, finScreenDef, finProgressDef, finSubDef, finSubBarDef, finSubFocusDef, finCoverDef, finChapterDef, finNextDef, finSpotDef, finPageDef, finVerdictDef, finFocusDef, finFlipboardDef, finTickerDef, finWedgeDef, finTableDef, finSliderDef, finAlertDef, finPathDef, finMatrixDef, finRailDef, finHourglassDef, finStandeeDef, finMacroDef, finWallDef, finCineDef].map((d: EffectDef<any>) => withDemo(d)),
  recipes: FIN_RECIPES,
};

import type { EffectDef } from "../../types";
import { withDemo } from "../../cardDemo";
import type { StyleSet } from "../../styleRecipe";
import { PRO_RECIPES } from "./recipes";
import { withProStage } from "./libraryKit";
import { proChapterDef } from "./ProChapter";
import { proContactDef } from "./ProContact";
import { proCoverDef } from "./ProCover";
import { proLedgerDef } from "./ProLedger";
import { proLineDef } from "./ProLine";
import { proCompareDef } from "./ProCompare";
import { proDimensionDef } from "./ProDimension";
import { proExhibitDef } from "./ProExhibit";
import { proFlowDef } from "./ProFlow";
import { proRankDef } from "./ProRank";
import { proRedlineDef } from "./ProRedline";
import { proShareDef } from "./ProShare";
import { proTimelineDef } from "./ProTimeline";
import { proTitleDef } from "./ProTitle";
import { proTocDef } from "./ProToc";
import { proTreeDef } from "./ProTree";
import { proPipDef } from "./ProPip";
import { proCornercamDef } from "./ProCornercam";
import { proSplitcamDef } from "./ProSplitcam";
import { proTopicDef } from "./ProTopic";
import { proSectionbarDef } from "./ProSectionbar";
import { proSubDef } from "./ProSub";
import { proSubbarDef } from "./ProSubbar";
import { proSubfocusDef } from "./ProSubfocus";
import { proProgressDef } from "./ProProgress";
import { proNameplateDef } from "./ProNameplate";
import { proQuoteDef } from "./ProQuote";
import { proArticleDef } from "./ProArticle";
import { proUnderlineDef } from "./ProUnderline";
import { proVerdictDef } from "./ProVerdict";
import { proNoteDef } from "./ProNote";
import { proKeywordDef } from "./ProKeyword";
import { proFlankDef } from "./ProFlank";
import { proFigureDef } from "./ProFigure";
import { proRangeDef } from "./ProRange";
import { proBlockDef } from "./ProBlock";
import { proTableDef } from "./ProTable";
import { proBarsDef } from "./ProBars";
import { proWipeDef } from "./ProWipe";
import { proRiskDef } from "./ProRisk";
import { proStepsDef } from "./ProSteps";
import { proCheckDef } from "./ProCheck";
import { proEvidenceDef } from "./ProEvidence";
import { proDeadlineDef } from "./ProDeadline";
import { proElementDef } from "./ProElement";
import { proPointsDef } from "./ProPoints";
import { proCaseDef } from "./ProCase";
import { proTermDef } from "./ProTerm";
import { proFootnoteDef } from "./ProFootnote";
import { proCalloutDef } from "./ProCallout";
import { proCredentialDef } from "./ProCredential";
import { proListingDef } from "./ProListing";
import { proGalleryDef } from "./ProGallery";
import { proShelfDef } from "./ProShelf";
import { proScreenDef } from "./ProScreen";
import { proSplitDef } from "./ProSplit";
import { proInviteDef } from "./ProInvite";

/**
 * 专业风对外的唯一入口。新卡在这里加一行,registry.ts 不用动。
 * 样式不能在这里 import:脚本用 Node 读 registry,碰到 .css 会崩。style.css 在 App.tsx、ExportView.tsx 里紧跟 hud.css 引入。
 */
export const proSet: StyleSet<EffectDef<any>> = {
  id: "pro",
  title: "专业风 · Professional",
  effects: [proLedgerDef, proTitleDef, proCoverDef, proChapterDef, proTocDef, proContactDef, proShareDef, proCompareDef, proFlowDef, proExhibitDef, proRedlineDef, proLineDef, proRankDef, proTimelineDef, proTreeDef, proDimensionDef, proPipDef, proCornercamDef, proSplitcamDef, proTopicDef, proSectionbarDef, proSubDef, proSubbarDef, proSubfocusDef, proProgressDef, proNameplateDef, proQuoteDef, proArticleDef, proUnderlineDef, proVerdictDef, proNoteDef, proKeywordDef, proFlankDef, proFigureDef, proRangeDef, proBlockDef, proTableDef, proBarsDef, proWipeDef, proRiskDef, proStepsDef, proCheckDef, proEvidenceDef, proDeadlineDef, proElementDef, proPointsDef, proCaseDef, proTermDef, proFootnoteDef, proCalloutDef, proCredentialDef, proListingDef, proGalleryDef, proShelfDef, proScreenDef, proSplitDef, proInviteDef].map((d) => d.id === "pro-bars" ? d : withProStage(withDemo<any>(d))),
  recipes: PRO_RECIPES,
};

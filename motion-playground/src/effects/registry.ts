import type { StyleSet } from "./styleRecipe";
import { scrapSet } from "./hud/scrap";
import {
  zineSemCompareDef,
  zineSemStepsDef,
  zineSemMetricDef,
  zineSemBarsDef,
  zineSemWarningDef,
  zineSemFormulaDef,
  zineSemChecklistDef,
  zineSemProsconsDef,
  zineSemPyramidDef,
  zineSemFunnelDef,
  kineticSemCompareDef,
  kineticSemStepsDef,
  kineticSemMetricDef,
  kineticSemQuoteDef,
  kineticSemWarningDef,
  kineticSemFormulaDef,
  kineticSemProsconsDef,
  glassSemCompareDef,
  glassSemStepsDef,
  glassSemMetricDef,
  glassSemBarsDef,
  glassSemTimelineDef,
  glassSemQuoteDef,
  glassSemWarningDef,
  glassSemCycleDef,
  glassSemBalanceDef,
  glassSemFunnelDef,
  doodleSemMetricDef,
  doodleSemBarsDef,
  doodleSemQuoteDef,
  doodleSemWarningDef,
  doodleSemFormulaDef,
  doodleSemChecklistDef,
} from "./packs/semanticDefs";
import { captionZoomDef } from "./captions/zoom";
import { captionSlamDef } from "./captions/slam";
import { captionSlideDef } from "./captions/slide";
import { captionDropDef } from "./captions/drop";
import { captionTrackingDef } from "./captions/tracking";
import { captionFocusDef } from "./captions/focus";
import { captionGlitchDef } from "./captions/glitch";
import { captionNeonDef } from "./captions/neon";
import { captionOutlineDef } from "./captions/outline";
import { captionHighlightDef } from "./captions/highlight";
import { captionUnderlineDef } from "./captions/underline";
import { captionSplitDef } from "./captions/split";
import { captionShutterDef } from "./captions/shutter";
import { captionOrbitDef } from "./captions/orbit";
import { captionElasticDef } from "./captions/elastic";
import { captionBounceDef } from "./captions/bounce";
import { captionRevealDef } from "./captions/reveal";
import { captionEditorialDef } from "./captions/editorial";
import { captionTypewriterDef } from "./captions/typewriter";
import { captionKaraokeDef } from "./captions/karaoke";
import { captionWipeDef } from "./captions/wipe";
import { captionWaveDef } from "./captions/wave";
import { captionFlipDef } from "./captions/flip";
import { zySet } from "./hud/zongyi";
import { varietyImpactDef } from "./packs/variety-impact";
import { varietyReactionDef } from "./packs/variety-reaction";
import { varietyBubbleDef } from "./packs/variety-bubble";
import { varietyRevealDef } from "./packs/variety-reveal";
import { varietyVersusDef } from "./packs/variety-versus";
import { varietyScoreDef } from "./packs/variety-score";
import { varietyVoteDef } from "./packs/variety-vote";
import { varietyCountdownDef } from "./packs/variety-countdown";
import { varietyMissionDef } from "./packs/variety-mission";
import { varietyAwardDef } from "./packs/variety-award";
import { varietyNameplateDef } from "./packs/variety-nameplate";
import { varietyQaDef } from "./packs/variety-qa";
import { varietyRankingDef } from "./packs/variety-ranking";
import { varietyPhotoDef } from "./packs/variety-photo";
import { varietyCelebrateDef } from "./packs/variety-celebrate";
import { cyberNeonDef } from "./packs/cyber-neon";
import { cyberTerminalDef } from "./packs/cyber-terminal";
import { cyberAlertDef } from "./packs/cyber-alert";
import { cyberIdentityDef } from "./packs/cyber-identity";
import { cyberTargetDef } from "./packs/cyber-target";
import { cyberRadarDef } from "./packs/cyber-radar";
import { cyberEnergyDef } from "./packs/cyber-energy";
import { cyberDataDef } from "./packs/cyber-data";
import { cyberNetworkDef } from "./packs/cyber-network";
import { cyberFlowDef } from "./packs/cyber-flow";
import { cyberHologramDef } from "./packs/cyber-hologram";
import { cyberAccessDef } from "./packs/cyber-access";
import { cyberMapDef } from "./packs/cyber-map";
import { cyberSpectrumDef } from "./packs/cyber-spectrum";
import { cyberMissionDef } from "./packs/cyber-mission";
import { zineHeadlineDef } from "./packs/zine-headline";
import { zinePosterDef } from "./packs/zine-poster";
import { zineTearDef } from "./packs/zine-tear";
import { zineStampDef } from "./packs/zine-stamp";
import { zineXeroxDef } from "./packs/zine-xerox";
import { kineticKeywordDef } from "./packs/kinetic-keyword";
import { kineticRevealDef } from "./packs/kinetic-reveal";
import { kineticBounceDef } from "./packs/kinetic-bounce";
import { kineticStretchDef } from "./packs/kinetic-stretch";
import { kineticSlideDef } from "./packs/kinetic-slide";
import { kineticRotateDef } from "./packs/kinetic-rotate";
import { kineticHeroDef } from "./packs/kinetic-hero";
import { kineticFocusDef } from "./packs/kinetic-focus";
import { glassCardDef } from "./packs/glass-card";
import { glassPanelDef } from "./packs/glass-panel";
import { glassTagDef } from "./packs/glass-tag";
import { glassButtonDef } from "./packs/glass-button";
import { glassOrbDef } from "./packs/glass-orb";
import type { EffectDef } from "./types";
import { withBreath } from "./breath";
import { withLibraryCard } from "./libraryCard";
import { doodleStickmanDef } from "./doodle/Stickman";
import { doodleArrowDef } from "./doodle/Arrow";
import { doodleCircleDef } from "./doodle/Circle";
import { doodleIconDef } from "./doodle/Icon";
import { doodleProcessDef } from "./doodle/Process";
import { doodleSpeechDef } from "./doodle/Speech";
import { doodleRelationshipDef } from "./doodle/Relationship";
import { doodleBeforeAfterDef } from "./doodle/BeforeAfter";
import { doodleSceneDef } from "./doodle/Scene";
import { metricFocusDef } from "./MetricFocus";
import { compareSplitDef } from "./CompareSplit";
import { quoteLockupDef } from "./QuoteLockup";
import { stepTimelineDef } from "./hud/StepTimeline";
import { rankBarsDef } from "./hud/RankBars";
import { scaleSwapDef } from "./hud/ScaleSwap";
import { stackShareDef } from "./hud/StackShare";
import { columnStackDef } from "./hud/ColumnStack";
import { stairBarsDef } from "./hud/StairBars";
import { multiplyGridDef } from "./hud/MultiplyGrid";
import { actionBandDef } from "./hud/ActionBand";
import { compareBarsDef } from "./hud/CompareBars";
import { chipClusterDef } from "./hud/ChipCluster";
import { punchPillDef } from "./hud/PunchPill";
import { painPointsDef } from "./hud/PainPoints";
import { termCardDef } from "./hud/TermCard";
import { checklistDef } from "./hud/Checklist";
import { quoteCiteDef } from "./hud/QuoteCite";
import { markerHighlightDef } from "./hud/MarkerHighlight";
import { terminal3DDef } from "./hud/Terminal3D";
import { ringMetricDef } from "./hud/RingMetric";
import { ecosystemHubDef } from "./hud/EcosystemHub";
import { flowChartDef } from "./hud/FlowChart";
import { projectWindowDef } from "./hud/ProjectWindow";
import { steerHintDef } from "./hud/SteerHint";
import { timelineHDef } from "./hud/TimelineH";
import { versusCardDef } from "./hud/VersusCard";
import { uiCalloutDef } from "./hud/UICallout";
import { lightSweepDef } from "./hud/LightSweep";
import { convergeDef } from "./hud/Converge";
import { kineticWordsDef } from "./hud/KineticWords";
import { finSet } from "./hud/fin";
import { karaokeLineDef } from "./hud/KaraokeLine";
import { strikeFlipDef } from "./hud/StrikeFlip";
import { numberBeatsDef } from "./hud/NumberBeats";
import { wordSpinDef } from "./hud/WordSpin";
import { outlineTreeDef } from "./hud/OutlineTree";
import { charAssembleDef } from "./hud/CharAssemble";
import { typeShiftDef } from "./hud/TypeShift";
import { blurTextDef } from "./hud/BlurText";
import { rollingLettersDef } from "./hud/RollingLetters";
import { decryptTextDef } from "./hud/DecryptText";
import { trueFocusDef } from "./hud/TrueFocus";
import { odometerDef } from "./hud/Odometer";
import { cardSwapDef } from "./hud/CardSwap";
import { stepperFlowDef } from "./hud/StepperFlow";
import { letterGlitchDef } from "./hud/LetterGlitch";
import { magicBentoDef } from "./hud/MagicBento";
import { screenDemoDef } from "./hud/ScreenDemo";
import { camPanDef } from "./hud/CamPan";
import { focusCardDef } from "./hud/FocusCard";
import { pipShrinkDef } from "./hud/PipShrink";
import { layoutShotDef } from "./hud/LayoutShot";
import { coverStackDef } from "./hud/CoverStack";
import { coverFlowDef } from "./hud/CoverFlow";
import { spaceTourDef } from "./hud/SpaceTour";
import { dustFieldDef } from "./hud/DustField";
import { chapterBarDef } from "./hud/ChapterBar";
import { captionTrackDef } from "./hud/CaptionTrack";
import { statProofDef } from "./hud/StatProof";
import { burstHaloDef } from "./hud/BurstHalo";
import { punchZoomDef } from "./hud/PunchZoom";
import { ambientWashDef } from "./hud/AmbientWash";
import { glassPaneDef } from "./hud/GlassPane";
import { frostScreenDef } from "./hud/FrostScreen";
import { camFrameDef } from "./hud/CamFrame";
import { studioBuildDef } from "./hud/StudioBuild";
import { replicateLoopDef } from "./hud/ReplicateLoop";
import { duoTitleDef } from "./hud/DuoTitle";
import { ghostVideoDef } from "./hud/GhostVideo";
import { phoneShotDef } from "./hud/PhoneShot";
import { docScrollDef } from "./hud/DocScroll";
import { factStackDef } from "./hud/FactStack";
import { proofShotDef } from "./hud/ProofShot";
import { proofWallDef } from "./hud/ProofWall";
import { winLoseDef } from "./hud/WinLose";
import { ruleCardDef } from "./hud/RuleCard";
import { barRaceDef } from "./hud/BarRace";
import { growthCurveDef } from "./hud/GrowthCurve";
import { quadMapDef } from "./hud/QuadMap";
import { mapTerritoryDef } from "./hud/MapTerritory";
import { glowBadgesDef } from "./hud/GlowBadges";
import { infoBoardDef } from "./hud/InfoBoard";
import { entityChipsDef } from "./hud/EntityChips";
import { dotCrowdDef } from "./hud/DotCrowd";
import { photoHaloDef } from "./hud/PhotoHalo";
import { wordFlankDef } from "./hud/WordFlank";
import { focusTakeoverDef } from "./hud/FocusTakeover";
import { iconPopDef } from "./hud/IconPop";
import { sectionHeadDef } from "./hud/SectionHead";
import { divergeLinesDef } from "./hud/DivergeLines";
import { dropArrowDef } from "./hud/DropArrow";
import { formulaPillDef } from "./hud/FormulaPill";
import { iconVetoDef } from "./hud/IconVeto";
import { demoTourDef } from "./hud/DemoTour";
import { warpTitleDef } from "./hud/WarpTitle";
import { strokeTitleDef } from "./hud/StrokeTitle";
import { pinBoardDef } from "./hud/PinBoard";
import { handLiftDef } from "./hud/HandLift";
import { clipParadeDef } from "./hud/ClipParade";
import { videoShowcaseDef } from "./hud/VideoShowcase";
import { demoRailDef } from "./hud/DemoRail";
// 暂时收起:demo-dissect 准备挪到别的工作台,先不注册进卡片库(2026-09-10)
//   卡的实现仍在 hud/DemoDissect.tsx,想要回来就把下面这行和分组里的 demoDissectDef 一起恢复
// import { demoDissectDef } from "./hud/DemoDissect";
import { iconSwarmDef } from "./hud/IconSwarm";
import { costCutDef } from "./hud/CostCut";
import { compareWipeDef } from "./hud/CompareWipe";
import { clipFlowDef } from "./hud/ClipFlow";
import { stickFallDef } from "./hud/StickFall";
import { teamUpDef } from "./hud/TeamUp";
import { chatVolleyDef } from "./hud/ChatVolley";
import { costCollapseDef } from "./hud/CostCollapse";
import { tierGateDef } from "./hud/TierGate";
import { shotPopDef } from "./hud/ShotPop";
import { painCrossDef } from "./hud/PainCross";
import { painShatterDef } from "./hud/PainShatter";
import { painVortexDef } from "./hud/PainVortex";
import { flipReelDef } from "./hud/FlipReel";
import { flipKnockDef } from "./hud/FlipKnock";
import { trackCollapseDef } from "./hud/TrackCollapse";
import { handOffDef } from "./hud/HandOff";
import { reuseSlotsDef } from "./hud/ReuseSlots";
import { libraryFillDef } from "./hud/LibraryFill";
import { followCtaDef } from "./hud/FollowCta";
import { likeSaveDef } from "./hud/LikeSave";
import { clockPromiseDef } from "./hud/ClockPromise";
import { tripleVerdictDef } from "./hud/TripleVerdict";
import { taskRouterDef } from "./hud/TaskRouter";
import { slamQuoteDef } from "./hud/SlamQuote";
import { confettiPopDef } from "./hud/ConfettiPop";
import { aimHitDef } from "./hud/AimHit";
import { compoundBarsDef } from "./hud/CompoundBars";
import { featureTreeDef } from "./hud/FeatureTree";
import { stepClimbDef } from "./hud/StepClimb";
import { fitSplitDef } from "./hud/FitSplit";
import { audienceStayDef } from "./hud/AudienceStay";
import { styleSedimentDef } from "./hud/StyleSediment";
import { clipRingDef } from "./hud/ClipRing";
import { beforeAfterLanesDef } from "./hud/BeforeAfterLanes";
import { presetMotionBoardDef } from "./hud/PresetMotionBoard";
import { brandBackdropDef } from "./hud/BrandBackdrop";
import { captionStreamDef } from "./hud/narrative/CaptionStream";
import { shareShiftDef } from "./hud/narrative/ShareShift";
import { spectrumMarkerDef } from "./hud/narrative/SpectrumMarker";
import { galtonDistDef } from "./hud/narrative/GaltonDist";
import { donutSplitDef } from "./hud/narrative/DonutSplit";
import { waterfallBridgeDef } from "./hud/narrative/WaterfallBridge";
import { bulletTargetDef } from "./hud/narrative/BulletTarget";
import { waffleFillDef } from "./hud/narrative/WaffleFill";
import { scatterClusterDef } from "./hud/narrative/ScatterCluster";
import { heatCalendarDef } from "./hud/narrative/HeatCalendar";
import { radarProfileDef } from "./hud/narrative/RadarProfile";
import { slopeRankDef } from "./hud/narrative/SlopeRank";
import { treemapCutDef } from "./hud/narrative/TreemapCut";
import { candleTickerDef } from "./hud/narrative/CandleTicker";
import { lineStoryDef } from "./hud/narrative/LineStory";
import { paretoSplitDef } from "./hud/narrative/ParetoSplit";
import { roseBloomDef } from "./hud/narrative/RoseBloom";
import { streamRiverDef } from "./hud/narrative/StreamRiver";
import { bubblePackDef } from "./hud/narrative/BubblePack";
import { tableSortDef } from "./hud/narrative/TableSort";
import { proSet } from "./hud/pro";
import { proBarsDef } from "./hud/pro/ProBars";
import { growthBarsDef } from "./hud/narrative/GrowthBars";

/** 按用途分组:同组内是"同一类需求的可选项",挑一张用即可 */
export interface EffectGroup {
  title: string;
  effects: EffectDef<any>[];
  /** 风格目录接进来的分组才有:配方面板靠它认卡属于哪套 */
  set?: StyleSet<EffectDef<any>>;
}

export const EFFECT_GROUPS: EffectGroup[] = [
  { title: "动效字幕", effects: [captionBounceDef, captionRevealDef, captionEditorialDef, captionTypewriterDef, captionKaraokeDef, captionWipeDef, captionWaveDef, captionFlipDef, captionZoomDef, captionSlamDef, captionSlideDef, captionDropDef, captionTrackingDef, captionFocusDef, captionGlitchDef, captionNeonDef, captionOutlineDef, captionHighlightDef, captionUnderlineDef, captionSplitDef, captionShutterDef, captionOrbitDef, captionElasticDef] },
  { title: "节目组 · Crew", effects: zySet.effects, set: zySet },
  { title: "手账拼贴风 · Scrapbook", effects: scrapSet.effects, set: scrapSet },
  { title: "综艺风 · Variety", effects: [varietyImpactDef, varietyReactionDef, varietyBubbleDef, varietyRevealDef, varietyVersusDef, varietyScoreDef, varietyVoteDef, varietyCountdownDef, varietyMissionDef, varietyAwardDef, varietyNameplateDef, varietyQaDef, varietyRankingDef, varietyPhotoDef, varietyCelebrateDef] },
  { title: "财经风", effects: finSet.effects, set: finSet },
  { title: "专业风 · Professional", effects: proSet.effects, set: proSet },
  { title: "赛博朋克风 · Cyberpunk", effects: [cyberNeonDef, cyberTerminalDef, cyberAlertDef, cyberIdentityDef, cyberTargetDef, cyberRadarDef, cyberEnergyDef, cyberDataDef, cyberNetworkDef, cyberFlowDef, cyberHologramDef, cyberAccessDef, cyberMapDef, cyberSpectrumDef, cyberMissionDef] },

  {
    title: "粗野海报风 · Brutalist / Zine",
    effects: [zineHeadlineDef, zinePosterDef, zineTearDef, zineStampDef, zineXeroxDef, zineSemCompareDef, zineSemStepsDef, zineSemMetricDef, zineSemBarsDef, zineSemWarningDef, zineSemFormulaDef, zineSemChecklistDef, zineSemProsconsDef, zineSemPyramidDef, zineSemFunnelDef],
  },

  {
    title: "动态文字风 · Kinetic Typography",
    effects: [kineticKeywordDef, kineticRevealDef, kineticBounceDef, kineticStretchDef, kineticSlideDef, kineticRotateDef, kineticHeroDef, kineticFocusDef, kineticSemCompareDef, kineticSemStepsDef, kineticSemMetricDef, kineticSemQuoteDef, kineticSemWarningDef, kineticSemFormulaDef, kineticSemProsconsDef],
  },
  {
    title: "液态玻璃风 · Liquid Glass",
    effects: [glassCardDef, glassPanelDef, glassTagDef, glassButtonDef, glassOrbDef, glassSemCompareDef, glassSemStepsDef, glassSemMetricDef, glassSemBarsDef, glassSemTimelineDef, glassSemQuoteDef, glassSemWarningDef, glassSemCycleDef, glassSemBalanceDef, glassSemFunnelDef],
  },

  {
    title: "手绘故事风 · Doodle",
    effects: [doodleStickmanDef, doodleArrowDef, doodleCircleDef, doodleIconDef, doodleProcessDef, doodleSpeechDef, doodleRelationshipDef, doodleBeforeAfterDef, doodleSceneDef, doodleSemMetricDef, doodleSemBarsDef, doodleSemQuoteDef, doodleSemWarningDef, doodleSemFormulaDef, doodleSemChecklistDef],
  },
  /* ↓ 按功能选卡:按「口播这一句在说什么」分组,一张卡只进一组 */
  {
    /* 开个头、换一章、收个尾 */
    title: "开场·章节·结尾",
    effects: [sectionHeadDef, strokeTitleDef, duoTitleDef, kineticWordsDef, clockPromiseDef, warpTitleDef, lightSweepDef, convergeDef, followCtaDef, likeSaveDef],
  },
  {
    title: "金句观点",
    effects: [quoteLockupDef, quoteCiteDef, punchPillDef, formulaPillDef, slamQuoteDef, wordSpinDef],
  },
  {
    /* 内容轻,只要字动得好看 */
    title: "文字特效",
    effects: [blurTextDef, decryptTextDef, trueFocusDef, charAssembleDef, typeShiftDef, rollingLettersDef, karaokeLineDef, wordFlankDef],
  },
  {
    /* 念到一个关键数 */
    title: "一个数字",
    effects: [metricFocusDef, odometerDef, ringMetricDef, numberBeatsDef, statProofDef, factStackDef, dropArrowDef, dotCrowdDef],
  },
  {
    /* 一组数要比、要看趋势 */
    title: "数据图表",
    effects: [rankBarsDef, barRaceDef, stackShareDef, columnStackDef, stairBarsDef, compoundBarsDef, growthCurveDef, divergeLinesDef, multiplyGridDef, tierGateDef, scaleSwapDef, shareShiftDef, spectrumMarkerDef, galtonDistDef, donutSplitDef, waterfallBridgeDef, bulletTargetDef, waffleFillDef, scatterClusterDef, heatCalendarDef, radarProfileDef, slopeRankDef, treemapCutDef, candleTickerDef, lineStoryDef, paretoSplitDef, roseBloomDef, streamRiverDef, bubblePackDef, tableSortDef, growthBarsDef],
  },
  {
    /* A 和 B 摆一起比 */
    title: "对比取舍",
    effects: [compareSplitDef, compareBarsDef, compareWipeDef, versusCardDef, winLoseDef, fitSplitDef, tripleVerdictDef, costCutDef, costCollapseDef, beforeAfterLanesDef, ruleCardDef, aimHitDef],
  },
  {
    /* 否定一个,立一个 */
    title: "反转·痛点",
    effects: [strikeFlipDef, flipReelDef, flipKnockDef, iconVetoDef, painCrossDef, painShatterDef, painVortexDef, painPointsDef, audienceStayDef],
  },
  {
    title: "步骤流程",
    effects: [stepTimelineDef, stepperFlowDef, checklistDef, actionBandDef, stepClimbDef, timelineHDef, flowChartDef, clipFlowDef],
  },
  {
    /* 一小段动画讲清「这事怎么运转」 */
    title: "机制演示",
    effects: [handOffDef, reuseSlotsDef, libraryFillDef, trackCollapseDef, taskRouterDef, replicateLoopDef, studioBuildDef, styleSedimentDef, presetMotionBoardDef, chatVolleyDef, teamUpDef],
  },
  {
    /* 几个要点并列 / 一张关系图 */
    title: "信息结构",
    effects: [outlineTreeDef, featureTreeDef, ecosystemHubDef, magicBentoDef, quadMapDef, mapTerritoryDef, cardSwapDef, chipClusterDef, glowBadgesDef, iconSwarmDef, infoBoardDef, steerHintDef],
  },
  {
    /* 解释名词、指界面、点人名 */
    title: "讲解标注",
    effects: [termCardDef, uiCalloutDef, iconPopDef, markerHighlightDef, entityChipsDef, handLiftDef],
  },
  {
    /* 放一张真图 / 一页原文 / 一个界面 */
    title: "截图·文档·界面",
    effects: [proofShotDef, proofWallDef, phoneShotDef, docScrollDef, shotPopDef, projectWindowDef, terminal3DDef],
  },
  {
    /* 放往期视频、一堆作品 */
    title: "视频·作品集",
    effects: [ghostVideoDef, coverStackDef, coverFlowDef, videoShowcaseDef, clipParadeDef, photoHaloDef, clipRingDef],
  },
  {
    /* 口播画面会挪 / 镜头会动,独占全屏 */
    title: "运镜·版式",
    effects: [screenDemoDef, demoTourDef, camPanDef, demoRailDef, spaceTourDef, pipShrinkDef, layoutShotDef, camFrameDef, focusCardDef, focusTakeoverDef, punchZoomDef],
  },
  {
    /* 笑点、高兴、演一小段 */
    title: "情绪·综艺",
    effects: [burstHaloDef, confettiPopDef, stickFallDef],
  },
  {
    /* 全程在场的层:一张卡从 0 拉到视频结尾,让画面没有一帧"没人管" */
    title: "常驻层",
    effects: [chapterBarDef, pinBoardDef, captionTrackDef, captionStreamDef],
  },
  {
    /* 垫在底下,不抢戏 */
    title: "背景·衬底",
    effects: [brandBackdropDef, ambientWashDef, dustFieldDef, letterGlitchDef, glassPaneDef, frostScreenDef],
  },
];

// 平铺列表(消费端按 id 取用;id 即 overlay JSON 的 kind)
const existingCards = new Set([
  quoteLockupDef, stepTimelineDef, rankBarsDef, punchPillDef, termCardDef, checklistDef, terminal3DDef, ringMetricDef, versusCardDef, uiCalloutDef, typeShiftDef, blurTextDef, odometerDef, focusCardDef, chapterBarDef, captionTrackDef, statProofDef, growthCurveDef, entityChipsDef, pinBoardDef, proBarsDef, waterfallBridgeDef, captionRevealDef
].map(({ id }) => id));
for (const group of EFFECT_GROUPS) {
  group.effects = group.effects.map((def) => withBreath(existingCards.has(def.id) ? def : withLibraryCard(def)));
}
export const EFFECTS: EffectDef<any>[] = EFFECT_GROUPS.flatMap((g) => g.effects);

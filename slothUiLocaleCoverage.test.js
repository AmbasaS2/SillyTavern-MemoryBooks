import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readLocale = locale => JSON.parse(readFileSync(new URL(`./locales/${locale}.json`, import.meta.url), 'utf8'));
const reference = readLocale('ko-kr');
const locales = ["ja-jp","zh-cn","zh-tw","es-es","fr-fr","pt-br","de-de","ru-ru","ms-my","id-id"];
const addedKeys = [
  "STMemoryBooks_SlothChooseCollectionModel",
  "STMemoryBooks_Runtime_ChooseAnAIProfileBeforeStartingSlothCollection",
  "STMemoryBooks_SlothSideRenamePending",
  "STMemoryBooks_SlothPaidDraftNoSource",
  "STMemoryBooks_SlothPaidDraftDismiss",
  "STMemoryBooks_SlothAutoRecovery",
  "STMemoryBooks_SlothAutoFailed",
  "STMemoryBooks_SlothPaidDraftPartialHelp",
  "STMemoryBooks_SlothPaidDraftOriginal",
  "STMemoryBooks_SlothCollectionSavedBoth",
  "STMemoryBooks_SlothCollectionHiddenCount",
  "STMemoryBooks_SlothPaidDraftTitle",
  "STMemoryBooks_SlothPaidDraftHelp",
  "STMemoryBooks_SlothPaidDraftStale",
  "STMemoryBooks_SlothPaidDraftApply",
  "STMemoryBooks_SlothPaidDraftNew",
  "STMemoryBooks_SlothPaidDraftRetained",
  "STMemoryBooks_SlothExternalChatConflict",
  "STMemoryBooks_SlothRecoveryReadFailed",
  "STMemoryBooks_SlothRecoveryWriteFailed",
  "STMemoryBooks_SlothRecoveryClearFailed",
  "STMemoryBooks_SlothRecoveryNotDurable",
  "STMemoryBooks_SlothRecoveryUnavailable",
  "STMemoryBooks_SlothPaidDraftFailed",
  "STMemoryBooks_SlothAutoLinkCharacterBooks",
  "STMemoryBooks_SlothAutoLinkCharacterBooksHelp",
  "STMemoryBooks_SlothAutoLinkReconnect",
  "STMemoryBooks_SlothAutoLinkInvalid",
  "STMemoryBooks_SlothAutoLinkUnsupported",
  "STMemoryBooks_SlothAutoLinkVerify",
  "STMemoryBooks_SlothRenameUpdating",
  "STMemoryBooks_SlothLegacyCompare",
  "STMemoryBooks_SlothLegacyCompareHelp",
  "STMemoryBooks_SlothLegacyScene",
  "STMemoryBooks_SlothLegacyChooseScene",
  "STMemoryBooks_SlothLegacyEvidence",
  "STMemoryBooks_SlothLegacyNoEvidence",
  "STMemoryBooks_SlothLegacyMemoryChanged",
  "STMemoryBooks_SlothStatsTitle",
  "STMemoryBooks_SlothStatsHelp",
  "STMemoryBooks_SlothStatsSelect",
  "STMemoryBooks_SlothStatsClear",
  "STMemoryBooks_SlothStatsClearConfirm",
  "STMemoryBooks_SlothStatsClearFailed",
  "STMemoryBooks_SlothStatsNoHistory",
  "STMemoryBooks_SlothStatsCollection",
  "STMemoryBooks_SlothStatsReview",
  "STMemoryBooks_SlothStatsSide",
  "STMemoryBooks_SlothStatsManual",
  "STMemoryBooks_SlothStatsAutomatic",
  "STMemoryBooks_SlothStatsRecovery",
  "STMemoryBooks_SlothStatsSaved",
  "STMemoryBooks_SlothStatsRecovered",
  "STMemoryBooks_SlothStatsPartial",
  "STMemoryBooks_SlothStatsHeld",
  "STMemoryBooks_SlothStatsFailed",
  "STMemoryBooks_SlothStatsCancelled",
  "STMemoryBooks_SlothStatsBlocked",
  "STMemoryBooks_SlothStatsEmpty",
  "STMemoryBooks_SlothStatsUncertain",
  "STMemoryBooks_SlothStatsUnmeasured",
  "STMemoryBooks_SlothStatsBytes",
  "STMemoryBooks_SlothStatsEstimated",
  "STMemoryBooks_SlothStatsReported",
  "STMemoryBooks_SlothStatsVerified",
  "STMemoryBooks_SlothStatsNotVerified",
  "STMemoryBooks_SlothStatsRequests",
  "STMemoryBooks_SlothStatsResponses",
  "STMemoryBooks_SlothStatsRequestFailures",
  "STMemoryBooks_SlothStatsBlockedRequests",
  "STMemoryBooks_SlothStatsInput",
  "STMemoryBooks_SlothStatsOutput",
  "STMemoryBooks_SlothStatsCacheRead",
  "STMemoryBooks_SlothStatsCacheWrite",
  "STMemoryBooks_SlothStatsCost",
  "STMemoryBooks_SlothStatsRequestTime",
  "STMemoryBooks_SlothStatsModels",
  "STMemoryBooks_SlothStatsBlockedInput",
  "STMemoryBooks_SlothStatsTokens",
  "STMemoryBooks_SlothStatsInitial",
  "STMemoryBooks_SlothStatsChunk",
  "STMemoryBooks_SlothStatsStatus",
  "STMemoryBooks_SlothStatsMethod",
  "STMemoryBooks_SlothStatsSingle",
  "STMemoryBooks_SlothStatsRange",
  "STMemoryBooks_SlothStatsMessages",
  "STMemoryBooks_SlothStatsElapsed",
  "STMemoryBooks_SlothStatsEvidencePolicy",
  "STMemoryBooks_SlothStatsUsage",
  "STMemoryBooks_SlothStatsResults",
  "STMemoryBooks_SlothStatsSceneProposed",
  "STMemoryBooks_SlothStatsSceneSaved",
  "STMemoryBooks_SlothStatsNexusProposed",
  "STMemoryBooks_SlothStatsNexusSaved",
  "STMemoryBooks_SlothStatsNexusEdits",
  "STMemoryBooks_SlothStatsHeldCounts",
  "STMemoryBooks_SlothStatsPending",
  "STMemoryBooks_SlothStatsSideSaved",
  "STMemoryBooks_SlothStatsReceipt",
  "STMemoryBooks_SlothStatsRecoveryReceipt",
  "STMemoryBooks_SlothHealthReviewLanguage",
  "STMemoryBooks_SlothHealthReviewNeedChat",
  "STMemoryBooks_SlothHealthReviewNeedProfile",
  "STMemoryBooks_SlothHealthReviewChanged",
  "STMemoryBooks_SlothHealthReviewPending",
  "STMemoryBooks_SlothHealthReviewConsent",
  "STMemoryBooks_SlothHealthReviewExcluded",
  "STMemoryBooks_SlothHealthReviewAnalyze",
  "STMemoryBooks_SlothHealthReviewEmpty",
  "STMemoryBooks_SlothHealthReviewStale",
  "STMemoryBooks_SlothHealthReviewSaved",
  "STMemoryBooks_SlothHealthReviewDuplicate",
  "STMemoryBooks_SlothHealthReviewConflict",
  "STMemoryBooks_SlothHealthReviewValidity",
  "STMemoryBooks_SlothHealthReviewMove",
  "STMemoryBooks_SlothHealthReviewConstant",
  "STMemoryBooks_SlothHealthReviewVector",
  "STMemoryBooks_SlothHealthReviewKeyword",
  "STMemoryBooks_SlothHealthReviewBefore",
  "STMemoryBooks_SlothHealthReviewAfter",
  "STMemoryBooks_SlothHealthReviewNewEntry",
  "STMemoryBooks_SlothHealthReviewKeywords",
  "STMemoryBooks_SlothHealthReviewSummary",
  "STMemoryBooks_SlothHealthReviewHelp",
  "STMemoryBooks_SlothHealthReviewNoFindings",
  "STMemoryBooks_SlothHealthReviewApply",
  "STMemoryBooks_SlothHealthReviewClose",
  "STMemoryBooks_SlothHealthReviewUnavailable",
  "STMemoryBooks_SlothHealthReviewAdvice",
  "STMemoryBooks_SlothHealthReviewCancel",
  "STMemoryBooks_SlothHealthReviewCancelled",
  "STMemoryBooks_SlothHealthReviewPlanConflict",
  "STMemoryBooks_SlothHealthReviewCoreAck",
  "STMemoryBooks_SlothHealthReviewHelpLabel",
  "STMemoryBooks_SlothHealthReviewDedupeAction",
  "STMemoryBooks_SlothHealthReviewDedupeOne",
  "STMemoryBooks_SlothHealthReviewReason",
  "STMemoryBooks_SlothHealthReviewAdviceDetail",
  "STMemoryBooks_SlothHealthReviewAvailable",
  "STMemoryBooks_SlothHealthReviewReviewOnly",
  "STMemoryBooks_SlothHealthReviewApplyCount",
  "STMemoryBooks_SlothHealthReviewFullPreview",
  "STMemoryBooks_SlothHealthCore",
  "STMemoryBooks_SlothHealthLT",
  "STMemoryBooks_SlothHealthReviewCoreName",
  "STMemoryBooks_SlothHealthReviewLTName"
];
const placeholders = value => (value.match(/\{\{\s*\w+\s*\}\}/g) || []).sort();

test('all supported translations cover the Sloth recovery, statistics and health UI', () => {
    for (const locale of locales) {
        const translated = readLocale(locale);
        for (const key of addedKeys) {
            assert.ok(typeof translated[key] === 'string' && translated[key].trim(), locale + ': ' + key);
            assert.deepEqual(placeholders(translated[key]), placeholders(reference[key]), locale + ': ' + key);
        }
    }
});
test('Portuguese has the group-consolidation display strings', () => {
    const translated = readLocale('pt-br');
    for (const key of ['STMemoryBooks_ArcPrompt_DisplayName_GroupChat','STMemoryBooks_ArcPromptManager_GroupChatOnlyNote']) {
        assert.ok(typeof translated[key] === 'string' && translated[key].trim(), key);
    }
});

const miniKeys = [
  "STMemoryBooks_SlothMiniMenu",
  "STMemoryBooks_SlothMiniPartial",
  "STMemoryBooks_SlothMiniSide",
  "STMemoryBooks_SlothMiniSetBoundary",
  "STMemoryBooks_SlothMiniClearBoundary",
  "STMemoryBooks_SlothMiniBoundary",
  "STMemoryBooks_SlothMiniBoundaryStale",
  "STMemoryBooks_SlothMiniProgress",
  "STMemoryBooks_SlothMiniAutomatic",
  "STMemoryBooks_SlothMiniPreparing",
  "STMemoryBooks_SlothMiniWaiting",
  "STMemoryBooks_SlothMiniRetained",
  "STMemoryBooks_SlothMiniReviewing",
  "STMemoryBooks_SlothMiniSideReviewing",
  "STMemoryBooks_SlothMiniClearHelp",
  "STMemoryBooks_SlothMiniPartialHelp",
  "STMemoryBooks_SlothMiniSetHelp",
  "STMemoryBooks_SlothMiniRangeHelp",
  "STMemoryBooks_SlothMiniStartInput",
  "STMemoryBooks_SlothMiniMarked",
  "STMemoryBooks_SlothMiniClear",
  "STMemoryBooks_SlothMiniRecoverFirst",
  "STMemoryBooks_SlothMiniSource",
  "STMemoryBooks_SlothMiniChatRange"
];
test('mini menu keys and placeholders cover all supported translations', () => {
    for (const locale of locales) {
        const translated=readLocale(locale);
        for (const key of miniKeys) {
            assert.ok(typeof translated[key]==='string' && translated[key].trim(),locale+': '+key);
            assert.deepEqual(placeholders(translated[key]),placeholders(reference[key]),locale+': '+key);
        }
    }
});

test('undo controls and warnings are localized in every supported locale',()=>{for(const locale of locales){const translated=readLocale(locale);for(const key of ["STMemoryBooks_SlothUndoHelp","STMemoryBooks_SlothUndoLatest","STMemoryBooks_SlothUndoConfirm","STMemoryBooks_SlothUndoDone","STMemoryBooks_SlothUndoPending"]){assert.ok(typeof translated[key]==='string'&&translated[key].trim(),locale+': '+key);assert.deepEqual(placeholders(translated[key]),placeholders(reference[key]),locale+': '+key);}}});

test('provider and host errors carry translated details in each supported locale',()=>{
    for(const locale of locales){
        const translated=readLocale(locale);
        for(const name of ['ProviderRequestFailed','ProviderRequestStatus','LorebookReadFailed']){
            const key='STMemoryBooks_Sloth'+name;
            assert.ok(translated[key]?.trim(),locale+': '+key);
            assert.deepEqual(placeholders(translated[key]),placeholders(reference[key]),locale+': '+key);
        }
    }
});

test('the two optional branch choices, heading, pending recovery warning and help are localized',()=>{
    const suffixes=['Settings','Copy','Empty','FinishPending','OptionsHelp','CopyTipRequired','Independent'];
    for(const locale of locales){
        const translated=readLocale(locale);
        for(const suffix of suffixes){
            const key='STMemoryBooks_SlothBranch'+suffix;
            assert.ok(typeof translated[key]==='string'&&translated[key].trim(),locale+': '+key);
        }
    }
});

test('review AI and newly localized safety notices exist in every supported non-English locale',()=>{
    for(const locale of ['ko-kr','ja-jp','zh-cn','zh-tw','de-de','es-es','fr-fr','id-id','ms-my','pt-br','ru-ru']){
        const data=JSON.parse(readFileSync(new URL('./locales/'+locale+'.json',import.meta.url),'utf8'));
        for(const key of ["STMemoryBooks_SlothReviewAI","STMemoryBooks_SlothMaintenanceInherit","STMemoryBooks_SlothMaintenanceAI","STMemoryBooks_SlothSummaryReviewHelp","STMemoryBooks_SlothOperationError","STMemoryBooks_Progress_ChatBusy","STMemoryBooks_SlothReminderToast","STMemoryBooks_SlothTrackerRecoveryDone","STMemoryBooks_SlothTrackerRecoveryConflict","STMemoryBooks_SlothTrackerCheckpointConflict","STMemoryBooks_SidePromptPreviewNotApproved","STMemoryBooks_TrackerCheckpointInvalid","STMemoryBooks_TrackerSourceChanged","STMemoryBooks_TrackerTargetChanged","STMemoryBooks_SlothNpcOptionalTitle","STMemoryBooks_SlothNpcOptionalNone","STMemoryBooks_SlothNpcOptionalHelp","STMemoryBooks_SlothNpcRole","STMemoryBooks_SlothNpcMigrateAction","STMemoryBooks_SlothNpcWorkshopInvalidName","STMemoryBooks_SlothNpcAdoptionConflict","STMemoryBooks_SlothSharedLibraryConflict","STMemoryBooks_SlothSharedLibraryUnverified"]) assert.ok(typeof data[key]==='string'&&data[key].trim(),locale+': '+key);
    }
});

test('inline Side Prompt controls are localized with matching tracker placeholders',()=>{
    const suffixes=['Instructions','SlotSettings','Injection','SlotTracker','Custom','RunScope','NpcOrganize','Drafts',
        'OriginalOnly','DraftHelp','SaveDrafts','SceneSource','RunSource','ChatSource','GenerateDrafts'];
    for(const locale of ['ko-kr',...locales]){
        const translated=readLocale(locale);
        for(const suffix of suffixes){
            const key='STMemoryBooks_SlothSide'+suffix;
            assert.ok(translated[key]?.trim(),locale+': '+key);
            assert.deepEqual(placeholders(translated[key]),placeholders(reference[key]),locale+': '+key);
        }
    }
});

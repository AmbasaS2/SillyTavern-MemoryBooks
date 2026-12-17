import {storedSceneCatalog,inspectStoredSceneSelection,stageStoredSceneEdit,listStoredWorkshopArchives,stageStoredWorkshopArchiveCleanup} from './nexusWorkshopSceneEdit.js';
import {parseWorkshopSelection,workshopSelectionOverlaps,selectAllWorkshopRows,collectWorkshopDrafts,stageWorkshopBatch} from './slothWorkshopBatch.js';
import { notifyCollected, createCollectionPreviewCache } from './collectionCompanions.js';
import { slothDebug } from './slothDebug.mjs';
// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
//
// Classify and write memories in one request, then validate, stage and save.

import { getSlothBranchParent,usesSlothBranchBooks,slothBranchForbiddenBooks,slothBranchSideDestinationAllowed,slothBranchSideStorageKey,assertSlothBranchTip,stageSlothBranchBook,stageSlothBranchMarkers,sameSlothBranchSideOwner,isReservedSlothBranchBook } from './slothBranchPolicy.js';
import { SLOTH_NPC_RECORDS_ID,listSlothNpcRecords,hasSlothNpcChatBinding,slothNpcBinding,canBindSlothNpcBook,listSlothNpcAdoptionEntries,stageSlothNpcAdoption,listSlothNpcWorkshopSources,stageSlothNpcWorkshopCopies,applySlothNpcWorkshopRecall,suggestSlothNpcWorkshopAdoptions } from './slothNpcRecords.js';
import { getNexusChatRoleOverride,setNexusChatRoleOverride } from './nexusChatRoleOverrides.js';
import { slothManagedDeletionNames,planSlothBookDeletion,planSlothChatDeletionReset,deletedRoleOverride } from './slothDeletedBooks.js';
import { rememberNexusChatWorlds,isAssignedToAnotherNexusCharacter } from './nexusWorldInfoScope.js';
import { getMemoryBooksMode } from './memoryBooksMode.js';
import { resolveSlothReviewProfile, resolveSlothTranslationProfile, getSlothProfileChoice, resolveSlothProfileChoice } from './slothProfileSelection.js';
import { readSlothBookCoverage, mergeSlothCoverageRanges, slothConflictRanges, slothReceiptOpenRanges, nextSlothReceiptOpenRanges } from './slothMemoryBoundary.js';
import { getSlothSourceConflict, sourceReferenceRanges, stageSlothSourceRepair, repairSlothSourceMarkers, verifiedSlothDeletionRebase } from './slothSourceIntegrity.js';
import { stableHashString } from './clipReviewPolicy.js';
import { cancelDebouncedChatSave, chat, chat_metadata, eventSource, event_types, getRequestHeaders, menu_type, saveSettings, main_api } from '../../../../script.js';
import { Popup, POPUP_TYPE, POPUP_RESULT } from '../../../popup.js';
import { hideChatMessageRange } from '../../../chats.js';
import { cancelDebouncedMetadataSave, extension_settings } from '../../../extensions.js';
import { createWorldInfoEntry } from './memoryWorldEntry.js';
import { saveWorldInfo, reloadEditor, worldInfoCache,
    charUpdateAddAuxWorld, updateWorldInfoList } from '../../../world-info.js';
import * as worldInfoHost from '../../../world-info.js';
import { getTokenCountAsync, getTokenizerModel } from '../../../tokenizers.js';
import { DOMPurify, sha256, showdown } from '../../../../lib.js';
import { createSlothRecoveryStore } from './slothRecoveryStore.js';
import { escapeHtml, getCharaFilename } from '../../../utils.js';
import { translate, getCurrentLocale } from '../../../i18n.js';
import { wireSideDraftTranslation } from './slothSideDraftTranslation.js';
import { createSlothWorkshopTranslationSession, createSlothWorkshopTranslationCache } from './slothWorkshopDraftTranslation.js';
import { SLOTH_RECALL_CHOICES, renderWorkshopRecallField, renderWorkshopRecallBook, renderWorkshopRecallBulk, wireWorkshopRecallPicker, wireWorkshopBackupPicker,
    readSlothWorkshopScenes, recentSlothWorkshopScenes } from './slothWorkshopUi.js';
import { RETCON_MAX_INSTRUCTION, hasForeignSlothRetconRole, buildSlothRetconCatalog, stageSlothRetcon, stageSlothRetconRestore } from './slothWorkshopRetcon.js';
import { slothRetconUndoKey, makeSlothRetconUndo, stageSlothRetconUndo } from './slothRetconUndo.js';
import { getCurrentStmbChatRef, getStmbChatKey, patchStmbMetadataForChatRef, setSlothCollectionProgress, withStmbWriteLane } from './stmbJobs.js';
import { getSceneMarkers } from './sceneManager.js';
import { waitForProgressChatSave } from './stmbProgress.js';
import { getActiveNexusRoleContext, getNexusRoleResolutionForChatRef } from './nexusCharacterRolesRuntime.js';
import { parseReviewedSegments, fingerprintSlothChat, fingerprintSlothReviewedRanges, stageNexusEdits, stageMemoryScenes, stageWholeSlothNexus, describeNexusCollectionEntry,
    listSlothUntrackedScenes, findSlothLegacyEvidence,
    getSlothHideRanges, normalizeSlothVisibleTail, slothSourceRanges, stageNexusRecallSettings, getNexusRecallModes, getSlothInsertionPositions, slothDisplayAnchorTitle } from './nexusCollectionPolicy.js';
import { keywordKinds, keywordCatalog, eligibleKeywords, cleanLiterals, editableKeys, editLiterals, lockedKeyword,
    keywordDiff, changedKeys, stageKeywordPlans, keywordLanguageHint, planKeywordBatches, keywordPrompt, parseKeywordPlans } from './slothWorkshopKeywords.js';
import { requestWorkshopKeywords, composeWholeSlothCollection, composeSlothScene,
    suggestSlothSceneMerges, composeSlothMergedScene, suggestStoredSlothSceneSplit, suggestSlothSplitCandidates, compressSlothScene, suggestSlothNexusHealthReview, translateSlothSideDraft, translateSlothWorkshopDrafts, translateSlothWorkshopEdits, suggestSlothRetcon } from './nexusCollectionAI.js';
import { workshopSceneBatches, workshopRecallMode, workshopRecallRows, workshopBulkRecallModes, stageWorkshopBulkSceneRecall, stageWorkshopRecallEntries, workshopHistoryKey, makeWorkshopRecord, readWorkshopHistory, appendWorkshopHistory, inspectWorkshopRecord } from './slothWorkshopMaintenance.js';
import { getCompressibleScene, SLOTH_COMPRESSION_AMOUNTS, stageSlothCompressionReview } from './nexusSceneCompression.js';
import { commitSlothBooks, commitVerifiedWorldInfoBooks, commitPreparedSlothBooks } from './nexusCollectionCommit.js';
import { bookInverse, createSlothUndoJournal, appendSlothUndoBook, readySlothUndoJournal, validateSlothUndoOrigin, stageSlothUndoBooks, restoreSlothUndoMarkers, getInheritedSlothUndoOrigin, hasLocalSlothUndoPending } from './slothUndoJournal.js';
import { commitSlothNexusMigration } from './nexusLegacyMigrationCommit.js';
import { markStmbPopup } from './utils.js';
import { getLinkedCharacterWorlds, getCharacterNexusRoles, setCharacterNexusRole } from './nexusCharacterRoles.js';
import { autoLinkCharacterBooks, getCharacterAuxBooks, isSlothRoleSyncPending, planSlothNpcAuxBooks, withSlothRoleSync } from './nexusAuxLinks.js';
import { canInitializeNexusBooks, getNexusCompanionPlan, initialNexusBookNames,
    commitInitialNexusBooks } from './nexusInitialSetup.js';
import { compileScene, createSceneRequest } from './chatcompile.js';
import { proposeReviewedNpcRecords, proposeReviewedSidePrompt, prepareReviewedSidePrompt } from './sidePrompts.js';
import { getRunnableSlothSidePresets, getStandaloneSlothSidePresets, pickSlothSidePresets, normalizeSlothSideKeywords,
    canContinueSlothSideEntry, getSlothSideDestination, isSlothSideLinked, slothSideStoryKey, resolveSlothSideRunRoles, slothSideRunStoryKey,
    slothSideBookName, slothSideBookOwner, planSlothSavedSideBindings, SLOTH_DIARY_ID, SLOTH_NPC_DIRECTORY_ID, SLOTH_QUOTES_ID } from './slothSidePrompts.js';
import { isCompletedSceneEntry, planNexusSceneRotation, sceneNumberFromTitle, workshopSceneTitle } from './nexusSceneRotation.js';
import { expandSplitRanges, sourceRangesForSplit } from './nexusSceneSplitArchives.js';
import { automaticCollectionDue, getSlothAutomaticSettings, createAutomaticTokenCounter,
    createAutomaticTokenUpperBound, getAutomaticCheckpointThrough } from './slothAutomaticCollection.js';
import { nexusHoldReason, openSlothCollectionProgress, showSlothCollectionPreflight, showSlothCollectionResult, createSlothReviewCloseGuard } from './slothCollectionDialogs.js';
import { showSlothCollectionStats } from './slothCollectionStatsDialog.js';
import { getActiveSlothSummaryPreset } from './slothSummaryPrompts.js';
import { formatSlothException } from './sloth-notifications.js';
import { getSlothMaxResponseTokens } from './slothOutputBudget.js';
import { collectWithAdaptiveSource } from './slothAdaptiveCollection.js';
import { inspectSlothNexusHealth, SLOTH_HEALTH_ROLES } from './slothNexusHealth.js';
import { createSlothHealthTranslationSession, createSlothHealthMarkdownRenderer } from './slothHealthReader.js';
import { readManagerTranslationBook } from './lore-manager-translations.js';
import { createWorkshopStoredLookup } from './slothWorkshopStoredTranslation.js';
import { buildSlothHealthCatalog, stageSlothHealthReviewBatch, applySlothHealthBodyEdits } from './slothNexusHealthReview.js';
import { showSlothHealthReviewFindings, healthReviewLabel } from './slothNexusHealthReviewDialog.js';
import { createSlothCollectionRun, addSlothRequestMetric, recordSlothCollectionRun } from './slothCollectionStats.js';
import { planSlothTracker, makeSlothTrackerCheckpoint, trackerPrefixFingerprint,validSlothTrackerPending,makeSlothTrackerPending,stageSlothTrackerReceipt,reconcileSlothTrackerReceipt } from './slothTrackerPolicy.js';
import { normalizeSlothSideRename, sideRenameMatches, planSlothSideSettingsRename,
    slothSideRenameBooks, stageSlothSideIdentityRename, retargetSlothLorebookRoles } from './slothSideIdentity.js';

const t=(source,key)=>translate(source,key);
const html=value=>escapeHtml(String(value ?? ''));
const stringify=value=>JSON.stringify(value);
let collectorBusy=false;
// The file store remains for actual undo/Workshop history, not AI responses.
const digestSlothSnapshot=value=>{const json=typeof value==='string'?value:stringify(value);return [json.length,stableHashString(json)];};
const slothRecoveryStore=createSlothRecoveryStore({request:(url,options)=>fetch(url,options),headers:getRequestHeaders,hash:sha256});
const recoveryLane=(key,task)=>withStmbWriteLane({type:'sloth-recovery',chatKey:key},async()=>{
    // Same-origin tabs can also serialize their independent file writes when
    // Web Locks is available. Remote HTTP clients may not support Web Locks.
    const locks=globalThis.navigator?.locks;
    return locks?.request?locks.request('stmb-sloth-recovery-'+sha256(key),task):task();
});

// Only remember the last successfully cleaned chat in this page session.
// This avoids repeated legacy file requests without persistent settings.
let clearedLegacyResponseKey=null;
/** Retire old per-chat response files, never read them into the collection.
 * A failed cleanup cannot block any new AI or storage operation. */
export async function discardLegacySlothResponse(ref=getCurrentStmbChatRef()){
    if(ref?.type!=='character'||!ref.avatarUrl||!ref.fileName)return;
    const key=getStmbChatKey(ref);
    if(clearedLegacyResponseKey===key)return;
    try{
        await recoveryLane(key,async()=>{
            if(clearedLegacyResponseKey===key)return;
            const snapshot=await slothRecoveryStore.read(key);
            if(snapshot.record)await slothRecoveryStore.replace(key,null,snapshot.revision);
            clearedLegacyResponseKey=key;
        });
    }catch(error){console.warn('Could not clear a retired collection response file.',error?.message);}
}

export function isSlothOperationBusy() { return collectorBusy; }
const automaticByteBound = createAutomaticTokenUpperBound();
let automaticReading = null;
let automaticReadingRevision = 0;

export function invalidateSlothAutomaticProgress() {
    automaticReading = null;
    automaticReadingRevision++;
}

export function getSlothAutomaticProgress(ref, books, mode) {
    const reading = automaticReading;
    const previous = getSceneMarkers()?.slothAutomatic;
    const chatKey = getStmbChatKey(ref);
    const checkpoint = previous?.chatKey === chatKey && previous?.through < chat.length ? previous : null;
    return reading && reading.chatKey === chatKey && reading.nexus === books.nexus &&
        reading.memory === books.memory && reading.mode === mode && reading.length === chat.length &&
        reading.through === getAutomaticCheckpointThrough(checkpoint,books) ? reading : null;
}

function assertReviewedCache(name, ...allowed) {
    if(confirmedSlothDeletions.has(name))throw slothWriteConflict();
    // Core World Info updates the cache before its debounced HTTP write.
    // A different cached value can be a live editor's still-pending change.
    const cached = worldInfoCache.get(name);
    if (cached && !allowed.some(book => canonicalSlothWriteSnapshot(cached) === canonicalSlothWriteSnapshot(book))) {
        throw new Error(t('World Info has a different local version. Finish any open edits, then reload and review again.',
            'STMemoryBooks_SlothLocalConflict') + ' (' + name + ')');
    }
}

export function canStartNexusSetup(ref = getCurrentStmbChatRef(), settings = extension_settings.STMemoryBooks) {
    if (isSlothRoleSyncPending() || !autoLinkCharacterBooks(settings) || menu_type === 'create' || getMemoryBooksMode(settings, ref, getStmbChatKey(ref)) !== 'sloth') return false;
    return canInitializeNexusBooks(setupContext(ref,settings));
}

function setupContext(ref,settings) {
    const {character,linkedBooks}=getActiveNexusRoleContext(settings);
    return {character,linkedBooks,ref,key:getStmbChatKey(ref),settings};
}

export function getSlothCompanion(ref, settings) {
    if (isSlothRoleSyncPending() || !autoLinkCharacterBooks(settings) || menu_type === 'create') return null;
    const plan = getNexusCompanionPlan(setupContext(ref, settings));
    if(!plan)return null;
    const state=getNexusRoleResolutionForChatRef(plan.existingRole,ref,settings).state;
    if(state==='ready')return plan;
    const key=getStmbChatKey(ref);
    return state==='branch-pending'&&deletedRoleOverride(settings,ref,key)&&
        !slothBranchForbiddenBooks(settings,ref,key).has(plan.existing)&&
        !isAssignedToAnotherNexusCharacter(settings,ref.avatarUrl,plan.existing)&&
        !isReservedSlothBranchBook(settings,key,plan.existing,true)?plan:null;
}

async function proposeNexusBookNames(character, avatar, missingRole = null) {
    return initialNexusBookNames(character, await listNexusSetupBooks(avatar), missingRole);
}

async function requestNexusSetupData(url) {
    const reply=await fetch(url,{method:'POST',headers:getRequestHeaders(),body:'{}',cache:'no-store'});
    if(!reply.ok)throw new Error(t('Could not verify SillyTavern data ({{status}}).','STMemoryBooks_Runtime_VerifyST').replace('{{status}}',String(reply.status)));
    return await reply.json();
}

async function readNexusSetupSettings() {
    const reply=await requestNexusSetupData('/api/settings/get');
    if(typeof reply.settings!=='string')throw new Error(t('SillyTavern settings could not be verified.','STMemoryBooks_Runtime_SillyTavernSettingsCouldNotBeVerified'));
    const stored=JSON.parse(reply.settings);
    if(!stored.world_info_settings?.world_info || !stored.extension_settings) {
        throw new Error(t('SillyTavern settings are missing the World Info or extension section.','STMemoryBooks_Runtime_SillyTavernSettingsAreMissingTheWorldInfoOrExtensionSection'));
    }
    return {world:stored.world_info_settings.world_info,extensions:stored.extension_settings.STMemoryBooks};
}

async function listNexusSetupBooks(avatar, ownNames=[]) {
    const books=await requestNexusSetupData('/api/worldinfo/list');
    if(!Array.isArray(books)||books.some(book=>typeof book?.file_id!=='string')) {
        throw new Error(t('Could not verify conflicting lorebook names.','STMemoryBooks_Runtime_CouldNotVerifyConflictingLorebookNames'));
    }
    const {linkedBooks}=getActiveNexusRoleContext();
    const pending=books.filter(book=>book.extensions?.stmbNexusSetup?.avatar===avatar &&
        !ownNames.includes(book.file_id) && !linkedBooks.includes(book.file_id));
    if(pending.length) {
        throw new Error('Review the earlier setup books before creating another pair: ' +
            pending.map(book=>book.file_id).join(', '));
    }
    return books.map(book=>book.file_id);
}

function initialCharacterContext(character) {
    const data=character?.data||{};
    return JSON.stringify({name:character?.name,description:data.description,
        personality:data.personality,scenario:data.scenario});
}

async function verifyInitialSlothBindings(ref,settings,companion=null){
    const character=getActiveNexusRoleContext(settings).character;
            const stored=await readNexusSetupSettings();
            const context = {...setupContext(ref,settings),character,settings:stored.extensions,
                linkedBooks:getLinkedCharacterWorlds({character,worldInfo:stored.world})};
            const eligible = companion ? stringify(getNexusCompanionPlan(context))===stringify(companion) :
                canInitializeNexusBooks(context);
            if(!eligible) {
                throw new Error(t('The saved character lorebook configuration changed. Review it before retrying.','STMemoryBooks_Runtime_TheSavedCharacterLorebookConfigurationChangedReviewItBeforeRetrying'));
            }
}
async function linkInitialSlothBooks(ref,roleNames,settings){
            const key=getStmbChatKey(ref), override=deletedRoleOverride(settings,ref,key);
            await charUpdateAddAuxWorld(ref.avatarUrl,Object.values(roleNames));
            if(override){
                setNexusChatRoleOverride(settings.nexusChatRoleOverrides,ref,key,roleNames);
                if(override.branchSource)settings.nexusChatRoleOverrides[key].branchSource=override.branchSource;
                settings.nexusChatScopedWorlds||={};
                rememberNexusChatWorlds(settings.nexusChatScopedWorlds,ref.avatarUrl,roleNames);
            }else{
                settings.nexusCharacterRoles ||= {};
                setCharacterNexusRole(settings.nexusCharacterRoles,ref.avatarUrl,'nexus',roleNames.nexus);
                setCharacterNexusRole(settings.nexusCharacterRoles,ref.avatarUrl,'memory',roleNames.memory);
            }
            await saveSettings();
            const stored=await readNexusSetupSettings();
            const assigned=override?getNexusChatRoleOverride(stored.extensions?.nexusChatRoleOverrides,ref,key):
                getCharacterNexusRoles(stored.extensions?.nexusCharacterRoles,ref.avatarUrl);
            const linked=getCharacterAuxBooks(stored.world,ref.avatarUrl.replace(/\.[^/.]+$/, ''));
            const scoped=stored.extensions?.nexusChatScopedWorlds?.[ref.avatarUrl];
            if(!['nexus','memory'].every(role=>assigned?.[role]===roleNames[role] && linked.includes(roleNames[role]) &&
                (!override||scoped?.includes(roleNames[role])))) {
                throw new Error(t('The new lorebooks were saved, but their character links could not be verified.','STMemoryBooks_Runtime_TheNewLorebooksWereSavedButTheirCharacterLinksCouldNotBeVerified'));
            }
}
async function saveInitialNexusCollection(states,{ref,roleNames,checkOrigin,settings,companion=null}){
    const result=await commitInitialNexusBooks(states,{
        list:()=>listNexusSetupBooks(ref.avatarUrl,states.map(state=>state.name)),load:loadServerWorld,
        save:(name,book)=>saveWorldInfo(name,book,true),verifyOrigin:checkOrigin,
        verifyUnbound:()=>verifyInitialSlothBindings(ref,settings,companion),withLocks:withBothWriteLanes,
        link:()=>linkInitialSlothBooks(ref,roleNames,settings),
        equals:(a,b)=>canonicalSlothWriteSnapshot(a)===canonicalSlothWriteSnapshot(b),
    });
    await updateWorldInfoList().catch(error=>console.warn('New lorebooks saved; editor list refresh failed.',error));
    return result;
}

/** All requested drafts are staged before entering this shared write lane. */
async function savePreparedSlothOperation(states,{ref,verifyOrigin,initial=false,roleNames=null,settings=extension_settings.STMemoryBooks,verifyLinked=verifyOrigin}){
    const linkedStates=states.filter(state=>state.autoLink);
    const options={loadFresh:loadServerWorld,save:(name,book)=>saveWorldInfo(name,book,true),
        withLocks:withBothWriteLanes,verifyOrigin,verifyBeforeWrite:assertReviewedCache,
        resetCache:(name,book)=>worldInfoCache.set(name,structuredClone(book))};
    const equals=(a,b)=>canonicalSlothWriteSnapshot(a)===canonicalSlothWriteSnapshot(b);
    if(!initial&&!states.some(s=>s.isNew||s.autoLink))return commitVerifiedWorldInfoBooks(states,options,{equals});
    const result=await commitPreparedSlothBooks(states,{...options,
        list:async()=>(await listSlothSideBooks()).map(b=>b.file_id),
        verifyUnbound:async()=>{
            if(initial)await verifyInitialSlothBindings(ref,settings);
            const newSide=linkedStates.filter(s=>s.isNew);
            if(newSide.length){
                const books=await listSlothSideBooks();
                if(books.some(b=>sameSlothBranchSideOwner(b,ref,settings)&&!newSide.some(s=>s.name===b.file_id)))
                    throw new Error(t('The dedicated Side Prompt lorebook was already created in another session. Try again.','STMemoryBooks_Runtime_TheDedicatedSidePromptLorebookWasAlreadyCreatedInAnotherSessionTryAgain'));
            }
        },
        link:async()=>{
            if(initial){await linkInitialSlothBooks(ref,roleNames,settings);await updateWorldInfoList();}
            for(const state of linkedStates)await ensureSlothSideBookLink(ref,state.name,initial?verifyLinked:verifyOrigin);
            if(!initial&&states.some(s=>s.isNew))await updateWorldInfoList();
        },verifyLinked,equals});
    return result;
}


export async function createSlothCompanion() {
    if (collectorBusy) throw new Error(t('A Sloth operation is already in progress.','STMemoryBooks_Runtime_ASlothOperationIsAlreadyInProgress'));
    collectorBusy = true;
    try {
        const ref = structuredClone(getCurrentStmbChatRef());
        const settings = extension_settings.STMemoryBooks;
        const companion = getSlothCompanion(ref, settings);
        if (!companion) return {saved:false};
        const {character} = setupContext(ref, settings);
        const {existing, existingRole, missingRole} = companion;
        const name = (await proposeNexusBookNames(character, ref.avatarUrl, missingRole))[missingRole];
        const checkOrigin = () => {
            if (getStmbChatKey() !== getStmbChatKey(ref) ||
                stringify(getSlothCompanion(ref, settings)) !== stringify(companion)) {
                throw new Error(t('Lorebook roles changed. Check the selected books and try again.',
                    'STMemoryBooks_SlothInvalidChoice'));
            }
        };
        checkOrigin();
        const staged = {entries:{},extensions:{stmbNexusSetup:{version:1,avatar:ref.avatarUrl,
            role:missingRole,pairedBook:existing}}};
        const roleNames = {[existingRole]:existing,[missingRole]:name};
        await saveInitialNexusCollection([{name,staged}],{ref,roleNames,checkOrigin,settings,companion});
        toastr.success(t('The missing lorebook was created and linked.', 'STMemoryBooks_SlothCompanionSaved'), 'STMemoryBooks');
        return {saved:true};
    } finally {
        collectorBusy = false;
    }
}

function assertOrigin(ref, roles, sourceIds, sourceFingerprint, fingerprintOptions) {
    if(hasLocalSlothUndoPending(getSceneMarkers(),ref))throw new Error(t('Finish the interrupted undo in Memory Workshop first.','STMemoryBooks_SlothUndoPending'));
    if(getStmbChatKey()!==getStmbChatKey(ref)) {
        throw Object.assign(new Error(t('Switch back to the original chat. This collection cannot be saved to another chat.','STMemoryBooks_Runtime_SwitchBackToTheOriginalChatThisCollectionCannotBeSavedToAnotherChat')),{code:'STMB_SLOTH_ORIGIN_CHANGED'});
    }
    const settings=extension_settings.STMemoryBooks;
    for(const role of ['nexus','memory']) {
        const resolved=getNexusRoleResolutionForChatRef(role,ref,settings);
        if(resolved.state!=='ready' || resolved.name!==roles[role] || confirmedSlothDeletions.has(roles[role])) {
            throw Object.assign(new Error(t('Character {{role}} lorebook was renamed, unlinked or changed. No save performed.','STMemoryBooks_Runtime_RoleBookChanged').replace('{{role}}',String(role))),{code:'STMB_SLOTH_ORIGIN_CHANGED'});
        }
    }
    if(fingerprintSlothChat(chat,sourceIds,fingerprintOptions)!==sourceFingerprint) {
        throw Object.assign(new Error(t('Original chat messages changed while AI was running. No save performed.','STMemoryBooks_Runtime_OriginalChatMessagesChangedWhileAIWasRunningNoSavePerformed')),{code:'STMB_SLOTH_ORIGIN_CHANGED'});
    }
}

const legacyPairKey = roles => JSON.stringify([roles.nexus, roles.memory]);

function getSlothLegacyCoverage(markers, chatKey, roles) {
    const receipt = markers?.slothLegacyCoverage?.[legacyPairKey(roles)];
    return receipt?.chatKey === chatKey ? receipt : null;
}

function assertSlothLegacyCoverage(receipt, messages = chat) {
    if (!receipt) return;
    try {
        if (receipt.version === 1 && receipt.ranges.length &&
            fingerprintSlothReviewedRanges(messages, receipt.ranges) === receipt.fingerprint) return;
    } catch { /* The original range is no longer available. */ }
    throw new Error(t('Previously reviewed messages changed. Review or clear their ranges in Memory Workshop.',
        'STMemoryBooks_SlothLegacyCoverageChanged'));
}

function manualSlothBoundary(markers, ref, messages=chat) {
    const record=markers?.slothManualBoundary;
    if(!record||record.chatKey!==getStmbChatKey(ref))return null;
    let valid=false;
    try {
        const anchor=record.anchor??record.start;
        valid=record.version===1&&Number.isSafeInteger(record.start)&&record.start>=0&&record.start<=messages.length&&
            Number.isSafeInteger(anchor)&&anchor>=0&&anchor<messages.length&&(anchor===record.start||anchor===record.start-1)&&
            fingerprintSlothReviewedRanges(messages,[[anchor,anchor]])===record.fingerprint;
    } catch { /* An edited or removed source must be reselected. */ }
    return {start:record.start,valid};
}

function activeSource(ref, memoryBook, roleNames, afterId = -1, selectedRange = null, freshPair=false, previewOnly=false) {
    const markers=getSceneMarkers()||{};
    const currentKey=getStmbChatKey(ref);
    const receipt=markers.slothCollection;
    const prior=!freshPair&&receipt?.chatKey===currentKey&&receipt.books?.nexus===roleNames.nexus&&receipt.books?.memory===roleNames.memory
        ? receipt : {chatKey:currentKey,savedRanges:[]};
    // The range picker is local only. Book-only and legacy reviewed coverage
    // are checked authoritatively after the user confirms collection.
    const reviewed=freshPair||previewOnly?null:getSlothLegacyCoverage(markers,currentKey,roleNames);
    assertSlothLegacyCoverage(reviewed);
    const merged=mergeSlothCoverageRanges({chatLength:chat.length,chatKey:currentKey,roles:roleNames,
        receipt:prior,reviewedRanges:reviewed?.ranges||[],
        bookRanges:memoryBook?readSlothBookCoverage(memoryBook,[ref.fileName,ref.chatId]):[]});
    const boundary=selectedRange?null:manualSlothBoundary(markers,ref);
    if(boundary&&!boundary.valid)throw new Error(t('The collection start changed. Set or clear it again.','STMemoryBooks_SlothMiniBoundaryStale'));
    const source=[];
    // Reconsider previously covered turns that also supported unfinished
    // events. Never count them as missing coverage or hide them by assumption.
    const open=prior.openRanges?.length?slothReceiptOpenRanges(prior,chat.length):[];
    let rangeIndex=0,openIndex=0,hasFreshSource=false;
    const lower=Math.max(0,afterId+1,selectedRange?.[0]??boundary?.start??0);
    const upper=Math.min(chat.length-1,selectedRange?.[1]??chat.length-1);
    for(let id=lower;id<=upper;id++){
        while(rangeIndex<merged.length&&merged[rangeIndex][1]<id)rangeIndex++;
        const range=merged[rangeIndex];
        while(openIndex<open.length&&open[openIndex][1]<id)openIndex++;
        const deferred=open[openIndex];
        if(range&&id>=range[0]&&!(deferred&&id>=deferred[0]&&id<=deferred[1])){
            // Skip large covered blocks, but never jump across an open span.
            id=Math.min(range[1],deferred?deferred[0]-1:range[1]);continue;
        }
        const entry=chat[id];
        if(!entry||entry.is_system||typeof entry.mes!=='string'||!entry.mes.trim())continue;
        if(!(range&&id>=range[0]&&id<=range[1]))hasFreshSource=true;
        source.push({id,name:String(entry.name||''),mes:entry.mes,
            is_user:!!entry.is_user,send_date:entry.send_date||null});
    }
    // Do not pay to reanalyze the same completed/unfinished overlap without
    // any new unsummarized evidence in the selected collection span.
    return {source:hasFreshSource?source:[],prior,reviewed};
}

function readableSegments(segments) {
    return (segments||[]).map(pair=>pair[0]===pair[1]
        ? String(pair[0]):pair[0]+'-'+pair[1]).join(', ');
}

function sidePromptName(preset) {
    return preset.id === SLOTH_DIARY_ID ? t("Diary (Don't read it)", 'STMemoryBooks_SlothDiary')
        : preset.id === SLOTH_NPC_DIRECTORY_ID ? t(preset.name, 'STMemoryBooks_SlothNpcDirectory')
        : preset.id === SLOTH_NPC_RECORDS_ID ? t(preset.name, 'STMemoryBooks_SlothNpcRecords')
        : preset.id === SLOTH_QUOTES_ID ? t(preset.name, 'STMemoryBooks_SlothMemorableQuotes') : preset.name;
}

function sidePromptCheckboxes(presets, label, preselect=false) {
    return '<fieldset class="stmb-sloth-side-choices"><legend>' + html(label) + '</legend>' +
        presets.map(preset => {
            const { book } = preset.destination;
            const destinationLabel = book || t('Create lorebook [{{book}}]', 'STMemoryBooks_SlothSideAutoBook')
                .replace('{{book}}', () => slothSideBookName(getActiveNexusRoleContext().character, [], '',
                    t('MemoryBook Side Prompt', 'STMemoryBooks_SlothSideBookSuffix')));
            const name=sidePromptName(preset);
            return '<label class="stmb-side-choice"><input type="checkbox" name="stmb-side-prompt" value="' +
                html(preset.id) + '"'+(preselect?' checked':'')+'><span><strong>' + html(name) +
                '</strong><small>'+html(destinationLabel)+'</small></span></label>';
        }).join('') + '</fieldset>';
}

function checkedSidePrompts(root) {
    return Array.from(root.querySelectorAll('input[name="stmb-side-prompt"]:checked'), input => input.value);
}

function setSidePromptConfirmationAvailable(button, available) {
    button.toggleAttribute('disabled', !available);
    button.setAttribute('aria-disabled', String(!available));
}

async function listSlothSideBooks() {
    const books = await requestNexusSetupData('/api/worldinfo/list');
    if (!Array.isArray(books) || books.some(book => typeof book?.file_id !== 'string')) {
        throw new Error(t('Could not verify the Side Prompt lorebook list.','STMemoryBooks_Runtime_CouldNotVerifyTheSidePromptLorebookList'));
    }
    return books;
}

const pendingSideRenames = settings => Array.isArray(settings?.moduleSettings?.slothSidePendingRenames)
    ? settings.moduleSettings.slothSidePendingRenames : [];
let sideRenameTail = Promise.resolve();
let sideRenameRunning = 0;
let sideRenameFailureNotice = null;
export const SLOTH_RENAME_RETRIED_EVENT = 'stmb_sloth_rename_retried';

function getSlothRenameReceiptChatKey(change) {
    if (change.type !== 'lorebook') return '';
    const ref=getCurrentStmbChatRef();
    if (ref?.type !== 'character' || !ref.fileName) return '';
    const key=getStmbChatKey(ref), markers=getSceneMarkers();
    const hasBook=books=>books?.nexus===change.oldBook || books?.memory===change.oldBook;
    if (['slothCollection','slothAutomatic'].some(field=>
        markers[field]?.chatKey===key && hasBook(markers[field].books))) return key;
    for (const [pair,receipt] of Object.entries(markers.slothLegacyCoverage || {})) {
        if (receipt?.chatKey !== key) continue;
        try { const books=JSON.parse(pair); if(Array.isArray(books)&&books.includes(change.oldBook))return key; }
        catch { /* Existing migration validation handles invalid legacy keys. */ }
    }
    return '';
}

async function retargetActiveSlothReceipts(change, expectedChatKey='') {
    if(expectedChatKey && getStmbChatKey()!==expectedChatKey)
        throw new Error(t('Switch back to the original chat before retrying the lorebook link update.',
            'STMemoryBooks_SlothRenameOriginalChat'));
    const ref=getCurrentStmbChatRef();
    if (ref?.type !== 'character' || !ref.fileName) return;
    const current=getStmbChatKey(ref);
    const oldChatKey=change.type === 'chat' && ref.avatarUrl === change.avatar && ref.fileName === change.newFile
        ? getStmbChatKey({...ref,fileName:change.oldFile}) : '';
    if (!oldChatKey && change.type !== 'lorebook') return;
    const retargetBooks=books=>books && change.type === 'lorebook' ? {
        nexus:books.nexus === change.oldBook ? change.newBook : books.nexus,
        memory:books.memory === change.oldBook ? change.newBook : books.memory,
    } : books;
    const replace=markers=>{
        const next={...markers};
        for (const key of ['slothCollection','slothAutomatic','slothSourceConflict']) {
            const receipt=markers[key];
            if (receipt?.chatKey === (oldChatKey || current))
                next[key]={...receipt,chatKey:current,books:retargetBooks(receipt.books)};
        }
        if (markers.slothLegacyCoverage) {
            const entries=Object.entries(markers.slothLegacyCoverage).map(([key,receipt])=>{
                if (receipt?.chatKey !== (oldChatKey || current)) return [key,receipt];
                const [nexus,memory]=JSON.parse(key);
                return [legacyPairKey(retargetBooks({nexus,memory})),{...receipt,chatKey:current}];
            });
            if (new Set(entries.map(([key])=>key)).size !== entries.length)
                throw new Error(t('Renamed lorebook would combine distinct reviewed message ranges.','STMemoryBooks_Runtime_RenamedLorebookWouldCombineDistinctReviewedMessageRanges'));
            next.slothLegacyCoverage=Object.fromEntries(entries);
        }
        return next;
    };
    // A host refresh can replace the metadata object during the awaited
    // verification. Retry only this pre-write identity conflict, never an
    // external edit, and run the complete verification again on the same chat.
    for(let attempt=0;attempt<3;attempt++){
        if(getStmbChatKey()!==current)throw slothWriteConflict();
        const markers=getSceneMarkers();
        try {
            const needsPatch=stringify(markers)!==stringify(replace(markers));
            const saved=needsPatch?await patchVerifiedSlothMetadata(ref,replace):markers;
            // An earlier partial save may have updated local metadata only.
            // Verify persistence before removing its queued rename.
            if(needsPatch||expectedChatKey){
                const stored=await readCurrentSlothChatForWrite(ref);
                if(canonicalSlothWriteSnapshot(normalizeSlothWriteMarkers(saved))!==
                    canonicalSlothWriteSnapshot(normalizeSlothWriteMarkers(stored[0].chat_metadata.STMemoryBooks)))
                    throw slothWriteConflict();
            }
            return;
        }catch(error){
            if(error?.code!=='STMB_METADATA_REPLACED'||attempt===2||getStmbChatKey()!==current)throw error;
        }
    }
}

export function hasPendingSlothSideRename(ref) {
    return pendingSideRenames(extension_settings.STMemoryBooks).some(change=>sideRenameMatches(change,ref));
}
function assertSideRenameReady(ref) {
    if (hasPendingSlothSideRename(ref))
        throw new Error(sideRenameRunning?t('Updating lorebook links. Try again after the update finishes.',
            'STMemoryBooks_SlothRenameUpdating'):t('Side Prompt rename recovery is pending. Reload SillyTavern to retry before saving.',
            'STMemoryBooks_SlothSideRenamePending'));
}

async function persistSideRenameQueue(params, next) {
    const previous = params.slothSidePendingRenames;
    params.slothSidePendingRenames = next;
    try {
        await saveSettings();
        const stored = (await readNexusSetupSettings()).extensions?.moduleSettings;
        if (stringify(stored?.slothSidePendingRenames || []) !== stringify(params.slothSidePendingRenames))
            throw new Error(t('Side Prompt rename recovery could not be saved.','STMemoryBooks_Runtime_SidePromptRenameRecoveryCouldNotBeSaved'));
    } catch (error) {
        if (params.slothSidePendingRenames === next) params.slothSidePendingRenames = previous;
        throw error;
    }
}

async function processSlothSideRenames() {
    const settings = extension_settings.STMemoryBooks;
    const params = settings?.moduleSettings;
    if (!params) return;
    while (pendingSideRenames(settings).length) {
        const record = pendingSideRenames(settings)[0];
        const change = normalizeSlothSideRename(record);
        if (!change) throw new Error(t('Invalid Side Prompt rename recovery record.','STMemoryBooks_Runtime_InvalidSidePromptRenameRecoveryRecord'));
        planSlothSideSettingsRename(params,change);
        const books = await listSlothSideBooks();
        const owners = books.filter(book=>change.type === 'lorebook' ? Boolean(slothSideBookOwner(book)) :
            [change.avatar,change.newAvatar].filter(Boolean).includes(slothSideBookOwner(book)));
        if (change.type === 'avatar' && owners.length > 1)
            throw new Error(t('Multiple dedicated Side Prompt lorebooks conflict after the character rename.','STMemoryBooks_Runtime_MultipleDedicatedSidePromptLorebooksConflictAfterTheCharacterRename'));
        const names = new Set([...slothSideRenameBooks(settings,change),...(record.books || []),
            ...owners.map(book=>book.file_id)]);
        const available = new Set(books.map(book=>book.file_id));
        const verifyOrigin = () => {
            if (pendingSideRenames(settings)[0] !== record)
                throw new Error(t('Side Prompt rename recovery changed.','STMemoryBooks_Runtime_SidePromptRenameRecoveryChanged'));
        };
        // Keep the same candidate set and sequential verified commits, but
        // overlap the read-only preparation of up to four known books.
        const candidates=[...names].filter(name=>available.has(name));
        for(let offset=0;offset<candidates.length;offset+=4) {
            verifyOrigin();
            const batch=await Promise.all(candidates.slice(offset,offset+4).map(async name=>{
                const original=await loadServerWorld(name);
                return {name,original,staged:stageSlothSideIdentityRename(original,change)};
            }));
            for(const {name,original,staged} of batch) {
                verifyOrigin();
                if(!staged)continue;
                await commitSlothNexusMigration({name,original,staged},{
                loadFresh:loadServerWorld, save:(book,data)=>saveWorldInfo(book,data,true),
                withLock:(book,task)=>withStmbWriteLane({type:'lorebook',name:book},task),
                verifyOrigin, verifyBeforeWrite:assertReviewedCache,
                resetCache:(book,data)=>worldInfoCache.set(book,structuredClone(data)),
                operation:'Side Prompt update',
            });
                try { await Promise.resolve(reloadEditor(name)); } catch (error) { console.warn('🦥 STMemoryBooks', error); }
            }
        }
        verifyOrigin();
        // Recheck rather than replacing any settings edited during the reads.
        await retargetActiveSlothReceipts(change,record.receiptChatKey);
        verifyOrigin();
        const freshPatch = planSlothSideSettingsRename(params,change);
        if (change.type === 'lorebook') retargetSlothLorebookRoles(settings,change);
        Object.assign(params,freshPatch);
        await persistSideRenameQueue(params,pendingSideRenames(settings).slice(1));
    }
}

function clearSideRenameFailureNotice() {
    const notice=sideRenameFailureNotice;
    sideRenameFailureNotice=null;
    if(notice)toastr.clear(notice);
}

function reportSideRenameFailure(error) {
    console.warn('🦥 STMemoryBooks', 'Memory Books Side Prompt identity migration stopped:',error);
    clearSideRenameFailureNotice();
    sideRenameFailureNotice=toastr.warning(t('Lorebook link update is pending. Click this notification to retry in the original chat. If the saved chat changed, reload it first.',
        'STMemoryBooks_SlothRenameRetry'),'STMemoryBooks',{
        timeOut:0,extendedTimeOut:0,tapToDismiss:false,closeButton:true,
        onclick:()=>{void retrySlothSideRenames();},
    });
}

export function queueSlothSideRename(rawChange, books = []) {
    const change = normalizeSlothSideRename(rawChange);
    const params = extension_settings.STMemoryBooks?.moduleSettings;
    if (!change || !params) return Promise.resolve();
    const records = pendingSideRenames(extension_settings.STMemoryBooks);
    const receiptChatKey=getSlothRenameReceiptChatKey(change);
    const record = {...change,books:[...new Set([...books,...slothSideRenameBooks(extension_settings.STMemoryBooks,change)])],
        ...(receiptChatKey?{receiptChatKey}:{})};
    // Add synchronously so an in-flight Side Prompt cannot write under an old identity.
    params.slothSidePendingRenames = [...records,record];
    sideRenameRunning++;
    const notice=change.type==='lorebook'?toastr.info(t('Updating lorebook links. Try again after the update finishes.',
        'STMemoryBooks_SlothRenameUpdating'),'STMemoryBooks',{timeOut:0,extendedTimeOut:0}):null;
    sideRenameTail = sideRenameTail.catch(()=>{}).then(async()=>{
        // An earlier queue item can already have drained this record.
        if(!pendingSideRenames(extension_settings.STMemoryBooks).length)return true;
        await persistSideRenameQueue(params,pendingSideRenames(extension_settings.STMemoryBooks));
        await processSlothSideRenames();
        clearSideRenameFailureNotice();
        return true;
    }).catch(error=>{reportSideRenameFailure(error);return false;}).finally(()=>{
        sideRenameRunning--;
        if(notice)toastr.clear(notice);
    });
    return sideRenameTail;
}

export function retrySlothSideRenames() {
    if(sideRenameRunning)return sideRenameTail;
    if(!pendingSideRenames(extension_settings.STMemoryBooks).length){
        clearSideRenameFailureNotice();
        return Promise.resolve(true);
    }
    sideRenameRunning++;
    clearSideRenameFailureNotice();
    const notice=toastr.info(t('Updating lorebook links. Try again after the update finishes.',
        'STMemoryBooks_SlothRenameUpdating'),'STMemoryBooks',{timeOut:0,extendedTimeOut:0});
    sideRenameTail=sideRenameTail.catch(()=>{}).then(async()=>{
        const settings=extension_settings.STMemoryBooks;
        await persistSideRenameQueue(settings.moduleSettings,pendingSideRenames(settings));
        await processSlothSideRenames();
        clearSideRenameFailureNotice();
        try { await eventSource.emit(SLOTH_RENAME_RETRIED_EVENT); }
        catch(error){console.warn('🦥 STMemoryBooks', 'Memory Books rename UI refresh failed:',error);}
        return true;
    }).catch(error=>{reportSideRenameFailure(error);return false;}).finally(()=>{
        sideRenameRunning--;
        if(notice)toastr.clear(notice);
    });
    return sideRenameTail;
}

const possibleLorebookRenames = new Map();
let hostLorebookRename=null;

// Native ST rename has no dedicated event in supported versions. Capture the
// actual editor action before the host opens its name dialog; then require
// its save-new / remove-old sequence and exact read-back. Selection is
// only needed for the legacy cache-based fallback, never for native intent.
export function beginSlothLorebookRename(oldBook,names) {
    const recorded=slothSideRenameBooks(extension_settings.STMemoryBooks,{type:'lorebook',newBook:''});
    hostLorebookRename=oldBook&&Array.isArray(names)&&names.includes(oldBook)&&recorded.includes(oldBook)
        ?{oldBook,names:[...names],expires:Date.now()+300000}:null;
}

export function observeSlothLorebookSave(newBook, data, names, editorName='') {
    if (!Array.isArray(names)||!newBook||!data?.entries) return;
    for (const [name, candidate] of possibleLorebookRenames) if (Date.now()>candidate.expires) possibleLorebookRenames.delete(name);
    const intent=hostLorebookRename;
    const explicit=intent&&Date.now()<=intent.expires&&intent.oldBook===editorName&&
        newBook!==intent.oldBook&&names.includes(intent.oldBook)&&!intent.names.includes(newBook);
    if(names.includes(newBook)&&!explicit)return false;
    const settings=extension_settings.STMemoryBooks;
    const recorded=slothSideRenameBooks(settings,{type:'lorebook',newBook});
    const fingerprint=stringify(data);
    if (explicit&&recorded.includes(intent.oldBook)) {
        // The editor explicitly initiated a rename. Do not require the old
        // cache to still contain an identical object after host normalization.
        possibleLorebookRenames.set(newBook,{oldBook:intent.oldBook,fingerprint,expires:Date.now()+300000,explicit:true});
        hostLorebookRename=null;
        return true;
    }
    if (names.includes(newBook)) return;
    const matches=recorded.filter(oldBook=>names.includes(oldBook) && worldInfoCache.has(oldBook) &&
        stringify(worldInfoCache.get(oldBook)) === fingerprint);
    if (matches.length === 1) possibleLorebookRenames.set(newBook,{oldBook:matches[0],fingerprint,expires:Date.now()+30000});
}

const finishingLorebookRenames=new Set();

async function finishVerifiedSlothLorebookRename(newBook, names, serverListVerified) {
    const candidate=possibleLorebookRenames.get(newBook);
    if (!candidate || finishingLorebookRenames.has(newBook)) return false;
    if(Date.now()>candidate.expires){possibleLorebookRenames.delete(newBook);return false;}
    if(!Array.isArray(names)||names.includes(candidate.oldBook)||!names.includes(newBook))return false;
    finishingLorebookRenames.add(newBook);
    try {
        // Check actual server files, not only the editor's cached options.
        const available=serverListVerified?names:(await listSlothSideBooks()).map(book=>book.file_id);
        if(available.includes(candidate.oldBook)||!available.includes(newBook))return false;
        if(stringify(await loadServerWorld(newBook))!==candidate.fingerprint){
            possibleLorebookRenames.delete(newBook);return false;
        }
        if(possibleLorebookRenames.get(newBook)!==candidate)return false;
        possibleLorebookRenames.delete(newBook);
        const completed=await queueSlothSideRename({type:'lorebook',oldBook:candidate.oldBook,newBook});
        return completed!==false;
    }finally{finishingLorebookRenames.delete(newBook);}
}

export async function finishSlothLorebookRename(newBook,names) {
    return finishVerifiedSlothLorebookRename(newBook,names,false);
}

// Native hosts can rebuild the list without selecting the renamed file.
// Only explicitly observed rename actions qualify for this automatic path.
export function hasPendingSlothLorebookRenames() {
    for(const [name,candidate] of possibleLorebookRenames)
        if(Date.now()>candidate.expires) possibleLorebookRenames.delete(name);
    return [...possibleLorebookRenames.values()].some(candidate=>candidate.explicit===true);
}

export async function finishPendingSlothLorebookRenames() {
    for(const [name,candidate] of possibleLorebookRenames)
        if(Date.now()>candidate.expires) possibleLorebookRenames.delete(name);
    const pending=()=>[...possibleLorebookRenames].filter(([,candidate])=>candidate.explicit===true);
    if(!pending().length)return {changed:false,pending:false};
    const names=(await listSlothSideBooks()).map(book=>book.file_id);
    let changed=false;
    for(const [name] of pending()) changed=await finishVerifiedSlothLorebookRename(name,names,true)||changed;
    return {changed,pending:pending().length>0};
}

// The native editor emits a selection change after both delete and rename.
// Capture an explicit delete with the existing click handler; import/overwrite
// also temporarily removes a file, so a generic selection change is not proof.
const nativeSlothDeleteIntents=new Map();
const confirmedSlothDeletions=new Set();
const pendingSlothDeletionVerification=new Set();
let slothDeletionTask=null;
export function clearSlothLorebookDeletionIntents(){nativeSlothDeleteIntents.clear();}
export function beginSlothLorebookDeletion(name,names) {
    if(name&&Array.isArray(names)&&names.includes(name)&&slothManagedDeletionNames(extension_settings.STMemoryBooks).includes(name)){
        for(const [newName,candidate] of possibleLorebookRenames)
            if(candidate.oldBook===name&&!candidate.explicit)possibleLorebookRenames.delete(newName);
        nativeSlothDeleteIntents.set(name,Date.now()+300000);
    }
}
function deletionRenameProtected(settings,name){
    return pendingSideRenames(settings).some(change=>change.type==='lorebook'&&change.oldBook===name)||
        [...possibleLorebookRenames.values()].some(candidate=>candidate.oldBook===name&&Date.now()<=candidate.expires);
}
function pendingDeletedSlothBooks(settings,nativeOnly){
    const names=worldInfoHost.world_names;
    if(!Array.isArray(names))return [];
    for(const [name,expires] of nativeSlothDeleteIntents)if(Date.now()>expires)nativeSlothDeleteIntents.delete(name);
    return slothManagedDeletionNames(settings).filter(name=>!names.includes(name)&&
        (!nativeOnly||nativeSlothDeleteIntents.has(name))&&!deletionRenameProtected(settings,name));
}
function activeSlothDeletionReset(settings){
    if(!settings?.slothDeletionLedger?.serial)return null;
    const ref=getCurrentStmbChatRef(),key=getStmbChatKey(ref);
    if(ref?.type!=='character'||!ref.avatarUrl||!ref.fileName||getMemoryBooksMode(settings,ref,key)!=='sloth')return null;
    const options={independent:usesSlothBranchBooks(settings,ref,key),npcChatScope:hasSlothNpcChatBinding(settings,ref,key)};
    const markers=getSceneMarkers(),plan=planSlothChatDeletionReset(settings,ref,key,markers,options);
    return plan||pendingSlothDeletionVerification.has(key)?{ref,key,markers,plan,options}:null;
}
async function applySlothDeletionReset(settings){
    const reset=activeSlothDeletionReset(settings);
    if(!reset)return false;
    const {ref,key,markers,plan,options}=reset;
    // The host persists the whole loaded chat. Reuse its guarded write lane
    // and reject a changed chat instead of replacing its messages or Hide flags.
    await waitForProgressChatSave(ref);
    pendingSlothDeletionVerification.add(key);
    const saved=plan?await patchVerifiedSlothMetadata(ref,live=>{
        if(getStmbChatKey()!==key)throw slothWriteConflict();
        const next=planSlothChatDeletionReset(settings,ref,key,live,options);
        return next?.markers??live;
    },{checkInheritedUndo:false}):getSceneMarkers();
    if(getStmbChatKey()!==key)throw slothWriteConflict();
    const stored=await readCurrentSlothChatForWrite(ref,{checkInheritedUndo:false});
    if(canonicalSlothWriteSnapshot(normalizeSlothWriteMarkers(saved))!==
        canonicalSlothWriteSnapshot(normalizeSlothWriteMarkers(stored[0].chat_metadata.STMemoryBooks)))throw slothWriteConflict();
    pendingSlothDeletionVerification.delete(key);
    if((!plan||plan.storyAffected)&&getSlothRecentCollectionResult(key))recentSlothCollectionResult=null;
    // Retire only a journal actually belonging to the deleted collection;
    // unrelated Workshop history and surviving books remain untouched.
    const undoId=markers.slothCollection?.undoTransactionId||markers.slothUndoPending?.id;
    if(plan?.retireUndo&&undoId){
        try{
            const history=await readUndoHistory(ref);
            if(history.journal?.id===undoId)await writeUndoHistory(history,null);
        }catch(error){console.warn('Sloth: obsolete undo file could not be retired.',error);}
    }
    invalidateSlothAutomaticProgress();
    return true;
}
async function runSlothDeletionReconcile(nativeOnly,verifyPicker){
    const settings=extension_settings.STMemoryBooks;
    if(!settings||menu_type==='create')return false;
    const candidates=pendingDeletedSlothBooks(settings,nativeOnly);
    if(candidates.length){
        // The successful server inventory, not a missing cache entry or
        // failed individual GET, establishes actual absence.
        const available=new Set((await listSlothSideBooks()).map(row=>row.file_id));
        const liveNames=worldInfoHost.world_names;
        if(Array.isArray(liveNames))for(const name of candidates){
            if(!available.has(name)&&!liveNames.includes(name)&&!deletionRenameProtected(settings,name)){
                confirmedSlothDeletions.add(name);
                nativeSlothDeleteIntents.delete(name);
            }
        }
    }
    // Only the locked collector itself can request this after confirmation.
    // Ordinary editor callbacks must still wait until collection is over.
    verifyPicker?.();
    if(collectorBusy&&!verifyPicker)return false;
    if(isSlothRoleSyncPending()){
        if(verifyPicker)throw slothWriteConflict();
        return false;
    }
    const missing=[...confirmedSlothDeletions].filter(name=>!deletionRenameProtected(settings,name));
    if(!missing.length&&!activeSlothDeletionReset(settings))return false;
    return withSlothRoleSync(async()=>{
        verifyPicker?.();
        if((collectorBusy&&!verifyPicker)||extension_settings.STMemoryBooks!==settings)return false;
        const plan=planSlothBookDeletion(settings,missing);
        let changed=false;
        if(plan){
            // Replace only Sloth binding maps; do not replace the live settings
            // object or edit any lorebook (including remaining side books).
            const {moduleSettings,...patch}=plan.patch;
            const fields=['slothSideBooks','slothSideChatBooks','slothSideEntries'];
            const before=Object.fromEntries(Object.keys(patch).map(field=>[field,settings[field]]));
            const beforeSide=Object.fromEntries(fields.map(field=>[field,settings.moduleSettings[field]]));
            Object.assign(settings,patch);
            for(const field of fields)settings.moduleSettings[field]=moduleSettings[field];
            try{
                // Native delete already unlinks extras. Also remove orphaned
                // managed names left by external file deletion, never live names.
                const hostNames=worldInfoHost.world_names;
                const absent=new Set(plan.absent.filter(name=>Array.isArray(hostNames)&&!hostNames.includes(name)));
                if(typeof worldInfoHost.charSetAuxWorlds==='function')
                    for(const row of [...(worldInfoHost.world_info?.charLore||[])]){
                        if(!row?.name||!Array.isArray(row.extraBooks)||!row.extraBooks.some(name=>absent.has(name)))continue;
                        worldInfoHost.charSetAuxWorlds(row.name,row.extraBooks.filter(name=>!absent.has(name)));
                    }
                await saveSettings();
                const {extensions}=await readNexusSetupSettings();
                for(const field of Object.keys(patch))
                    if(canonicalSlothWriteSnapshot(extensions?.[field])!==canonicalSlothWriteSnapshot(patch[field]))
                        throw slothWriteConflict();
                for(const field of fields)
                    if(canonicalSlothWriteSnapshot(extensions?.moduleSettings?.[field])!==canonicalSlothWriteSnapshot(moduleSettings[field]))
                        throw slothWriteConflict();
            }catch(error){
                for(const field of Object.keys(patch))if(settings[field]===patch[field]){
                    if(before[field]===undefined)delete settings[field];else settings[field]=before[field];
                }
                for(const field of fields)if(settings.moduleSettings[field]===moduleSettings[field]){
                    if(beforeSide[field]===undefined)delete settings.moduleSettings[field];else settings.moduleSettings[field]=beforeSide[field];
                }
                throw error;
            }
            for(const name of plan.absent)confirmedSlothDeletions.delete(name);
            changed=true;
            invalidateSlothAutomaticProgress();
        }
        const managed=new Set(slothManagedDeletionNames(settings));
        for(const name of missing)if(!managed.has(name))confirmedSlothDeletions.delete(name);
        // A deferred chat metadata reset remains detectable via its epoch,
        // including after a restart or a same-name book recreation.
        verifyPicker?.();
        return await applySlothDeletionReset(settings)||changed;
    });
}
export function hasSlothDeletionWork({nativeOnly=false}={}){
    const settings=extension_settings.STMemoryBooks;
    if(!settings||menu_type==='create')return false;
    return !!slothDeletionTask||confirmedSlothDeletions.size>0||
        pendingDeletedSlothBooks(settings,nativeOnly).length>0||!!activeSlothDeletionReset(settings);
}
export async function reconcileSlothDeletedBooks({nativeOnly=false}={}){
    return reconcileSlothDeletionQueue(nativeOnly);
}
async function reconcileSlothDeletionQueue(nativeOnly,verifyPicker){
    // Coalesce overlapping native/editor/chat-entry calls. A new chat must
    // still be checked after the previous origin finishes.
    while(slothDeletionTask){
        await slothDeletionTask;
        if(nativeOnly&&!nativeSlothDeleteIntents.size&&!confirmedSlothDeletions.size)return false;
    }
    verifyPicker?.();
    const task=runSlothDeletionReconcile(nativeOnly,verifyPicker);
    slothDeletionTask=task;
    try{return await task;}
    finally{if(slothDeletionTask===task)slothDeletionTask=null;}
}

// This runs only after the enclosing save and its receipt/checkpoint have
// finished. A settings failure is not a failed memory save or an AI retry.
async function persistSlothSavedSideBindings(ref,candidates){
    if(!candidates?.length||getStmbChatKey()!==getStmbChatKey(ref))return false;
    const settings=extension_settings.STMemoryBooks,params=settings.moduleSettings;
    const pending=getSceneMarkers()?.slothTrackerCheckpoints||{};
    const plan=planSlothSavedSideBindings(settings,ref,candidates.filter(row=>!pending[row.id]?.pendingSave));
    if(!plan)return false;
    const {registry,previous,next,changed}=plan;
    params[registry]=next;
    try{
        await saveSettings();
        const stored=await readNexusSetupSettings();
        if(changed.some(key=>stored.extensions?.moduleSettings?.[registry]?.[key]!==next[key]))
            throw new Error('Side Prompt destination binding was not persisted.');
        return true;
    }catch(error){
        if(params[registry]===next)params[registry]=previous;
        console.warn('Memory Books: saved Side Prompt book binding was not verified.',error);
        toastr.warning(t('Failed to save settings. Please try again.','STMemoryBooks_FailedToSaveSettings'),'STMemoryBooks');
        return false;
    }
}

// Repair the old sentinel only on opening the Side Prompt settings or an
// explicit standalone run, and only from an existing owned, linked book.
export async function reconcileCreatedSlothSideBindings(ref=getCurrentStmbChatRef(),{duringRun=false}={}){
    const active=()=>getStmbChatKey()===getStmbChatKey(ref)&&(!collectorBusy||duringRun);
    if(ref?.type!=='character'||!active())return false;
    const settings=extension_settings.STMemoryBooks;
    const candidates=getStandaloneSlothSidePresets(settings,ref).filter(p=>p.destination.create);
    if(!candidates.length)return false;
    try{
        const books=await listSlothSideBooks();
        if(!active()||hasPendingSlothSideRename(ref))return false;
        const owned=books.filter(book=>sameSlothBranchSideOwner(book,ref,settings));
        if(owned.length!==1||!getActiveNexusRoleContext(settings).linkedBooks.includes(owned[0].file_id))return false;
        return await persistSlothSavedSideBindings(ref,candidates.map(p=>({id:p.id,name:owned[0].file_id,book:owned[0]})));
    }catch(error){
        console.warn('Memory Books: could not resolve the existing Side Prompt destination.',error);
        return false;
    }
}

async function resolveSlothSideBook(ref, books, {book: selected, create}, signal) {
    assertSideRenameReady(ref);
    if (selected) {
        if(!slothBranchSideDestinationAllowed(extension_settings.STMemoryBooks,ref,getStmbChatKey(ref),selected))throw new Error(t('Choose a Side Prompt book belonging to this branch.','STMemoryBooks_Runtime_ChooseASidePromptBookBelongingToThisBranch'));
        if (!books.some(book => book.file_id === selected)) throw new Error(t('The selected Side Prompt lorebook no longer exists.','STMemoryBooks_Runtime_TheSelectedSidePromptLorebookNoLongerExists'));
        const original = await loadServerWorld(selected, signal);
        const owner=original.extensions?.stmbSlothBranchCopy||original.extensions?.stmbSlothSideBook;
        if(owner?.branchChat&&(owner.avatar!==ref.avatarUrl||owner.branchChat!==ref.fileName))throw new Error(t('This Side Prompt book belongs to another branch.','STMemoryBooks_Runtime_ThisSidePromptBookBelongsToAnotherBranch'));
        return { name: selected, original, isNew: false, autoLink: false };
    }
    if (!create) throw new Error(t('Choose a lorebook for this Side Prompt.','STMemoryBooks_Runtime_ChooseALorebookForThisSidePrompt'));
    const owned = books.filter(book => sameSlothBranchSideOwner(book,ref,extension_settings.STMemoryBooks));
    if (owned.length > 1) throw new Error(t('More than one dedicated Side Prompt lorebook is linked to this character.','STMemoryBooks_Runtime_MoreThanOneDedicatedSidePromptLorebookIsLinkedToThisCharacter'));
    if (owned.length) {
        const name = owned[0].file_id;
        const original = await loadServerWorld(name, signal);
        if (!sameSlothBranchSideOwner(original,ref,extension_settings.STMemoryBooks)) throw new Error(t('Side Prompt lorebook ownership changed.','STMemoryBooks_Runtime_SidePromptLorebookOwnershipChanged'));
        return { name, original, isNew: false, autoLink: true };
    }
    const suffix = Array.from(crypto.getRandomValues(new Uint8Array(3)), byte => byte.toString(16).padStart(2, '0')).join('');
    const name = slothSideBookName(getActiveNexusRoleContext().character, books.map(book => book.file_id), suffix,
        t('MemoryBook Side Prompt', 'STMemoryBooks_SlothSideBookSuffix'));
    return { name, original: { entries: {}, extensions: { stmbSlothSideBook: { version: 1, avatar: ref.avatarUrl, ...(usesSlothBranchBooks(extension_settings.STMemoryBooks,ref)?{branchChat:ref.fileName}:{}) } } },
        isNew: true, autoLink: true };
}

function getSlothSideRunRoles(ref,settings=extension_settings.STMemoryBooks) {
    return resolveSlothSideRunRoles(...['nexus','memory'].map(role=>getNexusRoleResolutionForChatRef(role,ref,settings)));
}
function assertSlothSideRunRoles(ref,roles) {
    if(!roles||getMemoryBooksMode(extension_settings.STMemoryBooks,ref,getStmbChatKey(ref))!=='sloth'||
        getStmbChatKey()!==getStmbChatKey(ref)||stringify(getSlothSideRunRoles(ref))!==stringify(roles))
        throw new Error(t('Nexus / Memory role assignment changed. No changes saved.','STMemoryBooks_Runtime_NexusMemoryRoleAssignmentChangedNoChangesSaved'));
    if(!roles.standalone) return assertSlothBookRoles(ref,roles);
    if(hasLocalSlothUndoPending(getSceneMarkers(),ref))throw new Error(t('Finish the interrupted undo in Memory Workshop first.','STMemoryBooks_SlothUndoPending'));
}
function assertSlothSideRunSource(ref,roles,ids,fingerprint,options) {
    if(!roles.standalone)return assertOrigin(ref,roles,ids,fingerprint,options);
    assertSlothSideRunRoles(ref,roles);
    if(fingerprintSlothChat(chat,ids,options)!==fingerprint)
        throw new Error(t('Original chat messages changed while AI was running. No save performed.','STMemoryBooks_Runtime_OriginalChatMessagesChangedWhileAIWasRunningNoSavePerformed'));
}

export async function getSlothSideContinuationOptions(book, presetId, ref) {
    if(!slothBranchSideDestinationAllowed(extension_settings.STMemoryBooks,ref,getStmbChatKey(ref),book))throw new Error(t('Choose a Side Prompt book belonging to this branch.','STMemoryBooks_Runtime_ChooseASidePromptBookBelongingToThisBranch'));
    if (!(await listSlothSideBooks()).some(item => item.file_id === book)) {
        throw new Error(t('The selected Side Prompt lorebook no longer exists.','STMemoryBooks_Runtime_TheSelectedSidePromptLorebookNoLongerExists'));
    }
    const original = await loadServerWorld(book);
    const settings=extension_settings.STMemoryBooks;
    const roles=getSlothSideRunRoles(ref,settings);
    if(!roles)return [];
    return Object.values(original.entries).filter(entry => canContinueSlothSideEntry(entry,presetId,ref,
        {storyKey:slothSideRunStoryKey(ref,roles),allowLegacyInheritance:!roles.standalone}));
}

async function ensureSlothSideBookLink(ref, name, verifyOrigin) {
    const { character, linkedBooks } = getActiveNexusRoleContext();
    verifyOrigin();
    if (linkedBooks.includes(name)) return;
    await charUpdateAddAuxWorld(ref.avatarUrl, [name]);
    await saveSettings();
    const stored = await readNexusSetupSettings();
    if (!getLinkedCharacterWorlds({ character, worldInfo: stored.world }).includes(name)) {
        throw new Error(t('The Side Prompt lorebook was saved, but its character link could not be verified.','STMemoryBooks_Runtime_TheSidePromptLorebookWasSavedButItsCharacterLinkCouldNotBeVerified'));
    }
}

async function saveSlothSideBook({ ref, destination, staged, verifyOrigin }) {
    const { name, original, isNew } = destination;
    const save = (bookName, book) => saveWorldInfo(bookName, book, true);
    const link = () => ensureSlothSideBookLink(ref, name, verifyOrigin);
    const result = isNew
        ? await commitInitialNexusBooks([{ name, staged }], {
            list: async () => (await listSlothSideBooks()).map(book => book.file_id),
            load: loadServerWorld, save, verifyOrigin, withLocks: withBothWriteLanes, link,
            equals:(a,b)=>canonicalSlothWriteSnapshot(a)===canonicalSlothWriteSnapshot(b),
            verifyUnbound: async () => {
                if ((await listSlothSideBooks()).some(book =>
                    sameSlothBranchSideOwner(book,ref,extension_settings.STMemoryBooks) && book.file_id !== name)) {
                    throw new Error(t('The dedicated Side Prompt lorebook was already created in another session. Try again.','STMemoryBooks_Runtime_TheDedicatedSidePromptLorebookWasAlreadyCreatedInAnotherSessionTryAgain'));
                }
            },
        })
        : await commitSlothNexusMigration({ name, original, staged }, {
            loadFresh: async bookName => {
                const fresh = await loadServerWorld(bookName);
                if (!Object.keys(fresh.entries).length &&
                    !(await listSlothSideBooks()).some(book => book.file_id === bookName)) {
                    throw new Error(t('The Side Prompt lorebook was removed during review.','STMemoryBooks_Runtime_TheSidePromptLorebookWasRemovedDuringReview'));
                }
                return fresh;
            },
            save,
            withLock: (bookName, task) => withStmbWriteLane({ type: 'lorebook', name: bookName }, task),
            verifyOrigin, verifyBeforeWrite: assertReviewedCache, operation: 'Side Prompt update',
            resetCache: (bookName, book) => worldInfoCache.set(bookName, structuredClone(book)),
        });
    if (!isNew && destination.autoLink) {
        try{await link();}
        catch(error){throw Object.assign(new Error(t('The Side Prompt lorebook was saved, but its character link could not be verified.','STMemoryBooks_Runtime_TheSidePromptLorebookWasSavedButItsCharacterLinkCouldNotBeVerified'),{cause:error}),{partialRecovery:true});}
    }
    try {
        if (isNew) await updateWorldInfoList();
        await Promise.resolve(reloadEditor(name));
    } catch (error) {
        console.warn('🦥 STMemoryBooks', 'Sloth Side Prompt editor refresh failed', error);
    }
    return result;
}

// Use the same native auxiliary-list setter as Nexus/Memory, but only for the
// explicitly changed NPC destination. No chat-load or collection-time sync.
async function persistSlothNpcBinding({ref,settings,registry,binding,name,stored,verifyOrigin,conflict}) {
    verifyOrigin();
    const params=settings.moduleSettings;
    const {character}=getActiveNexusRoleContext(settings);
    const fileName=getCharaFilename(null,{manualAvatarKey:ref.avatarUrl});
    if(menu_type==="create"||character?.avatar!==ref.avatarUrl||!fileName)throw conflict();
    const primary=String(character.data?.extensions?.world||"").trim();
    const before=getCharacterAuxBooks(worldInfoHost.world_info,fileName);
    const diskBefore=getCharacterAuxBooks(stored.world,fileName);
    const plan=(current,extension)=>planSlothNpcAuxBooks({current,settings:extension,avatar:ref.avatarUrl,registry,binding,name,primary});
    const after=plan(before,settings);
    const linkChanged=stringify(before)!==stringify(after);
    if(stringify(before)!==stringify(diskBefore)||stringify(after)!==stringify(plan(diskBefore,stored.extensions)))throw conflict();
    if(linkChanged){
        if(typeof worldInfoHost.charSetAuxWorlds!=="function")throw new Error(t("This SillyTavern version does not support updating character auxiliary lorebooks.","STMemoryBooks_SlothAutoLinkUnsupported"));
    }
    // With the switch off, an existing choice must already be linked. Explicit
    // new-book creation uses its existing link step before arriving here.
    if(name&&name!==primary&&!after.includes(name))throw conflict();
    verifyOrigin();
    const previous=params[registry];
    const draft={...previous,[binding]:name};
    if(linkChanged)worldInfoHost.charSetAuxWorlds(fileName,after);
    params[registry]=draft;
    try{
        await saveSettings();
        const saved=await readNexusSetupSettings();
        if((saved.extensions?.moduleSettings?.[registry]?.[binding]??"")!==name||
            (linkChanged&&stringify(getCharacterAuxBooks(saved.world,fileName))!==stringify(after)))throw conflict();
    }catch(error){
        // A failed acknowledgment may have persisted. Do not issue a second
        // native link write that could overwrite a newer list in another tab.
        if(!linkChanged)params[registry]=previous;
        throw Object.assign(new Error(t("NPC binding may be partially saved. Reload and inspect the lorebook and binding before retrying.","STMemoryBooks_SlothNpcAdoptPartial"),{cause:error}),{partialRecovery:true});
    }
    if(linkChanged&&event_types.WORLDINFO_SETTINGS_UPDATED){
        try{await eventSource.emit(event_types.WORLDINFO_SETTINGS_UPDATED);}
        catch(error){console.warn("NPC auxiliary link UI refresh failed",error);}
    }
}

/** Bind an existing dedicated book without an AI request or rewriting its text. */
export async function bindExistingSlothNpcBook(name,expectedRef=getCurrentStmbChatRef()){
    if(collectorBusy||isSlothRoleSyncPending())return {saved:false};
    const ref=structuredClone(expectedRef),key=getStmbChatKey(ref),settings=extension_settings.STMemoryBooks,params=settings.moduleSettings;
    if(ref.type!=='character'||!ref.fileName||getMemoryBooksMode(settings,ref,key)!=='sloth')return {saved:false};
    collectorBusy=true;
    try{
        const roles=getSlothSideRunRoles(ref,settings);
        assertSlothSideRunRoles(ref,roles);
        const storyKey=slothSideRunStoryKey(ref,roles);
        const chatScope=usesSlothBranchBooks(settings,ref,key)||hasSlothNpcChatBinding(settings,ref,key);
        const {registry,key:binding}=slothNpcBinding(settings,ref,chatScope);
        const expected=params[registry]?.[binding]??'';
        const conflict=()=>new Error(t('The NPC lorebook or its binding changed. Reload and review again.','STMemoryBooks_SlothNpcAdoptionConflict'));
        const available=()=>!name||(canBindSlothNpcBook(settings,ref,name,chatScope)&&!isReservedSlothBranchBook(settings,key,name,usesSlothBranchBooks(settings,ref,key)));
        const verifyOrigin=()=>{
            assertSlothSideRunRoles(ref,roles);assertSideRenameReady(ref);
            if(getMemoryBooksMode(settings,ref,key)!=='sloth'||!available()||(params[registry]?.[binding]??'')!==expected)throw conflict();
        };
        const verifyDisk=async()=>{
            verifyOrigin();
            const stored=await readNexusSetupSettings(),disk=stored.extensions;
            const pair=getNexusChatRoleOverride(disk?.nexusChatRoleOverrides,ref,key)||getCharacterNexusRoles(disk?.nexusCharacterRoles,ref.avatarUrl);
            if(pair.invalid||pair.nexus!==roles.nexus||pair.memory!==roles.memory||
                (disk?.moduleSettings?.[registry]?.[binding]??'')!==expected||
                (name&&!canBindSlothNpcBook(disk,ref,name,chatScope)))throw conflict();
            verifyOrigin();
            return stored;
        };
        verifyOrigin();
        await readCurrentSlothChatForWrite(ref);
        await verifyDisk();
        const title=t('Connect existing NPC lorebook','STMemoryBooks_SlothNpcAdoptTitle');
        let original=null,staged=null,changedBook=false;
        if(name){
            if(!(await listSlothSideBooks()).some(book=>book.file_id===name))throw conflict();
            const {linkedBooks}=getActiveNexusRoleContext(settings);
            if(!linkedBooks.includes(name)&&!autoLinkCharacterBooks(settings))throw new Error(t('Choose an available lorebook for this character.','STMemoryBooks_SlothAutoLinkInvalid'));
            original=await loadServerWorld(name);assertReviewedCache(name,original);
            const owner=original.extensions?.stmbSlothBranchCopy||original.extensions?.stmbSlothSideBook;
            if(owner&&(owner.avatar!==ref.avatarUrl||owner.branchChat&&owner.branchChat!==ref.fileName))throw conflict();
            const {candidates,skipped}=listSlothNpcAdoptionEntries(original,storyKey);
            const help=t('Choose which entries are individual NPC records and confirm their names. Only approved entries become managed. Existing text, UIDs, keywords and injection settings stay unchanged. No AI is called.','STMemoryBooks_SlothNpcAdoptHelp');
            const rows=candidates.map(row=>'<div class="stmb-npc-adopt-row"><label class="checkbox_label"><input type="checkbox" data-npc-adopt-uid="'+row.uid+'" '+(row.suggested?'checked':'')+'><span>'+html(row.title)+' (#'+row.uid+')</span></label><input class="text_pole" data-npc-adopt-name="'+row.uid+'" value="'+html(row.name)+'" aria-label="'+html(t('NPC name','STMemoryBooks_SlothNpcAdoptName'))+'"></div>').join('');
            const untouched=skipped.length?'<details><summary>'+html(t('Unchanged entries','STMemoryBooks_SlothNpcAdoptUntouched'))+' ('+skipped.length+')</summary><ul>'+skipped.map(row=>'<li>'+html(row.title)+'</li>').join('')+'</ul></details>':'';
            const popup=markStmbPopup(new Popup('<div class="stmb-sloth-review"><h3>'+html(title)+'</h3><p><strong>'+html(name)+'</strong></p><p>'+html(help)+'</p><div class="stmb-npc-adopt-list">'+rows+'</div>'+untouched+'</div>',POPUP_TYPE.CONFIRM,'',{
                wide:true,allowVerticalScrolling:true,okButton:t('Apply','STMemoryBooks_Apply'),cancelButton:t('Cancel','STMemoryBooks_Cancel')}));
            if(await popup.show()!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
            const identities=[...popup.dlg.querySelectorAll('[data-npc-adopt-uid]:checked')].map(input=>({
                uid:Number(input.dataset.npcAdoptUid),name:popup.dlg.querySelector('[data-npc-adopt-name="'+input.dataset.npcAdoptUid+'"]').value.trim()}));
            await verifyDisk();
            const nexus=roles.nexus?await loadServerWorld(roles.nexus):null;
            try{staged=stageSlothNpcAdoption({book:original,identities,ref,storyKey,nexus,sourceName:roles.nexus}).staged;}
            catch(error){console.warn('NPC identity review failed',error);throw new Error(t('Check duplicate, invalid or foreign NPC identities. No NPC record was changed.','STMemoryBooks_SlothNpcAdoptInvalid'));}
            if(canonicalSlothWriteSnapshot(staged)!==canonicalSlothWriteSnapshot(original)){
                await commitSlothNexusMigration({name,original,staged},{
                    loadFresh:loadServerWorld,save:(book,data)=>saveWorldInfo(book,data,true),
                    withLock:(book,task)=>withStmbWriteLane({type:'lorebook',name:book},task),
                    verifyOrigin,verifyBeforeWrite:assertReviewedCache,resetCache:(book,data)=>worldInfoCache.set(book,structuredClone(data)),operation:'Side Prompt update',
                });
                changedBook=true;
            }
        }else{
            if(!expected)return {saved:false};
            const popup=markStmbPopup(new Popup(html(t('Remove the NPC destination for this story? With automatic linking enabled, the auxiliary link is removed only if no other chat or Side Prompt uses it. The lorebook and its entries are kept.','STMemoryBooks_SlothNpcUnbindHelp')),POPUP_TYPE.CONFIRM,'',{
                okButton:t('Confirm','STMemoryBooks_Confirm'),cancelButton:t('Cancel','STMemoryBooks_Cancel')}));
            if(await popup.show()!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
        }
        try{
            if(name&&canonicalSlothWriteSnapshot(await loadServerWorld(name))!==canonicalSlothWriteSnapshot(staged))throw conflict();
            const stored=await verifyDisk();
            await persistSlothNpcBinding({ref,settings,registry,binding,name,stored,verifyOrigin,conflict});
        }catch(error){
            // Compensate only our exact metadata-only write, never a newer book.
            if(changedBook){
                try{
                    const disk=(await readNexusSetupSettings()).extensions;
                    if((disk?.moduleSettings?.[registry]?.[binding]??'')!==expected)throw conflict();
                    await commitSlothNexusMigration({name,original:staged,staged:original},{
                        loadFresh:loadServerWorld,save:(book,data)=>saveWorldInfo(book,data,true),
                        withLock:(book,task)=>withStmbWriteLane({type:'lorebook',name:book},task),
                        verifyOrigin:()=>{},verifyBeforeWrite:assertReviewedCache,resetCache:(book,data)=>worldInfoCache.set(book,structuredClone(data)),operation:'Side Prompt update',
                    });
                }catch(recovery){console.warn('NPC binding compensation could not be verified',recovery);throw new Error(t('NPC binding may be partially saved. Reload and inspect the lorebook and binding before retrying.','STMemoryBooks_SlothNpcAdoptPartial'));}
            }
            throw error;
        }
        if(name)await Promise.resolve(reloadEditor(name));
        return {saved:true};
    }finally{collectorBusy=false;}
}

export async function migrateSlothNpcBook({profileIndex,stConnectionProfileId,onBackground,onNotice}={}){
    if(collectorBusy||isSlothRoleSyncPending())return {saved:false,reason:'busy'};
    const settings=extension_settings.STMemoryBooks,params=settings.moduleSettings;
    const ref=structuredClone(getCurrentStmbChatRef()),key=getStmbChatKey(ref);
    if(ref.type!=='character'||!ref.fileName||getMemoryBooksMode(settings,ref,key)!=='sloth')return {saved:false};
    collectorBusy=true;
    const translationCache=createSlothWorkshopTranslationCache();
    const tr=(source,suffix)=>t(source,'STMemoryBooks_SlothNpcWorkshop'+suffix);
    const row=(caption,control)=>'<label class="stmb-sloth-edit"><strong>'+html(caption)+'</strong>'+control+'</label>';
    const confirm=(content,ok)=>markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-npc-workshop">'+content+'</div>',POPUP_TYPE.CONFIRM,'',{
        wide:true,allowVerticalScrolling:true,okButton:ok,cancelButton:t('Cancel','STMemoryBooks_Cancel')}));
    try{
        const roles=Object.fromEntries(['nexus','memory'].map(role=>[role,getNexusRoleResolutionForChatRef(role,ref,settings).name]));
        const storyKey=slothSideStoryKey(ref,roles);
        const chatScope=usesSlothBranchBooks(settings,ref,key)||hasSlothNpcChatBinding(settings,ref,key);
        const {registry,key:binding}=slothNpcBinding(settings,ref,chatScope);
        const expected=params[registry]?.[binding]??'';
        const conflict=()=>new Error(t('The NPC lorebook or its binding changed. Reload and review again.','STMemoryBooks_SlothNpcAdoptionConflict'));
        const available=name=>canBindSlothNpcBook(settings,ref,name,chatScope)&&!isReservedSlothBranchBook(settings,key,name,usesSlothBranchBooks(settings,ref,key));
        const verifyOrigin=()=>{
            assertSlothBookRoles(ref,roles);assertSideRenameReady(ref);
            if(getMemoryBooksMode(settings,ref,key)!=='sloth'||(params[registry]?.[binding]??'')!==expected)throw conflict();
        };
        const verifyDisk=async(name)=>{
            verifyOrigin();
            const stored=await readNexusSetupSettings(),disk=stored.extensions;
            const pair=getNexusChatRoleOverride(disk?.nexusChatRoleOverrides,ref,key)||getCharacterNexusRoles(disk?.nexusCharacterRoles,ref.avatarUrl);
            if(pair.invalid||pair.nexus!==roles.nexus||pair.memory!==roles.memory||
                (disk?.moduleSettings?.[registry]?.[binding]??'')!==expected||
                (name&&(!available(name)||!canBindSlothNpcBook(disk,ref,name,chatScope))))throw conflict();
            verifyOrigin();
            return stored;
        };
        // Opening the first dialog is read-only and uses the host's existing
        // in-memory book names. Server checks remain mandatory after Next.
        verifyOrigin();
        const {character,linkedBooks,worldNames}=getActiveNexusRoleContext(settings);
        let books=[...new Set(worldNames)];
        const allowed=books.filter(name=>available(name)&&(linkedBooks.includes(name)||
            (params.slothLinkedBooksOnly===false&&autoLinkCharacterBooks(settings))));
        const current=allowed.includes(expected)?expected:'';
        const baseName=('NPC - '+String(character?.name||roles.nexus||'Characters')).replace(/[\\/:*?"<>|\u0000-\u001f]/gu,'-').trim().slice(0,100);
        let suggested=baseName;
        for(let n=2;books.some(name=>name.toLowerCase()===suggested.toLowerCase());n++)suggested=baseName+' '+n;
        const heading=t('Manage NPCs','STMemoryBooks_SlothNpcMigrateAction');
        const option=(value,label,selected=false)=>'<option value="'+html(value)+'"'+(selected?' selected':'')+'>'+html(label)+'</option>';
        const first=confirm(workshopHeader(heading,'users')+'<p>'+html(tr('Connect an existing NPC lorebook or create a new named book. Then choose which records to organize.','Help'))+'</p>'+
            row(tr('NPC lorebook','Destination'),'<select class="text_pole" id="stmb-npc-workshop-dest">'+
                option('',tr('Create new lorebook','Create'),!current)+allowed.map(name=>option(name,name,name===current)).join('')+'</select>')+
            row(tr('New lorebook name','Name'),'<input type="text" class="text_pole" id="stmb-npc-workshop-name" value="'+html(suggested)+'">')+
            row(tr('NPC injection','Recall'),'<select class="text_pole" id="stmb-npc-workshop-recall">'+
                option('preserve',tr('Keep existing settings','Preserve'),true)+option('vector',t('Vector','STMemoryBooks_NexusRecallVector'))+
                option('keyword',tr('Selective injection (keywords)','Keyword'))+'</select>')+
            workshopDetails(tr('This mode applies to managed NPCs in this book and future new records. Other characters, unselected entries and previously disabled records remain unchanged.','RecallHelp')),
            tr('Next','Next'));
        const destSelect=first.dlg.querySelector('#stmb-npc-workshop-dest');
        const nameInput=first.dlg.querySelector('#stmb-npc-workshop-name');
        const recallSelect=first.dlg.querySelector('#stmb-npc-workshop-recall');
        const refreshName=()=>{nameInput.closest('label').hidden=!!destSelect.value;recallSelect.value=destSelect.value?'preserve':'vector';};
        destSelect.addEventListener('change',refreshName);refreshName();
        if(await showCollectionPopup(first)!==POPUP_RESULT.AFFIRMATIVE)return {saved:false,reason:'cancelled'};
        const chosen=destSelect.value,isNew=!chosen;
        const name=chosen||nameInput.value.trim();
        const recall=first.dlg.querySelector('#stmb-npc-workshop-recall').value;
        if(!['preserve','vector','keyword'].includes(recall)||!name||name.length>120||/[\\/:*?"<>|\u0000-\u001f]/u.test(name)||!available(name)||
            (isNew&&books.some(value=>value.normalize('NFKC').toLowerCase()===name.normalize('NFKC').toLowerCase()))||(!isNew&&!allowed.includes(name)))
            throw new Error(tr('Choose a valid, available NPC lorebook name.','InvalidName'));
        // Cancellation above must not read or write server data. Revalidate
        // the actual origin, recovery and fresh names before review or AI.
        await readCurrentSlothChatForWrite(ref);
        await verifyDisk(name);
        books=(await listSlothSideBooks()).map(book=>book.file_id);
        verifyOrigin();
        const liveLinked=getActiveNexusRoleContext(settings).linkedBooks;
        if((isNew&&books.some(value=>value.normalize('NFKC').toLowerCase()===name.normalize('NFKC').toLowerCase()))||
            (!isNew&&(!books.includes(name)||(!liveLinked.includes(name)&&!(params.slothLinkedBooksOnly===false&&autoLinkCharacterBooks(settings))))))
            throw new Error(tr('Choose a valid, available NPC lorebook name.','InvalidName'));
        const original=isNew?{entries:{}}:await loadServerWorld(name);
        if(!isNew){
            assertReviewedCache(name,original);
            const owner=original.extensions?.stmbSlothBranchCopy||original.extensions?.stmbSlothSideBook;
            if(owner&&(owner.avatar!==ref.avatarUrl||owner.branchChat&&owner.branchChat!==ref.fileName))throw conflict();
        }
        const {candidates,skipped}=listSlothNpcAdoptionEntries(original,storyKey);
        const defaults=new Set(suggestSlothNpcWorkshopAdoptions(original,storyKey));
        const snapshots=new Map([[roles.nexus,await loadServerWorld(roles.nexus)]]);
        // Only current-story linked books and the explicitly configured NPC
        // Directory are read. A foreign story is never sent to the model.
        const directory=getSlothSideDestination(settings,SLOTH_NPC_DIRECTORY_ID,ref).book;
        for(const sourceName of [...new Set([...liveLinked,directory].filter(Boolean))]){
            if(sourceName===name||sourceName===roles.nexus||sourceName===roles.memory||!books.includes(sourceName)||
                isReservedSlothBranchBook(settings,key,sourceName,usesSlothBranchBooks(settings,ref,key)))continue;
            const book=await loadServerWorld(sourceName);
            const owner=book.extensions?.stmbSlothNpcBook||book.extensions?.stmbSlothBranchCopy||book.extensions?.stmbSlothSideBook;
            if((owner?.storyKey&&owner.storyKey!==storyKey)||(owner?.avatar&&owner.avatar!==ref.avatarUrl)||(owner?.branchChat&&owner.branchChat!==ref.fileName))continue;
            if(listSlothNpcWorkshopSources(book,storyKey).length)snapshots.set(sourceName,book);
        }
        // Include unadopted directory/duplicate material in the destination
        // as explicit analysis sources, but never its already managed records.
        const existingSources=isNew?[]:listSlothNpcWorkshopSources(original,storyKey).filter(item=>!item.entry.STMB_slothNpcRecord&&!defaults.has(item.uid));
        const sources=[...snapshots].flatMap(([book,data])=>listSlothNpcWorkshopSources(data,storyKey).map(source=>({...source,book})))
            .concat(existingSources.map(source=>({...source,book:name})));
        const originalsForReview=[];
        const before=item=>'<details><summary>'+html(tr('Original text','Original'))+'</summary><pre data-stmb-workshop-translate data-workshop-lazy-body="'+(originalsForReview.push(item)-1)+'"></pre></details>';
        const adoptRows=candidates.map((item,i)=>'<div class="stmb-npc-adopt-row" data-stmb-workshop-translation-group><label class="checkbox_label"><input type="checkbox" data-adopt="'+i+'" '+(defaults.has(item.uid)?'checked':'')+'><span data-stmb-workshop-translate>'+html(item.title)+'</span></label><input type="text" class="text_pole" data-npc-name="'+i+'" value="'+html(item.name)+'" aria-label="'+html(t('NPC name','STMemoryBooks_SlothNpcAdoptName'))+'">'+before(original.entries[item.uid])+'</div>').join('');
        const sourceRows=sources.map((item,i)=>'<div class="stmb-npc-adopt-row" data-stmb-workshop-translation-group><label class="checkbox_label"><input type="checkbox" data-npc-source="'+i+'" '+(item.individual&&item.book===roles.nexus?'checked':'')+'><span data-stmb-workshop-translate>'+html(item.title)+'</span></label><small>'+html(item.book)+'</small>'+before(item.entry)+'</div>').join('');
        const second=confirm(workshopHeader(heading,'users')+'<p><strong>'+html(name)+'</strong></p>'+
            (adoptRows?'<h4>'+html(tr('Existing entries to manage','Adopt'))+'</h4><div class="stmb-npc-adopt-list">'+adoptRows+'</div>':'')+
            '<h4>'+html(tr('NPC records to organize','Sources'))+' ('+sources.length+')</h4>'+
            '<p>'+html(tr('Individual Nexus entries can be copied without AI. Directories and conflicting records can be analyzed to split people or update the same NPC. Original records are retained.','SourceHelp'))+'</p>'+
            (sourceRows?'<div class="stmb-npc-adopt-list">'+sourceRows+'</div>':'<small>'+html(tr('No recognized NPC sources were found. You can still connect or create this book.','NoSources'))+'</small>')+
            (skipped.length?'<details><summary>'+html(t('Unchanged entries','STMemoryBooks_SlothNpcAdoptUntouched'))+' ('+skipped.length+')</summary><ul>'+skipped.map(item=>'<li>'+html(item.title)+'</li>').join('')+'</ul></details>':''),
            tr('Review selected records','Review'));
        bindWorkshopLazyBodies(second,originalsForReview);
        if(await showWorkshopPopup(second,{ref,verifyOrigin,translationCache})!==POPUP_RESULT.AFFIRMATIVE)return {saved:false,reason:'cancelled'};
        const identities=[...second.dlg.querySelectorAll('[data-adopt]:checked')].map(input=>{
            const i=Number(input.dataset.adopt);
            return {uid:candidates[i].uid,name:second.dlg.querySelector('[data-npc-name="'+i+'"]').value.trim()};
        });
        const selected=[...second.dlg.querySelectorAll('[data-npc-source]:checked')].map(input=>sources[Number(input.dataset.npcSource)])
            .filter(item=>item.book!==name||!identities.some(identity=>identity.uid===item.uid));
        const nexus=snapshots.get(roles.nexus);
        let staged;
        try{staged=stageSlothNpcAdoption({book:original,identities,ref,storyKey,nexus,sourceName:roles.nexus}).staged;}
        catch(error){throw new Error(t('Check duplicate, invalid or foreign NPC identities. No NPC record was changed.','STMemoryBooks_SlothNpcAdoptInvalid'),{cause:error});}
        const copies=stageSlothNpcWorkshopCopies({book:staged,nexus,selectedUids:selected.filter(item=>item.book===roles.nexus&&item.individual).map(item=>item.uid),
            sourceName:roles.nexus,ref,storyKey});
        staged=copies.staged;
        const analysis=selected.filter(item=>item.book!==roles.nexus||!item.individual||copies.review.includes(item.uid));
        const verifySources=async()=>{
            const stored=await verifyDisk(name);
            for(const [sourceName,source] of snapshots){
                if(!selected.some(item=>item.book===sourceName)&&sourceName!==roles.nexus)continue;
                assertReviewedCache(sourceName,source);
                if(canonicalSlothWriteSnapshot(await loadServerWorld(sourceName))!==canonicalSlothWriteSnapshot(source))throw conflict();
            }
            verifyOrigin();
            return stored;
        };
        if(analysis.length){
            const consent=confirm(workshopHeader(tr('Analyze NPC records','Analyze'),'users')+'<p>'+html(tr('Sources','Sources'))+' ('+analysis.length+')</p><ul>'+
                analysis.map(item=>'<li>'+html(item.book+' / '+item.title)+'</li>').join('')+'</ul>'+renderWorkshopAI(collectionProfile(settings,profileIndex,stConnectionProfileId)||{})+workshopDetails(tr('One AI request will propose separate NPCs and changes to existing people. Review each proposal before saving. Cancel to leave everything unchanged.','AnalyzeHelp')),tr('Analyze','Analyze'));
            if(await showCollectionPopup(consent)!==POPUP_RESULT.AFFIRMATIVE)return {saved:false,reason:'cancelled'};
            await verifySources();
            if(!isNew&&canonicalSlothWriteSnapshot(await loadServerWorld(name))!==canonicalSlothWriteSnapshot(original))throw conflict();
            const profile=collectionProfile(settings,profileIndex,stConnectionProfileId);
            if(!profile)throw new Error(t('Choose an AI profile before reviewing Scene merges.','STMemoryBooks_Runtime_ChooseAnAIProfileBeforeReviewingSceneMerges'));
            const destination={name,original:staged,isNew};
            const preset={id:SLOTH_NPC_RECORDS_ID,name:'NPC records',recall:recall==='preserve'?(staged.extensions?.stmbSlothNpcBook?.recall||'vector'):recall};
            const source=analysis.map((item,id)=>({id,name:item.book+' / '+item.title,mes:item.title+'\n'+item.entry.content}));
            let proposals;
            try{proposals=await runWorkshopModelTask({ref,kind:'npc',verifyOrigin,onBackground},
                ()=>proposeReviewedNpcRecords(preset,destination,source,profile,{ref,storyKey,fromLorebook:true}));}
            catch(error){console.warn('NPC Workshop analysis failed',error);throw new Error(tr('NPC analysis failed. Check the model connection and response. No records were changed.','AnalysisFailed'),{cause:error});}
            if(proposals.length){
                const approved=await reviewSlothSideDrafts(proposals.map(draft=>({preset,destination,draft})),undefined,{npcWorkshop:true,source,verifyOrigin,translationCache});
                if(!approved.length)return {saved:false,reason:'cancelled'};
                staged=approved.reduce((book,{draft,content,keywords})=>draft.stage(book,content,keywords),staged);
            }
        }
        staged=applySlothNpcWorkshopRecall(staged,storyKey,recall);
        const changed=Object.values(staged.entries).filter(entry=>canonicalSlothWriteSnapshot(entry)!==canonicalSlothWriteSnapshot(original.entries[entry.uid]??null));
        const final=confirm(workshopHeader(tr('Confirm NPC organization','Confirm'),'users')+'<p><strong>'+html(name)+'</strong></p>'+
            '<p>'+html(tr('Records to save or update:','Count'))+' '+changed.length+'</p>'+
            workshopDetails(tr('Original source books are preserved. Verified individual Nexus copies replace their matching source only in this story. Analyzed directories and unresolved duplicates are not automatically disabled.','FinalHelp'))+
            '<div class="stmb-npc-adopt-list">'+changed.map((entry,i)=>'<details data-stmb-workshop-translation-group><summary><span data-stmb-workshop-translate>'+html(entry.comment||tr('NPC records to organize','Sources'))+'</span></summary><pre data-stmb-workshop-translate data-workshop-lazy-body="'+i+'"></pre></details>').join('')+'</div>',
            t('Save','STMemoryBooks_Save'));
        bindWorkshopLazyBodies(final,changed);
        if(await showWorkshopPopup(final,{ref,verifyOrigin,translationCache})!==POPUP_RESULT.AFFIRMATIVE)return {saved:false,reason:'cancelled'};
        await readCurrentSlothChatForWrite(ref);
        await verifySources();
        const save=(book,data)=>saveWorldInfo(book,data,true);
        const link=()=>ensureSlothSideBookLink(ref,name,verifyOrigin);
        let wroteExisting=false,attemptedNew=false;
        try{
            if(isNew){
                attemptedNew=true;
                await commitInitialNexusBooks([{name,staged}],{
                    list:async()=>(await listSlothSideBooks()).map(book=>book.file_id),load:loadServerWorld,save,
                    verifyOrigin,withLocks:withBothWriteLanes,verifyUnbound:verifySources,link,
                    equals:(a,b)=>canonicalSlothWriteSnapshot(a)===canonicalSlothWriteSnapshot(b),
                });
            }else{
                if(canonicalSlothWriteSnapshot(staged)!==canonicalSlothWriteSnapshot(original)){
                    await commitVerifiedWorldInfoBooks([{name,original,staged}],{loadFresh:loadServerWorld,save,
                        withLocks:withBothWriteLanes,verifyOrigin,verifyForward:verifySources,
                        verifyBeforeWrite:assertReviewedCache,resetCache:(book,data)=>worldInfoCache.set(book,structuredClone(data))},{label:'NPC Workshop',equals:(a,b)=>canonicalSlothWriteSnapshot(a)===canonicalSlothWriteSnapshot(b)});
                    wroteExisting=true;
                }
            }
            const stored=await verifySources();
            if(canonicalSlothWriteSnapshot(await loadServerWorld(name))!==canonicalSlothWriteSnapshot(staged))throw conflict();
            await persistSlothNpcBinding({ref,settings,registry,binding,name,stored,verifyOrigin,conflict});
        }catch(error){
            if(wroteExisting){
                try{
                    const disk=(await readNexusSetupSettings()).extensions;
                    if((disk?.moduleSettings?.[registry]?.[binding]??'')!==expected)throw conflict();
                    await commitSlothNexusMigration({name,original:staged,staged:original},{loadFresh:loadServerWorld,save,
                        withLock:(book,task)=>withStmbWriteLane({type:'lorebook',name:book},task),
                        verifyOrigin:()=>{},verifyBeforeWrite:assertReviewedCache,
                        resetCache:(book,data)=>worldInfoCache.set(book,structuredClone(data)),operation:'Side Prompt update'});
                }catch(recovery){console.warn('NPC Workshop compensation failed',recovery);throw new Error(t('NPC binding may be partially saved. Reload and inspect the lorebook and binding before retrying.','STMemoryBooks_SlothNpcAdoptPartial'),{cause:error});}
            }
            if(attemptedNew||error?.partialRecovery)throw new Error(t('NPC binding may be partially saved. Reload and inspect the lorebook and binding before retrying.','STMemoryBooks_SlothNpcAdoptPartial'),{cause:error});
            throw error;
        }
        try{await updateWorldInfoList();await Promise.resolve(reloadEditor(name));}catch(error){console.warn('NPC Workshop editor refresh failed',error);}
        const message=t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks');
        if(!onNotice?.(message))toastr.success(message,'STMemoryBooks');
        return {saved:true,changed:changed.length};
    }finally{translationCache.clear();collectorBusy=false;}
}

async function showSlothSideForm({ markup, confirmLabel, bind, inline, signal, wide=false, workshop, confirmDiscard=null }) {
    const safeMarkup = DOMPurify.sanitize(markup);
    if (inline) {
        const confirmed = await inline.show({markup:safeMarkup, confirmLabel, bind});
        signal?.throwIfAborted();
        return confirmed;
    }
    let valid;
    const popup = markStmbPopup(new Popup(safeMarkup, POPUP_TYPE.CONFIRM, '', {
        wide, allowVerticalScrolling: true, okButton: confirmLabel,
        cancelButton: t('Cancel','STMemoryBooks_Cancel'),
        onClosing: confirmDiscard ? createSlothReviewCloseGuard(()=>popup,{signal,side:confirmDiscard==='side',valid:()=>valid()}) :
            ({ result }) => result !== POPUP_RESULT.AFFIRMATIVE || valid(),
    }));
    if (!wide) popup.dlg.classList.add('stmb-mini-collection-popup');
    valid = bind(popup.dlg, popup.dlg.querySelector('.popup-button-ok'));
    const result = workshop ? await showWorkshopPopup(popup, workshop) : await showCollectionPopup(popup, signal);
    return result === POPUP_RESULT.AFFIRMATIVE && valid();
}

async function reviewSlothSideDrafts(drafts, signal, {npcWorkshop=false,source=[],profile=null,verifyOrigin=()=>{},translationCache,inline,allowEmpty=false}={}) {
    const title = npcWorkshop?t('Review NPC proposals','STMemoryBooks_SlothNpcWorkshopProposals'):
        inline?t('Side Prompt drafts','STMemoryBooks_SlothSideDrafts'):t('Review Side Prompts', 'STMemoryBooks_SlothSideReview');
    const fields = drafts.map(({ preset, draft, destination }) => '<section class="stmb-sloth-side-draft"'+(npcWorkshop?' data-stmb-workshop-translation-group':'')+'>' +
        (inline?'<div class="stmb-sloth-side-draft-heading">':'')+
        '<label class="checkbox_label"><input class="stmb-sloth-side-save" type="checkbox" checked><strong'+(npcWorkshop?' data-stmb-workshop-translate':'')+'>' +
        html(draft.label||sidePromptName(preset)) + '</strong></label>' +
        '<small>' + html(t('Save to {{book}}', 'STMemoryBooks_SlothSideSaveTo').replace('{{book}}', () => destination.name) + ' · ' +
        (draft.target ? t('Update {{entry}}', 'STMemoryBooks_SlothSideUpdateEntry').replace('{{entry}}', draft.target.comment || String(draft.target.uid)) :
            t('New entry', 'STMemoryBooks_SlothSideNewEntry'))) + '</small>' +
        (inline?'</div>':'')+
        (npcWorkshop&&draft.target?'<details><summary>'+html(t('Before','STMemoryBooks_Regeneration_Before'))+'</summary><pre data-stmb-workshop-translate>'+html(draft.target.content)+'</pre></details>':'') +
        (npcWorkshop&&draft.evidence?.length?'<details><summary>'+html(t('Source evidence','STMemoryBooks_SlothNpcWorkshopEvidence'))+'</summary><ul>'+draft.evidence.map(item=>'<li><span data-stmb-workshop-translate>'+html((source.find(row=>row.id===item.id)?.name||'')+' / '+item.quote)+'</span></li>').join('')+'</ul></details>':'') +
        '<textarea '+(npcWorkshop?'data-stmb-workshop-translate data-stmb-workshop-editable ':'')+'class="text_pole stmb-sloth-side-review" rows="6" aria-label="' + html(draft.label||sidePromptName(preset)) + '"></textarea>' +
        (inline?'<div class="stmb-side-draft-toolbar"></div>':'')+
        (preset.recall === 'keyword' ? '<label class="stmb-sloth-edit">' +
            html(t('Recall keywords (comma-separated)', 'STMemoryBooks_SlothSideKeywordInput')) +
            '<input type="text" class="text_pole stmb-sloth-side-keywords"'+(npcWorkshop?' data-stmb-workshop-translate':'')+'></label>' : '') + '</section>').join('');
    const previewAbort = new AbortController();
    const abortPreview = () => previewAbort.abort();
    let rows;
    const picked = () => rows.filter(row => row.checked.checked);
    const valid = ({ content }) => content.value.trim();
    const canSave = () => (allowEmpty||picked().length > 0) && picked().every(valid);
    const bind = (root, saveButton) => {
        rows = [...root.querySelectorAll('.stmb-sloth-side-draft')].map((row, index) => {
            const { draft, destination } = drafts[index];
            const content = row.querySelector('textarea');
            const keywords = row.querySelector('.stmb-sloth-side-keywords');
            const checked = row.querySelector('.stmb-sloth-side-save');
            content.value = draft.text;
            if (keywords) keywords.value = draft.keywords.join(', ');
            if (!npcWorkshop) wireSideDraftTranslation({
                row, content, toolbar:row.querySelector('.stmb-side-draft-toolbar'), signal: previewAbort.signal,
                labels: {
                    translate: t('Translate','STMemoryBooks_SlothHealthViewTranslation'),
                    original: inline?t('Show only original','STMemoryBooks_SlothSideOriginalOnly'):
                        t('Original','STMemoryBooks_SlothHealthViewOriginal'),
                },
                onStart:startSlothTranslationNotice,onPreview:showSlothTranslationPreviewNotice,
                request: (source, requestSignal) => {
                    verifyOrigin();
                    const settings=extension_settings.STMemoryBooks;
                    const translationProfile=resolveSlothTranslationProfile(settings,profile);
                    if(!translationProfile)throw new Error(t('Missing connection profile','STMemoryBooks_MissingConnectionProfile'));
                    return translateSlothSideDraft({source, locale:getCurrentLocale(), profile:translationProfile,
                        settings, signal:requestSignal, verifyOrigin});
                },
                onError(error) {
                    console.warn('🦥 STMemoryBooks', 'Side Prompt preview translation failed', error);
                    toastr.warning(t('The model request failed. Check the connection profile.','STMemoryBooks_SlothProviderRequestFailed'), 'STMemoryBooks');
                },
            });
            return { draft, destination, content, keywords, checked };
        });
        const refresh = () => setSidePromptConfirmationAvailable(saveButton, canSave());
        root.addEventListener('input', refresh);
        refresh();
        return canSave;
    };
    signal?.addEventListener('abort', abortPreview, {once:true});
    try {
        if (!await showSlothSideForm({
            markup: '<div class="stmb-sloth-review'+(inline?'':' stmb-sloth-long-review')+(npcWorkshop?' stmb-workshop-dialog':'')+'"><h3>' + html(title) + '</h3>' +
                (inline?'<p class="stmb-side-hint">'+html(t('Select the drafts to save. Translations are previews. The original text is saved.','STMemoryBooks_SlothSideDraftHelp'))+'</p>':'') +
                fields + '</div>',
            confirmLabel: inline?t('Save selected drafts','STMemoryBooks_SlothSideSaveDrafts'):t('Save', 'STMemoryBooks_Save'),
            bind, inline, signal, wide: true,
            confirmDiscard:npcWorkshop?null:allowEmpty?'collection':'side',
            workshop: npcWorkshop ? {verifyOrigin, signal, translationCache} : null,
        })) return allowEmpty?null:[];
        return picked().map(({ draft, destination, content, keywords }) => ({
            draft, destination, content: content.value.trim(), keywords: normalizeSlothSideKeywords(keywords?.value),
        }));
    } finally {
        abortPreview();
        signal?.removeEventListener('abort', abortPreview);
    }
}

async function prepareSlothSideDestinations(ref,presets,signal,verifyOrigin){
    const books=await listSlothSideBooks();
    const destinations=new Map(),explicitTargets=new Set();
    for(const preset of presets){
        signal?.throwIfAborted();verifyOrigin();
        const selected=preset.destination.book||null;
        if(!destinations.has(selected))destinations.set(selected,await resolveSlothSideBook(ref,books,preset.destination,signal));
        const destination=destinations.get(selected);
        if(preset.id!==SLOTH_NPC_RECORDS_ID&&destination.original.extensions?.stmbSlothNpcBook)
            throw new Error(t('Choose a different lorebook for this Side Prompt. The NPC lorebook is reserved for individual NPC records.','STMemoryBooks_SlothNpcDedicatedOnly'));
        const uid=preset.destination.entry?.uid;
        if(uid!==undefined&&preset.id!==SLOTH_NPC_RECORDS_ID){
            const matches=Object.values(destination.original.entries).filter(row=>row.uid===uid);
            if(matches.length!==1)throw new Error(t('The Side Prompt destination entry changed. Select it again.','STMemoryBooks_SlothSideTargetChanged'));
            const key=JSON.stringify([destination.name,uid]);
            if(explicitTargets.has(key))throw new Error(t('Two Side Prompts target the same entry.','STMemoryBooks_Runtime_TwoSidePromptsTargetTheSameEntry'));
            explicitTargets.add(key);
        }
    }
    verifyOrigin();
    return destinations;
}

// Validate all known targets before the first request, including implicit history.
function prepareSlothSideTargets(ref,roles,presets,destinations,source,verifyOrigin){
    const storyKey=slothSideRunStoryKey(ref,roles);
    if(!storyKey)throw new Error(t('Side Prompt story is not configured.','STMemoryBooks_Runtime_SidePromptStoryIsNotConfigured'));
    const assigned=getCharacterNexusRoles(extension_settings.STMemoryBooks.nexusCharacterRoles,ref.avatarUrl);
    const otherStories=Object.values(extension_settings.STMemoryBooks.nexusChatRoleOverrides||{})
        .some(record=>record?.avatar===ref.avatarUrl&&(record.nexus!==roles.nexus||record.memory!==roles.memory));
    const allowLegacyInheritance=!roles.standalone&&assigned.nexus===roles.nexus&&assigned.memory===roles.memory&&!otherStories;
    const targets=new Set();
    for(const preset of presets){
        verifyOrigin();
        const destination=destinations.get(preset.destination.book||null);
        if(!destination)throw slothWriteConflict();
        if(preset.id===SLOTH_NPC_RECORDS_ID){
            if(!source.ids?.length)throw new Error(t('NPC records require the original chat messages.','STMemoryBooks_SlothNpcSourceRequired'));
            listSlothNpcRecords(destination.original,storyKey);
        }else{
            if(preset.id===SLOTH_QUOTES_ID&&!source.ids?.length)
                throw new Error(t('Memorable Quotes requires the original chat messages.','STMemoryBooks_SlothQuotesSourceRequired'));
            const {target}=prepareReviewedSidePrompt(preset,destination.original,{chatRef:ref,storyKey,allowLegacyInheritance});
            if(target){
                const key=JSON.stringify([destination.name,target.uid]);
                if(targets.has(key))throw new Error(t('Two Side Prompts target the same entry.','STMemoryBooks_Runtime_TwoSidePromptsTargetTheSameEntry'));
                targets.add(key);
            }
        }
    }
    return {storyKey,allowLegacyInheritance};
}

async function runReviewedSlothSidePrompts({ ref, roles, presets, source, profile, verifyOrigin, verifySource, signal, inline, standalone=false, onRequestMetric=null, onSaved=null, onSaveFailure=null, onProgress=null, onSaveStart=null, onBeforeWrite=null, prepareOnly=false, baseStates=[], nexusDraft=null, preparedDestinations=null }) {
    if (!presets.length) return { saved: false };
    const verifyDestinations = () => {
        signal?.throwIfAborted();
        assertSideRenameReady(ref);
        verifyOrigin();
        const liveSettings=extension_settings.STMemoryBooks;
        const livePresets=(standalone?getStandaloneSlothSidePresets:getRunnableSlothSidePresets)(liveSettings,ref);
        if (presets.some(preset => !livePresets.some(live=>live.id===preset.id&&live.text===preset.text&&
            live.responseFormat===preset.responseFormat&&live.recall===preset.recall&&
            stringify(live.destination)===stringify(preset.destination)))) {
            throw new Error(t('Side Prompt destination changed during review.','STMemoryBooks_Runtime_SidePromptDestinationChangedDuringReview'));
        }
    };
    verifyDestinations();
    const nexus = nexusDraft ?? (roles.nexus ? await loadServerWorld(roles.nexus, signal) : null);
    const destinations=preparedDestinations??await prepareSlothSideDestinations(ref,presets,signal,verifyDestinations);
    const {storyKey,allowLegacyInheritance}=prepareSlothSideTargets(ref,roles,presets,destinations,source,verifyDestinations);
    const targets = new Set();
    const compiled = source.ids ? compileScene(createSceneRequest(source.ids[0], source.ids.at(-1)),
        { messageIndices: source.ids, includeHiddenMessages: true }) : null;
    const drafts = [];
    for (const [index,preset] of presets.entries()) {
        verifyDestinations();
        onProgress?.(sidePromptName(preset)+' / '+(index+1)+' / '+presets.length,{completed:index,total:presets.length});
        {
            const selected = preset.destination.book || null;
            const destination = destinations.get(selected);
            let proposed;
            let effectivePreset=preset;
            if(preset.id===SLOTH_NPC_RECORDS_ID){
                const configuredRecall=destination.original.extensions?.stmbSlothNpcBook?.recall;
                if(['vector','keyword','constant','disabled'].includes(configuredRecall))effectivePreset={...preset,recall:configuredRecall};
                if(!source.ids?.length)throw new Error(t('NPC records require the original chat messages.','STMemoryBooks_SlothNpcSourceRequired'));
                const original=source.ids.map(id=>({id,name:chat[id].name,mes:chat[id].mes}));
                proposed=await proposeReviewedNpcRecords(effectivePreset,destination,original,profile,{ref,storyKey,signal,onRequestMetric});
            }else{
                if(destination.original.extensions?.stmbSlothNpcBook)throw new Error(t('Choose a different lorebook for this Side Prompt. The NPC lorebook is reserved for individual NPC records.','STMemoryBooks_SlothNpcDedicatedOnly'));
                const draft=await proposeReviewedSidePrompt(preset,destination.name,destination.original,
                    compiled,profile,source.entry,{recallMode:preset.recall,nexus,chatRef:ref,storyKey,allowLegacyInheritance,onRequestMetric,signal,sourceThrough:source.ids?.at(-1)});
                proposed=draft?[draft]:[];
            }
            for(const draft of proposed){
                if(draft.target){
                    const key=JSON.stringify([destination.name,draft.target.uid]);
                    if(targets.has(key))throw new Error(t('Two Side Prompts target the same entry.','STMemoryBooks_Runtime_TwoSidePromptsTargetTheSameEntry'));
                    targets.add(key);
                }
                drafts.push({preset:effectivePreset,draft,destination});
            }
        }
    }
    if(!drafts.length){
        if(!prepareOnly)toastr.info(t('No new details to save.','STMemoryBooks_SlothSideNoDetails'),'STMemoryBooks');
        return {saved:false,count:0,states:[],reason:'no-details',verifyDestinations};
    }
    verifyDestinations();
    onProgress?.(t('Reviewing side prompts','STMemoryBooks_SlothMiniSideReviewing'),{completed:presets.length,total:presets.length});
    const approved = await reviewSlothSideDrafts(drafts, signal, {profile, verifyOrigin:verifyDestinations, inline,allowEmpty:prepareOnly});
    if (!approved) return {saved:false,count:0,states:[],reason:'cancelled',verifyDestinations};
    if(!approved.length)return {saved:false,count:0,states:[],reason:prepareOnly?'no-details':'cancelled',verifyDestinations};
    await verifySource();
    verifyDestinations();
    const byBook = new Map();
    for (const item of approved) {
        const name = item.destination.name;
        if (!byBook.has(name)) byBook.set(name, []);
        byBook.get(name).push(item);
    }
    const states=[];
    for(const [name,group] of byBook){
        const destination=group.find(item=>item.destination.autoLink)?.destination||group[0].destination;
        const base=baseStates.find(state=>state.name===name);
        if(base&&canonicalSlothWriteSnapshot(base.original)!==canonicalSlothWriteSnapshot(destination.original))throw slothWriteConflict();
        const staged=group.reduce((book,{draft,content,keywords})=>draft.stage(book,content,keywords),base?.staged??destination.original);
        states.push({name,original:base?.original??destination.original,staged,isNew:!!destination.isNew,autoLink:!!destination.autoLink});
    }
    verifyDestinations();
    const savedSideBindings=approved.flatMap(({draft,destination})=>{
        const preset=drafts.find(item=>item.draft===draft)?.preset;
        return preset?.destination.create&&destination.autoLink?
            [{id:preset.id,name:destination.name,book:destination.original}]:[];
    });
    if(prepareOnly)return {saved:false,count:approved.length,states,verifyDestinations,savedSideBindings};
    await verifySource();
    // The tracker hook writes only a checkpoint/receipt, never a failed AI response.
    for(const state of states)if(onBeforeWrite)await onBeforeWrite(state,state);
    onSaveStart?.();onProgress?.(t('Saving','STMemoryBooks_Jobs_Saving'),{saving:true});
    try{
        if(states.length===1)await saveSlothSideBook({ref,destination:states[0],staged:states[0].staged,verifyOrigin:verifyDestinations});
        else await savePreparedSlothOperation(states,{ref,verifyOrigin:verifyDestinations});
    }catch(error){onSaveFailure?.();throw error;}
    if(states.length>1)for(const {name} of states){
        try{await Promise.resolve(reloadEditor(name));}catch{}
    }
    if(hasSlothKeywordlessWrites(states))toastr.warning(t('Saved memories without recall keywords may not be recalled by keyword search.','STMemoryBooks_SlothSavedWithoutKeywords'),'STMemoryBooks');
    if(standalone)await persistSlothSavedSideBindings(ref,savedSideBindings);
    onSaved?.(approved.length);
    toastr.success(t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks'),'STMemoryBooks');
    return {saved:true,count:approved.length,failed:[],savedSideBindings};
}

export async function runNexusSidePromptFollowup({ profileIndex, stConnectionProfileId, signal, onSaveStart, onBackground, preferRange=false, requestedRange=null, requestedPresetIds=null } = {}) {
    if (collectorBusy) throw new Error(t('A Sloth operation is already in progress.','STMemoryBooks_Runtime_ASlothOperationIsAlreadyInProgress'));
    collectorBusy = true;
    try {
        const settings = extension_settings.STMemoryBooks;
        const ref = structuredClone(getCurrentStmbChatRef());
        if(ref.type!=='character'||getMemoryBooksMode(settings,ref,getStmbChatKey(ref))!=='sloth')
            throw new Error(t('Choose Sloth mode in Memory Books settings first.','STMemoryBooks_ModeSlothRequired'));
        signal?.throwIfAborted();
        if(getSlothSourceConflict(getSceneMarkers(),getStmbChatKey(ref)))
            throw Object.assign(new Error(t('After deleting messages, set the collection start again. For edits, review the source ranges in Memory Workshop.','STMemoryBooks_SlothSourceConflict')),{code:'STMB_SLOTH_SOURCE_CONFLICT'});
        const availablePresets=()=>requestedPresetIds===null
            ?getStandaloneSlothSidePresets(settings,ref):pickSlothSidePresets(settings,requestedPresetIds,ref);
        let runnable=availablePresets();
        if (!runnable.length) {
            toastr.info(t('Choose a destination lorebook for a Side Prompt first.',
                'STMemoryBooks_SlothSideSetupRequired'), 'STMemoryBooks');
            return { saved: false };
        }
        const roles = getSlothSideRunRoles(ref,settings);
        assertSlothSideRunRoles(ref, roles);
        const chatIds = new Set([ref.fileName, ref.chatId].filter(Boolean).map(value => String(value).replace(/\.jsonl$/i, '')));
        const fingerprintOptions = { allowHidden: true };
        let scenes=[],sceneLoading=null,sceneReady=false;
        const sceneController=roles.memory?new AbortController():null;
        const readScenes=async()=>{
            const memory=await loadServerWorld(roles.memory,sceneController.signal);
            sceneController.signal.throwIfAborted();signal?.throwIfAborted();
            assertSlothSideRunRoles(ref,roles);
            return Object.values(memory?.entries || {}).flatMap(entry => {
            if (entry.disable || !isCompletedSceneEntry(entry) ||
                !chatIds.has(String(entry.STMB_chatId || '').replace(/\.jsonl$/i, ''))) return [];
            try {
                const ranges = sourceRangesForSplit(entry);
                const ids = expandSplitRanges(ranges);
                if (ids.some(id => !chat[id]?.mes?.trim())) return [{ entry }];
                return [{ entry, ranges, ids }];
            } catch {
                return [{ entry }];
            }
            }).sort((left, right) => (right.ids?.at(-1) ?? -1) - (left.ids?.at(-1) ?? -1) || right.entry.uid - left.entry.uid);
        };
        const savedOptions = () => scenes.map(({ entry, ranges }, index) => '<option value="' + index + '">' +
            html(entry.comment + ' / ' + (ranges ? '#' + readableSegments(ranges) :
                t('Saved text', 'STMemoryBooks_SlothSideSavedText'))) + '</option>').join('');
        const rangeInputMarkup='<label class="stmb-sloth-edit" id="stmb-mini-side-range-row">'+html(t('Chat message range (e.g. 120-145)','STMemoryBooks_SlothMiniRangeHelp'))+
            '<input class="text_pole" id="stmb-mini-side-range" type="text" placeholder="'+html(t('Example) 120-145','STMemoryBooks_ExampleRange'))+'"></label>';
        const scenePicker='<label class="stmb-sloth-edit" id="stmb-mini-side-scene-row" hidden>'+
            html(t('Saved Scene','STMemoryBooks_SlothSideSceneSource'))+
            '<select class="text_pole" id="stmb-mini-side-scene"></select></label>';
        const sourceMarkup='<label class="stmb-sloth-edit">'+html(t('Source','STMemoryBooks_SlothMiniSource'))+
            '<select class="text_pole" id="stmb-sideprompt-source"><option value="" disabled>'+html(t('Source','STMemoryBooks_SlothMiniSource'))+'</option><option value="range">'+
            html(t('Chat message range','STMemoryBooks_SlothMiniChatRange'))+'</option>'+
            '<option value="scene"'+(!roles.memory?' disabled':'')+'>'+html(t('Saved Scene','STMemoryBooks_SlothSideSceneSource'))+
            '</option></select></label>'+rangeInputMarkup+scenePicker;
        const markup = '<div class="stmb-sloth-review stmb-mini-input"><h3>' +
            html(t('Run Side Prompts', 'STMemoryBooks_SlothSidePromptAction')) + '</h3>'+sourceMarkup+
            sidePromptCheckboxes(runnable, t('Choose prompts to run', 'STMemoryBooks_SlothSideChoose'),requestedPresetIds!==null)+
            '<p class="stmb-side-hint">'+html(t('Hidden messages are included. Collection coverage and Hide stay unchanged.','STMemoryBooks_SlothSideRunScope'))+'</p></div>';
        let selection;
        const bind = (root, button) => {
            const selector=root.querySelector('#stmb-sideprompt-source');
            const rangeRow=root.querySelector('#stmb-mini-side-range-row');
            const rangeInput=root.querySelector('#stmb-mini-side-range');
            const sceneRow=root.querySelector('#stmb-mini-side-scene-row');
            const sceneInput=root.querySelector('#stmb-mini-side-scene');
            const usesRange=()=>selector.value==='range';
            // A raw range does not need Memory. Require an explicit source
            // choice where the previous default depended on stored Scenes.
            selector.value=preferRange||requestedRange||!roles.memory?'range':'';
            let pickedIndex=null,pickedScene=null;
            rangeInput.value=requestedRange?requestedRange.join('-'):chat.length?'0-'+(chat.length-1):'';
            const readRange=()=>{
                const match=rangeInput.value.trim().match(/^(\d+)\s*-\s*(\d+)$/u);
                if(!match)return null;
                const [start,end]=match.slice(1).map(Number);
                return Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&start<=end&&end<chat.length?[start,end]:null;
            };
            selection = () => ({
                raw: usesRange(),
                sourceIndex: sceneInput.value,
                scene:selector.value==='scene'?pickedScene:null,
                range: usesRange()?readRange():null,
                presetIds: checkedSidePrompts(root),
            });
            const valid=()=>{
                const {raw,sourceIndex,range,presetIds}=selection();
                return getStmbChatKey()===getStmbChatKey(ref)&&presetIds.length>0&&
                    (raw?!!range:selector.value==='scene'&&sceneReady&&sourceIndex!==''&&pickedIndex===sourceIndex&&!!pickedScene);
            };
            const update = () => {
                const raw=usesRange();
                const saved=selector.value==='scene';
                rangeRow.hidden=!raw;
                sceneRow.hidden=!saved;
                if(saved&&sceneReady&&sceneInput.value!==pickedIndex){
                    pickedIndex=sceneInput.value;
                    const row=sceneInput.value!==''?scenes[Number(sceneInput.value)]:null;
                    pickedScene=row?{...row,...(row.ids?{fingerprint:fingerprintSlothChat(chat,row.ids,fingerprintOptions)}:{})}:null;
                }
                setSidePromptConfirmationAvailable(button,valid());
                if(saved&&sceneController&&!sceneReady&&!sceneLoading){
                    sceneInput.disabled=true;
                    sceneInput.innerHTML='<option value="">'+html(t('Preparing','STMemoryBooks_SlothMiniPreparing'))+'</option>';
                    sceneLoading=readScenes().then(rows=>{
                        if(sceneController.signal.aborted||signal?.aborted)return;
                        scenes=rows;sceneReady=true;
                        sceneInput.innerHTML=rows.length?savedOptions():'<option value="">'+html(t('No new visible messages need collection.','STMemoryBooks_SlothNoSource'))+'</option>';
                        sceneInput.disabled=!rows.length;
                        update();
                    }).catch(error=>{
                        if(!sceneController.signal.aborted&&!signal?.aborted){
                            sceneInput.innerHTML='<option value="">'+html(error.message)+'</option>';
                            setSidePromptConfirmationAvailable(button,valid());
                        }
                    });
                }
            };
            root.addEventListener('input', update);
            root.addEventListener('change',update);
            update();
            return valid;
        };
        let approved;
        try{
            approved=await showSlothSideForm({markup,confirmLabel:t('Run','STMemoryBooks_Run'),bind,signal});
        }finally{sceneController?.abort();}
        if(!approved)return {saved:false};
        signal?.throwIfAborted();
        assertSlothSideRunRoles(ref,roles);
        const {raw,range,scene:picked,presetIds}=selection();
        const ids=range?Array.from({length:range[1]-range[0]+1},(_,i)=>range[0]+i).filter(id=>typeof chat[id]?.mes==='string'&&chat[id].mes.trim()):null;
        const scene=raw?(ids?.length?{entry:{content:''},ids,fingerprint:fingerprintSlothChat(chat,ids,fingerprintOptions)}:null):picked;
        if (!scene) throw new Error(t('The reviewed selection changed.','STMemoryBooks_Runtime_TheReviewedSelectionChanged'));
        const verifyOrigin = () => {
            signal?.throwIfAborted();
            if(getMemoryBooksMode(extension_settings.STMemoryBooks,ref,getStmbChatKey(ref))!=='sloth')
                throw new Error(t('Choose Sloth mode in Memory Books settings first.','STMemoryBooks_ModeSlothRequired'));
            if (scene.ids) assertSlothSideRunSource(ref, roles, scene.ids, scene.fingerprint, fingerprintOptions);
            else assertSlothSideRunRoles(ref, roles);
        };
        const verifySource = async () => {
            if (scene.ids) await readReviewedChat(ref, scene.ids, scene.fingerprint, fingerprintOptions);
            if(!raw){
                const stored = await loadServerWorld(roles.memory, signal);
                if (!Object.values(stored.entries).some(entry => entry.uid === scene.entry.uid &&
                    canonicalSlothWriteSnapshot(entry) === canonicalSlothWriteSnapshot(scene.entry))) throw new Error(t('The source Scene changed during review.','STMemoryBooks_Runtime_TheSourceSceneChangedDuringReview'));
            }
        };
        const profile=collectionProfile(settings,profileIndex,stConnectionProfileId);
        if(!profile)throw new Error(t('Choose an AI profile before starting Sloth collection.','STMemoryBooks_Runtime_ChooseAnAIProfileBeforeStartingSlothCollection'));
        const key=getStmbChatKey(ref);
        const progress=(message,extra={})=>{
            setSlothCollectionProgress(key,message,{kind:'side',...extra});
        };
        progress(t('Preparing','STMemoryBooks_SlothMiniPreparing'));
        try {
            await assertInheritedSlothUndoClear(ref,getSceneMarkers());verifyOrigin();
            if(runnable.some(preset=>presetIds.includes(preset.id)&&preset.destination.create)){
                await reconcileCreatedSlothSideBindings(ref,{duringRun:true});
                runnable=availablePresets();
            }
            if(presetIds.some(id=>!runnable.some(preset=>preset.id===id)))throw slothWriteConflict();
            await verifySource();verifyOrigin();
            await onBackground?.();verifyOrigin();
            return await runReviewedSlothSidePrompts({ ref, roles, source: scene, verifyOrigin, verifySource,signal,onSaveStart,onProgress:progress,standalone:true,
                presets: runnable.filter(preset => presetIds.includes(preset.id)),profile });
        }finally{setSlothCollectionProgress(key,'');}
    } finally {
        collectorBusy = false;
    }
}

function slothOperationProfileName(profile) {
    const connections = extension_settings.connectionManager;
    return profile.stConnectionProfileId
        ? connections?.profiles?.find(candidate => candidate.id === profile.stConnectionProfileId)?.name ??
            t('Missing connection profile', 'STMemoryBooks_MissingConnectionProfile')
        : profile.isBuiltinCurrentST ? t('Current SillyTavern Settings', 'STMemoryBooks_Profile_CurrentST') :
            profile.name || t('Collection AI', 'STMemoryBooks_SlothRunProfile');
}

function renderWorkshopAI(profile) {
    return '<p class="stmb-workshop-note">'+html(t('Workshop AI','STMemoryBooks_SlothWorkshopAIProfile'))+' · '+
        html(slothOperationProfileName(profile))+'</p>';
}

async function confirmSlothSourceRange(messages, signal, { profile, settings, ...options }) {
    const profileName=slothOperationProfileName(profile);
    const preset = getActiveSlothSummaryPreset(settings);
    const promptName = (preset.builtin&&preset.nameKey?t(preset.name,'STMemoryBooks_'+preset.nameKey):preset.name) || (preset.id === 'previous'
        ? t('Previous collection prompt', 'STMemoryBooks_SlothRunPreviousPrompt')
        : t('Default summary prompt', 'STMemoryBooks_SlothRunDefaultPrompt'));
    return showSlothCollectionPreflight(messages, {
        ...options, profileName, promptName, maxResponseTokens:getSlothMaxResponseTokens(settings), show: popup => showCollectionPopup(popup, signal),
    });
}

async function showCollectionPopup(popup, signal) {
    signal?.throwIfAborted();
    const close = () => { void popup.completeCancelled(); };
    signal?.addEventListener('abort', close, { once: true });
    try {
        const result = await popup.show();
        signal?.throwIfAborted();
        return result;
    } finally {
        signal?.removeEventListener('abort', close);
    }
}

function startSlothProgressNotice(message){
    const notice=toastr.info(message,'STMemoryBooks',
        {timeOut:0,extendedTimeOut:0,tapToDismiss:false,hideDuration:0,closeDuration:0,preventDuplicates:false});
    return ()=>{if(notice){notice.stop?.(true,true);toastr.clear(notice,{force:true});notice.stop?.(true,true);}};
}
function startSlothTranslationNotice(){
    return startSlothProgressNotice(t('Translating…','STMemoryBooks_SlothTranslationInProgress'));
}

// The confirmed input popup has already closed. Leave the optional Workshop
// menu available, with a single operation-local toast/status for this stage.
// Never open a waiting modal; the caller presents the existing result review.
async function runWorkshopModelTask({ref,kind,signal,onBackground,verifyOrigin=()=>{}},task,phase='analyze'){
    signal?.throwIfAborted();verifyOrigin();
    const report=await onBackground?.();
    signal?.throwIfAborted();verifyOrigin();
    const key=getStmbChatKey(ref);
    const message=phase==='draft'
        ? t('Writing memory drafts…','STMemoryBooks_Workshop_Drafting')
        : t('Analyzing memories…','STMemoryBooks_Workshop_Analyzing');
    const finish=typeof report==='function'?()=>{}:startSlothProgressNotice(message);
    try{
        if(typeof report==='function')report(message);
        setSlothCollectionProgress(key,message,{kind});
        const onPhase=typeof report==='function'?(label,key)=>report(label?t(label,key):message):undefined;
        return await task(onPhase);
    }finally{
        finish();
        setSlothCollectionProgress(key,'');
    }
}
function showSlothTranslationPreviewNotice(editable=false){
    toastr.info(editable?t('You can edit this translation. Changed paragraphs are translated back when saving.',
        'STMemoryBooks_Workshop_EditTranslationNotice'):
        t('The translation is for review only. The original text is used when saving.',
        'STMemoryBooks_SlothTranslationPreviewNotice'),'STMemoryBooks');
}

// Translation shares the existing Side Prompt translation AI choice; the
// inherited profile remains the collection profile, not the Workshop override.
const workshopStoredLookups=new WeakMap();
async function loadWorkshopStoredLookup(ref,cache,loadedBooks=[],bookNames=null){
    const settings=extension_settings.STMemoryBooks,legacy=extension_settings['simple-lorebook'];
    if(!legacy&&!globalThis.__slbLoreManagerActive)return null;
    const names=[...new Set((bookNames??(loadedBooks.length?loadedBooks.map(item=>item.name):['nexus','memory'].map(role=>getNexusRoleResolutionForChatRef(role,ref,settings).name).concat(getSlothSideDestination(settings,SLOTH_NPC_RECORDS_ID,ref).book))).filter(Boolean))];
    const scope=JSON.stringify(names);
    if(cache&&workshopStoredLookups.get(cache)?.scope===scope)return workshopStoredLookups.get(cache).pending;
    const pending=(async()=>{
        const books=await Promise.all(names.map(async name=>{
            const snapshot=await readManagerTranslationBook(name,(url,options)=>fetch(url,options),getRequestHeaders());
            if(!snapshot&&!legacy?.translations)return null;
            const book=loadedBooks.find(item=>item.name===name)?.original??worldInfoCache.get(name)??await loadServerWorld(name).catch(()=>null);
            return {name,book,snapshot};
        }));
        return createWorkshopStoredLookup(books.filter(Boolean),legacy);
    })().catch(()=>null);
    if(cache)workshopStoredLookups.set(cache,{scope,pending});
    return pending;
}
function mountCollectionTranslation(root,session,status,signal,isClosed,onError,t,workshopText){
    const title=root.querySelector('.stmb-collection-heading');
    if(!title||root.querySelector('[data-collection-translate-all]'))return;
    const doc=root.ownerDocument;
    let heading=title.closest('.stmb-collection-review-heading');
    if(!heading){
        heading=doc.createElement('div');
        heading.className='stmb-collection-review-heading';
        title.before(heading);
        heading.append(title);
    }
    const button=doc.createElement('button');
    button.type='button';
    button.className='menu_button whitespacenowrap stmb-workshop-translate-button';
    button.dataset.collectionTranslateAll='';
    status.setAttribute('role','status');
    status.hidden=true;
    title.after(button);
    heading.after(status);
    const update=show=>{
        button.textContent=show?t('View original','STMemoryBooks_Workshop_ViewStoredOriginal'):
            t('Translate all','STMemoryBooks_SlothRunTranslateAll');
        button.setAttribute('aria-pressed',String(show));
    };
    update(false);
    button.addEventListener('click',async()=>{
        if(button.disabled||isClosed()||signal?.aborted)return;
        button.disabled=true;
        button.setAttribute('aria-busy','true');
        status.hidden=true;
        if(button.getAttribute('aria-pressed')!=='true')button.textContent=workshopText('Translating','Translating…');
        try{
            const show=await session.togglePage();
            if(isClosed()||signal?.aborted)return;
            update(show);
            if(show&&session.partial){
                status.textContent=workshopText('PartialPreview','Some items could not be translated and are shown in the original language. Only the originals will be saved.');
                status.hidden=false;
            }
        }catch(error){
            if(!isClosed()&&!signal?.aborted){
                update(false);
                onError(error,'translation');
            }
        }finally{
            button.removeAttribute('aria-busy');
            button.disabled=false;
        }
    });
}

async function showWorkshopPopup(popup,{ref=getCurrentStmbChatRef(),verifyOrigin=()=>{},signal,translationCache,storedBookNames,storedBooks,prepare,translationSources}={}){
    const key=getStmbChatKey(ref);
    const verify=()=>{if(getStmbChatKey()!==key)throw slothWriteConflict();verifyOrigin();};
    const locale=getCurrentLocale(),workshop=!!popup.dlg.querySelector('.stmb-workshop-dialog');
    const collectionRoot=popup.dlg.querySelector('.stmb-collection-result');
    const proposal=!!collectionRoot||workshop&&!!popup.dlg.querySelector('.stmb-sloth-side-draft,.stmb-npc-adopt-list,.stmb-merge-choice,.stmb-workshop-batch-review,.stmb-retcon-review,[data-health-review-plan],[data-workshop-split-proposal],[data-key-review],[data-held-review]');
    const translationProfile=()=>{
        verify();
        const settings=extension_settings.STMemoryBooks;
        const choice=resolveSlothProfileChoice(settings,getSlothProfileChoice(settings,getSceneMarkers()));
        const collection=choice.stConnectionProfileId?{stConnectionProfileId:choice.stConnectionProfileId}:settings.profiles?.[choice.profileIndex];
        const profile=resolveSlothTranslationProfile(settings,collection);
        if(!profile)throw new Error(t('Missing connection profile','STMemoryBooks_MissingConnectionProfile'));
        return {profile,settings};
    };
    const translationError=(error,phase)=>{
        if(typeof slothDebug!=='undefined')slothDebug.error('translation.failed',error,{operation:phase==='reverse'?'reverse':'translation'});
        const tooLarge=['STMB_SLOTH_INPUT_BUDGET','STMB_SLOTH_TRANSLATION_OUTPUT_BUDGET','PROVIDER_TRUNCATION','PROVIDER_TRUNCATION_FLAG'].includes(error?.code);
        const invalid=['STMB_SLOTH_TRANSLATION_INVALID','STMB_SLOTH_MALFORMED_JSON'].includes(error?.code);
        const message=error?.code==='STMB_SLOTH_TRANSLATION_AMBIGUOUS_EDIT'?
            t('Identical translated paragraphs cannot be matched safely. Please edit the original for this change.','STMemoryBooks_Workshop_AmbiguousEdit'):
            phase==='reverse'?t('Could not translate the edits back. Nothing was saved; your edits remain open.','STMemoryBooks_Workshop_ReverseFailed'):
            tooLarge?t('The translation exceeds the selected model or response limit. Choose a larger-context translation AI or increase Max Response Length.','STMemoryBooks_SlothDraftTranslationTooLarge'):
            invalid?t('The translation response is incomplete or invalid. The original text is unchanged.','STMemoryBooks_SlothDraftTranslationInvalid'):
            t('The model request failed. Check the connection profile.','STMemoryBooks_SlothProviderRequestFailed');
        if(proposal){translationStatus.textContent=message;translationStatus.hidden=false;}
        else toastr.warning(message,'STMemoryBooks');
    };
    const translationStatus=proposal?document.createElement('small'):null;
    let showProposalProgress;
    const collectionReview=!!collectionRoot;
    const renderMarkdown=(workshop||collectionReview)?createSlothHealthMarkdownRenderer(showdown.Converter,(value,options)=>DOMPurify.sanitize(value,{
        ...options,ALLOW_DATA_ATTR:false,ALLOW_ARIA_ATTR:false,FORBID_ATTR:[...options.FORBID_ATTR,'id','class','name'],
        FORBID_TAGS:[...options.FORBID_TAGS,'img','video','audio','source','picture','svg','math'],
    })):undefined;
    const originalToggle=workshop&&!proposal?document.createElement('label'):null;
    const originalCheck=originalToggle?document.createElement('input'):null;
    if(originalToggle){
        originalToggle.className='checkbox_label stmb-workshop-stored-original';originalToggle.hidden=true;
        originalCheck.type='checkbox';
        const caption=document.createElement('span');caption.textContent=t('View original','STMemoryBooks_Workshop_ViewStoredOriginal');
        originalToggle.append(originalCheck,caption);
    }
    const session=createSlothWorkshopTranslationSession({
        onStoredAvailability:available=>{if(originalToggle)originalToggle.hidden=!available;},
        signal,locale,proposal,cache:translationCache,verifyOrigin:verify,renderMarkdown,
        onStart:startSlothTranslationNotice,onPreview:showSlothTranslationPreviewNotice,
        onReverseStart:()=>startSlothProgressNotice(t('Translating edited paragraphs back…','STMemoryBooks_Workshop_ReverseProgress')),
        labels:{translate:t('Translate','STMemoryBooks_SlothHealthViewTranslation'),
            original:t('Original','STMemoryBooks_SlothHealthViewOriginal'),
            edit:t('Edit','STMemoryBooks_Edit'),done:t('Done editing','STMemoryBooks_Workshop_EditDone'),
            discard:t('Discard translation edits','STMemoryBooks_Workshop_DiscardTranslationEdits')},
        request:(sources,requestSignal,onTranslated)=>{
            showProposalProgress?.();
            return translateSlothWorkshopDrafts({
                sources,locale,...translationProfile(),signal:requestSignal,verifyOrigin:verify,onTranslated,allowPartial:proposal});
        },
        reverseRequest:workshop?(tasks,requestSignal)=>translateSlothWorkshopEdits({
            tasks,...translationProfile(),signal:requestSignal,verifyOrigin:verify}):undefined,
        onError:translationError,
    });
    const originalClose=popup.onClosing,originalOpen=popup.onOpen;
    const preparation=prepare?new AbortController():null;
    let ready=!prepare,closed=false,storedReady;
    if(workshop)popup.onClosing=async self=>{
        if(self.result===POPUP_RESULT.AFFIRMATIVE&&!ready)return false;
        if(self.result!==POPUP_RESULT.AFFIRMATIVE)preparation?.abort();
        if(self.result===POPUP_RESULT.AFFIRMATIVE&&session.hasDirty()){
            if(session.reverseBusy)return false;
            const ok=popup.dlg.querySelector('.popup-button-ok'),wasDisabled=ok?.disabled;
            if(ok)ok.disabled=true;
            try{
                await session.flush();
                if(self.result!==POPUP_RESULT.AFFIRMATIVE||!popup.dlg.open||popup.dlg.hasAttribute('closing'))return false;
            }catch(error){
                if(popup.dlg.open&&!popup.dlg.hasAttribute('closing')&&!signal?.aborted)translationError(error,'reverse');
                return false;
            }finally{if(ok)ok.disabled=!!wasDisabled;}
        }else if(self.result!==POPUP_RESULT.AFFIRMATIVE&&session.reverseBusy)session.abort();
        return originalClose?await originalClose.call(popup,self):true;
    };
    const mount=()=>{
        if(workshop){
            const status=document.querySelector('dialog[open][data-stmb-workshop-view] [data-stmb-workshop-status]');
            if(status&&!status.hidden)status.textContent=workshopText('AwaitReview','Waiting for your selection or confirmation.');
        }
        if(originalToggle){
            const container=popup.dlg.querySelector('.stmb-workshop-dialog');
            const heading=container.querySelector('.stmb-workshop-heading');
            if(heading)heading.append(originalToggle);else container.prepend(originalToggle);
        }
        session.mount(popup.dlg);
        if(proposal&&popup.dlg.querySelector('[data-stmb-workshop-translate]')){
            if(collectionRoot){
                mountCollectionTranslation(collectionRoot,session,translationStatus,signal,()=>closed,translationError,t,workshopText);
                return;
            }
            const button=document.createElement('button');
            button.type='button';button.className='stmb-sloth-info';
            button.innerHTML='<i class="fa-solid fa-language" aria-hidden="true"></i>';
            button.dataset.workshopTranslateAll='';
            const label=text=>{button.title=text;button.setAttribute('aria-label',text);};
            const update=show=>{
                label(show?t('View original','STMemoryBooks_Workshop_ViewStoredOriginal'):workshopText('TranslateProposals','Translate proposals'));
                button.setAttribute('aria-pressed',String(show));
                button.classList.toggle('active',show);
            };
            update(false);
            translationStatus.setAttribute('role','status');translationStatus.hidden=true;
            const heading=popup.dlg.querySelector('.stmb-workshop-heading');
            const progress=document.createElement('span'),icon=button.firstElementChild;
            progress.className='stmb-workshop-translation-progress';
            progress.setAttribute('role','status');
            progress.hidden=true;
            if(heading){heading.append(progress,button);heading.after(translationStatus);}
            else popup.dlg.querySelector('.stmb-workshop-dialog').prepend(progress,button,translationStatus);
            showProposalProgress=()=>{
                if(!progress.hidden||closed)return;
                progress.hidden=false;
                progress.textContent=workshopText('Translating','Translating…');
                heading?.classList.add('stmb-workshop-translating');
                icon.className='fa-solid fa-spinner fa-spin fa-fw';
                button.setAttribute('aria-busy','true');
                label(progress.textContent);
            };
            button.addEventListener('click',async()=>{
                if(button.disabled||closed)return;
                button.disabled=true;translationStatus.hidden=true;
                try{
                    // Show the initial lookup immediately. Later cached switches
                    // bypass both this branch and the actual request callback.
                    if(!storedReady){
                        showProposalProgress();
                        storedReady=loadWorkshopStoredLookup(ref,translationCache,storedBooks,storedBookNames);
                        const lookup=await storedReady;
                        if(closed||signal?.aborted)return;
                        session.setStoredLookup(lookup);
                    }
                    const showing=await session.togglePage(translationSources??popup.stmbProposalSources);
                    if(closed)return;
                    update(showing);
                    if(showing){
                        translationStatus.textContent=session.partial?
                            workshopText('PartialPreview','Some items could not be translated and are shown in the original language. Only the originals will be saved.'):
                            t('The translation is for review only. The original text is used when saving.','STMemoryBooks_SlothTranslationPreviewNotice');
                        translationStatus.hidden=false;
                    }
                }catch(error){
                    update(false);
                    if(!closed&&!signal?.aborted)translationError(error,'translation');
                }finally{
                    if(!progress.hidden){
                        progress.hidden=true;
                        progress.textContent='';
                        heading?.classList.remove('stmb-workshop-translating');
                        icon.className='fa-solid fa-language';
                        button.removeAttribute('aria-busy');
                    }
                    button.disabled=false;
                }
            });
        }
    };
    let requested=false;
    const loadTranslations=()=>{
        if(requested||!originalCheck||!popup.dlg.querySelector('[data-stmb-workshop-translate]'))return;
        requested=true;
        void loadWorkshopStoredLookup(ref,translationCache,storedBooks,storedBookNames).then(lookup=>{
            if(closed||signal?.aborted||!lookup)return;
            try{verify();session.setStoredLookup(lookup);}catch{}
        });
    };
    popup.stmbWorkshopTranslationMount=root=>{session.mount(root);loadTranslations();};
    try{
        if(originalCheck)originalCheck.addEventListener('change',()=>session.setShowStored(!originalCheck.checked));
        if(prepare)popup.dlg.querySelector('.popup-button-ok').disabled=true;
        else mount();
        popup.onOpen=self=>{
            originalOpen?.call(popup,self);
            if(closed||signal?.aborted||!popup.dlg.open)return;
            if(!prepare){loadTranslations();return;}
            void (async()=>{
                try{
                    if(!await prepare(popup,preparation.signal))return;
                    preparation.signal.throwIfAborted();verify();
                    if(closed||!popup.dlg.open)return;
                    ready=true;mount();loadTranslations();
                }catch(error){
                    if(!closed&&!preparation.signal.aborted&&!signal?.aborted&&popup.dlg.open){
                        const status=popup.dlg.querySelector('[data-stmb-workshop-preparing]');
                        if(status)status.textContent=error.message;
                        else toastr.warning(error.message,'STMemoryBooks');
                    }
                }
            })();
        };
        return await showCollectionPopup(popup,signal);
    }
    finally{closed=true;preparation?.abort();popup.onOpen=originalOpen;popup.onClosing=originalClose;delete popup.stmbWorkshopTranslationMount;delete popup.stmbProposalSources;session.dispose();}
}

async function loadServerWorld(name, signal) {
    // Never trust stale worldInfoCache for optimistic locking or read-back.
    const response=await fetch('/api/worldinfo/get',{
        method:'POST',headers:getRequestHeaders(),body:JSON.stringify({name}),signal});
    if(!response.ok)throw new Error(t('Could not read lorebook “{{name}}” from SillyTavern (HTTP {{status}}).',
        'STMemoryBooks_SlothLorebookReadFailed').replace('{{status}}',String(response.status)).replace('{{name}}',()=>name));
    const book=await response.json();
    if(!book?.entries || typeof book.entries!=='object')throw new Error('World Info returned invalid data for '+name);
    return book;
}

async function withBothWriteLanes(names,task) {
    const ordered=[...new Set(names)].sort((a,b)=>a.localeCompare(b));
    const visit=i=>i===ordered.length?task():
        withStmbWriteLane({type:'lorebook',name:ordered[i]},()=>visit(i+1));
    return await visit(0);
}

async function readStoredSlothChat(ref,{allowMissing=false}={}) {
    const response = await fetch('/api/chats/get', {
        method: 'POST', headers: getRequestHeaders(), cache:'no-cache',
        body: stringify({ avatar_url: ref.avatarUrl, file_name: ref.fileName }),
    });
    if (!response.ok) throw new Error(t('The original chat could not be read from SillyTavern.','STMemoryBooks_Runtime_TheOriginalChatCouldNotBeReadFromSillyTavern'));
    const stored = await response.json();
    if(allowMissing&&Array.isArray(stored)&&!stored.length)return null;
    if (!Array.isArray(stored) || !stored[0]?.chat_metadata) throw new Error(t('The saved chat could not be verified.','STMemoryBooks_Runtime_TheSavedChatCouldNotBeVerified'));
    // SillyTavern fills missing default swipe fields when rendering older
    // messages, without immediately persisting them. Compare the same defaults
    // for the currently loaded chat. Never replace an existing swipe or copy
    // mutable values from the live message to the saved snapshot.
    const key=getStmbChatKey(ref);
    if(key&&key===getStmbChatKey()){
        for(let id=0;id<stored.length-1;id++){
            const message=stored[id+1],live=chat[id];
            if(!message||!live||message.is_user||message.extra?.isSmallSys)continue;
            if(message.swipes===undefined&&Array.isArray(live.swipes))message.swipes=[message.mes??''];
            if(message.swipe_id===undefined&&live.swipe_id===0)message.swipe_id=0;
            if(message.swipe_info===undefined&&Array.isArray(message.swipes)&&Array.isArray(live.swipe_info)){
                message.swipe_info=message.swipes.map(()=>({send_date:message.send_date,
                    gen_started:message.gen_started,gen_finished:message.gen_finished,extra:{}}));
            }
        }
    }
    return stored;
}

// Host saveMetadata()/Hide save the entire loaded chat, not just a header
// patch. Check ALL persisted turns immediately before such a write, including
// already collected/hidden turns and alternate swipes, not only source IDs.
function canonicalSlothWriteSnapshot(value) {
    return JSON.stringify(value,(_key,item)=>item&&typeof item==='object'&&!Array.isArray(item)
        ?Object.fromEntries(Object.keys(item).sort().map(key=>[key,item[key]])):item);
}

function slothWriteConflict() {
    return Object.assign(new Error(t('The saved chat changed outside this tab. Reload the original chat before saving.',
        'STMemoryBooks_SlothExternalChatConflict')),{code:'STMB_SLOTH_EXTERNAL_CHAT_CONFLICT'});
}

async function assertInheritedSlothUndoClear(ref,markers) {
    const owner=getInheritedSlothUndoOrigin(markers?.slothUndoPending,ref);
    if(!owner)return;
    const settings=extension_settings.STMemoryBooks,key=getStmbChatKey(ref);
    if(usesSlothBranchBooks(settings,ref,key)&&
        ['nexus','memory'].every(role=>getNexusRoleResolutionForChatRef(role,ref,settings).state==='ready'))return;
    const stored=await readStoredSlothChat(owner,{allowMissing:true});
    if(hasLocalSlothUndoPending(stored?.[0].chat_metadata.STMemoryBooks,owner)){
        throw new Error(t('Finish the interrupted undo in Memory Workshop first.','STMemoryBooks_SlothUndoPending'));
    }
}

async function readCurrentSlothChatForWrite(ref,{checkInheritedUndo=true,onStoredSourceConflict}={}) {
    const key=getStmbChatKey(ref);
    if(!key||getStmbChatKey()!==key) throw slothWriteConflict();
    const snapshot=canonicalSlothWriteSnapshot(chat);
    const stored=await readStoredSlothChat(ref);
    if(checkInheritedUndo)await assertInheritedSlothUndoClear(ref,stored[0].chat_metadata.STMemoryBooks);
    if(getStmbChatKey()!==key||canonicalSlothWriteSnapshot(chat)!==snapshot)throw slothWriteConflict();
    if(canonicalSlothWriteSnapshot(stored.slice(1))!==snapshot){
        onStoredSourceConflict?.();
        throw slothWriteConflict();
    }
    return stored;
}

function normalizeSlothWriteMarkers(value) {
    const result={...(value||{})};
    // Reading getSceneMarkers() initializes these two optional null fields.
    for(const key of ['sceneStart','sceneEnd']) if(result[key]==null) delete result[key];
    return result;
}

async function patchVerifiedSlothMetadata(ref,patcher,options) {
    // The async patcher runs under patchStmbMetadataForChatRef's existing
    // chat write lane. Never save the stale loaded chat to "preserve" a draft.
    return await patchStmbMetadataForChatRef(ref,async markers=>{
        const stored=await readCurrentSlothChatForWrite(ref,options);
        const persisted=stored[0].chat_metadata.STMemoryBooks;
        if(canonicalSlothWriteSnapshot(normalizeSlothWriteMarkers(markers))!==
            canonicalSlothWriteSnapshot(normalizeSlothWriteMarkers(persisted))) throw slothWriteConflict();
        const next=await patcher(markers,stored[0].chat_metadata);
        if(next&&Object.hasOwn(next,'slothCollectionDraft')){const clean={...next};delete clean.slothCollectionDraft;return clean;}
        return next;
    });
}

async function readReviewedChat(ref, sourceIds, fingerprint, fingerprintOptions, hiddenRanges=[]) {
    const stored = fingerprintOptions?.requireCurrentChat
        ?await readCurrentSlothChatForWrite(ref):await readStoredSlothChat(ref);
    if (fingerprintSlothChat(stored.slice(1), sourceIds, fingerprintOptions) !== fingerprint) {
        throw new Error(t('The saved chat differs from the reviewed messages. Reload it before collecting again.','STMemoryBooks_Runtime_TheSavedChatDiffersFromTheReviewedMessagesReloadItBeforeCollectingAgain'));
    }
    for (const [start,end] of hiddenRanges) for (let id=start;id<=end;id++) {
        if (stored[id+1]?.is_system !== true) throw new Error(t('The approved Hide range did not persist.','STMemoryBooks_Runtime_TheApprovedHideRangeDidNotPersist'));
    }
    fingerprintOptions?.verifyStored?.(stored);
    return stored[0].chat_metadata.STMemoryBooks?.slothCollection;
}

// Review copies live outside lorebook entries, prompts and collection coverage.
// Retain only the proposed prose and addressing information, never the AI envelope.
function appendNexusHolds(markers,held,ref,roles,undoId,unbound=false){
    const items=[...(markers.slothNexusHolds??[])],chatKey=getStmbChatKey(ref);
    const key=({chatKey,nexus,memory,reason,uid,kind,title,content,keywords})=>JSON.stringify([chatKey,nexus,memory,reason,uid,kind,title,content,keywords]);
    const seen=new Set(items.map(key));
    for(const proposal of held){
        const item={...proposal,chatKey,nexus:unbound?'':roles.nexus,memory:unbound?'':roles.memory,undoId};
        if(unbound)item.unbound=true;
        const signature=key(item);
        if(!seen.has(signature)){items.push(item);seen.add(signature);}
    }
    return {...markers,slothNexusHolds:items};
}
async function patchNexusHolds(ref,patch){
    let expected;
    await patchVerifiedSlothMetadata(ref,markers=>{
        const next=patch(markers);
        expected=next.slothNexusHolds??[];
        return next;
    });
    const stored=await readCurrentSlothChatForWrite(ref);
    if(canonicalSlothWriteSnapshot(stored[0].chat_metadata.STMemoryBooks?.slothNexusHolds??[])!==canonicalSlothWriteSnapshot(expected))
        throw slothWriteConflict();
}
// Message numbers can be reused after a prefix deletion outside the loaded tab.
// Use the last covered message as a cheap witness. Hide changes visibility only.
function slothReceiptAnchor(messages,id,hash) {
    const m=messages[id];
    if(typeof m?.mes!=='string')return null;
    return hash(JSON.stringify([m.name,m.mes,m.is_user,false,m.send_date,m.swipe_id??null]));
}

function slothReceiptMismatch(receipt,messages,journal,hash) {
    const ranges=receipt?.savedRanges;
    if(!Array.isArray(ranges)||!ranges.length)return false;
    const last=ranges.at(-1)?.[1];
    if(!Number.isSafeInteger(last)||last<0)return false;
    if(last>=messages.length)return true;
    if(receipt.sourceAnchor?.id===last&&typeof receipt.sourceAnchor.digest==='string')
        return slothReceiptAnchor(messages,last,hash)!==receipt.sourceAnchor.digest;
    // Older versions stored source hashes only in the local undo journal.
    if(!receipt.undoTransactionId||journal?.phase!=='ready'||journal.id!==receipt.undoTransactionId||
        journal.chatKey!==receipt.chatKey||journal.roles?.memory!==receipt.books?.memory||
        journal.roles?.nexus!==receipt.books?.nexus||!Array.isArray(journal.source))return false;
    return journal.source.some(item=>Array.isArray(item)&&Number.isSafeInteger(item[0])&&
        typeof item[1]==='string'&&/^[a-f0-9]{64}$/.test(item[1])&&
        ranges.some(pair=>pair?.[0]<=item[0]&&pair[1]>=item[0])&&
        slothReceiptAnchor(messages,item[0],hash)!==item[1]);
}

async function checkSlothReceiptSource(ref) {
    const key=getStmbChatKey(ref),markers=getSceneMarkers(),receipt=markers?.slothCollection;
    const existing=getSlothSourceConflict(markers,key);
    if(existing||!receipt||receipt.chatKey!==key||!receipt.books?.memory||!receipt.books?.nexus)return existing;
    let history;
    if(!receipt.sourceAnchor&&receipt.undoTransactionId){
        try{history=(await readUndoHistory(ref)).journal;}catch{/* Local history may be unavailable on another device. */}
    }
    if(getStmbChatKey()!==key||getSceneMarkers()?.slothCollection!==receipt)throw slothWriteConflict();
    if(!slothReceiptMismatch(receipt,chat,history,sha256))return getSlothSourceConflict(getSceneMarkers(),key);
    const conflict={version:1,chatKey:key,books:{...receipt.books},from:0,reason:'delete'};
    await patchVerifiedSlothMetadata(ref,live=>{
        if(getStmbChatKey()!==key||stringify(live.slothCollection)!==stringify(receipt)||
            getSlothSourceConflict(live,key)||!slothReceiptMismatch(receipt,chat,history,sha256))throw slothWriteConflict();
        return {...live,slothSourceConflict:conflict};
    });
    invalidateSlothAutomaticProgress();
    return conflict;
}

async function updateCollectedLedger(prior, events, ref, roleNames, sourceIds, fingerprint, autoWindow, fingerprintOptions, sourceThrough, undoId='', freshPair=false, held=[], openRanges=[]) {
    const allRanges=[...(prior.savedRanges||[])];
    for(const event of events)for(const range of event.collectedRanges??event.segments)allRanges.push([...range]);
    const savedRanges=[];
    for(const pair of allRanges.filter(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(Number.isSafeInteger)&&
        pair[0]>=0&&pair[1]>=pair[0]).sort((a,b)=>a[0]-b[0]||a[1]-b[1])) {
        const last=savedRanges.at(-1);
        if(last&&pair[0]<=last[1]+1)last[1]=Math.max(last[1],pair[1]);
        else savedRanges.push([...pair]);
    }
    const receipt={chatKey:getStmbChatKey(ref),savedRanges,
        books:{nexus:roleNames.nexus,memory:roleNames.memory}};
    if(prior.openRanges?.length||openRanges.length){
        const accepted=events.flatMap(event=>event.collectedRanges??event.segments);
        const unresolved=nextSlothReceiptOpenRanges(prior,accepted,openRanges,chat.length);
        if(unresolved.length)receipt.openRanges=unresolved;
    }
    const priorThrough=Number.isSafeInteger(prior.sourceThrough)?prior.sourceThrough:-1;
    const through=Math.max(Number.isSafeInteger(sourceThrough)?sourceThrough:-1,priorThrough);
    const anchorId=savedRanges.at(-1)?.[1];
    if(Number.isSafeInteger(anchorId)&&anchorId<chat.length){
        const digest=slothReceiptAnchor(chat,anchorId,sha256);
        if(digest)receipt.sourceAnchor={id:anchorId,digest};
    }
    if(through>=0)receipt.sourceThrough=through;
    if(undoId)receipt.undoTransactionId=undoId;
    const previous = await readReviewedChat(ref, sourceIds, fingerprint, fingerprintOptions);
    let expectedHolds;
    await patchVerifiedSlothMetadata(ref, markers => {
        assertOrigin(ref, roleNames, sourceIds, fingerprint, fingerprintOptions);
        if (stringify(markers.slothCollection) !== stringify(previous)) {
            throw new Error(t('The saved collection receipt changed during review.','STMemoryBooks_Runtime_TheSavedCollectionReceiptChangedDuringReview'));
        }
        const next={...markers,slothCollection:receipt};
        // A newly created pair may reuse a name deleted from another chat or
        // character. Its new receipt must not be mistaken for the old one.
        if(freshPair){
            const deletionEpoch=extension_settings.STMemoryBooks?.slothDeletionLedger?.serial;
            if(Number.isSafeInteger(deletionEpoch)&&deletionEpoch>0)next.slothDeletionEpoch=deletionEpoch;
        }
        if(freshPair&&next.slothLegacyCoverage){
            const legacy={...next.slothLegacyCoverage};delete legacy[legacyPairKey(roleNames)];
            next.slothLegacyCoverage=legacy;
        }
        // After a successful partial collection, leave the unread tail eligible
        // for the next automatic interval. Failed attempts keep their throttle.
        if (autoWindow && stringify(markers.slothAutomatic)===stringify(autoWindow.attempt)) {
            next.slothAutomatic={...autoWindow.attempt,through:autoWindow.through};
        }
        if(!held.length)return next;
        const prepared=appendNexusHolds(next,held,ref,roleNames,undoId);
        expectedHolds=prepared.slothNexusHolds;
        return prepared;
    });
    const verification=held.length?{...fingerprintOptions,verifyStored:stored=>{
        fingerprintOptions?.verifyStored?.(stored);
        if(canonicalSlothWriteSnapshot(stored[0].chat_metadata.STMemoryBooks.slothNexusHolds)!==canonicalSlothWriteSnapshot(expectedHolds))
            throw slothWriteConflict();
    }}:fingerprintOptions;
    if (stringify(await readReviewedChat(ref, sourceIds, fingerprint, verification)) !== stringify(receipt)) {
        throw new Error(t('The collection receipt did not persist in the original chat.','STMemoryBooks_Runtime_TheCollectionReceiptDidNotPersistInTheOriginalChat'));
    }
}

function assertSlothBookRoles(ref, roles, allowUndo=false) {
    if(!allowUndo&&hasLocalSlothUndoPending(getSceneMarkers(),ref))throw new Error(t('Finish the interrupted undo in Memory Workshop first.','STMemoryBooks_SlothUndoPending'));
    if (getStmbChatKey()!==getStmbChatKey(ref)) {
        throw new Error(t('Return to the original chat before updating the lorebook.','STMemoryBooks_Runtime_ReturnToTheOriginalChatBeforeUpdatingTheLorebook'));
    }
    for (const role of ['nexus','memory']) {
        const now=getNexusRoleResolutionForChatRef(role,ref,extension_settings.STMemoryBooks);
        if (now.state!=='ready'||now.name!==roles[role]||confirmedSlothDeletions.has(roles[role])) {
            throw new Error(t('Nexus / Memory role assignment changed. No changes saved.','STMemoryBooks_Runtime_NexusMemoryRoleAssignmentChangedNoChangesSaved'));
        }
    }
}

export function getSlothCollectionBoundary(ref=getCurrentStmbChatRef()) {
    return manualSlothBoundary(getSceneMarkers(),ref);
}

// This is a future source filter, not a collection receipt.
export async function setSlothCollectionBoundary(start, expectedRef=getCurrentStmbChatRef()) {
    if(collectorBusy||isSlothRoleSyncPending())throw new Error(t('A Sloth operation is already in progress.','STMemoryBooks_Runtime_ASlothOperationIsAlreadyInProgress'));
    const ref=structuredClone(expectedRef),key=getStmbChatKey(ref),settings=extension_settings.STMemoryBooks;
    if(ref.type!=='character'||!ref.fileName||getStmbChatKey()!==key||getMemoryBooksMode(settings,ref,key)!=='sloth')
        throw new Error(t('Choose Sloth mode in Memory Books settings first.','STMemoryBooks_ModeSlothRequired'));
    if(hasLocalSlothUndoPending(getSceneMarkers(),ref))throw new Error(t('Finish the interrupted undo in Memory Workshop first.','STMemoryBooks_SlothUndoPending'));
    if(start!==null&&(!Number.isSafeInteger(start)||start<0||!chat.length||start>chat.length))throw new Error(t('Invalid collection start.','STMemoryBooks_Runtime_InvalidCollectionStart'));
    const current=getSceneMarkers()?.slothManualBoundary??null;
    // The original command may set the last existing message as its
    // checkpoint. Anchor the next (not yet existing) message to its predecessor.
    const anchor=start===null?null:Math.min(start,chat.length-1);
    const next=start===null?null:{version:1,chatKey:key,start,anchor,
        fingerprint:fingerprintSlothReviewedRanges(chat,[[anchor,anchor]])};
    collectorBusy=true;
    try {
        await waitForProgressChatSave(ref);
        const conflict=next?await checkSlothReceiptSource(ref):null;
        if(conflict?.reason==='delete'){
            await saveSlothBoundaryAfterDeletion(ref,conflict,current,next);
        }else await patchVerifiedSlothMetadata(ref,markers=>{
            if(getStmbChatKey()!==key||getMemoryBooksMode(extension_settings.STMemoryBooks,ref,key)!=='sloth'||
                stringify(markers.slothManualBoundary??null)!==stringify(current))throw slothWriteConflict();
            if(next&&getSlothSourceConflict(markers,key))throw Object.assign(new Error(t('After deleting messages, set the collection start again. For edits, review the source ranges in Memory Workshop.','STMemoryBooks_SlothSourceConflict')),{code:'STMB_SLOTH_SOURCE_CONFLICT'});
            if(next&&(start>chat.length||fingerprintSlothReviewedRanges(chat,[[anchor,anchor]])!==next.fingerprint))throw slothWriteConflict();
            const updated={...markers};
            if(next)updated.slothManualBoundary=next;
            else delete updated.slothManualBoundary;
            // Reset the attempt throttle only; keep all genuine receipts.
            delete updated.slothAutomatic;
            return updated;
        });
        const stored=await readStoredSlothChat(ref);
        if((next&&getSlothSourceConflict(stored[0].chat_metadata.STMemoryBooks,key))||
            stringify(stored[0].chat_metadata.STMemoryBooks?.slothManualBoundary??null)!==stringify(next))
            throw new Error(t('The collection start did not persist.','STMemoryBooks_Runtime_TheCollectionStartDidNotPersist'));
        invalidateSlothAutomaticProgress();
        return {saved:true};
    } finally {collectorBusy=false;}
}

// A selected start is a filter, never evidence that earlier turns were collected.
// Reconcile only this chat's invalid source links, using the same guarded writes
// as Workshop. Keep the conflict until the new start and receipt save together.
async function saveSlothBoundaryAfterDeletion(ref,conflict,current,next) {
    const key=next.chatKey,roles=conflict.books;
    if(!roles?.memory||!roles?.nexus||roles.memory===roles.nexus)throw slothWriteConflict();
    const snapshot=canonicalSlothWriteSnapshot(chat);
    const original=canonicalSlothWriteSnapshot(normalizeSlothWriteMarkers(getSceneMarkers()));
    const verify=()=>{
        assertSlothBookRoles(ref,roles);
        assertSideRenameReady(ref);
        const live=getSceneMarkers();
        if(getStmbChatKey()!==key||getMemoryBooksMode(extension_settings.STMemoryBooks,ref,key)!=='sloth'||
            canonicalSlothWriteSnapshot(chat)!==snapshot||
            canonicalSlothWriteSnapshot(normalizeSlothWriteMarkers(live))!==original||
            stringify(getSlothSourceConflict(live,key))!==stringify(conflict)||
            stringify(live.slothManualBoundary??null)!==stringify(current)||
            !manualSlothBoundary({slothManualBoundary:next},ref)?.valid)throw slothWriteConflict();
    };
    verify();
    const memory=await loadServerWorld(roles.memory);
    await readCurrentSlothChatForWrite(ref);
    verify();
    assertReviewedCache(roles.memory,memory);
    const ids=[ref.fileName,ref.chatId].filter(Boolean).map(String);
    const proof=verifiedSlothDeletionRebase(conflict,chat,sha256);
    const repair=stageSlothSourceRepair(memory,ids,conflict.from,proof,sha256);
    const previous=getSlothLegacyCoverage(getSceneMarkers(),key,roles);
    let review=null;
    if(previous?.ranges?.length&&previous.ranges.every(pair=>pair[1]<conflict.from)){
        assertSlothLegacyCoverage(previous);
        review=previous;
    }
    if(repair.changed.length){
        await commitSlothNexusMigration({name:roles.memory,original:memory,staged:repair.staged},{
            loadFresh:loadServerWorld,save:(name,book)=>saveWorldInfo(name,book,true),
            withLock:(name,task)=>withStmbWriteLane({type:'lorebook',name},task),verifyOrigin:verify,
            verifyBeforeWrite:assertReviewedCache,resetCache:(name,book)=>worldInfoCache.set(name,structuredClone(book)),
            operation:'Source range repair',
        });
    }
    await patchVerifiedSlothMetadata(ref,markers=>{
        verify();
        if(canonicalSlothWriteSnapshot(normalizeSlothWriteMarkers(markers))!==original)throw slothWriteConflict();
        const result=repairSlothSourceMarkers(markers,conflict,roles,review,proof,sha256,repair.verifiedRanges);
        result.slothManualBoundary=next;
        return result;
    });
    if(repair.changed.length)try{await Promise.resolve(reloadEditor(roles.memory));}catch{}
}

export async function reviewSlothLegacyCoverage() {
    if (collectorBusy) throw new Error(t('A Sloth operation is already in progress.','STMemoryBooks_Runtime_ASlothOperationIsAlreadyInProgress'));
    collectorBusy = true;
    try {
        const settings = extension_settings.STMemoryBooks;
        const ref = structuredClone(getCurrentStmbChatRef());
        const roles = { nexus:getNexusRoleResolutionForChatRef('nexus', ref, settings).name,
            memory:getNexusRoleResolutionForChatRef('memory', ref, settings).name };
        const chatKey = getStmbChatKey(ref);
        const pair = legacyPairKey(roles);
        assertSlothBookRoles(ref, roles);
        assertSideRenameReady(ref);
        const memory=await loadServerWorld(roles.memory);
        assertSlothBookRoles(ref,roles);
        const memoryDigest=digestSlothSnapshot(memory);
        const conflict=await checkSlothReceiptSource(ref);
        assertSlothBookRoles(ref,roles);
        if(conflict&&(conflict.books?.nexus!==roles.nexus||conflict.books?.memory!==roles.memory))
            throw new Error(t('Return to the original lorebook pair before reviewing source ranges.','STMemoryBooks_SlothSourcePairChanged'));
        const chatIds=[String(ref.fileName||''),String(ref.chatId||'')].filter(Boolean);
        // An explicit range review can retain the original receipt after a
        // swipe back. Never use text similarity or an index alone as proof.
        const history=conflict?slothConflictRanges({markers:getSceneMarkers(),chatKey,roles,chat,
            bookRanges:readSlothBookCoverage(memory,chatIds)}):null;
        if(conflict?.reason==='edit'&&getSceneMarkers()?.slothCollection?.undoTransactionId){
            let journal;
            try{
                const handle=await readUndoHistory(ref);
                if(handle.journal?.phase==='ready'){
                    validateSlothUndoOrigin(handle.journal,{chatKey,roles,markers:getSceneMarkers(),chat,editMode:'verify'},sha256);
                    journal=handle.journal;
                }
            }catch{/* Missing or changed evidence goes through explicit range review below. */}
            if(journal){
                const popup=markStmbPopup(new Popup('<p>'+html(t('The original messages match the last collection again. Keep the saved memories and ranges and clear the warning?','STMemoryBooks_SlothSourceMatched'))+'</p>',POPUP_TYPE.CONFIRM,'',{
                    okButton:t('Confirm','STMemoryBooks_Confirm'),cancelButton:t('Cancel','STMemoryBooks_Cancel')}));
                if(await popup.show()!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
                try{
                    const books=new Map();
                    for(const {name} of journal.books){
                        const book=await loadServerWorld(name);
                        assertReviewedCache(name,book);
                        books.set(name,book);
                    }
                    stageSlothUndoBooks(journal,books,sha256);
                }catch{ journal=null; } // Later book changes require manual range review.
            }
            if(journal){
                await patchVerifiedSlothMetadata(ref,markers=>{
                    assertSlothBookRoles(ref,roles);
                    if(stringify(getSlothSourceConflict(markers,chatKey))!==stringify(conflict))throw slothWriteConflict();
                    validateSlothUndoOrigin(journal,{chatKey,roles,markers,chat,editMode:'verify'},sha256);
                    const next={...markers};
                    delete next.slothSourceConflict;
                    return next;
                });
                invalidateSlothAutomaticProgress();
                return {saved:true};
            }
        }
        const affected=conflict?Object.values(memory.entries).filter(entry=>chatIds.includes(String(entry.STMB_chatId||''))&&
            sourceReferenceRanges(entry).some(([,end])=>end>=conflict.from)):[];
        const untracked=[...new Map([...listSlothUntrackedScenes(memory,ref,chat.length),...affected].map(entry=>[entry.uid,entry])).values()];
        const previous = getSlothLegacyCoverage(getSceneMarkers(), chatKey, roles);
        const reviewSnapshot=conflict?canonicalSlothWriteSnapshot(chat):null;
        const title = t('Register ranges to skip', 'STMemoryBooks_SlothLegacyCoverage');
        const instructions = t('Enter only message ranges already covered by the selected Memory book. Use chat message numbers, for example 0-18, 22-25. Leave blank to clear these ranges.', 'STMemoryBooks_SlothLegacyCoverageInstructions');
        let review;
        const popup = markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-workshop-compact">'+workshopHeader(title,'list-check')+
            (history?'<p>'+html(t('Unchanged ranges {{ok}} / Review {{check}}','STMemoryBooks_SlothConflictRanges')
                .replace('{{ok}}',readableSegments(history.confirmed)||t('None','STMemoryBooks_None'))
                .replace('{{check}}',readableSegments(history.review)||'#'+history.from))+'</p>':'')+
            (conflict?'<p class="stmb-sloth-warning">'+html(t('Some saved source indices are no longer reliable. Review affected memory text, Nexus and Side Prompts yourself. Enter only ranges you can verify in the current chat. Saving removes invalid index associations, not memory text.','STMemoryBooks_SlothSourceRepairHelp'))+'</p><label class="checkbox_label"><input type="checkbox" id="stmb-source-repair-ack">'+html(t('I reviewed the affected memories and want to repair their source ranges.','STMemoryBooks_SlothSourceRepairAck'))+'</label>':'')+
            '<label for="stmb-legacy-coverage-ranges">' + html(instructions) +
            '</label><input id="stmb-legacy-coverage-ranges" class="text_pole" type="text">' +
            '<div class="stmb-legacy-coverage-preview" role="status"></div>' +
            '<details><summary>'+html(t('Compare existing Scenes without verified source ranges','STMemoryBooks_SlothLegacyCompare'))+
            ' ('+untracked.length+')</summary><p>'+html(t('Choose a saved Scene to read its text and find exact quoted phrases in this chat. Matches are clues, not proof of a complete range. Only the ranges you enter below are marked reviewed.',
                'STMemoryBooks_SlothLegacyCompareHelp'))+'</p><select class="text_pole" data-stmb-legacy-scene aria-label="'+
            html(t('Existing Scene','STMemoryBooks_SlothLegacyScene'))+'"><option value="">'+html(t('Choose a Scene','STMemoryBooks_SlothLegacyChooseScene'))+
            '</option></select><textarea class="text_pole" data-stmb-legacy-body readonly hidden style="width:100%;min-height:160px"></textarea>'+
            '<div data-stmb-legacy-evidence role="status"></div></details>'+'</div>', POPUP_TYPE.CONFIRM, '', {
            wide:true,allowVerticalScrolling:true,
            okButton:t('Save', 'STMemoryBooks_Save'), cancelButton:t('Cancel', 'STMemoryBooks_Cancel'),
            onClosing:({ result }) => result !== POPUP_RESULT.AFFIRMATIVE || Boolean(review)&&
                (!conflict||popup.dlg.querySelector('#stmb-source-repair-ack')?.checked===true),
        }));
        const selector=popup.dlg.querySelector('[data-stmb-legacy-scene]');
        const body=popup.dlg.querySelector('[data-stmb-legacy-body]');
        const evidence=popup.dlg.querySelector('[data-stmb-legacy-evidence]');
        for(const [i,entry] of untracked.entries()){
            const option=document.createElement('option');
            option.value=String(i);option.textContent=entry.comment+' · UID '+entry.uid;
            selector.append(option);
        }
        selector.addEventListener('change',()=>{
            body.hidden=true;body.value='';evidence.replaceChildren();
            if(!selector.value||getStmbChatKey()!==chatKey)return;
            const selected=untracked[Number(selector.value)];
            if(!selected)return;
            body.hidden=false;body.value=selected.content;
            const hits=findSlothLegacyEvidence(selected.content,chat);
            const heading=document.createElement('p');
            heading.textContent=hits.length?t('Matching original phrases (message IDs)','STMemoryBooks_SlothLegacyEvidence'):
                t('No exact quoted phrases found. Compare the saved Scene and original chat manually.','STMemoryBooks_SlothLegacyNoEvidence');
            evidence.append(heading);
            for(const hit of hits){
                const line=document.createElement('div');
                line.textContent='#'+hit.id+' · '+hit.name+' · '+hit.quote;
                evidence.append(line);
            }
        });
        const input = popup.dlg.querySelector('#stmb-legacy-coverage-ranges');
        const preview = popup.dlg.querySelector('.stmb-legacy-coverage-preview');
        let retainReviewed=!conflict;
        if(conflict&&Array.isArray(previous?.ranges)&&previous.ranges.every(pair=>Array.isArray(pair)&&pair[1]<conflict.from)){
            try{assertSlothLegacyCoverage(previous);retainReviewed=true;}catch{/* Require a fresh review. */}
        }
        input.value = retainReviewed&&Array.isArray(previous?.ranges)?readableSegments(previous.ranges):'';
        const updatePreview = () => {
            review = null;
            preview.replaceChildren();
            try {
                const entered = input.value.trim();
                const ranges = entered ? parseReviewedSegments(entered, Array.from(chat.keys())) : [];
                const fingerprint = fingerprintSlothReviewedRanges(chat, ranges);
                for (const [start, end] of ranges) {
                    for (const id of new Set([start, end])) {
                        const line = document.createElement('div');
                        line.textContent = '#' + id + ' · ' + chat[id].name + ' · ' + chat[id].mes.trim().slice(0, 140);
                        preview.append(line);
                    }
                }
                review = { version:1, chatKey, ranges, fingerprint };
            } catch (error) { preview.textContent = error.message; }
        };
        input.addEventListener('input', updatePreview);
        updatePreview();
        if (await popup.show() !== POPUP_RESULT.AFFIRMATIVE || !review ||
            (conflict&&!popup.dlg.querySelector('#stmb-source-repair-ack')?.checked)) return { saved:false };
        const next = review.ranges.length ? review : null;
        const verify = () => {
            assertSlothBookRoles(ref, roles);
            assertSideRenameReady(ref);
            assertSlothLegacyCoverage(next);
            if(conflict&&(canonicalSlothWriteSnapshot(chat)!==reviewSnapshot||
                stringify(getSlothSourceConflict(getSceneMarkers(),chatKey))!==stringify(conflict)))throw slothWriteConflict();
        };
        const readStored = async () => {
            const stored = await readStoredSlothChat(ref);
            assertSlothLegacyCoverage(next, stored.slice(1));
            return getSlothLegacyCoverage(stored[0].chat_metadata.STMemoryBooks, chatKey, roles);
        };
        verify();
        if (stringify(await readStored()) !== stringify(previous)) throw new Error(t('The saved reviewed ranges changed. Reload the chat.','STMemoryBooks_Runtime_TheSavedReviewedRangesChangedReloadTheChat'));
        if (!conflict&&stringify(previous) === stringify(next)) return { saved:false };
        const latestMemory=await loadServerWorld(roles.memory);
        if(stringify(digestSlothSnapshot(latestMemory))!==stringify(memoryDigest))
            throw new Error(t('Memory changed while you were reviewing ranges. Reopen the review before saving.',
                'STMemoryBooks_SlothLegacyMemoryChanged'));
        assertReviewedCache(roles.memory,memory);
        if(conflict){
            await readCurrentSlothChatForWrite(ref);verify();
            // Only a single exact deletion with an unchanged surviving
            // prefix can rebase existing numeric associations. Otherwise
            // keep the conservative invalidation path.
            const proof=verifiedSlothDeletionRebase(conflict,chat,sha256);
            const repair=stageSlothSourceRepair(latestMemory,chatIds,conflict.from,proof,sha256);
            if(repair.changed.length){
                await commitSlothNexusMigration({name:roles.memory,original:latestMemory,staged:repair.staged},{
                    loadFresh:loadServerWorld,save:(name,book)=>saveWorldInfo(name,book,true),
                    withLock:(name,task)=>withStmbWriteLane({type:'lorebook',name},task),verifyOrigin:verify,
                    verifyBeforeWrite:assertReviewedCache,resetCache:(name,book)=>worldInfoCache.set(name,structuredClone(book)),
                    operation:'Source range repair',
                });
            }
            await patchVerifiedSlothMetadata(ref,markers=>{
                verify();
                const result=repairSlothSourceMarkers(markers,conflict,roles,next,proof,sha256,repair.verifiedRanges);
                if(result.slothManualBoundary&&!manualSlothBoundary(result,ref)?.valid)delete result.slothManualBoundary;
                return result;
            });
            const stored=await readStoredSlothChat(ref);
            if(getSlothSourceConflict(stored[0].chat_metadata.STMemoryBooks,chatKey)||
                stringify(getSlothLegacyCoverage(stored[0].chat_metadata.STMemoryBooks,chatKey,roles))!==stringify(next))
                throw new Error(t('The repaired coverage could not be verified.','STMemoryBooks_Runtime_TheRepairedCoverageCouldNotBeVerified'));
            invalidateSlothAutomaticProgress();
            try{await Promise.resolve(reloadEditor(roles.memory));}catch{}
            toastr.success(repair.changed.length?t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks'):t('Saved','STMemoryBooks_SlothStatsSaved'),'STMemoryBooks');
            return {saved:true};
        }
        await patchVerifiedSlothMetadata(ref, markers => {
            verify();
            if (stringify(getSlothLegacyCoverage(markers, chatKey, roles)) !== stringify(previous))
                throw new Error(t('The reviewed ranges changed while saving.','STMemoryBooks_Runtime_TheReviewedRangesChangedWhileSaving'));
            const coverage = { ...markers.slothLegacyCoverage };
            if (next) coverage[pair] = next;
            else delete coverage[pair];
            return { ...markers, slothLegacyCoverage:coverage };
        });
        if (stringify(await readStored()) !== stringify(next)) throw new Error(t('The reviewed ranges did not persist.','STMemoryBooks_Runtime_TheReviewedRangesDidNotPersist'));
        invalidateSlothAutomaticProgress();
        toastr.success(t('Saved','STMemoryBooks_SlothStatsSaved'),'STMemoryBooks');
        return { saved:true };
    } finally { collectorBusy = false; }
}

export async function showSlothNexusHealth(){
    if(collectorBusy)throw new Error(t('A Sloth operation is already in progress.','STMemoryBooks_Runtime_ASlothOperationIsAlreadyInProgress'));
    collectorBusy=true;
    const controller=new AbortController();
    const signal=controller.signal;
    try{
        const settings=extension_settings.STMemoryBooks,ref=structuredClone(getCurrentStmbChatRef());
        const roles={nexus:getNexusRoleResolutionForChatRef('nexus',ref,settings).name,
            memory:getNexusRoleResolutionForChatRef('memory',ref,settings).name};
        const verify=()=>{signal.throwIfAborted();assertSlothBookRoles(ref,roles);assertSideRenameReady(ref);};
        verify();
        const tr=(key,fallback)=>t(fallback,'STMemoryBooks_SlothHealth'+key);
        const workshopChatKey=getStmbChatKey();
        const root=document.createElement('div');
        root.className='stmb-sloth-review stmb-workshop-dialog stmb-nexus-health';
        const heading='<header class="stmb-health-heading"><h3><i class="fa-solid fa-chart-pie" aria-hidden="true"></i> '+html(tr('Title','Memory overview'))+'</h3></header>';
        root.innerHTML=heading+'<p role="status">'+html(t('Preparing','STMemoryBooks_SlothMiniPreparing'))+'</p>';
        const popup=markStmbPopup(new Popup(root,POPUP_TYPE.TEXT,'',{wide:false,large:false,allowVerticalScrolling:true,
            customButtons:[{text:t('Analyze and organize memories','STMemoryBooks_SlothHealthReviewTitle'),result:2}],
            onOpen:()=>{if(!signal.aborted&&popup.dlg.open)void hydrate().catch(error=>{
                if(!signal.aborted&&popup.dlg.open)root.innerHTML=heading+'<p role="alert">'+html(error.message)+'</p>';
            });},
            onClosing:()=>{controller.abort();return true;},
        }));
        popup.dlg.classList.add('stmb-nexus-health-popup');
        async function hydrate(){
        const [book,memory]=await Promise.all([loadServerWorld(roles.nexus,signal),loadServerWorld(roles.memory,signal).catch(()=>null)]);
        verify();
        const report=await inspectSlothNexusHealth(book,getTokenCountAsync,{signal});
        const scenes=readSlothWorkshopScenes(memory);
        const memoryCounts=memory?await inspectSlothNexusHealth(memory,getTokenCountAsync,{signal}):null;
        verify();
        const labels={core:tr('Core','Core Memory'),continuity:tr('Continuity','Continuity'),lt:tr('LT','Anchor'),npc:'NPC',
            mixed:tr('Mixed','Mixed roles'),other:tr('Other','Other'),protected:tr('Protected','Protected')};
        const num=n=>Number(n).toLocaleString();
        const amount=(n,missing=0)=>n===0&&missing?'—':'~ '+num(n);
        const unknown=n=>n?'<small class="stmb-health-unknown">'+html(tr('Unknown','Uncounted: '))+num(n)+'</small>':'';
        const value=(n,missing)=>'<span class="stmb-health-value">'+html(amount(n,missing))+unknown(missing)+'</span>';
        const recent=scenes?recentSlothWorkshopScenes(scenes):[];
        const scenePreview=recent.map((entry,i)=>
            '<details class="stmb-health-section" data-health-scene="'+i+'"><summary>'+html(entry.comment)+'</summary>'+
            '<div class="stmb-health-text stmb-health-scene-body">'+html(entry.content)+'</div></details>').join('');
        const units=t('Tokens','STMemoryBooks_Tokens');
        const stored=tr('Total','Stored'),always=tr('Always','Always-on');
        const headerRow=label=>'<div class="stmb-health-row stmb-health-labels"><span>'+html(label)+
            '</span><span>'+html(stored)+'</span><span>'+html(always)+'</span></div>';
        const tokenRow=(label,counts)=>'<div class="stmb-health-row"><span>'+html(label)+'</span>'+
            (counts?value(counts.total,counts.uncounted)+value(counts.alwaysOn,counts.alwaysOnUncounted):
                '<span class="stmb-health-value">—</span><span class="stmb-health-value">—</span>')+'</div>';
        const groupRows=SLOTH_HEALTH_ROLES.filter(role=>report.groups[role].entries>0).map(role=>{
            const group=report.groups[role];
            return '<div class="stmb-health-row"><span class="stmb-health-role">'+html(labels[role])+
                ' <small aria-label="'+html(tr('Entries','Entries')+': '+num(group.entries))+'">('+num(group.entries)+')</small></span>'+
                value(group.tokens,group.uncounted)+value(group.alwaysOnTokens,group.alwaysOnUncounted)+'</div>';
        }).join('');
        const chooser=(attribute,label,placeholder)=>'<select class="text_pole" '+attribute+' aria-label="'+html(label)+
            '"><option value="">'+html(placeholder)+'</option></select>';
        if(!popup.dlg.open)return;
        root.innerHTML=heading+
            '<div class="stmb-health-stats stmb-health-breakdown">'+headerRow(units)+
                tokenRow('Nexus',report)+tokenRow('Memory',memoryCounts)+'</div>'+
            (scenes?'<div class="stmb-health-scene-count"><span>'+html(tr('TotalScenes','Total Scenes'))+' <strong>'+num(scenes.total)+'</strong></span>'+
                '<span>'+html(tr('AlwaysOnScenes','Always-on Scenes'))+' <strong>'+num(scenes.alwaysOn.length)+'</strong></span></div>':
                '<small class="stmb-health-help">'+html(tr('ScenesUnavailable','Memory Scene counts are unavailable.'))+'</small>')+
            '<details class="stmb-health-section stmb-health-disclosure" data-health-entries><summary>'+html(tr('Inspect','Inspect entries by size'))+
            ' <span>('+num(report.rows.length)+')</span></summary>'+chooser('data-health-entry',tr('Inspect','Inspect entries by size'),tr('Choose','Choose an entry'))+
            '<label class="checkbox_label stmb-workshop-stored-original" data-health-reader-controls hidden><input type="checkbox" data-health-original><span>'+html(t('View original','STMemoryBooks_Workshop_ViewStoredOriginal'))+'</span></label>'+
            '<div class="stmb-health-text stmb-health-markdown" data-health-body hidden></div></details>'+
            (scenePreview?'<details class="stmb-health-section stmb-health-disclosure" data-health-scenes><summary>'+html(tr('RecentScenes','Recent always-on Scenes'))+
                ' <span>('+num(recent.length)+')</span></summary><div class="stmb-health-scenes"><label class="checkbox_label stmb-workshop-stored-original" data-health-scene-controls hidden><input type="checkbox" data-health-scene-original><span>'+html(t('View original','STMemoryBooks_Workshop_ViewStoredOriginal'))+'</span></label>'+scenePreview+'</div></details>':'')+
            '<details class="stmb-health-section stmb-health-disclosure" data-health-details><summary>'+html(t('Details','STMemoryBooks_SlothRetconDetails'))+'</summary>'+
            '<div class="stmb-health-details-content"><p class="stmb-health-book">'+html(roles.nexus+' + '+roles.memory)+'</p>'+
            '<p class="stmb-health-help">'+html(tr('Help','Read-only snapshot of stored body text, estimated with the current tokenizer. Always-on flags are not proof of actual injection. Nothing is deleted or reclassified.'))+'</p>'+
            '<div class="stmb-health-breakdown">'+headerRow(tr('Role','Role'))+groupRows+'</div>'+
            '<details class="stmb-health-section" data-health-repeats><summary>'+html(tr('Duplicates','Identical paragraphs'))+
            ' <span>('+num(report.duplicates.length)+')</span></summary><p class="stmb-health-help">'+
            html(tr('RepeatHelp','Literal repeated paragraphs are review clues, not proof of redundant meaning.'))+'</p>'+
            (report.duplicates.length?chooser('data-health-repeat',tr('Duplicates','Identical paragraphs'),tr('Choose','Choose an entry'))+
                '<div class="stmb-health-text stmb-health-markdown" data-health-repeat-body hidden></div>':'')+'</details></div></details>';
        // Reuse the exact WorldInfoInfo file lookup. Read one book only after
        // an entry is selected; render the original immediately, never wait
        // for translation before showing the popup or the selected body.
        const legacySettings=extension_settings['simple-lorebook'];
        const translations=createSlothHealthTranslationSession(roles.nexus,
            (url,options)=>fetch(url,options),getRequestHeaders(),legacySettings,
            Boolean(legacySettings||globalThis.__slbLoreManagerActive));
        const renderMarkdown=createSlothHealthMarkdownRenderer(showdown.Converter,(value,options)=>DOMPurify.sanitize(value,options));
        const sceneSection=popup.dlg.querySelector('[data-health-scenes]');
        if(sceneSection){
            const controls=sceneSection.querySelector('[data-health-scene-controls]'),check=controls.querySelector('[data-health-scene-original]');
            let loaded=false,sceneLookup=null;
            const paint=()=>{
                let available=false;
                for(const detail of sceneSection.querySelectorAll('[data-health-scene]')){
                    const entry=recent[Number(detail.dataset.healthScene)],row={uid:entry.uid,title:entry.comment,body:entry.content};
                    const title=sceneLookup?.(row.title),body=sceneLookup?.(row.body);
                    available||=!!(title||body);
                    detail.querySelector('summary').textContent=(!check.checked&&title)||row.title;
                    if(detail.open)renderMarkdown(detail.querySelector('.stmb-health-scene-body'),(!check.checked&&body)||row.body);
                }
                controls.hidden=!available;
            };
            check.addEventListener('change',paint);
            for(const detail of sceneSection.querySelectorAll('[data-health-scene]'))detail.addEventListener('toggle',()=>{if(detail.open)paint();});
            sceneSection.addEventListener('toggle',async()=>{
                if(!sceneSection.open||loaded)return;
                loaded=true;
                if(legacySettings||globalThis.__slbLoreManagerActive){
                    const snapshot=await readManagerTranslationBook(roles.memory,(url,options)=>fetch(url,options),getRequestHeaders());
                    sceneLookup=createWorkshopStoredLookup([{name:roles.memory,book:memory,snapshot}],legacySettings);
                }
                if(popup.dlg.open&&workshopChatKey===getStmbChatKey())paint();
            });
        }
        const mountList=(detailsSelector,selectSelector,bodySelector,items,labelFor,textFor,readEntry=false)=>{
            const details=popup.dlg.querySelector(detailsSelector),select=details?.querySelector(selectSelector);
            if(!select)return;
            const body=details.querySelector(bodySelector);
            const controls=readEntry?details.querySelector('[data-health-reader-controls]'):null;
            const switchButton=controls?.querySelector('[data-health-original]');
            let populated=false,selection=0,current=null,showOriginal=false,lastRendered=null,translatedLabelsApplied=false;
            const render=(text)=>{
                body.hidden=false;
                if(text===lastRendered)return;
                renderMarkdown(body,text);
                lastRendered=text;
                body.scrollTop=0;
            };
            const updateReader=()=>{
                if(!current)return;
                const translated=translations.body(current);
                if(controls)controls.hidden=!(translated||translations.title(current));
                if(switchButton)switchButton.checked=showOriginal;
                render(!showOriginal&&translated?translated:textFor(current));
            };
            if(switchButton)switchButton.addEventListener('change',()=>{
                showOriginal=switchButton.checked;
                for(const option of select.options){
                    if(option.value==='')continue;
                    const row=items[Number(option.value)];if(row)option.textContent=labelFor(row,showOriginal);
                }
                updateReader();
            });
            details.addEventListener('toggle',()=>{
                if(!details.open||populated)return;
                const options=document.createDocumentFragment();
                for(const [i,item] of items.entries()){
                    const option=document.createElement('option');
                    option.value=String(i);option.textContent=labelFor(item);options.append(option);
                }
                select.append(options);populated=true;
            });
            select.addEventListener('change',async()=>{
                const ticket=++selection;
                current=select.value===''?null:items[Number(select.value)];
                if(!current){
                    body.replaceChildren();body.hidden=true;lastRendered=null;
                    if(controls)controls.hidden=true;
                    return;
                }
                if(!readEntry){render(textFor(current));return;}
                updateReader();
                await translations.load();
                if(!popup.dlg.open||ticket!==selection)return;
                if(!translatedLabelsApplied){
                    translatedLabelsApplied=true;
                    // Update existing option labels in place once; do not rebuild
                    // the select or hash every body. Source token counts stay put.
                    for(const option of select.options){
                        if(option.value==='')continue;
                        const row=items[Number(option.value)];
                        if(!row)continue;
                        const label=labelFor(row,showOriginal);
                        if(option.textContent!==label)option.textContent=label;
                    }
                }else{
                    const label=labelFor(current,showOriginal);
                    if(select.selectedOptions[0]?.textContent!==label&&select.selectedOptions[0])
                        select.selectedOptions[0].textContent=label;
                }
                updateReader();
            });
        };
        mountList('[data-health-entries]','[data-health-entry]','[data-health-body]',report.rows,
            (row,original=false)=>slothDisplayAnchorTitle((!original&&translations.title(row))||row.title||'UID '+row.uid,labels.lt)+' · '+labels[row.role]+' · '+(row.tokens===null?'—':amount(row.tokens)),row=>row.body,true);
        mountList('[data-health-repeats]','[data-health-repeat]','[data-health-repeat-body]',report.duplicates,
            item=>item.entries.map(e=>slothDisplayAnchorTitle(e.title||'UID '+e.uid,labels.lt)).join(' · '),item=>item.text);
        }
        if(await popup.show()===2&&workshopChatKey===getStmbChatKey())return 'analyze';
        return {saved:false};
    }finally{controller.abort();collectorBusy=false;}
}

export async function applySlothNexusRecallSettings({onNotice}={}){
    if(collectorBusy)throw new Error(t('A Sloth operation is already in progress.','STMemoryBooks_Runtime_ASlothOperationIsAlreadyInProgress'));
    collectorBusy=true;
    const translationCache=createSlothWorkshopTranslationCache();
    try{
        const settings=extension_settings.STMemoryBooks,ref=structuredClone(getCurrentStmbChatRef());
        const roles={nexus:getNexusRoleResolutionForChatRef('nexus',ref,settings).name,memory:getNexusRoleResolutionForChatRef('memory',ref,settings).name};
        const npc=getSlothSideDestination(settings,SLOTH_NPC_RECORDS_ID,ref).book,storyKey=slothSideStoryKey(ref,roles);
        const verifyOrigin=()=>{
            assertSlothBookRoles(ref,roles);assertSideRenameReady(ref);
            if(getSlothSideDestination(extension_settings.STMemoryBooks,SLOTH_NPC_RECORDS_ID,ref).book!==npc)throw slothWriteConflict();
        };
        verifyOrigin();
        const specs=[{role:'nexus',name:roles.nexus},{role:'memory',name:roles.memory},...(npc&&npc!==roles.nexus&&npc!==roles.memory?[{role:'npc',name:npc}]:[])];
        const originals=await Promise.all(specs.map(async spec=>({...spec,original:await loadServerWorld(spec.name)})));
        verifyOrigin();
        const rows=workshopRecallRows(originals,storyKey);
        const tr=(key,fallback)=>workshopText(key,fallback);
        const field=(kind,label,allowed,opts={})=>renderWorkshopRecallField(kind,label,allowed,t,html,{iconOnly:true,...opts});
        const full=['preserve',...SLOTH_RECALL_CHOICES.map(([value])=>value)];
        const bulkModes=workshopBulkRecallModes(rows);
        const bulkField=(kind,label,allowed=full)=>field(kind,label,allowed,{currentModes:bulkModes[kind]});
        const bulk=renderWorkshopRecallBook({role:'nexus',name:roles.nexus,bulk:true,
            body:bulkField('core',t('Core Memory','STMemoryBooks_SlothCoreRecall'),full)+
            bulkField('continuity',t('Current Continuity','STMemoryBooks_SlothContinuityRecall'),full)+
            bulkField('lt',t('Anchor','STMemoryBooks_SlothLTRecall'),full)+
            bulkField('npc',t('NPC','STMemoryBooks_SlothNPCRecall')+' (Nexus)',full)},html)+
            renderWorkshopRecallBook({role:'memory',name:roles.memory,bulk:true,
                body:bulkField('older',t('Older Scenes','STMemoryBooks_SlothOlderScenes'),['preserve','vector','keyword'])+
                '<p class="stmb-workshop-recall-default">'+html(tr('RecallRecent','Latest three Scenes default to always-on; manual choices take priority.'))+'</p>'},html)+
            (specs.some(spec=>spec.role==='npc')?renderWorkshopRecallBook({role:'npc',name:npc,bulk:true,
                body:bulkField('npcBook',t('NPC lorebook','STMemoryBooks_SlothNpcRole'),full)},html):'');
        const groups=originals.map(spec=>({...spec,rows:rows.flatMap((row,i)=>row.book===spec.name?[{
            ...row,kind:'entry-'+i,currentMode:row.current,allowed:row.allowed.length?['preserve',...row.allowed]:[],
        }]:[])}));
        const renderRow=row=>field(row.kind,row.title,row.allowed,{currentMode:row.currentMode,
            needsKeywords:row.needsKeywords,lockedReason:tr('RecallProtected','Protected entry')});
        const rowMarkup=groups.map(group=>renderWorkshopRecallBook({...group,count:group.rows.length,body:'',open:true,paged:true},html)).join('');
        const popup=workshopDialog(workshopHeader(t('Change memory injection','STMemoryBooks_SlothWorkshopRecall'),'sliders')+
            '<p>'+html(tr('RecallHelp','Use an entry icon to change its mode, or check entries and choose a mode above. Selecting the original icon cancels an individual change.'))+'</p>'+

            '<details class="stmb-workshop-recall-bulk-section"><summary>'+html(tr('BulkRecall','Change by role'))+'</summary><div class="stmb-workshop-recall-book-list">'+bulk+'</div></details>'+
            '<h4>'+html(tr('IndividualRecall','Individual lorebook entries'))+'</h4>'+renderWorkshopRecallBulk(t,html)+
            '<small class="stmb-workshop-note" data-recall-missing-keywords hidden></small><div class="stmb-workshop-recall-book-list">'+rowMarkup+'</div>'+
            workshopDetails(tr('RecallDetails','The latest three Scenes default to always-on; manual injection choices take priority. Individual and bulk changes to existing memories persist. Managed Nexus bodies and the latest three Scene titles and Results are read independently of chat injection. Protected and archived entries remain excluded. Icons show configured injection, not actual injection.')),
            tr('ReviewChanges','Review changes'),{wide:true});
        const picker=wireWorkshopRecallPicker(popup.dlg,available=>setSidePromptConfirmationAvailable(popup.dlg.querySelector('.popup-button-ok'),available),{groups,renderRow,t,html});
        const originalLabel=document.createElement('label'),originalCheck=document.createElement('input'),originalCaption=document.createElement('span');
        originalLabel.className='checkbox_label stmb-workshop-stored-original';originalLabel.hidden=true;originalCheck.type='checkbox';
        originalCaption.textContent=t('View original','STMemoryBooks_Workshop_ViewStoredOriginal');originalLabel.append(originalCheck,originalCaption);
        popup.dlg.querySelector('.stmb-workshop-heading').append(originalLabel);
        originalCheck.addEventListener('change',()=>picker.setShowStoredTitles(!originalCheck.checked));
        let readerClosed=false;
        void loadWorkshopStoredLookup(ref,translationCache,originals).then(lookup=>{
            if(readerClosed||!lookup)return;
            try{verifyOrigin();originalLabel.hidden=!picker.setTitleLookup(lookup);}catch{}
        });
        try{if(await showCollectionPopup(popup)!==POPUP_RESULT.AFFIRMATIVE||!picker.hasChanges())return {saved:false};}
        finally{readerClosed=true;}
        const picked=picker.values();
        verifyOrigin();
        const staged=originals.map(s=>({...s,staged:structuredClone(s.original)})),notices=[];
        const current=getNexusRecallModes(settings.moduleSettings);
        const selectedKinds=['core','continuity','lt','npc'].filter(kind=>picked[kind]&&picked[kind]!=='preserve');
        const nexus=staged.find(s=>s.role==='nexus'),memory=staged.find(s=>s.role==='memory'),npcState=staged.find(s=>s.role==='npc');
        if(selectedKinds.length){
            const modes={...current,...Object.fromEntries(selectedKinds.map(kind=>[kind,picked[kind]]))};
            const result=stageNexusRecallSettings(nexus.staged,{...settings.moduleSettings,nexusRecallModes:modes},{selectedKinds});
            nexus.staged=result.staged;
            if(result.skipped.length)notices.push(tr('RecallSkipped','Skipped unsafe or keywordless entries: {{count}}').replace('{{count}}',result.skipped.length));
        }
        if(npcState&&['constant','vector','keyword','disabled'].includes(picked.npcBook)){
            try{npcState.staged=applySlothNpcWorkshopRecall(npcState.staged,storyKey,picked.npcBook,{includeDisabled:true,updateDefault:false});}
            catch{notices.push(t('Review the NPC lorebook connection before changing its injection.','STMemoryBooks_SlothWorkshopRecallNpcBlocked'));}
        }
        if(['vector','keyword'].includes(picked.older)){
            try{
                const result=stageWorkshopBulkSceneRecall(memory.staged,picked.older);
                memory.staged=result.staged;
                if(result.skipped.length)notices.push(tr('RecallSkipped','Skipped unsafe or keywordless entries: {{count}}').replace('{{count}}',result.skipped.length));
            }
            catch{notices.push(t('Cannot change Scene injection safely. Check Scene numbering, archives or missing keywords.','STMemoryBooks_SlothWorkshopRecallMemoryBlocked'));}
        }
        const typedKeywords=picker.keywords();
        const individual=rows.flatMap((row,i)=>picked['entry-'+i]&&picked['entry-'+i]!=='preserve'?[{book:row.book,uid:row.uid,mode:picked['entry-'+i],keywords:typedKeywords.get('entry-'+i)}]:[]);
        if(individual.length){
            const overrides=stageWorkshopRecallEntries(staged.map(state=>({...state,original:state.staged})),storyKey,individual);
            for(const state of overrides.states)staged.find(s=>s.name===state.name).staged=state.staged;
        }
        const changed=staged.filter(state=>canonicalSlothWriteSnapshot(state.original)!==canonicalSlothWriteSnapshot(state.staged));
        const modeIcon=mode=>{const choice=SLOTH_RECALL_CHOICES.find(c=>c[0]===mode);return '<span class="stmb-sloth-recall-icon" data-mode="'+mode+'" title="'+html(t(choice[1],choice[2]))+'" aria-label="'+html(t(choice[1],choice[2]))+'"><i class="'+choice[3]+'" aria-hidden="true"></i></span>';};
        const preview=changed.map(state=>{
            const entries=Object.values(state.staged.entries).filter(entry=>canonicalSlothWriteSnapshot(entry)!==canonicalSlothWriteSnapshot(state.original.entries[entry.uid]));
            const body=entries.map(entry=>'<div class="stmb-workshop-recall-row" data-stmb-workshop-translation-group><div class="stmb-workshop-recall-preview-title"><span data-stmb-workshop-translate>'+html(entry.comment)+'</span></div><div class="stmb-workshop-current-mode">'+
                modeIcon(workshopRecallMode(state.original.entries[entry.uid]))+' <i class="fa-solid fa-arrow-right" aria-hidden="true"></i> '+modeIcon(workshopRecallMode(entry))+'</div>'+ (canonicalSlothWriteSnapshot(state.original.entries[entry.uid].key??[])!==canonicalSlothWriteSnapshot(entry.key??[])?'<p class="stmb-workshop-keyword-preview">'+html(t('Keywords','STMemoryBooks_SlothRecallKeywords'))+' · <span data-stmb-workshop-translate>'+html((entry.key||[]).join(', '))+'</span></p>':'')+'</div>').join('');
            return renderWorkshopRecallBook({role:state.role,name:state.name,count:entries.length,body,open:true},html);
        }).join('');
        const review=workshopDialog(workshopHeader(tr('ReviewChanges','Review changes'),'sliders')+(preview||'<p>'+html(t('No eligible entries need changes.','STMemoryBooks_SlothRecallNoChange'))+'</p>')+notices.map(note=>'<p>'+html(note)+'</p>').join(''),
            changed.length?t('Save','STMemoryBooks_Save'):t('Close','STMemoryBooks_Close'),{wide:true});
        if(await showWorkshopPopup(review,{ref,verifyOrigin,translationCache})!==POPUP_RESULT.AFFIRMATIVE||!changed.length)return {saved:false};
        if((await commitWorkshopBooks(ref,roles,'recall',changed,{verifyOrigin}))?.success===false)return {saved:false,reason:'save-cancelled'};
        for(const state of changed)try{await Promise.resolve(reloadEditor(state.name));}catch{}
        const message=t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks');
        if(!onNotice?.(message))toastr.success(message,'STMemoryBooks');
        return {saved:true,changed:changed.length};
    }finally{translationCache.clear();collectorBusy=false;}
}

async function withSlothRetconScope(options,task){
    if(collectorBusy||isSlothRoleSyncPending())throw new Error(t('A Sloth operation is already in progress.','STMemoryBooks_Runtime_ASlothOperationIsAlreadyInProgress'));
    collectorBusy=true;
    try{
        const {signal}=options,ref=structuredClone(getCurrentStmbChatRef()),key=getStmbChatKey(ref);
        const settings=extension_settings.STMemoryBooks;
        const roles=Object.fromEntries(['nexus','memory'].map(role=>[role,getNexusRoleResolutionForChatRef(role,ref,settings).name]));
        const npc=getSlothSideDestination(settings,SLOTH_NPC_RECORDS_ID,ref).book;
        const storyKey=slothSideStoryKey(ref,roles);
        const specs=[{role:'nexus',name:roles.nexus},{role:'memory',name:roles.memory},...(npc?[{role:'npc',name:npc}]:[])];
        const names=specs.map(spec=>spec.name);
        const verifyOrigin=()=>{
            signal?.throwIfAborted();
            assertSlothBookRoles(ref,roles);assertSideRenameReady(ref);
            const live=extension_settings.STMemoryBooks;
            if(ref.type!=='character'||!ref.fileName||!storyKey||isSlothRoleSyncPending()||
                getMemoryBooksMode(live,ref,key)!=='sloth'||getSlothSideDestination(live,SLOTH_NPC_RECORDS_ID,ref).book!==npc||
                new Set(names).size!==specs.length||hasForeignSlothRetconRole(live,ref.avatarUrl,names)||
                (npc&&(!canBindSlothNpcBook(live,ref,npc,usesSlothBranchBooks(live,ref,key)||hasSlothNpcChatBinding(live,ref,key))||
                    isReservedSlothBranchBook(live,key,npc,usesSlothBranchBooks(live,ref,key))||
                    !getActiveNexusRoleContext(live).linkedBooks.includes(npc))))throw retconError();
        };
        const verifyDisk=async()=>{
            verifyOrigin();
            const disk=(await readNexusSetupSettings()).extensions;
            const pair=getNexusChatRoleOverride(disk?.nexusChatRoleOverrides,ref,key)||getCharacterNexusRoles(disk?.nexusCharacterRoles,ref.avatarUrl);
            if(pair.invalid||pair.nexus!==roles.nexus||pair.memory!==roles.memory||
                getSlothSideDestination(disk,SLOTH_NPC_RECORDS_ID,ref).book!==npc||
                hasForeignSlothRetconRole(disk,ref.avatarUrl,names))throw retconError();
            verifyOrigin();
        };
        const verifyRecovery=async()=>{
            verifyOrigin();
            await assertInheritedSlothUndoClear(ref,getSceneMarkers());
            await verifyDisk();
        };
        const loadScope=async(includeRole=null)=>{
            await verifyRecovery();
            const states=[];
            for(const spec of specs){
                if(includeRole&&!includeRole(spec.role))continue;
                const original=await loadServerWorld(spec.name,signal);
                assertReviewedCache(spec.name,original);verifyOrigin();
                states.push({...spec,original});
            }
            return states;
        };
        const verifySnapshots=async states=>{
            for(const state of states){
                if(canonicalSlothWriteSnapshot(await loadServerWorld(state.name,signal))!==canonicalSlothWriteSnapshot(state.original))throw retconError();
                assertReviewedCache(state.name,state.original);
            }
            verifyOrigin();
        };
        const commit=async(states,changes)=>{
            await verifyRecovery();await verifySnapshots(states);
            options.onSaveStart?.();
            const changedNames=new Set(changes.map(x=>x.name));
            await commitVerifiedWorldInfoBooks(changes,{
                loadFresh:name=>loadServerWorld(name),
                save:(name,book)=>saveWorldInfo(name,book,true),
                withLocks:(_names,work)=>withBothWriteLanes(states.map(s=>s.name),work),
                verifyOrigin,verifyBeforeWrite:assertReviewedCache,
                verifyForward:async()=>{
                    await verifyDisk();
                    await verifySnapshots(states.filter(s=>!changedNames.has(s.name)));
                },
                resetCache:(name,book)=>worldInfoCache.set(name,structuredClone(book)),
            },{equals:(a,b)=>canonicalSlothWriteSnapshot(a)===canonicalSlothWriteSnapshot(b),label:'Memory revision'});
            for(const state of changes){
                try{await Promise.resolve(reloadEditor(state.name));}
                catch(error){console.warn('🦥 STMemoryBooks','Memory revision editor refresh failed.',error);}
            }
        };
        verifyOrigin();
        return await task({ref,storyKey,specs,settings,verifyOrigin,loadScope,verifySnapshots,commit});
    }finally{collectorBusy=false;}
}

// Persist one bounded inverse in the existing user-file recovery store.
// No download or background task; ask only when undo history is unavailable.
// The common history owns only the books actually changed, and stores the
// inverse before any write. Old revision records remain readable.
const workshopOperationLabel=kind=>({
    'keys-generate':keyTitle('generate'),'keys-clean':keyTitle('clean'),'keys-delete':keyTitle('delete'),
    merge:t('Merge Scenes','STMemoryBooks_SlothMergeButton'),
    split:t('Split a Scene','STMemoryBooks_SlothSplitButton'),
    compress:t('Shorten an event','STMemoryBooks_SlothCompress'),
    retcon:t('Memory revision','STMemoryBooks_SlothRetconTitle'),
    'nexus-held':t('Held Nexus proposals','STMemoryBooks_NexusHoldTitle'),
    cleanup:t('Nexus analysis and cleanup','STMemoryBooks_SlothWorkshopCleanup'),
    'archive-cleanup':workshopText('RemoveArchives','Remove replaced originals'),
    recall:t('Change memory injection','STMemoryBooks_SlothWorkshopRecall'),
})[kind]||kind;
function workshopEnvelope(key,history){
    return {version:1,binding:{chatKey:key},raw:stringify(history),receivedAt:Date.now()};
}
function workshopHistoryScope(ref,roles){
    const npc=getSlothSideDestination(extension_settings.STMemoryBooks,SLOTH_NPC_RECORDS_ID,ref).book;
    return [...new Set([roles.nexus,roles.memory,npc].filter(Boolean))];
}
async function saveWorkshopWithoutUndo(error,commit,verifyOrigin){
    if(error?.code==='STMB_SLOTH_RECOVERY_CONFLICT')throw error;
    verifyOrigin();
    console.warn('🦥 STMemoryBooks','Workshop history unavailable.',error);
    const popup=workshopDialog(workshopHeader(workshopText('UndoUnavailableTitle','Undo history unavailable'),'triangle-exclamation')+
        '<p>'+html(workshopText('UndoUnavailableHelp','The undo record could not be saved. If you continue, you may not be able to undo this Workshop change. Save the reviewed lorebook changes anyway?'))+'</p>'+
        workshopDetails(workshopText('UndoUnavailableDetails',"The undo record separately preserves the affected memories as they were before the Workshop change, so you can undo it later.\n\nThe record may be unavailable for reasons such as:\n• A connection error or temporary server outage\n• Insufficient storage space or an undo-record size limit\n• An existing undo record that cannot be read or has an invalid format\n\nThis notice alone does not mean the AI response or lorebook content is incorrect.")),
        t('Save','STMemoryBooks_Save'),{wide:false});
    if(await showCollectionPopup(popup)!==POPUP_RESULT.AFFIRMATIVE)return {success:false,cancelled:true};
    verifyOrigin();
    await commit();
    return {success:true,undoRecorded:false};
}
async function persistWorkshopChange(ref,roles,operation,states,commit,verifyOrigin,historyError,{requireUndo=false}={}){
    const withoutUndo=error=>{
        if(requireUndo)throw new Error(workshopText('ArchiveUndoRequired','Originals were not removed: undo history could not be saved. Try a smaller selection or check storage.'),{cause:error});
        return saveWorkshopWithoutUndo(error,commit,verifyOrigin);
    };
    const storyKey=slothSideStoryKey(ref,roles),key=workshopHistoryKey(storyKey);
    if(!storyKey)throw Error('Missing Workshop story identity.');
    return recoveryLane(key,async()=>{
        let current,history;
        try{
            current=await slothRecoveryStore.read(key);
            history=readWorkshopHistory(current.record?.raw,storyKey);
        }catch(error){return withoutUndo(error);}
        verifyOrigin();
        const pending=history.records.filter(r=>r.phase!=='ready');
        if(pending.length){
            const allowed=workshopHistoryScope(ref,roles),names=[...new Set(pending.flatMap(r=>r.books.map(b=>b.name)))];
            if(names.some(name=>!allowed.includes(name)))throw Error(workshopText('HistoryPending','Finish the interrupted Workshop change first.'));
            const snapshots=await Promise.all(names.map(async name=>({name,original:await loadServerWorld(name)})));
            for(const record of pending){
                const check=inspectWorkshopRecord(record,snapshots,sha256);
                if(check.status==='restored')history={...history,records:history.records.filter(r=>r.id!==record.id)};
                else if(check.status==='ready'&&record.phase==='prepared')record.phase='ready';
                else throw Error(workshopText('HistoryPending','Finish the interrupted Workshop change first.'));
            }
        }
        if(historyError)return withoutUndo(historyError);
        let record,prepared,saved;
        try{
            record=makeWorkshopRecord(storyKey,operation,states,sha256,{id:globalThis.crypto?.randomUUID?.()||'workshop-'+Date.now(),at:Date.now()});
            prepared=appendWorkshopHistory(history,record);
        }catch(error){return withoutUndo(error);}
        verifyOrigin();
        try{saved=await slothRecoveryStore.replace(key,workshopEnvelope(key,prepared),current.revision);}
        catch(error){return withoutUndo(error);}
        try{
            verifyOrigin();
            await commit();
        }catch(error){
            if(!error?.partialRecovery){
                // A fully compensated or rejected transaction may discard its inverse.
                // If the cleanup fails, the durable prepared record is still safe.
                try{await slothRecoveryStore.replace(key,workshopEnvelope(key,history),saved.revision);}catch{}
            }
            throw error;
        }
        record.phase='ready';
        try{await slothRecoveryStore.replace(key,workshopEnvelope(key,prepared),saved.revision);}
        catch(error){console.warn('Workshop commit verified; history ready marker deferred.',error);}
        return {success:true};
    });
}
async function commitWorkshopBooks(ref,roles,operation,states,{verifyOrigin=()=>{},verifyForward,onSaveStart,requireUndo=false}={}){
    const allowed=workshopHistoryScope(ref,roles);
    const verify=()=>{
        verifyOrigin();assertSlothBookRoles(ref,roles);assertSideRenameReady(ref);
        const live=workshopHistoryScope(ref,roles);
        if(states.some(state=>!allowed.includes(state.name)||!live.includes(state.name))||
            getMemoryBooksMode(extension_settings.STMemoryBooks,ref,getStmbChatKey(ref))!=='sloth')throw slothWriteConflict();
    };
    verify();
    return persistWorkshopChange(ref,roles,operation,states,async()=>{
        onSaveStart?.();
        await commitVerifiedWorldInfoBooks(states,{
            loadFresh:loadServerWorld,save:(name,book)=>saveWorldInfo(name,book,true),withLocks:withBothWriteLanes,
            verifyOrigin:verify,verifyBeforeWrite:assertReviewedCache,verifyForward,
            resetCache:(name,book)=>worldInfoCache.set(name,structuredClone(book)),
        },{equals:(a,b)=>canonicalSlothWriteSnapshot(a)===canonicalSlothWriteSnapshot(b),label:'Workshop '+operation});
    },verify,undefined,{requireUndo});
}
async function commitSlothRetconWithUndo(states,staged,storyKey,ref,commit,verifyOrigin,operation='retcon',specs=states){
    const roles=Object.fromEntries(specs.filter(s=>['nexus','memory'].includes(s.role)).map(s=>[s.role,s.name]));
    if(slothSideStoryKey(ref,roles)!==storyKey)throw retconError();
    // Do not discard an unfinished old-format revision recovery.
    const oldKey=slothRetconUndoKey(storyKey);
    let old,historyError;
    try{old=await slothRecoveryStore.read(oldKey);}
    catch(error){historyError=error;}
    if(old?.record){
        const historyStates=states.slice();
        for(const spec of specs){
            if(historyStates.some(s=>s.name===spec.name))continue;
            historyStates.push({...spec,original:await loadServerWorld(spec.name)});
            verifyOrigin();
        }
        let pending;
        try{
            const h=JSON.parse(old.record.raw);
            const inverse=stageSlothRetconUndo(h,historyStates,storyKey,ref,sha256);
            pending=inverse.length>0&&inverse.length<h.books.length;
        }catch{}
        if(pending)throw Error(workshopText('HistoryPending','Finish the interrupted Workshop change first.'));
    }
    return persistWorkshopChange(ref,roles,operation,staged,()=>commit(states,staged),verifyOrigin,historyError);
}

const retconLabel=(key,source)=>t(source,'STMemoryBooks_SlothRetcon'+key);
const retconError=()=>new Error(retconLabel('Changed','The memory scope or saved books changed. Start a new review.'));

// No book exists yet when every proposal in a first collection was held.
// Allocate nothing until a user approves creation. Reuse setup and Workshop undo.
async function withInitialHeldScope(ref,settings,task){
    if(collectorBusy||isSlothRoleSyncPending())throw slothWriteConflict();
    collectorBusy=true;
    try{
        const character=getActiveNexusRoleContext(settings).character,context=initialCharacterContext(character);
        let linked=false;
        const verifyOrigin=()=>{
            if(linked)return assertSlothBookRoles(ref,roles);
            if(getStmbChatKey()!==getStmbChatKey(ref)||extension_settings.STMemoryBooks!==settings||
                !canStartNexusSetup(ref,settings)||initialCharacterContext(getActiveNexusRoleContext(settings).character)!==context||
                hasLocalSlothUndoPending(getSceneMarkers(),ref))throw slothWriteConflict();
        };
        await assertInheritedSlothUndoClear(ref,getSceneMarkers());
        verifyOrigin();
        const roles=await proposeNexusBookNames(character,ref.avatarUrl);
        verifyOrigin();
        const specs=['nexus','memory'].map(role=>({role,name:roles[role]}));
        const empty=role=>({entries:{},extensions:{stmbNexusSetup:{version:1,avatar:ref.avatarUrl,role,
            pairedBook:roles[role==='nexus'?'memory':'nexus']}}});
        const loadScope=async()=>[{...specs[0],original:empty('nexus')}];
        const commit=async(_states,changes)=>{
            await assertInheritedSlothUndoClear(ref,getSceneMarkers());
            verifyOrigin();
            const pair=[{...specs[1],original:{entries:{}},staged:empty('memory'),isNew:true},
                {...changes[0],original:{entries:{}},isNew:true}];
            await savePreparedSlothOperation(pair,{ref,settings,initial:true,roleNames:roles,verifyOrigin,
                verifyLinked:()=>assertSlothBookRoles(ref,roles)});
            linked=true;
            verifyOrigin();
        };
        return await task({ref,specs,settings,storyKey:slothSideStoryKey(ref,roles),verifyOrigin,loadScope,commit,initial:true});
    }finally{collectorBusy=false;}
}

export async function reviewHeldNexus(){
    const ref=structuredClone(getCurrentStmbChatRef()),settings=extension_settings.STMemoryBooks;
    const translationCache=createSlothWorkshopTranslationCache();
    const review=async({ref,storyKey,specs,settings,verifyOrigin,loadScope,verifySnapshots,commit,initial=false})=>{
        const key=getStmbChatKey(ref),name=role=>specs.find(s=>s.role===role).name;
        const scoped=item=>item.chatKey===key&&(item.unbound===true||!initial&&item.nexus===name('nexus')&&item.memory===name('memory'));
        const rows=(getSceneMarkers().slothNexusHolds??[]).filter(scoped);
        if(!rows.length)return {saved:false};
        const header=workshopHeader(workshopOperationLabel('nexus-held'),'clock');
        const view={ref,verifyOrigin,translationCache,storedBookNames:initial?[]:[name('nexus')]};
        const reason=item=>'<span data-stmb-workshop-translate>'+html(item.title||item.kind)+'</span> '+
            html(nexusHoldReason({...item,title:'',kind:''}));
        const picker=workshopDialog(header+'<div data-held-review data-stmb-workshop-translation-group>'+
            rows.map((item,i)=>'<label class="checkbox_label"><input name="stmb-held" type="radio" value="'+i+'" '+(!i?'checked':'')+'>'+reason(item)+'</label>'+
                '<details><summary>'+html(t('After','STMemoryBooks_SlothHealthReviewAfter'))+'</summary><pre data-stmb-workshop-translate>'+html(item.content)+'</pre></details>').join('')+'</div>',
            workshopText('ReviewChanges','Review changes'));
        if(await showWorkshopPopup(picker,view)!==POPUP_RESULT.AFFIRMATIVE)return {saved:false,reason:'cancelled'};
        const item=rows[Number(picker.dlg.querySelector('[name="stmb-held"]:checked').value)];
        const match=row=>scoped(row)&&canonicalSlothWriteSnapshot(row)===canonicalSlothWriteSnapshot(item);
        const verify=()=>{
            verifyOrigin();
            if(!getSceneMarkers().slothNexusHolds?.some(match))throw slothWriteConflict();
        };
        verify();
        const states=await loadScope(role=>role==='nexus'),state=states[0];
        const targets=Object.values(state.original.entries).filter(entry=>{
            const info=describeNexusCollectionEntry(entry,{ignoreManagedInjection:true});
            return !info.protected&&(!info.roles.length||info.roles.some(k=>['core','continuity','lt'].includes(k)));
        });
        const kinds={core:'Core Memory',continuity:'Current Continuity',lt:'Anchor'};
        const create=t('New entry','STMemoryBooks_SlothSideNewEntry');
        const dialog=workshopDialog(header+'<div data-held-review data-stmb-workshop-translation-group><p>'+reason(item)+'</p><p>'+
            html(t('Choose an existing entry or explicitly create a new one. Check prerequisites and the full text before saving.','STMemoryBooks_NexusHoldReview'))+'</p>'+
            (initial?'<p>'+html(t('Create new lorebook','STMemoryBooks_SlothNpcWorkshopCreate'))+' · '+html(name('nexus'))+' + '+html(name('memory'))+'</p>':'<p>Nexus · '+html(state.name)+'</p>')+
            '<select class="text_pole" data-held-target><option value="">—</option>'+
            targets.map((entry,i)=>'<option value="'+i+'">'+html(entry.comment)+' · UID '+html(entry.uid)+'</option>').join('')+
            Object.entries(kinds).map(([kind,label])=>'<option value="'+kind+'">'+html(create)+' · '+label+'</option>').join('')+
            '<option value="discard">'+html(t('Discard this proposal only','STMemoryBooks_NexusHoldDiscard'))+'</option></select>'+
            '<div data-held-original hidden><h4>'+html(t('Before','STMemoryBooks_SlothHealthReviewBefore'))+'</h4><textarea rows="5" class="text_pole" readonly data-stmb-workshop-translate data-held-before></textarea></div>'+
            '<label hidden data-held-anchor>'+html(t('Title','STMemoryBooks_Title'))+' · Anchor - <input type="text" class="text_pole" data-held-title data-stmb-workshop-translate></label>'+
            '<h4>'+html(t('After','STMemoryBooks_SlothHealthReviewAfter'))+'</h4><textarea rows="9" class="text_pole" data-stmb-workshop-translate data-held-body>'+html(item.content)+'</textarea>'+
            '<p role="alert" hidden></p></div>',t('Save','STMemoryBooks_Save'),{onClosing:({result})=>{
                if(result!==POPUP_RESULT.AFFIRMATIVE||target.value==='discard')return true;
                if(!canSave())return false;
                const creating=Object.hasOwn(kinds,target.value);
                const edit=creating?{action:'create',kind:target.value,title:title.value,keywords:item.keywords,content:body.value}:
                    {action:'update',uid:targets[Number(target.value)].uid,content:body.value};
                const options=settings.moduleSettings;
                stage=stageWholeSlothNexus(state.original,[edit],book=>createWorldInfoEntry(state.name,book),{
                    detailRecallMode:options?.nexusDetailRecallMode,recallModes:options?.nexusRecallModes,
                    position:getSlothInsertionPositions(options).nexus});
                if(!stage.held.length)return true;
                const alert=dialog.dlg.querySelector('[role="alert"]');
                alert.hidden=false;alert.textContent=nexusHoldReason(stage.held[0]);return false;
            }});
        let stage;
        const find=selector=>dialog.dlg.querySelector(selector);
        const target=find('[data-held-target]'),body=find('[data-held-body]'),title=find('[data-held-title]');
        title.value=(item.title||'').replace(/^(?:anchor|lt)\s*\d*\s*[-–—:|]\s*/iu,'');
        const ok=find('.popup-button-ok');
        const canSave=()=>target.value==='discard'||!!(target.value&&body.value.trim()&&
            (target.value!=='lt'||title.value.trim())&&(Object.hasOwn(kinds,target.value)||targets[Number(target.value)]));
        const refresh=()=>setSidePromptConfirmationAvailable(ok,canSave());
        target.addEventListener('change',()=>{
            // A previous destination's translated text must not stay visible.
            find('[data-workshop-translate-all][aria-pressed="true"]')?.click();
            const before=target.value&&targets[Number(target.value)];
            find('[data-held-original]').hidden=!before;
            find('[data-held-before]').value=before?.content??'';
            find('[data-held-anchor]').hidden=target.value!=='lt';
            body.readOnly=target.value==='discard';
            find('[role="alert"]').hidden=true;
            refresh();
        });
        body.addEventListener('input',refresh);title.addEventListener('input',refresh);refresh();
        if(await showWorkshopPopup(dialog,{...view,verifyOrigin:verify,storedBooks:states})!==POPUP_RESULT.AFFIRMATIVE)return {saved:false,reason:'cancelled'};
        verify();
        if(target.value!=='discard'){
            if(!stage||stage.held.length)throw slothWriteConflict();
            const stored=await readCurrentSlothChatForWrite(ref);
            if(!stored[0].chat_metadata.STMemoryBooks?.slothNexusHolds?.some(match))throw slothWriteConflict();
            verify();
            if(!stage.changes.length)await verifySnapshots(states);
            else{
                const changes=[{...state,staged:stage.staged}];
                if((await commitSlothRetconWithUndo(states,changes,storyKey,ref,commit,verify,'nexus-held',specs))?.success===false)return {saved:false};
            }
        }
        await patchNexusHolds(ref,markers=>{
            verify();
            const remaining=markers.slothNexusHolds.filter(row=>!match(row));
            const next={...markers,slothNexusHolds:remaining.map(row=>{
                if(target.value==='discard'||row.chatKey!==key||!row.unbound)return row;
                const {unbound,...rest}=row;
                return {...rest,nexus:name('nexus'),memory:name('memory')};
            })};
            if(!next.slothNexusHolds.length)delete next.slothNexusHolds;
            return next;
        });
        return {saved:true};
    };
    try{
        return await (canStartNexusSetup(ref,settings)?withInitialHeldScope(ref,settings,review):withSlothRetconScope({},review));
    }finally{translationCache.clear();}
}

export async function runSlothRetcon(options={}){
    return withSlothRetconScope(options,async({ref,storyKey,specs,settings,verifyOrigin,loadScope,verifySnapshots,commit})=>{
        const signal=options.signal,tr=retconLabel,title=tr('Title','Memory revision');
        const profile=collectionProfile(settings,options.profileIndex,options.stConnectionProfileId);
        if(!profile)throw new Error(t('Missing connection profile','STMemoryBooks_MissingConnectionProfile'));
        const roleLabels={nexus:'Nexus',memory:'Memory',npc:'NPC'};
        const roleIcons={nexus:'fa-brain',memory:'fa-book-open',npc:'fa-user'};
        const bookRows=specs.map(spec=>'<div class="stmb-workshop-book-row"><span><i class="fa-solid '+roleIcons[spec.role]+'" aria-hidden="true"></i> '+roleLabels[spec.role]+'</span><small>'+html(spec.name)+'</small></div>').join('');
        const exampleText=tr('Example','Examples:\n1. Make it so the two have never traveled together.\n2. Add a birthday celebration before their first date.\n3. Create five years of memories in which they stay together, start their careers and move in together. Invent the important events in between.');
        const examplePlaceholder=exampleText.replace(/\n(?=\d+\.)/gu,'\n\n');
        const input=markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-workshop-compact"><header class="stmb-workshop-heading"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i><h3>'+html(title)+'</h3></header>'+
            '<p>'+html(tr('Scope','AI proposes memory changes, new events or a time skip to match your request.'))+'</p>'+
            '<label class="stmb-sloth-edit"><strong class="stmb-retcon-instruction-label">'+html(tr('Instruction','How would you like to revise the memories?'))+'</strong><textarea class="text_pole" rows="11" maxlength="'+RETCON_MAX_INSTRUCTION+'" data-retcon-instruction placeholder="'+html(examplePlaceholder)+'"></textarea></label>'+
            '<section class="stmb-workshop-books"><h4>'+html(tr('Books','Lorebooks to analyze'))+'</h4>'+bookRows+'</section>'+
            '<div class="stmb-workshop-footer">'+renderWorkshopAI(profile)+
            workshopDetails(tr('Safety','The original chat stays unchanged.')+' '+tr('TimeSkipHelp','After a time skip, start a new chat linked to the same books to continue from the new present.')+' '+tr('ScopeDetails','The Workshop AI receives active managed Nexus, Memory and linked NPC records, not the chat. Protected, disabled and special records are excluded.'))+'</div></div>',
            POPUP_TYPE.CONFIRM,'',{wide:false,allowVerticalScrolling:true,okButton:tr('Analyze','Analyze memories'),cancelButton:t('Cancel','STMemoryBooks_Cancel')}));
        const field=input.dlg.querySelector('[data-retcon-instruction]'),ok=input.dlg.querySelector('.popup-button-ok');
        const valid=()=>!!field.value.trim()&&field.value.trim().length<=RETCON_MAX_INSTRUCTION;
        field.addEventListener('input',()=>setSidePromptConfirmationAvailable(ok,valid()));setSidePromptConfirmationAvailable(ok,valid());
        if(await showCollectionPopup(input,signal)!==POPUP_RESULT.AFFIRMATIVE||!valid())return {saved:false};
        const instruction=field.value.trim(),states=await loadScope();
        const catalog=buildSlothRetconCatalog(states,storyKey,ref);
        const changes=await runWorkshopModelTask({ref,kind:'retcon',signal,verifyOrigin,onBackground:options.onBackground},
            onPhase=>workshopRequest({kind:'retcon',signal,verifyOrigin},progress=>suggestSlothRetcon({onPhase:progress,catalog,instruction,profile,settings,signal,verifyOrigin}),onPhase));
        await verifySnapshots(states);
        if(!changes.length){return {saved:false,reason:'no-candidates'};}
        const excluded=catalog.excluded.length?'<details><summary>'+html(tr('Excluded','Excluded records (unchanged)'))+' · '+catalog.excluded.length+'</summary><ul>'+
            catalog.excluded.slice(0,100).map(e=>'<li>'+html(e.book+' / '+e.title)+'</li>').join('')+(catalog.excluded.length>100?'<li>…</li>':'')+'</ul></details>':'';
        const placement=change=>change.placement==='start'?tr('InsertStart','At the beginning'):
            change.placement==='end'?tr('InsertEnd','After the latest Scene'):
            tr('InsertAfter','After {{title}}').replace('{{title}}',catalog.entries.find(e=>e.id===change.placement)?.title||'');
        const rows=changes.map((change,i)=>'<section class="stmb-retcon-card"><input type="checkbox" data-retcon-select="'+i+'" checked aria-label="'+html(change.entry.title)+'">'+
            '<details class="stmb-retcon-details" data-stmb-workshop-translation-group'+(i===0?' open':'')+'><summary><span class="stmb-retcon-title"><span data-stmb-workshop-translate>'+
            html(change.entry.title)+'</span><small>'+html((change.action==='create'?tr('New','New memory')+' / ':change.action==='remove'?tr('Remove','Remove memory')+' / ':'')+change.entry.book)+'</small></span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></summary>'+
            '<div class="stmb-retcon-detail-body"><div data-stmb-workshop-translation-toolbar></div>'+
            (change.action==='create'&&change.kind==='scene'?'<p class="stmb-workshop-note">'+html(tr('Position','Placement')+': '+placement(change))+'</p>':'')+
            (change.title!==change.entry.title?'<p class="stmb-retcon-title-change" data-stmb-workshop-translate>'+html(change.entry.title+' → '+change.title)+'</p>':'')+
            '<span class="stmb-workshop-muted">'+html(healthReviewLabel('Reason','Details'))+'</span><p class="stmb-workshop-reason" data-stmb-workshop-translate>'+html(change.reason)+'</p>'+
            (change.action==='create'?'':workshopBefore(t('Before','STMemoryBooks_Regeneration_Before'),i))+
            (change.action==='remove'?'<p class="stmb-workshop-note">'+html(tr('Removed','This memory will be removed from the story.'))+'</p>':'<section class="stmb-workshop-after"><h4>'+html(workshopDraftLabel())+'</h4><textarea data-stmb-workshop-translate data-stmb-workshop-editable data-retcon-edit="'+i+'" class="text_pole" rows="10">'+html(change.after)+'</textarea></section>')+'</div></details></section>').join('');
        const countLabel=count=>tr('Proposed','{{count}} proposed changes').replace('{{count}}',String(count));
        const applyLabel=count=>tr('ApplySelected','Apply {{count}} selected changes').replace('{{count}}',String(count));
        let staged=null;
        const review=markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-sloth-long-review stmb-retcon-review">'+workshopHeader(title,'pen-to-square')+'<p role="alert" class="stmb-sloth-warning" data-retcon-error hidden></p><p>'+
            html(tr('Review','Review the suggestions and select the changes to apply.'))+'</p>'+
            (changes.some(c=>c.action==='create'&&c.kind==='scene'&&!['end'].includes(c.placement))?'<p class="stmb-workshop-note">'+html(tr('NumberingHelp','Scene numbering is adjusted automatically. Existing memory IDs and original messages stay unchanged.'))+'</p>':'')+
            '<div class="stmb-retcon-selection"><strong>'+html(countLabel(changes.length))+'</strong><label class="checkbox_label"><input type="checkbox" data-retcon-all checked>'+html(t('Select All','STMemoryBooks_SelectAll'))+'</label></div>'+
            '<small class="stmb-workshop-note">'+html(tr('Reviewed','Memories reviewed:'))+' '+catalog.entries.length+'</small>'+
            '<p class="stmb-workshop-note" data-retcon-partial hidden>'+html(tr('Partial','Unselected memories may retain the previous story.'))+'</p>'+
            '<p class="stmb-workshop-note" data-retcon-linked hidden>'+html(tr('Selection','The selected changes conflict or are invalid. Review the linked records together.'))+'</p>'+
            '<div class="stmb-retcon-list">'+rows+'</div>'+excluded+'</div>',
            POPUP_TYPE.CONFIRM,'',{wide:true,large:true,allowVerticalScrolling:true,okButton:applyLabel(changes.length),cancelButton:t('Cancel','STMemoryBooks_Cancel'),
                onClosing:({result})=>{
                    if(result!==POPUP_RESULT.AFFIRMATIVE)return true;
                    if(!canApply())return false;
                    try{
                        const ids=selected();
                        const edited=changes.map((change,i)=>({...change,after:review.dlg.querySelector('[data-retcon-edit="'+i+'"]')?.value??change.after}));
                        for(const [a,b] of catalog.pairs){
                            if(!ids.includes(a)||!ids.includes(b))continue;
                            const left=edited.find(change=>change.id===a),right=edited.find(change=>change.id===b);
                            if(!left||!right||left.after===right.after)continue;
                            const oldLeft=byId.get(a),oldRight=byId.get(b);
                            if(oldLeft.after!==oldRight.after)throw new Error('Conflicting linked revisions.');
                            if(left.after===oldLeft.after)left.after=right.after;
                            else if(right.after===oldRight.after)right.after=left.after;
                            else throw new Error('Conflicting linked revisions.');
                        }
                        if(edited.some(change=>ids.includes(change.id)&&change.action!=='remove'&&!change.after.trim()))throw new Error('Empty memory.');
                        staged=stageSlothRetcon(states,catalog,edited,ids,{createEntry:(name,book)=>createWorldInfoEntry(name,book),
                            olderMode:settings.moduleSettings?.nexusOlderSceneMode==='keyword'?'keyword':'vector',
                            detailRecallMode:settings.moduleSettings?.nexusDetailRecallMode==='keyword'?'keyword':'vector',
                            recallModes:settings.moduleSettings?.nexusRecallModes,positions:getSlothInsertionPositions(settings.moduleSettings)});
                        return true;
                    }catch(error){
                        console.warn('Workshop draft edit could not be staged',error);
                        const warning=review.dlg.querySelector('[data-retcon-error]');
                        warning.textContent=t('Check the edited memory text and linked records. Nothing was saved.','STMemoryBooks_Workshop_EditInvalid');
                        warning.hidden=false;warning.scrollIntoView({block:'nearest'});
                        return false;
                    }
                }}));
        bindWorkshopLazyBodies(review,changes.map(change=>change.entry));
        const checks=[...review.dlg.querySelectorAll('[data-retcon-select]')];
        const all=review.dlg.querySelector('[data-retcon-all]');
        const partial=review.dlg.querySelector('[data-retcon-partial]');
        const linked=review.dlg.querySelector('[data-retcon-linked]');
        const apply=review.dlg.querySelector('.popup-button-ok');
        const selected=()=>checks.filter(check=>check.checked).map(check=>changes[Number(check.dataset.retconSelect)].id);
        const byId=new Map(changes.map(change=>[change.id,change]));
        const paired=ids=>catalog.pairs.some(([a,b])=>{
            const left=byId.get(a),right=byId.get(b);
            return ids.has(a)!==ids.has(b)&&((ids.has(a)&&left&&left.after!==left.entry.content)||(ids.has(b)&&right&&right.after!==right.entry.content));
        });
        const canApply=()=>{const ids=new Set(selected());return ids.size>0&&!paired(ids);};
        const refreshSelection=()=>{
            const ids=new Set(selected()),count=ids.size,conflict=paired(ids);
            all.checked=count===changes.length;
            all.indeterminate=count>0&&count<changes.length;
            partial.hidden=count===0||count===changes.length;
            linked.hidden=!conflict;
            setSidePromptConfirmationAvailable(apply,count>0&&!conflict);
            if(apply)apply.textContent=applyLabel(count);
        };
        review.dlg.addEventListener('change',event=>{
            if(event.target===all){for(const check of checks)check.checked=all.checked;}
            else if(!event.target.matches?.('[data-retcon-select]'))return;
            refreshSelection();
        });
        refreshSelection();
        if(await showWorkshopPopup(review,{ref,verifyOrigin,signal})!==POPUP_RESULT.AFFIRMATIVE||!canApply())return {saved:false};
        const selectedIds=selected();
        if(!staged)return {saved:false};
        await verifySnapshots(states);
        if((await commitSlothRetconWithUndo(states,staged,storyKey,ref,commit,verifyOrigin))?.success===false)return {saved:false,reason:'save-cancelled'};
        const savedMessage=t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks');
        if(!options.onComplete?.(savedMessage))toastr.success(savedMessage,'STMemoryBooks');
        return {saved:true,changed:selectedIds.length};
    });
}

async function restoreLegacySlothRetcon({storyKey,ref,loadScope,commit,tr}){
        const popup=markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-workshop-compact"><header class="stmb-workshop-heading"><i class="fa-solid fa-rotate-left" aria-hidden="true"></i><h3>'+html(tr('Restore','Undo memory revision'))+'</h3></header><p>'+
            html(tr('NoneToUndo','There is no recent memory revision to undo.'))+'</p><details class="stmb-workshop-more"><summary>'+html(tr('LegacyBackup','Restore a backup from an earlier version'))+'</summary>'+
            '<div class="stmb-workshop-file"><i class="fa-solid fa-file-code" aria-hidden="true"></i><span data-retcon-backup-status role="status"></span><button type="button" class="menu_button" data-retcon-backup-pick><i class="fa-solid fa-folder-open" aria-hidden="true"></i> '+html(tr('ChooseBackup','Choose backup file'))+'</button>'+
            '<input type="file" accept=".json,application/json" data-retcon-backup hidden></div><small class="stmb-workshop-note">'+html(tr('RestoreLimit','If the affected books have changed since the revision, restoration is blocked to protect newer memories.'))+'</small></details></div>',POPUP_TYPE.CONFIRM,'',{
            wide:false,allowVerticalScrolling:true,okButton:tr('ReviewRestore','Review restoration'),cancelButton:t('Cancel','STMemoryBooks_Cancel'),
            onClosing:({result})=>result!==POPUP_RESULT.AFFIRMATIVE||!!backupInput.files?.[0]}));
        const backupInput=wireWorkshopBackupPicker(popup.dlg,available=>setSidePromptConfirmationAvailable(popup.dlg.querySelector('.popup-button-ok'),available),tr('NoBackup','No backup file selected.'));
        if(await showCollectionPopup(popup)!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
        const file=backupInput.files?.[0];
        if(!file)return {saved:false};
        if(file.size>32*1024*1024)throw new Error(tr('RestoreInvalid','The backup is invalid, too large, belongs to another story, or no longer matches the saved books.'));
        const states=await loadScope();
        let staged;
        try{staged=stageSlothRetconRestore(JSON.parse(await file.text()),states,storyKey,ref);}
        catch(error){throw new Error(tr('RestoreInvalid','The backup is invalid, too large, belongs to another story, or no longer matches the saved books.'),{cause:error});}
        const final=markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-sloth-confirm-review"><h3>'+html(tr('Restore','Undo memory revision'))+'</h3><ul>'+
            staged.map(s=>'<li>'+html(s.name)+'</li>').join('')+'</ul><p>'+html(tr('RestoreConfirm','Restore these lorebooks to their state before the memory revision?'))+'</p></div>',POPUP_TYPE.CONFIRM,'',{
            okButton:tr('Restore','Undo memory revision'),cancelButton:t('Cancel','STMemoryBooks_Cancel')}));
        if(await showCollectionPopup(final)!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
        await commit(states,staged);
        toastr.success(t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks'),'STMemoryBooks');
        return {saved:true};

}

// No model call. Save the exact inverse before removing any retired entry.
export async function runSlothWorkshopArchiveCleanup(){
    return withSlothRetconScope({},async({ref,specs,loadScope,commit,verifyOrigin})=>{
        const states=await loadScope(role=>role==='memory'),state=states[0];
        const originals=listStoredWorkshopArchives(state.original);
        const title=workshopText('RemoveArchives','Remove replaced originals');
        if(!originals.length){
            toastr.info(workshopText('NoArchives','No removable originals.'),'STMemoryBooks');
            return {saved:false};
        }
        const rows=originals.map(e=>'<label class="checkbox_label stmb-workshop-selection"><input type="checkbox" data-archive-uid="'+e.uid+'" checked><span>'+html(e.comment||'#'+e.uid)+'</span></label>').join('');
        const popup=workshopDialog(workshopHeader(title,'trash')+
            '<p>'+html(workshopText('RemoveArchivesHelp','Remove selected replaced originals from the lorebook. Collection ranges and Workshop undo are preserved.'))+'</p>'+
            '<div class="stmb-workshop-batch-actions"><button type="button" class="menu_button" data-archive-all>'+html(workshopText('BatchAll','Select all'))+'</button><button type="button" class="menu_button" data-archive-none>'+html(workshopText('BatchNone','Clear selection'))+'</button><span role="status" data-archive-count></span></div>'+
            '<div class="stmb-workshop-selection-list">'+rows+'</div>',
            workshopText('RemoveArchives','Remove replaced originals'),{wide:true});
        const checks=[...popup.dlg.querySelectorAll('[data-archive-uid]')];
        const refresh=()=>{const count=checks.filter(e=>e.checked).length;
            popup.dlg.querySelector('[data-archive-count]').textContent=workshopText('Selected','Selected: {{count}}').replace('{{count}}',count);
            setSidePromptConfirmationAvailable(popup.dlg.querySelector('.popup-button-ok'),count>0);};
        checks.forEach(e=>e.addEventListener('change',refresh));
        popup.dlg.querySelector('[data-archive-all]').addEventListener('click',()=>{checks.forEach(e=>e.checked=true);refresh();});
        popup.dlg.querySelector('[data-archive-none]').addEventListener('click',()=>{checks.forEach(e=>e.checked=false);refresh();});
        refresh();
        if(await showWorkshopPopup(popup,{ref,verifyOrigin})!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
        verifyOrigin();
        const uids=checks.filter(e=>e.checked).map(e=>Number(e.dataset.archiveUid));
        if(!uids.length)return {saved:false};
        const staged=stageStoredWorkshopArchiveCleanup(state.original,uids);
        const changes=[{...state,staged}],roles=Object.fromEntries(specs.filter(e=>['nexus','memory'].includes(e.role)).map(e=>[e.role,e.name]));
        const result=await persistWorkshopChange(ref,roles,'archive-cleanup',changes,()=>commit(states,changes),verifyOrigin,undefined,{requireUndo:true});
        if(result?.success===false)return {saved:false};
        invalidateSlothAutomaticProgress();
        toastr.success(t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks'),'STMemoryBooks');
        return {saved:true,changed:uids.length};
    });
}

export async function runSlothRetconRestore(){
    return withSlothRetconScope({},async({storyKey,ref,loadScope,commit,verifyOrigin})=>{
        const tr=retconLabel,key=slothRetconUndoKey(storyKey);
        const historyKey=workshopHistoryKey(storyKey);
        const handled=await recoveryLane(historyKey,async()=>{
            const current=await slothRecoveryStore.read(historyKey);
            const history=readWorkshopHistory(current.record?.raw,storyKey);
            if(!history.records.length)return null;
            const states=await loadScope();
            const inspected=history.records.map(r=>inspectWorkshopRecord(r,states,sha256));
            const pending=history.records.findIndex((r,i)=>r.phase!=='ready'&&inspected[i].status!=='restored');
            const statusLabel=status=>({
                ready:workshopText('Restorable','Can restore'),
                partial:workshopText('ResumeRestore','Resume restoration'),
                restored:workshopText('AlreadyRestored','Already restored / no write'),
                blocked:workshopText('Changed','Changed since save'),
            })[status];
            const allowed=i=>['ready','partial'].includes(inspected[i].status)&&(pending<0||pending===i);
            const rows=history.records.map((r,i)=>'<article class="stmb-workshop-selection">'+
                '<label class="checkbox_label"><input type="radio" name="workshop-undo" value="'+i+'" '+(allowed(i)?'':'disabled')+'><span>'+html(workshopOperationLabel(r.operation))+'</span></label>'+
                '<p>'+html(new Date(r.at).toLocaleString())+' · '+html(statusLabel(inspected[i].status))+'</p>'+
                '<details><summary>'+html(workshopText('AffectedBooks','Affected lorebooks'))+'</summary><ul>'+
                r.books.map(b=>'<li>'+html(b.name)+' · '+html(String(b.entries.length))+'</li>').join('')+'</ul></details></article>').join('');
            const legacy=await slothRecoveryStore.read(key);
            const popup=workshopDialog(workshopHeader(workshopText('UndoTitle','Undo Workshop changes'),'clock-rotate-left')+
                '<p>'+html(workshopText('UndoHelp','Restore a verified previous change without AI. Later edits to an affected book prevent restoration.'))+'</p>'+
                '<div class="stmb-workshop-selection-list">'+rows+'</div>'+
                (legacy.record&&pending<0?'<label class="checkbox_label"><input type="radio" name="workshop-undo" value="legacy">'+html(workshopText('LegacyUndo','Earlier memory revision'))+'</label>':''),
                workshopText('ReviewRestore','Review restoration'),{wide:true});
            const read=()=>popup.dlg.querySelector('input[name="workshop-undo"]:checked');
            const update=()=>setSidePromptConfirmationAvailable(popup.dlg.querySelector('.popup-button-ok'),!!read());
            popup.dlg.addEventListener('change',update);update();
            if(await showCollectionPopup(popup)!==POPUP_RESULT.AFFIRMATIVE||!read())return {saved:false};
            if(read().value==='legacy')return null;
            const index=Number(read().value),record=history.records[index];
            if(!record||!allowed(index))return {saved:false};
            const fresh=await loadScope(),checked=inspectWorkshopRecord(record,fresh,sha256);
            if(!['ready','partial'].includes(checked.status))throw retconError();
            const confirmation=workshopDialog(workshopHeader(workshopText('UndoTitle','Undo Workshop changes'),'clock-rotate-left')+
                '<p>'+html(workshopOperationLabel(record.operation))+' · '+html(new Date(record.at).toLocaleString())+'</p><ul>'+
                checked.states.map(state=>'<li>'+html(state.name)+'</li>').join('')+'</ul>'+
                '<p>'+html(workshopText('UndoConfirm','Restore the affected lorebooks to their verified state before this change?'))+'</p>',
                workshopText('Restore','Restore'));
            if(await showCollectionPopup(confirmation)!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
            verifyOrigin();
            record.phase='undoing';
            const reserved=await slothRecoveryStore.replace(historyKey,workshopEnvelope(historyKey,history),current.revision);
            await commit(fresh,checked.states);
            const remaining={...history,records:history.records.filter(r=>r.id!==record.id)};
            try{await slothRecoveryStore.replace(historyKey,workshopEnvelope(historyKey,remaining),reserved.revision);}
            catch(error){console.warn('Workshop undo completed; history cleanup deferred.',error);}
            toastr.success(t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks'),'STMemoryBooks');
            return {saved:true};
        });
        if(handled)return handled;
        return recoveryLane(key,async()=>{
            const current=await slothRecoveryStore.read(key);
            verifyOrigin();
            if(!current.record)return restoreLegacySlothRetcon({storyKey,ref,loadScope,commit,tr});
            const states=await loadScope();
            let staged;
            try{staged=stageSlothRetconUndo(JSON.parse(current.record.raw),states,storyKey,ref,sha256);}
            catch(cause){throw new Error(tr('UndoInvalid','The memories have changed since the revision. It cannot be undone safely.'),{cause});}
            if(!staged.length){
                // A completed inverse or an interrupted apply that never wrote
                // a book must not be replayed. Remove only the matching record.
                await slothRecoveryStore.replace(key,null,current.revision);
                toastr.info(tr('NoneToUndo','There is no recent memory revision to undo.'),'STMemoryBooks');
                return {saved:false};
            }
            const popup=markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-sloth-confirm-review"><h3>'+html(tr('Restore','Undo memory revision'))+'</h3><p>'+
                html(tr('UndoConfirm','Undo the latest memory revision?'))+'</p><ul>'+staged.map(s=>'<li>'+html(s.name)+'</li>').join('')+'</ul></div>',POPUP_TYPE.CONFIRM,'',{
                wide:false,allowVerticalScrolling:true,okButton:tr('Restore','Undo memory revision'),cancelButton:t('Cancel','STMemoryBooks_Cancel')}));
            if(await showCollectionPopup(popup)!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
            verifyOrigin();
            if((await slothRecoveryStore.read(key)).revision!==current.revision)throw retconError();
            await commit(states,staged);
            try{await slothRecoveryStore.replace(key,null,current.revision);}
            catch(error){console.warn('Sloth revision undo completed; record cleanup deferred.',error);}
            toastr.success(t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks'),'STMemoryBooks');
            return {saved:true};
        });
    });
}

/** Explicit AI health review. Inspecting the ordinary health snapshot never calls AI. */
export async function runSlothNexusHealthReview({profileIndex,stConnectionProfileId,signal,onSaveStart,onComplete,onBackground}={}){
    if(collectorBusy)throw new Error(t('A Sloth operation is already in progress.','STMemoryBooks_Runtime_ASlothOperationIsAlreadyInProgress'));
    collectorBusy=true;
    const tr=healthReviewLabel;
    try{
        const settings=extension_settings.STMemoryBooks,ref=structuredClone(getCurrentStmbChatRef());
        if(ref?.type!=='character'||!ref.fileName)throw new Error(tr('NeedChat','Open an individual character chat first.'));
        const roles={nexus:getNexusRoleResolutionForChatRef('nexus',ref,settings).name,
            memory:getNexusRoleResolutionForChatRef('memory',ref,settings).name};
        const profile=collectionProfile(settings,profileIndex,stConnectionProfileId);
        if(!profile)throw new Error(tr('NeedProfile','Choose a collection AI profile first.'));
        const moduleSettings=structuredClone(settings.moduleSettings||{});
        const modes=stringify(getNexusRecallModes(moduleSettings));
        const verifyOrigin=()=>{
            signal?.throwIfAborted();
            assertSlothBookRoles(ref,roles);assertSideRenameReady(ref);
            if(getMemoryBooksMode(extension_settings.STMemoryBooks,ref,getStmbChatKey(ref))!=='sloth'||
                roles.nexus===roles.memory||modes!==stringify(getNexusRecallModes(extension_settings.STMemoryBooks.moduleSettings)))
                throw new Error(tr('Changed','The memory mode or recall settings changed. Start a new review.'));
        };
        const verifyRecovery=async()=>{
            verifyOrigin();
        };
        verifyOrigin();
        const confirmation=markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-workshop-compact"><header class="stmb-workshop-heading"><i class="fa-solid fa-broom" aria-hidden="true"></i><h3>'+
            html(tr('Title','Nexus analysis and cleanup'))+'</h3></header><p>'+html(workshopText('HealthIntro','Find duplicate or inconsistent Nexus memories and review the proposed changes.'))+'</p><div class="stmb-workshop-footer">'+renderWorkshopAI(profile)+
            workshopDetails(tr('Consent','Analyze memories with AI? Active Nexus memories are sent to the selected AI. Chats are not sent. Only approved changes are saved. AI usage may apply.')+' '+tr('Excluded','Protected, disabled and archived source entries are excluded.'))+'</div></div>',
            POPUP_TYPE.CONFIRM,'',{wide:false,allowVerticalScrolling:true,
                okButton:tr('Analyze','Analyze with AI'),cancelButton:t('Cancel','STMemoryBooks_Cancel')}));
        if(await showCollectionPopup(confirmation,signal)!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
        await verifyRecovery();
        const original=await loadServerWorld(roles.nexus,signal);
        verifyOrigin();assertReviewedCache(roles.nexus,original);
        const catalog=buildSlothHealthCatalog(original);
        if(!catalog.entries.length){
            return {saved:false,reason:'no-candidates'};
        }
        const review=await runWorkshopModelTask({ref,kind:'cleanup',signal,verifyOrigin,onBackground},
            onPhase=>workshopRequest({kind:'cleanup',signal,verifyOrigin},progress=>suggestSlothNexusHealthReview({onPhase:progress,catalog,profile,settings,signal,verifyOrigin}),onPhase));
        verifyOrigin();
        if(canonicalSlothWriteSnapshot(await loadServerWorld(roles.nexus,signal))!==canonicalSlothWriteSnapshot(original))
            throw new Error(tr('Stale','Nexus changed during the review. Nothing was saved.'));
        verifyOrigin();assertReviewedCache(roles.nexus,original);
        const approved=await showSlothHealthReviewFindings({review,catalog,original,moduleSettings,
            showPopup:popup=>showWorkshopPopup(popup,{ref,verifyOrigin,signal})});
        if(!approved)return {saved:false,reason:review.findings.length?'cancelled':'no-candidates'};
        await verifyRecovery();
        const actual=stageSlothHealthReviewBatch(original,approved.findings,{moduleSettings,
            createEntry:book=>createWorldInfoEntry(roles.nexus,book)});
        // The preview allocates a provisional new UID. All visible text,
        // title, flags and keywords must otherwise match the final stage.
        const visible=changes=>changes.map(({uid,...change})=>({...change,...(change.before!==null?{uid}:{})}));
        if(stringify(visible(actual.changes))!==stringify(visible(approved.changes)))
            throw new Error(tr('Stale','Nexus changed during the review. Nothing was saved.'));
        if(approved.bodyEdits?.length)applySlothHealthBodyEdits(actual,approved.bodyEdits);
        verifyOrigin();
        if((await commitWorkshopBooks(ref,roles,'cleanup',[{name:roles.nexus,original,staged:actual.staged}],{verifyOrigin,onSaveStart}))?.success===false)return {saved:false,reason:'save-cancelled'};
        try{await Promise.resolve(reloadEditor(roles.nexus));}
        catch(error){console.warn('🦥 STMemoryBooks','Nexus health editor refresh failed.',error);}
        const savedMessage=t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks');
        if(!onComplete?.(savedMessage))toastr.success(savedMessage,'STMemoryBooks');
        return {saved:true,changed:actual.changes.length};
    }finally{collectorBusy=false;}
}

async function settleSlothAutoAttempt(ref,attempt,status) {
    if (!ref||!attempt||getStmbChatKey()!==attempt.chatKey) return;
    try {
        await patchVerifiedSlothMetadata(ref,markers=>{
            const current=markers.slothAutomatic;
            if (current?.attemptId!==attempt.attemptId||current.chatKey!==attempt.chatKey||
                stringify(current.books)!==stringify(attempt.books)) return markers;
            return {...markers,slothAutomatic:{...current,status}};
        });
    } catch(error) { console.warn('🦥 STMemoryBooks', 'Automatic collection status could not be saved.',error); }
    invalidateSlothAutomaticProgress();
}

function collectionProfile(settings, profileIndex, stConnectionProfileId) {
    if(!stConnectionProfileId&&profileIndex===-1)throw Object.assign(new Error(t('Missing connection profile','STMemoryBooks_MissingConnectionProfile')),{code:'STMB_AI_CONNECTION_REQUIRED'});
    return stConnectionProfileId ? {stConnectionProfileId} :
        settings.profiles?.[profileIndex ?? settings.defaultProfile] || settings.profiles?.[settings.defaultProfile];
}

let recentSlothCollectionResult = null;

export function getSlothRecentCollectionResult(chatKey = getStmbChatKey()) {
    return !!chatKey&&recentSlothCollectionResult?.chatKey===chatKey;
}

export async function reopenSlothCollectionResult() {
    const key=getStmbChatKey();
    if(!getSlothRecentCollectionResult(key)||collectorBusy)return;
    const result=recentSlothCollectionResult.result;
    const action=await showSlothCollectionResult(result,{show:popup=>showWorkshopPopup(popup)});
    if(key!==getStmbChatKey())return;
    if(action==='stats')await showSlothCollectionStats();
    if(action==='undo')await runSlothUndoLatest({expectedId:result.undoId});
}

function hasSlothKeywordlessWrites(states){
    return states.some(({original,staged})=>Object.values(staged.entries).some(entry=>
        !entry.disable&&!entry.constant&&!entry.vectorized&&entry.selective&&
        !(Array.isArray(entry.key)&&entry.key.some(key=>typeof key==='string'&&key.trim()))&&
        stringify(original.entries[entry.uid])!==stringify(entry)));
}

function slothFailureStage(phase){
    return ({
        prepare:t('Preparation','STMemoryBooks_SlothFailurePrepare'),
        request:t('AI request','STMemoryBooks_SlothFailureRequest'),
        response:t('AI response','STMemoryBooks_SlothFailureResponse'),
        review:t('Summary review','STMemoryBooks_SlothStatsReview'),
        finalize:t('Collection results','STMemoryBooks_SlothStatsResults'),
        stage:t('Memory preparation','STMemoryBooks_SlothFailureStage'),
        side:t('Side Prompts','STMemoryBooks_SlothSidePromptAction'),
        save:t('Lorebook saving','STMemoryBooks_SlothFailureSave'),
        receipt:t('Collection record','STMemoryBooks_SlothFailureReceipt'),
        hide:t('Hide','STMemoryBooks_SlothRunHide'),
    })[phase]??'';
}
function reportSlothCollectionFailure(error,phase,context){
    const details=typeof slothDebug!=='undefined'&&slothDebug.error('collection.failed',error,{phase,...context});
    console.error?.('STMemoryBooks collection failed:',phase,details?.errorName,details?.errorCode);
    return details;
}

function formatWholeSlothFailure(error,phase=''){
    const msg=String(error?.message??error??'');
    if(error?.partialRecovery)return t('Saving failed and restoration could not be verified. Check the lorebooks before retrying.','STMemoryBooks_SlothWriteUncertain');
    if(['STMB_SLOTH_OUTPUT_TRUNCATED','STMB_SLOTH_OUTPUT_LIMIT_SUSPECTED','STMB_SLOTH_EMPTY_RESPONSE'].includes(error?.code))return formatSlothException(error);
    if(error?.code==='STMB_SLOTH_MALFORMED_JSON'||/incomplete or unreadable|missing or invalid|complete updated memory body|required.*body/i.test(msg))
        return t('The AI response was incomplete or unreadable. Nothing was saved.','STMemoryBooks_SlothWholeResponseInvalid');
    if(error?.code==='STMB_SLOTH_ENTRY_ALLOCATION'||/entry constructor failed|could not allocate an NPC UID/i.test(msg))
        return t('The lorebook entry could not be created. Nothing was saved.','STMemoryBooks_SlothEntryAllocationFailed');
    if(error?.code==='STMB_SLOTH_NEXUS_KIND')
        return t('The AI did not specify the type of a new Nexus memory. Nothing was saved.','STMemoryBooks_SlothNewMemoryKindInvalid');
    if(error?.code==='STMB_SLOTH_NEXUS_SINGLETON')
        return t('The AI tried to create a new Core or Continuity when one already exists. Nothing was saved.','STMemoryBooks_SlothSingletonConflict');
    if(error?.code==='STMB_SLOTH_NEXUS_DUPLICATE_UPDATE')
        return t('The AI supplied conflicting updates for the same memory. Nothing was saved.','STMemoryBooks_SlothConflictingMemoryUpdates');
    if(/UID|unknown reviewed|special\/disabled|singleton already|invalid Nexus entry kind/i.test(msg))
        return t('The AI specified an invalid memory target. Nothing was saved.','STMemoryBooks_SlothWholeTargetInvalid');
    if(/source range|original collection source/i.test(msg))
        return t('The AI returned a range outside the selected messages. Nothing was saved.','STMemoryBooks_SlothWholeSourceInvalid');
    if(/keyword.*requires|no keywords|requires a recall keyword/i.test(msg))
        return t('A keyword-recalled memory needs a recall keyword. Nothing was saved.','STMemoryBooks_SlothWholeKeywordRequired');
    if(/rolled back|no changes remain/i.test(msg))
        return t('Saving failed. The original lorebooks were restored or unchanged.','STMemoryBooks_SlothWriteRestored');
    const fallback=phase?t('The operation failed during {{stage}}. ({{type}})','STMemoryBooks_SlothFailureStageDetail')
        .replace('{{stage}}',slothFailureStage(phase)).replace('{{type}}',
            ['TypeError','ReferenceError','RangeError','SyntaxError'].includes(error?.name)?error.name:'Error'):undefined;
    return formatSlothException(error,fallback);
}

export async function runNexusCollector({profileIndex, stConnectionProfileId, automaticChatKey='', signal, onSaveStart, onCancel, onBackground,
    range=null, batch=false, interactiveRange=false, presentResult=false, retry=null, guideConnection=false, onRangeOpen, onDeletionReset}={}) {
    typeof slothDebug !== "undefined" && slothDebug.record('collection.request', { automatic: Boolean(automaticChatKey), count: Array.isArray(range) ? range[1]-range[0]+1 : undefined, retry: Boolean(retry) });
    if(collectorBusy || isSlothRoleSyncPending()) {
        if (automaticChatKey) return {saved:false,reason:'busy'};
        throw new Error(t('A Sloth collection is already in progress.','STMemoryBooks_Runtime_ASlothCollectionIsAlreadyInProgress'));
    }
    collectorBusy=true;
    let progressChatKey = '';
    let attemptedAuto=null,attemptedRef=null;
    let completion=null, reportedFailure=null, progressDialog=null, retryInputs=null;
    let fallbackSaveWarning=null;
    const closeProgress = async () => {
        const dialog = progressDialog;
        progressDialog = null;
        await dialog?.close();
    };
    let collectionStartedAt=Date.now(),runMetric=null,commitStarted=false,committed=false,failurePhase='prepare';
    let undoHistory=null,previousUndoJournal=null;
    let lastRequest=null, responseValidated;
    const failureContext=()=>({
        requestPhase:lastRequest?.phase,requestStatus:lastRequest?.status,finishReason:lastRequest?.finishReason,
        responseValidated,saveStarted:commitStarted||committed,saveCompleted:committed,
        receiptVerified:runMetric?.receiptVerified,retryable:false,
    });
    try {
        signal?.throwIfAborted();
        const settings=extension_settings.STMemoryBooks;
        const ref=structuredClone(getCurrentStmbChatRef());
        const automatic=automaticChatKey ? getSlothAutomaticSettings(settings) : null;
        const localPreflight=interactiveRange||(!automatic&&!range&&!retry);
        const reviewSummaries=settings.moduleSettings?.slothSummaryReview===true;
        const reviewChoice=structuredClone(settings.moduleSettings?.slothReviewProfile??null);
        if(range!==null&&(!Array.isArray(range)||range.length!==2||!range.every(Number.isSafeInteger)||
            range[0]<0||range[0]>range[1]||range[1]>=chat.length||automatic))throw new Error(t('Invalid collection range.','STMemoryBooks_Runtime_InvalidCollectionRange'));
        const kind=automatic?'automatic':range||interactiveRange?'partial':'collect';
        const originalBoundary=interactiveRange?null:structuredClone(getSceneMarkers()?.slothManualBoundary??null);
        const reportProgress=(text,extra={})=>{
            setSlothCollectionProgress(progressChatKey,text,{kind,startedAt:collectionStartedAt,...extra});
            progressDialog?.update(extra.phase??1,text,extra.saving);
        };
        if(!automatic){
            progressChatKey=getStmbChatKey(ref);
            reportProgress(t('Preparing','STMemoryBooks_SlothMiniPreparing'));
        }
        if (automatic && (!automatic.enabled || getStmbChatKey(ref)!==automaticChatKey || ref?.type!=='character'))
            return {saved:false,reason:'inactive-chat'};
        if(ref.type!=='character')throw new Error(t('Sloth collection currently supports individual character chats only.','STMemoryBooks_Runtime_SlothCollectionCurrentlySupportsIndividualCharacterChatsOnly'));
        if (getMemoryBooksMode(settings, ref, getStmbChatKey(ref)) !== 'sloth') {
            if (automatic) return {saved:false,reason:'mode-inactive'};
            throw new Error(t('Choose Sloth mode in Memory Books settings first.', 'STMemoryBooks_ModeSlothRequired'));
        }
        if(hasLocalSlothUndoPending(getSceneMarkers(),ref)){
            if(automatic)return {saved:false,reason:'undo-pending'};
            throw new Error(t('Finish the interrupted undo in Memory Workshop first.','STMemoryBooks_SlothUndoPending'));
        }
        if(await checkSlothReceiptSource(ref)){
            if(automatic)return {saved:false,reason:'source-conflict'};
            throw Object.assign(new Error(t('After deleting messages, set the collection start again. For edits, review the source ranges in Memory Workshop.','STMemoryBooks_SlothSourceConflict')),{code:'STMB_SLOTH_SOURCE_CONFLICT'});
        }
        if(hasPendingSlothSideRename(ref)){
            if(automatic)return {saved:false,reason:'rename-pending'};
            assertSideRenameReady(ref);
        }
        const roles={
            memory:getNexusRoleResolutionForChatRef('memory',ref,settings),
            nexus:getNexusRoleResolutionForChatRef('nexus',ref,settings),
        };
        const initial=canStartNexusSetup(ref,settings);
        if(batch&&(!range||automatic||initial||getRunnableSlothSidePresets(settings,ref).some(preset=>!preset.trackerInterval)))
            throw new Error(t('Catch-up requires existing Nexus/Memory books, an explicit range, and no interactive Side Prompts. Run Side Prompts separately.','STMemoryBooks_Runtime_CatchupRequiresExistingNexusMemoryBooksAnExplicitRangeAndNoInteractiveSidePromptsRunSidePromptsSepar'));
        if (automatic && (initial || roles.memory.state!=='ready' || roles.nexus.state!=='ready' ||
            roles.memory.name===roles.nexus.name)) return {saved:false,reason:'books-unavailable'};
        if(!initial&&(roles.memory.state!=='ready'||roles.nexus.state!=='ready'||
            roles.memory.name===roles.nexus.name)) {
            throw new Error(t('Assign two existing, linked, different Nexus and Memory lorebooks first.','STMemoryBooks_Runtime_AssignTwoExistingLinkedDifferentNexusAndMemoryLorebooksFirst'));
        }
        const character=getActiveNexusRoleContext(settings).character;
        let roleNames=initial?(localPreflight?{memory:'',nexus:''}:await proposeNexusBookNames(character,ref.avatarUrl)):
            {memory:roles.memory.name,nexus:roles.nexus.name};
        if(initial&&!localPreflight){
            signal?.throwIfAborted();
            if(getStmbChatKey()!==getStmbChatKey(ref)||!canStartNexusSetup(ref,settings))throw slothWriteConflict();
        }
        if(!localPreflight)await assertInheritedSlothUndoClear(ref,getSceneMarkers());
        const previousAuto = automatic ? structuredClone(getSceneMarkers().slothAutomatic) : null;
        const checkpoint = previousAuto?.chatKey === automaticChatKey && previousAuto?.through < chat.length ?
            previousAuto : null;
        const countAutomaticTokens = automatic ? createAutomaticTokenCounter(getTokenCountAsync) : null;
        // Only use the byte bound for a known host tiktoken path. Remote and
        // other tokenizers always get the original exact check.
        const knownTiktoken = automatic?.mode === 'tokens' && main_api === 'openai' &&
            /^(?:gpt-[345](?:[.o-]|$)|o[134](?:-|$)|chatgpt-4o)/i.test(String(getTokenizerModel() || ''));
        const automaticUpperBound = knownTiktoken ? automaticByteBound : undefined;
        const through = getAutomaticCheckpointThrough(checkpoint,roleNames);
        const revision = automaticReadingRevision;
        const readingLength = chat.length;
        const publishReading = (reading, checkedThrough = through) => {
            if (revision !== automaticReadingRevision || getStmbChatKey() !== automaticChatKey || chat.length !== readingLength) return;
            automaticReading = {...reading,chatKey:automaticChatKey,...roleNames,mode:automatic.mode,
                length:readingLength,through:checkedThrough};
        };
        const thresholdMet = source => automaticCollectionDue({
            source,previous:checkpoint,books:roleNames,mode:automatic.mode,
            threshold:automatic.threshold,countTokens:countAutomaticTokens,upperBound:automaticUpperBound,
            onReading:publishReading,
        });
        // The chat receipt is enough to check an upper bound without fetching
        // either book at every reply. Saved older book entries can narrow this
        // set further, which is checked before starting an AI request.
        const pending = automatic ? activeSource(ref,null,roleNames,through).source : null;
        if (automatic && !await thresholdMet(pending)) return {saved:false,reason:'below-threshold'};
        const key=getStmbChatKey(ref);
        const readCollectionOrigin=async readSignal=>{
            readSignal?.throwIfAborted();
            if(localPreflight)await assertInheritedSlothUndoClear(ref,getSceneMarkers());
            readSignal?.throwIfAborted();
            // Ignore and discard legacy response files. No response is persisted.
            await discardLegacySlothResponse(ref);
            readSignal?.throwIfAborted();
            if(getStmbChatKey()!==key)throw slothWriteConflict();
            let originalBooks={nexus:{entries:{}},memory:{entries:{}}};
            if(!initial){
                const nexus=await loadServerWorld(roleNames.nexus,readSignal);
                readSignal?.throwIfAborted();
                const memory=await loadServerWorld(roleNames.memory,readSignal);
                originalBooks={nexus,memory};
            }
            readSignal?.throwIfAborted();
            if(getStmbChatKey()!==key)
                throw new Error(t('The chat changed while its lorebooks were loading. Start collection from the original chat.','STMemoryBooks_Runtime_TheChatChangedWhileItsLorebooksWereLoadingStartCollectionFromTheOriginalChat'));
            return {originalBooks};
        };
        const collectionHide = () => ({
            hideAfter: settings.moduleSettings?.slothHideAfter === true,
            keepRecent: normalizeSlothVisibleTail(settings.moduleSettings?.slothHideRecent),
        });
        const confirmedHide = !automatic && (!range || interactiveRange) ? collectionHide() : null;
        let selectedSource=null, oneTimeRequest='', origin;
        if(localPreflight){
            if(automatic||!chat.length) return {saved:false,reason:'no-source'};
            const profile=collectionProfile(settings,profileIndex,stConnectionProfileId);
            if(!profile)throw Object.assign(new Error(t('Choose an AI profile before starting Sloth collection.','STMemoryBooks_Runtime_ChooseAnAIProfileBeforeStartingSlothCollection')),{code:'STMB_AI_CONNECTION_REQUIRED'});
            const {sceneStart,sceneEnd}=getSceneMarkers()||{};
            const markedRange = Number.isSafeInteger(sceneStart) && Number.isSafeInteger(sceneEnd) &&
                sceneStart>=0 && sceneStart<=sceneEnd && sceneEnd<chat.length ? [sceneStart,sceneEnd] : null;
            const local=activeSource(ref,null,roleNames,-1,interactiveRange?[0,chat.length-1]:null,initial,true).source;
            if(!interactiveRange&&!local.length){
                const message=t('No new visible messages need collection.','STMemoryBooks_SlothNoSource');
                if(presentResult)completion={status:'empty',message};else toastr.info(message,'STMemoryBooks');
                return {saved:false,reason:'no-source'};
            }
            const localIds=interactiveRange?null:local.map(message=>message.id);
            const localFingerprint=localIds?fingerprintSlothChat(chat,localIds):null;
            if(interactiveRange)onRangeOpen?.();
            const confirmed=await confirmSlothSourceRange(local,signal,{
                profile,settings,roleNames,reviewSummaries,createOnSave:initial,...confirmedHide,interactiveRange,localPreview:true,chatLength:chat.length,
                markedRange,prepareRange:(selected,preview)=>{
                    signal?.throwIfAborted();
                    if(getStmbChatKey()!==key)throw slothWriteConflict();
                    const selection=activeSource(ref,null,roleNames,-1,selected,initial,true);
                    if(selection.source.length!==preview.length||selection.source.some((message,index)=>{
                        const shown=preview[index];
                        return message.id!==shown.id||message.mes!==shown.mes||message.name!==shown.name||
                            message.is_user!==shown.is_user||message.send_date!==shown.send_date;
                    }))throw slothWriteConflict();
                    const ids=selection.source.map(message=>message.id);
                    return {range:selected,selection,fingerprint:fingerprintSlothChat(chat,ids)};
                },
            });
            if(!confirmed) return {saved:false,reason:'range-cancelled'};
            signal?.throwIfAborted();
            range=confirmed.range??range;
            oneTimeRequest=confirmed.oneTimeRequest??'';
            const previewIds=interactiveRange?confirmed.selection.source.map(message=>message.id):localIds;
            const previewFingerprint=interactiveRange?confirmed.fingerprint:localFingerprint;
            const verifyPreview=()=>{
                signal?.throwIfAborted();
                if(getStmbChatKey()!==key||fingerprintSlothChat(chat,previewIds)!==previewFingerprint||
                    (!range&&stringify(getSceneMarkers()?.slothManualBoundary??null)!==stringify(originalBoundary)))
                    throw slothWriteConflict();
            };
            verifyPreview();
            // No lorebook or retired-response file is read just to open or edit
            // the range picker. Show the ordinary cancellable preparation stage
            // before doing the authoritative collection reads.
            collectionStartedAt=Date.now();
            if(presentResult&&onCancel)progressDialog=openSlothCollectionProgress(onCancel,collectionStartedAt);
            reportProgress(t('Preparing','STMemoryBooks_SlothMiniPreparing'),{phase:0});
            if(interactiveRange&&hasSlothDeletionWork()){
                const verifyPicker=()=>{
                    signal?.throwIfAborted();
                    if(getStmbChatKey()!==key)throw slothWriteConflict();
                    if(!collectorBusy||extension_settings.STMemoryBooks!==settings||
                        getMemoryBooksMode(settings,ref,key)!=='sloth'||hasLocalSlothUndoPending(getSceneMarkers(),ref)||
                        getSlothSourceConflict(getSceneMarkers(),key))throw slothWriteConflict();
                    assertSideRenameReady(ref);
                };
                if(await reconcileSlothDeletionQueue(false,verifyPicker))await onDeletionReset?.();
                verifyPicker();
                if(isSlothRoleSyncPending())throw slothWriteConflict();
                verifyPreview();
            }
            if(initial){
                if(!canStartNexusSetup(ref,settings))throw slothWriteConflict();
                roleNames=await proposeNexusBookNames(character,ref.avatarUrl);
                verifyPreview();
                if(!canStartNexusSetup(ref,settings))throw slothWriteConflict();
            }else assertSlothBookRoles(ref,roleNames);
            origin=await readCollectionOrigin(signal);
            verifyPreview();
            selectedSource=activeSource(ref,origin.originalBooks.memory,roleNames,-1,range,initial);
            const previewSet=new Set(previewIds);
            // The authoritative books may exclude already-collected source,
            // but can never expand the user's approved local selection.
            if(selectedSource.source.some(message=>!previewSet.has(message.id)))throw slothWriteConflict();
        }else{
            origin=await readCollectionOrigin(signal);
        }
        const {originalBooks}=origin;
        const {source,prior,reviewed}=selectedSource??activeSource(ref,originalBooks.memory,roleNames,-1,range,initial);
        const liveSource=source;
        if(!source.length){
            if(!automatic){
                const message=t('No new visible messages need collection.','STMemoryBooks_SlothNoSource');
                if(presentResult)completion={status:'empty',message};else toastr.info(message,'STMemoryBooks');
            }
            return {saved:false,reason:'no-source'};
        }
        const booksFingerprint=[digestSlothSnapshot(originalBooks.nexus),digestSlothSnapshot(originalBooks.memory)];
        const sourceIds=source.map(s=>s.id);
        const fingerprintOptions=undefined;
        const fingerprint=fingerprintSlothChat(chat,sourceIds,fingerprintOptions);
        const profile=collectionProfile(settings, profileIndex, stConnectionProfileId);
        if(!profile)throw Object.assign(new Error(t('Choose an AI profile before starting Sloth collection.','STMemoryBooks_Runtime_ChooseAnAIProfileBeforeStartingSlothCollection')),{code:'STMB_AI_CONNECTION_REQUIRED'});
        const reviewProfile=reviewSummaries?resolveSlothReviewProfile(settings,profile,reviewChoice):profile;
        const characterContext=initialCharacterContext(character);
        const insertionPositions=getSlothInsertionPositions(settings.moduleSettings);
        const nexusOptions={detailRecallMode:settings.moduleSettings?.nexusDetailRecallMode==='keyword'?'keyword':'vector',recallModes:structuredClone(settings.moduleSettings?.nexusRecallModes),position:insertionPositions.nexus};
        const checkOrigin=()=>{
            assertSideRenameReady(ref);
            assertSlothLegacyCoverage(reviewed);
            if(!range&&stringify(getSceneMarkers()?.slothManualBoundary??null)!==stringify(originalBoundary))throw slothWriteConflict();
            if (automatic) {
                const now = getSlothAutomaticSettings(extension_settings.STMemoryBooks);
                if (!now.enabled || now.mode !== automatic.mode || now.threshold !== automatic.threshold)
                    throw new Error(t('Automatic collection settings changed.','STMemoryBooks_Runtime_AutomaticCollectionSettingsChanged'));
            }
            if(!initial)return assertOrigin(ref,roleNames,sourceIds,fingerprint,fingerprintOptions);
            if(getStmbChatKey()!==getStmbChatKey(ref)||!canStartNexusSetup(ref,settings)||
                initialCharacterContext(getActiveNexusRoleContext(settings).character)!==characterContext||
                fingerprintSlothChat(chat,sourceIds)!==fingerprint) {
                throw Object.assign(new Error(t('The original chat, character or lorebook setup changed. Verify it before retrying.','STMemoryBooks_Runtime_TheOriginalChatCharacterOrLorebookSetupChangedVerifyItBeforeRetrying')),{code:'STMB_SLOTH_ORIGIN_CHANGED'});
            }
        };
        const checkBeforeSave=()=>{
            signal?.throwIfAborted();
            checkOrigin();
        };
        checkBeforeSave();
        // Check the authoritative pending range before spending time splitting the
        // source. An identical preflight needs neither a second count nor a join.
        if (automatic) {
            const remaining = source.filter(message => message.id > through);
            if ((remaining.length !== pending.length ||
                remaining.some((message,i)=>message.id !== pending[i]?.id || message.mes !== pending[i]?.mes)) &&
                !await thresholdMet(remaining)) return {saved:false,reason:'below-threshold'};
        }
        checkBeforeSave();
        const currentChunk=source;
        checkBeforeSave();
        // The approved input is never silently reduced. If a full request fails the
        // pre-dispatch capacity check, collectWithAdaptiveSource processes smaller windows
        // in memory before the existing review and verified commit.
        if(retry&&!automatic)oneTimeRequest=retry.oneTimeRequest;
        const partialSource=source.at(-1).id<chat.length-1;
        const draftBinding={chatKey:key,roles:roleNames,source:currentChunk.map(m=>m.id),fingerprint:digestSlothSnapshot(fingerprint),books:booksFingerprint};
        const requestConfig=presentResult?stringify([profile,reviewChoice,reviewSummaries,confirmedHide??collectionHide(),getActiveSlothSummaryPreset(settings)]):'';
        if(retry&&(stringify(draftBinding)!==retry.binding||requestConfig!==retry.requestConfig))throw slothWriteConflict();
        const autoAttempt=automatic ? {chatKey:automaticChatKey,through:sourceIds.at(-1),books:roleNames,
            status:'running',attemptId:Date.now()} : null;
        const autoWindow=autoAttempt && partialSource ? {attempt:autoAttempt,through:currentChunk.at(-1).id} : null;
        if (automatic) {
            await readReviewedChat(ref,sourceIds,fingerprint);
            await patchVerifiedSlothMetadata(ref,markers=>{
                checkOrigin();
                if (stringify(markers.slothAutomatic)!==stringify(previousAuto))
                    throw new Error(t('Automatic collection already advanced for this chat.','STMemoryBooks_Runtime_AutomaticCollectionAlreadyAdvancedForThisChat'));
                return {...markers,slothAutomatic:autoAttempt};
            });
            attemptedAuto=autoAttempt;attemptedRef=ref;
            invalidateSlothAutomaticProgress();
        } else if (!presentResult) {
            toastr.info(t('Analyzing causal events in the unsaved chat...','STMemoryBooks_SlothAnalyzing'),'STMemoryBooks');
        }
        // Record eligible collection chunks, not idle automatic threshold checks.
        if(!progressDialog)collectionStartedAt=Date.now();
        progressChatKey=getStmbChatKey(ref);
        runMetric=createSlothCollectionRun({ids:currentChunk.map(message=>message.id),startedAt:collectionStartedAt,automatic:!!automatic,replayed:false,initial,partialSource,reviewSummaries,evidencePolicyVersion:null});
        if(presentResult&&onCancel&&!progressDialog){
            progressDialog=openSlothCollectionProgress(onCancel,collectionStartedAt);
        }
        reportProgress(t('Preparing','STMemoryBooks_SlothMiniPreparing'),{phase:0});
        const onRequestMetric=metric=>{
            lastRequest=metric;
            responseValidated=undefined;
            addSlothRequestMetric(runMetric,metric);
        };
        // Also refuse a new paid request/replay if the loaded chat is already stale.
        await readCurrentSlothChatForWrite(ref);
        checkBeforeSave();
        progressChatKey = getStmbChatKey(ref);
        const showProgress = (source, key,extra={}) => reportProgress(t(source,key),extra);
        const approvedSidePresets=automatic?[]:getRunnableSlothSidePresets(settings,ref).filter(preset=>!preset.trackerInterval);
        const preparedSideDestinations=approvedSidePresets.length?
            await prepareSlothSideDestinations(ref,approvedSidePresets,signal,checkBeforeSave):null;
        // An initial setup may become side-only, depending on the collection.
        // Existing stories have a known scope, so check all targets now.
        if(preparedSideDestinations&&!initial)
            prepareSlothSideTargets(ref,roleNames,approvedSidePresets,preparedSideDestinations,{ids:sourceIds},checkBeforeSave);
        checkBeforeSave();
        // Preparation is the only blocking progress view. The existing
        // shared chat-top-bar and mini-menu status owns the rest of the run.
        await closeProgress();
        await onBackground?.();
        checkBeforeSave();
        if(presentResult)retryInputs={binding:stringify(draftBinding),requestConfig,oneTimeRequest};
        failurePhase='request';
        let splitProgress='';
        const collection=await collectWithAdaptiveSource({
            messages:currentChunk,initial,partialSource,initialState:originalBooks,signal,verifyOrigin:checkBeforeSave,
            countSourceTokens:getTokenCountAsync,
            // Chat-completion token counts are keyed by the native tokenizer model.
            // Other API modes keep their existing counting path.
            getSourceTokenContext:()=>main_api==='openai'?getTokenizerModel():null,
            onBatch:({start,end,done,total})=>{
                failurePhase='request';
                splitProgress='#'+start+'–#'+end+' ('+done+'/'+total+')';
                reportProgress(t('Collecting memories','STMemoryBooks_SlothRunInProgress')+' · '+splitProgress);
            },
            run:(messages,books,window)=>composeWholeSlothCollection({nexus:books.nexus,memory:books.memory,
                messages,profile,settings,characterContext,signal,...window,
                revisitedOpen:(prior.openRanges?.length?messages.filter(message=>
                    prior.openRanges.some(([a,b])=>a<=message.id&&message.id<=b)&&
                    prior.savedRanges?.some(([a,b])=>a<=message.id&&message.id<=b)).map(message=>message.id):[]),
                reviewSummaries,reviewProfile,verifyOrigin:checkBeforeSave,onRequestMetric,oneTimeRequest,
                onPhase:(source,key)=>{
                    if(key==='STMemoryBooks_SlothMiniWaiting')failurePhase='request';
                    else if(key==='STMemoryBooks_SlothMiniProcessingResponse')failurePhase='response';
                    else if(key==='STMemoryBooks_SlothMiniReviewing')failurePhase='review';
                    if(splitProgress)reportProgress(t(source,key)+' · '+splitProgress);
                    else showProgress(source,key);
                }}),
            advance:(books,result)=>{
                failurePhase='stage';
                // Only temporary drafts. Keep the original snapshot and commit path unchanged.
                const nexus=result.edits.length?stageWholeSlothNexus(books.nexus,result.edits,
                    book=>createWorldInfoEntry(roleNames.nexus,book),nexusOptions):{staged:books.nexus,changes:[]};
                const memory=result.scenes.length?stageMemoryScenes(books.memory,result.scenes,
                    book=>createWorldInfoEntry(roleNames.memory,book),{chatId:String(ref.fileName||''),
                        olderMode:settings.moduleSettings?.nexusOlderSceneMode==='keyword'?'keyword':'vector',position:insertionPositions.memory}).staged:books.memory;
                runMetric.stagedBatches=(runMetric.stagedBatches??0)+1;
                return {state:{nexus:nexus.staged,memory},changes:nexus.changes,held:nexus.held};
            }
        });
        failurePhase='stage';
        checkBeforeSave();
        const {scenes,reviewFailed=false,skippedScenes=0}=collection;
        const nexusStage=collection.preparedNexus??(collection.edits.length?stageWholeSlothNexus(originalBooks.nexus,collection.edits,
            book=>createWorldInfoEntry(roleNames.nexus,book),nexusOptions):null);
        const edits=nexusStage?.changes??[],heldNexus=nexusStage?.held??[];
        const skippedNexusEdits=(collection.skippedNexusEdits??0)+heldNexus.length;
        if(heldNexus.length)runMetric.counts.nexusHeld=heldNexus.length;
        Object.assign(runMetric.counts,{sceneProposed:collection.collectionProposals?.scenes??null,nexusProposed:collection.collectionProposals?.nexusEdits??null,sceneAccepted:null,nexusAccepted:null,pendingMessages:collection.pendingRanges?.reduce((n,[start,end])=>n+end-start+1,0)??null,sideSaved:0});
        const {hideAfter,keepRecent}=confirmedHide??collectionHide();
        const approval={hideRanges:hideAfter?getSlothHideRanges(scenes,chat,keepRecent,collection.openRanges):[],keepRecent};
        const coverageSummary = () => {
            const stored = scenes.flatMap(scene => scene.collectedRanges ?? scene.segments).sort(([a],[b]) => a-b);
            const covered = [], remaining = [];
            const previous=prior.savedRanges||[];
            let i=0,j=0;
            for(const {id} of source){
                while(i<stored.length&&stored[i][1]<id)i++;
                while(j<previous.length&&previous[j][1]<id)j++;
                if(i<stored.length&&stored[i][0]<=id)covered.push(id);
                else if(!(j<previous.length&&previous[j][0]<=id))remaining.push(id);
            }
            const inChunk=new Set(currentChunk.map(message=>message.id));
            const unclassified=remaining.filter(id=>(collection.unclassifiedRanges??[]).some(([a,b])=>a<=id&&id<=b));
            const openRanges=prior.openRanges?.length?nextSlothReceiptOpenRanges(prior,stored,collection.openRanges??[],chat.length):collection.openRanges??[];
            return {savedRanges:slothSourceRanges(covered),remainingRanges:slothSourceRanges(remaining),remainingCount:remaining.length,
                remainingInRange:remaining.filter(id=>inChunk.has(id)).length,unclassifiedRanges:slothSourceRanges(unclassified),openRanges};
        };
        runMetric.counts.pendingMessages=coverageSummary().remainingInRange;

        showProgress('Validating','STMemoryBooks_SlothValidating');
        if(!scenes.length&&!edits.length&&!approvedSidePresets.length){
            if(heldNexus.length)Object.assign(runMetric.counts,{sceneAccepted:0,nexusAccepted:0});
            const message=t('There are no completed events or Nexus changes to save.','STMemoryBooks_SlothNoCompleted');
            if(heldNexus.length){
                await patchNexusHolds(ref,markers=>{
                    checkBeforeSave();
                    return appendNexusHolds(markers,heldNexus,ref,roleNames,'',initial);
                });
            }
            if(!automatic&&!presentResult)toastr.info(message,'STMemoryBooks');
            runMetric.status=heldNexus.length?'held':'empty';
            if(presentResult)completion={status:runMetric.status,message,heldNexus,...coverageSummary()};
            Object.assign(runMetric.counts,{sceneCreated:0,sceneReused:0,nexusCreated:0,nexusUpdated:0,nexusEditsSaved:0});
            await settleSlothAutoAttempt(attemptedRef,attemptedAuto,'checked');
            return {saved:false,reason:'no-complete-events-or-deltas'};
        }

        const states=[];
        let collectionPreview;
        let savedEntries=[],nexusChanges=[],reusedScenes=0,keywordlessRotation=0;
        const createMain=initial&&(scenes.length>0||edits.length>0);
        if(scenes.length||createMain) {
            const memoryStage=scenes.length?stageMemoryScenes(originalBooks.memory,scenes,
                book=>createWorldInfoEntry(roleNames.memory,book),{
                    chatId:String(ref.fileName||''),
                    olderMode:settings.moduleSettings?.nexusOlderSceneMode==='keyword'?'keyword':'vector',position:insertionPositions.memory,
                }):null;
            const staged=memoryStage?.staged??structuredClone(originalBooks.memory);
            if(memoryStage){
                savedEntries=memoryStage.writes.filter(write=>!write.reused).map(({uid})=>staged.entries[uid]);
                reusedScenes=memoryStage.writes.filter(write=>write.reused).length;
                keywordlessRotation=memoryStage.keywordless?.length??0;
            }
            states.push({name:roleNames.memory,original:originalBooks.memory,staged});
        }
        if(edits.length||createMain) {
            nexusChanges=edits;
            states.push({name:roleNames.nexus,original:originalBooks.nexus,staged:nexusStage?.staged??structuredClone(originalBooks.nexus)});
        }
        if(createMain){
            for(const state of states){
                state.isNew=true;
                const other=state.name===roleNames.nexus?'memory':'nexus';
                state.staged.extensions={stmbNexusSetup:{version:1,avatar:ref.avatarUrl,
                    role:other==='memory'?'nexus':'memory',pairedBook:roleNames[other]}};
            }
        }
        responseValidated=true;
        Object.assign(runMetric.counts,{sceneAccepted:scenes.length,nexusAccepted:edits.length});
        let sidePromptsSaved=0,savedSideBindings=[];
        let verifySide=()=>{};
        if(approvedSidePresets.length){
            failurePhase='side';
            await closeProgress();
            showProgress('Writing Side Prompts','STMemoryBooks_SlothSideProgress');
            const side=await runReviewedSlothSidePrompts({ref,roles:initial&&!createMain?getSlothSideRunRoles(ref,settings):roleNames,
                profile,signal,presets:approvedSidePresets,onRequestMetric,prepareOnly:true,baseStates:states,preparedDestinations:preparedSideDestinations,
                nexusDraft:states.find(s=>s.name===roleNames.nexus)?.staged??originalBooks.nexus,
                verifyOrigin:checkBeforeSave,verifySource:()=>readReviewedChat(ref,sourceIds,fingerprint),
                onProgress:(message,extra)=>reportProgress(message,extra),
                source:{ids:sourceIds,entry:{content:scenes.map(scene=>scene.content).join('\n\n')}}});
            if(side.reason==='cancelled'){
                runMetric.status='cancelled';
                return {saved:false,reason:'cancelled'};
            }
            verifySide=side.verifyDestinations??verifySide;
            sidePromptsSaved=side.count??0;
            savedSideBindings=side.savedSideBindings??[];
            for(const state of side.states??[]){
                const index=states.findIndex(s=>s.name===state.name);
                if(index<0)states.push(state);
                else states[index]={...states[index],staged:state.staged,autoLink:state.autoLink||states[index].autoLink};
            }
        }
        if(!states.length){
            runMetric.status='empty';
            if(presentResult)completion={status:'empty',message:t('No new details to save.','STMemoryBooks_SlothSideNoDetails'),...coverageSummary()};
            return {saved:false,reason:'no-complete-events-or-deltas'};
        }
        // Manual UI collection approves the whole prepared operation. Neither
        // preview nor translation writes a book, receipt, undo record or Hide.
        if(presentResult&&!automatic&&!batch&&(savedEntries.length||nexusChanges.length||reusedScenes)){
            await closeProgress();
            showProgress('Review collected memories','STMemoryBooks_SlothRunReviewTitle');
            collectionPreview=createCollectionPreviewCache();
            const decision=await showSlothCollectionResult({
                status:'review',scenes:savedEntries,reused:reusedScenes,nexusChanges,heldNexus,sideCount:sidePromptsSaved,
                hideAfter,hiddenMessages:approval.hideRanges.reduce((n,[a,b])=>n+b-a+1,0),
                hiddenRanges:approval.hideRanges,...coverageSummary(),
            },{
                review:true,signal,show:popup=>showWorkshopPopup(popup,{ref,signal,translationCache:collectionPreview,
                    verifyOrigin:()=>{checkBeforeSave();verifySide();}}),
            });
            if(decision!=='save'){
                runMetric.status='cancelled';
                completion=null;
                return {saved:false,reason:'review-cancelled'};
            }
            checkBeforeSave();
        }
        failurePhase='stage';
        showProgress('Saving', 'STMemoryBooks_Jobs_Saving',{phase:2});
        verifySide();
        await readReviewedChat(ref,sourceIds,fingerprint,{...fingerprintOptions,requireCurrentChat:true,verifyStored: stored => {
            const storedCoverage=initial?null:getSlothLegacyCoverage(stored[0].chat_metadata.STMemoryBooks,getStmbChatKey(ref),roleNames);
            if (stringify(storedCoverage) !== stringify(reviewed)) throw Object.assign(new Error(t('The reviewed ranges changed during collection.','STMemoryBooks_Runtime_TheReviewedRangesChangedDuringCollection')),{code:'STMB_SLOTH_COVERAGE_CHANGED'});
            assertSlothLegacyCoverage(reviewed,stored.slice(1));
            if(!range&&stringify(stored[0].chat_metadata.STMemoryBooks?.slothManualBoundary??null)!==stringify(originalBoundary))throw slothWriteConflict();
        }});
        signal?.throwIfAborted();
        if(scenes.length||edits.length){
            // Manual undo is available independently of automatic deletion rollback.
            // Unchanged role books also bind the inverse to the whole story.
            const currentMarkers=structuredClone(getSceneMarkers()||{});
            if(createMain){
                // A newly created pair has no preceding collection. Do not
                // resurrect the receipt of a deleted/replaced older pair.
                delete currentMarkers.slothCollection;
                if(currentMarkers.slothLegacyCoverage){
                    const legacy={...currentMarkers.slothLegacyCoverage};delete legacy[legacyPairKey(roleNames)];
                    currentMarkers.slothLegacyCoverage=legacy;
                }
            }
            const priorReceipt=currentMarkers.slothCollection;
            if(!priorReceipt||(priorReceipt.chatKey===key&&stringify(priorReceipt.books)===stringify({nexus:roleNames.nexus,memory:roleNames.memory}))){
                const id=globalThis.crypto?.randomUUID?.()||'undo-'+Date.now()+'-'+Math.random().toString(36).slice(2);
                const roles={nexus:roleNames.nexus,memory:roleNames.memory};
                const undoBaseline=state=>state.isNew?{...state,original:{...structuredClone(state.staged),entries:{}}}:state;
                const undoStates=['nexus','memory'].map(role=>undoBaseline(states.find(state=>state.name===roles[role])||
                    {name:roles[role],original:originalBooks[role],staged:originalBooks[role]}));
                // Optional history failure must not discard a valid paid collection.
                try {
                    let journal=createSlothUndoJournal({id,chatKey:key,roles,states:undoStates,chat,
                        sourceIds:currentChunk.map(m=>m.id),markers:currentMarkers,chatIds:[ref.fileName,ref.chatId],
                        hideRanges:approval.hideRanges},sha256);
                    for(const state of states.filter(s=>!undoStates.some(u=>u.name===s.name)))journal=appendSlothUndoBook(journal,undoBaseline(state),sha256);
                    const handle=await readUndoHistory(ref);
                    previousUndoJournal=handle.journal;
                    await writeUndoHistory(handle,journal);
                    undoHistory=handle;
                } catch(error) {
                    console.warn('🦥 STMemoryBooks','Collection will be saved without optional undo history.',error);
                }
                checkBeforeSave();await readCurrentSlothChatForWrite(ref);checkBeforeSave();
            }
        }
        onSaveStart?.();
        showProgress('Saving', 'STMemoryBooks_Jobs_Saving',{phase:2,saving:true});
        failurePhase='save';
        commitStarted=true;
        typeof slothDebug !== "undefined" && slothDebug.record('collection.save.start',{count:scenes.length, editCount:edits.length});
        const verifyOrigin=()=>{checkBeforeSave();verifySide();};
        const outcome=createMain&&states.length===2&&!states.some(s=>s.autoLink)?
            await saveInitialNexusCollection(states,{ref,roleNames,checkOrigin:verifyOrigin,settings}):
            await savePreparedSlothOperation(states,{ref,verifyOrigin,initial:createMain,roleNames,settings,
                verifyLinked:createMain?()=>assertOrigin(ref,roleNames,sourceIds,fingerprint):verifyOrigin});
        commitStarted=false;committed=true;
        failurePhase='receipt';
        const newNexus=new Set(nexusChanges.filter(change=>change.action==='create').map(change=>change.uid));
        const updatedNexus=new Set(nexusChanges.filter(change=>change.action!=='create'&&!newNexus.has(change.uid)).map(change=>change.uid));
        Object.assign(runMetric.counts,{sceneCreated:savedEntries.length,sceneReused:reusedScenes,nexusCreated:newNexus.size,nexusUpdated:updatedNexus.size,nexusEditsSaved:nexusChanges.length});
        if(presentResult)completion={status:'saved',scenes:savedEntries,reused:reusedScenes,nexusChanges,heldNexus,hideAfter,skippedScenes,skippedNexusEdits,
            hiddenMessages:hideAfter?null:0,...coverageSummary()};

        let receiptVerified=!scenes.length&&!edits.length;
        if(receiptVerified&&heldNexus.length){
            await patchNexusHolds(ref,markers=>{
                checkBeforeSave();
                return appendNexusHolds(markers,heldNexus,ref,roleNames,'',initial);
            });
        }
        if(scenes.length||edits.length){
            try {
                await updateCollectedLedger(prior,scenes,ref,roleNames,sourceIds,fingerprint,autoWindow,fingerprintOptions,edits.length?currentChunk.at(-1)?.id:undefined,undoHistory?.journal?.id,createMain,heldNexus,collection.openRanges??[]);
                receiptVerified=true;
                if (!automatic || autoWindow) invalidateSlothAutomaticProgress();
            } catch (error) {
                if(typeof slothDebug!=='undefined')runMetric.failure=slothDebug.error('collection.receipt.failed',error,
                    {...failureContext(),phase:'receipt',receiptVerified:false},'warning');
            }
        }
        runMetric.receiptVerified=scenes.length||edits.length?receiptVerified:null;
        failurePhase='hide';
        const hideRanges = approval.hideRanges.length ? getSlothHideRanges(scenes,chat,approval.keepRecent,collection.openRanges) : [];
        let hiddenMessages=0;
        if (!receiptVerified) hiddenMessages=hideRanges.length?null:0;
        else if (hideRanges.length) {
            try {
                let remaining = [...sourceIds];
                assertOrigin(ref,roleNames,remaining,fingerprint,fingerprintOptions);
                for (const [start,end] of hideRanges) {
                    const expected = fingerprintSlothChat(chat,remaining.filter(id=>id<start||id>end),fingerprintOptions);
                    await readCurrentSlothChatForWrite(ref);
                    await hideChatMessageRange(start,end,false);
                    remaining = remaining.filter(id=>id<start||id>end);
                    assertOrigin(ref,roleNames,remaining,expected,fingerprintOptions);
                }
                await readReviewedChat(ref,sourceIds,fingerprint,{allowHidden:true},hideRanges);
                hiddenMessages=hideRanges.reduce((count,[start,end])=>count+end-start+1,0);
            } catch (error) {
                hiddenMessages=null; // no claim about an unverified partial Hide
                if(typeof slothDebug!=='undefined')runMetric.failure=slothDebug.error('collection.hide.failed',error,
                    {...failureContext(),phase:'hide'},'warning');
            }
        }
        failurePhase='finalize';
        for(const {name} of states){
            try{await Promise.resolve(reloadEditor(name));}
            catch(error){console.warn('🦥 STMemoryBooks', 'Memory Books editor refresh failed.',error);}
        }
        await settleSlothAutoAttempt(attemptedRef,attemptedAuto,receiptVerified?'saved':'failed');
        runMetric.counts.sideSaved=sidePromptsSaved;
        let budgetChanges;
        if(receiptVerified && (savedEntries.length||nexusChanges.length) &&
            (settings.moduleSettings?.applyStloBudget===true || settings.moduleSettings?.translateCollected===true)){
            try {
                budgetChanges=await notifyCollected({options:settings.moduleSettings,roles:roleNames,states,scenes:savedEntries,edits:nexusChanges,preview:collectionPreview});
            }catch(error){slothDebug.error('companion.notify.failed',error);}
        }
        if(undoHistory?.journal.phase==='prepared'&&receiptVerified&&!reviewFailed&&hiddenMessages!==null){
            try{
                assertSlothBookRoles(ref,roleNames);
                const stored=await readCurrentSlothChatForWrite(ref);
                // Budget metadata belongs to the book, not to the collected
                // entries. Bind both undo hashes to the verified header delta.
                const journal=undoHistory.journal;
                for(const {name,patch} of budgetChanges??[]){
                    const role=name===roleNames.memory?'memory':name===roleNames.nexus?'nexus':null;
                    if(!role)continue;
                    const state=states.find(s=>s.name===name);
                    const staged=state?.staged??originalBooks[role];
                    const original=state?.isNew?{...staged,entries:{}}:state?.original??originalBooks[role];
                    const index=journal.books.findIndex(b=>b.name===name);
                    if(index>=0)journal.books[index]=bookInverse({name,original:{...original,...patch},staged:{...staged,...patch}},sha256);
                }
                const ready=readySlothUndoJournal(journal,stored[0].chat_metadata.STMemoryBooks?.slothCollection,sha256);
                validateSlothUndoOrigin(ready,{chatKey:key,roles:ready.roles,markers:getSceneMarkers(),chat},sha256);
                await writeUndoHistory(undoHistory,ready);
                if(completion)completion.undoId=ready.id;
            }catch(error){if(typeof slothDebug!=='undefined')slothDebug.error('undo.history.failed',error,failureContext(),'warning');}
        }
        // Every requested lorebook write was verified above. Receipt/Hide
        // warnings must not turn a committed collection into an AI retry.
        runMetric.status=heldNexus.length?'partial':'saved';
        if(savedSideBindings.length)await persistSlothSavedSideBindings(ref,savedSideBindings);
        receiptVerified && typeof slothDebug !== "undefined" && slothDebug.record('collection.saved',{count:savedEntries.length, editCount:nexusChanges.length, hasReceipt:receiptVerified, hiddenMessages, sideSaved:sidePromptsSaved});
        if((keywordlessRotation||hasSlothKeywordlessWrites(states))&&receiptVerified)
            toastr.warning(keywordlessRotation?t('Older Scenes without keywords: {{count}}. Add keywords in World Info for keyword recall.','STMemoryBooks_Workshop_MissingKeys').replace('{{count}}',keywordlessRotation):t('Saved memories without recall keywords may not be recalled by keyword search.','STMemoryBooks_SlothSavedWithoutKeywords'),'STMemoryBooks');
        const postSaveWarning=!receiptVerified
            ?t('Memories were saved, but collection history could not be verified. Check the lorebooks before retrying.','STMemoryBooks_SlothSavedReceiptFailed')
            :hiddenMessages===null?t('The memories are saved. Check which messages were hidden before trying again.','STMemoryBooks_SlothHideInterrupted'):null;
        if(postSaveWarning){
            // A result dialog already carries this warning; show a toast only
            // for direct/background runs or if the dialog cannot be displayed.
            if(completion)fallbackSaveWarning=postSaveWarning;
            else toastr.warning(postSaveWarning,'STMemoryBooks');
        }
        if(heldNexus.length&&!completion&&!postSaveWarning)toastr.warning(t('Review held Nexus proposals in Memory Books.','STMemoryBooks_NexusHoldHint'),'STMemoryBooks');
        if(!automatic&&!postSaveWarning&&!heldNexus.length)toastr.success(t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks'),'STMemoryBooks');
        if(completion)Object.assign(completion,{status:runMetric.status,hiddenMessages,
            hiddenRanges:hiddenMessages?hideRanges:[],message:postSaveWarning,canRetry:false});
        // Catch-up may advance only if this entire requested eligible source
        // was committed. The collector can split a range to fit its AI budget,
        // or retain unfinished Scenes; neither case is a completed chunk.
        const rangeCompleted=batch&&receiptVerified&&!reviewFailed&&hiddenMessages!==null&&
            liveSource.every(({id})=>scenes.some(event=>(event.collectedRanges??event.segments).some(([start,end])=>id>=start&&id<=end)));
        return {saved:true,scenes:scenes.length,nexusEdits:edits.length,skippedScenes,skippedNexusEdits,
            receiptVerified,sidePromptsSaved,hiddenMessages,inputTokens:collection.inputTokens,inputTokensExact:collection.inputTokensExact,result:outcome,
            ...(batch?{rangeCompleted}:{})};
    }catch(error){
        // A rejected or fully compensated collection must not replace the
        // preceding successful collection's undo journal.
        if(undoHistory&&!committed&&!error?.partialRecovery){
            try{await writeUndoHistory(undoHistory,previousUndoJournal);}
            catch(restoreError){if(typeof slothDebug!=='undefined')slothDebug.error('undo.restore.failed',restoreError);}
        }
        if(runMetric){
            runMetric.status=commitStarted||committed?'failed':error?.code==='STMB_SLOTH_INPUT_BUDGET'?'blocked':signal?.aborted?'cancelled':'failed';
        }
        const canRetry=!!(presentResult&&runMetric?.status==='failed'&&!committed&&!error?.partialRecovery&&retryInputs&&progressChatKey===getStmbChatKey());
        if(!signal?.aborted||commitStarted||committed||error?.partialRecovery){
            if(typeof error?.code==='string'&&/^STMB_SLOTH_(OUTPUT_|EMPTY_RESPONSE|MALFORMED_JSON|SOURCE_RANGE|SCENE_BODY|SCENE_FORMAT|NEXUS_)/.test(error.code))responseValidated=false;
            const failure=reportSlothCollectionFailure(error,failurePhase,{...failureContext(),retryable:canRetry,
                recovery:error?.partialRecovery?'unverified':commitStarted&&error?.partialRecovery===false?'restored-or-unchanged':undefined});
            if(runMetric)runMetric.failure=failure;
        }
        await settleSlothAutoAttempt(attemptedRef,attemptedAuto,'failed');
        if(signal?.aborted&&!commitStarted&&!committed&&!error?.partialRecovery){
            completion=null;
            throw error;
        }
        // Interactive callers can open the exact AI setting after the progress dialog closes.
        // Do not redirect background runs, provider failures, review/side requests or saved work.
        if(guideConnection&&!automaticChatKey&&!signal?.aborted&&!commitStarted&&!committed&&!error?.partialRecovery&&
            ['prepare','request'].includes(failurePhase)&&['STMB_AI_CONNECTION_REQUIRED','STMB_AI_MODEL_REQUIRED'].includes(error?.code)){
            completion=null;
            return {saved:false,reason:'ai-configuration',configurationCode:error.code};
        }
        if(presentResult&&runMetric&&progressChatKey===getStmbChatKey()){
            completion={...completion,status:runMetric.status,canRetry,
                message:committed?t('Memories were saved, but collection history could not be verified. Check the lorebooks before retrying.','STMemoryBooks_SlothSavedReceiptFailed'):
                    signal?.aborted?t('Memory collection canceled.','STMemoryBooks_SlothCollectionCanceled'):
                    formatWholeSlothFailure(error,failurePhase)};
            reportedFailure={error};
            return {saved:false,result:completion};
        }
        throw Object.assign(new Error(formatWholeSlothFailure(error,failurePhase)),{cause:error,code:error?.code,partialRecovery:error?.partialRecovery});
    }finally{
        const finishedAt=Date.now();
        let resultWasShown=false, resultAction;
        try {
            try {if(runMetric)recordSlothCollectionRun(runMetric,undefined,finishedAt);}
            finally {if (progressChatKey) setSlothCollectionProgress(progressChatKey, '');}
        } catch(error) {console.warn('🦥 STMemoryBooks','Could not finish collection status.',error);}
        try {
            await closeProgress();
            if(completion&&progressChatKey===getStmbChatKey()){
                const displayed={...completion,elapsed:Math.max(0,finishedAt-collectionStartedAt)};
                if(displayed.status==='saved'||displayed.status==='partial')recentSlothCollectionResult={chatKey:progressChatKey,result:displayed};
                if(displayed.status!=='saved'||displayed.message){resultAction=await showSlothCollectionResult(displayed);resultWasShown=true;}
            }
        } catch(error) {
            if(typeof slothDebug!=='undefined')slothDebug.error('collection.display.failed',error,failureContext(),'warning');
        } finally {
            collectorBusy=false;
        }
        if(fallbackSaveWarning&&!resultWasShown)toastr.warning(fallbackSaveWarning,'STMemoryBooks');
        if(reportedFailure&&!resultWasShown)throw reportedFailure.error;
        if(resultAction&&progressChatKey===getStmbChatKey()){
            if(resultAction==='stats')await showSlothCollectionStats();
            if(resultAction==='undo')await runSlothUndoLatest({expectedId:completion.undoId});
            if(resultAction==='retry'&&!signal?.aborted)return await runNexusCollector({profileIndex,stConnectionProfileId,signal,onSaveStart,onCancel,onBackground,range,presentResult,retry:retryInputs,guideConnection});
        }
    }
}

function isVisibleSceneMessage(id) {
    const message=chat[id];
    return !!message&&!message.is_system&&typeof message.mes==='string'&&!!message.mes.trim();
}

export async function runSlothSceneCompression({ profileIndex, stConnectionProfileId,signal,onSaveStart,onComplete,onBackground } = {}) {
    if (collectorBusy) throw new Error(t('A Sloth operation is already in progress.','STMemoryBooks_Runtime_ASlothOperationIsAlreadyInProgress'));
    collectorBusy = true;
    const translationCache=createSlothWorkshopTranslationCache();
    try {
        const settings = extension_settings.STMemoryBooks;
        const ref = structuredClone(getCurrentStmbChatRef());
        const roles = Object.fromEntries(['nexus','memory'].map(role=>[role,getNexusRoleResolutionForChatRef(role,ref,settings).name]));
        const verifyOrigin = () => {signal?.throwIfAborted();assertSlothBookRoles(ref,roles);};
        verifyOrigin();
        let original,picker,empty=false;
        const focusOptions = [
            ['voice',t('Distinctive dialogue and humor','STMemoryBooks_SlothCompressVoice')],
            ['relationships',t('Relationships and emotions','STMemoryBooks_SlothCompressRelationships')],
            ['recall',t('Objects, places and recall cues','STMemoryBooks_SlothCompressRecall')],
        ];
        const profile=collectionProfile(settings,profileIndex,stConnectionProfileId);
        if(!profile)throw new Error(t('Missing connection profile','STMemoryBooks_MissingConnectionProfile'));
        const title=t('Shorten an event','STMemoryBooks_SlothCompress'),icon='compress';
        const options={ref,verifyOrigin,signal,onBackground,translationCache,kind:'compress',storedBookNames:[roles.memory]};
        const choice=workshopDialog(workshopHeader(title,icon)+'<p data-stmb-workshop-preparing role="status">'+html(t('Preparing','STMemoryBooks_SlothMiniPreparing'))+'</p>',
            t('Make a shorter draft','STMemoryBooks_SlothCompressGenerate'),{wide:true});
        const prepare=async(popup,readSignal)=>{
        original=await loadServerWorld(roles.memory,readSignal);
        readSignal.throwIfAborted();verifyOrigin();
        const byUid=new Map(Object.values(original.entries).map(entry=>[entry.uid,entry]));
        const candidates=storedSceneCatalog(original).map(row=>byUid.get(row.uid)).filter(entry=>getCompressibleScene(entry));
        if(!candidates.length){
            empty=true;
            popup.dlg.querySelector('[data-stmb-workshop-preparing]').textContent=t('There are no saved events long enough to shorten.','STMemoryBooks_SlothCompressEmpty');
            return false;
        }
        const rows=candidates.map((entry,i)=>'<article class="stmb-workshop-selection" data-stmb-workshop-translation-group>'+
            workshopBatchRow(i,entry.comment)+'<p class="stmb-workshop-entry-meta">'+html(workshopText('Characters','{{count}} characters').replace('{{count}}',getCompressibleScene(entry).scene.length))+'</p>'+
            '<details><summary>'+html(workshopText('Body','Body'))+'</summary><pre data-stmb-workshop-translate data-workshop-lazy-body="'+i+'"></pre></details></article>').join('');
        popup.dlg.querySelector('.stmb-workshop-dialog').innerHTML=workshopHeader(title,icon)+
            '<p>'+html(t('Choose what to keep and review the shorter memory.','STMemoryBooks_SlothCompressHelp'))+'</p>'+
            workshopBatchPickerTools()+'<div class="stmb-workshop-selection-list">'+rows+'</div>'+
            '<label class="stmb-sloth-edit">'+html(t('Length to keep','STMemoryBooks_SlothCompressAmount'))+
            '<select id="stmb-sloth-compress-length" class="text_pole">'+SLOTH_COMPRESSION_AMOUNTS.map(value=>'<option value="'+value+'" '+(value===55?'selected':'')+'>'+value+'%</option>').join('')+'</select></label>'+
            '<fieldset class="stmb-sloth-focus"><legend>'+html(t('Give extra priority to','STMemoryBooks_SlothCompressFocus'))+'</legend>'+
            focusOptions.map(([key,label])=>'<label class="checkbox_label"><input name="stmb-sloth-compress-focus" type="checkbox" value="'+key+'" checked> '+html(label)+'</label>').join('')+'</fieldset>'+
            '<label class="stmb-sloth-edit">'+html(t('Details to keep (optional)','STMemoryBooks_SlothWorkshopCompressDetails'))+
            '<textarea id="stmb-sloth-compress-details" class="text_pole" rows="2" maxlength="500"></textarea></label>'+renderWorkshopAI(profile);
        bindWorkshopLazyBodies(popup,candidates);
        picker=bindWorkshopBatchPicker(popup,candidates,row=>[row.uid]);
        return true;
        };
        if(await showWorkshopPopup(choice,{...options,prepare})!==POPUP_RESULT.AFFIRMATIVE||!picker?.valid())return empty?{saved:false,reason:'no-candidates'}:{saved:false};
        verifyOrigin();
        const amount=Number(choice.dlg.querySelector('#stmb-sloth-compress-length').value);
        const focus=Array.from(choice.dlg.querySelectorAll('input[name="stmb-sloth-compress-focus"]:checked'),control=>control.value);
        const details=choice.dlg.querySelector('#stmb-sloth-compress-details').value;
        const results=await runWorkshopDraftBatch(picker.read(),options,(entry,onPhase)=>compressSlothScene({onPhase,entry,amount,focus,details,profile,settings,verifyOrigin,signal}));
        const staged=await reviewWorkshopBatch({results,original,title,icon,options,
            keys:row=>[row.uid],sources:row=>[row],
            parts:draft=>[{content:draft.content}],
            note:({row,draft})=>{
                const source=getCompressibleScene(row),kept=Math.round((draft.content.length-source.before.length-source.after.length)*100/source.scene.length);
                return t('Target {{target}}% · Draft {{actual}}%','STMemoryBooks_SlothCompressActual').replace('{{target}}',amount).replace('{{actual}}',kept);
            },
            apply:(book,item)=>{
                const key=Object.keys(book.entries).find(key=>book.entries[key].uid===item.row.uid);
                if(key===undefined)throw Error('Missing Scene.');
                book.entries[key]=stageSlothCompressionReview(item.draft,item.parts[0].content);
                return book;
            },
        });
        if(staged?.unchanged)return {saved:false,reason:'no-candidates'};
        if(!staged)return {saved:false};
        verifyOrigin();
        if((await commitWorkshopBooks(ref,roles,'compress',[{name:roles.memory,original,staged:staged.proposedMemory}],{verifyOrigin,onSaveStart}))?.success===false)return {saved:false,reason:'save-cancelled'};
        await Promise.resolve(reloadEditor(roles.memory)).catch(error=>console.warn('🦥 STMemoryBooks', 'Sloth editor refresh failed.',error));
        const savedMessage=t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks');
        if(!onComplete?.(savedMessage))toastr.success(savedMessage,'STMemoryBooks');
        return {saved:true,count:staged.approved.length};
    } finally {
        translationCache.clear();collectorBusy = false;
    }
}

const workshopText=(key,fallback)=>t(fallback,'STMemoryBooks_Workshop_'+key);
const keyText=(key,fallback)=>workshopText('Keys'+key,fallback);
function keyTitle(mode){
    if(mode==='generate')return keyText('Generate','Generate keywords');
    if(mode==='clean')return keyText('Clean','Clean up keywords');
    return keyText('Delete','Delete keywords');
}
const keyKindNames={scene:'Scene',core:'Core Memory',continuity:'Current Continuity',lt:'Anchor / LT',npc:'NPC'};
const keyLabel=row=>row.title===keyKindNames[row.kind]?row.title:keyKindNames[row.kind]+' · '+row.title;
const keyList=keys=>keys.map(k=>k.trim()?k:'""').join(' · ')||'—';
function keywordTools(){
    return '<div class="stmb-workshop-batch-actions"><button type="button" class="menu_button" data-key-all>'+
        html(workshopText('BatchAll','Select all'))+'</button><button type="button" class="menu_button" data-key-none>'+
        html(workshopText('BatchNone','Clear selection'))+'</button><span data-key-count role="status"></span></div>';
}
function bindKeywordTools(popup){
    const root=popup.dlg,items=[...root.querySelectorAll('[data-key-select]')];
    const note=root.querySelector('[data-key-count]'),ok=root.querySelector('.popup-button-ok');
    let count=items.filter(item=>item.checked).length;
    const refresh=()=>{
        note.textContent=workshopText('Selected','Selected: {{count}}').replace('{{count}}',String(count))+' / '+items.length;
        setSidePromptConfirmationAvailable(ok,!!count);
    };
    root.addEventListener('change',event=>{
        if(!event.target.matches('[data-key-select]'))return;
        count+=event.target.checked?1:-1;
        refresh();
    });
    for(const flag of [true,false])root.querySelector(flag?'[data-key-all]':'[data-key-none]').addEventListener('click',()=>{
        for(const item of items)item.checked=flag;
        count=flag?items.length:0;refresh();
    });
    refresh();
    return items;
}
async function chooseKeywordScope(mode,heading,signal){
    const auto=mode!=='delete';
    const popup=workshopDialog(heading+(auto?'<div class="stmb-workshop-batch-actions">'+
        '<label class="checkbox_label"><input type="radio" name="key-mode" value="auto" checked>'+html(workshopText('Automatic','Automatic'))+'</label>'+
        '<label class="checkbox_label"><input type="radio" name="key-mode" value="manual">'+html(workshopText('Manual','Manual selection'))+'</label></div>':'')+
        (mode==='generate'?'<small>'+html(keyText('Missing','Automatic selection includes only memories without primary keywords.'))+'</small>':'')+
        (mode==='clean'?'<label class="checkbox_label"><input type="checkbox" data-key-semantic>'+
            html(keyText('Semantic','Also review meaning with AI. Otherwise only empty and duplicate keys are removed.'))+'</label>':'')+
        keywordTools()+keywordKinds.map(kind=>'<label class="checkbox_label"><input type="checkbox" data-key-select value="'+kind+'" checked>'+
            html(keyKindNames[kind])+'</label>').join(''),t('Next','STMemoryBooks_SlothTutorialNext'));
    const items=bindKeywordTools(popup);
    if(await showCollectionPopup(popup,signal)!==POPUP_RESULT.AFFIRMATIVE)return null;
    return {kinds:new Set(items.filter(el=>el.checked).map(el=>el.value)),automatic:!!popup.dlg.querySelector('[value="auto"]:checked'),
        semantic:!!popup.dlg.querySelector('[data-key-semantic]:checked')};
}
async function pickKeywordRows(rows,heading,scope,mode,signal){
    const ai=mode==='generate'||scope.semantic;
    const popup=workshopDialog(heading+keywordTools()+'<div class="stmb-workshop-selection-list">'+rows.map(row=>
        '<article class="stmb-workshop-selection"><label class="checkbox_label"><input type="checkbox" data-key-select '+
        (scope.automatic?'checked':'')+'><span class="stmb-workshop-list-title">'+html(keyLabel(row))+
        '<br><small>'+html(keyList(row.keywords))+'</small></span></label></article>').join('')+'</div>',
        ai?t('Start analysis','STMemoryBooks_SlothHealthReviewAnalyze'):workshopText('ReviewChanges','Review changes'),{wide:true});
    const items=bindKeywordTools(popup);
    if(await showCollectionPopup(popup,signal)!==POPUP_RESULT.AFFIRMATIVE)return null;
    return rows.filter((_,i)=>items[i].checked);
}

function keywordReviewMarkup(plan,mode,index){
    const {row,keys,reason}=plan;
    const title='<label class="checkbox_label"><input type="checkbox" data-key-select checked><strong class="stmb-workshop-list-title"'+(mode==='delete'?'':' data-stmb-workshop-translate')+'>'+html(keyLabel(row))+'</strong></label>';
    const warning='<small class="stmb-sloth-warning" data-key-warning hidden>'+
        html(keyText('Inactive','Without primary keywords this memory may no longer activate by keyword.'))+'</small>';
    const secondary=keyText('Secondary','Secondary keywords');
    const conditions=row.secondaryKeywords.length?'<small>'+html(secondary+' · '+keyList(row.secondaryKeywords))+'</small>':'';
    const wrap=body=>'<article data-key-index="'+index+'" class="stmb-workshop-selection stmb-workshop-full-entry" data-stmb-workshop-translation-group>'+title+body+warning+'</article>';
    if(mode==='delete'){
        const boxes=(list,which,label)=>list.length?'<strong>'+html(label)+'</strong>'+list.map((k,i)=>
            '<label class="checkbox_label"><input type="checkbox" data-key-remove="'+which+'" value="'+i+'" '+
            (which==='primary'?'checked':'')+'><span class="stmb-workshop-list-title">'+html(k.trim()?k:'""')+'</span></label>').join(''):'';
        return wrap(boxes(row.keywords,'primary',keyText('Primary','Primary keywords'))+
            boxes(row.secondaryKeywords,'secondary',secondary)+(row.secondaryKeywords.length?
            '<small class="stmb-sloth-warning">'+html(keyText('Conditions','Removing secondary keywords may change activation conditions.'))+'</small>':''));
    }
    const fixed=keys.filter(lockedKeyword);
    return wrap('<div>'+html(t('Before','STMemoryBooks_SlothHealthReviewBefore'))+' · <span data-stmb-workshop-translate>'+html(keyList(row.keywords))+'</span></div>'+
        '<label>'+html(t('After','STMemoryBooks_SlothHealthReviewAfter'))+
        '<textarea class="text_pole" rows="4" data-key-edit data-stmb-workshop-translate>'+html(editableKeys(keys).join('\n'))+'</textarea></label>'+
        (fixed.length?'<small>'+html(keyText('Fixed','Preserved')+' · '+keyList(fixed))+'</small>':'')+conditions+
        '<small data-key-diff></small>'+(reason?'<small data-stmb-workshop-translate>'+html(reason)+'</small>':
            reason===undefined?'<small>'+html(keyText('Local','Removed empty or duplicate keywords.'))+'</small>':'')+
        '<small class="stmb-sloth-warning" data-key-error role="alert" hidden>'+html(keyText('Invalid','Check duplicates, length and syntax. Use one literal phrase per line.'))+'</small>');
}

async function reviewKeywordPlans(plans,mode,heading,options){
    const deleting=mode==='delete';
    const intro=deleting?keyText('Confirm','Check the keywords to delete. Secondary keywords are kept unless selected.'):
        keyText('Edit','Edit one phrase per line. Generation allows up to six keywords.');
    const popup=workshopDialog(heading+'<small>'+html(intro)+'</small>'+keywordTools()+
        '<div class="stmb-workshop-recall-book-list" data-key-review>'+plans.map((plan,i)=>keywordReviewMarkup(plan,mode,i)).join('')+'</div>',
        t('Apply selected changes','STMemoryBooks_SlothHealthReviewApply'),{wide:true});
    const root=popup.dlg,articles=[...root.querySelectorAll('[data-key-index]')];
    const selections=bindKeywordTools(popup);
    const read=article=>{
        const i=Number(article.dataset.keyIndex),plan=plans[i],{row}=plan;
        let keys=plan.keys,secondary=row.secondaryKeywords;
        if(deleting){
            const keep=(list,which)=>{
                const removed=new Set([...article.querySelectorAll('[data-key-remove="'+which+'"]:checked')].map(el=>Number(el.value)));
                return list.filter((_,j)=>!removed.has(j));
            };
            keys=keep(row.keywords,'primary');secondary=keep(secondary,'secondary');
        }else{
            const field=article.querySelector('[data-key-edit]'),error=article.querySelector('[data-key-error]');
            try{
                if(field.value!==field.defaultValue)keys=editLiterals(row,mode,field.value.split(/\r?\n/u).filter(v=>v.trim()));
                error.hidden=true;
            }catch{
                error.hidden=false;
                article.querySelector('[data-key-diff]').textContent='';
                return null;
            }
            const {added,removed}=keywordDiff(row.keywords,keys);
            article.querySelector('[data-key-diff]').textContent='+ '+keyList(added)+'   /   − '+keyList(removed);
        }
        article.querySelector('[data-key-warning]').hidden=!row.keywordOnly||!row.keywords.some(k=>k.trim())||keys.some(k=>k.trim());
        return {row,keys,secondary};
    };
    const current=articles.map(read);
    root.addEventListener('input',event=>{
        if(!event.target.matches('[data-key-edit],[data-key-remove]'))return;
        const article=event.target.closest('[data-key-index]');
        current[Number(article.dataset.keyIndex)]=read(article);
    });
    let approved;
    popup.onClosing=self=>{
        if(self.result!==POPUP_RESULT.AFFIRMATIVE)return true;
        approved=[];
        for(let i=0;i<current.length;i++){
            if(!selections[i].checked)continue;
            if(!current[i]){articles[i].querySelector('[data-key-edit]').focus();return false;}
            if(changedKeys(current[i]))approved.push(current[i]);
        }
        return true;
    };
    const result=deleting?await showCollectionPopup(popup,options.signal):
        await showWorkshopPopup(popup,{...options,storedBookNames:[]});
    return result===POPUP_RESULT.AFFIRMATIVE?approved:null;
}

export async function runSlothKeywords(mode,options={}){
    return withSlothRetconScope(options,async({ref,storyKey,specs,settings,verifyOrigin,loadScope,commit})=>{
        const {signal,onBackground}=options;
        const heading=workshopHeader(keyTitle(mode),mode==='delete'?'eraser':mode==='clean'?'broom':'key');
        const cancelled={saved:false,reason:'cancelled'},none={saved:false,reason:'no-candidates'};
        const report=await onBackground?.();
        const waiting=()=>report?.(workshopText('AwaitReview','Waiting for your selection or confirmation.'));
        waiting();
        const scope=await chooseKeywordScope(mode,heading,signal);
        if(!scope)return cancelled;
        verifyOrigin();
        report?.(t('Preparing','STMemoryBooks_SlothMiniPreparing'));
        const states=await loadScope(role=>role==='memory'?scope.kinds.has('scene'):
            role==='npc'?scope.kinds.has('npc'):[...scope.kinds].some(k=>k!=='scene'));
        const rows=keywordCatalog(states,storyKey,ref,{
            caseSensitive:worldInfoHost.world_info_case_sensitive,wholeWords:worldInfoHost.world_info_match_whole_words,
        })
            .filter(row=>scope.kinds.has(row.kind)&&eligibleKeywords(row,mode,scope.automatic));
        if(!rows.length)return none;
        waiting();
        const selected=await pickKeywordRows(rows,heading,scope,mode,signal);
        if(!selected?.length)return cancelled;
        verifyOrigin();
        const work={ref,kind:'keywords',verifyOrigin,signal,onBackground};
        const pending=mode==='generate'?selected:scope.semantic?selected.filter(row=>editableKeys(cleanLiterals(row)).length):[];
        const proposals=new Map(),skipped=new Set();
        if(pending.length){
            const profile=collectionProfile(settings,options.profileIndex,options.stConnectionProfileId);
            if(!profile)throw new Error(t('Missing connection profile','STMemoryBooks_MissingConnectionProfile'));
            const scripts=keywordLanguageHint(chat);
            await runWorkshopModelTask(work,async onPhase=>{
                const analyze=async batch=>{
                    onPhase?.();
                    try{
                        const answers=await workshopRequest(work,async progress=>{
                            const raw=await requestWorkshopKeywords({prompt:keywordPrompt(batch,mode,scripts),profile,settings,signal,verifyOrigin,onPhase:progress});
                            return parseKeywordPlans(batch,mode,raw,row=>skipped.add(row));
                        },onPhase);
                        for(const plan of answers)proposals.set(plan.row,plan);
                    }catch(error){
                        if(batch.length<2||error?.code!=='STMB_SLOTH_INPUT_BUDGET')throw error;
                        const mid=Math.ceil(batch.length/2);
                        await analyze(batch.slice(0,mid));await analyze(batch.slice(mid));
                    }
                };
                for(const batch of planKeywordBatches(pending,getSlothMaxResponseTokens(settings)))await analyze(batch);
            });
        }
        verifyOrigin();
        const warning=skipped.size?workshopText('SkippedGroups','Unverified proposal groups omitted: {{count}}. No changes were made to them.').replace('{{count}}',skipped.size):'';
        const plans=selected.filter(row=>!skipped.has(row)).map(row=>proposals.get(row)??{row,keys:mode==='clean'?cleanLiterals(row):row.keywords})
            .filter(plan=>mode==='delete'||changedKeys(plan));
        if(!plans.length){
            if(warning)throw Object.assign(new Error(warning),{code:'STMB_SLOTH_WORKSHOP_SCHEMA'});
            return none;
        }
        waiting();
        const approved=await reviewKeywordPlans(plans,mode,heading+(warning?'<p class="stmb-sloth-warning">'+html(warning)+'</p>':''),work);
        if(!approved)return cancelled;
        verifyOrigin();
        const staged=stageKeywordPlans(states,approved);
        if(!staged.length)return none;
        try{
            const result=await commitSlothRetconWithUndo(states,staged,storyKey,ref,commit,verifyOrigin,'keys-'+mode,specs);
            if(result?.success===false)return cancelled;
        }catch(error){
            if(typeof error?.partialRecovery!=='boolean')throw error;
            throw new Error(formatWholeSlothFailure(error),{cause:error});
        }
        const message=t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks');
        if(!options.onComplete?.(message))toastr.success(message,'STMemoryBooks');
        return {saved:true,changed:approved.length};
    });
}

function workshopHeader(title,icon){
    return '<header class="stmb-workshop-heading"><i class="fa-solid fa-'+icon+'" aria-hidden="true"></i><h3>'+html(title)+'</h3></header>';
}
function workshopDialog(body,ok,options={}){
    return markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-workshop-compact">'+body+'</div>',POPUP_TYPE.CONFIRM,'',{
        allowVerticalScrolling:true,okButton:ok,cancelButton:t('Cancel','STMemoryBooks_Cancel'),...options}));
}
function workshopDetails(text){
    return '<details class="stmb-workshop-more"><summary>'+html(t('Details','STMemoryBooks_SlothRetconDetails'))+'</summary><p>'+html(text)+'</p></details>';
}
function workshopBefore(label,index,translateLabel=false){
    return '<details class="stmb-workshop-before"><summary><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i> '+(translateLabel?'<span data-stmb-workshop-translate>'+html(label)+'</span>':html(label))+'</summary><pre data-stmb-workshop-translate data-workshop-lazy-body="'+index+'"></pre></details>';
}
function workshopDraftLabel(){
    return t('Revised memory','STMemoryBooks_Workshop_RevisedMemory');
}
function workshopScopeText(eligible,total,batches){
    return workshopText('Scope','Eligible: {{eligible}} / {{total}} Scenes · {{batches}} analysis requests')
        .replace('{{eligible}}',eligible).replace('{{total}}',total).replace('{{batches}}',batches);
}
function workshopScopeNotice(eligible,total,batches){
    return '<p>'+html(workshopScopeText(eligible,total,batches))+'</p>';
}
function workshopExcerptNotice(plan){
    return plan.excerpted?'<p class="stmb-sloth-warning">'+html(workshopText('ExcerptNotice','Large searches use excerpts. Some candidates may be missed; the selected candidate is checked against complete originals before editing.'))+'</p>':'';
}
function workshopFooter(profile,details){
    return '<div class="stmb-workshop-footer">'+renderWorkshopAI(profile)+workshopDetails(details)+'</div>';
}
async function chooseWorkshopSearchMode({title,icon,question,profile,options,loadPlan,readScope}){
    // The mode dialog itself requires only local settings. An explicit Auto
    // choice loads the actual scope before enabling Next; Manual needs no scan.
    const controller=new AbortController();
    const choice=(value,label,description)=>'<label class="stmb-workshop-mode-choice">'+
        '<input type="radio" name="workshop-scan-mode" value="'+value+'">'+
        '<span class="stmb-workshop-mode-body"><span class="stmb-workshop-mode-title">'+html(label)+'</span>'+
        '<span class="stmb-workshop-mode-description">'+html(description)+'</span></span></label>';
    let prepared=null,loading=null;
    const mode=()=>popup.dlg.querySelector('input[name="workshop-scan-mode"]:checked')?.value;
    const valid=()=>mode()==='manual'||mode()==='auto'&&!!prepared?.plan?.batches.length;
    const merge=options.kind==='merge';
    const popup=workshopDialog(workshopHeader(title,icon)+(merge?'':'<p>'+html(question)+'</p>')+
        '<fieldset class="stmb-workshop-mode-choices" aria-label="'+html(merge?title:question)+'">'+
        choice('auto',workshopText('Automatic','Automatic discovery'),merge?question:'')+
        choice('manual',workshopText('Manual','Select Scenes manually'),merge?workshopMergePick():workshopText('ManualHelp','Choose the Scenes to send to the AI.'))+'</fieldset>'+
        '<div data-workshop-auto-scope role="status"></div>'+
        '<p>'+html(workshopText('SearchHelp','Only reviewed and approved changes are saved.'))+'</p>'+
        workshopFooter(profile,workshopText('SearchDetails','AI receives saved Scene text from the selected scope. Only active, unprotected saved memories in the linked Memory book are included. Large inventories are compared in bounded batches; findings are suggestions, not a guarantee that every semantic issue was found.')),
        workshopText('Next','Next'),{onClosing:async({result})=>{
            if(result!==POPUP_RESULT.AFFIRMATIVE)return true;
            if(!valid())return false;
            if(mode()==='manual'&&!prepared){
                scope.hidden=false;
                scope.textContent=t('Preparing','STMemoryBooks_SlothMiniPreparing');
                setSidePromptConfirmationAvailable(ok,false);
                try{
                    if(loading)await loading;
                    if(!prepared)prepared=await readScope(controller.signal);
                }catch(error){
                    if(!controller.signal.aborted&&!options.signal?.aborted)scope.textContent=scopeError(error);
                    return false;
                }finally{setSidePromptConfirmationAvailable(ok,valid());}
            }
            return valid();
        }});
    const ok=popup.dlg.querySelector('.popup-button-ok'),scope=popup.dlg.querySelector('[data-workshop-auto-scope]');
    const scopeError=error=>/ordering references|duplicate Memory UID|Scene sequence/i.test(error.message)?
        workshopText('ProtectedScope','Check the Memory book for unsupported ordering settings or duplicate Scene IDs. No changes were made.'):
        workshopText('ReadFailed','Could not load the linked memories. Check the book and connection, then try again.');
    const update=()=>{
        scope.hidden=mode()!=='auto';
        setSidePromptConfirmationAvailable(ok,valid());
        if(mode()!=='auto'||prepared||loading)return;
        scope.textContent=t('Preparing','STMemoryBooks_SlothMiniPreparing');
        loading=loadPlan(controller.signal).then(result=>{
            if(controller.signal.aborted||options.signal?.aborted||!popup.dlg.open)return;
            prepared=result;
            scope.innerHTML=result.plan?.batches.length
                ?workshopScopeNotice(result.plan.count,result.total,result.plan.batches.length)+workshopExcerptNotice(result.plan)
                :html(workshopText('AutoUnavailable','Automatic discovery is unavailable. Select a smaller scope manually.'));
            setSidePromptConfirmationAvailable(ok,valid());
        }).catch(error=>{
            if(!controller.signal.aborted&&!options.signal?.aborted&&popup.dlg.open){
                const retry=document.createElement('button');
                retry.type='button';retry.className='menu_button';retry.textContent=t('Retry','STMemoryBooks_Jobs_Retry');
                retry.addEventListener('click',update,{once:true});
                scope.textContent=scopeError(error);scope.append(retry);
            }
        }).finally(()=>{loading=null;});
    };
    popup.dlg.addEventListener('change',event=>{if(event.target.name==='workshop-scan-mode')update();});
    update();
    try{
        if(await showCollectionPopup(popup,options.signal)!==POPUP_RESULT.AFFIRMATIVE||!valid())return null;
        return {mode:mode(),prepared};
    }finally{controller.abort();}
}
// Manual scope, split and compression still accept numbered ranges.
function workshopBatchRow(i,title){
    return '<label class="checkbox_label"><input type="checkbox" data-workshop-pick="'+i+'"><small class="stmb-workshop-list-number">'+(i+1)+'</small><span class="stmb-workshop-list-title"><span data-stmb-workshop-translate>'+html(title)+'</span></span></label>';
}
function workshopBatchPickerTools(){
    return '<div class="stmb-workshop-batch-tools"><div class="stmb-workshop-batch-range"><input class="text_pole" type="text" data-workshop-range placeholder="1-10, 15, 20-25" aria-label="'+html(workshopText('BatchRange','List numbers or ranges'))+'">'+
        '<button class="menu_button" type="button" data-workshop-range-apply>'+html(workshopText('BatchSelect','Select'))+'</button></div>'+
        '<div class="stmb-workshop-batch-actions"><button class="menu_button" type="button" data-workshop-all>'+html(workshopText('BatchAll','Select all'))+'</button>'+
        '<button class="menu_button" type="button" data-workshop-none>'+html(workshopText('BatchNone','Clear selection'))+'</button>'+
        '<span data-workshop-selection-note role="status"></span></div><small>'+html(workshopText('BatchRangeHelp','Use the list numbers shown on the left, not the original Scene numbers.'))+
        '</small>'+
        '<small data-workshop-selection-error class="stmb-sloth-warning" role="alert" hidden></small></div>';
}
function bindWorkshopBatchPicker(popup,rows,keys,{limit=rows.length,valid=items=>items.length>0}={}){
    const root=popup.dlg,controls=[...root.querySelectorAll('[data-workshop-pick]')],range=root.querySelector('[data-workshop-range]'),
        error=root.querySelector('[data-workshop-selection-error]'),note=root.querySelector('[data-workshop-selection-note]');
    const indices=()=>controls.filter(el=>el.checked).map(el=>Number(el.dataset.workshopPick));
    const read=()=>indices().map(i=>rows[i]);
    const allowed=ids=>ids.length<=limit&&!workshopSelectionOverlaps(rows,ids,keys);
    const isValid=()=>error.hidden&&allowed(indices())&&valid(read());
    const clearError=()=>{error.hidden=true;error.textContent='';};
    const showError=()=>{error.textContent=workshopText('BatchInvalidRange','Check the list numbers, selection limit, or overlapping groups.');error.hidden=false;update();};
    const update=()=>{
        const current=indices();
        for(const el of controls)el.disabled=!el.checked&&!allowed([...current,Number(el.dataset.workshopPick)]);
        note.textContent=workshopText('Selected','Selected: {{count}}').replace('{{count}}',String(current.length))+(limit<rows.length?' / '+limit:'');
        setSidePromptConfirmationAvailable(root.querySelector('.popup-button-ok'),isValid());
    };
    const set=ids=>{
        if(!allowed(ids)){showError();return;}
        const selected=new Set(ids);
        for(const el of controls)el.checked=selected.has(Number(el.dataset.workshopPick));
        clearError();update();
    };
    const apply=()=>{try{set(parseWorkshopSelection(range.value,rows.length));}catch{showError();}};
    root.querySelector('[data-workshop-range-apply]').addEventListener('click',apply);
    root.querySelector('[data-workshop-all]').addEventListener('click',()=>set(selectAllWorkshopRows(rows,keys,limit)));
    root.querySelector('[data-workshop-none]').addEventListener('click',()=>set([]));
    range.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();apply();}});
    range.addEventListener('input',()=>{clearError();update();});
    for(const el of controls)el.addEventListener('change',()=>{if(!allowed(indices())){el.checked=false;showError();}else clearError();update();});
    update();
    return {read,valid:isValid};
}
// Preserve the request scope and previous successful items. A second
// request always requires a separate affirmative choice.
async function workshopRequest(options,request,report){
    let retryFormat=false;
    for(;;){
        options.signal?.throwIfAborted();options.verifyOrigin();
        const progress=(...args)=>report?.(...args);
        progress.diagnostic={operation:options.kind,requestStatus:'failed'};
        progress.retryFormat=retryFormat;
        try{return await request(progress);}
        catch(error){
            options.signal?.throwIfAborted();options.verifyOrigin();
            if(['STMB_SLOTH_INPUT_BUDGET','STMB_SLOTH_PROVIDER_CONTEXT'].includes(error?.code))throw error;
            const info=progress.diagnostic;
            // Parsing and the per-operation validators run in the same attempt.
            if(error?.name==='Error'&&!error.code&&info.phase==='review'){
                error.code=/unknown (Scene )?UID|Invalid Scene selection|missing, disabled or protected|split evidence/i.test(error.message)
                    ?'STMB_SLOTH_WORKSHOP_EVIDENCE':'STMB_SLOTH_WORKSHOP_SCHEMA';
            }
            if(typeof slothDebug!=='undefined')slothDebug.error('workshop.failed',error,info);
            retryFormat=['STMB_SLOTH_MALFORMED_JSON','STMB_SLOTH_WORKSHOP_EXTRACTION','STMB_SLOTH_WORKSHOP_SCHEMA','STMB_SLOTH_WORKSHOP_INCOMPLETE'].includes(error.code);
            let message;
            switch(error.code){
                case 'STMB_SLOTH_MALFORMED_JSON':message=workshopText('JsonSyntax','Invalid JSON syntax. Retry the selection.');break;
                case 'STMB_SLOTH_WORKSHOP_INCOMPLETE':message=workshopText('JsonIncomplete','The JSON ends early. Check the output limit or select fewer memories.');break;
                case 'STMB_SLOTH_WORKSHOP_EXTRACTION':message=workshopText('JsonExtraction','Could not isolate one JSON object. Check the model output format.');break;
                case 'STMB_SLOTH_WORKSHOP_SCHEMA':message=workshopText('JsonSchema','The response fields do not match this task. Retry the selection.');break;
                case 'STMB_SLOTH_WORKSHOP_EVIDENCE':message=workshopText('EvidenceInvalid','The proposed sources or evidence could not be verified. Check the selected memories.');break;
                case 'STMB_SLOTH_OUTPUT_TRUNCATED':
                case 'STMB_SLOTH_OUTPUT_LIMIT_SUSPECTED':
                case 'STMB_SLOTH_EMPTY_RESPONSE':message=formatSlothException(error);break;
                default:message=workshopText('DraftRetry','The draft failed. Check the response and connection, then retry the selection.');
            }
            const popup=workshopDialog(workshopHeader(workshopText('Failed','Failed'),'triangle-exclamation')+
                '<p role="alert">'+html(message)+'</p>',t('Retry','STMemoryBooks_Jobs_Retry'));
            if(await showCollectionPopup(popup,options.signal)!==POPUP_RESULT.AFFIRMATIVE)
                throw Object.assign(new Error('Workshop cancelled.'),{code:'STMB_WORKSHOP_CANCELLED'});
        }
    }
}
async function runWorkshopDraftBatch(rows,options,generate){
    return runWorkshopModelTask(options,onPhase=>collectWorkshopDrafts(rows,{generate:row=>workshopRequest(options,progress=>{progress();return generate(row,progress);},onPhase),signal:options.signal,verify:options.verifyOrigin,
        onProgress:(i,total)=>setSlothCollectionProgress(getStmbChatKey(options.ref),
            workshopText('Drafting','Writing memory drafts…')+' '+(i+1)+'/'+total,{kind:options.kind,completed:i,total}),
    }),'draft');
}
// All generated drafts share one review. Nothing is written until the user
// approves a nonempty subset and the existing guarded transaction commits it.
async function reviewWorkshopBatch({results,original,title,icon,options,keys,sources,parts,apply,note=()=>'',allowDeleteOriginals=false}){
    const ready=results.filter(item=>item.draft&&!item.error&&!item.skipped).map(item=>({...item,parts:parts(item.draft).map(p=>({...p}))}));
    const failed=results.filter(item=>item.error||item.skipped);
    for(const item of failed)if(item.error)console.warn('Sloth Workshop draft failed',item.error);
    const counts='<p>'+html(workshopText('BatchResult','Drafts: {{ready}} / {{total}}').replace('{{ready}}',ready.length).replace('{{total}}',results.length))+'</p>';
    const failures=failed.length?'<details class="stmb-workshop-more" open><summary>'+html(workshopText('BatchUnchanged','Not changed: {{count}}').replace('{{count}}',failed.length))+'</summary><ul>'+
        failed.map(item=>'<li data-stmb-workshop-translation-group><span data-stmb-workshop-translate>'+html(item.row.plan?.sourceEntries?mergeCaption(item.row):sources(item.row)[0].comment)+'</span> <small>'+html(item.error?workshopText('BatchFailed','Draft failed'):workshopText('BatchSkipped','No suitable change'))+'</small></li>').join('')+'</ul></details>':'';
    if(!ready.length){
        const empty=workshopDialog(workshopHeader(title,icon)+counts+failures+'<p>'+html(workshopText('BatchNothingSaved','Nothing was saved.'))+'</p>',t('Close','STMemoryBooks_Close'));
        await showWorkshopPopup(empty,options);
        if(failed.some(item=>item.error))throw new Error(workshopText('DraftRetry','The draft failed. Check the response and connection, then retry the selection.'));
        return {unchanged:true};
    }
    const originalsForReview=[];
    const rows=ready.map((item,i)=>{
        const source=sources(item.row);
        return '<article class="stmb-workshop-selection stmb-workshop-batch-review" data-stmb-workshop-translation-group data-batch-result="'+i+'">'+
            '<label class="checkbox_label"><input type="checkbox" data-batch-approve checked><span>'+(source.length>1?'<span data-stmb-workshop-translate>'+html(mergeCaption(item.row))+'</span> · '+html(workshopSceneSummary(source)):'<span data-stmb-workshop-translate>'+html(source[0].comment)+'</span>')+'</span></label>'+
            (note(item)?'<p class="stmb-workshop-entry-meta">'+html(note(item))+'</p>':'')+
            source.map(e=>workshopBefore(e.comment,originalsForReview.push(e)-1,true)).join('')+
            '<details class="stmb-workshop-batch-drafts" '+(ready.length===1||i===0?'open':'')+'><summary>'+html(workshopDraftLabel())+'</summary>'+
            item.parts.map((part,j)=>'<section class="stmb-workshop-after" data-batch-part="'+j+'"><h4>'+html((item.parts.length>1?(j+1)+'. ':'')+workshopDraftLabel())+'</h4>'+
                (part.reason?'<p data-stmb-workshop-translate>'+html(part.reason)+'</p>':'')+
                (part.evidence?'<details><summary>'+html(t('Source evidence','STMemoryBooks_SlothNpcWorkshopEvidence'))+'</summary><p data-stmb-workshop-translate>'+html(part.evidence)+'</p></details>':'')+
                (Object.hasOwn(part,'title')?'<input class="text_pole" data-stmb-workshop-translate data-stmb-workshop-editable data-batch-title aria-label="'+html(t('Scene title','STMemoryBooks_SlothMergeTitle'))+'" value="'+html(part.title)+'">':'')+
                '<textarea class="text_pole" rows="8" data-stmb-workshop-translate data-stmb-workshop-editable data-batch-content aria-label="'+html(workshopDraftLabel())+'">'+html(part.content)+'</textarea></section>').join('')+'</details>'+
            '<small class="stmb-sloth-warning" role="alert" data-batch-error hidden></small></article>';
    }).join('');
    let approved=null,proposedMemory=null,deleteOriginals=false;
    const popup=workshopDialog(workshopHeader(title,icon)+counts+failures+
        '<p>'+html(workshopText('BatchReviewHelp','Review or edit the drafts. Uncheck any result you do not want to save.'))+'</p>'+
        '<div class="stmb-workshop-batch-actions"><button type="button" class="menu_button" data-batch-review-all>'+html(workshopText('BatchAll','Select all'))+'</button>'+
        '<button type="button" class="menu_button" data-batch-review-none>'+html(workshopText('BatchNone','Clear selection'))+'</button><span role="status" data-batch-review-count></span></div>'+
        '<div class="stmb-workshop-selection-list">'+rows+'</div>'+(allowDeleteOriginals?'<label class="checkbox_label"><input type="checkbox" data-delete-workshop-originals><span>'+html(workshopText('DeleteOriginals','Remove original entries (keep undo)'))+'</span></label>':'<p>'+html(workshopText('ArchiveHelp','Original records are preserved in the archive and Workshop history. Chat messages are not changed.'))+'</p>')+
        '<small data-batch-save-error class="stmb-sloth-warning" role="alert" hidden></small>',
        workshopText('BatchSave','Save selected'),{wide:true,large:true,onClosing:({result})=>{
            if(result!==POPUP_RESULT.AFFIRMATIVE)return true;
            const saveError=popup.dlg.querySelector('[data-batch-save-error]');
            saveError.hidden=true;approved=null;proposedMemory=null;
            options.signal?.throwIfAborted();options.verifyOrigin();
            const chosen=[];
            for(const element of popup.dlg.querySelectorAll('[data-batch-result]')){
                const error=element.querySelector('[data-batch-error]');error.hidden=true;
                if(!element.querySelector('[data-batch-approve]').checked)continue;
                const item=ready[Number(element.dataset.batchResult)];
                const edited={...item,parts:item.parts.map((part,j)=>{
                    const field=element.querySelector('[data-batch-part="'+j+'"]');
                    const titleField=field.querySelector('[data-batch-title]');
                    return {...part,...(titleField?{title:titleField.value.trim()}:{}),content:field.querySelector('[data-batch-content]').value};
                })};
                if(edited.parts.some(part=>!part.content.trim()||Object.hasOwn(part,'title')&&!part.title.trim())){
                    error.textContent=workshopText('BatchInvalidDraft','Check the title and body, or exclude this result.');error.hidden=false;return false;
                }
                chosen.push({element,item:edited});
            }
            if(!chosen.length)return false;
            try{
                const selected=chosen.map(row=>row.item);
                deleteOriginals=allowDeleteOriginals&&popup.dlg.querySelector('[data-delete-workshop-originals]')?.checked===true;
                proposedMemory=stageWorkshopBatch(original,selected,item=>keys(item.row),(book,item)=>{
                    try{return apply(book,item,{deleteOriginals});}
                    catch(error){
                        const field=chosen.find(row=>row.item===item).element.querySelector('[data-batch-error]');
                        field.textContent=workshopText('BatchInvalidDraft','Check the title and body, or exclude this result.');field.hidden=false;
                        throw error;
                    }
                });
                if(canonicalSlothWriteSnapshot(original)===canonicalSlothWriteSnapshot(proposedMemory)){
                    saveError.textContent=workshopText('BatchNothingSaved','Nothing was saved.');saveError.hidden=false;return false;
                }
                approved=selected;return true;
            }catch(error){
                console.warn('Sloth Workshop batch staging failed',error);
                saveError.textContent=workshopText('BatchInvalidDraft','Check the title and body, or exclude this result.');saveError.hidden=false;return false;
            }
        }});
    bindWorkshopLazyBodies(popup,originalsForReview);
    const checks=[...popup.dlg.querySelectorAll('[data-batch-approve]')];
    const refresh=()=>{
        const count=checks.filter(el=>el.checked).length;
        popup.dlg.querySelector('[data-batch-review-count]').textContent=workshopText('Selected','Selected: {{count}}').replace('{{count}}',count);
        setSidePromptConfirmationAvailable(popup.dlg.querySelector('.popup-button-ok'),count>0);
    };
    checks.forEach(el=>el.addEventListener('change',refresh));
    popup.dlg.querySelector('[data-batch-review-all]').addEventListener('click',()=>{checks.forEach(el=>el.checked=true);refresh();});
    popup.dlg.querySelector('[data-batch-review-none]').addEventListener('click',()=>{checks.forEach(el=>el.checked=false);refresh();});
    refresh();
    if(await showWorkshopPopup(popup,options)!==POPUP_RESULT.AFFIRMATIVE||!approved||!proposedMemory)return null;
    options.verifyOrigin();
    return {approved,proposedMemory,deleteOriginals};
}

function bindWorkshopLazyBodies(popup,rows){
    // Keep the original in the operation's existing catalog until the reader
    // opens a body. The translation session still receives the complete text.
    for(const node of popup.dlg.querySelectorAll('[data-workshop-lazy-body]'))
        node.stmbWorkshopBody=rows[Number(node.dataset.workshopLazyBody)].content;
}
const workshopMergePick=()=>workshopText('MergePick','Select two or more Scenes to draft one entry, even for separate events.');
async function chooseWorkshopScenes(catalog,{title,icon,profile,merge,options}){
    const countText=merge?workshopMergePick():workshopText('SplitPick','Choose the Scenes to analyze for splitting.');
    const rows=catalog.map((entry,index)=>'<article class="stmb-workshop-selection" data-stmb-workshop-translation-group>'+
        workshopBatchRow(index,entry.title)+'<details><summary>'+html(workshopText('Body','Body'))+'</summary><pre data-stmb-workshop-translate data-workshop-lazy-body="'+index+'"></pre></details></article>').join('');
    const popup=workshopDialog(workshopHeader(title,icon)+'<p>'+html(countText)+'</p>'+workshopBatchPickerTools()+
        (merge?'<small>'+html(workshopText('MergeLimit','2–16 Scenes within the input limit'))+'</small>':'')+
        '<div class="stmb-workshop-selection-list">'+rows+'</div>'+workshopFooter(profile,merge?workshopText('SearchHelp','Only reviewed and approved changes are saved.'):workshopText('ManualDetails','Selection is read-only. The AI still checks whether the events are truly related or independent before proposing changes.')),
        merge?workshopText('ReviewChanges','Review changes'):workshopText('Analyze','Analyze'));
    bindWorkshopLazyBodies(popup,catalog);
    const picker=bindWorkshopBatchPicker(popup,catalog,row=>[row.uid],{
        limit:merge?Math.min(16,catalog.length):catalog.length,
        valid:chosen=>merge?chosen.length>=2&&JSON.stringify(chosen).length<=60000:chosen.length>0,
    });
    if(await showWorkshopPopup(popup,options)!==POPUP_RESULT.AFFIRMATIVE||!picker.valid())return null;
    return picker.read();
}
async function runWorkshopScan(plan,options,scan){
    return runWorkshopModelTask(options,async onPhase=>{
        const results=[];
        let skipped=0;
        // Explicitly triggered, sequential requests. No recurring polling or timers.
        let done=0;
        for(const batch of plan.batches){
            options.signal?.throwIfAborted();options.verifyOrigin();
            setSlothCollectionProgress(getStmbChatKey(options.ref),workshopText('Scanning','Analyzing candidates…')+' '+(++done)+'/'+plan.batches.length,
                {kind:options.kind,completed:done-1,total:plan.batches.length});
            const rows=await workshopRequest(options,progress=>{
                progress();
                return scan(batch,progress,(count=1)=>{skipped+=count;});
            },onPhase);
            results.push(...rows);
        }
        options.verifyOrigin();
        return {results,skipped};
    });
}
function scanReport(plan,skipped,total,count){
    const excluded=Math.max(0,total-plan.count);
    const summary=workshopText('ScanSummary','{{done}} memories analyzed / {{count}} candidates')
        .replace('{{done}}',plan.count).replace('{{count}}',count);
    const partial=skipped?workshopText('SkippedGroups','Unverified proposal groups omitted: {{count}}. No changes were made to them.').replace('{{count}}',skipped):'';
    return '<p>'+html([summary,excluded&&workshopText('Excluded','Excluded')+' '+excluded].filter(Boolean).join(' · '))+'</p>'+workshopExcerptNotice(plan)+
        (partial?'<p class="stmb-sloth-warning">'+html(partial)+'</p>':'');
}
async function showWorkshopEmpty(title,report,options){
    const merge=options.kind==='merge';
    const heading=merge?t('Merge Scenes','STMemoryBooks_SlothMergeButton'):t('Split a Scene','STMemoryBooks_SlothSplitButton');
    const icon=merge?'code-merge':'code-branch';
    const label=merge?workshopText('NoMerge','No merge candidates'):workshopText('NoSplit','No split candidates');
    const popup=markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-workshop-compact">'+workshopHeader(heading,icon)+
        '<section class="stmb-workshop-empty-result"><i class="fa-solid fa-circle-info" aria-hidden="true"></i><strong>'+html(label)+'</strong><p>'+
        html(workshopText('NoCandidates','No sufficiently supported candidates were found in the analyzed records. Nothing was saved.'))+'</p></section>'+report+
        '</div>',POPUP_TYPE.TEXT,'',{allowVerticalScrolling:true,okButton:t('Close','STMemoryBooks_Close')}));
    await showCollectionPopup(popup,options.signal);
}
function workshopSceneSummary(entries){
    const numbers=entries.map(e=>sceneNumberFromTitle(e.comment));
    const labels=numbers.map(n=>String(n).padStart(3,'0'));
    const contiguous=numbers.every((n,i)=>n===numbers[0]+i);
    const range=numbers.includes(null)?'':'Scene '+(contiguous&&labels.length>1?labels[0]+'–'+labels.at(-1):labels.join(', '))+' / ';
    return range+workshopText('MemoryCount','{{count}} memories').replace('{{count}}',entries.length);
}

function mergeCaption(candidate){
    const first=candidate.plan.sourceEntries[0];
    return candidate.displayTitle?.trim()||workshopSceneTitle(first.comment);
}

// Only display copies lose machine labels. Keep the original citations for the draft.
function mergeDetails(candidate,sources){
    const entries=candidate.plan.sourceEntries,notes=new Map(),other=[];
    for(const line of candidate.evidence){
        const match=line.match(/^\s*\[?uid\s*[:#=]?\s*(\d+)\]?\s*[:：–—-]?\s*/i);
        const uid=Number(match?.[1]),text=match?line.slice(match[0].length):line;
        if(!match||!entries.some(e=>e.uid===uid)){other.push(text);continue;}
        if(!notes.has(uid))notes.set(uid,[]);
        notes.get(uid).push(text);
    }
    if(sources){
        sources.push(...other);
        for(const entry of entries)sources.push(entry.comment,entry.content,...(notes.get(entry.uid)??[]));
        return;
    }
    const paragraphs=lines=>lines.map(text=>'<p data-stmb-workshop-translate>'+html(text)+'</p>').join('');
    return (other.length?'<div data-stmb-workshop-translation-group>'+paragraphs(other)+'</div>':'')+entries.map((entry,i)=>
        '<section data-stmb-workshop-translation-group><h4 data-stmb-workshop-translate>'+html(entry.comment)+'</h4>'+
        paragraphs(notes.get(entry.uid)??[])+
        '<details data-source-index="'+i+'"><summary>'+html(workshopText('Body','Body'))+'</summary></details></section>').join('');
}

async function chooseSlothMergeCandidates(candidates,translationOptions,report=''){
    const title=workshopText('MergeCandidates','Merge candidates'),review=workshopText('BatchReview','Review selected');
    const help=workshopText('BatchOverlapHelp','Candidates sharing a Scene cannot be selected together. Select all chooses non-overlapping groups.');
    const descriptions=candidates.map((candidate,i)=>
        '<article class="stmb-workshop-selection stmb-merge-choice" data-stmb-workshop-translation-group>'+
        '<label class="checkbox_label"><input type="checkbox" data-workshop-pick="'+i+'"><strong data-stmb-workshop-translate>'+html(mergeCaption(candidate))+'</strong></label>'+
        '<small class="stmb-workshop-entry-meta">'+html(workshopSceneSummary(candidate.plan.sourceEntries))+'</small>'+
        '<small class="stmb-sloth-warning" hidden>'+html(workshopText('Overlap','Shares a Scene with your selection.'))+'</small>'+
        '<p data-stmb-workshop-translate>'+html(candidate.reason)+'</p><details data-candidate="'+i+'"><summary>'+html(workshopText('MergeSources','Scenes and supporting evidence'))+'</summary></details></article>').join('');
    const heading=workshopHeader(title,'code-merge').replace('</h3>',' <button type="button" class="stmb-sloth-info" aria-label="'+html(title)+'" aria-controls="stmb-merge-help" aria-expanded="false"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button></h3>');
    const popup=workshopDialog(heading+'<small id="stmb-merge-help" hidden>'+html(help)+'</small>'+report+
        '<div class="stmb-workshop-batch-actions"><button type="button" class="menu_button" data-workshop-all>'+html(workshopText('BatchAll','Select all'))+'</button>'+
        '<button type="button" class="menu_button" data-workshop-none>'+html(workshopText('BatchNone','Clear selection'))+'</button>'+
        '<span data-workshop-selection-note role="status"></span></div>'+
        '<div class="stmb-workshop-selection-list">'+descriptions+'</div>',review,{wide:true});
    const root=popup.dlg,ok=root.querySelector('.popup-button-ok'),hint=root.querySelector('.stmb-sloth-info');
    const info=root.querySelector('#stmb-merge-help'),note=root.querySelector('[data-workshop-selection-note]');
    const boxes=[...root.querySelectorAll('[data-workshop-pick]')],selected=new Set(),used=new Set(),byScene=new Map();
    const keys=row=>row.sourceUids;
    candidates.forEach((row,i)=>keys(row).forEach(uid=>{
        if(!byScene.has(uid))byScene.set(uid,[]);
        byScene.get(uid).push(i);
    }));
    const update=affected=>{
        for(const i of affected){
            const box=boxes[i],blocked=!selected.has(i)&&keys(candidates[i]).some(uid=>used.has(uid));
            if(box.disabled===blocked)continue;
            box.disabled=blocked;
            box.closest('article').querySelector('.stmb-sloth-warning').hidden=!blocked;
        }
        note.textContent=workshopText('Selected','Selected: {{count}}').replace('{{count}}',selected.size);
        ok.textContent=review+' ('+selected.size+')';
        setSidePromptConfirmationAvailable(ok,selected.size>0);
    };
    const set=(i,on)=>{
        if(on)selected.add(i);else selected.delete(i);
        boxes[i].checked=on;
        for(const uid of keys(candidates[i]))if(on)used.add(uid);else used.delete(uid);
    };
    const change=event=>{
        if(!event.target.matches('[data-workshop-pick]'))return;
        const i=Number(event.target.dataset.workshopPick),uids=keys(candidates[i]);
        if(event.target.checked&&uids.some(uid=>used.has(uid))){event.target.checked=false;return;}
        set(i,event.target.checked);
        update(new Set(uids.flatMap(uid=>byScene.get(uid))));
    };
    const all=()=>{
        for(const i of selected)set(i,false);
        for(const i of selectAllWorkshopRows(candidates,keys))set(i,true);
        update(boxes.keys());
    };
    const clear=()=>{for(const i of selected)set(i,false);update(boxes.keys());};
    const toggle=({target})=>{
        if(!target.open||target.childElementCount!==1)return;
        const outer=target.closest('[data-candidate]');
        if(!outer)return;
        const row=candidates[Number(outer.dataset.candidate)];
        if(target===outer)target.insertAdjacentHTML('beforeend',mergeDetails(row));
        else if(target.hasAttribute('data-source-index')){
            const entry=row.plan.sourceEntries[Number(target.dataset.sourceIndex)];
            target.insertAdjacentHTML('beforeend','<div data-stmb-workshop-translation-group><pre data-stmb-workshop-translate></pre></div>');
            target.querySelector('pre').stmbWorkshopBody=entry.content;
        }else return;
        popup.stmbWorkshopTranslationMount?.(target);
    };
    const listeners=new AbortController(),options={signal:listeners.signal};
    hint.addEventListener('click',()=>{info.hidden=!info.hidden;hint.setAttribute('aria-expanded',String(!info.hidden));},options);
    root.addEventListener('toggle',toggle,{...options,capture:true});
    root.addEventListener('change',change,options);
    root.querySelector('[data-workshop-all]').addEventListener('click',all,options);
    root.querySelector('[data-workshop-none]').addEventListener('click',clear,options);
    update([]);
    try{
        if(await showWorkshopPopup(popup,{...translationOptions,translationSources:()=>{
            const sources=[];
            for(const row of candidates)mergeDetails(row,sources);
            return sources;
        }})!==POPUP_RESULT.AFFIRMATIVE||!selected.size)return null;
        const ids=[...selected].sort((a,b)=>a-b);
        return workshopSelectionOverlaps(candidates,ids,keys)?null:ids.map(i=>candidates[i]);
    }finally{listeners.abort();}
}

/** Explicit reviewed batch on one Memory book, never an automatic repair. */
export async function runNexusSceneMerge({profileIndex, stConnectionProfileId,signal,onSaveStart,onComplete,onBackground}={}) {
    if(collectorBusy)throw new Error(t('A Sloth collection or migration is already in progress.','STMemoryBooks_Runtime_ASlothCollectionOrMigrationIsAlreadyInProgress'));
    collectorBusy=true;
    const translationCache=createSlothWorkshopTranslationCache();
    let progressKey=null;
    let phase='prepare';
    try {
        const settings=extension_settings.STMemoryBooks;
        const ref=structuredClone(getCurrentStmbChatRef());
        progressKey=getStmbChatKey(ref);
        if(ref.type!=='character' || !String(ref.fileName||'').trim()) {
            throw new Error(t('Choose a saved individual-character chat before reviewing Scene merges.','STMemoryBooks_Runtime_ChooseASavedIndividualcharacterChatBeforeReviewingSceneMerges'));
        }
        const roles={
            nexus:getNexusRoleResolutionForChatRef('nexus',ref,settings),
            memory:getNexusRoleResolutionForChatRef('memory',ref,settings),
        };
        if(roles.nexus.state!=='ready'||roles.memory.state!=='ready'||
            roles.nexus.name===roles.memory.name) {
            throw new Error(t('Connect two existing, different Nexus and Memory books first.','STMemoryBooks_Runtime_ConnectTwoExistingDifferentNexusAndMemoryBooksFirst'));
        }
        const names={nexus:roles.nexus.name,memory:roles.memory.name};
        const translationOptions={ref,translationCache,signal,onBackground,kind:'merge',storedBookNames:[names.memory],verifyOrigin:()=>{signal?.throwIfAborted();assertSlothBookRoles(ref,names);}};
        const profile=collectionProfile(settings, profileIndex, stConnectionProfileId);
        if(!profile)throw new Error(t('Choose an AI profile before reviewing Scene merges.','STMemoryBooks_Runtime_ChooseAnAIProfileBeforeReviewingSceneMerges'));
        const title=t('Merge Scenes','STMemoryBooks_SlothMergeButton'),icon='code-merge';
        const readScope=async readSignal=>{
            translationOptions.verifyOrigin();
            const original=await loadServerWorld(names.memory,readSignal);
            readSignal?.throwIfAborted();translationOptions.verifyOrigin();
            const catalog=storedSceneCatalog(original),total=readSlothWorkshopScenes(original)?.total??0;
            return {original,catalog,total};
        };
        const choice=await chooseWorkshopSearchMode({title,icon,question:workshopText('MergeQuestion','Find Scenes that describe one causal incident?'),profile,options:translationOptions,
            readScope,loadPlan:async readSignal=>{
                const scope=await readScope(readSignal);
                let plan=null;
                if(scope.catalog.length>=2)try{plan=workshopSceneBatches(scope.catalog,{merge:true,storedOnly:true});}catch{}
                return {...scope,plan};
            }});
        if(!choice)return {saved:false};
        const {original,catalog,total}=choice.prepared??await readScope(signal);
        translationOptions.storedBooks=[{name:names.memory,original}];
        if(catalog.length<2){await showWorkshopEmpty(workshopText('MergeCandidates','Merge candidates'),workshopScopeNotice(catalog.length,total,0),translationOptions);return {saved:false,reason:'no-candidates'};}
        const direct=choice.mode==='manual';
        let selected;
        if(direct){
            const rows=await chooseWorkshopScenes(catalog,{title,icon,profile,merge:true,options:translationOptions});
            if(!rows)return {saved:false};
            // Resolve the entire selection in saved order. The model never picks members.
            const plan=inspectStoredSceneSelection(original,rows.map(row=>row.uid));
            selected=[{plan,sourceUids:plan.sourceUids}];
        }
        translationOptions.verifyOrigin();
        assertReviewedCache(names.memory,original);
        if(canonicalSlothWriteSnapshot(await loadServerWorld(names.memory))!==canonicalSlothWriteSnapshot(original))throw slothWriteConflict();
        if(!direct){
            const plan=choice.prepared.plan;
            phase='scan';
            const {results,skipped}=await runWorkshopScan(plan,translationOptions,(batch,onPhase,onSkipped)=>suggestSlothSceneMerges({onPhase,onSkipped,
                memory:original,storedOnly:true,profile,settings,signal,verifyOrigin:translationOptions.verifyOrigin,selectedUids:batch.map(x=>x.uid),
                excerptLimit:batch.find(row=>row.excerpt===true)?.excerptLimit??null,
            }));
            const candidates=[...new Map(results.map(c=>[c.sourceUids.join(':'),c])).values()];
            const report=scanReport(plan,skipped,total,candidates.length);
            if(!candidates.length&&skipped)throw Object.assign(new Error('No verifiable candidate group.'),{code:'STMB_SLOTH_WORKSHOP_EVIDENCE'});
            if(!candidates.length){await showWorkshopEmpty(workshopText('MergeCandidates','Merge candidates'),report,translationOptions);return {saved:false,reason:'no-candidates'};}
            selected=await chooseSlothMergeCandidates(candidates,translationOptions,report);
            if(!selected)return {saved:false,reason:'pair-cancelled'};
        }
        assertSlothBookRoles(ref,names);
        phase='draft';
        const draftResults=await runWorkshopDraftBatch(selected,translationOptions,
            (candidate,onPhase)=>composeSlothMergedScene({onPhase,candidate,direct,profile,settings,signal}));
        assertSlothBookRoles(ref,names);
        phase='review';
        const staged=await reviewWorkshopBatch({results:draftResults,original,title,icon,options:translationOptions,
            keys:candidate=>candidate.sourceUids,sources:candidate=>candidate.plan.sourceEntries,parts:draft=>[draft],
            allowDeleteOriginals:true,apply:(book,item,{deleteOriginals})=>stageStoredSceneEdit(book,{
                sourceUids:item.row.sourceUids,parts:item.parts,deleteOriginals,position:getSlothInsertionPositions(settings.moduleSettings).memory,createEntry:next=>createWorldInfoEntry(names.memory,next),
                olderMode:settings.moduleSettings?.nexusOlderSceneMode==='keyword'?'keyword':'vector',
            }).proposedMemory,
        });
        if(staged?.unchanged)return {saved:false,reason:'no-candidates'};
        if(!staged)return {saved:false,reason:'save-cancelled'};
        assertSlothBookRoles(ref,names);
        phase='save';
        const result=await commitWorkshopBooks(ref,names,'merge',[{name:names.memory,original,staged:staged.proposedMemory}],{
            verifyOrigin:translationOptions.verifyOrigin,onSaveStart,requireUndo:staged.deleteOriginals,
        });
        if(result?.success===false)return {saved:false,reason:'save-cancelled'};
        try {await Promise.resolve(reloadEditor(names.memory));}
        catch(error){console.warn('🦥 STMemoryBooks', 'Sloth Memory Scene merge editor refresh failed',error);}
        const savedMessage=t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks');
        if(!onComplete?.(savedMessage))toastr.success(savedMessage,'STMemoryBooks');
        return {saved:true,sourceUids:staged.approved.flatMap(item=>item.row.sourceUids),count:staged.approved.length,result};
    }catch(error){
        if(error?.code==='STMB_WORKSHOP_CANCELLED'||signal?.aborted)throw error;
        console.error('Sloth Scene merge failed at '+phase,error);
        const reason=String(error?.message||error);
        let message;
        if(error?.code==='STMB_SLOTH_INPUT_BUDGET'||error?.code==='STMB_SLOTH_PROVIDER_CONTEXT')throw error;
        if(phase==='save')message=t('Scene merge save failed. Check the original book and recovery details before retrying.','STMemoryBooks_SlothWorkshopMergeSave');
        else if(error?.code==='STMB_SLOTH_MALFORMED_JSON')message=t('The model returned invalid or incomplete JSON. No records were changed.','STMemoryBooks_SlothWorkshopMergeJSON');
        else if(/too large|exceed.*context/i.test(reason))message=t('The selected Scene texts exceed the safe request size. Select fewer Scenes.','STMemoryBooks_SlothWorkshopMergeScope');
        else if(phase==='prepare'&&/duplicate UID|archive|STLO|references|sequence|disabled Scene/i.test(reason))message=t('Scene structure or protected references prevent a safe merge. Inspect the existing records first.','STMemoryBooks_SlothWorkshopMergeStructure');
        else if(phase==='scan'||phase==='draft')message=t('Scene merge analysis failed. Check the model response and connection profile; no records were changed.','STMemoryBooks_SlothWorkshopMergeAnalysis');
        else message=t('Scene merge could not proceed. Check the connected books and current chat.','STMemoryBooks_SlothWorkshopMergePrepare');
        throw new Error(message,{cause:error});
    }finally {
        if(progressKey)setSlothCollectionProgress(progressKey, '');translationCache.clear();collectorBusy=false;
    }
}


async function chooseWorkshopSplitCandidates(candidates,catalog,report,options){
    const lookup=new Map(catalog.map(x=>[x.uid,x]));
    const popup=workshopDialog(workshopHeader(workshopText('SplitCandidates','Split candidates'),'code-branch')+report+workshopBatchPickerTools()+
        '<div class="stmb-workshop-selection-list">'+candidates.map((c,index)=>{const entry=lookup.get(c.uid);return '<article class="stmb-workshop-selection" data-stmb-workshop-translation-group>'+
            workshopBatchRow(index,entry.title)+'<p data-workshop-split-proposal data-stmb-workshop-translate>'+html(c.reason)+'</p><details><summary>'+html(t('Details','STMemoryBooks_SlothRetconDetails'))+'</summary><ul>'+
            c.events.map(e=>'<li data-stmb-workshop-translate>'+html(e)+'</li>').join('')+'</ul></details>'+
            '<details><summary>'+html(workshopText('Body','Body'))+'</summary><pre data-stmb-workshop-translate data-workshop-lazy-body="'+index+'"></pre></details></article>';}).join('')+'</div>',
        workshopText('BatchReview','Review selected'),{wide:true});
    bindWorkshopLazyBodies(popup,candidates.map(row=>lookup.get(row.uid)));
    const picker=bindWorkshopBatchPicker(popup,candidates,row=>[row.uid]);
    return await showWorkshopPopup(popup,options)===POPUP_RESULT.AFFIRMATIVE&&picker.valid()?picker.read():null;
}

export async function runNexusSceneSplit({profileIndex, stConnectionProfileId,signal,onSaveStart,onComplete,onBackground}={}) {
    if(collectorBusy)throw new Error(t('A Sloth collection or repair is already in progress.','STMemoryBooks_Runtime_ASlothCollectionOrRepairIsAlreadyInProgress'));
    collectorBusy=true;
    const translationCache=createSlothWorkshopTranslationCache();
    let progressKey=null;
    try{
        const settings=extension_settings.STMemoryBooks;
        const ref=structuredClone(getCurrentStmbChatRef());
        progressKey=getStmbChatKey(ref);
        if(ref.type!=='character'||!String(ref.fileName||'').trim()) {
            throw new Error(t('Choose a saved individual-character chat before splitting a Scene.','STMemoryBooks_Runtime_ChooseASavedIndividualcharacterChatBeforeSplittingAScene'));
        }
        const roles={
            nexus:getNexusRoleResolutionForChatRef('nexus',ref,settings),
            memory:getNexusRoleResolutionForChatRef('memory',ref,settings),
        };
        if(roles.nexus.state!=='ready'||roles.memory.state!=='ready'||
            roles.nexus.name===roles.memory.name) {
            throw new Error(t('Assign two different character-linked Nexus and Memory lorebooks.','STMemoryBooks_Runtime_AssignTwoDifferentCharacterlinkedNexusAndMemoryLorebooks'));
        }
        const names={nexus:roles.nexus.name,memory:roles.memory.name};
        const profile=collectionProfile(settings,profileIndex,stConnectionProfileId);
        if(!profile)throw new Error(t('Choose an AI profile before reviewing a Scene split.','STMemoryBooks_Runtime_ChooseAnAIProfileBeforeReviewingASceneSplit'));
        const options={ref,signal,translationCache,onBackground,kind:'split',storedBookNames:[names.memory],verifyOrigin:()=>{signal?.throwIfAborted();assertSlothBookRoles(ref,names);}};
        const title=t('Split a Scene','STMemoryBooks_SlothSplitButton'),icon='code-branch';
        const readScope=async readSignal=>{
            options.verifyOrigin();
            const original=await loadServerWorld(names.memory,readSignal);
            readSignal?.throwIfAborted();options.verifyOrigin();
            const catalog=storedSceneCatalog(original),total=readSlothWorkshopScenes(original)?.total??0;
            return {original,catalog,total};
        };
        const choice=await chooseWorkshopSearchMode({title,icon,question:workshopText('SplitQuestion','Find Scenes containing independent completed events?'),profile,options,
            readScope,loadPlan:async readSignal=>{
                const scope=await readScope(readSignal);
                let plan=null;
                if(scope.catalog.length)try{plan=workshopSceneBatches(scope.catalog);}catch{}
                return {...scope,plan};
            }});
        if(!choice)return {saved:false};
        const {original,catalog,total}=choice.prepared??await readScope(signal);
        options.storedBooks=[{name:names.memory,original}];
        if(!catalog.length){await showWorkshopEmpty(workshopText('SplitCandidates','Split candidates'),workshopScopeNotice(0,total,0),options);return {saved:false,reason:'no-candidates'};}
        let scanPlan=choice.mode==='auto'?choice.prepared.plan:null,selected;
        if(choice.mode==='manual'){
            const picked=await chooseWorkshopScenes(catalog,{title,icon,profile,merge:false,options});
            if(!picked)return {saved:false};
            if(picked.length===1)selected=picked;
            else{
                try{scanPlan=workshopSceneBatches(picked);}
                catch{throw new Error(workshopText('AutoUnavailable','Automatic discovery is unavailable. Select a smaller scope manually.'));}
            }
        }
        if(!selected){
            const {results,skipped}=await runWorkshopScan(scanPlan,options,(batch,onPhase,onSkipped)=>suggestSlothSplitCandidates({onPhase,onSkipped,catalog:batch,profile,settings,signal,verifyOrigin:options.verifyOrigin}));
            const candidates=[...new Map(results.map(c=>[c.uid,c])).values()];
            const report=scanReport(scanPlan,skipped,total,candidates.length);
            if(!candidates.length&&skipped)throw Object.assign(new Error('No verifiable candidate group.'),{code:'STMB_SLOTH_WORKSHOP_EVIDENCE'});
            if(!candidates.length){await showWorkshopEmpty(workshopText('SplitCandidates','Split candidates'),report,options);return {saved:false,reason:'no-candidates'};}
            selected=await chooseWorkshopSplitCandidates(candidates,catalog,report,options);
            if(!selected)return {saved:false};
        }
        options.verifyOrigin();
        const plans=new Map(selected.map(row=>[row.uid,inspectStoredSceneSelection(original,[row.uid],{split:true})]));
        const verifyOrigin=options.verifyOrigin;
        const results=await runWorkshopDraftBatch(selected,options,
            (row,onPhase)=>suggestStoredSlothSceneSplit({onPhase,plan:plans.get(row.uid),profile,settings,signal,verifyOrigin}));
        verifyOrigin();
        const staged=await reviewWorkshopBatch({results,original,title,icon,options,
            keys:row=>[row.uid],sources:row=>plans.get(row.uid).sourceEntries,parts:drafts=>drafts,
            allowDeleteOriginals:true,apply:(book,item,{deleteOriginals})=>stageStoredSceneEdit(book,{
                sourceUids:[item.row.uid],parts:item.parts,split:true,deleteOriginals,position:getSlothInsertionPositions(settings.moduleSettings).memory,
                createEntry:next=>createWorldInfoEntry(names.memory,next),
                olderMode:settings.moduleSettings?.nexusOlderSceneMode==='keyword'?'keyword':'vector',
            }).proposedMemory,
        });
        if(staged?.unchanged)return {saved:false,reason:'no-candidates'};
        if(!staged)return {saved:false,reason:'save-cancelled'};
        verifyOrigin();
        const result=await commitWorkshopBooks(ref,names,'split',[{name:names.memory,original,staged:staged.proposedMemory}],{verifyOrigin,onSaveStart,requireUndo:staged.deleteOriginals});
        if(result?.success===false)return {saved:false,reason:'save-cancelled'};
        try{await Promise.resolve(reloadEditor(names.memory));}
        catch(error){console.warn('🦥 STMemoryBooks', 'Sloth Memory split editor refresh failed:',error);}
        const savedMessage=t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks');
        if(!onComplete?.(savedMessage))toastr.success(savedMessage,'STMemoryBooks');
        const retiredUids=staged.approved.map(item=>item.row.uid);
        return {saved:true,retiredUid:retiredUids.length===1?retiredUids[0]:undefined,retiredUids,
            newUids:Object.values(staged.proposedMemory.entries).filter(entry=>!Object.hasOwn(original.entries,String(entry.uid))).map(entry=>entry.uid),count:retiredUids.length,result};
    }finally{if(progressKey)setSlothCollectionProgress(progressKey,'');translationCache.clear();collectorBusy=false;}
}

import { slothToastr as toastr } from './sloth-notifications.js';

// Separate per-chat user file: no large snapshots in ST settings or chat metadata.
const undoFileKey=ref=>'sloth-undo:'+getStmbChatKey(ref);
async function readUndoHistory(ref){
    const key=undoFileKey(ref);
    const snapshot=await recoveryLane(key,()=>slothRecoveryStore.read(key));
    return {key,revision:snapshot.revision,journal:snapshot.record?JSON.parse(snapshot.record.raw):null};
}
async function writeUndoHistory(handle,journal){
    const record=journal===null?null:{version:1,binding:{chatKey:handle.key},raw:stringify(journal),receivedAt:Date.now()};
    const stored=await recoveryLane(handle.key,()=>slothRecoveryStore.replace(handle.key,record,handle.revision));
    handle.revision=stored.revision;handle.journal=journal;
}
export async function runSlothUndoLatest({onNotice,automatic=false,expectedId=''}={}){
    if(collectorBusy||isSlothRoleSyncPending())return {saved:false,reason:'busy'};
    const ref=structuredClone(getCurrentStmbChatRef()),key=getStmbChatKey(ref),settings=extension_settings.STMemoryBooks;
    if(ref.type!=='character'||getMemoryBooksMode(settings,ref,key)!=='sloth'||(automatic&&settings.moduleSettings?.slothAutoRollbackEnabled!==true))return {saved:false};
    if(automatic&&!getSceneMarkers()?.slothCollection?.undoTransactionId)return {saved:false};
    let undoPhase='prepare';
    collectorBusy=true;
    try{
        const roles={nexus:getNexusRoleResolutionForChatRef('nexus',ref,settings).name,memory:getNexusRoleResolutionForChatRef('memory',ref,settings).name};
        assertSlothBookRoles(ref,roles,true);assertSideRenameReady(ref);
        const handle=await readUndoHistory(ref);let journal=handle.journal;
        const markers=getSceneMarkers(),conflict=getSlothSourceConflict(markers,key);
        if(!journal||!markers?.slothCollection?.undoTransactionId||
            journal.id!==markers.slothCollection.undoTransactionId||!['ready','undoing','prepared'].includes(journal.phase)){
            if(!automatic){
                if(typeof slothDebug!=='undefined')slothDebug.record('settings.failed',{operation:'undo-latest',phase:undoPhase,errorCode:'STMB_SLOTH_UNDO_MISSING'},'warning');
                const message=t('No undo record is available for the latest collection. Older versions may not have created one.','STMemoryBooks_SlothUndoNoRecord');
                if(!onNotice?.(message))toastr.info(message,'STMemoryBooks');
            }
            return {saved:false,reason:'no-undo-record'};
        }
        // The final history flag may have failed after a verified save.
        // Promote in memory only after the current receipt, source and all
        // book digests are proven below; no model call or reconstructed text.
        if(journal.phase==='prepared')journal=readySlothUndoJournal(journal,markers.slothCollection,sha256);
        if(expectedId&&(journal.id!==expectedId||journal.phase!=='ready'))throw slothWriteConflict();
        if(automatic&&!conflict)return {saved:false};
        const editMode=!automatic&&conflict?.reason==='edit'?'undo':null;
        const proof=conflict?verifiedSlothDeletionRebase(conflict,chat,sha256):null;
        if(automatic&&(!proof||chat.length!==proof.currentLength))return {saved:false,reason:'unverified-tail'};
        const verifySource=()=>{
            const live=getSceneMarkers(),now=getSlothSourceConflict(live,key);
            if(canonicalSlothWriteSnapshot(now??null)!==canonicalSlothWriteSnapshot(conflict??null)||
                (now&&canonicalSlothWriteSnapshot(verifiedSlothDeletionRebase(now,chat,sha256))!==canonicalSlothWriteSnapshot(proof)))throw slothWriteConflict();
            return validateSlothUndoOrigin(journal,{chatKey:key,roles,markers:live,chat,deletion:proof,editMode},sha256);
        };
        const verifyPersisted=async()=>{
            const stored=await readCurrentSlothChatForWrite(ref);
            if(canonicalSlothWriteSnapshot(normalizeSlothWriteMarkers(stored[0].chat_metadata.STMemoryBooks))!==
                canonicalSlothWriteSnapshot(normalizeSlothWriteMarkers(getSceneMarkers())))throw slothWriteConflict();
            return stored;
        };
        verifySource();
        let snapshot=canonicalSlothWriteSnapshot(chat);
        if(!automatic){
            const popup=markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-sloth-confirm-review"><h3>'+html(t('Undo latest verified collection','STMemoryBooks_SlothUndoLatest'))+'</h3><p>'+html(editMode?t('Keep the current chat text and undo only the latest collection, including its lorebook changes and Hide actions?','STMemoryBooks_SlothUndoEditConfirm'):t('Restore the books, collection checkpoint and message visibility changed by the latest collection? Changed sources or later edits block undo.','STMemoryBooks_SlothUndoConfirm'))+'</p></div>',POPUP_TYPE.CONFIRM,'',{
                okButton:t('Confirm','STMemoryBooks_Confirm'),cancelButton:t('Cancel','STMemoryBooks_Cancel')}));
            if(await popup.show()!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
        }
        const verify=()=>{
            assertSlothBookRoles(ref,roles,true);assertSideRenameReady(ref);
            if(automatic&&extension_settings.STMemoryBooks.moduleSettings?.slothAutoRollbackEnabled!==true)throw Error(t('Automatic rollback was disabled.','STMemoryBooks_Runtime_AutomaticRollbackWasDisabled'));
            if(canonicalSlothWriteSnapshot(chat)!==snapshot)throw slothWriteConflict();
            verifySource();
        };
        verify();
        await verifyPersisted();
        undoPhase='stage';
        const names=new Set((await listSlothSideBooks()).map(book=>book.file_id));
        if(journal.books.some(book=>!names.has(book.name)))throw Object.assign(Error(t('An undo lorebook is missing.','STMemoryBooks_Runtime_AnUndoLorebookIsMissing')),{code:'STMB_SLOTH_UNDO_BOOK'});
        const fresh=new Map();
        for(const book of journal.books)fresh.set(book.name,await loadServerWorld(book.name));
        const states=stageSlothUndoBooks(journal,fresh,sha256);
        verify();await verifyPersisted();
        // Durable intent precedes the first inverse write. A retry may see
        // already restored books, but never a third, externally edited state.
        undoPhase='save';
        await writeUndoHistory(handle,{...journal,phase:'undoing'});
        journal=handle.journal;
        const pending={version:1,chatKey:key,id:journal.id};
        await patchVerifiedSlothMetadata(ref,markers=>{verify();return {...markers,slothUndoPending:pending};});
        const locked=await verifyPersisted();
        if(canonicalSlothWriteSnapshot(locked[0].chat_metadata.STMemoryBooks?.slothUndoPending)!==canonicalSlothWriteSnapshot(pending))
            throw Error(t('The undo recovery marker did not persist.','STMemoryBooks_Runtime_TheUndoRecoveryMarkerDidNotPersist'));
        await commitVerifiedWorldInfoBooks(states,{
            loadFresh:loadServerWorld,save:(name,book)=>saveWorldInfo(name,book,true),
            withLocks:withBothWriteLanes,verifyOrigin:()=>{
                verify();
                if(canonicalSlothWriteSnapshot(getSceneMarkers()?.slothUndoPending)!==canonicalSlothWriteSnapshot(pending))throw slothWriteConflict();
            },
            verifyBeforeWrite:assertReviewedCache,verifyForward:verifyPersisted,
            resetCache:(name,book)=>worldInfoCache.set(name,structuredClone(book)),
        },{equals:(a,b)=>canonicalSlothWriteSnapshot(a)===canonicalSlothWriteSnapshot(b),label:'Sloth collection undo'});
        if(journal.hiddenIds?.length){
            undoPhase='hide';
            const remaining=journal.hiddenIds.filter(id=>(!proof||id<proof.start)&&chat[id]?.is_system===true);
            for(const [start,end] of slothSourceRanges(remaining)){
                verify();await verifyPersisted();verify();
                const restored=canonicalSlothWriteSnapshot(chat.map((message,id)=>id>=start&&id<=end
                    ?{...message,is_system:false}:message));
                await hideChatMessageRange(start,end,true);
                if(getStmbChatKey()!==key||canonicalSlothWriteSnapshot(chat)!==restored)throw slothWriteConflict();
                snapshot=restored;
                await verifyPersisted();verify();
            }
        }
        undoPhase='receipt';
        await patchVerifiedSlothMetadata(ref,async markers=>{
            verify();
            for(const state of states){
                if(canonicalSlothWriteSnapshot(await loadServerWorld(state.name))!==canonicalSlothWriteSnapshot(state.staged))
                    throw slothWriteConflict();
                assertReviewedCache(state.name,state.staged);
            }
            verify();await verifyPersisted();verify();
            return restoreSlothUndoMarkers(markers,journal);
        });
        const stored=await readStoredSlothChat(ref),receipt=stored[0].chat_metadata.STMemoryBooks?.slothCollection??null;
        if(canonicalSlothWriteSnapshot(receipt)!==canonicalSlothWriteSnapshot(journal.beforeReceipt??null)||
            stored[0].chat_metadata.STMemoryBooks?.slothUndoPending)throw Error(t('Restored collection receipt could not be verified.','STMemoryBooks_Runtime_RestoredCollectionReceiptCouldNotBeVerified'));
        if(getSlothRecentCollectionResult(key))recentSlothCollectionResult=null;
        try{await writeUndoHistory(handle,{...journal,phase:'undone'});}catch(error){
            console.warn('🦥 STMemoryBooks','Undo completed; journal finalization deferred.',error);
        }
        invalidateSlothAutomaticProgress();
        for(const state of states)try{await Promise.resolve(reloadEditor(state.name));}catch{}
        const message=t('Saved to lorebooks','STMemoryBooks_SlothRunSavedToBooks');
        if(!onNotice?.(message))toastr.success(message,'STMemoryBooks');
        return {saved:true,receiptVerified:true};
    }catch(error){
        if(error&&typeof error==='object'&&Object.isExtensible(error))error.undoPhase=undoPhase;
        throw error;
    }finally{collectorBusy=false;}
}



// Use the same reviewed Side Prompt transaction and the existing completed
// reply scheduler. No observer, separate timer, Scene receipt or auto-Hide.
async function recoverSlothTrackerSave({ref,roles,preset,record,signal}){
    const key=getStmbChatKey(ref),pending=record.pendingSave,settings=extension_settings.STMemoryBooks;
    const conflict=()=>new Error(t('The previous tracker save could not be verified. Inspect its lorebook and checkpoint before restarting.','STMemoryBooks_SlothTrackerRecoveryConflict'));
    const verifyOrigin=()=>{
        signal?.throwIfAborted();assertSlothSideRunRoles(ref,roles);assertSideRenameReady(ref);
        if(!validSlothTrackerPending(record)||record.chatKey!==key||record.version!==1||
            !Number.isSafeInteger(record.attemptedThrough)||record.attemptedThrough>=chat.length||
            !Number.isSafeInteger(record.checkedThrough)||record.checkedThrough<-1||
            getMemoryBooksMode(settings,ref,key)!=='sloth'||
            pending.storyKey!==slothSideRunStoryKey(ref,roles)||
            pending.destinationKey!==stringify(getSlothSideDestination(settings,preset.id,ref))||
            !isSlothSideLinked(settings,preset.id,ref)||
            stringify(getSceneMarkers()?.slothTrackerCheckpoints?.[preset.id]??null)!==stringify(record)||
            trackerPrefixFingerprint(chat,record.attemptedThrough,fingerprintSlothReviewedRanges)!==record.fingerprint)
            throw conflict();
    };
    verifyOrigin();await readCurrentSlothChatForWrite(ref);verifyOrigin();
    const names=(await listSlothSideBooks()).map(book=>book.file_id);
    const book=names.includes(pending.book)?await loadServerWorld(pending.book,signal):null;
    if(book)assertReviewedCache(pending.book,book);
    const result=reconcileSlothTrackerReceipt(book,record,preset.id,sha256);
    if(result.status==='conflict')throw conflict();
    if(result.status==='committed'&&preset.destination.create){
        // The book may have been persisted before its automatic link failed.
        // Finish only the already approved link, then verify the saved binding.
        verifyOrigin();
        await ensureSlothSideBookLink(ref,pending.book,verifyOrigin);
        const disk=await readNexusSetupSettings();
        const {character}=getActiveNexusRoleContext(settings);
        if(!getLinkedCharacterWorlds({character,worldInfo:disk.world}).includes(pending.book))throw conflict();
        verifyOrigin();
    }
    // Repair only the tracker marker; don't touch Scene coverage or request AI.
    await patchVerifiedSlothMetadata(ref,async markers=>{
        verifyOrigin();
        const latestNames=(await listSlothSideBooks()).map(book=>book.file_id);
        const latest=latestNames.includes(pending.book)?await loadServerWorld(pending.book,signal):null;
        if(canonicalSlothWriteSnapshot(latest)!==canonicalSlothWriteSnapshot(book))throw conflict();
        if(latest)assertReviewedCache(pending.book,latest);
        verifyOrigin();
        return {...markers,slothTrackerCheckpoints:{...(markers.slothTrackerCheckpoints||{}),[preset.id]:result.next}};
    });
    const saved=await readCurrentSlothChatForWrite(ref);
    if(stringify(saved[0].chat_metadata.STMemoryBooks?.slothTrackerCheckpoints?.[preset.id])!==stringify(result.next))throw conflict();
    if(result.status==='committed')toastr.success(t('The saved tracker record was recovered without another AI request.','STMemoryBooks_SlothTrackerRecoveryDone'),'STMemoryBooks');
    return result.status;
}

export async function runSlothTrackers({profileIndex,stConnectionProfileId,signal,onSaveStart,automaticChatKey}={}){
    if(collectorBusy||isSlothRoleSyncPending())return {saved:false,reason:'busy'};
    const ref=structuredClone(getCurrentStmbChatRef()),key=getStmbChatKey(ref),settings=extension_settings.STMemoryBooks;
    if(ref.type!=='character'||!ref.fileName||key!==automaticChatKey||getMemoryBooksMode(settings,ref,key)!=='sloth')
        return {saved:false,reason:'mode-inactive'};
    const presetList=()=>getRunnableSlothSidePresets(settings,ref).filter(p=>p.trackerInterval>0);
    const stateFor=id=>getSceneMarkers()?.slothTrackerCheckpoints?.[id]??null;
    const planned=presetList().map(p=>[p,planSlothTracker(chat,key,stateFor(p.id),p.trackerInterval,fingerprintSlothReviewedRanges)])
        .filter(([preset,plan])=>plan||stateFor(preset.id)?.pendingSave);
    if(!planned.length)return {saved:false,reason:'not-due'};
    const roles=getSlothSideRunRoles(ref,settings);
    if(!roles)return {saved:false,reason:'books-unavailable'};
    if(hasLocalSlothUndoPending(getSceneMarkers(),ref)||getSlothSourceConflict(getSceneMarkers(),key))return {saved:false,reason:'source-conflict'};
    const profile=collectionProfile(settings,profileIndex,stConnectionProfileId);
    if(!profile&&!planned.some(([preset])=>stateFor(preset.id)?.pendingSave))return {saved:false,reason:'profile-unavailable'};
    collectorBusy=true;
    let saved=false;
    try{
        assertSlothSideRunRoles(ref,roles);
        for(const [preset,initialPlan] of planned){
            signal?.throwIfAborted();
            const pending=stateFor(preset.id);
            if(pending?.pendingSave){
                try{
                    const recovered=await recoverSlothTrackerSave({ref,roles,preset,record:pending,signal});
                    saved||=recovered==='committed';
                }catch(error){
                    if(signal?.aborted)throw error;
                    if(typeof slothDebug!=='undefined')slothDebug.error('tracker.recovery.failed',error);
                    toastr.warning(t('The previous tracker save could not be verified. Inspect its lorebook and checkpoint before restarting.','STMemoryBooks_SlothTrackerRecoveryConflict'),'STMemoryBooks',{preventDuplicates:true});
                    continue;
                }
            }
            const plan=planSlothTracker(chat,key,stateFor(preset.id),preset.trackerInterval,fingerprintSlothReviewedRanges);
            if(!pending?.pendingSave&&stringify(plan)!==stringify(initialPlan))throw slothWriteConflict();
            if(plan?.blocked){
                toastr.warning(t('The tracker checkpoint no longer matches this chat. Review the source before restarting the tracker.','STMemoryBooks_SlothTrackerCheckpointConflict'),'STMemoryBooks',{preventDuplicates:true});
                continue;
            }
            if(!plan||!profile)continue;
            const previous=plan.previous,ids=plan.ids,options={allowHidden:false};
            const fingerprint=fingerprintSlothChat(chat,ids,options);
            const attempt=makeSlothTrackerCheckpoint(chat,key,plan.attemptedThrough,fingerprintSlothReviewedRanges,plan.checkedThrough);
            let expected=previous;
            const verifyOrigin=()=>{
                signal?.throwIfAborted();
                assertSlothSideRunSource(ref,roles,ids,fingerprint,options);
                if(getSlothSourceConflict(getSceneMarkers(),key)||
                    stringify(stateFor(preset.id))!==stringify(expected)||
                    trackerPrefixFingerprint(chat,attempt.attemptedThrough,fingerprintSlothReviewedRanges)!==attempt.fingerprint||
                    !presetList().some(p=>p.id===preset.id&&p.trackerInterval===preset.trackerInterval&&
                        p.text===preset.text&&p.responseFormat===preset.responseFormat&&p.recall===preset.recall&&
                        stringify(p.destination)===stringify(preset.destination)))throw slothWriteConflict();
            };
            const verifySource=async()=>{verifyOrigin();await readCurrentSlothChatForWrite(ref);verifyOrigin();};
            const saveCheckpoint=async (next,retryNoDetails=false)=>{
                const markerProof=markers=>canonicalSlothWriteSnapshot(normalizeSlothWriteMarkers(markers));
                const readOptions=retryNoDetails?{onStoredSourceConflict:()=>{
                    // The queued host writes carry the same stale message body.
                    cancelDebouncedMetadataSave();
                    cancelDebouncedChatSave();
                }}:undefined;
                const readMarkers=async()=> (await readCurrentSlothChatForWrite(ref,readOptions))[0].chat_metadata.STMemoryBooks;
                let before,staged;
                const verifyStored=async()=>{
                    expected=next;
                    if(stringify((await readMarkers())?.slothTrackerCheckpoints?.[preset.id])!==stringify(next))
                        throw slothWriteConflict();
                };
                try{
                    await patchVerifiedSlothMetadata(ref,markers=>{
                        verifyOrigin();
                        // This write already includes the live chat metadata,
                        // including any variables set while expanding the prompt.
                        if(retryNoDetails)cancelDebouncedMetadataSave();
                        before=markers;
                        staged={...markers,slothTrackerCheckpoints:{...(markers.slothTrackerCheckpoints||{}),[preset.id]:next}};
                        return staged;
                    },readOptions);
                    await verifyStored();
                }catch(error){
                    if(!retryNoDetails||!staged)throw error;
                    // SillyTavern can keep the proposed metadata in memory when the
                    // server save fails. Retry only our exact checkpoint, and only
                    // while the original chat and the rest of the metadata match.
                    const oldProof=markerProof(before),newProof=markerProof(staged);
                    const localProof=markerProof(getSceneMarkers());
                    if(localProof!==oldProof&&localProof!==newProof)throw error;
                    try{
                        expected=localProof===newProof?next:before.slothTrackerCheckpoints?.[preset.id]??null;
                        verifyOrigin();
                        const persisted=markerProof(await readMarkers());
                        verifyOrigin();
                        if(persisted===newProof&&localProof===newProof)return;
                        if(persisted!==oldProof)throw error;
                        await patchStmbMetadataForChatRef(ref,async markers=>{
                            verifyOrigin();
                            const disk=(await readCurrentSlothChatForWrite(ref,readOptions))[0].chat_metadata;
                            if(markerProof(markers)!==localProof||markerProof(disk.STMemoryBooks)!==oldProof)throw slothWriteConflict();
                            verifyOrigin();
                            cancelDebouncedMetadataSave();
                            return staged;
                        });
                        await verifyStored();
                    }catch(retryError){
                        if(getStmbChatKey()===key&&markerProof(getSceneMarkers())===newProof)chat_metadata.STMemoryBooks=before;
                        throw retryError;
                    }
                }
            };
            // A durable attempted-through marker prevents repeated paid calls
            // on cancellation, failure, or reload. It is NOT saved coverage.
            await verifySource();await saveCheckpoint(attempt);
            const outcome=await runReviewedSlothSidePrompts({ref,roles,presets:[preset],profile,signal,onSaveStart,
                source:{ids,entry:{content:''}},verifyOrigin,verifySource,
                onBeforeWrite:async(state,destination)=>{
                    await verifySource();
                    const pendingAttempt=makeSlothTrackerPending(attempt,{
                        id:crypto.randomUUID?.()||sha256(String(Date.now())+Math.random()),name:state.name,isNew:destination.isNew,
                        destinationKey:stringify(preset.destination),storyKey:slothSideRunStoryKey(ref,roles),
                        reviewedThrough:ids.at(-1),original:state.original,hash:sha256,
                    });
                    // Persist the exact destination before saving its approved
                    // entries; the receipt is written together with the data.
                    await saveCheckpoint(pendingAttempt);
                    stageSlothTrackerReceipt(state.staged,state.original,pendingAttempt,preset.id,sha256);
                }});
            if(outcome?.saved||outcome?.reason==='no-details'){
                try{await saveCheckpoint({...attempt,checkedThrough:ids.at(-1)},outcome.reason==='no-details');}
                catch(error){
                    console.warn('🦥 STMemoryBooks: tracker checkpoint verification failed',error);
                    const notice=outcome.saved
                        ?t('The tracker result was written, but its checkpoint could not be verified. Reload the chat to recover the previous save.','STMemoryBooks_SlothTrackerCheckpointSaveFailed')
                        :t('No new details were found, but the tracker checkpoint could not be saved. Reload the chat before continuing.','STMemoryBooks_SlothTrackerNoDetailsCheckpointFailed');
                    toastr.warning(notice,'STMemoryBooks',{preventDuplicates:true});
                    throw error;
                }
                if(outcome.saved&&outcome.savedSideBindings?.length)await persistSlothSavedSideBindings(ref,outcome.savedSideBindings);
                saved||=outcome.saved;
            }
        }
        return {saved};
    }catch(error){
        if(!signal?.aborted&&typeof slothDebug!=='undefined')slothDebug.error('tracker.failed',error);
        throw error;
    }finally{collectorBusy=false;}
}

export async function resetSlothTrackerCheckpoint(presetId,expectedRef=getCurrentStmbChatRef()){
    if(collectorBusy||isSlothRoleSyncPending())throw Error(t('Finish the current memory operation first.','STMemoryBooks_Runtime_FinishTheCurrentMemoryOperationFirst'));
    const ref=structuredClone(expectedRef),key=getStmbChatKey(ref);
    if(ref.type!=='character'||getStmbChatKey()!==key||getMemoryBooksMode(extension_settings.STMemoryBooks,ref,key)!=='sloth')
        throw slothWriteConflict();
    if(hasLocalSlothUndoPending(getSceneMarkers(),expectedRef))throw Error(t('Finish the interrupted undo first.','STMemoryBooks_Runtime_FinishTheInterruptedUndoFirst'));
    collectorBusy=true;
    try{
        const record=makeSlothTrackerCheckpoint(chat,key,chat.length-1,fingerprintSlothReviewedRanges);
        await patchVerifiedSlothMetadata(ref,markers=>{
            if(trackerPrefixFingerprint(chat,record.attemptedThrough,fingerprintSlothReviewedRanges)!==record.fingerprint)
                throw slothWriteConflict();
            return {...markers,slothTrackerCheckpoints:{...(markers.slothTrackerCheckpoints||{}),[presetId]:record}};
        });
        const stored=await readCurrentSlothChatForWrite(ref);
        if(stringify(stored[0].chat_metadata.STMemoryBooks?.slothTrackerCheckpoints?.[presetId])!==stringify(record))
            throw slothWriteConflict();
        return record;
    }finally{collectorBusy=false;}
}


// Copy only a verified saved tip. Earlier branches can start with empty books.
export async function prepareSlothBranch({copy=false}={}){
    if(collectorBusy||isSlothRoleSyncPending())return {saved:false,reason:'busy'};
    const ref=structuredClone(getCurrentStmbChatRef()),key=getStmbChatKey(ref),settings=extension_settings.STMemoryBooks;
    const parentFile=getSlothBranchParent(ref);
    if(!parentFile||getMemoryBooksMode(settings,ref,key)!=='sloth')return {saved:false,reason:'not-branch'};
    const previous=settings.nexusChatRoleOverrides?.[key];
    const branchSource=copy?'verified-tip':'empty';
    if(usesSlothBranchBooks(settings,ref,key)&&!previous?.branchPending)return {saved:false,reason:'already-independent'};
    if(previous?.branchPending&&['verified-tip','empty'].includes(previous.branchSource)&&previous.branchSource!==branchSource)
        throw new Error(t('Finish the pending lorebook copy before choosing a different option.','STMemoryBooks_SlothBranchFinishPending'));
    collectorBusy=true;
    try{
        const parent={...ref,fileName:parentFile,mainChat:''},parentKey=getStmbChatKey(parent);
        const childStored=await readCurrentSlothChatForWrite(ref,{checkInheritedUndo:false});
        const currentMarkers=childStored[0].chat_metadata.STMemoryBooks||{};
        if(hasLocalSlothUndoPending(currentMarkers,ref))
            throw new Error(t('Resolve this branch’s own pending recovery first.','STMemoryBooks_Runtime_ResolveThisBranchsOwnPendingRecoveryFirst'));
        if(currentMarkers.slothCollection?.chatKey===key&&!previous?.branchPending)
            throw new Error(t('This branch already has collection history. Do not reset its bindings.','STMemoryBooks_Runtime_ThisBranchAlreadyHasCollectionHistoryDoNotResetItsBindings'));
        let parentStored=null,parentMarkers={},parentRoles={},sources=new Map(),bindings=[];
        if(copy){
            parentStored=await readStoredSlothChat(parent);
            try{assertSlothBranchTip(parentStored.slice(1),childStored.slice(1));}
            catch{
                throw new Error(t('Copy lorebooks from the last saved message of the parent chat. For an earlier branch, start with empty lorebooks.',
                    'STMemoryBooks_SlothBranchCopyTipRequired'));
            }
            parent.mainChat=String(parentStored[0].chat_metadata.main_chat||'');
            parentMarkers=parentStored[0].chat_metadata.STMemoryBooks||{};
            parent.slothBranchPrepared=parentMarkers.slothBranchSetup?.chatKey===parentKey;
            parent.slothBranchSource=parent.slothBranchPrepared?parentMarkers.slothBranchSetup.source:undefined;
            if(hasLocalSlothUndoPending(parentMarkers,parent)||parentMarkers.slothSourceConflict)
                throw new Error(t('Resolve the parent’s pending recovery before copying.','STMemoryBooks_Runtime_ResolveTheParentsPendingRecoveryBeforeCopying'));
            await assertInheritedSlothUndoClear(parent,parentMarkers);
            for(const role of ['nexus','memory']){
                const r=getNexusRoleResolutionForChatRef(role,parent,settings);
                if(r.state!=='ready')throw new Error(t('Both parent books must be connected before copying.','STMemoryBooks_Runtime_BothParentBooksMustBeConnectedBeforeCopying'));
                parentRoles[role]=r.name;
            }
            if(parentRoles.nexus===parentRoles.memory)throw new Error(t('Parent roles must be distinct.','STMemoryBooks_Runtime_ParentRolesMustBeDistinct'));
            assertSlothLegacyCoverage(getSlothLegacyCoverage(parentMarkers,parentKey,parentRoles),parentStored.slice(1));
            const params=settings.moduleSettings||{};
            const parentIndependent=usesSlothBranchBooks(settings,parent,parentKey);
            const selected=parentIndependent?params.slothSideChatBooks:params.slothSideBooks;
            const available=await listSlothSideBooks();
            for(const [tuple,choice] of Object.entries(selected||{})){
                let id;try{const p=JSON.parse(tuple);if(p[0]!==ref.avatarUrl)continue;
                    if(parentIndependent){if(p[1]!==parentFile)continue;id=p[2];}else id=p[1];}catch{continue;}
                if(typeof id!=='string'||!choice||id===SLOTH_NPC_RECORDS_ID)continue;
                if(choice===':little-things:'){
                    const found=available.filter(book=>sameSlothBranchSideOwner(book,parent,settings));
                    if(found.length>1)throw new Error(t('Choose one parent Side Prompt destination before copying.','STMemoryBooks_Runtime_ChooseOneParentSidePromptDestinationBeforeCopying'));
                    bindings.push({id,source:found[0]?.file_id||'',create:true});
                }else bindings.push({id,source:choice,create:false});
            }
            const npc=getSlothSideDestination(settings,SLOTH_NPC_RECORDS_ID,parent).book;
            if(npc)bindings.push({id:SLOTH_NPC_RECORDS_ID,source:npc,create:false});
            for(const sourceName of new Set([parentRoles.nexus,parentRoles.memory,...bindings.map(b=>b.source).filter(Boolean)])){
                const data=await loadServerWorld(sourceName);assertReviewedCache(sourceName,data);sources.set(sourceName,data);
            }
        }
        const makeName=(kind,source)=>'Sloth '+kind+' Branch '+sha256(key+'|'+source+'|'+kind).slice(0,16);
        const childRoles={nexus:makeName('Nexus',copy?parentRoles.nexus:'empty'),memory:makeName('Memory',copy?parentRoles.memory:'empty')};
        // A partially persisted transaction may only resume its own pair.
        if(previous?.branchPending&&(previous.nexus!==childRoles.nexus||previous.memory!==childRoles.memory))
            throw new Error(t('Finish the pending lorebook copy before choosing a different option.','STMemoryBooks_SlothBranchFinishPending'));
        const mappings=new Map(copy?[[parentRoles.nexus,childRoles.nexus],[parentRoles.memory,childRoles.memory]]:[]);
        if(copy)for(const source of sources.keys())if(!mappings.has(source))mappings.set(source,makeName('Side',source));
        const stages=new Map();
        if(copy)for(const [source,book] of sources){
            const kind=source===parentRoles.nexus?'nexus':source===parentRoles.memory?'memory':'side';
            stages.set(mappings.get(source),stageSlothBranchBook(book,{parent,child:ref,parentRoles,childRoles,mappings,sourceName:source,kind,chatLength:chat.length}));
        }else for(const [kind,name] of Object.entries(childRoles))stages.set(name,{entries:{},extensions:{stmbSlothBranchCopy:{version:1,avatar:ref.avatarUrl,branchChat:ref.fileName,kind,sourceName:''}}});
        const stageMarkers=markers=>{
            const next=stageSlothBranchMarkers(markers,parentMarkers,{parentKey,childKey:key,parentRoles,childRoles,chatLength:chat.length,copy});
            if(copy)for(const {id,source} of bindings){
                const checkpoint=parentMarkers.slothTrackerCheckpoints?.[id];
                if(!source||checkpoint?.version!==1||checkpoint.chatKey!==parentKey||!Number.isSafeInteger(checkpoint.checkedThrough)||checkpoint.checkedThrough<0||checkpoint.checkedThrough>checkpoint.attemptedThrough||checkpoint.attemptedThrough>=chat.length)continue;
                if(trackerPrefixFingerprint(parentStored.slice(1),checkpoint.attemptedThrough,fingerprintSlothReviewedRanges)!==checkpoint.fingerprint)continue;
                (next.slothTrackerCheckpoints||={})[id]=makeSlothTrackerCheckpoint(chat,key,checkpoint.checkedThrough,fingerprintSlothReviewedRanges);
            }
            return next;
        };
        const stagedMarkers=stageMarkers(currentMarkers);
        const previousRaw=structuredClone(settings.nexusChatRoleOverrides?.[key]??null);
        const params=settings.moduleSettings||{};
        const previousDest=structuredClone(params.slothSideChatBooks||{});
        const previousEntries=structuredClone(params.slothSideEntries||{});
        const nextDest={...previousDest},nextEntries={...previousEntries};
        const belongs=k=>{try{const p=JSON.parse(k);return p[0]===ref.avatarUrl&&p[1]===ref.fileName;}catch{return false;}};
        for(const k of Object.keys(nextDest))if(belongs(k))delete nextDest[k];
        for(const k of Object.keys(nextEntries))if(belongs(k))delete nextEntries[k];
        if(copy)for(const {id,source,create} of bindings){
            const dest=source?mappings.get(source):create?':little-things:':'';
            if(!dest)continue;
            const k=slothBranchSideStorageKey(ref,id);nextDest[k]=dest;
            const old=previousEntries[slothBranchSideStorageKey(parent,id)];
            if(old?.book===source&&Object.values(stages.get(dest)?.entries||{}).some(entry=>entry.uid===old.uid))
                nextEntries[k]={...old,book:dest};
        }
        const snapshot=canonicalSlothWriteSnapshot;
        const verifyChild=async()=>{
            const saved=await readCurrentSlothChatForWrite(ref,{checkInheritedUndo:false});
            if(snapshot(saved.slice(1))!==snapshot(childStored.slice(1)))throw slothWriteConflict();
            if(getMemoryBooksMode(settings,ref,key)!=='sloth')throw slothWriteConflict();
            if(copy&&snapshot(await readStoredSlothChat(parent))!==snapshot(parentStored))throw slothWriteConflict();
            return saved;
        };
        const verifySources=async()=>{await verifyChild();if(copy)for(const role of ['nexus','memory']){
            const r=getNexusRoleResolutionForChatRef(role,parent,settings);if(r.state!=='ready'||r.name!==parentRoles[role])throw new Error(t('Parent bindings changed during branch setup.','STMemoryBooks_Runtime_ParentBindingsChangedDuringBranchSetup'));
        }for(const [name,book] of sources){
            assertReviewedCache(name,book);
            if(snapshot(await loadServerWorld(name))!==snapshot(book))throw new Error(t('A parent book changed during branch setup.','STMemoryBooks_Runtime_AParentBookChangedDuringBranchSetup'));
        }};
        const checkSettings=async(expected,expectedDest,expectedEntries)=>{
            const stored=await readNexusSetupSettings(),e=stored.extensions;
            if(snapshot(e?.nexusChatRoleOverrides?.[key]??null)!==snapshot(expected)||
                snapshot(e?.moduleSettings?.slothSideChatBooks||{})!==snapshot(expectedDest)||
                snapshot(e?.moduleSettings?.slothSideEntries||{})!==snapshot(expectedEntries))
                throw new Error(t('Branch settings changed in another session.','STMemoryBooks_Runtime_BranchSettingsChangedInAnotherSession'));
            return stored;
        };
        await withBothWriteLanes([...sources.keys(),...stages.keys()],async()=>{
            await verifySources();await checkSettings(previousRaw,previousDest,previousEntries);
            const forbidden=slothBranchForbiddenBooks(settings,ref,key);
            if([...stages.keys()].some(name=>forbidden.has(name)))throw new Error(t('A branch book is already assigned to another story.','STMemoryBooks_Runtime_ABranchBookIsAlreadyAssignedToAnotherStory'));
            for(const [name,book] of stages){
                await verifyChild();
                const existing=(await listSlothSideBooks()).find(item=>item.file_id.normalize('NFKC').toLowerCase()===name.toLowerCase());
                if(existing){
                    if(existing.file_id!==name||snapshot(await loadServerWorld(name))!==snapshot(book))
                        throw new Error('A branch copy with a different version already exists: '+name);
                }else await saveWorldInfo(name,book,true);
                if(snapshot(await loadServerWorld(name))!==snapshot(book))throw new Error('Branch copy could not be verified: '+name);
            }
            await verifySources();await checkSettings(previousRaw,previousDest,previousEntries);
            // Persist the pending gate before linking the copies to the character.
            settings.nexusChatRoleOverrides ||= {};
            setNexusChatRoleOverride(settings.nexusChatRoleOverrides,ref,key,childRoles);
            const pending={...settings.nexusChatRoleOverrides[key],branchSource,branchPending:true};
            settings.nexusChatRoleOverrides[key]=pending;
            settings.nexusChatScopedWorlds ||= {};rememberNexusChatWorlds(settings.nexusChatScopedWorlds,ref.avatarUrl,childRoles);
            params.slothSideChatBooks=nextDest;params.slothSideEntries=nextEntries;
            await saveSettings();await checkSettings(pending,nextDest,nextEntries);
            await verifyChild();
            await charUpdateAddAuxWorld(ref.avatarUrl,[...stages.keys()]);
            await updateWorldInfoList();await saveSettings();
            const linked=await checkSettings(pending,nextDest,nextEntries);
            if([...stages.keys()].some(name=>!getLinkedCharacterWorlds({character:getActiveNexusRoleContext(settings).character,worldInfo:linked.world}).includes(name)))
                throw new Error(t('Branch links could not be verified.','STMemoryBooks_Runtime_BranchLinksCouldNotBeVerified'));
            await patchVerifiedSlothMetadata(ref,markers=>{
                if(hasLocalSlothUndoPending(markers,ref)||
                    snapshot(markers.slothCollection??null)!==snapshot(currentMarkers.slothCollection??null))throw slothWriteConflict();
                return stageMarkers(markers);
            },{checkInheritedUndo:false});
            const saved=await verifyChild();
            if(snapshot(saved[0].chat_metadata.STMemoryBooks?.slothBranchSetup)!==snapshot(stagedMarkers.slothBranchSetup)||
                snapshot(saved[0].chat_metadata.STMemoryBooks?.slothCollection??null)!==snapshot(stagedMarkers.slothCollection??null)||
                snapshot(saved[0].chat_metadata.STMemoryBooks?.slothTrackerCheckpoints??null)!==snapshot(stagedMarkers.slothTrackerCheckpoints??null))
                throw new Error(t('Branch receipt could not be verified.','STMemoryBooks_Runtime_BranchReceiptCouldNotBeVerified'));
            await checkSettings(pending,nextDest,nextEntries);
            for(const [name,book] of stages)if(snapshot(await loadServerWorld(name))!==snapshot(book))throw new Error(t('A branch copy changed before activation.','STMemoryBooks_Runtime_ABranchCopyChangedBeforeActivation'));
            const ready={...pending};delete ready.branchPending;
            settings.nexusChatRoleOverrides[key]=ready;
            try{await saveSettings();await checkSettings(ready,nextDest,nextEntries);}
            catch(error){settings.nexusChatRoleOverrides[key]=pending;throw error;}
        });
        invalidateSlothAutomaticProgress();
        return {saved:true,books:childRoles};
    }finally{collectorBusy=false;}
}

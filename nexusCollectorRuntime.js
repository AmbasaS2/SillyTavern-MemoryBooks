// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
//
// Classify and write memories in one request, then validate, stage and save.

import { getSlothBranchParent,usesSlothBranchBooks,slothBranchForbiddenBooks,slothBranchSideDestinationAllowed,slothBranchSideStorageKey,assertSlothBranchTip,stageSlothBranchBook,stageSlothBranchMarkers,sameSlothBranchSideOwner,isReservedSlothBranchBook } from './slothBranchPolicy.js';
import { SLOTH_NPC_RECORDS_ID,hasSlothNpcChatBinding,slothNpcBinding,canBindSlothNpcBook,listSlothNpcAdoptionEntries,stageSlothNpcAdoption,listSlothNpcWorkshopSources,stageSlothNpcWorkshopCopies,applySlothNpcWorkshopRecall,suggestSlothNpcWorkshopAdoptions } from './slothNpcRecords.js';
import { getNexusChatRoleOverride,setNexusChatRoleOverride } from './nexusChatRoleOverrides.js';
import { rememberNexusChatWorlds } from './nexusWorldInfoScope.js';
import { getMemoryBooksMode } from './memoryBooksMode.js';
import { resolveSlothReviewProfile, resolveSlothTranslationProfile, getSlothProfileChoice, resolveSlothProfileChoice } from './slothProfileSelection.js';
import { readSlothBookCoverage, mergeSlothCoverageRanges } from './slothMemoryBoundary.js';
import { getSlothSourceConflict, sourceReferenceRanges, stageSlothSourceRepair, repairSlothSourceMarkers, verifiedSlothDeletionRebase } from './slothSourceIntegrity.js';
import { sameSlothDraftBinding, canReplaySlothPartial } from './slothSingleRecovery.js';
import { stableHashString } from './clipReviewPolicy.js';
import { cancelDebouncedChatSave, chat, chat_metadata, eventSource, getRequestHeaders, menu_type, saveSettings, main_api } from '../../../../script.js';
import { Popup, POPUP_TYPE, POPUP_RESULT } from '../../../popup.js';
import { hideChatMessageRange } from '../../../chats.js';
import { cancelDebouncedMetadataSave, extension_settings } from '../../../extensions.js';
import { saveWorldInfo, createWorldInfoEntry, reloadEditor, worldInfoCache,
    charUpdateAddAuxWorld, updateWorldInfoList } from '../../../world-info.js';
import { getTokenCountAsync, getTokenizerModel } from '../../../tokenizers.js';
import { DOMPurify, sha256, showdown } from '../../../../lib.js';
import { createSlothRecoveryStore, selectSlothRecoveryRecord } from './slothRecoveryStore.js';
import { escapeHtml } from '../../../utils.js';
import { translate, getCurrentLocale } from '../../../i18n.js';
import { wireSideDraftTranslation } from './slothSideDraftTranslation.js';
import { createSlothWorkshopTranslationSession, createSlothWorkshopTranslationCache } from './slothWorkshopDraftTranslation.js';
import { SLOTH_RECALL_CHOICES, renderWorkshopRecallField, renderWorkshopRecallBulk, wireWorkshopRecallPicker, wireWorkshopBackupPicker,
    readSlothWorkshopScenes, recentSlothWorkshopScenes } from './slothWorkshopUi.js';
import { RETCON_MAX_INSTRUCTION, hasForeignSlothRetconRole, buildSlothRetconCatalog, stageSlothRetcon, stageSlothRetconRestore } from './slothWorkshopRetcon.js';
import { slothRetconUndoKey, makeSlothRetconUndo, stageSlothRetconUndo } from './slothRetconUndo.js';
import { getCurrentStmbChatRef, getStmbChatKey, patchStmbMetadataForChatRef, setSlothCollectionProgress, withStmbWriteLane } from './stmbJobs.js';
import { getSceneMarkers } from './sceneManager.js';
import { waitForProgressChatSave } from './stmbProgress.js';
import { getActiveNexusRoleContext, getNexusRoleResolutionForChatRef } from './nexusCharacterRolesRuntime.js';
import { parseReviewedSegments, fingerprintSlothChat, fingerprintSlothReviewedRanges, stageNexusEdits, stageMemoryScenes,
    listSlothUntrackedScenes, findSlothLegacyEvidence,
    getSlothHideRanges, normalizeSlothVisibleTail, slothSourceRanges, stageNexusRecallSettings, getNexusRecallModes, slothDisplayAnchorTitle } from './nexusCollectionPolicy.js';
import { composeSingleSlothCollection, composeSlothScene,
    suggestSlothSceneMerges, composeSlothMergedScene, suggestSlothSceneSplit, suggestSlothSplitCandidates, compressSlothScene, suggestSlothNexusHealthReview, translateSlothSideDraft, translateSlothWorkshopDrafts, suggestSlothRetcon } from './nexusCollectionAI.js';
import { workshopSceneBatches, workshopRecallMode, workshopRecallRows, stageWorkshopRecallEntries, workshopHistoryKey, makeWorkshopRecord, readWorkshopHistory, appendWorkshopHistory, inspectWorkshopRecord } from './slothWorkshopMaintenance.js';
import { getCompressibleScene, SLOTH_COMPRESSION_AMOUNTS, stageSlothSceneCompression } from './nexusSceneCompression.js';
import { commitSlothBooks, commitVerifiedWorldInfoBooks } from './nexusCollectionCommit.js';
import { createSlothUndoJournal, appendSlothUndoBook, readySlothUndoJournal, validateSlothUndoOrigin, stageSlothUndoBooks, restoreSlothUndoMarkers, getInheritedSlothUndoOrigin, hasLocalSlothUndoPending } from './slothUndoJournal.js';
import { commitSlothNexusMigration } from './nexusLegacyMigrationCommit.js';
import { stageNexusSceneMerge } from './nexusSceneMerge.js';
import { inspectNexusSceneSplit, inspectNexusSceneSplitAvailability, validateNexusSceneSplitProposal,
    stageNexusSceneSplit } from './nexusSceneSplit.js';
import { markStmbPopup } from './utils.js';
import { getLinkedCharacterWorlds, getCharacterNexusRoles, setCharacterNexusRole } from './nexusCharacterRoles.js';
import { autoLinkCharacterBooks, getCharacterAuxBooks, isSlothRoleSyncPending } from './nexusAuxLinks.js';
import { canInitializeNexusBooks, getNexusCompanionPlan, initialNexusBookNames,
    commitInitialNexusBooks } from './nexusInitialSetup.js';
import { compileScene, createSceneRequest } from './chatcompile.js';
import { proposeReviewedNpcRecords, proposeReviewedSidePrompt } from './sidePrompts.js';
import { getRunnableSlothSidePresets, pickSlothSidePresets, normalizeSlothSideKeywords,
    canContinueSlothSideEntry, getSlothSideDestination, isSlothSideLinked, slothSideStoryKey, resolveSlothSideRunRoles, slothSideRunStoryKey,
    slothSideBookName, slothSideBookOwner, SLOTH_DIARY_ID, SLOTH_NPC_DIRECTORY_ID, SLOTH_QUOTES_ID } from './slothSidePrompts.js';
import { isCompletedSceneEntry, planNexusSceneRotation } from './nexusSceneRotation.js';
import { buildNexusSceneMergeCatalog } from './nexusSceneMergeProposals.js';
import { expandSplitRanges, sourceRangesForSplit } from './nexusSceneSplitArchives.js';
import { automaticCollectionDue, getSlothAutomaticSettings, createAutomaticTokenCounter,
    createAutomaticTokenUpperBound, getAutomaticCheckpointThrough } from './slothAutomaticCollection.js';
import { splitSlothCollectionSource } from './nexusCollectionBudget.js';
import { openSlothCollectionProgress, showSlothCollectionPreflight, showSlothCollectionResult, renderSlothRecoveryIssues } from './slothCollectionDialogs.js';
import { showSlothCollectionStats } from './slothCollectionStatsDialog.js';
import { getActiveSlothSummaryPreset } from './slothSummaryPrompts.js';
import { formatSlothException } from './sloth-notifications.js';
import { inspectSlothNexusHealth, SLOTH_HEALTH_ROLES } from './slothNexusHealth.js';
import { createSlothHealthTranslationSession, createSlothHealthMarkdownRenderer } from './slothHealthReader.js';
import { buildSlothHealthCatalog, stageSlothHealthReviewBatch } from './slothNexusHealthReview.js';
import { showSlothHealthReviewFindings, healthReviewLabel } from './slothNexusHealthReviewDialog.js';
import { createSlothCollectionRun, addSlothRequestMetric, recordSlothCollectionRun } from './slothCollectionStats.js';
import { planSlothTracker, makeSlothTrackerCheckpoint, trackerPrefixFingerprint,validSlothTrackerPending,makeSlothTrackerPending,stageSlothTrackerReceipt,reconcileSlothTrackerReceipt } from './slothTrackerPolicy.js';
import { normalizeSlothSideRename, sideRenameMatches, planSlothSideSettingsRename,
    slothSideRenameBooks, stageSlothSideIdentityRename, retargetSlothLorebookRoles } from './slothSideIdentity.js';

const t=(source,key)=>translate(source,key);
const html=value=>escapeHtml(String(value ?? ''));
const stringify=value=>JSON.stringify(value);
let collectorBusy=false;
// Keep durable recovery in a separate per-chat user file. Session-only
// responses must not be evicted merely because the user opens another chat.
const slothPaidDrafts=new Map();
const slothRecoverySnapshots=new Map();
const slothRecoveryReadErrors=new Set();
const digestSlothSnapshot=value=>{const json=typeof value==='string'?value:stringify(value);return [json.length,stableHashString(json)];};
const slothRecoveryStore=createSlothRecoveryStore({request:(url,options)=>fetch(url,options),headers:getRequestHeaders,hash:sha256});
const recoveryLane=(key,task)=>withStmbWriteLane({type:'sloth-recovery',chatKey:key},async()=>{
    // Same-origin tabs can also serialize their independent file writes when
    // Web Locks is available. Remote HTTP clients may not support Web Locks.
    const locks=globalThis.navigator?.locks;
    return locks?.request?locks.request('stmb-sloth-recovery-'+sha256(key),task):task();
});

function cacheSlothRecovery(key,snapshot) {
    slothRecoverySnapshots.delete(key);
    slothRecoverySnapshots.set(key,snapshot);
    // Bound cached durable copies, never evict an unsaved paid response.
    while(slothRecoverySnapshots.size>16)slothRecoverySnapshots.delete(slothRecoverySnapshots.keys().next().value);
    slothRecoveryReadErrors.delete(key);
}
function getPaidSlothDraft(ref) {
    const key=getStmbChatKey(ref);
    const legacy=getStmbChatKey()===key?getSceneMarkers()?.slothCollectionDraft:null;
    return selectSlothRecoveryRecord(key,slothRecoverySnapshots.get(key),legacy,slothPaidDrafts.get(key));
}
export function isSlothRecoveryUnavailable(ref) {
    return slothRecoveryReadErrors.has(getStmbChatKey(ref));
}
export async function refreshSlothPaidDraft(ref=getCurrentStmbChatRef(),{includeOptional=false}={}) {
    if(ref?.type!=='character'||!ref.avatarUrl||!ref.fileName)return null;
    const key=getStmbChatKey(ref);
    return recoveryLane(key,async()=>{
        try {
            const snapshot=await slothRecoveryStore.read(key);
            cacheSlothRecovery(key,snapshot);
            const fallback=slothPaidDrafts.get(key);
            // A failed response to an upload can still mean that the upload
            // persisted. Resolve that exact retry without a second write.
            if(fallback&&stringify(snapshot.record)===stringify(fallback.record))
                slothPaidDrafts.delete(key);
            const current=getPaidSlothDraft(ref);
            return current?.optionalReview===true&&!includeOptional?null:current;
        }catch(error){
            slothRecoveryReadErrors.add(key);
            throw Object.assign(new Error(t('Could not verify the recovery file. Collection stopped before another AI request.',
                'STMemoryBooks_SlothRecoveryReadFailed')),{cause:error});
        }
    });
}
async function rememberPaidSlothDraft(ref,binding,raw,details={},baseline) {
    const key=binding.chatKey;
    if(key!==getStmbChatKey(ref))throw new Error(t('Invalid original Sloth recovery identity.','STMemoryBooks_Runtime_InvalidOriginalSlothRecoveryIdentity'));
    const record={...details,version:1,binding,raw:String(raw??''),receivedAt:Date.now()};
    return recoveryLane(key,async()=>{
        const fallback=slothPaidDrafts.get(key);
        const snapshot=slothRecoverySnapshots.get(key);
        const expectedRevision=baseline!==undefined?baseline:fallback?fallback.expectedRevision:snapshot?.revision;
        slothPaidDrafts.set(key,{record,expectedRevision});
        try {
            const saved=await slothRecoveryStore.replace(key,record,expectedRevision);
            cacheSlothRecovery(key,saved);
            slothPaidDrafts.delete(key);
        }catch(error){
            console.warn('🦥 STMemoryBooks', 'Paid Sloth response is retained only in this browser session.',error);
            toastr.warning(t('Could not save the recovery file. The received response is retained in this tab only; copy it before refreshing.',
                'STMemoryBooks_SlothRecoveryWriteFailed'),'STMemoryBooks',{preventDuplicates:true,timeOut:0,extendedTimeOut:0});
        }
        return record;
    });
}
async function forgetPaidSlothDraft(ref,record) {
    if(!record)return;
    const key=record.binding.chatKey;
    if(key!==getStmbChatKey(ref))return;
    await recoveryLane(key,async()=>{
        const fallback=slothPaidDrafts.get(key);
        const snapshot=slothRecoverySnapshots.get(key);
        if(stringify(getPaidSlothDraft(ref))!==stringify(record))return;
        try {
            // Keep a tiny cleared marker so old metadata drafts cannot revive
            // after reload. No legacy chat header is written just for cleanup.
            const saved=await slothRecoveryStore.replace(key,null,fallback?fallback.expectedRevision:snapshot?.revision);
            cacheSlothRecovery(key,saved);
            slothPaidDrafts.delete(key);
        }catch(error){
            console.warn('🦥 STMemoryBooks', 'Collection saved; independent recovery record could not be cleared.',error);
            toastr.warning(t('Collection was saved, but the recovery file could not be cleared. Review the retained response before another request.',
                'STMemoryBooks_SlothRecoveryClearFailed'),'STMemoryBooks');
        }
    });
}
function requireDurableSlothDraft(ref,record) {
    if(record&&slothRecoverySnapshots.get(getStmbChatKey(ref))?.revision!==
        slothRecoveryStore.revisionFor(getStmbChatKey(ref),record))
        throw new Error(t('The response is retained in this tab, but its recovery file is not verified. Retry without another AI request before saving memories.',
            'STMemoryBooks_SlothRecoveryNotDurable'));
}
async function verifyDurableSlothDraft(ref,record) {
    if(!record)return;
    const key=getStmbChatKey(ref);
    await recoveryLane(key,async()=>{
        const current=await slothRecoveryStore.read(key);
        cacheSlothRecovery(key,current);
        if(current.revision!==slothRecoveryStore.revisionFor(key,record)){
            // Another client may have cleared/replaced the record. Keep this
            // paid response available in the tab without adopting its revision.
            slothPaidDrafts.set(key,{record,expectedRevision:slothRecoveryStore.revisionFor(key,record)});
            requireDurableSlothDraft(ref,record);
        }
    });
}
async function choosePaidSlothDraft(record,binding,signal,{noSource=false,partialReplay=false,stale=false}={}) {
    const reusable=partialReplay||(!record.partial&&sameSlothDraftBinding(record,binding));
    const optional=record.optionalReview===true;
    const title=optional?t('Review pending items','STMemoryBooks_SlothPendingReview'):t('Previous collection response','STMemoryBooks_SlothPaidDraftTitle');
    const help=stale?t('The chat or lorebooks changed. This old response is available to copy, but cannot be automatically applied to the changed source.','STMemoryBooks_SlothPaidDraftStale'):noSource?t('No uncollected source remains. You can copy this response before dismissing it.',
        'STMemoryBooks_SlothPaidDraftNoSource'):partialReplay?t('Already saved items are protected. Correct only the remaining items below, then reprocess without a new AI request.',
        'STMemoryBooks_SlothPaidDraftPartialHelp'):reusable?t('Reuse or correct this response without another AI request. A new request is optional.',
        'STMemoryBooks_SlothPaidDraftHelp'):t('The chat or lorebooks changed. This old response is available to copy, but cannot be automatically applied to the changed source.',
        'STMemoryBooks_SlothPaidDraftStale');
    const ids=record.partial?.chunkIds??record.binding?.source;
    const originalRange=Array.isArray(ids)&&ids.length?'<p>'+html(t('Original collection range','STMemoryBooks_SlothRecoveryOriginalRange'))+' · '+
        html(readableSegments(slothSourceRanges(ids)))+' ('+html(String(ids.length))+')</p>':'';
    let issues=[];
    try{issues=JSON.parse(record.raw)?.recoveryIssues??[];}catch{/* Original unparseable response remains available. */}
    const issueMarkup=renderSlothRecoveryIssues(issues);
    let preview='';
    if(optional&&reusable){
        try{
            const draft=JSON.parse(record.raw);
            const items=[...(Array.isArray(draft.events)?draft.events:[]).filter(row=>row?.complete!==false&&String(row?.complete).toLowerCase()!=='false'),
                ...(Array.isArray(draft.edits)?draft.edits:[])];
            preview=items.slice(0,100).map(row=>{
                const heading=row?.title||[row?.kind,row?.action,row?.uid!=null?'UID '+row.uid:''].filter(Boolean).join(' · ')||'Scene';
                const body=[row?.scene,row?.result,row?.find,row?.text,row?.content].filter(value=>typeof value==='string'&&value.trim()).join('\n\n');
                return '<details><summary>'+html(heading)+'</summary><pre>'+html(body||JSON.stringify(row,null,2))+'</pre></details>';
            }).join('');
        }catch{/* Advanced editor remains available. */}
    }
    const editor='<textarea class="text_pole" data-sloth-paid-draft style="width:100%;min-height:220px;white-space:pre-wrap">'+html(record.raw)+'</textarea>';
    const optionalHelp=optional&&reusable?'<p>'+html(t('Review the proposed content. Save as written uses the retained response without an AI request; source ranges, destinations and protected entries still need to be valid. Retry uses a new AI request. The latest pending response is replaced when a new collection response arrives.','STMemoryBooks_SlothPendingHelp'))+'</p>':'';
    const editorMarkup=optional&&reusable?preview+optionalHelp+'<details><summary>JSON</summary>'+editor+'</details>':editor;
    const popup=markStmbPopup(new Popup(DOMPurify.sanitize('<div class="stmb-sloth-review stmb-sloth-long-review"><h3>'+html(title)+
        '</h3>'+(optional&&reusable?'':'<p>'+html(help)+'</p>')+originalRange+issueMarkup+editorMarkup+(typeof record.originalRaw==='string'?'<details><summary>'+
            html(t('Original AI response (read only)','STMemoryBooks_SlothPaidDraftOriginal'))+
            '</summary><textarea readonly class="text_pole" style="width:100%;min-height:180px">'+
            html(record.originalRaw)+'</textarea></details>':'')+'</div>'),reusable?POPUP_TYPE.CONFIRM:POPUP_TYPE.TEXT,'',{
        wide:true,large:true,allowVerticalScrolling:true,
        okButton:reusable?(optional?t('Save as written (no AI call)','STMemoryBooks_SlothPendingSave'):t('Reprocess saved response (no AI call)','STMemoryBooks_SlothPaidDraftApply')):false,
        cancelButton:t('Cancel','STMemoryBooks_Cancel'),
        customButtons:[{text:noSource?t('Dismiss saved response','STMemoryBooks_SlothPaidDraftDismiss'):
            optional?t('Retry pending items (AI)','STMemoryBooks_SlothPendingRetry'):t('New AI request (uses tokens)','STMemoryBooks_SlothPaidDraftNew'),
            result:POPUP_RESULT.CUSTOM1,classes:['menu_button']},
            ...(!optional&&reusable?[{text:t('Save as written (no AI call)','STMemoryBooks_SlothPendingSave'),result:POPUP_RESULT.CUSTOM2,classes:['menu_button']}]:[])],
    }));
    const field=popup.dlg.querySelector('[data-sloth-paid-draft]');
    if (!reusable) field.readOnly=true;
    const answer=await showCollectionPopup(popup,signal);
    if (reusable&&answer===POPUP_RESULT.AFFIRMATIVE) return {raw:field.value,manualApproval:optional};
    if (reusable&&!optional&&answer===POPUP_RESULT.CUSTOM2) return {raw:field.value,manualApproval:true};
    if (answer===POPUP_RESULT.CUSTOM1) return noSource?{dismiss:true}:{raw:null};
    return null;
}
export function hasSlothPaidDraft(ref) { const draft=getPaidSlothDraft(ref);return Boolean(draft&&draft.optionalReview!==true); }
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
    // Core World Info updates the cache before its debounced HTTP write.
    // A different cached value can be a live editor's still-pending change.
    const cached = worldInfoCache.get(name);
    if (cached && !allowed.some(book => stringify(cached) === stringify(book))) {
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
    return plan && getNexusRoleResolutionForChatRef(plan.existingRole, ref, settings).state === 'ready' ? plan : null;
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

async function saveInitialNexusCollection(states, {ref, roleNames, checkOrigin, settings, companion=null}) {
    const character=getActiveNexusRoleContext(settings).character;
    const result=await commitInitialNexusBooks(states,{
        list:()=>listNexusSetupBooks(ref.avatarUrl,states.map(state=>state.name)),
        load:loadServerWorld,
        save:(name,book)=>saveWorldInfo(name,book,true),
        verifyOrigin:checkOrigin,
        verifyUnbound:async()=>{
            const stored=await readNexusSetupSettings();
            const context = {...setupContext(ref,settings),character,settings:stored.extensions,
                linkedBooks:getLinkedCharacterWorlds({character,worldInfo:stored.world})};
            const eligible = companion ? stringify(getNexusCompanionPlan(context))===stringify(companion) :
                canInitializeNexusBooks(context);
            if(!eligible) {
                throw new Error(t('The saved character lorebook configuration changed. Review it before retrying.','STMemoryBooks_Runtime_TheSavedCharacterLorebookConfigurationChangedReviewItBeforeRetrying'));
            }
        },
        withLocks:withBothWriteLanes,
        link:async()=>{
            await charUpdateAddAuxWorld(ref.avatarUrl,Object.values(roleNames));
            settings.nexusCharacterRoles ||= {};
            setCharacterNexusRole(settings.nexusCharacterRoles,ref.avatarUrl,'nexus',roleNames.nexus);
            setCharacterNexusRole(settings.nexusCharacterRoles,ref.avatarUrl,'memory',roleNames.memory);
            await saveSettings();
            const stored=await readNexusSetupSettings();
            const assigned=getCharacterNexusRoles(stored.extensions?.nexusCharacterRoles,ref.avatarUrl);
            const linked=getCharacterAuxBooks(stored.world,ref.avatarUrl.replace(/\.[^/.]+$/, ''));
            if(!['nexus','memory'].every(role=>assigned[role]===roleNames[role] && linked.includes(roleNames[role]))) {
                throw new Error(t('The new lorebooks were saved, but their character links could not be verified.','STMemoryBooks_Runtime_TheNewLorebooksWereSavedButTheirCharacterLinksCouldNotBeVerified'));
            }
        },
    });
    await updateWorldInfoList().catch(error=>console.warn('🦥 STMemoryBooks', 'New lorebooks saved; editor list refresh failed.',error));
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
        throw new Error(t('Switch back to the original chat. This collection cannot be saved to another chat.','STMemoryBooks_Runtime_SwitchBackToTheOriginalChatThisCollectionCannotBeSavedToAnotherChat'));
    }
    const settings=extension_settings.STMemoryBooks;
    for(const role of ['nexus','memory']) {
        const resolved=getNexusRoleResolutionForChatRef(role,ref,settings);
        if(resolved.state!=='ready' || resolved.name!==roles[role]) {
            throw new Error(t('Character {{role}} lorebook was renamed, unlinked or changed. No save performed.','STMemoryBooks_Runtime_RoleBookChanged').replace('{{role}}',String(role)));
        }
    }
    if(fingerprintSlothChat(chat,sourceIds,fingerprintOptions)!==sourceFingerprint) {
        throw new Error(t('Original chat messages changed while AI was running. No save performed.','STMemoryBooks_Runtime_OriginalChatMessagesChangedWhileAIWasRunningNoSavePerformed'));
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

function activeSource(ref, memoryBook, roleNames, afterId = -1, selectedRange = null) {
    const markers=getSceneMarkers()||{};
    const currentKey=getStmbChatKey(ref);
    const receipt=markers.slothCollection;
    const prior=receipt?.chatKey===currentKey&&receipt.books?.nexus===roleNames.nexus&&receipt.books?.memory===roleNames.memory
        ? receipt : {chatKey:currentKey,savedRanges:[]};
    const reviewed=getSlothLegacyCoverage(markers,currentKey,roleNames);
    assertSlothLegacyCoverage(reviewed);
    const merged=mergeSlothCoverageRanges({chatLength:chat.length,chatKey:currentKey,roles:roleNames,
        receipt:prior,reviewedRanges:reviewed?.ranges||[],
        bookRanges:readSlothBookCoverage(memoryBook,[ref.fileName,ref.chatId])});
    const boundary=selectedRange?null:manualSlothBoundary(markers,ref);
    if(boundary&&!boundary.valid)throw new Error(t('The collection start changed. Set or clear it again.','STMemoryBooks_SlothMiniBoundaryStale'));
    const source=[];
    let rangeIndex=0;
    const lower=Math.max(0,afterId+1,selectedRange?.[0]??boundary?.start??0);
    const upper=Math.min(chat.length-1,selectedRange?.[1]??chat.length-1);
    for(let id=lower;id<=upper;id++){
        while(rangeIndex<merged.length&&merged[rangeIndex][1]<id)rangeIndex++;
        const range=merged[rangeIndex];
        if(range&&id>=range[0]){id=range[1];continue;}
        const entry=chat[id];
        if(!entry||entry.is_system||typeof entry.mes!=='string'||!entry.mes.trim())continue;
        source.push({id,name:String(entry.name||''),mes:entry.mes,
            is_user:!!entry.is_user,send_date:entry.send_date||null});
    }
    return {source,prior,reviewed};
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

function sidePromptCheckboxes(presets, label, preselect=false, inline=false) {
    const recallLabels=inline?{
        disabled:t('Do not inject','STMemoryBooks_SlothRecallDisabled'),
        constant:t('Always include','STMemoryBooks_SlothRecallConstant'),
        vector:t('Vector','STMemoryBooks_NexusRecallVector'),
        keyword:t('Keywords','STMemoryBooks_SlothRecallKeywords'),
    }:null;
    return '<fieldset class="stmb-sloth-side-choices"><legend>' + html(label) + '</legend>' +
        presets.map(preset => {
            const { book } = preset.destination;
            const destinationLabel = book || t('Create lorebook [{{book}}]', 'STMemoryBooks_SlothSideAutoBook')
                .replace('{{book}}', () => slothSideBookName(getActiveNexusRoleContext().character, [], '',
                    t('MemoryBook Side Prompt', 'STMemoryBooks_SlothSideBookSuffix')));
            const name=sidePromptName(preset);
            const content=inline?'<strong>'+html(name)+'</strong><small>'+
                html([destinationLabel,recallLabels[preset.recall]].filter(Boolean).join(' · '))+'</small>':html(name+' / '+destinationLabel);
            return '<label class="checkbox_label"><input type="checkbox" name="stmb-side-prompt" value="' +
                html(preset.id) + '"'+(preselect?' checked':'')+'><span>' + content + '</span></label>';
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
    if (!isNew && destination.autoLink) await link();
    try {
        if (isNew) await updateWorldInfoList();
        await Promise.resolve(reloadEditor(name));
    } catch (error) {
        console.warn('🦥 STMemoryBooks', 'Sloth Side Prompt editor refresh failed', error);
    }
    return result;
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
            const disk=(await readNexusSetupSettings()).extensions;
            const pair=getNexusChatRoleOverride(disk?.nexusChatRoleOverrides,ref,key)||getCharacterNexusRoles(disk?.nexusCharacterRoles,ref.avatarUrl);
            if(pair.invalid||pair.nexus!==roles.nexus||pair.memory!==roles.memory||
                (disk?.moduleSettings?.[registry]?.[binding]??'')!==expected||
                (name&&!canBindSlothNpcBook(disk,ref,name,chatScope)))throw conflict();
            verifyOrigin();
        };
        verifyOrigin();
        await readCurrentSlothChatForWrite(ref);
        if(await refreshSlothPaidDraft(ref)||isSlothRecoveryUnavailable(ref))
            throw new Error(t('Finish the pending collection recovery before changing Nexus.','STMemoryBooks_SlothHealthReviewPending'));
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
            const popup=markStmbPopup(new Popup(html(t('Remove the NPC destination for this story? Lorebook entries and the native character link are retained.','STMemoryBooks_SlothNpcUnbindHelp')),POPUP_TYPE.CONFIRM,'',{
                okButton:t('Confirm','STMemoryBooks_Confirm'),cancelButton:t('Cancel','STMemoryBooks_Cancel')}));
            if(await popup.show()!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
        }
        try{
            await verifyDisk();
            if(name)await ensureSlothSideBookLink(ref,name,verifyOrigin);
            await verifyDisk();
            if(name&&canonicalSlothWriteSnapshot(await loadServerWorld(name))!==canonicalSlothWriteSnapshot(staged))throw conflict();
            const previous=params[registry];
            params[registry]={...previous,[binding]:name};
            try{
                await saveSettings();
                const disk=(await readNexusSetupSettings()).extensions;
                if((disk?.moduleSettings?.[registry]?.[binding]??'')!==name)throw conflict();
            }catch(error){params[registry]=previous;throw error;}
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

export async function migrateSlothNpcBook({profileIndex,stConnectionProfileId}={}){
    if(collectorBusy||isSlothRoleSyncPending())return {saved:false};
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
            const disk=(await readNexusSetupSettings()).extensions;
            const pair=getNexusChatRoleOverride(disk?.nexusChatRoleOverrides,ref,key)||getCharacterNexusRoles(disk?.nexusCharacterRoles,ref.avatarUrl);
            if(pair.invalid||pair.nexus!==roles.nexus||pair.memory!==roles.memory||
                (disk?.moduleSettings?.[registry]?.[binding]??'')!==expected||
                (name&&(!available(name)||!canBindSlothNpcBook(disk,ref,name,chatScope))))throw conflict();
            verifyOrigin();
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
        if(await showCollectionPopup(first)!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
        const chosen=destSelect.value,isNew=!chosen;
        const name=chosen||nameInput.value.trim();
        const recall=first.dlg.querySelector('#stmb-npc-workshop-recall').value;
        if(!['preserve','vector','keyword'].includes(recall)||!name||name.length>120||/[\\/:*?"<>|\u0000-\u001f]/u.test(name)||!available(name)||
            (isNew&&books.some(value=>value.normalize('NFKC').toLowerCase()===name.normalize('NFKC').toLowerCase()))||(!isNew&&!allowed.includes(name)))
            throw new Error(tr('Choose a valid, available NPC lorebook name.','InvalidName'));
        // Cancellation above must not read or write server data. Revalidate
        // the actual origin, recovery and fresh names before review or AI.
        await readCurrentSlothChatForWrite(ref);
        if(await refreshSlothPaidDraft(ref)||isSlothRecoveryUnavailable(ref))
            throw new Error(t('Finish the pending collection recovery before changing Nexus.','STMemoryBooks_SlothHealthReviewPending'));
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
        const before=item=>'<details><summary>'+html(tr('Original text','Original'))+'</summary><pre data-stmb-workshop-translate>'+html(item.content)+'</pre></details>';
        const adoptRows=candidates.map((item,i)=>'<div class="stmb-npc-adopt-row" data-stmb-workshop-translation-group><label class="checkbox_label"><input type="checkbox" data-adopt="'+i+'" '+(defaults.has(item.uid)?'checked':'')+'><span data-stmb-workshop-translate>'+html(item.title)+'</span></label><input type="text" class="text_pole" data-npc-name="'+i+'" value="'+html(item.name)+'" aria-label="'+html(t('NPC name','STMemoryBooks_SlothNpcAdoptName'))+'">'+before(original.entries[item.uid])+'</div>').join('');
        const sourceRows=sources.map((item,i)=>'<div class="stmb-npc-adopt-row" data-stmb-workshop-translation-group><label class="checkbox_label"><input type="checkbox" data-npc-source="'+i+'" '+(item.individual&&item.book===roles.nexus?'checked':'')+'><span data-stmb-workshop-translate>'+html(item.title)+'</span></label><small>'+html(item.book)+'</small>'+before(item.entry)+'</div>').join('');
        const second=confirm(workshopHeader(heading,'users')+'<p><strong>'+html(name)+'</strong></p>'+
            (adoptRows?'<h4>'+html(tr('Existing entries to manage','Adopt'))+'</h4><div class="stmb-npc-adopt-list">'+adoptRows+'</div>':'')+
            '<h4>'+html(tr('NPC records to organize','Sources'))+' ('+sources.length+')</h4>'+
            '<p>'+html(tr('Individual Nexus entries can be copied without AI. Directories and conflicting records can be analyzed to split people or update the same NPC. Original records are retained.','SourceHelp'))+'</p>'+
            (sourceRows?'<div class="stmb-npc-adopt-list">'+sourceRows+'</div>':'<small>'+html(tr('No recognized NPC sources were found. You can still connect or create this book.','NoSources'))+'</small>')+
            (skipped.length?'<details><summary>'+html(t('Unchanged entries','STMemoryBooks_SlothNpcAdoptUntouched'))+' ('+skipped.length+')</summary><ul>'+skipped.map(item=>'<li>'+html(item.title)+'</li>').join('')+'</ul></details>':''),
            tr('Review selected records','Review'));
        if(await showWorkshopPopup(second,{ref,verifyOrigin,translationCache})!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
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
            await verifyDisk(name);
            for(const [sourceName,source] of snapshots){
                if(!selected.some(item=>item.book===sourceName)&&sourceName!==roles.nexus)continue;
                assertReviewedCache(sourceName,source);
                if(canonicalSlothWriteSnapshot(await loadServerWorld(sourceName))!==canonicalSlothWriteSnapshot(source))throw conflict();
            }
            verifyOrigin();
        };
        if(analysis.length){
            const consent=confirm(workshopHeader(tr('Analyze NPC records','Analyze'),'users')+'<p>'+html(tr('Sources','Sources'))+' ('+analysis.length+')</p><ul>'+
                analysis.map(item=>'<li>'+html(item.book+' / '+item.title)+'</li>').join('')+'</ul>'+renderWorkshopAI(collectionProfile(settings,profileIndex,stConnectionProfileId)||{})+workshopDetails(tr('One AI request will propose separate NPCs and changes to existing people. Review each proposal before saving. Cancel to leave everything unchanged.','AnalyzeHelp')),tr('Analyze','Analyze'));
            if(await showCollectionPopup(consent)!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
            await verifySources();
            if(!isNew&&canonicalSlothWriteSnapshot(await loadServerWorld(name))!==canonicalSlothWriteSnapshot(original))throw conflict();
            const profile=collectionProfile(settings,profileIndex,stConnectionProfileId);
            if(!profile)throw new Error(t('Choose an AI profile before reviewing Scene merges.','STMemoryBooks_Runtime_ChooseAnAIProfileBeforeReviewingSceneMerges'));
            const destination={name,original:staged,isNew};
            const preset={id:SLOTH_NPC_RECORDS_ID,name:'NPC records',recall:recall==='preserve'?(staged.extensions?.stmbSlothNpcBook?.recall||'vector'):recall};
            const source=analysis.map((item,id)=>({id,name:item.book+' / '+item.title,mes:item.title+'\n'+item.entry.content}));
            let proposals;
            try{proposals=await proposeReviewedNpcRecords(preset,destination,source,profile,{ref,storyKey,fromLorebook:true});}
            catch(error){console.warn('NPC Workshop analysis failed',error);throw new Error(tr('NPC analysis failed. Check the model connection and response. No records were changed.','AnalysisFailed'),{cause:error});}
            if(proposals.length){
                const approved=await reviewSlothSideDrafts(proposals.map(draft=>({preset,destination,draft})),undefined,{npcWorkshop:true,source,verifyOrigin,translationCache});
                if(!approved.length)return {saved:false};
                staged=approved.reduce((book,{draft,content,keywords})=>draft.stage(book,content,keywords),staged);
            }
        }
        staged=applySlothNpcWorkshopRecall(staged,storyKey,recall);
        const changed=Object.values(staged.entries).filter(entry=>canonicalSlothWriteSnapshot(entry)!==canonicalSlothWriteSnapshot(original.entries[entry.uid]??null));
        const final=confirm(workshopHeader(tr('Confirm NPC organization','Confirm'),'users')+'<p><strong>'+html(name)+'</strong></p>'+
            '<p>'+html(tr('Records to save or update:','Count'))+' '+changed.length+'</p>'+
            workshopDetails(tr('Original source books are preserved. Verified individual Nexus copies replace their matching source only in this story. Analyzed directories and unresolved duplicates are not automatically disabled.','FinalHelp'))+
            '<div class="stmb-npc-adopt-list">'+changed.map(entry=>'<details data-stmb-workshop-translation-group><summary><span data-stmb-workshop-translate>'+html(entry.comment||'#'+entry.uid)+'</span></summary><pre data-stmb-workshop-translate>'+html(entry.content)+'</pre></details>').join('')+'</div>',
            t('Save','STMemoryBooks_Save'));
        if(await showWorkshopPopup(final,{ref,verifyOrigin,translationCache})!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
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
                });
            }else{
                if(canonicalSlothWriteSnapshot(staged)!==canonicalSlothWriteSnapshot(original)){
                    await commitVerifiedWorldInfoBooks([{name,original,staged}],{loadFresh:loadServerWorld,save,
                        withLocks:withBothWriteLanes,verifyOrigin,verifyForward:verifySources,
                        verifyBeforeWrite:assertReviewedCache,resetCache:(book,data)=>worldInfoCache.set(book,structuredClone(data))},{label:'NPC Workshop'});
                    wroteExisting=true;
                }
                await link();
            }
            await verifySources();
            if(canonicalSlothWriteSnapshot(await loadServerWorld(name))!==canonicalSlothWriteSnapshot(staged))throw conflict();
            const previous=params[registry];
            params[registry]={...previous,[binding]:name};
            try{
                await saveSettings();
                const stored=await readNexusSetupSettings();
                if(stored.extensions?.moduleSettings?.[registry]?.[binding]!==name)throw conflict();
            }catch(error){params[registry]=previous;throw error;}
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
        await updateWorldInfoList();
        try{await Promise.resolve(reloadEditor(name));}catch(error){console.warn('NPC Workshop editor refresh failed',error);}
        return {saved:true,changed:changed.length};
    }finally{translationCache.clear();collectorBusy=false;}
}

async function showSlothSideForm({ markup, confirmLabel, bind, inline, signal, wide=false, workshop }) {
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
        onClosing: ({ result }) => result !== POPUP_RESULT.AFFIRMATIVE || valid(),
    }));
    if (!wide) popup.dlg.classList.add('stmb-mini-collection-popup');
    valid = bind(popup.dlg, popup.dlg.querySelector('.popup-button-ok'));
    const result = workshop ? await showWorkshopPopup(popup, workshop) : await showCollectionPopup(popup, signal);
    return result === POPUP_RESULT.AFFIRMATIVE && valid();
}

async function reviewSlothSideDrafts(drafts, signal, {npcWorkshop=false,source=[],profile=null,verifyOrigin=()=>{},translationCache,inline}={}) {
    const title = npcWorkshop?t('Review NPC proposals','STMemoryBooks_SlothNpcWorkshopProposals'):
        inline?t('Side Prompt drafts','STMemoryBooks_SlothSideDrafts'):t('Review Side Prompts', 'STMemoryBooks_SlothSideReview');
    const fields = drafts.map(({ preset, draft, destination }) => '<section class="stmb-sloth-side-draft"'+(npcWorkshop?' data-stmb-workshop-translation-group':'')+'>' +
        (inline?'<div class="stmb-sloth-side-draft-heading">':'')+
        '<label class="checkbox_label"><input class="stmb-sloth-side-save" type="checkbox" checked><strong>' +
        html(draft.label||sidePromptName(preset)) + '</strong></label>' +
        '<small>' + html(t('Save to {{book}}', 'STMemoryBooks_SlothSideSaveTo').replace('{{book}}', () => destination.name) + ' · ' +
        (draft.target ? t('Update {{entry}}', 'STMemoryBooks_SlothSideUpdateEntry').replace('{{entry}}', draft.target.comment || String(draft.target.uid)) :
            t('New entry', 'STMemoryBooks_SlothSideNewEntry'))) + '</small>' +
        (inline?'</div>':'')+
        (npcWorkshop&&draft.target?'<details><summary>'+html(t('Before','STMemoryBooks_Regeneration_Before'))+'</summary><pre data-stmb-workshop-translate>'+html(draft.target.content)+'</pre></details>':'') +
        (npcWorkshop&&draft.evidence?.length?'<details><summary>'+html(t('Source evidence','STMemoryBooks_SlothNpcWorkshopEvidence'))+'</summary><ul>'+draft.evidence.map(item=>'<li><span data-stmb-workshop-translate>'+html((source.find(row=>row.id===item.id)?.name||'')+' / '+item.quote)+'</span></li>').join('')+'</ul></details>':'') +
        '<textarea '+(npcWorkshop?'data-stmb-workshop-translate ':'')+'class="text_pole stmb-sloth-side-review" rows="6" aria-label="' + html(draft.label||sidePromptName(preset)) + '"></textarea>' +
        (inline?'<div class="stmb-side-draft-toolbar"></div>':'')+
        (preset.recall === 'keyword' ? '<label class="stmb-sloth-edit">' +
            html(t('Recall keywords (comma-separated)', 'STMemoryBooks_SlothSideKeywordInput')) +
            '<input type="text" class="text_pole stmb-sloth-side-keywords"></label>' : '') + '</section>').join('');
    const previewAbort = new AbortController();
    const abortPreview = () => previewAbort.abort();
    let rows;
    const picked = () => rows.filter(row => row.checked.checked);
    const valid = ({ content, keywords }) => content.value.trim() &&
        (!keywords || normalizeSlothSideKeywords(keywords.value).length);
    const canSave = () => picked().length > 0 && picked().every(valid);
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
                    translate: t('View translation','STMemoryBooks_SlothHealthViewTranslation'),
                    original: inline?t('Show only original','STMemoryBooks_SlothSideOriginalOnly'):
                        t('View original','STMemoryBooks_SlothHealthViewOriginal'),
                },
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
            workshop: npcWorkshop ? {verifyOrigin, signal, translationCache} : null,
        })) return [];
        return picked().map(({ draft, destination, content, keywords }) => ({
            draft, destination, content: content.value.trim(), keywords: normalizeSlothSideKeywords(keywords?.value),
        }));
    } finally {
        abortPreview();
        signal?.removeEventListener('abort', abortPreview);
    }
}

async function runReviewedSlothSidePrompts({ ref, roles, presets, source, profile, verifyOrigin, verifySource, signal, inline, onRequestMetric=null, onSaved=null, onSaveFailure=null, onProgress=null, onSaveStart=null, onBeforeWrite=null }) {
    if (!presets.length) return { saved: false };
    const verifyDestinations = () => {
        signal?.throwIfAborted();
        assertSideRenameReady(ref);
        verifyOrigin();
        if (presets.some(preset => !isSlothSideLinked(extension_settings.STMemoryBooks, preset.id, ref) ||
            !getRunnableSlothSidePresets(extension_settings.STMemoryBooks,ref).some(live=>live.id===preset.id&&live.text===preset.text&&live.responseFormat===preset.responseFormat&&live.recall===preset.recall)||
            stringify(preset.destination) !==
            stringify(getSlothSideDestination(extension_settings.STMemoryBooks, preset.id, ref)))) {
            throw new Error(t('Side Prompt destination changed during review.','STMemoryBooks_Runtime_SidePromptDestinationChangedDuringReview'));
        }
    };
    verifyDestinations();
    const books = await listSlothSideBooks();
    const nexus = roles.nexus ? await loadServerWorld(roles.nexus, signal) : null;
    const storyKey=slothSideRunStoryKey(ref,roles);
    if(!storyKey)throw new Error(t('Side Prompt story is not configured.','STMemoryBooks_Runtime_SidePromptStoryIsNotConfigured'));
    const assigned=getCharacterNexusRoles(extension_settings.STMemoryBooks.nexusCharacterRoles,ref.avatarUrl);
    const otherStories=Object.values(extension_settings.STMemoryBooks.nexusChatRoleOverrides||{})
        .some(record=>record?.avatar===ref.avatarUrl&&(record.nexus!==roles.nexus||record.memory!==roles.memory));
    const allowLegacyInheritance=!roles.standalone&&assigned.nexus===roles.nexus&&assigned.memory===roles.memory&&!otherStories;
    const destinations = new Map();
    const targets = new Set();
    const compiled = source.ids ? compileScene(createSceneRequest(source.ids[0], source.ids.at(-1)),
        { messageIndices: source.ids, includeHiddenMessages: true }) : null;
    const drafts = [];
    const failed = [];
    for (const [index,preset] of presets.entries()) {
        verifyDestinations();
        onProgress?.(sidePromptName(preset)+' / '+(index+1)+' / '+presets.length,{completed:index,total:presets.length});
        try {
            const selected = preset.destination.book || null;
            if (!destinations.has(selected)) destinations.set(selected,
                await resolveSlothSideBook(ref, books, preset.destination, signal));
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
        } catch (error) {
            verifyDestinations();
            failed.push(sidePromptName(preset));
            console.warn('🦥 STMemoryBooks', 'Sloth Side Prompt could not be generated:', preset.id, error);
        }
    }
    if (failed.length) toastr.warning(t('Could not write: {{names}}', 'STMemoryBooks_SlothSideFailed')
        .replace('{{names}}', failed.join(', ')), 'STMemoryBooks');
    if (!drafts.length) {
        if (!failed.length) toastr.info(t('No new details to save.', 'STMemoryBooks_SlothSideNoDetails'), 'STMemoryBooks');
        return { saved: false, failed, reason:failed.length?'failed':'no-details' };
    }
    verifyDestinations();
    onProgress?.(t('Reviewing side prompts','STMemoryBooks_SlothMiniSideReviewing'),{completed:presets.length,total:presets.length});
    const approved = await reviewSlothSideDrafts(drafts, signal, {profile, verifyOrigin:verifyDestinations, inline});
    if (!approved.length) return { saved: false, failed, reason:'cancelled' };
    await verifySource();
    verifyDestinations();
    onSaveStart?.();
    onProgress?.(t('Saving','STMemoryBooks_Jobs_Saving'),{saving:true});
    const byBook = new Map();
    for (const item of approved) {
        const name = item.destination.name;
        if (!byBook.has(name)) byBook.set(name, []);
        byBook.get(name).push(item);
    }
    let count = 0;
    for (const [name, group] of byBook) {
        verifyDestinations();
        try {
            const destination = group.find(item => item.destination.autoLink)?.destination || group[0].destination;
            const staged = group.reduce((book, { draft, content, keywords }) =>
                draft.stage(book, content, keywords), destination.original);
            if(onBeforeWrite)await onBeforeWrite({name,original:destination.original,staged},destination);
            else if(getSceneMarkers()?.slothCollection?.undoTransactionId)await invalidateLatestSlothUndo(ref);
            await saveSlothSideBook({ ref, destination, staged, verifyOrigin: verifyDestinations });
            count += group.length;
            if(onSaved)try{onSaved(count);}catch{/* Statistics are optional. */}
            toastr.success(t('Side Prompts saved to {{book}}.', 'STMemoryBooks_SlothSideBatchSaved')
                .replace('{{book}}', name), 'STMemoryBooks');
        } catch (error) {
            verifyDestinations();
            if(onSaveFailure)try{onSaveFailure();}catch{/* Statistics are optional. */}
            console.warn('🦥 STMemoryBooks', 'Sloth Side Prompts could not save to', name, error);
            toastr.error(t('Could not save to {{book}}. Check the lorebook and try again.',
                'STMemoryBooks_SlothSideSaveFailed').replace('{{book}}', name), 'STMemoryBooks');
        }
    }
    return { saved: count > 0, count, failed };
}

export async function runNexusSidePromptFollowup({ profileIndex, stConnectionProfileId, signal, onSaveStart, inline, preferRange=false, requestedRange=null, requestedPresetIds=null } = {}) {
    if (collectorBusy) throw new Error(t('A Sloth operation is already in progress.','STMemoryBooks_Runtime_ASlothOperationIsAlreadyInProgress'));
    collectorBusy = true;
    try {
        const settings = extension_settings.STMemoryBooks;
        const ref = structuredClone(getCurrentStmbChatRef());
        if(ref.type!=='character'||getMemoryBooksMode(settings,ref,getStmbChatKey(ref))!=='sloth')
            throw new Error(t('Choose Sloth mode in Memory Books settings first.','STMemoryBooks_ModeSlothRequired'));
        signal?.throwIfAborted();
        if(getSlothSourceConflict(getSceneMarkers(),getStmbChatKey(ref)))
            throw new Error(t('Review invalid source ranges in Memory Workshop before continuing.','STMemoryBooks_SlothSourceConflict'));
        const runnable = requestedPresetIds===null
            ?getRunnableSlothSidePresets(settings, ref):pickSlothSidePresets(settings, requestedPresetIds, ref);
        if (!runnable.length) {
            toastr.info(t('Check a Side Prompt for this character and choose its lorebook first.',
                'STMemoryBooks_SlothSideSetupRequired'), 'STMemoryBooks');
            return { saved: false };
        }
        const roles = getSlothSideRunRoles(ref,settings);
        assertSlothSideRunRoles(ref, roles);
        await assertInheritedSlothUndoClear(ref,getSceneMarkers());
        const memory = roles.memory ? await loadServerWorld(roles.memory, signal) : null;
        signal?.throwIfAborted();
        assertSlothSideRunRoles(ref, roles);
        const chatIds = new Set([ref.fileName, ref.chatId].filter(Boolean).map(value => String(value).replace(/\.jsonl$/i, '')));
        const fingerprintOptions = { allowHidden: true };
        const scenes = Object.values(memory?.entries || {}).flatMap(entry => {
            if (entry.disable || !isCompletedSceneEntry(entry) ||
                !chatIds.has(String(entry.STMB_chatId || '').replace(/\.jsonl$/i, ''))) return [];
            try {
                const ranges = sourceRangesForSplit(entry);
                const ids = expandSplitRanges(ranges);
                if (ids.some(id => !chat[id]?.mes?.trim())) return [{ entry }];
                return [{ entry, ranges, ids, fingerprint: fingerprintSlothChat(chat, ids, fingerprintOptions) }];
            } catch {
                return [{ entry }];
            }
        }).sort((left, right) => (right.ids?.at(-1) ?? -1) - (left.ids?.at(-1) ?? -1) || right.entry.uid - left.entry.uid);
        const savedOptions = scenes.map(({ entry, ranges }, index) => '<option value="' + index + '">' +
            html(entry.comment + ' / ' + (ranges ? '#' + readableSegments(ranges) :
                t('Saved text', 'STMemoryBooks_SlothSideSavedText'))) + '</option>').join('');
        const savedScene=t('Saved Scene','STMemoryBooks_SlothSideSceneSource');
        const rangeInputMarkup='<label class="stmb-sloth-edit" id="stmb-mini-side-range-row">'+html(t('Chat message range (e.g. 120-145)','STMemoryBooks_SlothMiniRangeHelp'))+
            '<input class="text_pole" id="stmb-mini-side-range" type="text" placeholder="'+html(t('Example) 120-145','STMemoryBooks_ExampleRange'))+'"></label>';
        const sceneSelect='<select class="text_pole" id="stmb-sideprompt-source">';
        const sourceMarkup=inline?
            '<fieldset class="stmb-side-source"><legend>'+html(t('Source text','STMemoryBooks_SlothSideRunSource'))+'</legend>'+
            '<div class="stmb-side-source-options"><button type="button" class="menu_button" data-stmb-side-source="range" aria-pressed="true">'+
            html(t('Chat messages','STMemoryBooks_SlothSideChatSource'))+'</button>'+
            '<button type="button" class="menu_button" data-stmb-side-source="scene" aria-pressed="false"'+(scenes.length?'':' disabled')+'>'+html(savedScene)+'</button></div>'+
            rangeInputMarkup+'<label class="stmb-sloth-edit" data-stmb-side-scene-row hidden>'+html(savedScene)+sceneSelect + savedOptions+'</select></label></fieldset>':
            '<label class="stmb-sloth-edit">'+html(t('Source','STMemoryBooks_SlothMiniSource'))+sceneSelect+
            '<option value="range">'+html(t('Chat message range','STMemoryBooks_SlothMiniChatRange'))+'</option>'+savedOptions+'</select></label>'+rangeInputMarkup;
        const markup = '<div class="stmb-sloth-review stmb-mini-input"><h3>' +
            html(t('Run Side Prompts', 'STMemoryBooks_SlothSidePromptAction')) + '</h3>'+sourceMarkup+
            sidePromptCheckboxes(runnable, t('Choose prompts to run', 'STMemoryBooks_SlothSideChoose'),!!inline||preferRange||requestedPresetIds!==null,!!inline)+
            (inline?'<p class="stmb-side-hint">'+html(t('Collection coverage and Hide stay unchanged.','STMemoryBooks_SlothSideRunScope'))+'</p>':'')+
            '</div>';
        let selection;
        const bind = (root, button) => {
            const selector=root.querySelector('#stmb-sideprompt-source');
            const rangeRow=root.querySelector('#stmb-mini-side-range-row');
            const rangeInput=root.querySelector('#stmb-mini-side-range');
            const sceneRow=root.querySelector('[data-stmb-side-scene-row]');
            const sourceButtons=root.querySelectorAll('[data-stmb-side-source]');
            let sourceMode='range';
            const usesRange=()=>inline?sourceMode==='range':selector.value==='range';
            selector.value=!inline&&(preferRange||!scenes.length)?'range':'0';
            if(requestedRange)rangeInput.value=requestedRange.join('-');
            const readRange=()=>{
                const match=rangeInput.value.trim().match(/^(\d+)\s*-\s*(\d+)$/u);
                if(!match)return null;
                const [start,end]=match.slice(1).map(Number);
                return Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&start<=end&&end<chat.length?[start,end]:null;
            };
            selection = () => ({
                raw: usesRange(),
                sourceIndex: selector.value,
                range: usesRange()?readRange():null,
                presetIds: checkedSidePrompts(root),
            });
            const valid=()=>{
                const {raw,sourceIndex,range,presetIds}=selection();
                return getStmbChatKey()===getStmbChatKey(ref)&&presetIds.length>0&&
                    (raw?!!range:Object.hasOwn(scenes,sourceIndex));
            };
            const update = () => {
                const raw=usesRange();
                rangeRow.hidden=!raw;
                if(sceneRow)sceneRow.hidden=raw;
                setSidePromptConfirmationAvailable(button,valid());
            };
            for(const choice of sourceButtons)choice.addEventListener('click',()=>{
                sourceMode=choice.dataset.stmbSideSource;
                for(const control of sourceButtons)control.setAttribute('aria-pressed',String(control===choice));
                update();
            });
            root.addEventListener('input', update);
            selector.addEventListener('change',update);
            update();
            return valid;
        };
        if (!await showSlothSideForm({
            markup, confirmLabel:inline?t('Generate drafts','STMemoryBooks_SlothSideGenerateDrafts'):
                t('Write drafts', 'STMemoryBooks_SlothSidePromptGenerate'), bind, inline, signal,
        })) return { saved: false };
        assertSlothSideRunRoles(ref,roles);
        const {raw,range,sourceIndex,presetIds}=selection();
        const ids=range?Array.from({length:range[1]-range[0]+1},(_,i)=>range[0]+i).filter(id=>typeof chat[id]?.mes==='string'&&chat[id].mes.trim()):null;
        const scene=raw?(ids?.length?{entry:{content:''},ids,fingerprint:fingerprintSlothChat(chat,ids,fingerprintOptions)}:null):scenes[Number(sourceIndex)];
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
                    stringify(entry) === stringify(scene.entry))) throw new Error(t('The source Scene changed during review.','STMemoryBooks_Runtime_TheSourceSceneChangedDuringReview'));
            }
        };
        const profile=collectionProfile(settings,profileIndex,stConnectionProfileId);
        if(!profile)throw new Error(t('Choose an AI profile before starting Sloth collection.','STMemoryBooks_Runtime_ChooseAnAIProfileBeforeStartingSlothCollection'));
        const key=getStmbChatKey(ref);
        const progress=(message,extra={})=>{
            setSlothCollectionProgress(key,message,{kind:'side',...extra});
            inline?.progress(message,extra);
        };
        progress(t('Preparing','STMemoryBooks_SlothMiniPreparing'));
        try {
            await verifySource();verifyOrigin();
            return await runReviewedSlothSidePrompts({ ref, roles, source: scene, verifyOrigin, verifySource,signal,onSaveStart,onProgress:progress,inline,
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
    const promptName = preset.name || (preset.id === 'previous'
        ? t('Previous collection prompt', 'STMemoryBooks_SlothRunPreviousPrompt')
        : t('Default summary prompt', 'STMemoryBooks_SlothRunDefaultPrompt'));
    return showSlothCollectionPreflight(messages, {
        ...options, profileName, promptName, show: popup => showCollectionPopup(popup, signal),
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

// Translation shares the existing Side Prompt translation AI choice; the
// inherited profile remains the collection profile, not the Workshop override.
async function showWorkshopPopup(popup,{ref=getCurrentStmbChatRef(),verifyOrigin=()=>{},signal,translationCache}={}){
    const key=getStmbChatKey(ref);
    const verify=()=>{if(getStmbChatKey()!==key)throw slothWriteConflict();verifyOrigin();};
    const locale=getCurrentLocale();
    const session=createSlothWorkshopTranslationSession({
        signal,locale,cache:translationCache,verifyOrigin:verify,
        labels:{translate:t('View translation','STMemoryBooks_SlothHealthViewTranslation'),
            original:t('View original','STMemoryBooks_SlothHealthViewOriginal')},
        request:(sources,requestSignal,onTranslated)=>{
            verify();
            const settings=extension_settings.STMemoryBooks;
            const choice=resolveSlothProfileChoice(settings,getSlothProfileChoice(settings,getSceneMarkers()));
            const collection=choice.stConnectionProfileId?{stConnectionProfileId:choice.stConnectionProfileId}:settings.profiles?.[choice.profileIndex];
            const profile=resolveSlothTranslationProfile(settings,collection);
            if(!profile)throw new Error(t('Missing connection profile','STMemoryBooks_MissingConnectionProfile'));
            return translateSlothWorkshopDrafts({sources,locale,profile,settings,signal:requestSignal,verifyOrigin:verify,onTranslated});
        },
        onError(error){console.warn('🦥 STMemoryBooks','Workshop preview translation failed',error);
            const tooLarge=['STMB_SLOTH_INPUT_BUDGET','STMB_SLOTH_TRANSLATION_OUTPUT_BUDGET','PROVIDER_TRUNCATION','PROVIDER_TRUNCATION_FLAG'].includes(error?.code);
            const invalid=['STMB_SLOTH_TRANSLATION_INVALID','STMB_SLOTH_MALFORMED_JSON'].includes(error?.code);
            const message=tooLarge?t('The translation exceeds the selected model or response limit. Choose a larger-context translation AI or increase Max Response Length.','STMemoryBooks_SlothDraftTranslationTooLarge'):
                invalid?t('The translation response is incomplete or invalid. The original text is unchanged.','STMemoryBooks_SlothDraftTranslationInvalid'):
                t('The model request failed. Check the connection profile.','STMemoryBooks_SlothProviderRequestFailed');
            toastr.warning(message,'STMemoryBooks');},
    });
    popup.stmbWorkshopTranslationMount=session.mount;
    try{session.mount(popup.dlg);return await showCollectionPopup(popup,signal);}
    finally{delete popup.stmbWorkshopTranslationMount;session.dispose();}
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
    return Object.assign(new Error(t('The saved chat changed outside this tab. Reload the original chat before saving. The previous AI response is retained.',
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
        return patcher(markers,stored[0].chat_metadata);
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

async function updateCollectedLedger(prior, events, ref, roleNames, sourceIds, fingerprint, autoWindow, fingerprintOptions, sourceThrough, undoId='') {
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
    const priorThrough=Number.isSafeInteger(prior.sourceThrough)?prior.sourceThrough:-1;
    const through=Math.max(Number.isSafeInteger(sourceThrough)?sourceThrough:-1,priorThrough);
    if(through>=0)receipt.sourceThrough=through;
    if(undoId)receipt.undoTransactionId=undoId;
    const previous = await readReviewedChat(ref, sourceIds, fingerprint, fingerprintOptions);
    await patchVerifiedSlothMetadata(ref, markers => {
        assertOrigin(ref, roleNames, sourceIds, fingerprint, fingerprintOptions);
        if (stringify(markers.slothCollection) !== stringify(previous)) {
            throw new Error(t('The saved collection receipt changed during review.','STMemoryBooks_Runtime_TheSavedCollectionReceiptChangedDuringReview'));
        }
        const next={...markers,slothCollection:receipt};
        // After a successful partial collection, leave the unread tail eligible
        // for the next automatic interval. Failed attempts keep their throttle.
        if (autoWindow && stringify(markers.slothAutomatic)===stringify(autoWindow.attempt)) {
            next.slothAutomatic={...autoWindow.attempt,through:autoWindow.through};
        }
        return next;
    });
    if (stringify(await readReviewedChat(ref, sourceIds, fingerprint, fingerprintOptions)) !== stringify(receipt)) {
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
        if (now.state!=='ready'||now.name!==roles[role]) {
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
        await patchVerifiedSlothMetadata(ref,markers=>{
            if(getStmbChatKey()!==key||getMemoryBooksMode(extension_settings.STMemoryBooks,ref,key)!=='sloth'||
                stringify(markers.slothManualBoundary??null)!==stringify(current))throw slothWriteConflict();
            if(next&&(start>chat.length||fingerprintSlothReviewedRanges(chat,[[anchor,anchor]])!==next.fingerprint))throw slothWriteConflict();
            const updated={...markers};
            if(next)updated.slothManualBoundary=next;
            else delete updated.slothManualBoundary;
            // Reset the attempt throttle only; keep all genuine receipts.
            delete updated.slothAutomatic;
            return updated;
        });
        const stored=await readStoredSlothChat(ref);
        if(stringify(stored[0].chat_metadata.STMemoryBooks?.slothManualBoundary??null)!==stringify(next))
            throw new Error(t('The collection start did not persist.','STMemoryBooks_Runtime_TheCollectionStartDidNotPersist'));
        invalidateSlothAutomaticProgress();
        return {saved:true};
    } finally {collectorBusy=false;}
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
        const conflict=getSlothSourceConflict(getSceneMarkers(),chatKey);
        if(conflict&&(conflict.books?.nexus!==roles.nexus||conflict.books?.memory!==roles.memory))
            throw new Error(t('Return to the original lorebook pair before reviewing source ranges.','STMemoryBooks_SlothSourcePairChanged'));
        const chatIds=[String(ref.fileName||''),String(ref.chatId||'')].filter(Boolean);
        const affected=conflict?Object.values(memory.entries).filter(entry=>chatIds.includes(String(entry.STMB_chatId||''))&&
            !entry.disable&&sourceReferenceRanges(entry).some(([,end])=>end>=conflict.from)):[];
        const untracked=[...new Map([...listSlothUntrackedScenes(memory,ref,chat.length),...affected].map(entry=>[entry.uid,entry])).values()];
        const previous = getSlothLegacyCoverage(getSceneMarkers(), chatKey, roles);
        const reviewSnapshot=conflict?canonicalSlothWriteSnapshot(chat):null;
        const title = t('Register ranges to skip', 'STMemoryBooks_SlothLegacyCoverage');
        const instructions = t('Enter only message ranges already covered by the selected Memory book. Use chat message numbers, for example 0-18, 22-25. Leave blank to clear these ranges.', 'STMemoryBooks_SlothLegacyCoverageInstructions');
        let review;
        const popup = markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-workshop-compact">'+workshopHeader(title,'list-check')+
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
        input.value = conflict?'':readableSegments(Array.isArray(previous?.ranges) ? previous.ranges : []);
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
        return { saved:true };
    } finally { collectorBusy = false; }
}

export async function showSlothNexusHealth(){
    if(collectorBusy)throw new Error(t('A Sloth operation is already in progress.','STMemoryBooks_Runtime_ASlothOperationIsAlreadyInProgress'));
    collectorBusy=true;
    try{
        const settings=extension_settings.STMemoryBooks,ref=structuredClone(getCurrentStmbChatRef());
        const roles={nexus:getNexusRoleResolutionForChatRef('nexus',ref,settings).name,
            memory:getNexusRoleResolutionForChatRef('memory',ref,settings).name};
        const verify=()=>{assertSlothBookRoles(ref,roles);assertSideRenameReady(ref);};
        verify();
        const [book,memory]=await Promise.all([loadServerWorld(roles.nexus),loadServerWorld(roles.memory).catch(()=>null)]);
        const report=await inspectSlothNexusHealth(book,getTokenCountAsync);
        const scenes=readSlothWorkshopScenes(memory);
        const memoryCounts=memory?await inspectSlothNexusHealth(memory,getTokenCountAsync):null;
        verify();
        const tr=(key,fallback)=>t(fallback,'STMemoryBooks_SlothHealth'+key);
        const labels={core:tr('Core','Core Memory'),continuity:tr('Continuity','Continuity'),lt:tr('LT','Anchor'),npc:'NPC',
            mixed:tr('Mixed','Mixed roles'),other:tr('Other','Other'),protected:tr('Protected','Protected')};
        const num=n=>Number(n).toLocaleString();
        const amount=(n,missing=0)=>n===0&&missing?'—':'~ '+num(n);
        const unknown=n=>n?'<small class="stmb-health-unknown">'+html(tr('Unknown','Uncounted: '))+num(n)+'</small>':'';
        const value=(n,missing)=>'<span class="stmb-health-value">'+html(amount(n,missing))+unknown(missing)+'</span>';
        const summary=(label,n,missing)=>'<div class="stmb-health-stat"><span>'+html(label)+'</span><strong>'+
            html(amount(n,missing))+'</strong>'+unknown(missing)+'</div>';
        const sceneStat=(label,n)=>'<div class="stmb-health-stat"><span>'+html(label)+'</span><strong>'+html(num(n))+'</strong></div>';
        const scenePreview=scenes&&recentSlothWorkshopScenes(scenes).map(entry=>
            '<details class="stmb-health-section"><summary>'+html(entry.comment)+'</summary>'+
            '<div class="stmb-health-text stmb-health-scene-body">'+html(entry.content)+'</div></details>').join('');
        const units=t('Tokens','STMemoryBooks_Tokens');
        const stored=tr('Total','Stored'),always=tr('Always','Always-on');
        const groupRows=SLOTH_HEALTH_ROLES.filter(role=>report.groups[role].entries>0).map(role=>{
            const group=report.groups[role];
            return '<div class="stmb-health-row"><span class="stmb-health-role">'+html(labels[role])+
                ' <small aria-label="'+html(tr('Entries','Entries')+': '+num(group.entries))+'">('+num(group.entries)+')</small></span>'+
                value(group.tokens,group.uncounted)+value(group.alwaysOnTokens,group.alwaysOnUncounted)+'</div>';
        }).join('');
        const chooser=(attribute,label,placeholder)=>'<select class="text_pole" '+attribute+' aria-label="'+html(label)+
            '"><option value="">'+html(placeholder)+'</option></select>';
        const workshopChatKey=getStmbChatKey();
        const popup=markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-nexus-health">'+
            '<header class="stmb-health-heading"><h3><i class="fa-solid fa-chart-pie" aria-hidden="true"></i> '+html(tr('Title','Memory overview'))+
            '</h3></header>'+
            '<p class="stmb-health-book">'+html(roles.nexus+' + '+roles.memory)+'</p>'+
            workshopDetails(tr('Help','Read-only snapshot of stored body text, estimated with the current tokenizer. Always-on flags are not proof of actual injection. Nothing is deleted or reclassified.'))+
            '<div class="stmb-health-stats">'+summary('Nexus · '+stored+' · '+units,report.total,report.uncounted)+
                summary('Nexus · '+always+' · '+units,report.alwaysOn,report.alwaysOnUncounted)+
                (memoryCounts?summary('Memory · '+stored+' · '+units,memoryCounts.total,memoryCounts.uncounted)+
                    summary('Memory · '+always+' · '+units,memoryCounts.alwaysOn,memoryCounts.alwaysOnUncounted):'')+
            (scenes?sceneStat(tr('AlwaysOnScenes','Always-on Scenes'),scenes.alwaysOn.length)+
                sceneStat(tr('TotalScenes','Total Scenes'),scenes.total):'')+'</div>'+
            '<div class="stmb-health-breakdown"><div class="stmb-health-row stmb-health-labels"><span>'+html(tr('Role','Role'))+
            '</span><span>'+html(stored)+'</span><span>'+html(always)+'</span></div>'+groupRows+'</div>'+
            '<details class="stmb-health-section" data-health-entries><summary>'+html(tr('Inspect','Inspect entries by size'))+
            ' <span>('+num(report.rows.length)+')</span></summary>'+chooser('data-health-entry',tr('Inspect','Inspect entries by size'),tr('Choose','Choose an entry'))+
            '<div class="stmb-health-reader-controls" data-health-reader-controls hidden><button type="button" class="menu_button" data-health-original aria-pressed="false">'+html(tr('ViewOriginal','View original'))+'</button></div>'+
            '<div class="stmb-health-text stmb-health-markdown" data-health-body hidden></div></details>'+
            '<details class="stmb-health-section" data-health-repeats><summary>'+html(tr('Duplicates','Identical paragraphs'))+
            ' <span>('+num(report.duplicates.length)+')</span></summary><p class="stmb-health-help">'+
            html(tr('RepeatHelp','Literal repeated paragraphs are review clues, not proof of redundant meaning.'))+'</p>'+
            (report.duplicates.length?chooser('data-health-repeat',tr('Duplicates','Identical paragraphs'),tr('Choose','Choose an entry'))+
                '<div class="stmb-health-text stmb-health-markdown" data-health-repeat-body hidden></div>':'')+'</details>'+
            (scenePreview?'<section class="stmb-health-scenes"><h4>'+html(tr('RecentScenes','Recent always-on Scenes'))+'</h4>'+scenePreview+'</section>':'')+
            (!scenes?'<small class="stmb-health-help">'+html(tr('ScenesUnavailable','Memory Scene counts are unavailable.'))+'</small>':'')+'</div>',
            POPUP_TYPE.TEXT,'',{wide:false,large:false,allowVerticalScrolling:true,
                customButtons:[{text:t('Analyze and organize memories','STMemoryBooks_SlothHealthReviewTitle'),result:2}]}));
        popup.dlg.classList.add('stmb-nexus-health-popup');
        // Reuse the exact WorldInfoInfo file lookup. Read one book only after
        // an entry is selected; render the original immediately, never wait
        // for translation before showing the popup or the selected body.
        const legacySettings=extension_settings['simple-lorebook'];
        const translations=createSlothHealthTranslationSession(roles.nexus,
            (url,options)=>fetch(url,options),getRequestHeaders(),legacySettings,
            Boolean(legacySettings||globalThis.__slbLoreManagerActive));
        const renderMarkdown=createSlothHealthMarkdownRenderer(showdown.Converter,(value,options)=>DOMPurify.sanitize(value,options));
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
                if(controls)controls.hidden=!translated;
                if(switchButton){
                    switchButton.textContent=showOriginal?tr('ViewTranslation','View translation'):tr('ViewOriginal','View original');
                    switchButton.setAttribute('aria-pressed',String(showOriginal));
                }
                render(!showOriginal&&translated?translated:textFor(current));
            };
            if(switchButton)switchButton.addEventListener('click',()=>{
                showOriginal=!showOriginal;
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
                showOriginal=false;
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
                        const label=labelFor(row);
                        if(option.textContent!==label)option.textContent=label;
                    }
                }else{
                    const label=labelFor(current);
                    if(select.selectedOptions[0]?.textContent!==label&&select.selectedOptions[0])
                        select.selectedOptions[0].textContent=label;
                }
                updateReader();
            });
        };
        mountList('[data-health-entries]','[data-health-entry]','[data-health-body]',report.rows,
            row=>slothDisplayAnchorTitle(translations.title(row)||row.title||'UID '+row.uid,labels.lt)+' · '+labels[row.role]+' · '+(row.tokens===null?'—':amount(row.tokens)),row=>row.body,true);
        mountList('[data-health-repeats]','[data-health-repeat]','[data-health-repeat-body]',report.duplicates,
            item=>item.entries.map(e=>slothDisplayAnchorTitle(e.title||'UID '+e.uid,labels.lt)).join(' · '),item=>item.text);
        if(await popup.show()===2&&workshopChatKey===getStmbChatKey())return 'analyze';
        return {saved:false};
    }finally{collectorBusy=false;}
}

export async function applySlothNexusRecallSettings(){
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
        const bulk=field('core',t('Core Memory','STMemoryBooks_SlothCoreRecall'),full)+
            field('continuity',t('Current Continuity','STMemoryBooks_SlothContinuityRecall'),full)+
            field('lt',t('Anchor','STMemoryBooks_SlothLTRecall'),full)+
            field('npc',t('NPC','STMemoryBooks_SlothNPCRecall')+' (Nexus)',full)+
            (npc?field('npcBook',t('NPC lorebook','STMemoryBooks_SlothNpcRole'),['preserve','vector','keyword']):'')+
            field('older',t('Older Scenes','STMemoryBooks_SlothOlderScenes'),['preserve','vector','keyword']);
        const rowMarkup=originals.map(spec=>'<details class="stmb-workshop-book-picker"><summary>'+html(spec.name)+'</summary><div class="stmb-workshop-recall-fields">'+
            rows.map((row,i)=>row.book===spec.name?field('entry-'+i,row.title,row.allowed.length?['preserve',...row.allowed]:[],{currentMode:row.current,needsKeywords:row.needsKeywords,lockedReason:row.recent?tr('RecallRecent','Latest three Scenes stay always-on.'):tr('RecallProtected','Protected entry')}):'').join('')+'</div></details>').join('');
        const popup=workshopDialog(workshopHeader(t('Change memory injection','STMemoryBooks_SlothWorkshopRecall'),'sliders')+
            '<p>'+html(tr('RecallHelp','Use an entry icon to change its mode, or check entries and choose a mode above. Selecting the original icon cancels an individual change.'))+'</p>'+

            '<details><summary>'+html(tr('BulkRecall','Change by role'))+'</summary><div class="stmb-workshop-recall-fields">'+bulk+'</div></details>'+
            '<h4>'+html(tr('IndividualRecall','Individual lorebook entries'))+'</h4>'+renderWorkshopRecallBulk(t,html)+rowMarkup+
            workshopDetails(tr('RecallDetails','The latest three Scenes stay always-on. Protected entries remain locked. Older Scene overrides persist through subsequent collections until changed by role or individually. These icons are configured injection modes, not proof of injection.')),
            tr('ReviewChanges','Review changes'),{wide:true});
        const picker=wireWorkshopRecallPicker(popup.dlg,available=>setSidePromptConfirmationAvailable(popup.dlg.querySelector('.popup-button-ok'),available));
        if(await showCollectionPopup(popup)!==POPUP_RESULT.AFFIRMATIVE||!picker.hasChanges())return {saved:false};
        const picked=Object.fromEntries([...popup.dlg.querySelectorAll('[data-recall-kind]')].map(control=>[control.dataset.recallKind,control.value]));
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
        if(npcState&&['vector','keyword'].includes(picked.npcBook)){
            try{npcState.staged=applySlothNpcWorkshopRecall(npcState.staged,storyKey,picked.npcBook);}
            catch{notices.push(t('Review the NPC lorebook connection before changing its injection.','STMemoryBooks_SlothWorkshopRecallNpcBlocked'));}
        }
        if(['vector','keyword'].includes(picked.older)){
            const next=structuredClone(memory.staged);
            for(const entry of Object.values(next.entries))if(!entry.STMB_slothSceneMergedInto&&!entry.STMB_slothSceneSplitArchive)delete entry.STMB_slothSceneRecallOverride;
            try{memory.staged=planNexusSceneRotation(next,{olderMode:picked.older}).proposedMemory;}
            catch{notices.push(t('Cannot change Scene injection safely. Check Scene numbering, archives, disabled recent Scenes or missing keywords.','STMemoryBooks_SlothWorkshopRecallMemoryBlocked'));}
        }
        const typedKeywords=new Map([...popup.dlg.querySelectorAll('[data-workshop-recall-keywords]')].map(input=>[input.dataset.workshopRecallKeywords,input.value]));
        const individual=rows.flatMap((row,i)=>picked['entry-'+i]&&picked['entry-'+i]!=='preserve'?[{book:row.book,uid:row.uid,mode:picked['entry-'+i],keywords:typedKeywords.get('entry-'+i)}]:[]);
        if(individual.length){
            const overrides=stageWorkshopRecallEntries(staged.map(state=>({...state,original:state.staged})),storyKey,individual);
            for(const state of overrides.states)staged.find(s=>s.name===state.name).staged=state.staged;
        }
        const changed=staged.filter(state=>canonicalSlothWriteSnapshot(state.original)!==canonicalSlothWriteSnapshot(state.staged));
        const modeIcon=mode=>{const choice=SLOTH_RECALL_CHOICES.find(c=>c[0]===mode);return '<span class="stmb-sloth-recall-icon" data-mode="'+mode+'" title="'+html(t(choice[1],choice[2]))+'" aria-label="'+html(t(choice[1],choice[2]))+'"><i class="'+choice[3]+'" aria-hidden="true"></i></span>';};
        const preview=changed.map(state=>{
            const entries=Object.values(state.staged.entries).filter(entry=>canonicalSlothWriteSnapshot(entry)!==canonicalSlothWriteSnapshot(state.original.entries[entry.uid]));
            return '<h4>'+html(state.name)+'</h4><div class="stmb-workshop-recall-fields">'+entries.map(entry=>'<div class="stmb-workshop-recall-row"><span>'+html(entry.comment)+'</span><div class="stmb-workshop-current-mode">'+
                modeIcon(workshopRecallMode(state.original.entries[entry.uid]))+' <i class="fa-solid fa-arrow-right" aria-hidden="true"></i> '+modeIcon(workshopRecallMode(entry))+'</div>'+ (canonicalSlothWriteSnapshot(state.original.entries[entry.uid].key??[])!==canonicalSlothWriteSnapshot(entry.key??[])?'<p class="stmb-workshop-keyword-preview">'+html(t('Keywords','STMemoryBooks_SlothRecallKeywords'))+' · '+html((entry.key||[]).join(', '))+'</p>':'')+'</div>').join('')+'</div>';
        }).join('');
        const review=workshopDialog(workshopHeader(tr('ReviewChanges','Review changes'),'sliders')+(preview||'<p>'+html(t('No eligible entries need changes.','STMemoryBooks_SlothRecallNoChange'))+'</p>')+notices.map(note=>'<p>'+html(note)+'</p>').join(''),
            changed.length?t('Apply','STMemoryBooks_Apply'):t('Close','STMemoryBooks_Close'),{wide:true});
        if(await showCollectionPopup(review)!==POPUP_RESULT.AFFIRMATIVE||!changed.length)return {saved:false};
        await commitWorkshopBooks(ref,roles,'recall',changed,{verifyOrigin});
        for(const state of changed)try{await Promise.resolve(reloadEditor(state.name));}catch{}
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
                new Set(names).size!==specs.length||hasForeignSlothRetconRole(live,ref.avatarUrl,names)||getSlothSourceConflict(getSceneMarkers(),key)||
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
            await readCurrentSlothChatForWrite(ref);
            if(await refreshSlothPaidDraft(ref)||isSlothRecoveryUnavailable(ref))throw new Error(t('Finish the pending collection recovery before changing Nexus.','STMemoryBooks_SlothHealthReviewPending'));
            await verifyDisk();
        };
        const loadScope=async()=>{
            await verifyRecovery();
            const states=[];
            for(const spec of specs){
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
// No download, dialog or background task; retain bounded change records.
// The common history owns only the books actually changed, and stores the
// inverse before any write. Old revision records remain readable.
const workshopOperationLabel=kind=>({
    merge:t('Merge Scenes','STMemoryBooks_SlothMergeButton'),
    split:t('Split a Scene','STMemoryBooks_SlothSplitButton'),
    compress:t('Shorten an event','STMemoryBooks_SlothCompress'),
    retcon:t('Memory revision','STMemoryBooks_SlothRetconTitle'),
    cleanup:t('Nexus analysis and cleanup','STMemoryBooks_SlothWorkshopCleanup'),
    recall:t('Change memory injection','STMemoryBooks_SlothWorkshopRecall'),
})[kind]||kind;
function workshopEnvelope(key,history){
    return {version:1,binding:{chatKey:key},raw:stringify(history),receivedAt:Date.now()};
}
function workshopHistoryScope(ref,roles){
    const npc=getSlothSideDestination(extension_settings.STMemoryBooks,SLOTH_NPC_RECORDS_ID,ref).book;
    return [...new Set([roles.nexus,roles.memory,npc].filter(Boolean))];
}
async function persistWorkshopChange(ref,roles,operation,states,commit,verifyOrigin){
    const storyKey=slothSideStoryKey(ref,roles),key=workshopHistoryKey(storyKey);
    if(!storyKey)throw Error('Missing Workshop story identity.');
    return recoveryLane(key,async()=>{
        const current=await slothRecoveryStore.read(key);
        verifyOrigin();
        let history=readWorkshopHistory(current.record?.raw,storyKey);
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
        const record=makeWorkshopRecord(storyKey,operation,states,sha256,{id:globalThis.crypto?.randomUUID?.()||'workshop-'+Date.now(),at:Date.now()});
        const prepared=appendWorkshopHistory(history,record);
        verifyOrigin();
        const saved=await slothRecoveryStore.replace(key,workshopEnvelope(key,prepared),current.revision);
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
async function commitWorkshopBooks(ref,roles,operation,states,{verifyOrigin=()=>{},verifyForward,onSaveStart}={}){
    const allowed=workshopHistoryScope(ref,roles);
    const verify=()=>{
        verifyOrigin();assertSlothBookRoles(ref,roles);assertSideRenameReady(ref);
        const live=workshopHistoryScope(ref,roles);
        if(states.some(state=>!allowed.includes(state.name)||!live.includes(state.name))||
            getMemoryBooksMode(extension_settings.STMemoryBooks,ref,getStmbChatKey(ref))!=='sloth')throw slothWriteConflict();
    };
    verify();
    if(await refreshSlothPaidDraft(ref)||isSlothRecoveryUnavailable(ref))throw Error(t('Finish the pending collection recovery before changing Nexus.','STMemoryBooks_SlothHealthReviewPending'));
    verify();
    return persistWorkshopChange(ref,roles,operation,states,async()=>{
        onSaveStart?.();
        await commitVerifiedWorldInfoBooks(states,{
            loadFresh:loadServerWorld,save:(name,book)=>saveWorldInfo(name,book,true),withLocks:withBothWriteLanes,
            verifyOrigin:verify,verifyBeforeWrite:assertReviewedCache,verifyForward,
            resetCache:(name,book)=>worldInfoCache.set(name,structuredClone(book)),
        },{equals:(a,b)=>canonicalSlothWriteSnapshot(a)===canonicalSlothWriteSnapshot(b),label:'Workshop '+operation});
    },verify);
}
async function commitSlothRetconWithUndo(states,staged,storyKey,ref,commit,verifyOrigin){
    const roles=Object.fromEntries(states.filter(s=>['nexus','memory'].includes(s.role)).map(s=>[s.role,s.name]));
    if(slothSideStoryKey(ref,roles)!==storyKey)throw retconError();
    // Do not discard an unfinished old-format revision recovery.
    const oldKey=slothRetconUndoKey(storyKey);
    const old=await slothRecoveryStore.read(oldKey);
    if(old.record){
        let pending;
        try{
            const h=JSON.parse(old.record.raw);
            const inverse=stageSlothRetconUndo(h,states,storyKey,ref,sha256);
            pending=inverse.length>0&&inverse.length<h.books.length;
        }catch{}
        if(pending)throw Error(workshopText('HistoryPending','Finish the interrupted Workshop change first.'));
    }
    return persistWorkshopChange(ref,roles,'retcon',staged,()=>commit(states,staged),verifyOrigin);
}

export async function runSlothRetcon(options={}){
    return withSlothRetconScope(options,async({ref,storyKey,specs,settings,verifyOrigin,loadScope,verifySnapshots,commit})=>{
        const signal=options.signal,tr=retconLabel,title=tr('Title','Memory revision');
        const profile=collectionProfile(settings,options.profileIndex,options.stConnectionProfileId);
        if(!profile)throw new Error(t('Missing connection profile','STMemoryBooks_MissingConnectionProfile'));
        const roleLabels={nexus:'Nexus',memory:'Memory',npc:'NPC'};
        const roleIcons={nexus:'fa-brain',memory:'fa-book-open',npc:'fa-user'};
        const bookRows=specs.map(spec=>'<div class="stmb-workshop-book-row"><span><i class="fa-solid '+roleIcons[spec.role]+'" aria-hidden="true"></i> '+roleLabels[spec.role]+'</span><small>'+html(spec.name)+'</small></div>').join('');
        const input=markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-workshop-compact"><header class="stmb-workshop-heading"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i><h3>'+html(title)+'</h3></header>'+
            '<p>'+html(tr('Scope','AI finds related saved memories and suggests changes to match your request.'))+'</p>'+
            '<label class="stmb-sloth-edit"><span>'+html(tr('Instruction','How would you like to revise the memories?'))+'</span><textarea class="text_pole" rows="5" maxlength="'+RETCON_MAX_INSTRUCTION+'" data-retcon-instruction placeholder="'+html(tr('Example','Example: Make it so the two of them have never traveled alone together!'))+'"></textarea></label>'+
            '<section class="stmb-workshop-books"><h4>'+html(tr('Books','Lorebooks to analyze'))+'</h4>'+bookRows+'</section>'+
            '<div class="stmb-workshop-footer">'+renderWorkshopAI(profile)+
            workshopDetails(tr('Safety','The original chat stays unchanged.')+' '+tr('ScopeDetails','The Workshop AI receives active managed Nexus, Memory and linked NPC records, not the chat. Protected, disabled and special records are excluded.'))+'</div></div>',
            POPUP_TYPE.CONFIRM,'',{wide:false,allowVerticalScrolling:true,okButton:tr('Analyze','Analyze memories'),cancelButton:t('Cancel','STMemoryBooks_Cancel')}));
        const field=input.dlg.querySelector('[data-retcon-instruction]'),ok=input.dlg.querySelector('.popup-button-ok');
        const valid=()=>!!field.value.trim()&&field.value.trim().length<=RETCON_MAX_INSTRUCTION;
        field.addEventListener('input',()=>setSidePromptConfirmationAvailable(ok,valid()));setSidePromptConfirmationAvailable(ok,valid());
        if(await showCollectionPopup(input,signal)!==POPUP_RESULT.AFFIRMATIVE||!valid())return {saved:false};
        const instruction=field.value.trim(),states=await loadScope();
        const catalog=buildSlothRetconCatalog(states,storyKey,ref);
        if(!catalog.entries.length){toastr.info(tr('Empty','No eligible memories to review.'),'STMemoryBooks');return {saved:false};}
        const changes=await suggestSlothRetcon({catalog,instruction,profile,settings,signal,verifyOrigin});
        await verifySnapshots(states);
        if(!changes.length){toastr.info(tr('None','No revisions were proposed. No memories were changed.'),'STMemoryBooks');return {saved:false};}
        const excluded=catalog.excluded.length?'<details><summary>'+html(tr('Excluded','Excluded records (unchanged)'))+' · '+catalog.excluded.length+'</summary><ul>'+
            catalog.excluded.slice(0,100).map(e=>'<li>'+html(e.book+' / '+e.title)+'</li>').join('')+(catalog.excluded.length>100?'<li>…</li>':'')+'</ul></details>':'';
        const rows=changes.map((change,i)=>'<section class="stmb-retcon-card"><input type="checkbox" data-retcon-select="'+i+'" checked aria-label="'+html(change.entry.title)+'">'+
            '<details class="stmb-retcon-details" data-stmb-workshop-translation-group'+(i===0?' open':'')+'><summary><span class="stmb-retcon-title"><span data-stmb-workshop-translate>'+
            html(change.entry.title)+'</span><small>'+html(change.entry.book)+'</small></span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></summary>'+
            '<div class="stmb-retcon-detail-body"><div data-stmb-workshop-translation-toolbar></div>'+
            (change.title!==change.entry.title?'<p class="stmb-retcon-title-change" data-stmb-workshop-translate>'+html(change.entry.title+' → '+change.title)+'</p>':'')+
            '<span class="stmb-workshop-muted">'+html(healthReviewLabel('Reason','Details'))+'</span><p class="stmb-workshop-reason" data-stmb-workshop-translate>'+html(change.reason)+'</p><div class="stmb-sloth-comparison has-before">'+
            '<div><strong>'+html(t('Before','STMemoryBooks_Regeneration_Before'))+'</strong><pre data-stmb-workshop-translate>'+html(change.entry.content)+'</pre></div>'+
            '<div><strong>'+html(t('After','STMemoryBooks_Regeneration_After'))+'</strong><pre data-stmb-workshop-translate>'+html(change.after)+'</pre></div></div></div></details></section>').join('');
        const countLabel=count=>tr('Proposed','{{count}} proposed changes').replace('{{count}}',String(count));
        const applyLabel=count=>tr('ApplySelected','Revise {{count}} selected memories').replace('{{count}}',String(count));
        const review=markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-sloth-long-review stmb-retcon-review"><h3>'+html(title)+'</h3><p>'+
            html(tr('Review','Review the suggestions and select the memories to change.'))+'</p>'+
            '<div class="stmb-retcon-selection"><strong>'+html(countLabel(changes.length))+'</strong><label class="checkbox_label"><input type="checkbox" data-retcon-all checked>'+html(t('Select All','STMemoryBooks_SelectAll'))+'</label></div>'+
            '<small class="stmb-workshop-note">'+html(tr('Reviewed','Memories reviewed:'))+' '+catalog.entries.length+'</small>'+
            '<p class="stmb-workshop-note" data-retcon-partial hidden>'+html(tr('Partial','Unselected memories may retain the previous story.'))+'</p>'+
            '<p class="stmb-workshop-note" data-retcon-linked hidden>'+html(tr('Selection','The selected changes conflict or are invalid. Review the linked records together.'))+'</p>'+
            '<div class="stmb-retcon-list">'+rows+'</div>'+excluded+'</div>',
            POPUP_TYPE.CONFIRM,'',{wide:true,large:true,allowVerticalScrolling:true,okButton:applyLabel(changes.length),cancelButton:t('Cancel','STMemoryBooks_Cancel'),
                onClosing:({result})=>result!==POPUP_RESULT.AFFIRMATIVE||canApply()}));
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
        let staged;
        try{staged=stageSlothRetcon(states,catalog,changes,selectedIds);}
        catch(error){throw new Error(tr('Selection','The selected changes conflict or are invalid. Review the linked records together.'),{cause:error});}
        await verifySnapshots(states);
        await commitSlothRetconWithUndo(states,staged,storyKey,ref,commit,verifyOrigin);
        toastr.success(tr('Saved','The reviewed memory revisions were saved.'),'STMemoryBooks');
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
        toastr.success(tr('Restored','The original memory books were restored.'),'STMemoryBooks');
        return {saved:true};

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
            toastr.success(workshopText('Restored','The verified Workshop change was restored.'),'STMemoryBooks');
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
            toastr.success(tr('Restored','The original memory books were restored.'),'STMemoryBooks');
            return {saved:true};
        });
    });
}

/** Explicit AI health review. Inspecting the ordinary health snapshot never calls AI. */
export async function runSlothNexusHealthReview({profileIndex,stConnectionProfileId,signal,onSaveStart}={}){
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
            if(await refreshSlothPaidDraft(ref))throw new Error(tr('Pending','Finish the pending collection recovery before changing Nexus.'));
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
            toastr.info(tr('Empty','No eligible Nexus entries to review.'),'STMemoryBooks');
            return {saved:false};
        }
        const review=await suggestSlothNexusHealthReview({catalog,profile,settings,signal,verifyOrigin});
        verifyOrigin();
        if(stringify(await loadServerWorld(roles.nexus,signal))!==stringify(original))
            throw new Error(tr('Stale','Nexus changed during the review. Nothing was saved.'));
        verifyOrigin();assertReviewedCache(roles.nexus,original);
        const approved=await showSlothHealthReviewFindings({review,catalog,original,moduleSettings,
            showPopup:popup=>showWorkshopPopup(popup,{ref,verifyOrigin,signal})});
        if(!approved)return {saved:false};
        await verifyRecovery();
        const actual=stageSlothHealthReviewBatch(original,approved.findings,{moduleSettings,
            createEntry:book=>createWorldInfoEntry(roles.nexus,book)});
        // The preview allocates a provisional new UID. All visible text,
        // title, flags and keywords must otherwise match the final stage.
        const visible=changes=>changes.map(({uid,...change})=>({...change,...(change.before!==null?{uid}:{})}));
        if(stringify(visible(actual.changes))!==stringify(visible(approved.changes)))
            throw new Error(tr('Stale','Nexus changed during the review. Nothing was saved.'));
        verifyOrigin();
        await commitWorkshopBooks(ref,roles,'cleanup',[{name:roles.nexus,original,staged:actual.staged}],{verifyOrigin,onSaveStart});
        try{await Promise.resolve(reloadEditor(roles.nexus));}
        catch(error){console.warn('🦥 STMemoryBooks','Nexus health editor refresh failed.',error);}
        toastr.success(tr('Saved','Reviewed Nexus change saved.'),'STMemoryBooks');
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
    if(!stConnectionProfileId&&profileIndex===-1)throw new Error(t('Missing connection profile','STMemoryBooks_MissingConnectionProfile'));
    return stConnectionProfileId ? {stConnectionProfileId} :
        settings.profiles?.[profileIndex ?? settings.defaultProfile] || settings.profiles?.[settings.defaultProfile];
}

let recentSlothCollectionResult = null;

export function getSlothRecentCollectionResult(chatKey = getStmbChatKey()) {
    return !!chatKey&&(recentSlothCollectionResult?.chatKey===chatKey||
        (chatKey===getStmbChatKey()&&getPaidSlothDraft(getCurrentStmbChatRef())?.optionalReview===true));
}

export async function reopenSlothCollectionResult(options={}) {
    const key = getStmbChatKey();
    if (!getSlothRecentCollectionResult(key) || collectorBusy) return;
    if(recentSlothCollectionResult?.chatKey!==key)
        return runNexusCollector({...options,presentResult:true,recoveryOnly:true});
    const result = {...recentSlothCollectionResult.result,pendingReview:getPaidSlothDraft(getCurrentStmbChatRef())?.optionalReview===true};
    const action = await showSlothCollectionResult(result);
    if (key !== getStmbChatKey()) return;
    if (action === 'stats') await showSlothCollectionStats();
    if (action === 'undo') await runSlothUndoLatest({expectedId:result.undoId});
    if (action === 'recover') return runNexusCollector({...options,presentResult:true,recoveryOnly:true});
}

export async function runNexusCollector({profileIndex, stConnectionProfileId, automaticChatKey='', signal, onSaveStart, onCancel, onBackground,
    range=null, batch=false, interactiveRange=false, presentResult=false, retry=null, recoveryOnly=false}={}) {
    if(collectorBusy || isSlothRoleSyncPending()) {
        if (automaticChatKey) return {saved:false,reason:'busy'};
        throw new Error(t('A Sloth collection is already in progress.','STMemoryBooks_Runtime_ASlothCollectionIsAlreadyInProgress'));
    }
    collectorBusy=true;
    let progressChatKey = '';
    let activeDraft=null;
    let attemptedAuto=null,attemptedRef=null;
    let completion=null, reportedFailure=null, progressDialog=null, retryInputs=null;
    const closeProgress = async () => {
        const dialog = progressDialog;
        progressDialog = null;
        await dialog?.close();
    };
    let collectionStartedAt=Date.now(),runMetric=null,commitStarted=false;
    try {
        signal?.throwIfAborted();
        const settings=extension_settings.STMemoryBooks;
        const ref=structuredClone(getCurrentStmbChatRef());
        const automatic=automaticChatKey ? getSlothAutomaticSettings(settings) : null;
        const reviewSummaries=settings.moduleSettings?.slothSummaryReview===true;
        const reviewChoice=structuredClone(settings.moduleSettings?.slothReviewProfile??null);
        if(range!==null&&(!Array.isArray(range)||range.length!==2||!range.every(Number.isSafeInteger)||
            range[0]<0||range[0]>range[1]||range[1]>=chat.length||automatic))throw new Error(t('Invalid collection range.','STMemoryBooks_Runtime_InvalidCollectionRange'));
        const kind=automatic?'automatic':range||interactiveRange?'partial':'collect';
        const originalBoundary=structuredClone(getSceneMarkers()?.slothManualBoundary??null);
        const reportProgress=(text,extra={})=>{
            setSlothCollectionProgress(progressChatKey,text,{kind,...extra});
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
        if(getSlothSourceConflict(getSceneMarkers(),getStmbChatKey(ref))){
            if(automatic)return {saved:false,reason:'source-conflict'};
            throw new Error(t('Review invalid source ranges in Memory Workshop before continuing.','STMemoryBooks_SlothSourceConflict'));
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
        const roleNames=initial?await proposeNexusBookNames(character,ref.avatarUrl):
            {memory:roles.memory.name,nexus:roles.nexus.name};
        if(initial){
            signal?.throwIfAborted();
            if(getStmbChatKey()!==getStmbChatKey(ref)||!canStartNexusSetup(ref,settings))throw slothWriteConflict();
        }
        if(!interactiveRange)await assertInheritedSlothUndoClear(ref,getSceneMarkers());
        // The automatic checkpoint throttles attempts; it is not a collection
        // receipt. A paid failed draft pauses auto requests until reviewed.
        if (automatic&&getPaidSlothDraft(ref)&&getPaidSlothDraft(ref)?.optionalReview!==true&&await refreshSlothPaidDraft(ref)) {
            invalidateSlothAutomaticProgress();
            return {saved:false,reason:'recovery-pending'};
        }
        const previousAuto = automatic ? structuredClone(getSceneMarkers().slothAutomatic) : null;
        const checkpoint = previousAuto?.chatKey === automaticChatKey && previousAuto?.through < chat.length ?
            previousAuto : null;
        const countAutomaticTokens = createAutomaticTokenCounter(getTokenCountAsync);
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
            if(interactiveRange)await assertInheritedSlothUndoClear(ref,getSceneMarkers());
            readSignal?.throwIfAborted();
            const previousDraft=await refreshSlothPaidDraft(ref,{includeOptional:recoveryOnly});
            readSignal?.throwIfAborted();
            if(getStmbChatKey()!==key)throw slothWriteConflict();
            if(automatic&&previousDraft){
                invalidateSlothAutomaticProgress();
                return null;
            }
            const fallbackAtStart=slothPaidDrafts.get(key);
            const recoveryBaseline=fallbackAtStart?fallbackAtStart.expectedRevision:slothRecoverySnapshots.get(key)?.revision;
            const originalBooks=initial?{nexus:{entries:{}},memory:{entries:{}}}:{
                nexus:await loadServerWorld(roleNames.nexus,readSignal),
                memory:await loadServerWorld(roleNames.memory,readSignal),
            };
            if(getStmbChatKey()!==key)
                throw new Error(t('The chat changed while its lorebooks were loading. Start collection from the original chat.','STMemoryBooks_Runtime_TheChatChangedWhileItsLorebooksWereLoadingStartCollectionFromTheOriginalChat'));
            return {previousDraft,recoveryBaseline,originalBooks};
        };
        const collectionHide = () => ({
            hideAfter: settings.moduleSettings?.slothHideAfter === true,
            keepRecent: normalizeSlothVisibleTail(settings.moduleSettings?.slothHideRecent),
        });
        const confirmedHide = !automatic && (!range || interactiveRange) ? collectionHide() : null;
        let selectedSource=null, selectedChunks=null, oneTimeRequest='', origin;
        if(interactiveRange){
            if(automatic||!chat.length) return {saved:false,reason:'no-source'};
            const profile=collectionProfile(settings,profileIndex,stConnectionProfileId);
            if(!profile)throw new Error(t('Choose an AI profile before starting Sloth collection.','STMemoryBooks_Runtime_ChooseAnAIProfileBeforeStartingSlothCollection'));
            const {sceneStart,sceneEnd}=getSceneMarkers()||{};
            const markedRange = Number.isSafeInteger(sceneStart) && Number.isSafeInteger(sceneEnd) &&
                sceneStart>=0 && sceneStart<=sceneEnd && sceneEnd<chat.length ? [sceneStart,sceneEnd] : null;
            const confirmed=await confirmSlothSourceRange([],signal,{
                profile,settings,roleNames,reviewSummaries,createOnSave:initial,...confirmedHide,interactiveRange:true,chatLength:chat.length,
                markedRange,loadRange:async readSignal=>{
                    signal?.throwIfAborted();
                    origin=await readCollectionOrigin(readSignal);
                    const messages=activeSource(ref,origin.originalBooks.memory,roleNames,-1,[0,chat.length-1]).source;
                    return {messages,retainedResponse:!!origin.previousDraft};
                },prepareRange:async (selected,preview)=>{
                    if(getStmbChatKey()!==key)throw slothWriteConflict();
                    const selection=activeSource(ref,origin.originalBooks.memory,roleNames,-1,selected);
                    if(selection.source.length!==preview.length||selection.source.some((message,index)=>{
                        const shown=preview[index];
                        return message.id!==shown.id||message.mes!==shown.mes||message.name!==shown.name||
                            message.is_user!==shown.is_user||message.send_date!==shown.send_date;
                    }))throw slothWriteConflict();
                    const ids=selection.source.map(message=>message.id);
                    const fingerprint=fingerprintSlothChat(chat,ids);
                    const chunks=await splitSlothCollectionSource(selection.source,getTokenCountAsync);
                    signal?.throwIfAborted();
                    if(getStmbChatKey()!==key||fingerprintSlothChat(chat,ids)!==fingerprint)throw slothWriteConflict();
                    return { range:selected,selection,chunks,fingerprint };
                },
            });
            if(!confirmed) return {saved:false,reason:'range-cancelled'};
            range=confirmed.range;
            selectedSource=confirmed.selection;
            selectedChunks=confirmed.chunks;
            oneTimeRequest=confirmed.oneTimeRequest;
            if(getStmbChatKey()!==key||fingerprintSlothChat(chat,selectedSource.source.map(message=>message.id))!==confirmed.fingerprint)
                throw slothWriteConflict();
        }else{
            origin=await readCollectionOrigin(signal);
        }
        if(!origin)return {saved:false,reason:'recovery-pending'};
        let {previousDraft}=origin;
        if(recoveryOnly&&!previousDraft)throw slothWriteConflict();
        const {recoveryBaseline,originalBooks}=origin;
        if(range&&previousDraft)throw new Error(t('Review the previous collection response with Collect memories first.','STMemoryBooks_SlothMiniRecoverFirst'));
        const {source:liveSource,prior,reviewed}=selectedSource??activeSource(ref,originalBooks.memory,roleNames,-1,range);
        let source=liveSource,partialReplay=null,rawDraft=null,recoveryRetry=null,manualApproval=false;
        // A partial save legitimately changes the books and removes collected
        // IDs from activeSource. Reuse the original input only against the
        // verified postcommit snapshot, including already hidden source turns.
        const booksFingerprint=[digestSlothSnapshot(originalBooks.nexus),digestSlothSnapshot(originalBooks.memory)];
        if(!automatic&&!initial&&previousDraft?.partial) {
            const receipt=previousDraft.partial;
            let originalFingerprint=null,replayFingerprint=null;
            try {
                replayFingerprint=fingerprintSlothChat(chat,receipt.sourceIds,{allowHidden:true});
                const length=receipt.sourceLength;
                const originalChat=Number.isSafeInteger(length)&&length<=chat.length&&length>receipt.sourceIds.at(-1)?chat.slice(0,length):chat;
                originalFingerprint=digestSlothSnapshot(fingerprintSlothChat(originalChat,receipt.sourceIds,{allowHidden:true}));
            }
            catch { /* The old source is unavailable; keep the response read only. */ }
            if(originalFingerprint&&canReplaySlothPartial(previousDraft,{chatKey:getStmbChatKey(ref),
                roles:roleNames,books:booksFingerprint,fingerprint:originalFingerprint})) {
                const choice=await choosePaidSlothDraft(previousDraft,null,signal,{partialReplay:true});
                if(!choice) return {saved:false,reason:'recovery-cancelled'};
                // Both recovery choices use the verified original scope. A new
                // request must not silently narrow it to the uncollected tail.
                partialReplay=receipt;
                rawDraft=typeof choice.raw==='string'?choice.raw:null;
                manualApproval=choice.manualApproval===true&&rawDraft!==null;
                if(rawDraft===null)recoveryRetry=previousDraft.raw;
                source=receipt.sourceIds.map(id=>{
                    const entry=chat[id];
                    return {id,name:String(entry.name||''),mes:entry.mes,is_user:!!entry.is_user,send_date:entry.send_date||null};
                });
                // The review dialog can remain open while the user edits a chat.
                if(fingerprintSlothChat(chat,receipt.sourceIds,{allowHidden:true})!==replayFingerprint)
                    throw new Error(t('Original source changed during recovery.','STMemoryBooks_Runtime_OriginalSourceChangedDuringRecovery'));
            }else if(previousDraft.optionalReview===true){
                const choice=await choosePaidSlothDraft(previousDraft,null,signal,{noSource:true,stale:true});
                if(choice?.dismiss&&getStmbChatKey()===getStmbChatKey(ref))await forgetPaidSlothDraft(ref,previousDraft);
                return {saved:false,reason:'pending-source-changed'};
            }
        }
        if(!source.length){
            if (automatic) return {saved:false,reason:'no-source'};
            if (previousDraft) {
                const choice=await choosePaidSlothDraft(previousDraft,null,signal,{noSource:true});
                if (choice?.dismiss&&getStmbChatKey()===getStmbChatKey(ref)) await forgetPaidSlothDraft(ref,previousDraft);
            }
            const noSource=t('No new visible messages need collection.','STMemoryBooks_SlothNoSource');
            if(presentResult)completion={status:'empty',message:noSource};
            else toastr.info(noSource,'STMemoryBooks');
            return {saved:false,reason:'no-source'};
        }
        const sourceIds=source.map(s=>s.id);
        const fingerprintOptions=partialReplay?{allowHidden:true}:undefined;
        const fingerprint=fingerprintSlothChat(chat,sourceIds,fingerprintOptions);
        const profile=collectionProfile(settings, profileIndex, stConnectionProfileId);
        if(!profile)throw new Error(t('Choose an AI profile before starting Sloth collection.','STMemoryBooks_Runtime_ChooseAnAIProfileBeforeStartingSlothCollection'));
        const reviewProfile=reviewSummaries?resolveSlothReviewProfile(settings,profile,reviewChoice):profile;
        const characterContext=initialCharacterContext(character);
        const nexusOptions={detailRecallMode:settings.moduleSettings?.nexusDetailRecallMode==='keyword'?'keyword':'vector',recallModes:structuredClone(settings.moduleSettings?.nexusRecallModes)};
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
                throw new Error(t('The original chat, character or lorebook setup changed. Verify it before retrying.','STMemoryBooks_Runtime_TheOriginalChatCharacterOrLorebookSetupChangedVerifyItBeforeRetrying'));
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
        const [currentChunk,...laterChunks]=partialReplay?[source.filter(message=>partialReplay.chunkIds.includes(message.id))]:
            selectedChunks??await splitSlothCollectionSource(source,getTokenCountAsync);
        checkBeforeSave();
        // Explicit partial ranges were already confirmed in their input dialog.
        // Every other manual entry point (composer, settings and slash command)
        // confirms the exact source chunk before creating/reusing a response.
        // Background automatic collection remains non-interactive.
        if(retry&&!automatic){
            oneTimeRequest=retry.oneTimeRequest;
        } else if(!automatic&&!range&&(!partialReplay||recoveryRetry!==null)){
            const confirmed=await confirmSlothSourceRange(currentChunk,signal,{profile,settings,roleNames,reviewSummaries,createOnSave:initial,...confirmedHide,recoveryScope:recoveryRetry!==null});
            if(!confirmed) return {saved:false,reason:'range-cancelled'};
            oneTimeRequest=confirmed.oneTimeRequest??'';
            checkBeforeSave();
        }
        const partialSource=partialReplay?partialReplay.partialSource===true||(Number.isSafeInteger(partialReplay.sourceLength)&&partialReplay.sourceLength<chat.length):laterChunks.length>0||Boolean(range&&range[1]<chat.length-1);
        const draftBinding=partialReplay?previousDraft.binding:{chatKey:getStmbChatKey(ref),roles:roleNames,source:currentChunk.map(m=>m.id),
            fingerprint:digestSlothSnapshot(fingerprint),books:booksFingerprint};
        const requestConfig=presentResult?stringify([profile,reviewChoice,reviewSummaries,confirmedHide??collectionHide(),
            getActiveSlothSummaryPreset(settings)]):'';
        if(retry&&(stringify(draftBinding)!==retry.binding||requestConfig!==retry.requestConfig||previousDraft))throw slothWriteConflict();
        if (partialReplay&&recoveryRetry!==null) {
            // Keep the existing verified response until a new response arrives.
            activeDraft=previousDraft;
        } else if (partialReplay) {
            activeDraft=await rememberPaidSlothDraft(ref,draftBinding,rawDraft,{partial:partialReplay,
                originalRaw:previousDraft.originalRaw??previousDraft.raw,
                evidencePolicyVersion:6,
                ...(previousDraft.nexusEditContract?{nexusEditContract:previousDraft.nexusEditContract}:{})},recoveryBaseline);
        } else if (previousDraft) {
            if (automatic) {
                if (sameSlothDraftBinding(previousDraft,draftBinding))
                    return {saved:false,reason:'recovery-pending'};
            } else {
                if(previousDraft.optionalReview===true&&!sameSlothDraftBinding(previousDraft,draftBinding)){
                    const choice=await choosePaidSlothDraft(previousDraft,null,signal,{noSource:true,stale:true});
                    if(choice?.dismiss&&getStmbChatKey()===getStmbChatKey(ref))await forgetPaidSlothDraft(ref,previousDraft);
                    return {saved:false,reason:'pending-source-changed'};
                }
                const choice=await choosePaidSlothDraft(previousDraft,draftBinding,signal);
                if (!choice) return {saved:false,reason:'recovery-cancelled'};
                rawDraft=choice.raw;
                manualApproval=choice.manualApproval===true&&typeof rawDraft==='string';
                if(previousDraft.optionalReview===true&&rawDraft===null){
                    if(!sameSlothDraftBinding(previousDraft,draftBinding))return {saved:false,reason:'pending-source-changed'};
                    recoveryRetry=previousDraft.raw;
                    activeDraft=previousDraft;
                }
                checkBeforeSave();
                if (typeof rawDraft==='string')
                    activeDraft=await rememberPaidSlothDraft(ref,draftBinding,rawDraft,{
                        originalRaw:previousDraft.originalRaw??previousDraft.raw,
                        evidencePolicyVersion:6,
                        ...(previousDraft.nexusEditContract?{nexusEditContract:previousDraft.nexusEditContract}:{})},recoveryBaseline);
            }
        }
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
        collectionStartedAt=Date.now();
        runMetric=createSlothCollectionRun({ids:currentChunk.map(message=>message.id),startedAt:collectionStartedAt,automatic:!!automatic,replayed:typeof rawDraft==='string',initial,partialSource,reviewSummaries,evidencePolicyVersion:6});
        if(presentResult&&onCancel){
            progressDialog=openSlothCollectionProgress(onCancel);
            reportProgress(t('Preparing','STMemoryBooks_SlothMiniPreparing'),{phase:0});
        }
        const onRequestMetric=metric=>addSlothRequestMetric(runMetric,metric);
        // Also refuse a new paid request/replay if the loaded chat is already stale.
        requireDurableSlothDraft(ref,activeDraft);
        await readCurrentSlothChatForWrite(ref);
        checkBeforeSave();
        progressChatKey = getStmbChatKey(ref);
        const showProgress = (source, key,extra={}) => reportProgress(t(source,key),extra);
        // Preparation is the only blocking progress view. The existing
        // shared chat-top-bar and mini-menu status owns the rest of the run.
        await closeProgress();
        await onBackground?.();
        checkBeforeSave();
        showProgress('Waiting for response', 'STMemoryBooks_SlothMiniWaiting');
        if(presentResult&&!previousDraft)retryInputs={binding:stringify(draftBinding),requestConfig,oneTimeRequest};
        const collection=await composeSingleSlothCollection({nexus:originalBooks.nexus,memory:originalBooks.memory,
            messages:currentChunk,profile,settings,initial,characterContext,partialSource,signal,
            reviewSummaries,reviewProfile,verifyOrigin:checkBeforeSave,rawDraft,onRequestMetric,oneTimeRequest,recoveryRetry,
            onPhase:(source,key)=>showProgress(source,key),
            manualApproval,
            evidencePolicyVersion:6,
            legacyNpcEdits:typeof rawDraft==='string'&&!activeDraft?.nexusEditContract,
            lockedScenes:partialReplay?.lockedScenes??[],committedEdits:partialReplay?.committedEdits??[],
            onDraft:async raw=>{
                activeDraft=await rememberPaidSlothDraft(ref,draftBinding,raw,{
                    ...(partialReplay?{partial:partialReplay,originalRaw:previousDraft.originalRaw??previousDraft.raw}:{}),
                    evidencePolicyVersion:6,nexusEditContract:'core-continuity-lt'},recoveryBaseline);
                requireDurableSlothDraft(ref,activeDraft);
            }});
        checkBeforeSave();
        const {plan,scenes,edits,skippedNexusEdits,reviewFailed,skippedScenes}=collection;
        // Quality skips are informational; actual damaged responses and failed
        // commits/receipts still retain the recovery path.
        const needsRecovery=Boolean(collection.recoveryUncertain);
        const qualityPending=!needsRecovery&&Boolean(skippedScenes||skippedNexusEdits);
        const recoveryIssues=collection.pendingDraft?.recoveryIssues??[];
        Object.assign(runMetric.counts,{sceneProposed:collection.collectionProposals?.scenes??null,nexusProposed:collection.collectionProposals?.nexusEdits??null,sceneAccepted:scenes.length,nexusAccepted:edits.length,sceneHeld:skippedScenes,nexusHeld:skippedNexusEdits,pendingMessages:collection.pendingRanges?.reduce((n,[start,end])=>n+end-start+1,0)??null,sideSaved:0});
        const {hideAfter,keepRecent}=confirmedHide??collectionHide();
        const approval={hideRanges:hideAfter?getSlothHideRanges(scenes,chat,keepRecent):[],keepRecent};
        const coverageSummary = () => {
            const stored = scenes.flatMap(scene => scene.collectedRanges ?? scene.segments).sort(([a],[b]) => a-b);
            const covered = [], remaining = [];
            let i=0;
            for(const {id} of source){
                while(i<stored.length&&stored[i][1]<id)i++;
                (i<stored.length&&stored[i][0]<=id?covered:remaining).push(id);
            }
            const inChunk=new Set(currentChunk.map(message=>message.id));
            return {savedRanges:slothSourceRanges(covered),remainingRanges:slothSourceRanges(remaining),remainingCount:remaining.length,
                remainingInRange:remaining.filter(id=>inChunk.has(id)).length};
        };
        const approvedSidePresets=automatic?[]:getRunnableSlothSidePresets(settings,ref).filter(preset=>!preset.trackerInterval);
        showProgress('Validating','STMemoryBooks_SlothValidating');
        const showSkipped=()=>{
            if (presentResult||automatic&&!needsRecovery) return;
            if (skippedScenes) toastr.info(t('{{count}} planned memories were incomplete and were skipped.',
                'STMemoryBooks_SlothCollectionSkippedScenes').replace('{{count}}',String(skippedScenes)),'STMemoryBooks');
            if (skippedNexusEdits) toastr.info(t('Skipped {{count}} Nexus changes that could not be verified.',
                'STMemoryBooks_SlothCollectionSkippedNexus').replace('{{count}}',String(skippedNexusEdits)),'STMemoryBooks');
            if (reviewFailed) toastr.warning(t('Summary review failed. The original drafts were kept.',
                'STMemoryBooks_SlothSummaryReviewFailed'),'STMemoryBooks');
            if (needsRecovery) toastr.warning(t('The received response was retained. Valid memories are saved independently; unverified source stays available.',
                'STMemoryBooks_SlothPaidDraftRetained'),'STMemoryBooks');
        };
        if(!scenes.length&&!edits.length){
            if (!needsRecovery&&!qualityPending) await forgetPaidSlothDraft(ref,activeDraft);
            else if(activeDraft&&(qualityPending||collection.pendingDraft?.recoveryIssues?.length)){
                // Even an entirely rejected response keeps its immutable paid
                // original and an editable draft with the local failure reasons.
                activeDraft=await rememberPaidSlothDraft(ref,draftBinding,JSON.stringify(collection.pendingDraft,null,2),{
                    ...(activeDraft.partial?{partial:activeDraft.partial}:{}),
                    ...(qualityPending?{optionalReview:true}:{}),
                    originalRaw:activeDraft.originalRaw??activeDraft.raw,
                    evidencePolicyVersion:6,
                    ...(activeDraft.nexusEditContract?{nexusEditContract:activeDraft.nexusEditContract}:{})},
                    slothRecoveryStore.revisionFor(key,activeDraft));
            }
            showSkipped();
            if (!automatic&&!presentResult) toastr.info(t('There are no completed events or Nexus changes to save.',
                'STMemoryBooks_SlothNoCompleted'),'STMemoryBooks');
            runMetric.status=needsRecovery?'held':'empty';
            if(presentResult)completion={status:runMetric.status,recovery:needsRecovery,pendingReview:qualityPending&&!!activeDraft,skippedScenes,skippedNexusEdits,recoveryIssues,...coverageSummary(),
                message:needsRecovery?null:t('There are no completed events or Nexus changes to save.','STMemoryBooks_SlothNoCompleted')};
            Object.assign(runMetric.counts,{sceneCreated:0,sceneReused:0,nexusCreated:0,nexusUpdated:0,nexusEditsSaved:0});
            runMetric.recoveryVerified=needsRecovery?!!activeDraft&&!slothPaidDrafts.has(key):null;
            await settleSlothAutoAttempt(attemptedRef,attemptedAuto,needsRecovery?'recovery':'checked');
            return {saved:false,reason:'no-complete-events-or-deltas'};
        }

        const states=[];
        let savedEntries=[],nexusChanges=[],reusedScenes=0;
        if(scenes.length||initial) {
            const memoryStage=scenes.length?stageMemoryScenes(originalBooks.memory,scenes,
                book=>createWorldInfoEntry(roleNames.memory,book),{
                    chatId:String(ref.fileName||''),
                    olderMode:settings.moduleSettings?.nexusOlderSceneMode==='keyword'?'keyword':'vector',
                }):null;
            const staged=memoryStage?.staged??structuredClone(originalBooks.memory);
            if(memoryStage){
                savedEntries=memoryStage.writes.filter(write=>!write.reused).map(({uid})=>staged.entries[uid]);
                reusedScenes=memoryStage.writes.filter(write=>write.reused).length;
            }
            states.push({name:roleNames.memory,original:originalBooks.memory,staged});
        }
        if(edits.length||initial) {
            const nexusStage=stageNexusEdits(originalBooks.nexus,edits,
                book=>createWorldInfoEntry(roleNames.nexus,book),nexusOptions);
            nexusChanges=nexusStage.changes;
            states.push({name:roleNames.nexus,original:originalBooks.nexus,staged:nexusStage.staged});
        }
        if(initial){
            for(const state of states){
                const other=state.name===roleNames.nexus?'memory':'nexus';
                state.staged.extensions={stmbNexusSetup:{version:1,avatar:ref.avatarUrl,
                    role:other==='memory'?'nexus':'memory',pairedBook:roleNames[other]}};
            }
        }
        await verifyDurableSlothDraft(ref,activeDraft);
        await readReviewedChat(ref,sourceIds,fingerprint,{...fingerprintOptions,requireCurrentChat:true,verifyStored: stored => {
            const storedCoverage=getSlothLegacyCoverage(stored[0].chat_metadata.STMemoryBooks,getStmbChatKey(ref),roleNames);
            if (stringify(storedCoverage) !== stringify(reviewed)) throw new Error(t('The reviewed ranges changed during collection.','STMemoryBooks_Runtime_TheReviewedRangesChangedDuringCollection'));
            assertSlothLegacyCoverage(reviewed,stored.slice(1));
            if(!range&&stringify(stored[0].chat_metadata.STMemoryBooks?.slothManualBoundary??null)!==stringify(originalBoundary))throw slothWriteConflict();
        }});
        signal?.throwIfAborted();
        let undoHistory=null;
        if(scenes.length&&!initial&&!partialReplay&&!needsRecovery){
            // Manual undo is available independently of automatic deletion rollback.
            // Unchanged role books also bind the inverse to the whole story.
            const currentMarkers=getSceneMarkers();
            const priorReceipt=currentMarkers.slothCollection;
            if(!priorReceipt||(priorReceipt.chatKey===key&&stringify(priorReceipt.books)===stringify({nexus:roleNames.nexus,memory:roleNames.memory}))){
                const id=globalThis.crypto?.randomUUID?.()||'undo-'+Date.now()+'-'+Math.random().toString(36).slice(2);
                const roles={nexus:roleNames.nexus,memory:roleNames.memory};
                const undoStates=['nexus','memory'].map(role=>states.find(state=>state.name===roles[role])||
                    {name:roles[role],original:originalBooks[role],staged:originalBooks[role]});
                // Optional history failure must not discard a valid paid collection.
                try {
                    const journal=createSlothUndoJournal({id,chatKey:key,roles,states:undoStates,chat,
                        sourceIds:currentChunk.map(m=>m.id),markers:currentMarkers,chatIds:[ref.fileName,ref.chatId],
                        hideRanges:approval.hideRanges},sha256);
                    const handle=await readUndoHistory(ref);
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
        const commitOptions={
            loadFresh:loadServerWorld,save:(name,book)=>saveWorldInfo(name,book,true),
            verifyBeforeWrite:assertReviewedCache,
            resetCache:(name,original)=>worldInfoCache.set(name,structuredClone(original)),
            verifyOrigin:checkOrigin,
        };
        commitStarted=true;
        const outcome=initial?await saveInitialNexusCollection(states,{ref,roleNames,checkOrigin,settings}):
            states.length===1?await commitSlothNexusMigration(states[0],{
                ...commitOptions,operation:scenes.length?'Memory Scene save':'Nexus current-state update',
                withLock:(name,task)=>withStmbWriteLane({type:'lorebook',name},task),
            }):await commitSlothBooks(states,{...commitOptions,withLocks:withBothWriteLanes});
        commitStarted=false;
        const newNexus=new Set(nexusChanges.filter(change=>change.action==='create').map(change=>change.uid));
        const updatedNexus=new Set(nexusChanges.filter(change=>change.action!=='create'&&!newNexus.has(change.uid)).map(change=>change.uid));
        Object.assign(runMetric.counts,{sceneCreated:savedEntries.length,sceneReused:reusedScenes,nexusCreated:newNexus.size,nexusUpdated:updatedNexus.size,nexusEditsSaved:nexusChanges.length});
        runMetric.status='partial'; // verified writes; receipt/remaining stages not yet finished
        if(presentResult)completion={status:'partial',scenes:savedEntries,reused:reusedScenes,nexusChanges,hideAfter,skippedScenes,skippedNexusEdits,recoveryIssues,
            hiddenMessages:hideAfter?null:0,recovery:needsRecovery,...coverageSummary()};

        // Only the successful, read-back-verified write is allowed to advance
        // a partial replay's trusted baseline. Keep the original paid text too.
        const persistPartial=async(optionalReview=false)=>{
            if (!activeDraft) return false;
            const after=role=>states.find(state=>state.name===roleNames[role])?.staged??originalBooks[role];
            const partial={version:1,sourceLength:partialReplay?.sourceLength??chat.length,sourceIds:[...sourceIds],chunkIds:currentChunk.map(message=>message.id),
                partialSource,books:[digestSlothSnapshot(after('nexus')),digestSlothSnapshot(after('memory'))],
                lockedScenes:scenes,committedEdits:collection.committedEdits??[]};
            activeDraft=await rememberPaidSlothDraft(ref,draftBinding,JSON.stringify(collection.pendingDraft,null,2),
                {partial,...(optionalReview?{optionalReview:true}:{}),originalRaw:activeDraft.originalRaw??activeDraft.raw,
                    evidencePolicyVersion:6,
                    ...(activeDraft.nexusEditContract?{nexusEditContract:activeDraft.nexusEditContract}:{})},
                slothRecoveryStore.revisionFor(key,activeDraft));
            return !slothPaidDrafts.has(key);
        };
        let recoveryVerified=!needsRecovery||await persistPartial();
        let receiptVerified=false;
        if(scenes.length||edits.length){
            try {
                await updateCollectedLedger(prior,scenes,ref,roleNames,sourceIds,fingerprint,autoWindow,fingerprintOptions,edits.length?currentChunk.at(-1)?.id:undefined,undoHistory?.journal?.id);
                receiptVerified=true;
                if (!automatic || autoWindow) invalidateSlothAutomaticProgress();
            } catch (error) {
                console.warn('🦥 STMemoryBooks', 'Memory Books saved, but the chat receipt could not be verified.',error);
            }
        }
        if(!needsRecovery&&(scenes.length||edits.length)&&!receiptVerified) recoveryVerified=await persistPartial();
        if(qualityPending&&receiptVerified) recoveryVerified=await persistPartial(true);
        const hideRanges = approval.hideRanges.length ? getSlothHideRanges(scenes,chat,approval.keepRecent) : [];
        let hiddenMessages=0;
        if (hideRanges.length) {
            try {
                if (!recoveryVerified) throw new Error(t('The partial recovery file could not be verified.','STMemoryBooks_Runtime_ThePartialRecoveryFileCouldNotBeVerified'));
                if (!receiptVerified) throw new Error(t('The stored collection receipt could not be verified.','STMemoryBooks_Runtime_TheStoredCollectionReceiptCouldNotBeVerified'));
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
                console.warn('🦥 STMemoryBooks', 'Memory saved; Sloth Hide stopped.',error);
                toastr.warning(t('The memories are saved. Check which messages were hidden before trying again.',
                    'STMemoryBooks_SlothHideInterrupted'),'STMemoryBooks');
            }
        }
        for(const {name} of states){
            try{await Promise.resolve(reloadEditor(name));}
            catch(error){console.warn('🦥 STMemoryBooks', 'Memory Books editor refresh failed.',error);}
        }
        if (!needsRecovery&&!qualityPending&&receiptVerified) await forgetPaidSlothDraft(ref,activeDraft);
        await settleSlothAutoAttempt(attemptedRef,attemptedAuto,needsRecovery||scenes.length&&!receiptVerified?'recovery':'saved');
        const message=scenes.length&&edits.length
            ?t('Memory saved and Nexus updated.','STMemoryBooks_SlothCollectionSavedBoth')
            :scenes.length?t('Completed events saved to Memory.','STMemoryBooks_SlothSceneOnlySaved')
                :t('Nexus updated.','STMemoryBooks_SlothNexusOnlySaved');
        if(!automatic&&!presentResult){
            const usage=collection.inputTokens===null?'':' · '+t(collection.inputTokensExact?'Input: {{count}} tokens':'Input: ~{{count}} tokens',
                collection.inputTokensExact?'STMemoryBooks_SlothInputTokens':'STMemoryBooks_SlothInputEstimate')
                .replace('{{count}}',Number(collection.inputTokens).toLocaleString());
            const hidden=hiddenMessages===null?'':' · '+t('Hidden: {{count}} messages','STMemoryBooks_SlothCollectionHiddenCount')
                .replace('{{count}}',String(hiddenMessages));
            toastr.success(message+hidden+usage,'STMemoryBooks');
        }
        showSkipped();
        runMetric.receiptVerified=scenes.length?receiptVerified:null;
        runMetric.recoveryVerified=needsRecovery||scenes.length&&!receiptVerified?recoveryVerified:null;
        let sidePromptsSaved=0,sideFailed=false;
        if (savedEntries.length && approvedSidePresets.length) {
            await closeProgress();
            try {
                assertSlothBookRoles(ref, roleNames);
                const ids=[...new Set(scenes.flatMap(scene=>scene.messageIds))].sort((a,b)=>a-b);
                const options={allowHidden:true};
                const reviewed=fingerprintSlothChat(chat,ids,options);
                const verifyOrigin=()=>{signal?.throwIfAborted();assertOrigin(ref,roleNames,ids,reviewed,options);};
                const verifySource=async()=>{
                    await readReviewedChat(ref,ids,reviewed,options);
                    const stored=await loadServerWorld(roleNames.memory);
                    if(savedEntries.some(entry=>stringify(stored.entries[entry.uid])!==stringify(entry))) {
                        throw new Error(t('A saved Scene changed during Side Prompt review.','STMemoryBooks_Runtime_ASavedSceneChangedDuringSidePromptReview'));
                    }
                };
                showProgress('Writing Side Prompts','STMemoryBooks_SlothSideProgress');
                const side=await runReviewedSlothSidePrompts({ref,roles:roleNames,profile,signal,verifyOrigin,verifySource,
                    presets:approvedSidePresets,onRequestMetric,onProgress:(message,extra)=>reportProgress(message,{...extra,saving:true}),onSaved:count=>{runMetric.counts.sideSaved=count;},onSaveFailure:()=>{sideFailed=true;},
                    onBeforeWrite:undoHistory?async(state,destination)=>{
                        if(!undoHistory||undoHistory.journal.phase!=='prepared')return;
                        try {
                            const next=destination.isNew||destination.autoLink?{...undoHistory.journal,phase:'invalid'}:
                                appendSlothUndoBook(undoHistory.journal,state,sha256);
                            await writeUndoHistory(undoHistory,next);
                        } catch(error) {
                            // A prepared journal cannot authorize undo.
                            console.warn('🦥 STMemoryBooks','Side Prompt will be saved without optional undo history.',error);
                            undoHistory=null;
                        }
                    }:null,
                    source:{ids,entry:{content:savedEntries.map(entry=>entry.content).join('\n\n')}}});
                sidePromptsSaved=side.count??0;
                runMetric.counts.sideSaved=sidePromptsSaved;
                sideFailed ||= !!side.failed?.length;
            } catch (error) {
                sideFailed=true;
                console.warn('🦥 STMemoryBooks', 'Memories saved; Side Prompts stopped.',error);
                if(!signal?.aborted) toastr.warning(t('Memory is saved. Run Side Prompts again from a saved scene.',
                    'STMemoryBooks_SlothSideAfterFailure'),'STMemoryBooks');
            }
        }
        if(undoHistory?.journal.phase==='prepared'&&receiptVerified&&!needsRecovery&&!sideFailed&&!reviewFailed&&hiddenMessages!==null){
            try{
                assertSlothBookRoles(ref,roleNames);
                const fresh=new Map();
                for(const book of undoHistory.journal.books)fresh.set(book.name,await loadServerWorld(book.name));
                const stored=await readCurrentSlothChatForWrite(ref);
                const ready=readySlothUndoJournal(undoHistory.journal,stored[0].chat_metadata.STMemoryBooks?.slothCollection,sha256);
                validateSlothUndoOrigin(ready,{chatKey:key,roles:ready.roles,markers:getSceneMarkers(),chat},sha256);
                stageSlothUndoBooks(ready,fresh,sha256); // Verify all final digests without writing.
                await writeUndoHistory(undoHistory,ready);
                if(completion)completion.undoId=ready.id;
            }catch(error){console.warn('🦥 STMemoryBooks','Collection saved; undo history is not verified.',error);}
        }
        runMetric.status=needsRecovery||!receiptVerified||hiddenMessages===null||reviewFailed||sideFailed?'partial':collection.replayed?'recovered':'saved';
        if(completion)Object.assign(completion,{status:runMetric.status,hiddenMessages,
            hiddenRanges:hiddenMessages?hideRanges:[],
            recovery:needsRecovery||!receiptVerified||qualityPending&&!recoveryVerified,
            pendingReview:qualityPending&&receiptVerified&&recoveryVerified,message:!receiptVerified
                ?t('The stored collection receipt could not be verified.','STMemoryBooks_Runtime_TheStoredCollectionReceiptCouldNotBeVerified')
                :sideFailed?t('Memory is saved. Run Side Prompts again from a saved scene.','STMemoryBooks_SlothSideAfterFailure')
                :reviewFailed?t('Summary review failed. The original drafts were kept.','STMemoryBooks_SlothSummaryReviewFailed')
                :null});
        // Catch-up may advance only if this entire requested eligible source
        // was committed. The collector can split a range to fit its AI budget,
        // or retain unfinished Scenes; neither case is a completed chunk.
        const rangeCompleted=batch&&receiptVerified&&!needsRecovery&&!reviewFailed&&!sideFailed&&hiddenMessages!==null&&
            liveSource.every(({id})=>scenes.some(event=>(event.collectedRanges??event.segments).some(([start,end])=>id>=start&&id<=end)));
        return {saved:true,scenes:scenes.length,nexusEdits:edits.length,skippedScenes,skippedNexusEdits,
            receiptVerified,recoveryVerified,sidePromptsSaved,hiddenMessages,inputTokens:collection.inputTokens,inputTokensExact:collection.inputTokensExact,result:outcome,
            ...(batch?{rangeCompleted}:{})};
    }catch(error){
        if(runMetric){
            if(commitStarted)runMetric.status='uncertain'; // no verified save count after an interrupted transaction
            else if(runMetric.status!=='partial')runMetric.status=error?.code==='STMB_SLOTH_INPUT_BUDGET'?'blocked':signal?.aborted?'cancelled':activeDraft?'held':'failed';
            if(activeDraft)runMetric.recoveryVerified=!slothPaidDrafts.has(activeDraft.binding.chatKey);
        }
        await settleSlothAutoAttempt(attemptedRef,attemptedAuto,activeDraft?'recovery':'failed');
        if(presentResult&&runMetric&&progressChatKey===getStmbChatKey()){
            completion??={status:runMetric.status,recovery:!!activeDraft,canRetry:runMetric.status==='failed'&&!!retryInputs,
                message:signal?.aborted?t('Memory collection canceled.','STMemoryBooks_SlothCollectionCanceled'):
                    runMetric.status==='uncertain'?t('The stored collection receipt could not be verified.','STMemoryBooks_Runtime_TheStoredCollectionReceiptCouldNotBeVerified'):
                    formatSlothException(error)};
            reportedFailure={error};
            return {saved:false,result:completion};
        }
        if(activeDraft&&!signal?.aborted&&!presentResult) toastr.warning(t('The received AI response was retained. Press collect again to review or reuse it without another AI request.',
            'STMemoryBooks_SlothPaidDraftFailed'),'STMemoryBooks');
        throw error;
    }finally{
        if(runMetric)recordSlothCollectionRun(runMetric);
        if (progressChatKey) setSlothCollectionProgress(progressChatKey, '');
        let resultWasShown=false, resultAction;
        try {
            await closeProgress();
            if(completion&&progressChatKey===getStmbChatKey()){
                const displayed={...completion,elapsed:Date.now()-collectionStartedAt,recoveryActionAvailable:!signal?.aborted};
                if(['saved','recovered'].includes(displayed.status)||displayed.pendingReview)recentSlothCollectionResult={chatKey:progressChatKey,result:displayed};
                resultAction=await showSlothCollectionResult(displayed);
                resultWasShown=true;
            }
        } catch(error) {
            console.warn('🦥 STMemoryBooks','Could not display the collection result.',error);
        } finally {
            collectorBusy=false;
        }
        if(reportedFailure&&!resultWasShown)throw reportedFailure.error;
        if(resultAction&&progressChatKey===getStmbChatKey()){
            if(resultAction==='stats')await showSlothCollectionStats();
            if(resultAction==='undo')await runSlothUndoLatest({expectedId:completion.undoId});
            if(resultAction==='recover'&&!signal?.aborted)return await runNexusCollector({profileIndex,stConnectionProfileId,signal,onSaveStart,onCancel,onBackground,presentResult,recoveryOnly:true});
            if(resultAction==='retry'&&!signal?.aborted)return await runNexusCollector({profileIndex,stConnectionProfileId,signal,onSaveStart,onCancel,onBackground,range,presentResult,retry:retryInputs});
        }
    }
}

function isVisibleSceneMessage(id) {
    const message=chat[id];
    return !!message&&!message.is_system&&typeof message.mes==='string'&&!!message.mes.trim();
}

export async function runSlothSceneCompression({ profileIndex, stConnectionProfileId,signal,onSaveStart } = {}) {
    if (collectorBusy) throw new Error(t('A Sloth operation is already in progress.','STMemoryBooks_Runtime_ASlothOperationIsAlreadyInProgress'));
    collectorBusy = true;
    try {
        const settings = extension_settings.STMemoryBooks;
        const ref = structuredClone(getCurrentStmbChatRef());
        const roles = Object.fromEntries(['nexus','memory'].map(role=>[role,getNexusRoleResolutionForChatRef(role,ref,settings).name]));
        const verifyOrigin = () => {signal?.throwIfAborted();assertSlothBookRoles(ref,roles);};
        verifyOrigin();
        const original = await loadServerWorld(roles.memory);
        verifyOrigin();
        const candidates = Object.values(original.entries).filter(entry=>isCompletedSceneEntry(entry) && getCompressibleScene(entry)).reverse();
        if (!candidates.length) {
            toastr.info(t('There are no saved events long enough to shorten.','STMemoryBooks_SlothCompressEmpty'),'STMemoryBooks');
            return {saved:false};
        }
        const focusOptions = [
            ['voice',t('Distinctive dialogue and humor','STMemoryBooks_SlothCompressVoice')],
            ['relationships',t('Relationships and emotions','STMemoryBooks_SlothCompressRelationships')],
            ['recall',t('Objects, places and recall cues','STMemoryBooks_SlothCompressRecall')],
        ];
        const profile=collectionProfile(settings,profileIndex,stConnectionProfileId);
        if(!profile)throw new Error(t('Missing connection profile','STMemoryBooks_MissingConnectionProfile'));
        const title = html(t('Shorten an event','STMemoryBooks_SlothCompress'));
        const choice = new Popup(DOMPurify.sanitize(`<div class="stmb-sloth-review stmb-workshop-dialog stmb-sloth-form"><header class="stmb-workshop-heading"><i class="fa-solid fa-compress" aria-hidden="true"></i><h3>${title}</h3></header>
            <p class="stmb-workshop-note">${html(t('Choose what to keep and review the shorter memory.','STMemoryBooks_SlothCompressHelp'))}</p>
            <div class="stmb-workshop-selection-list">${candidates.map((entry,index)=>`<article class="stmb-workshop-selection" data-stmb-workshop-translation-group><label class="checkbox_label"><input type="radio" name="stmb-sloth-compress-source" value="${index}"><span data-stmb-workshop-translate>${html(entry.comment)}</span></label><p class="stmb-workshop-entry-meta">${html(workshopText('Characters','{{count}} characters').replace('{{count}}',getCompressibleScene(entry).scene.length))}</p><details><summary>${html(workshopText('OriginalText','Original text'))}</summary><pre data-stmb-workshop-translate>${html(entry.content)}</pre></details></article>`).join('')}</div>
            <label class="stmb-sloth-edit">${html(t('Length to keep','STMemoryBooks_SlothCompressAmount'))}
              <select id="stmb-sloth-compress-length" class="text_pole">${SLOTH_COMPRESSION_AMOUNTS.map(value=>`<option value="${value}" ${value===55?'selected':''}>${value}%</option>`).join('')}</select></label>
            <fieldset class="stmb-sloth-focus"><legend>${html(t('Give extra priority to','STMemoryBooks_SlothCompressFocus'))}</legend>
              ${focusOptions.map(([key,label])=>`<label class="checkbox_label"><input name="stmb-sloth-compress-focus" type="checkbox" value="${key}" checked> ${html(label)}</label>`).join('')}
            </fieldset>
            <label class="stmb-sloth-edit">${html(t('Details to keep (optional)','STMemoryBooks_SlothWorkshopCompressDetails'))}
              <textarea id="stmb-sloth-compress-details" class="text_pole" rows="2" maxlength="500"></textarea></label>
            ${renderWorkshopAI(profile)}</div>`), POPUP_TYPE.CONFIRM, '', {wide:true,allowVerticalScrolling:true,
            okButton:t('Make a shorter draft','STMemoryBooks_SlothCompressGenerate'),cancelButton:t('Cancel','STMemoryBooks_Cancel')});
        markStmbPopup(choice);
        const selected=()=>choice.dlg.querySelector('input[name="stmb-sloth-compress-source"]:checked');
        const refresh=()=>setSidePromptConfirmationAvailable(choice.dlg.querySelector('.popup-button-ok'),!!selected());
        choice.dlg.addEventListener('change',refresh);refresh();
        if (await showWorkshopPopup(choice,{ref,verifyOrigin,signal})!==POPUP_RESULT.AFFIRMATIVE||!selected()) return {saved:false};
        verifyOrigin();
        const entry = candidates[Number(selected().value)];
        const amount = Number(choice.dlg.querySelector('#stmb-sloth-compress-length').value);
        const focus = Array.from(choice.dlg.querySelectorAll('input[name="stmb-sloth-compress-focus"]:checked'),control=>control.value);
        const details=choice.dlg.querySelector('#stmb-sloth-compress-details').value;
        let next;
        try { next=await compressSlothScene({entry,amount,focus,details,profile,settings,verifyOrigin,signal}); }
        catch (cause) {
            if (!['STMB_SLOTH_COMPRESSION_FORMAT','STMB_SLOTH_COMPRESSION_VOICE','STMB_SLOTH_MALFORMED_JSON'].includes(cause.code)) throw cause;
            throw new Error(t('The draft did not meet the selected compression conditions. Try another length.','STMemoryBooks_SlothCompressInvalid'),{cause});
        }
        const compare = (label,text) => `<div><p>${html(label)}</p><pre data-stmb-workshop-translate>${html(text)}</pre></div>`;
        const originalParts=getCompressibleScene(entry);
        const kept = Math.round((next.content.length-originalParts.before.length-originalParts.after.length) * 100 / originalParts.scene.length);
        const amountLabel = t('Target {{target}}% · Draft {{actual}}%', 'STMemoryBooks_SlothCompressActual')
            .replace('{{target}}',amount).replace('{{actual}}',kept);
        const generatedBody=next.content.slice(originalParts.before.length,next.content.length-originalParts.after.length);
        let editField, editError, accepted=next;
        const review = new Popup(DOMPurify.sanitize(`<div class="stmb-sloth-review stmb-workshop-dialog stmb-sloth-long-review" data-stmb-workshop-translation-group><h3>${title}</h3><strong data-stmb-workshop-translate>${html(entry.comment)}</strong>
            <small>${html(amountLabel)}</small>
            <div class="stmb-sloth-comparison has-before">${compare(t('Before','STMemoryBooks_Regeneration_Before'),entry.content)}
            ${compare(t('After','STMemoryBooks_Regeneration_After'),next.content)}</div>
            <details class="stmb-sloth-detail"><summary>${html(t('Edit','STMemoryBooks_Edit'))}</summary>
            <textarea data-stmb-workshop-translate class="text_pole" data-stmb-compression-edit rows="5" aria-label="Scene">${html(generatedBody)}</textarea>
            <small data-stmb-compression-error role="alert" hidden></small></details></div>`), POPUP_TYPE.CONFIRM, '',
            {wide:true,allowVerticalScrolling:true,okButton:t('Save','STMemoryBooks_Save'),cancelButton:t('Cancel','STMemoryBooks_Cancel'),
                onClosing:({result})=>{
                    if(result!==POPUP_RESULT.AFFIRMATIVE)return true;
                    const scene=editField.value.trim();
                    if(scene===generatedBody.trim()){accepted=next;return true;}
                    try{accepted=stageSlothSceneCompression(entry,{scene},Math.floor(originalParts.scene.length*amount/100));}
                    catch{editError.hidden=false;editError.textContent=t('The draft did not meet the selected compression conditions. Try another length.',
                        'STMemoryBooks_SlothCompressInvalid');return false;}
                    return true;
                }});
        markStmbPopup(review);
        editField=review.dlg.querySelector('[data-stmb-compression-edit]');
        editError=review.dlg.querySelector('[data-stmb-compression-error]');
        editField.addEventListener('input',()=>{editError.hidden=true;});
        if (await showWorkshopPopup(review,{ref,verifyOrigin,signal})!==POPUP_RESULT.AFFIRMATIVE) return {saved:false};
        const staged = structuredClone(original);
        const key = Object.keys(original.entries).find(key=>original.entries[key]===entry);
        staged.entries[key]=accepted;
        await commitWorkshopBooks(ref,roles,'compress',[{name:roles.memory,original,staged}],{verifyOrigin,onSaveStart});
        await Promise.resolve(reloadEditor(roles.memory)).catch(error=>console.warn('🦥 STMemoryBooks', 'Sloth editor refresh failed.',error));
        toastr.success(t('The shortened event was saved.','STMemoryBooks_SlothCompressSaved'),'STMemoryBooks');
        return {saved:true};
    } finally {
        collectorBusy = false;
    }
}

const workshopText=(key,fallback)=>t(fallback,'STMemoryBooks_Workshop_'+key);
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
async function chooseWorkshopSearchMode({title,icon,question,profile,catalog,total,plan,options}){
    const available=plan.batches.length>0;
    const choice=(value,label,description,enabled,checked)=>'<label class="stmb-workshop-mode-choice">'+
        '<input type="radio" name="workshop-scan-mode" value="'+value+'" '+(enabled?'':'disabled ')+(checked?'checked':'')+'>'+
        '<span class="stmb-workshop-mode-body"><span class="stmb-workshop-mode-title">'+html(label)+'</span>'+
        '<span class="stmb-workshop-mode-description">'+html(description)+'</span></span></label>';
    const popup=workshopDialog(workshopHeader(title,icon)+'<p>'+html(question)+'</p>'+
        '<fieldset class="stmb-workshop-mode-choices" aria-label="'+html(question)+'">'+
        choice('auto',workshopText('Automatic','Automatic discovery'),available?workshopScopeText(plan.count,total,plan.batches.length):workshopText('AutoUnavailable','Automatic discovery is unavailable. Select a smaller scope manually.'),available,available)+
        choice('manual',workshopText('Manual','Select Scenes manually'),workshopText('ManualHelp','Choose the Scenes to send to the AI.'),true,!available)+'</fieldset>'+
        '<p>'+html(workshopText('SearchHelp','Only reviewed and approved changes are saved.'))+'</p>'+
        workshopExcerptNotice(plan)+workshopFooter(profile,workshopText('SearchDetails','AI receives saved Scene text from the selected scope. Different source chats are never merged together. Unverifiable, archived or protected records are excluded. Large inventories are compared in bounded batches; findings are suggestions, not a guarantee that every semantic issue was found.')),
        workshopText('Next','Next'));
    if(await showCollectionPopup(popup,options.signal)!==POPUP_RESULT.AFFIRMATIVE)return null;
    return popup.dlg.querySelector('input[name="workshop-scan-mode"]:checked')?.value??null;
}
async function chooseWorkshopScenes(catalog,{title,icon,profile,merge,options}){
    const countText=merge?workshopText('MergePick','Choose at least two related Scenes from the same source chat.'):workshopText('SplitPick','Choose the Scenes to analyze for splitting.');
    const rows=catalog.map((entry,index)=>'<article class="stmb-workshop-selection" data-stmb-workshop-translation-group>'+
        '<label class="checkbox_label"><input type="checkbox" data-workshop-pick="'+index+'"><span data-stmb-workshop-translate>'+html(entry.title)+'</span></label>'+
        '<p class="stmb-workshop-entry-meta">'+html(entry.chatId||'')+' · '+html(readableSegments(entry.ranges||[]))+'</p>'+
        '<details><summary>'+html(workshopText('OriginalText','Original text'))+'</summary><pre data-stmb-workshop-translate>'+html(entry.content)+'</pre></details></article>').join('');
    const popup=workshopDialog(workshopHeader(title,icon)+'<p>'+html(countText)+'</p><div class="stmb-workshop-selection-list">'+rows+'</div>'+
        '<p data-workshop-selection-note role="status"></p>'+workshopFooter(profile,workshopText('ManualDetails','Selection is read-only. The AI still checks whether the events are truly related or independent before proposing changes.')),
        workshopText('Analyze','Analyze'));
    const read=()=>[...popup.dlg.querySelectorAll('[data-workshop-pick]:checked')].map(el=>catalog[Number(el.dataset.workshopPick)]);
    const valid=()=>{const chosen=read();return merge?chosen.length>=2&&chosen.length<=16&&new Set(chosen.map(x=>x.chatId)).size===1&&JSON.stringify(chosen).length<=60000:chosen.length>0;};
    const update=()=>{setSidePromptConfirmationAvailable(popup.dlg.querySelector('.popup-button-ok'),valid());
        popup.dlg.querySelector('[data-workshop-selection-note]').textContent=workshopText('Selected','Selected: {{count}}').replace('{{count}}',read().length)+(merge&&!valid()?' · '+workshopText('MergeLimit','2–16 Scenes, same source chat, within the input limit'):'');};
    popup.dlg.addEventListener('change',update);update();
    if(await showWorkshopPopup(popup,options)!==POPUP_RESULT.AFFIRMATIVE||!valid())return null;
    return read();
}
async function runWorkshopScan(plan,options,scan){
    const results=[],failed=[];
    // Explicitly triggered, sequential requests. No recurring polling or timers.
    let done=0;
    for(const batch of plan.batches){
        options.signal?.throwIfAborted();options.verifyOrigin();
        setSlothCollectionProgress(getStmbChatKey(options.ref),workshopText('Scanning','Analyzing candidates…')+' '+(++done)+'/'+plan.batches.length,
            {kind:options.kind,completed:done-1,total:plan.batches.length});
        try{results.push(...await scan(batch));}
        catch(error){if(options.signal?.aborted)throw error;options.verifyOrigin();failed.push(batch.map(row=>row.uid));console.warn('Workshop batch not analyzed',error);}
    }
    options.verifyOrigin();
    return {results,failed};
}
function scanReport(plan,failed,total){
    const failedIds=new Set(failed.flat()),text=workshopText('ScanResult','Scope: {{count}} eligible of {{total}} Scenes · {{failed}} failed requests · {{excluded}} excluded Scenes')
        .replace('{{count}}',plan.count).replace('{{total}}',total).replace('{{failed}}',failed.length).replace('{{excluded}}',Math.max(0,total-plan.count));
    return '<p>'+html(text)+'</p>'+workshopExcerptNotice(plan)+(failedIds.size?'<p class="stmb-sloth-warning">'+html(workshopText('ScanPartial','Some requests failed; this is not a complete analysis. Try manual selection for those records.'))+'</p>':'');
}
async function showWorkshopEmpty(title,report,options){
    const popup=markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-workshop-compact"><h3>'+html(title)+'</h3>'+report+
        '<p>'+html(workshopText('NoCandidates','No sufficiently supported candidates were found in the analyzed records. Nothing was saved.'))+'</p></div>',POPUP_TYPE.TEXT,'',{allowVerticalScrolling:true}));
    await showCollectionPopup(popup,options.signal);
}
/** Select a suggested causal pair without changing any World Info or chat state. */
async function chooseSlothMergeCandidate(candidates,translationOptions,report='') {
    const descriptions=candidates.map((candidate,index)=>
        '<article class="stmb-workshop-selection" data-stmb-workshop-translation-group>'+
        '<label class="checkbox_label"><input type="radio" name="stmb-workshop-candidate" value="'+index+'"><span data-stmb-workshop-translate>'+html(candidate.titles.join(' + '))+'</span></label>'+
        '<p data-stmb-workshop-translate>'+html(candidate.reason)+'</p><details><summary>'+html(workshopText('Evidence','Evidence and original Scenes'))+'</summary><ul>'+
        candidate.evidence.map(line=>'<li data-stmb-workshop-translate>'+html(line)+'</li>').join('')+'</ul>'+
        candidate.plan.sourceEntries.map(entry=>'<h4 data-stmb-workshop-translate>'+html(entry.comment)+'</h4><pre data-stmb-workshop-translate>'+html(entry.content)+'</pre>').join('')+
        '</details><p class="stmb-workshop-entry-meta">'+html(readableSegments(candidate.plan.sourceRanges))+'</p></article>').join('');
    const popup=workshopDialog(workshopHeader(workshopText('MergeCandidates','Merge candidates'),'code-merge')+report+
        '<div class="stmb-workshop-selection-list">'+descriptions+'</div>',workshopText('ReviewCandidate','Review selected candidate'),{wide:true});
    const read=()=>popup.dlg.querySelector('input[name="stmb-workshop-candidate"]:checked');
    const update=()=>setSidePromptConfirmationAvailable(popup.dlg.querySelector('.popup-button-ok'),!!read());
    popup.dlg.addEventListener('change',update);update();
    return await showWorkshopPopup(popup,translationOptions)===POPUP_RESULT.AFFIRMATIVE&&read()?candidates[Number(read().value)]:null;
}

/** Human correction of AI's proposed combined prose, before any save or backup. */
async function reviewSlothMergeDraft(candidate,draft,translationOptions) {
    let edited={...draft};
    const body='<div class="stmb-sloth-review stmb-workshop-dialog stmb-sloth-long-review" data-stmb-workshop-translation-group><h3>'+
        html(t('Review combined Scene text','STMemoryBooks_SlothMergeDraft'))+
        '</h3><p data-stmb-workshop-translate>'+html(candidate.reason)+'</p><p>'+
        html(t('Check the actual causal connection, individual voices, knowledge boundaries and completed ending. You can edit the title or prose. The original records are not deleted.',
            'STMemoryBooks_SlothMergeDraftHelp'))+'</p>'+
        '<label><strong>'+html(t('Scene title','STMemoryBooks_SlothMergeTitle'))+'</strong>'+
        '<input data-stmb-workshop-translate class="text_pole" id="stmb-sloth-merge-title" value="'+html(draft.title)+'" /></label>'+
        '<label><strong>'+html(t('Combined Scene','STMemoryBooks_SlothMergeContent'))+'</strong>'+
        '<textarea data-stmb-workshop-translate class="text_pole" id="stmb-sloth-merge-content" rows="14">'+
        html(draft.content)+'</textarea></label></div>';
    const popup=new Popup(DOMPurify.sanitize(body),POPUP_TYPE.CONFIRM,'',{
        wide:true,large:true,allowVerticalScrolling:true,
        okButton:t('Review merge draft','STMemoryBooks_SlothMergeReviewDraft'),
        cancelButton:t('Cancel','STMemoryBooks_Cancel'),
    });
    markStmbPopup(popup);
    const showing=showWorkshopPopup(popup,translationOptions);
    popup.dlg?.querySelector('#stmb-sloth-merge-title')?.addEventListener('input',event=>{
        edited.title=event.target.value.trim();
    });
    popup.dlg?.querySelector('#stmb-sloth-merge-content')?.addEventListener('input',event=>{
        edited.content=event.target.value;
    });
    return await showing===POPUP_RESULT.AFFIRMATIVE?edited:null;
}

async function approveSlothSceneMerge({name,original,staged,candidate,ref,translationCache,verifyOrigin,signal}) {
    const snapshots=staged.originalSnapshots.map(entry=>
        '<details class="stmb-sloth-detail" data-stmb-workshop-translation-group><summary><span data-stmb-workshop-translate>'+html(entry.comment)+'</span></summary>'+
        '<pre data-stmb-workshop-translate>'+html(entry.content)+'</pre></details>').join('');
    const merged=Object.values(staged.proposedMemory.entries).find(e=>e.uid===staged.plan.survivorUid);
    const body=workshopHeader(workshopText('MergeReview','Review Scene merge'),'code-merge')+
        '<p>'+html(workshopText('ArchiveHelp','Original records are preserved in the archive and Workshop history. Chat messages are not changed.'))+'</p>'+
        '<h4>'+html(t('Original Scenes','STMemoryBooks_SlothMergeOriginals'))+'</h4>'+snapshots+
        '<section data-stmb-workshop-translation-group><h4 data-stmb-workshop-translate>'+html(merged.comment)+'</h4><pre data-stmb-workshop-translate>'+html(merged.content)+'</pre></section>';
    const popup=workshopDialog(body,t('Save','STMemoryBooks_Save'),{wide:true});
    return await showWorkshopPopup(popup,{ref,verifyOrigin,translationCache,signal})===POPUP_RESULT.AFFIRMATIVE;
}

/** Explicit, three-review operation on one Memory book, never an automatic repair. */
export async function runNexusSceneMerge({profileIndex, stConnectionProfileId,signal,onSaveStart}={}) {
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
        const translationOptions={ref,translationCache,signal,kind:'merge',verifyOrigin:()=>{signal?.throwIfAborted();assertSlothBookRoles(ref,names);if(getSlothSourceConflict(getSceneMarkers(),getStmbChatKey(ref)))throw slothWriteConflict();}};
        const original=await loadServerWorld(names.memory);
        assertSlothBookRoles(ref,names);
        const profile=collectionProfile(settings, profileIndex, stConnectionProfileId);
        if(!profile)throw new Error(t('Choose an AI profile before reviewing Scene merges.','STMemoryBooks_Runtime_ChooseAnAIProfileBeforeReviewingSceneMerges'));
        // All stable origins in the linked Memory, grouped by exact source chat.
        const chatIds=[...new Set(Object.values(original.entries).map(e=>e.STMB_chatId).filter(id=>typeof id==='string'&&id.trim()))];
        const catalog=chatIds.length?buildNexusSceneMergeCatalog(original,chatIds,{maxChars:Infinity}):[];
        const total=readSlothWorkshopScenes(original)?.total??0;
        if(catalog.length<2){await showWorkshopEmpty(workshopText('MergeCandidates','Merge candidates'),workshopScopeNotice(catalog.length,total,0),translationOptions);return {saved:false};}
        let plan;
        try{plan=workshopSceneBatches(catalog,{merge:true});}catch{plan={batches:[],count:0,skipped:catalog.map(x=>x.uid)};}
        const title=t('Merge Scenes','STMemoryBooks_SlothMergeButton'),icon='code-merge';
        const mode=await chooseWorkshopSearchMode({title,icon,question:workshopText('MergeQuestion','Find Scenes that describe one causal incident?'),profile,catalog,total,plan,options:translationOptions});
        if(!mode)return {saved:false};
        if(mode==='manual'){
            const selected=await chooseWorkshopScenes(catalog,{title,icon,profile,merge:true,options:translationOptions});
            if(!selected)return {saved:false};
            plan={batches:[selected],count:selected.length,skipped:catalog.filter(x=>!selected.includes(x)).map(x=>x.uid)};
        }
        translationOptions.verifyOrigin();
        assertReviewedCache(names.memory,original);
        if(canonicalSlothWriteSnapshot(await loadServerWorld(names.memory))!==canonicalSlothWriteSnapshot(original))throw slothWriteConflict();
        phase='scan';
        const {results,failed}=await runWorkshopScan(plan,translationOptions,batch=>suggestSlothSceneMerges({
            memory:original,chatIds,profile,settings,signal,verifyOrigin:translationOptions.verifyOrigin,selectedUids:batch.map(x=>x.uid),
            excerptLimit:batch.find(row=>row.excerpt===true)?.excerptLimit??null,
        }));
        const candidates=[...new Map(results.map(c=>[c.sourceUids.join(':'),c])).values()];
        const report=scanReport(plan,failed,total);
        if(!candidates.length){await showWorkshopEmpty(workshopText('MergeCandidates','Merge candidates'),report,translationOptions);return {saved:false,reason:'no-candidates'};}
        const candidate=await chooseSlothMergeCandidate(candidates,translationOptions,report);
        if(!candidate)return {saved:false,reason:'pair-cancelled'};
        assertSlothBookRoles(ref,names);
        phase='draft';
        const drafted=await composeSlothMergedScene({candidate,profile,settings,signal});
        assertSlothBookRoles(ref,names);
        const edited=await reviewSlothMergeDraft(candidate,drafted,translationOptions);
        if(!edited)return {saved:false,reason:'draft-cancelled'};
        assertSlothBookRoles(ref,names);
        phase='review';
        const staged=stageNexusSceneMerge(original,{
            sourceUids:candidate.sourceUids,title:edited.title,
            content:edited.content,keywords:edited.keywords,
            sameCausalIncident:true,
            olderMode:settings.moduleSettings?.nexusOlderSceneMode==='keyword'?'keyword':'vector',
        });
        const accepted=await approveSlothSceneMerge({
            name:names.memory,original,staged,candidate,...translationOptions,
        });
        if(!accepted)return {saved:false,reason:'save-cancelled'};
        assertSlothBookRoles(ref,names);
        phase='save';
        const result=await commitWorkshopBooks(ref,names,'merge',[{name:names.memory,original,staged:staged.proposedMemory}],{
            verifyOrigin:translationOptions.verifyOrigin,onSaveStart,
        });
        try {await Promise.resolve(reloadEditor(names.memory));}
        catch(error){console.warn('🦥 STMemoryBooks', 'Sloth Memory Scene merge editor refresh failed',error);}
        toastr.success(t('Reviewed Scene merge saved in Memory. The original is archived; no chat messages were hidden.',
            'STMemoryBooks_SlothMergeSaved'),'🦥 STMemoryBooks');
        return {saved:true,sourceUids:staged.plan.sourceUids,result};
    }catch(error){
        console.error('Sloth Scene merge failed at '+phase,error);
        const reason=String(error?.message||error);
        let message;
        if(phase==='save')message=t('Scene merge save failed. Check the original book and recovery details before retrying.','STMemoryBooks_SlothWorkshopMergeSave');
        else if(error?.code==='STMB_SLOTH_MALFORMED_JSON')message=t('The model returned invalid or incomplete JSON. No records were changed.','STMemoryBooks_SlothWorkshopMergeJSON');
        else if(/source ranges|source messages|source chat|source boundaries|chat\/AU/i.test(reason))message=t('Scene source ranges or chat identity could not be verified. Review the original ranges first.','STMemoryBooks_SlothWorkshopMergeSource');
        else if(/too large|exceed.*context/i.test(reason))message=t('The selected Scene texts exceed the safe request size. Select fewer Scenes.','STMemoryBooks_SlothWorkshopMergeScope');
        else if(/incomplete|duplicate UID|archive|STLO|references|sequence|disabled Scene/i.test(reason))message=t('Scene structure or protected references prevent a safe merge. Inspect the existing records first.','STMemoryBooks_SlothWorkshopMergeStructure');
        else if(phase==='scan'||phase==='draft')message=t('Scene merge analysis failed. Check the model response and connection profile; no records were changed.','STMemoryBooks_SlothWorkshopMergeAnalysis');
        else message=t('Scene merge could not proceed. Check the connected books and current chat.','STMemoryBooks_SlothWorkshopMergePrepare');
        throw new Error(message,{cause:error});
    }finally {
        if(progressKey)setSlothCollectionProgress(progressKey, '');translationCache.clear();collectorBusy=false;
    }
}


async function chooseWorkshopSplitCandidate(candidates,catalog,report,options){
    const lookup=new Map(catalog.map(x=>[x.uid,x]));
    const popup=workshopDialog(workshopHeader(workshopText('SplitCandidates','Split candidates'),'code-branch')+report+
        '<div class="stmb-workshop-selection-list">'+candidates.map((c,index)=>{const entry=lookup.get(c.uid);return '<article class="stmb-workshop-selection" data-stmb-workshop-translation-group>'+
            '<label class="checkbox_label"><input type="radio" name="stmb-workshop-candidate" value="'+index+'"><span data-stmb-workshop-translate>'+html(entry.title)+'</span></label>'+
            '<p data-stmb-workshop-translate>'+html(c.reason)+'</p><ul>'+c.events.map(e=>'<li data-stmb-workshop-translate>'+html(e)+'</li>').join('')+'</ul>'+
            '<details><summary>'+html(workshopText('OriginalText','Original text'))+'</summary><pre data-stmb-workshop-translate>'+html(entry.content)+'</pre></details></article>';}).join('')+'</div>',
        workshopText('ReviewCandidate','Review selected candidate'),{wide:true});
    const read=()=>popup.dlg.querySelector('input[name="stmb-workshop-candidate"]:checked');
    const update=()=>setSidePromptConfirmationAvailable(popup.dlg.querySelector('.popup-button-ok'),!!read());
    popup.dlg.addEventListener('change',update);update();
    return await showWorkshopPopup(popup,options)===POPUP_RESULT.AFFIRMATIVE&&read()?candidates[Number(read().value)]:null;
}

async function workshopSplitSource(ref,origin){
    if(origin===String(ref.fileName)||origin===String(ref.chatId||'')){
        const stored=await readStoredSlothChat(ref);
        if(getSlothSourceConflict(stored[0].chat_metadata.STMemoryBooks,getStmbChatKey(ref)))throw Error('Source chat has unresolved range changes.');
        return {sourceRef:ref,messages:stored.slice(1),current:true};
    }
    if(typeof origin!=='string'||!origin.trim()||/[\\/]/u.test(origin))throw Error('Invalid source chat identity.');
    const sourceRef={...ref,fileName:origin,chatId:origin};
    const stored=await readStoredSlothChat(sourceRef);
    if(getSlothSourceConflict(stored[0].chat_metadata.STMemoryBooks,getStmbChatKey(sourceRef)))throw Error('Source chat has unresolved range changes.');
    return {sourceRef,messages:stored.slice(1),current:false};
}

/** Explicit split, limited to verified visible messages and completion order. */
export async function runNexusSceneSplit({profileIndex, stConnectionProfileId,signal,onSaveStart}={}) {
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
        const original=await loadServerWorld(names.memory);
        assertSlothBookRoles(ref,names);
        const chatIds=[...new Set(Object.values(original.entries).map(e=>e.STMB_chatId).filter(id=>typeof id==='string'&&id.trim()))];
        const total=readSlothWorkshopScenes(original)?.total??0;
        const catalog=[];
        // Verify structural eligibility locally; load original chat only for the selected result.
        for(const entry of Object.values(original.entries)){
            if(!chatIds.includes(entry.STMB_chatId)||entry.disable||!isCompletedSceneEntry(entry))continue;
            try{const plan=inspectNexusSceneSplit(original,[entry.STMB_chatId],entry.uid);
                catalog.push({uid:entry.uid,title:entry.comment,content:entry.content,chatId:entry.STMB_chatId,ranges:plan.sourceRanges});
            }catch{}
        }
        const profile=collectionProfile(settings,profileIndex,stConnectionProfileId);
        if(!profile)throw new Error(t('Choose an AI profile before reviewing a Scene split.','STMemoryBooks_Runtime_ChooseAnAIProfileBeforeReviewingASceneSplit'));
        const options={ref,signal,translationCache,kind:'split',verifyOrigin:()=>{signal?.throwIfAborted();assertSlothBookRoles(ref,names);if(getSlothSourceConflict(getSceneMarkers(),getStmbChatKey(ref)))throw slothWriteConflict();}};
        if(!catalog.length){await showWorkshopEmpty(workshopText('SplitCandidates','Split candidates'),workshopScopeNotice(0,total,0),options);return {saved:false};}
        const title=t('Split a Scene','STMemoryBooks_SlothSplitButton'),icon='code-branch';
        let scanPlan;try{scanPlan=workshopSceneBatches(catalog);}catch{scanPlan={batches:[],count:0,skipped:catalog.map(e=>e.uid)};}
        const mode=await chooseWorkshopSearchMode({title,icon,question:workshopText('SplitQuestion','Find Scenes containing independent completed events?'),profile,catalog,total,plan:scanPlan,options});
        if(!mode)return {saved:false};
        let selected;
        if(mode==='manual'){
            const picked=await chooseWorkshopScenes(catalog,{title,icon,profile,merge:false,options});
            if(!picked)return {saved:false};
            if(picked.length===1)selected=picked[0];
            else{
                try{scanPlan=workshopSceneBatches(picked);}
                catch{throw new Error(workshopText('AutoUnavailable','Automatic discovery is unavailable. Select a smaller scope manually.'));}
            }
        }
        if(!selected){
            const {results,failed}=await runWorkshopScan(scanPlan,options,batch=>suggestSlothSplitCandidates({catalog:batch,profile,settings,signal,verifyOrigin:options.verifyOrigin}));
            const candidates=[...new Map(results.map(c=>[c.uid,c])).values()];
            const report=scanReport(scanPlan,failed,total);
            if(!candidates.length){await showWorkshopEmpty(workshopText('SplitCandidates','Split candidates'),report,options);return {saved:false};}
            selected=await chooseWorkshopSplitCandidate(candidates,catalog,report,options);
            if(!selected)return {saved:false};
        }
        options.verifyOrigin();
        const selectedEntry=catalog.find(e=>e.uid===selected.uid);
        const sourcePlan=inspectNexusSceneSplit(original,[selectedEntry.chatId],selected.uid);
        const source=await workshopSplitSource(ref,selectedEntry.chatId);
        const sourceIds=sourcePlan.sourceIds;
        const messages=sourceIds.map(id=>{
            const message=source.messages[id];
            if(!message||typeof message.mes!=='string'||!message.mes.trim()||typeof message.is_user!=='boolean')
                throw new Error('Original message #'+id+' is missing or invalid. Split requires verifiable original messages.');
            return {id,name:String(message.name||''),mes:message.mes,is_user:message.is_user,send_date:message.send_date||null};
        });
        const originalFingerprint=fingerprintSlothChat(source.messages,sourceIds,{allowHidden:true});
        const verifyOrigin=()=>{
            options.verifyOrigin();
            if(source.current&&fingerprintSlothChat(chat,sourceIds,{allowHidden:true})!==originalFingerprint)throw slothWriteConflict();
        };
        const verifySource=async()=>{
            verifyOrigin();
            const stored=await workshopSplitSource(ref,selectedEntry.chatId);
            if(fingerprintSlothChat(stored.messages,sourceIds,{allowHidden:true})!==originalFingerprint)throw slothWriteConflict();
            verifyOrigin();
        };
        await verifySource();
        setSlothCollectionProgress(getStmbChatKey(ref),workshopText('Scanning','Analyzing candidates…'),{kind:'split'});
        const candidate=await suggestSlothSceneSplit({plan:sourcePlan,messages,profile,settings,signal});
        await verifySource();
        if(!candidate){await showWorkshopEmpty(workshopText('SplitCandidates','Split candidates'),'',options);return {saved:false,reason:'no-independent-events'};}
        const items=candidate.parts.map((part,i)=>
            '<div class="stmb-sloth-plan-item" data-stmb-workshop-translation-group><span data-stmb-workshop-translate>'+
            html(String(i+1)+'. '+part.title)+'</span><p data-stmb-workshop-translate>'+
            html(part.reason)+'</p><p data-stmb-workshop-translate>'+html(part.result)+'</p>'+
            '<details><summary>'+html(workshopText('Evidence','Evidence and original Scenes'))+'</summary><p data-stmb-workshop-translate>'+html(part.evidence.map(e=>'#'+e.messageId+' '+e.quote).join(' · '))+
            '</p></details><input data-stmb-workshop-translate class="text_pole stmb-sloth-split-title" data-index="'+i+
            '" value="'+html(part.title)+'" aria-label="Scene title" />'+
            '<input class="text_pole stmb-sloth-split-ranges" data-index="'+i+
            '" value="'+html(readableSegments(part.segments))+'" aria-label="Source ranges" />'+
            '</div>').join('');
        const planBody='<div class="stmb-sloth-review stmb-workshop-dialog stmb-sloth-long-review"><h3>'+
            html(t('Review independent Scene events','STMemoryBooks_SlothSplitPlanTitle'))+
            '</h3><p>'+html(t('Check the independent causes, endings and exact message ranges. Replacement Scenes keep their original place in completion order and receive new numbers. Missing or repeated messages block the change.',
                'STMemoryBooks_SlothSplitPlanHelp'))+'</p>'+
            '<details class="stmb-sloth-detail" data-stmb-workshop-translation-group><summary><span data-stmb-workshop-translate>'+html(sourcePlan.sourceTitle)+
            '</span> · UID '+html(sourcePlan.sourceUid)+'</summary><pre data-stmb-workshop-translate>'+
            html(sourcePlan.sourceContent)+'</pre></details>'+items+'</div>';
        const planPopup=new Popup(DOMPurify.sanitize(planBody),POPUP_TYPE.CONFIRM,'',{
            wide:true,large:true,allowVerticalScrolling:true,
            okButton:t('Approve split boundaries','STMemoryBooks_SlothSplitPlanApprove'),
            cancelButton:t('Cancel','STMemoryBooks_Cancel'),
        });
        markStmbPopup(planPopup);
        const showingPlan=showWorkshopPopup(planPopup,{ref,verifyOrigin,translationCache,signal});
        const reviewed=candidate.parts.map(item=>({
            title:item.title,reason:item.reason,result:item.result,
            complete:true,segments:item.segments.map(r=>[...r]),
            evidence:structuredClone(item.evidence),
        }));
        for(const input of planPopup.dlg?.querySelectorAll(
            '.stmb-sloth-split-title,.stmb-sloth-split-ranges')||[]){
            input.addEventListener('input',()=>{
                const i=Number(input.dataset.index);
                if(!Number.isSafeInteger(i)||!reviewed[i])return;
                if(input.classList.contains('stmb-sloth-split-title')){
                    reviewed[i].title=input.value.trim();
                }else reviewed[i].rawRanges=input.value;
            });
        }
        if(await showingPlan!==POPUP_RESULT.AFFIRMATIVE)return {saved:false,reason:'plan-cancelled'};
        for(const item of reviewed){
            if(item.rawRanges!==undefined) {
                item.segments=parseReviewedSegments(item.rawRanges,sourceIds);
            }
            delete item.rawRanges;
        }
        const plan=validateNexusSceneSplitProposal(sourcePlan,{parts:reviewed},messages);
        verifyOrigin();
        const drafts=[];
        for(const event of plan.parts){
            const composed=await composeSlothScene({
                event,messages,profile,settings,signal,characterContext:'',
            });
            drafts.push({...event,content:composed.content,
                keywords:composed.keywords});
            verifyOrigin();
        }
        const draftBody='<div class="stmb-sloth-review stmb-workshop-dialog stmb-sloth-long-review"><h3>'+
            html(t('Review split Scene prose','STMemoryBooks_SlothSplitDraftTitle'))+
            '</h3><p>'+html(t('Edit each new Scene if needed. Preserve actor-specific voice, actual dialogue and a completed Result. Nothing is saved at this step.',
                'STMemoryBooks_SlothSplitDraftHelp'))+'</p>'+
            drafts.map((item,i)=>
                '<div class="stmb-sloth-plan-item" data-stmb-workshop-translation-group><strong>'+html(item.title)+
                ' · '+html(readableSegments(item.segments))+'</strong>'+
                '<input data-stmb-workshop-translate class="text_pole stmb-sloth-split-draft-title" data-index="'+i+
                '" value="'+html(item.title)+'" aria-label="Scene title" />'+
                '<textarea data-stmb-workshop-translate class="text_pole stmb-sloth-split-draft-content" rows="13" data-index="'+i+
                '" aria-label="Completed Scene">'+html(item.content)+'</textarea></div>').join('')+
            '</div>';
        const draftPopup=new Popup(DOMPurify.sanitize(draftBody),POPUP_TYPE.CONFIRM,'',{
            wide:true,large:true,allowVerticalScrolling:true,
            okButton:t('Review full Memory split','STMemoryBooks_SlothSplitDraftApprove'),
            cancelButton:t('Cancel','STMemoryBooks_Cancel'),
        });
        markStmbPopup(draftPopup);
        const showingDraft=showWorkshopPopup(draftPopup,{ref,verifyOrigin,translationCache,signal});
        for(const input of draftPopup.dlg?.querySelectorAll(
            '.stmb-sloth-split-draft-title,.stmb-sloth-split-draft-content')||[]){
            input.addEventListener('input',()=>{
                const i=Number(input.dataset.index);
                if(!Number.isSafeInteger(i)||!drafts[i])return;
                if(input.classList.contains('stmb-sloth-split-draft-title')){
                    drafts[i].title=input.value.trim();
                }else drafts[i].content=input.value;
            });
        }
        if(await showingDraft!==POPUP_RESULT.AFFIRMATIVE)return {saved:false,reason:'draft-cancelled'};
        verifyOrigin();
        const staged=stageNexusSceneSplit(original,{
            sourceUid:sourcePlan.sourceUid,parts:drafts,messages,
            createEntry:book=>createWorldInfoEntry(names.memory,book),
            olderMode:settings.moduleSettings?.nexusOlderSceneMode==='keyword'?'keyword':'vector',
        });
        const preview=workshopHeader(workshopText('SplitReview','Review Scene split'),'code-branch')+
            '<p>'+html(workshopText('ArchiveHelp','Original records are preserved in the archive and Workshop history. Chat messages are not changed.'))+'</p>'+
            '<details data-stmb-workshop-translation-group><summary><span data-stmb-workshop-translate>'+html(staged.plan.sourceTitle)+'</span></summary><pre data-stmb-workshop-translate>'+html(staged.originalSnapshot.content)+'</pre></details>'+
            staged.writes.map(item=>'<section data-stmb-workshop-translation-group><h4 data-stmb-workshop-translate>'+html(item.title)+'</h4><p>'+html(readableSegments(item.segments))+'</p><pre data-stmb-workshop-translate>'+html(item.after)+'</pre></section>').join('');
        const finalPopup=workshopDialog(preview,t('Save','STMemoryBooks_Save'),{wide:true});
        if(await showWorkshopPopup(finalPopup,{ref,verifyOrigin,translationCache,signal})!==POPUP_RESULT.AFFIRMATIVE)return {saved:false,reason:'save-cancelled'};
        await verifySource();
        const result=await commitWorkshopBooks(ref,names,'split',[{name:names.memory,original,staged:staged.proposedMemory}],{verifyOrigin,verifyForward:verifySource,onSaveStart});
        try{await Promise.resolve(reloadEditor(names.memory));}
        catch(error){console.warn('🦥 STMemoryBooks', 'Sloth Memory split editor refresh failed:',error);}
        toastr.success(t('Reviewed Scene split saved to Memory. The original was archived, with no chat messages hidden.',
            'STMemoryBooks_SlothSplitSaved'),'🦥 STMemoryBooks');
        return {saved:true,retiredUid:sourcePlan.sourceUid,
            newUids:staged.writes.map(x=>x.uid),result};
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
    const record={version:1,binding:{chatKey:handle.key},raw:stringify(journal),receivedAt:Date.now()};
    const stored=await recoveryLane(handle.key,()=>slothRecoveryStore.replace(handle.key,record,handle.revision));
    handle.revision=stored.revision;handle.journal=journal;
}
async function invalidateLatestSlothUndo(ref){
    const id=getSceneMarkers()?.slothCollection?.undoTransactionId;
    if(!id)return;
    const handle=await readUndoHistory(ref);
    if(handle.journal?.id===id&&['ready','undoing','prepared'].includes(handle.journal.phase))
        await writeUndoHistory(handle,{...handle.journal,phase:'invalid'});
}

export async function runSlothUndoLatest({automatic=false,expectedId=''}={}){
    if(collectorBusy||isSlothRoleSyncPending())return {saved:false,reason:'busy'};
    const ref=structuredClone(getCurrentStmbChatRef()),key=getStmbChatKey(ref),settings=extension_settings.STMemoryBooks;
    if(ref.type!=='character'||getMemoryBooksMode(settings,ref,key)!=='sloth'||(automatic&&settings.moduleSettings?.slothAutoRollbackEnabled!==true))return {saved:false};
    if(automatic&&!getSceneMarkers()?.slothCollection?.undoTransactionId)return {saved:false};
    collectorBusy=true;
    try{
        const roles={nexus:getNexusRoleResolutionForChatRef('nexus',ref,settings).name,memory:getNexusRoleResolutionForChatRef('memory',ref,settings).name};
        assertSlothBookRoles(ref,roles,true);assertSideRenameReady(ref);
        if(await refreshSlothPaidDraft(ref)||isSlothRecoveryUnavailable(ref))throw Error(t('Resolve the pending collection recovery before undo.','STMemoryBooks_Runtime_ResolveThePendingCollectionRecoveryBeforeUndo'));
        const handle=await readUndoHistory(ref);let journal=handle.journal;
        if(expectedId&&(journal?.id!==expectedId||journal.phase!=='ready'))throw slothWriteConflict();
        const markers=getSceneMarkers(),conflict=getSlothSourceConflict(markers,key);
        if(automatic&&!conflict)return {saved:false};
        const proof=conflict?verifiedSlothDeletionRebase(conflict,chat,sha256):null;
        if(automatic&&(!proof||chat.length!==proof.currentLength))return {saved:false,reason:'unverified-tail'};
        const verifySource=()=>{
            const live=getSceneMarkers(),now=getSlothSourceConflict(live,key);
            if(canonicalSlothWriteSnapshot(now??null)!==canonicalSlothWriteSnapshot(conflict??null)||
                (now&&canonicalSlothWriteSnapshot(verifiedSlothDeletionRebase(now,chat,sha256))!==canonicalSlothWriteSnapshot(proof)))throw slothWriteConflict();
            return validateSlothUndoOrigin(journal,{chatKey:key,roles,markers:live,chat,deletion:proof},sha256);
        };
        const verifyPersisted=async()=>{
            const stored=await readCurrentSlothChatForWrite(ref);
            if(canonicalSlothWriteSnapshot(normalizeSlothWriteMarkers(stored[0].chat_metadata.STMemoryBooks))!==
                canonicalSlothWriteSnapshot(normalizeSlothWriteMarkers(getSceneMarkers())))throw slothWriteConflict();
            return stored;
        };
        verifySource();
        if(!automatic){
            const popup=markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-sloth-confirm-review"><h3>'+html(t('Undo latest verified collection','STMemoryBooks_SlothUndoLatest'))+'</h3><p>'+html(t('Restore the books, collection checkpoint and message visibility changed by the latest collection? Changed sources or later edits block undo.','STMemoryBooks_SlothUndoConfirm'))+'</p></div>',POPUP_TYPE.CONFIRM,'',{
                okButton:t('Confirm','STMemoryBooks_Confirm'),cancelButton:t('Cancel','STMemoryBooks_Cancel')}));
            if(await popup.show()!==POPUP_RESULT.AFFIRMATIVE)return {saved:false};
        }
        let snapshot=canonicalSlothWriteSnapshot(chat);
        const verify=()=>{
            assertSlothBookRoles(ref,roles,true);assertSideRenameReady(ref);
            if(automatic&&extension_settings.STMemoryBooks.moduleSettings?.slothAutoRollbackEnabled!==true)throw Error(t('Automatic rollback was disabled.','STMemoryBooks_Runtime_AutomaticRollbackWasDisabled'));
            if(canonicalSlothWriteSnapshot(chat)!==snapshot)throw slothWriteConflict();
            verifySource();
        };
        verify();
        await verifyPersisted();
        const names=new Set((await listSlothSideBooks()).map(book=>book.file_id));
        if(journal.books.some(book=>!names.has(book.name)))throw Error(t('An undo lorebook is missing.','STMemoryBooks_Runtime_AnUndoLorebookIsMissing'));
        const fresh=new Map();
        for(const book of journal.books)fresh.set(book.name,await loadServerWorld(book.name));
        const states=stageSlothUndoBooks(journal,fresh,sha256);
        verify();await verifyPersisted();
        // Durable intent precedes the first inverse write. A retry may see
        // already restored books, but never a third, externally edited state.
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
            const remaining=journal.hiddenIds.filter(id=>chat[id]?.is_system===true);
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
        toastr.success(t('Latest collection restored.','STMemoryBooks_SlothUndoDone'),'STMemoryBooks');
        return {saved:true,receiptVerified:true};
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
        if(await refreshSlothPaidDraft(ref)||isSlothRecoveryUnavailable(ref))return {saved:false,reason:'recovery-pending'};
        for(const [preset,initialPlan] of planned){
            signal?.throwIfAborted();
            const pending=stateFor(preset.id);
            if(pending?.pendingSave){
                try{
                    const recovered=await recoverSlothTrackerSave({ref,roles,preset,record:pending,signal});
                    saved||=recovered==='committed';
                }catch(error){
                    if(signal?.aborted)throw error;
                    console.warn('🦥 STMemoryBooks: tracker save recovery stopped',error);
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
                    await verifySource();await invalidateLatestSlothUndo(ref);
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
                saved||=outcome.saved;
            }
        }
        return {saved};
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
        if(hasLocalSlothUndoPending(currentMarkers,ref)||
            selectSlothRecoveryRecord(key,await slothRecoveryStore.read(key),currentMarkers.slothCollectionDraft,slothPaidDrafts.get(key)))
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
            if(hasLocalSlothUndoPending(parentMarkers,parent)||parentMarkers.slothSourceConflict||
                selectSlothRecoveryRecord(parentKey,await slothRecoveryStore.read(parentKey),parentMarkers.slothCollectionDraft,slothPaidDrafts.get(parentKey)))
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

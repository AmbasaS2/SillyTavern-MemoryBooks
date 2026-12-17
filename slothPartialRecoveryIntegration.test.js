import { renderPromptBlocks } from './promptBlockOrder.js';
import {createCollectionPreviewCache} from './collectionCompanions.js';
// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {collectWithAdaptiveSource,reviewSlothDraftGroups} from './slothAdaptiveCollection.js';
import { isSlothRoleSyncPending } from './nexusAuxLinks.js';
import { bookInverse, getInheritedSlothUndoOrigin,hasLocalSlothUndoPending,createSlothUndoJournal,appendSlothUndoBook,readySlothUndoJournal,validateSlothUndoOrigin,stageSlothUndoBooks,restoreSlothUndoMarkers } from './slothUndoJournal.js';
import {stageMemoryScenes,stageNexusEdits,stageWholeSlothNexus,describeNexusCollectionEntry,getSlothHideRanges,normalizeSlothVisibleTail,
    fingerprintSlothChat,fingerprintSlothReviewedRanges,slothSourceRanges,getSlothInsertionPositions} from './nexusCollectionPolicy.js';
import {isCompletedSceneEntry,sceneNumberFromTitle,isSlothRecallScene} from './nexusSceneRotation.js';
import {readSlothBookCoverage,mergeSlothCoverageRanges,slothReceiptOpenRanges,nextSlothReceiptOpenRanges} from './slothMemoryBoundary.js';
import {getSlothSourceConflict,verifiedSlothDeletionRebase} from './slothSourceIntegrity.js';
import {validateSlothSceneResponse} from './nexusSlothScenePrompt.js';
import {commitSlothBooks,commitVerifiedWorldInfoBooks,commitPreparedSlothBooks} from './nexusCollectionCommit.js';
import {commitInitialNexusBooks} from './nexusInitialSetup.js';
import {commitSlothNexusMigration} from './nexusLegacyMigrationCommit.js';
import {stableHashString} from './clipReviewPolicy.js';
import {createHash} from 'node:crypto';
import {createSlothDebugLog} from './slothDebug.mjs';
import {createSlothRecoveryStore,selectSlothRecoveryRecord,slothRecoveryFileName} from './slothRecoveryStore.js';
import * as recovery from './slothSingleRecovery.js';
import {storedSceneCatalog,stageStoredSceneEdit,listStoredWorkshopArchives,stageStoredWorkshopArchiveCleanup} from './nexusWorkshopSceneEdit.js';
import {workshopRecallRows,stageWorkshopRecallEntries,makeWorkshopRecord,inspectWorkshopRecord,appendWorkshopHistory,readWorkshopHistory} from './slothWorkshopMaintenance.js';
import {buildSlothRetconCatalog,validateSlothRetcon,stageSlothRetcon} from './slothWorkshopRetcon.js';
import {assertSlothNexusEvidence} from './slothNexusEvidence.js';
import {createSlothCollectionRun,addSlothRequestMetric,makeSlothRequestMetric} from './slothCollectionStats.js';
import {getSlothAutomaticSettings,getAutomaticCheckpointThrough,automaticCollectionDue,createAutomaticTokenCounter} from './slothAutomaticCollection.js';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const runtime=read('./nexusCollectorRuntime.js'),ai=read('./nexusCollectionAI.js');
const section=(src,start,end)=>{const a=src.indexOf(start),b=src.indexOf(end,a+start.length);assert.ok(a>=0&&b>a);return src.slice(a,b);};
const clone=structuredClone,plain=value=>JSON.parse(JSON.stringify(value));
const sha256=text=>createHash('sha256').update(text).digest('hex');
const create=book=>{let uid=0;while(Object.hasOwn(book.entries,uid))uid++;return book.entries[uid]={uid};};
const row=(segments,title='The letter')=>({title,complete:true,reason:'Distinct completed incident',segments,
    timeline:'Unknown',scene:'The letter was delivered.',result:'The letter arrived.',keywords:['letter']});

function harness({frame=raw=>raw,onSaved=null,initialLength=15,reply=null,openTail=false,brokenScene=false,editOnResponse=false,editAfterBookCommit=false,extraHidden=false,
    failUpload=false,failRead=false,legacyDraft=false,invalidUid=false,cancelRange=false,deletionCheck=null,hideAfter=true,keepRecent=0,
    oneTimeRequest='',selectedRange=null,failModel=false,failResultDialog=false,truncated=false,noComplete=false,
    failBook='',sideFailure=false,sideEnabled=false,failHide=false,signalController=null,cancelDuringBookRead=false,initial=false,initialEdits=null,allocatorFailure=false,sideDestinationMissing=false,sideTargetFailure=false,summaryReviewResponse=null,missingReviewProfile=false,olderMode="vector",recallModes=null,insertionPositions=null,initialScenes=null,realSide=false,legacySwipeDefaults=false,externalSwipeEdit=false,cancelReview=false,editDuringReview=false,undoEnabled=false,nexusOnly=false}={}) {
    const ref={type:'character',avatarUrl:'A.png',fileName:'chat-a'};
    const key='chat-a-key';
    const slothDebug=createSlothDebugLog('Memory Books','test');
    const chat=Array.from({length:initial?initialLength:openTail||brokenScene?4:2},(_,id)=>({name:'A',mes:'Original '+id,is_system:false}));
    if(extraHidden)chat.push({name:'A',mes:'Previously hidden message',is_system:true});
    let diskChat=clone(chat),diskMarkers={},metadataWrites=0,bookWrites=0,fileWrites=0,legacyReads=0,nameProposals=0;
    const bookReads=[],rangePreviewChecks=[],preparationEvents=[];let cancelPreparation;
    if(legacySwipeDefaults){
        for(const message of chat){message.swipes=[message.mes];message.swipe_id=0;message.swipe_info=[{extra:{}}];}
        if(externalSwipeEdit)diskChat[0].swipes=['An externally changed alternative.'];
    }
    const files=new Map(),fileName=slothRecoveryFileName(key,sha256);
    const recoveryRecord=()=>files.has(fileName)?JSON.parse(files.get(fileName)).record:null;
    const books={N:{entries:{1:{uid:1,comment:'LT 01 | The gate',content:'The gate was open.'},
        2:{uid:2,comment:'LT 02 | The letter',content:'The letter was expected.'}}},M:{entries:{}},S:{entries:{}}};
    if(initial){delete books.N;delete books.M;}
    let linked=!initial;
    const savedSideBindings=[];
    let markers={},calls=0,dialogs=0;
    const confirmedRanges=[];
    const logs=[],stats=[],prompts=[],results=[],reviews=[],successes=[];let recentResult=null;
    const good={uid:1,content:'The gate was closed.'};
    const bad={uid:invalidUid?99:2,content:'The letter was received.'};
    const response={events:[row([0,1]),...(brokenScene?[row([2,99],'The second letter')]:openTail?[{complete:false,segments:[2,3],reason:'Unfinished'}]:[])],edits:[good,bad]};
    if(initial){
        response.events=[row([0,2],'First'),row([3,5],'Second'),row([6,8],'Third'),row([9,12],'Fourth'),{complete:false,segments:[13,14]}];
        if(initialScenes)response.events=initialScenes;
        response.edits=initialEdits??[
            {uid:12,kind:'core',content:'Core fact one.'},
            {uid:12,kind:'core_memory',content:'Core fact two.'},
            {action:'create',uid:1,kind:'current_continuity',content:'The current state.'},
            {action:'create',uid:1,kind:'anchor',title:'Letter',content:'Letter memory.',keywords:['letter']},
            {kind:'lt',title:'Letter',content:'A different letter.'}
        ];
    }
    if(nexusOnly)response.events=[];
    if(noComplete){response.events=[];response.edits=[];}
    if(legacyDraft){
        const digest=value=>{const json=typeof value==='string'?value:JSON.stringify(value);return [json.length,stableHashString(json)];};
        const ids=chat.map((_m,id)=>id).filter(id=>!chat[id].is_system);
        markers.slothCollectionDraft={version:1,binding:{chatKey:key,roles:{memory:'M',nexus:'N'},source:ids,
            fingerprint:digest(fingerprintSlothChat(chat,ids)),books:[digest(books.N),digest(books.M)]},
            raw:JSON.stringify({...response,edits:[good]}),receivedAt:1};
        diskMarkers=clone(markers);
    }
    const compose=vm.runInNewContext([
        section(ai,'const SCENE_KEYWORD_GUIDANCE =','async function requestValidatedDraft('),
        section(ai,'function wholeSlothNexusGuidance(','/** One generation per source chunk;'),
        section(ai,'export async function composeWholeSlothCollection(','export async function composeSingleSlothCollection(').replace('export async','async'),
        'composeWholeSlothCollection',
    ].join('\n'),{
        ...recovery,describeNexusCollectionEntry,isCompletedSceneEntry,sceneNumberFromTitle,isSlothRecallScene,reviewSlothDraftGroups,
        DEFAULT_SLOTH_COLLECTION_PROMPTS:{plan:'Plan'},getActiveSlothSummaryPreset:()=>({text:'Summary'}),
        compact:JSON.stringify,renderPromptBlocks,
        requester:(_p,_s,_sig,_single,_usage,_verify,onRequestMetric,onPhase)=>async(prompt,phase,parse)=>{
            prompts.push(prompt);
            onRequestMetric?.(makeSlothRequestMetric({phase:phase==='Summary review'?'review':'collection',status:failModel?'failed':'response',model:'mock-model',full:{choices:[{finish_reason:'stop'}],usage:{prompt_tokens:123,completion_tokens:20}},durationMs:50}));
            calls++;
            if(editOnResponse)diskChat.at(-1).mes='External edit during model request.';
            if(signalController){signalController.abort();throw new Error('cancelled');}
            if(failModel)throw Object.assign(new Error('Synthetic provider HTTP 503'),{status:503});
            if(phase==='Single collection')onPhase?.('Processing response','STMemoryBooks_SlothMiniProcessingResponse');
            if(phase==='Summary review')return summaryReviewResponse;
            const raw=JSON.stringify(reply?reply(calls):response);
            return parse(frame(truncated?raw.slice(0,-2):raw),phase);
        },
        getTokenCountAsync:async()=>123,console:{warn(){}},
    });
    const makeRun=()=>{const baselineBookWrites=bookWrites,baselineMetadataWrites=metadataWrites,baselineHidden=chat.map(m=>!!m.is_system);return vm.runInNewContext([
        section(runtime,'const digestSlothSnapshot=','export function isSlothOperationBusy(').replace('export async','async'),
        section(runtime,'async function saveInitialNexusCollection(','export async function createSlothCompanion('),
        ...(realSide?[section(runtime,'async function prepareSlothSideDestinations(','export async function runNexusSidePromptFollowup(')]:[]),
        section(runtime,'function hasSlothKeywordlessWrites(','export async function runNexusCollector('),
        section(runtime,'function assertOrigin(','const legacyPairKey'),
        section(runtime,'const legacyPairKey','function readableSegments('),
        section(runtime,'async function readStoredSlothChat(','function assertSlothBookRoles('),
        section(runtime,'function assertSlothBookRoles(','export function getSlothCollectionBoundary('),
        section(runtime,'export async function runNexusCollector(','function isVisibleSceneMessage(').replace('export async','async'),
        ...(undoEnabled?[section(runtime,'const undoFileKey=','export async function runSlothUndoLatest('),
            section(runtime,'export async function runSlothUndoLatest(','// Use the same reviewed Side Prompt transaction').replace('export async','async')]:[]),
        '({run:runNexusCollector,undo:typeof runSlothUndoLatest==="function"?runSlothUndoLatest:null,getRecent:()=>recentSlothCollectionResult,isBusy:()=>collectorBusy})',
    ].join('\n'),{
        slothDebug,...recovery,createSlothRecoveryStore,selectSlothRecoveryRecord,sha256,structuredClone:clone,chat,stableHashString,stringify:JSON.stringify,collectorBusy:false,isSlothRoleSyncPending,confirmedSlothDeletions:new Set(),
        hasSlothDeletionWork:()=>Boolean(deletionCheck),
        reconcileSlothDeletionQueue:async(nativeOnly,verify)=>{verify();return deletionCheck({nativeOnly,bookReads,legacyReads,calls});},
        bookInverse,notifyCollected:onSaved,createCollectionPreviewCache,getInheritedSlothUndoOrigin,hasLocalSlothUndoPending,createSlothUndoJournal,appendSlothUndoBook,readySlothUndoJournal,validateSlothUndoOrigin,stageSlothUndoBooks,restoreSlothUndoMarkers,verifiedSlothDeletionRebase,
        getActiveSlothSummaryPreset:()=>({text:'Summary'}), recentSlothCollectionResult:null,
        createSlothCollectionRun,addSlothRequestMetric,recordSlothCollectionRun:run=>stats.push(clone(run)),
        getSceneMarkers:()=>markers,getStmbChatKey:()=>key,getCurrentStmbChatRef:()=>ref,
        extension_settings:{STMemoryBooks:{moduleSettings:{applyStloBudget:!!onSaved,translateCollected:!!onSaved,slothHideAfter:hideAfter,slothHideRecent:keepRecent,nexusOlderSceneMode:olderMode,nexusRecallModes:recallModes,slothInsertionPositions:insertionPositions,slothSummaryReview:summaryReviewResponse!==null||missingReviewProfile,slothAutoEnabled:true,slothAutoMode:'messages',slothAutoMessages:1}}},
        getNexusRoleResolutionForChatRef:role=>({state:linked?'ready':'mode-pending',name:linked?(role==='nexus'?'N':'M'):''}),
        canStartNexusSetup:()=>!linked,proposeNexusBookNames:async()=>{nameProposals++;return {nexus:'N',memory:'M'};},
        listNexusSetupBooks:async()=>Object.keys(books),listSlothSideBooks:async()=>Object.keys(books).map(file_id=>({file_id})),
        verifyInitialSlothBindings:async()=>{assert.equal(linked,false);},linkInitialSlothBooks:async()=>{linked=true;},updateWorldInfoList:async()=>{},
        commitInitialNexusBooks,getMemoryBooksMode:()=> 'sloth',getActiveNexusRoleContext:()=>({character:{}}),
        hasPendingSlothSideRename:()=>false,assertSideRenameReady:()=>{},
        initialCharacterContext:()=>'',collectionProfile:()=>({}),resolveSlothReviewProfile:(_settings,profile)=>missingReviewProfile?null:profile,getAutomaticCheckpointThrough,
        getSlothAutomaticSettings,automaticCollectionDue,createAutomaticTokenCounter,getTokenCountAsync:async()=>0,automaticReadingRevision:0,automaticReading:null,
        loadServerWorld:async name=>{bookReads.push(name);preparationEvents.push('read:'+name);if(cancelDuringBookRead)cancelPreparation?.();return clone(books[name]);},
        openSlothCollectionProgress:cancel=>{cancelPreparation=cancel;preparationEvents.push('progress-open');return {update(){},async close(){preparationEvents.push('progress-close');}};},
        splitSlothCollectionSource:async source=>[source],
        getRequestHeaders:()=>({}),fetch:async(url,options)=>{
            if(url.startsWith('/user/files/')){
                if(url==='/user/files/'+fileName)legacyReads++;
                if(failRead)return {ok:false,status:503};
                const name=url.slice('/user/files/'.length);
                return files.has(name)?{ok:true,status:200,text:async()=>files.get(name)}:{ok:false,status:404};
            }
            if(url==='/api/files/upload'){
                if(failUpload)return {ok:false,status:503};
                const {name,data}=JSON.parse(options.body);
                files.set(name,Buffer.from(data,'base64').toString('utf8'));fileWrites++;
                return {ok:true,status:200};
            }
            assert.equal(url,'/api/chats/get');
            return {ok:true,json:async()=>clone([{chat_metadata:{STMemoryBooks:diskMarkers}},...diskChat])};
        },
        patchStmbMetadataForChatRef:async(_ref,patch)=>{
            const next=await patch(markers);
            markers=clone(next);diskMarkers=clone(next);diskChat=clone(chat);metadataWrites++;
        },
        confirmSlothSourceRange:async(messages,_signal,options)=>{
            if(options.localPreview||options.interactiveRange)rangePreviewChecks.push({bookReads:[...bookReads],legacyReads,nameProposals,calls});
            confirmedRanges.push(Array.from(messages,message=>message.id));
            if(cancelRange)return null;
            if(options.interactiveRange){
                const [a,b]=selectedRange;
                const preview=messages.filter(message=>message.id>=a&&message.id<=b);
                return {...await options.prepareRange(selectedRange,preview),oneTimeRequest};
            }
            return {oneTimeRequest};
        },
        slothSourceRanges,formatSlothException:error=>error.message,
        createSlothWorkshopTranslationCache:()=>({clear(){}}),
        showSlothCollectionResult:async (result,options)=>{
            if(options?.review){
                assert.equal(bookWrites,baselineBookWrites);assert.equal(metadataWrites,baselineMetadataWrites);
                assert.ok(chat.every((m,i)=>!m.is_system||baselineHidden[i]||extraHidden));
                reviews.push(clone(result));
                if(editDuringReview)diskChat[0].mes='Changed during review.';
                return cancelReview?'cancel':'save';
            }
            if(failResultDialog)throw new Error('Synthetic result dialog failure');
            results.push(clone(result));
        },
        composeWholeSlothCollection:compose,collectWithAdaptiveSource,stageMemoryScenes,stageWholeSlothNexus,getSlothInsertionPositions,isCompletedSceneEntry,
        ...(!realSide?{prepareSlothSideTargets:()=>({storyKey:'fixture-story',allowLegacyInheritance:false}),prepareSlothSideDestinations:async()=>{if(sideDestinationMissing)throw Error('The selected Side Prompt lorebook no longer exists.');return new Map();},
        runReviewedSlothSidePrompts:async({baseStates})=>{
            assert.equal(bookWrites,0,'side generation finishes before any book is written');
            if(sideFailure)throw Error('Side model failed');
            const old=clone(books.S),staged=clone(old);staged.entries[0]={uid:0,comment:'Diary',content:'A complete note.'};
            return {states:[{name:'S',original:old,staged}],count:1,verifyDestinations:()=>{}};
        }}:{}),
        SLOTH_NPC_RECORDS_ID:'npc',SLOTH_QUOTES_ID:'quotes',
        slothSideRunStoryKey:()=> 'fixture-story',getCharacterNexusRoles:()=>({}),
        compileScene:()=>({messages:chat}),createSceneRequest:(start,end)=>({start,end}),
        sidePromptName:p=>p.name,
        resolveSlothSideBook:async(_ref,_books,selection)=>{
            if(sideDestinationMissing)throw Error('The selected Side Prompt lorebook no longer exists.');
            const name=selection.book||'NewSide';return {name,original:clone(books[name]??{entries:{}}),isNew:!books[name],autoLink:!books[name]};
        },
        prepareReviewedSidePrompt:(preset)=>{if(sideTargetFailure&&preset.id==='quotes')throw Error('Invalid reviewed target');return {target:null};},
        proposeReviewedSidePrompt:async(preset,name,original)=>{
            assert.equal(bookWrites,0);if(sideFailure)throw Error('Side model failed');
            return {text:'Complete '+preset.name,keywords:[],target:null,stage:(book,content,keys)=>{
                const staged=clone(book),entry=create(staged);Object.assign(entry,{comment:preset.name,content,key:keys});return staged;
            }};
        },
        reviewSlothSideDrafts:async rows=>rows.map(({draft,destination})=>({draft,destination,content:draft.text,keywords:draft.keywords})),
        ensureSlothSideBookLink:async(_ref,_name,verify)=>verify(),sameSlothBranchSideOwner:()=>false,
        persistSlothSavedSideBindings:async(_ref,candidates)=>{savedSideBindings.push(...clone(candidates));},
        ...(!undoEnabled?{readUndoHistory:async()=>{throw Error('Optional undo storage unavailable');}}:{}),
        readSlothBookCoverage,mergeSlothCoverageRanges,slothReceiptOpenRanges,nextSlothReceiptOpenRanges,getSlothSourceConflict,
        fingerprintSlothChat,fingerprintSlothReviewedRanges,getSlothHideRanges,normalizeSlothVisibleTail,
        getRunnableSlothSidePresets:()=>sideEnabled?(realSide?[{id:"diary",name:"Diary",text:"Write.",recall:"disabled",destination:{book:"",create:true}},{id:"quotes",name:"Quotes",text:"Quote.",recall:"disabled",destination:{book:"S",create:false}}]:[{id:"diary"}]):[],createWorldInfoEntry:(_name,book)=>allocatorFailure?undefined:Object.assign(create(book),{key:[],keysecondary:[],constant:false,vectorized:false,selective:true,disable:false,position:0,outletName:"",order:100,group:""}),
        saveWorldInfo:async(name,book)=>{
            if(failBook===name&&(initial||name!=='N'||book.entries[1]?.content==='The gate was closed.'))throw Error('Synthetic save failure');
            books[name]=clone(book);bookWrites++;
            if(editAfterBookCommit&&bookWrites===2)diskChat.at(-1).mes='External edit after book commit.';
        },
        commitSlothBooks,commitVerifiedWorldInfoBooks,commitPreparedSlothBooks,commitSlothNexusMigration,withStmbWriteLane:async(_key,task)=>task(),withBothWriteLanes:async(_names,task)=>task(),
        assertReviewedCache:()=>{},worldInfoCache:new Map(),hideChatMessageRange:async(a,b,unhide=false)=>{
            if(failHide)throw Error('Synthetic Hide failure');
            for(let i=a;i<=b;i++)chat[i].is_system=!unhide;
            diskChat=clone(chat);
        },
        reloadEditor:()=>{},invalidateSlothAutomaticProgress:()=>{},settleSlothAutoAttempt:async()=>{},
        setSlothCollectionProgress:()=>{},t:s=>s,html:s=>s,toastr:{info:s=>logs.push(s),warning:s=>logs.push(s),success:s=>{logs.push(s);successes.push(s);}},console:{warn(){}},
        markStmbPopup:x=>x,Popup:class{async show(){return 1;}},POPUP_TYPE:{CONFIRM:1},POPUP_RESULT:{AFFIRMATIVE:1},getSlothRecentCollectionResult:()=>true,
    });};
    const session=makeRun();
    return {slothDebug,bookReads,rangePreviewChecks,preparationEvents,get nameProposals(){return nameProposals;},savedSideBindings,get linked(){return linked;},isBusy:()=>session.isBusy(),chat,books,logs,stats,confirmedRanges,prompts,results,reviews,successes,
        run:async(options={})=>{const run=makeRun();const result=await run.run(options);recentResult=run.getRecent();return result;},
        undo:()=>session.undo(),get recent(){return recentResult?.result;},
        get journal(){const raw=files.get(slothRecoveryFileName('sloth-undo:'+key,sha256));const record=raw&&JSON.parse(raw).record;return record?JSON.parse(record.raw):null;},
        nextCollection({events,edits=[],fail=''}){response.events=events;response.edits=edits;failBook=fail;},
        appendTurns(count){for(let i=0;i<count;i++){const id=chat.length;chat.push({name:id%2?'A':'User',is_user:id%2===0,mes:'Original '+id+' — A journal entry and a reply.',is_system:false});}diskChat=clone(chat);},
        reloadSavedState(){
            assert.deepEqual(diskChat,chat,'live and persisted chat must agree before reload');
            assert.deepEqual(diskMarkers,markers,'live and persisted metadata must agree before reload');
            for(const name of Object.keys(books))books[name]=plain(books[name]);
            markers=plain(diskMarkers);chat.splice(0,chat.length,...plain(diskChat));
        },
        runAutomatic:()=>makeRun().run({automaticChatKey:key}),runSameSession:(options={})=>session.run(options),allowUpload:()=>{failUpload=false;},
        get diskChat(){return diskChat;},get metadataWrites(){return metadataWrites;},get recoveryRecord(){return recoveryRecord();},
        get legacyReads(){return legacyReads;},get fileWrites(){return fileWrites;},get bookWrites(){return bookWrites;},get markers(){return markers;},get calls(){return calls;},get dialogs(){return dialogs;}};
}

test('shared source is saved once and stays visible while the independent incident is open',async()=>{
    for(const hideAfter of [true,false]){
        const h=harness({hideAfter,reply:call=>({events:call===1
            ? [row([0,1]),{complete:false,segments:[[1,1]]}]
            : [row([1,2],'Reply')],edits:[]})});
        const firstResult=await h.run({presentResult:true});
        assert.equal(firstResult.saved,true,JSON.stringify(firstResult));
        const first=clone(h.books.M.entries[0]);
        assert.deepEqual(first.STMB_sourceRanges,[[0,1]]);
        assert.deepEqual(first.STMB_collectedRanges,[[0,1]]);
        assert.deepEqual(h.markers.slothCollection.savedRanges,[[0,1]]);
        assert.deepEqual(h.chat.map(m=>m.is_system),[hideAfter,false]);
        await h.run();
        assert.equal(h.calls,1);
        const continuation={name:'A',mes:'Original 2',is_system:false};
        h.chat.push(continuation);h.diskChat.push(clone(continuation));
        assert.equal((await h.run()).saved,true);
        assert.doesNotMatch(h.prompts[1],/Original 0/);
        assert.match(h.prompts[1],/Original 1/);
        assert.match(h.prompts[1],/Previously collected source IDs shared with an unfinished incident/);
        assert.match(h.prompts[1],/Original 2/);
        assert.deepEqual(h.books.M.entries[0],first);
        assert.equal(Object.keys(h.books.M.entries).length,2);
        assert.deepEqual(h.books.M.entries[1].STMB_collectedRanges,[[1,2]]);
        assert.deepEqual(h.markers.slothCollection.savedRanges,[[0,2]]);
        assert.equal(h.markers.slothCollection.openRanges,undefined);
        assert.deepEqual(h.chat.map(m=>m.is_system),[hideAfter,hideAfter,hideAfter]);
        await h.run();
        assert.equal(h.calls,2);
    }
});

test('an omitted previously covered open turn stays visible but does not become uncollected again',async()=>{
    const h=harness({reply:call=>({events:call===1?[row([0,1]),{complete:false,segments:[[1,1]]}]:[row([2,2],'Reply')],edits:[]})});
    assert.equal((await h.run({presentResult:true})).saved,true);
    const continuation={name:'A',mes:'Original 2',is_system:false};
    h.chat.push(continuation);h.diskChat.push(clone(continuation));
    const again=await h.run({presentResult:true});
    assert.equal(again.saved,true,JSON.stringify(again));
    assert.deepEqual(h.markers.slothCollection.savedRanges,[[0,2]]);
    assert.deepEqual(h.markers.slothCollection.openRanges,[[1,1]]);
    assert.equal(h.recent.remainingCount,0);
    assert.deepEqual(h.recent.unclassifiedRanges,[]);
    assert.deepEqual(h.recent.openRanges,[[1,1]]);
    assert.deepEqual(h.chat.map(m=>m.is_system),[true,false,true]);
});

test('fully shared completed Scene does not require another collection and its raw messages stay visible',async()=>{
    const h=harness({reply:()=>({events:[row([0,1]),{complete:false,segments:[[0,1]]}],edits:[]})});
    const first=await h.run({presentResult:true});
    assert.equal(first.saved,true,JSON.stringify(first));
    assert.deepEqual(h.books.M.entries[0].STMB_collectedRanges,[[0,1]]);
    assert.ok(h.chat.every(m=>!m.is_system));
    await h.run();
    assert.equal(h.calls,1);
    assert.equal(Object.keys(h.books.M.entries).length,1);
    assert.deepEqual(h.markers.slothCollection.savedRanges,[[0,1]]);
    assert.ok(h.chat.every(m=>!m.is_system));
});

test('whole collection stores every prepared Scene and Nexus body in a single operation, never an AI response file',async()=>{
    const h=harness();const result=await h.run({presentResult:true});
    assert.equal(result.saved,true);assert.equal(h.calls,1);assert.equal(h.results.length,0);assert.equal(h.recent.status,'saved');
    assert.equal(Object.keys(h.books.M.entries).length,1);
    assert.equal(h.books.N.entries[1].content,'The gate was closed.');
    assert.equal(h.books.N.entries[2].content,'The letter was received.');
    assert.equal(h.recoveryRecord,null);assert.equal(h.fileWrites,0);
    assert.equal(h.metadataWrites,1);assert.ok(h.chat.every(m=>m.is_system));
    assert.equal(h.recent.recovery,undefined);assert.deepEqual(h.successes,['Saved to lorebooks']);
});
test('bracketed provider prose preserves Scene, Nexus, history and Hide with one request',async()=>{
    const h=harness({frame:raw=>'[note\n<think>{"events":[]}</think>\nMessages [0, 1]\n'+raw+' [0, 1]'});
    const result=await h.run({presentResult:true});
    assert.equal(result.saved,true);assert.equal(h.calls,1);
    assert.equal(Object.keys(h.books.M.entries).length,1);
    assert.equal(h.books.N.entries[1].content,'The gate was closed.');
    assert.equal(h.books.N.entries[2].content,'The letter was received.');
    assert.equal(h.metadataWrites,1);assert.ok(h.chat.every(m=>m.is_system));
});

test('conflicting or nested truncated collection answers cannot write or hide',async()=>{
    for(const frame of [raw=>'[0, 1] '+raw+' {"events":[]}',raw=>'{"partial":'+raw,raw=>'[0, '+raw]){
        const h=harness({frame}),before=clone(h.books);
        const result=await h.run({presentResult:true});
        assert.equal(result.saved,false);assert.equal(h.calls,1);assert.equal(h.bookWrites,0);
        assert.equal(h.metadataWrites,0);assert.deepEqual(h.books,before);
        assert.ok(h.chat.every(m=>!m.is_system));
    }
});

test('malformed or truncated response and invalid range each fail before the first book write',async()=>{
    for(const settings of [{truncated:true},{brokenScene:true}]){
        const h=harness(settings);const original=clone(h.books);
        const result=await h.run({presentResult:true});
        assert.equal(result.saved,false);assert.equal(h.results[0].status,'failed');
        assert.equal(h.calls,1);assert.equal(h.bookWrites,0);assert.equal(h.metadataWrites,0);
        assert.deepEqual(h.books,original);assert.equal(h.recoveryRecord,null);
        assert.equal(h.results[0].canRetry,true);
    }
});
test('provider failure offers only fresh retry and never stores a response',async()=>{
    const h=harness({failModel:true});const result=await h.run({presentResult:true});
    assert.equal(result.saved,false);assert.equal(h.results[0].status,'failed');
    assert.match(h.results[0].message,/HTTP 503/);assert.equal(h.results[0].canRetry,true);
    assert.equal(h.calls,1);assert.equal(h.bookWrites,0);assert.equal(h.fileWrites,0);
    const direct=harness({failModel:true});await assert.rejects(direct.run(),/HTTP 503/);
    const dialog=harness({failModel:true,failResultDialog:true});await assert.rejects(dialog.run({presentResult:true}),/HTTP 503/);
});
test('explicit unfinished tail is normal; exact full range and one-time focus reach the request',async()=>{
    const h=harness({openTail:true,oneTimeRequest:'Keep the letter and its seal.',selectedRange:[0,3]});
    const result=await h.run({interactiveRange:true,presentResult:true});
    assert.equal(result.saved,true);assert.equal(h.calls,1);assert.deepEqual(h.confirmedRanges,[[0,1,2,3]]);
    assert.match(h.prompts[0],/One-time collection focus.*Keep the letter and its seal/);
    assert.equal(h.results.length,0);assert.equal(h.recent.status,'saved');assert.deepEqual(h.recent.remainingRanges,[[2,3]]);
    assert.deepEqual(h.chat.map(m=>m.is_system),[true,true,false,false]);assert.equal(h.fileWrites,0);
});
test('range picker cancellation does not read either book, retired response, or propose initial names',async()=>{
    for(const initial of [false,true]){
        const h=harness({initial,cancelRange:true});
        const result=await h.run({interactiveRange:true,presentResult:true});
        assert.equal(result.reason,'range-cancelled');
        assert.deepEqual(h.rangePreviewChecks,[{bookReads:[],legacyReads:0,nameProposals:0,calls:0}]);
        assert.deepEqual(h.bookReads,[]);assert.equal(h.legacyReads,0);assert.equal(h.nameProposals,0);
        assert.equal(h.calls,0);assert.equal(h.bookWrites,0);assert.equal(h.metadataWrites,0);
    }
});
test('authoritative book coverage is read only after range confirmation and can exclude already collected messages',async()=>{
    const h=harness({selectedRange:[0,1]});
    h.books.M.entries[0]={uid:0,STMB_chatId:'chat-a',STMB_collectedRanges:[[0,1]],content:'Already collected.'};
    const outcome=await h.run({interactiveRange:true,presentResult:true});
    assert.deepEqual(h.rangePreviewChecks,[{bookReads:[],legacyReads:0,nameProposals:0,calls:0}]);
    assert.deepEqual(h.confirmedRanges,[[0,1]]);
    assert.deepEqual(h.bookReads,['N','M']);assert.equal(h.legacyReads,1);
    assert.equal(outcome.reason,'no-source');assert.equal(h.calls,0);assert.equal(h.bookWrites,0);assert.equal(h.metadataWrites,0);
});
test('confirmed range reads both books only after selection; first setup proposes names after confirmation',async()=>{
    const h=harness({selectedRange:[0,1]});
    const outcome=await h.run({interactiveRange:true,presentResult:true});
    assert.equal(outcome.saved,true);
    assert.deepEqual(h.rangePreviewChecks,[{bookReads:[],legacyReads:0,nameProposals:0,calls:0}]);
    assert.deepEqual(h.bookReads.slice(0,2),['N','M']);assert.equal(h.calls,1);assert.equal(h.metadataWrites,1);
    const fresh=harness({initial:true,selectedRange:[0,14]});
    const created=await fresh.run({interactiveRange:true,presentResult:true});
    assert.equal(created.saved,true);
    assert.deepEqual(fresh.rangePreviewChecks,[{bookReads:[],legacyReads:0,nameProposals:0,calls:0}]);
    assert.equal(fresh.nameProposals,1);assert.equal(fresh.calls,1);
});
test('confirmed range opens cancellable preparation before reads and abort prevents remaining reads and model dispatch',async()=>{
    const controller=new AbortController(),h=harness({selectedRange:[0,1],cancelDuringBookRead:true});
    await assert.rejects(h.runSameSession({interactiveRange:true,presentResult:true,signal:controller.signal,onCancel:()=>controller.abort()}),{name:'AbortError'});
    assert.deepEqual(h.rangePreviewChecks,[{bookReads:[],legacyReads:0,nameProposals:0,calls:0}]);
    assert.deepEqual(h.preparationEvents,['progress-open','read:N','progress-close']);
    assert.deepEqual(h.bookReads,['N']);assert.equal(h.calls,0);assert.equal(h.bookWrites,0);assert.equal(h.metadataWrites,0);assert.equal(h.isBusy(),false);
});
test('empty collection is normal and never writes a failed response',async()=>{
    const h=harness({noComplete:true});await h.run({presentResult:true});
    assert.equal(h.results[0].status,'empty');assert.equal(h.bookWrites,0);assert.equal(h.fileWrites,0);
});
test('previous recovery metadata and unavailable recovery storage do not block collection',async()=>{
    for(const settings of [{legacyDraft:true},{failRead:true},{failUpload:true}]){
        const h=harness(settings);const result=await h.run({presentResult:true});
        assert.equal(result.saved,true);assert.equal(h.calls,1);assert.equal(h.recoveryRecord,null);
        assert.equal(h.markers.slothCollectionDraft,undefined);
    }
});
test('confirmation cancellation does not call the model or write',async()=>{
    const h=harness({cancelRange:true});const result=await h.run();
    assert.equal(result.saved,false);assert.equal(result.reason,'range-cancelled');
    assert.equal(h.calls,0);assert.equal(h.bookWrites,0);assert.equal(h.metadataWrites,0);
});
test('external edits during generation cannot overwrite the chat, including hidden source',async()=>{
    for(const extraHidden of [false,true]){
        const h=harness({editOnResponse:true,extraHidden});await h.run({presentResult:true});
        assert.equal(h.results[0].status,'failed');assert.equal(h.bookWrites,0);assert.equal(h.metadataWrites,0);
        assert.equal(h.diskChat.at(-1).mes,'External edit during model request.');
    }
});
test('all existing books roll back on later write failure',async()=>{
    const h=harness({failBook:'N'}),before=clone(h.books);
    await h.run({presentResult:true});assert.equal(h.results[0].status,'failed');
    assert.deepEqual(h.books,before);assert.equal(h.metadataWrites,0);assert.ok(h.chat.every(m=>!m.is_system));
});
test('side drafts must all finish before main save and share the single operation',async()=>{
    const failed=harness({sideEnabled:true,sideFailure:true}),before=clone(failed.books);
    await failed.run({presentResult:true});assert.equal(failed.results[0].status,'failed');
    assert.equal(failed.bookWrites,0);assert.deepEqual(failed.books,before);
    const ok=harness({sideEnabled:true});const result=await ok.run({presentResult:true});
    assert.equal(result.saved,true);assert.equal(result.sidePromptsSaved,1);assert.equal(ok.books.S.entries[0].content,'A complete note.');
});
test('automatic collection uses the same verified Hide ranges and recent-message tail',async()=>{
    for(const settings of [{hideAfter:true,keepRecent:0},{hideAfter:true,keepRecent:1},{hideAfter:false,keepRecent:0}]){
        const h=harness({...settings,openTail:true});const result=await h.runAutomatic();
        assert.equal(result.saved,true);assert.equal(result.receiptVerified,true);assert.equal(h.calls,1);
        assert.deepEqual(h.chat.map(m=>m.is_system),settings.hideAfter?[true,settings.keepRecent===0,false,false]:[false,false,false,false]);
        assert.deepEqual(h.markers.slothCollection.savedRanges,[[0,1]]);assert.equal(h.confirmedRanges.length,0);
    }
});
test('a verified book save stays saved when the chat receipt cannot be verified; no Hide or retry',async()=>{
    const h=harness({editAfterBookCommit:true});const result=await h.run({presentResult:true});
    assert.equal(result.saved,true);assert.equal(result.receiptVerified,false);assert.equal(result.hiddenMessages,null);
    assert.ok(h.chat.every(m=>!m.is_system));assert.equal(h.recoveryRecord,null);
    assert.equal(h.results[0].status,'saved');assert.equal(h.results[0].canRetry,false);
    assert.match(h.results[0].message,/Memories were saved/);assert.equal(h.stats[0].status,'saved');
    assert.equal(h.stats[0].receiptVerified,false);assert.equal(h.calls,1);assert.equal(h.bookWrites,2);
});
test('Hide failure warns without retrying or marking verified memories failed',async()=>{
    const h=harness({failHide:true});const result=await h.run({presentResult:true});
    assert.equal(result.saved,true);assert.equal(result.receiptVerified,true);assert.equal(result.hiddenMessages,null);
    assert.equal(h.results[0].status,'saved');assert.equal(h.results[0].canRetry,false);
    assert.match(h.results[0].message,/memories are saved/i);assert.equal(h.calls,1);assert.equal(h.bookWrites,2);
    assert.ok(h.chat.every(m=>!m.is_system));
});
test('receipt/Hide warning uses the result dialog or one fallback toast, never both',async()=>{
    for(const scenario of [{failHide:true},{editAfterBookCommit:true}]){
        const warning=scenario.failHide?/Check which messages were hidden/:/collection history could not be verified/;
        const shown=harness(scenario);
        assert.equal((await shown.run({presentResult:true})).saved,true);
        assert.match(shown.results[0].message,warning);
        assert.equal(shown.logs.filter(message=>warning.test(message)).length,0);
        const direct=harness(scenario);
        assert.equal((await direct.run()).saved,true);
        assert.equal(direct.logs.filter(message=>warning.test(message)).length,1);
        const failedDialog=harness({...scenario,failResultDialog:true});
        assert.equal((await failedDialog.run({presentResult:true})).saved,true);
        assert.equal(failedDialog.logs.filter(message=>warning.test(message)).length,1);
    }
});
test('repeat collections in the same session do not reread the retired AI response file',async()=>{
    const h=harness({noComplete:true});await h.runSameSession();await h.runSameSession();
    assert.equal(h.calls,2);assert.equal(h.legacyReads,1);assert.equal(h.fileWrites,0);
});

test('whole-body Nexus updates preserve UID, recall and title and permit duplicate Anchor titles',()=>{
    const original={entries:{1:{uid:1,comment:'Anchor - Letter',content:'Before.',key:['letter'],constant:false,vectorized:true,selective:true,position:0}}};
    const result=stageWholeSlothNexus(original,[{uid:1,kind:'continuity',content:'After.'},
        {kind:'lt',title:'Letter',content:'Another letter.',keywords:[]}],create);
    assert.deepEqual(result.staged.entries[1],{...original.entries[1],content:'After.'});
    assert.equal(result.staged.entries[0].comment,'Anchor - Letter');
    assert.equal(original.entries[1].content,'Before.');
    assert.equal(stageWholeSlothNexus(original,[{uid:1,content:'After.'},{uid:99,content:'Bad target.'}],create).held[0].reason,'Target');
    assert.equal(original.entries[1].content,'Before.');
});
test('live parser never salvages a truncated response, but accepts complete fenced JSON',()=>{
    const body=JSON.stringify({events:[row([0,1])],edits:[]});
    assert.equal(recovery.parseWholeSlothCollection('Here is the result:\n\x60\x60\x60json\n'+body+'\n\x60\x60\x60').events.length,1);
    assert.throws(()=>recovery.parseWholeSlothCollection(body.slice(0,-1)),/incomplete|unreadable/i);
    assert.throws(()=>recovery.parseWholeSlothCollection('{"wrapper":'+body),/incomplete|unreadable/i);
    assert.throws(()=>recovery.prepareWholeSlothScenes({events:[row([0,2])]},[0,1]),/range/i);
});
test('mixed creation writes all staged books and existing originals are restored if later linking fails',async()=>{
    const before={entries:{0:{uid:0,content:'before'}}},after={entries:{0:{uid:0,content:'after'}}};
    const states=[{name:'A',original:before,staged:after},{name:'B',isNew:true,autoLink:true,original:{entries:{}},staged:after}];
    for(const fail of [false,true]){
        const disk={A:structuredClone(before)};let linked=false;
        const options={list:async()=>Object.keys(disk),loadFresh:async n=>structuredClone(disk[n]),
            save:async(n,b)=>{disk[n]=structuredClone(b);},withLocks:async(_n,fn)=>fn(),verifyOrigin:()=>{},
            link:async()=>{if(fail)throw Error('Link failed');linked=true;}};
        if(fail){
            await assert.rejects(commitPreparedSlothBooks(states,options),e=>e.partialRecovery===true);
            assert.deepEqual(disk.A,before);assert.equal(linked,false);assert.deepEqual(disk.B,after);
        }else{
            assert.equal((await commitPreparedSlothBooks(states,options)).success,true);
            assert.deepEqual(disk.A,after);assert.deepEqual(disk.B,after);assert.equal(linked,true);
        }
    }
});

test('initial setup: all 4 Scenes and 5 typed Nexus proposals from 15 messages are prepared, allocated, linked and saved with one AI call',async()=>{
    const h=harness({initial:true});
    const result=await h.run({presentResult:true});
    assert.equal(result.saved,true,JSON.stringify(h.results));
    assert.equal(h.calls,1);assert.equal(h.linked,true);
    assert.equal(Object.keys(h.books.M.entries).length,4);
    assert.equal(Object.keys(h.books.N.entries).length,4);
    assert.equal(h.books.N.entries[0].comment,'Core Memory');
    assert.equal(h.books.N.entries[0].content,'Core fact one.\n\nCore fact two.');
    assert.equal(h.books.N.entries[1].comment,'Current Continuity');
    assert.equal(h.books.N.entries[2].comment,'Anchor - Letter');
    assert.equal(h.books.N.entries[3].comment,'Anchor - Letter');
    assert.deepEqual(h.chat.map(m=>m.is_system),[...Array(13).fill(true),false,false]);
    assert.doesNotMatch(h.prompts[0],/For an existing entry return|\{"uid":12/);
    assert.match(h.prompts[0],/inventory is EMPTY/);
    assert.equal(h.fileWrites,0);
});
test('initial setup plus a linked side prompt is a single prepared operation; no writes before side generation',async()=>{
    const h=harness({initial:true,sideEnabled:true});
    const result=await h.run({presentResult:true});
    assert.equal(result.saved,true,JSON.stringify(h.results));assert.equal(h.linked,true);
    assert.equal(h.books.S.entries[0].content,'A complete note.');
    assert.equal(h.calls,1);
});
test('a genuine host allocation failure is reported as creation failure, not wrong AI target',async()=>{
    const h=harness({initial:true,allocatorFailure:true});
    await h.run({presentResult:true});
    assert.match(h.results[0].message,/entry could not be created/i);
    assert.equal(h.bookWrites,0);
    assert.equal(h.stats[0].counts.sceneAccepted,null);
});
test('a missing update stays held; explicit new entry ignores incidental UID',()=>{
    const book={entries:{1:{uid:1,comment:'Anchor - Existing',content:'Keep me.',vectorized:true}}};
    assert.equal(stageWholeSlothNexus({entries:{}},[{action:'update',uid:1,kind:'lt',title:'Existing',content:'Lost target.'}],create).held[0].reason,'Target');
    const result=stageWholeSlothNexus(book,[{action:'create',uid:1,kind:'lt',title:'New',content:'New fact.'}],create);
    assert.equal(result.staged.entries[1].content,'Keep me.');
    assert.equal(result.staged.entries[0].content,'New fact.');
    assert.equal(stageWholeSlothNexus(book,[{uid:99,kind:'lt',content:'Not a real target.'}],create).held[0].reason,'Target');
    assert.equal(stageWholeSlothNexus(book,[{action:'update',kind:'lt',title:'New',content:'Missing address.'}],create).held[0].reason,'Target');
    const conflicting=stageWholeSlothNexus(book,[{uid:1,content:'A.'},{uid:1,content:'B.'}],create);assert.deepEqual(conflicting.staged,book);assert.deepEqual(conflicting.held.map(h=>h.reason),['Conflict','Conflict']);
    assert.equal(stageWholeSlothNexus(book,[{uid:1,content:'A.'},{uid:1,content:'A.'}],create).changes.length,1);
});

test('invalid linked Side Prompt destination is rejected before the paid memory request',async()=>{
    const h=harness({initial:true,sideEnabled:true,sideDestinationMissing:true});
    await h.run({presentResult:true});
    assert.equal(h.calls,0);assert.equal(h.bookWrites,0);
    assert.match(h.results[0].message,/no longer exists/);
});

test('a single first collection writes keyword cues even on the three always-on Scenes and keeps them on rotation',async()=>{
    const cues=['sealed letter','brass key','blue lantern','river crossing'];
    const h=harness({initial:true,olderMode:'keyword',
        recallModes:{core:'constant',continuity:'constant',lt:'keyword',npc:'keyword'},
        initialScenes:[[0,2],[3,5],[6,8],[9,14]].map((range,i)=>({
            ...row(range,cues[i]),keywords:[cues[i],'east gate']
        }))});
    const result=await h.run({presentResult:true});
    assert.equal(result.saved,true,JSON.stringify(h.results));
    assert.equal(h.calls,1);
    assert.match(h.prompts[0],/two to five distinct, short recall keywords for every new memory/);
    const scenes=Object.values(h.books.M.entries);
    assert.deepEqual(plain(scenes.map(e=>e.key)),cues.map(cue=>[cue,'east gate']));
    assert.deepEqual(scenes.map(e=>e.constant),[false,true,true,true]);
    assert.ok(scenes.every(e=>!e.disable&&!e.vectorized));
    const [core,current,anchor]=Object.values(h.books.N.entries);
    assert.ok(core.constant&&current.constant);
    assert.ok(!anchor.constant&&!anchor.vectorized&&!anchor.disable);
    assert.deepEqual(plain(anchor.key),['letter']);
    const next=stageMemoryScenes(h.books.M,[{title:'New delivery',messageIds:[15,16],segments:[[15,16]],
        keywords:['parcel'],content:scenes[0].content}],create,{olderMode:'keyword'});
    const rotated=Object.values(next.staged.entries);
    assert.deepEqual(rotated.map(e=>e.constant),[false,false,true,true,true]);
    assert.deepEqual(rotated[1].key,[cues[1],'east gate']);
    assert.ok(rotated[1].selective&&!rotated[1].vectorized&&!rotated[1].disable);
});

test('first collection keeps every authored memory despite missing separate result, title and keywords',async()=>{
    const h=harness({initial:true,olderMode:'keyword',recallModes:{lt:'keyword'},initialScenes:[
        {...row([0,2],'First'),keywords:[]},{...row([3,5],'Second'),result:undefined},
        {...row([6,8],'Third'),title:undefined},{...row([9,12],'Fourth'),keywords:[]},
        {complete:false,segments:[13,14]}
    ],initialEdits:[
        {kind:'core',content:'Core fact.'},
        {kind:'continuity',content:'Current handoff.'},
        {content:'New anchor body without a separate title.',keywords:[]}
    ]});
    const result=await h.run({presentResult:true});
    assert.equal(result.saved,true,JSON.stringify(h.results));
    assert.equal(h.calls,1);assert.equal(Object.keys(h.books.M.entries).length,4);
    assert.equal(h.books.N.entries[2].content,'New anchor body without a separate title.');
    assert.deepEqual(h.books.N.entries[2].key,[]);
    assert.ok(h.logs.some(x=>/Older Scenes without keywords: 1/.test(x)));
    assert.deepEqual(h.chat.map(m=>m.is_system),[...Array(13).fill(true),false,false]);
});
test('real linked side staging and mixed initial book commit share one save operation',async()=>{
    const h=harness({initial:true,sideEnabled:true,realSide:true});
    const result=await h.run({presentResult:true});
    assert.equal(result.saved,true,JSON.stringify(h.results));assert.equal(h.calls,1);
    assert.equal(h.books.NewSide.entries[0].content,'Complete Diary');
    assert.equal(h.books.S.entries[0].content,'Complete Quotes');
    assert.deepEqual(h.savedSideBindings.map(({id,name})=>({id,name})),[{id:'diary',name:'NewSide'}]);
    assert.equal(h.linked,true);assert.equal(h.fileWrites,0);
});
test('real side draft failure leaves all books unchanged, including first setup',async()=>{
    const h=harness({initial:true,sideEnabled:true,realSide:true,sideFailure:true});
    const result=await h.run({presentResult:true});
    assert.equal(result.saved,false);assert.equal(h.bookWrites,0);
    assert.equal(h.books.N,undefined);assert.equal(h.books.M,undefined);
});

test('the complete reader rejects additional incomplete objects and does not salvage a paid partial response',()=>{
    const body=JSON.stringify({scenes:[row([0,1])],nexusEdits:[]});
    assert.equal(recovery.parseWholeSlothCollection(body).events.length,1);
    assert.throws(()=>recovery.parseWholeSlothCollection(body+'\n{"events":['),/incomplete|unreadable/i);
    assert.throws(()=>recovery.parseWholeSlothCollection('\x60\x60\x60json\n'+body+'\n\x60\x60\x60\n{"events":['),/incomplete|unreadable/i);
});

test('initial and mixed commits accept the same data with reordered object keys',async()=>{
    const original={entries:{}},staged={entries:{0:{uid:0,comment:'title',content:'body',key:['a','b']}}};
    const reordered={entries:{0:{key:['a','b'],content:'body',comment:'title',uid:0}}};
    const equal=(a,b)=>JSON.stringify(a,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)===
        JSON.stringify(b,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
    for(const kind of ['initial','mixed']){
        let disk=null;
        const states=[{name:'N',isNew:true,original,staged}];
        const common={list:async()=>disk?['N']:[],save:async()=>{disk=structuredClone(reordered);},withLocks:async(_n,fn)=>fn(),verifyOrigin:()=>{},
            verifyUnbound:async()=>{},link:async()=>{},equals:equal};
        const result=kind==='initial'?await commitInitialNexusBooks(states,{...common,load:async()=>disk}):
            await commitPreparedSlothBooks(states,{...common,loadFresh:async()=>disk});
        assert.equal(result.success,true);
    }
});

test('manual review displays original Scene and Nexus changes, then approves the entire operation',async()=>{
    const h=harness();
    const result=await h.run({presentResult:true});
    assert.equal(result.saved,true);assert.equal(h.calls,1);assert.equal(h.reviews.length,1);
    assert.equal(h.reviews[0].scenes.length,1);
    assert.equal(h.reviews[0].nexusChanges.length,2);
    assert.equal(h.reviews[0].nexusChanges[0].before,'The gate was open.');
    assert.equal(h.reviews[0].nexusChanges[0].after,'The gate was closed.');
    assert.equal(h.results.length,0);assert.equal(h.recent.status,'saved');
});
test('cancel at the manual preview discards everything, including initial books and approved Side Prompt drafts',async()=>{
    for(const initial of [false,true]){
        const h=harness({initial,sideEnabled:true,realSide:true,cancelReview:true});
        const before=clone(h.books);
        const result=await h.run({presentResult:true});
        assert.equal(result.saved,false);assert.equal(result.reason,'review-cancelled');
        assert.equal(h.reviews.length,1);assert.equal(h.reviews[0].sideCount,2);
        assert.equal(h.calls,1);assert.equal(h.bookWrites,0);assert.equal(h.metadataWrites,0);
        assert.equal(h.fileWrites,0);assert.deepEqual(h.books,before);
        assert.ok(h.chat.every(m=>!m.is_system));assert.equal(h.stats[0].status,'cancelled');
        assert.equal(h.results.length,0);
    }
});
test('source changes while approving cannot write stale memories; automatic collection never opens review',async()=>{
    const h=harness({editDuringReview:true});await h.run({presentResult:true});
    assert.equal(h.reviews.length,1);assert.equal(h.bookWrites,0);assert.equal(h.metadataWrites,0);
    assert.equal(h.results[0].status,'failed');
    const auto=harness();assert.equal((await auto.runAutomatic()).saved,true);
    assert.equal(auto.reviews.length,0);
});

test('a successful initial collection, including a new side book, is undoable without deleting its books or paying for AI again',async()=>{
    const h=harness({initial:true,sideEnabled:true,realSide:true,undoEnabled:true});
    assert.equal((await h.run({presentResult:true})).saved,true);
    assert.ok(h.markers.slothCollection.undoTransactionId);
    assert.equal(h.journal.phase,'ready');
    assert.equal(h.journal.books.length,4);
    assert.deepEqual(h.successes,['Saved to lorebooks']);
    assert.equal(h.results.length,0);
    const headers=Object.fromEntries(['N','M','NewSide'].map(n=>[n,h.books[n].extensions]));
    assert.equal((await h.undo()).saved,true);
    for(const name of ['N','M','NewSide','S'])assert.deepEqual(h.books[name].entries,{});
    for(const name of Object.keys(headers))assert.deepEqual(h.books[name].extensions,headers[name]);
    assert.equal(h.linked,true);assert.ok(h.chat.every(m=>!m.is_system));
    assert.equal(h.markers.slothCollection,undefined);assert.equal(h.journal.phase,'undone');assert.equal(h.calls,1);
});
test('Nexus-only collection records an inverse and restores its original content without a new AI call',async()=>{
    const h=harness({nexusOnly:true,undoEnabled:true}),original=clone(h.books);
    assert.equal((await h.run({presentResult:true})).saved,true);
    assert.equal(h.journal.phase,'ready');assert.equal(h.journal.hiddenIds.length,0);
    assert.equal((await h.undo()).saved,true);
    assert.deepEqual(h.books,original);assert.equal(h.calls,1);
});

test('all known Side Prompt targets are checked before the collection or any Side Prompt request',async()=>{
    const h=harness({sideEnabled:true,realSide:true,sideTargetFailure:true});
    const result=await h.run({presentResult:true});
    assert.equal(result.saved,false);assert.equal(h.calls,0);assert.equal(h.bookWrites,0);
    assert.match(h.results[0].message,/Invalid reviewed target/);
});
test('a later compensated collection failure keeps the last successful undo journal',async()=>{
    const h=harness({openTail:true,undoEnabled:true}),original=clone(h.books);
    assert.equal((await h.run({presentResult:true})).saved,true);
    const journal=clone(h.journal),saved=clone(h.books);
    h.nextCollection({events:[row([2,3],'Next letter')],fail:'M'});
    await assert.rejects(h.run(),/Synthetic save failure|restored|failed/i);
    assert.deepEqual(h.journal,journal);assert.deepEqual(h.books,saved);
    h.nextCollection({events:[]});
    assert.equal((await h.undo()).saved,true);
    assert.deepEqual(h.books,original);assert.equal(h.calls,2);
});

test('a missing configured summary review profile stops before paid generation',async()=>{
    const h=harness({missingReviewProfile:true});
    assert.equal((await h.run({presentResult:true})).saved,false);
    assert.equal(h.calls,0);assert.equal(h.bookWrites,0);
});
test('live summary review accepts body aliases and identical duplicates, preserving original optional fields',async()=>{
    const repair={id:'event-1',body:'The letter was delivered to A.'};
    const h=harness({initial:true,initialScenes:[{...row([0,1]),timeline:'2026/12/04'}],summaryReviewResponse:{repairs:[repair,repair]}});
    assert.equal((await h.run({presentResult:true})).saved,true);
    assert.equal(h.calls,2);
    const saved=Object.values(h.books.M.entries)[0];
    assert.match(saved.content,/2026\/12\/04/);assert.match(saved.content,/The letter was delivered to A/);
    assert.match(saved.content,/The letter arrived/);assert.deepEqual(saved.key,['letter']);
});

test('host-generated default swipes on legacy stored messages are not external edits',async()=>{
    const h=harness({legacySwipeDefaults:true});
    const result=await h.run({presentResult:true});
    assert.equal(result.saved,true);assert.equal(h.calls,1);
    const conflict=harness({legacySwipeDefaults:true,externalSwipeEdit:true});
    const blocked=await conflict.run({presentResult:true});
    assert.equal(blocked.saved,false);assert.equal(conflict.calls,0);assert.equal(conflict.bookWrites,0);
});

test('cancelling a read-only review releases the collector for the next operation',async()=>{
    const h=harness({cancelReview:true});
    for(let i=0;i<2;i++){
        const result=await h.runSameSession({presentResult:true});
        assert.equal(result.reason,'review-cancelled');
        assert.equal(h.isBusy(),false);
    }
    assert.equal(h.calls,2);assert.equal(h.bookWrites,0);assert.equal(h.results.length,0);
});
test('aborting a pending model request releases the collector without a second result popup',async()=>{
    const controller=new AbortController(),h=harness({signalController:controller});
    await assert.rejects(h.runSameSession({presentResult:true,signal:controller.signal}),/cancelled/);
    assert.equal(h.isBusy(),false);assert.equal(h.bookWrites,0);assert.equal(h.metadataWrites,0);
    assert.equal(h.results.length,0);assert.equal(h.stats[0].status,'cancelled');
});
test('whole-collection prompt separates Scene length and structured Nexus roles',async()=>{
    const h=harness({initial:true});
    await h.run({presentResult:true});
    const prompt=h.prompts[0];
    assert.match(prompt,/80–150 English words/);
    assert.match(prompt,/flexible targets, not minimums or hard limits/);
    assert.match(prompt,/Core Memory is a durable reference, not a story recap/);
    assert.match(prompt,/## Present Handoff, ## Active Threads, ## Knowledge Boundaries, ## Active Conditions/);
    assert.match(prompt,/Anchor is a specific durable subject/);
});

test('Core and Current detail can be relocated to existing and new Anchors in one ordinary collection and undone without another AI call',async()=>{
    for(const automatic of [false,true]){
        const h=harness({nexusOnly:true,undoEnabled:true});
        Object.assign(h.books.N.entries,{
            3:{uid:3,comment:'Core Memory',content:'A and B share a lighthouse tradition. A told B "even the fog has manners" at the lighthouse.',constant:true,key:['lighthouse']},
            4:{uid:4,comment:'Current Continuity',content:'## Present Handoff\nA is at the gate.\n## Active Threads\n- Deliver the letter.\n- B still needs the key.\n## Active Conditions\n- A has a broken wrist.',constant:true,key:['gate']},
            5:{uid:5,comment:'Anchor - Lighthouse',content:'A and B visit the lighthouse.',vectorized:true,key:['lighthouse']},
            6:{uid:6,comment:'Anchor - Disabled',content:'Other history.',disable:true,key:['other']},
        });
        const original=clone(h.books);
        const core='- A and B share a lighthouse tradition.';
        const current='## Present Handoff\nA is at the gate.\n## Active Threads\n- B still needs the key.\n## Active Conditions\n- A has a broken wrist.';
        const lighthouse='A and B visit the lighthouse. A told B "even the fog has manners" there.';
        const letter='The letter was delivered at the gate.';
        h.nextCollection({events:[],edits:[
            {uid:3,content:core},{uid:4,content:current},{uid:5,content:lighthouse},
            {action:'create',kind:'lt',title:'Letter delivery',content:letter,keywords:['letter delivery']}
        ]});
        const result=automatic?await h.runAutomatic():await h.run({presentResult:true});
        assert.equal(result.saved,true);assert.equal(h.calls,1);
        const prompt=h.prompts[0];
        assert.match(prompt,/move independently recallable detail/);
        assert.match(prompt,/Preserve the essential always-needed fact in Core and every still-active fact in Current/);
        assert.match(prompt,/include both the complete revised source body and the complete updated or new Anchor body/);
        assert.match(prompt,/a Scene title or Result alone does not establish/);
        assert.match(prompt,/Never remove the detail from its source if the destination cannot faithfully preserve it, is disabled/);
        assert.match(prompt,/Existing Nexus text is valid evidence for preserving or relocating existing facts only/);
        assert.match(prompt,/"disabled":true/);
        assert.deepEqual(h.books.N.entries[3],{...original.N.entries[3],content:core});
        assert.deepEqual(h.books.N.entries[4],{...original.N.entries[4],content:current});
        assert.deepEqual(h.books.N.entries[5],{...original.N.entries[5],content:lighthouse});
        assert.deepEqual(h.books.N.entries[6],original.N.entries[6]);
        const moved=Object.values(h.books.N.entries).find(e=>e.comment==='Anchor - Letter delivery');
        assert.equal(moved.content,letter);assert.deepEqual(moved.key,['letter delivery']);assert.equal(moved.vectorized,true);
        assert.deepEqual(h.books.M,original.M);
        assert.equal((await h.undo()).saved,true);
        assert.deepEqual(h.books,original);assert.equal(h.calls,1);
    }
});

test('actual collection runtime commits separately chosen new Nexus/Memory positions without extra model requests',async()=>{
 const h=harness({initial:true,insertionPositions:{nexus:1,memory:0}});
 assert.equal((await h.run({presentResult:true})).saved,true);
 assert.equal(h.calls,1);
 assert.ok(Object.values(h.books.N.entries).every(entry=>entry.position===1));
 assert.ok(Object.values(h.books.M.entries).every(entry=>entry.position===0));
 const other=harness({initial:true,insertionPositions:{nexus:0,memory:1}});
 assert.equal((await other.run({presentResult:true})).saved,true);
 assert.equal(other.calls,1);
 assert.ok(Object.values(other.books.N.entries).every(entry=>entry.position===0));
 assert.ok(Object.values(other.books.M.entries).every(entry=>entry.position===1));
});

test('ordinary manual collection opens locally and cancellation never reads books or response files',async()=>{
    for(const initial of [false,true]){
        const h=harness({initial,cancelRange:true});
        const result=await h.run({presentResult:true});
        assert.equal(result.reason,'range-cancelled');
        assert.deepEqual(h.rangePreviewChecks,[{bookReads:[],legacyReads:0,nameProposals:0,calls:0}]);
        assert.deepEqual(h.bookReads,[]);assert.equal(h.legacyReads,0);assert.equal(h.nameProposals,0);
        assert.equal(h.calls,0);assert.equal(h.bookWrites,0);assert.equal(h.metadataWrites,0);
    }
});
test('ordinary collection filters authoritative coverage only after approval',async()=>{
    const h=harness();
    h.books.M.entries[0]={uid:0,STMB_chatId:'chat-a',STMB_collectedRanges:[[0,1]],content:'Already collected.'};
    const outcome=await h.run({presentResult:true});
    assert.deepEqual(h.rangePreviewChecks,[{bookReads:[],legacyReads:0,nameProposals:0,calls:0}]);
    assert.deepEqual(h.bookReads,['N','M']);assert.equal(outcome.reason,'no-source');
    assert.equal(h.calls,0);assert.equal(h.bookWrites,0);assert.equal(h.metadataWrites,0);
});

test('range collection defers pending deletion inventory until confirmed and stops on failed recovery',async()=>{
    const checks=[];
    const deletionCheck=({nativeOnly,bookReads,legacyReads,calls})=>{
        checks.push({nativeOnly,books:bookReads.length,legacyReads,calls});
        throw Error('inventory unavailable');
    };
    const cancelled=harness({cancelRange:true,deletionCheck});
    await cancelled.run({interactiveRange:true});
    assert.deepEqual(checks,[]);
    const h=harness({selectedRange:[0,1],deletionCheck});
    await assert.rejects(h.run({interactiveRange:true}),/inventory unavailable/);
    assert.deepEqual(checks,[{nativeOnly:false,books:0,legacyReads:0,calls:0}]);
    assert.equal(h.calls,0);
    assert.equal(h.bookWrites,0);
    assert.equal(h.metadataWrites,0);
});

test('initial range with a tail distinguishes request, response and staging failures before any write',async()=>{
    const options={initial:true,initialLength:47,selectedRange:[0,45],initialScenes:[row([0,45])]};
    const collect={interactiveRange:true,presentResult:true};
    for(const [extra,phase,code] of [
        [{failModel:true},'request',undefined],
        [{truncated:true},'response','STMB_SLOTH_MALFORMED_JSON'],
        [{initialScenes:[row([0,48])]},'response','STMB_SLOTH_SOURCE_RANGE'],
        [{initialScenes:[{segments:[0,45],complete:true}]},'response','STMB_SLOTH_SCENE_BODY'],
        [{allocatorFailure:true},'stage','STMB_SLOTH_ENTRY_ALLOCATION'],
    ]){
        const h=harness({...options,...extra});
        await h.run(collect);
        const logs=h.slothDebug.get(),run=h.stats[0],f=run.failure;
        assert.deepEqual(logs.map(e=>e.type),['collection.request','collection.failed']);
        assert.deepEqual(f,logs[1].data);
        assert.equal(f.phase,phase);assert.equal(f.errorCode,code);assert.equal(f.retryable,true);
        assert.equal(f.requestStatus,extra.failModel?'failed':'response');
        if(extra.failModel)assert.equal(f.statusCode,503);
        else {
            // Host allocation is not a malformed model response.
            assert.equal(f.responseValidated,extra.allocatorFailure?undefined:false);
            assert.equal(f.finishReason,'stop');
        }
        assert.equal(f.saveStarted,false);assert.equal(f.saveCompleted,false);
        assert.equal(run.partialSource,true);assert.equal(run.stagedBatches,undefined);
        assert.equal(run.source.messageCount,46);assert.equal(h.calls,1);
        assert.equal(h.metadataWrites+h.bookWrites,0);assert.ok(h.chat.every(m=>!m.is_system));
    }
    const h=harness(options);
    await h.run(collect);
    assert.equal(h.stats[0].status,'saved');assert.equal(h.stats[0].failure,undefined);
    assert.equal(h.calls,1);assert.equal(h.bookWrites,2);assert.equal(h.metadataWrites,1);
    assert.equal(h.chat.filter(m=>m.is_system).length,46);
});

test('second window sees the draft and cannot leave the first window on disk after rejection',async()=>{
    for(const invalid of [true,false]){
        const h=harness({initial:true,initialLength:52,selectedRange:[0,51],reply:n=>n===1?
            {events:[row([0,25])],edits:[{kind:'core',content:'First window fact.'}]}:
            {events:[row([26,invalid?60:51],'Second event')],edits:[]}});
        await h.run({interactiveRange:true,presentResult:true});
        assert.equal(h.calls,2);
        assert.match(h.prompts[1],/First window fact/);
        assert.equal(h.stats[0].stagedBatches,invalid?1:2);
        assert.equal(h.stats[0].status,invalid?'failed':'saved');
        assert.equal(h.bookWrites,invalid?0:2);assert.equal(h.metadataWrites,invalid?0:1);
        assert.equal(h.chat.filter(m=>m.is_system).length,invalid?0:52);
    }
});

test('an unverified first setup retains a possible partial save and blocks retry',async()=>{
    const h=harness({initial:true,failBook:'N'});
    await h.run({presentResult:true});
    const f=h.stats[0].failure;
    assert.equal(f.phase,'save');assert.equal(f.recovery,'unverified');assert.equal(f.partialRecovery,true);
    assert.equal(f.retryable,false);assert.equal(h.bookWrites,1);assert.equal(h.metadataWrites,0);
    assert.ok(h.chat.every(m=>!m.is_system));
});

test('verified rollback, missing receipt and interrupted Hide have distinct outcomes',async()=>{
    for(const [options,phase] of [[{failBook:'N'},'save'],[{editAfterBookCommit:true},'receipt'],[{failHide:true},'hide']]){
        const h=harness(options);
        await h.run({presentResult:true});
        const f=h.stats[0].failure;
        assert.equal(h.slothDebug.get().filter(e=>e.type.endsWith('.failed')).length,1);
        assert.equal(f.phase,phase);assert.equal(f.saveStarted,true);
        assert.equal(f.saveCompleted,phase!=='save');
        if(phase==='save')assert.equal(f.recovery,'restored-or-unchanged');
        else {assert.equal(f.retryable,false);assert.equal(h.stats[0].status,'saved');}
    }
});

test('one notification per verified save across manual, automatic, catch-up and initial range, never partial writes',async()=>{
    for(const [options,mode,expected] of [
        [{},'manual',1],[{},'automatic',1],[{},'batch',1],
        [{initial:true,selectedRange:[0,14]},'range',1],[{failModel:true},'manual',0],
        [{failBook:'N'},'manual',0],[{initial:true,failBook:'N'},'manual',0],
        [{editAfterBookCommit:true},'manual',0],[{cancelRange:true},'range',0],
    ]){
        let calls=0;
        const h=harness({...options,onSaved:()=>{calls++;throw new Error('optional companion offline');}});
        const r=mode==='automatic'?await h.runAutomatic():await h.run(mode==='batch'?{range:[0,1],batch:true}:{interactiveRange:mode==='range',presentResult:true});
        assert.equal(calls,expected,mode);
        if(expected)assert.equal(r.saved,true);
    }
});

test('verified automatic book headers survive undo while unrelated later edits still block undo',async()=>{
    for(const external of [false,true]){
        const h=harness({initial:true,undoEnabled:true,onSaved:({states})=>states.map(({name})=>{
            const patch={stlo:{budgetMode:'fixed',budget:123,memoryBudgetApplied:true}};
            Object.assign(h.books[name],patch);
            return {name,patch};
        })});
        assert.equal((await h.run({presentResult:true})).saved,true);
        if(external){
            h.books.N.stlo.budget=456;
            await assert.rejects(h.undo());
            assert.equal(h.books.N.stlo.budget,456);
        }else{
            assert.equal((await h.undo()).saved,true);
            assert.equal(h.books.N.stlo.budget,123);
            assert.deepEqual(h.books.M.entries,{});
        }
    }
});

test('manual and auto save four Scenes and four independent Nexus changes, hold one without replay or Hide loss',async()=>{
    for(const automatic of [false,true]){
        const h=harness({openTail:true,undoEnabled:true,reply:()=>({
            events:[0,1,2,3].map(i=>row([i,i],'Event '+i)),edits:[
                {uid:1,content:'New gate.'},{uid:99,content:'Unresolved detail.'},{uid:'2',content:'New letter.'},
                {action:'create',kind:'lt',title:'A',content:'Anchor.'},{action:'create',kind:'core',content:'Core.'},
            ]})});
        const original=clone(h.books);
        const r=automatic?await h.runAutomatic():await h.run({presentResult:true});
        assert.equal(r.saved,true);assert.equal(h.calls,1);assert.equal(h.bookWrites,2);
        assert.equal(Object.keys(h.books.M.entries).length,4);assert.equal(Object.keys(h.books.N.entries).length,4);
        assert.equal(h.books.N.entries[1].content,'New gate.');assert.equal(h.books.N.entries[2].content,'New letter.');
        assert.ok(!JSON.stringify(h.books).includes('Unresolved detail.'));
        assert.equal(h.stats[0].status,'partial');
        const c=h.stats[0].counts;
        assert.deepEqual([c.nexusProposed,c.nexusAccepted,c.nexusEditsSaved,c.nexusHeld],[5,4,4,1]);
        assert.equal(h.markers.slothNexusHolds[0].content,'Unresolved detail.');
        assert.ok(h.chat.every(m=>m.is_system));
        assert.equal(h.reviews.length,automatic?0:1);
        if(!automatic){
            assert.equal(h.reviews[0].heldNexus[0].reason,'Target');assert.equal(h.reviews[0].nexusChanges.length,4);
            assert.equal(h.results[0].heldNexus.length,1);
        }
        await h.undo();assert.deepEqual(h.books,original);assert.equal(h.markers.slothNexusHolds,undefined);
        assert.equal(h.calls,1);assert.ok(h.chat.every(m=>!m.is_system));
    }
});
test('initial and split collections retain independent changes; the next window sees only accepted entries',async()=>{
    for(const split of [false,true]){
        const h=harness({initial:true,initialLength:split?52:15,reply:n=>n===1?{
            events:[row([0,2]),row([3,5],'B'),row([6,8],'C'),row([9,split?25:14],'D')],
            edits:[{kind:'core',content:'Core.'},{kind:'continuity',content:'Current.'},
                {action:'update',uid:45,content:'Unmatched.'},{kind:'lt',title:'One',content:'One.'},{kind:'lt',title:'Two',content:'Two.'}]
        }:{events:[row([26,51],'Next')],edits:[{uid:0,content:'Next core.'}] }});
        const result=await h.run({presentResult:true});
        assert.equal(result.saved,true);assert.equal(h.calls,split?2:1);assert.equal(h.linked,true);
        assert.equal(Object.keys(h.books.M.entries).length,split?5:4);
        assert.equal(Object.keys(h.books.N.entries).length,4);
        assert.equal(h.books.N.entries[0].content,split?'Next core.':'Core.');
        assert.equal(h.markers.slothNexusHolds.length,1);assert.equal(h.markers.slothNexusHolds[0].uid,45);
        if(split)assert.doesNotMatch(h.prompts[1],/Unmatched\./);
    }
});
test('conflicts, dependent edits, singleton duplicates and archives are isolated before allocation',()=>{
    const original={entries:{0:{uid:0,comment:'Core Memory',content:'Core.'},1:{uid:1,comment:'Current Continuity',content:'Now.'},
        2:{uid:2,comment:'PanelAssets',position:7,content:'Panel.'},3:{uid:3,content:'=== BEGIN ORIGINAL Archive ===Keep=== END ORIGINAL Archive ==='},
        4:{uid:4,content:'A'},5:{uid:5,content:'B'}}};
    const r=stageWholeSlothNexus(original,[
        {uid:0,content:'One'},{uid:'0',content:'Two'},{uid:1,content:'Other',dependsOn:[0]},
        {action:'create',kind:'lt',content:'Dependent',dependsOn:[1]},{kind:'core',content:'No.'},
        {kind:'continuity',content:'No.'},{uid:2,content:'Bad.'},{uid:3,content:'Deleted.'},
        {uid:4,content:'Good.'},{uid:4,content:'Good.'},{uid:5,content:''}
    ],create);
    assert.deepEqual(r.changes.map(c=>c.uid),[4]);assert.equal(r.staged.entries[4].content,'Good.');
    for(const i of [0,1,2,3,5])assert.deepEqual(r.staged.entries[i],original.entries[i]);
    assert.deepEqual(r.held.map(h=>h.reason),['Conflict','Conflict','Dependency','Dependency','Singleton','Singleton','Protected','Protected','Body']);
    const ambiguous=stageWholeSlothNexus({entries:{a:{uid:1},b:{uid:1}}},[{uid:1,content:'Wrong'}],create);
    assert.equal(ambiguous.held[0].reason,'Target');assert.equal(ambiguous.changes.length,0);
});
test('cancel, source change and verified rollback cannot leave a pending copy, writes or hidden messages',async()=>{
    for(const settings of [{cancelReview:true},{editDuringReview:true},{failBook:'N'}]){
        const h=harness({invalidUid:true,...settings}),before=clone(h.books);
        const r=await h.run({presentResult:true});
        assert.equal(r.saved,false);assert.equal(h.calls,1);assert.deepEqual(h.books,before);
        assert.equal(h.markers.slothNexusHolds,undefined);assert.ok(h.chat.every(m=>!m.is_system));
    }
});

test('later collection retains holds without duplicating an identical Anchor, new UID updates stay isolated',async()=>{
    const h=harness({openTail:true,undoEnabled:true});
    const anchor={action:'create',kind:'lt',title:'Letter',content:'Paper letter.',keywords:['letter']};
    const edits=[anchor,{uid:99,content:'Hold.'}];
    h.nextCollection({events:[row([0,1])],edits});
    assert.equal((await h.run()).saved,true);
    const first=clone(h.books.N),holds=clone(h.markers.slothNexusHolds);
    h.nextCollection({events:[row([2,3],'Next')],edits});
    assert.equal((await h.run()).saved,true);
    assert.equal(h.calls,2);assert.deepEqual(h.books.N,first);
    assert.equal(Object.keys(h.books.M.entries).length,2);
    assert.deepEqual(h.markers.slothNexusHolds,holds);
    assert.equal((await h.undo()).saved,true);
    assert.deepEqual(h.markers.slothNexusHolds,holds);assert.equal(Object.keys(h.books.M.entries).length,1);
    const r=stageWholeSlothNexus({entries:{}},[anchor,{action:'update',uid:0,content:'Overwrite.'}],create);
    assert.equal(r.held[0].reason,'Target');assert.equal(r.staged.entries[0].content,anchor.content);
});
test('only held updates leave source, books and coverage intact',async()=>{
    const h=harness({reply:()=>({events:[],edits:[{uid:42,content:'Held.'}]})});
    const original=clone(h.books),result=await h.run({presentResult:true});
    assert.equal(result.saved,false);assert.equal(h.bookWrites,0);assert.equal(h.calls,1);
    assert.equal(h.markers.slothCollection,undefined);assert.equal(h.markers.slothNexusHolds.length,1);
    assert.equal(h.stats[0].counts.nexusEditsSaved,0);assert.deepEqual(h.books,original);
    assert.ok(h.chat.every(m=>!m.is_system));
});

test('initial setup with only held proposals keeps a chat-local review without creating books or coverage',async()=>{
    const h=harness({initial:true,reply:()=>({events:[],edits:[{action:'update',uid:42,content:'Held only.',keywords:['river pier']}]})});
    const original=clone(h.books),result=await h.run({presentResult:true});
    assert.equal(result.saved,false);assert.equal(h.bookWrites,0);assert.equal(h.calls,1);
    assert.equal(h.markers.slothCollection,undefined);assert.deepEqual(h.books,original);
    assert.equal(h.markers.slothNexusHolds?.length,1);
    const [held]=h.markers.slothNexusHolds;
    assert.ok(held.chatKey);assert.equal(held.unbound,true);assert.equal(held.content,'Held only.');
    assert.deepEqual(held.keywords,['river pier']);assert.equal(h.stats[0].counts.nexusEditsSaved,0);
    assert.ok(h.chat.every(m=>!m.is_system));
});

// Long-lived chats use an independent per-message oracle rather than the
// collector's range utilities. Seeds make failures reproducible in CI.
function lifecycleRng(seed){
    let state=seed>>>0;
    return n=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)%n;};
}
function lifecycleRanges(ids){
    const result=[];
    for(const id of [...ids].sort((a,b)=>a-b)){
        if(result.length&&result.at(-1)[1]===id-1)result.at(-1)[1]=id;
        else result.push([id,id]);
    }
    return result;
}
function lifecycleEntryIds(book,chatId){
    return new Set(readSlothBookCoverage(book,[chatId]).flatMap(([a,b])=>Array.from({length:b-a+1},(_,i)=>a+i)));
}
for(const [seed,target,olderMode] of [[0x5eed,1200,'vector'],[0x412,3000,'keyword']]){
    test('long-lived collect/Workshop/reload/undo lifecycle seed '+seed+' ('+target+' turns, '+olderMode+')',{timeout:90000},async t=>{
        const rng=lifecycleRng(seed),h=harness({undoEnabled:true,olderMode,insertionPositions:{nexus:1,memory:1}});
        const covered=new Set(),open=new Set(),hidden=new Set();
        const story='fixture-story',ref={avatarUrl:'A.png',fileName:'chat-a'},roles={nexus:'N',memory:'M'};
        const counts={merge:0,split:0,cleanup:0,retcon:0,recall:0,workshopUndo:0,collectionUndo:0,failedSave:0,nexusEdit:0,auto:0,manual:0};
        let history=readWorkshopHistory(null,story),serial=0,turn=0;
        const bookState=()=>[{role:'memory',name:'M',original:h.books.M}];
        const foreign={uid:9000,comment:'001 - Other story',content:'**Timeline**: Unknown\n\n**Scene**\nForeign story.\n\n**Result**\nFinished.',key:['foreign'],stmemorybooks:true,disable:true,constant:false,vectorized:false,selective:false,position:1,STMB_chatId:'other-chat',STMB_start:10,STMB_end:11,STMB_slothSceneRecallOverride:'disabled',STMB_slothSceneRecallApplied:'disabled'};
        const protectedEntry={uid:9001,comment:'Panel assets',content:'Protected outlet',position:7,outletName:'assets',disable:false};
        h.books.M.entries[foreign.uid]=clone(foreign);h.books.M.entries[protectedEntry.uid]=clone(protectedEntry);
        // A previous-version Scene with only contiguous legacy bounds, no receipt.
        const legacy={...clone(foreign),uid:9002,comment:'002 - First letter',content:'**Timeline**: Unknown\n\n**Scene**\nA letter was delivered.\n\n**Result**\nIt arrived.',key:['letter'],STMB_chatId:'chat-a',STMB_start:0,STMB_end:1,disable:false,constant:true,selective:false,STMB_slothSceneRecallOverride:undefined,STMB_slothSceneRecallApplied:undefined};
        h.books.M.entries[legacy.uid]=plain(legacy);
        for(const id of [0,1]){covered.add(id);hidden.add(id);h.chat[id].is_system=true;h.diskChat[id].is_system=true;}
        h.reloadSavedState();
        function check(label){
            const where='seed '+seed+' step '+turn+' '+label;
            assert.deepEqual(lifecycleEntryIds(h.books.M,'chat-a'),covered,where+' exact book coverage');
            assert.deepEqual(lifecycleEntryIds(h.books.M,'other-chat'),new Set([10,11]),where+' other-chat coverage');
            assert.deepEqual(new Set(h.chat.flatMap((m,i)=>m.is_system?[i]:[])),hidden,where+' Hide');
            for(const i of open)assert.equal(h.chat[i].is_system,false,where+' unfinished visible');
            assert.deepEqual(h.diskChat,h.chat,where+' persisted chat');
            const all=Object.values(h.books.M.entries),rows=workshopRecallRows(bookState(),story);
            assert.equal(new Set(all.map(e=>e.uid)).size,all.length,where+' unique UIDs');
            assert.deepEqual(h.books.M.entries[protectedEntry.uid],protectedEntry,where+' outlet preserved');
            const other=h.books.M.entries[foreign.uid];
            assert.equal(other.disable,true,where+' manual disable');assert.equal(other.content,foreign.content,where+' other story');
            assert.ok(all.filter(e=>e.STMB_slothWorkshopReplaced).every(e=>e.disable&&!e.constant&&!e.vectorized&&!e.selective),where+' original not injected');
            assert.ok(!rows.some(r=>h.books.M.entries[r.uid].STMB_slothWorkshopReplaced),where+' archive absent from injection UI');
            const numbered=rows.map(r=>sceneNumberFromTitle(r.title)).filter(n=>n!==null);
            assert.deepEqual(numbered,[...numbered].sort((a,b)=>a-b),where+' sorted');
            const active=storedSceneCatalog(h.books.M);
            assert.equal(new Set(active.map(e=>e.number)).size,active.length,where+' unique active numbering');
            assert.ok(active.every(e=>h.books.M.entries[e.uid].position===1),where+' position after World Info');
            if(h.markers.slothCollection){
                assert.deepEqual(h.markers.slothCollection.savedRanges,lifecycleRanges([...covered].filter(i=>i>=2)),where+' receipt (legacy bounds remain book-owned)');
                assert.deepEqual(h.markers.slothCollection.openRanges??[],lifecycleRanges(open),where+' open receipt');
                assert.deepEqual(h.markers.slothCollection.books,roles);
            }
        }
        function workshop(operation,staged){
            const before=clone(h.books.M),record=makeWorkshopRecord(story,operation,[{name:'M',original:before,staged}],sha256,{id:'long-'+(++serial),at:serial});
            record.phase='ready';
            history=readWorkshopHistory(JSON.stringify(appendWorkshopHistory(history,record)),story);
            h.books.M=plain(staged);h.reloadSavedState();check(operation);
            const inverse=inspectWorkshopRecord(history.records[0],[{name:'M',original:h.books.M}],sha256);
            assert.equal(inverse.status,'ready',operation);
            assert.deepEqual(inverse.states[0].staged,before,operation+' exact inverse');
            // Exercise actual restore, not only the inverse digest. Other
            // changes remain committed and must survive subsequent collection.
            if(rng(4)===0){
                h.books.M=plain(inverse.states[0].staged);history.records.shift();
                counts.workshopUndo++;h.reloadSavedState();check(operation+' undo');
            }
        }
        const draft=title=>({title,content:'**Timeline**: Unknown\n\n**Scene**\nReviewed '+title+'.\n\n**Result**\nCompleted.',keywords:['letter']});
        check('legacy');
        while(h.chat.length<target){
            turn++;
            const start=h.chat.length;
            h.appendTurns(Math.min(target-start,18+rng(24)));
            const end=h.chat.length-1,last=end===target-1;
            // Close selected earlier unfinished turns and retry genuinely
            // missed turns; also let some shared open ones remain unresolved.
            const fresh=Array.from({length:end-start+1},(_,i)=>start+i);
            const accepted=new Set([...fresh,...[...covered].filter(i=>!hidden.has(i)&&open.has(i)&&(last||rng(3)!==0))]);
            for(let i=0;i<start;i++)if(!covered.has(i)&&!hidden.has(i))accepted.add(i);
            const missing=!last&&fresh.length>5&&turn%5===0?start+2:null;
            if(missing!==null)accepted.delete(missing);
            const shared=!last&&fresh.length>4&&turn%3===0?end-1:null;
            const newOpen=new Set(shared===null?[]:[shared]);
            const events=[];
            // Multiple distinct Scenes in each result, including disjoint
            // intervals, with deliberately omitted/unfinished source.
            const sorted=[...accepted].sort((a,b)=>a-b);
            const cut=Math.max(1,Math.floor(sorted.length/2));
            for(const [i,ids] of [sorted.slice(0,cut),sorted.slice(cut)].entries())if(ids.length)events.push(row(lifecycleRanges(ids),'Incident '+turn+'-'+i));
            if(newOpen.size)events.push({complete:false,segments:lifecycleRanges(newOpen),reason:'Unfinished thread'});
            const beforeBook=clone(h.books),beforeCoverage=new Set(covered),beforeOpen=new Set(open),beforeHidden=new Set(hidden),beforeCalls=h.calls;
            const automatic=turn%4===0;
            const edits=turn%7===0||turn%13===0?[{action:'create',kind:'lt',title:'Ferry '+turn,content:'Confirmed ferry departure '+turn+'.',keywords:['ferry']}]:[];
            if(turn%13===0){
                const beforeJournal=clone(h.journal),beforeMarkers=clone(h.markers);
                h.nextCollection({events,edits,fail:'M'});
                const failed=await h.run({presentResult:true});
                assert.equal(failed.saved,false,'failed Memory write');
                assert.deepEqual(h.books,beforeBook,'failed save restores both books');
                assert.deepEqual(h.markers,beforeMarkers,'failed save preserves receipt');
                assert.deepEqual(h.journal,beforeJournal,'failed save preserves prior inverse');
                check('failed save');counts.failedSave++;
            }
            const collect=async()=>{
                h.nextCollection({events,edits});
                const expectedSource=[...h.chat.keys()].filter(i=>!hidden.has(i)&&(!covered.has(i)||open.has(i)));
                const priorCalls=h.calls;
                const r=await h.run(automatic?{automaticChatKey:'chat-a-key'}:{presentResult:true});
                assert.equal(r.saved,true,JSON.stringify({seed,turn,r,results:h.results.slice(-1)}));
                assert.equal(h.calls,priorCalls+1,'one model call for fresh source');
                if(!automatic)assert.deepEqual(h.confirmedRanges.at(-1),expectedSource,'exact collection preview');
                for(const id of accepted){covered.add(id);open.delete(id);if(!newOpen.has(id))hidden.add(id);}
                for(const id of newOpen)open.add(id);
                h.reloadSavedState();check('collect');
                if(edits.length){
                    const e=Object.values(h.books.N.entries).find(e=>e.content===edits[0].content);
                    assert.ok(e,'Nexus edit saved');assert.equal(e.position,1,'Nexus position after World Info');
                    counts.nexusEdit++;
                }
                assert.equal(h.stats.at(-1).receiptVerified,true);
                assert.equal(h.stats.at(-1).counts.pendingMessages,[...h.chat.keys()].filter(i=>!covered.has(i)&&!hidden.has(i)).length);
                if(!automatic&&h.recent){
                    assert.equal(h.recent.remainingCount,[...h.chat.keys()].filter(i=>!covered.has(i)&&!hidden.has(i)).length);
                    assert.deepEqual(h.recent.openRanges,lifecycleRanges(open));
                    assert.deepEqual(h.recent.unclassifiedRanges,missing===null?[]:[[missing,missing]]);

                }
            };
            await collect();counts[automatic?'auto':'manual']++;
            if(turn%11===0){
                const result=await h.undo();
                assert.equal(result.saved,true,JSON.stringify(result));counts.collectionUndo++;
                assert.deepEqual(h.books,beforeBook,'collection exact undo');assert.equal(h.calls,beforeCalls+1+(turn%13===0?1:0),'undo never calls model');
                covered.clear();beforeCoverage.forEach(i=>covered.add(i));
                open.clear();beforeOpen.forEach(i=>open.add(i));
                hidden.clear();beforeHidden.forEach(i=>hidden.add(i));
                h.reloadSavedState();check('collection undo');
                await collect();
            }
            const actions=[
                ()=>{
                    const candidates=[...storedSceneCatalog(h.books.M)];
                    if(candidates.length<2)return;
                    const choose=()=>candidates.splice(rng(candidates.length),1)[0];
                    const sourceUids=[choose().uid,choose().uid];
                    workshop('merge',stageStoredSceneEdit(h.books.M,{sourceUids,parts:[draft('Combined '+turn)],createEntry:create,olderMode,position:1,deleteOriginals:turn%2===0}).proposedMemory);
                    counts.merge++;
                },
                ()=>{
                    if(turn%2!==0)return;
                    const c=storedSceneCatalog(h.books.M);
                    if(!c.length)return;
                    workshop('split',stageStoredSceneEdit(h.books.M,{sourceUids:[c[rng(c.length)].uid],parts:[draft('Part A '+turn),draft('Part B '+turn)],split:true,createEntry:create,olderMode,position:1,deleteOriginals:turn%4===0}).proposedMemory);
                    counts.split++;
                },
                ()=>{
                    const archives=listStoredWorkshopArchives(h.books.M);
                    if(!archives.length||turn%4!==1)return;
                    workshop('archive-cleanup',stageStoredWorkshopArchiveCleanup(h.books.M,archives.map(e=>e.uid)));counts.cleanup++;
                },
                ()=>{
                    if(turn%5!==0)return;
                    const states=[{role:'nexus',name:'N',original:h.books.N},...bookState()];
                    const c=buildSlothRetconCatalog(states,story,ref);
                    const candidates=c.entries.filter(e=>e.role==='memory'&&e.uid!==foreign.uid&&e.content.includes('Completed.'));
                    if(!candidates.length)return;
                    const e=candidates[rng(candidates.length)];
                    const changes=validateSlothRetcon(c,{edits:[{id:e.id,replacements:[{from:'Completed.',to:'Resolved.'}],reason:'Review the record.'}]});
                    workshop('retcon',stageSlothRetcon(states,c,changes,[e.id],{olderMode,positions:{memory:1}}).find(s=>s.name==='M').staged);counts.retcon++;
                },
                ()=>{
                    if(turn%6!==0)return;
                    const rows=workshopRecallRows(bookState(),story).filter(r=>r.uid!==foreign.uid&&r.allowed.includes('keyword')&&!r.needsKeywords);
                    if(!rows.length)return;
                    const r=rows[rng(rows.length)],mode=r.current==='keyword'?'vector':'keyword';
                    workshop('recall',stageWorkshopRecallEntries(bookState(),story,[{book:'M',uid:r.uid,mode}]).states[0].staged);counts.recall++;
                },
            ];
            // Shuffle the actual maintenance order, not only Scene selection.
            while(actions.length)actions.splice(rng(actions.length),1)[0]();
        }
        assert.equal(covered.size,target);assert.equal(hidden.size,target);assert.equal(open.size,0);
        const calls=h.calls;assert.equal((await h.run()).saved,false);assert.equal(h.calls,calls,'no duplicate paid call after full coverage');
        for(const [action,count] of Object.entries(counts))assert.ok(count>0,action+' not exercised');
        check('final');
        t.diagnostic(JSON.stringify({seed,turns:target,collectionRounds:turn,providerCalls:h.calls,...counts}));
    });
}

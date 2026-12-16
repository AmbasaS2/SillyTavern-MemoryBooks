import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {stageStoredSceneEdit,listStoredWorkshopArchives,stageStoredWorkshopArchiveCleanup} from './nexusWorkshopSceneEdit.js';
import {readSlothBookCoverage,mergeSlothCoverageRanges,slothReceiptOpenRanges,nextSlothReceiptOpenRanges} from './slothMemoryBoundary.js';
import {workshopCoverageRecords} from './slothWorkshopCoverage.js';
import {workshopRecallRows,makeWorkshopRecord,inspectWorkshopRecord} from './slothWorkshopMaintenance.js';
import {makeSlothDeletionRebase,stageSlothSourceRepair,inspectSlothSourceMutation} from './slothSourceIntegrity.js';
import {cloneLorebookForBranch} from './branchLorebooks.js';
import {getSlothHideRanges} from './nexusCollectionPolicy.js';
import {stageSlothHealthReviewChange} from './slothNexusHealthReview.js';

const hash=x=>createHash('sha256').update(x).digest('hex');
const body=text=>'**Timeline**: yesterday\n\n**Scene**\n'+text+'\n\n**Result**\nCompleted.';
const entry=(uid,chatId,range)=>({uid,comment:String(uid+1).padStart(3,'0')+' - Incident '+uid,
    content:body('original '+uid),stmemorybooks:true,constant:false,vectorized:true,selective:true,disable:false,key:['event'],position:1,
    STMB_chatId:chatId,STMB_sourceRanges:[range],STMB_collectedRanges:[range]});
const fixture=()=>({entries:{0:entry(0,'A',[0,2]),1:entry(1,'B',[4,6]),2:entry(2,'A',[8,9])},extensions:{unrelated:{saved:true}}});
const createEntry=book=>{let uid=0;while(Object.hasOwn(book.entries,uid))uid++;return book.entries[uid]={uid};};
const draft=title=>({title,content:body(title),keywords:['event']});
const rangeCoverage=(book,id)=>mergeSlothCoverageRanges({chatLength:100,chatKey:'key',roles:{nexus:'N',memory:'M'},bookRanges:readSlothBookCoverage(book,[id])});
function checkUndo(before,after){
    const record=makeWorkshopRecord('story','archive-cleanup',[{name:'M',original:before,staged:after}],hash,{id:'cleanup',at:1});
    record.phase='ready';
    const inverse=inspectWorkshopRecord(record,[{name:'M',original:after}],hash);
    assert.equal(inverse.status,'ready');
    assert.deepEqual(inverse.states[0].staged,before);
}
test('merge removal preserves exact origin-specific coverage, configured position and reversible book header',()=>{
    const original=fixture();
    const merged=stageStoredSceneEdit(original,{sourceUids:[0,1],parts:[draft('Merged')],createEntry,position:1,deleteOriginals:true});
    const book=merged.proposedMemory;
    assert.equal(Object.keys(book.entries).length,2);
    assert.equal(book.entries[merged.writes[0].uid].position,1);
    assert.deepEqual(book.entries[merged.writes[0].uid].STMB_collectedRanges,[]);
    for(const id of ['A','B','C'])assert.deepEqual(rangeCoverage(book,id),rangeCoverage(original,id));
    assert.deepEqual(book.extensions.unrelated,{saved:true});
    assert.equal(workshopCoverageRecords(book).length,2);
    assert.ok(workshopCoverageRecords(book).every(e=>!Object.hasOwn(e,'content')&&!Object.hasOwn(e,'comment')));
    checkUndo(original,book);
    const split=stageStoredSceneEdit(book,{sourceUids:[merged.writes[0].uid],parts:[draft('One'),draft('Two')],createEntry,split:true,position:1,deleteOriginals:true});
    for(const id of ['A','B'])assert.deepEqual(rangeCoverage(split.proposedMemory,id),rangeCoverage(original,id));
    assert.equal(workshopCoverageRecords(split.proposedMemory).length,2);
    assert.ok(split.writes.every(w=>split.proposedMemory.entries[w.uid].position===1));
    checkUndo(book,split.proposedMemory);
    assert.equal(Object.keys(original.entries).length,3);
});
test('existing archive cleanup selects only explicit replaced records and recall list hides them in chronological order',()=>{
    const original=fixture(),merged=stageStoredSceneEdit(original,{sourceUids:[0,1],parts:[draft('Merged')],createEntry,position:1}).proposedMemory;
    const actual=merged.entries[2];actual.disable=true;
    merged.entries[7]={uid:7,comment:'000 - manual',content:'custom',disable:true,position:7};
    merged.entries[8]={...entry(8,'A',[12,13]),disable:true,STMB_slothWorkshopReplaced:true,STMB_slothSceneSplitArchive:{children:[]}};
    assert.deepEqual(listStoredWorkshopArchives(merged).map(e=>e.uid),[0,1]);
    const rows=workshopRecallRows([{role:'memory',name:'M',original:merged}],'story');
    assert.deepEqual(rows.map(r=>r.uid),[3,2,7]);
    const clean=stageStoredWorkshopArchiveCleanup(merged,[0,1]);
    assert.deepEqual(rangeCoverage(clean,'A'),rangeCoverage(merged,'A'));
    assert.deepEqual(rangeCoverage(clean,'B'),rangeCoverage(merged,'B'));
    assert.deepEqual(clean.entries[2],actual);assert.deepEqual(clean.entries[8],merged.entries[8]);
    assert.throws(()=>stageStoredWorkshopArchiveCleanup(merged,[2]),/active or protected/);
    assert.throws(()=>stageStoredWorkshopArchiveCleanup(merged,[8]),/active or protected/);
    checkUndo(merged,clean);
});
test('compact coverage follows exact branch identity and source repair rather than stale indices',()=>{
    const merged=stageStoredSceneEdit(fixture(),{sourceUids:[0,1],parts:[draft('Merged')],createEntry,deleteOriginals:true}).proposedMemory;
    const branch=cloneLorebookForBranch(merged,{parentChatId:'A',branchChatId:'A copy',copyNameBySource:new Map()});
    assert.deepEqual(rangeCoverage(branch,'A copy'),rangeCoverage(merged,'A'));
    assert.deepEqual(rangeCoverage(branch,'A'),[]);
    assert.deepEqual(rangeCoverage(branch,'B'),rangeCoverage(merged,'B'));
    const roles={nexus:'N',memory:'M'},markers={},chat=Array.from({length:9},(_,i)=>({name:'A',mes:'message '+i,is_user:true}));
    assert.equal(inspectSlothSourceMutation({markers,chatKey:'key',roles,memoryBook:merged,chatIds:['A'],change:{kind:'edit',start:1}}).from,1);
    const proof=makeSlothDeletionRebase({exact:true,start:3,end:3,count:1,previousLength:10,currentLength:9},chat,hash,'del',{memoryBook:merged,chatIds:['A'],markers});
    assert.ok(proof);
    const repair=stageSlothSourceRepair(merged,['A'],3,proof,hash);
    assert.deepEqual(rangeCoverage(repair.staged,'A'),[[0,2],[7,8]]);
    assert.deepEqual(rangeCoverage(repair.staged,'B'),[[4,6]]);
    assert.deepEqual(stageSlothSourceRepair(repair.staged,['A'],3,proof,hash).staged,repair.staged);
    const confined=stageSlothSourceRepair(merged,['A'],1);
    assert.deepEqual(rangeCoverage(confined.staged,'A'),[]);
    assert.deepEqual(rangeCoverage(confined.staged,'B'),[[4,6]]);
});
test('Nexus cleanup uses configured position for newly created entries',()=>{
    const paragraph='Mara attended the autumn lantern festival.';
    const book={entries:{1:{uid:1,comment:'Core Memory',constant:true,position:0,content:'Mara retains the right to decide where to stay.\n\n'+paragraph}}};
    const finding={kind:'core_to_lt',reason:'Historical incident.',refs:[{uid:1,quote:paragraph}],change:{type:'move',sourceUid:1,paragraph,newTitle:'LT - Lantern memories',keywords:['lantern festival']}};
    const result=stageSlothHealthReviewChange(book,finding,{moduleSettings:{nexusRecallModes:{lt:'keyword'},slothInsertionPositions:{nexus:1,memory:1}}});
    assert.equal(Object.values(result.staged.entries).find(e=>e.comment==='LT - Lantern memories').position,1);
    assert.equal(result.staged.entries[1].position,0);
});
test('completed and shared-open source remain separate, revisit only explicit open ranges and hide after later resolution',()=>{
    const roles={nexus:'N',memory:'M'},chatKey='chat',chat=Array.from({length:8},(_,i)=>({name:'A',mes:'m'+i,is_user:true}));
    const prior={chatKey,books:roles,savedRanges:[[0,5]]};
    const open=nextSlothReceiptOpenRanges(prior,[[0,5]],[[1,1],[4,4]],chat.length);
    assert.deepEqual(open,[[1,1],[4,4]]);
    const receipt={...prior,openRanges:open};
    const sourceText=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
    const env={chat,getSceneMarkers:()=>({slothCollection:receipt}),getStmbChatKey:()=>chatKey,
        getSlothLegacyCoverage:()=>null,assertSlothLegacyCoverage(){},manualSlothBoundary:()=>null,
        mergeSlothCoverageRanges,readSlothBookCoverage,slothReceiptOpenRanges};
    const activeSource=runInNewContext(sourceText.slice(sourceText.indexOf('function activeSource('),sourceText.indexOf('function readableSegments('))+'\nactiveSource',env);
    assert.deepEqual(Array.from(activeSource({},null,roles).source,m=>m.id),[1,4,6,7]);
    // Already collected, unrelated manually visible messages are not sent again.
    assert.deepEqual(Array.from(activeSource({},null,roles,-1,[2,5]).source,m=>m.id),[]);
    assert.deepEqual(Array.from(activeSource({},null,roles,5).source,m=>m.id),[6,7]);
    const events=[{messageIds:[1,4,6,7],collectedRanges:[[1,1],[4,4],[6,7]],segments:[[1,1],[4,4],[6,7]]}];
    assert.deepEqual(getSlothHideRanges(events,chat,0,[[4,4]]),[[1,1],[6,7]]);
    assert.deepEqual(nextSlothReceiptOpenRanges(receipt,events[0].collectedRanges,[[4,4]],chat.length),[[4,4]]);
    assert.deepEqual(nextSlothReceiptOpenRanges(receipt,[[6,7]],[],chat.length),open);
});
test('destructive Workshop saves never offer a bypass when no undo record can be persisted',async()=>{
    const source=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
    let bypass=0,saves=0;
    const env={workshopText:(_k,v)=>v,slothSideStoryKey:()=> 'story',workshopHistoryKey:()=> 'h',
        recoveryLane:async(_key,fn)=>fn(),slothRecoveryStore:{read:async()=>{throw Error('offline');}},
        saveWorkshopWithoutUndo:()=>{bypass++;}};
    const persist=runInNewContext(source.slice(source.indexOf('async function persistWorkshopChange('),source.indexOf('async function commitWorkshopBooks('))+'\npersistWorkshopChange',env);
    await assert.rejects(persist({}, {},'archive-cleanup',[],()=>saves++,()=>{},undefined,{requireUndo:true}),/undo history could not be saved/);
    assert.equal(bypass,0);assert.equal(saves,0);
});

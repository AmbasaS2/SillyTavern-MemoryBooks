import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {getSlothSourceConflict,stageSlothSourceRepair,repairSlothSourceMarkers,
    verifiedSlothDeletionRebase,makeSlothDeletionRebase} from './slothSourceIntegrity.js';
import {readSlothBookCoverage,mergeSlothCoverageRanges} from './slothMemoryBoundary.js';

const src=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const code=cut('function manualSlothBoundary','function readableSegments')+
    cut('function slothReceiptAnchor','async function updateCollectedLedger')+
    cut('export function getSlothCollectionBoundary','export async function reviewSlothLegacyCoverage').replaceAll('export ','');
const hash=v=>createHash('sha256').update(v).digest('hex');
function fixture(){
    const chatKey='chat',ref={type:'character',fileName:chatKey},roles={nexus:'N',memory:'M'};
    const chat=Array.from({length:9},(_,id)=>({mes:'msg '+(id+4),name:'A'}));
    const other={uid:2,STMB_chatId:'other',STMB_collectedRanges:[[0,6]],content:'other'};
    const state={key:chatKey,writes:0,book:{entries:{
        1:{uid:1,STMB_chatId:chatKey,STMB_collectedRanges:[[0,6]],constant:true,content:'kept'},2:other}},
        markers:{slothSourceConflict:{version:1,chatKey,books:roles,reason:'delete',from:0},
            slothAutomatic:{through:6},slothCollection:{chatKey,books:roles,savedRanges:[[0,6]]}}};
    const noop=()=>{},json=JSON.stringify;
    const env={structuredClone,chat,collectorBusy:false,extension_settings:{STMemoryBooks:{}},
        isSlothRoleSyncPending:()=>false,getStmbChatKey:r=>r?.fileName??state.key,getSceneMarkers:()=>state.markers,
        getMemoryBooksMode:()=>'sloth',hasLocalSlothUndoPending:()=>false,waitForProgressChatSave:noop,
        readStoredSlothChat:async()=>[{chat_metadata:{STMemoryBooks:state.markers}}],
        patchVerifiedSlothMetadata:async(_,fn)=>{state.markers=structuredClone(fn(structuredClone(state.markers)));},
        fingerprintSlothReviewedRanges:(c,rs)=>json(rs.map(([id])=>c[id]?.mes)),sha256:hash,
        getSlothSourceConflict,stageSlothSourceRepair,repairSlothSourceMarkers,verifiedSlothDeletionRebase,
        readSlothBookCoverage,mergeSlothCoverageRanges,getSlothLegacyCoverage:()=>null,
        normalizeSlothWriteMarkers:x=>x,canonicalSlothWriteSnapshot:json,stringify:json,
        assertSlothBookRoles:noop,assertSideRenameReady:noop,assertReviewedCache:noop,
        readCurrentSlothChatForWrite:noop,loadServerWorld:async()=>structuredClone(state.book),
        assertSlothLegacyCoverage:noop,slothWriteConflict:()=>Error('conflict'),t:x=>x,
        reloadEditor:noop,invalidateSlothAutomaticProgress:noop,
        commitSlothNexusMigration:async({staged},{verifyOrigin})=>{
            verifyOrigin();state.writes++;if(state.fail)throw Error('save failed');state.book=structuredClone(staged);
        }};
    vm.runInNewContext(code,env);
    return {env,state,roles,chat,other,ref,save:n=>env.setSlothCollectionBoundary(n,ref),
        ids:()=>Array.from(env.activeSource(ref,state.book,roles).source,x=>x.id)};
}
test('one start selection repairs deletion without a range form or fabricated coverage',async()=>{
    for(const start of [0,2,3,9]){
        const {state,save,ids,other,chat}=fixture();
        await save(start);
        assert.equal(state.writes,1);
        assert.equal(state.markers.slothSourceConflict,undefined);
        assert.equal(state.markers.slothAutomatic,undefined);
        assert.deepEqual(state.markers.slothCollection.savedRanges,[]);
        assert.equal(state.book.entries[1].content,'kept');
        assert.equal(state.book.entries[1].constant,true);
        assert.deepEqual(state.book.entries[2],other);
        assert.deepEqual(ids(),chat.map((_,i)=>i).slice(start));
        await save(start);
        assert.equal(state.writes,1);
        await save(null);
        assert.equal(ids()[0],0);
    }
});
test('missed deletion detected during save uses same single action',async()=>{
    const {state,save,ids}=fixture();
    delete state.markers.slothSourceConflict;
    state.markers.slothCollection.sourceAnchor={id:6,digest:hash('old')};
    await save(3);
    assert.deepEqual(ids(),[3,4,5,6,7,8]);
});
test('intact verified scene shifts to 0-2 and does not get collected twice',async()=>{
    const {state,save,ids,chat,roles}=fixture();
    state.book.entries[1].STMB_collectedRanges=[[4,6]];
    state.markers.slothCollection.savedRanges=[[4,6]];
    state.markers.slothSourceConflict.rebase=makeSlothDeletionRebase(
        {exact:true,start:0,end:3,count:4,previousLength:13,currentLength:9},chat,hash,'proof',
        {markers:state.markers,memoryBook:state.book,roles,chatIds:['chat']});
    await save(2);
    assert.deepEqual(ids(),[3,4,5,6,7,8]);
    assert.deepEqual(state.book.entries[1].STMB_collectedRanges,[[0,2]]);
});
test('clear, edit, unchanged chat and write failure cannot discard valid coverage',async()=>{
    const {state,save,ids}=fixture();
    await save(null);
    assert.ok(state.markers.slothSourceConflict);
    state.markers.slothSourceConflict.reason='edit';
    await assert.rejects(save(3),{code:'STMB_SLOTH_SOURCE_CONFLICT'});
    assert.equal(state.writes,0);
    state.markers.slothSourceConflict.reason='delete';
    state.fail=true;
    await assert.rejects(save(3),/save failed/);
    assert.ok(state.markers.slothSourceConflict);
    assert.equal(state.markers.slothManualBoundary,undefined);
    delete state.markers.slothSourceConflict;
    await save(3);
    assert.deepEqual(ids(),[7,8]);
});
test('switch or mutation during read aborts before any write',async()=>{
    for(const field of ['chat','key']){
        const {state,env,save,chat}=fixture();
        env.loadServerWorld=async()=>{
            if(field==='chat')chat[5].mes='modified';
            else state.key='other';
            return state.book;
        };
        await assert.rejects(save(3),/conflict/);
        assert.equal(state.writes,0);
        assert.ok(state.markers.slothSourceConflict);
    }
});

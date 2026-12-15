import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {getSlothSourceConflict,stageSlothSourceRepair,repairSlothSourceMarkers} from './slothSourceIntegrity.js';
import {readSlothBookCoverage,mergeSlothCoverageRanges} from './slothMemoryBoundary.js';
import {createSlothUndoJournal,readySlothUndoJournal} from './slothUndoJournal.js';

const src=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
const extract=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const sha256=value=>createHash('sha256').update(value).digest('hex');
const roles={nexus:'N',memory:'M'},chatKey='story',ref={fileName:'story'};
const make=id=>({mes:'Message '+id,name:'A',send_date:String(id),is_user:false});
function fixture(){
    const chat=Array.from({length:7},(_,id)=>make(id));
    const receipt={chatKey,books:roles,savedRanges:[[0,6]],undoTransactionId:'save'};
    const book={entries:{1:{uid:1,STMB_chatId:'story',STMB_collectedRanges:[[0,6]],content:'Scene'}}};
    const states=['N','M'].map(name=>({name,original:{entries:{}},staged:name==='M'?book:{entries:{}}}));
    const journal=readySlothUndoJournal(createSlothUndoJournal({id:'save',chatKey,roles,states,chat,
        sourceIds:chat.map((_,i)=>i),markers:{},chatIds:['story']},sha256),receipt,sha256);
    const markers={slothCollection:receipt,slothManualBoundary:{start:2}};
    const env={chat,sha256,getStmbChatKey:()=>chatKey,getSceneMarkers:()=>markers,
        getSlothSourceConflict,readUndoHistory:async()=>({journal}),stringify:JSON.stringify,
        slothWriteConflict:()=>Error('conflict'),invalidateSlothAutomaticProgress(){},
        patchVerifiedSlothMetadata:async(_,fn)=>Object.assign(markers,fn(markers)),
        getSlothLegacyCoverage:()=>markers.slothLegacyCoverage?.[JSON.stringify(['N','M'])],
        assertSlothLegacyCoverage(){},mergeSlothCoverageRanges,readSlothBookCoverage,
        manualSlothBoundary:()=>({valid:true,start:markers.slothManualBoundary.start})};
    vm.runInNewContext(extract('function slothReceiptAnchor','async function updateCollectedLedger')+
        extract('function activeSource(','function readableSegments('),env);
    return {chat,receipt,book,markers,journal,env};
}

test('regrown chat with a missed prefix deletion cannot silently resume at 7',async()=>{
    const {chat,book,markers,env}=fixture();
    chat.splice(0,4);
    chat.push(...[7,8,9,10,11].map(make));
    assert.equal(env.activeSource(ref,book,roles).source[0].id,7);
    const conflict=await env.checkSlothReceiptSource(ref);
    assert.equal(conflict.from,0);
    assert.equal(markers.slothSourceConflict,conflict);
    const repair=stageSlothSourceRepair(book,['story'],conflict.from);
    assert.equal(repair.staged.entries[1].content,'Scene');
    const next=repairSlothSourceMarkers(markers,conflict,roles,{chatKey,ranges:[[0,2]]});
    delete markers.slothSourceConflict;
    Object.assign(markers,next);
    for(const start of [2,3]){
        markers.slothManualBoundary.start=start;
        for(const range of [null,[start,7]])
            assert.deepEqual(Array.from(env.activeSource(ref,repair.staged,roles,-1,range).source,x=>x.id),[3,4,5,6,7]);
    }
});
test('receipt witness works without undo history and ignores Hide and appends',async()=>{
    const {chat,env,receipt}=fixture();
    receipt.sourceAnchor={id:6,digest:env.slothReceiptAnchor(chat,6,sha256)};
    let reads=0;
    env.readUndoHistory=async()=>{reads++;throw Error('offline');};
    chat[6].is_system=true;
    chat.push(make(8));
    assert.equal(await env.checkSlothReceiptSource(ref),null);
    chat.splice(0,1);
    assert.equal((await env.checkSlothReceiptSource(ref)).from,0);
    assert.equal(reads,0);
});
test('legacy history requires a matching transaction and respects existing deletion evidence',async()=>{
    const {env,journal,chat,markers}=fixture();
    chat[4].is_system=true;
    assert.equal(await env.checkSlothReceiptSource(ref),null);
    journal.id='unrelated';
    chat[5]=make(44);
    assert.equal(await env.checkSlothReceiptSource(ref),null);
    chat.length=3;
    assert.equal((await env.checkSlothReceiptSource(ref)).from,0);
    markers.slothSourceConflict={version:1,chatKey,from:2,reason:'delete',rebase:{id:'keep'}};
    assert.equal((await env.checkSlothReceiptSource(ref)).rebase.id,'keep');
});

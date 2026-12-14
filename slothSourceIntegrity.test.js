import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectSlothSourceMutation,stageSlothSourceRepair,repairSlothSourceMarkers,makeSlothDeletionRebase,verifiedSlothDeletionRebase} from './slothSourceIntegrity.js';
import {createSlothBoundaryResolver,slothConflictRanges} from './slothMemoryBoundary.js';
const chatKey='a',roles={nexus:'N',memory:'M'};
const book={entries:{
  1:{uid:1,STMB_chatId:'a',STMB_start:0,STMB_end:2,content:'first'},
  2:{uid:2,STMB_chatId:'a',STMB_sourceRanges:[[5,6],[9,9]],STMB_collectedRanges:[[5,6]],content:'second',constant:true},
  3:{uid:3,STMB_chatId:'b',STMB_start:0,STMB_end:20,content:'other chat'},
}};
const markers={slothCollection:{chatKey,books:roles,savedRanges:[[0,2],[5,6]]},slothAutomatic:{chatKey,through:9}};
const context={markers,chatKey,roles,memoryBook:book,chatIds:['a']};
test('deleting uncollected tail does not mark valid source stale; deleting a gap shifts later source indices',()=>{
 assert.equal(inspectSlothSourceMutation({...context,change:{kind:'delete',start:10}}),null);
 assert.equal(inspectSlothSourceMutation({...context,change:{kind:'edit',start:4}}),null);
 assert.equal(inspectSlothSourceMutation({...context,change:{kind:'delete',start:4}}).from,4);
 assert.equal(inspectSlothSourceMutation({...context,change:{kind:'edit',start:9}}).from,9);
});
test('repair only invalidates numeric source metadata for this chat, retaining original UID, content and recall',()=>{
 const {staged,changed}=stageSlothSourceRepair(book,['a'],4);
 assert.deepEqual(changed,['2']);
 assert.deepEqual(staged.entries[1],book.entries[1]);
 assert.deepEqual(staged.entries[3],book.entries[3]);
 assert.equal(staged.entries[2].uid,2);assert.equal(staged.entries[2].content,'second');assert.equal(staged.entries[2].constant,true);
 assert.deepEqual(staged.entries[2].STMB_slothInvalidSource.STMB_sourceRanges,[[5,6],[9,9]]);
 assert.deepEqual(staged.entries[2].STMB_collectedRanges,[]);
 assert.equal(staged.entries[2].STMB_sourceRanges,undefined);
 assert.deepEqual(stageSlothSourceRepair(staged,['a'],4).changed,[]);
 assert.deepEqual(book.entries[2].STMB_sourceRanges,[[5,6],[9,9]]);
});
test('conflict suppresses divider until verified correction and does not fabricate saved ranges',()=>{
 const conflict=inspectSlothSourceMutation({...context,change:{kind:'delete',start:4}});
 const stale={...markers,slothSourceConflict:conflict};
 const resolver=createSlothBoundaryResolver(()=> 'proof');
 const chat=Array.from({length:10},()=>({mes:'x'}));
 assert.equal(resolver.resolve({...context,chat,markers:stale}),null);
 const review={version:1,chatKey,ranges:[[4,5]],fingerprint:'proof'};
 const fixed=repairSlothSourceMarkers(stale,conflict,roles,review);
 assert.deepEqual(fixed.slothCollection.savedRanges,[[0,2]]);
 assert.equal(fixed.slothAutomatic,undefined);assert.equal(fixed.slothSourceConflict,undefined);
 assert.deepEqual(fixed.slothLegacyCoverage['["N","M"]'],review);
});

import {createHash} from 'node:crypto';
const hash=value=>createHash('sha256').update(value).digest('hex');
const surviving=Array.from({length:11},(_,i)=>({mes:'message '+i}));
const deletion={exact:true,start:4,end:4,count:1,previousLength:12,currentLength:11};
const proof=makeSlothDeletionRebase(deletion,surviving,hash,'delete-1',context);
const exactConflict={version:1,chatKey,books:roles,from:4,reason:'delete',rebase:proof};
test('a verified single deletion maps intact ranges, archives intersecting and legacy references, preserves other chat',()=>{
 const input=structuredClone(book);
 input.entries[4]={uid:4,STMB_chatId:'a',STMB_start:3,STMB_end:6,STMB_sourceRanges:[[3,6]],content:'overlap'};
 input.entries[5]={uid:5,STMB_chatId:'a',STMB_start:7,STMB_end:8,content:'legacy'};
 input.entries[6]={uid:6,STMB_chatId:'a',STMB_sourceRanges:[[0,2],[8,9]],STMB_collectedRanges:[],content:'disjoint'};
 const proof=makeSlothDeletionRebase(deletion,surviving,hash,'delete-2',{...context,memoryBook:input});
 const out=stageSlothSourceRepair(input,['a'],4,proof,hash);
 assert.deepEqual(out.rebased,['2','6']);
 assert.deepEqual(out.staged.entries[2].STMB_sourceRanges,[[4,5],[8,8]]);
 assert.deepEqual(out.staged.entries[2].STMB_collectedRanges,[[4,5]]);
 assert.equal(out.staged.entries[2].constant,true);
 assert.equal(out.staged.entries[2].content,'second');
 assert.deepEqual(out.staged.entries[6].STMB_sourceRanges,[[0,2],[7,8]]);
 assert.deepEqual(out.staged.entries[6].STMB_collectedRanges,[]);
 for(const id of [4,5])assert.ok(out.staged.entries[id].STMB_slothInvalidSource);
 for(const id of [1,3])assert.deepEqual(out.staged.entries[id],input.entries[id]);
 assert.deepEqual(input.entries[2],book.entries[2]);
 // Lost metadata save: replay with same proof cannot shift again.
 assert.deepEqual(stageSlothSourceRepair(out.staged,['a'],4,proof,hash).staged,out.staged);
 const edited=structuredClone(out.staged);
 edited.entries[2].STMB_sourceRanges=[[8,9]];
 const retry=stageSlothSourceRepair(edited,['a'],4,proof,hash);
 assert.ok(retry.staged.entries[2].STMB_slothInvalidSource);
});
test('proof is invalidated by changed surviving source, unknown deletion, or a second edit/deletion; appends are allowed',()=>{
 assert.deepEqual(verifiedSlothDeletionRebase(exactConflict,[...surviving,{mes:'new turn'}],hash),proof);
 assert.equal(verifiedSlothDeletionRebase(exactConflict,surviving.map((m,i)=>i===2?{mes:'changed'}:m),hash),null);
 assert.equal(makeSlothDeletionRebase({...deletion,exact:false},surviving,hash,'unknown',context),null);
 assert.equal(makeSlothDeletionRebase(deletion,surviving,hash,'no-cache',{...context,memoryBook:null}),null);
 for(const change of [{kind:'delete',start:10},{kind:'edit',start:3},{kind:'edit',start:6}]){
  const next=inspectSlothSourceMutation({...context,markers:{...markers,slothSourceConflict:exactConflict},change});
  assert.equal(next.rebase,undefined);
 }
});
test('receipt shift keeps only intact ranges, clears the semantic source-through guard and never asserts new coverage',()=>{
 const prior={...markers,slothCollection:{...markers.slothCollection,savedRanges:[[0,2],[3,5],[7,9],[10,20]],sourceThrough:9}};
 const proof=makeSlothDeletionRebase(deletion,surviving,hash,'receipt',{...context,markers:prior});
 const conflict={...exactConflict,rebase:proof};prior.slothSourceConflict=conflict;
 const fixed=repairSlothSourceMarkers(prior,conflict,roles,null,proof,hash,[[6,7],[8,8]]);
 assert.deepEqual(fixed.slothCollection.savedRanges,[[0,2],[6,8]]);
 assert.equal(fixed.slothCollection.sourceThrough,undefined);
 assert.equal(fixed.slothAutomatic,undefined);
 assert.equal(fixed.slothSourceConflict,undefined);
 assert.deepEqual(repairSlothSourceMarkers(prior,conflict,roles,null,proof,hash,[[6,6],[8,8]]).slothCollection.savedRanges,[[0,2]]);
 const changed={...prior,slothCollection:{...prior.slothCollection,sourceThrough:10}};
 assert.deepEqual(repairSlothSourceMarkers(changed,conflict,roles,null,proof,hash,[[6,8]]).slothCollection.savedRanges,[[0,2]]);
 assert.throws(()=>repairSlothSourceMarkers(prior,conflict,roles,null,{...proof,id:'different'},hash));
});

test('new or edited entries after deletion cannot inherit a stale proof',()=>{
 const later=structuredClone(book);
 later.entries[2].content='edited after deletion';
 later.entries[4]={uid:4,STMB_chatId:'a',STMB_sourceRanges:[[7,8]],STMB_collectedRanges:[[7,8]],content:'new entry'};
 const result=stageSlothSourceRepair(later,['a'],4,proof,hash);
 assert.deepEqual(result.rebased,[]);
 assert.deepEqual(result.verifiedRanges,[]);
 assert.ok(result.staged.entries[2].STMB_slothInvalidSource);
 assert.ok(result.staged.entries[4].STMB_slothInvalidSource);
 assert.equal(result.staged.entries[4].content,'new entry');
 const huge={entries:Object.fromEntries(Array.from({length:257},(_,uid)=>[uid,{uid,STMB_chatId:'a',STMB_sourceRanges:[[5,6]],content:'x'}]))};
 assert.equal(makeSlothDeletionRebase(deletion,surviving,hash,'cap',{...context,memoryBook:huge}),null);
});

test('conflict history splits a merged receipt for display without granting operational coverage',()=>{
 const conflict={version:1,reason:'edit',from:5,chatKey,books:roles};
 const blocked={slothSourceConflict:conflict,slothCollection:{chatKey,books:roles,savedRanges:[[0,5]],undoTransactionId:'latest'}};
 const args={markers:blocked,chatKey,roles,chat:Array(6)};
 assert.deepEqual(slothConflictRanges(args),{confirmed:[[0,4]],review:[[5,5]],from:5});
 assert.equal(slothConflictRanges({...args,roles:{...roles,nexus:'other'}}),null);
 const repaired=repairSlothSourceMarkers(blocked,conflict,roles,null);
 assert.deepEqual(repaired.slothCollection.savedRanges,[[0,4]]);
 assert.equal(repaired.slothCollection.undoTransactionId,undefined);
 assert.deepEqual(blocked.slothCollection.savedRanges,[[0,5]]);
 assert.deepEqual(slothConflictRanges({...args,chat:Array(4)}).review,[[4,5]]);
});
